import { useMemo } from 'react';
import {
  Coins,
  Gamepad2,
  Gift,
  Globe,
  Maximize2,
  Monitor,
  PackageOpen,
  Settings,
  Shield,
  ShoppingBag,
  Sliders,
  Smartphone,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { getCoachById } from '../data/coaches';
import { HOME_KIT, getEffectivePlayer, getPlayerById } from '../data/players';
import { useDeviceProfile } from '../hooks/useDeviceProfile';
import { useLiveConfig } from '../services/liveConfigClient';
import type { AppScreen, GameSettings, SaveData } from '../types/game';
import { getDailyRewardStatus } from '../utils/storage';
import { requestFullscreenLandscape } from './OrientationGuard';
import { PlayerCard } from './PlayerCard';
import { PWAInstallButton } from './PWAInstallButton';
import { getSeasonHubBadges } from './SeasonHubModal';
import cristianoHeroBg from '../assets/images/cristiano_hero_bg_1797701178080.jpg';

interface MainMenuProps {
  save: SaveData;
  gamepadConnected?: boolean;
  mobilePadsCount?: number;
  onNavigate: (screen: AppScreen) => void;
  onOpenMatchHub: () => void;
  onOpenMobilePads?: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
}

export function MainMenu({
  save,
  gamepadConnected = false,
  mobilePadsCount = 0,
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

  const activeIds = save.lineup11Ids;

  const lineupPlayers = useMemo(
    () =>
      activeIds
        .map((id) => getEffectivePlayer(getPlayerById(id), save.playerLevels[id] ?? 1))
        .sort((a, b) => b.ovr - a.ovr),
    [activeIds, save.playerLevels],
  );

  const teamOvr = Math.round(
    lineupPlayers.reduce((sum, pl) => sum + pl.ovr, 0) / Math.max(1, lineupPlayers.length),
  );
  const featuredStars = lineupPlayers.slice(0, 3);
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

  const navLinks: Array<{ label: string; screen?: AppScreen; action?: () => void; active?: boolean }> = [
    { label: isAr ? 'الرئيسية' : 'Home', active: true },
    { label: isAr ? 'فريقي' : 'Squad', screen: 'SQUAD' },
    { label: isAr ? 'المكافآت' : 'Rewards', screen: 'REWARDS' },
    { label: isAr ? 'الباكات' : 'Packs', screen: 'PACKS' },
    { label: isAr ? 'الكأس' : 'Cup', screen: 'CUP' },
    { label: isAr ? 'الملاعب' : 'Stadiums', action: onOpenMatchHub },
  ];

  const menuTiles = [
    {
      id: 'squad',
      label: isAr ? 'فريقي' : 'My Team',
      sub: `OVR ${teamOvr}`,
      icon: Shield,
      accent: 'text-cyan-300',
      onClick: () => onNavigate('SQUAD'),
    },
    {
      id: 'rewards',
      label: isAr ? 'المكافآت' : 'Rewards',
      sub:
        rewardsReadyCount > 0
          ? isAr
            ? `${rewardsReadyCount} جاهزة`
            : `${rewardsReadyCount} ready`
          : isAr
          ? 'يومي وموسمي'
          : 'Daily & Season',
      icon: Gift,
      accent: 'text-amber-300',
      onClick: () => onNavigate('REWARDS'),
    },
    {
      id: 'packs',
      label: isAr ? 'الباكات' : 'Packs',
      sub: isAr ? 'فتح البطاقات' : 'Open Drops',
      icon: PackageOpen,
      accent: 'text-sky-300',
      onClick: () => onNavigate('PACKS'),
    },
    {
      id: 'cup',
      label: isAr ? 'الكأس' : 'Cup',
      sub: isAr ? 'خروج المغلوب' : 'Knockout',
      icon: Trophy,
      accent: 'text-emerald-300',
      onClick: () => onNavigate('CUP'),
    },
    {
      id: 'friends',
      label: isAr ? 'فرند ماتش' : 'Friends',
      sub: isAr ? 'أونلاين / محلي' : 'Online / Local',
      icon: Users,
      accent: 'text-cyan-200',
      onClick: () => onNavigate('MULTIPLAYER'),
    },
    {
      id: 'store',
      label: isAr ? 'المتجر' : 'Shop',
      sub: isAr ? 'عروض النادي' : 'Club Offers',
      icon: ShoppingBag,
      accent: 'text-blue-200',
      onClick: () => onNavigate('STORE'),
    },
  ];

  return (
    <div className="fixed inset-0 z-30 h-[100dvh] w-screen overflow-hidden flex flex-col justify-between text-white bg-[#030820]">
      {/* Full-bleed Cristiano Legend Hero Backdrop */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <img
          src={cristianoHeroBg}
          alt="Football Legend"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-[72%_20%] sm:object-[68%_18%] opacity-90"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 72% 40%, rgba(2, 8, 28, 0.14) 0%, rgba(3, 8, 30, 0.56) 56%, rgba(2, 6, 22, 0.90) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background: isAr
              ? 'linear-gradient(270deg, rgba(2, 7, 26, 0.90) 0%, rgba(3, 9, 32, 0.52) 48%, rgba(2, 7, 26, 0.30) 100%)'
              : 'linear-gradient(90deg, rgba(2, 7, 26, 0.90) 0%, rgba(3, 9, 32, 0.52) 48%, rgba(2, 7, 26, 0.30) 100%)',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-28"
          style={{
            background: 'linear-gradient(to top, rgba(2, 6, 22, 0.94) 0%, transparent 100%)',
          }}
        />
      </div>

      {/* Compact Single-Row Top Bar (Fits cleanly in landscape phone!) */}
      <header
        className={`relative z-10 w-full flex items-center justify-between gap-4 px-4 sm:px-8 border-b border-white/10 bg-[#030820]/78 safe-pad-x safe-pad-t shrink-0 ${
          isShortLandscape ? 'py-1.5' : 'py-2.5 sm:py-3'
        }`}
      >
        <div
          className={`${isShortLandscape ? 'text-base' : 'text-lg sm:text-xl'} font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 italic`}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          PRO PITCH 2027
        </div>

        {!isCompactUI && !isShortLandscape && (
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-200">
            {navLinks.map((tab) => (
              <button
                key={tab.label}
                type="button"
                onClick={() => (tab.action ? tab.action() : tab.screen && onNavigate(tab.screen))}
                className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                  tab.active
                    ? 'text-cyan-300 border-b border-cyan-300'
                    : 'hover:text-white border-b border-transparent'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        )}

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {gamepadConnected && (
            <div
              className="flex items-center gap-1 text-[11px] font-bold text-emerald-300 whitespace-nowrap me-1"
              title={isAr ? 'يد التحكم متصلة' : 'Controller Connected'}
            >
              <Gamepad2 className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{isAr ? 'يد التحكم' : 'Pad'}</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold tabular-nums whitespace-nowrap text-amber-300 me-1">
            <Coins className="w-3.5 h-3.5 shrink-0" />
            <span>{save.coins.toLocaleString()}</span>
            <span className="text-white/25 hidden sm:inline" aria-hidden="true">·</span>
            <span className="text-sky-200 hidden sm:inline">{(save.gp ?? 0).toLocaleString()} GP</span>
          </div>

          <PWAInstallButton isAr={isAr} compact={isShortLandscape} />

          <button
            type="button"
            onClick={() => void requestFullscreenLandscape()}
            title={isAr ? 'شاشة كاملة بالعرض' : 'Fullscreen Landscape'}
            aria-label={isAr ? 'شاشة كاملة' : 'Fullscreen'}
            className="flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-white/15 hover:bg-white/10 text-cyan-200 cursor-pointer shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              const cur = save.settings.controlMode ?? 'AUTO';
              const next = cur === 'AUTO' ? 'TOUCH' : cur === 'TOUCH' ? 'DESKTOP' : 'AUTO';
              onUpdateSettings({ controlMode: next });
            }}
            title={isAr ? 'تبديل وضع الواجهة' : 'Toggle Interface Mode'}
            className="hidden sm:flex items-center justify-center w-8 h-8 rounded-lg border border-white/15 hover:bg-white/10 text-slate-200 cursor-pointer shrink-0"
          >
            {isCompactUI ? <Smartphone className="w-4 h-4" /> : <Monitor className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => onUpdateSettings({ language: isAr ? 'en' : 'ar' })}
            className="flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 text-[11px] sm:text-xs font-bold text-white border border-white/15 rounded-lg hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{isAr ? 'EN' : 'AR'}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('ADMIN')}
            title={isAr ? 'لوحة تحكم اللعبة' : 'Control App'}
            aria-label={isAr ? 'لوحة تحكم اللعبة' : 'Control App'}
            className="flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-cyan-300/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 cursor-pointer shrink-0"
          >
            <Sliders className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('SETTINGS')}
            aria-label={isAr ? 'الإعدادات' : 'Settings'}
            className="flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-white/15 hover:bg-white/10 text-white cursor-pointer shrink-0"
          >
            <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
      </header>

      {(liveBannerText || liveConfig.settings.maintenanceNotice) && !isShortLandscape && (
        <div
          className={`relative z-10 w-full px-4 py-1 text-center text-[11px] font-bold border-b shrink-0 ${
            liveConfig.settings.maintenanceNotice
              ? 'bg-amber-500/20 border-amber-300/35 text-amber-100'
              : 'bg-cyan-500/15 border-cyan-300/25 text-cyan-100'
          }`}
        >
          <span>{liveBannerText}</span>
        </div>
      )}

      {/* Zero-Scroll Main Hero + Complete Bottom Grid */}
      <main
        className={`relative z-10 flex-1 min-h-0 w-full max-w-7xl mx-auto flex flex-col justify-between safe-pad-x ${
          isShortLandscape ? 'px-4 py-2 gap-2' : 'px-5 sm:px-8 lg:px-12 py-4 sm:py-6 gap-4'
        }`}
      >
        <section className="flex-1 min-h-0 flex items-center justify-between gap-6">
          <div className={`max-w-lg flex flex-col ${isShortLandscape ? 'gap-1.5' : 'gap-3 sm:gap-4'}`}>
            <div className="text-[10px] sm:text-xs font-bold text-slate-200/95 flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="text-white">{isAr ? HOME_KIT.nameAr : HOME_KIT.name}</span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span className="tabular-nums text-amber-300">OVR {teamOvr}</span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span className="tabular-nums">{activeFormation}</span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span className="text-slate-200">{isAr ? activeCoach.nameAr : activeCoach.name}</span>
            </div>

            <h1
              className={`${
                isShortLandscape
                  ? 'text-3xl sm:text-4xl leading-none'
                  : 'text-4xl sm:text-5xl lg:text-7xl leading-[1.03]'
              } font-extrabold text-white italic drop-shadow-2xl`}
              style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
            >
              {isAr ? 'موسم الأبطال 2027' : 'Championship Season 2027'}
            </h1>

            {!isShortLandscape && (
              <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed max-w-md">
                {isAr
                  ? 'بلتز كير، مقصيات خلفية، مهارات بيس المخصصة، دعم يد التحكم، وطول ووزن حقيقي لكل لاعب.'
                  : 'Blitz Curler, overhead bicycle kicks, custom PES skill animations, gamepad support, and true player heights.'}
              </p>
            )}

            {/* Hero Actions — Start Match button removed cleanly from home screen */}
            <div className={`flex items-center gap-2.5 ${isShortLandscape ? 'pt-1' : 'pt-2'}`}>
              <button
                type="button"
                onClick={() => onNavigate('STORE')}
                className={`flex items-center justify-center gap-2 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 hover:brightness-110 text-[#0b0d14] font-black rounded-lg transition-transform active:scale-95 cursor-pointer shadow-xl whitespace-nowrap ${
                  isShortLandscape ? 'px-5 py-2 text-sm' : 'px-8 py-3 text-base'
                }`}
              >
                <Star className="w-4 h-4 fill-[#0b0d14]" />
                <span>{isAr ? 'أساطير' : 'Legends'}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('SQUAD')}
                className={`flex items-center justify-center gap-1.5 bg-[#050e2e]/85 hover:bg-[#0a1b52]/90 border border-white/20 text-white font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  isShortLandscape ? 'px-3.5 py-2 text-xs' : 'px-5 py-3 text-sm'
                }`}
              >
                <Shield className="w-3.5 h-3.5 text-cyan-300" />
                <span>{isAr ? 'خطة الفريق' : 'Game Plan'}</span>
              </button>

              {onOpenMobilePads && (
                <button
                  type="button"
                  onClick={onOpenMobilePads}
                  className={`flex items-center justify-center gap-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-100 font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    isShortLandscape ? 'px-3 py-2 text-xs' : 'px-4 py-3 text-sm'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5 text-emerald-300" />
                  <span>
                    {isAr ? 'دراعات الموبايل' : 'Mobile Pads'}
                    {mobilePadsCount && mobilePadsCount > 0 ? ` (${mobilePadsCount})` : ''}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Fanned Star Cards — kept sleek and proportional so nothing clips on mobile landscape */}
          {!isShortLandscape && (
            <div className="hidden md:flex items-center justify-end -space-x-6 rtl:space-x-reverse pe-2 shrink-0">
              {featuredStars.map((star, idx) => (
                <div
                  key={star.id}
                  style={{
                    transform:
                      idx === 0
                        ? 'rotate(-7deg) translateY(8px)'
                        : idx === 1
                        ? 'translateY(-8px) scale(1.06)'
                        : 'rotate(7deg) translateY(8px)',
                    zIndex: idx === 1 ? 10 : 5 - idx,
                  }}
                >
                  <PlayerCard
                    player={star}
                    isAr={isAr}
                    kitColor={HOME_KIT.primary}
                    accentColor={HOME_KIT.accent}
                    size="sm"
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Full Bottom Grid — ALL 6 sections always visible with ZERO scrolling */}
        <section
          className={`grid grid-cols-3 lg:grid-cols-6 shrink-0 ${
            isShortLandscape ? 'gap-1.5 pb-0.5' : 'gap-2.5'
          }`}
        >
          {menuTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={tile.onClick}
                className={`flex items-center gap-2 rounded-lg border border-white/15 bg-[#040c28]/85 hover:bg-[#0a1a4e]/92 text-start transition-colors cursor-pointer ${
                  isShortLandscape ? 'px-2.5 py-2' : 'px-3.5 py-3'
                }`}
              >
                <Icon className={`${isShortLandscape ? 'w-4 h-4' : 'w-5 h-5'} shrink-0 ${tile.accent}`} />
                <div className="min-w-0">
                  <div className={`${isShortLandscape ? 'text-[11px]' : 'text-xs sm:text-sm'} font-bold text-white truncate whitespace-nowrap`}>
                    {tile.label}
                  </div>
                  <div className={`${isShortLandscape ? 'text-[9px]' : 'text-[11px]'} text-slate-300/80 truncate whitespace-nowrap`}>
                    {tile.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </section>
      </main>

      {/* Quiet Compact Footer on taller viewports */}
      {!isShortLandscape && (
        <footer className="relative z-10 w-full px-5 sm:px-8 lg:px-12 py-2 border-t border-white/10 bg-[#030820]/82 flex items-center justify-between text-[11px] text-slate-300/85 safe-pad-x safe-pad-b shrink-0">
          <div className="flex items-center gap-2 tabular-nums">
            <span>{save.wins}W-{save.draws}D-{save.losses}L</span>
            <span aria-hidden="true">·</span>
            <span>{isAr ? 'الأهداف:' : 'Goals:'} {save.goalsScored}</span>
            <span aria-hidden="true">·</span>
            <span>{isAr ? 'البطولات:' : 'Cups:'} {save.cup.titles}</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">{isAr ? 'اللاعبون:' : 'Club:'} {save.ownedPlayerIds.length}</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('ADMIN')}
              className="text-cyan-300 hover:text-cyan-200 font-bold cursor-pointer whitespace-nowrap"
            >
              {isAr ? 'لوحة التحكم' : 'Control App'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('SETTINGS')}
              className="hover:text-white cursor-pointer whitespace-nowrap"
            >
              {isAr ? 'الإعدادات' : 'Settings'}
            </button>
          </div>
        </footer>
      )}
    </div>
  );
}
