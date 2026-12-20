import type { TeamSide } from '../types/game';

export interface GoalProbabilityParams {
  shooterX: number;
  shooterZ: number;
  goalX: number;
  goalWidth: number;
  gkZ: number;
  gkX: number;
  gkSkill?: number; // 0..1 normalized GK ability
  shooterSkill?: number; // 0..1 normalized SHO/CUR ability
  wallCount?: number; // number of defenders in wall (free kicks)
  isPenalty?: boolean;
  isFreeKick?: boolean;
  aimZ?: number; // intended aim Z on goal line (-goalWidth/2 .. goalWidth/2)
  power?: number; // 0..1 shot charge
}

/**
 * Computes a realistic live goal probability percentage (xG % style, 1..95)
 * from shot distance, open angle between goalposts, wall obstruction,
 * goalkeeper offset from the angle bisector, and shot power sweet-spot.
 */
export function computeGoalProbabilityPct(params: GoalProbabilityParams): number {
  const {
    shooterX,
    shooterZ,
    goalX,
    goalWidth,
    gkZ,
    gkSkill = 0.78,
    shooterSkill = 0.8,
    wallCount = 0,
    isPenalty = false,
    isFreeKick = false,
    aimZ = 0,
    power = 0.65,
  } = params;

  const dx = goalX - shooterX;
  const dist = Math.hypot(dx, shooterZ);

  if (isPenalty) {
    const cornerBonus = Math.min(18, Math.abs(aimZ) / Math.max(0.5, goalWidth * 0.45) * 18);
    const gkSeparation = Math.min(14, Math.abs(aimZ - gkZ) * 3.8);
    const powerPen = power > 0.92 ? -10 : power < 0.25 ? -8 : 4;
    const raw = 66 + cornerBonus * 0.45 + gkSeparation * 0.55 + (shooterSkill - gkSkill) * 16 + powerPen;
    return Math.round(Math.max(22, Math.min(92, raw)));
  }

  // Compute true horizontal shooting angle subtended by the two goalposts
  const halfG = goalWidth * 0.5;
  const a1 = Math.atan2(-halfG - shooterZ, dx);
  const a2 = Math.atan2(halfG - shooterZ, dx);
  let subtendedAngle = Math.abs(a2 - a1);
  if (subtendedAngle > Math.PI) subtendedAngle = Math.PI * 2 - subtendedAngle;

  // Base xG from distance & shooting angle
  const angleFactor = Math.min(1.0, subtendedAngle / 0.58);
  const distFactor = Math.exp(-Math.max(0, dist - 7.5) / 14.5);
  let prob = (12 + 64 * angleFactor * distFactor);

  // Free kick specific calibration (depends on wall, corner aim, and GK angle)
  if (isFreeKick) {
    prob = Math.max(6, Math.min(48, 34 * distFactor + (shooterSkill - 0.65) * 28));
    const wallPenalty = Math.min(14, wallCount * 2.8);
    prob -= wallPenalty;
    const cornerOpen = Math.min(12, Math.abs(aimZ - gkZ) * 2.8);
    prob += cornerOpen * 0.65;
  } else {
    // Open-play GK positioning bonus: how far is GK off the ideal angle bisector?
    const idealGkZ = computeGoalkeeperAngleBisectionZ(shooterX, shooterZ, goalX, goalWidth);
    const gkMisposition = Math.abs(gkZ - idealGkZ);
    prob += Math.min(18, gkMisposition * 6.2);
  }

  // Skill differential & overcharge risk (high power >0.88 hurts accuracy)
  prob += (shooterSkill - gkSkill) * 14;
  if (power > 0.88) {
    prob -= (power - 0.88) * 115;
  }

  return Math.round(Math.max(3, Math.min(94, prob)));
}

/**
 * Exact angle-bisection Z coordinate for a goalkeeper defending against a ball
 * at (ballX, ballZ) facing the goal centered at (goalX, 0).
 */
export function computeGoalkeeperAngleBisectionZ(
  ballX: number,
  ballZ: number,
  goalX: number,
  goalWidth: number,
): number {
  const halfG = goalWidth * 0.5;
  const maxSafeZ = goalWidth * 0.44;
  const dx = ballX - goalX;
  if (Math.abs(dx) < 0.05) {
    return Math.max(-maxSafeZ, Math.min(maxSafeZ, ballZ * 0.5));
  }
  const dNear = Math.hypot(dx, ballZ - (-halfG));
  const dFar = Math.hypot(dx, ballZ - halfG);
  const sum = dNear + dFar;
  if (sum < 0.001) return 0;
  // Angle bisector theorem: Z_bisect divides the post segment in ratio dNear : dFar
  const bisectZ = (-halfG * dFar + halfG * dNear) / sum;
  return Math.max(-maxSafeZ, Math.min(maxSafeZ, bisectZ));
}

/**
 * Softly compresses extreme overcharged shot speeds so full-power blasts
 * stay realistic, controllable, and saveable by well-positioned goalkeepers.
 */
export function calibrateHighPowerShotSpeed(
  rawSpeed: number,
  power: number,
  softCap = 29.5,
  hardCap = 33.2,
): number {
  if (rawSpeed <= softCap) return rawSpeed;
  const excess = rawSpeed - softCap;
  const compressed = softCap + excess * (power > 0.86 ? 0.34 : 0.46);
  return Math.min(hardCap, compressed);
}

export interface VarDecisionInput {
  type: 'OFFSIDE' | 'GOAL_CHECK' | 'PENALTY_CHECK';
  team: TeamSide;
  offsideLineX: number;
  attackerX: number;
  ballX: number;
  spotZ: number;
  attackDir: 1 | -1;
}

export interface VarDecisionOutput {
  type: 'OFFSIDE' | 'GOAL_CHECK' | 'PENALTY_CHECK';
  verdict: 'OFFSIDE' | 'ONSIDE_GOAL' | 'PENALTY_CONFIRMED';
  marginCm: number;
  offsideLineX: number;
  attackerX: number;
  ballX: number;
  spotZ: number;
  team: TeamSide;
}

/** Builds structured VAR review metadata with accurate margin in centimeters. */
export function evaluateVarReview(input: VarDecisionInput): VarDecisionOutput {
  const signedMarginM = (input.attackerX - input.offsideLineX) * input.attackDir;
  const marginCm = Math.round(Math.abs(signedMarginM) * 100);
  if (input.type === 'OFFSIDE') {
    return {
      type: 'OFFSIDE',
      verdict: 'OFFSIDE',
      marginCm: Math.max(4, marginCm),
      offsideLineX: input.offsideLineX,
      attackerX: input.attackerX,
      ballX: input.ballX,
      spotZ: input.spotZ,
      team: input.team,
    };
  }
  if (input.type === 'PENALTY_CHECK') {
    return {
      type: 'PENALTY_CHECK',
      verdict: 'PENALTY_CONFIRMED',
      marginCm,
      offsideLineX: input.offsideLineX,
      attackerX: input.attackerX,
      ballX: input.ballX,
      spotZ: input.spotZ,
      team: input.team,
    };
  }
  return {
    type: 'GOAL_CHECK',
    verdict: 'ONSIDE_GOAL',
    marginCm: Math.max(2, marginCm),
    offsideLineX: input.offsideLineX,
    attackerX: input.attackerX,
    ballX: input.ballX,
    spotZ: input.spotZ,
    team: input.team,
  };
}
