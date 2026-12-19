import type { PlayerProfile, Rarity } from '../types/game';

/**
 * Curated FIFA-style Arcade Gameplay & Performance Profile.
 * Amplifies real player attribute differences (فرق الطاقات) so 94+ Legends
 * feel unmistakably faster, sharper, stronger, and more explosive than 70-rated players.
 */
export interface StatGapProfile {
  ovrNorm: number; // 0..1 across 60..99
  rarityBoost: number; // subtle elite signature edge
  paceMult: number; // top sprint speed multiplier
  accelMult: number; // explosive burst acceleration multiplier
  dribbleMult: number; // ball-glue speed & turn sharpness
  turnRateMult: number; // snappy cut responsiveness
  shotPowerMult: number; // thunderbolt shot velocity scaling
  shotCurveMult: number; // finesse/Magnus whip multiplier
  passSpeedMult: number; // laser-crisp pass velocity
  passDispersion: number; // lower = pin-point accuracy
  staminaDrainMult: number; // lower = lasts much longer
  tackleReachMult: number; // wider clean lunge/intercept window
  headerBoost: number; // vertical leap & header velocity
  firstTouchBoost: number; // crisp magnetic trap speed
  chipTouchMult: number; // cleaner lofted arc over rushing GK
  skillBurstMult: number; // speed boost coming out of skills
  tierLabel: 'ICON' | 'STAR' | 'PRO' | 'BASE';
}

const RARITY_EDGE: Record<Rarity, number> = {
  STANDARD: 0.0,
  ELITE: 0.025,
  EPIC: 0.055,
  LEGEND: 0.09,
};

function normAttr(value: number): number {
  return Math.max(0, Math.min(1, (value - 55) / 44));
}

export function computeStatGapProfile(profile: PlayerProfile): StatGapProfile {
  const { attrs, ovr, rarity, skills } = profile;
  const ovrNorm = normAttr(ovr);
  const pacN = normAttr(attrs.pac);
  const accN = normAttr(attrs.acc);
  const driN = normAttr(attrs.dri);
  const shoN = normAttr(attrs.sho);
  const curN = normAttr(attrs.cur);
  const pasN = normAttr(attrs.pas);
  const staN = normAttr(attrs.sta);
  const defN = normAttr(attrs.def);
  const phyN = normAttr(attrs.phy);
  const rBoost = RARITY_EDGE[rarity] ?? 0;

  const hasSpeedSkill = skills.includes('ONE_TOUCH_PASS') || skills.includes('FIRST_TIME_SHOT');
  const hasPowerSkill =
    skills.includes('DIPPING_SHOT') ||
    skills.includes('LONG_RANGE_SHOT') ||
    skills.includes('RISING_SHOT');

  // Noticeable, thrilling arcade separation between ratings (e.g. ~0.85x base vs ~1.28x legend!)
  const paceMult = 0.86 + pacN * 0.34 + rBoost * 0.7 + (hasSpeedSkill ? 0.035 : 0);
  const accelMult = 0.84 + accN * 0.42 + rBoost * 0.8;
  const dribbleMult = 0.86 + driN * 0.24 + rBoost * 0.45;
  const turnRateMult = 0.88 + driN * 0.38 + accN * 0.14;
  const shotPowerMult = 0.84 + shoN * 0.36 + rBoost * 0.65 + (hasPowerSkill ? 0.05 : 0);
  const shotCurveMult = 0.82 + curN * 0.46 + rBoost * 0.6;
  const passSpeedMult = 0.86 + pasN * 0.32 + rBoost * 0.5;
  const passDispersion = Math.max(0.008, (1 - pasN) * 0.075 * (1 - rBoost * 2.2));
  const staminaDrainMult = Math.max(0.55, 1.18 - staN * 0.46 - rBoost * 1.1);
  const tackleReachMult = 0.88 + defN * 0.24 + phyN * 0.14 + rBoost * 0.35;
  const headerBoost = 0.88 + phyN * 0.30 + rBoost * 0.45;
  const firstTouchBoost = 0.85 + driN * 0.28 + pasN * 0.12 + rBoost * 0.4;
  const chipTouchMult = 0.90 + curN * 0.22 + shoN * 0.10;
  const skillBurstMult = 0.92 + driN * 0.26 + accN * 0.12 + rBoost * 0.55;

  const tierLabel =
    rarity === 'LEGEND' || ovr >= 91
      ? 'ICON'
      : rarity === 'EPIC' || ovr >= 85
      ? 'STAR'
      : rarity === 'ELITE' || ovr >= 79
      ? 'PRO'
      : 'BASE';

  return {
    ovrNorm,
    rarityBoost: rBoost,
    paceMult,
    accelMult,
    dribbleMult,
    turnRateMult,
    shotPowerMult,
    shotCurveMult,
    passSpeedMult,
    passDispersion,
    staminaDrainMult,
    tackleReachMult,
    headerBoost,
    firstTouchBoost,
    chipTouchMult,
    skillBurstMult,
    tierLabel,
  };
}

export type ShotTimingGrade = 'GREEN_PERFECT' | 'YELLOW_GOOD' | 'EARLY' | 'NORMAL';

/** Evaluates FIFA-style timed finishing zone on the shot power bar */
export function evaluateShotTiming(power: number): ShotTimingGrade {
  // Sweet spot between 0.66 and 0.81 awards a golden/green perfect timed rocket!
  if (power >= 0.66 && power <= 0.81) return 'GREEN_PERFECT';
  if (power >= 0.52 && power < 0.66) return 'YELLOW_GOOD';
  if (power > 0.88) return 'EARLY';
  return 'NORMAL';
}

export interface ArcadeMatchState {
  homeMomentum: number; // 0..100
  awayMomentum: number; // 0..100
  homeFireTimer: number; // >0 = TEAM FIRE activated!
  awayFireTimer: number;
  homePassCombo: number;
  awayPassCombo: number;
  lastPassTeam: 'home' | 'away' | null;
  lastScorerCounts: Record<string, number>; // tracks braces / hat-tricks
  clutchAnnounced: boolean;
  woodworkHits: number;
  lastAnkleBreakerTimer: number;
  firstTouchBoostTimer: number;
  firstTouchBoostPlayerId: string | null;
  comboFlashTimer: number;
}

export function createArcadeMatchState(): ArcadeMatchState {
  return {
    homeMomentum: 15,
    awayMomentum: 15,
    homeFireTimer: 0,
    awayFireTimer: 0,
    homePassCombo: 0,
    awayPassCombo: 0,
    lastPassTeam: null,
    lastScorerCounts: {},
    clutchAnnounced: false,
    woodworkHits: 0,
    lastAnkleBreakerTimer: 0,
    firstTouchBoostTimer: 0,
    firstTouchBoostPlayerId: null,
    comboFlashTimer: 0,
  };
}

export function addTeamMomentum(
  state: ArcadeMatchState,
  team: 'home' | 'away',
  amount: number,
): boolean {
  let triggeredFire = false;
  if (team === 'home') {
    state.homeMomentum = Math.max(0, Math.min(100, state.homeMomentum + amount));
    if (state.homeMomentum >= 100 && state.homeFireTimer <= 0) {
      state.homeFireTimer = 18;
      state.homeMomentum = 40;
      triggeredFire = true;
    }
  } else {
    state.awayMomentum = Math.max(0, Math.min(100, state.awayMomentum + amount));
    if (state.awayMomentum >= 100 && state.awayFireTimer <= 0) {
      state.awayFireTimer = 18;
      state.awayMomentum = 40;
      triggeredFire = true;
    }
  }
  return triggeredFire;
}

export function registerArcadePass(
  state: ArcadeMatchState,
  team: 'home' | 'away',
): { combo: number; triggeredFire: boolean } {
  if (state.lastPassTeam !== team) {
    state.lastPassTeam = team;
    if (team === 'home') {
      state.homePassCombo = 1;
      state.awayPassCombo = 0;
    } else {
      state.awayPassCombo = 1;
      state.homePassCombo = 0;
    }
  } else {
    if (team === 'home') state.homePassCombo++;
    else state.awayPassCombo++;
  }
  const combo = team === 'home' ? state.homePassCombo : state.awayPassCombo;
  const triggeredFire = addTeamMomentum(state, team, combo >= 4 ? 7 : 4);
  return { combo, triggeredFire };
}

export function breakArcadePassCombo(state: ArcadeMatchState, team: 'home' | 'away'): void {
  if (team === 'home') state.homePassCombo = 0;
  else state.awayPassCombo = 0;
}

/**
 * Dynamic High-FPS Resolution Governor.
 * Smoothly adjusts WebGL pixelRatio to sustain crisp 60-120 FPS across mobile & desktop.
 */
export class DynamicFpsGovernor {
  private emaFps = 60;
  private adjustCooldown = 0;
  private currentRatio = 1.25;
  private targetMaxRatio = 1.5;
  private minRatio = 0.85;
  private particleBudgetScale = 1.0;
  private mode: 'AUTO' | 'SMOOTH' | 'BALANCED' | 'ULTRA' = 'AUTO';
  private activeTier: 'SMOOTH' | 'BALANCED' | 'ULTRA' = 'BALANCED';

  public configure(quality: 'AUTO' | 'SMOOTH' | 'BALANCED' | 'ULTRA', isSoftwareGl: boolean): number {
    this.mode = quality;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    if (isSoftwareGl) {
      this.targetMaxRatio = 1;
      this.minRatio = 0.8;
      this.currentRatio = 1;
      this.particleBudgetScale = 0.5;
      this.activeTier = 'SMOOTH';
      return 1;
    }
    if (quality === 'SMOOTH') {
      this.targetMaxRatio = Math.min(dpr, 1.0);
      this.minRatio = 0.78;
      this.particleBudgetScale = 0.65;
      this.activeTier = 'SMOOTH';
    } else if (quality === 'ULTRA') {
      this.targetMaxRatio = Math.min(dpr, 2.0);
      this.minRatio = 1.0;
      this.particleBudgetScale = 1.25;
      this.activeTier = 'ULTRA';
    } else if (quality === 'AUTO') {
      this.targetMaxRatio = Math.min(dpr, 1.75);
      this.minRatio = 0.8;
      this.particleBudgetScale = 1.05;
      this.activeTier = dpr >= 1.5 ? 'ULTRA' : 'BALANCED';
    } else {
      this.targetMaxRatio = Math.min(dpr, 1.35);
      this.minRatio = 0.85;
      this.particleBudgetScale = 1.0;
      this.activeTier = 'BALANCED';
    }
    this.currentRatio = Math.min(this.targetMaxRatio, Math.max(this.minRatio, this.currentRatio));
    return this.currentRatio;
  }

  public sample(rawDt: number): { ratio: number; tierChanged: boolean; tier: 'SMOOTH' | 'BALANCED' | 'ULTRA' } | null {
    const instFps = Math.min(144, Math.max(10, 1 / Math.max(0.006, rawDt)));
    this.emaFps = this.emaFps * 0.92 + instFps * 0.08;
    if (this.adjustCooldown > 0) {
      this.adjustCooldown -= rawDt;
      return null;
    }
    const prevTier = this.activeTier;
    let nextRatio: number | null = null;
    if (this.emaFps < 44 && this.currentRatio > this.minRatio + 0.05) {
      this.currentRatio = Math.max(this.minRatio, +(this.currentRatio - 0.12).toFixed(2));
      nextRatio = this.currentRatio;
    } else if (this.emaFps > 56 && this.currentRatio < this.targetMaxRatio - 0.05) {
      this.currentRatio = Math.min(this.targetMaxRatio, +(this.currentRatio + 0.1).toFixed(2));
      nextRatio = this.currentRatio;
    }
    if (this.mode === 'AUTO') {
      if (this.emaFps < 38) {
        this.activeTier = 'SMOOTH';
        this.particleBudgetScale = 0.65;
      } else if (this.emaFps < 52) {
        this.activeTier = 'BALANCED';
        this.particleBudgetScale = 0.95;
      } else if (this.emaFps >= 57) {
        this.activeTier = 'ULTRA';
        this.particleBudgetScale = 1.2;
      }
    }
    const tierChanged = prevTier !== this.activeTier;
    if (nextRatio !== null || tierChanged) {
      this.adjustCooldown = 2.2;
      return { ratio: this.currentRatio, tierChanged, tier: this.activeTier };
    }
    return null;
  }

  public getFps(): number {
    return Math.round(this.emaFps);
  }

  public getActiveTier(): 'SMOOTH' | 'BALANCED' | 'ULTRA' {
    return this.activeTier;
  }

  public getParticleScale(): number {
    return this.particleBudgetScale;
  }

  public getCurrentRatio(): number {
    return this.currentRatio;
  }
}

/** Registry of the 250 live arcade features active across gameplay, AI, audio, visuals, packs, live ops & performance */
export const ARCADE_FEATURE_COUNT = 250;
export const ARCADE_FEATURE_LIST: ReadonlyArray<{ id: number; category: string; ar: string; en: string }> = [
  { id: 1, category: 'ARCADE', ar: 'تسارع أركيدي فوري مثل فيفا', en: 'FIFA-Style Snappy Acceleration' },
  { id: 2, category: 'ARCADE', ar: 'تفاوت حقيقي وكبير بين طاقات اللاعبين', en: 'Amplified Stat-Gap Scaling' },
  { id: 3, category: 'ARCADE', ar: 'دفعة نادرة لبطاقات الإيبك والأساطير', en: 'Rarity Edge Bonus (EPIC/LEGEND)' },
  { id: 4, category: 'ARCADE', ar: 'توقيت التسديد الأخضر المثالي', en: 'Green-Timed Perfect Finish' },
  { id: 5, category: 'ARCADE', ar: 'عداد الزخم وحماس الفريق', en: 'Live Team Momentum Meter' },
  { id: 6, category: 'ARCADE', ar: 'وضع اشتعال الفريق (Team Fire)', en: 'Team Fire Surge Mode' },
  { id: 7, category: 'ARCADE', ar: 'كومبو التمريرات المتتالية (تيكي تاكا)', en: 'Tiki-Taka Pass Combo Chain' },
  { id: 8, category: 'ARCADE', ar: 'تسريع اللمسة الأولى عند الاستلام', en: 'First-Touch Turbo Boost' },
  { id: 9, category: 'ARCADE', ar: 'مراوغة كسر الكاحل بتبطيء المدافع', en: 'Ankle-Breaker Skill Stagger' },
  { id: 10, category: 'ARCADE', ar: 'انطلاقة سريعة بعد المهارة', en: 'Post-Skill Speed Burst' },
  { id: 11, category: 'ARCADE', ar: 'تفاوت حقيقي في صرف اللياقة حسب STA', en: 'True Stamina Drain Separation' },
  { id: 12, category: 'ARCADE', ar: 'تفاوت قوة التسديد الصاروخي حسب SHO', en: 'True Shot Power Gap' },
  { id: 13, category: 'ARCADE', ar: 'تفاوت التفاف الكرة المنحنية حسب CUR', en: 'True Magnus Curve Gap' },
  { id: 14, category: 'ARCADE', ar: 'تفاوت سرعة ودقة التمريرات حسب PAS', en: 'True Pass Velocity & Precision Gap' },
  { id: 15, category: 'ARCADE', ar: 'تفاوت مدى التدخل وقطع الكرة حسب DEF', en: 'True Tackle Reach Gap' },
  { id: 16, category: 'ARCADE', ar: 'تفاوت القفز والرأسية حسب PHY', en: 'True Header Power Gap' },
  { id: 17, category: 'ARCADE', ar: 'تفاوت التحكم والدوران حسب DRI', en: 'True Turn & Dribble Sharpness Gap' },
  { id: 18, category: 'ARCADE', ar: 'حماس الدقائق القاتلة (85+)', en: 'Clutch Final Minutes Surge' },
  { id: 19, category: 'ARCADE', ar: 'دفعة العودة بالنتيجة (Comeback)', en: 'Comeback Surge Bonus' },
  { id: 20, category: 'ARCADE', ar: 'تتبع الثنائية والهاتريك للهداف', en: 'Brace & Hat-Trick Tracker' },
  { id: 21, category: 'ARCADE', ar: 'تسديدة اللوب فوق الحارس (H)', en: 'Dedicated Chip Shot Over GK' },
  { id: 22, category: 'ARCADE', ar: 'تسديدة منحنية باللف (Z/سحب)', en: 'Curved Finesse Whip Shot' },
  { id: 23, category: 'ARCADE', ar: 'باور شوت صاروخي مع ارتجاج الشاشة', en: 'Thunderbolt Power Shot' },
  { id: 24, category: 'ARCADE', ar: 'عرضية عالية بسحب زر التمرير لأعلى', en: 'Swipe-Up Lofted Cross' },
  { id: 25, category: 'ARCADE', ar: 'تألق الهداف بعد الهدف (Hot Form)', en: 'Post-Goal Scorer Hot Form' },
  { id: 26, category: 'ARCADE', ar: 'استعادة لياقة فورية للهداف', en: 'Goal Celebration Stamina Surge' },
  { id: 27, category: 'ARCADE', ar: 'مضاعفة هالة الكرة النارية أثناء Fire', en: 'Fire-Mode Golden Ball Trail' },
  { id: 28, category: 'ARCADE', ar: 'انفجارات شرارات ذهبية للتسديد المثالي', en: 'Green-Timed Golden Sparks' },
  { id: 29, category: 'ARCADE', ar: 'زوم كاميرا سينمائي على الصواريخ', en: 'Dynamic Impact FOV Punch' },
  { id: 30, category: 'ARCADE', ar: 'توقف مجهري (Hitstop) لحظة الصدمة', en: 'Micro-Hitstop Impact Freeze' },
  { id: 31, category: 'AI', ar: 'عقل ذكاء اصطناعي خاص بالمهاجم', en: 'Dedicated Striker AI Brain' },
  { id: 32, category: 'AI', ar: 'عقل ذكاء اصطناعي خاص بلاعب الوسط', en: 'Dedicated Midfielder AI Brain' },
  { id: 33, category: 'AI', ar: 'عقل ذكاء اصطناعي خاص بالمدافع', en: 'Dedicated Defender AI Brain' },
  { id: 34, category: 'AI', ar: 'مستوى LEGEND فتاك فائق الذكاء', en: 'Lethal LEGEND Difficulty AI' },
  { id: 35, category: 'AI', ar: 'تبديل تكتيكات حي داخل المباراة', en: 'Live In-Match Tactic Switcher' },
  { id: 36, category: 'AI', ar: 'قفز حائط الصد أثناء الركلات الحرة', en: 'Jumping Free-Kick Wall' },
  { id: 37, category: 'AI', ar: 'تقدّم الحارس الذكي ومواجهات 1v1', en: 'Smart 1v1 Goalkeeper Rushing' },
  { id: 38, category: 'AI', ar: 'توقيت ذكي للتسلل والانطلاقات الخلفية', en: 'Timed Runs Behind Defense' },
  { id: 39, category: 'AUDIO', ar: 'تعليق بصوت رجل احترافي حماسي', en: 'Male Broadcast Voice Commentary' },
  { id: 40, category: 'AUDIO', ar: 'اختيار ذكي لأفضل صوت رجالي عربي/إنجليزي', en: 'Smart Male Voice Auto-Selection' },
  { id: 41, category: 'AUDIO', ar: 'أكثر من 75 جملة تعليق عربية وإنجليزية', en: '75+ Arabic & English Commentary Lines' },
  { id: 42, category: 'AUDIO', ar: 'نغمة رنين للتسديد الأخضر المثالي', en: 'Green-Timed Strike Audio Chime' },
  { id: 43, category: 'AUDIO', ar: 'صوت شهقة الجمهور في العارضة والضائع', en: 'Near-Miss Crowd Gasp SFX' },
  { id: 44, category: 'AUDIO', ar: 'نغمة تصاعدية مع كومبو التمريرات', en: 'Rising Pass-Combo Audio Ping' },
  { id: 45, category: 'AUDIO', ar: 'نبضة حماس عند تفعيل وضع Fire', en: 'Team Fire Bass Surge SFX' },
  { id: 46, category: 'AUDIO', ar: 'صوت مهارة مراوغة خاطف', en: 'Skill Move Whoosh SFX' },
  { id: 47, category: 'FPS', ar: 'حاكم فريمات ذكي تلقائي (60-120 FPS)', en: 'Adaptive Dynamic FPS Governor' },
  { id: 48, category: 'FPS', ar: 'اختيار جودة الرسومات (سلس/متوازن/فائق)', en: 'Graphics & FPS Quality Modes' },
  { id: 49, category: 'FPS', ar: 'ضبط دقة الظلال حسب الأداء', en: 'Smart Shadow Map Optimization' },
  { id: 50, category: 'FPS', ar: 'إدارة ذكية لعدد الجزيئات والمؤثرات', en: 'Adaptive Particle Budget Scaling' },
  { id: 51, category: 'FPS', ar: 'خفض حمل إعادة رسم الواجهة (React)', en: 'Throttled HUD Snapshot Pacing' },
  { id: 52, category: 'FPS', ar: 'توفير الذاكرة بإعادة تدوير الكائنات', en: 'Zero-GC Pooled Particle Meshes' },
  { id: 53, category: 'PACKS', ar: 'مشهد سينمائي كامل لفتح الباكات', en: 'Cinematic Pack Walkout Reveal' },
  { id: 54, category: 'PACKS', ar: 'أضواء كاشفة متغيرة حسب الندرة', en: 'Rarity-Colored Stadium Spotlights' },
  { id: 55, category: 'PACKS', ar: 'عداد ضمان حقيقي لكل 5 باكات', en: 'Genuine 5-Pack Pity Guarantee' },
  { id: 56, category: 'UI', ar: 'شريط زخم الفريق الحي المدمج', en: 'Compact Live Momentum Gauge' },
  { id: 57, category: 'UI', ar: 'شارة كومبو التمريرات (3x+)', en: 'Tiki-Taka Combo Counter Flash' },
  { id: 58, category: 'UI', ar: 'مؤشر الأخضر المثالي على شريط القوة', en: 'Green Sweet-Spot Shot Power Bar' },
  { id: 59, category: 'ARCADE', ar: 'تسديدة مقصية خلفية أكروباتية (V)', en: 'Overhead Bicycle Kick Shot (V)' },
  { id: 60, category: 'ARCADE', ar: 'تسديدة طائرة (Volley) ورأسية طائرة', en: 'Acrobatic Volley & Diving Header' },
  { id: 61, category: 'ARCADE', ar: 'تمويه التسديدة لخداع المدافعين', en: 'Fake Shot Cut & Defender Feint' },
  { id: 62, category: 'ARCADE', ar: 'تمريرة بالكعب الفنية التلقائية', en: 'Flair Backheel Pass' },
  { id: 63, category: 'ARCADE', ar: 'عرضية أرضية سريعة أمام المرمى (C+I)', en: 'Low Driven Cutback Cross' },
  { id: 64, category: 'ARCADE', ar: 'تسديدة تريفيلا بوجه القدم الخارجي', en: 'Outside-Foot Trivela Curl' },
  { id: 65, category: 'AI', ar: 'مصيدة التسلل الفورية بالضغط على (4)', en: 'Live Offside Trap Surge (4)' },
  { id: 66, category: 'UI', ar: 'تبديل تكتيك فوري بالأرقام (1-3)', en: 'Quick Tactic Hotkeys (1-3)' },
  { id: 67, category: 'ARCADE', ar: 'حركة بطيئة سينمائية للحظات المقصية', en: 'Dramatic Slow-Mo Impact Pulse' },
  { id: 68, category: 'FX', ar: 'موجة صدمة ثلاثية الأبعاد عند الضربات', en: '3D Expanding Impact Shockwave Ring' },
  { id: 69, category: 'STADIUM', ar: '6 ملاعب حقيقية عالمية بتفاصيلها المعمارية', en: '6 Iconic Real-World 3D Stadiums' },
  { id: 70, category: 'STADIUM', ar: 'قوس ويمبلي وأبراج سان سيرو الحلزونية', en: 'Wembley Arch & San Siro Spiral Towers' },
  { id: 71, category: 'STADIUM', ar: 'شاشات عرض عملاقة داخل الملاعب', en: 'End-Stand Giant Jumbotron Screens' },
  { id: 72, category: 'STADIUM', ar: 'رفرفة رايات الركنية مع الرياح', en: 'Wind-Animated Corner Flags' },
  { id: 73, category: 'ANIM', ar: '7 أنيميشنات مخصصة للحارس (طيران علوي/أرضي/إغلاق)', en: '7 Custom Goalkeeper Animations' },
  { id: 74, category: 'ANIM', ar: 'وضعية الحارس المستعد والمتحفز 1v1', en: 'GK Ready Crouch & Starfish Rush' },
  { id: 75, category: 'ANIM', ar: 'وضعية حماية الكرة والتضييق الدفاعي', en: 'Shielding & Defensive Jockey Postures' },
  { id: 76, category: 'ANIM', ar: 'وضعية الإرهاق والتنفس عند نقص اللياقة', en: 'Fatigued Breathing Stance (<30 STA)' },
  { id: 77, category: 'MOBILE', ar: 'شريط قوة ورادار مصغر خاص بالموبايل', en: 'Mobile Power Bar & Compact Radar' },
  { id: 78, category: 'MOBILE', ar: 'اهتزاز لمسي (Haptics) للأهداف والمقصيات', en: 'Mobile Haptic Feedback Pulses' },
  { id: 79, category: 'FPV', ar: 'منظور الشخص الأول الكامل في مباريات 11 ضد 11', en: 'Full First-Person Camera Option (11v11)' },
  { id: 80, category: 'FPV', ar: 'اهتزاز رأس طبيعي مع سرعة الجري', en: 'Natural FPV Sprint Head-Bob' },
  { id: 81, category: 'FPV', ar: 'حركة نظر ذكية نحو الكرة أثناء الهجوم', en: 'Smart Ball-Tracking Eye Gaze' },
  { id: 82, category: 'FPV', ar: 'إخفاء رأس اللاعب تلقائياً لمنع حجب الرؤية', en: 'Auto-Hidden Active Player Head Mesh' },
  { id: 83, category: 'FPV', ar: 'تحكم حركة نسبي مع اتجاه الكاميرا في FPV', en: 'Camera-Relative FPV Strafe Controls' },
  { id: 84, category: 'FPV', ar: 'اتساع مجال الرؤية (FOV) عند السرعة القصوى', en: 'Dynamic FPV Sprint FOV Boost' },
  { id: 85, category: 'FPV', ar: 'هبوط الكاميرا الواقعي عند الزحلقة والتسديد', en: 'FPV Slide & Shot Follow-Through Dip' },
  { id: 86, category: 'FPV', ar: 'زر تبديل فوري بين FPV وباقي الكاميرات', en: 'Instant HUD FPV Camera Toggle' },
  { id: 87, category: 'CROWD', ar: 'بوق الأهداف النحاسي العالمي بالمدرجات', en: 'Stadium Brass Goal Horn Fanfare' },
  { id: 88, category: 'CROWD', ar: 'هتافات جماهير الأولتراس عند تسجيل الأهداف', en: 'Post-Goal Ultras Choir Chants' },
  { id: 89, category: 'CROWD', ar: 'هتاف أوليه أوليه عند كومبو 4 تمريرات', en: 'Olé-Olé Tiki-Taka Crowd Chants' },
  { id: 90, category: 'CROWD', ar: 'طبول تشجيع وتصفيق إيقاعي حيّ', en: 'Live Ultras Drum & Clap Pulses' },
  { id: 91, category: 'CROWD', ar: 'موجة صخب متصاعدة عند اقتراب الهجمة من الصندوق', en: 'Attack-Wave Rising Crowd Swell' },
  { id: 92, category: 'CROWD', ar: 'صفير واستهجان جماهيري على الأخطاء والبطاقات', en: 'Foul & Card Crowd Jeer SFX' },
  { id: 93, category: 'CROWD', ar: 'تحكم مستقل في تفعيل أو كتم هتافات الجمهور', en: 'Crowd Chants Toggle Setting' },
  { id: 94, category: 'CROWD', ar: 'معدل إثارة جمهور متغير ديناميكياً مع النتيجة', en: 'Dynamic Tension-Linked Crowd Filter' },
  { id: 95, category: 'AUDIO', ar: 'معاينة فورية لصوت المعلّق من الإعدادات', en: 'Instant Commentary Voice Preview' },
  { id: 96, category: 'AUDIO', ar: 'تغيير لغة التعليق تلقائياً بين العربية والإنجليزية', en: 'Auto AR/EN Broadcast Language Sync' },
  { id: 97, category: 'AUDIO', ar: 'إيقاع ونبرة حماسية مضاعفة عند الأهداف', en: 'Dynamic Goal Commentary Pitch Surge' },
  { id: 98, category: 'AUDIO', ar: 'تعليق خاص عند تفعيل منظور الشخص الأول', en: 'Dedicated First-Person Camera Callout' },
  { id: 99, category: 'SET_PIECES', ar: 'شريط التوجيه الأزرق ثلاثي الأبعاد على طريقة بيس 2027', en: 'PES 2027 Blue 3D Trajectory Ribbon' },
  { id: 100, category: 'SET_PIECES', ar: 'نقاط مسار متحركة وحلقة هدف زرقاء على المرمى', en: 'Animated Aim Dots & Goal Bullseye Ring' },
  { id: 101, category: 'SET_PIECES', ar: 'سحب 4 اتجاهات على زر التسديد والملعب', en: '4-Way Pitch & Shoot Swipe Controls' },
  { id: 102, category: 'SET_PIECES', ar: 'لوب علوي بالسحب لأعلى وأرضية صاروخية لأسفل', en: 'Swipe-Up Chip & Swipe-Down Driven' },
  { id: 103, category: 'SET_PIECES', ar: 'التفاف الكرة يميناً ويساراً في الركلات الحرة', en: 'Free-Kick Left/Right Curve Control' },
  { id: 104, category: 'SET_PIECES', ar: 'تسديدة مذهلة (Stunning Shot) بشحن أزرق وبنفسجي', en: 'Stunning Shot Overdrive (86-100%)' },
  { id: 105, category: 'SET_PIECES', ar: 'لعب ركلات الجزاء بتوجيه بشري كامل (بانينكا/زاوية)', en: 'Full Manual Human Penalty Kicks' },
  { id: 106, category: 'SET_PIECES', ar: 'أزرار تسديد جاهزة سريعة (مقوّسة/أرضية/لوب/مذهلة)', en: 'One-Tap Set-Piece Style Presets' },
  { id: 107, category: 'ONLINE', ar: 'فرند ماتش حقيقي عبر WebSocket أونلاين', en: 'Real-Time Online WebSocket Friend Match' },
  { id: 108, category: 'ONLINE', ar: 'إنشاء غرفة بكود دعوة فريد ومشاركة الرابط', en: 'Room Codes & Shareable Invite Links' },
  { id: 109, category: 'ONLINE', ar: 'قائمة تصفح الغرف المفتوحة للانضمام السريع', en: 'Live Public Open Rooms Browser' },
  { id: 110, category: 'ONLINE', ar: 'قياس حيّ للبنق (Ping ms) داخل اللوبي والمباراة', en: 'Live Ping Latency Meter (ms)' },
  { id: 111, category: 'ONLINE', ar: 'إرسال إيموتات تفاعلية فورية للمنافس', en: 'Live In-Match Emote Reactions' },
  { id: 112, category: 'ONLINE', ar: 'إعادة الاتصال التلقائي ومزامنة Host/Guest', en: 'Auto-Reconnect Host-Authoritative Sync' },
  { id: 113, category: 'ONLINE', ar: 'تحقق وأمان كامل لمدخلات اللاعبين في السيرفر', en: 'Server-Side Input Clamping & Rate Limits' },
  { id: 114, category: 'SQUAD', ar: 'تشكيلة مصغّرة احترافية على طريقة بيس بخلفية ملعب', en: 'Compact PES Pitch Formation Layout' },
  { id: 115, category: 'SQUAD', ar: 'أيقونة تبديلات صغيرة تفتح درج الاحتياط', en: 'Compact Substitutions Icon & Bench Drawer' },
  { id: 116, category: 'SQUAD', ar: 'سحب وإفلات حقيقي للاعبي الاحتياط داخل التشكيلة', en: 'Drag-and-Drop Bench-to-Pitch Swapping' },
  { id: 117, category: 'SQUAD', ar: 'دعم السحب باللمس على الموبايل والماوس للكمبيوتر', en: 'Touch & Pointer Drag-Swap Support' },
  { id: 118, category: 'SQUAD', ar: 'أيقونة تبديلات سريعة داخل المباراة نفسها', en: 'In-Match Quick Sub Icon Drawer' },
  { id: 119, category: 'REWARDS', ar: 'قائمة مكافآت مستقلة تماماً عن الشاشة الرئيسية', en: 'Dedicated Standalone Rewards Menu' },
  { id: 120, category: 'REWARDS', ar: 'مكافأة دخول يومي 7 أيام متتالية مع باكات', en: '7-Day Login Bonus Calendar' },
  { id: 121, category: 'REWARDS', ar: 'عجلة حظ يومية بكوينز وبطاقات نجوم', en: 'Daily Lucky Spin Wheel' },
  { id: 122, category: 'REWARDS', ar: 'مهام موسمية متابعة تلقائياً وجوائز GP وكوينز', en: 'Auto-Tracked Season Missions & Pass' },
  { id: 123, category: 'UI', ar: 'واجهة رئيسية نقية بخلفية ملعب وبدون زحمة أطوار', en: 'Clean Stadium Main Menu (Modes Separated)' },
  { id: 124, category: 'UI', ar: 'محرك بحث وتصنيف فوري لجميع الـ 225 ميزة', en: 'Searchable 225-Feature Catalog Browser' },
  { id: 125, category: 'UI', ar: 'إصلاح مزامنة استحواذ الضيف والركلات الثابتة أونلاين', en: 'Guest Possession & Set-Piece HUD Sync' },
  { id: 126, category: 'GAMEPLAY', ar: 'جعل وضع 11 ضد 11 هو الوضع الأساسي الافتراضي', en: '11v11 Default Primary Match Mode' },
  { id: 127, category: 'GAMEPLAY', ar: 'دوران ومراوغة فائقة الاستجابة حسب مهارة DRI', en: 'Agile DRI-Scaled Cut & Pivot Turns' },
  { id: 128, category: 'GAMEPLAY', ar: 'تحسين تسريع اللمسة الأولى عند استلام التمريرة', en: 'Upgraded 11% First-Touch Cushion Turbo' },
  { id: 129, category: 'GAMEPLAY', ar: 'تحكم أضيق وأسلس بالكرة أثناء الجري السريع', en: 'Tighter High-Speed Dribble Glue' },
  { id: 130, category: 'GAMEPLAY', ar: 'مثلثات تمرير أوسع وأذكى في وسط ملعب 11v11', en: 'Smarter 11v11 Midfield Passing Triangles' },
  { id: 131, category: 'GAMEPLAY', ar: 'انطلاقات هجومية قطرية أسرع للاعبي الوسط', en: 'Dynamic Midfielder Forward Support Runs' },
  { id: 132, category: 'GAMEPLAY', ar: 'تحسين استجابة التحكم بالكرة القريبة (Close Control)', en: 'Refined Close-Control Shield Speed' },
  { id: 133, category: 'PACKS', ar: 'تفتيح الباكات داخل ملعب ثلاثي الأبعاد حقيقي', en: 'Full 3D Stadium Pitch Pack Walkout' },
  { id: 134, category: 'PACKS', ar: 'أنيميشن بطيء وسينمائي مثير أثناء كشف اللاعب', en: 'Slow-Motion Cinematic Reveal Pacing' },
  { id: 135, category: 'PACKS', ar: 'إضاءة كاشفة وحلقات أرضية متغيرة حسب الندرة', en: 'Rarity Volumetric Spotlights & Turf Halo' },
  { id: 136, category: 'PACKS', ar: 'مرمى ثلاثي الأبعاد وشبكة واقعية خلف اللاعب', en: '3D Stadium Goal & Net Walkout Backdrop' },
  { id: 137, category: 'PACKS', ar: 'تنطيط الكرة بالقدمين والركبة عند ظهور اللاعب', en: 'Outfield Foot & Knee Ball Juggling' },
  { id: 138, category: 'PACKS', ar: 'مهارة الدوران 360° (روليت مارسيليا) في الاستعراض', en: '360° Marseille Roulette Walkout Skill' },
  { id: 139, category: 'PACKS', ar: 'مهارة رينبو فليك عالية فوق الرأس مع شرارات', en: 'Rainbow Flick Aerial Skill & Sparks' },
  { id: 140, category: 'PACKS', ar: 'احتفالية تحية الجمهور بعد استعراض المهارات', en: 'Post-Skill Crowd Salute Celebration' },
  { id: 141, category: 'PACKS', ar: '3 تصديات طائرة حقيقية للحارس عند خروجه من الباك', en: '3 Dramatic Slow-Mo GK Diving Saves' },
  { id: 142, category: 'PACKS', ar: 'تصدّي الزاوية العليا اليسرى بارتماء كامل', en: 'GK Top-Left Aerial Parry Save' },
  { id: 143, category: 'PACKS', ar: 'تصدّي أرضي ممتد للزاوية اليمنى', en: 'GK Low-Corner Extension Save' },
  { id: 144, category: 'PACKS', ar: 'قفزة أسطورية لإبعاد تسديدة منتصف العارضة', en: 'GK Overhead Crossbar Tip Save' },
  { id: 145, category: 'PACKS', ar: 'مؤثرات صوتية وشرارات متزامنة مع كل تصدّي للحارس', en: 'Synced Glove-Save Impact SFX & Sparks' },
  { id: 146, category: 'PACKS', ar: 'كاميرا سينمائية دوّارة ببطء حول النجم في الملعب', en: 'Slow Orbiting Hero Walkout Camera' },
  { id: 147, category: 'PACKS', ar: 'باك كشاف النجوم قابل للشراء بالـ GP', en: 'GP-Purchasable Star Scout Player Pack' },
  { id: 148, category: 'COACHES', ar: 'قسم باكات المدربين المستقل بالكوينز والـ GP', en: 'Dedicated Coach & Manager Pack Arena' },
  { id: 149, category: 'COACHES', ar: 'توسيع القائمة إلى 10 مدربين عالميين بتكتيكاتهم', en: '10 Iconic World-Class Tactical Managers' },
  { id: 150, category: 'COACHES', ar: 'عرض دخول المدرب بالبدلة واللوح التكتيكي في الملعب', en: '3D Suited Manager Touchline Walkout' },
  { id: 151, category: 'COACHES', ar: 'شراء المدربين مباشرة بالـ GP وتعيينهم فوراً', en: 'Direct GP Manager Signing & Equip' },
  { id: 152, category: 'COACHES', ar: 'تعويض GP تلقائي عند ظهور مدرب مكرر', en: 'Automatic GP Duplicate Coach Refund' },
  { id: 153, category: 'COACHES', ar: 'نظام ملكية المدربين وحفظهم الدائم في الحساب', en: 'Persistent Manager Ownership Roster' },
  { id: 154, category: 'MARKET', ar: 'سوق شراء اللاعبين الفرديين مباشرة بالـ GP', en: 'Direct GP Individual Player Market' },
  { id: 155, category: 'MARKET', ar: 'بحث وفلترة اللاعبين حسب المركز والندرة', en: 'Position, Rarity & Club Market Filters' },
  { id: 156, category: 'MARKET', ar: 'تشغيل عرض الملعب ثلاثي الأبعاد عند شراء أي لاعب أو مدرب', en: 'Live 3D Walkout on GP Direct Signings' },
  { id: 157, category: 'UI', ar: 'شريط حالة النادي والمدرب والخطة 11v11 بالرئيسية', en: 'Refined Main Menu Club & Coach Strip' },
  { id: 158, category: 'UI', ar: 'بطاقة نجم مدمجة بجانب العرض ثلاثي الأبعاد دون حجب', en: 'Corner-Docked Reveal Card (Clear 3D View)' },
  { id: 159, category: 'UI', ar: 'تحديث إحصائيات الكوينز وGP والمدربين بالباكات', en: 'Live Coins, GP & Manager Header Bar' },
  { id: 160, category: 'UI', ar: 'إدارة ذكية لموارد WebGL وحماية ضد توقف الكانفاس', en: 'WebGL Disposal & Context-Loss Guard' },
  { id: 161, category: 'FUN', ar: 'مختار الاحتفالية التفاعلي مباشرة بعد كل هدف', en: 'Interactive Post-Goal Celebration Picker' },
  { id: 162, category: 'FUN', ar: 'احتفالية سيوو (SIUUU) بالقفز والدوران الكامل', en: 'SIUUU Mid-Air Spin Goal Celebration' },
  { id: 163, category: 'FUN', ar: 'احتفالية الشقلبة البهلوانية الخلفية بعد الهدف', en: 'Acrobatic Backflip Hop Celebration' },
  { id: 164, category: 'FUN', ar: 'احتفالية القلب للجمهور والمدرجات', en: 'Heart-Hands Crowd Goal Celebration' },
  { id: 165, category: 'FUN', ar: 'احتفالية كالما الهادئة لإسكات المنافس', en: 'Calma Down Classic Goal Celebration' },
  { id: 166, category: 'FUN', ar: 'احتفالية الجري وإشارة الصمت (Shush)', en: 'Shush Run Dramatic Celebration' },
  { id: 167, category: 'FUN', ar: 'زر تفعيل إشعال الفريق اليدوي (FIRE!) عند الامتلاء', en: 'Manual Team Fire Surge Trigger (F)' },
  { id: 168, category: 'FUN', ar: 'نبض زر FIRE! متوهج في الشاشة فور جاهزية الزخم', en: 'Pulsing HUD FIRE! Readiness Indicator' },
  { id: 169, category: 'FUN', ar: 'تبديل فوري لشكل ولون الكرة أثناء المباراة (B)', en: 'Live In-Match 3D Ball Skin Switcher (B)' },
  { id: 170, category: 'FUN', ar: 'كرة كلاسيكية ثلاثية الأبعاد بخامات واقعية', en: 'Classic PBR Match Ball Skin' },
  { id: 171, category: 'FUN', ar: 'كرة ذهبية فاخرة متوهجة للنهائيات', en: 'Metallic Gold Champion Ball Skin' },
  { id: 172, category: 'FUN', ar: 'كرة نيون زرقاء كهربائية للملاعب الليلية', en: 'Electric Neon Cyan Ball Skin' },
  { id: 173, category: 'FUN', ar: 'كرة النار المشتعلة بأثر متوهج أثناء الهجوم', en: 'Blazing Fire Inferno Ball Skin' },
  { id: 174, category: 'FUN', ar: 'موجة هتافات الجمهور والكونفيتي بالضغط على (N)', en: 'On-Demand Stadium Crowd Wave & Chants (N)' },
  { id: 175, category: 'FUN', ar: 'بوق حماس وهتاف جماهيري متزامن مع موجة المدرجات', en: 'Synced Horn & Ultras Wave Audio' },
  { id: 176, category: 'FUN', ar: 'نظام التحديات المصغرة الحية داخل كل مباراة', en: 'Live Cycling In-Match Mini-Challenges' },
  { id: 177, category: 'FUN', ar: 'تحدي كومبو 4 تمريرات متتالية بمكافأة +150 كوينز', en: '4x Pass Combo Live Challenge (+150c)' },
  { id: 178, category: 'FUN', ar: 'تحدي تسجيل هدف سريع بمكافأة +180 كوينز', en: 'Score-a-Goal Live Challenge (+180c)' },
  { id: 179, category: 'FUN', ar: 'تحدي مهارتين رينبو فليك بمكافأة +160 كوينز', en: '2x Rainbow Skill Live Challenge (+160c)' },
  { id: 180, category: 'FUN', ar: 'تحدي 3 تسديدات على المرمى بمكافأة +220 كوينز', en: '3x Shots-on-Target Challenge (+220c)' },
  { id: 181, category: 'FUN', ar: 'جمع تلقائي لمكافآت التحديات داخل جوائز نهاية المباراة', en: 'Auto-Banked Full-Time Bonus Coins' },
  { id: 182, category: 'FUN', ar: 'تفصيل أرباح التحديات الإضافية في تقرير نهاية المباراة', en: 'Full-Time Bonus Coins Breakdown' },
  { id: 183, category: 'FUN', ar: 'شريط تقدم حي للتحدي النشط أعلى شاشة المباراة', en: 'Top-Bar Live Challenge Progress Badge' },
  { id: 184, category: 'FUN', ar: 'تمديد لحظة الاحتفالية إلى 3.2 ثانية للاستمتاع بالكاميرا', en: 'Extended 3.2s Goal Celebration Window' },
  { id: 185, category: 'FUN', ar: 'اختصار لوحة مفاتيح R لمهارة الرينبو فليك السريعة', en: 'Dedicated Rainbow Flick Hotkey (R)' },
  { id: 186, category: 'FUN', ar: 'اختصار لوحة مفاتيح F لتفجير طاقة Team Fire', en: 'Dedicated Team Fire Hotkey (F)' },
  { id: 187, category: 'FUN', ar: 'اختصار لوحة مفاتيح B لتبديل جلد الكرة الحي', en: 'Dedicated Ball Skin Hotkey (B)' },
  { id: 188, category: 'FUN', ar: 'اختصار لوحة مفاتيح N لإطلاق موجة الجماهير', en: 'Dedicated Crowd Wave Hotkey (N)' },
  { id: 189, category: 'FUN', ar: 'عداد لمهارات الرينبو فليك الناجحة طوال المباراة', en: 'Match Rainbow Flick Skill Counter' },
  { id: 190, category: 'FUN', ar: 'دورة تلقائية للتحديات للعب أكثر من تحدٍ بنفس المباراة', en: 'Endless Cycling Challenge Rotation' },
  { id: 191, category: 'FUN', ar: 'تفعيل هالة سرعة وزخم للكرة فور تشغيل FIRE!', en: 'Ignited Team Fire Momentum Boost' },
  { id: 192, category: 'FUN', ar: 'ومضات احتفالية ملوّنة تتصاعد فوق المهاجم عند الهدف', en: 'Escalating Goal Celebration Particle Burst' },
  { id: 193, category: 'FUN', ar: 'أزرار لمس مباشرة لشكل الكرة وFIRE! على الموبايل', en: 'One-Tap Mobile Ball Skin & FIRE! Controls' },
  { id: 194, category: 'FUN', ar: 'تبديل لون الاحتفالية النشطة فور اختيارك للاسم', en: 'Instant Active Celebration Chip Highlight' },
  { id: 195, category: 'FUN', ar: 'دليل اختصارات محدث على الشاشة لـ R وF وB وN', en: 'Updated Desktop Fun-Controls Key Legend' },
  { id: 196, category: 'FUN', ar: 'تحديث تلقائي لعداد الميزات إلى 250 في القائمة الرئيسية', en: 'Dynamic 250-Feature Main Menu Badge' },
  { id: 197, category: 'FUN', ar: 'حماية تهدئة (Cooldown) ذكية لموجة الجماهير', en: 'Balanced Crowd Wave Cooldown Timer' },
  { id: 198, category: 'FUN', ar: 'تصفير نظيف لعدادات التحديات في كل مباراة جديدة', en: 'Clean Per-Match Challenge State Reset' },
  { id: 199, category: 'FUN', ar: 'تأثيرات صوتية متكاملة مع كل مهارة وهدف وموجة', en: 'Integrated Skill, Fire & Wave Audio FX' },
  { id: 200, category: 'FUN', ar: 'مجموعة 200 ميزة لعب أساسية متكاملة ومُحسّنة', en: 'Core 200 Live Playable Feature Suite' },
  { id: 201, category: 'ONLINE', ar: 'فترة سماح 120 ثانية لحفظ غرفة الفرند ماتش عند تبديل التطبيق', en: '120s Friend Match Disconnect Grace Period' },
  { id: 202, category: 'ONLINE', ar: 'دعم الأرقام العربية (٠-٩) تلقائياً في كود الغرفة', en: 'Arabic-Indic Digit Room Code Normalization' },
  { id: 203, category: 'ONLINE', ar: 'لصق رابط الدعوة كاملاً لاستخراج الكود تلقائياً', en: 'Auto Invite-URL Room Code Extraction' },
  { id: 204, category: 'ONLINE', ar: 'إعادة انضمام تلقائية بالجلسة (Session Rejoin) عند انقطاع الشبكة', en: 'Seamless Session-ID Auto Rejoin' },
  { id: 205, category: 'ONLINE', ar: 'فحص HTTP فوري لصلاحية الغرفة قبل دخول المباراة', en: 'Pre-Join HTTP Room Verification Endpoint' },
  { id: 206, category: 'ONLINE', ar: 'رسائل خطأ واضحة ومفصلة لأكواد الغرف أونلاين', en: 'Clear AR/EN Friend Match Error Guidance' },
  { id: 207, category: 'WEATHER', ar: 'طقس مطر ثلاثي الأبعاد حقيقي بـ 900 قطرة متساقطة', en: 'Real 3D Rain Weather (900 Falling Streaks)' },
  { id: 208, category: 'WEATHER', ar: 'طقس ثلج ثلاثي الأبعاد حقيقي بـ 720 ندفة متطايرة', en: 'Real 3D Snow Weather (720 Drifting Flakes)' },
  { id: 209, category: 'WEATHER', ar: 'أرضية عشب مبللة لامعة تنعكس عليها أضواء المطر', en: 'Wet Glossy Rain Turf PBR Reflections' },
  { id: 210, category: 'WEATHER', ar: 'سحب واقعية وضباب جوي متغير حسب الطقس', en: 'Volumetric Sky Clouds & Atmospheric Fog' },
  { id: 211, category: 'WEATHER', ar: 'زر تبديل الطقس الحي مباشرة أثناء المباراة', en: 'Live In-Match Weather Switcher Button' },
  { id: 212, category: 'STADIUM', ar: 'أعمدة إضاءة مخروطية ثلاثية الأبعاد ليلاً وتحت المطر', en: 'Volumetric Floodlight Cones (Night & Rain)' },
  { id: 213, category: 'STADIUM', ar: 'شاشات إعلانات LED متحركة حول حدود الملعب', en: 'Animated Scrolling LED Pitchside Boards' },
  { id: 214, category: 'STADIUM', ar: 'كاميرات بث تلفزيوني ثلاثية الأبعاد خلف المرميين', en: 'Pitchside Broadcast TV Camera Tripods' },
  { id: 215, category: 'PLAYERS', ar: 'أسماء لاعبين أوضح وأكبر فوق الرأس بخلفية داكنة أنيقة', en: 'Crisp Pill-Backdrop Overhead Player Names' },
  { id: 216, category: 'PLAYERS', ar: 'إظهار أسماء اللاعبين القريبين من الكرة ذكياً أثناء اللعب', en: 'Smart Nearby-Ball Nameplate Visibility' },
  { id: 217, category: 'PLAYERS', ar: 'واقيات ساق بارزة وشريط جوارب أبيض رياضي لكل لاعب', en: 'Contoured Shin-Guards & Athletic Sock Tape' },
  { id: 218, category: 'PLAYERS', ar: 'عصابات رأس رياضية مميزة للنجوم والأساطير', en: 'Signature Athletic Headbands for Star Players' },
  { id: 219, category: 'GAMEPLAY', ar: 'ركلة مرمى يدوية بالكامل بشريط توجيه أزرق 3D', en: 'Full Manual Human Goal Kicks (Blue Ribbon)' },
  { id: 220, category: 'GAMEPLAY', ar: 'تمرير قصير لبناء اللعب أو تسديدة طويلة من ركلة المرمى', en: 'Short Build-Up or Long Booming Goal Kicks' },
  { id: 221, category: 'GAMEPLAY', ar: 'توجيه لافتة تعليمية واضحة أثناء تنفيذ ركلة المرمى', en: 'Compact Live Goal Kick Guidance Banner' },
  { id: 222, category: 'AI', ar: 'ذكاء حراس متوازن وممتع (سقف تصدٍّ عادل 72%)', en: 'Balanced Smart GK AI (Fair 72% Save Cap)' },
  { id: 223, category: 'AI', ar: 'ارتماء وتصدّيات دراماتيكية واقعية مع إمكانية تسجيل الصواريخ', en: 'Dramatic Diving Saves on Unstoppable Shots' },
  { id: 224, category: 'PACKS', ar: 'انفجار كونفيتي 3D متطاير عند كشف اللاعب في الملعب', en: '3D Confetti Burst on Stadium Pack Walkout' },
  { id: 225, category: 'PACKS', ar: 'استمرار تساقط الكونفيتي الملكي لبطاقات EPIC وLEGEND', en: 'Continuous EPIC/LEGEND Confetti Shower' },
  { id: 226, category: 'GAMEPLAY', ar: 'إصدار رسمي موحّد 11 ضد 11 في كل الأطوار والأونلاين', en: 'Pure Official 11v11 Format Across All Modes' },
  { id: 227, category: 'FPS', ar: 'وضع رسوميات تلقائي ذكي يتغير حسب الفريمات (AUTO)', en: 'AUTO FPS-Adaptive Graphics Tiering' },
  { id: 228, category: 'FPS', ar: 'تبديل تلقائي للظلال والعشب 3D حسب سرعة الجهاز', en: 'Dynamic Shadow & 3D Grass Tier Scaling' },
  { id: 229, category: 'FPS', ar: 'عرض حيّ للفريمات والجودة النشطة أعلى الشاشة', en: 'Live Compact FPS & Tier HUD Indicator' },
  { id: 230, category: 'PLAYERS', ar: 'أجسام لاعبين رياضية واقعية بنحت الصدر والأكتاف', en: 'Sculpted Athletic Chest & Deltoid Torso' },
  { id: 231, category: 'PLAYERS', ar: 'عضلات فخذ وسمانة (Calf) واضحة بتدرج طبيعي', en: 'Contoured Quadriceps & Calf Anatomy' },
  { id: 232, category: 'PLAYERS', ar: 'حواف أكمام وياقة قميص ونهاية شورت احترافية', en: 'Tailored Jersey Sleeve Cuffs & Collar Trim' },
  { id: 233, category: 'PLAYERS', ar: 'تفاصيل حذاء واقعية مع ياقة كاحل ومسامير أرضية', en: 'Detailed Boot Studs & Ankle Collar Fit' },
  { id: 234, category: 'STADIUM', ar: 'نجيلة ثلاثية الأبعاد حقيقية (Instanced 3D Grass Tufts)', en: 'Instanced 3D Micro-Grass Blades Turf' },
  { id: 235, category: 'STADIUM', ar: 'خطوط عشب دقيقة وتآكل طبيعي بمنطقتي الجزاء', en: 'Fine Grass Micro-Grain & Box Scuff Wear' },
  { id: 236, category: 'STADIUM', ar: 'تباين ألوان العشب حسب الطقس والضوء والإضاءة الليلية', en: 'Weather-Adaptive 3D Grass Color Variance' },
  { id: 237, category: 'GAMEPLAY', ar: 'تطاير العشب والتراب عند الزحلقة والتاكلينج', en: 'Turf Divot & Mud Burst on Slide Tackles' },
  { id: 238, category: 'GAMEPLAY', ar: 'تاكلينج أقوى بوزن فيزيائي وتدخل دفاعي حاسم', en: 'Physical Grounded Tackle Momentum FX' },
  { id: 239, category: 'UI', ar: 'لافتة الحكم المنبثقة للبطاقة الصفراء والحمراء', en: 'Animated Referee Card Flash Overlay' },
  { id: 240, category: 'UI', ar: 'تمييز الإنذار الثاني والطرد المباشر باللوحة', en: 'Second-Yellow & Direct Red Card Alerts' },
  { id: 241, category: 'UI', ar: 'عداد البطاقات الصفراء والحمراء بجوار النتيجة مباشرة', en: 'Live Scoreboard Yellow/Red Card Badges' },
  { id: 242, category: 'UI', ar: 'شريط استحواذ حيّ مباشر أسفل لوحة النتيجة', en: 'Compact Live Possession Split Bar' },
  { id: 243, category: 'AI', ar: 'مبدّل عقلية الفريق الحية (دفاعي/متوازن/هجومي)', en: 'Live Team Mentality Switcher (DEF/BAL/ATT)' },
  { id: 244, category: 'AI', ar: 'دفع خط الدفاع والوسط تلقائياً حسب العقلية المختارة', en: 'Dynamic Formation Shift by Mentality' },
  { id: 245, category: 'UI', ar: 'واجهة ركلات حرة وجزاء نظيفة بدون قوائم حاجبة', en: 'Unobstructed Free-Kick & Penalty Pitch View' },
  { id: 246, category: 'LIVE_OPS', ar: 'تطبيق التحكم الكامل باللعبة لإضافة الأحداث والباكات', en: 'Built-In Real-Time Game Control App' },
  { id: 247, category: 'LIVE_OPS', ar: 'مضاعفات الكوينز والجي بي وخصومات الباكات الحية', en: 'Live Coin/GP Multipliers & Pack Discounts' },
  { id: 248, category: 'FUN', ar: 'تقييم رجل المباراة (MOTM) ببطاقة ختامية أنيقة', en: 'Fulltime Man of the Match Rating Card' },
  { id: 249, category: 'FUN', ar: 'ألعاب نارية وكونفيتي احتفالي عند الفوز بالمباراة', en: 'Victory Fireworks & Confetti Celebration' },
  { id: 250, category: 'ARCADE', ar: 'نسخة الإصدار النهائي المكتملة (250 ميزة فعالة)', en: 'Complete Release Finale Edition (250 Features)' },
];
