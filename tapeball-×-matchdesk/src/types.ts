export type SportType =
  | 'tapeball'
  | 'cricket'
  | 'football'
  | 'basketball'
  | 'badminton'
  | 'tennis'
  | 'volleyball';

export type TournamentStatus = 'upcoming' | 'active' | 'completed';
export type MatchStatus = 'scheduled' | 'live' | 'completed';
export type ExtraType = 'none' | 'wide' | 'noball' | 'bye' | 'legbye';
export type AccessRole = 'master' | 'admin' | 'scorer' | 'viewer';
export type QualificationRule = 'auto' | 'manual';
export type PlayoffFormat = 'semi_and_final' | 'final_only';
export type TeamStageStatus = 'group' | 'semifinal' | 'final' | 'champion' | 'eliminated';

export const CRICKET_SPORTS: SportType[] = ['tapeball', 'cricket'];

export const isCricketSport = (sport: SportType): boolean =>
  sport === 'tapeball' || sport === 'cricket';

export const SPORT_META: Record<
  SportType,
  { label: string; shortLabel: string; accentClass: string; unitLabel: string; liveScoringEnabled: boolean }
> = {
  tapeball: {
    label: 'Tape-Ball Cricket',
    shortLabel: 'Tape-Ball',
    accentClass: 'text-emerald-600 dark:text-emerald-400',
    unitLabel: 'Overs',
    liveScoringEnabled: true,
  },
  cricket: {
    label: 'Cricket',
    shortLabel: 'Cricket',
    accentClass: 'text-emerald-600 dark:text-emerald-400',
    unitLabel: 'Overs',
    liveScoringEnabled: true,
  },
  football: {
    label: 'Football / Futsal',
    shortLabel: 'Football',
    accentClass: 'text-blue-600 dark:text-blue-400',
    unitLabel: 'Goals',
    liveScoringEnabled: false,
  },
  basketball: {
    label: 'Basketball',
    shortLabel: 'Basketball',
    accentClass: 'text-amber-600 dark:text-amber-400',
    unitLabel: 'Points',
    liveScoringEnabled: false,
  },
  badminton: {
    label: 'Badminton',
    shortLabel: 'Badminton',
    accentClass: 'text-cyan-600 dark:text-cyan-400',
    unitLabel: 'Sets',
    liveScoringEnabled: false,
  },
  tennis: {
    label: 'Tennis',
    shortLabel: 'Tennis',
    accentClass: 'text-lime-600 dark:text-lime-400',
    unitLabel: 'Sets',
    liveScoringEnabled: false,
  },
  volleyball: {
    label: 'Volleyball',
    shortLabel: 'Volleyball',
    accentClass: 'text-indigo-600 dark:text-indigo-400',
    unitLabel: 'Sets',
    liveScoringEnabled: false,
  },
};

export interface PlayerWithRole {
  name: string;
  role: string;
  isCaptain: boolean;
}

export function parsePlayerEntry(raw: string, captainName = ''): PlayerWithRole {
  const parts = raw.split('·').map((s) => s.trim());
  const name = parts[0] || raw.trim();
  const isCaptain =
    !!captainName && name.toLowerCase() === captainName.trim().toLowerCase();
  const role = parts[1] || (isCaptain ? 'Captain' : 'Player');
  return { name, role, isCaptain };
}

export function formatPlayerEntry(name: string, role: string): string {
  const cleanName = name.trim();
  const cleanRole = role.trim();
  if (!cleanRole || cleanRole.toLowerCase() === 'player') {
    return cleanName.slice(0, 80);
  }
  return `${cleanName} · ${cleanRole}`.slice(0, 80);
}

export interface Tournament {
  id: string;
  name: string;
  sport: SportType;
  season: string;
  venue: string;
  oversPerInnings: number;
  status: TournamentStatus;
  accessCode: string;
  qualificationRule?: QualificationRule;
  playoffFormat?: PlayoffFormat;
  pointsPerWin?: number;
  pointsPerTie?: number;
  rulesSummary?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Team {
  id: string;
  tournamentId: string;
  name: string;
  shortName: string;
  captainName: string;
  players: string[];
  colorHex: string;
  stageStatus?: TeamStageStatus;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InningsSummary {
  teamId: string;
  teamName: string;
  teamShort: string;
  runs: number;
  wickets: number;
  balls: number;
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
}

export interface RecentBallChip {
  id: string;
  label: string;
  runs: number;
  isWicket: boolean;
  isBoundary: boolean;
  extraType: ExtraType;
  innings: 1 | 2;
  batsman: string;
  bowler: string;
  legalBall: boolean;
  overNumber: number;
  ballInOver: number;
}

export interface CricketLiveState {
  innings: 1 | 2;
  target: number;
  battingTeamId: string;
  bowlingTeamId: string;
  innings1: InningsSummary;
  innings2: InningsSummary;
  strikerName: string;
  strikerRuns: number;
  strikerBalls: number;
  nonStrikerName: string;
  nonStrikerRuns: number;
  nonStrikerBalls: number;
  bowlerName: string;
  bowlerRuns: number;
  bowlerWickets: number;
  bowlerBalls: number;
  thisOver: string[];
  recentBalls: RecentBallChip[];
}

export interface Match {
  id: string;
  tournamentId: string;
  tournamentName: string;
  sport: SportType;
  round: string;
  venue: string;
  scheduledAt: string;
  teamAId: string;
  teamAName: string;
  teamAShort: string;
  teamBId: string;
  teamBName: string;
  teamBShort: string;
  status: MatchStatus;
  oversLimit: number;
  scoreA: number;
  scoreB: number;
  streamUrl: string;
  resultSummary: string;
  winnerTeamId: string;
  liveState?: CricketLiveState | null;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BallEvent {
  id: string;
  matchId: string;
  innings: 1 | 2;
  overNumber: number;
  ballInOver: number;
  batsman: string;
  bowler: string;
  runs: number;
  extraType: ExtraType;
  isWicket: boolean;
  wicketType: string;
  commentary: string;
  scoreSnapshot: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface AdminCodeRecord {
  codeHash: string;
  label: string;
  role: 'admin' | 'scorer';
  codePreview: string;
  active: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuthorizedUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'scorer';
  redeemedCodeHash: string;
  active: boolean;
  grantedAt?: unknown;
  updatedAt?: unknown;
}

export interface StandingRow {
  teamId: string;
  teamName: string;
  shortName: string;
  colorHex: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  points: number;
  netRunRate: number;
  runsFor: number;
  oversFaced: number;
  runsAgainst: number;
  oversBowled: number;
}
