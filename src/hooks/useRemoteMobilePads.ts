import { useCallback, useEffect, useRef, useState } from 'react';
import type { FootballEngine } from '../game/engine';

export interface MobilePadInputPayload {
  mx: number;
  mz: number;
  sprint: boolean;
  pass: boolean;
  shoot: boolean;
  through: boolean;
  cross: boolean;
  finesse: boolean;
  chip: boolean;
  driven: boolean;
  stunning: boolean;
  blitz: boolean;
  doubleTouch: boolean;
  powerShot: boolean;
  skill: boolean;
  slide: boolean;
  switchP: boolean;
  pause: boolean;
}

export interface RemotePadSlotStatus {
  connected: boolean;
  name: string;
}

interface UseRemoteMobilePadsOptions {
  engineRef: React.MutableRefObject<FootballEngine | null>;
  onPauseRequest?: () => void;
}

function getWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${window.location.host}/ws`;
}

export function useRemoteMobilePads({ engineRef, onPauseRequest }: UseRemoteMobilePadsOptions) {
  const [padCode, setPadCode] = useState<string>('');
  const [hosting, setHosting] = useState(false);
  const [p1Status, setP1Status] = useState<RemotePadSlotStatus | null>(null);
  const [p2Status, setP2Status] = useState<RemotePadSlotStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const prevP1Ref = useRef<Partial<Record<keyof MobilePadInputPayload, boolean>>>({});
  const prevP2Ref = useRef<Partial<Record<keyof MobilePadInputPayload, boolean>>>({});
  const pauseRef = useRef(onPauseRequest);
  pauseRef.current = onPauseRequest;

  const stopHosting = useCallback(() => {
    const ws = wsRef.current;
    wsRef.current = null;
    if (ws) {
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'pad:leave' }));
        }
        ws.close();
      } catch {
        // ignore close errors
      }
    }
    engineRef.current?.setExternalP2Input?.(null);
    setHosting(false);
    setPadCode('');
    setP1Status(null);
    setP2Status(null);
    setError(null);
  }, [engineRef]);

  const padCodeRef = useRef('');
  padCodeRef.current = padCode;

  const startHosting = useCallback(() => {
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING) && padCodeRef.current) {
      return;
    }
    stopHosting();
    setError(null);
    const ws = new WebSocket(getWsUrl());
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'pad:create_host' }));
    };

    ws.onmessage = (ev) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if (msg.type === 'pad:created' && typeof msg.code === 'string') {
        padCodeRef.current = msg.code;
        setPadCode(msg.code);
        setHosting(true);
        return;
      }
      if (msg.type === 'pad:status') {
        const p1 = msg.p1 as RemotePadSlotStatus | null;
        const p2 = msg.p2 as RemotePadSlotStatus | null;
        setP1Status(p1 ?? null);
        setP2Status(p2 ?? null);
        if (!p1) {
          engineRef.current?.setVirtualInput({
            moveX: 0,
            moveZ: 0,
            sprint: false,
            passHeld: false,
            shootHeld: false,
            throughHeld: false,
            crossHeld: false,
            matchUpHeld: false,
            pressHeld: false,
            finesseShot: false,
            blitzCurlHeld: false,
            chipHeld: false,
            drivenHeld: false,
            stunningHeld: false,
          });
        }
        if (!p2) {
          engineRef.current?.setExternalP2Input?.(null);
        }
        return;
      }
      if (msg.type === 'pad:input') {
        const slot = msg.slot === 'P2' ? 'P2' : 'P1';
        const payload = msg.payload as MobilePadInputPayload;
        if (!payload) return;
        const eng = engineRef.current;
        if (!eng) return;

        if (slot === 'P1') {
          const prev = prevP1Ref.current;
          eng.setVirtualInput({
            moveX: payload.mx,
            moveZ: payload.mz,
            sprint: payload.sprint,
            passHeld: payload.pass,
            shootHeld: payload.shoot,
            throughHeld: payload.through,
            crossHeld: payload.cross,
            matchUpHeld: payload.cross,
            pressHeld: payload.pass,
            finesseShot: payload.finesse,
            blitzCurlHeld: payload.blitz,
            chipHeld: payload.chip,
            drivenHeld: payload.driven,
            stunningHeld: payload.stunning,
          });
          if (payload.doubleTouch && !prev.doubleTouch) {
            eng.triggerDoubleTouch?.();
          }
          if (payload.powerShot && !prev.powerShot) {
            eng.triggerPowerShot?.();
          }
          if (payload.blitz && !prev.blitz) {
            eng.triggerBlitzCurl?.();
          }
          if (payload.skill && !prev.skill) {
            eng.triggerSkillMove?.();
          }
          if (payload.shoot && !prev.shoot) {
            eng.triggerSlideIfDefending?.();
          }
          if (payload.slide && !prev.slide) {
            eng.triggerSlideIfDefending?.();
          }
          if (payload.switchP && !prev.switchP) {
            eng.triggerSwitchPlayer?.();
          }
          if (payload.pause && !prev.pause) {
            pauseRef.current?.();
          }
          prevP1Ref.current = {
            shoot: payload.shoot,
            doubleTouch: payload.doubleTouch,
            powerShot: payload.powerShot,
            blitz: payload.blitz,
            skill: payload.skill,
            slide: payload.slide,
            switchP: payload.switchP,
            pause: payload.pause,
          };
        } else {
          const prev = prevP2Ref.current;
          eng.setExternalP2Input?.({
            mx: payload.mx,
            mz: payload.mz,
            sprint: payload.sprint,
            pass: payload.pass,
            shoot: payload.shoot || payload.powerShot,
            through: payload.through,
            cross: payload.cross,
            finesse: payload.finesse || payload.blitz,
            chip: payload.chip,
            driven: payload.driven,
            stunning: payload.stunning || payload.powerShot,
            skill: payload.skill || payload.doubleTouch,
            slide: payload.slide || payload.shoot,
            switchP: payload.switchP,
            blitz: payload.blitz,
            doubleTouch: payload.doubleTouch,
            powerShot: payload.powerShot,
            matchUp: payload.cross,
            shotElev: 0,
            shotCurve: 0,
          });
          if (payload.pause && !prev.pause) {
            pauseRef.current?.();
          }
          prevP2Ref.current = { pause: payload.pause };
        }
      }
    };

    ws.onerror = () => {
      setError('تعذر الاتصال بخادم الدراعات. تأكد من تشغيل الإنترنت.');
    };

    ws.onclose = () => {
      padCodeRef.current = '';
      setHosting(false);
      setP1Status(null);
      setP2Status(null);
      engineRef.current?.setExternalP2Input?.(null);
    };
  }, [engineRef, stopHosting]);

  useEffect(() => {
    return () => {
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const buildControllerUrl = useCallback(
    (slot?: 'P1' | 'P2') => {
      const url = new URL(window.location.href);
      url.search = '';
      url.hash = '';
      url.searchParams.set('controller', padCode);
      if (slot) url.searchParams.set('slot', slot);
      return url.toString();
    },
    [padCode],
  );

  return {
    padCode,
    hosting,
    p1Status,
    p2Status,
    error,
    startHosting,
    stopHosting,
    buildControllerUrl,
    connectedCount: (p1Status?.connected ? 1 : 0) + (p2Status?.connected ? 1 : 0),
  };
}
