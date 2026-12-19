import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  CalendarPlus,
  Check,
  Coins,
  Copy,
  Gift,
  Lock,
  LogOut,
  Megaphone,
  PackagePlus,
  Radio,
  RefreshCw,
  Shield,
  Sliders,
  Trash2,
  Users,
  Wifi,
} from 'lucide-react';
import type {
  CustomPackConfig,
  Language,
  LiveConfig,
  LiveEvent,
  LiveGameSettings,
  Rarity,
  WeatherMode,
} from '../types/game';

interface AdminControlAppProps {
  language: Language;
  onBackToGame: () => void;
}

type AdminTab = 'OVERVIEW' | 'EVENTS' | 'PACKS' | 'GIFTS' | 'TUNING';

interface AdminStats {
  connectedClients: number;
  activeRooms: number;
  uptimeSec: number;
}

const ACCENT_PRESETS = ['#f59e0b', '#10b981', '#38bdf8', '#a855f7', '#f43f5e', '#facc15'];

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function AdminControlApp({ language, onBackToGame }: AdminControlAppProps) {
  const isAr = language === 'ar';

  // Bearer token held STRICTLY in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string>('');
  const [authLoading, setAuthLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [envLocked, setEnvLocked] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<AdminTab>('OVERVIEW');
  const [config, setConfig] = useState<LiveConfig | null>(null);
  const [stats, setStats] = useState<AdminStats>({ connectedClients: 0, activeRooms: 0, uptimeSec: 0 });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Settings form state
  const [draftSettings, setDraftSettings] = useState<LiveGameSettings>({
    coinMultiplier: 1,
    gpMultiplier: 1,
    defaultWeather: 'NIGHT',
    gkSaveCap: 0.72,
    bonusPackDiscountPct: 0,
    announcementAr: '',
    announcementEn: '',
    maintenanceNotice: false,
  });

  // Broadcast form
  const [bcAr, setBcAr] = useState('');
  const [bcEn, setBcEn] = useState('');
  const [bcAccent, setBcAccent] = useState('#38bdf8');

  // Event creation form
  const [evTitleAr, setEvTitleAr] = useState('');
  const [evTitleEn, setEvTitleEn] = useState('');
  const [evDescAr, setEvDescAr] = useState('');
  const [evDescEn, setEvDescEn] = useState('');
  const [evBadgeAr, setEvBadgeAr] = useState('حدث حيّ');
  const [evBadgeEn, setEvBadgeEn] = useState('LIVE');
  const [evCoins, setEvCoins] = useState(1000);
  const [evGp, setEvGp] = useState(15000);
  const [evAccent, setEvAccent] = useState('#f59e0b');

  // Custom pack creation form
  const [pkKind, setPkKind] = useState<'PLAYER' | 'COACH'>('PLAYER');
  const [pkNameAr, setPkNameAr] = useState('');
  const [pkNameEn, setPkNameEn] = useState('');
  const [pkDescAr, setPkDescAr] = useState('');
  const [pkDescEn, setPkDescEn] = useState('');
  const [pkUseGp, setPkUseGp] = useState(false);
  const [pkPrice, setPkPrice] = useState(750);
  const [pkCards, setPkCards] = useState(3);
  const [pkOdds, setPkOdds] = useState<Record<Rarity, number>>({
    LEGEND: 15,
    EPIC: 30,
    ELITE: 35,
    STANDARD: 20,
  });
  const [pkAccent, setPkAccent] = useState('#10b981');

  // Gift creation form
  const [gfTitleAr, setGfTitleAr] = useState('');
  const [gfTitleEn, setGfTitleEn] = useState('');
  const [gfCoins, setGfCoins] = useState(500);
  const [gfGp, setGfGp] = useState(10000);

  const flashNotice = (msg: string) => {
    setError('');
    setNotice(msg);
    window.setTimeout(() => setNotice((cur) => (cur === msg ? '' : cur)), 3500);
  };

  const authFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      if (token) headers.set('Authorization', `Bearer ${token}`);
      if (init?.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
      return fetch(url, { ...init, headers });
    },
    [token],
  );

  const loadAdminConfig = useCallback(
    async (activeToken: string) => {
      try {
        const res = await fetch('/api/admin/config', {
          headers: { Authorization: `Bearer ${activeToken}` },
          cache: 'no-store',
        });
        if (res.status === 401) {
          setToken('');
          return;
        }
        const data = (await res.json()) as {
          ok?: boolean;
          config?: LiveConfig;
          stats?: AdminStats;
        };
        if (data.ok && data.config) {
          setConfig(data.config);
          setDraftSettings(data.config.settings);
          if (data.stats) setStats(data.stats);
        }
      } catch {
        setError(isAr ? 'تعذر الاتصال بالسيرفر.' : 'Failed to connect to server.');
      }
    },
    [isAr],
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/admin/status', { cache: 'no-store' });
        const data = (await res.json()) as {
          configured?: boolean;
          envLocked?: boolean;
          authenticated?: boolean;
        };
        if (!active) return;
        setConfigured(Boolean(data.configured));
        setEnvLocked(Boolean(data.envLocked));
      } catch {
        if (active) setAuthError(isAr ? 'تعذر التحقق من حالة السيرفر.' : 'Could not reach server.');
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isAr]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!passwordInput.trim()) return;
    setBusy(true);
    try {
      const endpoint = configured ? '/api/admin/login' : '/api/admin/setup';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; message?: string };
      if (!res.ok || !data.ok || !data.token) {
        setAuthError(
          res.status === 401
            ? isAr
              ? 'كلمة المرور غير صحيحة.'
              : 'Incorrect password.'
            : res.status === 429
            ? isAr
              ? 'محاولات كثيرة، انتظر دقيقة.'
              : 'Too many attempts, please wait.'
            : data.message || (isAr ? 'فشل تسجيل الدخول.' : 'Authentication failed.'),
        );
        return;
      }
      setToken(data.token);
      setConfigured(true);
      setPasswordInput('');
      await loadAdminConfig(data.token);
    } catch {
      setAuthError(isAr ? 'خطأ في الاتصال بالسيرفر.' : 'Network error.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      await authFetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
    }
    setToken('');
    setConfig(null);
  };

  const handleSaveSettings = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await authFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(draftSettings),
      });
      const data = (await res.json()) as { ok?: boolean; settings?: LiveGameSettings };
      if (!res.ok || !data.ok) {
        setError(isAr ? 'فشل حفظ الإعدادات.' : 'Failed to save settings.');
        return;
      }
      if (data.settings) setDraftSettings(data.settings);
      await loadAdminConfig(token);
      flashNotice(isAr ? 'تم تطبيق الإعدادات على اللعبة فوراً!' : 'Live settings pushed to all players!');
    } finally {
      setBusy(false);
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bcAr.trim() && !bcEn.trim()) return;
    setBusy(true);
    try {
      const res = await authFetch('/api/admin/broadcast', {
        method: 'POST',
        body: JSON.stringify({ messageAr: bcAr, messageEn: bcEn, accent: bcAccent }),
      });
      const data = (await res.json()) as { ok?: boolean; sentTo?: number };
      if (res.ok && data.ok) {
        setBcAr('');
        setBcEn('');
        flashNotice(
          isAr
            ? `تم إرسال الإشعار المباشر إلى ${data.sentTo ?? 0} متصل!`
            : `Broadcast sent to ${data.sentTo ?? 0} connected clients!`,
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitleAr.trim() && !evTitleEn.trim()) return;
    setBusy(true);
    try {
      const res = await authFetch('/api/admin/events', {
        method: 'POST',
        body: JSON.stringify({
          titleAr: evTitleAr,
          titleEn: evTitleEn,
          descAr: evDescAr,
          descEn: evDescEn,
          badgeAr: evBadgeAr,
          badgeEn: evBadgeEn,
          rewardCoins: evCoins,
          rewardGp: evGp,
          accent: evAccent,
          active: true,
        }),
      });
      if (res.ok) {
        setEvTitleAr('');
        setEvTitleEn('');
        setEvDescAr('');
        setEvDescEn('');
        await loadAdminConfig(token);
        flashNotice(isAr ? 'تمت إضافة الحدث ونشره داخل اللعبة!' : 'Event created and live in game!');
      } else {
        setError(isAr ? 'تعذر إضافة الحدث.' : 'Could not create event.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleEvent = async (ev: LiveEvent) => {
    const res = await authFetch(`/api/admin/events/${encodeURIComponent(ev.id)}`, {
      method: 'PUT',
      body: JSON.stringify({ active: !ev.active }),
    });
    if (res.ok) {
      await loadAdminConfig(token);
      flashNotice(isAr ? 'تم تحديث حالة الحدث.' : 'Event status updated.');
    }
  };

  const handleDeleteEvent = async (id: string) => {
    const res = await authFetch(`/api/admin/events/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      await loadAdminConfig(token);
      flashNotice(isAr ? 'تم حذف الحدث.' : 'Event deleted.');
    }
  };

  const handleCreatePack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkNameAr.trim() && !pkNameEn.trim()) return;
    setBusy(true);
    try {
      const res = await authFetch('/api/admin/packs', {
        method: 'POST',
        body: JSON.stringify({
          kind: pkKind,
          nameAr: pkNameAr,
          name: pkNameEn,
          descriptionAr: pkDescAr,
          description: pkDescEn,
          useGp: pkUseGp,
          cost: pkUseGp ? 0 : pkPrice,
          gpCost: pkUseGp ? pkPrice : undefined,
          cardCount: pkCards,
          odds: pkOdds,
          accent: pkAccent,
          active: true,
        }),
      });
      if (res.ok) {
        setPkNameAr('');
        setPkNameEn('');
        setPkDescAr('');
        setPkDescEn('');
        await loadAdminConfig(token);
        flashNotice(isAr ? 'تمت إضافة الباك ويظهر الآن في متجر الباكات!' : 'Pack added and live in Packs screen!');
      } else {
        setError(isAr ? 'تعذر إضافة الباك.' : 'Could not create pack.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePack = async (pk: CustomPackConfig) => {
    const res = await authFetch(`/api/admin/packs/${encodeURIComponent(pk.id)}`, {
      method: 'PUT',
      body: JSON.stringify({ active: !pk.active }),
    });
    if (res.ok) {
      await loadAdminConfig(token);
      flashNotice(isAr ? 'تم تحديث حالة الباك.' : 'Pack status updated.');
    }
  };

  const handleDeletePack = async (id: string) => {
    const res = await authFetch(`/api/admin/packs/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      await loadAdminConfig(token);
      flashNotice(isAr ? 'تم حذف الباك.' : 'Pack deleted.');
    }
  };

  const handleCreateGift = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/admin/gifts', {
        method: 'POST',
        body: JSON.stringify({
          titleAr: gfTitleAr || 'هدية الإدارة',
          titleEn: gfTitleEn || 'Admin Gift Drop',
          coins: gfCoins,
          gp: gfGp,
        }),
      });
      if (res.ok) {
        setGfTitleAr('');
        setGfTitleEn('');
        await loadAdminConfig(token);
        flashNotice(isAr ? 'تم إرسال الهدية لجميع اللاعبين!' : 'Gift drop sent to all players!');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteGift = async (id: string) => {
    const res = await authFetch(`/api/admin/gifts/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      await loadAdminConfig(token);
      flashNotice(isAr ? 'تم حذف الهدية.' : 'Gift removed.');
    }
  };

  const copyAdminUrl = () => {
    const url = `${window.location.origin}${window.location.pathname}?admin=1`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  const oddsTotal = pkOdds.LEGEND + pkOdds.EPIC + pkOdds.ELITE + pkOdds.STANDARD;

  // ==================== AUTH GATE (First-run Setup OR Sign-In) ====================
  if (!token) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#030713] text-white overflow-y-auto">
        <div className="w-full max-w-md rounded-2xl border border-cyan-400/25 bg-[#071127] p-6 sm:p-8 shadow-2xl">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-cyan-400/15 border border-cyan-300/40 flex items-center justify-center text-cyan-300">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold leading-tight">
                  {isAr ? 'تطبيق تحكم اللعبة' : 'Game Control App'}
                </h1>
                <p className="text-xs text-slate-400">
                  {isAr ? 'إدارة الأحداث والباكات وإعدادات Pro Pitch' : 'Manage Events, Packs & Live Tuning'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onBackToGame}
              className="p-2 rounded-lg border border-white/15 hover:bg-white/10 text-slate-300 cursor-pointer"
              title={isAr ? 'العودة للعبة' : 'Back to Game'}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>

          {authLoading ? (
            <div className="py-10 text-center text-sm text-slate-400">
              {isAr ? 'جاري التحقق...' : 'Checking server...'}
            </div>
          ) : (
            <form onSubmit={handleAuthSubmit} className="flex flex-col gap-4">
              <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-300 leading-relaxed">
                {configured
                  ? envLocked
                    ? isAr
                      ? 'أدخل رمز الإدارة المحفوظ في إعدادات السيرفر للدخول إلى لوحة التحكم.'
                      : 'Enter the server-configured admin passcode to sign in.'
                    : isAr
                    ? 'أدخل كلمة مرور الإدارة للدخول إلى تطبيق التحكم وإدارة الأحداث والباكات.'
                    : 'Enter your admin password to open the Live Control Dashboard.'
                  : isAr
                  ? 'أول تشغيل: اختر كلمة مرور لتأمين لوحة تحكم اللعبة (ستُشفّر وتُحفظ على السيرفر مباشرة).'
                  : 'First-time setup: choose an admin password to lock your Control App (stored securely hashed on the server).'}
              </div>

              <label className="flex flex-col gap-1.5 text-xs font-bold text-slate-200">
                <span>
                  {configured
                    ? isAr
                      ? 'كلمة المرور'
                      : 'Admin Password'
                    : isAr
                    ? 'كلمة المرور الجديدة (4 أحرف على الأقل)'
                    : 'Create Admin Password (min 4 chars)'}
                </span>
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="••••••••"
                  autoFocus
                  className="px-3.5 py-2.5 rounded-xl bg-[#040a18] border border-white/20 text-white text-sm focus:outline-none focus:border-cyan-400"
                />
              </label>

              {authError && (
                <div className="p-2.5 rounded-lg bg-rose-950/70 border border-rose-400/40 text-xs font-bold text-rose-200">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || passwordInput.length < (configured ? 1 : 4)}
                className="w-full py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#030a24] font-black text-sm cursor-pointer transition-colors"
              >
                {busy
                  ? isAr
                    ? 'جاري التنفيذ...'
                    : 'Please wait...'
                  : configured
                  ? isAr
                    ? 'دخول إلى لوحة التحكم'
                    : 'Sign In to Control App'
                  : isAr
                  ? 'تأمين ودخول الآن'
                  : 'Save Password & Enter'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // ==================== AUTHENTICATED CONTROL DASHBOARD ====================
  const tabs: Array<{ id: AdminTab; label: string; icon: typeof Activity }> = [
    { id: 'OVERVIEW', label: isAr ? 'نظرة عامة' : 'Overview', icon: Activity },
    { id: 'EVENTS', label: isAr ? 'الأحداث' : 'Events', icon: CalendarPlus },
    { id: 'PACKS', label: isAr ? 'الباكات' : 'Packs', icon: PackagePlus },
    { id: 'GIFTS', label: isAr ? 'الهدايا' : 'Gifts', icon: Gift },
    { id: 'TUNING', label: isAr ? 'تحكم اللعبة' : 'Game Tuning', icon: Sliders },
  ];

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#040914] text-slate-100 overflow-hidden">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-cyan-400/15 bg-[#071124]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToGame}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 hover:bg-white/10 text-xs font-bold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isAr ? 'اللعبة' : 'Game'}</span>
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-extrabold flex items-center gap-2">
              <Shield className="w-4 h-4 text-cyan-300" />
              <span>{isAr ? 'تطبيق التحكم في اللعبة' : 'Live Game Control App'}</span>
            </h1>
            <p className="text-[11px] text-cyan-200/70">
              {isAr ? 'إضافة أحداث وباكات وتعديل اللعبة مباشرة لحظياً' : 'Push live events, packs & tuning in real time'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={copyAdminUrl}
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-cyan-300/30 bg-cyan-500/10 hover:bg-cyan-500/20 text-[11px] font-bold text-cyan-200 cursor-pointer"
          >
            {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedUrl ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'رابط التطبيق' : 'App Link'}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadAdminConfig(token)}
            title={isAr ? 'تحديث' : 'Refresh'}
            className="p-2 rounded-lg border border-white/15 hover:bg-white/10 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 text-slate-300" />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-400/35 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-bold text-rose-200 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isAr ? 'خروج' : 'Lock'}</span>
          </button>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="flex items-center gap-2 px-4 sm:px-6 py-2.5 border-b border-white/10 bg-[#050d1e] overflow-x-auto no-scrollbar">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-cyan-400 text-[#030a24]'
                  : 'bg-[#0b1730] text-slate-200 hover:bg-[#13244a] border border-white/10'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Content */}
      <main className="flex-1 overflow-y-auto pitch-scroll p-4 sm:p-6 max-w-6xl w-full mx-auto">
        {notice && (
          <div className="mb-4 px-4 py-2.5 rounded-xl bg-emerald-950/85 border border-emerald-400/50 text-xs sm:text-sm font-bold text-emerald-200 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {error && (
          <div className="mb-4 px-4 py-2.5 rounded-xl bg-rose-950/85 border border-rose-400/50 text-xs sm:text-sm font-bold text-rose-200">
            {error}
          </div>
        )}

        {/* TAB 1: OVERVIEW + LIVE BROADCAST */}
        {tab === 'OVERVIEW' && (
          <div className="flex flex-col gap-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="p-4 rounded-2xl bg-[#09152b] border border-white/10">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-300 mb-1">
                  <Wifi className="w-4 h-4" />
                  <span>{isAr ? 'المتصلون الآن' : 'Live Clients'}</span>
                </div>
                <div className="text-3xl font-black tabular-nums">{stats.connectedClients}</div>
              </div>
              <div className="p-4 rounded-2xl bg-[#09152b] border border-white/10">
                <div className="flex items-center gap-2 text-xs font-bold text-cyan-300 mb-1">
                  <Users className="w-4 h-4" />
                  <span>{isAr ? 'غرف فرند ماتش' : 'Active Rooms'}</span>
                </div>
                <div className="text-3xl font-black tabular-nums">{stats.activeRooms}</div>
              </div>
              <div className="p-4 rounded-2xl bg-[#09152b] border border-white/10">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-300 mb-1">
                  <CalendarPlus className="w-4 h-4" />
                  <span>{isAr ? 'أحداث نشطة' : 'Active Events'}</span>
                </div>
                <div className="text-3xl font-black tabular-nums">
                  {config?.events.filter((e) => e.active).length ?? 0}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#09152b] border border-white/10">
                <div className="flex items-center gap-2 text-xs font-bold text-fuchsia-300 mb-1">
                  <PackagePlus className="w-4 h-4" />
                  <span>{isAr ? 'باكات مضافة' : 'Custom Packs'}</span>
                </div>
                <div className="text-3xl font-black tabular-nums">
                  {config?.customPacks.filter((p) => p.active).length ?? 0}
                  <span className="text-xs text-slate-400 font-bold ms-2">
                    ({formatUptime(stats.uptimeSec)})
                  </span>
                </div>
              </div>
            </div>

            {/* Instant Broadcast Message Sender */}
            <form
              onSubmit={handleSendBroadcast}
              className="p-5 rounded-2xl bg-[#09152b] border border-cyan-300/20 flex flex-col gap-4"
            >
              <div className="flex items-center gap-2 text-sm font-extrabold text-cyan-200">
                <Megaphone className="w-4 h-4" />
                <span>{isAr ? 'إرسال إشعار مباشر لجميع اللاعبين داخل اللعبة' : 'Live In-Game Broadcast'}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={bcAr}
                  onChange={(e) => setBcAr(e.target.value)}
                  maxLength={160}
                  placeholder={isAr ? 'الرسالة بالعربي (مثال: مضاعفة الكوينز بدأت الآن!)' : 'Message in Arabic'}
                  className="px-3.5 py-2.5 rounded-xl bg-[#040a18] border border-white/15 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
                <input
                  type="text"
                  value={bcEn}
                  onChange={(e) => setBcEn(e.target.value)}
                  maxLength={160}
                  dir="ltr"
                  placeholder="Message in English (optional)"
                  className="px-3.5 py-2.5 rounded-xl bg-[#040a18] border border-white/15 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">{isAr ? 'اللون:' : 'Color:'}</span>
                  {ACCENT_PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setBcAccent(c)}
                      className={`w-6 h-6 rounded-full cursor-pointer border-2 ${
                        bcAccent === c ? 'border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={busy || (!bcAr.trim() && !bcEn.trim())}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-700 text-[#030a24] font-black text-xs cursor-pointer"
                >
                  <Radio className="w-4 h-4" />
                  <span>{isAr ? 'إرسال الآن' : 'Broadcast Now'}</span>
                </button>
              </div>
            </form>

            {/* Quick Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-[#081226] border border-white/10">
                <div className="text-slate-400 mb-1">{isAr ? 'مضاعف الكوينز / GP' : 'Coin / GP Multipliers'}</div>
                <div className="text-lg font-black text-amber-300 tabular-nums">
                  {config?.settings.coinMultiplier ?? 1}× / {config?.settings.gpMultiplier ?? 1}×
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#081226] border border-white/10">
                <div className="text-slate-400 mb-1">{isAr ? 'سقف تصدي الحارس' : 'GK Save Cap'}</div>
                <div className="text-lg font-black text-emerald-300 tabular-nums">
                  {Math.round((config?.settings.gkSaveCap ?? 0.72) * 100)}%
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#081226] border border-white/10">
                <div className="text-slate-400 mb-1">{isAr ? 'خصم الباكات الحالي' : 'Global Pack Discount'}</div>
                <div className="text-lg font-black text-sky-300 tabular-nums">
                  {config?.settings.bonusPackDiscountPct ?? 0}%
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: LIVE EVENTS */}
        {tab === 'EVENTS' && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <form
              onSubmit={handleCreateEvent}
              className="lg:col-span-2 p-5 rounded-2xl bg-[#09152b] border border-white/12 flex flex-col gap-3 h-fit"
            >
              <h2 className="text-sm font-extrabold text-amber-300 flex items-center gap-2">
                <CalendarPlus className="w-4 h-4" />
                <span>{isAr ? 'إضافة حدث جديد' : 'Create Live Event'}</span>
              </h2>
              <input
                type="text"
                value={evTitleAr}
                onChange={(e) => setEvTitleAr(e.target.value)}
                placeholder={isAr ? 'اسم الحدث بالعربي *' : 'Arabic Title *'}
                required
                className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white"
              />
              <input
                type="text"
                value={evTitleEn}
                onChange={(e) => setEvTitleEn(e.target.value)}
                dir="ltr"
                placeholder="English Title (optional)"
                className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white"
              />
              <textarea
                value={evDescAr}
                onChange={(e) => setEvDescAr(e.target.value)}
                rows={2}
                placeholder={isAr ? 'وصف الحدث بالعربي' : 'Arabic Description'}
                className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white resize-none"
              />
              <textarea
                value={evDescEn}
                onChange={(e) => setEvDescEn(e.target.value)}
                rows={2}
                dir="ltr"
                placeholder="English Description (optional)"
                className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white resize-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={evBadgeAr}
                  onChange={(e) => setEvBadgeAr(e.target.value)}
                  placeholder="شارة عربي"
                  className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white"
                />
                <input
                  type="text"
                  value={evBadgeEn}
                  onChange={(e) => setEvBadgeEn(e.target.value)}
                  dir="ltr"
                  placeholder="Badge EN"
                  className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[11px] font-bold text-amber-300">
                  <span>{isAr ? 'مكافأة كوينز' : 'Reward Coins'}</span>
                  <input
                    type="number"
                    min={0}
                    max={50000}
                    value={evCoins}
                    onChange={(e) => setEvCoins(Number(e.target.value))}
                    className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] font-bold text-sky-300">
                  <span>{isAr ? 'مكافأة GP' : 'Reward GP'}</span>
                  <input
                    type="number"
                    min={0}
                    max={500000}
                    value={evGp}
                    onChange={(e) => setEvGp(Number(e.target.value))}
                    className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white tabular-nums"
                  />
                </label>
              </div>
              <div className="flex items-center gap-2 pt-1">
                {ACCENT_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setEvAccent(c)}
                    className={`w-6 h-6 rounded-full cursor-pointer border-2 ${
                      evAccent === c ? 'border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <button
                type="submit"
                disabled={busy || !evTitleAr.trim()}
                className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#030a24] font-black text-xs cursor-pointer mt-1"
              >
                {isAr ? 'نشر الحدث داخل اللعبة' : 'Publish Live Event'}
              </button>
            </form>

            <div className="lg:col-span-3 flex flex-col gap-3">
              <h3 className="text-sm font-extrabold text-slate-200">
                {isAr ? `الأحداث المسجلة (${config?.events.length ?? 0})` : `Existing Events (${config?.events.length ?? 0})`}
              </h3>
              {(config?.events ?? []).map((ev) => (
                <div
                  key={ev.id}
                  className="p-4 rounded-xl bg-[#09152b] border border-white/12 flex flex-wrap items-center justify-between gap-3"
                  style={{ borderInlineStartWidth: 4, borderInlineStartColor: ev.accent }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-black text-[#030a24]"
                        style={{ backgroundColor: ev.accent }}
                      >
                        {isAr ? ev.badgeAr : ev.badgeEn}
                      </span>
                      <span className="font-extrabold text-sm text-white truncate">
                        {isAr ? ev.titleAr : ev.titleEn}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 line-clamp-2">
                      {isAr ? ev.descAr : ev.descEn}
                    </p>
                    <div className="flex items-center gap-3 mt-2 text-[11px] font-bold tabular-nums">
                      <span className="text-amber-300">+{ev.rewardCoins.toLocaleString()} Coins</span>
                      <span className="text-sky-300">+{ev.rewardGp.toLocaleString()} GP</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleEvent(ev)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer ${
                        ev.active
                          ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                          : 'bg-slate-800 border border-white/15 text-slate-400'
                      }`}
                    >
                      {ev.active ? (isAr ? 'مفعّل' : 'LIVE') : isAr ? 'متوقف' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteEvent(ev.id)}
                      className="p-2 rounded-lg border border-rose-400/30 text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                      aria-label="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: CUSTOM PACKS */}
        {tab === 'PACKS' && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <form
              onSubmit={handleCreatePack}
              className="lg:col-span-2 p-5 rounded-2xl bg-[#09152b] border border-white/12 flex flex-col gap-3 h-fit"
            >
              <h2 className="text-sm font-extrabold text-emerald-300 flex items-center gap-2">
                <PackagePlus className="w-4 h-4" />
                <span>{isAr ? 'إضافة باك جديد للمتجر' : 'Create Custom Pack'}</span>
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPkKind('PLAYER')}
                  className={`py-2 rounded-lg text-xs font-black cursor-pointer border ${
                    pkKind === 'PLAYER'
                      ? 'bg-cyan-400 border-cyan-200 text-[#030a24]'
                      : 'bg-white/5 border-white/10 text-slate-300'
                  }`}
                >
                  {isAr ? 'باك لاعبين' : 'Player Pack'}
                </button>
                <button
                  type="button"
                  onClick={() => setPkKind('COACH')}
                  className={`py-2 rounded-lg text-xs font-black cursor-pointer border ${
                    pkKind === 'COACH'
                      ? 'bg-cyan-400 border-cyan-200 text-[#030a24]'
                      : 'bg-white/5 border-white/10 text-slate-300'
                  }`}
                >
                  {isAr ? 'باك مدربين' : 'Coach Pack'}
                </button>
              </div>
              <input
                type="text"
                value={pkNameAr}
                onChange={(e) => setPkNameAr(e.target.value)}
                placeholder={isAr ? 'اسم الباك بالعربي *' : 'Pack Name AR *'}
                required
                className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white"
              />
              <input
                type="text"
                value={pkNameEn}
                onChange={(e) => setPkNameEn(e.target.value)}
                dir="ltr"
                placeholder="Pack Name EN (optional)"
                className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white"
              />
              <textarea
                value={pkDescAr}
                onChange={(e) => setPkDescAr(e.target.value)}
                rows={2}
                placeholder={isAr ? 'وصف الباك بالعربي' : 'Description AR'}
                className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white resize-none"
              />
              <textarea
                value={pkDescEn}
                onChange={(e) => setPkDescEn(e.target.value)}
                rows={2}
                dir="ltr"
                placeholder="Description EN (optional)"
                className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white resize-none"
              />
              <div className="grid grid-cols-3 gap-2">
                <label className="flex flex-col gap-1 text-[10px] font-bold text-slate-300">
                  <span>{isAr ? 'العملة' : 'Currency'}</span>
                  <select
                    value={pkUseGp ? 'GP' : 'COINS'}
                    onChange={(e) => {
                      const isG = e.target.value === 'GP';
                      setPkUseGp(isG);
                      setPkPrice(isG ? 15000 : 750);
                    }}
                    className="px-2 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white"
                  >
                    <option value="COINS">Coins</option>
                    <option value="GP">GP</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[10px] font-bold text-amber-300">
                  <span>{isAr ? 'السعر' : 'Price'}</span>
                  <input
                    type="number"
                    min={50}
                    max={500000}
                    value={pkPrice}
                    onChange={(e) => setPkPrice(Number(e.target.value))}
                    className="px-2 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[10px] font-bold text-cyan-300">
                  <span>{isAr ? 'عدد الكروت' : 'Cards'}</span>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={pkCards}
                    onChange={(e) => setPkCards(Number(e.target.value))}
                    className="px-2 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white tabular-nums"
                  />
                </label>
              </div>
              <div className="p-3 rounded-xl bg-[#040a18] border border-white/10">
                <div className="flex items-center justify-between text-[11px] font-bold mb-2">
                  <span className="text-slate-300">{isAr ? 'نسب الظهور (%)' : 'Drop Odds (%)'}</span>
                  <span className={`tabular-nums ${oddsTotal === 100 ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {oddsTotal}%
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[10px] font-bold">
                  {(['LEGEND', 'EPIC', 'ELITE', 'STANDARD'] as Rarity[]).map((r) => (
                    <label key={r} className="flex items-center justify-between gap-2 bg-white/5 px-2 py-1.5 rounded">
                      <span>{r}</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={pkOdds[r]}
                        onChange={(e) =>
                          setPkOdds((prev) => ({ ...prev, [r]: Math.max(0, Math.min(100, Number(e.target.value))) }))
                        }
                        className="w-12 text-center bg-black/40 rounded px-1 py-0.5 tabular-nums text-white"
                      />
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {ACCENT_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setPkAccent(c)}
                    className={`w-6 h-6 rounded-full cursor-pointer border-2 ${
                      pkAccent === c ? 'border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <button
                type="submit"
                disabled={busy || !pkNameAr.trim()}
                className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#030a24] font-black text-xs cursor-pointer"
              >
                {isAr ? 'إضافة الباك مباشرة للعبة' : 'Publish Custom Pack'}
              </button>
            </form>

            <div className="lg:col-span-3 flex flex-col gap-3">
              <h3 className="text-sm font-extrabold text-slate-200">
                {isAr
                  ? `الباكات المخصصة (${config?.customPacks.length ?? 0})`
                  : `Custom Live Packs (${config?.customPacks.length ?? 0})`}
              </h3>
              {(config?.customPacks ?? []).map((pk) => (
                <div
                  key={pk.id}
                  className="p-4 rounded-xl bg-[#09152b] border border-white/12 flex flex-wrap items-center justify-between gap-3"
                  style={{ borderInlineStartWidth: 4, borderInlineStartColor: pk.accent }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-black text-[#030a24]"
                        style={{ backgroundColor: pk.accent }}
                      >
                        {pk.kind}
                      </span>
                      <span className="font-extrabold text-sm text-white truncate">
                        {isAr ? pk.nameAr : pk.name}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      {pk.cardCount} {isAr ? 'بطاقات' : 'cards'} ·{' '}
                      {pk.gpCost ? `${pk.gpCost.toLocaleString()} GP` : `${pk.cost.toLocaleString()} Coins`}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-1.5 text-[10px] font-bold tabular-nums text-slate-300">
                      <span className="text-amber-300">LEG {pk.odds.LEGEND}%</span>
                      <span className="text-emerald-300">EPIC {pk.odds.EPIC}%</span>
                      <span className="text-sky-300">ELI {pk.odds.ELITE}%</span>
                      <span>STD {pk.odds.STANDARD}%</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleTogglePack(pk)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer ${
                        pk.active
                          ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                          : 'bg-slate-800 border border-white/15 text-slate-400'
                      }`}
                    >
                      {pk.active ? (isAr ? 'مفعّل' : 'LIVE') : isAr ? 'مخفي' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeletePack(pk.id)}
                      className="p-2 rounded-lg border border-rose-400/30 text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                      aria-label="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: GIFT DROPS */}
        {tab === 'GIFTS' && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <form
              onSubmit={handleCreateGift}
              className="lg:col-span-2 p-5 rounded-2xl bg-[#09152b] border border-white/12 flex flex-col gap-3 h-fit"
            >
              <h2 className="text-sm font-extrabold text-fuchsia-300 flex items-center gap-2">
                <Gift className="w-4 h-4" />
                <span>{isAr ? 'إرسال هدية فورية للاعبين' : 'Send Gift Drop'}</span>
              </h2>
              <input
                type="text"
                value={gfTitleAr}
                onChange={(e) => setGfTitleAr(e.target.value)}
                placeholder={isAr ? 'عنوان الهدية بالعربي' : 'Gift Title AR'}
                className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white"
              />
              <input
                type="text"
                value={gfTitleEn}
                onChange={(e) => setGfTitleEn(e.target.value)}
                dir="ltr"
                placeholder="Gift Title EN (optional)"
                className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[11px] font-bold text-amber-300">
                  <span>Coins</span>
                  <input
                    type="number"
                    min={0}
                    max={50000}
                    value={gfCoins}
                    onChange={(e) => setGfCoins(Number(e.target.value))}
                    className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] font-bold text-sky-300">
                  <span>GP</span>
                  <input
                    type="number"
                    min={0}
                    max={500000}
                    value={gfGp}
                    onChange={(e) => setGfGp(Number(e.target.value))}
                    className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white tabular-nums"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-fuchsia-400 hover:bg-fuchsia-300 text-[#030a24] font-black text-xs cursor-pointer"
              >
                {isAr ? 'إرسال الهدية الآن' : 'Drop Gift Now'}
              </button>
            </form>

            <div className="lg:col-span-3 flex flex-col gap-3">
              <h3 className="text-sm font-extrabold text-slate-200">
                {isAr ? `الهدايا النشطة (${config?.gifts.length ?? 0})` : `Active Gifts (${config?.gifts.length ?? 0})`}
              </h3>
              {(config?.gifts ?? []).map((g) => (
                <div
                  key={g.id}
                  className="p-4 rounded-xl bg-[#09152b] border border-fuchsia-400/25 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-extrabold text-sm text-white">{isAr ? g.titleAr : g.titleEn}</div>
                    <div className="flex items-center gap-3 mt-1 text-xs font-bold tabular-nums">
                      <span className="text-amber-300 flex items-center gap-1">
                        <Coins className="w-3.5 h-3.5" />+{g.coins.toLocaleString()}
                      </span>
                      <span className="text-sky-300">+{g.gp.toLocaleString()} GP</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteGift(g.id)}
                    className="p-2 rounded-lg border border-rose-400/30 text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                    aria-label="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: LIVE GAME TUNING */}
        {tab === 'TUNING' && (
          <div className="max-w-3xl flex flex-col gap-5">
            <div className="p-5 rounded-2xl bg-[#09152b] border border-white/12 flex flex-col gap-5">
              <h2 className="text-sm font-extrabold text-cyan-300 flex items-center gap-2">
                <Sliders className="w-4 h-4" />
                <span>{isAr ? 'ضبط وتوازن اللعبة مباشرة' : 'Live Gameplay & Economy Tuning'}</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-bold">
                <label className="flex flex-col gap-2 bg-[#040a18] p-3.5 rounded-xl border border-white/10">
                  <span className="flex justify-between text-amber-300">
                    <span>{isAr ? 'مضاعف كوينز المباريات' : 'Match Coin Multiplier'}</span>
                    <span className="tabular-nums">{draftSettings.coinMultiplier}×</span>
                  </span>
                  <input
                    type="range"
                    min={0.5}
                    max={5}
                    step={0.25}
                    value={draftSettings.coinMultiplier}
                    onChange={(e) =>
                      setDraftSettings((s) => ({ ...s, coinMultiplier: Number(e.target.value) }))
                    }
                    className="accent-amber-400 cursor-pointer"
                  />
                </label>

                <label className="flex flex-col gap-2 bg-[#040a18] p-3.5 rounded-xl border border-white/10">
                  <span className="flex justify-between text-sky-300">
                    <span>{isAr ? 'مضاعف GP المباريات' : 'Match GP Multiplier'}</span>
                    <span className="tabular-nums">{draftSettings.gpMultiplier}×</span>
                  </span>
                  <input
                    type="range"
                    min={0.5}
                    max={5}
                    step={0.25}
                    value={draftSettings.gpMultiplier}
                    onChange={(e) =>
                      setDraftSettings((s) => ({ ...s, gpMultiplier: Number(e.target.value) }))
                    }
                    className="accent-sky-400 cursor-pointer"
                  />
                </label>

                <label className="flex flex-col gap-2 bg-[#040a18] p-3.5 rounded-xl border border-white/10">
                  <span className="flex justify-between text-emerald-300">
                    <span>{isAr ? 'سقف تصدي الحارس الذكي' : 'GK Save Cap (Difficulty)'}</span>
                    <span className="tabular-nums">{Math.round(draftSettings.gkSaveCap * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0.3}
                    max={0.9}
                    step={0.02}
                    value={draftSettings.gkSaveCap}
                    onChange={(e) =>
                      setDraftSettings((s) => ({ ...s, gkSaveCap: Number(e.target.value) }))
                    }
                    className="accent-emerald-400 cursor-pointer"
                  />
                </label>

                <label className="flex flex-col gap-2 bg-[#040a18] p-3.5 rounded-xl border border-white/10">
                  <span className="flex justify-between text-fuchsia-300">
                    <span>{isAr ? 'خصم عام على الباكات' : 'Global Pack Discount'}</span>
                    <span className="tabular-nums">{draftSettings.bonusPackDiscountPct}%</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    step={5}
                    value={draftSettings.bonusPackDiscountPct}
                    onChange={(e) =>
                      setDraftSettings((s) => ({ ...s, bonusPackDiscountPct: Number(e.target.value) }))
                    }
                    className="accent-fuchsia-400 cursor-pointer"
                  />
                </label>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-bold text-slate-300">{isAr ? 'الطقس الافتراضي' : 'Default Weather'}</span>
                <div className="flex flex-wrap gap-2">
                  {(['DAY', 'SUNSET', 'NIGHT', 'RAIN', 'SNOW'] as WeatherMode[]).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setDraftSettings((s) => ({ ...s, defaultWeather: w }))}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer border ${
                        draftSettings.defaultWeather === w
                          ? 'bg-cyan-400 border-cyan-200 text-[#030a24]'
                          : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      {w === 'DAY' ? '☀️ DAY' : w === 'SUNSET' ? '🌅 SUNSET' : w === 'NIGHT' ? '🌙 NIGHT' : w === 'RAIN' ? '🌧 RAIN' : '❄ SNOW'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs font-bold text-slate-300">
                  <span>{isAr ? 'شريط إعلان الرئيسية (عربي)' : 'Main Menu Banner (AR)'}</span>
                  <input
                    type="text"
                    maxLength={160}
                    value={draftSettings.announcementAr}
                    onChange={(e) => setDraftSettings((s) => ({ ...s, announcementAr: e.target.value }))}
                    placeholder={isAr ? 'مثال: بطولة نهاية الأسبوع بدأت!' : 'Arabic banner text'}
                    className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-bold text-slate-300">
                  <span>{isAr ? 'شريط إعلان الرئيسية (إنجليزي)' : 'Main Menu Banner (EN)'}</span>
                  <input
                    type="text"
                    maxLength={160}
                    dir="ltr"
                    value={draftSettings.announcementEn}
                    onChange={(e) => setDraftSettings((s) => ({ ...s, announcementEn: e.target.value }))}
                    placeholder="English banner text"
                    className="px-3 py-2 rounded-lg bg-[#040a18] border border-white/15 text-xs text-white"
                  />
                </label>
              </div>

              <label className="flex items-center gap-3 text-xs font-bold text-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftSettings.maintenanceNotice}
                  onChange={(e) =>
                    setDraftSettings((s) => ({ ...s, maintenanceNotice: e.target.checked }))
                  }
                  className="accent-amber-400 w-4 h-4"
                />
                <span>
                  {isAr ? 'إظهار تنبيه صيانة لطيف في الشاشة الرئيسية' : 'Show gentle maintenance notice banner'}
                </span>
              </label>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveSettings()}
                className="w-full py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#030a24] font-black text-sm cursor-pointer"
              >
                {busy
                  ? isAr
                    ? 'جاري الحفظ والتحديث...'
                    : 'Saving...'
                  : isAr
                  ? 'حفظ وتطبيق على اللعبة فوراً'
                  : 'Save & Push Live Changes'}
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
