import { smoothstep } from '../perspective';
import {
  computeFlyoverAndBranchElevationY,
  sampleLocalSpineAt,
  type LocalSpineTable,
  type SpineSample,
} from '../roadSpline';
import { headingToBasis, normalizeAngleRad } from '../roadGraph';
import type { ActiveBranchState, MapId, RoadPointSample } from '../types';

/** Lateral width (metres) of one game lane unit (-1, 0, +1). */
export const LANE_WORLD_WIDTH = 2.6;

/** Longitudinal length (metres) of one game groundX tile unit. */
export const TILE_WORLD_LEN = 3.0;

/** Conversion from BostaEngine vertical z units (0..180) into Three.js metres. */
export const ENGINE_Z_TO_METERS = 0.021;

/** Visible longitudinal window around the active camera anchor (tiles). */
export const VISIBLE_BEHIND_TILES = 4;
export const VISIBLE_AHEAD_TILES = 43;

export interface ThreeVec3Like {
  x: number;
  y: number;
  z: number;
}

/**
 * Smooth periodic hill/elevation profile in metres for each city route.
 * - Dhaka: flat riverine floodplain (0m) for authentic delta geography.
 * - Chattagram: flat coastal Patenga & Port, gently rising through Agrabad & New Market,
 *   climbing green hills through GEC & Foy's Lake before descending back to cycle start.
 * - Sylhet: gentle canal bridge arch over Surma/canal_crossing (+0.85m), Keane Bridge rise,
 *   and rolling tea-garden hills around Amberkhana & SUST.
 */
export function computeHillProfileY(mapId: MapId, groundX: number): number {
  if (mapId === 'dhaka') {
    return 0;
  }

  if (mapId === 'chattogram') {
    const cycle = 300;
    const x = ((groundX % cycle) + cycle) % cycle;
    // Flat sea level at Patenga & Port (0..95)
    if (x < 95) return 0;
    // Gentle rise Agrabad -> New Market -> GEC peak around x=240
    if (x < 245) {
      const t = smoothstep(95, 245, x);
      return t * 7.8 + Math.sin(t * Math.PI * 2) * 0.35;
    }
    // Descend Foy's Lake back to flat coastal seam before x=300
    const down = smoothstep(245, 296, x);
    return (1 - down) * 7.8;
  }

  // Sylhet (cycle 300)
  const cycle = 300;
  const x = ((groundX % cycle) + cycle) % cycle;
  let y = 0;

  // Bamboo canal bridge subtle arch (x = 24..46)
  if (x >= 24 && x <= 46) {
    const archT = (x - 24) / 22;
    y += Math.sin(archT * Math.PI) * 0.9;
  }

  // Keane Bridge urban overpass rise (x = 58..88)
  if (x >= 58 && x <= 88) {
    const bridgeT = (x - 58) / 30;
    y += Math.sin(bridgeT * Math.PI) * 1.45;
  }

  // Rolling countryside/tea hills (x = 185..296)
  if (x >= 185 && x <= 296) {
    const hillT = (x - 185) / 111;
    y += Math.sin(hillT * Math.PI) * 3.6 + Math.sin(hillT * Math.PI * 3) * 0.45;
  }

  return y;
}

/**
 * Full 3D elevation combining regional terrain profile with flyover ramps & active branch elevation.
 */
export function computeFullElevationY(
  mapId: MapId,
  groundX: number,
  activeBranch?: ActiveBranchState | null
): number {
  return (
    computeHillProfileY(mapId, groundX) +
    computeFlyoverAndBranchElevationY(mapId, groundX, activeBranch)
  );
}

/**
 * Maps BostaEngine world coordinates (groundX, lateral, engineZ) into right-handed Three.js space
 * anchored longitudinally around activeX (playerX during play, titleScrollX on title).
 * Keeping Z relative to activeX guarantees zero floating-point precision jitter at 916 km+.
 */
export function engineToThreeWorld(
  groundX: number,
  activeX: number,
  lateral: number,
  engineZ: number,
  mapId: MapId,
  roadScale = 1,
  out: ThreeVec3Like = { x: 0, y: 0, z: 0 }
): ThreeVec3Like {
  out.x = lateral * roadScale * LANE_WORLD_WIDTH;
  out.y = computeHillProfileY(mapId, groundX) + engineZ * ENGINE_Z_TO_METERS;
  out.z = -(groundX - activeX) * TILE_WORLD_LEN;
  return out;
}

const _tmpSpineSample: SpineSample = {
  s: 0,
  x: 0,
  y: 0,
  z: 0,
  headingRad: 0,
  tx: 0,
  tz: -1,
  nx: 1,
  nz: 0,
  kappa: 0,
};

/**
 * Projects (groundX, lateral, engineZ) onto the curved local 3D road spline table.
 * Returns headingRad so callers can orient vehicles, buildings, poles, and gates along the curve.
 */
export function splineToThreeWorld(
  spine: LocalSpineTable,
  groundX: number,
  lateral: number,
  engineZ: number,
  roadScale = 1,
  out: ThreeVec3Like = { x: 0, y: 0, z: 0 }
): number {
  const s = sampleLocalSpineAt(spine, groundX, _tmpSpineSample);
  const latMeters = lateral * roadScale * LANE_WORLD_WIDTH;
  out.x = s.x + s.nx * latMeters;
  out.y = s.y + engineZ * ENGINE_Z_TO_METERS;
  out.z = s.z + s.nz * latMeters;
  return s.headingRad;
}

export function dampScalar(current: number, target: number, lambda: number, dt: number): number {
  return target + (current - target) * Math.exp(-lambda * Math.max(0, dt));
}

export interface CameraTargetPose {
  posX: number;
  posY: number;
  posZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  fov: number;
}

/**
 * Computes ideal third-person chase camera or title-screen flyover camera pose
 * based on viewport aspect ratio, player lateral lane, jump height, speed, and optional curved spline.
 */
export function computeDesiredCameraPose(params: {
  phase: 'title' | 'playing' | 'paused' | 'revive' | 'gameover';
  mapId: MapId;
  activeX: number;
  lanePos: number;
  playerZ: number;
  speedMult: number;
  aspect: number;
  elapsedSec: number;
  spine?: LocalSpineTable;
  activeBranch?: ActiveBranchState | null;
  roadWidthScale?: number;
}): CameraTargetPose {
  const {
    phase,
    mapId,
    activeX,
    lanePos,
    playerZ,
    speedMult,
    aspect,
    elapsedSec,
    spine,
    activeBranch,
    roadWidthScale = 1,
  } = params;
  const baseTerrainY = computeFullElevationY(mapId, activeX, activeBranch);
  const aheadTerrainY = computeFullElevationY(mapId, activeX + 5.5, activeBranch);
  const slopeBias = (aheadTerrainY - baseTerrainY) * 0.35;

  const isPortrait = aspect < 0.85;
  const isNarrow = aspect < 1.15;

  // Sample near + far curve lookahead so camera rotates smoothly into upcoming turns & junctions
  let aheadLookCurveX = 0;
  let aheadLookCurveZ = -15.5;
  let backCamOffsetX = 0;
  if (spine) {
    const nearLook = sampleLocalSpineAt(spine, activeX + 4.8);
    const farLook = sampleLocalSpineAt(spine, activeX + 9.4);
    aheadLookCurveX = nearLook.x * 0.56 + farLook.x * 0.22;
    aheadLookCurveZ = nearLook.z * 0.72 + farLook.z * 0.28;
    const backSample = sampleLocalSpineAt(spine, activeX - 2.6);
    backCamOffsetX = backSample.x * 0.45;
  }

  if (phase === 'title') {
    const swayX = Math.sin(elapsedSec * 0.42) * 0.95;
    const baseFov = isPortrait ? 60 : isNarrow ? 54 : 48;
    return {
      posX: swayX + backCamOffsetX * 0.4,
      posY: baseTerrainY + (isPortrait ? 4.35 : 3.75),
      posZ: isPortrait ? 8.8 : 7.4,
      lookX: swayX * 0.25 + aheadLookCurveX * 0.85,
      lookY: baseTerrainY + 1.85 + slopeBias,
      lookZ: spine ? aheadLookCurveZ : -14.5,
      fov: baseFov,
    };
  }

  const playerWorldX = lanePos * LANE_WORLD_WIDTH * roadWidthScale;
  const playerJumpMeters = playerZ * ENGINE_Z_TO_METERS;
  const baseFov = isPortrait ? 64 : isNarrow ? 57 : 52;
  const speedFovBoost = Math.max(0, speedMult - 0.95) * 4.5;

  return {
    posX: playerWorldX * 0.76 + backCamOffsetX * 0.48,
    posY: baseTerrainY + (isPortrait ? 5.2 : 4.45) + playerJumpMeters * 0.36 + Math.max(0, -slopeBias * 0.4),
    posZ: isPortrait ? 9.6 : 8.1,
    lookX: playerWorldX * 0.56 + aheadLookCurveX * 0.88,
    lookY: baseTerrainY + 1.55 + playerJumpMeters * 0.28 + slopeBias,
    lookZ: spine ? aheadLookCurveZ : -15.5,
    fov: baseFov + speedFovBoost,
  };
}

export interface WorldOrigin2D {
  x: number;
  z: number;
}

/**
 * Shortest-arc exponential angular damping in radians across the +-PI boundary.
 */
export function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  const diff = normalizeAngleRad(target - current);
  const factor = 1 - Math.exp(-lambda * Math.max(0, dt));
  return normalizeAngleRad(current + diff * factor);
}

/**
 * Projects a RoadPointSample + lateral offset (in game lane units) + vertical engineZ
 * into right-handed Three.js space centered around `origin` (for float precision).
 */
export function segmentPointToThreeWorld(
  sample: RoadPointSample,
  lateral: number,
  engineZ: number,
  roadScale = 1,
  origin: WorldOrigin2D = { x: 0, z: 0 },
  out: ThreeVec3Like = { x: 0, y: 0, z: 0 }
): ThreeVec3Like {
  const latMeters = lateral * roadScale * LANE_WORLD_WIDTH;
  out.x = sample.wx - origin.x + sample.nx * latMeters;
  out.y = sample.wy + engineZ * ENGINE_Z_TO_METERS;
  out.z = sample.wz - origin.z + sample.nz * latMeters;
  return out;
}

/**
 * World-space third-person chase camera that orbits smoothly behind `playerWorldPos`
 * along `-T(camHeadingRad)` as the player turns onto connected roads.
 */
export function computeWorldCameraPose(params: {
  phase: 'title' | 'playing' | 'paused' | 'revive' | 'gameover';
  playerWorldPos: { wx: number; wy: number; wz: number };
  aheadWorldPos?: { wx: number; wy: number; wz: number };
  camHeadingRad: number;
  lanePos: number;
  playerZ: number;
  speedMult: number;
  aspect: number;
  elapsedSec: number;
  origin?: WorldOrigin2D;
}): CameraTargetPose {
  const {
    phase,
    playerWorldPos,
    aheadWorldPos,
    camHeadingRad,
    playerZ,
    speedMult,
    aspect,
    elapsedSec,
    origin = { x: 0, z: 0 },
  } = params;

  const px = playerWorldPos.wx - origin.x;
  const py = playerWorldPos.wy;
  const pz = playerWorldPos.wz - origin.z;
  const basis = headingToBasis(camHeadingRad);

  const isPortrait = aspect < 0.85;
  const isNarrow = aspect < 1.15;

  const aheadY = aheadWorldPos ? aheadWorldPos.wy : py;
  const slopeBias = (aheadY - py) * 0.35;

  if (phase === 'title') {
    const swayLat = Math.sin(elapsedSec * 0.42) * 0.95;
    const camBack = isPortrait ? 8.8 : 7.4;
    const lookFwd = 14.5;
    const baseFov = isPortrait ? 60 : isNarrow ? 54 : 48;
    return {
      posX: px - basis.tx * camBack + basis.nx * swayLat,
      posY: py + (isPortrait ? 4.35 : 3.75),
      posZ: pz - basis.tz * camBack + basis.nz * swayLat,
      lookX: px + basis.tx * lookFwd + basis.nx * (swayLat * 0.25),
      lookY: py + 1.85 + slopeBias,
      lookZ: pz + basis.tz * lookFwd + basis.nz * (swayLat * 0.25),
      fov: baseFov,
    };
  }

  const jumpMeters = playerZ * ENGINE_Z_TO_METERS;
  const camBack = isPortrait ? 9.8 : 8.3;
  const lookFwd = 15.5;
  const baseFov = isPortrait ? 64 : isNarrow ? 57 : 52;
  const speedFovBoost = Math.max(0, speedMult - 0.95) * 4.5;

  const rawAheadX = aheadWorldPos ? aheadWorldPos.wx - origin.x : px + basis.tx * lookFwd;
  const rawAheadZ = aheadWorldPos ? aheadWorldPos.wz - origin.z : pz + basis.tz * lookFwd;
  const straightLookX = px + basis.tx * lookFwd;
  const straightLookZ = pz + basis.tz * lookFwd;
  const lookX = straightLookX * 0.72 + rawAheadX * 0.28;
  const lookZ = straightLookZ * 0.72 + rawAheadZ * 0.28;

  return {
    posX: px - basis.tx * camBack,
    posY: py + (isPortrait ? 5.25 : 4.5) + jumpMeters * 0.36 + Math.max(0, -slopeBias * 0.4),
    posZ: pz - basis.tz * camBack,
    lookX,
    lookY: py + 1.55 + jumpMeters * 0.28 + slopeBias,
    lookZ,
    fov: baseFov + speedFovBoost,
  };
}

