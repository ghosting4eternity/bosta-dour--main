import type { EquippedCosmetics } from './cosmetics';
import type { ShopIdentity } from './shops';

export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'revive'
  | 'gameover';

export type PlayerState = 'HOP' | 'STUMBLE' | 'DEAD';

export type PlayerAnimState =
  | 'idle'
  | 'hopping'
  | 'jumping'
  | 'landing'
  | 'stumbling'
  | 'recovering'
  | 'gameover';

export type RoadTypologyId =
  | 'urban_arterial'
  | 'commercial_city'
  | 'mixed_urban'
  | 'narrow_residential'
  | 'old_dhaka_lane'
  | 'market_road'
  | 'school_institutional'
  | 'flyover_approach'
  | 'rural_paved'
  | 'rural_brick'
  | 'earthen_village'
  | 'river_canal_wetland';

export type IntersectionKind =
  | 'four_way'
  | 'three_way'
  | 't_junction'
  | 'market_crossing'
  | 'narrow_lane'
  | 'roundabout_apron'
  | 'flyover_ramp'
  | 'service_merge';

export type TrafficSignalColor = 'green' | 'amber' | 'red';

export type TrafficCongestionLevel =
  | 'light'
  | 'moderate'
  | 'heavy'
  | 'stop_and_go'
  | 'jam';

export type ObstacleKind =
  | 'POTHOLE'
  | 'MANHOLE'
  | 'SPEED_BREAKER'
  | 'ROADWORK_BARRICADE'
  | 'VENDING_CART'
  | 'FALLEN_BRANCH'
  | 'BUS'
  | 'TRUCK'
  | 'CNG_TRAFFIC'
  | 'RICKSHAW_TRAFFIC'
  | 'EASY_BIKE'
  | 'LEGUNA'
  | 'CAR'
  | 'MOTORCYCLE'
  | 'RAIN_PUDDLE'
  | 'WOOD_LOG'
  | 'BICYCLE'
  | 'VAN_CART'
  | 'OVERHEAD_BARRIER'
  | 'CONSTRUCTION_GANTRY';

export type EnvironmentalZoneId =
  | 'carriageway'
  | 'nmv_lane'
  | 'curb'
  | 'shoulder'
  | 'footpath'
  | 'shop_frontage'
  | 'stall_bay'
  | 'building_zone'
  | 'rural_field'
  | 'water'
  | 'rooftop';

export type LaneIndex = -1 | 0 | 1;

export type MapId = 'dhaka' | 'chattogram' | 'sylhet';

export type RouteBiome =
  | 'urban_street'
  | 'old_alley'
  | 'waterfront'
  | 'sloping_city'
  | 'village_lane'
  | 'mud_road'
  | 'paddy_field'
  | 'canal_crossing'
  | 'village_market'
  | 'school_ground'
  | 'tea_valley'
  | 'rainy_village';

export type RoadSurfaceStyle =
  | 'asphalt'
  | 'brick_lane'
  | 'hbb_brick'
  | 'bfs_brick'
  | 'concrete'
  | 'haor_embankment'
  | 'mud_road'
  | 'bamboo_bridge'
  | 'wet_mud';

export type PropKind =
  | 'BUILDING'
  | 'UNIVERSITY_HALL'
  | 'METRO_PILLAR'
  | 'TEA_STALL'
  | 'BUS_STOP'
  | 'TRAFFIC_SIGNAL'
  | 'DIRECTION_BOARD'
  | 'TEA_VENDOR'
  | 'STREET_VENDOR'
  | 'POLE'
  | 'RICKSHAW'
  | 'CNG'
  | 'BILLBOARD'
  | 'COCONUT_TREE'
  | 'PALM_TREE'
  | 'BANYAN_TREE'
  | 'MANGO_TREE'
  | 'TEA_SHADE_TREE'
  | 'TEA_BUSH'
  | 'BOAT'
  | 'PORT_CRANE'
  | 'PEDESTRIAN'
  | 'TIN_HOUSE'
  | 'SCHOOL_HOUSE'
  | 'MARKET_STALL'
  | 'PADDY_FIELD'
  | 'BAMBOO_GROVE'
  | 'VILLAGE_POND'
  | 'PLAYGROUND_FIELD'
  | 'PARKED_BICYCLE'
  | 'SCHOOL_BAGS'
  | 'FRIENDS_GROUP'
  | 'ROOFTOP_KITE';

export interface LandmarkDef {
  id: string;
  name: string;
  nameBn: string;
  history: string;
  groundX: number;
  accentColor: string;
  archStyle?: 'mughal' | 'curzon' | 'bridge' | 'clock' | 'coastal' | 'tea';
  secondaryColor?: string;
  goldAward?: number;
  gateHeight?: number;
  gateSpanHalfY?: number;
  triggerToleranceX?: number;
  gateStyle?:
    | 'ahsan_manjil_palace'
    | 'lalbagh_fort_gate'
    | 'curzon_arch'
    | 'bridge'
    | 'clock'
    | 'coastal'
    | 'tea'
    | 'mughal';
  districtId?: string;
  yearBuilt?: string;
}

export interface DistrictSegmentDef {
  id: string;
  name: string;
  nameBn: string;
  subtitle: string;
  subtitleBn?: string;
  startX: number;
  endX: number;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  skylineColor: string;
  terrainColor: string;
  roadColor: string;
  roadAltColor: string;
  curbColor: string;
  foliageColor: string;
  /** Subtle hillside elevation pitch in Chattagram/Sylhet (-1..+1) */
  hillSlope: number;
  /** Road shoulder width multiplier */
  roadScale: number;
  /** Regional traffic frequency multiplier */
  trafficDensity: number;
  /** Architectural theme tag */
  archTheme:
    | 'riverfront'
    | 'commercial'
    | 'campus'
    | 'old_town'
    | 'flyover'
    | 'boulevard'
    | 'port'
    | 'coastal'
    | 'bazaar'
    | 'hills'
    | 'tea_valley';
  signsBn: string[];
  treeWeights: Array<'COCONUT_TREE' | 'PALM_TREE' | 'BANYAN_TREE' | 'MANGO_TREE' | 'TEA_SHADE_TREE'>;
}

export interface MapDef {
  id: MapId;
  name: string;
  nameBn: string;
  subtitle: string;
  cycleLengthTiles: number;
  baseSpeed: number;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  roadColor: string;
  roadAltColor: string;
  curbColor: string;
  foliageColor: string;
  districts: DistrictSegmentDef[];
  landmarks: LandmarkDef[];
}

export type CngTeslaProfile =
  | 'gap_sprinter'
  | 'zig_zag'
  | 'brake_checker'
  | 'stop_and_go';

export interface TrafficAgentState {
  desiredSpeed: number;
  maxAccel: number;
  comfortableDecel: number;
  minGap: number;
  timeHeadway: number;
  canWeave: boolean;
  targetLane: LaneIndex;
  busDwellRemaining?: number;
  dwelledStopId?: string;
  busPulledOut?: boolean;
  emergingArm?: -1 | 1;
  teslaProfile?: CngTeslaProfile;
  footpathRider?: boolean;
  footpathSide?: -1 | 1;
}

export interface ObstacleEntity {
  id: number;
  kind: ObstacleKind;
  groundX: number;
  segmentId?: string;
  segmentS?: number;
  worldX?: number;
  worldY?: number;
  worldZ?: number;
  worldHeadingRad?: number;
  lane: LaneIndex;
  /** Continuous lateral position for smooth lane merges and turning traffic */
  lanePos?: number;
  /** Yaw heading in radians for turning or lane-changing vehicles */
  headingRad?: number;
  /** Cumulative wheel rotation angle in radians */
  wheelSpin?: number;
  /** Whether brake taillights should glow */
  braking?: boolean;
  /** Dynamic IDM traffic agent state */
  traffic?: TrafficAgentState;
  footprintX: number;
  height: number;
  /** Minimum clearance height for overhead/gantry hazards (grounded/auto-hop passes below if z < minHeight) */
  minHeight?: number;
  /** Expected counter-action for reflex tracking */
  counterAction?: 'dodge' | 'jump' | 'fast_fall';
  /** Telegraph countdown before a lane merge begins (seconds) */
  telegraphTimer?: number;
  /** Direction of telegraphed lane shift (-1 left, +1 right) */
  laneCueDir?: -1 | 1;
  /** Simulation time when obstacle entered reaction threat window */
  enteredThreatAtSec?: number;
  /** Simulation time when player issued matching counter-action */
  reactedAtSec?: number;
  /** True once obstacle has been scored as avoided/dodged */
  clearedScored?: boolean;
  /** True if near-miss bonus already awarded */
  nearMissAwarded?: boolean;
  caption: string;
  hit: boolean;
  vx: number;
  variant?: number;
}

export type CoinKind = 'GENERAL' | 'HISTORICAL' | 'DOUBLE_2X' | 'MAGNET';

export interface CoinEntity {
  id: number;
  kind: CoinKind;
  groundX: number;
  segmentId?: string;
  segmentS?: number;
  lane: LaneIndex;
  /** Continuous lateral ground position used when Magnet smoothly pulls coins */
  lanePos?: number;
  z: number;
  collected: boolean;
  /** Present on HISTORICAL coins tied to a specific landmark */
  landmarkId?: string;
  landmarkName?: string;
  landmarkNameBn?: string;
  goldValue?: number;
  attracted?: boolean;
}

export interface LandmarkEntity {
  id: string;
  name: string;
  nameBn: string;
  history: string;
  groundX: number;
  segmentId?: string;
  segmentS?: number;
  accentColor: string;
  secondaryColor?: string;
  goldAward?: number;
  gateHeight?: number;
  gateSpanHalfY?: number;
  archStyle?: 'mughal' | 'curzon' | 'bridge' | 'clock' | 'coastal' | 'tea';
  gateStyle?: LandmarkDef['gateStyle'];
  yearBuilt?: string;
  triggered: boolean;
}

export interface PedestrianAnimState {
  walkSpeed: number;
  walkDir: -1 | 1;
  walkPhase: number;
  baseGroundX: number;
  baseLateral: number;
  isCrossing?: boolean;
  crossingProgress?: number;
  crosswalkInterId?: string;
  heightScale?: number;
  isStudent?: boolean;
  carryProp?: 'none' | 'bag' | 'basket' | 'umbrella';
  footpathStepOffset?: number;
}

export interface PropEntity {
  id: number;
  groundX: number;
  segmentId?: string;
  segmentS?: number;
  side: -1 | 1;
  kind: PropKind;
  variant: number;
  label?: string;
  archTheme?: DistrictSegmentDef['archTheme'];
  districtId?: string;
  shop?: ShopIdentity;
  lateralOffset?: number;
  zone?: EnvironmentalZoneId;
  recessedSetback?: number;
  hasTreePit?: boolean;
  hasTransformer?: boolean;
  hasCoiledCable?: boolean;
  crossRoadWire?: boolean;
  pedAnim?: PedestrianAnimState;
}

export type WireLayer = 'electrical' | 'telecom' | 'service_drop' | 'cross_street';

export interface WireSpanEntity {
  id: number;
  mapId: MapId;
  districtId: string;
  segmentId?: string;
  fromS?: number;
  toS?: number;
  layer: WireLayer;
  side: -1 | 1;
  fromX: number;
  fromYFactor: number;
  fromZ: number;
  toX: number;
  toYFactor: number;
  toZ: number;
  /** Depth coordinate in groundX used for unified back-to-front sorting in drawList */
  depthX: number;
  sagBase: number;
  strandCount: number;
  hasSpliceBox?: boolean;
  hasMidSpanTie?: boolean;
}

export interface Particle {
  active: boolean;
  groundX: number;
  groundY: number;
  segmentId?: string;
  segmentS?: number;
  worldX?: number;
  worldY?: number;
  worldZ?: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface CaptionPopup {
  text: string;
  kind: 'STUMBLE' | 'DEADLY' | 'INFO';
  timer: number;
}

export interface LandmarkToast {
  name: string;
  history: string;
  badge?: string;
  timer: number;
}

export interface AchievementToast {
  title: string;
  subtitle: string;
  badge: string;
  timer: number;
}

export type BranchArmChoice = 'left' | 'center' | 'right';

export type NetworkJunctionType =
  | 't_headon'
  | 't_left'
  | 't_right'
  | 'four_way'
  | 'y_junction'
  | 'split_merge'
  | 'merge_in'
  | 'curved_bend';

export interface RoadPointSample {
  s: number;
  wx: number;
  wy: number;
  wz: number;
  headingRad: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  kappa: number;
  roadScale: number;
}

export interface BranchArmSpec {
  label: string;
  labelBn: string;
  extraCurvature: number;
  extraElevation?: number;
  widthMult?: number;
  roadSurfaceOverride?: RoadSurfaceStyle;
  congestionBoost?: number;
}

export interface BranchJunctionDef {
  id: string;
  mapId: MapId;
  groundX: number;
  endX: number;
  name: string;
  nameBn: string;
  leftArm?: BranchArmSpec;
  centerArm: BranchArmSpec;
  rightArm?: BranchArmSpec;
}

export interface ActiveBranchState {
  junctionId: string;
  arm: BranchArmChoice;
  label: string;
  labelBn: string;
  startX: number;
  endX: number;
  extraCurvature: number;
  extraElevation: number;
  widthMult: number;
  roadSurfaceOverride?: RoadSurfaceStyle;
  congestionBoost: number;
}

export interface BranchPromptSnapshot {
  junctionId: string;
  junctionType?: NetworkJunctionType;
  junctionName: string;
  junctionNameBn: string;
  leftLabel?: string;
  leftLabelBn?: string;
  centerLabel?: string;
  centerLabelBn?: string;
  rightLabel?: string;
  rightLabelBn?: string;
  chosenArm: BranchArmChoice;
  defaultArm?: BranchArmChoice;
  distanceTiles: number;
}

export type RandomEventType =
  | 'merging_rickshaw'
  | 'cng_junction_slowdown'
  | 'moto_gap_filter'
  | 'bus_pullout'
  | 'pedestrian_cross_alert'
  | 'bicycle_side_entry'
  | 'cart_bottleneck'
  | 'post_bend_pothole'
  | 'construction_narrowing'
  | 'traffic_squeeze'
  | 'sudden_merge'
  | 'bus_stop_rush'
  | 'market_rush'
  | 'road_repair'
  | 'moving_gap'
  | 'rapid_sequence'
  | 'coin_temptation'
  | 'tesla_moment'
  | 'footpath_invasion'
  | 'bus_departure'
  | 'pedestrian_dart';

export type DifficultyPhase = 'beginner' | 'intermediate' | 'advanced' | 'expert';

export type SpecialMomentType =
  | 'reflex_rush'
  | 'coin_storm'
  | 'traffic_wave'
  | 'focus_burst';

export interface ActiveSpecialMoment {
  type: SpecialMomentType;
  label: string;
  labelBn: string;
  remainingSec: number;
  totalSec: number;
}

export interface ReflexFeedbackPopup {
  text: string;
  kind: 'combo' | 'perfect' | 'near_miss' | 'moment' | 'warning';
  multiplier: number;
  timer: number;
}

export interface ReflexRunStats {
  obstaclesAvoided: number;
  successfulJumps: number;
  successfulFastFalls: number;
  successfulDodges: number;
  nearMisses: number;
  perfectDodges: number;
  missedOpportunities: number;
  combo: number;
  bestCombo: number;
  multiplier: number;
  avgReactionMs: number;
  accuracyPct: number;
  reflexScore: number;
  difficultyPhase: DifficultyPhase;
  specialMomentsCompleted: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mapId: MapId;
  lockedMapId: MapId | null;
  isMapLocked: boolean;
  mapName: string;
  mapNameBn: string;
  districtName: string;
  districtNameBn: string;
  score: number;
  coins: number;
  gold: number;
  distanceTiles: number;
  cycleLengthTiles: number;
  lastCheckpointX: number;
  lastCheckpointName: string;
  reviveCost: number;
  revivesUsed: number;
  speedMult: number;
  lane: LaneIndex;
  playerState: PlayerState;
  caption: CaptionPopup | null;
  landmarkToast: LandmarkToast | null;
  achievementToast: AchievementToast | null;
  doubleCoinsTimer: number;
  magnetTimer: number;
  discoveredHistoricalIds: string[];
  totalHistoricalCount: number;
  lifetimeDistanceMetres: number;
  platinumThresholdMetres: number;
  platinumUnlocked: boolean;
  bestDistance: number;
  deathReason: string;
  walletCoins: number;
  walletGold: number;
  totalCoinsCollectedLifetime: number;
  ownedCosmeticIds: string[];
  equippedCosmetics: EquippedCosmetics;
  branchPrompt: BranchPromptSnapshot | null;
  activeBranch: { label: string; labelBn: string; progressPct: number } | null;
  playerHeadingDeg?: number;
  currentSegmentId?: string;
  targetSegmentId?: string | null;
  isTurning?: boolean;
  combo: number;
  bestCombo: number;
  scoreMultiplier: number;
  reflexScore: number;
  avgReactionMs: number;
  accuracyPct: number;
  difficultyPhase: DifficultyPhase;
  activeMoment: ActiveSpecialMoment | null;
  reflexFeedback: ReflexFeedbackPopup | null;
  runStats: ReflexRunStats;
}
