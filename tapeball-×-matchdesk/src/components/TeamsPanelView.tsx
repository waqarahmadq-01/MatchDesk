import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Crown,
  Plus,
  Radio,
  Trash2,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  AccessRole,
  Match,
  SPORT_META,
  SportType,
  Team,
  TeamStageStatus,
  Tournament,
  formatPlayerEntry,
  isCricketSport,
  parsePlayerEntry,
} from '../types';

interface TeamsPanelViewProps {
  tournaments: Tournament[];
  matches: Match[];
  teamsByTournament: Record<string, Team[]>;
  accessRole: AccessRole;
  isSafetyUnlocked: boolean;
  initialSport?: SportType | 'all';
  onOpenLiveMatch: (matchId: string, startScorer: boolean) => void;
  onOpenStandings: (tournamentId: string) => void;
  onAddPlayerToTeam: (
    tournamentId: string,
    team: Team,
    playerEntry: string,
    makeCaptain: boolean
  ) => Promise<void>;
  onRemovePlayerFromTeam: (
    tournamentId: string,
    team: Team,
    index: number
  ) => Promise<void>;
  onPromoteTeamStage: (
    tournament: Tournament,
    team: Team,
    stage: TeamStageStatus
  ) => Promise<void>;
}

const ROLE_PRESETS: Record<SportType, string[]> = {
  tapeball: ['Captain', 'Opener', 'Batsman', 'All-Rounder', 'Wicketkeeper', 'Fast Bowler', 'Spin Bowler'],
  cricket: ['Captain', 'Opener', 'Batsman', 'All-Rounder', 'Wicketkeeper', 'Fast Bowler', 'Spin Bowler'],
  football: ['Captain', 'Striker', 'Winger', 'Midfielder', 'Defender', 'Goalkeeper'],
  basketball: ['Captain', 'Point Guard', 'Shooting Guard', 'Small Forward', 'Power Forward', 'Center'],
  badminton: ['Captain', 'Singles', 'Doubles Specialist', 'Mixed Doubles'],
  tennis: ['Captain', 'Singles', 'Doubles Specialist'],
  volleyball: ['Captain', 'Setter', 'Outside Hitter', 'Middle Blocker', 'Libero'],
};

const STAGE_LABELS: Record<TeamStageStatus, string> = {
  group: 'Group Stage',
  semifinal: 'Semifinalist',
  final: 'Finalist',
  champion: 'Champion',
  eliminated: 'Eliminated',
};

export const TeamsPanelView: React.FC<TeamsPanelViewProps> = ({
  tournaments,
  matches,
  teamsByTournament,
  accessRole,
  isSafetyUnlocked,
  initialSport = 'all',
  onOpenLiveMatch,
  onOpenStandings,
  onAddPlayerToTeam,
  onRemovePlayerFromTeam,
  onPromoteTeamStage,
}) => {
  const [selectedSport, setSelectedSport] = useState<SportType | 'all'>(initialSport);
  const [selectedTeamId, setSelectedTeamId] = useState<string>('all');

  useEffect(() => {
    setSelectedSport(initialSport);
    setSelectedTeamId('all');
  }, [initialSport]);
  const [addingForTeamId, setAddingForTeamId] = useState<string | null>(null);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerRole, setNewPlayerRole] = useState('Batsman');
  const [makeCaptain, setMakeCaptain] = useState(false);
  const [busy, setBusy] = useState(false);

  const isFullAdmin =
    isSafetyUnlocked && (accessRole === 'master' || accessRole === 'admin');

  // Flatten teams with their tournament & sport info
  const allTeamEntries = useMemo(() => {
    const entries: { team: Team; tournament: Tournament }[] = [];
    for (const tour of tournaments) {
      const tList = teamsByTournament[tour.id] || [];
      for (const team of tList) {
        entries.push({ team, tournament: tour });
      }
    }
    return entries;
  }, [tournaments, teamsByTournament]);

  const gameCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allTeamEntries.length };
    for (const sp of Object.keys(SPORT_META) as SportType[]) {
      counts[sp] = allTeamEntries.filter((e) => e.tournament.sport === sp).length;
    }
    return counts;
  }, [allTeamEntries]);

  const visibleEntries = useMemo(() => {
    return allTeamEntries.filter((entry) => {
      if (selectedSport !== 'all' && entry.tournament.sport !== selectedSport) {
        return false;
      }
      if (selectedTeamId !== 'all' && entry.team.id !== selectedTeamId) {
        return false;
      }
      return true;
    });
  }, [allTeamEntries, selectedSport, selectedTeamId]);

  const handleAddPlayerSubmit = async (
    e: React.FormEvent,
    tournament: Tournament,
    team: Team
  ) => {
    e.preventDefault();
    if (!newPlayerName.trim()) return;
    setBusy(true);
    try {
      const entry = formatPlayerEntry(newPlayerName, makeCaptain ? 'Captain' : newPlayerRole);
      await onAddPlayerToTeam(tournament.id, team, entry, makeCaptain);
      setNewPlayerName('');
      setMakeCaptain(false);
      setAddingForTeamId(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Game Selector Bubbles */}
      <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Games, Teams & Player Rosters
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-300/75 mt-0.5">
              Click any game name to inspect all registered teams, captains, player roles, and scheduled fixtures.
            </p>
          </div>
          <span className="text-xs font-mono-num text-slate-500 dark:text-slate-300/75">
            {visibleEntries.length} team{visibleEntries.length === 1 ? '' : 's'} shown
          </span>
        </div>

        {/* Clickable Game Bubbles */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setSelectedSport('all');
              setSelectedTeamId('all');
            }}
            className={`ios-bubble-btn px-4 py-2 rounded-full text-xs font-bold border backdrop-blur-xl cursor-pointer ${
              selectedSport === 'all'
                ? 'bg-[#5B3DF5] text-white border-transparent shadow-md shadow-[#5B3DF5]/30'
                : 'bg-white/60 dark:bg-white/[0.05] text-slate-800 dark:text-slate-200 border-slate-900/10 dark:border-white/15 hover:bg-white/85 dark:hover:bg-white/[0.10]'
            }`}
          >
            All Games ({gameCounts.all || 0})
          </button>

          {(Object.keys(SPORT_META) as SportType[]).map((sp) => {
            const meta = SPORT_META[sp];
            const active = selectedSport === sp;
            const count = gameCounts[sp] || 0;
            return (
              <button
                key={sp}
                type="button"
                onClick={() => {
                  setSelectedSport(sp);
                  setSelectedTeamId('all');
                }}
                className={`ios-bubble-btn px-4 py-2 rounded-full text-xs font-bold border backdrop-blur-xl cursor-pointer ${
                  active
                    ? 'bg-[#5B3DF5] text-white border-transparent shadow-md shadow-[#5B3DF5]/30'
                    : 'bg-white/60 dark:bg-white/[0.05] text-slate-800 dark:text-slate-200 border-slate-900/10 dark:border-white/15 hover:bg-white/85 dark:hover:bg-white/[0.10]'
                }`}
              >
                {meta.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Quick Team Filter Strip for selected game */}
        {allTeamEntries.filter((e) => selectedSport === 'all' || e.tournament.sport === selectedSport).length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pt-1 pb-1">
            <button
              type="button"
              onClick={() => setSelectedTeamId('all')}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                selectedTeamId === 'all'
                  ? 'bg-[#5B3DF5] text-white border-transparent'
                  : 'bg-slate-900/[0.04] dark:bg-white/[0.05] text-slate-600 dark:text-slate-300 border-slate-900/10 dark:border-white/10'
              }`}
            >
              All Teams
            </button>
            {allTeamEntries
              .filter((e) => selectedSport === 'all' || e.tournament.sport === selectedSport)
              .map(({ team }) => (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => setSelectedTeamId(team.id)}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
                    selectedTeamId === team.id
                      ? 'bg-[#5B3DF5] text-white border-transparent'
                      : 'bg-slate-900/[0.04] dark:bg-white/[0.05] text-slate-700 dark:text-slate-300 border-slate-900/10 dark:border-white/10'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: team.colorHex || '#5B3DF5' }}
                  />
                  <span>{team.name}</span>
                </button>
              ))}
          </div>
        )}
      </div>

      {/* Teams Grid */}
      {visibleEntries.length === 0 ? (
        <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] p-10 text-center space-y-2">
          <Users className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            No teams registered for this game yet
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-300/75">
            Select another game above or create a tournament and teams from the Admin panel.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {visibleEntries.map(({ team, tournament }) => {
            const meta = SPORT_META[tournament.sport];
            const cricket = isCricketSport(tournament.sport);
            const teamMatches = matches.filter(
              (m) => m.teamAId === team.id || m.teamBId === team.id
            );
            const parsedPlayers = team.players.map((p) =>
              parsePlayerEntry(p, team.captainName)
            );
            const stage: TeamStageStatus = team.stageStatus || 'group';
            const roleOptions = ROLE_PRESETS[tournament.sport] || ['Captain', 'Player'];

            return (
              <article
                key={team.id}
                className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-5">
                  {/* Team Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-12 h-12 rounded-2xl flex items-center justify-center text-sm font-extrabold text-white shrink-0"
                        style={{ backgroundColor: team.colorHex || '#10B981' }}
                      >
                        {team.shortName}
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                          {team.name}
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          <span className={`font-semibold ${meta.accentClass}`}>{meta.label}</span>
                          {' · '}
                          {tournament.name}
                          {' · '}
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {STAGE_LABELS[stage]}
                          </span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenStandings(tournament.id)}
                      className="text-xs font-semibold text-[#5B3DF5] dark:text-[#A594FF] hover:underline shrink-0 cursor-pointer"
                    >
                      Table &rarr;
                    </button>
                  </div>

                  {/* Captain Highlight Row */}
                  <div className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.08] px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs">
                      <Crown className="w-4 h-4 text-amber-500 shrink-0" />
                      <span className="text-slate-500 dark:text-slate-300/75">Team Captain:</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {team.captainName || 'Not assigned'}
                      </span>
                    </div>
                    <span className="text-xs font-mono-num text-slate-500 dark:text-slate-300/75">
                      {parsedPlayers.length} players
                    </span>
                  </div>

                  {/* Players & Roles List */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-slate-500 dark:text-slate-300/75">
                        Squad & Player Roles
                      </h3>
                      {isFullAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setAddingForTeamId(addingForTeamId === team.id ? null : team.id);
                            setNewPlayerRole(roleOptions[1] || 'Player');
                          }}
                          className="text-xs font-semibold text-[#5B3DF5] dark:text-[#A594FF] flex items-center gap-1 cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Add Player</span>
                        </button>
                      )}
                    </div>

                    {addingForTeamId === team.id && isFullAdmin && (
                      <form
                        onSubmit={(e) => handleAddPlayerSubmit(e, tournament, team)}
                        className="rounded-2xl bg-[#5B3DF5]/[0.08] dark:bg-[#5B3DF5]/[0.14] border border-[#5B3DF5]/20 dark:border-[#8B75FF]/25 p-3.5 space-y-2.5"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            required
                            type="text"
                            value={newPlayerName}
                            onChange={(e) => setNewPlayerName(e.target.value)}
                            placeholder="Player full name"
                            className="px-3 py-2 rounded-xl bg-white/80 dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/15 text-xs text-slate-900 dark:text-white"
                          />
                          <select
                            value={newPlayerRole}
                            onChange={(e) => setNewPlayerRole(e.target.value)}
                            className="px-3 py-2 rounded-xl bg-white/80 dark:bg-[#110D28] border border-slate-900/10 dark:border-white/15 text-xs text-slate-900 dark:text-white"
                          >
                            {roleOptions.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={makeCaptain}
                              onChange={(e) => setMakeCaptain(e.target.checked)}
                              className="rounded"
                            />
                            <span>Set as Team Captain</span>
                          </label>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setAddingForTeamId(null)}
                              className="px-3 py-1.5 rounded-full text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={busy}
                              className="ios-bubble-btn px-3.5 py-1.5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Save Player</span>
                            </button>
                          </div>
                        </div>
                      </form>
                    )}

                    {parsedPlayers.length === 0 ? (
                      <p className="text-xs text-slate-400 py-2">No players added yet.</p>
                    ) : (
                      <div className="divide-y divide-slate-900/[0.07] dark:divide-white/[0.07]">
                        {parsedPlayers.map((pl, idx) => (
                          <div
                            key={`${pl.name}-${idx}`}
                            className="py-2 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono-num text-slate-400 w-5 shrink-0">
                                {idx + 1}.
                              </span>
                              <span className="font-semibold text-slate-900 dark:text-white truncate">
                                {pl.name}
                              </span>
                              {pl.isCaptain && (
                                <span className="font-bold text-amber-600 dark:text-amber-400 shrink-0">
                                  (C)
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-slate-500 dark:text-slate-300/75">
                                {pl.role}
                              </span>
                              {isFullAdmin && (
                                <button
                                  type="button"
                                  aria-label={`Remove ${pl.name}`}
                                  onClick={() => onRemovePlayerFromTeam(tournament.id, team, idx)}
                                  className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Team Fixtures List */}
                  <div className="space-y-2 pt-2 border-t border-slate-900/[0.08] dark:border-white/[0.08]">
                    <h3 className="text-xs font-bold text-slate-500 dark:text-slate-300/75">
                      Team Fixtures ({teamMatches.length})
                    </h3>
                    {teamMatches.length === 0 ? (
                      <p className="text-xs text-slate-400">No fixtures scheduled yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {teamMatches.map((m) => {
                          const oppName = m.teamAId === team.id ? m.teamBName : m.teamAName;
                          const timeStr = new Date(m.scheduledAt).toLocaleString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          });
                          return (
                            <div
                              key={m.id}
                              className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.08] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  vs {oppName} · {m.round}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-300/75 flex items-center gap-1.5">
                                  <Calendar className="w-3 h-3 shrink-0" />
                                  <span>
                                    {timeStr} · {m.venue} ·{' '}
                                    {m.status === 'live'
                                      ? 'LIVE'
                                      : m.resultSummary || m.status}
                                  </span>
                                </p>
                              </div>
                              {cricket && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenLiveMatch(m.id, isSafetyUnlocked && accessRole !== 'viewer')
                                  }
                                  className="ios-bubble-btn px-3 py-1.5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                                >
                                  <Radio className="w-3 h-3" />
                                  <span>{m.status === 'live' ? 'Live' : 'Scorecard'}</span>
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Admin Direct Stage Promotion Buttons */}
                {isFullAdmin && (
                  <div className="pt-3 border-t border-slate-900/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-300/75 flex items-center gap-1">
                      <Trophy className="w-3.5 h-3.5 text-amber-500" />
                      <span>Advance Team:</span>
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onPromoteTeamStage(tournament, team, 'semifinal')}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                          stage === 'semifinal'
                            ? 'bg-[#5B3DF5] text-white'
                            : 'bg-slate-900/[0.05] dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-white/[0.12]'
                        }`}
                      >
                        To Semifinals
                      </button>
                      <button
                        type="button"
                        onClick={() => onPromoteTeamStage(tournament, team, 'final')}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                          stage === 'final'
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-900/[0.05] dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-white/[0.12]'
                        }`}
                      >
                        To Finals
                      </button>
                      <button
                        type="button"
                        onClick={() => onPromoteTeamStage(tournament, team, 'champion')}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                          stage === 'champion'
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-slate-900/[0.05] dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-white/[0.12]'
                        }`}
                      >
                        Champion
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
