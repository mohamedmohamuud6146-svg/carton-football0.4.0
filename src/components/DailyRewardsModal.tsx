import { useState } from 'react';
import { Check, Coins, FastForward, Gift, PackageOpen, Sparkles, X } from 'lucide-react';
import { HOME_KIT, PACK_CATALOG } from '../data/players';
import type { PlayerProfile, SaveData } from '../types/game';
import {
  DAILY_REWARD_SCHEDULE,
  claimDailyReward,
  getDailyRewardStatus,
} from '../utils/storage';
import { PlayerCard } from './PlayerCard';

interface DailyRewardsModalProps {
  save: SaveData;
  isAr: boolean;
  onSaveChange: (next: SaveData) => void;
  onClose: () => void;
}

export function DailyRewardsModal({
  save,
  isAr,
  onSaveChange,
  onClose,
}: DailyRewardsModalProps) {
  const status = getDailyRewardStatus(save);
  const [revealList, setRevealList] = useState<Array<{
    player: PlayerProfile;
    isDuplicate: boolean;
    refund: number;
  }> | null>(null);
  const [revealPackName, setRevealPackName] = useState('');
  const [revealIndex, setRevealIndex] = useState(0);
  const [claimedSummary, setClaimedSummary] = useState<{
    day: number;
    coins: number;
    gp: number;
    packName?: string;
    refund: number;
  } | null>(null);

  const handleClaim = () => {
    const res = claimDailyReward(save);
    if (!res.ok || !res.reward) return;
    onSaveChange(res.nextSave);
    setClaimedSummary({
      day: res.reward.day,
      coins: res.coinsAdded,
      gp: res.gpAdded,
      packName: res.pack ? (isAr ? res.pack.nameAr : res.pack.name) : undefined,
      refund: res.totalRefund,
    });
    if (res.pulled.length > 0 && res.pack) {
      setRevealPackName(isAr ? res.pack.nameAr : res.pack.name);
      setRevealList(res.pulled);
      setRevealIndex(0);
    }
  };

  if (revealList && revealList.length > 0) {
    const current = revealList[revealIndex];
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#04091d]/96 p-6">
        <div className="flex items-center gap-2 text-amber-300 font-extrabold text-sm mb-2">
          <PackageOpen className="w-4 h-4" />
          <span>{revealPackName}</span>
        </div>
        <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs mb-5 tabular-nums">
          <Sparkles className="w-3.5 h-3.5" />
          <span>
            {revealIndex + 1} / {revealList.length}
          </span>
        </div>

        <div key={current.player.id + revealIndex} className="anim-card-reveal flex flex-col items-center gap-4">
          <PlayerCard
            player={current.player}
            isAr={isAr}
            kitColor={HOME_KIT.primary}
            accentColor={HOME_KIT.accent}
            size="lg"
          />
          {current.isDuplicate ? (
            <div className="text-sm font-extrabold text-amber-300 tabular-nums">
              {isAr
                ? `لاعب مكرر · تعويض +${current.refund} كوينز`
                : `Duplicate · +${current.refund} coins refunded`}
            </div>
          ) : (
            <div className="text-sm font-extrabold text-emerald-300">
              {isAr ? 'تم ضم اللاعب إلى ناديك!' : 'Signed to your club!'}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 mt-7">
          {revealIndex < revealList.length - 1 ? (
            <>
              <button
                type="button"
                onClick={() => setRevealIndex((i) => i + 1)}
                className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#051034] font-extrabold text-sm rounded-xl cursor-pointer"
              >
                {isAr ? 'البطاقة التالية' : 'Next Card'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRevealList(null);
                  setRevealIndex(0);
                }}
                className="flex items-center gap-1.5 px-4 py-2.5 border border-white/20 text-slate-200 font-bold text-sm rounded-xl hover:bg-white/10 cursor-pointer"
              >
                <FastForward className="w-4 h-4" />
                <span>{isAr ? 'تخطي' : 'Skip'}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setRevealList(null);
                setRevealIndex(0);
              }}
              className="px-8 py-2.5 bg-amber-400 hover:bg-amber-300 text-[#051034] font-extrabold text-sm rounded-xl cursor-pointer"
            >
              {isAr ? 'متابعة' : 'Continue'}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030719]/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[92vh] overflow-y-auto pitch-scroll rounded-3xl border border-amber-300/35 shadow-2xl p-5 sm:p-7 text-white anim-slide-up"
        style={{
          background:
            'radial-gradient(ellipse at 15% 0%, rgba(251,191,36,0.18) 0%, transparent 45%), linear-gradient(165deg, #0d1f66 0%, #07103b 60%, #050a24 100%)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-300/50 flex items-center justify-center shrink-0">
              <Gift className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                {isAr ? 'مكافآت الدخول اليومي' : 'Daily Login Rewards'}
              </h2>
              <p className="text-xs text-blue-200/85 mt-0.5 tabular-nums">
                {isAr
                  ? `سلسلة الدخول: اليوم ${status.activeDay} من 7 · كوينز وباكات مجانية يومياً`
                  : `Streak: Day ${status.activeDay} of 7 · Free coins & pack drops every day`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="p-2 rounded-full border border-white/15 text-blue-100 hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {claimedSummary && (
          <div className="mb-4 px-4 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs sm:text-sm font-extrabold flex flex-wrap items-center justify-between gap-2 tabular-nums">
            <span>
              {isAr
                ? `تم استلام مكافأة اليوم ${claimedSummary.day}!`
                : `Day ${claimedSummary.day} Reward Claimed!`}
            </span>
            <span>
              +{claimedSummary.coins.toLocaleString()} {isAr ? 'كوينز' : 'Coins'} · +{claimedSummary.gp.toLocaleString()} GP
              {claimedSummary.packName ? ` · ${claimedSummary.packName}` : ''}
              {claimedSummary.refund > 0 ? ` (+${claimedSummary.refund} ${isAr ? 'تعويض' : 'refund'})` : ''}
            </span>
          </div>
        )}

        {/* 7-Day Reward Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 mb-5">
          {DAILY_REWARD_SCHEDULE.map((tier) => {
            const packDef = tier.packId ? PACK_CATALOG.find((pk) => pk.id === tier.packId) : null;
            const isClaimed =
              tier.day < status.activeDay || (tier.day === status.activeDay && status.alreadyClaimed);
            const isToday = tier.day === status.activeDay && !status.alreadyClaimed;
            const isGrand = tier.day === 7;

            return (
              <div
                key={tier.day}
                className={`relative rounded-2xl p-3 border flex flex-col justify-between gap-2 transition-all ${
                  isGrand ? 'col-span-2 sm:col-span-2' : ''
                } ${
                  isToday
                    ? 'border-amber-300 bg-amber-400/18 shadow-lg shadow-amber-500/15 ring-1 ring-amber-300/60'
                    : isClaimed
                    ? 'border-emerald-400/35 bg-emerald-500/10 opacity-85'
                    : packDef
                    ? 'border-fuchsia-400/40 bg-fuchsia-500/10'
                    : 'border-white/12 bg-white/5'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-[11px] font-extrabold tabular-nums ${
                      isToday ? 'text-amber-300' : isClaimed ? 'text-emerald-300' : 'text-blue-200'
                    }`}
                  >
                    {isAr ? `اليوم ${tier.day}` : `DAY ${tier.day}`}
                  </span>
                  {isClaimed ? (
                    <span className="w-5 h-5 rounded-full bg-emerald-400 text-[#051034] flex items-center justify-center">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  ) : isToday ? (
                    <span className="text-[10px] font-extrabold text-amber-200">
                      {isAr ? 'اليوم' : 'TODAY'}
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-amber-300 tabular-nums">
                    <Coins className="w-4 h-4 shrink-0" />
                    <span>+{tier.coins.toLocaleString()}</span>
                  </div>
                  <div className="text-[11px] font-bold text-sky-200/90 tabular-nums">
                    +{tier.gp.toLocaleString()} GP
                  </div>
                  {packDef && (
                    <div
                      className="mt-0.5 inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2 py-1 rounded-lg border border-white/15 w-fit"
                      style={{
                        backgroundColor: `${packDef.accent}24`,
                        color: packDef.accent,
                      }}
                    >
                      <PackageOpen className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{isAr ? packDef.nameAr : packDef.name}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
          <div className="text-xs text-blue-200/80">
            {status.alreadyClaimed
              ? isAr
                ? 'تم استلام مكافأة اليوم — عد غداً لمتابعة سلسلتك!'
                : "Today's reward claimed — come back tomorrow to keep your streak!"
              : status.todayTier.packId
              ? isAr
                ? 'مكافأة اليوم تتضمن باك لاعبين مجاني!'
                : "Today's reward includes a FREE player pack drop!"
              : isAr
              ? 'استلم مكافأتك اليومية لتقترب من الباك المجاني القادم!'
              : 'Claim today to unlock upcoming free pack drops!'}
          </div>

          {status.alreadyClaimed ? (
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-white font-extrabold text-sm cursor-pointer"
            >
              {isAr ? 'حسناً' : 'Done'}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleClaim}
              className="flex items-center gap-2 px-7 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 text-[#051034] font-extrabold text-sm shadow-lg active:scale-95 transition-transform cursor-pointer"
            >
              <Gift className="w-4 h-4" />
              <span>
                {isAr
                  ? `استلم مكافأة اليوم ${status.activeDay}`
                  : `Claim Day ${status.activeDay} Reward`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
