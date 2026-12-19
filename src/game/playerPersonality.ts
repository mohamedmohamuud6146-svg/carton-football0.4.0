import type { PlayerProfile, PlayingStyle } from '../types/game';

export type SignatureSkillType =
  | 'STEP_OVER'
  | 'DOUBLE_TOUCH'
  | 'ROULETTE'
  | 'ELASTICO'
  | 'RAINBOW_FLICK'
  | 'NUTMEG'
  | 'SOMBRERO'
  | 'HEEL_CHOP'
  | 'RABONA'
  | 'DRAG_BACK'
  | 'FAKE_SHOT'
  | 'BODY_FEINT'
  | 'FLAIR_HEEL'
  | 'SCISSORS_BURST';

export type SignatureCelebration =
  | 'KNEE_SLIDE'
  | 'ARMS_SPREAD'
  | 'FIST_PUMP'
  | 'SIUUU_JUMP'
  | 'SALUTE'
  | 'SHUSH_RUN'
  | 'SLIDE_BOW'
  | 'SPIN_PUMP'
  | 'HEART_HANDS'
  | 'BACKFLIP_HOP'
  | 'CALMA_DOWN'
  | 'POINT_SKY';

export type SignatureShotTrait =
  | 'KNUCKLE'
  | 'BLITZ_CURL'
  | 'TRIVELA'
  | 'POWER'
  | 'CHIP'
  | 'FINESSE';

export interface PlayerPersonality {
  titleAr: string;
  titleEn: string;
  signatureSkill: SignatureSkillType;
  altSkill: SignatureSkillType;
  signatureShot: SignatureShotTrait;
  celebration: SignatureCelebration;
  flairBias: number; // 0..1 likelihood to use signature move & flare
  shotPowerBonus: number; // 0.96..1.10
  curveBonus: number; // 0.96..1.16
  cutInsideBias: number; // 0..1 winger/striker cut-inside tendency
}

const MATCHERS: ReadonlyArray<{ test: RegExp; profile: PlayerPersonality }> = [
  {
    test: /ronaldo|cr7|كريستيانو|رونالدو/i,
    profile: {
      titleAr: 'الدون · آلة الحسم',
      titleEn: 'CR7 · Clutch Finisher',
      signatureSkill: 'HEEL_CHOP',
      altSkill: 'STEP_OVER',
      signatureShot: 'KNUCKLE',
      celebration: 'SIUUU_JUMP',
      flairBias: 0.92,
      shotPowerBonus: 1.09,
      curveBonus: 1.05,
      cutInsideBias: 0.85,
    },
  },
  {
    test: /messi|ميسي/i,
    profile: {
      titleAr: 'الساحر الأرجنتيني',
      titleEn: 'La Pulga · Maestro',
      signatureSkill: 'DOUBLE_TOUCH',
      altSkill: 'NUTMEG',
      signatureShot: 'BLITZ_CURL',
      celebration: 'POINT_SKY',
      flairBias: 0.96,
      shotPowerBonus: 1.03,
      curveBonus: 1.15,
      cutInsideBias: 0.92,
    },
  },
  {
    test: /mbapp|مبابي/i,
    profile: {
      titleAr: 'الصاروخ الفرنسي',
      titleEn: 'Speed Demon',
      signatureSkill: 'STEP_OVER',
      altSkill: 'DOUBLE_TOUCH',
      signatureShot: 'FINESSE',
      celebration: 'CALMA_DOWN',
      flairBias: 0.88,
      shotPowerBonus: 1.06,
      curveBonus: 1.06,
      cutInsideBias: 0.8,
    },
  },
  {
    test: /neymar|نيمار/i,
    profile: {
      titleAr: 'ملك السامبا والمهارات',
      titleEn: 'Joga Bonito',
      signatureSkill: 'RAINBOW_FLICK',
      altSkill: 'ELASTICO',
      signatureShot: 'CHIP',
      celebration: 'SHUSH_RUN',
      flairBias: 0.98,
      shotPowerBonus: 1.0,
      curveBonus: 1.12,
      cutInsideBias: 0.78,
    },
  },
  {
    test: /haaland|هالاند/i,
    profile: {
      titleAr: 'المدمرة النرويجية',
      titleEn: 'Goal Machine',
      signatureSkill: 'HEEL_CHOP',
      altSkill: 'STEP_OVER',
      signatureShot: 'POWER',
      celebration: 'KNEE_SLIDE',
      flairBias: 0.65,
      shotPowerBonus: 1.1,
      curveBonus: 0.98,
      cutInsideBias: 0.5,
    },
  },
  {
    test: /salah|صلاح/i,
    profile: {
      titleAr: 'الملك المصري',
      titleEn: 'Egyptian King',
      signatureSkill: 'DOUBLE_TOUCH',
      altSkill: 'ELASTICO',
      signatureShot: 'BLITZ_CURL',
      celebration: 'SLIDE_BOW',
      flairBias: 0.88,
      shotPowerBonus: 1.04,
      curveBonus: 1.13,
      cutInsideBias: 0.92,
    },
  },
  {
    test: /vinic|vini|فينيسيوس/i,
    profile: {
      titleAr: 'فنان الجناح البرازيلي',
      titleEn: ' Samba Winger',
      signatureSkill: 'RAINBOW_FLICK',
      altSkill: 'STEP_OVER',
      signatureShot: 'FINESSE',
      celebration: 'SPIN_PUMP',
      flairBias: 0.95,
      shotPowerBonus: 1.01,
      curveBonus: 1.08,
      cutInsideBias: 0.86,
    },
  },
  {
    test: /ronaldinho|رونالدينيو/i,
    profile: {
      titleAr: 'أسطورة المتعة والخيال',
      titleEn: 'The Magician',
      signatureSkill: 'ELASTICO',
      altSkill: 'SOMBRERO',
      signatureShot: 'CHIP',
      celebration: 'HEART_HANDS',
      flairBias: 0.99,
      shotPowerBonus: 1.02,
      curveBonus: 1.14,
      cutInsideBias: 0.85,
    },
  },
  {
    test: /zidane|زيدان/i,
    profile: {
      titleAr: 'زيزو · سيد الروليت',
      titleEn: 'Zizou · Architect',
      signatureSkill: 'ROULETTE',
      altSkill: 'SOMBRERO',
      signatureShot: 'TRIVELA',
      celebration: 'ARMS_SPREAD',
      flairBias: 0.94,
      shotPowerBonus: 1.05,
      curveBonus: 1.09,
      cutInsideBias: 0.55,
    },
  },
  {
    test: /modri|مودريتش/i,
    profile: {
      titleAr: 'عازف التريفيلا',
      titleEn: 'Trivela Maestro',
      signatureSkill: 'DOUBLE_TOUCH',
      altSkill: 'ROULETTE',
      signatureShot: 'TRIVELA',
      celebration: 'FIST_PUMP',
      flairBias: 0.84,
      shotPowerBonus: 1.02,
      curveBonus: 1.14,
      cutInsideBias: 0.45,
    },
  },
  {
    test: /de bruyne|kdb|دي بروين/i,
    profile: {
      titleAr: 'مهندس البينيات القاتلة',
      titleEn: 'Assist King',
      signatureSkill: 'DOUBLE_TOUCH',
      altSkill: 'HEEL_CHOP',
      signatureShot: 'POWER',
      celebration: 'FIST_PUMP',
      flairBias: 0.78,
      shotPowerBonus: 1.08,
      curveBonus: 1.12,
      cutInsideBias: 0.5,
    },
  },
  {
    test: /bellingham|بيلينجهام|بيلينغهام/i,
    profile: {
      titleAr: 'الجوهرة الإنجليزية',
      titleEn: 'Hey Jude · Leader',
      signatureSkill: 'ROULETTE',
      altSkill: 'DOUBLE_TOUCH',
      signatureShot: 'POWER',
      celebration: 'ARMS_SPREAD',
      flairBias: 0.82,
      shotPowerBonus: 1.05,
      curveBonus: 1.04,
      cutInsideBias: 0.6,
    },
  },
  {
    test: /griezmann|غريزمان/i,
    profile: {
      titleAr: 'الأمير الذكي',
      titleEn: 'Le Petit Prince',
      signatureSkill: 'DOUBLE_TOUCH',
      altSkill: 'NUTMEG',
      signatureShot: 'FINESSE',
      celebration: 'SALUTE',
      flairBias: 0.85,
      shotPowerBonus: 1.03,
      curveBonus: 1.1,
      cutInsideBias: 0.72,
    },
  },
  {
    test: /son|سون/i,
    profile: {
      titleAr: 'قناص البلتز كير',
      titleEn: 'Blitz Curler Ace',
      signatureSkill: 'STEP_OVER',
      altSkill: 'DOUBLE_TOUCH',
      signatureShot: 'BLITZ_CURL',
      celebration: 'HEART_HANDS',
      flairBias: 0.84,
      shotPowerBonus: 1.05,
      curveBonus: 1.14,
      cutInsideBias: 0.9,
    },
  },
  {
    test: /yamal|لامين|يامال/i,
    profile: {
      titleAr: 'ظاهرة كتالونيا الشابة',
      titleEn: 'Wonderkid',
      signatureSkill: 'ELASTICO',
      altSkill: 'DOUBLE_TOUCH',
      signatureShot: 'BLITZ_CURL',
      celebration: 'CALMA_DOWN',
      flairBias: 0.94,
      shotPowerBonus: 1.0,
      curveBonus: 1.13,
      cutInsideBias: 0.93,
    },
  },
  {
    test: /lewandowski|ليفاندوفسكي|benzema|بنزيما|kane|كين/i,
    profile: {
      titleAr: 'رأس الحربة القاتل',
      titleEn: 'Clinical #9',
      signatureSkill: 'HEEL_CHOP',
      altSkill: 'DOUBLE_TOUCH',
      signatureShot: 'POWER',
      celebration: 'FIST_PUMP',
      flairBias: 0.7,
      shotPowerBonus: 1.08,
      curveBonus: 1.04,
      cutInsideBias: 0.55,
    },
  },
  {
    test: /pedri|بيدري|iniesta|إنييستا/i,
    profile: {
      titleAr: 'ساحر الدابل تاتش',
      titleEn: 'La Croqueta Master',
      signatureSkill: 'DOUBLE_TOUCH',
      altSkill: 'ROULETTE',
      signatureShot: 'FINESSE',
      celebration: 'POINT_SKY',
      flairBias: 0.9,
      shotPowerBonus: 0.99,
      curveBonus: 1.1,
      cutInsideBias: 0.6,
    },
  },
  {
    test: /van dijk|فان دايك|ramos|راموس|maldini|مالديني/i,
    profile: {
      titleAr: 'السور الدفاعي والقائد',
      titleEn: 'Defensive Wall',
      signatureSkill: 'ROULETTE',
      altSkill: 'HEEL_CHOP',
      signatureShot: 'POWER',
      celebration: 'SALUTE',
      flairBias: 0.55,
      shotPowerBonus: 1.05,
      curveBonus: 0.98,
      cutInsideBias: 0.3,
    },
  },
  {
    test: /hakimi|حكيمي|davies|ديفيز|hernandez|ثيو|arnold|أرنولد/i,
    profile: {
      titleAr: 'الظهير الطائر',
      titleEn: 'Rocket Fullback',
      signatureSkill: 'STEP_OVER',
      altSkill: 'DOUBLE_TOUCH',
      signatureShot: 'TRIVELA',
      celebration: 'KNEE_SLIDE',
      flairBias: 0.76,
      shotPowerBonus: 1.03,
      curveBonus: 1.08,
      cutInsideBias: 0.45,
    },
  },
  {
    test: /pel[eé]|بيليه|maradona|مارادونا|cruyff|كرويف/i,
    profile: {
      titleAr: 'أسطورة خالدة',
      titleEn: 'All-Time Icon',
      signatureSkill: 'SOMBRERO',
      altSkill: 'RAINBOW_FLICK',
      signatureShot: 'CHIP',
      celebration: 'BACKFLIP_HOP',
      flairBias: 0.98,
      shotPowerBonus: 1.07,
      curveBonus: 1.13,
      cutInsideBias: 0.8,
    },
  },
];

const STYLE_DEFAULTS: Record<PlayingStyle, PlayerPersonality> = {
  GOAL_POACHER: {
    titleAr: 'قناص المساحات',
    titleEn: 'Goal Poacher',
    signatureSkill: 'HEEL_CHOP',
    altSkill: 'STEP_OVER',
    signatureShot: 'POWER',
    celebration: 'KNEE_SLIDE',
    flairBias: 0.65,
    shotPowerBonus: 1.04,
    curveBonus: 1.0,
    cutInsideBias: 0.58,
  },
  FOX_IN_BOX: {
    titleAr: 'ثعلب الصندوق',
    titleEn: 'Fox in the Box',
    signatureSkill: 'DOUBLE_TOUCH',
    altSkill: 'HEEL_CHOP',
    signatureShot: 'FINESSE',
    celebration: 'FIST_PUMP',
    flairBias: 0.62,
    shotPowerBonus: 1.03,
    curveBonus: 1.01,
    cutInsideBias: 0.5,
  },
  TARGET_MAN: {
    titleAr: 'المهاجم المحطة',
    titleEn: 'Target Man',
    signatureSkill: 'HEEL_CHOP',
    altSkill: 'ROULETTE',
    signatureShot: 'POWER',
    celebration: 'ARMS_SPREAD',
    flairBias: 0.5,
    shotPowerBonus: 1.07,
    curveBonus: 0.97,
    cutInsideBias: 0.35,
  },
  PROLIFIC_WINGER: {
    titleAr: 'جناح مراوغ',
    titleEn: 'Prolific Winger',
    signatureSkill: 'STEP_OVER',
    altSkill: 'ELASTICO',
    signatureShot: 'BLITZ_CURL',
    celebration: 'SPIN_PUMP',
    flairBias: 0.85,
    shotPowerBonus: 1.0,
    curveBonus: 1.08,
    cutInsideBias: 0.82,
  },
  PLAYMAKER: {
    titleAr: 'صانع الألعاب',
    titleEn: 'Playmaker',
    signatureSkill: 'DOUBLE_TOUCH',
    altSkill: 'ROULETTE',
    signatureShot: 'TRIVELA',
    celebration: 'POINT_SKY',
    flairBias: 0.82,
    shotPowerBonus: 1.0,
    curveBonus: 1.1,
    cutInsideBias: 0.6,
  },
  HOLE_PLAYER: {
    titleAr: 'المقتحم من الخلف',
    titleEn: 'Hole Player',
    signatureSkill: 'DOUBLE_TOUCH',
    altSkill: 'NUTMEG',
    signatureShot: 'FINESSE',
    celebration: 'FIST_PUMP',
    flairBias: 0.74,
    shotPowerBonus: 1.03,
    curveBonus: 1.04,
    cutInsideBias: 0.55,
  },
  BOX_TO_BOX: {
    titleAr: 'دينامو الوسط',
    titleEn: 'Box-to-Box Engine',
    signatureSkill: 'ROULETTE',
    altSkill: 'DOUBLE_TOUCH',
    signatureShot: 'POWER',
    celebration: 'KNEE_SLIDE',
    flairBias: 0.68,
    shotPowerBonus: 1.03,
    curveBonus: 1.02,
    cutInsideBias: 0.45,
  },
  ANCHOR_MAN: {
    titleAr: 'صمام الأمان',
    titleEn: 'Anchor Man',
    signatureSkill: 'ROULETTE',
    altSkill: 'HEEL_CHOP',
    signatureShot: 'POWER',
    celebration: 'SALUTE',
    flairBias: 0.5,
    shotPowerBonus: 1.02,
    curveBonus: 0.99,
    cutInsideBias: 0.3,
  },
  OFFENSIVE_FB: {
    titleAr: 'ظهير هجومي',
    titleEn: 'Offensive Fullback',
    signatureSkill: 'STEP_OVER',
    altSkill: 'DOUBLE_TOUCH',
    signatureShot: 'TRIVELA',
    celebration: 'KNEE_SLIDE',
    flairBias: 0.72,
    shotPowerBonus: 1.0,
    curveBonus: 1.05,
    cutInsideBias: 0.4,
  },
  BUILD_UP: {
    titleAr: 'مدافع بناء الهجمة',
    titleEn: 'Build-Up Defender',
    signatureSkill: 'ROULETTE',
    altSkill: 'HEEL_CHOP',
    signatureShot: 'POWER',
    celebration: 'SALUTE',
    flairBias: 0.48,
    shotPowerBonus: 1.02,
    curveBonus: 0.98,
    cutInsideBias: 0.25,
  },
  DESTROYER: {
    titleAr: 'مدافع مقاتل',
    titleEn: 'Destroyer',
    signatureSkill: 'HEEL_CHOP',
    altSkill: 'STEP_OVER',
    signatureShot: 'POWER',
    celebration: 'FIST_PUMP',
    flairBias: 0.44,
    shotPowerBonus: 1.04,
    curveBonus: 0.96,
    cutInsideBias: 0.25,
  },
  OFFENSIVE_GK: {
    titleAr: 'حارس متقدم',
    titleEn: 'Sweeper Keeper',
    signatureSkill: 'DOUBLE_TOUCH',
    altSkill: 'HEEL_CHOP',
    signatureShot: 'POWER',
    celebration: 'SALUTE',
    flairBias: 0.3,
    shotPowerBonus: 1.0,
    curveBonus: 0.95,
    cutInsideBias: 0.2,
  },
  DEFENSIVE_GK: {
    titleAr: 'حارس العرين',
    titleEn: 'Shot Stopper',
    signatureSkill: 'HEEL_CHOP',
    altSkill: 'DOUBLE_TOUCH',
    signatureShot: 'POWER',
    celebration: 'SALUTE',
    flairBias: 0.25,
    shotPowerBonus: 1.0,
    curveBonus: 0.95,
    cutInsideBias: 0.2,
  },
};

const ALL_SIGNATURE_SKILLS: readonly SignatureSkillType[] = [
  'STEP_OVER',
  'DOUBLE_TOUCH',
  'ROULETTE',
  'ELASTICO',
  'RAINBOW_FLICK',
  'NUTMEG',
  'SOMBRERO',
  'HEEL_CHOP',
  'RABONA',
  'DRAG_BACK',
  'FAKE_SHOT',
  'BODY_FEINT',
  'FLAIR_HEEL',
  'SCISSORS_BURST',
];

function mapCardSkillToSignature(profile: PlayerProfile, fallback: SignatureSkillType): SignatureSkillType {
  const s = profile.skills ?? [];
  if (s.includes('DRAG_BACK')) return 'DRAG_BACK';
  if (s.includes('MARSEILLE_TURN')) return 'ROULETTE';
  if (s.includes('DOUBLE_TOUCH')) return 'DOUBLE_TOUCH';
  if (s.includes('STEP_OVER')) return 'SCISSORS_BURST';
  if (s.includes('OUTSIDE_CURLER')) return 'RABONA';
  if (s.includes('CHIP_SHOT')) return 'SOMBRERO';
  if (s.includes('DIPPING_SHOT') || s.includes('RISING_SHOT')) return 'FAKE_SHOT';
  if (s.includes('FIRST_TIME_SHOT')) return 'FLAIR_HEEL';
  if (s.includes('PINPOINT_CROSS')) return 'RABONA';
  if (s.includes('THROUGH_PASSING') || s.includes('ONE_TOUCH_PASS')) return 'BODY_FEINT';
  return fallback;
}

export function getPlayerPersonality(profile: PlayerProfile): PlayerPersonality {
  const key = `${profile.name} ${profile.nameAr} ${profile.shirtName}`;
  for (const m of MATCHERS) {
    if (m.test.test(key)) return m.profile;
  }
  const base = STYLE_DEFAULTS[profile.style] ?? STYLE_DEFAULTS.PLAYMAKER;
  const sig = mapCardSkillToSignature(profile, base.signatureSkill);
  // Ensure altSkill is always distinct from signatureSkill across all 50,500+ players
  let hash = 0;
  for (let i = 0; i < profile.id.length; i++) hash = (hash * 31 + profile.id.charCodeAt(i)) | 0;
  let alt = ALL_SIGNATURE_SKILLS[Math.abs(hash) % ALL_SIGNATURE_SKILLS.length];
  if (alt === sig) alt = base.altSkill === sig ? 'BODY_FEINT' : base.altSkill;
  return {
    ...base,
    signatureSkill: sig,
    altSkill: alt,
  };
}
