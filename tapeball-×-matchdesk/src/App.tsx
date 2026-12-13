import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  AccessRole,
  AdminCodeRecord,
  AuthorizedUser,
  Match,
  MatchStatus,
  PlayoffFormat,
  QualificationRule,
  SportType,
  Team,
  TeamStageStatus,
  Tournament,
  isCricketSport,
} from './types';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  hashSafetyCode,
  MASTER_ADMIN_EMAIL,
  maskSafetyCode,
  OperationType,
  testConnection,
} from './lib/firebase';
import { calculateStandings } from './lib/cricketEngine';
import { seedSampleTournaments } from './lib/demoSeed';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NavTab, TopBar } from './components/TopBar';
import { ScheduleView } from './components/ScheduleView';
import { TeamsPanelView } from './components/TeamsPanelView';
import { LiveCricketView } from './components/LiveCricketView';
import { StandingsView } from './components/StandingsView';
import { AdminPanelView } from './components/AdminPanelView';
import { AdminLoginModal } from './components/AdminLoginModal';

function MainApp() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('tb_md_theme') !== 'light';
  });
  const [activeTab, setActiveTab] = useState<NavTab>('schedule');
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>('all');
  const [teamsSportFilter, setTeamsSportFilter] = useState<SportType | 'all'>('all');
  const [selectedMatchId, setSelectedMatchId] = useState<string>('');
  const [scorerMode, setScorerMode] = useState<boolean>(false);

  // Auth & Safety Code state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [accessRole, setAccessRole] = useState<AccessRole>('viewer');
  const [isSafetyUnlocked, setIsSafetyUnlocked] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [prefillCode, setPrefillCode] = useState('');
  const [hasAnySafetyCode, setHasAnySafetyCode] = useState(true);

  // Firestore data state
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [teamsByTournament, setTeamsByTournament] = useState<Record<string, Team[]>>({});
  const [codeRecords, setCodeRecords] = useState<AdminCodeRecord[]>([]);
  const [authorizedUsers, setAuthorizedUsers] = useState<AuthorizedUser[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('tb_md_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('tb_md_theme', 'light');
    }
  }, [darkMode]);

  // Startup connection check & optional invite code query param
  useEffect(() => {
    testConnection();
    const params = new URLSearchParams(window.location.search);
    const codeParam = params.get('code');
    if (codeParam) {
      setPrefillCode(codeParam.trim().toUpperCase());
      setLoginModalOpen(true);
      params.delete('code');
      const cleanUrl =
        window.location.pathname + (params.toString() ? `?${params.toString()}` : '');
      window.history.replaceState({}, '', cleanUrl);
    }
  }, []);

  // Firebase Auth listener & role resolution
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (!fbUser || !fbUser.emailVerified) {
        setAccessRole('viewer');
        setIsSafetyUnlocked(false);
        setAuthReady(true);
        return;
      }

      if (fbUser.email?.toLowerCase() === MASTER_ADMIN_EMAIL) {
        setAccessRole('master');
        setIsSafetyUnlocked(true);
        try {
          const snap = await getDocs(query(collection(db, 'adminCodeRecords'), limit(1)));
          setHasAnySafetyCode(!snap.empty);
        } catch {
          setHasAnySafetyCode(true);
        }
        setAuthReady(true);
        return;
      }

      try {
        const authDoc = await getDoc(doc(db, 'authorizedUsers', fbUser.uid));
        if (authDoc.exists()) {
          const data = authDoc.data() as AuthorizedUser;
          if (data.active) {
            setAccessRole(data.role);
            setIsSafetyUnlocked(true);
          } else {
            setAccessRole('viewer');
            setIsSafetyUnlocked(false);
          }
        } else {
          setAccessRole('viewer');
          setIsSafetyUnlocked(false);
        }
      } catch {
        setAccessRole('viewer');
        setIsSafetyUnlocked(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const refreshTournamentTeams = useCallback(async (tournamentId: string) => {
    try {
      const tSnap = await getDocs(
        query(collection(db, 'tournaments', tournamentId, 'teams'), limit(25))
      );
      const tList: Team[] = [];
      tSnap.forEach((td) => tList.push(td.data() as Team));
      setTeamsByTournament((prev) => ({ ...prev, [tournamentId]: tList }));
      return tList;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `tournaments/${tournamentId}/teams`);
    }
  }, []);

  // Subscribe to public Tournaments & Matches
  useEffect(() => {
    const tQuery = query(collection(db, 'tournaments'), orderBy('createdAt', 'desc'), limit(25));
    const unsubT = onSnapshot(
      tQuery,
      async (snap) => {
        const list: Tournament[] = [];
        snap.forEach((d) => list.push(d.data() as Tournament));
        setTournaments(list);

        const teamMap: Record<string, Team[]> = {};
        await Promise.all(
          list.map(async (t) => {
            try {
              const tSnap = await getDocs(
                query(collection(db, 'tournaments', t.id, 'teams'), limit(25))
              );
              const tList: Team[] = [];
              tSnap.forEach((td) => tList.push(td.data() as Team));
              teamMap[t.id] = tList;
            } catch (err) {
              handleFirestoreError(err, OperationType.LIST, `tournaments/${t.id}/teams`);
            }
          })
        );
        setTeamsByTournament(teamMap);
        setLoadingData(false);
      },
      (err) => {
        setLoadingData(false);
        handleFirestoreError(err, OperationType.LIST, 'tournaments');
      }
    );

    const mQuery = query(collection(db, 'matches'), orderBy('scheduledAt', 'asc'), limit(60));
    const unsubM = onSnapshot(
      mQuery,
      (snap) => {
        const list: Match[] = [];
        snap.forEach((d) => list.push(d.data() as Match));
        setMatches(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'matches');
      }
    );

    return () => {
      unsubT();
      unsubM();
    };
  }, []);

  // Subscribe to Admin Security lists only when unlocked Admin
  useEffect(() => {
    if (!authReady || !isSafetyUnlocked || (accessRole !== 'master' && accessRole !== 'admin')) {
      setCodeRecords([]);
      setAuthorizedUsers([]);
      return;
    }

    const cQuery = query(
      collection(db, 'adminCodeRecords'),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const unsubC = onSnapshot(
      cQuery,
      (snap) => {
        const list: AdminCodeRecord[] = [];
        snap.forEach((d) => list.push(d.data() as AdminCodeRecord));
        setCodeRecords(list);
        setHasAnySafetyCode(list.length > 0);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'adminCodeRecords')
    );

    const uQuery = query(
      collection(db, 'authorizedUsers'),
      orderBy('grantedAt', 'desc'),
      limit(50)
    );
    const unsubU = onSnapshot(
      uQuery,
      (snap) => {
        const list: AuthorizedUser[] = [];
        snap.forEach((d) => list.push(d.data() as AuthorizedUser));
        setAuthorizedUsers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'authorizedUsers')
    );

    return () => {
      unsubC();
      unsubU();
    };
  }, [authReady, isSafetyUnlocked, accessRole]);

  const handleSignInGoogle = useCallback(async (): Promise<User | null> => {
    const res = await signInWithPopup(auth, googleProvider);
    return res.user;
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    setAccessRole('viewer');
    setIsSafetyUnlocked(false);
    setScorerMode(false);
  }, []);

  const handleCreateSafetyCode = useCallback(
    async ({
      label,
      role,
      rawCode,
    }: {
      label: string;
      role: 'admin' | 'scorer';
      rawCode: string;
    }) => {
      if (!auth.currentUser) {
        return { ok: false, rawCode, message: 'Sign in first to create safety codes.' };
      }
      const normalized = rawCode.trim().toUpperCase();
      const codeHash = await hashSafetyCode(normalized);
      const preview = maskSafetyCode(normalized);
      const batch = writeBatch(db);
      batch.set(doc(db, 'safetyCodes', codeHash), {
        codeHash,
        label,
        role,
        active: true,
        createdBy: auth.currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'adminCodeRecords', codeHash), {
        codeHash,
        label,
        role,
        codePreview: preview,
        active: true,
        createdBy: auth.currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      try {
        await batch.commit();
        setHasAnySafetyCode(true);
        return {
          ok: true,
          rawCode: normalized,
          message: `Safety code created (${role}). Copy and share it securely.`,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `safetyCodes/${codeHash}`);
      }
    },
    []
  );

  const handleSetupInitialMasterCode = useCallback(
    async (rawCode: string) => {
      const res = await handleCreateSafetyCode({
        label: 'Master Admin Code',
        role: 'admin',
        rawCode,
      });
      if (res.ok) {
        setAccessRole('master');
        setIsSafetyUnlocked(true);
      }
      return res;
    },
    [handleCreateSafetyCode]
  );

  const handleVerifySafetyCode = useCallback(
    async (rawCode: string, activeUser?: User | null) => {
      const u = activeUser || auth.currentUser;
      if (!u || !u.emailVerified) {
        return { ok: false, message: 'Verified Google sign-in is required.' };
      }
      const codeHash = await hashSafetyCode(rawCode);
      try {
        const snap = await getDoc(doc(db, 'safetyCodes', codeHash));
        if (!snap.exists()) {
          return { ok: false, message: 'Invalid safety code. Check with the tournament organizer.' };
        }
        const data = snap.data() as { role: 'admin' | 'scorer'; active: boolean };
        if (!data.active) {
          return { ok: false, message: 'This safety code has been revoked.' };
        }

        if (u.email?.toLowerCase() === MASTER_ADMIN_EMAIL) {
          setAccessRole('master');
          setIsSafetyUnlocked(true);
          return { ok: true, message: 'Master Admin unlocked.' };
        }

        const authPath = `authorizedUsers/${u.uid}`;
        const existingAuth = await getDoc(doc(db, 'authorizedUsers', u.uid));
        try {
          if (existingAuth.exists()) {
            await updateDoc(doc(db, 'authorizedUsers', u.uid), {
              role: data.role,
              active: true,
              displayName: u.displayName || u.email || 'Authorized User',
              redeemedCodeHash: codeHash,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(doc(db, 'authorizedUsers', u.uid), {
              uid: u.uid,
              email: u.email || '',
              displayName: u.displayName || u.email || 'Authorized User',
              role: data.role,
              redeemedCodeHash: codeHash,
              active: true,
              grantedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, authPath);
        }
        setAccessRole(data.role);
        setIsSafetyUnlocked(true);
        return { ok: true, message: `Unlocked as ${data.role}.` };
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `safetyCodes/${codeHash}`);
      }
    },
    []
  );

  const handleLockPanel = () => {
    setIsSafetyUnlocked(false);
    setScorerMode(false);
  };

  // Upsert a knockout fixture (Semifinal 1, Semifinal 2, or Final)
  const upsertKnockoutFixture = useCallback(
    async (
      tour: Tournament,
      roundName: 'Semifinal 1' | 'Semifinal 2' | 'Final',
      teamA: { id: string; name: string; shortName: string },
      teamB: { id: string; name: string; shortName: string },
      scheduledAt: string,
      currentMatches: Match[]
    ) => {
      if (!auth.currentUser) return;
      const existing = currentMatches.find(
        (m) => m.tournamentId === tour.id && m.round.toLowerCase() === roundName.toLowerCase()
      );
      if (existing) {
        if (existing.status === 'completed') return;
        try {
          await updateDoc(doc(db, 'matches', existing.id), {
            teamAId: teamA.id,
            teamAName: teamA.name,
            teamAShort: teamA.shortName,
            teamBId: teamB.id,
            teamBName: teamB.name,
            teamBShort: teamB.shortName,
            scheduledAt,
            updatedBy: auth.currentUser.uid,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `matches/${existing.id}`);
        }
      } else {
        const id = `m_ko_${tour.id.slice(0, 12)}_${roundName.toLowerCase().replace(/\s+/g, '_')}`;
        try {
          await setDoc(doc(db, 'matches', id), {
            id,
            tournamentId: tour.id,
            tournamentName: tour.name,
            sport: tour.sport,
            round: roundName,
            venue: tour.venue,
            scheduledAt,
            teamAId: teamA.id,
            teamAName: teamA.name,
            teamAShort: teamA.shortName,
            teamBId: teamB.id,
            teamBName: teamB.name,
            teamBShort: teamB.shortName,
            status: 'scheduled',
            oversLimit: isCricketSport(tour.sport) ? tour.oversPerInnings || 8 : 0,
            scoreA: 0,
            scoreB: 0,
            streamUrl: '',
            resultSummary: '',
            winnerTeamId: '',
            liveState: null,
            updatedBy: auth.currentUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `matches/${id}`);
        }
      }
    },
    []
  );

  const handlePromoteTeamStage = useCallback(
    async (tour: Tournament, team: Team, stage: TeamStageStatus) => {
      try {
        await updateDoc(doc(db, 'tournaments', tour.id, 'teams', team.id), {
          stageStatus: stage,
          updatedAt: serverTimestamp(),
        });
        await refreshTournamentTeams(tour.id);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `tournaments/${tour.id}/teams/${team.id}`);
      }
    },
    [refreshTournamentTeams]
  );

  // Automatic or Admin-triggered Semifinal & Final generation from standings + knockout winners
  const syncTournamentPlayoffs = useCallback(
    async (tour: Tournament, overrideMatches?: Match[]): Promise<string> => {
      if (!auth.currentUser) return 'Sign in required to update playoffs.';
      const tMatches = (overrideMatches || matches).filter((m) => m.tournamentId === tour.id);
      const teams = teamsByTournament[tour.id] || [];
      if (teams.length < 2) return 'Need at least 2 teams to generate playoffs.';

      const standings = calculateStandings(
        teams,
        tMatches,
        tour.sport,
        tour.pointsPerWin ?? 2,
        tour.pointsPerTie ?? 1
      );

      const defaultTime = new Date(Date.now() + 3600 * 1000 * 4).toISOString();
      const format = tour.playoffFormat || 'semi_and_final';

      if (format === 'final_only' || standings.length < 4) {
        const s1 = standings[0];
        const s2 = standings[1];
        await upsertKnockoutFixture(
          tour,
          'Final',
          { id: s1.teamId, name: s1.teamName, shortName: s1.shortName },
          { id: s2.teamId, name: s2.teamName, shortName: s2.shortName },
          defaultTime,
          tMatches
        );
        const t1 = teams.find((t) => t.id === s1.teamId);
        const t2 = teams.find((t) => t.id === s2.teamId);
        if (t1) await handlePromoteTeamStage(tour, t1, 'final');
        if (t2) await handlePromoteTeamStage(tour, t2, 'final');
        return `Final scheduled: ${s1.teamName} vs ${s2.teamName}.`;
      }

      // Semifinals + Final
      const s1 = standings[0];
      const s2 = standings[1];
      const s3 = standings[2];
      const s4 = standings[3];

      await upsertKnockoutFixture(
        tour,
        'Semifinal 1',
        { id: s1.teamId, name: s1.teamName, shortName: s1.shortName },
        { id: s4.teamId, name: s4.teamName, shortName: s4.shortName },
        defaultTime,
        tMatches
      );
      await upsertKnockoutFixture(
        tour,
        'Semifinal 2',
        { id: s2.teamId, name: s2.teamName, shortName: s2.shortName },
        { id: s3.teamId, name: s3.teamName, shortName: s3.shortName },
        new Date(Date.now() + 3600 * 1000 * 6).toISOString(),
        tMatches
      );

      for (const id of [s1.teamId, s2.teamId, s3.teamId, s4.teamId]) {
        const tm = teams.find((t) => t.id === id);
        if (tm && tm.stageStatus !== 'final' && tm.stageStatus !== 'champion') {
          await handlePromoteTeamStage(tour, tm, 'semifinal');
        }
      }

      // If both Semifinals are completed with winners, advance winners automatically to Final!
      const sf1 = tMatches.find((m) => m.round.toLowerCase() === 'semifinal 1');
      const sf2 = tMatches.find((m) => m.round.toLowerCase() === 'semifinal 2');
      if (
        sf1?.status === 'completed' &&
        sf1.winnerTeamId &&
        sf2?.status === 'completed' &&
        sf2.winnerTeamId
      ) {
        const w1 = teams.find((t) => t.id === sf1.winnerTeamId);
        const w2 = teams.find((t) => t.id === sf2.winnerTeamId);
        if (w1 && w2) {
          await upsertKnockoutFixture(
            tour,
            'Final',
            { id: w1.id, name: w1.name, shortName: w1.shortName },
            { id: w2.id, name: w2.name, shortName: w2.shortName },
            new Date(Date.now() + 3600 * 1000 * 12).toISOString(),
            tMatches
          );
          await handlePromoteTeamStage(tour, w1, 'final');
          await handlePromoteTeamStage(tour, w2, 'final');
          return `Final updated: ${w1.name} vs ${w2.name}.`;
        }
      }

      return `Semifinals synced: ${s1.shortName} vs ${s4.shortName} and ${s2.shortName} vs ${s3.shortName}.`;
    },
    [matches, teamsByTournament, upsertKnockoutFixture, handlePromoteTeamStage]
  );

  // Called whenever a match finishes (Cricket Live, Non-Cricket Score, or Admin Fixture Edit)
  const handleMatchCompletedCascade = useCallback(
    async (
      tournamentId: string,
      completedMatchId: string,
      winnerTeamId: string,
      updatedMatchPatch?: Partial<Match>
    ) => {
      const tour = tournaments.find((t) => t.id === tournamentId);
      if (!tour) return;

      const updatedList = matches.map((m) =>
        m.id === completedMatchId
          ? { ...m, status: 'completed' as const, winnerTeamId, ...updatedMatchPatch }
          : m
      );

      // If a Final completed and has a winner, mark Champion
      const completedMatch = updatedList.find((m) => m.id === completedMatchId);
      if (completedMatch && winnerTeamId) {
        const teams = teamsByTournament[tournamentId] || [];
        const winTeam = teams.find((t) => t.id === winnerTeamId);
        if (winTeam && completedMatch.round.toLowerCase() === 'final') {
          await handlePromoteTeamStage(tour, winTeam, 'champion');
        }
      }

      if (tour.qualificationRule !== 'manual' && (accessRole === 'master' || accessRole === 'admin')) {
        await syncTournamentPlayoffs(tour, updatedList);
      }
    },
    [tournaments, matches, teamsByTournament, accessRole, handlePromoteTeamStage, syncTournamentPlayoffs]
  );

  // Navigation connecting MatchDesk <-> Teams <-> TapeBall Live <-> Standings
  const handleOpenLiveMatch = (matchId: string, startScorer: boolean) => {
    const target = matches.find((m) => m.id === matchId);
    if (target && !isCricketSport(target.sport)) {
      return;
    }
    setSelectedMatchId(matchId);
    setScorerMode(startScorer);
    setActiveTab('live');
  };

  const handleOpenStandings = (tournamentId: string) => {
    if (tournamentId) {
      setSelectedTournamentId(tournamentId);
    }
    setActiveTab('standings');
  };

  const handleOpenTeamsBySport = (sport: SportType | 'all') => {
    setTeamsSportFilter(sport);
    setActiveTab('teams');
  };

  const handleUpdateNonCricketScore = async (
    match: Match,
    scoreA: number,
    scoreB: number,
    status: MatchStatus,
    winnerTeamId: string,
    resultSummary: string
  ) => {
    if (!auth.currentUser) return;
    const path = `matches/${match.id}`;
    try {
      await updateDoc(doc(db, 'matches', match.id), {
        scoreA,
        scoreB,
        status,
        winnerTeamId,
        resultSummary,
        updatedBy: auth.currentUser.uid,
        updatedAt: serverTimestamp(),
      });
      if (status === 'completed') {
        await handleMatchCompletedCascade(match.tournamentId, match.id, winnerTeamId, {
          scoreA,
          scoreB,
          resultSummary,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleCreateTournament = async (payload: {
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
  }) => {
    if (!auth.currentUser) return;
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'tournaments', id), {
        id,
        ...payload,
        status: 'active',
        createdBy: auth.currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `tournaments/${id}`);
    }
  };

  const handleUpdateTournamentRules = async (
    tournamentId: string,
    payload: {
      qualificationRule: QualificationRule;
      playoffFormat: PlayoffFormat;
      pointsPerWin: number;
      pointsPerTie: number;
      rulesSummary: string;
    }
  ) => {
    try {
      await updateDoc(doc(db, 'tournaments', tournamentId), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tournaments/${tournamentId}`);
    }
  };

  const handleCreateTeam = async (payload: {
    tournamentId: string;
    name: string;
    shortName: string;
    captainName: string;
    players: string[];
    colorHex: string;
  }) => {
    if (!auth.currentUser) return;
    const id = `team_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const path = `tournaments/${payload.tournamentId}/teams/${id}`;
    try {
      await setDoc(doc(db, 'tournaments', payload.tournamentId, 'teams', id), {
        id,
        ...payload,
        stageStatus: 'group',
        createdBy: auth.currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await refreshTournamentTeams(payload.tournamentId);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleAddPlayerToTeam = async (
    tournamentId: string,
    team: Team,
    playerEntry: string,
    makeCaptain: boolean
  ) => {
    const cleanName = playerEntry.split('·')[0].trim();
    const nextPlayers = [...team.players, playerEntry].slice(0, 20);
    const nextCaptain = makeCaptain ? cleanName : team.captainName;
    try {
      await updateDoc(doc(db, 'tournaments', tournamentId, 'teams', team.id), {
        players: nextPlayers,
        captainName: nextCaptain,
        updatedAt: serverTimestamp(),
      });
      await refreshTournamentTeams(tournamentId);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tournaments/${tournamentId}/teams/${team.id}`);
    }
  };

  const handleRemovePlayerFromTeam = async (
    tournamentId: string,
    team: Team,
    index: number
  ) => {
    const nextPlayers = team.players.filter((_, idx) => idx !== index);
    try {
      await updateDoc(doc(db, 'tournaments', tournamentId, 'teams', team.id), {
        players: nextPlayers,
        updatedAt: serverTimestamp(),
      });
      await refreshTournamentTeams(tournamentId);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tournaments/${tournamentId}/teams/${team.id}`);
    }
  };

  const handleCreateMatch = async (payload: {
    tournamentId: string;
    teamAId: string;
    teamBId: string;
    round: string;
    venue: string;
    scheduledAt: string;
  }) => {
    if (!auth.currentUser) return;
    const tour = tournaments.find((t) => t.id === payload.tournamentId);
    const teams = teamsByTournament[payload.tournamentId] || [];
    const teamA = teams.find((t) => t.id === payload.teamAId);
    const teamB = teams.find((t) => t.id === payload.teamBId);
    if (!tour || !teamA || !teamB) return;

    const id = `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'matches', id), {
        id,
        tournamentId: tour.id,
        tournamentName: tour.name,
        sport: tour.sport,
        round: payload.round,
        venue: payload.venue,
        scheduledAt: payload.scheduledAt,
        teamAId: teamA.id,
        teamAName: teamA.name,
        teamAShort: teamA.shortName,
        teamBId: teamB.id,
        teamBName: teamB.name,
        teamBShort: teamB.shortName,
        status: 'scheduled',
        oversLimit: isCricketSport(tour.sport) ? tour.oversPerInnings || 8 : 0,
        scoreA: 0,
        scoreB: 0,
        streamUrl: '',
        resultSummary: '',
        winnerTeamId: '',
        liveState: null,
        updatedBy: auth.currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `matches/${id}`);
    }
  };

  const handleUpdateFixtureDetails = async (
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
  ) => {
    if (!auth.currentUser) return;
    try {
      await updateDoc(doc(db, 'matches', match.id), {
        ...payload,
        updatedBy: auth.currentUser.uid,
        updatedAt: serverTimestamp(),
      });
      if (payload.status === 'completed') {
        await handleMatchCompletedCascade(match.tournamentId, match.id, payload.winnerTeamId, payload);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `matches/${match.id}`);
    }
  };

  const handleScheduleKnockoutMatch = async (
    tour: Tournament,
    roundName: 'Semifinal 1' | 'Semifinal 2' | 'Final',
    teamA: Team,
    teamB: Team,
    scheduledAt: string
  ) => {
    await upsertKnockoutFixture(tour, roundName, teamA, teamB, scheduledAt, matches);
    const stage: TeamStageStatus = roundName === 'Final' ? 'final' : 'semifinal';
    await handlePromoteTeamStage(tour, teamA, stage);
    await handlePromoteTeamStage(tour, teamB, stage);
  };

  const handleDeleteMatch = async (matchId: string) => {
    try {
      await deleteDoc(doc(db, 'matches', matchId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `matches/${matchId}`);
    }
  };

  const handleToggleSafetyCode = async (codeHash: string, active: boolean) => {
    const batch = writeBatch(db);
    batch.update(doc(db, 'safetyCodes', codeHash), {
      active,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'adminCodeRecords', codeHash), {
      active,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `safetyCodes/${codeHash}`);
    }
  };

  const handleDeleteSafetyCode = async (codeHash: string) => {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'safetyCodes', codeHash));
    batch.delete(doc(db, 'adminCodeRecords', codeHash));
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `safetyCodes/${codeHash}`);
    }
  };

  const handleToggleAuthorizedUser = async (uid: string, active: boolean) => {
    try {
      await updateDoc(doc(db, 'authorizedUsers', uid), {
        active,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `authorizedUsers/${uid}`);
    }
  };

  return (
    <div className="min-h-screen matchdesk-backdrop text-slate-900 dark:text-slate-100 pb-24 md:pb-12">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        accessRole={accessRole}
        isSafetyUnlocked={isSafetyUnlocked}
        onOpenLogin={() => setLoginModalOpen(true)}
        onLockPanel={handleLockPanel}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        {activeTab === 'schedule' && (
          <ScheduleView
            tournaments={tournaments}
            matches={matches}
            loading={loadingData}
            accessRole={accessRole}
            isSafetyUnlocked={isSafetyUnlocked}
            selectedTournamentId={selectedTournamentId}
            onSelectTournament={setSelectedTournamentId}
            onOpenLiveMatch={handleOpenLiveMatch}
            onOpenStandings={handleOpenStandings}
            onOpenTeamsBySport={handleOpenTeamsBySport}
            onOpenAdmin={() => setActiveTab('admin')}
            onOpenLogin={() => setLoginModalOpen(true)}
            onUpdateNonCricketScore={handleUpdateNonCricketScore}
          />
        )}

        {activeTab === 'teams' && (
          <TeamsPanelView
            tournaments={tournaments}
            matches={matches}
            teamsByTournament={teamsByTournament}
            accessRole={accessRole}
            isSafetyUnlocked={isSafetyUnlocked}
            initialSport={teamsSportFilter}
            onOpenLiveMatch={handleOpenLiveMatch}
            onOpenStandings={handleOpenStandings}
            onAddPlayerToTeam={handleAddPlayerToTeam}
            onRemovePlayerFromTeam={handleRemovePlayerFromTeam}
            onPromoteTeamStage={handlePromoteTeamStage}
          />
        )}

        {activeTab === 'live' && (
          <LiveCricketView
            matches={matches}
            teamsByTournament={teamsByTournament}
            selectedMatchId={selectedMatchId}
            onSelectMatchId={setSelectedMatchId}
            scorerMode={scorerMode}
            onToggleScorerMode={setScorerMode}
            accessRole={accessRole}
            isSafetyUnlocked={isSafetyUnlocked}
            currentUid={user?.uid || ''}
            onBackToSchedule={() => setActiveTab('schedule')}
            onOpenStandings={handleOpenStandings}
            onOpenLogin={() => setLoginModalOpen(true)}
            onMatchCompleted={(tid, mid, winId) => handleMatchCompletedCascade(tid, mid, winId)}
          />
        )}

        {activeTab === 'standings' && (
          <StandingsView
            tournaments={tournaments}
            matches={matches}
            teamsByTournament={teamsByTournament}
            selectedTournamentId={selectedTournamentId}
            accessRole={accessRole}
            isSafetyUnlocked={isSafetyUnlocked}
            onSelectTournament={setSelectedTournamentId}
            onBackToSchedule={() => setActiveTab('schedule')}
            onOpenTeamsBySport={handleOpenTeamsBySport}
            onOpenLiveMatch={handleOpenLiveMatch}
            onGeneratePlayoffs={(tour) => syncTournamentPlayoffs(tour)}
          />
        )}

        {activeTab === 'admin' && (
          <AdminPanelView
            accessRole={accessRole}
            isSafetyUnlocked={isSafetyUnlocked}
            tournaments={tournaments}
            matches={matches}
            teamsByTournament={teamsByTournament}
            codeRecords={codeRecords}
            authorizedUsers={authorizedUsers}
            onOpenLogin={() => setLoginModalOpen(true)}
            onLockPanel={handleLockPanel}
            onSeedSample={async () => {
              if (!auth.currentUser) return 'already_exists';
              return seedSampleTournaments(auth.currentUser.uid);
            }}
            onCreateTournament={handleCreateTournament}
            onUpdateTournamentRules={handleUpdateTournamentRules}
            onCreateTeam={handleCreateTeam}
            onAddPlayerToTeam={handleAddPlayerToTeam}
            onRemovePlayerFromTeam={handleRemovePlayerFromTeam}
            onCreateMatch={handleCreateMatch}
            onUpdateFixtureDetails={handleUpdateFixtureDetails}
            onDeleteMatch={handleDeleteMatch}
            onPromoteTeamStage={handlePromoteTeamStage}
            onGeneratePlayoffs={(tour) => syncTournamentPlayoffs(tour)}
            onScheduleKnockoutMatch={handleScheduleKnockoutMatch}
            onCreateSafetyCode={handleCreateSafetyCode}
            onToggleSafetyCode={handleToggleSafetyCode}
            onDeleteSafetyCode={handleDeleteSafetyCode}
            onToggleAuthorizedUser={handleToggleAuthorizedUser}
            onOpenLiveMatch={handleOpenLiveMatch}
          />
        )}
      </main>

      <AdminLoginModal
        isOpen={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        user={user}
        accessRole={accessRole}
        isSafetyUnlocked={isSafetyUnlocked}
        hasAnySafetyCode={hasAnySafetyCode}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onVerifySafetyCode={handleVerifySafetyCode}
        onSetupInitialMasterCode={handleSetupInitialMasterCode}
        onUnlockAsMaster={() => {
          setAccessRole('master');
          setIsSafetyUnlocked(true);
        }}
        initialPrefillCode={prefillCode}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
