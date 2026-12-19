import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  FastForward,
  Flame,
  PackageOpen,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { COACH_CATALOG, COACH_PACK_CATALOG, type CoachProfile } from '../data/coaches';
import { MEGA_CATALOG_SIZE, queryMegaCatalog } from '../data/megaCatalog';
import {
  HOME_KIT,
  PACK_CATALOG,
  PLAYER_DATABASE,
  getPlayerGpCost,
} from '../data/players';
import { useLiveConfig } from '../services/liveConfigClient';
import type {
  CoachPackDefinition,
  PackDefinition,
  PlayerProfile,
  Position,
  Rarity,
  SaveData,
} from '../types/game';
import {
  PACK_PITY_THRESHOLD,
  buyCoachWithGp,
  buyPlayerWithGp,
  getPackPityProgress,
  openCoachPackAtomic,
  openPackAtomic,
} from '../utils/storage';
import { PackWalkoutStage3D, type WalkoutSubject } from './PackWalkoutStage3D';
import { PlayerCard } from './PlayerCard';

interface PacksScreenProps {
  save: SaveData;
  onSaveChange: (next: SaveData) => void;
  onBack: () => void;
}

type ArenaTab = 'PLAYER_PACKS' | 'COACH_PACKS' | 'GP_PLAYERS' | 'GP_COACHES';
type RevealStage = 'TUNNEL' | 'TEASER' | 'REVEAL' | 'SUMMARY';

interface PulledEntry {
  kind: 'PLAYER' | 'COACH';
  player?: PlayerProfile;
  coach?: CoachProfile;
  isDuplicate: boolean;
  refundCoins: number;
  refundGp: number;
}

interface RarityTheme {
  primary: string;
  secondary: string;
  glow: string;
  labelEn: string;
  labelAr: string;
  badgeClass: string;
}

const RARITY_ORDER: Record<Rarity, number> = {
  STANDARD: 0,
  ELITE: 1,
  EPIC: 2,
  LEGEND: 3,
};

const RARITY_THEMES: Record<Rarity, RarityTheme> = {
  LEGEND: {
    primary: '#facc15',
    secondary: '#f59e0b',
    glow: 'rgba(250, 204, 21, 0.55)',
    labelEn: 'LEGEND WALKOUT',
    labelAr: 'ظهور أسطوري!',
    badgeClass: 'border-amber-300/80 text-amber-200 bg-amber-950/75',
  },
  EPIC: {
    primary: '#10b981',
    secondary: '#22d3ee',
    glow: 'rgba(16, 185, 129, 0.52)',
    labelEn: 'EPIC WALKOUT',
    labelAr: 'نجم إيبك!',
    badgeClass: 'border-emerald-300/80 text-emerald-200 bg-emerald-950/75',
  },
  ELITE: {
    primary: '#38bdf8',
    secondary: '#6366f1',
    glow: 'rgba(56, 189, 248, 0.45)',
    labelEn: 'ELITE SIGNING',
    labelAr: 'لاعب نخبة!',
    badgeClass: 'border-sky-300/80 text-sky-200 bg-sky-950/75',
  },
  STANDARD: {
    primary: '#94a3b8',
    secondary: '#cbd5e1',
    glow: 'rgba(148, 163, 184, 0.35)',
    labelEn: 'NEW SIGNING',
    labelAr: 'توقيع جديد',
    badgeClass: 'border-slate-300/60 text-slate-200 bg-slate-900/75',
  },
};

function createAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    return new AudioCtx();
  } catch {
    return null;
  }
}

function playTunnelSuspense(ctx: AudioContext | null, rarity: Rarity): void {
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = rarity === 'LEGEND' ? 'sawtooth' : 'triangle';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(120, now);
    filter.frequency.exponentialRampToValueAtTime(rarity === 'LEGEND' ? 880 : 520, now + 2.1);

    osc.frequency.setValueAtTime(52, now);
    osc.frequency.exponentialRampToValueAtTime(
      rarity === 'LEGEND' ? 110 : rarity === 'EPIC' ? 98 : 82,
      now + 2.2,
    );

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.6);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.25);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 2.3);
  } catch {
    // ignore
  }
}

function playTeaserBeat(ctx: AudioContext | null, step: number): void {
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const freqs = [220, 293.66, 392];
    osc.frequency.setValueAtTime(freqs[step] ?? 293.66, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.48);
  } catch {
    // ignore
  }
}

function playRevealFanfare(ctx: AudioContext | null, rarity: Rarity): void {
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    if (ctx.state === 'suspended') void ctx.resume();
    const chords: Record<Rarity, number[]> = {
      LEGEND: [261.63, 329.63, 392.0, 523.25, 659.25],
      EPIC: [246.94, 311.13, 392.0, 493.88],
      ELITE: [220.0, 277.18, 329.63, 440.0],
      STANDARD: [196.0, 246.94, 293.66],
    };
    const notes = chords[rarity];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = rarity === 'LEGEND' || rarity === 'EPIC' ? 'triangle' : 'sine';
      const start = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(rarity === 'LEGEND' ? 0.12 : 0.085, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 1.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.4);
    });
  } catch {
    // ignore
  }
}

function playSaveImpactSound(ctx: AudioContext | null): void {
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  } catch {
    // ignore
  }
}

export function PacksScreen({ save, onSaveChange, onBack }: PacksScreenProps) {
  const isAr = save.settings.language === 'ar';
  const [tab, setTab] = useState<ArenaTab>('PLAYER_PACKS');
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(false);
  const [revealList, setRevealList] = useState<PulledEntry[] | null>(null);
  const [revealIndex, setRevealIndex] = useState(0);
  const [stage, setStage] = useState<RevealStage>('TUNNEL');
  const [teaserStep, setTeaserStep] = useState(0);
  const [actionLabel, setActionLabel] = useState('');
  const [errorText, setErrorText] = useState('');
  const [noticeText, setNoticeText] = useState('');

  // GP market filters (across 50,500+ players!)
  const [searchQuery, setSearchQuery] = useState('');
  const [posFilter, setPosFilter] = useState<'ALL' | 'GK' | 'DEF' | 'MID' | 'FWD'>('ALL');
  const [rarityFilter, setRarityFilter] = useState<'ALL' | Rarity>('ALL');
  const [marketPage, setMarketPage] = useState(1);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const timersRef = useRef<number[]>([]);

  const { config: liveConfig } = useLiveConfig();
  const discountPct = liveConfig.settings.bonusPackDiscountPct ?? 0;

  const applyDiscount = (val: number) =>
    discountPct > 0 ? Math.max(10, Math.round((val * (100 - discountPct)) / 100)) : val;

  const customPackIds = useMemo(
    () => new Set(liveConfig.customPacks.map((p) => p.id)),
    [liveConfig.customPacks],
  );

  const playerPacks = useMemo<PackDefinition[]>(() => {
    const custom: PackDefinition[] = liveConfig.customPacks
      .filter((p) => p.kind === 'PLAYER')
      .map((p) => ({
        id: p.id,
        name: p.name,
        nameAr: p.nameAr,
        description: p.description,
        descriptionAr: p.descriptionAr,
        cost: p.cost,
        gpCost: p.gpCost,
        cardCount: p.cardCount,
        odds: p.odds,
        accent: p.accent,
      }));
    const merged = [...custom, ...PACK_CATALOG];
    if (discountPct <= 0) return merged;
    return merged.map((pk) => ({
      ...pk,
      cost: pk.cost > 0 ? applyDiscount(pk.cost) : 0,
      gpCost: typeof pk.gpCost === 'number' && pk.gpCost > 0 ? applyDiscount(pk.gpCost) : pk.gpCost,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveConfig.customPacks, discountPct]);

  const coachPacks = useMemo<CoachPackDefinition[]>(() => {
    const custom: CoachPackDefinition[] = liveConfig.customPacks
      .filter((p) => p.kind === 'COACH')
      .map((p) => ({
        id: p.id,
        name: p.name,
        nameAr: p.nameAr,
        description: p.description,
        descriptionAr: p.descriptionAr,
        cost: p.cost,
        gpCost: p.gpCost,
        cardCount: p.cardCount,
        odds: p.odds,
        accent: p.accent,
      }));
    const merged = [...custom, ...COACH_PACK_CATALOG];
    if (discountPct <= 0) return merged;
    return merged.map((pk) => ({
      ...pk,
      cost: pk.cost > 0 ? applyDiscount(pk.cost) : 0,
      gpCost: typeof pk.gpCost === 'number' && pk.gpCost > 0 ? applyDiscount(pk.gpCost) : pk.gpCost,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveConfig.customPacks, discountPct]);

  const ownedCoachIds = useMemo(
    () => save.ownedCoachIds ?? ['coach_counter'],
    [save.ownedCoachIds],
  );

  const pityStreak = useMemo(() => getPackPityProgress(save), [save]);
  const pityReady = pityStreak >= PACK_PITY_THRESHOLD - 1;
  const pityPct = Math.round(
    ((pityReady ? PACK_PITY_THRESHOLD : pityStreak) / PACK_PITY_THRESHOLD) * 100,
  );

  const clearAllTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearAllTimers();
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const ensureAudio = () => {
    if (!audioCtxRef.current) audioCtxRef.current = createAudioContext();
  };

  const currentEntry = revealList && stage !== 'SUMMARY' ? revealList[revealIndex] : null;
  const currentRarity: Rarity =
    currentEntry?.kind === 'PLAYER'
      ? currentEntry.player?.rarity ?? 'STANDARD'
      : currentEntry?.coach?.rarity ?? 'STANDARD';
  const theme = RARITY_THEMES[currentRarity];

  const walkoutSubject: WalkoutSubject | null = useMemo(() => {
    if (!currentEntry) return null;
    if (currentEntry.kind === 'PLAYER' && currentEntry.player) {
      return { kind: 'PLAYER', player: currentEntry.player, rarity: currentEntry.player.rarity };
    }
    if (currentEntry.kind === 'COACH' && currentEntry.coach) {
      return { kind: 'COACH', coach: currentEntry.coach, rarity: currentEntry.coach.rarity };
    }
    return null;
  }, [currentEntry]);

  // Slower, dramatic stadium walkout choreography (TUNNEL 2.4s -> TEASER 2.7s -> live 3D REVEAL)
  useEffect(() => {
    if (!revealList || stage === 'SUMMARY' || stage === 'REVEAL') return;
    clearAllTimers();

    const entry = revealList[revealIndex];
    if (!entry) return;
    const rarity: Rarity =
      entry.kind === 'PLAYER'
        ? entry.player?.rarity ?? 'STANDARD'
        : entry.coach?.rarity ?? 'STANDARD';
    const ctx = muted ? null : audioCtxRef.current;

    if (stage === 'TUNNEL') {
      playTunnelSuspense(ctx, rarity);
      const t = window.setTimeout(() => {
        setTeaserStep(0);
        setStage('TEASER');
      }, 2400);
      timersRef.current.push(t);
    } else if (stage === 'TEASER') {
      playTeaserBeat(ctx, 0);
      const t1 = window.setTimeout(() => {
        setTeaserStep(1);
        playTeaserBeat(ctx, 1);
      }, 900);
      const t2 = window.setTimeout(() => {
        setTeaserStep(2);
        playTeaserBeat(ctx, 2);
      }, 1800);
      const t3 = window.setTimeout(() => {
        setStage('REVEAL');
        playRevealFanfare(ctx, rarity);
      }, 2700);
      timersRef.current.push(t1, t2, t3);
    }

    return () => clearAllTimers();
  }, [revealList, revealIndex, stage, muted]);

  const startWalkout = (entries: PulledEntry[]) => {
    ensureAudio();
    const ordered = [...entries].sort((a, b) => {
      const ra = a.kind === 'PLAYER' ? a.player?.rarity ?? 'STANDARD' : a.coach?.rarity ?? 'STANDARD';
      const rb = b.kind === 'PLAYER' ? b.player?.rarity ?? 'STANDARD' : b.coach?.rarity ?? 'STANDARD';
      return RARITY_ORDER[ra] - RARITY_ORDER[rb];
    });
    setActionLabel('');
    setRevealList(ordered);
    setRevealIndex(0);
    setTeaserStep(0);
    setStage('TUNNEL');
  };

  const handleOpenPlayerPack = (pack: PackDefinition) => {
    if (busy) return;
    setErrorText('');
    setNoticeText('');
    setBusy(true);
    const res = openPackAtomic(save, pack);
    if (!res.ok) {
      setErrorText(
        res.reason === 'INSUFFICIENT_GP'
          ? isAr
            ? 'رصيد الـ GP غير كافٍ لفتح هذا الباك.'
            : 'Not enough GP for this pack.'
          : isAr
          ? 'رصيد الكوينز غير كافٍ لشراء هذا الباك.'
          : 'Not enough coins for this pack.',
      );
      setBusy(false);
      return;
    }

    onSaveChange(res.nextSave);
    startWalkout(
      res.pulled.map((p) => ({
        kind: 'PLAYER',
        player: p.player,
        isDuplicate: p.isDuplicate,
        refundCoins: p.refund,
        refundGp: 0,
      })),
    );
    setBusy(false);
  };

  const handleOpenCoachPack = (pack: CoachPackDefinition) => {
    if (busy) return;
    setErrorText('');
    setNoticeText('');
    setBusy(true);
    const res = openCoachPackAtomic(save, pack);
    if (!res.ok) {
      setErrorText(
        res.reason === 'INSUFFICIENT_GP'
          ? isAr
            ? 'رصيد الـ GP غير كافٍ لفتح باك المدربين.'
            : 'Not enough GP for this manager pack.'
          : isAr
          ? 'رصيد الكوينز غير كافٍ لفتح باك المدربين.'
          : 'Not enough coins for this manager pack.',
      );
      setBusy(false);
      return;
    }

    onSaveChange(res.nextSave);
    startWalkout(
      res.pulled.map((p) => ({
        kind: 'COACH',
        coach: p.coach,
        isDuplicate: p.isDuplicate,
        refundCoins: 0,
        refundGp: p.refundGp,
      })),
    );
    setBusy(false);
  };

  const handleBuyPlayerGp = (player: PlayerProfile) => {
    setErrorText('');
    setNoticeText('');
    const gpCost = getPlayerGpCost(player);
    const res = buyPlayerWithGp(save, player.id, gpCost);
    if (!res.ok) {
      setErrorText(
        res.reason === 'ALREADY_OWNED'
          ? isAr
            ? 'هذا اللاعب موجود في ناديك بالفعل.'
            : 'Already in your club.'
          : isAr
          ? 'رصيد الـ GP غير كافٍ للتعاقد مع هذا اللاعب.'
          : 'Not enough GP to sign this player.',
      );
      return;
    }
    onSaveChange(res.nextSave);
    startWalkout([
      { kind: 'PLAYER', player, isDuplicate: false, refundCoins: 0, refundGp: 0 },
    ]);
  };

  const handleBuyCoachGp = (coach: CoachProfile) => {
    setErrorText('');
    setNoticeText('');
    const res = buyCoachWithGp(save, coach.id, coach.gpCost);
    if (!res.ok) {
      setErrorText(
        res.reason === 'ALREADY_OWNED'
          ? isAr
            ? 'هذا المدرب متاح لديك بالفعل.'
            : 'Manager already owned.'
          : isAr
          ? 'رصيد الـ GP غير كافٍ للتعاقد مع هذا المدرب.'
          : 'Not enough GP to sign this manager.',
      );
      return;
    }
    onSaveChange(res.nextSave);
    startWalkout([
      { kind: 'COACH', coach, isDuplicate: false, refundCoins: 0, refundGp: 0 },
    ]);
  };

  const handleEquipCoach = (coach: CoachProfile) => {
    onSaveChange({ ...save, settings: { ...save.settings, coachId: coach.id } });
    setNoticeText(
      isAr ? `تم تعيين ${coach.nameAr} مدرباً للفريق!` : `${coach.name} is now active manager!`,
    );
  };

  const handleNextCard = () => {
    if (!revealList) return;
    clearAllTimers();
    if (revealIndex < revealList.length - 1) {
      setRevealIndex((i) => i + 1);
      setTeaserStep(0);
      setActionLabel('');
      setStage('TUNNEL');
    } else {
      setStage('SUMMARY');
    }
  };

  const handleSkipToReveal = () => {
    if (!revealList || !currentEntry) return;
    clearAllTimers();
    setStage('REVEAL');
    if (!muted) playRevealFanfare(audioCtxRef.current, currentRarity);
  };

  const handleSkipToSummary = () => {
    clearAllTimers();
    setStage('SUMMARY');
  };

  const closeReveal = () => {
    clearAllTimers();
    setRevealList(null);
    setRevealIndex(0);
    setStage('TUNNEL');
    setTeaserStep(0);
    setActionLabel('');
  };

  const totalRefundCoins = useMemo(
    () => (revealList ? revealList.reduce((acc, item) => acc + item.refundCoins, 0) : 0),
    [revealList],
  );
  const totalRefundGp = useMemo(
    () => (revealList ? revealList.reduce((acc, item) => acc + item.refundGp, 0) : 0),
    [revealList],
  );

  const teaserLabel = useMemo(() => {
    if (!currentEntry) return { title: '', value: '' };
    if (currentEntry.kind === 'COACH' && currentEntry.coach) {
      if (teaserStep === 0) return { title: isAr ? 'التكتيك' : 'TACTIC', value: isAr ? currentEntry.coach.tacticLabelAr : currentEntry.coach.tacticLabel };
      if (teaserStep === 1) return { title: isAr ? 'التقييم' : 'RATING', value: String(currentEntry.coach.ovr) };
      return { title: isAr ? 'الجنسية' : 'NATION', value: isAr ? currentEntry.coach.nationalityAr : currentEntry.coach.nationalityEn };
    }
    const pl = currentEntry.player;
    if (!pl) return { title: '', value: '' };
    if (teaserStep === 0) return { title: isAr ? 'المركز' : 'POSITION', value: pl.position };
    if (teaserStep === 1) return { title: isAr ? 'التقييم' : 'OVERALL', value: String(pl.ovr) };
    return { title: isAr ? 'النادي' : 'CLUB', value: pl.club };
  }, [currentEntry, teaserStep, isAr]);

  const matchesPosGroup = (pos: Position): boolean => {
    if (posFilter === 'ALL') return true;
    if (posFilter === 'GK') return pos === 'GK';
    if (posFilter === 'DEF') return pos === 'CB' || pos === 'LB' || pos === 'RB';
    if (posFilter === 'MID') return pos === 'CDM' || pos === 'CM' || pos === 'CAM';
    return pos === 'LW' || pos === 'RW' || pos === 'ST';
  };

  const megaResult = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const res = queryMegaCatalog({
      search: q,
      posGroup: posFilter,
      rarity: rarityFilter,
      page: marketPage,
      pageSize: 24,
    });
    if (marketPage === 1) {
      const curated = PLAYER_DATABASE.filter((p) => {
        if (!matchesPosGroup(p.position)) return false;
        if (rarityFilter !== 'ALL' && p.rarity !== rarityFilter) return false;
        if (q && !p.name.toLowerCase().includes(q) && !p.nameAr.includes(q) && !p.club.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      }).sort((a, b) => b.ovr - a.ovr);
      const merged = [...curated.slice(0, 12), ...res.items].slice(0, 24);
      return { ...res, items: merged, totalMatched: Math.max(res.totalMatched, res.totalMatched + curated.length) };
    }
    return res;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, posFilter, rarityFilter, marketPage]);

  const marketPlayers = megaResult.items;
  const totalMarketPages = Math.max(1, Math.ceil(megaResult.totalMatched / 24));

  const tabs: Array<{ id: ArenaTab; label: string }> = [
    { id: 'PLAYER_PACKS', label: isAr ? 'باكات اللاعبين' : 'Player Packs' },
    { id: 'COACH_PACKS', label: isAr ? 'باكات المدربين' : 'Coach Packs' },
    {
      id: 'GP_PLAYERS',
      label: isAr
        ? `سوق +${MEGA_CATALOG_SIZE.toLocaleString()} لاعب`
        : `${MEGA_CATALOG_SIZE.toLocaleString()}+ Market`,
    },
    { id: 'GP_COACHES', label: isAr ? 'مدربون بالـ GP' : 'GP Coaches' },
  ];

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#060b14] text-slate-100">
      {/* Broadcast Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-cyan-300/15 bg-[#091224]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border border-white/15 rounded-lg hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isAr ? 'الرئيسية' : 'Back'}</span>
          </button>
          <div>
            <h2 className="text-base sm:text-xl font-extrabold leading-tight">
              {isAr ? 'مركز الباكات وسوق الانتقالات' : 'Packs & Transfer Market'}
            </h2>
            <p className="text-[11px] text-cyan-200/70">
              {isAr
                ? 'تفتيح ثلاثي الأبعاد داخل الملعب · تنطيط ومهارات · تصديات الحراس · مدربين بالـ GP'
                : '3D stadium walkouts · Juggling & skills · GK saves · GP market'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0d1a34] border border-white/10 text-xs font-bold text-slate-200 tabular-nums">
            <Users className="w-3.5 h-3.5 text-cyan-300" />
            <span>{save.ownedPlayerIds.length}</span>
            <span className="text-white/25">·</span>
            <Shield className="w-3.5 h-3.5 text-emerald-300" />
            <span>{ownedCoachIds.length}/{COACH_CATALOG.length}</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-300/35 text-xs sm:text-sm font-extrabold text-amber-300 tabular-nums">
            <Coins className="w-4 h-4" />
            <span>{save.coins.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 border border-sky-300/35 text-xs sm:text-sm font-extrabold text-sky-200 tabular-nums">
            <span>{save.gp.toLocaleString()}</span>
            <span className="text-[10px] opacity-80">GP</span>
          </div>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            title={muted ? (isAr ? 'تشغيل الصوت' : 'Unmute') : isAr ? 'كتم الصوت' : 'Mute'}
            className="p-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
          </button>
        </div>
      </header>

      {/* Clean Segmented Tabs */}
      <div className="px-4 sm:px-6 py-2.5 bg-[#071020] border-b border-white/10 flex items-center gap-2 overflow-x-auto no-scrollbar">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setErrorText('');
              setNoticeText('');
            }}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
              tab === t.id
                ? 'bg-cyan-400 text-[#040c24]'
                : 'bg-[#0e1a33] text-slate-200 hover:bg-[#16274d] border border-white/10'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto pitch-scroll max-w-6xl w-full mx-auto">
        {errorText && (
          <div className="mb-5 p-3 rounded-xl bg-red-950/80 border border-red-400/50 text-sm font-semibold text-red-200">
            {errorText}
          </div>
        )}
        {noticeText && (
          <div className="mb-5 p-3 rounded-xl bg-emerald-950/80 border border-emerald-400/50 text-sm font-semibold text-emerald-200">
            {noticeText}
          </div>
        )}

        {/* TAB 1: PLAYER PACKS */}
        {tab === 'PLAYER_PACKS' && (
          <>
            <section
              className={`mb-6 p-4 sm:p-5 rounded-2xl border transition-colors ${
                pityReady
                  ? 'bg-gradient-to-r from-amber-950/60 via-[#101c34] to-emerald-950/60 border-amber-300/60'
                  : 'bg-[#0b152a] border-cyan-300/20'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
                      pityReady
                        ? 'bg-amber-400/20 border-amber-300/70 text-amber-300'
                        : 'bg-cyan-400/15 border-cyan-300/40 text-cyan-300'
                    }`}
                  >
                    {pityReady ? <Flame className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-white">
                      {pityReady
                        ? isAr
                          ? 'الباك القادم يضمن لك نجم EPIC أو LEGEND!'
                          : 'NEXT PACK GUARANTEES AN EPIC OR LEGEND!'
                        : isAr
                        ? 'عداد الضمان الذهبي'
                        : 'Guaranteed Spotlight Meter'}
                    </div>
                    <div className="text-[11px] text-slate-300">
                      {isAr
                        ? `يتبقى ${Math.max(0, PACK_PITY_THRESHOLD - pityStreak)} باكات على الضمان الأكيد`
                        : `${Math.max(0, PACK_PITY_THRESHOLD - pityStreak)} packs to guaranteed EPIC/LEGEND`}
                    </div>
                  </div>
                </div>
                <div className="text-xs font-extrabold tabular-nums px-3 py-1 rounded-full border border-white/15 bg-black/30 text-amber-300">
                  {pityReady ? `${PACK_PITY_THRESHOLD}/${PACK_PITY_THRESHOLD}` : `${pityStreak}/${PACK_PITY_THRESHOLD}`}
                </div>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-900/90 border border-white/10 overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ${
                    pityReady
                      ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400'
                      : 'bg-gradient-to-r from-cyan-400 to-emerald-400'
                  }`}
                  style={{ width: `${Math.max(8, pityPct)}%` }}
                />
              </div>
            </section>

            {discountPct > 0 && (
              <div className="mb-4 px-4 py-2 rounded-xl bg-fuchsia-500/15 border border-fuchsia-400/40 text-xs font-extrabold text-fuchsia-200 text-center">
                {isAr
                  ? `🔥 عرض خاص من الإدارة: خصم ${discountPct}% على جميع الباكات الآن!`
                  : `🔥 Live Event Deal: ${discountPct}% OFF all packs right now!`}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
              {playerPacks.map((pack) => {
                const isGp = typeof pack.gpCost === 'number' && pack.gpCost > 0;
                const price = isGp ? pack.gpCost ?? 0 : pack.cost;
                const canAfford = isGp ? save.gp >= price : save.coins >= price;
                const isLiveCustom = customPackIds.has(pack.id);
                return (
                  <div
                    key={pack.id}
                    className="relative overflow-hidden flex flex-col justify-between p-6 rounded-2xl bg-[#0d182d] border border-white/12 hover:border-white/30 transition-all shadow-xl"
                  >
                    <div
                      className="absolute inset-x-0 top-0 h-1.5"
                      style={{ background: `linear-gradient(90deg, ${pack.accent}, transparent 90%)` }}
                    />
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div
                          className="w-12 h-12 rounded-xl flex items-center justify-center border border-white/15"
                          style={{ backgroundColor: `${pack.accent}22` }}
                        >
                          <PackageOpen className="w-6 h-6" style={{ color: pack.accent }} />
                        </div>
                        <div className="flex items-center gap-1.5">
                          {isLiveCustom && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-400 text-[#030a24] text-[10px] font-black">
                              {isAr ? 'جديد' : 'LIVE'}
                            </span>
                          )}
                          <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold text-slate-200 tabular-nums">
                            {pack.cardCount} {isAr ? 'بطاقات' : 'Cards'}
                          </span>
                        </div>
                      </div>

                      <h3 className="text-lg font-extrabold text-white mb-1">{isAr ? pack.nameAr : pack.name}</h3>
                      <p className="text-xs text-slate-300 mb-5 leading-relaxed">
                        {isAr ? pack.descriptionAr : pack.description}
                      </p>

                      <div className="grid grid-cols-2 gap-2 text-[11px] font-bold mb-6 pt-3 border-t border-white/10 tabular-nums">
                        <div className="px-2 py-1 rounded bg-amber-500/10 text-amber-300 border border-amber-400/20">
                          LEGEND {pack.odds.LEGEND}%
                        </div>
                        <div className="px-2 py-1 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-400/20">
                          EPIC {pack.odds.EPIC}%
                        </div>
                        <div className="px-2 py-1 rounded bg-sky-500/10 text-sky-300 border border-sky-400/20">
                          ELITE {pack.odds.ELITE}%
                        </div>
                        <div className="px-2 py-1 rounded bg-white/5 text-slate-300 border border-white/10">
                          STD {pack.odds.STANDARD}%
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford || busy}
                      onClick={() => handleOpenPlayerPack(pack)}
                      className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-extrabold text-sm text-slate-950 transition-transform active:scale-95 cursor-pointer disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed shadow-lg"
                      style={canAfford ? { backgroundColor: pack.accent } : undefined}
                    >
                      {!isGp && <Coins className="w-4 h-4" />}
                      <span className="tabular-nums">
                        {price.toLocaleString()} {isGp ? 'GP' : ''}
                      </span>
                      <span>·</span>
                      <span>{isAr ? 'افتح في الملعب' : 'Open Walkout'}</span>
                    </button>
                  </div>
                );
              })}
            </div>

            <section className="p-5 rounded-2xl bg-[#0b1322] border border-white/10">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-200">
                  {isAr ? 'سجل الباكات المفتوحة مؤخراً' : 'Recent Pack History'}
                </h3>
                <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                  {save.packHistory.length} {isAr ? 'باك' : 'opened'}
                </span>
              </div>
              {save.packHistory.length === 0 ? (
                <div className="text-xs text-slate-400">
                  {isAr ? 'لم تفتح أي باك بعد.' : 'No packs opened yet.'}
                </div>
              ) : (
                <div className="divide-y divide-white/10 text-xs">
                  {save.packHistory.slice(0, 6).map((rec) => (
                    <div key={rec.id} className="flex items-center justify-between py-2 tabular-nums">
                      <span className="font-semibold text-white">{rec.packNameAr}</span>
                      <span className="text-slate-400">
                        {rec.cost > 0 ? `-${rec.cost.toLocaleString()} ${isAr ? 'كوينز' : 'coins'}` : 'GP Pack'}
                        {rec.refundCoins > 0 ? ` · +${rec.refundCoins.toLocaleString()}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {/* TAB 2: COACH PACKS */}
        {tab === 'COACH_PACKS' && (
          <div className="flex flex-col gap-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {coachPacks.map((pack) => {
                const isGp = typeof pack.gpCost === 'number' && pack.gpCost > 0;
                const price = isGp ? pack.gpCost ?? 0 : pack.cost;
                const canAfford = isGp ? save.gp >= price : save.coins >= price;
                const isLiveCustom = customPackIds.has(pack.id);
                return (
                  <div
                    key={pack.id}
                    className="relative overflow-hidden flex flex-col justify-between p-6 rounded-2xl bg-[#0d182d] border border-white/12 hover:border-white/30 transition-all shadow-xl"
                  >
                    <div
                      className="absolute inset-x-0 top-0 h-1.5"
                      style={{ background: `linear-gradient(90deg, ${pack.accent}, transparent 90%)` }}
                    />
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div
                          className="w-12 h-12 rounded-xl flex items-center justify-center border border-white/15"
                          style={{ backgroundColor: `${pack.accent}22` }}
                        >
                          <Shield className="w-6 h-6" style={{ color: pack.accent }} />
                        </div>
                        <div className="flex items-center gap-1.5">
                          {isLiveCustom && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-400 text-[#030a24] text-[10px] font-black">
                              {isAr ? 'جديد' : 'LIVE'}
                            </span>
                          )}
                          <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold text-slate-200 tabular-nums">
                            {pack.cardCount} {isAr ? 'مدرب' : 'Manager'}
                          </span>
                        </div>
                      </div>
                      <h3 className="text-lg font-extrabold text-white mb-1">
                        {isAr ? pack.nameAr : pack.name}
                      </h3>
                      <p className="text-xs text-slate-300 mb-5 leading-relaxed">
                        {isAr ? pack.descriptionAr : pack.description}
                      </p>
                      <div className="grid grid-cols-2 gap-2 text-[11px] font-bold mb-6 pt-3 border-t border-white/10 tabular-nums">
                        <div className="px-2 py-1 rounded bg-amber-500/10 text-amber-300 border border-amber-400/20">
                          LEGEND {pack.odds.LEGEND}%
                        </div>
                        <div className="px-2 py-1 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-400/20">
                          EPIC {pack.odds.EPIC}%
                        </div>
                        <div className="px-2 py-1 rounded bg-sky-500/10 text-sky-300 border border-sky-400/20">
                          ELITE {pack.odds.ELITE}%
                        </div>
                        <div className="px-2 py-1 rounded bg-white/5 text-slate-300 border border-white/10">
                          STD {pack.odds.STANDARD}%
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford || busy}
                      onClick={() => handleOpenCoachPack(pack)}
                      className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-extrabold text-sm text-slate-950 transition-transform active:scale-95 cursor-pointer disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed shadow-lg"
                      style={canAfford ? { backgroundColor: pack.accent } : undefined}
                    >
                      {!isGp && <Coins className="w-4 h-4" />}
                      <span className="tabular-nums">
                        {price.toLocaleString()} {isGp ? 'GP' : ''}
                      </span>
                      <span>·</span>
                      <span>{isAr ? 'افتح باك المدرب' : 'Open Manager'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-slate-400 text-center">
              {isAr
                ? `تمتلك ${ownedCoachIds.length} من ${COACH_CATALOG.length} مدربين · المدرب المكرر يُعوّض بـ GP فوري.`
                : `You own ${ownedCoachIds.length} of ${COACH_CATALOG.length} managers · Duplicates refund GP.`}
            </p>
          </div>
        )}

        {/* TAB 3: 50,500+ GP PLAYER MARKET */}
        {tab === 'GP_PLAYERS' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0b152a] border border-white/10">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setMarketPage(1);
                  }}
                  placeholder={
                    isAr
                      ? `ابحث في +${MEGA_CATALOG_SIZE.toLocaleString()} لاعب وأسطورة...`
                      : `Search ${MEGA_CATALOG_SIZE.toLocaleString()}+ players & legends...`
                  }
                  className="w-full ps-9 pe-3 py-2 rounded-lg bg-[#060d1c] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', 'GK', 'DEF', 'MID', 'FWD'] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => {
                      setPosFilter(pos);
                      setMarketPage(1);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                      posFilter === pos
                        ? 'bg-cyan-400 text-[#040c24]'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {pos}
                  </button>
                ))}
                <span className="text-white/20 px-1">|</span>
                {(['ALL', 'LEGEND', 'EPIC', 'ELITE', 'STANDARD'] as const).map((rar) => (
                  <button
                    key={rar}
                    type="button"
                    onClick={() => {
                      setRarityFilter(rar);
                      setMarketPage(1);
                    }}
                    className={`px-2 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                      rarityFilter === rar
                        ? 'bg-amber-400 text-[#040c24]'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {rar === 'ALL' ? (isAr ? 'الكل' : 'ALL') : rar}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300 px-1 tabular-nums">
              <span>
                {isAr
                  ? `القاعدة العالمية: ${MEGA_CATALOG_SIZE.toLocaleString()}+ لاعب (منهم 160+ أسطورة) · النتائج: ${megaResult.totalMatched.toLocaleString()}`
                  : `World DB: ${MEGA_CATALOG_SIZE.toLocaleString()}+ players (160+ Legends) · Matches: ${megaResult.totalMatched.toLocaleString()}`}
              </span>
              <span>
                {isAr ? `صفحة ${marketPage} من ${totalMarketPages.toLocaleString()}` : `Page ${marketPage} / ${totalMarketPages.toLocaleString()}`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {marketPlayers.map((player) => {
                const owned = save.ownedPlayerIds.includes(player.id);
                const gpCost = getPlayerGpCost(player);
                const canAfford = save.gp >= gpCost;
                const rt = RARITY_THEMES[player.rarity];
                return (
                  <div
                    key={player.id}
                    className="flex flex-col justify-between p-4 rounded-2xl bg-[#0d182d] border border-white/10 hover:border-white/25 transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2.5">
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-extrabold ${rt.badgeClass}`}
                        >
                          {player.rarity}
                        </span>
                        <span className="text-xl font-black tabular-nums" style={{ color: rt.primary }}>
                          {player.ovr}
                        </span>
                      </div>
                      <h4 className="text-base font-extrabold text-white truncate">
                        {isAr ? player.nameAr : player.name}
                      </h4>
                      <div className="text-xs text-slate-300/80 mb-2.5">
                        {player.position} · {player.club}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-[10px] font-bold tabular-nums mb-2">
                        <div className="px-2 py-1 rounded bg-white/5 text-center">
                          <span className="text-slate-400">PAC </span>
                          <span className="text-white">{player.attrs.pac}</span>
                        </div>
                        <div className="px-2 py-1 rounded bg-white/5 text-center">
                          <span className="text-slate-400">SHO </span>
                          <span className="text-white">{player.attrs.sho}</span>
                        </div>
                        <div className="px-2 py-1 rounded bg-white/5 text-center">
                          <span className="text-slate-400">DRI </span>
                          <span className="text-white">{player.attrs.dri}</span>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1 mb-3">
                        {player.skills.slice(0, 2).map((sk) => (
                          <span
                            key={sk}
                            className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-300/25 text-[9px] font-bold text-cyan-200"
                          >
                            {sk.replace(/_/g, ' ')}
                          </span>
                        ))}
                      </div>
                    </div>

                    {owned ? (
                      <div className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs font-extrabold text-emerald-300">
                        <Check className="w-4 h-4" />
                        <span>{isAr ? 'مملوك في ناديك' : 'Owned in Club'}</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => handleBuyPlayerGp(player)}
                        className="w-full py-2.5 px-3 rounded-xl font-extrabold text-xs bg-sky-400 hover:bg-sky-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#040c24] cursor-pointer disabled:cursor-not-allowed tabular-nums"
                      >
                        {isAr
                          ? `تعاقد مقابل ${gpCost.toLocaleString()} GP`
                          : `Sign for ${gpCost.toLocaleString()} GP`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {totalMarketPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={marketPage <= 1}
                  onClick={() => setMarketPage((p) => Math.max(1, p - 1))}
                  className="px-4 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-40 text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                >
                  {isAr ? 'السابق' : 'Prev'}
                </button>
                <span className="text-xs font-extrabold text-amber-300 tabular-nums">
                  {marketPage} / {totalMarketPages.toLocaleString()}
                </span>
                <button
                  type="button"
                  disabled={marketPage >= totalMarketPages}
                  onClick={() => setMarketPage((p) => Math.min(totalMarketPages, p + 1))}
                  className="px-4 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-40 text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                >
                  {isAr ? 'التالي' : 'Next'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: GP COACH MARKET */}
        {tab === 'GP_COACHES' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {COACH_CATALOG.map((coach) => {
              const owned = ownedCoachIds.includes(coach.id);
              const equipped = save.settings.coachId === coach.id;
              const canAfford = save.gp >= coach.gpCost;
              const rt = RARITY_THEMES[coach.rarity];
              return (
                <div
                  key={coach.id}
                  className={`flex flex-col justify-between p-5 rounded-2xl border shadow-lg ${
                    equipped
                      ? 'bg-[#10264e] border-cyan-300'
                      : 'bg-[#0d182d] border-white/12 hover:border-white/30'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <span className={`px-2 py-0.5 rounded border text-[10px] font-extrabold ${rt.badgeClass}`}>
                        {coach.rarity}
                      </span>
                      <span className="text-2xl font-black tabular-nums" style={{ color: coach.accent }}>
                        {coach.ovr}
                      </span>
                    </div>
                    <h3 className="text-lg font-extrabold text-white">
                      {isAr ? coach.nameAr : coach.name}
                    </h3>
                    <div className="text-xs font-bold mb-2" style={{ color: coach.accent }}>
                      {isAr ? coach.tacticLabelAr : coach.tacticLabel} · {isAr ? coach.clubAr : coach.club}
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed mb-4">
                      {isAr ? coach.descriptionAr : coach.descriptionEn}
                    </p>
                    <div className="grid grid-cols-3 gap-1.5 text-[10px] font-bold tabular-nums mb-5">
                      <div className="px-2 py-1 rounded bg-white/5 text-center">
                        <span className="text-slate-400">{isAr ? 'تمرير' : 'PAS'} </span>
                        <span className="text-white">+{Math.round((coach.passSpeedBonus - 1) * 100)}%</span>
                      </div>
                      <div className="px-2 py-1 rounded bg-white/5 text-center">
                        <span className="text-slate-400">{isAr ? 'ضغط' : 'PRS'} </span>
                        <span className="text-white">+{coach.pressRadiusBonus}</span>
                      </div>
                      <div className="px-2 py-1 rounded bg-white/5 text-center">
                        <span className="text-slate-400">{isAr ? 'انطلاق' : 'RUN'} </span>
                        <span className="text-white">+{Math.round(coach.forwardRunBonus)}</span>
                      </div>
                    </div>
                  </div>

                  {equipped ? (
                    <div className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-cyan-400/20 border border-cyan-300/60 text-xs font-extrabold text-cyan-200">
                      <UserCheck className="w-4 h-4" />
                      <span>{isAr ? 'المدرب النشط حالياً' : 'Active Manager'}</span>
                    </div>
                  ) : owned ? (
                    <button
                      type="button"
                      onClick={() => handleEquipCoach(coach)}
                      className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#040c24] text-xs font-extrabold cursor-pointer"
                    >
                      {isAr ? 'تعيين مدرباً للفريق' : 'Equip Manager'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => handleBuyCoachGp(coach)}
                      className="w-full py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#040c24] text-xs font-extrabold cursor-pointer disabled:cursor-not-allowed tabular-nums"
                    >
                      {isAr
                        ? `تعاقد مقابل ${coach.gpCost.toLocaleString()} GP`
                        : `Sign for ${coach.gpCost.toLocaleString()} GP`}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* FULL-SCREEN SLOW-MOTION 3D STADIUM WALKOUT OVERLAY */}
      {revealList && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-between p-4 sm:p-6 overflow-hidden"
          style={{
            background:
              stage === 'SUMMARY'
                ? 'radial-gradient(circle at 50% 25%, #11244d 0%, #050912 72%)'
                : '#040916',
          }}
        >
          {/* Live 3D Stadium Pitch Walkout Canvas (Outfield Juggling/Skills, GK 3 Diving Saves, Coach Walkout) */}
          {stage !== 'SUMMARY' && walkoutSubject && (
            <PackWalkoutStage3D
              subject={walkoutSubject}
              stage={stage}
              isAr={isAr}
              onActionLabel={setActionLabel}
              onSaveImpact={() => {
                if (!muted) playSaveImpactSound(audioCtxRef.current);
              }}
            />
          )}

          {/* Soft vignette edges leaving center 100% clear for the 3D action */}
          {stage !== 'SUMMARY' && (
            <div
              className="pointer-events-none fixed inset-0 z-[1]"
              style={{
                background:
                  'linear-gradient(180deg, rgba(3,7,18,0.62) 0%, rgba(3,7,18,0.0) 24%, rgba(3,7,18,0.0) 70%, rgba(3,7,18,0.78) 100%)',
              }}
            />
          )}

          {/* Top Controls Strip */}
          <div className="relative z-20 w-full flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {stage !== 'SUMMARY' ? (
                <div className={`px-3 py-1 rounded-full border text-xs font-extrabold ${theme.badgeClass}`}>
                  {isAr ? theme.labelAr : theme.labelEn}
                </div>
              ) : (
                <div className="flex items-center gap-2 px-3 py-1 rounded-full border border-amber-300/60 bg-amber-950/75 text-xs font-extrabold text-amber-200">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>{isAr ? 'ملخص الفتح' : 'SUMMARY'}</span>
                </div>
              )}
              {stage !== 'SUMMARY' && (
                <span className="text-xs font-bold text-white/90 tabular-nums px-2 py-0.5 rounded bg-black/45">
                  {revealIndex + 1} / {revealList.length}
                </span>
              )}
            </div>

            {stage !== 'SUMMARY' && (
              <button
                type="button"
                onClick={handleSkipToSummary}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/25 bg-black/60 hover:bg-black/80 text-xs font-bold text-slate-100 cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>{isAr ? 'عرض الكل' : 'Skip All'}</span>
              </button>
            )}
          </div>

          {/* Center / Side Stage Content */}
          <div className="relative z-20 flex-1 w-full flex flex-col items-center justify-center my-2 pointer-events-none">
            {/* STAGE 1: TUNNEL */}
            {stage === 'TUNNEL' && currentEntry && (
              <div
                onClick={handleSkipToReveal}
                className="pointer-events-auto flex flex-col items-center justify-center text-center cursor-pointer select-none px-6 py-5 rounded-2xl bg-black/45 border border-white/15"
              >
                <Sparkles className="w-12 h-12 mb-3" style={{ color: theme.primary }} />
                <div
                  className="text-2xl sm:text-4xl font-extrabold tracking-wide text-white"
                  style={{ fontFamily: 'var(--font-display)', textShadow: `0 0 24px ${theme.glow}` }}
                >
                  {isAr ? 'أضواء الملعب تتوهج...' : 'STADIUM LIGHTS IGNITING...'}
                </div>
                <div className="mt-1.5 text-xs font-bold text-slate-300">
                  {isAr ? 'اضغط لتخطي التمهيد' : 'Tap to reveal now'}
                </div>
              </div>
            )}

            {/* STAGE 2: TEASER */}
            {stage === 'TEASER' && currentEntry && (
              <div
                key={`teaser_${revealIndex}_${teaserStep}`}
                onClick={handleSkipToReveal}
                className="pointer-events-auto anim-pack-teaser flex flex-col items-center justify-center text-center cursor-pointer select-none px-8 py-6 rounded-2xl bg-black/45 border border-white/15"
              >
                <div className="text-xs sm:text-sm font-extrabold tracking-[0.26em] text-slate-300 uppercase mb-1.5">
                  {teaserLabel.title}
                </div>
                <div
                  className="text-5xl sm:text-7xl font-black"
                  style={{
                    fontFamily: 'var(--font-display)',
                    color: teaserStep === 1 ? theme.primary : '#ffffff',
                    textShadow: `0 0 36px ${theme.glow}`,
                  }}
                >
                  {teaserLabel.value}
                </div>
                <div className="flex items-center gap-2 mt-5">
                  {[0, 1, 2].map((dot) => (
                    <span
                      key={dot}
                      className="w-2.5 h-2.5 rounded-full transition-all"
                      style={{
                        backgroundColor: dot <= teaserStep ? theme.primary : 'rgba(255,255,255,0.25)',
                        transform: dot === teaserStep ? 'scale(1.3)' : 'scale(1)',
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* STAGE 3: REVEAL — Live 3D Player/GK/Coach Unobstructed in Center, Compact Info Card at Edge */}
            {stage === 'REVEAL' && currentEntry && (
              <div className="w-full h-full flex flex-col justify-between items-center">
                {/* Live 3D Action Caption */}
                {actionLabel && (
                  <div
                    className="mt-1 px-4 py-1.5 rounded-full border text-xs sm:text-sm font-extrabold text-white"
                    style={{
                      backgroundColor: 'rgba(4, 10, 26, 0.78)',
                      borderColor: `${theme.primary}88`,
                    }}
                  >
                    {actionLabel}
                  </div>
                )}

                {/* Compact Card Docked to Corner on Desktop / Above Bottom Bar on Mobile */}
                <div className="w-full flex flex-col sm:flex-row sm:items-end justify-between gap-3 mt-auto mb-1">
                  <div className="pointer-events-auto flex items-center gap-3 p-3 rounded-2xl border bg-[#050d22]/88 border-white/20 max-w-md shadow-2xl">
                    {currentEntry.kind === 'PLAYER' && currentEntry.player ? (
                      <>
                        <div className="hidden sm:block shrink-0">
                          <PlayerCard
                            player={currentEntry.player}
                            isAr={isAr}
                            kitColor={HOME_KIT.primary}
                            accentColor={HOME_KIT.accent}
                            size="sm"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-extrabold" style={{ color: theme.primary }}>
                            {currentEntry.player.position} · OVR {currentEntry.player.ovr} · {currentEntry.player.club}
                          </div>
                          <div className="text-xl sm:text-2xl font-black text-white leading-tight truncate">
                            {isAr ? currentEntry.player.nameAr : currentEntry.player.name}
                          </div>
                          <div className="mt-1.5 text-[11px] font-extrabold">
                            {currentEntry.isDuplicate ? (
                              <span className="text-amber-300">
                                {isAr
                                  ? `مكرر · استرداد +${currentEntry.refundCoins} كوينز`
                                  : `DUP · +${currentEntry.refundCoins} coins`}
                              </span>
                            ) : (
                              <span className="text-emerald-300">
                                {isAr ? 'جديد · تم ضم النجم إلى ناديك!' : 'NEW · Signed to your club!'}
                              </span>
                            )}
                          </div>
                        </div>
                      </>
                    ) : currentEntry.coach ? (
                      <div className="min-w-0">
                        <div className="text-[11px] font-extrabold" style={{ color: theme.primary }}>
                          {isAr ? 'مدرب جديد' : 'MANAGER'} · {currentEntry.coach.ovr} · {isAr ? currentEntry.coach.clubAr : currentEntry.coach.club}
                        </div>
                        <div className="text-xl sm:text-2xl font-black text-white leading-tight truncate">
                          {isAr ? currentEntry.coach.nameAr : currentEntry.coach.name}
                        </div>
                        <div className="text-xs font-bold text-slate-300 mt-0.5">
                          {isAr ? currentEntry.coach.tacticLabelAr : currentEntry.coach.tacticLabel}
                        </div>
                        <div className="mt-1 text-[11px] font-extrabold">
                          {currentEntry.isDuplicate ? (
                            <span className="text-amber-300">
                              {isAr
                                ? `مكرر · +${currentEntry.refundGp.toLocaleString()} GP`
                                : `DUP · +${currentEntry.refundGp.toLocaleString()} GP`}
                            </span>
                          ) : (
                            <span className="text-emerald-300">
                              {isAr ? 'مدرب جديد انضم إلى جهازك الفني!' : 'New manager joined your club!'}
                            </span>
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            )}

            {/* STAGE 4: SUMMARY */}
            {stage === 'SUMMARY' && (
              <div className="pointer-events-auto w-full flex flex-col items-center gap-5">
                <div className="text-center">
                  <h3
                    className="text-2xl sm:text-4xl font-extrabold text-white"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {isAr ? 'جميع التعاقدات المكتسبة' : 'ALL PULLED CARDS'}
                  </h3>
                  {(totalRefundCoins > 0 || totalRefundGp > 0) && (
                    <div className="text-xs sm:text-sm font-bold text-amber-300 mt-1 tabular-nums">
                      {totalRefundCoins > 0
                        ? isAr
                          ? `تعويض المكرر: +${totalRefundCoins.toLocaleString()} كوينز`
                          : `Refund: +${totalRefundCoins.toLocaleString()} coins`
                        : ''}
                      {totalRefundGp > 0
                        ? isAr
                          ? ` تعويض المكرر: +${totalRefundGp.toLocaleString()} GP`
                          : ` Refund: +${totalRefundGp.toLocaleString()} GP`
                        : ''}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4 max-h-[55vh] overflow-y-auto pitch-scroll px-2 py-2">
                  {[...revealList].reverse().map((item, idx) => (
                    <div key={idx} className="flex flex-col items-center gap-1.5">
                      {item.kind === 'PLAYER' && item.player ? (
                        <PlayerCard
                          player={item.player}
                          isAr={isAr}
                          kitColor={HOME_KIT.primary}
                          accentColor={HOME_KIT.accent}
                          size="sm"
                        />
                      ) : item.coach ? (
                        <div className="w-40 p-4 rounded-2xl bg-[#0d182d] border-2 border-cyan-300/70 text-center">
                          <Shield className="w-8 h-8 mx-auto mb-2" style={{ color: item.coach.accent }} />
                          <div className="text-xl font-black text-amber-300">{item.coach.ovr}</div>
                          <div className="text-sm font-extrabold text-white truncate">
                            {isAr ? item.coach.nameAr : item.coach.name}
                          </div>
                          <div className="text-[10px] font-bold text-slate-300 mt-0.5">
                            {isAr ? item.coach.tacticLabelAr : item.coach.tacticLabel}
                          </div>
                        </div>
                      ) : null}
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                          item.isDuplicate
                            ? 'border-amber-300/40 text-amber-200 bg-amber-500/15'
                            : 'border-emerald-300/40 text-emerald-200 bg-emerald-500/15'
                        }`}
                      >
                        {item.isDuplicate
                          ? item.refundCoins > 0
                            ? `+${item.refundCoins}`
                            : `+${item.refundGp} GP`
                          : isAr
                          ? 'جديد'
                          : 'NEW'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Action Bar */}
          <div className="relative z-20 flex items-center justify-center gap-3">
            {stage === 'REVEAL' && (
              <button
                type="button"
                onClick={handleNextCard}
                className="px-8 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-sm shadow-xl cursor-pointer transition-transform active:scale-95"
              >
                {revealIndex < revealList.length - 1
                  ? isAr
                    ? 'التالي'
                    : 'Next Walkout'
                  : isAr
                  ? 'عرض الملخص'
                  : 'View Summary'}
              </button>
            )}
            {(stage === 'TUNNEL' || stage === 'TEASER') && (
              <button
                type="button"
                onClick={handleSkipToReveal}
                className="px-6 py-2.5 rounded-xl bg-black/65 hover:bg-black/85 border border-white/25 text-white font-bold text-sm cursor-pointer"
              >
                {isAr ? 'تخطي وعرض اللاعب الآن' : 'Reveal Now'}
              </button>
            )}
            {stage === 'SUMMARY' && (
              <button
                type="button"
                onClick={closeReveal}
                className="px-10 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm shadow-xl cursor-pointer transition-transform active:scale-95"
              >
                {isAr ? 'متابعة' : 'Continue'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
