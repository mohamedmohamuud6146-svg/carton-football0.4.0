# CARTOON FOOTBALL — Advanced Physics, Animation, Dribbling & Tactics Report

## 1. Implemented Systems & Architecture

| System | Module | Key Capabilities |
| :--- | :--- | :--- |
| **Ball Physics & Rigid Collisions** | `src/game/physicsAdapter.ts` | Sub-stepped aerodynamic drag ($v^2$), gravity ($-18.5\,\text{m/s}^2$), 3D Magnus curl (`spinY`) & topspin/backspin dip, weather-dependent turf restitution & rolling friction (`SUNNY`/`NIGHT`/`RAIN`/`SNOW`), anti-tunneling swept goal-line crossing (`solveSweptGoalPlaneCrossing`), shoulder-to-shoulder mass separation (`solveBodyImpulseTransfer`), ball-to-player ricochet (`resolveBallPlayerImpact`), and visual-only ball deformation (`computeBallDeformation`). |
| **Player Biomechanical Locomotion** | `src/game/movementPhysics.ts` | Attribute-derived profiles (`derivePlayerPhysicsProfile`), acceleration/explosive burst & deceleration inertia (`stepCharacterLocomotion`), speed-dependent 360° angular turn limits & banking (`stepAngleSmooth`), 10 classified gaits (`IDLE`, `WALK`, `JOG`, `RUN`, `SPRINT`, `BACKWARD`, `STRAFE_LEFT`, `STRAFE_RIGHT`, `JOCKEY`, `STOPPING`), and analog input calibration (`calibrateAnalogInput` with `0.12` dead-zone, S-curve precision, and diagonal magnitude cap $\le 1.0$). |
| **Unified Blended Animation State Machine** | `src/game/animationSystem.ts` | 77 named states (`ALL_ANIMATION_STATES`) spanning Idle (5), Running (9), Turning (5), Ball Control (8), Passing (7), Shooting (9), Defending (7), Dribbling (5), Falling & Recovery (7), Goalkeeper (10), and Other (5). Features exponential joint pose cross-fading (`blendAndApplyRigPose`) and exact `PlayerRig` foot-plant height grounding (`solveFootPlacementY`, `HIP_Y = 0.89`, `THIGH = 0.43`, `SHIN = 0.46`). |
| **Pro Dribbling & 26+ Skill Moves** | `src/game/dribblingEngine.ts` | 7 dribbling modes (`CLOSE_CONTROL`, `NORMAL_RUN`, `SPRINT_DRIBBLE`, `AGILE_DRIBBLE`, `PROTECTIVE_SHIELD`, `DIRECTIONAL_DRIBBLE`, `FIRST_TOUCH_DRIBBLE`), 26+ skill moves (`ALL_26_PRO_SKILLS`) with `START -> EXECUTION -> RECOVERY` phases, physical velocity impulses without ball teleportation (`executeProSkillMove`), fumble risk under pressure/fatigue, context foot selection (`chooseKickFoot`), unattached spring-pocket dribbling (`solveUnattachedDribbleStep`), first-touch reception evaluation (`evaluateFirstTouchControl`), and physical kick dispersion/power grading (`computeKickQualityFactors`). |
| **Real Team Tactics & Match Integration** | `src/game/tacticsSystem.ts`, `src/game/engine.ts`, `src/components/PauseHub.tsx`, `src/components/MatchHUD.tsx` | Live custom tactical sliders & switches (`defensiveLineHeight`, `teamWidth`, `pressingMode`, `buildUp`, `chanceCreation`, `fullbackJoinAttack`, `cdmDropBetweenCBs`), overlapping fullbacks, CDM *Salida Lavolpiana* drop-back, heavy-touch pressing traps, and calibrated mobile virtual stick input. |

---

## 2. Reused Existing Project Assets & Code

- **3D Character Rig & Stadium**: Preserved `PlayerRig`, `buildPlayerRig`, `buildStadium`, `buildLinesmanRig`, and `buildTifoEntranceRig` in `src/game/models.ts` and `src/game/stadiumEntrances.ts`.
- **Player Catalog & Chemistry**: Preserved the 50,500+ player catalog (`src/data/megaCatalog.ts`), `PLAYER_DATABASE`, team chemistry (`src/utils/chemistry.ts`), and player personalities (`src/game/playerPersonality.ts`).
- **Audio, Commentary, Weather & Commerce**: Preserved `FootballAudio`, `ArabicCommentator`, dynamic weather lighting transitions (`src/game/weatherLighting.ts`), Vodafone Cash (`01229877018`), and Firebase/Firestore integration.

---

## 3. Physics Parameters

- **Ball Radius & Mass**: `BALL_RADIUS = 0.18 m` (invariant collision bound; visual squash/stretch only scales `ballMesh`), `BALL_MASS = 0.43 kg`.
- **Gravity & Drag**: $g = -18.5\,\text{m/s}^2$; weather air drag coefficient `0.011` (`SUNNY`/`NIGHT`), `0.0125` (`RAIN`), `0.0135` (`SNOW`).
- **Turf Bounce Restitution**: `0.61` (`SUNNY`), `0.65` (`NIGHT`), `0.69` (`RAIN`), `0.51` (`SNOW`).
- **Rolling Retention (per 60Hz frame)**: `0.968` (`SUNNY`), `0.976` (`NIGHT`), `0.983` (`RAIN`), `0.952` (`SNOW`).
- **Body Separation**: `minDist = 1.14 m`, mass weighting $55 + 40 \times \text{shieldStrength}$, knockdown `fallTimer = 0.48 s` -> `recoveryTimer = 0.42 s` when collision delta exceeds stability threshold.

---

## 4. Measured Validation Results (`npx vitest run`)

- **Test Suites Passed**: **5 / 5 files** (`37 / 37` tests passed, total duration `1.03s`).
- **New Physics/Dribbling/Animation/Tactics Suite** (`src/__tests__/physicsDribblingAnimation.test.ts`): **14 / 14 tests passed** (`123 ms`), covering:
  1. Acceleration, explosive burst & stopping inertia distance
  2. 360° speed-dependent turn rate & bank clamping
  3. Ball rolling, air drag, gravity, Magnus curve, topspin bounce, swept goal-crossing & visual-only deformation
  4. Passing accuracy & dispersion scaling
  5. Shooting power & dispersion from windup, speed & weak foot
  6. Unattached dribble pocket separation & opposite-side shielding
  7. All 26+ skill moves (`START`/`EXECUTION`/`RECOVERY`), physical impulses & fatigue/pressure fumble checks
  8. Player-to-player & ball-to-player impact impulses
  9. Unified animation state machine & exponential joint blending
  10. Grounded foot-placement Y solver (`solveFootPlacementY`)
  11. Goalkeeper `GK_DIVE_HIGH`, `GK_DIVE_LOW`, `GK_CATCH_LOW`, `GK_PUNCH`, `GK_RUSH_SPREAD` states
  12. Analog stick dead-zone (`0.12`), diagonal cap, & Real Tactics (`fullbackJoinAttack`, `cdmDropBetweenCBs`, heavy-touch press)
  13. **22-Player 60Hz Stress Benchmark (600 frames)**: `total = 101.38 ms`, **`avgFrame = 0.1690 ms/frame`** (well under the `16.6 ms` 60Hz budget).

---

## 5. Honest Architectural Notes & Limitations

- **Procedural Kinematics vs. External Skeletal Clips**: The repository contains no external `.glb`/`.fbx` skeletal animation files or Rapier `.wasm` rigid-body binaries. All 77 animation states and 26+ skill moves are driven by procedural multi-joint kinematics (`Body`, `Torso`, `Head`, `Arm`, `Forearm`, `Leg`, `Shin`) with exponential cross-fade blending and foot-plant grounding on Three.js `PlayerRig`, while physics runs via sub-stepped TypeScript kinematics (`physicsAdapter.ts`).
- **Mobile & Low-End GPU Headroom**: Dynamic `DynamicFpsGovernor` scales pixel ratio and shadow cascades automatically, and scratch pose structs (`_targetPoseScratch`, `_animCtxScratch`) prevent per-frame garbage collection inside the render loop.
