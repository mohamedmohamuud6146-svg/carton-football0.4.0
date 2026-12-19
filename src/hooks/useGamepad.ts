import { useEffect, useState } from 'react';
import type { FootballEngine } from '../game/engine';

export interface GamepadStatus {
  connected: boolean;
  name: string;
}

const DEADZONE = 0.16;

function applyDeadzone(val: number): number {
  if (Math.abs(val) < DEADZONE) return 0;
  return ((val - Math.sign(val) * DEADZONE) / (1 - DEADZONE));
}

/**
 * Full HTML5 Gamepad API bridge for Xbox, PlayStation DualShock/DualSense & generic Bluetooth controllers.
 * Maps Standard Gamepad layout directly to FootballEngine actions:
 * - Left Stick / D-Pad: Move & Aim
 * - Right Stick flick: Skill Move / Rainbow Flick
 * - A / Cross (0): Pass (or Press when defending)
 * - B / Circle (1): Shoot (hold to charge) / Slide Tackle when defending
 * - X / Square (2): Cross / Lob (or Shoot alternative)
 * - Y / Triangle (3): Through Pass / GK Rush
 * - LB / L1 (4): Switch Player
 * - RB / R1 (5): Sprint
 * - LT / L2 (6): Close Control / Skill Move
 * - RT / R2 (7): Blitz Curler / Finesse Curl Shot
 * - Start / Options (9): Pause
 * - Select / Back (8): Cycle Camera
 */
export function useGamepad(engine: FootballEngine | null, active: boolean): GamepadStatus {
  const [status, setStatus] = useState<GamepadStatus>({ connected: false, name: '' });

  useEffect(() => {
    const refresh = () => {
      try {
        const pads = navigator.getGamepads?.() ?? [];
        const pad = Array.from(pads).find((p) => p && p.connected) ?? null;
        setStatus(
          pad
            ? { connected: true, name: pad.id.slice(0, 32) }
            : { connected: false, name: '' },
        );
      } catch {
        setStatus({ connected: false, name: '' });
      }
    };

    refresh();
    window.addEventListener('gamepadconnected', refresh);
    window.addEventListener('gamepaddisconnected', refresh);
    return () => {
      window.removeEventListener('gamepadconnected', refresh);
      window.removeEventListener('gamepaddisconnected', refresh);
    };
  }, []);

  useEffect(() => {
    if (!engine || !active) return;

    let rafId = 0;
    let prevActive = false;
    const prevBtn = new Array<boolean>(18).fill(false);
    let lastSkillAt = 0;

    const poll = () => {
      let pads: (Gamepad | null)[] = [];
      try {
        pads = Array.from(navigator.getGamepads?.() ?? []);
      } catch {
        pads = [];
      }
      const pad = pads.find((p) => p && p.connected) ?? null;

      if (pad) {
        prevActive = true;
        const pressed = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
        const justPressed = (idx: number) => pressed(idx) && !prevBtn[idx];
        const axis = (idx: number) => applyDeadzone(pad.axes[idx] ?? 0);

        // Movement: Left Stick OR D-Pad
        let mx = axis(0);
        let mz = axis(1);
        if (pressed(14)) mx = -1;
        if (pressed(15)) mx = 1;
        if (pressed(12)) mz = -1;
        if (pressed(13)) mz = 1;
        const mag = Math.hypot(mx, mz);
        if (mag > 1) {
          mx /= mag;
          mz /= mag;
        }

        // Right stick flick triggers Skill Moves (diagonal up = Rainbow Flick, sideways = Double Touch / Roulette)
        const rx = axis(2);
        const ry = axis(3);
        const now = performance.now();
        if (Math.hypot(rx, ry) > 0.72 && now - lastSkillAt > 360) {
          lastSkillAt = now;
          engine.triggerSkill();
        }

        const btnA = pressed(0); // Pass / Press
        const btnB = pressed(1); // Shoot / Slide
        const btnX = pressed(2); // Cross / Lob
        const btnY = pressed(3); // Through
        const btnLB = pressed(4); // Switch
        const btnRB = pressed(5); // Sprint
        const btnLT = (pad.buttons[6]?.value ?? 0) > 0.35; // Skill / Shield
        const btnRT = (pad.buttons[7]?.value ?? 0) > 0.35; // Blitz Curl / Finesse

        if (justPressed(9)) {
          engine.togglePause();
        }
        if (justPressed(8)) {
          engine.cycleCamera();
        }
        if (justPressed(4)) {
          engine.triggerSwitch();
        }
        if (justPressed(6) || justPressed(10)) {
          engine.triggerSkill();
        }
        if (justPressed(11)) {
          engine.triggerAcrobaticShot();
        }
        // Blitz Curler combo: RT + Shoot OR tap RB+RT
        if (btnRT && btnB) {
          engine.setShotModifiers(0.45, Math.abs(mz) > 0.15 ? Math.sign(mz) * 0.95 : -0.92, 'FINESSE');
          engine.triggerBlitzCurl();
        }
        // Defending slide trigger on B tap is handled smoothly by engine if defending
        if (justPressed(1)) {
          engine.triggerSlideIfDefending();
        }

        engine.setVirtualInput({
          moveX: mx,
          moveZ: mz,
          sprint: btnRB,
          passHeld: btnA,
          pressHeld: btnA,
          shootHeld: btnB,
          finesseShot: btnRT,
          crossHeld: btnX,
          throughHeld: btnY,
          switchQueued: btnLB && justPressed(4),
          shotCurve: btnRT ? (Math.abs(mz) > 0.15 ? Math.sign(mz) * 0.95 : 0.85) : 0,
          shotElevation: btnLT ? 0.85 : 0,
          chipHeld: btnLT && btnB,
        });

        for (let i = 0; i < Math.min(18, pad.buttons.length); i++) {
          prevBtn[i] = Boolean(pad.buttons[i]?.pressed);
        }
      } else if (prevActive) {
        prevActive = false;
        engine.setVirtualInput({
          moveX: 0,
          moveZ: 0,
          sprint: false,
          passHeld: false,
          pressHeld: false,
          shootHeld: false,
          finesseShot: false,
          crossHeld: false,
          throughHeld: false,
          chipHeld: false,
        });
      }

      rafId = requestAnimationFrame(poll);
    };

    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, [engine, active]);

  return status;
}
