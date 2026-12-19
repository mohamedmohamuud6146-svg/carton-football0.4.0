import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CoachProfile } from '../data/coaches';
import { HOME_KIT } from '../data/players';
import { buildGoal, buildPlayerRig, type PlayerRig } from '../game/models';
import { createBallTextures, createContactShadowTexture } from '../game/textures';
import { BALL_RADIUS, PITCH_PRESETS, type PlayerProfile, type Rarity } from '../types/game';

export type WalkoutStageMode = 'TUNNEL' | 'TEASER' | 'REVEAL';

export interface WalkoutSubject {
  kind: 'PLAYER' | 'COACH';
  player?: PlayerProfile;
  coach?: CoachProfile;
  rarity: Rarity;
}

interface PackWalkoutStage3DProps {
  subject: WalkoutSubject;
  stage: WalkoutStageMode;
  isAr: boolean;
  onSaveImpact?: (saveIndex: number) => void;
  onActionLabel?: (label: string) => void;
}

const RARITY_HEX: Record<Rarity, number> = {
  LEGEND: 0xfacc15,
  EPIC: 0x10b981,
  ELITE: 0x38bdf8,
  STANDARD: 0x94a3b8,
};

const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _lookAt = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

/** Procedural mowed stadium pitch canvas texture with crisp penalty box lines */
function createWalkoutPitchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Mowed grass stripes
  const stripeCount = 14;
  const sh = canvas.height / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#185431' : '#1f643b';
    ctx.fillRect(0, i * sh, canvas.width, sh + 1);
  }

  // Subtle turf grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Crisp white chalk lines (goal line + penalty area + 6-yard box + spot)
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 6;

  // Goal line near top edge (z = -6 mapped to top region)
  ctx.beginPath();
  ctx.moveTo(40, 220);
  ctx.lineTo(984, 220);
  ctx.stroke();

  // Penalty box
  ctx.strokeRect(180, 220, 664, 410);
  // 6-yard box
  ctx.strokeRect(330, 220, 364, 155);
  // Penalty spot
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(512, 470, 8, 0, Math.PI * 2);
  ctx.fill();
  // Penalty arc
  ctx.beginPath();
  ctx.arc(512, 470, 145, 0.28 * Math.PI, 0.72 * Math.PI);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

interface CoachRig {
  root: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
}

/** Composite 10-part suited football manager rig holding a tactical clipboard */
function buildCoachRig(coach: CoachProfile, shadowTex: THREE.CanvasTexture): CoachRig {
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const suitMat = new THREE.MeshStandardMaterial({ color: coach.suitColor, roughness: 0.72, metalness: 0.08 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.85 });
  const tieMat = new THREE.MeshStandardMaterial({ color: coach.tieColor, roughness: 0.45, metalness: 0.15 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.28, metalness: 0.25 });
  const skinMat = new THREE.MeshStandardMaterial({ color: coach.skinTone, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: coach.hairColor, roughness: 0.85 });
  const boardMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.35, metalness: 0.65 });
  const screenMat = new THREE.MeshStandardMaterial({
    color: coach.accent,
    emissive: new THREE.Color(coach.accent),
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });

  const body = new THREE.Group();
  root.add(body);

  // Legs
  const makeLeg = (sx: number) => {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.11, 0.88, 0);
    const pant = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.072, 0.82, 12), suitMat);
    pant.position.y = -0.41;
    pant.castShadow = true;
    leg.add(pant);
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.14, 5, 10), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.scale.set(1, 1, 0.72);
    shoe.position.set(0, -0.83, 0.07);
    leg.add(shoe);
    body.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(1);
  const rightLeg = makeLeg(-1);

  // Blazer jacket torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.21, 0.68, 16), suitMat);
  torso.position.y = 1.24;
  torso.scale.set(1.08, 1, 0.72);
  torso.castShadow = true;
  body.add(torso);

  // Shirt V & Tie
  const shirtV = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.32, 0.05), shirtMat);
  shirtV.position.set(0, 1.38, 0.16);
  body.add(shirtV);

  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.30, 0.06), tieMat);
  tie.position.set(0, 1.36, 0.165);
  body.add(tie);

  // Head & hair
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.11, 12), skinMat);
  neck.position.y = 1.62;
  body.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.128, 18, 16), skinMat);
  head.scale.set(0.9, 1.05, 0.96);
  head.position.set(0, 1.78, 0.01);
  head.castShadow = true;
  body.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.132, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat,
  );
  hair.position.set(0, 1.79, -0.015);
  body.add(hair);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(0.29, 1.48, 0);
  const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.56, 12), suitMat);
  lSleeve.position.y = -0.26;
  lSleeve.castShadow = true;
  leftArm.add(lSleeve);
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), skinMat);
  lHand.position.y = -0.56;
  leftArm.add(lHand);
  // Tactical clipboard held in left hand
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.024), boardMat);
  board.position.set(0.02, -0.56, 0.14);
  board.rotation.x = -0.65;
  leftArm.add(board);
  const boardScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.28), screenMat);
  boardScreen.position.set(0, 0, 0.015);
  board.add(boardScreen);
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(-0.29, 1.48, 0);
  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.56, 12), suitMat);
  rSleeve.position.y = -0.26;
  rSleeve.castShadow = true;
  rightArm.add(rSleeve);
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), skinMat);
  rHand.position.y = -0.56;
  rightArm.add(rHand);
  body.add(rightArm);

  return { root, body, leftArm, rightArm, leftLeg, rightLeg };
}

function resetRigPose(rig: PlayerRig): void {
  rig.root.position.set(0, 0, 0);
  rig.root.rotation.set(0, 0, 0);
  rig.body.position.set(0, 0, 0);
  rig.body.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.leftArm.rotation.set(0, 0, 0);
  rig.rightArm.rotation.set(0, 0, 0);
  rig.leftForearm.rotation.set(0, 0, 0);
  rig.rightForearm.rotation.set(0, 0, 0);
  rig.leftLeg.rotation.set(0, 0, 0);
  rig.rightLeg.rotation.set(0, 0, 0);
  rig.leftShin.rotation.set(0, 0, 0);
  rig.rightShin.rotation.set(0, 0, 0);
}

/**
 * Full-screen Three.js 3D Stadium Pack Walkout Stage.
 * - Outfield players: slow-motion walkout -> juggling keepie-uppies -> 360 roulette & rainbow flick -> celebration
 * - Goalkeepers: 3 dramatic slow-motion diving saves in front of a real 3D stadium goal
 * - Coaches: slow-motion touchline walkout holding a tactical board & waving to the crowd
 */
export function PackWalkoutStage3D({
  subject,
  stage,
  isAr,
  onSaveImpact,
  onActionLabel,
}: PackWalkoutStage3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<WalkoutStageMode>(stage);
  const isArRef = useRef(isAr);
  const onSaveImpactRef = useRef(onSaveImpact);
  const onActionLabelRef = useRef(onActionLabel);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);
  useEffect(() => {
    isArRef.current = isAr;
  }, [isAr]);
  useEffect(() => {
    onSaveImpactRef.current = onSaveImpact;
  }, [onSaveImpact]);
  useEffect(() => {
    onActionLabelRef.current = onActionLabel;
  }, [onActionLabel]);

  const subjectKey =
    subject.kind === 'PLAYER'
      ? `P_${subject.player?.id ?? 'unknown'}_${subject.rarity}`
      : `C_${subject.coach?.id ?? 'unknown'}_${subject.rarity}`;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040916);
    scene.fog = new THREE.FogExp2(0x040916, 0.022);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 160);
    camera.position.set(0.8, 2.2, 7.6);
    camera.lookAt(0, 1.1, 0);

    const rarityColor = RARITY_HEX[subject.rarity] ?? 0x38bdf8;
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Lighting Rig (warm stadium key + cool night sky fill + dramatic rarity rim spotlights)
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f2d1f, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.1);
    keyLight.position.set(6, 12, 8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 35;
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -9;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLeft = new THREE.SpotLight(rarityColor, 90, 32, Math.PI / 5, 0.55, 1.5);
    rimLeft.position.set(-7.5, 9, -5.5);
    rimLeft.target.position.set(0, 1.1, 0);
    scene.add(rimLeft, rimLeft.target);

    const rimRight = new THREE.SpotLight(rarityColor, 90, 32, Math.PI / 5, 0.55, 1.5);
    rimRight.position.set(7.5, 9, -5.5);
    rimRight.target.position.set(0, 1.1, 0);
    scene.add(rimRight, rimRight.target);

    // Volumetric translucent light beams matching card rarity
    const beamGeo = new THREE.ConeGeometry(2.6, 14, 18, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: rarityColor,
      transparent: true,
      opacity: 0.11,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beamL = new THREE.Mesh(beamGeo, beamMat);
    beamL.position.set(-4.5, 6.2, -3.5);
    beamL.rotation.z = -0.52;
    beamL.rotation.x = 0.28;
    scene.add(beamL);
    const beamR = new THREE.Mesh(beamGeo, beamMat);
    beamR.position.set(4.5, 6.2, -3.5);
    beamR.rotation.z = 0.52;
    beamR.rotation.x = 0.28;
    scene.add(beamR);

    // Stadium Pitch Surface
    const pitchTex = createWalkoutPitchTexture(maxAniso);
    const pitchMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshStandardMaterial({
        map: pitchTex,
        roughness: 0.82,
        metalness: 0.04,
      }),
    );
    pitchMesh.rotation.x = -Math.PI / 2;
    pitchMesh.position.set(0, 0, 2);
    pitchMesh.receiveShadow = true;
    scene.add(pitchMesh);

    // Subtle extended dark ground apron
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({ color: 0x050b14, roughness: 0.96 }),
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.04;
    scene.add(apron);

    // Glowing rarity halo ring projected on the turf under center stage
    const haloMesh = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.38, 48),
      new THREE.MeshBasicMaterial({
        color: rarityColor,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    haloMesh.rotation.x = -Math.PI / 2;
    haloMesh.position.y = 0.025;
    scene.add(haloMesh);

    // Real 3D Stadium Goal placed directly behind center stage (rotated to face +Z toward camera)
    const goalSpec = { ...PITCH_PRESETS['11v11'], halfL: 0, goalWidth: 8.6, goalHeight: 3.1, goalDepth: 2.8 };
    const goal = buildGoal(goalSpec, -1);
    goal.group.rotation.y = -Math.PI / 2;
    goal.group.position.set(0, 0, -4.6);
    scene.add(goal.group);

    // Dark curved stadium stands wall & LED ribbon behind goal
    const standMat = new THREE.MeshStandardMaterial({ color: 0x0c162b, roughness: 0.9, metalness: 0.1 });
    for (let t = 0; t < 4; t++) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(44, 2.2, 2.4), standMat);
      tier.position.set(0, 1.1 + t * 2.1, -13.5 - t * 2.6);
      scene.add(tier);
    }
    const ledStrip = new THREE.Mesh(
      new THREE.BoxGeometry(36, 0.75, 0.2),
      new THREE.MeshStandardMaterial({
        color: rarityColor,
        emissive: rarityColor,
        emissiveIntensity: 1.1,
        roughness: 0.3,
      }),
    );
    ledStrip.position.set(0, 0.4, -10.5);
    scene.add(ledStrip);

    // Instanced crowd dots in the distant stands for live stadium atmosphere
    const crowdGeo = new THREE.CapsuleGeometry(0.28, 0.45, 3, 6);
    const crowdMat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
    const crowdCount = 180;
    const crowdMesh = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);
    const dummy = new THREE.Object3D();
    const cPalette = [0x1e3a8a, 0x38bdf8, 0xfacc15, 0x10b981, 0xf8fafc, 0x475569];
    const tmpCol = new THREE.Color();
    for (let i = 0; i < crowdCount; i++) {
      const row = i % 4;
      const col = Math.floor(i / 4);
      const sx = -20 + col * 0.92 + ((i * 17) % 10) * 0.04;
      const sy = 2.6 + row * 2.1;
      const sz = -13.4 - row * 2.6;
      dummy.position.set(sx, sy, sz);
      dummy.scale.setScalar(0.85 + ((i * 13) % 10) * 0.03);
      dummy.updateMatrix();
      crowdMesh.setMatrixAt(i, dummy.matrix);
      tmpCol.setHex(cPalette[(i * 7 + row) % cPalette.length]);
      crowdMesh.setColorAt(i, tmpCol);
    }
    crowdMesh.instanceMatrix.needsUpdate = true;
    if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
    crowdMesh.computeBoundingSphere();
    scene.add(crowdMesh);

    // Stadium floodlight poles visible left/right high above stands
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
    for (const sx of [-16, 16]) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.4, 16, 8),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 }),
      );
      pole.position.set(sx, 8, -14);
      scene.add(pole);
      const head = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.5, 0.6), bulbMat);
      head.position.set(sx, 16.2, -13.4);
      head.lookAt(0, 1, 0);
      scene.add(head);
    }

    // Floating rarity sparks & save impact bursts (instanced)
    const sparkCount = 48;
    const sparkGeo = new THREE.SphereGeometry(0.055, 6, 6);
    const sparkMat = new THREE.MeshBasicMaterial({ color: rarityColor, transparent: true, opacity: 0.9 });
    const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    const sparkPos: THREE.Vector3[] = [];
    const sparkVel: THREE.Vector3[] = [];
    const sparkLife: number[] = [];
    for (let i = 0; i < sparkCount; i++) {
      sparkPos.push(new THREE.Vector3((Math.random() - 0.5) * 10, Math.random() * 6, (Math.random() - 0.5) * 8 - 1));
      sparkVel.push(new THREE.Vector3(0, 0.5 + Math.random() * 0.7, 0));
      sparkLife.push(Math.random());
    }
    sparks.frustumCulled = false;
    scene.add(sparks);

    const triggerSparkBurst = (ox: number, oy: number, oz: number) => {
      for (let i = 0; i < sparkCount; i++) {
        sparkPos[i].set(ox, oy, oz);
        const a = Math.random() * Math.PI * 2;
        const spd = 2.2 + Math.random() * 4.2;
        sparkVel[i].set(Math.cos(a) * spd, 1.5 + Math.random() * 3.8, Math.sin(a) * spd);
        sparkLife[i] = 1.0;
      }
    };

    // Celebratory tumbling 3D confetti burst on pack REVEAL (instanced flat ribbons)
    const confettiCount = 72;
    const confettiGeo = new THREE.PlaneGeometry(0.14, 0.065);
    const confettiMat = new THREE.MeshBasicMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.94,
    });
    const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, confettiCount);
    const confettiColors = [rarityColor, 0xf8fafc, 0xfacc15, 0x38bdf8, 0x10b981, 0xf43f5e];
    const confPos: THREE.Vector3[] = [];
    const confVel: THREE.Vector3[] = [];
    const confRot: THREE.Vector3[] = [];
    const confSpin: THREE.Vector3[] = [];
    const confActive: boolean[] = [];
    for (let i = 0; i < confettiCount; i++) {
      confPos.push(new THREE.Vector3(0, -10, 0));
      confVel.push(new THREE.Vector3());
      confRot.push(new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6));
      confSpin.push(
        new THREE.Vector3(
          (Math.random() - 0.5) * 9,
          (Math.random() - 0.5) * 9,
          (Math.random() - 0.5) * 7,
        ),
      );
      confActive.push(false);
      tmpCol.setHex(confettiColors[i % confettiColors.length]);
      confettiMesh.setColorAt(i, tmpCol);
      dummy.position.set(0, -10, 0);
      dummy.scale.setScalar(0.01);
      dummy.updateMatrix();
      confettiMesh.setMatrixAt(i, dummy.matrix);
    }
    confettiMesh.instanceMatrix.needsUpdate = true;
    if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;
    confettiMesh.frustumCulled = false;
    scene.add(confettiMesh);

    const triggerConfettiBurst = (oy: number) => {
      for (let i = 0; i < confettiCount; i++) {
        confPos[i].set((Math.random() - 0.5) * 2.2, oy + Math.random() * 1.4, (Math.random() - 0.5) * 1.8);
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.6 + Math.random() * 3.8;
        confVel[i].set(Math.cos(angle) * speed, 2.8 + Math.random() * 4.4, Math.sin(angle) * speed);
        confActive[i] = true;
      }
    };

    // Ball mesh (PBR stitched modern match ball scaled cleanly for showcase clarity)
    const ballTex = createBallTextures(maxAniso);
    const ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_RADIUS * 1.12, 24, 20),
      new THREE.MeshStandardMaterial({
        map: ballTex.map,
        bumpMap: ballTex.bumpMap,
        bumpScale: 0.012,
        roughnessMap: ballTex.roughnessMap,
        roughness: 0.36,
        metalness: 0.06,
      }),
    );
    ballMesh.castShadow = true;
    ballMesh.position.set(0.32, BALL_RADIUS * 1.12, 0.5);
    scene.add(ballMesh);

    const shadowTex = createContactShadowTexture();
    const isGK = subject.kind === 'PLAYER' && subject.player?.position === 'GK';
    let playerRig: PlayerRig | null = null;
    let coachRig: CoachRig | null = null;

    if (subject.kind === 'PLAYER' && subject.player) {
      playerRig = buildPlayerRig(subject.player, HOME_KIT, isGK, false, shadowTex, maxAniso);
      playerRig.activeRing.visible = false;
      playerRig.chevron.visible = false;
      playerRig.nameTag.visible = false;
      playerRig.powerSprite.visible = false;
      scene.add(playerRig.root);
    } else if (subject.kind === 'COACH' && subject.coach) {
      coachRig = buildCoachRig(subject.coach, shadowTex);
      scene.add(coachRig.root);
      ballMesh.visible = false;
    }

    // Track choreography timing
    let revealTime = 0;
    let totalTime = 0;
    let lastStage = stageRef.current;
    let lastSaveTriggered = -1;
    let lastLabel = '';
    const emitLabel = (ar: string, en: string) => {
      const next = isArRef.current ? ar : en;
      if (next !== lastLabel) {
        lastLabel = next;
        onActionLabelRef.current?.(next);
      }
    };

    let lastFrameMs = performance.now();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const nowMs = performance.now();
      const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;

      const curStage = stageRef.current;
      if (curStage !== lastStage) {
        lastStage = curStage;
        if (curStage === 'REVEAL') {
          revealTime = 0;
          lastSaveTriggered = -1;
          triggerSparkBurst(0, 1.3, 0);
          triggerConfettiBurst(2.2);
        }
      }

      totalTime += rawDt;

      // Subtle animated sweeping stadium spotlights & glowing halo
      beamL.rotation.z = -0.52 + Math.sin(totalTime * 0.7) * 0.14;
      beamR.rotation.z = 0.52 - Math.sin(totalTime * 0.7 + 0.6) * 0.14;
      const haloScale = 1 + Math.sin(totalTime * 1.8) * 0.04;
      haloMesh.scale.set(haloScale, haloScale, 1);

      // Update ambient / burst sparks
      for (let i = 0; i < sparkCount; i++) {
        sparkPos[i].addScaledVector(sparkVel[i], rawDt);
        if (sparkLife[i] > 0.02) {
          sparkVel[i].y -= 4.2 * rawDt;
          sparkLife[i] = Math.max(0, sparkLife[i] - rawDt * 0.75);
        }
        if (sparkPos[i].y > 7.5 || sparkPos[i].y < -0.2) {
          sparkPos[i].set((Math.random() - 0.5) * 9, 0.2 + Math.random() * 0.8, (Math.random() - 0.5) * 6 - 1);
          sparkVel[i].set((Math.random() - 0.5) * 0.4, 0.6 + Math.random() * 0.8, (Math.random() - 0.5) * 0.4);
          sparkLife[i] = 0;
        }
        dummy.position.copy(sparkPos[i]);
        const sc = sparkLife[i] > 0.05 ? 0.65 + sparkLife[i] * 1.1 : 0.75;
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        sparks.setMatrixAt(i, dummy.matrix);
      }
      sparks.instanceMatrix.needsUpdate = true;

      // Update tumbling celebratory confetti
      let anyConfettiUpdated = false;
      for (let i = 0; i < confettiCount; i++) {
        if (!confActive[i]) continue;
        anyConfettiUpdated = true;
        confVel[i].y -= 3.6 * rawDt;
        confVel[i].x *= 1 - Math.min(0.6, rawDt * 1.2);
        confVel[i].z *= 1 - Math.min(0.6, rawDt * 1.2);
        confPos[i].addScaledVector(confVel[i], rawDt);
        confPos[i].x += Math.sin(totalTime * 4.2 + i) * rawDt * 0.65;
        confRot[i].addScaledVector(confSpin[i], rawDt);
        if (confPos[i].y < 0.03) {
          if (curStage === 'REVEAL' && (subject.rarity === 'LEGEND' || subject.rarity === 'EPIC')) {
            confPos[i].set((Math.random() - 0.5) * 9, 6.2 + Math.random() * 2.2, (Math.random() - 0.5) * 6 - 0.5);
            confVel[i].set((Math.random() - 0.5) * 0.8, -0.5 - Math.random() * 0.9, (Math.random() - 0.5) * 0.8);
          } else {
            confPos[i].y = 0.03;
            confActive[i] = false;
          }
        }
        dummy.position.copy(confPos[i]);
        dummy.rotation.set(confRot[i].x, confRot[i].y, confRot[i].z);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        confettiMesh.setMatrixAt(i, dummy.matrix);
      }
      if (anyConfettiUpdated) confettiMesh.instanceMatrix.needsUpdate = true;

      if (curStage !== 'REVEAL') {
        // Dramatic pre-reveal tunnel & teaser mood
        if (playerRig) playerRig.root.visible = false;
        if (coachRig) coachRig.root.visible = false;
        ballMesh.visible = true;
        ballMesh.position.set(0, BALL_RADIUS * 1.12, 0.2);
        ballMesh.rotation.y = totalTime * 0.9;

        _v3A.set(Math.sin(totalTime * 0.35) * 3.8, curStage === 'TEASER' ? 1.8 : 2.6, curStage === 'TEASER' ? 7.2 : 9.6);
        _lookAt.set(0, 1.4, -2.5);
        camera.position.lerp(_v3A, 1 - Math.exp(-2.8 * rawDt));
        camera.lookAt(_lookAt);
        emitLabel('', '');
      } else {
        // SLOW-MOTION CINEMATIC REVEAL (timeScale = 0.78 for weighty heroic motion!)
        revealTime += rawDt * 0.78;

        if (subject.kind === 'COACH' && coachRig) {
          coachRig.root.visible = true;
          ballMesh.visible = false;
          const t = revealTime;
          const walkDur = 2.6;
          if (t < walkDur) {
            const p = t / walkDur;
            const zPos = THREE.MathUtils.lerp(-4.2, 0.3, p);
            coachRig.root.position.set(0, 0, zPos);
            coachRig.root.rotation.y = 0;
            const stride = Math.sin(t * 5.2);
            coachRig.leftLeg.rotation.x = stride * 0.42;
            coachRig.rightLeg.rotation.x = -stride * 0.42;
            coachRig.rightArm.rotation.x = -stride * 0.25;
            coachRig.leftArm.rotation.x = -0.55;
            coachRig.body.position.y = Math.abs(stride) * 0.03;
            emitLabel('دخول المدرب إلى أرض الملعب...', 'Manager entering the pitch...');
          } else {
            const wt = t - walkDur;
            coachRig.root.position.set(0, 0, 0.3);
            coachRig.leftLeg.rotation.x = THREE.MathUtils.damp(coachRig.leftLeg.rotation.x, 0, 5, rawDt);
            coachRig.rightLeg.rotation.x = THREE.MathUtils.damp(coachRig.rightLeg.rotation.x, 0, 5, rawDt);
            coachRig.body.position.y = Math.sin(wt * 2.2) * 0.015;
            coachRig.leftArm.rotation.x = -0.82 + Math.sin(wt * 1.8) * 0.06;
            coachRig.rightArm.rotation.x = -2.1 + Math.sin(wt * 4.2) * 0.16;
            coachRig.rightArm.rotation.z = -0.45 + Math.sin(wt * 4.2) * 0.22;
            coachRig.root.rotation.y = Math.sin(wt * 0.65) * 0.24;
            emitLabel('تحية الجماهير واستعراض الخطة', 'Saluting the crowd & tactical plan');
          }

          const angle = Math.sin(totalTime * 0.32) * 0.55;
          _v3A.set(Math.sin(angle) * 4.6, 1.85, Math.cos(angle) * 4.6 + 0.5);
          _lookAt.set(0, 1.32, 0.1);
          camera.position.lerp(_v3A, 1 - Math.exp(-3.2 * rawDt));
          camera.lookAt(_lookAt);
        } else if (playerRig && isGK) {
          // ==== GOALKEEPER: 3 DRAMATIC SLOW-MOTION DIVING SAVES IN FRONT OF 3D GOAL ====
          playerRig.root.visible = true;
          ballMesh.visible = true;
          resetRigPose(playerRig);

          const gkZ = -3.35;
          const cycle = revealTime % 10.6;
          let saveIdx = -1;

          // Save 0: Top-Left Corner (0.9..3.6) | Save 1: Low Right (3.9..6.6) | Save 2: Top Center (6.9..9.6)
          const shots = [
            { start: 0.9, impact: 2.15, end: 3.6, tx: -2.95, ty: 2.35, diveX: -2.3, diveY: 0.85, rollZ: 1.38, labelAr: 'تصدّي طائر في الزاوية العليا اليسرى!', labelEn: 'Top-Left Flying Save!' },
            { start: 3.9, impact: 5.15, end: 6.6, tx: 3.15, ty: 0.55, diveX: 2.55, diveY: 0.22, rollZ: -1.48, labelAr: 'ارتماء أرضي حاسم للزاوية اليمنى!', labelEn: 'Low Corner Extension Save!' },
            { start: 6.9, impact: 8.15, end: 9.6, tx: 0.35, ty: 2.85, diveX: 0.25, diveY: 1.05, rollZ: -0.18, labelAr: 'قفزة أسطورية لإبعاد الصاروخ!', labelEn: 'Thunderbolt Tipped Over!' },
          ];

          const activeShot = shots.findIndex((s) => cycle >= s.start && cycle <= s.end);
          if (cycle < 0.9) {
            // Ready crouch inside goal frame
            playerRig.root.position.set(0, 0, gkZ);
            playerRig.torso.rotation.x = 0.24;
            playerRig.leftLeg.rotation.x = -0.35;
            playerRig.rightLeg.rotation.x = -0.35;
            playerRig.leftShin.rotation.x = 0.52;
            playerRig.rightShin.rotation.x = 0.52;
            playerRig.leftArm.rotation.set(-0.7, 0, 0.42);
            playerRig.rightArm.rotation.set(-0.7, 0, -0.42);
            playerRig.body.position.y = -0.08 + Math.sin(totalTime * 6) * 0.02;
            ballMesh.position.set(0, BALL_RADIUS * 1.12, 4.8);
            emitLabel('الحارس يستعد للتصديات...', 'Keeper set for reflexes...');
          } else if (activeShot >= 0) {
            saveIdx = activeShot;
            const s = shots[activeShot];
            emitLabel(s.labelAr, s.labelEn);

            if (cycle <= s.impact) {
              // Ball flying in toward corner + GK launching into dive
              const p = (cycle - s.start) / (s.impact - s.start);
              const e = p * p * (3 - 2 * p);
              const startX = activeShot === 0 ? 1.8 : activeShot === 1 ? -1.4 : 0.2;
              ballMesh.position.set(
                THREE.MathUtils.lerp(startX, s.tx, p),
                THREE.MathUtils.lerp(0.35, s.ty, Math.sin(p * Math.PI * 0.65)) + 0.2,
                THREE.MathUtils.lerp(5.2, gkZ + 0.15, p),
              );
              ballMesh.rotation.x += rawDt * 18;
              ballMesh.rotation.z += rawDt * 12;

              // Trigger dive late enough for realistic anticipation then full extension!
              const diveP = Math.max(0, (p - 0.18) / 0.82);
              const dEase = Math.sin(diveP * Math.PI * 0.5);
              playerRig.root.position.set(s.diveX * dEase, 0, gkZ);
              playerRig.body.position.y = s.diveY * Math.sin(diveP * Math.PI * 0.55);
              playerRig.body.rotation.z = s.rollZ * dEase;
              if (activeShot === 2) {
                playerRig.leftArm.rotation.set(-2.85 * dEase, 0, 0.28);
                playerRig.rightArm.rotation.set(-2.85 * dEase, 0, -0.28);
              } else {
                const reachSign = s.diveX < 0 ? 1 : -1;
                playerRig.leftArm.rotation.set(-2.3 * dEase, 0, reachSign * 0.4);
                playerRig.rightArm.rotation.set(-2.3 * dEase, 0, -reachSign * 0.4);
              }
              playerRig.leftLeg.rotation.x = 0.25 * e;
              playerRig.rightLeg.rotation.x = -0.25 * e;

              if (p > 0.92 && lastSaveTriggered !== activeShot) {
                lastSaveTriggered = activeShot;
                triggerSparkBurst(s.tx, s.ty, gkZ + 0.2);
                onSaveImpactRef.current?.(activeShot + 1);
              }
            } else {
              // Post-impact parry deflection + landing roll
              const q = (cycle - s.impact) / (s.end - s.impact);
              const parryDirX = s.tx < 0 ? -1 : s.tx > 0 ? 1 : 0.45;
              const parryY = activeShot === 2 ? s.ty + q * 3.6 : Math.max(BALL_RADIUS, s.ty - q * q * 3.4);
              ballMesh.position.set(
                s.tx + parryDirX * q * 5.2,
                parryY,
                gkZ + 0.15 + q * 3.2,
              );
              ballMesh.rotation.x += rawDt * 12;

              const landP = Math.min(1, q * 1.45);
              playerRig.root.position.set(s.diveX + parryDirX * 0.35 * landP, 0, gkZ);
              playerRig.body.position.y = THREE.MathUtils.lerp(s.diveY, 0.16, landP);
              playerRig.body.rotation.z = THREE.MathUtils.lerp(s.rollZ, s.rollZ * 0.92, landP);
              playerRig.leftArm.rotation.set(-1.9, 0, 0.3);
              playerRig.rightArm.rotation.set(-1.9, 0, -0.3);
            }
          } else {
            // Brief reset between dives
            lastSaveTriggered = -1;
            playerRig.root.position.set(0, 0, gkZ);
            playerRig.body.position.y = -0.05;
            playerRig.leftArm.rotation.set(-0.6, 0, 0.35);
            playerRig.rightArm.rotation.set(-0.6, 0, -0.35);
            ballMesh.position.set(0, BALL_RADIUS * 1.12, 5.2);
            emitLabel('تصدّي رائع! الاستعداد للتالي...', 'Great save! Next shot incoming...');
          }

          // Smooth broadcast camera framing GK + goal cleanly
          const camSway = Math.sin(totalTime * 0.42) * 1.35;
          _v3A.set(camSway + (saveIdx === 0 ? -0.9 : saveIdx === 1 ? 0.9 : 0), 2.1, 3.85);
          _lookAt.set(playerRig.root.position.x * 0.38, 1.32, gkZ - 0.5);
          camera.position.lerp(_v3A, 1 - Math.exp(-3.2 * rawDt));
          camera.lookAt(_lookAt);
        } else if (playerRig) {
          // ==== OUTFIELD PLAYER: WALKOUT -> JUGGLING -> ROULETTE & RAINBOW FLICK -> CELEBRATION ====
          playerRig.root.visible = true;
          ballMesh.visible = true;
          resetRigPose(playerRig);

          const loopT = revealTime % 13.8;
          if (loopT < 2.2) {
            // Phase 1: Heroic slow-motion walkout from goal line into spotlight
            const p = loopT / 2.2;
            const zPos = THREE.MathUtils.lerp(-3.8, 0.25, p);
            playerRig.root.position.set(0, 0, zPos);
            const stride = Math.sin(loopT * 6.2);
            playerRig.leftLeg.rotation.x = stride * 0.52;
            playerRig.rightLeg.rotation.x = -stride * 0.52;
            playerRig.leftShin.rotation.x = Math.max(0, -stride) * 0.45;
            playerRig.rightShin.rotation.x = Math.max(0, stride) * 0.45;
            playerRig.leftArm.rotation.x = -stride * 0.38;
            playerRig.rightArm.rotation.x = stride * 0.38;
            playerRig.body.position.y = Math.abs(stride) * 0.035;
            ballMesh.position.set(Math.sin(loopT * 3) * 0.14 + 0.16, BALL_RADIUS * 1.12, zPos + 0.58);
            ballMesh.rotation.x = loopT * 4.5;
            emitLabel('دخول النجم إلى أرض الملعب', 'Superstar walkout onto the pitch');
          } else if (loopT < 7.4) {
            // Phase 2: Realistic alternating Keepie-Uppies (Ball Juggling!)
            const jt = loopT - 2.2;
            const beat = 0.86; // slow crisp readable bounces
            const beatIdx = Math.floor(jt / beat);
            const localP = (jt % beat) / beat;
            const isLeft = beatIdx % 2 === 1;
            const isKnee = beatIdx % 3 === 2;

            playerRig.root.position.set(0, 0, 0.25);
            playerRig.torso.rotation.x = 0.12;
            playerRig.head.rotation.x = 0.28; // eyes looking down at ball!
            playerRig.leftArm.rotation.set(-0.35, 0, 0.55);
            playerRig.rightArm.rotation.set(-0.35, 0, -0.55);

            // Active kicking leg lifts right around localP ~ 0 (contact)
            const kickLift = Math.pow(Math.max(0, Math.cos(localP * Math.PI * 2 - 0.15)), 2);
            const swingLeg = isLeft ? playerRig.leftLeg : playerRig.rightLeg;
            const swingShin = isLeft ? playerRig.leftShin : playerRig.rightShin;
            swingLeg.rotation.x = -(isKnee ? 1.15 : 0.72) * kickLift;
            swingShin.rotation.x = (isKnee ? 1.25 : 0.42) * kickLift;

            // Parabolic ball arc synced to foot/knee impact height
            const apex = isKnee ? 1.55 : 1.32;
            const minY = isKnee ? 0.68 : 0.34;
            const arc = 4 * localP * (1 - localP);
            const ballX = THREE.MathUtils.lerp(isLeft ? 0.22 : -0.22, isLeft ? -0.18 : 0.18, localP);
            ballMesh.position.set(ballX, minY + arc * (apex - minY), 0.72);
            ballMesh.rotation.x += rawDt * 9;
            ballMesh.rotation.y += rawDt * 5;
            emitLabel(isKnee ? 'تنطيط الكرة بالركبة!' : 'تنطيط واستعراض بالكرة!', isKnee ? 'Knee keepie-uppies!' : 'Showcasing ball juggling!');
          } else if (loopT < 10.6) {
            // Phase 3: 360° Roulette Spin + Rainbow Flick!
            const st = loopT - 7.4;
            const p = st / 3.2;
            playerRig.root.position.set(0, 0, 0.25);

            if (p < 0.52) {
              // 360° Marseille Roulette Spin
              const sp = p / 0.52;
              playerRig.root.rotation.y = sp * Math.PI * 2;
              playerRig.torso.rotation.x = 0.22;
              playerRig.leftLeg.rotation.x = -0.35 * Math.sin(sp * Math.PI * 2);
              playerRig.rightLeg.rotation.x = 0.35 * Math.sin(sp * Math.PI * 2);
              playerRig.leftArm.rotation.set(-0.2, 0, 0.78);
              playerRig.rightArm.rotation.set(-0.2, 0, -0.78);
              ballMesh.position.set(Math.sin(sp * Math.PI * 2) * 0.42, BALL_RADIUS * 1.12, 0.25 + Math.cos(sp * Math.PI * 2) * 0.42);
              ballMesh.rotation.z += rawDt * 12;
              emitLabel('مهارة الدوران 360° (روليت)!', '360° Roulette Skill Move!');
            } else {
              // Rainbow Flick arc high over player's head!
              const rp = (p - 0.52) / 0.48;
              playerRig.torso.rotation.x = -0.25 * Math.sin(rp * Math.PI);
              playerRig.leftLeg.rotation.x = rp < 0.35 ? 0.85 * Math.sin((rp / 0.35) * Math.PI) : 0;
              playerRig.rightLeg.rotation.x = -0.45 * Math.sin(rp * Math.PI);
              playerRig.leftArm.rotation.set(-0.3, 0, 0.65);
              playerRig.rightArm.rotation.set(-0.3, 0, -0.65);

              const flickArc = Math.sin(rp * Math.PI);
              ballMesh.position.set(
                0.08 * Math.sin(rp * Math.PI * 2),
                BALL_RADIUS * 1.12 + flickArc * 2.55,
                THREE.MathUtils.lerp(-0.25, 1.05, rp),
              );
              ballMesh.rotation.x -= rawDt * 18;
              if (rp > 0.22 && rp < 0.28) {
                triggerSparkBurst(0, 1.9, 0.25);
              }
              emitLabel('مهارة رينبو فليك خرافية!', 'Rainbow Flick Skill!');
            }
          } else {
            // Phase 4: Iconic Celebration Fist-Pump Pose
            const ct = loopT - 10.6;
            playerRig.root.position.set(0, 0, 0.25);
            playerRig.root.rotation.y = Math.sin(ct * 0.8) * 0.28;
            playerRig.body.position.y = Math.abs(Math.sin(ct * 4.5)) * 0.05;
            playerRig.leftArm.rotation.set(-2.55 + Math.sin(ct * 5) * 0.14, 0, 0.45);
            playerRig.rightArm.rotation.set(-2.55 + Math.cos(ct * 5) * 0.14, 0, -0.45);
            playerRig.torso.rotation.x = -0.1;
            ballMesh.position.set(0.32, BALL_RADIUS * 1.12, 0.56);
            ballMesh.rotation.y = ct * 3.5;
            emitLabel('تحية النجم للجماهير!', 'Saluting the stadium!');
          }

          // Slow heroic orbiting camera around player so skills & juggling read crystal clear
          const orbitAngle = Math.sin(totalTime * 0.28) * 0.62;
          const dist = loopT >= 2.2 && loopT < 10.6 ? 4.3 : 4.9;
          _v3A.set(Math.sin(orbitAngle) * dist, 1.55 + Math.sin(totalTime * 0.45) * 0.22, Math.cos(orbitAngle) * dist + 0.35);
          _lookAt.set(0, 1.12, 0.25);
          camera.position.lerp(_v3A, 1 - Math.exp(-3.0 * rawDt));
          camera.lookAt(_lookAt);
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(1, container.clientWidth || window.innerWidth);
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);

      // Thorough GPU resource disposal
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => {
            if (!mat) return;
            const std = mat as THREE.MeshStandardMaterial;
            std.map?.dispose();
            std.roughnessMap?.dispose();
            std.bumpMap?.dispose();
            std.emissiveMap?.dispose();
            mat.dispose();
          });
        }
      });
      envTex.dispose();
      pitchTex.dispose();
      ballTex.map.dispose();
      ballTex.bumpMap.dispose();
      ballTex.roughnessMap.dispose();
      shadowTex.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjectKey]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full z-0 pointer-events-none"
      aria-hidden="true"
    />
  );
}
