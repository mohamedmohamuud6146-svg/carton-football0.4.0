# CARTOON FOOTBALL — Elite Gameplay, Player AI & Animation Upgrade

Upgrading the existing CARTOON FOOTBALL engine into a true tactical football simulation while preserving all working modes, stadiums, visuals, and physics fixes. This plan integrates 14 coordinated gameplay, AI, animation, and audio systems alongside your confirmed touch-control mapping, floating player names, and layout customization editor.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> The following choices were confirmed during clarification and govern the entire implementation:
> - **Shoot Button Swipe Directions**: **Up** = Lob / Chip Shot, **Left** = Power Shot, **Right** = Fake Shot, **Down** = Finesse (Arto / Curl).
> - **Floating Player Name Labels**: Displayed above the **active controlled player, the current ball carrier, and nearby teammates/opponents** (keeping the pitch clean and readable).
> - **Joystick & Buttons Customization Editor**: Full **drag-to-reposition**, **scale resize slider**, **opacity slider**, and **Reset to Default** persisted locally across sessions.
> - **Match Commentary Delivery**: **Web Speech API** voice synthesis paired with enhanced, non-repetitive **procedural Arabic event text** and cooldown/priority scheduling.

> [!NOTE]
> All upgrades extend the existing simulation modules and preserve current menus, stadiums, 3D cartoon art style, and previously verified shooting/free-kick/chip fixes. No database migrations or external API keys are required; custom touch-control layouts persist in browser storage.

---

## 1. Overview & Core Concept

- **What It Delivers**: A cohesive simulation overhaul where every player thinks independently by position and archetype, only assigned defenders press the ball while teammates protect space, dribbling uses real alternating foot impulses, running/collisions/headers follow believable biomechanics, and mobile/desktop controls become cleanly customizable.
- **Who It Serves**: Players seeking authentic PES/FIFA-inspired tactical football feel inside a vibrant 3D cartoon stadium experience on both desktop and touch devices.
- **Primary Value**: Eliminates arcadey "swarm the ball" defending, glued-ball dribbling, and rigid motion, while making shooting modifiers (Lob, Power, Fake, Finesse) effortless with one thumb and giving players clear on-pitch identity via smart name labels.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **In-Match Play & Touch Controls**:
   - The player moves with the analog joystick (dead-zone calibrated, diagonal-normalized) and triggers actions via the right-hand cluster.
   - Pressing and dragging the **Shoot** button displays a crisp directional feedback halo indicating the active modifier: **↑ Lob (Sky Cyan)**, **← Power (Purple/Crimson)**, **→ Fake Shot (Amber)**, **↓ Finesse / Arto (Emerald)**.
   - Releasing executes the corresponding real physics kick (or immediate Fake Shot cancel feint when swiped right).
2. **Floating Pitch Name Labels**:
   - Projected cleanly from 3D world positions above the active player (subtle sky indicator), the ball carrier (crisp accent marker), and nearby active participants within a tactical radius so the center pitch stays uncluttered.
   - Uses compact high-contrast frosted backing with shirt number and Arabic/English short name, scaling gently with distance and clamped inside safe screen margins.
3. **Joystick & Buttons Layout Editor**:
   - Accessible from the Pause menu and HUD settings button without leaving the match flow.
   - Enters an interactive overlay where every control widget (Movement Joystick, Pass, Through/Cross, Shoot, Sprint/Press, Tactical Quick-Switch) shows a dashed drag ring with `44px+` touch targets.
   - Selecting any widget exposes compact bottom sliders for **Scale (70%–140%)** and **Opacity (35%–100%)**, plus **Save**, **Cancel**, and **Reset to Default** buttons.
4. **Contextual Match Commentary**:
   - Broadcast subtitle banner and Arabic Web Speech voice react smoothly to kickoff, dangerous attacks, through balls, dribbles, 1v1s, shots, saves, headers, goals, missed chances, fouls, yellow/red cards, tactical shifts, substitutions, and the final whistle without repeating recent phrases.

### Visual Identity & Theme

- **Aesthetic Direction**: Energetic 3D cartoon sports broadcast HUD — high-legibility dark translucent glass overlays over vivid sunlit/floodlit green turf, preserving the established visual identity.
- **Color Palette & Tokens**:
  - Neutral canvas & backing: Deep stadium navy/obsidian scrims (`rgba(7, 17, 59, 0.72)`) ensuring WCAG AA `4.5:1` contrast over grass and night stadiums.
  - Structural surfaces: Subtle hairline borders (`border-white/15`) with single-level frosted elevation (`backdrop-blur-md`).
  - Functional action accents (10% budget, always paired with text labels — never hue-only): Sky cyan (`Lob`), Electric violet/rose (`Power`), Amber (`Fake`), Emerald (`Finesse`).
- **Typography & Hierarchy**:
  - Clean athletic geometric sans paired with the existing Arabic display typography, `tabular-nums` for match clock, scores, and slider percentages.
  - Compact single-line controls (`whitespace-nowrap shrink-0`) and unboxed inline metadata separators (`·`, `/`) to prevent HUD clutter.
- **Motion & Interaction Latency**:
  - Compositor-only transitions (`transform`, `opacity`) settling under `180ms` for swipe indicators, editor selection rings, and commentary banner reveals.
  - Respects reduced-motion preferences and keeps mobile sticky top/bottom bars compact to preserve maximum pitch visibility.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Coordinated Role Assignment Over Naive Distance Chasing**
  - *Chosen Approach*: Re-evaluate defensive assignments every frame tick / on possession loss using a dedicated role allocator (`PRIMARY_PRESSER`, `SECONDARY_SUPPORT`, `PASSING_LANE_BLOCKER`, `CENTRAL_COVER`, `WIDE_COVER`, `DEEP_DEFENSIVE_COVER`, `RECOVERY_RUNNER`).
  - *Why*: Guarantees at most one primary presser and one covering supporter approach the ball carrier while CBs guard central lanes, FBs hold width, and CDMs screen the box.
  - *Alternative Passed Over*: Simple radius-based chasing, which always collapses into a mob around the ball.
- **Decision 2: Exact Screen-Projected DOM Layer for Player Names**
  - *Chosen Approach*: Project 3D head positions to normalized screen coordinates for eligible players (active + ball carrier + nearby) and render lightweight semantic HTML labels above the canvas.
  - *Why*: Razor-sharp Arabic/Latin shaping and zero extra WebGL canvas texture uploads per player every frame, protecting 60 FPS on mobile.
  - *Alternative Passed Over*: Updating 22 Three.js canvas sprite textures dynamically, which blurs Arabic text and wastes GPU memory.
- **Decision 3: Shoot Swipe Gesture Precedence & Fake Shot Handling**
  - *Chosen Approach*: Swipe **Right** triggers Fake Shot cancellation immediately on threshold or release without launching a ball; **Up** locks Lob/Chip physics; **Left** primes Power/Stunning strike; **Down** primes Finesse/Arto curl.
  - *Why*: Matches your exact muscle-memory layout and keeps all four shooting skills accessible on a single thumb button without crowding the corner of the screen.
- **Decision 4: Local Storage Persistence for Control Layouts**
  - *Chosen Approach*: Store per-widget normalized viewport offsets, scale, and opacity in browser `localStorage` with strict bounds clamping for desktop/tablet/mobile resize safety.
  - *Why*: Zero latency on match entry, works offline, and never loses custom ergonomic placement when switching orientations.
- **Decision 5: Web Speech API + Priority Cooldown Queue for Commentary**
  - *Chosen Approach*: Enhance the existing browser-native Arabic commentator with match-context tracking (score differential, clock minute, attack danger, player identity, recent phrase history) and non-blocking speech fallback to the broadcast text banner.
  - *Why*: Works instantly with zero fabricated audio files or server latency, while respecting cooldowns so lines feel natural instead of frantic.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```text
┌────────────────────────────────────────────────────────────────────────┐
│                      60Hz Football Simulation Core                     │
├────────────────────┬─────────────────────────┬─────────────────────────┤
│  Individual AI &   │   Physics, Ball &       │  Procedural Animation   │
│  Defensive Roles   │   Biomechanics          │  & Sync Engine          │
│                    │                         │                         │
│ • Perception       │ • 16-State Locomotion   │ • Running / Accel /     │
│ • Decision & Roles │ • Collision & Balance   │   Decel / Recovery      │
│ • Position Brains  │ • Foot-Impulse Dribble  │ • Contact / Stumble /   │
│   (ST/W/AM/CM/     │ • 45/90/180/360 Turns   │   Fall / Recovery       │
│    CDM/FB/CB/GK)   │ • Aerial Duel & Header  │ • 11-Phase Header Seq   │
│ • 7 Defensive      │ • Passing / Cross / Lob │ • Free-Kick Run-Ups     │
│   Assignments      │ • Free-Kick & Spin      │ • Foot/Body IK & Frame  │
│ • 8 Elite          │   Ballistics            │   Contact Sync          │
│   Archetypes       │                         │                         │
└─────────┬──────────┴────────────┬────────────┴────────────┬────────────┘
          │                       │                         │
          ▼                       ▼                         ▼
┌────────────────────────────────────────────────────────────────────────┐
│               Match Snapshot & Contextual Event Bus                    │
│  • Projected Player Name Labels (Active + Carrier + Nearby)            │
│  • Enhanced Arabic Commentary Engine (Priority + Cooldown + History)   │
└─────────────────────────────┬──────────────────────────────────────────┘
                              │
          ┌───────────────────┴───────────────────┐
          ▼                                       ▼
┌──────────────────────────────┐  ┌──────────────────────────────────────┐
│      Live Match HUD Layer    │  │   Controls Layout Customizer         │
│ • Floating Player Name Tags  │  │ • Drag Joystick & Action Buttons     │
│ • Shoot Directional Swipe    │  │ • Scale (70–140%) & Opacity Sliders  │
│   (↑Lob ←Power →Fake ↓Curl)  │  │ • Local Persistence + Reset Default  │
└──────────────────────────────┘  └──────────────────────────────────────┘
```

### Data Model & State

- **Defensive Assignment State**: Per-player live role enum (`PRIMARY_PRESSER`, `SECONDARY_SUPPORT`, `PASSING_LANE_BLOCKER`, `CENTRAL_COVER`, `WIDE_COVER`, `DEEP_DEFENSIVE_COVER`, `RECOVERY_RUNNER`), target mark ID, pressing stamina drain rate, and assignment timer to prevent thrashing.
- **Individual AI Brain State**: Perception snapshot (ball, teammates, opponents, lanes, spaces, danger, clock, score, stamina), tactical instruction profile, archetype tags (Explosive Winger, Technical Dribbler, Fast Striker, Agile Playmaker, Strong Forward, Creative Attacker, Ball-Carrying Midfielder, Defensive Specialist), and independent decision timer.
- **Locomotion & Contact State**: Expanded 16 running states, foot-contact phase for alternating dribble touches, turn accumulator (45°/90°/180°/360°), collision impulse result (light contact, shoulder challenge, stumble, fall direction, recovery timer), and aerial header sequence phase.
- **Projected Label Payload**: Lightweight array emitted per HUD snapshot containing `id`, `name`, `shirtNumber`, `team`, `screenX`, `screenY`, `isActive`, `isCarrier`, and `distanceScale` strictly for the active player, ball carrier, and nearby players.
- **Control Layout Schema**: Map of control IDs (`joystick`, `shoot`, `pass`, `through`, `sprint`, `skill`, `switch`) storing normalized `(x, y)` anchor percentages, `scale`, and `opacity`, validated and clamped on load and viewport resize.
- **Commentary Context State**: Match scoreline, minute, possession streak, attack danger, last player involved, recent phrase ring-buffer (anti-repetition), per-event cooldown map, and priority queue.

### Interactive Component & State Mapping

- **Shoot Button Gesture Controller**:
  - `pointerdown` captures pointer, begins shot wind-up (or acrobatic strike when primed).
  - `pointermove` classifies dominant swipe vector (`dy < -18` → Up Lob, `dx < -18` → Left Power, `dx > 18` → Right Fake Shot, `dy > 18` → Down Finesse), updating both live engine modifiers and the visible directional indicator halo.
  - `pointerup` commits the shot (or cancels into `FAKE_SHOT` animation + defender stagger when swiped right), clearing all modifiers safely on release or cancel.
- **Controls Layout Editor**:
  - Toggling **Customize Controls** pauses live match input processing and activates drag handles on every touch widget.
  - Dragging clamps normalized coordinates safely within screen edges; sliders adjust scale and opacity live; **Save** writes to `localStorage`; **Reset** restores ergonomic factory defaults.
- **Floating Name Labels Layer**:
  - Consumes projected coordinates directly from the snapshot with GPU-composited `translate3d(...)` positioning and `pointer-events-none` so labels never intercept clicks or touch swipes.

### Execution Phases & Verification Strategy

1. **Phase 1 — Coordinated Defensive AI**: Eliminate swarm chasing via the 7-role defensive assignment allocator, pressing triggers, compactness, marking, and instant transition reorganization.
2. **Phase 2 — Running, Turning & Physical Collisions**: Upgrade all 16 velocity-responsive running states, attribute-driven rhythm/fatigue, shoulder-to-shoulder contact, stumble/fall/recovery physics, and natural ball reactions on nearby collisions.
3. **Phase 3 — Real Foot-to-Ball Dribbling & Double Touch**: Implement variable-distance alternating left/right/inside/outside/instep touches, inertial 45°/90°/180°/360° turns, and clean left-to-right / right-to-left Double Touch moves.
4. **Phase 4 — Passing, Crossing & First-Touch Realism**: Upgrade all 15 pass/cross variants with analog targeting, intelligent lane/space selection, receiver body anticipation, and attribute-scaled first-touch quality.
5. **Phase 5 — Aerial Jumping & Header Sequence**: Implement standing/running/vertical/forward/diving headers, 11-phase jump-to-landing animation, forehead collision impulse, and attacker-vs-defender aerial duels.
6. **Phase 6 — Free Kicks & Shooting Animations**: Expand free-kick styles (direct, indirect, curled, power, knuckleball, low, high), wall movement/jumping, preferred-foot run-ups, and synchronized shot follow-through.
7. **Phase 7 — Individual Player Brains & Elite Archetypes**: Connect all 9 AI modules across all 8 positions (ST, W, AM, CM, CDM, FB, CB, GK) and 8 elite archetypes.
8. **Phase 8 — Controls Customization, Swipe Mapping, Names & Commentary**: Implement **↑ Lob / ← Power / → Fake / ↓ Finesse** on the Shoot button, the drag/scale/opacity controls editor, floating player name labels (active + carrier + nearby), and enhanced contextual Arabic Web Speech commentary.
9. **Phase 9 — Automated Scenarios & Reports**: Implement and verify Tests A–L in Vitest, compile/lint cleanly, run live browser checks on the HUD/editor/labels, and generate the 5 technical reports: `ELITE_GAMEPLAY_REPORT.md`, `PLAYER_AI_REPORT.md`, `ANIMATION_QUALITY_REPORT.md`, `DEFENSIVE_AI_REPORT.md`, and `BALL_CONTROL_REPORT.md`.
