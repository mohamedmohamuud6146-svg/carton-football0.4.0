export interface CareerClubStanding {
  clubId: string;
  nameAr: string;
  nameEn: string;
  short: string;
  color: string;
  ovr: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
  form: Array<'W' | 'D' | 'L'>;
}

export interface CareerFixture {
  id: string;
  week: number;
  homeClubId: string;
  awayClubId: string;
  played: boolean;
  homeGoals?: number;
  awayGoals?: number;
}

export interface CareerTransferTarget {
  playerId: string;
  name: string;
  nameAr: string;
  position: string;
  ovr: number;
  feeM: number; // transfer fee in millions €
  wageK: number; // weekly wage in thousands €
  clubEn: string;
}

export interface CareerState {
  season: number;
  week: number;
  totalWeeks: number;
  userClubId: string;
  budgetM: number; // millions €
  morale: number; // 0..100
  boardConfidence: number; // 0..100
  trophies: number;
  trainingPoints: number;
  statBonuses: {
    pac: number;
    sho: number;
    dri: number;
    def: number;
    gk: number;
  };
  standings: CareerClubStanding[];
  fixtures: CareerFixture[];
  signedPlayerIds: string[];
  newsLog: Array<{ id: string; ar: string; en: string; week: number }>;
  seasonCompleted: boolean;
}

export const CAREER_STORAGE_KEY = 'propitch_career_mode_v1';

const CAREER_CLUBS: Array<{
  clubId: string;
  nameAr: string;
  nameEn: string;
  short: string;
  color: string;
  ovr: number;
}> = [
  { clubId: 'rma', nameAr: 'ريال مدريد', nameEn: 'Real Madrid', short: 'RMA', color: '#e2e8f0', ovr: 90 },
  { clubId: 'bar', nameAr: 'برشلونة', nameEn: 'Barcelona', short: 'BAR', color: '#1d4ed8', ovr: 88 },
  { clubId: 'mci', nameAr: 'مانشستر سيتي', nameEn: 'Man City', short: 'MCI', color: '#38bdf8', ovr: 89 },
  { clubId: 'liv', nameAr: 'ليفربول', nameEn: 'Liverpool', short: 'LIV', color: '#dc2626', ovr: 88 },
  { clubId: 'bay', nameAr: 'بايرن ميونخ', nameEn: 'Bayern', short: 'BAY', color: '#b91c1c', ovr: 87 },
  { clubId: 'ars', nameAr: 'آرسنال', nameEn: 'Arsenal', short: 'ARS', color: '#ef4444', ovr: 86 },
  { clubId: 'int', nameAr: 'إنتر ميلان', nameEn: 'Inter Milan', short: 'INT', color: '#1e3a8a', ovr: 86 },
  { clubId: 'hil', nameAr: 'الهلال السعودي', nameEn: 'Al Hilal', short: 'HIL', color: '#2563eb', ovr: 84 },
];

export const CAREER_TRANSFER_MARKET: CareerTransferTarget[] = [
  { playerId: 'p_lw_1', name: 'Kylian Mbappé', nameAr: 'كيليان مبابي', position: 'LW', ovr: 91, feeM: 120, wageK: 320, clubEn: 'Real Madrid' },
  { playerId: 'p_st_1', name: 'Erling Haaland', nameAr: 'إيرلينغ هالاند', position: 'ST', ovr: 91, feeM: 115, wageK: 300, clubEn: 'Man City' },
  { playerId: 'p_rw_1', name: 'Mohamed Salah', nameAr: 'محمد صلاح', position: 'RW', ovr: 90, feeM: 68, wageK: 240, clubEn: 'Liverpool' },
  { playerId: 'p_cm_1', name: 'Kevin De Bruyne', nameAr: 'كيفن دي بروين', position: 'CM', ovr: 90, feeM: 58, wageK: 225, clubEn: 'Man City' },
  { playerId: 'p_cm_2', name: 'Jude Bellingham', nameAr: 'جود بيلينغهام', position: 'CAM', ovr: 90, feeM: 110, wageK: 270, clubEn: 'Real Madrid' },
  { playerId: 'p_cb_1', name: 'Virgil van Dijk', nameAr: 'فيرجيل فان دايك', position: 'CB', ovr: 89, feeM: 54, wageK: 195, clubEn: 'Liverpool' },
  { playerId: 'p_gk_legend', name: 'Lev Yashin', nameAr: 'ليف ياشين', position: 'GK', ovr: 94, feeM: 135, wageK: 340, clubEn: 'Legends XI' },
  { playerId: 'p_st_legend', name: 'Cristiano Ronaldo', nameAr: 'كريستيانو رونالدو', position: 'ST', ovr: 95, feeM: 95, wageK: 310, clubEn: 'Al Nassr' },
];

export function buildRoundRobinFixtures(clubIds: string[]): CareerFixture[] {
  const n = clubIds.length;
  const list = [...clubIds];
  const fixtures: CareerFixture[] = [];
  let seq = 1;
  // First leg (n - 1 weeks)
  for (let round = 0; round < n - 1; round++) {
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      fixtures.push({
        id: `fx_${seq++}`,
        week: round + 1,
        homeClubId: round % 2 === 0 ? a : b,
        awayClubId: round % 2 === 0 ? b : a,
        played: false,
      });
    }
    const last = list.pop()!;
    list.splice(1, 0, last);
  }
  return fixtures;
}

export function createInitialCareerState(userClubId = 'rma', season = 1, trophies = 0): CareerState {
  const validClubId = CAREER_CLUBS.some((c) => c.clubId === userClubId) ? userClubId : 'rma';
  const standings: CareerClubStanding[] = CAREER_CLUBS.map((c) => ({
    ...c,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    gf: 0,
    ga: 0,
    points: 0,
    form: [],
  }));
  const fixtures = buildRoundRobinFixtures(CAREER_CLUBS.map((c) => c.clubId));
  return {
    season,
    week: 1,
    totalWeeks: CAREER_CLUBS.length - 1,
    userClubId: validClubId,
    budgetM: 145,
    morale: 78,
    boardConfidence: 76,
    trophies,
    trainingPoints: 3,
    statBonuses: { pac: 0, sho: 0, dri: 0, def: 0, gk: 0 },
    standings,
    fixtures,
    signedPlayerIds: [],
    newsLog: [
      {
        id: 'news_init',
        week: 1,
        ar: `انطلاق الموسم ${season} — مجلس الإدارة يطالب بالمنافسة على اللقب!`,
        en: `Season ${season} kicks off — the board demands a title challenge!`,
      },
    ],
    seasonCompleted: false,
  };
}

export function sortCareerStandings(standings: CareerClubStanding[]): CareerClubStanding[] {
  return [...standings].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return b.ovr - a.ovr;
  });
}

function applyMatchResult(
  standings: CareerClubStanding[],
  homeClubId: string,
  awayClubId: string,
  homeGoals: number,
  awayGoals: number,
): CareerClubStanding[] {
  return standings.map((s) => {
    if (s.clubId !== homeClubId && s.clubId !== awayClubId) return s;
    const isHome = s.clubId === homeClubId;
    const gf = isHome ? homeGoals : awayGoals;
    const ga = isHome ? awayGoals : homeGoals;
    const outcome: 'W' | 'D' | 'L' = gf > ga ? 'W' : gf === ga ? 'D' : 'L';
    return {
      ...s,
      played: s.played + 1,
      won: s.won + (outcome === 'W' ? 1 : 0),
      drawn: s.drawn + (outcome === 'D' ? 1 : 0),
      lost: s.lost + (outcome === 'L' ? 1 : 0),
      gf: s.gf + gf,
      ga: s.ga + ga,
      points: s.points + (outcome === 'W' ? 3 : outcome === 'D' ? 1 : 0),
      form: [...s.form.slice(-4), outcome],
    };
  });
}

function simAiScore(ovrHome: number, ovrAway: number, randSeed?: number): [number, number] {
  const r1 = randSeed ?? Math.random();
  const r2 = ((r1 * 9301 + 49297) % 233280) / 233280;
  const diff = (ovrHome - ovrAway) / 14;
  const home = Math.max(0, Math.min(5, Math.round(1.35 + diff + (r1 - 0.35) * 2.6)));
  const away = Math.max(0, Math.min(4, Math.round(1.05 - diff * 0.7 + (r2 - 0.42) * 2.4)));
  return [home, away];
}

export function getNextUserFixture(state: CareerState): CareerFixture | null {
  return (
    state.fixtures.find(
      (f) => !f.played && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId),
    ) ?? null
  );
}

/** Records a played (or simulated) user match and simulates all other matches of that same week. */
export function recordCareerWeekResult(
  state: CareerState,
  userGoals: number,
  oppGoals: number,
): CareerState {
  const userFx = getNextUserFixture(state);
  if (!userFx) return state;

  const targetWeek = userFx.week;
  const userIsHome = userFx.homeClubId === state.userClubId;
  let nextStandings = [...state.standings];
  const nextFixtures = state.fixtures.map((fx) => {
    if (fx.played || fx.week !== targetWeek) return fx;
    if (fx.id === userFx.id) {
      const hg = userIsHome ? userGoals : oppGoals;
      const ag = userIsHome ? oppGoals : userGoals;
      nextStandings = applyMatchResult(nextStandings, fx.homeClubId, fx.awayClubId, hg, ag);
      return { ...fx, played: true, homeGoals: hg, awayGoals: ag };
    }
    const hc = nextStandings.find((c) => c.clubId === fx.homeClubId);
    const ac = nextStandings.find((c) => c.clubId === fx.awayClubId);
    const [hg, ag] = simAiScore(hc?.ovr ?? 84, ac?.ovr ?? 84);
    nextStandings = applyMatchResult(nextStandings, fx.homeClubId, fx.awayClubId, hg, ag);
    return { ...fx, played: true, homeGoals: hg, awayGoals: ag };
  });

  const outcome: 'W' | 'D' | 'L' = userGoals > oppGoals ? 'W' : userGoals === oppGoals ? 'D' : 'L';
  const rewardBudget = outcome === 'W' ? 18 : outcome === 'D' ? 8 : 3;
  const moraleDelta = outcome === 'W' ? 6 : outcome === 'D' ? 0 : -5;
  const confDelta = outcome === 'W' ? 5 : outcome === 'D' ? -1 : -6;
  const oppId = userIsHome ? userFx.awayClubId : userFx.homeClubId;
  const oppClub = nextStandings.find((c) => c.clubId === oppId);
  const allPlayed = nextFixtures.every((f) => f.played);
  const sorted = sortCareerStandings(nextStandings);
  const wonTitle = allPlayed && sorted[0]?.clubId === state.userClubId;

  const newsEntry = {
    id: `news_${Date.now()}_${targetWeek}`,
    week: targetWeek,
    ar:
      outcome === 'W'
        ? `فوز مستحق ${userGoals}-${oppGoals} على ${oppClub?.nameAr ?? ''} (+${rewardBudget}م €)`
        : outcome === 'D'
        ? `تعادل ${userGoals}-${oppGoals} أمام ${oppClub?.nameAr ?? ''} (+${rewardBudget}م €)`
        : `خسارة ${userGoals}-${oppGoals} أمام ${oppClub?.nameAr ?? ''} — الجماهير تنتظر الرد`,
    en:
      outcome === 'W'
        ? `Victory ${userGoals}-${oppGoals} vs ${oppClub?.nameEn ?? ''} (+€${rewardBudget}M)`
        : outcome === 'D'
        ? `Draw ${userGoals}-${oppGoals} vs ${oppClub?.nameEn ?? ''} (+€${rewardBudget}M)`
        : `Defeat ${userGoals}-${oppGoals} vs ${oppClub?.nameEn ?? ''}`,
  };

  const nextLogs = wonTitle
    ? [
        {
          id: `trophy_${Date.now()}`,
          week: targetWeek,
          ar: `🏆 مبروك!! توّجت بطلاً للدوري في الموسم ${state.season}!`,
          en: `🏆 Champions! You won the league title in Season ${state.season}!`,
        },
        newsEntry,
        ...state.newsLog,
      ].slice(0, 12)
    : [newsEntry, ...state.newsLog].slice(0, 12);

  return {
    ...state,
    week: allPlayed ? state.totalWeeks : targetWeek + 1,
    budgetM: Number((state.budgetM + rewardBudget + (wonTitle ? 45 : 0)).toFixed(1)),
    morale: Math.max(20, Math.min(100, state.morale + moraleDelta)),
    boardConfidence: Math.max(15, Math.min(100, state.boardConfidence + confDelta + (wonTitle ? 15 : 0))),
    trophies: state.trophies + (wonTitle ? 1 : 0),
    trainingPoints: state.trainingPoints + 2,
    standings: sorted,
    fixtures: nextFixtures,
    newsLog: nextLogs,
    seasonCompleted: allPlayed,
  };
}

export function buyCareerPlayer(
  state: CareerState,
  target: CareerTransferTarget,
): { next: CareerState; ok: boolean; reason?: 'FUNDS' | 'OWNED' } {
  if (state.signedPlayerIds.includes(target.playerId)) {
    return { next: state, ok: false, reason: 'OWNED' };
  }
  if (state.budgetM < target.feeM) {
    return { next: state, ok: false, reason: 'FUNDS' };
  }
  const nextStandings = state.standings.map((c) =>
    c.clubId === state.userClubId ? { ...c, ovr: Math.min(96, c.ovr + 1) } : c,
  );
  return {
    ok: true,
    next: {
      ...state,
      budgetM: Number((state.budgetM - target.feeM).toFixed(1)),
      morale: Math.min(100, state.morale + 5),
      boardConfidence: Math.min(100, state.boardConfidence + 4),
      signedPlayerIds: [...state.signedPlayerIds, target.playerId],
      standings: nextStandings,
      newsLog: [
        {
          id: `tr_${target.playerId}_${Date.now()}`,
          week: state.week,
          ar: `✍️ صفقة رسمية: التعاقد مع ${target.nameAr} (${target.ovr}) مقابل ${target.feeM}م €`,
          en: `✍️ Official Signing: ${target.name} (${target.ovr}) for €${target.feeM}M`,
        },
        ...state.newsLog,
      ].slice(0, 12),
    },
  };
}

export function trainCareerStat(
  state: CareerState,
  stat: keyof CareerState['statBonuses'],
): { next: CareerState; ok: boolean } {
  if (state.trainingPoints <= 0) return { next: state, ok: false };
  const nextVal = Math.min(10, state.statBonuses[stat] + 1);
  if (nextVal === state.statBonuses[stat]) return { next: state, ok: false };
  return {
    ok: true,
    next: {
      ...state,
      trainingPoints: state.trainingPoints - 1,
      morale: Math.min(100, state.morale + 2),
      statBonuses: { ...state.statBonuses, [stat]: nextVal },
    },
  };
}

export function startNextCareerSeason(state: CareerState): CareerState {
  const next = createInitialCareerState(state.userClubId, state.season + 1, state.trophies);
  return {
    ...next,
    budgetM: Math.max(120, state.budgetM),
    signedPlayerIds: [...state.signedPlayerIds],
    statBonuses: { ...state.statBonuses },
    trainingPoints: state.trainingPoints + 3,
  };
}

export function loadCareerState(): CareerState {
  try {
    if (typeof localStorage === 'undefined') return createInitialCareerState();
    const raw = localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return createInitialCareerState();
    const parsed = JSON.parse(raw) as CareerState;
    if (!Array.isArray(parsed.standings) || !Array.isArray(parsed.fixtures)) {
      return createInitialCareerState();
    }
    return parsed;
  } catch {
    return createInitialCareerState();
  }
}

export function saveCareerState(state: CareerState): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore storage quota errors
  }
}
