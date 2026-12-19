import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getCoachById } from '../data/coaches';
import {
  AWAY_KIT,
  AWAY_SQUAD_11,
  HOME_KIT,
  getEffectivePlayer,
  getPlayerById,
} from '../data/players';
import { getStadiumById } from '../data/stadiums';
import { buildClubRoster, getTeamById, teamToKit } from '../data/teams';
import { triggerHaptic } from '../utils/haptics';
import { getActivePatchTuning } from '../services/patchLoader';
import { friendMatchClient } from '../services/friendMatchClient';
import {
  BALL_RADIUS,
  FORMATIONS_11,
  PITCH_PRESETS,
  TEMPO_MULTIPLIERS,
  type DifficultyLevel,
  type GameSettings,
  type HighlightType,
  type MatchContextType,
  type MatchHighlight,
  type MatchPhase,
  type MatchSnapshot,
  type MatchStats,
  type PitchSpec,
  type PlayerAIPersonality,
  type PlayerProfile,
  type RefereeCardEvent,
  type RemoteGuestInput,
  type SaveData,
  type ShotStyle,
  type TacticMentality,
  type TacticStyle,
  type TeamKit,
  type TeamSide,
  type TrainingDrill,
  type TrainingStats,
  type VirtualInputState,
  type WeatherMode,
} from '../types/game';
import { computeTeamChemistry } from '../utils/chemistry';
import { getConditionMeta } from '../utils/playerForm';
import {
  addTeamMomentum,
  breakArcadePassCombo,
  computeStatGapProfile,
  createArcadeMatchState,
  DynamicFpsGovernor,
  evaluateShotTiming,
  registerArcadePass,
  type ArcadeMatchState,
} from './arcadeSystems';
import { ArabicCommentator } from './commentary';
import { getPlayerPersonality } from './playerPersonality';
import {
  buildLinesmanRig,
  buildLockerRoom,
  buildPlayerRig,
  buildStadium,
  type GoalAssembly,
  type LinesmanRig,
  type LockerRoomBuildResult,
  type PlayerRig,
  type StadiumBuildResult,
} from './models';
import {
  buildPlayerAIBrain,
  computeArchetypeOffBallOffset,
  computeDefenderPressScore,
  evaluateRoleOnBallDecision,
  getPlayerRoleGroup,
  shouldTriggerSmartDoublePress,
  shouldTriggerSmartOffsideTrap,
  type PlayerAIBrain,
} from './playerAI';
import { buildPlayerPersonality, captureOffsideSnapshot, type OffsideSnapshot } from './rules';
import { FootballAudio } from './sound';
import {
  buildTifoEntranceRig,
  triggerTifoEntrance,
  updateTifoEntrance,
  type TifoEntranceRig,
} from './stadiumEntrances';
import { createBallTextures, createContactShadowTexture, drawPowerBar } from './textures';

interface SimPlayer {
  id: string;
  profile: PlayerProfile;
  personality: PlayerAIPersonality;
  brain: PlayerAIBrain;
  team: TeamSide;
  slotIndex: number;
  isGK: boolean;
  homeNx: number;
  homeNz: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  targetYaw: number;
  stamina: number; // 0..100
  animPhase: number;
  kickAnimTimer: number;
  kickFoot: 1 | -1;
  slideTimer: number;
  skillTimer: number;
  skillType:
    | 'NONE'
    | 'STEP_OVER'
    | 'DOUBLE_TOUCH'
    | 'ROULETTE'
    | 'ELASTICO'
    | 'RAINBOW_FLICK'
    | 'NUTMEG'
    | 'SOMBRERO'
    | 'HEEL_CHOP'
    | 'RABONA'
    | 'DRAG_BACK'
    | 'FAKE_SHOT'
    | 'BODY_FEINT'
    | 'FLAIR_HEEL'
    | 'SCISSORS_BURST';
  diveTimer: number;
  diveDir: number;
  gkAnim: 'NONE' | 'READY' | 'DIVE_HIGH' | 'DIVE_LOW' | 'PUNCH' | 'CATCH' | 'CATCH_LOW' | 'RUSH_SPREAD' | 'PUNT';
  gkAnimTimer: number;
  contactLeanTimer: number;
  contactLeanDir: number;
  stunTimer: number;
  staggerTimer: number;
  bicycleTimer: number;
  acrobaticKind: 'NONE' | 'BICYCLE' | 'VOLLEY' | 'DIVING_HEADER';
  headerTimer: number;
  standingTackleTimer: number;
  blitzAnimTimer: number;
  crossAnimTimer: number;
  doubleTouchTimer: number;
  raiseHand: boolean;
  yellowCards: number;
  sentOff: boolean;
  touchCooldown: number;
  rig: PlayerRig;
}

interface BallState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spinY: number; // Magnus horizontal curve (rad/s scaled)
  spinX: number; // Visual roll angle X
  spinZ: number; // Visual roll angle Z
  topspin: number; // Physical topspin (+) / backspin (-) for dip & bounce grip
  owner: SimPlayer | null;
  lastTouchTeam: TeamSide;
  lastTouchPlayer: SimPlayer | null;
  inFlightPass: boolean;
  intendedReceiver: SimPlayer | null;
  passLockTimer: number;
  lastShotBy: SimPlayer | null;
}

interface DifficultyParams {
  reactionDelay: number;
  passAccuracy: number;
  shotAccuracy: number;
  pressAggression: number;
  gkReflex: number;
  decisionCadence: number;
}

const DIFFICULTY_MAP: Record<DifficultyLevel, DifficultyParams> = {
  BEGINNER: { reactionDelay: 0.72, passAccuracy: 0.62, shotAccuracy: 0.56, pressAggression: 0.36, gkReflex: 0.50, decisionCadence: 0.62 },
  EASY: { reactionDelay: 0.50, passAccuracy: 0.73, shotAccuracy: 0.67, pressAggression: 0.52, gkReflex: 0.63, decisionCadence: 0.46 },
  NORMAL: { reactionDelay: 0.33, passAccuracy: 0.83, shotAccuracy: 0.78, pressAggression: 0.68, gkReflex: 0.75, decisionCadence: 0.34 },
  HARD: { reactionDelay: 0.21, passAccuracy: 0.90, shotAccuracy: 0.86, pressAggression: 0.83, gkReflex: 0.86, decisionCadence: 0.23 },
  PRO: { reactionDelay: 0.12, passAccuracy: 0.96, shotAccuracy: 0.92, pressAggression: 0.94, gkReflex: 0.92, decisionCadence: 0.16 },
  LEGEND: { reactionDelay: 0.04, passAccuracy: 0.995, shotAccuracy: 0.975, pressAggression: 1.12, gkReflex: 1.06, decisionCadence: 0.08 },
};

// Reusable module-scope math temporaries (zero GC in render loop)
const _vec3 = new THREE.Vector3();
const _targetVec = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _camGoalPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();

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
    return true;
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * clamp(alpha, 0, 1);
}

export class FootballEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: MatchSnapshot) => void;
  private onMatchFinish: (result: { homeScore: number; awayScore: number; coinsAwarded: number; stats: MatchStats }) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;
  private audio = new FootballAudio();
  private commentator = new ArabicCommentator();

  private stadiumGroup: THREE.Group | null = null;
  private stadium: StadiumBuildResult | null = null;
  private tifoRig: TifoEntranceRig | null = null;
  private matchUpRingMesh: THREE.Mesh | null = null;
  private fakeShotQueued = false;
  private homeGkRushing = false;
  private contactSfxCooldown = 0;
  private lockerRoom: LockerRoomBuildResult | null = null;
  private lockerRoomPositioned = false;
  private aiOffsideTrapTimerHome = 0;
  private aiOffsideTrapTimerAway = 0;
  private playersGroup = new THREE.Group();
  private lightingGroup = new THREE.Group();
  private guidesGroup = new THREE.Group();
  private ballMesh!: THREE.Mesh;
  private ballShadow!: THREE.Mesh;
  private shadowTex!: THREE.CanvasTexture;

  // On-pitch aim guide line, directional arrowhead, landing target marker & optional offside line
  private aimLine!: THREE.Line;
  private aimLineMat!: THREE.LineBasicMaterial;
  private aimArrowHead!: THREE.Mesh;
  private aimArrowHeadMat!: THREE.MeshBasicMaterial;
  private aimRing!: THREE.Mesh;
  private aimRingMat!: THREE.MeshBasicMaterial;
  private receiverRing!: THREE.Mesh;
  private aimRibbonMesh!: THREE.Mesh;
  private aimRibbonMat!: THREE.MeshBasicMaterial;
  private aimDots: THREE.Mesh[] = [];
  private aimDotMat!: THREE.MeshBasicMaterial;
  private penaltyTargetMesh!: THREE.Mesh;
  private penaltyTargetMat!: THREE.MeshBasicMaterial;
  private offsideLineMesh!: THREE.Mesh;
  private ballTrailLine!: THREE.Line;
  private ballTrailMat!: THREE.LineBasicMaterial;
  private ballTrailPts: THREE.Vector3[] = [];
  private ballTrailColor = 0xfbbf24;
  private particles: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
    gravity: number;
    spin: number;
  }> = [];
  private hitstopTimer = 0;
  private slowMoTimer = 0;
  private offsideTrapTimer = 0;
  private fovPunch = 0;
  private shockwaves: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    life: number;
    maxLife: number;
    maxScale: number;
  }> = [];
  private crowdTmpMat = new THREE.Matrix4();
  private crowdLiftMat = new THREE.Matrix4();

  private settings: GameSettings;
  private saveSnapshot: SaveData;
  private spec: PitchSpec;

  private players: SimPlayer[] = [];
  private linesmen: Array<{ rig: LinesmanRig; zSide: 1 | -1; x: number; phase: number; flagUp: boolean }> = [];
  private homeKit: TeamKit = HOME_KIT;
  private awayKit: TeamKit = AWAY_KIT;
  private activeHumanPlayer: SimPlayer | null = null;
  private awayHumanPlayer: SimPlayer | null = null;
  private matchContext: MatchContextType = 'FRIENDLY';
  private lanChannel: BroadcastChannel | null = null;
  private lanRole: 'HOST' | 'GUEST' | null = null;
  private lanRoomCode = '';
  private lanPeerLeft = false;
  private lanUnsubs: Array<() => void> = [];
  private remoteGuestInput: RemoteGuestInput | null = null;
  private p2ChargePower = 0;
  private p2ChargingType: 'NONE' | 'SHOT' | 'PASS' | 'THROUGH' | 'CROSS' = 'NONE';
  private p2PrevCross = false;
  private p2PrevSkill = false;
  private p2PrevSlide = false;
  private p2PrevSwitch = false;
  private lanSyncAccum = 0;
  private rainbowQueued = false;

  private ball: BallState;
  private lastOffsideSnapshot: OffsideSnapshot | null = null;
  private offsideLineTimer = 0;

  private phase: MatchPhase = 'MENU_SHOWCASE';
  private half: 1 | 2 = 1;
  private paused = false;
  private clockSeconds = 0; // simulated match seconds 0..5400
  private phaseTimer = 0;
  private introDuration = 6.0;
  private showcaseAngle = 0;
  private goalShake = 0;
  private lastEventText = '';
  private lastScorerName = '';
  private lastScorerTeam: TeamSide | null = null;
  private lastScorerPlayer: SimPlayer | null = null;
  private celebrationStyle:
    | 'KNEE_SLIDE'
    | 'ARMS_SPREAD'
    | 'FIST_PUMP'
    | 'SIUUU_JUMP'
    | 'SALUTE'
    | 'SHUSH_RUN'
    | 'SLIDE_BOW'
    | 'SPIN_PUMP'
    | 'HEART_HANDS'
    | 'BACKFLIP_HOP'
    | 'CALMA_DOWN'
    | 'POINT_SKY' = 'KNEE_SLIDE';
  private celebrationDuration = 3.2;
  private ballStyle: 'CLASSIC' | 'GOLD' | 'NEON' | 'FIRE' = 'CLASSIC';
  private crowdWaveCooldown = 0;
  private liveGkSaveCap = 0.72;
  private bonusCoinsEarned = 0;
  private challengeIdx = 0;
  private challengeCompleted = false;
  private challengeDoneCount = 0;
  private rainbowCount = 0;
  private arcadeOrbGroup: THREE.Group | null = null;
  private arcadeOrbRing: THREE.Mesh | null = null;
  private arcadeOrbCore: THREE.Mesh | null = null;
  private arcadeOrbActive = false;
  private arcadeOrbType: 'TURBO' | 'SUPER_SHOT' | 'STAMINA' | 'MOMENTUM' = 'TURBO';
  private arcadeOrbX = 0;
  private arcadeOrbZ = 0;
  private arcadeOrbCooldown = 9;
  private arcadeTurboTimer = 0;
  private arcadeTurboPlayerId: string | null = null;
  private arcadeSuperShotTeam: TeamSide | null = null;
  private activeSkillLabel = '';
  private activeSkillTimer = 0;
  private skillCycleIndex = 0;
  private setPieceTeam: TeamSide | null = null;
  private setPieceSpot = { x: 0, z: 0 };
  private setPieceThrower: SimPlayer | null = null;
  private cornerAimX = 0;
  private cornerAimZ = 0;
  private cornerActiveFlight = false;
  private goalKickAimZ = 0;
  private goalKickPower = 0.55;
  private weatherGroup = new THREE.Group();
  private rainLines: THREE.LineSegments | null = null;
  private rainPositions: Float32Array | null = null;
  private snowPoints: THREE.Points | null = null;
  private snowPositions: Float32Array | null = null;
  private freeKickAimZ = 0;
  private freeKickElev = 0.25; // -1 (low driven) .. 0 (normal) .. +1 (high rising/loft)
  private freeKickCurve = 0; // -1 (curl left) .. 0 .. +1 (curl right)
  private penaltyAimY = 1.45; // height inside goal (0.35 .. goalHeight - 0.35)
  private shotStyleSelected: ShotStyle = 'NORMAL';
  private freeKickWall: SimPlayer[] = [];
  private freeKickWallJumpers: SimPlayer[] = [];
  private freeKickWallJumpTimer = 0;
  private hotFormPlayerId: string | null = null;
  private hotFormTimer = 0;
  private oneTwoRunnerId: string | null = null;
  private oneTwoTimer = 0;
  private prevSprintHeld = false;
  private lastSprintTapAt = 0;
  private knockOnCooldown = 0;
  private arcade: ArcadeMatchState = createArcadeMatchState();
  private fpsGovernor = new DynamicFpsGovernor();
  private tacticMentality: TacticMentality = 'BALANCED';
  private lastCardEvent: RefereeCardEvent | null = null;
  private cardEventTimer = 0;
  private cardEventSeq = 0;
  private victoryFireworksTimer = 0;
  private trainingDrill: TrainingDrill = 'FREE_PLAY';
  private trainingStats: TrainingStats = {
    attempts: 0,
    goals: 0,
    saved: 0,
    missed: 0,
    streak: 0,
    bestStreak: 0,
    passesCompleted: 0,
  };
  private trainingResetTimer = 0;
  private trainingShotActive = false;
  private aiSetPieceDelay = 0;
  private aiDecisionTimer = 0;
  private lastShotKmh = 0;
  private coinsAwarded = 0;
  private lastDangerCommentaryTime = 0;
  private teamChemistry = 80;
  private teamChemistryBonus = 0;
  private counterAttackTimer = 0;
  private counterAttackTeam: TeamSide | null = null;
  private subsRemaining = 5;
  private subbedOutIds = new Set<string>();
  private addedMinutes = 0;
  private stoppageAccumSec = 0;
  private highlights: MatchHighlight[] = [];
  private highlightSeq = 0;
  private stats: MatchStats = this.emptyStats();

  // Charge state for Shooting / Passing / Through / Cross / Throw-in
  private chargeType: 'NONE' | 'SHOT' | 'PASS' | 'THROUGH' | 'CROSS' | 'THROW' = 'NONE';
  private chargePower = 0;
  private prevPassHeld = false;
  private prevThroughHeld = false;
  private prevShootHeld = false;
  private prevCrossHeld = false;
  private p2PrevPass = false;
  private p2PrevShoot = false;
  private p2PrevThrough = false;

  // Input state
  private keys = new Set<string>();
  private virtualInput: VirtualInputState = {
    moveX: 0,
    moveZ: 0,
    sprint: false,
    passHeld: false,
    throughHeld: false,
    shootHeld: false,
    finesseShot: false,
    chipHeld: false,
    drivenHeld: false,
    stunningHeld: false,
    shotElevation: 0,
    shotCurve: 0,
    crossHeld: false,
    pressHeld: false,
    matchUpHeld: false,
    gkRushHeld: false,
    skillQueued: false,
    slideQueued: false,
    switchQueued: false,
  };

  // Loop & pacing
  private rafId = 0;
  private lastTime = 0;
  private physicsAccum = 0;
  private readonly fixedDt = 1 / 60;
  private snapshotAccum = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;
  private keyDownHandler: (e: KeyboardEvent) => void;
  private keyUpHandler: (e: KeyboardEvent) => void;
  private contextLostHandler: (e: Event) => void;

  constructor(
    container: HTMLElement,
    save: SaveData,
    onSnapshot: (snap: MatchSnapshot) => void,
    onMatchFinish: (result: { homeScore: number; awayScore: number; coinsAwarded: number; stats: MatchStats }) => void,
  ) {
    this.container = container;
    this.saveSnapshot = save;
    this.settings = { ...save.settings };
    this.spec = PITCH_PRESETS[this.settings.mode];
    this.onSnapshot = onSnapshot;
    this.onMatchFinish = onMatchFinish;

    this.isSoftwareGl = detectSoftwareGl();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    // Adaptive high-FPS pixel ratio & shadow configuration
    const initialQuality = this.settings.graphicsQuality ?? 'AUTO';
    const initRatio = this.fpsGovernor.configure(initialQuality, this.isSoftwareGl);
    this.renderer.setPixelRatio(initRatio);
    const activeTier = this.fpsGovernor.getActiveTier();
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && activeTier !== 'SMOOTH';
    this.renderer.shadowMap.type = activeTier === 'ULTRA' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.maxAnisotropy = Math.min(activeTier === 'ULTRA' ? 8 : 4, this.renderer.capabilities.getMaxAnisotropy());

    const rect = container.getBoundingClientRect();
    const w = Math.max(320, rect.width || window.innerWidth);
    const h = Math.max(200, rect.height || window.innerHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.5, 420);
    this.camera.position.set(0, 26, 46);
    this.camera.lookAt(0, 0, 0);

    this.shadowTex = createContactShadowTexture();
    this.scene.add(this.lightingGroup);
    this.scene.add(this.playersGroup);
    this.scene.add(this.guidesGroup);

    this.ball = {
      x: 0,
      y: BALL_RADIUS,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spinY: 0,
      spinX: 0,
      spinZ: 0,
      topspin: 0,
      owner: null,
      lastTouchTeam: 'home',
      lastTouchPlayer: null,
      inFlightPass: false,
      intendedReceiver: null,
      passLockTimer: 0,
      lastShotBy: null,
    };

    this.buildBallAndGuides();
    this.rebuildWorld();

    this.audio.configure(
      this.settings.soundEnabled,
      this.settings.soundVolume,
      this.settings.crowdChantsEnabled ?? true,
    );
    this.commentator.configure(this.settings.commentaryEnabled, this.settings.language);

    // Input listeners
    this.keyDownHandler = (e: KeyboardEvent) => {
      this.audio.unlock();
      this.commentator.unlock();
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) {
        e.preventDefault();
      }
      const code = e.code;
      this.keys.add(code);
      if (code === 'Escape' && this.phase !== 'MENU_SHOWCASE' && this.phase !== 'FULLTIME') {
        this.togglePause();
      }
      if (code === 'Tab' || (code === 'KeyC' && this.ball.owner !== this.activeHumanPlayer && !this.isCrossHeld())) {
        if (this.phase === 'PLAYING') {
          e.preventDefault();
          this.virtualInput.switchQueued = true;
        }
      }
      if (code === 'KeyK') {
        this.virtualInput.skillQueued = true;
      }
      if (code === 'KeyR') {
        this.triggerRainbowFlick();
      }
      if (code === 'KeyV' && this.phase === 'PLAYING') {
        e.preventDefault();
        this.triggerAcrobaticShot();
      }
      if (code === 'KeyF' && this.phase === 'PLAYING') {
        this.triggerTeamFire();
      }
      if (code === 'KeyB') {
        this.cycleBallStyle();
      }
      if (code === 'KeyN' && this.phase === 'PLAYING') {
        this.triggerCrowdWave();
      }
      if (code === 'KeyO' && this.phase === 'PLAYING') {
        e.preventDefault();
        this.triggerBlitzCurl();
      }
      if (code === 'KeyQ' && this.phase === 'PLAYING') {
        e.preventDefault();
        this.triggerDoubleTouch();
      }
      if (code === 'KeyP' && this.phase === 'PLAYING') {
        e.preventDefault();
        this.triggerPowerShot();
      }
      if (code === 'KeyX' && this.phase === 'PLAYING') {
        e.preventDefault();
        this.triggerFakeShot();
      }
      if (code === 'KeyT' && (this.phase === 'PLAYING' || this.phase === 'GOAL_CELEBRATION' || this.phase === 'KICKOFF')) {
        e.preventDefault();
        this.triggerTifoShow();
      }
      if (this.phase === 'PLAYING') {
        if (code === 'Digit1') this.setTacticStyle('COUNTER');
        else if (code === 'Digit2') this.setTacticStyle('BALANCED');
        else if (code === 'Digit3') this.setTacticStyle('HIGH_PRESS');
        else if (code === 'Digit4') this.triggerOffsideTrap();
      }
    };
    this.keyUpHandler = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };
    this.contextLostHandler = (e: Event) => {
      e.preventDefault();
    };
    window.addEventListener('keydown', this.keyDownHandler);
    window.addEventListener('keyup', this.keyUpHandler);
    this.renderer.domElement.addEventListener('webglcontextlost', this.contextLostHandler);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.emitSnapshot();
    this.tick();
  }

  private emptyStats(): MatchStats {
    return {
      homeScore: 0,
      awayScore: 0,
      homeShots: 0,
      awayShots: 0,
      homeOnTarget: 0,
      awayOnTarget: 0,
      homePasses: 0,
      awayPasses: 0,
      homePossessionTicks: 0,
      awayPossessionTicks: 0,
      homeSaves: 0,
      awaySaves: 0,
      homeTackles: 0,
      awayTackles: 0,
      homeCorners: 0,
      awayCorners: 0,
      homeThrowIns: 0,
      awayThrowIns: 0,
      homeFouls: 0,
      awayFouls: 0,
      homeOffsides: 0,
      awayOffsides: 0,
      homeYellowCards: 0,
      awayYellowCards: 0,
      homeRedCards: 0,
      awayRedCards: 0,
    };
  }

  private recordHighlight(
    type: HighlightType,
    team: TeamSide,
    player: SimPlayer | null,
    detail: string,
    detailAr: string,
  ): void {
    const minute = Math.min(90 + this.addedMinutes, Math.max(1, Math.floor(this.clockSeconds / 60) + 1));
    this.highlightSeq++;
    this.highlights.unshift({
      id: `hl_${this.highlightSeq}`,
      type,
      minute,
      team,
      playerName: player ? player.profile.name : team === 'home' ? this.homeKit.name : this.awayKit.name,
      playerNameAr: player ? player.profile.nameAr : team === 'home' ? this.homeKit.nameAr : this.awayKit.nameAr,
      x: this.ball.x,
      z: this.ball.z,
      detail,
      detailAr,
    });
    if (this.highlights.length > 30) {
      this.highlights.pop();
    }
  }

  private buildBallAndGuides(): void {
    const ballTex = createBallTextures(this.maxAnisotropy);
    const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 28, 22);
    const ballMat = new THREE.MeshPhysicalMaterial({
      map: ballTex.map,
      bumpMap: ballTex.bumpMap,
      bumpScale: 0.015,
      roughnessMap: ballTex.roughnessMap,
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: 0.25,
      clearcoatRoughness: 0.35,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
    this.ballMesh.castShadow = true;
    this.ballMesh.receiveShadow = true;
    this.ballMesh.position.set(0, BALL_RADIUS, 0);
    this.scene.add(this.ballMesh);

    this.ballShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(BALL_RADIUS * 3.8, BALL_RADIUS * 3.8),
      new THREE.MeshBasicMaterial({
        map: this.shadowTex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.028;
    this.scene.add(this.ballShadow);

    // Floating 3D Arcade Power-Up Boost Orb (spawns periodically on pitch during PLAY)
    this.arcadeOrbGroup = new THREE.Group();
    this.arcadeOrbRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.32, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    this.arcadeOrbRing.rotation.x = -Math.PI / 2;
    this.arcadeOrbRing.position.y = 0.08;
    this.arcadeOrbCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.46, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.95,
        roughness: 0.2,
        metalness: 0.6,
      }),
    );
    this.arcadeOrbCore.position.y = 1.15;
    this.arcadeOrbGroup.add(this.arcadeOrbRing, this.arcadeOrbCore);
    this.arcadeOrbGroup.visible = false;
    this.scene.add(this.arcadeOrbGroup);

    // Aim guide line (20 smooth curve segments for pass / through / shot / throw / corner trajectory)
    const curvePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 20; i++) {
      curvePts.push(new THREE.Vector3(i * 0.5, 0.1, 0));
    }
    const lineGeo = new THREE.BufferGeometry().setFromPoints(curvePts);
    this.aimLineMat = new THREE.LineBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.85,
    });
    this.aimLine = new THREE.Line(lineGeo, this.aimLineMat);
    this.aimLine.visible = false;
    this.guidesGroup.add(this.aimLine);

    this.aimRingMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.aimRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.68, 28), this.aimRingMat);
    this.aimRing.rotation.x = -Math.PI / 2;
    this.aimRing.position.y = 0.05;
    this.aimRing.visible = false;
    this.guidesGroup.add(this.aimRing);

    // Crisp flat triangular arrowhead at the tip of the pass / through / shot arrow
    const arrowShape = new Float32Array([
      0, 0, 0.65,
      -0.46, 0, -0.35,
      0.46, 0, -0.35,
    ]);
    const arrowGeo = new THREE.BufferGeometry();
    arrowGeo.setAttribute('position', new THREE.BufferAttribute(arrowShape, 3));
    arrowGeo.computeVertexNormals();
    this.aimArrowHeadMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.aimArrowHead = new THREE.Mesh(arrowGeo, this.aimArrowHeadMat);
    this.aimArrowHead.position.y = 0.07;
    this.aimArrowHead.visible = false;
    this.guidesGroup.add(this.aimArrowHead);

    // Teammate pass-target highlight ring (subtle dashed-feel glow)
    this.receiverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.76, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.receiverRing.rotation.x = -Math.PI / 2;
    this.receiverRing.position.y = 0.04;
    this.receiverRing.visible = false;
    this.guidesGroup.add(this.receiverRing);

    // PES 2027-style glowing 3D Blue Directional Ribbon Strip (الشريط الأزرق)
    const ribbonSegs = 20;
    const ribbonPositions = new Float32Array((ribbonSegs + 1) * 2 * 3);
    const ribbonIndices: number[] = [];
    for (let i = 0; i < ribbonSegs; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      ribbonIndices.push(a, b, c, b, d, c);
    }
    const ribbonGeo = new THREE.BufferGeometry();
    ribbonGeo.setAttribute('position', new THREE.BufferAttribute(ribbonPositions, 3));
    ribbonGeo.setIndex(ribbonIndices);
    this.aimRibbonMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.aimRibbonMesh = new THREE.Mesh(ribbonGeo, this.aimRibbonMat);
    this.aimRibbonMesh.frustumCulled = false;
    this.aimRibbonMesh.visible = false;
    this.guidesGroup.add(this.aimRibbonMesh);

    // Floating glowing trajectory dots along the blue aiming arc (PES-style curve preview)
    this.aimDotMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const dotGeo = new THREE.SphereGeometry(0.14, 10, 8);
    this.aimDots = [];
    for (let i = 0; i < 8; i++) {
      const d = new THREE.Mesh(dotGeo, this.aimDotMat);
      d.visible = false;
      this.guidesGroup.add(d);
      this.aimDots.push(d);
    }

    // Vertical Penalty / Free-Kick goal-plane blue aiming bullseye ring
    this.penaltyTargetMat = new THREE.MeshBasicMaterial({
      color: 0x00d2ff,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.penaltyTargetMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.50, 28),
      this.penaltyTargetMat,
    );
    this.penaltyTargetMesh.rotation.y = Math.PI / 2;
    this.penaltyTargetMesh.visible = false;
    this.guidesGroup.add(this.penaltyTargetMesh);

    // Optional VAR Offside tactical line visualization
    this.offsideLineMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 90),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.offsideLineMesh.rotation.x = -Math.PI / 2;
    this.offsideLineMesh.position.set(0, 0.055, 0);
    this.offsideLineMesh.visible = false;
    this.guidesGroup.add(this.offsideLineMesh);

    // Dynamic 3D Ball Speed Trail (comet ribbon on shots, free kicks, crosses & headers)
    this.ballTrailPts = [];
    for (let i = 0; i < 14; i++) {
      this.ballTrailPts.push(new THREE.Vector3(0, BALL_RADIUS, 0));
    }
    const trailGeo = new THREE.BufferGeometry().setFromPoints(this.ballTrailPts);
    this.ballTrailMat = new THREE.LineBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.ballTrailLine = new THREE.Line(trailGeo, this.ballTrailMat);
    this.ballTrailLine.frustumCulled = false;
    this.guidesGroup.add(this.ballTrailLine);

    // Lightweight pooled 3D impact particles (turf puffs, shot sparks, woodwork sparks, goal confetti)
    const pGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    this.particles = [];
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(pGeo, mat);
      mesh.visible = false;
      this.guidesGroup.add(mesh);
      this.particles.push({
        mesh,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        gravity: 16,
        spin: 6,
      });
    }

    // Pooled 3D expanding shockwave rings for Bicycle Kicks, Power Shots, Green-Timed Rockets & Team Fire
    const ringGeo = new THREE.RingGeometry(0.45, 0.72, 28);
    this.shockwaves = [];
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.guidesGroup.add(mesh);
      this.shockwaves.push({ mesh, mat, life: 0, maxLife: 0.48, maxScale: 4.5 });
    }
  }

  private spawnShockwave(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    maxScale = 4.6,
    maxLife = 0.46,
    vertical = false,
  ): void {
    for (const sw of this.shockwaves) {
      if (sw.life > 0) continue;
      sw.mesh.position.set(x, Math.max(0.08, y), z);
      sw.mesh.rotation.set(vertical ? 0 : -Math.PI / 2, vertical ? Math.PI / 2 : 0, 0);
      sw.mesh.scale.setScalar(0.35);
      sw.mesh.visible = true;
      sw.mat.color.setHex(colorHex);
      sw.mat.opacity = 0.92;
      sw.life = maxLife;
      sw.maxLife = maxLife;
      sw.maxScale = maxScale;
      break;
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    speed = 6,
    upBoost = 3.5,
    maxLife = 0.55,
    scale = 1,
  ): void {
    const scaledCount = Math.max(1, Math.round(count * this.fpsGovernor.getParticleScale()));
    let spawned = 0;
    for (const pt of this.particles) {
      if (pt.life > 0) continue;
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      pt.mesh.position.set(x, y, z);
      pt.mesh.scale.setScalar(scale * (0.7 + Math.random() * 0.7));
      pt.mesh.visible = true;
      pt.mat.color.setHex(colorHex);
      pt.mat.opacity = 0.95;
      pt.vx = Math.cos(angle) * spd;
      pt.vy = upBoost * (0.5 + Math.random() * 0.9);
      pt.vz = Math.sin(angle) * spd;
      pt.life = maxLife * (0.7 + Math.random() * 0.5);
      pt.maxLife = pt.life;
      pt.gravity = 14 + Math.random() * 8;
      pt.spin = (Math.random() - 0.5) * 14;
      spawned++;
      if (spawned >= scaledCount) break;
    }
  }

  private setupLighting(): void {
    while (this.lightingGroup.children.length > 0) {
      this.lightingGroup.remove(this.lightingGroup.children[0]);
    }

    const w = this.settings.weather;
    const fogColor =
      w === 'DAY'
        ? 0xbdd8f0
        : w === 'SUNSET'
        ? 0x6b4d49
        : w === 'RAIN'
        ? 0x162230
        : w === 'SNOW'
        ? 0xcbd5e1
        : 0x0c1926;
    this.scene.background = new THREE.Color(fogColor);
    this.scene.fog = new THREE.FogExp2(
      fogColor,
      w === 'RAIN' ? 0.0085 : w === 'SNOW' ? 0.0095 : w === 'NIGHT' ? 0.0046 : 0.0036,
    );

    // Cool sky vs lush turf Hemisphere bounce light for vibrant broadcast colors
    const hemi = new THREE.HemisphereLight(
      w === 'DAY'
        ? 0xe6f2ff
        : w === 'SUNSET'
        ? 0xffd2a8
        : w === 'RAIN'
        ? 0x7da2c8
        : w === 'SNOW'
        ? 0xe2e8f0
        : 0x9fc2f2,
      w === 'SNOW' ? 0x94a3b8 : w === 'NIGHT' || w === 'RAIN' ? 0x203e28 : 0x346131,
      w === 'RAIN' ? 0.78 : w === 'SNOW' ? 1.25 : w === 'NIGHT' ? 0.94 : w === 'SUNSET' ? 0.98 : 1.12,
    );
    this.lightingGroup.add(hemi);

    // Main Key Light with soft shadows fitted to enlarged pitch
    const key = new THREE.DirectionalLight(
      w === 'DAY' ? 0xfffaf0 : w === 'SUNSET' ? 0xffb16b : w === 'RAIN' ? 0xbfd8f5 : 0xf4f9ff,
      w === 'DAY' ? 2.28 : w === 'SUNSET' ? 2.02 : w === 'RAIN' ? 1.45 : w === 'SNOW' ? 1.75 : 1.98,
    );
    key.position.set(w === 'SUNSET' ? -65 : 42, w === 'SUNSET' ? 32 : 68, w === 'SUNSET' ? 40 : 48);
    key.castShadow = !this.isSoftwareGl;
    const d = this.spec.halfL + 16;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d * 0.72;
    key.shadow.camera.bottom = -d * 0.72;
    key.shadow.camera.near = 10;
    key.shadow.camera.far = 210;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.03;
    this.lightingGroup.add(key);

    // Secondary opposing fill / rim light for realistic athlete silhouette separation
    const rim = new THREE.DirectionalLight(
      w === 'NIGHT' || w === 'RAIN' ? 0xc2dcff : w === 'SUNSET' ? 0x96b8e6 : 0xd6e9ff,
      w === 'NIGHT' ? 1.25 : w === 'RAIN' ? 1.15 : 0.85,
    );
    rim.position.set(-48, 42, -52);
    this.lightingGroup.add(rim);

    // Extra corner floodlight warmth in NIGHT & RAIN mode
    if (w === 'NIGHT' || w === 'RAIN') {
      const f1 = new THREE.DirectionalLight(w === 'RAIN' ? 0xcce3ff : 0xfff1d6, w === 'RAIN' ? 0.92 : 0.7);
      f1.position.set(-55, 38, 45);
      this.lightingGroup.add(f1);
    }

    this.setupWeatherParticles();
  }

  private setupWeatherParticles(): void {
    while (this.weatherGroup.children.length > 0) {
      const child = this.weatherGroup.children[0];
      this.weatherGroup.remove(child);
    }
    this.rainLines = null;
    this.rainPositions = null;
    this.snowPoints = null;
    this.snowPositions = null;
    if (!this.weatherGroup.parent) {
      this.scene.add(this.weatherGroup);
    }

    const w = this.settings.weather;
    const spanX = this.spec.halfL * 2 + 30;
    const spanZ = this.spec.halfW * 2 + 30;

    if (w === 'RAIN') {
      const count = 900;
      const pos = new Float32Array(count * 6);
      for (let i = 0; i < count; i++) {
        const x = (Math.random() - 0.5) * spanX;
        const y = Math.random() * 28;
        const z = (Math.random() - 0.5) * spanZ;
        pos[i * 6] = x;
        pos[i * 6 + 1] = y;
        pos[i * 6 + 2] = z;
        pos[i * 6 + 3] = x - 0.22;
        pos[i * 6 + 4] = y - 1.35;
        pos[i * 6 + 5] = z + 0.08;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.LineBasicMaterial({
        color: 0xcbe4ff,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      this.rainLines = new THREE.LineSegments(geo, mat);
      this.rainLines.frustumCulled = false;
      this.rainPositions = pos;
      this.weatherGroup.add(this.rainLines);
    } else if (w === 'SNOW') {
      const count = 720;
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = (Math.random() - 0.5) * spanX;
        pos[i * 3 + 1] = Math.random() * 26;
        pos[i * 3 + 2] = (Math.random() - 0.5) * spanZ;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({
        color: 0xf8fafc,
        size: 0.34,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      this.snowPoints = new THREE.Points(geo, mat);
      this.snowPoints.frustumCulled = false;
      this.snowPositions = pos;
      this.weatherGroup.add(this.snowPoints);
    }
  }

  private updateWeatherParticles(dt: number): void {
    const spanX = this.spec.halfL * 2 + 30;
    const spanZ = this.spec.halfW * 2 + 30;
    if (this.rainLines && this.rainPositions) {
      const pos = this.rainPositions;
      const fall = 34 * dt;
      const windX = -5.5 * dt;
      for (let i = 0; i < pos.length; i += 6) {
        let x = pos[i] + windX;
        let y = pos[i + 1] - fall;
        const z = pos[i + 2];
        if (y < 0) {
          y = 24 + Math.random() * 6;
          x = (Math.random() - 0.5) * spanX;
        }
        if (x < -spanX / 2) x += spanX;
        pos[i] = x;
        pos[i + 1] = y;
        pos[i + 2] = z;
        pos[i + 3] = x - 0.22;
        pos[i + 4] = y - 1.35;
        pos[i + 5] = z + 0.08;
      }
      (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    } else if (this.snowPoints && this.snowPositions) {
      const pos = this.snowPositions;
      const now = performance.now() * 0.001;
      for (let i = 0; i < pos.length; i += 3) {
        pos[i] += Math.sin(now + i * 0.13) * 1.15 * dt;
        pos[i + 1] -= (2.4 + (i % 5) * 0.35) * dt;
        pos[i + 2] += Math.cos(now * 0.8 + i * 0.07) * 0.85 * dt;
        if (pos[i + 1] < 0) {
          pos[i + 1] = 22 + Math.random() * 5;
          pos[i] = (Math.random() - 0.5) * spanX;
          pos[i + 2] = (Math.random() - 0.5) * spanZ;
        }
      }
      (this.snowPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
    // Gentle live broadcast LED sponsor ribbon scrolling
    if (this.stadium?.adBoardTex) {
      this.stadium.adBoardTex.offset.x = (this.stadium.adBoardTex.offset.x + dt * 0.032) % 1;
    }
  }

  private getEffectiveSpec(): PitchSpec {
    const base = PITCH_PRESETS['11v11'];
    const tuning = getActivePatchTuning();
    return {
      ...base,
      goalWidth: tuning.goalWidth11v11 || base.goalWidth,
      goalHeight: tuning.goalHeight11v11 || base.goalHeight,
    };
  }

  private applyGraphicsTierVisuals(): void {
    const tier = this.fpsGovernor.getActiveTier();
    if (this.stadium?.grassTufts) {
      this.stadium.grassTufts.visible = !this.isSoftwareGl && tier !== 'SMOOTH';
    }
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && tier !== 'SMOOTH';
    this.renderer.shadowMap.type = tier === 'ULTRA' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  }

  public applyPatchTuning(): void {
    this.rebuildWorld();
  }

  private rebuildWorld(): void {
    this.spec = this.getEffectiveSpec();

    // Resolve chosen real-world club/national team kits BEFORE building stadium dugouts!
    this.homeKit = this.settings.homeTeamId ? teamToKit(getTeamById(this.settings.homeTeamId)) : HOME_KIT;
    this.awayKit = this.settings.awayTeamId ? teamToKit(getTeamById(this.settings.awayTeamId)) : AWAY_KIT;

    if (this.stadiumGroup) {
      this.scene.remove(this.stadiumGroup);
    }
    this.stadium = buildStadium(
      this.spec,
      this.settings.weather,
      this.maxAnisotropy,
      this.homeKit.primary,
      this.awayKit.primary,
      getStadiumById(this.settings.stadiumId),
    );
    this.stadiumGroup = this.stadium.group;
    this.scene.add(this.stadiumGroup);

    // Ultra Tifo Banners, Colored Smoke Flares & Sweeping Entrance Beams (نظام دخلات)
    if (this.tifoRig) {
      this.scene.remove(this.tifoRig.group);
    }
    const homeTeamInfo = getTeamById(this.settings.homeTeamId ?? 'team_real_madrid');
    const awayTeamInfo = getTeamById(this.settings.awayTeamId ?? 'team_barcelona');
    this.tifoRig = buildTifoEntranceRig(
      this.spec,
      this.homeKit.primary,
      this.awayKit.primary,
      homeTeamInfo.shortName || 'CHAMPIONS',
      awayTeamInfo.shortName || 'LEGENDS',
    );
    this.scene.add(this.tifoRig.group);

    // Subtle Match-Up Defensive Containment Ring on turf
    if (!this.matchUpRingMesh) {
      const mGeo = new THREE.RingGeometry(0.95, 1.18, 28);
      mGeo.rotateX(-Math.PI / 2);
      const mMat = new THREE.MeshBasicMaterial({
        color: 0x818cf8,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.matchUpRingMesh = new THREE.Mesh(mGeo, mMat);
      this.matchUpRingMesh.position.y = 0.04;
      this.matchUpRingMesh.visible = false;
      this.scene.add(this.matchUpRingMesh);
    }

    if (this.lockerRoom) {
      this.scene.remove(this.lockerRoom.group);
    }
    this.lockerRoom = buildLockerRoom(this.homeKit.primary, this.maxAnisotropy);
    this.scene.add(this.lockerRoom.group);
    this.applyGraphicsTierVisuals();

    // Spawn 2 articulated Assistant Referees (Linesmen / حكم الراية) on both touchlines
    this.linesmen = [];
    for (const zSide of [-1, 1] as const) {
      const rig = buildLinesmanRig(this.shadowTex);
      rig.root.position.set(0, 0, zSide * (this.spec.halfW + 1.35));
      rig.root.rotation.y = zSide > 0 ? Math.PI : 0;
      this.stadiumGroup.add(rig.root);
      this.linesmen.push({ rig, zSide, x: 0, phase: zSide > 0 ? 0 : Math.PI, flagUp: false });
    }

    this.setupLighting();
    this.spawnTeams();
    this.placeKickoffPositions('home');
  }

  private spawnTeams(): void {
    while (this.playersGroup.children.length > 0) {
      this.playersGroup.remove(this.playersGroup.children[0]);
    }
    this.players = [];

    // Resolve chosen real-world clubs/national teams (fallback to defaults)
    this.homeKit = this.settings.homeTeamId ? teamToKit(getTeamById(this.settings.homeTeamId)) : HOME_KIT;
    this.awayKit = this.settings.awayTeamId ? teamToKit(getTeamById(this.settings.awayTeamId)) : AWAY_KIT;

    const formation = FORMATIONS_11[this.settings.formation11];
    const roles = formation.map((s) => s.role);
    const homeIds = this.saveSnapshot.lineup11Ids;

    // Allow playing offline with either My Squad OR the chosen real club/national team's actual lineup!
    const homeBasePlayers = this.settings.homeUseClubSquad && this.settings.homeTeamId
      ? buildClubRoster(getTeamById(this.settings.homeTeamId), roles)
      : formation.map((_, idx) => {
          const baseId = homeIds[idx] ?? 'p_st_1';
          return getEffectivePlayer(getPlayerById(baseId), this.saveSnapshot.playerLevels[baseId] ?? 1);
        });
    const chemReport = computeTeamChemistry(homeBasePlayers, formation, this.settings.coachId);
    this.teamChemistry = chemReport.score;
    this.teamChemistryBonus = chemReport.ovrBonus;

    // Home team (attacks left -> right, +X)
    formation.forEach((slot, idx) => {
      const baseProfile = homeBasePlayers[idx];
      const cond = getConditionMeta(baseProfile.id, baseProfile.rarity);
      const boost = chemReport.ovrBonus;
      const bump = (v: number) => Math.max(40, Math.min(99, Math.round((v + boost) * cond.statMult)));
      const profile: PlayerProfile = {
        ...baseProfile,
        ovr: Math.max(45, Math.min(99, Math.round((baseProfile.ovr + boost) * (0.98 + (cond.statMult - 1) * 0.6)))),
        attrs: {
          pac: bump(baseProfile.attrs.pac),
          acc: bump(baseProfile.attrs.acc),
          sho: bump(baseProfile.attrs.sho),
          pas: bump(baseProfile.attrs.pas),
          dri: bump(baseProfile.attrs.dri),
          def: bump(baseProfile.attrs.def),
          phy: bump(baseProfile.attrs.phy),
          sta: Math.max(45, Math.min(99, Math.round((baseProfile.attrs.sta + boost) * cond.staminaMult))),
          cur: bump(baseProfile.attrs.cur),
          pos: bump(baseProfile.attrs.pos),
        },
      };
      const isGK = slot.role === 'GK';
      const rig = buildPlayerRig(profile, this.homeKit, isGK, idx === 1 || idx === 2, this.shadowTex, this.maxAnisotropy);
      this.playersGroup.add(rig.root);
      const homePers = buildPlayerPersonality(profile);
      this.players.push({
        id: `home_${idx}`,
        profile,
        personality: homePers,
        brain: buildPlayerAIBrain(profile, homePers),
        team: 'home',
        slotIndex: idx,
        isGK,
        homeNx: slot.nx,
        homeNz: slot.nz,
        x: slot.nx * this.spec.halfL,
        z: slot.nz * this.spec.halfW,
        vx: 0,
        vz: 0,
        yaw: Math.PI / 2,
        targetYaw: Math.PI / 2,
        stamina: 100,
        animPhase: Math.random() * Math.PI * 2,
        kickAnimTimer: 0,
        kickFoot: profile.preferredFoot === 'L' ? -1 : 1,
        slideTimer: 0,
        skillTimer: 0,
        skillType: 'NONE',
        diveTimer: 0,
        diveDir: 0,
        gkAnim: 'NONE',
        gkAnimTimer: 0,
        contactLeanTimer: 0,
        contactLeanDir: 0,
        stunTimer: 0,
        staggerTimer: 0,
        bicycleTimer: 0,
        acrobaticKind: 'NONE',
        headerTimer: 0,
        standingTackleTimer: 0,
        blitzAnimTimer: 0,
        crossAnimTimer: 0,
        doubleTouchTimer: 0,
        raiseHand: false,
        yellowCards: 0,
        sentOff: false,
        touchCooldown: 0,
        rig,
      });
    });

    // Away team (attacks right -> left, -X) uses the chosen real club's actual star roster!
    const awayRoster = this.settings.awayTeamId
      ? buildClubRoster(getTeamById(this.settings.awayTeamId), roles)
      : AWAY_SQUAD_11;

    formation.forEach((slot, idx) => {
      const profile = awayRoster[idx] ?? AWAY_SQUAD_11[0];
      const isGK = slot.role === 'GK';
      const rig = buildPlayerRig(profile, this.awayKit, isGK, idx === 1, this.shadowTex, this.maxAnisotropy);
      this.playersGroup.add(rig.root);
      const awayPers = buildPlayerPersonality(profile);
      this.players.push({
        id: `away_${idx}`,
        profile,
        personality: awayPers,
        brain: buildPlayerAIBrain(profile, awayPers),
        team: 'away',
        slotIndex: idx,
        isGK,
        homeNx: -slot.nx,
        homeNz: -slot.nz,
        x: -slot.nx * this.spec.halfL,
        z: -slot.nz * this.spec.halfW,
        vx: 0,
        vz: 0,
        yaw: -Math.PI / 2,
        targetYaw: -Math.PI / 2,
        stamina: 100,
        animPhase: Math.random() * Math.PI * 2,
        kickAnimTimer: 0,
        kickFoot: profile.preferredFoot === 'L' ? -1 : 1,
        slideTimer: 0,
        skillTimer: 0,
        skillType: 'NONE',
        diveTimer: 0,
        diveDir: 0,
        gkAnim: 'NONE',
        gkAnimTimer: 0,
        contactLeanTimer: 0,
        contactLeanDir: 0,
        stunTimer: 0,
        staggerTimer: 0,
        bicycleTimer: 0,
        acrobaticKind: 'NONE',
        headerTimer: 0,
        standingTackleTimer: 0,
        blitzAnimTimer: 0,
        crossAnimTimer: 0,
        doubleTouchTimer: 0,
        raiseHand: false,
        yellowCards: 0,
        sentOff: false,
        touchCooldown: 0,
        rig,
      });
    });

    this.activeHumanPlayer = this.players.find((p) => p.team === 'home' && !p.isGK) ?? this.players[0];
    this.awayHumanPlayer = this.players.find((p) => p.team === 'away' && !p.isGK) ?? null;
  }

  private placeKickoffPositions(kickoffTeam: TeamSide): void {
    this.ball.x = 0;
    this.ball.y = BALL_RADIUS;
    this.ball.z = 0;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.spinX = 0;
    this.ball.spinY = 0;
    this.ball.spinZ = 0;
    this.ball.topspin = 0;
    this.ball.owner = null;
    this.ball.inFlightPass = false;
    this.ball.intendedReceiver = null;
    this.ball.passLockTimer = 0;
    this.cornerActiveFlight = false;
    this.freeKickWall = [];
    this.setPieceTeam = kickoffTeam;
    this.setPieceThrower = null;
    this.setPieceSpot = { x: 0, z: 0 };
    this.chargeType = 'NONE';
    this.chargePower = 0;
    this.prevPassHeld = false;
    this.prevThroughHeld = false;
    this.prevCrossHeld = false;
    this.prevShootHeld = false;

    for (const p of this.players) {
      const homeBaseX = p.homeNx * this.spec.halfL;
      const homeBaseZ = p.homeNz * this.spec.halfW;
      // Keep everyone cleanly in own half for kickoff
      if (p.team === 'home') {
        p.x = Math.min(-2.6, homeBaseX);
        p.z = homeBaseZ;
        p.yaw = Math.PI / 2;
        p.targetYaw = Math.PI / 2;
      } else {
        p.x = Math.max(2.6, homeBaseX);
        p.z = homeBaseZ;
        p.yaw = -Math.PI / 2;
        p.targetYaw = -Math.PI / 2;
      }
      // Keep non-kicking opponents outside the 9.15m center circle
      if (p.team !== kickoffTeam) {
        const dCenter = Math.hypot(p.x, p.z);
        if (dCenter < 9.4) {
          p.x = (p.team === 'home' ? -1 : 1) * Math.max(9.4, Math.abs(p.x));
        }
      }
      p.vx = 0;
      p.vz = 0;
      p.slideTimer = 0;
      p.skillTimer = 0;
      p.skillType = 'NONE';
      p.diveTimer = 0;
      p.stunTimer = 0;
      p.staggerTimer = 0;
      p.bicycleTimer = 0;
      p.headerTimer = 0;
      p.raiseHand = false;
      p.touchCooldown = 0;
      p.rig.powerSprite.visible = false;
    }

    // Place striker right beside kickoff spot
    const kickoffCandidates = this.players
      .filter((p) => p.team === kickoffTeam && !p.isGK && !p.sentOff)
      .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
    const taker = kickoffCandidates[0];
    if (taker) {
      taker.x = kickoffTeam === 'home' ? -0.78 : 0.78;
      taker.z = 0;
      taker.targetYaw = kickoffTeam === 'home' ? Math.PI / 2 : -Math.PI / 2;
      taker.yaw = taker.targetYaw;
      this.setPieceThrower = taker;
      if (kickoffTeam === 'home') {
        this.activeHumanPlayer = taker;
      }
    }
    // Guarantee a clean, reliable short kickoff support teammate behind center spot
    const support = kickoffCandidates[1];
    if (support) {
      support.x = kickoffTeam === 'home' ? -6.5 : 6.5;
      support.z = 2.8;
      support.targetYaw = Math.atan2(-support.x, -support.z);
      support.yaw = support.targetYaw;
    }
    this.phaseTimer = kickoffTeam === 'home' ? 0 : 0.92;
  }

  // ---- PUBLIC API FOR REACT SHELL ----
  public updateSave(nextSave: SaveData): void {
    const needsRebuild =
      nextSave.settings.mode !== this.settings.mode ||
      nextSave.settings.weather !== this.settings.weather ||
      nextSave.settings.stadiumId !== this.settings.stadiumId ||
      nextSave.settings.formation11 !== this.settings.formation11 ||
      nextSave.settings.homeTeamId !== this.settings.homeTeamId ||
      nextSave.settings.awayTeamId !== this.settings.awayTeamId ||
      Boolean(nextSave.settings.homeUseClubSquad) !== Boolean(this.settings.homeUseClubSquad) ||
      nextSave.lineup11Ids.join(',') !== this.saveSnapshot.lineup11Ids.join(',');

    this.saveSnapshot = nextSave;
    this.settings = { ...nextSave.settings, mode: '11v11' };
    this.audio.configure(
      this.settings.soundEnabled,
      this.settings.soundVolume,
      this.settings.crowdChantsEnabled ?? true,
    );
    this.commentator.configure(this.settings.commentaryEnabled, this.settings.language);
    const quality = this.settings.graphicsQuality ?? 'AUTO';
    const nextRatio = this.fpsGovernor.configure(quality, this.isSoftwareGl);
    this.renderer.setPixelRatio(nextRatio);
    this.applyGraphicsTierVisuals();

    if (needsRebuild) {
      this.rebuildWorld();
    }
    this.emitSnapshot();
  }

  public configureLanMatch(role: 'HOST' | 'GUEST' | null, roomCode?: string): void {
    for (const unsub of this.lanUnsubs) unsub();
    this.lanUnsubs = [];
    if (this.lanChannel) {
      this.lanChannel.close();
      this.lanChannel = null;
    }
    this.lanRole = role;
    this.lanRoomCode = roomCode ? roomCode.trim().toUpperCase() : '';
    this.lanPeerLeft = false;
    this.remoteGuestInput = null;
    this.p2ChargePower = 0;
    this.p2ChargingType = 'NONE';
    if (!role || !this.lanRoomCode) return;

    const applyHostState = (st: Record<string, unknown>) => {
      if (this.lanRole !== 'GUEST') return;
      if (typeof st.homeScore === 'number') this.stats.homeScore = st.homeScore;
      if (typeof st.awayScore === 'number') this.stats.awayScore = st.awayScore;
      if (typeof st.clockSeconds === 'number') this.clockSeconds = st.clockSeconds;
      if (typeof st.half === 'number' && (st.half === 1 || st.half === 2)) this.half = st.half;
      if (st.setPieceTeam === 'home' || st.setPieceTeam === 'away' || st.setPieceTeam === null) {
        this.setPieceTeam = st.setPieceTeam;
      }
      if (typeof st.phase === 'string') {
        const nextPhase = st.phase as MatchPhase;
        if (nextPhase !== this.phase) {
          this.phase = nextPhase;
          if (nextPhase === 'GOAL_CELEBRATION') {
            this.phaseTimer = this.celebrationDuration;
            this.goalShake = 0.72;
            this.audio.playGoalRoar();
          } else if (nextPhase === 'HALFTIME' || nextPhase === 'FULLTIME') {
            this.audio.playWhistle('long');
          }
        }
      }
      if (typeof st.lastEventText === 'string') this.lastEventText = st.lastEventText;
      if (typeof st.lastScorerName === 'string') this.lastScorerName = st.lastScorerName;
      if (st.lastScorerTeam === 'home' || st.lastScorerTeam === 'away' || st.lastScorerTeam === null) {
        this.lastScorerTeam = st.lastScorerTeam;
      }
      if (typeof st.lastShotKmh === 'number') this.lastShotKmh = st.lastShotKmh;
      if (typeof st.activeSkillLabel === 'string') this.activeSkillLabel = st.activeSkillLabel;
      if (st.stats && typeof st.stats === 'object') {
        this.stats = { ...this.stats, ...(st.stats as Partial<MatchStats>) };
      }
      if (st.ball && typeof st.ball === 'object') {
        const b = st.ball as { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number };
        const snapDist = Math.hypot(b.x - this.ball.x, b.z - this.ball.z);
        const alpha = snapDist > 8 ? 1.0 : 0.62;
        this.ball.x = THREE.MathUtils.lerp(this.ball.x, b.x, alpha);
        this.ball.y = THREE.MathUtils.lerp(this.ball.y, b.y, alpha);
        this.ball.z = THREE.MathUtils.lerp(this.ball.z, b.z, alpha);
        if (typeof b.vx === 'number') this.ball.vx = b.vx;
        if (typeof b.vy === 'number') this.ball.vy = b.vy;
        if (typeof b.vz === 'number') this.ball.vz = b.vz;
        this.ball.owner = null;
      }
      if (Array.isArray(st.players)) {
        for (const rawP of st.players) {
          const sp = rawP as {
            id: string;
            x: number;
            z: number;
            yaw: number;
            vx?: number;
            vz?: number;
            sta?: number;
            k?: number;
            sl?: number;
            dv?: number;
          };
          const local = this.players.find((pl) => pl.id === sp.id);
          if (local) {
            const dist = Math.hypot(sp.x - local.x, sp.z - local.z);
            const alpha = dist > 6 ? 1.0 : 0.62;
            local.x = THREE.MathUtils.lerp(local.x, sp.x, alpha);
            local.z = THREE.MathUtils.lerp(local.z, sp.z, alpha);
            local.yaw = lerpAngle(local.yaw, sp.yaw, alpha);
            local.targetYaw = local.yaw;
            if (typeof sp.vx === 'number') local.vx = sp.vx;
            if (typeof sp.vz === 'number') local.vz = sp.vz;
            if (typeof sp.sta === 'number') local.stamina = sp.sta;
            if (typeof sp.k === 'number' && sp.k > 0) local.kickAnimTimer = sp.k;
            if (typeof sp.sl === 'number' && sp.sl > 0) local.slideTimer = sp.sl;
            if (typeof sp.dv === 'number' && sp.dv > 0) local.diveTimer = sp.dv;
            if (st.ownerId && st.ownerId === local.id) {
              this.ball.owner = local;
            }
            if (st.awayActiveId && st.awayActiveId === local.id) {
              this.awayHumanPlayer = local;
              this.activeHumanPlayer = local;
            }
          }
        }
      }
    };

    // 1. Primary: real WebSocket server sync (works across different devices & networks!)
    friendMatchClient.connect();
    this.lanUnsubs.push(
      friendMatchClient.on('guestInput', (payload) => {
        if (this.lanRole === 'HOST') this.remoteGuestInput = payload;
      }),
      friendMatchClient.on('hostState', (payload) => {
        applyHostState(payload);
      }),
      friendMatchClient.on('peerLeft', () => {
        this.lanPeerLeft = true;
        this.lastEventText =
          this.settings.language === 'ar' ? 'انقطع اتصال المنافس' : 'Opponent disconnected';
        this.emitSnapshot();
      }),
    );

    // 2. Fallback: local same-browser BroadcastChannel sync if WS isn't connected
    if (typeof BroadcastChannel !== 'undefined') {
      this.lanChannel = new BroadcastChannel(`propitch_room_${this.lanRoomCode}`);
      this.lanChannel.onmessage = (ev) => {
        if (friendMatchClient.isOpen()) return;
        const msg = ev.data;
        if (!msg) return;
        if (this.lanRole === 'HOST' && msg.type === 'GUEST_INPUT') {
          this.remoteGuestInput = msg.payload as RemoteGuestInput;
        } else if (this.lanRole === 'GUEST' && msg.type === 'HOST_STATE' && msg.payload) {
          applyHostState(msg.payload as Record<string, unknown>);
        }
      };
    }
  }

  public startNewMatch(
    modeOverride?: GameSettings['mode'],
    context: MatchContextType = 'FRIENDLY',
    difficultyOverride?: DifficultyLevel,
  ): void {
    this.audio.unlock();
    this.commentator.unlock();
    this.matchContext = context;
    if (difficultyOverride) {
      this.settings.difficulty = difficultyOverride;
    }
    if (modeOverride) {
      this.settings.mode = '11v11';
      this.saveSnapshot.settings.mode = '11v11';
    }
    this.spawnTeams();
    if (this.settings.camera === 'FIRST_PERSON') {
      this.settings.camera = 'BROADCAST';
    }
    this.lastCardEvent = null;
    this.cardEventTimer = 0;
    this.victoryFireworksTimer = 0;

    this.stats = this.emptyStats();
    this.half = 1;
    this.clockSeconds = 0;
    this.paused = false;
    this.coinsAwarded = 0;
    this.bonusCoinsEarned = 0;
    this.challengeIdx = 0;
    this.challengeCompleted = false;
    this.challengeDoneCount = 0;
    this.rainbowCount = 0;
    this.arcadeOrbActive = false;
    if (this.arcadeOrbGroup) this.arcadeOrbGroup.visible = false;
    this.arcadeOrbCooldown = 9;
    this.arcadeTurboTimer = 0;
    this.arcadeTurboPlayerId = null;
    this.arcadeSuperShotTeam = null;
    this.lastScorerName = '';
    this.lastScorerTeam = null;
    this.lastScorerPlayer = null;
    this.activeSkillLabel = '';
    this.activeSkillTimer = 0;
    this.hotFormPlayerId = null;
    this.hotFormTimer = 0;
    this.oneTwoRunnerId = null;
    this.oneTwoTimer = 0;
    this.knockOnCooldown = 0;
    this.slowMoTimer = 0;
    this.offsideTrapTimer = 0;
    this.arcade = createArcadeMatchState();
    this.lastOffsideSnapshot = null;
    this.offsideLineTimer = 0;
    this.offsideLineMesh.visible = false;
    this.subsRemaining = 5;
    this.subbedOutIds.clear();
    this.addedMinutes = 0;
    this.stoppageAccumSec = 0;
    this.highlights = [];
    this.highlightSeq = 0;
    this.counterAttackTimer = 0;
    this.counterAttackTeam = null;
    this.lastEventText = this.settings.language === 'ar' ? 'دخول الفريقين إلى أرض الملعب' : 'Team Walkout';
    this.placeKickoffPositions('home');
    // Line up both teams side-by-side along the midfield line facing main stand (-Z -> +Z camera)
    const homeTeam = this.players.filter((pl) => pl.team === 'home');
    const awayTeam = this.players.filter((pl) => pl.team === 'away');
    const stepX = this.spec.mode === '11v11' ? 1.55 : 2.1;
    homeTeam.forEach((pl, i) => {
      pl.x = -1.6 - i * stepX;
      pl.z = -1.0;
      pl.yaw = 0;
      pl.targetYaw = 0;
    });
    awayTeam.forEach((pl, i) => {
      pl.x = 1.6 + i * stepX;
      pl.z = -1.0;
      pl.yaw = 0;
      pl.targetYaw = 0;
    });
    this.phase = 'INTRO_CINEMATIC';
    this.phaseTimer = this.introDuration;
    this.lockerRoomPositioned = false;
    if (this.lockerRoom) {
      this.lockerRoom.group.visible = true;
    }
    triggerTifoEntrance(this.tifoRig, 8.2, this.homeKit.primary, this.awayKit.primary);
    this.commentator.say('KICKOFF');
    this.audio.playWhistle('short');
    this.emitSnapshot();
  }

  public skipIntro(): void {
    if (this.phase !== 'INTRO_CINEMATIC') return;
    if (this.lockerRoom) this.lockerRoom.group.visible = false;
    this.lockerRoomPositioned = false;
    this.placeKickoffPositions('home');
    this.phase = 'KICKOFF';
    this.phaseTimer = 0.65;
    this.lastEventText = this.settings.language === 'ar' ? 'انطلاق الشوط الأول' : 'Kickoff — 1st Half';
    this.audio.playUiClick();
    this.emitSnapshot();
  }

  public startTraining(drill: TrainingDrill = 'FREE_PLAY'): void {
    this.audio.unlock();
    this.commentator.unlock();
    this.matchContext = 'TRAINING';
    this.trainingDrill = drill;
    this.trainingStats = {
      attempts: 0,
      goals: 0,
      saved: 0,
      missed: 0,
      streak: 0,
      bestStreak: 0,
      passesCompleted: 0,
    };
    this.trainingResetTimer = 0;
    this.trainingShotActive = false;
    this.stats = this.emptyStats();
    this.half = 1;
    this.clockSeconds = 0;
    this.paused = false;
    this.coinsAwarded = 0;
    this.lastScorerName = '';
    this.lastScorerTeam = null;
    this.lastScorerPlayer = null;
    this.activeSkillLabel = '';
    this.activeSkillTimer = 0;
    this.hotFormPlayerId = null;
    this.hotFormTimer = 0;
    this.oneTwoRunnerId = null;
    this.oneTwoTimer = 0;
    this.knockOnCooldown = 0;
    this.slowMoTimer = 0;
    this.offsideTrapTimer = 0;
    this.arcade = createArcadeMatchState();
    this.lastOffsideSnapshot = null;
    this.offsideLineTimer = 0;
    this.offsideLineMesh.visible = false;
    this.spawnTeams();
    this.setupTrainingDrill(drill);
    this.emitSnapshot();
  }

  public setTrainingDrill(drill: TrainingDrill): void {
    this.trainingDrill = drill;
    this.setupTrainingDrill(drill);
    this.audio.playUiClick();
    this.emitSnapshot();
  }

  public resetTrainingDrill(): void {
    this.setupTrainingDrill(this.trainingDrill);
    this.audio.playUiClick();
    this.emitSnapshot();
  }

  private setupTrainingDrill(drill: TrainingDrill): void {
    this.trainingResetTimer = 0;
    this.trainingShotActive = false;
    this.cornerActiveFlight = false;
    this.chargeType = 'NONE';
    this.chargePower = 0;
    this.setPieceTeam = null;
    this.setPieceThrower = null;
    this.ball.owner = null;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.spinY = 0;
    this.ball.topspin = 0;
    this.ball.inFlightPass = false;
    this.ball.intendedReceiver = null;
    this.ball.lastShotBy = null;
    this.ball.lastTouchTeam = 'home';
    this.aimLine.visible = false;
    this.aimRing.visible = false;
    this.aimArrowHead.visible = false;
    this.receiverRing.visible = false;
    this.offsideLineMesh.visible = false;

    const homeOutfield = this.players.filter((p) => p.team === 'home' && !p.isGK);
    const awayOutfield = this.players.filter((p) => p.team === 'away' && !p.isGK);
    const homeGK = this.players.find((p) => p.team === 'home' && p.isGK);
    const awayGK = this.players.find((p) => p.team === 'away' && p.isGK);

    // Clear velocities/timers and default all home players visible
    for (const p of this.players) {
      p.vx = 0;
      p.vz = 0;
      p.stamina = 100;
      p.stunTimer = 0;
      p.staggerTimer = 0;
      p.slideTimer = 0;
      p.diveTimer = 0;
      p.kickAnimTimer = 0;
      p.touchCooldown = 0;
      p.sentOff = false;
      p.raiseHand = false;
      p.rig.root.visible = true;
    }

    if (homeGK) {
      homeGK.x = -this.spec.halfL + 3;
      homeGK.z = 0;
      homeGK.yaw = Math.PI / 2;
      homeGK.targetYaw = Math.PI / 2;
      if (drill !== 'FREE_PLAY') homeGK.rig.root.visible = false;
    }

    if (awayGK) {
      awayGK.x = this.spec.halfL - 1.8;
      awayGK.z = 0;
      awayGK.yaw = -Math.PI / 2;
      awayGK.targetYaw = -Math.PI / 2;
    }

    const shooter = homeOutfield.find((p) => p.profile.position === 'ST') ?? homeOutfield[homeOutfield.length - 1] ?? homeOutfield[0];

    if (drill === 'FREE_PLAY') {
      // Full home attack squad + light away backline (GK + up to 2 defenders)
      homeOutfield.forEach((p, idx) => {
        p.x = Math.max(-4, -2 + (idx % 3) * 9);
        p.z = ((idx % 4) - 1.5) * 8.5;
        p.yaw = Math.PI / 2;
        p.targetYaw = Math.PI / 2;
      });
      awayOutfield.forEach((p, idx) => {
        if (idx < 2) {
          p.x = this.spec.halfL - 16 - idx * 7;
          p.z = idx === 0 ? -5 : 6;
          p.yaw = -Math.PI / 2;
        } else {
          p.rig.root.visible = false;
          p.x = -this.spec.halfL + 4;
          p.z = -this.spec.halfW + 4;
        }
      });
      if (shooter) {
        shooter.x = 6;
        shooter.z = 0;
        this.ball.x = shooter.x + 0.6;
        this.ball.y = BALL_RADIUS;
        this.ball.z = shooter.z;
        this.ball.owner = shooter;
        this.activeHumanPlayer = shooter;
      }
      this.phase = 'PLAYING';
      return;
    }

    if (drill === 'SHOOTING') {
      // Shooter at prime range outside the box with 1 support mate + 1 chasing defender + GK
      homeOutfield.forEach((p) => {
        if (p === shooter) {
          p.x = this.spec.halfL - 19.5;
          p.z = (Math.random() - 0.5) * 9.0;
          p.yaw = Math.atan2(this.spec.halfL - p.x, -p.z);
          p.targetYaw = p.yaw;
        } else {
          p.rig.root.visible = false;
          p.x = -12;
          p.z = -12;
        }
      });
      awayOutfield.forEach((p, idx) => {
        if (idx === 0) {
          p.x = this.spec.halfL - 12.5;
          p.z = -5.5;
          p.yaw = -Math.PI / 2;
        } else {
          p.rig.root.visible = false;
          p.x = -this.spec.halfL + 4;
          p.z = -this.spec.halfW + 4;
        }
      });
      if (shooter) {
        this.ball.x = shooter.x + 0.55;
        this.ball.y = BALL_RADIUS;
        this.ball.z = shooter.z;
        this.ball.owner = shooter;
        this.activeHumanPlayer = shooter;
      }
      this.phase = 'PLAYING';
      return;
    }

    if (drill === 'FREE_KICKS') {
      // Set ball 22.5m out with a real 3-man defensive wall + GK using the playable FREE_KICK phase
      const fkZ = (Math.random() < 0.5 ? -1 : 1) * (1.8 + Math.random() * 5.2);
      const fkX = this.spec.halfL - 22.5;
      homeOutfield.forEach((p) => {
        if (p === shooter) {
          p.rig.root.visible = true;
        } else {
          p.rig.root.visible = false;
          p.x = -12;
          p.z = -12;
        }
      });
      awayOutfield.forEach((p, idx) => {
        if (idx < 3) {
          p.rig.root.visible = true;
        } else {
          p.rig.root.visible = false;
          p.x = -this.spec.halfL + 4;
          p.z = -this.spec.halfW + 4;
        }
      });
      if (awayGK) {
        awayGK.x = this.spec.halfL - 0.95;
        awayGK.z = clamp(-fkZ * 0.22, -this.spec.goalWidth * 0.3, this.spec.goalWidth * 0.3);
        awayGK.vx = 0;
        awayGK.vz = 0;
        awayGK.yaw = Math.atan2(fkX - awayGK.x, fkZ - awayGK.z);
      }
      this.setupFreeKick('home', fkX, fkZ, shooter ?? undefined);
      this.phase = 'FREE_KICK';
      this.setPieceTeam = 'home';
      this.lastEventText = this.settings.language === 'ar' ? 'ضربة حرة — وجّه وسدد فوق الحائط' : 'Free Kick — Aim & Curve Over Wall';
      return;
    }

    if (drill === 'PENALTIES') {
      const penX = this.spec.halfL - this.spec.penaltySpot;
      homeOutfield.forEach((p) => {
        if (p === shooter) {
          p.x = penX - 0.75;
          p.z = 0;
          p.yaw = Math.PI / 2;
          p.targetYaw = Math.PI / 2;
        } else {
          p.rig.root.visible = false;
          p.x = -12;
          p.z = -12;
        }
      });
      awayOutfield.forEach((p) => {
        p.rig.root.visible = false;
        p.x = -this.spec.halfL + 4;
        p.z = -this.spec.halfW + 4;
      });
      if (awayGK) {
        awayGK.x = this.spec.halfL - 0.6;
        awayGK.z = 0;
      }
      if (shooter) {
        this.ball.x = penX;
        this.ball.y = BALL_RADIUS;
        this.ball.z = 0;
        this.ball.vx = 0;
        this.ball.vy = 0;
        this.ball.vz = 0;
        this.ball.owner = null;
        this.activeHumanPlayer = shooter;
        this.setPieceThrower = shooter;
      }
      this.setPieceTeam = 'home';
      this.setPieceSpot = { x: penX, z: 0 };
      this.freeKickAimZ = 0;
      this.freeKickElev = 0.05;
      this.freeKickCurve = 0;
      this.penaltyAimY = 1.45;
      this.chargeType = 'NONE';
      this.chargePower = 0;
      this.phase = 'PENALTY';
      this.lastEventText =
        this.settings.language === 'ar'
          ? 'ركلة جزاء — اسحب الشريط الأزرق لأعلى/أسفل/يمين/يسار'
          : 'Penalty — Aim blue bar & swipe up/down';
      return;
    }

    // CORNERS drill — instant reusable corner setup on the attacking right/left side
    const zSide: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    awayOutfield.forEach((p) => { p.rig.root.visible = true; });
    this.triggerEndlineRestart('CORNER', 'home', 1, zSide);
  }

  public returnToMenu(): void {
    this.paused = false;
    this.phase = 'MENU_SHOWCASE';
    this.chargeType = 'NONE';
    this.chargePower = 0;
    this.aimLine.visible = false;
    this.aimRing.visible = false;
    this.receiverRing.visible = false;
    this.offsideLineMesh.visible = false;
    this.commentator.clear();
    for (const p of this.players) {
      p.rig.root.visible = true;
    }
    this.placeKickoffPositions('home');
    this.emitSnapshot();
  }

  public togglePause(): void {
    if (this.phase === 'MENU_SHOWCASE' || this.phase === 'FULLTIME') return;
    this.paused = !this.paused;
    this.audio.playUiClick();
    this.emitSnapshot();
  }

  public startSecondHalf(): void {
    if (this.phase !== 'HALFTIME') return;
    this.half = 2;
    this.clockSeconds = 2700;
    this.addedMinutes = 0;
    this.stoppageAccumSec = 0;
    this.placeKickoffPositions('away');
    this.phase = 'KICKOFF';
    this.phaseTimer = 1.1;
    this.lastEventText = this.settings.language === 'ar' ? 'بداية الشوط الثاني' : 'Kickoff — 2nd Half';
    this.audio.playWhistle('short');
    this.emitSnapshot();
  }

  public cycleCamera(): void {
    const order: GameSettings['camera'][] = [
      'FIRST_PERSON',
      'BROADCAST',
      'WIDE',
      'DYNAMIC',
      'CLOSE',
      'TACTICAL',
    ];
    const nextIdx = (order.indexOf(this.settings.camera) + 1) % order.length;
    this.settings.camera = order[nextIdx];
    this.audio.playUiClick();
    if (this.settings.camera === 'FIRST_PERSON') {
      this.commentator.say('FPV_MODE');
    }
    this.emitSnapshot();
  }

  public setCameraPreset(preset: GameSettings['camera']): void {
    this.settings.camera = preset;
    this.audio.playUiClick();
    if (preset === 'FIRST_PERSON') {
      this.commentator.say('FPV_MODE');
    }
    this.emitSnapshot();
  }

  public previewCommentary(): void {
    this.audio.unlock();
    this.commentator.unlock();
    this.audio.playGoalRoar();
    this.commentator.previewVoice();
  }

  public setTacticStyle(style: TacticStyle): void {
    this.settings.tacticStyle = style;
    const labelsAr: Record<TacticStyle, string> = {
      BALANCED: 'تكتيك: متوازن',
      HIGH_PRESS: 'تكتيك: ضغط عالي',
      COUNTER: 'تكتيك: مرتدة سريعة',
      TIKI_TAKA: 'تكتيك: تيكي تاكا',
    };
    const labelsEn: Record<TacticStyle, string> = {
      BALANCED: 'TACTIC: BALANCED',
      HIGH_PRESS: 'TACTIC: HIGH PRESS',
      COUNTER: 'TACTIC: COUNTER',
      TIKI_TAKA: 'TACTIC: TIKI-TAKA',
    };
    this.activeSkillLabel = this.settings.language === 'ar' ? labelsAr[style] : labelsEn[style];
    this.activeSkillTimer = 1.15;
    this.audio.playUiClick();
    this.emitSnapshot();
  }

  public cycleTactic(): void {
    const order: TacticStyle[] = ['BALANCED', 'HIGH_PRESS', 'COUNTER', 'TIKI_TAKA'];
    const cur = this.settings.tacticStyle ?? 'BALANCED';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    this.setTacticStyle(next);
  }

  public cycleMentality(): void {
    const order: TacticMentality[] = ['DEFENSIVE', 'BALANCED', 'ATTACKING'];
    const next = order[(order.indexOf(this.tacticMentality) + 1) % order.length];
    this.tacticMentality = next;
    const labelsAr: Record<TacticMentality, string> = {
      DEFENSIVE: 'العقلية: دفاعية',
      BALANCED: 'العقلية: متوازنة',
      ATTACKING: 'العقلية: هجومية',
    };
    const labelsEn: Record<TacticMentality, string> = {
      DEFENSIVE: 'MENTALITY: DEFENSIVE',
      BALANCED: 'MENTALITY: BALANCED',
      ATTACKING: 'MENTALITY: ATTACKING',
    };
    this.activeSkillLabel = this.settings.language === 'ar' ? labelsAr[next] : labelsEn[next];
    this.activeSkillTimer = 1.1;
    this.audio.playUiClick();
    this.emitSnapshot();
  }

  public setVirtualInput(patch: Partial<VirtualInputState>): void {
    this.audio.unlock();
    Object.assign(this.virtualInput, patch);
  }

  /** Allows a wireless phone P2 gamepad to control Player 2 in LOCAL_MP on the same screen */
  public setExternalP2Input(input: RemoteGuestInput | null): void {
    this.remoteGuestInput = input;
  }

  /** Public convenience wrapper for mobile pads & HUD buttons */
  public triggerSkillMove(): void {
    this.triggerSkill();
  }

  /** Public convenience wrapper for switching active defender/player */
  public triggerSwitchPlayer(): void {
    this.switchActivePlayer();
  }

  public getMatchLineup(): Array<{
    slotIndex: number;
    id: string;
    profile: PlayerProfile;
    stamina: number;
    isGK: boolean;
    role: string;
    yellowCards: number;
    sentOff: boolean;
  }> {
    const formation = FORMATIONS_11[this.settings.formation11];
    return this.players
      .filter((p) => p.team === 'home')
      .sort((a, b) => a.slotIndex - b.slotIndex)
      .map((p) => ({
        slotIndex: p.slotIndex,
        id: p.profile.id,
        profile: p.profile,
        stamina: Math.round(p.stamina),
        isGK: p.isGK,
        role: formation[p.slotIndex]?.role ?? p.profile.position,
        yellowCards: p.yellowCards,
        sentOff: p.sentOff,
      }));
  }

  public getBenchPlayers(): PlayerProfile[] {
    const onPitchIds = new Set(this.players.filter((p) => p.team === 'home').map((p) => p.profile.id));
    return this.saveSnapshot.ownedPlayerIds
      .filter((id) => !onPitchIds.has(id) && !this.subbedOutIds.has(id))
      .map((id) => getEffectivePlayer(getPlayerById(id), this.saveSnapshot.playerLevels[id] ?? 1))
      .sort((a, b) => b.ovr - a.ovr);
  }

  public getSubsRemaining(): number {
    return this.subsRemaining;
  }

  public makeSubstitution(slotIndex: number, reserveId: string): boolean {
    if (this.subsRemaining <= 0) return false;
    const target = this.players.find((p) => p.team === 'home' && p.slotIndex === slotIndex);
    // FIFA Law 3: A sent-off (Red Card) player CANNOT be substituted!
    if (!target || target.sentOff) return false;
    const onPitchIds = new Set(this.players.filter((p) => p.team === 'home').map((p) => p.profile.id));
    if (onPitchIds.has(reserveId)) return false;

    const oldId = target.profile.id;
    this.subbedOutIds.add(oldId);

    const baseProfile = getEffectivePlayer(getPlayerById(reserveId), this.saveSnapshot.playerLevels[reserveId] ?? 1);
    const boost = this.teamChemistryBonus;
    const bump = (v: number) => Math.min(99, v + boost);
    const freshProfile: PlayerProfile =
      boost > 0
        ? {
            ...baseProfile,
            ovr: bump(baseProfile.ovr),
            attrs: {
              pac: bump(baseProfile.attrs.pac),
              acc: bump(baseProfile.attrs.acc),
              sho: bump(baseProfile.attrs.sho),
              pas: bump(baseProfile.attrs.pas),
              dri: bump(baseProfile.attrs.dri),
              def: bump(baseProfile.attrs.def),
              phy: bump(baseProfile.attrs.phy),
              sta: bump(baseProfile.attrs.sta),
              cur: bump(baseProfile.attrs.cur),
              pos: bump(baseProfile.attrs.pos),
            },
          }
        : baseProfile;

    // Replace 3D rig directly at the exact pitch coordinates
    const prevX = target.x;
    const prevZ = target.z;
    const prevYaw = target.yaw;
    this.playersGroup.remove(target.rig.root);
    const newRig = buildPlayerRig(freshProfile, this.homeKit, target.isGK, false, this.shadowTex, this.maxAnisotropy);
    newRig.root.position.set(prevX, 0, prevZ);
    newRig.root.rotation.y = prevYaw;
    this.playersGroup.add(newRig.root);

    target.profile = freshProfile;
    const subPers = buildPlayerPersonality(freshProfile);
    target.personality = subPers;
    target.brain = buildPlayerAIBrain(freshProfile, subPers);
    target.rig = newRig;
    target.stamina = 100;
    target.kickFoot = freshProfile.preferredFoot === 'L' ? -1 : 1;
    target.touchCooldown = 0.08;
    target.stunTimer = 0;
    target.staggerTimer = 0;

    // Recalculate team chemistry live
    const formation = FORMATIONS_11[this.settings.formation11];
    const homeNow = this.players
      .filter((p) => p.team === 'home')
      .sort((a, b) => a.slotIndex - b.slotIndex)
      .map((p) => p.profile);
    const chem = computeTeamChemistry(homeNow, formation, this.settings.coachId);
    this.teamChemistry = chem.score;
    this.teamChemistryBonus = chem.ovrBonus;

    this.subsRemaining--;
    this.lastEventText =
      this.settings.language === 'ar'
        ? `تبديل: دخول ${freshProfile.nameAr}`
        : `SUB: ${freshProfile.name} ON`;
    this.audio.playWhistle('short');
    this.emitSnapshot();
    return true;
  }

  public setTacticalInstructions(
    patch: Partial<Pick<GameSettings, 'tacticRunsBehind' | 'tacticQuickCounter' | 'tacticLongShotDefense' | 'coachId'>>,
  ): void {
    Object.assign(this.settings, patch);
    if (patch.coachId) {
      const formation = FORMATIONS_11[this.settings.formation11];
      const homeNow = this.players
        .filter((p) => p.team === 'home')
        .sort((a, b) => a.slotIndex - b.slotIndex)
        .map((p) => p.profile);
      const chem = computeTeamChemistry(homeNow, formation, this.settings.coachId);
      this.teamChemistry = chem.score;
      this.teamChemistryBonus = chem.ovrBonus;
    }
    this.emitSnapshot();
  }

  public triggerSkill(): void {
    this.audio.unlock();
    this.virtualInput.skillQueued = true;
  }

  public triggerRainbowFlick(): void {
    this.audio.unlock();
    this.rainbowQueued = true;
    this.rainbowCount++;
    this.checkMiniChallenges();
  }

  /** Instant Fake Shot feint (فيك شوت) — fools nearby defenders with a crisp shot-cancel animation! */
  public triggerFakeShot(): void {
    this.audio.unlock();
    this.fakeShotQueued = true;
  }

  /** Triggers an epic Ultra Tifo + Pyrotechnic Smoke Flare Entrance on demand (نظام دخلات). */
  public triggerTifoShow(): void {
    this.audio.unlock();
    triggerTifoEntrance(this.tifoRig, 5.8, this.homeKit.primary, this.awayKit.primary);
    this.audio.setCrowdExcitement(0.96);
    this.triggerCrowdWave();
    this.activeSkillLabel =
      this.settings.language === 'ar' ? 'دخلة الجماهير · تيفو!' : 'ULTRA TIFO ENTRANCE!';
    this.activeSkillTimer = 1.65;
    this.emitSnapshot();
  }

  /** Manual Goalkeeper Sweeper Rush-Out toggle/hold. */
  public setGkRushHeld(held: boolean): void {
    this.audio.unlock();
    this.virtualInput.gkRushHeld = held;
  }

  /** Lets the player pick their scorer's live 3D goal celebration during GOAL_CELEBRATION! */
  public setCelebrationStyle(style: typeof this.celebrationStyle): void {
    this.celebrationStyle = style;
    this.audio.unlock();
    this.audio.playSkillWhoosh();
    if (this.lastScorerPlayer) {
      this.spawnBurst(this.lastScorerPlayer.x, 1.35, this.lastScorerPlayer.z, 12, 0xfacc15, 5.5, 4.0, 0.7, 1.0);
    }
    this.emitSnapshot();
  }

  /** Manually ignite Team Fire surge when momentum >= 65% for explosive speed, shots & stamina! */
  public triggerTeamFire(): void {
    if (this.phase !== 'PLAYING') return;
    if (this.arcade.homeFireTimer > 0 || this.arcade.homeMomentum < 65) return;
    this.audio.unlock();
    this.arcade.homeFireTimer = 18;
    this.arcade.homeMomentum = 35;
    for (const pl of this.players) {
      if (pl.team === 'home') pl.stamina = Math.min(100, pl.stamina + 22);
    }
    const active = this.activeHumanPlayer;
    if (active) {
      this.spawnBurst(active.x, 1.1, active.z, 22, 0xf59e0b, 7.8, 5.0, 0.9, 1.3);
    }
    this.fovPunch = 3.2;
    this.activeSkillLabel = this.settings.language === 'ar' ? '🔥 اشتعال الفريق! (FIRE)' : '🔥 TEAM FIRE ACTIVATED!';
    this.activeSkillTimer = 1.9;
    this.audio.playTeamFirePulse();
    this.audio.playCrowdChant('DRUM_RALLY');
    triggerHaptic([30, 20, 45]);
    this.emitSnapshot();
  }

  /** Cycle fun 3D match ball visual style live mid-match! */
  public cycleBallStyle(): void {
    const order: Array<typeof this.ballStyle> = ['CLASSIC', 'GOLD', 'NEON', 'FIRE'];
    const idx = order.indexOf(this.ballStyle);
    this.ballStyle = order[(idx + 1) % order.length];
    const mat = this.ballMesh.material as THREE.MeshPhysicalMaterial;
    if (this.ballStyle === 'CLASSIC') {
      mat.color.setHex(0xffffff);
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
    } else if (this.ballStyle === 'GOLD') {
      mat.color.setHex(0xfde047);
      mat.emissive.setHex(0xd97706);
      mat.emissiveIntensity = 0.28;
    } else if (this.ballStyle === 'NEON') {
      mat.color.setHex(0x67e8f9);
      mat.emissive.setHex(0x06b6d4);
      mat.emissiveIntensity = 0.55;
    } else {
      mat.color.setHex(0xfb923c);
      mat.emissive.setHex(0xef4444);
      mat.emissiveIntensity = 0.65;
    }
    this.activeSkillLabel =
      this.ballStyle === 'CLASSIC'
        ? this.settings.language === 'ar'
          ? 'كرة كلاسيكية'
          : 'Classic Ball'
        : this.ballStyle === 'GOLD'
        ? this.settings.language === 'ar'
          ? 'كرة الذهب ✨'
          : 'Golden Ball ✨'
        : this.ballStyle === 'NEON'
        ? this.settings.language === 'ar'
          ? 'كرة النيون ⚡'
          : 'Neon Ball ⚡'
        : this.settings.language === 'ar'
        ? 'كرة النار 🔥'
        : 'Inferno Ball 🔥';
    this.activeSkillTimer = 1.4;
    this.audio.unlock();
    this.audio.playSkillWhoosh();
    this.emitSnapshot();
  }

  /** Launch a fun live Stadium Crowd Wave, Ultras Chant & Confetti Burst! */
  public triggerCrowdWave(): void {
    if (this.crowdWaveCooldown > 0) return;
    this.crowdWaveCooldown = 8;
    this.audio.unlock();
    this.audio.playCrowdChant('OLE');
    const p = this.activeHumanPlayer;
    if (p) {
      this.spawnBurst(p.x, 2.2, p.z, 18, 0x38bdf8, 8.2, 6.2, 0.95, 1.15);
      this.spawnBurst(p.x, 2.2, p.z, 14, 0xfacc15, 7.6, 5.8, 0.9, 1.1);
    }
    addTeamMomentum(this.arcade, 'home', 12);
    this.activeSkillLabel = this.settings.language === 'ar' ? '🎉 موجة الجمهور الحماسية!' : '🎉 STADIUM WAVE!';
    this.activeSkillTimer = 1.6;
    this.emitSnapshot();
  }

  /** Cycle realistic match weather live mid-match (DAY → SUNSET → NIGHT → RAIN → SNOW)! */
  public cycleWeather(): void {
    const order: WeatherMode[] = ['DAY', 'SUNSET', 'NIGHT', 'RAIN', 'SNOW'];
    const idx = order.indexOf(this.settings.weather);
    this.settings.weather = order[(idx + 1) % order.length];
    this.rebuildWorld();
    const lbl =
      this.settings.weather === 'DAY'
        ? this.settings.language === 'ar' ? '☀️ نهار مشمس' : '☀️ Sunny Day'
        : this.settings.weather === 'SUNSET'
        ? this.settings.language === 'ar' ? '🌅 غروب ذهبي' : '🌅 Golden Sunset'
        : this.settings.weather === 'NIGHT'
        ? this.settings.language === 'ar' ? '🌙 ليل كشافات' : '🌙 Floodlit Night'
        : this.settings.weather === 'RAIN'
        ? this.settings.language === 'ar' ? '🌧 مطر حقيقي!' : '🌧 Rainy Match!'
        : this.settings.language === 'ar' ? '❄ ثلج وأجواء شتوية!' : '❄ Snow Match!';
    this.activeSkillLabel = lbl;
    this.activeSkillTimer = 1.8;
    this.emitSnapshot();
  }

  /** Remotely adjust GK save cap from the Game Control App (0.30..0.90) */
  public setLiveGkSaveCap(cap: number): void {
    this.liveGkSaveCap = clamp(Number.isFinite(cap) ? cap : 0.72, 0.30, 0.90);
  }

  private getCurrentChallenge(): { ar: string; en: string; reward: number; progress: string; done: boolean } {
    const idx = this.challengeIdx % 4;
    if (idx === 0) {
      const c = Math.min(4, this.arcade.homePassCombo);
      return {
        ar: 'تحدي: 4 تمريرات تيكي تاكا',
        en: 'Bonus: 4x Pass Combo',
        reward: 150,
        progress: `${c}/4`,
        done: c >= 4,
      };
    }
    if (idx === 1) {
      const g = Math.min(1, this.stats.homeScore);
      return {
        ar: 'تحدي: سجّل هدفاً جميلاً',
        en: 'Bonus: Score a Goal',
        reward: 180,
        progress: `${g}/1`,
        done: g >= 1,
      };
    }
    if (idx === 2) {
      const r = Math.min(2, this.rainbowCount);
      return {
        ar: 'تحدي: مهارة رينبو مرتين (R)',
        en: 'Bonus: 2 Rainbow Skills (R)',
        reward: 160,
        progress: `${r}/2`,
        done: r >= 2,
      };
    }
    const s = Math.min(3, this.stats.homeOnTarget);
    return {
      ar: 'تحدي: 3 تسديدات على المرمى',
      en: 'Bonus: 3 Shots on Target',
      reward: 220,
      progress: `${s}/3`,
      done: s >= 3,
    };
  }

  private checkMiniChallenges(): void {
    if (this.matchContext === 'TRAINING' || this.challengeCompleted) return;
    const ch = this.getCurrentChallenge();
    if (ch.done) {
      this.challengeCompleted = true;
      this.bonusCoinsEarned += ch.reward;
      this.challengeDoneCount++;
      this.activeSkillLabel =
        this.settings.language === 'ar'
          ? `🏆 أنجزت التحدي! +${ch.reward} كوينز`
          : `🏆 BONUS! +${ch.reward} Coins`;
      this.activeSkillTimer = 2.4;
      this.audio.playGoalHorn();
      addTeamMomentum(this.arcade, 'home', 22);
      if (this.activeHumanPlayer) {
        this.spawnBurst(this.activeHumanPlayer.x, 1.8, this.activeHumanPlayer.z, 20, 0xfacc15, 7.2, 5.5, 1.0, 1.25);
      }
      window.setTimeout(() => {
        if (this.disposed) return;
        this.challengeIdx++;
        this.challengeCompleted = false;
        this.emitSnapshot();
      }, 2800);
    }
  }

  public triggerSwitch(): void {
    this.audio.unlock();
    this.virtualInput.switchQueued = true;
  }

  public triggerSlide(): void {
    this.audio.unlock();
    this.virtualInput.slideQueued = true;
  }

  public triggerSlideIfDefending(): void {
    if (this.phase !== 'PLAYING') return;
    const p = this.activeHumanPlayer;
    if (!p || this.ball.owner === p) return;
    const dBall = Math.hypot(this.ball.x - p.x, this.ball.z - p.z);
    if (this.ball.owner?.team === 'away' || (!this.ball.owner && dBall < 8.5)) {
      this.triggerSlide();
    }
  }

  /** Signature Blitz Curler: ferocious inside/outside whip with steep late topspin dip! */
  public triggerBlitzCurl(): void {
    if (this.phase !== 'PLAYING') return;
    this.audio.unlock();
    const p = this.activeHumanPlayer;
    if (!p || p.isGK || p.blitzAnimTimer > 0.12) return;
    const dBall = Math.hypot(this.ball.x - p.x, this.ball.z - p.z);
    const hasBall = this.ball.owner === p || (dBall < 2.2 && this.ball.y < 1.25 && (!this.ball.owner || this.ball.owner.team === 'home'));
    if (!hasBall) {
      this.triggerSlideIfDefending();
      return;
    }
    const mv = this.readMoveVector();
    this.virtualInput.blitzCurlHeld = true;
    this.executeShot(p, 0.88, mv, true, false, 'NONE', true);
    this.virtualInput.blitzCurlHeld = false;
  }

  /** Signature 2-phase PES/eFootball Double Touch (La Croqueta): sole-roll across boot + explosive burst! */
  public triggerDoubleTouch(): void {
    if (this.phase !== 'PLAYING') return;
    this.audio.unlock();
    const p = this.activeHumanPlayer;
    if (!p || p.isGK || p.doubleTouchTimer > 0.08) return;
    const dBall = Math.hypot(this.ball.x - p.x, this.ball.z - p.z);
    const hasBall = this.ball.owner === p || (dBall < 2.4 && this.ball.y < 1.1 && (!this.ball.owner || this.ball.owner.team === 'home'));
    if (!hasBall) return;

    p.doubleTouchTimer = 0.42;
    p.skillType = 'DOUBLE_TOUCH';
    p.skillTimer = 0.42;
    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    const rx = -fz;
    const rz = fx;
    const side = p.profile.preferredFoot === 'L' ? -1 : 1;
    // Explosive PES 6 diagonal shift + burst
    p.vx = fx * 12.8 + rx * side * 5.2;
    p.vz = fz * 12.8 + rz * side * 5.2;
    p.x += rx * side * 0.45;
    p.z += rz * side * 0.45;
    this.ball.owner = p;
    // Ankle-breaker stun nearby defenders!
    for (const opp of this.players) {
      if (opp.team !== p.team && !opp.isGK) {
        const od = Math.hypot(opp.x - p.x, opp.z - p.z);
        if (od < 3.6) {
          opp.stunTimer = Math.max(opp.stunTimer, 0.72);
          opp.staggerTimer = Math.max(opp.staggerTimer, 0.55);
        }
      }
    }
    this.activeSkillLabel = this.settings.language === 'ar' ? '⚡ دابل تاتش أسطوري!' : '⚡ DOUBLE TOUCH!';
    this.activeSkillTimer = 1.2;
    this.spawnShockwave(p.x, 0.14, p.z, 0x38bdf8, 3.6, 0.38);
    this.spawnBurst(this.ball.x, 0.25, this.ball.z, 10, 0xfbbf24, 5.2, 2.2, 0.36, 0.9);
    this.audio.playSkillWhoosh();
    this.commentator.say('DOUBLE_TOUCH', p.profile.nameAr);
    this.fovPunch = Math.max(this.fovPunch, 2.4);
    triggerHaptic([20, 15, 25]);
    this.emitSnapshot();
  }

  /** Dramatic booming Power Shot with anticipation FOV punch, shockwave & hitstop */
  public triggerPowerShot(): void {
    if (this.phase !== 'PLAYING') return;
    this.audio.unlock();
    const p = this.activeHumanPlayer;
    if (!p || p.isGK) return;
    const dBall = Math.hypot(this.ball.x - p.x, this.ball.z - p.z);
    const hasBall = this.ball.owner === p || (dBall < 2.3 && this.ball.y < 1.3 && (!this.ball.owner || this.ball.owner.team === 'home'));
    if (!hasBall) return;
    const mv = this.readMoveVector();
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
    this.fovPunch = Math.max(this.fovPunch, 4.8);
    this.executeShot(p, 0.95, mv, false, false, 'NONE', false);
  }

  public triggerOffsideTrap(): void {
    if (this.phase !== 'PLAYING' || this.offsideTrapTimer > 0.2) return;
    this.audio.unlock();
    this.offsideTrapTimer = 2.6;
    // Flash VAR cyan offside line along current home backline
    const homeDefs = this.players
      .filter((pl) => pl.team === 'home' && !pl.isGK && !pl.sentOff)
      .sort((a, b) => a.x - b.x);
    if (homeDefs[0]) {
      this.offsideLineMesh.position.x = clamp(homeDefs[0].x + 3.5, -this.spec.halfL + 4, this.spec.halfL - 4);
      this.offsideLineMesh.visible = true;
      this.offsideLineTimer = 2.2;
    }
    this.activeSkillLabel = this.settings.language === 'ar' ? 'مصيدة التسلل!' : 'OFFSIDE TRAP!';
    this.activeSkillTimer = 1.45;
    this.audio.playOffsideTrapCue();
    this.commentator.say('OFFSIDE_TRAP');
    this.emitSnapshot();
  }

  public triggerAcrobaticShot(): void {
    if (this.phase !== 'PLAYING') return;
    this.audio.unlock();
    const p = this.activeHumanPlayer;
    if (!p || p.isGK || p.bicycleTimer > 0.08) return;

    const dBall = Math.hypot(this.ball.x - p.x, this.ball.z - p.z);
    const hasBall = this.ball.owner === p;
    const isNearAirBall = !this.ball.owner && dBall < 4.4 && this.ball.y >= 0.36;
    const inAttackHalf = p.x > -6;
    if (!hasBall && !isNearAirBall) {
      // Fallback: if defending or ball is far, trigger normal slide or skill
      if (this.ball.owner?.team === 'away') this.triggerSlide();
      return;
    }
    if (!inAttackHalf && !isNearAirBall) {
      this.triggerSkill();
      return;
    }

    const mv = this.readMoveVector();
    // If ball is on the ground, pop it up slightly for a dramatic self-set bicycle/overhead kick!
    if (hasBall || this.ball.y < 0.62) {
      this.ball.y = Math.max(this.ball.y, 1.38);
      this.ball.owner = null;
    }
    const kind: 'BICYCLE' | 'VOLLEY' | 'DIVING_HEADER' =
      this.ball.y >= 1.78 && Math.abs(this.ball.x) > this.spec.halfL - this.spec.penAreaLength - 3
        ? 'DIVING_HEADER'
        : this.ball.y >= 0.92
        ? 'BICYCLE'
        : 'VOLLEY';
    this.executeShot(p, 0.84, mv, false, false, kind);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(320, rect.width || window.innerWidth);
    const h = Math.max(200, rect.height || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (!this.paused) {
      this.pollGamepad();
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      } else if (this.phase === 'MENU_SHOWCASE') {
        this.updateMenuShowcase(rawDt);
      } else {
        const simScale = this.slowMoTimer > 0 ? 0.32 : 1.0;
        if (this.slowMoTimer > 0) {
          this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
        }
        this.physicsAccum += rawDt * simScale;
        while (this.physicsAccum >= this.fixedDt) {
          this.stepSimulation(this.fixedDt);
          this.physicsAccum -= this.fixedDt;
        }
      }
    }

    this.updateCamera(rawDt);
    this.updateVisuals(rawDt);
    this.renderer.render(this.scene, this.camera);

    // Dynamic High-FPS Governor smoothly scales pixelRatio, shadows & 3D grass tufts
    if (!this.paused && !this.isSoftwareGl) {
      const gov = this.fpsGovernor.sample(rawDt);
      if (gov) {
        this.renderer.setPixelRatio(gov.ratio);
        if (gov.tierChanged) {
          this.applyGraphicsTierVisuals();
        }
      }
    }

    // Victory fireworks / confetti celebration burst after winning
    if (this.victoryFireworksTimer > 0 && this.phase === 'FULLTIME') {
      this.victoryFireworksTimer = Math.max(0, this.victoryFireworksTimer - rawDt);
      if (Math.random() < rawDt * 4.5) {
        const fxX = (Math.random() - 0.5) * 44;
        const fxZ = (Math.random() - 0.5) * 28;
        const colors = [0xfacc15, 0x22d3ee, 0x34d399, 0xfb7185, 0xf8fafc];
        const col = colors[Math.floor(Math.random() * colors.length)];
        this.spawnBurst(fxX, 2.2 + Math.random() * 4.5, fxZ, 18, col, 9, 8, 1.35, 1.25);
      }
    }

    // Emit React snapshots cleanly at ~9Hz during live play to avoid UI churn hurting FPS
    if (!this.paused) {
      this.snapshotAccum += rawDt;
      if (this.snapshotAccum >= 0.11) {
        this.snapshotAccum = 0;
        this.emitSnapshot();
      }
    }

    if (this.isSoftwareGl) {
      this.scheduleAfterDraw();
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  };

  private scheduleAfterDraw(): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.rafId = window.setTimeout(this.tick, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.rafId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.rafId = window.setTimeout(this.tick, 80);
      }
    };
    this.rafId = window.setTimeout(poll, 5);
  }

  private pollGamepad(): void {
    const pads = navigator.getGamepads?.();
    if (!pads) return;
    const pad = pads[0];
    if (!pad) return;
    const dz = 0.16;
    const lx = Math.abs(pad.axes[0] ?? 0) > dz ? pad.axes[0] : 0;
    const lz = Math.abs(pad.axes[1] ?? 0) > dz ? pad.axes[1] : 0;
    if (lx !== 0 || lz !== 0) {
      this.virtualInput.moveX = lx;
      this.virtualInput.moveZ = lz;
    }
    this.virtualInput.sprint = Boolean(pad.buttons[7]?.pressed || pad.buttons[5]?.pressed);
    this.virtualInput.passHeld = Boolean(pad.buttons[0]?.pressed);
    this.virtualInput.shootHeld = Boolean(pad.buttons[1]?.pressed || pad.buttons[2]?.pressed);
    this.virtualInput.throughHeld = Boolean(pad.buttons[3]?.pressed);
  }

  private readMoveVector(): { x: number; z: number; mag: number } {
    let mx = this.virtualInput.moveX;
    let mz = this.virtualInput.moveZ;
    const isMP = this.matchContext === 'LOCAL_MP';
    if (this.keys.has('KeyA') || (!isMP && this.keys.has('ArrowLeft'))) mx -= 1;
    if (this.keys.has('KeyD') || (!isMP && this.keys.has('ArrowRight'))) mx += 1;
    if (this.keys.has('KeyW') || (!isMP && this.keys.has('ArrowUp'))) mz -= 1;
    if (this.keys.has('KeyS') || (!isMP && this.keys.has('ArrowDown'))) mz += 1;

    const len = Math.hypot(mx, mz);
    if (len < 0.08) return { x: 0, z: 0, mag: 0 };
    const clamped = Math.min(1, len);
    const nx = (mx / len) * clamped;
    const nz = (mz / len) * clamped;

    // Camera-relative movement in First-Person View so W moves forward along sightline
    if (this.settings.camera === 'FIRST_PERSON' && this.phase === 'PLAYING') {
      const fwdX = _camLookTarget.x - this.camera.position.x;
      const fwdZ = _camLookTarget.z - this.camera.position.z;
      const fl = Math.hypot(fwdX, fwdZ) || 1;
      const fx = fwdX / fl;
      const fz = fwdZ / fl;
      const rx = -fz;
      const rz = fx;
      const forwardAmt = -nz;
      const rightAmt = nx;
      return {
        x: fx * forwardAmt + rx * rightAmt,
        z: fz * forwardAmt + rz * rightAmt,
        mag: clamped,
      };
    }

    return { x: nx, z: nz, mag: clamped };
  }

  private readP2MoveVector(): { x: number; z: number; mag: number } {
    if (this.remoteGuestInput) {
      const len = Math.hypot(this.remoteGuestInput.mx, this.remoteGuestInput.mz);
      if (len < 0.08) return { x: 0, z: 0, mag: 0 };
      const c = Math.min(1, len);
      return { x: (this.remoteGuestInput.mx / len) * c, z: (this.remoteGuestInput.mz / len) * c, mag: c };
    }
    let mx = 0;
    let mz = 0;
    if (this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('ArrowUp')) mz -= 1;
    if (this.keys.has('ArrowDown')) mz += 1;
    const len = Math.hypot(mx, mz);
    if (len < 0.08) return { x: 0, z: 0, mag: 0 };
    return { x: mx / len, z: mz / len, mag: 1 };
  }

  private isPassHeld(): boolean {
    return this.virtualInput.passHeld || this.keys.has('KeyJ') || this.keys.has('KeyX');
  }

  private isThroughHeld(): boolean {
    return this.virtualInput.throughHeld || this.keys.has('KeyU') || this.keys.has('KeyE');
  }

  private isFinesseHeld(): boolean {
    return Boolean(this.virtualInput.finesseShot) || this.keys.has('KeyZ');
  }

  private isChipHeld(): boolean {
    return Boolean(this.virtualInput.chipHeld) || this.keys.has('KeyH');
  }

  private isDrivenShotHeld(): boolean {
    return Boolean(this.virtualInput.drivenHeld) || this.keys.has('KeyC');
  }

  private isStunningHeld(): boolean {
    // Removed KeyB collision (KeyB cycles 3D Ball Skins cleanly!)
    return Boolean(this.virtualInput.stunningHeld);
  }

  /** Set live PES-style shot elevation (-1 low driven .. 0 normal .. +1 rising/chip) and curve (-1..+1) */
  public setShotModifiers(elevation: number, curve: number, style?: ShotStyle): void {
    const e = clamp(elevation, -1, 1);
    const c = clamp(curve, -1, 1);
    this.virtualInput.shotElevation = e;
    this.virtualInput.shotCurve = c;
    if (this.phase === 'FREE_KICK' || this.phase === 'PENALTY') {
      this.freeKickElev = e;
      this.freeKickCurve = c;
      if (this.phase === 'PENALTY') {
        this.penaltyAimY = clamp(1.45 + e * 1.45, 0.35, this.spec.goalHeight - 0.35);
      }
    }
    if (style) this.shotStyleSelected = style;
  }

  /** Adjust horizontal aim target during Free Kicks or Penalties (e.g., direct pitch drag on touch/mouse) */
  public nudgeSetPieceAim(deltaZ: number, deltaElev = 0, deltaCurve = 0): void {
    if (this.phase === 'FREE_KICK' && this.setPieceTeam === 'home') {
      const maxZ = this.spec.goalWidth * 0.62;
      this.freeKickAimZ = clamp(this.freeKickAimZ + deltaZ, -maxZ, maxZ);
      this.freeKickElev = clamp(this.freeKickElev + deltaElev, -1, 1);
      this.freeKickCurve = clamp(this.freeKickCurve + deltaCurve, -1, 1);
    } else if (this.phase === 'PENALTY' && this.setPieceTeam === 'home') {
      const maxZ = this.spec.goalWidth * 0.46;
      this.freeKickAimZ = clamp(this.freeKickAimZ + deltaZ, -maxZ, maxZ);
      this.freeKickElev = clamp(this.freeKickElev + deltaElev, -1, 1);
      this.penaltyAimY = clamp(this.penaltyAimY + deltaElev * 2.2, 0.32, this.spec.goalHeight - 0.32);
    } else if (this.phase === 'CORNER' && this.setPieceTeam === 'home') {
      const sideX = this.setPieceSpot.x >= 0 ? 1 : -1;
      const minX = sideX > 0 ? this.spec.halfL - 22 : -this.spec.halfL + 3.2;
      const maxX = sideX > 0 ? this.spec.halfL - 3.2 : -this.spec.halfL + 22;
      this.cornerAimX = clamp(this.cornerAimX + deltaElev * 8, minX, maxX);
      this.cornerAimZ = clamp(
        this.cornerAimZ + deltaZ,
        -this.spec.penAreaWidth * 0.46,
        this.spec.penAreaWidth * 0.46,
      );
    }
  }

  /** Trigger a quick set-piece shot style preset (CURVE / LOW / CHIP / STUNNING / NORMAL) */
  public setSetPiecePreset(style: ShotStyle): void {
    this.shotStyleSelected = style;
    if (style === 'FINESSE') {
      this.freeKickElev = 0.25;
      this.freeKickCurve = this.setPieceSpot.z >= 0 ? -0.9 : 0.9;
      this.virtualInput.finesseShot = true;
    } else if (style === 'DRIVEN') {
      this.freeKickElev = -0.85;
      this.freeKickCurve = 0;
      this.virtualInput.drivenHeld = true;
    } else if (style === 'CHIP') {
      this.freeKickElev = 0.95;
      this.freeKickCurve = 0;
      this.virtualInput.chipHeld = true;
    } else if (style === 'STUNNING') {
      this.freeKickElev = 0.18;
      this.freeKickCurve = this.setPieceSpot.z >= 0 ? -0.45 : 0.45;
      this.virtualInput.stunningHeld = true;
    } else if (style === 'RISING') {
      this.freeKickElev = 0.72;
      this.freeKickCurve = 0;
    } else if (style === 'DIPPING') {
      this.freeKickElev = -0.35;
      this.freeKickCurve = 0;
    } else {
      this.freeKickElev = 0.1;
      this.freeKickCurve = 0;
      this.virtualInput.finesseShot = false;
      this.virtualInput.drivenHeld = false;
      this.virtualInput.chipHeld = false;
      this.virtualInput.stunningHeld = false;
    }
    if (this.phase === 'PENALTY') {
      this.penaltyAimY = clamp(1.45 + this.freeKickElev * 1.45, 0.35, this.spec.goalHeight - 0.35);
    }
    this.emitSnapshot();
  }

  private isCloseControlHeld(): boolean {
    return this.keys.has('KeyG') || this.keys.has('ControlLeft');
  }

  private isSecondDefHeld(): boolean {
    return Boolean(this.virtualInput.matchUpHeld) || this.keys.has('KeyE');
  }

  private isGkRushHeld(): boolean {
    return Boolean(this.virtualInput.gkRushHeld) || this.keys.has('KeyY');
  }

  private isShootHeld(): boolean {
    const isMP = this.matchContext === 'LOCAL_MP';
    // Removed KeyF collision (KeyF triggers Team Fire surge cleanly without shooting the ball!)
    return (
      this.virtualInput.shootHeld ||
      this.isFinesseHeld() ||
      this.isChipHeld() ||
      this.isDrivenShotHeld() ||
      this.keys.has('KeyL') ||
      this.keys.has('Space') ||
      (!isMP && this.keys.has('Enter'))
    );
  }

  private isCrossHeld(): boolean {
    return this.virtualInput.crossHeld || this.keys.has('KeyI');
  }

  private isSprintHeld(): boolean {
    const isMP = this.matchContext === 'LOCAL_MP';
    return this.virtualInput.sprint || this.keys.has('ShiftLeft') || (!isMP && this.keys.has('ShiftRight'));
  }

  private isPressHeld(): boolean {
    return this.virtualInput.pressHeld || this.isPassHeld();
  }

  private updateMenuShowcase(dt: number): void {
    this.showcaseAngle += dt * 0.14;
    // Gently drift players in warm-up jog around pitch
    for (const p of this.players) {
      const targetX = p.homeNx * this.spec.halfL * 0.85 + Math.sin(this.showcaseAngle * 2 + p.slotIndex) * 2.2;
      const targetZ = p.homeNz * this.spec.halfW * 0.85 + Math.cos(this.showcaseAngle * 1.5 + p.slotIndex) * 2.0;
      const dx = targetX - p.x;
      const dz = targetZ - p.z;
      p.x += dx * dt * 1.4;
      p.z += dz * dt * 1.4;
      p.vx = dx * 0.6;
      p.vz = dz * 0.6;
      p.animPhase += dt * 3.5;
      p.yaw = Math.atan2(this.ball.x - p.x, this.ball.z - p.z);
    }
    if (this.stadium) {
      this.stadium.adBoardTex.offset.x += dt * 0.04;
    }
  }

  private stepSimulation(dt: number): void {
    const tempo = TEMPO_MULTIPLIERS[this.settings.tempo];
    const diff = DIFFICULTY_MAP[this.settings.difficulty];

    // Advance match clock with authentic FIFA Law 7 Stoppage / Added Time (frozen in Training Mode)
    const isTraining = this.matchContext === 'TRAINING';
    if (isTraining && this.trainingResetTimer > 0) {
      this.trainingResetTimer -= dt;
      if (this.trainingResetTimer <= 0) {
        this.setupTrainingDrill(this.trainingDrill);
        this.emitSnapshot();
        return;
      }
    }

    if (!isTraining && this.phase === 'PLAYING') {
      const matchRealDurationSec = Math.max(60, this.settings.matchMinutes * 60);
      const clockScale = 5400 / matchRealDurationSec;
      this.clockSeconds += dt * clockScale;

      if (this.half === 1 && this.clockSeconds >= 2680 && this.addedMinutes === 0) {
        this.addedMinutes = clamp(Math.round(this.stoppageAccumSec / 30), 1, 4);
      }
      if (this.half === 2 && this.clockSeconds >= 5380 && this.addedMinutes === 0) {
        this.addedMinutes = clamp(Math.round(this.stoppageAccumSec / 30), 1, 5);
      }

      const half1End = 2700 + this.addedMinutes * 60;
      const half2End = 5400 + this.addedMinutes * 60;

      if (this.half === 1 && this.clockSeconds >= half1End) {
        this.clockSeconds = 2700;
        this.phase = 'HALFTIME';
        this.lastEventText = this.settings.language === 'ar' ? 'نهاية الشوط الأول' : 'Half-Time';
        this.commentator.say('HALFTIME');
        this.audio.playWhistle('double');
        this.emitSnapshot();
        return;
      }
      if (this.half === 2 && this.clockSeconds >= half2End) {
        this.clockSeconds = 5400;
        this.finishMatch();
        return;
      }
    } else if (
      !isTraining &&
      (this.phase === 'GOAL_CELEBRATION' ||
        this.phase === 'FREE_KICK' ||
        this.phase === 'PENALTY' ||
        this.phase === 'OFFSIDE')
    ) {
      this.stoppageAccumSec += dt * 16;
    }

    // Real-time Friend Match sync over WebSocket server (fallback: BroadcastChannel)
    if (this.matchContext === 'REMOTE_LAN' && this.lanRole) {
      this.lanSyncAccum += dt;
      if (this.lanRole === 'GUEST' && this.lanSyncAccum >= 0.035) {
        this.lanSyncAccum = 0;
        const mv = this.readMoveVector();
        const guestPayload: RemoteGuestInput = {
          mx: Number(mv.x.toFixed(3)),
          mz: Number(mv.z.toFixed(3)),
          sprint: this.isSprintHeld(),
          pass: this.isPassHeld(),
          shoot: this.isShootHeld(),
          through: this.isThroughHeld(),
          cross: this.isCrossHeld(),
          finesse: this.isFinesseHeld(),
          chip: this.isChipHeld(),
          driven: this.isDrivenShotHeld(),
          stunning: this.isStunningHeld(),
          skill: this.virtualInput.skillQueued,
          slide: this.virtualInput.slideQueued,
          switchP: this.virtualInput.switchQueued,
          shotElev: Number((this.virtualInput.shotElevation ?? 0).toFixed(2)),
          shotCurve: Number((this.virtualInput.shotCurve ?? 0).toFixed(2)),
        };
        this.virtualInput.skillQueued = false;
        this.virtualInput.slideQueued = false;
        this.virtualInput.switchQueued = false;
        if (friendMatchClient.isOpen()) {
          friendMatchClient.sendGuestInput(guestPayload);
        } else {
          this.lanChannel?.postMessage({ type: 'GUEST_INPUT', payload: guestPayload });
        }
      } else if (this.lanRole === 'HOST' && this.lanSyncAccum >= 0.05) {
        this.lanSyncAccum = 0;
        const hostPayload = {
          homeScore: this.stats.homeScore,
          awayScore: this.stats.awayScore,
          clockSeconds: Math.round(this.clockSeconds),
          half: this.half,
          phase: this.phase,
          setPieceTeam: this.setPieceTeam,
          ownerId: this.ball.owner?.id ?? null,
          awayActiveId: this.awayHumanPlayer?.id ?? null,
          lastEventText: this.lastEventText,
          lastScorerName: this.lastScorerName,
          lastScorerTeam: this.lastScorerTeam,
          lastShotKmh: this.lastShotKmh,
          activeSkillLabel: this.activeSkillLabel,
          stats: {
            homeShots: this.stats.homeShots,
            awayShots: this.stats.awayShots,
            homePasses: this.stats.homePasses,
            awayPasses: this.stats.awayPasses,
            homePossessionTicks: this.stats.homePossessionTicks,
            awayPossessionTicks: this.stats.awayPossessionTicks,
            homeSaves: this.stats.homeSaves,
            awaySaves: this.stats.awaySaves,
          },
          ball: {
            x: Number(this.ball.x.toFixed(2)),
            y: Number(this.ball.y.toFixed(2)),
            z: Number(this.ball.z.toFixed(2)),
            vx: Number(this.ball.vx.toFixed(2)),
            vy: Number(this.ball.vy.toFixed(2)),
            vz: Number(this.ball.vz.toFixed(2)),
          },
          players: this.players
            .filter((pl) => !pl.sentOff && pl.rig.root.visible)
            .map((pl) => ({
              id: pl.id,
              x: Number(pl.x.toFixed(2)),
              z: Number(pl.z.toFixed(2)),
              yaw: Number(pl.yaw.toFixed(2)),
              vx: Number(pl.vx.toFixed(2)),
              vz: Number(pl.vz.toFixed(2)),
              sta: Math.round(pl.stamina),
              k: pl.kickAnimTimer > 0 ? Number(pl.kickAnimTimer.toFixed(2)) : 0,
              sl: pl.slideTimer > 0 ? Number(pl.slideTimer.toFixed(2)) : 0,
              dv: pl.diveTimer > 0 ? Number(pl.diveTimer.toFixed(2)) : 0,
            })),
        };
        if (friendMatchClient.isOpen()) {
          friendMatchClient.sendHostState(hostPayload);
        } else {
          this.lanChannel?.postMessage({ type: 'HOST_STATE', payload: hostPayload });
        }
      }

      // Guest is a thin synchronized view of Host's authoritative simulation
      if (this.lanRole === 'GUEST') {
        for (const p of this.players) {
          const sp = Math.hypot(p.vx, p.vz);
          if (sp > 0.25) p.animPhase += dt * (4.5 + sp * 0.9);
        }
        return;
      }
    }

    // Track possession stats
    if (this.phase === 'PLAYING' && this.ball.owner) {
      if (this.ball.owner.team === 'home') this.stats.homePossessionTicks++;
      else this.stats.awayPossessionTicks++;
    }

    // Decrement timers
    for (const p of this.players) {
      if (p.kickAnimTimer > 0) p.kickAnimTimer = Math.max(0, p.kickAnimTimer - dt);
      if (p.slideTimer > 0) {
        p.slideTimer = Math.max(0, p.slideTimer - dt);
        if (Math.random() < dt * 26) {
          this.spawnBurst(p.x, 0.08, p.z, 2, 0x2f7d32, 3.2, 2.2, 0.42, 0.65);
          this.spawnBurst(p.x, 0.06, p.z, 1, 0x6b4f35, 2.5, 1.8, 0.48, 0.55);
        }
      }
      if (p.skillTimer > 0) {
        p.skillTimer = Math.max(0, p.skillTimer - dt);
        if (p.skillTimer <= 0) p.skillType = 'NONE';
      }
      if (p.diveTimer > 0) p.diveTimer = Math.max(0, p.diveTimer - dt);
      if (p.gkAnimTimer > 0) {
        p.gkAnimTimer = Math.max(0, p.gkAnimTimer - dt);
        if (p.gkAnimTimer <= 0 && p.gkAnim !== 'READY') p.gkAnim = 'NONE';
      }
      if (p.contactLeanTimer > 0) p.contactLeanTimer = Math.max(0, p.contactLeanTimer - dt);
      if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
      if (p.staggerTimer > 0) p.staggerTimer = Math.max(0, p.staggerTimer - dt);
      if (p.bicycleTimer > 0) {
        p.bicycleTimer = Math.max(0, p.bicycleTimer - dt);
        if (p.bicycleTimer <= 0) p.acrobaticKind = 'NONE';
      }
      if (p.headerTimer > 0) p.headerTimer = Math.max(0, p.headerTimer - dt);
      if (p.standingTackleTimer > 0) p.standingTackleTimer = Math.max(0, p.standingTackleTimer - dt);
      if (p.blitzAnimTimer > 0) p.blitzAnimTimer = Math.max(0, p.blitzAnimTimer - dt);
      if (p.crossAnimTimer > 0) p.crossAnimTimer = Math.max(0, p.crossAnimTimer - dt);
      if (p.doubleTouchTimer > 0) p.doubleTouchTimer = Math.max(0, p.doubleTouchTimer - dt);
      if (p.touchCooldown > 0) p.touchCooldown = Math.max(0, p.touchCooldown - dt);
    }
    if (this.contactSfxCooldown > 0) this.contactSfxCooldown = Math.max(0, this.contactSfxCooldown - dt);

    if (this.activeSkillTimer > 0) {
      this.activeSkillTimer = Math.max(0, this.activeSkillTimer - dt);
      if (this.activeSkillTimer <= 0) this.activeSkillLabel = '';
    }
    if (this.cardEventTimer > 0) {
      this.cardEventTimer = Math.max(0, this.cardEventTimer - dt);
      if (this.cardEventTimer <= 0) this.lastCardEvent = null;
    }

    if (this.hotFormTimer > 0) {
      this.hotFormTimer = Math.max(0, this.hotFormTimer - dt);
      if (this.hotFormTimer <= 0) this.hotFormPlayerId = null;
    }
    if (this.oneTwoTimer > 0) {
      this.oneTwoTimer = Math.max(0, this.oneTwoTimer - dt);
      if (this.oneTwoTimer <= 0) this.oneTwoRunnerId = null;
    }
    if (this.knockOnCooldown > 0) {
      this.knockOnCooldown = Math.max(0, this.knockOnCooldown - dt);
    }
    if (this.offsideTrapTimer > 0) {
      this.offsideTrapTimer = Math.max(0, this.offsideTrapTimer - dt);
    }

    if (this.arcade.homeFireTimer > 0) {
      this.arcade.homeFireTimer = Math.max(0, this.arcade.homeFireTimer - dt);
    }
    if (this.arcade.awayFireTimer > 0) {
      this.arcade.awayFireTimer = Math.max(0, this.arcade.awayFireTimer - dt);
    }
    if (this.arcade.firstTouchBoostTimer > 0) {
      this.arcade.firstTouchBoostTimer = Math.max(0, this.arcade.firstTouchBoostTimer - dt);
      if (this.arcade.firstTouchBoostTimer <= 0) this.arcade.firstTouchBoostPlayerId = null;
    }
    if (this.arcade.lastAnkleBreakerTimer > 0) {
      this.arcade.lastAnkleBreakerTimer = Math.max(0, this.arcade.lastAnkleBreakerTimer - dt);
    }
    if (this.arcade.comboFlashTimer > 0) {
      this.arcade.comboFlashTimer = Math.max(0, this.arcade.comboFlashTimer - dt);
    }
    if (this.crowdWaveCooldown > 0) {
      this.crowdWaveCooldown = Math.max(0, this.crowdWaveCooldown - dt);
    }
    if (this.arcadeTurboTimer > 0) {
      this.arcadeTurboTimer = Math.max(0, this.arcadeTurboTimer - dt);
      if (this.arcadeTurboTimer <= 0) this.arcadeTurboPlayerId = null;
    }
    this.updateArcadePowerOrb(dt);
    this.checkMiniChallenges();
    // Announce dramatic Clutch Final Minutes once when approaching full time
    const totalMatchSec = this.settings.matchMinutes * 60;
    if (
      !this.arcade.clutchAnnounced &&
      this.half === 2 &&
      this.phase === 'PLAYING' &&
      this.clockSeconds >= totalMatchSec * 0.88
    ) {
      this.arcade.clutchAnnounced = true;
      this.commentator.say('CLUTCH_MINUTE');
      this.audio.setCrowdExcitement(0.95);
    }

    if (this.freeKickWallJumpTimer > 0) {
      this.freeKickWallJumpTimer = Math.max(0, this.freeKickWallJumpTimer - dt);
      if (this.freeKickWallJumpTimer <= 0) {
        this.freeKickWallJumpers = [];
      }
    }

    if (this.offsideLineTimer > 0) {
      this.offsideLineTimer = Math.max(0, this.offsideLineTimer - dt);
      if (this.offsideLineTimer <= 0) this.offsideLineMesh.visible = false;
    }

    if (this.counterAttackTimer > 0) {
      this.counterAttackTimer = Math.max(0, this.counterAttackTimer - dt);
      if (this.counterAttackTimer <= 0) this.counterAttackTeam = null;
    }

    // Pass lock countdown (keeps receiver sprinting eagerly toward the ball!)
    if (this.ball.passLockTimer > 0) {
      this.ball.passLockTimer = Math.max(0, this.ball.passLockTimer - dt);
      if (this.ball.passLockTimer <= 0) {
        this.ball.inFlightPass = false;
        this.ball.intendedReceiver = null;
        this.cornerActiveFlight = false;
      }
    }

    // Phase state handlers (Act 1 True 3D Locker Room -> Act 2 Pitch Tunnel Walkout -> Act 3 Aerial Kickoff!)
    if (this.phase === 'INTRO_CINEMATIC') {
      this.phaseTimer -= dt;
      const prog = clamp(1 - this.phaseTimer / this.introDuration, 0, 1);

      if (prog < 0.36 && this.lockerRoom) {
        // Act 1: Real 3D Locker Room with the actual home team 3D players gathered before walkout!
        this.lockerRoom.group.visible = true;
        const origin = this.lockerRoom.origin;
        const homeTeam = this.players.filter((pl) => pl.team === 'home');
        const awayTeam = this.players.filter((pl) => pl.team === 'away');
        if (!this.lockerRoomPositioned) {
          this.lockerRoomPositioned = true;
          homeTeam.forEach((pl, i) => {
            if (i === 0) {
              // Captain stands center facing the team & tunnel exit delivering pre-match talk!
              pl.x = origin.x;
              pl.z = origin.z - 2.6;
              pl.yaw = 0;
              pl.targetYaw = 0;
            } else {
              const side = i % 2 === 0 ? 1 : -1;
              const row = Math.floor((i - 1) / 2);
              pl.x = origin.x + side * (2.6 + (row % 2) * 1.15);
              pl.z = origin.z - 1.2 + row * 1.45;
              pl.yaw = Math.atan2(origin.x - pl.x, origin.z - 2.6 - pl.z);
              pl.targetYaw = pl.yaw;
            }
            pl.vx = 0;
            pl.vz = 0;
          });
          awayTeam.forEach((pl, i) => {
            pl.x = 1.8 + i * 1.65;
            pl.z = -1.2;
            pl.yaw = 0;
            pl.targetYaw = 0;
          });
        } else {
          // Subtle warm-up breathing & captain motivating gesture toward tunnel
          homeTeam.forEach((pl, i) => {
            pl.vx = 0;
            pl.vz = 0;
            pl.animPhase += dt * (i === 0 ? 4.2 : 2.1);
            if (i === 0) {
              pl.raiseHand = prog > 0.14 && prog < 0.30;
              pl.targetYaw = Math.sin(prog * Math.PI * 3.0) * 0.45;
              pl.yaw = lerpAngle(pl.yaw, pl.targetYaw, dt * 5);
            } else {
              pl.raiseHand = false;
            }
          });
        }
      } else {
        if (this.lockerRoom) this.lockerRoom.group.visible = false;
        if (this.lockerRoomPositioned) {
          this.lockerRoomPositioned = false;
          // Bring home squad smoothly out onto the pitch midfield tunnel line for Act 2!
          const homeTeam = this.players.filter((pl) => pl.team === 'home');
          const awayTeam = this.players.filter((pl) => pl.team === 'away');
          const stepX = this.spec.mode === '11v11' ? 1.55 : 2.1;
          homeTeam.forEach((pl, i) => {
            pl.x = -1.6 - i * stepX;
            pl.z = -1.0;
            pl.yaw = 0;
            pl.targetYaw = 0;
            pl.raiseHand = false;
          });
          awayTeam.forEach((pl, i) => {
            pl.x = 1.6 + i * stepX;
            pl.z = -1.0;
            pl.yaw = 0;
            pl.targetYaw = 0;
            pl.raiseHand = false;
          });
        }

        if (prog < 0.68) {
          // Act 2: Both teams stand lined up facing camera along midfield line
          for (const p of this.players) {
            p.vx = 0;
            p.vz = 0;
            p.yaw = lerpAngle(p.yaw, 0, dt * 6);
          }
        } else {
          // Act 3: Smoothly jog to kickoff formation positions
          for (const p of this.players) {
            const homeBaseX = p.homeNx * this.spec.halfL;
            const homeBaseZ = p.homeNz * this.spec.halfW;
            const goalX = p.team === 'home' ? Math.min(-2.2, homeBaseX) : Math.max(2.2, homeBaseX);
            const goalZ = homeBaseZ;
            const dx = goalX - p.x;
            const dz = goalZ - p.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.35) {
              const spd = Math.min(9.5, d * 2.4);
              p.vx = (dx / d) * spd;
              p.vz = (dz / d) * spd;
              p.x += p.vx * dt;
              p.z += p.vz * dt;
              p.targetYaw = Math.atan2(p.vx, p.vz);
            } else {
              p.vx = 0;
              p.vz = 0;
              p.targetYaw = p.team === 'home' ? Math.PI / 2 : -Math.PI / 2;
            }
            p.yaw = lerpAngle(p.yaw, p.targetYaw, dt * 7);
          }
        }
      }
      if (this.phaseTimer <= 0) {
        if (this.lockerRoom) this.lockerRoom.group.visible = false;
        this.lockerRoomPositioned = false;
        this.placeKickoffPositions('home');
        this.phase = 'KICKOFF';
        this.lastEventText = this.settings.language === 'ar' ? 'مرّر لبدء المباراة' : 'Pass to kick off';
        this.emitSnapshot();
      }
      return;
    }

    if (this.phase === 'KICKOFF') {
      this.stepKickoff(dt);
      return;
    }

    if (this.phase === 'GOAL_CELEBRATION') {
      this.aimLine.visible = false;
      this.aimRing.visible = false;
      this.aimArrowHead.visible = false;
      this.receiverRing.visible = false;
      this.phaseTimer -= dt;
      this.stepBallPhysics(dt);
      this.updateGoalRipple(this.stadium?.goalHome, dt);
      this.updateGoalRipple(this.stadium?.goalAway, dt);
      // Scorer bursts toward corner flag / open touchline then performs signature celebration; teammates gather to celebrate!
      const scorer = this.lastScorerPlayer;
      const prog = clamp(1 - this.phaseTimer / this.celebrationDuration, 0, 1);
      const cornerX = (this.lastScorerTeam === 'home' ? 1 : -1) * (this.spec.halfL - 5.5);
      const cornerZ = this.ball.z >= 0 ? this.spec.halfW - 5.5 : -(this.spec.halfW - 5.5);
      const gatherX = scorer ? scorer.x : cornerX;
      const gatherZ = scorer ? scorer.z : cornerZ;
      for (const p of this.players) {
        if (p.team === this.lastScorerTeam && !p.isGK) {
          if (p === scorer) {
            const dx = cornerX - p.x;
            const dz = cornerZ - p.z;
            const d = Math.hypot(dx, dz);
            const isSlidingStyle =
              this.celebrationStyle === 'KNEE_SLIDE' || this.celebrationStyle === 'SLIDE_BOW';
            const runPhase = isSlidingStyle ? prog < 0.48 : prog < 0.62;
            if (d > 1.0 && runPhase) {
              const spd = isSlidingStyle ? 8.4 : 7.6;
              p.vx = (dx / d) * spd;
              p.vz = (dz / d) * spd;
              p.x += p.vx * dt;
              p.z += p.vz * dt;
              p.yaw = lerpAngle(p.yaw, Math.atan2(p.vx, p.vz), 1 - Math.exp(-10 * dt));
            } else {
              // Smooth deceleration preserving momentum during knee slides
              const slideDamp = isSlidingStyle ? Math.pow(0.94, dt * 60) : Math.pow(0.84, dt * 60);
              p.vx *= slideDamp;
              p.vz *= slideDamp;
              p.x += p.vx * dt;
              p.z += p.vz * dt;
              p.yaw = lerpAngle(p.yaw, Math.atan2(0, this.ball.z >= 0 ? 1 : -1), 1 - Math.exp(-6 * dt));
            }
          } else {
            const angle = (p.slotIndex / 6) * Math.PI * 2;
            const tx = gatherX + Math.cos(angle) * 2.2;
            const tz = gatherZ + Math.sin(angle) * 2.2;
            const dx = tx - p.x;
            const dz = tz - p.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.75) {
              const spd = 7.2;
              p.vx = (dx / d) * spd;
              p.vz = (dz / d) * spd;
              p.x += p.vx * dt;
              p.z += p.vz * dt;
              p.yaw = lerpAngle(p.yaw, Math.atan2(dx, dz), dt * 8);
            } else {
              p.vx *= 0.82;
              p.vz *= 0.82;
              p.yaw = lerpAngle(p.yaw, Math.atan2(gatherX - p.x, gatherZ - p.z), dt * 8);
            }
          }
          p.animPhase += dt * 12;
        }
      }
      if (this.phaseTimer <= 0) {
        if (this.matchContext === 'TRAINING') {
          this.setupTrainingDrill(this.trainingDrill);
          this.emitSnapshot();
          return;
        }
        const conceding: TeamSide = this.lastScorerTeam === 'home' ? 'away' : 'home';
        this.placeKickoffPositions(conceding);
        this.phase = 'KICKOFF';
        this.phaseTimer = 1.1;
        this.audio.playWhistle('short');
        this.emitSnapshot();
      }
      return;
    }

    // Keep live weather particles, Ultra Tifo entrances, Match-Up ring & LED stadium boards animating across all active phases
    this.updateWeatherParticles(dt);
    updateTifoEntrance(this.tifoRig, dt, performance.now() * 0.001);
    if (this.matchUpRingMesh) {
      const activeP = this.activeHumanPlayer;
      const showRing =
        Boolean(activeP) &&
        this.phase === 'PLAYING' &&
        this.ball.owner !== activeP &&
        this.isSecondDefHeld();
      this.matchUpRingMesh.visible = showRing;
      if (showRing && activeP) {
        this.matchUpRingMesh.position.set(activeP.x, 0.05, activeP.z);
        const pulse = 1 + Math.sin(performance.now() * 0.012) * 0.07;
        this.matchUpRingMesh.scale.set(pulse, pulse, 1);
      }
    }

    if (this.phase === 'THROW_IN') {
      this.stepThrowIn(dt, diff);
      return;
    }

    if (this.phase === 'CORNER' && this.setPieceTeam === 'home') {
      this.stepHumanCorner(dt);
      return;
    }

    if (this.phase === 'FREE_KICK' && this.setPieceTeam === 'home') {
      this.stepHumanFreeKick(dt);
      return;
    }

    if (this.phase === 'PENALTY' && this.setPieceTeam === 'home') {
      this.stepHumanPenalty(dt);
      return;
    }

    if (this.phase === 'GOAL_KICK' && this.setPieceTeam === 'home') {
      this.stepHumanGoalKick(dt);
      return;
    }

    if (this.phase === 'GOAL_KICK' || this.phase === 'CORNER' || this.phase === 'OFFSIDE' || this.phase === 'FREE_KICK' || this.phase === 'PENALTY') {
      this.stepRestartSetPiece(dt);
      return;
    }

    if (this.phase !== 'PLAYING') return;

    // Smart auto-switch when defending or when a pass is played to a home teammate
    const lockShooterDrill =
      isTraining &&
      (this.trainingDrill === 'SHOOTING' ||
        this.trainingDrill === 'FREE_KICKS' ||
        this.trainingDrill === 'PENALTIES');
    if (this.virtualInput.switchQueued) {
      this.virtualInput.switchQueued = false;
      this.switchActivePlayer();
    } else if (
      !lockShooterDrill &&
      this.ball.owner &&
      this.ball.owner.team === 'home' &&
      !this.ball.owner.isGK &&
      this.ball.owner !== this.activeHumanPlayer
    ) {
      // Always transfer immediate manual control whenever a human-team teammate receives or wins the ball
      this.activeHumanPlayer = this.ball.owner;
    } else if (!lockShooterDrill && (!this.ball.owner || this.ball.owner.team !== 'home')) {
      if (this.ball.intendedReceiver && this.ball.intendedReceiver.team === 'home') {
        this.activeHumanPlayer = this.ball.intendedReceiver;
      } else {
        this.autoSwitchToClosestDefender();
      }
    }

    // Handle active human controls (Player 1)
    this.handleHumanPlayer(dt, tempo);

    // Handle Player 2 controls in Local 2P / LAN Host Match
    const p2Active = this.matchContext === 'LOCAL_MP' || (this.matchContext === 'REMOTE_LAN' && this.lanRole === 'HOST');
    if (p2Active) {
      this.handlePlayer2Controls(dt, tempo);
    }

    // Handle AI teammates & opponents
    this.aiDecisionTimer -= dt;
    const runDecisions = this.aiDecisionTimer <= 0;
    if (runDecisions) this.aiDecisionTimer = diff.decisionCadence;

    for (const p of this.players) {
      if (p.sentOff || !p.rig.root.visible) continue;
      if (p === this.activeHumanPlayer) continue;
      if (p2Active && p === this.awayHumanPlayer) continue;
      if (isTraining && !p.isGK && this.trainingDrill !== 'FREE_PLAY' && this.trainingDrill !== 'CORNERS') {
        continue;
      }
      if (p.isGK) {
        this.stepGoalkeeperAI(p, dt, diff, tempo);
      } else {
        this.stepOutfieldAI(p, dt, diff, tempo, runDecisions);
      }
    }

    // Resolve player-to-player soft separation so athletes never overlap unnaturally
    this.resolvePlayerSeparation();

    // Update ball physics & interactions
    this.stepBallPhysics(dt);
    this.handleBallControlAndTackles(dt, diff);

    // Update goal net ripples & dynamic crowd excitement
    this.updateGoalRipple(this.stadium?.goalHome, dt);
    this.updateGoalRipple(this.stadium?.goalAway, dt);
    const danger = clamp((Math.abs(this.ball.x) / this.spec.halfL - 0.45) * 1.6, 0, 1);
    this.audio.setCrowdExcitement(danger);
    this.audio.tickCrowdAtmosphere(dt, danger, this.stats.homeScore > this.stats.awayScore);

    // Update aim guide lines
    this.updateAimGuides();
  }

  private handleHumanPlayer(dt: number, tempo: number): void {
    const p = this.activeHumanPlayer;
    if (!p) return;

    const mv = this.readMoveVector();
    const sprint = this.isSprintHeld() && p.stamina > 8;
    const hasBall = this.ball.owner === p;
    const passHeld = this.isPassHeld();
    const throughHeld = this.isThroughHeld();
    const shootHeld = this.isShootHeld();
    const crossHeld = this.isCrossHeld();

    // 8 Iconic Skill Moves burst (including direct Rainbow Flick via KeyR & 360° Roulette Spin)
    if (this.virtualInput.skillQueued || this.rainbowQueued) {
      const forceRainbow = this.rainbowQueued;
      this.virtualInput.skillQueued = false;
      this.rainbowQueued = false;
      if (hasBall && p.skillTimer <= 0 && p.stamina > 8) {
        type SkillName =
          | 'STEP_OVER'
          | 'DOUBLE_TOUCH'
          | 'ROULETTE'
          | 'ELASTICO'
          | 'RAINBOW_FLICK'
          | 'NUTMEG'
          | 'SOMBRERO'
          | 'HEEL_CHOP'
          | 'RABONA'
          | 'DRAG_BACK'
          | 'FAKE_SHOT'
          | 'BODY_FEINT'
          | 'FLAIR_HEEL'
          | 'SCISSORS_BURST';
        const personality = getPlayerPersonality(p.profile);
        const chosen: SkillName = forceRainbow
          ? 'RAINBOW_FLICK'
          : this.skillCycleIndex % 3 === 2
          ? personality.altSkill
          : personality.signatureSkill;
        this.skillCycleIndex++;

        p.skillType = chosen;
        p.skillTimer =
          chosen === 'ROULETTE' || chosen === 'RABONA'
            ? 0.44
            : chosen === 'RAINBOW_FLICK' || chosen === 'SCISSORS_BURST'
            ? 0.42
            : chosen === 'SOMBRERO' || chosen === 'FLAIR_HEEL' || chosen === 'DRAG_BACK'
            ? 0.38
            : chosen === 'FAKE_SHOT'
            ? 0.36
            : 0.32;
        p.stamina = Math.max(0, p.stamina - (chosen === 'RAINBOW_FLICK' || chosen === 'RABONA' ? 4.4 : 3.0));

        const dirX = mv.mag > 0.1 ? mv.x : Math.sin(p.yaw);
        const dirZ = mv.mag > 0.1 ? mv.z : Math.cos(p.yaw);
        const sideSign = this.skillCycleIndex % 2 === 0 ? 1 : -1;
        const gap = computeStatGapProfile(p.profile);
        const speedBoost = (10.2 + (p.profile.attrs.dri / 99) * 3.8) * gap.skillBurstMult;

        if (chosen === 'RAINBOW_FLICK') {
          // True physical Rainbow Flick: pops the ball in a high arc OVER the defender into stride!
          p.vx = dirX * (speedBoost * 0.96);
          p.vz = dirZ * (speedBoost * 0.96);
          p.targetYaw = Math.atan2(dirX, dirZ);
          p.touchCooldown = 0.28;
          this.ball.owner = null;
          this.ball.x = p.x - dirX * 0.18;
          this.ball.z = p.z - dirZ * 0.18;
          this.ball.y = Math.max(BALL_RADIUS, 0.42);
          this.ball.vx = dirX * (speedBoost * 1.18);
          this.ball.vz = dirZ * (speedBoost * 1.18);
          this.ball.vy = 7.8;
          this.ball.topspin = -10;
          this.ball.spinX = dirZ * 18;
          this.ball.spinZ = -dirX * 18;
          this.ball.inFlightPass = true;
          this.ball.intendedReceiver = p;
          this.ball.passLockTimer = 0.34;
        } else if (chosen === 'SOMBRERO') {
          // Quick toe-lift flick upward past pressing markers
          p.vx = dirX * (speedBoost * 0.92);
          p.vz = dirZ * (speedBoost * 0.92);
          p.touchCooldown = 0.24;
          this.ball.owner = null;
          this.ball.y = Math.max(BALL_RADIUS, 0.35);
          this.ball.vx = dirX * (speedBoost * 1.05);
          this.ball.vz = dirZ * (speedBoost * 1.05);
          this.ball.vy = 6.2;
          this.ball.inFlightPass = true;
          this.ball.intendedReceiver = p;
          this.ball.passLockTimer = 0.28;
        } else if (chosen === 'ROULETTE') {
          // Smooth 360° Marseille Roulette spin burst
          p.vx = dirX * (speedBoost * 1.02);
          p.vz = dirZ * (speedBoost * 1.02);
        } else if (chosen === 'DOUBLE_TOUCH') {
          p.vx = (dirX * 0.94 - dirZ * 0.56 * sideSign) * speedBoost;
          p.vz = (dirZ * 0.94 + dirX * 0.56 * sideSign) * speedBoost;
        } else if (chosen === 'ELASTICO') {
          p.vx = (dirX * 0.9 + dirZ * 0.66 * sideSign) * (speedBoost + 0.9);
          p.vz = (dirZ * 0.9 - dirX * 0.66 * sideSign) * (speedBoost + 0.9);
        } else if (chosen === 'NUTMEG') {
          // Sharp low push-past right through defender's lane
          p.vx = dirX * (speedBoost * 1.12);
          p.vz = dirZ * (speedBoost * 1.12);
        } else if (chosen === 'HEEL_CHOP') {
          // Crisp 45° diagonal cutback feint
          p.vx = (dirX * 0.55 - dirZ * 0.85 * sideSign) * (speedBoost * 1.04);
          p.vz = (dirZ * 0.55 + dirX * 0.85 * sideSign) * (speedBoost * 1.04);
        } else if (chosen === 'RABONA') {
          // Crossed-leg behind-foot whip push & subtle lateral drift
          p.vx = (dirX * 0.88 + dirZ * 0.48 * sideSign) * (speedBoost * 1.06);
          p.vz = (dirZ * 0.88 - dirX * 0.48 * sideSign) * (speedBoost * 1.06);
          this.ball.spinY = sideSign * 20;
        } else if (chosen === 'DRAG_BACK') {
          // Sole-roll pull back & pivot accelerate away
          p.vx = (dirX * 0.45 - dirZ * 0.88 * sideSign) * (speedBoost * 1.02);
          p.vz = (dirZ * 0.45 + dirX * 0.88 * sideSign) * (speedBoost * 1.02);
        } else if (chosen === 'FAKE_SHOT') {
          // Shot wind-up fake then explosive chop sideways
          p.vx = (dirX * 0.72 + dirZ * 0.7 * sideSign) * (speedBoost * 1.1);
          p.vz = (dirZ * 0.72 - dirX * 0.7 * sideSign) * (speedBoost * 1.1);
        } else if (chosen === 'BODY_FEINT') {
          // Deep shoulder drop fake opposite then burst through
          p.vx = (dirX * 0.9 - dirZ * 0.52 * sideSign) * (speedBoost * 1.14);
          p.vz = (dirZ * 0.9 + dirX * 0.52 * sideSign) * (speedBoost * 1.14);
        } else if (chosen === 'FLAIR_HEEL') {
          // Spinning backheel touch pop past marker
          p.vx = dirX * (speedBoost * 1.05);
          p.vz = dirZ * (speedBoost * 1.05);
          this.ball.vy = Math.max(this.ball.vy, 3.2);
          this.ball.topspin = -6;
        } else if (chosen === 'SCISSORS_BURST') {
          // Double rapid scissors + explosive exit
          p.vx = (dirX * 0.96 - dirZ * 0.34 * sideSign) * (speedBoost * 1.18);
          p.vz = (dirZ * 0.96 + dirX * 0.34 * sideSign) * (speedBoost * 1.18);
        } else {
          p.vx = (dirX * 0.84 - dirZ * 0.5 * sideSign) * speedBoost;
          p.vz = (dirZ * 0.84 + dirX * 0.5 * sideSign) * speedBoost;
        }

        const labelsAr: Record<SkillName, string> = {
          STEP_OVER: 'مراوغة ستب أوفر',
          DOUBLE_TOUCH: 'دبل تاتش',
          ROULETTE: 'دوران 360 روليت',
          ELASTICO: 'إيلاستيكو',
          RAINBOW_FLICK: 'ريمبو فليك',
          NUTMEG: 'كوبري',
          SOMBRERO: 'سومبريرو',
          HEEL_CHOP: 'كعب قاطع',
          RABONA: 'رابونا استعراضية',
          DRAG_BACK: 'سحب للخلف',
          FAKE_SHOT: 'تسديدة وهمية',
          BODY_FEINT: 'تمويه جسم',
          FLAIR_HEEL: 'كعب طائر',
          SCISSORS_BURST: 'مقصية سريعة',
        };
        const labelsEn: Record<SkillName, string> = {
          STEP_OVER: 'STEP-OVER',
          DOUBLE_TOUCH: 'DOUBLE TOUCH',
          ROULETTE: '360° ROULETTE',
          ELASTICO: 'ELASTICO',
          RAINBOW_FLICK: 'RAINBOW FLICK',
          NUTMEG: 'NUTMEG',
          SOMBRERO: 'SOMBRERO',
          HEEL_CHOP: 'HEEL CHOP',
          RABONA: 'RABONA',
          DRAG_BACK: 'DRAG BACK',
          FAKE_SHOT: 'FAKE SHOT',
          BODY_FEINT: 'BODY FEINT',
          FLAIR_HEEL: 'FLAIR HEEL',
          SCISSORS_BURST: 'SCISSORS BURST',
        };
        // Ankle-breaker check: stagger nearby chasing defenders on crisp skill moves!
        let brokeAnkle = false;
        for (const opp of this.players) {
          if (opp.team === p.team || opp.isGK || opp.sentOff) continue;
          const dOpp = Math.hypot(opp.x - p.x, opp.z - p.z);
          if (dOpp < 3.6 && Math.random() < (p.profile.attrs.dri / 100) * 0.85) {
            opp.staggerTimer = Math.max(opp.staggerTimer, 0.58);
            opp.vx *= 0.25;
            opp.vz *= 0.25;
            brokeAnkle = true;
          }
        }
        if (brokeAnkle && this.arcade.lastAnkleBreakerTimer <= 0) {
          this.arcade.lastAnkleBreakerTimer = 2.0;
          this.activeSkillLabel =
            this.settings.language === 'ar' ? 'كسر الكاحل!' : 'ANKLE BREAKER!';
          this.activeSkillTimer = 1.25;
          this.audio.playAnkleBreakerWhoosh();
          this.commentator.say('ANKLE_BREAKER', p.profile.nameAr);
          this.spawnBurst(p.x, 0.28, p.z, 10, 0x38bdf8, 6.4, 3.0, 0.45, 0.9);
          const fireTriggered = addTeamMomentum(this.arcade, p.team, 14);
          if (fireTriggered && p.team === 'home') {
            this.audio.playTeamFirePulse();
            this.commentator.say('TEAM_FIRE');
          }
        } else {
          const pers = getPlayerPersonality(p.profile);
          this.activeSkillLabel =
            this.settings.language === 'ar'
              ? `${labelsAr[chosen]} · ${pers.titleAr}`
              : `${labelsEn[chosen]} · ${pers.titleEn}`;
          this.activeSkillTimer = 1.25;
          const skillEvt =
            chosen === 'DOUBLE_TOUCH'
              ? 'DOUBLE_TOUCH'
              : chosen === 'ROULETTE'
              ? 'ROULETTE'
              : chosen === 'ELASTICO'
              ? 'ELASTICO'
              : 'SKILL_MOVE';
          this.commentator.say(skillEvt, p.profile.nameAr);
          addTeamMomentum(this.arcade, p.team, 6);
        }
        this.audio.playKick(chosen === 'RAINBOW_FLICK' ? 0.34 : 0.24);
      }
    }

    // Slide Tackle (when defending!)
    if (this.virtualInput.slideQueued) {
      this.virtualInput.slideQueued = false;
      if (!hasBall && p.slideTimer <= 0 && p.stamina > 12) {
        p.slideTimer = 0.34;
        p.stamina = Math.max(0, p.stamina - 6);
        const dx = this.ball.x - p.x;
        const dz = this.ball.z - p.z;
        const dist = Math.hypot(dx, dz) || 1;
        const dirX = mv.mag > 0.25 ? mv.x : dx / dist;
        const dirZ = mv.mag > 0.25 ? mv.z : dz / dist;
        p.vx = dirX * 11.4 * tempo;
        p.vz = dirZ * 11.4 * tempo;
        p.targetYaw = Math.atan2(dirX, dirZ);
        this.spawnBurst(p.x, 0.12, p.z, 10, 0x2d6a2e, 5.2, 3.4, 0.52, 0.85);
        this.spawnBurst(p.x, 0.08, p.z, 7, 0x6b4f35, 4.1, 2.6, 0.58, 0.72);
        triggerHaptic([18]);
        this.audio.playTackle();
      }
    }

    // Active charging logic when human holds ball OR is the locked pass receiver about to meet it
    const isReceiving = this.ball.intendedReceiver === p && this.ball.inFlightPass;
    const canAct = hasBall || (isReceiving && Math.hypot(this.ball.x - p.x, this.ball.z - p.z) < 5.5);

    if (canAct) {
      // FAKE SHOT (Shot Feint): tap Pass (J/X) while charging a shot OR press dedicated Fake Shot (KeyX / HUD button)!
      if (
        (this.fakeShotQueued && hasBall) ||
        (this.chargeType === 'SHOT' && passHeld && !this.prevPassHeld && hasBall)
      ) {
        this.fakeShotQueued = false;
        const dirX = mv.mag > 0.15 ? mv.x : Math.sin(p.yaw);
        const dirZ = mv.mag > 0.15 ? mv.z : Math.cos(p.yaw);
        const sideSign = this.skillCycleIndex % 2 === 0 ? 1 : -1;
        this.skillCycleIndex++;
        p.vx = (dirX * 0.56 - dirZ * 0.83 * sideSign) * 10.8;
        p.vz = (dirZ * 0.56 + dirX * 0.83 * sideSign) * 10.8;
        p.targetYaw = Math.atan2(p.vx, p.vz);
        p.skillType = 'FAKE_SHOT';
        p.skillTimer = 0.36;
        p.touchCooldown = 0.08;
        let fooled = false;
        for (const opp of this.players) {
          if (opp.team === p.team || opp.isGK || opp.sentOff) continue;
          if (Math.hypot(opp.x - p.x, opp.z - p.z) < 4.1) {
            opp.staggerTimer = Math.max(opp.staggerTimer, 0.72);
            opp.vx *= 0.18;
            opp.vz *= 0.18;
            fooled = true;
          }
        }
        this.chargeType = 'NONE';
        this.chargePower = 0;
        this.activeSkillLabel =
          this.settings.language === 'ar'
            ? fooled
              ? 'فيك شوت خادع!'
              : 'فيك شوت!'
            : fooled
            ? 'FAKE SHOT! SENT!'
            : 'FAKE SHOT!';
        this.activeSkillTimer = 1.15;
        this.audio.playFakeShotFeint();
        this.commentator.say('FAKE_SHOT', p.profile.nameAr);
        this.spawnBurst(p.x, 0.22, p.z, 9, 0xfacc15, 5.4, 2.6, 0.38, 0.88);
        addTeamMomentum(this.arcade, p.team, fooled ? 12 : 8);
      } else if (shootHeld) {
        if (this.chargeType !== 'SHOT') {
          this.chargeType = 'SHOT';
          this.chargePower = 0.14;
        } else {
          this.chargePower = clamp(this.chargePower + dt * 0.96, 0.14, 1.0);
        }
      } else if (this.prevShootHeld && this.chargeType === 'SHOT') {
        const swipeElev = this.virtualInput.shotElevation ?? 0;
        const useChip = this.isChipHeld() || swipeElev > 0.72;
        const useDriven = this.isDrivenShotHeld() || swipeElev < -0.58;
        const useFinesse =
          Boolean(this.virtualInput.finesseShot) ||
          this.keys.has('KeyZ') ||
          Math.abs(this.virtualInput.shotCurve ?? 0) > 0.35;
        if (useChip && !this.isStunningHeld()) {
          this.executeChipShot(p, this.chargePower, mv);
        } else {
          this.executeShot(p, this.chargePower, mv, useFinesse, useDriven);
        }
        this.virtualInput.finesseShot = false;
        this.virtualInput.chipHeld = false;
        this.virtualInput.drivenHeld = false;
        this.virtualInput.stunningHeld = false;
        this.virtualInput.shotElevation = 0;
        this.virtualInput.shotCurve = 0;
        this.shotStyleSelected = 'NORMAL';
        this.chargeType = 'NONE';
        this.chargePower = 0;
      }

      // PASS charging (swiping UP seamlessly transitions to CROSS without firing a ground pass!)
      if (!shootHeld && passHeld) {
        if (this.chargeType !== 'PASS') {
          this.chargeType = 'PASS';
          this.chargePower = 0.20;
        } else {
          this.chargePower = clamp(this.chargePower + dt * 0.88, 0.20, 1.0);
        }
      } else if (this.prevPassHeld && !crossHeld && this.chargeType === 'PASS') {
        this.executePass(p, this.chargePower, mv, false, false);
        this.chargeType = 'NONE';
        this.chargePower = 0;
      }

      // THROUGH PASS charging
      if (!shootHeld && !passHeld && throughHeld) {
        if (this.chargeType !== 'THROUGH') {
          this.chargeType = 'THROUGH';
          this.chargePower = 0.24;
        } else {
          this.chargePower = clamp(this.chargePower + dt * 0.88, 0.24, 1.0);
        }
      } else if (this.prevThroughHeld && this.chargeType === 'THROUGH') {
        this.executePass(p, this.chargePower, mv, true, false);
        this.chargeType = 'NONE';
        this.chargePower = 0;
      }

      // CROSS / LOB charging
      if (!shootHeld && !passHeld && !throughHeld && crossHeld) {
        if (this.chargeType !== 'CROSS') {
          this.chargeType = 'CROSS';
          this.chargePower = 0.30;
        } else {
          this.chargePower = clamp(this.chargePower + dt * 0.85, 0.30, 1.0);
        }
      } else if (this.prevCrossHeld && this.chargeType === 'CROSS') {
        this.executePass(p, this.chargePower, mv, false, true);
        this.chargeType = 'NONE';
        this.chargePower = 0;
      }
    } else if (this.chargeType !== 'THROW') {
      this.chargeType = 'NONE';
      this.chargePower = 0;
    }

    this.prevPassHeld = passHeld;
    this.prevThroughHeld = throughHeld;
    this.prevShootHeld = shootHeld;
    this.prevCrossHeld = crossHeld;

    // Double-Tap Sprint Knock-On: burst the ball ahead into open space to beat defenders!
    const closeControl = hasBall && this.isCloseControlHeld();
    const nowMs = performance.now();
    if (sprint && !this.prevSprintHeld && hasBall && mv.mag > 0.25 && this.knockOnCooldown <= 0) {
      if (nowMs - this.lastSprintTapAt < 340) {
        this.knockOnCooldown = 1.65;
        this.lastSprintTapAt = 0;
        const kSpeed = 9.4 * tempo + (p.profile.attrs.pac / 99) * 2.2;
        this.ball.owner = null;
        this.ball.lastTouchTeam = p.team;
        this.ball.lastTouchPlayer = p;
        this.ball.vx = mv.x * kSpeed;
        this.ball.vz = mv.z * kSpeed;
        this.ball.vy = 0.45;
        this.ball.inFlightPass = false;
        p.vx = mv.x * (kSpeed * 0.88);
        p.vz = mv.z * (kSpeed * 0.88);
        p.touchCooldown = 0.22;
        p.stamina = Math.max(0, p.stamina - 4.5);
        this.activeSkillLabel = this.settings.language === 'ar' ? 'انطلاقة بالكورة!' : 'KNOCK-ON BURST!';
        this.activeSkillTimer = 0.95;
        this.spawnBurst(this.ball.x, 0.16, this.ball.z, 7, 0x38bdf8, 4.8, 2.2, 0.36, 0.8);
        this.audio.playKick(0.35);
      } else {
        this.lastSprintTapAt = nowMs;
      }
    }
    this.prevSprintHeld = sprint;

    // Movement calculation — smooth rhythmic arcade pace (responsive, NOT frantic!)
    if (p.slideTimer > 0) {
      p.vx *= 0.94;
      p.vz *= 0.94;
    } else if (p.stunTimer <= 0) {
      const gap = computeStatGapProfile(p.profile);
      const staFactor = 0.82 + (p.stamina / 100) * 0.18;
      const dribbleDrag = hasBall ? Math.min(1.0, 0.88 + gap.dribbleMult * 0.085) : 1.0;
      const closeDrag = closeControl ? 0.81 : 1.0;
      const hotBoost = p.id === this.hotFormPlayerId && this.hotFormTimer > 0 ? 1.06 : 1.0;
      const fireBoost = p.team === 'home' && this.arcade.homeFireTimer > 0 ? 1.08 : 1.0;
      const touchTurbo =
        p.id === this.arcade.firstTouchBoostPlayerId && this.arcade.firstTouchBoostTimer > 0
          ? 1.11
          : 1.0;
      const orbTurbo =
        p.id === this.arcadeTurboPlayerId && this.arcadeTurboTimer > 0 ? 1.22 : 1.0;
      const maxSpeed =
        (sprint && !closeControl ? 8.8 : 6.1) *
        gap.paceMult *
        staFactor *
        dribbleDrag *
        closeDrag *
        tempo *
        hotBoost *
        fireBoost *
        touchTurbo *
        orbTurbo;

      let desireX = mv.x;
      let desireZ = mv.z;
      let desireMag = mv.mag;

      // Defensive Match-Up jockey assist when holding Match-Up (E / مراقبة) without ball
      const isMatchUp = !hasBall && this.isSecondDefHeld();
      if (isMatchUp) {
        const ownGoalX = -this.spec.halfL;
        const carrier = this.ball.owner ?? null;
        const targetX = carrier
          ? THREE.MathUtils.lerp(carrier.x, ownGoalX, 0.14)
          : this.ball.x;
        const targetZ = carrier
          ? THREE.MathUtils.lerp(carrier.z, 0, 0.12)
          : this.ball.z;
        const tx = targetX - p.x;
        const tz = targetZ - p.z;
        const d = Math.hypot(tx, tz) || 1;
        const jW = mv.mag < 0.25 ? 0.96 : 0.42;
        desireX = desireX * (1 - jW) + (tx / d) * jW;
        desireZ = desireZ * (1 - jW) + (tz / d) * jW;
        const dl = Math.hypot(desireX, desireZ) || 1;
        desireX /= dl;
        desireZ /= dl;
        desireMag = Math.max(desireMag, d > 1.4 ? 0.9 : 0.55);
      } else if (!hasBall && this.isPressHeld() && mv.mag < 0.15) {
        // Defensive press assist when holding Press without ball
        const tx = this.ball.x - p.x;
        const tz = this.ball.z - p.z;
        const d = Math.hypot(tx, tz) || 1;
        desireX = tx / d;
        desireZ = tz / d;
        desireMag = 1;
      }

      // Strong sticky receiver lock-on when ball is passed to this player — NEVER drift away from an incoming pass!
      if (isReceiving && !hasBall) {
        const pred = this.predictBallIntercept(p);
        const tx = pred.x - p.x;
        const tz = pred.z - p.z;
        const d = Math.hypot(tx, tz);
        if (d > 0.22) {
          const rx = tx / d;
          const rz = tz / d;
          const dotAlign = mv.mag > 0.15 ? mv.x * rx + mv.z * rz : 1;
          const autoWeight = mv.mag < 0.28 ? 1.0 : dotAlign < -0.55 ? 0.28 : 0.82;
          desireX = desireX * (1 - autoWeight) + rx * autoWeight;
          desireZ = desireZ * (1 - autoWeight) + rz * autoWeight;
          const dl = Math.hypot(desireX, desireZ) || 1;
          desireX /= dl;
          desireZ /= dl;
          desireMag = Math.max(desireMag, d > 1.2 ? 1.0 : 0.88);
        }
      }

      const targetVx = desireX * maxSpeed * desireMag;
      const targetVz = desireZ * maxSpeed * desireMag;
      // Snappy controlled-arcade acceleration & extra-tight Close Control turns
      const accelRate = (11.8 + (p.profile.attrs.acc / 99) * 9.5) * gap.accelMult * (closeControl ? 1.28 : 1.0);
      const accelBlend = 1 - Math.exp(-accelRate * dt);
      p.vx = THREE.MathUtils.lerp(p.vx, targetVx, accelBlend);
      p.vz = THREE.MathUtils.lerp(p.vz, targetVz, accelBlend);

      if (closeControl) {
        // Protective shielding gently keeps ball glued tight to feet
        p.touchCooldown = Math.min(p.touchCooldown, 0.04);
      }

      if (Math.hypot(p.vx, p.vz) > 0.32) {
        p.targetYaw = Math.atan2(p.vx, p.vz);
      }

      if (sprint && mv.mag > 0.3) {
        const staDrain = 4.6 * gap.staminaDrainMult * (fireBoost > 1 ? 0.65 : 1.0);
        p.stamina = Math.max(0, p.stamina - staDrain * dt);
      } else {
        p.stamina = Math.min(100, p.stamina + 4.4 * dt);
      }
    }

    p.x += p.vx * dt;
    p.z += p.vz * dt;
    this.clampPlayerBounds(p);
    const turnGap = computeStatGapProfile(p.profile);
    const turnSpeed = (13.8 + (hasBall ? 2.4 : 0)) * turnGap.turnRateMult;
    p.yaw = lerpAngle(p.yaw, p.targetYaw, 1 - Math.exp(-turnSpeed * dt));

    // Update overhead power sprite
    if (this.chargeType !== 'NONE') {
      p.rig.powerSprite.visible = true;
      drawPowerBar(p.rig.powerCanvasCtx, p.rig.powerTexture, this.chargePower, this.chargeType);
    } else {
      p.rig.powerSprite.visible = false;
    }
  }

  /** Local 2-Player or LAN Host-synced Player 2 (Away Team) */
  private handlePlayer2Controls(dt: number, tempo: number): void {
    const awayOutfield = this.players.filter((pl) => pl.team === 'away' && !pl.isGK);
    if (awayOutfield.length === 0) return;

    if (this.ball.owner?.team === 'away' && !this.ball.owner.isGK) {
      this.awayHumanPlayer = this.ball.owner;
    } else if (!this.awayHumanPlayer || !awayOutfield.includes(this.awayHumanPlayer)) {
      this.awayHumanPlayer = awayOutfield.sort(
        (a, b) => Math.hypot(a.x - this.ball.x, a.z - this.ball.z) - Math.hypot(b.x - this.ball.x, b.z - this.ball.z),
      )[0];
    } else {
      const closest = [...awayOutfield].sort(
        (a, b) => Math.hypot(a.x - this.ball.x, a.z - this.ball.z) - Math.hypot(b.x - this.ball.x, b.z - this.ball.z),
      )[0];
      if (Math.hypot(closest.x - this.ball.x, closest.z - this.ball.z) + 2.5 < Math.hypot(this.awayHumanPlayer.x - this.ball.x, this.awayHumanPlayer.z - this.ball.z)) {
        this.awayHumanPlayer = closest;
      }
    }

    const p2 = this.awayHumanPlayer;
    if (!p2) return;

    const mv = this.readP2MoveVector();
    const isRemote = Boolean(this.remoteGuestInput);
    const r = this.remoteGuestInput;
    const sprint = isRemote ? Boolean(r?.sprint) : this.keys.has('ShiftRight');
    const pass = isRemote ? Boolean(r?.pass) : this.keys.has('Numpad1') || this.keys.has('Comma');
    const shoot = isRemote ? Boolean(r?.shoot) : this.keys.has('Enter') || this.keys.has('Numpad2') || this.keys.has('Period');
    const through = isRemote ? Boolean(r?.through) : this.keys.has('Numpad3') || this.keys.has('Slash');
    const cross = isRemote ? Boolean(r?.cross) : false;
    const skill = isRemote ? Boolean(r?.skill || r?.doubleTouch) : false;
    const slide = isRemote ? Boolean(r?.slide) : false;
    const switchP = isRemote ? Boolean(r?.switchP) : false;
    const blitz = isRemote ? Boolean(r?.blitz) : false;
    const powerShot = isRemote ? Boolean(r?.powerShot) : false;

    if (switchP && !this.p2PrevSwitch && awayOutfield.length > 1) {
      const sorted = [...awayOutfield].sort(
        (a, b) => Math.hypot(a.x - this.ball.x, a.z - this.ball.z) - Math.hypot(b.x - this.ball.x, b.z - this.ball.z),
      );
      this.awayHumanPlayer = sorted[0] === p2 ? sorted[1] : sorted[0];
    }

    if (skill && !this.p2PrevSkill && this.ball.owner === p2 && p2.skillTimer <= 0 && p2.stamina > 8) {
      const pers2 = getPlayerPersonality(p2.profile);
      p2.skillType = r?.doubleTouch ? 'DOUBLE_TOUCH' : pers2.signatureSkill;
      p2.skillTimer = 0.36;
      p2.stamina = Math.max(0, p2.stamina - 3.2);
      const dx = mv.mag > 0.1 ? mv.x : Math.sin(p2.yaw);
      const dz = mv.mag > 0.1 ? mv.z : Math.cos(p2.yaw);
      p2.vx = dx * 12.2;
      p2.vz = dz * 12.2;
      this.audio.playSkillWhoosh();
      this.spawnShockwave(p2.x, 0.14, p2.z, 0xfbbf24, 3.2, 0.35);
    }

    if (slide && !this.p2PrevSlide && this.ball.owner !== p2 && p2.slideTimer <= 0 && p2.stamina > 12) {
      p2.slideTimer = 0.34;
      p2.stamina = Math.max(0, p2.stamina - 6);
      const dx = this.ball.x - p2.x;
      const dz = this.ball.z - p2.z;
      const d = Math.hypot(dx, dz) || 1;
      p2.vx = (mv.mag > 0.2 ? mv.x : dx / d) * 10.6 * tempo;
      p2.vz = (mv.mag > 0.2 ? mv.z : dz / d) * 10.6 * tempo;
      this.audio.playTackle();
    }

    if (this.ball.owner === p2) {
      if (blitz) {
        this.executeShot(p2, 0.88, mv, true, false, 'NONE', true);
      } else if (powerShot) {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
        this.executeShot(p2, 0.94, mv, false, false, 'NONE', false);
      } else if (shoot) {
        this.p2ChargingType = 'SHOT';
        this.p2ChargePower = clamp(this.p2ChargePower + dt * 0.96, 0.20, 1.0);
      } else if (this.p2PrevShoot && this.p2ChargingType === 'SHOT') {
        const useFinesse = Boolean(isRemote && r?.finesse);
        const useDriven = Boolean(isRemote && (r?.driven || (r?.shotElev ?? 0) < -0.58));
        const useChip = Boolean(isRemote && (r?.chip || (r?.shotElev ?? 0) > 0.72));
        if (useChip) {
          this.executeChipShot(p2, this.p2ChargePower || 0.62, mv);
        } else {
          this.executeShot(p2, this.p2ChargePower || 0.66, mv, useFinesse, useDriven);
        }
        this.p2ChargingType = 'NONE';
        this.p2ChargePower = 0;
      } else if (pass) {
        this.p2ChargingType = 'PASS';
        this.p2ChargePower = clamp(this.p2ChargePower + dt * 0.88, 0.22, 1.0);
      } else if (this.p2PrevPass && this.p2ChargingType === 'PASS') {
        this.executePass(p2, this.p2ChargePower || 0.52, mv, false, false);
        this.p2ChargingType = 'NONE';
        this.p2ChargePower = 0;
      } else if (through) {
        this.p2ChargingType = 'THROUGH';
        this.p2ChargePower = clamp(this.p2ChargePower + dt * 0.88, 0.24, 1.0);
      } else if (this.p2PrevThrough && this.p2ChargingType === 'THROUGH') {
        this.executePass(p2, this.p2ChargePower || 0.58, mv, true, false);
        this.p2ChargingType = 'NONE';
        this.p2ChargePower = 0;
      } else if (cross) {
        this.p2ChargingType = 'CROSS';
        this.p2ChargePower = clamp(this.p2ChargePower + dt * 0.85, 0.30, 1.0);
      } else if (this.p2PrevCross && this.p2ChargingType === 'CROSS') {
        this.executePass(p2, this.p2ChargePower || 0.64, mv, false, true);
        this.p2ChargingType = 'NONE';
        this.p2ChargePower = 0;
      }
    } else {
      this.p2ChargingType = 'NONE';
      this.p2ChargePower = 0;
    }
    this.p2PrevPass = pass;
    this.p2PrevShoot = shoot;
    this.p2PrevThrough = through;
    this.p2PrevCross = cross;
    this.p2PrevSkill = skill;
    this.p2PrevSlide = slide;
    this.p2PrevSwitch = switchP;

    if (p2.stunTimer <= 0 && p2.slideTimer <= 0) {
      const pacFactor = 0.8 + (p2.profile.attrs.pac / 99) * 0.34;
      const spd = (sprint ? 9.2 : 6.4) * pacFactor * tempo;
      const blend = 1 - Math.exp(-11.0 * dt);
      p2.vx = THREE.MathUtils.lerp(p2.vx, mv.x * spd * mv.mag, blend);
      p2.vz = THREE.MathUtils.lerp(p2.vz, mv.z * spd * mv.mag, blend);
      if (Math.hypot(p2.vx, p2.vz) > 0.36) p2.targetYaw = Math.atan2(p2.vx, p2.vz);
    }
    p2.x += p2.vx * dt;
    p2.z += p2.vz * dt;
    this.clampPlayerBounds(p2);
    p2.yaw = lerpAngle(p2.yaw, p2.targetYaw, 1 - Math.exp(-13.5 * dt));
  }

  /** Spawns & updates glowing on-pitch 3D Arcade Boost Orbs (Turbo / Super Shot / Stamina / Momentum) */
  private updateArcadePowerOrb(dt: number): void {
    if (!this.arcadeOrbGroup || !this.arcadeOrbRing || !this.arcadeOrbCore) return;
    if (this.phase !== 'PLAYING' || this.matchContext === 'TRAINING' || this.lanRole === 'GUEST') {
      this.arcadeOrbGroup.visible = false;
      return;
    }
    if (!this.arcadeOrbActive) {
      this.arcadeOrbCooldown -= dt;
      if (this.arcadeOrbCooldown <= 0) {
        const types: Array<typeof this.arcadeOrbType> = ['TURBO', 'SUPER_SHOT', 'STAMINA', 'MOMENTUM'];
        this.arcadeOrbType = types[Math.floor(Math.random() * types.length)];
        this.arcadeOrbX = (Math.random() - 0.5) * this.spec.halfL * 1.1;
        this.arcadeOrbZ = (Math.random() - 0.5) * this.spec.halfW * 1.05;
        this.arcadeOrbActive = true;
        this.arcadeOrbGroup.position.set(this.arcadeOrbX, 0, this.arcadeOrbZ);
        const col =
          this.arcadeOrbType === 'TURBO'
            ? 0xfacc15
            : this.arcadeOrbType === 'SUPER_SHOT'
            ? 0xef4444
            : this.arcadeOrbType === 'STAMINA'
            ? 0x10b981
            : 0x38bdf8;
        (this.arcadeOrbRing.material as THREE.MeshBasicMaterial).color.setHex(col);
        const cMat = this.arcadeOrbCore.material as THREE.MeshStandardMaterial;
        cMat.color.setHex(col);
        cMat.emissive.setHex(col);
        this.arcadeOrbGroup.visible = true;
      }
      return;
    }

    // Spin & bob orb gently above turf
    this.arcadeOrbCore.rotation.y += dt * 2.4;
    this.arcadeOrbCore.rotation.x += dt * 1.2;
    this.arcadeOrbCore.position.y = 1.15 + Math.sin(performance.now() * 0.004) * 0.22;
    const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.14;
    this.arcadeOrbRing.scale.set(pulse, pulse, 1);

    // Check pickup by any active outfield player
    for (const pl of this.players) {
      if (pl.isGK || pl.sentOff) continue;
      if (Math.hypot(pl.x - this.arcadeOrbX, pl.z - this.arcadeOrbZ) < 1.85) {
        this.arcadeOrbActive = false;
        this.arcadeOrbGroup.visible = false;
        this.arcadeOrbCooldown = 19;
        const isAr = this.settings.language === 'ar';
        const col =
          this.arcadeOrbType === 'TURBO'
            ? 0xfacc15
            : this.arcadeOrbType === 'SUPER_SHOT'
            ? 0xef4444
            : this.arcadeOrbType === 'STAMINA'
            ? 0x10b981
            : 0x38bdf8;
        this.spawnShockwave(this.arcadeOrbX, 0.14, this.arcadeOrbZ, col, 4.6, 0.5);
        this.spawnBurst(this.arcadeOrbX, 1.0, this.arcadeOrbZ, 18, col, 7.2, 4.6, 0.75, 1.1);
        this.audio.playSkillWhoosh();
        if (this.arcadeOrbType === 'TURBO') {
          this.arcadeTurboPlayerId = pl.id;
          this.arcadeTurboTimer = 8.0;
          if (pl.team === 'home') {
            this.activeSkillLabel = isAr ? '⚡ تيربو أركيد! سرعة خارقة' : '⚡ ARCADE TURBO!';
            this.activeSkillTimer = 1.6;
          }
        } else if (this.arcadeOrbType === 'SUPER_SHOT') {
          this.arcadeSuperShotTeam = pl.team;
          if (pl.team === 'home') {
            this.activeSkillLabel = isAr ? '🔥 تسديدة خارقة جاهزة!' : '🔥 SUPER SHOT READY!';
            this.activeSkillTimer = 1.8;
          }
        } else if (this.arcadeOrbType === 'STAMINA') {
          for (const tm of this.players) {
            if (tm.team === pl.team) tm.stamina = Math.min(100, tm.stamina + 35);
          }
          if (pl.team === 'home') {
            this.activeSkillLabel = isAr ? '💚 تعبئة طاقة الفريق!' : '💚 TEAM STAMINA BOOST!';
            this.activeSkillTimer = 1.6;
          }
        } else {
          addTeamMomentum(this.arcade, pl.team, 24);
          if (pl.team === 'home') {
            this.arcade.homePassCombo += 2;
            this.activeSkillLabel = isAr ? '🎯 شحن الزخم والكومبو!' : '🎯 MOMENTUM SURGE!';
            this.activeSkillTimer = 1.6;
          }
        }
        if (pl.team === 'home') triggerHaptic([18, 12, 24]);
        this.emitSnapshot();
        break;
      }
    }
  }

  private predictBallIntercept(p: SimPlayer): { x: number; z: number } {
    const speed = Math.hypot(this.ball.vx, this.ball.vz);
    if (speed < 1.2) return { x: this.ball.x, z: this.ball.z };
    const dist = Math.hypot(this.ball.x - p.x, this.ball.z - p.z);
    const playerMax = 8.8 + (p.profile.attrs.pac / 99) * 2.6;
    // Estimate optimal meet time balancing ball speed & player closing speed
    const t = clamp(dist / Math.max(6.5, speed * 0.65 + playerMax * 0.75), 0.08, 1.15);
    // Approximate turf/air deceleration factor
    const dragFactor = this.ball.y > BALL_RADIUS + 0.2 ? 0.86 : 0.72;
    return {
      x: clamp(this.ball.x + this.ball.vx * t * dragFactor, -this.spec.halfL + 0.8, this.spec.halfL - 0.8),
      z: clamp(this.ball.z + this.ball.vz * t * dragFactor, -this.spec.halfW + 0.8, this.spec.halfW - 0.8),
    };
  }

  /** Smart Directional Analog-first teammate pass target selection */
  private findPassTarget(
    passer: SimPlayer,
    mv: { x: number; z: number; mag: number },
    isThrough: boolean,
  ): { target: SimPlayer | null; risk: 'OPEN' | 'CONTESTED' | 'BLOCKED'; aimX: number; aimZ: number } {
    const teammates = this.players.filter((pl) => pl.team === passer.team && pl !== passer && !pl.isGK);
    if (teammates.length === 0) {
      return { target: null, risk: 'OPEN', aimX: passer.x + Math.sin(passer.yaw) * 10, aimZ: passer.z + Math.cos(passer.yaw) * 10 };
    }

    const useAim = mv.mag > 0.16;
    const dirX = useAim ? mv.x : Math.sin(passer.yaw);
    const dirZ = useAim ? mv.z : Math.cos(passer.yaw);
    const attackDir = passer.team === 'home' ? 1 : -1;

    let best: SimPlayer | null = null;
    let bestScore = -Infinity;

    // Check local congestion around passer so AI & manual passes reward open-space switches of play!
    const oppsAll = this.players.filter((pl) => pl.team !== passer.team && !pl.isGK);
    const sameFlankOpps = oppsAll.filter(
      (o) => Math.hypot(o.x - passer.x, o.z - passer.z) < 12 && Math.sign(o.z || 1) === Math.sign(passer.z || 1),
    ).length;

    for (const mate of teammates) {
      const dx = mate.x - passer.x;
      const dz = mate.z - passer.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.2 || dist > (this.spec.mode === '11v11' ? 56 : 36)) continue;
      const dot = (dx / dist) * dirX + (dz / dist) * dirZ;

      // Directional cone priority — never accidentally pick a teammate behind you when aiming forward!
      const coneStrict = this.settings.passAssist === 'MANUAL' ? 0.42 : this.settings.passAssist === 'BALANCED' ? 0.16 : -0.15;
      if (useAim && dot < coneStrict) continue;

      // Compute receiver openness (distance to closest opponent)
      let receiverSpace = 14;
      for (const o of oppsAll) {
        const od = Math.hypot(o.x - mate.x, o.z - mate.z);
        if (od < receiverSpace) receiverSpace = od;
      }

      // Bonus for switching play diagonally to the wide-open opposite wing when congested!
      const isSwitchOfPlay = sameFlankOpps >= 2 && Math.abs(mate.z - passer.z) > this.spec.halfW * 0.72 && receiverSpace > 6.5;
      const switchBonus = isSwitchOfPlay ? 11.5 : 0;
      const spaceBonus = Math.min(8, receiverSpace * 0.9);
      const passerVisionBonus = (passer.profile.attrs.pas / 100) * (isThrough ? 7.5 : 3.5);

      let score = dot * 42 - dist * 0.34 + (dx * attackDir > 0 ? 6.0 : 0) + spaceBonus + switchBonus + passerVisionBonus;
      if (isThrough && dx * attackDir > 2) score += 10.5;
      if (passer.profile.skills.includes('THROUGH_PASSING') && isThrough) score += 4.0;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }

    if (!best) {
      // Fallback: closest teammate in general forward hemisphere
      best = teammates.sort((a, b) => {
        const da = Math.hypot(a.x - passer.x, a.z - passer.z);
        const db = Math.hypot(b.x - passer.x, b.z - passer.z);
        return da - db;
      })[0];
    }

    // Lead target cleanly into open forward space for Through Pass, angled away from nearest defender!
    const opponentsForLead = this.players.filter((pl) => pl.team !== passer.team && !pl.isGK);
    let aimX: number;
    let aimZ: number;
    if (isThrough) {
      let nearestDef: SimPlayer | null = null;
      let nearestDefD = Infinity;
      for (const opp of opponentsForLead) {
        const od = Math.hypot(opp.x - best.x, opp.z - best.z);
        if (od < nearestDefD) {
          nearestDefD = od;
          nearestDef = opp;
        }
      }
      const leadDist = 7.6 + clamp(Math.hypot(best.vx, best.vz) * 0.35, 0, 4.0);
      const evadeZ = nearestDef && nearestDefD < 7.5 ? -Math.sign(nearestDef.z - best.z || 1) * 2.4 : 0;
      aimX = clamp(best.x + best.vx * 0.52 + attackDir * leadDist, -this.spec.halfL + 2.5, this.spec.halfL - 2.5);
      aimZ = clamp(best.z + best.vz * 0.45 + evadeZ, -this.spec.halfW + 2.0, this.spec.halfW - 2.0);
    } else {
      aimX = clamp(best.x + best.vx * 0.36 + attackDir * 0.55, -this.spec.halfL + 1.5, this.spec.halfL - 1.5);
      aimZ = clamp(best.z + best.vz * 0.36, -this.spec.halfW + 1.5, this.spec.halfW - 1.5);
    }

    // Check interception risk along pass lane
    const opponents = this.players.filter((pl) => pl.team !== passer.team);
    let minLaneDist = 999;
    const lx = aimX - passer.x;
    const lz = aimZ - passer.z;
    const lLen2 = lx * lx + lz * lz || 1;
    for (const opp of opponents) {
      const t = clamp(((opp.x - passer.x) * lx + (opp.z - passer.z) * lz) / lLen2, 0.1, 0.95);
      const px = passer.x + lx * t;
      const pz = passer.z + lz * t;
      const d = Math.hypot(opp.x - px, opp.z - pz);
      if (d < minLaneDist) minLaneDist = d;
    }

    const risk = minLaneDist < 1.8 ? 'BLOCKED' : minLaneDist < 3.4 ? 'CONTESTED' : 'OPEN';
    return { target: best, risk, aimX, aimZ };
  }

  private executePass(
    passer: SimPlayer,
    power: number,
    mv: { x: number; z: number; mag: number },
    isThrough: boolean,
    isCross: boolean,
  ): void {
    const res = this.findPassTarget(passer, mv, isThrough);
    const dx = res.aimX - this.ball.x;
    const dz = res.aimZ - this.ball.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;

    const tuning = getActivePatchTuning();
    const coach = passer.team === 'home' ? getCoachById(this.settings.coachId) : getCoachById('coach_highpress');
    const isLongPass = isCross || dist > 25;
    const tacticStyle = passer.team === 'home' ? (this.settings.tacticStyle ?? 'BALANCED') : 'BALANCED';
    const isTikiTaka = tacticStyle === 'TIKI_TAKA';
    const isLegendAway = passer.team === 'away' && this.settings.difficulty === 'LEGEND';
    const gap = computeStatGapProfile(passer.profile);
    const fireBoost =
      (passer.team === 'home' ? this.arcade.homeFireTimer : this.arcade.awayFireTimer) > 0 ? 1.08 : 1.0;
    const hasOneTouch = passer.profile.skills.includes('ONE_TOUCH_PASS');
    const hasThroughSkill = passer.profile.skills.includes('THROUGH_PASSING');
    const hasPinpointCross = passer.profile.skills.includes('PINPOINT_CROSS');
    const skillPassBoost =
      (isCross && hasPinpointCross ? 1.07 : 1.0) *
      (isThrough && hasThroughSkill ? 1.08 : 1.0) *
      (!isCross && !isThrough && hasOneTouch ? 1.05 : 1.0);
    const pasFactor =
      gap.passSpeedMult *
      coach.passSpeedBonus *
      fireBoost *
      skillPassBoost *
      (isTikiTaka || isLegendAway ? 1.08 : 1.0);
    const baseSpeed = isCross
      ? (18.8 + power * 11.0) * tuning.longPassSpeedMultiplier
      : isThrough
      ? clamp((16.8 + dist * 0.34 + power * 9.8) * tuning.passSpeedMultiplier, 16.2, 30.0)
      : isLongPass
      ? clamp((14.8 + dist * 0.40 + power * 9.0) * tuning.longPassSpeedMultiplier, 16.2, 29.5)
      : clamp((14.2 + dist * 0.38 + power * 8.4) * tuning.passSpeedMultiplier, 14.4, 27.6);

    const spreadSkillMult =
      (isCross && hasPinpointCross ? 0.58 : 1.0) *
      (isThrough && hasThroughSkill ? 0.62 : 1.0) *
      (hasOneTouch ? 0.72 : 1.0);
    const spread =
      gap.passDispersion *
      spreadSkillMult *
      (isLegendAway ? 0.35 : isTikiTaka ? 0.62 : isThrough ? 0.80 : 1.0);
    const angle = Math.atan2(dirZ, dirX) + (Math.random() - 0.5) * spread;

    // Register arcade pass combo & grant receiver first-touch turbo boost!
    const { combo, triggeredFire } = registerArcadePass(this.arcade, passer.team);
    if (res.target && passer.team === 'home') {
      this.arcade.firstTouchBoostPlayerId = res.target.id;
      this.arcade.firstTouchBoostTimer = 1.4;
      if (combo >= 3) {
        this.arcade.comboFlashTimer = 1.6;
        this.audio.playComboPing(combo);
      }
      if (combo === 5) {
        this.commentator.say('TIKI_TAKA');
        this.activeSkillLabel =
          this.settings.language === 'ar' ? `تيكي تاكا ×${combo}!` : `TIKI-TAKA ×${combo}!`;
        this.activeSkillTimer = 1.25;
      }
      if (triggeredFire) {
        this.audio.playTeamFirePulse();
        this.commentator.say('TEAM_FIRE');
        this.activeSkillLabel =
          this.settings.language === 'ar' ? 'اشتعال الفريق!' : 'TEAM FIRE!';
        this.activeSkillTimer = 1.5;
      }
    }

    const isDrivenCross = isCross && passer.team === 'home' && this.isDrivenShotHeld();
    const faceX = Math.sin(passer.yaw);
    const faceZ = Math.cos(passer.yaw);
    const isBackheel =
      !isCross &&
      !isThrough &&
      !isLongPass &&
      passer.team === 'home' &&
      dirX * faceX + dirZ * faceZ < -0.25;

    this.ball.owner = null;
    this.ball.lastTouchTeam = passer.team;
    this.ball.lastTouchPlayer = passer;
    this.ball.vx = Math.cos(angle) * baseSpeed * pasFactor * (isDrivenCross ? 1.16 : isBackheel ? 1.05 : 1.0);
    this.ball.vz = Math.sin(angle) * baseSpeed * pasFactor * (isDrivenCross ? 1.16 : isBackheel ? 1.05 : 1.0);
    this.ball.vy = isDrivenCross
      ? 1.15 + power * 0.9
      : isCross
      ? 7.2 + power * 4.2
      : isThrough
      ? 0.85 + power * 1.35
      : isLongPass
      ? 3.8 + power * 3.0
      : 0.32 + power * 0.72;
    this.ball.spinY = isCross ? (passer.profile.preferredFoot === 'L' ? 4.8 : -4.8) : isBackheel ? 3.5 : 0;
    this.ball.topspin = isLongPass ? 1.8 : 0.6;
    this.ball.inFlightPass = true;
    this.ball.intendedReceiver = res.target;
    this.ball.passLockTimer = 2.6;
    if (isCross) {
      passer.crossAnimTimer = 0.42;
      this.spawnBurst(this.ball.x, 0.14, this.ball.z, 9, 0x86efac, 4.6, 1.8, 0.36, 0.85);
    }

    if (isDrivenCross) {
      this.activeSkillLabel = this.settings.language === 'ar' ? 'عرضية أرضية!' : 'LOW DRIVEN CROSS!';
      this.activeSkillTimer = 1.0;
      this.commentator.say('DRIVEN_CROSS', passer.profile.nameAr);
      this.spawnBurst(this.ball.x, 0.2, this.ball.z, 8, 0x38bdf8, 5.6, 2.0, 0.35, 0.85);
    } else if (isBackheel) {
      this.activeSkillLabel = this.settings.language === 'ar' ? 'تمريرة بالكعب!' : 'BACKHEEL!';
      this.activeSkillTimer = 0.95;
      this.commentator.say('BACKHEEL_PASS', passer.profile.nameAr);
      this.spawnBurst(this.ball.x, 0.16, this.ball.z, 6, 0xfbbf24, 4.4, 2.0, 0.32, 0.75);
      addTeamMomentum(this.arcade, passer.team, 5);
    }

    // Capture full Law 11 Offside Snapshot at the exact instant the ball is kicked
    this.lastOffsideSnapshot = captureOffsideSnapshot(
      passer.team,
      passer.id,
      this.ball.x,
      'OPEN_PLAY',
      this.players.map((pl) => ({ id: pl.id, team: pl.team, x: pl.x, z: pl.z, isGK: pl.isGK })),
    );
    if (this.settings.showOffsideLine && Math.abs(this.lastOffsideSnapshot.offsideLineX) < this.spec.halfL) {
      this.offsideLineMesh.position.x = this.lastOffsideSnapshot.offsideLineX;
      this.offsideLineMesh.visible = true;
      this.offsideLineTimer = 1.6;
    }

    passer.kickAnimTimer = 0.21;
    passer.touchCooldown = 0.22;
    passer.targetYaw = Math.atan2(dirX, dirZ);
    this.audio.playKick(0.32 + power * 0.3);
    this.commentator.say(isLongPass ? 'LONG_PASS' : 'PASS', passer.profile.nameAr);
    this.ballTrailColor = isCross || isThrough ? 0x22d3ee : 0xe2e8f0;
    this.spawnBurst(this.ball.x, 0.12, this.ball.z, isLongPass ? 6 : 3, 0x4ade80, 3.2, 2.0, 0.34, 0.72);

    if (isThrough && res.target) {
      // Reward crisp through balls with an immediate explosive forward burst on the runner!
      const rx = res.aimX - res.target.x;
      const rz = res.aimZ - res.target.z;
      const rLen = Math.hypot(rx, rz) || 1;
      res.target.vx = (rx / rLen) * Math.max(Math.hypot(res.target.vx, res.target.vz), 8.2);
      res.target.vz = (rz / rLen) * Math.max(Math.hypot(res.target.vx, res.target.vz), 8.2);
    }

    if (passer.team === 'home') {
      this.stats.homePasses++;
      if (this.matchContext === 'TRAINING') {
        this.trainingStats.passesCompleted++;
      }
      // One-Two Give-and-Go: passing while sprinting triggers the passer to sprint forward!
      if (!isCross && !isThrough && this.isSprintHeld() && !passer.isGK) {
        this.oneTwoRunnerId = passer.id;
        this.oneTwoTimer = 2.8;
        this.activeSkillLabel = this.settings.language === 'ar' ? 'انطلاقة 1-2!' : '1-2 RUN!';
        this.activeSkillTimer = 1.05;
      }
      // Auto-switch immediately to the pass receiver so they sprint to meet the ball!
      if (res.target) {
        this.activeHumanPlayer = res.target;
      }
    } else {
      this.stats.awayPasses++;
    }
  }

  /** Delicate looping Chip Shot over a rushing goalkeeper (KeyH). */
  private executeChipShot(
    shooter: SimPlayer,
    power: number,
    mv: { x: number; z: number; mag: number },
  ): void {
    const goalX = shooter.team === 'home' ? this.spec.halfL : -this.spec.halfL;
    const targetZ = mv.mag > 0.14 ? clamp(mv.z, -1, 1) * (this.spec.goalWidth * 0.36) : 0;
    const dx = goalX - this.ball.x;
    const dz = targetZ - this.ball.z;
    const dist = Math.hypot(dx, dz) || 1;
    const speed = clamp(12.8 + power * 6.8, 12.2, 19.6);
    const vy = clamp(8.2 + power * 2.5, 8.0, 10.8);

    this.ball.owner = null;
    this.ball.lastTouchTeam = shooter.team;
    this.ball.lastTouchPlayer = shooter;
    this.ball.lastShotBy = shooter;
    this.ball.inFlightPass = false;
    this.ball.intendedReceiver = null;
    this.ball.vx = (dx / dist) * speed;
    this.ball.vz = (dz / dist) * speed;
    this.ball.vy = vy;
    this.ball.spinY = 0;
    this.ball.topspin = -3.8; // gentle backspin check-up!

    shooter.kickAnimTimer = 0.22;
    shooter.touchCooldown = 0.28;
    shooter.targetYaw = Math.atan2(dx, dz);
    this.lastShotKmh = Math.round(speed * 3.6);
    this.ballTrailColor = 0xa7f3d0;
    this.spawnBurst(this.ball.x, Math.max(0.2, this.ball.y), this.ball.z, 7, 0x6ee7b7, 4.0, 2.8, 0.38, 0.8);
    this.activeSkillLabel = this.settings.language === 'ar' ? 'تسديدة لوب (شيب)!' : 'CHIP SHOT!';
    this.activeSkillTimer = 1.05;
    this.audio.playKick(0.38);
    this.commentator.say('SHOT', shooter.profile.nameAr);
    if (shooter.team === 'home') this.stats.homeShots++;
    else this.stats.awayShots++;
  }

  /** Power-charged realistic shooting scaled dynamically by hold duration, SHO, CUR, balance & aim */
  private executeShot(
    shooter: SimPlayer,
    power: number,
    mv: { x: number; z: number; mag: number },
    isFinesse = false,
    isDriven = false,
    forcedAcrobatic: 'NONE' | 'BICYCLE' | 'VOLLEY' | 'DIVING_HEADER' = 'NONE',
    isBlitzCurler = false,
  ): void {
    const goalX = shooter.team === 'home' ? this.spec.halfL : -this.spec.halfL;
    const dxToGoal = goalX - this.ball.x;
    const baseAngle = Math.atan2(-this.ball.z, dxToGoal);

    // Subtle analog vertical aiming toward left/right corner of the goal
    const aimOffsetZ = mv.mag > 0.12 ? clamp(mv.z, -1, 1) * (this.spec.goalWidth * 0.44) : (Math.random() - 0.5) * 2.2;
    const targetZ = aimOffsetZ;
    const tx = goalX - this.ball.x;
    const tz = targetZ - this.ball.z;
    const tDist = Math.hypot(tx, tz) || 1;
    let dirX = tx / tDist;
    let dirZ = tz / tDist;

    // Slight manual blend if player steers heavily away from goal
    if (mv.mag > 0.2 && mv.x * (shooter.team === 'home' ? 1 : -1) > 0.15) {
      dirX = THREE.MathUtils.lerp(dirX, mv.x, 0.22);
      dirZ = THREE.MathUtils.lerp(dirZ, mv.z, 0.28);
      const l = Math.hypot(dirX, dirZ) || 1;
      dirX /= l;
      dirZ /= l;
    }

    const tuning = getActivePatchTuning();
    const distGoal = Math.hypot(goalX - this.ball.x, this.ball.z);
    const isLongShot = distGoal > 22;
    const shoStat = shooter.profile.attrs.sho / 99;
    const curStat = shooter.profile.attrs.cur / 99;
    const overcharge = Math.max(0, power - 0.84) / 0.16; // 0..1 risk only when heavily maxed out

    // Power Shot, Stunning Shot (PES 2027 electric blue-purple!) & FIFA Green-Timed Finishing evaluation!
    const gap = computeStatGapProfile(shooter.profile);
    const timing = evaluateShotTiming(power);
    const swipeElev = shooter.team === 'home' ? (this.virtualInput.shotElevation ?? 0) : 0;
    const swipeCurve = shooter.team === 'home' ? (this.virtualInput.shotCurve ?? 0) : 0;
    const isStunning =
      shooter.team === 'home' && (this.isStunningHeld() || power >= 0.88);
    const isGreenTimed = timing === 'GREEN_PERFECT' && shooter.team === 'home';
    const isPowerShot = power > 0.74;
    const stunningBonus = isStunning ? 1.18 : 1.0;
    const powerShotBonus = isPowerShot ? 1.13 : 1.0;
    const drivenBonus = isDriven ? 1.08 : 1.0;
    const greenBonus = isGreenTimed ? 1.10 : 1.0;
    const fireShotBoost =
      (shooter.team === 'home' ? this.arcade.homeFireTimer : this.arcade.awayFireTimer) > 0 ? 1.07 : 1.0;

    // Authentic PES-Style Body-Angle, Weak-Foot & Player Skill Shooting Physics!
    const hasFirstTimeShot = shooter.profile.skills.includes('FIRST_TIME_SHOT');
    const hasOutsideCurler = shooter.profile.skills.includes('OUTSIDE_CURLER');
    const isFirstTimeStrike = this.ball.inFlightPass;
    const firstTimeMult = isFirstTimeStrike ? (hasFirstTimeShot ? 1.08 : 0.94) : 1.0;
    const shootFaceX = Math.sin(shooter.yaw);
    const shootFaceZ = Math.cos(shooter.yaw);
    const bodyAlign = clamp(dirX * shootFaceX + dirZ * shootFaceZ, -1, 1); // 1 = squared up cleanly, -1 = spinning away
    const bodyFactor = bodyAlign >= 0.45 ? 1.07 : bodyAlign >= 0 ? 0.96 : 0.81;
    const isWeakFoot =
      (shooter.profile.preferredFoot === 'R' && shooter.z < -4 && dirZ > 0.35) ||
      (shooter.profile.preferredFoot === 'L' && shooter.z > 4 && dirZ < -0.35);
    const weakFootMult = isWeakFoot ? (hasOutsideCurler ? 0.98 : 0.90) : 1.04;

    // Power-scaled speed boosted by patch tuning, PES lace punch, body posture, preferred foot & skills!
    const longBonus = isLongShot ? tuning.longRangeShotBonus : 1;
    const hotShotBoost = shooter.id === this.hotFormPlayerId && this.hotFormTimer > 0 ? 1.07 : 1.0;
    const pers = getPlayerPersonality(shooter.profile);
    const hasSuperOrb = this.arcadeSuperShotTeam === shooter.team;
    const orbShotMult = hasSuperOrb ? 1.24 : 1.0;
    if (hasSuperOrb) {
      this.arcadeSuperShotTeam = null;
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.06);
      this.fovPunch = Math.max(this.fovPunch, 5.2);
      this.slowMoTimer = Math.max(this.slowMoTimer, 0.16);
      this.spawnShockwave(this.ball.x, Math.max(0.22, this.ball.y), this.ball.z, 0xef4444, 6.2, 0.55);
      this.spawnBurst(this.ball.x, Math.max(0.3, this.ball.y), this.ball.z, 22, 0xf97316, 9.2, 4.8, 0.72, 1.25);
      this.activeSkillLabel =
        this.settings.language === 'ar' ? '💥 صاروخ أركيد!!' : '💥 SUPER SHOT ROCKET!!';
      this.activeSkillTimer = 1.6;
    }
    const speed =
      (20.0 + power * 20.2) *
      gap.shotPowerMult *
      pers.shotPowerBonus *
      tuning.shotPowerMultiplier *
      longBonus *
      powerShotBonus *
      stunningBonus *
      drivenBonus *
      greenBonus *
      hotShotBoost *
      fireShotBoost *
      bodyFactor *
      weakFootMult *
      firstTimeMult *
      orbShotMult;

    // Elevation responds to PES swipe UP (rising shot), DOWN (low driven), or Blitz Curler soaring whip!
    const clampedP = clamp(power, 0, 1);
    const elevOffset = swipeElev * 2.4;
    const loft = isBlitzCurler
      ? clamp(7.4 + clampedP * 2.4, 6.2, 10.6)
      : isDriven
      ? 0.50 + clampedP * 1.35
      : isFinesse
      ? clamp(1.85 + Math.pow(clampedP, 1.18) * 6.5 + elevOffset * 0.75, 0.65, 9.8)
      : clamp(
          0.85 + Math.pow(clampedP, 1.38) * 9.8 + (isLongShot ? 0.55 * (1 - clampedP) : 0) + elevOffset,
          0.55,
          11.2,
        );

    if (isBlitzCurler && shooter.team === 'home') {
      this.activeSkillLabel =
        this.settings.language === 'ar' ? '🌀 بلتز كير!! (BLITZ CURLER)' : '🌀 BLITZ CURLER!!';
      this.activeSkillTimer = 1.65;
      this.spawnShockwave(this.ball.x, Math.max(0.22, this.ball.y), this.ball.z, 0x10b981, 5.8, 0.56);
      this.spawnShockwave(this.ball.x, Math.max(0.22, this.ball.y), this.ball.z, 0xfbbf24, 4.4, 0.46);
      this.fovPunch = Math.max(this.fovPunch, 4.2);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.048);
      this.slowMoTimer = Math.max(this.slowMoTimer, 0.14);
      shooter.blitzAnimTimer = 0.44;
      addTeamMomentum(this.arcade, shooter.team, 16);
    } else if (isStunning && shooter.team === 'home') {
      this.activeSkillLabel =
        this.settings.language === 'ar' ? '⚡ تسديدة مذهلة (Stunning)!' : '⚡ STUNNING SHOT!';
      this.activeSkillTimer = 1.25;
      this.spawnShockwave(this.ball.x, Math.max(0.18, this.ball.y), this.ball.z, 0x38bdf8, 5.4, 0.52);
      this.spawnShockwave(this.ball.x, Math.max(0.18, this.ball.y), this.ball.z, 0xa855f7, 4.0, 0.44);
      this.fovPunch = Math.max(this.fovPunch, 3.8);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.042);
      addTeamMomentum(this.arcade, shooter.team, 12);
    } else if (isDriven && shooter.team === 'home') {
      this.activeSkillLabel = this.settings.language === 'ar' ? 'تسديدة أرضية صاروخية!' : 'LOW DRIVEN!';
      this.activeSkillTimer = 1.0;
    }

    // Dispersion scales tightly with green timing & shooting rating gap
    const dispersion = isBlitzCurler
      ? 0.009
      : isGreenTimed || isStunning
      ? 0.012
      : (1 - shoStat) * (isFinesse ? 0.046 : 0.066) + overcharge * 0.045;
    const finalAngle = Math.atan2(dirZ, dirX) + (Math.random() - 0.5) * dispersion;

    // Outside-boot Trivela whip when curving from an opposite-foot lane!
    const isTrivela =
      isFinesse &&
      !isBlitzCurler &&
      shooter.team === 'home' &&
      ((shooter.profile.preferredFoot === 'R' && shooter.z < -2.2) ||
        (shooter.profile.preferredFoot === 'L' && shooter.z > 2.2));
    // Magnus curl spin (sideways) responds to Blitz Curler, swipe LEFT/RIGHT curve AND stat-gap curve scaling!
    const footCurve = shooter.profile.preferredFoot === 'L' ? 1 : -1;
    const finesseDir = Math.abs(swipeCurve) > 0.25 ? -Math.sign(swipeCurve) : shooter.z >= 0 ? -1 : 1;
    this.ball.spinY = isBlitzCurler
      ? finesseDir * (17.5 + curStat * 6.8) * gap.shotCurveMult
      : isTrivela
      ? -finesseDir * (12.8 + curStat * 5.2) * gap.shotCurveMult
      : isFinesse
      ? finesseDir * (11.2 + curStat * 4.6) * gap.shotCurveMult
      : Math.abs(swipeCurve) > 0.2
      ? -swipeCurve * (10.5 + curStat * 4.2) * gap.shotCurveMult
      : footCurve * (3.0 + power * 6.4) * gap.shotCurveMult;
    this.ball.topspin = isBlitzCurler
      ? Math.max(12.5, 13.8 * Math.max(0.85, shoStat))
      : isStunning || isPowerShot || isGreenTimed
      ? 9.2 * shoStat
      : swipeElev < -0.25
      ? 7.2 * shoStat
      : isFinesse
      ? 4.6 * shoStat
      : isLongShot || (power > 0.68 && shooter.profile.skills.includes('DIPPING_SHOT'))
      ? 5.8 * shoStat
      : power < 0.35
      ? -2.0
      : 2.6 + power * 2.0;

    if (isGreenTimed) {
      this.audio.playGreenTimedChime();
      this.commentator.say('GREEN_TIMED', shooter.profile.nameAr);
      this.spawnBurst(this.ball.x, Math.max(0.24, this.ball.y), this.ball.z, 12, 0x4ade80, 7.6, 3.6, 0.48, 1.05);
      this.spawnShockwave(this.ball.x, Math.max(0.18, this.ball.y), this.ball.z, 0x4ade80, 3.8, 0.4);
      addTeamMomentum(this.arcade, shooter.team, 10);
    }

    const detectedAcrobatic: 'NONE' | 'BICYCLE' | 'VOLLEY' | 'DIVING_HEADER' =
      forcedAcrobatic !== 'NONE'
        ? forcedAcrobatic
        : this.ball.y > 1.72 && Math.abs(this.ball.x) > this.spec.halfL - this.spec.penAreaLength - 3
        ? 'DIVING_HEADER'
        : this.ball.y > 0.92 && Math.abs(this.ball.x) > this.spec.halfL - this.spec.penAreaLength - 8
        ? 'BICYCLE'
        : this.ball.y > 0.46 && Math.abs(this.ball.x) > this.spec.halfL - this.spec.penAreaLength - 10
        ? 'VOLLEY'
        : 'NONE';

    this.ball.owner = null;
    this.ball.lastTouchTeam = shooter.team;
    this.ball.lastTouchPlayer = shooter;
    this.ball.lastShotBy = shooter;
    this.ball.inFlightPass = false;
    this.ball.intendedReceiver = null;
    const acroBoost = detectedAcrobatic === 'BICYCLE' ? 1.12 : detectedAcrobatic === 'VOLLEY' ? 1.07 : detectedAcrobatic === 'DIVING_HEADER' ? 1.04 : 1.0;
    this.ball.vx = Math.cos(finalAngle) * speed * acroBoost;
    this.ball.vz = Math.sin(finalAngle) * speed * acroBoost;
    this.ball.vy = loft;

    const isAcrobatic = detectedAcrobatic !== 'NONE';
    if (isAcrobatic) {
      shooter.acrobaticKind = detectedAcrobatic;
      shooter.bicycleTimer = detectedAcrobatic === 'BICYCLE' ? 0.62 : 0.50;
      if (detectedAcrobatic === 'BICYCLE') {
        this.ball.vy = clamp(this.ball.vy * 0.55 + 2.4, 2.2, 5.2);
        this.ball.topspin = Math.max(this.ball.topspin, 7.6);
        this.slowMoTimer = 0.28;
        this.audio.playBicycleBoom();
        this.commentator.say('BICYCLE_KICK', shooter.profile.nameAr);
        addTeamMomentum(this.arcade, shooter.team, 18);
      } else if (detectedAcrobatic === 'DIVING_HEADER') {
        this.ball.vy = clamp(0.8 - (this.ball.y - 1.8) * 1.1, -0.6, 2.4);
        this.slowMoTimer = 0.20;
        this.commentator.say('DIVING_HEADER', shooter.profile.nameAr);
        addTeamMomentum(this.arcade, shooter.team, 14);
      } else {
        this.ball.vy = clamp(this.ball.vy * 0.55 + 1.2, 1.4, 4.0);
        this.ball.topspin = Math.max(this.ball.topspin, 6.2);
        this.slowMoTimer = 0.16;
        this.commentator.say('VOLLEY_ROCKET', shooter.profile.nameAr);
        addTeamMomentum(this.arcade, shooter.team, 12);
      }
      this.spawnShockwave(this.ball.x, Math.max(0.28, this.ball.y), this.ball.z, detectedAcrobatic === 'BICYCLE' ? 0xfbbf24 : 0x22d3ee, 5.2, 0.52, true);
      this.spawnShockwave(shooter.x, 0.1, shooter.z, 0xfde047, 4.6, 0.48, false);
    } else if (isBlitzCurler) {
      this.commentator.say('BLITZ_CURLER', shooter.profile.nameAr);
    } else if (isTrivela) {
      this.commentator.say('TRIVELA', shooter.profile.nameAr);
    } else if (isPowerShot) {
      this.activeSkillLabel = this.settings.language === 'ar' ? 'باور شوت!' : 'POWER SHOT!';
      this.activeSkillTimer = 0.95;
      this.commentator.say('POWER_SHOT', shooter.profile.nameAr);
      this.spawnShockwave(this.ball.x, 0.16, this.ball.z, 0xf59e0b, 3.8, 0.42);
    } else if (isLongShot) {
      this.commentator.say('LONG_SHOT', shooter.profile.nameAr);
    } else {
      this.commentator.say('SHOT', shooter.profile.nameAr);
    }

    shooter.kickAnimTimer = 0.25;
    shooter.touchCooldown = 0.26;
    shooter.targetYaw = Math.atan2(Math.cos(finalAngle), Math.sin(finalAngle));
    this.goalShake = Math.max(this.goalShake, isAcrobatic ? 0.72 : isBlitzCurler ? 0.62 : isPowerShot ? 0.56 : power * 0.32);

    const kmh = Math.round(Math.hypot(this.ball.vx, this.ball.vy * 0.5, this.ball.vz) * 3.6);
    this.lastShotKmh = kmh;
    this.ballTrailColor =
      isBlitzCurler
        ? 0x10b981
        : detectedAcrobatic === 'BICYCLE'
        ? 0xfbbf24
        : isTrivela
        ? 0xe879f9
        : isPowerShot
        ? 0xf59e0b
        : isFinesse
        ? 0x22d3ee
        : 0xfde047;
    this.spawnBurst(
      this.ball.x,
      Math.max(0.18, this.ball.y),
      this.ball.z,
      isBlitzCurler ? 18 : detectedAcrobatic === 'BICYCLE' ? 20 : isPowerShot || isAcrobatic ? 12 : 6,
      isBlitzCurler ? 0x10b981 : detectedAcrobatic === 'BICYCLE' ? 0xfde047 : isPowerShot ? 0xfbbf24 : 0x4ade80,
      isBlitzCurler ? 8.4 : isAcrobatic ? 9.0 : isPowerShot ? 7.5 : 4.6,
      isAcrobatic ? 4.4 : 3.0,
      isBlitzCurler ? 0.62 : isAcrobatic ? 0.62 : 0.42,
      isBlitzCurler ? 1.15 : isAcrobatic ? 1.2 : isPowerShot ? 1.05 : 0.78,
    );
    if (detectedAcrobatic === 'BICYCLE') {
      this.hitstopTimer = 0.055;
      this.fovPunch = 4.6;
      this.activeSkillLabel =
        this.settings.language === 'ar'
          ? `مقصية خلفية!! ${kmh} كم/س`
          : `BICYCLE KICK!! ${kmh} km/h`;
      this.activeSkillTimer = 1.45;
    } else if (detectedAcrobatic === 'DIVING_HEADER') {
      this.hitstopTimer = 0.044;
      this.fovPunch = 3.8;
      this.activeSkillLabel =
        this.settings.language === 'ar'
          ? `رأسية طائرة! ${kmh} كم/س`
          : `DIVING HEADER! ${kmh} km/h`;
      this.activeSkillTimer = 1.3;
    } else if (detectedAcrobatic === 'VOLLEY') {
      this.hitstopTimer = 0.038;
      this.fovPunch = 3.2;
      this.activeSkillLabel =
        this.settings.language === 'ar'
          ? `على الطائر! ${kmh} كم/س`
          : `VOLLEY ROCKET! ${kmh} km/h`;
      this.activeSkillTimer = 1.2;
    } else if (isTrivela) {
      this.hitstopTimer = 0.034;
      this.fovPunch = 2.8;
      this.activeSkillLabel =
        this.settings.language === 'ar'
          ? `تريفيلا! ${kmh} كم/س`
          : `TRIVELA! ${kmh} km/h`;
      this.activeSkillTimer = 1.1;
    } else if (isFinesse) {
      this.hitstopTimer = 0.032;
      this.fovPunch = 2.6;
      this.activeSkillLabel =
        this.settings.language === 'ar'
          ? `تسديدة منحنية! ${kmh} كم/س`
          : `FINESSE CURL! ${kmh} km/h`;
      this.activeSkillTimer = 1.05;
    } else if (isPowerShot) {
      this.hitstopTimer = 0.036;
      this.fovPunch = 3.2;
      this.activeSkillLabel =
        this.settings.language === 'ar'
          ? `باور شوت! ${kmh} كم/س`
          : `POWER SHOT! ${kmh} km/h`;
      this.activeSkillTimer = 1.05;
    } else if (kmh >= 96) {
      this.activeSkillLabel = `${kmh} km/h`;
      this.activeSkillTimer = 0.85;
    }
    this.audio.playKick(isPowerShot ? 1.0 : clamp(0.45 + power * 0.55, 0.45, 0.95));
    this.audio.setCrowdExcitement(isPowerShot || isFinesse ? 0.96 : 0.85);

    if (shooter.team === 'home') {
      this.stats.homeShots++;
      if (Math.abs(targetZ) <= this.spec.goalWidth * 0.55) this.stats.homeOnTarget++;
      if (this.matchContext === 'TRAINING') {
        this.trainingStats.attempts++;
        this.trainingShotActive = true;
      }
    } else {
      this.stats.awayShots++;
      if (Math.abs(targetZ) <= this.spec.goalWidth * 0.55) this.stats.awayOnTarget++;
    }

    // Keep unused variable warning clear
    void baseAngle;
  }

  /** Complete Throw-in System (رمية التماس) for both Human and AI teams */
  private triggerThrowIn(awardedTeam: TeamSide, x: number, zSide: 1 | -1): void {
    const spotX = clamp(x, -this.spec.halfL + 2.2, this.spec.halfL - 2.2);
    const spotZ = zSide * (this.spec.halfW + 0.42);

    this.phase = 'THROW_IN';
    this.setPieceTeam = awardedTeam;
    this.setPieceSpot = { x: spotX, z: spotZ };
    this.ball.owner = null;
    this.ball.inFlightPass = false;
    this.ball.intendedReceiver = null;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.chargeType = 'NONE';
    this.chargePower = 0;

    if (awardedTeam === 'home') this.stats.homeThrowIns++;
    else this.stats.awayThrowIns++;

    // Choose nearest outfield player of awardedTeam as thrower
    const candidates = this.players.filter((p) => p.team === awardedTeam && !p.isGK);
    candidates.sort((a, b) => Math.hypot(a.x - spotX, a.z - spotZ) - Math.hypot(b.x - spotX, b.z - spotZ));
    const thrower = candidates[0] ?? this.players[0];
    this.setPieceThrower = thrower;

    thrower.x = spotX;
    thrower.z = spotZ;
    thrower.vx = 0;
    thrower.vz = 0;
    // Face inward toward the center of the pitch
    thrower.yaw = zSide > 0 ? Math.PI : 0;
    thrower.targetYaw = thrower.yaw;

    if (awardedTeam === 'home') {
      this.activeHumanPlayer = thrower;
      this.lastEventText = this.settings.language === 'ar' ? 'رمية تماس لفريقك' : 'Throw-in — Your Ball';
    } else {
      this.aiSetPieceDelay = 1.05;
      this.lastEventText = this.settings.language === 'ar' ? 'رمية تماس للخصم' : 'Throw-in — Opponent';
    }

    // Place ball cleanly overhead in thrower's hands
    this.ball.x = thrower.x;
    this.ball.y = 2.08;
    this.ball.z = thrower.z;

    // Move teammates closer to offer realistic short throw-in options, push defenders back
    const teammates = candidates.slice(1, 3);
    teammates.forEach((mate, idx) => {
      const tx = clamp(spotX + (idx === 0 ? (awardedTeam === 'home' ? 6 : -6) : (awardedTeam === 'home' ? -5 : 5)), -this.spec.halfL + 4, this.spec.halfL - 4);
      const tz = zSide * (this.spec.halfW - 6.5 - idx * 3.5);
      mate.x = tx;
      mate.z = tz;
      mate.vx = 0;
      mate.vz = 0;
      mate.targetYaw = Math.atan2(spotX - mate.x, spotZ - mate.z);
    });

    this.players
      .filter((p) => p.team !== awardedTeam && !p.isGK)
      .forEach((opp) => {
        const d = Math.hypot(opp.x - spotX, opp.z - spotZ);
        if (d < 5.0) {
          const pushZ = -zSide;
          opp.z = spotZ + pushZ * 5.2;
        }
      });

    this.commentator.say('THROW_IN');
    this.audio.playWhistle('short');
    this.emitSnapshot();
  }

  private stepThrowIn(dt: number, diff: DifficultyParams): void {
    const thrower = this.setPieceThrower;
    if (!thrower) {
      this.phase = 'PLAYING';
      return;
    }

    const zSide: 1 | -1 = this.setPieceSpot.z >= 0 ? 1 : -1;
    // Keep thrower posed at touchline holding ball overhead
    thrower.x = this.setPieceSpot.x;
    thrower.z = this.setPieceSpot.z;
    this.ball.x = thrower.x + Math.sin(thrower.yaw) * 0.25;
    this.ball.y = 2.08;
    this.ball.z = thrower.z + Math.cos(thrower.yaw) * 0.25;

    if (this.setPieceTeam === 'home') {
      const mv = this.readMoveVector();
      if (mv.mag > 0.15) {
        // Clamp throw direction so player can only throw inward into the pitch!
        const inwardZ = zSide > 0 ? Math.min(-0.18, mv.z) : Math.max(0.18, mv.z);
        thrower.targetYaw = Math.atan2(mv.x, inwardZ);
        thrower.yaw = lerpAngle(thrower.yaw, thrower.targetYaw, dt * 10);
      }

      const throwBtn = this.isPassHeld() || this.isThroughHeld() || this.isShootHeld() || this.isCrossHeld();
      if (throwBtn) {
        this.chargeType = 'THROW';
        this.chargePower = clamp(this.chargePower + dt * 1.15, 0.2, 1.0);
        thrower.rig.powerSprite.visible = true;
        drawPowerBar(thrower.rig.powerCanvasCtx, thrower.rig.powerTexture, this.chargePower, 'THROW');
      } else if (this.chargeType === 'THROW') {
        thrower.rig.powerSprite.visible = false;
        this.executeThrowInRelease(thrower, this.chargePower);
      }
      this.updateThrowInAimGuide(thrower, Math.max(0.35, this.chargePower));
    } else {
      this.aiSetPieceDelay -= dt;
      if (this.aiSetPieceDelay <= 0) {
        const mates = this.players.filter((p) => p.team === 'away' && p !== thrower && !p.isGK);
        mates.sort((a, b) => Math.hypot(a.x - thrower.x, a.z - thrower.z) - Math.hypot(b.x - thrower.x, b.z - thrower.z));
        const pick = mates[0];
        if (pick) {
          thrower.yaw = Math.atan2(pick.x - thrower.x, pick.z - thrower.z);
        }
        this.executeThrowInRelease(thrower, 0.45 + diff.passAccuracy * 0.25);
      }
      this.aimLine.visible = false;
      this.aimRing.visible = false;
    }
  }

  private executeThrowInRelease(thrower: SimPlayer, power: number): void {
    const hasLongThrow = thrower.profile.skills.includes('LONG_THROW');
    const dirX = Math.sin(thrower.yaw);
    const dirZ = Math.cos(thrower.yaw);
    const speed = (10.5 + power * 10.5) * (hasLongThrow ? 1.28 : 1.0);

    this.ball.x = thrower.x + dirX * 0.65;
    this.ball.y = 1.95;
    this.ball.z = thrower.z + dirZ * 0.65;
    this.ball.vx = dirX * speed;
    this.ball.vz = dirZ * speed;
    this.ball.vy = 3.2 + power * 3.8;
    this.ball.owner = null;
    this.ball.lastTouchTeam = thrower.team;
    this.ball.lastTouchPlayer = thrower;

    // Pick closest teammate along throw trajectory so they sprint to meet the ball!
    const mates = this.players.filter((p) => p.team === thrower.team && p !== thrower);
    let bestMate: SimPlayer | null = null;
    let bestScore = -Infinity;
    for (const m of mates) {
      const dx = m.x - thrower.x;
      const dz = m.z - thrower.z;
      const d = Math.hypot(dx, dz) || 1;
      const dot = (dx / d) * dirX + (dz / d) * dirZ;
      const sc = dot * 25 - d * 0.4;
      if (sc > bestScore) {
        bestScore = sc;
        bestMate = m;
      }
    }
    this.ball.inFlightPass = true;
    this.ball.intendedReceiver = bestMate;
    this.ball.passLockTimer = 2.0;
    // Law 11 exemption: NO offside on throw-ins
    this.lastOffsideSnapshot = captureOffsideSnapshot(thrower.team, thrower.id, this.ball.x, 'THROW_IN', []);

    if (thrower.team === 'home' && bestMate) {
      this.activeHumanPlayer = bestMate;
    }

    thrower.kickAnimTimer = 0.25;
    thrower.touchCooldown = 0.55;
    this.chargeType = 'NONE';
    this.chargePower = 0;
    this.setPieceTeam = null;
    this.setPieceThrower = null;
    this.aimLine.visible = false;
    this.aimRing.visible = false;
    this.phase = 'PLAYING';
    this.audio.playKick(0.28 + power * 0.2);
    this.emitSnapshot();
  }

  private triggerEndlineRestart(type: 'GOAL_KICK' | 'CORNER', awardedTeam: TeamSide, sideX: 1 | -1, zSide: 1 | -1): void {
    this.phase = type;
    this.setPieceTeam = awardedTeam;
    this.phaseTimer = 0.62;
    this.ball.owner = null;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.inFlightPass = false;
    this.ball.intendedReceiver = null;

    if (type === 'GOAL_KICK') {
      this.setPieceSpot = {
        x: sideX * (this.spec.halfL - this.spec.goalAreaLength + 0.4),
        z: zSide * 2.2,
      };
      this.goalKickAimZ = 0;
      this.goalKickPower = 0.55;
      this.chargeType = 'NONE';
      this.chargePower = 0;
      if (awardedTeam === 'home') {
        const homeGK = this.players.find((pl) => pl.team === 'home' && pl.isGK);
        if (homeGK) {
          homeGK.x = this.setPieceSpot.x - 1.15;
          homeGK.z = this.setPieceSpot.z;
          homeGK.vx = 0;
          homeGK.vz = 0;
          homeGK.yaw = Math.PI / 2;
          this.setPieceThrower = homeGK;
          this.activeHumanPlayer = homeGK;
        }
        // Push opposing attackers outside penalty box cleanly
        for (const opp of this.players) {
          if (opp.team === 'away' && opp.x < -this.spec.halfL + this.spec.penAreaLength + 1.5) {
            opp.x = -this.spec.halfL + this.spec.penAreaLength + 2.2;
          }
        }
        this.phaseTimer = 0;
      } else {
        this.phaseTimer = 0.85;
      }
      this.lastEventText =
        this.settings.language === 'ar'
          ? awardedTeam === 'home'
            ? 'ركلة مرمى لك · وجّه واضغط باص أو تسديد'
            : 'ركلة مرمى للخصم'
          : awardedTeam === 'home'
          ? 'Goal Kick — Aim & Pass/Shoot!'
          : 'Goal Kick';
    } else {
      this.setPieceSpot = {
        x: sideX * (this.spec.halfL - 0.55),
        z: zSide * (this.spec.halfW - 0.55),
      };
      this.cornerActiveFlight = false;
      // Realistic corner setup: best crosser at the flag, tall aerial threats attacking near/central/far posts + edge of box
      const attackers = this.players
        .filter((pl) => pl.team === awardedTeam && !pl.isGK && !pl.sentOff)
        .sort((a, b) => (b.profile.attrs.pas + b.profile.attrs.cur * 0.5) - (a.profile.attrs.pas + a.profile.attrs.cur * 0.5));
      const taker = attackers[0];
      if (taker) {
        taker.x = this.setPieceSpot.x - sideX * 0.65;
        taker.z = this.setPieceSpot.z - zSide * 0.55;
        taker.vx = 0;
        taker.vz = 0;
        taker.yaw = Math.atan2(-taker.x * 0.35, -taker.z);
        this.setPieceThrower = taker;
        if (awardedTeam === 'home') this.activeHumanPlayer = taker;
      }

      const is11 = this.spec.mode === '11v11';
      const boxCount = is11 ? 5 : 3;
      const boxTargets = this.players
        .filter((pl) => pl.team === awardedTeam && !pl.isGK && !pl.sentOff && pl !== taker)
        .sort((a, b) => (b.profile.heightCm + b.profile.attrs.phy * 0.6) - (a.profile.heightCm + a.profile.attrs.phy * 0.6))
        .slice(0, boxCount);
      const defenders = this.players
        .filter((pl) => pl.team !== awardedTeam && !pl.isGK && !pl.sentOff)
        .sort((a, b) => (b.profile.attrs.def + b.profile.heightCm * 0.35) - (a.profile.attrs.def + a.profile.heightCm * 0.35));

      const spotOffsets = is11
        ? [
            { dx: 7.4, z: zSide * 3.1 },   // Near post runner
            { dx: 9.2, z: zSide * 0.3 },   // Central 6-yard aerial target
            { dx: 11.4, z: -zSide * 2.8 }, // Far post header threat
            { dx: 13.8, z: zSide * 1.4 },  // Penalty spot striker
            { dx: 17.5, z: -zSide * 1.2 }, // Edge-of-box rebound shooter
          ]
        : [
            { dx: 7.2, z: zSide * 2.3 },   // Near post
            { dx: 9.4, z: -zSide * 0.2 },  // Central box
            { dx: 11.8, z: -zSide * 2.5 }, // Far post / edge
          ];

      boxTargets.forEach((att, idx) => {
        const off = spotOffsets[idx % spotOffsets.length];
        att.x = sideX * (this.spec.halfL - off.dx);
        att.z = off.z;
        att.vx = 0;
        att.vz = 0;
        att.yaw = Math.atan2(sideX * 10, -att.z);
        const def = defenders[idx];
        if (def) {
          // Goal-side marking right between attacker and goal
          def.x = att.x + sideX * 1.15;
          def.z = att.z * 0.88;
          def.vx = 0;
          def.vz = 0;
          def.yaw = Math.atan2(taker ? taker.x - def.x : 0, taker ? taker.z - def.z : 0);
        }
      });

      // Position opposing goalkeeper cleanly slightly off the line watching the flight path
      const oppGK = this.players.find((pl) => pl.team !== awardedTeam && pl.isGK);
      if (oppGK) {
        oppGK.x = sideX * (this.spec.halfL - 2.1);
        oppGK.z = zSide * 0.7;
        oppGK.vx = 0;
        oppGK.vz = 0;
        oppGK.yaw = Math.atan2(-sideX, zSide * 0.6);
      }

      // Initialize default target right on the prime 6-yard central-near-post heading zone
      this.cornerAimX = sideX * (this.spec.halfL - 9.0);
      this.cornerAimZ = zSide * 0.6;
      this.chargeType = 'NONE';
      this.chargePower = 0;
      this.phaseTimer = awardedTeam === 'home' ? 0 : 0.92;
      this.lastEventText =
        this.settings.language === 'ar'
          ? awardedTeam === 'home'
            ? 'ركنية لك! وجّه الهدف واضغط للتمرير أو التسديد'
            : 'ركنية خطيرة للخصم!'
          : awardedTeam === 'home'
          ? 'Corner! Aim & hold Pass/Shoot to deliver'
          : 'Corner Kick';
    }

    this.ball.x = this.setPieceSpot.x;
    this.ball.y = BALL_RADIUS;
    this.ball.z = this.setPieceSpot.z;
    if (type === 'CORNER') {
      if (awardedTeam === 'home') this.stats.homeCorners++;
      else this.stats.awayCorners++;
      this.stoppageAccumSec += 12;
      this.recordHighlight('CORNER', awardedTeam, this.setPieceThrower, 'Corner Kick awarded', 'ركلة ركنية');
      this.commentator.say('CORNER');
    }
    this.audio.playWhistle('short');
    this.emitSnapshot();
  }

  private triggerOffsideCall(offendingTeam: TeamSide, spotX: number, spotZ: number): void {
    const awarded: TeamSide = offendingTeam === 'home' ? 'away' : 'home';
    this.phase = 'OFFSIDE';
    this.setPieceTeam = awarded;
    this.phaseTimer = 1.45;
    this.setPieceSpot = {
      x: clamp(spotX, -this.spec.halfL + 4, this.spec.halfL - 4),
      z: clamp(spotZ, -this.spec.halfW + 4, this.spec.halfW - 4),
    };
    this.ball.owner = null;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.x = this.setPieceSpot.x;
    this.ball.y = BALL_RADIUS;
    this.ball.z = this.setPieceSpot.z;
    this.ball.inFlightPass = false;
    this.ball.intendedReceiver = null;

    if (offendingTeam === 'home') this.stats.homeOffsides++;
    else this.stats.awayOffsides++;

    if (this.settings.showOffsideLine && this.lastOffsideSnapshot && Math.abs(this.lastOffsideSnapshot.offsideLineX) < this.spec.halfL) {
      this.offsideLineMesh.position.x = this.lastOffsideSnapshot.offsideLineX;
      this.offsideLineMesh.visible = true;
      this.offsideLineTimer = 2.0;
    }

    this.stoppageAccumSec += 18;
    this.recordHighlight('OFFSIDE', offendingTeam, null, 'Offside Flag Raised', 'راية تسلل');
    this.lastEventText = this.settings.language === 'ar' ? 'تسلل — ركلة حرة غير مباشرة' : 'Offside — Free Kick';
    this.commentator.say('OFFSIDE');
    this.audio.playWhistle('short');
    this.emitSnapshot();
  }

  private triggerFoul(fouler: SimPlayer, victim: SimPlayer, yellowCard: boolean): void {
    const inBox =
      (fouler.team === 'home' && victim.x < -this.spec.halfL + this.spec.penAreaLength && Math.abs(victim.z) < this.spec.penAreaWidth / 2) ||
      (fouler.team === 'away' && victim.x > this.spec.halfL - this.spec.penAreaLength && Math.abs(victim.z) < this.spec.penAreaWidth / 2);

    // FIFA Law 12: Reckless tackle as second yellow (2Y -> RED) or DOGSO last-man foul inside box!
    let redCard = false;
    if (fouler.team === 'home') {
      this.stats.homeFouls++;
    } else {
      this.stats.awayFouls++;
    }

    if (yellowCard) {
      fouler.yellowCards++;
      if (fouler.team === 'home') this.stats.homeYellowCards++;
      else this.stats.awayYellowCards++;
      // Second yellow card = Automatic Red Card ejection (Law 12)
      if (fouler.yellowCards >= 2) {
        redCard = true;
      }
    }

    if (redCard && !fouler.isGK) {
      fouler.sentOff = true;
      fouler.rig.root.visible = false;
      fouler.x = 999;
      fouler.z = 999;
      fouler.vx = 0;
      fouler.vz = 0;
      if (fouler.team === 'home') {
        this.stats.homeRedCards++;
        if (this.activeHumanPlayer === fouler) {
          this.activeHumanPlayer = this.players.find((pl) => pl.team === 'home' && !pl.sentOff && !pl.isGK) ?? null;
        }
      } else {
        this.stats.awayRedCards++;
      }
      this.stoppageAccumSec += 35;
      const cardType = fouler.yellowCards >= 2 ? 'SECOND_YELLOW' : 'RED';
      this.lastCardEvent = {
        id: `card_${++this.cardEventSeq}`,
        team: fouler.team,
        playerName: this.settings.language === 'ar' ? fouler.profile.nameAr : fouler.profile.name,
        type: cardType,
      };
      this.cardEventTimer = 3.6;
      this.recordHighlight('RED_CARD', fouler.team, fouler, 'Red Card — Sent Off!', 'طرد مباشر بالبطاقة الحمراء');
    } else if (yellowCard) {
      this.stoppageAccumSec += 20;
      this.lastCardEvent = {
        id: `card_${++this.cardEventSeq}`,
        team: fouler.team,
        playerName: this.settings.language === 'ar' ? fouler.profile.nameAr : fouler.profile.name,
        type: 'YELLOW',
      };
      this.cardEventTimer = 3.2;
      this.recordHighlight('YELLOW_CARD', fouler.team, fouler, 'Yellow Card Caution', 'بطاقة صفراء');
    }

    this.setPieceTeam = victim.team;
    this.ball.owner = null;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.inFlightPass = false;
    this.ball.intendedReceiver = null;
    this.phaseTimer = 0.90;

    if (inBox) {
      this.phase = 'PENALTY';
      const penX = victim.team === 'home' ? this.spec.halfL - this.spec.penaltySpot : -this.spec.halfL + this.spec.penaltySpot;
      this.setPieceSpot = { x: penX, z: 0 };
      // FIFA Law 14: Move all non-kicking/non-GK players outside penalty box
      for (const pl of this.players) {
        if (pl.sentOff || pl.isGK) continue;
        const sideSign = victim.team === 'home' ? 1 : -1;
        if (sideSign > 0 && pl.x > this.spec.halfL - this.spec.penAreaLength - 1.2) {
          pl.x = this.spec.halfL - this.spec.penAreaLength - 1.5 - Math.random() * 2.5;
        } else if (sideSign < 0 && pl.x < -this.spec.halfL + this.spec.penAreaLength + 1.2) {
          pl.x = -this.spec.halfL + this.spec.penAreaLength + 1.5 + Math.random() * 2.5;
        }
      }
      this.freeKickAimZ = 0;
      this.freeKickElev = 0.05;
      this.freeKickCurve = 0;
      this.penaltyAimY = 1.45;
      this.chargeType = 'NONE';
      this.chargePower = 0;
      const penTaker = this.players
        .filter((pl) => pl.team === victim.team && !pl.isGK && !pl.sentOff)
        .sort((a, b) => b.profile.attrs.sho - a.profile.attrs.sho)[0];
      if (penTaker) {
        this.setPieceThrower = penTaker;
        if (victim.team === 'home') this.activeHumanPlayer = penTaker;
      }
      this.recordHighlight('PENALTY', victim.team, victim, 'Penalty Kick Awarded!', 'ركلة جزاء!');
      this.lastEventText = this.settings.language === 'ar' ? 'ركلة جزاء!' : 'PENALTY KICK!';
      this.commentator.say('PENALTY');
    } else {
      this.phase = 'FREE_KICK';
      const fkSpotX = clamp(victim.x, -this.spec.halfL + 5, this.spec.halfL - 5);
      const fkSpotZ = clamp(victim.z, -this.spec.halfW + 4, this.spec.halfW - 4);
      this.setupFreeKick(victim.team, fkSpotX, fkSpotZ);
      this.lastEventText = redCard
        ? this.settings.language === 'ar'
          ? 'بطاقة حمراء وطرد!'
          : 'RED CARD — Sent Off!'
        : yellowCard
        ? this.settings.language === 'ar'
          ? 'بطاقة صفراء وركلة حرة'
          : 'Yellow Card — Free Kick'
        : this.settings.language === 'ar'
        ? 'خطأ — ركلة حرة'
        : 'Foul — Free Kick';
      this.commentator.say(yellowCard || redCard ? 'YELLOW_CARD' : 'FOUL');
      if (yellowCard || redCard) {
        this.audio.playCrowdChant('JEER');
      }
    }

    this.ball.x = this.setPieceSpot.x;
    this.ball.y = BALL_RADIUS;
    this.ball.z = this.setPieceSpot.z;
    this.audio.playWhistle('short');
    this.emitSnapshot();
  }

  /** Mandatory interactive kickoff: home must press Pass/Through/Cross to start play; AI kicks off cleanly after brief pause. */
  private stepKickoff(dt: number): void {
    const team = this.setPieceTeam ?? 'home';
    const taker = this.setPieceThrower;
    this.ball.x = 0;
    this.ball.y = BALL_RADIUS;
    this.ball.z = 0;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.owner = null;

    if (taker) {
      taker.x = team === 'home' ? -0.78 : 0.78;
      taker.z = 0;
      taker.vx = 0;
      taker.vz = 0;
    }

    if (team === 'away') {
      this.phaseTimer -= dt;
      this.aimLine.visible = false;
      this.aimRing.visible = false;
      this.aimArrowHead.visible = false;
      this.receiverRing.visible = false;
      if (this.phaseTimer <= 0 && taker) {
        const mv = { x: -1, z: 0.38, mag: 1 };
        this.executePass(taker, 0.34, mv, false, false);
        this.setPieceTeam = null;
        this.setPieceThrower = null;
        this.phase = 'PLAYING';
        this.audio.playWhistle('short');
        this.emitSnapshot();
      }
      return;
    }

    // Human team kickoff — waits until player presses Pass, Through, or Cross!
    const mv = this.readMoveVector();
    const effectiveMv = mv.mag > 0.16 ? mv : { x: -0.92, z: 0.38, mag: 1 };
    const passPreview = taker ? this.findPassTarget(taker, effectiveMv, false) : null;
    if (taker && passPreview?.target) {
      taker.yaw = lerpAngle(
        taker.yaw,
        Math.atan2(passPreview.target.x - taker.x, passPreview.target.z - taker.z),
        1 - Math.exp(-12 * dt),
      );
      const tx = passPreview.target.x;
      const tz = passPreview.target.z;
      const dist = Math.hypot(tx, tz) || 1;
      const ux = tx / dist;
      const uz = tz / dist;
      this.setAimLineCurve(0, 0.14, 0, tx * 0.5, 0.18, tz * 0.5, tx, 0.14, tz);
      this.aimLineMat.color.setHex(0x22d3ee);
      this.aimRingMat.color.setHex(0x22d3ee);
      this.aimArrowHeadMat.color.setHex(0x22d3ee);
      this.aimLine.visible = true;
      this.aimRing.position.set(tx, 0.06, tz);
      this.aimRing.scale.setScalar(1.1);
      this.aimRing.visible = true;
      this.aimArrowHead.position.set(tx - ux * 0.65, 0.08, tz - uz * 0.65);
      this.aimArrowHead.rotation.y = Math.atan2(ux, uz);
      this.aimArrowHead.visible = true;
      this.receiverRing.position.set(tx, 0.07, tz);
      this.receiverRing.visible = true;
    }

    const passPressed = this.isPassHeld();
    const throughPressed = this.isThroughHeld();
    const crossPressed = this.isCrossHeld();
    if (taker && (passPressed || throughPressed || crossPressed)) {
      const isThrough = throughPressed && !passPressed;
      const isCross = crossPressed && !passPressed && !throughPressed;
      this.executePass(taker, isCross ? 0.48 : 0.36, effectiveMv, isThrough, isCross);
      this.chargeType = 'NONE';
      this.chargePower = 0;
      this.prevPassHeld = false;
      this.prevThroughHeld = false;
      this.prevCrossHeld = false;
      this.prevShootHeld = false;
      this.setPieceTeam = null;
      this.setPieceThrower = null;
      this.aimLine.visible = false;
      this.aimRing.visible = false;
      this.aimArrowHead.visible = false;
      this.receiverRing.visible = false;
      this.phase = 'PLAYING';
      this.audio.playWhistle('short');
      this.emitSnapshot();
    }
  }

  /** Set up a playable Free Kick with a 3-man Law 13 defensive wall (9.15m) and clean taker selection. */
  private setupFreeKick(team: TeamSide, spotX: number, spotZ: number, preferredTaker?: SimPlayer): void {
    this.setPieceSpot = { x: spotX, z: spotZ };
    this.setPieceTeam = team;
    this.ball.x = spotX;
    this.ball.y = BALL_RADIUS;
    this.ball.z = spotZ;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.spinX = 0;
    this.ball.spinY = 0;
    this.ball.spinZ = 0;
    this.ball.topspin = 0;
    this.ball.owner = null;
    this.ball.inFlightPass = false;
    this.ball.intendedReceiver = null;
    this.ball.passLockTimer = 0;
    this.chargeType = 'NONE';
    this.chargePower = 0;
    this.prevPassHeld = false;
    this.prevThroughHeld = false;
    this.prevCrossHeld = false;
    this.prevShootHeld = false;
    this.freeKickWall = [];

    const oppGoalX = team === 'home' ? this.spec.halfL : -this.spec.halfL;
    const distToGoal = Math.hypot(oppGoalX - spotX, -spotZ);
    const inShootZone = distToGoal < 40;

    const candidates = this.players.filter((pl) => pl.team === team && !pl.isGK && !pl.sentOff && pl.rig.root.visible);
    const taker =
      preferredTaker ??
      candidates.sort((a, b) =>
        inShootZone
          ? (b.profile.attrs.sho + b.profile.attrs.cur * 0.6) - (a.profile.attrs.sho + a.profile.attrs.cur * 0.6)
          : b.profile.attrs.pas - a.profile.attrs.pas,
      )[0] ??
      null;

    this.setPieceThrower = taker;
    const dxG = oppGoalX - spotX;
    const dzG = -spotZ;
    const gLen = Math.hypot(dxG, dzG) || 1;
    const ux = dxG / gLen;
    const uz = dzG / gLen;

    if (taker) {
      taker.x = clamp(spotX - ux * 0.85, -this.spec.halfL + 1.5, this.spec.halfL - 1.5);
      taker.z = clamp(spotZ - uz * 0.85, -this.spec.halfW + 1.5, this.spec.halfW - 1.5);
      taker.vx = 0;
      taker.vz = 0;
      taker.yaw = Math.atan2(ux, uz);
      taker.targetYaw = taker.yaw;
      if (team === 'home') {
        this.activeHumanPlayer = taker;
      }
    }

    // Build a 3-man Law 13 defensive wall (9.15m from ball) whenever free kick is in shooting range
    const wallSet = new Set<SimPlayer>();
    if (inShootZone) {
      const px = -uz;
      const pz = ux;
      const defenders = this.players
        .filter((pl) => pl.team !== team && !pl.isGK && !pl.sentOff && pl.rig.root.visible)
        .sort((a, b) => Math.hypot(a.x - spotX, a.z - spotZ) - Math.hypot(b.x - spotX, b.z - spotZ))
        .slice(0, 3);
      defenders.forEach((def, idx) => {
        const off = (idx - 1) * 0.92;
        def.x = clamp(spotX + ux * 9.15 + px * off, -this.spec.halfL + 1.5, this.spec.halfL - 1.5);
        def.z = clamp(spotZ + uz * 9.15 + pz * off, -this.spec.halfW + 1.5, this.spec.halfW - 1.5);
        def.vx = 0;
        def.vz = 0;
        def.yaw = Math.atan2(spotX - def.x, spotZ - def.z);
        def.targetYaw = def.yaw;
        wallSet.add(def);
        this.freeKickWall.push(def);
      });
    }

    // Push non-wall defenders back at least 9.2m from the ball
    for (const pl of this.players) {
      if (pl.team === team || pl.isGK || pl.sentOff || !pl.rig.root.visible || wallSet.has(pl)) continue;
      const d = Math.hypot(pl.x - spotX, pl.z - spotZ);
      if (d < 9.2) {
        const pushX = d > 0.1 ? (pl.x - spotX) / d : -ux;
        const pushZ = d > 0.1 ? (pl.z - spotZ) / d : -uz;
        pl.x = clamp(spotX + pushX * 9.4, -this.spec.halfL + 1.5, this.spec.halfL - 1.5);
        pl.z = clamp(spotZ + pushZ * 9.4, -this.spec.halfW + 1.5, this.spec.halfW - 1.5);
        pl.vx = 0;
        pl.vz = 0;
      }
    }

    // Default aim slightly around the far edge of the wall with natural PES blue arc
    this.freeKickAimZ = spotZ >= 0 ? -this.spec.goalWidth * 0.30 : this.spec.goalWidth * 0.30;
    this.freeKickElev = 0.28;
    this.freeKickCurve = spotZ >= 0 ? -0.55 : 0.55;
    this.shotStyleSelected = 'FINESSE';
    this.phaseTimer = team === 'home' ? 0 : 1.15;
  }

  /** PES 2027-style Human Free Kick: blue directional ribbon + swipe up/down elevation & left/right curve! */
  private stepHumanFreeKick(dt: number): void {
    const taker = this.setPieceThrower;
    const spotX = this.setPieceSpot.x;
    const spotZ = this.setPieceSpot.z;
    const goalX = this.spec.halfL;

    this.ball.x = spotX;
    this.ball.y = BALL_RADIUS;
    this.ball.z = spotZ;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;

    const mv = this.readMoveVector();
    const maxAimZ = this.spec.goalWidth * 0.62;
    if (Math.abs(mv.z) > 0.12) {
      this.freeKickAimZ = clamp(this.freeKickAimZ + mv.z * dt * 6.8, -maxAimZ, maxAimZ);
    }
    // Forward/Back (W/S or ↑/↓ on stick) adjusts elevation like PES 2027 swipe up/down!
    if (Math.abs(mv.x) > 0.18) {
      this.freeKickElev = clamp(this.freeKickElev + mv.x * dt * 1.4, -1, 1);
    }
    // Keyboard Q/Z curve control (or fine-tune via swipe on HUD)
    if (this.keys.has('KeyQ')) {
      this.freeKickCurve = clamp(this.freeKickCurve - dt * 1.8, -1, 1);
    } else if (this.keys.has('KeyZ')) {
      this.freeKickCurve = clamp(this.freeKickCurve + dt * 1.8, -1, 1);
    }

    if (taker) {
      taker.vx = 0;
      taker.vz = 0;
      taker.yaw = lerpAngle(
        taker.yaw,
        Math.atan2(goalX - taker.x, this.freeKickAimZ - taker.z),
        1 - Math.exp(-12 * dt),
      );
    }

    const shootHeld = this.isShootHeld();
    const passHeld = this.isPassHeld();
    const throughHeld = this.isThroughHeld();
    const crossHeld = this.isCrossHeld();

    if (shootHeld) {
      if (this.chargeType !== 'SHOT') {
        this.chargeType = 'SHOT';
        this.chargePower = 0.24;
      } else {
        this.chargePower = clamp(this.chargePower + dt * 0.90, 0.24, 1.0);
      }
      if (taker) {
        taker.rig.powerSprite.visible = true;
        drawPowerBar(taker.rig.powerCanvasCtx, taker.rig.powerTexture, this.chargePower, 'SHOT');
      }
    } else if (this.prevShootHeld && this.chargeType === 'SHOT' && taker) {
      taker.rig.powerSprite.visible = false;
      this.launchFreeKickShot(taker, 'home', this.freeKickAimZ, this.chargePower);
      this.prevShootHeld = false;
      return;
    } else if (!shootHeld && (passHeld || throughHeld || crossHeld) && taker) {
      const isThrough = throughHeld && !passHeld;
      const isCross = crossHeld && !passHeld && !throughHeld;
      const effMv = mv.mag > 0.16 ? mv : { x: 1, z: Math.sign(this.freeKickAimZ || 1) * 0.3, mag: 1 };
      this.executePass(taker, isCross ? 0.56 : 0.42, effMv, isThrough, isCross);
      this.chargeType = 'NONE';
      this.chargePower = 0;
      this.freeKickWall = [];
      this.setPieceTeam = null;
      this.setPieceThrower = null;
      this.hideAllAimGuides();
      this.prevPassHeld = false;
      this.prevThroughHeld = false;
      this.prevCrossHeld = false;
      this.phase = 'PLAYING';
      this.audio.playWhistle('short');
      this.emitSnapshot();
      return;
    }

    this.prevShootHeld = shootHeld;

    // Render PES 2027-style glowing Blue 3D Ribbon + Floating Dots bending around the 3-man wall!
    const dx = goalX - spotX;
    const dz = this.freeKickAimZ - spotZ;
    const dist = Math.hypot(dx, dz) || 1;
    const ux = dx / dist;
    const uz = dz / dist;
    const effCurve =
      Math.abs(this.freeKickCurve) > 0.08
        ? -this.freeKickCurve
        : this.freeKickAimZ >= spotZ
        ? -0.65
        : 0.65;
    const curveAmp = clamp(dist * 0.16, 1.4, 4.4) * effCurve;
    const elevFactor = clamp(this.freeKickElev, -1, 1);
    const arcH = clamp(
      (this.chargeType === 'SHOT' ? 1.8 + this.chargePower * 2.4 : 2.3) + elevFactor * 2.0,
      0.7,
      5.8,
    );
    const targetY = clamp(1.3 + elevFactor * 1.45, 0.35, this.spec.goalHeight - 0.25);
    const midX = (spotX + goalX) * 0.5 + uz * curveAmp;
    const midZ = (spotZ + this.freeKickAimZ) * 0.5 - ux * curveAmp;

    this.setAimLineCurve(spotX, 0.22, spotZ, midX, arcH, midZ, goalX - 0.15, targetY, this.freeKickAimZ);
    const isStunning = this.chargeType === 'SHOT' && this.chargePower > 0.85;
    const col = isStunning
      ? 0xa855f7
      : this.chargeType === 'SHOT' && this.chargePower >= 0.66 && this.chargePower <= 0.81
      ? 0x22d3ee
      : elevFactor < -0.4
      ? 0x10b981
      : 0x0ea5e9;
    this.aimLineMat.color.setHex(col);
    this.aimRingMat.color.setHex(col);
    this.aimArrowHeadMat.color.setHex(col);
    this.aimLine.visible = true;
    this.renderBlueAimRibbonAndDots(
      spotX,
      0.22,
      spotZ,
      midX,
      arcH,
      midZ,
      goalX - 0.15,
      targetY,
      this.freeKickAimZ,
      col,
      0.48,
      true,
    );
    this.aimRing.position.set(goalX - 0.4, 0.08, this.freeKickAimZ);
    this.aimRing.scale.setScalar(1.1);
    this.aimRing.visible = true;
    this.aimArrowHead.position.set(goalX - ux * 0.9, 0.1, this.freeKickAimZ - uz * 0.9);
    this.aimArrowHead.rotation.y = Math.atan2(ux, uz);
    this.aimArrowHead.visible = true;
    // Goal-plane blue bullseye ring showing exact height & corner
    this.penaltyTargetMat.color.setHex(col);
    this.penaltyTargetMesh.position.set(goalX - 0.18, targetY, this.freeKickAimZ);
    this.penaltyTargetMesh.rotation.y = Math.PI / 2;
    this.penaltyTargetMesh.scale.setScalar(1.0 + (this.chargeType === 'SHOT' ? this.chargePower * 0.25 : 0));
    this.penaltyTargetMesh.visible = true;
  }

  /** Playable Manual Human Goal Kick: steer the blue 3D ribbon left/right & Pass (J) or Boom Long (L/I)! */
  private stepHumanGoalKick(dt: number): void {
    const gk = this.setPieceThrower ?? this.players.find((pl) => pl.team === 'home' && pl.isGK) ?? null;
    const spotX = this.setPieceSpot.x;
    const spotZ = this.setPieceSpot.z;

    this.ball.x = spotX;
    this.ball.y = BALL_RADIUS;
    this.ball.z = spotZ;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;

    const mv = this.readMoveVector();
    const maxZ = this.spec.halfW * 0.72;
    if (Math.abs(mv.z) > 0.12) {
      this.goalKickAimZ = clamp(this.goalKickAimZ + mv.z * dt * 16, -maxZ, maxZ);
    }
    if (Math.abs(mv.x) > 0.16) {
      this.goalKickPower = clamp(this.goalKickPower + mv.x * dt * 0.65, 0.25, 1.0);
    }

    const distOut = 18 + this.goalKickPower * 34;
    const targetX = clamp(spotX + distOut, -this.spec.halfL + 10, this.spec.halfL * 0.65);
    const targetZ = this.goalKickAimZ;

    if (gk) {
      gk.x = spotX - 1.15;
      gk.z = spotZ;
      gk.vx = 0;
      gk.vz = 0;
      gk.yaw = lerpAngle(gk.yaw, Math.atan2(targetX - gk.x, targetZ - gk.z), 1 - Math.exp(-10 * dt));
    }

    // Blue 3D aiming arc for manual goal kick!
    const midX = (spotX + targetX) * 0.5;
    const midZ = (spotZ + targetZ) * 0.5;
    const arcH = 2.0 + this.goalKickPower * 5.2;
    this.setAimLineCurve(spotX, 0.22, spotZ, midX, arcH, midZ, targetX, 0.15, targetZ);
    this.aimLineMat.color.setHex(0x0ea5e9);
    this.aimRingMat.color.setHex(0x38bdf8);
    this.aimArrowHeadMat.color.setHex(0x38bdf8);
    this.aimLine.visible = true;
    this.renderBlueAimRibbonAndDots(spotX, 0.22, spotZ, midX, arcH, midZ, targetX, 0.15, targetZ, 0x0ea5e9, 0.52, true);
    this.aimRing.position.set(targetX, 0.08, targetZ);
    this.aimRing.scale.setScalar(1.25);
    this.aimRing.visible = true;

    const passHeld = this.isPassHeld();
    const shootHeld = this.isShootHeld() || this.isCrossHeld();
    if (passHeld && !this.prevPassHeld && gk) {
      // Short crisp build-up pass to the defender nearest the aimed direction
      const mates = this.players.filter((pl) => pl.team === 'home' && !pl.isGK && !pl.sentOff);
      mates.sort((a, b) => Math.hypot(a.x - (spotX + 12), a.z - targetZ) - Math.hypot(b.x - (spotX + 12), b.z - targetZ));
      const mate = mates[0];
      const tx = mate ? mate.x : spotX + 14;
      const tz = mate ? mate.z : targetZ * 0.45;
      const dx = tx - spotX;
      const dz = tz - spotZ;
      const dist = Math.hypot(dx, dz) || 1;
      const spd = clamp(dist * 1.15, 11, 22);
      this.ball.vx = (dx / dist) * spd;
      this.ball.vz = (dz / dist) * spd;
      this.ball.vy = 0.8;
      this.ball.lastTouchTeam = 'home';
      this.ball.inFlightPass = true;
      this.ball.intendedReceiver = mate ?? null;
      gk.gkAnim = 'PUNT';
      gk.gkAnimTimer = 0.35;
      if (mate) this.activeHumanPlayer = mate;
      this.lastOffsideSnapshot = captureOffsideSnapshot('home', 'set_piece', this.ball.x, 'GOAL_KICK', []);
      this.hideAllAimGuides();
      this.setPieceTeam = null;
      this.setPieceThrower = null;
      this.phase = 'PLAYING';
      this.audio.playKick(0.45);
      this.emitSnapshot();
      this.prevPassHeld = false;
      return;
    }

    if (shootHeld) {
      if (this.chargeType !== 'SHOT') {
        this.chargeType = 'SHOT';
        this.chargePower = 0.35;
      } else {
        this.chargePower = clamp(this.chargePower + dt * 0.85, 0.35, 1.0);
        this.goalKickPower = this.chargePower;
      }
      if (gk) {
        gk.rig.powerSprite.visible = true;
        drawPowerBar(gk.rig.powerCanvasCtx, gk.rig.powerTexture, this.chargePower, 'SHOT');
      }
    } else if (this.prevShootHeld && this.chargeType === 'SHOT' && gk) {
      gk.rig.powerSprite.visible = false;
      const launchTargetX = clamp(spotX + 20 + this.chargePower * 36, -this.spec.halfL + 12, this.spec.halfL * 0.68);
      const dx = launchTargetX - spotX;
      const dz = this.goalKickAimZ - spotZ;
      const dist = Math.hypot(dx, dz) || 1;
      const spd = 20 + this.chargePower * 16;
      this.ball.vx = (dx / dist) * spd;
      this.ball.vz = (dz / dist) * spd;
      this.ball.vy = 5.2 + this.chargePower * 5.8;
      this.ball.lastTouchTeam = 'home';
      this.ball.inFlightPass = false;
      gk.gkAnim = 'PUNT';
      gk.gkAnimTimer = 0.45;
      this.lastOffsideSnapshot = captureOffsideSnapshot('home', 'set_piece', this.ball.x, 'GOAL_KICK', []);
      this.hideAllAimGuides();
      this.chargeType = 'NONE';
      this.chargePower = 0;
      this.setPieceTeam = null;
      this.setPieceThrower = null;
      this.phase = 'PLAYING';
      this.audio.playKick(0.75 + this.chargePower * 0.25);
      this.emitSnapshot();
      this.prevShootHeld = false;
      return;
    }

    this.prevPassHeld = passHeld;
    this.prevShootHeld = shootHeld;
  }

  /** PES 2027-style Playable Human Penalty Kick with vertical blue bullseye & swipe up/down elevation! */
  private stepHumanPenalty(dt: number): void {
    const taker = this.setPieceThrower ?? this.activeHumanPlayer;
    const spotX = this.setPieceSpot.x;
    const spotZ = this.setPieceSpot.z;
    const goalX = this.spec.halfL;

    this.ball.x = spotX;
    this.ball.y = BALL_RADIUS;
    this.ball.z = spotZ;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.owner = null;

    if (taker) {
      taker.x = spotX - 1.1;
      taker.z = spotZ;
      taker.vx = 0;
      taker.vz = 0;
      taker.yaw = lerpAngle(
        taker.yaw,
        Math.atan2(goalX - taker.x, this.freeKickAimZ - taker.z),
        1 - Math.exp(-12 * dt),
      );
    }

    const mv = this.readMoveVector();
    const maxZ = this.spec.goalWidth * 0.48;
    if (Math.abs(mv.z) > 0.1) {
      this.freeKickAimZ = clamp(this.freeKickAimZ + mv.z * dt * 6.5, -maxZ, maxZ);
    }
    if (Math.abs(mv.x) > 0.14) {
      this.freeKickElev = clamp(this.freeKickElev + mv.x * dt * 1.45, -1, 1);
      this.penaltyAimY = clamp(1.45 + this.freeKickElev * 1.45, 0.35, this.spec.goalHeight - 0.30);
    }

    const shootHeld = this.isShootHeld() || this.isPassHeld();
    if (shootHeld) {
      if (this.chargeType !== 'SHOT') {
        this.chargeType = 'SHOT';
        this.chargePower = 0.22;
      } else {
        this.chargePower = clamp(this.chargePower + dt * 0.92, 0.22, 1.0);
      }
      if (taker) {
        taker.rig.powerSprite.visible = true;
        drawPowerBar(taker.rig.powerCanvasCtx, taker.rig.powerTexture, this.chargePower, 'SHOT');
      }
    } else if (this.prevShootHeld && this.chargeType === 'SHOT' && taker) {
      taker.rig.powerSprite.visible = false;
      this.launchPenaltyKick(taker, this.freeKickAimZ, this.penaltyAimY, this.chargePower);
      this.prevShootHeld = false;
      return;
    }
    this.prevShootHeld = shootHeld;

    // Glowing Blue Aiming Strip straight from Penalty Spot to exact goal target (Z, Y)
    const isPanenka = this.isChipHeld() || this.freeKickElev > 0.78;
    const col = isPanenka ? 0x22d3ee : this.chargeType === 'SHOT' && this.chargePower > 0.85 ? 0xa855f7 : 0x0ea5e9;
    const curvePull = this.freeKickCurve * 1.35;
    const midX = (spotX + goalX) * 0.5;
    const midY = isPanenka ? 2.8 : Math.max(0.45, this.penaltyAimY * 0.65);
    const midZ = (spotZ + this.freeKickAimZ) * 0.5 - curvePull;
    this.setAimLineCurve(spotX, 0.2, spotZ, midX, midY, midZ, goalX - 0.12, this.penaltyAimY, this.freeKickAimZ);
    this.aimLineMat.color.setHex(col);
    this.aimLine.visible = true;
    this.renderBlueAimRibbonAndDots(
      spotX,
      0.2,
      spotZ,
      midX,
      midY,
      midZ,
      goalX - 0.12,
      this.penaltyAimY,
      this.freeKickAimZ,
      col,
      0.38,
      true,
    );
    this.penaltyTargetMat.color.setHex(col);
    this.penaltyTargetMesh.position.set(goalX - 0.15, this.penaltyAimY, this.freeKickAimZ);
    this.penaltyTargetMesh.rotation.y = Math.PI / 2;
    this.penaltyTargetMesh.scale.setScalar(0.95 + (this.chargeType === 'SHOT' ? this.chargePower * 0.35 : 0));
    this.penaltyTargetMesh.visible = true;
    this.aimRing.visible = false;
    this.aimArrowHead.visible = false;
  }

  private launchPenaltyKick(taker: SimPlayer, targetZ: number, targetY: number, power: number): void {
    const goalX = this.spec.halfL;
    const spotX = this.setPieceSpot.x;
    const spotZ = this.setPieceSpot.z;
    const dx = goalX - spotX;
    const dz = targetZ - spotZ;
    const dist = Math.hypot(dx, dz) || 1;
    const isPanenka = this.isChipHeld() || this.freeKickElev > 0.78;

    const speed = isPanenka ? 15.2 : clamp(22.5 + power * 14.5, 21.5, 36.5);
    const flightT = dist / speed;
    const vy = isPanenka
      ? 6.6
      : clamp((targetY - BALL_RADIUS) / Math.max(0.22, flightT) + 0.5 * 14.2 * flightT * 0.52, 0.9, 8.8);

    this.ball.owner = null;
    this.ball.vx = (dx / dist) * speed;
    this.ball.vz = (dz / dist) * speed;
    this.ball.vy = vy;
    this.ball.spinY = isPanenka ? 0 : -this.freeKickCurve * 8.2;
    this.ball.topspin = isPanenka ? -5.0 : 3.2 + power * 3.0;
    this.ball.lastTouchTeam = 'home';
    this.ball.lastTouchPlayer = taker;
    this.ball.lastShotBy = taker;
    this.ball.inFlightPass = false;
    this.ball.intendedReceiver = null;

    taker.kickAnimTimer = 0.28;
    taker.touchCooldown = 0.42;
    this.lastShotKmh = Math.round(Math.hypot(this.ball.vx, this.ball.vz) * 3.6);
    this.stats.homeShots++;
    if (this.matchContext === 'TRAINING') {
      this.trainingStats.attempts++;
      this.trainingShotActive = true;
      this.trainingResetTimer = 2.8;
    }

    this.ballTrailColor = isPanenka ? 0x22d3ee : power > 0.85 ? 0xa855f7 : 0x38bdf8;
    this.spawnShockwave(spotX, 0.16, spotZ, this.ballTrailColor, 3.6, 0.4);
    this.spawnBurst(spotX, 0.2, spotZ, 12, this.ballTrailColor, 6.4, 3.0, 0.45, 0.95);
    this.hitstopTimer = isPanenka ? 0.02 : 0.036;
    this.fovPunch = isPanenka ? 1.8 : 3.2;
    this.goalShake = Math.max(this.goalShake, isPanenka ? 0.2 : 0.42);
    this.activeSkillLabel = isPanenka
      ? this.settings.language === 'ar'
        ? `بانينكا! ${this.lastShotKmh} كم/س`
        : `PANENKA! ${this.lastShotKmh} km/h`
      : power > 0.85
      ? this.settings.language === 'ar'
        ? `⚡ ركلة صاروخية! ${this.lastShotKmh} كم/س`
        : `⚡ STUNNING PEN! ${this.lastShotKmh} km/h`
      : `${this.lastShotKmh} km/h`;
    this.activeSkillTimer = 1.15;

    this.chargeType = 'NONE';
    this.chargePower = 0;
    this.virtualInput.chipHeld = false;
    this.virtualInput.drivenHeld = false;
    this.virtualInput.finesseShot = false;
    this.setPieceTeam = null;
    this.setPieceThrower = null;
    this.hideAllAimGuides();
    this.phase = 'PLAYING';
    this.audio.playKick(isPanenka ? 0.42 : 0.86);
    this.emitSnapshot();
  }

  /** Curled dipping direct free kick tuned to clear the 3-man wall and respond to PES swipe elevation & curve. */
  private launchFreeKickShot(taker: SimPlayer, team: TeamSide, targetZ: number, power: number): void {
    const goalX = team === 'home' ? this.spec.halfL : -this.spec.halfL;
    const spotX = this.setPieceSpot.x;
    const spotZ = this.setPieceSpot.z;
    const dx = goalX - spotX;
    const dz = targetZ - spotZ;
    const dist = Math.hypot(dx, dz) || 1;
    const shoSkill = taker.profile.attrs.sho / 99;
    const curSkill = taker.profile.attrs.cur / 99;

    const curlDir =
      Math.abs(this.freeKickCurve) > 0.08
        ? -Math.sign(this.freeKickCurve)
        : targetZ >= spotZ
        ? -1
        : 1;
    const curlStrength =
      Math.abs(this.freeKickCurve) > 0.08 ? Math.abs(this.freeKickCurve) : 0.72;
    const elevFactor = clamp(this.freeKickElev, -1, 1);
    const isLowDriven = elevFactor < -0.45;
    const isStunning = power > 0.85;

    const speed = clamp(
      (23.5 + power * 11.5) * (0.94 + shoSkill * 0.14) * (isStunning ? 1.12 : isLowDriven ? 1.07 : 1.0),
      22,
      38,
    );
    const flightTime = dist / (speed * 0.92);
    // Aim slightly outside the target so Magnus curl bends it back inside the post
    const launchAngle =
      Math.atan2(dz, dx) - curlDir * (0.045 + curSkill * 0.068) * curlStrength;
    const vy = isLowDriven
      ? clamp(2.1 + power * 2.2, 1.9, 4.6)
      : clamp(
          0.5 * 16.5 * flightTime * 0.56 + (power - 0.45) * 3.8 + elevFactor * 2.6,
          4.2,
          12.0,
        );

    this.ball.owner = null;
    this.ball.vx = Math.cos(launchAngle) * speed;
    this.ball.vz = Math.sin(launchAngle) * speed;
    this.ball.vy = vy;
    this.ball.spinY = curlDir * (6.2 + curSkill * 5.4) * curlStrength;
    this.ball.topspin = isLowDriven ? 7.8 : isStunning ? 8.2 : 3.2 + power * 2.6 + Math.max(0, -elevFactor) * 3.0;
    this.ball.lastTouchTeam = team;
    this.ball.lastTouchPlayer = taker;
    this.ball.lastShotBy = taker;
    this.ball.inFlightPass = false;
    this.ball.intendedReceiver = null;

    taker.kickAnimTimer = 0.28;
    taker.touchCooldown = 0.42;
    this.lastShotKmh = Math.round(Math.hypot(this.ball.vx, this.ball.vz) * 3.6);

    if (team === 'home') {
      this.stats.homeShots++;
      if (this.matchContext === 'TRAINING') {
        this.trainingStats.attempts++;
        this.trainingShotActive = true;
        this.trainingResetTimer = 3.0;
      }
    } else {
      this.stats.awayShots++;
    }

    // Trigger realistic vertical jump on the 3-man defensive wall!
    this.freeKickWallJumpers = [...this.freeKickWall];
    this.freeKickWallJumpTimer = 0.58;
    for (const def of this.freeKickWall) {
      def.animPhase += 0.9;
    }

    this.ballTrailColor = isStunning ? 0xa855f7 : isLowDriven ? 0x10b981 : 0x22d3ee;
    this.hitstopTimer = isStunning ? 0.044 : 0.032;
    this.fovPunch = isStunning ? 4.0 : 2.8;
    this.goalShake = Math.max(this.goalShake, isStunning ? 0.52 : 0.34);
    this.spawnShockwave(spotX, 0.16, spotZ, this.ballTrailColor, isStunning ? 4.8 : 3.5, 0.44);
    this.spawnBurst(spotX, 0.24, spotZ, isStunning ? 16 : 10, this.ballTrailColor, 6.8, 3.2, 0.48, 0.95);
    this.activeSkillLabel =
      this.settings.language === 'ar'
        ? isStunning
          ? `⚡ ركلة حرة مذهلة! ${this.lastShotKmh} كم/س`
          : isLowDriven
          ? `أرضية مخادعة! ${this.lastShotKmh} كم/س`
          : `ضربة مقوّسة! ${this.lastShotKmh} كم/س`
        : isStunning
        ? `⚡ STUNNING FK! ${this.lastShotKmh} km/h`
        : isLowDriven
        ? `LOW DRIVEN FK! ${this.lastShotKmh} km/h`
        : `CURVED FK! ${this.lastShotKmh} km/h`;
    this.activeSkillTimer = 1.15;
    this.hideAllAimGuides();

    this.chargeType = 'NONE';
    this.chargePower = 0;
    this.freeKickWall = [];
    this.setPieceTeam = null;
    this.setPieceThrower = null;
    this.aimLine.visible = false;
    this.aimRing.visible = false;
    this.aimArrowHead.visible = false;
    this.receiverRing.visible = false;
    this.phase = 'PLAYING';
    this.audio.playKick(0.68 + power * 0.28);
    this.audio.playWhistle('short');
    this.commentator.say('SHOT', taker.profile.nameAr);
    this.emitSnapshot();
  }

  /** Human-controlled Corner Kick: precise ballistic aim into the box, power-shaped delivery, smooth curve guide & auto-switch! */
  private stepHumanCorner(dt: number): void {
    const taker = this.setPieceThrower;
    const spotX = this.setPieceSpot.x;
    const spotZ = this.setPieceSpot.z;
    const sideX = spotX >= 0 ? 1 : -1;
    const zSign = spotZ >= 0 ? 1 : -1;

    if (taker) {
      taker.x = spotX - sideX * 0.65;
      taker.z = spotZ - zSign * 0.55;
      taker.vx = 0;
      taker.vz = 0;
    }
    this.ball.x = spotX;
    this.ball.y = BALL_RADIUS;
    this.ball.z = spotZ;

    // Move target ring smoothly inside the attacking penalty box & edge-of-box zone
    const mv = this.readMoveVector();
    if (mv.mag > 0.12) {
      const minX = sideX > 0 ? this.spec.halfL - 22 : -this.spec.halfL + 3.2;
      const maxX = sideX > 0 ? this.spec.halfL - 3.2 : -this.spec.halfL + 22;
      this.cornerAimX = clamp(this.cornerAimX + mv.x * dt * 11.5, minX, maxX);
      this.cornerAimZ = clamp(this.cornerAimZ + mv.z * dt * 13.5, -this.spec.penAreaWidth * 0.46, this.spec.penAreaWidth * 0.46);
    }

    if (taker) {
      taker.yaw = lerpAngle(taker.yaw, Math.atan2(this.cornerAimX - taker.x, this.cornerAimZ - taker.z), 1 - Math.exp(-12 * dt));
    }

    const kickBtn = this.isPassHeld() || this.isThroughHeld() || this.isShootHeld() || this.isCrossHeld();
    if (kickBtn) {
      this.chargeType = 'CROSS';
      this.chargePower = clamp(this.chargePower + dt * 0.92, 0.22, 1.0);
      if (taker) {
        taker.rig.powerSprite.visible = true;
        drawPowerBar(taker.rig.powerCanvasCtx, taker.rig.powerTexture, this.chargePower, 'CROSS');
      }
    } else if (this.chargeType === 'CROSS') {
      if (taker) taker.rig.powerSprite.visible = false;
      this.executeHumanCorner(this.chargePower);
      return;
    }

    if (taker) {
      this.updateCornerAimGuide(taker, this.cornerAimX, this.cornerAimZ);
    }
  }

  /** Ballistic corner launch solver so the ball accurately drops to heading height right at (targetX, targetZ) */
  private launchCornerDelivery(
    taker: SimPlayer | null,
    team: TeamSide,
    targetX: number,
    targetZ: number,
    power: number,
  ): SimPlayer | null {
    const spotX = this.setPieceSpot.x;
    const spotZ = this.setPieceSpot.z;
    const mates = this.players.filter((pl) => pl.team === team && !pl.isGK && !pl.sentOff && pl !== taker);
    let bestMate: SimPlayer | null = null;
    let bestDist = Infinity;
    for (const m of mates) {
      const d = Math.hypot(m.x - targetX, m.z - targetZ);
      if (d < bestDist) {
        bestDist = d;
        bestMate = m;
      }
    }

    const dx = targetX - spotX;
    const dz = targetZ - spotZ;
    const dist = Math.hypot(dx, dz) || 1;
    const g = 18.5;

    // Power shapes flight style: low driven near-post -> whipped header cross -> deep looping back-post ball
    const isDriven = power < 0.36;
    const isLooped = power > 0.74;
    const targetHeight = isDriven ? 1.05 : isLooped ? 2.45 : 2.1;
    const flightTime = clamp(dist / (isDriven ? 21.5 : isLooped ? 14.2 : 17.2), 0.78, 2.05);
    const dragComp = 1.09; // gentle compensation for quadratic air drag so ball reaches exact target ring

    const hSpeed = (dist / flightTime) * dragComp;
    const vy = (0.5 * g * flightTime + (targetHeight - BALL_RADIUS) / flightTime) * 0.99;

    this.ball.vx = (dx / dist) * hSpeed;
    this.ball.vz = (dz / dist) * hSpeed;
    this.ball.vy = clamp(vy, 3.6, 13.5);
    // In-swinging curl bends naturally toward goalmouth
    const curlDir = spotZ > 0 ? -1 : 1;
    this.ball.spinY = (isDriven ? 2.4 : isLooped ? 4.4 : 5.2) * curlDir;
    this.ball.topspin = isDriven ? 1.2 : 2.2;
    this.ball.lastTouchTeam = team;
    this.ball.lastTouchPlayer = taker;
    this.ball.inFlightPass = true;
    this.ball.intendedReceiver = bestMate;
    this.ball.passLockTimer = 3.2;
    this.cornerActiveFlight = true;

    if (taker) {
      taker.kickAnimTimer = 0.28;
      taker.touchCooldown = 0.45;
    }

    // Give attacking box runners an immediate burst toward the delivery zone so corners feel alive!
    for (const m of mates) {
      const dm = Math.hypot(targetX - m.x, targetZ - m.z);
      if (dm < 14 && dm > 0.8) {
        const rushSpd = m === bestMate ? 5.8 : 4.2;
        m.vx = ((targetX - m.x) / dm) * rushSpd;
        m.vz = ((targetZ - m.z) / dm) * rushSpd;
      }
    }

    if (team === 'home' && bestMate) {
      this.activeHumanPlayer = bestMate;
    }
    // Law 11 exemption: no offside directly from a corner kick
    this.lastOffsideSnapshot = captureOffsideSnapshot(team, 'set_piece', this.ball.x, 'CORNER', []);
    return bestMate;
  }

  private executeHumanCorner(power: number): void {
    const taker = this.setPieceThrower;
    this.launchCornerDelivery(taker, 'home', this.cornerAimX, this.cornerAimZ, power);
    this.chargeType = 'NONE';
    this.chargePower = 0;
    this.setPieceTeam = null;
    this.setPieceThrower = null;
    this.aimLine.visible = false;
    this.aimRing.visible = false;
    this.aimArrowHead.visible = false;
    this.phase = 'PLAYING';
    this.commentator.say('LONG_PASS', taker?.profile.nameAr);
    this.audio.playKick(0.55 + power * 0.35);
    this.emitSnapshot();
  }

  private setAimLineCurve(
    x0: number,
    y0: number,
    z0: number,
    mx: number,
    my: number,
    mz: number,
    x1: number,
    y1: number,
    z1: number,
  ): void {
    const pos = this.aimLine.geometry.attributes.position as THREE.BufferAttribute;
    const count = pos.count;
    for (let i = 0; i < count; i++) {
      const t = i / Math.max(1, count - 1);
      const omt = 1 - t;
      const x = omt * omt * x0 + 2 * omt * t * mx + t * t * x1;
      const y = omt * omt * y0 + 2 * omt * t * my + t * t * y1;
      const z = omt * omt * z0 + 2 * omt * t * mz + t * t * z1;
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
  }

  private updateCornerAimGuide(taker: SimPlayer, targetX: number, targetZ: number): void {
    const dx = targetX - this.ball.x;
    const dz = targetZ - this.ball.z;
    const dist = Math.hypot(dx, dz) || 1;
    const ux = dx / dist;
    const uz = dz / dist;
    const curveSide = this.ball.z > 0 ? -1 : 1;
    const arcHeight = this.chargeType === 'CROSS' ? 1.4 + this.chargePower * 3.8 : 2.3;
    const curlPull = this.chargeType === 'CROSS' ? 1.2 + this.chargePower * 1.4 : 1.6;
    const midX = (this.ball.x + targetX) * 0.5 + uz * curveSide * curlPull;
    const midZ = (this.ball.z + targetZ) * 0.5 - ux * curveSide * curlPull;

    this.setAimLineCurve(this.ball.x, 0.18, this.ball.z, midX, arcHeight, midZ, targetX, 0.14, targetZ);

    const col = this.chargeType === 'CROSS' && this.chargePower > 0.74
      ? 0xa855f7
      : this.chargeType === 'CROSS' && this.chargePower > 0.36
      ? 0x0ea5e9
      : 0x38bdf8;
    this.aimLineMat.color.setHex(col);
    this.aimRingMat.color.setHex(col);
    this.aimArrowHeadMat.color.setHex(col);
    this.aimLine.visible = true;
    this.renderBlueAimRibbonAndDots(
      this.ball.x,
      0.18,
      this.ball.z,
      midX,
      arcHeight,
      midZ,
      targetX,
      0.14,
      targetZ,
      col,
      0.42,
      true,
    );
    this.aimRing.position.set(targetX, 0.06, targetZ);
    this.aimRing.scale.setScalar(1.35);
    this.aimRing.visible = true;
    this.aimArrowHead.position.set(targetX - ux * 0.72, 0.08, targetZ - uz * 0.72);
    this.aimArrowHead.rotation.y = Math.atan2(ux, uz);
    this.aimArrowHead.visible = true;
    this.penaltyTargetMesh.visible = false;
    void taker;
  }

  private hideAllAimGuides(): void {
    this.aimLine.visible = false;
    this.aimRing.visible = false;
    this.aimArrowHead.visible = false;
    this.receiverRing.visible = false;
    this.aimRibbonMesh.visible = false;
    this.penaltyTargetMesh.visible = false;
    for (const d of this.aimDots) d.visible = false;
  }

  /** Build glowing 3D PES-style Blue Ribbon Strip + Floating Curved Dots along a quadratic bezier arc */
  private renderBlueAimRibbonAndDots(
    x0: number,
    y0: number,
    z0: number,
    mx: number,
    my: number,
    mz: number,
    x1: number,
    y1: number,
    z1: number,
    colorHex: number,
    width = 0.42,
    showDots = true,
  ): void {
    const posAttr = this.aimRibbonMesh.geometry.attributes.position as THREE.BufferAttribute;
    const segs = posAttr.count / 2 - 1;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const omt = 1 - t;
      const x = omt * omt * x0 + 2 * omt * t * mx + t * t * x1;
      const y = omt * omt * y0 + 2 * omt * t * my + t * t * y1;
      const z = omt * omt * z0 + 2 * omt * t * mz + t * t * z1;
      // Tangent for sideways ribbon width
      const tx = 2 * omt * (mx - x0) + 2 * t * (x1 - mx);
      const tz = 2 * omt * (mz - z0) + 2 * t * (z1 - mz);
      const tl = Math.hypot(tx, tz) || 1;
      const nx = -tz / tl;
      const nz = tx / tl;
      const halfW = width * 0.5 * (1 - t * 0.28);
      posAttr.setXYZ(i * 2, x + nx * halfW, y, z + nz * halfW);
      posAttr.setXYZ(i * 2 + 1, x - nx * halfW, y, z - nz * halfW);
    }
    posAttr.needsUpdate = true;
    this.aimRibbonMat.color.setHex(colorHex);
    this.aimRibbonMesh.visible = true;

    this.aimDotMat.color.setHex(colorHex);
    const pulse = (performance.now() * 0.0022) % 1;
    for (let i = 0; i < this.aimDots.length; i++) {
      const dot = this.aimDots[i];
      if (!showDots) {
        dot.visible = false;
        continue;
      }
      const t = ((i / this.aimDots.length) + pulse * (1 / this.aimDots.length)) % 1;
      const omt = 1 - t;
      const x = omt * omt * x0 + 2 * omt * t * mx + t * t * x1;
      const y = omt * omt * y0 + 2 * omt * t * my + t * t * y1 + 0.05;
      const z = omt * omt * z0 + 2 * omt * t * mz + t * t * z1;
      dot.position.set(x, y, z);
      dot.scale.setScalar(0.85 + Math.sin(t * Math.PI) * 0.55);
      dot.visible = true;
    }
  }

  private stepRestartSetPiece(dt: number): void {
    this.phaseTimer -= dt;
    if (this.phaseTimer > 0) return;

    const team = this.setPieceTeam ?? 'home';
    const isCorner = this.phase === 'CORNER';
    const isGoalKick = this.phase === 'GOAL_KICK';
    const isPenalty = this.phase === 'PENALTY';
    const spotX = this.setPieceSpot.x;
    const spotZ = this.setPieceSpot.z;

    if (isPenalty) {
      const shooter = this.players
        .filter((pl) => pl.team === team && !pl.isGK)
        .sort((a, b) => b.profile.attrs.sho - a.profile.attrs.sho)[0];
      if (shooter) {
        shooter.x = spotX + (team === 'home' ? -0.9 : 0.9);
        shooter.z = 0;
        this.executeShot(shooter, 0.72, { x: team === 'home' ? 1 : -1, z: (Math.random() - 0.5) * 1.1, mag: 0.9 });
      }
      this.setPieceTeam = null;
      this.phase = 'PLAYING';
      this.audio.playWhistle('short');
      return;
    }

    if (isCorner) {
      const sideX = spotX > 0 ? 1 : -1;
      const zSign = spotZ >= 0 ? 1 : -1;
      const zoneRoll = Math.random();
      const targetX = sideX * (this.spec.halfL - (zoneRoll < 0.35 ? 7.4 : zoneRoll < 0.75 ? 9.4 : 11.4));
      const targetZ = zoneRoll < 0.35 ? zSign * (1.8 + Math.random() * 1.4) : zoneRoll < 0.75 ? (Math.random() - 0.5) * 2.4 : -zSign * (1.8 + Math.random() * 1.4);
      const deliveryPower = zoneRoll < 0.35 ? 0.45 : zoneRoll < 0.75 ? 0.60 : 0.78;
      this.launchCornerDelivery(this.setPieceThrower, team, targetX, targetZ, deliveryPower);
      this.commentator.say('LONG_PASS', this.setPieceThrower?.profile.nameAr);
    } else if (this.phase === 'FREE_KICK' && this.setPieceThrower) {
      const oppGoalX = team === 'home' ? this.spec.halfL : -this.spec.halfL;
      const dGoal = Math.hypot(oppGoalX - spotX, -spotZ);
      if (dGoal < 36) {
        this.launchFreeKickShot(
          this.setPieceThrower,
          team,
          (Math.random() < 0.5 ? -1 : 1) * this.spec.goalWidth * 0.32,
          0.68,
        );
        return;
      }
      this.executePass(
        this.setPieceThrower,
        0.48,
        { x: team === 'home' ? 1 : -1, z: (Math.random() - 0.5) * 0.8, mag: 1 },
        false,
        false,
      );
      this.freeKickWall = [];
    } else {
      const targetX = team === 'home' ? -12 : 12;
      const targetZ = (Math.random() - 0.5) * 14;
      const dx = targetX - spotX;
      const dz = targetZ - spotZ;
      const dist = Math.hypot(dx, dz) || 1;
      const speed = 23 * getActivePatchTuning().longPassSpeedMultiplier;
      this.ball.vx = (dx / dist) * speed;
      this.ball.vz = (dz / dist) * speed;
      this.ball.vy = 5.4;
      this.ball.lastTouchTeam = team;
      this.ball.inFlightPass = false;
    }

    // Law 11 exemptions: no offside on goal kick or corner
    if (isCorner || isGoalKick) {
      this.lastOffsideSnapshot = captureOffsideSnapshot(team, 'set_piece', this.ball.x, isCorner ? 'CORNER' : 'GOAL_KICK', []);
    }

    this.setPieceThrower = null;
    this.setPieceTeam = null;
    this.phase = 'PLAYING';
    this.audio.playKick(0.62);
  }

  private stepGoalkeeperAI(gk: SimPlayer, dt: number, diff: DifficultyParams, tempo: number): void {
    const goalX = gk.team === 'home' ? -this.spec.halfL + 1.3 : this.spec.halfL - 1.3;
    const maxZ = this.spec.goalWidth * 0.44;
    const isOwnSide = Math.sign(this.ball.x) === Math.sign(goalX);

    // Track ball angle along goalmouth + smart Auto Sweeper-Keeper + Manual GK Rush-Out!
    const sweepDist = Math.max(3.4, gk.personality.sweeperRadius + 1.1);
    const ballGoalDist = Math.hypot(this.ball.x - goalX, this.ball.z);
    const manualRush = gk.team === 'home' && this.isGkRushHeld() && !this.ball.owner?.team?.startsWith('h');

    // Check whether loose/through ball is far from defenders so GK rushes out smartly!
    let closestDefDist = Infinity;
    for (const mate of this.players) {
      if (mate.team !== gk.team || mate.isGK || mate.sentOff) continue;
      const md = Math.hypot(mate.x - this.ball.x, mate.z - this.ball.z);
      if (md < closestDefDist) closestDefDist = md;
    }
    const isLooseInDangerZone =
      !this.ball.owner &&
      isOwnSide &&
      ballGoalDist < 24 &&
      ballGoalDist < closestDefDist + 2.8 &&
      Math.abs(this.ball.x - goalX) < 22;
    const isAutoSweep = isLooseInDangerZone || (!this.ball.owner && isOwnSide && ballGoalDist < 12.5);
    const isRushing = manualRush || isAutoSweep;
    if (gk.team === 'home') this.homeGkRushing = isRushing && Math.abs(gk.x - goalX) > 2.4;

    const desiredZ = isRushing
      ? clamp(this.ball.z, -this.spec.halfW * 0.62, this.spec.halfW * 0.62)
      : clamp(this.ball.z * 0.68, -maxZ, maxZ);
    const desiredX = isRushing
      ? clamp(
          this.ball.x,
          gk.team === 'home' ? goalX : -this.spec.halfL * 0.15,
          gk.team === 'home' ? this.spec.halfL * 0.15 : goalX,
        )
      : isOwnSide && Math.abs(this.ball.x - goalX) < sweepDist + 8
      ? goalX +
        (gk.team === 'home'
          ? Math.min(sweepDist, Math.abs(this.ball.x - goalX) * 0.58)
          : -Math.min(sweepDist, Math.abs(this.ball.x - goalX) * 0.58))
      : goalX;

    // Predict incoming shot dive with realistic reaction speed matched to taller GK & enlarged goal
    const incoming =
      gk.team === 'home' ? this.ball.vx < -8 && this.ball.x < -this.spec.halfL + 26 : this.ball.vx > 8 && this.ball.x > this.spec.halfL - 26;
    if (incoming && gk.diveTimer <= 0 && !isRushing) {
      const tToLine = Math.abs((goalX - this.ball.x) / (this.ball.vx || 0.001));
      if (tToLine > 0 && tToLine < 0.85) {
        const hitZ = this.ball.z + this.ball.vz * tToLine;
        const reachZ = clamp(hitZ, -maxZ - 0.85, maxZ + 0.85);
        const dz = reachZ - gk.z;
        if (Math.abs(dz) > 0.58) {
          gk.diveTimer = 0.58;
          gk.diveDir = Math.sign(dz);
          gk.gkAnim = this.ball.y >= 1.15 ? 'DIVE_HIGH' : 'DIVE_LOW';
          gk.gkAnimTimer = 0.58;
          gk.vz = gk.diveDir * (7.6 + diff.gkReflex * 4.0) * tempo;
        }
      }
    }

    if (gk.diveTimer > 0) {
      gk.z = clamp(gk.z + gk.vz * dt, -this.spec.goalWidth * 0.54, this.spec.goalWidth * 0.54);
      gk.vz *= 0.945;
    } else {
      const dx = desiredX - gk.x;
      const dz = desiredZ - gk.z;
      const rushBonus = isRushing ? 2.8 : 0;
      const maxSpd = (5.6 + diff.gkReflex * 2.1 + rushBonus) * tempo;
      gk.vx = clamp(dx * (isRushing ? 6.4 : 5.2), -maxSpd, maxSpd);
      gk.vz = clamp(dz * (isRushing ? 6.4 : 6.5), -maxSpd, maxSpd);
      gk.x += gk.vx * dt;
      gk.z += gk.vz * dt;
      // Dynamic ready / ground scoop / 1v1 rush-spread posture!
      const ownerOpp = this.ball.owner && this.ball.owner.team !== gk.team ? this.ball.owner : null;
      const dToThreat = ownerOpp ? Math.hypot(ownerOpp.x - gk.x, ownerOpp.z - gk.z) : 99;
      if (this.ball.owner === gk) {
        if (gk.gkAnim !== 'CATCH_LOW' && gk.gkAnim !== 'CATCH') {
          gk.gkAnim = this.ball.y < 0.78 ? 'CATCH_LOW' : 'CATCH';
          gk.gkAnimTimer = 0.48;
        }
      } else if ((isRushing && Math.abs(gk.x - goalX) > 2.2) || (dToThreat < 5.6 && Math.abs(gk.x - goalX) > 1.8)) {
        gk.gkAnim = 'RUSH_SPREAD';
        gk.gkAnimTimer = 0.25;
      } else if (isOwnSide && Math.abs(this.ball.x - goalX) < 24) {
        gk.gkAnim = 'READY';
      } else if (gk.gkAnimTimer <= 0) {
        gk.gkAnim = 'NONE';
      }
    }

    gk.yaw = lerpAngle(gk.yaw, Math.atan2(this.ball.x - gk.x, this.ball.z - gk.z), dt * 10);

    // GK holding ball distributes cleanly downfield after brief scoop/cradle pause
    if (this.ball.owner === gk && gk.touchCooldown <= 0) {
      const mate = this.players.find((pl) => pl.team === gk.team && !pl.isGK);
      if (mate) {
        gk.gkAnim = 'PUNT';
        gk.gkAnimTimer = 0.42;
        this.executePass(gk, 0.55, { x: gk.team === 'home' ? 1 : -1, z: 0, mag: 1 }, false, true);
      }
    }
  }

  private stepOutfieldAI(p: SimPlayer, dt: number, diff: DifficultyParams, tempo: number, _runDecision: boolean): void {
    const isHome = p.team === 'home';
    const attackDir = isHome ? 1 : -1;
    const hasBall = this.ball.owner === p;
    const isDesignatedReceiver = this.ball.inFlightPass && this.ball.intendedReceiver === p;
    const pers = p.personality;
    const tuning = getActivePatchTuning();
    const coach = isHome ? getCoachById(this.settings.coachId) : getCoachById('coach_highpress');

    // 1. If AI owns the ball, delegate to each player's dedicated AI Brain — EXCEPT never auto-pass/auto-shoot for human's home team!
    if (hasBall) {
      p.raiseHand = false;
      if (isHome) {
        // Human team strictly keeps manual ball-playing control: slow protective hold until user acts
        p.vx *= 0.85;
        p.vz *= 0.85;
        this.clampPlayerBounds(p);
        return;
      }
      const oppGoalX = isHome ? this.spec.halfL : -this.spec.halfL;
      const distGoal = Math.hypot(oppGoalX - p.x, p.z);

      // Alert commentary when away AI builds a dangerous attack inside our final third
      if (!isHome && p.x < -this.spec.halfL * 0.35 && performance.now() - this.lastDangerCommentaryTime > 8500) {
        this.lastDangerCommentaryTime = performance.now();
        this.commentator.say('AI_DANGER', p.profile.nameAr);
      }

      const isCounter = this.counterAttackTimer > 0 && this.counterAttackTeam === p.team;
      const nearestOpp = this.findNearestOpponent(p);
      const distNearestOpp = nearestOpp ? Math.hypot(nearestOpp.x - p.x, nearestOpp.z - p.z) : 99;
      const pressured = distNearestOpp < 6.4;
      const isInOwnHalf = isHome ? p.x < 0 : p.x > 0;
      const isWideZone = Math.abs(p.z) > this.spec.halfW * 0.42;
      const hasClearShotLane = !nearestOpp || distNearestOpp > 3.6;
      const scoreDiff = isHome ? this.stats.homeScore - this.stats.awayScore : this.stats.awayScore - this.stats.homeScore;

      const oppGK = this.players.find((pl) => pl.team !== p.team && pl.isGK);
      const gkOffLineDist = oppGK ? Math.abs(oppGoalX - oppGK.x) : 1.5;
      const ownGoalX = isHome ? -this.spec.halfL : this.spec.halfL;
      const ownGoalDist = Math.hypot(ownGoalX - p.x, p.z);

      const decision = evaluateRoleOnBallDecision(p.brain, {
        roleGroup: getPlayerRoleGroup(p.profile.position),
        position: p.profile.position,
        gkOffLineDist,
        ownGoalDist,
        distToGoal: distGoal,
        distNearestOpp,
        distNearestMate: 10,
        isPressured: pressured,
        isInOwnHalf,
        isCounterAttack: isCounter,
        isWideZone,
        staminaPct: p.stamina,
        scoreDiff,
        difficulty: this.settings.difficulty,
        hasClearShotLane,
      });

      if (decision) {
        if (decision.action === 'SHOOT_POWER' || decision.action === 'SHOOT_FINESSE') {
          this.executeShot(
            p,
            decision.power,
            { x: attackDir, z: decision.aimLateralOffset, mag: 0.82 },
            decision.action === 'SHOOT_FINESSE',
          );
          return;
        }
        if (decision.action === 'CROSS') {
          this.executePass(p, decision.power, { x: attackDir, z: -Math.sign(p.z || 1) * 0.85, mag: 0.88 }, false, true);
          return;
        }
        if (decision.action === 'PASS_THROUGH') {
          this.executePass(p, decision.power, { x: attackDir, z: decision.aimLateralOffset, mag: 0.78 }, true, false);
          return;
        }
        if (decision.action === 'PASS_SHORT') {
          const wantLong = Math.random() < (isCounter ? 0.30 : coach.longBallBias * 0.42);
          this.executePass(
            p,
            wantLong ? Math.max(0.76, decision.power) : decision.power,
            { x: attackDir, z: decision.aimLateralOffset, mag: 0.72 },
            false,
            wantLong,
          );
          return;
        }
      }

      // Otherwise drive directly toward goal (wingers cut inside on preferred foot or hug touchline based on AI brain)
      const cutIn = decision?.action === 'DRIBBLE_CUT_IN';
      const targetZ = cutIn
        ? -Math.sign(p.z || 1) * 2.5
        : pers.widthBias > 0.7 && Math.abs(p.x) < this.spec.halfL * 0.65
        ? Math.sign(p.homeNz || 1) * this.spec.halfW * 0.55
        : -p.z * 0.38;
      const dx = oppGoalX - p.x;
      const dz = targetZ - p.z;
      const d = Math.hypot(dx, dz) || 1;
      const spd = (5.7 + (p.profile.attrs.pac / 99) * 2.5) * tempo * (0.88 + diff.pressAggression * 0.14) * (isCounter ? 1.02 : 0.94);
      p.vx = THREE.MathUtils.lerp(p.vx, (dx / d) * spd, dt * 5.8);
      p.vz = THREE.MathUtils.lerp(p.vz, (dz / d) * spd, dt * 5.8);
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.targetYaw = Math.atan2(p.vx, p.vz);
      p.yaw = lerpAngle(p.yaw, p.targetYaw, dt * 10);
      this.clampPlayerBounds(p);
      return;
    }

    // 2. Tactical space understanding + coach-driven line shift + runs behind defenders + quick counter + long-shot defense!
    let tx = p.homeNx * this.spec.halfL;
    let tz = p.homeNz * this.spec.halfW;
    const teamHasBall = this.ball.owner?.team === p.team;
    const isLooseBall = !this.ball.owner;
    const homeTactic = isHome ? (this.settings.tacticStyle ?? 'BALANCED') : 'BALANCED';
    const isLegendAI = !isHome && this.settings.difficulty === 'LEGEND';
    const isHomeCounter =
      isHome &&
      (this.settings.tacticQuickCounter || homeTactic === 'COUNTER') &&
      this.counterAttackTimer > 0 &&
      this.counterAttackTeam === 'home';
    const runsBehindEnabled = !isHome || this.settings.tacticRunsBehind || homeTactic === 'COUNTER';
    const longShotDefEnabled = !isHome || this.settings.tacticLongShotDefense || homeTactic === 'HIGH_PRESS';
    const opps = this.players.filter((o) => o.team !== p.team);
    opps.sort((a, b) => (attackDir > 0 ? b.x - a.x : a.x - b.x));
    const secondLastOppX = opps[1] ? opps[1].x : attackDir * this.spec.halfL * 0.65;

    // Smart AI Offside Trap timers countdown
    if (isHome && this.aiOffsideTrapTimerHome > 0) this.aiOffsideTrapTimerHome = Math.max(0, this.aiOffsideTrapTimerHome - dt);
    if (!isHome && this.aiOffsideTrapTimerAway > 0) this.aiOffsideTrapTimerAway = Math.max(0, this.aiOffsideTrapTimerAway - dt);

    // Individual Player Brain off-ball habit offset (GOAL_POACHER / PLAYMAKER / PROLIFIC_WINGER / DESTROYER / BOX_TO_BOX!)
    const archOff = computeArchetypeOffBallOffset(
      p.profile.style,
      this.ball.x,
      this.ball.z,
      this.spec.halfL,
      this.spec.halfW,
      attackDir,
      teamHasBall,
      this.clockSeconds,
      p.slotIndex,
    );

    // Evaluate Smart Automatic Offside Trap when defending backline sees striker hovering near line!
    const isDefender = p.profile.position === 'CB' || p.profile.position === 'LB' || p.profile.position === 'RB';
    if (isDefender && !teamHasBall && !isLooseBall) {
      const ownHalfSign: -1 | 1 = isHome ? -1 : 1;
      const hoveringAttacker = opps.some((o) => !o.isGK && Math.abs(o.x - p.x) < 4.5 && (ownHalfSign === -1 ? o.x > p.x - 1.5 : o.x < p.x + 1.5));
      const ballFastForward = ownHalfSign === -1 ? this.ball.vx < -9.5 : this.ball.vx > 9.5;
      if (shouldTriggerSmartOffsideTrap(this.ball.x, ownHalfSign, p.x, hoveringAttacker, ballFastForward)) {
        if (isHome && this.aiOffsideTrapTimerHome <= 0) this.aiOffsideTrapTimerHome = 1.9;
        if (!isHome && this.aiOffsideTrapTimerAway <= 0) this.aiOffsideTrapTimerAway = 1.9;
      }
    }

    // Shift formation block organically with ball X/Z + coach, live tactic, mentality & SMART OFFSIDE TRAP surge!
    const smartTrapPush =
      !teamHasBall &&
      p.homeNx < -0.35 &&
      ((isHome && (this.offsideTrapTimer > 0 || this.aiOffsideTrapTimerHome > 0)) ||
        (!isHome && this.aiOffsideTrapTimerAway > 0))
        ? 11.2
        : 0;
    const mentalityShift = isHome
      ? this.tacticMentality === 'ATTACKING'
        ? 7.8
        : this.tacticMentality === 'DEFENSIVE'
        ? -6.8
        : 0
      : 0;
    const tacticLineShift =
      (homeTactic === 'HIGH_PRESS' ? 7.5 : homeTactic === 'COUNTER' ? -5.5 : homeTactic === 'TIKI_TAKA' ? 3.5 : 0) +
      mentalityShift +
      smartTrapPush +
      archOff.linePushBonus;
    const ballShiftX = this.ball.x * 0.46;
    const ballShiftZ = this.ball.z * (0.28 + (1 - pers.widthBias) * 0.12);
    const attackPush =
      (4.8 +
        pers.runFrequency * 5.8 +
        coach.forwardRunBonus * 0.55 +
        (isHomeCounter ? 9.5 : 0) +
        (homeTactic === 'HIGH_PRESS' ? 4.5 : 0) +
        (isHome && this.tacticMentality === 'ATTACKING' ? 5.2 : 0) +
        (isLegendAI ? 6.5 : 0)) *
      tuning.aiAttackAggression;
    tx = clamp(
      tx +
        archOff.dx +
        ballShiftX +
        attackDir * (coach.defensiveLineShift + tacticLineShift) +
        (teamHasBall ? attackDir * attackPush : -attackDir * (isLegendAI ? 1.5 : 3.8)),
      -this.spec.halfL + 5,
      this.spec.halfL - 5,
    );
    tz = clamp(tz + archOff.dz + ballShiftZ, -this.spec.halfW + 3.5, this.spec.halfW - 3.5);

    // Timed off-ball diagonal channel runs behind the defensive line for strikers/wingers!
    let callingForBall = false;
    const isRunnerRole =
      p.profile.style === 'GOAL_POACHER' ||
      p.profile.style === 'FOX_IN_BOX' ||
      p.profile.style === 'PROLIFIC_WINGER' ||
      p.profile.position === 'ST' ||
      p.profile.position === 'RW' ||
      p.profile.position === 'LW';
    if (teamHasBall && this.ball.owner !== p && (runsBehindEnabled || isHomeCounter) && (pers.runFrequency > 0.45 || isRunnerRole)) {
      const wave = Math.sin(this.clockSeconds * 0.13 + p.slotIndex * 1.9);
      const safeLine = secondLastOppX - attackDir * 0.85;
      if (isRunnerRole && (isHomeCounter || wave > -0.25)) {
        // Surge relentlessly into open channel right on the shoulder of the last defender
        const runX = safeLine - attackDir * 0.30;
        if (attackDir > 0 && runX > this.ball.x + 1.2) tx = Math.max(tx, runX);
        if (attackDir < 0 && runX < this.ball.x - 1.2) tx = Math.min(tx, runX);
        const zPull = p.profile.style === 'PROLIFIC_WINGER' ? Math.sign(p.homeNz || 1) * this.spec.halfW * 0.44 : p.homeNz * this.spec.halfW * 0.48;
        tz = THREE.MathUtils.lerp(tz, zPull, isHomeCounter ? 0.62 : 0.48);
      }

      // Strictly bend run to stay ONSIDE when approaching defensive line
      if (attackDir > 0 && tx > Math.max(0, safeLine)) tx = Math.max(0, safeLine);
      if (attackDir < 0 && tx < Math.min(0, safeLine)) tx = Math.min(0, safeLine);

      // Possession tactical support: nearby teammates pull closer into crisp passing triangles!
      if (this.ball.owner) {
        const carrierDist = Math.hypot(this.ball.owner.x - p.x, this.ball.owner.z - p.z);
        const isPossessionCoach = isHome && (this.settings.coachId === 'coach_possession' || homeTactic === 'TIKI_TAKA');
        const is11Mode = this.spec.mode === '11v11';
        const triRange = (isPossessionCoach || isLegendAI ? 32 : 25) + (is11Mode ? 5 : 0);
        if (!isRunnerRole && carrierDist < triRange) {
          const triDist = isPossessionCoach ? 5.2 + (p.slotIndex % 2) * 1.9 : Math.max(5.8, coach.supportSpacing * 0.94) + (is11Mode ? 1.0 : 0);
          const triAngleSign = p.z >= this.ball.owner.z ? 1 : -1;
          const behindBias = p.profile.position === 'CB' || p.profile.position === 'CDM' ? -0.46 : is11Mode ? 0.38 : 0.28;
          tx = clamp(this.ball.owner.x + attackDir * triDist * behindBias, -this.spec.halfL + 5, this.spec.halfL - 5);
          tz = clamp(this.ball.owner.z + triAngleSign * triDist, -this.spec.halfW + 3.5, this.spec.halfW - 3.5);
        } else if (isPossessionCoach && isRunnerRole && carrierDist > 20) {
          // Even attackers show slightly closer to feet under Possession play
          tx = THREE.MathUtils.lerp(tx, this.ball.owner.x + attackDir * 10, 0.38);
        }
      }

      // Raise hand calling for ball when open in attacking space!
      const nearestDef = this.findNearestOpponent(p);
      const isOpen = !nearestDef || Math.hypot(nearestDef.x - p.x, nearestDef.z - p.z) > 4.0;
      const aheadOfBall = attackDir * (p.x - this.ball.x) > 3.2;
      callingForBall = isOpen && aheadOfBall;
      if (callingForBall && isRunnerRole && Math.random() < 0.0025) {
        this.commentator.say('ATTACK_RUN', p.profile.nameAr);
      }
    }
    p.raiseHand = callingForBall;

    // Priority 0: One-Two Give-and-Go passer darts forward behind the defensive line!
    let isConfronting = false;
    if (teamHasBall && p.id === this.oneTwoRunnerId && this.oneTwoTimer > 0) {
      const safeLine = secondLastOppX - attackDir * 0.75;
      const runTargetX = clamp(p.x + attackDir * 16, -this.spec.halfL + 6, Math.max(0, safeLine));
      tx = attackDir > 0 ? Math.min(safeLine, Math.max(tx, runTargetX)) : Math.max(safeLine, Math.min(tx, runTargetX));
      callingForBall = true;
    } else if (isDesignatedReceiver) {
      // Priority 1: Pass receiver sprints directly along optimal intercept vector!
      const pred = this.predictBallIntercept(p);
      tx = pred.x;
      tz = pred.z;
    } else if (isLooseBall && this.isClosestChaser(p)) {
      // Priority 2: Closest outfield player on each team reacts instantly and sprints straight to loose/rebounded balls!
      isConfronting = true;
      const pred = this.predictBallIntercept(p);
      tx = pred.x;
      tz = pred.z;
    } else if (
      this.ball.inFlightPass &&
      this.ball.intendedReceiver &&
      this.ball.intendedReceiver.team !== p.team &&
      !teamHasBall
    ) {
      // Priority 2.5: Smart Pass-Lane Anticipation! Step directly onto the line between ball and intended receiver!
      const rx = this.ball.intendedReceiver.x;
      const rz = this.ball.intendedReceiver.z;
      const sx = rx - this.ball.x;
      const sz = rz - this.ball.z;
      const slen2 = sx * sx + sz * sz;
      const projT = slen2 > 0.5 ? clamp(((p.x - this.ball.x) * sx + (p.z - this.ball.z) * sz) / slen2, 0.12, 0.92) : 0.5;
      const laneX = this.ball.x + sx * projT;
      const laneZ = this.ball.z + sz * projT;
      const laneDist = Math.hypot(laneX - p.x, laneZ - p.z);
      const hasInterceptSkill = p.profile.skills.includes('INTERCEPTION');
      const maxAnticipate = (hasInterceptSkill ? 11.5 : 8.5) + (isLegendAI ? 3.5 : 0);
      if (laneDist < maxAnticipate && (this.isClosestChaser(p) || laneDist < 6.2)) {
        isConfronting = true;
        tx = laneX;
        tz = laneZ;
      }
    } else if (!teamHasBall) {
      // Priority 3: Aggressive Frontal Confrontation, Press, Cover, 2nd Defender & Long-Shot Blocking Defense!
      const ownGoalX = isHome ? -this.spec.halfL : this.spec.halfL;
      const ballDistOwnGoal = Math.hypot(this.ball.x - ownGoalX, this.ball.z);
      const opponentInLongShotZone = ballDistOwnGoal > 18 && ballDistOwnGoal < 38 && Math.abs(this.ball.z) < 18;
      const myDistBall = Math.hypot(this.ball.x - p.x, this.ball.z - p.z);
      const isChaser = this.isClosestChaser(p);
      const isCover = !isChaser && this.isSecondClosestChaser(p);
      const carrier = this.ball.owner;
      const isCarrierNearBox = Boolean(carrier && Math.hypot(carrier.x - ownGoalX, carrier.z) < 25);
      const secondDefTrigger =
        isCover &&
        shouldTriggerSmartDoublePress(
          ballDistOwnGoal,
          Math.abs(this.ball.z),
          this.spec.halfW,
          isCarrierNearBox,
          isLegendAI,
          isHome && this.isSecondDefHeld(),
        );
      const pressScore = computeDefenderPressScore(p.brain, myDistBall, ballDistOwnGoal, this.settings.difficulty);
      const pressRadius =
        24 +
        coach.pressRadiusBonus +
        (homeTactic === 'HIGH_PRESS' ? 14 : homeTactic === 'COUNTER' ? -5 : 0) +
        (isLegendAI ? 26 : 0) +
        (longShotDefEnabled && opponentInLongShotZone ? 10 : 0) +
        (diff.pressAggression * 0.65 + pers.pressTendency * 0.6) * 18;

      if ((isChaser || secondDefTrigger) && (isChaser || secondDefTrigger || myDistBall < pressRadius || pressScore > 12 || isLegendAI)) {
        isConfronting = true;
        if (carrier) {
          // Step directly onto the goal-side confrontation line right in front of the ball carrier!
          const gx = ownGoalX - carrier.x;
          const gz = -carrier.z;
          const gLen = Math.hypot(gx, gz) || 1;
          const jockeyDist = isLegendAI ? 0.35 : myDistBall > 4.2 ? 0.55 : 1.45;
          tx = carrier.x + (gx / gLen) * jockeyDist;
          tz = carrier.z + (gz / gLen) * jockeyDist;
          // Clamp close when very tight so defender initiates physical tackle cleanly
          if (myDistBall < (isLegendAI ? 4.4 : 2.9)) {
            tx = carrier.x + carrier.vx * (isLegendAI ? 0.16 : 0);
            tz = carrier.z + carrier.vz * (isLegendAI ? 0.16 : 0);
          }
        } else if (longShotDefEnabled && opponentInLongShotZone) {
          tx = THREE.MathUtils.lerp(this.ball.x, ownGoalX, 0.14);
          tz = THREE.MathUtils.lerp(this.ball.z, 0, 0.10);
        } else {
          tx = this.ball.x;
          tz = this.ball.z;
        }
      } else if (isCover && (myDistBall < pressRadius + 14 || isLegendAI)) {
        isConfronting = true;
        // Cover defender drops directly onto the shooting/passing lane between the ball and the goalmouth!
        const blockFactor = isLegendAI ? 0.22 : longShotDefEnabled && opponentInLongShotZone ? 0.34 : 0.24;
        tx = THREE.MathUtils.lerp(this.ball.x, ownGoalX, blockFactor);
        tz = THREE.MathUtils.lerp(this.ball.z, 0, longShotDefEnabled && opponentInLongShotZone ? 0.30 : 0.22);
      }
    }

    const dx = tx - p.x;
    const dz = tz - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.45) {
      const pac = 0.82 + (p.profile.attrs.pac / 99) * 0.28;
      const legendBoost = isLegendAI ? 1.18 : 1.0;
      const urgency = (isDesignatedReceiver
        ? 1.18
        : isConfronting
        ? isLegendAI ? 1.26 : 1.17
        : isHomeCounter
        ? 1.17
        : callingForBall
        ? 1.08
        : dist > 10
        ? 0.99
        : 0.82) * legendBoost;
      const maxSpd = 7.3 * pac * urgency * tempo;
      const spd = Math.min(maxSpd, dist * (isLegendAI ? 4.0 : 3.2));
      p.vx = THREE.MathUtils.lerp(p.vx, (dx / dist) * spd, dt * (isLegendAI ? 9.8 : 7.2));
      p.vz = THREE.MathUtils.lerp(p.vz, (dz / dist) * spd, dt * (isLegendAI ? 9.8 : 7.2));
      p.targetYaw = Math.atan2(p.vx, p.vz);
    } else {
      p.vx *= 0.84;
      p.vz *= 0.84;
      p.targetYaw = Math.atan2(this.ball.x - p.x, this.ball.z - p.z);
    }

    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.yaw = lerpAngle(p.yaw, p.targetYaw, dt * 10);
    this.clampPlayerBounds(p);
  }

  private isClosestChaser(p: SimPlayer): boolean {
    const myD = Math.hypot(this.ball.x - p.x, this.ball.z - p.z);
    for (const mate of this.players) {
      if (mate.team !== p.team || mate === p || mate.isGK || mate.sentOff) continue;
      if (Math.hypot(this.ball.x - mate.x, this.ball.z - mate.z) + 0.25 < myD) return false;
    }
    return true;
  }

  private isSecondClosestChaser(p: SimPlayer): boolean {
    const myD = Math.hypot(this.ball.x - p.x, this.ball.z - p.z);
    let closerCount = 0;
    for (const mate of this.players) {
      if (mate.team !== p.team || mate === p || mate.isGK || mate.sentOff) continue;
      if (Math.hypot(this.ball.x - mate.x, this.ball.z - mate.z) + 0.25 < myD) closerCount++;
    }
    return closerCount === 1;
  }

  private findNearestOpponent(p: SimPlayer): SimPlayer | null {
    let best: SimPlayer | null = null;
    let bestD = Infinity;
    for (const o of this.players) {
      if (o.team === p.team) continue;
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    }
    return best;
  }

  private switchActivePlayer(): void {
    const candidates = this.players.filter((p) => p.team === 'home' && !p.isGK && p !== this.activeHumanPlayer);
    if (candidates.length === 0) return;
    candidates.sort((a, b) => Math.hypot(a.x - this.ball.x, a.z - this.ball.z) - Math.hypot(b.x - this.ball.x, b.z - this.ball.z));
    this.activeHumanPlayer = candidates[0];
  }

  private autoSwitchToClosestDefender(): void {
    const candidates = this.players.filter((p) => p.team === 'home' && !p.isGK && !p.sentOff);
    candidates.sort((a, b) => Math.hypot(a.x - this.ball.x, a.z - this.ball.z) - Math.hypot(b.x - this.ball.x, b.z - this.ball.z));
    const best = candidates[0];
    if (!best) return;
    if (!this.activeHumanPlayer) {
      this.activeHumanPlayer = best;
      return;
    }
    const curD = Math.hypot(this.activeHumanPlayer.x - this.ball.x, this.activeHumanPlayer.z - this.ball.z);
    const bestD = Math.hypot(best.x - this.ball.x, best.z - this.ball.z);
    if (bestD + 1.15 < curD) {
      this.activeHumanPlayer = best;
    }
  }

  private resolvePlayerSeparation(): void {
    const minDist = 1.14;
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        if (a.sentOff || b.sentOff) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.001 && d < minDist) {
          const nx = dx / d;
          const nz = dz / d;
          const overlap = minDist - d;
          const isOpponents = a.team !== b.team;
          if (isOpponents) {
            // Real Physical Body Contact / Shoulder-to-Shoulder battle weighted by Strength + Balance + Speed!
            const nearBall = Math.hypot((a.x + b.x) * 0.5 - this.ball.x, (a.z + b.z) * 0.5 - this.ball.z) < 4.5;
            const powA = a.profile.attrs.phy * 0.72 + a.profile.attrs.dri * 0.18 + Math.hypot(a.vx, a.vz) * 2.2;
            const powB = b.profile.attrs.phy * 0.72 + b.profile.attrs.dri * 0.18 + Math.hypot(b.vx, b.vz) * 2.2;
            const total = Math.max(1, powA + powB);
            const pushA = overlap * (powB / total) * (nearBall ? 1.18 : 1.0);
            const pushB = overlap * (powA / total) * (nearBall ? 1.18 : 1.0);
            a.x -= nx * pushA;
            a.z -= nz * pushA;
            b.x += nx * pushB;
            b.z += nz * pushB;

            if (nearBall && overlap > 0.06) {
              const side = nx * Math.cos(a.yaw) - nz * Math.sin(a.yaw) >= 0 ? 1 : -1;
              a.contactLeanTimer = 0.28;
              a.contactLeanDir = side;
              b.contactLeanTimer = 0.28;
              b.contactLeanDir = -side;
              // Velocity knockback proportional to strength deficit
              const diffPow = (powA - powB) / total;
              a.vx -= nx * Math.max(0.25, 0.9 - diffPow * 1.4);
              a.vz -= nz * Math.max(0.25, 0.9 - diffPow * 1.4);
              b.vx += nx * Math.max(0.25, 0.9 + diffPow * 1.4);
              b.vz += nz * Math.max(0.25, 0.9 + diffPow * 1.4);
              // Noticeably stronger challenger briefly staggers lighter opponent!
              if (powA > powB + 14 && b.staggerTimer <= 0) {
                b.staggerTimer = 0.26;
                b.stamina = Math.max(0, b.stamina - 1.2);
              } else if (powB > powA + 14 && a.staggerTimer <= 0) {
                a.staggerTimer = 0.26;
                a.stamina = Math.max(0, a.stamina - 1.2);
              }
              if (this.contactSfxCooldown <= 0) {
                this.contactSfxCooldown = 0.34;
                this.spawnBurst((a.x + b.x) * 0.5, 0.22, (a.z + b.z) * 0.5, 4, 0xd6d3d1, 2.8, 1.4, 0.26, 0.6);
                this.audio.playTackle();
              }
            }
          } else {
            const push = overlap * 0.5;
            a.x -= nx * push;
            a.z -= nz * push;
            b.x += nx * push;
            b.z += nz * push;
          }
        }
      }
    }
  }

  private handleBallControlAndTackles(_dt: number, diff: DifficultyParams): void {
    // Real aerial header / volley contest & GK cross claim for corners and high crosses!
    if (this.ball.inFlightPass && (this.cornerActiveFlight || this.ball.y > 1.2) && this.ball.y <= 3.15 && !this.ball.owner) {
      const inBox = Math.abs(this.ball.x) > this.spec.halfL - this.spec.penAreaLength - 2.0 && Math.abs(this.ball.z) < this.spec.penAreaWidth * 0.54;
      if (inBox) {
        const contenders = this.players.filter((pl) => {
          if (pl.sentOff || pl.touchCooldown > 0 || pl.stunTimer > 0) return false;
          const dist = Math.hypot(this.ball.x - pl.x, this.ball.z - pl.z);
          if (pl.isGK) {
            return dist < 1.9 && this.ball.y <= this.spec.goalHeight + 0.45 && Math.abs(this.ball.x) > this.spec.halfL - 7.5;
          }
          return dist < (this.cornerActiveFlight ? 1.85 : 1.55) && this.ball.y >= 1.15 && this.ball.y <= 2.95;
        });

        if (contenders.length > 0) {
          // Pick winner using aerial ability (height + physical + AERIAL_SUPERIORITY + GK claim bonus)
          contenders.sort((a, b) => {
            const score = (pl: SimPlayer) => {
              const dist = Math.hypot(this.ball.x - pl.x, this.ball.z - pl.z);
              const aerialSkill = pl.profile.skills.includes('AERIAL_SUPERIORITY') ? 22 : 0;
              const gkBonus = pl.isGK && Math.abs(this.ball.x) > this.spec.halfL - 5.2 ? 18 : 0;
              return pl.profile.heightCm * 0.5 + pl.profile.attrs.phy * 0.6 + aerialSkill + gkBonus - dist * 16 + Math.random() * 14;
            };
            return score(b) - score(a);
          });

          const winner = contenders[0];
          const oppGoalX = winner.team === 'home' ? this.spec.halfL : -this.spec.halfL;
          const attackingBall = Math.sign(oppGoalX) === Math.sign(this.ball.x);

          // Trigger visual jump header animation on all nearby jumpers
          for (const c of contenders.slice(0, 3)) {
            if (!c.isGK) c.headerTimer = 0.44;
          }

          if (winner.isGK) {
            // Keeper comes out and punches/catches the cross!
            const clearDir = winner.team === 'home' ? 1 : -1;
            this.ball.vx = clearDir * (13 + Math.random() * 5);
            this.ball.vz = (Math.random() - 0.5) * 14;
            this.ball.vy = 4.6 + Math.random() * 1.8;
            this.ball.lastTouchTeam = winner.team;
            this.ball.lastTouchPlayer = winner;
            this.ball.inFlightPass = false;
            this.ball.intendedReceiver = null;
            this.cornerActiveFlight = false;
            winner.diveTimer = 0.35;
            winner.gkAnim = 'PUNCH';
            winner.gkAnimTimer = 0.48;
            winner.touchCooldown = 0.38;
            this.commentator.say('BIG_SAVE', winner.profile.nameAr);
            this.audio.playKick(0.5);
            return;
          }

          if (attackingBall) {
            // Powerful directed header toward the corners of the goal!
            const aimZ = (Math.random() < 0.5 ? -1 : 1) * this.spec.goalWidth * (0.24 + Math.random() * 0.16);
            const tx = oppGoalX - this.ball.x;
            const tz = aimZ - this.ball.z;
            const d = Math.hypot(tx, tz) || 1;
            const hdrPower = 18.5 + (winner.profile.attrs.phy / 99) * 6.5 + (winner.profile.skills.includes('AERIAL_SUPERIORITY') ? 2.8 : 0);
            this.ball.vx = (tx / d) * hdrPower;
            this.ball.vz = (tz / d) * hdrPower;
            this.ball.vy = clamp(1.2 - (this.ball.y - 2.0) * 1.4 + (Math.random() - 0.5) * 1.6, -1.2, 3.0);
            this.ball.spinY = 0;
            this.ball.topspin = 3.2;
            this.ball.lastTouchTeam = winner.team;
            this.ball.lastTouchPlayer = winner;
            this.ball.lastShotBy = winner;
            this.ball.inFlightPass = false;
            this.ball.intendedReceiver = null;
            this.cornerActiveFlight = false;
            winner.touchCooldown = 0.36;
            if (winner.team === 'home') {
              this.stats.homeShots++;
              this.stats.homeOnTarget++;
            } else {
              this.stats.awayShots++;
              this.stats.awayOnTarget++;
            }
            this.lastShotKmh = Math.round(hdrPower * 3.6);
            this.goalShake = Math.max(this.goalShake, 0.36);
            this.ballTrailColor = 0x22d3ee;
            this.hitstopTimer = 0.028;
            this.spawnBurst(this.ball.x, this.ball.y, this.ball.z, 7, 0xfef08a, 5.2, 2.8, 0.38, 0.85);
            this.activeSkillLabel =
              this.settings.language === 'ar'
                ? `رأسية! ${this.lastShotKmh} كم/س`
                : `HEADER! ${this.lastShotKmh} km/h`;
            this.activeSkillTimer = 0.9;
            this.commentator.say('SHOT', winner.profile.nameAr);
            this.audio.playKick(0.62);
            this.audio.setCrowdExcitement(0.92);
            return;
          } else {
            // Defender wins aerial duel and clears ball away from the danger zone!
            const clearDir = winner.team === 'home' ? 1 : -1;
            this.ball.vx = clearDir * (14.5 + Math.random() * 6);
            this.ball.vz = (this.ball.z >= 0 ? 1 : -1) * (5 + Math.random() * 7);
            this.ball.vy = 5.0 + Math.random() * 2.2;
            this.ball.lastTouchTeam = winner.team;
            this.ball.lastTouchPlayer = winner;
            this.ball.inFlightPass = false;
            this.ball.intendedReceiver = null;
            this.cornerActiveFlight = false;
            winner.touchCooldown = 0.32;
            if (winner.team === 'home') this.stats.homeTackles++;
            else this.stats.awayTackles++;
            this.audio.playKick(0.54);
            return;
          }
        }
      }
    }

    if (this.ball.y > 1.85) return; // Ball too high to trap with feet

    const carrier = this.ball.owner;
    if (carrier) {
      // Check interceptions / tackles by opponents
      for (const opp of this.players) {
        if (opp.sentOff || opp.team === carrier.team || opp.touchCooldown > 0 || opp.stunTimer > 0) continue;
        const d = Math.hypot(opp.x - carrier.x, opp.z - carrier.z);
        const hasIntercept = opp.profile.skills.includes('INTERCEPTION');
        const hasSlideSkill = opp.profile.skills.includes('SLIDING_TACKLE');
        const defStatReach = ((opp.profile.attrs.def - 60) / 100) * 0.28;
        const isHumanMatchUp = opp === this.activeHumanPlayer && this.isSecondDefHeld();
        const reach = opp.slideTimer > 0
          ? 1.78 + (hasSlideSkill ? 0.26 : 0) + defStatReach * 0.5
          : opp.isGK
          ? 1.72
          : 1.2 + (hasIntercept ? 0.26 : 0) + (isHumanMatchUp ? 0.36 : 0) + defStatReach;
        if (d < reach) {
          // Reckless slide tackle far from ball triggers foul / yellow card / penalty!
          const distBall = Math.hypot(opp.x - this.ball.x, opp.z - this.ball.z);
          if (opp.slideTimer > 0 && distBall > (hasSlideSkill ? 1.62 : 1.35) && Math.random() < (hasSlideSkill ? 0.28 : 0.42)) {
            carrier.staggerTimer = 0.65;
            this.triggerFoul(opp, carrier, Math.random() < 0.56);
            return;
          }

          const phyBonus = (opp.profile.attrs.phy - carrier.profile.attrs.phy) / 220;
          const defBonus = (opp.profile.attrs.def - carrier.profile.attrs.dri) / 260;
          const skillBonus = (hasIntercept ? 0.14 : 0) + (opp.slideTimer > 0 && hasSlideSkill ? 0.10 : 0) + (isHumanMatchUp ? 0.22 : 0);
          const stealChance = opp.slideTimer > 0 ? clamp(0.84 + skillBonus, 0.72, 0.96) : opp.isGK ? 0.94 : clamp(0.38 + diff.pressAggression * 0.25 + phyBonus + defBonus + skillBonus, 0.20, 0.92);
          if (Math.random() < stealChance || opp.isGK) {
            if (!opp.isGK) {
              if (opp.team === 'home') this.stats.homeTackles++;
              else this.stats.awayTackles++;
              if (opp.slideTimer <= 0) {
                opp.standingTackleTimer = 0.28;
                opp.targetYaw = Math.atan2(carrier.x - opp.x, carrier.z - opp.z);
                if (opp.team === 'home') {
                  this.commentator.say('STANDING_TACKLE', opp.profile.nameAr);
                }
              } else if (opp.team === 'home') {
                this.commentator.say('SLIDE_MASTER', opp.profile.nameAr);
              }
            }
            carrier.stunTimer = 0.26;
            carrier.staggerTimer = 0.32;
            carrier.touchCooldown = 0.45;
            opp.touchCooldown = 0.16;
            this.ball.owner = opp;
            this.ball.lastTouchTeam = opp.team;
            this.ball.lastTouchPlayer = opp;
            this.ball.inFlightPass = false;
            this.ball.intendedReceiver = null;
            this.cornerActiveFlight = false;
            this.lastOffsideSnapshot = null;
            // Trigger Quick Counter-Attack surge immediately upon winning possession!
            if ((opp.team === 'home' && this.settings.tacticQuickCounter) || opp.team === 'away') {
              this.counterAttackTimer = 5.0;
              this.counterAttackTeam = opp.team;
            }
            this.audio.playTackle();
            if (opp.team === 'home' && !opp.isGK) this.activeHumanPlayer = opp;
            break;
          }
        }
      }
      return;
    }

    // Free ball pickup / GK save / Law 11 Offside enforcement / Cushioned Long-Ball Trap
    const tuning = getActivePatchTuning();
    for (const p of this.players) {
      if (p.touchCooldown > 0 || p.stunTimer > 0) continue;
      const d = Math.hypot(this.ball.x - p.x, this.ball.z - p.z);
      const isReceiver = this.ball.inFlightPass && this.ball.intendedReceiver === p;
      const isAerialPass = this.ball.inFlightPass && (isReceiver || this.ball.y > 0.7);
      const isHumanMatchUp = p === this.activeHumanPlayer && this.isSecondDefHeld();
      const reach = p.isGK
        ? p.diveTimer > 0
          ? 2.08
          : 1.64
        : isReceiver
        ? 1.62
        : isAerialPass
        ? 1.38
        : isHumanMatchUp
        ? 1.44
        : 1.12;
      const heightOk = p.isGK ? this.ball.y <= this.spec.goalHeight + 0.22 : isAerialPass ? this.ball.y <= 1.62 : this.ball.y <= 1.28;
      if (d < reach && heightOk) {
        // Check offside before completing reception!
        if (
          this.lastOffsideSnapshot &&
          this.lastOffsideSnapshot.source === 'OPEN_PLAY' &&
          this.lastOffsideSnapshot.passerTeam === p.team &&
          this.lastOffsideSnapshot.flaggedPlayerIds.has(p.id)
        ) {
          this.lastOffsideSnapshot = null;
          this.triggerOffsideCall(p.team, p.x, p.z);
          return;
        }

        const ballSpeed = Math.hypot(this.ball.vx, this.ball.vz);
        if (p.isGK && ballSpeed > 15) {
          // Position-aware & strong long-range GK save model!
          const goalX = p.team === 'home' ? -this.spec.halfL : this.spec.halfL;
          const timeToGoal = Math.abs(this.ball.vx) > 0.6 ? Math.max(0, (goalX - this.ball.x) / this.ball.vx) : 0;
          const hitZ = clamp(this.ball.z + this.ball.vz * timeToGoal, -this.spec.goalWidth * 0.6, this.spec.goalWidth * 0.6);
          const hitY = clamp(this.ball.y + this.ball.vy * timeToGoal - 9.25 * timeToGoal * timeToGoal, 0, this.spec.goalHeight + 0.5);

          // How well-positioned is the goalkeeper relative to the predicted shot crossing point?
          const posError = Math.hypot(p.z - hitZ, (1.2 - hitY) * 0.42);
          const posBonus = posError < 1.0 ? 0.24 : posError < 1.85 ? 0.08 : -Math.min(0.36, (posError - 1.85) * 0.16);

          // Distance from shooter: keepers react strongly to long-range strikes when positioned well!
          const shotDist = this.ball.lastShotBy
            ? Math.hypot(goalX - this.ball.lastShotBy.x, this.ball.lastShotBy.z)
            : 14;
          const longShotBonus = shotDist > 24 ? 0.28 : shotDist > 18 ? 0.20 : shotDist > 13 ? 0.08 : 0;

          const maxGoalZ = this.spec.goalWidth * 0.5;
          const isCornerShot = Math.abs(hitZ) > maxGoalZ * 0.68;
          const isHighShot = hitY > this.spec.goalHeight * 0.68;
          const isThunderbolt = ballSpeed > 30;
          const saveProb = clamp(
            0.36 +
              posBonus * 0.85 +
              longShotBonus * 0.72 +
              diff.gkReflex * 0.16 +
              ((p.profile.ovr ?? 82) - 80) * 0.007 -
              (isThunderbolt ? 0.26 : 0) -
              (isCornerShot ? 0.22 : 0) -
              (isHighShot ? 0.14 : 0) -
              (shotDist < 11 ? 0.16 : 0),
            0.08,
            this.liveGkSaveCap,
          );
          if (Math.random() > saveProb) {
            // Beats the keeper fairly when placed in corners, close range, or thunderbolt power!
            p.touchCooldown = 0.45;
            p.diveTimer = 0.50;
            p.diveDir = hitZ >= p.z ? 1 : -1;
            p.gkAnim = hitY > 1.25 ? 'DIVE_HIGH' : 'DIVE_LOW';
            p.gkAnimTimer = 0.50;
            continue;
          }
          // Dramatic GK diving parry save!
          const awayDir = p.team === 'home' ? 1 : -1;
          this.ball.vx = awayDir * (5.5 + Math.random() * 4.5);
          this.ball.vz = (p.z < hitZ ? -1 : 1) * (4.5 + Math.random() * 4.0);
          this.ball.vy = 3.2;
          this.ball.lastTouchTeam = p.team;
          this.lastOffsideSnapshot = null;
          p.touchCooldown = 0.34;
          p.diveTimer = 0.42;
          p.diveDir = hitZ >= p.z ? 1 : -1;
          if (p.team === 'home') this.stats.homeSaves++;
          else {
            this.stats.awaySaves++;
            if (this.matchContext === 'TRAINING' && this.trainingShotActive && this.trainingDrill !== 'FREE_PLAY') {
              this.trainingStats.saved++;
              this.trainingStats.streak = 0;
              this.trainingShotActive = false;
              this.trainingResetTimer = 1.35;
              this.emitSnapshot();
            }
          }
          this.recordHighlight('SAVE', p.team, p, 'Spectacular Goalkeeper Save!', 'تصدي رائع من الحارس!');
          this.commentator.say('BIG_SAVE', p.profile.nameAr);
          this.audio.playKick(0.45);
          this.audio.setCrowdExcitement(0.95);
          return;
        }

        // Long-shot blocking deflection by stepping defenders!
        if (!p.isGK && !this.ball.inFlightPass && this.ball.lastShotBy && this.ball.lastShotBy.team !== p.team && ballSpeed > 19) {
          const defOk = p.team === 'home' ? this.settings.tacticLongShotDefense : true;
          if (defOk) {
            const awayDir = p.team === 'home' ? 1 : -1;
            this.ball.vx = awayDir * (5.0 + Math.random() * 5.0);
            this.ball.vz = (Math.random() - 0.5) * 8.5;
            this.ball.vy = 2.6 + Math.random() * 2.2;
            this.ball.lastTouchTeam = p.team;
            this.ball.lastShotBy = null;
            p.touchCooldown = 0.25;
            if (p.team === 'home' && this.settings.tacticQuickCounter) {
              this.counterAttackTimer = 4.5;
              this.counterAttackTeam = 'home';
            }
            this.audio.playTackle();
            return;
          }
        }

        // Sticky cushioned first touch trap scaled by player DRI (intended pass receivers cushion extra cleanly!)
        const isIntended = this.ball.inFlightPass && this.ball.intendedReceiver === p;
        const dri = p.profile.attrs.dri / 99;
        const cushion = isIntended
          ? 0.94
          : clamp(tuning.firstTouchCushion * (0.76 + dri * 0.24), 0.42, 0.96);
        const caughtY = this.ball.y;
        this.ball.owner = p;
        if (this.ball.lastTouchTeam !== p.team && ((p.team === 'home' && this.settings.tacticQuickCounter) || p.team === 'away')) {
          this.counterAttackTimer = 5.0;
          this.counterAttackTeam = p.team;
        }
        this.ball.lastTouchTeam = p.team;
        this.ball.lastTouchPlayer = p;
        this.ball.inFlightPass = false;
        this.ball.intendedReceiver = null;
        this.cornerActiveFlight = false;
        this.ball.passLockTimer = 0;
        this.ball.vx = p.vx * (1 - cushion) + this.ball.vx * (1 - cushion) * 0.28;
        this.ball.vz = p.vz * (1 - cushion) + this.ball.vz * (1 - cushion) * 0.28;
        this.ball.vy = 0;
        this.ball.y = BALL_RADIUS;
        this.ball.spinY = 0;
        this.ball.topspin = 0;
        this.lastOffsideSnapshot = null;
        if (p.isGK) {
          // Dedicated Ground-Scoop pickup animation when grabbing a low/rolling ball off the turf!
          p.gkAnim = caughtY < 0.78 ? 'CATCH_LOW' : 'CATCH';
          p.gkAnimTimer = 0.56;
          p.touchCooldown = 0.42;
          this.audio.playKick(0.2);
        } else {
          p.touchCooldown = isIntended ? 0.06 : 0.1;
          if (isAerialPass && ballSpeed > 12) {
            this.audio.playKick(0.18);
          }
        }
        if (p.team === 'home' && !p.isGK) {
          this.activeHumanPlayer = p;
        }
        return;
      }
    }
  }

  private stepBallPhysics(dt: number): void {
    const b = this.ball;
    if (b.owner) {
      // Stride-synced close-control dribbling vs sprint knock-ahead (BALL_RADIUS stays 0.18!)
      const ownerSpd = Math.hypot(b.owner.vx, b.owner.vz);
      const driFactor = b.owner.profile.attrs.dri / 99;
      const isSprinting = ownerSpd > 8.6;
      const strideTap = Math.max(0, Math.sin(b.owner.animPhase * 2)) * (isSprinting ? 0.24 : 0.08);
      const baseLead = isSprinting ? BALL_RADIUS + 0.72 - driFactor * 0.10 : BALL_RADIUS + 0.46 - driFactor * 0.06;
      const leadDist = baseLead + strideTap;
      const targetX = b.owner.x + Math.sin(b.owner.yaw) * leadDist;
      const targetZ = b.owner.z + Math.cos(b.owner.yaw) * leadDist;
      // Frame-rate-independent ultra-smooth ball tether so dribbling feels silk-smooth at any FPS
      const tetherRate = isSprinting ? 19 + driFactor * 8 : 26 + driFactor * 10;
      const tether = 1 - Math.exp(-tetherRate * dt);
      b.x = THREE.MathUtils.lerp(b.x, targetX, tether);
      b.z = THREE.MathUtils.lerp(b.z, targetZ, tether);
      b.y = BALL_RADIUS;
      b.vx = b.owner.vx;
      b.vz = b.owner.vz;
      b.vy = 0;

      // Roll ball quaternion visually with stride velocity
      b.spinX += (ownerSpd / BALL_RADIUS) * dt * Math.cos(b.owner.yaw);
      b.spinZ -= (ownerSpd / BALL_RADIUS) * dt * Math.sin(b.owner.yaw);
      return;
    }

    // Realistic free ballistic physics: Gravity + Quadratic Air Drag (v²) + 3D Magnus Effect!
    const g = -18.5;
    b.vy += g * dt;

    // Quadratic aerodynamic drag proportional to speed²
    const vMag = Math.hypot(b.vx, b.vy, b.vz);
    if (vMag > 0.2) {
      const dragAccel = Math.min(0.45, 0.011 * vMag);
      const dragScale = Math.max(0.85, 1 - dragAccel * dt);
      b.vx *= dragScale;
      b.vy *= dragScale;
      b.vz *= dragScale;
    }

    // 3D Magnus Force: Sideways curl (spinY) + vertical dip/check (topspin)
    if (Math.abs(b.spinY) > 0.1) {
      const magnusSide = b.spinY * 0.155;
      const perpX = -b.vz * magnusSide * dt;
      const perpZ = b.vx * magnusSide * dt;
      b.vx += perpX * 0.28;
      b.vz += perpZ * 0.28;
      b.spinY *= 0.986;
    }
    if (Math.abs(b.topspin) > 0.1 && b.y > BALL_RADIUS + 0.08) {
      // Positive topspin dips the ball down; negative backspin lifts/floats it!
      const hSpd = Math.hypot(b.vx, b.vz);
      b.vy -= b.topspin * Math.min(1.4, hSpd / 20) * 1.15 * dt;
      b.topspin *= 0.988;
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;

    // Visual roll spin synced to linear travel
    b.spinX += (b.vz / BALL_RADIUS) * dt;
    b.spinZ -= (b.vx / BALL_RADIUS) * dt;

    // Ground bounce with spin-coupled tangential grip & weather turf response (rain skid / snow drag / night skip)
    if (b.y < BALL_RADIUS) {
      b.y = BALL_RADIUS;
      const isNight = this.settings.weather === 'NIGHT';
      const isRain = this.settings.weather === 'RAIN';
      const isSnow = this.settings.weather === 'SNOW';
      if (Math.abs(b.vy) > 1.25) {
        b.vy = -b.vy * (isRain ? 0.69 : isNight ? 0.65 : isSnow ? 0.52 : 0.60);
        // Topspin accelerates forward on turf contact; backspin checks up!
        const hLen = Math.hypot(b.vx, b.vz) || 1;
        const gripKick = b.topspin * (isRain ? 0.44 : isSnow ? 0.26 : 0.35);
        b.vx += (b.vx / hLen) * gripKick;
        b.vz += (b.vz / hLen) * gripKick;
        b.topspin *= 0.55;
        this.audio.playBounce(clamp(Math.abs(b.vy) / 14, 0.15, 0.9));
      } else {
        b.vy = 0;
        const rollRetain = isRain ? 0.982 : isNight ? 0.976 : isSnow ? 0.954 : 0.968;
        b.vx *= rollRetain;
        b.vz *= rollRetain;
        b.topspin *= 0.8;
      }
    }

    // Goalposts & Crossbar exact collision checks (restitution = 0.84 + metallic clang)
    const hw = this.spec.goalWidth / 2;
    const gh = this.spec.goalHeight;
    for (const side of [-1, 1] as const) {
      const gx = side * this.spec.halfL;
      // Left & Right Vertical Posts
      for (const pz of [-hw, hw]) {
        const dx = b.x - gx;
        const dz = b.z - pz;
        const d = Math.hypot(dx, dz);
        const minR = BALL_RADIUS + 0.09;
        if (d < minR && b.y <= gh + BALL_RADIUS) {
          const nx = dx / (d || 1);
          const nz = dz / (d || 1);
          b.x = gx + nx * minR;
          b.z = pz + nz * minR;
          const dot = b.vx * nx + b.vz * nz;
          b.vx = (b.vx - 2 * dot * nx) * 0.84;
          b.vz = (b.vz - 2 * dot * nz) * 0.84;
          this.goalShake = Math.max(this.goalShake, 0.52);
          this.hitstopTimer = 0.044;
          this.spawnBurst(gx, b.y, pz, 12, 0xfef08a, 7.2, 4.2, 0.55, 1.0);
          this.activeSkillLabel = this.settings.language === 'ar' ? 'في القائم!' : 'OFF THE POST!';
          this.activeSkillTimer = 1.0;
          this.recordHighlight('POST_HIT', this.ball.lastTouchTeam, this.ball.lastShotBy, 'Struck the Post!', 'تسديدة في القائم!');
          this.commentator.say(this.arcade.woodworkHits >= 1 ? 'WOODWORK_TWICE' : 'POST_HIT');
          this.arcade.woodworkHits++;
          this.audio.playPostClang();
          this.audio.playCrowdGasp();
        }
      }
      // Horizontal Crossbar
      const dxBar = b.x - gx;
      const dyBar = b.y - gh;
      const dBar = Math.hypot(dxBar, dyBar);
      if (dBar < BALL_RADIUS + 0.09 && Math.abs(b.z) <= hw) {
        const nx = dxBar / (dBar || 1);
        const ny = dyBar / (dBar || 1);
        b.x = gx + nx * (BALL_RADIUS + 0.09);
        b.y = gh + ny * (BALL_RADIUS + 0.09);
        const dot = b.vx * nx + b.vy * ny;
        b.vx = (b.vx - 2 * dot * nx) * 0.84;
        b.vy = (b.vy - 2 * dot * ny) * 0.84;
        this.goalShake = Math.max(this.goalShake, 0.58);
        this.hitstopTimer = 0.048;
        this.spawnBurst(gx, gh, b.z, 12, 0xfef08a, 7.6, 4.5, 0.58, 1.0);
        this.activeSkillLabel = this.settings.language === 'ar' ? 'في العارضة!' : 'CROSSBAR!';
        this.activeSkillTimer = 1.0;
        this.recordHighlight('POST_HIT', this.ball.lastTouchTeam, this.ball.lastShotBy, 'Hit the Crossbar!', 'كرة في العارضة!');
        this.commentator.say(this.arcade.woodworkHits >= 1 ? 'WOODWORK_TWICE' : 'POST_HIT');
        this.arcade.woodworkHits++;
        this.audio.playPostClang();
        this.audio.playCrowdGasp();
      }
    }

    if (this.phase !== 'PLAYING') {
      // Softly contain ball inside goal net during celebration
      if (Math.abs(b.x) > this.spec.halfL + this.spec.goalDepth - BALL_RADIUS) {
        b.x = Math.sign(b.x) * (this.spec.halfL + this.spec.goalDepth - BALL_RADIUS);
        b.vx *= -0.15;
      }
      return;
    }

    // 1. Check GOAL scored!
    if (Math.abs(b.x) > this.spec.halfL + BALL_RADIUS * 0.45 && Math.abs(b.z) < hw - 0.08 && b.y < gh) {
      const scoringTeam: TeamSide = b.x > 0 ? 'home' : 'away';
      this.onGoalScored(scoringTeam, b.x > 0 ? this.stadium?.goalAway : this.stadium?.goalHome);
      return;
    }

    // 2. Check TOUCHLINE OUT -> THROW-IN (or smooth drill reset in Training Mode)!
    if (Math.abs(b.z) > this.spec.halfW + BALL_RADIUS * 0.35) {
      if (this.matchContext === 'TRAINING') {
        if (this.trainingShotActive && this.trainingDrill !== 'FREE_PLAY') {
          this.trainingStats.missed++;
          this.trainingStats.streak = 0;
          this.trainingShotActive = false;
        }
        if (this.trainingResetTimer <= 0) this.trainingResetTimer = 1.05;
        this.emitSnapshot();
        return;
      }
      const awarded: TeamSide = b.lastTouchTeam === 'home' ? 'away' : 'home';
      this.triggerThrowIn(awarded, b.x, b.z > 0 ? 1 : -1);
      return;
    }

    // 3. Check ENDLINE OUT -> GOAL KICK or CORNER KICK (or smooth drill reset in Training Mode)!
    if (Math.abs(b.x) > this.spec.halfL + BALL_RADIUS * 0.45) {
      if (this.matchContext === 'TRAINING') {
        if (this.trainingShotActive && this.trainingDrill !== 'FREE_PLAY') {
          this.trainingStats.missed++;
          this.trainingStats.streak = 0;
          this.trainingShotActive = false;
        }
        if (this.trainingResetTimer <= 0) this.trainingResetTimer = 1.15;
        this.emitSnapshot();
        return;
      }
      const sideX: 1 | -1 = b.x > 0 ? 1 : -1;
      const zSide: 1 | -1 = b.z >= 0 ? 1 : -1;
      const defendingTeam: TeamSide = sideX === 1 ? 'away' : 'home';
      if (b.lastTouchTeam === defendingTeam) {
        this.triggerEndlineRestart('CORNER', defendingTeam === 'home' ? 'away' : 'home', sideX, zSide);
      } else {
        this.triggerEndlineRestart('GOAL_KICK', defendingTeam, sideX, zSide);
      }
    }
  }

  private onGoalScored(team: TeamSide, goal?: GoalAssembly): void {
    this.phase = 'GOAL_CELEBRATION';
    const isTraining = this.matchContext === 'TRAINING';
    this.celebrationDuration = isTraining ? 1.25 : 2.65;
    this.phaseTimer = this.celebrationDuration;
    triggerTifoEntrance(
      this.tifoRig,
      isTraining ? 2.2 : 4.6,
      team === 'home' ? this.homeKit.primary : this.awayKit.primary,
      0xfacc15,
    );
    if (isTraining && team === 'home') {
      this.trainingStats.goals++;
      this.trainingStats.streak++;
      if (this.trainingStats.streak > this.trainingStats.bestStreak) {
        this.trainingStats.bestStreak = this.trainingStats.streak;
      }
      this.trainingShotActive = false;
    }
    const styles: Array<typeof this.celebrationStyle> = [
      'KNEE_SLIDE',
      'ARMS_SPREAD',
      'FIST_PUMP',
      'SIUUU_JUMP',
      'SALUTE',
      'SHUSH_RUN',
      'SLIDE_BOW',
      'SPIN_PUMP',
      'HEART_HANDS',
      'BACKFLIP_HOP',
      'CALMA_DOWN',
      'POINT_SKY',
    ];
    this.lastScorerTeam = team;
    this.lastScorerPlayer =
      this.ball.lastShotBy?.team === team
        ? this.ball.lastShotBy
        : this.players.find((pl) => pl.team === team && !pl.isGK) ?? null;
    if (this.lastScorerPlayer) {
      // Every real player performs their iconic signature goal celebration!
      const scorerPers = getPlayerPersonality(this.lastScorerPlayer.profile);
      this.celebrationStyle = scorerPers.celebration;
      this.hotFormPlayerId = this.lastScorerPlayer.id;
      this.hotFormTimer = 35;
      this.lastScorerPlayer.stamina = Math.min(100, this.lastScorerPlayer.stamina + 18);
    } else {
      this.celebrationStyle = styles[Math.floor(Math.random() * styles.length)];
    }
    this.lastScorerName =
      this.ball.lastShotBy?.team === team
        ? this.settings.language === 'ar'
          ? this.ball.lastShotBy.profile.nameAr
          : this.ball.lastShotBy.profile.name
        : team === 'home'
        ? this.homeKit.nameAr
        : this.awayKit.nameAr;

    this.stoppageAccumSec += 32;
    this.recordHighlight(
      'GOAL',
      team,
      this.lastScorerPlayer,
      `Goal by ${this.lastScorerName}`,
      `هدف رائع بتوقيع ${this.lastScorerName}`,
    );
    const scorerKey = this.lastScorerPlayer?.id ?? `${team}_anon`;
    const scorerGoals = (this.arcade.lastScorerCounts[scorerKey] ?? 0) + 1;
    this.arcade.lastScorerCounts[scorerKey] = scorerGoals;
    breakArcadePassCombo(this.arcade, team === 'home' ? 'away' : 'home');
    const goalFireTriggered = addTeamMomentum(this.arcade, team, 26);
    if (team === 'home') {
      const wasTrailing = this.stats.homeScore < this.stats.awayScore;
      this.stats.homeScore++;
      this.lastEventText = this.settings.language === 'ar' ? `هدف! ${this.lastScorerName}` : `GOAL! ${this.lastScorerName}`;
      if (scorerGoals === 3) {
        this.commentator.say('HAT_TRICK', this.lastScorerName);
      } else if (wasTrailing && this.stats.homeScore === this.stats.awayScore) {
        this.commentator.say('COMEBACK', this.lastScorerName);
      } else if (Math.abs(this.ball.spinY) >= 9.5) {
        this.commentator.say('FINESSE_GOAL', this.lastScorerName);
      } else {
        this.commentator.say('GOAL_HOME', this.lastScorerName);
      }
      if (goalFireTriggered) this.audio.playTeamFirePulse();
    } else {
      this.stats.awayScore++;
      this.lastEventText = this.settings.language === 'ar' ? `هدف للخصم — ${this.lastScorerName}` : `Goal — ${this.lastScorerName}`;
      this.commentator.say('GOAL_AWAY', this.lastScorerName);
    }

    // Deform net mesh with realistic wave ripple!
    if (goal) {
      goal.rippleTimer = 0.85;
      goal.rippleLocalX = clamp(this.ball.z, -this.spec.goalWidth / 2, this.spec.goalWidth / 2);
      goal.rippleLocalY = clamp(this.ball.y - this.spec.goalHeight / 2, -this.spec.goalHeight / 2, this.spec.goalHeight / 2);
      goal.rippleStrength = clamp(Math.hypot(this.ball.vx, this.ball.vy) / 22, 0.35, 1.0);
    }

    this.ball.vx *= 0.2;
    this.ball.vz *= 0.2;
    this.goalShake = 0.62;
    this.hitstopTimer = 0.052;
    this.fovPunch = 4.0;
    const gxBurst = team === 'home' ? this.spec.halfL + 0.4 : -this.spec.halfL - 0.4;
    this.spawnBurst(gxBurst, Math.max(0.8, this.ball.y), this.ball.z, 18, 0xfbbf24, 9.2, 6.2, 0.95, 1.35);
    this.spawnBurst(gxBurst, Math.max(0.8, this.ball.y), this.ball.z, 12, 0x22d3ee, 8.2, 5.5, 0.90, 1.15);
    this.audio.playNetSwish();
    this.audio.playGoalRoar();
    this.audio.playWhistle('short');
    triggerHaptic([35, 25, 65]);
    this.emitSnapshot();
  }

  private updateGoalRipple(goal: GoalAssembly | undefined, dt: number): void {
    if (!goal || goal.rippleTimer <= 0) return;
    goal.rippleTimer = Math.max(0, goal.rippleTimer - dt);
    const posAttr = goal.netBack.geometry.attributes.position as THREE.BufferAttribute;
    const base = goal.netBackBasePos;
    const amp = (goal.rippleTimer / 0.85) * 0.65 * goal.rippleStrength;
    const wave = Math.sin(goal.rippleTimer * 26);

    for (let i = 0; i < posAttr.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      const bz = base[i * 3 + 2];
      const dist = Math.hypot(bx - goal.rippleLocalX, by - goal.rippleLocalY);
      const falloff = Math.max(0, 1 - dist / 2.6);
      posAttr.setXYZ(i, bx, by, bz - falloff * amp * (0.65 + 0.35 * wave));
    }
    posAttr.needsUpdate = true;
  }

  private updateThrowInAimGuide(thrower: SimPlayer, power: number): void {
    if (this.settings.aimGuides === 'OFF') {
      this.aimLine.visible = false;
      this.aimRing.visible = false;
      this.aimArrowHead.visible = false;
      return;
    }
    const dirX = Math.sin(thrower.yaw);
    const dirZ = Math.cos(thrower.yaw);
    const range = 7 + power * 14;
    const ex = clamp(thrower.x + dirX * range, -this.spec.halfL + 1, this.spec.halfL - 1);
    const ez = clamp(thrower.z + dirZ * range, -this.spec.halfW + 1, this.spec.halfW - 1);
    this.setAimLineCurve(thrower.x, 0.14, thrower.z, (thrower.x + ex) / 2, 0.14 + power * 0.95, (thrower.z + ez) / 2, ex, 0.14, ez);
    this.aimLineMat.color.setHex(0x34d399);
    this.aimRingMat.color.setHex(0x34d399);
    this.aimArrowHeadMat.color.setHex(0x34d399);
    this.aimLine.visible = true;
    this.aimRing.scale.setScalar(1.0);
    this.aimRing.position.set(ex, 0.06, ez);
    this.aimRing.visible = true;
    this.aimArrowHead.position.set(ex - dirX * 0.45, 0.08, ez - dirZ * 0.45);
    this.aimArrowHead.rotation.y = Math.atan2(dirX, dirZ);
    this.aimArrowHead.visible = true;
  }

  private updateAimGuides(): void {
    const mode = this.settings.aimGuides;
    const p = this.activeHumanPlayer;
    if (mode === 'OFF' || !p || this.phase !== 'PLAYING') {
      this.hideAllAimGuides();
      return;
    }

    const mv = this.readMoveVector();
    const hasBall = this.ball.owner === p;
    // Always display crisp directional pass arrow while carrying the ball unless aim guides are OFF!
    const show = hasBall;

    if (!show) {
      this.hideAllAimGuides();
      if (this.ball.intendedReceiver && this.ball.intendedReceiver.team === 'home') {
        this.receiverRing.visible = true;
        this.receiverRing.position.set(this.ball.intendedReceiver.x, 0.05, this.ball.intendedReceiver.z);
      }
      return;
    }

    if (this.chargeType === 'SHOT') {
      const gx = this.spec.halfL;
      const gz = mv.mag > 0.12 ? clamp(mv.z, -1, 1) * (this.spec.goalWidth * 0.44) : 0;
      const ex = THREE.MathUtils.lerp(p.x, gx, 0.35 + this.chargePower * 0.65);
      const ez = THREE.MathUtils.lerp(p.z, gz, 0.35 + this.chargePower * 0.65);
      const dx = ex - p.x;
      const dz = ez - p.z;
      const len = Math.hypot(dx, dz) || 1;
      const ux = dx / len;
      const uz = dz / len;
      const swipeElev = this.virtualInput.shotElevation ?? 0;
      const swipeCurve = this.virtualInput.shotCurve ?? 0;
      const midX = (p.x + ex) * 0.5 + uz * (-swipeCurve * 2.2);
      const midZ = (p.z + ez) * 0.5 - ux * (-swipeCurve * 2.2);
      const midY = clamp(0.2 + this.chargePower * 0.55 + swipeElev * 1.4, 0.12, 3.2);
      this.setAimLineCurve(p.x, 0.14, p.z, midX, midY, midZ, ex, 0.14, ez);
      const isStunning = this.isStunningHeld() || this.chargePower >= 0.88;
      const isGreen = this.chargePower >= 0.66 && this.chargePower <= 0.81;
      const col = isStunning
        ? 0xa855f7
        : isGreen
        ? 0x22d3ee
        : swipeElev < -0.45
        ? 0x10b981
        : swipeElev > 0.55
        ? 0x38bdf8
        : 0x0ea5e9;
      this.aimLineMat.color.setHex(col);
      this.aimRingMat.color.setHex(col);
      this.aimArrowHeadMat.color.setHex(col);
      this.aimLine.visible = true;
      this.renderBlueAimRibbonAndDots(p.x, 0.14, p.z, midX, midY, midZ, ex, 0.14, ez, col, 0.44, true);
      this.aimRing.scale.setScalar(1.0);
      this.aimRing.position.set(ex, 0.06, ez);
      this.aimRing.visible = true;
      this.aimArrowHead.position.set(ex - ux * 0.45, 0.08, ez - uz * 0.45);
      this.aimArrowHead.rotation.y = Math.atan2(ux, uz);
      this.aimArrowHead.visible = true;
      this.penaltyTargetMesh.visible = false;
      this.receiverRing.visible = false;
    } else {
      this.aimRibbonMesh.visible = false;
      this.penaltyTargetMesh.visible = false;
      for (const d of this.aimDots) d.visible = false;
      const isThrough = this.chargeType === 'THROUGH';
      const res = this.findPassTarget(p, mv, isThrough);
      const dx = res.aimX - p.x;
      const dz = res.aimZ - p.z;
      const len = Math.hypot(dx, dz) || 1;
      const ux = dx / len;
      const uz = dz / len;
      this.setAimLineCurve(p.x, 0.12, p.z, (p.x + res.aimX) / 2, 0.12, (p.z + res.aimZ) / 2, res.aimX, 0.12, res.aimZ);
      const col = isThrough
        ? 0x38bdf8
        : res.risk === 'BLOCKED'
        ? 0xef4444
        : res.risk === 'CONTESTED'
        ? 0xfacc15
        : 0x34d399;
      this.aimLineMat.color.setHex(col);
      this.aimRingMat.color.setHex(col);
      this.aimArrowHeadMat.color.setHex(col);
      this.aimLine.visible = true;
      this.aimRing.scale.setScalar(1.0);
      this.aimRing.position.set(res.aimX, 0.055, res.aimZ);
      this.aimRing.visible = true;
      this.aimArrowHead.position.set(res.aimX - ux * 0.48, 0.075, res.aimZ - uz * 0.48);
      this.aimArrowHead.rotation.y = Math.atan2(ux, uz);
      this.aimArrowHead.visible = true;
      if (res.target) {
        this.receiverRing.visible = true;
        this.receiverRing.position.set(res.target.x, 0.05, res.target.z);
      } else {
        this.receiverRing.visible = false;
      }
    }
  }

  private clampPlayerBounds(p: SimPlayer): void {
    p.x = clamp(p.x, -this.spec.halfL - 2.0, this.spec.halfL + 2.0);
    p.z = clamp(p.z, -this.spec.halfW - 1.8, this.spec.halfW + 1.8);
  }

  private finishMatch(): void {
    this.phase = 'FULLTIME';
    const won = this.stats.homeScore > this.stats.awayScore;
    const draw = this.stats.homeScore === this.stats.awayScore;
    this.coinsAwarded = (won ? 450 : draw ? 220 : 120) + this.stats.homeScore * 60 + this.bonusCoinsEarned;
    this.lastEventText = this.settings.language === 'ar' ? 'نهاية المباراة' : 'Full-Time';
    if (won) {
      this.victoryFireworksTimer = 8.5;
      this.spawnBurst(0, 3.2, 0, 42, 0xfacc15, 13, 10, 1.8, 1.35);
      this.spawnBurst(-12, 2.8, 0, 28, 0x22d3ee, 11, 9, 1.6, 1.2);
      this.spawnBurst(12, 2.8, 0, 28, 0x34d399, 11, 9, 1.6, 1.2);
    }
    this.commentator.say('FULLTIME');
    this.audio.playWhistle('long');
    this.emitSnapshot();
    this.onMatchFinish({
      homeScore: this.stats.homeScore,
      awayScore: this.stats.awayScore,
      coinsAwarded: this.coinsAwarded,
      stats: { ...this.stats },
    });
  }

  private updateCamera(dt: number): void {
    if (this.phase === 'MENU_SHOWCASE') {
      const r = this.spec.halfL * 0.85;
      _camGoalPos.set(Math.cos(this.showcaseAngle) * r, 22, Math.sin(this.showcaseAngle) * r * 0.72 + 12);
      _camLookTarget.set(0, 1.2, 0);
      this.camera.position.lerp(_camGoalPos, clamp(dt * 2.5, 0, 1));
      this.camera.lookAt(_camLookTarget);
      return;
    }

    // 3-Act Broadcast Intro Cinematic: Act 1 TRUE 3D Locker Room -> Act 2 Tunnel Walkout -> Act 3 Aerial Kickoff!
    if (this.phase === 'INTRO_CINEMATIC') {
      const prog = clamp(1 - this.phaseTimer / this.introDuration, 0, 1);
      if (prog < 0.36 && this.lockerRoom) {
        // Act 1: Smooth sweeping dolly straight inside the real 3D Locker Room past the 3D athletes toward the glowing exit door!
        const t = prog / 0.36;
        const origin = this.lockerRoom.origin;
        const camX = origin.x + Math.sin(t * Math.PI) * 2.1;
        const camZ = THREE.MathUtils.lerp(origin.z + 5.8, origin.z - 0.8, t);
        const camY = THREE.MathUtils.lerp(2.25, 1.85, t);
        _camGoalPos.set(camX, camY, camZ);
        _camLookTarget.set(origin.x, 1.35, origin.z - 6.8);
        this.camera.position.lerp(_camGoalPos, clamp(dt * 4.2, 0, 1));
        this.camera.lookAt(_camLookTarget);
      } else if (prog < 0.68) {
        // Act 2: Low sweeping dolly pan across lined-up players exiting tunnel onto pitch
        const t = (prog - 0.36) / 0.32;
        const panX = THREE.MathUtils.lerp(-15, 15, t);
        const camZ = THREE.MathUtils.lerp(13.8, 10.6, Math.sin(t * Math.PI));
        _camGoalPos.set(panX, THREE.MathUtils.lerp(3.4, 2.7, t), camZ);
        _camLookTarget.set(panX * 0.42, 1.35, -1.0);
        this.camera.position.lerp(_camGoalPos, clamp(dt * 4.5, 0, 1));
        this.camera.lookAt(_camLookTarget);
      } else {
        // Act 3: Sweeping aerial crane pullback into crisp PES 6 broadcast kickoff angle
        const t = (prog - 0.68) / 0.32;
        const ease = 1 - Math.pow(1 - t, 3);
        const targetH = this.spec.mode === '11v11' ? 26 : 19;
        const targetZ = this.spec.mode === '11v11' ? 42 : 30;
        _camGoalPos.set(
          THREE.MathUtils.lerp(14, 0, ease),
          THREE.MathUtils.lerp(3.2, targetH, ease),
          THREE.MathUtils.lerp(11, targetZ, ease),
        );
        _camLookTarget.set(0, THREE.MathUtils.lerp(1.3, 0.8, ease), THREE.MathUtils.lerp(-1.0, -1.5, ease));
        this.camera.position.lerp(_camGoalPos, clamp(dt * 5.0, 0, 1));
        this.camera.lookAt(_camLookTarget);
      }
      return;
    }

    // Two-phase dynamic celebratory broadcast camera angles sweeping around scorer & crowd!
    if (this.phase === 'GOAL_CELEBRATION') {
      const scorer = this.lastScorerPlayer;
      const sx = scorer ? scorer.x : this.ball.x;
      const sz = scorer ? scorer.z : this.ball.z;
      const prog = clamp(1 - this.phaseTimer / this.celebrationDuration, 0, 1);
      const standSign = sz >= 0 ? 1 : -1;
      if (prog < 0.54) {
        // Phase 1: Low close dramatic hero orbit sweeping around the goalscorer
        const t = prog / 0.54;
        const orbitAngle = THREE.MathUtils.lerp(-0.9, 1.15, t) + (this.lastScorerTeam === 'home' ? 0.35 : Math.PI - 0.35);
        const radius = THREE.MathUtils.lerp(7.8, 5.4, Math.sin(t * Math.PI));
        _camGoalPos.set(sx + Math.cos(orbitAngle) * radius, THREE.MathUtils.lerp(2.5, 1.85, t), sz + Math.sin(orbitAngle) * radius);
        _camLookTarget.set(sx, 1.25, sz);
        this.camera.position.lerp(_camGoalPos, 1 - Math.exp(-5.0 * dt));
      } else {
        // Phase 2: Rising wide dramatic stand-side angle showing scorer, teammates & cheering stadium!
        const t = (prog - 0.54) / 0.46;
        const ease = 1 - Math.pow(1 - t, 2);
        const sweepX = sx + THREE.MathUtils.lerp(-6, 7, ease) * (this.lastScorerTeam === 'home' ? 1 : -1);
        _camGoalPos.set(sweepX, THREE.MathUtils.lerp(3.2, 10.5, ease), sz - standSign * THREE.MathUtils.lerp(8.5, 16.5, ease));
        _camLookTarget.set(sx, 1.4, sz);
        this.camera.position.lerp(_camGoalPos, 1 - Math.exp(-4.2 * dt));
      }
      if (this.goalShake > 0.01) {
        this.camera.position.x += (Math.random() - 0.5) * this.goalShake * 0.7;
        this.camera.position.y += (Math.random() - 0.5) * this.goalShake * 0.45;
        this.goalShake *= Math.pow(0.88, dt * 60);
      }
      this.camera.lookAt(_camLookTarget);
      return;
    }

    // Elevated wide corner-kick camera behind the flag framing both the taker, curved guide, and crowded penalty box
    if (this.phase === 'CORNER' && this.setPieceTeam === 'home') {
      const sideX = this.setPieceSpot.x >= 0 ? 1 : -1;
      const zSign = this.setPieceSpot.z >= 0 ? 1 : -1;
      _camGoalPos.set(
        this.setPieceSpot.x + sideX * 7.8,
        14.6,
        this.setPieceSpot.z + zSign * 11.4,
      );
      _camLookTarget.set(
        THREE.MathUtils.lerp(sideX * (this.spec.halfL - 9.0), this.cornerAimX, 0.65),
        1.1,
        THREE.MathUtils.lerp(0, this.cornerAimZ, 0.65),
      );
      this.camera.position.lerp(_camGoalPos, 1 - Math.exp(-4.4 * dt));
      this.camera.lookAt(_camLookTarget);
      return;
    }

    // Low dramatic behind-the-kicker camera for attacking human free kicks & penalties!
    if ((this.phase === 'FREE_KICK' || this.phase === 'PENALTY') && this.setPieceTeam === 'home') {
      const dxG = this.spec.halfL - this.setPieceSpot.x;
      const dzG = -this.setPieceSpot.z;
      const gLen = Math.hypot(dxG, dzG) || 1;
      if (gLen < 42) {
        const ux = dxG / gLen;
        const uz = dzG / gLen;
        const backDist = this.phase === 'PENALTY' ? 7.6 : 10.5;
        const camH = this.phase === 'PENALTY' ? 3.2 : 4.9;
        _camGoalPos.set(
          this.setPieceSpot.x - ux * backDist,
          camH,
          this.setPieceSpot.z - uz * backDist,
        );
        _camLookTarget.set(
          this.spec.halfL - 2.0,
          this.phase === 'PENALTY' ? THREE.MathUtils.lerp(1.2, this.penaltyAimY, 0.45) : 1.4,
          THREE.MathUtils.lerp(this.setPieceSpot.z * 0.25, this.freeKickAimZ, 0.55),
        );
        this.camera.position.lerp(_camGoalPos, 1 - Math.exp(-5.0 * dt));
        this.camera.lookAt(_camLookTarget);
        return;
      }
    }

    // True First-Person View (FPV) directly from the active player's eyes!
    if (this.settings.camera === 'FIRST_PERSON' && this.activeHumanPlayer) {
      const p = this.activeHumanPlayer;
      const speed = Math.hypot(p.vx, p.vz);
      const bobAmp = clamp(speed / 10, 0, 1) * 0.065;
      const bobY = Math.abs(Math.sin(p.animPhase)) * bobAmp;
      const bobSide = Math.cos(p.animPhase * 0.5) * bobAmp * 0.4;
      const slideDrop = p.slideTimer > 0 ? 0.58 : p.kickAnimTimer > 0 ? 0.14 : 0;

      // Blend gaze naturally between ball & player facing direction so the ball stays in sight
      const dxBall = this.ball.x - p.x;
      const dzBall = this.ball.z - p.z;
      const ballDist = Math.hypot(dxBall, dzBall) || 1;
      const dirX = Math.sin(p.yaw);
      const dirZ = Math.cos(p.yaw);
      const toBallX = dxBall / ballDist;
      const toBallZ = dzBall / ballDist;
      const ballBlend = ballDist < 3.0 ? 0.28 : 0.72;
      const lookDirX = THREE.MathUtils.lerp(dirX, toBallX, ballBlend);
      const lookDirZ = THREE.MathUtils.lerp(dirZ, toBallZ, ballBlend);
      const ll = Math.hypot(lookDirX, lookDirZ) || 1;
      const ldx = lookDirX / ll;
      const ldz = lookDirZ / ll;

      const eyeY = Math.max(0.85, 1.72 - slideDrop + bobY);
      _camGoalPos.set(p.x + ldx * 0.2 + -ldz * bobSide, eyeY, p.z + ldz * 0.2 + ldx * bobSide);
      const lookDist = Math.max(4.5, Math.min(20, ballDist));
      const lookY = ballDist < 6 ? Math.max(0.35, this.ball.y + 0.15) : Math.max(0.9, 1.35 + this.ball.y * 0.25);
      _camLookTarget.set(p.x + ldx * lookDist, lookY, p.z + ldz * lookDist);

      const fpvDamp = 1 - Math.exp(-11 * dt);
      this.camera.position.lerp(_camGoalPos, fpvDamp);
      if (this.goalShake > 0.01) {
        this.camera.position.x += (Math.random() - 0.5) * this.goalShake * 0.45;
        this.camera.position.y += (Math.random() - 0.5) * this.goalShake * 0.3;
        this.goalShake *= Math.pow(0.86, dt * 60);
      }

      const sprintFovBoost = clamp((speed - 3) * 1.45, 0, 12);
      const fpvFov = 62 + sprintFovBoost + this.fovPunch * 0.65;
      if (Math.abs(this.camera.fov - fpvFov) > 0.08) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, fpvFov, 1 - Math.exp(-8 * dt));
        this.camera.updateProjectionMatrix();
      }
      this.fovPunch *= Math.pow(0.86, dt * 60);
      this.camera.lookAt(_camLookTarget);
      return;
    }

    const bx = clamp(this.ball.x * 0.86, -this.spec.halfL * 0.78, this.spec.halfL * 0.78);
    const bz = clamp(this.ball.z * 0.70, -this.spec.halfW * 0.65, this.spec.halfW * 0.65);

    const is11 = this.spec.mode === '11v11';
    let height = is11 ? 26 : 19;
    let backZ = is11 ? 42 : 30;
    let leadX = bx * 0.08;

    switch (this.settings.camera) {
      case 'WIDE':
        height = is11 ? 32 : 24;
        backZ = is11 ? 52 : 38;
        break;
      case 'DYNAMIC':
        height = is11 ? 18 : 14;
        backZ = is11 ? 29 : 22;
        leadX = (this.ball.vx || 0) * 0.35;
        break;
      case 'CLOSE':
        height = 12;
        backZ = 18;
        break;
      case 'TACTICAL':
        height = is11 ? 42 : 32;
        backZ = is11 ? 48 : 34;
        break;
      default:
        break;
    }

    _camGoalPos.set(bx + leadX, height, bz + backZ);
    _camLookTarget.set(bx, 0.8, bz - 1.5);

    const damp = 1 - Math.exp(-5.4 * dt);
    this.camera.position.lerp(_camGoalPos, damp);

    if (this.goalShake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.goalShake;
      this.camera.position.y += (Math.random() - 0.5) * this.goalShake * 0.6;
      this.goalShake *= Math.pow(0.88, dt * 60);
    }

    // Dynamic FOV tuned for mobile landscape aspect ratios + punch on Blitz Curler / Power Shots / Bicycle Kicks
    const aspectBoost = this.camera.aspect > 1.95 ? 4.5 : this.camera.aspect > 1.65 ? 2.0 : 0;
    const targetFov = 42 + aspectBoost + this.fovPunch;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-8 * dt));
      this.camera.updateProjectionMatrix();
    }
    this.fovPunch *= Math.pow(0.86, dt * 60);

    this.camera.lookAt(_camLookTarget);
  }

  private updateVisuals(dt: number): void {
    // Ball mesh & shadow
    this.ballMesh.position.set(this.ball.x, this.ball.y, this.ball.z);
    _euler.set(this.ball.spinX, 0, this.ball.spinZ);
    _quat.setFromEuler(_euler);
    this.ballMesh.quaternion.copy(_quat);

    const hRatio = clamp(1 - (this.ball.y - BALL_RADIUS) / 10, 0.25, 1);
    this.ballShadow.position.set(this.ball.x, 0.028, this.ball.z);
    this.ballShadow.scale.setScalar(hRatio * 1.15);
    (this.ballShadow.material as THREE.MeshBasicMaterial).opacity = 0.62 * hRatio;

    // Update dynamic 3D Ball Speed Trail (comet ribbon)
    if (this.ballTrailLine && this.ballTrailPts.length > 0) {
      const bSpeed = Math.hypot(this.ball.vx, this.ball.vy, this.ball.vz);
      for (let i = this.ballTrailPts.length - 1; i > 0; i--) {
        this.ballTrailPts[i].copy(this.ballTrailPts[i - 1]);
      }
      this.ballTrailPts[0].set(this.ball.x, this.ball.y, this.ball.z);
      const tAttr = this.ballTrailLine.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.ballTrailPts.length; i++) {
        tAttr.setXYZ(i, this.ballTrailPts[i].x, this.ballTrailPts[i].y, this.ballTrailPts[i].z);
      }
      tAttr.needsUpdate = true;
      const fireOn = this.arcade.homeFireTimer > 0 || this.arcade.awayFireTimer > 0;
      const targetOpacity =
        !this.ball.owner && bSpeed > (fireOn ? 12.5 : 17)
          ? clamp((bSpeed - (fireOn ? 12 : 16.5)) / 15, 0, fireOn ? 0.94 : 0.85)
          : 0;
      this.ballTrailMat.color.setHex(fireOn ? 0xf59e0b : this.ballTrailColor);
      this.ballTrailMat.opacity = THREE.MathUtils.lerp(
        this.ballTrailMat.opacity,
        targetOpacity,
        1 - Math.exp(-14 * dt),
      );
      this.ballTrailLine.visible = this.ballTrailMat.opacity > 0.03;
    }

    // Update pooled 3D impact particles
    for (const pt of this.particles) {
      if (pt.life <= 0) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.mesh.visible = false;
        continue;
      }
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.06, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.rotation.x += pt.spin * dt;
      pt.mesh.rotation.y += pt.spin * 0.7 * dt;
      if (pt.mesh.position.y <= 0.07 && pt.vy < 0) {
        pt.vy = -pt.vy * 0.35;
        pt.vx *= 0.72;
        pt.vz *= 0.72;
      }
      pt.mat.opacity = clamp(pt.life / pt.maxLife, 0, 1) * 0.92;
    }

    // Update pooled 3D expanding shockwave rings
    for (const sw of this.shockwaves) {
      if (sw.life <= 0) continue;
      sw.life -= dt;
      if (sw.life <= 0) {
        sw.mesh.visible = false;
        continue;
      }
      const prog = 1 - sw.life / sw.maxLife;
      const eased = 1 - Math.pow(1 - prog, 3);
      sw.mesh.scale.setScalar(0.35 + eased * sw.maxScale);
      sw.mat.opacity = (1 - prog) * 0.85;
    }

    // Articulated Players Animations
    for (const p of this.players) {
      const r = p.rig;
      let wallJumpY = 0;
      if (this.freeKickWallJumpTimer > 0 && this.freeKickWallJumpers.includes(p)) {
        const tJump = 1 - this.freeKickWallJumpTimer / 0.58;
        wallJumpY = Math.sin(clamp(tJump, 0, 1) * Math.PI) * 0.72;
      }
      r.root.position.set(p.x, wallJumpY, p.z);
      r.root.rotation.y = p.yaw;

      const speed = Math.hypot(p.vx, p.vz);
      const isThrowing = this.phase === 'THROW_IN' && this.setPieceThrower === p;
      const isActive = p === this.activeHumanPlayer && this.phase !== 'MENU_SHOWCASE';
      const isP2Active =
        (this.matchContext === 'LOCAL_MP' || this.matchContext === 'REMOTE_LAN') &&
        p === this.awayHumanPlayer &&
        this.phase !== 'MENU_SHOWCASE';
      const distToBall = Math.hypot(p.x - this.ball.x, p.z - this.ball.z);
      const showTag =
        this.phase === 'INTRO_CINEMATIC'
          ? p.slotIndex === 0 || p.slotIndex === 1 || p.slotIndex === 4
          : (this.phase === 'PLAYING' || this.phase === 'GOAL_KICK' || this.phase === 'FREE_KICK' || this.phase === 'CORNER') &&
            (isActive ||
              isP2Active ||
              this.ball.owner === p ||
              this.ball.intendedReceiver === p ||
              (distToBall < 11.5 && !p.isGK));

      const inFpvActive =
        isActive &&
        this.settings.camera === 'FIRST_PERSON' &&
        (this.phase === 'PLAYING' || this.phase === 'KICKOFF' || this.phase === 'THROW_IN');
      r.head.visible = !inFpvActive;
      r.activeRing.visible = isActive && !inFpvActive && this.phase !== 'INTRO_CINEMATIC';
      r.chevron.visible = isActive && !inFpvActive && this.phase !== 'INTRO_CINEMATIC';
      r.nameTag.visible = showTag && !inFpvActive;
      if (isActive) {
        r.chevron.rotation.y += dt * 2.5;
        r.chevron.position.y = 2.40 + Math.sin(performance.now() * 0.006) * 0.06;
      }

      if (isThrowing) {
        // Two-handed overhead throw-in pose!
        r.torso.rotation.x = -0.18;
        r.body.rotation.x = 0;
        r.body.rotation.z = 0;
        r.body.position.y = 0;
        r.leftArm.rotation.x = -2.65;
        r.rightArm.rotation.x = -2.65;
        r.leftForearm.rotation.x = -0.45;
        r.rightForearm.rotation.x = -0.45;
        r.leftLeg.rotation.x = -0.16;
        r.rightLeg.rotation.x = 0.22;
        r.leftShin.rotation.x = 0.1;
        r.rightShin.rotation.x = 0.18;
      } else if (p.bicycleTimer > 0) {
        if (p.acrobaticKind === 'DIVING_HEADER') {
          // Horizontal torpedo Diving Header!
          const b = clamp(p.bicycleTimer / 0.50, 0, 1);
          const arc = Math.sin(b * Math.PI);
          r.body.position.y = 0.85 * arc;
          r.body.rotation.x = 1.48 * arc;
          r.body.rotation.z = 0;
          r.torso.rotation.x = 0.25 * arc;
          r.leftArm.rotation.x = -1.6 * arc;
          r.rightArm.rotation.x = -1.6 * arc;
          r.leftLeg.rotation.x = 0.35 * arc;
          r.rightLeg.rotation.x = 0.55 * arc;
        } else if (p.acrobaticKind === 'VOLLEY') {
          // Side-scissor Airborne Volley!
          const b = clamp(p.bicycleTimer / 0.50, 0, 1);
          const arc = Math.sin(b * Math.PI);
          r.body.position.y = 0.58 * arc;
          r.body.rotation.x = -0.85 * arc;
          r.body.rotation.z = 1.15 * arc;
          r.rightLeg.rotation.x = -1.65 * arc;
          r.leftLeg.rotation.x = 0.55 * arc;
          r.leftArm.rotation.x = 0.85 * arc;
          r.rightArm.rotation.x = -0.75 * arc;
        } else {
          // Iconic full inverted Overhead Bicycle Kick!
          const b = clamp(p.bicycleTimer / 0.62, 0, 1);
          const arc = Math.sin(b * Math.PI);
          r.body.position.y = 1.15 * arc;
          r.body.rotation.x = -2.85 * arc;
          r.body.rotation.z = 0.26 * arc;
          r.rightLeg.rotation.x = -1.75 * arc;
          r.leftLeg.rotation.x = 1.05 * arc;
          r.leftArm.rotation.x = 1.45 * arc;
          r.rightArm.rotation.x = 1.45 * arc;
        }
      } else if (p.headerTimer > 0) {
        // Explosive jumping aerial header pose!
        const h = p.headerTimer / 0.44;
        const arc = Math.sin(h * Math.PI);
        r.body.position.y = 0.72 * arc;
        r.body.rotation.x = 0.28 * arc;
        r.body.rotation.z = 0;
        r.torso.rotation.x = 0.34 * arc;
        r.leftArm.rotation.x = -0.85 * arc;
        r.rightArm.rotation.x = -0.85 * arc;
        r.leftLeg.rotation.x = 0.45 * arc;
        r.rightLeg.rotation.x = -0.25 * arc;
      } else if (p.staggerTimer > 0) {
        // Collision / tackle stagger recoil animation
        const st = p.staggerTimer / 0.48;
        r.body.rotation.x = -0.32 * st;
        r.body.rotation.z = Math.sin(performance.now() * 0.03) * 0.14 * st;
        r.body.position.y = 0;
        r.torso.rotation.x = -0.25 * st;
        r.leftArm.rotation.x = -0.8 * st;
        r.rightArm.rotation.x = -0.8 * st;
      } else if (p.diveTimer > 0 && p.isGK) {
        // Distinct custom goalkeeper high-dive vs low-turf-skim dive vs aerial punch!
        const dProg = clamp(p.diveTimer / 0.58, 0, 1);
        const arc = Math.sin(dProg * Math.PI);
        if (p.gkAnim === 'PUNCH') {
          r.body.position.y = 0.85 * arc;
          r.body.rotation.x = 0.14 * arc;
          r.body.rotation.z = 0;
          r.rightArm.rotation.x = -2.85;
          r.leftArm.rotation.x = -0.9;
          r.leftLeg.rotation.x = 0.4;
          r.rightLeg.rotation.x = -0.3;
        } else if (p.gkAnim === 'DIVE_LOW') {
          r.body.rotation.z = p.diveDir * 1.48;
          r.body.position.y = 0.14 + 0.12 * arc;
          r.leftArm.rotation.x = -2.55;
          r.rightArm.rotation.x = -2.55;
          r.leftLeg.rotation.x = 0.18;
          r.rightLeg.rotation.x = -0.22;
        } else {
          // Explosive high top-corner flying stretch!
          r.body.rotation.z = p.diveDir * 1.24;
          r.body.position.y = 0.55 + 0.42 * arc;
          r.leftArm.rotation.x = -2.65;
          r.rightArm.rotation.x = -2.65;
          r.leftLeg.rotation.x = 0.48 * arc;
          r.rightLeg.rotation.x = -0.38 * arc;
        }
      } else if (p.isGK && p.gkAnim === 'RUSH_SPREAD') {
        // 1v1 Goalkeeper Starfish Spread closing down the striker!
        r.body.position.y = -0.14;
        r.body.rotation.x = 0.24;
        r.body.rotation.z = 0;
        r.torso.rotation.x = 0.18;
        r.leftLeg.rotation.z = 0.58;
        r.rightLeg.rotation.z = -0.58;
        r.leftShin.rotation.x = 0.45;
        r.rightShin.rotation.x = 0.45;
        r.leftArm.rotation.z = 1.25;
        r.rightArm.rotation.z = -1.25;
        r.leftArm.rotation.x = -0.35;
        r.rightArm.rotation.x = -0.35;
      } else if (p.isGK && p.gkAnim === 'CATCH_LOW') {
        // Dedicated Goalkeeper Ground-Scoop pickup animation (kneeling lean -> pulling ball up off turf into chest!)
        const cp = clamp(1 - p.gkAnimTimer / 0.56, 0, 1);
        const crouch = Math.sin(cp * Math.PI);
        r.body.position.y = -0.34 * crouch;
        r.body.rotation.x = 0.54 * crouch;
        r.body.rotation.z = 0;
        r.torso.rotation.x = 0.52 * crouch;
        r.leftLeg.rotation.x = -0.58 * crouch;
        r.leftShin.rotation.x = 1.05 * crouch;
        r.rightLeg.rotation.x = 0.48 * crouch;
        r.rightShin.rotation.x = 1.32 * crouch;
        r.leftArm.rotation.x = -1.65 + 0.55 * cp;
        r.rightArm.rotation.x = -1.65 + 0.55 * cp;
        r.leftForearm.rotation.x = -0.45 - 0.72 * cp;
        r.rightForearm.rotation.x = -0.45 - 0.72 * cp;
      } else if (p.isGK && p.gkAnim === 'CATCH') {
        // Secure two-handed ball cradle against chest
        r.body.position.y = -0.04;
        r.body.rotation.set(0, 0, 0);
        r.torso.rotation.x = 0.16;
        r.leftArm.rotation.x = -1.15;
        r.rightArm.rotation.x = -1.15;
        r.leftForearm.rotation.x = -1.2;
        r.rightForearm.rotation.x = -1.2;
      } else if (p.isGK && p.gkAnim === 'PUNT') {
        // High clearance drop-kick follow-through
        const k = clamp(p.gkAnimTimer / 0.42, 0, 1);
        const swing = Math.sin(k * Math.PI);
        r.body.position.y = 0.12 * swing;
        r.torso.rotation.x = -0.22 * swing;
        r.rightLeg.rotation.x = -1.45 * swing;
        r.leftArm.rotation.x = -1.1 * swing;
        r.rightArm.rotation.x = 0.7 * swing;
      } else if (p.isGK && p.gkAnim === 'READY' && speed < 4.5) {
        // Athletic crouched goalkeeper ready-stance bouncing subtly on toes!
        const bounce = Math.abs(Math.sin(performance.now() * 0.009 + p.slotIndex)) * 0.045;
        r.body.position.y = -0.10 + bounce;
        r.body.rotation.set(0, 0, 0);
        r.torso.rotation.x = 0.28;
        r.leftLeg.rotation.z = 0.18;
        r.rightLeg.rotation.z = -0.18;
        r.leftShin.rotation.x = 0.42;
        r.rightShin.rotation.x = 0.42;
        r.leftArm.rotation.x = -0.78;
        r.rightArm.rotation.x = -0.78;
        r.leftArm.rotation.z = 0.42;
        r.rightArm.rotation.z = -0.42;
        r.leftForearm.rotation.x = -0.72;
        r.rightForearm.rotation.x = -0.72;
      } else if (p.diveTimer > 0) {
        // Generic diving pose
        r.body.rotation.z = p.diveDir * 1.25;
        r.body.position.y = 0.45;
        r.leftArm.rotation.x = -2.4;
        r.rightArm.rotation.x = -2.4;
      } else if (p.contactLeanTimer > 0 && p.slideTimer <= 0) {
        // Real physical shoulder-to-shoulder body contact lean!
        const ct = Math.sin(clamp(p.contactLeanTimer / 0.28, 0, 1) * Math.PI);
        r.body.position.y = -0.05 * ct;
        r.body.rotation.z = p.contactLeanDir * 0.34 * ct;
        r.torso.rotation.x = 0.26 * ct;
        r.torso.rotation.z = p.contactLeanDir * 0.18 * ct;
        r.leftArm.rotation.z = 0.72 * ct;
        r.rightArm.rotation.z = -0.72 * ct;
      } else if (isActive && this.ball.owner !== p && this.isSecondDefHeld() && p.slideTimer <= 0) {
        // Athletic crouched Match-Up defensive jockey stance!
        const sway = Math.sin(performance.now() * 0.014) * 0.08;
        r.body.position.y = -0.14;
        r.body.rotation.z = sway;
        r.torso.rotation.x = 0.34;
        r.leftLeg.rotation.z = 0.22;
        r.rightLeg.rotation.z = -0.22;
        r.leftShin.rotation.x = 0.46;
        r.rightShin.rotation.x = 0.46;
        r.leftArm.rotation.z = 0.68;
        r.rightArm.rotation.z = -0.68;
        r.leftForearm.rotation.x = -0.42;
        r.rightForearm.rotation.x = -0.42;
      } else if (p.slideTimer > 0) {
        // Upgraded low turf-skimming sliding tackle (extended leading leg, tucked trailing knee)
        r.body.rotation.x = -0.92;
        r.body.rotation.z = 0.22;
        r.body.position.y = -0.32;
        r.torso.rotation.x = -0.18;
        r.leftLeg.rotation.x = -0.98;
        r.leftShin.rotation.x = 0.14;
        r.rightLeg.rotation.x = 0.42;
        r.rightShin.rotation.x = 1.25;
        r.leftArm.rotation.x = 0.55;
        r.rightArm.rotation.x = -0.65;
      } else if (p.standingTackleTimer > 0) {
        // Crisp standing tackle lunge & clean interception reach!
        const st = Math.sin(clamp(p.standingTackleTimer / 0.28, 0, 1) * Math.PI);
        r.body.position.y = -0.08 * st;
        r.body.rotation.x = 0.26 * st;
        r.body.rotation.z = -0.12 * st;
        r.torso.rotation.x = 0.22 * st;
        r.rightLeg.rotation.x = -1.18 * st;
        r.rightShin.rotation.x = 0.16;
        r.leftLeg.rotation.x = 0.52 * st;
        r.leftShin.rotation.x = 0.42 * st;
        r.leftArm.rotation.z = 0.65 * st;
        r.rightArm.rotation.z = -0.65 * st;
      } else if (p.blitzAnimTimer > 0) {
        // Signature Blitz Curler whip follow-through arc!
        const bz = clamp(p.blitzAnimTimer / 0.44, 0, 1);
        const whip = Math.sin(bz * Math.PI);
        r.body.position.y = 0.12 * whip;
        r.body.rotation.x = -0.18 * whip;
        r.body.rotation.z = 0.42 * whip;
        r.torso.rotation.x = -0.22 * whip;
        r.torso.rotation.y = 0.55 * whip;
        r.rightLeg.rotation.x = -1.45 * whip;
        r.rightLeg.rotation.z = -0.28 * whip;
        r.rightShin.rotation.x = 0.35 * whip;
        r.leftLeg.rotation.x = 0.38 * whip;
        r.leftArm.rotation.x = -0.95 * whip;
        r.leftArm.rotation.z = 0.85 * whip;
        r.rightArm.rotation.x = 0.72 * whip;
      } else if (p.crossAnimTimer > 0) {
        // Dedicated whipping Cross animation (leaning body, arcing sweeping foot, braced planting arm)
        const cr = Math.sin(clamp(p.crossAnimTimer / 0.42, 0, 1) * Math.PI);
        r.body.position.y = 0.08 * cr;
        r.body.rotation.z = 0.34 * cr;
        r.torso.rotation.x = -0.16 * cr;
        r.torso.rotation.y = -0.38 * cr;
        if (p.kickFoot === 1) {
          r.rightLeg.rotation.x = -1.25 * cr;
          r.rightLeg.rotation.z = 0.32 * cr;
          r.leftLeg.rotation.x = 0.32 * cr;
        } else {
          r.leftLeg.rotation.x = -1.25 * cr;
          r.leftLeg.rotation.z = -0.32 * cr;
          r.rightLeg.rotation.x = 0.32 * cr;
        }
        r.leftArm.rotation.z = 0.92 * cr;
        r.rightArm.rotation.z = -0.62 * cr;
      } else if (p.doubleTouchTimer > 0) {
        // Dedicated 2-phase PES Double Touch (La Croqueta): lateral sole roll -> explosive hip-shift burst!
        const dtProg = clamp(1 - p.doubleTouchTimer / 0.42, 0, 1);
        const side = p.profile.preferredFoot === 'L' ? -1 : 1;
        if (dtProg < 0.5) {
          const p1 = Math.sin((dtProg / 0.5) * Math.PI);
          r.body.position.y = 0.06 * p1;
          r.body.rotation.z = side * 0.24 * p1;
          r.torso.rotation.y = -side * 0.28 * p1;
          r.rightLeg.rotation.z = -side * 0.45 * p1;
          r.leftLeg.rotation.x = -0.25 * p1;
        } else {
          const p2 = Math.sin(((dtProg - 0.5) / 0.5) * Math.PI);
          r.body.position.y = 0.1 * p2;
          r.body.rotation.z = -side * 0.22 * p2;
          r.torso.rotation.x = 0.34 * p2;
          r.leftLeg.rotation.z = side * 0.42 * p2;
          r.rightLeg.rotation.x = -0.58 * p2;
        }
        r.leftArm.rotation.z = 0.65;
        r.rightArm.rotation.z = -0.65;
      } else if (isActive && this.chargeType === 'SHOT') {
        // Expressive shot windup backswing proportional to charge power
        const wp = this.chargePower;
        r.body.position.y = 0;
        r.body.rotation.x = 0;
        r.body.rotation.z = 0;
        r.torso.rotation.x = -0.18 * wp;
        if (p.kickFoot === 1) {
          r.rightLeg.rotation.x = 0.85 * wp;
          r.rightShin.rotation.x = 0.9 * wp;
          r.leftLeg.rotation.x = -0.18;
        } else {
          r.leftLeg.rotation.x = 0.85 * wp;
          r.leftShin.rotation.x = 0.9 * wp;
          r.rightLeg.rotation.x = -0.18;
        }
        r.leftArm.rotation.x = -0.7 * wp;
        r.rightArm.rotation.x = 0.55 * wp;
      } else if (p.kickAnimTimer > 0) {
        // Crisp kicking follow-through
        const k = p.kickAnimTimer / 0.34;
        const swing = Math.sin(k * Math.PI) * 1.2;
        if (p.kickFoot === 1) {
          r.rightLeg.rotation.x = -swing;
          r.rightShin.rotation.x = (1 - k) * 0.45;
          r.leftLeg.rotation.x = 0.25;
        } else {
          r.leftLeg.rotation.x = -swing;
          r.leftShin.rotation.x = (1 - k) * 0.45;
          r.rightLeg.rotation.x = 0.25;
        }
        r.torso.rotation.x = 0.24;
        r.leftArm.rotation.x = -0.5;
        r.rightArm.rotation.x = 0.6;
      } else if (p.skillTimer > 0 && p.skillType !== 'NONE') {
        // Distinct expressive 3D skeletal animations for all 14 skill moves!
        const dur =
          p.skillType === 'ROULETTE' || p.skillType === 'RABONA'
            ? 0.44
            : p.skillType === 'RAINBOW_FLICK' || p.skillType === 'SCISSORS_BURST'
            ? 0.42
            : p.skillType === 'SOMBRERO' || p.skillType === 'FLAIR_HEEL' || p.skillType === 'DRAG_BACK'
            ? 0.38
            : p.skillType === 'FAKE_SHOT'
            ? 0.36
            : 0.32;
        const sProg = clamp(1 - p.skillTimer / dur, 0, 1);
        const wave = Math.sin(sProg * Math.PI);
        r.head.rotation.set(0, 0, 0);
        r.body.rotation.x = 0;
        if (p.skillType === 'ROULETTE') {
          r.body.position.y = wave * 0.14;
          r.body.rotation.y = sProg * Math.PI * 2;
          r.body.rotation.z = wave * 0.14;
          r.torso.rotation.x = 0.24;
          r.leftArm.rotation.z = 0.78;
          r.rightArm.rotation.z = -0.78;
          r.leftLeg.rotation.x = Math.sin(sProg * Math.PI * 2) * 0.58;
          r.rightLeg.rotation.x = -Math.sin(sProg * Math.PI * 2) * 0.58;
        } else if (p.skillType === 'RAINBOW_FLICK') {
          r.body.position.y = wave * 0.26;
          r.body.rotation.y = 0;
          r.body.rotation.z = 0;
          r.torso.rotation.x = 0.38 * wave;
          r.leftLeg.rotation.x = -0.36;
          r.leftShin.rotation.x = 0.32;
          r.rightLeg.rotation.x = 0.88 * wave;
          r.rightShin.rotation.x = 1.52 * wave;
          r.leftArm.rotation.x = -0.7;
          r.rightArm.rotation.x = -0.5;
          r.leftArm.rotation.z = 0.58;
          r.rightArm.rotation.z = -0.58;
        } else if (p.skillType === 'SOMBRERO') {
          r.body.position.y = wave * 0.18;
          r.body.rotation.y = 0;
          r.torso.rotation.x = -0.18 * wave;
          r.head.rotation.x = -0.25 * wave;
          r.rightLeg.rotation.x = -1.12 * wave;
          r.rightShin.rotation.x = 0.28;
          r.leftArm.rotation.z = 0.52;
          r.rightArm.rotation.z = -0.52;
        } else if (p.skillType === 'HEEL_CHOP') {
          r.body.position.y = wave * 0.12;
          r.body.rotation.y = wave * 0.75;
          r.body.rotation.z = -0.28 * wave;
          r.torso.rotation.x = 0.22;
          r.rightLeg.rotation.x = 0.62 * wave;
          r.rightShin.rotation.x = 0.95 * wave;
        } else if (p.skillType === 'NUTMEG') {
          r.body.position.y = 0.04 * wave;
          r.body.rotation.y = 0;
          r.body.rotation.z = 0;
          r.torso.rotation.x = 0.36 * wave;
          r.leftLeg.rotation.x = -0.62 * wave;
          r.rightLeg.rotation.x = 0.62 * wave;
          r.leftArm.rotation.z = 0.4;
          r.rightArm.rotation.z = -0.4;
        } else if (p.skillType === 'RABONA') {
          // Crossed behind-standing-leg whip kick!
          r.body.position.y = wave * 0.14;
          r.body.rotation.y = -0.48 * wave;
          r.body.rotation.z = 0.28 * wave;
          r.torso.rotation.x = 0.22;
          r.leftLeg.rotation.x = -0.24;
          r.leftLeg.rotation.z = -0.12 * wave;
          r.rightLeg.rotation.x = -0.68 * wave;
          r.rightLeg.rotation.z = 0.62 * wave;
          r.rightShin.rotation.x = 1.05 * wave;
          r.leftArm.rotation.z = 0.85;
          r.rightArm.rotation.z = -0.55;
        } else if (p.skillType === 'DRAG_BACK') {
          // Sole-roll pull back & crisp 180° pivot
          r.body.position.y = wave * 0.06;
          r.body.rotation.y = sProg * Math.PI;
          r.body.rotation.z = -0.18 * wave;
          r.torso.rotation.x = 0.26 * wave;
          r.rightLeg.rotation.x = 0.65 * Math.sin(sProg * Math.PI * 2);
          r.rightShin.rotation.x = 0.48;
          r.leftArm.rotation.z = 0.62;
          r.rightArm.rotation.z = -0.62;
        } else if (p.skillType === 'FAKE_SHOT') {
          // Huge shot windup then snappy side cancel burst!
          const wind = sProg < 0.55 ? sProg / 0.55 : 1 - (sProg - 0.55) / 0.45;
          r.body.position.y = sProg > 0.55 ? 0.08 * (1 - wind) : 0;
          r.body.rotation.y = (sProg > 0.55 ? 0.65 : -0.2) * wave;
          r.body.rotation.z = sProg > 0.55 ? -0.32 * wave : 0.08;
          r.torso.rotation.x = 0.34 * wind;
          r.rightLeg.rotation.x = 0.95 * wind;
          r.rightShin.rotation.x = 1.2 * wind;
          r.leftArm.rotation.x = -0.95 * wind;
          r.rightArm.rotation.x = 0.7 * wind;
        } else if (p.skillType === 'BODY_FEINT') {
          // Deep shoulder drop fake opposite then explode
          const drop = Math.sin(sProg * Math.PI * 2);
          r.body.position.y = -0.14 * wave;
          r.body.rotation.y = drop * 0.35;
          r.body.rotation.z = drop * 0.38;
          r.torso.rotation.x = 0.38 * wave;
          r.leftLeg.rotation.x = -0.42 * wave;
          r.rightLeg.rotation.x = 0.42 * wave;
          r.leftShin.rotation.x = 0.55 * wave;
          r.rightShin.rotation.x = 0.55 * wave;
        } else if (p.skillType === 'FLAIR_HEEL') {
          // Acrobatic hop backheel flick spin
          r.body.position.y = wave * 0.24;
          r.body.rotation.y = sProg * Math.PI * 1.5;
          r.body.rotation.z = 0.22 * wave;
          r.torso.rotation.x = 0.32 * wave;
          r.rightLeg.rotation.x = 0.96 * wave;
          r.rightShin.rotation.x = 0.8 * wave;
          r.leftArm.rotation.z = 0.7;
          r.rightArm.rotation.z = -0.7;
        } else if (p.skillType === 'SCISSORS_BURST') {
          // Rapid double leg-over scissors + explosive exit lean
          const sc = Math.sin(sProg * Math.PI * 4.5);
          r.body.position.y = wave * 0.1;
          r.body.rotation.y = 0;
          r.body.rotation.z = sc * 0.28;
          r.torso.rotation.x = 0.28;
          r.leftLeg.rotation.x = sc * 0.85;
          r.leftLeg.rotation.z = Math.abs(sc) * 0.32;
          r.rightLeg.rotation.x = -sc * 0.85;
          r.rightLeg.rotation.z = -Math.abs(sc) * 0.32;
          r.leftArm.rotation.z = 0.65;
          r.rightArm.rotation.z = -0.65;
        } else {
          // DOUBLE_TOUCH / ELASTICO / STEP_OVER crisp ankle-snap footwork
          r.body.position.y = wave * 0.09;
          r.body.rotation.y = 0;
          r.body.rotation.z = Math.sin(sProg * Math.PI * 2) * (p.skillType === 'ELASTICO' ? 0.34 : 0.22);
          r.torso.rotation.x = 0.2;
          r.leftLeg.rotation.x = Math.sin(sProg * Math.PI * 3.8) * 0.74;
          r.rightLeg.rotation.x = -Math.sin(sProg * Math.PI * 3.8) * 0.74;
        }
      } else if (this.phase === 'GOAL_CELEBRATION' && p.team === this.lastScorerTeam && !p.isGK) {
        // Signature dynamic player celebrations for scorer & joyful jumping group for teammates!
        const s = Math.sin(p.animPhase);
        const c = Math.cos(p.animPhase);
        const prog = clamp(1 - this.phaseTimer / this.celebrationDuration, 0, 1);
        r.body.rotation.x = 0;
        r.body.rotation.y = 0;
        r.body.rotation.z = 0;
        if (p === this.lastScorerPlayer) {
          r.head.rotation.set(0, 0, 0);
          switch (this.celebrationStyle) {
            case 'KNEE_SLIDE':
              if (prog >= 0.42) {
                r.body.position.y = -0.34;
                r.body.rotation.x = -0.22;
                r.torso.rotation.x = -0.28;
                r.leftLeg.rotation.x = -0.85;
                r.rightLeg.rotation.x = -0.85;
                r.leftShin.rotation.x = 1.95;
                r.rightShin.rotation.x = 1.95;
                r.leftArm.rotation.x = -1.65;
                r.rightArm.rotation.x = -1.65;
                r.leftArm.rotation.z = 0.78;
                r.rightArm.rotation.z = -0.78;
                r.leftForearm.rotation.x = -0.35;
                r.rightForearm.rotation.x = -0.35;
              } else {
                r.body.position.y = Math.abs(c) * 0.08;
                r.leftLeg.rotation.x = s * 0.6;
                r.rightLeg.rotation.x = -s * 0.6;
                r.leftArm.rotation.x = -2.4;
                r.rightArm.rotation.x = -2.4;
              }
              break;
            case 'ARMS_SPREAD':
              r.body.position.y = Math.abs(c) * 0.08;
              r.body.rotation.z = Math.sin(p.animPhase * 0.45) * 0.16;
              r.torso.rotation.x = 0.15;
              r.leftLeg.rotation.x = s * 0.65;
              r.rightLeg.rotation.x = -s * 0.65;
              r.leftShin.rotation.x = Math.max(0, -c) * 0.7;
              r.rightShin.rotation.x = Math.max(0, c) * 0.7;
              r.leftArm.rotation.x = -0.1;
              r.rightArm.rotation.x = -0.1;
              r.leftArm.rotation.z = 1.45;
              r.rightArm.rotation.z = -1.45;
              r.leftForearm.rotation.x = 0;
              r.rightForearm.rotation.x = 0;
              break;
            case 'FIST_PUMP':
              r.body.position.y = Math.abs(s) * 0.24;
              r.torso.rotation.x = -0.12;
              r.leftLeg.rotation.x = s * 0.4;
              r.rightLeg.rotation.x = -s * 0.4;
              r.leftShin.rotation.x = Math.abs(c) * 0.5;
              r.rightShin.rotation.x = Math.abs(s) * 0.5;
              r.leftArm.rotation.x = s > 0 ? -2.75 : -0.8;
              r.rightArm.rotation.x = s > 0 ? -0.8 : -2.75;
              r.leftArm.rotation.z = 0;
              r.rightArm.rotation.z = 0;
              r.leftForearm.rotation.x = -0.65;
              r.rightForearm.rotation.x = -0.65;
              break;
            case 'SIUUU_JUMP': {
              // Iconic leap spin landing in wide power stance!
              const jumpPhase = clamp((prog - 0.35) / 0.35, 0, 1);
              if (prog >= 0.35 && prog < 0.72) {
                r.body.position.y = Math.sin(jumpPhase * Math.PI) * 0.68;
                r.body.rotation.y = jumpPhase * Math.PI;
                r.torso.rotation.x = -0.18;
                r.leftArm.rotation.x = -2.2;
                r.rightArm.rotation.x = -2.2;
                r.leftArm.rotation.z = 0.35;
                r.rightArm.rotation.z = -0.35;
              } else if (prog >= 0.72) {
                r.body.position.y = -0.08;
                r.torso.rotation.x = -0.16;
                r.leftLeg.rotation.x = 0.08;
                r.rightLeg.rotation.x = 0.08;
                r.leftLeg.rotation.z = 0.28;
                r.rightLeg.rotation.z = -0.28;
                r.leftArm.rotation.x = 0.35;
                r.rightArm.rotation.x = 0.35;
                r.leftArm.rotation.z = 0.85;
                r.rightArm.rotation.z = -0.85;
              }
              break;
            }
            case 'SALUTE':
              r.body.position.y = 0;
              r.torso.rotation.x = -0.06;
              r.rightArm.rotation.x = -2.45;
              r.rightArm.rotation.z = -0.38;
              r.rightForearm.rotation.x = -1.65;
              r.leftArm.rotation.x = 0.12;
              r.leftArm.rotation.z = 0.1;
              r.leftLeg.rotation.x = 0;
              r.rightLeg.rotation.x = 0;
              break;
            case 'SHUSH_RUN':
              r.body.position.y = Math.abs(c) * 0.07;
              r.torso.rotation.x = 0.12;
              r.rightArm.rotation.x = -2.1;
              r.rightArm.rotation.z = -0.25;
              r.rightForearm.rotation.x = -1.5;
              r.leftArm.rotation.x = -s * 0.6;
              r.leftLeg.rotation.x = s * 0.65;
              r.rightLeg.rotation.x = -s * 0.65;
              break;
            case 'SLIDE_BOW':
              r.body.position.y = prog >= 0.42 ? -0.32 : 0.05;
              r.torso.rotation.x = prog >= 0.42 ? 0.48 : 0.12;
              r.leftLeg.rotation.x = prog >= 0.42 ? -0.9 : s * 0.55;
              r.rightLeg.rotation.x = prog >= 0.42 ? -0.9 : -s * 0.55;
              r.leftShin.rotation.x = prog >= 0.42 ? 1.85 : 0.35;
              r.rightShin.rotation.x = prog >= 0.42 ? 1.85 : 0.35;
              r.leftArm.rotation.x = -0.6;
              r.rightArm.rotation.x = -0.6;
              r.leftArm.rotation.z = 1.05;
              r.rightArm.rotation.z = -1.05;
              break;
            case 'SPIN_PUMP':
              r.body.position.y = Math.abs(s) * 0.28;
              r.body.rotation.y = p.animPhase * 0.65;
              r.torso.rotation.x = -0.15;
              r.leftArm.rotation.x = -2.8;
              r.rightArm.rotation.x = -2.8;
              r.leftArm.rotation.z = 0.25;
              r.rightArm.rotation.z = -0.25;
              break;
            case 'HEART_HANDS':
              r.body.position.y = Math.abs(Math.sin(p.animPhase * 0.5)) * 0.12;
              r.torso.rotation.x = -0.08;
              r.leftArm.rotation.x = -1.55;
              r.rightArm.rotation.x = -1.55;
              r.leftArm.rotation.z = -0.45;
              r.rightArm.rotation.z = 0.45;
              r.leftForearm.rotation.x = -1.25;
              r.rightForearm.rotation.x = -1.25;
              break;
            case 'CALMA_DOWN':
              r.body.position.y = 0;
              r.torso.rotation.x = 0.08;
              r.leftArm.rotation.x = -0.75 + s * 0.25;
              r.rightArm.rotation.x = -0.75 + s * 0.25;
              r.leftArm.rotation.z = 0.55;
              r.rightArm.rotation.z = -0.55;
              r.leftForearm.rotation.x = -0.25;
              r.rightForearm.rotation.x = -0.25;
              break;
            case 'POINT_SKY':
              r.body.position.y = Math.abs(Math.sin(p.animPhase * 0.4)) * 0.14;
              r.torso.rotation.x = -0.20;
              r.head.rotation.x = -0.35;
              r.leftArm.rotation.x = -2.95;
              r.rightArm.rotation.x = -2.95;
              r.leftArm.rotation.z = 0.12;
              r.rightArm.rotation.z = -0.12;
              r.leftForearm.rotation.x = 0;
              r.rightForearm.rotation.x = 0;
              break;
            default:
              // BACKFLIP_HOP joyful tucked leap with arms raised skyward!
              r.body.position.y = Math.abs(Math.sin(p.animPhase * 0.9)) * 0.46;
              r.body.rotation.x = -Math.sin(p.animPhase * 0.9) * 0.65;
              r.torso.rotation.x = -0.18;
              r.leftLeg.rotation.x = 0.35;
              r.rightLeg.rotation.x = -0.25;
              r.leftShin.rotation.x = 0.65;
              r.rightShin.rotation.x = 0.65;
              r.leftArm.rotation.x = -2.85;
              r.rightArm.rotation.x = -2.85;
              r.leftArm.rotation.z = 0.35;
              r.rightArm.rotation.z = -0.35;
              r.leftForearm.rotation.x = -0.12;
              r.rightForearm.rotation.x = -0.12;
              break;
          }
        } else {
          // Converging teammates run & jump raising arms together!
          r.head.rotation.set(0, 0, 0);
          r.body.position.y = Math.abs(c) * 0.14;
          r.torso.rotation.x = -0.10;
          r.leftLeg.rotation.x = s * 0.55;
          r.rightLeg.rotation.x = -s * 0.55;
          r.leftShin.rotation.x = Math.max(0, -c) * 0.6;
          r.rightShin.rotation.x = Math.max(0, c) * 0.6;
          r.leftArm.rotation.x = -2.55;
          r.rightArm.rotation.x = -2.55;
          r.leftArm.rotation.z = 0.2;
          r.rightArm.rotation.z = -0.2;
          r.leftForearm.rotation.x = -0.2;
          r.rightForearm.rotation.x = -0.2;
        }
      } else if (speed > 0.35) {
        // Upgraded athletic running biomechanics: deeper sprint lean, knee drive, heel kick-up, counter-twist & turn banking!
        const sprintRatio = clamp((speed - 1.5) / 9.2, 0, 1);
        p.animPhase += dt * (5.2 + speed * 1.02);
        const amp = clamp(speed / 9.2, 0.22, 1.0) * (0.76 + sprintRatio * 0.16);
        const s = Math.sin(p.animPhase);
        const c = Math.cos(p.animPhase);
        let dYaw = p.targetYaw - p.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        const carryingBall = this.ball.owner === p;
        const lean = clamp(0.08 + sprintRatio * 0.22 + (carryingBall ? 0.08 : 0), 0.08, 0.36);
        r.body.rotation.x = carryingBall ? 0.06 * sprintRatio : 0;
        r.body.rotation.y = 0;
        r.body.rotation.z = clamp(-dYaw * (carryingBall ? 0.26 : 0.20) * (speed / 9.5), -0.23, 0.23);
        r.body.position.y = Math.abs(c) * (0.068 + sprintRatio * 0.036) * clamp(speed / 7.5, 0.2, 1);
        r.torso.rotation.x = lean;
        r.torso.rotation.y = s * (0.12 + sprintRatio * 0.06);
        r.head.rotation.set(-lean * 0.62, -r.torso.rotation.y * 0.55, 0);
        r.leftLeg.rotation.x = s * amp;
        r.rightLeg.rotation.x = -s * amp;
        r.leftLeg.rotation.z = 0;
        r.rightLeg.rotation.z = 0;
        // Crisp knee drive forward & sharp heel kick recovery backward
        r.leftShin.rotation.x = Math.max(0, -c) * amp * (1.12 + sprintRatio * 0.24) + (s < 0 ? 0.12 : 0);
        r.rightShin.rotation.x = Math.max(0, c) * amp * (1.12 + sprintRatio * 0.24) + (s > 0 ? 0.12 : 0);
        r.leftArm.rotation.x = -s * amp * (0.86 + sprintRatio * 0.18);
        // Raise right hand calling for the ball during open attacking runs!
        r.rightArm.rotation.x = p.raiseHand ? -2.75 : s * amp * (0.86 + sprintRatio * 0.18);
        r.leftArm.rotation.z = 0.06 + sprintRatio * 0.06;
        r.rightArm.rotation.z = -(0.06 + sprintRatio * 0.06);
        r.leftForearm.rotation.x = -0.82 - sprintRatio * 0.34;
        r.rightForearm.rotation.x = p.raiseHand ? -0.15 : -0.82 - sprintRatio * 0.34;
      } else if (isActive && this.ball.owner === p && this.isCloseControlHeld()) {
        // Custom Shielding / Close-Control Dribble Posture (arm outstretched, low hip!)
        const shieldWave = Math.sin(performance.now() * 0.011) * 0.22;
        r.body.position.y = -0.06;
        r.body.rotation.set(0, 0.35, -0.1);
        r.torso.rotation.x = 0.22;
        r.leftArm.rotation.z = 1.05;
        r.leftArm.rotation.x = -0.35;
        r.rightArm.rotation.z = -0.42;
        r.leftLeg.rotation.x = shieldWave;
        r.rightLeg.rotation.x = -shieldWave;
        r.leftShin.rotation.x = 0.36;
        r.rightShin.rotation.x = 0.36;
      } else if (!p.isGK && this.ball.owner && this.ball.owner.team !== p.team && Math.hypot(this.ball.x - p.x, this.ball.z - p.z) < 4.5 && speed < 3.6) {
        // Custom Defensive Jockey Stance (low center of gravity, balanced arms!)
        const shift = Math.sin(performance.now() * 0.008 + p.slotIndex) * 0.08;
        r.body.position.y = -0.11;
        r.body.rotation.set(0, shift, 0);
        r.torso.rotation.x = 0.28;
        r.leftLeg.rotation.z = 0.2;
        r.rightLeg.rotation.z = -0.2;
        r.leftShin.rotation.x = 0.45;
        r.rightShin.rotation.x = 0.45;
        r.leftArm.rotation.z = 0.65;
        r.rightArm.rotation.z = -0.65;
        r.leftForearm.rotation.x = -0.45;
        r.rightForearm.rotation.x = -0.45;
      } else if (p.stamina < 30) {
        // Custom Fatigued / Heavy Breathing Posture
        const puff = Math.sin(performance.now() * 0.007 + p.slotIndex);
        r.body.position.y = -0.04 + puff * 0.02;
        r.body.rotation.set(0, 0, 0);
        r.torso.rotation.x = 0.28 + puff * 0.06;
        r.head.rotation.set(0.14, 0, 0);
        r.leftLeg.rotation.x = -0.08;
        r.rightLeg.rotation.x = 0.08;
        r.leftShin.rotation.x = 0.18;
        r.rightShin.rotation.x = 0.18;
        r.leftArm.rotation.x = 0.28;
        r.rightArm.rotation.x = p.raiseHand ? -2.4 : 0.28;
        r.leftForearm.rotation.x = -0.1;
        r.rightForearm.rotation.x = -0.1;
      } else {
        // Athletic breathing idle stance
        const idle = Math.sin(performance.now() * 0.003 + p.slotIndex) * 0.025;
        r.body.rotation.x = 0;
        r.body.rotation.y = 0;
        r.body.rotation.z = 0;
        r.body.position.y = 0;
        r.torso.rotation.x = 0.04 + idle;
        r.torso.rotation.y = 0;
        r.head.rotation.set(0, 0, 0);
        r.leftLeg.rotation.x = -0.04;
        r.rightLeg.rotation.x = 0.04;
        r.leftLeg.rotation.z = 0;
        r.rightLeg.rotation.z = 0;
        r.leftShin.rotation.x = 0.08;
        r.rightShin.rotation.x = 0.08;
        r.leftArm.rotation.x = 0.1;
        r.rightArm.rotation.x = p.raiseHand ? -2.75 : -0.1;
        r.leftArm.rotation.z = 0;
        r.rightArm.rotation.z = 0;
        r.leftForearm.rotation.x = -0.2;
        r.rightForearm.rotation.x = p.raiseHand ? -0.15 : -0.2;
      }
    }

    // Wind flutter animation on all 4 stadium corner flags!
    if (this.stadium?.cornerFlags) {
      const tFlag = performance.now() * 0.0065;
      for (let i = 0; i < this.stadium.cornerFlags.length; i++) {
        this.stadium.cornerFlags[i].rotation.y = Math.sin(tFlag + i * 1.4) * 0.28;
      }
    }

    // Update 2 articulated Assistant Referees (Linesmen / حكم الراية) with ZERO per-frame array allocations!
    if (this.linesmen.length > 0) {
      let awayMax1 = -999;
      let awayMax2 = -999;
      let homeMin1 = 999;
      let homeMin2 = 999;
      for (const pl of this.players) {
        if (pl.sentOff) continue;
        if (pl.team === 'away') {
          if (pl.x > awayMax1) {
            awayMax2 = awayMax1;
            awayMax1 = pl.x;
          } else if (pl.x > awayMax2) {
            awayMax2 = pl.x;
          }
        } else {
          if (pl.x < homeMin1) {
            homeMin2 = homeMin1;
            homeMin1 = pl.x;
          } else if (pl.x < homeMin2) {
            homeMin2 = pl.x;
          }
        }
      }
      const awayOffsideLine = awayMax2 > -900 ? awayMax2 : this.spec.halfL * 0.5;
      const homeOffsideLine = homeMin2 < 900 ? homeMin2 : -this.spec.halfL * 0.5;
      const signalFlag = this.phase === 'OFFSIDE' || this.phase === 'THROW_IN' || this.phase === 'CORNER';

      for (const lm of this.linesmen) {
        const targetX = clamp(
          lm.zSide > 0 ? Math.max(0, Math.min(awayOffsideLine, this.spec.halfL - 2)) : Math.min(0, Math.max(homeOffsideLine, -this.spec.halfL + 2)),
          -this.spec.halfL + 1.5,
          this.spec.halfL - 1.5,
        );
        const dx = targetX - lm.x;
        const speedLm = Math.min(7.5, Math.abs(dx) * 3.2);
        lm.x = THREE.MathUtils.lerp(lm.x, targetX, 1 - Math.exp(-3.6 * dt));
        lm.rig.root.position.set(lm.x, 0, lm.zSide * (this.spec.halfW + 1.35));
        // Always face inward toward the pitch with slight shuffle toward run direction
        const baseYaw = lm.zSide > 0 ? Math.PI : 0;
        lm.rig.root.rotation.y = baseYaw + clamp(dx * 0.08, -0.35, 0.35);

        if (speedLm > 0.35) {
          lm.phase += dt * (4.2 + speedLm * 0.85);
          const ls = Math.sin(lm.phase);
          lm.rig.leftLeg.rotation.x = ls * 0.45;
          lm.rig.rightLeg.rotation.x = -ls * 0.45;
          lm.rig.leftArm.rotation.x = -ls * 0.38;
        } else {
          lm.rig.leftLeg.rotation.x = 0;
          lm.rig.rightLeg.rotation.x = 0;
          lm.rig.leftArm.rotation.x = 0;
        }
        // Raise checkered flag arm briskly when signaling OFFSIDE / THROW_IN / CORNER!
        lm.rig.rightArm.rotation.x = signalFlag ? -2.75 : -0.35 + Math.sin(lm.phase * 0.5) * 0.08;
        lm.rig.rightArm.rotation.z = signalFlag ? -0.18 : 0;
      }
    }

    // Subtle LED ad board scroll & crowd celebration bounce on goal
    if (this.stadium) {
      this.stadium.adBoardTex.offset.x = (this.stadium.adBoardTex.offset.x + dt * 0.045) % 1;
      if (this.phase === 'GOAL_CELEBRATION') {
        const bounce = Math.abs(Math.sin(performance.now() * 0.012)) * 0.45;
        this.crowdLiftMat.makeTranslation(0, bounce, 0);
        const count = Math.min(240, this.stadium.crowdBaseMatrices.length);
        for (let i = 0; i < count; i++) {
          this.crowdTmpMat.multiplyMatrices(this.crowdLiftMat, this.stadium.crowdBaseMatrices[i]);
          this.stadium.crowdMesh.setMatrixAt(i, this.crowdTmpMat);
        }
        this.stadium.crowdMesh.instanceMatrix.needsUpdate = true;
      }
    }
    void _vec3;
    void _targetVec;
  }

  private emitSnapshot(): void {
    const active = this.activeHumanPlayer;
      const myTeam: TeamSide =
        this.matchContext === 'REMOTE_LAN' && this.lanRole === 'GUEST' ? 'away' : 'home';
      const snap: MatchSnapshot = {
      phase: this.phase,
      half: this.half,
      clockSeconds: this.clockSeconds,
      scoreHome: this.stats.homeScore,
      scoreAway: this.stats.awayScore,
      paused: this.paused,
      activePlayerName: active
        ? this.settings.language === 'ar'
          ? active.profile.nameAr
          : active.profile.name
        : '',
      activePlayerNumber: active?.profile.number ?? 0,
      activePlayerStamina: Math.round(active?.stamina ?? 100),
      activePlayerHasBall: Boolean(active && this.ball.owner === active),
      activePlayerRole: active?.profile.position ?? 'ST',
      hasTeamPossession: this.ball.owner?.team === myTeam,
      setPieceTeam: this.setPieceTeam,
      lastEventText: this.lastEventText,
      commentaryText: this.commentator.getText(),
      lastScorerName: this.lastScorerName,
      lastScorerTeam: this.lastScorerTeam,
      lastScorerPlayer: this.lastScorerPlayer?.profile ?? null,
      chargeType: this.chargeType,
      chargePower: this.chargePower,
      inThrowIn: this.phase === 'THROW_IN',
      inThrowInHuman: this.phase === 'THROW_IN' && this.setPieceTeam === myTeam,
      inCorner: this.phase === 'CORNER',
      inCornerHuman: this.phase === 'CORNER' && this.setPieceTeam === myTeam,
      inKickoffHuman: this.phase === 'KICKOFF' && this.setPieceTeam === myTeam,
      inFreeKickHuman: this.phase === 'FREE_KICK' && this.setPieceTeam === myTeam,
      inPenaltyHuman: this.phase === 'PENALTY' && this.setPieceTeam === myTeam,
      inGoalKickHuman: this.phase === 'GOAL_KICK' && this.setPieceTeam === myTeam,
      weatherMode: this.settings.weather,
      shotElevation:
        this.phase === 'FREE_KICK' || this.phase === 'PENALTY'
          ? this.freeKickElev
          : (this.virtualInput.shotElevation ?? 0),
      shotCurve:
        this.phase === 'FREE_KICK' || this.phase === 'PENALTY'
          ? this.freeKickCurve
          : (this.virtualInput.shotCurve ?? 0),
      shotStyle: this.shotStyleSelected,
      freeKickAimZ: this.freeKickAimZ,
      freeKickGoalWidth: this.spec.goalWidth,
      onlineRole: this.matchContext === 'REMOTE_LAN' ? this.lanRole : null,
      onlineRoomCode: this.matchContext === 'REMOTE_LAN' ? this.lanRoomCode : '',
      onlinePingMs: this.matchContext === 'REMOTE_LAN' ? friendMatchClient.getPingMs() : 0,
      onlineConnected: this.matchContext === 'REMOTE_LAN' ? friendMatchClient.isOpen() : false,
      onlinePeerLeft: this.matchContext === 'REMOTE_LAN' ? this.lanPeerLeft : false,
      activeCamera: this.settings.camera,
      stats: { ...this.stats },
      homeKit: this.homeKit,
      awayKit: this.awayKit,
      speedKmh: Math.round(Math.hypot(this.ball.vx, this.ball.vz) * 3.6),
      lastShotKmh: this.lastShotKmh,
      coinsAwarded: this.coinsAwarded,
      isLocalMP: this.matchContext === 'LOCAL_MP' || this.matchContext === 'REMOTE_LAN',
      awayActiveName: this.awayHumanPlayer
        ? this.settings.language === 'ar'
          ? this.awayHumanPlayer.profile.nameAr
          : this.awayHumanPlayer.profile.name
        : '',
      activeSkillLabel: this.activeSkillLabel,
      introProgress:
        this.phase === 'INTRO_CINEMATIC'
          ? clamp(1 - this.phaseTimer / this.introDuration, 0, 1)
          : 1,
      homeTeamName: this.settings.language === 'ar' ? this.homeKit.nameAr : this.homeKit.name,
      awayTeamName: this.settings.language === 'ar' ? this.awayKit.nameAr : this.awayKit.name,
      coachName:
        this.settings.language === 'ar'
          ? getCoachById(this.settings.coachId).nameAr
          : getCoachById(this.settings.coachId).name,
      coachTacticLabel:
        this.settings.language === 'ar'
          ? getCoachById(this.settings.coachId).tacticLabelAr
          : getCoachById(this.settings.coachId).tacticLabel,
      teamChemistry: this.teamChemistry,
      subsRemaining: this.subsRemaining,
      counterAttackActive: this.counterAttackTimer > 0 && this.counterAttackTeam === 'home',
      addedMinutes: this.addedMinutes,
      isTraining: this.matchContext === 'TRAINING',
      trainingDrill: this.trainingDrill,
      trainingStats: { ...this.trainingStats },
      tacticStyle: this.settings.tacticStyle ?? 'BALANCED',
      tacticMentality: this.tacticMentality,
      fps: this.fpsGovernor.getFps(),
      graphicsTier: this.fpsGovernor.getActiveTier(),
      passCombo: this.arcade.homePassCombo,
      tifoActive: Boolean(this.tifoRig && this.tifoRig.activeTimer > 0),
      matchUpActive: Boolean(active && this.ball.owner !== active && this.isSecondDefHeld()),
      gkRushing: this.homeGkRushing,
      lastCardEvent: this.lastCardEvent,
      motmName:
        this.lastScorerName ||
        (active
          ? this.settings.language === 'ar'
            ? active.profile.nameAr
            : active.profile.name
          : ''),
      motmRating:
        this.phase === 'FULLTIME'
          ? Number(
              Math.min(
                9.9,
                7.2 +
                  (this.stats.homeScore > this.stats.awayScore ? 0.9 : 0.3) +
                  Math.min(1.5, this.stats.homeOnTarget * 0.22 + this.stats.homeTackles * 0.08),
              ).toFixed(1),
            )
          : 0,
      motmTeam: this.lastScorerTeam ?? (this.stats.homeScore >= this.stats.awayScore ? 'home' : 'away'),
      homeMomentum: Math.round(this.arcade.homeMomentum),
      homeFireActive: this.arcade.homeFireTimer > 0,
      homePassCombo: this.arcade.homePassCombo,
      activePlayerTier: active ? computeStatGapProfile(active.profile).tierLabel : 'BASE',
      activePlayerOvr: active?.profile.ovr ?? 0,
      acrobaticReady: Boolean(
        active &&
          !active.isGK &&
          ((!this.ball.owner &&
            this.ball.y >= 0.36 &&
            Math.hypot(this.ball.x - active.x, this.ball.z - active.z) < 4.8) ||
            (this.ball.owner === active && active.x > 6)),
      ),
      offsideTrapActive: this.offsideTrapTimer > 0,
      ballStyle: this.ballStyle,
      celebrationStyle: this.celebrationStyle,
      fireReady: this.arcade.homeFireTimer <= 0 && this.arcade.homeMomentum >= 65,
      challengeLabel:
        this.matchContext !== 'TRAINING'
          ? this.settings.language === 'ar'
            ? this.getCurrentChallenge().ar
            : this.getCurrentChallenge().en
          : '',
      challengeProgress: this.matchContext !== 'TRAINING' ? this.getCurrentChallenge().progress : '',
      challengeRewardCoins: this.getCurrentChallenge().reward,
      challengeCompleted: this.challengeCompleted,
      bonusCoinsEarned: this.bonusCoinsEarned,
      highlights: this.paused || this.phase === 'HALFTIME' || this.phase === 'FULLTIME' ? [...this.highlights] : this.highlights.slice(0, 3),
      minimap: {
        halfL: this.spec.halfL,
        halfW: this.spec.halfW,
        ballX: this.ball.x,
        ballZ: this.ball.z,
        players: this.players
          .filter((p) => !p.sentOff)
          .map((p) => ({
            x: p.x,
            z: p.z,
            team: p.team,
            active: p === active,
            hasBall: this.ball.owner === p,
            isGK: p.isGK,
          })),
      },
    };
    this.onSnapshot(snap);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.rafId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.keyDownHandler);
    window.removeEventListener('keyup', this.keyUpHandler);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.contextLostHandler);
    for (const unsub of this.lanUnsubs) unsub();
    this.lanUnsubs = [];
    this.lanChannel?.close();
    this.commentator.clear();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
