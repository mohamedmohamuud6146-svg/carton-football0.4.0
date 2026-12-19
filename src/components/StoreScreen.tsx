import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Coins, Copy, Crown, PackageOpen, ShieldCheck, Shirt, Smartphone, Sparkles } from 'lucide-react';
import { AWAY_KIT, HOME_KIT, PLAYER_DATABASE, getPlayerGpCost } from '../data/players';
import { PlayerCard } from './PlayerCard';
import type { PlayerProfile, SaveData } from '../types/game';

interface StoreScreenProps {
  save: SaveData;
  onSaveChange?: (next: SaveData) => void;
  onOpenPacks: () => void;
  onBack: () => void;
}

interface VodafonePackage {
  id: string;
  egpPrice: number;
  coins: number;
  bonusGp: number;
  labelAr: string;
  labelEn: string;
}

const DEFAULT_VF_NUMBER = '01229877018';
const DEFAULT_VF_PACKAGES: VodafonePackage[] = [
  { id: 'vf_500', egpPrice: 35, coins: 500, bonusGp: 10000, labelAr: 'حزمة البداية', labelEn: 'Starter Pouch' },
  { id: 'vf_1500', egpPrice: 95, coins: 1500, bonusGp: 32000, labelAr: 'حزمة المحترفين', labelEn: 'Pro Bundle' },
  { id: 'vf_4000', egpPrice: 220, coins: 4000, bonusGp: 85000, labelAr: 'حزمة الأساطير', labelEn: 'Legends Vault' },
  { id: 'vf_10000', egpPrice: 490, coins: 10000, bonusGp: 220000, labelAr: 'حزمة الأبطال الكبرى', labelEn: 'Champions Chest' },
];

function getLegendCoinCost(p: PlayerProfile): number {
  if (p.ovr >= 97) return 3200;
  if (p.ovr >= 95) return 2400;
  if (p.ovr >= 94) return 1900;
  return 1500;
}

export function StoreScreen({ save, onSaveChange, onOpenPacks, onBack }: StoreScreenProps) {
  const isAr = save.settings.language === 'ar';
  const [notice, setNotice] = useState<string>('');
  const [walletNumber, setWalletNumber] = useState<string>(DEFAULT_VF_NUMBER);
  const [packages, setPackages] = useState<VodafonePackage[]>(DEFAULT_VF_PACKAGES);
  const [selectedPkgId, setSelectedPkgId] = useState<string>('vf_1500');
  const [senderPhone, setSenderPhone] = useState<string>('');
  const [transferRef, setTransferRef] = useState<string>('');
  const [copiedWallet, setCopiedWallet] = useState(false);
  const [vfBusy, setVfBusy] = useState(false);
  const [vfError, setVfError] = useState('');
  const [pendingOrder, setPendingOrder] = useState<{
    orderId: string;
    egpPrice: number;
    coins: number;
    bonusGp: number;
    confirmationCode: string;
  } | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);

  const [paymentMethods, setPaymentMethods] = useState<
    Array<{ id: string; live: boolean; configured: boolean; labelAr: string; labelEn: string }>
  >([
    { id: 'vodafone_cash', live: true, configured: true, labelAr: 'فودافون كاش', labelEn: 'Vodafone Cash' },
    { id: 'paymob', live: false, configured: false, labelAr: 'بطاقات / محافظ (Paymob)', labelEn: 'Cards / Wallets (Paymob)' },
    { id: 'stripe', live: false, configured: false, labelAr: 'بطاقة عالمية (Stripe)', labelEn: 'Global Card (Stripe)' },
  ]);
  const [selectedGateway, setSelectedGateway] = useState<'vodafone_cash' | 'paymob' | 'stripe'>('vodafone_cash');

  const legends = PLAYER_DATABASE.filter((p) => p.rarity === 'LEGEND').sort((a, b) => b.ovr - a.ovr);

  useEffect(() => {
    let active = true;
    fetch('/api/topup/vodafone/packages')
      .then((r) => r.json())
      .then((data) => {
        if (!active || !data?.ok) return;
        if (typeof data.walletNumber === 'string' && data.walletNumber.trim()) {
          setWalletNumber(data.walletNumber.trim());
        }
        if (Array.isArray(data.packages) && data.packages.length > 0) {
          setPackages(data.packages as VodafonePackage[]);
        }
      })
      .catch(() => {
        // fallback defaults already loaded
      });
    fetch('/api/payments/methods')
      .then((r) => r.json())
      .then((data) => {
        if (!active || !data?.ok || !Array.isArray(data.methods)) return;
        setPaymentMethods(data.methods);
      })
      .catch(() => {
        // keep defaults
      });
    return () => {
      active = false;
    };
  }, []);

  const copyWalletNumber = () => {
    try {
      void navigator.clipboard.writeText(walletNumber);
      setCopiedWallet(true);
      window.setTimeout(() => setCopiedWallet(false), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleCreateVodafoneOrder = async () => {
    setVfError('');
    setVerifiedSuccess(false);
    const cleaned = senderPhone.replace(/\D/g, '');
    if (!/^01[0125]\d{8}$/.test(cleaned)) {
      setVfError(
        isAr
          ? 'اكتب رقم محفظة فودافون كاش صحيح مكوّن من 11 رقم يبدأ بـ 01.'
          : 'Enter a valid 11-digit Egyptian wallet number starting with 01.',
      );
      return;
    }
    setVfBusy(true);
    try {
      const res = await fetch('/api/topup/vodafone/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bundleId: selectedPkgId,
          senderPhone: cleaned,
          transferRef: transferRef.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setVfError(String(data?.error ?? (isAr ? 'تعذر إنشاء طلب الشحن.' : 'Could not create order.')));
        return;
      }
      setPendingOrder({
        orderId: data.orderId,
        egpPrice: data.egpPrice,
        coins: data.coins,
        bonusGp: data.bonusGp,
        confirmationCode: data.confirmationCode,
      });
      setCodeInput('');
      setNotice(
        isAr
          ? `تم إصدار كود تأكيد الشحن: ${data.confirmationCode} — أدخله الآن لتفعيل الكوينز والعودة للعبة.`
          : `Confirmation code issued: ${data.confirmationCode} — enter it to redeem and return to game.`,
      );
    } catch {
      setVfError(isAr ? 'حدث خطأ في الاتصال بالخادم.' : 'Network error.');
    } finally {
      setVfBusy(false);
    }
  };

  const handleVerifyVodafoneCode = async () => {
    if (!pendingOrder || !onSaveChange) return;
    setVfError('');
    const normalized = codeInput.trim().toUpperCase();
    if (!/^VF-[A-Z0-9]{6}$/.test(normalized)) {
      setVfError(isAr ? 'صيغة الكود غير صحيحة (مثال: VF-AB12CD).' : 'Invalid code format (VF-XXXXXX).');
      return;
    }
    setVfBusy(true);
    try {
      const res = await fetch('/api/topup/vodafone/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: pendingOrder.orderId,
          code: normalized,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setVfError(String(data?.error ?? (isAr ? 'كود التأكيد غير صحيح.' : 'Invalid confirmation code.')));
        return;
      }
      const addedCoins = Number(data.coins) || 0;
      const addedGp = Number(data.bonusGp) || 0;
      onSaveChange({
        ...save,
        coins: save.coins + addedCoins,
        gp: (save.gp ?? 0) + addedGp,
        packHistory: [
          {
            id: `vf_${Date.now()}`,
            packId: `vodafone_${data.bundleId}`,
            packNameAr: `شحن فودافون كاش (+${addedCoins.toLocaleString()} كوينز)`,
            cost: 0,
            refundCoins: addedCoins,
            playerIds: [],
            timestamp: Date.now(),
          },
          ...save.packHistory.slice(0, 19),
        ],
      });
      setVerifiedSuccess(true);
      setPendingOrder(null);
      setNotice(
        isAr
          ? `✅ تم تأكيد الشحن بنجاح! +${addedCoins.toLocaleString()} كوينز و +${addedGp.toLocaleString()} GP — جاري تحويلك للعبة...`
          : `✅ Top-up verified! +${addedCoins.toLocaleString()} Coins & +${addedGp.toLocaleString()} GP — returning to game...`,
      );
      window.setTimeout(() => onBack(), 1500);
    } catch {
      setVfError(isAr ? 'حدث خطأ أثناء التحقق من الكود.' : 'Verification network error.');
    } finally {
      setVfBusy(false);
    }
  };

  const buyLegend = (player: PlayerProfile, currency: 'COINS' | 'GP') => {
    if (!onSaveChange) return;
    if (save.ownedPlayerIds.includes(player.id)) {
      setNotice(isAr ? `${player.nameAr} موجود بالفعل في ناديك!` : `${player.name} is already owned.`);
      return;
    }
    const coinCost = getLegendCoinCost(player);
    const gpCost = getPlayerGpCost(player);

    if (currency === 'COINS') {
      if (save.coins < coinCost) {
        setNotice(isAr ? 'رصيد الكوينز غير كافٍ — العب مباريات أو افتح مكافأة اليوم!' : 'Not enough Coins.');
        return;
      }
      onSaveChange({
        ...save,
        coins: save.coins - coinCost,
        ownedPlayerIds: [...save.ownedPlayerIds, player.id],
        playerLevels: { ...save.playerLevels, [player.id]: 1 },
        packHistory: [
          {
            id: `legend_${Date.now()}`,
            packId: 'store_direct_legend',
            packNameAr: `شراء أسطورة: ${player.nameAr}`,
            cost: coinCost,
            refundCoins: 0,
            playerIds: [player.id],
            timestamp: Date.now(),
          },
          ...save.packHistory.slice(0, 19),
        ],
      });
    } else {
      if ((save.gp ?? 0) < gpCost) {
        setNotice(isAr ? 'رصيد GP غير كافٍ!' : 'Not enough GP.');
        return;
      }
      onSaveChange({
        ...save,
        gp: (save.gp ?? 0) - gpCost,
        ownedPlayerIds: [...save.ownedPlayerIds, player.id],
        playerLevels: { ...save.playerLevels, [player.id]: 1 },
      });
    }
    setNotice(
      isAr
        ? `🎉 مبروك! تم التعاقد مع الأسطورة ${player.nameAr} وإضافته لناديك!`
        : `Signed Legend ${player.name}!`,
    );
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#080d14] text-slate-100">
      <header className="flex items-center justify-between gap-4 px-6 py-3.5 border-b border-white/10 bg-[#0b121b] shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border border-white/15 rounded-md hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isAr ? 'الرئيسية' : 'Back'}</span>
          </button>
          <h2 className="text-lg lg:text-xl font-extrabold flex items-center gap-2">
            <Crown className="w-5 h-5 text-amber-400" />
            <span>{isAr ? 'متجر الأساطير والكوينز' : 'Legends Store & Coins'}</span>
          </h2>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 text-sm sm:text-base font-extrabold text-amber-400 tabular-nums px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/35">
            <Coins className="w-4 h-4 sm:w-5 sm:h-5" />
            <span>{save.coins.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-1 text-sm sm:text-base font-extrabold text-sky-200 tabular-nums px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-300/35">
            <span className="w-4 h-4 rounded-full bg-slate-200 text-[#080d14] text-[10px] font-black flex items-center justify-center">
              G
            </span>
            <span>{(save.gp ?? 0).toLocaleString()}</span>
          </div>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 overflow-y-auto pitch-scroll max-w-6xl w-full mx-auto flex flex-col gap-6">
        {notice && (
          <div className="rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-amber-200 text-center">
            {notice}
          </div>
        )}

        {/* Legends Direct Signing Store */}
        <section className="rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#1b1408] via-[#111520] to-[#0a0f18] p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-lg font-extrabold text-amber-300">
                <Sparkles className="w-5 h-5" />
                <span>{isAr ? 'سوق الأساطير المباشر' : 'Direct Legends Market'}</span>
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                {isAr
                  ? 'تعاقد مباشرة مع أيقونات كرة القدم الخالدة بالكوينز أو نقاط GP!'
                  : 'Sign Iconic Legends directly using Coins or GP!'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPacks}
              className="flex items-center gap-2 px-4 py-2 bg-purple-500 hover:bg-purple-400 text-white font-extrabold text-xs rounded-xl cursor-pointer whitespace-nowrap"
            >
              <PackageOpen className="w-4 h-4" />
              <span>{isAr ? 'افتح باكات الأساطير' : 'Open Legends Packs'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {legends.map((leg) => {
              const owned = save.ownedPlayerIds.includes(leg.id);
              const coinCost = getLegendCoinCost(leg);
              const gpCost = getPlayerGpCost(leg);
              return (
                <div
                  key={leg.id}
                  className="flex flex-col items-center gap-2.5 rounded-2xl border border-amber-400/25 bg-[#0c111b]/90 p-3 shadow-lg"
                >
                  <PlayerCard player={leg} isAr={isAr} size="md" />
                  {owned ? (
                    <div className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 py-2 text-xs font-extrabold text-emerald-300">
                      <Check className="w-4 h-4" />
                      <span>{isAr ? 'مملوك في فريقك' : 'Owned'}</span>
                    </div>
                  ) : (
                    <div className="flex w-full flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => buyLegend(leg, 'COINS')}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 py-1.5 text-xs font-extrabold text-slate-950 hover:brightness-110 cursor-pointer"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        <span>{coinCost.toLocaleString()} {isAr ? 'كوينز' : 'Coins'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => buyLegend(leg, 'GP')}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 py-1.5 text-[11px] font-extrabold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                      >
                        <span>{gpCost.toLocaleString()} GP</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Vodafone Cash Top-Up Desk (01229877018) */}
        <section className="rounded-2xl border border-rose-500/45 bg-gradient-to-br from-[#2a0912] via-[#150c19] to-[#0a0f18] p-4 sm:p-6 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="flex items-center gap-2 text-lg font-extrabold text-rose-300">
                <Smartphone className="w-5 h-5" />
                <span>{isAr ? 'شحن الكوينز عبر فودافون كاش' : 'Vodafone Cash Coin Top-Up'}</span>
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                {isAr
                  ? 'حوّل المبلغ إلى رقم فودافون كاش التالي، ثم أكد طلبك للحصول على كود الشحن والعودة للعبة فوراً.'
                  : 'Transfer to the Vodafone Cash wallet below, submit to receive your confirmation code, and return to game.'}
              </p>
            </div>
            <button
              type="button"
              onClick={copyWalletNumber}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600/25 border border-rose-400/55 text-rose-100 hover:bg-rose-600/35 cursor-pointer"
              dir="ltr"
            >
              <span className="font-mono text-base font-black tracking-wider">{walletNumber}</span>
              {copiedWallet ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>

          {/* Payment Gateways Selector (Vodafone Cash LIVE + Real Paymob / Stripe Adapter Status) */}
          <div className="flex flex-wrap gap-2 mb-4">
            {paymentMethods.map((m) => {
              const active = selectedGateway === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedGateway(m.id as 'vodafone_cash' | 'paymob' | 'stripe')}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
                    active
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                      : 'bg-[#0e1520]/80 border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <span>{isAr ? m.labelAr : m.labelEn}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-black ${
                      m.live ? 'bg-emerald-500/30 text-emerald-200' : 'bg-amber-500/25 text-amber-200'
                    }`}
                  >
                    {m.live ? (isAr ? 'مفعل' : 'LIVE') : isAr ? 'يتطلب مفاتيح التاجر' : 'KEYS NEEDED'}
                  </span>
                </button>
              );
            })}
          </div>
          {selectedGateway !== 'vodafone_cash' &&
            !paymentMethods.find((m) => m.id === selectedGateway)?.live && (
              <div className="mb-4 rounded-xl border border-amber-400/40 bg-amber-950/35 px-3.5 py-2.5 text-xs text-amber-100 font-semibold">
                {selectedGateway === 'paymob'
                  ? isAr
                    ? 'بوابة Paymob جاهزة على الخادم للبطاقات والمحافظ المصرية. أضف مفاتيح حساب التاجر (PAYMOB_API_KEY / PAYMOB_INTEGRATION_ID / PAYMOB_IFRAME_ID) في إعدادات البيئة لتفعيل الدفع الفعلي فوراً، أو استخدم فودافون كاش حالياً.'
                    : 'Paymob server checkout is ready. Set PAYMOB_API_KEY, PAYMOB_INTEGRATION_ID, and PAYMOB_IFRAME_ID in server environment settings to accept live charges, or use Vodafone Cash now.'
                  : isAr
                  ? 'بوابة Stripe جاهزة على الخادم للبطاقات العالمية. أضف STRIPE_SECRET_KEY في إعدادات البيئة لتفعيل الدفع الفعلي فوراً، أو استخدم فودافون كاش حالياً.'
                  : 'Stripe server checkout is ready. Set STRIPE_SECRET_KEY in server environment settings to accept live card payments, or use Vodafone Cash now.'}
              </div>
            )}

          {/* Step 1: Packages Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            {packages.map((b) => {
              const active = selectedPkgId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedPkgId(b.id)}
                  className={`p-3.5 rounded-2xl border text-start transition-all cursor-pointer ${
                    active
                      ? 'bg-rose-500/20 border-rose-400 shadow-[0_0_20px_rgba(244,63,94,0.22)]'
                      : 'bg-[#0e1520]/90 border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <Coins className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-black text-rose-300 tabular-nums">{b.egpPrice} EGP</span>
                  </div>
                  <div className="text-lg font-extrabold text-white tabular-nums">
                    {b.coins.toLocaleString()} {isAr ? 'كوينز' : 'Coins'}
                  </div>
                  <div className="text-[11px] font-bold text-sky-300 tabular-nums">
                    +{b.bonusGp.toLocaleString()} GP
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">{isAr ? b.labelAr : b.labelEn}</div>
                </button>
              );
            })}
          </div>

          {vfError && (
            <div className="mb-3 rounded-xl border border-rose-400/50 bg-rose-950/60 px-3.5 py-2 text-xs font-bold text-rose-200">
              {vfError}
            </div>
          )}

          {verifiedSuccess ? (
            <div className="rounded-xl border border-emerald-400/50 bg-emerald-950/50 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-emerald-200 font-extrabold text-sm">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <span>
                  {isAr ? 'تم الشحن وتأكيد الكود بنجاح! جاري الرجوع للعبة...' : 'Top-up verified! Returning to game...'}
                </span>
              </div>
              <button
                type="button"
                onClick={onBack}
                className="px-4 py-2 rounded-xl bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
              >
                {isAr ? 'العودة للعبة الآن' : 'Back to Game Now'}
              </button>
            </div>
          ) : !pendingOrder ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-slate-300 font-bold">
                  {isAr ? 'رقمك المحوّل منه (فودافون كاش)' : 'Sender Vodafone Cash Number'}
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  dir="ltr"
                  value={senderPhone}
                  onChange={(e) => setSenderPhone(e.target.value.replace(/[^\d]/g, '').slice(0, 11))}
                  placeholder="010xxxxxxxx"
                  className="px-3.5 py-2.5 rounded-xl bg-[#070d18] border border-white/15 text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-400"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-slate-300 font-bold">
                  {isAr ? 'رقم العملية / ملاحظة (اختياري)' : 'Transfer Reference (optional)'}
                </span>
                <input
                  type="text"
                  dir="ltr"
                  value={transferRef}
                  onChange={(e) => setTransferRef(e.target.value.slice(0, 40))}
                  placeholder="Ref #12345"
                  className="px-3.5 py-2.5 rounded-xl bg-[#070d18] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-400"
                />
              </label>
              <button
                type="button"
                disabled={vfBusy}
                onClick={handleCreateVodafoneOrder}
                className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-rose-500 to-red-600 hover:brightness-110 disabled:opacity-50 text-white font-extrabold text-xs sm:text-sm cursor-pointer shadow-lg"
              >
                {vfBusy
                  ? isAr
                    ? 'جاري الإصدار...'
                    : 'Generating...'
                  : isAr
                  ? 'تأكيد الدفع وإصدار كود الشحن'
                  : 'Confirm Transfer & Issue Code'}
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-400/45 bg-[#090f1d] p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-300">
                  {isAr
                    ? `طلب #${pendingOrder.orderId} · ${pendingOrder.egpPrice} ج.م → +${pendingOrder.coins.toLocaleString()} كوينز`
                    : `Order #${pendingOrder.orderId} · ${pendingOrder.egpPrice} EGP → +${pendingOrder.coins.toLocaleString()} Coins`}
                </div>
                <button
                  type="button"
                  onClick={() => setCodeInput(pendingOrder.confirmationCode)}
                  className="px-3 py-1 rounded-lg bg-amber-400/20 border border-amber-300/50 text-amber-200 font-mono text-sm font-black tracking-wider cursor-pointer hover:bg-amber-400/30"
                  dir="ltr"
                  title={isAr ? 'اضغط لتعبئة الكود تلقائياً' : 'Tap to autofill code'}
                >
                  {pendingOrder.confirmationCode}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="text"
                  dir="ltr"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase().slice(0, 9))}
                  placeholder="VF-XXXXXX"
                  className="flex-1 min-w-[160px] px-3.5 py-2.5 rounded-xl bg-[#050a14] border border-amber-300/40 font-mono text-sm font-bold tracking-wider text-amber-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-300"
                />
                <button
                  type="button"
                  disabled={vfBusy}
                  onClick={handleVerifyVodafoneCode}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer hover:brightness-110 disabled:opacity-50"
                >
                  {vfBusy
                    ? isAr
                      ? 'جاري التأكيد...'
                      : 'Verifying...'
                    : isAr
                    ? 'تأكيد الكود والدخول للعبة'
                    : 'Verify Code & Enter Game'}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingOrder(null)}
                  className="px-3 py-2.5 rounded-xl border border-white/15 text-xs text-slate-300 hover:bg-white/10 cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            </div>
          )}

          <p className="text-[10.5px] text-slate-400 mt-3 leading-relaxed">
            {isAr
              ? `ملاحظة: يتم إصدار وتفعيل كود التأكيد عبر مكتب التحقق الداخلي باللعبة (بدون ربط تلقائي برسائل شبكة الاتصالات). تأكد من رقم المحفظة: ${walletNumber}.`
              : `Note: Confirmation codes are issued and verified by the in-game desk (no external carrier SMS webhook is connected). Wallet: ${walletNumber}.`}
          </p>
        </section>

        {/* Kits Showcase */}
        <section className="p-5 rounded-2xl bg-[#0e1520] border border-white/10">
          <h3 className="text-sm font-extrabold text-white mb-3 flex items-center gap-2">
            <Shirt className="w-4 h-4 text-emerald-400" />
            <span>{isAr ? 'أطقم النادي المفعّلة' : 'Active Club Kits'}</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[HOME_KIT, AWAY_KIT].map((k) => (
              <div key={k.shortName} className="flex items-center gap-4 p-3 rounded-xl bg-[#121a26] border border-white/10">
                <div className="w-10 h-10 rounded-lg border border-white/20 shrink-0" style={{ backgroundColor: k.primary }} />
                <div>
                  <div className="text-sm font-bold text-white">{isAr ? k.nameAr : k.name}</div>
                  <div className="text-xs text-slate-400">{k.shortName}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Coin Ledger */}
        <section className="p-5 rounded-2xl bg-[#0e1520] border border-white/10">
          <h3 className="text-sm font-extrabold text-white mb-3">
            {isAr ? 'سجل إنفاق الكوينز' : 'Coin Transaction Ledger'}
          </h3>
          {save.packHistory.length === 0 ? (
            <div className="text-xs text-slate-400">
              {isAr ? 'لا توجد عمليات شراء بعد.' : 'No transactions recorded yet.'}
            </div>
          ) : (
            <div className="divide-y divide-white/10 text-xs">
              {save.packHistory.slice(0, 8).map((rec) => (
                <div key={rec.id} className="flex items-center justify-between py-2.5 tabular-nums">
                  <span className="text-white font-semibold">{rec.packNameAr}</span>
                  <span className="text-slate-300">
                    -{rec.cost} {isAr ? 'كوينز' : 'Coins'}
                    {rec.refundCoins > 0 ? ` (+${rec.refundCoins})` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
