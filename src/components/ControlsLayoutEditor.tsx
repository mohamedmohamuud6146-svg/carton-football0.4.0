import { useRef, useState } from 'react';
import { Move, RotateCcw, Save, X } from 'lucide-react';
import {
  CONTROL_WIDGET_LABELS,
  DEFAULT_CONTROLS_LAYOUT,
  resetControlsLayout,
  saveControlsLayout,
  type ControlWidgetId,
  type ControlsLayoutConfig,
} from '../game/controlsLayout';
import type { Language } from '../types/game';

interface ControlsLayoutEditorProps {
  language: Language;
  initialLayout: ControlsLayoutConfig;
  onSave: (next: ControlsLayoutConfig) => void;
  onCancel: () => void;
}

const DEFAULT_ANCHORS: Record<ControlWidgetId, { leftPct: number; topPct: number; size: number; color: string }> = {
  joystick: { leftPct: 16, topPct: 72, size: 96, color: 'rgba(34,211,238,0.34)' },
  shoot: { leftPct: 86, topPct: 77, size: 78, color: 'rgba(220,38,38,0.68)' },
  pass: { leftPct: 73, topPct: 80, size: 68, color: 'rgba(8,145,178,0.66)' },
  through: { leftPct: 74, topPct: 62, size: 68, color: 'rgba(14,116,144,0.64)' },
  sprint: { leftPct: 87, topPct: 58, size: 68, color: 'rgba(180,83,9,0.66)' },
  skill: { leftPct: 81, topPct: 45, size: 54, color: 'rgba(16,185,129,0.58)' },
  switch: { leftPct: 69, topPct: 45, size: 54, color: 'rgba(99,102,241,0.58)' },
};

const WIDGET_IDS: ControlWidgetId[] = ['joystick', 'shoot', 'pass', 'through', 'sprint', 'skill', 'switch'];

export function ControlsLayoutEditor({
  language,
  initialLayout,
  onSave,
  onCancel,
}: ControlsLayoutEditorProps) {
  const isAr = language === 'ar';
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    id: ControlWidgetId;
    pointerId: number;
    startX: number;
    startY: number;
    origOx: number;
    origOy: number;
  } | null>(null);

  const [draft, setDraft] = useState<ControlsLayoutConfig>(() => {
    const copy = {} as ControlsLayoutConfig;
    for (const id of WIDGET_IDS) {
      copy[id] = { ...initialLayout[id] };
    }
    return copy;
  });
  const [selected, setSelected] = useState<ControlWidgetId>('shoot');

  const cur = draft[selected];

  const updateSelected = (patch: Partial<{ scale: number; opacity: number }>) => {
    setDraft((prev) => ({
      ...prev,
      [selected]: {
        ...prev[selected],
        ...patch,
      },
    }));
  };

  const handleReset = () => {
    const fresh = resetControlsLayout();
    setDraft(fresh);
  };

  const handleSave = () => {
    saveControlsLayout(draft);
    onSave(draft);
  };

  const handlePointerDown = (id: ControlWidgetId, e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelected(id);
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origOx: draft[id].offsetX,
      origOy: draft[id].offsetY,
    };
  };

  const handlePointerMove = (id: ControlWidgetId, e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    const stage = stageRef.current;
    if (!d || d.id !== id || d.pointerId !== e.pointerId || !stage) return;
    const rect = stage.getBoundingClientRect();
    const dxNorm = (e.clientX - d.startX) / Math.max(1, rect.width);
    const dyNorm = (e.clientY - d.startY) / Math.max(1, rect.height);
    const nextOx = Math.max(-0.45, Math.min(0.45, d.origOx + dxNorm));
    const nextOy = Math.max(-0.45, Math.min(0.45, d.origOy + dyNorm));
    setDraft((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        offsetX: nextOx,
        offsetY: nextOy,
      },
    }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col select-none pointer-events-auto"
      style={{ backgroundColor: 'rgba(4, 10, 28, 0.86)', touchAction: 'none' }}
      role="dialog"
      aria-label={isAr ? 'تخصيص أزرار التحكم' : 'Customize Controls Layout'}
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-white/15 bg-slate-950/90">
        <div className="flex items-center gap-2">
          <Move className="w-4 h-4 text-cyan-300" />
          <span className="text-sm font-black text-white">
            {isAr ? 'اسحب الأزرار وعدّل الحجم والشفافية' : 'Drag buttons, adjust size & opacity'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1 px-3 py-1.5 rounded-md border border-amber-300/60 bg-amber-950/60 text-amber-200 text-xs font-bold hover:bg-amber-900/70 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isAr ? 'إعادة للوضع الافتراضي' : 'Reset'}</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex items-center gap-1 px-3 py-1.5 rounded-md border border-white/25 bg-slate-800/80 text-slate-200 text-xs font-bold hover:bg-slate-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>{isAr ? 'إلغاء' : 'Cancel'}</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1 px-3.5 py-1.5 rounded-md border border-emerald-300 bg-emerald-600 text-white text-xs font-black hover:bg-emerald-500 cursor-pointer shadow"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isAr ? 'حفظ' : 'Save'}</span>
          </button>
        </div>
      </div>

      {/* Interactive Drag Canvas */}
      <div ref={stageRef} className="relative flex-1 overflow-hidden">
        {/* Pitch Guide Grid */}
        <div
          className="absolute inset-4 rounded-xl border border-white/10 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        {/* Selected Control Inspector Bar */}
        <div className="absolute top-5 left-1/2 -translate-x-1/2 flex flex-wrap items-center gap-4 px-4 py-2.5 rounded-xl border border-cyan-300/40 bg-slate-950/92 shadow-2xl max-w-[94vw]">
          <div className="text-xs font-black text-cyan-200 whitespace-nowrap">
            {isAr ? CONTROL_WIDGET_LABELS[selected].ar : CONTROL_WIDGET_LABELS[selected].en}
          </div>
          <label className="flex items-center gap-2 text-[11px] font-bold text-slate-200">
            <span>{isAr ? 'الحجم' : 'Size'}</span>
            <input
              type="range"
              min={70}
              max={140}
              value={Math.round(cur.scale * 100)}
              onChange={(e) => updateSelected({ scale: Number(e.target.value) / 100 })}
              className="w-24 accent-cyan-400"
            />
            <span className="tabular-nums w-9 text-cyan-300">{Math.round(cur.scale * 100)}%</span>
          </label>
          <label className="flex items-center gap-2 text-[11px] font-bold text-slate-200">
            <span>{isAr ? 'الشفافية' : 'Opacity'}</span>
            <input
              type="range"
              min={35}
              max={100}
              value={Math.round(cur.opacity * 100)}
              onChange={(e) => updateSelected({ opacity: Number(e.target.value) / 100 })}
              className="w-24 accent-emerald-400"
            />
            <span className="tabular-nums w-9 text-emerald-300">{Math.round(cur.opacity * 100)}%</span>
          </label>
          <button
            type="button"
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                [selected]: { ...DEFAULT_CONTROLS_LAYOUT[selected] },
              }))
            }
            className="text-[10px] font-bold px-2 py-1 rounded border border-white/20 text-slate-300 hover:bg-white/10 cursor-pointer"
          >
            {isAr ? 'استعادة الزر' : 'Reset btn'}
          </button>
        </div>

        {/* Draggable Control Widgets */}
        {WIDGET_IDS.map((id) => {
          const anchor = DEFAULT_ANCHORS[id];
          const w = draft[id];
          const isSel = selected === id;
          return (
            <button
              key={id}
              type="button"
              onPointerDown={(e) => handlePointerDown(id, e)}
              onPointerMove={(e) => handlePointerMove(id, e)}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 flex items-center justify-center text-center text-[10px] font-black text-white shadow-xl cursor-grab active:cursor-grabbing ${
                isSel ? 'border-amber-300 ring-4 ring-amber-300/35 z-20' : 'border-white/55 z-10'
              }`}
              style={{
                left: `${(anchor.leftPct + w.offsetX * 100).toFixed(2)}%`,
                top: `${(anchor.topPct + w.offsetY * 100).toFixed(2)}%`,
                width: `${anchor.size}px`,
                height: `${anchor.size}px`,
                backgroundColor: anchor.color,
                transform: `translate(-50%, -50%) scale(${w.scale})`,
                opacity: w.opacity,
                touchAction: 'none',
              }}
            >
              <span className="px-1 leading-tight pointer-events-none">
                {isAr ? CONTROL_WIDGET_LABELS[id].ar : CONTROL_WIDGET_LABELS[id].en}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
