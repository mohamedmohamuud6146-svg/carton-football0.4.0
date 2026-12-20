import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Gamepad2,
  Pause,
  RotateCw,
  Wifi,
  WifiOff,
  Zap,
  Shuffle,
} from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';

interface MobileControllerScreenProps {
  initialCode?: string;
  initialSlot?: 'P1' | 'P2';
}

interface PadState {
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

const DEFAULT_PAD: PadState = {
  mx: 0,
  mz: 0,
  sprint: false,
  pass: false,
  shoot: false,
  through: false,
  cross: false,
  finesse: false,
  chip: false,
  driven: false,
  stunning: false,
  blitz: false,
  doubleTouch: false,
  powerShot: false,
  skill: false,
  slide: false,
  switchP: false,
  pause: false,
};

function getWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${window.location.host}/ws`;
}

export function MobileControllerScreen({ initialCode = '', initialSlot }: MobileControllerScreenProps) {
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [slot, setSlot] = useState<'P1' | 'P2' | null>(null);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPortrait, setIsPortrait] = useState(false);
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [joyVisual, setJoyVisual] = useState({ x: 0, y: 0, active: false });
  const [activeBtns, setActiveBtns] = useState<Record<string, boolean>>({});

  const wsRef = useRef<WebSocket | null>(null);
  const wakeLockRef = useRef<{ release?: () => Promise<void> } | null>(null);
  const stateRef = useRef<PadState>({ ...DEFAULT_PAD });
  const dirtyRef = useRef(false);
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerRef = useRef<number | null>(null);

  useEffect(() => {
    const check = () => setIsPortrait(window.innerHeight > window.innerWidth + 30);
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  const sendStateNow = useCallback(() => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: 'pad:input', payload: stateRef.current }));
    dirtyRef.current = false;
  }, []);

  // Low-latency heartbeat + live ping + Wake Lock + stuck-button safety
  useEffect(() => {
    if (!connected) {
      setPingMs(null);
      return;
    }
    const navAny = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release?: () => Promise<void> }> };
    };
    navAny.wakeLock
      ?.request('screen')
      .then((sentinel) => {
        wakeLockRef.current = sentinel;
      })
      .catch(() => {
        // Wake lock unsupported or denied
      });

    const resetAllInputs = () => {
      stateRef.current = { ...DEFAULT_PAD };
      setJoyVisual({ x: 0, y: 0, active: false });
      setActiveBtns({});
      joyPointerRef.current = null;
      sendStateNow();
    };
    window.addEventListener('blur', resetAllInputs);
    document.addEventListener('visibilitychange', resetAllInputs);

    const id = window.setInterval(() => {
      if (
        dirtyRef.current ||
        stateRef.current.mx !== 0 ||
        stateRef.current.mz !== 0 ||
        stateRef.current.sprint
      ) {
        sendStateNow();
      }
    }, 33);
    const pingId = window.setInterval(() => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'pad:ping', t: Date.now() }));
      }
    }, 3000);
    return () => {
      window.clearInterval(id);
      window.clearInterval(pingId);
      window.removeEventListener('blur', resetAllInputs);
      document.removeEventListener('visibilitychange', resetAllInputs);
      void wakeLockRef.current?.release?.();
      wakeLockRef.current = null;
    };
  }, [connected, sendStateNow]);

  const connectToRoom = useCallback(
    (targetCode: string) => {
      const cleaned = targetCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (cleaned.length < 4) {
        setError('أدخل كود الغرفة المكون من 4 أحرف');
        return;
      }
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
      }
      setConnecting(true);
      setError(null);

      const ws = new WebSocket(getWsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'pad:join',
            code: cleaned,
            slot: initialSlot,
            name: initialSlot === 'P2' ? 'هاتف لاعب 2' : 'هاتف لاعب 1',
          }),
        );
      };

      ws.onmessage = (ev) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        if (msg.type === 'pad:joined') {
          setConnecting(false);
          setConnected(true);
          setSlot(msg.slot === 'P2' ? 'P2' : 'P1');
          triggerHaptic(28);
          try {
            const docEl = document.documentElement;
            if (docEl.requestFullscreen && !document.fullscreenElement) {
              docEl.requestFullscreen().catch(() => {});
            }
          } catch {
            // ignore
          }
          return;
        }
        if (msg.type === 'pad:error') {
          setConnecting(false);
          setConnected(false);
          setError(String(msg.message ?? 'تعذر الاتصال بالغرفة'));
          return;
        }
        if (msg.type === 'pad:pong' && typeof msg.t === 'number') {
          setPingMs(Math.max(1, Date.now() - msg.t));
          return;
        }
        if (msg.type === 'pad:host_closed') {
          setConnected(false);
          setSlot(null);
          setError('تم إغلاق الشاشة الرئيسية');
        }
      };

      ws.onerror = () => {
        setConnecting(false);
        setError('خطأ في الاتصال بالخادم');
      };

      ws.onclose = () => {
        setConnecting(false);
        setConnected(false);
      };
    },
    [initialSlot],
  );

  // Auto-join if URL already contained ?controller=CODE
  useEffect(() => {
    if (initialCode && initialCode.length >= 4) {
      connectToRoom(initialCode);
    }
    return () => {
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
      }
    };
  }, [initialCode, connectToRoom]);

  const setBtn = useCallback(
    (key: keyof PadState, pressed: boolean, haptic?: 'light' | 'medium' | 'heavy') => {
      stateRef.current = { ...stateRef.current, [key]: pressed };
      dirtyRef.current = true;
      setActiveBtns((prev) => (prev[key] === pressed ? prev : { ...prev, [key]: pressed }));
      if (pressed && haptic) triggerHaptic(haptic === 'heavy' ? 32 : haptic === 'medium' ? 20 : 12);
      sendStateNow();
    },
    [sendStateNow],
  );

  const bindBtn = (key: keyof PadState, haptic: 'light' | 'medium' | 'heavy' = 'light') => ({
    style: { touchAction: 'none' as const },
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      setBtn(key, true, haptic);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setBtn(key, false);
    },
    onPointerCancel: (e: React.PointerEvent) => {
      e.preventDefault();
      setBtn(key, false);
    },
    onTouchEnd: () => setBtn(key, false),
    onTouchCancel: () => setBtn(key, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const updateStickFromPoint = useCallback(
    (clientX: number, clientY: number) => {
      const el = joyBaseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = Math.max(36, rect.width * 0.4);
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      const nx = dx / maxR;
      const nz = dy / maxR;
      setJoyVisual({ x: dx, y: dy, active: true });
      stateRef.current = {
        ...stateRef.current,
        mx: Math.abs(nx) < 0.08 ? 0 : nx,
        mz: Math.abs(nz) < 0.08 ? 0 : nz,
      };
      dirtyRef.current = true;
      // Let the 33ms heartbeat flush high-frequency stick drags cleanly (avoids WebSocket flooding)
    },
    [],
  );

  const resetStick = useCallback(() => {
    joyPointerRef.current = null;
    setJoyVisual({ x: 0, y: 0, active: false });
    stateRef.current = { ...stateRef.current, mx: 0, mz: 0 };
    dirtyRef.current = true;
    sendStateNow();
  }, [sendStateNow]);

  if (!connected) {
    return (
      <div
        dir="rtl"
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060c14] p-4 text-slate-100 select-none"
      >
        <div className="w-full max-w-md rounded-2xl border border-cyan-400/25 bg-slate-900/95 p-5 shadow-2xl">
          <div className="mb-3 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-slate-950 shadow-lg">
              <Gamepad2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-white">دراع الموبايل اللاسلكي</h1>
              <p className="text-xs text-slate-300">حوّل هاتفك إلى ذراع تحكم لـ Pro Pitch 3D</p>
            </div>
          </div>

          <label className="mb-1.5 block text-xs font-bold text-cyan-300">كود الشاشة الرئيسية</label>
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))}
            placeholder="مثال: AB3K"
            dir="ltr"
            className="mb-3 w-full rounded-xl border border-white/15 bg-slate-950 px-4 py-3 text-center font-mono text-2xl font-extrabold tracking-[0.28em] text-white outline-none focus:border-cyan-400"
          />

          {error && (
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200">
              <WifiOff className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            disabled={connecting}
            onClick={() => connectToRoom(code)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-3 text-base font-extrabold text-slate-950 shadow-lg transition hover:brightness-110 disabled:opacity-60"
          >
            <Wifi className="h-5 w-5" />
            {connecting ? 'جاري الاتصال...' : 'اتصل الآن بالدراع'}
          </button>

          <p className="mt-3 text-center text-[11px] text-slate-400">
            بعد الاتصال، لف الهاتف بالعرض واستمتع بتحكم كامل مع اهتزاز فوري!
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="ltr"
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[radial-gradient(circle_at_50%_0%,#0e233b_0%,#060b12_65%)] text-slate-100 select-none touch-none"
      style={{
        height: '100dvh',
        paddingTop: 'max(env(safe-area-inset-top), 6px)',
        paddingBottom: 'max(env(safe-area-inset-bottom), 8px)',
        paddingLeft: 'max(env(safe-area-inset-left), 12px)',
        paddingRight: 'max(env(safe-area-inset-right), 12px)',
      }}
    >
      {/* Portrait gentle hint */}
      {isPortrait && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-3 bg-[#050910]/95 p-6 text-center"
        >
          <RotateCw className="h-12 w-12 animate-pulse text-cyan-400" />
          <p className="text-lg font-extrabold text-white">لف الهاتف بالعرض لاستخدام الدراع</p>
          <p className="text-xs text-slate-300">الوضع الأفقي يمنحك استجابة أسرع وتحكماً يشبه دراع البلايستيشن</p>
        </div>
      )}

      {/* Top Shoulder Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            {...bindBtn('switchP', 'light')}
            className={`rounded-xl border px-3.5 py-2 text-xs font-extrabold tracking-wider transition ${
              activeBtns.switchP
                ? 'border-cyan-300 bg-cyan-500 text-slate-950 scale-95'
                : 'border-white/20 bg-slate-800/90 text-slate-100'
            }`}
          >
            LB / SWITCH
          </button>
          <button
            type="button"
            {...bindBtn('doubleTouch', 'medium')}
            className={`flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
              activeBtns.doubleTouch
                ? 'border-amber-300 bg-amber-400 text-slate-950 scale-95'
                : 'border-amber-400/40 bg-amber-500/20 text-amber-200'
            }`}
          >
            <Shuffle className="h-3.5 w-3.5" />
            DT
          </button>
        </div>

        {/* Center Status Pill */}
        <div className="flex items-center gap-2 rounded-full border border-emerald-400/35 bg-slate-900/90 px-3 py-1">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          <span className="text-xs font-extrabold text-white">{slot === 'P2' ? 'PLAYER 2' : 'PLAYER 1'}</span>
          <span className="font-mono text-[10px] font-bold text-cyan-300">{code}</span>
          {pingMs !== null && (
            <span className={`font-mono text-[10px] font-bold ${pingMs < 80 ? 'text-emerald-300' : 'text-amber-300'}`}>
              {pingMs}ms
            </span>
          )}
          <button
            type="button"
            {...bindBtn('pause', 'light')}
            className="ml-1 rounded-full bg-white/10 p-1 text-white"
            aria-label="Pause"
          >
            <Pause className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            {...bindBtn('sprint', 'light')}
            className={`flex items-center gap-1 rounded-xl border px-4 py-2 text-xs font-extrabold tracking-wider transition ${
              activeBtns.sprint
                ? 'border-emerald-300 bg-emerald-400 text-slate-950 scale-95'
                : 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            RT / DASH
          </button>
        </div>
      </div>

      {/* Main Controller Body: Left Stick + Right Action Diamond */}
      <div className="flex flex-1 items-center justify-between px-3 py-1">
        {/* Left Analog Stick */}
        <div className="relative flex flex-col items-center justify-center">
          <div
            ref={joyBaseRef}
            onPointerDown={(e) => {
              e.preventDefault();
              joyPointerRef.current = e.pointerId;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              updateStickFromPoint(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (joyPointerRef.current !== e.pointerId) return;
              updateStickFromPoint(e.clientX, e.clientY);
            }}
            onPointerUp={resetStick}
            onPointerCancel={resetStick}
            onTouchEnd={resetStick}
            onTouchCancel={resetStick}
            style={{ touchAction: 'none' }}
            className="relative flex h-40 w-40 items-center justify-center rounded-full border-2 border-cyan-400/35 bg-slate-900/80 shadow-[inset_0_0_28px_rgba(34,211,238,0.16)] sm:h-44 sm:w-44"
          >
            {/* Crosshair rings */}
            <div className="h-24 w-24 rounded-full border border-white/10" />
            <div className="absolute h-[1px] w-3/4 bg-white/10" />
            <div className="absolute h-3/4 w-[1px] bg-white/10" />
            {/* Stick thumb */}
            <div
              style={{ transform: `translate(${joyVisual.x}px, ${joyVisual.y}px)` }}
              className={`absolute flex h-16 w-16 items-center justify-center rounded-full border-2 shadow-xl transition-[background,box-shadow] ${
                joyVisual.active
                  ? 'border-cyan-200 bg-gradient-to-br from-cyan-400 to-blue-600 shadow-[0_0_24px_rgba(34,211,238,0.7)]'
                  : 'border-white/30 bg-gradient-to-br from-slate-600 to-slate-800'
              }`}
            >
              <div className="h-8 w-8 rounded-full border border-white/25 bg-black/25" />
            </div>
          </div>
          <span className="mt-1.5 text-[10px] font-bold tracking-widest text-slate-400">MOVE STICK</span>
        </div>

        {/* Minimal PES Center Spacer with quick dual-action hint */}
        <div className="hidden sm:flex flex-col items-center gap-1 text-center opacity-70">
          <div className="text-[10px] font-black tracking-[0.22em] text-cyan-300">PRO PITCH</div>
          <div className="h-px w-14 bg-white/15" />
          <div className="text-[9px] font-bold text-slate-300">4-BTN PES</div>
        </div>

        {/* Right Action Diamond (Classic 4-Button PES / eFootball Style) */}
        <div className="relative h-48 w-52 sm:h-52 sm:w-56">
          {/* Y / Through / Switch (Top) */}
          <button
            type="button"
            {...bindBtn('through', 'light')}
            className={`absolute left-1/2 top-0 flex h-[72px] w-[72px] -translate-x-1/2 flex-col items-center justify-center rounded-full border-2 font-extrabold shadow-lg transition ${
              activeBtns.through
                ? 'border-amber-100 bg-amber-400 text-slate-950 scale-90'
                : 'border-amber-400/75 bg-amber-500/25 text-amber-100'
            }`}
          >
            <span className="text-lg leading-none">Y</span>
            <span className="text-[8.5px] leading-tight">THRU / SW</span>
          </button>

          {/* X / Cross / Match-Up (Left) */}
          <button
            type="button"
            {...bindBtn('cross', 'light')}
            className={`absolute left-0 top-1/2 flex h-[72px] w-[72px] -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 font-extrabold shadow-lg transition ${
              activeBtns.cross
                ? 'border-cyan-100 bg-cyan-400 text-slate-950 scale-90'
                : 'border-cyan-400/75 bg-cyan-500/25 text-cyan-100'
            }`}
          >
            <span className="text-lg leading-none">X</span>
            <span className="text-[8.5px] leading-tight">CROSS / MU</span>
          </button>

          {/* B / Shoot / Tackle (Right) */}
          <button
            type="button"
            {...bindBtn('shoot', 'heavy')}
            className={`absolute right-0 top-1/2 flex h-[72px] w-[72px] -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 font-extrabold shadow-lg transition ${
              activeBtns.shoot
                ? 'border-rose-100 bg-rose-500 text-white scale-90'
                : 'border-rose-400/80 bg-rose-500/30 text-rose-100'
            }`}
          >
            <span className="text-lg leading-none">B</span>
            <span className="text-[8.5px] leading-tight">SHOOT / TKL</span>
          </button>

          {/* A / Pass / Press (Bottom) */}
          <button
            type="button"
            {...bindBtn('pass', 'light')}
            className={`absolute bottom-0 left-1/2 flex h-[72px] w-[72px] -translate-x-1/2 flex-col items-center justify-center rounded-full border-2 font-extrabold shadow-lg transition ${
              activeBtns.pass
                ? 'border-emerald-100 bg-emerald-400 text-slate-950 scale-90'
                : 'border-emerald-400/80 bg-emerald-500/30 text-emerald-100'
            }`}
          >
            <span className="text-lg leading-none">A</span>
            <span className="text-[8.5px] leading-tight">PASS / PRS</span>
          </button>
        </div>
      </div>

      {/* Bottom quick hint */}
      <div className="flex items-center justify-center gap-3 text-[10px] font-bold text-slate-400">
        <span>A باص/ضغط • B تسديد/تاكلنج • Y بينية/تبديل • X عرضية/مراقبة</span>
      </div>
    </div>
  );
}
