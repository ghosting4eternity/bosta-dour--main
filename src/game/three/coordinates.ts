import { smoothstep } from '../perspective';
import type { MapId } from '../types';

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
 * based on viewport aspect ratio, player lateral lane, jump height, and speed.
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
}): CameraTargetPose {
  const { phase, mapId, activeX, lanePos, playerZ, speedMult, aspect, elapsedSec } = params;
  const baseTerrainY = computeHillProfileY(mapId, activeX);
  const aheadTerrainY = computeHillProfileY(mapId, activeX + 5.5);
  const slopeBias = (aheadTerrainY - baseTerrainY) * 0.35;

  const isPortrait = aspect < 0.85;
  const isNarrow = aspect < 1.15;

  if (phase === 'title') {
    // Showcase angle keeping player framed in lower-center while revealing vibrant 3D street ahead
    const swayX = Math.sin(elapsedSec * 0.42) * 0.95;
    const baseFov = isPortrait ? 60 : isNarrow ? 54 : 48;
    return {
      posX: swayX,
      posY: baseTerrainY + (isPortrait ? 4.35 : 3.75),
      posZ: isPortrait ? 8.8 : 7.4,
      lookX: swayX * 0.25,
      lookY: baseTerrainY + 1.85 + slopeBias,
      lookZ: -14.5,
      fov: baseFov,
    };
  }

  const playerWorldX = lanePos * LANE_WORLD_WIDTH;
  const playerJumpMeters = playerZ * ENGINE_Z_TO_METERS;
  const baseFov = isPortrait ? 64 : isNarrow ? 57 : 52;
  const speedFovBoost = Math.max(0, speedMult - 0.95) * 4.5;

  return {
    posX: playerWorldX * 0.72,
    posY: baseTerrainY + (isPortrait ? 5.2 : 4.45) + playerJumpMeters * 0.36 + Math.max(0, -slopeBias * 0.4),
    posZ: isPortrait ? 9.6 : 8.1,
    lookX: playerWorldX * 0.54,
    lookY: baseTerrainY + 1.55 + playerJumpMeters * 0.28 + slopeBias,
    lookZ: -15.5,
    fov: baseFov + speedFovBoost,
  };
}
