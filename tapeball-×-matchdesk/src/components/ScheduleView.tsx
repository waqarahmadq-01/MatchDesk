import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Edit3,
  Radio,
  Search,
  Trophy,
  Lock,
  CheckCircle2,
} from 'lucide-react';
import {
  AccessRole,
  Match,
  MatchStatus,
  SPORT_META,
  SportType,
  Tournament,
  isCricketSport,
} from '../types';
import { formatOvers } from '../lib/cricketEngine';

interface ScheduleViewProps {
  tournaments: Tournament[];
  matches: Match[];
  loading: boolean;
  accessRole: AccessRole;
  isSafetyUnlocked: boolean;
  selectedTournamentId: string;
  onSelectTournament: (id: string) => void;
  onOpenLiveMatch: (matchId: string, startScorerMode: boolean) => void;
  onOpenStandings: (tournamentId: string) => void;
  onOpenTeamsBySport: (sport: SportType | 'all') => void;
  onOpenAdmin: () => void;
  onOpenLogin: () => void;
  onUpdateNonCricketScore: (
    match: Match,
    scoreA: number,
    scoreB: number,
    status: MatchStatus,
    winnerTeamId: string,
    resultSummary: string
  ) => Promise<void>;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  tournaments,
  matches,
  loading,
  accessRole,
  isSafetyUnlocked,
  selectedTournamentId,
  onSelectTournament,
  onOpenLiveMatch,
  onOpenStandings,
  onOpenTeamsBySport,
  onOpenAdmin,
  onOpenLogin,
  onUpdateNonCricketScore,
}) => {
  const [sportFilter, setSportFilter] = useState<SportType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<MatchStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [arenaImgError, setArenaImgError] = useState(false);

  // Quick Final Score Editor for non-cricket sports
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [editScoreA, setEditScoreA] = useState(0);
  const [editScoreB, setEditScoreB] = useState(0);
  const [editStatus, setEditStatus] = useState<MatchStatus>('completed');
  const [savingScore, setSavingScore] = useState(false);

  const canManage = isSafetyUnlocked && (accessRole === 'master' || accessRole === 'admin' || accessRole === 'scorer');

  const liveCricketMatch = useMemo(
    () => matches.find((m) => m.status === 'live' && isCricketSport(m.sport)),
    [matches]
  );

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      if (selectedTournamentId !== 'all' && m.tournamentId !== selectedTournamentId) {
        return false;
      }
      if (sportFilter !== 'all' && m.sport !== sportFilter) return false;
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const t = tournaments.find((tour) => tour.id === m.tournamentId);
        const hit =
          m.teamAName.toLowerCase().includes(q) ||
          m.teamBName.toLowerCase().includes(q) ||
          m.tournamentName.toLowerCase().includes(q) ||
          m.venue.toLowerCase().includes(q) ||
          (t?.accessCode || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [matches, selectedTournamentId, sportFilter, statusFilter, searchQuery, tournaments]);

  const openNonCricketEditor = (m: Match) => {
    setEditingMatch(m);
    setEditScoreA(m.scoreA || 0);
    setEditScoreB(m.scoreB || 0);
    setEditStatus(m.status === 'scheduled' ? 'completed' : m.status);
  };

  const handleSaveNonCricket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMatch) return;
    setSavingScore(true);
    try {
      let winnerId = '';
      let summary = `${editingMatch.teamAShort} ${editScoreA} - ${editScoreB} ${editingMatch.teamBShort}`;
      if (editStatus === 'completed') {
        if (editScoreA > editScoreB) {
          winnerId = editingMatch.teamAId;
          summary = `${editingMatch.teamAName} won ${editScoreA}–${editScoreB}`;
        } else if (editScoreB > editScoreA) {
          winnerId = editingMatch.teamBId;
          summary = `${editingMatch.teamBName} won ${editScoreB}–${editScoreA}`;
        } else {
          summary = `Draw ${editScoreA}–${editScoreB}`;
        }
      }
      await onUpdateNonCricketScore(
        editingMatch,
        editScoreA,
        editScoreB,
        editStatus,
        winnerId,
        summary
      );
      setEditingMatch(null);
    } finally {
      setSavingScore(false);
    }
  };

  const sportTabs: { id: SportType | 'all'; label: string }[] = [
    { id: 'all', label: 'All Sports' },
    { id: 'tapeball', label: 'Tape-Ball' },
    { id: 'cricket', label: 'Cricket' },
    { id: 'football', label: 'Football' },
    { id: 'basketball', label: 'Basketball' },
    { id: 'badminton', label: 'Badminton' },
    { id: 'tennis', label: 'Tennis' },
    { id: 'volleyball', label: 'Volleyball' },
  ];

  return (
    <div className="space-y-8">
      {/* Hero iOS Widget Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 ios-widget relative overflow-hidden bg-[#0B0820] min-h-[268px] flex flex-col justify-end p-6 sm:p-8 border border-white/15 shadow-2xl shadow-black/30">
          {!arenaImgError ? (
            <img
              src="/src/assets/images/multisport_tournament_arena_1797147979753.jpg"
              alt="Multi-sport floodlit tournament complex"
              referrerPolicy="no-referrer"
              onError={() => setArenaImgError(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-55"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#060512] via-[#24186B] to-[#080618]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#060512]/95 via-[#130D3A]/65 to-[#2D1E82]/35" />
          <div className="relative z-10 max-w-2xl space-y-3">
            <p className="text-xs font-medium text-[#C4B8FF]">
              MatchDesk · Multi-Sport Schedule & Live Tape-Ball Scoring
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight [text-wrap:balance]">
              Multi-Sport Fixtures Connected to Live Tape-Ball Cricket
            </h1>
            <p className="text-sm sm:text-base text-slate-200/90 max-w-xl">
              Organize schedules, rosters, and standings across every sport, and launch ball-by-ball live scoring directly for Tape-Ball and Cricket matches.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              {liveCricketMatch ? (
                <button
                  type="button"
                  onClick={() => onOpenLiveMatch(liveCricketMatch.id, false)}
                  className="ios-bubble-btn px-6 py-2.5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-sm font-semibold flex items-center gap-2 shadow-lg shadow-[#5B3DF5]/35 cursor-pointer whitespace-nowrap"
                >
                  <Radio className="w-4 h-4" />
                  <span>Watch Live Cricket</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenStandings(selectedTournamentId)}
                  className="ios-bubble-btn px-6 py-2.5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-sm font-semibold flex items-center gap-2 shadow-lg shadow-[#5B3DF5]/35 cursor-pointer whitespace-nowrap"
                >
                  <Trophy className="w-4 h-4" />
                  <span>View Standings & NRR</span>
                </button>
              )}

              <button
                type="button"
                onClick={canManage ? onOpenAdmin : onOpenLogin}
                className="ios-bubble-btn px-5 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/30 backdrop-blur-xl text-white text-sm font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span>{canManage ? 'Open Admin Desk' : 'Unlock Admin with Safety Code'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Companion iOS Widget: Quick Connect & Stats */}
        <div className="lg:col-span-4 ios-widget bg-white/70 dark:bg-white/[0.055] p-6 border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/30 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Tournament Hub
              </h2>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-300/75">
                Live Sync
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.08] p-3.5">
                <p className="text-xs text-slate-500 dark:text-slate-300/75">Tournaments</p>
                <p className="text-2xl font-bold font-mono-num text-slate-900 dark:text-white mt-0.5">
                  {tournaments.length}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.08] p-3.5">
                <p className="text-xs text-slate-500 dark:text-slate-300/75">Total Fixtures</p>
                <p className="text-2xl font-bold font-mono-num text-slate-900 dark:text-white mt-0.5">
                  {matches.length}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#5B3DF5]/[0.08] dark:bg-[#5B3DF5]/[0.14] p-3.5 border border-[#5B3DF5]/20 dark:border-[#8B75FF]/25">
              <p className="text-xs font-semibold text-[#4B2FE0] dark:text-[#C4B8FF]">
                Cricket-Only Live Scoring Rule
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-200/80 mt-1 leading-relaxed">
                Tape-Ball and Cricket fixtures connect directly to the live ball-by-ball scorer. Other sports record scheduled slots and final match results.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onOpenTeamsBySport('all')}
              className="ios-bubble-btn py-2.5 px-3 rounded-full bg-white/60 dark:bg-white/[0.06] border border-slate-900/15 dark:border-white/20 hover:bg-white/90 dark:hover:bg-white/[0.12] text-slate-900 dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Browse Teams</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenStandings(selectedTournamentId)}
              className="ios-bubble-btn py-2.5 px-3 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-md shadow-[#5B3DF5]/25 cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Standings</span>
            </button>
          </div>
        </div>
      </section>

      {/* Active Tournaments Bubble Strip */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            Tournaments
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search team, venue, or access code..."
              className="w-full pl-10 pr-4 py-2 rounded-full bg-white/70 dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/[0.14] backdrop-blur-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5B3DF5]"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => onSelectTournament('all')}
            className={`ios-bubble-btn shrink-0 px-4 py-3 rounded-2xl border backdrop-blur-xl text-left cursor-pointer ${
              selectedTournamentId === 'all'
                ? 'bg-[#5B3DF5] text-white border-transparent shadow-lg shadow-[#5B3DF5]/25'
                : 'bg-white/65 dark:bg-white/[0.055] text-slate-800 dark:text-slate-200 border-slate-900/10 dark:border-white/[0.12] hover:bg-white/85 dark:hover:bg-white/[0.10]'
            }`}
          >
            <p className="text-xs font-bold whitespace-nowrap">All Tournaments</p>
            <p className="text-[11px] opacity-75 whitespace-nowrap">
              {matches.length} fixtures
            </p>
          </button>

          {tournaments.map((t) => {
            const active = selectedTournamentId === t.id;
            const meta = SPORT_META[t.sport];
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTournament(t.id)}
                className={`ios-bubble-btn shrink-0 px-4 py-3 rounded-2xl border backdrop-blur-xl text-left cursor-pointer ${
                  active
                    ? 'bg-[#5B3DF5] text-white border-transparent shadow-lg shadow-[#5B3DF5]/25'
                    : 'bg-white/65 dark:bg-white/[0.055] text-slate-900 dark:text-white border-slate-900/10 dark:border-white/[0.12] hover:bg-white/85 dark:hover:bg-white/[0.10]'
                }`}
              >
                <p className="text-xs font-bold whitespace-nowrap">{t.name}</p>
                <p className="text-[11px] opacity-80 whitespace-nowrap">
                  {meta.shortLabel} · Code {t.accessCode}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Filter Bar (iOS Frosted Glass Segmented Controls) */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/[0.12] backdrop-blur-xl overflow-x-auto">
          {sportTabs.map((tab) => {
            const active = sportFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSportFilter(tab.id)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#5B3DF5] text-white shadow-sm shadow-[#5B3DF5]/30'
                    : 'text-slate-600 dark:text-slate-300/80 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/[0.12] backdrop-blur-xl self-start">
          {(['all', 'live', 'scheduled', 'completed'] as const).map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#5B3DF5] text-white shadow-sm shadow-[#5B3DF5]/30'
                    : 'text-slate-600 dark:text-slate-300/80 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {st}
              </button>
            );
          })}
        </div>
      </section>

      {/* Fixtures Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="ios-widget h-56 bg-white/60 dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/[0.12] animate-pulse p-6"
            />
          ))}
        </div>
      ) : filteredMatches.length === 0 ? (
        <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] p-10 text-center space-y-3">
          <Calendar className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            No fixtures match your filter
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-300/75 max-w-md mx-auto">
            Switch sport filters or sign in to the Admin Panel to create tournaments and schedule matches.
          </p>
          <button
            type="button"
            onClick={canManage ? onOpenAdmin : onOpenLogin}
            className="ios-bubble-btn px-5 py-2.5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold shadow-lg shadow-[#5B3DF5]/25 cursor-pointer"
          >
            {canManage ? 'Schedule a Match' : 'Admin Login'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredMatches.map((m) => {
            const cricket = isCricketSport(m.sport);
            const meta = SPORT_META[m.sport];
            const dateLabel = new Date(m.scheduledAt).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            const teamAScoreDisplay = cricket && m.liveState
              ? `${m.liveState.innings1.runs}/${m.liveState.innings1.wickets} (${formatOvers(m.liveState.innings1.balls)})`
              : `${m.scoreA}`;

            const teamBScoreDisplay = cricket && m.liveState
              ? m.liveState.innings === 2 || m.status === 'completed'
                ? `${m.liveState.innings2.runs}/${m.liveState.innings2.wickets} (${formatOvers(m.liveState.innings2.balls)})`
                : 'Yet to bat'
              : `${m.scoreB}`;

            return (
              <article
                key={m.id}
                className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] p-5 flex flex-col justify-between gap-4 shadow-lg shadow-slate-950/5 dark:shadow-black/25 hover:border-[#5B3DF5]/40 dark:hover:border-white/25"
              >
                <div className="space-y-4">
                  {/* Unboxed clean metadata header */}
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-1.5 min-w-0 truncate">
                      <button
                        type="button"
                        onClick={() => onOpenTeamsBySport(m.sport)}
                        className={`font-semibold hover:underline cursor-pointer ${meta.accentClass}`}
                      >
                        {meta.shortLabel}
                      </button>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{m.round}</span>
                    </div>
                    <span
                      className={`font-semibold shrink-0 ${
                        m.status === 'live'
                          ? 'text-rose-600 dark:text-rose-400'
                          : m.status === 'completed'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {m.status === 'live'
                        ? 'LIVE'
                        : m.status === 'completed'
                        ? 'Completed'
                        : dateLabel}
                    </span>
                  </div>

                  {/* Matchup */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-slate-900/[0.06] dark:bg-white/[0.10] border border-slate-900/[0.06] dark:border-white/10 flex items-center justify-center text-xs font-bold text-slate-800 dark:text-white shrink-0">
                          {m.teamAShort}
                        </div>
                        <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {m.teamAName}
                        </span>
                      </div>
                      <span className="text-sm font-bold font-mono-num text-slate-900 dark:text-white shrink-0">
                        {m.status === 'scheduled' && !m.liveState ? '—' : teamAScoreDisplay}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-slate-900/[0.06] dark:bg-white/[0.10] border border-slate-900/[0.06] dark:border-white/10 flex items-center justify-center text-xs font-bold text-slate-800 dark:text-white shrink-0">
                          {m.teamBShort}
                        </div>
                        <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {m.teamBName}
                        </span>
                      </div>
                      <span className="text-sm font-bold font-mono-num text-slate-900 dark:text-white shrink-0">
                        {m.status === 'scheduled' && !m.liveState ? '—' : teamBScoreDisplay}
                      </span>
                    </div>
                  </div>

                  {/* Venue & Result Summary */}
                  <div className="text-xs text-slate-500 dark:text-slate-300/75 space-y-1 pt-2 border-t border-slate-900/[0.08] dark:border-white/[0.08]">
                    <p className="truncate">
                      {m.tournamentName} · {m.venue}
                      {cricket && m.oversLimit > 0 ? ` · ${m.oversLimit} overs` : ''}
                    </p>
                    {m.resultSummary && (
                      <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {m.resultSummary}
                      </p>
                    )}
                  </div>
                </div>

                {/* Connecting Buttons Footer */}
                <div className="pt-2 flex flex-wrap items-center gap-2">
                  {cricket ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenLiveMatch(m.id, false)}
                        className="ios-bubble-btn flex-1 py-2.5 px-3.5 rounded-full bg-white/60 dark:bg-white/[0.06] border border-slate-900/15 dark:border-white/20 hover:bg-white/90 dark:hover:bg-white/[0.12] text-slate-900 dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Radio className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                        <span>{m.status === 'live' ? 'Watch Live' : 'Scorecard'}</span>
                      </button>

                      {canManage ? (
                        <button
                          type="button"
                          onClick={() => onOpenLiveMatch(m.id, true)}
                          className="ios-bubble-btn flex-1 py-2.5 px-3.5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-md shadow-[#5B3DF5]/25 whitespace-nowrap cursor-pointer"
                        >
                          <span>Score Live</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onOpenLogin}
                          className="ios-bubble-btn py-2.5 px-3.5 rounded-full bg-white/60 dark:bg-white/[0.06] border border-slate-900/15 dark:border-white/25 hover:bg-white/90 dark:hover:bg-white/[0.14] text-slate-900 dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Lock className="w-3 h-3" />
                          <span>Scorer Login</span>
                        </button>
                      )}
                    </>
                  ) : (
                    <div className="w-full flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 dark:text-slate-300/70 truncate">
                        Final score only · No live ball scorer
                      </span>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => openNonCricketEditor(m)}
                          className="ios-bubble-btn py-2 px-3.5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-[#5B3DF5]/25 shrink-0 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Set Result</span>
                        </button>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenStandings(m.tournamentId)}
                    className="w-full py-1.5 text-xs font-medium text-slate-500 dark:text-slate-300/75 hover:text-[#5B3DF5] dark:hover:text-[#A594FF] transition-colors text-center cursor-pointer"
                  >
                    View Tournament Table &rarr;
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Non-Cricket Final Score Modal */}
      {editingMatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#05040F]/70 backdrop-blur-md">
          <form
            onSubmit={handleSaveNonCricket}
            className="w-full max-w-md ios-widget bg-white/90 dark:bg-[#0E0B22]/85 border border-slate-900/10 dark:border-white/15 p-6 space-y-5 shadow-2xl"
          >
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Record Final Match Result
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-300/75 mt-1">
                {SPORT_META[editingMatch.sport].label} · {editingMatch.teamAName} vs{' '}
                {editingMatch.teamBName}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {editingMatch.teamAShort} ({SPORT_META[editingMatch.sport].unitLabel})
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={editScoreA}
                  onChange={(e) => setEditScoreA(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-base font-bold font-mono-num text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {editingMatch.teamBShort} ({SPORT_META[editingMatch.sport].unitLabel})
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={editScoreB}
                  onChange={(e) => setEditScoreB(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-base font-bold font-mono-num text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Match Status
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/10">
                {(['scheduled', 'completed'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setEditStatus(st)}
                    className={`py-2 rounded-full text-xs font-semibold capitalize cursor-pointer ${
                      editStatus === st
                        ? 'bg-[#5B3DF5] text-white shadow-sm'
                        : 'text-slate-500 dark:text-slate-300'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingMatch(null)}
                className="px-4 py-2.5 rounded-full bg-white/60 dark:bg-white/[0.06] border border-slate-900/15 dark:border-white/20 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white/90 dark:hover:bg-white/[0.12] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingScore}
                className="ios-bubble-btn px-5 py-2.5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-[#5B3DF5]/30 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{savingScore ? 'Saving...' : 'Save Result'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
