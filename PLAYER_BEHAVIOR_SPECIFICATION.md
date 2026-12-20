# CARTOON FOOTBALL — Player Behavior, Biomechanics & Animation Specification

## 1. Biomechanics, Scale & Physical Proportions

**CARTOON FOOTBALL** establishes a deliberate physical scale where 1 unit in Three.js equals exactly 1 meter in real-world physics:

```
+-------------------------------------------------------------------------+
|                  PLAYER RIG PROPORTIONS (1.75m – 1.90m)                 |
|                                                                         |
|   Head & Hair (0.24m)  ──────► [ Head with sculpted eyes & stylized hair]
|   Neck & Traps (0.08m) ──────► [ Articulated neck link ]                |
|   Torso & Jersey (0.64m) ────► [ Athletic V-taper chest & waist with    |
|                                  procedural kit decals & squad number ]  |
|   Hips & Pelvis (0.16m) ─────► [ Root motion anchor ]                   |
|   Thighs & Shorts (0.44m) ───► [ Dynamic cloth-modeled team shorts ]    |
|   Shins & Socks (0.42m) ─────► [ Padded shin guards & striped socks ]   |
|   Boots & Cleats (0.10m) ────► [ Two-tone speed cleats with studs ]     |
+-------------------------------------------------------------------------+
```

### 1.1 Proportions & Styling
- **Proportion Ratio**: Athletic heroic cartoon ratio ($1:6.8$ head-to-body), avoiding comical bobblehead distortion while preserving expressive facial features and stylized silhouettes recognizable from elevated broadcast cameras.
- **Physical Variations**:
  - Height distribution: $1.75\text{m}$ (wingers like Salah, Messi) to $1.94\text{m}$ (strikers like Haaland, defenders like Van Dijk).
  - Muscle mass / build: Slim (speed demons), Athletic (box-to-box dynamos), Heavy / Muscular (target men and center-backs).
  - Skin tones: 6 realistic procedural melanin swatches.
  - Hair & Facial Sculpting: Short fade, textured buzzcut, sweeping dreadlocks, slicked undercut, afros, and styled beards.

---

## 2. The 77-State Animation Engine

The player rig incorporates a state machine featuring 77 distinct procedural animation states driven by bone rotations and root motion interpolation:

### 2.1 Locomotion & Body Orientation (States 01 – 15)
1. `IDLE_ALERT`: Balanced athletic stance, weight bouncing on toes.
2. `WALK_FORWARD`: Natural strolling gate for off-ball repositioning.
3. `JOG_CONTROLLED`: Steady jog preserving stamina ($3.5 - 5.5\text{ m/s}$).
4. `SPRINT_EXPLOSIVE`: Forward torso lean ($18^\circ$), high knee drive ($7.5 - 10.2\text{ m/s}$).
5. `DECELERATE_PLANT`: Cleats digging into turf, backward torso tilt.
6. `JOCKEY_STAND`: Low defensive stance, hips aligned with ball carrier.
7. `JOCKEY_MOVE_LEFT`: Sidestepping left while keeping eyes locked on ball.
8. `JOCKEY_MOVE_RIGHT`: Sidestepping right while maintaining defensive posture.
9. `TURN_180_SHARP`: Plant outside foot, sharp pivot with zero momentum loss.
10. `CURVED_RUN`: Inward banking torso lean matching centrifugal acceleration $a_c = v^2 / r$.
11. `SHIELD_BALL`: Back turned to defender, arms extended to protect sphere.
12. `BACKPEDAL`: Controlled backward jog maintaining defensive line sightline.
13. `STUMBLE_RECOVER`: Momentary balance recovery following physical shoulder contact.
14. `EXHAUSTED_LOPE`: Hands on hips or hunched posture when stamina $<15\%$.
15. `SPRINT_BURST`: Initial 3-step explosive acceleration impulse.

### 2.2 First Touch & Ball Trapping (States 16 – 25)
16. `TRAP_CUSHION_GROUND`: Soft instep retreat absorbing ball kinetic energy.
17. `TRAP_DIRECTIONAL_PUSH`: First touch pushed into stride toward open space.
18. `TRAP_CHEST_CUSHION`: Arched spine, chest softens high ball down to feet.
19. `TRAP_THIGH_KILL`: Controlled thigh deflection for bouncing balls.
20. `TRAP_FLUID_SPIN`: Catching ball on turn in single unified motion.
21. `TRAP_STEP_OVER_DUMMY`: Letting ball pass between legs for arriving teammate.
22. `TRAP_OUTSIDE_FOOT`: Flicking ball away from approaching defender.
23. `TRAP_HEADER_DOWN`: Direct downward nod into feet.
24. `TRAP_AERIAL_HIGH_BOOT`: Extended leg trap for descending long switches.
25. `TRAP_DEAD_STOP`: Cleat sole pins ball completely motionless.

### 2.3 Signature Dribbling & Skill Moves (States 26 – 38)
26. `DRIBBLE_SPEED`: Rapid cadence, micro-taps with outside of dominant boot.
27. `DRIBBLE_CLOSE`: Subtle touches alternating inside/outside foot in tight box spaces.
28. `STEP_OVER_RIGHT`: Scissor fake around front of ball with right leg.
29. `STEP_OVER_LEFT`: Scissor fake around front of ball with left leg.
30. `DOUBLE_TOUCH`: Rapid instep tap from right foot to left foot, bursting past defender.
31. `MARSEILLE_ROULETTE`: $360^\circ$ spin pulling ball with sole of first foot then second.
32. `NUTMEG_PUSH`: Snapping ball cleanly through defender's parted legs.
33. `LA_CROQUETA`: Side-to-side sweeping glide shifting weight laterally.
34. `ELASTICO_FLIP_FLAP`: Outside flick followed instantly by sharp inside hook.
35. `RAINBOW_FLICK`: Trapping ball between heels and heaving overhead arc.
36. `BODY_FEINT`: Sudden upper-torso drop without touching ball.
37. `BALL_ROLL`: Dragging ball sideways under cleat sole.
38. `CHOP_INSIDE`: Sharp jump-cut behind standing leg to change attack angle.

### 2.4 Passing Execution (States 39 – 49)
39. `PASS_GROUND_INSTEP`: Pure side-foot sweep targeting teammate feet.
40. `PASS_THROUGH_DRIVE`: Low trajectory through-ball with forward top-spin.
41. `PASS_CHIP_LOFTED`: Wedging cleat under ball to create backward spin.
42. `PASS_WHIPPED_CROSS`: Sweeping leg arc wrapping around ball for curved flank delivery.
43. `PASS_DRIVEN_CROSS`: Low, blistering cross along 6-yard box floor.
44. `PASS_TRIVELA`: Outside of preferred foot slice curving away from defender.
45. `PASS_RABONA`: Kicking leg wraps behind standing leg.
46. `PASS_FLAIR_BACKHEEL`: Blind flick behind using heel cup.
47. `PASS_NO_LOOK`: Head turned away from passing vector during strike.
48. `PASS_CHEST_LAYOFF`: Angled chest pass dropping ball for trailing shooter.
49. `PASS_ONE_TOUCH_WALL`: Immediate return pass off incoming momentum.

### 2.5 Shooting & Aerial Finishing (States 50 – 62)
50. `SHOOT_POWER_LACE`: Ankle locked, full follow-through striking dead center of ball.
51. `SHOOT_FINESSE_CURL`: Open hips, side-foot curler generating high Magnus spin.
52. `SHOOT_CHIP_LOB`: Scoop strike launching ball over committed goalkeeper.
53. `SHOOT_LOW_DRIVE`: Keeping knee over ball, drives ball skimming grass into bottom corner.
54. `SHOOT_DIPPING_KNUCKLE`: Striking valve with minimal rotation, creating erratic air draft dip.
55. `SHOOT_HALF_VOLLEY`: Striking ball micro-seconds after pitch rebound.
56. `SHOOT_FULL_VOLLEY`: Horizontal sideways hip whip striking ball mid-air.
57. `SHOOT_BICYCLE_KICK`: Inverted overhead scissor strike.
58. `SHOOT_SCORPION_KICK`: Forward dive, kicking heels overhead backward.
59. `HEADER_POWER_BULLET`: Powerful neck snap driving downward toward goal line.
60. `HEADER_GLANCING`: Deflection flicking ball across far post.
61. `HEADER_DIVING`: Horizontal airborne launch meeting low cross.
62. `SHOOT_FIRST_TIME_POACH`: Rapid instinctual toe poke under pressure.

### 2.6 Tackling, Defending & Duels (States 63 – 70)
63. `TACKLE_STAND_POKE`: Extending lead leg to cleanly dislodge ball.
64. `TACKLE_SLIDE_CLEAN`: Controlled lateral ground slide hooking ball away with trailing leg.
65. `TACKLE_SLIDE_BLOCK`: Full body sprawl blocking incoming shot trajectory.
66. `INTERCEPTION_LUNGE`: Full leg split intercepting through-ball pass.
67. `SHOULDER_BARGE`: Lateral contact using deltoid muscle against carrier to disrupt balance.
68. `CLEARANCE_AERIAL`: High no-nonsense defensive clearance kick into stands.
69. `BLOCK_TURNING`: Back turned to protect against ferocious long-range shots.
70. `WALL_JUMP`: Coordinated aerial leap during defensive direct free kick.

### 2.7 Celebrations & Post-Whistle Emotes (States 71 – 77)
71. `CELEB_KNEE_SLIDE`: Gliding along wet grass on knees with arms pumped.
72. `CELEB_AIRPLANE_RUN`: Sprinting toward corner flag with arms outstretched.
73. `CELEB_GROUP_HUG`: Teammates swarming goalscorer in celebration pile.
74. `CELEB_BACKFLIP`: Acrobatic gymnastic flip landing on feet.
75. `FRUSTRATION_HEAD_IN_HANDS`: Missing golden opportunity, clutching face.
76. `PROTEST_REFEREE`: Waving arms pleading for foul or penalty.
77. `CHAMPIONS_TROPHY_LIFT`: Hoisting championship cup aloft with golden confetti spray.

---

## 3. Foot Grounding & Anti-Skate Kinematics
- **Procedural Stride Matching**:
  - The playback speed of locomotion cycles strictly scales with linear velocity $v$:
    $$\text{PlaybackRate} = \frac{v}{\text{StrideLength} \times \text{BaseFrequency}}$$
  - Prevents visible foot sliding or unnatural skating across the grass.
- **Turf Contact Anchoring**:
  - Plant foot position locks to world coordinates while in stance phase until toe-off threshold is reached.

---

## 4. Ball Physics Model

```
               [Ball Flight & Interaction Physics]
                               │
       ┌───────────────────────┴───────────────────────┐
       ▼                                               ▼
[Aerodynamic Flight]                           [Pitch Collision]
  • Drag: Fd = 0.5 * ρ * v² * Cd * A             • Ground Restitution: e = 0.72
  • Magnus Curl: FM = S * (ω × v)                • Kinetic Turf Friction: μ = 0.84
  • Gravity: g = -9.81 m/s²                      • Rolling Resistance: 0.985 / frame
```

1. **Physical Constants**:
   - Radius: $r = 0.11\text{m}$ (Standard Size 5 match ball, diameter $0.22\text{m}$).
   - Mass: $m = 0.43\text{kg}$.
   - Air Density: $\rho = 1.225\text{ kg/m}^3$.
   - Drag Coefficient: $C_d = 0.25$ (turbulent flow across stitched pentagonal panels).
2. **Magnus Effect Vector Formulation**:
   - When spin angular velocity $\vec{\omega}$ is non-zero, the ball experiences lateral lift force:
     $$\vec{F}_M = S_0 \cdot (\vec{\omega} \times \vec{v})$$
   - Where $S_0 = 0.00042$, producing authentic dramatic dipping knuckleballs and curling free kicks that bend around defensive walls into the top corner.
3. **Goal Net Deformation & Post Clang**:
   - Dynamic spring-damper net grid: Upon ball impact, net vertices deform inward up to $0.85\text{m}$, dissipating ball velocity and creating realistic net ripple.
   - Posts ($r = 0.06\text{m}$ aluminum): Elastic collision with $e = 0.82$, triggering realistic physical rebounds and metallic clang audio synthesizers.
