export type StadiumId =
  | 'classic_stadium'
  | 'modern_arena'
  | 'huge_colosseum'
  | 'night_metropolis'
  | 'covered_dome'
  | 'training_ground'
  | 'bernabeu'
  | 'camp_nou'
  | 'old_trafford'
  | 'san_siro'
  | 'allianz_arena'
  | 'wembley';

export type StadiumSignature =
  | 'CLASSIC_TRUSS'
  | 'MODERN_AERO'
  | 'COLOSSEUM_BOWL'
  | 'CYBER_NIGHT'
  | 'RETRACTABLE_DOME'
  | 'TRAINING_GROUND'
  | 'LOUVERED_ROOF'
  | 'BOWL_RIM'
  | 'RED_TRUSSES'
  | 'SPIRAL_TOWERS'
  | 'GLOW_SHELL'
  | 'WEMBLEY_ARCH';

export interface StadiumSpec {
  id: StadiumId;
  name: string;
  nameAr: string;
  city: string;
  cityAr: string;
  capacity: string;
  primarySeat: string;
  secondarySeat: string;
  roofColor: string;
  concreteColor: string;
  accentGlow: string;
  turfTint: string;
  crowdColors: string[];
  signature: StadiumSignature;
}

export const REAL_STADIUMS: ReadonlyArray<StadiumSpec> = [
  {
    id: 'classic_stadium',
    name: 'Classic Arena',
    nameAr: 'ملعب كلاسيكي',
    city: 'Historic District',
    cityAr: 'العاصمة التاريخية',
    capacity: '52,000',
    primarySeat: '#854d0e',
    secondarySeat: '#1e3a8a',
    roofColor: '#112036',
    concreteColor: '#1e2d45',
    accentGlow: '#fef08a',
    turfTint: '#1a6b38',
    crowdColors: ['#dc2626', '#f8fafc', '#1e3a8a', '#eab308', '#1e293b'],
    signature: 'CLASSIC_TRUSS',
  },
  {
    id: 'modern_arena',
    name: 'Futuristic Sky Arena',
    nameAr: 'ملعب حديث',
    city: 'Neo City',
    cityAr: 'المدينة الذكية',
    capacity: '68,500',
    primarySeat: '#0284c7',
    secondarySeat: '#0f172a',
    roofColor: '#e2e8f0',
    concreteColor: '#334155',
    accentGlow: '#38bdf8',
    turfTint: '#1c703b',
    crowdColors: ['#38bdf8', '#f8fafc', '#0284c7', '#0f172a', '#a855f7'],
    signature: 'MODERN_AERO',
  },
  {
    id: 'huge_colosseum',
    name: 'Grand Colosseum',
    nameAr: 'ملعب ضخم',
    city: 'Grand Metropolis',
    cityAr: 'العاصمة الكبرى',
    capacity: '105,000',
    primarySeat: '#7f1d1d',
    secondarySeat: '#b45309',
    roofColor: '#f1f5f9',
    concreteColor: '#1e293b',
    accentGlow: '#fbbf24',
    turfTint: '#186332',
    crowdColors: ['#b91c1c', '#fbbf24', '#f8fafc', '#1e293b', '#10b981'],
    signature: 'COLOSSEUM_BOWL',
  },
  {
    id: 'night_metropolis',
    name: 'Neon Cyber Stadium',
    nameAr: 'ملعب ليالي',
    city: 'Cyber City',
    cityAr: 'مدينة الأضواء',
    capacity: '80,000',
    primarySeat: '#1e1b4b',
    secondarySeat: '#581c87',
    roofColor: '#090d16',
    concreteColor: '#0f172a',
    accentGlow: '#a855f7',
    turfTint: '#14532d',
    crowdColors: ['#c084fc', '#38bdf8', '#f43f5e', '#0f172a', '#f8fafc'],
    signature: 'CYBER_NIGHT',
  },
  {
    id: 'covered_dome',
    name: 'Retractable Super Dome',
    nameAr: 'ملعب مغطى',
    city: 'Northern Hub',
    cityAr: 'القبة المغطاة',
    capacity: '72,000',
    primarySeat: '#0f766e',
    secondarySeat: '#e2e8f0',
    roofColor: '#94a3b8',
    concreteColor: '#1e293b',
    accentGlow: '#2dd4bf',
    turfTint: '#15803d',
    crowdColors: ['#14b8a6', '#0284c7', '#f8fafc', '#334155'],
    signature: 'RETRACTABLE_DOME',
  },
  {
    id: 'training_ground',
    name: 'Academy Training Pitch',
    nameAr: 'ملعب تدريبي',
    city: 'Elite Center',
    cityAr: 'مركز تدريب النخبة',
    capacity: '5,000',
    primarySeat: '#15803d',
    secondarySeat: '#fbbf24',
    roofColor: '#cbd5e1',
    concreteColor: '#475569',
    accentGlow: '#4ade80',
    turfTint: '#16a34a',
    crowdColors: ['#22c55e', '#f8fafc', '#3b82f6', '#eab308'],
    signature: 'TRAINING_GROUND',
  },
  {
    id: 'bernabeu',
    name: 'Santiago Bernabéu',
    nameAr: 'سانتياغو برنابيو',
    city: 'Madrid',
    cityAr: 'مدريد',
    capacity: '85,000',
    primarySeat: '#12295c',
    secondarySeat: '#cbd5e1',
    roofColor: '#94a3b8',
    concreteColor: '#334155',
    accentGlow: '#e2e8f0',
    turfTint: '#1a6b38',
    crowdColors: ['#f8fafc', '#1e3a8a', '#fbbf24', '#cbd5e1', '#0f172a', '#38bdf8'],
    signature: 'LOUVERED_ROOF',
  },
  {
    id: 'camp_nou',
    name: 'Spotify Camp Nou',
    nameAr: 'كامب نو',
    city: 'Barcelona',
    cityAr: 'برشلونة',
    capacity: '99,000',
    primarySeat: '#1d4ed8',
    secondarySeat: '#991b1b',
    roofColor: '#64748b',
    concreteColor: '#3f3f46',
    accentGlow: '#facc15',
    turfTint: '#1c703b',
    crowdColors: ['#1e3a8a', '#991b1b', '#facc15', '#f8fafc', '#0ea5e9', '#7f1d1d'],
    signature: 'BOWL_RIM',
  },
  {
    id: 'old_trafford',
    name: 'Old Trafford',
    nameAr: 'أولد ترافورد',
    city: 'Manchester',
    cityAr: 'مانشستر',
    capacity: '74,310',
    primarySeat: '#991b1b',
    secondarySeat: '#f1f5f9',
    roofColor: '#b91c1c',
    concreteColor: '#475569',
    accentGlow: '#ef4444',
    turfTint: '#186332',
    crowdColors: ['#dc2626', '#7f1d1d', '#f8fafc', '#1f2937', '#f59e0b', '#e2e8f0'],
    signature: 'RED_TRUSSES',
  },
  {
    id: 'san_siro',
    name: 'San Siro (Meazza)',
    nameAr: 'سان سيرو',
    city: 'Milan',
    cityAr: 'ميلانو',
    capacity: '75,817',
    primarySeat: '#1e3a5f',
    secondarySeat: '#c2410c',
    roofColor: '#991b1b',
    concreteColor: '#52525b',
    accentGlow: '#38bdf8',
    turfTint: '#1b6637',
    crowdColors: ['#111827', '#dc2626', '#1d4ed8', '#f8fafc', '#ea580c', '#0ea5e9'],
    signature: 'SPIRAL_TOWERS',
  },
  {
    id: 'allianz_arena',
    name: 'Allianz Arena',
    nameAr: 'أليانز أرينا',
    city: 'Munich',
    cityAr: 'ميونخ',
    capacity: '75,024',
    primarySeat: '#334155',
    secondarySeat: '#991b1b',
    roofColor: '#1e293b',
    concreteColor: '#27272a',
    accentGlow: '#f43f5e',
    turfTint: '#166534',
    crowdColors: ['#dc2626', '#f8fafc', '#0f172a', '#e11d48', '#38bdf8', '#94a3b8'],
    signature: 'GLOW_SHELL',
  },
  {
    id: 'wembley',
    name: 'Wembley Stadium',
    nameAr: 'ملعب ويمبلي',
    city: 'London',
    cityAr: 'لندن',
    capacity: '90,000',
    primarySeat: '#7f1d1d',
    secondarySeat: '#312e81',
    roofColor: '#e2e8f0',
    concreteColor: '#334155',
    accentGlow: '#f8fafc',
    turfTint: '#1a6c39',
    crowdColors: ['#f8fafc', '#b91c1c', '#1e3a8a', '#fbbf24', '#334155', '#e2e8f0'],
    signature: 'WEMBLEY_ARCH',
  },
];

export function getStadiumById(id?: string): StadiumSpec {
  return REAL_STADIUMS.find((s) => s.id === id) ?? REAL_STADIUMS[0];
}
