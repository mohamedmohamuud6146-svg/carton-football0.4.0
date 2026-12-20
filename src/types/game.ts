export type Language = 'ar' | 'en';
export type MatchMode = '11v11';
export type WeatherMode = 'DAY' | 'SUNSET' | 'NIGHT' | 'RAIN' | 'SNOW';
export type DifficultyLevel = 'BEGINNER' | 'EASY' | 'NORMAL' | 'HARD' | 'PRO' | 'LEGEND';
export type TacticStyle = 'BALANCED' | 'HIGH_PRESS' | 'COUNTER' | 'TIKI_TAKA';
export type TacticMentality = 'DEFENSIVE' | 'BALANCED' | 'ATTACKING';
export type MatchTempo = 'SLOW' | 'BALANCED' | 'FAST';
export type GraphicsQuality = 'AUTO' | 'SMOOTH' | 'BALANCED' | 'ULTRA';
export type CameraPreset =
  | 'FIRST_PERSON'
  | 'BROADCAST'
  | 'PES_WIDE'
  | 'WIDE'
  | 'DYNAMIC'
  | 'CLOSE'
  | 'TACTICAL'
  | 'GOAL_NET'
  | 'END_TO_END'
  | 'STADIUM_HIGH';
export type PassAssist = 'MANUAL' | 'BALANCED' | 'ASSISTED';
export type AimGuideMode = 'ALWAYS' | 'ON_HOLD' | 'OFF';
export type AppScreen =
  | 'MENU'
  | 'MATCH_HUB'
  | 'MATCH'
  | 'SQUAD'
  | 'REWARDS'
  | 'PACKS'
  | 'STORE'
  | 'CUP'
  | 'MULTIPLAYER'
  | 'SETTINGS'
  | 'ADMIN';

export type Position = 'GK' | 'CB' | 'LB' | 'RB' | 'CDM' | 'CM' | 'CAM' | 'LW' | 'RW' | 'ST';
export type Rarity = 'STANDARD' | 'ELITE' | 'EPIC' | 'LEGEND';
export type PlayingStyle =
  | 'GOAL_POACHER'
  | 'FOX_IN_BOX'
  | 'TARGET_MAN'
  | 'HOLE_PLAYER'
  | 'PLAYMAKER'
  | 'BOX_TO_BOX'
  | 'ANCHOR_MAN'
  | 'PROLIFIC_WINGER'
  | 'OFFENSIVE_FB'
  | 'BUILD_UP'
  | 'DESTROYER'
  | 'OFFENSIVE_GK'
  | 'DEFENSIVE_GK';

export type PlayerSkill =
  | 'ONE_TOUCH_PASS'
  | 'THROUGH_PASSING'
  | 'WEIGHTED_PASS'
  | 'PINPOINT_CROSS'
  | 'LONG_RANGE_SHOT'
  | 'FIRST_TIME_SHOT'
  | 'RISING_SHOT'
  | 'DIPPING_SHOT'
  | 'CHIP_SHOT'
  | 'OUTSIDE_CURLER'
  | 'DOUBLE_TOUCH'
  | 'MARSEILLE_TURN'
  | 'STEP_OVER'
  | 'DRAG_BACK'
  | 'LONG_THROW'
  | 'INTERCEPTION'
  | 'SLIDING_TACKLE'
  | 'AERIAL_SUPERIORITY'
  | 'GK_REFLEXES'
  | 'GK_1V1_SAVER';

export interface PlayerAttributes {
  pac: number;
  acc: number;
  sho: number;
  pas: number;
  dri: number;
  def: number;
  phy: number;
  sta: number;
  cur: number;
  pos: number;
}

/** Dedicated individual AI personality driving on-pitch behavior */
export interface PlayerAIPersonality {
  riskTaking: number; // 0..1 willingness for through-balls & long shots
  passBias: number; // 0..1 pass vs dribble preference
  shootRange: number; // meters from goal willing to shoot
  pressTendency: number; // 0..1 aggressive closing down
  runFrequency: number; // 0..1 making forward runs calling for ball
  composure: number; // 0..1 resistance to pressure mistakes
  sweeperRadius: number; // GK meters off line
  widthBias: number; // 0..1 hugs touchline vs stays central
}

export interface PlayerProfile {
  id: string;
  name: string;
  nameAr: string;
  shirtName: string;
  number: number;
  position: Position;
  ovr: number;
  rarity: Rarity;
  style: PlayingStyle;
  preferredFoot: 'R' | 'L';
  heightCm: number;
  skinTone: string;
  hairColor: string;
  hairStyle: 'short' | 'fade' | 'curly' | 'buzz' | 'swept';
  bootColor: string;
  club: string;
  attrs: PlayerAttributes;
  skills: PlayerSkill[];
  level: number;
}

export interface FormationSlot {
  role: Position;
  nx: number;
  nz: number;
}

export type FormationId = '4-3-3' | '4-4-2' | '3-5-2' | '1-2-1' | '2-2' | '1-1-2';

export interface TeamKit {
  name: string;
  nameAr: string;
  shortName: string;
  primary: string;
  secondary: string;
  shorts: string;
  socks: string;
  gkPrimary: string;
  gkSecondary: string;
  accent: string;
}

export interface PitchSpec {
  mode: MatchMode;
  length: number;
  width: number;
  halfL: number;
  halfW: number;
  goalWidth: number;
  goalHeight: number;
  goalDepth: number;
  penAreaLength: number;
  penAreaWidth: number;
  goalAreaLength: number;
  goalAreaWidth: number;
  penaltySpot: number;
  centerRadius: number;
  cornerRadius: number;
  runoffX: number;
  runoffZ: number;
}

/** Realistic proportional football size: diameter 0.36m — crisp & readable yet natural next to boots */
export const BALL_RADIUS = 0.18;
export const BALL_MASS = 0.43;
export const PLAYER_BASE_HEIGHT = 1.85;

/** Grand enlarged PES-scale stadium pitch giving every player wide tactical lanes & deep billowing nets */
export const PITCH_PRESETS: Record<MatchMode, PitchSpec> = {
  '11v11': {
    mode: '11v11',
    length: 124,
    width: 80,
    halfL: 62,
    halfW: 40,
    goalWidth: 10.8,
    goalHeight: 3.55,
    goalDepth: 4.1,
    penAreaLength: 19.0,
    penAreaWidth: 45,
    goalAreaLength: 6.8,
    goalAreaWidth: 21.0,
    penaltySpot: 12.2,
    centerRadius: 10.0,
    cornerRadius: 1.5,
    runoffX: 11,
    runoffZ: 10,
  },
};

export const FORMATIONS_11: Record<'4-3-3' | '4-4-2' | '3-5-2', FormationSlot[]> = {
  '4-3-3': [
    { role: 'GK', nx: -0.94, nz: 0 },
    { role: 'LB', nx: -0.66, nz: -0.72 },
    { role: 'CB', nx: -0.74, nz: -0.25 },
    { role: 'CB', nx: -0.74, nz: 0.25 },
    { role: 'RB', nx: -0.66, nz: 0.72 },
    { role: 'CDM', nx: -0.47, nz: 0 },
    { role: 'CM', nx: -0.34, nz: -0.38 },
    { role: 'CM', nx: -0.34, nz: 0.38 },
    { role: 'LW', nx: -0.14, nz: -0.68 },
    { role: 'ST', nx: -0.09, nz: 0 },
    { role: 'RW', nx: -0.14, nz: 0.68 },
  ],
  '4-4-2': [
    { role: 'GK', nx: -0.94, nz: 0 },
    { role: 'LB', nx: -0.68, nz: -0.72 },
    { role: 'CB', nx: -0.74, nz: -0.24 },
    { role: 'CB', nx: -0.74, nz: 0.24 },
    { role: 'RB', nx: -0.68, nz: 0.72 },
    { role: 'LW', nx: -0.38, nz: -0.70 },
    { role: 'CM', nx: -0.42, nz: -0.22 },
    { role: 'CM', nx: -0.42, nz: 0.22 },
    { role: 'RW', nx: -0.38, nz: 0.70 },
    { role: 'ST', nx: -0.10, nz: -0.23 },
    { role: 'ST', nx: -0.10, nz: 0.23 },
  ],
  '3-5-2': [
    { role: 'GK', nx: -0.94, nz: 0 },
    { role: 'CB', nx: -0.74, nz: -0.44 },
    { role: 'CB', nx: -0.76, nz: 0 },
    { role: 'CB', nx: -0.74, nz: 0.44 },
    { role: 'LB', nx: -0.42, nz: -0.76 },
    { role: 'CDM', nx: -0.48, nz: -0.18 },
    { role: 'CAM', nx: -0.28, nz: 0 },
    { role: 'CDM', nx: -0.48, nz: 0.18 },
    { role: 'RB', nx: -0.42, nz: 0.76 },
    { role: 'ST', nx: -0.09, nz: -0.23 },
    { role: 'ST', nx: -0.09, nz: 0.23 },
  ],
};

export const FORMATIONS_5: Record<'1-2-1' | '2-2' | '1-1-2', FormationSlot[]> = {
  '1-2-1': [
    { role: 'GK', nx: -0.90, nz: 0 },
    { role: 'CB', nx: -0.62, nz: 0 },
    { role: 'CM', nx: -0.36, nz: -0.52 },
    { role: 'CM', nx: -0.36, nz: 0.52 },
    { role: 'ST', nx: -0.12, nz: 0 },
  ],
  '2-2': [
    { role: 'GK', nx: -0.90, nz: 0 },
    { role: 'CB', nx: -0.60, nz: -0.36 },
    { role: 'CB', nx: -0.60, nz: 0.36 },
    { role: 'ST', nx: -0.16, nz: -0.38 },
    { role: 'ST', nx: -0.16, nz: 0.38 },
  ],
  '1-1-2': [
    { role: 'GK', nx: -0.90, nz: 0 },
    { role: 'CB', nx: -0.66, nz: 0 },
    { role: 'CAM', nx: -0.38, nz: 0 },
    { role: 'LW', nx: -0.14, nz: -0.46 },
    { role: 'RW', nx: -0.14, nz: 0.46 },
  ],
};

export const TEMPO_MULTIPLIERS: Record<MatchTempo, number> = {
  SLOW: 0.76,
  BALANCED: 0.88,
  FAST: 0.99,
};

export type MatchContextType = 'FRIENDLY' | 'CUP' | 'LOCAL_MP' | 'REMOTE_LAN' | 'TRAINING';

export type ControlMode = 'AUTO' | 'TOUCH' | 'DESKTOP';

export type TrainingDrill = 'FREE_PLAY' | 'SHOOTING' | 'CORNERS' | 'FREE_KICKS' | 'PENALTIES';

export interface TrainingStats {
  attempts: number;
  goals: number;
  saved: number;
  missed: number;
  streak: number;
  bestStreak: number;
  passesCompleted: number;
}

export interface GameSettings {
  language: Language;
  mode: MatchMode;
  weather: WeatherMode;
  difficulty: DifficultyLevel;
  tempo: MatchTempo;
  camera: CameraPreset;
  passAssist: PassAssist;
  aimGuides: AimGuideMode;
  matchMinutes: number;
  soundEnabled: boolean;
  soundVolume: number;
  commentaryEnabled: boolean;
  showOffsideLine: boolean;
  formation11: '4-3-3' | '4-4-2' | '3-5-2';
  formation5: '1-2-1' | '2-2' | '1-1-2';
  coachId: string;
  tacticRunsBehind: boolean;
  tacticQuickCounter: boolean;
  tacticLongShotDefense: boolean;
  homeTeamId?: string;
  awayTeamId?: string;
  homeUseClubSquad?: boolean;
  controlMode?: ControlMode;
  tacticStyle?: TacticStyle;
  graphicsQuality?: GraphicsQuality;
  stadiumId?: string;
  fpv5v5Enabled?: boolean;
  crowdChantsEnabled?: boolean;
  tacticLineHeight?: number;
  tacticWidth?: number;
  tacticPressing?: 'DROP_BACK' | 'BALANCED' | 'PRESS_HEAVY_TOUCH' | 'CONSTANT_PRESS';
  tacticBuildUp?: 'POSSESSION' | 'BALANCED' | 'LONG_DIRECT';
  tacticChanceCreation?: 'PATIENT' | 'DIRECT_PASSES' | 'FORWARD_RUNS';
  tacticFullbackJoin?: boolean;
  tacticCdmDrop?: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  language: 'ar',
  mode: '11v11',
  weather: 'NIGHT',
  difficulty: 'NORMAL',
  tempo: 'BALANCED',
  camera: 'BROADCAST',
  passAssist: 'BALANCED',
  aimGuides: 'ON_HOLD',
  matchMinutes: 3,
  soundEnabled: true,
  soundVolume: 0.72,
  commentaryEnabled: true,
  showOffsideLine: false,
  formation11: '4-3-3',
  formation5: '1-2-1',
  coachId: 'coach_counter',
  tacticRunsBehind: true,
  tacticQuickCounter: true,
  tacticLongShotDefense: true,
  homeTeamId: 'team_real_madrid',
  awayTeamId: 'team_barcelona',
  homeUseClubSquad: false,
  controlMode: 'AUTO',
  graphicsQuality: 'AUTO',
  fpv5v5Enabled: false,
  crowdChantsEnabled: true,
};

export type MatchPhase =
  | 'MENU_SHOWCASE'
  | 'INTRO_CINEMATIC'
  | 'KICKOFF'
  | 'PLAYING'
  | 'THROW_IN'
  | 'CORNER'
  | 'GOAL_KICK'
  | 'FREE_KICK'
  | 'PENALTY'
  | 'OFFSIDE'
  | 'GOAL_CELEBRATION'
  | 'HALFTIME'
  | 'FULLTIME';

export type TeamSide = 'home' | 'away';

export interface MinimapSnapshot {
  halfL: number;
  halfW: number;
  ballX: number;
  ballZ: number;
  players: Array<{
    x: number;
    z: number;
    team: TeamSide;
    active: boolean;
    hasBall: boolean;
    isGK: boolean;
  }>;
}

export type HighlightType =
  | 'GOAL'
  | 'SAVE'
  | 'POST_HIT'
  | 'PENALTY'
  | 'YELLOW_CARD'
  | 'RED_CARD'
  | 'OFFSIDE'
  | 'CORNER';

export interface MatchHighlight {
  id: string;
  type: HighlightType;
  minute: number;
  team: TeamSide;
  playerName: string;
  playerNameAr: string;
  x: number;
  z: number;
  detail: string;
  detailAr: string;
}

export interface MatchStats {
  homeScore: number;
  awayScore: number;
  homeShots: number;
  awayShots: number;
  homeOnTarget: number;
  awayOnTarget: number;
  homePasses: number;
  awayPasses: number;
  homePossessionTicks: number;
  awayPossessionTicks: number;
  homeSaves: number;
  awaySaves: number;
  homeTackles: number;
  awayTackles: number;
  homeCorners: number;
  awayCorners: number;
  homeThrowIns: number;
  awayThrowIns: number;
  homeFouls: number;
  awayFouls: number;
  homeOffsides: number;
  awayOffsides: number;
  homeYellowCards: number;
  awayYellowCards: number;
  homeRedCards: number;
  awayRedCards: number;
}

export interface MatchSnapshot {
  phase: MatchPhase;
  half: 1 | 2;
  clockSeconds: number;
  scoreHome: number;
  scoreAway: number;
  paused: boolean;
  activePlayerName: string;
  activePlayerNumber: number;
  activePlayerStamina: number;
  activePlayerHasBall: boolean;
  activePlayerRole: Position;
  hasTeamPossession: boolean;
  setPieceTeam: TeamSide | null;
  lastEventText: string;
  commentaryText: string;
  lastScorerName: string;
  lastScorerTeam: TeamSide | null;
  lastScorerPlayer?: PlayerProfile | null;
  chargeType: 'NONE' | 'SHOT' | 'PASS' | 'THROUGH' | 'CROSS' | 'THROW';
  chargePower: number;
  inThrowIn: boolean;
  inThrowInHuman: boolean;
  inCorner?: boolean;
  inCornerHuman?: boolean;
  inKickoffHuman?: boolean;
  inFreeKickHuman?: boolean;
  inPenaltyHuman?: boolean;
  inGoalKickHuman?: boolean;
  weatherMode?: WeatherMode;
  shotElevation?: number;
  shotCurve?: number;
  shotStyle?: ShotStyle;
  freeKickAimZ?: number;
  freeKickGoalWidth?: number;
  onlineRole?: 'HOST' | 'GUEST' | null;
  onlineRoomCode?: string;
  onlinePingMs?: number;
  onlineConnected?: boolean;
  onlinePeerLeft?: boolean;
  stats: MatchStats;
  homeKit: TeamKit;
  awayKit: TeamKit;
  minimap: MinimapSnapshot;
  speedKmh: number;
  lastShotKmh: number;
  coinsAwarded: number;
  isLocalMP: boolean;
  awayActiveName: string;
  activeSkillLabel: string;
  introProgress: number;
  homeTeamName: string;
  awayTeamName: string;
  coachName?: string;
  coachTacticLabel?: string;
  teamChemistry?: number;
  subsRemaining?: number;
  counterAttackActive?: boolean;
  addedMinutes?: number;
  highlights?: MatchHighlight[];
  activePlayerScreenX?: number;
  activePlayerScreenY?: number;
  isTraining?: boolean;
  trainingDrill?: TrainingDrill;
  trainingStats?: TrainingStats;
  tacticStyle?: TacticStyle;
  tacticMentality?: TacticMentality;
  fps?: number;
  graphicsTier?: 'SMOOTH' | 'BALANCED' | 'ULTRA';
  passCombo?: number;
  tifoActive?: boolean;
  matchUpActive?: boolean;
  gkRushing?: boolean;
  lastCardEvent?: RefereeCardEvent | null;
  motmName?: string;
  motmRating?: number;
  motmTeam?: TeamSide;
  homeMomentum?: number;
  homeFireActive?: boolean;
  homePassCombo?: number;
  activePlayerTier?: 'ICON' | 'STAR' | 'PRO' | 'BASE';
  activePlayerOvr?: number;
  acrobaticReady?: boolean;
  offsideTrapActive?: boolean;
  activeCamera?: CameraPreset;
  ballStyle?: 'CLASSIC' | 'GOLD' | 'NEON' | 'FIRE';
  celebrationStyle?: string;
  fireReady?: boolean;
  challengeLabel?: string;
  challengeProgress?: string;
  challengeRewardCoins?: number;
  challengeCompleted?: boolean;
  bonusCoinsEarned?: number;
  dribbleMode?: string;
  animState?: string;
  tacticLineHeight?: number;
  tacticWidth?: number;
  tacticPressing?: string;
  tacticBuildUp?: string;
  tacticFullbackJoin?: boolean;
  tacticCdmDrop?: boolean;
  playerLabels?: ProjectedPlayerLabel[];
  trainingOpponentMode?: TrainingOpponentMode;
  goalProbabilityPct?: number;
  varReview?: VarReviewState | null;
  replayActive?: boolean;
  replayProgress?: number;
  replayAvailable?: boolean;
}

export type TrainingOpponentMode = 'SOLO' | 'AI';

export interface VarReviewState {
  id: string;
  type: 'OFFSIDE' | 'GOAL_CHECK' | 'PENALTY_CHECK';
  verdict: 'OFFSIDE' | 'ONSIDE_GOAL' | 'PENALTY_CONFIRMED';
  marginCm: number;
  offsideLineX: number;
  attackerX: number;
  ballX: number;
  spotZ: number;
  team: TeamSide;
}

export interface ProjectedPlayerLabel {
  id: string;
  name: string;
  shirtNumber: number;
  team: TeamSide;
  screenX: number; // 0..1 normalized viewport X
  screenY: number; // 0..1 normalized viewport Y
  isActive: boolean;
  isCarrier: boolean;
  distanceScale: number;
}

export interface RefereeCardEvent {
  id: string;
  team: TeamSide;
  playerName: string;
  type: 'YELLOW' | 'SECOND_YELLOW' | 'RED';
}

export type ShotStyle =
  | 'NORMAL'
  | 'FINESSE'
  | 'CHIP'
  | 'DRIVEN'
  | 'STUNNING'
  | 'RISING'
  | 'DIPPING'
  | 'BLITZ_CURLER';

export interface RemoteGuestInput {
  mx: number;
  mz: number;
  sprint: boolean;
  pass: boolean;
  shoot: boolean;
  through: boolean;
  cross?: boolean;
  finesse?: boolean;
  chip?: boolean;
  driven?: boolean;
  stunning?: boolean;
  skill?: boolean;
  slide?: boolean;
  switchP?: boolean;
  blitz?: boolean;
  doubleTouch?: boolean;
  powerShot?: boolean;
  matchUp?: boolean;
  shotElev?: number;
  shotCurve?: number;
}

export interface OnlineRoomPlayer {
  id: string;
  name: string;
  teamId: string;
  ready: boolean;
  role: 'HOST' | 'GUEST';
}

export interface OnlineRoomInfo {
  code: string;
  status: 'LOBBY' | 'PLAYING';
  mode: MatchMode;
  weather: WeatherMode;
  stadiumId: string;
  matchMinutes: number;
  isPublic: boolean;
  host: OnlineRoomPlayer | null;
  guest: OnlineRoomPlayer | null;
  updatedAt: number;
}

export interface OnlineEmoteEvent {
  id: string;
  fromRole: 'HOST' | 'GUEST';
  fromName: string;
  emote: string;
}

export interface PackDefinition {
  id: string;
  name: string;
  nameAr: string;
  description: string;
  descriptionAr: string;
  cost: number;
  gpCost?: number;
  cardCount: number;
  odds: Record<Rarity, number>;
  accent: string;
}

export interface CoachPackDefinition {
  id: string;
  name: string;
  nameAr: string;
  description: string;
  descriptionAr: string;
  cost: number;
  gpCost?: number;
  cardCount: number;
  odds: Record<Rarity, number>;
  accent: string;
}

export interface PackOpeningRecord {
  id: string;
  packId: string;
  packNameAr: string;
  timestamp: number;
  cost: number;
  playerIds: string[];
  refundCoins: number;
}

export interface CupProgress {
  round: 1 | 2 | 3 | 4; // 1: QF, 2: SF, 3: Final, 4: Champion
  wins: number;
  titles: number;
  eliminated: boolean;
}

export interface DailyRewardTier {
  day: number; // 1..7
  coins: number;
  gp: number;
  packId?: string;
  labelEn: string;
  labelAr: string;
}

export interface SaveData {
  coins: number;
  gp: number;
  lastDailyClaimDate: string;
  dailyStreak: number;
  ownedPlayerIds: string[];
  ownedCoachIds: string[];
  lineup11Ids: string[];
  lineup5Ids: string[];
  playerLevels: Record<string, number>;
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  goalsScored: number;
  packHistory: PackOpeningRecord[];
  cup: CupProgress;
  settings: GameSettings;
  claimedEventIds?: string[];
  claimedGiftIds?: string[];
}

export interface LiveGameSettings {
  coinMultiplier: number;
  gpMultiplier: number;
  defaultWeather: WeatherMode;
  gkSaveCap: number;
  bonusPackDiscountPct: number;
  announcementAr: string;
  announcementEn: string;
  maintenanceNotice: boolean;
}

export interface LiveEvent {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  badgeAr: string;
  badgeEn: string;
  rewardCoins: number;
  rewardGp: number;
  accent: string;
  active: boolean;
  createdAt: number;
}

export interface CustomPackConfig {
  id: string;
  kind: 'PLAYER' | 'COACH';
  name: string;
  nameAr: string;
  description: string;
  descriptionAr: string;
  cost: number;
  gpCost?: number;
  cardCount: number;
  odds: Record<Rarity, number>;
  accent: string;
  active: boolean;
  createdAt: number;
}

export interface LiveGiftDrop {
  id: string;
  titleAr: string;
  titleEn: string;
  coins: number;
  gp: number;
  active: boolean;
  createdAt: number;
}

export interface LiveConfig {
  settings: LiveGameSettings;
  events: LiveEvent[];
  customPacks: CustomPackConfig[];
  gifts: LiveGiftDrop[];
  updatedAt: number;
}

export interface LiveBroadcastMessage {
  id: string;
  messageAr: string;
  messageEn: string;
  accent: string;
  ts: number;
}

export interface VirtualInputState {
  moveX: number;
  moveZ: number;
  sprint: boolean;
  passHeld: boolean;
  throughHeld: boolean;
  shootHeld: boolean;
  finesseShot?: boolean;
  chipHeld?: boolean;
  drivenHeld?: boolean;
  stunningHeld?: boolean;
  blitzCurlHeld?: boolean;
  shotElevation?: number; // -1 (low driven/dipping) .. 0 (normal) .. +1 (rising/loft/chip)
  shotCurve?: number; // -1 (curl left) .. 0 .. +1 (curl right)
  crossHeld: boolean;
  pressHeld: boolean;
  matchUpHeld?: boolean;
  gkRushHeld?: boolean;
  skillQueued: boolean;
  slideQueued: boolean;
  switchQueued: boolean;
}
