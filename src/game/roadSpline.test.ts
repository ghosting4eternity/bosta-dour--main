import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ROAD_IS_STRAIGHT,
  findApproachingBranchJunction,
  findBranchForkVisualAt,
  integrateLocalSpine,
  sampleLocalSpineAt,
  sampleRoadCurvatureAt,
} from './roadSpline';
import { computeHillProfileY, splineToThreeWorld } from './three/coordinates';

test('road curvature is strictly 0 and branch forks are disabled in straight-line Reflex Mode', () => {
  assert.equal(ROAD_IS_STRAIGHT, true);
  for (const mapId of ['dhaka', 'chattogram', 'sylhet'] as const) {
    for (let x = 0; x <= 450; x += 15) {
      assert.equal(sampleRoadCurvatureAt(mapId, x), 0);
    }
    assert.equal(findApproachingBranchJunction(mapId, 60, 16), null);
    assert.equal(findApproachingBranchJunction(mapId, 124, 16), null);
    assert.equal(findBranchForkVisualAt(mapId, 130), null);
  }
});

test('integrateLocalSpine stays strictly straight with finite precision even past 916 km', () => {
  const farActiveS = 916_420.5;
  const spine = integrateLocalSpine({
    mapId: 'chattogram',
    activeS: farActiveS,
    minS: Math.floor(farActiveS) - 6,
    maxS: Math.floor(farActiveS) + 46,
    step: 0.5,
    baseElevationFn: computeHillProfileY,
  });

  const atPlayer = sampleLocalSpineAt(spine, farActiveS);
  assert.ok(Number.isFinite(atPlayer.x) && Math.abs(atPlayer.x) < 1e-5);
  assert.ok(Number.isFinite(atPlayer.z) && Math.abs(atPlayer.z) < 1e-5);
  assert.equal(atPlayer.headingRad, 0);

  for (const s of spine.samples) {
    assert.ok(Math.abs(s.x) < 1e-5, 'Straight spline must have zero horizontal X drift');
    assert.equal(s.headingRad, 0);
    assert.equal(s.tx, 0);
    assert.equal(s.tz, -1);
    assert.equal(s.nx, 1);
    assert.equal(s.nz, 0);
  }
});

test('splineToThreeWorld preserves exact 3-lane lateral offsets along straight corridor', () => {
  const spine = integrateLocalSpine({
    mapId: 'dhaka',
    activeS: 120,
    minS: 116,
    maxS: 165,
    step: 0.5,
    baseElevationFn: computeHillProfileY,
  });

  const leftPos = { x: 0, y: 0, z: 0 };
  const centerPos = { x: 0, y: 0, z: 0 };
  const rightPos = { x: 0, y: 0, z: 0 };
  splineToThreeWorld(spine, 136, -1, 0, 1, leftPos);
  splineToThreeWorld(spine, 136, 0, 0, 1, centerPos);
  splineToThreeWorld(spine, 136, 1, 0, 1, rightPos);

  assert.ok(Math.abs(leftPos.x - centerPos.x + 2.6) < 1e-4);
  assert.ok(Math.abs(rightPos.x - centerPos.x - 2.6) < 1e-4);
  assert.equal(leftPos.z, centerPos.z);
  assert.equal(rightPos.z, centerPos.z);
});
