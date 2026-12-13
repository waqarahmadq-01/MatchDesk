import React, { useMemo, useState } from 'react';
import { ArrowLeft, Radio, ShieldCheck, Sparkles, Trophy, Users } from 'lucide-react';
import {
  AccessRole,
  Match,
  SPORT_META,
  SportType,
  Team,
  Tournament,
  isCricketSport,
} from '../types';
import { calculateStandings, isKnockoutRound } from '../lib/cricketEngine';

interface StandingsViewProps {
  tournaments: Tournament[];
  matches: Match[];
  teamsByTournament: Record<string, Team[]>;
  selectedTournamentId: string;
  accessRole: AccessRole;
  isSafetyUnlocked: boolean;
  onSelectTournament: (id: string) => void;
  onBackToSchedule: () => void;
  onOpenTeamsBySport: (sport: SportType | 'all') => void;
  onOpenLiveMatch: (matchId: string, startScorer: boolean) => void;
  onGeneratePlayoffs: (tournament: Tournament) => Promise<string>;
}

export const StandingsView: React.FC<StandingsViewProps> = ({
  tournaments,
  matches,
  teamsByTournament,
  selectedTournamentId,
  accessRole,
  isSafetyUnlocked,
  onSelectTournament,
  onBackToSchedule,
  onOpenTeamsBySport,
  onOpenLiveMatch,
  onGeneratePlayoffs,
}) => {
  const [playoffMsg, setPlayoffMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const isFullAdmin =
    isSafetyUnlocked && (accessRole === 'master' || accessRole === 'admin');

  const activeTournament = useMemo(() => {
    if (selectedTournamentId !== 'all') {
      const found = tournaments.find((t) => t.id === selectedTournamentId);
      if (found) return found;
    }
    return tournaments[0] || null;
  }, [tournaments, selectedTournamentId]);

  const tournamentMatches = useMemo(() => {
    if (!activeTournament) return [];
    return matches.filter((m) => m.tournamentId === activeTournament.id);
  }, [matches, activeTournament]);

  const standings = useMemo(() => {
    if (!activeTournament) return [];
    const teams = teamsByTournament[activeTournament.id] || [];
    return calculateStandings(
      teams,
      tournamentMatches,
      activeTournament.sport,
      activeTournament.pointsPerWin ?? 2,
      activeTournament.pointsPerTie ?? 1
    );
  }, [activeTournament, teamsByTournament, tournamentMatches]);

  const knockoutMatches = useMemo(
    () => tournamentMatches.filter((m) => isKnockoutRound(m.round)),
    [tournamentMatches]
  );

  const liveOrNextCricket = useMemo(() => {
    if (!activeTournament || !isCricketSport(activeTournament.sport)) return null;
    return (
      tournamentMatches.find((m) => m.status === 'live') ||
      tournamentMatches.find((m) => m.status === 'scheduled') ||
      tournamentMatches[0] ||
      null
    );
  }, [activeTournament, tournamentMatches]);

  if (!activeTournament) {
    return (
      <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] p-10 text-center space-y-3">
        <Trophy className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">No Tournaments Yet</h2>
        <button
          type="button"
          onClick={onBackToSchedule}
          className="ios-bubble-btn px-5 py-2.5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold shadow-lg shadow-[#5B3DF5]/25 cursor-pointer"
        >
          Back to Schedule
        </button>
      </div>
    );
  }

  const cricket = isCricketSport(activeTournament.sport);
  const meta = SPORT_META[activeTournament.sport];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToSchedule}
            className="ios-bubble-btn px-4 py-2 rounded-full bg-white/60 dark:bg-white/[0.06] border border-slate-900/15 dark:border-white/20 backdrop-blur-xl text-xs font-semibold text-slate-800 dark:text-white flex items-center gap-1.5 hover:bg-white/90 dark:hover:bg-white/[0.12] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>View Fixtures in Schedule</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenTeamsBySport(activeTournament.sport)}
            className="ios-bubble-btn px-4 py-2 rounded-full bg-white/60 dark:bg-white/[0.06] border border-slate-900/15 dark:border-white/20 backdrop-blur-xl text-xs font-semibold text-slate-800 dark:text-white flex items-center gap-1.5 hover:bg-white/90 dark:hover:bg-white/[0.12] cursor-pointer"
          >
            <Users className="w-3.5 h-3.5 text-[#5B3DF5] dark:text-[#A594FF]" />
            <span>{meta.shortLabel} Teams & Players</span>
          </button>

          {liveOrNextCricket && (
            <button
              type="button"
              onClick={() => onOpenLiveMatch(liveOrNextCricket.id, false)}
              className="ios-bubble-btn px-4 py-2 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-[#5B3DF5]/25 cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Open Live Cricket</span>
            </button>
          )}
        </div>
      </div>

      {/* Tournament Bubble Switcher */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
        {tournaments.map((t) => {
          const active = t.id === activeTournament.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTournament(t.id)}
              className={`ios-bubble-btn shrink-0 px-4 py-2.5 rounded-2xl border backdrop-blur-xl text-left cursor-pointer ${
                active
                  ? 'bg-[#5B3DF5] text-white border-transparent shadow-lg shadow-[#5B3DF5]/25'
                  : 'bg-white/65 dark:bg-white/[0.055] text-slate-800 dark:text-slate-200 border-slate-900/10 dark:border-white/[0.12] hover:bg-white/85 dark:hover:bg-white/[0.10]'
              }`}
            >
              <p className="text-xs font-bold whitespace-nowrap">{t.name}</p>
              <p className="text-[11px] opacity-75 whitespace-nowrap">
                {SPORT_META[t.sport].shortLabel} · {t.season}
              </p>
            </button>
          );
        })}
      </div>

      {/* Tournament Rules Summary Widget */}
      <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-bold text-[#5B3DF5] dark:text-[#B4A6FF]">
            <ShieldCheck className="w-4 h-4" />
            <span>
              Advancement Rule:{' '}
              {activeTournament.qualificationRule === 'manual'
                ? 'Manual Admin Selection'
                : 'Automatic Qualification from Standings'}{' '}
              ·{' '}
              {activeTournament.playoffFormat === 'final_only'
                ? 'Direct Final'
                : 'Semifinals + Final'}
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300/80">
            {activeTournament.rulesSummary ||
              `Win = ${activeTournament.pointsPerWin ?? 2} pts · Tie/Draw = ${
                activeTournament.pointsPerTie ?? 1
              } pt · Ranked by Points then ${cricket ? 'Net Run Rate' : 'Differential'}.`}
          </p>
        </div>

        {isFullAdmin && (
          <button
            type="button"
            disabled={busy || standings.length < 2}
            onClick={async () => {
              setBusy(true);
              try {
                const msg = await onGeneratePlayoffs(activeTournament);
                setPlayoffMsg(msg);
              } finally {
                setBusy(false);
              }
            }}
            className="ios-bubble-btn px-4 py-2.5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-[#5B3DF5]/25 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Sync Semis & Final Fixtures</span>
          </button>
        )}
      </div>

      {playoffMsg && (
        <div className="rounded-2xl bg-[#5B3DF5]/90 border border-white/15 backdrop-blur-xl text-white px-4 py-3 text-xs font-semibold">
          {playoffMsg}
        </div>
      )}

      {/* Points Table Widget */}
      <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 overflow-hidden">
        <div className="p-6 border-b border-slate-900/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {activeTournament.name} Standings
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-300/75 mt-0.5">
              {meta.label} · {activeTournament.venue} ·{' '}
              {cricket ? 'Automatic NRR Tie-Breaker' : 'Goal / Point Differential Tie-Breaker'}
            </p>
          </div>
          <span className="text-xs font-mono-num font-semibold text-slate-500 dark:text-slate-300/75">
            Join Code: {activeTournament.accessCode}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-900/[0.08] dark:border-white/[0.08] text-xs text-slate-500 dark:text-slate-300/75">
                <th className="py-3.5 px-5 font-semibold">#</th>
                <th className="py-3.5 px-4 font-semibold">Team</th>
                <th className="py-3.5 px-3 font-semibold text-right">P</th>
                <th className="py-3.5 px-3 font-semibold text-right">W</th>
                <th className="py-3.5 px-3 font-semibold text-right">L</th>
                <th className="py-3.5 px-3 font-semibold text-right">T</th>
                <th className="py-3.5 px-4 font-semibold text-right">
                  {cricket ? 'NRR' : 'Diff'}
                </th>
                <th className="py-3.5 px-5 font-semibold text-right">Pts</th>
              </tr>
            </thead>
            <tbody>
              {standings.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-slate-500 dark:text-slate-300/75">
                    No teams registered in this tournament yet.
                  </td>
                </tr>
              ) : (
                standings.map((row, idx) => (
                  <tr
                    key={row.teamId}
                    className="border-b border-slate-900/[0.06] dark:border-white/[0.05] last:border-b-0 hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04]"
                  >
                    <td className="py-3.5 px-5 text-xs font-mono-num font-bold text-slate-500 dark:text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                          style={{ backgroundColor: row.colorHex || '#5B3DF5' }}
                        >
                          {row.shortName}
                        </span>
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {row.teamName}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right text-sm font-mono-num">{row.played}</td>
                    <td className="py-3.5 px-3 text-right text-sm font-mono-num">{row.won}</td>
                    <td className="py-3.5 px-3 text-right text-sm font-mono-num">{row.lost}</td>
                    <td className="py-3.5 px-3 text-right text-sm font-mono-num">{row.tied}</td>
                    <td className="py-3.5 px-4 text-right text-sm font-mono-num">
                      {cricket
                        ? row.netRunRate >= 0
                          ? `+${row.netRunRate.toFixed(3)}`
                          : row.netRunRate.toFixed(3)
                        : row.netRunRate >= 0
                        ? `+${row.netRunRate}`
                        : row.netRunRate}
                    </td>
                    <td className="py-3.5 px-5 text-right text-sm font-extrabold font-mono-num text-[#5B3DF5] dark:text-[#B4A6FF]">
                      {row.points}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live / Projected Semifinals & Final Bracket */}
      <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Semifinals & Final Bracket
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-300/75">
            {knockoutMatches.length > 0
              ? 'Official knockout fixtures scheduled by MatchDesk.'
              : `Projected seeding from Points & ${cricket ? 'Net Run Rate' : 'Differential'}.`}
          </p>
        </div>

        {knockoutMatches.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {knockoutMatches.map((km) => (
              <div
                key={km.id}
                className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.08] p-4 space-y-2"
              >
                <p className="text-xs font-bold text-[#5B3DF5] dark:text-[#B4A6FF]">
                  {km.round} · {km.status}
                </p>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {km.teamAName} vs {km.teamBName}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-300/75">
                  {km.resultSummary || new Date(km.scheduledAt).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        ) : standings.length >= 4 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.08] p-4 space-y-2">
              <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                Semifinal 1 (#1 vs #4)
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {standings[0].teamName} vs {standings[3].teamName}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.08] p-4 space-y-2">
              <p className="text-xs font-bold text-[#5B3DF5] dark:text-[#B4A6FF]">
                Semifinal 2 (#2 vs #3)
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {standings[1].teamName} vs {standings[2].teamName}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.08] p-4 space-y-2">
              <p className="text-xs font-bold text-amber-600 dark:text-amber-400">
                Championship Final
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Winner SF 1 vs Winner SF 2
              </p>
            </div>
          </div>
        ) : standings.length >= 2 ? (
          <div className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.08] p-4 space-y-2">
            <p className="text-xs font-bold text-amber-600 dark:text-amber-400">
              Projected Final (#1 vs #2)
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              {standings[0].teamName} vs {standings[1].teamName}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
};
