import { useEffect } from 'react';
import { Maximize2, RotateCw } from 'lucide-react';
import { useDeviceProfile } from '../hooks/useDeviceProfile';

interface OrientationGuardProps {
  isAr: boolean;
}

export async function requestFullscreenLandscape(): Promise<void> {
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen().catch(() => {});
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen().catch(() => {});
      }
    }
  } catch {
    // ignore
  }
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orientation?.lock) {
      await orientation.lock('landscape').catch(() => {});
    }
  } catch {
    // ignore
  }
}

export function OrientationGuard({ isAr }: OrientationGuardProps) {
  const device = useDeviceProfile();

  // Attempt automatic landscape lock when entering fullscreen on mobile
  useEffect(() => {
    const onFsChange = () => {
      if (document.fullscreenElement && device.isMobile) {
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (orientation: string) => Promise<void>;
        };
        orientation?.lock?.('landscape')?.catch(() => {});
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [device.isMobile]);

  const showRotateOverlay = (device.isMobile || device.isTablet) && !device.isLandscape;
  if (!showRotateOverlay) return null;

  return (
    <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center p-6 text-center bg-[#030820] text-white">
      <div className="w-16 h-16 rounded-2xl border border-cyan-300/40 bg-cyan-500/15 flex items-center justify-center mb-4">
        <RotateCw className="w-8 h-8 text-cyan-300 animate-spin" style={{ animationDuration: '3.2s' }} />
      </div>
      <h2 className="text-lg font-extrabold text-white mb-1.5">
        {isAr ? 'أدر الهاتف بالعرض للّعب' : 'Rotate Your Device to Landscape'}
      </h2>
      <p className="text-xs text-slate-300 max-w-xs mb-5 leading-relaxed">
        {isAr
          ? 'اللعبة مصممة لتعمل بالعرض الكامل وبشاشة كاملة بدون أي قص أو تمرير.'
          : 'This game is tuned for full-screen horizontal play with zero scrolling or clipping.'}
      </p>
      <button
        type="button"
        onClick={() => void requestFullscreenLandscape()}
        className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#030a24] font-black text-xs cursor-pointer"
      >
        <Maximize2 className="w-4 h-4" />
        <span>{isAr ? 'ملء الشاشة بالعرض' : 'Enter Fullscreen Landscape'}</span>
      </button>
    </div>
  );
}
