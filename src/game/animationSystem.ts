import type { PlayerRig } from './models';
import type { LocomotionGait, TurnManeuverType } from './movementPhysics';
import { SKILL_MOVE_SPECS, type DribblingMode, type ProSkillMoveId, type SkillPhase } from './dribblingEngine';

export type AnimationStateId =
  // IDLE (5)
  | 'IDLE_BREATHE'
  | 'IDLE_READY'
  | 'IDLE_FATIGUED'
  | 'IDLE_TACTICAL_SCAN'
  | 'IDLE_PROTECT_BALL'
  // RUNNING (9)
  | 'LOCO_WALK'
  | 'LOCO_JOG'
  | 'LOCO_RUN'
  | 'LOCO_SPRINT'
  | 'LOCO_BACKWARD'
  | 'LOCO_STRAFE_LEFT'
  | 'LOCO_STRAFE_RIGHT'
  | 'LOCO_EXPLOSIVE_START'
  | 'LOCO_SUDDEN_STOP'
  // TURNING (5)
  | 'TURN_45'
  | 'TURN_90'
  | 'TURN_180'
  | 'TURN_360'
  | 'PIVOT_SHARP'
  // BALL CONTROL (8)
  | 'CTRL_FIRST_TOUCH'
  | 'CTRL_RECEIVE_GROUND'
  | 'CTRL_RECEIVE_AIR'
  | 'CTRL_CUSHION'
  | 'CTRL_TRAP'
  | 'CTRL_TOUCH_LEFT'
  | 'CTRL_TOUCH_RIGHT'
  | 'CTRL_SHIELD_BALL'
  // PASSING (7)
  | 'PASS_SHORT'
  | 'PASS_LONG'
  | 'PASS_THROUGH'
  | 'PASS_LOFTED'
  | 'PASS_CROSS'
  | 'PASS_FIRST_TIME'
  | 'PASS_BACKHEEL'
  // SHOOTING (9)
  | 'SHOOT_WINDUP'
  | 'SHOOT_GROUND'
  | 'SHOOT_POWER'
  | 'SHOOT_FINESSE'
  | 'SHOOT_CHIP'
  | 'SHOOT_VOLLEY'
  | 'SHOOT_BICYCLE'
  | 'SHOOT_HEADER'
  | 'SHOOT_DIVING_HEADER'
  // DEFENDING (7)
  | 'DEF_JOCKEY'
  | 'DEF_STANDING_TACKLE'
  | 'DEF_SLIDE_TACKLE'
  | 'DEF_INTERCEPT'
  | 'DEF_BLOCK_SHOT'
  | 'DEF_SHOULDER_CHALLENGE'
  | 'DEF_PUSH_CONTACT'
  // DRIBBLING (5)
  | 'DRIB_CLOSE'
  | 'DRIB_SPRINT'
  | 'DRIB_AGILE'
  | 'DRIB_SKILL_EXEC'
  | 'DRIB_FUMBLE'
  // FALLING & RECOVERY (7)
  | 'FALL_STUMBLE'
  | 'FALL_BACKWARD'
  | 'FALL_FORWARD'
  | 'FALL_SIDE'
  | 'FALL_LANDING'
  | 'FALL_GET_UP'
  | 'FALL_STAGGER'
  // GOALKEEPER (10)
  | 'GK_IDLE'
  | 'GK_READY'
  | 'GK_STEP_SHUFFLE'
  | 'GK_DIVE_HIGH'
  | 'GK_DIVE_LOW'
  | 'GK_PUNCH'
  | 'GK_CATCH'
  | 'GK_CATCH_LOW'
  | 'GK_RUSH_SPREAD'
  | 'GK_THROW_PUNT'
  // OTHER (5)
  | 'OTHER_THROW_IN'
  | 'OTHER_SET_PIECE'
  | 'OTHER_CELEBRATION'
  | 'OTHER_COMPLAINT'
  | 'OTHER_TACTICAL_GESTURE';

export const ALL_ANIMATION_STATES: readonly AnimationStateId[] = [
  'IDLE_BREATHE', 'IDLE_READY', 'IDLE_FATIGUED', 'IDLE_TACTICAL_SCAN', 'IDLE_PROTECT_BALL',
  'LOCO_WALK', 'LOCO_JOG', 'LOCO_RUN', 'LOCO_SPRINT', 'LOCO_BACKWARD', 'LOCO_STRAFE_LEFT', 'LOCO_STRAFE_RIGHT', 'LOCO_EXPLOSIVE_START', 'LOCO_SUDDEN_STOP',
  'TURN_45', 'TURN_90', 'TURN_180', 'TURN_360', 'PIVOT_SHARP',
  'CTRL_FIRST_TOUCH', 'CTRL_RECEIVE_GROUND', 'CTRL_RECEIVE_AIR', 'CTRL_CUSHION', 'CTRL_TRAP', 'CTRL_TOUCH_LEFT', 'CTRL_TOUCH_RIGHT', 'CTRL_SHIELD_BALL',
  'PASS_SHORT', 'PASS_LONG', 'PASS_THROUGH', 'PASS_LOFTED', 'PASS_CROSS', 'PASS_FIRST_TIME', 'PASS_BACKHEEL',
  'SHOOT_WINDUP', 'SHOOT_GROUND', 'SHOOT_POWER', 'SHOOT_FINESSE', 'SHOOT_CHIP', 'SHOOT_VOLLEY', 'SHOOT_BICYCLE', 'SHOOT_HEADER', 'SHOOT_DIVING_HEADER',
  'DEF_JOCKEY', 'DEF_STANDING_TACKLE', 'DEF_SLIDE_TACKLE', 'DEF_INTERCEPT', 'DEF_BLOCK_SHOT', 'DEF_SHOULDER_CHALLENGE', 'DEF_PUSH_CONTACT',
  'DRIB_CLOSE', 'DRIB_SPRINT', 'DRIB_AGILE', 'DRIB_SKILL_EXEC', 'DRIB_FUMBLE',
  'FALL_STUMBLE', 'FALL_BACKWARD', 'FALL_FORWARD', 'FALL_SIDE', 'FALL_LANDING', 'FALL_GET_UP', 'FALL_STAGGER',
  'GK_IDLE', 'GK_READY', 'GK_STEP_SHUFFLE', 'GK_DIVE_HIGH', 'GK_DIVE_LOW', 'GK_PUNCH', 'GK_CATCH', 'GK_CATCH_LOW', 'GK_RUSH_SPREAD', 'GK_THROW_PUNT',
  'OTHER_THROW_IN', 'OTHER_SET_PIECE', 'OTHER_CELEBRATION', 'OTHER_COMPLAINT', 'OTHER_TACTICAL_GESTURE',
];

export interface RigPose {
  bodyY: number;
  bodyRotX: number;
  bodyRotY: number;
  bodyRotZ: number;
  torsoRotX: number;
  torsoRotY: number;
  torsoRotZ: number;
  headRotX: number;
  headRotY: number;
  leftArmRotX: number;
  leftArmRotZ: number;
  rightArmRotX: number;
  rightArmRotZ: number;
  leftForearmRotX: number;
  rightForearmRotX: number;
  leftLegRotX: number;
  leftLegRotZ: number;
  rightLegRotX: number;
  rightLegRotZ: number;
  leftShinRotX: number;
  rightShinRotX: number;
}

export function createNeutralPose(): RigPose {
  return {
    bodyY: 0,
    bodyRotX: 0,
    bodyRotY: 0,
    bodyRotZ: 0,
    torsoRotX: 0.04,
    torsoRotY: 0,
    torsoRotZ: 0,
    headRotX: 0,
    headRotY: 0,
    leftArmRotX: 0.08,
    leftArmRotZ: 0.04,
    rightArmRotX: -0.08,
    rightArmRotZ: -0.04,
    leftForearmRotX: -0.2,
    rightForearmRotX: -0.2,
    leftLegRotX: -0.04,
    leftLegRotZ: 0,
    rightLegRotX: 0.04,
    rightLegRotZ: 0,
    leftShinRotX: 0.08,
    rightShinRotX: 0.08,
  };
}

export interface AnimationContext {
  isGK: boolean;
  gkAnim: string;
  gkAnimTimer: number;
  diveTimer: number;
  diveDir: number;
  isThrowing: boolean;
  isCelebrating: boolean;
  acrobaticKind: 'NONE' | 'BICYCLE' | 'VOLLEY' | 'DIVING_HEADER';
  bicycleTimer: number;
  headerTimer: number;
  slideTimer: number;
  standingTackleTimer: number;
  fallTimer: number;
  fallKind: 'NONE' | 'BACKWARD' | 'FORWARD' | 'SIDE';
  recoveryTimer: number;
  staggerTimer: number;
  contactLeanTimer: number;
  contactLeanDir: number;
  blitzAnimTimer: number;
  crossAnimTimer: number;
  doubleTouchTimer: number;
  kickAnimTimer: number;
  kickFoot: 1 | -1;
  actionAnimState: AnimationStateId | null;
  actionAnimTimer: number;
  controlTouchAnim: AnimationStateId | null;
  controlTouchTimer: number;
  skillTimer: number;
  skillType: string;
  proSkillId?: ProSkillMoveId;
  skillPhase?: SkillPhase;
  isChargingShot: boolean;
  chargePower: number;
  hasBall: boolean;
  dribbleMode: DribblingMode;
  gait: LocomotionGait;
  turnType: TurnManeuverType;
  speed: number;
  sprintSpeed: number;
  stamina: number;
  leanPitch: number;
  leanBank: number;
  stridePhase: number;
  raiseHand: boolean;
  nearOppThreat: boolean;
  clockSec: number;
  slotIndex: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Exact PlayerRig leg kinematics foot-plant height solver:
 * `hipY = 0.89`, `thighLen = 0.43`, `shinLen = 0.46` -> neutral ground contact at y = 0.
 * Computes the lowest boot sole depth so grounded poses neither float nor clip beneath the turf!
 */
export function solveFootPlacementY(pose: RigPose): number {
  const HIP_Y = 0.89;
  const THIGH = 0.43;
  const SHIN = 0.46;

  const leftFootY =
    HIP_Y -
    THIGH * Math.cos(pose.leftLegRotX) * Math.cos(pose.leftLegRotZ) -
    SHIN * Math.cos(pose.leftLegRotX + pose.leftShinRotX) * Math.cos(pose.leftLegRotZ);

  const rightFootY =
    HIP_Y -
    THIGH * Math.cos(pose.rightLegRotX) * Math.cos(pose.rightLegRotZ) -
    SHIN * Math.cos(pose.rightLegRotX + pose.rightShinRotX) * Math.cos(pose.rightLegRotZ);

  const lowestFoot = Math.min(leftFootY, rightFootY);
  // Shift pelvis vertically to keep lowest planted boot resting accurately on grass
  return clamp(-lowestFoot, -0.38, 0.24);
}

/**
 * Priority-ordered unified Animation State Resolver covering all football phases.
 */
export function evaluateAnimationState(ctx: AnimationContext): AnimationStateId {
  if (ctx.isThrowing) return 'OTHER_THROW_IN';
  if (ctx.isCelebrating) return 'OTHER_CELEBRATION';

  if (ctx.bicycleTimer > 0) {
    if (ctx.acrobaticKind === 'DIVING_HEADER') return 'SHOOT_DIVING_HEADER';
    if (ctx.acrobaticKind === 'VOLLEY') return 'SHOOT_VOLLEY';
    return 'SHOOT_BICYCLE';
  }
  if (ctx.headerTimer > 0) return 'SHOOT_HEADER';

  if (ctx.fallTimer > 0) {
    if (ctx.fallTimer < 0.16) return 'FALL_LANDING';
    if (ctx.fallKind === 'BACKWARD') return 'FALL_BACKWARD';
    if (ctx.fallKind === 'FORWARD') return 'FALL_FORWARD';
    return 'FALL_SIDE';
  }
  if (ctx.recoveryTimer > 0) return 'FALL_GET_UP';
  if (ctx.staggerTimer > 0) return 'FALL_STAGGER';

  if (ctx.isGK) {
    if (ctx.diveTimer > 0) {
      if (ctx.gkAnim === 'PUNCH') return 'GK_PUNCH';
      return ctx.gkAnim === 'DIVE_LOW' ? 'GK_DIVE_LOW' : 'GK_DIVE_HIGH';
    }
    if (ctx.gkAnim === 'RUSH_SPREAD') return 'GK_RUSH_SPREAD';
    if (ctx.gkAnim === 'CATCH_LOW') return 'GK_CATCH_LOW';
    if (ctx.gkAnim === 'CATCH') return 'GK_CATCH';
    if (ctx.gkAnim === 'PUNT') return 'GK_THROW_PUNT';
    if (ctx.gkAnim === 'READY') return ctx.speed > 1.2 ? 'GK_STEP_SHUFFLE' : 'GK_READY';
    return ctx.speed > 1.2 ? 'GK_STEP_SHUFFLE' : 'GK_IDLE';
  }

  if (ctx.slideTimer > 0) return 'DEF_SLIDE_TACKLE';
  if (ctx.standingTackleTimer > 0) return 'DEF_STANDING_TACKLE';
  if (ctx.contactLeanTimer > 0) return 'DEF_PUSH_CONTACT';

  if (ctx.blitzAnimTimer > 0) return 'SHOOT_FINESSE';
  if (ctx.crossAnimTimer > 0) return 'PASS_CROSS';
  if (ctx.isChargingShot) return 'SHOOT_WINDUP';

  if (ctx.actionAnimTimer > 0 && ctx.actionAnimState) {
    return ctx.actionAnimState;
  }
  if (ctx.kickAnimTimer > 0) {
    return 'SHOOT_GROUND';
  }

  if (ctx.doubleTouchTimer > 0 || (ctx.skillTimer > 0 && ctx.skillType !== 'NONE')) {
    return 'DRIB_SKILL_EXEC';
  }

  if (ctx.controlTouchTimer > 0 && ctx.controlTouchAnim) {
    return ctx.controlTouchAnim;
  }

  // Locomotion & Turning & Context Dribbling / Defending
  if (ctx.turnType === 'TURN_360') return 'TURN_360';
  if (ctx.turnType === 'TURN_180') return 'TURN_180';
  if (ctx.turnType === 'TURN_90' && ctx.speed > 2.0) return 'TURN_90';
  if (ctx.turnType === 'TURN_45' && ctx.speed > 4.2) return 'TURN_45';

  if (ctx.gait === 'STOPPING') return 'LOCO_SUDDEN_STOP';
  if (ctx.gait === 'JOCKEY') return 'DEF_JOCKEY';
  if (ctx.gait === 'BACKWARD') return 'LOCO_BACKWARD';
  if (ctx.gait === 'STRAFE_LEFT') return 'LOCO_STRAFE_LEFT';
  if (ctx.gait === 'STRAFE_RIGHT') return 'LOCO_STRAFE_RIGHT';

  if (ctx.hasBall) {
    if (ctx.dribbleMode === 'PROTECTIVE_SHIELD') return 'CTRL_SHIELD_BALL';
    if (ctx.dribbleMode === 'CLOSE_CONTROL') return 'DRIB_CLOSE';
    if (ctx.dribbleMode === 'SPRINT_DRIBBLE') return 'DRIB_SPRINT';
    if (ctx.dribbleMode === 'AGILE_DRIBBLE' || ctx.dribbleMode === 'DIRECTIONAL_DRIBBLE') {
      return ctx.speed > 0.35 ? 'DRIB_AGILE' : 'IDLE_PROTECT_BALL';
    }
  }

  if (ctx.speed > 0.35) {
    if (ctx.gait === 'SHIELD_RUN') return 'CTRL_SHIELD_BALL';
    if (ctx.gait === 'SHARP_TURN') return 'PIVOT_SHARP';
    if (ctx.gait === 'EXPLOSIVE_ACCEL') return 'LOCO_EXPLOSIVE_START';
    if (ctx.gait === 'DECEL') return 'LOCO_SUDDEN_STOP';
    if (ctx.gait === 'DRIBBLE_RUN') return 'DRIB_CLOSE';
    if (ctx.gait === 'SPRINT' || ctx.gait === 'RECOVERY_RUN' || ctx.gait === 'LOST_POSSESSION_RUN') return 'LOCO_SPRINT';
    if (ctx.gait === 'RUN' || ctx.gait === 'DIAGONAL_RUN') return 'LOCO_RUN';
    if (ctx.gait === 'JOG') return 'LOCO_JOG';
    return 'LOCO_WALK';
  }

  if (ctx.raiseHand) return 'OTHER_TACTICAL_GESTURE';
  if (ctx.stamina < 30) return 'IDLE_FATIGUED';
  if (ctx.nearOppThreat) return 'DEF_JOCKEY';
  if (ctx.slotIndex % 3 === 0 && Math.sin(ctx.clockSec * 0.4 + ctx.slotIndex) > 0.65) {
    return 'IDLE_TACTICAL_SCAN';
  }
  return ctx.hasBall ? 'IDLE_PROTECT_BALL' : 'IDLE_BREATHE';
}

/**
 * Compute full procedural skeletal target pose for any AnimationStateId into `out` (zero GC allocation!).
 */
export function computeTargetPoseForState(
  state: AnimationStateId,
  ctx: AnimationContext,
  out: RigPose,
): void {
  // Baseline reset
  out.bodyY = 0;
  out.bodyRotX = 0;
  out.bodyRotY = 0;
  out.bodyRotZ = 0;
  out.torsoRotX = 0.04;
  out.torsoRotY = 0;
  out.torsoRotZ = 0;
  out.headRotX = 0;
  out.headRotY = 0;
  out.leftArmRotX = 0.08;
  out.leftArmRotZ = 0.04;
  out.rightArmRotX = ctx.raiseHand ? -2.65 : -0.08;
  out.rightArmRotZ = -0.04;
  out.leftForearmRotX = -0.22;
  out.rightForearmRotX = ctx.raiseHand ? -0.14 : -0.22;
  out.leftLegRotX = -0.04;
  out.leftLegRotZ = 0;
  out.rightLegRotX = 0.04;
  out.rightLegRotZ = 0;
  out.leftShinRotX = 0.08;
  out.rightShinRotX = 0.08;

  const s = Math.sin(ctx.stridePhase);
  const c = Math.cos(ctx.stridePhase);
  const timeWave = Math.sin(ctx.clockSec * 2.8 + ctx.slotIndex * 1.1);

  switch (state) {
    case 'IDLE_BREATHE': {
      out.torsoRotX = 0.04 + timeWave * 0.025;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'IDLE_READY':
    case 'IDLE_PROTECT_BALL': {
      out.torsoRotX = 0.16;
      out.leftLegRotZ = 0.14;
      out.rightLegRotZ = -0.14;
      out.leftShinRotX = 0.30;
      out.rightShinRotX = 0.30;
      out.leftArmRotZ = 0.42;
      out.rightArmRotZ = -0.42;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'IDLE_FATIGUED': {
      const puff = Math.sin(ctx.clockSec * 5.2 + ctx.slotIndex);
      out.torsoRotX = 0.30 + puff * 0.06;
      out.headRotX = 0.16;
      out.leftArmRotX = 0.32;
      out.rightArmRotX = ctx.raiseHand ? -2.4 : 0.32;
      out.leftShinRotX = 0.22;
      out.rightShinRotX = 0.22;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'IDLE_TACTICAL_SCAN': {
      out.headRotY = Math.sin(ctx.clockSec * 2.2 + ctx.slotIndex) * 0.45;
      out.torsoRotX = 0.06;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'OTHER_TACTICAL_GESTURE': {
      out.torsoRotX = 0.08;
      out.rightArmRotX = -2.75;
      out.rightForearmRotX = -0.15;
      out.leftArmRotZ = 0.25;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'LOCO_WALK':
    case 'LOCO_JOG':
    case 'LOCO_RUN':
    case 'LOCO_SPRINT':
    case 'LOCO_EXPLOSIVE_START':
    case 'DRIB_CLOSE':
    case 'DRIB_SPRINT':
    case 'DRIB_AGILE': {
      const spNorm = clamp(ctx.speed / Math.max(1, ctx.sprintSpeed), 0.15, 1.0);
      const isClose = state === 'DRIB_CLOSE';
      const isSprint = state === 'LOCO_SPRINT' || state === 'DRIB_SPRINT';
      const amp = isClose ? 0.46 : 0.28 + spNorm * 0.72;
      const lean = clamp(ctx.leanPitch + (isSprint ? 0.08 : isClose ? 0.06 : 0), 0.04, 0.38);

      out.bodyRotX = ctx.hasBall ? 0.05 * spNorm : 0;
      out.bodyRotZ = clamp(ctx.leanBank, -0.26, 0.26);
      out.torsoRotX = lean;
      out.torsoRotY = s * (0.10 + spNorm * 0.08);
      out.headRotX = -lean * 0.62;
      out.headRotY = -out.torsoRotY * 0.55;

      out.leftLegRotX = s * amp;
      out.rightLegRotX = -s * amp;
      out.leftShinRotX = Math.max(0, -c) * amp * (1.12 + spNorm * 0.30) + (s < 0 ? 0.12 : 0.02);
      out.rightShinRotX = Math.max(0, c) * amp * (1.12 + spNorm * 0.30) + (s > 0 ? 0.12 : 0.02);

      out.leftArmRotX = -s * amp * (0.82 + spNorm * 0.2);
      out.rightArmRotX = ctx.raiseHand ? -2.72 : s * amp * (0.82 + spNorm * 0.2);
      out.leftArmRotZ = isClose ? 0.32 : 0.08 + spNorm * 0.08;
      out.rightArmRotZ = -(isClose ? 0.32 : 0.08 + spNorm * 0.08);
      out.leftForearmRotX = -0.78 - spNorm * 0.36;
      out.rightForearmRotX = ctx.raiseHand ? -0.15 : -0.78 - spNorm * 0.36;

      // Ground-planted pelvis offset keeping planted boot firmly integrated into turf
      const footGroundY = solveFootPlacementY(out);
      const flightLift = isSprint ? Math.abs(c) * 0.022 * spNorm : 0;
      out.bodyY = footGroundY + flightLift;
      break;
    }

    case 'LOCO_BACKWARD': {
      const amp = clamp(ctx.speed / 5.5, 0.25, 0.68);
      out.torsoRotX = -0.10;
      out.leftLegRotX = -s * amp;
      out.rightLegRotX = s * amp;
      out.leftShinRotX = 0.24 + Math.max(0, s) * 0.35;
      out.rightShinRotX = 0.24 + Math.max(0, -s) * 0.35;
      out.leftArmRotZ = 0.28;
      out.rightArmRotZ = -0.28;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'LOCO_STRAFE_LEFT':
    case 'LOCO_STRAFE_RIGHT': {
      const dir = state === 'LOCO_STRAFE_RIGHT' ? 1 : -1;
      const step = Math.abs(s) * 0.44;
      out.torsoRotX = 0.22;
      out.bodyRotZ = -dir * 0.14;
      out.leftLegRotZ = 0.16 + step * 0.38;
      out.rightLegRotZ = -(0.16 + (0.44 - step) * 0.38);
      out.leftShinRotX = 0.34;
      out.rightShinRotX = 0.34;
      out.leftArmRotZ = 0.56;
      out.rightArmRotZ = -0.56;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'LOCO_SUDDEN_STOP':
    case 'PIVOT_SHARP':
    case 'TURN_45':
    case 'TURN_90':
    case 'TURN_180':
    case 'TURN_360': {
      const bank = clamp(ctx.leanBank * 1.45, -0.34, 0.34);
      out.bodyRotZ = bank;
      out.torsoRotX = state === 'LOCO_SUDDEN_STOP' ? -0.18 : 0.24;
      out.torsoRotY = clamp(-bank * 1.2, -0.35, 0.35);
      out.leftLegRotX = -0.36;
      out.rightLegRotX = 0.32;
      out.leftLegRotZ = 0.14;
      out.rightLegRotZ = -0.14;
      out.leftShinRotX = 0.56;
      out.rightShinRotX = 0.44;
      out.leftArmRotZ = 0.68;
      out.rightArmRotZ = -0.68;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'CTRL_SHIELD_BALL': {
      const wave = Math.sin(ctx.clockSec * 9.5) * 0.18;
      out.bodyRotY = 0.36;
      out.bodyRotZ = -0.12;
      out.torsoRotX = 0.24;
      out.leftArmRotZ = 1.05;
      out.leftArmRotX = -0.35;
      out.rightArmRotZ = -0.42;
      out.leftLegRotX = wave;
      out.rightLegRotX = -wave;
      out.leftShinRotX = 0.38;
      out.rightShinRotX = 0.38;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'CTRL_FIRST_TOUCH':
    case 'CTRL_RECEIVE_GROUND':
    case 'CTRL_CUSHION':
    case 'CTRL_TRAP':
    case 'CTRL_TOUCH_LEFT':
    case 'CTRL_TOUCH_RIGHT':
    case 'CTRL_RECEIVE_AIR': {
      const t = clamp(ctx.controlTouchTimer / 0.26, 0, 1);
      const wave = Math.sin(t * Math.PI);
      const lift = state === 'CTRL_RECEIVE_AIR' ? 0.85 : 0.45;
      const sideLift = state === 'CTRL_TOUCH_LEFT' ? 0.35 : state === 'CTRL_TOUCH_RIGHT' ? -0.35 : 0;
      out.torsoRotX = state === 'CTRL_CUSHION' ? -0.14 * wave : 0.18 * wave;
      out.rightLegRotX = -lift * wave;
      out.rightLegRotZ = sideLift * wave;
      out.rightShinRotX = 0.48 * wave;
      out.leftLegRotX = 0.16;
      out.leftShinRotX = 0.26;
      out.leftArmRotZ = 0.54;
      out.rightArmRotZ = -0.54;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'SHOOT_WINDUP': {
      const wp = clamp(ctx.chargePower, 0, 1);
      out.torsoRotX = -0.20 * wp;
      if (ctx.kickFoot === 1) {
        out.rightLegRotX = 0.88 * wp;
        out.rightShinRotX = 0.94 * wp;
        out.leftLegRotX = -0.20;
      } else {
        out.leftLegRotX = 0.88 * wp;
        out.leftShinRotX = 0.94 * wp;
        out.rightLegRotX = -0.20;
      }
      out.leftArmRotX = -0.72 * wp;
      out.rightArmRotX = 0.58 * wp;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'PASS_SHORT':
    case 'PASS_LONG':
    case 'PASS_THROUGH':
    case 'PASS_LOFTED':
    case 'PASS_FIRST_TIME':
    case 'SHOOT_GROUND':
    case 'SHOOT_POWER': {
      const dur = state.startsWith('PASS_') ? 0.26 : 0.34;
      const k = clamp(Math.max(ctx.actionAnimTimer, ctx.kickAnimTimer) / dur, 0, 1);
      const swing = Math.sin(k * Math.PI) * (state === 'SHOOT_POWER' ? 1.42 : 1.12);
      if (ctx.kickFoot === 1) {
        out.rightLegRotX = -swing;
        out.rightShinRotX = (1 - k) * 0.45;
        out.leftLegRotX = 0.24;
      } else {
        out.leftLegRotX = -swing;
        out.leftShinRotX = (1 - k) * 0.45;
        out.rightLegRotX = 0.24;
      }
      out.torsoRotX = state === 'SHOOT_POWER' ? 0.28 : 0.16;
      out.bodyRotZ = ctx.kickFoot * 0.16 * Math.sin(k * Math.PI);
      out.leftArmRotX = -0.58;
      out.rightArmRotX = 0.64;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'SHOOT_CHIP': {
      // Dedicated delicate scooping lob/chip shot animation:
      // Phase 1 (t 0 -> 0.40): lean back slightly, wedge kicking knee tight beneath ball
      // Phase 2 (t 0.40 -> 1.0): soft upward scoop lift & balanced hold follow-through
      const dur = 0.42;
      const rem = clamp(Math.max(ctx.actionAnimTimer, ctx.kickAnimTimer) / dur, 0, 1);
      const progress = 1 - rem;
      const scoopEnv = Math.sin(progress * Math.PI);
      const liftPhase = clamp((progress - 0.18) / 0.52, 0, 1);
      const smoothLift = Math.sin(liftPhase * Math.PI * 0.5);
      const backLean = -0.26 * scoopEnv - 0.08 * smoothLift;
      const hipSwing = progress < 0.28 ? 0.34 * (1 - progress / 0.28) : -0.82 * smoothLift * (1 - Math.max(0, (progress - 0.72) / 0.28) * 0.45);
      const kneeBend = progress < 0.32 ? 0.74 : 0.74 - 0.58 * smoothLift;
      const plantHip = 0.28 * scoopEnv;
      const plantKnee = 0.36 * scoopEnv;

      if (ctx.kickFoot === 1) {
        out.rightLegRotX = hipSwing;
        out.rightShinRotX = kneeBend;
        out.rightLegRotZ = -0.10 * scoopEnv;
        out.leftLegRotX = plantHip;
        out.leftShinRotX = plantKnee;
      } else {
        out.leftLegRotX = hipSwing;
        out.leftShinRotX = kneeBend;
        out.leftLegRotZ = 0.10 * scoopEnv;
        out.rightLegRotX = plantHip;
        out.rightShinRotX = plantKnee;
      }
      out.bodyRotX = -0.11 * scoopEnv;
      out.torsoRotX = backLean;
      out.torsoRotY = -ctx.kickFoot * 0.22 * scoopEnv;
      out.bodyRotZ = -ctx.kickFoot * 0.15 * scoopEnv;
      // Wide delicate balance arms (distinct from aggressive power-shot swing)
      out.leftArmRotZ = 0.68 * scoopEnv;
      out.rightArmRotZ = -0.68 * scoopEnv;
      out.leftArmRotX = -0.22 * scoopEnv;
      out.rightArmRotX = -0.22 * scoopEnv;
      out.leftForearmRotX = -0.35 * scoopEnv;
      out.rightForearmRotX = -0.35 * scoopEnv;
      out.bodyY = solveFootPlacementY(out) + 0.05 * Math.sin(liftPhase * Math.PI);
      break;
    }

    case 'PASS_BACKHEEL': {
      const k = clamp(Math.max(ctx.actionAnimTimer, ctx.kickAnimTimer) / 0.28, 0, 1);
      const kick = Math.sin(k * Math.PI);
      out.torsoRotX = 0.26 * kick;
      out.rightLegRotX = 0.95 * kick;
      out.rightShinRotX = 0.55 * kick;
      out.leftArmRotZ = 0.58 * kick;
      out.rightArmRotZ = -0.58 * kick;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'PASS_CROSS': {
      const cr = Math.sin(clamp(ctx.crossAnimTimer / 0.42, 0, 1) * Math.PI);
      out.bodyRotZ = 0.34 * cr;
      out.torsoRotX = -0.16 * cr;
      out.torsoRotY = -0.38 * cr;
      if (ctx.kickFoot === 1) {
        out.rightLegRotX = -1.25 * cr;
        out.rightLegRotZ = 0.32 * cr;
        out.leftLegRotX = 0.32 * cr;
      } else {
        out.leftLegRotX = -1.25 * cr;
        out.leftLegRotZ = -0.32 * cr;
        out.rightLegRotX = 0.32 * cr;
      }
      out.leftArmRotZ = 0.92 * cr;
      out.rightArmRotZ = -0.62 * cr;
      out.bodyY = 0.08 * cr;
      break;
    }

    case 'SHOOT_FINESSE': {
      const bz = clamp(Math.max(ctx.blitzAnimTimer, ctx.actionAnimTimer) / 0.44, 0, 1);
      const whip = Math.sin(bz * Math.PI);
      out.bodyY = 0.12 * whip;
      out.bodyRotX = -0.18 * whip;
      out.bodyRotZ = 0.42 * whip;
      out.torsoRotX = -0.22 * whip;
      out.torsoRotY = 0.55 * whip;
      out.rightLegRotX = -1.45 * whip;
      out.rightLegRotZ = -0.28 * whip;
      out.rightShinRotX = 0.35 * whip;
      out.leftLegRotX = 0.38 * whip;
      out.leftArmRotX = -0.95 * whip;
      out.leftArmRotZ = 0.85 * whip;
      out.rightArmRotX = 0.72 * whip;
      break;
    }

    case 'SHOOT_VOLLEY': {
      const arc = Math.sin(clamp(ctx.bicycleTimer / 0.50, 0, 1) * Math.PI);
      out.bodyY = 0.58 * arc;
      out.bodyRotX = -0.85 * arc;
      out.bodyRotZ = 1.15 * arc;
      out.rightLegRotX = -1.65 * arc;
      out.leftLegRotX = 0.55 * arc;
      out.leftArmRotX = 0.85 * arc;
      out.rightArmRotX = -0.75 * arc;
      break;
    }
    case 'SHOOT_BICYCLE': {
      const arc = Math.sin(clamp(ctx.bicycleTimer / 0.62, 0, 1) * Math.PI);
      out.bodyY = 1.15 * arc;
      out.bodyRotX = -2.85 * arc;
      out.bodyRotZ = 0.26 * arc;
      out.rightLegRotX = -1.75 * arc;
      out.leftLegRotX = 1.05 * arc;
      out.leftArmRotX = 1.45 * arc;
      out.rightArmRotX = 1.45 * arc;
      break;
    }
    case 'SHOOT_DIVING_HEADER': {
      const arc = Math.sin(clamp(ctx.bicycleTimer / 0.50, 0, 1) * Math.PI);
      out.bodyY = 0.85 * arc;
      out.bodyRotX = 1.48 * arc;
      out.torsoRotX = 0.25 * arc;
      out.leftArmRotX = -1.6 * arc;
      out.rightArmRotX = -1.6 * arc;
      out.leftLegRotX = 0.35 * arc;
      out.rightLegRotX = 0.55 * arc;
      break;
    }
    case 'SHOOT_HEADER': {
      const arc = Math.sin(clamp(ctx.headerTimer / 0.44, 0, 1) * Math.PI);
      out.bodyY = 0.72 * arc;
      out.bodyRotX = 0.28 * arc;
      out.torsoRotX = 0.34 * arc;
      out.leftArmRotX = -0.85 * arc;
      out.rightArmRotX = -0.85 * arc;
      out.leftLegRotX = 0.45 * arc;
      out.rightLegRotX = -0.25 * arc;
      break;
    }

    case 'DEF_JOCKEY': {
      const shift = Math.sin(ctx.clockSec * 9.0 + ctx.slotIndex) * 0.08;
      out.bodyRotY = shift;
      out.torsoRotX = 0.32;
      out.leftLegRotZ = 0.22;
      out.rightLegRotZ = -0.22;
      out.leftShinRotX = 0.46;
      out.rightShinRotX = 0.46;
      out.leftArmRotZ = 0.68;
      out.rightArmRotZ = -0.68;
      out.leftForearmRotX = -0.44;
      out.rightForearmRotX = -0.44;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'DEF_STANDING_TACKLE':
    case 'DEF_INTERCEPT':
    case 'DEF_BLOCK_SHOT': {
      const st = Math.sin(clamp(ctx.standingTackleTimer / 0.28, 0, 1) * Math.PI);
      out.bodyY = -0.08 * st;
      out.bodyRotX = 0.26 * st;
      out.bodyRotZ = -0.12 * st;
      out.torsoRotX = 0.22 * st;
      out.rightLegRotX = -1.18 * st;
      out.rightShinRotX = 0.16;
      out.leftLegRotX = 0.52 * st;
      out.leftShinRotX = 0.42 * st;
      out.leftArmRotZ = 0.65 * st;
      out.rightArmRotZ = -0.65 * st;
      break;
    }
    case 'DEF_SLIDE_TACKLE': {
      out.bodyRotX = -0.92;
      out.bodyRotZ = 0.22;
      out.bodyY = -0.32;
      out.torsoRotX = -0.18;
      out.leftLegRotX = -0.98;
      out.leftShinRotX = 0.14;
      out.rightLegRotX = 0.42;
      out.rightShinRotX = 1.25;
      out.leftArmRotX = 0.55;
      out.rightArmRotX = -0.65;
      break;
    }
    case 'DEF_SHOULDER_CHALLENGE':
    case 'DEF_PUSH_CONTACT': {
      const ct = Math.sin(clamp(ctx.contactLeanTimer / 0.28, 0, 1) * Math.PI);
      out.bodyRotZ = ctx.contactLeanDir * 0.34 * ct;
      out.torsoRotX = 0.26 * ct;
      out.torsoRotZ = ctx.contactLeanDir * 0.18 * ct;
      out.leftArmRotZ = 0.72 * ct;
      out.rightArmRotZ = -0.72 * ct;
      out.bodyY = solveFootPlacementY(out) - 0.04 * ct;
      break;
    }

    case 'FALL_STUMBLE':
    case 'FALL_STAGGER':
    case 'DRIB_FUMBLE': {
      const st = clamp(ctx.staggerTimer / 0.48, 0, 1);
      out.bodyRotX = -0.32 * st;
      out.bodyRotZ = Math.sin(ctx.clockSec * 18) * 0.16 * Math.max(0.3, st);
      out.torsoRotX = -0.25 * st;
      out.leftArmRotX = -0.85;
      out.rightArmRotX = -0.85;
      out.leftShinRotX = 0.32;
      out.rightShinRotX = 0.24;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'FALL_BACKWARD': {
      out.bodyY = -0.38;
      out.bodyRotX = -1.25;
      out.leftArmRotX = -1.4;
      out.rightArmRotX = -1.4;
      out.leftLegRotX = -0.45;
      out.rightLegRotX = -0.25;
      break;
    }
    case 'FALL_FORWARD': {
      out.bodyY = -0.38;
      out.bodyRotX = 1.28;
      out.leftArmRotX = -2.1;
      out.rightArmRotX = -2.1;
      out.leftLegRotX = 0.32;
      out.rightLegRotX = 0.48;
      break;
    }
    case 'FALL_SIDE':
    case 'FALL_LANDING': {
      out.bodyY = -0.44;
      out.bodyRotZ = 1.32;
      out.leftArmRotZ = 0.85;
      out.rightArmRotZ = -0.85;
      out.leftShinRotX = 0.55;
      break;
    }
    case 'FALL_GET_UP': {
      const pUp = clamp(1 - ctx.recoveryTimer / 0.42, 0, 1);
      out.bodyY = lerp(-0.34, 0, pUp);
      out.bodyRotX = lerp(0.55, 0.04, pUp);
      out.torsoRotX = lerp(0.52, 0.08, pUp);
      out.leftShinRotX = lerp(1.15, 0.24, pUp);
      out.rightShinRotX = lerp(0.95, 0.24, pUp);
      out.leftArmRotX = lerp(-1.2, 0.08, pUp);
      out.rightArmRotX = lerp(-1.2, -0.08, pUp);
      break;
    }

    case 'GK_IDLE': {
      out.torsoRotX = 0.10 + timeWave * 0.02;
      out.leftArmRotZ = 0.22;
      out.rightArmRotZ = -0.22;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'GK_READY':
    case 'GK_STEP_SHUFFLE': {
      const bounce = Math.abs(Math.sin(ctx.clockSec * 9.0 + ctx.slotIndex)) * 0.04;
      out.torsoRotX = 0.28;
      out.leftLegRotZ = 0.18 + (state === 'GK_STEP_SHUFFLE' ? Math.abs(s) * 0.14 : 0);
      out.rightLegRotZ = -(0.18 + (state === 'GK_STEP_SHUFFLE' ? Math.abs(c) * 0.14 : 0));
      out.leftShinRotX = 0.42;
      out.rightShinRotX = 0.42;
      out.leftArmRotX = -0.78;
      out.rightArmRotX = -0.78;
      out.leftArmRotZ = 0.42;
      out.rightArmRotZ = -0.42;
      out.leftForearmRotX = -0.72;
      out.rightForearmRotX = -0.72;
      out.bodyY = solveFootPlacementY(out) + bounce;
      break;
    }
    case 'GK_DIVE_HIGH': {
      const arc = Math.sin(clamp(ctx.diveTimer / 0.58, 0, 1) * Math.PI);
      out.bodyRotZ = ctx.diveDir * 1.24;
      out.bodyY = 0.55 + 0.42 * arc;
      out.leftArmRotX = -2.65;
      out.rightArmRotX = -2.65;
      out.leftLegRotX = 0.48 * arc;
      out.rightLegRotX = -0.38 * arc;
      break;
    }
    case 'GK_DIVE_LOW': {
      const arc = Math.sin(clamp(ctx.diveTimer / 0.58, 0, 1) * Math.PI);
      out.bodyRotZ = ctx.diveDir * 1.48;
      out.bodyY = 0.14 + 0.12 * arc;
      out.leftArmRotX = -2.55;
      out.rightArmRotX = -2.55;
      out.leftLegRotX = 0.18;
      out.rightLegRotX = -0.22;
      break;
    }
    case 'GK_PUNCH': {
      const arc = Math.sin(clamp(ctx.diveTimer / 0.48, 0, 1) * Math.PI);
      out.bodyY = 0.85 * arc;
      out.bodyRotX = 0.14 * arc;
      out.rightArmRotX = -2.85;
      out.leftArmRotX = -0.9;
      out.leftLegRotX = 0.4;
      out.rightLegRotX = -0.3;
      break;
    }
    case 'GK_RUSH_SPREAD': {
      out.bodyY = -0.14;
      out.bodyRotX = 0.24;
      out.torsoRotX = 0.18;
      out.leftLegRotZ = 0.58;
      out.rightLegRotZ = -0.58;
      out.leftShinRotX = 0.45;
      out.rightShinRotX = 0.45;
      out.leftArmRotZ = 1.25;
      out.rightArmRotZ = -1.25;
      out.leftArmRotX = -0.35;
      out.rightArmRotX = -0.35;
      break;
    }
    case 'GK_CATCH_LOW': {
      const cp = clamp(1 - ctx.gkAnimTimer / 0.56, 0, 1);
      const crouch = Math.sin(cp * Math.PI);
      out.bodyY = -0.34 * crouch;
      out.bodyRotX = 0.54 * crouch;
      out.torsoRotX = 0.52 * crouch;
      out.leftLegRotX = -0.58 * crouch;
      out.leftShinRotX = 1.05 * crouch;
      out.rightLegRotX = 0.48 * crouch;
      out.rightShinRotX = 1.32 * crouch;
      out.leftArmRotX = -1.65 + 0.55 * cp;
      out.rightArmRotX = -1.65 + 0.55 * cp;
      out.leftForearmRotX = -0.45 - 0.72 * cp;
      out.rightForearmRotX = -0.45 - 0.72 * cp;
      break;
    }
    case 'GK_CATCH': {
      out.bodyY = -0.04;
      out.torsoRotX = 0.16;
      out.leftArmRotX = -1.15;
      out.rightArmRotX = -1.15;
      out.leftForearmRotX = -1.2;
      out.rightForearmRotX = -1.2;
      break;
    }
    case 'GK_THROW_PUNT': {
      const k = clamp(ctx.gkAnimTimer / 0.42, 0, 1);
      const swing = Math.sin(k * Math.PI);
      out.bodyY = 0.12 * swing;
      out.torsoRotX = -0.22 * swing;
      out.rightLegRotX = -1.45 * swing;
      out.leftArmRotX = -1.1 * swing;
      out.rightArmRotX = 0.7 * swing;
      break;
    }

    case 'DRIB_SKILL_EXEC': {
      const sk = ctx.proSkillId ?? (ctx.skillType as ProSkillMoveId);
      const spec = SKILL_MOVE_SPECS[sk] ?? SKILL_MOVE_SPECS.SINGLE_STEPOVER;
      const dur = spec.duration;
      const sProg = clamp(1 - ctx.skillTimer / dur, 0, 1);
      const wave = Math.sin(sProg * Math.PI);
      const phase = ctx.skillPhase ?? 'EXECUTION';
      const phaseWeight = phase === 'START' ? 0.72 : phase === 'RECOVERY' ? 0.55 : 1.0;

      if (sk === 'ROULETTE') {
        out.bodyY = wave * 0.12;
        out.bodyRotY = sProg * Math.PI * 2;
        out.bodyRotZ = wave * 0.14;
        out.torsoRotX = 0.24;
        out.leftArmRotZ = 0.78;
        out.rightArmRotZ = -0.78;
        out.leftLegRotX = Math.sin(sProg * Math.PI * 2) * 0.58;
        out.rightLegRotX = -Math.sin(sProg * Math.PI * 2) * 0.58;
      } else if (sk === 'RAINBOW_FLICK') {
        out.bodyY = wave * 0.24;
        out.torsoRotX = 0.36 * wave;
        out.leftLegRotX = -0.36;
        out.leftShinRotX = 0.32;
        out.rightLegRotX = 0.88 * wave;
        out.rightShinRotX = 1.50 * wave;
        out.leftArmRotX = -0.7;
        out.rightArmRotX = -0.5;
        out.leftArmRotZ = 0.58;
        out.rightArmRotZ = -0.58;
      } else if (sk === 'SOMBRERO' || sk === 'FLAIR_HEEL') {
        out.bodyY = wave * 0.18;
        out.bodyRotY = sk === 'FLAIR_HEEL' ? sProg * Math.PI * 1.3 : 0;
        out.torsoRotX = sk === 'SOMBRERO' ? -0.18 * wave : 0.28 * wave;
        out.rightLegRotX = sk === 'SOMBRERO' ? -1.10 * wave : 0.92 * wave;
        out.rightShinRotX = sk === 'SOMBRERO' ? 0.28 : 0.80 * wave;
        out.leftArmRotZ = 0.58;
        out.rightArmRotZ = -0.58;
      } else if (sk === 'RABONA') {
        out.bodyY = wave * 0.12;
        out.bodyRotY = -0.48 * wave;
        out.bodyRotZ = 0.28 * wave;
        out.torsoRotX = 0.22;
        out.leftLegRotX = -0.24;
        out.rightLegRotX = -0.68 * wave;
        out.rightLegRotZ = 0.62 * wave;
        out.rightShinRotX = 1.05 * wave;
        out.leftArmRotZ = 0.85;
        out.rightArmRotZ = -0.55;
      } else if (sk === 'DRAG_BACK' || sk === 'V_TURN' || sk === 'L_TURN' || sk === 'DRAG_PUSH') {
        out.bodyY = wave * 0.06;
        out.bodyRotY = sk === 'DRAG_BACK' ? sProg * Math.PI : sk === 'V_TURN' ? sProg * Math.PI * 0.72 : -sProg * Math.PI * 0.55;
        out.bodyRotZ = -0.18 * wave;
        out.torsoRotX = 0.26 * wave;
        out.rightLegRotX = 0.62 * Math.sin(sProg * Math.PI * 2);
        out.rightShinRotX = 0.48;
        out.leftArmRotZ = 0.62;
        out.rightArmRotZ = -0.62;
      } else if (sk === 'FAKE_SHOT' || sk === 'FAKE_PASS') {
        const wind = sProg < 0.52 ? sProg / 0.52 : 1 - (sProg - 0.52) / 0.48;
        out.bodyY = sProg > 0.52 ? 0.06 * (1 - wind) : 0;
        out.bodyRotY = (sProg > 0.52 ? 0.62 : -0.2) * wave;
        out.bodyRotZ = sProg > 0.52 ? -0.30 * wave : 0.08;
        out.torsoRotX = 0.34 * wind;
        out.rightLegRotX = 0.92 * wind;
        out.rightShinRotX = 1.15 * wind;
        out.leftArmRotX = -0.92 * wind;
        out.rightArmRotX = 0.68 * wind;
      } else if (sk === 'BODY_FEINT' || sk === 'SHOULDER_DROP') {
        const drop = Math.sin(sProg * Math.PI * 2);
        out.bodyRotY = drop * 0.34 * phaseWeight;
        out.bodyRotZ = drop * 0.38 * phaseWeight;
        out.torsoRotX = 0.36 * wave;
        out.leftLegRotX = -0.42 * wave;
        out.rightLegRotX = 0.42 * wave;
        out.leftShinRotX = 0.54 * wave;
        out.rightShinRotX = 0.54 * wave;
        out.bodyY = solveFootPlacementY(out) - 0.06 * wave;
      } else if (sk === 'CHOP_LEFT' || sk === 'CHOP_RIGHT' || sk === 'HEEL_CHOP') {
        const sign = sk === 'CHOP_RIGHT' ? 1 : -1;
        out.bodyY = wave * 0.10;
        out.bodyRotY = sign * wave * 0.72;
        out.bodyRotZ = -sign * 0.28 * wave;
        out.torsoRotX = 0.24;
        out.rightLegRotX = 0.58 * wave;
        out.rightShinRotX = 0.92 * wave;
      } else if (sk === 'BALL_ROLL_LEFT' || sk === 'BALL_ROLL_RIGHT' || sk === 'LA_CROQUETA' || sk === 'DOUBLE_TOUCH') {
        const sign = sk === 'BALL_ROLL_LEFT' ? -1 : 1;
        const p2 = Math.sin(sProg * Math.PI * 2);
        out.bodyY = 0.06 * wave;
        out.bodyRotZ = sign * 0.24 * p2;
        out.torsoRotY = -sign * 0.26 * p2;
        out.rightLegRotZ = -sign * 0.44 * p2;
        out.leftLegRotZ = sign * 0.32 * p2;
        out.leftShinRotX = 0.32 * wave;
        out.rightShinRotX = 0.32 * wave;
        out.leftArmRotZ = 0.64;
        out.rightArmRotZ = -0.64;
      } else if (sk === 'NUTMEG' || sk === 'HEEL_TO_HEEL' || sk === 'STOP_AND_GO' || sk === 'DIRECTIONAL_BURST') {
        out.bodyY = 0.04 * wave;
        out.torsoRotX = 0.36 * wave;
        out.leftLegRotX = -0.64 * wave;
        out.rightLegRotX = 0.64 * wave;
        out.leftArmRotZ = 0.42;
        out.rightArmRotZ = -0.42;
      } else if (sk === 'SCISSORS_BURST' || sk === 'SINGLE_STEPOVER' || sk === 'DOUBLE_STEPOVER' || sk === 'REVERSE_STEPOVER' || sk === 'STEP_OVER') {
        const freq = sk === 'DOUBLE_STEPOVER' || sk === 'SCISSORS_BURST' ? 4.2 : 2.6;
        const sc = Math.sin(sProg * Math.PI * freq);
        out.bodyY = wave * 0.08;
        out.bodyRotZ = sc * 0.26;
        out.torsoRotX = 0.28;
        out.leftLegRotX = sc * 0.80;
        out.leftLegRotZ = Math.abs(sc) * 0.30;
        out.rightLegRotX = -sc * 0.80;
        out.rightLegRotZ = -Math.abs(sc) * 0.30;
        out.leftArmRotZ = 0.64;
        out.rightArmRotZ = -0.64;
      } else {
        const dir = sk === 'REVERSE_ELASTICO' || sk === 'OUTSIDE_FOOT_TOUCH' ? 1 : -1;
        out.bodyY = wave * 0.08;
        out.bodyRotZ = dir * Math.sin(sProg * Math.PI * 2) * 0.32;
        out.torsoRotX = 0.22;
        out.leftLegRotX = Math.sin(sProg * Math.PI * 3.8) * 0.72;
        out.rightLegRotX = -Math.sin(sProg * Math.PI * 3.8) * 0.72;
        out.rightLegRotZ = -dir * Math.sin(sProg * Math.PI * 2) * 0.36;
      }
      break;
    }

    case 'OTHER_THROW_IN': {
      out.torsoRotX = -0.18;
      out.leftArmRotX = -2.65;
      out.rightArmRotX = -2.65;
      out.leftForearmRotX = -0.45;
      out.rightForearmRotX = -0.45;
      out.leftLegRotX = -0.16;
      out.rightLegRotX = 0.22;
      out.leftShinRotX = 0.1;
      out.rightShinRotX = 0.18;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'OTHER_SET_PIECE': {
      out.torsoRotX = 0.12;
      out.leftLegRotZ = 0.18;
      out.rightLegRotZ = -0.18;
      out.leftArmRotZ = 0.45;
      out.rightArmRotZ = -0.45;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'OTHER_COMPLAINT': {
      out.torsoRotX = -0.14;
      out.leftArmRotX = -1.2;
      out.rightArmRotX = -1.2;
      out.leftArmRotZ = 0.85;
      out.rightArmRotZ = -0.85;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    default: {
      out.bodyY = solveFootPlacementY(out);
      break;
    }
  }
}

/**
 * Exponentially blend `currentPose` toward `targetPose` and apply to `PlayerRig` joints.
 * Guarantees smooth cross-fade transitions (zero visual popping/snapping).
 */
export function blendAndApplyRigPose(
  rig: PlayerRig,
  current: RigPose,
  target: RigPose,
  blendSpeed: number,
  dt: number,
): void {
  const alpha = clamp(1 - Math.exp(-blendSpeed * dt), 0, 1);

  current.bodyY = lerp(current.bodyY, target.bodyY, alpha);
  current.bodyRotX = lerp(current.bodyRotX, target.bodyRotX, alpha);
  current.bodyRotY = lerp(current.bodyRotY, target.bodyRotY, alpha);
  current.bodyRotZ = lerp(current.bodyRotZ, target.bodyRotZ, alpha);
  current.torsoRotX = lerp(current.torsoRotX, target.torsoRotX, alpha);
  current.torsoRotY = lerp(current.torsoRotY, target.torsoRotY, alpha);
  current.torsoRotZ = lerp(current.torsoRotZ, target.torsoRotZ, alpha);
  current.headRotX = lerp(current.headRotX, target.headRotX, alpha);
  current.headRotY = lerp(current.headRotY, target.headRotY, alpha);
  current.leftArmRotX = lerp(current.leftArmRotX, target.leftArmRotX, alpha);
  current.leftArmRotZ = lerp(current.leftArmRotZ, target.leftArmRotZ, alpha);
  current.rightArmRotX = lerp(current.rightArmRotX, target.rightArmRotX, alpha);
  current.rightArmRotZ = lerp(current.rightArmRotZ, target.rightArmRotZ, alpha);
  current.leftForearmRotX = lerp(current.leftForearmRotX, target.leftForearmRotX, alpha);
  current.rightForearmRotX = lerp(current.rightForearmRotX, target.rightForearmRotX, alpha);
  current.leftLegRotX = lerp(current.leftLegRotX, target.leftLegRotX, alpha);
  current.leftLegRotZ = lerp(current.leftLegRotZ, target.leftLegRotZ, alpha);
  current.rightLegRotX = lerp(current.rightLegRotX, target.rightLegRotX, alpha);
  current.rightLegRotZ = lerp(current.rightLegRotZ, target.rightLegRotZ, alpha);
  current.leftShinRotX = lerp(current.leftShinRotX, target.leftShinRotX, alpha);
  current.rightShinRotX = lerp(current.rightShinRotX, target.rightShinRotX, alpha);

  rig.body.position.y = current.bodyY;
  rig.body.rotation.set(current.bodyRotX, current.bodyRotY, current.bodyRotZ);
  rig.torso.rotation.set(current.torsoRotX, current.torsoRotY, current.torsoRotZ);
  rig.head.rotation.set(current.headRotX, current.headRotY, 0);
  rig.leftArm.rotation.set(current.leftArmRotX, 0, current.leftArmRotZ);
  rig.rightArm.rotation.set(current.rightArmRotX, 0, current.rightArmRotZ);
  rig.leftForearm.rotation.x = current.leftForearmRotX;
  rig.rightForearm.rotation.x = current.rightForearmRotX;
  rig.leftLeg.rotation.set(current.leftLegRotX, 0, current.leftLegRotZ);
  rig.rightLeg.rotation.set(current.rightLegRotX, 0, current.rightLegRotZ);
  rig.leftShin.rotation.x = current.leftShinRotX;
  rig.rightShin.rotation.x = current.rightShinRotX;
}
