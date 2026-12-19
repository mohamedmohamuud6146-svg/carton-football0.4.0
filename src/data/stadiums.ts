export type StadiumId =
  | 'bernabeu'
  | 'camp_nou'
  | 'old_trafford'
  | 'san_siro'
  | 'allianz_arena'
  | 'wembley';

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
  signature: 'LOUVERED_ROOF' | 'BOWL_RIM' | 'RED_TRUSSES' | 'SPIRAL_TOWERS' | 'GLOW_SHELL' | 'WEMBLEY_ARCH';
}

export const REAL_STADIUMS: ReadonlyArray<StadiumSpec> = [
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
