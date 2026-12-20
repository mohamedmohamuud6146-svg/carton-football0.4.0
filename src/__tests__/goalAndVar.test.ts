import { describe, expect, it } from 'vitest';
import {
  calibrateHighPowerShotSpeed,
  computeGoalProbabilityPct,
  computeGoalkeeperAngleBisectionZ,
  evaluateVarReview,
} from '../game/goalAndVar';

describe('Goal probability (xG%), GK positioning, shot power calibration, and VAR review', () => {
  it('gives higher goal probability from close central range than wide long range', () => {
    const closeCentral = computeGoalProbabilityPct({
      shooterX: 30,
      shooterZ: 0,
      goalX: 35,
      goalWidth: 8.6,
      gkZ: 0,
      gkX: 33.5,
      gkSkill: 0.78,
      shooterSkill: 0.85,
    });
    const farWide = computeGoalProbabilityPct({
      shooterX: 10,
      shooterZ: 14,
      goalX: 35,
      goalWidth: 8.6,
      gkZ: 2.2,
      gkX: 33.5,
      gkSkill: 0.78,
      shooterSkill: 0.85,
    });
    expect(closeCentral).toBeGreaterThan(farWide + 20);
    expect(closeCentral).toBeLessThanOrEqual(94);
    expect(farWide).toBeGreaterThanOrEqual(3);
  });

  it('increases goal probability when the goalkeeper is poorly positioned off-angle', () => {
    const goodGk = computeGoalProbabilityPct({
      shooterX: 22,
      shooterZ: 2,
      goalX: 35,
      goalWidth: 8.6,
      gkZ: computeGoalkeeperAngleBisectionZ(22, 2, 35, 8.6),
      gkX: 33.5,
    });
    const badGk = computeGoalProbabilityPct({
      shooterX: 22,
      shooterZ: 2,
      goalX: 35,
      goalWidth: 8.6,
      gkZ: -3.2,
      gkX: 33.5,
    });
    expect(badGk).toBeGreaterThan(goodGk + 8);
  });

  it('penalizes free-kick probability when a dense wall blocks the shot', () => {
    const noWall = computeGoalProbabilityPct({
      shooterX: 14,
      shooterZ: 2,
      goalX: 35,
      goalWidth: 8.6,
      gkZ: 0,
      gkX: 34,
      isFreeKick: true,
      wallCount: 0,
    });
    const fourManWall = computeGoalProbabilityPct({
      shooterX: 14,
      shooterZ: 2,
      goalX: 35,
      goalWidth: 8.6,
      gkZ: 0,
      gkX: 34,
      isFreeKick: true,
      wallCount: 4,
    });
    expect(noWall).toBeGreaterThan(fourManWall);
  });

  it('computes angle-bisection GK Z clamped safely inside goal frame', () => {
    expect(computeGoalkeeperAngleBisectionZ(15, 0, 35, 8.6)).toBeCloseTo(0, 3);
    const wideZ = computeGoalkeeperAngleBisectionZ(28, 12, 35, 8.6);
    expect(wideZ).toBeGreaterThan(0);
    expect(wideZ).toBeLessThanOrEqual(8.6 * 0.44);
  });

  it('softly compresses extreme overcharged shot speeds below hard cap', () => {
    const normal = calibrateHighPowerShotSpeed(25, 0.65);
    const over = calibrateHighPowerShotSpeed(42, 0.98, 29.5, 33.4);
    expect(normal).toBe(25);
    expect(over).toBeLessThanOrEqual(33.4);
    expect(over).toBeGreaterThan(29.5);
  });

  it('evaluates VAR offside margin in centimeters accurately', () => {
    const off = evaluateVarReview({
      type: 'OFFSIDE',
      team: 'home',
      offsideLineX: 18.2,
      attackerX: 18.62,
      ballX: 10,
      spotZ: -3,
      attackDir: 1,
    });
    expect(off.verdict).toBe('OFFSIDE');
    expect(off.marginCm).toBe(42);
  });
});
