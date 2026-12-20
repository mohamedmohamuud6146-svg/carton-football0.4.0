import { describe, expect, it } from 'vitest';
import { BALL_RADIUS, DEFAULT_SETTINGS, type PlayerProfile } from '../types/game';
import { stepFreeBallPhysics } from '../game/physicsAdapter';
import {
  chooseKickFoot,
  computeKickQualityFactors,
  evaluateFirstTouchControl,
} from '../game/dribblingEngine';
import {
  derivePlayerPhysicsProfile,
  stepCharacterLocomotion,
} from '../game/movementPhysics';
import { getTargetLightingForWeather } from '../game/weatherLighting';

function makeTestProfile(overrides: Partial<PlayerProfile> = {}): PlayerProfile {
  return {
    id: 'test_p',
    name: 'Test Striker',
    nameAr: 'مهاجم اختبار',
    shirtName: 'STRIKER',
    number: 9,
    position: 'ST',
    ovr: 88,
    rarity: 'ELITE',
    style: 'GOAL_POACHER',
    preferredFoot: 'R',
    heightCm: 181,
    skinTone: '#d9a47b',
    hairColor: '#1f1b18',
    hairStyle: 'fade',
    bootColor: '#22d3ee',
    club: 'Test FC',
    attrs: {
      pac: 86,
      acc: 87,
      sho: 89,
      pas: 83,
      dri: 88,
      def: 46,
      phy: 80,
      sta: 85,
      cur: 84,
      pos: 88,
    },
    skills: ['ONE_TOUCH_PASS', 'PINPOINT_CROSS'],
    level: 1,
    ...overrides,
  };
}

describe('Realistic Pitch, Ball Physics, Foot Selection, First Touch & Lighting', () => {
  it('defaults aimGuides to ON_HOLD so no painted lines appear on grass during open play', () => {
    expect(DEFAULT_SETTINGS.aimGuides).toBe('ON_HOLD');
  });

  it('selects right vs left boot from real lateral ball offset relative to player body', () => {
    const profile = makeTestProfile({ preferredFoot: 'R' });
    const phys = derivePlayerPhysicsProfile(profile, 100);

    const rightSideBall = computeKickQualityFactors({
      profile,
      phys,
      playerVx: 4,
      playerVz: 0,
      playerYaw: Math.PI / 2,
      kickDirX: 1,
      kickDirZ: 0,
      ballDistFromPlayer: 0.65,
      ballHeight: BALL_RADIUS,
      nearestDefenderDist: 6,
      chargePower: 0.65,
      windupRatio: 0.65,
      ballLocalRightOffset: 0.28,
    });
    expect(rightSideBall.usedFoot).toBe(1);
    expect(rightSideBall.isWeakFoot).toBe(false);

    const leftSideBall = computeKickQualityFactors({
      profile,
      phys,
      playerVx: 4,
      playerVz: 0,
      playerYaw: Math.PI / 2,
      kickDirX: 1,
      kickDirZ: 0,
      ballDistFromPlayer: 0.65,
      ballHeight: BALL_RADIUS,
      nearestDefenderDist: 6,
      chargePower: 0.65,
      windupRatio: 0.65,
      ballLocalRightOffset: -0.28,
    });
    expect(leftSideBall.usedFoot).toBe(-1);
    expect(leftSideBall.isWeakFoot).toBe(true);
    expect(leftSideBall.powerMult).toBeLessThan(rightSideBall.powerMult);
    expect(chooseKickFoot('L', 0, 0, 0.25)).toEqual({ foot: 1, isWeakFoot: true });
  });

  it('differentiates close-control cushion trap from sprint knock-on and sharp cross-body turns', () => {
    const profile = makeTestProfile();
    const phys = derivePlayerPhysicsProfile(profile, 100);

    const closeTrap = evaluateFirstTouchControl({
      incomingVx: 14,
      incomingVz: 0,
      incomingY: BALL_RADIUS,
      playerYaw: -Math.PI / 2,
      desireDirX: 1,
      desireDirZ: 0,
      hasMoveInput: true,
      phys,
      isIntendedReceiver: true,
      nearestDefenderDist: 4.5,
      preferredFoot: 'R',
      closeControlHeld: true,
      sprintHeld: false,
      randomRoll: 0.5,
    });

    const sprintKnockOn = evaluateFirstTouchControl({
      incomingVx: 14,
      incomingVz: 0,
      incomingY: BALL_RADIUS,
      playerYaw: Math.PI / 2,
      desireDirX: 1,
      desireDirZ: 0,
      hasMoveInput: true,
      phys,
      isIntendedReceiver: true,
      nearestDefenderDist: 4.5,
      preferredFoot: 'R',
      closeControlHeld: false,
      sprintHeld: true,
      randomRoll: 0.5,
    });

    const awkwardTurn = evaluateFirstTouchControl({
      incomingVx: 14,
      incomingVz: 0,
      incomingY: BALL_RADIUS,
      playerYaw: Math.PI / 2,
      desireDirX: -1,
      desireDirZ: 0,
      hasMoveInput: true,
      phys,
      isIntendedReceiver: true,
      nearestDefenderDist: 4.5,
      preferredFoot: 'R',
      closeControlHeld: false,
      sprintHeld: false,
      randomRoll: 0.5,
    });

    expect(closeTrap.cushionQuality).toBeGreaterThan(sprintKnockOn.cushionQuality);
    expect(Math.hypot(sprintKnockOn.residualVx, sprintKnockOn.residualVz)).toBeGreaterThan(
      Math.hypot(closeTrap.residualVx, closeTrap.residualVz),
    );
    expect(awkwardTurn.cushionQuality).toBeLessThan(closeTrap.cushionQuality);
  });

  it('imparts spin-coupled lateral turf bite on bounce and rolls slower on dry grass than rain', () => {
    const dt = 1 / 60;
    const bounceRes = stepFreeBallPhysics(
      {
        x: 0,
        y: BALL_RADIUS + 0.01,
        z: 0,
        vx: 14,
        vy: -5.5,
        vz: 0,
        spinX: 0,
        spinY: 8.5,
        spinZ: 0,
        topspin: 2.0,
      },
      'DAY',
      dt,
      BALL_RADIUS,
    );

    expect(bounceRes.bounced).toBe(true);
    expect(bounceRes.vz).toBeGreaterThan(0.2);

    let dry = {
      x: 0,
      y: BALL_RADIUS,
      z: 0,
      vx: 16,
      vy: 0,
      vz: 0,
      spinX: 0,
      spinY: 0,
      spinZ: 0,
      topspin: 0,
    };
    let wet = { ...dry };
    for (let i = 0; i < 90; i++) {
      dry = stepFreeBallPhysics(dry, 'DAY', dt, BALL_RADIUS);
      wet = stepFreeBallPhysics(wet, 'RAIN', dt, BALL_RADIUS);
    }
    expect(wet.vx).toBeGreaterThan(dry.vx);
  });

  it('applies sharp-turn corner braking and plant deceleration cleanly in character locomotion', () => {
    const profile = makeTestProfile();
    const phys = derivePlayerPhysicsProfile(profile, 95);
    const sprintingState = {
      vx: 9.2,
      vz: 0,
      yaw: Math.PI / 2,
      targetYaw: Math.PI / 2,
      stridePhase: 0,
      turnAccumDeg: 0,
      turnSign: 0 as const,
      stopTimer: 0,
      leanPitch: 0.25,
      leanBank: 0,
    };

    const reverseCut = stepCharacterLocomotion(
      sprintingState,
      {
        moveX: -1,
        moveZ: 0,
        mag: 1,
        sprint: true,
        closeControl: false,
        jockey: false,
        hasBall: true,
        tempoMult: 0.88,
      },
      phys,
      1 / 60,
    );

    expect(reverseCut.isSuddenStop).toBe(true);
    expect(reverseCut.speed).toBeLessThan(9.2);
    expect(reverseCut.strideDelta).toBeGreaterThan(0);
  });

  it('maintains crisp stadium contrast lighting across DAY, SUNSET, and NIGHT', () => {
    for (const mode of ['DAY', 'SUNSET', 'NIGHT'] as const) {
      const l = getTargetLightingForWeather(mode, 0);
      expect(l.exposure).toBeGreaterThanOrEqual(0.9);
      expect(l.exposure).toBeLessThanOrEqual(1.05);
      expect(l.sunIntensity).toBeGreaterThan(l.hemiIntensity);
    }
  });
});
