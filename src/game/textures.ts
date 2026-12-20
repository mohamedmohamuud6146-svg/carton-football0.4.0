import * as THREE from 'three';
import type { PitchSpec, PlayerProfile, TeamKit, WeatherMode } from '../types/game';

/** Paths to all 18 user-supplied stadium & 3D athlete texture assets served from /public/assets/aistudio */
export const REAL_ASSET_PATHS = {
  pitchFull: '/assets/aistudio/Sahapsd2222_6f7a8027.png',
  pitchTurf: '/assets/aistudio/Sahaduz_c941b615.png',
  goalNet: '/assets/aistudio/goalnet_67a865c3.png',
  seats: '/assets/aistudio/Koltuklarwc11_8ca7780a.png',
  ads: '/assets/aistudio/Ads_48ae875d.png',
  tunnel: '/assets/aistudio/Tunnel_555d8ccd.png',
  entrance: '/assets/aistudio/Giris_8721c922.png',
  cornerFlag: '/assets/aistudio/CornerFlag_de4a010c.png',
  dugoutHome: '/assets/aistudio/kulube1_05e52724.png',
  dugoutAway: '/assets/aistudio/kulube2_47805dc5.png',
  scoreboard: '/assets/aistudio/Score_bf86acf8.png',
  athleteJersey: '/assets/aistudio/t0163_0mat_baseColor_4800d4da.jpeg',
  athleteShorts: '/assets/aistudio/t0162_0mat_baseColor_2bf3d78b.jpeg',
  athleteFace: '/assets/aistudio/t0166_0mat_baseColor_a52bbb60.jpeg',
  athleteBoot: '/assets/aistudio/t0167_0mat_baseColor_f7c1fa1a.jpeg',
  athleteHands: '/assets/aistudio/t0168_0mat_baseColor_ddfdd11a.jpeg',
  athleteHair: '/assets/aistudio/t0078_0mat_baseColor_7a7c3d09.png',
  athleteEye: '/assets/aistudio/t0161_0mat_baseColor_8c323d1f.jpeg',
} as const;

const _texLoader = new THREE.TextureLoader();
const _cachedTex = new Map<string, THREE.Texture>();

/** Load a static asset texture once and reuse across all stadium / player meshes */
export function loadAssetTexture(
  url: string,
  options?: {
    repeatX?: number;
    repeatY?: number;
    wrapS?: THREE.Wrapping;
    wrapT?: THREE.Wrapping;
    anisotropy?: number;
    srgb?: boolean;
    onReady?: (tex: THREE.Texture) => void;
  },
): THREE.Texture {
  const key = `${url}_${options?.repeatX ?? 1}_${options?.repeatY ?? 1}_${options?.wrapS ?? 0}`;
  const existing = _cachedTex.get(key);
  if (existing) {
    if (options?.onReady) options.onReady(existing);
    return existing;
  }
  const tex = _texLoader.load(url, (loaded) => {
    loaded.needsUpdate = true;
    if (options?.onReady) options.onReady(loaded);
  });
  if (options?.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = options?.wrapS ?? THREE.ClampToEdgeWrapping;
  tex.wrapT = options?.wrapT ?? THREE.ClampToEdgeWrapping;
  if (options?.repeatX || options?.repeatY) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  if (options?.anisotropy) tex.anisotropy = options.anisotropy;
  _cachedTex.set(key, tex);
  return tex;
}

/** Alpha-keyed square mesh net texture generated from the user's attached goalnet_67a865c3.png */
export function createAlphaGoalNetTexture(fallback: THREE.CanvasTexture): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  if (fallback.image instanceof HTMLCanvasElement) {
    ctx.drawImage(fallback.image, 0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 2.2);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const tmp = document.createElement('canvas');
    tmp.width = 256;
    tmp.height = 256;
    const tctx = tmp.getContext('2d')!;
    tctx.clearRect(0, 0, 256, 256);
    tctx.drawImage(img, 0, 0, 256, 256);
    const data = tctx.getImageData(0, 0, 256, 256);
    const px = data.data;
    let transparentCount = 0;
    let opaqueCount = 0;
    for (let i = 0; i < px.length; i += 4) {
      const a = px[i + 3];
      const lum = px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114;
      // Respect already-transparent PNG holes AND key out white background spaces!
      if (a < 45 || lum > 175) {
        px[i] = 0;
        px[i + 1] = 0;
        px[i + 2] = 0;
        px[i + 3] = 0;
        transparentCount++;
      } else {
        const strength = Math.max(0.65, Math.min(1, (205 - lum) / 140));
        px[i] = 246;
        px[i + 1] = 250;
        px[i + 2] = 255;
        px[i + 3] = Math.round(strength * 238);
        opaqueCount++;
      }
    }
    // Safety guard: only commit if it looks like an actual woven mesh (mostly open holes, visible cords)
    if (opaqueCount > 400 && transparentCount > opaqueCount * 1.4) {
      ctx.clearRect(0, 0, 256, 256);
      ctx.putImageData(data, 0, 0);
      tex.needsUpdate = true;
    }
  };
  img.onerror = () => {
    // Keep clean transparent procedural woven mesh fallback
    tex.needsUpdate = true;
  };
  img.src = REAL_ASSET_PATHS.goalNet;
  return tex;
}

/** Crisp checkered matchday corner flag pennant texture */
export function createCornerFlagTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 128, 96);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 64, 48);
  ctx.fillRect(64, 48, 64, 48);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 92);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Sleek upright stadium tunnel fascia banner texture */
export function createTunnelBannerTexture(accentHex = '#38bdf8'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#020617');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  // Subtle metallic accent lines
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 8);
  ctx.fillRect(0, 120, 512, 8);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 34px "Oswald", "Cairo", sans-serif';
  ctx.fillText('PLAYERS TUNNEL', 256, 56);
  ctx.fillStyle = accentHex;
  ctx.font = '700 16px "Cairo", "Oswald", sans-serif';
  ctx.fillText('PRO PITCH ARENA', 256, 92);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Upright cropped realistic human face texture derived from t0166_0mat_baseColor atlas (rotated 180 deg) */
let _realFacePatchCanvas: HTMLCanvasElement | null = null;
let _realFacePatchPromise: Promise<HTMLCanvasElement | null> | null = null;

function getRealFacePatch(): Promise<HTMLCanvasElement | null> {
  if (_realFacePatchCanvas) return Promise.resolve(_realFacePatchCanvas);
  if (_realFacePatchPromise) return _realFacePatchPromise;
  _realFacePatchPromise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const out = document.createElement('canvas');
      out.width = 256;
      out.height = 256;
      const ctx = out.getContext('2d')!;
      // Crop center face region from upside-down atlas and rotate 180° upright!
      ctx.save();
      ctx.translate(128, 128);
      ctx.rotate(Math.PI);
      const sx = img.width * 0.22;
      const sy = img.height * 0.36;
      const sw = img.width * 0.56;
      const sh = img.height * 0.52;
      ctx.drawImage(img, sx, sy, sw, sh, -128, -128, 256, 256);
      ctx.restore();
      _realFacePatchCanvas = out;
      resolve(out);
    };
    img.onerror = () => resolve(null);
    img.src = REAL_ASSET_PATHS.athleteFace;
  });
  return _realFacePatchPromise;
}

/** Realistic fabric weave / seam texture cropped from attached t0163 jersey atlas (neutralized grayscale bump) */
export function createClothFabricBumpTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const v = (x + y) % 4 === 0 ? 148 : 112;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.drawImage(img, img.width * 0.32, img.height * 0.14, img.width * 0.36, img.height * 0.34, 0, 0, 128, 128);
    // Convert to soft grayscale fold bump so it adds real cloth seams without altering kit colors!
    const data = ctx.getImageData(0, 0, 128, 128);
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      const lum = px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11;
      const g = Math.max(85, Math.min(205, 110 + (lum - 128) * 0.55));
      px[i] = g;
      px[i + 1] = g;
      px[i + 2] = g;
    }
    ctx.putImageData(data, 0, 0);
    tex.needsUpdate = true;
  };
  img.src = REAL_ASSET_PATHS.athleteJersey;
  return tex;
}

/** Realistic face patch texture blending user's t0166 facial portrait smoothly over player skin tone */
export function createRealisticFaceDecalTexture(skinTone: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  // Start with crisp procedural skin fill
  ctx.fillStyle = skinTone;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  getRealFacePatch().then((patch) => {
    if (!patch) return;
    ctx.clearRect(0, 0, 256, 256);
    ctx.drawImage(patch, 0, 0, 256, 256);
    // Subtle soft skin tone harmonization so diverse squads keep natural skin tones
    ctx.globalCompositeOperation = 'color';
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = skinTone;
    ctx.fillRect(0, 0, 256, 256);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    // Soft circular edge vignette so decal blends seamlessly onto the 3D cranium
    const mask = ctx.createRadialGradient(128, 128, 66, 128, 128, 128);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(1, skinTone);
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 256, 256);
    tex.needsUpdate = true;
  });
  return tex;
}

/** Generates high-resolution realistic mowed stadium grass with painted FIFA lines & roughness map */
export function createPitchTextures(
  spec: PitchSpec,
  maxAnisotropy: number,
  weather: WeatherMode,
): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
} {
  const totalW = spec.length + spec.runoffX * 2;
  const totalH = spec.width + spec.runoffZ * 2;
  const cw = 2048;
  const ch = Math.round(cw * (totalH / totalW));

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = cw;
  colorCanvas.height = ch;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = cw;
  roughCanvas.height = ch;
  const rctx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 1024;
  bumpCanvas.height = Math.round(1024 * (totalH / totalW));
  const bctx = bumpCanvas.getContext('2d')!;

  const mToPxX = (x: number) => ((x + totalW / 2) / totalW) * cw;
  const mToPxZ = (z: number) => ((z + totalH / 2) / totalH) * ch;
  const scaleX = cw / totalW;
  const scaleZ = ch / totalH;

  // Outer runoff surround turf (deep manicured perimeter surround)
  ctx.fillStyle =
    weather === 'NIGHT' || weather === 'RAIN'
      ? '#113821'
      : weather === 'SNOW'
      ? '#647d77'
      : '#16522b';
  ctx.fillRect(0, 0, cw, ch);

  rctx.fillStyle = weather === 'RAIN' ? '#585858' : '#d6d6d6';
  rctx.fillRect(0, 0, cw, ch);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, bumpCanvas.width, bumpCanvas.height);

  // Subtle artificial track apron along very outer edge
  const trackInset = Math.round(scaleX * 1.4);
  ctx.strokeStyle = weather === 'SNOW' ? '#cbd5e1' : weather === 'NIGHT' || weather === 'RAIN' ? '#101d2b' : '#172536';
  ctx.lineWidth = trackInset * 2;
  ctx.strokeRect(trackInset, trackInset, cw - trackInset * 2, ch - trackInset * 2);

  // Playing area alternating mowed stripes (deep, grounded stadium emerald tones — never pale mint)
  const pLeft = mToPxX(-spec.halfL);
  const pTop = mToPxZ(-spec.halfW);
  const pWidth = spec.length * scaleX;
  const pHeight = spec.width * scaleZ;

  const stripes = spec.mode === '11v11' ? 18 : 12;
  const stripeW = pWidth / stripes;
  const darkGrass =
    weather === 'RAIN'
      ? '#144c29'
      : weather === 'SNOW'
      ? '#497364'
      : weather === 'NIGHT'
      ? '#16592e'
      : weather === 'SUNSET'
      ? '#1c6533'
      : '#176732';
  const lightGrass =
    weather === 'RAIN'
      ? '#1d6638'
      : weather === 'SNOW'
      ? '#608c7c'
      : weather === 'NIGHT'
      ? '#21753f'
      : weather === 'SUNSET'
      ? '#267d41'
      : '#218242';

  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? darkGrass : lightGrass;
    ctx.fillRect(pLeft + i * stripeW, pTop, stripeW + 1, pHeight);

    // Subtle sheen gradient along stripe edge for realistic mowed grass nap direction
    const sGrad = ctx.createLinearGradient(pLeft + i * stripeW, pTop, pLeft + (i + 1) * stripeW, pTop);
    sGrad.addColorStop(0, 'rgba(0,0,0,0.08)');
    sGrad.addColorStop(0.5, i % 2 === 0 ? 'rgba(0,0,0,0)' : 'rgba(190,245,170,0.055)');
    sGrad.addColorStop(1, 'rgba(0,0,0,0.08)');
    ctx.fillStyle = sGrad;
    ctx.fillRect(pLeft + i * stripeW, pTop, stripeW + 1, pHeight);

    // Mowing nap alters micro-roughness slightly between dark/light passes
    rctx.fillStyle =
      weather === 'RAIN'
        ? i % 2 === 0
          ? '#525252'
          : '#343434'
        : i % 2 === 0
        ? '#dedede'
        : '#b4b4b4';
    rctx.fillRect(pLeft + i * stripeW, pTop, stripeW + 1, pHeight);
  }

  // Light snow dusting patches on turf in SNOW mode
  if (weather === 'SNOW') {
    for (let i = 0; i < 650; i++) {
      const sx = pLeft + Math.random() * pWidth;
      const sy = pTop + Math.random() * pHeight;
      ctx.fillStyle = `rgba(241, 245, 249, ${0.08 + Math.random() * 0.22})`;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 6 + Math.random() * 26, 4 + Math.random() * 14, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle cross-mow checkerboard tint for authentic championship broadcast turf
  const rows = 10;
  const rowH = pHeight / rows;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = r % 2 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.048)';
    ctx.fillRect(pLeft, pTop + r * rowH, pWidth, rowH);
  }

  // High-definition micro-blade weave & rich organic grass grain (builds crisp normal & bump detail)
  for (let i = 0; i < 64000; i++) {
    const nx = Math.random() * cw;
    const ny = Math.random() * ch;
    const bright = Math.random() > 0.45;
    const warmTip = Math.random() > 0.84;
    ctx.fillStyle = warmTip
      ? 'rgba(182, 232, 118, 0.065)'
      : bright
      ? 'rgba(116, 204, 98, 0.058)'
      : 'rgba(5, 24, 10, 0.095)';
    ctx.fillRect(nx, ny, 1.0 + Math.random() * 1.4, 2.0 + Math.random() * 3.0);

    if (i < 44000) {
      const bx = (nx / cw) * bumpCanvas.width;
      const by = (ny / ch) * bumpCanvas.height;
      bctx.fillStyle = bright ? 'rgba(232,232,232,0.28)' : 'rgba(28,28,28,0.28)';
      bctx.fillRect(bx, by, 1.4, 2.2);
    }
  }

  // Realistic mowed turf scuff/wear marks inside goalmouths, spots & center circle
  const drawWear = (cxm: number, czm: number, rxm: number, rzm: number, alpha: number) => {
    const gx = mToPxX(cxm);
    const gz = mToPxZ(czm);
    const grad = ctx.createRadialGradient(gx, gz, rxm * scaleX * 0.08, gx, gz, rxm * scaleX);
    grad.addColorStop(0, `rgba(92, 76, 46, ${alpha})`);
    grad.addColorStop(0.55, `rgba(74, 70, 40, ${alpha * 0.46})`);
    grad.addColorStop(1, 'rgba(92, 76, 46, 0)');
    ctx.save();
    ctx.translate(gx, gz);
    ctx.scale(1, rzm / rxm);
    ctx.beginPath();
    ctx.arc(0, 0, rxm * scaleX, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  };
  drawWear(-spec.halfL + 2.2, 0, 4.8, 6.0, 0.25);
  drawWear(spec.halfL - 2.2, 0, 4.8, 6.0, 0.25);
  drawWear(-spec.halfL + spec.penaltySpot, 0, 1.9, 1.9, 0.14);
  drawWear(spec.halfL - spec.penaltySpot, 0, 1.9, 1.9, 0.14);
  drawWear(0, 0, 3.6, 3.6, 0.09);

  // Subtle ambient vignette around outer touchline apron
  const edgeGrad = ctx.createRadialGradient(cw / 2, ch / 2, cw * 0.34, cw / 2, ch / 2, cw * 0.62);
  edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
  edgeGrad.addColorStop(1, 'rgba(5,12,9,0.38)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, cw, ch);

  // Crisp chalk-white FIFA pitch markings
  const lineWidth = Math.max(4, Math.round(scaleX * 0.15));
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.96)';
  ctx.fillStyle = 'rgba(248, 250, 252, 0.96)';
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';

  // Touchlines & goal lines
  ctx.strokeRect(pLeft, pTop, pWidth, pHeight);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(mToPxX(0), mToPxZ(-spec.halfW));
  ctx.lineTo(mToPxX(0), mToPxZ(spec.halfW));
  ctx.stroke();

  // Center circle & spot
  ctx.beginPath();
  ctx.arc(mToPxX(0), mToPxZ(0), spec.centerRadius * scaleX, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(mToPxX(0), mToPxZ(0), lineWidth * 1.15, 0, Math.PI * 2);
  ctx.fill();

  // Penalty areas, 6-yard boxes, penalty spots, and D-arcs
  for (const side of [-1, 1]) {
    const goalLineX = side * spec.halfL;
    const penInnerX = side * (spec.halfL - spec.penAreaLength);
    const penLeft = Math.min(goalLineX, penInnerX);
    ctx.strokeRect(
      mToPxX(penLeft),
      mToPxZ(-spec.penAreaWidth / 2),
      spec.penAreaLength * scaleX,
      spec.penAreaWidth * scaleZ,
    );

    const gaInnerX = side * (spec.halfL - spec.goalAreaLength);
    const gaLeft = Math.min(goalLineX, gaInnerX);
    ctx.strokeRect(
      mToPxX(gaLeft),
      mToPxZ(-spec.goalAreaWidth / 2),
      spec.goalAreaLength * scaleX,
      spec.goalAreaWidth * scaleZ,
    );

    // Penalty spot
    const spotX = side * (spec.halfL - spec.penaltySpot);
    ctx.beginPath();
    ctx.arc(mToPxX(spotX), mToPxZ(0), lineWidth * 0.95, 0, Math.PI * 2);
    ctx.fill();

    // Penalty D-arc
    const arcRadius = spec.centerRadius * 0.92;
    const dx = spec.penAreaLength - spec.penaltySpot;
    if (dx < arcRadius) {
      const angle = Math.acos(dx / arcRadius);
      ctx.beginPath();
      if (side === -1) {
        ctx.arc(mToPxX(spotX), mToPxZ(0), arcRadius * scaleX, -angle, angle);
      } else {
        ctx.arc(mToPxX(spotX), mToPxZ(0), arcRadius * scaleX, Math.PI - angle, Math.PI + angle);
      }
      ctx.stroke();
    }
  }

  // Corner arcs
  const cr = spec.cornerRadius * scaleX;
  const corners: Array<[number, number, number, number]> = [
    [-spec.halfL, -spec.halfW, 0, Math.PI / 2],
    [spec.halfL, -spec.halfW, Math.PI / 2, Math.PI],
    [spec.halfL, spec.halfW, Math.PI, Math.PI * 1.5],
    [-spec.halfL, spec.halfW, Math.PI * 1.5, Math.PI * 2],
  ];
  for (const [cx, cz, a0, a1] of corners) {
    ctx.beginPath();
    ctx.arc(mToPxX(cx), mToPxZ(cz), cr, a0, a1);
    ctx.stroke();
  }

  // Build tangent-space normal map from micro-turf bump map using finite differences
  const bw = bumpCanvas.width;
  const bh = bumpCanvas.height;
  const bumpData = bctx.getImageData(0, 0, bw, bh).data;
  const normalBytes = new Uint8Array(bw * bh * 4);
  const strength = 2.2;
  for (let y = 0; y < bh; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(bh - 1, y + 1);
    for (let x = 0; x < bw; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(bw - 1, x + 1);
      const hL = bumpData[(y * bw + xm) * 4] / 255;
      const hR = bumpData[(y * bw + xp) * 4] / 255;
      const hU = bumpData[(ym * bw + x) * 4] / 255;
      const hD = bumpData[(yp * bw + x) * 4] / 255;
      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const dz = 1.0;
      const invL = 1 / Math.hypot(dx, dy, dz);
      const idx = (y * bw + x) * 4;
      normalBytes[idx] = Math.round((dx * invL * 0.5 + 0.5) * 255);
      normalBytes[idx + 1] = Math.round((dy * invL * 0.5 + 0.5) * 255);
      normalBytes[idx + 2] = Math.round((dz * invL * 0.5 + 0.5) * 255);
      normalBytes[idx + 3] = 255;
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  const normalMap = new THREE.DataTexture(normalBytes, bw, bh, THREE.RGBAFormat);
  normalMap.needsUpdate = true;
  normalMap.wrapS = THREE.ClampToEdgeWrapping;
  normalMap.wrapT = THREE.ClampToEdgeWrapping;
  normalMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap, bumpMap, normalMap };
}

/** Realistic stitched modern match football texture (high contrast so spin is crystal clear!) */
export function createBallTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size / 2;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size / 2;
  const bctx = b.getContext('2d')!;

  const r = document.createElement('canvas');
  r.width = size;
  r.height = size / 2;
  const rctx = r.getContext('2d')!;

  // Crisp bright white synthetic leather base (excellent readability on dark grass)
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, c.width, c.height);
  bctx.fillStyle = '#b0b0b0';
  bctx.fillRect(0, 0, b.width, b.height);
  rctx.fillStyle = '#5e5e5e';
  rctx.fillRect(0, 0, r.width, r.height);

  // Subtle micro-grain leather dimples
  for (let i = 0; i < 6500; i++) {
    const px = Math.random() * c.width;
    const py = Math.random() * c.height;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(px, py, 2, 2);
    bctx.fillStyle = Math.random() > 0.5 ? '#c6c6c6' : '#9c9c9c';
    bctx.fillRect(px, py, 2, 2);
  }

  // Classic-modern dynamic dark panels & emerald/gold accents for crisp spin readability
  const drawPolygon = (
    targetCtx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    sides: number,
    rot: number,
    fill: string,
    stroke?: string,
    lw = 3,
  ) => {
    targetCtx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rot + (i * Math.PI * 2) / sides;
      const x = cx + Math.cos(a) * radius;
      const y = cy + Math.sin(a) * radius;
      if (i === 0) targetCtx.moveTo(x, y);
      else targetCtx.lineTo(x, y);
    }
    targetCtx.closePath();
    targetCtx.fillStyle = fill;
    targetCtx.fill();
    if (stroke) {
      targetCtx.strokeStyle = stroke;
      targetCtx.lineWidth = lw;
      targetCtx.stroke();
    }
  };

  // Two rows of pentagon-like match panels + equatorial seam ribbons
  const cols = 5;
  for (let i = 0; i < cols; i++) {
    const u1 = ((i + 0.25) / cols) * c.width;
    const v1 = c.height * 0.30;
    const u2 = ((i + 0.75) / cols) * c.width;
    const v2 = c.height * 0.70;

    drawPolygon(ctx, u1, v1, 64, 5, -Math.PI / 2, '#111827', '#0ea5e9', 6);
    drawPolygon(ctx, u2, v2, 64, 5, Math.PI / 2, '#111827', '#10b981', 6);
    drawPolygon(ctx, u1, v1, 38, 5, -Math.PI / 2, '#1e293b');
    drawPolygon(ctx, u2, v2, 38, 5, Math.PI / 2, '#1e293b');

    drawPolygon(bctx, u1, v1, 64, 5, -Math.PI / 2, '#9a9a9a', '#262626', 8);
    drawPolygon(bctx, u2, v2, 64, 5, Math.PI / 2, '#9a9a9a', '#262626', 8);

    drawPolygon(rctx, u1, v1, 64, 5, -Math.PI / 2, '#404040', '#d0d0d0', 7);
    drawPolygon(rctx, u2, v2, 64, 5, Math.PI / 2, '#404040', '#d0d0d0', 7);

    // Connecting dynamic arc seams
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(u1, v1 + 58);
    ctx.lineTo(u2, v2 - 58);
    ctx.stroke();

    bctx.strokeStyle = '#303030';
    bctx.lineWidth = 6;
    bctx.beginPath();
    bctx.moveTo(u1, v1 + 58);
    bctx.lineTo(u2, v2 - 58);
    bctx.stroke();
  }

  // Polar caps
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, c.width, 32);
  ctx.fillRect(0, c.height - 32, c.width, 32);

  // Subtle gold championship stripe
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 32, c.width, 8);
  ctx.fillRect(0, c.height - 40, c.width, 8);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap };
}

/** Realistic woven fabric jersey texture with crest, stripes, collar trim, back name & crisp number */
export function createJerseyTexture(
  kit: TeamKit,
  player: PlayerProfile,
  isGK: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const base = isGK ? kit.gkPrimary : kit.primary;
  const secondary = isGK ? kit.gkSecondary : kit.secondary;

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  // Athletic fabric subtle tonal vertical weave & diagonal jacquard
  for (let x = 0; x < 512; x += 48) {
    ctx.fillStyle = x % 96 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, 0, 24, 512);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 512; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Side accent panels & hem trim
  ctx.fillStyle = secondary;
  ctx.fillRect(0, 0, 512, 26); // collar band
  ctx.fillRect(0, 488, 512, 24); // lower hem trim
  ctx.fillRect(250, 26, 12, 462); // subtle side seam line
  ctx.globalAlpha = 0.25;
  ctx.fillRect(0, 120, 512, 8);
  ctx.globalAlpha = 1;

  // Front sits around u = 0.5 (or mapped on cylinder): we paint FRONT at x=128 and BACK at x=384
  // FRONT: subtle chest emblem & sponsor bar
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.arc(165, 165, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.arc(165, 165, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = secondary;
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(kit.shortName, 165, 165);

  // Small front jersey number
  ctx.fillStyle = secondary;
  ctx.font = 'bold 52px "Barlow Condensed", sans-serif';
  ctx.fillText(String(player.number), 128, 285);

  // Clean subtle chest wordmark
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '700 22px "Oswald", sans-serif';
  ctx.fillText(isGK ? 'KEEPER' : kit.shortName + ' FC', 128, 232);

  // BACK: crisp shirt name + large bold squad number
  ctx.fillStyle = secondary;
  ctx.font = '700 32px "Oswald", sans-serif';
  ctx.fillText(player.shirtName.slice(0, 9), 384, 152);

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 6;
  ctx.font = '800 170px "Barlow Condensed", sans-serif';
  ctx.strokeText(String(player.number), 384, 310);
  ctx.fillText(String(player.number), 384, 310);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Realistic human face & skin texture for head mesh */
export function createFaceTexture(skinTone: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = skinTone;
  ctx.fillRect(0, 0, c.width, c.height);

  // Soft cheek/jaw ambient shading
  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, 'rgba(0,0,0,0.08)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.04)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  // Face features centered at u=0.5 (x=128)
  ctx.fillStyle = 'rgba(22, 16, 12, 0.85)';
  // Brows
  ctx.fillRect(102, 46, 18, 4);
  ctx.fillRect(136, 46, 18, 4);
  // Eyes
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(105, 54, 12, 6);
  ctx.fillRect(139, 54, 12, 6);
  ctx.fillStyle = '#181412';
  ctx.fillRect(109, 55, 5, 5);
  ctx.fillRect(143, 55, 5, 5);
  // Nose bridge subtle shadow
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(125, 56, 6, 20);
  // Mouth
  ctx.fillStyle = 'rgba(92, 42, 38, 0.55)';
  ctx.fillRect(117, 88, 22, 4);
  // Subtle stubble shadow on jaw
  ctx.fillStyle = 'rgba(20, 16, 14, 0.09)';
  ctx.beginPath();
  ctx.arc(128, 96, 30, 0, Math.PI);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Realistic stadium woven net texture */
export function createNetTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.86)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size, 0);
  ctx.moveTo(0, 0);
  ctx.lineTo(0, size);
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  return tex;
}

/** Vivid high-resolution broadcast LED stadium perimeter advertising boards */
export function createAdBoardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  const panels = [
    { bg1: '#042f6d', bg2: '#0284c7', accent: '#38bdf8', text: 'PRO PITCH 2026', sub: 'WORLD CHAMPIONSHIP', tag: 'LIVE' },
    { bg1: '#881337', bg2: '#e11d48', accent: '#fde047', text: 'APEX SPORTS', sub: 'MATCHDAY ENERGY', tag: 'PRO' },
    { bg1: '#064e3b', bg2: '#059669', accent: '#bef264', text: 'FOOTBALL ARENA', sub: 'PLAY WITH PASSION', tag: 'UEFA' },
    { bg1: '#312e81', bg2: '#7c3aed', accent: '#f472b6', text: 'STADIUM ULTRA', sub: 'NEXT-GEN BROADCAST', tag: '4K' },
    { bg1: '#0f172a', bg2: '#1d4ed8', accent: '#22d3ee', text: 'FAIR PLAY', sub: 'RESPECT THE GAME', tag: 'FIFA' },
    { bg1: '#78350f', bg2: '#ea580c', accent: '#fef08a', text: 'GOLD CUP', sub: 'LEGENDS SERIES', tag: 'VIP' },
  ];

  const pw = c.width / panels.length;
  panels.forEach((p, idx) => {
    const x = idx * pw;
    const grad = ctx.createLinearGradient(x, 0, x + pw, c.height);
    grad.addColorStop(0, p.bg1);
    grad.addColorStop(0.55, p.bg2);
    grad.addColorStop(1, p.bg1);
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, pw, c.height);

    // Sleek angled broadcast graphic slashes
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(x + pw * 0.68, 0);
    ctx.lineTo(x + pw * 0.86, 0);
    ctx.lineTo(x + pw * 0.72, c.height);
    ctx.lineTo(x + pw * 0.54, c.height);
    ctx.closePath();
    ctx.fill();

    // Accent diagonal edge stripe
    ctx.fillStyle = p.accent;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.moveTo(x + pw * 0.86, 0);
    ctx.lineTo(x + pw * 0.92, 0);
    ctx.lineTo(x + pw * 0.78, c.height);
    ctx.lineTo(x + pw * 0.72, c.height);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Glowing top & bottom LED borders
    ctx.fillStyle = p.accent;
    ctx.fillRect(x, 0, pw, 9);
    ctx.fillRect(x, c.height - 9, pw, 9);

    // Clean vertical divider between sponsors
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(x, 0, 4, c.height);

    // Crisp left emblem pill with subtle rounded look
    ctx.fillStyle = p.accent;
    ctx.fillRect(x + 18, 30, 66, 68);
    ctx.fillStyle = '#050b18';
    ctx.font = '900 20px "Oswald", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.tag, x + 51, 64);

    // Sponsor headline + subline with subtle dark shadow for broadcast clarity
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.font = '900 34px "Oswald", sans-serif';
    ctx.fillText(p.text, x + 98, 55);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(p.text, x + 96, 52);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 14px "Oswald", sans-serif';
    ctx.fillText(p.sub, x + 97, 88);
  });

  // Subtle LED horizontal scanlines for true pitchside display realism
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  for (let y = 0; y < c.height; y += 6) {
    ctx.fillRect(0, y, c.width, 1);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

/** Soft radial contact shadow decal beneath players and ball */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.24)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

/** Realistic atmospheric sky dome gradient per weather/time preset */
export function createSkyTexture(weather: WeatherMode): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, c.height);

  if (weather === 'DAY') {
    grad.addColorStop(0.0, '#1e4f8a');
    grad.addColorStop(0.38, '#5596d6');
    grad.addColorStop(0.54, '#a6ccf0');
    grad.addColorStop(0.62, '#d5e6f2');
    grad.addColorStop(1.0, '#1e3522');
  } else if (weather === 'SUNSET') {
    grad.addColorStop(0.0, '#1a2440');
    grad.addColorStop(0.32, '#4f3a61');
    grad.addColorStop(0.49, '#c7684a');
    grad.addColorStop(0.57, '#f2a462');
    grad.addColorStop(0.64, '#3a2b2c');
    grad.addColorStop(1.0, '#141c18');
  } else if (weather === 'RAIN') {
    grad.addColorStop(0.0, '#0f172a');
    grad.addColorStop(0.34, '#1e293b');
    grad.addColorStop(0.52, '#334155');
    grad.addColorStop(0.62, '#1f2937');
    grad.addColorStop(1.0, '#0a1216');
  } else if (weather === 'SNOW') {
    grad.addColorStop(0.0, '#64748b');
    grad.addColorStop(0.38, '#94a3b8');
    grad.addColorStop(0.56, '#cbd5e1');
    grad.addColorStop(0.64, '#e2e8f0');
    grad.addColorStop(1.0, '#475569');
  } else {
    grad.addColorStop(0.0, '#040812');
    grad.addColorStop(0.38, '#0b1629');
    grad.addColorStop(0.54, '#152842');
    grad.addColorStop(0.64, '#0c1824');
    grad.addColorStop(1.0, '#071014');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle volumetric storm clouds for RAIN / overcast clouds for SNOW & DAY
  if (weather === 'RAIN' || weather === 'SNOW' || weather === 'DAY') {
    for (let i = 0; i < 28; i++) {
      const cx = Math.random() * c.width;
      const cy = Math.random() * c.height * 0.48;
      ctx.fillStyle =
        weather === 'RAIN'
          ? 'rgba(15, 23, 42, 0.32)'
          : weather === 'SNOW'
          ? 'rgba(241, 245, 249, 0.25)'
          : 'rgba(255, 255, 255, 0.20)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 42 + Math.random() * 68, 12 + Math.random() * 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle stars in NIGHT mode
  if (weather === 'NIGHT') {
    for (let i = 0; i < 180; i++) {
      const sx = Math.random() * c.width;
      const sy = Math.random() * c.height * 0.44;
      const alpha = 0.2 + Math.random() * 0.5;
      ctx.fillStyle = `rgba(226, 238, 255, ${alpha})`;
      ctx.fillRect(sx, sy, 1.4, 1.4);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Floating player overhead shot/pass power bar texture generator */
export function createPowerBarTexture(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 36;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, texture };
}

export function drawPowerBar(
  ctx: CanvasRenderingContext2D,
  texture: THREE.CanvasTexture,
  ratio: number,
  colorMode: 'SHOT' | 'PASS' | 'THROUGH' | 'CROSS' | 'THROW',
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Outer frame
  ctx.fillStyle = 'rgba(9, 13, 17, 0.85)';
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(6, 6, w - 12, h - 12, 8);
  ctx.fill();
  ctx.stroke();

  const innerW = (w - 20) * Math.max(0.02, Math.min(1, ratio));
  const grad = ctx.createLinearGradient(10, 0, w - 10, 0);
  if (colorMode === 'SHOT') {
    grad.addColorStop(0, '#22c55e');
    grad.addColorStop(0.62, '#facc15');
    grad.addColorStop(0.86, '#f97316');
    grad.addColorStop(1, '#ef4444');
  } else if (colorMode === 'THROUGH') {
    grad.addColorStop(0, '#0ea5e9');
    grad.addColorStop(1, '#38bdf8');
  } else if (colorMode === 'THROW') {
    grad.addColorStop(0, '#10b981');
    grad.addColorStop(1, '#facc15');
  } else {
    grad.addColorStop(0, '#22c55e');
    grad.addColorStop(1, '#4ade80');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(10, 10, innerW, h - 20, 5);
  ctx.fill();

  // Green-timed sweet spot markers on Shot bar (66% - 81%)
  if (colorMode === 'SHOT') {
    const sweetX1 = 10 + (w - 20) * 0.66;
    const sweetX2 = 10 + (w - 20) * 0.81;
    ctx.strokeStyle = ratio >= 0.66 && ratio <= 0.81 ? '#4ade80' : 'rgba(74, 222, 128, 0.72)';
    ctx.lineWidth = ratio >= 0.66 && ratio <= 0.81 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(sweetX1, 7);
    ctx.lineTo(sweetX1, h - 7);
    ctx.moveTo(sweetX2, 7);
    ctx.lineTo(sweetX2, h - 7);
    ctx.stroke();
  }

  texture.needsUpdate = true;
}

/** Crisp overhead broadcast name label sprite texture with high-DPI pill badge */
export function createNameTagTexture(label: string, accentColor: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 76;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  const clean = label.trim().slice(0, 14);
  ctx.font = '800 30px "Cairo", "Oswald", sans-serif';
  const measured = Math.min(350, Math.max(118, ctx.measureText(clean).width + 44));
  const rx = (c.width - measured) / 2;

  ctx.fillStyle = 'rgba(5, 11, 24, 0.84)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(rx, 8, measured, 48, 14);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(clean, c.width / 2, 33);

  // Subtle colored team baseline accent bar
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.roundRect(c.width / 2 - 34, 60, 68, 6, 3);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
