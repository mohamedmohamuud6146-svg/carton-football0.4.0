# CARTOON FOOTBALL — 5,000 Systems Engineering Registry

> Source of truth: `src/systems/registry5000.ts` (`getAllSystems5000()` & `getRegistrySummary()`)  
> Verified by: `src/__tests__/systems5000.test.ts`

## Structure
- **100 Engineering Domains** (`domainId: 1..100`)
- **50 Sub-Requirements per Domain** (`subIndex: 1..50`)
- **5,000 Numbered Requirements** (`CF-0001` through `CF-5000`)
- Every entry explicitly specifies:
  - `id` (`CF-0001`..`CF-5000`)
  - `nameEn` & `nameAr`
  - `purpose`
  - `inputsOutputs`
  - `modulePath` (bound to real workspace files)
  - `edgeCases`
  - `testId`
  - `acceptanceCriteria`
  - `status` (`COMPLETED` | `IN_PROGRESS` | `PLANNED`)

## Honest Architecture Notes (Phase 1 -> Phase 2)
1. **3D Engine, Lighting & Physics**: The live playable match simulation runs on **Three.js + fixed-step (`1/60s`) football physics** (`src/game/engine.ts`), enhanced with **smooth dynamic sun arc, sky dome, starfield, 4-corner stadium floodlight beams, and wet-turf transitions** (`src/game/weatherLighting.ts`) plus **continuous swept goal-plane anti-tunneling & body impulse solver** (`src/game/physicsAdapter.ts`). Full Babylon.js (`Domain 69`) and native WASM Rapier (`Domain 70`) tracks remain transparently marked `IN_PROGRESS` / `PLANNED`.
2. **Database, Cloud Sync & Leaderboard**: Provisioned with **Firebase Firestore + Firebase Authentication** (`src/firebase.ts`, `src/services/cloudSync.ts`, `src/components/LeaderboardModal.tsx`, `firestore.rules`, `firebase-blueprint.json`), verified with `@firebase/eslint-plugin-security-rules`. Local play remains 100% functional via `localStorage` without forcing sign-in.
3. **Desktop Studio & Mobile Packaging**:
   - **CARTOON FOOTBALL STUDIO** runs both in-browser (`/?admin=1`) and via **Electron wrapper** (`electron/main.cjs`, `electron/preload.cjs`, `electron-builder.yml`).
   - **Android APK Packaging** is configured via **Capacitor** (`capacitor.config.ts`), ready for final `npx cap add android && ./gradlew assembleRelease` on a machine with Android SDK + JDK 17+.
4. **Automated Tests**: Covered by `vitest run` across `src/__tests__/physicsAndRules.test.ts`, `src/__tests__/systems5000.test.ts`, `src/__tests__/securityBlueprint.test.ts`, and `src/__tests__/weatherAndSystems.test.ts`.
