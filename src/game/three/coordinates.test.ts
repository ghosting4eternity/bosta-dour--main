import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeDesiredCameraPose,
  computeHillProfileY,
  computeWorldCameraPose,
  dampAngle,
  dampScalar,
  engineToThreeWorld,
  LANE_WORLD_WIDTH,
  segmentPointToThreeWorld,
  TILE_WORLD_LEN,
} from './coordinates';

test('engineToThreeWorld maps lanes, forward depth, and vertical elevation accurately', () => {
  const pos = engineToThreeWorld(105, 100, 1, 50, 'dhaka', 1);
  assert.equal(pos.x, LANE_WORLD_WIDTH);
  assert.equal(pos.z, -5 * TILE_WORLD_LEN);
  assert.ok(pos.y > 0.9 && pos.y < 1.2);
});

test('high-distance coordinates stay anchored near Z=0 to prevent 916km precision jitter', () => {
  const pos = engineToThreeWorld(916042, 916040, -1, 0, 'dhaka', 1);
  assert.equal(pos.x, -LANE_WORLD_WIDTH);
  assert.ok(Math.abs(pos.z - -2 * TILE_WORLD_LEN) < 1e-9);
});

test('hill profiles stay flat in Dhaka, rise smoothly in Chattagram hills, and arch bamboo bridges in Sylhet', () => {
  assert.equal(computeHillProfileY('dhaka', 42), 0);
  assert.equal(computeHillProfileY('chattogram', 25), 0);
  assert.ok(computeHillProfileY('chattogram', 240) > 6.5);
  assert.ok(Math.abs(computeHillProfileY('chattogram', 299.9) - computeHillProfileY('chattogram', 0)) < 0.05);

  const sylhetBridgePeak = computeHillProfileY('sylhet', 35);
  assert.ok(sylhetBridgePeak > 0.7 && sylhetBridgePeak < 1.2);
  assert.ok(Math.abs(computeHillProfileY('sylhet', 299.9) - computeHillProfileY('sylhet', 0)) < 0.05);
});

test('camera pose widens FOV on mobile portrait and dampScalar converges smoothly', () => {
  const desktopCam = computeDesiredCameraPose({
    phase: 'playing',
    mapId: 'dhaka',
    activeX: 10,
    lanePos: 1,
    playerZ: 0,
    speedMult: 1,
    aspect: 16 / 9,
    elapsedSec: 1,
  });
  const mobileCam = computeDesiredCameraPose({
    phase: 'playing',
    mapId: 'dhaka',
    activeX: 10,
    lanePos: 1,
    playerZ: 0,
    speedMult: 1,
    aspect: 390 / 844,
    elapsedSec: 1,
  });
  assert.ok(mobileCam.fov > desktopCam.fov);
  assert.ok(mobileCam.posZ > desktopCam.posZ);

  const damped = dampScalar(0, 10, 8, 0.1);
  assert.ok(damped > 4 && damped < 9);
});

test('dampAngle wraps cleanly across +-PI and world camera orbits behind heading', () => {
  // +170 deg -> -170 deg is +20 deg (not -340 deg!)
  const start = (170 * Math.PI) / 180;
  const target = (-170 * Math.PI) / 180;
  const next = dampAngle(start, target, 8, 0.05);
  assert.ok(next > start || next < target, `Expected shortest wrap toward -170deg, got ${next}`);

  const worldPos = segmentPointToThreeWorld(
    {
      s: 10,
      wx: 20,
      wy: 0,
      wz: -30,
      headingRad: -Math.PI / 2,
      tx: -1,
      tz: 0,
      nx: 0,
      nz: -1,
      kappa: 0,
      roadScale: 1,
    },
    1,
    0,
    1,
    { x: 5, z: -10 }
  );
  assert.equal(worldPos.x, 15);
  assert.equal(worldPos.z, -20 - LANE_WORLD_WIDTH);

  // Facing -X (-90 deg): camera must sit behind at +X and look ahead toward -X
  const camLeft = computeWorldCameraPose({
    phase: 'playing',
    playerWorldPos: { wx: -40, wy: 0, wz: -90 },
    camHeadingRad: -Math.PI / 2,
    lanePos: 0,
    playerZ: 0,
    speedMult: 1,
    aspect: 16 / 9,
    elapsedSec: 1,
  });
  assert.ok(camLeft.posX > -40 && camLeft.lookX < -40);
  assert.ok(Math.abs(camLeft.posZ - -90) < 1e-6);

  // Facing +X (+90 deg): camera must sit behind at -X and look ahead toward +X
  const camRight = computeWorldCameraPose({
    phase: 'playing',
    playerWorldPos: { wx: 40, wy: 0, wz: -90 },
    camHeadingRad: Math.PI / 2,
    lanePos: 0,
    playerZ: 0,
    speedMult: 1,
    aspect: 16 / 9,
    elapsedSec: 1,
  });
  assert.ok(camRight.posX < 40 && camRight.lookX > 40);
});

