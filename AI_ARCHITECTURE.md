# CARTOON FOOTBALL — Real-Time AI Architecture Specification

## 1. Executive Summary
**CARTOON FOOTBALL** (Pro Pitch 2027) operates an enterprise-grade, deterministic, fixed-timestep (60 Hz) football simulation engine built on top of Three.js and TypeScript. The AI system implements a decoupled, hierarchical decision and perception architecture inspired by modern professional football simulations (eFootball / EA FC Pro Clubs / Football Manager match engines), maintaining strict cartoon aesthetic appeal with authentic biomechanics and tactical depth.

---

## 2. Three-Tier Hierarchical AI Structure

```
+-------------------------------------------------------------------------+
|                         TIER 1: STRATEGIC TEAM AI                       |
|   - Manager Tactics (Possession, Counter, High Press, Long Ball)        |
|   - Adaptive Game State (Scoreline + Match Progress Mentality)          |
|   - Team Compactness, Defensive Line Height, Width Modulation          |
+-------------------------------------------------------------------------+
                                    │
                                    ▼
+-------------------------------------------------------------------------+
|                         TIER 2: SECTORAL UNIT AI                        |
|   - Defensive Unit: Offside Trap, Stepping Up, Covering CB, Double-Press |
|   - Midfield Unit: Rest Defense, Triangle Circulation, Passing Channels  |
|   - Attacking Unit: Half-Space Overloads, Channel Runs, Box Penetration |
+-------------------------------------------------------------------------+
                                    │
                                    ▼
+-------------------------------------------------------------------------+
|                        TIER 3: INDIVIDUAL AGENT AI                      |
|   - 28 Signature Playing Archetypes & Star Brain Profiles               |
|   - Dynamic 360° Perception Sphere & Passing Raycast Radar              |
|   - Role-Specific Decision Engines (Striker, Midfielder, Defender, GK)  |
|   - Sub-Action Execution (5 Passes, 5 Shots, 5 Dribbles, Slide Tackle)  |
+-------------------------------------------------------------------------+
```

### Tier 1: Strategic Team AI
- **Mentality Matrix**:
  - `DEFENSIVE`: Deep defensive block (-6.5m line shift), width narrowed by 20%, safe progression, CDM sits between CBs.
  - `BALANCED`: Standard shape, balanced width (56%), proactive ball-circulation.
  - `ATTACKING`: High line (+7.5m line shift), fullbacks push high, relentless forward runs.
  - `ULTRA_ATTACK`: Triggered dynamically when trailing after 55% match progress; all players push up, constant high press.
  - `PARK_BUS`: Triggered dynamically when leading by 1+ goals after 78% match progress; 10 men behind the ball, zero risk clearances.

### Tier 2: Sectoral Unit AI
- **Defensive Line Synchronizer**:
  - CBs and fullbacks maintain an offside threshold calculated from the second-last defending actor.
  - `shouldTriggerSmartOffsideTrap`: When an opponent attacker hovers near the offside line and the ball is held stationary in midfield, the backline steps up simultaneously by 1.8m.
  - `shouldTriggerSmartDoublePress`: If the ball carrier enters the defensive third or is isolated within 5m of the touchline, the nearest second defender breaks formation to pinch, while the rest of the unit shifts to plug the vacated space.
- **Midfield Triangle Generator**:
  - In `POSSESSION` build-up mode, midfielders maintain 9.5m – 12.2m equilateral passing triangles around the ball carrier, guaranteeing at least two open diagonal passing angles.

### Tier 3: Individual Agent AI
- **Player Brain (`PlayerAIBrain`)**:
  - Built per player based on OVR, 9 attributes (PAC, SHO, PAS, DRI, DEF, PHY, CUR, POS, STA), skills list, and iconic star overrides (e.g. Mohamed Salah inverted cut-and-curl, Erling Haaland box predatory positioning, Kevin De Bruyne vision through-balls, Virgil van Dijk aerial authority).
  - Parameterized biases: `cutInsideBias`, `finesseBias`, `oneTouchBias`, `crossBias`, `dribbleSkillBias`, `tacticalIQ`, `reactionSpeed`, `aerialAggression`, `staminaDiscipline`.

---

## 3. Player Perception System (`PlayerPerceptionSystem`)

Every on-pitch agent executes deterministic spatial sensory evaluation each physics tick:

1. **Spatial Coordinates & Pitch Zones**:
   - Standard 11v11 Pitch: 105m × 68m (scaled 1:1, 1 unit = 1 meter).
   - Standard 5v5 Pitch: 40m × 25m.
   - Zones: Own Penalty Box, Defensive Third, Midfield Third, Attacking Third, Left/Right Half-Spaces, Flanks/Wings, Opponent Box.
2. **Proximity & Velocity Sensing**:
   - Distance to ball ($d_{ball}$), ball 3D velocity vector ($\vec{v}_{ball}$).
   - Distance to nearest teammate ($d_{mate}$) and nearest opponent ($d_{opp}$).
   - Goal mouth vector, goalkeeper lateral offset ($z_{gk}$), and distance from goal line.
3. **Passing Channel Raycasting & Interception Probability**:
   - For every candidate teammate receiver, computes target lead point $\vec{P}_{rec} + \vec{v}_{rec} \cdot t_{flight}$.
   - Traces swept-sphere raycast of radius $0.65\text{m}$ (representing opponent interception reach).
   - If an opponent lies within the cone and can reach the travel line prior to arrival, the lane is flagged as occluded.
4. **Radar HUD Mapping**:
   - Emits real-time minimap vectors showing active teammate forward runs and passing options in Cyan/Lime, giving the user instant visual cues of open lanes.

---

## 4. Role-Specific Decision Engines

### 4.1 Striker & Winger AI (`evaluateStrikerAI`)
- **Finishing Protocol**:
  - Checks distance to goal and shot lane clearance.
  - **Chip / Lob**: If goalkeeper is rushed $>5.4\text{m}$ off the line and distance $<22\text{m}$, attempts chip shot over the keeper.
  - **Finesse Curl**: From the edge of the penalty box ($11\text{m} - 26\text{m}$) or diagonal half-space, strikes with curled instep toward the far post side.
  - **Power Blast**: Inside the box ($<14\text{m}$), unleashes rapid venomous blast to the open corner.
- **Flank Play**:
  - Prolific wingers hug the touchline in build-up, then cut diagonally inward (`DRIBBLE_CUT_IN`) when crossing the final-third threshold.
  - Whipped crosses delivered into the 6-yard box when reaching endline territory.

### 4.2 Midfielder AI (`evaluateMidfielderAI`)
- **Playmaking & Distribution**:
  - Central attacking midfielders (CAM) continuously evaluate forward runners breaking the defensive line; upon detecting a forward burst, unleashes laser through-balls (`PASS_THROUGH`).
  - Central defensive midfielders (CDM) play safe 1-touch recycling passes under pressure, preventing turnovers in the central corridor.
  - Long-range screamer: When unmarked $>18\text{m}$ and $<30\text{m}$ from goal with an unobstructed sightline, fires direct rockets.

### 4.3 Defender AI (`evaluateDefenderAI`)
- **Clearance vs. Build-Up**:
  - In extreme danger ($<16\text{m}$ from own goal under press), executes immediate no-nonsense clearance / lofted long ball into wide zones.
  - Fullbacks overlap when team pushes into the final third, delivering early curling crosses.
  - Center-backs stay composed in early build-up, playing crisp ground passes into midfield anchors.

### 4.4 Goalkeeper Reflex & Sweeper Engine
- **Positioning**:
  - Bisects the angle between the ball and both goal posts, staying $1.8\text{m} - 3.8\text{m}$ off the goal line during open play.
  - Sweeper keeper runs out aggressively to smother loose through-balls outside the box.
- **Save Mechanics**:
  - Computes ball trajectory intercept point at the goal plane.
  - Selects save animation: High diving punch, bottom-corner fingertip parry, reflex leg kick save, or close-range 1v1 smother.

---

## 5. Decision Trees: The 5 Passing & 5 Shooting Types

### 5.1 Passing Arsenal
| Pass Type | Input / AI Trigger | Physics Profile | Tactical Purpose |
|---|---|---|---|
| **Short Ground Pass** | Short tap, safe lane | Ground friction $0.985$, vel $12 - 18\text{ m/s}$ | Retain possession, build rhythm |
| **Through Ball** | Forward runner vector clear | Ground skim, lead target $+4\text{m}$ | Break opponent defensive line |
| **Whipped Flank Cross** | Wide final third, box occupied | Parabolic arc, peak $3.8\text{m}$, heavy inward curl | Aerial box duel for header |
| **Long Lofted Switch** | Overloaded flank, opposite wing free | High trajectory, peak $6.5\text{m}$, range $35 - 55\text{m}$ | Switch point of attack |
| **1-2 Quick Wall Pass** | Pressured with adjacent mate | Rapid ground release, immediate sprint forward | Evade tight pressing traps |

### 5.2 Shooting Arsenal
| Shot Type | Input / AI Trigger | Physics Profile | Tactical Purpose |
|---|---|---|---|
| **Power Blast** | High charge, direct lane | Low trajectory, vel up to $34\text{ m/s}$, dip | Beat GK with sheer speed |
| **Finesse Curler** | Lateral aim, curved foot | Magnus force $F_M = S \cdot (\vec{\omega} \times \vec{v})$, spin $24\text{ rad/s}$ | Bend ball around GK into side netting |
| **Chip / Lob** | Rushed GK off line | High launch angle ($38^\circ$), low power, backspin | Loft ball delicately over charging GK |
| **Low Drive** | Low power tap near post | Ground skimmer, bounces under keeper | Clinical 1v1 bottom corner finish |
| **First-Time Volley** | Aerial incoming cross | Immediate impulse, preserves incoming momentum | Direct goal attempt without taking a touch |

---

## 6. Performance Budget & 60Hz Fixed-Step Update
- **Update Frequency**: Fixed `dt = 1/60s` ($16.67\text{ ms}$).
- **Measured Frame Time**: $0.15\text{ ms} - 0.24\text{ ms}$ for complete 22-player simulation, physics integration, ball Magnus curl, and spatial radar updates.
- **Zero Allocations in Hot Loop**: Pre-allocated `THREE.Vector3`, `THREE.Matrix4`, and typed arrays prevent browser garbage collection spikes, ensuring butter-smooth 60 FPS across desktop and mobile browsers.
