export interface LeagueTeamRow {
  id: string;
  nameAr: string;
  nameEn: string;
  badgeColor: string;
  isUser?: boolean;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  pts: number;
  form: Array<'W' | 'D' | 'L'>;
}

export interface LeagueFixture {
  id: string;
  matchday: number;
  homeId: string;
  awayId: string;
  homeScore?: number;
  awayScore?: number;
  played: boolean;
}

export interface InteractiveLeagueState {
  season: number;
  matchday: number;
  table: LeagueTeamRow[];
  fixtures: LeagueFixture[];
  titles: number;
}

export interface UclState {
  stage: 'GROUP' | 'QF' | 'SF' | 'FINAL' | 'CHAMPION' | 'ELIMINATED';
  groupMatchday: number;
  groupTable: LeagueTeamRow[];
  titles: number;
  lastOpponentAr: string;
  lastOpponentEn: string;
}

export interface TournamentBundle {
  league: InteractiveLeagueState;
  ucl: UclState;
}

const STORAGE_KEY = 'propitch_tournaments_v1';

const LEAGUE_CLUBS: Array<{ id: string; nameAr: string; nameEn: string; color: string; isUser?: boolean }> = [
  { id: 'user_club', nameAr: 'فريقك (الأساطير)', nameEn: 'Your Club', color: '#22d3ee', isUser: true },
  { id: 'real_m', nameAr: 'ريال ماريديا', nameEn: 'Real Maridia', color: '#f8fafc' },
  { id: 'barca_fc', nameAr: 'برشلونة سيتي', nameEn: 'Barcelona City', color: '#dc2626' },
  { id: 'man_sky', nameAr: 'مانشستر بلو', nameEn: 'Manchester Blue', color: '#38bdf8' },
  { id: 'liv_red', nameAr: 'ليفربول ريدز', nameEn: 'Liverpool Reds', color: '#ef4444' },
  { id: 'bay_mun', nameAr: 'بايرن ميونخ', nameEn: 'Bayern Munich', color: '#b91c1c' },
  { id: 'ac_mil', nameAr: 'ميلان الأسود', nameEn: 'AC Milano', color: '#111827' },
  { id: 'psg_par', nameAr: 'باريس ستارز', nameEn: 'Paris Stars', color: '#1d4ed8' },
];

const UCL_GROUP_CLUBS: Array<{ id: string; nameAr: string; nameEn: string; color: string; isUser?: boolean }> = [
  { id: 'user_club', nameAr: 'فريقك (البطل)', nameEn: 'Your Club', color: '#fbbf24', isUser: true },
  { id: 'ucl_rm', nameAr: 'ملوك مدريد', nameEn: 'Madrid Kings', color: '#f8fafc' },
  { id: 'ucl_bay', nameAr: 'بافاريا ميونخ', nameEn: 'Bavaria Munich', color: '#dc2626' },
  { id: 'ucl_int', nameAr: 'إنتر ميلانو', nameEn: 'Inter Milano', color: '#2563eb' },
];

function createEmptyRow(c: { id: string; nameAr: string; nameEn: string; color: string; isUser?: boolean }): LeagueTeamRow {
  return {
    id: c.id,
    nameAr: c.nameAr,
    nameEn: c.nameEn,
    badgeColor: c.color,
    isUser: c.isUser,
    p: 0,
    w: 0,
    d: 0,
    l: 0,
    gf: 0,
    ga: 0,
    pts: 0,
    form: [],
  };
}

function buildRoundRobin(clubs: typeof LEAGUE_CLUBS): LeagueFixture[] {
  const ids = clubs.map((c) => c.id);
  const fixtures: LeagueFixture[] = [];
  const rounds = ids.length - 1;
  const arr = [...ids];
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < arr.length / 2; i++) {
      const h = arr[i];
      const a = arr[arr.length - 1 - i];
      fixtures.push({
        id: `md${r + 1}_${i}`,
        matchday: r + 1,
        homeId: r % 2 === 0 ? h : a,
        awayId: r % 2 === 0 ? a : h,
        played: false,
      });
    }
    const last = arr.pop()!;
    arr.splice(1, 0, last);
  }
  return fixtures;
}

export function createInitialTournaments(prevLeagueTitles = 0, prevUclTitles = 0, nextSeason = 1): TournamentBundle {
  return {
    league: {
      season: nextSeason,
      matchday: 1,
      table: LEAGUE_CLUBS.map(createEmptyRow),
      fixtures: buildRoundRobin(LEAGUE_CLUBS),
      titles: prevLeagueTitles,
    },
    ucl: {
      stage: 'GROUP',
      groupMatchday: 1,
      groupTable: UCL_GROUP_CLUBS.map(createEmptyRow),
      titles: prevUclTitles,
      lastOpponentAr: 'ملوك مدريد',
      lastOpponentEn: 'Madrid Kings',
    },
  };
}

export function loadTournaments(): TournamentBundle {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialTournaments();
    const parsed = JSON.parse(raw) as TournamentBundle;
    if (!parsed?.league?.table || !parsed?.ucl?.groupTable) {
      return createInitialTournaments();
    }
    return parsed;
  } catch {
    return createInitialTournaments();
  }
}

export function saveTournaments(bundle: TournamentBundle): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bundle));
  } catch {
    // ignore storage errors
  }
}

function applyMatchToTable(table: LeagueTeamRow[], homeId: string, awayId: string, hScore: number, aScore: number): LeagueTeamRow[] {
  return table
    .map((row) => {
      if (row.id === homeId) {
        const win = hScore > aScore;
        const draw = hScore === aScore;
        return {
          ...row,
          p: row.p + 1,
          w: row.w + (win ? 1 : 0),
          d: row.d + (draw ? 1 : 0),
          l: row.l + (!win && !draw ? 1 : 0),
          gf: row.gf + hScore,
          ga: row.ga + aScore,
          pts: row.pts + (win ? 3 : draw ? 1 : 0),
          form: ([win ? 'W' : draw ? 'D' : 'L', ...row.form] as Array<'W' | 'D' | 'L'>).slice(0, 5),
        };
      }
      if (row.id === awayId) {
        const win = aScore > hScore;
        const draw = hScore === aScore;
        return {
          ...row,
          p: row.p + 1,
          w: row.w + (win ? 1 : 0),
          d: row.d + (draw ? 1 : 0),
          l: row.l + (!win && !draw ? 1 : 0),
          gf: row.gf + aScore,
          ga: row.ga + hScore,
          pts: row.pts + (win ? 3 : draw ? 1 : 0),
          form: ([win ? 'W' : draw ? 'D' : 'L', ...row.form] as Array<'W' | 'D' | 'L'>).slice(0, 5),
        };
      }
      return row;
    })
    .sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf);
}

export function sortTable(table: LeagueTeamRow[]): LeagueTeamRow[] {
  return [...table].sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf);
}

export function recordLeagueMatchResult(bundle: TournamentBundle, userGoals: number, oppGoals: number): TournamentBundle {
  const md = bundle.league.matchday;
  const maxMd = Math.max(...bundle.league.fixtures.map((f) => f.matchday));
  let table = [...bundle.league.table];
  const fixtures = bundle.league.fixtures.map((f) => {
    if (f.matchday !== md || f.played) return f;
    if (f.homeId === 'user_club' || f.awayId === 'user_club') {
      const hs = f.homeId === 'user_club' ? userGoals : oppGoals;
      const as = f.awayId === 'user_club' ? userGoals : oppGoals;
      table = applyMatchToTable(table, f.homeId, f.awayId, hs, as);
      return { ...f, homeScore: hs, awayScore: as, played: true };
    }
    const hs = Math.floor(Math.random() * 4);
    const as = Math.floor(Math.random() * 3);
    table = applyMatchToTable(table, f.homeId, f.awayId, hs, as);
    return { ...f, homeScore: hs, awayScore: as, played: true };
  });

  const sorted = sortTable(table);
  const wonSeason = md >= maxMd && sorted[0]?.isUser;
  const next: TournamentBundle = {
    ...bundle,
    league: {
      ...bundle.league,
      matchday: Math.min(maxMd + 1, md + 1),
      table: sorted,
      fixtures,
      titles: bundle.league.titles + (wonSeason ? 1 : 0),
    },
  };
  saveTournaments(next);
  return next;
}

export function simulateLeagueRound(bundle: TournamentBundle): TournamentBundle {
  const hs = Math.floor(Math.random() * 4) + 1;
  const as = Math.floor(Math.random() * 3);
  return recordLeagueMatchResult(bundle, hs, as);
}

export function recordUclMatchResult(bundle: TournamentBundle, userGoals: number, oppGoals: number): TournamentBundle {
  const ucl = { ...bundle.ucl };
  if (ucl.stage === 'GROUP') {
    const oppRow = ucl.groupTable.find((t) => !t.isUser && t.p === ucl.groupMatchday - 1) ?? ucl.groupTable[1];
    let gTable = applyMatchToTable(ucl.groupTable, 'user_club', oppRow.id, userGoals, oppGoals);
    const others = ucl.groupTable.filter((t) => !t.isUser && t.id !== oppRow.id);
    if (others.length >= 2) {
      gTable = applyMatchToTable(gTable, others[0].id, others[1].id, Math.floor(Math.random() * 3), Math.floor(Math.random() * 3));
    }
    ucl.groupTable = sortTable(gTable);
    if (ucl.groupMatchday >= 3) {
      const rank = ucl.groupTable.findIndex((t) => t.isUser);
      if (rank <= 1) {
        ucl.stage = 'QF';
        ucl.lastOpponentAr = 'بافاريا ميونخ';
        ucl.lastOpponentEn = 'Bavaria Munich';
      } else {
        ucl.stage = 'ELIMINATED';
      }
    } else {
      ucl.groupMatchday += 1;
      const nextOpp = ucl.groupTable.filter((t) => !t.isUser)[(ucl.groupMatchday - 1) % 3];
      if (nextOpp) {
        ucl.lastOpponentAr = nextOpp.nameAr;
        ucl.lastOpponentEn = nextOpp.nameEn;
      }
    }
  } else if (ucl.stage === 'QF') {
    if (userGoals >= oppGoals) {
      ucl.stage = 'SF';
      ucl.lastOpponentAr = 'إنتر ميلانو';
      ucl.lastOpponentEn = 'Inter Milano';
    } else {
      ucl.stage = 'ELIMINATED';
    }
  } else if (ucl.stage === 'SF') {
    if (userGoals >= oppGoals) {
      ucl.stage = 'FINAL';
      ucl.lastOpponentAr = 'ملوك مدريد';
      ucl.lastOpponentEn = 'Madrid Kings';
    } else {
      ucl.stage = 'ELIMINATED';
    }
  } else if (ucl.stage === 'FINAL') {
    if (userGoals >= oppGoals) {
      ucl.stage = 'CHAMPION';
      ucl.titles += 1;
    } else {
      ucl.stage = 'ELIMINATED';
    }
  }
  const next = { ...bundle, ucl };
  saveTournaments(next);
  return next;
}
