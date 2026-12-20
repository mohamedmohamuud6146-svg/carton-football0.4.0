import { BALL_MASS, BALL_RADIUS, type WeatherMode } from '../types/game';

export interface RigidBallSnapshot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  topspin?: number;
  radius: number;
}

export interface FreeBallStepInput {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  topspin: number;
}

export interface FreeBallStepOutput extends FreeBallStepInput {
  bounced: boolean;
  bounceSpeed: number;
  isAirborne: boolean;
  speed: number;
}

export interface SweptGoalCheckResult {
  crossed: boolean;
  side: 'home' | 'away' | null;
  tHit: number;
  crossingY: number;
  crossingZ: number;
}

/**
 * Continuous anti-tunneling swept segment test for high-speed shots crossing either goal line.
 * Prevents 140+ km/h shots from skipping across the goal plane between substeps.
 */
export function solveSweptGoalPlaneCrossing(
  prevX: number,
  prevY: number,
  prevZ: number,
  nextX: number,
  nextY: number,
  nextZ: number,
  halfL: number,
  goalWidth: number,
  goalHeight: number,
  ballRadius: number,
): SweptGoalCheckResult {
  const halfGoalW = goalWidth * 0.5 - ballRadius * 0.25;
  const maxGoalH = goalHeight - ballRadius * 0.2;

  // Check Away goal line (+halfL)
  const awayPlane = halfL + ballRadius * 0.65;
  if (prevX <= awayPlane && nextX > awayPlane && nextX !== prevX) {
    const t = (awayPlane - prevX) / (nextX - prevX);
    const hitY = prevY + (nextY - prevY) * t;
    const hitZ = prevZ + (nextZ - prevZ) * t;
    if (Math.abs(hitZ) <= halfGoalW && hitY <= maxGoalH && hitY >= ballRadius * 0.4) {
      return { crossed: true, side: 'away', tHit: t, crossingY: hitY, crossingZ: hitZ };
    }
  }

  // Check Home goal line (-halfL)
  const homePlane = -halfL - ballRadius * 0.65;
  if (prevX >= homePlane && nextX < homePlane && nextX !== prevX) {
    const t = (homePlane - prevX) / (nextX - prevX);
    const hitY = prevY + (nextY - prevY) * t;
    const hitZ = prevZ + (nextZ - prevZ) * t;
    if (Math.abs(hitZ) <= halfGoalW && hitY <= maxGoalH && hitY >= ballRadius * 0.4) {
      return { crossed: true, side: 'home', tHit: t, crossingY: hitY, crossingZ: hitZ };
    }
  }

  return { crossed: false, side: null, tHit: 0, crossingY: nextY, crossingZ: nextZ };
}

/**
 * Pure rigid-body shoulder-to-shoulder separation impulse scaled by player physical mass.
 */
export function solveBodyImpulseTransfer(
  ax: number,
  az: number,
  massA: number,
  bx: number,
  bz: number,
  massB: number,
  minRadiusSum: number,
): { pushAx: number; pushAz: number; pushBx: number; pushBz: number; collided: boolean } {
  const dx = bx - ax;
  const dz = bz - az;
  const dist = Math.hypot(dx, dz);
  if (dist >= minRadiusSum || dist < 1e-5) {
    return { pushAx: 0, pushAz: 0, pushBx: 0, pushBz: 0, collided: false };
  }
  const overlap = minRadiusSum - dist;
  const nx = dx / dist;
  const nz = dz / dist;
  const totalMass = Math.max(1, massA + massB);
  const ratioA = massB / totalMass;
  const ratioB = massA / totalMass;
  return {
    pushAx: -nx * overlap * ratioA,
    pushAz: -nz * overlap * ratioA,
    pushBx: nx * overlap * ratioB,
    pushBz: nz * overlap * ratioB,
    collided: true,
  };
}

/**
 * Compute lateral & vertical Magnus acceleration from ball spin vector (rad/s) and velocity (m/s).
 */
export function computeMagnusAcceleration(
  vx: number,
  vy: number,
  vz: number,
  spinY: number,
  spinTop: number,
  coeff = 0.042,
): { ax: number; ay: number; az: number } {
  const speed = Math.hypot(vx, vy, vz);
  if (speed < 0.25) return { ax: 0, ay: 0, az: 0 };
  // Cross product approximation for yaw curl (spinY) + topspin/backspin (spinTop)
  const ax = -vz * spinY * coeff;
  const az = vx * spinY * coeff;
  const ay = -speed * spinTop * coeff * 0.72;
  return { ax, ay, az };
}

/**
 * Ball-to-player / shin / deflection collision response when ball strikes a player body
 * without being cleanly controlled (e.g., blocked shot or ricochet).
 */
export function resolveBallPlayerImpact(
  ball: { x: number; y: number; z: number; vx: number; vy: number; vz: number },
  px: number,
  pz: number,
  pvx: number,
  pvz: number,
  playerHeight: number,
  restitution = 0.56,
): { hit: boolean; vx: number; vy: number; vz: number; nx: number; nz: number } {
  const bodyR = 0.34;
  if (ball.y > playerHeight + BALL_RADIUS || ball.y < 0) {
    return { hit: false, vx: ball.vx, vy: ball.vy, vz: ball.vz, nx: 0, nz: 0 };
  }
  const dx = ball.x - px;
  const dz = ball.z - pz;
  const d = Math.hypot(dx, dz);
  const minDist = bodyR + BALL_RADIUS;
  if (d >= minDist || d < 1e-4) {
    return { hit: false, vx: ball.vx, vy: ball.vy, vz: ball.vz, nx: 0, nz: 0 };
  }
  const nx = dx / d;
  const nz = dz / d;
  const relVx = ball.vx - pvx;
  const relVz = ball.vz - pvz;
  const closing = relVx * nx + relVz * nz;
  if (closing >= 0) {
    return { hit: false, vx: ball.vx, vy: ball.vy, vz: ball.vz, nx, nz };
  }
  const impulse = -(1 + restitution) * closing * (1 / (1 + BALL_MASS / 72));
  const nvx = ball.vx + nx * impulse;
  const nvz = ball.vz + nz * impulse;
  const nvy = Math.max(0.8, Math.min(7.5, Math.abs(ball.vy) * 0.45 + Math.abs(closing) * 0.14));
  return { hit: true, vx: nvx, vy: nvy, vz: nvz, nx, nz };
}

/**
 * Pure deterministic aerodynamic & turf-interaction integrator for a free-flight / rolling football.
 * Handles: gravity, quadratic drag, 3D Magnus curve & topspin dip/float, angular rolling sync,
 * weather-dependent restitution, and turf rolling resistance.
 */
export function stepFreeBallPhysics(
  state: FreeBallStepInput,
  weather: WeatherMode,
  dt: number,
  radius = BALL_RADIUS,
): FreeBallStepOutput {
  let { x, y, z, vx, vy, vz, spinX, spinY, spinZ, topspin } = state;

  const g = -18.5;
  const isAirborneStart = y > radius + 0.04;
  if (isAirborneStart || vy > 0) {
    vy += g * dt;
  }

  // Quadratic aerodynamic drag (higher in dense/wet air, lower near ground roll)
  const vMag = Math.hypot(vx, vy, vz);
  if (vMag > 0.15) {
    const airDragCoeff = weather === 'RAIN' ? 0.0125 : weather === 'SNOW' ? 0.0135 : 0.011;
    const dragAccel = Math.min(0.48, airDragCoeff * vMag);
    const dragScale = Math.max(0.82, 1 - dragAccel * dt);
    vx *= dragScale;
    vy *= dragScale;
    vz *= dragScale;
  }

  // 3D Magnus Force: lateral curl (spinY) + vertical dip/float (topspin)
  if (Math.abs(spinY) > 0.08) {
    const magnusSide = spinY * 0.155;
    const perpX = -vz * magnusSide * dt;
    const perpZ = vx * magnusSide * dt;
    vx += perpX * 0.28;
    vz += perpZ * 0.28;
    spinY *= Math.pow(0.986, dt * 60);
  }
  if (Math.abs(topspin) > 0.08 && y > radius + 0.08) {
    const hSpd = Math.hypot(vx, vz);
    vy -= topspin * Math.min(1.45, hSpd / 19.5) * 1.18 * dt;
    topspin *= Math.pow(0.988, dt * 60);
  }

  x += vx * dt;
  y += vy * dt;
  z += vz * dt;

  // Angular roll rotation locked to linear ground/air displacement
  spinX += (vz / radius) * dt;
  spinZ -= (vx / radius) * dt;

  let bounced = false;
  let bounceSpeed = 0;

  // Turf collision & weather-specific rolling friction
  if (y <= radius) {
    y = radius;
    const isRain = weather === 'RAIN';
    const isNight = weather === 'NIGHT';
    const isSnow = weather === 'SNOW';

    if (vy < -1.12) {
      bounced = true;
      bounceSpeed = Math.abs(vy);
      const restitution = isRain ? 0.69 : isNight ? 0.64 : isSnow ? 0.49 : 0.60;
      vy = -vy * restitution;

      // Spin-coupled tangential turf kick: topspin accelerates forward; backspin checks up; spinY bites laterally
      const hLen = Math.hypot(vx, vz);
      if (hLen > 0.1) {
        const dirX = vx / hLen;
        const dirZ = vz / hLen;
        const gripKick = topspin * (isRain ? 0.44 : isSnow ? 0.24 : 0.36);
        const sideGrip = isRain ? 0.08 : isSnow ? 0.06 : 0.13;
        const lateralKick = Math.max(-1.6, Math.min(1.6, spinY * sideGrip * Math.min(1.2, hLen / 12)));
        vx += dirX * gripKick - dirZ * lateralKick;
        vz += dirZ * gripKick + dirX * lateralKick;
      }
      topspin *= 0.50;
      spinY *= isRain ? 0.80 : 0.68;
    } else {
      vy = 0;
      const hSpd = Math.hypot(vx, vz);
      // Fast-rolling balls bleed slightly more initial turf-blade resistance before gliding smoothly
      const speedDragBoost = hSpd > 9 ? 0.994 : 1.0;
      const rollRetainPerFrame = (isRain ? 0.984 : isNight ? 0.976 : isSnow ? 0.950 : 0.967) * speedDragBoost;
      const rollScale = Math.pow(rollRetainPerFrame, dt * 60);
      vx *= rollScale;
      vz *= rollScale;
      topspin *= Math.pow(0.78, dt * 60);
      spinY *= Math.pow(0.93, dt * 60);

      // Clean rest threshold so ball settles naturally instead of creeping forever
      if (Math.hypot(vx, vz) < 0.05) {
        vx = 0;
        vz = 0;
      }
    }
  }

  const speed = Math.hypot(vx, vy, vz);
  return {
    x,
    y,
    z,
    vx,
    vy,
    vz,
    spinX,
    spinY,
    spinZ,
    topspin,
    bounced,
    bounceSpeed,
    isAirborne: y > radius + 0.04,
    speed,
  };
}

/**
 * Visual-only squash & stretch deformation scale during powerful shots or hard turf bounces.
 * Never alters physical radius or collision bounds.
 */
export function computeBallDeformation(
  speed: number,
  impactTimer: number,
): { scaleX: number; scaleY: number; scaleZ: number } {
  const impactSquash = Math.max(0, Math.min(0.18, impactTimer * 0.9));
  const speedStretch = Math.max(0, Math.min(0.08, (speed - 18) * 0.004));
  const scaleY = 1 - impactSquash - speedStretch * 0.35;
  const expand = 1 + impactSquash * 0.55 + speedStretch * 0.25;
  return {
    scaleX: expand,
    scaleY: Math.max(0.78, scaleY),
    scaleZ: expand,
  };
}

export interface BallisticShotInput {
  dist: number;
  speed: number;
  targetY: number;
  startY?: number;
  topspin: number;
  weather?: WeatherMode;
  minVy?: number;
  maxVy?: number;
}

export interface BallisticShotSolution {
  vy: number;
  flightTime: number;
  effectiveGravity: number;
  apexY: number;
  heightAtWall: number; // Predicted height at 9.15m from spot (free-kick wall check)
}

/**
 * Solves the exact initial vertical velocity `vy` matching `stepFreeBallPhysics`
 * (gravity = -18.5 m/s², quadratic air drag, and topspin/backspin vertical force)
 * so shots and PES 2019-style dipping free kicks rise cleanly and arrive at `targetY`.
 */
export function solveBallisticVerticalVelocity(input: BallisticShotInput): BallisticShotSolution {
  const weather = input.weather ?? 'DAY';
  const startY = input.startY ?? BALL_RADIUS;
  const dist = Math.max(2.0, input.dist);
  const speed = Math.max(8.0, input.speed);
  const minVy = input.minVy ?? 0.4;
  const maxVy = input.maxVy ?? 18.5;

  const dragCoeff = weather === 'RAIN' ? 0.0125 : weather === 'SNOW' ? 0.0135 : 0.011;
  const approxTime = dist / speed;
  const dragAccel = Math.min(0.48, dragCoeff * speed);
  const avgSpeedFactor = Math.max(0.76, 1 - 0.5 * dragAccel * approxTime);
  const approxFlightTime = dist / (speed * avgSpeedFactor);
  const topspinDecayAvg = Math.max(0.65, 1 - 0.22 * approxFlightTime);
  const gEff = Math.max(
    9.5,
    18.5 + input.topspin * topspinDecayAvg * Math.min(1.45, speed * avgSpeedFactor / 19.5) * 1.18,
  );

  // Measure actual trajectory through stepFreeBallPhysics (sub-centimeter match to runtime ball flight)
  const simForVy = (vyInit: number) => {
    let s: FreeBallStepInput = {
      x: 0,
      y: startY,
      z: 0,
      vx: speed,
      vy: vyInit,
      vz: 0,
      spinX: 0,
      spinY: 0,
      spinZ: 0,
      topspin: input.topspin,
    };
    const dt = 1 / 60;
    let apexY = startY;
    let heightAtWall = startY;
    let wallRecorded = false;
    let flightTime = 0;
    let endY = startY;
    let bouncedEarly = false;

    for (let i = 0; i < 240; i++) {
      const prevX = s.x;
      const prevY = s.y;
      const next = stepFreeBallPhysics(s, weather, dt, BALL_RADIUS);
      flightTime += dt;
      if (next.y > apexY) apexY = next.y;
      if (!wallRecorded && next.x >= 9.15) {
        const tw = (9.15 - prevX) / Math.max(1e-5, next.x - prevX);
        heightAtWall = prevY + (next.y - prevY) * tw;
        wallRecorded = true;
      }
      if (next.x >= dist) {
        const tg = (dist - prevX) / Math.max(1e-5, next.x - prevX);
        endY = prevY + (next.y - prevY) * tg;
        flightTime = flightTime - dt + tg * dt;
        break;
      }
      if (next.bounced) {
        bouncedEarly = true;
      }
      s = next;
    }
    return { endY, apexY, heightAtWall, flightTime, bouncedEarly };
  };

  // Fast 11-iteration monotonic bisection over [minVy, maxVy] when no early bounce interferes
  let lo = minVy;
  let hi = maxVy;
  // First lift `lo` if needed only when trying to reach elevated airborne target without bouncing
  let bestVy = Math.max(minVy, Math.min(maxVy, (input.targetY - startY + 0.5 * gEff * approxFlightTime * approxFlightTime) / approxFlightTime));
  let bestRes = simForVy(bestVy);

  if (maxVy > minVy + 0.05) {
    for (let iter = 0; iter < 11; iter++) {
      const mid = (lo + hi) * 0.5;
      const res = simForVy(mid);
      if (Math.abs(res.endY - input.targetY) < Math.abs(bestRes.endY - input.targetY) && (!res.bouncedEarly || bestRes.bouncedEarly)) {
        bestVy = mid;
        bestRes = res;
      } else if (!res.bouncedEarly && bestRes.bouncedEarly) {
        bestVy = mid;
        bestRes = res;
      }
      // If ball bounced early OR arrived below targetY, launch higher
      if (res.bouncedEarly || res.endY < input.targetY) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
  }

  return {
    vy: bestVy,
    flightTime: bestRes.flightTime || approxFlightTime,
    effectiveGravity: gEff,
    apexY: bestRes.apexY,
    heightAtWall: bestRes.heightAtWall,
  };
}

/**
 * Computes the horizontal launch angle offset (radians) so a ball fired with lateral
 * spin `spinY` bends via Magnus force right onto the aimed target (PES 2019 banana curve).
 */
export function computeMagnusCurlLaunchOffset(
  dist: number,
  speed: number,
  spinY: number,
  weather: WeatherMode = 'DAY',
): number {
  const safeDist = Math.max(4.0, dist);
  const safeSpeed = Math.max(8.0, speed);
  const dragCoeff = weather === 'RAIN' ? 0.0125 : weather === 'SNOW' ? 0.0135 : 0.011;
  const approxT = safeDist / safeSpeed;
  const avgFactor = Math.max(0.76, 1 - 0.5 * Math.min(0.48, dragCoeff * safeSpeed) * approxT);
  const flightTime = safeDist / (safeSpeed * avgFactor);
  // stepFreeBallPhysics applies spinY * 0.155 * 0.28 per unit v*dt and decays by 0.986^(dt*60)
  const decayAvg = Math.pow(0.986, flightTime * 28);
  const effectiveSpin = spinY * decayAvg;
  // Lateral deflection Δz ≈ 0.5 * (v * effectiveSpin * 0.0434) * T²
  const lateralOffset = 0.5 * (safeDist * effectiveSpin * 0.0434) * flightTime;
  return -Math.atan2(lateralOffset, safeDist);
}

export interface BodyTurnPenaltyInput {
  bodyAlign: number; // dot(facingDir, shotDir): +1 facing goal, 0 sideways, -1 back turned
  shoStat: number; // 0..1
  balanceStat: number; // 0..1
  isAcrobatic?: boolean; // Intentional overhead bicycle / acrobatic strike exception
}

export interface BodyTurnPenaltyOutput {
  powerMult: number;
  dispersionRad: number; // Additional horizontal spray error (radians)
  aimAssistMult: number; // 1.0 = full corner assist, 0.0 = blind (no smart corner lock)
  elevationError: number; // Extra vertical mishit velocity/height scatter (meters at goal)
  isBackTurned: boolean;
  isOffAngle: boolean;
}

/**
 * Penalizes shots fired while the player is off-angle or has their back turned to goal.
 * Stops the unrealistic "spin 180° away and rifle a laser into the top corner" exploit.
 */
export function computeBodyTurnShotPenalty(input: BodyTurnPenaltyInput): BodyTurnPenaltyOutput {
  const align = Math.max(-1, Math.min(1, input.bodyAlign));
  const skillEase = Math.max(0, Math.min(1, input.shoStat * 0.55 + input.balanceStat * 0.45));

  if (input.isAcrobatic) {
    return {
      powerMult: 0.96,
      dispersionRad: 0.085 * (1.25 - skillEase * 0.5),
      aimAssistMult: 0.45,
      elevationError: 0.42 * (1.2 - skillEase * 0.5),
      isBackTurned: false,
      isOffAngle: false,
    };
  }

  // Cleanly squared up to goal (facing within ~56°)
  if (align >= 0.55) {
    return {
      powerMult: 1.0 + (align - 0.55) * 0.14, // up to ~1.06
      dispersionRad: 0,
      aimAssistMult: 1.0,
      elevationError: 0,
      isBackTurned: false,
      isOffAngle: false,
    };
  }

  // Half-turned / awkward angle (56° .. 90°)
  if (align >= 0.0) {
    const t = 1 - align / 0.55; // 0 at 56°, 1 at 90°
    return {
      powerMult: 1.0 - t * (0.20 - skillEase * 0.05), // 0.80..1.00
      dispersionRad: t * (0.14 - skillEase * 0.04), // up to ~0.10..0.14 rad (6°–8°)
      aimAssistMult: Math.max(0.25, 1.0 - t * 0.72),
      elevationError: t * (0.55 - skillEase * 0.18),
      isBackTurned: false,
      isOffAngle: true,
    };
  }

  // Back turned to goal (> 90° .. 180° blind turn!)
  const backT = Math.min(1, -align); // 0 at 90°, 1 at full 180° away
  return {
    powerMult: Math.max(0.50, 0.78 - backT * (0.26 - skillEase * 0.07)), // 0.52..0.78
    dispersionRad: (0.18 + backT * 0.28) * (1.15 - skillEase * 0.32), // ~0.15..0.46 rad (9°–26° spray!)
    aimAssistMult: 0.0, // Completely disable smart open-corner aiming behind your back
    elevationError: (0.75 + backT * 1.15) * (1.15 - skillEase * 0.30),
    isBackTurned: true,
    isOffAngle: true,
  };
}

