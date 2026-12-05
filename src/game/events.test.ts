import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_RANDOM_EVENT_TYPES,
  ControlledEventDirector,
  hasPassableEscapeRoute,
  pickEligibleEventTypes,
} from './events';
import { getBusStopAt, getIntersectionAt } from './roadNetwork';
import type { LaneIndex, ObstacleEntity } from './types';
import { sampleEnvironmentAt } from './worldSegments';

function makeSeededRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

test('all 9 controlled random event types are reachable under authentic Bangladeshi road contexts', () => {
  const reachable = new Set<string>();
  const rng = makeSeededRng(7);

  const scenarios = [
    { mapId: 'dhaka' as const, x: 75, kappa: 0.025 }, // Old Dhaka market/curved
    { mapId: 'dhaka' as const, x: 127, kappa: -0.025 }, // Motijheel junction + bus stop
    { mapId: 'dhaka' as const, x: 325, kappa: 0.022 }, // Farmgate commercial/flyover
    { mapId: 'sylhet' as const, x: 32, kappa: 0.02 }, // Bamboo canal crossing
    { mapId: 'sylhet' as const, x: 230, kappa: 0.02 }, // Paddy/rural
    { mapId: 'sylhet' as const, x: 288, kappa: 0.018 }, // Rainy village
    { mapId: 'chattogram' as const, x: 140, kappa: -0.03 }, // Tigerpass curved arterial
  ];

  for (const sc of scenarios) {
    const env = sampleEnvironmentAt(sc.mapId, sc.x);
    const eligible = pickEligibleEventTypes({
      mapId: sc.mapId,
      playerX: sc.x,
      simTimeSec: 12,
      env,
      curvatureKappa: sc.kappa,
      nearIntersection: getIntersectionAt(sc.mapId, sc.x, 4.5),
      nearBusStop: getBusStopAt(sc.mapId, sc.x, 5.5),
      activeBranch: null,
      obstacles: [],
      nextRandom: rng,
      allocId: () => 1,
      language: 'en',
      isNearLandmark: () => false,
    });
    for (const t of eligible) reachable.add(t);
  }

  for (const eventType of ALL_RANDOM_EVENT_TYPES) {
    assert.ok(reachable.has(eventType), `Event type "${eventType}" must be reachable`);
  }
});

test('ControlledEventDirector enforces warmup, cooldowns, and strict 3-lane passability across 500 simulation steps', () => {
  const director = new ControlledEventDirector();
  const rng = makeSeededRng(101);
  let nextId = 1;
  const obstacles: ObstacleEntity[] = [];

  // Warmup check: nothing spawns before playerX >= 22
  const warmupOut = director.step(1.0, {
    mapId: 'dhaka',
    playerX: 12,
    simTimeSec: 2,
    env: sampleEnvironmentAt('dhaka', 12),
    curvatureKappa: 0.02,
    nearIntersection: null,
    nearBusStop: null,
    activeBranch: null,
    obstacles,
    nextRandom: rng,
    allocId: () => nextId++,
    language: 'en',
    isNearLandmark: () => false,
  });
  assert.equal(warmupOut, null, 'Events must wait past initial warmup tiles');

  // Pre-block 2 lanes around x=90 to test passability guard
  obstacles.push(
    {
      id: 9001,
      kind: 'BUS',
      groundX: 90,
      lane: -1,
      lanePos: -1,
      footprintX: 1.5,
      height: 145,
      caption: 'Bus',
      hit: false,
      vx: 0,
    },
    {
      id: 9002,
      kind: 'TRUCK',
      groundX: 90.5,
      lane: 0,
      lanePos: 0,
      footprintX: 1.45,
      height: 140,
      caption: 'Truck',
      hit: false,
      vx: 0,
    }
  );
  assert.equal(
    hasPassableEscapeRoute(obstacles, 90, { lane: 1, groundX: 90.2, footprintX: 0.9 }),
    false,
    'Must reject spawning a 3rd lane blocker where two lanes are already blocked'
  );
  assert.equal(
    hasPassableEscapeRoute(obstacles, 90, { lane: -1 as LaneIndex, groundX: 90.2, footprintX: 0.9 }),
    true
  );

  // Stress test 500 steps along Dhaka corridor
  let triggerCount = 0;
  let lastTriggerTime = -999;
  for (let i = 0; i < 500; i++) {
    const px = 25 + i * 0.85;
    const simTimeSec = i * 0.25;
    const out = director.step(0.25, {
      mapId: 'dhaka',
      playerX: px,
      simTimeSec,
      env: sampleEnvironmentAt('dhaka', px),
      curvatureKappa: Math.sin(px * 0.05) * 0.028,
      nearIntersection: getIntersectionAt('dhaka', px + 20, 4.5),
      nearBusStop: getBusStopAt('dhaka', px + 20, 5.5),
      activeBranch: null,
      obstacles,
      nextRandom: rng,
      allocId: () => nextId++,
      language: 'en',
      isNearLandmark: () => false,
    });

    if (out) {
      triggerCount++;
      assert.ok(
        simTimeSec - lastTriggerTime >= 3.5,
        `Cooldown violated: Δt=${(simTimeSec - lastTriggerTime).toFixed(2)}s`
      );
      lastTriggerTime = simTimeSec;
      obstacles.push(out.spawnedObstacle);
      assert.equal(
        hasPassableEscapeRoute(obstacles, out.spawnedObstacle.groundX),
        true,
        `Spawned event ${out.type} created an impassable 3-lane blockade!`
      );
    }

    // Cull behind
    while (obstacles.length > 0 && obstacles[0].groundX < px - 5) {
      obstacles.shift();
    }
  }

  assert.ok(triggerCount >= 8, `Expected multiple dynamic events during 500-step stress run, got ${triggerCount}`);
});

test('hasPassableEscapeRoute rejects overlapping ground jump + overhead barrier traps in same lane', () => {
  const obstacles: ObstacleEntity[] = [
    {
      id: 9101,
      kind: 'BUS',
      groundX: 60,
      lane: -1,
      lanePos: -1,
      footprintX: 1.5,
      height: 145,
      caption: 'Bus',
      hit: false,
      vx: 0,
    },
    {
      id: 9102,
      kind: 'TRUCK',
      groundX: 60,
      lane: 0,
      lanePos: 0,
      footprintX: 1.45,
      height: 140,
      caption: 'Truck',
      hit: false,
      vx: 0,
    },
    {
      id: 9103,
      kind: 'POTHOLE',
      groundX: 60,
      lane: 1,
      lanePos: 1,
      footprintX: 0.72,
      height: 18,
      counterAction: 'jump',
      caption: 'Pothole',
      hit: false,
      vx: 0,
    },
  ];
  // Candidate overhead barrier in lane 1 at same groundX overlaps POTHOLE -> unsafe!
  const safe = hasPassableEscapeRoute(obstacles, 60, {
    lane: 1,
    groundX: 60.4,
    footprintX: 0.95,
    minHeight: 62,
  });
  assert.equal(safe, false, 'Must reject overhead barrier overlapping a ground jump hazard on same tile');
});

test('Reflex Rush chaotic events (tesla_moment, footpath_invasion, bus_departure, pedestrian_dart) trigger safely with passable escape routes', () => {
  const newEvents = [
    'tesla_moment',
    'footpath_invasion',
    'bus_departure',
    'pedestrian_dart',
  ] as const;
  for (const evt of newEvents) {
    assert.ok(
      ALL_RANDOM_EVENT_TYPES.includes(evt),
      `ALL_RANDOM_EVENT_TYPES must include ${evt}`
    );
  }

  // Footpath invasion bike at lanePos -1.62 further than 3.2 tiles from a slice must not falsely block carriageway passability
  const obstacles: ObstacleEntity[] = [
    {
      id: 9701,
      kind: 'BUS',
      groundX: 120,
      lane: 0,
      lanePos: 0,
      footprintX: 1.5,
      height: 145,
      caption: 'Bus',
      hit: false,
      vx: 0,
    },
    {
      id: 9702,
      kind: 'CAR',
      groundX: 120,
      lane: 1,
      lanePos: 1,
      footprintX: 1.15,
      height: 82,
      caption: 'Car',
      hit: false,
      vx: 0,
    },
    {
      id: 9703,
      kind: 'MOTORCYCLE',
      groundX: 128, // 8 tiles away on footpath shoulder
      lane: -1,
      lanePos: -1.62,
      footprintX: 0.72,
      height: 62,
      caption: 'Footpath Moto',
      hit: false,
      vx: -1.6,
      traffic: {
        desiredSpeed: 3.3,
        maxAccel: 3.0,
        comfortableDecel: 3.2,
        minGap: 0.5,
        timeHeadway: 0.55,
        canWeave: true,
        targetLane: -1,
        footpathRider: true,
        footpathSide: -1,
      },
    },
  ];
  assert.equal(
    hasPassableEscapeRoute(obstacles, 120),
    true,
    'Carriageway lane -1 must still be treated as passable while footpath bike is 8 tiles away on shoulder'
  );
});

