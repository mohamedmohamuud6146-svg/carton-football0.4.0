import { useState } from 'react';
import { ArrowLeft, Check, Coins, Disc3, Gift, Trophy } from 'lucide-react';
import { PACK_CATALOG } from '../data/players';
import { useLiveConfig } from '../services/liveConfigClient';
import type { LiveEvent, LiveGiftDrop, SaveData } from '../types/game';
import { getDailyRewardStatus } from '../utils/storage';
import { DailyRewardsModal } from './DailyRewardsModal';
import { getSeasonHubBadges, SeasonHubModal, type SeasonHubTab } from './SeasonHubModal';
import heroStadiumBg from '../assets/images/efootball_hero_stadium_1797683395482.jpg';

interface RewardsScreenProps {
  save: SaveData;
  onSaveChange: (next: SaveData) => void;
  onBack: () => void;
}

export function RewardsScreen({ save, onSaveChange, onBack }: RewardsScreenProps) {
  const isAr = save.settings.language === 'ar';
  const [showDailyModal, setShowDailyModal] = useState(false);
  const [seasonTab, setSeasonTab] = useState<SeasonHubTab | null>(null);

  const dailyStatus = getDailyRewardStatus(save);
  const dailyClaimed = dailyStatus.alreadyClaimed;
  const seasonBadges = getSeasonHubBadges(save);
  const seasonXp =
    save.wins * 120 + save.goalsScored * 40 + save.matchesPlayed * 50 + save.packHistory.length * 30;
  const todayPackDef = dailyStatus.todayTier.packId
    ? PACK_CATALOG.find((pk) => pk.id === dailyStatus.todayTier.packId)
    : null;

  const { config: liveConfig } = useLiveConfig();
  const claimedEvents = save.claimedEventIds ?? [];
  const claimedGifts = save.claimedGiftIds ?? [];

  const claimEvent = (ev: LiveEvent) => {
    if (claimedEvents.includes(ev.id)) return;
    onSaveChange({
      ...save,
      coins: save.coins + ev.rewardCoins,
      gp: (save.gp ?? 0) + ev.rewardGp,
      claimedEventIds: [...claimedEvents, ev.id],
    });
  };

  const claimGift = (g: LiveGiftDrop) => {
    if (claimedGifts.includes(g.id)) return;
    onSaveChange({
      ...save,
      coins: save.coins + g.coins,
      gp: (save.gp ?? 0) + g.gp,
      claimedGiftIds: [...claimedGifts, g.id],
    });
  };

  const unclaimedLiveCount =
    liveConfig.events.filter((e) => !claimedEvents.includes(e.id)).length +
    liveConfig.gifts.filter((g) => !claimedGifts.includes(g.id)).length;

  const readyTotal =
    (dailyClaimed ? 0 : 1) +
    (seasonBadges.freeSpinReady ? 1 : 0) +
    seasonBadges.claimableMissions +
    unclaimedLiveCount;

  return (
    <div className="fixed inset-0 z-30 flex flex-col text-white overflow-y-auto pitch-scroll bg-[#04091e]">
      <div className="fixed inset-0 pointer-events-none">
        <img
          src={heroStadiumBg}
          alt="Stadium"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-35"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(4, 9, 30, 0.88) 0%, rgba(5, 13, 42, 0.78) 50%, rgba(3, 7, 22, 0.96) 100%)',
          }}
        />
      </div>

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between gap-4 px-5 sm:px-8 py-4 border-b border-white/10 bg-[#04091e]/85 backdrop-blur-md safe-pad-x safe-pad-t">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border border-white/20 rounded-lg hover:bg-white/10 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isAr ? 'رجوع' : 'Back'}</span>
          </button>
          <h2 className="text-lg sm:text-xl font-extrabold whitespace-nowrap">
            {isAr ? 'قائمة المكافآت' : 'Rewards'}
          </h2>
        </div>

        <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold tabular-nums text-amber-300 whitespace-nowrap">
          <Coins className="w-4 h-4 shrink-0" />
          <span>{save.coins.toLocaleString()}</span>
          <span className="text-white/25" aria-hidden="true">·</span>
          <span className="text-sky-200">{(save.gp ?? 0).toLocaleString()} GP</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 py-8 flex flex-col gap-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <h1
              className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white"
              style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
            >
              {isAr ? 'مكافآت اليوم والموسم' : 'Daily & Season Rewards'}
            </h1>
            <p className="text-sm text-blue-100/75 mt-1.5">
              {isAr
                ? 'استلم جوائز الدخول اليومي، أدر عجلة الحظ، وأكمل مهام الموسم لجمع الكوينز وبطاقات النجوم.'
                : 'Claim daily login bonuses, spin the wheel, and complete season missions for coins and star cards.'}
            </p>
          </div>
          <div className="text-xs font-bold text-cyan-200 tabular-nums">
            <span>{isAr ? 'متاح الآن:' : 'Ready:'} {readyTotal}</span>
            <span className="mx-2 text-white/30" aria-hidden="true">·</span>
            <span>{seasonXp.toLocaleString()} XP</span>
          </div>
        </div>

        {/* Live Events & Admin Gift Drops */}
        {(liveConfig.events.length > 0 || liveConfig.gifts.length > 0) && (
          <section className="flex flex-col gap-3">
            <h2 className="text-base sm:text-lg font-extrabold text-amber-300">
              {isAr ? 'الأحداث والهدايا الحية' : 'Live Events & Gift Drops'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {liveConfig.events.map((ev) => {
                const claimed = claimedEvents.includes(ev.id);
                return (
                  <div
                    key={ev.id}
                    className="p-5 rounded-xl border border-white/15 bg-[#08133a]/90 flex flex-col justify-between gap-3"
                    style={{ borderInlineStartWidth: 4, borderInlineStartColor: ev.accent }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span
                          className="px-2 py-0.5 rounded text-[10px] font-black text-[#030a24]"
                          style={{ backgroundColor: ev.accent }}
                        >
                          {isAr ? ev.badgeAr : ev.badgeEn}
                        </span>
                        <span className="text-[11px] font-extrabold text-amber-300 tabular-nums">
                          +{ev.rewardCoins.toLocaleString()} · +{ev.rewardGp.toLocaleString()} GP
                        </span>
                      </div>
                      <h3 className="text-base font-extrabold text-white">
                        {isAr ? ev.titleAr : ev.titleEn}
                      </h3>
                      <p className="text-xs text-blue-100/75 mt-1">
                        {isAr ? ev.descAr : ev.descEn}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={claimed}
                      onClick={() => claimEvent(ev)}
                      className={`w-full py-2 rounded-lg text-xs font-black cursor-pointer transition-colors ${
                        claimed
                          ? 'bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 cursor-default'
                          : 'bg-amber-400 hover:bg-amber-300 text-[#030a24]'
                      }`}
                    >
                      {claimed
                        ? isAr
                          ? '✓ تم استلام مكافأة الحدث'
                          : '✓ Event Reward Claimed'
                        : isAr
                        ? 'استلام مكافأة الحدث'
                        : 'Claim Event Reward'}
                    </button>
                  </div>
                );
              })}

              {liveConfig.gifts.map((g) => {
                const claimed = claimedGifts.includes(g.id);
                return (
                  <div
                    key={g.id}
                    className="p-5 rounded-xl border border-fuchsia-400/35 bg-[#120d36]/90 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="px-2 py-0.5 rounded bg-fuchsia-400 text-[#030a24] text-[10px] font-black">
                          {isAr ? 'هدية الإدارة' : 'ADMIN GIFT'}
                        </span>
                        <span className="text-[11px] font-extrabold text-sky-200 tabular-nums">
                          +{g.coins.toLocaleString()} · +{g.gp.toLocaleString()} GP
                        </span>
                      </div>
                      <h3 className="text-base font-extrabold text-white">
                        {isAr ? g.titleAr : g.titleEn}
                      </h3>
                    </div>
                    <button
                      type="button"
                      disabled={claimed}
                      onClick={() => claimGift(g)}
                      className={`w-full py-2 rounded-lg text-xs font-black cursor-pointer transition-colors ${
                        claimed
                          ? 'bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 cursor-default'
                          : 'bg-fuchsia-400 hover:bg-fuchsia-300 text-[#030a24]'
                      }`}
                    >
                      {claimed
                        ? isAr
                          ? '✓ تم استلام الهدية'
                          : '✓ Gift Claimed'
                        : isAr
                        ? 'استلام الهدية الآن'
                        : 'Claim Gift'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Dedicated Reward Cards */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 1. Daily Login Bonus */}
          <button
            type="button"
            onClick={() => setShowDailyModal(true)}
            className="flex flex-col justify-between gap-5 p-6 rounded-xl border border-white/15 bg-[#08133a]/85 hover:bg-[#0c1d56]/90 text-start transition-transform hover:-translate-y-0.5 cursor-pointer"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="w-11 h-11 rounded-lg bg-amber-400/20 text-amber-300 flex items-center justify-center shrink-0">
                {dailyClaimed ? <Check className="w-5 h-5" /> : <Gift className="w-5 h-5" />}
              </div>
              <span className="text-xs font-bold text-amber-300 tabular-nums">
                {isAr ? `اليوم ${dailyStatus.activeDay}/7` : `Day ${dailyStatus.activeDay}/7`}
              </span>
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-white">
                {isAr ? 'مكافأة الدخول اليومي' : 'Daily Login Bonus'}
              </h3>
              <p className="text-xs text-blue-100/75 mt-1 tabular-nums">
                {dailyClaimed
                  ? isAr
                    ? 'تم الاستلام اليوم — عرض جدول الـ 7 أيام'
                    : 'Claimed today — view 7-day calendar'
                  : `+${dailyStatus.todayTier.coins.toLocaleString()} Coins${
                      todayPackDef ? (isAr ? ' + باك مجاني' : ' + Free Pack') : ''
                    }`}
              </p>
            </div>
            <div className="text-xs font-extrabold text-amber-300">
              {dailyClaimed ? (isAr ? 'عرض التقويم' : 'View Calendar') : isAr ? 'استلم الآن' : 'Claim Now'}
            </div>
          </button>

          {/* 2. Lucky Spin Wheel */}
          <button
            type="button"
            onClick={() => setSeasonTab('SPIN')}
            className="flex flex-col justify-between gap-5 p-6 rounded-xl border border-white/15 bg-[#08133a]/85 hover:bg-[#0c1d56]/90 text-start transition-transform hover:-translate-y-0.5 cursor-pointer"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="w-11 h-11 rounded-lg bg-cyan-400/20 text-cyan-300 flex items-center justify-center shrink-0">
                <Disc3 className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-cyan-300">
                {seasonBadges.freeSpinReady
                  ? isAr
                    ? 'دورة مجانية'
                    : 'Free Spin'
                  : isAr
                  ? 'متاحة بالكوينز'
                  : 'Coins Spin'}
              </span>
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-white">
                {isAr ? 'عجلة الحظ اليومية' : 'Lucky Spin Wheel'}
              </h3>
              <p className="text-xs text-blue-100/75 mt-1">
                {isAr
                  ? 'فرصة للفوز بـ 1,500 كوينز أو بطاقة نجم عشوائية.'
                  : 'Win up to 1,500 coins, GP, or a random star player card.'}
              </p>
            </div>
            <div className="text-xs font-extrabold text-cyan-300">
              {isAr ? 'دوّر العجلة' : 'Spin Wheel'}
            </div>
          </button>

          {/* 3. Season Missions */}
          <button
            type="button"
            onClick={() => setSeasonTab('MISSIONS')}
            className="flex flex-col justify-between gap-5 p-6 rounded-xl border border-white/15 bg-[#08133a]/85 hover:bg-[#0c1d56]/90 text-start transition-transform hover:-translate-y-0.5 cursor-pointer"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="w-11 h-11 rounded-lg bg-emerald-400/20 text-emerald-300 flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-emerald-300 tabular-nums">
                {isAr
                  ? `${seasonBadges.claimableMissions} جاهزة`
                  : `${seasonBadges.claimableMissions} Ready`}
              </span>
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-white">
                {isAr ? 'المهام والتحديات' : 'Season Missions'}
              </h3>
              <p className="text-xs text-blue-100/75 mt-1">
                {isAr
                  ? 'سجّل أهدافاً وحقق انتصارات لفتح مكافآت كوينز وGP.'
                  : 'Score goals and win matches to unlock coins and GP rewards.'}
              </p>
            </div>
            <div className="text-xs font-extrabold text-emerald-300">
              {isAr ? 'فتح المهام' : 'Open Missions'}
            </div>
          </button>

          {/* 4. Season Pass */}
          <button
            type="button"
            onClick={() => setSeasonTab('PASS')}
            className="flex flex-col justify-between gap-5 p-6 rounded-xl border border-white/15 bg-[#08133a]/85 hover:bg-[#0c1d56]/90 text-start transition-transform hover:-translate-y-0.5 cursor-pointer"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="w-11 h-11 rounded-lg bg-sky-400/20 text-sky-300 flex items-center justify-center shrink-0">
                <Coins className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-sky-300 tabular-nums">
                {seasonXp.toLocaleString()} XP
              </span>
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-white">
                {isAr ? 'جوائز الموسم (Season Pass)' : 'Season Pass Tiers'}
              </h3>
              <p className="text-xs text-blue-100/75 mt-1">
                {isAr
                  ? 'كل مباراة وفوز وباك يرفع مستواك ويفتح جوائز جديدة.'
                  : 'Every match, win, and pack earns XP toward higher coin tiers.'}
              </p>
            </div>
            <div className="text-xs font-extrabold text-sky-300">
              {isAr ? 'استعراض الجوائز' : 'View Tiers'}
            </div>
          </button>
        </section>
      </main>

      {showDailyModal && (
        <DailyRewardsModal
          save={save}
          isAr={isAr}
          onSaveChange={onSaveChange}
          onClose={() => setShowDailyModal(false)}
        />
      )}

      {seasonTab && (
        <SeasonHubModal
          save={save}
          isAr={isAr}
          initialTab={seasonTab}
          onSaveChange={onSaveChange}
          onClose={() => setSeasonTab(null)}
        />
      )}
    </div>
  );
}
