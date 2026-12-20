import type { CoachProfile } from '../data/coaches';
import type { GameSettings, PitchSpec, Position, TacticMentality, TacticStyle } from '../types/game';

export type TacticalBuildUp = 'POSSESSION' | 'BALANCED' | 'LONG_DIRECT';
export type TacticalPressingMode = 'DROP_BACK' | 'BALANCED' | 'PRESS_HEAVY_TOUCH' | 'CONSTANT_PRESS';
export type TacticalChanceCreation = 'PATIENT' | 'DIRECT_PASSES' | 'FORWARD_RUNS';

export interface CustomTacticalInstructions {
  defensiveLineHeight: number; // 15 (very deep) .. 90 (high offside trap)
  teamWidth: number; // 25 (compact) .. 90 (wide wing stretch)
  pressingMode: TacticalPressingMode;
  buildUp: TacticalBuildUp;
  chanceCreation: TacticalChanceCreation;
  fullbackJoinAttack: boolean;
  cdmDropBetweenCBs: boolean;
  autoOffsideTrap: boolean;
}

export const TACTIC_STYLE_DEFAULTS: Record<TacticStyle, CustomTacticalInstructions> = {
  BALANCED: {
    defensiveLineHeight: 52,
    teamWidth: 56,
    pressingMode: 'BALANCED',
    buildUp: 'BALANCED',
    chanceCreation: 'DIRECT_PASSES',
    fullbackJoinAttack: true,
    cdmDropBetweenCBs: false,
    autoOffsideTrap: false,
  },
  HIGH_PRESS: {
    defensiveLineHeight: 80,
    teamWidth: 60,
    pressingMode: 'CONSTANT_PRESS',
    buildUp: 'BALANCED',
    chanceCreation: 'FORWARD_RUNS',
    fullbackJoinAttack: true,
    cdmDropBetweenCBs: false,
    autoOffsideTrap: true,
  },
  COUNTER: {
    defensiveLineHeight: 34,
    teamWidth: 52,
    pressingMode: 'PRESS_HEAVY_TOUCH',
    buildUp: 'LONG_DIRECT',
    chanceCreation: 'FORWARD_RUNS',
    fullbackJoinAttack: false,
    cdmDropBetweenCBs: true,
    autoOffsideTrap: false,
  },
  TIKI_TAKA: {
    defensiveLineHeight: 68,
    teamWidth: 46,
    pressingMode: 'PRESS_HEAVY_TOUCH',
    buildUp: 'POSSESSION',
    chanceCreation: 'PATIENT',
    fullbackJoinAttack: true,
    cdmDropBetweenCBs: true,
    autoOffsideTrap: true,
  },
};

export interface EffectiveTeamTactics extends CustomTacticalInstructions {
  style: TacticStyle;
  mentality: TacticMentality;
  lineShiftMeters: number;
  widthScale: number;
  pressRadiusMeters: number;
  triangleSupportRadius: number;
  passTempoBoost: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function resolveEffectiveTeamTactics(
  settings: GameSettings,
  mentality: TacticMentality,
  coach: CoachProfile,
  override?: Partial<CustomTacticalInstructions>,
): EffectiveTeamTactics {
  const style: TacticStyle = settings.tacticStyle ?? 'BALANCED';
  const base = TACTIC_STYLE_DEFAULTS[style] ?? TACTIC_STYLE_DEFAULTS.BALANCED;
  const merged: CustomTacticalInstructions = {
    ...base,
    ...override,
  };

  if (settings.tacticRunsBehind && merged.chanceCreation === 'PATIENT') {
    merged.chanceCreation = 'FORWARD_RUNS';
  }
  if (settings.tacticQuickCounter && merged.buildUp === 'BALANCED') {
    merged.buildUp = 'LONG_DIRECT';
  }
  if (settings.tacticLongShotDefense && merged.pressingMode === 'DROP_BACK') {
    merged.pressingMode = 'PRESS_HEAVY_TOUCH';
  }

  const mentalityLineDelta = mentality === 'ATTACKING' ? 7.5 : mentality === 'DEFENSIVE' ? -6.5 : 0;
  const lineShiftMeters = ((merged.defensiveLineHeight - 50) / 50) * 9.5 + coach.defensiveLineShift * 0.55 + mentalityLineDelta;
  const widthScale = clamp(0.72 + (merged.teamWidth / 100) * 0.52, 0.72, 1.24);

  const pressRadiusMeters =
    merged.pressingMode === 'CONSTANT_PRESS'
      ? 26
      : merged.pressingMode === 'PRESS_HEAVY_TOUCH'
      ? 20
      : merged.pressingMode === 'BALANCED'
      ? 15
      : 10;

  const triangleSupportRadius =
    merged.buildUp === 'POSSESSION' ? 9.5 : merged.buildUp === 'LONG_DIRECT' ? 15.5 : 12.2;

  const passTempoBoost =
    merged.buildUp === 'POSSESSION' ? 1.06 : merged.buildUp === 'LONG_DIRECT' ? 1.12 : 1.0;

  return {
    ...merged,
    style,
    mentality,
    lineShiftMeters,
    widthScale,
    pressRadiusMeters,
    triangleSupportRadius,
    passTempoBoost,
  };
}

/**
 * Compute dynamic phase-shifted tactical coordinates (Attack Build-Up vs Defending Compact Block).
 * Fullbacks overlap on flank possession, CDM drops between CBs in build-up, wingers cut inside or hug touchline.
 */
export function computeTacticalAnchorTarget(params: {
  role: Position;
  homeNx: number;
  homeNz: number;
  attackDir: 1 | -1;
  hasTeamPossession: boolean;
  ballX: number;
  ballZ: number;
  spec: PitchSpec;
  tactics: EffectiveTeamTactics;
}): { targetX: number; targetZ: number } {
  const { role, homeNx, homeNz, attackDir, hasTeamPossession, ballX, ballZ, spec, tactics } = params;

  const ballShiftX = clamp(ballX * 0.44, -spec.halfL * 0.40, spec.halfL * 0.40);
  const ballShiftZ = clamp(ballZ * (hasTeamPossession ? 0.18 : 0.34), -12, 12);

  let ax = homeNx * attackDir * spec.halfL + ballShiftX + attackDir * tactics.lineShiftMeters;
  let az = homeNz * spec.halfW * (hasTeamPossession ? tactics.widthScale : 0.84) + ballShiftZ;

  if (hasTeamPossession) {
    // 1. Overlapping Fullbacks when wing is clear & tactic permits
    if ((role === 'LB' || role === 'RB') && tactics.fullbackJoinAttack) {
      const sameFlank = Math.sign(homeNz) === Math.sign(ballZ) || Math.abs(ballZ) < 10;
      const forwardPush = tactics.buildUp === 'POSSESSION' || tactics.chanceCreation === 'FORWARD_RUNS' ? 15 : 10;
      if (sameFlank) {
        ax += attackDir * forwardPush;
        az += Math.sign(homeNz || 1) * 3.8;
      }
    }

    // 2. La Salida Lavolpiana: CDM drops between Center Backs when building from own half
    const ballInOwnHalf = ballX * attackDir < 0;
    if (role === 'CDM' && tactics.cdmDropBetweenCBs && ballInOwnHalf) {
      ax -= attackDir * 7.5;
      az *= 0.45;
    }

    // 3. Inverted Wingers vs Touchline Stretch in attacking third
    if ((role === 'LW' || role === 'RW') && ballX * attackDir > 12) {
      if (tactics.teamWidth < 52) {
        // Tuck into lethal half-space shooting lanes
        az *= 0.68;
        ax += attackDir * 5.2;
      } else if (tactics.teamWidth > 68) {
        // Stretch opposing back 4 wide for switches & crosses
        az += Math.sign(homeNz || 1) * 3.2;
      }
    }

    // 4. Striker / CAM forward penetration on FORWARD_RUNS
    if ((role === 'ST' || role === 'CAM') && tactics.chanceCreation === 'FORWARD_RUNS') {
      ax += attackDir * 7.0;
    }
  } else {
    // Out of Possession: Compact defensive block (4-4-2 / mid-low block squeezing central lanes)
    if (role === 'CB' || role === 'CDM' || role === 'CM') {
      az = az * 0.78 + ballShiftZ * 0.35;
    }
    if ((role === 'LW' || role === 'RW') && tactics.pressingMode === 'DROP_BACK') {
      // Wingers track back deeper into midfield bank of 4
      ax -= attackDir * 11.5;
    }
    if (tactics.pressingMode === 'CONSTANT_PRESS' && (role === 'ST' || role === 'LW' || role === 'RW' || role === 'CAM')) {
      // Front 4 push closer to opponent ball carrier immediately
      ax = ax * 0.6 + ballX * 0.4;
    }
  }

  return {
    targetX: clamp(ax, -spec.halfL + 4, spec.halfL - 4),
    targetZ: clamp(az, -spec.halfW + 2.5, spec.halfW - 2.5),
  };
}

/**
 * Determine whether AI should trigger an aggressive counter-press / trap on opponent heavy touch.
 */
export function shouldTriggerHeavyTouchPress(
  ballDistFromCarrier: number,
  carrierSpeed: number,
  pressingMode: TacticalPressingMode,
  distToBall: number,
): boolean {
  if (pressingMode === 'DROP_BACK') return distToBall < 9.5;
  if (pressingMode === 'CONSTANT_PRESS') return distToBall < 24;
  if (pressingMode === 'PRESS_HEAVY_TOUCH') {
    const isHeavyTouch = ballDistFromCarrier > 0.72 || carrierSpeed > 8.2;
    return isHeavyTouch ? distToBall < 22 : distToBall < 14;
  }
  return distToBall < 15.5;
}
