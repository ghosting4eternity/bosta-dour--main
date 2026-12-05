import {
  DEFAULT_EQUIPPED_COSMETICS,
  DEFAULT_OWNED_COSMETIC_IDS,
  equipCosmeticItem,
  purchaseCosmeticItem,
  type EquippedCosmetics,
  type ShopActionResult,
} from './cosmetics';
import {
  computeDifficultyPhase,
  ControlledEventDirector,
} from './events';
import {
  getStoredLanguage,
  getStoredSteeringSensitivity,
  type Language,
} from './i18n';
import {
  createLandmarkGates,
  DHAKA_LANDMARK_GATES,
  type GoldAwardStatus,
  type GroundCoordinates,
  LandmarkGate,
  type LandmarkGateData,
  type LandmarkGateResource,
  type LandmarkGateStyle,
} from './landmarks';
import { MAP_IDS, MAPS } from './maps';
import { PALETTE } from './palette';
import {
  resolveRoadZoneLayoutForBiome,
  resolveSlotArrangementRole,
  type SlotArrangementRole,
  validateAndPlaceProp,
} from './placement';
import {
  createEmptyProgress,
  LocalStorageProgressAdapter,
  PLATINUM_DISTANCE_THRESHOLD_M,
  type PersistentProgress,
  type ProgressStorageAdapter,
} from './persistence';
import {
  createRoadNetworkGraph,
  type RoadNetworkGraph,
  type WorldPos3,
} from './roadGraph';
import {
  getBusStopAt,
  getCycleLengthForMap,
  getIntersectionAt,
  isInsideIntersectionApron,
  isSpanCrossingIntersectionBuildingGap,
  BUS_STOPS,
  INTERSECTIONS,
} from './roadNetwork';
import {
  sampleRoadWidthScaleAt,
} from './roadSpline';
import {
  clampSteeringSensitivity,
  getObstacleHalfLat,
  PLAYER_HALF_LAT,
} from './steering';
import {
  BUILDING_SLOT_SPACING_X,
  getPermanentShopForSlot,
  type ShopIdentity,
} from './shops';
import { CHILDHOOD_STORIES, getEnvironmentalMomentNote } from './stories';
import {
  createDefaultTrafficAgent,
  stepPedestrianAnimations,
  stepTrafficSimulation,
} from './traffic';
import type {
  AchievementToast,
  ActiveBranchState,
  ActiveSpecialMoment,
  BranchArmChoice,
  CaptionPopup,
  CoinEntity,
  DifficultyPhase,
  DistrictSegmentDef,
  GamePhase,
  HudSnapshot,
  LandmarkToast,
  LaneIndex,
  MapDef,
  MapId,
  ObstacleEntity,
  ObstacleKind,
  Particle,
  PlayerState,
  PropEntity,
  PropKind,
  ReflexFeedbackPopup,
  ReflexRunStats,
  WireSpanEntity,
} from './types';
import { generateWireSpansForPole } from './wireNetwork';
import {
  getDistrictInfrastructureProfile,
  MAP_DISTRICTS,
  sampleEnvironmentAt,
  type SampledEnvironment,
} from './worldSegments';

export {
  BUILDING_SLOT_SPACING_X,
  createLandmarkGates,
  DHAKA_LANDMARK_GATES,
  getPermanentShopForSlot,
  LandmarkGate,
  MAP_IDS,
  type GoldAwardStatus,
  type GroundCoordinates,
  type LandmarkGateData,
  type LandmarkGateResource,
  type LandmarkGateStyle,
  type ShopIdentity,
};

// Physics & feel constants
export const GRAVITY = 1520;
export const AUTO_HOP_VZ = 405;
export const HIGH_HOP_VZ = 615;
export const FAST_FALL_VZ = -860;
export const LANE_LERP_SPEED = 29;
export const PLAYER_HALF_X = 0.26;
export const OVERHEAD_CLEARANCE_Z = 62;

export const OBSTACLE_CONFIG: Record<
  ObstacleKind,
  {
    footprintX: number;
    height: number;
    minHeight?: number;
    counterAction: 'dodge' | 'jump' | 'fast_fall';
    deathLabel: string;
    captions: string[];
  }
> = {
  POTHOLE: {
    footprintX: 0.56,
    height: 18,
    counterAction: 'jump',
    deathLabel: 'Tripped in a pothole',
    captions: [
      'Monsoon potholes slow every journey—mind your step!',
      'Broken asphalt hits hard—watch for potholes ahead!',
    ],
  },
  MANHOLE: {
    footprintX: 0.62,
    height: 44,
    counterAction: 'jump',
    deathLabel: 'Fell into an open manhole',
    captions: [
      'Open manholes: a real danger on our roads.',
      'Missing manhole covers turn daily walks into hazards.',
    ],
  },
  SPEED_BREAKER: {
    footprintX: 0.9,
    height: 18,
    counterAction: 'jump',
    deathLabel: 'Tripped over a speed breaker',
    captions: [
      'Watch for yellow-and-black speed breakers outside schools!',
      'Speed hump ahead—time your hop smoothly!',
    ],
  },
  ROADWORK_BARRICADE: {
    footprintX: 1.05,
    height: 54,
    counterAction: 'jump',
    deathLabel: 'Crashed into roadwork barricades',
    captions: [
      'Road repair barricades block the lane—leap right over or switch lanes!',
      'Ongoing street work ahead—react fast!',
    ],
  },
  VENDING_CART: {
    footprintX: 1.15,
    height: 76,
    counterAction: 'dodge',
    deathLabel: 'Bumped into a roadside vending cart',
    captions: [
      'A fruit and snack pushcart rests in the market lane—switch lanes!',
      'Busy bazaar pushcarts fill the street—dodge cleanly!',
    ],
  },
  FALLEN_BRANCH: {
    footprintX: 0.78,
    height: 36,
    counterAction: 'jump',
    deathLabel: 'Tripped on a fallen monsoon branch',
    captions: [
      'A monsoon breeze dropped a branch across the road—jump right over!',
      'Fallen tree branch ahead on the wet path!',
    ],
  },
  BUS: {
    footprintX: 1.5,
    height: 145,
    counterAction: 'dodge',
    deathLabel: 'Hit by a speeding bus',
    captions: [
      'Reckless bus overtaking leaves zero room on the road.',
      'Speeding city buses claim the lane—dodge sideways!',
    ],
  },
  TRUCK: {
    footprintX: 1.45,
    height: 140,
    counterAction: 'dodge',
    deathLabel: 'Blocked by a cargo truck',
    captions: [
      'Overloaded cargo trucks rumble through tight city corridors!',
      'Watch the lane—highway trucks barrel straight down the road!',
    ],
  },
  CNG_TRAFFIC: {
    footprintX: 0.95,
    height: 92,
    counterAction: 'dodge',
    deathLabel: 'Clipped by a CNG ("Dhaka’s Tesla")',
    captions: [
      'Watch out—that CNG ("Bangla Tesla") just squeezed through an impossible gap!',
      'Sudden lane switches and brake checks by CNGs demand sharp reflexes!',
    ],
  },
  CAR: {
    footprintX: 1.1,
    height: 82,
    counterAction: 'dodge',
    deathLabel: 'Collided with a sedan',
    captions: [
      'Double-parked commuter cars squeeze busy intersections!',
      'Peak-hour gridlock leaves narrow escape lanes.',
    ],
  },
  MOTORCYCLE: {
    footprintX: 0.72,
    height: 86,
    counterAction: 'dodge',
    deathLabel: 'Clipped by a weaving motorbike',
    captions: [
      'Motorbikes darting between lanes catch runners off-guard!',
      'Keep clear of fast commuter bikes weaving down the road.',
    ],
  },
  RAIN_PUDDLE: {
    footprintX: 0.65,
    height: 14,
    counterAction: 'jump',
    deathLabel: 'Slipped in a rain puddle',
    captions: [
      'Rainwater pooled across the mud path—hop or step around!',
      'Splash! Wet afternoon puddles hide slippery ruts.',
    ],
  },
  WOOD_LOG: {
    footprintX: 0.62,
    height: 40,
    counterAction: 'jump',
    deathLabel: 'Tripped over stacked bamboo and timber',
    captions: [
      'Bamboo and logs resting beside the path—jump right over!',
      'Watch for fallen timber along the village track!',
    ],
  },
  BICYCLE: {
    footprintX: 0.78,
    height: 78,
    counterAction: 'dodge',
    deathLabel: 'Bumped into a passing bicycle',
    captions: [
      'Ring-ring! A bicycle rides down the lane.',
      'Neighbourhood bicycles weave quickly—switch lanes!',
    ],
  },
  VAN_CART: {
    footprintX: 1.12,
    height: 70,
    counterAction: 'dodge',
    deathLabel: 'Blocked by a pedal van cart',
    captions: [
      'A flatbed van cart rolls down the market lane!',
      'Watch out for loaded pedal vans carrying village produce.',
    ],
  },
  RICKSHAW_TRAFFIC: {
    footprintX: 0.92,
    height: 88,
    counterAction: 'dodge',
    deathLabel: 'Collided with a cycle rickshaw',
    captions: [
      'Cycle rickshaws ring their brass bells down busy lanes!',
      'Watch out for oncoming rickshaws along the carriageway!',
    ],
  },
  EASY_BIKE: {
    footprintX: 1.02,
    height: 92,
    counterAction: 'dodge',
    deathLabel: 'Clipped by an easy-bike',
    captions: [
      'Battery easy-bikes hum swiftly down neighbourhood corridors!',
      'Give room to wide-canopy easy-bikes cruising through the lane.',
    ],
  },
  LEGUNA: {
    footprintX: 1.28,
    height: 108,
    counterAction: 'dodge',
    deathLabel: 'Blocked by a leguna passenger van',
    captions: [
      'Leguna passenger vans dart across busy intersections!',
      'Keep clear of fast legunas picking up commuters ahead!',
    ],
  },
  OVERHEAD_BARRIER: {
    footprintX: 0.95,
    height: 165,
    minHeight: OVERHEAD_CLEARANCE_Z,
    counterAction: 'fast_fall',
    deathLabel: 'Hit an overhead street barrier mid-air',
    captions: [
      'Low overhead barrier! Fast-fall (S/Down) or switch lanes to pass under!',
      'Stay low under the overhead bar—press S or Down after jumping!',
    ],
  },
  CONSTRUCTION_GANTRY: {
    footprintX: 1.05,
    height: 168,
    minHeight: OVERHEAD_CLEARANCE_Z,
    counterAction: 'fast_fall',
    deathLabel: 'Struck overhead bamboo scaffolding',
    captions: [
      'Bamboo construction gantry overhead—drop fast or switch lanes!',
      'Mind your head! Fast-fall quickly underneath the repair gantry!',
    ],
  },
};

export interface GameEvents {
  onHop?: (high: boolean) => void;
  onLaneSwitch?: () => void;
  onFastFall?: () => void;
  onDodge?: (perfect: boolean) => void;
  onCombo?: (comboCount: number) => void;
  onEventWarning?: () => void;
  onTrafficHorn?: (heavy?: boolean) => void;
  onRickshawBell?: (pan?: number) => void;
  onCngSputter?: (pan?: number) => void;
  onMotoRev?: (pan?: number) => void;
  onBusAirBrake?: (pan?: number) => void;
  onCoin?: () => void;
  onHistoricalCoin?: () => void;
  onDouble2X?: () => void;
  onMagnet?: () => void;
  onPlatinumUnlock?: () => void;
  onStumble?: () => void;
  onCrash?: () => void;
  onLandmark?: () => void;
  onRevive?: () => void;
}

export const POWERUP_DURATION_SEC = 10;
export const MAGNET_RADIUS_X = 7.5;
export const MAGNET_RADIUS_Y = 2.3;
export const HISTORICAL_COIN_GOLD_AWARD = 2;

export function getTotalHistoricalCatalogCount(): number {
  return MAP_IDS.reduce((sum, id) => sum + MAPS[id].landmarks.length, 0);
}

const PARTICLE_POOL_SIZE = 96;

export class BostaEngine {
  public phase: GamePhase = 'title';
  public lockedMapId: MapId | null = null;
  public currentMap: MapDef = MAPS.dhaka;
  public currentDistrict: DistrictSegmentDef = MAP_DISTRICTS.dhaka[0];

  // Player state in ground space
  public playerX = 0;
  public lane: LaneIndex = 0;
  public lanePos = 0;
  public steerInput = 0;
  public steerVel = 0;
  public steerAngleRad = 0;
  public steeringSensitivity = getStoredSteeringSensitivity();
  private legacyLaneTarget: LaneIndex | null = null;
  public z = 0;
  public vz = AUTO_HOP_VZ;
  public playerState: PlayerState = 'HOP';
  public scaleX = 1;
  public scaleY = 1;

  // Input buffers
  private hopBufferTimer = 0;
  private isHighJumping = false;
  private fastFallRequested = false;

  // Progression & bounce-back state
  public coins = 0;
  public gold = 0;
  public totalDistanceRun = 0;
  public lastCheckpointX = 0;
  public lastCheckpointId = 'start';
  public lastCheckpointName = 'Start Line';
  public triggeredCheckpointIds: string[] = [];
  public triggeredHistoricalGateIds: string[] = [];
  public revivesUsed = 0;
  public bestDistance = 0;

  // Power-ups & persistent milestone state
  public doubleCoinsTimer = 0;
  public magnetTimer = 0;
  public lifetimeDistanceMetres = 0;
  public platinumUnlocked = false;
  public platinumUnlockedAt: string | null = null;
  public discoveredHistoricalIds: string[] = [];
  public totalCoinsCollectedLifetime = 0;
  public walletCoins = 0;
  public walletGold = 0;
  public ownedCosmeticIds: string[] = [...DEFAULT_OWNED_COSMETIC_IDS];
  public equippedCosmetics: EquippedCosmetics = { ...DEFAULT_EQUIPPED_COSMETICS };

  // Speed & recovery timers
  public speedMult = 1;
  private stumbleHoldTimer = 0;
  private stumbleRecoverTimer = 0;
  public invulnTimer = 0;
  private deathDelayTimer = 0;
  public deathReason = '';

  // Camera & juice
  public hitstopTimer = 0;
  public trauma = 0;
  public hitFlashTimer = 0;
  public titleScrollX = 0;
  public simTimeSec = 0;

  // World entities
  public obstacles: ObstacleEntity[] = [];
  public coinItems: CoinEntity[] = [];
  public landmarks: LandmarkGate[] = [];
  public props: PropEntity[] = [];
  public wireSpans: WireSpanEntity[] = [];
  public particles: Particle[] = [];

  // UI notifications
  public caption: CaptionPopup | null = null;
  public landmarkToast: LandmarkToast | null = null;
  public achievementToast: AchievementToast | null = null;

  // Reflex Mode gameplay metrics & adaptive pacing
  public combo = 0;
  public bestCombo = 0;
  public scoreMultiplier = 1;
  public obstaclesAvoided = 0;
  public successfulJumps = 0;
  public successfulFastFalls = 0;
  public successfulDodges = 0;
  public nearMisses = 0;
  public perfectDodges = 0;
  public missedOpportunities = 0;
  public reflexBonusPoints = 0;
  public specialMomentsCompleted = 0;
  public difficultyPhase: DifficultyPhase = 'beginner';
  public performanceEma = 0.55;
  public activeMoment: ActiveSpecialMoment | null = null;
  public reflexFeedback: ReflexFeedbackPopup | null = null;
  private reactionTimesMs: number[] = [];
  private lastLaneSwitchTimeSec = -99;
  private lastJumpTimeSec = -99;
  private lastFastFallTimeSec = -99;
  private straightPropSlotCursor = 0;
  private straightWorldCursor = 10;
  private straightLastPole: Record<-1 | 1, PropEntity | null> = { '-1': null, '1': null };
  private straightLastBuilding: Record<-1 | 1, PropEntity | null> = { '-1': null, '1': null };
  private straightLastCrossWireX = -999;

  // Retained lightweight references for compatibility (always straight heading = 0)
  public activeBranch: ActiveBranchState | null = null;
  private eventDirector = new ControlledEventDirector();
  public roadGraph!: RoadNetworkGraph;
  public currentSegmentId = '';
  public previousSegmentId: string | null = null;
  public segmentS = 0;
  public playerHeadingRad = 0;
  public playerWorldPos: WorldPos3 = { wx: 0, wy: 0, wz: 0 };
  public roadCenterWorldPos: WorldPos3 = { wx: 0, wy: 0, wz: 0 };
  public targetSegmentId: string | null = null;
  public targetBranchArm: BranchArmChoice | null = null;
  public activeTransition: null = null;

  private nextEntityId = 1;
  private nextLandmarkCycle = 0;
  private nextDoubleSpawnX = 62;
  private nextMagnetSpawnX = 88;
  private particleCursor = 0;
  private rngSeed = 1337;
  private events: GameEvents;
  private lastDistrictId = '';
  private lastBiomeNoteKey = '';
  private progressStorage: ProgressStorageAdapter;
  private unsavedDistanceAccum = 0;
  public language: Language = getStoredLanguage();

  constructor(events: GameEvents = {}, progressStorage?: ProgressStorageAdapter) {
    this.events = events;
    this.progressStorage = progressStorage ?? new LocalStorageProgressAdapter();
    const saved = this.progressStorage.load();
    this.lifetimeDistanceMetres = saved.lifetimeDistanceMetres;
    this.bestDistance = saved.bestSingleRunMetres;
    this.platinumUnlocked = saved.platinumUnlocked;
    this.platinumUnlockedAt = saved.platinumUnlockedAt;
    this.discoveredHistoricalIds = [...saved.discoveredHistoricalIds];
    this.totalCoinsCollectedLifetime = saved.totalCoinsCollected;
    this.walletCoins = saved.walletCoins;
    this.walletGold = saved.walletGold;
    this.ownedCosmeticIds = [...saved.ownedCosmeticIds];
    this.equippedCosmetics = { ...saved.equippedCosmetics };

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        groundX: 0,
        groundY: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        size: 4,
        color: PALETTE.marigoldGold,
      });
    }
    this.setupMap('dhaka', true);
  }

  private persistProgress(): void {
    const data: PersistentProgress = {
      lifetimeDistanceMetres: this.lifetimeDistanceMetres,
      bestSingleRunMetres: this.bestDistance,
      platinumUnlocked: this.platinumUnlocked,
      platinumUnlockedAt: this.platinumUnlockedAt,
      discoveredHistoricalIds: [...this.discoveredHistoricalIds],
      totalCoinsCollected: this.totalCoinsCollectedLifetime,
      walletCoins: this.walletCoins,
      walletGold: this.walletGold,
      ownedCosmeticIds: [...this.ownedCosmeticIds],
      equippedCosmetics: { ...this.equippedCosmetics },
    };
    this.progressStorage.save(data);
  }

  public setLanguage(lang: Language): void {
    this.language = lang;
  }

  public purchaseCosmetic(itemId: string): ShopActionResult {
    const res = purchaseCosmeticItem(
      {
        walletCoins: this.walletCoins,
        walletGold: this.walletGold,
        ownedCosmeticIds: this.ownedCosmeticIds,
        equippedCosmetics: this.equippedCosmetics,
      },
      itemId
    );
    if (res.ok) {
      this.walletCoins = res.nextState.walletCoins;
      this.walletGold = res.nextState.walletGold;
      this.ownedCosmeticIds = [...res.nextState.ownedCosmeticIds];
      this.equippedCosmetics = { ...res.nextState.equippedCosmetics };
      this.persistProgress();
    }
    return res;
  }

  public equipCosmetic(itemId: string): ShopActionResult {
    const res = equipCosmeticItem(
      {
        walletCoins: this.walletCoins,
        walletGold: this.walletGold,
        ownedCosmeticIds: this.ownedCosmeticIds,
        equippedCosmetics: this.equippedCosmetics,
      },
      itemId
    );
    if (res.ok) {
      this.equippedCosmetics = { ...res.nextState.equippedCosmetics };
      this.persistProgress();
    }
    return res;
  }

  public resetAllProgress(): void {
    const empty = createEmptyProgress();
    this.lifetimeDistanceMetres = empty.lifetimeDistanceMetres;
    this.bestDistance = empty.bestSingleRunMetres;
    this.platinumUnlocked = empty.platinumUnlocked;
    this.platinumUnlockedAt = empty.platinumUnlockedAt;
    this.discoveredHistoricalIds = [];
    this.totalCoinsCollectedLifetime = 0;
    this.walletCoins = 0;
    this.walletGold = 0;
    this.ownedCosmeticIds = [...empty.ownedCosmeticIds];
    this.equippedCosmetics = { ...empty.equippedCosmetics };
    this.unsavedDistanceAccum = 0;
    this.progressStorage.save(empty);
  }

  public isMapLocked(): boolean {
    return (
      this.lockedMapId !== null &&
      (this.phase === 'playing' || this.phase === 'paused' || this.phase === 'revive')
    );
  }

  private nextRandom(): number {
    this.rngSeed = (this.rngSeed * 1664525 + 1013904223) >>> 0;
    return this.rngSeed / 4294967296;
  }

  public startNewRun(startMapId: MapId = 'dhaka'): void {
    const validMapId: MapId = MAPS[startMapId] ? startMapId : 'dhaka';
    this.coins = 0;
    this.gold = 0;
    this.totalDistanceRun = 0;
    this.doubleCoinsTimer = 0;
    this.magnetTimer = 0;
    this.revivesUsed = 0;
    this.deathReason = '';
    this.achievementToast = null;
    this.unsavedDistanceAccum = 0;
    this.lockedMapId = validMapId;
    this.setupMap(validMapId, false);
    this.phase = 'playing';
  }

  public returnToTitle(previewMapId?: MapId): void {
    this.persistProgress();
    const targetMap = previewMapId && MAPS[previewMapId] ? previewMapId : this.currentMap.id;
    this.lockedMapId = null;
    this.phase = 'title';
    this.setupMap(targetMap, true);
  }

  public selectTitleMap(mapId: MapId): boolean {
    if (this.phase !== 'title' || this.isMapLocked()) {
      return false;
    }
    if (!MAPS[mapId]) return false;
    this.setupMap(mapId, true);
    return true;
  }

  public setupMap(mapId: MapId, isTitlePreview: boolean): void {
    // Enforce map lock while a run is active
    if (!isTitlePreview && this.isMapLocked() && this.lockedMapId && mapId !== this.lockedMapId) {
      return;
    }

    const mapIndex = MAP_IDS.indexOf(mapId);
    this.currentMap = MAPS[mapId];
    this.currentDistrict = MAP_DISTRICTS[mapId][0];
    this.lastDistrictId = this.currentDistrict.id;
    this.rngSeed = 4099 + Math.max(0, mapIndex) * 7919;
    this.playerX = 0;
    this.lane = 0;
    this.lanePos = 0;
    this.steerInput = 0;
    this.steerVel = 0;
    this.steerAngleRad = 0;
    this.legacyLaneTarget = null;
    this.z = 0;
    this.vz = AUTO_HOP_VZ;
    this.playerState = 'HOP';
    this.scaleX = 1;
    this.scaleY = 1;
    this.speedMult = 1;
    this.stumbleHoldTimer = 0;
    this.stumbleRecoverTimer = 0;
    this.invulnTimer = 0;
    this.deathDelayTimer = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.hitFlashTimer = 0;
    this.hopBufferTimer = 0;
    this.isHighJumping = false;
    this.fastFallRequested = false;
    this.titleScrollX = 0;
    this.simTimeSec = 0;
    this.lastCheckpointX = 0;
    this.lastCheckpointId = `${mapId}_start`;
    this.lastCheckpointName = `${this.currentMap.name} Start`;
    this.triggeredCheckpointIds = [];
    this.triggeredHistoricalGateIds = [];
    this.caption = null;
    this.lastBiomeNoteKey = '';
    const story = CHILDHOOD_STORIES[mapId];
    const distSub =
      this.language === 'en'
        ? this.currentDistrict.subtitle
        : (this.currentDistrict.subtitleBn ?? this.currentDistrict.subtitle);
    this.landmarkToast = isTitlePreview
      ? null
      : this.language === 'en'
        ? {
            name: `${this.currentMap.name} (${story.childNameEn}) · ${this.currentDistrict.name}`,
            history: distSub,
            badge: `${story.childNameEn}’s Neighbourhood`,
            timer: 3.0,
          }
        : {
            name: `${this.currentMap.nameBn} (${story.childNameBn}) · ${this.currentDistrict.nameBn}`,
            history: distSub,
            badge: `${story.childNameBn}-এর বিকেল`,
            timer: 3.0,
          };

    this.obstacles = [];
    this.coinItems = [];
    this.props = [];
    this.wireSpans = [];
    this.landmarks = [];
    this.nextLandmarkCycle = 0;
    this.nextDoubleSpawnX = 62;
    this.nextMagnetSpawnX = 88;
    this.activeBranch = null;
    this.eventDirector.reset();
    this.clearParticles();

    // Reset Reflex Mode metrics
    this.combo = 0;
    this.bestCombo = 0;
    this.scoreMultiplier = 1;
    this.obstaclesAvoided = 0;
    this.successfulJumps = 0;
    this.successfulFastFalls = 0;
    this.successfulDodges = 0;
    this.nearMisses = 0;
    this.perfectDodges = 0;
    this.missedOpportunities = 0;
    this.reflexBonusPoints = 0;
    this.specialMomentsCompleted = 0;
    this.difficultyPhase = 'beginner';
    this.performanceEma = 0.55;
    this.activeMoment = null;
    this.reflexFeedback = null;
    this.reactionTimesMs = [];
    this.lastLaneSwitchTimeSec = -99;
    this.lastJumpTimeSec = -99;
    this.lastFastFallTimeSec = -99;

    // Straight corridor geometry (zero turning)
    this.roadGraph = createRoadNetworkGraph(mapId);
    this.currentSegmentId = this.roadGraph.rootSegmentId;
    this.previousSegmentId = null;
    this.segmentS = 0;
    this.playerHeadingRad = 0;
    this.targetSegmentId = null;
    this.targetBranchArm = null;
    this.activeTransition = null;
    this.straightPropSlotCursor = 0;
    this.straightWorldCursor = 10;
    this.straightLastPole = { '-1': null, '1': null };
    this.straightLastBuilding = { '-1': null, '1': null };
    this.straightLastCrossWireX = -999;
    this.syncPlayerWorldStraight();

    if (!isTitlePreview) {
      this.ensureLandmarksAhead(this.currentMap.cycleLengthTiles);
      this.ensureStraightPropsAhead(44);
      this.ensureStraightWorldAhead(36);
    } else {
      this.ensureStraightPropsAhead(44);
    }
  }

  private clearParticles(): void {
    for (const p of this.particles) {
      p.active = false;
    }
  }

  public spawnParticles(
    groundX: number,
    groundY: number,
    z: number,
    count: number,
    color: string,
    speed = 1.6
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = speed * (0.45 + Math.random() * 0.75);
      p.active = true;
      p.groundX = groundX;
      p.groundY = groundY;
      p.segmentId = this.currentSegmentId;
      p.segmentS = this.segmentS + (groundX - this.playerX);
      p.z = z;
      p.vx = Math.cos(angle) * spd * 0.4;
      p.vy = Math.sin(angle) * spd * 0.7;
      p.vz = 90 + Math.random() * 140;
      p.maxLife = 0.34 + Math.random() * 0.28;
      p.life = p.maxLife;
      p.size = 4 + Math.random() * 4;
      p.color = color;
    }
  }

  private stampThreatReaction(action: 'dodge' | 'jump' | 'fast_fall', prevLane?: LaneIndex): void {
    for (const obs of this.obstacles) {
      if (obs.hit || obs.reactedAtSec !== undefined) continue;
      if (obs.groundX < this.playerX - 0.5 || obs.groundX > this.playerX + 14) continue;
      const expected = obs.counterAction ?? OBSTACLE_CONFIG[obs.kind].counterAction;
      if (action === 'dodge') {
        const obsLane = Math.round(obs.lanePos ?? obs.lane);
        if (prevLane !== undefined && obsLane === prevLane && (expected === 'dodge' || expected === 'jump' || expected === 'fast_fall')) {
          obs.reactedAtSec = this.simTimeSec;
        }
      } else if (action === expected) {
        obs.reactedAtSec = this.simTimeSec;
      }
    }
  }

  public requestHighHop(): void {
    if (this.phase !== 'playing' || this.playerState === 'DEAD') return;
    this.lastJumpTimeSec = this.simTimeSec;
    this.stampThreatReaction('jump');
    if (!this.isHighJumping && this.z < 58) {
      this.vz = HIGH_HOP_VZ;
      this.isHighJumping = true;
      this.fastFallRequested = false;
      this.scaleX = 0.84;
      this.scaleY = 1.18;
      this.hopBufferTimer = 0;
      this.events.onHop?.(true);
      this.spawnParticles(this.playerX, this.lanePos, this.z + 6, 5, PALETTE.chalkWhite, 1.1);
    } else {
      this.hopBufferTimer = 0.18;
    }
  }

  public setSteerInput(dir: number): void {
    const next = Math.max(-1, Math.min(1, Number.isFinite(dir) ? dir : 0));
    const wasNeutral = Math.abs(this.steerInput) <= 0.35;
    this.steerInput = Math.abs(next) <= 0.02 ? 0 : next;
    if (wasNeutral && Math.abs(this.steerInput) >= 0.45) {
      this.requestLaneSwitch(this.steerInput < 0 ? -1 : 1);
    }
  }

  public clearSteeringInput(): void {
    this.steerInput = 0;
  }

  public setSteeringSensitivity(sensitivity: number): void {
    this.steeringSensitivity = clampSteeringSensitivity(sensitivity);
  }

  public requestLaneSwitch(delta: -1 | 1): void {
    if (this.phase !== 'playing' || this.playerState === 'DEAD') return;
    const prevLane = this.lane;
    const next = Math.max(-1, Math.min(1, this.lane + delta)) as LaneIndex;
    if (next !== this.lane) {
      this.lane = next;
      this.legacyLaneTarget = next;
      this.steerVel = 0;
      this.lastLaneSwitchTimeSec = this.simTimeSec;
      this.stampThreatReaction('dodge', prevLane);
      this.events.onLaneSwitch?.();
    }
  }

  public requestFastFall(): void {
    if (this.phase !== 'playing' || this.playerState === 'DEAD') return;
    this.lastFastFallTimeSec = this.simTimeSec;
    this.stampThreatReaction('fast_fall');
    if (this.z > 1) {
      this.vz = Math.min(this.vz, FAST_FALL_VZ);
      this.fastFallRequested = true;
      this.hopBufferTimer = 0;
      this.events.onFastFall?.();
      this.spawnParticles(this.playerX, this.lanePos, this.z, 5, PALETTE.juteSack, 1.2);
    }
  }

  public getReviveCost(): number {
    return 10 + this.revivesUsed * 5;
  }

  public canRevive(): boolean {
    return (
      this.phase === 'revive' &&
      this.lastCheckpointX > 0 &&
      this.coins >= this.getReviveCost()
    );
  }

  public performRevive(): boolean {
    if (!this.canRevive()) return false;
    const cost = this.getReviveCost();
    this.coins -= cost;
    this.walletCoins = Math.max(0, this.walletCoins - cost);
    this.revivesUsed += 1;
    this.persistProgress();
    this.playerX = Math.max(0, this.lastCheckpointX - 1);
    this.lane = 0;
    this.lanePos = 0;
    this.steerInput = 0;
    this.steerVel = 0;
    this.steerAngleRad = 0;
    this.legacyLaneTarget = null;
    this.z = 0;
    this.vz = AUTO_HOP_VZ;
    this.isHighJumping = false;
    this.hopBufferTimer = 0;
    this.fastFallRequested = false;
    this.playerState = 'HOP';
    this.speedMult = 1;
    this.invulnTimer = 2.0;
    this.deathDelayTimer = 0;
    this.caption = {
      text: `Bounced back at ${this.lastCheckpointName}!`,
      kind: 'INFO',
      timer: 2.6,
    };
    this.obstacles = this.obstacles.filter(
      (o) => o.groundX < this.playerX - 2 || o.groundX > this.playerX + 7
    );
    this.straightWorldCursor = Math.max(this.straightWorldCursor, this.playerX + 8);
    this.syncPlayerWorldStraight();
    this.ensureStraightPropsAhead(this.playerX + 44);
    this.ensureStraightWorldAhead(this.playerX + 36);
    this.phase = 'playing';
    this.events.onRevive?.();
    this.spawnParticles(this.playerX, this.lanePos, 10, 18, PALETTE.emeraldGreen, 1.8);
    return true;
  }

  public declineRevive(): void {
    if (this.phase === 'revive') {
      this.persistProgress();
      this.lockedMapId = null;
      this.phase = 'gameover';
    }
  }

  public step(rawDt: number): void {
    const dt = Math.max(0, Math.min(rawDt, 0.05));

    this.updateParticles(dt);
    this.trauma = Math.max(0, this.trauma - dt * 1.8);
    this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);

    if (this.caption) {
      this.caption.timer -= dt;
      if (this.caption.timer <= 0) this.caption = null;
    }
    if (this.landmarkToast) {
      this.landmarkToast.timer -= dt;
      if (this.landmarkToast.timer <= 0) this.landmarkToast = null;
    }
    if (this.achievementToast) {
      this.achievementToast.timer -= dt;
      if (this.achievementToast.timer <= 0) this.achievementToast = null;
    }
    if (this.reflexFeedback) {
      this.reflexFeedback.timer -= dt;
      if (this.reflexFeedback.timer <= 0) this.reflexFeedback = null;
    }

    if (this.phase === 'title') {
      this.simTimeSec += dt;
      const dxTitle = 2.6 * dt;
      this.titleScrollX += dxTitle;
      const env = sampleEnvironmentAt(this.currentMap.id, this.titleScrollX);
      this.currentDistrict = env.district;
      this.ensureStraightPropsAhead(this.titleScrollX + 44);
      stepPedestrianAnimations(this.props, {
        mapId: this.currentMap.id,
        dt,
        simTimeSec: this.simTimeSec,
      });
      this.cullBehind(this.titleScrollX - 6.0);
      this.vz -= GRAVITY * dt;
      this.z += this.vz * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = AUTO_HOP_VZ;
        this.scaleX = 1.2;
        this.scaleY = 0.8;
      }
      this.scaleX += (1 - this.scaleX) * Math.min(1, dt * 12);
      this.scaleY += (1 - this.scaleY) * Math.min(1, dt * 12);
      return;
    }

    if (this.phase !== 'playing') return;

    this.simTimeSec += dt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.playerState === 'DEAD') {
      this.deathDelayTimer -= dt;
      this.scaleX += (1.15 - this.scaleX) * Math.min(1, dt * 10);
      this.scaleY += (0.72 - this.scaleY) * Math.min(1, dt * 10);
      if (this.deathDelayTimer <= 0) {
        this.persistProgress();
        if (this.lastCheckpointX > 0) {
          this.phase = 'revive';
        } else {
          this.lockedMapId = null;
          this.phase = 'gameover';
        }
      }
      return;
    }

    if (this.hopBufferTimer > 0) this.hopBufferTimer -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.doubleCoinsTimer > 0) {
      this.doubleCoinsTimer = Math.max(0, this.doubleCoinsTimer - dt);
    }
    if (this.magnetTimer > 0) {
      this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    }

    if (this.activeMoment) {
      this.activeMoment.remainingSec -= dt;
      if (this.activeMoment.remainingSec <= 0) {
        this.activeMoment = null;
        this.specialMomentsCompleted += 1;
        this.reflexBonusPoints += 250;
        this.triggerReflexFeedback(
          this.language === 'en' ? 'Moment Cleared +250!' : 'অসাধারণ! বোনাস!',
          'moment'
        );
      }
    }

    if (this.playerState === 'STUMBLE') {
      if (this.stumbleHoldTimer > 0) {
        this.stumbleHoldTimer -= dt;
        this.speedMult = 0.6;
      } else if (this.stumbleRecoverTimer > 0) {
        this.stumbleRecoverTimer = Math.max(0, this.stumbleRecoverTimer - dt);
        const progress = 1 - this.stumbleRecoverTimer / 2.0;
        this.speedMult = 0.6 + 0.4 * progress;
      } else {
        this.speedMult = 1.0;
        this.playerState = 'HOP';
      }
    }

    const env = sampleEnvironmentAt(this.currentMap.id, this.playerX);

    // Snappy 3-lane interpolation (strict straight-line reflex runner)
    const laneDiff = this.lane - this.lanePos;
    this.lanePos += laneDiff * Math.min(1, dt * LANE_LERP_SPEED);
    this.steerAngleRad += (laneDiff * 0.28 - this.steerAngleRad) * Math.min(1, dt * 14);
    if (Math.abs(this.lane - this.lanePos) < 0.008) {
      this.lanePos = this.lane;
      this.steerAngleRad = 0;
    }

    // Update adaptive difficulty phase smoothly
    this.difficultyPhase = computeDifficultyPhase(this.playerX, this.performanceEma);
    const phaseSpeedScale =
      this.difficultyPhase === 'expert'
        ? 1.32
        : this.difficultyPhase === 'advanced'
          ? 1.22
          : this.difficultyPhase === 'intermediate'
            ? 1.11
            : 1.0;
    const momentSpeedBoost =
      this.activeMoment?.type === 'reflex_rush' || this.activeMoment?.type === 'focus_burst'
        ? 1.08
        : 1.0;
    const ramp =
      1 + Math.min(0.28, (this.playerX / (this.currentMap.cycleLengthTiles * 1.5)) * 0.28);
    const speedTilesPerSec =
      this.currentMap.baseSpeed * ramp * phaseSpeedScale * momentSpeedBoost * this.speedMult;
    const dx = speedTilesPerSec * dt;
    this.playerX += dx;
    this.segmentS = this.playerX;
    this.playerHeadingRad = 0;
    this.totalDistanceRun += dx;
    this.bestDistance = Math.max(this.bestDistance, Math.round(this.totalDistanceRun));
    this.advanceGenuineDistance(dx);
    this.syncPlayerWorldStraight();

    // Update active neighborhood within the locked endless map
    this.currentDistrict = env.district;
    if (env.district.id !== this.lastDistrictId) {
      this.lastDistrictId = env.district.id;
      this.lastCheckpointX = Math.max(this.lastCheckpointX, Math.floor(this.playerX));
      this.lastCheckpointId = `district_${this.currentMap.id}_${env.district.id}_${Math.floor(this.playerX / this.currentMap.cycleLengthTiles)}`;
      this.lastCheckpointName = `${env.district.name} (${this.currentMap.name})`;
      if (!this.landmarkToast) {
        const story = CHILDHOOD_STORIES[this.currentMap.id];
        const distSub =
          this.language === 'en'
            ? env.district.subtitle
            : (env.district.subtitleBn ?? env.district.subtitle);
        this.landmarkToast =
          this.language === 'en'
            ? {
                name: `${this.currentMap.name} (${story.childNameEn}) · ${env.district.name}`,
                history: distSub,
                badge: `${story.childNameEn}’s Route`,
                timer: 2.8,
              }
            : {
                name: `${this.currentMap.nameBn} (${story.childNameBn}) · ${env.district.nameBn}`,
                history: distSub,
                badge: 'এলাকার পথ',
                timer: 2.8,
              };
      }
    }

    this.lastBiomeNoteKey = this.lastBiomeNoteKey || `${this.currentMap.id}_${env.biome}`;
    const biomeNoteKey = `${this.currentMap.id}_${env.biome}`;
    if (biomeNoteKey !== this.lastBiomeNoteKey) {
      const hadPrevBiome = this.lastBiomeNoteKey !== '';
      this.lastBiomeNoteKey = biomeNoteKey;
      if (hadPrevBiome && !this.caption) {
        const momentNote = getEnvironmentalMomentNote(this.currentMap.id, env.biome, this.language);
        if (momentNote) {
          this.caption = { text: momentNote, kind: 'INFO', timer: 2.5 };
        }
      }
    }

    this.vz -= GRAVITY * dt;
    this.z += this.vz * dt;
    if (this.z <= 0) {
      this.z = 0;
      const wasFastFall = this.fastFallRequested;
      this.fastFallRequested = false;

      if (this.hopBufferTimer > 0) {
        this.vz = HIGH_HOP_VZ;
        this.isHighJumping = true;
        this.hopBufferTimer = 0;
        this.scaleX = 0.84;
        this.scaleY = 1.18;
        this.events.onHop?.(true);
        this.spawnParticles(this.playerX, this.lanePos, 2, 6, PALETTE.chalkWhite, 1.2);
      } else {
        this.vz = AUTO_HOP_VZ;
        this.isHighJumping = false;
        this.scaleX = wasFastFall ? 1.32 : 1.22;
        this.scaleY = wasFastFall ? 0.68 : 0.78;
        this.events.onHop?.(false);
        this.spawnParticles(
          this.playerX,
          this.lanePos,
          2,
          wasFastFall ? 7 : 3,
          PALETTE.juteSack,
          0.9
        );
      }
    }

    this.scaleX += (1 - this.scaleX) * Math.min(1, dt * 11);
    this.scaleY += (1 - this.scaleY) * Math.min(1, dt * 11);

    stepTrafficSimulation(this.obstacles, {
      mapId: this.currentMap.id,
      dt,
      simTimeSec: this.simTimeSec,
      playerX: this.playerX,
      activeBranch: null,
    });
    const eventOutcome = this.eventDirector.step(dt, {
      mapId: this.currentMap.id,
      playerX: this.playerX,
      playerLane: this.lane,
      simTimeSec: this.simTimeSec,
      env,
      curvatureKappa: 0,
      nearIntersection: getIntersectionAt(this.currentMap.id, this.playerX + 20, 4.5),
      nearBusStop: getBusStopAt(this.currentMap.id, this.playerX + 20, 5.5),
      activeBranch: null,
      obstacles: this.obstacles,
      nextRandom: () => this.nextRandom(),
      allocId: () => this.nextEntityId++,
      language: this.language,
      isNearLandmark: (gx) => this.isNearLandmark(gx),
      difficultyPhase: this.difficultyPhase,
      performanceEma: this.performanceEma,
      activeMoment: this.activeMoment,
    });
    if (eventOutcome) {
      for (const spawned of eventOutcome.spawnedObstacles) {
        this.obstacles.push(spawned);
      }
      for (const coin of eventOutcome.spawnedCoins) {
        this.coinItems.push(coin);
      }
      if (eventOutcome.specialMomentStarted) {
        this.activeMoment = eventOutcome.specialMomentStarted;
        this.triggerReflexFeedback(
          this.language === 'en'
            ? eventOutcome.specialMomentStarted.label
            : eventOutcome.specialMomentStarted.labelBn,
          'moment'
        );
      }
      const pan = Math.max(
        -0.85,
        Math.min(0.85, (eventOutcome.spawnedObstacle.lanePos ?? eventOutcome.spawnedObstacle.lane) * 0.7)
      );
      if (eventOutcome.type === 'tesla_moment' || eventOutcome.type === 'cng_junction_slowdown') {
        this.events.onCngSputter?.(pan);
      } else if (eventOutcome.type === 'footpath_invasion' || eventOutcome.type === 'moto_gap_filter') {
        this.events.onMotoRev?.(pan);
      } else if (
        eventOutcome.type === 'bus_departure' ||
        eventOutcome.type === 'bus_pullout' ||
        eventOutcome.type === 'bus_stop_rush'
      ) {
        this.events.onBusAirBrake?.(pan);
      } else if (
        eventOutcome.type === 'merging_rickshaw' ||
        eventOutcome.type === 'pedestrian_dart' ||
        eventOutcome.type === 'bicycle_side_entry'
      ) {
        this.events.onRickshawBell?.(pan);
      }
      if (eventOutcome.playWarning) {
        this.events.onEventWarning?.();
      } else if (eventOutcome.playHeavyHorn) {
        this.events.onTrafficHorn?.(true);
      } else if (eventOutcome.playHorn) {
        this.events.onTrafficHorn?.(false);
      }
      if (!this.caption) {
        this.caption = {
          text: eventOutcome.captionText,
          kind: 'INFO',
          timer: 2.3,
        };
      }
    }

    stepPedestrianAnimations(this.props, {
      mapId: this.currentMap.id,
      dt,
      simTimeSec: this.simTimeSec,
    });

    if (this.magnetTimer > 0) {
      this.updateMagnetAttraction(dt);
    }

    this.trackThreatReactionsAndPassedObstacles();
    this.checkCoins();
    this.checkObstacles();
    this.checkLandmarks();

    this.ensureLandmarksAhead(this.playerX + 60);
    this.ensureStraightPropsAhead(this.playerX + 44);
    this.ensureStraightWorldAhead(this.playerX + 36);
    this.cullBehind(this.playerX - 3.5);
  }

  /**
   * Advances real world-distance travelled independently of score/coins and awards Platinum Badge strictly after > 916,000m.
   */
  public advanceGenuineDistance(metresDelta: number): void {
    if (metresDelta <= 0 || !Number.isFinite(metresDelta)) return;
    this.lifetimeDistanceMetres += metresDelta;
    this.unsavedDistanceAccum += metresDelta;

    if (!this.platinumUnlocked && this.lifetimeDistanceMetres > PLATINUM_DISTANCE_THRESHOLD_M) {
      this.platinumUnlocked = true;
      this.platinumUnlockedAt = new Date().toISOString();
      this.achievementToast = {
        title: 'Platinum Badge Unlocked!',
        subtitle: 'Journeyed over 916,000 metres (916 km) across Bangladesh!',
        badge: 'PLATINUM · 916 KM',
        timer: 6.5,
      };
      this.events.onPlatinumUnlock?.();
      this.spawnParticles(this.playerX, this.lanePos, this.z + 45, 24, '#E2E8F0', 2.4);
      this.spawnParticles(this.playerX, this.lanePos, this.z + 55, 16, PALETTE.marigoldGold, 2.0);
      this.persistProgress();
      this.unsavedDistanceAccum = 0;
    } else if (this.unsavedDistanceAccum >= 25) {
      this.persistProgress();
      this.unsavedDistanceAccum = 0;
    }
  }

  private updateMagnetAttraction(dt: number): void {
    const pullRate = 14.5;
    for (const c of this.coinItems) {
      if (c.collected || c.kind !== 'GENERAL') continue;
      if (!this.isEntityOnPlayerPath(c.segmentId, c.groundX).match) continue;
      const curLat = c.lanePos ?? c.lane;
      const dx = this.playerX - c.groundX;
      const dy = this.lanePos - curLat;

      const withinRange =
        c.attracted ||
        (c.groundX >= this.playerX - 1.0 &&
          c.groundX <= this.playerX + MAGNET_RADIUS_X &&
          Math.abs(dy) <= MAGNET_RADIUS_Y);

      if (!withinRange) continue;
      c.attracted = true;

      const dist = Math.hypot(dx, dy);
      if (dist > 0.01) {
        const stepDist = Math.min(dist, pullRate * dt);
        c.groundX += (dx / dist) * stepDist;
        c.lanePos = curLat + (dy / dist) * stepDist;
      } else {
        c.groundX = this.playerX;
        c.lanePos = this.lanePos;
      }
      if (c.segmentId) {
        const seg = this.roadGraph.segments.get(c.segmentId);
        if (seg) {
          c.segmentS = c.groundX - seg.startCorridorX;
        }
      }

      // Smoothly lift coin over nearby obstacles along pull trajectory rather than clipping through vehicles
      let targetZ = Math.max(14, this.z + 14);
      for (const obs of this.obstacles) {
        if (obs.segmentId && c.segmentId && obs.segmentId !== c.segmentId) continue;
        if (
          Math.abs(obs.groundX - c.groundX) < 1.25 &&
          Math.abs(obs.lane - (c.lanePos ?? c.lane)) < 0.65
        ) {
          targetZ = Math.max(targetZ, obs.height * 0.78);
        }
      }
      c.z += (targetZ - c.z) * Math.min(1, dt * 10);
    }
  }

  private isEntityOnPlayerPath(_entitySegId?: string, entityGroundX = 0): { match: boolean; dx: number } {
    return { match: true, dx: Math.abs(this.playerX - entityGroundX) };
  }

  private checkCoins(): void {
    for (const c of this.coinItems) {
      if (c.collected) continue;
      const pathCheck = this.isEntityOnPlayerPath(c.segmentId, c.groundX);
      if (!pathCheck.match) continue;
      const lat = c.lanePos ?? c.lane;
      const latTol = c.attracted ? 0.65 : 0.45;
      const xTol = c.attracted ? 0.65 : 0.48;
      if (
        Math.abs(this.lanePos - lat) < latTol &&
        pathCheck.dx < xTol &&
        Math.abs(this.z - c.z) < (c.attracted ? 62 : 42)
      ) {
        c.collected = true;

        if (c.kind === 'HISTORICAL') {
          const gateKey = `${c.landmarkId ?? 'lm'}_${Math.round(c.groundX)}`;
          const alreadyAwardedThisInstance = this.triggeredHistoricalGateIds.includes(gateKey);
          if (!alreadyAwardedThisInstance) {
            this.triggeredHistoricalGateIds.push(gateKey);
            const goldAward = c.goldValue ?? HISTORICAL_COIN_GOLD_AWARD;
            this.gold += goldAward;
            this.walletGold += goldAward;
            if (c.landmarkId && !this.discoveredHistoricalIds.includes(c.landmarkId)) {
              this.discoveredHistoricalIds.push(c.landmarkId);
            }
            this.persistProgress();
            this.landmarkToast = {
              name: `Heritage Coin · ${c.landmarkNameBn ?? c.landmarkName ?? 'Landmark'}`,
              history: `Discovered ${c.landmarkName ?? 'historical heritage site'} collectible coin!`,
              badge: `+${goldAward} Gold · Heritage Coin`,
              timer: 4.2,
            };
          }
          this.events.onHistoricalCoin?.();
          this.spawnParticles(c.groundX, lat, c.z + 18, 12, PALETTE.marigoldGold, 1.8);
          this.spawnParticles(c.groundX, lat, c.z + 22, 8, PALETTE.rickshawCrimson, 1.5);
          continue;
        }

        if (c.kind === 'DOUBLE_2X') {
          this.doubleCoinsTimer = POWERUP_DURATION_SEC;
          this.events.onDouble2X?.();
          this.caption = {
            text:
              this.language === 'en'
                ? `2X Coin Multiplier Active! (${POWERUP_DURATION_SEC}s)`
                : `২X কয়েন দ্বিগুণ চালু! (${POWERUP_DURATION_SEC} সে.)`,
            kind: 'INFO',
            timer: 2.2,
          };
          this.spawnParticles(c.groundX, lat, c.z + 18, 12, '#3B82F6', 1.7);
          this.spawnParticles(c.groundX, lat, c.z + 20, 6, PALETTE.marigoldGold, 1.5);
          continue;
        }

        if (c.kind === 'MAGNET') {
          this.magnetTimer = POWERUP_DURATION_SEC;
          this.events.onMagnet?.();
          this.caption = {
            text:
              this.language === 'en'
                ? `Coin Magnet Active! (${POWERUP_DURATION_SEC}s)`
                : `কয়েন চুম্বক চালু! (${POWERUP_DURATION_SEC} সে.)`,
            kind: 'INFO',
            timer: 2.2,
          };
          this.spawnParticles(c.groundX, lat, c.z + 18, 12, PALETTE.peacockTeal, 1.7);
          this.spawnParticles(c.groundX, lat, c.z + 20, 6, PALETTE.rickshawCrimson, 1.5);
          continue;
        }

        // GENERAL COIN: eligible for 2X multiplier
        const value = this.doubleCoinsTimer > 0 ? 2 : 1;
        this.coins += value;
        this.walletCoins += value;
        this.totalCoinsCollectedLifetime += value;
        this.persistProgress();
        this.events.onCoin?.();
        this.spawnParticles(
          c.groundX,
          lat,
          c.z + 16,
          value > 1 ? 10 : 7,
          value > 1 ? '#3B82F6' : PALETTE.marigoldGold,
          1.45
        );
        this.spawnParticles(c.groundX, lat, c.z + 20, 3, PALETTE.emeraldGreen, 1.1);
      }
    }
  }

  private triggerReflexFeedback(
    text: string,
    kind: ReflexFeedbackPopup['kind']
  ): void {
    this.reflexFeedback = {
      text,
      kind,
      multiplier: this.scoreMultiplier,
      timer: 1.45,
    };
  }

  private trackThreatReactionsAndPassedObstacles(): void {
    for (const obs of this.obstacles) {
      if (obs.hit) continue;
      // Record entry into threat reaction window (12 tiles ahead) + emit spatial sound cue
      if (
        obs.enteredThreatAtSec === undefined &&
        obs.groundX >= this.playerX + 0.5 &&
        obs.groundX <= this.playerX + 12.5
      ) {
        obs.enteredThreatAtSec = this.simTimeSec;
        const pan = Math.max(-0.85, Math.min(0.85, (obs.lanePos ?? obs.lane) * 0.68));
        if (obs.kind === 'RICKSHAW_TRAFFIC' || obs.kind === 'BICYCLE') {
          this.events.onRickshawBell?.(pan);
        } else if (obs.kind === 'CNG_TRAFFIC') {
          this.events.onCngSputter?.(pan);
        } else if (obs.kind === 'MOTORCYCLE') {
          this.events.onMotoRev?.(pan);
        } else if (obs.kind === 'BUS' && obs.braking) {
          this.events.onBusAirBrake?.(pan);
        }
      }

      // Check if obstacle cleanly passed behind the player without hitting
      const passThreshold = this.playerX - obs.footprintX * 0.5 - PLAYER_HALF_X - 0.15;
      if (!obs.clearedScored && obs.groundX < passThreshold) {
        obs.clearedScored = true;
        const obsLane = obs.lanePos ?? obs.lane;
        const hitHalfLat = PLAYER_HALF_LAT + getObstacleHalfLat(obs.kind);
        const lateralDist = Math.abs(this.lanePos - obsLane);
        const counter = obs.counterAction ?? OBSTACLE_CONFIG[obs.kind].counterAction;
        const minH = obs.minHeight ?? 0;

        // Only count as an active dodge/counter if player reacted or passed within adjacent/same lane
        const wasRelevant = lateralDist < 1.35 || obs.reactedAtSec !== undefined;
        if (!wasRelevant) continue;

        this.obstaclesAvoided += 1;
        this.combo += 1;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        this.scoreMultiplier = Math.min(5, 1 + Math.floor(this.combo / 3) * 0.5);

        const recentSwitch = this.simTimeSec - this.lastLaneSwitchTimeSec <= 0.45;
        const recentJump = this.simTimeSec - this.lastJumpTimeSec <= 0.65;
        const recentFastFall = this.simTimeSec - this.lastFastFallTimeSec <= 0.55;

        if (minH > 0) {
          if (recentFastFall) this.successfulFastFalls += 1;
          else if (lateralDist >= hitHalfLat) this.successfulDodges += 1;
        } else if (lateralDist < hitHalfLat && this.z >= obs.height) {
          this.successfulJumps += 1;
        } else {
          this.successfulDodges += 1;
        }

        const isNearMiss =
          !obs.nearMissAwarded &&
          ((lateralDist >= hitHalfLat && lateralDist - hitHalfLat < 0.55) ||
            (minH === 0 && lateralDist < hitHalfLat && this.z >= obs.height && this.z - obs.height < 28) ||
            (minH > 0 && lateralDist < hitHalfLat && recentFastFall));

        const isPerfectDodge =
          recentSwitch && lateralDist >= hitHalfLat && lateralDist - hitHalfLat < 0.68;

        if (isNearMiss) {
          obs.nearMissAwarded = true;
          this.nearMisses += 1;
        }
        if (isPerfectDodge) {
          this.perfectDodges += 1;
        }

        if (obs.enteredThreatAtSec !== undefined && obs.reactedAtSec !== undefined) {
          const ms = Math.round(
            Math.max(95, Math.min(1450, (obs.reactedAtSec - obs.enteredThreatAtSec) * 1000))
          );
          this.reactionTimesMs.push(ms);
          if (this.reactionTimesMs.length > 60) {
            this.reactionTimesMs.shift();
          }
        } else if (recentJump || recentFastFall || recentSwitch) {
          const fallbackMs = Math.round(260 + this.nextRandom() * 140);
          this.reactionTimesMs.push(fallbackMs);
          if (this.reactionTimesMs.length > 60) {
            this.reactionTimesMs.shift();
          }
        }

        const pts = Math.round(
          (isPerfectDodge ? 65 : isNearMiss ? 45 : 25) * this.scoreMultiplier
        );
        this.reflexBonusPoints += pts;
        this.performanceEma = Math.min(
          1,
          this.performanceEma * 0.88 + 0.12 * (isPerfectDodge ? 1 : 0.85)
        );

        if (isPerfectDodge) {
          this.events.onDodge?.(true);
          this.triggerReflexFeedback(
            this.language === 'en' ? `Perfect Dodge! +${pts}` : `নিখুঁত এড়ানো +${pts}`,
            'perfect'
          );
        } else if (isNearMiss) {
          this.events.onDodge?.(true);
          this.triggerReflexFeedback(
            this.language === 'en' ? `Near Miss! +${pts}` : `দ্রুত প্রতিক্রিয়া +${pts}`,
            'near_miss'
          );
        } else if (this.combo >= 3 && this.combo % 3 === 0) {
          this.events.onCombo?.(this.combo);
          this.triggerReflexFeedback(
            this.language === 'en'
              ? `${this.combo}x Reflex Streak!`
              : this.combo >= 9
                ? 'দুর্দান্ত রিফ্লেক্স!'
                : 'একের পর এক',
            'combo'
          );
        } else if (counter === 'fast_fall' && recentFastFall) {
          this.events.onDodge?.(false);
          this.triggerReflexFeedback(
            this.language === 'en' ? `Clean Drop! +${pts}` : `দ্রুত নামা +${pts}`,
            'near_miss'
          );
        }
      }
    }
  }

  private checkObstacles(): void {
    for (const obs of this.obstacles) {
      if (obs.hit) continue;
      const dx = Math.abs(this.playerX - obs.groundX);
      const obsLane = obs.lanePos ?? obs.lane;
      const hitHalfLat = PLAYER_HALF_LAT + getObstacleHalfLat(obs.kind);
      const sameLane = Math.abs(this.lanePos - obsLane) < hitHalfLat;
      const xOverlap = dx < obs.footprintX * 0.5 + PLAYER_HALF_X;
      const minH = obs.minHeight ?? 0;
      const heightHit =
        minH > 0 ? this.z >= minH && this.z < obs.height : this.z < obs.height;

      if (sameLane && xOverlap && heightHit) {
        // Reset reflex combo and gently ease adaptive performance metric
        this.combo = 0;
        this.scoreMultiplier = 1;
        this.missedOpportunities += 1;
        this.performanceEma = Math.max(0.2, this.performanceEma - 0.12);

        if (obs.kind === 'POTHOLE' || obs.kind === 'RAIN_PUDDLE' || obs.kind === 'SPEED_BREAKER') {
          if (this.invulnTimer > 0) continue;
          obs.hit = true;
          this.coins = Math.max(0, this.coins - 5);
          this.playerState = 'STUMBLE';
          this.speedMult = 0.6;
          this.stumbleHoldTimer = 0.6;
          this.stumbleRecoverTimer = 2.0;
          this.invulnTimer = 0.85;
          this.hitstopTimer = 0.035;
          this.trauma = Math.min(1, this.trauma + 0.4);
          this.hitFlashTimer = 0.06;
          this.caption = { text: obs.caption, kind: 'STUMBLE', timer: 3.2 };
          this.events.onStumble?.();
          this.spawnParticles(
            this.playerX,
            this.lanePos,
            8,
            12,
            obs.kind === 'RAIN_PUDDLE' ? '#93C5FD' : PALETTE.curbBrick,
            1.6
          );
        } else {
          if (this.invulnTimer > 1.0) continue;
          obs.hit = true;
          this.playerState = 'DEAD';
          this.deathDelayTimer = 0.48;
          this.hitstopTimer = 0.065;
          this.trauma = 0.85;
          this.hitFlashTimer = 0.08;
          this.caption = { text: obs.caption, kind: 'DEADLY', timer: 4.0 };
          this.deathReason = OBSTACLE_CONFIG[obs.kind].deathLabel;
          this.events.onCrash?.();
          this.spawnParticles(this.playerX, this.lanePos, 18, 22, PALETTE.rickshawCrimson, 2.2);
          break;
        }
      }
    }
  }

  private checkLandmarks(): void {
    for (const gate of this.landmarks) {
      if (this.triggeredCheckpointIds.includes(gate.checkpointId)) continue;
      const result = gate.tryPass(this.playerX);
      if (!result) continue;

      this.triggeredCheckpointIds.push(result.checkpointId);
      this.gold += result.goldAwarded;
      this.walletGold += result.goldAwarded;
      this.lastCheckpointX = result.checkpointX;
      this.lastCheckpointId = result.checkpointId;
      this.lastCheckpointName = result.checkpointName;
      this.landmarkToast = result.toast;
      this.persistProgress();
      this.events.onLandmark?.();
      this.spawnParticles(gate.groundX, -0.7, 52, 10, PALETTE.marigoldGold, 2.2);
      this.spawnParticles(gate.groundX, 0.7, 52, 10, gate.accentColor, 2.2);
    }
  }

  private ensureLandmarksAhead(targetX: number): void {
    const cycleLen = this.currentMap.cycleLengthTiles;
    while (this.nextLandmarkCycle * cycleLen <= targetX) {
      const cycle = this.nextLandmarkCycle;
      const cycleGates = createLandmarkGates(
        this.currentMap.landmarks,
        cycle * cycleLen,
        cycle,
        this.currentMap.id
      );
      this.landmarks.push(...cycleGates);

      // Pair each verified Landmark with its dedicated Historical Heritage Coin positioned ahead of the gate
      for (const gate of cycleGates) {
        this.coinItems.push({
          id: this.nextEntityId++,
          kind: 'HISTORICAL',
          groundX: Math.max(14, gate.groundX - 2.4),
          lane: 0,
          z: 20,
          collected: false,
          landmarkId: gate.id,
          landmarkName: gate.name,
          landmarkNameBn: gate.nameBn,
          goldValue: HISTORICAL_COIN_GOLD_AWARD,
        });
      }

      this.nextLandmarkCycle += 1;
    }
  }

  private isNearLandmark(x: number): boolean {
    return this.landmarks.some((lm) => Math.abs(x - lm.groundX) < 5.0);
  }

  private syncPlayerWorldStraight(): void {
    const env = sampleEnvironmentAt(this.currentMap.id, Math.max(0, this.playerX));
    const roadScale = sampleRoadWidthScaleAt(this.currentMap.id, this.playerX, env.roadScale, null);
    this.playerHeadingRad = 0;
    const wz = -this.playerX * 3.0;
    this.roadCenterWorldPos = { wx: 0, wy: 0, wz };
    const latMeters = this.lanePos * roadScale * 2.6;
    this.playerWorldPos = {
      wx: latMeters,
      wy: 0,
      wz,
    };
  }

  private ensureStraightPropsAhead(targetX: number): void {
    const maxSlot = Math.floor(targetX / BUILDING_SLOT_SPACING_X);
    const lastPoleBySide = this.straightLastPole;
    const lastBuildingBySide = this.straightLastBuilding;
    let lastCrossWireX = this.straightLastCrossWireX;

    let slotIdx = this.straightPropSlotCursor;
    while (slotIdx <= maxSlot) {
      const gx = slotIdx * BUILDING_SLOT_SPACING_X;
      const env = sampleEnvironmentAt(this.currentMap.id, Math.max(0, gx));
      const dist = env.district;
      const infra = getDistrictInfrastructureProfile(this.currentMap.id, dist);
      const isRuralCountryside = this.currentMap.id === 'sylhet' && env.isRural;
      const layout = resolveRoadZoneLayoutForBiome(
        this.currentMap.id,
        env.biome,
        env.roadSurface,
        env.isRural,
        dist.archTheme
      );

      const placeProp = (
        candidate: PropEntity,
        slotRole: SlotArrangementRole
      ): PropEntity | null => {
        const placed = validateAndPlaceProp(candidate, {
          mapId: this.currentMap.id,
          layout,
          slotRole,
          existingProps: this.props,
          landmarks: this.landmarks,
        });
        if (placed) {
          this.props.push(placed);
        }
        return placed;
      };

      const near90EntryApron = false;
      const near90ExitSide = false;

      for (const side of [-1, 1] as const) {
        const slotRole = resolveSlotArrangementRole(
          this.currentMap.id,
          slotIdx,
          side,
          env.biome,
          dist.archTheme,
          isRuralCountryside
        );

        let buildingProp: PropEntity | null = null;
        let placedSchoolDetailOnSide = false;
        const prevBuilding = lastBuildingBySide[side];

        const inIntersectionOpening = isSpanCrossingIntersectionBuildingGap(
          this.currentMap.id,
          gx,
          gx + 2.4,
          side
        );

        if (!isRuralCountryside) {
          if (slotRole !== 'waterfront_ghat' && !inIntersectionOpening) {
            const shop = getPermanentShopForSlot(this.currentMap.id, slotIdx, side);
            const candidateBuilding: PropEntity = {
              id: this.nextEntityId++,
              groundX: gx,
              side,
              kind: shop.appearance.isUniversityHall ? 'UNIVERSITY_HALL' : 'BUILDING',
              variant: Math.abs(slotIdx) % 5,
              label: shop.nameBn,
              archTheme: dist.archTheme,
              districtId: dist.id,
              shop,
              lateralOffset: layout.buildingInner,
              recessedSetback: slotRole === 'stall_bay' ? 0.58 : undefined,
              zone: 'building_zone',
            };
            this.props.push(candidateBuilding);
            buildingProp = candidateBuilding;
            lastBuildingBySide[side] = buildingProp;

            if (
              this.currentMap.id === 'dhaka' &&
              dist.id === 'dhaka_old_dhaka' &&
              ((slotIdx % 3) + 3) % 3 === 0 &&
              side === (Math.abs(slotIdx) % 2 === 0 ? -1 : 1)
            ) {
              placeProp(
                {
                  id: this.nextEntityId++,
                  groundX: gx + 1.1,
                  side,
                  kind: 'ROOFTOP_KITE',
                  variant: Math.abs(slotIdx) % 4,
                  archTheme: dist.archTheme,
                  districtId: dist.id,
                  lateralOffset: layout.buildingInner + 0.12,
                },
                slotRole
              );
            }
          } else {
            lastBuildingBySide[side] = null;
          }

          if (env.biome === 'school_ground' && !near90EntryApron && !near90ExitSide) {
            if (((slotIdx % 4) + 4) % 4 === 0 && side === -1) {
              placedSchoolDetailOnSide =
                placeProp(
                  {
                    id: this.nextEntityId++,
                    groundX: gx + 0.9,
                    side,
                    kind: 'SCHOOL_BAGS',
                    variant: Math.abs(slotIdx) % 3,
                    archTheme: dist.archTheme,
                    districtId: dist.id,
                  },
                  slotRole
                ) !== null;
            } else if (((slotIdx % 4) + 4) % 4 === 2 && side === 1) {
              placedSchoolDetailOnSide =
                placeProp(
                  {
                    id: this.nextEntityId++,
                    groundX: gx + 0.85,
                    side,
                    kind: 'FRIENDS_GROUP',
                    variant: Math.abs(slotIdx) % 3,
                    archTheme: dist.archTheme,
                    districtId: dist.id,
                  },
                  slotRole
                ) !== null;
            }
          }
        } else if (!near90EntryApron && !near90ExitSide) {
          const ruralPhase = Math.abs(slotIdx + (side === 1 ? 2 : 0)) % 6;
          if (env.roadSurface === 'haor_embankment') {
            const boatX = gx + 0.65;
            if (
              (ruralPhase === 0 || ruralPhase === 3) &&
              sampleEnvironmentAt(this.currentMap.id, boatX).roadSurface === 'haor_embankment'
            ) {
              placeProp(
                {
                  id: this.nextEntityId++,
                  groundX: boatX,
                  side,
                  kind: 'BOAT',
                  variant: Math.abs(slotIdx + side) % 4,
                  archTheme: dist.archTheme,
                  districtId: dist.id,
                },
                slotRole
              );
            }
          } else if (env.biome === 'school_ground') {
            if (ruralPhase === 0 || ruralPhase === 3) {
              placeProp(
                {
                  id: this.nextEntityId++,
                  groundX: gx,
                  side,
                  kind: 'SCHOOL_HOUSE',
                  variant: Math.abs(slotIdx + side) % 3,
                  label: 'সরকারি প্রাথমিক বিদ্যালয়',
                  archTheme: dist.archTheme,
                  districtId: dist.id,
                },
                slotRole
              );
            } else {
              placeProp(
                {
                  id: this.nextEntityId++,
                  groundX: gx,
                  side,
                  kind: 'PLAYGROUND_FIELD',
                  variant: Math.abs(slotIdx + side) % 4,
                  archTheme: dist.archTheme,
                  districtId: dist.id,
                },
                slotRole
              );
            }
            if (((slotIdx % 4) + 4) % 4 === 0 && side === -1) {
              placedSchoolDetailOnSide =
                placeProp(
                  {
                    id: this.nextEntityId++,
                    groundX: gx + 0.9,
                    side,
                    kind: 'SCHOOL_BAGS',
                    variant: Math.abs(slotIdx) % 3,
                    archTheme: dist.archTheme,
                    districtId: dist.id,
                  },
                  slotRole
                ) !== null;
            } else if (((slotIdx % 4) + 4) % 4 === 2 && side === 1) {
              placedSchoolDetailOnSide =
                placeProp(
                  {
                    id: this.nextEntityId++,
                    groundX: gx + 0.85,
                    side,
                    kind: 'FRIENDS_GROUP',
                    variant: Math.abs(slotIdx) % 3,
                    archTheme: dist.archTheme,
                    districtId: dist.id,
                  },
                  slotRole
                ) !== null;
            }
          } else if (env.biome === 'village_market') {
            placeProp(
              {
                id: this.nextEntityId++,
                groundX: gx + 0.6,
                side,
                kind: ruralPhase % 2 === 0 ? 'MARKET_STALL' : 'TIN_HOUSE',
                variant: Math.abs(slotIdx + side) % 4,
                label: 'হাট-বাজার',
                archTheme: dist.archTheme,
                districtId: dist.id,
                lateralOffset: ruralPhase % 2 === 0 ? layout.stallLateralFactor : undefined,
              },
              slotRole
            );
          } else if (env.biome === 'paddy_field') {
            placeProp(
              {
                id: this.nextEntityId++,
                groundX: ruralPhase === 1 || ruralPhase === 3 ? gx + 1.25 : gx,
                side,
                kind:
                  ruralPhase === 1 || ruralPhase === 3
                    ? 'BAMBOO_GROVE'
                    : ruralPhase === 4 && side === 1
                      ? 'VILLAGE_POND'
                      : 'PADDY_FIELD',
                variant: Math.abs(slotIdx + side) % 4,
                archTheme: dist.archTheme,
                districtId: dist.id,
              },
              slotRole
            );
          } else if (env.biome === 'canal_crossing') {
            placeProp(
              {
                id: this.nextEntityId++,
                groundX: gx + 0.9,
                side,
                kind: side === -1 ? 'BOAT' : 'BAMBOO_GROVE',
                variant: Math.abs(slotIdx) % 4,
                archTheme: dist.archTheme,
                districtId: dist.id,
              },
              slotRole
            );
          } else if (env.biome === 'mud_road' || env.biome === 'rainy_village') {
            let ruralKind: PropKind = 'PADDY_FIELD';
            if (ruralPhase === 0) ruralKind = 'TIN_HOUSE';
            else if (ruralPhase === 2) ruralKind = 'VILLAGE_POND';
            else if (ruralPhase === 4) ruralKind = 'BAMBOO_GROVE';
            placeProp(
              {
                id: this.nextEntityId++,
                groundX: gx + (ruralKind === 'BAMBOO_GROVE' ? 1.15 : 0),
                side,
                kind: ruralKind,
                variant: Math.abs(slotIdx + side) % 4,
                archTheme: dist.archTheme,
                districtId: dist.id,
              },
              slotRole
            );
          } else if (env.biome === 'tea_valley') {
            const teaKind: PropKind = ruralPhase === 0 ? 'TIN_HOUSE' : 'TEA_BUSH';
            placeProp(
              {
                id: this.nextEntityId++,
                groundX: gx + (teaKind === 'TEA_BUSH' ? 1.1 : 0),
                side,
                kind: teaKind,
                variant: Math.abs(slotIdx + side) % 4,
                archTheme: dist.archTheme,
                districtId: dist.id,
              },
              slotRole
            );
          } else {
            const laneKind: PropKind =
              ruralPhase === 0 || ruralPhase === 3
                ? 'TIN_HOUSE'
                : ruralPhase === 2
                  ? 'VILLAGE_POND'
                  : 'BAMBOO_GROVE';
            placeProp(
              {
                id: this.nextEntityId++,
                groundX: gx + (laneKind === 'BAMBOO_GROVE' ? 1.15 : 0),
                side,
                kind: laneKind,
                variant: Math.abs(slotIdx + side) % 4,
                archTheme: dist.archTheme,
                districtId: dist.id,
              },
              slotRole
            );
          }
        }

        // Utility Poles on road shoulder + overhead wire spans (clear of 90-degree junction aprons)
        const poleInterval = infra.poleModulo;
        const polePhase = (((slotIdx + (side === 1 ? 1 : 0)) % poleInterval) + poleInterval) % poleInterval;
        if (
          polePhase === 0 &&
          !near90EntryApron &&
          !near90ExitSide &&
          env.roadSurface !== 'bamboo_bridge' &&
          env.roadSurface !== 'haor_embankment'
        ) {
          const jitter = ((Math.abs(slotIdx * 7 + (side === 1 ? 3 : 1)) % 3) - 1) * 0.06;
          const poleX = gx + 2.38 + jitter;
          const oppositePole = lastPoleBySide[side === -1 ? 1 : -1];
          const shouldCrossSpan =
            this.currentMap.id === 'dhaka' &&
            infra.hasCrossStreetSpans &&
            oppositePole !== null &&
            Math.abs(poleX - oppositePole.groundX) <= 3.5 &&
            poleX - lastCrossWireX >= 9.0 &&
            !isInsideIntersectionApron(this.currentMap.id, (poleX + oppositePole.groundX) * 0.5);

          const placedPole = placeProp(
            {
              id: this.nextEntityId++,
              groundX: poleX,
              side,
              kind: 'POLE',
              variant: Math.abs(slotIdx + (side === 1 ? 1 : 0)) % 3,
              archTheme: dist.archTheme,
              districtId: dist.id,
              lateralOffset: layout.poleLateralFactor,
              hasTransformer:
                infra.hasTransformers && Math.abs(slotIdx) % (poleInterval * 2) === 0,
              hasCoiledCable:
                infra.hasCoiledTelecomBundles && Math.abs(slotIdx + (side === 1 ? 2 : 0)) % 2 === 0,
              crossRoadWire: shouldCrossSpan,
            },
            slotRole
          );

          if (placedPole) {
            const adjacentBuildings: PropEntity[] = [];
            if (buildingProp) adjacentBuildings.push(buildingProp);
            else if (prevBuilding && prevBuilding.groundX >= gx - 2.6) adjacentBuildings.push(prevBuilding);

            const generatedSpans = generateWireSpansForPole({
              mapId: this.currentMap.id,
              district: dist,
              slotIdx,
              side,
              currPole: placedPole,
              prevPole: lastPoleBySide[side],
              oppositePole,
              adjacentBuildings,
              allocId: () => this.nextEntityId++,
            });
            for (const w of generatedSpans) {
              w.segmentId = this.currentSegmentId;
              w.fromS = w.fromX;
              w.toS = w.toX;
              this.wireSpans.push(w);
            }
            if (shouldCrossSpan) {
              lastCrossWireX = poleX;
            }
            lastPoleBySide[side] = placedPole;
          }
        }

        if (dist.archTheme === 'flyover' && ((slotIdx % 3) + 3) % 3 === 0 && !near90EntryApron && !near90ExitSide) {
          placeProp(
            {
              id: this.nextEntityId++,
              groundX: gx + 0.6,
              side,
              kind: 'METRO_PILLAR',
              variant: Math.abs(slotIdx) % 3,
              archTheme: dist.archTheme,
              districtId: dist.id,
            },
            slotRole
          );
        }

        if (
          this.currentMap.id === 'chattogram' &&
          dist.archTheme === 'port' &&
          ((slotIdx % 4) + 4) % 4 === 0 &&
          side === 1 &&
          !near90EntryApron &&
          !near90ExitSide
        ) {
          placeProp(
            {
              id: this.nextEntityId++,
              groundX: gx + 0.6,
              side,
              kind: 'PORT_CRANE',
              variant: Math.abs(slotIdx) % 3,
              archTheme: dist.archTheme,
              districtId: dist.id,
            },
            slotRole
          );
        }

        const treeIdx =
          (((slotIdx + (side === 1 ? 1 : 0)) % dist.treeWeights.length) + dist.treeWeights.length) %
          dist.treeWeights.length;
        const treeKind = dist.treeWeights[treeIdx];
        const mod = (((slotIdx + (side === 1 ? 2 : 0)) % 6) + 6) % 6;

        if (!near90EntryApron && !near90ExitSide && (mod === 3 || mod === 5)) {
          if (slotRole === 'waterfront_ghat') {
            placeProp(
              {
                id: this.nextEntityId++,
                groundX: gx + 1.35,
                side,
                kind: 'BOAT',
                variant: Math.abs(slotIdx) % 4,
                archTheme: dist.archTheme,
                districtId: dist.id,
              },
              slotRole
            );
          } else if (dist.archTheme === 'tea_valley') {
            const isShade = mod === 3;
            placeProp(
              {
                id: this.nextEntityId++,
                groundX: gx + (isShade ? 2.42 : 1.25),
                side,
                kind: isShade ? 'TEA_SHADE_TREE' : 'TEA_BUSH',
                variant: Math.abs(slotIdx) % 4,
                archTheme: dist.archTheme,
                districtId: dist.id,
                lateralOffset: isShade ? layout.treeLateralFactor : undefined,
                hasTreePit: isShade ? infra.useTreePit : undefined,
              },
              slotRole
            );
          } else if (
            polePhase !== 0 &&
            env.roadSurface !== 'bamboo_bridge' &&
            env.roadSurface !== 'haor_embankment' &&
            (infra.allowRoadsideTrees || Math.abs(slotIdx) % 10 === 4)
          ) {
            placeProp(
              {
                id: this.nextEntityId++,
                groundX: gx + 2.42,
                side,
                kind: treeKind,
                variant: Math.abs(slotIdx) % 4,
                archTheme: dist.archTheme,
                districtId: dist.id,
                lateralOffset: layout.treeLateralFactor,
                hasTreePit: infra.useTreePit,
              },
              slotRole
            );
          }
        } else if (
          !near90EntryApron &&
          !near90ExitSide &&
          env.roadSurface !== 'bamboo_bridge' &&
          env.roadSurface !== 'haor_embankment'
        ) {
          let streetKind: PropKind = 'PEDESTRIAN';
          if (mod === 0) {
            streetKind = slotRole === 'stall_bay' || slotRole === 'rural' ? 'TEA_STALL' : 'PEDESTRIAN';
          } else if (mod === 1) {
            if (isRuralCountryside) streetKind = 'PARKED_BICYCLE';
            else if (env.typology === 'market_road' || env.typology === 'old_dhaka_lane')
              streetKind = 'STREET_VENDOR';
            else streetKind = 'PEDESTRIAN';
          } else if (mod === 2) {
            if (isRuralCountryside || env.biome === 'school_ground') streetKind = 'FRIENDS_GROUP';
            else if ((env.typology === 'market_road' || env.typology === 'old_dhaka_lane') && side === 1)
              streetKind = 'STREET_VENDOR';
            else streetKind = 'PEDESTRIAN';
          } else if (mod === 4) {
            if (slotRole === 'stall_bay') streetKind = 'BILLBOARD';
            else if (
              (env.typology === 'commercial_city' || env.typology === 'mixed_urban') &&
              side === -1 &&
              Math.abs(slotIdx) % 2 === 0
            )
              streetKind = 'TEA_VENDOR';
            else streetKind = 'PEDESTRIAN';
          }

          const propX = gx + 1.2 + (side === 1 ? 0.18 : 0);
          const isAnimPerson =
            streetKind === 'PEDESTRIAN' ||
            streetKind === 'FRIENDS_GROUP' ||
            streetKind === 'TEA_VENDOR' ||
            streetKind === 'STREET_VENDOR';

          if (
            isAnimPerson &&
            (placedSchoolDetailOnSide || getIntersectionAt(this.currentMap.id, propX, 1.85))
          ) {
            continue;
          }

          placeProp(
            {
              id: this.nextEntityId++,
              groundX: propX,
              side,
              kind: streetKind,
              variant: Math.abs(slotIdx) % 4,
              label: streetKind === 'TEA_STALL' ? 'চা ও নাস্তা' : undefined,
              archTheme: dist.archTheme,
              districtId: dist.id,
              pedAnim: isAnimPerson
                ? {
                    walkSpeed: streetKind === 'PEDESTRIAN' ? 0.42 + (Math.abs(slotIdx) % 3) * 0.1 : 0,
                    walkDir: (slotIdx + side) % 2 === 0 ? 1 : -1,
                    walkPhase: Math.abs(slotIdx * 1.13 + side * 0.7) % (Math.PI * 2),
                    baseGroundX: propX,
                    baseLateral: layout.pedestrianLateralFactor,
                    heightScale: 0.92 + (Math.abs(slotIdx + side) % 5) * 0.035,
                    isStudent: env.biome === 'school_ground',
                    carryProp:
                      env.rainIntensity > 0
                        ? 'umbrella'
                        : streetKind === 'STREET_VENDOR'
                          ? 'basket'
                          : env.biome === 'school_ground' || Math.abs(slotIdx) % 3 === 0
                            ? 'bag'
                            : 'none',
                  }
                : undefined,
            },
            slotRole
          );
        }
      }

      // Bus Stop shelters, Intersection Signals, and Junction Direction Boards
      const cycleLen = getCycleLengthForMap(this.currentMap.id);
      const cycleBase = Math.floor(Math.max(0, gx) / cycleLen) * cycleLen;
      for (const stop of BUS_STOPS) {
        if (stop.mapId !== this.currentMap.id) continue;
        const stopX = cycleBase + stop.groundX;
        if (stopX >= gx && stopX < gx + BUILDING_SLOT_SPACING_X) {
          placeProp(
            {
              id: this.nextEntityId++,
              groundX: stopX,
              side: stop.side,
              kind: 'BUS_STOP',
              variant: Math.abs(slotIdx) % 3,
              label: `${stop.nameBn}|${stop.nameEn}`,
              archTheme: dist.archTheme,
              districtId: dist.id,
              lateralOffset: layout.stallLateralFactor,
            },
            'stall_bay'
          );
        }
      }

      for (const inter of INTERSECTIONS) {
        if (inter.mapId !== this.currentMap.id) continue;
        const interX = cycleBase + inter.groundX;
        if (inter.signalized && inter.kind !== 'narrow_lane') {
          const sigX = interX - inter.halfSpanX - 0.55;
          if (sigX >= gx && sigX < gx + BUILDING_SLOT_SPACING_X) {
            placeProp(
              {
                id: this.nextEntityId++,
                groundX: sigX,
                side: 1,
                kind: 'TRAFFIC_SIGNAL',
                variant: 0,
                archTheme: dist.archTheme,
                districtId: dist.id,
                lateralOffset: layout.poleLateralFactor,
              },
              'shopfront'
            );
          }
        }
        const dirX = interX - inter.halfSpanX - 3.6;
        if (dirX >= gx && dirX < gx + BUILDING_SLOT_SPACING_X) {
          placeProp(
            {
              id: this.nextEntityId++,
              groundX: dirX,
              side: -1,
              kind: 'DIRECTION_BOARD',
              variant: 0,
              label: `${inter.signBn}|${inter.signEn}`,
              archTheme: dist.archTheme,
              districtId: dist.id,
              lateralOffset: layout.poleLateralFactor,
            },
            'shopfront'
          );
        }
      }

      slotIdx += 1;
    }

    this.straightLastCrossWireX = lastCrossWireX;
    this.straightPropSlotCursor = slotIdx;
  }

  private ensureStraightWorldAhead(targetX: number): void {
    let cursor = this.straightWorldCursor;
    while (cursor < targetX) {
      if (cursor < 14) {
        for (let i = 0; i < 3; i++) {
          this.coinItems.push({
            id: this.nextEntityId++,
            kind: 'GENERAL',
            groundX: cursor + i * 1.8,
            lane: 0,
            z: 14,
            collected: false,
          });
        }
        cursor += 6.5;
        continue;
      }

      const env = sampleEnvironmentAt(this.currentMap.id, cursor);
      const pattern = Math.floor(this.nextRandom() * 5);
      const lanes: LaneIndex[] = [-1, 0, 1];
      const primaryLane = lanes[Math.floor(this.nextRandom() * 3)];
      const secondaryLane =
        lanes[(lanes.indexOf(primaryLane) + 1 + Math.floor(this.nextRandom() * 2)) % 3];
      const safeLane = lanes.find((l) => l !== primaryLane && l !== secondaryLane) ?? 0;

      const isBridge = env.roadSurface === 'bamboo_bridge' || env.biome === 'canal_crossing';
      const isRuralPath =
        env.isRural ||
        env.roadSurface === 'mud_road' ||
        env.roadSurface === 'wet_mud' ||
        isBridge;
      const nearBusStop = getBusStopAt(this.currentMap.id, cursor + 4.5, 4.0);
      const nearInter = getIntersectionAt(this.currentMap.id, cursor + 5.5, 2.2);

      const stumbleHazard: ObstacleKind = isBridge
        ? 'RAIN_PUDDLE'
        : env.typology === 'school_institutional' || env.typology === 'narrow_residential'
          ? 'SPEED_BREAKER'
          : env.rainIntensity > 0 || (isRuralPath && this.nextRandom() < 0.65)
            ? 'RAIN_PUDDLE'
            : 'POTHOLE';

      let lowJumpHazard: ObstacleKind = isRuralPath ? 'WOOD_LOG' : 'MANHOLE';
      if (isBridge && this.nextRandom() < 0.45) {
        lowJumpHazard = 'FALLEN_BRANCH';
      } else if (!isBridge && env.rainIntensity > 0 && this.nextRandom() < 0.45) {
        lowJumpHazard = 'FALLEN_BRANCH';
      } else if (
        !isBridge &&
        (env.typology === 'commercial_city' ||
          env.typology === 'flyover_approach' ||
          env.typology === 'urban_arterial') &&
        this.nextRandom() < 0.42
      ) {
        lowJumpHazard = 'ROADWORK_BARRICADE';
      } else if (
        !isBridge &&
        (env.typology === 'market_road' ||
          env.typology === 'old_dhaka_lane' ||
          env.typology === 'mixed_urban') &&
        this.nextRandom() < 0.46
      ) {
        lowJumpHazard = 'VENDING_CART';
      }

      const pushCoin = (gx: number, lane: LaneIndex, zVal: number, kind: CoinEntity['kind'] = 'GENERAL') => {
        this.coinItems.push({
          id: this.nextEntityId++,
          kind,
          groundX: gx,
          lane,
          z: zVal,
          collected: false,
        });
      };

      const spawnObs = (kind: ObstacleKind, gx: number, lane: LaneIndex, vx = 0, emergingArm?: -1 | 1) => {
        if (this.isNearLandmark(gx)) return;
        this.spawnObstacle(kind, gx, lane, vx, emergingArm);
      };

      if (pattern === 0) {
        for (let i = 0; i < 3; i++) pushCoin(cursor + i * 1.4, secondaryLane, 14);
        spawnObs(stumbleHazard, cursor + 2.2, primaryLane);
        spawnObs(lowJumpHazard, cursor + 6.5, secondaryLane);
      } else if (pattern === 1) {
        const v = nearBusStop
          ? { kind: 'BUS' as ObstacleKind, vx: -1.15 }
          : this.pickRegionalVehicle(env);
        const vLane = nearBusStop ? nearBusStop.dwellLane : primaryLane;
        const emergingArm =
          nearInter && !isBridge && this.nextRandom() < 0.45 ? nearInter.arms[0] : undefined;
        spawnObs(v.kind, cursor + 5.6, vLane, v.vx, emergingArm);
        for (let i = 0; i < 4; i++) {
          pushCoin(
            cursor + 1.5 + i * 1.3,
            secondaryLane === vLane ? safeLane : secondaryLane,
            i === 1 || i === 2 ? 48 : 16
          );
        }
      } else if (pattern === 2) {
        spawnObs(stumbleHazard, cursor + 2.5, secondaryLane);
        const v = this.pickRegionalVehicle(env);
        spawnObs(v.kind, cursor + 6.2, primaryLane, v.vx);
        for (let i = 0; i < 3; i++) pushCoin(cursor + 2 + i * 1.6, safeLane, 14);
      } else if (pattern === 3 && this.difficultyPhase !== 'beginner' && !isBridge) {
        // Overhead fast-fall reaction pairing: jump low barrier -> fast-fall under overhead gantry!
        spawnObs(stumbleHazard, cursor + 2.2, primaryLane);
        pushCoin(cursor + 2.2, primaryLane, 72);
        spawnObs(
          this.nextRandom() < 0.5 ? 'OVERHEAD_BARRIER' : 'CONSTRUCTION_GANTRY',
          cursor + 8.6,
          primaryLane,
          0
        );
        pushCoin(cursor + 8.6, primaryLane, 16);
      } else {
        spawnObs(lowJumpHazard, cursor + 3.5, primaryLane);
        pushCoin(cursor + 3.5, primaryLane, 74);
        if (env.district.trafficDensity > 1.05 && !isBridge && this.nextRandom() < 0.65) {
          const v = this.pickRegionalVehicle(env);
          spawnObs(v.kind, cursor + 7.2, secondaryLane, v.vx);
        } else {
          spawnObs(stumbleHazard, cursor + 7, secondaryLane);
        }
      }

      if (cursor >= this.nextDoubleSpawnX && !this.isNearLandmark(cursor + 4.5)) {
        pushCoin(cursor + 4.5, safeLane, 22, 'DOUBLE_2X');
        this.nextDoubleSpawnX = cursor + 68 + Math.floor(this.nextRandom() * 18);
      } else if (cursor >= this.nextMagnetSpawnX && !this.isNearLandmark(cursor + 4.5)) {
        pushCoin(cursor + 4.5, safeLane, 22, 'MAGNET');
        this.nextMagnetSpawnX = cursor + 78 + Math.floor(this.nextRandom() * 20);
      }

      const spacingBoost =
        this.difficultyPhase === 'expert'
          ? 8.8
          : this.difficultyPhase === 'advanced'
            ? 9.4
            : 10.4;
      cursor += spacingBoost;
    }
    this.straightWorldCursor = cursor;
  }

  private pickRegionalVehicle(env: SampledEnvironment): { kind: ObstacleKind; vx: number } {
    const r = this.nextRandom();
    const dist = env.district;

    if (env.roadSurface === 'bamboo_bridge' || env.biome === 'canal_crossing') {
      return { kind: 'BICYCLE', vx: -0.78 };
    }
    if (env.biome === 'school_ground') {
      if (r < 0.38) return { kind: 'BICYCLE', vx: -0.78 };
      if (r < 0.64) return { kind: 'VAN_CART', vx: -0.68 };
      if (r < 0.88) return { kind: 'RICKSHAW_TRAFFIC', vx: -0.74 };
      return { kind: 'CNG_TRAFFIC', vx: -0.84 };
    }
    if (
      this.currentMap.id === 'sylhet' &&
      (env.biome === 'mud_road' || env.biome === 'paddy_field' || env.biome === 'rainy_village')
    ) {
      if (r < 0.48) return { kind: 'BICYCLE', vx: -0.78 };
      if (r < 0.78) return { kind: 'VAN_CART', vx: -0.68 };
      return { kind: 'RICKSHAW_TRAFFIC', vx: -0.74 };
    }
    if (this.currentMap.id === 'sylhet' && env.isRural) {
      if (r < 0.28) return { kind: 'BICYCLE', vx: -0.78 };
      if (r < 0.52) return { kind: 'VAN_CART', vx: -0.68 };
      if (r < 0.72) return { kind: 'RICKSHAW_TRAFFIC', vx: -0.74 };
      if (r < 0.84) return { kind: 'CNG_TRAFFIC', vx: -0.86 };
      if (r < 0.94) return { kind: 'EASY_BIKE', vx: -0.82 };
      return { kind: 'MOTORCYCLE', vx: -1.35 };
    }
    if (this.currentMap.id === 'chattogram') {
      if (dist.archTheme === 'port' || dist.archTheme === 'coastal') {
        if (r < 0.34) return { kind: 'TRUCK', vx: -1.12 };
        if (r < 0.56) return { kind: 'BUS', vx: -1.25 };
        if (r < 0.72) return { kind: 'CNG_TRAFFIC', vx: -0.95 };
        if (r < 0.84) return { kind: 'EASY_BIKE', vx: -0.84 };
        if (r < 0.93) return { kind: 'RICKSHAW_TRAFFIC', vx: -0.76 };
        return { kind: 'MOTORCYCLE', vx: -1.6 };
      }
      if (r < 0.24) return { kind: 'BUS', vx: -1.25 };
      if (r < 0.4) return { kind: 'TRUCK', vx: -1.05 };
      if (r < 0.62) return { kind: 'CNG_TRAFFIC', vx: -0.95 };
      if (r < 0.78) return { kind: 'EASY_BIKE', vx: -0.85 };
      if (r < 0.9) return { kind: 'LEGUNA', vx: -1.06 };
      return { kind: 'CAR', vx: -1.0 };
    }
    if (this.currentMap.id === 'sylhet') {
      if (r < 0.34) return { kind: 'CNG_TRAFFIC', vx: -0.92 };
      if (r < 0.54) return { kind: 'EASY_BIKE', vx: -0.82 };
      if (r < 0.74) return { kind: 'RICKSHAW_TRAFFIC', vx: -0.76 };
      if (r < 0.88) return { kind: 'CAR', vx: -0.95 };
      return { kind: 'MOTORCYCLE', vx: -1.5 };
    }
    if (dist.archTheme === 'flyover' || dist.archTheme === 'commercial') {
      if (r < 0.28) return { kind: 'BUS', vx: -1.28 };
      if (r < 0.44) return { kind: 'LEGUNA', vx: -1.1 };
      if (r < 0.62) return { kind: 'CAR', vx: -1.02 };
      if (r < 0.78) return { kind: 'CNG_TRAFFIC', vx: -0.95 };
      if (r < 0.9) return { kind: 'RICKSHAW_TRAFFIC', vx: -0.76 };
      return { kind: 'MOTORCYCLE', vx: -1.7 };
    }
    if (dist.archTheme === 'old_town') {
      if (r < 0.36) return { kind: 'RICKSHAW_TRAFFIC', vx: -0.74 };
      if (r < 0.58) return { kind: 'CNG_TRAFFIC', vx: -0.9 };
      if (r < 0.74) return { kind: 'VAN_CART', vx: -0.68 };
      if (r < 0.86) return { kind: 'EASY_BIKE', vx: -0.8 };
      return { kind: 'MOTORCYCLE', vx: -1.45 };
    }
    if (r < 0.24) return { kind: 'CNG_TRAFFIC', vx: -0.9 };
    if (r < 0.44) return { kind: 'RICKSHAW_TRAFFIC', vx: -0.76 };
    if (r < 0.62) return { kind: 'BUS', vx: -1.16 };
    if (r < 0.76) return { kind: 'LEGUNA', vx: -1.04 };
    if (r < 0.88) return { kind: 'MOTORCYCLE', vx: -1.55 };
    return { kind: 'CAR', vx: -0.95 };
  }

  private spawnObstacle(
    kind: ObstacleKind,
    groundX: number,
    lane: LaneIndex,
    vx = 0,
    emergingArm?: -1 | 1,
    segmentId?: string,
    segmentS?: number
  ): void {
    const cfg = OBSTACLE_CONFIG[kind];
    for (const existing of this.obstacles) {
      const existingLane = Math.round(existing.lanePos ?? existing.lane);
      if (existingLane !== lane && existing.traffic?.targetLane !== lane) continue;
      const minClearance = (existing.footprintX + cfg.footprintX) * 0.5 + 0.45;
      if (Math.abs(existing.groundX - groundX) < minClearance) {
        return;
      }
      if (
        existingLane === lane &&
        ((cfg.minHeight ?? 0) >= 60 || (existing.minHeight ?? 0) >= 60) &&
        Math.abs(existing.groundX - groundX) < 3.4
      ) {
        return;
      }
    }

    const caption = cfg.captions[Math.floor(this.nextRandom() * cfg.captions.length)];
    const variant = Math.floor(this.nextRandom() * 4);
    const envAtSpawn = sampleEnvironmentAt(this.currentMap.id, Math.max(0, groundX));
    const spawnFootpathMoto =
      kind === 'MOTORCYCLE' &&
      !envAtSpawn.isRural &&
      envAtSpawn.roadSurface !== 'bamboo_bridge' &&
      emergingArm === undefined &&
      lane !== 0 &&
      this.nextRandom() < 0.35;
    const traffic = createDefaultTrafficAgent(
      kind,
      lane,
      vx !== 0 ? Math.abs(vx) * 1.45 : undefined,
      emergingArm,
      variant + this.nextEntityId,
      spawnFootpathMoto
    );
    const startLanePos =
      emergingArm !== undefined
        ? emergingArm * 2.35
        : spawnFootpathMoto && traffic?.footpathSide
          ? traffic.footpathSide * 1.62
          : lane;
    this.obstacles.push({
      id: this.nextEntityId++,
      kind,
      groundX,
      segmentId,
      segmentS,
      lane,
      lanePos: startLanePos,
      headingRad: emergingArm !== undefined ? (emergingArm === -1 ? Math.PI * 0.42 : -Math.PI * 0.42) : 0,
      wheelSpin: 0,
      braking: false,
      traffic,
      footprintX: cfg.footprintX,
      height: cfg.height,
      minHeight: cfg.minHeight,
      counterAction: cfg.counterAction,
      caption,
      hit: false,
      vx,
      variant,
    });
  }

  private cullBehind(minX: number): void {
    this.obstacles = this.obstacles.filter((o) => o.groundX > minX);
    this.coinItems = this.coinItems.filter((c) => c.groundX > minX && !c.collected);
    this.landmarks = this.landmarks.filter((lm) => lm.groundX > minX - 2.0);
    this.props = this.props.filter((p) => p.groundX > minX - 2.5);
    this.wireSpans = this.wireSpans.filter((w) => {
      if (w.layer === 'service_drop') {
        return w.fromX - 2.45 > minX - 2.5 && w.fromX > minX - 2.5;
      }
      if (w.layer === 'cross_street') {
        return Math.min(w.fromX, w.toX) > minX - 2.5;
      }
      return Math.max(w.fromX, w.toX) > minX - 2.5;
    });
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vz -= 640 * dt;
      p.groundX += p.vx * dt;
      p.groundY += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
    }
  }

  public getAvgReactionMs(): number {
    if (this.reactionTimesMs.length === 0) return 0;
    const sum = this.reactionTimesMs.reduce((a, b) => a + b, 0);
    return Math.round(sum / this.reactionTimesMs.length);
  }

  public getAccuracyPct(): number {
    const total = this.obstaclesAvoided + this.missedOpportunities;
    if (total === 0) return 100;
    return Math.round((this.obstaclesAvoided / total) * 100);
  }

  public getReflexScore(): number {
    const avgMs = this.getAvgReactionMs();
    const speedBonus = avgMs > 0 ? Math.max(0, Math.round((700 - avgMs) * 0.4)) : 0;
    const accFactor = this.getAccuracyPct() / 100;
    return Math.round(
      (this.reflexBonusPoints + this.bestCombo * 30 + this.perfectDodges * 45 + speedBonus) *
        Math.max(0.5, accFactor)
    );
  }

  public getRunStats(): ReflexRunStats {
    return {
      obstaclesAvoided: this.obstaclesAvoided,
      successfulJumps: this.successfulJumps,
      successfulFastFalls: this.successfulFastFalls,
      successfulDodges: this.successfulDodges,
      nearMisses: this.nearMisses,
      perfectDodges: this.perfectDodges,
      missedOpportunities: this.missedOpportunities,
      combo: this.combo,
      bestCombo: this.bestCombo,
      multiplier: this.scoreMultiplier,
      avgReactionMs: this.getAvgReactionMs(),
      accuracyPct: this.getAccuracyPct(),
      reflexScore: this.getReflexScore(),
      difficultyPhase: this.difficultyPhase,
      specialMomentsCompleted: this.specialMomentsCompleted,
    };
  }

  public getScore(): number {
    return Math.round(
      this.totalDistanceRun * 10 + this.coins * 25 + this.gold * 250 + this.reflexBonusPoints
    );
  }

  public getSnapshot(): HudSnapshot {
    const stats = this.getRunStats();
    return {
      phase: this.phase,
      mapId: this.currentMap.id,
      lockedMapId: this.lockedMapId,
      isMapLocked: this.isMapLocked(),
      mapName: this.currentMap.name,
      mapNameBn: this.currentMap.nameBn,
      districtName: this.currentDistrict.name,
      districtNameBn: this.currentDistrict.nameBn,
      score: this.getScore(),
      coins: this.coins,
      gold: this.gold,
      distanceTiles: Math.floor(this.playerX),
      cycleLengthTiles: this.currentMap.cycleLengthTiles,
      lastCheckpointX: this.lastCheckpointX,
      lastCheckpointName: this.lastCheckpointName,
      reviveCost: this.getReviveCost(),
      revivesUsed: this.revivesUsed,
      speedMult: this.speedMult,
      lane: this.lane,
      playerState: this.playerState,
      caption: this.caption ? { ...this.caption } : null,
      landmarkToast: this.landmarkToast ? { ...this.landmarkToast } : null,
      achievementToast: this.achievementToast ? { ...this.achievementToast } : null,
      doubleCoinsTimer: this.doubleCoinsTimer,
      magnetTimer: this.magnetTimer,
      discoveredHistoricalIds: [...this.discoveredHistoricalIds],
      totalHistoricalCount: getTotalHistoricalCatalogCount(),
      lifetimeDistanceMetres: Math.floor(this.lifetimeDistanceMetres),
      platinumThresholdMetres: PLATINUM_DISTANCE_THRESHOLD_M,
      platinumUnlocked: this.platinumUnlocked,
      bestDistance: this.bestDistance,
      deathReason: this.deathReason,
      walletCoins: this.walletCoins,
      walletGold: this.walletGold,
      totalCoinsCollectedLifetime: this.totalCoinsCollectedLifetime,
      ownedCosmeticIds: [...this.ownedCosmeticIds],
      equippedCosmetics: { ...this.equippedCosmetics },
      branchPrompt: null,
      activeBranch: null,
      playerHeadingDeg: 0,
      currentSegmentId: this.currentSegmentId,
      targetSegmentId: null,
      isTurning: false,
      combo: this.combo,
      bestCombo: this.bestCombo,
      scoreMultiplier: this.scoreMultiplier,
      reflexScore: stats.reflexScore,
      avgReactionMs: stats.avgReactionMs,
      accuracyPct: stats.accuracyPct,
      difficultyPhase: this.difficultyPhase,
      activeMoment: this.activeMoment ? { ...this.activeMoment } : null,
      reflexFeedback: this.reflexFeedback ? { ...this.reflexFeedback } : null,
      runStats: stats,
    };
  }
}
