import assert from 'node:assert/strict';
import test from 'node:test';
import { ASSET_PATHS, getPlayerCharacterImage } from './assets';
import { COSMETIC_CATALOG } from './cosmetics';
import {
  BostaEngine,
  DHAKA_LANDMARK_GATES,
  getPermanentShopForSlot,
  getTotalHistoricalCatalogCount,
  HIGH_HOP_VZ,
  HISTORICAL_COIN_GOLD_AWARD,
  LandmarkGate,
  MAP_IDS,
  POWERUP_DURATION_SEC,
} from './engine';
import { CITY_COPY, COSMETIC_EN_COPY } from './i18n';
import {
  ARROW_KEYCAPS,
  CITY_RALLY_META,
  CITY_SELECT_ORDER,
  classifyTutorialSwipe,
  getCitySelectionStats,
  KEYBOARD_MAIN_ROWS,
  MANUAL_CONTROLS,
  MOBILE_GESTURES,
  resolveManualControlByCode,
  resolveManualInputLayout,
  SPACE_KEYCAP,
} from './manualSpec';
import { groundDepth, toScreen } from './iso';
import { MAPS } from './maps';
import { MemoryProgressAdapter, PLATINUM_DISTANCE_THRESHOLD_M } from './persistence';
import { computeDepthVisibility, PLAYER_CAM_OFFSET_X } from './perspective';
import { getRoadZoneLayoutAt, resolveSlotArrangementRole } from './placement';
import { isSpanCrossingIntersectionBuildingGap } from './roadNetwork';
import { getAllConfiguredShopNames } from './shops';
import {
  fitSignboardFontSize,
  getBakedSignboardTexture,
  getBakedTeaStallTexture,
  SIGN_INNER_MAX_WIDTH,
  SIGN_MAX_FONT_PX,
  SIGN_MIN_FONT_PX,
} from './signboardCache';
import {
  CHILDHOOD_STORIES,
  getChildhoodStory,
  getEnvironmentalMomentNote,
} from './stories';
import {
  BUILDING_WALL_LATERAL_FACTOR,
  clipWireSegmentToNearPlane,
  POLE_LATERAL_FACTOR,
  WIRE_NEAR_PLANE_X,
} from './wireNetwork';
import {
  CHATTOGRAM_DISTRICTS,
  DHAKA_DISTRICTS,
  getDistrictInfrastructureProfile,
  sampleEnvironmentAt,
  sampleRouteBiomeAt,
  SYLHET_DISTRICTS,
} from './worldSegments';

test('toScreen matches oblique 2:1 projection formula', () => {
  const p = toScreen(2, 1, 10);
  assert.equal(p.x, 64);
  assert.equal(p.y, 86);
  assert.ok(groundDepth(3, 0) > groundDepth(2, 0));
});

test('auto-hop keeps running without input and survives opening tiles', () => {
  const engine = new BostaEngine();
  engine.startNewRun('dhaka');
  assert.equal(engine.phase, 'playing');

  let maxZ = 0;
  for (let i = 0; i < 60; i++) {
    engine.step(1 / 60);
    maxZ = Math.max(maxZ, engine.z);
  }
  assert.ok(maxZ > 30, 'Player must auto-hop into the air');
  assert.ok(engine.playerX > 4, 'Player advances along groundX');
  assert.equal(engine.playerState, 'HOP', 'Survives opening second with zero input');
});

test('high hop clears open manhole while ground collision triggers DEAD', () => {
  const engine = new BostaEngine();
  engine.startNewRun('dhaka');
  engine.obstacles = [
    {
      id: 99,
      kind: 'MANHOLE',
      groundX: 5,
      lane: 0,
      footprintX: 0.62,
      height: 44,
      caption: 'Open manholes: a real danger on our roads.',
      hit: false,
      vx: 0,
    },
  ];
  engine.playerX = 5;
  engine.lane = 0;
  engine.lanePos = 0;
  engine.z = 70;
  engine.vz = HIGH_HOP_VZ * 0.2;
  engine.step(0.016);
  assert.equal(engine.playerState, 'HOP', 'High hop above obstacle.height clears manhole');

  engine.lastCheckpointX = 2;
  engine.coins = 20;
  engine.z = 5;
  engine.vz = 10;
  engine.step(0.016);
  assert.equal(engine.playerState, 'DEAD');
  assert.ok(engine.caption?.text.includes('Open manholes'));

  for (let i = 0; i < 40; i++) {
    engine.step(0.02);
  }
  assert.equal(engine.phase, 'revive');
  assert.equal(engine.canRevive(), true);
  assert.equal(engine.performRevive(), true);
  assert.equal(engine.phase, 'playing');
  assert.equal(engine.coins, 10);
  assert.equal(engine.revivesUsed, 1);
});

test('pothole triggers stumble and speed recovers over time', () => {
  const engine = new BostaEngine();
  engine.startNewRun('dhaka');
  engine.coins = 12;
  engine.obstacles = [
    {
      id: 101,
      kind: 'POTHOLE',
      groundX: 4,
      lane: 0,
      footprintX: 0.56,
      height: 18,
      caption: 'Pothole!',
      hit: false,
      vx: 0,
    },
  ];
  engine.playerX = 4;
  engine.z = 2;
  engine.step(0.016);
  assert.equal(engine.playerState, 'STUMBLE');
  assert.equal(engine.speedMult, 0.6);
  assert.equal(engine.coins, 7);

  for (let i = 0; i < 100; i++) {
    engine.step(0.03);
  }
  assert.equal(engine.playerState, 'HOP');
  assert.equal(engine.speedMult, 1);
});

test('landmarks award gold and all three maps cover every required neighborhood endlessly without inter-city transitions', () => {
  assert.deepEqual(Object.keys(MAPS).sort(), ['chattogram', 'dhaka', 'sylhet']);

  // Dhaka 9 districts
  assert.equal(sampleEnvironmentAt('dhaka', 10).district.name, 'Sadarghat');
  assert.equal(sampleEnvironmentAt('dhaka', 75).district.name, 'Old Dhaka');
  assert.equal(sampleEnvironmentAt('dhaka', 125).district.name, 'Motijheel');
  assert.equal(sampleEnvironmentAt('dhaka', 175).district.name, 'Shahbagh');
  assert.equal(sampleEnvironmentAt('dhaka', 225).district.name, 'Dhaka University');
  assert.equal(sampleEnvironmentAt('dhaka', 275).district.name, 'Dhanmondi');
  assert.equal(sampleEnvironmentAt('dhaka', 325).district.name, 'Farmgate');
  assert.equal(sampleEnvironmentAt('dhaka', 375).district.name, 'Mirpur');
  assert.equal(sampleEnvironmentAt('dhaka', 425).district.name, 'Uttara');
  // Endless loop stays inside Dhaka
  assert.equal(sampleEnvironmentAt('dhaka', 460).district.name, 'Sadarghat');

  // Chattagram 6 districts
  assert.equal(sampleEnvironmentAt('chattogram', 10).district.name, 'Patenga');
  assert.equal(sampleEnvironmentAt('chattogram', 65).district.name, 'Chattogram Port Area');
  assert.equal(sampleEnvironmentAt('chattogram', 115).district.name, 'Agrabad');
  assert.equal(sampleEnvironmentAt('chattogram', 165).district.name, 'New Market');
  assert.equal(sampleEnvironmentAt('chattogram', 215).district.name, 'GEC Circle');
  assert.equal(sampleEnvironmentAt('chattogram', 265).district.name, "Foy's Lake");
  assert.equal(sampleEnvironmentAt('chattogram', 310).district.name, 'Patenga');

  // Sylhet 6 districts covering all 7 locations
  assert.equal(sampleEnvironmentAt('sylhet', 10).district.name, 'Surma Riverfront');
  assert.equal(sampleEnvironmentAt('sylhet', 65).district.name, "Keane Bridge & Ali Amjad's Clock");
  assert.equal(sampleEnvironmentAt('sylhet', 115).district.name, 'Bandar Bazar');
  assert.equal(sampleEnvironmentAt('sylhet', 165).district.name, 'Zindabazar');
  assert.equal(sampleEnvironmentAt('sylhet', 215).district.name, 'Amberkhana');
  assert.equal(sampleEnvironmentAt('sylhet', 265).district.name, 'SUST & Tea Surroundings');
  assert.equal(sampleEnvironmentAt('sylhet', 310).district.name, 'Surma Riverfront');

  // Map stays locked during an active endless run past cycleLengthTiles
  const engine = new BostaEngine();
  engine.startNewRun('chattogram');
  assert.equal(engine.isMapLocked(), true);
  assert.equal(engine.lockedMapId, 'chattogram');
  assert.equal(engine.selectTitleMap('sylhet'), false);
  engine.setupMap('dhaka', false);
  assert.equal(engine.currentMap.id, 'chattogram', 'Cannot switch cities mid-run');

  engine.invulnTimer = 20;
  engine.playerX = 305; // Past Chattagram 300-tile cycle
  engine.step(0.016);
  assert.equal(engine.phase, 'playing');
  assert.equal(engine.currentMap.id, 'chattogram', 'Endless run stays inside Chattagram');
  assert.equal(engine.currentDistrict.name, 'Patenga');

  engine.returnToTitle();
  assert.equal(engine.isMapLocked(), false);
  assert.equal(engine.selectTitleMap('sylhet'), true);
  assert.equal(engine.currentMap.id, 'sylhet');
});

test('extended endless runs keep entities bounded and culls behind-camera entities cleanly', () => {
  for (const mapId of ['dhaka', 'chattogram', 'sylhet'] as const) {
    const engine = new BostaEngine();
    engine.startNewRun(mapId);
    engine.invulnTimer = 20;
    for (let i = 0; i < 120; i++) {
      engine.step(0.05);
    }
    assert.equal(engine.phase, 'playing');
    assert.equal(engine.currentMap.id, mapId);
    assert.ok(engine.props.length < 220, 'Props stay bounded via culling');
    assert.ok(engine.obstacles.length < 40, 'Obstacles stay bounded via culling');
  }
});

test('distance fog keeps vehicles and hazards crisp in reaction zone while fading distant scenery', () => {
  const nearBus = computeDepthVisibility(6, 'vehicle');
  const nearHole = computeDepthVisibility(5, 'hazard');
  const farBuilding = computeDepthVisibility(29, 'scenery');
  assert.equal(nearBus.alpha, 1);
  assert.equal(nearHole.alpha, 1);
  assert.ok(farBuilding.fogMix > 0.65, 'Distant scenery blends smoothly into horizon fog');
  assert.ok(farBuilding.alpha < 0.65, 'Distant scenery fades smoothly before horizon exit');
});

test('Dhaka LandmarkGate classes trigger toast and gold award once upon passing Ahsan Manjil and Lalbagh Fort', () => {
  const ahsanDef = DHAKA_LANDMARK_GATES.find((g) => g.id === 'ahsan_manjil');
  const lalbaghDef = DHAKA_LANDMARK_GATES.find((g) => g.id === 'lalbagh_fort');
  const curzonDef = DHAKA_LANDMARK_GATES.find((g) => g.id === 'curzon_hall');
  assert.ok(ahsanDef, 'Ahsan Manjil gate data must exist in Dhaka map data');
  assert.ok(lalbaghDef, 'Lalbagh Fort gate data must exist in Dhaka map data');
  assert.ok(curzonDef, 'Curzon Hall gate data must exist in Dhaka map data');
  assert.equal(ahsanDef.checkpointId, 'cp_dhaka_ahsan_manjil');
  assert.equal(lalbaghDef.checkpointId, 'cp_dhaka_lalbagh_fort');
  assert.equal(ahsanDef.groundCoordinates.groundX, 52);
  assert.equal(lalbaghDef.groundCoordinates.groundX, 92);
  assert.equal(curzonDef.groundCoordinates.groundX, 235);
  assert.equal(ahsanDef.goldAwardStatus, 'pending');
  assert.equal(lalbaghDef.goldAwardStatus, 'pending');

  assert.throws(() => new LandmarkGate({ ...ahsanDef, history: '   ' }), /history one-liner/);

  const ahsanGate = new LandmarkGate(ahsanDef);
  assert.equal(ahsanGate.goldAwardStatus, 'pending');
  assert.equal(ahsanGate.tryPass(ahsanDef.groundX - 1), null, 'Does not trigger before gate coordinate');
  const firstPass = ahsanGate.tryPass(ahsanDef.groundX);
  assert.ok(firstPass, 'Triggers upon reaching Ahsan Manjil coordinate');
  assert.equal(firstPass.goldAwarded, 1);
  assert.equal(firstPass.goldAwardStatus, 'awarded');
  assert.equal(ahsanGate.goldAwardStatus, 'awarded');
  assert.equal(firstPass.checkpointId, 'cp_dhaka_ahsan_manjil');
  assert.ok(firstPass.toast.name.includes('Ahsan Manjil'));
  assert.equal(ahsanGate.tryPass(ahsanDef.groundX + 5), null, 'Idempotent after first pass');

  let landmarkEvents = 0;
  const engine = new BostaEngine({
    onLandmark: () => {
      landmarkEvents += 1;
    },
  });
  engine.startNewRun('dhaka');
  engine.invulnTimer = 5;

  // Pass Ahsan Manjil (Sadarghat)
  engine.playerX = ahsanDef.groundX + 0.1;
  engine.step(0.016);
  assert.equal(engine.gold, 1);
  assert.equal(engine.lastCheckpointId, 'cp_dhaka_ahsan_manjil');
  assert.equal(engine.lastCheckpointName, 'Ahsan Manjil');
  assert.ok(engine.triggeredCheckpointIds.includes('cp_dhaka_ahsan_manjil'));
  assert.ok(engine.landmarkToast?.name.includes('Ahsan Manjil'));
  assert.equal(engine.landmarkToast?.badge, '+1 Gold · Checkpoint Saved');

  // Pass Lalbagh Fort (Old Dhaka)
  engine.playerX = lalbaghDef.groundX + 0.1;
  engine.step(0.016);
  assert.equal(engine.gold, 2);
  assert.equal(engine.lastCheckpointId, 'cp_dhaka_lalbagh_fort');
  assert.equal(engine.lastCheckpointName, 'Lalbagh Fort');

  // Pass Curzon Hall (Dhaka University)
  engine.playerX = curzonDef.groundX + 0.1;
  engine.step(0.016);
  assert.equal(engine.gold, 3);
  assert.equal(landmarkEvents, 3);
});

test('character asset path points to uploaded Bosta Kid sprite and falls back safely in headless Node', () => {
  assert.equal(ASSET_PATHS.playerCharacter, './assets/aistudio/image_7259759b.png');
  assert.equal(getPlayerCharacterImage(), null);
});

test('buildings never fade or receive distance fog and stay continuously populated until exiting behind camera', () => {
  for (const relX of [0.35, 1.0, 12.0, 25.0, 38.0]) {
    const vis = computeDepthVisibility(relX, 'building');
    assert.equal(vis.alpha, 1, `Building at relX=${relX} must stay 100% opaque`);
    assert.equal(vis.fogMix, 0, `Building at relX=${relX} must have zero fog`);
  }

  const engine = new BostaEngine();
  engine.startNewRun('dhaka');
  engine.invulnTimer = 20;

  for (let tick = 0; tick < 240; tick++) {
    engine.step(0.05);
    const cameraX = engine.playerX - PLAYER_CAM_OFFSET_X;
    const buildings = engine.props.filter(
      (p) => p.kind === 'BUILDING' || p.kind === 'UNIVERSITY_HALL'
    );

    for (const side of [-1, 1] as const) {
      const sideBuildings = buildings
        .filter((b) => b.side === side)
        .sort((a, b) => a.groundX - b.groundX);
      assert.ok(sideBuildings.length >= 12, `Side ${side} must have continuous buildings`);
      let headValid = sideBuildings[0].groundX <= cameraX + 0.35;
      if (!headValid) {
        headValid = true;
        for (
          let checkGx = sideBuildings[0].groundX - 2.5;
          checkGx >= Math.max(0, cameraX - 0.1);
          checkGx -= 2.5
        ) {
          const checkSlot = Math.floor(checkGx / 2.5);
          const checkEnv = sampleEnvironmentAt('dhaka', Math.max(0, checkGx));
          const isGhat =
            side === 1 &&
            resolveSlotArrangementRole(
              'dhaka',
              checkSlot,
              side,
              checkEnv.biome,
              checkEnv.district.archTheme,
              false
            ) === 'waterfront_ghat';
          const isInter = isSpanCrossingIntersectionBuildingGap(
            'dhaka',
            checkGx,
            checkGx + 2.4,
            side
          );
          if (!isGhat && !isInter) {
            headValid = false;
            break;
          }
        }
      }
      assert.ok(
        headValid,
        'Oldest building starts at or behind camera near plane (or immediately after an open waterfront_ghat or intersection arm) so no building pops off while visible'
      );
      const tailX = sideBuildings[sideBuildings.length - 1].groundX;
      let tailValid = tailX >= engine.playerX + 38;
      if (!tailValid) {
        tailValid = true;
        for (let checkGx = tailX + 2.5; checkGx <= engine.playerX + 38.1; checkGx += 2.5) {
          const checkSlot = Math.floor(checkGx / 2.5);
          const checkEnv = sampleEnvironmentAt('dhaka', Math.max(0, checkGx));
          const isGhat =
            side === 1 &&
            resolveSlotArrangementRole(
              'dhaka',
              checkSlot,
              side,
              checkEnv.biome,
              checkEnv.district.archTheme,
              false
            ) === 'waterfront_ghat';
          const isInter = isSpanCrossingIntersectionBuildingGap(
            'dhaka',
            checkGx,
            checkGx + 2.4,
            side
          );
          if (!isGhat && !isInter) {
            tailValid = false;
            break;
          }
        }
      }
      assert.ok(tailValid, 'Buildings spawn continuously far ahead of player');
      for (let i = 1; i < sideBuildings.length; i++) {
        const diff = sideBuildings[i].groundX - sideBuildings[i - 1].groundX;
        if (diff === 2.5) continue;
        let allSkippedAllowed = diff > 2.5 && diff % 2.5 === 0;
        for (
          let skippedGx = sideBuildings[i - 1].groundX + 2.5;
          skippedGx < sideBuildings[i].groundX - 0.1;
          skippedGx += 2.5
        ) {
          const skippedSlot = Math.floor(skippedGx / 2.5);
          const skippedEnv = sampleEnvironmentAt('dhaka', Math.max(0, skippedGx));
          const isGhatOpening =
            side === 1 &&
            resolveSlotArrangementRole(
              'dhaka',
              skippedSlot,
              side,
              skippedEnv.biome,
              skippedEnv.district.archTheme,
              false
            ) === 'waterfront_ghat';
          const isIntersectionOpening = isSpanCrossingIntersectionBuildingGap(
            'dhaka',
            skippedGx,
            skippedGx + 2.4,
            side
          );
          if (!isGhatOpening && !isIntersectionOpening) {
            allSkippedAllowed = false;
            break;
          }
        }
        assert.ok(
          allSkippedAllowed,
          `Buildings on side ${side} must maintain 2.5-tile spacing except at open waterfront_ghat slips or intersection side-street arms (got diff=${diff} after x=${sideBuildings[i - 1].groundX})`
        );
      }
    }
  }
});

test('creative shop catalogue spans Dhaka, Chattagram, and Sylhet by location and businessType with permanent identities and distinct architecture', () => {
  const allShops = getAllConfiguredShopNames();
  const names = new Set(allShops.map((s) => s.nameBn));

  const creativeMustInclude = [
    'চায়ের চৌকাঠ',
    'শেষ বিকেলের চা',
    'আড্ডাবাজ চা ঘর',
    'কড়াই কাহিনি',
    'ধোঁয়া ওঠা টি কর্নার',
    'ক্ষুধার রাজ্য',
    'চায়ের বিরতি',
    'ভোজনবিলাস',
    'অক্ষরবাড়ি',
    'পাতার ঘ্রাণ',
    'বইপোকা',
    'কাগজের নৌকা',
    'পাড়ার পসরা',
    'নিত্যদিন',
    'আপন বাজার',
    'রঙিন সম্ভার',
    'ঝটপট বাজার',
    'মায়ের দোয়া হোটেল',
    'ভাই ভাই স্টোর',
    'বিসমিল্লাহ টি স্টল',
    'নিউ ঢাকা ফার্মেসি',
    'জনতা হোটেল',
    'বন্ধন সুইটমিট',
    'সাদিয়া ফ্যাশন',
    'মদিনা ট্রেডার্স',
    'রহমান অটো সার্ভিস',
  ];

  for (const name of creativeMustInclude) {
    assert.ok(names.has(name), `Shop catalogue must include "${name}"`);
  }

  for (const s of allShops) {
    assert.ok(s.shopId.length > 0);
    assert.ok(s.businessType.length > 0);
    assert.ok(!s.nameBn.includes('জেনারেল শপ') && !s.nameBn.includes('নিউ স্টোর'));
  }

  // Distinct city roof styles
  const sylhetSurma = getPermanentShopForSlot('sylhet', 1, -1);
  const ctgPatenga = getPermanentShopForSlot('chattogram', 1, -1);
  assert.equal(sylhetSurma.appearance.roofStyle, 'pitched_gable');
  assert.equal(ctgPatenga.appearance.roofStyle, 'coastal_sloped');

  // Verify permanent identity at fixed coordinates across restarts & lane switches
  const engineA = new BostaEngine();
  engineA.startNewRun('dhaka');
  const shopAtSlot2LeftA = engineA.props.find(
    (p) => (p.kind === 'BUILDING' || p.kind === 'UNIVERSITY_HALL') && p.side === -1 && p.groundX === 5
  )?.shop;
  assert.ok(shopAtSlot2LeftA);
  assert.equal(getBakedSignboardTexture(shopAtSlot2LeftA), null); // safe Node fallback
  assert.equal(getBakedTeaStallTexture(), null);

  // Verify signboard font fitting maximizes legibility without overflowing inner plate width
  const shortPx = fitSignboardFontSize('বইপোকা', (px) => 'বইপোকা'.length * px * 0.55);
  const longName = 'জিন্দাবাজার পালকি মিষ্টান্ন';
  const longPx = fitSignboardFontSize(longName, (px) => longName.length * px * 0.55);
  assert.equal(shortPx, SIGN_MAX_FONT_PX);
  assert.ok(longPx >= SIGN_MIN_FONT_PX && longPx < SIGN_MAX_FONT_PX);
  assert.ok(longName.length * longPx * 0.55 <= SIGN_INNER_MAX_WIDTH);

  engineA.requestLaneSwitch(1);
  engineA.step(0.05);
  engineA.requestLaneSwitch(-1);

  const engineB = new BostaEngine();
  engineB.startNewRun('dhaka');
  const shopAtSlot2LeftB = engineB.props.find(
    (p) => (p.kind === 'BUILDING' || p.kind === 'UNIVERSITY_HALL') && p.side === -1 && p.groundX === 5
  )?.shop;

  assert.deepEqual(shopAtSlot2LeftA, shopAtSlot2LeftB);
  assert.deepEqual(shopAtSlot2LeftA, getPermanentShopForSlot('dhaka', 2, -1));
});

test('trees sit in curb-side planting pits at building seams clear of pedestrian footpaths and poles, while Dhaka wiring reflects neighborhood density', () => {
  const engine = new BostaEngine({}, new MemoryProgressAdapter());
  engine.startNewRun('dhaka');

  const treeKinds = new Set([
    'COCONUT_TREE',
    'PALM_TREE',
    'BANYAN_TREE',
    'MANGO_TREE',
    'TEA_SHADE_TREE',
  ]);
  const trees = engine.props.filter((p) => treeKinds.has(p.kind));
  const poles = engine.props.filter((p) => p.kind === 'POLE');

  assert.ok(trees.length > 0, 'Dhaka corridor must spawn roadside trees');
  for (const t of trees) {
    const layout = getRoadZoneLayoutAt('dhaka', t.groundX);
    assert.ok(
      t.lateralOffset !== undefined &&
        Math.abs(t.lateralOffset - layout.treeLateralFactor) < 0.05,
      `Tree ${t.kind} lateralOffset=${t.lateralOffset} must stay in shoulder curb pit (${layout.treeLateralFactor}), clear of mid-footpath`
    );
    assert.equal(t.zone, 'shoulder', 'Urban Dhaka trees stay in the shoulder zone');
    assert.equal(t.hasTreePit, true, 'Urban Dhaka trees sit inside brick curb tree pits');
    const poleConflict = poles.some(
      (p) => p.side === t.side && Math.abs(p.groundX - t.groundX) < 0.35
    );
    assert.equal(poleConflict, false, 'Trees must never overlap utility poles');
  }

  // Dhaka neighborhood wiring contrasts
  const oldDhaka = DHAKA_DISTRICTS.find((d) => d.id === 'dhaka_old_dhaka')!;
  const motijheel = DHAKA_DISTRICTS.find((d) => d.id === 'dhaka_motijheel')!;
  const uttara = DHAKA_DISTRICTS.find((d) => d.id === 'dhaka_uttara')!;
  const sylhetTea = SYLHET_DISTRICTS.find((d) => d.id === 'syl_sust')!;
  const ctgPort = CHATTOGRAM_DISTRICTS.find((d) => d.id === 'ctg_port')!;

  const oldInfra = getDistrictInfrastructureProfile('dhaka', oldDhaka);
  const motInfra = getDistrictInfrastructureProfile('dhaka', motijheel);
  const uttInfra = getDistrictInfrastructureProfile('dhaka', uttara);
  const sylInfra = getDistrictInfrastructureProfile('sylhet', sylhetTea);
  const ctgInfra = getDistrictInfrastructureProfile('chattogram', ctgPort);

  assert.equal(oldInfra.strandCount, 5);
  assert.equal(oldInfra.hasCrossStreetSpans, true);
  assert.equal(oldInfra.hasCoiledTelecomBundles, true);
  assert.equal(oldInfra.hasTransformers, true);
  assert.equal(oldInfra.allowRoadsideTrees, false);

  assert.equal(motInfra.strandCount, 4);
  assert.equal(uttInfra.strandCount, 2);
  assert.equal(uttInfra.hasCrossStreetSpans, false);
  assert.equal(uttInfra.hasCoiledTelecomBundles, false);

  assert.equal(sylInfra.strandCount, 1);
  assert.equal(sylInfra.hasCrossStreetSpans, false);
  assert.equal(sylInfra.hasTransformers, false);
  assert.equal(ctgInfra.hasTransformers, true);
});

test('four coin types work accurately: 2X doubles General only, Magnet pulls General smoothly without pulling Historical, and Historical awards Gold once', () => {
  const storage = new MemoryProgressAdapter();
  let doubleEvents = 0;
  let magnetEvents = 0;
  let historicalEvents = 0;
  const engine = new BostaEngine(
    {
      onDouble2X: () => {
        doubleEvents += 1;
      },
      onMagnet: () => {
        magnetEvents += 1;
      },
      onHistoricalCoin: () => {
        historicalEvents += 1;
      },
    },
    storage
  );
  engine.startNewRun('dhaka');
  engine.invulnTimer = 20;
  assert.equal(getTotalHistoricalCatalogCount(), 11);

  // Inject deterministic coin test set ahead of player
  engine.coinItems = [
    { id: 1001, kind: 'DOUBLE_2X', groundX: 3.0, lane: 0, z: 18, collected: false },
    { id: 1002, kind: 'GENERAL', groundX: 4.5, lane: 0, z: 16, collected: false },
    { id: 1003, kind: 'MAGNET', groundX: 6.0, lane: 0, z: 18, collected: false },
    { id: 1004, kind: 'GENERAL', groundX: 11.0, lane: 1, z: 14, collected: false },
    {
      id: 1005,
      kind: 'HISTORICAL',
      groundX: 12.0,
      lane: -1,
      z: 20,
      collected: false,
      landmarkId: 'ahsan_manjil',
      landmarkName: 'Ahsan Manjil',
      landmarkNameBn: 'আহসান মঞ্জিল',
      goldValue: HISTORICAL_COIN_GOLD_AWARD,
    },
  ];

  // Collect 2X Coin
  engine.playerX = 3.0;
  engine.z = 18;
  engine.step(0.016);
  assert.equal(doubleEvents, 1);
  assert.ok(engine.doubleCoinsTimer > POWERUP_DURATION_SEC - 0.1);

  // Collect General Coin under active 2X -> +2
  engine.playerX = 4.5;
  engine.z = 16;
  engine.step(0.016);
  assert.equal(engine.coins, 2, '2X multiplier doubles General coin value to +2');

  // Collect Magnet Coin
  engine.playerX = 6.0;
  engine.z = 18;
  engine.step(0.016);
  assert.equal(magnetEvents, 1);
  assert.ok(engine.magnetTimer > POWERUP_DURATION_SEC - 0.1);

  // Step briefly: General coin #1004 in lane 1 is smoothly attracted (not teleported),
  // while Historical coin #1005 in lane -1 remains untouched by Magnet
  const generalCoin = engine.coinItems.find((c) => c.id === 1004)!;
  const histCoin = engine.coinItems.find((c) => c.id === 1005)!;
  const initialDistX = Math.abs(generalCoin.groundX - engine.playerX);
  engine.step(0.05);
  assert.equal(generalCoin.attracted, true);
  assert.equal(generalCoin.collected, false, 'Magnet pulls smoothly over multiple frames instead of instant teleport');
  assert.ok(Math.abs(generalCoin.groundX - engine.playerX) < initialDistX, 'Magnet reduces distance gradually');
  assert.equal(histCoin.attracted, undefined, 'Magnet must never attract Historical coins');
  assert.equal(histCoin.groundX, 12.0);
  assert.equal(histCoin.lanePos, undefined);

  // Collect Historical Coin directly -> awards +2 Gold ONLY (NOT doubled by 2X) & persists discovery
  engine.playerX = 12.0;
  engine.lane = -1;
  engine.lanePos = -1;
  engine.z = 20;
  engine.step(0.016);
  assert.equal(historicalEvents, 1);
  assert.equal(engine.gold, HISTORICAL_COIN_GOLD_AWARD, 'Historical coin awards base Gold unaffected by 2X');
  assert.deepEqual(engine.discoveredHistoricalIds, ['ahsan_manjil']);
  assert.deepEqual(storage.load().discoveredHistoricalIds, ['ahsan_manjil']);
});

test('Platinum Badge unlocks strictly after surpassing 916,000 metres of genuine travelled distance and persists', () => {
  const storage = new MemoryProgressAdapter({
    lifetimeDistanceMetres: PLATINUM_DISTANCE_THRESHOLD_M - 10,
  });
  let platinumEvents = 0;
  const engine = new BostaEngine(
    {
      onPlatinumUnlock: () => {
        platinumEvents += 1;
      },
    },
    storage
  );
  engine.startNewRun('sylhet');
  assert.equal(engine.platinumUnlocked, false);

  // Coins & Gold cannot trigger Platinum
  engine.coins = 500_000;
  engine.gold = 999;
  engine.advanceGenuineDistance(10); // Exactly 916,000m (not strictly > 916,000m)
  assert.equal(engine.lifetimeDistanceMetres, PLATINUM_DISTANCE_THRESHOLD_M);
  assert.equal(engine.platinumUnlocked, false, 'Must cross strictly beyond 916,000m');
  assert.equal(platinumEvents, 0);

  // Crossing beyond 916,000m triggers Platinum unlock once + toast + persistence
  engine.advanceGenuineDistance(0.5);
  assert.equal(engine.platinumUnlocked, true);
  assert.equal(platinumEvents, 1);
  assert.ok(engine.achievementToast?.title.includes('Platinum'));
  assert.equal(storage.load().platinumUnlocked, true);

  // Reloading new engine preserves Platinum status and never double-fires
  const engineReloaded = new BostaEngine(
    {
      onPlatinumUnlock: () => {
        platinumEvents += 1;
      },
    },
    storage
  );
  assert.equal(engineReloaded.platinumUnlocked, true);
  engineReloaded.advanceGenuineDistance(100);
  assert.equal(platinumEvents, 1, 'Platinum unlock chime does not re-trigger once unlocked');
});

test('Dhaka generates layered electrical, telecom, building service-drop, and cross-street wires anchored to real poles and buildings', () => {
  const dhakaEngine = new BostaEngine({}, new MemoryProgressAdapter());
  dhakaEngine.startNewRun('dhaka');
  dhakaEngine.invulnTimer = 30;
  // Advance past Sadarghat into Old Dhaka to cover dense cross-street & commercial wiring too
  for (let i = 0; i < 160; i++) {
    dhakaEngine.step(0.05);
  }

  const layers = new Set(dhakaEngine.wireSpans.map((w) => w.layer));
  assert.ok(layers.has('electrical'), 'Dhaka must generate electrical layer');
  assert.ok(layers.has('telecom'), 'Dhaka must generate telecom layer');
  assert.ok(layers.has('service_drop'), 'Dhaka must generate building service_drop layer');
  assert.ok(layers.has('cross_street'), 'Dhaka must generate high cross_street layer');

  const poles = dhakaEngine.props.filter((p) => p.kind === 'POLE');
  const buildings = dhakaEngine.props.filter(
    (p) => p.kind === 'BUILDING' || p.kind === 'UNIVERSITY_HALL'
  );

  for (const span of dhakaEngine.wireSpans) {
    assert.ok(Number.isFinite(span.depthX), 'Wire span must define depthX for consistent drawList sorting');
    if (span.layer === 'service_drop') {
      const originPole = poles.find(
        (p) => p.side === span.side && Math.abs(p.groundX - span.fromX) < 0.01
      );
      const targetBuilding = buildings.find(
        (b) =>
          b.side === span.side &&
          span.toX >= b.groundX &&
          span.toX <= b.groundX + 2.5
      );
      assert.ok(originPole, 'Service-drop must originate at an actual generated POLE');
      assert.ok(targetBuilding, 'Service-drop must terminate on an actual adjacent BUILDING');
      const expectedWallY =
        (targetBuilding.lateralOffset ?? BUILDING_WALL_LATERAL_FACTOR) +
        (targetBuilding.recessedSetback ?? 0);
      assert.ok(
        Math.abs(Math.abs(span.toYFactor) - expectedWallY) < 0.01,
        `Service-drop wall Y (${Math.abs(span.toYFactor)}) must match building wall (${expectedWallY})`
      );
      assert.ok(span.toZ >= 138, 'Service-drop attaches to upper building fascia above signboards');
    } else if (span.layer === 'cross_street') {
      const leftPole = poles.find(
        (p) => p.side === -1 && Math.abs(p.groundX - span.fromX) < 0.01
      );
      const rightPole = poles.find(
        (p) => p.side === 1 && Math.abs(p.groundX - span.toX) < 0.01
      );
      assert.ok(leftPole, 'Cross-street span connects from real left pole');
      assert.ok(rightPole, 'Cross-street span connects to real right pole');
      assert.ok(span.fromZ >= 216 && span.toZ >= 216, 'Cross-street span stays high above traffic & hops');
      assert.ok(Math.abs(span.fromYFactor - -(leftPole.lateralOffset ?? POLE_LATERAL_FACTOR)) < 0.01);
      assert.ok(Math.abs(span.toYFactor - (rightPole.lateralOffset ?? POLE_LATERAL_FACTOR)) < 0.01);
    }
  }

  assert.ok(dhakaEngine.wireSpans.length < 180, 'Wire spans must cull cleanly behind camera');

  // Verify near-plane clipping prevents behind-camera inversion while preserving visible portion
  const clipped = clipWireSegmentToNearPlane(
    {
      fromX: 10,
      fromYFactor: -POLE_LATERAL_FACTOR,
      fromZ: 204,
      toX: 15,
      toYFactor: -POLE_LATERAL_FACTOR,
      toZ: 204,
    },
    12
  );
  assert.ok(clipped !== null);
  assert.equal(clipped.relFromX, WIRE_NEAR_PLANE_X);
  assert.equal(clipped.relToX, 3);
  assert.ok(clipped.sagScale < 1);

  assert.equal(
    clipWireSegmentToNearPlane(
      {
        fromX: 5,
        fromYFactor: -POLE_LATERAL_FACTOR,
        fromZ: 204,
        toX: 9,
        toYFactor: -POLE_LATERAL_FACTOR,
        toZ: 204,
      },
      12
    ),
    null,
    'Spans fully behind near plane are clipped out'
  );

  // Chattagram & Sylhet remain cleanly minimal (no Dhaka telecom/service_drop/cross_street tangle)
  for (const otherCity of ['chattogram', 'sylhet'] as const) {
    const otherEngine = new BostaEngine({}, new MemoryProgressAdapter());
    otherEngine.startNewRun(otherCity);
    const otherLayers = new Set(otherEngine.wireSpans.map((w) => w.layer));
    assert.ok(otherLayers.has('electrical'));
    assert.equal(otherLayers.has('telecom'), false, `${otherCity} must not get Dhaka telecom tangle`);
    assert.equal(otherLayers.has('service_drop'), false, `${otherCity} must not get Dhaka service drops`);
    assert.equal(otherLayers.has('cross_street'), false, `${otherCity} must not get Dhaka cross-street spans`);
  }
});

test('bastar hat shop validates balances, blocks duplicates, deducts currencies accurately, equips cosmetics, and supports full reset', () => {
  const storage = new MemoryProgressAdapter({
    walletCoins: 40,
    walletGold: 3,
    lifetimeDistanceMetres: 1200,
    bestSingleRunMetres: 350,
    totalCoinsCollected: 40,
  });
  const engine = new BostaEngine({}, storage);

  // Insufficient funds check (shirt_green costs 40, sack_river costs 45)
  const failCoins = engine.purchaseCosmetic('sack_river');
  assert.equal(failCoins.ok, false);
  assert.equal(failCoins.reason, 'insufficient_coins');
  assert.equal(failCoins.messageBn, 'পর্যাপ্ত কয়েন নেই!');
  assert.equal(engine.walletCoins, 40);

  // Purchase coin item (sack_gold costs 25 coins)
  const buySack = engine.purchaseCosmetic('sack_gold');
  assert.equal(buySack.ok, true);
  assert.equal(buySack.reason, 'purchased');
  assert.equal(buySack.messageBn, 'নতুন জিনিস সংগ্রহে যোগ হয়েছে!');
  assert.equal(engine.walletCoins, 15);
  assert.ok(engine.ownedCosmeticIds.includes('sack_gold'));

  // Duplicate purchase blocked
  const dupSack = engine.purchaseCosmetic('sack_gold');
  assert.equal(dupSack.ok, false);
  assert.equal(dupSack.reason, 'already_owned');
  assert.equal(dupSack.messageBn, 'এটি তোমার সংগ্রহে আছে।');
  assert.equal(engine.walletCoins, 15);

  // Purchase historical currency item (sack_nakshi costs 3 gold -> remaining 0 gold)
  const buyGoldItem = engine.purchaseCosmetic('sack_nakshi');
  assert.equal(buyGoldItem.ok, true);
  assert.equal(engine.walletGold, 0);

  // Insufficient gold check (hat_noksha costs 5 gold)
  const failGold = engine.purchaseCosmetic('hat_noksha');
  assert.equal(failGold.ok, false);
  assert.equal(failGold.reason, 'insufficient_gold');
  assert.equal(failGold.messageBn, 'পর্যাপ্ত কয়েন নেই!');

  // Equip owned item updates snapshot and persists
  const equipRes = engine.equipCosmetic('sack_nakshi');
  assert.equal(equipRes.ok, true);
  assert.equal(engine.getSnapshot().equippedCosmetics.sack, 'sack_nakshi');
  assert.equal(storage.load().equippedCosmetics.sack, 'sack_nakshi');

  // Cannot equip unowned item
  const unownedEquip = engine.equipCosmetic('hat_noksha');
  assert.equal(unownedEquip.ok, false);
  assert.equal(unownedEquip.reason, 'not_owned');

  // Gameplay earnings flow directly into persistent walletCoins and walletGold
  engine.startNewRun('dhaka');
  engine.invulnTimer = 20;
  engine.coinItems = [
    { id: 9001, kind: 'GENERAL', groundX: 2.0, lane: 0, z: 16, collected: false },
  ];
  engine.playerX = 2.0;
  engine.z = 16;
  engine.step(0.016);
  assert.equal(engine.walletCoins, 16);

  // Reset clears wallet, owned cosmetics (back to starter 4), equipped (back to starter), and distance
  engine.returnToTitle('dhaka');
  engine.resetAllProgress();
  const afterReset = engine.getSnapshot();
  assert.equal(afterReset.walletCoins, 0);
  assert.equal(afterReset.walletGold, 0);
  assert.equal(afterReset.lifetimeDistanceMetres, 0);
  assert.equal(afterReset.bestDistance, 0);
  assert.equal(afterReset.ownedCosmeticIds.length, 4);
  assert.equal(afterReset.equippedCosmetics.sack, 'sack_jute');
});

test('language switching localizes engine toasts cleanly and covers every city and cosmetic item in both Bengali and English', () => {
  for (const id of MAP_IDS) {
    assert.ok(CITY_COPY[id].nameBn.length > 0);
    assert.ok(CITY_COPY[id].nameEn.length > 0);
  }
  for (const item of COSMETIC_CATALOG) {
    assert.ok(COSMETIC_EN_COPY[item.id]?.nameEn.length > 0, `Missing English name for ${item.id}`);
    assert.ok(COSMETIC_EN_COPY[item.id]?.descriptionEn.length > 0, `Missing English description for ${item.id}`);
  }

  const engine = new BostaEngine({}, new MemoryProgressAdapter());
  engine.setLanguage('bn');
  engine.startNewRun('dhaka');
  assert.ok(engine.landmarkToast?.name.includes('ঢাকা'));

  engine.setLanguage('en');
  engine.startNewRun('dhaka');
  assert.ok(engine.landmarkToast?.name.includes('Dhaka'));
});

test('arcade manual key mappings, realistic keycaps, mobile gestures, and city rally metadata are complete', () => {
  assert.equal(MANUAL_CONTROLS.length, 6);
  assert.equal(resolveManualControlByCode('KeyA')?.id, 'left');
  assert.equal(resolveManualControlByCode('ArrowLeft')?.id, 'left');
  assert.equal(resolveManualControlByCode('KeyD')?.id, 'right');
  assert.equal(resolveManualControlByCode('ArrowRight')?.id, 'right');
  assert.equal(resolveManualControlByCode('KeyW')?.id, 'jump');
  assert.equal(resolveManualControlByCode('ArrowUp')?.id, 'jump');
  assert.equal(resolveManualControlByCode('Space')?.id, 'jump');
  assert.equal(resolveManualControlByCode('KeyS')?.id, 'fall');
  assert.equal(resolveManualControlByCode('ArrowDown')?.id, 'fall');
  assert.equal(resolveManualControlByCode('KeyP')?.id, 'pause');
  assert.equal(resolveManualControlByCode('Escape')?.id, 'pause');
  assert.equal(resolveManualControlByCode('KeyM')?.id, 'mute');

  const allRenderedKeycaps = [
    ...KEYBOARD_MAIN_ROWS.flat(),
    SPACE_KEYCAP,
    ARROW_KEYCAPS.up,
    ARROW_KEYCAPS.left,
    ARROW_KEYCAPS.down,
    ARROW_KEYCAPS.right,
  ];
  assert.equal(allRenderedKeycaps.length, 12);
  for (const keycap of allRenderedKeycaps) {
    assert.equal(resolveManualControlByCode(keycap.code)?.id, keycap.actionId);
  }

  assert.equal(MOBILE_GESTURES.length, 3);
  for (const cityId of MAP_IDS) {
    assert.ok(CITY_RALLY_META[cityId].nameBn.length > 0);
    assert.ok(CITY_RALLY_META[cityId].summaryBn.length > 0);
    assert.ok(CITY_RALLY_META[cityId].landmarksBn.length > 0);
  }
});

test('tutorial swipe classifier and responsive input layout resolve cleanly across all 9 viewport tiers', () => {
  // Responsive tiers across all 9 required viewport widths
  assert.equal(resolveManualInputLayout(320), 'mobile');
  assert.equal(resolveManualInputLayout(375), 'mobile');
  assert.equal(resolveManualInputLayout(430), 'mobile');
  assert.equal(resolveManualInputLayout(600), 'mobile');
  assert.equal(resolveManualInputLayout(768), 'tablet');
  assert.equal(resolveManualInputLayout(1024), 'desktop');
  assert.equal(resolveManualInputLayout(1366), 'desktop');
  assert.equal(resolveManualInputLayout(1440), 'desktop');
  assert.equal(resolveManualInputLayout(1920), 'desktop');

  // Swipe gestures & tap-to-jump
  assert.equal(classifyTutorialSwipe(-56, 8, 140), 'left');
  assert.equal(classifyTutorialSwipe(62, -10, 150), 'right');
  assert.equal(classifyTutorialSwipe(6, -54, 160), 'jump');
  assert.equal(classifyTutorialSwipe(-4, 58, 160), 'fall');
  assert.equal(classifyTutorialSwipe(2, -3, 110), 'jump'); // quick tap jumps

  // Ambiguous slow touch or tiny micro-drag ignored cleanly
  assert.equal(classifyTutorialSwipe(5, 5, 650), null);
  assert.equal(classifyTutorialSwipe(16, 4, 200), null);
});

test('city selection order and landmark stats accurately reflect Dhaka, Chattagram & Sylhet catalogs', () => {
  assert.deepEqual([...CITY_SELECT_ORDER], ['dhaka', 'chattogram', 'sylhet']);

  assert.deepEqual(getCitySelectionStats('dhaka', []), { totalLandmarks: 3, foundLandmarks: 0 });
  assert.deepEqual(getCitySelectionStats('chattogram', []), { totalLandmarks: 4, foundLandmarks: 0 });
  assert.deepEqual(getCitySelectionStats('sylhet', []), { totalLandmarks: 4, foundLandmarks: 0 });

  assert.deepEqual(getCitySelectionStats('dhaka', ['ahsan_manjil', 'lalbagh_fort', 'keane_bridge_clock']), {
    totalLandmarks: 3,
    foundLandmarks: 2,
  });
  assert.deepEqual(getCitySelectionStats('sylhet', ['keane_bridge_clock', 'zindabazar_arch']), {
    totalLandmarks: 4,
    foundLandmarks: 2,
  });
});

test('three independent childhood stories define Dhaka (Rafi), Chattagram (Mehr), and Sylhet (Arnab) without cross-city plotlines', () => {
  assert.equal(CHILDHOOD_STORIES.dhaka.childNameEn, 'Rafi');
  assert.equal(CHILDHOOD_STORIES.dhaka.childNameBn, 'রাফি');
  assert.equal(CHILDHOOD_STORIES.chattogram.childNameEn, 'Mehr');
  assert.equal(CHILDHOOD_STORIES.chattogram.childNameBn, 'মেহর');
  assert.equal(CHILDHOOD_STORIES.sylhet.childNameEn, 'Arnab');
  assert.equal(CHILDHOOD_STORIES.sylhet.childNameBn, 'অর্ণব');

  for (const mapId of MAP_IDS) {
    const story = getChildhoodStory(mapId);
    assert.equal(story.beats.length, 2);
    assert.ok(story.summaryBn.length > 0 && story.summaryEn.length > 0);
    assert.ok(story.pauseNoteBn.length > 0 && story.tumbleNoteBn.length > 0);
  }

  // Stories remain independent: Rafi does not cross into Mehr/Arnab stories
  const dhakaText = JSON.stringify(CHILDHOOD_STORIES.dhaka);
  const ctgText = JSON.stringify(CHILDHOOD_STORIES.chattogram);
  const sylText = JSON.stringify(CHILDHOOD_STORIES.sylhet);
  assert.equal(dhakaText.includes('Mehr') || dhakaText.includes('Arnab'), false);
  assert.equal(ctgText.includes('Rafi') || ctgText.includes('Arnab'), false);
  assert.equal(sylText.includes('Rafi') || sylText.includes('Mehr'), false);

  assert.ok(getEnvironmentalMomentNote('sylhet', 'canal_crossing', 'en')?.includes('bamboo'));
  assert.ok(getEnvironmentalMomentNote('sylhet', 'paddy_field', 'bn')?.includes('ধানক্ষেত'));
});

test('countryside expansion covers all 7 rural environments in Sylhet with geographically authentic props & fair obstacles', () => {
  // All 7 rural/countryside environments across Sylhet cycle
  assert.equal(sampleRouteBiomeAt('sylhet', 10).biome, 'village_lane');
  assert.equal(sampleRouteBiomeAt('sylhet', 32).biome, 'canal_crossing');
  assert.equal(sampleRouteBiomeAt('sylhet', 32).roadSurface, 'bamboo_bridge');
  assert.equal(sampleRouteBiomeAt('sylhet', 120).biome, 'village_market');
  assert.equal(sampleRouteBiomeAt('sylhet', 160).biome, 'school_ground');
  assert.equal(sampleRouteBiomeAt('sylhet', 195).biome, 'mud_road');
  assert.equal(sampleRouteBiomeAt('sylhet', 195).roadSurface, 'mud_road');
  assert.equal(sampleRouteBiomeAt('sylhet', 230).biome, 'paddy_field');
  assert.equal(sampleRouteBiomeAt('sylhet', 265).biome, 'tea_valley');
  assert.equal(sampleRouteBiomeAt('sylhet', 288).biome, 'rainy_village');
  assert.equal(sampleRouteBiomeAt('sylhet', 288).roadSurface, 'wet_mud');
  assert.ok(sampleRouteBiomeAt('sylhet', 288).rainIntensity > 0.7);

  // Dhaka stays urban (never spawns tea gardens or rural mud roads)
  for (let gx = 0; gx < 450; gx += 15) {
    const dhakaRoute = sampleRouteBiomeAt('dhaka', gx);
    assert.notEqual(dhakaRoute.biome, 'tea_valley');
    assert.notEqual(dhakaRoute.biome, 'paddy_field');
    assert.equal(dhakaRoute.roadSurface, 'asphalt');
  }

  // Sylhet run through mud_road/paddy_field spawns countryside props and fair rural obstacles
  const sylEngine = new BostaEngine({}, new MemoryProgressAdapter());
  sylEngine.startNewRun('sylhet');
  sylEngine.invulnTimer = 30;
  sylEngine.playerX = 190;
  sylEngine.step(0.05);
  sylEngine.playerX = 228;
  sylEngine.step(0.05);

  const propKinds = new Set(sylEngine.props.map((p) => p.kind));
  assert.ok(
    propKinds.has('PADDY_FIELD') || propKinds.has('TIN_HOUSE') || propKinds.has('BAMBOO_GROVE'),
    'Sylhet countryside stretch must spawn rural scenery props'
  );

  const ruralObstacles = new Set(sylEngine.obstacles.map((o) => o.kind));
  assert.equal(ruralObstacles.has('BUS'), false, 'Paddy/mud rural paths must not spawn heavy buses');
  assert.equal(ruralObstacles.has('CAR'), false, 'Paddy/mud rural paths must not spawn sedans');

  // Rain puddle triggers stumble + recovery; wood log can be jumped cleanly
  sylEngine.obstacles = [
    {
      id: 7001,
      kind: 'RAIN_PUDDLE',
      groundX: 232,
      lane: 0,
      footprintX: 0.65,
      height: 14,
      caption: 'Rainwater pooled across the mud path—hop or step around!',
      hit: false,
      vx: 0,
    },
    {
      id: 7002,
      kind: 'WOOD_LOG',
      groundX: 238,
      lane: 0,
      footprintX: 0.62,
      height: 40,
      caption: 'Bamboo and logs resting beside the path—jump right over!',
      hit: false,
      vx: 0,
    },
  ];
  sylEngine.invulnTimer = 0;
  sylEngine.coins = 10;
  sylEngine.playerX = 232;
  sylEngine.z = 2;
  sylEngine.step(0.016);
  assert.equal(sylEngine.playerState, 'STUMBLE', 'RAIN_PUDDLE triggers recoverable stumble');
  assert.equal(sylEngine.coins, 5);

  // Jump cleanly over WOOD_LOG (height 40)
  sylEngine.playerX = 238;
  sylEngine.z = 56;
  sylEngine.vz = 200;
  sylEngine.step(0.016);
  assert.notEqual(sylEngine.playerState, 'DEAD', 'High hop above 40px clears WOOD_LOG');
});

test('negative initial rawDt never produces negative playerX, distanceTiles, or score', () => {
  const engine = new BostaEngine({}, new MemoryProgressAdapter());
  engine.startNewRun('sylhet');
  engine.step(-0.025);
  const snap = engine.getSnapshot();
  assert.equal(engine.playerX, 0);
  assert.equal(snap.distanceTiles, 0);
  assert.equal(snap.score, 0);
});

test('simultaneous lane switch with high jump or fast fall executes cleanly and pause preserves state across all three cities', () => {
  for (const mapId of MAP_IDS) {
    const engine = new BostaEngine({}, new MemoryProgressAdapter());
    engine.startNewRun(mapId);
    engine.invulnTimer = 20;

    // Simultaneous left lane switch + high jump
    engine.z = 10;
    engine.vz = 150;
    engine.requestLaneSwitch(-1);
    engine.requestHighHop();
    engine.step(0.016);
    assert.equal(engine.lane, -1, `${mapId}: lane switch left applies alongside high jump`);
    assert.ok(engine.vz > 400, `${mapId}: high jump triggers alongside lane switch`);

    // Simultaneous right lane switch + fast fall while airborne
    engine.z = 55;
    engine.vz = 60;
    engine.requestLaneSwitch(1);
    engine.requestFastFall();
    assert.equal(engine.lane, 0, `${mapId}: lane switch right applies alongside fast fall`);
    assert.ok(engine.vz < -500, `${mapId}: fast fall drives downward velocity`);

    // Pause stops run progression and preserves exact coordinates until resumed
    const xBeforePause = engine.playerX;
    engine.phase = 'paused';
    engine.step(0.2);
    assert.equal(engine.playerX, xBeforePause);
    engine.phase = 'playing';
    engine.step(0.05);
    assert.ok(engine.playerX > xBeforePause);
  }
});

test('Sylhet and Chattogram expose distinct LGED road surfaces, Haor embankment, culverts, and urban infrastructure flags', () => {
  // Sylhet LGED surfaces & Haor embankment
  assert.equal(sampleEnvironmentAt('sylhet', 10).roadSurface, 'hbb_brick');
  assert.equal(sampleEnvironmentAt('sylhet', 32).roadSurface, 'bamboo_bridge');
  assert.equal(sampleEnvironmentAt('sylhet', 120).roadSurface, 'bfs_brick');
  assert.equal(sampleEnvironmentAt('sylhet', 160).roadSurface, 'concrete');
  assert.equal(sampleEnvironmentAt('sylhet', 195).roadSurface, 'mud_road');
  assert.equal(sampleEnvironmentAt('sylhet', 242).roadSurface, 'haor_embankment');
  assert.equal(sampleEnvironmentAt('sylhet', 265).roadSurface, 'hbb_brick');
  assert.equal(sampleEnvironmentAt('sylhet', 288).roadSurface, 'wet_mud');

  // Chhara culvert marker on Sylhet approach road
  assert.equal(sampleEnvironmentAt('sylhet', 93).isChharaCulvert, true);

  // Chattogram Port concrete apron & Agrabad arterial divider / drains
  assert.equal(sampleEnvironmentAt('chattogram', 70).roadSurface, 'concrete');
  assert.equal(sampleEnvironmentAt('chattogram', 120).hasCenterDivider, true);
  assert.equal(sampleEnvironmentAt('dhaka', 120).hasCenterDivider, true);
  assert.equal(sampleEnvironmentAt('dhaka', 127.5).hasCenterDivider, false);
  assert.equal(sampleEnvironmentAt('dhaka', 75).hasOpenDrain, true);
  assert.equal(sampleEnvironmentAt('chattogram', 122).hasOpenDrain, true);
  assert.equal(sampleEnvironmentAt('chattogram', 122).hasWaterlogging, true);

  // Haor embankment zone layout provides water on both flanks and moored BOAT props
  const haorLayout = getRoadZoneLayoutAt('sylhet', 242);
  assert.equal(haorLayout.profile, 'haor_embankment');
  const sylEngine = new BostaEngine({}, new MemoryProgressAdapter());
  sylEngine.startNewRun('sylhet');
  sylEngine.invulnTimer = 30;
  sylEngine.playerX = 240;
  sylEngine.step(0.05);
  const haorBoats = sylEngine.props.filter(
    (p) => p.kind === 'BOAT' && p.groundX >= 236 && p.groundX <= 252
  );
  assert.ok(haorBoats.length > 0, 'Haor embankment must spawn moored wooden boats');

  // EASY_BIKE and LEGUNA spawn on urban/rural-adjacent motor corridors without violating bamboo bridge restrictions
  const observedKinds = new Set<string>();
  for (const mapId of ['dhaka', 'chattogram', 'sylhet'] as const) {
    const engine = new BostaEngine({}, new MemoryProgressAdapter());
    engine.startNewRun(mapId);
    engine.invulnTimer = 60;
    for (let x = 25; x <= engine.currentMap.cycleLengthTiles; x += 22) {
      engine.playerX = x;
      engine.step(0.05);
      for (const obs of engine.obstacles) {
        observedKinds.add(obs.kind);
      }
    }
  }
  assert.ok(observedKinds.has('EASY_BIKE'), 'EASY_BIKE must appear in regional traffic');
  assert.ok(observedKinds.has('LEGUNA'), 'LEGUNA must appear in urban traffic');
});

test('Reflex Mode keeps a straight corridor with zero turns or branch prompts across all three cities', () => {
  for (const mapId of MAP_IDS) {
    const engine = new BostaEngine({}, new MemoryProgressAdapter());
    engine.startNewRun(mapId);
    engine.invulnTimer = 120;

    for (let i = 0; i < 160; i++) {
      engine.step(0.05);
      const snap = engine.getSnapshot();
      assert.equal(snap.branchPrompt, null);
      assert.equal(snap.activeBranch, null);
      assert.equal(snap.isTurning, false);
      assert.equal(snap.playerHeadingDeg, 0);
      assert.equal(engine.playerHeadingRad, 0);
    }
  }
});

test('3-lane controls snap cleanly between [-1, 0, 1] and never change lane on jump or fast-fall', () => {
  const engine = new BostaEngine({}, new MemoryProgressAdapter());
  engine.startNewRun('dhaka');
  engine.invulnTimer = 30;
  engine.obstacles = [];

  assert.equal(engine.lane, 0);
  engine.requestLaneSwitch(-1);
  assert.equal(engine.lane, -1);
  engine.requestLaneSwitch(-1);
  assert.equal(engine.lane, -1, 'Left lane clamps at -1');

  for (let i = 0; i < 20; i++) engine.step(0.02);
  assert.ok(Math.abs(engine.lanePos + 1) < 0.05, 'lanePos converges cleanly to lane -1');

  // Jump never alters lane
  engine.z = 8;
  engine.vz = 140;
  engine.requestHighHop();
  assert.ok(engine.vz > 500);
  assert.equal(engine.lane, -1);

  // Right switches twice reach +1
  engine.requestLaneSwitch(1);
  assert.equal(engine.lane, 0);
  engine.requestLaneSwitch(1);
  assert.equal(engine.lane, 1);
  engine.requestLaneSwitch(1);
  assert.equal(engine.lane, 1, 'Right lane clamps at +1');
});

test('overhead barriers pass normal ground auto-hops underneath, hit high jumpers, and clear when fast-falling', () => {
  // 1. Normal auto-hop passes safely underneath OVERHEAD_BARRIER (minHeight = 62)
  const lowEngine = new BostaEngine({}, new MemoryProgressAdapter());
  lowEngine.startNewRun('dhaka');
  lowEngine.invulnTimer = 0;
  lowEngine.obstacles = [
    {
      id: 9801,
      kind: 'OVERHEAD_BARRIER',
      groundX: 6.0,
      lane: 0,
      lanePos: 0,
      footprintX: 0.95,
      height: 165,
      minHeight: 62,
      counterAction: 'fast_fall',
      caption: 'Overhead bar',
      hit: false,
      vx: 0,
    },
  ];
  lowEngine.playerX = 6.0;
  lowEngine.z = 42;
  lowEngine.vz = 60;
  lowEngine.step(0.016);
  assert.equal(lowEngine.playerState, 'HOP', 'Auto-hop under minHeight 62 passes safely');

  // 2. High jump mid-air collides with OVERHEAD_BARRIER
  const highEngine = new BostaEngine({}, new MemoryProgressAdapter());
  highEngine.startNewRun('dhaka');
  highEngine.invulnTimer = 0;
  highEngine.obstacles = [
    {
      id: 9802,
      kind: 'CONSTRUCTION_GANTRY',
      groundX: 6.0,
      lane: 0,
      lanePos: 0,
      footprintX: 1.05,
      height: 168,
      minHeight: 62,
      counterAction: 'fast_fall',
      caption: 'Construction gantry',
      hit: false,
      vx: 0,
    },
  ];
  highEngine.playerX = 6.0;
  highEngine.z = 92;
  highEngine.vz = 40;
  highEngine.step(0.016);
  assert.equal(highEngine.playerState, 'DEAD', 'Airborne jumper at z=92 strikes overhead gantry');

  // 3. Fast-fall drops player quickly below minHeight 62
  const fallEngine = new BostaEngine({}, new MemoryProgressAdapter());
  fallEngine.startNewRun('dhaka');
  fallEngine.z = 92;
  fallEngine.vz = 120;
  fallEngine.requestFastFall();
  for (let i = 0; i < 6; i++) {
    fallEngine.obstacles = [];
    fallEngine.step(0.016);
  }
  assert.ok(fallEngine.z < 62, `Fast fall drops rapidly below overhead threshold (got z=${fallEngine.z.toFixed(1)})`);
});

test('Reflex Mode tracks combos, near misses, reaction times, adaptive difficulty, and resets combo on hit', () => {
  let dodgeEvents = 0;
  let fastFallEvents = 0;
  const engine = new BostaEngine(
    {
      onDodge: () => {
        dodgeEvents++;
      },
      onFastFall: () => {
        fastFallEvents++;
      },
    },
    new MemoryProgressAdapter()
  );
  engine.startNewRun('dhaka');
  engine.invulnTimer = 0;
  engine.obstacles = [
    {
      id: 9901,
      kind: 'CAR',
      groundX: 4.5,
      lane: 0,
      lanePos: 0,
      footprintX: 1.1,
      height: 82,
      counterAction: 'dodge',
      caption: 'Car',
      hit: false,
      vx: 0,
      enteredThreatAtSec: 0.05,
    },
    {
      id: 9902,
      kind: 'MANHOLE',
      groundX: 11.0,
      lane: 1,
      lanePos: 1,
      footprintX: 0.65,
      height: 22,
      counterAction: 'jump',
      caption: 'Manhole',
      hit: false,
      vx: 0,
      enteredThreatAtSec: 0.3,
    },
  ];

  // React to CAR by switching right, then pass it
  engine.simTimeSec = 0.25;
  engine.requestLaneSwitch(1);
  engine.playerX = 6.2;
  engine.lanePos = 1;
  engine.step(0.016);
  assert.ok(engine.combo >= 1);
  assert.ok(dodgeEvents >= 1);
  assert.ok(engine.getRunStats().obstaclesAvoided >= 1);
  assert.ok(engine.getAvgReactionMs() > 0);

  // Fast-fall audio callback fires when airborne
  engine.z = 70;
  engine.requestFastFall();
  assert.equal(fastFallEvents, 1);

  // Adaptive difficulty progresses from beginner to intermediate/advanced/expert with distance
  engine.playerX = 240;
  engine.step(0.016);
  assert.notEqual(engine.difficultyPhase, 'beginner');

  // Hitting a speed breaker resets combo cleanly
  engine.obstacles = [
    {
      id: 9903,
      kind: 'SPEED_BREAKER',
      groundX: engine.playerX + 0.05,
      lane: 1,
      lanePos: 1,
      footprintX: 0.65,
      height: 18,
      counterAction: 'jump',
      caption: 'Speed Breaker',
      hit: false,
      vx: 0,
    },
  ];
  engine.z = 2;
  engine.step(0.016);
  assert.equal(engine.combo, 0, 'Collision must reset active combo');
  assert.equal(engine.scoreMultiplier, 1);
});

test('Reflex Rush controls allow instant jump anytime during low auto-hop, block double air-jumps, fast-fall at z>1, and converge smoothly at 30/60 FPS', () => {
  let bellCount = 0;
  let cngCount = 0;
  let motoCount = 0;
  let brakeCount = 0;
  let hopHighCount = 0;
  let fastFallCount = 0;

  const engine = new BostaEngine(
    {
      onHop: (isHigh) => {
        if (isHigh) hopHighCount++;
      },
      onFastFall: () => fastFallCount++,
      onRickshawBell: () => bellCount++,
      onCngSputter: () => cngCount++,
      onMotoRev: () => motoCount++,
      onBusAirBrake: () => brakeCount++,
    },
    new MemoryProgressAdapter()
  );
  engine.startNewRun('dhaka');
  engine.invulnTimer = 60;
  engine.obstacles = [];

  // 1. Mid-auto-hop ascending triggers immediate high jump boost without waiting for touchdown
  engine.step(0.05);
  assert.ok(engine.z > 5 && engine.z < 58, 'Player should be mid-auto-hop after first step');
  engine.requestHighHop();
  assert.equal(engine.vz, HIGH_HOP_VZ, 'Jump during low auto-hop must boost immediately with 0-frame delay');
  assert.equal(hopHighCount, 1);

  // 2. Calling requestHighHop again while already mid-high-jump buffers instead of infinite double-jumping
  engine.z = 72;
  engine.vz = 80;
  engine.requestHighHop();
  assert.equal(engine.vz, 80, 'Already-high-jumping player must not air-jump infinitely');
  assert.equal(hopHighCount, 1);

  // 3. Fast-fall activates immediately at any z > 1
  engine.z = 4;
  engine.vz = 120;
  engine.requestFastFall();
  assert.ok(engine.vz < 0, 'Fast-fall must force immediate downward velocity whenever z > 1');
  assert.equal(fastFallCount, 1);

  // 4. Crisp 3-lane convergence at both 60 FPS (3 frames) and 30 FPS (2 frames)
  const e60 = new BostaEngine({}, new MemoryProgressAdapter());
  e60.startNewRun('dhaka');
  e60.obstacles = [];
  e60.requestLaneSwitch(1);
  for (let i = 0; i < 6; i++) {
    e60.obstacles = [];
    e60.step(1 / 60);
  }
  assert.ok(e60.lanePos > 0.9, `60fps lane switch should reach target fast (got ${e60.lanePos.toFixed(3)})`);

  const e30 = new BostaEngine({}, new MemoryProgressAdapter());
  e30.startNewRun('dhaka');
  e30.obstacles = [];
  e30.requestLaneSwitch(1);
  for (let i = 0; i < 3; i++) {
    e30.obstacles = [];
    e30.step(1 / 30);
  }
  assert.ok(e30.lanePos > 0.9, `30fps lane switch should reach target fast (got ${e30.lanePos.toFixed(3)})`);

  // 5. Threat entry triggers vehicle-specific spatial sound callbacks
  engine.obstacles = [
    {
      id: 9951,
      kind: 'RICKSHAW_TRAFFIC',
      groundX: engine.playerX + 10,
      lane: -1,
      lanePos: -1,
      footprintX: 0.92,
      height: 88,
      caption: 'Rickshaw',
      hit: false,
      vx: -0.7,
    },
    {
      id: 9952,
      kind: 'CNG_TRAFFIC',
      groundX: engine.playerX + 11,
      lane: 0,
      lanePos: 0,
      footprintX: 0.92,
      height: 88,
      caption: 'CNG',
      hit: false,
      vx: -1.6,
    },
    {
      id: 9953,
      kind: 'MOTORCYCLE',
      groundX: engine.playerX + 12,
      lane: 1,
      lanePos: 1,
      footprintX: 0.72,
      height: 62,
      caption: 'Moto',
      hit: false,
      vx: -2.0,
    },
    {
      id: 9954,
      kind: 'BUS',
      groundX: engine.playerX + 11.5,
      lane: 0,
      lanePos: 0,
      footprintX: 1.5,
      height: 145,
      caption: 'Bus',
      hit: false,
      vx: 0,
      braking: true,
      traffic: {
        desiredSpeed: 2.35,
        maxAccel: 1.1,
        comfortableDecel: 1.9,
        minGap: 1.15,
        timeHeadway: 1.05,
        canWeave: false,
        targetLane: 0,
        busDwellRemaining: 1.5,
      },
    },
  ];
  engine.step(0.016);
  assert.ok(bellCount >= 1, 'Entering rickshaw threat distance should fire onRickshawBell');
  assert.ok(cngCount >= 1, 'Entering CNG threat distance should fire onCngSputter');
  assert.ok(motoCount >= 1, 'Entering motorcycle threat distance should fire onMotoRev');
  assert.ok(brakeCount >= 1, 'Braking bus within threat distance should fire onBusAirBrake');
});

