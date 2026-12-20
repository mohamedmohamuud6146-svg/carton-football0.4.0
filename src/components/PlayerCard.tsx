import type { PlayerProfile, Rarity } from '../types/game';
import { getPlayerPortrait } from '../data/playerPortraits';
import { getConditionMeta } from '../utils/playerForm';

interface PlayerCardProps {
  player: PlayerProfile;
  isAr: boolean;
  kitColor?: string;
  accentColor?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  selected?: boolean;
  onClick?: () => void;
}

const CARD_THEME: Record<
  Rarity,
  {
    border: string;
    bg: string;
    foil: string;
    badge: string;
    text: string;
    glow: string;
    labelAr: string;
    labelEn: string;
  }
> = {
  STANDARD: {
    border: 'border-slate-400/50',
    bg: 'linear-gradient(155deg, #2b3545 0%, #151c27 56%, #0b0f17 100%)',
    foil: 'linear-gradient(115deg, transparent 20%, rgba(226,232,240,0.12) 48%, transparent 72%)',
    badge: '#cbd5e1',
    text: 'text-slate-300',
    glow: 'rgba(148, 163, 184, 0.16)',
    labelAr: 'قياسي',
    labelEn: 'Standard',
  },
  ELITE: {
    border: 'border-cyan-400/80',
    bg: 'linear-gradient(155deg, #0b3c68 0%, #09223f 54%, #061224 100%)',
    foil: 'linear-gradient(115deg, transparent 18%, rgba(56,189,248,0.22) 48%, transparent 72%)',
    badge: '#38bdf8',
    text: 'text-cyan-300',
    glow: 'rgba(34, 211, 238, 0.28)',
    labelAr: 'نخبة',
    labelEn: 'Elite',
  },
  EPIC: {
    border: 'border-fuchsia-400/85',
    bg: 'linear-gradient(155deg, #4b155e 0%, #241038 52%, #11091c 100%)',
    foil: 'linear-gradient(115deg, transparent 15%, rgba(232,121,249,0.28) 46%, rgba(56,189,248,0.16) 58%, transparent 76%)',
    badge: '#e879f9',
    text: 'text-fuchsia-300',
    glow: 'rgba(217, 70, 239, 0.34)',
    labelAr: 'إيبك',
    labelEn: 'Epic',
  },
  LEGEND: {
    border: 'border-amber-300',
    bg: 'linear-gradient(155deg, #6e480a 0%, #332108 50%, #140d04 100%)',
    foil: 'linear-gradient(115deg, transparent 14%, rgba(253,224,71,0.34) 44%, rgba(255,255,255,0.22) 54%, transparent 74%)',
    badge: '#fcd34d',
    text: 'text-amber-300',
    glow: 'rgba(251, 191, 36, 0.44)',
    labelAr: 'أسطورة',
    labelEn: 'Legend',
  },
};

/** Procedural athlete bust portrait matched directly to the player's 3D DNA */
function AthletePortrait({
  player,
  kitColor,
  accentColor,
}: {
  player: PlayerProfile;
  kitColor: string;
  accentColor: string;
}) {
  const skin = player.skinTone;
  const hair = player.hairColor;
  const isGK = player.position === 'GK';
  const jersey = isGK ? '#eab308' : kitColor;

  return (
    <svg viewBox="0 0 120 112" className="w-full h-full block" aria-hidden="true">
      {/* Subtle rim backlight behind shoulders */}
      <ellipse cx="60" cy="64" rx="44" ry="38" fill={accentColor} opacity={0.14} />

      {/* Shoulders & Modern Athletic Jersey */}
      <path
        d="M12 112 C17 80, 33 73, 47 71 L73 71 C87 73, 103 80, 108 112 Z"
        fill={jersey}
      />
      <path d="M46 71 L60 89 L74 71 Z" fill={accentColor} opacity={0.94} />
      <path d="M18 112 L28 84 L38 82 L30 112 Z" fill="rgba(255,255,255,0.08)" />
      <path d="M102 112 L92 84 L82 82 L90 112 Z" fill="rgba(0,0,0,0.18)" />
      <text
        x="60"
        y="104"
        textAnchor="middle"
        fill="#f8fafc"
        fontSize="15"
        fontWeight="900"
        fontFamily="Barlow Condensed, Oswald, sans-serif"
        opacity={0.92}
      >
        {player.number}
      </text>

      {/* Neck & Collar Shadow */}
      <rect x="50" y="58" width="20" height="18" rx="6" fill={skin} />
      <ellipse cx="60" cy="64" rx="10" ry="4" fill="rgba(0,0,0,0.18)" />

      {/* Ears */}
      <ellipse cx="36" cy="44" rx="4.5" ry="7" fill={skin} />
      <ellipse cx="84" cy="44" rx="4.5" ry="7" fill={skin} />

      {/* Head / Face contour */}
      <path
        d="M38 35 C38 18, 82 18, 82 35 L81 49 C80 61, 69 68, 60 68 C51 68, 40 61, 39 49 Z"
        fill={skin}
      />

      {/* Hair styles matching 3D rig */}
      {player.hairStyle === 'curly' ? (
        <g fill={hair}>
          <circle cx="44" cy="24" r="9" />
          <circle cx="56" cy="18" r="10" />
          <circle cx="69" cy="20" r="10" />
          <circle cx="79" cy="28" r="8" />
          <circle cx="39" cy="31" r="7" />
        </g>
      ) : player.hairStyle === 'swept' ? (
        <path
          d="M37 35 C36 16, 62 11, 82 22 C84 26, 83 34, 81 36 C77 25, 45 25, 39 36 Z"
          fill={hair}
        />
      ) : player.hairStyle === 'fade' ? (
        <path
          d="M38 34 C38 17, 82 17, 82 34 L79 27 C70 23, 50 23, 41 27 Z"
          fill={hair}
        />
      ) : player.hairStyle === 'buzz' ? (
        <path
          d="M39 34 C40 20, 80 20, 81 34 C74 26, 46 26, 39 34 Z"
          fill={hair}
          opacity={0.78}
        />
      ) : (
        <path
          d="M37 37 C37 16, 83 16, 83 37 C81 26, 70 24, 60 25 C50 24, 39 26, 37 37 Z"
          fill={hair}
        />
      )}

      {/* Brows & Eyes */}
      <path d="M46 39 Q51 37 55 39" stroke={hair} strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M65 39 Q69 37 74 39" stroke={hair} strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <circle cx="51" cy="44" r="2.2" fill="#111827" />
      <circle cx="69" cy="44" r="2.2" fill="#111827" />

      {/* Nose & Confident Expression */}
      <path d="M60 44 L58.5 52 L61.5 52" stroke="#1f2937" strokeWidth="1.2" opacity={0.35} fill="none" />
      <path d="M53 58 Q60 62 67 58" stroke="#3f2720" strokeWidth="1.9" fill="none" strokeLinecap="round" opacity={0.55} />
    </svg>
  );
}

export function PlayerCard({
  player,
  isAr,
  kitColor = '#0f2d5e',
  accentColor = '#e8c56b',
  size = 'md',
  selected = false,
  onClick,
}: PlayerCardProps) {
  const theme = CARD_THEME[player.rarity];
  const portrait = getPlayerPortrait(player.id);
  const cond = getConditionMeta(player.id, player.rarity);
  const dimClass =
    size === 'lg'
      ? 'w-64 p-4'
      : size === 'sm'
      ? 'w-32 p-2'
      : size === 'xs'
      ? 'w-[70px] sm:w-[80px] p-1'
      : 'w-44 p-3';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`${dimClass} relative rounded-xl ${size === 'xs' ? 'border' : 'rounded-2xl border-[1.5px]'} text-start transition-transform duration-150 overflow-hidden shrink-0 ${theme.border} ${
        selected ? 'scale-[1.05] ring-2 ring-cyan-300 z-10' : 'hover:scale-[1.03]'
      } ${onClick ? 'cursor-pointer' : 'cursor-default'}`}
      style={{
        background: theme.bg,
        boxShadow: `0 12px 26px -8px rgba(0,0,0,0.78), inset 0 1px 0 rgba(255,255,255,0.28), 0 0 22px ${theme.glow}`,
      }}
    >
      {/* Contemporary Diagonal Metallic Foil Sheen */}
      <div
        className="pointer-events-none absolute inset-0 opacity-85"
        style={{ background: theme.foil }}
      />
      {/* Subtle geometric championship diagonal lines */}
      <div
        className="pointer-events-none absolute -top-6 -end-6 w-20 h-20 rounded-full"
        style={{
          background: `radial-gradient(circle, ${theme.badge} 0%, transparent 70%)`,
          opacity: 0.25,
        }}
      />

      {/* Top Rating & Portrait Row */}
      <div className="relative z-10 flex items-start justify-between gap-0.5">
        <div className="flex flex-col leading-none">
          <span
            className={`${size === 'lg' ? 'text-5xl' : size === 'sm' ? 'text-2xl' : size === 'xs' ? 'text-base sm:text-lg' : 'text-4xl'} font-extrabold text-white tabular-nums drop-shadow`}
            style={{ fontFamily: 'var(--font-score)' }}
          >
            {player.ovr}
          </span>
          <span className={`${size === 'xs' ? 'text-[8px]' : 'text-[11px]'} font-extrabold mt-0.5 ${theme.text}`}>
            {player.position}
          </span>
          {size !== 'xs' && (
            <div className="text-[10px] font-semibold text-slate-300/90 mt-1 tabular-nums flex items-center gap-1">
              <span>{player.heightCm}cm</span>
              {size !== 'sm' && (
                <>
                  <span className="opacity-40" aria-hidden="true">·</span>
                  <span>L{player.level}</span>
                </>
              )}
            </div>
          )}
          {size !== 'xs' && (
            <div className="mt-1.5 flex items-center gap-1">
              <span
                className="inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[9px] font-black leading-none border"
                style={{ color: cond.color, backgroundColor: cond.bg, borderColor: cond.border }}
                title={isAr ? cond.labelAr : cond.labelEn}
              >
                <span>{cond.arrow}</span>
                <span>{cond.code}</span>
              </span>
            </div>
          )}
        </div>

        <div className={`${size === 'lg' ? 'w-36 h-32' : size === 'sm' ? 'w-16 h-16' : size === 'xs' ? 'w-10 h-10 sm:w-11 sm:h-11' : 'w-24 h-22'} -me-1 relative`}>
          {portrait ? (
            <div className="relative w-full h-full overflow-hidden rounded-xl border border-white/20 shadow-[0_6px_14px_rgba(0,0,0,0.55)]">
              <img
                src={portrait.src}
                alt={player.name}
                style={{ transform: `scale(${portrait.zoom ?? 1.05})` }}
                className="w-full h-full object-cover object-top"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-black/70 to-transparent" />
            </div>
          ) : (
            <AthletePortrait player={player} kitColor={kitColor} accentColor={accentColor} />
          )}
          {size === 'xs' && (
            <span
              className="absolute -bottom-0.5 -start-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border text-[8px] font-black leading-none"
              style={{ color: cond.color, backgroundColor: '#07101f', borderColor: cond.border }}
            >
              {cond.arrow}
            </span>
          )}
        </div>
      </div>

      {/* Clean Contemporary Nameplate */}
      <div className={`relative z-10 ${size === 'xs' ? 'mt-0.5 pt-0.5' : 'mt-1 pt-1.5'} border-t border-white/15`}>
        <div className={`font-extrabold text-white truncate ${size === 'lg' ? 'text-lg' : size === 'sm' ? 'text-[11px]' : size === 'xs' ? 'text-[9px] text-center' : 'text-sm'}`}>
          {size === 'xs' ? (isAr ? player.nameAr.split(' ')[0] : player.shirtName) : isAr ? player.nameAr : player.name}
        </div>
        {size !== 'xs' && (
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wide mt-0.5">
            <span style={{ color: theme.badge }}>
              {isAr ? theme.labelAr : theme.labelEn}
            </span>
            <span className="text-slate-300/80 tabular-nums">
              {player.preferredFoot === 'L' ? 'L' : 'R'}
              {size !== 'sm' && player.skills.length > 0 ? ` · ${player.skills.length}★` : ''}
            </span>
          </div>
        )}
      </div>

      {/* Crisp Tabular Stats Grid (md/lg cards) */}
      {size !== 'sm' && size !== 'xs' && (
        <div className="relative z-10 mt-2 pt-2 border-t border-white/15 grid grid-cols-3 gap-x-2.5 gap-y-1 text-[10px] tabular-nums">
          <div className="flex justify-between gap-1">
            <span className="text-slate-400">PAC</span>
            <span className="font-extrabold text-white">{player.attrs.pac}</span>
          </div>
          <div className="flex justify-between gap-1">
            <span className="text-slate-400">SHO</span>
            <span className="font-extrabold text-white">{player.attrs.sho}</span>
          </div>
          <div className="flex justify-between gap-1">
            <span className="text-slate-400">PAS</span>
            <span className="font-extrabold text-white">{player.attrs.pas}</span>
          </div>
          <div className="flex justify-between gap-1">
            <span className="text-slate-400">DRI</span>
            <span className="font-extrabold text-white">{player.attrs.dri}</span>
          </div>
          <div className="flex justify-between gap-1">
            <span className="text-slate-400">DEF</span>
            <span className="font-extrabold text-white">{player.attrs.def}</span>
          </div>
          <div className="flex justify-between gap-1">
            <span className="text-slate-400">PHY</span>
            <span className="font-extrabold text-white">{player.attrs.phy}</span>
          </div>
        </div>
      )}
    </button>
  );
}
