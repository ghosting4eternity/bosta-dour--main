import type { Language } from './i18n';
import type { BusStopDef, IntersectionDef } from './roadNetwork';
import { createDefaultTrafficAgent } from './traffic';
import type {
  ActiveBranchState,
  ActiveSpecialMoment,
  CoinEntity,
  DifficultyPhase,
  LaneIndex,
  MapId,
  ObstacleEntity,
  ObstacleKind,
  RandomEventType,
  SpecialMomentType,
} from './types';
import type { SampledEnvironment } from './worldSegments';

export const ALL_RANDOM_EVENT_TYPES: readonly RandomEventType[] = [
  'merging_rickshaw',
  'cng_junction_slowdown',
  'moto_gap_filter',
  'bus_pullout',
  'pedestrian_cross_alert',
  'bicycle_side_entry',
  'cart_bottleneck',
  'post_bend_pothole',
  'construction_narrowing',
  'traffic_squeeze',
  'sudden_merge',
  'bus_stop_rush',
  'market_rush',
  'road_repair',
  'moving_gap',
  'rapid_sequence',
  'coin_temptation',
  'tesla_moment',
  'footpath_invasion',
  'bus_departure',
  'pedestrian_dart',
] as const;

export const DIFFICULTY_PHASE_LABELS: Record<DifficultyPhase, { en: string; bn: string }> = {
  beginner: { en: 'Beginner', bn: 'শুরুর ধাপ' },
  intermediate: { en: 'Intermediate', bn: 'মধ্যম ধাপ' },
  advanced: { en: 'Advanced', bn: 'উন্নত ধাপ' },
  expert: { en: 'Expert', bn: 'দক্ষ ধাপ' },
};

export const SPECIAL_MOMENT_META: Record<
  SpecialMomentType,
  { label: string; labelBn: string; durationSec: number }
> = {
  reflex_rush: {
    label: 'REFLEX RUSH!',
    labelBn: 'রিফ্লেক্স রাশ!',
    durationSec: 8.5,
  },
  coin_storm: {
    label: 'COIN STORM!',
    labelBn: 'কয়েন ঝড়!',
    durationSec: 8.0,
  },
  traffic_wave: {
    label: 'TRAFFIC WAVE!',
    labelBn: 'ট্রাফিক ঢেউ!',
    durationSec: 9.0,
  },
  focus_burst: {
    label: 'FOCUS BURST!',
    labelBn: 'ফোকাস বার্স্ট!',
    durationSec: 7.5,
  },
};

export function computeDifficultyPhase(
  distanceTiles: number,
  performanceEma: number
): DifficultyPhase {
  // performanceEma in [0..1], neutral = 0.55. Smoothly advances or eases without abrupt jumps.
  const effectiveDist = distanceTiles + (performanceEma - 0.5) * 160;
  if (effectiveDist >= 560 && performanceEma >= 0.5) return 'expert';
  if (effectiveDist >= 300 && performanceEma >= 0.38) return 'advanced';
  if (effectiveDist >= 110) return 'intermediate';
  return 'beginner';
}

export interface EventDirectorContext {
  mapId: MapId;
  playerX: number;
  playerLane?: LaneIndex;
  simTimeSec: number;
  env: SampledEnvironment;
  curvatureKappa: number;
  nearIntersection: IntersectionDef | null;
  nearBusStop: BusStopDef | null;
  activeBranch: ActiveBranchState | null;
  obstacles: ObstacleEntity[];
  nextRandom: () => number;
  allocId: () => number;
  language: Language;
  isNearLandmark: (groundX: number) => boolean;
  difficultyPhase?: DifficultyPhase;
  performanceEma?: number;
  activeMoment?: ActiveSpecialMoment | null;
}

export interface EventOutcome {
  type: RandomEventType;
  spawnedObstacle: ObstacleEntity;
  spawnedObstacles: ObstacleEntity[];
  spawnedCoins: CoinEntity[];
  captionText: string;
  specialMomentStarted?: ActiveSpecialMoment;
  playHorn?: boolean;
  playHeavyHorn?: boolean;
  playWarning?: boolean;
}

const OBSTACLE_SPECS: Partial<
  Record<
    ObstacleKind,
    {
      footprintX: number;
      height: number;
      minHeight?: number;
      counterAction: 'dodge' | 'jump' | 'fast_fall';
    }
  >
> = {
  RICKSHAW_TRAFFIC: { footprintX: 0.92, height: 88, counterAction: 'dodge' },
  CNG_TRAFFIC: { footprintX: 0.95, height: 92, counterAction: 'dodge' },
  MOTORCYCLE: { footprintX: 0.72, height: 86, counterAction: 'dodge' },
  BUS: { footprintX: 1.5, height: 145, counterAction: 'dodge' },
  TRUCK: { footprintX: 1.55, height: 145, counterAction: 'dodge' },
  CAR: { footprintX: 1.15, height: 82, counterAction: 'dodge' },
  EASY_BIKE: { footprintX: 1.0, height: 86, counterAction: 'dodge' },
  LEGUNA: { footprintX: 1.25, height: 108, counterAction: 'dodge' },
  BICYCLE: { footprintX: 0.78, height: 78, counterAction: 'dodge' },
  VAN_CART: { footprintX: 1.12, height: 70, counterAction: 'dodge' },
  VENDING_CART: { footprintX: 1.15, height: 76, counterAction: 'dodge' },
  POTHOLE: { footprintX: 0.56, height: 18, counterAction: 'jump' },
  RAIN_PUDDLE: { footprintX: 0.65, height: 14, counterAction: 'jump' },
  SPEED_BREAKER: { footprintX: 0.75, height: 22, counterAction: 'jump' },
  MANHOLE: { footprintX: 0.58, height: 24, counterAction: 'jump' },
  FALLEN_BRANCH: { footprintX: 0.85, height: 34, counterAction: 'jump' },
  WOOD_LOG: { footprintX: 0.78, height: 36, counterAction: 'jump' },
  ROADWORK_BARRICADE: { footprintX: 1.05, height: 52, counterAction: 'jump' },
  OVERHEAD_BARRIER: {
    footprintX: 0.95,
    height: 165,
    minHeight: 62,
    counterAction: 'fast_fall',
  },
  CONSTRUCTION_GANTRY: {
    footprintX: 1.05,
    height: 168,
    minHeight: 62,
    counterAction: 'fast_fall',
  },
};

/**
 * Guarantees at least 1 of the 3 lanes [-1, 0, +1] remains cleanly passable around probeX
 * (checking both lateral lane occupancy AND preventing ground+overhead traps on the same tile).
 */
export function hasPassableEscapeRoute(
  obstacles: readonly ObstacleEntity[],
  probeX: number,
  candidate?: {
    lane: LaneIndex;
    groundX: number;
    footprintX: number;
    minHeight?: number;
  }
): boolean {
  const blocked = new Set<LaneIndex>();
  const windowHalf = 2.4;

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (Math.abs(obs.groundX - probeX) <= windowHalf + obs.footprintX * 0.5) {
      // Overhead barriers allow grounded runner underneath, so they only fully block if paired with ground obstacle
      if ((obs.minHeight ?? 0) >= 60) {
        if (candidate && Math.abs(candidate.groundX - obs.groundX) < 3.4 && (candidate.minHeight ?? 0) < 60 && candidate.lane === obs.lane) {
          return false;
        }
        continue;
      }
      const effLat = obs.lanePos ?? obs.lane;
      if (Math.abs(effLat) > 1.38) {
        if (obs.traffic?.targetLane !== undefined && Math.abs(obs.groundX - probeX) <= 3.2) {
          blocked.add(obs.traffic.targetLane);
        }
        continue;
      }
      const lane = Math.max(-1, Math.min(1, Math.round(effLat))) as LaneIndex;
      blocked.add(lane);
      if (obs.traffic?.targetLane !== undefined && Math.abs(obs.groundX - probeX) <= 3.2) {
        blocked.add(obs.traffic.targetLane);
      }
    }
  }

  if (
    candidate &&
    (candidate.minHeight ?? 0) < 60 &&
    Math.abs(candidate.groundX - probeX) <= windowHalf + candidate.footprintX * 0.5
  ) {
    blocked.add(candidate.lane);
  }

  return blocked.size < 3;
}

function hasLaneClearance(
  obstacles: readonly ObstacleEntity[],
  groundX: number,
  lane: LaneIndex,
  footprintX: number,
  minHeight = 0
): boolean {
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    const oLane = Math.round(o.lanePos ?? o.lane);
    if (oLane !== lane && o.traffic?.targetLane !== lane) continue;
    const minSep = (o.footprintX + footprintX) * 0.5 + (minHeight >= 60 || (o.minHeight ?? 0) >= 60 ? 2.8 : 1.15);
    if (Math.abs(o.groundX - groundX) < minSep) {
      return false;
    }
  }
  return true;
}

function makeObstacle(
  ctx: EventDirectorContext,
  params: {
    kind: ObstacleKind;
    groundX: number;
    lane: LaneIndex;
    vx?: number;
    emergingArm?: -1 | 1;
    targetLane?: LaneIndex;
    telegraphTimer?: number;
    footpathRider?: boolean;
    captionEn: string;
    captionBn: string;
  }
): ObstacleEntity {
  const spec = OBSTACLE_SPECS[params.kind] ?? {
    footprintX: 0.9,
    height: 80,
    counterAction: 'dodge' as const,
  };
  const vx = params.vx ?? 0;
  const traffic = createDefaultTrafficAgent(
    params.kind,
    params.targetLane ?? params.lane,
    vx !== 0 ? Math.max(0.75, Math.abs(vx) * 1.25) : undefined,
    params.emergingArm,
    Math.floor(ctx.nextRandom() * 8),
    Boolean(params.footpathRider)
  );
  if (traffic && params.targetLane !== undefined) {
    traffic.targetLane = params.targetLane;
  }
  const startLanePos =
    params.emergingArm !== undefined
      ? params.emergingArm * 2.3
      : params.footpathRider && traffic?.footpathSide
        ? traffic.footpathSide * 1.62
        : params.lane;
  const laneCueDir =
    params.targetLane !== undefined && params.targetLane !== params.lane
      ? (params.targetLane > params.lane ? 1 : -1)
      : undefined;

  return {
    id: ctx.allocId(),
    kind: params.kind,
    groundX: params.groundX,
    lane: params.lane,
    lanePos: startLanePos,
    headingRad:
      params.emergingArm !== undefined
        ? params.emergingArm === -1
          ? Math.PI * 0.42
          : -Math.PI * 0.42
        : 0,
    wheelSpin: 0,
    braking: false,
    traffic,
    footprintX: spec.footprintX,
    height: spec.height,
    minHeight: spec.minHeight,
    counterAction: spec.counterAction,
    telegraphTimer: params.telegraphTimer,
    laneCueDir,
    caption: ctx.language === 'en' ? params.captionEn : params.captionBn,
    hit: false,
    vx,
    variant: Math.floor(ctx.nextRandom() * 4),
  };
}

/**
 * Computes which reflex events & multi-obstacle sequences fit the current Bangladeshi corridor
 * and current adaptive difficulty phase.
 */
export function pickEligibleEventTypes(ctx: EventDirectorContext): RandomEventType[] {
  const { env, nearIntersection, nearBusStop } = ctx;
  const phase = ctx.difficultyPhase ?? computeDifficultyPhase(ctx.playerX, ctx.performanceEma ?? 0.55);

  const isBridge = env.roadSurface === 'bamboo_bridge' || env.biome === 'canal_crossing';
  if (isBridge) {
    return ['bicycle_side_entry', 'post_bend_pothole', 'coin_temptation'];
  }

  const isRural =
    env.isRural ||
    env.roadSurface === 'mud_road' ||
    env.roadSurface === 'wet_mud';

  if (isRural) {
    const ruralList: RandomEventType[] = ['bicycle_side_entry', 'cart_bottleneck', 'coin_temptation'];
    if (phase !== 'beginner') {
      ruralList.push('road_repair', 'rapid_sequence');
    }
    if (env.rainIntensity > 0.2) {
      ruralList.push('post_bend_pothole');
    }
    return ruralList;
  }

  const list: RandomEventType[] = [
    'merging_rickshaw',
    'moto_gap_filter',
    'bicycle_side_entry',
    'traffic_squeeze',
    'coin_temptation',
    'tesla_moment',
    'pedestrian_dart',
  ];

  if (phase !== 'beginner') {
    list.push('sudden_merge', 'moving_gap', 'road_repair', 'footpath_invasion');
  }
  if (phase === 'advanced' || phase === 'expert') {
    list.push('rapid_sequence');
  }

  if (nearIntersection || env.district.trafficDensity >= 0.9) {
    list.push('cng_junction_slowdown', 'pedestrian_cross_alert');
  }

  if (
    nearBusStop ||
    env.typology === 'urban_arterial' ||
    env.typology === 'commercial_city' ||
    env.typology === 'flyover_approach'
  ) {
    list.push('bus_pullout', 'bus_stop_rush', 'bus_departure');
  }

  if (
    env.typology === 'market_road' ||
    env.typology === 'old_dhaka_lane' ||
    env.typology === 'mixed_urban'
  ) {
    list.push('cart_bottleneck', 'market_rush', 'footpath_invasion');
  }

  if (env.rainIntensity > 0.15) {
    list.push('post_bend_pothole');
  }

  if (
    env.typology === 'commercial_city' ||
    env.typology === 'flyover_approach' ||
    env.typology === 'urban_arterial'
  ) {
    list.push('construction_narrowing');
  }

  return list;
}

export class ControlledEventDirector {
  private cooldownRemainingSec = 3.2;
  private momentCooldownSec = 14.0;
  private lastEventType: RandomEventType | null = null;
  private lastMomentType: SpecialMomentType | null = null;
  private lastTriggerByType = new Map<RandomEventType, number>();

  public reset(): void {
    this.cooldownRemainingSec = 3.2;
    this.momentCooldownSec = 14.0;
    this.lastEventType = null;
    this.lastMomentType = null;
    this.lastTriggerByType.clear();
  }

  public step(dt: number, ctx: EventDirectorContext): EventOutcome | null {
    if (dt <= 0) return null;
    this.cooldownRemainingSec -= dt;
    this.momentCooldownSec -= dt;

    // Gentle opening warmup so player gets immediate clarity in first ~14 tiles
    if (ctx.playerX < 14 || this.cooldownRemainingSec > 0) {
      return null;
    }

    const phase =
      ctx.difficultyPhase ?? computeDifficultyPhase(ctx.playerX, ctx.performanceEma ?? 0.55);
    const perf = ctx.performanceEma ?? 0.55;
    const density = ctx.env.district.trafficDensity * (ctx.activeBranch?.congestionBoost ?? 1);

    // Maybe trigger a timed Special Moment (Reflex Rush, Coin Storm, Traffic Wave, Focus Burst)
    let specialMomentStarted: ActiveSpecialMoment | undefined;
    if (!ctx.activeMoment && this.momentCooldownSec <= 0 && ctx.playerX > 55) {
      const momentPool: SpecialMomentType[] =
        phase === 'beginner'
          ? ['coin_storm', 'traffic_wave']
          : ['reflex_rush', 'coin_storm', 'traffic_wave', 'focus_burst'];
      const filtered = momentPool.filter((m) => m !== this.lastMomentType);
      const pick = filtered[Math.floor(ctx.nextRandom() * filtered.length)] ?? momentPool[0];
      const meta = SPECIAL_MOMENT_META[pick];
      specialMomentStarted = {
        type: pick,
        label: meta.label,
        labelBn: meta.labelBn,
        remainingSec: meta.durationSec,
        totalSec: meta.durationSec,
      };
      this.lastMomentType = pick;
      this.momentCooldownSec = phase === 'expert' ? 19 : phase === 'advanced' ? 22 : 26;
    }

    const eligible = pickEligibleEventTypes(ctx).filter((type) => {
      if (type === this.lastEventType) return false;
      const lastX = this.lastTriggerByType.get(type) ?? -999;
      return ctx.playerX - lastX >= (ctx.activeMoment ? 16 : 24);
    });

    if (eligible.length === 0) {
      this.cooldownRemainingSec = 1.6;
      return null;
    }

    const spawnX = ctx.playerX + (phase === 'expert' ? 21 : 22) + Math.floor(ctx.nextRandom() * 5);
    if (ctx.isNearLandmark(spawnX)) {
      this.cooldownRemainingSec = 1.5;
      return null;
    }

    // Special Moment biases selection toward high-intensity or coin-rich patterns
    let chosenType = eligible[Math.floor(ctx.nextRandom() * eligible.length)];
    if (specialMomentStarted?.type === 'coin_storm' || ctx.activeMoment?.type === 'coin_storm') {
      if (eligible.includes('coin_temptation') && ctx.nextRandom() < 0.65) {
        chosenType = 'coin_temptation';
      }
    } else if (
      specialMomentStarted?.type === 'reflex_rush' ||
      ctx.activeMoment?.type === 'reflex_rush'
    ) {
      const rushChoices: RandomEventType[] = ['rapid_sequence', 'sudden_merge', 'traffic_squeeze'];
      const availableRush = rushChoices.filter((r) => eligible.includes(r));
      if (availableRush.length > 0) {
        chosenType = availableRush[Math.floor(ctx.nextRandom() * availableRush.length)];
      }
    } else if (
      specialMomentStarted?.type === 'traffic_wave' ||
      ctx.activeMoment?.type === 'traffic_wave'
    ) {
      const waveChoices: RandomEventType[] = ['moving_gap', 'bus_stop_rush', 'sudden_merge'];
      const availableWave = waveChoices.filter((w) => eligible.includes(w));
      if (availableWave.length > 0) {
        chosenType = availableWave[Math.floor(ctx.nextRandom() * availableWave.length)];
      }
    }

    const built = this.buildEventSequence(chosenType, spawnX, ctx, phase);
    if (!built || built.obstacles.length === 0) {
      this.cooldownRemainingSec = 1.4;
      return null;
    }

    // Validate EVERY spawned obstacle in the sequence against existing & sibling obstacles
    const accepted: ObstacleEntity[] = [];
    const combined = [...ctx.obstacles];
    for (const obs of built.obstacles) {
      const clear = hasLaneClearance(
        combined,
        obs.groundX,
        obs.lane,
        obs.footprintX,
        obs.minHeight ?? 0
      );
      const passable = hasPassableEscapeRoute(combined, obs.groundX, {
        lane: obs.lane,
        groundX: obs.groundX,
        footprintX: obs.footprintX,
        minHeight: obs.minHeight,
      });
      if (clear && passable) {
        accepted.push(obs);
        combined.push(obs);
      }
    }

    if (accepted.length === 0) {
      this.cooldownRemainingSec = 1.4;
      return null;
    }

    // Adaptive cadence: faster as distance + performance rise, eased slightly when perf drops
    const phaseCdBase =
      phase === 'expert' ? 2.9 : phase === 'advanced' ? 3.4 : phase === 'intermediate' ? 4.1 : 4.9;
    const momentSpeedup = ctx.activeMoment ? 0.68 : 1.0;
    const perfFactor = 1.15 - perf * 0.3;
    const baseCd = Math.max(
      2.2,
      (phaseCdBase * perfFactor - (density - 1) * 0.45) * momentSpeedup
    );
    this.cooldownRemainingSec = baseCd + ctx.nextRandom() * 1.1;
    this.lastEventType = chosenType;
    this.lastTriggerByType.set(chosenType, ctx.playerX);

    return {
      type: chosenType,
      spawnedObstacle: accepted[0],
      spawnedObstacles: accepted,
      spawnedCoins: built.coins,
      captionText: ctx.language === 'en' ? built.captionEn : built.captionBn,
      specialMomentStarted,
      playHorn: built.playHorn,
      playHeavyHorn: built.playHeavyHorn,
      playWarning: Boolean(specialMomentStarted) || built.playWarning,
    };
  }

  private buildEventSequence(
    type: RandomEventType,
    spawnX: number,
    ctx: EventDirectorContext,
    phase: DifficultyPhase
  ): {
    obstacles: ObstacleEntity[];
    coins: CoinEntity[];
    captionEn: string;
    captionBn: string;
    playHorn?: boolean;
    playHeavyHorn?: boolean;
    playWarning?: boolean;
  } | null {
    const lanes: LaneIndex[] = [-1, 0, 1];
    const sideLanes: readonly (-1 | 1)[] = [-1, 1];
    const randLane = lanes[Math.floor(ctx.nextRandom() * lanes.length)];
    const randSide: -1 | 1 = sideLanes[Math.floor(ctx.nextRandom() * sideLanes.length)];
    const playerLane: LaneIndex = ctx.playerLane ?? 0;

    const obstacles: ObstacleEntity[] = [];
    const coins: CoinEntity[] = [];
    let captionEn = 'Watch the road ahead!';
    let captionBn = 'সামনের রাস্তায় সতর্ক থাকুন!';
    let playHorn = false;
    let playHeavyHorn = false;
    let playWarning = false;

    switch (type) {
      case 'traffic_squeeze': {
        // 2 lanes blocked cleanly, 1 guaranteed escape lane!
        const safeLane = lanes[Math.floor(ctx.nextRandom() * lanes.length)];
        const blockedLanes = lanes.filter((l) => l !== safeLane);
        captionEn = 'Traffic squeeze ahead—take the open lane!';
        captionBn = 'সামনে দুই লেন বন্ধ—ফাঁকা লেনে ঢুকুন!';
        playHorn = true;
        blockedLanes.forEach((bLane, idx) => {
          const kind: ObstacleKind =
            idx === 0
              ? ctx.nextRandom() < 0.5
                ? 'BUS'
                : 'CAR'
              : 'RICKSHAW_TRAFFIC';
          obstacles.push(
            makeObstacle(ctx, {
              kind,
              groundX: spawnX + idx * 1.4,
              lane: bLane,
              vx: idx === 0 ? -1.1 : -0.75,
              captionEn,
              captionBn,
            })
          );
        });
        // Reward coin on the escape lane
        coins.push({
          id: ctx.allocId(),
          kind: 'GENERAL',
          groundX: spawnX + 1,
          lane: safeLane,
          z: 18,
          collected: false,
        });
        break;
      }

      case 'sudden_merge': {
        // Vehicle starts adjacent to playerLane with visible turn-cue telegraph before merging into playerLane
        const fromLane: LaneIndex =
          playerLane === 0 ? randSide : 0;
        captionEn = 'Watch the turn signal—vehicle merging into your lane!';
        captionBn = 'সিগন্যাল দেখুন—গাড়ি হঠাৎ আপনার লেনে ঢুকছে!';
        playHorn = true;
        obstacles.push(
          makeObstacle(ctx, {
            kind: phase === 'expert' || ctx.nextRandom() < 0.45 ? 'CNG_TRAFFIC' : 'RICKSHAW_TRAFFIC',
            groundX: spawnX + 3,
            lane: fromLane,
            targetLane: playerLane,
            telegraphTimer: phase === 'expert' ? 0.36 : 0.48,
            vx: -1.15,
            captionEn,
            captionBn,
          })
        );
        break;
      }

      case 'bus_stop_rush': {
        const stopLane: LaneIndex = ctx.nearBusStop ? ctx.nearBusStop.dwellLane : -1;
        const passLane: LaneIndex = stopLane === 0 ? 1 : 0;
        captionEn = 'Bus pulling out—dodge past the passing motorbike!';
        captionBn = 'বাস ছাড়ছে—পাশের মোটরসাইকেল এড়িয়ে যান!';
        playHeavyHorn = true;
        obstacles.push(
          makeObstacle(ctx, {
            kind: 'BUS',
            groundX: spawnX,
            lane: stopLane,
            emergingArm: stopLane === 1 ? 1 : -1,
            vx: -1.1,
            captionEn,
            captionBn,
          }),
          makeObstacle(ctx, {
            kind: 'MOTORCYCLE',
            groundX: spawnX + 5.5,
            lane: passLane,
            vx: -1.85,
            captionEn,
            captionBn,
          })
        );
        break;
      }

      case 'market_rush': {
        captionEn = 'Market rush—weave through vans and street carts!';
        captionBn = 'বাজারের ভিড়—ভ্যান আর ঠেলাগাড়ি কাটিয়ে এগোন!';
        const firstLane: LaneIndex = randSide;
        const secondLane: LaneIndex = (firstLane === -1 ? 0 : -firstLane) as LaneIndex;
        obstacles.push(
          makeObstacle(ctx, {
            kind: 'VENDING_CART',
            groundX: spawnX,
            lane: firstLane,
            vx: 0,
            captionEn,
            captionBn,
          }),
          makeObstacle(ctx, {
            kind: 'VAN_CART',
            groundX: spawnX + 6.5,
            lane: secondLane,
            vx: -0.65,
            captionEn,
            captionBn,
          })
        );
        break;
      }

      case 'road_repair': {
        // Jump over low barricade/pothole -> fast-fall under overhead bamboo scaffolding gantry!
        const repairLane = playerLane;
        captionEn = 'Road repair zone! Jump first, then fast-fall under the gantry!';
        captionBn = 'রাস্তায় মেরামত! আগে লাফ দিন, তারপর গেটের নিচে দ্রুত নামুন!';
        playWarning = true;
        obstacles.push(
          makeObstacle(ctx, {
            kind: 'ROADWORK_BARRICADE',
            groundX: spawnX,
            lane: repairLane,
            vx: 0,
            captionEn,
            captionBn,
          }),
          makeObstacle(ctx, {
            kind: 'CONSTRUCTION_GANTRY',
            groundX: spawnX + 7.5,
            lane: repairLane,
            vx: 0,
            captionEn: 'Low overhead gantry—drop down fast!',
            captionBn: 'মাথার ওপর নিচু বাঁশের গেট—S/নিচে চেপে দ্রুত নামুন!',
          })
        );
        // Safe low coins guiding the fast-fall under the gantry
        for (let k = 0; k < 2; k++) {
          coins.push({
            id: ctx.allocId(),
            kind: 'GENERAL',
            groundX: spawnX + 7.2 + k * 1.1,
            lane: repairLane,
            z: 16,
            collected: false,
          });
        }
        break;
      }

      case 'moving_gap': {
        // Two staggered moving vehicles creating an opening gap
        const leadLane: LaneIndex = randSide;
        const trailLane: LaneIndex = 0;
        captionEn = 'Moving traffic gap—time your lane switch cleanly!';
        captionBn = 'চলন্ত গাড়ির ফাঁক দিয়ে সঠিক সময়ে লেন বদলান!';
        playHorn = true;
        obstacles.push(
          makeObstacle(ctx, {
            kind: 'CAR',
            groundX: spawnX,
            lane: leadLane,
            vx: -1.45,
            captionEn,
            captionBn,
          }),
          makeObstacle(ctx, {
            kind: 'EASY_BIKE',
            groundX: spawnX + 4.8,
            lane: trailLane,
            targetLane: (leadLane * -1) as LaneIndex,
            telegraphTimer: 0.45,
            vx: -0.95,
            captionEn,
            captionBn,
          })
        );
        break;
      }

      case 'rapid_sequence': {
        // Quick 3-beat reflex drill: Dodge -> Jump -> Fast-Fall
        const dodgeLane = playerLane;
        const escapeLane: LaneIndex = dodgeLane === 0 ? randSide : 0;
        captionEn = 'Rapid reflex sequence! Dodge, jump, and drop!';
        captionBn = 'দ্রুত রিফ্লেক্স পরীক্ষা! লেন বদলান, লাফ দিন, নামুন!';
        playWarning = true;
        obstacles.push(
          makeObstacle(ctx, {
            kind: 'CNG_TRAFFIC',
            groundX: spawnX,
            lane: dodgeLane,
            vx: -1.15,
            captionEn,
            captionBn,
          }),
          makeObstacle(ctx, {
            kind: 'SPEED_BREAKER',
            groundX: spawnX + 7.5,
            lane: escapeLane,
            vx: 0,
            captionEn,
            captionBn,
          }),
          makeObstacle(ctx, {
            kind: 'OVERHEAD_BARRIER',
            groundX: spawnX + 15.0,
            lane: escapeLane,
            vx: 0,
            captionEn: 'Overhead crossbar ahead—fast-fall under it!',
            captionBn: 'সামনে নিচু বাঁধা—দ্রুত নিচে নামুন!',
          })
        );
        break;
      }

      case 'coin_temptation': {
        // Risky coin line right alongside a moving hazard!
        const hazardLane = randLane;
        const coinLane: LaneIndex = hazardLane === 0 ? randSide : 0;
        captionEn = 'Coin rush ahead—grab them without getting clipped!';
        captionBn = 'সামনে কয়েনের লোভ—সাবধানে এড়িয়ে সংগ্রহ করুন!';
        obstacles.push(
          makeObstacle(ctx, {
            kind: ctx.nextRandom() < 0.5 ? 'MOTORCYCLE' : 'POTHOLE',
            groundX: spawnX + 2,
            lane: hazardLane,
            vx: ctx.nextRandom() < 0.5 ? -1.4 : 0,
            captionEn,
            captionBn,
          })
        );
        for (let i = 0; i < 4; i++) {
          coins.push({
            id: ctx.allocId(),
            kind: 'GENERAL',
            groundX: spawnX + i * 1.4,
            lane: coinLane,
            z: i === 1 || i === 2 ? 42 : 18,
            collected: false,
          });
        }
        break;
      }

      case 'merging_rickshaw': {
        captionEn = 'A cycle rickshaw merges from the side lane ahead!';
        captionBn = 'সামনের পাশের গলি থেকে রিকশা মূল রাস্তায় উঠছে!';
        playHorn = true;
        obstacles.push(
          makeObstacle(ctx, {
            kind: 'RICKSHAW_TRAFFIC',
            groundX: spawnX,
            lane: randSide,
            emergingArm: randSide,
            vx: -0.85,
            captionEn,
            captionBn,
          })
        );
        break;
      }

      case 'cng_junction_slowdown': {
        captionEn = 'CNG slowing ahead—pick an open lane!';
        captionBn = 'সামনে সিএনজি ধীর হচ্ছে—ফাঁকা লেন বেছে নিন!';
        obstacles.push(
          makeObstacle(ctx, {
            kind: 'CNG_TRAFFIC',
            groundX: spawnX,
            lane: randLane,
            vx: -0.78,
            captionEn,
            captionBn,
          })
        );
        break;
      }

      case 'moto_gap_filter': {
        captionEn = 'Quick motorbike filtering through the lane ahead!';
        captionBn = 'সামনে ফাঁকা গ্যাপ দিয়ে মোটরসাইকেল আসছে!';
        playHorn = true;
        obstacles.push(
          makeObstacle(ctx, {
            kind: 'MOTORCYCLE',
            groundX: spawnX + 2,
            lane: randLane,
            vx: -1.75,
            captionEn,
            captionBn,
          })
        );
        break;
      }

      case 'bus_pullout': {
        const bLane: LaneIndex = ctx.nearBusStop ? ctx.nearBusStop.dwellLane : -1;
        captionEn = 'City bus pulling out from the roadside bay!';
        captionBn = 'বাস স্টপেজ থেকে বড় বাস রাস্তায় নামছে!';
        playHeavyHorn = true;
        obstacles.push(
          makeObstacle(ctx, {
            kind: 'BUS',
            groundX: spawnX,
            lane: bLane,
            emergingArm: bLane === 1 ? 1 : -1,
            vx: -1.15,
            captionEn,
            captionBn,
          })
        );
        break;
      }

      case 'pedestrian_cross_alert': {
        captionEn = 'Busy crossing ahead—vehicles slowing down!';
        captionBn = 'সামনে ব্যস্ত পারাপার—গাড়ি গতি কমাচ্ছে!';
        obstacles.push(
          makeObstacle(ctx, {
            kind: 'RICKSHAW_TRAFFIC',
            groundX: spawnX,
            lane: 0,
            vx: -0.68,
            captionEn,
            captionBn,
          })
        );
        break;
      }

      case 'bicycle_side_entry': {
        captionEn = 'Ring-ring! A bicycle rides out onto the path!';
        captionBn = 'টুং-টুং! পাশ থেকে সাইকেল রাস্তায় উঠছে!';
        playHorn = true;
        obstacles.push(
          makeObstacle(ctx, {
            kind: 'BICYCLE',
            groundX: spawnX,
            lane: randSide,
            emergingArm: randSide,
            vx: -0.88,
            captionEn,
            captionBn,
          })
        );
        break;
      }

      case 'cart_bottleneck': {
        const usePushcart =
          ctx.env.typology === 'market_road' || ctx.env.typology === 'old_dhaka_lane';
        captionEn = 'Market van cart narrowing the lane—dodge cleanly!';
        captionBn = 'বাজারের ভ্যানগাড়ি লেন চেপে রেখেছে—পাশ কেটে যান!';
        obstacles.push(
          makeObstacle(ctx, {
            kind: usePushcart ? 'VENDING_CART' : 'VAN_CART',
            groundX: spawnX,
            lane: randSide,
            vx: usePushcart ? 0 : -0.65,
            captionEn,
            captionBn,
          })
        );
        break;
      }

      case 'post_bend_pothole': {
        const pKind: ObstacleKind = ctx.env.rainIntensity > 0.15 ? 'RAIN_PUDDLE' : 'POTHOLE';
        captionEn =
          pKind === 'RAIN_PUDDLE'
            ? 'Monsoon puddle ahead—hop right over!'
            : 'Road pothole ahead—time your jump!';
        captionBn =
          pKind === 'RAIN_PUDDLE'
            ? 'সামনে বৃষ্টির পানি জমেছে—লাফিয়ে পেরিয়ে যান!'
            : 'সামনে রাস্তায় গর্ত—সময়মতো লাফ দিন!';
        obstacles.push(
          makeObstacle(ctx, {
            kind: pKind,
            groundX: spawnX,
            lane: randLane,
            vx: 0,
            captionEn,
            captionBn,
          })
        );
        break;
      }

      case 'construction_narrowing': {
        // Alternate between low jumpable barricade and overhead gantry crossbar!
        const useOverhead = phase !== 'beginner' && ctx.nextRandom() < 0.45;
        captionEn = useOverhead
          ? 'Low overhead construction crossbar—stay low or fast-fall!'
          : 'Road repair barricade narrowing the lane ahead!';
        captionBn = useOverhead
          ? 'মাথার ওপর নিচু নির্মাণ গেট—নিচে থেকে পেরোন!'
          : 'সামনে রাস্তা মেরামতের ব্যারিকেড—লাফ দিন বা লেন বদলান!';
        obstacles.push(
          makeObstacle(ctx, {
            kind: useOverhead ? 'OVERHEAD_BARRIER' : 'ROADWORK_BARRICADE',
            groundX: spawnX,
            lane: randSide,
            vx: 0,
            captionEn,
            captionBn,
          })
        );
        break;
      }

      case 'tesla_moment': {
        const startLane: LaneIndex = playerLane === 0 ? randSide : 0;
        const cutLane: LaneIndex = playerLane;
        captionEn = 'CNG ("Dhaka’s Tesla") squeezing fast into the gap!';
        captionBn = 'বাংলার টেসলা (সিএনজি) হঠাৎ ফাঁক গলে ঢুকছে!';
        playHorn = true;
        obstacles.push(
          makeObstacle(ctx, {
            kind: 'CNG_TRAFFIC',
            groundX: spawnX + 2.0,
            lane: startLane,
            targetLane: cutLane,
            telegraphTimer: 0.34,
            vx: -1.42,
            captionEn,
            captionBn,
          })
        );
        break;
      }

      case 'footpath_invasion': {
        const sideLane: LaneIndex = randSide;
        captionEn = 'Motorbike riding the footpath—dropping onto the road!';
        captionBn = 'ফুটপাত থেকে মোটরসাইকেল হঠাৎ রাস্তায় নামছে!';
        playHorn = true;
        playWarning = true;
        obstacles.push(
          makeObstacle(ctx, {
            kind: 'MOTORCYCLE',
            groundX: spawnX + 2.2,
            lane: sideLane,
            footpathRider: true,
            vx: -1.65,
            captionEn,
            captionBn,
          })
        );
        break;
      }

      case 'bus_departure': {
        const busLane: LaneIndex = ctx.nearBusStop ? ctx.nearBusStop.dwellLane : -1;
        const weaveLane: LaneIndex = busLane === 0 ? randSide : 0;
        captionEn = 'Bus pulling out—CNG swerving around its blind spot!';
        captionBn = 'বাস ছাড়ছে—পেছন থেকে সিএনজি বেরিয়ে আসছে!';
        playHeavyHorn = true;
        obstacles.push(
          makeObstacle(ctx, {
            kind: 'BUS',
            groundX: spawnX + 4.5,
            lane: busLane,
            vx: -0.92,
            captionEn,
            captionBn,
          }),
          makeObstacle(ctx, {
            kind: 'CNG_TRAFFIC',
            groundX: spawnX + 1.0,
            lane: busLane,
            targetLane: weaveLane,
            telegraphTimer: 0.36,
            vx: -1.25,
            captionEn,
            captionBn,
          })
        );
        break;
      }

      case 'pedestrian_dart': {
        captionEn = 'Busy crossing gap—rickshaw & traffic swerving ahead!';
        captionBn = 'রাস্তা পারাপার—সামনে রিকশা ও গাড়ি পাশ কাটাচ্ছে!';
        playHorn = true;
        obstacles.push(
          makeObstacle(ctx, {
            kind: 'RICKSHAW_TRAFFIC',
            groundX: spawnX,
            lane: randSide,
            targetLane: 0,
            telegraphTimer: 0.4,
            vx: -0.78,
            captionEn,
            captionBn,
          })
        );
        break;
      }
    }

    return {
      obstacles,
      coins,
      captionEn,
      captionBn,
      playHorn,
      playHeavyHorn,
      playWarning,
    };
  }
}
