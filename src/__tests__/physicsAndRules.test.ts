import { describe, expect, it } from 'vitest';
import {
  MEGA_CATALOG_SIZE,
  MEGA_LEGEND_COUNT,
  getMegaPlayerById,
  getMegaPlayerByIndex,
  queryMegaCatalog,
} from '../data/megaCatalog';
import {
  DEFAULT_LINEUP_11,
  PACK_CATALOG,
  PLAYER_DATABASE,
  getPlayerById,
} from '../data/players';
import {
  buildPlayerAIBrain,
  evaluateRoleOnBallDecision,
  shouldTriggerSmartDoublePress,
  shouldTriggerSmartOffsideTrap,
} from '../game/playerAI';
import { getPlayerPersonality } from '../game/playerPersonality';
import { buildPlayerPersonality, captureOffsideSnapshot, type RuleActor } from '../game/rules';
import { FORMATIONS_11 } from '../types/game';
import { computeTeamChemistry } from '../utils/chemistry';
import {
  PACK_PITY_THRESHOLD,
  buyPlayerWithGp,
  createDefaultSave,
  getPackPityProgress,
  openPackAtomic,
} from '../utils/storage';

describe('Law 11 Offside Detection', () => {
  const baseActors: RuleActor[] = [
    { id: 'h_gk', team: 'home', x: -56, z: 0, isGK: true },
    { id: 'h_passer', team: 'home', x: 15, z: 2, isGK: false },
    { id: 'h_striker', team: 'home', x: 41, z: 4, isGK: false },
    { id: 'h_onside', team: 'home', x: 35, z: -8, isGK: false },
    { id: 'a_gk', team: 'away', x: 56, z: 0, isGK: true },
    { id: 'a_cb1', team: 'away', x: 38, z: 2, isGK: false },
    { id: 'a_cb2', team: 'away', x: 34, z: -5, isGK: false },
  ];

  it('flags an attacker ahead of both the ball and the second-last opponent in the opposing half', () => {
    const snap = captureOffsideSnapshot('home', 'h_passer', 15, 'OPEN_PLAY', baseActors);
    expect(snap.offsideLineX).toBe(38);
    expect(snap.flaggedPlayerIds.has('h_striker')).toBe(true);
    expect(snap.flaggedPlayerIds.has('h_onside')).toBe(false);
  });

  it('exempts attackers inside their own half even if ahead of second-last opponent', () => {
    const ownHalfActors: RuleActor[] = [
      { id: 'h_passer', team: 'home', x: -12, z: 0, isGK: false },
      { id: 'h_striker', team: 'home', x: -4, z: 3, isGK: false },
      { id: 'a_gk', team: 'away', x: 56, z: 0, isGK: true },
      { id: 'a_cb1', team: 'away', x: -10, z: 1, isGK: false },
    ];
    const snap = captureOffsideSnapshot('home', 'h_passer', -12, 'OPEN_PLAY', ownHalfActors);
    expect(snap.flaggedPlayerIds.has('h_striker')).toBe(false);
  });

  it('exempts THROW_IN, GOAL_KICK, and CORNER restarts per Law 11', () => {
    for (const source of ['THROW_IN', 'GOAL_KICK', 'CORNER'] as const) {
      const snap = captureOffsideSnapshot('home', 'h_passer', 25, source, baseActors);
      expect(snap.flaggedPlayerIds.size).toBe(0);
    }
  });
});

describe('50,500+ Mega Catalog & Individual Personalities', () => {
  it('supports 50,500+ deterministic players including 160 Legends', () => {
    expect(MEGA_CATALOG_SIZE).toBeGreaterThanOrEqual(50_500);
    expect(MEGA_LEGEND_COUNT).toBe(160);

    const legend0 = getMegaPlayerByIndex(0);
    const stdEnd = getMegaPlayerByIndex(MEGA_CATALOG_SIZE - 1);
    expect(legend0.rarity).toBe('LEGEND');
    expect(stdEnd.id).toBe(`mega_${MEGA_CATALOG_SIZE - 1}`);
    expect(getMegaPlayerById(legend0.id)?.name).toBe(legend0.name);

    const search = queryMegaCatalog({ rarity: 'LEGEND', page: 1, pageSize: 20 });
    expect(search.totalCatalog).toBe(MEGA_CATALOG_SIZE);
    expect(search.totalMatched).toBe(160);
    expect(search.items).toHaveLength(20);
  });

  it('assigns distinct signature & alternate skills and real AI brains per player', () => {
    const cr7 = PLAYER_DATABASE.find((p) => /ronaldo/i.test(p.name)) ?? getMegaPlayerByIndex(0);
    const pers = getPlayerPersonality(cr7);
    expect(pers.signatureSkill).not.toBe(pers.altSkill);

    const aiPers = buildPlayerPersonality(cr7);
    const brain = buildPlayerAIBrain(cr7, aiPers);
    expect(brain.tacticalIQ).toBeGreaterThan(0.5);

    // Striker near box with clear lane must never crash & returns valid decision
    const decision = evaluateRoleOnBallDecision(brain, {
      roleGroup: 'FWD',
      position: 'ST',
      gkOffLineDist: 2,
      ownGoalDist: 95,
      distToGoal: 14,
      distNearestOpp: 6,
      distNearestMate: 10,
      isPressured: false,
      isInOwnHalf: false,
      isCounterAttack: true,
      isWideZone: false,
      staminaPct: 90,
      scoreDiff: 0,
      difficulty: 'LEGEND',
      hasClearShotLane: true,
    });
    expect(decision).not.toBeNull();
  });
});

describe('Tactical Traps, Chemistry & Economy Guarantees', () => {
  it('enforces smart double-press and safe offside trap guards', () => {
    expect(shouldTriggerSmartDoublePress(20, 5, 39, true, false, false)).toBe(true);
    expect(shouldTriggerSmartDoublePress(45, 5, 39, false, false, false)).toBe(false);

    // Never steps up for offside trap if ball is already moving forward fast on breakaway
    expect(shouldTriggerSmartOffsideTrap(4, -1, -18, true, true)).toBe(false);
    expect(shouldTriggerSmartOffsideTrap(4, -1, -18, true, false)).toBe(true);
  });

  it('computes team chemistry 0..100 and OVR bonus cleanly', () => {
    const xi = DEFAULT_LINEUP_11.map((id) => getPlayerById(id));
    const report = computeTeamChemistry(xi, FORMATIONS_11['4-3-3'], 'coach_counter');
    expect(report.score).toBeGreaterThanOrEqual(45);
    expect(report.score).toBeLessThanOrEqual(100);
    expect(report.links.length).toBeGreaterThan(0);
    expect(report.playerChemistry).toHaveLength(11);
  });

  it('triggers pity protection after 11 dry packs and prevents negative GP transfers', () => {
    const pack = PACK_CATALOG.find((p) => p.cost > 0) ?? PACK_CATALOG[0];
    let save = createDefaultSave();
    save.coins = 500_000;

    // Simulate 11 consecutive dry STANDARD pulls
    const stdPlayer = getMegaPlayerByIndex(5000);
    save.packHistory = Array.from({ length: PACK_PITY_THRESHOLD - 1 }, (_, i) => ({
      id: `dry_${i}`,
      packId: pack.id,
      packNameAr: pack.nameAr,
      timestamp: Date.now() - i * 1000,
      cost: pack.cost,
      playerIds: [stdPlayer.id],
      refundCoins: 0,
    }));

    expect(getPackPityProgress(save)).toBe(PACK_PITY_THRESHOLD - 1);
    const res = openPackAtomic(save, pack);
    expect(res.ok).toBe(true);
    expect(
      res.pulled.some((item) => item.player.rarity === 'EPIC' || item.player.rarity === 'LEGEND'),
    ).toBe(true);

    // Direct GP purchase blocks insufficient funds cleanly
    const broke = { ...createDefaultSave(), gp: 100 };
    const buyFail = buyPlayerWithGp(broke, 'mega_10', 50_000);
    expect(buyFail.ok).toBe(false);
    expect(buyFail.reason).toBe('INSUFFICIENT_GP');
  });
});
