import { BALL_RADIUS, type PlayerProfile } from '../types/game';

// =========================================================================
// SYSTEM 02 — Physical Player Collisions, Balance & Contact Reactions
// =========================================================================

export type PhysicalContactKind =
  | 'NONE'
  | 'LIGHT_CONTACT'
  | 'STRONG_SHOULDER'
  | 'STUMBLE'
  | 'FALL_FORWARD'
  | 'FALL_SIDE';

export interface PlayerBodyContactInput {
  ax: number;
  az: number;
  avx: number;
  avz: number;
  aYaw: number;
  aStrength: number; // 0..1
  aBalance: number; // 0..1
  aMassKg: number;
  aStamina: number; // 0..100
  aShielding: boolean;
  bx: number;
  bz: number;
  bvx: number;
  bvz: number;
  bYaw: number;
  bStrength: number; // 0..1
  bBalance: number; // 0..1
  bMassKg: number;
  bStamina: number; // 0..100
  bShielding: boolean;
  minRadiusSum?: number;
  ball?: { x: number; y: number; z: number; vx: number; vz: number } | null;
}

export interface PlayerBodyContactResult {
  collided: boolean;
  pushAx: number;
  pushAz: number;
  pushBx: number;
  pushBz: number;
  contactA: PhysicalContactKind;
  contactB: PhysicalContactKind;
  staggerA: number; // seconds
  staggerB: number; // seconds
  fallA: 'NONE' | 'FORWARD' | 'SIDE';
  fallB: 'NONE' | 'FORWARD' | 'SIDE';
  staminaLossA: number;
  staminaLossB: number;
  ballImpulseX: number;
  ballImpulseZ: number;
  impactIntensity: number; // 0..1
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Resolves realistic shoulder-to-shoulder & running body collisions between two players.
 * Never lets players pass through each other, never causes unrealistic bouncing,
 * and transfers natural impulse to the ball when contact happens close to it.
 */
export function resolvePlayerBodyCollision(inp: PlayerBodyContactInput): PlayerBodyContactResult {
  const minSum = inp.minRadiusSum ?? 0.88;
  const dx = inp.bx - inp.ax;
  const dz = inp.bz - inp.az;
  const dist = Math.hypot(dx, dz);

  if (dist >= minSum || dist < 1e-4) {
    return {
      collided: false,
      pushAx: 0,
      pushAz: 0,
      pushBx: 0,
      pushBz: 0,
      contactA: 'NONE',
      contactB: 'NONE',
      staggerA: 0,
      staggerB: 0,
      fallA: 'NONE',
      fallB: 'NONE',
      staminaLossA: 0,
      staminaLossB: 0,
      ballImpulseX: 0,
      ballImpulseZ: 0,
      impactIntensity: 0,
    };
  }

  const nx = dx / dist;
  const nz = dz / dist;
  const overlap = minSum - dist;

  // Effective physical leverage incorporates mass, strength, shielding stance & fatigue
  const aStaMult = 0.72 + clamp(inp.aStamina / 100, 0, 1) * 0.28;
  const bStaMult = 0.72 + clamp(inp.bStamina / 100, 0, 1) * 0.28;
  const aForce = (inp.aMassKg / 75) * (0.65 + inp.aStrength * 0.7) * (inp.aShielding ? 1.24 : 1.0) * aStaMult;
  const bForce = (inp.bMassKg / 75) * (0.65 + inp.bStrength * 0.7) * (inp.bShielding ? 1.24 : 1.0) * bStaMult;
  const totalForce = Math.max(0.5, aForce + bForce);

  // Stronger / shielding player absorbs much less positional displacement
  const pushAx = -nx * overlap * (bForce / totalForce);
  const pushAz = -nz * overlap * (bForce / totalForce);
  const pushBx = nx * overlap * (aForce / totalForce);
  const pushBz = nz * overlap * (aForce / totalForce);

  // Closing speed determines severity (gentle brushing never triggers dramatic falls)
  const relVx = inp.avx - inp.bvx;
  const relVz = inp.avz - inp.bvz;
  const closingSpeed = Math.max(0, relVx * nx + relVz * nz);
  const impactIntensity = clamp(closingSpeed / 8.5 + overlap * 0.5, 0.08, 1.0);

  // Check contact angle relative to each player's facing direction (front/back vs shoulder-to-shoulder)
  const aFaceDot = Math.sin(inp.aYaw) * nx + Math.cos(inp.aYaw) * nz;
  const bFaceDot = Math.sin(inp.bYaw) * -nx + Math.cos(inp.bYaw) * -nz;

  const evalSide = (oppForce: number, ownForce: number, balance: number, faceDot: number): {
    kind: PhysicalContactKind;
    stagger: number;
    fall: 'NONE' | 'FORWARD' | 'SIDE';
  } => {
    const ratio = oppForce / Math.max(0.3, ownForce);
    const vulnerability = impactIntensity * ratio * (1.28 - balance * 0.62);
    if (vulnerability < 0.28) return { kind: 'LIGHT_CONTACT', stagger: 0, fall: 'NONE' };
    if (vulnerability < 0.54) return { kind: 'STRONG_SHOULDER', stagger: 0.16, fall: 'NONE' };
    if (vulnerability < 0.86) return { kind: 'STUMBLE', stagger: 0.34, fall: 'NONE' };
    const fallDir = Math.abs(faceDot) > 0.55 ? 'FORWARD' : 'SIDE';
    return {
      kind: fallDir === 'FORWARD' ? 'FALL_FORWARD' : 'FALL_SIDE',
      stagger: 0.58,
      fall: fallDir,
    };
  };

  const resA = evalSide(bForce, aForce, inp.aBalance, aFaceDot);
  const resB = evalSide(aForce, bForce, inp.bBalance, bFaceDot);

  // Natural ball nudge when collision occurs within reach of the ball
  let ballImpulseX = 0;
  let ballImpulseZ = 0;
  if (inp.ball && inp.ball.y < 0.9) {
    const midX = (inp.ax + inp.bx) * 0.5;
    const midZ = (inp.az + inp.bz) * 0.5;
    const bDist = Math.hypot(inp.ball.x - midX, inp.ball.z - midZ);
    if (bDist < 1.35) {
      const winnerDir = aForce >= bForce ? 1 : -1;
      const strength = clamp(impactIntensity * 2.2, 0.3, 2.8);
      ballImpulseX = nx * winnerDir * strength;
      ballImpulseZ = nz * winnerDir * strength;
    }
  }

  return {
    collided: true,
    pushAx,
    pushAz,
    pushBx,
    pushBz,
    contactA: resA.kind,
    contactB: resB.kind,
    staggerA: resA.stagger,
    staggerB: resB.stagger,
    fallA: resA.fall,
    fallB: resB.fall,
    staminaLossA: impactIntensity * (bForce / totalForce) * 1.4,
    staminaLossB: impactIntensity * (aForce / totalForce) * 1.4,
    ballImpulseX,
    ballImpulseZ,
    impactIntensity,
  };
}

// =========================================================================
// SYSTEM 03 — Aerial Jumping, 11-Phase Header Sequence & Aerial Duels
// =========================================================================

export type HeaderKind =
  | 'STANDING_JUMP'
  | 'RUNNING_JUMP'
  | 'VERTICAL_JUMP'
  | 'FORWARD_JUMP'
  | 'DEFENSIVE_HEADER'
  | 'ATTACKING_HEADER'
  | 'POWERFUL_HEADER'
  | 'DIRECTIONAL_HEADER'
  | 'DIVING_HEADER';

export type HeaderSequencePhase =
  | 'READ_BALL'
  | 'ADJUST_POS'
  | 'PREPARE_LEGS'
  | 'BEND_KNEES'
  | 'PUSH_OFF'
  | 'RISE_BODY'
  | 'ROTATE_TORSO'
  | 'FOREHEAD_CONTACT'
  | 'BALL_IMPULSE'
  | 'LANDING'
  | 'RECOVER_BALANCE';

export function getHeaderSequencePhase(progress01: number): HeaderSequencePhase {
  const p = clamp(progress01, 0, 1);
  if (p < 0.08) return 'READ_BALL';
  if (p < 0.16) return 'ADJUST_POS';
  if (p < 0.24) return 'PREPARE_LEGS';
  if (p < 0.34) return 'BEND_KNEES';
  if (p < 0.44) return 'PUSH_OFF';
  if (p < 0.56) return 'RISE_BODY';
  if (p < 0.66) return 'ROTATE_TORSO';
  if (p < 0.74) return 'FOREHEAD_CONTACT';
  if (p < 0.82) return 'BALL_IMPULSE';
  if (p < 0.92) return 'LANDING';
  return 'RECOVER_BALANCE';
}

export interface AerialContestant {
  id: string;
  team: 'home' | 'away';
  heightCm: number;
  jumping: number; // 0..1
  headingAccuracy: number; // 0..1
  strength: number; // 0..1
  positioning: number; // 0..1
  anticipation: number; // 0..1
  balance: number; // 0..1
  distToBall: number;
  speed: number;
  timingScore: number; // 0..1
}

export interface AerialDuelOutcome {
  winnerId: string;
  headerKind: HeaderKind;
  peakHeadHeightM: number;
  impulseSpeed: number;
  impulseVy: number;
  accuracySpreadRad: number;
  contactOccurred: boolean;
}

/**
 * Resolves a realistic aerial duel between one or more jumpers using height, jump,
 * strength, timing, balance, positioning, and anticipation — only succeeds if the
 * ball is genuinely within forehead contact reach (never teleports ball to head).
 */
export function evaluateAerialDuel(
  ballY: number,
  contestants: AerialContestant[],
  aimingAtGoal: boolean,
  isDefensiveClear: boolean,
): AerialDuelOutcome | null {
  if (!contestants.length) return null;

  let best: AerialContestant | null = null;
  let bestScore = -1e9;
  let bestReach = 0;

  for (const c of contestants) {
    if (c.distToBall > 2.65) continue;
    const baseHeadM = (c.heightCm / 100) * 0.96;
    const jumpGain = 0.28 + c.jumping * 0.62 + (c.speed > 4.2 ? 0.14 : 0);
    const reachM = baseHeadM + jumpGain;
    // Ball must be physically reachable near forehead height
    if (ballY > reachM + 0.42 || ballY < 0.85) continue;

    const score =
      reachM * 1.1 +
      c.strength * 0.45 +
      c.positioning * 0.35 +
      c.anticipation * 0.32 +
      c.timingScore * 0.55 +
      c.balance * 0.25 -
      c.distToBall * 0.65;

    if (score > bestScore) {
      bestScore = score;
      best = c;
      bestReach = reachM;
    }
  }

  if (!best) return null;

  let headerKind: HeaderKind = 'DIRECTIONAL_HEADER';
  if (ballY < 1.38 && best.distToBall > 0.95 && best.speed > 3.6) {
    headerKind = 'DIVING_HEADER';
  } else if (isDefensiveClear) {
    headerKind = 'DEFENSIVE_HEADER';
  } else if (aimingAtGoal && best.strength > 0.72 && best.timingScore > 0.65) {
    headerKind = 'POWERFUL_HEADER';
  } else if (aimingAtGoal) {
    headerKind = 'ATTACKING_HEADER';
  } else if (best.speed > 4.0) {
    headerKind = 'RUNNING_JUMP';
  } else {
    headerKind = 'STANDING_JUMP';
  }

  const powerBase = headerKind === 'POWERFUL_HEADER' ? 20.5 : headerKind === 'DIVING_HEADER' ? 19.2 : headerKind === 'DEFENSIVE_HEADER' ? 22.0 : 16.5;
  const impulseSpeed = powerBase * (0.82 + best.strength * 0.24 + best.timingScore * 0.16);
  const impulseVy = headerKind === 'DEFENSIVE_HEADER' ? 7.8 : clamp(1.2 - (ballY - 1.9) * 1.6, -1.8, 3.6);
  const accuracySpreadRad = clamp((1 - best.headingAccuracy) * 0.16 + (1 - best.timingScore) * 0.10, 0.015, 0.24);

  return {
    winnerId: best.id,
    headerKind,
    peakHeadHeightM: bestReach,
    impulseSpeed,
    impulseVy,
    accuracySpreadRad,
    contactOccurred: true,
  };
}

// =========================================================================
// SYSTEM 04 — Advanced Free-Kick Styles, Run-Ups & Accuracy
// =========================================================================

export type FreeKickTechnique =
  | 'DIRECT'
  | 'INDIRECT'
  | 'CURLED'
  | 'POWER'
  | 'KNUCKLEBALL'
  | 'LOW'
  | 'HIGH';

export interface FreeKickTechniqueSpec {
  technique: FreeKickTechnique;
  runUpSteps: number;
  runUpAngleRad: number; // lateral approach angle relative to target line (flipped by preferred foot)
  spinYMult: number;
  topspin: number;
  speedMult: number;
  minVy: number;
  maxVy: number;
  dispersionRad: number;
}

export function resolveFreeKickTechniqueSpec(params: {
  technique: FreeKickTechnique;
  preferredFoot: 'L' | 'R';
  curveAttr: number; // 0..1
  powerAttr: number; // 0..1
  finishingAttr: number; // 0..1
  balanceAttr: number; // 0..1
  weakFootAttr: number; // 0..1
  composureAttr: number; // 0..1
  dist: number;
  pressure: number; // 0..1
  usingWeakFoot?: boolean;
}): FreeKickTechniqueSpec {
  const footSign = params.preferredFoot === 'R' ? -1 : 1;
  const skillFactor =
    params.curveAttr * 0.28 +
    params.finishingAttr * 0.24 +
    params.balanceAttr * 0.16 +
    params.composureAttr * 0.18 +
    params.powerAttr * 0.14;
  const weakPenalty = params.usingWeakFoot ? 1.35 - params.weakFootAttr * 0.35 : 1.0;
  const distFactor = clamp(params.dist / 26, 0.75, 1.45);
  const pressurePenalty = 1 + params.pressure * 0.38;
  const baseDisp = clamp((0.068 - skillFactor * 0.048) * weakPenalty * distFactor * pressurePenalty, 0.008, 0.12);

  switch (params.technique) {
    case 'POWER':
      return {
        technique: 'POWER',
        runUpSteps: 5,
        runUpAngleRad: footSign * 0.22,
        spinYMult: 0.35,
        topspin: 5.8,
        speedMult: 1.12,
        minVy: 8.2,
        maxVy: 17.5,
        dispersionRad: baseDisp * 1.1,
      };
    case 'KNUCKLEBALL':
      return {
        technique: 'KNUCKLEBALL',
        runUpSteps: 4,
        runUpAngleRad: footSign * 0.10,
        spinYMult: 0.12,
        topspin: 6.8,
        speedMult: 1.09,
        minVy: 8.8,
        maxVy: 17.5,
        dispersionRad: baseDisp * 1.25,
      };
    case 'LOW':
      return {
        technique: 'LOW',
        runUpSteps: 3,
        runUpAngleRad: footSign * 0.32,
        spinYMult: 0.25,
        topspin: 0.4,
        speedMult: 1.06,
        minVy: 1.4,
        maxVy: 3.2,
        dispersionRad: baseDisp * 0.85,
      };
    case 'HIGH':
      return {
        technique: 'HIGH',
        runUpSteps: 4,
        runUpAngleRad: footSign * 0.56,
        spinYMult: 0.92,
        topspin: 2.2,
        speedMult: 0.94,
        minVy: 10.2,
        maxVy: 18.2,
        dispersionRad: baseDisp * 0.92,
      };
    case 'INDIRECT':
      return {
        technique: 'INDIRECT',
        runUpSteps: 2,
        runUpAngleRad: footSign * 0.38,
        spinYMult: 0.40,
        topspin: 1.5,
        speedMult: 0.86,
        minVy: 1.6,
        maxVy: 11.5,
        dispersionRad: baseDisp * 0.75,
      };
    case 'DIRECT':
    case 'CURLED':
    default:
      return {
        technique: params.technique,
        runUpSteps: 4,
        runUpAngleRad: footSign * 0.62,
        spinYMult: 1.0,
        topspin: 4.6,
        speedMult: 1.0,
        minVy: 8.5,
        maxVy: 17.5,
        dispersionRad: baseDisp,
      };
  }
}

// =========================================================================
// SYSTEM 05 — 15 Pass/Cross Types, Smart Selection & First-Touch Quality
// =========================================================================

export type AdvancedPassType =
  | 'SHORT'
  | 'LONG'
  | 'DRIVEN'
  | 'THROUGH'
  | 'LOFTED'
  | 'LOB'
  | 'ONE_TOUCH'
  | 'FIRST_TIME'
  | 'BACK'
  | 'DIAGONAL'
  | 'CROSS'
  | 'LOW_CROSS'
  | 'HIGH_CROSS'
  | 'EARLY_CROSS'
  | 'CUTBACK';

export interface PassCandidateMate {
  id: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
}

export interface PassSelectionResult {
  mateId: string;
  leadX: number;
  leadZ: number;
  score: number;
  laneSafety: number; // 0..1
}

/**
 * Selects the best pass receiver considering analog aim direction, teammate run vector,
 * speed, space ahead, body orientation, vision, and opponent interception cones.
 */
export function selectBestPassTargetPro(params: {
  passerX: number;
  passerZ: number;
  passerYaw: number;
  aimX: number;
  aimZ: number;
  mates: PassCandidateMate[];
  opponents: ReadonlyArray<{ x: number; z: number }>;
  passType: AdvancedPassType;
  visionStat: number; // 0..1
}): PassSelectionResult | null {
  if (!params.mates.length) return null;
  const aimLen = Math.hypot(params.aimX, params.aimZ) || 1;
  const ax = params.aimX / aimLen;
  const az = params.aimZ / aimLen;
  const faceX = Math.sin(params.passerYaw);
  const faceZ = Math.cos(params.passerYaw);

  let best: PassSelectionResult | null = null;

  for (const m of params.mates) {
    const dx = m.x - params.passerX;
    const dz = m.z - params.passerZ;
    const dist = Math.hypot(dx, dz);
    if (dist < 1.8) continue;

    const ux = dx / dist;
    const uz = dz / dist;
    const aimDot = ux * ax + uz * az;
    const faceDot = ux * faceX + uz * faceZ;

    // Interception zone check along segment from passer to receiver
    let minOppLaneDist = 99;
    for (const o of params.opponents) {
      const ox = o.x - params.passerX;
      const oz = o.z - params.passerZ;
      const proj = ox * ux + oz * uz;
      if (proj <= 0.8 || proj >= dist - 0.5) continue;
      const perp = Math.abs(ox * -uz + oz * ux);
      if (perp < minOppLaneDist) minOppLaneDist = perp;
    }
    const isAerial = params.passType === 'LOFTED' || params.passType === 'LOB' || params.passType === 'CROSS' || params.passType === 'HIGH_CROSS';
    const laneSafety = isAerial ? 0.88 : clamp((minOppLaneDist - 0.65) / 2.8, 0.05, 1.0);

    // Lead distance adapts to pass type and teammate running velocity
    const leadTime =
      params.passType === 'THROUGH' || params.passType === 'EARLY_CROSS'
        ? 0.52 + params.visionStat * 0.24
        : params.passType === 'LONG' || params.passType === 'DIAGONAL'
        ? 0.42
        : 0.22;
    const leadX = m.x + m.vx * leadTime;
    const leadZ = m.z + m.vz * leadTime;

    const distPenalty =
      params.passType === 'SHORT' || params.passType === 'ONE_TOUCH'
        ? Math.max(0, dist - 16) * 0.08
        : params.passType === 'LONG' || params.passType === 'DIAGONAL'
        ? Math.abs(dist - 28) * 0.03
        : 0;

    const score = aimDot * 3.8 + laneSafety * 1.45 + faceDot * 0.45 - distPenalty + params.visionStat * 0.22;
    if (!best || score > best.score) {
      best = { mateId: m.id, leadX, leadZ, score, laneSafety };
    }
  }
  return best;
}

export interface FirstTouchResult {
  quality: number; // 0..1
  spillDistanceM: number; // 0 = velcro trap, > 1.2 = heavy loose touch!
  isHeavyTouch: boolean;
  pushVx: number;
  pushVz: number;
}

/**
 * Evaluates realistic first-touch trapping quality:
 * Skilled players cushion hard aerial/driven passes cleanly; pressured or fatigued
 * players with lower control spill the ball realistically away from their feet.
 */
export function evaluateFirstTouchQuality(params: {
  profile: PlayerProfile;
  ballVx: number;
  ballVz: number;
  ballHeight: number;
  nearestDefenderDist: number;
  staminaPct: number;
  moveDirX: number;
  moveDirZ: number;
}): FirstTouchResult {
  const incomingSpeed = Math.hypot(params.ballVx, params.ballVz);
  const controlAttr = (params.profile.attrs.dri * 0.65 + params.profile.attrs.pas * 0.25 + params.profile.attrs.pos * 0.1) / 99;
  const staPenalty = params.staminaPct < 35 ? (35 - params.staminaPct) * 0.006 : 0;
  const speedDifficulty = clamp((incomingSpeed - 12) / 36, 0, 0.36);
  const airDifficulty = clamp((params.ballHeight - BALL_RADIUS - 0.35) / 3.4, 0, 0.24);
  const pressDifficulty = params.nearestDefenderDist < 2.2 ? 0.12 : params.nearestDefenderDist < 3.6 ? 0.05 : 0;

  const quality = clamp(controlAttr + 0.18 - speedDifficulty - airDifficulty - pressDifficulty - staPenalty, 0.18, 0.98);
  const spillDistanceM = clamp((1 - quality) * 1.95 + (incomingSpeed > 22 ? 0.28 : 0), 0.16, 2.4);
  const isHeavyTouch = spillDistanceM > 1.1;

  // Direction of cushion follows player movement intent if provided, else slight deflection along ball vector
  const mLen = Math.hypot(params.moveDirX, params.moveDirZ);
  const dirX = mLen > 0.12 ? params.moveDirX / mLen : incomingSpeed > 0.1 ? params.ballVx / incomingSpeed : 0;
  const dirZ = mLen > 0.12 ? params.moveDirZ / mLen : incomingSpeed > 0.1 ? params.ballVz / incomingSpeed : 0;
  const spillSpeed = spillDistanceM * 2.15;

  return {
    quality,
    spillDistanceM,
    isHeavyTouch,
    pushVx: dirX * spillSpeed,
    pushVz: dirZ * spillSpeed,
  };
}
