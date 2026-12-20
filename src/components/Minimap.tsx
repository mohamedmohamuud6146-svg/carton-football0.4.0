import { useEffect, useRef } from 'react';
import type { MinimapSnapshot } from '../types/game';

interface MinimapProps {
  data: MinimapSnapshot;
}

export function Minimap({ data }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Pitch turf base
    ctx.fillStyle = 'rgba(18, 42, 26, 0.88)';
    ctx.fillRect(0, 0, w, h);

    // Lines
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.38)';
    ctx.lineWidth = 1;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.beginPath();
    ctx.moveTo(w / 2, 2);
    ctx.lineTo(w / 2, h - 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, h * 0.17, 0, Math.PI * 2);
    ctx.stroke();

    // Penalty boxes
    ctx.strokeRect(2, h * 0.25, w * 0.14, h * 0.5);
    ctx.strokeRect(w - 2 - w * 0.14, h * 0.25, w * 0.14, h * 0.5);

    const tx = (x: number) => 4 + ((x + data.halfL) / (data.halfL * 2)) * (w - 8);
    const ty = (z: number) => 4 + ((z + data.halfW) / (data.halfW * 2)) * (h - 8);

    const bx = tx(data.ballX);
    const by = ty(data.ballZ);

    // Find active player or ball carrier as passing hub
    const carrierOrActive = data.players.find((p) => p.hasBall || p.active) || data.players[0];

    if (carrierOrActive) {
      const hubX = tx(carrierOrActive.x);
      const hubY = ty(carrierOrActive.z);

      // Draw Passing Radar Lanes to teammates
      for (const p of data.players) {
        if (p === carrierOrActive || p.team !== carrierOrActive.team) continue;
        const px = tx(p.x);
        const py = ty(p.z);
        const dist = Math.hypot(px - hubX, py - hubY);
        if (dist < w * 0.45) {
          ctx.beginPath();
          ctx.setLineDash([2, 3]);
          ctx.moveTo(hubX, hubY);
          ctx.lineTo(px, py);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }

    // Players & Run Vectors
    for (const p of data.players) {
      const px = tx(p.x);
      const py = ty(p.z);

      // Draw run vector arrow for active/teammate players moving forward
      if (p.team === 'home' && !p.isGK) {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + 6, py);
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(px, py, p.active ? 4.2 : 3.0, 0, Math.PI * 2);
      ctx.fillStyle = p.team === 'home' ? (p.isGK ? '#4ade80' : '#38bdf8') : p.isGK ? '#f59e0b' : '#ef4444';
      ctx.fill();
      if (p.active) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    // Ball
    ctx.beginPath();
    ctx.arc(bx, by, 2.8, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }, [data]);

  return (
    <canvas
      ref={canvasRef}
      width={168}
      height={104}
      className="rounded-md border border-white/20 block shadow-lg"
      aria-label="Tactical Radar"
    />
  );
}
