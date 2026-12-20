import { describe, expect, it } from 'vitest';
import { REAL_STADIUMS, getStadiumById } from '../data/stadiums';
import {
  buildPlayerAIBrain,
  computeSmartGoalCornerAimZ,
  evaluateAdaptiveCpuMentality,
  evaluateDefenderAI,
  evaluateMidfielderAI,
  evaluateRoleOnBallDecision,
  evaluateStrikerAI,
  shouldTriggerSmartDoublePress,
  shouldTriggerSmartOffsideTrap,
  type RoleOnBallContext,
} from '../game/playerAI';
import { buildPlayerPersonality } from '../game/rules';
import { resolveEffectiveTeamTactics } from '../game/tacticsSystem';
import { COACH_CATALOG } from '../data/coaches';
import { PLAYER_DATABASE } from '../data/players';
import { DEFAULT_SETTINGS } from '../types/game';

describe('CARTOON FOOTBALL — Stadium Archetypes & AI Intelligence Engine', () => {
  it('correctly provides all 6 visual reference stadium archetypes and licensed venues', () => {
    const ids = REAL_STADIUMS.map((s) => s.id);
    expect(ids).toContain('classic_stadium');
    expect(ids).toContain('modern_arena');
    expect(ids).toContain('huge_colosseum');
    expect(ids).toContain('night_metropolis');
    expect(ids).toContain('covered_dome');
    expect(ids).toContain('training_ground');

    const classic = getStadiumById('classic_stadium');
    expect(classic.nameAr).toBe('ملعب كلاسيكي');
    expect(classic.signature).toBe('CLASSIC_TRUSS');

    const modern = getStadiumById('modern_arena');
    expect(modern.nameAr).toBe('ملعب حديث');
    expect(modern.signature).toBe('MODERN_AERO');

    const colosseum = getStadiumById('huge_colosseum');
    expect(colosseum.capacity).toBe('105,000');
    expect(colosseum.signature).toBe('COLOSSEUM_BOWL');

    const night = getStadiumById('night_metropolis');
    expect(night.signature).toBe('CYBER_NIGHT');

    const dome = getStadiumById('covered_dome');
    expect(dome.signature).toBe('RETRACTABLE_DOME');

    const training = getStadiumById('training_ground');
    expect(training.signature).toBe('TRAINING_GROUND');
  });

  it('computes smart goal corner aim targeting open post away from goalkeeper', () => {
    // Goalkeeper positioned toward positive Z (+2.5m)
    const aimAway = computeSmartGoalCornerAimZ(2.5, 7.32, 0.88, 0, false);
    // Should target negative Z (open side)
    expect(aimAway).toBeLessThan(0);

    // Goalkeeper positioned toward negative Z (-2.0m)
    const aimTowardPos = computeSmartGoalCornerAimZ(-2.0, 7.32, 0.85, 0, false);
    expect(aimTowardPos).toBeGreaterThan(0);

    // Manual input overrides AI auto-targeting
    const manualAim = computeSmartGoalCornerAimZ(2.5, 7.32, 0.88, 0.75, true);
    expect(manualAim).toBeCloseTo(0.75 * 7.32 * 0.44, 2);
  });

  it('evaluates adaptive CPU mentality based on clock and scoreline', () => {
    // Trailing by 1 late in the game (60% match progress) -> ULTRA_ATTACK
    expect(evaluateAdaptiveCpuMentality(0, 1, 0.65)).toBe('ULTRA_ATTACK');

    // Leading by 1 late in the game (85% match progress) -> PARK_BUS
    expect(evaluateAdaptiveCpuMentality(2, 1, 0.85)).toBe('PARK_BUS');

    // Tied early or mid game -> BALANCED
    expect(evaluateAdaptiveCpuMentality(1, 1, 0.45)).toBe('BALANCED');
  });

  it('triggers double press and offside trap selectively without breaking shape', () => {
    // Double press triggers when ball is trapped near touchline in defensive third
    const touchlineTrapped = shouldTriggerSmartDoublePress(22, 28, 34, true, true, false);
    expect(touchlineTrapped).toBe(true);

    // Does not double press carelessly in midfield when opponent is comfortable
    const relaxedMidfield = shouldTriggerSmartDoublePress(55, 5, 34, false, false, false);
    expect(relaxedMidfield).toBe(false);

    // Offside trap triggers when an attacker hovers on the line and ball is not traveling fast
    const trapTriggered = shouldTriggerSmartOffsideTrap(5, -1, 12, true, false);
    expect(trapTriggered).toBe(true);

    // Never step up if ball is already moving forward at high speed
    const dangerousThrough = shouldTriggerSmartOffsideTrap(5, -1, 12, true, true);
    expect(dangerousThrough).toBe(false);
  });

  it('resolves role-based decisions for Striker, Midfielder, and Defender', () => {
    const salah = PLAYER_DATABASE.find((p) => p.id === 'p_rw_1')!;
    const salahBrain = buildPlayerAIBrain(salah, buildPlayerPersonality(salah));

    const strikerCtx: RoleOnBallContext = {
      roleGroup: 'FWD',
      position: 'RW',
      distToGoal: 14,
      distNearestOpp: 4.5,
      distNearestMate: 8.0,
      isPressured: false,
      isInOwnHalf: false,
      isCounterAttack: false,
      isWideZone: false,
      staminaPct: 0.9,
      scoreDiff: 0,
      difficulty: 'PRO',
      hasClearShotLane: true,
      gkOffLineDist: 1.2,
      ownGoalDist: 50,
    };

    const strikerDec = evaluateRoleOnBallDecision(salahBrain, strikerCtx);
    // Striker decision should be non-null when in shooting range
    expect(strikerDec).not.toBeNull();
    if (strikerDec) {
      expect(['SHOOT_POWER', 'SHOOT_FINESSE', 'CROSS', 'PASS_SHORT', 'DRIBBLE_CUT_IN', 'DRIBBLE_FORWARD']).toContain(
        strikerDec.action,
      );
    }

    const cdm = PLAYER_DATABASE.find((p) => p.id === 'p_cdm_1')!;
    const cdmBrain = buildPlayerAIBrain(cdm, buildPlayerPersonality(cdm));
    const cdmCtx: RoleOnBallContext = {
      ...strikerCtx,
      roleGroup: 'MID',
      position: 'CDM',
      distToGoal: 42,
      isPressured: true,
      ownGoalDist: 35,
    };
    const cdmDec = evaluateMidfielderAI(cdmBrain, cdmCtx);
    expect(cdmDec).not.toBeNull();
    expect(cdmDec?.action).toBe('PASS_SHORT');

    const cb = PLAYER_DATABASE.find((p) => p.id === 'p_cb_1')!;
    const cbBrain = buildPlayerAIBrain(cb, buildPlayerPersonality(cb));
    const cbCtx: RoleOnBallContext = {
      ...strikerCtx,
      roleGroup: 'DEF',
      position: 'CB',
      distToGoal: 70,
      distNearestOpp: 2.5,
      isPressured: true,
      isInOwnHalf: true,
      ownGoalDist: 12, // Near own goal!
    };
    const defDec = evaluateDefenderAI(cbBrain, cbCtx);
    expect(defDec).not.toBeNull();
    // In danger zone <16m from own goal, clears/crosses ball out of box!
    expect(defDec?.action).toBe('CROSS');
  });

  it('resolves tactical formations and pressing modes dynamically', () => {
    const coach = COACH_CATALOG[0];
    const tikiTaka = resolveEffectiveTeamTactics(
      { ...DEFAULT_SETTINGS, tacticStyle: 'TIKI_TAKA', tacticRunsBehind: false },
      'ATTACKING',
      coach,
    );
    expect(tikiTaka.buildUp).toBe('POSSESSION');
    expect(tikiTaka.chanceCreation).toBe('PATIENT');
    expect(tikiTaka.autoOffsideTrap).toBe(true);
    expect(tikiTaka.passTempoBoost).toBeGreaterThan(1.0);

    // When tacticRunsBehind is toggled on, chanceCreation shifts to FORWARD_RUNS
    const tikiRuns = resolveEffectiveTeamTactics(
      { ...DEFAULT_SETTINGS, tacticStyle: 'TIKI_TAKA', tacticRunsBehind: true },
      'ATTACKING',
      coach,
    );
    expect(tikiRuns.chanceCreation).toBe('FORWARD_RUNS');

    const counter = resolveEffectiveTeamTactics(
      { ...DEFAULT_SETTINGS, tacticStyle: 'COUNTER' },
      'DEFENSIVE',
      coach,
    );
    expect(counter.buildUp).toBe('LONG_DIRECT');
    expect(counter.cdmDropBetweenCBs).toBe(true);
  });
});
