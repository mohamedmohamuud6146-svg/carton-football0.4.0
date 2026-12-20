# CARTOON FOOTBALL — Tactical Systems & Formation Engine Specification

## 1. Overview
The **CARTOON FOOTBALL** Tactical Engine governs team geometry, phase transitions (In Possession, Out of Possession, Counter-Attack, Defensive Recovery), pressing triggers, and individual player role instructions. The engine supports both official **11v11** pitch dimensions ($105\text{m} \times 68\text{m}$) and street **5v5** pitches ($40\text{m} \times 25\text{m}$).

---

## 2. Formation Matrix

### 2.1 Standard 11v11 Formations
| Formation | Defensive Line | Midfield Balance | Attacking Width | Primary Strength |
|---|---|---|---|---|
| **4-3-3 (Attack)** | 4 (LB, CB, CB, RB) | 3 (CDM, CM, CAM) | 3 (LW, ST, RW) | High wing pressing, lethal counter-attacks, wide overloads |
| **4-4-2 (Classic)** | 4 Flat | 4 Flat (LM, CM, CM, RM) | 2 (ST, ST) | Defensive rigidity, box crossing, two-striker combinations |
| **4-2-3-1 (Control)** | 4 Flat | 2 CDM, 3 AM (LAM, CAM, RAM) | 1 (ST) | Rest-defense stability, dominant central playmaking |
| **3-5-2 (Wing-Back)** | 3 Central (LCB, CB, RCB) | 5 (LWB, CM, CDM, CM, RWB) | 2 (ST, ST) | Overlapping wingbacks, midfield dominance, aerial box presence |
| **5-3-2 (Fortress)** | 5 (LWB, 3 CBs, RWB) | 3 Central Midfield | 2 Strikers | Impenetrable low block, rapid vertical counter-attacks |
| **4-1-4-1 (Possession)**| 4 Flat | 1 Deep Pivot + 4 Midfielders | 1 Lone Striker | Maximum passing triangles, tiki-taka ball retention |
| **3-4-3 (Hyper-Attack)** | 3 Central CBs | 4 Midfielders (2 Wingers, 2 CMs) | 3 Forwards | Extreme offensive pressure, high turnovers in final third |
| **4-5-1 (Park-The-Bus)** | 4 Deep | 5 Compact Across Midfield | 1 Isolated Target Man | Choking opponent playmakers, closing central lanes |

### 2.2 Dynamic 5v5 Street Formations
| Formation | Layout | Defensive Role | Attacking Role | Tactical Dynamic |
|---|---|---|---|---|
| **1-2-1 (Diamond)** | GK + 1 CB + 2 WMF + 1 Pivot | 1 Sweeper CB holds base | Wingers provide width; Pivot holds ball | Balanced transition football |
| **2-2 (Square)** | GK + 2 Def + 2 Fwd | 2 Players always stay back | 2 Forwards combine in tight spaces | High defensive safety against counters |
| **2-1-1 (Pyramid)** | GK + 2 Def + 1 Mid + 1 ST | Deep 2-man wall | Lone midfielder acts as distributor | Safe game management, counter-attacks |
| **1-1-2 (All-Out)** | GK + 1 Def + 1 Mid + 2 ST | Single anchor at back | Relentless 2v1 overloads on opponent GK | High-risk comeback formation |

---

## 3. Tactical Build-Up & Transition Models

### 3.1 Build-Up Styles (`TacticalBuildUp`)
1. **POSSESSION (Tiki-Taka)**:
   - Pass tempo boost: $+6\%$.
   - Teammate support radius: $9.5\text{m}$ (compact triangle formation).
   - Fullbacks push wide into the half-spaces; center-backs split to touchline width to open passing channels from goalkeeper.
   - Low long-ball probability ($<5\%$).
2. **BALANCED**:
   - Pass tempo: Standard $1.0\times$.
   - Support spacing: $12.2\text{m}$.
   - Adapts dynamically to opponent defensive posture: plays through midfield if open, switches to wing if central corridor is blocked.
3. **LONG_DIRECT (Direct Counter)**:
   - Pass tempo boost: $+12\%$.
   - Support spacing: $15.5\text{m}$.
   - Strikers immediately make explosive forward sprints behind opponent backline upon ball recovery; defenders execute direct lofted passes over the top.

---

## 4. Pressing Styles & Defensive Rest-Structure

### 4.1 Pressing Modes (`TacticalPressingMode`)
- **DROP_BACK**:
  - Engagement radius: $10\text{m}$.
  - Defensive line: Deep ($25\text{m} - 35\text{m}$ from own goal).
  - Forwards drop into middle third; zero space conceded behind defense.
- **BALANCED**:
  - Engagement radius: $15\text{m}$.
  - Defensive line: Mid-block ($45\text{m} - 52\text{m}$ from goal).
  - Defends zonal channels; challenges contested loose balls.
- **PRESS_HEAVY_TOUCH**:
  - Engagement radius: $20\text{m}$.
  - AI monitors opponent ball control: When ball carrier takes a heavy touch ($|\vec{v}_{ball}| > 6\text{m/s}$ without a pass) or turns backward, 2 nearest players trigger an explosive pounce.
- **CONSTANT_PRESS (Gegenpressing)**:
  - Engagement radius: $26\text{m}$.
  - Defensive line: High line ($65\text{m} - 80\text{m}$ from goal).
  - Automated offside trap active; immediate collective swarm upon turnover for 6 seconds.

---

## 5. Adaptive Clock & Scoreline Tactical Engine

The tactical engine monitors live match conditions at 60 Hz and triggers dynamic posture shifts via `evaluateAdaptiveCpuMentality`:

```
               [Live Match Progression & Score Evaluation]
                                   │
      ┌────────────────────────────┴───────────────────────────┐
      ▼                                                        ▼
[Score Diff < 0 & Progress >= 55%]            [Score Diff > 0 & Progress >= 78%]
      │                                                        │
      ▼                                                        ▼
(Mentality = ULTRA_ATTACK)                    (Mentality = PARK_BUS)
  • Defensive line +12m                         • Defensive line -10m
  • Constant press active (26m radius)          • Drop back shell (10m radius)
  • Fullbacks join every attack                 • CDM drops between CBs
  • Strikers make non-stop runs behind          • 10 men behind ball; zero risk
```

---

## 6. Individual Player Instructions

Every player card slot can receive individual overrides:
1. **Fullbacks**:
   - `Join Attack`: Overlap on the outside touchline, delivering crosses into the box.
   - `Stay Back While Attacking`: Lock down the flank against opponent wing counters.
2. **Central Defensive Midfielder (CDM)**:
   - `Drop Between Center-Backs`: Form a 3-man backline during build-up, allowing CBs to spread wide.
   - `Cut Passing Lanes`: Position exclusively to intercept forward passing rays into opponent strikers.
3. **Strikers**:
   - `Get in Behind`: Constant sprints targeting the gap between CB and fullback.
   - `Target Man`: Back to goal, shields incoming ground passes to link with incoming attacking midfielders.
   - `False 9`: Drops into the midfield hole, pulling opponent CB out of position to create running channels for wingers.
4. **Offside Trap Toggle (`autoOffsideTrap`)**:
   - Backline synchronizes an instantaneous 1.8m step forward when an offside-vulnerable opponent striker attempts to time a run against a static ball.

---

## 7. Team Chemistry & Synergy System

Player synergy dynamically modifies live attributes on the pitch:
- **Club Synergy**: Players from the same club gain $+4$ Positioning and $+3$ Passing.
- **Nationality Synergy**: Players sharing nationality gain $+3$ Teamwork and $+2$ Tactical IQ.
- **Manager Tactical Alignment**: Players matching the manager's preferred style (`POSSESSION`, `QUICK_COUNTER`, `HIGH_PRESS`, `LONG_BALL`) gain $+5$ Acceleration and $-15\%$ Stamina drain rate.
- **Overall Chemistry Meter**: Displayed on the team management screen ($0\% - 100\%$), providing team-wide morale and composure boosts during high-pressure match situations.
