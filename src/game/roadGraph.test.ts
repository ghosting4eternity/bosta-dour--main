import assert from 'node:assert/strict';
import test from 'node:test';
import {
  collectReachableSegmentIds,
  createRoadNetworkGraph,
  ensureGraphAhead,
  headingToBasis,
  JUNCTION_DECISION_WINDOW_TILES,
  pruneGraphBehind,
  resolveJunctionTurnChoice,
  sampleSegmentAt,
  sampleTurnTransitionAt,
} from './roadGraph';

test('headingToBasis maps 0, -90deg Left, and +90deg Right to exact Three.js right-handed vectors', () => {
  const fwd = headingToBasis(0);
  assert.ok(Math.abs(fwd.tx - 0) < 1e-6 && Math.abs(fwd.tz - -1) < 1e-6);
  assert.ok(Math.abs(fwd.nx - 1) < 1e-6 && Math.abs(fwd.nz - 0) < 1e-6);

  const left = headingToBasis(-Math.PI / 2);
  assert.ok(Math.abs(left.tx - -1) < 1e-6 && Math.abs(left.tz - 0) < 1e-6);
  assert.ok(Math.abs(left.nx - 0) < 1e-6 && Math.abs(left.nz - -1) < 1e-6);

  const right = headingToBasis(Math.PI / 2);
  assert.ok(Math.abs(right.tx - 1) < 1e-6 && Math.abs(right.tz - 0) < 1e-6);
  assert.ok(Math.abs(right.nx - 0) < 1e-6 && Math.abs(right.nz - 1) < 1e-6);
});

test('connected road network includes t_left, t_headon, y_junction, four_way, split_merge, merge_in, and curved_bend with C1 transitions', () => {
  const graph = createRoadNetworkGraph('dhaka');
  const typesSeen = new Set<string>();

  let seg = graph.segments.get(graph.rootSegmentId)!;
  for (let i = 0; i < 8; i++) {
    ensureGraphAhead(graph, seg.id, 2);
    const junc = seg.outgoingJunctionId ? graph.junctions.get(seg.outgoingJunctionId) : null;
    if (!junc) break;
    typesSeen.add(junc.junctionType);

    // Check 90-degree C1 Bezier turn transition continuity when present
    for (const armRef of Object.values(junc.arms)) {
      if (!armRef) continue;
      const targetSeg = graph.segments.get(armRef.targetSegmentId)!;
      assert.ok(targetSeg, 'Every arm must resolve to a real RoadSegment');

      if (armRef.transitionCurve) {
        const entrySample = sampleSegmentAt(seg, armRef.transitionCurve.entryS);
        const exitSample = sampleSegmentAt(targetSeg, armRef.transitionCurve.exitS);
        const curveStart = sampleTurnTransitionAt(armRef.transitionCurve, 0);
        const curveEnd = sampleTurnTransitionAt(
          armRef.transitionCurve,
          armRef.transitionCurve.totalLengthTiles
        );

        assert.ok(
          Math.hypot(curveStart.wx - entrySample.wx, curveStart.wz - entrySample.wz) < 0.05,
          'Turn transition curve must start cleanly on incoming segment'
        );
        assert.ok(
          Math.hypot(curveEnd.wx - exitSample.wx, curveEnd.wz - exitSample.wz) < 0.05,
          'Turn transition curve must end cleanly on outgoing segment'
        );
        assert.ok(
          Math.abs(curveStart.headingRad - entrySample.headingRad) < 0.03,
          'Entry tangent must match incoming segment heading'
        );
        assert.ok(
          Math.abs(curveEnd.headingRad - exitSample.headingRad) < 0.03,
          'Exit tangent must match outgoing segment heading'
        );
      }

      if (junc.junctionType === 'y_junction') {
        assert.ok(Math.abs(Math.abs(armRef.turnAngleDeg) - 38) < 1);
      }
    }

    if (junc.junctionType === 'split_merge') {
      const leftSeg = graph.segments.get(junc.arms.left!.targetSegmentId)!;
      const rightSeg = graph.segments.get(junc.arms.right!.targetSegmentId)!;
      const dEnd = Math.hypot(
        leftSeg.endPos.wx - rightSeg.endPos.wx,
        leftSeg.endPos.wz - rightSeg.endPos.wz
      );
      assert.ok(dEnd < 0.05, 'Both split_merge routes must converge at identical world endpoint');
      assert.equal(leftSeg.outgoingJunctionId, rightSeg.outgoingJunctionId);
      const mergeJunc = graph.junctions.get(leftSeg.outgoingJunctionId!)!;
      typesSeen.add(mergeJunc.junctionType);
    }

    const nextRef = junc.arms[junc.defaultArm] ?? Object.values(junc.arms)[0]!;
    seg = graph.segments.get(nextRef.targetSegmentId)!;
  }

  for (const expected of [
    't_left',
    't_headon',
    'y_junction',
    'four_way',
    't_right',
    'split_merge',
    'merge_in',
    'curved_bend',
  ]) {
    assert.ok(typesSeen.has(expected), `Expected Dhaka graph to include ${expected}`);
  }
});

test('resolveJunctionTurnChoice strictly gates branch selection to <= 16 tiles and handles steering + default fallback', () => {
  const graph = createRoadNetworkGraph('dhaka');
  const seg0 = graph.segments.get(graph.rootSegmentId)!;
  const j0 = graph.junctions.get(seg0.outgoingJunctionId!)!; // t_left
  const centerSeg = graph.segments.get(j0.arms.center!.targetSegmentId)!;
  const j1 = graph.junctions.get(centerSeg.outgoingJunctionId!)!; // t_headon

  assert.equal(
    resolveJunctionTurnChoice(j1, -1, -1.2, null, JUNCTION_DECISION_WINDOW_TILES + 0.5),
    null,
    'Outside 16-tile window must never pre-select a branch'
  );

  assert.equal(resolveJunctionTurnChoice(j1, -0.8, 0, null, 8), 'left');
  assert.equal(resolveJunctionTurnChoice(j1, 0.8, 0, null, 8), 'right');
  assert.equal(resolveJunctionTurnChoice(j1, 0, -0.7, null, 8), 'left');
  assert.equal(resolveJunctionTurnChoice(j1, 0, 0.1, 'left', 6), 'left');
  assert.equal(resolveJunctionTurnChoice(j1, 0, 0, null, 8), j1.defaultArm);
});

test('pruneGraphBehind removes old segments while retaining previous, current, and future junction arms', () => {
  const graph = createRoadNetworkGraph('chattogram');
  let curr = graph.segments.get(graph.rootSegmentId)!;
  let prevId: string | null = null;

  for (let i = 0; i < 4; i++) {
    ensureGraphAhead(graph, curr.id, 2);
    const junc = graph.junctions.get(curr.outgoingJunctionId!)!;
    const nextRef = junc.arms[junc.defaultArm] ?? Object.values(junc.arms)[0]!;
    prevId = curr.id;
    curr = graph.segments.get(nextRef.targetSegmentId)!;
  }

  const keep = collectReachableSegmentIds(graph, curr.id, prevId, 2);
  assert.ok(!keep.has(graph.rootSegmentId));
  pruneGraphBehind(graph, curr.id, prevId);
  assert.equal(graph.segments.has(graph.rootSegmentId), false);
  assert.equal(graph.segments.has(curr.id), true);
  assert.equal(graph.segments.has(prevId!), true);
});
