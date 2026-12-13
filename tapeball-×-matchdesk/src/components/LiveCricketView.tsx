import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  Lock,
  Radio,
  RotateCcw,
  Trophy,
  Video,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AccessRole,
  BallEvent,
  CricketLiveState,
  ExtraType,
  Match,
  Team,
  isCricketSport,
} from '../types';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  applyDelivery,
  calculateRunRate,
  createInitialLiveState,
  formatOvers,
  startSecondInnings,
  swapStrike,
  undoLastChip,
} from '../lib/cricketEngine';

interface LiveCricketViewProps {
  matches: Match[];
  teamsByTournament: Record<string, Team[]>;
  selectedMatchId: string;
  onSelectMatchId: (id: string) => void;
  scorerMode: boolean;
  onToggleScorerMode: (val: boolean) => void;
  accessRole: AccessRole;
  isSafetyUnlocked: boolean;
  currentUid: string;
  onBackToSchedule: () => void;
  onOpenStandings: (tournamentId: string) => void;
  onOpenLogin: () => void;
  onMatchCompleted?: (tournamentId: string, matchId: string, winnerTeamId: string) => Promise<void>;
}

function getSafeYouTubeEmbed(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace('/', '').slice(0, 20);
      return /^[a-zA-Z0-9_-]{6,20}$/.test(id)
        ? `https://www.youtube-nocookie.com/embed/${id}`
        : null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) {
        return `https://www.youtube-nocookie.com/embed/${v}`;
      }
      const parts = parsed.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'live' || parts[0] === 'embed') && parts[1] && /^[a-zA-Z0-9_-]{6,20}$/.test(parts[1])) {
        return `https://www.youtube-nocookie.com/embed/${parts[1]}`;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export const LiveCricketView: React.FC<LiveCricketViewProps> = ({
  matches,
  teamsByTournament,
  selectedMatchId,
  onSelectMatchId,
  scorerMode,
  onToggleScorerMode,
  accessRole,
  isSafetyUnlocked,
  currentUid,
  onBackToSchedule,
  onOpenStandings,
  onOpenLogin,
  onMatchCompleted,
}) => {
  const cricketMatches = useMemo(
    () => matches.filter((m) => isCricketSport(m.sport)),
    [matches]
  );

  const activeMatch = useMemo(() => {
    const exact = cricketMatches.find((m) => m.id === selectedMatchId);
    if (exact) return exact;
    return (
      cricketMatches.find((m) => m.status === 'live') ||
      cricketMatches[0] ||
      null
    );
  }, [cricketMatches, selectedMatchId]);

  const canScore =
    isSafetyUnlocked &&
    (accessRole === 'master' || accessRole === 'admin' || accessRole === 'scorer');

  const [ballsLog, setBallsLog] = useState<BallEvent[]>([]);
  const [heroImgError, setHeroImgError] = useState(false);
  const [extraType, setExtraType] = useState<ExtraType>('none');
  const [wicketMode, setWicketMode] = useState(false);
  const [wicketType, setWicketType] = useState('Bowled');
  const [customNote, setCustomNote] = useState('');
  const [busyBall, setBusyBall] = useState(false);

  // Player / stream quick controls
  const [editingPlayers, setEditingPlayers] = useState(false);
  const [strikerInput, setStrikerInput] = useState('');
  const [nonStrikerInput, setNonStrikerInput] = useState('');
  const [bowlerInput, setBowlerInput] = useState('');
  const [streamInput, setStreamInput] = useState('');

  useEffect(() => {
    if (!activeMatch) {
      setBallsLog([]);
      return;
    }
    const ballsPath = `matches/${activeMatch.id}/balls`;
    const q = query(
      collection(db, ballsPath),
      orderBy('createdAt', 'desc'),
      limit(35)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: BallEvent[] = [];
        snap.forEach((d) => list.push(d.data() as BallEvent));
        setBallsLog(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, ballsPath);
      }
    );
    return unsub;
  }, [activeMatch?.id]);

  useEffect(() => {
    if (activeMatch) {
      setStreamInput(activeMatch.streamUrl || '');
    }
  }, [activeMatch?.id, activeMatch?.streamUrl]);

  if (!activeMatch) {
    return (
      <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-10 text-center space-y-4">
        <Radio className="w-9 h-9 text-[#5B3DF5] dark:text-[#A594FF] mx-auto" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          No Tape-Ball or Cricket Fixtures Yet
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-300/75 max-w-lg mx-auto">
          Live scoring is exclusively available for Tape-Ball and Cricket matches. Head to MatchDesk Schedule to create or browse a Cricket fixture.
        </p>
        <button
          type="button"
          onClick={onBackToSchedule}
          className="ios-bubble-btn px-5 py-2.5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-sm font-semibold shadow-lg shadow-[#5B3DF5]/30 cursor-pointer"
        >
          Back to MatchDesk Schedule
        </button>
      </div>
    );
  }

  const tournamentTeams = teamsByTournament[activeMatch.tournamentId] || [];
  const teamAObj = tournamentTeams.find((t) => t.id === activeMatch.teamAId);
  const teamBObj = tournamentTeams.find((t) => t.id === activeMatch.teamBId);

  const liveState: CricketLiveState =
    activeMatch.liveState ||
    createInitialLiveState(activeMatch, teamAObj?.players, teamBObj?.players);

  const activeInnings =
    liveState.innings === 1 ? liveState.innings1 : liveState.innings2;
  const oversLimit = activeMatch.oversLimit || 8;
  const maxBalls = oversLimit * 6;
  const ballsRemaining = Math.max(0, maxBalls - activeInnings.balls);
  const runsNeeded =
    liveState.innings === 2 && liveState.target > 0
      ? Math.max(0, liveState.target - activeInnings.runs)
      : 0;
  const crr = calculateRunRate(activeInnings.runs, activeInnings.balls);
  const rrr =
    liveState.innings === 2 && ballsRemaining > 0
      ? ((runsNeeded * 6) / ballsRemaining).toFixed(2)
      : '0.00';

  const safeEmbed = activeMatch.streamUrl
    ? getSafeYouTubeEmbed(activeMatch.streamUrl)
    : null;

  const persistMatchUpdate = async (
    nextState: CricketLiveState,
    nextStatus: Match['status'],
    resultSummary: string,
    winnerTeamId = ''
  ) => {
    const path = `matches/${activeMatch.id}`;
    try {
      await updateDoc(doc(db, 'matches', activeMatch.id), {
        status: nextStatus,
        scoreA: nextState.innings1.runs,
        scoreB: nextState.innings2.runs,
        resultSummary,
        winnerTeamId,
        liveState: nextState,
        updatedBy: currentUid,
        updatedAt: serverTimestamp(),
      });
      if (nextStatus === 'completed' && onMatchCompleted) {
        await onMatchCompleted(activeMatch.tournamentId, activeMatch.id, winnerTeamId);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleScoreBall = async (runs: number) => {
    if (!canScore || busyBall) return;
    setBusyBall(true);
    try {
      const result = applyDelivery(liveState, oversLimit, {
        runs,
        extraType,
        isWicket: wicketMode,
        wicketType: wicketMode ? wicketType : '',
        customNote,
      });

      const ballId = `ball_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const ballPath = `matches/${activeMatch.id}/balls/${ballId}`;
      try {
        await setDoc(doc(db, 'matches', activeMatch.id, 'balls', ballId), {
          id: ballId,
          matchId: activeMatch.id,
          innings: liveState.innings,
          overNumber: result.overNumber,
          ballInOver: result.ballInOver,
          batsman: liveState.strikerName,
          bowler: liveState.bowlerName,
          runs,
          extraType,
          isWicket: wicketMode,
          wicketType: wicketMode ? wicketType : '',
          commentary: result.commentary,
          scoreSnapshot: result.scoreSnapshot,
          createdBy: currentUid,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, ballPath);
      }

      let nextStatus: Match['status'] = 'live';
      let summary = activeMatch.resultSummary;
      let winnerId = '';

      if (result.autoCompletedSummary) {
        nextStatus = 'completed';
        summary = result.autoCompletedSummary.resultSummary;
        winnerId = result.autoCompletedSummary.winnerTeamId;
      } else if (result.nextState.innings === 2 && result.nextState.target > 0) {
        const remRuns = Math.max(0, result.nextState.target - result.nextState.innings2.runs);
        const remBalls = Math.max(0, oversLimit * 6 - result.nextState.innings2.balls);
        summary = `${result.nextState.innings2.teamShort} need ${remRuns} off ${remBalls} balls`;
      } else {
        summary = `1st Innings · ${result.nextState.innings1.teamShort} ${result.nextState.innings1.runs}/${result.nextState.innings1.wickets}`;
      }

      await persistMatchUpdate(result.nextState, nextStatus, summary, winnerId);
      setExtraType('none');
      setWicketMode(false);
      setCustomNote('');
    } finally {
      setBusyBall(false);
    }
  };

  const handleUndo = async () => {
    if (!canScore || busyBall) return;
    const reverted = undoLastChip(liveState);
    if (!reverted) return;
    setBusyBall(true);
    try {
      if (ballsLog.length > 0) {
        const latest = ballsLog[0];
        try {
          await deleteDoc(doc(db, 'matches', activeMatch.id, 'balls', latest.id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `matches/${activeMatch.id}/balls/${latest.id}`);
        }
      }
      await persistMatchUpdate(
        reverted,
        'live',
        `${reverted.innings === 2 ? reverted.innings2.teamShort : reverted.innings1.teamShort} ${
          reverted.innings === 2 ? reverted.innings2.runs : reverted.innings1.runs
        }/${reverted.innings === 2 ? reverted.innings2.wickets : reverted.innings1.wickets}`
      );
    } finally {
      setBusyBall(false);
    }
  };

  const handleSwapStrike = async () => {
    if (!canScore || busyBall) return;
    const next = swapStrike(liveState);
    await persistMatchUpdate(next, 'live', activeMatch.resultSummary);
  };

  const handleStartSecondInnings = async () => {
    if (!canScore || busyBall || liveState.innings === 2) return;
    const next = startSecondInnings(liveState, teamBObj?.players, teamAObj?.players);
    await persistMatchUpdate(
      next,
      'live',
      `${next.innings2.teamShort} need ${next.target} runs to win`
    );
  };

  const handleCompleteMatch = async () => {
    if (!canScore || busyBall) return;
    const r1 = liveState.innings1.runs;
    const r2 = liveState.innings2.runs;
    let winnerId = '';
    let summary = 'Match Tied';
    if (r1 > r2) {
      winnerId = liveState.innings1.teamId;
      summary = `${liveState.innings1.teamName} won by ${r1 - r2} run${r1 - r2 > 1 ? 's' : ''}`;
    } else if (r2 > r1) {
      winnerId = liveState.innings2.teamId;
      const wLeft = Math.max(1, 10 - liveState.innings2.wickets);
      summary = `${liveState.innings2.teamName} won by ${wLeft} wicket${wLeft > 1 ? 's' : ''}`;
    }
    await persistMatchUpdate(liveState, 'completed', summary, winnerId);
  };

  const handleSavePlayersAndStream = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canScore) return;
    const next: CricketLiveState = {
      ...liveState,
      strikerName: strikerInput.trim() || liveState.strikerName,
      nonStrikerName: nonStrikerInput.trim() || liveState.nonStrikerName,
      bowlerName: bowlerInput.trim() || liveState.bowlerName,
    };
    const matchPath = `matches/${activeMatch.id}`;
    try {
      await updateDoc(doc(db, 'matches', activeMatch.id), {
        streamUrl: streamInput.trim(),
        liveState: next,
        updatedBy: currentUid,
        updatedAt: serverTimestamp(),
      });
      setEditingPlayers(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, matchPath);
    }
  };

  const openPlayersModal = () => {
    setStrikerInput(liveState.strikerName);
    setNonStrikerInput(liveState.nonStrikerName);
    setBowlerInput(liveState.bowlerName);
    setStreamInput(activeMatch.streamUrl || '');
    setEditingPlayers(true);
  };

  return (
    <div className="space-y-6">
      {/* Connecting Navigation Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToSchedule}
            className="ios-bubble-btn px-4 py-2 rounded-full bg-white/60 dark:bg-white/[0.06] border border-slate-900/15 dark:border-white/20 backdrop-blur-xl text-xs font-semibold text-slate-800 dark:text-white flex items-center gap-1.5 hover:bg-white/90 dark:hover:bg-white/[0.12] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Schedule</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenStandings(activeMatch.tournamentId)}
            className="ios-bubble-btn px-4 py-2 rounded-full bg-white/60 dark:bg-white/[0.06] border border-slate-900/15 dark:border-white/20 backdrop-blur-xl text-xs font-semibold text-slate-800 dark:text-white flex items-center gap-1.5 hover:bg-white/90 dark:hover:bg-white/[0.12] cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5 text-[#5B3DF5] dark:text-[#A594FF]" />
            <span>Tournament Table & NRR</span>
          </button>
        </div>

        {/* Viewer vs Scorer Switch */}
        <div className="flex items-center gap-2">
          {canScore ? (
            <div className="flex items-center gap-1 p-1 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/[0.12] backdrop-blur-xl">
              <button
                type="button"
                onClick={() => onToggleScorerMode(false)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  !scorerMode
                    ? 'bg-[#5B3DF5] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300/80'
                }`}
              >
                Fan Scoreboard
              </button>
              <button
                type="button"
                onClick={() => onToggleScorerMode(true)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  scorerMode
                    ? 'bg-[#5B3DF5] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300/80'
                }`}
              >
                Live Scorer Pad
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              className="ios-bubble-btn px-4 py-2 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-[#5B3DF5]/25 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Unlock Live Scorer</span>
            </button>
          )}
        </div>
      </div>

      {/* Match Switcher Bubbles (Tape-Ball & Cricket only) */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
        {cricketMatches.map((m) => {
          const active = m.id === activeMatch.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMatchId(m.id)}
              className={`ios-bubble-btn shrink-0 px-4 py-2.5 rounded-2xl border backdrop-blur-xl text-left cursor-pointer ${
                active
                  ? 'bg-[#5B3DF5] text-white border-transparent shadow-lg shadow-[#5B3DF5]/25'
                  : 'bg-white/65 dark:bg-white/[0.055] text-slate-800 dark:text-slate-200 border-slate-900/10 dark:border-white/[0.12] hover:bg-white/85 dark:hover:bg-white/[0.10]'
              }`}
            >
              <p className="text-xs font-bold whitespace-nowrap">
                {m.teamAShort} vs {m.teamBShort}
              </p>
              <p className="text-[11px] opacity-80 whitespace-nowrap">
                {m.status === 'live' ? 'LIVE' : m.status} · {m.round}
              </p>
            </button>
          );
        })}
      </div>

      {/* Main Live Scoreboard + Scorer Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left / Center Column: Scoreboard & Scorer */}
        <div className="lg:col-span-7 space-y-5">
          {/* Scoreboard iOS Widget */}
          <div className="ios-widget relative overflow-hidden bg-[#0A071E] text-white border border-white/15 shadow-2xl shadow-black/35">
            {!heroImgError ? (
              <img
                src="/src/assets/images/tapeball_cricket_night_1797147980705.jpg"
                alt="Tape-Ball floodlight match"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgError(true)}
                className="absolute inset-0 w-full h-full object-cover opacity-35"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[#060512] via-[#24186B] to-[#080618]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#060512]/95 via-[#100B2C]/80 to-[#241866]/55" />

            <div className="relative z-10 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <span>
                  {activeMatch.tournamentName} · {activeMatch.round} · {activeMatch.venue}
                </span>
                <span className="font-bold text-emerald-400">
                  {activeMatch.status === 'live'
                    ? 'LIVE NOW'
                    : activeMatch.status === 'completed'
                    ? 'FINAL'
                    : 'SCHEDULED'}
                </span>
              </div>

              <div className="flex flex-wrap items-end justify-between gap-6">
                <div>
                  <p className="text-sm font-semibold text-emerald-300">
                    {activeInnings.teamName} · Innings {liveState.innings}
                  </p>
                  <div className="flex items-baseline gap-3 mt-1">
                    <span className="text-5xl font-extrabold font-mono-num tracking-tight">
                      {activeInnings.runs}/{activeInnings.wickets}
                    </span>
                    <span className="text-lg font-mono-num text-slate-300">
                      ({formatOvers(activeInnings.balls)} / {oversLimit} ov)
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-5 text-right">
                  <div>
                    <p className="text-[11px] text-slate-400">CRR</p>
                    <p className="text-lg font-bold font-mono-num">{crr}</p>
                  </div>
                  {liveState.innings === 2 && liveState.target > 0 && (
                    <>
                      <div>
                        <p className="text-[11px] text-slate-400">Target</p>
                        <p className="text-lg font-bold font-mono-num text-amber-300">
                          {liveState.target}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">RRR</p>
                        <p className="text-lg font-bold font-mono-num text-emerald-300">{rrr}</p>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Match Summary / Equation */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10 text-xs">
                <span className="font-semibold text-slate-100">
                  {activeMatch.resultSummary ||
                    (liveState.innings === 2
                      ? `${activeInnings.teamShort} need ${runsNeeded} off ${ballsRemaining} balls`
                      : `${liveState.innings1.teamShort} batting first`)}
                </span>
                <span className="font-mono-num text-slate-300">
                  1st Inn: {liveState.innings1.teamShort} {liveState.innings1.runs}/
                  {liveState.innings1.wickets} ({formatOvers(liveState.innings1.balls)})
                </span>
              </div>

              {/* This Over Bubble Strip */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-semibold text-slate-400 mr-1">This over</span>
                {liveState.thisOver.length === 0 ? (
                  <span className="text-xs text-slate-400">New over starting</span>
                ) : (
                  liveState.thisOver.map((chip, idx) => {
                    const isW = chip.includes('W') && !chip.startsWith('WD');
                    const isBoundary = chip === '4' || chip === '6';
                    return (
                      <span
                        key={`${chip}-${idx}`}
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold font-mono-num ${
                          isW
                            ? 'bg-rose-500 text-white'
                            : isBoundary
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-white/15 text-white'
                        }`}
                      >
                        {chip}
                      </span>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Batter & Bowler iOS Stat Widgets */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-500 dark:text-slate-300/75">
                  Batters at Crease
                </h3>
                {canScore && (
                  <button
                    type="button"
                    onClick={openPlayersModal}
                    className="text-xs font-semibold text-[#5B3DF5] dark:text-[#A594FF] cursor-pointer"
                  >
                    Edit Names
                  </button>
                )}
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                  <span className="truncate">{liveState.strikerName} *</span>
                  <span className="font-mono-num">
                    {liveState.strikerRuns} ({liveState.strikerBalls})
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                  <span className="truncate">{liveState.nonStrikerName}</span>
                  <span className="font-mono-num">
                    {liveState.nonStrikerRuns} ({liveState.nonStrikerBalls})
                  </span>
                </div>
              </div>
            </div>

            <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-500 dark:text-slate-300/75">
                  Current Bowler
                </h3>
                <span className="text-xs font-mono-num text-slate-500 dark:text-slate-300/75">
                  Extras WD {activeInnings.wides} · NB {activeInnings.noBalls}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm font-bold text-slate-900 dark:text-white">
                <span className="truncate">{liveState.bowlerName}</span>
                <span className="font-mono-num">
                  {liveState.bowlerWickets}-{liveState.bowlerRuns} ({formatOvers(liveState.bowlerBalls)})
                </span>
              </div>
            </div>
          </div>

          {/* Live Scorer iOS Bubble Keypad (Unlocked Admin/Scorer Only) */}
          {canScore && scorerMode && activeMatch.status !== 'completed' && (
            <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Tape-Ball Live Scoring Pad
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-300/75">
                    Tap extra or wicket modifier first if applicable, then tap runs scored.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={busyBall || liveState.recentBalls.length === 0}
                  className="ios-bubble-btn px-4 py-2 rounded-full bg-white/60 dark:bg-white/[0.06] border border-slate-900/15 dark:border-white/20 text-xs font-semibold text-slate-800 dark:text-white flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Undo Ball</span>
                </button>
              </div>

              {/* Modifiers */}
              <div className="flex flex-wrap items-center gap-2">
                {(['none', 'wide', 'noball', 'bye', 'legbye'] as const).map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setExtraType(ex)}
                    className={`ios-bubble-btn px-3.5 py-2 rounded-full text-xs font-semibold capitalize cursor-pointer ${
                      extraType === ex
                        ? 'bg-[#5B3DF5] text-white shadow-md shadow-[#5B3DF5]/25'
                        : 'bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {ex === 'none' ? 'Standard' : ex === 'noball' ? 'No Ball' : ex}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setWicketMode((w) => !w)}
                  className={`ios-bubble-btn px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
                    wicketMode
                      ? 'bg-rose-600 text-white shadow-md shadow-rose-600/25'
                      : 'bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-300'
                  }`}
                >
                  {wicketMode ? 'Wicket Armed' : '+ Wicket'}
                </button>
              </div>

              {wicketMode && (
                <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25">
                  <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                    Dismissal:
                  </span>
                  {['Bowled', 'Caught', 'Run Out', 'Stumped', 'Hit Wicket'].map((wt) => (
                    <button
                      key={wt}
                      type="button"
                      onClick={() => setWicketType(wt)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                        wicketType === wt
                          ? 'bg-rose-600 text-white'
                          : 'bg-white/75 dark:bg-white/[0.08] text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {wt}
                    </button>
                  ))}
                </div>
              )}

              {/* Run Bubbles */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                {[0, 1, 2, 3, 4, 6].map((r) => (
                  <button
                    key={r}
                    type="button"
                    disabled={busyBall}
                    onClick={() => handleScoreBall(r)}
                    className={`ios-bubble-btn h-14 rounded-2xl text-lg font-extrabold font-mono-num flex items-center justify-center cursor-pointer disabled:opacity-50 ${
                      r === 6
                        ? 'bg-emerald-500 hover:bg-emerald-600 text-slate-950 shadow-lg shadow-emerald-500/25'
                        : r === 4
                        ? 'bg-[#5B3DF5] hover:bg-[#4F32E6] text-white shadow-lg shadow-[#5B3DF5]/30'
                        : 'bg-slate-900/[0.04] dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/15 hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.12] text-slate-900 dark:text-white'
                    }`}
                  >
                    {r === 0 ? '• (0)' : r}
                  </button>
                ))}
              </div>

              {/* Optional Commentary Note */}
              <input
                type="text"
                maxLength={120}
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="Optional ball commentary note..."
                className="w-full px-4 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-xs text-slate-900 dark:text-white placeholder:text-slate-400"
              />

              {/* Match Control Actions */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-900/[0.08] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={handleSwapStrike}
                  className="ios-bubble-btn px-4 py-2.5 rounded-full bg-white/60 dark:bg-white/[0.06] border border-slate-900/15 dark:border-white/20 text-xs font-semibold text-slate-800 dark:text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>Swap Strike</span>
                </button>

                {liveState.innings === 1 && (
                  <button
                    type="button"
                    onClick={handleStartSecondInnings}
                    className="ios-bubble-btn px-4 py-2.5 rounded-full bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    Start 2nd Innings
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCompleteMatch}
                  className="ios-bubble-btn ml-auto px-5 py-2.5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-[#5B3DF5]/25 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Complete & Sync NRR</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Live Stream Viewer + Ball-by-Ball Commentary */}
        <div className="lg:col-span-5 space-y-5">
          {safeEmbed ? (
            <div className="ios-widget overflow-hidden bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25">
              <div className="px-5 py-3.5 border-b border-slate-900/[0.08] dark:border-white/[0.08] flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-rose-500" />
                  <span>Match Stream</span>
                </span>
                {canScore && (
                  <button
                    type="button"
                    onClick={openPlayersModal}
                    className="text-xs font-semibold text-[#5B3DF5] dark:text-[#A594FF] cursor-pointer"
                  >
                    Update Link
                  </button>
                )}
              </div>
              <div className="aspect-video bg-black">
                <iframe
                  src={safeEmbed}
                  title="Tape-Ball Live Stream"
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>
          ) : canScore ? (
            <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Live Stream Embed
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-300/75">
                  Attach a YouTube Live link for fans watching the scoreboard.
                </p>
              </div>
              <button
                type="button"
                onClick={openPlayersModal}
                className="ios-bubble-btn px-4 py-2 rounded-full bg-white/60 dark:bg-white/[0.06] border border-slate-900/15 dark:border-white/20 text-xs font-semibold text-slate-900 dark:text-white shrink-0 cursor-pointer"
              >
                Add Stream
              </button>
            </div>
          ) : null}

          {/* Ball-by-Ball Commentary */}
          <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Ball-by-Ball Commentary
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-300/75 font-mono-num">
                {ballsLog.length} events
              </span>
            </div>

            {ballsLog.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-300/75 py-6 text-center">
                No deliveries logged yet. Open Live Scorer Pad to start recording balls.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {ballsLog.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-start gap-3 pb-2.5 border-b border-slate-900/[0.06] dark:border-white/[0.06] last:border-b-0"
                  >
                    <span className="text-xs font-mono-num font-bold text-slate-500 dark:text-slate-400 w-10 shrink-0 pt-0.5">
                      {b.overNumber}.{b.ballInOver}
                    </span>
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold font-mono-num shrink-0 ${
                        b.isWicket
                          ? 'bg-rose-600 text-white'
                          : b.runs === 6 || b.runs === 4
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-900/[0.06] dark:bg-white/[0.10] text-slate-800 dark:text-white'
                      }`}
                    >
                      {b.isWicket ? 'W' : b.extraType === 'wide' ? 'WD' : b.runs}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                        {b.commentary}
                      </p>
                      <p className="text-[11px] font-mono-num text-slate-400 mt-0.5">
                        Score: {b.scoreSnapshot}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Players & Stream Modal */}
      {editingPlayers && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#05040F]/70 backdrop-blur-md">
          <form
            onSubmit={handleSavePlayersAndStream}
            className="w-full max-w-md ios-widget bg-white/90 dark:bg-[#0E0B22]/85 border border-slate-900/10 dark:border-white/15 p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Active Players & Stream Link
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Striker
                </label>
                <input
                  type="text"
                  value={strikerInput}
                  onChange={(e) => setStrikerInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Non-Striker
                </label>
                <input
                  type="text"
                  value={nonStrikerInput}
                  onChange={(e) => setNonStrikerInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Current Bowler
                </label>
                <input
                  type="text"
                  value={bowlerInput}
                  onChange={(e) => setBowlerInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  YouTube Live URL (optional)
                </label>
                <input
                  type="url"
                  value={streamInput}
                  onChange={(e) => setStreamInput(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPlayers(false)}
                className="px-4 py-2 rounded-full bg-white/60 dark:bg-white/[0.06] border border-slate-900/15 dark:border-white/20 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="ios-bubble-btn px-5 py-2 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold shadow-lg shadow-[#5B3DF5]/30 cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
