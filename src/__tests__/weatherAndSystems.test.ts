import { describe, expect, it } from 'vitest';
import { COACH_PACK_CATALOG } from '../data/coaches';
import {
  computeSmartGoalCornerAimZ,
  evaluateAdaptiveCpuMentality,
} from '../game/playerAI';
import {
  computeMagnusAcceleration,
  solveBodyImpulseTransfer,
  solveSweptGoalPlaneCrossing,
} from '../game/physicsAdapter';
import {
  cloneLightingState,
  getTargetLightingForWeather,
  stepLightingTransition,
} from '../game/weatherLighting';
import {
  createInitialTournaments,
  recordLeagueMatchResult,
  recordUclMatchResult,
} from '../utils/league';
import {
  DAILY_REWARD_SCHEDULE,
  buyCoachWithGp,
  claimDailyReward,
  createDefaultSave,
  getDailyRewardStatus,
  getYesterdayKey,
  openCoachPackAtomic,
} from '../utils/storage';

describe('Dynamic Sun & Stadium Floodlight Transitions', () => {
  it('computes distinct solar elevation, floodlight power, starfield, and wet turf settings across all 5 weather modes', () => {
    const dayStart = getTargetLightingForWeather('DAY', 0);
    const dayEnd = getTargetLightingForWeather('DAY', 1);
    const sunsetStart = getTargetLightingForWeather('SUNSET', 0);
    const sunsetLate = getTargetLightingForWeather('SUNSET', 1);
    const night = getTargetLightingForWeather('NIGHT', 0.5);
    const rain = getTargetLightingForWeather('RAIN', 0.5);
    const snow = getTargetLightingForWeather('SNOW', 0.5);

    // Sun moves smoothly westward and lowers through a DAY match
    expect(dayEnd.sunPosition.x).toBeLessThan(dayStart.sunPosition.x);
    expect(dayEnd.sunPosition.y).toBeLessThan(dayStart.sunPosition.y);
    expect(dayStart.floodlightIntensity).toBeLessThan(0.15);
    expect(dayStart.beamOpacity).toBe(0);

    // Sunset warms and drops sun toward horizon while floodlight towers & stars ramp up
    expect(sunsetLate.sunPosition.y).toBeLessThan(sunsetStart.sunPosition.y);
    expect(sunsetLate.floodlightIntensity).toBeGreaterThan(sunsetStart.floodlightIntensity);
    expect(sunsetLate.lampEmissiveIntensity).toBeGreaterThan(sunsetStart.lampEmissiveIntensity);
    expect(sunsetLate.starOpacity).toBeGreaterThan(sunsetStart.starOpacity);

    // Night lights up corner towers, beams, and starfield sky
    expect(night.floodlightIntensity).toBeGreaterThan(1.2);
    expect(night.lampEmissiveIntensity).toBeGreaterThan(2.5);
    expect(night.beamOpacity).toBeGreaterThan(0.03);
    expect(night.starOpacity).toBeGreaterThan(0.8);

    // Rain makes turf glossy wet & intensifies floodlight haze beams
    expect(rain.pitchRoughness).toBeLessThan(0.45);
    expect(rain.pitchMetalness).toBeGreaterThan(0.1);
    expect(rain.beamOpacity).toBeGreaterThan(night.beamOpacity);

    // Snow illuminates crisp frosted turf with bright overcast light
    expect(snow.pitchRoughness).toBeGreaterThan(0.85);
    expect(snow.hemiIntensity).toBeGreaterThan(1.1);
  });

  it('smoothly converges lighting state toward target without snaps or NaNs', () => {
    const current = cloneLightingState(getTargetLightingForWeather('DAY', 0));
    const target = getTargetLightingForWeather('NIGHT', 0.5);

    // After 1 frame (~1/60s), transition starts gradually (not instant snap)
    stepLightingTransition(current, target, 1 / 60, 3.4);
    expect(current.floodlightIntensity).toBeGreaterThan(0.08);
    expect(current.floodlightIntensity).toBeLessThan(0.5);
    expect(current.starOpacity).toBeGreaterThan(0);
    expect(current.starOpacity).toBeLessThan(0.2);

    // After 120 frames (~2 seconds), values converge closely to NIGHT target
    for (let i = 0; i < 120; i++) {
      stepLightingTransition(current, target, 1 / 60, 3.4);
    }
    expect(current.floodlightIntensity).toBeCloseTo(target.floodlightIntensity, 2);
    expect(current.lampEmissiveIntensity).toBeCloseTo(target.lampEmissiveIntensity, 2);
    expect(current.beamOpacity).toBeCloseTo(target.beamOpacity, 3);
    expect(current.starOpacity).toBeCloseTo(target.starOpacity, 2);
    expect(current.sunPosition.y).toBeCloseTo(target.sunPosition.y, 1);
  });
});

describe('Continuous Physics Adapter & Impulse Solver', () => {
  it('prevents high-speed shot tunneling across goal plane via swept segment check', () => {
    // 145 km/h shot jumping from x=52.2 to x=53.5 across halfL=52.5 inside post width & height
    const hitAway = solveSweptGoalPlaneCrossing(52.2, 1.4, 1.1, 53.5, 1.5, 1.2, 52.5, 7.6, 2.55, 0.22);
    expect(hitAway.crossed).toBe(true);
    expect(hitAway.side).toBe('away');
    expect(hitAway.tHit).toBeGreaterThan(0);
    expect(hitAway.tHit).toBeLessThan(1);

    // Wide shot outside goal width must NOT count as goal crossing
    const missWide = solveSweptGoalPlaneCrossing(52.2, 1.2, 5.2, 53.5, 1.3, 5.4, 52.5, 7.6, 2.55, 0.22);
    expect(missWide.crossed).toBe(false);
    expect(missWide.side).toBeNull();
  });

  it('distributes physical shoulder impulse inversely by mass and applies Magnus curl', () => {
    const heavierA = solveBodyImpulseTransfer(0, 0, 90, 0.4, 0, 60, 0.8);
    expect(heavierA.collided).toBe(true);
    expect(Math.abs(heavierA.pushBx)).toBeGreaterThan(Math.abs(heavierA.pushAx));

    const curl = computeMagnusAcceleration(25, 4, 0, 8, -3);
    expect(curl.az).toBeGreaterThan(0);
    expect(curl.ay).toBeGreaterThan(0);
  });
});

describe('Interactive League & Champions Cup Tournaments', () => {
  it('builds a full 8-club round-robin (28 fixtures) and updates points & goal difference accurately', () => {
    const initial = createInitialTournaments();
    expect(initial.league.table).toHaveLength(8);
    expect(initial.league.fixtures).toHaveLength(28); // 7 rounds * 4 matches

    const afterWin = recordLeagueMatchResult(initial, 3, 1);
    const userRow = afterWin.league.table.find((r) => r.isUser);
    expect(afterWin.league.matchday).toBe(2);
    expect(userRow?.p).toBe(1);
    expect(userRow?.w).toBe(1);
    expect(userRow?.pts).toBe(3);
    expect(userRow?.gf).toBe(3);
    expect(userRow?.ga).toBe(1);
  });

  it('progresses UCL cleanly from GROUP -> QF -> SF -> FINAL -> CHAMPION', () => {
    let bundle = createInitialTournaments();
    for (let md = 0; md < 3; md++) {
      bundle = recordUclMatchResult(bundle, 2, 0);
    }
    expect(bundle.ucl.stage).toBe('QF');
    bundle = recordUclMatchResult(bundle, 2, 1);
    expect(bundle.ucl.stage).toBe('SF');
    bundle = recordUclMatchResult(bundle, 1, 0);
    expect(bundle.ucl.stage).toBe('FINAL');
    bundle = recordUclMatchResult(bundle, 3, 2);
    expect(bundle.ucl.stage).toBe('CHAMPION');
    expect(bundle.ucl.titles).toBe(1);
  });
});

describe('Daily Streak Rewards & Coach Progression', () => {
  it('advances 7-day daily reward streak from yesterday and blocks duplicate same-day claims', () => {
    const save = {
      ...createDefaultSave(),
      dailyStreak: 1,
      lastDailyClaimDate: getYesterdayKey(),
    };
    const status = getDailyRewardStatus(save);
    expect(status.alreadyClaimed).toBe(false);
    expect(status.activeDay).toBe(2);

    const claim = claimDailyReward(save);
    expect(claim.ok).toBe(true);
    expect(claim.coinsAdded).toBe(DAILY_REWARD_SCHEDULE[1].coins);
    expect(claim.gpAdded).toBe(DAILY_REWARD_SCHEDULE[1].gp);
    expect(claim.nextSave.dailyStreak).toBe(2);

    const duplicate = claimDailyReward(claim.nextSave);
    expect(duplicate.ok).toBe(false);
  });

  it('supports atomic coach GP signing and coach pack opening', () => {
    const save = { ...createDefaultSave(), gp: 50000, coins: 2000 };
    const signed = buyCoachWithGp(save, 'coach_possession', 38000);
    expect(signed.ok).toBe(true);
    expect(signed.nextSave.gp).toBe(12000);
    expect(signed.nextSave.ownedCoachIds).toContain('coach_possession');
    expect(signed.nextSave.settings.coachId).toBe('coach_possession');

    const gpPack = COACH_PACK_CATALOG[0];
    const packRes = openCoachPackAtomic(signed.nextSave, gpPack);
    expect(packRes.ok).toBe(true);
    expect(packRes.pulled).toHaveLength(gpPack.cardCount);
  });
});

describe('Adaptive AI Mentality & Smart Corner Shooting', () => {
  it('shifts CPU mentality based on score differential and match clock progress', () => {
    expect(evaluateAdaptiveCpuMentality(1, 2, 0.70)).toBe('ULTRA_ATTACK');
    expect(evaluateAdaptiveCpuMentality(2, 1, 0.85)).toBe('PARK_BUS');
    expect(evaluateAdaptiveCpuMentality(1, 1, 0.65)).toBe('BALANCED');
    expect(evaluateAdaptiveCpuMentality(0, 1, 0.30)).toBe('BALANCED');
  });

  it('aims away from goalkeeper side automatically while honoring explicit manual steering', () => {
    // GK shifted right (+z): auto-aim chooses negative open post scaled by shooter stat
    const aimLeft = computeSmartGoalCornerAimZ(1.4, 7.6, 0.9, 0, false);
    expect(aimLeft).toBeLessThan(-2.5);

    // GK shifted left (-z): auto-aim chooses positive open post
    const aimRight = computeSmartGoalCornerAimZ(-1.2, 7.6, 0.85, 0, false);
    expect(aimRight).toBeGreaterThan(2.5);

    // Explicit manual input overrides GK heuristic
    const manualAim = computeSmartGoalCornerAimZ(1.4, 7.6, 0.9, 0.8, true);
    expect(manualAim).toBeCloseTo(0.8 * (7.6 * 0.44), 4);
  });
});

