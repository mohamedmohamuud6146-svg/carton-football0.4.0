import { describe, expect, it } from 'vitest';
import {
  ALL_ANIMATION_STATES,
  blendAndApplyRigPose,
  computeTargetPoseForState,
  createNeutralPose,
  evaluateAnimationState,
  solveFootPlacementY,
  type AnimationContext,
} from '../game/animationSystem';
import {
  ALL_26_PRO_SKILLS,
  computeKickQualityFactors,
  evaluateFirstTouchControl,
  executeProSkillMove,
  getSkillMovePhase,
  resolveDribblingMode,
  SKILL_MOVE_SPECS,
  solveUnattachedDribbleStep,
} from '../game/dribblingEngine';
import type { PlayerRig } from '../game/models';
import {
  calibrateAnalogInput,
  derivePlayerPhysicsProfile,
  stepCharacterLocomotion,
  type LocomotionState,
} from '../game/movementPhysics';
import {
  computeBallDeformation,
  resolveBallPlayerImpact,
  solveBodyImpulseTransfer,
  solveSweptGoalPlaneCrossing,
  stepFreeBallPhysics,
} from '../game/physicsAdapter';
import {
  computeTacticalAnchorTarget,
  resolveEffectiveTeamTactics,
  shouldTriggerHeavyTouchPress,
} from '../game/tacticsSystem';
import { getCoachById } from '../data/coaches';
import {
  BALL_RADIUS,
  DEFAULT_SETTINGS,
  PITCH_PRESETS,
  type PlayerAttributes,
  type PlayerProfile,
} from '../types/game';

function makeAttrs(overrides: Partial<PlayerAttributes> = {}): PlayerAttributes {
  return {
    pac: 88,
    acc: 89,
    sho: 87,
    pas: 84,
    dri: 90,
    def: 52,
    phy: 76,
    sta: 85,
    cur: 84,
    pos: 88,
    ...overrides,
  };
}

function makePlayer(overrides: Partial<PlayerProfile> = {}): PlayerProfile {
  return {
    id: 'test_p',
    name: 'Test Striker',
    nameAr: 'مهاجم اختبار',
    shirtName: 'TEST',
    number: 10,
    position: 'ST',
    ovr: 88,
    club: 'Test FC',
    style: 'GOAL_POACHER',
    preferredFoot: 'R',
    heightCm: 178,
    rarity: 'ELITE',
    attrs: makeAttrs(),
    skills: ['DOUBLE_TOUCH', 'LONG_RANGE_SHOT', 'MARSEILLE_TURN'],
    skinTone: '#c68642',
    hairStyle: 'fade',
    hairColor: '#1a1a1a',
    bootColor: '#facc15',
    level: 1,
    ...overrides,
  };
}

function makeMockRig(): PlayerRig {
  const mkNode = () => ({
    position: { x: 0, y: 0, z: 0 },
    rotation: {
      x: 0,
      y: 0,
      z: 0,
      set(nx: number, ny: number, nz: number) {
        this.x = nx;
        this.y = ny;
        this.z = nz;
      },
    },
  });
  return {
    body: mkNode(),
    torso: mkNode(),
    head: mkNode(),
    leftArm: mkNode(),
    rightArm: mkNode(),
    leftForearm: mkNode(),
    rightForearm: mkNode(),
    leftLeg: mkNode(),
    rightLeg: mkNode(),
    leftShin: mkNode(),
    rightShin: mkNode(),
  } as unknown as PlayerRig;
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
    dribbleMode: 'NORMAL_RUN',
    gait: 'IDLE',
    turnType: 'NONE',
    speed: 0,
    sprintSpeed: 9.8,
    stamina: 95,
    leanPitch: 0,
    leanBank: 0,
    stridePhase: 0,
    raiseHand: false,
    nearOppThreat: false,
    clockSec: 12,
    slotIndex: 1,
    ...overrides,
  };
}

describe('CARTOON FOOTBALL — 13-Scenario Physics, Dribbling, Animation & Performance Suite', () => {
  it('1. Player acceleration, explosive burst & stopping inertia distance behave physically', () => {
    const eliteWinger = makePlayer({
      attrs: makeAttrs({ pac: 96, acc: 97, sho: 84, pas: 82, dri: 94, def: 45, phy: 68, sta: 88, pos: 88 }),
    });
    const heavyCB = makePlayer({
      heightCm: 193,
      attrs: makeAttrs({ pac: 66, acc: 64, sho: 58, pas: 74, dri: 66, def: 90, phy: 93, sta: 80, pos: 84 }),
    });

    const physWinger = derivePlayerPhysicsProfile(eliteWinger, 95);
    const physCB = derivePlayerPhysicsProfile(heavyCB, 95);
    expect(physWinger.sprintSpeed).toBeGreaterThan(physCB.sprintSpeed);
    expect(physWinger.accelRate).toBeGreaterThan(physCB.accelRate);
    expect(physWinger.explosiveBurstFactor).toBeGreaterThan(physCB.explosiveBurstFactor);

    const state: LocomotionState = {
      vx: 0,
      vz: 0,
      yaw: 0,
      targetYaw: 0,
      stridePhase: 0,
      turnAccumDeg: 0,
      turnSign: 0,
      stopTimer: 0,
      leanPitch: 0,
      leanBank: 0,
    };
    const firstTick = stepCharacterLocomotion(
      state,
      { moveX: 0, moveZ: 1, mag: 1, sprint: true, closeControl: false, jockey: false, hasBall: false, tempoMult: 1 },
      physWinger,
      1 / 60,
    );
    expect(firstTick.isExplosiveAccel).toBe(true);
    expect(firstTick.speed).toBeGreaterThan(0);

    let s = { ...state };
    for (let i = 0; i < 60; i++) {
      const r = stepCharacterLocomotion(
        s,
        { moveX: 0, moveZ: 1, mag: 1, sprint: true, closeControl: false, jockey: false, hasBall: false, tempoMult: 1 },
        physWinger,
        1 / 60,
      );
      s = { ...s, vx: r.vx, vz: r.vz, yaw: r.yaw, targetYaw: r.targetYaw, leanPitch: r.leanPitch, leanBank: r.leanBank };
    }
    const peakSpeed = Math.hypot(s.vx, s.vz);
    expect(peakSpeed).toBeGreaterThan(8.5);

    const stopTick = stepCharacterLocomotion(
      s,
      { moveX: 0, moveZ: 0, mag: 0, sprint: false, closeControl: false, jockey: false, hasBall: false, tempoMult: 1 },
      physWinger,
      1 / 60,
    );
    expect(stopTick.isSuddenStop).toBe(true);
    expect(stopTick.speed).toBeLessThan(peakSpeed);
    expect(stopTick.speed).toBeGreaterThan(peakSpeed * 0.55);
  });

  it('2. 360° smooth turning: high-speed sprint turning rotates slower/wider than slow walk turning (no snap)', () => {
    const prof = derivePlayerPhysicsProfile(makePlayer(), 95);
    const slowTurn = stepCharacterLocomotion(
      { vx: 0, vz: 2.0, yaw: 0, targetYaw: 0, stridePhase: 0, turnAccumDeg: 0, turnSign: 0, stopTimer: 0, leanPitch: 0, leanBank: 0 },
      { moveX: 1, moveZ: 0, mag: 0.35, sprint: false, closeControl: false, jockey: false, hasBall: false, tempoMult: 1 },
      prof,
      1 / 60,
    );
    const sprintTurn = stepCharacterLocomotion(
      { vx: 0, vz: 9.8, yaw: 0, targetYaw: 0, stridePhase: 0, turnAccumDeg: 0, turnSign: 0, stopTimer: 0, leanPitch: 0, leanBank: 0 },
      { moveX: 1, moveZ: 0, mag: 1.0, sprint: true, closeControl: false, jockey: false, hasBall: false, tempoMult: 1 },
      prof,
      1 / 60,
    );
    expect(Math.abs(slowTurn.yaw)).toBeLessThan(Math.PI / 2);
    expect(Math.abs(sprintTurn.yaw)).toBeLessThan(Math.abs(slowTurn.yaw));
    expect(sprintTurn.leanBank).not.toBe(0);
  });

  it('3. Ball rolling, air drag, gravity, Magnus curve, topspin dip & visual-only deformation work cleanly', () => {
    let ball = { x: 0, y: 1.0, z: 0, vx: 26, vy: 5.5, vz: 0, spinX: 0, spinY: 14, spinZ: 0, topspin: 3.5 };
    let bounced = false;
    for (let i = 0; i < 90; i++) {
      const next = stepFreeBallPhysics(ball, 'DAY', 1 / 60, BALL_RADIUS);
      ball = next;
      if (next.bounced) bounced = true;
    }
    expect(Math.abs(ball.z)).toBeGreaterThan(0.35);
    expect(bounced).toBe(true);

    const swept = solveSweptGoalPlaneCrossing(54.4, 1.2, 0.5, 55.9, 1.15, 0.52, 55, 7.32, 2.44, BALL_RADIUS);
    expect(swept.crossed).toBe(true);
    expect(swept.side).toBe('away');

    const def = computeBallDeformation(32, 0.14);
    expect(def.scaleY).toBeLessThan(1);
    expect(def.scaleX).toBeGreaterThan(1);
    expect(BALL_RADIUS).toBe(0.18);
  });

  it('4. Passing mechanics quality factors reflect balance, weak foot, distance & pressure', () => {
    const p = makePlayer({
      preferredFoot: 'R',
      attrs: makeAttrs({ pac: 80, acc: 80, sho: 80, pas: 88, dri: 85, def: 50, phy: 72, sta: 85, pos: 85 }),
    });
    const phys = derivePlayerPhysicsProfile(p, 90);
    const cleanPass = computeKickQualityFactors({
      profile: p,
      phys,
      playerVx: 2,
      playerVz: 0,
      playerYaw: Math.PI / 2,
      kickDirX: 1,
      kickDirZ: 0,
      ballDistFromPlayer: 0.65,
      ballHeight: 0.18,
      nearestDefenderDist: 5,
      chargePower: 0.6,
      windupRatio: 0.6,
    });
    const pressuredTurnedPass = computeKickQualityFactors({
      profile: p,
      phys,
      playerVx: 8.5,
      playerVz: 0,
      playerYaw: 0,
      kickDirX: 0,
      kickDirZ: -1,
      ballDistFromPlayer: 1.55,
      ballHeight: 1.1,
      nearestDefenderDist: 1.1,
      chargePower: 0.6,
      windupRatio: 0.1,
    });
    expect(cleanPass.accuracyMult).toBeGreaterThan(pressuredTurnedPass.accuracyMult);
    expect(cleanPass.dispersionRad).toBeLessThan(pressuredTurnedPass.dispersionRad);
  });

  it('5. Shooting mechanics vary power & dispersion by preparation windup, speed & weak foot', () => {
    const oneFooted = makePlayer({
      preferredFoot: 'R',
      attrs: makeAttrs({ pac: 82, acc: 82, sho: 88, pas: 64, dri: 72, def: 40, phy: 76, sta: 82, pos: 84 }),
      rarity: 'STANDARD',
    });
    const phys = derivePlayerPhysicsProfile(oneFooted, 85);
    const strongShot = computeKickQualityFactors({
      profile: oneFooted,
      phys,
      playerVx: 4,
      playerVz: 0,
      playerYaw: Math.PI / 2,
      kickDirX: 1,
      kickDirZ: 0,
      ballDistFromPlayer: 0.62,
      ballHeight: 0.18,
      nearestDefenderDist: 4,
      chargePower: 0.85,
      windupRatio: 0.9,
    });
    const offFootWeakShot = computeKickQualityFactors({
      profile: oneFooted,
      phys,
      playerVx: 8.4,
      playerVz: 0,
      playerYaw: 0,
      kickDirX: 1,
      kickDirZ: 0,
      ballDistFromPlayer: 1.45,
      ballHeight: 0.95,
      nearestDefenderDist: 1.2,
      chargePower: 0.85,
      windupRatio: 0.1,
    });
    expect(strongShot.powerMult).toBeGreaterThan(offFootWeakShot.powerMult);
    expect(strongShot.dispersionRad).toBeLessThan(offFootWeakShot.dispersionRad);
  });

  it('6. Dribbling modes: unattached pocket stays tighter during close control than sprint & shields opposite defender', () => {
    const phys = derivePlayerPhysicsProfile(makePlayer(), 95);
    const close = solveUnattachedDribbleStep({
      ballX: 0,
      ballZ: 0.3,
      ballVx: 0,
      ballVz: 3,
      ownerX: 0,
      ownerZ: 0,
      ownerVx: 0,
      ownerVz: 3.5,
      ownerYaw: 0,
      animPhase: 0.8,
      phys,
      mode: 'CLOSE_CONTROL',
      nearestOppX: 1.6,
      nearestOppZ: 0.2,
      dt: 1 / 60,
    });
    const sprint = solveUnattachedDribbleStep({
      ballX: 0,
      ballZ: 0.5,
      ballVx: 0,
      ballVz: 9.5,
      ownerX: 0,
      ownerZ: 0,
      ownerVx: 0,
      ownerVz: 9.5,
      ownerYaw: 0,
      animPhase: 0.8,
      phys,
      mode: 'SPRINT_DRIBBLE',
      nearestOppX: null,
      nearestOppZ: null,
      dt: 1 / 60,
    });
    expect(close.separationDist).toBeLessThan(sprint.separationDist);
    expect(close.shieldBiasSide).toBeLessThan(0);

    expect(
      resolveDribblingMode({
        closeControlHeld: true,
        sprintHeld: false,
        speed: 4,
        nearestOppDist: 1.9,
        firstTouchTimer: 0,
        stickMag: 0.6,
      }),
    ).toBe('PROTECTIVE_SHIELD');
  });

  it('7. All 26+ skill moves execute cleanly across phases with real velocity & fumble risk', () => {
    expect(ALL_26_PRO_SKILLS.length).toBeGreaterThanOrEqual(26);
    const elite = makePlayer({
      attrs: makeAttrs({ pac: 90, acc: 92, sho: 88, pas: 88, dri: 95, def: 45, phy: 76, sta: 90, pos: 90 }),
    });
    const elitePhys = derivePlayerPhysicsProfile(elite, 95);

    for (const skillId of ALL_26_PRO_SKILLS) {
      const spec = SKILL_MOVE_SPECS[skillId];
      expect(getSkillMovePhase(skillId, spec.duration * 0.92)).toBe('START');
      expect(getSkillMovePhase(skillId, spec.duration * 0.5)).toBe('EXECUTION');
      expect(getSkillMovePhase(skillId, spec.duration * 0.08)).toBe('RECOVERY');

      const out = executeProSkillMove({
        skillId,
        profile: elite,
        phys: elitePhys,
        playerYaw: 0,
        desireDirX: 0,
        desireDirZ: 1,
        sideSign: 1,
        staminaPct: 95,
        nearestDefenderDist: 3.8,
        randomRoll: 0.25,
      });
      expect(out.success).toBe(true);
      expect(Math.hypot(out.ballVx, out.ballVz)).toBeGreaterThan(2);
    }

    const weak = makePlayer({
      attrs: makeAttrs({ pac: 68, acc: 65, sho: 60, pas: 58, dri: 55, def: 60, phy: 55, sta: 50, pos: 55 }),
    });
    const weakPhys = derivePlayerPhysicsProfile(weak, 18);
    const fumbleOut = executeProSkillMove({
      skillId: 'RAINBOW_FLICK',
      profile: weak,
      phys: weakPhys,
      playerYaw: 0,
      desireDirX: 0,
      desireDirZ: 1,
      sideSign: 1,
      staminaPct: 18,
      nearestDefenderDist: 1.3,
      randomRoll: 0.95,
    });
    expect(fumbleOut.fumbled).toBe(true);
    expect(fumbleOut.detachesBall).toBe(true);
  });

  it('8. Player-to-player & ball-to-player physical collisions transfer impulse realistically', () => {
    const heavyPush = solveBodyImpulseTransfer(0, 0, 95, 0.7, 0, 62, 1.14);
    expect(heavyPush.collided).toBe(true);
    expect(Math.abs(heavyPush.pushBx)).toBeGreaterThan(Math.abs(heavyPush.pushAx));

    const ricochet = resolveBallPlayerImpact(
      { x: 0.35, y: 0.65, z: 0, vx: -22, vy: 1.5, vz: 0 },
      0,
      0,
      0,
      0,
      1.82,
      0.56,
    );
    expect(ricochet.hit).toBe(true);
    expect(ricochet.vx).toBeGreaterThan(0);
  });

  it('9. Animation state machine resolves all core states & blends smoothly without sudden popping', () => {
    expect(ALL_ANIMATION_STATES.length).toBeGreaterThanOrEqual(65);
    expect(evaluateAnimationState(makeAnimCtx({ speed: 9.6, gait: 'SPRINT' }))).toBe('LOCO_SPRINT');
    expect(evaluateAnimationState(makeAnimCtx({ speed: 8.8, hasBall: true, dribbleMode: 'SPRINT_DRIBBLE' }))).toBe('DRIB_SPRINT');
    expect(evaluateAnimationState(makeAnimCtx({ fallTimer: 0.35, fallKind: 'BACKWARD' }))).toBe('FALL_BACKWARD');
    expect(evaluateAnimationState(makeAnimCtx({ recoveryTimer: 0.3 }))).toBe('FALL_GET_UP');
    expect(evaluateAnimationState(makeAnimCtx({ slideTimer: 0.3 }))).toBe('DEF_SLIDE_TACKLE');
    expect(evaluateAnimationState(makeAnimCtx({ skillTimer: 0.25, skillType: 'ELASTICO', proSkillId: 'ELASTICO' }))).toBe(
      'DRIB_SKILL_EXEC',
    );

    const rig = makeMockRig();
    const cur = createNeutralPose();
    const target = createNeutralPose();
    computeTargetPoseForState(
      'SHOOT_POWER',
      makeAnimCtx({ kickAnimTimer: 0.2, actionAnimState: 'SHOOT_POWER', actionAnimTimer: 0.25 }),
      target,
    );

    const prevLegX = cur.rightLegRotX;
    blendAndApplyRigPose(rig, cur, target, 16, 1 / 60);
    expect(cur.rightLegRotX).not.toBe(prevLegX);
    expect(Math.abs(cur.rightLegRotX - target.rightLegRotX)).toBeGreaterThan(0.05);
  });

  it('10. Foot placement solver grounds lowest boot sole accurately on turf y = 0', () => {
    const crouched = createNeutralPose();
    crouched.leftLegRotX = -0.55;
    crouched.leftShinRotX = 0.85;
    crouched.rightLegRotX = 0.45;
    crouched.rightShinRotX = 0.35;
    const bodyY = solveFootPlacementY(crouched);
    expect(bodyY).toBeGreaterThanOrEqual(-0.38);
    expect(bodyY).toBeLessThanOrEqual(0.24);

    const neutralY = solveFootPlacementY(createNeutralPose());
    expect(Math.abs(neutralY)).toBeLessThan(0.05);
  });

  it('11. Goalkeeper animations resolve distinct dive high/low, catch, scoop, punch & rush-spread poses', () => {
    const diveHigh = evaluateAnimationState(makeAnimCtx({ isGK: true, diveTimer: 0.4, gkAnim: 'DIVE_HIGH' }));
    const diveLow = evaluateAnimationState(makeAnimCtx({ isGK: true, diveTimer: 0.4, gkAnim: 'DIVE_LOW' }));
    const catchLow = evaluateAnimationState(makeAnimCtx({ isGK: true, gkAnim: 'CATCH_LOW', gkAnimTimer: 0.4 }));
    const punch = evaluateAnimationState(makeAnimCtx({ isGK: true, diveTimer: 0.3, gkAnim: 'PUNCH' }));
    const rush = evaluateAnimationState(makeAnimCtx({ isGK: true, gkAnim: 'RUSH_SPREAD' }));

    expect(diveHigh).toBe('GK_DIVE_HIGH');
    expect(diveLow).toBe('GK_DIVE_LOW');
    expect(catchLow).toBe('GK_CATCH_LOW');
    expect(punch).toBe('GK_PUNCH');
    expect(rush).toBe('GK_RUSH_SPREAD');

    const pHigh = createNeutralPose();
    const pLow = createNeutralPose();
    computeTargetPoseForState('GK_DIVE_HIGH', makeAnimCtx({ isGK: true, diveTimer: 0.4, diveDir: 1 }), pHigh);
    computeTargetPoseForState('GK_DIVE_LOW', makeAnimCtx({ isGK: true, diveTimer: 0.4, diveDir: 1 }), pLow);
    expect(pHigh.bodyY).toBeGreaterThan(pLow.bodyY);
  });

  it('12. Input calibration (dead-zone/diagonal cap) & Real Tactics (fullback overlap + CDM Salida) work accurately', () => {
    expect(calibrateAnalogInput(0.06, 0.05, 0.12).mag).toBe(0);
    const diag = calibrateAnalogInput(1, 1, 0.12);
    expect(diag.mag).toBeLessThanOrEqual(1);
    expect(Math.hypot(diag.x, diag.z)).toBeCloseTo(1, 5);

    const spec = PITCH_PRESETS['11v11'];
    const tactics = resolveEffectiveTeamTactics(
      { ...DEFAULT_SETTINGS, tacticLineHeight: 75, tacticWidth: 74, tacticFullbackJoin: true, tacticCdmDrop: true },
      'BALANCED',
      getCoachById(DEFAULT_SETTINGS.coachId),
    );
    const rbOverlap = computeTacticalAnchorTarget({
      role: 'RB',
      homeNx: -0.62,
      homeNz: 0.72,
      attackDir: 1,
      hasTeamPossession: true,
      ballX: 8,
      ballZ: 14,
      spec,
      tactics,
    });
    const rbStay = computeTacticalAnchorTarget({
      role: 'RB',
      homeNx: -0.62,
      homeNz: 0.72,
      attackDir: 1,
      hasTeamPossession: true,
      ballX: 8,
      ballZ: 14,
      spec,
      tactics: { ...tactics, fullbackJoinAttack: false },
    });
    expect(rbOverlap.targetX).toBeGreaterThan(rbStay.targetX + 5);

    const cdmDrop = computeTacticalAnchorTarget({
      role: 'CDM',
      homeNx: -0.35,
      homeNz: 0,
      attackDir: 1,
      hasTeamPossession: true,
      ballX: -22,
      ballZ: 2,
      spec,
      tactics,
    });
    expect(cdmDrop.targetX).toBeLessThan(-10);
    expect(shouldTriggerHeavyTouchPress(0.95, 9.0, 'PRESS_HEAVY_TOUCH', 19)).toBe(true);
  });

  it('13. 22-player 60Hz stress performance benchmark runs smoothly well below 16.6ms/frame budget', () => {
    const squad = Array.from({ length: 22 }, (_, idx) => {
      const profile = makePlayer({
        id: `perf_${idx}`,
        attrs: makeAttrs({
          pac: 70 + (idx % 25),
          acc: 70 + ((idx * 3) % 25),
          sho: 75,
          pas: 78,
          dri: 76 + (idx % 20),
          def: 72,
          phy: 75,
          sta: 82,
          pos: 78,
        }),
      });
      return {
        profile,
        phys: derivePlayerPhysicsProfile(profile, 88),
        loco: {
          vx: 0,
          vz: 0,
          yaw: 0,
          targetYaw: 0,
          stridePhase: 0,
          turnAccumDeg: 0,
          turnSign: 0 as const,
          stopTimer: 0,
          leanPitch: 0,
          leanBank: 0,
        },
        pose: createNeutralPose(),
        rig: makeMockRig(),
        x: (idx - 11) * 2.1,
        z: ((idx % 5) - 2) * 5,
      };
    });

    const scratch = createNeutralPose();
    const ctx = makeAnimCtx();
    let ball = { x: 0, y: 1.5, z: 0, vx: 18, vy: 4, vz: 3, spinX: 0, spinY: 6, spinZ: 0, topspin: 2 };
    const dt = 1 / 60;
    const frames = 600;
    const t0 = performance.now();

    for (let f = 0; f < frames; f++) {
      ball = stepFreeBallPhysics(ball, 'RAIN', dt, BALL_RADIUS);
      for (let i = 0; i < squad.length; i++) {
        const pl = squad[i];
        const step = stepCharacterLocomotion(
          pl.loco,
          {
            moveX: Math.sin(f * 0.05 + i),
            moveZ: Math.cos(f * 0.04 + i),
            mag: 0.9,
            sprint: true,
            closeControl: false,
            jockey: false,
            hasBall: i === 5,
            tempoMult: 1,
          },
          pl.phys,
          dt,
        );
        pl.loco.vx = step.vx;
        pl.loco.vz = step.vz;
        pl.loco.yaw = step.yaw;
        pl.loco.stridePhase += step.strideDelta;
        ctx.speed = step.speed;
        ctx.gait = step.gait;
        ctx.stridePhase = pl.loco.stridePhase;
        const st = evaluateAnimationState(ctx);
        computeTargetPoseForState(st, ctx, scratch);
        blendAndApplyRigPose(pl.rig, pl.pose, scratch, 16, dt);
      }
    }

    const elapsedMs = performance.now() - t0;
    const avgMsPerFrame = elapsedMs / frames;
    console.info(`[PERF-22P-600F] total=${elapsedMs.toFixed(2)}ms avgFrame=${avgMsPerFrame.toFixed(4)}ms`);
    expect(avgMsPerFrame).toBeLessThan(4.0);
  });

  it('Bonus: First-touch trap degrades on heavy pass under high pressure vs intended clean reception', () => {
    const elite = derivePlayerPhysicsProfile(makePlayer(), 95);
    const weak = derivePlayerPhysicsProfile(
      makePlayer({ attrs: makeAttrs({ pac: 65, acc: 65, sho: 60, pas: 55, dri: 56, def: 60, phy: 55, sta: 50, pos: 55 }) }),
      25,
    );

    const clean = evaluateFirstTouchControl({
      incomingVx: 12,
      incomingVz: 0,
      incomingY: 0.22,
      playerYaw: Math.PI / 2,
      desireDirX: 1,
      desireDirZ: 0,
      hasMoveInput: true,
      phys: elite,
      isIntendedReceiver: true,
      nearestDefenderDist: 5.5,
      preferredFoot: 'R',
    });

    const pressured = evaluateFirstTouchControl({
      incomingVx: 24,
      incomingVz: 0,
      incomingY: 1.25,
      playerYaw: -Math.PI / 2,
      desireDirX: 1,
      desireDirZ: 0,
      hasMoveInput: true,
      phys: weak,
      isIntendedReceiver: false,
      nearestDefenderDist: 1.1,
      preferredFoot: 'R',
      randomRoll: 0.1,
    });

    expect(clean.cushionQuality).toBeGreaterThan(pressured.cushionQuality);
    expect(pressured.bobble).toBe(true);
  });
});
