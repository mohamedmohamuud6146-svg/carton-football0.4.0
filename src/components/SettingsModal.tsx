import { useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, FolderOpen, Gamepad2, RefreshCw, RotateCcw, Upload, Volume2, VolumeX } from 'lucide-react';
import {
  clearCustomPatchAndReload,
  getActivePatchState,
  importCustomPatchJson,
  loadRuntimePatches,
  type LoadedPatchState,
} from '../services/patchLoader';
import { useDeviceProfile } from '../hooks/useDeviceProfile';
import { ARCADE_FEATURE_COUNT, ARCADE_FEATURE_LIST } from '../game/arcadeSystems';
import { PWAInstallButton } from './PWAInstallButton';
import type {
  AimGuideMode,
  CameraPreset,
  ControlMode,
  DifficultyLevel,
  GameSettings,
  GraphicsQuality,
  MatchTempo,
  PassAssist,
  TacticStyle,
  WeatherMode,
} from '../types/game';

interface SettingsModalProps {
  settings: GameSettings;
  gamepadConnected?: boolean;
  gamepadName?: string;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onPatchesChanged?: () => void;
  onPreviewCommentary?: () => void;
  onBack: () => void;
}

export function SettingsModal({
  settings,
  gamepadConnected = false,
  gamepadName = '',
  onUpdate,
  onPatchesChanged,
  onPreviewCommentary,
  onBack,
}: SettingsModalProps) {
  const isAr = settings.language === 'ar';
  const device = useDeviceProfile();
  const detectedLabel =
    device.isMobile || device.isTablet || device.isTouch
      ? isAr
        ? 'هاتف / لمس'
        : 'Mobile / Touch'
      : isAr
      ? 'كمبيوتر / لوحة مفاتيح'
      : 'Desktop / Keyboard';
  const [patchState, setPatchState] = useState<LoadedPatchState>(() => getActivePatchState());
  const [patchMsg, setPatchMsg] = useState<string>('');
  const [showFeatures, setShowFeatures] = useState(false);
  const [featSearch, setFeatSearch] = useState('');
  const [featCat, setFeatCat] = useState<string>('ALL');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const featureCategories = ['ALL', 'FPV', 'CROWD', 'AUDIO', 'SET_PIECES', 'ONLINE', 'SQUAD', 'REWARDS', 'ARCADE', 'AI', 'STADIUM', 'FPS', 'UI', 'MOBILE'];
  const filteredFeatures = ARCADE_FEATURE_LIST.filter((f) => {
    if (featCat !== 'ALL' && f.category !== featCat) return false;
    const q = featSearch.trim().toLowerCase();
    if (!q) return true;
    return f.ar.toLowerCase().includes(q) || f.en.toLowerCase().includes(q) || f.category.toLowerCase().includes(q);
  });

  const handleReloadPatches = async () => {
    const next = await loadRuntimePatches();
    setPatchState(next);
    setPatchMsg(isAr ? 'تم إعادة تحميل ملفات الباتش' : 'Patches reloaded');
    onPatchesChanged?.();
  };

  const handleResetPatches = async () => {
    const next = await clearCustomPatchAndReload();
    setPatchState(next);
    setPatchMsg(isAr ? 'تمت استعادة الباتش الافتراضي' : 'Default patch restored');
    onPatchesChanged?.();
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = importCustomPatchJson(text);
      setPatchState(res.state);
      setPatchMsg(res.message);
      if (res.ok) onPatchesChanged?.();
    } catch {
      setPatchMsg(isAr ? 'تعذر قراءة الملف' : 'Failed to read file');
    } finally {
      e.target.value = '';
    }
  };

  const row = (label: string, children: React.ReactNode) => (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3.5 border-b border-white/10">
      <div className="text-sm font-bold text-slate-200">{label}</div>
      <div className="flex flex-wrap items-center gap-1.5">{children}</div>
    </div>
  );

  const segBtn = (active: boolean, text: string, onClick: () => void) => (
    <button
      key={text}
      type="button"
      onClick={onClick}
      className={`px-3 py-1.5 text-xs font-bold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
        active
          ? 'bg-emerald-500 border-emerald-400 text-slate-950'
          : 'bg-slate-900 border-white/15 text-slate-300 hover:text-white'
      }`}
    >
      {text}
    </button>
  );

  return (
    <div className="fixed inset-0 z-20 flex flex-col bg-[#080e16]/96 text-slate-100">
      <header className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border border-white/15 rounded-md hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isAr ? 'رجوع' : 'Back'}</span>
          </button>
          <h2 className="text-lg lg:text-xl font-extrabold">{isAr ? 'الإعدادات والتحكم' : 'Settings & Controls'}</h2>
        </div>
        <PWAInstallButton isAr={isAr} compact />
      </header>

      <main className="flex-1 overflow-y-auto pitch-scroll p-6">
        <div className="max-w-3xl mx-auto">
          {row(
            isAr ? 'لغة الواجهة' : 'Language',
            <>
              {segBtn(settings.language === 'ar', 'العربية (RTL)', () => onUpdate({ language: 'ar' }))}
              {segBtn(settings.language === 'en', 'English (LTR)', () => onUpdate({ language: 'en' }))}
            </>,
          )}

          {row(
            isAr ? `وضع الواجهة والتحكم (${detectedLabel})` : `Interface & Controls (${detectedLabel})`,
            <>
              {([
                ['AUTO', isAr ? 'تلقائي' : 'Auto'],
                ['TOUCH', isAr ? 'لمس / هاتف' : 'Touch / Mobile'],
                ['DESKTOP', isAr ? 'كمبيوتر' : 'Desktop'],
              ] as Array<[ControlMode, string]>).map(([k, l]) =>
                segBtn((settings.controlMode ?? 'AUTO') === k, l, () => onUpdate({ controlMode: k })),
              )}
            </>,
          )}

          {row(
            isAr ? 'مستوى صعوبة الذكاء الاصطناعي' : 'AI Difficulty',
            <>
              {(['BEGINNER', 'EASY', 'NORMAL', 'HARD', 'PRO', 'LEGEND'] as DifficultyLevel[]).map((d) =>
                segBtn(
                  settings.difficulty === d,
                  d === 'LEGEND' ? (isAr ? 'LEGEND · فتاك' : 'LEGEND') : d,
                  () => onUpdate({ difficulty: d }),
                ),
              )}
            </>,
          )}

          {row(
            isAr ? 'التكتيك الافتراضي للفريق' : 'Team Tactics',
            <>
              {([
                ['BALANCED', isAr ? 'متوازن' : 'Balanced'],
                ['HIGH_PRESS', isAr ? 'ضغط عالي' : 'High Press'],
                ['COUNTER', isAr ? 'مرتدة سريعة' : 'Counter'],
                ['TIKI_TAKA', isAr ? 'تيكي تاكا' : 'Tiki-Taka'],
              ] as Array<[TacticStyle, string]>).map(([k, l]) =>
                segBtn((settings.tacticStyle ?? 'BALANCED') === k, l, () => onUpdate({ tacticStyle: k })),
              )}
            </>,
          )}

          {row(
            isAr ? 'إيقاع وسرعة المباراة' : 'Match Tempo',
            <>
              {([
                ['SLOW', isAr ? 'واقعي هادئ' : 'Slow'],
                ['BALANCED', isAr ? 'متوازن' : 'Balanced'],
                ['FAST', isAr ? 'سريع أركيد' : 'Arcade Fast'],
              ] as Array<[MatchTempo, string]>).map(([k, l]) =>
                segBtn(settings.tempo === k, l, () => onUpdate({ tempo: k })),
              )}
            </>,
          )}

          {row(
            isAr
              ? `جودة الرسومات التلقائية (جهازك: ${device.perfTier} · ${device.cpuCores} أنوية · ${device.deviceMemoryGb}GB)`
              : `Graphics Quality (Detected: ${device.perfTier} · ${device.cpuCores} cores · ${device.deviceMemoryGb}GB)`,
            <>
              {([
                ['AUTO', isAr ? 'تلقائي ذكي (FPS)' : 'Auto FPS'],
                ['SMOOTH', isAr ? 'فريمات عالية' : 'Smooth'],
                ['BALANCED', isAr ? 'متوازن' : 'Balanced'],
                ['ULTRA', isAr ? 'فائق Ultra' : 'Ultra'],
              ] as Array<[GraphicsQuality, string]>).map(([k, l]) =>
                segBtn((settings.graphicsQuality ?? 'AUTO') === k, l, () => onUpdate({ graphicsQuality: k })),
              )}
            </>,
          )}

          {row(
            isAr ? 'أجواء وإضاءة الملعب' : 'Stadium Weather & Time',
            <>
              {([
                ['DAY', isAr ? 'نهاري' : 'Day'],
                ['SUNSET', isAr ? 'غروب' : 'Sunset'],
                ['NIGHT', isAr ? 'ليلي كشافات' : 'Night Floodlights'],
                ['RAIN', isAr ? 'ممطر 🌧' : 'Rain'],
                ['SNOW', isAr ? 'مثلج ❄' : 'Snow'],
              ] as Array<[WeatherMode, string]>).map(([k, l]) =>
                segBtn(settings.weather === k, l, () => onUpdate({ weather: k })),
              )}
            </>,
          )}

          {row(
            isAr ? 'زاوية الكاميرا' : 'Broadcast Camera',
            <>
              {(['FIRST_PERSON', 'BROADCAST', 'PES_WIDE', 'DYNAMIC', 'WIDE', 'CLOSE', 'TACTICAL', 'END_TO_END', 'STADIUM_HIGH', 'GOAL_NET'] as CameraPreset[]).map((c) =>
                segBtn(
                  settings.camera === c,
                  c === 'FIRST_PERSON' ? (isAr ? 'منظور أول FPV' : 'FPV') : c.replace(/_/g, ' '),
                  () => onUpdate({ camera: c }),
                ),
              )}
            </>,
          )}

          {row(
            isAr ? 'مساعدة التمرير الاتجاهي' : 'Directional Pass Assist',
            <>
              {(['MANUAL', 'BALANCED', 'ASSISTED'] as PassAssist[]).map((pa) =>
                segBtn(settings.passAssist === pa, pa, () => onUpdate({ passAssist: pa })),
              )}
            </>,
          )}

          {row(
            isAr ? 'خطوط التوجيه للتمرير والتسديد' : 'Pass & Shot Aim Guides',
            <>
              {([
                ['ALWAYS', isAr ? 'دائماً' : 'Always'],
                ['ON_HOLD', isAr ? 'عند الضغط فقط' : 'On Hold'],
                ['OFF', isAr ? 'إيقاف' : 'Off'],
              ] as Array<[AimGuideMode, string]>).map(([k, l]) =>
                segBtn(settings.aimGuides === k, l, () => onUpdate({ aimGuides: k })),
              )}
            </>,
          )}

          {row(
            isAr ? 'مدة المباراة الحقيقية' : 'Match Length',
            <>
              {[2, 3, 4, 5].map((m) =>
                segBtn(settings.matchMinutes === m, `${m} ${isAr ? 'د' : 'min'}`, () => onUpdate({ matchMinutes: m })),
              )}
            </>,
          )}

          {row(
            isAr ? 'صوت الملعب والمؤثرات' : 'Stadium Audio',
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onUpdate({ soundEnabled: !settings.soundEnabled })}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-white/15 bg-slate-900 text-xs font-bold cursor-pointer"
              >
                {settings.soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
                <span>{settings.soundEnabled ? (isAr ? 'مفعل' : 'On') : isAr ? 'صامت' : 'Muted'}</span>
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.soundVolume}
                onChange={(e) => onUpdate({ soundVolume: parseFloat(e.target.value) })}
                className="w-28 accent-emerald-400 cursor-pointer"
              />
            </div>,
          )}

          {row(
            isAr ? 'هتافات الجمهور وطبول الأولتراس وبوق الأهداف' : 'Crowd Chants, Drums & Goal Horn',
            <>
              {segBtn(settings.crowdChantsEnabled ?? true, isAr ? 'مفعل' : 'On', () => onUpdate({ crowdChantsEnabled: true }))}
              {segBtn(!(settings.crowdChantsEnabled ?? true), isAr ? 'إيقاف' : 'Off', () => onUpdate({ crowdChantsEnabled: false }))}
            </>,
          )}

          {row(
            isAr ? 'التعليق الصوتي (صوت رجل حماسي)' : 'Male Broadcast Voice Commentary',
            <div className="flex flex-wrap items-center gap-1.5">
              {segBtn(settings.commentaryEnabled, isAr ? 'مفعل' : 'On', () => onUpdate({ commentaryEnabled: true }))}
              {segBtn(!settings.commentaryEnabled, isAr ? 'إيقاف' : 'Off', () => onUpdate({ commentaryEnabled: false }))}
              {onPreviewCommentary && (
                <button
                  type="button"
                  onClick={onPreviewCommentary}
                  className="px-3 py-1.5 text-xs font-bold rounded-md border border-cyan-400/50 bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30 cursor-pointer whitespace-nowrap"
                >
                  {isAr ? 'تجربة الصوت' : 'Test Voice'}
                </button>
              )}
            </div>,
          )}

          {row(
            isAr ? 'إظهار خط التسلل التكتيكي (VAR)' : 'Offside Tactical Line (VAR)',
            <>
              {segBtn(settings.showOffsideLine, isAr ? 'إظهار' : 'Show', () => onUpdate({ showOffsideLine: true }))}
              {segBtn(!settings.showOffsideLine, isAr ? 'إخفاء' : 'Hide', () => onUpdate({ showOffsideLine: false }))}
            </>,
          )}

          {/* Controls Summary */}
          <div className="mt-7 p-5 rounded-xl bg-slate-900/80 border border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-extrabold text-white">
                {isAr ? 'دليل التحكم (لوحة المفاتيح · اللمس · يد التحكم)' : 'Controls Reference (Keyboard · Touch · Gamepad)'}
              </h3>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  gamepadConnected
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/15 bg-slate-800 text-slate-300'
                }`}
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>
                  {gamepadConnected
                    ? isAr
                      ? `متصلة${gamepadName ? ` · ${gamepadName}` : ''}`
                      : `Connected${gamepadName ? ` · ${gamepadName}` : ''}`
                    : isAr
                    ? 'لا توجد يد متصلة'
                    : 'No controller'}
                </span>
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-300">
              <div><strong className="text-emerald-400">WASD / Arrows</strong> — {isAr ? 'حركة اللاعب / توجيه التمرير ورمية التماس' : 'Move / Aim Pass & Throw-in'}</div>
              <div><strong className="text-emerald-400">Shift / RB</strong> — {isAr ? 'جري سريع (Sprint)' : 'Sprint'}</div>
              <div><strong className="text-emerald-400">J / X / A</strong> — {isAr ? 'باص أرضي أو ضغط دفاعي' : 'Pass / Defensive Press'}</div>
              <div><strong className="text-emerald-400">L / Space / B</strong> — {isAr ? 'تسديد مشحون بالقوة / تاكلينج دفاعياً' : 'Hold Shoot / Slide Defending'}</div>
              <div><strong className="text-amber-300">O / RT+B</strong> — {isAr ? 'بلتز كير (Blitz Curler) التفاف وهبوط قاتل!' : 'Blitz Curler Whip & Dip!'}</div>
              <div><strong className="text-amber-300">V / R3</strong> — {isAr ? 'تسديدة مقصية / على الطائر' : 'Bicycle Kick / Volley'}</div>
              <div><strong className="text-emerald-400">U / E / Y</strong> — {isAr ? 'تمريرة بينية في المساحة' : 'Through Pass'}</div>
              <div><strong className="text-emerald-400">I / Q / X</strong> — {isAr ? 'عرضية / كرة طويلة مرفوعة' : 'Cross / Lobbed Long Pass'}</div>
              <div><strong className="text-emerald-400">K / R / R-Stick</strong> — {isAr ? 'مهارات بيس (دبل تاتش · روليت · رينبو)' : 'PES Skills (Double Touch · Roulette · Rainbow)'}</div>
              <div><strong className="text-emerald-400">Tab / C / LB</strong> — {isAr ? 'تبديل اللاعب دفاعياً' : 'Switch Player'}</div>
            </div>
          </div>

          {/* Modular Patch Manager matching /public/patches/ */}
          <div className="mt-5 p-5 rounded-xl bg-slate-900/80 border border-cyan-400/25">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-cyan-300" />
                <h3 className="text-sm font-extrabold text-white">
                  {isAr ? 'إدارة ملفات الباتش (Patches)' : 'Patch Modules Manager'}
                </h3>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-cyan-200">
                {patchState.source === 'CUSTOM_LOCAL'
                  ? isAr
                    ? 'باتش مخصص'
                    : 'CUSTOM LOCAL'
                  : patchState.source === 'PUBLIC_PATCH'
                  ? isAr
                    ? `نشط v${patchState.manifest?.version ?? '1.0'}`
                    : `ACTIVE v${patchState.manifest?.version ?? '1.0'}`
                  : isAr
                  ? 'افتراضي'
                  : 'DEFAULT'}
              </span>
            </div>

            {patchState.manifest && (
              <div className="text-xs text-slate-300 mb-3">
                <strong className="text-white">
                  {isAr ? patchState.manifest.nameAr : patchState.manifest.name}
                </strong>{' '}
                — {patchState.manifest.description}
              </div>
            )}

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mb-4">
              {['audio', 'config', 'data', 'engine', 'gameplay', 'physics', 'services', 'types', 'ui'].map((modKey) => {
                const mod = patchState.loadedModules.find((m) => m.key === modKey);
                const ok = mod ? mod.ok : false;
                return (
                  <div
                    key={modKey}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold ${
                      ok
                        ? 'border-emerald-400/40 bg-emerald-950/35 text-emerald-200'
                        : 'border-white/10 bg-slate-950/60 text-slate-400'
                    }`}
                  >
                    <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${ok ? 'text-emerald-400' : 'text-slate-600'}`} />
                    <span className="truncate">{modKey}</span>
                  </div>
                );
              })}
              <div
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold ${
                  patchState.manifest
                    ? 'border-cyan-400/40 bg-cyan-950/35 text-cyan-200'
                    : 'border-white/10 bg-slate-950/60 text-slate-400'
                }`}
              >
                <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${patchState.manifest ? 'text-cyan-400' : 'text-slate-600'}`} />
                <span className="truncate">manifest</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleReloadPatches}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/45 text-xs font-bold text-cyan-200 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isAr ? 'إعادة تحميل الباتش' : 'Reload Patches'}</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-xs font-bold text-emerald-200 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isAr ? 'استيراد باتش JSON' : 'Import JSON Patch'}</span>
              </button>

              <button
                type="button"
                onClick={handleResetPatches}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isAr ? 'استعادة الافتراضي' : 'Reset Default'}</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
            {patchMsg && <div className="text-xs font-bold text-cyan-300 mt-2">{patchMsg}</div>}
          </div>

          {/* 58-Feature Arcade Expansion Summary */}
          <div className="mt-5 p-4 rounded-xl bg-[#0c162b] border border-amber-300/25">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-extrabold text-amber-300">
                  {isAr
                    ? `حزمة التطوير الأركيدية (${ARCADE_FEATURE_COUNT} إضافة فعالة)`
                    : `Arcade Expansion Pack (${ARCADE_FEATURE_COUNT} Live Features)`}
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">
                  {isAr
                    ? 'تسارع فيفا · تفاوت طاقات واضح · تعليق رجالي · فريمات ذكية'
                    : 'FIFA arcade pace · Stat-gap scaling · Male voice commentary · High FPS'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFeatures((s) => !s)}
                className="px-3 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-xs font-bold text-amber-200 cursor-pointer"
              >
                {showFeatures ? (isAr ? 'إخفاء القائمة' : 'Hide') : isAr ? `عرض الـ ${ARCADE_FEATURE_COUNT} إضافة` : `View All ${ARCADE_FEATURE_COUNT}`}
              </button>
            </div>
            {showFeatures && (
              <div className="mt-3 pt-3 border-t border-white/10 flex flex-col gap-2.5">
                <input
                  type="text"
                  value={featSearch}
                  onChange={(e) => setFeatSearch(e.target.value)}
                  placeholder={isAr ? `ابحث داخل الـ ${ARCADE_FEATURE_COUNT} ميزة...` : `Search across all ${ARCADE_FEATURE_COUNT} features...`}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950/80 border border-white/15 text-xs text-white focus:outline-none focus:border-amber-300"
                />
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                  {featureCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFeatCat(cat)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold whitespace-nowrap cursor-pointer border ${
                        featCat === cat
                          ? 'bg-amber-400 border-amber-300 text-slate-950'
                          : 'bg-slate-900 border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="text-[10px] text-slate-400 tabular-nums">
                  {filteredFeatures.length} / {ARCADE_FEATURE_COUNT}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-80 overflow-y-auto pitch-scroll text-[11px]">
                  {filteredFeatures.map((feat) => (
                    <div
                      key={feat.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-slate-950/60 border border-white/10 text-slate-200"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-amber-300 font-black tabular-nums shrink-0">{feat.id}.</span>
                        <span className="truncate">{isAr ? feat.ar : feat.en}</span>
                      </div>
                      <span className="text-[9px] text-slate-400 shrink-0">{feat.category}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
