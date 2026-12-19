import { useEffect, useState } from 'react';

export type DeviceKind = 'MOBILE' | 'TABLET' | 'DESKTOP';
export type DevicePerfTier = 'SMOOTH' | 'BALANCED' | 'ULTRA';

export interface DeviceProfile {
  kind: DeviceKind;
  isTouch: boolean;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isLandscape: boolean;
  width: number;
  height: number;
  perfTier: DevicePerfTier;
  deviceMemoryGb: number;
  cpuCores: number;
}

function detectPerfTier(kind: DeviceKind): {
  perfTier: DevicePerfTier;
  deviceMemoryGb: number;
  cpuCores: number;
} {
  if (typeof navigator === 'undefined') {
    return { perfTier: 'BALANCED', deviceMemoryGb: 8, cpuCores: 8 };
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cpuCores = Math.max(1, nav.hardwareConcurrency ?? 4);
  const deviceMemoryGb = Math.max(1, nav.deviceMemory ?? (kind === 'DESKTOP' ? 8 : 4));

  let isWeakGpu = false;
  let isStrongGpu = false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      if (/SwiftShader|llvmpipe|softpipe|Mali-G5|Mali-T|Adreno\s*\(TM\)\s*[345]|PowerVR|Intel\s*(HD|UHD)/i.test(gpu)) {
        isWeakGpu = true;
      } else if (/RTX|RX\s*[6789]|Apple\s*M[1-4]|Apple\s*GPU|Adreno\s*\(TM\)\s*[78]|Xclipse|Mali-G71|Mali-G72|Immortalis/i.test(gpu)) {
        isStrongGpu = true;
      }
    } else {
      isWeakGpu = true;
    }
  } catch {
    // ignore
  }

  let perfTier: DevicePerfTier = 'BALANCED';
  if (isWeakGpu || deviceMemoryGb <= 3 || cpuCores <= 4) {
    perfTier = 'SMOOTH';
  } else if ((isStrongGpu || (deviceMemoryGb >= 8 && cpuCores >= 8)) && kind !== 'MOBILE') {
    perfTier = 'ULTRA';
  } else if (isStrongGpu && deviceMemoryGb >= 6) {
    perfTier = 'ULTRA';
  }

  return { perfTier, deviceMemoryGb, cpuCores };
}

let cachedPerf: { perfTier: DevicePerfTier; deviceMemoryGb: number; cpuCores: number } | null = null;

function detectDevice(): DeviceProfile {
  if (typeof window === 'undefined') {
    return {
      kind: 'DESKTOP',
      isTouch: false,
      isMobile: false,
      isTablet: false,
      isDesktop: true,
      isLandscape: true,
      width: 1280,
      height: 720,
      perfTier: 'BALANCED',
      deviceMemoryGb: 8,
      cpuCores: 8,
    };
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  const isLandscape = width >= height;
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const noHover = window.matchMedia?.('(hover: none)').matches ?? false;
  const touchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0;
  const uaMobile =
    typeof navigator !== 'undefined' &&
    /Android|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  const uaTablet =
    typeof navigator !== 'undefined' && /iPad|Tablet|PlayBook|Silk/i.test(navigator.userAgent);

  const isTouch = coarsePointer || noHover || touchPoints > 0 || uaMobile || uaTablet;

  let kind: DeviceKind = 'DESKTOP';
  if (uaMobile || (isTouch && Math.min(width, height) < 600) || width < 640) {
    kind = 'MOBILE';
  } else if (uaTablet || (isTouch && width <= 1180) || (width >= 640 && width < 1024 && isTouch)) {
    kind = 'TABLET';
  } else {
    kind = 'DESKTOP';
  }

  if (!cachedPerf) {
    cachedPerf = detectPerfTier(kind);
  }

  return {
    kind,
    isTouch,
    isMobile: kind === 'MOBILE',
    isTablet: kind === 'TABLET',
    isDesktop: kind === 'DESKTOP',
    isLandscape,
    width,
    height,
    perfTier: cachedPerf.perfTier,
    deviceMemoryGb: cachedPerf.deviceMemoryGb,
    cpuCores: cachedPerf.cpuCores,
  };
}

/**
 * Automatically detects whether the player is using a Mobile phone, Tablet, or Desktop PC,
 * plus estimates the device graphics tier (SMOOTH / BALANCED / ULTRA) from GPU, CPU & memory.
 */
export function useDeviceProfile(): DeviceProfile {
  const [profile, setProfile] = useState<DeviceProfile>(() => detectDevice());

  useEffect(() => {
    const update = () => setProfile(detectDevice());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    const mq = window.matchMedia?.('(pointer: coarse)');
    mq?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      mq?.removeEventListener?.('change', update);
    };
  }, []);

  return profile;
}
