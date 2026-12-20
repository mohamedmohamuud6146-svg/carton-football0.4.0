import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Flame,
  Gamepad2,
  Play,
  Search,
  Shield,
  Shuffle,
  Sparkles,
  Star,
  Swords,
  Target,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { REAL_STADIUMS } from '../data/stadiums';
import { LEAGUE_LABELS, REAL_TEAMS, getTeamById, type LeagueGroup } from '../data/teams';
import type {
  DifficultyLevel,
  GameSettings,
  MatchMode,
  OnlineRoomInfo,
  TrainingDrill,
  WeatherMode,
} from '../types/game';
import { OnlineFriendLobby } from './OnlineFriendLobby';
import pitchTacticsBg from '../assets/images/efootball_pitch_tactics_1797683396693.jpg';

interface MatchHubScreenProps {
  settings: GameSettings;
  initialTab?: 'OFFLINE' | 'ONLINE';
  initialRoomCode?: string;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onStartFriendly: (mode: MatchMode, difficulty?: DifficultyLevel) => void;
  onStartTraining: (drill?: TrainingDrill) => void;
  onOpenCup: () => void;
  onStartLocalMP: () => void;
  onStartOnlineMatch: (role: 'HOST' | 'GUEST', room: OnlineRoomInfo) => void;
  onBack: () => void;
}

const LEAGUE_ORDER: Array<'ALL' | LeagueGroup> = [
  'ALL',
  'ARAB_AFRICA',
  'SAUDI_PRO',
  'LA_LIGA',
  'PREMIER_LEAGUE',
  'SERIE_A',
  'BUNDESLIGA',
  'LIGUE_1',
  'EUROPE_REST',
  'AMERICAS',
  'NATIONAL',
];

const PITCH_TACTICS_BG = pitchTacticsBg;

const CLASSIC_DERBIES: ReadonlyArray<[string, string]> = [
  ['team_real_madrid', 'team_barcelona'],
  ['team_man_city', 'team_liverpool'],
  ['team_al_hilal', 'team_al_nassr'],
  ['team_al_ahly', 'team_zamalek'],
  ['team_psg', 'team_bayern'],
  ['team_inter', 'team_ac_milan'],
  ['team_arsenal', 'team_chelsea'],
];

const DIFFICULTIES: Array<{ id: DifficultyLevel; ar: string; en: string; bars: number }> = [
  { id: 'BEGINNER', ar: 'مبتدئ', en: 'Beg', bars: 1 },
  { id: 'EASY', ar: 'سهل', en: 'Easy', bars: 2 },
  { id: 'NORMAL', ar: 'عادي', en: 'Norm', bars: 3 },
  { id: 'HARD', ar: 'صعب', en: 'Hard', bars: 4 },
  { id: 'PRO', ar: 'محترف', en: 'Pro', bars: 5 },
  { id: 'LEGEND', ar: 'فتاك', en: 'Legend', bars: 6 },
];

/** Crisp SVG jersey crest badge showing real primary & secondary team colors */
function JerseyBadge({
  primary,
  secondary,
  code,
  size = 'md',
}: {
  primary: string;
  secondary: string;
  code: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const cls =
    size === 'lg' ? 'w-12 h-12' : size === 'sm' ? 'w-8 h-8' : 'w-10 h-10';
  const textCls = size === 'lg' ? 'text-[10px]' : 'text-[8px]';
  return (
    <div className={`relative ${cls} shrink-0 flex items-center justify-center`}>
      <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-md">
        <path
          d="M20 8 L44 8 L58 18 L52 30 L45 26 L45 58 L19 58 L19 26 L12 30 L6 18 Z"
          fill={primary}
          stroke="#ffffff"
          strokeOpacity="0.85"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Accent stripe & collar */}
        <path d="M27 8 L37 8 L34 15 L30 15 Z" fill={secondary} />
        <rect x="29" y="15" width="6" height="42" fill={secondary} opacity="0.38" />
        <path d="M12 29 L19 25 L16 20 L9 24 Z" fill={secondary} opacity="0.85" />
        <path d="M52 29 L45 25 L48 20 L55 24 Z" fill={secondary} opacity="0.85" />
      </svg>
      <span
        className={`absolute bottom-[22%] font-black tracking-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] ${textCls}`}
      >
        {code.slice(0, 3)}
      </span>
    </div>
  );
}

export function MatchHubScreen({
  settings,
  initialTab = 'OFFLINE',
  initialRoomCode = '',
  onUpdateSettings,
  onStartFriendly,
  onStartTraining,
  onOpenCup,
  onStartLocalMP,
  onStartOnlineMatch,
  onBack,
}: MatchHubScreenProps) {
  const isAr = settings.language === 'ar';
  const [tab, setTab] = useState<'OFFLINE' | 'ONLINE'>(initialTab);
  const [pickingSide, setPickingSide] = useState<'HOME' | 'AWAY'>('AWAY');
  const [leagueFilter, setLeagueFilter] = useState<'ALL' | LeagueGroup>('ALL');
  const [search, setSearch] = useState('');

  const homeTeam = getTeamById(settings.homeTeamId);
  const awayTeam = getTeamById(settings.awayTeamId);
  const useClubSquad = Boolean(settings.homeUseClubSquad);

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return REAL_TEAMS.filter((t) => {
      if (leagueFilter !== 'ALL' && t.league !== leagueFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.nameAr.includes(q) ||
        t.shortName.toLowerCase().includes(q) ||
        t.stars.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [leagueFilter, search]);

  const handleSelectTeam = (id: string) => {
    if (pickingSide === 'HOME') onUpdateSettings({ homeTeamId: id });
    else onUpdateSettings({ awayTeamId: id });
  };

  const handleRandomDerby = () => {
    const validDerbies = CLASSIC_DERBIES.filter(
      ([h, a]) => REAL_TEAMS.some((t) => t.id === h) && REAL_TEAMS.some((t) => t.id === a),
    );
    if (validDerbies.length > 0) {
      const [h, a] = validDerbies[Math.floor(Math.random() * validDerbies.length)];
      onUpdateSettings({ homeTeamId: h, awayTeamId: a, homeUseClubSquad: false });
    } else if (REAL_TEAMS.length >= 2) {
      const idx1 = Math.floor(Math.random() * REAL_TEAMS.length);
      let idx2 = Math.floor(Math.random() * REAL_TEAMS.length);
      if (idx2 === idx1) idx2 = (idx2 + 1) % REAL_TEAMS.length;
      onUpdateSettings({ homeTeamId: REAL_TEAMS[idx1].id, awayTeamId: REAL_TEAMS[idx2].id, homeUseClubSquad: false });
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col text-white overflow-hidden"
      style={{
        background:
          'radial-gradient(ellipse at 20% 0%, rgba(29, 78, 216, 0.34) 0%, transparent 48%), linear-gradient(180deg, #0a164b 0%, #060d2d 60%, #04081c 100%)',
      }}
    >
      {/* Header */}
      <header className="flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-10 py-3 border-b border-white/15 bg-[#081240] safe-pad-x safe-pad-t shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center justify-center w-9 h-9 rounded-xl border border-white/20 bg-white/5 hover:bg-white/15 cursor-pointer"
            aria-label={isAr ? 'رجوع' : 'Back'}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow">
              <Swords className="w-5 h-5 text-[#051034]" />
            </div>
            <div>
              <h2 className="text-base sm:text-xl font-extrabold leading-tight">
                {isAr ? 'مركز المباريات' : 'Match Hub'}
              </h2>
              <div className="flex items-center gap-2 text-[10px] text-cyan-200/85 font-bold">
                <span className="inline-flex items-center gap-1">
                  <Shield className="w-3 h-3" />
                  {REAL_TEAMS.length}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Star className="w-3 h-3 text-amber-300 fill-amber-300" />
                  {isAr ? 'أندية ومنتخبات' : 'Real Teams'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Offline / Online Icon Switch */}
        <div className="flex items-center p-1 rounded-xl bg-[#050c2b] border border-white/15">
          <button
            type="button"
            onClick={() => setTab('OFFLINE')}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
              tab === 'OFFLINE' ? 'bg-cyan-400 text-[#051034]' : 'text-blue-200 hover:text-white'
            }`}
          >
            <WifiOff className="w-3.5 h-3.5" />
            <span>{isAr ? 'أوفلاين' : 'Offline'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('ONLINE')}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
              tab === 'ONLINE' ? 'bg-emerald-400 text-[#051034]' : 'text-blue-200 hover:text-white'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            <span>{isAr ? 'فرند / أونلاين' : 'Friend / Online'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto pitch-scroll p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto flex flex-col gap-4">
        {tab === 'OFFLINE' ? (
          <>
            {/* Matchup Card with Cinematic Aerial Pitch Backdrop + Jersey Crests */}
            <section className="relative overflow-hidden rounded-2xl border border-cyan-300/35 bg-[#0e1f62] p-4 sm:p-6 flex flex-col gap-4 shadow-xl">
              <img
                src={PITCH_TACTICS_BG}
                alt="Stadium Pitch"
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-40"
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(6, 16, 62, 0.72) 0%, rgba(5, 13, 46, 0.88) 100%)',
                }}
              />
              <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3 sm:gap-5 w-full lg:w-auto justify-center">
                  <button
                    type="button"
                    onClick={() => setPickingSide('HOME')}
                    className={`flex items-center gap-3 px-4 py-2.5 rounded-2xl border-2 cursor-pointer transition-all min-w-[140px] sm:min-w-[185px] ${
                      pickingSide === 'HOME'
                        ? 'border-cyan-300 bg-[#152d8a] shadow-[0_0_20px_rgba(34,211,238,0.22)]'
                        : 'border-white/15 bg-[#091445]'
                    }`}
                  >
                    <JerseyBadge
                      primary={homeTeam.primary}
                      secondary={homeTeam.secondary}
                      code={homeTeam.shortName}
                      size="lg"
                    />
                    <div className="text-start min-w-0">
                      <div className="inline-flex items-center gap-1 text-[10px] text-cyan-300 font-bold">
                        {useClubSquad ? <Shield className="w-3 h-3" /> : <Users className="w-3 h-3" />}
                        <span>{useClubSquad ? (isAr ? 'تشكيلة النادي' : 'CLUB XI') : isAr ? 'تشكيلتي' : 'MY SQUAD'}</span>
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold truncate">
                        {isAr ? homeTeam.nameAr : homeTeam.name}
                      </div>
                      <div className="text-[11px] text-amber-300 font-black tabular-nums flex items-center gap-1">
                        <Star className="w-3 h-3 fill-amber-300" />
                        {homeTeam.ovr}
                      </div>
                    </div>
                  </button>

                  <div className="flex flex-col items-center">
                    <span
                      className="text-xl sm:text-2xl font-black text-amber-300 leading-none"
                      style={{ fontFamily: 'var(--font-score)' }}
                    >
                      VS
                    </span>
                    <Zap className="w-3.5 h-3.5 text-cyan-300 mt-1" />
                  </div>

                  <button
                    type="button"
                    onClick={() => setPickingSide('AWAY')}
                    className={`flex items-center gap-3 px-4 py-2.5 rounded-2xl border-2 cursor-pointer transition-all min-w-[140px] sm:min-w-[185px] ${
                      pickingSide === 'AWAY'
                        ? 'border-amber-300 bg-[#152d8a] shadow-[0_0_20px_rgba(251,191,36,0.22)]'
                        : 'border-white/15 bg-[#091445]'
                    }`}
                  >
                    <JerseyBadge
                      primary={awayTeam.primary}
                      secondary={awayTeam.secondary}
                      code={awayTeam.shortName}
                      size="lg"
                    />
                    <div className="text-start min-w-0">
                      <div className="inline-flex items-center gap-1 text-[10px] text-amber-300 font-bold">
                        <Shield className="w-3 h-3" />
                        <span>{isAr ? 'الخصم' : 'AWAY'}</span>
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold truncate">
                        {isAr ? awayTeam.nameAr : awayTeam.name}
                      </div>
                      <div className="text-[11px] text-amber-300 font-black tabular-nums flex items-center gap-1">
                        <Star className="w-3 h-3 fill-amber-300" />
                        {awayTeam.ovr}
                      </div>
                    </div>
                  </button>
                </div>

                {/* Kickoff & Random Derby Actions */}
                <div className="flex items-center gap-2 w-full lg:w-auto shrink-0">
                  <button
                    type="button"
                    onClick={handleRandomDerby}
                    title={isAr ? 'اختر ديربي كلاسيكي عشوائي' : 'Pick a random classic derby'}
                    className="flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
                  >
                    <Shuffle className="w-4 h-4 text-amber-300" />
                    <span>{isAr ? 'ديربي' : 'Derby'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartFriendly('11v11')}
                    className="flex-1 lg:flex-none flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-[#051034] font-black text-sm cursor-pointer shadow-lg active:scale-95 whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-[#051034]" />
                    <span>{isAr ? 'انطلاق' : 'Kick Off'}</span>
                  </button>
                </div>
              </div>

              {/* Icon Toolbar: My Squad vs Real Club | 11v11 Official | Difficulty */}
              <div className="relative z-10 flex flex-wrap items-center justify-center lg:justify-between gap-2 pt-3 border-t border-white/10">
                {/* Play With Real Club Toggle */}
                <div className="flex p-1 rounded-xl bg-[#060f36] border border-white/15">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ homeUseClubSquad: false })}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                      !useClubSquad ? 'bg-cyan-400 text-[#051034]' : 'text-blue-200 hover:text-white'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{isAr ? 'فريق الأحلام (تشكيلتي)' : 'Dream Team'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ homeUseClubSquad: true })}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                      useClubSquad ? 'bg-amber-400 text-[#051034]' : 'text-blue-200 hover:text-white'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>{isAr ? 'العب بالنادي' : 'Real Club'}</span>
                  </button>
                </div>

                {/* Official 11v11 Format Badge */}
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#060f36] border border-cyan-400/40 text-[11px] font-extrabold text-cyan-200">
                  <Users className="w-3.5 h-3.5 text-cyan-300" />
                  <span>{isAr ? '11 ضد 11 رسمي' : '11v11 Official'}</span>
                </div>

                {/* Icon Difficulty Picker */}
                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#060f36] border border-white/15">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onUpdateSettings({ difficulty: d.id })}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold cursor-pointer transition-colors ${
                        settings.difficulty === d.id
                          ? 'bg-emerald-400 text-[#051034]'
                          : 'text-blue-200 hover:text-white'
                      }`}
                    >
                      <Flame className="w-3 h-3" />
                      <span>{isAr ? d.ar : d.en}</span>
                    </button>
                  ))}
                </div>
              </div>
              {/* Real Iconic 3D Stadiums + Time of Day Strip */}
              <div className="relative z-10 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-white/10">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1 py-0.5">
                  {REAL_STADIUMS.map((st) => {
                    const active = (settings.stadiumId ?? 'bernabeu') === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onUpdateSettings({ stadiumId: st.id })}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[10px] font-extrabold whitespace-nowrap cursor-pointer transition-all shrink-0 ${
                          active
                            ? 'bg-[#173594] border-cyan-300 text-white ring-1 ring-cyan-300/70'
                            : 'bg-[#060f36] border-white/15 text-blue-200 hover:border-white/35'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                          style={{ background: `linear-gradient(135deg, ${st.primarySeat}, ${st.accentGlow})` }}
                        />
                        <span>{isAr ? st.nameAr : st.name}</span>
                        <span className="text-[9px] text-amber-300/90 tabular-nums hidden md:inline">{st.capacity}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap p-1 rounded-xl bg-[#060f36] border border-white/15 shrink-0 self-start sm:self-auto gap-0.5">
                  {(['NIGHT', 'SUNSET', 'DAY', 'RAIN', 'SNOW'] as WeatherMode[]).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => onUpdateSettings({ weather: w })}
                      className={`px-2 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer transition-colors ${
                        settings.weather === w ? 'bg-amber-400 text-[#051034]' : 'text-blue-200 hover:text-white'
                      }`}
                    >
                      {w === 'NIGHT'
                        ? isAr ? 'ليل' : 'Night'
                        : w === 'SUNSET'
                        ? isAr ? 'غروب' : 'Dusk'
                        : w === 'RAIN'
                        ? isAr ? 'مطر 🌧' : 'Rain'
                        : w === 'SNOW'
                        ? isAr ? 'ثلج ❄' : 'Snow'
                        : isAr ? 'نهار' : 'Day'}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Icon-First Offline Mode Cards */}
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => onStartFriendly(settings.mode)}
                className="flex flex-col items-center justify-center gap-1.5 p-3 sm:p-4 rounded-2xl border border-cyan-400/40 bg-[#0d1d59] hover:bg-[#142c82] cursor-pointer transition-all active:scale-95"
              >
                <div className="w-10 h-10 rounded-xl bg-cyan-400/20 border border-cyan-300/40 flex items-center justify-center">
                  <Swords className="w-5 h-5 text-cyan-300" />
                </div>
                <span className="font-extrabold text-xs sm:text-sm text-center">{isAr ? 'مباراة ودية' : 'Friendly'}</span>
              </button>
              <button
                type="button"
                onClick={() => onStartTraining('FREE_PLAY')}
                className="flex flex-col items-center justify-center gap-1.5 p-3 sm:p-4 rounded-2xl border border-lime-400/45 bg-[#0d1d59] hover:bg-[#142c82] cursor-pointer transition-all active:scale-95"
              >
                <div className="w-10 h-10 rounded-xl bg-lime-400/20 border border-lime-300/45 flex items-center justify-center">
                  <Target className="w-5 h-5 text-lime-300" />
                </div>
                <span className="font-extrabold text-xs sm:text-sm text-center">{isAr ? 'طور التدريب' : 'Training'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenCup}
                className="flex flex-col items-center justify-center gap-1.5 p-3 sm:p-4 rounded-2xl border border-emerald-400/40 bg-[#0d1d59] hover:bg-[#142c82] cursor-pointer transition-all active:scale-95"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-400/20 border border-emerald-300/40 flex items-center justify-center">
                  <Trophy className="w-5 h-5 text-emerald-300" />
                </div>
                <span className="font-extrabold text-xs sm:text-sm text-center">{isAr ? 'بطولة الكأس' : 'Cup'}</span>
              </button>
              <button
                type="button"
                onClick={onStartLocalMP}
                className="flex flex-col items-center justify-center gap-1.5 p-3 sm:p-4 rounded-2xl border border-amber-400/40 bg-[#0d1d59] hover:bg-[#142c82] cursor-pointer transition-all active:scale-95"
              >
                <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center">
                  <Gamepad2 className="w-5 h-5 text-amber-300" />
                </div>
                <span className="font-extrabold text-xs sm:text-sm text-center">{isAr ? 'فرند ماتش 2P' : 'Friend 2P'}</span>
              </button>
            </section>

            {/* 122 Real Clubs & National Teams Grid */}
            <section className="rounded-2xl border border-white/15 bg-[#08123c] p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      pickingSide === 'HOME' ? 'bg-cyan-300' : 'bg-amber-300'
                    }`}
                  />
                  <span>
                    {pickingSide === 'HOME'
                      ? isAr
                        ? 'فريقك'
                        : 'Home'
                      : isAr
                      ? 'الخصم'
                      : 'Away'}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-white/10 text-[11px] font-black text-cyan-200 tabular-nums">
                    {filteredTeams.length}/{REAL_TEAMS.length}
                  </span>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-blue-300 absolute start-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={isAr ? 'بحث باسم الفريق أو النجم...' : 'Search club or star...'}
                    className="w-full ps-8 pe-3 py-1.5 rounded-lg bg-[#040a24] border border-white/20 text-xs text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              {/* League Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {LEAGUE_ORDER.map((lg) => (
                  <button
                    key={lg}
                    type="button"
                    onClick={() => setLeagueFilter(lg)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer border transition-colors ${
                      leagueFilter === lg
                        ? 'bg-cyan-400 border-cyan-300 text-[#051034]'
                        : 'bg-[#0b1952] border-white/15 text-blue-100 hover:bg-white/10'
                    }`}
                  >
                    {lg === 'ALL'
                      ? isAr
                        ? 'الكل'
                        : 'All'
                      : isAr
                      ? LEAGUE_LABELS[lg].ar
                      : LEAGUE_LABELS[lg].en}
                  </button>
                ))}
              </div>

              {/* Grid of Real Clubs with Jersey Crests */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[340px] overflow-y-auto pitch-scroll pe-1">
                {filteredTeams.map((team) => {
                  const selected =
                    pickingSide === 'HOME' ? settings.homeTeamId === team.id : settings.awayTeamId === team.id;
                  return (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => handleSelectTeam(team.id)}
                      className={`flex items-center gap-2.5 p-2 rounded-xl border text-start cursor-pointer transition-all ${
                        selected
                          ? 'bg-[#173594] border-cyan-300 ring-1 ring-cyan-300'
                          : 'bg-[#0b1647] border-white/10 hover:border-white/30'
                      }`}
                    >
                      <JerseyBadge
                        primary={team.primary}
                        secondary={team.secondary}
                        code={team.shortName}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold truncate">{isAr ? team.nameAr : team.name}</span>
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-black text-amber-300 tabular-nums shrink-0">
                            <Star className="w-2.5 h-2.5 fill-amber-300" />
                            {team.ovr}
                          </span>
                        </div>
                        <div className="text-[10px] text-blue-200/75 truncate mt-0.5 flex items-center gap-1">
                          <Sparkles className="w-2.5 h-2.5 text-cyan-300 shrink-0" />
                          <span className="truncate">{team.stars.slice(0, 2).join(' · ')}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        ) : (
          /* REAL ONLINE FRIEND MATCH & LOCAL 2P TAB */
          <section className="flex flex-col gap-5">
            <OnlineFriendLobby
              settings={settings}
              initialRoomCode={initialRoomCode}
              onStartOnlineMatch={onStartOnlineMatch}
            />

            {/* Local 2P Friend Match Card */}
            <div className="p-5 rounded-2xl border border-amber-400/45 bg-[#0d1d59] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-300/45 flex items-center justify-center shrink-0">
                  <Gamepad2 className="w-6 h-6 text-amber-300" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold">
                    {isAr ? 'فرند ماتش محلي (لاعبين على نفس الجهاز)' : 'Local 2P Friend Match (Same Keyboard)'}
                  </h3>
                  <p className="text-[11px] text-amber-200/80 font-bold">
                    {isAr
                      ? 'اللاعب 1: WASD + J/U/L · اللاعب 2: الأسهم + Enter/,/Shift'
                      : 'P1: WASD + J/U/L · P2: Arrows + Enter/,/Shift'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onStartLocalMP}
                className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-[#051034] font-black text-sm rounded-xl cursor-pointer flex items-center justify-center gap-2 shadow-lg shrink-0"
              >
                <Play className="w-4 h-4 fill-[#051034]" />
                <span>{isAr ? 'ابدأ محلياً' : 'Start Local 2P'}</span>
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
