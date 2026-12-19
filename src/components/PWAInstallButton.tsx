import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  isAr: boolean;
  compact?: boolean;
}

export function PWAInstallButton({ isAr, compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title={isAr ? 'تثبيت اللعبة كتطبيق كامل الشاشة' : 'Install Fullscreen App'}
        className={`flex items-center justify-center gap-1.5 rounded-lg border border-amber-300/45 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          compact ? 'px-2 py-1 text-[10px]' : 'px-3 py-1.5 text-xs'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{isAr ? 'تثبيت التطبيق' : 'Install App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-white/15 bg-[#08122e] p-5 text-start shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-extrabold text-white">
                {isAr ? 'تثبيت اللعبة على الهاتف (شاشة كاملة)' : 'Install Game on Mobile'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <p className="text-xs text-slate-200 leading-relaxed">
                {isAr
                  ? '1. اضغط على زر المشاركة (Share) في متصفح Safari.\n2. اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).\n3. افتح اللعبة من الأيقونة لتعمل بالعرض وبشاشة كاملة!'
                  : '1. Tap the Share button in Safari.\n2. Scroll down and tap Add to Home Screen.\n3. Launch from your Home Screen for fullscreen landscape play!'}
              </p>
            ) : (
              <p className="text-xs text-slate-200 leading-relaxed">
                {isAr
                  ? '1. افتح قائمة المتصفح (⋮) في Chrome أو Edge.\n2. اختر «تثبيت التطبيق» أو «الإضافة إلى الشاشة الرئيسية».\n3. لتصدير ملف APK مباشر لأندرويد: الصق رابط التطبيق في PWABuilder وسيعطيك APK جاهز للتثبيت فوراً.'
                  : '1. Open the browser menu (⋮) in Chrome or Edge.\n2. Tap "Install app" or "Add to Home Screen".\n3. Need a signed .APK file? Paste this app URL into PWABuilder to package it instantly.'}
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full py-2 rounded-lg bg-cyan-400 text-[#030a24] text-xs font-black cursor-pointer"
            >
              {isAr ? 'فهمت' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
