import { BALL_RADIUS, type PlayerProfile } from '../types/game';
import { normalizeAngleDiff, type PlayerBiomechanicalProfile } from './movementPhysics';

export type DribblingMode =
  | 'CLOSE_CONTROL'
  | 'NORMAL_RUN'
  | 'SPRINT_DRIBBLE'
  | 'AGILE_DRIBBLE'
  | 'PROTECTIVE_SHIELD'
  | 'DIRECTIONAL_DRIBBLE'
  | 'FIRST_TOUCH_DRIBBLE';

export type SkillPhase = 'NONE' | 'START' | 'EXECUTION' | 'RECOVERY';

export type ProSkillMoveId =
  | 'SINGLE_STEPOVER'
  | 'DOUBLE_STEPOVER'
  | 'REVERSE_STEPOVER'
  | 'BODY_FEINT'
  | 'SHOULDER_DROP'
  | 'BALL_ROLL_LEFT'
  | 'BALL_ROLL_RIGHT'
  | 'DRAG_BACK'
  | 'ROULETTE'
  | 'HEEL_TO_HEEL'
  | 'NUTMEG'
  | 'LA_CROQUETA'
  | 'ELASTICO'
  | 'REVERSE_ELASTICO'
  | 'CHOP_LEFT'
  | 'CHOP_RIGHT'
  | 'FAKE_SHOT'
  | 'FAKE_PASS'
  | 'STOP_AND_GO'
  | 'V_TURN'
  | 'L_TURN'
  | 'DRAG_PUSH'
  | 'OUTSIDE_FOOT_TOUCH'
  | 'INSIDE_FOOT_TOUCH'
  | 'DIRECTIONAL_BURST'
  | 'RAINBOW_FLICK'
  | 'SOMBRERO'
  | 'RABONA'
  | 'FLAIR_HEEL'
  | 'HEEL_CHOP'
  | 'DOUBLE_TOUCH'
  | 'STEP_OVER'
  | 'SCISSORS_BURST';

export const ALL_26_PRO_SKILLS: readonly ProSkillMoveId[] = [
  'SINGLE_STEPOVER',
  'DOUBLE_STEPOVER',
  'REVERSE_STEPOVER',
  'BODY_FEINT',
  'SHOULDER_DROP',
  'BALL_ROLL_LEFT',
  'BALL_ROLL_RIGHT',
  'DRAG_BACK',
  'ROULETTE',
  'HEEL_TO_HEEL',
  'NUTMEG',
  'LA_CROQUETA',
  'ELASTICO',
  'REVERSE_ELASTICO',
  'CHOP_LEFT',
  'CHOP_RIGHT',
  'FAKE_SHOT',
  'FAKE_PASS',
  'STOP_AND_GO',
  'V_TURN',
  'L_TURN',
  'DRAG_PUSH',
  'OUTSIDE_FOOT_TOUCH',
  'INSIDE_FOOT_TOUCH',
  'DIRECTIONAL_BURST',
  'RAINBOW_FLICK',
];

export interface SkillMoveSpec {
  id: ProSkillMoveId;
  labelEn: string;
  labelAr: string;
  duration: number;
  startRatio: number;
  execRatio: number;
  staminaCost: number;
  /** Minimum DRI recommended for consistent execution under pressure */
  skillThreshold: number;
  lateralFactor: number; // + right / - left relative to facing
  forwardFactor: number;
  loftVy: number;
  spinY: number;
  topspin: number;
  /** 1 = uses right/preferred right, -1 = left, 0 = context foot */
  footBias: 1 | -1 | 0;
  ballForwardImpulse: number;
  ballLateralImpulse: number;
}

export const SKILL_MOVE_SPECS: Record<ProSkillMoveId, SkillMoveSpec> = {
  SINGLE_STEPOVER: { id: 'SINGLE_STEPOVER', labelEn: 'Single Stepover', labelAr: 'ستب أوفر فردي', duration: 0.34, startRatio: 0.25, execRatio: 0.55, staminaCost: 2.2, skillThreshold: 55, lateralFactor: 0.42, forwardFactor: 0.92, loftVy: 0, spinY: 0, topspin: 0, footBias: 0, ballForwardImpulse: 7.4, ballLateralImpulse: 2.6 },
  DOUBLE_STEPOVER: { id: 'DOUBLE_STEPOVER', labelEn: 'Double Stepover', labelAr: 'ستب أوفر مزدوج', duration: 0.42, startRatio: 0.22, execRatio: 0.58, staminaCost: 3.1, skillThreshold: 66, lateralFactor: 0.48, forwardFactor: 0.94, loftVy: 0, spinY: 0, topspin: 0, footBias: 0, ballForwardImpulse: 8.2, ballLateralImpulse: 3.1 },
  REVERSE_STEPOVER: { id: 'REVERSE_STEPOVER', labelEn: 'Reverse Stepover', labelAr: 'ستب أوفر عكسي', duration: 0.36, startRatio: 0.24, execRatio: 0.56, staminaCost: 2.5, skillThreshold: 62, lateralFactor: -0.52, forwardFactor: 0.86, loftVy: 0, spinY: 0, topspin: 0, footBias: 0, ballForwardImpulse: 7.0, ballLateralImpulse: -3.2 },
  BODY_FEINT: { id: 'BODY_FEINT', labelEn: 'Body Feint', labelAr: 'تمويه جسم', duration: 0.34, startRatio: 0.24, execRatio: 0.54, staminaCost: 2.2, skillThreshold: 52, lateralFactor: 0.62, forwardFactor: 0.88, loftVy: 0, spinY: 0, topspin: 0, footBias: 0, ballForwardImpulse: 7.8, ballLateralImpulse: 3.8 },
  SHOULDER_DROP: { id: 'SHOULDER_DROP', labelEn: 'Shoulder Drop', labelAr: 'تخفيض الكتف', duration: 0.32, startRatio: 0.25, execRatio: 0.52, staminaCost: 2.0, skillThreshold: 54, lateralFactor: -0.58, forwardFactor: 0.90, loftVy: 0, spinY: 0, topspin: 0, footBias: 0, ballForwardImpulse: 8.0, ballLateralImpulse: -3.6 },
  BALL_ROLL_LEFT: { id: 'BALL_ROLL_LEFT', labelEn: 'Ball Roll Left', labelAr: 'سحب بالقدم يسار', duration: 0.30, startRatio: 0.20, execRatio: 0.60, staminaCost: 1.8, skillThreshold: 50, lateralFactor: -0.92, forwardFactor: 0.38, loftVy: 0, spinY: -4, topspin: 0, footBias: 1, ballForwardImpulse: 3.2, ballLateralImpulse: -6.4 },
  BALL_ROLL_RIGHT: { id: 'BALL_ROLL_RIGHT', labelEn: 'Ball Roll Right', labelAr: 'سحب بالقدم يمين', duration: 0.30, startRatio: 0.20, execRatio: 0.60, staminaCost: 1.8, skillThreshold: 50, lateralFactor: 0.92, forwardFactor: 0.38, loftVy: 0, spinY: 4, topspin: 0, footBias: -1, ballForwardImpulse: 3.2, ballLateralImpulse: 6.4 },
  DRAG_BACK: { id: 'DRAG_BACK', labelEn: 'Drag Back', labelAr: 'سحب للخلف', duration: 0.38, startRatio: 0.22, execRatio: 0.56, staminaCost: 2.6, skillThreshold: 60, lateralFactor: 0.45, forwardFactor: -0.78, loftVy: 0, spinY: 0, topspin: -3, footBias: 0, ballForwardImpulse: -5.4, ballLateralImpulse: 2.4 },
  ROULETTE: { id: 'ROULETTE', labelEn: '360° Roulette', labelAr: 'دوران 360 روليت', duration: 0.44, startRatio: 0.20, execRatio: 0.60, staminaCost: 3.4, skillThreshold: 72, lateralFactor: 0.28, forwardFactor: 0.96, loftVy: 0.4, spinY: 6, topspin: 0, footBias: 0, ballForwardImpulse: 8.6, ballLateralImpulse: 1.8 },
  HEEL_TO_HEEL: { id: 'HEEL_TO_HEEL', labelEn: 'Heel-to-Heel Flick', labelAr: 'كعب-إلى-كعب', duration: 0.34, startRatio: 0.24, execRatio: 0.54, staminaCost: 2.8, skillThreshold: 68, lateralFactor: 0.08, forwardFactor: 1.15, loftVy: 0.6, spinY: 0, topspin: 2, footBias: 0, ballForwardImpulse: 10.2, ballLateralImpulse: 0.4 },
  NUTMEG: { id: 'NUTMEG', labelEn: 'Nutmeg', labelAr: 'كوبري', duration: 0.34, startRatio: 0.22, execRatio: 0.56, staminaCost: 3.0, skillThreshold: 76, lateralFactor: 0.06, forwardFactor: 1.12, loftVy: 0.2, spinY: 0, topspin: 3, footBias: 0, ballForwardImpulse: 9.8, ballLateralImpulse: 0.3 },
  LA_CROQUETA: { id: 'LA_CROQUETA', labelEn: 'La Croqueta', labelAr: 'لا كروكيتا (دابل تاتش)', duration: 0.36, startRatio: 0.22, execRatio: 0.56, staminaCost: 2.8, skillThreshold: 68, lateralFactor: 0.64, forwardFactor: 0.86, loftVy: 0, spinY: 0, topspin: 0, footBias: 0, ballForwardImpulse: 7.4, ballLateralImpulse: 4.5 },
  ELASTICO: { id: 'ELASTICO', labelEn: 'Elastico', labelAr: 'إيلاستيكو', duration: 0.38, startRatio: 0.22, execRatio: 0.56, staminaCost: 3.5, skillThreshold: 80, lateralFactor: -0.72, forwardFactor: 0.90, loftVy: 0, spinY: -8, topspin: 0, footBias: 1, ballForwardImpulse: 7.8, ballLateralImpulse: -4.9 },
  REVERSE_ELASTICO: { id: 'REVERSE_ELASTICO', labelEn: 'Reverse Elastico', labelAr: 'إيلاستيكو عكسي', duration: 0.38, startRatio: 0.22, execRatio: 0.56, staminaCost: 3.5, skillThreshold: 82, lateralFactor: 0.72, forwardFactor: 0.90, loftVy: 0, spinY: 8, topspin: 0, footBias: -1, ballForwardImpulse: 7.8, ballLateralImpulse: 4.9 },
  CHOP_LEFT: { id: 'CHOP_LEFT', labelEn: 'Chop Left', labelAr: 'قطع بالقدم يسار', duration: 0.34, startRatio: 0.24, execRatio: 0.54, staminaCost: 2.5, skillThreshold: 64, lateralFactor: -0.88, forwardFactor: 0.45, loftVy: 0, spinY: 0, topspin: 0, footBias: 1, ballForwardImpulse: 3.8, ballLateralImpulse: -6.2 },
  CHOP_RIGHT: { id: 'CHOP_RIGHT', labelEn: 'Chop Right', labelAr: 'قطع بالقدم يمين', duration: 0.34, startRatio: 0.24, execRatio: 0.54, staminaCost: 2.5, skillThreshold: 64, lateralFactor: 0.88, forwardFactor: 0.45, loftVy: 0, spinY: 0, topspin: 0, footBias: -1, ballForwardImpulse: 3.8, ballLateralImpulse: 6.2 },
  FAKE_SHOT: { id: 'FAKE_SHOT', labelEn: 'Fake Shot', labelAr: 'تسديدة وهمية', duration: 0.36, startRatio: 0.28, execRatio: 0.52, staminaCost: 2.6, skillThreshold: 58, lateralFactor: 0.78, forwardFactor: 0.66, loftVy: 0, spinY: 0, topspin: 0, footBias: 0, ballForwardImpulse: 5.5, ballLateralImpulse: 5.2 },
  FAKE_PASS: { id: 'FAKE_PASS', labelEn: 'Fake Pass', labelAr: 'تمريرة وهمية', duration: 0.34, startRatio: 0.26, execRatio: 0.54, staminaCost: 2.2, skillThreshold: 56, lateralFactor: -0.74, forwardFactor: 0.70, loftVy: 0, spinY: 0, topspin: 0, footBias: 0, ballForwardImpulse: 5.8, ballLateralImpulse: -4.8 },
  STOP_AND_GO: { id: 'STOP_AND_GO', labelEn: 'Stop and Go', labelAr: 'توقف وانطلاقة', duration: 0.36, startRatio: 0.30, execRatio: 0.50, staminaCost: 2.6, skillThreshold: 58, lateralFactor: 0.12, forwardFactor: 1.18, loftVy: 0, spinY: 0, topspin: 0, footBias: 0, ballForwardImpulse: 10.6, ballLateralImpulse: 0.8 },
  V_TURN: { id: 'V_TURN', labelEn: 'V-Turn', labelAr: 'دوران حرف V', duration: 0.38, startRatio: 0.24, execRatio: 0.56, staminaCost: 2.7, skillThreshold: 68, lateralFactor: -0.68, forwardFactor: -0.45, loftVy: 0, spinY: 0, topspin: 0, footBias: 1, ballForwardImpulse: -3.4, ballLateralImpulse: 4.8 },
  L_TURN: { id: 'L_TURN', labelEn: 'L-Turn', labelAr: 'دوران حرف L', duration: 0.38, startRatio: 0.24, execRatio: 0.56, staminaCost: 2.7, skillThreshold: 68, lateralFactor: 0.85, forwardFactor: -0.35, loftVy: 0, spinY: 0, topspin: 0, footBias: -1, ballForwardImpulse: -2.8, ballLateralImpulse: -5.4 },
  DRAG_PUSH: { id: 'DRAG_PUSH', labelEn: 'Drag Push', labelAr: 'سحب ودفع للأمام', duration: 0.34, startRatio: 0.24, execRatio: 0.56, staminaCost: 2.4, skillThreshold: 62, lateralFactor: 0.44, forwardFactor: 0.96, loftVy: 0, spinY: 0, topspin: 0, footBias: 0, ballForwardImpulse: 8.6, ballLateralImpulse: 2.8 },
  OUTSIDE_FOOT_TOUCH: { id: 'OUTSIDE_FOOT_TOUCH', labelEn: 'Outside-Foot Touch', labelAr: 'لمسة بوجه القدم الخارجي', duration: 0.30, startRatio: 0.20, execRatio: 0.58, staminaCost: 2.0, skillThreshold: 60, lateralFactor: 0.58, forwardFactor: 0.92, loftVy: 0.25, spinY: 7, topspin: 0, footBias: 1, ballForwardImpulse: 8.0, ballLateralImpulse: 3.6 },
  INSIDE_FOOT_TOUCH: { id: 'INSIDE_FOOT_TOUCH', labelEn: 'Inside-Foot Touch', labelAr: 'لمسة بباطن القدم', duration: 0.28, startRatio: 0.20, execRatio: 0.58, staminaCost: 1.8, skillThreshold: 54, lateralFactor: -0.56, forwardFactor: 0.92, loftVy: 0, spinY: -5, topspin: 0, footBias: 1, ballForwardImpulse: 7.8, ballLateralImpulse: -3.4 },
  DIRECTIONAL_BURST: { id: 'DIRECTIONAL_BURST', labelEn: 'Directional Burst', labelAr: 'انفجار اتجاهي سريع', duration: 0.32, startRatio: 0.20, execRatio: 0.58, staminaCost: 3.0, skillThreshold: 62, lateralFactor: 0.32, forwardFactor: 1.16, loftVy: 0.15, spinY: 0, topspin: 0, footBias: 0, ballForwardImpulse: 10.4, ballLateralImpulse: 2.2 },
  RAINBOW_FLICK: { id: 'RAINBOW_FLICK', labelEn: 'Rainbow Flick', labelAr: 'رينبو فليك', duration: 0.44, startRatio: 0.25, execRatio: 0.55, staminaCost: 4.4, skillThreshold: 80, lateralFactor: 0.0, forwardFactor: 1.04, loftVy: 7.6, spinY: 0, topspin: -10, footBias: 1, ballForwardImpulse: 10.5, ballLateralImpulse: 0 },
  SOMBRERO: { id: 'SOMBRERO', labelEn: 'Sombrero Flick', labelAr: 'سومبريرو', duration: 0.38, startRatio: 0.24, execRatio: 0.56, staminaCost: 3.4, skillThreshold: 78, lateralFactor: 0.18, forwardFactor: 0.96, loftVy: 6.2, spinY: 0, topspin: -6, footBias: 0, ballForwardImpulse: 8.8, ballLateralImpulse: 1.0 },
  RABONA: { id: 'RABONA', labelEn: 'Rabona Feint', labelAr: 'رابونا استعراضية', duration: 0.44, startRatio: 0.24, execRatio: 0.54, staminaCost: 3.6, skillThreshold: 82, lateralFactor: 0.48, forwardFactor: 0.92, loftVy: 0.9, spinY: 16, topspin: 0, footBias: 1, ballForwardImpulse: 8.2, ballLateralImpulse: 3.2 },
  FLAIR_HEEL: { id: 'FLAIR_HEEL', labelEn: 'Flair Heel', labelAr: 'كعب طائر', duration: 0.38, startRatio: 0.22, execRatio: 0.56, staminaCost: 3.2, skillThreshold: 75, lateralFactor: 0.15, forwardFactor: 1.05, loftVy: 3.1, spinY: 0, topspin: -5, footBias: 0, ballForwardImpulse: 9.0, ballLateralImpulse: 1.2 },
  HEEL_CHOP: { id: 'HEEL_CHOP', labelEn: 'Heel Chop', labelAr: 'كعب قاطع', duration: 0.34, startRatio: 0.24, execRatio: 0.54, staminaCost: 2.7, skillThreshold: 68, lateralFactor: -0.84, forwardFactor: 0.56, loftVy: 0, spinY: 0, topspin: 0, footBias: 0, ballForwardImpulse: 4.8, ballLateralImpulse: -5.8 },
  DOUBLE_TOUCH: { id: 'DOUBLE_TOUCH', labelEn: 'Double Touch', labelAr: 'دبل تاتش', duration: 0.36, startRatio: 0.22, execRatio: 0.56, staminaCost: 2.8, skillThreshold: 66, lateralFactor: 0.62, forwardFactor: 0.88, loftVy: 0, spinY: 0, topspin: 0, footBias: 0, ballForwardImpulse: 7.8, ballLateralImpulse: 4.2 },
  STEP_OVER: { id: 'STEP_OVER', labelEn: 'Stepover', labelAr: 'ستب أوفر', duration: 0.34, startRatio: 0.24, execRatio: 0.54, staminaCost: 2.5, skillThreshold: 58, lateralFactor: 0.45, forwardFactor: 0.94, loftVy: 0, spinY: 0, topspin: 0, footBias: 0, ballForwardImpulse: 7.8, ballLateralImpulse: 2.8 },
  SCISSORS_BURST: { id: 'SCISSORS_BURST', labelEn: 'Scissors Burst', labelAr: 'مقصية سريعة', duration: 0.42, startRatio: 0.22, execRatio: 0.56, staminaCost: 3.2, skillThreshold: 70, lateralFactor: 0.38, forwardFactor: 1.06, loftVy: 0, spinY: 0, topspin: 0, footBias: 0, ballForwardImpulse: 9.2, ballLateralImpulse: 2.4 },
};

export interface SkillExecutionOutcome {
  spec: SkillMoveSpec;
  success: boolean;
  /** True if weak player/low stamina fumbled the touch */
  fumbled: boolean;
  usedFoot: 1 | -1; // 1 = right, -1 = left
  playerVx: number;
  playerVz: number;
  ballVx: number;
  ballVy: number;
  ballVz: number;
  ballSpinY: number;
  ballTopspin: number;
  detachesBall: boolean;
  touchCooldown: number;
  targetYaw: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Determine active DribblingMode from player context, input modifiers, and speed.
 */
export function resolveDribblingMode(opts: {
  closeControlHeld: boolean;
  sprintHeld: boolean;
  speed: number;
  nearestOppDist: number;
  firstTouchTimer: number;
  stickMag: number;
}): DribblingMode {
  if (opts.firstTouchTimer > 0) return 'FIRST_TOUCH_DRIBBLE';
  if (opts.closeControlHeld && opts.nearestOppDist < 3.4) return 'PROTECTIVE_SHIELD';
  if (opts.closeControlHeld) return 'CLOSE_CONTROL';
  if (opts.sprintHeld && opts.speed > 7.2) return 'SPRINT_DRIBBLE';
  if (opts.stickMag > 0.15 && opts.stickMag < 0.62) return 'AGILE_DRIBBLE';
  if (opts.stickMag >= 0.62 && opts.nearestOppDist < 4.5) return 'DIRECTIONAL_DRIBBLE';
  return 'NORMAL_RUN';
}

/**
 * Compute phase (`START` -> `EXECUTION` -> `RECOVERY`) from remaining skillTimer / duration.
 */
export function getSkillMovePhase(skillId: ProSkillMoveId, remainingTimer: number): SkillPhase {
  if (remainingTimer <= 0) return 'NONE';
  const spec = SKILL_MOVE_SPECS[skillId];
  const progress = clamp(1 - remainingTimer / spec.duration, 0, 1);
  if (progress < spec.startRatio) return 'START';
  if (progress < spec.startRatio + spec.execRatio) return 'EXECUTION';
  return 'RECOVERY';
}

/**
 * Resolve which foot executes a move or kick naturally based on preferred foot, turn direction, and lateral ball offset.
 */
export function chooseKickFoot(
  preferredFoot: 'R' | 'L',
  turnDeltaRad: number,
  footBias: 1 | -1 | 0 = 0,
  ballLocalRightOffset?: number,
): { foot: 1 | -1; isWeakFoot: boolean } {
  const pref: 1 | -1 = preferredFoot === 'L' ? -1 : 1;
  if (footBias !== 0) {
    return { foot: footBias, isWeakFoot: footBias !== pref };
  }
  // When ball sits clearly outside center on left/right side of body, strike with the natural side boot
  if (ballLocalRightOffset !== undefined && Math.abs(ballLocalRightOffset) > 0.16) {
    const naturalFoot: 1 | -1 = ballLocalRightOffset > 0 ? 1 : -1;
    return { foot: naturalFoot, isWeakFoot: naturalFoot !== pref };
  }
  // Sharp turns (> 40 deg) toward a side naturally use the opposite/outside foot unless strongly preferred
  if (Math.abs(turnDeltaRad) > 0.72) {
    const contextFoot: 1 | -1 = turnDeltaRad > 0 ? -1 : 1;
    return { foot: contextFoot, isWeakFoot: contextFoot !== pref };
  }
  return { foot: pref, isWeakFoot: false };
}

/**
 * Execute any of the 26+ skill moves physically:
 * - Validates ball control, balance, agility, stamina & defender pressure
 * - Weak/exhausted players risk heavy over-touch or fumble instead of guaranteed success
 * - Applies true velocity impulse to ball & player (ZERO ball teleportation)
 */
export function executeProSkillMove(params: {
  skillId: ProSkillMoveId;
  profile: PlayerProfile;
  phys: PlayerBiomechanicalProfile;
  playerYaw: number;
  desireDirX: number;
  desireDirZ: number;
  sideSign: 1 | -1;
  staminaPct: number;
  nearestDefenderDist: number;
  randomRoll?: number; // 0..1 optional deterministic seed for testing
}): SkillExecutionOutcome {
  const spec = SKILL_MOVE_SPECS[params.skillId];
  const dri = params.profile.attrs.dri;
  const roll = params.randomRoll ?? Math.random();

  const desiredYaw = Math.atan2(params.desireDirX, params.desireDirZ);
  const turnDiff = normalizeAngleDiff(desiredYaw, params.playerYaw);
  const { foot, isWeakFoot } = chooseKickFoot(params.profile.preferredFoot, turnDiff, spec.footBias);

  // Success probability scales cleanly with DRI vs skill difficulty, fatigue, balance, and pressure
  const driDelta = (dri - spec.skillThreshold) / 40;
  const pressurePenalty = params.nearestDefenderDist < 2.2 ? 0.16 : params.nearestDefenderDist < 3.5 ? 0.07 : 0;
  const fatiguePenalty = params.staminaPct < 30 ? 0.22 : params.staminaPct < 50 ? 0.08 : 0;
  const weakFootPenalty = isWeakFoot ? (1 - params.phys.weakFootAbility) * 0.24 : 0;

  const consistency = clamp(
    0.72 + driDelta * 0.22 + params.phys.balanceStability * 0.12 - pressurePenalty - fatiguePenalty - weakFootPenalty,
    0.28,
    0.98,
  );
  const fumbled = roll > consistency;

  // Orthonormal forward + right basis around player heading
  const fx = params.desireDirX;
  const fz = params.desireDirZ;
  const rx = fz;
  const rz = -fx;

  const latSign = spec.footBias !== 0 ? 1 : params.sideSign;
  const agilityScale = 0.88 + params.phys.touchTightness * 0.24;
  const dribbleSpeedFactor = fumbled ? 0.72 : agilityScale;

  const playerVx = (fx * spec.forwardFactor + rx * spec.lateralFactor * latSign) * 8.4 * dribbleSpeedFactor;
  const playerVz = (fz * spec.forwardFactor + rz * spec.lateralFactor * latSign) * 8.4 * dribbleSpeedFactor;

  // Ball receives physical impulse (never teleports!) — fumbles push the ball slightly too far ahead
  const ballBurstScale = (fumbled ? 1.28 : 1.0) * (0.90 + params.phys.touchTightness * 0.18);
  const ballVx = (fx * spec.ballForwardImpulse + rx * spec.ballLateralImpulse * latSign) * ballBurstScale;
  const ballVz = (fz * spec.ballForwardImpulse + rz * spec.ballLateralImpulse * latSign) * ballBurstScale;
  const ballVy = spec.loftVy * (fumbled ? 0.65 : 1.0);

  // Lofted/aerial tricks & burst moves detach ball physically into open space briefly
  const detachesBall =
    spec.loftVy > 1.2 ||
    spec.id === 'STOP_AND_GO' ||
    spec.id === 'HEEL_TO_HEEL' ||
    spec.id === 'NUTMEG' ||
    spec.id === 'DIRECTIONAL_BURST' ||
    fumbled;

  return {
    spec,
    success: !fumbled,
    fumbled,
    usedFoot: foot,
    playerVx,
    playerVz,
    ballVx,
    ballVy,
    ballVz,
    ballSpinY: spec.spinY * latSign,
    ballTopspin: spec.topspin,
    detachesBall,
    touchCooldown: detachesBall ? (fumbled ? 0.34 : 0.22) : 0.08,
    targetYaw: Math.atan2(playerVx || fx, playerVz || fz),
  };
}

/**
 * Unattached Dribbling Physics:
 * Computes the physical target pocket & spring-damper velocity/position of the ball in front of
 * the dribbling player's active foot without freezing the ball statically to the boot.
 */
export function solveUnattachedDribbleStep(params: {
  ballX: number;
  ballZ: number;
  ballVx: number;
  ballVz: number;
  ownerX: number;
  ownerZ: number;
  ownerVx: number;
  ownerVz: number;
  ownerYaw: number;
  animPhase: number;
  phys: PlayerBiomechanicalProfile;
  mode: DribblingMode;
  nearestOppX?: number | null;
  nearestOppZ?: number | null;
  /** PES-style ball-to-foot separation multiplier (default 1.36 for natural unattached dribbling) */
  separationScale?: number;
  dt: number;
}): {
  x: number;
  z: number;
  vx: number;
  vz: number;
  separationDist: number;
  shieldBiasSide: number;
} {
  const speed = Math.hypot(params.ownerVx, params.ownerVz);
  const fwdX = Math.sin(params.ownerYaw);
  const fwdZ = Math.cos(params.ownerYaw);
  const rightX = Math.cos(params.ownerYaw);
  const rightZ = -Math.sin(params.ownerYaw);
  const sepScale = clamp(params.separationScale ?? 1.36, 0.85, 1.85);

  // Stride-synced tap cadence creates natural small pushes forward while dribbling
  const strideTap = Math.max(0, Math.sin(params.animPhase * 2));
  const controlGapPenalty = (1 - params.phys.touchTightness) * 0.28;

  let baseDist = BALL_RADIUS + 0.42;
  let tapAmplitude = 0.14;
  let tetherStiffness = 20 + params.phys.touchTightness * 9;

  if (params.mode === 'CLOSE_CONTROL' || params.mode === 'PROTECTIVE_SHIELD') {
    baseDist = BALL_RADIUS + 0.30 * Math.min(1.25, sepScale * 0.85) + controlGapPenalty * 0.48;
    tapAmplitude = 0.06 * sepScale;
    tetherStiffness = 27 + params.phys.touchTightness * 11;
  } else if (params.mode === 'SPRINT_DRIBBLE') {
    baseDist = BALL_RADIUS + 0.72 * sepScale + controlGapPenalty * 1.25;
    tapAmplitude = (0.28 + controlGapPenalty * 0.44) * sepScale;
    tetherStiffness = Math.max(9.5, (14 + params.phys.touchTightness * 7) / Math.max(1, sepScale * 0.88));
  } else if (params.mode === 'AGILE_DRIBBLE' || params.mode === 'DIRECTIONAL_DRIBBLE') {
    baseDist = BALL_RADIUS + 0.40 * sepScale * 0.92 + controlGapPenalty * 0.65;
    tapAmplitude = 0.12 * sepScale;
    tetherStiffness = 22 + params.phys.touchTightness * 9;
  } else {
    // NORMAL_RUN scales smoothly with current speed and separation scale
    const speedT = clamp(speed / Math.max(1, params.phys.sprintSpeed), 0, 1);
    baseDist = BALL_RADIUS + (0.38 + speedT * 0.38) * sepScale + controlGapPenalty * (0.45 + speedT * 0.68);
    tapAmplitude = (0.09 + speedT * 0.20) * sepScale;
    tetherStiffness = Math.max(10.5, 22 - speedT * 6.5 + params.phys.touchTightness * 8);
  }

  // Protective shielding places ball subtly on the side OPPOSITE the pressing defender!
  let shieldBiasSide = 0;
  if (
    params.nearestOppX !== undefined &&
    params.nearestOppX !== null &&
    params.nearestOppZ !== undefined &&
    params.nearestOppZ !== null
  ) {
    const ox = params.nearestOppX - params.ownerX;
    const oz = params.nearestOppZ - params.ownerZ;
    const oppDist = Math.hypot(ox, oz);
    if (oppDist < 3.4) {
      const oppRightDot = ox * rightX + oz * rightZ;
      const shieldStrength = params.mode === 'PROTECTIVE_SHIELD' ? 0.38 : 0.19;
      shieldBiasSide = oppRightDot >= 0 ? -shieldStrength : shieldStrength;
    }
  }

  const footTap = Math.sin(params.animPhase) * (0.11 * Math.min(1.4, sepScale));
  const targetOffsetDist = baseDist + strideTap * tapAmplitude;
  const targetX = params.ownerX + fwdX * targetOffsetDist + rightX * (shieldBiasSide + footTap);
  const targetZ = params.ownerZ + fwdZ * targetOffsetDist + rightZ * (shieldBiasSide + footTap);

  // Smooth spring-damper catch-up (never hard-locks position to owner boot)
  const blend = 1 - Math.exp(-tetherStiffness * params.dt);
  const nextX = params.ballX + (targetX - params.ballX) * blend;
  const nextZ = params.ballZ + (targetZ - params.ballZ) * blend;

  const invDt = 1 / Math.max(0.008, params.dt);
  const nextVx = (nextX - params.ballX) * invDt;
  const nextVz = (nextZ - params.ballZ) * invDt;
  const separationDist = Math.hypot(nextX - params.ownerX, nextZ - params.ownerZ);

  return {
    x: nextX,
    z: nextZ,
    vx: nextVx,
    vz: nextVz,
    separationDist,
    shieldBiasSide,
  };
}

export interface FirstTouchInput {
  incomingVx: number;
  incomingVz: number;
  incomingY: number;
  playerYaw: number;
  desireDirX: number;
  desireDirZ: number;
  hasMoveInput: boolean;
  phys: PlayerBiomechanicalProfile;
  isIntendedReceiver: boolean;
  nearestDefenderDist: number;
  preferredFoot: 'R' | 'L';
  sprintHeld?: boolean;
  closeControlHeld?: boolean;
  ballLocalRightOffset?: number;
  randomRoll?: number;
}

export interface FirstTouchOutcome {
  /** 0..1 trap cleanliness (higher = softer dead-stop / directional push) */
  cushionQuality: number;
  bobble: boolean;
  heavyTouch: boolean;
  usedFoot: 1 | -1;
  residualVx: number;
  residualVz: number;
  touchCooldown: number;
  recommendedAnim: 'CTRL_RECEIVE_GROUND' | 'CTRL_RECEIVE_AIR' | 'CTRL_CUSHION' | 'CTRL_TOUCH_LEFT' | 'CTRL_TOUCH_RIGHT' | 'CTRL_TRAP';
}

/**
 * Contextual First-Touch Control Evaluator:
 * Computes trap outcome based on ball speed, height, player body orientation, sprint/close-control intent, skill, and defender pressure.
 */
export function evaluateFirstTouchControl(input: FirstTouchInput): FirstTouchOutcome {
  const ballSpeed = Math.hypot(input.incomingVx, input.incomingVz);
  const speedStress = clamp((ballSpeed - 8) / 22, 0, 1);
  const heightStress = clamp((input.incomingY - 0.35) / 1.35, 0, 1);
  const pressureStress = input.nearestDefenderDist < 1.8 ? 0.34 : input.nearestDefenderDist < 3.0 ? 0.16 : 0;

  const desireYaw = input.hasMoveInput ? Math.atan2(input.desireDirX, input.desireDirZ) : input.playerYaw;
  const turnDiff = normalizeAngleDiff(desireYaw, input.playerYaw);
  const { foot, isWeakFoot } = chooseKickFoot(input.preferredFoot, turnDiff, 0, input.ballLocalRightOffset);

  const fwdX = Math.sin(input.playerYaw);
  const fwdZ = Math.cos(input.playerYaw);
  const inDirX = ballSpeed > 0.2 ? input.incomingVx / ballSpeed : fwdX;
  const inDirZ = ballSpeed > 0.2 ? input.incomingVz / ballSpeed : fwdZ;
  // Running cleanly onto a forward pass aligned with exit lane vs awkward cross-body twist
  const runningOntoBall =
    ballSpeed > 2.5 &&
    input.hasMoveInput &&
    inDirX * input.desireDirX + inDirZ * input.desireDirZ > 0.55 &&
    Math.abs(turnDiff) < 0.72;
  const sharpTurnPenalty =
    Math.abs(turnDiff) > 1.05 ? clamp((Math.abs(turnDiff) - 1.05) / 2.1, 0, 1) * 0.15 : 0;

  const intendedBonus = input.isIntendedReceiver ? 0.22 : 0;
  const closeControlBonus = input.closeControlHeld ? 0.12 : 0;
  const sprintKnockPenalty = input.sprintHeld && !input.closeControlHeld ? 0.14 : 0;
  const weakPenalty = isWeakFoot ? (1 - input.phys.weakFootAbility) * 0.18 : 0;

  const cushionQuality = clamp(
    input.phys.firstTouchCushion +
      intendedBonus +
      closeControlBonus -
      speedStress * 0.26 -
      heightStress * 0.18 -
      pressureStress -
      sharpTurnPenalty -
      sprintKnockPenalty -
      weakPenalty,
    0.22,
    0.97,
  );

  const roll = input.randomRoll ?? Math.random();
  const bobble = !input.isIntendedReceiver && cushionQuality < 0.44 && roll < 0.42;
  const heavyTouch =
    cushionQuality < 0.58 ||
    (input.sprintHeld && !input.closeControlHeld && ballSpeed > 11) ||
    (ballSpeed > 22 && input.phys.touchTightness < 0.68);

  // Directional first touch nudges ball smoothly into player's chosen exit lane (sprint knock-on vs tight close trap)
  const cushionRetention = input.closeControlHeld
    ? 1 - cushionQuality * 0.94
    : runningOntoBall && input.sprintHeld
    ? 1 - cushionQuality * 0.62
    : 1 - cushionQuality * 0.88;
  const exitBoost = !input.hasMoveInput
    ? 0.20
    : input.closeControlHeld
    ? 0.65 + cushionQuality * 0.75
    : input.sprintHeld
    ? 2.8 + cushionQuality * 2.4
    : 1.2 + cushionQuality * 2.2;
  const residualVx = input.incomingVx * cushionRetention + (input.hasMoveInput ? input.desireDirX * exitBoost : 0);
  const residualVz = input.incomingVz * cushionRetention + (input.hasMoveInput ? input.desireDirZ * exitBoost : 0);

  let recommendedAnim: FirstTouchOutcome['recommendedAnim'] = 'CTRL_RECEIVE_GROUND';
  if (input.incomingY > 0.72) recommendedAnim = 'CTRL_RECEIVE_AIR';
  else if (Math.abs(turnDiff) > 0.6) recommendedAnim = turnDiff > 0 ? 'CTRL_TOUCH_LEFT' : 'CTRL_TOUCH_RIGHT';
  else if (cushionQuality > 0.78) recommendedAnim = 'CTRL_CUSHION';
  else if (heavyTouch) recommendedAnim = 'CTRL_TRAP';

  return {
    cushionQuality,
    bobble,
    heavyTouch,
    usedFoot: foot,
    residualVx,
    residualVz,
    touchCooldown: bobble ? 0.24 : input.isIntendedReceiver ? (input.sprintHeld ? 0.14 : 0.06) : 0.11,
    recommendedAnim,
  };
}

export interface KickQualityInput {
  profile: PlayerProfile;
  phys: PlayerBiomechanicalProfile;
  playerVx: number;
  playerVz: number;
  playerYaw: number;
  kickDirX: number;
  kickDirZ: number;
  ballDistFromPlayer: number;
  ballHeight: number;
  nearestDefenderDist: number;
  chargePower: number;
  windupRatio: number; // 0..1 preparation backswing
  ballLocalRightOffset?: number;
}

export interface KickQualityFactors {
  powerMult: number;
  accuracyMult: number; // higher = tighter dispersion
  dispersionRad: number;
  usedFoot: 1 | -1;
  isWeakFoot: boolean;
  isOffBalance: boolean;
}

/**
 * Physical Kick Quality Calculator:
 * Evaluates power & precision from attributes, balance, speed, weak foot, ball height/dist, defender pressure & preparation!
 */
export function computeKickQualityFactors(input: KickQualityInput): KickQualityFactors {
  const kickYaw = Math.atan2(input.kickDirX, input.kickDirZ);
  const yawDiff = normalizeAngleDiff(kickYaw, input.playerYaw);
  const absYawDiff = Math.abs(yawDiff);
  const speed = Math.hypot(input.playerVx, input.playerVz);

  const { foot, isWeakFoot } = chooseKickFoot(
    input.profile.preferredFoot,
    yawDiff,
    0,
    input.ballLocalRightOffset,
  );
  const isOffBalance = absYawDiff > 1.75 || input.ballDistFromPlayer > 1.35 || speed > input.phys.sprintSpeed * 0.94;

  const weakMult = isWeakFoot ? input.phys.weakFootAbility : 1.0;
  const balanceMult = isOffBalance ? 0.78 + input.phys.balanceStability * 0.18 : 0.95 + input.phys.balanceStability * 0.07;
  const distFactor = input.ballDistFromPlayer > 1.1 ? clamp(1 - (input.ballDistFromPlayer - 1.1) * 0.22, 0.72, 1.0) : 1.0;
  const heightFactor = input.ballHeight > 0.75 ? 0.92 : 1.0;
  const pressureFactor = input.nearestDefenderDist < 1.6 ? 0.82 : input.nearestDefenderDist < 2.6 ? 0.92 : 1.0;
  const prepBonus = 0.90 + clamp(input.windupRatio, 0, 1) * 0.14;

  const powerMult = clamp(weakMult * balanceMult * distFactor * prepBonus, 0.62, 1.15);
  const accuracyMult = clamp(weakMult * balanceMult * heightFactor * pressureFactor * (0.85 + input.phys.fatigueFactor * 0.15), 0.45, 1.08);
  const dispersionRad = clamp((1 - accuracyMult) * 0.24, 0.008, 0.26);

  return {
    powerMult,
    accuracyMult,
    dispersionRad,
    usedFoot: foot,
    isWeakFoot,
    isOffBalance,
  };
}

/** Map 26+ skill moves back into compact visual/legacy labels when needed */
export function pickContextualProSkill(params: {
  moveX: number;
  moveZ: number;
  mag: number;
  playerYaw: number;
  nearestDefenderDist: number;
  cycleIndex: number;
  profile: PlayerProfile;
  preferredAlt: ProSkillMoveId;
  preferredMain: ProSkillMoveId;
}): ProSkillMoveId {
  const dri = params.profile.attrs.dri;
  if (params.mag > 0.25) {
    const desiredYaw = Math.atan2(params.moveX, params.moveZ);
    const turnDiff = normalizeAngleDiff(desiredYaw, params.playerYaw);
    const absDeg = (Math.abs(turnDiff) * 180) / Math.PI;
    if (absDeg > 135) {
      return turnDiff > 0 ? 'V_TURN' : 'DRAG_BACK';
    }
    if (absDeg > 75) {
      return turnDiff > 0 ? 'CHOP_RIGHT' : 'CHOP_LEFT';
    }
    if (absDeg > 35) {
      return dri >= 78 && params.cycleIndex % 2 === 1
        ? turnDiff > 0
          ? 'ELASTICO'
          : 'REVERSE_ELASTICO'
        : turnDiff > 0
        ? 'BALL_ROLL_RIGHT'
        : 'BALL_ROLL_LEFT';
    }
  }
  if (params.nearestDefenderDist < 2.2) {
    const closePool: ProSkillMoveId[] =
      dri >= 84
        ? ['LA_CROQUETA', 'NUTMEG', 'ROULETTE', 'ELASTICO', 'BODY_FEINT']
        : ['BODY_FEINT', 'SHOULDER_DROP', 'BALL_ROLL_RIGHT', 'STOP_AND_GO', 'SINGLE_STEPOVER'];
    return closePool[params.cycleIndex % closePool.length];
  }
  return params.cycleIndex % 3 === 2 ? params.preferredAlt : params.preferredMain;
}

export type DribbleFootSurface = 'INSIDE' | 'OUTSIDE' | 'INSTEP';

export interface FootContactTouchOutput {
  foot: 1 | -1; // 1 right, -1 left
  surface: DribbleFootSurface;
  touchDistanceM: number; // variable distance ahead (shorter in close control, longer in sprint)
  impulseVx: number;
  impulseVz: number;
  nextTouchCooldown: number;
}

/**
 * SYSTEM 10 & 11 — Real Foot-to-Ball Physical Dribble Touch
 * Computes alternating left/right foot contacts and variable touch distance
 * driven by speed, control, agility, turn angle & defensive pressure (never glued!).
 */
export function computeFootContactDribbleTouch(params: {
  playerSpeed: number;
  sprintSpeed: number;
  moveDirX: number;
  moveDirZ: number;
  playerYaw: number;
  lastFoot: 1 | -1;
  dribbleControl: number; // 0..1
  agility: number; // 0..1
  nearestDefenderDist: number;
  isSprinting: boolean;
  isCloseControl: boolean;
}): FootContactTouchOutput {
  const mLen = Math.hypot(params.moveDirX, params.moveDirZ);
  const dx = mLen > 0.08 ? params.moveDirX / mLen : Math.sin(params.playerYaw);
  const dz = mLen > 0.08 ? params.moveDirZ / mLen : Math.cos(params.playerYaw);
  const moveYaw = Math.atan2(dx, dz);
  const turnDiff = normalizeAngleDiff(moveYaw, params.playerYaw);
  const absTurn = Math.abs(turnDiff);

  // Alternate foot on straight runs; favor outside/inside foot when turning sharply
  const foot: 1 | -1 =
    absTurn > 0.45 ? (turnDiff > 0 ? -1 : 1) : params.lastFoot === 1 ? -1 : 1;

  const surface: DribbleFootSurface =
    absTurn > 0.65 ? (foot * turnDiff > 0 ? 'INSIDE' : 'OUTSIDE') : params.isSprinting ? 'INSTEP' : 'INSIDE';

  const speedNorm = clamp(params.playerSpeed / Math.max(1, params.sprintSpeed), 0, 1);
  const pressureTighten = params.nearestDefenderDist < 2.2 ? 0.84 : 1.0;
  const controlShrink = 1.24 - params.dribbleControl * 0.36;
  const turnSlip = absTurn > 0.9 ? (absTurn - 0.9) * (0.45 - params.agility * 0.25) : 0;

  const baseDist = params.isCloseControl
    ? 0.46
    : params.isSprinting
    ? 0.92 + speedNorm * 0.56
    : 0.58 + speedNorm * 0.34;
  const touchDistanceM = clamp(baseDist * controlShrink * pressureTighten + turnSlip, 0.40, 1.85);

  const pushSpeed = clamp(params.playerSpeed + (params.isSprinting ? 1.85 : 0.75) + turnSlip * 1.4, 2.2, params.sprintSpeed * 1.18);
  const nextTouchCooldown = clamp(
    params.isCloseControl ? 0.16 : params.isSprinting ? 0.26 - params.agility * 0.04 : 0.20,
    0.14,
    0.30,
  );

  return {
    foot,
    surface,
    touchDistanceM,
    impulseVx: dx * pushSpeed,
    impulseVz: dz * pushSpeed,
    nextTouchCooldown,
  };
}

export interface DoubleTouchResult {
  direction: 'LEFT_TO_RIGHT' | 'RIGHT_TO_LEFT';
  firstTouchFoot: 1 | -1;
  secondTouchFoot: 1 | -1;
  phase1LateralX: number;
  phase1LateralZ: number;
  exitBurstVx: number;
  exitBurstVz: number;
  duration: number;
}

/**
 * Crisp La Croqueta / Double Touch execution supporting both Left-to-Right and Right-to-Left cuts.
 */
export function computeDoubleTouchExecution(params: {
  playerYaw: number;
  direction: 'LEFT_TO_RIGHT' | 'RIGHT_TO_LEFT';
  dribbleSkill: number; // 0..1
  speed: number;
}): DoubleTouchResult {
  const fwdX = Math.sin(params.playerYaw);
  const fwdZ = Math.cos(params.playerYaw);
  const rightX = Math.cos(params.playerYaw);
  const rightZ = -Math.sin(params.playerYaw);
  const sideSign = params.direction === 'LEFT_TO_RIGHT' ? 1 : -1;
  const skillBoost = 0.88 + params.dribbleSkill * 0.28;
  const latSpeed = 4.9 * skillBoost;
  const exitSpeed = Math.max(7.2, params.speed + 2.4) * skillBoost;

  return {
    direction: params.direction,
    firstTouchFoot: sideSign === 1 ? -1 : 1,
    secondTouchFoot: sideSign === 1 ? 1 : -1,
    phase1LateralX: rightX * sideSign * latSpeed + fwdX * 1.4,
    phase1LateralZ: rightZ * sideSign * latSpeed + fwdZ * 1.4,
    exitBurstVx: fwdX * exitSpeed + rightX * sideSign * 1.8,
    exitBurstVz: fwdZ * exitSpeed + rightZ * sideSign * 1.8,
    duration: clamp(0.38 - params.dribbleSkill * 0.06, 0.30, 0.40),
  };
}

