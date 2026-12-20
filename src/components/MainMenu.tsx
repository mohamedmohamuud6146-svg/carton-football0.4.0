import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudCheck,
  Coins,
  Compass,
  Gamepad2,
  Gift,
  Globe,
  LogOut,
  Maximize2,
  Monitor,
  PackageOpen,
  Settings,
  Shield,
  Sliders,
  Smartphone,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { getCoachById } from '../data/coaches';
import { getPlayerPortrait } from '../data/playerPortraits';
import { HOME_KIT, PACK_CATALOG, getEffectivePlayer, getPlayerById } from '../data/players';
import { useDeviceProfile } from '../hooks/useDeviceProfile';
import { useLiveConfig } from '../services/liveConfigClient';
import type { AppScreen, GameSettings, SaveData } from '../types/game';
import { getDailyRewardStatus } from '../utils/storage';
import { requestFullscreenLandscape } from './OrientationGuard';
import { PWAInstallButton } from './PWAInstallButton';
import { getSeasonHubBadges } from './SeasonHubModal';
import cristianoHeroBg from '../assets/images/cristiano_hero_bg_1797701178080.jpg';

interface MainMenuProps {
  save: SaveData;
  gamepadConnected?: boolean;
  mobilePadsCount?: number;
  cloudUser?: { uid: string; displayName: string | null; email: string | null } | null;
  cloudBusy?: boolean;
  cloudSynced?: boolean;
  onCloudSignIn?: () => void;
  onCloudSignOut?: () => void;
  onCloudSyncNow?: () => void;
  onOpenLeaderboard?: () => void;
  onNavigate: (screen: AppScreen) => void;
  onOpenMatchHub: () => void;
  onOpenMobilePads?: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
}

interface FeaturedPackSlide {
  id: string;
  tagAr: string;
  tagEn: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  costLabelAr: string;
  costLabelEn: string;
  playerIds: string[];
  accent: string;
  bgGradient: string;
}

const FEATURED_PACK_SLIDES: FeaturedPackSlide[] = [
  {
    id: 'weekly_stars',
    tagAr: 'الأكثر طلباً · باكدج الأسبوع',
    tagEn: 'FEATURED · THIS WEEK',
    titleAr: 'باكدج نجوم الأسبوع',
    titleEn: 'Weekly Stars Pack',
    subtitleAr: 'أبرز نجوم العالم بأعلى تقييم وأداء استثنائي داخل الملعب',
    subtitleEn: 'Top global performers featuring peak weekly form & live boosts',
    costLabelAr: '900 كوينز',
    costLabelEn: '900 Coins',
    playerIds: ['p_st_legend', 'p_lw_1', 'p_st_1', 'p_rw_1', 'p_cm_1'],
    accent: '#d4af37',
    bgGradient: 'linear-gradient(135deg, rgba(16, 33, 56, 0.94) 0%, rgba(12, 24, 42, 0.96) 60%, rgba(34, 28, 16, 0.92) 100%)',
  },
  {
    id: 'immortal_icons',
    tagAr: 'إصدار كلاسيكي نادر',
    tagEn: 'CLASSIC ICONS',
    titleAr: 'باكدج الأساطير الخالدة',
    titleEn: 'Immortal Icons Pack',
    subtitleAr: 'رموز كرة القدم عبر التاريخ ببطاقات ذهبية كلاسيكية',
    subtitleEn: 'Timeless football icons in classic gold edition cards',
    costLabelAr: '2,400 كوينز',
    costLabelEn: '2,400 Coins',
    playerIds: ['p_st_icon', 'p_rw_legend', 'p_lb_legend', 'p_gk_legend', 'p_st_legend'],
    accent: '#e2c15d',
    bgGradient: 'linear-gradient(135deg, rgba(28, 25, 19, 0.95) 0%, rgba(15, 25, 42, 0.96) 62%, rgba(38, 29, 14, 0.92) 100%)',
  },
  {
    id: 'champions_elite',
    tagAr: 'تحدي الأبطال',
    tagEn: 'CHAMPIONS ELITE',
    titleAr: 'باكدج ليلة الأبطال',
    titleEn: 'Champions Night Pack',
    subtitleAr: 'أقوى لاعبي الوسط والدفاع والهجوم لقيادة تشكيلتك الأساسية',
    subtitleEn: 'Elite midfield, defense, and attacking leaders for your XI',
    costLabelAr: '1,350 كوينز',
    costLabelEn: '1,350 Coins',
    playerIds: ['p_cm_2', 'p_cb_1', 'p_cm_1', 'p_lw_1', 'p_rw_1'],
    accent: '#8ab4d8',
    bgGradient: 'linear-gradient(135deg, rgba(13, 29, 50, 0.95) 0%, rgba(11, 22, 38, 0.96) 60%, rgba(19, 36, 56, 0.93) 100%)',
  },
];

export function MainMenu({
  save,
  gamepadConnected = false,
  mobilePadsCount = 0,
  cloudUser = null,
  cloudBusy = false,
  cloudSynced = false,
  onCloudSignIn,
  onCloudSignOut,
  onCloudSyncNow,
  onOpenLeaderboard,
  onNavigate,
  onOpenMatchHub,
  onOpenMobilePads,
  onUpdateSettings,
}: MainMenuProps) {
  const isAr = save.settings.language === 'ar';
  const device = useDeviceProfile();
  const isShortLandscape = device.isLandscape && device.height <= 520;
  const isCompactUI =
    save.settings.controlMode === 'TOUCH'
      ? true
      : save.settings.controlMode === 'DESKTOP'
      ? false
      : device.isMobile || (device.isTablet && !device.isLandscape);

  const [slideIdx, setSlideIdx] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);

  useEffect(() => {
    if (carouselPaused) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % FEATURED_PACK_SLIDES.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [carouselPaused]);

  const activeSlide = FEATURED_PACK_SLIDES[slideIdx];
  const activeSlidePlayers = useMemo(
    () =>
      activeSlide.playerIds.map((pid) => {
        const prof = getEffectivePlayer(getPlayerById(pid), save.playerLevels[pid] ?? 1);
        const portrait = getPlayerPortrait(pid);
        return { prof, portrait };
      }),
    [activeSlide, save.playerLevels],
  );

  const lineupPlayers = useMemo(
    () =>
      save.lineup11Ids
        .map((id) => getEffectivePlayer(getPlayerById(id), save.playerLevels[id] ?? 1))
        .sort((a, b) => b.ovr - a.ovr),
    [save.lineup11Ids, save.playerLevels],
  );

  const teamOvr = Math.round(
    lineupPlayers.reduce((sum, pl) => sum + pl.ovr, 0) / Math.max(1, lineupPlayers.length),
  );
  const activeCoach = getCoachById(save.settings.coachId);
  const activeFormation = save.settings.formation11;

  const { config: liveConfig } = useLiveConfig();
  const unclaimedEvents = liveConfig.events.filter(
    (e) => !(save.claimedEventIds ?? []).includes(e.id),
  ).length;
  const unclaimedGifts = liveConfig.gifts.filter(
    (g) => !(save.claimedGiftIds ?? []).includes(g.id),
  ).length;
  const liveBannerText = isAr
    ? liveConfig.settings.announcementAr || liveConfig.settings.announcementEn
    : liveConfig.settings.announcementEn || liveConfig.settings.announcementAr;

  const dailyStatus = getDailyRewardStatus(save);
  const seasonBadges = getSeasonHubBadges(save);
  const rewardsReadyCount =
    (dailyStatus.alreadyClaimed ? 0 : 1) +
    (seasonBadges.freeSpinReady ? 1 : 0) +
    seasonBadges.claimableMissions +
    unclaimedEvents +
    unclaimedGifts;

  // Classic eye-friendly 5-tab bar: المباريات · الفريق · العقود · المهام · المتجر
  const classicTabs = [
    {
      id: 'match',
      label: isAr ? 'المباريات' : 'Matches',
      sub: isAr ? 'ملاعب وتدريب' : 'Play & Train',
      icon: Compass,
      badge: null as string | null,
      primary: true,
      onClick: onOpenMatchHub,
    },
    {
      id: 'squad',
      label: isAr ? 'الفريق' : 'Team',
      sub: `OVR ${teamOvr}`,
      icon: Shield,
      badge: null,
      primary: false,
      onClick: () => onNavigate('SQUAD'),
    },
    {
      id: 'packs',
      label: isAr ? 'العقود' : 'Contracts',
      sub: `${PACK_CATALOG.length} ${isAr ? 'باكات' : 'Packs'}`,
      icon: PackageOpen,
      badge: 'NEW',
      primary: false,
      onClick: () => onNavigate('PACKS'),
    },
    {
      id: 'rewards',
      label: isAr ? 'المهام' : 'Missions',
      sub: rewardsReadyCount > 0 ? (isAr ? `${rewardsReadyCount} جاهزة` : `${rewardsReadyCount} ready`) : isAr ? 'المكافآت' : 'Rewards',
      icon: Award,
      badge: rewardsReadyCount > 0 ? String(rewardsReadyCount) : null,
      primary: false,
      onClick: () => onNavigate('REWARDS'),
    },
    {
      id: 'store',
      label: isAr ? 'المتجر' : 'Shop',
      sub: isAr ? 'الأساطير والـ GP' : 'Market & GP',
      icon: Gift,
      badge: null,
      primary: false,
      onClick: () => onNavigate('STORE'),
    },
  ];

  const goPrevSlide = () =>
    setSlideIdx((prev) => (prev - 1 + FEATURED_PACK_SLIDES.length) % FEATURED_PACK_SLIDES.length);
  const goNextSlide = () =>
    setSlideIdx((prev) => (prev + 1) % FEATURED_PACK_SLIDES.length);

  return (
    <div className="fixed inset-0 z-30 h-[100dvh] w-screen overflow-hidden flex flex-col justify-between text-[#eef2f6] bg-[#0b1626]">
      {/* Calm Classic Stadium Backdrop */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <img
          src={cristianoHeroBg}
          alt="Championship Arena"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-28 saturate-[0.7]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(10, 20, 36, 0.90) 0%, rgba(12, 24, 42, 0.78) 50%, rgba(9, 18, 32, 0.96) 100%)',
          }}
        />
      </div>

      {/* Clean Minimal Top Header — Removed Cluttered Nav Row */}
      <header
        className={`relative z-10 w-full flex items-center justify-between gap-3 px-4 sm:px-8 border-b border-[#d4af37]/20 bg-[#091322]/92 safe-pad-x safe-pad-t shrink-0 ${
          isShortLandscape ? 'py-1.5' : 'py-2.5'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg border border-[#d4af37]/50 bg-[#12243d] flex items-center justify-center shrink-0">
            <Trophy className="w-4 h-4 text-[#d4af37]" />
          </div>
          <div className="min-w-0">
            <div
              className={`${isShortLandscape ? 'text-sm' : 'text-base sm:text-lg'} font-extrabold tracking-wide text-[#f6f3e8] leading-tight whitespace-nowrap`}
              style={{ fontFamily: 'var(--font-display)' }}
            >
              PRO PITCH 2027
            </div>
            {!isShortLandscape && (
              <div className="text-[10px] text-[#b9c7d9] flex items-center gap-1.5 truncate">
                <span className="font-semibold text-[#e6edf5]">{isAr ? HOME_KIT.nameAr : HOME_KIT.name}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#d4af37] font-bold tabular-nums">OVR {teamOvr}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{activeFormation}</span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">{isAr ? activeCoach.nameAr : activeCoach.name}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {gamepadConnected && (
            <div
              className="flex items-center gap-1 text-[11px] font-bold text-emerald-300 whitespace-nowrap me-1"
              title={isAr ? 'يد التحكم متصلة' : 'Controller Connected'}
            >
              <Gamepad2 className="w-4 h-4 shrink-0" />
            </div>
          )}

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#102038] border border-[#d4af37]/25 text-[11px] sm:text-xs font-bold tabular-nums whitespace-nowrap text-[#e7ca6a]">
            <Coins className="w-3.5 h-3.5 shrink-0" />
            <span>{save.coins.toLocaleString()}</span>
            <span className="text-white/25 hidden sm:inline" aria-hidden="true">|</span>
            <span className="text-[#cbd8e6] hidden sm:inline">{(save.gp ?? 0).toLocaleString()} GP</span>
          </div>

          {onOpenMobilePads && (
            <button
              type="button"
              onClick={onOpenMobilePads}
              title={isAr ? 'دراعات الموبايل' : 'Mobile Pads'}
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg border border-white/12 bg-[#102038] hover:bg-[#172d4d] text-[#d6e2ef] text-[11px] font-bold cursor-pointer whitespace-nowrap"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#d4af37]" />
              <span className="hidden md:inline">
                {isAr ? 'دراعات' : 'Pads'}
                {mobilePadsCount > 0 ? ` (${mobilePadsCount})` : ''}
              </span>
            </button>
          )}

          {onCloudSignIn && !cloudUser && (
            <button
              type="button"
              disabled={cloudBusy}
              onClick={onCloudSignIn}
              title={isAr ? 'حفظ سحابي' : 'Cloud Save'}
              className="flex items-center justify-center w-8 h-8 rounded-lg border border-white/12 bg-[#102038] hover:bg-[#172d4d] text-[#cbd8e6] cursor-pointer shrink-0 disabled:opacity-50"
            >
              <Cloud className="w-4 h-4" />
            </button>
          )}

          {cloudUser && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={cloudBusy}
                onClick={onCloudSyncNow}
                title={cloudSynced ? (isAr ? 'متزامن' : 'Synced') : isAr ? 'مزامنة السحابة' : 'Sync Cloud'}
                className="flex items-center justify-center w-8 h-8 rounded-lg border border-emerald-400/35 bg-emerald-950/50 text-emerald-300 cursor-pointer shrink-0 disabled:opacity-50"
              >
                <CloudCheck className="w-4 h-4" />
              </button>
              {onCloudSignOut && (
                <button
                  type="button"
                  onClick={onCloudSignOut}
                  title={isAr ? 'تسجيل خروج' : 'Sign Out'}
                  aria-label={isAr ? 'تسجيل خروج' : 'Sign Out'}
                  className="flex items-center justify-center w-8 h-8 rounded-lg border border-white/12 bg-[#102038] hover:bg-[#172d4d] text-[#cbd8e6] cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {onOpenLeaderboard && (
            <button
              type="button"
              onClick={onOpenLeaderboard}
              title={isAr ? 'المتصدرون' : 'Leaderboard'}
              aria-label={isAr ? 'المتصدرون' : 'Leaderboard'}
              className="flex items-center justify-center w-8 h-8 rounded-lg border border-white/12 bg-[#102038] hover:bg-[#172d4d] text-[#d4af37] cursor-pointer shrink-0"
            >
              <Award className="w-4 h-4" />
            </button>
          )}

          <PWAInstallButton isAr={isAr} compact={isShortLandscape} />

          <button
            type="button"
            onClick={() => void requestFullscreenLandscape()}
            title={isAr ? 'شاشة كاملة' : 'Fullscreen'}
            aria-label={isAr ? 'شاشة كاملة' : 'Fullscreen'}
            className="hidden sm:flex items-center justify-center w-8 h-8 rounded-lg border border-white/12 bg-[#102038] hover:bg-[#172d4d] text-[#cbd8e6] cursor-pointer shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              const cur = save.settings.controlMode ?? 'AUTO';
              const next = cur === 'AUTO' ? 'TOUCH' : cur === 'TOUCH' ? 'DESKTOP' : 'AUTO';
              onUpdateSettings({ controlMode: next });
            }}
            title={isAr ? 'تبديل وضع الواجهة' : 'Toggle Interface Mode'}
            className="hidden md:flex items-center justify-center w-8 h-8 rounded-lg border border-white/12 bg-[#102038] hover:bg-[#172d4d] text-[#cbd8e6] cursor-pointer shrink-0"
          >
            {isCompactUI ? <Smartphone className="w-4 h-4" /> : <Monitor className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => onUpdateSettings({ language: isAr ? 'en' : 'ar' })}
            className="flex items-center gap-1 px-2 py-1.5 text-[11px] font-bold text-[#e6edf5] border border-white/12 bg-[#102038] rounded-lg hover:bg-[#172d4d] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{isAr ? 'EN' : 'AR'}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('ADMIN')}
            title={isAr ? 'لوحة التحكم' : 'Control App'}
            aria-label={isAr ? 'لوحة التحكم' : 'Control App'}
            className="hidden sm:flex items-center justify-center w-8 h-8 rounded-lg border border-white/12 bg-[#102038] hover:bg-[#172d4d] text-[#cbd8e6] cursor-pointer shrink-0"
          >
            <Sliders className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('SETTINGS')}
            aria-label={isAr ? 'الإعدادات' : 'Settings'}
            className="flex items-center justify-center w-8 h-8 rounded-lg border border-white/12 bg-[#102038] hover:bg-[#172d4d] text-[#f1f5f9] cursor-pointer shrink-0"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {(liveBannerText || liveConfig.settings.maintenanceNotice) && !isShortLandscape && (
        <div
          className={`relative z-10 w-full px-4 py-1 text-center text-[11px] font-semibold border-b shrink-0 ${
            liveConfig.settings.maintenanceNotice
              ? 'bg-amber-950/60 border-[#d4af37]/30 text-amber-100'
              : 'bg-[#0e1d33]/90 border-white/10 text-[#d1dce8]'
          }`}
        >
          <span>{liveBannerText}</span>
        </div>
      )}

      {/* Center Stage: Auto-Rotating Featured Pack Carousel featuring Weekly Stars with Real Player Portraits */}
      <main
        className={`relative z-10 flex-1 min-h-0 w-full max-w-6xl mx-auto flex flex-col items-center justify-center ${
          isShortLandscape ? 'px-3 py-1.5 gap-2' : 'px-4 sm:px-8 py-4 sm:py-5 gap-4'
        } safe-pad-x`}
      >
        <div
          className="relative w-full rounded-2xl border border-[#d4af37]/35 shadow-2xl overflow-hidden transition-all duration-500"
          style={{ background: activeSlide.bgGradient }}
          onMouseEnter={() => setCarouselPaused(true)}
          onMouseLeave={() => setCarouselPaused(false)}
        >
          {/* Subtle Classic Gold Corner Hairline */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d4af37]/75 to-transparent" />

          <div
            className={`flex flex-col ${
              isShortLandscape ? 'p-3 gap-2' : 'p-5 sm:p-7 gap-5'
            }`}
          >
            {/* Header Row of Featured Pack */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-1 min-w-0">
                <span
                  className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold tracking-wider uppercase w-fit"
                  style={{ color: activeSlide.accent }}
                >
                  <Star className="w-3.5 h-3.5 fill-current" />
                  <span>{isAr ? activeSlide.tagAr : activeSlide.tagEn}</span>
                </span>
                <h1
                  className={`${
                    isShortLandscape ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-4xl'
                  } font-extrabold text-[#f7f4eb] leading-tight`}
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {isAr ? activeSlide.titleAr : activeSlide.titleEn}
                </h1>
                {!isShortLandscape && (
                  <p className="text-xs sm:text-sm text-[#c4d1e0] max-w-xl leading-relaxed">
                    {isAr ? activeSlide.subtitleAr : activeSlide.subtitleEn}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate('PACKS')}
                  className="px-5 py-2.5 rounded-xl bg-[#d4af37] hover:bg-[#e1be4d] text-[#0c1829] font-extrabold text-xs sm:text-sm cursor-pointer shadow-lg transition-colors whitespace-nowrap"
                >
                  {isAr ? `افتح الباكدج · ${activeSlide.costLabelAr}` : `Open Pack · ${activeSlide.costLabelEn}`}
                </button>
              </div>
            </div>

            {/* Featured Players Row — Crisp Real Portrait Photos for Every Player */}
            <div
              className={`grid grid-cols-5 ${
                isShortLandscape ? 'gap-2' : 'gap-2.5 sm:gap-4'
              }`}
            >
              {activeSlidePlayers.map(({ prof, portrait }) => (
                <button
                  key={`${activeSlide.id}_${prof.id}`}
                  type="button"
                  onClick={() => onNavigate('PACKS')}
                  className="group relative flex flex-col rounded-xl border border-[#d4af37]/30 bg-[#0b1729]/90 hover:border-[#d4af37]/80 transition-all overflow-hidden text-start cursor-pointer shadow-md"
                >
                  <div
                    className={`relative w-full ${
                      isShortLandscape ? 'aspect-[4/3]' : 'aspect-[4/4.2]'
                    } bg-[#132642] overflow-hidden`}
                  >
                    {portrait ? (
                      <img
                        src={portrait.src}
                        alt={isAr ? prof.nameAr : prof.name}
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                        style={portrait.zoom ? { transform: `scale(${portrait.zoom})` } : undefined}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-lg font-black text-[#d4af37]">
                        {prof.number}
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#091322] via-transparent to-transparent" />
                    <span className="absolute top-1.5 start-1.5 px-1.5 py-0.5 rounded bg-[#091322]/85 border border-[#d4af37]/50 text-[10px] sm:text-xs font-black text-[#e8cb6e] tabular-nums leading-none">
                      {prof.ovr}
                    </span>
                    <span className="absolute top-1.5 end-1.5 px-1.5 py-0.5 rounded bg-[#091322]/80 text-[9px] font-bold text-[#dce6f2] leading-none">
                      {prof.position}
                    </span>
                  </div>
                  <div className="px-2 py-1.5 flex items-center justify-between gap-1 bg-[#0b1729]">
                    <span className="text-[10px] sm:text-xs font-bold text-[#f3f5f8] truncate">
                      {isAr ? prof.nameAr.split(' ')[0] : prof.name.split(' ').slice(-1)[0]}
                    </span>
                    <span className="text-[9px] text-[#9fb1c6] font-semibold hidden sm:inline">
                      #{prof.number}
                    </span>
                  </div>
                </button>
              ))}
            </div>

            {/* Carousel Controls + Quick Club Record */}
            <div className="flex items-center justify-between gap-3 pt-1 border-t border-white/10">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={isAr ? goNextSlide : goPrevSlide}
                  aria-label={isAr ? 'الباكدج السابق' : 'Previous Pack'}
                  className="w-7 h-7 rounded-lg border border-white/15 bg-[#0e1e33] hover:bg-[#19304f] flex items-center justify-center text-[#e6edf5] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-1.5">
                  {FEATURED_PACK_SLIDES.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSlideIdx(idx)}
                      aria-label={isAr ? s.titleAr : s.titleEn}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        idx === slideIdx ? 'w-6 bg-[#d4af37]' : 'w-2 bg-white/25 hover:bg-white/45'
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={isAr ? goPrevSlide : goNextSlide}
                  aria-label={isAr ? 'الباكدج التالي' : 'Next Pack'}
                  className="w-7 h-7 rounded-lg border border-white/15 bg-[#0e1e33] hover:bg-[#19304f] flex items-center justify-center text-[#e6edf5] cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 sm:gap-3 text-[11px] font-semibold text-[#c1cfdf] tabular-nums">
                <button
                  type="button"
                  onClick={() => onNavigate('CUP')}
                  className="hidden sm:inline-flex items-center gap-1.5 hover:text-[#d4af37] cursor-pointer transition-colors"
                >
                  <Trophy className="w-3.5 h-3.5 text-[#d4af37]" />
                  <span>{isAr ? 'البطولات' : 'Cups'} ({save.cup.titles})</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('MULTIPLAYER')}
                  className="hidden sm:inline-flex items-center gap-1.5 hover:text-[#d4af37] cursor-pointer transition-colors"
                >
                  <Users className="w-3.5 h-3.5 text-[#8ab4d8]" />
                  <span>{isAr ? 'فرند ماتش' : 'Friend Match'}</span>
                </button>
                <span className="text-white/20 hidden sm:inline">|</span>
                <span>
                  {save.wins}W · {save.draws}D · {save.losses}L
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Classic Calm 5-Tab Bottom Navigation Bar: المباريات · الفريق · العقود · المهام · المتجر */}
      <nav
        aria-label={isAr ? 'القائمة الرئيسية' : 'Main Navigation'}
        className={`relative z-10 w-full border-t border-[#d4af37]/25 bg-[#091322]/96 safe-pad-x safe-pad-b shrink-0 ${
          isShortLandscape ? 'py-1.5 px-3' : 'py-2.5 sm:py-3 px-4 sm:px-8'
        }`}
      >
        <div className="max-w-5xl mx-auto grid grid-cols-5 gap-2 sm:gap-3">
          {classicTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={tab.onClick}
                className={`relative group flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2.5 rounded-xl border transition-all cursor-pointer ${
                  isShortLandscape ? 'py-1.5 px-2' : 'py-2.5 sm:py-3 px-2 sm:px-4'
                } ${
                  tab.primary
                    ? 'bg-[#d4af37] hover:bg-[#e1be4d] border-[#e8cb6e] text-[#0b1626] shadow-lg'
                    : 'bg-[#102038] hover:bg-[#172e4f] border-white/12 hover:border-[#d4af37]/45 text-[#eef2f6]'
                }`}
              >
                {tab.badge && (
                  <span
                    className={`absolute -top-1.5 end-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-black leading-none shadow ${
                      tab.badge === 'NEW'
                        ? 'bg-[#d4af37] text-[#0b1626]'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
                <Icon
                  className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 ${
                    tab.primary ? 'text-[#0b1626]' : 'text-[#d4af37]'
                  }`}
                />
                <div className="flex flex-col items-center sm:items-start leading-tight min-w-0">
                  <span className="text-[11px] sm:text-sm font-extrabold truncate">
                    {tab.label}
                  </span>
                  {!isShortLandscape && (
                    <span
                      className={`hidden md:inline text-[10px] font-medium truncate ${
                        tab.primary ? 'text-[#1c2f47]' : 'text-[#9cb0c7]'
                      }`}
                    >
                      {tab.sub}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
