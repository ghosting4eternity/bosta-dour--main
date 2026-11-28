import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeDesiredCameraPose,
  computeHillProfileY,
  dampScalar,
  engineToThreeWorld,
  LANE_WORLD_WIDTH,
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
