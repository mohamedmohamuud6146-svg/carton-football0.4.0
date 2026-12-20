import type { DifficultyLevel, PlayerAIPersonality, PlayerProfile, PlayingStyle } from '../types/game';

/**
 * Individual Player AI Brain
 * Every player in the game receives a tailored AI decision profile built from:
 * 1) Signature star overrides (custom real-world behavior for iconic players)
 * 2) Playing style archetype (PLAYMAKER, GOAL_POACHER, PROLIFIC_WINGER, DESTROYER, etc.)
 * 3) Live attribute tuning (PAC, SHO, PAS, DRI, DEF, PHY, CUR, POS, STA)
 */

export interface PlayerAIBrain {
  playerId: string;
  archetype: PlayingStyle;
  signatureLabel: string;
  signatureLabelAr: string;
  personality: PlayerAIPersonality;
  /** Preference (0..1) to cut inside on preferred foot vs hug touchline */
  cutInsideBias: number;
  /** Tendency (0..1) to attempt curled finesse / trivela shots from edge of box */
  finesseBias: number;
  /** Tendency (0..1) to execute quick 1-2 / one-touch combinations under pressure */
  oneTouchBias: number;
  /** Tendency (0..1) to deliver early aerial crosses into the box */
  crossBias: number;
  /** Tendency (0..1) to attempt skill-move dribbles against isolated defenders */
  dribbleSkillBias: number;
  /** Defensive awareness (0..1) for tracking runners & closing shooting lanes */
  tacticalIQ: number;
  /** Preferred decision hold time (lower = faster football brain) */
  reactionSpeed: number;
  /** Aerial duel aggression (0..1) inside both boxes */
  aerialAggression: number;
  /** Stamina conservation awareness (0..1) when leading or late in match */
  staminaDiscipline: number;
}

export interface AIDecisionContext {
  distToGoal: number;
  distNearestOpp: number;
  distNearestMate: number;
  isPressured: boolean;
  isInOwnHalf: boolean;
  isCounterAttack: boolean;
  isWideZone: boolean;
  staminaPct: number;
  scoreDiff: number; // ownScore - oppScore
  difficulty: DifficultyLevel;
  hasClearShotLane: boolean;
}

export type AIActionType =
  | 'SHOOT_POWER'
  | 'SHOOT_FINESSE'
  | 'PASS_SHORT'
  | 'PASS_THROUGH'
  | 'CROSS'
  | 'DRIBBLE_CUT_IN'
  | 'DRIBBLE_FORWARD'
  | 'HOLD_SHIELD';

export interface AIDecisionResult {
  action: AIActionType;
  power: number;
  aimLateralOffset: number; // -1..1
}

/** Custom hand-tuned brains for iconic players so each star feels unmistakable on the pitch */
const SIGNATURE_PLAYER_OVERRIDES: Record<string, Partial<PlayerAIBrain>> = {
  p_rw_1: {
    // Mohamed Salah — cuts inside aggressively on left foot, deadly curlers & explosive counter runs
    signatureLabel: 'Inverted Finisher',
    signatureLabelAr: 'قاطع للداخل وقناص',
    cutInsideBias: 0.94,
    finesseBias: 0.90,
    dribbleSkillBias: 0.84,
    reactionSpeed: 0.93,
    tacticalIQ: 0.90,
  },
  p_lw_1: {
    // Kylian Mbappé — electric shoulder runs behind the line, direct power finishing
    signatureLabel: 'Speed Breaker',
    signatureLabelAr: 'كاسر الخط الدفاعي',
    cutInsideBias: 0.72,
    finesseBias: 0.56,
    dribbleSkillBias: 0.88,
    reactionSpeed: 0.95,
    tacticalIQ: 0.88,
  },
  p_st_1: {
    // Erling Haaland — clinical box monster, dominates aerial duels, rockets shots immediately
    signatureLabel: 'Box Predator',
    signatureLabelAr: 'وحش منطقة الجزاء',
    cutInsideBias: 0.35,
    finesseBias: 0.32,
    oneTouchBias: 0.78,
    aerialAggression: 0.96,
    reactionSpeed: 0.92,
  },
  p_cm_1: {
    // Kevin De Bruyne — laser through-balls, early whipped crosses, long-range rockets
    signatureLabel: 'Vision Maestro',
    signatureLabelAr: 'مايسترو التمريرات',
    oneTouchBias: 0.84,
    crossBias: 0.88,
    finesseBias: 0.76,
    tacticalIQ: 0.97,
    reactionSpeed: 0.96,
  },
  p_cm_2: {
    // Jude Bellingham — late box surges, relentless pressing, balanced link-up
    signatureLabel: 'Late-Run Engine',
    signatureLabelAr: 'محرك الصندوق والاختراق',
    oneTouchBias: 0.76,
    dribbleSkillBias: 0.72,
    aerialAggression: 0.82,
    tacticalIQ: 0.92,
    reactionSpeed: 0.91,
  },
  p_cdm_1: {
    // Rodri — calm tempo controller, intercepts counters, rarely forces reckless balls
    signatureLabel: 'Tempo Anchor',
    signatureLabelAr: 'ضابط الإيقاع',
    oneTouchBias: 0.88,
    staminaDiscipline: 0.90,
    tacticalIQ: 0.96,
    aerialAggression: 0.84,
  },
  p_cb_1: {
    // Virgil van Dijk — aerial commander, calm build-up, holds defensive line cleanly
    signatureLabel: 'Aerial Commander',
    signatureLabelAr: 'قائد الكرات الهوائية',
    aerialAggression: 0.98,
    tacticalIQ: 0.95,
    staminaDiscipline: 0.86,
  },
  p_cb_2: {
    // Antonio Rüdiger — aggressive front-foot stopper who steps out fast to crush attackers
    signatureLabel: 'Aggressive Stopper',
    signatureLabelAr: 'مدافع شرس وحاسم',
    aerialAggression: 0.92,
    tacticalIQ: 0.88,
  },
  p_rb_1: {
    // Achraf Hakimi — overlapping rocket wing-back delivering cut-backs and early crosses
    signatureLabel: 'Overlap Express',
    signatureLabelAr: 'ظهير صاروخي',
    crossBias: 0.82,
    dribbleSkillBias: 0.74,
    reactionSpeed: 0.90,
  },
  p_lb_1: {
    // Alphonso Davies — recovery speed demon hugging the flank and crossing on the sprint
    signatureLabel: 'Flank Sprinter',
    signatureLabelAr: 'جناح دفاعي سريع',
    crossBias: 0.76,
    dribbleSkillBias: 0.78,
    reactionSpeed: 0.89,
  },
  p_gk_1: {
    // Mohamed El-Shenawy — commanding sweeper-keeper dominating 1v1s & aerial crosses
    signatureLabel: 'Box Commander GK',
    signatureLabelAr: 'حارس قائد للمنطقة',
    aerialAggression: 0.94,
    tacticalIQ: 0.91,
    reactionSpeed: 0.90,
  },
};

const ARCHETYPE_LABELS: Record<PlayingStyle, { en: string; ar: string }> = {
  GOAL_POACHER: { en: 'Goal Poacher', ar: 'قناص أهداف' },
  FOX_IN_BOX: { en: 'Fox in Box', ar: 'ثعلب الصندوق' },
  TARGET_MAN: { en: 'Target Man', ar: 'رأس حربة محطة' },
  HOLE_PLAYER: { en: 'Hole Player', ar: 'مخترق المساحات' },
  PLAYMAKER: { en: 'Playmaker', ar: 'صانع ألعاب' },
  BOX_TO_BOX: { en: 'Box to Box', ar: 'لاعب وسط شامل' },
  ANCHOR_MAN: { en: 'Anchor Man', ar: 'ارتكاز دفاعي' },
  PROLIFIC_WINGER: { en: 'Prolific Winger', ar: 'جناح هجومي' },
  OFFENSIVE_FB: { en: 'Attacking Fullback', ar: 'ظهير هجومي' },
  BUILD_UP: { en: 'Build-Up CB', ar: 'مدافع بناء هجمة' },
  DESTROYER: { en: 'Destroyer', ar: 'مدمر هجمات' },
  OFFENSIVE_GK: { en: 'Sweeper Keeper', ar: 'حارس متقدم' },
  DEFENSIVE_GK: { en: 'Shot Stopper', ar: 'حارس تقليدي' },
};

const brainCache = new Map<string, PlayerAIBrain>();

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Build or retrieve a player's dedicated AI brain combining attributes, style & star signature */
export function buildPlayerAIBrain(p: PlayerProfile, personality: PlayerAIPersonality): PlayerAIBrain {
  const cacheKey = `${p.id}_${p.level}_${p.ovr}_${p.style}`;
  const cached = brainCache.get(cacheKey);
  if (cached) return cached;

  const pas = p.attrs.pas / 100;
  const sho = p.attrs.sho / 100;
  const dri = p.attrs.dri / 100;
  const def = p.attrs.def / 100;
  const phy = p.attrs.phy / 100;
  const cur = p.attrs.cur / 100;
  const pos = p.attrs.pos / 100;

  const hasSkill = (sk: string) => p.skills.some((s) => s === sk);
  const archLabel = ARCHETYPE_LABELS[p.style] ?? { en: 'All-Rounder', ar: 'لاعب متكامل' };

  let brain: PlayerAIBrain = {
    playerId: p.id,
    archetype: p.style,
    signatureLabel: archLabel.en,
    signatureLabelAr: archLabel.ar,
    personality,
    cutInsideBias: p.style === 'PROLIFIC_WINGER' ? 0.65 + sho * 0.25 : p.style === 'OFFENSIVE_FB' ? 0.25 : 0.45,
    finesseBias: clamp(cur * 0.65 + (hasSkill('OUTSIDE_CURLER') || hasSkill('CHIP_SHOT') ? 0.22 : 0), 0.15, 0.96),
    oneTouchBias: clamp(pas * 0.55 + (hasSkill('ONE_TOUCH_PASS') ? 0.25 : 0) + (p.style === 'PLAYMAKER' ? 0.12 : 0), 0.2, 0.95),
    crossBias: clamp((p.style === 'PROLIFIC_WINGER' || p.style === 'OFFENSIVE_FB' ? 0.62 : 0.22) + (hasSkill('PINPOINT_CROSS') ? 0.22 : 0), 0.12, 0.94),
    dribbleSkillBias: clamp(dri * 0.68 + (hasSkill('DOUBLE_TOUCH') || hasSkill('STEP_OVER') ? 0.2 : 0), 0.15, 0.92),
    tacticalIQ: clamp(pos * 0.6 + def * 0.2 + pas * 0.2, 0.42, 0.98),
    reactionSpeed: clamp(0.48 + pos * 0.34 + p.ovr / 520, 0.45, 0.97),
    aerialAggression: clamp((p.heightCm - 165) / 42 * 0.45 + phy * 0.42 + (hasSkill('AERIAL_SUPERIORITY') ? 0.24 : 0), 0.2, 0.98),
    staminaDiscipline: clamp(0.45 + (p.attrs.sta / 100) * 0.35 + (p.style === 'ANCHOR_MAN' ? 0.15 : 0), 0.35, 0.95),
  };

  // Apply custom signature override for iconic players
  const override = SIGNATURE_PLAYER_OVERRIDES[p.id];
  if (override) {
    brain = { ...brain, ...override };
  }

  brainCache.set(cacheKey, brain);
  return brain;
}

const DIFF_IQ_MULT: Record<DifficultyLevel, number> = {
  BEGINNER: 0.62,
  EASY: 0.78,
  NORMAL: 0.94,
  HARD: 1.08,
  PRO: 1.22,
  LEGEND: 1.38,
};

export type CpuAdaptiveMentality = 'BALANCED' | 'ULTRA_ATTACK' | 'PARK_BUS';

/**
 * Dynamically shifts CPU tactical posture based on scoreline and match clock
 * so trailing AI presses fiercely and leading AI protects its box smartly.
 */
export function evaluateAdaptiveCpuMentality(
  cpuScore: number,
  userScore: number,
  matchProgress: number,
): CpuAdaptiveMentality {
  const diff = cpuScore - userScore;
  if (diff < 0 && matchProgress >= 0.55) return 'ULTRA_ATTACK';
  if (diff > 0 && matchProgress >= 0.78) return 'PARK_BUS';
  return 'BALANCED';
}

/**
 * Computes smart lateral goal aim (-1..1 across goalmouth) targeting the open post away from GK,
 * while yielding cleanly when the human player steers manually.
 */
export function computeSmartGoalCornerAimZ(
  gkZ: number,
  goalWidth: number,
  shooterShoStat: number,
  manualLateralInput: number,
  hasManualInput: boolean,
): number {
  const halfCorner = goalWidth * 0.44;
  if (hasManualInput) {
    const clampedManual = clamp(manualLateralInput, -1, 1);
    return clampedManual * halfCorner;
  }
  const openSide = gkZ >= 0 ? -1 : 1;
  const precision = clamp(0.45 + shooterShoStat * 0.44, 0.42, 0.92);
  return openSide * halfCorner * precision;
}

/**
 * Evaluate what the AI player with the ball should do right now,
 * driven by their own unique PlayerAIBrain + match context + opponent difficulty.
 */
export function evaluatePlayerOnBallDecision(
  brain: PlayerAIBrain,
  ctx: AIDecisionContext,
): AIDecisionResult | null {
  const iq = brain.tacticalIQ * DIFF_IQ_MULT[ctx.difficulty];
  const pers = brain.personality;
  const effectiveShootRange = pers.shootRange + (ctx.hasClearShotLane ? 3.5 : -2.0) + (iq - 0.8) * 4.5;

  const isLegend = ctx.difficulty === 'LEGEND';

  // 1) Shooting window — lethal clinical selection based on distance, clear lane, and player personality
  if (ctx.distToGoal < effectiveShootRange && !ctx.isInOwnHalf) {
    const closeness = clamp(1 - ctx.distToGoal / effectiveShootRange, 0, 1);
    const baseShootProb =
      (0.028 + closeness * 0.095 + pers.riskTaking * 0.028) *
      (ctx.hasClearShotLane ? (isLegend ? 1.95 : 1.45) : 0.65) *
      DIFF_IQ_MULT[ctx.difficulty];

    if (Math.random() < baseShootProb) {
      const useFinesse =
        isLegend && ctx.distToGoal > 12 && ctx.distToGoal < 28
          ? Math.random() < 0.68
          : Math.random() < brain.finesseBias && ctx.distToGoal > 9 && ctx.distToGoal < 26;
      const aimCorner = (Math.random() < 0.5 ? -1 : 1) * (isLegend ? 0.88 : 0.54 + iq * 0.34);
      const power = useFinesse
        ? clamp(0.54 + (ctx.distToGoal / 36) * 0.28, 0.48, 0.82)
        : clamp((isLegend ? 0.68 : 0.56) + (ctx.distToGoal / 34) * 0.32 + (Math.random() - 0.5) * 0.08, 0.54, 0.94);

      return {
        action: useFinesse ? 'SHOOT_FINESSE' : 'SHOOT_POWER',
        power,
        aimLateralOffset: aimCorner,
      };
    }
  }

  // 2) Early wing cross when wide in attacking third
  if (ctx.isWideZone && ctx.distToGoal < 30 && ctx.distToGoal > 10) {
    const crossProb = (0.014 + brain.crossBias * 0.042) * (ctx.isPressured ? 1.5 : 1.0) * DIFF_IQ_MULT[ctx.difficulty];
    if (Math.random() < crossProb) {
      return {
        action: 'CROSS',
        power: clamp(0.62 + Math.random() * 0.25, 0.56, 0.90),
        aimLateralOffset: 0,
      };
    }
  }

  // 3) Smart passing under pressure or tactical combination play
  const pressureUrgency = ctx.isPressured ? (isLegend ? 3.4 : 2.15) + brain.oneTouchBias * 0.9 : isLegend ? 1.4 : 1.0;
  const losingUrgency = ctx.scoreDiff < 0 ? 1.25 : 1.0;
  const passProb =
    (0.011 + pers.passBias * 0.022 + (ctx.isInOwnHalf ? 0.014 : 0)) *
    pressureUrgency *
    losingUrgency *
    (ctx.isCounterAttack ? 1.45 : 1.0) *
    DIFF_IQ_MULT[ctx.difficulty];

  if (Math.random() < passProb) {
    const throughChance =
      (ctx.isCounterAttack ? 0.68 : isLegend ? 0.60 : pers.riskTaking * 0.48) *
      (ctx.isInOwnHalf ? 0.55 : 1.22) *
      clamp(iq, 0.55, 1.15);
    const wantThrough = Math.random() < throughChance;

    return {
      action: wantThrough ? 'PASS_THROUGH' : 'PASS_SHORT',
      power: wantThrough ? clamp(0.58 + Math.random() * 0.26, 0.54, 0.88) : clamp(0.44 + Math.random() * 0.26, 0.38, 0.72),
      aimLateralOffset: (Math.random() - 0.5) * 0.45,
    };
  }

  // 4) Otherwise dribble according to the player's own flair & wing preference
  if (ctx.isWideZone && Math.random() < brain.cutInsideBias * 0.55) {
    return { action: 'DRIBBLE_CUT_IN', power: 0, aimLateralOffset: 0 };
  }
  return { action: 'DRIBBLE_FORWARD', power: 0, aimLateralOffset: 0 };
}

/** Decide how aggressively an AI defender steps to close down vs hold compact defensive shape */
export function computeDefenderPressScore(
  brain: PlayerAIBrain,
  distToBall: number,
  ownGoalDist: number,
  difficulty: DifficultyLevel,
): number {
  const diffMult = DIFF_IQ_MULT[difficulty];
  const dangerBoost = ownGoalDist < 22 ? 1.35 : ownGoalDist < 34 ? 1.12 : 0.92;
  return (18 + brain.personality.pressTendency * 18 + brain.tacticalIQ * 10) * diffMult * dangerBoost - distToBall;
}

/** Clear cached brains (e.g., if user modifies patches or squad heavily) */
export function clearPlayerAIBrainCache(): void {
  brainCache.clear();
}

export type PlayerRoleGroup = 'GK' | 'DEF' | 'MID' | 'FWD';

export function getPlayerRoleGroup(pos: PlayerProfile['position']): PlayerRoleGroup {
  if (pos === 'GK') return 'GK';
  if (pos === 'CB' || pos === 'LB' || pos === 'RB') return 'DEF';
  if (pos === 'CDM' || pos === 'CM' || pos === 'CAM') return 'MID';
  return 'FWD';
}

export interface RoleOnBallContext extends AIDecisionContext {
  roleGroup: PlayerRoleGroup;
  position: PlayerProfile['position'];
  gkOffLineDist: number;
  ownGoalDist: number;
}

/**
 * Striker / Winger AI (ST, LW, RW):
 * - Hunts clinical finishing windows (chip if GK rushed, finesse far post, power rocket close range)
 * - Cuts inside on preferred foot or delivers early whipped crosses from flanks
 * - Plays quick wall passes when surrounded inside tight defensive blocks
 */
export function evaluateStrikerAI(
  brain: PlayerAIBrain,
  ctx: RoleOnBallContext,
): AIDecisionResult | null {
  const isLegend = ctx.difficulty === 'LEGEND';
  const iq = brain.tacticalIQ * DIFF_IQ_MULT[ctx.difficulty];

  // Smart Chip / Lob finish when goalkeeper charges far off the line inside box area
  if (ctx.distToGoal < 22 && ctx.distToGoal > 7 && ctx.gkOffLineDist > 5.4 && ctx.hasClearShotLane) {
    if (Math.random() < (isLegend ? 0.35 : 0.16) * iq) {
      return {
        action: 'SHOOT_FINESSE',
        power: 0.44,
        aimLateralOffset: (Math.random() < 0.5 ? -1 : 1) * 0.65,
      };
    }
  }

  // Aggressive box finishing
  if (ctx.distToGoal < 20 && ctx.hasClearShotLane) {
    const finProb = (0.08 + (1 - ctx.distToGoal / 24) * 0.14) * DIFF_IQ_MULT[ctx.difficulty];
    if (Math.random() < finProb) {
      const useFinesse = ctx.distToGoal > 10.5 && Math.random() < Math.max(0.45, brain.finesseBias);
      return {
        action: useFinesse ? 'SHOOT_FINESSE' : 'SHOOT_POWER',
        power: useFinesse ? 0.60 : isLegend ? 0.78 : 0.68,
        aimLateralOffset: (Math.random() < 0.5 ? -1 : 1) * (isLegend ? 0.88 : 0.68),
      };
    }
  }

  // Wide winger cut-in & early cross decisions
  if (ctx.isWideZone && ctx.distToGoal < 28 && ctx.distToGoal > 11) {
    if (Math.random() < (0.024 + brain.crossBias * 0.045) * DIFF_IQ_MULT[ctx.difficulty]) {
      return { action: 'CROSS', power: 0.74, aimLateralOffset: 0 };
    }
  }

  // Double-teamed inside box -> quick cut-back / wall pass
  if (ctx.isPressured && ctx.distNearestOpp < 3.4) {
    return {
      action: Math.random() < 0.55 ? 'PASS_SHORT' : 'PASS_THROUGH',
      power: 0.48,
      aimLateralOffset: (Math.random() - 0.5) * 0.4,
    };
  }

  return evaluatePlayerOnBallDecision(brain, ctx);
}

/**
 * Midfielder AI (CAM, CM, CDM):
 * - Tempo controller & chance creator delivering laser through balls to sprinting strikers
 * - Fires long-range curlers/rockets only when completely unmarked outside the box
 * - Shields & recycles immediately under press to keep clean possession triangles
 */
export function evaluateMidfielderAI(
  brain: PlayerAIBrain,
  ctx: RoleOnBallContext,
): AIDecisionResult | null {
  const isLegend = ctx.difficulty === 'LEGEND';

  // CDM plays ultra-safe calm build-up; rarely shoots from distance
  if (ctx.position === 'CDM' && ctx.isPressured) {
    return {
      action: 'PASS_SHORT',
      power: 0.44,
      aimLateralOffset: (Math.random() - 0.5) * 0.5,
    };
  }

  // CAM / CM killer through-ball specialist in midfield & final third
  if (!ctx.isInOwnHalf && ctx.distToGoal > 18 && ctx.distToGoal < 44) {
    const throughBias = ctx.position === 'CAM' ? 0.075 : 0.048;
    if (Math.random() < throughBias * (ctx.isCounterAttack ? 1.8 : 1.0) * DIFF_IQ_MULT[ctx.difficulty]) {
      return {
        action: 'PASS_THROUGH',
        power: isLegend ? 0.72 : 0.64,
        aimLateralOffset: (Math.random() - 0.5) * 0.35,
      };
    }
  }

  // Unmarked edge-of-box screamer window
  if (ctx.distToGoal > 18 && ctx.distToGoal < 30 && ctx.hasClearShotLane && ctx.distNearestOpp > 4.6) {
    if (Math.random() < (ctx.position === 'CAM' ? 0.045 : 0.024) * DIFF_IQ_MULT[ctx.difficulty]) {
      const finesse = Math.random() < 0.55;
      return {
        action: finesse ? 'SHOOT_FINESSE' : 'SHOOT_POWER',
        power: finesse ? 0.68 : 0.80,
        aimLateralOffset: (Math.random() < 0.5 ? -1 : 1) * 0.74,
      };
    }
  }

  // Instant 1-touch release when pressed
  if (ctx.isPressured && Math.random() < (isLegend ? 0.72 : 0.38)) {
    return {
      action: ctx.isCounterAttack ? 'PASS_THROUGH' : 'PASS_SHORT',
      power: 0.46,
      aimLateralOffset: (Math.random() - 0.5) * 0.45,
    };
  }

  return evaluatePlayerOnBallDecision(brain, ctx);
}

/**
 * Defender AI (CB, LB, RB):
 * - No-nonsense clearance / safety pass when pressed near own penalty box
 * - Fullbacks overlap & whip crosses in the attacking third
 * - Center-backs stay calm on the ball and progress play cleanly to midfielders
 */
export function evaluateDefenderAI(
  brain: PlayerAIBrain,
  ctx: RoleOnBallContext,
): AIDecisionResult | null {
  const isFullback = ctx.position === 'LB' || ctx.position === 'RB';
  const isLegend = ctx.difficulty === 'LEGEND';

  // Danger zone near own goal -> clear/long safety pass immediately under pressure!
  if (ctx.ownGoalDist < 24 && (ctx.isPressured || ctx.distNearestOpp < 6.0)) {
    return {
      action: ctx.ownGoalDist < 16 ? 'CROSS' : 'PASS_SHORT',
      power: ctx.ownGoalDist < 16 ? 0.86 : 0.56,
      aimLateralOffset: ctx.isWideZone ? 0 : (Math.random() < 0.5 ? -0.6 : 0.6),
    };
  }

  // Attacking fullbacks whip dangerous crosses when pushed high on the wing
  if (isFullback && !ctx.isInOwnHalf && ctx.isWideZone && ctx.distToGoal < 32) {
    if (Math.random() < (0.042 + brain.crossBias * 0.04) * DIFF_IQ_MULT[ctx.difficulty]) {
      return { action: 'CROSS', power: 0.76, aimLateralOffset: 0 };
    }
  }

  // Calm center-back progression into midfield instead of reckless dribbling
  if (!isFullback && ctx.isInOwnHalf && Math.random() < (isLegend ? 0.45 : 0.14)) {
    return {
      action: 'PASS_SHORT',
      power: 0.48,
      aimLateralOffset: (Math.random() - 0.5) * 0.5,
    };
  }

  return evaluatePlayerOnBallDecision(brain, ctx);
}

/** Unified role-aware dispatcher calling the Striker, Midfielder, or Defender AI Brain */
export function evaluateRoleOnBallDecision(
  brain: PlayerAIBrain,
  ctx: RoleOnBallContext,
): AIDecisionResult | null {
  if (ctx.roleGroup === 'FWD') return evaluateStrikerAI(brain, ctx);
  if (ctx.roleGroup === 'MID') return evaluateMidfielderAI(brain, ctx);
  if (ctx.roleGroup === 'DEF') return evaluateDefenderAI(brain, ctx);
  return evaluatePlayerOnBallDecision(brain, ctx);
}

/** Off-ball movement offsets driven by each player's unique archetype & real-world habits */
export function computeArchetypeOffBallOffset(
  style: PlayingStyle,
  ballX: number,
  ballZ: number,
  halfL: number,
  halfW: number,
  attackDir: 1 | -1,
  teamHasBall: boolean,
  clockSec: number,
  slotIndex: number,
): { dx: number; dz: number; linePushBonus: number } {
  const wave = Math.sin(clockSec * 0.8 + slotIndex * 1.65);
  if (teamHasBall) {
    switch (style) {
      case 'GOAL_POACHER':
      case 'FOX_IN_BOX':
        return { dx: attackDir * (4.2 + wave * 2.2), dz: -ballZ * 0.25 + wave * 1.8, linePushBonus: 4.5 };
      case 'PROLIFIC_WINGER': {
        // Hug wide touchline on buildup, then slice diagonally inside near final third!
        const finalThird = ballX * attackDir > halfL * 0.35;
        return {
          dx: attackDir * (finalThird ? 3.8 : 2.2),
          dz: finalThird ? -Math.sign(ballZ || 1) * 3.8 : Math.sign(wave || 1) * (halfW * 0.14),
          linePushBonus: 2.5,
        };
      }
      case 'PLAYMAKER':
        // Drop cleanly into midfield pockets to receive & spray switches into space
        return { dx: -attackDir * 2.6, dz: -Math.sign(ballZ || 1) * 3.2 + wave * 1.6, linePushBonus: 0 };
      case 'HOLE_PLAYER':
        return { dx: attackDir * (3.6 + Math.max(0, wave) * 3.0), dz: wave * 2.5, linePushBonus: 3.0 };
      case 'BOX_TO_BOX':
        return { dx: attackDir * (2.4 + wave * 2.8), dz: wave * 2.2, linePushBonus: 1.5 };
      case 'OFFENSIVE_FB':
        return { dx: attackDir * (ballX * attackDir > -8 ? 5.2 : 1.5), dz: Math.sign(wave || 1) * 2.2, linePushBonus: 1.5 };
      case 'TARGET_MAN':
        return { dx: attackDir * 2.8, dz: -ballZ * 0.42, linePushBonus: 2.0 };
      case 'ANCHOR_MAN':
        return { dx: -attackDir * 3.8, dz: ballZ * 0.22, linePushBonus: -1.5 };
      default:
        return { dx: 0, dz: 0, linePushBonus: 0 };
    }
  } else {
    // Out of possession: DESTROYER steps out aggressively, BUILD_UP holds calm passing lanes
    switch (style) {
      case 'DESTROYER':
        return { dx: attackDir * 2.6, dz: 0, linePushBonus: 1.5 };
      case 'ANCHOR_MAN':
        return { dx: -attackDir * 1.8, dz: ballZ * 0.26, linePushBonus: -1.0 };
      case 'BUILD_UP':
        return { dx: -attackDir * 0.9, dz: ballZ * 0.16, linePushBonus: -0.5 };
      default:
        return { dx: 0, dz: 0, linePushBonus: 0 };
    }
  }
}

/** Smart Double-Press check: commit a second defender ONLY when ball enters danger or wing isolation */
export function shouldTriggerSmartDoublePress(
  ballDistOwnGoal: number,
  ballAbsZ: number,
  halfW: number,
  isCarrierNearBox: boolean,
  isLegendAI: boolean,
  userHoldingMatchUp: boolean,
): boolean {
  if (userHoldingMatchUp) return true;
  if (isCarrierNearBox && ballDistOwnGoal < 26) return true;
  const trappedOnWing = ballAbsZ > halfW * 0.56 && ballDistOwnGoal < 36;
  if (trappedOnWing) return true;
  return isLegendAI && ballDistOwnGoal < 38;
}

/** Smart AI Offside Trap check: backline steps up together when an opponent striker hovers near line */
export function shouldTriggerSmartOffsideTrap(
  ballX: number,
  ownHalfSign: -1 | 1,
  defenderLineX: number,
  hasOpponentHoveringOnLine: boolean,
  ballIsMovingForwardFast: boolean,
): boolean {
  if (!hasOpponentHoveringOnLine) return false;
  if (ballIsMovingForwardFast) return false; // Never step up when a runner is already breaking on a through-ball!
  const ballInMidOrOpp = ownHalfSign === -1 ? ballX > -6 : ballX < 6;
  const lineHighEnough = ownHalfSign === -1 ? defenderLineX > -24 : defenderLineX < 24;
  return ballInMidOrOpp && lineHighEnough;
}
