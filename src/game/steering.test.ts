import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BASE_PLAYABLE_MAX_LATERAL,
  clampPlayableLateral,
  computePlayableLateralBound,
  getObstacleHalfLat,
  PLAYER_HALF_LAT,
  stepContinuousSteering,
} from './steering';

test('continuous steering accelerates smoothly, supports small adjustments, and caps max speed', () => {
  // Short tap (4 frames @ 16ms = 64ms) yields a fine micro-adjustment without snapping to lane -1
  let state = { lateralPos: 0, lateralVel: 0, steerAngleRad: 0 };
  for (let i = 0; i < 4; i++) {
    const res = stepContinuousSteering({ ...state, inputDir: -1, dt: 0.016 });
    state = { lateralPos: res.lateralPos, lateralVel: res.lateralVel, steerAngleRad: res.steerAngleRad };
  }
  assert.ok(state.lateralPos < -0.02 && state.lateralPos > -0.25, `Small tap should make fine adjustment (got ${state.lateralPos})`);
  assert.ok(state.steerAngleRad < 0, 'Left steering produces negative yaw/lean angle');

  // Release input -> decelerates smoothly toward 0 velocity and upright 0 angle without snapping back to lane 0
  const posAtRelease = state.lateralPos;
  for (let i = 0; i < 30; i++) {
    const res = stepContinuousSteering({ ...state, inputDir: 0, dt: 0.016 });
    state = { lateralPos: res.lateralPos, lateralVel: res.lateralVel, steerAngleRad: res.steerAngleRad };
  }
  assert.ok(state.lateralPos < posAtRelease, 'Momentum carries slightly forward into smooth coast');
  assert.ok(state.lateralPos > -0.5, 'Released steering stabilizes smoothly without snapping to fixed lanes');
  assert.equal(state.lateralVel, 0);
  assert.equal(state.steerAngleRad, 0);
});

test('continuous steering clamps strictly inside playable road boundaries and scales with narrowed alleys', () => {
  let state = { lateralPos: 0, lateralVel: 0, steerAngleRad: 0 };
  let hit = false;
  for (let i = 0; i < 90; i++) {
    const res = stepContinuousSteering({
      ...state,
      inputDir: 1,
      dt: 0.02,
      roadWidthScale: 1.0,
    });
    state = { lateralPos: res.lateralPos, lateralVel: res.lateralVel, steerAngleRad: res.steerAngleRad };
    hit = hit || res.hitBoundary;
  }
  assert.equal(hit, true);
  assert.equal(state.lateralPos, BASE_PLAYABLE_MAX_LATERAL);
  assert.equal(state.lateralVel, 0);

  // Narrow alley (widthScale = 0.88) tightens playable lateral boundary proportionally
  const narrowBound = computePlayableLateralBound(0.88);
  assert.ok(narrowBound < BASE_PLAYABLE_MAX_LATERAL && narrowBound >= 1.08);
  assert.equal(clampPlayableLateral(1.5, 0.88), narrowBound);
  assert.equal(clampPlayableLateral(-1.5, 0.88), -narrowBound);
});

test('steering sensitivity scales responsiveness and counter-steering reverses smoothly', () => {
  const slow = stepContinuousSteering({
    lateralPos: 0,
    lateralVel: 0,
    steerAngleRad: 0,
    inputDir: 1,
    dt: 0.05,
    sensitivity: 0.6,
  });
  const fast = stepContinuousSteering({
    lateralPos: 0,
    lateralVel: 0,
    steerAngleRad: 0,
    inputDir: 1,
    dt: 0.05,
    sensitivity: 1.6,
  });
  assert.ok(fast.lateralVel > slow.lateralVel * 2);

  // Counter-steering against rightward velocity decelerates faster than coasting
  const coast = stepContinuousSteering({
    lateralPos: 0.3,
    lateralVel: 2.0,
    steerAngleRad: 0.2,
    inputDir: 0,
    dt: 0.04,
  });
  const counter = stepContinuousSteering({
    lateralPos: 0.3,
    lateralVel: 2.0,
    steerAngleRad: 0.2,
    inputDir: -1,
    dt: 0.04,
  });
  assert.ok(counter.lateralVel < coast.lateralVel);
});

test('physical obstacle lateral widths distinguish narrow two-wheelers from wide buses and trucks', () => {
  assert.ok(getObstacleHalfLat('MOTORCYCLE') < getObstacleHalfLat('RICKSHAW_TRAFFIC'));
  assert.ok(getObstacleHalfLat('RICKSHAW_TRAFFIC') < getObstacleHalfLat('CAR'));
  assert.ok(getObstacleHalfLat('CAR') < getObstacleHalfLat('BUS'));
  assert.ok(PLAYER_HALF_LAT + getObstacleHalfLat('MOTORCYCLE') < 0.3);
  assert.ok(PLAYER_HALF_LAT + getObstacleHalfLat('BUS') > 0.5);
});
