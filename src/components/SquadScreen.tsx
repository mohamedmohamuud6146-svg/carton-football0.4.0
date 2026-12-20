import { useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpCircle,
  Coins,
  Lock,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { COACH_CATALOG, getCoachById } from '../data/coaches';
import { HOME_KIT, getEffectivePlayer, getPlayerById } from '../data/players';
import { getPlayerPortrait } from '../data/playerPortraits';
import { getConditionMeta, getFormSeed, shuffleFormSeed } from '../utils/playerForm';
import {
  FORMATIONS_11,
  type GameSettings,
  type PlayerProfile,
  type Rarity,
  type SaveData,
} from '../types/game';
import { computeTeamChemistry, getPesDetailedStats } from '../utils/chemistry';
import { trainPlayer } from '../utils/storage';
import pitchTacticsBg from '../assets/images/efootball_pitch_tactics_1797683396693.jpg';

const SUPER_DREAM_TEAM_IDS = [
  'p_gk_legend', // Lev Yashin (94)
  'p_lb_legend', // Roberto Carlos (93)
  'p_cb_legend', // Paolo Maldini (94)
  'p_cb_1',      // Virgil van Dijk (89)
  'p_rb_1',      // Achraf Hakimi (87)
  'p_cdm_epic',  // N'Golo Kanté (89)
  'p_cm_epic',   // Zinedine Zidane (94)
  'p_cm_1',      // Kevin De Bruyne (90)
  'p_lw_1',      // Kylian Mbappé (91)
  'p_st_icon',   // Pelé (97)
  'p_rw_legend', // Ronaldinho (95)
];

interface SquadScreenProps {
  save: SaveData;
  onSaveChange: (next: SaveData) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onBack: () => void;
}

const RARITY_RING: Record<Rarity, string> = {
  STANDARD: 'border-slate-300/70',
  ELITE: 'border-sky-300',
  EPIC: 'border-emerald-300',
  LEGEND: 'border-amber-300',
};

const RARITY_TEXT: Record<Rarity, string> = {
  STANDARD: 'text-slate-300',
  ELITE: 'text-sky-300',
  EPIC: 'text-emerald-300',
  LEGEND: 'text-amber-300',
};

/** Compact circular PES-style player badge shown on the stadium pitch */
function CompactPitchNode({
  player,
  role,
  isAr,
  selected,
  dropTarget,
  formSeed,
  chemScore,
  onClick,
  onDragOver,
  onDragLeave,
  onDrop,
  registerSlotEl,
}: {
  player: PlayerProfile;
  role: string;
  isAr: boolean;
  selected: boolean;
  dropTarget: boolean;
  formSeed: number;
  chemScore: number;
  onClick: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  registerSlotEl: (el: HTMLButtonElement | null) => void;
}) {
  const shortName = isAr ? player.nameAr.split(' ').slice(-1)[0] : player.shirtName || player.name.split(' ').slice(-1)[0];
  const portrait = getPlayerPortrait(player.id);
  const cond = getConditionMeta(player.id, player.rarity, formSeed);

  return (
    <button
      ref={registerSlotEl}
      type="button"
      onClick={onClick}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`group flex flex-col items-center cursor-pointer transition-transform select-none focus:outline-none ${
        dropTarget ? 'scale-115 z-20' : selected ? 'scale-110 z-10' : 'hover:scale-105'
      }`}
    >
      {/* Circular avatar with real portrait or jersey number */}
      <div
        className={`relative w-11 h-11 sm:w-12 sm:h-12 rounded-full border-2 flex items-center justify-center shadow-lg transition-all overflow-visible ${
          dropTarget
            ? 'border-emerald-300 ring-4 ring-emerald-400/60 bg-emerald-900/90'
            : selected
            ? 'border-cyan-300 ring-2 ring-cyan-300/70'
            : RARITY_RING[player.rarity]
        }`}
        style={
          dropTarget
            ? undefined
            : {
                background: `radial-gradient(circle at 30% 25%, ${HOME_KIT.primary} 0%, #091338 100%)`,
              }
        }
      >
        {portrait ? (
          <div className="w-full h-full rounded-full overflow-hidden">
            <img
              src={portrait.src}
              alt={player.name}
              style={{ transform: `scale(${portrait.zoom ?? 1.08})` }}
              className="w-full h-full object-cover object-top"
            />
          </div>
        ) : (
          <span className="text-xs sm:text-sm font-black text-white tabular-nums drop-shadow">
            {player.number}
          </span>
        )}
        <span className="absolute -bottom-1 -end-1 px-1 rounded bg-[#040a24] border border-white/25 text-[9px] font-black text-amber-300 tabular-nums leading-tight">
          {player.ovr}
        </span>
        <span className="absolute -top-1 -start-1 px-1 rounded bg-[#040a24] border border-white/20 text-[8px] font-extrabold text-cyan-200 leading-tight">
          {role}
        </span>
        <span
          className="absolute -top-1 -end-1 flex h-4 w-4 items-center justify-center rounded-full border text-[9px] font-black leading-none shadow"
          style={{ color: cond.color, backgroundColor: '#050b18', borderColor: cond.border }}
          title={isAr ? cond.labelAr : cond.labelEn}
        >
          {cond.arrow}
        </span>
      </div>

      {/* Crisp compact name strip with chem indicator dot */}
      <span
        className={`mt-1 px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-bold max-w-[78px] truncate leading-none flex items-center gap-1 ${
          dropTarget
            ? 'bg-emerald-400 text-[#041028]'
            : selected
            ? 'bg-cyan-400 text-[#041028]'
            : 'bg-[#040a24]/88 text-white'
        }`}
      >
        <span
          className="inline-block h-1.5 w-1.5 rounded-full shrink-0"
          style={{ backgroundColor: chemScore >= 90 ? '#4ade80' : chemScore >= 75 ? '#facc15' : '#fb7185' }}
        />
        <span className="truncate">{shortName}</span>
      </span>
    </button>
  );
}

export function SquadScreen({ save, onSaveChange, onUpdateSettings, onBack }: SquadScreenProps) {
  const isAr = save.settings.language === 'ar';
  const activeIds = save.lineup11Ids;
  const formationSlots = FORMATIONS_11[save.settings.formation11];

  const [selectedSlot, setSelectedSlot] = useState<number>(0);
  const [showSubsDrawer, setShowSubsDrawer] = useState<boolean>(false);
  const [showInspector, setShowInspector] = useState<boolean>(false);
  const [showDreamModal, setShowDreamModal] = useState<boolean>(false);
  const [dreamMentality, setDreamMentality] = useState<string>('TOTAL_PRESSING');
  const [dreamPressing, setDreamPressing] = useState<string>('HIGH');
  const [dreamDefLine, setDreamDefLine] = useState<string>('HIGH');
  const [dreamWidth, setDreamWidth] = useState<string>('WIDE');
  const [message, setMessage] = useState<string>('');
  const [draggingReserveId, setDraggingReserveId] = useState<string | null>(null);
  const [hoverSlotIdx, setHoverSlotIdx] = useState<number | null>(null);
  const [selectedReserveId, setSelectedReserveId] = useState<string | null>(null);
  const [touchGhostPos, setTouchGhostPos] = useState<{ x: number; y: number } | null>(null);
  const [formSeed, setFormSeed] = useState<number>(() => getFormSeed());

  const slotElsRef = useRef<Array<HTMLButtonElement | null>>([]);

  const activePlayers = activeIds.map((id) =>
    getEffectivePlayer(getPlayerById(id), save.playerLevels[id] ?? 1),
  );
  const chemReport = computeTeamChemistry(activePlayers, formationSlots, save.settings.coachId);
  const avgOvr =
    activePlayers.reduce((sum, pl) => sum + pl.ovr, 0) / Math.max(1, activePlayers.length) +
    chemReport.ovrBonus * 0.85;
  const collectiveStrength = Math.round(
    avgOvr * 34.5 + activePlayers.length * 12 + chemReport.score * 0.8,
  );

  const selectedPlayerId = activeIds[selectedSlot] ?? activeIds[0];
  const selectedPlayer = getEffectivePlayer(
    getPlayerById(selectedPlayerId),
    save.playerLevels[selectedPlayerId] ?? 1,
  );
  const pesStats = getPesDetailedStats(selectedPlayer, chemReport.ovrBonus);

  const reserves = save.ownedPlayerIds
    .filter((id) => !activeIds.includes(id))
    .map((id) => getEffectivePlayer(getPlayerById(id), save.playerLevels[id] ?? 1))
    .sort((a, b) => b.ovr - a.ovr);

  const draggingPlayer = draggingReserveId
    ? reserves.find((r) => r.id === draggingReserveId) ?? null
    : null;

  const swapIntoSlot = (slotIdx: number, reserveId: string) => {
    const reserve = reserves.find((r) => r.id === reserveId);
    const nextLineup = [...activeIds];
    nextLineup[slotIdx] = reserveId;
    const nextSave: SaveData = { ...save, lineup11Ids: nextLineup };
    onSaveChange(nextSave);
    setSelectedSlot(slotIdx);
    setSelectedReserveId(null);
    setDraggingReserveId(null);
    setHoverSlotIdx(null);
    setTouchGhostPos(null);
    setMessage(
      reserve
        ? isAr
          ? `تم دخول ${reserve.nameAr}`
          : `Swapped in ${reserve.name}`
        : isAr
        ? 'تم التبديل بنجاح'
        : 'Player swapped',
    );
  };

  const handleTrain = () => {
    const res = trainPlayer(save, selectedPlayer.id);
    if (!res.ok) {
      setMessage(
        selectedPlayer.level >= 9
          ? isAr
            ? 'اللاعب وصل للحد الأقصى'
            : 'Max level reached'
          : isAr
          ? 'الكوينز غير كافية للتطوير'
          : 'Not enough coins to train',
      );
      return;
    }
    onSaveChange(res.nextSave);
    setMessage(isAr ? 'تم تطوير اللاعب (+1 OVR)' : 'Player upgraded (+1 OVR)');
  };

  const findSlotAtPoint = (clientX: number, clientY: number): number | null => {
    for (let i = 0; i < slotElsRef.current.length; i++) {
      const el = slotElsRef.current[i];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const pad = 16;
      if (
        clientX >= rect.left - pad &&
        clientX <= rect.right + pad &&
        clientY >= rect.top - pad &&
        clientY <= rect.bottom + pad
      ) {
        return i;
      }
    }
    return null;
  };

  const handleReservePointerDown = (e: React.PointerEvent, reserveId: string) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // Pointer drag enables silky drag-and-drop on mobile touchscreens AND desktop!
    setDraggingReserveId(reserveId);
    setTouchGhostPos({ x: e.clientX, y: e.clientY });

    const onMove = (ev: PointerEvent) => {
      setTouchGhostPos({ x: ev.clientX, y: ev.clientY });
      const hit = findSlotAtPoint(ev.clientX, ev.clientY);
      setHoverSlotIdx(hit);
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      const hit = findSlotAtPoint(ev.clientX, ev.clientY);
      if (hit !== null) {
        swapIntoSlot(hit, reserveId);
      } else {
        setDraggingReserveId(null);
        setHoverSlotIdx(null);
        setTouchGhostPos(null);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const trainCost =
    180 + (selectedPlayer.level - 1) * 140 + (selectedPlayer.rarity === 'LEGEND' ? 120 : 0);

  return (
    <div className="fixed inset-0 z-30 flex flex-col text-white bg-[#030b1f] overflow-hidden">
      {/* Compact Top Header */}
      <header className="relative z-20 flex items-center justify-between gap-3 px-4 sm:px-6 py-2.5 safe-pad-x safe-pad-t border-b border-white/12 bg-[#040c24]/92 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold border border-white/20 rounded-lg hover:bg-white/10 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{isAr ? 'رجوع' : 'Back'}</span>
          </button>
          <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold whitespace-nowrap">
            <span>{isAr ? 'خطة الفريق' : 'Game Plan'}</span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="text-amber-300 tabular-nums">{collectiveStrength}</span>
            <span className="hidden md:inline text-white/25" aria-hidden="true">·</span>
            <span className="hidden md:inline text-emerald-300 text-xs tabular-nums">
              {isAr ? `تناغم ${chemReport.score}` : `Chem ${chemReport.score}`}
            </span>
          </div>
        </div>

        {/* Formation Switcher & Super Dream Team Tab */}
        <div className="flex items-center gap-2">
          <div className="flex items-center p-0.5 bg-[#020718] border border-white/15 rounded-lg">
            {(['4-3-3', '4-4-2', '3-5-2'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => onUpdateSettings({ formation11: f })}
                className={`px-2 sm:px-2.5 py-1 text-[11px] font-extrabold rounded-md cursor-pointer whitespace-nowrap ${
                  save.settings.formation11 === f
                    ? 'bg-cyan-400 text-[#040c24]'
                    : 'text-blue-200 hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              const nextOwned = Array.from(new Set([...save.ownedPlayerIds, ...SUPER_DREAM_TEAM_IDS]));
              const nextLevels = { ...save.playerLevels };
              SUPER_DREAM_TEAM_IDS.forEach((id) => {
                if (!nextLevels[id]) nextLevels[id] = 9;
              });
              const nextSave: SaveData = {
                ...save,
                ownedPlayerIds: nextOwned,
                playerLevels: nextLevels,
                lineup11Ids: [...SUPER_DREAM_TEAM_IDS],
              };
              onSaveChange(nextSave);
              setShowDreamModal(true);
              setMessage(
                isAr
                  ? '⭐ تم تفعيل فريق الأحلام الخارق وفتح مركز التكتيك والتناغم!'
                  : '⭐ Super Dream Team activated & Tactics Hub opened!',
              );
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-extrabold text-[11px] cursor-pointer shadow-lg transition-all ${
              SUPER_DREAM_TEAM_IDS.every((id) => save.lineup11Ids.includes(id))
                ? 'bg-amber-400 border-amber-200 text-[#040c24]'
                : 'bg-gradient-to-r from-amber-500/30 to-yellow-500/20 border-amber-400/60 text-amber-200 hover:from-amber-500/40 hover:to-yellow-500/30'
            }`}
            title={isAr ? 'تثبيت فريق الأحلام الخارق (أعلى أساطير اللعبة)' : 'Lock Super Dream Team (Elite Legends)'}
          >
            <span className="text-amber-300">⭐</span>
            <span className="hidden md:inline whitespace-nowrap">{isAr ? 'فريق الأحلام الخارق' : 'Super Dream Team'}</span>
            <span className="md:hidden whitespace-nowrap">{isAr ? 'الأحلام' : 'Dream'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const nextSeed = shuffleFormSeed();
              setFormSeed(nextSeed);
              setMessage(isAr ? 'تم تحديث حالات اللاعبين ليوم المباراة' : 'Matchday form arrows updated');
            }}
            title={isAr ? 'تحديث حالات اللاعبين' : 'Refresh Form Arrows'}
            className="flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-[#071540] px-2 py-1.5 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isAr ? 'الحالات' : 'Form'}</span>
          </button>

          <div className="hidden sm:flex items-center gap-1 text-xs font-extrabold text-amber-300 tabular-nums me-1">
            <Coins className="w-3.5 h-3.5" />
            <span>{save.coins.toLocaleString()}</span>
          </div>

          {/* Small Compact Substitutions Icon Button (toggles Drag-and-Drop Bench) */}
          <button
            type="button"
            onClick={() => setShowSubsDrawer((v) => !v)}
            title={isAr ? 'التبديلات وسحب البدلاء' : 'Substitutions (Drag & Drop)'}
            className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
              showSubsDrawer
                ? 'bg-emerald-400 border-emerald-200 text-[#041028]'
                : 'bg-[#071540] border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/20'
            }`}
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span className="hidden sm:inline">{isAr ? 'التبديلات' : 'Subs'}</span>
            <span className="text-[10px] tabular-nums opacity-85">({reserves.length})</span>
          </button>

          {/* Small Tactics & Player Inspector Toggle Icon */}
          <button
            type="button"
            onClick={() => setShowInspector((v) => !v)}
            title={isAr ? 'تفاصيل اللاعب والتكتيك' : 'Player & Tactics'}
            className={`flex items-center justify-center w-8 h-8 rounded-lg border cursor-pointer transition-colors ${
              showInspector
                ? 'bg-cyan-400 border-cyan-200 text-[#040c24]'
                : 'bg-[#071540] border-white/20 text-cyan-200 hover:bg-white/10'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Full-Bleed Stadium Pitch Workspace */}
      <div className="relative flex-1 overflow-hidden">
        {/* Crisp Real Stadium Pitch Background */}
        <img
          src={pitchTacticsBg}
          alt="Stadium Pitch"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-70"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(4, 18, 12, 0.42) 0%, rgba(5, 36, 22, 0.25) 50%, rgba(3, 14, 18, 0.62) 100%)',
          }}
        />

        {/* Crisp Overhead Pitch Lines */}
        <div className="absolute inset-4 sm:inset-6 border-2 border-white/45 rounded-sm pointer-events-none" />
        <div className="absolute left-4 right-4 sm:left-6 sm:right-6 top-1/2 h-0.5 bg-white/40 pointer-events-none" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2 border-white/40 pointer-events-none" />
        <div className="absolute left-1/2 -translate-x-1/2 bottom-4 sm:bottom-6 w-48 sm:w-64 h-16 sm:h-20 border-2 border-b-0 border-white/45 pointer-events-none" />
        <div className="absolute left-1/2 -translate-x-1/2 top-4 sm:top-6 w-48 sm:w-64 h-16 sm:h-20 border-2 border-t-0 border-white/45 pointer-events-none" />

        {/* Subtle status/hint message */}
        {(message || selectedReserveId || draggingReserveId) && (
          <div className="absolute top-5 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-lg bg-[#040c24]/92 border border-cyan-300/60 text-xs font-extrabold text-cyan-200 shadow-lg whitespace-nowrap pointer-events-none">
            {draggingReserveId
              ? isAr
                ? 'أفلت اللاعب على أي مركز داخل الملعب للتبديل'
                : 'Drop onto any player on the pitch to swap'
              : selectedReserveId
              ? isAr
                ? 'اضغط على أي لاعب داخل الملعب لإتمام التبديل'
                : 'Tap any pitch player to complete swap'
              : message}
          </div>
        )}

        {/* Glowing SVG Chemistry Link-Up Lines */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 z-[5] w-full h-full"
          aria-hidden="true"
        >
          {chemReport.links.map((lk) => {
            const sA = formationSlots[lk.from];
            const sB = formationSlots[lk.to];
            if (!sA || !sB) return null;
            const x1 = Math.max(11, Math.min(89, 50 + sA.nz * 48));
            const y1 = 100 - Math.max(11, Math.min(86, 12 + (sA.nx + 0.95) * 80));
            const x2 = Math.max(11, Math.min(89, 50 + sB.nz * 48));
            const y2 = 100 - Math.max(11, Math.min(86, 12 + (sB.nx + 0.95) * 80));
            const stroke =
              lk.strength === 'STRONG'
                ? lk.reason === 'LEGEND'
                  ? '#fbbf24'
                  : '#34d399'
                : lk.strength === 'MEDIUM'
                ? '#38bdf8'
                : 'rgba(248,113,113,0.45)';
            return (
              <line
                key={`${lk.from}-${lk.to}`}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={stroke}
                strokeWidth={lk.strength === 'STRONG' ? 0.55 : lk.strength === 'MEDIUM' ? 0.38 : 0.25}
                strokeDasharray={lk.strength === 'WEAK' ? '1.2 1.2' : undefined}
                strokeOpacity={lk.strength === 'STRONG' ? 0.9 : 0.65}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>

        {/* Compact PES-Style Formation Players */}
        <div className="relative z-10 w-full h-full">
          {formationSlots.map((slot, idx) => {
            const pid = activeIds[idx] ?? activeIds[0];
            const pl = getEffectivePlayer(getPlayerById(pid), save.playerLevels[pid] ?? 1);
            const bottomPct = Math.max(11, Math.min(86, 12 + (slot.nx + 0.95) * 80));
            const leftPct = Math.max(11, Math.min(89, 50 + slot.nz * 48));
            const isDrop = hoverSlotIdx === idx || (Boolean(selectedReserveId) && !draggingReserveId);

            return (
              <div
                key={`${slot.role}_${idx}`}
                style={{ left: `${leftPct}%`, bottom: `${bottomPct}%` }}
                className="absolute -translate-x-1/2 translate-y-1/2"
              >
                <CompactPitchNode
                  player={pl}
                  role={slot.role}
                  isAr={isAr}
                  selected={idx === selectedSlot}
                  dropTarget={isDrop}
                  formSeed={formSeed}
                  chemScore={chemReport.playerChemistry[idx] ?? 75}
                  registerSlotEl={(el) => {
                    slotElsRef.current[idx] = el;
                  }}
                  onClick={() => {
                    if (selectedReserveId) {
                      swapIntoSlot(idx, selectedReserveId);
                      return;
                    }
                    setSelectedSlot(idx);
                    setShowInspector(true);
                    setMessage('');
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setHoverSlotIdx(idx);
                  }}
                  onDragLeave={() => {
                    setHoverSlotIdx((cur) => (cur === idx ? null : cur));
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const droppedId = e.dataTransfer.getData('text/plain') || draggingReserveId;
                    if (droppedId) swapIntoSlot(idx, droppedId);
                  }}
                />
              </div>
            );
          })}
        </div>

        {/* Small Floating Bottom-Corner Selected Player Bar when Inspector Closed */}
        {!showInspector && !showSubsDrawer && (
          <div className="fixed bottom-4 start-4 z-20 flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#040c24]/90 border border-white/15 backdrop-blur-md">
            <div>
              <div className="text-xs font-extrabold text-white">
                {isAr ? selectedPlayer.nameAr : selectedPlayer.name}
              </div>
              <div className="text-[10px] text-cyan-200 font-bold tabular-nums">
                {selectedPlayer.position} · OVR {selectedPlayer.ovr} · LV.{selectedPlayer.level}/9
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowInspector(true)}
              className="px-2.5 py-1 rounded-md bg-cyan-400 text-[#040c24] text-[10px] font-black cursor-pointer"
            >
              {isAr ? 'التفاصيل' : 'Details'}
            </button>
          </div>
        )}

        {/* Drag-and-Drop Substitutions Bench Drawer (opens when pressing the small Subs icon) */}
        {showSubsDrawer && (
          <aside className="fixed bottom-0 inset-x-0 z-30 bg-[#040c24]/96 border-t border-emerald-400/50 backdrop-blur-lg shadow-2xl px-4 py-3 safe-pad-b">
            <div className="max-w-5xl mx-auto">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-emerald-300">
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>
                    {isAr
                      ? 'اسحب أي لاعب احتياطي إلى التشكيلة أو اضغط للتبديل'
                      : 'Drag any reserve onto the pitch or tap to swap'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowSubsDrawer(false);
                    setSelectedReserveId(null);
                  }}
                  aria-label="Close bench"
                  className="p-1.5 rounded-lg border border-white/15 hover:bg-white/10 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {reserves.map((r) => {
                  const activePick = selectedReserveId === r.id;
                  return (
                    <div
                      key={r.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', r.id);
                        setDraggingReserveId(r.id);
                      }}
                      onDragEnd={() => {
                        setDraggingReserveId(null);
                        setHoverSlotIdx(null);
                      }}
                      onPointerDown={(e) => handleReservePointerDown(e, r.id)}
                      onClick={() =>
                        setSelectedReserveId((cur) => (cur === r.id ? null : r.id))
                      }
                      className={`shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl border select-none touch-none cursor-grab active:cursor-grabbing transition-colors ${
                        activePick
                          ? 'bg-emerald-500/25 border-emerald-300'
                          : 'bg-[#091847] border-white/15 hover:border-cyan-300/60'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-[11px] font-black text-white tabular-nums ${RARITY_RING[r.rarity]}`}
                        style={{ backgroundColor: '#0c1f5c' }}
                      >
                        {r.number}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-white whitespace-nowrap max-w-[96px] truncate">
                          {isAr ? r.nameAr : r.name}
                        </div>
                        <div className={`text-[10px] font-bold tabular-nums ${RARITY_TEXT[r.rarity]}`}>
                          {r.position} · {r.ovr}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {reserves.length === 0 && (
                  <div className="text-xs text-blue-200/75 py-3">
                    {isAr ? 'افتح باكات لإضافة لاعبين احتياطيين.' : 'Open packs to add reserve players.'}
                  </div>
                )}
              </div>
            </div>
          </aside>
        )}

        {/* Collapsible Side Inspector Drawer (Selected Player + Coach + Train) */}
        {showInspector && (
          <aside className="fixed top-14 bottom-0 end-0 z-30 w-full max-w-sm bg-[#040c24]/96 border-s border-white/15 backdrop-blur-xl overflow-y-auto pitch-scroll p-4 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div>
                <div className={`text-[10px] font-extrabold ${RARITY_TEXT[selectedPlayer.rarity]}`}>
                  {selectedPlayer.position} · #{selectedPlayer.number} · {selectedPlayer.rarity}
                </div>
                <h3 className="text-base font-extrabold text-white">
                  {isAr ? selectedPlayer.nameAr : selectedPlayer.name}
                </h3>
                <div className="text-[11px] text-blue-200 tabular-nums">
                  {selectedPlayer.club} · OVR {selectedPlayer.ovr} · LV.{selectedPlayer.level}/9
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInspector(false)}
                aria-label="Close"
                className="p-1.5 rounded-lg border border-white/15 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              {pesStats.slice(0, 10).map((st) => (
                <div
                  key={st.key}
                  className="flex items-center justify-between py-0.5 border-b border-white/5"
                >
                  <span className="text-blue-100/85 truncate">{isAr ? st.labelAr : st.labelEn}</span>
                  <span className="font-black text-amber-300 tabular-nums">{st.value}</span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleTrain}
              disabled={selectedPlayer.level >= 9 || save.coins < trainCost}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#040c24] font-extrabold text-xs cursor-pointer disabled:cursor-not-allowed"
            >
              <ArrowUpCircle className="w-4 h-4" />
              <span>
                {selectedPlayer.level >= 9
                  ? isAr
                    ? 'الحد الأقصى'
                    : 'Max Level'
                  : isAr
                  ? `تطوير +1 OVR (${trainCost})`
                  : `Train +1 OVR (${trainCost})`}
              </span>
            </button>

            <div className="pt-3 border-t border-white/10 flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-cyan-300">
                <Shield className="w-3.5 h-3.5" />
                <span>{isAr ? 'المدرب والتكتيك' : 'Manager Tactics'}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {COACH_CATALOG.map((c) => {
                  const ownedCoaches = save.ownedCoachIds ?? ['coach_counter'];
                  const owned = ownedCoaches.includes(c.id);
                  const active = save.settings.coachId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        if (!owned) {
                          setMessage(
                            isAr
                              ? `وقّع مع ${c.nameAr} بالـ GP من قسم الباكات`
                              : `Sign ${c.name} with GP in Packs`,
                          );
                          return;
                        }
                        onUpdateSettings({ coachId: c.id });
                      }}
                      className={`relative p-2 rounded-lg border text-start cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#132a78] border-cyan-300'
                          : owned
                          ? 'bg-[#08123b] border-white/15 hover:border-white/30'
                          : 'bg-[#060d28]/70 border-white/8 opacity-65 hover:opacity-90'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <div className="text-[11px] font-extrabold text-white truncate">
                          {isAr ? c.nameAr : c.name}
                        </div>
                        {!owned && <Lock className="w-3 h-3 text-amber-300 shrink-0" />}
                      </div>
                      <div className="text-[9px] font-bold truncate" style={{ color: owned ? c.accent : '#94a3b8' }}>
                        {owned
                          ? isAr
                            ? c.tacticLabelAr
                            : c.tacticLabel
                          : `${c.gpCost.toLocaleString()} GP`}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="text-[10px] text-blue-200/80">
                {isAr
                  ? getCoachById(save.settings.coachId).descriptionAr
                  : getCoachById(save.settings.coachId).descriptionEn}
              </div>
            </div>
          </aside>
        )}

        {/* Touch/Pointer Drag Ghost Badge */}
        {draggingPlayer && touchGhostPos && (
          <div
            className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            style={{ left: touchGhostPos.x, top: touchGhostPos.y }}
          >
            <div className="w-11 h-11 rounded-full border-2 border-emerald-300 bg-emerald-900/95 flex items-center justify-center text-xs font-black text-white shadow-2xl">
              {draggingPlayer.number}
            </div>
            <span className="mt-1 px-1.5 py-0.5 rounded bg-emerald-400 text-[#041028] text-[9px] font-black whitespace-nowrap">
              {isAr ? draggingPlayer.nameAr : draggingPlayer.name}
            </span>
          </div>
        )}

        {/* Super Dream Team & Advanced Tactics Hub Modal */}
        {showDreamModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in">
            <div className="w-full max-w-2xl bg-[#06102e] border-2 border-amber-400/60 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              {/* Modal Header */}
              <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-amber-950/80 via-[#0a1842] to-amber-950/80 border-b border-amber-400/30">
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl">⭐</span>
                  <div>
                    <h2 className="text-lg font-black text-amber-300">
                      {isAr ? 'مركز فريق الأحلام الخارق والتكتيكات المتقدمة' : 'Super Dream Team & Advanced Tactics Hub'}
                    </h2>
                    <p className="text-xs text-blue-200">
                      {isAr ? 'إدارة التشكيلة المثالية، محرر التخطيط المتقدم، ومؤشرات التناغم' : 'Manage your ultimate lineup, advanced tactical editor & chemistry boost meters'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDreamModal(false)}
                  className="p-2 rounded-xl border border-white/20 hover:bg-white/10 text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto pitch-scroll flex flex-col gap-6">
                {/* Advanced Formation Editor Options */}
                <div className="flex flex-col gap-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                    <SlidersHorizontal className="w-4 h-4" />
                    <span>{isAr ? 'محرر التكتيك والخطط المتقدم' : 'Advanced Formation Editor & Tactics'}</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {/* Mentality */}
                    <div className="p-3 rounded-xl bg-[#040c24] border border-white/15 flex flex-col gap-1.5">
                      <label className="font-bold text-blue-200">{isAr ? 'عقلية الفريق (Mentality)' : 'Team Mentality'}</label>
                      <select
                        value={dreamMentality}
                        onChange={(e) => setDreamMentality(e.target.value)}
                        className="bg-[#091847] border border-cyan-400/40 rounded-lg px-3 py-2 text-white font-bold focus:outline-none"
                      >
                        <option value="TOTAL_PRESSING">{isAr ? 'ضغط هجومي شامل (Gegenpress)' : 'Total Pressing (Gegenpress)'}</option>
                        <option value="POSSESSION">{isAr ? 'استحواذ وتمرير قصير (Tiki-Taka)' : 'Possession & Tiki-Taka'}</option>
                        <option value="COUNTER_ATTACK">{isAr ? 'مرتدات صاعقة (Lightning Counter)' : 'Lightning Counter Attack'}</option>
                      </select>
                    </div>

                    {/* Pressing Intensity */}
                    <div className="p-3 rounded-xl bg-[#040c24] border border-white/15 flex flex-col gap-1.5">
                      <label className="font-bold text-blue-200">{isAr ? 'شدة الضغط (Pressing Intensity)' : 'Pressing Intensity'}</label>
                      <div className="grid grid-cols-3 gap-1">
                        {(['LOW', 'BALANCED', 'HIGH'] as const).map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setDreamPressing(p)}
                            className={`py-1.5 rounded-lg text-xs font-black cursor-pointer ${
                              dreamPressing === p ? 'bg-cyan-400 text-[#040c24]' : 'bg-[#091847] text-blue-200 hover:text-white'
                            }`}
                          >
                            {p === 'LOW' ? (isAr ? 'منخفض' : 'Low') : p === 'BALANCED' ? (isAr ? 'متوازن' : 'Balanced') : (isAr ? 'عالي جداً' : 'Ultra High')}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Defensive Line Height */}
                    <div className="p-3 rounded-xl bg-[#040c24] border border-white/15 flex flex-col gap-1.5">
                      <label className="font-bold text-blue-200">{isAr ? 'ارتفاع خط الدفاع (Defensive Line)' : 'Defensive Line Height'}</label>
                      <div className="grid grid-cols-3 gap-1">
                        {(['DEEP', 'BALANCED', 'HIGH'] as const).map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setDreamDefLine(d)}
                            className={`py-1.5 rounded-lg text-xs font-black cursor-pointer ${
                              dreamDefLine === d ? 'bg-cyan-400 text-[#040c24]' : 'bg-[#091847] text-blue-200 hover:text-white'
                            }`}
                          >
                            {d === 'DEEP' ? (isAr ? 'متراجع' : 'Deep') : d === 'BALANCED' ? (isAr ? 'متوازن' : 'Balanced') : (isAr ? 'متقدم ومصيدة التسلل' : 'High / Offside')}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Attack Width */}
                    <div className="p-3 rounded-xl bg-[#040c24] border border-white/15 flex flex-col gap-1.5">
                      <label className="font-bold text-blue-200">{isAr ? 'عرض الهجوم (Attack Width)' : 'Attack Width'}</label>
                      <div className="grid grid-cols-2 gap-1">
                        {(['NARROW', 'WIDE'] as const).map((w) => (
                          <button
                            key={w}
                            type="button"
                            onClick={() => setDreamWidth(w)}
                            className={`py-1.5 rounded-lg text-xs font-black cursor-pointer ${
                              dreamWidth === w ? 'bg-cyan-400 text-[#040c24]' : 'bg-[#091847] text-blue-200 hover:text-white'
                            }`}
                          >
                            {w === 'NARROW' ? (isAr ? 'عميق من العمق' : 'Narrow & Direct') : (isAr ? 'أجنحة عريضة' : 'Wide Wing Play')}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Player Chemistry Boost Meters */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                      <Activity className="w-4 h-4" />
                      <span>{isAr ? 'مؤشرات تناغم وتطوير لاعبي فريق الأحلام (Chemistry Boost)' : 'Dream Squad Chemistry & OVR Boost Meters'}</span>
                    </h3>
                    <span className="text-xs font-black text-amber-300 tabular-nums">
                      {isAr ? `التناغم الكلي: ${chemReport.score}/100 (+${chemReport.ovrBonus} OVR)` : `Total Chemistry: ${chemReport.score}/100 (+${chemReport.ovrBonus} OVR)`}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto no-scrollbar">
                    {activePlayers.map((pl, idx) => {
                      const chemVal = chemReport.playerChemistry[idx] ?? 99;
                      return (
                        <div key={pl.id} className="p-2.5 rounded-xl bg-[#040c24] border border-white/10 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-xs font-black text-amber-300 shrink-0 tabular-nums">
                              {pl.number}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-white truncate">{isAr ? pl.nameAr : pl.name}</div>
                              <div className="text-[10px] text-cyan-300 font-bold tabular-nums">
                                {pl.position} · OVR {pl.ovr} (LV.9 MAX)
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-col items-end shrink-0 w-24">
                            <div className="text-[10px] font-extrabold text-emerald-300 tabular-nums">
                              {chemVal}% {isAr ? 'تناغم' : 'Chem'}
                            </div>
                            <div className="w-full bg-[#08153b] h-2 rounded-full overflow-hidden border border-white/10 mt-1">
                              <div
                                className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 rounded-full"
                                style={{ width: `${chemVal}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      const nextLevels = { ...save.playerLevels };
                      SUPER_DREAM_TEAM_IDS.forEach((id) => {
                        nextLevels[id] = 9;
                      });
                      onSaveChange({ ...save, playerLevels: nextLevels });
                      setMessage(isAr ? '⭐ تم ترقية جميع نجوم فريق الأحلام إلى المستوى الأقصى (9) ومضاعفة التناغم!' : '⭐ All Dream Team stars upgraded to Max Level 9 with peak chemistry!');
                    }}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-[#040c24] font-black text-xs cursor-pointer shadow-lg hover:brightness-110"
                  >
                    {isAr ? '⚡ ترقية فورية قصوى لجميع النجوم' : '⚡ Instant Max Boost All Stars'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDreamModal(false)}
                    className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#040c24] font-black text-xs cursor-pointer shadow-lg"
                  >
                    {isAr ? 'حفظ وتثبيت الخطة' : 'Save & Lock Formation'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
