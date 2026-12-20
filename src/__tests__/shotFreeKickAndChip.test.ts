import { describe, expect, it } from 'vitest';
import { BALL_RADIUS } from '../types/game';
import {
  computeBodyTurnShotPenalty,
  computeMagnusCurlLaunchOffset,
  solveBallisticVerticalVelocity,
  stepFreeBallPhysics,
} from '../game/physicsAdapter';
import {
  computeTargetPoseForState,
  createNeutralPose,
  type AnimationContext,
} from '../game/animationSystem';

function simulateFlight(params: {
  startX: number;
  startZ: number;
  goalX: number;
  targetZ: number;
  speed: number;
  vy: number;
  spinY: number;
  topspin: number;
  launchAngleOffset?: number;
  weather?: 'DAY' | 'NIGHT' | 'RAIN' | 'SNOW';
}) {
  const dx = params.goalX - params.startX;
  const dz = params.targetZ - params.startZ;
  const launchAngle = Math.atan2(dz, dx) + (params.launchAngleOffset ?? 0);
  let state = {
    x: params.startX,
    y: BALL_RADIUS,
    z: params.startZ,
    vx: Math.cos(launchAngle) * params.speed,
    vy: params.vy,
    vz: Math.sin(launchAngle) * params.speed,
    spinX: 0,
    spinY: params.spinY,
    spinZ: 0,
    topspin: params.topspin,
  };

  let apexY = state.y;
  let heightAtWall: number | null = null;
  let bouncedBeforeGoal = false;
  const dt = 1 / 60;
  let crossedGoal = false;
  let goalY = 0;
  let goalZ = 0;

  for (let i = 0; i < 240; i++) {
    const prev = { ...state };
    const next = stepFreeBallPhysics(state, params.weather ?? 'DAY', dt);
    state = next;
    if (next.y > apexY) apexY = next.y;

    const distFromSpot = Math.hypot(next.x - params.startX, next.z - params.startZ);
    if (heightAtWall === null && distFromSpot >= 9.15) {
      heightAtWall = next.y;
    }

    if (next.x >= params.goalX) {
      const t = (params.goalX - prev.x) / Math.max(1e-5, next.x - prev.x);
      goalY = prev.y + (next.y - prev.y) * t;
      goalZ = prev.z + (next.z - prev.z) * t;
      crossedGoal = true;
      break;
    }

    if (next.bounced) {
      bouncedBeforeGoal = true;
    }
  }

  return { apexY, heightAtWall: heightAtWall ?? 0, bouncedBeforeGoal, crossedGoal, goalY, goalZ };
}

function makeAnimCtx(overrides: Partial<AnimationContext> = {}): AnimationContext {
  return {
    isGK: false,
    gkAnim: 'NONE',
    gkAnimTimer: 0,
    diveTimer: 0,
    diveDir: 0,
    isThrowing: false,
    isCelebrating: false,
    acrobaticKind: 'NONE',
    bicycleTimer: 0,
    headerTimer: 0,
    slideTimer: 0,
    standingTackleTimer: 0,
    fallTimer: 0,
    fallKind: 'NONE',
    recoveryTimer: 0,
    staggerTimer: 0,
    contactLeanTimer: 0,
    contactLeanDir: 0,
    blitzAnimTimer: 0,
    crossAnimTimer: 0,
    doubleTouchTimer: 0,
    kickAnimTimer: 0,
    kickFoot: 1,
    actionAnimState: null,
    actionAnimTimer: 0,
    controlTouchAnim: null,
    controlTouchTimer: 0,
    skillTimer: 0,
    skillType: 'NONE',
    isChargingShot: false,
    chargePower: 0,
    hasBall: false,
    dribbleMode: 'CLOSE_CONTROL',
    gait: 'IDLE',
    turnType: 'NONE',
    speed: 0,
    sprintSpeed: 8,
    stamina: 100,
    leanPitch: 0,
    leanBank: 0,
    stridePhase: 0,
    raiseHand: false,
    nearOppThreat: false,
    clockSec: 0,
    slotIndex: 0,
    ...overrides,
  };
}

describe('Shooting elevation, PES 2019 free kicks, back-to-goal penalty & SHOOT_CHIP animation', () => {
  it('lifts a PES 2019 curled free kick cleanly over the 9.15m jumping wall and dips into target', () => {
    const startX = 29.5;
    const goalX = 52;
    const startZ = -3.0;
    const targetZ = 2.2;
    const dist = Math.hypot(goalX - startX, targetZ - startZ);
    const speed = 28.0;
    const spinY = 12.2;
    const topspin = 5.76;
    const targetY = 1.76;

    const sol = solveBallisticVerticalVelocity({
      dist,
      speed,
      targetY,
      topspin,
      minVy: 8.5,
      maxVy: 17.5,
    });
    const launchOffset = computeMagnusCurlLaunchOffset(dist, speed, spinY, 'DAY');
    const sim = simulateFlight({
      startX,
      startZ,
      goalX,
      targetZ,
      speed,
      vy: sol.vy,
      spinY,
      topspin,
      launchAngleOffset: launchOffset,
    });

    expect(sim.crossedGoal).toBe(true);
    expect(sim.bouncedBeforeGoal).toBe(false);
    expect(sim.heightAtWall).toBeGreaterThan(2.35);
    expect(sim.apexY).toBeGreaterThan(2.7);
    expect(sim.goalY).toBeGreaterThan(1.0);
    expect(sim.goalY).toBeLessThan(2.55);
    expect(Math.abs(sim.goalZ - targetZ)).toBeLessThan(1.1);
  });

  it('keeps a low-driven free kick skimming beneath the jumping wall', () => {
    const startX = 30;
    const goalX = 52;
    const dist = goalX - startX;
    const speed = 29.5;
    const topspin = 0.4;
    const targetY = 0.6;
    const sol = solveBallisticVerticalVelocity({
      dist,
      speed,
      targetY,
      topspin,
      minVy: 1.4,
      maxVy: 3.2,
    });
    const sim = simulateFlight({
      startX,
      startZ: 0,
      goalX,
      targetZ: 1.8,
      speed,
      vy: sol.vy,
      spinY: 0,
      topspin,
    });

    expect(sim.crossedGoal).toBe(true);
    expect(sim.heightAtWall).toBeLessThan(1.1);
    expect(sim.goalY).toBeLessThan(1.15);
  });

  it('gives normal, power, finesse, and blitz curler shots true elevation without turf-slamming', () => {
    const scenarios = [
      { label: 'normal-mid', dist: 21, speed: 30, targetY: 1.45, topspin: 2.6, minVy: 1.8, maxVy: 13.8 },
      { label: 'power-long', dist: 25, speed: 37, targetY: 1.95, topspin: 4.4, minVy: 1.8, maxVy: 13.8 },
      { label: 'finesse', dist: 22, speed: 29, targetY: 1.9, topspin: 3.1, minVy: 1.8, maxVy: 13.8 },
      { label: 'blitz-curler', dist: 23, speed: 31, targetY: 2.15, topspin: 5.8, minVy: 1.8, maxVy: 14.8 },
    ];

    for (const s of scenarios) {
      const sol = solveBallisticVerticalVelocity({
        dist: s.dist,
        speed: s.speed,
        targetY: s.targetY,
        topspin: s.topspin,
        minVy: s.minVy,
        maxVy: s.maxVy,
      });
      const sim = simulateFlight({
        startX: 52 - s.dist,
        startZ: 0,
        goalX: 52,
        targetZ: 0,
        speed: s.speed,
        vy: sol.vy,
        spinY: 0,
        topspin: s.topspin,
      });

      expect(sim.crossedGoal, `${s.label} should reach goal`).toBe(true);
      expect(sim.bouncedBeforeGoal, `${s.label} must not slam into turf`).toBe(false);
      expect(Math.abs(sim.goalY - s.targetY), `${s.label} height accuracy`).toBeLessThan(0.65);
    }
  });

  it('produces a high floaty backspin chip/lob arc over a rushing goalkeeper', () => {
    const dist = 17;
    const speed = 15.2;
    const backspin = -4.6;
    const sol = solveBallisticVerticalVelocity({
      dist,
      speed,
      targetY: 1.85,
      topspin: backspin,
      minVy: 9.2,
      maxVy: 14.4,
    });
    const sim = simulateFlight({
      startX: 52 - dist,
      startZ: 0,
      goalX: 52,
      targetZ: 0,
      speed,
      vy: sol.vy,
      spinY: 0,
      topspin: backspin,
    });

    expect(sim.crossedGoal).toBe(true);
    expect(sim.bouncedBeforeGoal).toBe(false);
    expect(sim.apexY).toBeGreaterThan(3.2);
  });

  it('heavily penalizes back-to-goal shooting while keeping squared-up and acrobatic shots balanced', () => {
    const squared = computeBodyTurnShotPenalty({ bodyAlign: 1, shoStat: 0.9, balanceStat: 0.85 });
    expect(squared.isBackTurned).toBe(false);
    expect(squared.isOffAngle).toBe(false);
    expect(squared.dispersionRad).toBe(0);
    expect(squared.aimAssistMult).toBe(1);
    expect(squared.powerMult).toBeGreaterThanOrEqual(1);

    const sideways = computeBodyTurnShotPenalty({ bodyAlign: 0.1, shoStat: 0.85, balanceStat: 0.8 });
    expect(sideways.isOffAngle).toBe(true);
    expect(sideways.isBackTurned).toBe(false);
    expect(sideways.dispersionRad).toBeGreaterThan(0.05);
    expect(sideways.aimAssistMult).toBeLessThan(0.6);

    const backTurned = computeBodyTurnShotPenalty({ bodyAlign: -1, shoStat: 0.85, balanceStat: 0.8 });
    expect(backTurned.isBackTurned).toBe(true);
    expect(backTurned.aimAssistMult).toBe(0);
    expect(backTurned.powerMult).toBeLessThanOrEqual(0.78);
    expect(backTurned.dispersionRad).toBeGreaterThanOrEqual(0.15);
    expect(backTurned.elevationError).toBeGreaterThan(0.8);

    const acrobatic = computeBodyTurnShotPenalty({
      bodyAlign: -0.9,
      shoStat: 0.85,
      balanceStat: 0.8,
      isAcrobatic: true,
    });
    expect(acrobatic.isBackTurned).toBe(false);
    expect(acrobatic.dispersionRad).toBeLessThan(backTurned.dispersionRad);
    expect(acrobatic.aimAssistMult).toBeGreaterThan(0);
  });

  it('renders a distinct scooping SHOOT_CHIP animation pose separate from SHOOT_POWER and PASS_SHORT', () => {
    const chipPose = createNeutralPose();
    const powerPose = createNeutralPose();
    const passPose = createNeutralPose();
    computeTargetPoseForState(
      'SHOOT_CHIP',
      makeAnimCtx({ actionAnimState: 'SHOOT_CHIP', kickAnimTimer: 0.24, actionAnimTimer: 0.28 }),
      chipPose,
    );
    computeTargetPoseForState(
      'SHOOT_POWER',
      makeAnimCtx({ actionAnimState: 'SHOOT_POWER', kickAnimTimer: 0.24, actionAnimTimer: 0.28 }),
      powerPose,
    );
    computeTargetPoseForState(
      'PASS_SHORT',
      makeAnimCtx({ actionAnimState: 'PASS_SHORT', kickAnimTimer: 0.16, actionAnimTimer: 0.20 }),
      passPose,
    );

    // Chip leans backward with wide balance arms and bent wedge knee
    expect(chipPose.torsoRotX).toBeLessThan(0);
    expect(powerPose.torsoRotX).toBeGreaterThan(0);
    expect(passPose.torsoRotX).toBeGreaterThan(0);
    expect(chipPose.leftArmRotZ).toBeGreaterThan(0.2);
    expect(chipPose.rightArmRotZ).toBeLessThan(-0.2);
    expect(chipPose.bodyRotX).toBeLessThan(0);
    expect(Math.abs(chipPose.torsoRotX - powerPose.torsoRotX)).toBeGreaterThan(0.35);
    expect(Math.abs(chipPose.leftArmRotZ - powerPose.leftArmRotZ)).toBeGreaterThan(0.2);
  });
});
