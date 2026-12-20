# DEFENSIVE AI REPORT — CARTOON FOOTBALL

## Root Cause Eliminated
Previously, `FootballEngine` allowed multiple outfield defenders to chase the ball carrier whenever `heavyTouchPress` or `isLegendAI` was true (around line 7708 of the original `engine.ts`).

## Coordinated 7-Role Allocation (`src/game/defensiveAI.ts`)
Updated every physics tick for both `home` and `away` teams via `assignTeamDefensiveRoles(...)`:
1. `PRIMARY_PRESSER` — Strictly 1 nearest suitable defender approaches goal-side of the ball carrier (with hysteresis to avoid flickering and reluctance penalties to stop CBs from lunging out prematurely).
2. `SECONDARY_SUPPORT` — At most 1 cover defender positions behind the primary presser shoulder; only tightens on double press.
3. `PASSING_LANE_BLOCKER` — Cuts the passing lane to the most dangerous forward opponent.
4. `CENTRAL_COVER` — Center-backs and CDMs hold central zones between opponents and own goal.
5. `WIDE_COVER` — Fullbacks protect wide channels and track opposing wingers.
6. `DEEP_DEFENSIVE_COVER` — Drops deeper near the box to prevent cutbacks and runs in behind.
7. `RECOVERY_RUNNER` — Players caught ahead of the ball sprint back into defensive shape.

## Verification
- **Test E** confirms exactly 1 `PRIMARY_PRESSER` and at most 2 approaching defenders across a full 11-player team.
- **Test F** confirms the fullback presses a wide carrier while the center-back holds central cover (`shouldApproachBall === false`, `|targetZ| < 15`).
