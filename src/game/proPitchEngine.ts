export type CommentaryIntensity = 'NORMAL' | 'HIGH' | 'EPIC';
export type PitchScalePreset = 'STANDARD' | 'GRAND_PES' | 'MEGA_ARENA';

export interface ProPitchEngineConfig {
  /** Multiplier for how far the ball separates ahead of feet during dribbling (0.85..1.85) */
  dribbleSeparationScale: number;
  /** Momentum / turning inertia weight (0.7..1.5) */
  inertiaWeight: number;
  /** Intensity of 3D goal net billow & wave ripple when scoring (0.6..2.0) */
  netRippleIntensity: number;
  /** Seconds spent on Goal-Net Impact Camera so the player sees the ball ripple the net (0.5..1.5) */
  netCameraFocusSec: number;
  /** Enable stadium fireworks, confetti, pulsing spotlights & flares on goals */
  goalFireworksEnabled: boolean;
  /** Dramatic Arabic commentary intensity (Chawali-inspired energy) */
  chawaliCommentaryIntensity: CommentaryIntensity;
  /** Goalkeeper shot-stopping ability multiplier (0.8..1.35) */
  gkAbilityScale: number;
  /** Corner-kick curve whip & aerial danger boost (0.8..1.5) */
  cornerWhipBonus: number;
  /** Render resolution DPR multiplier cap (0.85..2.0) */
  renderQualityScale: number;
  /** Enlarged pitch preset */
  pitchScalePreset: PitchScalePreset;
  /** Show live PES-style dribble physics feel indicator on first touch */
  pesDribblePhysicsEnabled: boolean;
  /** Custom engine active flag */
  engineVersion: string;
}

export const ENGINE_CONFIG_KEY = 'propitch_custom_engine_v1';

export const DEFAULT_ENGINE_CONFIG: ProPitchEngineConfig = {
  dribbleSeparationScale: 1.36,
  inertiaWeight: 1.16,
  netRippleIntensity: 1.5,
  netCameraFocusSec: 0.92,
  goalFireworksEnabled: true,
  chawaliCommentaryIntensity: 'EPIC',
  gkAbilityScale: 1.12,
  cornerWhipBonus: 1.2,
  renderQualityScale: 1.5,
  pitchScalePreset: 'GRAND_PES',
  pesDribblePhysicsEnabled: true,
  engineVersion: 'PRO-ENGINE 2.7',
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function sanitizeEngineConfig(raw?: Partial<ProPitchEngineConfig> | null): ProPitchEngineConfig {
  const c = raw ?? {};
  const intensity: CommentaryIntensity =
    c.chawaliCommentaryIntensity === 'NORMAL' ||
    c.chawaliCommentaryIntensity === 'HIGH' ||
    c.chawaliCommentaryIntensity === 'EPIC'
      ? c.chawaliCommentaryIntensity
      : DEFAULT_ENGINE_CONFIG.chawaliCommentaryIntensity;
  const preset: PitchScalePreset =
    c.pitchScalePreset === 'STANDARD' ||
    c.pitchScalePreset === 'GRAND_PES' ||
    c.pitchScalePreset === 'MEGA_ARENA'
      ? c.pitchScalePreset
      : DEFAULT_ENGINE_CONFIG.pitchScalePreset;

  return {
    dribbleSeparationScale: Number(
      clamp(Number(c.dribbleSeparationScale ?? DEFAULT_ENGINE_CONFIG.dribbleSeparationScale), 0.85, 1.85).toFixed(2),
    ),
    inertiaWeight: Number(
      clamp(Number(c.inertiaWeight ?? DEFAULT_ENGINE_CONFIG.inertiaWeight), 0.7, 1.5).toFixed(2),
    ),
    netRippleIntensity: Number(
      clamp(Number(c.netRippleIntensity ?? DEFAULT_ENGINE_CONFIG.netRippleIntensity), 0.6, 2.0).toFixed(2),
    ),
    netCameraFocusSec: Number(
      clamp(Number(c.netCameraFocusSec ?? DEFAULT_ENGINE_CONFIG.netCameraFocusSec), 0.5, 1.5).toFixed(2),
    ),
    goalFireworksEnabled:
      typeof c.goalFireworksEnabled === 'boolean'
        ? c.goalFireworksEnabled
        : DEFAULT_ENGINE_CONFIG.goalFireworksEnabled,
    chawaliCommentaryIntensity: intensity,
    gkAbilityScale: Number(
      clamp(Number(c.gkAbilityScale ?? DEFAULT_ENGINE_CONFIG.gkAbilityScale), 0.8, 1.35).toFixed(2),
    ),
    cornerWhipBonus: Number(
      clamp(Number(c.cornerWhipBonus ?? DEFAULT_ENGINE_CONFIG.cornerWhipBonus), 0.8, 1.5).toFixed(2),
    ),
    renderQualityScale: Number(
      clamp(Number(c.renderQualityScale ?? DEFAULT_ENGINE_CONFIG.renderQualityScale), 0.85, 2.0).toFixed(2),
    ),
    pitchScalePreset: preset,
    pesDribblePhysicsEnabled:
      typeof c.pesDribblePhysicsEnabled === 'boolean'
        ? c.pesDribblePhysicsEnabled
        : DEFAULT_ENGINE_CONFIG.pesDribblePhysicsEnabled,
    engineVersion: 'PRO-ENGINE 2.7',
  };
}

let memoryConfig: ProPitchEngineConfig = { ...DEFAULT_ENGINE_CONFIG };

export function loadProPitchEngineConfig(): ProPitchEngineConfig {
  try {
    if (typeof localStorage === 'undefined') return { ...memoryConfig };
    const raw = localStorage.getItem(ENGINE_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_ENGINE_CONFIG };
    memoryConfig = sanitizeEngineConfig(JSON.parse(raw) as Partial<ProPitchEngineConfig>);
    return { ...memoryConfig };
  } catch {
    return { ...DEFAULT_ENGINE_CONFIG };
  }
}

export function getActiveEngineConfig(): ProPitchEngineConfig {
  return memoryConfig;
}

export function saveProPitchEngineConfig(next: Partial<ProPitchEngineConfig>): ProPitchEngineConfig {
  memoryConfig = sanitizeEngineConfig({ ...memoryConfig, ...next });
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ENGINE_CONFIG_KEY, JSON.stringify(memoryConfig));
    }
  } catch {
    // ignore storage quota errors
  }
  return { ...memoryConfig };
}

export function resetProPitchEngineConfig(): ProPitchEngineConfig {
  memoryConfig = { ...DEFAULT_ENGINE_CONFIG };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(ENGINE_CONFIG_KEY);
    }
  } catch {
    // ignore
  }
  return { ...memoryConfig };
}

export interface EngineDiagnosticItem {
  id: string;
  labelAr: string;
  labelEn: string;
  status: 'OK' | 'WARN';
  detailAr: string;
  detailEn: string;
}

export function runEngineDiagnostics(cfg: ProPitchEngineConfig): EngineDiagnosticItem[] {
  return [
    {
      id: 'dribble_sep',
      labelAr: 'فصل الكرة عن القدم (PES Physics)',
      labelEn: 'Ball-to-Foot Separation',
      status: cfg.dribbleSeparationScale >= 1.15 ? 'OK' : 'WARN',
      detailAr:
        cfg.dribbleSeparationScale >= 1.15
          ? `نشط (${cfg.dribbleSeparationScale}x) — كرة حرة غير ملتصقة`
          : 'قيمة منخفضة قد تجعل الكرة ملتصقة بالقدم',
      detailEn: `Active (${cfg.dribbleSeparationScale}x) — unattached touch pocket`,
    },
    {
      id: 'gk_core',
      labelAr: 'ذكاء وتمركز الحارس (Anti-Tunneling)',
      labelEn: 'Goalkeeper Swept Save Core',
      status: cfg.gkAbilityScale >= 0.95 ? 'OK' : 'WARN',
      detailAr: `قدرة الحارس ${Math.round(cfg.gkAbilityScale * 100)}% مع فحص مستمر لمنع اختراق الكرة`,
      detailEn: `GK rating ${Math.round(cfg.gkAbilityScale * 100)}% with swept anti-tunneling`,
    },
    {
      id: 'net_anim',
      labelAr: 'انيميشن الشباك وكاميرا الهدف',
      labelEn: '3D Net Ripple & Goal Cam',
      status: 'OK',
      detailAr: `تموج الشباك ${cfg.netRippleIntensity}x · تركيز ${cfg.netCameraFocusSec}ث`,
      detailEn: `Ripple ${cfg.netRippleIntensity}x · Focus ${cfg.netCameraFocusSec}s`,
    },
    {
      id: 'celebration_fx',
      labelAr: 'احتفالات الأهداف البصرية والصوتية',
      labelEn: 'Goal Fireworks & Audio FX',
      status: cfg.goalFireworksEnabled ? 'OK' : 'WARN',
      detailAr: cfg.goalFireworksEnabled
        ? 'ألعاب نارية + أضواء + أبواق + هتافات مفعّلة'
        : 'موقوف حالياً — يمكنك تفعيله من المحرك',
      detailEn: cfg.goalFireworksEnabled
        ? 'Fireworks + Spotlights + Horns + Chants active'
        : 'Currently disabled',
    },
    {
      id: 'render_dpr',
      labelAr: 'جودة الصورة والملعب الموسع',
      labelEn: 'Render Quality & Pitch Scale',
      status: cfg.renderQualityScale >= 1.25 ? 'OK' : 'WARN',
      detailAr: `دقة ${cfg.renderQualityScale}x · ملعب ${cfg.pitchScalePreset === 'MEGA_ARENA' ? 'ضخم جداً' : cfg.pitchScalePreset === 'GRAND_PES' ? 'واسع احترافي' : 'قياسي'}`,
      detailEn: `DPR ${cfg.renderQualityScale}x · ${cfg.pitchScalePreset}`,
    },
  ];
}

export const PES_GAMEPLAY_ANALYSIS_ITEMS = [
  {
    titleAr: 'كرة مستقلة وفصل واقعي عن القدم',
    titleEn: 'Unattached Ball Separation',
    descAr: 'اللمسة الأولى والركض السريع يدفعان الكرة أمام اللاعب لمسافة حقيقية تتغير حسب السرعة والمهارة والضغط الدفاعي.',
    descEn: 'First touch and sprint knocks push the ball ahead independently based on velocity, control, and pressure.',
  },
  {
    titleAr: 'قصور ذاتي ووزن للجسم عند الدوران',
    titleEn: 'Momentum & Turning Inertia',
    descAr: 'تغيير الاتجاه المفاجئ أثناء الركض يتطلب تثبيت القدم وامتصاص السرعة، مع أفضلية واضحة لأصحاب الرشاقة العالية.',
    descEn: 'Sharp cuts during sprint require deceleration and weight shifting, rewarding high-agility players.',
  },
  {
    titleAr: 'حماية الكرة وتجسيم الأجسام',
    titleEn: 'Shielding & Physical Duels',
    descAr: 'الجسم يعمل كحاجز بين المدافع والكرة أثناء الضغط مع احتساب الالتحام الكتف-لكتف بناءً على الوزن والتوازن.',
    descEn: 'Players automatically shield the ball away from pressing defenders with mass-based shoulder contact.',
  },
  {
    titleAr: 'ركنيات منحنية وحسم هوائي',
    titleEn: 'In-Swinging Corners & Aerial Duels',
    descAr: 'عرضيات الركنيات تقوس بواقعية نحو القائم القريب والبعيد مع توقيت ارتقاء رأسي يعتمد على الطول والقوة والقفز.',
    descEn: 'Curved corners whip into near/far post lanes with height, jumping, and timing driving aerial headers.',
  },
  {
    titleAr: 'كاميرات بث حقيقية وتركيز على الشباك',
    titleEn: 'Broadcast & Goal-Net Cameras',
    descAr: 'زاوية ديناميكية واسعة (PES Wide) مع انتقال تلقائي لكاميرا المرمى لمتابعة الكرة وهي تهز الشباك لحظة الهدف.',
    descEn: 'Wide broadcast angles transition to a tight Goal-Net cam to capture the ball rippling the mesh.',
  },
];
