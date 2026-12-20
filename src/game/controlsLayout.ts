export type ControlWidgetId =
  | 'joystick'
  | 'shoot'
  | 'pass'
  | 'through'
  | 'sprint'
  | 'skill'
  | 'switch';

export interface ControlWidgetLayout {
  /** Normalized horizontal offset from default viewport anchor (-0.45..0.45) */
  offsetX: number;
  /** Normalized vertical offset from default viewport anchor (-0.45..0.45) */
  offsetY: number;
  /** Scale multiplier (0.70 .. 1.40) */
  scale: number;
  /** Opacity multiplier (0.35 .. 1.00) */
  opacity: number;
}

export type ControlsLayoutConfig = Record<ControlWidgetId, ControlWidgetLayout>;

const STORAGE_KEY = 'cf_controls_layout_v1';

export const DEFAULT_CONTROLS_LAYOUT: ControlsLayoutConfig = {
  joystick: { offsetX: 0, offsetY: 0, scale: 1.0, opacity: 0.92 },
  shoot: { offsetX: 0, offsetY: 0, scale: 1.0, opacity: 0.95 },
  pass: { offsetX: 0, offsetY: 0, scale: 1.0, opacity: 0.92 },
  through: { offsetX: 0, offsetY: 0, scale: 1.0, opacity: 0.92 },
  sprint: { offsetX: 0, offsetY: 0, scale: 1.0, opacity: 0.92 },
  skill: { offsetX: 0, offsetY: 0, scale: 1.0, opacity: 0.90 },
  switch: { offsetX: 0, offsetY: 0, scale: 1.0, opacity: 0.90 },
};

export const CONTROL_WIDGET_LABELS: Record<ControlWidgetId, { en: string; ar: string }> = {
  joystick: { en: 'Joystick', ar: 'الجويستك' },
  shoot: { en: 'Shoot (↑↓←→)', ar: 'تسديد (↑↓←→)' },
  pass: { en: 'Pass / Press', ar: 'تمرير / ضغط' },
  through: { en: 'Through / Cross', ar: 'بينية / عرضية' },
  sprint: { en: 'Sprint', ar: 'سرعة' },
  skill: { en: 'Skill / Double', ar: 'مهارة' },
  switch: { en: 'Switch', ar: 'تبديل' },
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function sanitizeWidgetLayout(raw: Partial<ControlWidgetLayout> | undefined, fallback: ControlWidgetLayout): ControlWidgetLayout {
  return {
    offsetX: Number.isFinite(raw?.offsetX) ? clamp(raw!.offsetX!, -0.45, 0.45) : fallback.offsetX,
    offsetY: Number.isFinite(raw?.offsetY) ? clamp(raw!.offsetY!, -0.45, 0.45) : fallback.offsetY,
    scale: Number.isFinite(raw?.scale) ? clamp(raw!.scale!, 0.7, 1.4) : fallback.scale,
    opacity: Number.isFinite(raw?.opacity) ? clamp(raw!.opacity!, 0.35, 1.0) : fallback.opacity,
  };
}

export function cloneDefaultControlsLayout(): ControlsLayoutConfig {
  return {
    joystick: { ...DEFAULT_CONTROLS_LAYOUT.joystick },
    shoot: { ...DEFAULT_CONTROLS_LAYOUT.shoot },
    pass: { ...DEFAULT_CONTROLS_LAYOUT.pass },
    through: { ...DEFAULT_CONTROLS_LAYOUT.through },
    sprint: { ...DEFAULT_CONTROLS_LAYOUT.sprint },
    skill: { ...DEFAULT_CONTROLS_LAYOUT.skill },
    switch: { ...DEFAULT_CONTROLS_LAYOUT.switch },
  };
}

export function loadControlsLayout(): ControlsLayoutConfig {
  const base = cloneDefaultControlsLayout();
  if (typeof window === 'undefined' || !window.localStorage) return base;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Record<ControlWidgetId, Partial<ControlWidgetLayout>>>;
    (Object.keys(base) as ControlWidgetId[]).forEach((id) => {
      base[id] = sanitizeWidgetLayout(parsed[id], DEFAULT_CONTROLS_LAYOUT[id]);
    });
  } catch {
    return cloneDefaultControlsLayout();
  }
  return base;
}

export function saveControlsLayout(config: ControlsLayoutConfig): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const sanitized = cloneDefaultControlsLayout();
    (Object.keys(sanitized) as ControlWidgetId[]).forEach((id) => {
      sanitized[id] = sanitizeWidgetLayout(config[id], DEFAULT_CONTROLS_LAYOUT[id]);
    });
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function resetControlsLayout(): ControlsLayoutConfig {
  const fresh = cloneDefaultControlsLayout();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return fresh;
}
