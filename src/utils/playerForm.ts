export type PlayerCondition = 'A' | 'B' | 'C' | 'D' | 'E';

export interface ConditionMeta {
  code: PlayerCondition;
  arrow: string;
  labelAr: string;
  labelEn: string;
  color: string;
  bg: string;
  border: string;
  statMult: number; // Applied to pac/sho/pas/dri/def/sta in match
  staminaMult: number;
}

export const CONDITION_META: Record<PlayerCondition, ConditionMeta> = {
  A: {
    code: 'A',
    arrow: '↑',
    labelAr: 'ممتازة (قمة الفورمة)',
    labelEn: 'Top Form',
    color: '#22d3ee',
    bg: 'rgba(34, 211, 238, 0.22)',
    border: 'rgba(34, 211, 238, 0.75)',
    statMult: 1.09,
    staminaMult: 1.12,
  },
  B: {
    code: 'B',
    arrow: '↗',
    labelAr: 'جيدة جداً',
    labelEn: 'Good Form',
    color: '#4ade80',
    bg: 'rgba(74, 222, 128, 0.20)',
    border: 'rgba(74, 222, 128, 0.7)',
    statMult: 1.045,
    staminaMult: 1.06,
  },
  C: {
    code: 'C',
    arrow: '→',
    labelAr: 'عادية',
    labelEn: 'Normal Form',
    color: '#facc15',
    bg: 'rgba(250, 204, 21, 0.18)',
    border: 'rgba(250, 204, 21, 0.65)',
    statMult: 1.0,
    staminaMult: 1.0,
  },
  D: {
    code: 'D',
    arrow: '↘',
    labelAr: 'منخفضة قليلاً',
    labelEn: 'Poor Form',
    color: '#fb923c',
    bg: 'rgba(251, 146, 60, 0.20)',
    border: 'rgba(251, 146, 60, 0.7)',
    statMult: 0.94,
    staminaMult: 0.92,
  },
  E: {
    code: 'E',
    arrow: '↓',
    labelAr: 'ضعيفة',
    labelEn: 'Out of Form',
    color: '#f87171',
    bg: 'rgba(248, 113, 113, 0.22)',
    border: 'rgba(248, 113, 113, 0.75)',
    statMult: 0.88,
    staminaMult: 0.85,
  },
};

const SEED_KEY = 'propitch_form_seed_v1';

export function getFormSeed(): number {
  try {
    const raw = localStorage.getItem(SEED_KEY);
    if (raw) {
      const n = Number(raw);
      if (Number.isFinite(n) && n > 0) return n;
    }
    const nowDay = Math.floor(Date.now() / 86_400_000) + 7;
    localStorage.setItem(SEED_KEY, String(nowDay));
    return nowDay;
  } catch {
    return 17;
  }
}

export function shuffleFormSeed(): number {
  const next = Math.floor(Math.random() * 99999) + 1;
  try {
    localStorage.setItem(SEED_KEY, String(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

function hashId(str: string, seed: number): number {
  let h = seed * 2654435761;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 1597334677);
  }
  return Math.abs(h >>> 0) % 100;
}

/**
 * Returns PES/eFootball-style Matchday Form Arrow for any player.
 * Legends tend to hold steady B/A form (permanent B+ condition aura).
 */
export function getPlayerCondition(playerId: string, rarity?: string, seedOverride?: number): PlayerCondition {
  const seed = seedOverride ?? getFormSeed();
  const roll = hashId(playerId, seed);
  if (rarity === 'LEGEND') {
    if (roll < 42) return 'A';
    if (roll < 82) return 'B';
    return 'C';
  }
  if (roll < 18) return 'A';
  if (roll < 44) return 'B';
  if (roll < 78) return 'C';
  if (roll < 93) return 'D';
  return 'E';
}

export function getConditionMeta(playerId: string, rarity?: string, seedOverride?: number): ConditionMeta {
  return CONDITION_META[getPlayerCondition(playerId, rarity, seedOverride)];
}
