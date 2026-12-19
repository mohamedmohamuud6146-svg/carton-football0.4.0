import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Disc3,
  Flame,
  Gift,
  Shield,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { HOME_KIT, PLAYER_DATABASE } from '../data/players';
import type { PlayerProfile, SaveData } from '../types/game';
import { PlayerCard } from './PlayerCard';

export type SeasonHubTab = 'SPIN' | 'MISSIONS' | 'PASS';

interface SeasonHubModalProps {
  save: SaveData;
  isAr: boolean;
  initialTab?: SeasonHubTab;
  onSaveChange: (next: SaveData) => void;
  onClose: () => void;
}

const SPIN_DATE_KEY = 'propitch_last_free_spin_date';
const CLAIMED_MISSIONS_KEY = 'propitch_claimed_missions_v1';
const CLAIMED_PASS_KEY = 'propitch_claimed_pass_tiers_v1';
const PAID_SPIN_COST = 350;

interface SpinSlice {
  id: string;
  labelAr: string;
  labelEn: string;
  color: string;
  coins?: number;
  gp?: number;
  starCard?: boolean;
}

const SPIN_SLICES: SpinSlice[] = [
  { id: 'c250', labelAr: '250 كوينز', labelEn: '250 Coins', color: '#0ea5e9', coins: 250 },
  { id: 'g3000', labelAr: '3,000 GP', labelEn: '3,000 GP', color: '#4f46e5', gp: 3000 },
  { id: 'c500', labelAr: '500 كوينز', labelEn: '500 Coins', color: '#0d9488', coins: 500 },
  { id: 'star', labelAr: 'بطاقة نجم!', labelEn: 'STAR CARD!', color: '#d97706', starCard: true },
  { id: 'c900', labelAr: '900 كوينز', labelEn: '900 Coins', color: '#2563eb', coins: 900 },
  { id: 'g6000', labelAr: '6,000 GP', labelEn: '6,000 GP', color: '#7c3aed', gp: 6000 },
  { id: 'c350', labelAr: '350 كوينز', labelEn: '350 Coins', color: '#059669', coins: 350 },
  { id: 'jackpot', labelAr: '1,500 جاكبوت', labelEn: '1,500 JACKPOT', color: '#dc2626', coins: 1500 },
];

interface MissionDef {
  id: string;
  titleAr: string;
  titleEn: string;
  progress: (save: SaveData) => number;
  goal: number;
  rewardCoins: number;
  rewardGp: number;
}

const MISSIONS: MissionDef[] = [
  {
    id: 'm_play_1',
    titleAr: 'العب أول مباراة لك',
    titleEn: 'Play your first match',
    progress: (s) => s.matchesPlayed,
    goal: 1,
    rewardCoins: 300,
    rewardGp: 2000,
  },
  {
    id: 'm_win_3',
    titleAr: 'حقق 3 انتصارات',
    titleEn: 'Win 3 matches',
    progress: (s) => s.wins,
    goal: 3,
    rewardCoins: 650,
    rewardGp: 4500,
  },
  {
    id: 'm_goals_5',
    titleAr: 'سجل 5 أهداف',
    titleEn: 'Score 5 goals',
    progress: (s) => s.goalsScored,
    goal: 5,
    rewardCoins: 500,
    rewardGp: 3500,
  },
  {
    id: 'm_goals_15',
    titleAr: 'سجل 15 هدفاً',
    titleEn: 'Score 15 goals',
    progress: (s) => s.goalsScored,
    goal: 15,
    rewardCoins: 1100,
    rewardGp: 7500,
  },
  {
    id: 'm_pack_1',
    titleAr: 'افتح أول باك سينمائي',
    titleEn: 'Open your first pack',
    progress: (s) => s.packHistory.length,
    goal: 1,
    rewardCoins: 400,
    rewardGp: 2500,
  },
  {
    id: 'm_pack_5',
    titleAr: 'افتح 5 باكات',
    titleEn: 'Open 5 packs',
    progress: (s) => s.packHistory.length,
    goal: 5,
    rewardCoins: 1200,
    rewardGp: 8000,
  },
  {
    id: 'm_club_16',
    titleAr: 'ضم 16 لاعباً لناديك',
    titleEn: 'Collect 16 players',
    progress: (s) => s.ownedPlayerIds.length,
    goal: 16,
    rewardCoins: 800,
    rewardGp: 5000,
  },
  {
    id: 'm_cup_1',
    titleAr: 'توج بلقب بطولة الكأس',
    titleEn: 'Win a Cup championship',
    progress: (s) => s.cup.titles,
    goal: 1,
    rewardCoins: 1600,
    rewardGp: 10000,
  },
];

interface PassTier {
  tier: number;
  xp: number;
  coins: number;
  gp: number;
}

const PASS_TIERS: PassTier[] = [
  { tier: 1, xp: 100, coins: 250, gp: 1500 },
  { tier: 2, xp: 300, coins: 450, gp: 2500 },
  { tier: 3, xp: 600, coins: 700, gp: 4000 },
  { tier: 4, xp: 1000, coins: 1000, gp: 6000 },
  { tier: 5, xp: 1600, coins: 1400, gp: 8500 },
  { tier: 6, xp: 2400, coins: 2200, gp: 12000 },
];

function todayStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function readSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? (JSON.parse(raw) as string[]) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function writeSet(key: string, set: Set<string>): void {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(set)));
  } catch {
    // ignore storage quota errors
  }
}

export function getSeasonHubBadges(save: SaveData): { freeSpinReady: boolean; claimableMissions: number } {
  let freeSpinReady = true;
  try {
    freeSpinReady = localStorage.getItem(SPIN_DATE_KEY) !== todayStamp();
  } catch {
    freeSpinReady = true;
  }
  const claimedM = readSet(CLAIMED_MISSIONS_KEY);
  const claimedP = readSet(CLAIMED_PASS_KEY);
  const xp = save.wins * 120 + save.goalsScored * 40 + save.matchesPlayed * 50 + save.packHistory.length * 30;
  const missionReady = MISSIONS.filter((m) => !claimedM.has(m.id) && m.progress(save) >= m.goal).length;
  const passReady = PASS_TIERS.filter((t) => !claimedP.has(String(t.tier)) && xp >= t.xp).length;
  return { freeSpinReady, claimableMissions: missionReady + passReady };
}

function playWheelSound(kind: 'spin' | 'win'): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    if (kind === 'spin') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } else {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.06;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.09, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.48);
      });
    }
    window.setTimeout(() => void ctx.close().catch(() => {}), 800);
  } catch {
    // ignore audio policy failures
  }
}

export function SeasonHubModal({
  save,
  isAr,
  initialTab = 'SPIN',
  onSaveChange,
  onClose,
}: SeasonHubModalProps) {
  const [tab, setTab] = useState<SeasonHubTab>(initialTab);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [rewardBanner, setRewardBanner] = useState<string>('');
  const [wonCard, setWonCard] = useState<PlayerProfile | null>(null);
  const [freeSpinReady, setFreeSpinReady] = useState(() => {
    try {
      return localStorage.getItem(SPIN_DATE_KEY) !== todayStamp();
    } catch {
      return true;
    }
  });
  const [claimedMissions, setClaimedMissions] = useState<Set<string>>(() => readSet(CLAIMED_MISSIONS_KEY));
  const [claimedPass, setClaimedPass] = useState<Set<string>>(() => readSet(CLAIMED_PASS_KEY));
  const spinTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current !== null) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  const seasonXp = useMemo(
    () => save.wins * 120 + save.goalsScored * 40 + save.matchesPlayed * 50 + save.packHistory.length * 30,
    [save.wins, save.goalsScored, save.matchesPlayed, save.packHistory.length],
  );

  const conicGradient = useMemo(() => {
    const step = 360 / SPIN_SLICES.length;
    return `conic-gradient(${SPIN_SLICES.map(
      (s, i) => `${s.color} ${i * step}deg ${(i + 1) * step}deg`,
    ).join(', ')})`;
  }, []);

  const handleSpin = () => {
    if (spinning) return;
    const isFree = freeSpinReady;
    if (!isFree && save.coins < PAID_SPIN_COST) {
      setRewardBanner(isAr ? 'رصيد الكوينز غير كافٍ لإعادة التدوير.' : 'Not enough coins to spin again.');
      return;
    }
    setSpinning(true);
    setRewardBanner('');
    setWonCard(null);
    playWheelSound('spin');

    const pickIdx = Math.floor(Math.random() * SPIN_SLICES.length);
    const sliceDeg = 360 / SPIN_SLICES.length;
    // Align chosen slice cleanly under the top pointer (0deg)
    const targetSliceAngle = pickIdx * sliceDeg + sliceDeg / 2;
    const currentMod = rotation % 360;
    const delta = (360 - targetSliceAngle - currentMod + 360) % 360;
    const nextRot = rotation + 360 * 5 + delta;
    setRotation(nextRot);

    spinTimerRef.current = window.setTimeout(() => {
      const slice = SPIN_SLICES[pickIdx];
      let nextCoins = save.coins - (isFree ? 0 : PAID_SPIN_COST) + (slice.coins ?? 0);
      let nextGp = (save.gp ?? 0) + (slice.gp ?? 0);
      let nextOwned = save.ownedPlayerIds;
      let msg = isAr ? `فزت بـ ${slice.labelAr}!` : `You won ${slice.labelEn}!`;

      if (slice.starCard) {
        const starPool = PLAYER_DATABASE.filter((p) => p.rarity === 'EPIC' || p.rarity === 'LEGEND');
        const chosen = (starPool.length ? starPool : PLAYER_DATABASE)[
          Math.floor(Math.random() * (starPool.length || PLAYER_DATABASE.length))
        ];
        setWonCard(chosen);
        if (!nextOwned.includes(chosen.id)) {
          nextOwned = [...nextOwned, chosen.id];
          msg = isAr ? `انضم النجم ${chosen.nameAr} لناديك!` : `${chosen.name} joined your club!`;
        } else {
          nextCoins += 600;
          msg = isAr
            ? `بطاقة مكررة (${chosen.nameAr}) · تعويض +600 كوينز!`
            : `Duplicate (${chosen.name}) · +600 Coins refunded!`;
        }
      }

      if (isFree) {
        try {
          localStorage.setItem(SPIN_DATE_KEY, todayStamp());
        } catch {
          // ignore
        }
        setFreeSpinReady(false);
      }

      onSaveChange({
        ...save,
        coins: nextCoins,
        gp: nextGp,
        ownedPlayerIds: nextOwned,
      });
      setRewardBanner(msg);
      playWheelSound('win');
      setSpinning(false);
    }, 3400);
  };

  const handleClaimMission = (m: MissionDef) => {
    if (claimedMissions.has(m.id) || m.progress(save) < m.goal) return;
    const nextSet = new Set(claimedMissions);
    nextSet.add(m.id);
    setClaimedMissions(nextSet);
    writeSet(CLAIMED_MISSIONS_KEY, nextSet);
    playWheelSound('win');
    onSaveChange({
      ...save,
      coins: save.coins + m.rewardCoins,
      gp: (save.gp ?? 0) + m.rewardGp,
    });
  };

  const handleClaimPassTier = (t: PassTier) => {
    const key = String(t.tier);
    if (claimedPass.has(key) || seasonXp < t.xp) return;
    const nextSet = new Set(claimedPass);
    nextSet.add(key);
    setClaimedPass(nextSet);
    writeSet(CLAIMED_PASS_KEY, nextSet);
    playWheelSound('win');
    onSaveChange({
      ...save,
      coins: save.coins + t.coins,
      gp: (save.gp ?? 0) + t.gp,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden rounded-2xl border border-cyan-300/35 bg-[#060f2d] text-white shadow-2xl anim-slide-up">
        {/* Top Modal Header */}
        <header className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10 bg-[#081642]">
          <div>
            <h2
              className="text-lg sm:text-2xl font-extrabold tracking-tight text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {isAr ? 'مركز موسم 2027' : 'Season 2027 Hub'}
            </h2>
            <div className="flex items-center gap-2 text-xs text-cyan-200/80 tabular-nums mt-0.5">
              <span>{save.coins.toLocaleString()} {isAr ? 'كوينز' : 'Coins'}</span>
              <span aria-hidden="true">·</span>
              <span>{(save.gp ?? 0).toLocaleString()} GP</span>
              <span aria-hidden="true">·</span>
              <span>{seasonXp.toLocaleString()} XP</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-9 h-9 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Segmented Tab Switch */}
        <div className="flex items-center gap-1.5 p-2 mx-5 mt-4 rounded-xl bg-[#040a21] border border-white/10">
          {([
            ['SPIN', isAr ? 'عجلة الحظ' : 'Lucky Spin', Disc3],
            ['MISSIONS', isAr ? 'المهام' : 'Missions', Shield],
            ['PASS', isAr ? 'جوائز الموسم' : 'Season Pass', Trophy],
          ] as Array<[SeasonHubTab, string, typeof Disc3]>).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-cyan-400 text-[#040c30]'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto pitch-scroll p-5">
          {tab === 'SPIN' && (
            <div className="flex flex-col items-center gap-5 py-2">
              <div className="relative flex items-center justify-center">
                {/* Top Pointer */}
                <div
                  className="absolute -top-3 z-20 w-0 h-0 border-l-[12px] border-r-[12px] border-t-[20px] border-l-transparent border-r-transparent border-t-amber-300 drop-shadow-md"
                />
                {/* Spinning Wheel */}
                <div
                  className="relative w-64 h-64 sm:w-72 sm:h-72 rounded-full border-4 border-white/80 shadow-2xl overflow-hidden"
                  style={{
                    background: conicGradient,
                    transform: `rotate(${rotation}deg)`,
                    transition: spinning ? 'transform 3.3s cubic-bezier(0.16, 1, 0.3, 1)' : 'none',
                  }}
                >
                  {SPIN_SLICES.map((slice, idx) => {
                    const angle = idx * (360 / SPIN_SLICES.length) + 360 / (SPIN_SLICES.length * 2);
                    return (
                      <div
                        key={slice.id}
                        className="absolute inset-0 flex items-start justify-center pt-5 pointer-events-none"
                        style={{ transform: `rotate(${angle}deg)` }}
                      >
                        <span className="text-[10px] sm:text-[11px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] max-w-[66px] text-center leading-tight">
                          {isAr ? slice.labelAr : slice.labelEn}
                        </span>
                      </div>
                    );
                  })}
                  {/* Center Cap */}
                  <div className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-[#060f2d] border-2 border-amber-300 flex items-center justify-center shadow-lg">
                    <Sparkles className="w-6 h-6 text-amber-300" />
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={spinning || (!freeSpinReady && save.coins < PAID_SPIN_COST)}
                onClick={handleSpin}
                className="flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#051034] font-black text-sm shadow-lg transition-transform active:scale-95 cursor-pointer disabled:cursor-not-allowed"
              >
                {freeSpinReady ? (
                  <>
                    <Gift className="w-4 h-4" />
                    <span>{spinning ? (isAr ? 'جاري التدوير...' : 'Spinning...') : isAr ? 'تدوير مجاني اليوم!' : 'Free Daily Spin!'}</span>
                  </>
                ) : (
                  <>
                    <Coins className="w-4 h-4" />
                    <span>
                      {spinning
                        ? isAr
                          ? 'جاري التدوير...'
                          : 'Spinning...'
                        : isAr
                        ? `تدوير جديد (${PAID_SPIN_COST})`
                        : `Spin Again (${PAID_SPIN_COST})`}
                    </span>
                  </>
                )}
              </button>

              {rewardBanner && (
                <div className="px-4 py-2 rounded-xl border border-emerald-300/60 bg-emerald-500/20 text-sm font-extrabold text-emerald-200 text-center">
                  {rewardBanner}
                </div>
              )}

              {wonCard && (
                <div className="anim-card-reveal">
                  <PlayerCard
                    player={wonCard}
                    isAr={isAr}
                    kitColor={HOME_KIT.primary}
                    accentColor={HOME_KIT.accent}
                    size="sm"
                  />
                </div>
              )}
            </div>
          )}

          {tab === 'MISSIONS' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MISSIONS.map((m) => {
                const cur = Math.min(m.goal, m.progress(save));
                const done = cur >= m.goal;
                const claimed = claimedMissions.has(m.id);
                const pct = Math.round((cur / m.goal) * 100);
                return (
                  <div
                    key={m.id}
                    className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                      claimed
                        ? 'bg-slate-900/50 border-white/10 opacity-75'
                        : done
                        ? 'bg-[#10265e] border-emerald-300/60'
                        : 'bg-[#0b1944] border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-bold text-white leading-snug">
                          {isAr ? m.titleAr : m.titleEn}
                        </span>
                        <span className="text-xs font-black text-cyan-300 tabular-nums shrink-0">
                          {cur}/{m.goal}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-900 rounded-full mt-2 overflow-hidden">
                        <div
                          className="h-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: done ? '#34d399' : '#22d3ee',
                          }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-amber-300 tabular-nums">
                        +{m.rewardCoins.toLocaleString()} {isAr ? 'كوينز' : 'Coins'} · +{m.rewardGp.toLocaleString()} GP
                      </span>
                      {claimed ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300">
                          <Check className="w-3.5 h-3.5" />
                          <span>{isAr ? 'تم' : 'Claimed'}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!done}
                          onClick={() => handleClaimMission(m)}
                          className="px-3 py-1 rounded-lg text-[11px] font-black bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#040c30] cursor-pointer disabled:cursor-not-allowed"
                        >
                          {isAr ? 'استلم' : 'Claim'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'PASS' && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#0b1944] border border-cyan-300/25">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/50 flex items-center justify-center text-amber-300">
                    <Flame className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-white">
                      {isAr ? 'تقدم موسم الأبطال 2027' : 'Champions Season 2027 Track'}
                    </div>
                    <div className="text-xs text-cyan-200/80 tabular-nums">
                      {seasonXp.toLocaleString()} / {PASS_TIERS[PASS_TIERS.length - 1].xp.toLocaleString()} XP
                    </div>
                  </div>
                </div>
                <div className="text-xs font-bold text-slate-300">
                  {isAr ? 'العب المباريات وافتح الباكات لكسب XP' : 'Play matches & open packs to earn XP'}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {PASS_TIERS.map((t) => {
                  const unlocked = seasonXp >= t.xp;
                  const claimed = claimedPass.has(String(t.tier));
                  return (
                    <div
                      key={t.tier}
                      className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                        claimed
                          ? 'bg-slate-900/50 border-white/10 opacity-75'
                          : unlocked
                          ? 'bg-[#122b6e] border-amber-300/70'
                          : 'bg-[#09153a] border-white/10'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs font-bold text-cyan-200">
                          <span>{isAr ? `المستوى ${t.tier}` : `Tier ${t.tier}`}</span>
                          <span className="tabular-nums text-slate-300">{t.xp} XP</span>
                        </div>
                        <div className="text-sm font-extrabold text-amber-300 mt-2 tabular-nums">
                          +{t.coins.toLocaleString()} {isAr ? 'كوينز' : 'Coins'}
                        </div>
                        <div className="text-xs font-semibold text-sky-200 tabular-nums">
                          +{t.gp.toLocaleString()} GP
                        </div>
                      </div>

                      {claimed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                          <Check className="w-3.5 h-3.5" />
                          <span>{isAr ? 'تم الاستلام' : 'Claimed'}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!unlocked}
                          onClick={() => handleClaimPassTier(t)}
                          className="w-full py-1.5 rounded-lg text-xs font-black bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-[#051034] cursor-pointer disabled:cursor-not-allowed"
                        >
                          {unlocked ? (isAr ? 'استلم الجائزة' : 'Claim Reward') : isAr ? 'مغلق' : 'Locked'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
