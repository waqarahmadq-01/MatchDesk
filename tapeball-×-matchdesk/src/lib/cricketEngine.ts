import {
  CricketLiveState,
  ExtraType,
  InningsSummary,
  Match,
  RecentBallChip,
  SportType,
  StandingRow,
  Team,
  isCricketSport,
} from '../types';

export function formatOvers(balls: number): string {
  const safeBalls = Math.max(0, Math.floor(balls));
  const completedOvers = Math.floor(safeBalls / 6);
  const rem = safeBalls % 6;
  return `${completedOvers}.${rem}`;
}

export function calculateRunRate(runs: number, balls: number): string {
  if (balls <= 0) return '0.00';
  return ((runs * 6) / balls).toFixed(2);
}

export function oversToDecimal(balls: number, wickets: number, oversLimit: number): number {
  if (wickets >= 10 && oversLimit > 0) return oversLimit;
  const full = Math.floor(balls / 6);
  const rem = balls % 6;
  return full + rem / 6;
}

export function createEmptyInnings(teamId: string, teamName: string, teamShort: string): InningsSummary {
  return {
    teamId,
    teamName,
    teamShort,
    runs: 0,
    wickets: 0,
    balls: 0,
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0,
  };
}

export function createInitialLiveState(
  match: Match,
  teamAPlayers: string[] = [],
  teamBPlayers: string[] = []
): CricketLiveState {
  const striker = teamAPlayers[0] || `${match.teamAShort} Opener 1`;
  const nonStriker = teamAPlayers[1] || `${match.teamAShort} Opener 2`;
  const bowler = teamBPlayers[0] || `${match.teamBShort} Pace 1`;

  return {
    innings: 1,
    target: 0,
    battingTeamId: match.teamAId,
    bowlingTeamId: match.teamBId,
    innings1: createEmptyInnings(match.teamAId, match.teamAName, match.teamAShort),
    innings2: createEmptyInnings(match.teamBId, match.teamBName, match.teamBShort),
    strikerName: striker,
    strikerRuns: 0,
    strikerBalls: 0,
    nonStrikerName: nonStriker,
    nonStrikerRuns: 0,
    nonStrikerBalls: 0,
    bowlerName: bowler,
    bowlerRuns: 0,
    bowlerWickets: 0,
    bowlerBalls: 0,
    thisOver: [],
    recentBalls: [],
  };
}

export interface DeliveryInput {
  runs: number;
  extraType: ExtraType;
  isWicket: boolean;
  wicketType: string;
  customNote?: string;
}

export interface DeliveryResult {
  nextState: CricketLiveState;
  commentary: string;
  overNumber: number;
  ballInOver: number;
  scoreSnapshot: string;
  autoCompletedSummary?: {
    winnerTeamId: string;
    resultSummary: string;
  };
}

export function applyDelivery(
  current: CricketLiveState,
  oversLimit: number,
  input: DeliveryInput
): DeliveryResult {
  const next: CricketLiveState = JSON.parse(JSON.stringify(current));
  const activeKey = next.innings === 1 ? 'innings1' : 'innings2';
  const inn = next[activeKey];

  const isWide = input.extraType === 'wide';
  const isNoBall = input.extraType === 'noball';
  const isLegalBall = !isWide && !isNoBall;
  const penaltyRun = isWide || isNoBall ? 1 : 0;
  const totalDeliveryRuns = input.runs + penaltyRun;

  // Update innings totals
  inn.runs += totalDeliveryRuns;
  if (isWide) inn.wides += totalDeliveryRuns;
  if (isNoBall) inn.noBalls += 1;
  if (input.extraType === 'bye') inn.byes += input.runs;
  if (input.extraType === 'legbye') inn.legByes += input.runs;

  const prevBalls = inn.balls;
  if (isLegalBall) {
    inn.balls += 1;
    next.strikerBalls += 1;
    next.bowlerBalls += 1;
  }

  // Batter runs (only off bat on none or noball)
  const batterRuns =
    input.extraType === 'none' || input.extraType === 'noball' ? input.runs : 0;
  next.strikerRuns += batterRuns;

  // Bowler runs (exclude byes & legbyes)
  const bowlerConceded =
    input.extraType === 'bye' || input.extraType === 'legbye' ? 0 : totalDeliveryRuns;
  next.bowlerRuns += bowlerConceded;

  if (input.isWicket) {
    inn.wickets += 1;
    if (input.wicketType !== 'Run Out') {
      next.bowlerWickets += 1;
    }
  }

  const overNumber = Math.floor(prevBalls / 6);
  const ballInOver = (prevBalls % 6) + (isLegalBall ? 1 : 0);

  let chipLabel = String(input.runs);
  if (input.isWicket) {
    chipLabel = input.runs > 0 ? `${input.runs}+W` : 'W';
  } else if (isWide) {
    chipLabel = input.runs > 0 ? `WD+${input.runs}` : 'WD';
  } else if (isNoBall) {
    chipLabel = input.runs > 0 ? `NB+${input.runs}` : 'NB';
  } else if (input.extraType === 'bye') {
    chipLabel = `B${input.runs}`;
  } else if (input.extraType === 'legbye') {
    chipLabel = `LB${input.runs}`;
  } else if (input.runs === 0) {
    chipLabel = '•';
  }

  const chip: RecentBallChip = {
    id: `b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    label: chipLabel,
    runs: totalDeliveryRuns,
    isWicket: input.isWicket,
    isBoundary: !isWide && (input.runs === 4 || input.runs === 6),
    extraType: input.extraType,
    innings: next.innings,
    batsman: next.strikerName,
    bowler: next.bowlerName,
    legalBall: isLegalBall,
    overNumber,
    ballInOver,
  };

  next.thisOver = [...next.thisOver, chipLabel].slice(-12);
  next.recentBalls = [chip, ...next.recentBalls].slice(0, 18);

  // Strike rotation on odd runs (if not wicket)
  if (!input.isWicket && input.runs % 2 === 1) {
    const tmpName = next.strikerName;
    const tmpRuns = next.strikerRuns;
    const tmpBalls = next.strikerBalls;
    next.strikerName = next.nonStrikerName;
    next.strikerRuns = next.nonStrikerRuns;
    next.strikerBalls = next.nonStrikerBalls;
    next.nonStrikerName = tmpName;
    next.nonStrikerRuns = tmpRuns;
    next.nonStrikerBalls = tmpBalls;
  }

  // End of over check: rotate strike & reset over chips if legal ball completed over
  if (isLegalBall && inn.balls % 6 === 0) {
    const tmpName = next.strikerName;
    const tmpRuns = next.strikerRuns;
    const tmpBalls = next.strikerBalls;
    next.strikerName = next.nonStrikerName;
    next.strikerRuns = next.nonStrikerRuns;
    next.strikerBalls = next.nonStrikerBalls;
    next.nonStrikerName = tmpName;
    next.nonStrikerRuns = tmpRuns;
    next.nonStrikerBalls = tmpBalls;
    next.thisOver = [];
  }

  const scoreSnapshot = `${inn.runs}/${inn.wickets}`;
  let commentary = `${next.bowlerName} to ${next.strikerName}, `;
  if (input.isWicket) {
    commentary += `OUT! ${input.wicketType || 'Dismissed'}! ${scoreSnapshot}`;
  } else if (isWide) {
    commentary += `Wide ball${input.runs > 0 ? ` + ${input.runs} runs` : ''}.`;
  } else if (isNoBall) {
    commentary += `No ball! ${input.runs > 0 ? `${input.runs} scored off it.` : 'Free hit coming up.'}`;
  } else if (input.runs === 6) {
    commentary += `MAXIMUM! Launched over the ropes for SIX!`;
  } else if (input.runs === 4) {
    commentary += `FOUR! Cracked cleanly to the boundary.`;
  } else if (input.runs === 0) {
    commentary += `Dot ball, tight tape-ball length.`;
  } else {
    commentary += `${input.runs} run${input.runs > 1 ? 's' : ''} taken.`;
  }
  if (input.customNote?.trim()) {
    commentary = `${commentary} ${input.customNote.trim()}`;
  }

  // Check if 2nd innings chase target achieved
  let autoCompletedSummary: DeliveryResult['autoCompletedSummary'];
  if (next.innings === 2 && next.target > 0) {
    if (inn.runs >= next.target) {
      const wicketsLeft = Math.max(1, 10 - inn.wickets);
      autoCompletedSummary = {
        winnerTeamId: inn.teamId,
        resultSummary: `${inn.teamName} won by ${wicketsLeft} wicket${wicketsLeft > 1 ? 's' : ''}`,
      };
    } else if (inn.wickets >= 10 || (oversLimit > 0 && inn.balls >= oversLimit * 6)) {
      if (inn.runs === next.innings1.runs) {
        autoCompletedSummary = {
          winnerTeamId: '',
          resultSummary: `Match Tied (${inn.runs} each)`,
        };
      } else {
        const margin = next.innings1.runs - inn.runs;
        autoCompletedSummary = {
          winnerTeamId: next.innings1.teamId,
          resultSummary: `${next.innings1.teamName} won by ${margin} run${margin > 1 ? 's' : ''}`,
        };
      }
    }
  }

  return {
    nextState: next,
    commentary,
    overNumber,
    ballInOver,
    scoreSnapshot,
    autoCompletedSummary,
  };
}

export function swapStrike(state: CricketLiveState): CricketLiveState {
  return {
    ...state,
    strikerName: state.nonStrikerName,
    strikerRuns: state.nonStrikerRuns,
    strikerBalls: state.nonStrikerBalls,
    nonStrikerName: state.strikerName,
    nonStrikerRuns: state.strikerRuns,
    nonStrikerBalls: state.strikerBalls,
  };
}

export function startSecondInnings(
  state: CricketLiveState,
  battingTeamPlayers: string[] = [],
  bowlingTeamPlayers: string[] = []
): CricketLiveState {
  const target = state.innings1.runs + 1;
  return {
    ...state,
    innings: 2,
    target,
    battingTeamId: state.innings2.teamId,
    bowlingTeamId: state.innings1.teamId,
    strikerName: battingTeamPlayers[0] || `${state.innings2.teamShort} Opener 1`,
    strikerRuns: 0,
    strikerBalls: 0,
    nonStrikerName: battingTeamPlayers[1] || `${state.innings2.teamShort} Opener 2`,
    nonStrikerRuns: 0,
    nonStrikerBalls: 0,
    bowlerName: bowlingTeamPlayers[0] || `${state.innings1.teamShort} Pace 1`,
    bowlerRuns: 0,
    bowlerWickets: 0,
    bowlerBalls: 0,
    thisOver: [],
  };
}

export function undoLastChip(state: CricketLiveState): CricketLiveState | null {
  const [last, ...rest] = state.recentBalls;
  if (!last) return null;
  const next: CricketLiveState = JSON.parse(JSON.stringify(state));
  if (last.innings !== next.innings) return null;

  const activeKey = next.innings === 1 ? 'innings1' : 'innings2';
  const inn = next[activeKey];
  inn.runs = Math.max(0, inn.runs - last.runs);
  if (last.legalBall) {
    inn.balls = Math.max(0, inn.balls - 1);
    next.bowlerBalls = Math.max(0, next.bowlerBalls - 1);
  }
  if (last.isWicket) {
    inn.wickets = Math.max(0, inn.wickets - 1);
    next.bowlerWickets = Math.max(0, next.bowlerWickets - 1);
  }
  if (last.extraType === 'wide') inn.wides = Math.max(0, inn.wides - last.runs);
  if (last.extraType === 'noball') inn.noBalls = Math.max(0, inn.noBalls - 1);
  if (last.extraType === 'bye') inn.byes = Math.max(0, inn.byes - last.runs);
  if (last.extraType === 'legbye') inn.legByes = Math.max(0, inn.legByes - last.runs);

  if (last.extraType !== 'bye' && last.extraType !== 'legbye') {
    next.bowlerRuns = Math.max(0, next.bowlerRuns - last.runs);
  }
  next.thisOver = next.thisOver.slice(0, -1);
  next.recentBalls = rest;
  return next;
}

export function isKnockoutRound(round: string): boolean {
  const lower = round.toLowerCase();
  return lower.includes('semi') || lower.includes('final') || lower.includes('eliminator') || lower.includes('qualifier');
}

export function calculateStandings(
  teams: Team[],
  matches: Match[],
  sport: SportType,
  pointsPerWin = 2,
  pointsPerTie = 1
): StandingRow[] {
  const map = new Map<string, StandingRow>();
  for (const t of teams) {
    map.set(t.id, {
      teamId: t.id,
      teamName: t.name,
      shortName: t.shortName,
      colorHex: t.colorHex,
      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      points: 0,
      netRunRate: 0,
      runsFor: 0,
      oversFaced: 0,
      runsAgainst: 0,
      oversBowled: 0,
    });
  }

  for (const m of matches) {
    if (m.status !== 'completed' || isKnockoutRound(m.round)) continue;
    const rowA = map.get(m.teamAId);
    const rowB = map.get(m.teamBId);
    if (!rowA || !rowB) continue;

    rowA.played += 1;
    rowB.played += 1;

    if (!m.winnerTeamId) {
      rowA.tied += 1;
      rowB.tied += 1;
      rowA.points += pointsPerTie;
      rowB.points += pointsPerTie;
    } else if (m.winnerTeamId === rowA.teamId) {
      rowA.won += 1;
      rowB.lost += 1;
      rowA.points += pointsPerWin;
    } else if (m.winnerTeamId === rowB.teamId) {
      rowB.won += 1;
      rowA.lost += 1;
      rowB.points += pointsPerWin;
    }

    if (isCricketSport(sport) && m.liveState) {
      const i1 = m.liveState.innings1;
      const i2 = m.liveState.innings2;
      const ov1 = oversToDecimal(i1.balls, i1.wickets, m.oversLimit || 8);
      const ov2 = oversToDecimal(i2.balls, i2.wickets, m.oversLimit || 8);
      const bat1 = map.get(i1.teamId);
      const bat2 = map.get(i2.teamId);
      if (bat1 && bat2) {
        bat1.runsFor += i1.runs;
        bat1.oversFaced += ov1;
        bat1.runsAgainst += i2.runs;
        bat1.oversBowled += ov2;

        bat2.runsFor += i2.runs;
        bat2.oversFaced += ov2;
        bat2.runsAgainst += i1.runs;
        bat2.oversBowled += ov1;
      }
    } else {
      rowA.runsFor += m.scoreA;
      rowA.runsAgainst += m.scoreB;
      rowB.runsFor += m.scoreB;
      rowB.runsAgainst += m.scoreA;
    }
  }

  const rows = Array.from(map.values()).map((r) => {
    if (isCricketSport(sport)) {
      const rrFor = r.oversFaced > 0 ? r.runsFor / r.oversFaced : 0;
      const rrAgainst = r.oversBowled > 0 ? r.runsAgainst / r.oversBowled : 0;
      return { ...r, netRunRate: Number((rrFor - rrAgainst).toFixed(3)) };
    }
    return { ...r, netRunRate: r.runsFor - r.runsAgainst };
  });

  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.netRunRate !== a.netRunRate) return b.netRunRate - a.netRunRate;
    return b.won - a.won;
  });

  return rows;
}
