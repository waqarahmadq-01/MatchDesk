import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Crown,
  Database,
  KeyRound,
  Lock,
  Plus,
  Radio,
  Scale,
  ShieldAlert,
  Sparkles,
  Trash2,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  AccessRole,
  AdminCodeRecord,
  AuthorizedUser,
  Match,
  MatchStatus,
  PlayoffFormat,
  QualificationRule,
  SPORT_META,
  SportType,
  Team,
  TeamStageStatus,
  Tournament,
  formatPlayerEntry,
  isCricketSport,
  parsePlayerEntry,
} from '../types';

interface AdminPanelViewProps {
  accessRole: AccessRole;
  isSafetyUnlocked: boolean;
  tournaments: Tournament[];
  matches: Match[];
  teamsByTournament: Record<string, Team[]>;
  codeRecords: AdminCodeRecord[];
  authorizedUsers: AuthorizedUser[];
  onOpenLogin: () => void;
  onLockPanel: () => void;
  onSeedSample: () => Promise<'seeded' | 'already_exists'>;
  onCreateTournament: (payload: {
    name: string;
    sport: SportType;
    season: string;
    venue: string;
    oversPerInnings: number;
    accessCode: string;
    qualificationRule: QualificationRule;
    playoffFormat: PlayoffFormat;
    pointsPerWin: number;
    pointsPerTie: number;
    rulesSummary: string;
  }) => Promise<void>;
  onUpdateTournamentRules: (
    tournamentId: string,
    payload: {
      qualificationRule: QualificationRule;
      playoffFormat: PlayoffFormat;
      pointsPerWin: number;
      pointsPerTie: number;
      rulesSummary: string;
    }
  ) => Promise<void>;
  onCreateTeam: (payload: {
    tournamentId: string;
    name: string;
    shortName: string;
    captainName: string;
    players: string[];
    colorHex: string;
  }) => Promise<void>;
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
  onCreateMatch: (payload: {
    tournamentId: string;
    teamAId: string;
    teamBId: string;
    round: string;
    venue: string;
    scheduledAt: string;
  }) => Promise<void>;
  onUpdateFixtureDetails: (
    match: Match,
    payload: {
      round: string;
      venue: string;
      scheduledAt: string;
      status: MatchStatus;
      winnerTeamId: string;
      resultSummary: string;
      scoreA: number;
      scoreB: number;
    }
  ) => Promise<void>;
  onDeleteMatch: (matchId: string) => Promise<void>;
  onPromoteTeamStage: (
    tournament: Tournament,
    team: Team,
    stage: TeamStageStatus
  ) => Promise<void>;
  onGeneratePlayoffs: (tournament: Tournament) => Promise<string>;
  onScheduleKnockoutMatch: (
    tournament: Tournament,
    roundName: 'Semifinal 1' | 'Semifinal 2' | 'Final',
    teamA: Team,
    teamB: Team,
    scheduledAt: string
  ) => Promise<void>;
  onCreateSafetyCode: (payload: {
    label: string;
    role: 'admin' | 'scorer';
    rawCode: string;
  }) => Promise<{ ok: boolean; rawCode: string; message: string }>;
  onToggleSafetyCode: (codeHash: string, active: boolean) => Promise<void>;
  onDeleteSafetyCode: (codeHash: string) => Promise<void>;
  onToggleAuthorizedUser: (uid: string, active: boolean) => Promise<void>;
  onOpenLiveMatch: (matchId: string, startScorer: boolean) => void;
}

type AdminSection = 'fixtures' | 'tournaments' | 'teams' | 'rules' | 'security';

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  accessRole,
  isSafetyUnlocked,
  tournaments,
  matches,
  teamsByTournament,
  codeRecords,
  authorizedUsers,
  onOpenLogin,
  onLockPanel,
  onSeedSample,
  onCreateTournament,
  onUpdateTournamentRules,
  onCreateTeam,
  onAddPlayerToTeam,
  onRemovePlayerFromTeam,
  onCreateMatch,
  onUpdateFixtureDetails,
  onDeleteMatch,
  onPromoteTeamStage,
  onGeneratePlayoffs,
  onScheduleKnockoutMatch,
  onCreateSafetyCode,
  onToggleSafetyCode,
  onDeleteSafetyCode,
  onToggleAuthorizedUser,
  onOpenLiveMatch,
}) => {
  const isFullAdmin =
    isSafetyUnlocked && (accessRole === 'master' || accessRole === 'admin');
  const isScorer = isSafetyUnlocked && accessRole === 'scorer';

  const [section, setSection] = useState<AdminSection>('fixtures');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');

  // Tournament form
  const [tName, setTName] = useState('');
  const [tSport, setTSport] = useState<SportType>('tapeball');
  const [tSeason, setTSeason] = useState('2026');
  const [tVenue, setTVenue] = useState('');
  const [tOvers, setTOvers] = useState(8);
  const [tJoinCode, setTJoinCode] = useState('');
  const [tQualRule, setTQualRule] = useState<QualificationRule>('auto');
  const [tPlayoffFormat, setTPlayoffFormat] = useState<PlayoffFormat>('semi_and_final');
  const [tRulesSummary, setTRulesSummary] = useState('');

  // Team creation form
  const [teamTourId, setTeamTourId] = useState(tournaments[0]?.id || '');
  const [teamName, setTeamName] = useState('');
  const [teamShort, setTeamShort] = useState('');
  const [teamCaptain, setTeamCaptain] = useState('');
  const [teamPlayers, setTeamPlayers] = useState('');
  const [teamColor, setTeamColor] = useState('#10B981');

  // Existing team roster editor
  const [editRosterTeamId, setEditRosterTeamId] = useState('');
  const [addPlayerName, setAddPlayerName] = useState('');
  const [addPlayerRole, setAddPlayerRole] = useState('Batsman');
  const [addPlayerCaptain, setAddPlayerCaptain] = useState(false);

  // Fixture creation form
  const [fixTourId, setFixTourId] = useState(tournaments[0]?.id || '');
  const [fixTeamA, setFixTeamA] = useState('');
  const [fixTeamB, setFixTeamB] = useState('');
  const [fixRound, setFixRound] = useState('Group Stage');
  const [fixVenue, setFixVenue] = useState('');
  const [fixTime, setFixTime] = useState(() => {
    const d = new Date(Date.now() + 3600 * 1000 * 2);
    return d.toISOString().slice(0, 16);
  });

  // Edit existing fixture (Time / Status / Winner) modal
  const [editingFixture, setEditingFixture] = useState<Match | null>(null);
  const [efRound, setEfRound] = useState('');
  const [efVenue, setEfVenue] = useState('');
  const [efTime, setEfTime] = useState('');
  const [efStatus, setEfStatus] = useState<MatchStatus>('scheduled');
  const [efWinnerId, setEfWinnerId] = useState('');
  const [efScoreA, setEfScoreA] = useState(0);
  const [efScoreB, setEfScoreB] = useState(0);

  // Rules & Playoffs editor
  const [rulesTourId, setRulesTourId] = useState(tournaments[0]?.id || '');
  const activeRulesTour = useMemo(
    () => tournaments.find((t) => t.id === (rulesTourId || tournaments[0]?.id)) || null,
    [tournaments, rulesTourId]
  );
  const [rQualRule, setRQualRule] = useState<QualificationRule>('auto');
  const [rFormat, setRFormat] = useState<PlayoffFormat>('semi_and_final');
  const [rPtsWin, setRPtsWin] = useState(2);
  const [rPtsTie, setRPtsTie] = useState(1);
  const [rSummary, setRSummary] = useState('');
  const [koRound, setKoRound] = useState<'Semifinal 1' | 'Semifinal 2' | 'Final'>('Semifinal 1');
  const [koTeamAId, setKoTeamAId] = useState('');
  const [koTeamBId, setKoTeamBId] = useState('');
  const [koTime, setKoTime] = useState(() => {
    const d = new Date(Date.now() + 3600 * 1000 * 6);
    return d.toISOString().slice(0, 16);
  });

  // Safety Code form
  const [codeLabel, setCodeLabel] = useState('');
  const [codeRole, setCodeRole] = useState<'admin' | 'scorer'>('scorer');
  const [customCode, setCustomCode] = useState('');
  const [lastCreatedCode, setLastCreatedCode] = useState<{
    rawCode: string;
    label: string;
    role: string;
  } | null>(null);
  const [copiedFlag, setCopiedFlag] = useState(false);

  const activeFixTourId = fixTourId || tournaments[0]?.id || '';
  const activeTeamTourId = teamTourId || tournaments[0]?.id || '';

  const fixTeams = useMemo(
    () => teamsByTournament[activeFixTourId] || [],
    [teamsByTournament, activeFixTourId]
  );

  const rosterTeams = useMemo(
    () => teamsByTournament[activeTeamTourId] || [],
    [teamsByTournament, activeTeamTourId]
  );

  const selectedRosterTeam = useMemo(
    () => rosterTeams.find((t) => t.id === (editRosterTeamId || rosterTeams[0]?.id)) || null,
    [rosterTeams, editRosterTeamId]
  );

  const rulesTeams = useMemo(
    () => (activeRulesTour ? teamsByTournament[activeRulesTour.id] || [] : []),
    [teamsByTournament, activeRulesTour]
  );

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4500);
  };

  if (!isSafetyUnlocked || accessRole === 'viewer') {
    return (
      <div className="max-w-lg mx-auto ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-8 text-center space-y-5">
        <div className="w-14 h-14 rounded-3xl bg-[#5B3DF5]/15 border border-[#5B3DF5]/25 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6 text-[#5B3DF5] dark:text-[#B4A6FF]" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Admin & Scorer Panel Locked
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-300/75">
            Enter your Admin Safety Code to manage tournaments, players, match times, advancement rules, or live Tape-Ball scoring.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenLogin}
          className="ios-bubble-btn px-6 py-3 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-sm font-semibold shadow-lg shadow-[#5B3DF5]/30 cursor-pointer"
        >
          Enter Safety Code to Unlock
        </button>
      </div>
    );
  }

  const handleSelectRulesTour = (tid: string) => {
    setRulesTourId(tid);
    const found = tournaments.find((t) => t.id === tid);
    if (found) {
      setRQualRule(found.qualificationRule || 'auto');
      setRFormat(found.playoffFormat || 'semi_and_final');
      setRPtsWin(found.pointsPerWin ?? 2);
      setRPtsTie(found.pointsPerTie ?? 1);
      setRSummary(found.rulesSummary || '');
    }
    setKoTeamAId('');
    setKoTeamBId('');
  };

  const handleTournamentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tName.trim() || !tVenue.trim()) return;
    setBusy(true);
    try {
      const code =
        tJoinCode.trim().toUpperCase() ||
        `${tName.trim().slice(0, 3).toUpperCase()}${Math.floor(100 + Math.random() * 900)}`;
      await onCreateTournament({
        name: tName.trim(),
        sport: tSport,
        season: tSeason.trim() || '2026',
        venue: tVenue.trim(),
        oversPerInnings: isCricketSport(tSport) ? tOvers : 0,
        accessCode: code,
        qualificationRule: tQualRule,
        playoffFormat: tPlayoffFormat,
        pointsPerWin: 2,
        pointsPerTie: 1,
        rulesSummary:
          tRulesSummary.trim() ||
          `${
            tQualRule === 'auto' ? 'Automatic standings qualification' : 'Admin manual promotion'
          } into ${tPlayoffFormat === 'final_only' ? 'Final' : 'Semifinals & Final'}.`,
      });
      setTName('');
      setTVenue('');
      setTJoinCode('');
      setTRulesSummary('');
      showToast('Tournament created and published to MatchDesk.');
    } finally {
      setBusy(false);
    }
  };

  const handleTeamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeamTourId || !teamName.trim() || !teamShort.trim()) return;
    setBusy(true);
    try {
      const players = teamPlayers
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20);
      await onCreateTeam({
        tournamentId: activeTeamTourId,
        name: teamName.trim(),
        shortName: teamShort.trim().toUpperCase().slice(0, 6),
        captainName: teamCaptain.trim() || players[0] || 'Captain',
        players,
        colorHex: teamColor,
      });
      setTeamName('');
      setTeamShort('');
      setTeamCaptain('');
      setTeamPlayers('');
      showToast('Team roster added.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddPlayerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRosterTeam || !addPlayerName.trim()) return;
    setBusy(true);
    try {
      const entry = formatPlayerEntry(
        addPlayerName,
        addPlayerCaptain ? 'Captain' : addPlayerRole
      );
      await onAddPlayerToTeam(
        selectedRosterTeam.tournamentId,
        selectedRosterTeam,
        entry,
        addPlayerCaptain
      );
      setAddPlayerName('');
      setAddPlayerCaptain(false);
      showToast(`Added ${entry} to ${selectedRosterTeam.name}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleFixtureSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const teamA = fixTeamA || fixTeams[0]?.id || '';
    const teamB = fixTeamB || fixTeams[1]?.id || '';
    if (!activeFixTourId || !teamA || !teamB || teamA === teamB) {
      showToast('Select two different teams from the chosen tournament.');
      return;
    }
    setBusy(true);
    try {
      const tour = tournaments.find((t) => t.id === activeFixTourId);
      await onCreateMatch({
        tournamentId: activeFixTourId,
        teamAId: teamA,
        teamBId: teamB,
        round: fixRound.trim() || 'League Match',
        venue: fixVenue.trim() || tour?.venue || 'Main Ground',
        scheduledAt: new Date(fixTime).toISOString(),
      });
      setFixVenue('');
      showToast('Fixture scheduled.');
    } finally {
      setBusy(false);
    }
  };

  const openFixtureEditor = (m: Match) => {
    setEditingFixture(m);
    setEfRound(m.round);
    setEfVenue(m.venue);
    setEfTime(new Date(m.scheduledAt).toISOString().slice(0, 16));
    setEfStatus(m.status);
    setEfWinnerId(m.winnerTeamId || '');
    setEfScoreA(m.scoreA || 0);
    setEfScoreB(m.scoreB || 0);
  };

  const handleSaveFixtureEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFixture) return;
    setBusy(true);
    try {
      let summary = editingFixture.resultSummary;
      if (efStatus === 'completed') {
        if (efWinnerId === editingFixture.teamAId) {
          summary = `${editingFixture.teamAName} won`;
        } else if (efWinnerId === editingFixture.teamBId) {
          summary = `${editingFixture.teamBName} won`;
        } else {
          summary = 'Match Tied / Completed';
        }
      }
      await onUpdateFixtureDetails(editingFixture, {
        round: efRound.trim() || editingFixture.round,
        venue: efVenue.trim() || editingFixture.venue,
        scheduledAt: new Date(efTime).toISOString(),
        status: efStatus,
        winnerTeamId: efWinnerId,
        resultSummary: summary,
        scoreA: efScoreA,
        scoreB: efScoreB,
      });
      setEditingFixture(null);
      showToast('Fixture updated. Playoff rules synced automatically if enabled.');
    } finally {
      setBusy(false);
    }
  };

  const handleSafetyCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw =
      customCode.trim().toUpperCase() ||
      `MD-${Math.random().toString(36).slice(2, 6).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
    if (raw.length < 4) {
      showToast('Safety code must be at least 4 characters.');
      return;
    }
    setBusy(true);
    try {
      const res = await onCreateSafetyCode({
        label: codeLabel.trim() || (codeRole === 'admin' ? 'Co-Admin Code' : 'Match Scorer Code'),
        role: codeRole,
        rawCode: raw,
      });
      if (res.ok) {
        setLastCreatedCode({
          rawCode: res.rawCode,
          label: codeLabel.trim() || 'Access Code',
          role: codeRole,
        });
        setCodeLabel('');
        setCustomCode('');
        showToast(res.message);
      } else {
        showToast(res.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const copyShareMessage = async () => {
    if (!lastCreatedCode) return;
    const url = `${window.location.origin}/?code=${encodeURIComponent(lastCreatedCode.rawCode)}`;
    const text = `MatchDesk ${lastCreatedCode.role.toUpperCase()} Access\nSafety Code: ${lastCreatedCode.rawCode}\nLogin Link: ${url}`;
    await navigator.clipboard.writeText(text);
    setCopiedFlag(true);
    setTimeout(() => setCopiedFlag(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isScorer ? 'Scorer Control Desk' : 'MatchDesk Admin Console'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-300/75 mt-0.5">
            Active Role: <span className="font-semibold capitalize">{accessRole}</span> · Live scoring enabled strictly for Tape-Ball & Cricket matches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isFullAdmin && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const res = await onSeedSample();
                  showToast(
                    res === 'already_exists'
                      ? 'Sample tournaments are already loaded.'
                      : 'Sample Tape-Ball & Futsal tournaments loaded.'
                  );
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Unable to load sample data.');
                } finally {
                  setBusy(false);
                }
              }}
              className="ios-bubble-btn px-4 py-2 rounded-full bg-white/60 dark:bg-white/[0.06] border border-slate-900/15 dark:border-white/20 backdrop-blur-xl text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 hover:bg-white/90 dark:hover:bg-white/[0.12] cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-[#5B3DF5] dark:text-[#A594FF]" />
              <span>Load Sample Tournaments</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLockPanel}
            className="ios-bubble-btn px-4 py-2 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-[#5B3DF5]/25 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Lock Panel</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-2xl bg-[#5B3DF5]/90 border border-white/15 backdrop-blur-xl text-white px-4 py-3 text-xs font-semibold">
          {toast}
        </div>
      )}

      {/* Scorer-only quick view */}
      {isScorer ? (
        <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Cricket & Tape-Ball Live Scoring Queue
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {matches.map((m) => {
              const cricket = isCricketSport(m.sport);
              return (
                <div
                  key={m.id}
                  className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.08] p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {m.teamAName} vs {m.teamBName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-300/75 truncate">
                      {SPORT_META[m.sport].shortLabel} · {m.round} · {m.status}
                    </p>
                  </div>
                  {cricket ? (
                    <button
                      type="button"
                      onClick={() => onOpenLiveMatch(m.id, true)}
                      className="ios-bubble-btn px-3.5 py-2 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      Launch Scorer
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-500 dark:text-slate-300/70 shrink-0">
                      Cricket-only scoring
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          {/* Admin Sub-Navigation Segmented Bar */}
          <div className="flex items-center gap-1 p-1 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/[0.12] backdrop-blur-xl w-fit overflow-x-auto max-w-full">
            {(
              [
                { id: 'fixtures', label: 'Schedule & Times' },
                { id: 'teams', label: 'Teams & Players' },
                { id: 'rules', label: 'Rules & Playoffs' },
                { id: 'tournaments', label: 'Tournaments' },
                { id: 'security', label: 'Safety Codes' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSection(tab.id);
                  if (tab.id === 'rules' && tournaments[0]) {
                    handleSelectRulesTour(rulesTourId || tournaments[0].id);
                  }
                }}
                className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  section === tab.id
                    ? 'bg-[#5B3DF5] text-white shadow-sm shadow-[#5B3DF5]/30'
                    : 'text-slate-600 dark:text-slate-300/80 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 1. Tournaments Section */}
          {section === 'tournaments' && (
            <form
              onSubmit={handleTournamentSubmit}
              className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-6 space-y-5 max-w-2xl"
            >
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Create New Tournament
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Tournament Name</label>
                  <input
                    required
                    type="text"
                    value={tName}
                    onChange={(e) => setTName(e.target.value)}
                    placeholder="e.g. Ramazan Night Tape-Ball Cup"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Game / Sport</label>
                  <select
                    value={tSport}
                    onChange={(e) => setTSport(e.target.value as SportType)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-[#110D28] border border-slate-900/10 dark:border-white/15 text-sm"
                  >
                    {(Object.keys(SPORT_META) as SportType[]).map((sp) => (
                      <option key={sp} value={sp}>
                        {SPORT_META[sp].label}
                        {SPORT_META[sp].liveScoringEnabled ? ' (Live Scoring)' : ' (Schedule Only)'}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Venue / Complex</label>
                  <input
                    required
                    type="text"
                    value={tVenue}
                    onChange={(e) => setTVenue(e.target.value)}
                    placeholder="e.g. Clifton Turf Arena"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm"
                  />
                </div>
                {isCricketSport(tSport) && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">Overs per Innings</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={tOvers}
                      onChange={(e) => setTOvers(Math.max(1, Number(e.target.value)))}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm font-mono-num"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold mb-1">Season</label>
                  <input
                    type="text"
                    value={tSeason}
                    onChange={(e) => setTSeason(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Advancement Rule</label>
                  <select
                    value={tQualRule}
                    onChange={(e) => setTQualRule(e.target.value as QualificationRule)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-[#110D28] border border-slate-900/10 dark:border-white/15 text-sm"
                  >
                    <option value="auto">Automatic (Auto-advance to Semis/Finals)</option>
                    <option value="manual">Manual (Admin selects Semi/Final teams)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Playoff Format</label>
                  <select
                    value={tPlayoffFormat}
                    onChange={(e) => setTPlayoffFormat(e.target.value as PlayoffFormat)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-[#110D28] border border-slate-900/10 dark:border-white/15 text-sm"
                  >
                    <option value="semi_and_final">Semifinals + Final</option>
                    <option value="final_only">Direct Final (#1 vs #2)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Public Access Code (optional)
                  </label>
                  <input
                    type="text"
                    value={tJoinCode}
                    onChange={(e) => setTJoinCode(e.target.value)}
                    placeholder="Auto-generated if blank"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm font-mono-num"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Tournament Rules Notes</label>
                  <input
                    type="text"
                    value={tRulesSummary}
                    onChange={(e) => setTRulesSummary(e.target.value)}
                    placeholder="e.g. Top 4 teams qualify for Semis on Points + NRR."
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="ios-bubble-btn px-5 py-2.5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-[#5B3DF5]/25 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create Tournament</span>
              </button>
            </form>
          )}

          {/* 2. Teams & Players Section */}
          {section === 'teams' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleTeamSubmit}
                className="lg:col-span-5 ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-6 space-y-4"
              >
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Register New Team
                </h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tournament</label>
                    <select
                      value={activeTeamTourId}
                      onChange={(e) => {
                        setTeamTourId(e.target.value);
                        setEditRosterTeamId('');
                      }}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-[#110D28] border border-slate-900/10 dark:border-white/15 text-sm"
                    >
                      {tournaments.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({SPORT_META[t.sport].shortLabel})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Team Name</label>
                      <input
                        required
                        type="text"
                        value={teamName}
                        onChange={(e) => setTeamName(e.target.value)}
                        placeholder="Gulshan Gladiators"
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Short Code</label>
                      <input
                        required
                        type="text"
                        maxLength={6}
                        value={teamShort}
                        onChange={(e) => setTeamShort(e.target.value.toUpperCase())}
                        placeholder="GLD"
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm font-mono-num"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Captain Name</label>
                      <input
                        type="text"
                        value={teamCaptain}
                        onChange={(e) => setTeamCaptain(e.target.value)}
                        placeholder="Captain"
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Badge Color</label>
                      <input
                        type="color"
                        value={teamColor}
                        onChange={(e) => setTeamColor(e.target.value)}
                        className="w-full h-10 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 p-1 cursor-pointer"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Initial Players (comma-separated, optional &ldquo;Name · Role&rdquo;)
                    </label>
                    <input
                      type="text"
                      value={teamPlayers}
                      onChange={(e) => setTeamPlayers(e.target.value)}
                      placeholder="Ali Khan · Captain, Hamza · Fast Bowler..."
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy || tournaments.length === 0}
                  className="ios-bubble-btn w-full py-2.5 px-4 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-lg shadow-[#5B3DF5]/25 cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>Add Team to Tournament</span>
                </button>
              </form>

              {/* Existing Team Roster & Role Editor */}
              <div className="lg:col-span-7 ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Add Players & Assign Roles
                  </h3>
                  <select
                    value={selectedRosterTeam?.id || ''}
                    onChange={(e) => setEditRosterTeamId(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-900/[0.04] dark:bg-[#110D28] border border-slate-900/10 dark:border-white/15 text-xs font-semibold"
                  >
                    {rosterTeams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.shortName})
                      </option>
                    ))}
                  </select>
                </div>

                {!selectedRosterTeam ? (
                  <p className="text-xs text-slate-500 py-4">
                    Select a tournament with registered teams to add players and roles.
                  </p>
                ) : (
                  <div className="space-y-4">
                    <form
                      onSubmit={handleAddPlayerSubmit}
                      className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.08] p-4 space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          required
                          type="text"
                          value={addPlayerName}
                          onChange={(e) => setAddPlayerName(e.target.value)}
                          placeholder="Player full name"
                          className="px-3.5 py-2 rounded-xl bg-white/80 dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/15 text-xs"
                        />
                        <input
                          type="text"
                          value={addPlayerRole}
                          onChange={(e) => setAddPlayerRole(e.target.value)}
                          placeholder="Role (e.g. Fast Bowler, Striker)"
                          className="px-3.5 py-2 rounded-xl bg-white/80 dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/15 text-xs"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="flex items-center gap-2 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={addPlayerCaptain}
                            onChange={(e) => setAddPlayerCaptain(e.target.checked)}
                          />
                          <span>Set as Team Captain</span>
                        </label>
                        <button
                          type="submit"
                          disabled={busy}
                          className="ios-bubble-btn px-4 py-2 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Add Player</span>
                        </button>
                      </div>
                    </form>

                    <div className="divide-y divide-slate-900/[0.07] dark:divide-white/[0.07]">
                      <div className="pb-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-300/75">
                        <Crown className="w-3.5 h-3.5 text-amber-500" />
                        <span>
                          Current Captain:{' '}
                          <strong className="text-slate-900 dark:text-white">
                            {selectedRosterTeam.captainName}
                          </strong>
                        </span>
                      </div>
                      {selectedRosterTeam.players.map((entry, idx) => {
                        const pl = parsePlayerEntry(entry, selectedRosterTeam.captainName);
                        return (
                          <div
                            key={`${pl.name}-${idx}`}
                            className="py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div>
                              <span className="font-bold text-slate-900 dark:text-white">
                                {pl.name}
                              </span>
                              <span className="text-slate-500 dark:text-slate-300/75 ml-2">· {pl.role}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onRemovePlayerFromTeam(
                                  selectedRosterTeam.tournamentId,
                                  selectedRosterTeam,
                                  idx
                                )
                              }
                              className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. Fixtures & Times Section */}
          {section === 'fixtures' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleFixtureSubmit}
                className="lg:col-span-5 ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-6 space-y-4"
              >
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Schedule Match & Set Time
                </h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tournament</label>
                    <select
                      value={activeFixTourId}
                      onChange={(e) => {
                        setFixTourId(e.target.value);
                        setFixTeamA('');
                        setFixTeamB('');
                      }}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-[#110D28] border border-slate-900/10 dark:border-white/15 text-sm"
                    >
                      {tournaments.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({SPORT_META[t.sport].shortLabel})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Team A</label>
                      <select
                        value={fixTeamA || fixTeams[0]?.id || ''}
                        onChange={(e) => setFixTeamA(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-[#110D28] border border-slate-900/10 dark:border-white/15 text-sm"
                      >
                        {fixTeams.map((team) => (
                          <option key={team.id} value={team.id}>
                            {team.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Team B</label>
                      <select
                        value={fixTeamB || fixTeams[1]?.id || ''}
                        onChange={(e) => setFixTeamB(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-[#110D28] border border-slate-900/10 dark:border-white/15 text-sm"
                      >
                        {fixTeams.map((team) => (
                          <option key={team.id} value={team.id}>
                            {team.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Round / Stage</label>
                    <input
                      type="text"
                      value={fixRound}
                      onChange={(e) => setFixRound(e.target.value)}
                      placeholder="Group Stage, Semifinal 1, Final..."
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Pitch / Court</label>
                    <input
                      type="text"
                      value={fixVenue}
                      onChange={(e) => setFixVenue(e.target.value)}
                      placeholder="Pitch 1"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Match Date & Time</label>
                    <input
                      type="datetime-local"
                      value={fixTime}
                      onChange={(e) => setFixTime(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm font-mono-num"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy || fixTeams.length < 2}
                  className="ios-bubble-btn w-full py-2.5 px-4 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] disabled:opacity-50 text-white text-xs font-semibold shadow-lg shadow-[#5B3DF5]/25 cursor-pointer"
                >
                  {fixTeams.length < 2 ? 'Add at least 2 teams first' : 'Publish Fixture'}
                </button>
              </form>

              <div className="lg:col-span-7 ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  All Scheduled Fixtures ({matches.length})
                </h3>
                <div className="space-y-3">
                  {matches.map((m) => {
                    const cricket = isCricketSport(m.sport);
                    return (
                      <div
                        key={m.id}
                        className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.08] p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {m.teamAName} vs {m.teamBName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-300/75">
                            {SPORT_META[m.sport].shortLabel} · {m.round} ·{' '}
                            {new Date(m.scheduledAt).toLocaleString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}{' '}
                            · {m.status}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => openFixtureEditor(m)}
                            className="ios-bubble-btn px-3.5 py-2 rounded-full bg-white/60 dark:bg-white/[0.08] border border-slate-900/15 dark:border-white/20 text-slate-900 dark:text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Clock className="w-3.5 h-3.5 text-[#5B3DF5] dark:text-[#A594FF]" />
                            <span>Time / Status</span>
                          </button>

                          {cricket && (
                            <button
                              type="button"
                              onClick={() => onOpenLiveMatch(m.id, true)}
                              className="ios-bubble-btn px-3.5 py-2 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <Radio className="w-3.5 h-3.5" />
                              <span>Live Scorer</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onDeleteMatch(m.id)}
                            aria-label="Delete fixture"
                            className="p-2 rounded-full text-slate-400 hover:text-rose-500 hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 4. Tournament Rules & Playoff Promotion */}
          {section === 'rules' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Scale className="w-4 h-4 text-[#5B3DF5] dark:text-[#A594FF]" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Configure Tournament Rules
                  </h3>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Select Tournament</label>
                  <select
                    value={activeRulesTour?.id || ''}
                    onChange={(e) => handleSelectRulesTour(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-[#110D28] border border-slate-900/10 dark:border-white/15 text-sm"
                  >
                    {tournaments.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({SPORT_META[t.sport].shortLabel})
                      </option>
                    ))}
                  </select>
                </div>

                {activeRulesTour && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      try {
                        await onUpdateTournamentRules(activeRulesTour.id, {
                          qualificationRule: rQualRule,
                          playoffFormat: rFormat,
                          pointsPerWin: rPtsWin,
                          pointsPerTie: rPtsTie,
                          rulesSummary: rSummary,
                        });
                        showToast('Tournament rules saved.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="space-y-3"
                  >
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Semis & Finals Advancement Rule
                      </label>
                      <select
                        value={rQualRule}
                        onChange={(e) => setRQualRule(e.target.value as QualificationRule)}
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-[#110D28] border border-slate-900/10 dark:border-white/15 text-sm"
                      >
                        <option value="auto">
                          Automatic (Auto-place teams in Semis & Final when matches complete)
                        </option>
                        <option value="manual">
                          Manual (Admin manually places winning teams in Semis & Final)
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">Playoff Format</label>
                      <select
                        value={rFormat}
                        onChange={(e) => setRFormat(e.target.value as PlayoffFormat)}
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-[#110D28] border border-slate-900/10 dark:border-white/15 text-sm"
                      >
                        <option value="semi_and_final">Semifinals + Final (Top 4)</option>
                        <option value="final_only">Direct Final (Top 2)</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Points / Win</label>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={rPtsWin}
                          onChange={(e) => setRPtsWin(Math.max(1, Number(e.target.value)))}
                          className="w-full px-3.5 py-2 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Points / Tie</label>
                        <input
                          type="number"
                          min={0}
                          max={5}
                          value={rPtsTie}
                          onChange={(e) => setRPtsTie(Math.max(0, Number(e.target.value)))}
                          className="w-full px-3.5 py-2 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm font-mono-num"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Published Rules Summary
                      </label>
                      <textarea
                        rows={3}
                        value={rSummary}
                        onChange={(e) => setRSummary(e.target.value)}
                        placeholder="Describe overs, tie-breakers, and knockout rules..."
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-xs"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={busy}
                        className="ios-bubble-btn px-4 py-2.5 rounded-full bg-white/60 dark:bg-white/[0.08] border border-slate-900/15 dark:border-white/25 text-slate-900 dark:text-white text-xs font-semibold cursor-pointer"
                      >
                        Save Rules
                      </button>
                      <button
                        type="button"
                        disabled={busy || rulesTeams.length < 2}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            const msg = await onGeneratePlayoffs(activeRulesTour);
                            showToast(msg);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="ios-bubble-btn px-4 py-2.5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-[#5B3DF5]/25 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Auto-Sync Semis & Final Now</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Manual Playoff Placement & Team Stage Promotion */}
              <div className="lg:col-span-7 space-y-5">
                {activeRulesTour && (
                  <>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const tA = rulesTeams.find((t) => t.id === (koTeamAId || rulesTeams[0]?.id));
                        const tB = rulesTeams.find((t) => t.id === (koTeamBId || rulesTeams[1]?.id));
                        if (!tA || !tB || tA.id === tB.id) {
                          showToast('Pick two different teams for the knockout match.');
                          return;
                        }
                        setBusy(true);
                        try {
                          await onScheduleKnockoutMatch(
                            activeRulesTour,
                            koRound,
                            tA,
                            tB,
                            new Date(koTime).toISOString()
                          );
                          showToast(`${koRound} fixture updated with ${tA.name} vs ${tB.name}.`);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-6 space-y-4"
                    >
                      <div className="flex items-center gap-2">
                        <Trophy className="w-4 h-4 text-amber-500" />
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          Manually Place Winning Teams in Semifinals / Final
                        </h3>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold mb-1">Knockout Stage</label>
                          <select
                            value={koRound}
                            onChange={(e) =>
                              setKoRound(e.target.value as 'Semifinal 1' | 'Semifinal 2' | 'Final')
                            }
                            className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-[#110D28] border border-slate-900/10 dark:border-white/15 text-sm"
                          >
                            <option value="Semifinal 1">Semifinal 1</option>
                            <option value="Semifinal 2">Semifinal 2</option>
                            <option value="Final">Championship Final</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">Match Time</label>
                          <input
                            type="datetime-local"
                            value={koTime}
                            onChange={(e) => setKoTime(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm font-mono-num"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">Team 1</label>
                          <select
                            value={koTeamAId || rulesTeams[0]?.id || ''}
                            onChange={(e) => setKoTeamAId(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-[#110D28] border border-slate-900/10 dark:border-white/15 text-sm"
                          >
                            {rulesTeams.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">Team 2</label>
                          <select
                            value={koTeamBId || rulesTeams[1]?.id || ''}
                            onChange={(e) => setKoTeamBId(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-[#110D28] border border-slate-900/10 dark:border-white/15 text-sm"
                          >
                            {rulesTeams.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={busy || rulesTeams.length < 2}
                        className="ios-bubble-btn px-5 py-2.5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold shadow-lg shadow-[#5B3DF5]/25 cursor-pointer"
                      >
                        Publish / Update {koRound}
                      </button>
                    </form>

                    {/* Individual Team Stage Status Quick Toggles */}
                    <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-6 space-y-3">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        Team Advancement Status
                      </h3>
                      {rulesTeams.map((team) => {
                        const stage = team.stageStatus || 'group';
                        return (
                          <div
                            key={team.id}
                            className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.08] px-4 py-3 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div>
                              <p className="text-sm font-bold text-slate-900 dark:text-white">
                                {team.name}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-300/75 capitalize">Stage: {stage}</p>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {(
                                [
                                  { id: 'group', label: 'Group' },
                                  { id: 'semifinal', label: 'Semifinals' },
                                  { id: 'final', label: 'Finals' },
                                  { id: 'champion', label: 'Champion' },
                                ] as const
                              ).map((st) => (
                                <button
                                  key={st.id}
                                  type="button"
                                  onClick={() => onPromoteTeamStage(activeRulesTour, team, st.id)}
                                  className={`px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                                    stage === st.id
                                      ? 'bg-[#5B3DF5] text-white'
                                      : 'bg-white/60 dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/15 text-slate-700 dark:text-slate-200'
                                  }`}
                                >
                                  {st.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* 5. Safety Codes & Access Management */}
          {section === 'security' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-4">
                <form
                  onSubmit={handleSafetyCodeSubmit}
                  className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-6 space-y-4"
                >
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#5B3DF5] dark:text-[#A594FF]" />
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      Create Safety Code
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-300/75">
                    Share a safety code with another organizer or ground scorer so they can log in securely without full owner credentials.
                  </p>

                  <div>
                    <label className="block text-xs font-semibold mb-1">Person or Desk Label</label>
                    <input
                      type="text"
                      value={codeLabel}
                      onChange={(e) => setCodeLabel(e.target.value)}
                      placeholder="e.g. Pitch 2 Scorer - Bilal"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">Access Level</label>
                    <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/10">
                      {(['scorer', 'admin'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setCodeRole(r)}
                          className={`py-2 rounded-full text-xs font-semibold capitalize cursor-pointer ${
                            codeRole === r
                              ? 'bg-[#5B3DF5] text-white shadow-sm'
                              : 'text-slate-500 dark:text-slate-300'
                          }`}
                        >
                          {r === 'scorer' ? 'Live Scorer' : 'Full Co-Admin'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Safety Code (leave blank to auto-generate)
                    </label>
                    <input
                      type="text"
                      value={customCode}
                      onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                      placeholder="e.g. MD-4829"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm font-mono-num"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="ios-bubble-btn w-full py-2.5 px-4 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold shadow-lg shadow-[#5B3DF5]/25 cursor-pointer"
                  >
                    Generate & Save Safety Code
                  </button>
                </form>

                {lastCreatedCode && (
                  <div className="ios-widget bg-[#5B3DF5]/[0.12] dark:bg-[#5B3DF5]/[0.18] border border-[#5B3DF5]/30 p-5 space-y-3">
                    <p className="text-xs font-bold text-[#4B2FE0] dark:text-[#C4B8FF]">
                      New Safety Code Ready — Copy & Share Now
                    </p>
                    <p className="text-2xl font-extrabold font-mono-num text-slate-950 dark:text-white tracking-wider">
                      {lastCreatedCode.rawCode}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-200/80">
                      {lastCreatedCode.label} ({lastCreatedCode.role}) · Stored securely as SHA-256 hash.
                    </p>
                    <button
                      type="button"
                      onClick={copyShareMessage}
                      className="ios-bubble-btn px-4 py-2 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedFlag ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedFlag ? 'Copied Share Invite' : 'Copy Code & Invite Link'}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 space-y-5">
                <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-6 space-y-4">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Active & Revoked Safety Codes ({codeRecords.length})
                  </h3>
                  {codeRecords.length === 0 ? (
                    <p className="text-xs text-slate-500">No safety codes created yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {codeRecords.map((rec) => (
                        <div
                          key={rec.codeHash}
                          className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.08] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div>
                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                              {rec.label}{' '}
                              <span className="font-mono-num text-xs text-slate-500 ml-1">
                                ({rec.codePreview})
                              </span>
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-300/75">
                              Role: {rec.role} · {rec.active ? 'Active' : 'Revoked'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onToggleSafetyCode(rec.codeHash, !rec.active)}
                              className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                                rec.active
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25'
                                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                              }`}
                            >
                              {rec.active ? 'Revoke' : 'Reactivate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteSafetyCode(rec.codeHash)}
                              aria-label="Delete safety code"
                              className="p-2 rounded-full text-slate-400 hover:text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="ios-widget bg-white/70 dark:bg-white/[0.055] border border-slate-900/10 dark:border-white/[0.12] shadow-lg shadow-slate-950/5 dark:shadow-black/25 p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#5B3DF5] dark:text-[#A594FF]" />
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      People Logged In via Safety Code ({authorizedUsers.length})
                    </h3>
                  </div>
                  {authorizedUsers.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-300/75">
                      When you share a safety code with another person and they verify it, their account appears here for instant access control.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {authorizedUsers.map((u) => (
                        <div
                          key={u.uid}
                          className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.08] px-4 py-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {u.displayName || u.email}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-300/75 truncate">
                              {u.email} · Role: {u.role} · {u.active ? 'Active' : 'Suspended'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onToggleAuthorizedUser(u.uid, !u.active)}
                            className="px-3.5 py-1.5 rounded-full bg-white/60 dark:bg-white/[0.08] border border-slate-900/15 dark:border-white/20 text-xs font-semibold text-slate-800 dark:text-white cursor-pointer"
                          >
                            {u.active ? 'Suspend' : 'Restore'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Edit Match Time / Status / Winner Modal */}
      {editingFixture && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#05040F]/70 backdrop-blur-md">
          <form
            onSubmit={handleSaveFixtureEdit}
            className="w-full max-w-md ios-widget bg-white/90 dark:bg-[#0E0B22]/85 border border-slate-900/10 dark:border-white/15 p-6 space-y-4 shadow-2xl"
          >
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Edit Match Time & Status
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-300/75">
                {editingFixture.teamAName} vs {editingFixture.teamBName}
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Match Date & Time</label>
                <input
                  type="datetime-local"
                  value={efTime}
                  onChange={(e) => setEfTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm font-mono-num"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Round</label>
                  <input
                    type="text"
                    value={efRound}
                    onChange={(e) => setEfRound(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Venue</label>
                  <input
                    type="text"
                    value={efVenue}
                    onChange={(e) => setEfVenue(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Status</label>
                <select
                  value={efStatus}
                  onChange={(e) => setEfStatus(e.target.value as MatchStatus)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-[#110D28] border border-slate-900/10 dark:border-white/15 text-sm"
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="live">Live</option>
                  <option value="completed">Completed</option>
                </select>
              </div>

              {efStatus === 'completed' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Winner</label>
                    <select
                      value={efWinnerId}
                      onChange={(e) => setEfWinnerId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-[#110D28] border border-slate-900/10 dark:border-white/15 text-sm"
                    >
                      <option value="">Tie / Draw</option>
                      <option value={editingFixture.teamAId}>{editingFixture.teamAName}</option>
                      <option value={editingFixture.teamBId}>{editingFixture.teamBName}</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        {editingFixture.teamAShort} Score
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={efScoreA}
                        onChange={(e) => setEfScoreA(Math.max(0, Number(e.target.value)))}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        {editingFixture.teamBShort} Score
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={efScoreB}
                        onChange={(e) => setEfScoreB(Math.max(0, Number(e.target.value)))}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm font-mono-num"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingFixture(null)}
                className="px-4 py-2 rounded-full bg-white/60 dark:bg-white/[0.06] border border-slate-900/15 dark:border-white/20 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="ios-bubble-btn px-5 py-2 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold shadow-lg shadow-[#5B3DF5]/30 cursor-pointer"
              >
                Save Match Update
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
