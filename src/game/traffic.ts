import { getRoadZoneLayoutAt } from './placement';
import {
  getCongestionWaveAt,
  getCycleLengthForMap,
  getIntersectionAt,
  getNearestBusStopAhead,
  getNearestIntersectionAhead,
  getSignalStateAt,
  ROAD_TYPOLOGIES,
} from './roadNetwork';
import { sampleRoadCurvatureAt } from './roadSpline';
import type {
  ActiveBranchState,
  CngTeslaProfile,
  LaneIndex,
  MapId,
  ObstacleEntity,
  ObstacleKind,
  PropEntity,
} from './types';
import { sampleEnvironmentAt } from './worldSegments';

export interface VehiclePhysicsProfile {
  desiredSpeed: number; // tiles/sec (magnitude along -groundX)
  maxAccel: number;
  comfortableDecel: number;
  minGap: number; // minimum bumper-to-bumper tiles
  timeHeadway: number; // IDM T (seconds)
  wheelRadius: number;
  canWeave: boolean;
  stopsAtBusStops: boolean;
}

export const VEHICLE_CLASS_PHYSICS: Partial<Record<ObstacleKind, VehiclePhysicsProfile>> = {
  BUS: {
    desiredSpeed: 2.35,
    maxAccel: 1.1,
    comfortableDecel: 1.9,
    minGap: 1.15,
    timeHeadway: 1.05,
    wheelRadius: 0.44,
    canWeave: false,
    stopsAtBusStops: true,
  },
  TRUCK: {
    desiredSpeed: 2.05,
    maxAccel: 0.9,
    comfortableDecel: 1.7,
    minGap: 1.2,
    timeHeadway: 1.15,
    wheelRadius: 0.46,
    canWeave: false,
    stopsAtBusStops: false,
  },
  CAR: {
    desiredSpeed: 2.95,
    maxAccel: 2.2,
    comfortableDecel: 2.6,
    minGap: 0.75,
    timeHeadway: 0.72,
    wheelRadius: 0.3,
    canWeave: true,
    stopsAtBusStops: false,
  },
  CNG_TRAFFIC: {
    desiredSpeed: 2.75,
    maxAccel: 2.8,
    comfortableDecel: 3.1,
    minGap: 0.6,
    timeHeadway: 0.62,
    wheelRadius: 0.22,
    canWeave: true,
    stopsAtBusStops: false,
  },
  EASY_BIKE: {
    desiredSpeed: 1.75,
    maxAccel: 1.7,
    comfortableDecel: 2.2,
    minGap: 0.62,
    timeHeadway: 0.75,
    wheelRadius: 0.22,
    canWeave: true,
    stopsAtBusStops: false,
  },
  LEGUNA: {
    desiredSpeed: 2.55,
    maxAccel: 1.8,
    comfortableDecel: 2.3,
    minGap: 0.85,
    timeHeadway: 0.8,
    wheelRadius: 0.28,
    canWeave: true,
    stopsAtBusStops: true,
  },
  MOTORCYCLE: {
    desiredSpeed: 3.35,
    maxAccel: 3.0,
    comfortableDecel: 3.2,
    minGap: 0.52,
    timeHeadway: 0.55,
    wheelRadius: 0.26,
    canWeave: true,
    stopsAtBusStops: false,
  },
  RICKSHAW_TRAFFIC: {
    desiredSpeed: 1.25,
    maxAccel: 1.25,
    comfortableDecel: 2.1,
    minGap: 0.55,
    timeHeadway: 0.85,
    wheelRadius: 0.34,
    canWeave: true,
    stopsAtBusStops: false,
  },
  BICYCLE: {
    desiredSpeed: 1.38,
    maxAccel: 1.4,
    comfortableDecel: 2.2,
    minGap: 0.5,
    timeHeadway: 0.78,
    wheelRadius: 0.32,
    canWeave: true,
    stopsAtBusStops: false,
  },
  VAN_CART: {
    desiredSpeed: 1.05,
    maxAccel: 1.0,
    comfortableDecel: 1.9,
    minGap: 0.58,
    timeHeadway: 0.9,
    wheelRadius: 0.3,
    canWeave: false,
    stopsAtBusStops: false,
  },
};

export function isDynamicVehicleKind(kind: ObstacleKind): boolean {
  return Boolean(VEHICLE_CLASS_PHYSICS[kind]);
}

const CNG_TESLA_PROFILES: CngTeslaProfile[] = [
  'gap_sprinter',
  'zig_zag',
  'brake_checker',
  'stop_and_go',
];

export function createDefaultTrafficAgent(
  kind: ObstacleKind,
  lane: LaneIndex,
  desiredSpeedOverride?: number,
  emergingArm?: -1 | 1,
  variantHint = 0,
  footpathRider = false
): ObstacleEntity['traffic'] | undefined {
  const profile = VEHICLE_CLASS_PHYSICS[kind];
  if (!profile) return undefined;
  const teslaProfile =
    kind === 'CNG_TRAFFIC'
      ? CNG_TESLA_PROFILES[Math.abs(variantHint + lane + 3) % CNG_TESLA_PROFILES.length]
      : undefined;
  const footpathSide: -1 | 1 | undefined =
    kind === 'MOTORCYCLE' && footpathRider ? (lane <= 0 ? -1 : 1) : undefined;
  return {
    desiredSpeed: desiredSpeedOverride ?? profile.desiredSpeed,
    maxAccel: profile.maxAccel,
    comfortableDecel: profile.comfortableDecel,
    minGap: profile.minGap,
    timeHeadway: profile.timeHeadway,
    canWeave: profile.canWeave,
    targetLane: lane,
    busDwellRemaining: 0,
    busPulledOut: false,
    emergingArm,
    teslaProfile,
    footpathRider: kind === 'MOTORCYCLE' && footpathRider ? true : false,
    footpathSide,
  };
}

export interface TrafficStepContext {
  mapId: MapId;
  dt: number;
  simTimeSec: number;
  playerX: number;
  /** Optional world speed multiplier; traffic stays independent of sack speed boost */
  trafficScale?: number;
  activeBranch?: ActiveBranchState | null;
}

function getEffectiveLane(obs: ObstacleEntity): number {
  return obs.lanePos ?? obs.lane;
}

function isLaneClearForMerge(
  obs: ObstacleEntity,
  targetLane: LaneIndex,
  obstacles: ObstacleEntity[],
  playerX: number
): boolean {
  // Never weave directly in front of the player at very close range
  if (obs.groundX - playerX < 6.0) return false;

  const minClear = obs.footprintX * 0.65 + 1.65;
  const blockedNearby = new Set<number>();
  for (const other of obstacles) {
    if (other.id === obs.id) continue;
    if (obs.segmentId && other.segmentId && obs.segmentId !== other.segmentId) continue;
    const otherLane = Math.round(getEffectiveLane(other));
    const otherTarget = other.traffic?.targetLane ?? other.lane;
    if (Math.abs(other.groundX - obs.groundX) < 3.0) {
      blockedNearby.add(otherLane);
      blockedNearby.add(otherTarget);
    }
    if (otherLane !== targetLane && otherTarget !== targetLane) continue;
    const needed = minClear + other.footprintX * 0.5;
    if (Math.abs(other.groundX - obs.groundX) < needed) {
      return false;
    }
  }
  // Ensure merging into targetLane never traps all 3 lanes around this X slice
  blockedNearby.add(targetLane);
  if (blockedNearby.size >= 3) return false;
  return true;
}

function computeIdmAcceleration(
  v: number,
  v0: number,
  maxAccel: number,
  comfortableDecel: number,
  minGap: number,
  timeHeadway: number,
  gap: number | null,
  deltaV: number // v - vLeader (positive when approaching slower/stopped leader)
): number {
  const safeV0 = Math.max(0.15, v0);
  const freeTerm = 1 - Math.pow(Math.max(0, v) / safeV0, 4);
  if (gap === null) {
    return maxAccel * freeTerm;
  }
  const safeGap = Math.max(0.08, gap);
  const sStar =
    minGap +
    Math.max(0, v * timeHeadway + (v * deltaV) / (2 * Math.sqrt(maxAccel * comfortableDecel)));
  const interactTerm = Math.pow(sStar / safeGap, 2);
  return maxAccel * (freeTerm - interactTerm);
}

/**
 * Advances all dynamic vehicles using IDM car-following, traffic signal compliance,
 * bus-stop dwelling (which queues trailing traffic), safe roadwork lane-merging,
 * emerging intersection turns, wheel spinning, and braking taillights.
 */
export function stepTrafficSimulation(
  obstacles: ObstacleEntity[],
  ctx: TrafficStepContext
): void {
  const { mapId, dt, simTimeSec, playerX } = ctx;
  if (dt <= 0 || obstacles.length === 0) return;

  const cycleLen = getCycleLengthForMap(mapId);

  // 1. Update IDM longitudinal accelerations & lane changes
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const profile = VEHICLE_CLASS_PHYSICS[obs.kind];
    if (!profile) {
      obs.vx = 0;
      obs.braking = false;
      continue;
    }

    if (!obs.traffic) {
      obs.traffic = createDefaultTrafficAgent(
        obs.kind,
        obs.lane,
        obs.vx !== 0 ? Math.abs(obs.vx) : profile.desiredSpeed
      );
    }
    const agent = obs.traffic!;
    if (obs.lanePos === undefined) {
      obs.lanePos = obs.lane;
    }

    // Handle emerging cross-street turning vehicles entering the main carriageway
    if (agent.emergingArm !== undefined) {
      // Hold off-carriageway briefly until within clean visual sightline ahead of player
      const distAhead = obs.groundX - playerX;
      if (distAhead > 18) {
        obs.vx = -0.35;
        obs.lanePos = agent.emergingArm * 2.35;
        obs.headingRad = agent.emergingArm === -1 ? Math.PI * 0.42 : -Math.PI * 0.42;
      } else {
        const targetPos = agent.targetLane;
        const deltaLat = targetPos - obs.lanePos;
        const mergeRate = 1.8 * dt;
        if (Math.abs(deltaLat) <= mergeRate) {
          obs.lanePos = targetPos;
          obs.lane = agent.targetLane;
          obs.headingRad = 0;
          agent.emergingArm = undefined;
        } else {
          obs.lanePos += Math.sign(deltaLat) * mergeRate;
          obs.headingRad = Math.sign(deltaLat) * -0.45;
          obs.lane = (Math.max(-1, Math.min(1, Math.round(obs.lanePos))) as LaneIndex);
        }
      }
    }

    const env = sampleEnvironmentAt(mapId, Math.max(0, obs.groundX));

    // Footpath motorcycle infiltration along urban curb/shoulder before cutting back onto carriageway
    if (
      agent.emergingArm === undefined &&
      obs.kind === 'MOTORCYCLE' &&
      agent.footpathRider &&
      agent.footpathSide
    ) {
      const distAhead = obs.groundX - playerX;
      const canDropIn =
        !env.isRural &&
        env.roadSurface !== 'bamboo_bridge' &&
        distAhead <= 11.5 &&
        distAhead >= 6.4 &&
        isLaneClearForMerge(obs, agent.footpathSide, obstacles, playerX);
      if (canDropIn) {
        agent.footpathRider = false;
        agent.targetLane = agent.footpathSide;
        obs.telegraphTimer = 0.34;
        obs.laneCueDir = agent.footpathSide === -1 ? 1 : -1;
      } else if (distAhead > 6.4) {
        obs.lanePos = agent.footpathSide * 1.62;
        obs.lane = agent.footpathSide;
        obs.headingRad = 0;
      }
    }
    const typologySpec = ROAD_TYPOLOGIES[env.typology];
    const congestionMult = getCongestionWaveAt(env.typology, simTimeSec, obs.groundX);

    const absKappa = Math.abs(sampleRoadCurvatureAt(mapId, obs.groundX, ctx.activeBranch));
    const curveSensitivity =
      obs.kind === 'BUS' || obs.kind === 'TRUCK' || obs.kind === 'VAN_CART'
        ? 9.5
        : obs.kind === 'MOTORCYCLE' || obs.kind === 'BICYCLE'
          ? 4.5
          : 7.2;
    const curveSpeedFactor = Math.max(0.56, 1 - absKappa * curveSensitivity);
    const branchCongestion =
      ctx.activeBranch &&
      obs.groundX >= ctx.activeBranch.startX &&
      obs.groundX <= ctx.activeBranch.endX
        ? Math.max(0.8, ctx.activeBranch.congestionBoost)
        : 1;

    let targetSpeed =
      (agent.desiredSpeed *
        typologySpec.speedLimitScale *
        congestionMult *
        curveSpeedFactor *
        (ctx.trafficScale ?? 1)) /
      branchCongestion;

    // CNG "The Tesla": erratic urban bursts, brake-checks, and stop-and-go surges
    let forceTeslaBrake = false;
    if (obs.kind === 'CNG_TRAFFIC' && agent.teslaProfile) {
      const cyclePhase = (simTimeSec * 0.9 + obs.id * 0.71) % 4.0;
      if (agent.teslaProfile === 'gap_sprinter' && cyclePhase < 1.35) {
        targetSpeed *= 1.36;
      } else if (agent.teslaProfile === 'brake_checker' && cyclePhase > 1.8 && cyclePhase < 2.55) {
        targetSpeed *= 0.25;
        forceTeslaBrake = true;
      } else if (agent.teslaProfile === 'stop_and_go') {
        if (cyclePhase < 0.7) {
          targetSpeed *= 0.22;
          forceTeslaBrake = true;
        } else if (cyclePhase < 2.1) {
          targetSpeed *= 1.28;
        }
      }
    }

    // Slow down gently over speed breakers & active markets
    const nearbyBreaker = obstacles.some(
      (o) =>
        o.id !== obs.id &&
        (o.kind === 'SPEED_BREAKER' || o.kind === 'MARKET_STALL' as never) &&
        Math.abs(o.groundX - obs.groundX) < 2.2
    );
    if (nearbyBreaker || env.typology === 'market_road') {
      targetSpeed *= 0.72;
    }

    // Bus stop dwelling (creates behind-bus queues and blind-spot weaving!)
    if (profile.stopsAtBusStops && agent.emergingArm === undefined) {
      if ((agent.busDwellRemaining ?? 0) > 0) {
        agent.busDwellRemaining = Math.max(0, (agent.busDwellRemaining ?? 0) - dt);
        if (agent.busDwellRemaining === 0) {
          agent.busPulledOut = true;
        }
        obs.vx = 0;
        obs.braking = true;
        continue;
      }

      const nearestStop = getNearestBusStopAhead(mapId, obs.groundX, 1.5);
      if (
        nearestStop &&
        nearestStop.busStop.id !== agent.dwelledStopId &&
        Math.abs(nearestStop.busStop.dwellLane - obs.lane) <= 1 &&
        nearestStop.distance <= 1.25
      ) {
        agent.dwelledStopId = nearestStop.busStop.id;
        agent.busDwellRemaining = 2.0;
        obs.vx = 0;
        obs.braking = true;
        continue;
      }
    }

    if (agent.busPulledOut) {
      targetSpeed *= 1.22;
    }

    // Current forward speed (vehicles move toward smaller groundX)
    const speed = Math.max(0, -obs.vx);

    // Find nearest leader in same effective lane (at smaller groundX)
    let leaderGap: number | null = null;
    let leaderDeltaV = 0;
    let leaderObj: ObstacleEntity | null = null;
    const isFootpathBike = Boolean(agent.footpathRider && Math.abs(obs.lanePos) > 1.38);
    const myLane = Math.round(obs.lanePos);

    for (let j = 0; j < obstacles.length; j++) {
      if (i === j) continue;
      const other = obstacles[j];
      if (obs.segmentId && other.segmentId && obs.segmentId !== other.segmentId) continue;
      const otherLat = getEffectiveLane(other);
      if (isFootpathBike) {
        if (Math.abs(otherLat - obs.lanePos) >= 0.4) continue;
      } else {
        if (Math.abs(otherLat) > 1.38) continue;
        const otherLane = Math.round(otherLat);
        if (otherLane !== myLane) continue;
      }
      const dx = obs.groundX - other.groundX; // positive when other is ahead (-groundX direction)
      if (dx <= 0 || dx > 18) continue;
      const netGap = dx - (obs.footprintX + other.footprintX) * 0.5;
      if (leaderGap === null || netGap < leaderGap) {
        leaderGap = netGap;
        const otherSpeed = VEHICLE_CLASS_PHYSICS[other.kind] ? Math.max(0, -other.vx) : 0;
        leaderDeltaV = speed - otherSpeed;
        leaderObj = other;
      }
    }

    // Consider red/amber signal stop line ahead as a virtual stopped leader
    const nextInter = getNearestIntersectionAhead(mapId, obs.groundX, 11);
    if (nextInter && nextInter.intersection.signalized && !isFootpathBike) {
      const color = getSignalStateAt(nextInter.intersection, simTimeSec);
      const stopLineX =
        Math.floor(obs.groundX / cycleLen) * cycleLen +
        nextInter.intersection.groundX +
        nextInter.intersection.halfSpanX +
        0.55;
      const distToStop = obs.groundX - stopLineX - obs.footprintX * 0.5;
      if ((color === 'red' || color === 'amber') && distToStop > -0.1 && distToStop < 9.5) {
        if (leaderGap === null || distToStop < leaderGap) {
          leaderGap = Math.max(0.08, distToStop);
          leaderDeltaV = speed;
        }
      }
    }

    // Safe lane merge around stopped/slow leaders, barricades, OR CNG Tesla zig-zag gap squeezing
    const cngZigZagReady =
      obs.kind === 'CNG_TRAFFIC' &&
      agent.teslaProfile === 'zig_zag' &&
      Math.sin(simTimeSec * 1.85 + obs.id * 1.27) > 0.62;
    const leaderBlocksLane =
      leaderObj &&
      (leaderObj.kind === 'ROADWORK_BARRICADE' ||
        leaderObj.kind === 'VENDING_CART' ||
        leaderObj.kind === 'MANHOLE' ||
        (leaderObj.braking && (leaderObj.kind === 'BUS' || leaderObj.kind === 'TRUCK')) ||
        (leaderObj.kind === 'RICKSHAW_TRAFFIC' &&
          (obs.kind === 'CNG_TRAFFIC' || obs.kind === 'MOTORCYCLE'))) &&
      leaderGap !== null &&
      leaderGap < 6.0;

    if (
      agent.canWeave &&
      !agent.footpathRider &&
      agent.emergingArm === undefined &&
      agent.targetLane === myLane &&
      (leaderBlocksLane || cngZigZagReady)
    ) {
      const candidateLanes: LaneIndex[] =
        myLane === 0 ? (obs.id % 2 === 0 ? [-1, 1] : [1, -1]) : [0];
      for (const cand of candidateLanes) {
        if (isLaneClearForMerge(obs, cand, obstacles, playerX)) {
          agent.targetLane = cand;
          obs.laneCueDir = cand > myLane ? 1 : -1;
          obs.telegraphTimer = obs.kind === 'CNG_TRAFFIC' ? 0.34 : 0.4;
          break;
        }
      }
    }

    // Handle telegraphed lane merge cue before steering laterally
    if (agent.emergingArm === undefined && !agent.footpathRider) {
      const diff = agent.targetLane - obs.lanePos;
      if (Math.abs(diff) > 0.01) {
        obs.laneCueDir = diff > 0 ? 1 : -1;
        if ((obs.telegraphTimer ?? 0) > 0) {
          obs.telegraphTimer = Math.max(0, (obs.telegraphTimer ?? 0) - dt);
          obs.headingRad = 0;
        } else {
          const mergeLateralSpeed = obs.kind === 'CNG_TRAFFIC' ? 2.15 : 1.7;
          const stepLat = Math.sign(diff) * Math.min(Math.abs(diff), mergeLateralSpeed * dt);
          obs.lanePos += stepLat;
          obs.headingRad = Math.sign(diff) * -0.24;
          obs.lane = Math.max(-1, Math.min(1, Math.round(obs.lanePos))) as LaneIndex;
        }
      } else {
        obs.lanePos = agent.targetLane;
        obs.lane = agent.targetLane;
        obs.headingRad = 0;
        obs.laneCueDir = undefined;
        obs.telegraphTimer = 0;
      }
    }

    const accel = computeIdmAcceleration(
      speed,
      targetSpeed,
      agent.maxAccel,
      agent.comfortableDecel,
      agent.minGap,
      agent.timeHeadway,
      leaderGap,
      leaderDeltaV
    );

    const nextSpeed = Math.max(0, Math.min(targetSpeed * 1.15, speed + accel * dt));
    obs.vx = -nextSpeed;
    const stepDx = obs.vx * dt;
    obs.groundX += stepDx;
    if (obs.segmentS !== undefined) {
      obs.segmentS += stepDx;
    }
    obs.wheelSpin = (obs.wheelSpin ?? 0) + (nextSpeed * dt) / profile.wheelRadius;
    obs.braking = forceTeslaBrake || accel < -0.35 || nextSpeed < agent.desiredSpeed * 0.35;
  }

  // 2. Enforce strict non-overlap invariant per lane (front-to-back order along -groundX, scoped by segment)
  for (const lane of [-1, 0, 1] as const) {
    const laneObjs = obstacles
      .filter((o) => Math.abs(getEffectiveLane(o)) <= 1.38 && Math.round(getEffectiveLane(o)) === lane)
      .sort((a, b) => a.groundX - b.groundX); // ascending: smaller groundX is ahead

    for (let i = 1; i < laneObjs.length; i++) {
      const ahead = laneObjs[i - 1];
      const behind = laneObjs[i];
      if (ahead.segmentId && behind.segmentId && ahead.segmentId !== behind.segmentId) continue;
      if (!VEHICLE_CLASS_PHYSICS[behind.kind]) continue;
      const minSpacing = (ahead.footprintX + behind.footprintX) * 0.5 + 0.3;
      const overlapShift = minSpacing - (behind.groundX - ahead.groundX);
      if (overlapShift > 0) {
        behind.groundX += overlapShift;
        if (behind.segmentS !== undefined) {
          behind.segmentS += overlapShift;
        }
        if (Math.abs(behind.vx) > Math.abs(ahead.vx)) {
          behind.vx = ahead.vx;
          behind.braking = true;
        }
      }
    }
  }
}

export interface PedestrianStepContext {
  mapId: MapId;
  dt: number;
  simTimeSec: number;
}

/**
 * Animates sidewalk pedestrians walking along footpath bands, vendors tending stalls,
 * and crosswalk pedestrians stepping across zebra stripes when carriageway lights are red.
 */
export function stepPedestrianAnimations(
  props: PropEntity[],
  ctx: PedestrianStepContext
): void {
  const { mapId, dt, simTimeSec } = ctx;
  if (dt <= 0 || props.length === 0) return;

  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (
      p.kind !== 'PEDESTRIAN' &&
      p.kind !== 'FRIENDS_GROUP' &&
      p.kind !== 'TEA_VENDOR' &&
      p.kind !== 'STREET_VENDOR'
    ) {
      continue;
    }

    if (!p.pedAnim) {
      p.pedAnim = {
        walkSpeed: p.kind === 'PEDESTRIAN' ? 0.42 + (p.variant % 3) * 0.1 : 0,
        walkDir: p.variant % 2 === 0 ? 1 : -1,
        walkPhase: (p.id * 0.73) % (Math.PI * 2),
        baseGroundX: p.groundX,
        baseLateral: p.lateralOffset ?? 2.7,
        heightScale: 0.92 + (p.variant % 5) * 0.04,
      };
    }

    const anim = p.pedAnim;
    if (p.kind === 'TEA_VENDOR' || p.kind === 'STREET_VENDOR' || p.kind === 'FRIENDS_GROUP') {
      // Gentle idle sway / conversation gesture
      anim.walkPhase = (anim.walkPhase + dt * 2.1) % (Math.PI * 2);
      continue;
    }

    // Check if pedestrian is near a signalized crosswalk corner and can cross
    const inter = getIntersectionAt(mapId, anim.baseGroundX, 0.9);
    if (inter && inter.hasCrosswalk && anim.crosswalkInterId) {
      const signal = inter.signalized ? getSignalStateAt(inter, simTimeSec) : 'red';
      const canCross = signal === 'red';
      const prevProg = anim.crossingProgress ?? 0;
      if (canCross) {
        anim.isCrossing = true;
        anim.crossingProgress = Math.min(1, prevProg + dt * 0.38);
        if (anim.crossingProgress >= 1) {
          // Wait briefly on opposite footpath then return on next cycle
          anim.walkPhase += dt * 1.2;
        } else {
          anim.walkPhase = (anim.walkPhase + dt * 6.2) % (Math.PI * 2);
        }
      } else {
        // Walk back / wait safely on the footpath when carriageway light turns green
        anim.crossingProgress = Math.max(0, prevProg - dt * 0.65);
        anim.isCrossing = anim.crossingProgress > 0.02;
        if (anim.isCrossing) {
          anim.walkPhase = (anim.walkPhase + dt * 6.2) % (Math.PI * 2);
        }
      }
      const layout = getRoadZoneLayoutAt(mapId, anim.baseGroundX);
      const curbEdge = layout.pedestrianLateralFactor;
      const t = anim.crossingProgress ?? 0;
      p.lateralOffset = curbEdge * (1 - 2 * t);
      continue;
    }

    // Standard footpath pacing within +-0.28 tiles of baseGroundX with neighbor avoidance
    const env = sampleEnvironmentAt(mapId, Math.max(0, anim.baseGroundX));
    if (env.intersection) {
      // Stand safely outside junction apron
      continue;
    }
    const nextX = p.groundX + anim.walkDir * anim.walkSpeed * dt;
    let blockedByNeighbor = false;
    for (let j = 0; j < props.length; j++) {
      if (i === j) continue;
      const other = props[j];
      if (other.side !== p.side) continue;
      if (p.segmentId && other.segmentId && p.segmentId !== other.segmentId) continue;
      if (
        other.kind !== 'PEDESTRIAN' &&
        other.kind !== 'FRIENDS_GROUP' &&
        other.kind !== 'TEA_VENDOR' &&
        other.kind !== 'STREET_VENDOR' &&
        other.kind !== 'SCHOOL_BAGS' &&
        other.kind !== 'TRAFFIC_SIGNAL' &&
        other.kind !== 'DIRECTION_BOARD'
      ) {
        continue;
      }
      const minSep = other.kind === 'FRIENDS_GROUP' ? 0.85 : 0.72;
      if (
        Math.abs(nextX - other.groundX) < minSep &&
        Math.abs(nextX - other.groundX) < Math.abs(p.groundX - other.groundX)
      ) {
        blockedByNeighbor = true;
        break;
      }
    }
    if (blockedByNeighbor) {
      anim.walkDir = anim.walkDir === 1 ? -1 : 1;
    } else {
      const stepPed = nextX - p.groundX;
      p.groundX = nextX;
      if (p.segmentS !== undefined) {
        p.segmentS += stepPed;
      }
      if (p.groundX > anim.baseGroundX + 0.28) {
        const clampDelta = anim.baseGroundX + 0.28 - p.groundX;
        p.groundX = anim.baseGroundX + 0.28;
        if (p.segmentS !== undefined) p.segmentS += clampDelta;
        anim.walkDir = -1;
      } else if (p.groundX < anim.baseGroundX - 0.28) {
        const clampDelta = anim.baseGroundX - 0.28 - p.groundX;
        p.groundX = anim.baseGroundX - 0.28;
        if (p.segmentS !== undefined) p.segmentS += clampDelta;
        anim.walkDir = 1;
      }
    }
    // Informal sidewalk spillover adjustment: in busy bazaars/old town, pedestrians step slightly toward curb edge
    if (
      env.typology === 'market_road' ||
      env.typology === 'old_dhaka_lane' ||
      env.typology === 'commercial_city'
    ) {
      const stepOsc = Math.max(0, Math.sin(simTimeSec * 0.85 + p.id * 0.91));
      const roadEdgeShift = -0.36 * stepOsc;
      anim.footpathStepOffset = roadEdgeShift;
      p.lateralOffset = anim.baseLateral + roadEdgeShift;
    } else if (anim.footpathStepOffset) {
      anim.footpathStepOffset = 0;
      p.lateralOffset = anim.baseLateral;
    }

    anim.walkPhase = (anim.walkPhase + dt * (anim.walkSpeed * 11.5)) % (Math.PI * 2);
  }
}
