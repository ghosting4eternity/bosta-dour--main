import type { ObstacleKind } from './types';

export const STEERING_SENSITIVITY_MIN = 0.6;
export const STEERING_SENSITIVITY_MAX = 1.6;
export const STEERING_SENSITIVITY_DEFAULT = 1.0;

/**
 * Playable lateral half-width in normalized lane units (before roadWidthScale).
 * Road carriageway edge sits at +/-1.50 (3.9m * roadScale); player sack radius is 0.35m (~0.135 lane units),
 * leaving a safe margin inside the curb so the runner never clips into drains or footpaths.
 */
export const BASE_PLAYABLE_MAX_LATERAL = 1.34;

/** Player sack lateral collision half-width in lane units (0.35m / 2.6m). */
export const PLAYER_HALF_LAT = 0.14;

export interface SteeringParams {
  /** Base lateral acceleration (lane units / s^2) at 1.0x sensitivity. */
  accel: number;
  /** Lateral deceleration/damping rate (1/s) when steering input is released. */
  releaseDamping: number;
  /** Maximum lateral speed (lane units / s) at 1.0x sensitivity. */
  maxSpeed: number;
  /** Maximum visual/steering yaw angle in radians. */
  maxYawRad: number;
  /** Smoothing rate (1/s) for steer angle stabilization toward upright road heading. */
  yawResponseRate: number;
}

export const DEFAULT_STEERING_PARAMS: SteeringParams = {
  accel: 15.5,
  releaseDamping: 12.5,
  maxSpeed: 3.15,
  maxYawRad: 0.34,
  yawResponseRate: 13.5,
};

export interface SteeringStepInput {
  lateralPos: number;
  lateralVel: number;
  steerAngleRad: number;
  /** Desired steering direction in [-1, 1] (-1 = left, +1 = right, 0 = neutral). */
  inputDir: number;
  dt: number;
  sensitivity?: number;
  roadWidthScale?: number;
  params?: SteeringParams;
}

export interface SteeringStepResult {
  lateralPos: number;
  lateralVel: number;
  steerAngleRad: number;
  maxLateral: number;
  hitBoundary: boolean;
}

export function clampSteeringSensitivity(value: number): number {
  if (!Number.isFinite(value)) return STEERING_SENSITIVITY_DEFAULT;
  return Math.max(STEERING_SENSITIVITY_MIN, Math.min(STEERING_SENSITIVITY_MAX, value));
}

/**
 * Computes playable road half-width in normalized lane units.
 * Automatically tightens slightly on narrow Old Dhaka alleys & branch lanes (widthMult < 1).
 */
export function computePlayableLateralBound(roadWidthScale = 1): number {
  const safeScale = Number.isFinite(roadWidthScale) ? Math.max(0.75, Math.min(1.25, roadWidthScale)) : 1;
  if (safeScale < 1) {
    return Math.max(1.08, BASE_PLAYABLE_MAX_LATERAL * (0.94 * safeScale + 0.06));
  }
  return BASE_PLAYABLE_MAX_LATERAL;
}

export function clampPlayableLateral(lateralPos: number, roadWidthScale = 1): number {
  const maxLat = computePlayableLateralBound(roadWidthScale);
  return Math.max(-maxLat, Math.min(maxLat, lateralPos));
}

/**
 * Pure, deterministic continuous Baper Rasta-style lateral steering integrator:
 * - Smooth acceleration while A/Left or D/Right (or touch drag) is held
 * - Snappy counter-steering when reversing direction
 * - Gradual exponential damping & upright yaw stabilization when input is released
 * - Road boundary clamping preventing exit onto curbs/footpaths
 */
export function stepContinuousSteering(input: SteeringStepInput): SteeringStepResult {
  const {
    dt: rawDt,
    sensitivity: rawSens = STEERING_SENSITIVITY_DEFAULT,
    roadWidthScale = 1,
    params = DEFAULT_STEERING_PARAMS,
  } = input;
  const dt = Math.max(0, Math.min(rawDt, 0.05));
  const sens = clampSteeringSensitivity(rawSens);
  const maxLat = computePlayableLateralBound(roadWidthScale);
  const clampedInput = Math.max(-1, Math.min(1, Number.isFinite(input.inputDir) ? input.inputDir : 0));

  let latPos = Number.isFinite(input.lateralPos) ? input.lateralPos : 0;
  let latVel = Number.isFinite(input.lateralVel) ? input.lateralVel : 0;
  let angle = Number.isFinite(input.steerAngleRad) ? input.steerAngleRad : 0;

  const maxSpeed = params.maxSpeed * sens;
  const accel = params.accel * sens;

  if (dt > 0) {
    if (Math.abs(clampedInput) > 0.02) {
      // Counter-steering boost makes reversing weave direction crisp and responsive
      const isReversing = clampedInput * latVel < -0.05;
      const effectiveAccel = isReversing ? accel * 1.7 : accel;
      latVel += clampedInput * effectiveAccel * dt;

      const targetCap = Math.abs(clampedInput) * maxSpeed;
      if (Math.abs(latVel) > targetCap) {
        latVel = Math.sign(latVel) * targetCap;
      }
    } else {
      // Smooth exponential release damping toward 0 without abrupt snaps
      latVel *= Math.exp(-params.releaseDamping * dt);
      if (Math.abs(latVel) < 0.004) {
        latVel = 0;
      }
    }

    latPos += latVel * dt;
  }

  let hitBoundary = false;
  if (latPos < -maxLat) {
    latPos = -maxLat;
    if (latVel < 0) latVel = 0;
    hitBoundary = true;
  } else if (latPos > maxLat) {
    latPos = maxLat;
    if (latVel > 0) latVel = 0;
    hitBoundary = true;
  }

  // Compute target turn yaw/lean angle proportional to lateral velocity & input intent
  const velRatio = maxSpeed > 0 ? Math.max(-1, Math.min(1, latVel / maxSpeed)) : 0;
  const targetAngle = hitBoundary ? 0 : velRatio * params.maxYawRad;
  if (dt > 0) {
    const blend = 1 - Math.exp(-params.yawResponseRate * dt);
    angle += (targetAngle - angle) * blend;
    if (Math.abs(clampedInput) <= 0.02 && Math.abs(latVel) < 0.02 && Math.abs(angle) < 0.008) {
      angle = 0;
    }
  }

  return {
    lateralPos: latPos,
    lateralVel: latVel,
    steerAngleRad: angle,
    maxLateral: maxLat,
    hitBoundary,
  };
}

/**
 * Physical lateral half-width in lane units (1 lane = 2.6m) matching vehicleBuilder.ts 3D geometry
 * so continuous dodging between vehicles, potholes, and narrow two-wheelers is geometrically faithful.
 */
export function getObstacleHalfLat(kind: ObstacleKind): number {
  switch (kind) {
    case 'MOTORCYCLE':
    case 'BICYCLE':
      return 0.13;
    case 'RICKSHAW_TRAFFIC':
      return 0.21;
    case 'POTHOLE':
      return 0.21;
    case 'MANHOLE':
      return 0.22;
    case 'CNG_TRAFFIC':
    case 'VAN_CART':
      return 0.23;
    case 'RAIN_PUDDLE':
    case 'VENDING_CART':
      return 0.24;
    case 'EASY_BIKE':
      return 0.25;
    case 'WOOD_LOG':
      return 0.29;
    case 'LEGUNA':
      return 0.31;
    case 'CAR':
      return 0.32;
    case 'ROADWORK_BARRICADE':
    case 'FALLEN_BRANCH':
      return 0.34;
    case 'SPEED_BREAKER':
      return 0.38;
    case 'OVERHEAD_BARRIER':
    case 'CONSTRUCTION_GANTRY':
      return 0.42;
    case 'TRUCK':
      return 0.4;
    case 'BUS':
      return 0.41;
  }
}
