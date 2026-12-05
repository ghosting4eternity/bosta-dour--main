import assert from 'node:assert/strict';
import test from 'node:test';
import { BostaEngine, MAP_IDS } from './engine';
import { MemoryProgressAdapter } from './persistence';
import {
  BUS_STOPS,
  getIntersectionAt,
  getSignalStateAt,
  INTERSECTIONS,
  ROAD_TYPOLOGIES,
} from './roadNetwork';
import {
  createDefaultTrafficAgent,
  stepPedestrianAnimations,
  stepTrafficSimulation,
} from './traffic';
import type { ObstacleEntity, PropEntity, RoadTypologyId } from './types';
import { sampleEnvironmentAt } from './worldSegments';

test('all 12 distinct Bangladeshi road typologies are reachable across Dhaka, Chattogram, and Sylhet', () => {
  const seen = new Set<RoadTypologyId>();
  for (const mapId of MAP_IDS) {
    const cycle = mapId === 'dhaka' ? 450 : 300;
    for (let x = 2; x < cycle; x += 4) {
      const env = sampleEnvironmentAt(mapId, x);
      seen.add(env.typology);
      assert.ok(ROAD_TYPOLOGIES[env.typology], `Missing typology spec for ${env.typology}`);
    }
  }

  const expected: RoadTypologyId[] = [
    'urban_arterial',
    'commercial_city',
    'mixed_urban',
    'narrow_residential',
    'old_dhaka_lane',
    'market_road',
    'school_institutional',
    'flyover_approach',
    'rural_paved',
    'rural_brick',
    'earthen_village',
    'river_canal_wetland',
  ];
  for (const id of expected) {
    assert.ok(seen.has(id), `Expected typology "${id}" to appear in at least one city route`);
  }
});

test('signalized intersections cycle green -> amber -> red cleanly and clear road dividers inside junctions', () => {
  const motijheel = INTERSECTIONS.find((i) => i.id === 'dhaka_motijheel_shapla');
  assert.ok(motijheel, 'Motijheel Shapla Chattar intersection must exist');
  assert.equal(motijheel.signalized, true);

  const states = new Set<string>();
  for (let t = 0; t < motijheel.signalCycleSec; t += 0.5) {
    states.add(getSignalStateAt(motijheel, t));
  }
  assert.deepEqual([...states].sort(), ['amber', 'green', 'red']);

  const envAtInter = sampleEnvironmentAt('dhaka', motijheel.groundX);
  assert.equal(envAtInter.intersection?.id, motijheel.id);
  assert.equal(envAtInter.hasCenterDivider, false, 'Intersections must suppress center dividers');
  assert.equal(envAtInter.hasWaterlogging, false, 'Intersections must suppress waterlogging puddles');
});

test('IDM traffic simulation slows/stops buses at bus stops, forms trailing queues with brake lights, and never overlaps', () => {
  const stop = BUS_STOPS.find((s) => s.mapId === 'dhaka' && s.id === 'bus_dhaka_motijheel')!;
  assert.ok(stop);

  const bus: ObstacleEntity = {
    id: 101,
    kind: 'BUS',
    groundX: stop.groundX + 1.0,
    lane: stop.dwellLane,
    lanePos: stop.dwellLane,
    footprintX: 1.5,
    height: 145,
    caption: 'Local Bus',
    hit: false,
    vx: -2.0,
    traffic: createDefaultTrafficAgent('BUS', stop.dwellLane),
  };

  const trailingCar: ObstacleEntity = {
    id: 102,
    kind: 'CAR',
    groundX: stop.groundX + 4.8,
    lane: stop.dwellLane,
    lanePos: stop.dwellLane,
    footprintX: 1.15,
    height: 82,
    caption: 'Sedan',
    hit: false,
    vx: -2.8,
    traffic: createDefaultTrafficAgent('CAR', stop.dwellLane),
  };
  trailingCar.traffic!.canWeave = false;

  const obstacles = [bus, trailingCar];
  let busDwelled = false;
  let carBraked = false;

  for (let i = 0; i < 80; i++) {
    stepTrafficSimulation(obstacles, {
      mapId: 'dhaka',
      dt: 0.05,
      simTimeSec: i * 0.05,
      playerX: stop.groundX - 18,
    });

    if ((bus.traffic?.busDwellRemaining ?? 0) > 0 && bus.braking) {
      busDwelled = true;
    }
    if (trailingCar.braking && Math.abs(trailingCar.vx) < 0.8) {
      carBraked = true;
    }

    const gap = trailingCar.groundX - bus.groundX;
    const minSpacing = (bus.footprintX + trailingCar.footprintX) * 0.5 + 0.25;
    assert.ok(
      gap >= minSpacing,
      `Trailing car overlapped dwelling bus: gap=${gap.toFixed(3)} < ${minSpacing}`
    );
  }

  assert.equal(busDwelled, true, 'Bus must dwell at designated BUS_STOP and illuminate brake lights');
  assert.equal(carBraked, true, 'Trailing vehicle behind dwelling bus must queue and brake');
});

test('vehicles approaching a red signal decelerate before the junction stopline and spin wheels proportionally', () => {
  const inter = INTERSECTIONS.find((i) => i.id === 'dhaka_shahbagh_market')!;
  // Find a simTimeSec guaranteed to be in 'red' phase
  let redTime = 0;
  for (let t = 0; t < inter.signalCycleSec; t += 0.25) {
    if (getSignalStateAt(inter, t) === 'red') {
      redTime = t;
      break;
    }
  }
  assert.equal(getSignalStateAt(inter, redTime), 'red');

  const stopLineX = inter.groundX + inter.halfSpanX + 0.55;
  const car: ObstacleEntity = {
    id: 201,
    kind: 'CAR',
    groundX: stopLineX + 5.0,
    lane: 0,
    lanePos: 0,
    footprintX: 1.15,
    height: 82,
    caption: 'Sedan',
    hit: false,
    vx: -2.6,
    wheelSpin: 0,
    traffic: createDefaultTrafficAgent('CAR', 0),
  };

  for (let step = 0; step < 135; step++) {
    stepTrafficSimulation([car], {
      mapId: 'dhaka',
      dt: 0.05,
      simTimeSec: redTime,
      playerX: inter.groundX - 20,
    });
  }

  assert.ok(
    car.groundX >= stopLineX + car.footprintX * 0.45,
    `Vehicle must stop cleanly ahead of red stopline (got x=${car.groundX.toFixed(2)}, stop=${stopLineX})`
  );
  assert.ok(Math.abs(car.vx) < 0.35, `Vehicle should come near rest at red signal (vx=${car.vx})`);
  assert.ok((car.wheelSpin ?? 0) > 1.0, 'Moving vehicle must accumulate wheelSpin radians');
});

test('vehicles merge around roadwork barricades into an adjacent clear lane with smooth yaw', () => {
  const barricade: ObstacleEntity = {
    id: 301,
    kind: 'ROADWORK_BARRICADE',
    groundX: 50,
    lane: 0,
    lanePos: 0,
    footprintX: 1.1,
    height: 68,
    caption: 'Roadwork',
    hit: false,
    vx: 0,
  };
  const cng: ObstacleEntity = {
    id: 302,
    kind: 'CNG_TRAFFIC',
    groundX: 54.0,
    lane: 0,
    lanePos: 0,
    footprintX: 0.92,
    height: 88,
    caption: 'CNG',
    hit: false,
    vx: -2.2,
    traffic: createDefaultTrafficAgent('CNG_TRAFFIC', 0),
  };

  let sawYaw = false;
  for (let i = 0; i < 60; i++) {
    stepTrafficSimulation([barricade, cng], {
      mapId: 'dhaka',
      dt: 0.05,
      simTimeSec: 1.0,
      playerX: 40,
    });
    if (Math.abs(cng.headingRad ?? 0) > 0.05) sawYaw = true;
  }

  assert.notEqual(cng.lane, 0, 'CNG must weave out of blocked lane 0 around roadwork barricade');
  assert.equal(sawYaw, true, 'Lane-changing vehicle must exhibit steering headingRad yaw');
});

test('SPEED_BREAKER causes recoverable STUMBLE on low contact and clears cleanly on high jump', () => {
  const engine = new BostaEngine({}, new MemoryProgressAdapter());
  engine.startNewRun('dhaka');
  engine.obstacles = [
    {
      id: 901,
      kind: 'SPEED_BREAKER',
      groundX: engine.playerX + 0.1,
      lane: 0,
      lanePos: 0,
      footprintX: 0.65,
      height: 18,
      caption: 'Speed Breaker',
      hit: false,
      vx: 0,
    },
  ];
  engine.z = 2;
  engine.step(0.016);
  assert.equal(engine.playerState, 'STUMBLE', 'Low contact with SPEED_BREAKER must trigger recoverable STUMBLE');
  assert.notEqual(engine.phase, 'gameover', 'SPEED_BREAKER must not be instant deadly');

  const jumpEngine = new BostaEngine({}, new MemoryProgressAdapter());
  jumpEngine.startNewRun('dhaka');
  jumpEngine.obstacles = [
    {
      id: 902,
      kind: 'SPEED_BREAKER',
      groundX: jumpEngine.playerX + 0.1,
      lane: 0,
      lanePos: 0,
      footprintX: 0.65,
      height: 18,
      caption: 'Speed Breaker',
      hit: false,
      vx: 0,
    },
  ];
  jumpEngine.z = 42;
  jumpEngine.vz = 100;
  jumpEngine.step(0.016);
  assert.equal(jumpEngine.playerState, 'HOP', 'High jump must clear SPEED_BREAKER cleanly');
});

test('animated crosswalk pedestrians cross during red light and return safely on green', () => {
  const inter = INTERSECTIONS.find((i) => i.id === 'dhaka_motijheel_shapla')!;
  let redTime = 0;
  let greenTime = 0;
  for (let t = 0; t < inter.signalCycleSec; t += 0.25) {
    const s = getSignalStateAt(inter, t);
    if (s === 'red') redTime = t;
    if (s === 'green') greenTime = t;
  }

  const ped: PropEntity = {
    id: 501,
    groundX: inter.groundX + inter.halfSpanX + 0.72,
    side: -1,
    kind: 'PEDESTRIAN',
    variant: 1,
    lateralOffset: 2.7,
    pedAnim: {
      walkSpeed: 0.55,
      walkDir: 1,
      walkPhase: 0,
      baseGroundX: inter.groundX + inter.halfSpanX + 0.72,
      baseLateral: 2.7,
      isCrossing: false,
      crossingProgress: 0,
      crosswalkInterId: inter.id,
    },
  };

  for (let i = 0; i < 30; i++) {
    stepPedestrianAnimations([ped], { mapId: 'dhaka', dt: 0.05, simTimeSec: redTime });
  }
  assert.equal(ped.pedAnim?.isCrossing, true);
  assert.ok((ped.pedAnim?.crossingProgress ?? 0) > 0.3);
  assert.ok(Math.abs(ped.lateralOffset ?? 2.7) < 2.2, 'Pedestrian should physically step onto zebra crosswalk');

  for (let i = 0; i < 40; i++) {
    stepPedestrianAnimations([ped], { mapId: 'dhaka', dt: 0.05, simTimeSec: greenTime });
  }
  assert.equal(ped.pedAnim?.isCrossing, false);
  assert.ok((ped.lateralOffset ?? 0) > 2.4, 'Pedestrian should clear carriageway when carriageway turns green');
});

test('all three cities spawn intersections, bus stops, and signal props smoothly during a run', () => {
  for (const mapId of MAP_IDS) {
    const engine = new BostaEngine({}, new MemoryProgressAdapter());
    engine.startNewRun(mapId);
    engine.invulnTimer = 60;
    const seenKinds = new Set<string>();
    const cycle = engine.currentMap.cycleLengthTiles;
    for (let x = 25; x < cycle; x += 22) {
      engine.playerX = x;
      engine.step(0.05);
      for (const p of engine.props) seenKinds.add(p.kind);
      const inter = getIntersectionAt(mapId, x);
      if (inter) assert.ok(inter.arms.length > 0);
    }
    assert.ok(seenKinds.has('DIRECTION_BOARD'), `${mapId} must spawn DIRECTION_BOARD props`);
    assert.ok(seenKinds.has('BUS_STOP'), `${mapId} must spawn BUS_STOP shelters`);
  }
});

test('vehicles slow realistically on sharp road bends compared to straight corridors', () => {
  const straightBus: ObstacleEntity = {
    id: 801,
    kind: 'BUS',
    groundX: 10, // Flat straight section in Dhaka
    lane: 0,
    lanePos: 0,
    footprintX: 1.5,
    height: 145,
    caption: 'Bus',
    hit: false,
    vx: -2.0,
    traffic: createDefaultTrafficAgent('BUS', 0),
  };

  const curvedBus: ObstacleEntity = {
    id: 802,
    kind: 'BUS',
    groundX: 162, // Tigerpass sharp bend in Chattogram (peakKappa ~ 0.038)
    lane: 0,
    lanePos: 0,
    footprintX: 1.5,
    height: 145,
    caption: 'Bus',
    hit: false,
    vx: -2.0,
    traffic: createDefaultTrafficAgent('BUS', 0),
  };

  for (let i = 0; i < 40; i++) {
    stepTrafficSimulation([straightBus], {
      mapId: 'dhaka',
      dt: 0.05,
      simTimeSec: 5.0,
      playerX: -10,
    });
    stepTrafficSimulation([curvedBus], {
      mapId: 'chattogram',
      dt: 0.05,
      simTimeSec: 5.0,
      playerX: 140,
    });
  }

  assert.ok(
    Math.abs(curvedBus.vx) < Math.abs(straightBus.vx) * 0.85,
    `Bus on sharp Tigerpass curve (${Math.abs(curvedBus.vx).toFixed(2)}) must drive slower than on straight (${Math.abs(straightBus.vx).toFixed(2)})`
  );
});

test('telegraphed lane merges flash laneCueDir before shifting laterally and respect player proximity', () => {
  const blocker: ObstacleEntity = {
    id: 9201,
    kind: 'ROADWORK_BARRICADE',
    groundX: 48,
    lane: 0,
    lanePos: 0,
    footprintX: 1.1,
    height: 68,
    caption: 'Barricade',
    hit: false,
    vx: 0,
  };
  const weaver: ObstacleEntity = {
    id: 9202,
    kind: 'CNG_TRAFFIC',
    groundX: 52,
    lane: 0,
    lanePos: 0,
    footprintX: 0.92,
    height: 88,
    caption: 'CNG',
    hit: false,
    vx: -2.0,
    laneCueDir: 1,
    telegraphTimer: 0.45,
    traffic: createDefaultTrafficAgent('CNG_TRAFFIC', 0),
  };

  // During initial telegraph window, vehicle holds lanePos before completing shift
  stepTrafficSimulation([blocker, weaver], {
    mapId: 'dhaka',
    dt: 0.1,
    simTimeSec: 1.0,
    playerX: 25,
  });
  assert.ok((weaver.telegraphTimer ?? 0) > 0);
  assert.ok(Math.abs((weaver.lanePos ?? 0) - 0) < 0.05, 'Vehicle should telegraph before physically shifting lanes');

  // After telegraph finishes, vehicle clears into adjacent lane
  for (let i = 0; i < 40; i++) {
    stepTrafficSimulation([blocker, weaver], {
      mapId: 'dhaka',
      dt: 0.05,
      simTimeSec: 1.2 + i * 0.05,
      playerX: 25,
    });
  }
  assert.notEqual(weaver.lane, 0);
});

test('CNG "Bangla Tesla" profiles produce erratic speed bursts, brake checks, and zig-zag gap weaving without overlapping', () => {
  const gapSprinter: ObstacleEntity = {
    id: 9301,
    kind: 'CNG_TRAFFIC',
    groundX: 60,
    lane: 0,
    lanePos: 0,
    footprintX: 0.92,
    height: 88,
    caption: 'Bangla Tesla',
    hit: false,
    vx: -1.8,
    traffic: createDefaultTrafficAgent('CNG_TRAFFIC', 0, undefined, undefined, 0),
  };
  gapSprinter.traffic!.teslaProfile = 'gap_sprinter';

  const brakeChecker: ObstacleEntity = {
    id: 9302,
    kind: 'CNG_TRAFFIC',
    groundX: 62,
    lane: 1,
    lanePos: 1,
    footprintX: 0.92,
    height: 88,
    caption: 'Brake Tesla',
    hit: false,
    vx: -2.5,
    traffic: createDefaultTrafficAgent('CNG_TRAFFIC', 1, undefined, undefined, 1),
  };
  brakeChecker.traffic!.teslaProfile = 'brake_checker';

  // At simTimeSec = 0.2, cyclePhase < 1.35 triggers gap_sprinter burst
  for (let i = 0; i < 15; i++) {
    stepTrafficSimulation([gapSprinter, brakeChecker], {
      mapId: 'dhaka',
      dt: 0.05,
      simTimeSec: 0.1 + i * 0.02,
      playerX: 40,
    });
  }
  assert.ok(
    Math.abs(gapSprinter.vx) > 2.4,
    `gap_sprinter CNG should surge rapidly (got |vx|=${Math.abs(gapSprinter.vx).toFixed(2)})`
  );

  // Align brakeChecker cyclePhase inside (1.8..2.55) to verify brake-check lighting & deceleration
  const bcCycle = (2.1 - ((brakeChecker.id * 0.71) % 4.0) + 4.0) % 4.0;
  const simForBrake = (2.15 - ((brakeChecker.id * 0.71) % 4.0) + 4.0) / 0.9;
  void bcCycle;
  stepTrafficSimulation([brakeChecker], {
    mapId: 'dhaka',
    dt: 0.1,
    simTimeSec: simForBrake,
    playerX: 40,
  });
  assert.equal(brakeChecker.braking, true, 'brake_checker CNG must illuminate brake lights during sudden slowdown');
});

test('urban footpath-riding motorcycles ride the shoulder ahead and telegraph before cutting back onto carriageway', () => {
  const moto: ObstacleEntity = {
    id: 9401,
    kind: 'MOTORCYCLE',
    groundX: 118, // Motijheel urban corridor
    lane: -1,
    lanePos: -1.62,
    footprintX: 0.72,
    height: 62,
    caption: 'Footpath Moto',
    hit: false,
    vx: -2.8,
    traffic: createDefaultTrafficAgent('MOTORCYCLE', -1, undefined, undefined, 0, true),
  };

  // Far ahead (> 11.5 tiles), motorcycle stays off-carriageway along urban shoulder (-1.62)
  stepTrafficSimulation([moto], {
    mapId: 'dhaka',
    dt: 0.05,
    simTimeSec: 5.0,
    playerX: 98,
  });
  assert.equal(moto.traffic?.footpathRider, true);
  assert.ok(
    Math.abs(moto.lanePos ?? 0) > 1.5,
    `Footpath motorcycle far ahead must ride curb/shoulder (got lanePos=${moto.lanePos})`
  );

  // Inside drop-in sightline window (6.4..11.5 tiles), motorcycle telegraphs and exits footpathRider state
  moto.groundX = 115;
  stepTrafficSimulation([moto], {
    mapId: 'dhaka',
    dt: 0.05,
    simTimeSec: 5.1,
    playerX: 106,
  });
  assert.equal(moto.traffic?.footpathRider, false, 'Footpath motorcycle must commit drop-in within reaction window');
  assert.ok((moto.telegraphTimer ?? 0) > 0, 'Drop-in must trigger telegraph warning cue');
  assert.equal(moto.lane, -1);
});

test('vehicles trailing a stopped dwelling bus weave cleanly around its blind spot', () => {
  const stop = BUS_STOPS.find((s) => s.mapId === 'dhaka' && s.id === 'bus_dhaka_motijheel')!;
  const bus: ObstacleEntity = {
    id: 9501,
    kind: 'BUS',
    groundX: stop.groundX + 0.5,
    lane: stop.dwellLane,
    lanePos: stop.dwellLane,
    footprintX: 1.5,
    height: 145,
    caption: 'Dwelling Bus',
    hit: false,
    vx: 0,
    braking: true,
    traffic: {
      ...createDefaultTrafficAgent('BUS', stop.dwellLane)!,
      busDwellRemaining: 2.0,
      dwelledStopId: stop.id,
    },
  };
  const trailingCng: ObstacleEntity = {
    id: 9502,
    kind: 'CNG_TRAFFIC',
    groundX: stop.groundX + 3.8,
    lane: stop.dwellLane,
    lanePos: stop.dwellLane,
    footprintX: 0.92,
    height: 88,
    caption: 'Trailing CNG',
    hit: false,
    vx: -2.4,
    traffic: createDefaultTrafficAgent('CNG_TRAFFIC', stop.dwellLane),
  };

  for (let i = 0; i < 45; i++) {
    stepTrafficSimulation([bus, trailingCng], {
      mapId: 'dhaka',
      dt: 0.05,
      simTimeSec: 2.0 + i * 0.05,
      playerX: stop.groundX - 18,
    });
  }

  assert.notEqual(
    trailingCng.lane,
    stop.dwellLane,
    'CNG behind stopped dwelling bus must weave around its blind spot into open lane'
  );
});

test('market and old-town pedestrians step toward road curb edge while keeping footpaths realistic', () => {
  // Dhaka x=75 is Old Dhaka / Chawkbazar market corridor
  const env = sampleEnvironmentAt('dhaka', 75);
  assert.ok(
    env.typology === 'market_road' || env.typology === 'old_dhaka_lane' || env.typology === 'commercial_city'
  );

  const ped: PropEntity = {
    id: 9601,
    groundX: 75,
    side: -1,
    kind: 'PEDESTRIAN',
    variant: 2,
    lateralOffset: 2.48,
    pedAnim: {
      walkSpeed: 0.45,
      walkDir: 1,
      walkPhase: 0,
      baseGroundX: 75,
      baseLateral: 2.48,
    },
  };

  let sawSpillover = false;
  for (let t = 0; t < 8; t += 0.25) {
    stepPedestrianAnimations([ped], { mapId: 'dhaka', dt: 0.05, simTimeSec: t });
    if ((ped.pedAnim?.footpathStepOffset ?? 0) < -0.1) {
      sawSpillover = true;
      assert.ok(
        (ped.lateralOffset ?? 0) < 2.48 && (ped.lateralOffset ?? 0) >= 2.05,
        `Market pedestrian edge step must stay safely off carriageway (got ${ped.lateralOffset})`
      );
    }
  }
  assert.equal(sawSpillover, true, 'Busy urban/market pedestrians should occasionally step near sidewalk curb');
});


