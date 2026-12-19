import { COACH_CATALOG, type CoachProfile } from '../data/coaches';
import { pickRandomMegaPlayerByRarity } from '../data/megaCatalog';
import {
  DEFAULT_LINEUP_11,
  DEFAULT_LINEUP_5,
  DEFAULT_OWNED_IDS,
  PACK_CATALOG,
  PLAYER_DATABASE,
  getPlayerById,
} from '../data/players';
import {
  DEFAULT_SETTINGS,
  type CoachPackDefinition,
  type DailyRewardTier,
  type GameSettings,
  type PackDefinition,
  type PackOpeningRecord,
  type PlayerProfile,
  type Rarity,
  type SaveData,
} from '../types/game';

const STORAGE_KEY = 'propitch_3d_save_v1';

export function createDefaultSave(): SaveData {
  return {
    coins: 2500,
    gp: 48000,
    lastDailyClaimDate: '',
    dailyStreak: 0,
    ownedPlayerIds: [...DEFAULT_OWNED_IDS],
    ownedCoachIds: ['coach_counter'],
    lineup11Ids: [...DEFAULT_LINEUP_11],
    lineup5Ids: [...DEFAULT_LINEUP_5],
    playerLevels: {},
    matchesPlayed: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsScored: 0,
    packHistory: [],
    cup: { round: 1, wins: 0, titles: 0, eliminated: false },
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const def = createDefaultSave();
    return {
      coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? Math.max(0, Math.floor(parsed.coins)) : def.coins,
      gp: typeof parsed.gp === 'number' && Number.isFinite(parsed.gp) ? Math.max(0, Math.floor(parsed.gp)) : def.gp,
      lastDailyClaimDate: typeof parsed.lastDailyClaimDate === 'string' ? parsed.lastDailyClaimDate : '',
      dailyStreak:
        typeof parsed.dailyStreak === 'number' && Number.isFinite(parsed.dailyStreak)
          ? Math.max(0, Math.min(7, Math.floor(parsed.dailyStreak)))
          : 0,
      ownedPlayerIds: Array.isArray(parsed.ownedPlayerIds) && parsed.ownedPlayerIds.length > 0 ? Array.from(new Set(parsed.ownedPlayerIds)) : def.ownedPlayerIds,
      ownedCoachIds: Array.isArray(parsed.ownedCoachIds) && parsed.ownedCoachIds.length > 0 ? Array.from(new Set(['coach_counter', ...parsed.ownedCoachIds])) : def.ownedCoachIds,
      lineup11Ids: Array.isArray(parsed.lineup11Ids) && parsed.lineup11Ids.length === 11 ? parsed.lineup11Ids : def.lineup11Ids,
      lineup5Ids: Array.isArray(parsed.lineup5Ids) && parsed.lineup5Ids.length === 5 ? parsed.lineup5Ids : def.lineup5Ids,
      playerLevels: parsed.playerLevels && typeof parsed.playerLevels === 'object' ? parsed.playerLevels : {},
      matchesPlayed: typeof parsed.matchesPlayed === 'number' ? parsed.matchesPlayed : 0,
      wins: typeof parsed.wins === 'number' ? parsed.wins : 0,
      draws: typeof parsed.draws === 'number' ? parsed.draws : 0,
      losses: typeof parsed.losses === 'number' ? parsed.losses : 0,
      goalsScored: typeof parsed.goalsScored === 'number' ? parsed.goalsScored : 0,
      packHistory: Array.isArray(parsed.packHistory) ? parsed.packHistory.slice(0, 20) : [],
      claimedEventIds: Array.isArray(parsed.claimedEventIds) ? Array.from(new Set(parsed.claimedEventIds.filter((x): x is string => typeof x === 'string'))) : [],
      claimedGiftIds: Array.isArray(parsed.claimedGiftIds) ? Array.from(new Set(parsed.claimedGiftIds.filter((x): x is string => typeof x === 'string'))) : [],
      cup: parsed.cup && typeof parsed.cup === 'object'
        ? {
            round: ([1, 2, 3, 4].includes(parsed.cup.round) ? parsed.cup.round : 1) as 1 | 2 | 3 | 4,
            wins: typeof parsed.cup.wins === 'number' ? parsed.cup.wins : 0,
            titles: typeof parsed.cup.titles === 'number' ? parsed.cup.titles : 0,
            eliminated: Boolean(parsed.cup.eliminated),
          }
        : def.cup,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        mode: '11v11',
        fpv5v5Enabled: false,
      } as GameSettings,
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(save: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage quota errors
  }
}

function rollRarity(odds: Record<Rarity, number>): Rarity {
  const r = Math.random() * 100;
  let acc = 0;
  const order: Rarity[] = ['LEGEND', 'EPIC', 'ELITE', 'STANDARD'];
  for (const key of order) {
    acc += odds[key];
    if (r <= acc) return key;
  }
  return 'STANDARD';
}

export interface OpenPackResult {
  ok: boolean;
  reason?: 'INSUFFICIENT_COINS' | 'INSUFFICIENT_GP';
  nextSave: SaveData;
  pulled: Array<{ player: PlayerProfile; isDuplicate: boolean; refund: number }>;
  totalRefund: number;
}

const DUPLICATE_REFUND: Record<Rarity, number> = {
  STANDARD: 45,
  ELITE: 140,
  EPIC: 380,
  LEGEND: 850,
};

const COACH_DUP_GP_REFUND: Record<Rarity, number> = {
  STANDARD: 2000,
  ELITE: 4500,
  EPIC: 8000,
  LEGEND: 14000,
};

export const PACK_PITY_THRESHOLD = 12;

/** Counts consecutive recent packs opened without pulling an EPIC or LEGEND card (0..11). */
export function getPackPityProgress(save: SaveData): number {
  let streak = 0;
  for (const rec of save.packHistory) {
    const hadHighRarity = rec.playerIds.some((id) => {
      const p = getPlayerById(id);
      return p && (p.rarity === 'EPIC' || p.rarity === 'LEGEND');
    });
    if (hadHighRarity) break;
    streak++;
    if (streak >= PACK_PITY_THRESHOLD - 1) return PACK_PITY_THRESHOLD - 1;
  }
  return streak;
}

/** Atomic pack opening — pulls across the full 50,500+ database with balanced rare odds */
export function openPackAtomic(save: SaveData, pack: PackDefinition): OpenPackResult {
  const isGpPack = typeof pack.gpCost === 'number' && pack.gpCost > 0;
  if (isGpPack) {
    if (save.gp < (pack.gpCost ?? 0)) {
      return { ok: false, reason: 'INSUFFICIENT_GP', nextSave: save, pulled: [], totalRefund: 0 };
    }
  } else if (save.coins < pack.cost) {
    return { ok: false, reason: 'INSUFFICIENT_COINS', nextSave: save, pulled: [], totalRefund: 0 };
  }

  const pityStreak = getPackPityProgress(save);
  const triggerPity = pityStreak >= PACK_PITY_THRESHOLD - 1;
  const ownedSet = new Set(save.ownedPlayerIds);
  const pulled: Array<{ player: PlayerProfile; isDuplicate: boolean; refund: number }> = [];
  let totalRefund = 0;
  let pulledHighRarity = false;

  for (let i = 0; i < pack.cardCount; i++) {
    const forceHigh = triggerPity && !pulledHighRarity && i === pack.cardCount - 1;
    const rarity: Rarity = forceHigh
      ? Math.random() < 0.18
        ? 'LEGEND'
        : 'EPIC'
      : rollRarity(pack.odds);
    if (rarity === 'EPIC' || rarity === 'LEGEND') pulledHighRarity = true;

    // Sample from the full 50,500+ global pool blended with curated superstars!
    const curatedPool = PLAYER_DATABASE.filter((p) => p.rarity === rarity);
    const useCurated =
      curatedPool.length > 0 && (rarity === 'STANDARD' ? Math.random() < 0.08 : Math.random() < 0.3);
    const player = useCurated
      ? curatedPool[Math.floor(Math.random() * curatedPool.length)]
      : pickRandomMegaPlayerByRarity(rarity);

    const isDuplicate = ownedSet.has(player.id);
    const refund = isDuplicate ? DUPLICATE_REFUND[player.rarity] : 0;
    if (!isDuplicate) {
      ownedSet.add(player.id);
    } else {
      totalRefund += refund;
    }
    pulled.push({ player, isDuplicate, refund });
  }

  const record: PackOpeningRecord = {
    id: `pk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    packId: pack.id,
    packNameAr: pack.nameAr,
    timestamp: Date.now(),
    cost: isGpPack ? 0 : pack.cost,
    playerIds: pulled.map((p) => p.player.id),
    refundCoins: totalRefund,
  };

  const nextSave: SaveData = {
    ...save,
    coins: isGpPack ? save.coins + totalRefund : save.coins - pack.cost + totalRefund,
    gp: isGpPack ? save.gp - (pack.gpCost ?? 0) : save.gp,
    ownedPlayerIds: Array.from(ownedSet),
    packHistory: [record, ...save.packHistory].slice(0, 20),
  };
  persistSave(nextSave);
  return { ok: true, nextSave, pulled, totalRefund };
}

export interface OpenCoachPackResult {
  ok: boolean;
  reason?: 'INSUFFICIENT_COINS' | 'INSUFFICIENT_GP';
  nextSave: SaveData;
  pulled: Array<{ coach: CoachProfile; isDuplicate: boolean; refundGp: number }>;
  totalRefundGp: number;
}

/** Atomic Coach Pack opening (Coins or GP) with GP duplicate compensation */
export function openCoachPackAtomic(save: SaveData, pack: CoachPackDefinition): OpenCoachPackResult {
  const isGpPack = typeof pack.gpCost === 'number' && pack.gpCost > 0;
  if (isGpPack) {
    if (save.gp < (pack.gpCost ?? 0)) {
      return { ok: false, reason: 'INSUFFICIENT_GP', nextSave: save, pulled: [], totalRefundGp: 0 };
    }
  } else if (save.coins < pack.cost) {
    return { ok: false, reason: 'INSUFFICIENT_COINS', nextSave: save, pulled: [], totalRefundGp: 0 };
  }

  const ownedSet = new Set(save.ownedCoachIds ?? ['coach_counter']);
  const pulled: Array<{ coach: CoachProfile; isDuplicate: boolean; refundGp: number }> = [];
  let totalRefundGp = 0;

  for (let i = 0; i < pack.cardCount; i++) {
    const rarity = rollRarity(pack.odds);
    const pool = COACH_CATALOG.filter((c) => c.rarity === rarity);
    const chosenPool = pool.length > 0 ? pool : COACH_CATALOG;
    const coach = chosenPool[Math.floor(Math.random() * chosenPool.length)];
    const isDuplicate = ownedSet.has(coach.id);
    const refundGp = isDuplicate ? COACH_DUP_GP_REFUND[coach.rarity] : 0;
    if (!isDuplicate) {
      ownedSet.add(coach.id);
    } else {
      totalRefundGp += refundGp;
    }
    pulled.push({ coach, isDuplicate, refundGp });
  }

  const nextSave: SaveData = {
    ...save,
    coins: isGpPack ? save.coins : save.coins - pack.cost,
    gp: isGpPack ? save.gp - (pack.gpCost ?? 0) + totalRefundGp : save.gp + totalRefundGp,
    ownedCoachIds: Array.from(ownedSet),
  };
  persistSave(nextSave);
  return { ok: true, nextSave, pulled, totalRefundGp };
}

/** Direct GP signing of an individual player */
export function buyPlayerWithGp(
  save: SaveData,
  playerId: string,
  gpCost: number,
): { ok: boolean; reason?: 'ALREADY_OWNED' | 'INSUFFICIENT_GP'; nextSave: SaveData } {
  if (save.ownedPlayerIds.includes(playerId)) {
    return { ok: false, reason: 'ALREADY_OWNED', nextSave: save };
  }
  if (save.gp < gpCost) {
    return { ok: false, reason: 'INSUFFICIENT_GP', nextSave: save };
  }
  const nextSave: SaveData = {
    ...save,
    gp: save.gp - gpCost,
    ownedPlayerIds: [...save.ownedPlayerIds, playerId],
  };
  persistSave(nextSave);
  return { ok: true, nextSave };
}

/** Direct GP signing of a tactical coach/manager */
export function buyCoachWithGp(
  save: SaveData,
  coachId: string,
  gpCost: number,
): { ok: boolean; reason?: 'ALREADY_OWNED' | 'INSUFFICIENT_GP'; nextSave: SaveData } {
  const owned = save.ownedCoachIds ?? ['coach_counter'];
  if (owned.includes(coachId)) {
    return { ok: false, reason: 'ALREADY_OWNED', nextSave: save };
  }
  if (save.gp < gpCost) {
    return { ok: false, reason: 'INSUFFICIENT_GP', nextSave: save };
  }
  const nextSave: SaveData = {
    ...save,
    gp: save.gp - gpCost,
    ownedCoachIds: [...owned, coachId],
    settings: { ...save.settings, coachId },
  };
  persistSave(nextSave);
  return { ok: true, nextSave };
}

export function trainPlayer(save: SaveData, playerId: string): { ok: boolean; cost: number; nextSave: SaveData } {
  const currentLevel = save.playerLevels[playerId] ?? 1;
  if (currentLevel >= 9) return { ok: false, cost: 0, nextSave: save };
  const player = getPlayerById(playerId);
  const cost = 180 + (currentLevel - 1) * 140 + (player.rarity === 'LEGEND' ? 120 : 0);
  if (save.coins < cost) return { ok: false, cost, nextSave: save };
  const nextSave: SaveData = {
    ...save,
    coins: save.coins - cost,
    playerLevels: { ...save.playerLevels, [playerId]: currentLevel + 1 },
  };
  persistSave(nextSave);
  return { ok: true, cost, nextSave };
}

export function advanceCup(save: SaveData, won: boolean): { nextSave: SaveData; bonusCoins: number; champion: boolean } {
  const prev = save.cup;
  if (!won) {
    const nextSave: SaveData = {
      ...save,
      cup: { ...prev, eliminated: true },
    };
    persistSave(nextSave);
    return { nextSave, bonusCoins: 0, champion: false };
  }
  const champion = prev.round >= 3;
  const bonusCoins = prev.round === 1 ? 300 : prev.round === 2 ? 600 : 1500;
  const nextSave: SaveData = {
    ...save,
    coins: save.coins + bonusCoins,
    cup: {
      round: champion ? 4 : ((prev.round + 1) as 1 | 2 | 3 | 4),
      wins: prev.wins + 1,
      titles: champion ? prev.titles + 1 : prev.titles,
      eliminated: false,
    },
  };
  persistSave(nextSave);
  return { nextSave, bonusCoins, champion };
}

export function resetCup(save: SaveData): SaveData {
  const nextSave: SaveData = {
    ...save,
    cup: { ...save.cup, round: 1, eliminated: false },
  };
  persistSave(nextSave);
  return nextSave;
}

export const DAILY_REWARD_SCHEDULE: DailyRewardTier[] = [
  { day: 1, coins: 300, gp: 8000, labelEn: 'Warm-Up Bonus', labelAr: 'مكافأة البداية' },
  { day: 2, coins: 500, gp: 10000, labelEn: 'Training Boost', labelAr: 'تعزيز التدريب' },
  { day: 3, coins: 450, gp: 12000, packId: 'pack_club', labelEn: 'Club Pack Drop', labelAr: 'باك النادي المجاني' },
  { day: 4, coins: 800, gp: 18000, labelEn: 'Matchday Bonus', labelAr: 'مكافأة يوم المباراة' },
  { day: 5, coins: 750, gp: 22000, packId: 'pack_elite', labelEn: 'Elite Pack Drop', labelAr: 'باك النخبة المجاني' },
  { day: 6, coins: 1200, gp: 30000, labelEn: 'Star Coin Bonus', labelAr: 'مكافأة النجوم' },
  { day: 7, coins: 2000, gp: 50000, packId: 'pack_legend', labelEn: 'Legend Pack Drop', labelAr: 'باك الأساطير الذهبي' },
];

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getYesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export interface DailyRewardStatus {
  alreadyClaimed: boolean;
  /** The day (1..7) highlighted as today's reward (or already claimed today) */
  activeDay: number;
  /** Completed days in the current 7-day cycle (0..7) */
  completedDays: number;
  /** Today's reward tier */
  todayTier: DailyRewardTier;
  /** Next upcoming pack drop tier from today onward */
  nextPackTier: DailyRewardTier | null;
}

export function getDailyRewardStatus(save: SaveData): DailyRewardStatus {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  const prevStreak = Math.max(0, Math.min(7, save.dailyStreak ?? 0));
  const alreadyClaimed = save.lastDailyClaimDate === today;

  let activeDay: number;
  let completedDays: number;

  if (alreadyClaimed) {
    activeDay = prevStreak >= 1 ? prevStreak : 1;
    completedDays = activeDay;
  } else if (save.lastDailyClaimDate === yesterday && prevStreak >= 1) {
    // Continuing streak cleanly; wrap Day 7 -> Day 1
    activeDay = prevStreak >= 7 ? 1 : prevStreak + 1;
    completedDays = prevStreak >= 7 ? 0 : prevStreak;
  } else {
    // First login ever or missed a day -> start fresh at Day 1
    activeDay = 1;
    completedDays = 0;
  }

  const todayTier = DAILY_REWARD_SCHEDULE[activeDay - 1] ?? DAILY_REWARD_SCHEDULE[0];
  const nextPackTier =
    DAILY_REWARD_SCHEDULE.find((tier) => tier.packId && (alreadyClaimed ? tier.day > activeDay : tier.day >= activeDay)) ??
    DAILY_REWARD_SCHEDULE.find((tier) => tier.packId) ??
    null;

  return { alreadyClaimed, activeDay, completedDays, todayTier, nextPackTier };
}

export interface ClaimDailyRewardResult {
  ok: boolean;
  reward: DailyRewardTier | null;
  coinsAdded: number;
  gpAdded: number;
  pack: PackDefinition | null;
  pulled: Array<{ player: PlayerProfile; isDuplicate: boolean; refund: number }>;
  totalRefund: number;
  nextSave: SaveData;
}

export function claimDailyReward(save: SaveData): ClaimDailyRewardResult {
  const status = getDailyRewardStatus(save);
  if (status.alreadyClaimed) {
    return {
      ok: false,
      reward: null,
      coinsAdded: 0,
      gpAdded: 0,
      pack: null,
      pulled: [],
      totalRefund: 0,
      nextSave: save,
    };
  }

  const reward = status.todayTier;
  const ownedSet = new Set(save.ownedPlayerIds);
  const pulled: Array<{ player: PlayerProfile; isDuplicate: boolean; refund: number }> = [];
  let totalRefund = 0;
  let pack: PackDefinition | null = null;
  let nextPackHistory = save.packHistory;

  if (reward.packId) {
    pack = PACK_CATALOG.find((pk) => pk.id === reward.packId) ?? null;
    if (pack) {
      for (let i = 0; i < pack.cardCount; i++) {
        const rarity = rollRarity(pack.odds);
        const pool = PLAYER_DATABASE.filter((p) => p.rarity === rarity);
        const chosenPool = pool.length > 0 ? pool : PLAYER_DATABASE;
        const player = chosenPool[Math.floor(Math.random() * chosenPool.length)];
        const isDuplicate = ownedSet.has(player.id);
        const refund = isDuplicate ? DUPLICATE_REFUND[player.rarity] : 0;
        if (!isDuplicate) {
          ownedSet.add(player.id);
        } else {
          totalRefund += refund;
        }
        pulled.push({ player, isDuplicate, refund });
      }
      const record: PackOpeningRecord = {
        id: `daily_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        packId: pack.id,
        packNameAr: `${pack.nameAr} (يومي)`,
        timestamp: Date.now(),
        cost: 0,
        playerIds: pulled.map((p) => p.player.id),
        refundCoins: totalRefund,
      };
      nextPackHistory = [record, ...save.packHistory].slice(0, 20);
    }
  }

  const nextSave: SaveData = {
    ...save,
    coins: save.coins + reward.coins + totalRefund,
    gp: save.gp + reward.gp,
    lastDailyClaimDate: getTodayKey(),
    dailyStreak: status.activeDay,
    ownedPlayerIds: Array.from(ownedSet),
    packHistory: nextPackHistory,
  };
  persistSave(nextSave);

  return {
    ok: true,
    reward,
    coinsAdded: reward.coins,
    gpAdded: reward.gp,
    pack,
    pulled,
    totalRefund,
    nextSave,
  };
}

export function claimDailyBonus(save: SaveData): { ok: boolean; coinsAdded: number; gpAdded: number; nextSave: SaveData } {
  const res = claimDailyReward(save);
  return { ok: res.ok, coinsAdded: res.coinsAdded + res.totalRefund, gpAdded: res.gpAdded, nextSave: res.nextSave };
}
