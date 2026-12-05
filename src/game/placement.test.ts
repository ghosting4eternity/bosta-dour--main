import assert from 'node:assert/strict';
import test from 'node:test';
import { BostaEngine, MAP_IDS } from './engine';
import { MemoryProgressAdapter } from './persistence';
import {
  classifyLateralZone,
  getRoadZoneLayoutAt,
  validateScenePlacement,
} from './placement';
import { sampleEnvironmentAt } from './worldSegments';

test('all three cities maintain strict environmental zone boundaries and zero overlaps across full cycle runs', () => {
  for (const mapId of MAP_IDS) {
    const engine = new BostaEngine({}, new MemoryProgressAdapter());
    engine.startNewRun(mapId);
    engine.invulnTimer = 60;

    // Sample across multiple districts and full cycle transitions
    const cycleTiles = engine.currentMap.cycleLengthTiles;
    for (let targetX = 30; targetX <= cycleTiles + 40; targetX += 38) {
      engine.playerX = targetX;
      engine.step(0.05);
      // Advance a few frames to verify moving carriageway headway clamping works continuously
      for (let f = 0; f < 10; f++) {
        engine.step(0.03);
      }

      const report = validateScenePlacement(
        mapId,
        engine.props,
        engine.obstacles,
        engine.landmarks,
        engine.wireSpans
      );
      assert.equal(
        report.valid,
        true,
        `${mapId} @ x=${targetX} placement violations:\n${report.violations
          .slice(0, 8)
          .map((v) => `  - [${v.entityKind}] ${v.reason}`)
          .join('\n')}`
      );
    }
  }
});

test('title preview scenes across all three cities contain zero placement violations', () => {
  for (const mapId of MAP_IDS) {
    const engine = new BostaEngine({}, new MemoryProgressAdapter());
    engine.selectTitleMap(mapId);
    for (let f = 0; f < 40; f++) {
      engine.step(0.05);
    }

    const report = validateScenePlacement(
      mapId,
      engine.props,
      engine.obstacles,
      engine.landmarks,
      engine.wireSpans
    );
    assert.equal(
      report.valid,
      true,
      `Title preview (${mapId}) violations:\n${report.violations
        .map((v) => `  - [${v.entityKind}] ${v.reason}`)
        .join('\n')}`
    );
  }
});

test('urban corridors use mixed carriageway traffic without dedicated NMV lanes and never place rickshaws or CNGs on footpaths', () => {
  for (const mapId of MAP_IDS) {
    const engine = new BostaEngine({}, new MemoryProgressAdapter());
    engine.startNewRun(mapId);
    engine.invulnTimer = 60;

    let sawRickshawTraffic = false;
    for (let targetX = 20; targetX <= engine.currentMap.cycleLengthTiles; targetX += 35) {
      engine.playerX = targetX;
      engine.step(0.05);
      const layout = getRoadZoneLayoutAt(mapId, targetX);
      assert.equal(
        layout.hasNmvLane,
        false,
        `${mapId} @ x=${targetX} must not separate NMV traffic into a dedicated rickshaw lane`
      );
      for (const p of engine.props) {
        assert.notEqual(
          p.kind,
          'RICKSHAW',
          `${mapId}: static RICKSHAW must never spawn on footpaths or side corridors`
        );
        assert.notEqual(
          p.kind,
          'CNG',
          `${mapId}: motorized CNGs must never spawn as static footpath props`
        );
      }
      for (const obs of engine.obstacles) {
        if (obs.kind === 'RICKSHAW_TRAFFIC') {
          sawRickshawTraffic = true;
          assert.ok(
            Math.abs(obs.lanePos ?? obs.lane) <= 1.38,
            `RICKSHAW_TRAFFIC must travel inside mixed carriageway lanes`
          );
        }
      }
    }
    assert.equal(sawRickshawTraffic, true, `${mapId} must spawn moving RICKSHAW_TRAFFIC on mixed carriageway`);
  }
});

test('boats only appear in water zones (waterfront_ghat or canal_crossing) and never on dry footpaths', () => {
  for (const mapId of MAP_IDS) {
    const engine = new BostaEngine({}, new MemoryProgressAdapter());
    engine.startNewRun(mapId);
    engine.invulnTimer = 60;

    for (let targetX = 10; targetX <= engine.currentMap.cycleLengthTiles; targetX += 30) {
      engine.playerX = targetX;
      engine.step(0.05);

      for (const p of engine.props) {
        if (p.kind !== 'BOAT') continue;
        assert.equal(p.zone, 'water', `${mapId}: BOAT at x=${p.groundX} must sit in water zone`);
        const env = sampleEnvironmentAt(mapId, Math.max(0, p.groundX));
        const layout = getRoadZoneLayoutAt(mapId, p.groundX);
        if (layout.profile === 'bamboo_bridge') {
          assert.equal(env.roadSurface, 'bamboo_bridge');
        } else if (layout.profile === 'haor_embankment') {
          assert.equal(env.roadSurface, 'haor_embankment');
        } else {
          assert.equal(p.side, 1, 'Urban waterfront ghat boats must stay on open river/sea embankment side');
          assert.ok(
            env.biome === 'waterfront' ||
              env.district.archTheme === 'riverfront' ||
              env.district.archTheme === 'coastal'
          );
        }
      }
    }
  }
});

test('recessed stall bays separate TEA_STALL & BILLBOARD from building walls and pedestrian footpaths', () => {
  const engine = new BostaEngine({}, new MemoryProgressAdapter());
  engine.startNewRun('dhaka');
  engine.invulnTimer = 60;
  engine.playerX = 140; // Covers Sadarghat, Old Dhaka & Motijheel
  engine.step(0.05);

  const stalls = engine.props.filter((p) => p.kind === 'TEA_STALL' || p.kind === 'BILLBOARD');
  assert.ok(stalls.length > 0, 'Dhaka corridor must spawn recessed stall bay props');

  for (const s of stalls) {
    const layout = getRoadZoneLayoutAt('dhaka', s.groundX);
    assert.equal(s.zone, 'stall_bay');
    assert.ok(
      s.lateralOffset !== undefined && s.lateralOffset >= layout.walkOuter,
      `Stall/billboard (${s.kind}) at lat=${s.lateralOffset} must stand behind footpath outer edge (${layout.walkOuter})`
    );

    const sameSlotBuilding = engine.props.find(
      (b) =>
        (b.kind === 'BUILDING' || b.kind === 'UNIVERSITY_HALL') &&
        b.side === s.side &&
        s.groundX >= b.groundX &&
        s.groundX <= b.groundX + 2.5
    );
    if (sameSlotBuilding) {
      assert.ok(
        (sameSlotBuilding.recessedSetback ?? 0) >= 0.5,
        'Building behind a stall/billboard bay must be recessed cleanly to prevent wall/awning overlap'
      );
    }
  }
});

test('Sylhet bamboo canal bridge never spawns heavy vehicles or urban asphalt potholes/manholes', () => {
  const engine = new BostaEngine({}, new MemoryProgressAdapter());
  engine.startNewRun('sylhet');
  engine.invulnTimer = 60;
  // Walk right through the canal_crossing segment (tiles 28..45)
  engine.playerX = 36;
  engine.step(0.05);

  const bridgeObstacles = engine.obstacles.filter((o) => {
    const env = sampleEnvironmentAt('sylhet', o.groundX);
    return env.roadSurface === 'bamboo_bridge';
  });

  for (const obs of bridgeObstacles) {
    assert.ok(
      obs.kind === 'BICYCLE' || obs.kind === 'RAIN_PUDDLE' || obs.kind === 'WOOD_LOG',
      `Unexpected bamboo bridge obstacle kind: ${obs.kind}`
    );
  }
});

test('same-lane moving vehicles never overtake or overlap slower vehicles ahead', () => {
  const engine = new BostaEngine({}, new MemoryProgressAdapter());
  engine.startNewRun('dhaka');
  engine.invulnTimer = 60;
  engine.obstacles = [
    {
      id: 1,
      kind: 'RICKSHAW_TRAFFIC',
      groundX: 20,
      lane: 0,
      footprintX: 0.92,
      height: 88,
      caption: 'Slow rickshaw',
      hit: false,
      vx: -0.74,
    },
    {
      id: 2,
      kind: 'BUS',
      groundX: 22.0,
      lane: 0,
      footprintX: 1.5,
      height: 145,
      caption: 'Fast bus behind',
      hit: false,
      vx: -2.2,
    },
  ];

  for (let i = 0; i < 60; i++) {
    engine.step(0.03);
    const r = engine.obstacles.find((o) => o.id === 1);
    const b = engine.obstacles.find((o) => o.id === 2);
    if (r && b) {
      const gap = b.groundX - r.groundX;
      const minAllowed = (r.footprintX + b.footprintX) * 0.5 + 0.2;
      assert.ok(gap >= minAllowed, `Same-lane vehicles overlapped: gap=${gap.toFixed(3)} < ${minAllowed}`);
    }
  }
});

test('classifyLateralZone distinguishes mixed carriageway, curb, shoulder, footpath, shop_frontage, stall_bay, building_zone, and water', () => {
  const urban = getRoadZoneLayoutAt('dhaka', 110); // Motijheel
  assert.equal(urban.hasNmvLane, false);
  assert.equal(classifyLateralZone(urban, 0.0, 'shopfront'), 'carriageway');
  assert.equal(classifyLateralZone(urban, 1.58, 'shopfront'), 'curb');
  assert.equal(classifyLateralZone(urban, 1.84, 'shopfront'), 'shoulder');
  assert.equal(classifyLateralZone(urban, 2.48, 'shopfront'), 'footpath');
  assert.equal(classifyLateralZone(urban, 3.22, 'shopfront'), 'shop_frontage');
  assert.equal(classifyLateralZone(urban, 3.22, 'stall_bay'), 'stall_bay');
  assert.equal(classifyLateralZone(urban, 3.6, 'shopfront'), 'building_zone');

  const waterfront = getRoadZoneLayoutAt('chattogram', 10); // Patenga
  assert.equal(classifyLateralZone(waterfront, 4.13, 'waterfront_ghat', 'BOAT'), 'water');
});
