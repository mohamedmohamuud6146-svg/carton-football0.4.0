import type { PlayerProfile } from '../types/game';

export type LocomotionGait =
  | 'IDLE'
  | 'WALK'
  | 'JOG'
  | 'RUN'
  | 'SPRINT'
  | 'EXPLOSIVE_ACCEL'
  | 'DECEL'
  | 'STOPPING'
  | 'SHARP_TURN'
  | 'DIAGONAL_RUN'
  | 'BACKWARD'
  | 'STRAFE_LEFT'
  | 'STRAFE_RIGHT'
  | 'SHIELD_RUN'
  | 'DRIBBLE_RUN'
  | 'LOST_POSSESSION_RUN'
  | 'RECOVERY_RUN'
  | 'JOCKEY';

export type TurnManeuverType = 'NONE' | 'TURN_45' | 'TURN_90' | 'TURN_180' | 'TURN_360';

export interface PlayerBiomechanicalProfile {
  walkSpeed: number; // m/s
  jogSpeed: number; // m/s
  sprintSpeed: number; // m/s
  accelRate: number; // exponential responsiveness
  explosiveBurstFactor: number; // initial acceleration kick (0..0.35)
  decelRate: number; // stopping friction / inertia rate
  turnRateLowSpeed: number; // rad/s when walking/jogging
  turnRateHighSpeed: number; // rad/s when sprinting at top speed
  minTurnRadius: number; // meters minimum turning radius at sprint
  balanceStability: number; // 0..1 resistance to stumble/contact loss
  shieldStrength: number; // 0..1 body shielding mass power
  touchTightness: number; // 0..1 dribble control tightness
  firstTouchCushion: number; // 0..1 incoming pass trap quality
  weakFootAbility: number; // 0..1 accuracy/power on weaker foot
  fatigueFactor: number; // 0.70..1.0 based on stamina
}

export interface CalibratedAnalogStick {
  x: number;
  z: number;
  mag: number;
  rawMag: number;
}

export interface LocomotionInput {
  moveX: number;
  moveZ: number;
  mag: number;
  sprint: boolean;
  closeControl: boolean;
  jockey: boolean;
  hasBall: boolean;
  isShielding?: boolean;
  isRecovering?: boolean;
  justLostPossession?: boolean;
  faceTargetYaw?: number | null; // e.g., facing ball when jockeying
  tempoMult: number;
  speedBonusMult?: number;
}

export interface LocomotionState {
  vx: number;
  vz: number;
  yaw: number;
  targetYaw: number;
  stridePhase: number;
  turnAccumDeg: number;
  turnSign: 1 | -1 | 0;
  stopTimer: number;
  leanPitch: number;
  leanBank: number;
}

export interface LocomotionStepResult {
  vx: number;
  vz: number;
  yaw: number;
  targetYaw: number;
  speed: number;
  gait: LocomotionGait;
  turnType: TurnManeuverType;
  turnAngleDeg: number;
  leanPitch: number;
  leanBank: number;
  strideDelta: number;
  isExplosiveAccel: boolean;
  isSuddenStop: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function normalizeAngleDiff(target: number, current: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function stepAngleSmooth(current: number, target: number, maxStepRad: number, blendAlpha: number): number {
  const diff = normalizeAngleDiff(target, current);
  const blended = diff * clamp(blendAlpha, 0, 1);
  const capped = clamp(blended, -maxStepRad, maxStepRad);
  let out = current + capped;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

/**
 * Calibrate raw analog stick / keyboard input with circular dead-zone,
 * diagonal normalization (prevents √2 diagonal speed exploit), and smooth response curve.
 */
export function calibrateAnalogInput(rawX: number, rawZ: number, deadZone = 0.12): CalibratedAnalogStick {
  const rawMag = Math.hypot(rawX, rawZ);
  if (rawMag <= deadZone) {
    return { x: 0, z: 0, mag: 0, rawMag };
  }
  const cappedMag = Math.min(1, rawMag);
  const normalized = (cappedMag - deadZone) / Math.max(0.01, 1 - deadZone);
  // Subtle S-curve gives crisp precision at low stick angles for Close Dribbling
  const curvedMag = clamp(Math.pow(normalized, 1.12), 0, 1);
  return {
    x: rawX / rawMag,
    z: rawZ / rawMag,
    mag: curvedMag,
    rawMag,
  };
}

/**
 * Derive measurable biomechanical differences per player from attributes + stamina.
 * Ensures fast nimble wingers vs heavy powerful center-backs handle distinctly.
 */
export function derivePlayerPhysicsProfile(
  profile: PlayerProfile,
  staminaPct: number,
): PlayerBiomechanicalProfile {
  const a = profile.attrs;
  const pacN = clamp((a.pac - 50) / 49, 0, 1);
  const accN = clamp((a.acc - 50) / 49, 0, 1);
  const driN = clamp((a.dri - 50) / 49, 0, 1);
  const phyN = clamp((a.phy - 50) / 49, 0, 1);
  const pasN = clamp((a.pas - 50) / 49, 0, 1);
  const posN = clamp((a.pos - 50) / 49, 0, 1);
  const staRatio = clamp(staminaPct / 100, 0, 1);

  // Fatigue erodes sprint speed, acceleration & balance below 55% stamina
  const fatigueFactor = staRatio >= 0.55 ? 0.94 + staRatio * 0.06 : 0.72 + (staRatio / 0.55) * 0.25;

  const walkSpeed = 2.15 + pacN * 0.35;
  const jogSpeed = (5.45 + pacN * 1.15) * (0.9 + fatigueFactor * 0.1);
  const sprintSpeed = (7.95 + pacN * 2.55) * fatigueFactor;

  const accelRate = (7.8 + accN * 6.8 + driN * 1.6) * (0.78 + fatigueFactor * 0.22);
  const explosiveBurstFactor = (0.08 + accN * 0.22) * fatigueFactor;
  const decelRate = 9.2 + driN * 3.6 + phyN * 2.0;

  // Agility & Balance control turning speed; taller/heavier players turn noticeably wider at sprint
  const heightPenalty = clamp((profile.heightCm - 178) / 35, -0.1, 0.22);
  const agility = driN * 0.65 + accN * 0.25 + posN * 0.1;
  const balanceStability = clamp(0.42 + phyN * 0.32 + driN * 0.26 - heightPenalty * 0.15, 0.3, 0.98) * (0.75 + fatigueFactor * 0.25);

  const turnRateLowSpeed = 9.8 + agility * 6.8;
  const turnRateHighSpeed = 4.6 + agility * 3.9 - heightPenalty * 0.9;
  const minTurnRadius = clamp(1.38 - agility * 0.62 + heightPenalty * 0.34, 0.52, 1.75);

  const touchTightness = clamp(0.48 + driN * 0.44 + posN * 0.08, 0.4, 0.98);
  const firstTouchCushion = clamp(0.42 + driN * 0.36 + pasN * 0.18 + posN * 0.08, 0.36, 0.98);

  // Weak foot ability derived from flair/technical profile & position (playmakers/legends higher)
  const hasTwoFootSkill =
    profile.skills.includes('OUTSIDE_CURLER') ||
    profile.skills.includes('DOUBLE_TOUCH') ||
    profile.rarity === 'LEGEND';
  const weakFootAbility = clamp(0.60 + pasN * 0.16 + driN * 0.14 + (hasTwoFootSkill ? 0.08 : 0), 0.56, 0.96);

  return {
    walkSpeed,
    jogSpeed,
    sprintSpeed,
    accelRate,
    explosiveBurstFactor,
    decelRate,
    turnRateLowSpeed,
    turnRateHighSpeed,
    minTurnRadius,
    balanceStability,
    shieldStrength: clamp(0.38 + phyN * 0.56 + (profile.heightCm - 170) / 140, 0.35, 0.98),
    touchTightness,
    firstTouchCushion,
    weakFootAbility,
    fatigueFactor,
  };
}

/**
 * Full biomechanical character locomotion step:
 * - True 360° angular velocity limits (high-speed sprint turns require more time & space!)
 * - Momentum/inertia on starts & sudden stops
 * - Context gait classification (Walk, Jog, Run, Sprint, Backward, Strafe L/R, Jockey, Stopping)
 * - Body leaning pitch/bank & non-skating stride increment
 */
export function stepCharacterLocomotion(
  state: LocomotionState,
  input: LocomotionInput,
  phys: PlayerBiomechanicalProfile,
  dt: number,
): LocomotionStepResult {
  const prevSpeed = Math.hypot(state.vx, state.vz);
  const hasMoveInput = input.mag > 0.08;

  // Determine target speed tier from stick magnitude + sprint/close-control modifiers
  const dribbleDrag = input.hasBall ? 0.91 + phys.touchTightness * 0.075 : 1.0;
  const closeDrag = input.closeControl ? 0.78 : 1.0;
  const jockeyDrag = input.jockey ? 0.74 : 1.0;
  const bonusMult = (input.speedBonusMult ?? 1) * input.tempoMult * dribbleDrag * closeDrag * jockeyDrag;

  let desiredMaxSpeed = 0;
  if (hasMoveInput) {
    if (input.sprint && !input.closeControl && !input.jockey && input.mag > 0.45) {
      desiredMaxSpeed = phys.sprintSpeed * input.mag * bonusMult;
    } else if (input.mag < 0.38) {
      desiredMaxSpeed = phys.walkSpeed * (input.mag / 0.38) * bonusMult;
    } else {
      const t = (input.mag - 0.38) / 0.62;
      desiredMaxSpeed = (phys.walkSpeed + (phys.jogSpeed - phys.walkSpeed) * t) * bonusMult;
    }
  }

  // Compute desired velocity vector
  let targetVx = hasMoveInput ? input.moveX * desiredMaxSpeed : 0;
  let targetVz = hasMoveInput ? input.moveZ * desiredMaxSpeed : 0;

  // Compute turn angle relative to current velocity/facing to apply realistic high-speed turning inertia!
  const desiredYaw =
    input.jockey && input.faceTargetYaw !== undefined && input.faceTargetYaw !== null
      ? input.faceTargetYaw
      : hasMoveInput
      ? Math.atan2(input.moveX, input.moveZ)
      : state.targetYaw;

  const yawDelta = normalizeAngleDiff(desiredYaw, state.yaw);
  const yawDeltaAbs = Math.abs(yawDelta);
  const yawDeltaDeg = (yawDeltaAbs * 180) / Math.PI;

  // High-speed turning naturally trims top velocity while planting the outside foot through sharp cuts (> 50°)
  const speedNorm = clamp(prevSpeed / Math.max(1, phys.sprintSpeed), 0, 1);
  if (hasMoveInput && yawDeltaAbs > 0.88 && speedNorm > 0.40) {
    const cornerBrake = 1 - Math.min(0.40, (yawDeltaAbs / Math.PI) * speedNorm * (0.50 - phys.balanceStability * 0.18));
    targetVx *= cornerBrake;
    targetVz *= cornerBrake;
  }

  // Explosive acceleration burst when accelerating cleanly from low speed into alignment
  const alignedDot = hasMoveInput && prevSpeed > 0.25 ? (state.vx * input.moveX + state.vz * input.moveZ) / prevSpeed : 1;
  const isExplosiveAccel = hasMoveInput && prevSpeed < 3.6 && desiredMaxSpeed > 6.5 && alignedDot > 0.55;
  const isReversing = hasMoveInput && alignedDot < -0.28 && prevSpeed > 2.0;
  const isDecelerating = !hasMoveInput || desiredMaxSpeed < prevSpeed - 1.1 || isReversing;
  const isSuddenStop = prevSpeed > 4.0 && (!hasMoveInput || alignedDot < -0.55);

  const effectiveRate = isDecelerating
    ? phys.decelRate * (isReversing ? 1.18 : 1.0)
    : phys.accelRate * (isExplosiveAccel ? 1 + phys.explosiveBurstFactor : 1.0);
  const velBlend = 1 - Math.exp(-effectiveRate * dt);

  const nextVx = state.vx + (targetVx - state.vx) * velBlend;
  const nextVz = state.vz + (targetVz - state.vz) * velBlend;
  const nextSpeed = Math.hypot(nextVx, nextVz);

  // Stop jitter clamp when idle & nearly stationary
  const finalVx = !hasMoveInput && nextSpeed < 0.08 ? 0 : nextVx;
  const finalVz = !hasMoveInput && nextSpeed < 0.08 ? 0 : nextVz;
  const finalSpeed = Math.hypot(finalVx, finalVz);

  // Smooth 360° angular velocity scaled by movement speed & agility (never instant teleport rotation!)
  const turnRate = phys.turnRateLowSpeed + (phys.turnRateHighSpeed - phys.turnRateLowSpeed) * speedNorm;
  const maxStepRad = turnRate * dt;
  const nextYaw = hasMoveInput || input.jockey
    ? stepAngleSmooth(state.yaw, desiredYaw, maxStepRad, 1 - Math.exp(-turnRate * dt))
    : state.yaw;

  // Track cumulative turning angle for 45° / 90° / 180° / 360° animation feedback
  const stepYaw = normalizeAngleDiff(nextYaw, state.yaw);
  let turnAccumDeg = state.turnAccumDeg;
  let turnSign = state.turnSign;
  if (Math.abs(stepYaw) > 0.008) {
    const s: 1 | -1 = stepYaw >= 0 ? 1 : -1;
    if (turnSign !== s) {
      turnAccumDeg = 0;
      turnSign = s;
    }
    turnAccumDeg = Math.min(365, turnAccumDeg + (Math.abs(stepYaw) * 180) / Math.PI);
  } else {
    turnAccumDeg = Math.max(0, turnAccumDeg - 320 * dt);
    if (turnAccumDeg <= 1) turnSign = 0;
  }

  let turnType: TurnManeuverType = 'NONE';
  if (yawDeltaDeg > 25 || turnAccumDeg > 32) {
    const effectiveTurn = Math.max(yawDeltaDeg, turnAccumDeg);
    if (effectiveTurn >= 250) turnType = 'TURN_360';
    else if (effectiveTurn >= 130) turnType = 'TURN_180';
    else if (effectiveTurn >= 68) turnType = 'TURN_90';
    else turnType = 'TURN_45';
  }

  // Classify gait including directional backward/sideways movement relative to facing yaw!
  let gait: LocomotionGait = 'IDLE';
  const fwdX = Math.sin(nextYaw);
  const fwdZ = Math.cos(nextYaw);
  const rightX = Math.cos(nextYaw);
  const rightZ = -Math.sin(nextYaw);

  if (finalSpeed < 0.25) {
    gait = isSuddenStop || state.stopTimer > 0.02 ? 'STOPPING' : 'IDLE';
  } else if (input.jockey) {
    const fwdComp = (finalVx * fwdX + finalVz * fwdZ) / finalSpeed;
    const sideComp = (finalVx * rightX + finalVz * rightZ) / finalSpeed;
    if (fwdComp < -0.45) gait = 'BACKWARD';
    else if (Math.abs(sideComp) > 0.58) gait = sideComp > 0 ? 'STRAFE_RIGHT' : 'STRAFE_LEFT';
    else gait = 'JOCKEY';
  } else {
    const fwdComp = (finalVx * fwdX + finalVz * fwdZ) / finalSpeed;
    const sideComp = (finalVx * rightX + finalVz * rightZ) / finalSpeed;
    if (fwdComp < -0.48 && finalSpeed < 5.2) {
      gait = 'BACKWARD';
    } else if (Math.abs(sideComp) > 0.65 && finalSpeed < 5.4) {
      gait = sideComp > 0 ? 'STRAFE_RIGHT' : 'STRAFE_LEFT';
    } else if (isSuddenStop && finalSpeed < prevSpeed) {
      gait = 'STOPPING';
    } else if (input.isShielding && input.hasBall) {
      gait = 'SHIELD_RUN';
    } else if (input.justLostPossession && finalSpeed > 2.2) {
      gait = 'LOST_POSSESSION_RUN';
    } else if (input.isRecovering && finalSpeed > 2.8) {
      gait = 'RECOVERY_RUN';
    } else if (isExplosiveAccel && finalSpeed > 1.2) {
      gait = 'EXPLOSIVE_ACCEL';
    } else if (yawDeltaAbs > 0.85 && finalSpeed > 3.2) {
      gait = 'SHARP_TURN';
    } else if (isDecelerating && prevSpeed - finalSpeed > 0.14 && finalSpeed > 1.6) {
      gait = 'DECEL';
    } else if (Math.abs(sideComp) > 0.34 && fwdComp > 0.45 && finalSpeed > 2.6) {
      gait = 'DIAGONAL_RUN';
    } else if (input.hasBall && finalSpeed >= phys.walkSpeed && finalSpeed < phys.jogSpeed * 1.06) {
      gait = 'DRIBBLE_RUN';
    } else if (finalSpeed >= phys.jogSpeed * 1.06) {
      gait = 'SPRINT';
    } else if (finalSpeed >= phys.jogSpeed * 0.62) {
      gait = 'RUN';
    } else if (finalSpeed >= phys.walkSpeed * 1.05) {
      gait = 'JOG';
    } else {
      gait = 'WALK';
    }
  }

  // Dynamic body lean (forward pitch during sprint/accel, backward brace during stop, inward bank during turns)
  const targetLeanPitch = isSuddenStop
    ? -0.20
    : clamp(0.05 + (finalSpeed / Math.max(1, phys.sprintSpeed)) * 0.24 + (isExplosiveAccel ? 0.08 : 0), -0.22, 0.36);
  const targetLeanBank = clamp(-yawDelta * 0.24 * (0.35 + speedNorm * 0.65), -0.28, 0.28);

  const leanBlend = 1 - Math.exp(-12 * dt);
  const leanPitch = state.leanPitch + (targetLeanPitch - state.leanPitch) * leanBlend;
  const leanBank = state.leanBank + (targetLeanBank - state.leanBank) * leanBlend;

  // Stride phase increment locked to physical ground speed (strideLength ≈ 0.85 + speed*0.075 -> no foot skating!)
  const strideLen = 0.82 + finalSpeed * 0.072;
  const strideDelta = finalSpeed > 0.15 ? (finalSpeed / strideLen) * Math.PI * dt : 0;

  return {
    vx: finalVx,
    vz: finalVz,
    yaw: nextYaw,
    targetYaw: desiredYaw,
    speed: finalSpeed,
    gait,
    turnType,
    turnAngleDeg: Math.max(yawDeltaDeg, turnAccumDeg),
    leanPitch,
    leanBank,
    strideDelta,
    isExplosiveAccel,
    isSuddenStop,
  };
}
