import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getEffectivePlayer, getPlayerById, HOME_KIT } from '../data/players';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { MatchContextType, SaveData } from '../types/game';
import { createDefaultSave } from '../utils/storage';

export interface CloudLeaderboardItem {
  uid: string;
  displayName: string;
  clubName: string;
  points: number;
  wins: number;
  goalsScored: number;
  teamOvr: number;
}

export interface SanitizedCloudPayload {
  ownerId: string;
  coins: number;
  gp: number;
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  goalsScored: number;
  ownedCount: number;
  lineup11Ids: string[];
  lineup5Ids: string[];
  savePayload: Record<string, unknown>;
}

const VALID_ID_RE = /^[a-zA-Z0-9_\-]+$/;

export function sanitizeShortLabel(value: string, fallback: string, maxLen = 48): string {
  const cleaned = String(value || '')
    .replace(/[\r\n\t<>]/g, ' ')
    .trim()
    .slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function computeTeamOvr(save: SaveData): number {
  const ids = save.lineup11Ids.length === 11 ? save.lineup11Ids : createDefaultSave().lineup11Ids;
  const total = ids.reduce((sum, id) => {
    const p = getEffectivePlayer(getPlayerById(id), save.playerLevels[id] ?? 1);
    return sum + p.ovr;
  }, 0);
  return Math.max(1, Math.min(120, Math.round(total / ids.length)));
}

export function sanitizeCloudSavePayload(uid: string, save: SaveData): SanitizedCloudPayload {
  const def = createDefaultSave();
  const safe11 =
    Array.isArray(save.lineup11Ids) && save.lineup11Ids.length === 11 && typeof save.lineup11Ids[0] === 'string'
      ? save.lineup11Ids.map((id) => String(id).slice(0, 64))
      : [...def.lineup11Ids];
  const safe5 =
    Array.isArray(save.lineup5Ids) && save.lineup5Ids.length === 5 && typeof save.lineup5Ids[0] === 'string'
      ? save.lineup5Ids.map((id) => String(id).slice(0, 64))
      : [...def.lineup5Ids];

  const safeCoins = Math.max(0, Math.min(100_000_000, Math.floor(save.coins || 0)));
  const safeGp = Math.max(0, Math.min(1_000_000_000, Math.floor(save.gp || 0)));
  const safeMatches = Math.max(0, Math.min(1_000_000, Math.floor(save.matchesPlayed || 0)));
  const safeWins = Math.max(0, Math.min(safeMatches, Math.floor(save.wins || 0)));
  const safeDraws = Math.max(0, Math.min(1_000_000, Math.floor(save.draws || 0)));
  const safeLosses = Math.max(0, Math.min(1_000_000, Math.floor(save.losses || 0)));
  const safeGoals = Math.max(0, Math.min(10_000_000, Math.floor(save.goalsScored || 0)));
  const safeOwnedCount = Math.max(0, Math.min(60_000, save.ownedPlayerIds.length));

  // Keep savePayload strictly <= 24 keys and compact
  const savePayload: Record<string, unknown> = {
    lastDailyClaimDate: save.lastDailyClaimDate || '',
    dailyStreak: Math.max(0, Math.min(7, Math.floor(save.dailyStreak || 0))),
    ownedPlayerIds: save.ownedPlayerIds.slice(0, 2500),
    ownedCoachIds: (save.ownedCoachIds ?? ['coach_counter']).slice(0, 120),
    playerLevels: save.playerLevels ?? {},
    packHistory: (save.packHistory ?? []).slice(0, 20),
    cup: save.cup,
    settings: save.settings,
    claimedEventIds: (save.claimedEventIds ?? []).slice(0, 100),
    claimedGiftIds: (save.claimedGiftIds ?? []).slice(0, 100),
    savedAtMs: Date.now(),
  };

  return {
    ownerId: uid,
    coins: safeCoins,
    gp: safeGp,
    matchesPlayed: safeMatches,
    wins: safeWins,
    draws: safeDraws,
    losses: safeLosses,
    goalsScored: safeGoals,
    ownedCount: safeOwnedCount,
    lineup11Ids: safe11,
    lineup5Ids: safe5,
    savePayload,
  };
}

export async function syncSaveToCloud(
  uid: string,
  displayName: string,
  save: SaveData,
): Promise<void> {
  if (!VALID_ID_RE.test(uid)) {
    throw new Error('Invalid user UID format');
  }

  const cleanDisplay = sanitizeShortLabel(displayName, 'Manager', 48);
  const cleanClub = sanitizeShortLabel(HOME_KIT.name, 'Pro Pitch FC', 48);
  const teamOvr = computeTeamOvr(save);
  const payload = sanitizeCloudSavePayload(uid, save);

  // 1. Sync public club profile
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid,
        displayName: cleanDisplay,
        clubName: cleanClub,
        teamOvr,
        matchesPlayed: payload.matchesPlayed,
        wins: payload.wins,
        goalsScored: payload.goalsScored,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        displayName: cleanDisplay,
        clubName: cleanClub,
        teamOvr,
        matchesPlayed: payload.matchesPlayed,
        wins: payload.wins,
        goalsScored: payload.goalsScored,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }

  // 2. Sync private owner-isolated cloud save
  const savePath = `users/${uid}/cloud/save`;
  const saveRef = doc(db, 'users', uid, 'cloud', 'save');
  try {
    const snap = await getDoc(saveRef);
    if (!snap.exists()) {
      await setDoc(saveRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(saveRef, {
        coins: payload.coins,
        gp: payload.gp,
        matchesPlayed: payload.matchesPlayed,
        wins: payload.wins,
        draws: payload.draws,
        losses: payload.losses,
        goalsScored: payload.goalsScored,
        ownedCount: payload.ownedCount,
        lineup11Ids: payload.lineup11Ids,
        lineup5Ids: payload.lineup5Ids,
        savePayload: payload.savePayload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, savePath);
  }

  // 3. Sync competitive leaderboard standing
  const lbPath = `leaderboards/${uid}`;
  const lbRef = doc(db, 'leaderboards', uid);
  const points = Math.max(0, Math.min(10_000_000, payload.wins * 3 + payload.draws));
  try {
    const snap = await getDoc(lbRef);
    if (!snap.exists()) {
      await setDoc(lbRef, {
        uid,
        displayName: cleanDisplay,
        clubName: cleanClub,
        points,
        wins: payload.wins,
        goalsScored: payload.goalsScored,
        teamOvr,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(lbRef, {
        displayName: cleanDisplay,
        clubName: cleanClub,
        points,
        wins: payload.wins,
        goalsScored: payload.goalsScored,
        teamOvr,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, lbPath);
  }
}

export async function loadCloudSave(uid: string): Promise<SaveData | null> {
  if (!VALID_ID_RE.test(uid)) return null;
  const savePath = `users/${uid}/cloud/save`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'cloud', 'save'));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<SanitizedCloudPayload>;
    const rawPayload = (data.savePayload ?? {}) as Partial<SaveData>;
    const def = createDefaultSave();
    return {
      ...def,
      coins: typeof data.coins === 'number' ? data.coins : def.coins,
      gp: typeof data.gp === 'number' ? data.gp : def.gp,
      matchesPlayed: typeof data.matchesPlayed === 'number' ? data.matchesPlayed : def.matchesPlayed,
      wins: typeof data.wins === 'number' ? data.wins : def.wins,
      draws: typeof data.draws === 'number' ? data.draws : def.draws,
      losses: typeof data.losses === 'number' ? data.losses : def.losses,
      goalsScored: typeof data.goalsScored === 'number' ? data.goalsScored : def.goalsScored,
      lineup11Ids: Array.isArray(data.lineup11Ids) && data.lineup11Ids.length === 11 ? data.lineup11Ids : def.lineup11Ids,
      lineup5Ids: Array.isArray(data.lineup5Ids) && data.lineup5Ids.length === 5 ? data.lineup5Ids : def.lineup5Ids,
      lastDailyClaimDate: typeof rawPayload.lastDailyClaimDate === 'string' ? rawPayload.lastDailyClaimDate : def.lastDailyClaimDate,
      dailyStreak: typeof rawPayload.dailyStreak === 'number' ? rawPayload.dailyStreak : def.dailyStreak,
      ownedPlayerIds: Array.isArray(rawPayload.ownedPlayerIds) && rawPayload.ownedPlayerIds.length > 0 ? rawPayload.ownedPlayerIds : def.ownedPlayerIds,
      ownedCoachIds: Array.isArray(rawPayload.ownedCoachIds) && rawPayload.ownedCoachIds.length > 0 ? rawPayload.ownedCoachIds : def.ownedCoachIds,
      playerLevels: rawPayload.playerLevels && typeof rawPayload.playerLevels === 'object' ? rawPayload.playerLevels : def.playerLevels,
      packHistory: Array.isArray(rawPayload.packHistory) ? rawPayload.packHistory : def.packHistory,
      cup: rawPayload.cup && typeof rawPayload.cup === 'object' ? rawPayload.cup : def.cup,
      settings: rawPayload.settings && typeof rawPayload.settings === 'object' ? { ...def.settings, ...rawPayload.settings, mode: '11v11' } : def.settings,
      claimedEventIds: Array.isArray(rawPayload.claimedEventIds) ? rawPayload.claimedEventIds : [],
      claimedGiftIds: Array.isArray(rawPayload.claimedGiftIds) ? rawPayload.claimedGiftIds : [],
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, savePath);
  }
}

export async function submitMatchReport(
  uid: string,
  params: {
    context: MatchContextType | 'LEAGUE' | 'UCL';
    homeTeam: string;
    awayTeam: string;
    homeScore: number;
    awayScore: number;
  },
): Promise<void> {
  if (!VALID_ID_RE.test(uid)) return;
  const matchId = `m_${Date.now()}_${uid.slice(0, 10).replace(/[^a-zA-Z0-9_\-]/g, 'x')}`;
  const matchPath = `matches/${matchId}`;
  try {
    await setDoc(doc(db, 'matches', matchId), {
      ownerId: uid,
      mode: '11v11',
      context: sanitizeShortLabel(params.context, 'FRIENDLY', 32),
      homeTeam: sanitizeShortLabel(params.homeTeam, 'Home FC', 64),
      awayTeam: sanitizeShortLabel(params.awayTeam, 'Away FC', 64),
      homeScore: Math.max(0, Math.min(99, Math.floor(params.homeScore))),
      awayScore: Math.max(0, Math.min(99, Math.floor(params.awayScore))),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, matchPath);
  }
}

export async function fetchTopLeaderboard(maxItems = 20): Promise<CloudLeaderboardItem[]> {
  const lbPath = 'leaderboards';
  try {
    const q = query(
      collection(db, 'leaderboards'),
      where('points', '>=', 0),
      orderBy('points', 'desc'),
      limit(maxItems),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const row = d.data() as Partial<CloudLeaderboardItem>;
      return {
        uid: String(row.uid ?? d.id),
        displayName: String(row.displayName ?? 'Manager'),
        clubName: String(row.clubName ?? 'Club'),
        points: Number(row.points ?? 0),
        wins: Number(row.wins ?? 0),
        goalsScored: Number(row.goalsScored ?? 0),
        teamOvr: Number(row.teamOvr ?? 75),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, lbPath);
  }
}
