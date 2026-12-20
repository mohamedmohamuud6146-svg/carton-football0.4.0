# BALL CONTROL REPORT — CARTOON FOOTBALL

## Dribbling & Skill Moves (`src/game/dribblingEngine.ts`)
- **`computeFootContactDribbleTouch`**: Real alternating left/right foot touches (`INSIDE`, `OUTSIDE`, `INSTEP`) with distance scaled by speed, dribble control, agility, turn angle, and defender pressure (clamped between `0.40m` and `1.85m`, never glued to feet).
- **`computeDoubleTouchExecution`**: Supports mirrored `LEFT_TO_RIGHT` and `RIGHT_TO_LEFT` Double Touch (La Croqueta) with opposing first/second feet, lateral phase-1 shift, and exit burst speed (`0.30s–0.40s`).

## Passing, First Touch & Free Kicks (`src/game/aerialAndContact.ts`, `src/game/physicsAdapter.ts`)
- **`selectBestPassTargetPro`**: Evaluates analog aim, receiver run vector, velocity lead, body orientation, vision, and opponent interception cones across 15 pass/cross types (`SHORT`, `LONG`, `DRIVEN`, `THROUGH`, `LOFTED`, `LOB`, `ONE_TOUCH`, `FIRST_TIME`, `BACK`, `DIAGONAL`, `CROSS`, `LOW_CROSS`, `HIGH_CROSS`, `EARLY_CROSS`, `CUTBACK`).
- **`evaluateFirstTouchQuality`**: Scales trap quality and spill distance by player control, incoming ball speed, height, defender pressure, and fatigue.
- **`resolveFreeKickTechniqueSpec` + Exact Bisection Ballistics**: Supports `DIRECT`, `INDIRECT`, `CURLED`, `POWER`, `KNUCKLEBALL`, `LOW`, and `HIGH` techniques with preferred-foot run-up angles, coupled to `solveBallisticVerticalVelocity` (11-iteration bisection directly through `stepFreeBallPhysics`) and `computeMagnusCurlLaunchOffset`.

## Verification
- Verified by **Tests B, C, D, H, I, J, L** in `src/__tests__/eliteGameplayUpgrade.test.ts` and `src/__tests__/shotFreeKickAndChip.test.ts`.
