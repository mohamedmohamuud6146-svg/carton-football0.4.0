import * as THREE from 'three';
import type { PitchSpec } from '../types/game';

export interface TifoEntranceRig {
  group: THREE.Group;
  tifoMeshes: THREE.Mesh[];
  beams: THREE.Mesh[];
  flareParticles: THREE.InstancedMesh;
  flareData: Array<{
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
    scale: number;
    originIdx: number;
    colorHex: string | number;
  }>;
  origins: THREE.Vector3[];
  activeTimer: number;
  duration: number;
  themeColorA: string | number;
  themeColorB: string | number;
  intensity: number;
}

function createTifoBannerTexture(
  clubTitle: string,
  primaryHex: string,
  accentHex: string,
  subtitle: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich striped ultra tifo backdrop
    const grad = ctx.createLinearGradient(0, 0, 1024, 512);
    grad.addColorStop(0, primaryHex);
    grad.addColorStop(0.5, '#071128');
    grad.addColorStop(1, primaryHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Diagonal ultra stripes
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = accentHex;
    for (let x = -256; x < 1280; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 52, 0);
      ctx.lineTo(x - 120, 512);
      ctx.lineTo(x - 172, 512);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Glowing crest emblem circle
    ctx.save();
    ctx.translate(512, 232);
    const rg = ctx.createRadialGradient(0, 0, 20, 0, 0, 180);
    rg.addColorStop(0, 'rgba(255,255,255,0.4)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, 180, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 10;
    ctx.strokeStyle = accentHex;
    ctx.beginPath();
    ctx.arc(0, 0, 118, 0, Math.PI * 2);
    ctx.stroke();

    // Decorative stars arc
    ctx.fillStyle = '#fde047';
    for (let i = -2; i <= 2; i++) {
      const a = -Math.PI / 2 + i * 0.26;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 144, Math.sin(a) * 144, 11, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Gold border framing
    ctx.lineWidth = 18;
    ctx.strokeStyle = accentHex;
    ctx.strokeRect(18, 18, 988, 476);

    // Main title text
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 84px system-ui, -apple-system, sans-serif';
    ctx.fillText(clubTitle.slice(0, 16).toUpperCase(), 512, 234);

    ctx.shadowBlur = 10;
    ctx.fillStyle = '#fde047';
    ctx.font = '800 38px system-ui, -apple-system, sans-serif';
    ctx.fillText(subtitle, 512, 392);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildTifoEntranceRig(
  spec: PitchSpec,
  homeColor: string | number,
  awayColor: string | number,
  homeTitle = 'CHAMPIONS',
  awayTitle = 'LEGENDS',
): TifoEntranceRig {
  const group = new THREE.Group();
  const homeHex = `#${new THREE.Color(homeColor).getHexString()}`;
  const awayHex = `#${new THREE.Color(awayColor).getHexString()}`;

  // Two monumental Ultra Tifo banners overlooking the pitch stands
  const homeTex = createTifoBannerTexture(homeTitle, homeHex, '#facc15', '★ ULTRA TIFO · ENTER THE GLORY ★');
  const awayTex = createTifoBannerTexture(awayTitle, awayHex, '#38bdf8', '★ MATCHDAY ATMOSPHERE ★');

  const bannerGeo = new THREE.PlaneGeometry(spec.halfL * 0.72, 9.2, 16, 4);
  const makeBanner = (tex: THREE.CanvasTexture, x: number, z: number, ry: number) => {
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(bannerGeo.clone(), mat);
    m.position.set(x, 8.6, z);
    m.rotation.y = ry;
    m.visible = false;
    group.add(m);
    return m;
  };

  // Far touchline main stand + home goal behind stand
  const tifoMain = makeBanner(homeTex, -spec.halfL * 0.28, -spec.halfW - 6.8, 0);
  const tifoFar = makeBanner(awayTex, spec.halfL * 0.34, -spec.halfW - 6.8, 0);
  const tifoBehindHome = makeBanner(homeTex, -spec.halfL - 6.2, 0, Math.PI / 2);
  tifoBehindHome.scale.set(0.68, 0.92, 1);
  const tifoBehindAway = makeBanner(awayTex, spec.halfL + 6.2, 0, -Math.PI / 2);
  tifoBehindAway.scale.set(0.68, 0.92, 1);

  const tifoMeshes = [tifoMain, tifoFar, tifoBehindHome, tifoBehindAway];

  // Sweeping stadium light beams for entrances & goal celebrations
  const beams: THREE.Mesh[] = [];
  const beamGeo = new THREE.ConeGeometry(4.2, 34, 16, 1, true);
  beamGeo.translate(0, -17, 0);
  const beamConfigs = [
    { x: -spec.halfL * 0.65, z: -spec.halfW - 4, color: homeColor },
    { x: spec.halfL * 0.65, z: -spec.halfW - 4, color: awayColor },
    { x: 0, z: -spec.halfW - 5, color: 0xfacc15 },
    { x: -spec.halfL - 3, z: -6, color: homeColor },
  ];
  for (const cfg of beamConfigs) {
    const mat = new THREE.MeshBasicMaterial({
      color: cfg.color,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const bm = new THREE.Mesh(beamGeo, mat);
    bm.position.set(cfg.x, 22, cfg.z);
    bm.visible = false;
    group.add(bm);
    beams.push(bm);
  }

  // Ultra flare smoke & ember particles (InstancedMesh for crisp 60fps mobile perf!)
  const maxParticles = 140;
  const smokeGeo = new THREE.SphereGeometry(0.62, 6, 6);
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const flareParticles = new THREE.InstancedMesh(smokeGeo, smokeMat, maxParticles);
  flareParticles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  flareParticles.frustumCulled = false;
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  const tmpColor = new THREE.Color(homeColor);
  for (let i = 0; i < maxParticles; i++) {
    flareParticles.setMatrixAt(i, zeroMat);
    flareParticles.setColorAt(i, tmpColor);
  }
  flareParticles.instanceMatrix.needsUpdate = true;
  if (flareParticles.instanceColor) flareParticles.instanceColor.needsUpdate = true;
  group.add(flareParticles);

  // Stations along sidelines & behind goals
  const origins = [
    new THREE.Vector3(-spec.halfL * 0.6, 0.9, -spec.halfW - 3.6),
    new THREE.Vector3(-spec.halfL * 0.2, 0.9, -spec.halfW - 3.6),
    new THREE.Vector3(spec.halfL * 0.2, 0.9, -spec.halfW - 3.6),
    new THREE.Vector3(spec.halfL * 0.6, 0.9, -spec.halfW - 3.6),
    new THREE.Vector3(-spec.halfL - 3.2, 0.9, -5.5),
    new THREE.Vector3(-spec.halfL - 3.2, 0.9, 5.5),
    new THREE.Vector3(spec.halfL + 3.2, 0.9, -5.5),
    new THREE.Vector3(spec.halfL + 3.2, 0.9, 5.5),
  ];

  const flareData = Array.from({ length: maxParticles }, (_, i) => ({
    x: 0,
    y: -10,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 1.8 + (i % 5) * 0.35,
    scale: 0.01,
    originIdx: i % origins.length,
    colorHex: i % 3 === 0 ? 0xfacc15 : i % 2 === 0 ? homeColor : awayColor,
  }));

  return {
    group,
    tifoMeshes,
    beams,
    flareParticles,
    flareData,
    origins,
    activeTimer: 0,
    duration: 5.5,
    themeColorA: homeColor,
    themeColorB: awayColor,
    intensity: 1,
  };
}

export function triggerTifoEntrance(
  rig: TifoEntranceRig | null,
  duration = 5.5,
  primaryHex?: string | number,
  secondaryHex?: string | number,
): void {
  if (!rig) return;
  rig.duration = Math.max(1.5, duration);
  rig.activeTimer = rig.duration;
  rig.intensity = 1;
  if (primaryHex !== undefined) rig.themeColorA = primaryHex;
  if (secondaryHex !== undefined) rig.themeColorB = secondaryHex;
  const col = new THREE.Color();
  rig.flareData.forEach((p, i) => {
    const o = rig.origins[p.originIdx];
    p.x = o.x + (Math.random() - 0.5) * 1.4;
    p.y = o.y + Math.random() * 0.8;
    p.z = o.z + (Math.random() - 0.5) * 1.2;
    p.vx = (Math.random() - 0.5) * 1.6;
    p.vy = 2.8 + Math.random() * 3.8;
    p.vz = (Math.random() - 0.5) * 1.4;
    p.maxLife = 1.6 + Math.random() * 1.4;
    p.life = Math.random() * p.maxLife;
    p.colorHex = i % 4 === 0 ? 0xfacc15 : i % 2 === 0 ? rig.themeColorA : rig.themeColorB;
    col.set(p.colorHex);
    rig.flareParticles.setColorAt(i, col);
  });
  if (rig.flareParticles.instanceColor) rig.flareParticles.instanceColor.needsUpdate = true;
}

const _tmpDummy = new THREE.Object3D();

export function updateTifoEntrance(rig: TifoEntranceRig | null, dt: number, nowSec: number): void {
  if (!rig) return;
  const active = rig.activeTimer > 0;
  if (active) {
    rig.activeTimer = Math.max(0, rig.activeTimer - dt);
  }

  const fadeIn = active ? Math.min(1, (rig.duration - rig.activeTimer) / 0.7) : 0;
  const fadeOut = active ? Math.min(1, rig.activeTimer / 1.1) : 0;
  const env = active ? Math.min(fadeIn, fadeOut) : 0;

  // Animate giant Tifo banners gently lifting & waving
  rig.tifoMeshes.forEach((m, idx) => {
    m.visible = env > 0.01;
    const mat = m.material as THREE.MeshBasicMaterial;
    mat.opacity = env * 0.88;
    if (m.visible) {
      m.position.y = 6.2 + env * 2.8 + Math.sin(nowSec * 2.4 + idx) * 0.25;
      m.rotation.z = Math.sin(nowSec * 1.7 + idx * 1.3) * 0.025;
    }
  });

  // Sweeping spotlight beams
  rig.beams.forEach((bm, idx) => {
    bm.visible = env > 0.02;
    const mat = bm.material as THREE.MeshBasicMaterial;
    mat.opacity = env * 0.22;
    if (bm.visible) {
      bm.rotation.z = Math.sin(nowSec * (1.2 + idx * 0.28) + idx * 1.5) * 0.45;
      bm.rotation.x = 0.42 + Math.cos(nowSec * 0.9 + idx) * 0.16;
    }
  });

  // Rising colored smoke flare plumes
  const col = new THREE.Color();
  let anyMoved = false;
  for (let i = 0; i < rig.flareData.length; i++) {
    const p = rig.flareData[i];
    if (active || p.life > 0.02) {
      anyMoved = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        if (active) {
          const o = rig.origins[p.originIdx];
          p.x = o.x + (Math.random() - 0.5) * 1.2;
          p.y = o.y;
          p.z = o.z + (Math.random() - 0.5) * 1.2;
          p.vx = (Math.random() - 0.5) * 1.8;
          p.vy = 2.6 + Math.random() * 3.8;
          p.vz = (Math.random() - 0.5) * 1.4;
          p.life = 0;
        } else {
          p.scale = 0;
        }
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vx *= 0.985;
        p.vz *= 0.985;
        const t = p.life / p.maxLife;
        p.scale = Math.sin(t * Math.PI) * (1.1 + t * 2.1) * Math.max(0.15, env);
      }
      _tmpDummy.position.set(p.x, p.y, p.z);
      _tmpDummy.scale.setScalar(Math.max(0.001, p.scale));
      _tmpDummy.updateMatrix();
      rig.flareParticles.setMatrixAt(i, _tmpDummy.matrix);
      if (p.scale > 0.01) {
        col.set(p.colorHex);
        rig.flareParticles.setColorAt(i, col);
      }
    }
  }
  if (anyMoved) {
    rig.flareParticles.instanceMatrix.needsUpdate = true;
    if (rig.flareParticles.instanceColor) rig.flareParticles.instanceColor.needsUpdate = true;
  }
}
