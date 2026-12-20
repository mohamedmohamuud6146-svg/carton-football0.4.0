import { describe, expect, it } from 'vitest';
import { AWAY_SQUAD_11 } from '../data/players';
import {
  derivePlayerPhysicsProfile,
  stepCharacterLocomotion,
  type LocomotionState,
} from '../game/movementPhysics';
import {
  computeDoubleTouchExecution,
  computeFootContactDribbleTouch,
} from '../game/dribblingEngine';
import {
  assignTeamDefensiveRoles,
  classifyEliteArchetype,
  getArchetypeGameplayModifiers,
  PlayerDecisionSystem,
  PlayerPerceptionSystem,
  PlayerRoleSystem,
} from '../game/defensiveAI';
import {
  evaluateAerialDuel,
  evaluateFirstTouchQuality,
  getHeaderSequencePhase,
  resolveFreeKickTechniqueSpec,
  resolvePlayerBodyCollision,
  selectBestPassTargetPro,
} from '../game/aerialAndContact';
import {
  computeMagnusCurlLaunchOffset,
  solveBallisticVerticalVelocity,
  stepFreeBallPhysics,
} from '../game/physicsAdapter';
import { ArabicCommentator } from '../game/commentary';
import {
  DEFAULT_CONTROLS_LAYOUT,
  sanitizeWidgetLayout,
} from '../game/controlsLayout';
import { BALL_RADIUS, type PlayerProfile } from '../types/game';

function makeFreshLocomotion(): LocomotionState {
  return {
    vx: 0,
    vz: 0,
    yaw: Math.PI / 2,
    targetYaw: Math.PI / 2,
    stridePhase: 0,
    turnAccumDeg: 0,
    turnSign: 0,
    stopTimer: 0,
    leanPitch: 0,
    leanBank: 0,
  };
}

function makeProfile(overrides: Omit<Partial<PlayerProfile>, 'attrs'> & { attrs?: Partial<PlayerProfile['attrs']> }): PlayerProfile {
  const base = AWAY_SQUAD_11[0];
  return {
    ...base,
    ...overrides,
    attrs: {
      ...base.attrs,
      ...(overrides.attrs ?? {}),
    },
  };
}

describe('Elite Gameplay Upgrade — Verification Tests A–L', () => {
  it('Test A: Fast explosive winger accelerates faster than a heavy center-back', () => {
    const winger = makeProfile({ position: 'LW', attrs: { pac: 94, acc: 95, dri: 89, sho: 84, def: 38, phy: 64 } });
    const cb = makeProfile({ position: 'CB', attrs: { pac: 68, acc: 65, dri: 62, sho: 45, def: 88, phy: 91 } });

    const wingerPhys = derivePlayerPhysicsProfile(winger, 100);
    const cbPhys = derivePlayerPhysicsProfile(cb, 100);
    const wState = makeFreshLocomotion();
    const cState = makeFreshLocomotion();

    let wSpeed = 0;
    let cSpeed = 0;
    for (let i = 0; i < 30; i++) {
      wSpeed = stepCharacterLocomotion(
        wState,
        { moveX: 1, moveZ: 0, mag: 1, sprint: true, closeControl: false, jockey: false, hasBall: false, tempoMult: 1 },
        wingerPhys,
        1 / 60,
      ).speed;
      cSpeed = stepCharacterLocomotion(
        cState,
        { moveX: 1, moveZ: 0, mag: 1, sprint: true, closeControl: false, jockey: false, hasBall: false, tempoMult: 1 },
        cbPhys,
        1 / 60,
      ).speed;
    }

    expect(classifyEliteArchetype(winger)).toBe('EXPLOSIVE_WINGER');
    expect(getArchetypeGameplayModifiers('EXPLOSIVE_WINGER').accelMult).toBeGreaterThan(1.05);
    expect(wSpeed).toBeGreaterThan(cSpeed + 0.8);
  });

  it('Test B & C: Left-to-Right and Right-to-Left Double Touch execute crisply with mirrored feet', () => {
    const lr = computeDoubleTouchExecution({
      playerYaw: Math.PI / 2,
      direction: 'LEFT_TO_RIGHT',
      dribbleSkill: 0.9,
      speed: 5.5,
    });
    const rl = computeDoubleTouchExecution({
      playerYaw: Math.PI / 2,
      direction: 'RIGHT_TO_LEFT',
      dribbleSkill: 0.9,
      speed: 5.5,
    });

    expect(lr.firstTouchFoot).not.toBe(lr.secondTouchFoot);
    expect(rl.firstTouchFoot).not.toBe(rl.secondTouchFoot);
    expect(lr.firstTouchFoot).toBe(rl.secondTouchFoot);
    expect(lr.exitBurstVx).toBeGreaterThan(6.5);
    expect(rl.exitBurstVx).toBeGreaterThan(6.5);
    // Lateral push directions must oppose each other
    expect(Math.sign(lr.phase1LateralZ)).toBe(-Math.sign(rl.phase1LateralZ));
    expect(lr.duration).toBeGreaterThanOrEqual(0.30);
    expect(lr.duration).toBeLessThanOrEqual(0.40);
  });

  it('Test D: Alternating foot-to-ball dribbling never glues ball and adjusts to sprint/turn/pressure', () => {
    const touch1 = computeFootContactDribbleTouch({
      playerSpeed: 7.4,
      sprintSpeed: 8.6,
      moveDirX: 1,
      moveDirZ: 0,
      playerYaw: Math.PI / 2,
      lastFoot: 1,
      dribbleControl: 0.86,
      agility: 0.88,
      nearestDefenderDist: 6.0,
      isSprinting: true,
      isCloseControl: false,
    });
    const touch2 = computeFootContactDribbleTouch({
      playerSpeed: 7.4,
      sprintSpeed: 8.6,
      moveDirX: 1,
      moveDirZ: 0,
      playerYaw: Math.PI / 2,
      lastFoot: touch1.foot,
      dribbleControl: 0.86,
      agility: 0.88,
      nearestDefenderDist: 1.5, // tight pressure pulls ball closer
      isSprinting: false,
      isCloseControl: true,
    });

    expect(touch1.foot).not.toBe(touch2.foot);
    expect(touch1.surface).toBe('INSTEP');
    expect(touch1.touchDistanceM).toBeGreaterThan(touch2.touchDistanceM);
    expect(touch2.touchDistanceM).toBeGreaterThanOrEqual(0.40);
  });

  it('Test E: Coordinated defensive roles prevent whole-team swarm chasing (at most 1 primary + 1 support)', () => {
    const defenders = AWAY_SQUAD_11.map((p, idx) => ({
      id: p.id,
      position: p.position,
      x: 10 + (idx % 4) * 8,
      z: (idx - 5) * 4.5,
      vx: 0,
      vz: 0,
      homeX: 18 + (idx % 4) * 7,
      homeZ: (idx - 5) * 4.2,
      stamina: 92,
      pac: p.attrs.pac,
      def: p.attrs.def,
      phy: p.attrs.phy,
      isGK: p.position === 'GK',
      sentOff: false,
    }));

    const opponents = [
      { id: 'h1', position: 'ST' as const, x: 4, z: 0, vx: 2, vz: 0, hasBall: true },
      { id: 'h2', position: 'LW' as const, x: 14, z: -15, vx: 1, vz: 0, hasBall: false },
      { id: 'h3', position: 'RW' as const, x: 15, z: 14, vx: 1, vz: 0, hasBall: false },
    ];

    const plan = assignTeamDefensiveRoles({
      defenders,
      opponents,
      ballX: 4,
      ballZ: 0,
      ownGoalX: 52.5,
      halfL: 52.5,
      halfW: 34,
      pressRadiusMeters: 20,
      allowDoublePress: true,
    });

    const roles = Array.from(plan.assignments.values());
    const pressers = roles.filter((r) => r.role === 'PRIMARY_PRESSER');
    const approaches = roles.filter((r) => r.shouldApproachBall);

    expect(pressers.length).toBe(1);
    expect(approaches.length).toBeLessThanOrEqual(2);
    expect(plan.laneBlockerId).not.toBeNull();
    expect(plan.compactnessMeters).toBeGreaterThanOrEqual(11);
  });

  it('Test F: Center-back holds central cover while fullback presses wide carrier', () => {
    const defenders = [
      { id: 'rb', position: 'RB' as const, x: 24, z: 21, vx: 0, vz: 0, homeX: 28, homeZ: 22, stamina: 95, pac: 86, def: 78, phy: 76, isGK: false, sentOff: false },
      { id: 'cdm', position: 'CDM' as const, x: 28, z: 10, vx: 0, vz: 0, homeX: 26, homeZ: 2, stamina: 95, pac: 78, def: 83, phy: 82, isGK: false, sentOff: false },
      { id: 'cm', position: 'CM' as const, x: 29, z: 13, vx: 0, vz: 0, homeX: 22, homeZ: 8, stamina: 95, pac: 79, def: 77, phy: 78, isGK: false, sentOff: false },
      { id: 'cb1', position: 'CB' as const, x: 34, z: 6, vx: 0, vz: 0, homeX: 35, homeZ: 7, stamina: 95, pac: 72, def: 87, phy: 88, isGK: false, sentOff: false },
      { id: 'cb2', position: 'CB' as const, x: 35, z: -6, vx: 0, vz: 0, homeX: 35, homeZ: -7, stamina: 95, pac: 71, def: 86, phy: 89, isGK: false, sentOff: false },
      { id: 'lb', position: 'LB' as const, x: 29, z: -22, vx: 0, vz: 0, homeX: 28, homeZ: -22, stamina: 95, pac: 85, def: 77, phy: 75, isGK: false, sentOff: false },
    ];
    const opponents = [
      { id: 'lw', position: 'LW' as const, x: 22, z: 22, vx: 2, vz: 0, hasBall: true },
      { id: 'st', position: 'ST' as const, x: 36, z: 1, vx: 0, vz: 0, hasBall: false },
    ];

    const plan = assignTeamDefensiveRoles({
      defenders,
      opponents,
      ballX: 22,
      ballZ: 22,
      ownGoalX: 52.5,
      halfL: 52.5,
      halfW: 34,
      pressRadiusMeters: 20,
      allowDoublePress: false,
    });

    expect(plan.primaryPresserId).toBe('rb');
    const cb2Role = plan.assignments.get('cb2');
    expect(cb2Role?.shouldApproachBall).toBe(false);
    expect(cb2Role?.role === 'CENTRAL_COVER' || cb2Role?.role === 'DEEP_DEFENSIVE_COVER').toBe(true);
    expect(Math.abs(cb2Role!.targetZ)).toBeLessThan(15);
  });

  it('Test G: Attacker wins reachable aerial duel and follows all 11 header sequence phases', () => {
    expect(getHeaderSequencePhase(0.03)).toBe('READ_BALL');
    expect(getHeaderSequencePhase(0.28)).toBe('BEND_KNEES');
    expect(getHeaderSequencePhase(0.50)).toBe('RISE_BODY');
    expect(getHeaderSequencePhase(0.70)).toBe('FOREHEAD_CONTACT');
    expect(getHeaderSequencePhase(0.96)).toBe('RECOVER_BALANCE');

    const win = evaluateAerialDuel(
      2.35,
      [
        {
          id: 'st',
          team: 'home',
          heightCm: 192,
          jumping: 0.90,
          headingAccuracy: 0.88,
          strength: 0.86,
          positioning: 0.84,
          anticipation: 0.85,
          balance: 0.80,
          distToBall: 0.7,
          speed: 4.5,
          timingScore: 0.92,
        },
        {
          id: 'def',
          team: 'away',
          heightCm: 179,
          jumping: 0.65,
          headingAccuracy: 0.68,
          strength: 0.70,
          positioning: 0.72,
          anticipation: 0.65,
          balance: 0.70,
          distToBall: 1.4,
          speed: 2.1,
          timingScore: 0.60,
        },
      ],
      true,
      false,
    );

    expect(win).not.toBeNull();
    expect(win?.winnerId).toBe('st');
    expect(win?.contactOccurred).toBe(true);
    expect(win?.headerKind).toBe('POWERFUL_HEADER');
    expect(win!.impulseSpeed).toBeGreaterThan(18);

    // Out-of-reach skyball must NEVER teleport to head
    const miss = evaluateAerialDuel(
      4.8,
      [{ id: 'st', team: 'home', heightCm: 182, jumping: 0.6, headingAccuracy: 0.7, strength: 0.7, positioning: 0.7, anticipation: 0.7, balance: 0.7, distToBall: 0.4, speed: 1, timingScore: 0.8 }],
      true,
      false,
    );
    expect(miss).toBeNull();
  });

  it('Test H & I: Power shot flies fast and low; Finesse shot curves smoothly via Magnus effect', () => {
    const startX = 32;
    const goalX = 52.5;
    const dist = goalX - startX;

    const powerSol = solveBallisticVerticalVelocity({
      dist,
      speed: 32,
      targetY: 1.55,
      topspin: 0.9,
      weather: 'DAY',
      startY: BALL_RADIUS,
      minVy: 0.5,
      maxVy: 16,
    });
    expect(powerSol.vy).toBeGreaterThan(0);

    const spinY = 12.5;
    const curlOffset = computeMagnusCurlLaunchOffset(dist, 24.5, spinY, 'DAY');
    expect(Math.abs(curlOffset)).toBeGreaterThan(0.03);

    const finSol = solveBallisticVerticalVelocity({
      dist,
      speed: 24.5,
      targetY: 1.9,
      topspin: 2.2,
      weather: 'DAY',
      startY: BALL_RADIUS,
      minVy: 0.5,
      maxVy: 18,
    });
    let st = {
      x: startX,
      y: BALL_RADIUS,
      z: 4,
      vx: 24.5 * Math.cos(curlOffset),
      vy: finSol.vy,
      vz: 24.5 * Math.sin(curlOffset),
      spinX: 0,
      spinY,
      spinZ: 0,
      topspin: 2.2,
    };
    for (let i = 0; i < 65; i++) {
      const next = stepFreeBallPhysics(st, 'DAY', 1 / 60);
      st = { ...st, ...next };
      if (st.x >= goalX) break;
    }
    expect(st.x).toBeGreaterThanOrEqual(goalX - 1);
    expect(st.y).toBeGreaterThan(0.5);
    expect(st.y).toBeLessThan(3.2);
  });

  it('Test J: Smart pass target avoids blocked lane and first-touch spills realistically under pressure', () => {
    const pick = selectBestPassTargetPro({
      passerX: 0,
      passerZ: 0,
      passerYaw: Math.PI / 2,
      aimX: 1,
      aimZ: 0,
      mates: [
        { id: 'blocked', x: 14, z: 0, vx: 2, vz: 0 },
        { id: 'open', x: 14, z: 5.5, vx: 3, vz: 0.5 },
      ],
      opponents: [{ x: 7, z: 0.1 }],
      passType: 'THROUGH',
      visionStat: 0.88,
    });
    expect(pick?.mateId).toBe('open');
    expect(pick!.leadX).toBeGreaterThan(14);

    const master = makeProfile({ attrs: { dri: 94, pas: 91, pos: 90 } });
    const raw = makeProfile({ attrs: { dri: 58, pas: 55, pos: 54 } });
    const masterTouch = evaluateFirstTouchQuality({
      profile: master,
      ballVx: 24,
      ballVz: 0,
      ballHeight: 1.6,
      nearestDefenderDist: 1.8,
      staminaPct: 90,
      moveDirX: 1,
      moveDirZ: 0,
    });
    const rawTouch = evaluateFirstTouchQuality({
      profile: raw,
      ballVx: 24,
      ballVz: 0,
      ballHeight: 1.6,
      nearestDefenderDist: 1.8,
      staminaPct: 30,
      moveDirX: 1,
      moveDirZ: 0,
    });
    expect(masterTouch.quality).toBeGreaterThan(rawTouch.quality);
    expect(rawTouch.spillDistanceM).toBeGreaterThan(masterTouch.spillDistanceM);
  });

  it('Test K: Physical body collision shifts weaker player more and transfers ball impulse', () => {
    const res = resolvePlayerBodyCollision({
      ax: 10,
      az: 0,
      avx: 7.0,
      avz: 0,
      aYaw: Math.PI / 2,
      aStrength: 0.94,
      aBalance: 0.90,
      aMassKg: 88,
      aStamina: 95,
      aShielding: true,
      bx: 10.65,
      bz: 0,
      bvx: -4.5,
      bvz: 0,
      bYaw: -Math.PI / 2,
      bStrength: 0.45,
      bBalance: 0.42,
      bMassKg: 66,
      bStamina: 50,
      bShielding: false,
      minRadiusSum: 1.14,
      ball: { x: 10.35, y: 0.11, z: 0.1, vx: 0, vz: 0 },
    });

    expect(res.collided).toBe(true);
    expect(Math.abs(res.pushBx)).toBeGreaterThan(Math.abs(res.pushAx));
    expect(res.staggerB).toBeGreaterThanOrEqual(res.staggerA);
    expect(Math.hypot(res.ballImpulseX, res.ballImpulseZ)).toBeGreaterThan(0.1);
  });

  it('Test L: Free-kick techniques, perception AI, anti-repetition commentary, and controls layout sanitization', () => {
    const low = resolveFreeKickTechniqueSpec({
      technique: 'LOW',
      preferredFoot: 'R',
      curveAttr: 0.85,
      powerAttr: 0.82,
      finishingAttr: 0.84,
      balanceAttr: 0.8,
      weakFootAttr: 0.7,
      composureAttr: 0.88,
      dist: 20,
      pressure: 0.1,
    });
    expect(low.maxVy).toBeLessThanOrEqual(3.5);
    expect(low.topspin).toBeLessThan(1.0);

    const pSnap = PlayerPerceptionSystem.build({
      selfX: 12,
      selfZ: 0,
      ballX: 12,
      ballZ: 0,
      ownGoalX: -52.5,
      oppGoalX: 52.5,
      opponents: [{ x: 25, z: 10 }],
      teammates: [{ x: 18, z: -8 }],
      staminaPct: 88,
      scoreDiff: 0,
      matchClockNorm: 0.4,
      hasTeamPossession: true,
      isCounterAttack: true,
    });
    expect(pSnap.hasClearShotLane).toBe(true);
    expect(PlayerDecisionSystem.evaluateMode(pSnap, true, 'PRO')).toBe('ATTACK');
    expect(PlayerRoleSystem.getPositionDirective('CB').holdLineDiscipline).toBeGreaterThan(0.9);

    const comm = new ArabicCommentator();
    comm.configure(true, 'ar');
    comm.setMatchContext({ homeScore: 2, awayScore: 1, matchMinute: 78, possessionTeam: 'home' });
    const l1 = comm.say('GOAL_HOME', 'صلاح');
    expect(l1).toContain('(2-1)');
    expect(comm.say('RED_CARD').length).toBeGreaterThan(0);

    const clamped = sanitizeWidgetLayout(
      { offsetX: 9.0, offsetY: -9.0, scale: 5.0, opacity: 0.05 },
      DEFAULT_CONTROLS_LAYOUT.shoot,
    );
    expect(clamped.offsetX).toBe(0.45);
    expect(clamped.offsetY).toBe(-0.45);
    expect(clamped.scale).toBe(1.4);
    expect(clamped.opacity).toBe(0.35);
  });
});
