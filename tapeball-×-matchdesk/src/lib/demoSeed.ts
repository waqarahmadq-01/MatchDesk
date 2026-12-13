import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { CricketLiveState } from '../types';

export async function seedSampleTournaments(adminUid: string): Promise<'seeded' | 'already_exists'> {
  const tbId = 't_tapeball_night_2026';
  const fbId = 't_futsal_cup_2026';

  try {
    const existingTb = await getDoc(doc(db, 'tournaments', tbId));
    if (existingTb.exists()) {
      return 'already_exists';
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `tournaments/${tbId}`);
  }

  // Step 1: Create parent tournament documents first
  const tourBatch = writeBatch(db);
  tourBatch.set(doc(db, 'tournaments', tbId), {
    id: tbId,
    name: 'Floodlight Tape-Ball Premier League',
    sport: 'tapeball',
    season: 'Winter 2026',
    venue: 'Gulshan Turf Arena',
    oversPerInnings: 8,
    status: 'active',
    accessCode: 'TB2026',
    qualificationRule: 'auto',
    playoffFormat: 'semi_and_final',
    pointsPerWin: 2,
    pointsPerTie: 1,
    rulesSummary: '8 overs per side · 2 overs powerplay · Top 4 teams qualify automatically for Semifinals & Final on Points + NRR.',
    createdBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  tourBatch.set(doc(db, 'tournaments', fbId), {
    id: fbId,
    name: 'Metro Turf Futsal Cup',
    sport: 'football',
    season: 'Winter 2026',
    venue: 'North Dome Court A',
    oversPerInnings: 0,
    status: 'active',
    accessCode: 'FUT26',
    qualificationRule: 'auto',
    playoffFormat: 'semi_and_final',
    pointsPerWin: 3,
    pointsPerTie: 1,
    rulesSummary: '5-a-side · Two 15-minute halves · 3 pts per win, 1 pt draw · Top teams advance to Semifinals & Final.',
    createdBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await tourBatch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'tournaments');
  }

  // Step 2: Create child teams and matches referencing existing tournaments
  const childBatch = writeBatch(db);

  const tbTeams = [
    {
      id: 'team_khi_strikers',
      name: 'Karachi Strikers',
      shortName: 'KHI',
      captainName: 'Bilal Tariq',
      stageStatus: 'group',
      players: [
        'Bilal Tariq · Captain / Opener',
        'Hamza Raza · Batsman',
        'Saad Khan · All-Rounder',
        'Usman Ali · Wicketkeeper',
        'Danish Qureshi · Fast Bowler',
        'Zain Malik · Spin Bowler',
      ],
      colorHex: '#10B981',
    },
    {
      id: 'team_lhr_thunder',
      name: 'Lahore Thunder',
      shortName: 'LHR',
      captainName: 'Fahad Butt',
      stageStatus: 'group',
      players: [
        'Fahad Butt · Captain / All-Rounder',
        'Salman Sheikh · Opener',
        'Taimoor Akram · Batsman',
        'Adeel Mirza · Wicketkeeper',
        'Raza Gill · Fast Bowler',
        'Haris Javed · Bowler',
      ],
      colorHex: '#2563EB',
    },
    {
      id: 'team_isb_falcons',
      name: 'Islamabad Falcons',
      shortName: 'ISB',
      captainName: 'Omar Farooq',
      stageStatus: 'group',
      players: [
        'Omar Farooq · Captain / Batsman',
        'Kamran Niazi · Fast Bowler',
        'Waqas Abbasi · Opener',
        'Hassan Mehmood · All-Rounder',
        'Noman Shah · Wicketkeeper',
        'Tariq Mahmood · Bowler',
      ],
      colorHex: '#F59E0B',
    },
    {
      id: 'team_mux_royals',
      name: 'Multan Royals',
      shortName: 'MUL',
      captainName: 'Asadullah Khan',
      stageStatus: 'group',
      players: [
        'Asadullah Khan · Captain / Batsman',
        'Sohail Akhtar · Opener',
        'Zeeshan Gillani · All-Rounder',
        'Mubashir Raza · Wicketkeeper',
        'Kashif Ali · Fast Bowler',
        'Imran Haider · Bowler',
      ],
      colorHex: '#EF4444',
    },
  ];

  for (const t of tbTeams) {
    childBatch.set(doc(db, 'tournaments', tbId, 'teams', t.id), {
      ...t,
      tournamentId: tbId,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const liveMatchId = 'm_tb_live_01';
  const liveState: CricketLiveState = {
    innings: 2,
    target: 95,
    battingTeamId: 'team_lhr_thunder',
    bowlingTeamId: 'team_khi_strikers',
    innings1: {
      teamId: 'team_khi_strikers',
      teamName: 'Karachi Strikers',
      teamShort: 'KHI',
      runs: 94,
      wickets: 4,
      balls: 48,
      wides: 4,
      noBalls: 1,
      byes: 0,
      legByes: 2,
    },
    innings2: {
      teamId: 'team_lhr_thunder',
      teamName: 'Lahore Thunder',
      teamShort: 'LHR',
      runs: 71,
      wickets: 2,
      balls: 33,
      wides: 3,
      noBalls: 0,
      byes: 1,
      legByes: 0,
    },
    strikerName: 'Fahad Butt',
    strikerRuns: 34,
    strikerBalls: 15,
    nonStrikerName: 'Salman Sheikh',
    nonStrikerRuns: 19,
    nonStrikerBalls: 10,
    bowlerName: 'Danish Qureshi',
    bowlerRuns: 18,
    bowlerWickets: 1,
    bowlerBalls: 9,
    thisOver: ['1', '4', '6'],
    recentBalls: [
      {
        id: 'b_seed_3',
        label: '6',
        runs: 6,
        isWicket: false,
        isBoundary: true,
        extraType: 'none',
        innings: 2,
        batsman: 'Fahad Butt',
        bowler: 'Danish Qureshi',
        legalBall: true,
        overNumber: 5,
        ballInOver: 3,
      },
      {
        id: 'b_seed_2',
        label: '4',
        runs: 4,
        isWicket: false,
        isBoundary: true,
        extraType: 'none',
        innings: 2,
        batsman: 'Fahad Butt',
        bowler: 'Danish Qureshi',
        legalBall: true,
        overNumber: 5,
        ballInOver: 2,
      },
      {
        id: 'b_seed_1',
        label: '1',
        runs: 1,
        isWicket: false,
        isBoundary: false,
        extraType: 'none',
        innings: 2,
        batsman: 'Salman Sheikh',
        bowler: 'Danish Qureshi',
        legalBall: true,
        overNumber: 5,
        ballInOver: 1,
      },
    ],
  };

  childBatch.set(doc(db, 'matches', liveMatchId), {
    id: liveMatchId,
    tournamentId: tbId,
    tournamentName: 'Floodlight Tape-Ball Premier League',
    sport: 'tapeball',
    round: 'Group A · Match 2',
    venue: 'Pitch 1 · Gulshan Turf',
    scheduledAt: new Date().toISOString(),
    teamAId: 'team_khi_strikers',
    teamAName: 'Karachi Strikers',
    teamAShort: 'KHI',
    teamBId: 'team_lhr_thunder',
    teamBName: 'Lahore Thunder',
    teamBShort: 'LHR',
    status: 'live',
    oversLimit: 8,
    scoreA: 94,
    scoreB: 71,
    streamUrl: '',
    resultSummary: 'LHR need 24 runs off 15 balls',
    winnerTeamId: '',
    liveState,
    updatedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  childBatch.set(doc(db, 'matches', 'm_tb_done_01'), {
    id: 'm_tb_done_01',
    tournamentId: tbId,
    tournamentName: 'Floodlight Tape-Ball Premier League',
    sport: 'tapeball',
    round: 'Group A · Match 1',
    venue: 'Pitch 1 · Gulshan Turf',
    scheduledAt: new Date(Date.now() - 3600 * 1000 * 3).toISOString(),
    teamAId: 'team_isb_falcons',
    teamAName: 'Islamabad Falcons',
    teamAShort: 'ISB',
    teamBId: 'team_mux_royals',
    teamBName: 'Multan Royals',
    teamBShort: 'MUL',
    status: 'completed',
    oversLimit: 8,
    scoreA: 88,
    scoreB: 82,
    streamUrl: '',
    resultSummary: 'Islamabad Falcons won by 6 runs',
    winnerTeamId: 'team_isb_falcons',
    liveState: {
      innings: 2,
      target: 89,
      battingTeamId: 'team_mux_royals',
      bowlingTeamId: 'team_isb_falcons',
      innings1: {
        teamId: 'team_isb_falcons',
        teamName: 'Islamabad Falcons',
        teamShort: 'ISB',
        runs: 88,
        wickets: 5,
        balls: 48,
        wides: 2,
        noBalls: 0,
        byes: 0,
        legByes: 0,
      },
      innings2: {
        teamId: 'team_mux_royals',
        teamName: 'Multan Royals',
        teamShort: 'MUL',
        runs: 82,
        wickets: 6,
        balls: 48,
        wides: 3,
        noBalls: 1,
        byes: 0,
        legByes: 0,
      },
      strikerName: 'Asadullah Khan',
      strikerRuns: 29,
      strikerBalls: 16,
      nonStrikerName: 'Sohail Akhtar',
      nonStrikerRuns: 14,
      nonStrikerBalls: 9,
      bowlerName: 'Kamran Niazi',
      bowlerRuns: 21,
      bowlerWickets: 2,
      bowlerBalls: 12,
      thisOver: ['1', 'W', '2', '4', '1', '1'],
      recentBalls: [],
    },
    updatedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  childBatch.set(doc(db, 'matches', 'm_tb_sched_03'), {
    id: 'm_tb_sched_03',
    tournamentId: tbId,
    tournamentName: 'Floodlight Tape-Ball Premier League',
    sport: 'tapeball',
    round: 'Group A · Match 3',
    venue: 'Pitch 2 · Gulshan Turf',
    scheduledAt: new Date(Date.now() + 3600 * 1000 * 2).toISOString(),
    teamAId: 'team_khi_strikers',
    teamAName: 'Karachi Strikers',
    teamAShort: 'KHI',
    teamBId: 'team_isb_falcons',
    teamBName: 'Islamabad Falcons',
    teamBShort: 'ISB',
    status: 'scheduled',
    oversLimit: 8,
    scoreA: 0,
    scoreB: 0,
    streamUrl: '',
    resultSummary: '',
    winnerTeamId: '',
    liveState: null,
    updatedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const fbTeams = [
    {
      id: 'team_fc_united',
      name: 'Clifton United FC',
      shortName: 'CLF',
      captainName: 'Arham Siddiqui',
      players: ['Arham Siddiqui', 'Zohaib Khan', 'Rehan Malik', 'Faisal Ahmed', 'Umer Farooq'],
      colorHex: '#2563EB',
    },
    {
      id: 'team_fc_athletic',
      name: 'Model Town Athletic',
      shortName: 'MTA',
      captainName: 'Daniyal Aslam',
      players: ['Daniyal Aslam', 'Sarmad Iqbal', 'Hamid Raza', 'Bilal Sheikh', 'Farhan Ali'],
      colorHex: '#6366F1',
    },
  ];

  for (const t of fbTeams) {
    childBatch.set(doc(db, 'tournaments', fbId, 'teams', t.id), {
      ...t,
      tournamentId: fbId,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  childBatch.set(doc(db, 'matches', 'm_fb_sched_01'), {
    id: 'm_fb_sched_01',
    tournamentId: fbId,
    tournamentName: 'Metro Turf Futsal Cup',
    sport: 'football',
    round: 'Semifinal 1',
    venue: 'North Dome Court A',
    scheduledAt: new Date(Date.now() + 3600 * 1000 * 4).toISOString(),
    teamAId: 'team_fc_united',
    teamAName: 'Clifton United FC',
    teamAShort: 'CLF',
    teamBId: 'team_fc_athletic',
    teamBName: 'Model Town Athletic',
    teamBShort: 'MTA',
    status: 'scheduled',
    oversLimit: 0,
    scoreA: 0,
    scoreB: 0,
    streamUrl: '',
    resultSummary: '',
    winnerTeamId: '',
    liveState: null,
    updatedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await childBatch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'matches');
  }

  return 'seeded';
}
