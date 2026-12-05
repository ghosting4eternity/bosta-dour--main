import * as THREE from 'three';
import { BUILDING_DEPTH_X, type ShopIdentity } from '../shops';
import type {
  ActiveBranchState,
  CoinKind,
  LandmarkEntity,
  MapId,
  PropEntity,
  RoadSurfaceStyle,
  WireSpanEntity,
} from '../types';
import { buildVehicleOrObstacleMesh } from './vehicleBuilder';
import {
  computeFullElevationY,
  computeHillProfileY,
  ENGINE_Z_TO_METERS,
  LANE_WORLD_WIDTH,
  splineToThreeWorld,
  TILE_WORLD_LEN,
} from './coordinates';
import type { MaterialLibrary } from './materials';
import type { ProceduralTextureSet } from './textures';
import { sampleEnvironmentAt, type SampledEnvironment } from '../worldSegments';
import { resolveRoadZoneLayoutForBiome, resolveSlotArrangementRole, sampleRoadStripAt } from '../placement';
import { getIntersectionAt, ROAD_TYPOLOGIES, wrapGroundX } from '../roadNetwork';
import {
  findBranchForkVisualAt,
  sampleLocalSpineAt,
  sampleRoadWidthScaleAt,
  type LocalSpineTable,
  type SpineSample,
} from '../roadSpline';

function createMiteredQuadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(4 * 3);
  const normals = new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]);
  const uvs = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex([0, 1, 2, 1, 3, 2]);
  return geo;
}

function updateMiteredQuad(
  mesh: THREE.Mesh,
  dx1: number,
  dy1: number,
  dz1: number,
  nx0: number,
  nz0: number,
  nx1: number,
  nz1: number,
  latL0: number,
  latR0: number,
  latL1: number,
  latR1: number,
  yOff: number
): void {
  const posAttr = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  arr[0] = nx0 * latL0;
  arr[1] = yOff;
  arr[2] = nz0 * latL0;
  arr[3] = nx0 * latR0;
  arr[4] = yOff;
  arr[5] = nz0 * latR0;
  arr[6] = dx1 + nx1 * latL1;
  arr[7] = dy1 + yOff;
  arr[8] = dz1 + nz1 * latL1;
  arr[9] = dx1 + nx1 * latR1;
  arr[10] = dy1 + yOff;
  arr[11] = dz1 + nz1 * latR1;
  posAttr.needsUpdate = true;
  mesh.geometry.computeBoundingSphere();
}

function createMiteredPrismGeometry(): THREE.BufferGeometry {
  // 12 vertices: 0..3 top, 4..7 left side, 8..11 right side
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(12 * 3);
  const normals = new Float32Array([
    0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0,
    -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0,
    1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0,
  ]);
  const uvs = new Float32Array([
    0, 0, 1, 0, 0, 1, 1, 1,
    0, 0, 1, 0, 0, 1, 1, 1,
    0, 0, 1, 0, 0, 1, 1, 1,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex([
    0, 1, 2, 1, 3, 2,
    4, 5, 6, 5, 7, 6,
    8, 9, 10, 9, 11, 10,
  ]);
  return geo;
}

function updateMiteredPrism(
  mesh: THREE.Mesh,
  dx1: number,
  dy1: number,
  dz1: number,
  nx0: number,
  nz0: number,
  nx1: number,
  nz1: number,
  latL0: number,
  latR0: number,
  latL1: number,
  latR1: number,
  yBot: number,
  yTop: number
): void {
  const posAttr = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const l0x = nx0 * latL0;
  const l0z = nz0 * latL0;
  const r0x = nx0 * latR0;
  const r0z = nz0 * latR0;
  const l1x = dx1 + nx1 * latL1;
  const l1z = dz1 + nz1 * latL1;
  const r1x = dx1 + nx1 * latR1;
  const r1z = dz1 + nz1 * latR1;

  // Top face (0..3)
  arr[0] = l0x; arr[1] = yTop; arr[2] = l0z;
  arr[3] = r0x; arr[4] = yTop; arr[5] = r0z;
  arr[6] = l1x; arr[7] = dy1 + yTop; arr[8] = l1z;
  arr[9] = r1x; arr[10] = dy1 + yTop; arr[11] = r1z;

  // Left wall (facing -N): 4=BL_top, 5=FL_top, 6=BL_bot, 7=FL_bot
  arr[12] = l0x; arr[13] = yTop; arr[14] = l0z;
  arr[15] = l1x; arr[16] = dy1 + yTop; arr[17] = l1z;
  arr[18] = l0x; arr[19] = yBot; arr[20] = l0z;
  arr[21] = l1x; arr[22] = dy1 + yBot; arr[23] = l1z;

  // Right wall (facing +N): 8=BR_bot, 9=FR_bot, 10=BR_top, 11=FR_top
  arr[24] = r0x; arr[25] = yBot; arr[26] = r0z;
  arr[27] = r1x; arr[28] = dy1 + yBot; arr[29] = r1z;
  arr[30] = r0x; arr[31] = yTop; arr[32] = r0z;
  arr[33] = r1x; arr[34] = dy1 + yTop; arr[35] = r1z;

  posAttr.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  mesh.geometry.computeBoundingSphere();
}

/**
 * Builds a reusable 3.0m long longitudinal road slice group with curved mitered carriageway,
 * LGED surface materials, NMV lane, raised arterial dividers, roadside drains,
 * localized waterlogging, Chhara culverts, Haor wave-protection embankments,
 * alternating curbs, shoulder, footpath, water, bamboo canal bridge rails,
 * Y-fork branch arms, and dynamic intersection aprons / crosswalks / asphalt repair patches.
 */
export interface RoadSliceRig {
  group: THREE.Group;
  midAnchor: THREE.Group;
  carriageway: THREE.Mesh;
  forkArmLeft: THREE.Mesh;
  forkArmRight: THREE.Mesh;
  forkLineLeft: THREE.Mesh;
  forkLineRight: THREE.Mesh;
  sideRoadLeft: THREE.Mesh;
  sideRoadRight: THREE.Mesh;
  sideDashLeft: THREE.Mesh;
  sideDashRight: THREE.Mesh;
  crosswalkMesh: THREE.Mesh;
  roundaboutRing: THREE.Mesh;
  asphaltPatch: THREE.Mesh;
  nmvLeft: THREE.Mesh;
  nmvRight: THREE.Mesh;
  nmvLineLeft: THREE.Mesh;
  nmvLineRight: THREE.Mesh;
  dashLeft: THREE.Mesh;
  dashRight: THREE.Mesh;
  dividerLeft: THREE.Mesh;
  dividerRight: THREE.Mesh;
  dividerShrubLeft: THREE.Mesh;
  dividerShrubRight: THREE.Mesh;
  curbLeft: THREE.Mesh;
  curbRight: THREE.Mesh;
  shoulderLeft: THREE.Mesh;
  shoulderRight: THREE.Mesh;
  drainLeft: THREE.Mesh;
  drainRight: THREE.Mesh;
  drainOpenSlit: THREE.Mesh;
  drainWarnGroup: THREE.Group;
  waterlogLeft: THREE.Mesh;
  waterlogRight: THREE.Mesh;
  footpathLeft: THREE.Mesh;
  footpathRight: THREE.Mesh;
  skirtLeft: THREE.Mesh;
  skirtRight: THREE.Mesh;
  waterLeft: THREE.Mesh;
  waterRight: THREE.Mesh;
  waterUnderBridge: THREE.Mesh;
  haorRevetmentLeft: THREE.Mesh;
  haorRevetmentRight: THREE.Mesh;
  culvertGroup: THREE.Group;
  bridgeRails: THREE.Group;
  waterfrontRail: THREE.Group;
  socialDetail: THREE.Group;
  vendorEncroachment: THREE.Group;
  sideCornerLeft: THREE.Group;
  sideCornerRight: THREE.Group;
  lastSignature: string;
}

export function createRoadSliceRig(materials: MaterialLibrary): RoadSliceRig {
  const group = new THREE.Group();
  const midAnchor = new THREE.Group();
  group.add(midAnchor);

  const unitPlane = new THREE.PlaneGeometry(1, TILE_WORLD_LEN);

  const makeMiteredFlat = (mat: THREE.Material, shadow = true) => {
    const m = new THREE.Mesh(createMiteredQuadGeometry(), mat);
    m.receiveShadow = shadow;
    m.frustumCulled = false;
    group.add(m);
    return m;
  };

  const makeMiteredSlab = (mat: THREE.Material, shadow = true) => {
    const m = new THREE.Mesh(createMiteredPrismGeometry(), mat);
    m.receiveShadow = shadow;
    m.frustumCulled = false;
    group.add(m);
    return m;
  };

  const makeMidFlat = (mat: THREE.Material, y: number, shadow = true) => {
    const m = new THREE.Mesh(unitPlane, mat);
    m.rotation.x = -Math.PI * 0.5;
    m.position.y = y;
    m.receiveShadow = shadow;
    midAnchor.add(m);
    return m;
  };

  const carriageway = makeMiteredFlat(materials.asphalt, true);
  const forkArmLeft = makeMiteredFlat(materials.asphalt, true);
  forkArmLeft.visible = false;
  const forkArmRight = makeMiteredFlat(materials.asphalt, true);
  forkArmRight.visible = false;
  const forkLineLeft = makeMiteredFlat(materials.nmvGoldLine, false);
  forkLineLeft.visible = false;
  const forkLineRight = makeMiteredFlat(materials.nmvGoldLine, false);
  forkLineRight.visible = false;

  const sideRoadLeft = makeMidFlat(materials.asphalt, -0.004);
  sideRoadLeft.scale.set(54, 1, 1);
  sideRoadLeft.visible = false;

  const sideRoadRight = makeMidFlat(materials.asphalt, -0.004);
  sideRoadRight.scale.set(54, 1, 1);
  sideRoadRight.visible = false;

  const sideDashGeo = new THREE.PlaneGeometry(3.2, 0.12);
  const sideDashLeft = new THREE.Mesh(sideDashGeo, materials.laneDashWhite);
  sideDashLeft.rotation.x = -Math.PI * 0.5;
  sideDashLeft.position.y = 0.012;
  sideDashLeft.visible = false;
  midAnchor.add(sideDashLeft);

  const sideDashRight = new THREE.Mesh(sideDashGeo, materials.laneDashWhite);
  sideDashRight.rotation.x = -Math.PI * 0.5;
  sideDashRight.position.y = 0.012;
  sideDashRight.visible = false;
  midAnchor.add(sideDashRight);

  const crosswalkMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1.72),
    materials.crosswalkMat
  );
  crosswalkMesh.rotation.x = -Math.PI * 0.5;
  crosswalkMesh.position.y = 0.024;
  crosswalkMesh.visible = false;
  midAnchor.add(crosswalkMesh);

  const roundaboutRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.58, 24),
    materials.nmvGoldLine
  );
  roundaboutRing.rotation.x = -Math.PI * 0.5;
  roundaboutRing.position.y = 0.026;
  roundaboutRing.visible = false;
  midAnchor.add(roundaboutRing);

  const asphaltPatch = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.35),
    materials.asphaltPatchMat
  );
  asphaltPatch.rotation.x = -Math.PI * 0.5;
  asphaltPatch.position.y = 0.021;
  asphaltPatch.visible = false;
  midAnchor.add(asphaltPatch);

  const nmvLeft = makeMiteredFlat(materials.asphalt, true);
  const nmvRight = makeMiteredFlat(materials.asphalt, true);

  const nmvLineLeft = makeMiteredFlat(materials.nmvGoldLine, false);
  const nmvLineRight = makeMiteredFlat(materials.nmvGoldLine, false);

  const dashLeft = new THREE.Mesh(
    new THREE.PlaneGeometry(0.14, TILE_WORLD_LEN * 0.52),
    materials.laneDashWhite
  );
  dashLeft.rotation.x = -Math.PI * 0.5;
  dashLeft.position.y = 0.014;
  midAnchor.add(dashLeft);

  const dashRight = dashLeft.clone();
  midAnchor.add(dashRight);

  // Raised arterial NMV/carriageway concrete barrier dividers
  const dividerLeft = makeMiteredSlab(materials.curbWhite, true);
  dividerLeft.visible = false;
  const dividerRight = makeMiteredSlab(materials.curbWhite, true);
  dividerRight.visible = false;

  const shrubGeo = new THREE.SphereGeometry(0.26, 7, 6);
  const dividerShrubLeft = new THREE.Mesh(shrubGeo, materials.foliageForest);
  dividerShrubLeft.scale.set(0.95, 1.15, 1.2);
  dividerShrubLeft.position.y = 0.36;
  dividerShrubLeft.visible = false;
  midAnchor.add(dividerShrubLeft);

  const dividerShrubRight = new THREE.Mesh(shrubGeo, materials.foliageEmerald);
  dividerShrubRight.scale.set(0.95, 1.15, 1.2);
  dividerShrubRight.position.y = 0.36;
  dividerShrubRight.visible = false;
  midAnchor.add(dividerShrubRight);

  const curbLeft = makeMiteredSlab(materials.curbRed, true);
  const curbRight = makeMiteredSlab(materials.curbRed, true);

  const shoulderLeft = makeMiteredFlat(materials.shoulderEarth, true);
  const shoulderRight = makeMiteredFlat(materials.shoulderEarth, true);

  // Urban concrete roadside drains
  const drainLeft = makeMiteredSlab(materials.drainGrate, false);
  drainLeft.visible = false;
  const drainRight = makeMiteredSlab(materials.drainGrate, false);
  drainRight.visible = false;

  const drainOpenSlit = makeMiteredFlat(materials.drainWater, false);
  drainOpenSlit.visible = false;

  const drainWarnGroup = new THREE.Group();
  const warnBamboo = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.025, 0.95, 6),
    materials.bambooRaw
  );
  warnBamboo.position.set(0, 0.45, 0);
  warnBamboo.rotation.z = -0.18;
  const warnRag = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.14, 0.03),
    materials.curbRed
  );
  warnRag.position.set(0.12, 0.85, 0);
  drainWarnGroup.add(warnBamboo, warnRag);
  drainWarnGroup.visible = false;
  midAnchor.add(drainWarnGroup);

  const waterlogLeft = makeMiteredFlat(materials.drainWater, false);
  waterlogLeft.visible = false;
  const waterlogRight = makeMiteredFlat(materials.drainWater, false);
  waterlogRight.visible = false;

  const footpathLeft = makeMiteredSlab(materials.footpath, true);
  const footpathRight = makeMiteredSlab(materials.footpath, true);

  const skirtLeft = makeMiteredFlat(materials.grassGreen, true);
  const skirtRight = makeMiteredFlat(materials.grassGreen, true);
  const waterLeft = makeMiteredFlat(materials.water, false);
  const waterRight = makeMiteredFlat(materials.water, false);
  const waterUnderBridge = makeMiteredFlat(materials.water, false);

  const revetGeo = new THREE.BoxGeometry(1.35, 0.62, TILE_WORLD_LEN);
  const haorRevetmentLeft = new THREE.Mesh(revetGeo, materials.concreteRoad);
  haorRevetmentLeft.position.y = -0.22;
  haorRevetmentLeft.rotation.z = 0.42;
  haorRevetmentLeft.visible = false;
  midAnchor.add(haorRevetmentLeft);

  const haorRevetmentRight = new THREE.Mesh(revetGeo, materials.concreteRoad);
  haorRevetmentRight.position.y = -0.22;
  haorRevetmentRight.rotation.z = -0.42;
  haorRevetmentRight.visible = false;
  midAnchor.add(haorRevetmentRight);

  // Sylhet Chhara hill-stream box culvert parapet walls + flowing water underneath
  const culvertGroup = new THREE.Group();
  for (const side of [-1, 1] as const) {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.82, TILE_WORLD_LEN),
      materials.concretePole
    );
    wall.position.set(side * 5.3, 0.42, 0);
    wall.castShadow = true;
    culvertGroup.add(wall);
  }
  const chharaStream = new THREE.Mesh(
    new THREE.PlaneGeometry(42, TILE_WORLD_LEN * 0.94),
    materials.water
  );
  chharaStream.rotation.x = -Math.PI * 0.5;
  chharaStream.position.y = -0.68;
  culvertGroup.add(chharaStream);
  culvertGroup.visible = false;
  midAnchor.add(culvertGroup);

  // Bamboo canal bridge lashed rails + pilings
  const bridgeRails = new THREE.Group();
  const railPostGeo = new THREE.CylinderGeometry(0.055, 0.065, 2.75, 8);
  const railBeamGeo = new THREE.CylinderGeometry(0.048, 0.048, TILE_WORLD_LEN + 0.08, 8);
  railBeamGeo.rotateX(Math.PI * 0.5);

  for (const side of [-1, 1] as const) {
    const post = new THREE.Mesh(railPostGeo, materials.bambooRaw);
    post.position.set(side * 3.85, -0.35, 0);
    post.castShadow = true;
    const topRail = new THREE.Mesh(railBeamGeo, materials.bambooRaw);
    topRail.position.set(side * 3.85, 0.92, 0);
    topRail.castShadow = true;
    const midRail = new THREE.Mesh(railBeamGeo, materials.bambooRaw);
    midRail.position.set(side * 3.85, 0.48, 0);
    bridgeRails.add(post, topRail, midRail);
  }
  bridgeRails.visible = false;
  midAnchor.add(bridgeRails);

  // Low waterfront promenade railing along coastal/riverfront ghats
  const waterfrontRail = new THREE.Group();
  const wfPost = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.72, 0.16),
    materials.concretePole
  );
  wfPost.position.set(0, 0.36, 0);
  const wfBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.14, TILE_WORLD_LEN),
    materials.concretePole
  );
  wfBar.position.set(0, 0.68, 0);
  waterfrontRail.add(wfPost, wfBar);
  waterfrontRail.visible = false;
  midAnchor.add(waterfrontRail);

  const socialDetail = new THREE.Group();
  const brickPile = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.34, 0.72),
    materials.brickWall
  );
  brickPile.position.set(0, 0.17, 0);
  brickPile.castShadow = true;
  const sandCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 0.32, 10),
    materials.getTintedStandard('#C4A47C', 0.95, 0)
  );
  sandCone.position.set(0.35, 0.16, 0.35);
  socialDetail.add(brickPile, sandCone);
  socialDetail.visible = false;
  midAnchor.add(socialDetail);

  const vendorEncroachment = new THREE.Group();
  const basket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.19, 0.28, 9),
    materials.bambooFence
  );
  basket.position.set(0, 0.14, 0);
  const crate = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.26, 0.38),
    materials.woodTimber
  );
  crate.position.set(0.06, 0.13, 0.44);
  const crateTop = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.2, 0.32),
    materials.getTintedStandard('#9A6B43', 0.88, 0.02)
  );
  crateTop.position.set(0.06, 0.36, 0.44);
  const stool = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.17, 0.32, 8),
    materials.getTintedStandard('#E11D48', 0.52, 0.05)
  );
  stool.position.set(-0.22, 0.16, -0.34);
  const produceMound = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 6),
    materials.getTintedStandard('#EA580C', 0.82, 0.02)
  );
  produceMound.scale.y = 0.65;
  produceMound.position.set(0, 0.28, 0);
  vendorEncroachment.add(basket, crate, crateTop, stool, produceMound);
  vendorEncroachment.visible = false;
  midAnchor.add(vendorEncroachment);

  const sideWinGeo = new THREE.BoxGeometry(1.1, 1.35, 0.14);
  const sideEndWinGeo = new THREE.BoxGeometry(0.14, 1.35, 1.15);
  const sideShutterGeo = new THREE.BoxGeometry(5.6, 2.25, 0.16);
  const sideParapetGeoA = new THREE.BoxGeometry(7.7, 0.48, 5.6);
  const sideParapetGeoB = new THREE.BoxGeometry(8.7, 0.52, 5.8);

  const buildSideCornerFlank = (sideSign: -1 | 1): THREE.Group => {
    const flank = new THREE.Group();
    const walkStripMat = materials.footpath;
    const facadeMatA = materials.weatheredPlaster;
    const facadeMatB = materials.brickWall;
    const trimMat = materials.getTintedStandard('#C27D57', 0.82, 0.04);
    const awningMat = materials.getTintedStandard('#0F766E', 0.6, 0.15);

    for (const zDir of [-1, 1] as const) {
      const sideWalk = new THREE.Mesh(
        new THREE.BoxGeometry(44, 0.12, 2.2),
        walkStripMat
      );
      sideWalk.position.set(sideSign * 31, 0.06, zDir * 1.1);
      sideWalk.receiveShadow = true;
      flank.add(sideWalk);

      const b1X = sideSign * 19.5;
      const b1Z = zDir * 4.8;
      const b1 = new THREE.Mesh(
        new THREE.BoxGeometry(7.5, 9.8, 5.4),
        zDir === -1 ? facadeMatA : facadeMatB
      );
      b1.position.set(b1X, 4.9, b1Z);
      b1.castShadow = true;

      const p1 = new THREE.Mesh(sideParapetGeoA, trimMat);
      p1.position.set(b1X, 10.04, b1Z);

      const aw1 = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.16, 1.1), awningMat);
      aw1.position.set(b1X, 2.85, zDir * 1.8);

      const shutter1 = new THREE.Mesh(sideShutterGeo, materials.shutterSteel);
      shutter1.position.set(b1X, 1.25, b1Z - zDir * 2.72);
      flank.add(b1, p1, aw1, shutter1);

      // Upper windows facing crossroad (-zDir face) & facing main road (-sideSign face)
      for (const floorY of [4.6, 7.5]) {
        for (const xOff of [-2.0, 0, 2.0]) {
          const win = new THREE.Mesh(sideWinGeo, materials.darkWindowGlass);
          win.position.set(b1X + xOff, floorY, b1Z - zDir * 2.72);
          flank.add(win);
        }
        for (const zOff of [-1.2, 1.2]) {
          const endWin = new THREE.Mesh(sideEndWinGeo, materials.darkWindowGlass);
          endWin.position.set(b1X - sideSign * 3.76, floorY, b1Z + zOff);
          flank.add(endWin);
        }
      }

      const b2X = sideSign * 29.0;
      const b2Z = zDir * 4.9;
      const b2 = new THREE.Mesh(
        new THREE.BoxGeometry(8.5, 11.4, 5.6),
        zDir === -1 ? facadeMatB : facadeMatA
      );
      b2.position.set(b2X, 5.7, b2Z);
      b2.castShadow = true;

      const p2 = new THREE.Mesh(sideParapetGeoB, trimMat);
      p2.position.set(b2X, 11.66, b2Z);

      const aw2 = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.16, 1.05), materials.getTintedStandard('#991B1B', 0.65, 0.1));
      aw2.position.set(b2X, 2.85, zDir * 1.85);

      const shutter2 = new THREE.Mesh(sideShutterGeo, materials.shutterSteel);
      shutter2.position.set(b2X, 1.25, b2Z - zDir * 2.82);
      flank.add(b2, p2, aw2, shutter2);

      for (const floorY of [4.8, 7.6, 10.1]) {
        for (const xOff of [-2.4, 0, 2.4]) {
          const win = new THREE.Mesh(sideWinGeo, materials.darkWindowGlass);
          win.position.set(b2X + xOff, floorY, b2Z - zDir * 2.82);
          flank.add(win);
        }
      }
    }
    flank.visible = false;
    midAnchor.add(flank);
    return flank;
  };
  const sideCornerLeft = buildSideCornerFlank(-1);
  const sideCornerRight = buildSideCornerFlank(1);

  return {
    group,
    midAnchor,
    carriageway,
    forkArmLeft,
    forkArmRight,
    forkLineLeft,
    forkLineRight,
    sideRoadLeft,
    sideRoadRight,
    sideDashLeft,
    sideDashRight,
    crosswalkMesh,
    roundaboutRing,
    asphaltPatch,
    nmvLeft,
    nmvRight,
    nmvLineLeft,
    nmvLineRight,
    dashLeft,
    dashRight,
    dividerLeft,
    dividerRight,
    dividerShrubLeft,
    dividerShrubRight,
    curbLeft,
    curbRight,
    shoulderLeft,
    shoulderRight,
    drainLeft,
    drainRight,
    drainOpenSlit,
    drainWarnGroup,
    waterlogLeft,
    waterlogRight,
    footpathLeft,
    footpathRight,
    skirtLeft,
    skirtRight,
    waterLeft,
    waterRight,
    waterUnderBridge,
    haorRevetmentLeft,
    haorRevetmentRight,
    culvertGroup,
    bridgeRails,
    waterfrontRail,
    socialDetail,
    vendorEncroachment,
    sideCornerLeft,
    sideCornerRight,
    lastSignature: '',
  };
}

function pickRoadMaterial(
  surface: RoadSurfaceStyle,
  rainIntensity: number,
  materials: MaterialLibrary
): THREE.MeshStandardMaterial {
  if (surface === 'bamboo_bridge') return materials.bambooDeck;
  if (surface === 'hbb_brick') return materials.hbbBrick;
  if (surface === 'bfs_brick') return materials.bfsBrick;
  if (surface === 'concrete' || surface === 'haor_embankment') return materials.concreteRoad;
  if (surface === 'brick_lane') return materials.brickLane;
  if (surface === 'wet_mud') return materials.wetMudRoad;
  if (surface === 'mud_road') return materials.mudRoad;
  return rainIntensity > 0.3 ? materials.wetAsphalt : materials.asphalt;
}

const _sp0: SpineSample = { s: 0, x: 0, y: 0, z: 0, headingRad: 0, tx: 0, tz: -1, nx: 1, nz: 0, kappa: 0 };
const _sp1: SpineSample = { s: 0, x: 0, y: 0, z: 0, headingRad: 0, tx: 0, tz: -1, nx: 1, nz: 0, kappa: 0 };

export function updateRoadSliceRig(
  slice: RoadSliceRig,
  gx: number,
  activeX: number,
  mapId: MapId,
  materials: MaterialLibrary,
  spine?: LocalSpineTable,
  activeBranch?: ActiveBranchState | null
): void {
  if (spine) {
    sampleLocalSpineAt(spine, gx, _sp0);
    sampleLocalSpineAt(spine, gx + 1, _sp1);
  } else {
    const y0 = computeHillProfileY(mapId, gx);
    const y1 = computeHillProfileY(mapId, gx + 1);
    _sp0.x = 0; _sp0.y = y0; _sp0.z = -(gx - activeX) * TILE_WORLD_LEN;
    _sp0.headingRad = 0; _sp0.nx = 1; _sp0.nz = 0;
    _sp1.x = 0; _sp1.y = y1; _sp1.z = -(gx + 1 - activeX) * TILE_WORLD_LEN;
    _sp1.headingRad = 0; _sp1.nx = 1; _sp1.nz = 0;
  }

  const dx1 = _sp1.x - _sp0.x;
  const dy1 = _sp1.y - _sp0.y;
  const dz1 = _sp1.z - _sp0.z;
  const segLen = Math.hypot(dx1, dz1) || TILE_WORLD_LEN;
  const slopeAngle = Math.atan2(dy1, segLen);
  const midHeading = (_sp0.headingRad + _sp1.headingRad) * 0.5;

  slice.group.position.set(_sp0.x, _sp0.y, _sp0.z);
  slice.group.rotation.set(0, 0, 0);
  slice.group.scale.set(1, 1, 1);

  slice.midAnchor.position.set(dx1 * 0.5, dy1 * 0.5, dz1 * 0.5);
  slice.midAnchor.rotation.set(slopeAngle, -midHeading, 0, 'YXZ');
  slice.midAnchor.scale.set(1, 1, Math.hypot(segLen, dy1) / TILE_WORLD_LEN);

  // Deform mitered vertices whenever gx, branch, or spline curvature frame shifts
  const branchSig = activeBranch ? `${activeBranch.junctionId}_${activeBranch.arm}` : 'none';
  const sig = `${mapId}_${gx}_${branchSig}_${_sp0.headingRad.toFixed(3)}_${_sp1.headingRad.toFixed(3)}`;
  if (slice.lastSignature === sig) return;
  slice.lastSignature = sig;

  const sampleX0 = Math.max(0, gx);
  const sampleX1 = Math.max(0, gx + 1);
  const env0: SampledEnvironment = sampleEnvironmentAt(mapId, sampleX0);
  const env1: SampledEnvironment = sampleEnvironmentAt(mapId, sampleX1);
  const wScale0 = sampleRoadWidthScaleAt(mapId, sampleX0, env0.roadScale, activeBranch);
  const wScale1 = sampleRoadWidthScaleAt(mapId, sampleX1, env1.roadScale, activeBranch);
  const strip0 = sampleRoadStripAt(mapId, sampleX0, wScale0);
  const strip1 = sampleRoadStripAt(mapId, sampleX1, wScale1);

  const effectiveSurface =
    activeBranch?.roadSurfaceOverride &&
    sampleX0 >= activeBranch.startX &&
    sampleX0 <= activeBranch.endX
      ? activeBranch.roadSurfaceOverride
      : strip0.surface;

  const layout = resolveRoadZoneLayoutForBiome(
    mapId,
    env0.biome,
    effectiveSurface,
    env0.isRural,
    env0.district.archTheme
  );

  const isBridge = effectiveSurface === 'bamboo_bridge';
  const isHaor = effectiveSurface === 'haor_embankment';
  const isRural = mapId === 'sylhet' && env0.isRural;
  const sliceCenterX = Math.max(0, gx + 0.5);
  const sliceInter = !isBridge && !isHaor ? getIntersectionAt(mapId, sliceCenterX) : null;
  const forkVisual0 = !isBridge && !isHaor ? findBranchForkVisualAt(mapId, sampleX0) : null;
  const forkVisual1 = !isBridge && !isHaor ? findBranchForkVisualAt(mapId, sampleX1) : null;

  const openLeftArm =
    Boolean(sliceInter && sliceInter.arms.includes(-1)) ||
    Boolean(forkVisual0?.def.leftArm && forkVisual0.forkProgress > 0.12);
  const openRightArm =
    Boolean(sliceInter && sliceInter.arms.includes(1)) ||
    Boolean(forkVisual0?.def.rightArm && forkVisual0.forkProgress > 0.12);

  const roadHalfW0 = strip0.roadEdge * LANE_WORLD_WIDTH;
  const roadHalfW1 = strip1.roadEdge * LANE_WORLD_WIDTH;
  const roadMat = pickRoadMaterial(effectiveSurface, env0.rainIntensity, materials);

  const nx0 = _sp0.nx;
  const nz0 = _sp0.nz;
  const nx1 = _sp1.nx;
  const nz1 = _sp1.nz;

  slice.carriageway.material = roadMat;
  updateMiteredQuad(
    slice.carriageway,
    dx1, dy1, dz1, nx0, nz0, nx1, nz1,
    -roadHalfW0, roadHalfW0, -roadHalfW1, roadHalfW1, 0
  );

  // Visible physical Y-fork branch roadways splitting smoothly left/right ahead of decision junctions
  const updateForkArm = (
    armMesh: THREE.Mesh,
    lineMesh: THREE.Mesh,
    sideSign: -1 | 1,
    hasArm0: boolean,
    prog0: number,
    hasArm1: boolean,
    prog1: number
  ) => {
    if (!hasArm0 && !hasArm1) {
      armMesh.visible = false;
      lineMesh.visible = false;
      return;
    }
    const spread0 = sideSign * (roadHalfW0 + 1.1 + Math.pow(prog0, 1.25) * 4.2);
    const spread1 = sideSign * (roadHalfW1 + 1.1 + Math.pow(prog1, 1.25) * 4.2);
    const halfArmW = 2.15;
    armMesh.visible = true;
    armMesh.material = roadMat;
    updateMiteredQuad(
      armMesh,
      dx1, dy1, dz1, nx0, nz0, nx1, nz1,
      spread0 - halfArmW, spread0 + halfArmW,
      spread1 - halfArmW, spread1 + halfArmW,
      0.008
    );
    lineMesh.visible = true;
    updateMiteredQuad(
      lineMesh,
      dx1, dy1, dz1, nx0, nz0, nx1, nz1,
      spread0 - 0.08, spread0 + 0.08,
      spread1 - 0.08, spread1 + 0.08,
      0.018
    );
  };

  updateForkArm(
    slice.forkArmLeft,
    slice.forkLineLeft,
    -1,
    Boolean(forkVisual0?.def.leftArm),
    forkVisual0?.forkProgress ?? 0,
    Boolean(forkVisual1?.def.leftArm),
    forkVisual1?.forkProgress ?? 0
  );
  updateForkArm(
    slice.forkArmRight,
    slice.forkLineRight,
    1,
    Boolean(forkVisual0?.def.rightArm),
    forkVisual0?.forkProgress ?? 0,
    Boolean(forkVisual1?.def.rightArm),
    forkVisual1?.forkProgress ?? 0
  );

  const showDashes =
    !sliceInter &&
    effectiveSurface === 'asphalt' &&
    ROAD_TYPOLOGIES[env0.typology].hasCenterMarkings &&
    (((gx % 2) + 2) % 2 === 0);
  slice.dashLeft.visible = showDashes;
  slice.dashRight.visible = showDashes;
  slice.dashLeft.position.x = -0.5 * wScale0 * LANE_WORLD_WIDTH;
  slice.dashRight.position.x = 0.5 * wScale0 * LANE_WORLD_WIDTH;

  const wxSlice = wrapGroundX(mapId, sliceCenterX);
  const distFromInterCenter = sliceInter ? Math.abs(wxSlice - sliceInter.groundX) : 99;

  const sideArmLeft = Boolean(sliceInter && sliceInter.arms.includes(-1));
  const sideArmRight = Boolean(sliceInter && sliceInter.arms.includes(1));
  slice.sideRoadLeft.visible = sideArmLeft;
  slice.sideRoadRight.visible = sideArmRight;
  if (sideArmLeft) {
    slice.sideRoadLeft.material = roadMat;
    slice.sideRoadLeft.position.x = -(roadHalfW0 + 27.0);
  }
  if (sideArmRight) {
    slice.sideRoadRight.material = roadMat;
    slice.sideRoadRight.position.x = roadHalfW0 + 27.0;
  }

  const isCenterInterSlice = sliceInter !== null && distFromInterCenter < 0.6;
  slice.sideCornerLeft.visible =
    isCenterInterSlice && sideArmLeft && sliceInter!.kind !== 'narrow_lane' && !isRural;
  slice.sideCornerRight.visible =
    isCenterInterSlice && sideArmRight && sliceInter!.kind !== 'narrow_lane' && !isRural;
  if (slice.sideCornerLeft.visible && sliceInter) {
    const zSpan = sliceInter.halfSpanX * TILE_WORLD_LEN;
    slice.sideCornerLeft.children[0].position.z = -(zSpan + 1.1);
    slice.sideCornerLeft.children[1].position.z = -(zSpan + 4.8);
    slice.sideCornerLeft.children[2].position.z = -(zSpan + 1.8);
    slice.sideCornerLeft.children[3].position.z = -(zSpan + 4.9);
    slice.sideCornerLeft.children[4].position.z = zSpan + 1.1;
    slice.sideCornerLeft.children[5].position.z = zSpan + 4.8;
    slice.sideCornerLeft.children[6].position.z = zSpan + 1.8;
    slice.sideCornerLeft.children[7].position.z = zSpan + 4.9;
  }
  if (slice.sideCornerRight.visible && sliceInter) {
    const zSpan = sliceInter.halfSpanX * TILE_WORLD_LEN;
    slice.sideCornerRight.children[0].position.z = -(zSpan + 1.1);
    slice.sideCornerRight.children[1].position.z = -(zSpan + 4.8);
    slice.sideCornerRight.children[2].position.z = -(zSpan + 1.8);
    slice.sideCornerRight.children[3].position.z = -(zSpan + 4.9);
    slice.sideCornerRight.children[4].position.z = zSpan + 1.1;
    slice.sideCornerRight.children[5].position.z = zSpan + 4.8;
    slice.sideCornerRight.children[6].position.z = zSpan + 1.8;
    slice.sideCornerRight.children[7].position.z = zSpan + 4.9;
  }

  const showSideDash =
    sliceInter !== null &&
    sliceInter.kind !== 'narrow_lane' &&
    effectiveSurface === 'asphalt' &&
    distFromInterCenter < 0.6;
  slice.sideDashLeft.visible = showSideDash && sideArmLeft;
  slice.sideDashRight.visible = showSideDash && sideArmRight;
  if (slice.sideDashLeft.visible) slice.sideDashLeft.position.x = -(roadHalfW0 + 5.8);
  if (slice.sideDashRight.visible) slice.sideDashRight.position.x = roadHalfW0 + 5.8;

  const showCrosswalk =
    sliceInter !== null &&
    sliceInter.hasCrosswalk &&
    distFromInterCenter >= Math.max(0.9, sliceInter.halfSpanX - 0.85);
  slice.crosswalkMesh.visible = showCrosswalk;
  if (showCrosswalk) {
    slice.crosswalkMesh.scale.set(roadHalfW0 * 1.92, 1, 1);
  }

  slice.roundaboutRing.visible =
    sliceInter !== null && sliceInter.isRoundabout && distFromInterCenter < 0.75;

  const showPatch =
    !isBridge &&
    !isHaor &&
    !sliceInter &&
    effectiveSurface === 'asphalt' &&
    ROAD_TYPOLOGIES[env0.typology].hasDamagePatches &&
    ((((gx % 5) + 5) % 5 === 2) || (((gx % 7) + 7) % 7 === 3) || (((gx % 11) + 11) % 11 === 8));
  slice.asphaltPatch.visible = showPatch;
  if (showPatch) {
    const laneJitter = (((gx % 3) + 3) % 3 - 1) * 1.45;
    slice.asphaltPatch.position.x = laneJitter;
    slice.asphaltPatch.rotation.z = (gx % 5) * 0.45;
    const pScale = 1.2 + (Math.abs(gx) % 3) * 0.34;
    slice.asphaltPatch.scale.set(pScale, pScale, 1);
  }

  // NMV lanes (mitered curved ribbons)
  if (strip0.hasNmvLane && strip0.nmvOuter !== null) {
    const nmvOut0 = strip0.nmvOuter * LANE_WORLD_WIDTH;
    const nmvOut1 = (strip1.nmvOuter ?? strip1.roadEdge + 0.52) * LANE_WORLD_WIDTH;
    slice.nmvLeft.visible = !openLeftArm;
    slice.nmvRight.visible = !openRightArm;
    slice.nmvLeft.material = roadMat;
    slice.nmvRight.material = roadMat;
    if (slice.nmvLeft.visible) {
      updateMiteredQuad(
        slice.nmvLeft,
        dx1, dy1, dz1, nx0, nz0, nx1, nz1,
        -nmvOut0, -roadHalfW0, -nmvOut1, -roadHalfW1, 0.004
      );
    }
    if (slice.nmvRight.visible) {
      updateMiteredQuad(
        slice.nmvRight,
        dx1, dy1, dz1, nx0, nz0, nx1, nz1,
        roadHalfW0, nmvOut0, roadHalfW1, nmvOut1, 0.004
      );
    }

    slice.nmvLineLeft.visible = !sliceInter && !openLeftArm;
    slice.nmvLineRight.visible = !sliceInter && !openRightArm;
    if (slice.nmvLineLeft.visible) {
      updateMiteredQuad(
        slice.nmvLineLeft,
        dx1, dy1, dz1, nx0, nz0, nx1, nz1,
        -roadHalfW0 - 0.055, -roadHalfW0 + 0.055,
        -roadHalfW1 - 0.055, -roadHalfW1 + 0.055, 0.012
      );
    }
    if (slice.nmvLineRight.visible) {
      updateMiteredQuad(
        slice.nmvLineRight,
        dx1, dy1, dz1, nx0, nz0, nx1, nz1,
        roadHalfW0 - 0.055, roadHalfW0 + 0.055,
        roadHalfW1 - 0.055, roadHalfW1 + 0.055, 0.012
      );
    }
  } else {
    slice.nmvLeft.visible = false;
    slice.nmvRight.visible = false;
    slice.nmvLineLeft.visible = false;
    slice.nmvLineRight.visible = false;
  }

  // Raised concrete dividers strictly between carriageway and NMV lane
  const isEvenTile = (((gx % 2) + 2) % 2) === 0;
  const showDivider = !isBridge && !isHaor && !sliceInter && env0.hasCenterDivider && strip0.hasNmvLane;
  slice.dividerLeft.visible = showDivider && !openLeftArm;
  slice.dividerRight.visible = showDivider && !openRightArm;
  if (showDivider) {
    const divMat = isEvenTile ? materials.darkSteel : materials.curbWhite;
    if (slice.dividerLeft.visible) {
      slice.dividerLeft.material = divMat;
      updateMiteredPrism(
        slice.dividerLeft,
        dx1, dy1, dz1, nx0, nz0, nx1, nz1,
        -(roadHalfW0 + 0.16), -(roadHalfW0 - 0.08),
        -(roadHalfW1 + 0.16), -(roadHalfW1 - 0.08),
        0, 0.24
      );
    }
    if (slice.dividerRight.visible) {
      slice.dividerRight.material = divMat;
      updateMiteredPrism(
        slice.dividerRight,
        dx1, dy1, dz1, nx0, nz0, nx1, nz1,
        roadHalfW0 - 0.08, roadHalfW0 + 0.16,
        roadHalfW1 - 0.08, roadHalfW1 + 0.16,
        0, 0.24
      );
    }
    const showShrub = (((gx % 3) + 3) % 3) === 1;
    slice.dividerShrubLeft.visible = showShrub && !openLeftArm;
    slice.dividerShrubRight.visible = showShrub && !openRightArm;
    slice.dividerShrubLeft.position.x = -(roadHalfW0 + 0.04);
    slice.dividerShrubRight.position.x = roadHalfW0 + 0.04;
  } else {
    slice.dividerShrubLeft.visible = false;
    slice.dividerShrubRight.visible = false;
  }

  const ruralSkirtMat = materials.getTintedStandard('#55873F', 0.94, 0.0);
  const urbanSkirtMat = materials.getTintedStandard('#787368', 0.93, 0.01);

  // Bamboo bridge vs full road curbs/footpaths
  slice.bridgeRails.visible = isBridge;
  slice.waterUnderBridge.visible = isBridge;
  if (isBridge) {
    updateMiteredQuad(
      slice.waterUnderBridge,
      dx1, dy1, dz1, nx0, nz0, nx1, nz1,
      -14, 14, -14, 14, -1.65
    );
    slice.curbLeft.visible = false;
    slice.curbRight.visible = false;
    slice.shoulderLeft.visible = false;
    slice.shoulderRight.visible = false;
    slice.drainLeft.visible = false;
    slice.drainRight.visible = false;
    slice.drainOpenSlit.visible = false;
    slice.drainWarnGroup.visible = false;
    slice.waterlogLeft.visible = false;
    slice.waterlogRight.visible = false;
    slice.footpathLeft.visible = false;
    slice.footpathRight.visible = false;
    slice.waterLeft.visible = false;
    slice.waterRight.visible = false;
    slice.haorRevetmentLeft.visible = false;
    slice.haorRevetmentRight.visible = false;
    slice.culvertGroup.visible = false;
    slice.waterfrontRail.visible = false;
    slice.skirtLeft.visible = true;
    slice.skirtRight.visible = true;
    slice.skirtLeft.material = ruralSkirtMat;
    slice.skirtRight.material = ruralSkirtMat;
    updateMiteredQuad(
      slice.skirtLeft,
      dx1, dy1, dz1, nx0, nz0, nx1, nz1,
      -47, -11, -47, -11, -0.02
    );
    updateMiteredQuad(
      slice.skirtRight,
      dx1, dy1, dz1, nx0, nz0, nx1, nz1,
      11, 47, 11, 47, -0.02
    );
    slice.socialDetail.visible = false;
    slice.vendorEncroachment.visible = false;
    slice.sideCornerLeft.visible = false;
    slice.sideCornerRight.visible = false;
    return;
  }

  const isDirtRural =
    effectiveSurface === 'mud_road' || effectiveSurface === 'wet_mud';

  const curbIn0 = strip0.curbInner * LANE_WORLD_WIDTH;
  const curbOut0 = strip0.curbOuter * LANE_WORLD_WIDTH;
  const curbIn1 = strip1.curbInner * LANE_WORLD_WIDTH;
  const curbOut1 = strip1.curbOuter * LANE_WORLD_WIDTH;

  const curbAccent = mapId === 'dhaka' ? materials.curbRed : materials.curbTeal;
  const curbMat = isHaor
    ? materials.concretePole
    : isEvenTile
      ? curbAccent
      : materials.curbWhite;
  const brokenCurbGap =
    !isRural &&
    !isHaor &&
    !sliceInter &&
    ROAD_TYPOLOGIES[env0.typology].hasDamagePatches &&
    (((gx % 19) + 19) % 19 === 7);
  slice.curbLeft.visible = !isDirtRural && !openLeftArm && !(brokenCurbGap && gx % 2 === 0);
  slice.curbRight.visible = !isDirtRural && !openRightArm && !(brokenCurbGap && gx % 2 !== 0);
  if (!isDirtRural) {
    if (slice.curbLeft.visible) {
      slice.curbLeft.material = curbMat;
      updateMiteredPrism(
        slice.curbLeft,
        dx1, dy1, dz1, nx0, nz0, nx1, nz1,
        -curbOut0, -curbIn0, -curbOut1, -curbIn1, 0, 0.14
      );
    }
    if (slice.curbRight.visible) {
      slice.curbRight.material = curbMat;
      updateMiteredPrism(
        slice.curbRight,
        dx1, dy1, dz1, nx0, nz0, nx1, nz1,
        curbIn0, curbOut0, curbIn1, curbOut1, 0, 0.14
      );
    }
  }

  const shOut0 = strip0.shoulderOuter * LANE_WORLD_WIDTH;
  const shOut1 = strip1.shoulderOuter * LANE_WORLD_WIDTH;
  const shCenter0 = (curbOut0 + shOut0) * 0.5;
  slice.shoulderLeft.visible = !openLeftArm;
  slice.shoulderRight.visible = !openRightArm;
  slice.shoulderLeft.material = isDirtRural ? materials.grassGreen : materials.shoulderEarth;
  slice.shoulderRight.material = isDirtRural ? materials.grassGreen : materials.shoulderEarth;
  if (slice.shoulderLeft.visible) {
    updateMiteredQuad(
      slice.shoulderLeft,
      dx1, dy1, dz1, nx0, nz0, nx1, nz1,
      -shOut0, -curbOut0, -shOut1, -curbOut1, 0.02
    );
  }
  if (slice.shoulderRight.visible) {
    updateMiteredQuad(
      slice.shoulderRight,
      dx1, dy1, dz1, nx0, nz0, nx1, nz1,
      curbOut0, shOut0, curbOut1, shOut1, 0.02
    );
  }

  // Urban concrete drains
  if (env0.hasOpenDrain && !isHaor && !sliceInter && !openLeftArm && !openRightArm) {
    const missingRightSlab = (((gx % 11) + 11) % 11) === 4;
    slice.drainLeft.visible = true;
    updateMiteredPrism(
      slice.drainLeft,
      dx1, dy1, dz1, nx0, nz0, nx1, nz1,
      -(shCenter0 + 0.23), -(shCenter0 - 0.23),
      -(shCenter0 + 0.23), -(shCenter0 - 0.23),
      0.01, 0.09
    );
    slice.drainRight.visible = !missingRightSlab;
    if (!missingRightSlab) {
      updateMiteredPrism(
        slice.drainRight,
        dx1, dy1, dz1, nx0, nz0, nx1, nz1,
        shCenter0 - 0.23, shCenter0 + 0.23,
        shCenter0 - 0.23, shCenter0 + 0.23,
        0.01, 0.09
      );
    }
    slice.drainOpenSlit.visible = missingRightSlab;
    if (missingRightSlab) {
      updateMiteredQuad(
        slice.drainOpenSlit,
        dx1, dy1, dz1, nx0, nz0, nx1, nz1,
        shCenter0 - 0.22, shCenter0 + 0.22,
        shCenter0 - 0.22, shCenter0 + 0.22,
        0.015
      );
    }
    slice.drainWarnGroup.visible = missingRightSlab;
    slice.drainWarnGroup.position.set(shCenter0 + 0.16, 0.04, 0.4);
  } else {
    slice.drainLeft.visible = false;
    slice.drainRight.visible = false;
    slice.drainOpenSlit.visible = false;
    slice.drainWarnGroup.visible = false;
  }

  // Localized roadside waterlogging
  if (env0.hasWaterlogging && !isHaor && !sliceInter) {
    const curbCenter0 = (curbIn0 + curbOut0) * 0.5;
    const gutterX = Math.max(roadHalfW0 + 0.35, curbCenter0 - 0.55);
    slice.waterlogLeft.visible = gx % 2 === 0 && !openLeftArm;
    slice.waterlogRight.visible = gx % 2 === 1 && !openRightArm;
    if (slice.waterlogLeft.visible) {
      updateMiteredQuad(
        slice.waterlogLeft,
        dx1, dy1, dz1, nx0, nz0, nx1, nz1,
        -(gutterX + 0.58), -(gutterX - 0.58),
        -(gutterX + 0.58), -(gutterX - 0.58),
        0.016
      );
    }
    if (slice.waterlogRight.visible) {
      updateMiteredQuad(
        slice.waterlogRight,
        dx1, dy1, dz1, nx0, nz0, nx1, nz1,
        gutterX - 0.58, gutterX + 0.58,
        gutterX - 0.58, gutterX + 0.58,
        0.016
      );
    }
  } else {
    slice.waterlogLeft.visible = false;
    slice.waterlogRight.visible = false;
  }

  // Footpath (mitered raised slab)
  const walkOut0 = strip0.walkOuter * LANE_WORLD_WIDTH;
  const walkOut1 = strip1.walkOuter * LANE_WORLD_WIDTH;
  const fpMat = isDirtRural ? ruralSkirtMat : materials.footpath;
  slice.footpathLeft.visible = !openLeftArm;
  slice.footpathRight.visible = !openRightArm;
  if (slice.footpathLeft.visible) {
    slice.footpathLeft.material = fpMat;
    updateMiteredPrism(
      slice.footpathLeft,
      dx1, dy1, dz1, nx0, nz0, nx1, nz1,
      -walkOut0, -shOut0, -walkOut1, -shOut1, 0, 0.14
    );
  }
  if (slice.footpathRight.visible) {
    slice.footpathRight.material = fpMat;
    updateMiteredPrism(
      slice.footpathRight,
      dx1, dy1, dz1, nx0, nz0, nx1, nz1,
      shOut0, walkOut0, shOut1, walkOut1, 0, 0.14
    );
  }

  const slotIdx = Math.floor(sampleX0 / BUILDING_DEPTH_X);
  const rightSlotRole = resolveSlotArrangementRole(
    mapId,
    slotIdx,
    1,
    env0.biome,
    env0.district.archTheme,
    isRural
  );
  const isRightWaterfront = rightSlotRole === 'waterfront_ghat' && layout.waterInner !== null;

  const skirtMat = isRural || env0.biome === 'tea_valley' ? ruralSkirtMat : urbanSkirtMat;

  if (isHaor) {
    slice.skirtLeft.visible = false;
    slice.skirtRight.visible = false;
    slice.waterLeft.visible = true;
    slice.waterRight.visible = true;
    updateMiteredQuad(
      slice.waterLeft,
      dx1, dy1, dz1, nx0, nz0, nx1, nz1,
      -(walkOut0 + 120.5), -(walkOut0 + 0.5),
      -(walkOut1 + 120.5), -(walkOut1 + 0.5),
      -0.45
    );
    updateMiteredQuad(
      slice.waterRight,
      dx1, dy1, dz1, nx0, nz0, nx1, nz1,
      walkOut0 + 0.5, walkOut0 + 120.5,
      walkOut1 + 0.5, walkOut1 + 120.5,
      -0.45
    );
    slice.haorRevetmentLeft.visible = true;
    slice.haorRevetmentRight.visible = true;
    slice.haorRevetmentLeft.position.x = -(walkOut0 + 0.52);
    slice.haorRevetmentRight.position.x = walkOut0 + 0.52;
    slice.waterfrontRail.visible = false;
    slice.culvertGroup.visible = false;
  } else {
    slice.haorRevetmentLeft.visible = false;
    slice.haorRevetmentRight.visible = false;
    slice.skirtLeft.visible = !openLeftArm;
    if (slice.skirtLeft.visible) {
      slice.skirtLeft.material = skirtMat;
      updateMiteredQuad(
        slice.skirtLeft,
        dx1, dy1, dz1, nx0, nz0, nx1, nz1,
        -(walkOut0 + 44), -walkOut0,
        -(walkOut1 + 44), -walkOut1,
        -0.02
      );
    }
    slice.waterLeft.visible = false;

    if (isRightWaterfront && !openRightArm) {
      slice.waterRight.visible = true;
      updateMiteredQuad(
        slice.waterRight,
        dx1, dy1, dz1, nx0, nz0, nx1, nz1,
        walkOut0, walkOut0 + 120,
        walkOut1, walkOut1 + 120,
        -0.45
      );
      slice.skirtRight.visible = false;
      slice.waterfrontRail.visible = true;
      slice.waterfrontRail.position.set(walkOut0 + 0.08, 0.14, 0);
    } else {
      slice.waterRight.visible = false;
      slice.waterfrontRail.visible = false;
      slice.skirtRight.visible = !openRightArm;
      if (slice.skirtRight.visible) {
        slice.skirtRight.material = skirtMat;
        updateMiteredQuad(
          slice.skirtRight,
          dx1, dy1, dz1, nx0, nz0, nx1, nz1,
          walkOut0, walkOut0 + 44,
          walkOut1, walkOut1 + 44,
          -0.02
        );
      }
    }

    slice.culvertGroup.visible = env0.isChharaCulvert;
    if (env0.isChharaCulvert) {
      slice.culvertGroup.children[0].position.x = -(walkOut0 + 0.12);
      slice.culvertGroup.children[1].position.x = walkOut0 + 0.12;
    }
  }

  const showShoulderBricks =
    !isRural &&
    !isHaor &&
    !sliceInter &&
    !openRightArm &&
    (env0.district.archTheme === 'commercial' ||
      env0.district.archTheme === 'flyover' ||
      env0.district.archTheme === 'old_town') &&
    ((((gx % 17) + 17) % 17 === 7) || (((gx % 13) + 13) % 13 === 11));
  slice.socialDetail.visible = showShoulderBricks;
  if (showShoulderBricks) {
    const brickSide = (((gx % 2) + 2) % 2 === 0 ? 1 : -1);
    slice.socialDetail.position.set(brickSide * shCenter0, 0.02, 0);
  }

  const showEncroachment =
    !isRural &&
    !isHaor &&
    !sliceInter &&
    !isRightWaterfront &&
    !openLeftArm &&
    !openRightArm &&
    (env0.district.archTheme === 'old_town' ||
      env0.district.archTheme === 'bazaar' ||
      env0.district.archTheme === 'commercial') &&
    ((((gx % 7) + 7) % 7 === 3) || (((gx % 13) + 13) % 13 === 5));
  slice.vendorEncroachment.visible = showEncroachment;
  if (showEncroachment) {
    const encSide = (((gx % 26) + 26) % 26) < 13 ? -1 : 1;
    slice.vendorEncroachment.position.set(encSide * (walkOut0 - 0.22), 0.14, 0);
  }
}

function buildSignPlane(
  tex: THREE.Texture,
  width: number,
  height: number
): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex,
    roughness: 0.42,
    metalness: 0.05,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
}

function addBusinessMicroProps(
  group: THREE.Group,
  shop: ShopIdentity,
  materials: MaterialLibrary,
  textures: ProceduralTextureSet,
  zCenter = 0
): void {
  const bType = shop.businessType;
  if (bType === 'tea_eatery') {
    const bench = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.34, 1.35),
      materials.woodTimber
    );
    bench.position.set(-0.28, 0.17, zCenter - 1.15);
    bench.castShadow = true;
    const stool1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.17, 0.34, 8),
      materials.getTintedStandard('#DC2626', 0.45, 0.05)
    );
    stool1.position.set(-0.26, 0.17, zCenter + 1.1);
    const stool2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.17, 0.34, 8),
      materials.getTintedStandard('#1D4ED8', 0.45, 0.05)
    );
    stool2.position.set(-0.24, 0.17, zCenter + 1.55);
    const kettleCounter = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.78, 0.65),
      materials.woodTimber
    );
    kettleCounter.position.set(-0.22, 0.39, zCenter + 0.35);
    const kettle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.22, 10),
      materials.chromeMetal
    );
    kettle.position.set(-0.22, 0.89, zCenter + 0.35);
    group.add(bench, stool1, stool2, kettleCounter, kettle);
  } else if (bType === 'general_local') {
    for (const [bz, col] of [[zCenter - 1.15, '#D97706'], [zCenter + 1.1, '#16A34A']] as const) {
      const basket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.16, 0.28, 8),
        materials.bambooFence
      );
      basket.position.set(-0.24, 0.14, bz);
      const pile = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 7, 6),
        materials.getTintedStandard(col, 0.8, 0.02)
      );
      pile.scale.y = 0.65;
      pile.position.set(-0.24, 0.28, bz);
      group.add(basket, pile);
    }
    const sack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.24, 0.56, 9),
      materials.getTintedStandard('#FFFFFF', 0.9, 0.02, textures.juteAlbedo)
    );
    sack.position.set(-0.24, 0.28, zCenter + 1.65);
    group.add(sack);
  } else if (bType === 'fashion_craft') {
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 1.85, 6),
      materials.chromeMetal
    );
    rod.rotation.x = Math.PI * 0.5;
    rod.position.set(-0.28, 2.24, zCenter);
    group.add(rod);
    const cloths = ['#E11D48', '#F59E0B', '#0D9488', '#7C3AED'];
    for (let i = 0; i < cloths.length; i++) {
      const drape = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.92, 0.32),
        materials.getTintedStandard(cloths[i], 0.85, 0.02)
      );
      drape.position.set(-0.28, 1.78, zCenter - 0.65 + i * 0.42);
      group.add(drape);
    }
  } else if (bType === 'pharmacy_care') {
    const crossV = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.54, 0.18),
      materials.getTintedStandard('#10B981', 0.35, 0.1)
    );
    crossV.position.set(-0.26, 2.05, zCenter + 2.2);
    const crossH = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.18, 0.54),
      materials.getTintedStandard('#10B981', 0.35, 0.1)
    );
    crossH.position.set(-0.26, 2.05, zCenter + 2.2);
    group.add(crossV, crossH);
  } else if (bType === 'bookshop_stationery') {
    const rack = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 1.15, 1.55),
      materials.woodTimber
    );
    rack.position.set(-0.22, 0.58, zCenter - 0.85);
    group.add(rack);
    const bookColors = ['#DC2626', '#2563EB', '#F59E0B', '#059669'];
    for (let b = 0; b < 4; b++) {
      const bookRow = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.24, 0.28),
        materials.getTintedStandard(bookColors[b], 0.72, 0.02)
      );
      bookRow.position.set(-0.36, 0.82, zCenter - 1.35 + b * 0.34);
      group.add(bookRow);
    }
  } else if (bType === 'bakery_sweets') {
    const vitrine = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 1.08, 1.6),
      materials.warmLampGlow
    );
    vitrine.position.set(-0.22, 0.6, zCenter);
    group.add(vitrine);
  }
}

function addRooftopWaterTankAndKiteStrings(
  group: THREE.Group,
  totalH: number,
  materials: MaterialLibrary,
  hasTank: boolean,
  zOffset = -1.2,
  xOffset = 1.8
): void {
  if (!hasTank) return;
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.56, 1.18, 12),
    materials.getTintedStandard('#141619', 0.45, 0.15)
  );
  tank.position.set(xOffset, totalH + 0.59, zOffset);
  tank.castShadow = true;
  group.add(tank);
}

function buildShopBuildingGroup(
  prop: PropEntity,
  materials: MaterialLibrary,
  textures: ProceduralTextureSet
): THREE.Group {
  const group = new THREE.Group();
  const shop: ShopIdentity | undefined = prop.shop;
  const stories = shop?.appearance.stories ?? (prop.archTheme === 'commercial' ? 4 : 3);
  const widthX = 5.1;
  const lengthZ = 7.1;
  const floorH = 3.15;
  const totalH = stories * floorH + 0.55;

  const wallHex = shop?.appearance.wallColor ?? '#E8D6B9';
  const trimHex = shop?.appearance.trimColor ?? '#C84B31';
  const awningHex = shop?.appearance.awningColor ?? '#059669';
  const isHall = prop.kind === 'UNIVERSITY_HALL' || shop?.appearance.isUniversityHall;
  const slotIdx = shop?.slotIndex ?? prop.variant;
  const archTheme = prop.archTheme ?? 'bazaar';
  const districtId = prop.districtId ?? shop?.districtId ?? '';

  const trimMat = materials.getTintedStandard(trimHex, 0.78, 0.05);
  const awningMat = materials.getTintedStandard(awningHex, 0.52, 0.25, textures.tinRoofAlbedo);

  // =========================================================================
  // STYLE 1: DHAKA BOULEVARD MASJID OR RESIDENTIAL COMPOUND GATE (Dhanmondi / Uttara)
  // =========================================================================
  if (archTheme === 'boulevard' && Math.abs(slotIdx) % 11 === 5) {
    const masjidCream = materials.getTintedStandard('#FAF6EE', 0.85, 0.02);
    const masjidGreen = materials.getTintedStandard('#047857', 0.65, 0.06);
    const body = new THREE.Mesh(new THREE.BoxGeometry(widthX, 9.2, lengthZ), masjidCream);
    body.position.set(widthX * 0.5, 4.6, 0);
    body.castShadow = true;
    group.add(body);

    const portal = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.6, 3.2), masjidGreen);
    portal.position.set(-0.08, 1.8, 0);
    const portalArch = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, 0.5, 14, 1, false, 0, Math.PI),
      masjidCream
    );
    portalArch.rotation.z = Math.PI * 0.5;
    portalArch.position.set(-0.06, 3.55, 0);
    group.add(portal, portalArch);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.65, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      masjidGreen
    );
    dome.position.set(1.8, 9.2, 0);
    const domeSpire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.08, 0.85, 8),
      materials.nmvGoldLine
    );
    domeSpire.position.set(1.8, 11.2, 0);

    const minar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 13.4, 10), masjidCream);
    minar.position.set(0.55, 6.7, -2.6);
    const minarCap = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.25, 10), masjidGreen);
    minarCap.position.set(0.55, 14.0, -2.6);
    group.add(dome, domeSpire, minar, minarCap);
    return group;
  }

  if (archTheme === 'boulevard' && Math.abs(slotIdx) % 4 === 2) {
    // Residential boundary wall + wrought-iron sliding gate + recessed apartment block
    const aptH = Math.max(10.5, totalH);
    const aptMat = materials.getTintedStandard(wallHex, 0.84, 0.03);
    const aptBody = new THREE.Mesh(new THREE.BoxGeometry(widthX - 1.4, aptH, lengthZ), aptMat);
    aptBody.position.set(1.6 + (widthX - 1.4) * 0.5, aptH * 0.5, 0);
    aptBody.castShadow = true;
    group.add(aptBody);

    for (let fl = 1; fl < Math.max(3, stories); fl++) {
      const fy = fl * floorH + 1.4;
      for (const wz of [-1.8, 0, 1.8]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.2, 1.1), materials.darkWindowGlass);
        win.position.set(1.58, fy, wz);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 1.35), materials.wroughtIronGrille);
        rail.position.set(1.36, fy - 0.35, wz);
        group.add(win, rail);
      }
    }

    const wallMat = materials.getTintedStandard('#E7DEC8', 0.88, 0.02);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.05, 2.2), wallMat);
    leftWall.position.set(0.16, 1.02, -2.42);
    const rightWall = leftWall.clone();
    rightWall.position.z = 2.42;

    const copingL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 2.24), trimMat);
    copingL.position.set(0.16, 2.08, -2.42);
    const copingR = copingL.clone();
    copingR.position.z = 2.42;

    const gateLeaves = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 1.85, 2.58),
      materials.wroughtIronGrille
    );
    gateLeaves.position.set(0.14, 0.96, 0);

    const bougainvillea = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 8, 6),
      materials.foliageEmerald
    );
    bougainvillea.scale.set(0.8, 0.7, 1.6);
    bougainvillea.position.set(0.24, 2.25, -2.35);
    const blossom = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 7, 5),
      materials.getTintedStandard('#DB2777', 0.75, 0)
    );
    blossom.position.set(0.18, 2.45, -2.25);

    group.add(leftWall, rightWall, copingL, copingR, gateLeaves, bougainvillea, blossom);
    addRooftopWaterTankAndKiteStrings(group, aptH, materials, true, -1.2, 2.8);
    return group;
  }

  // =========================================================================
  // STYLE 2: OLD DHAKA & SADARGHAT NARROW STAGGERED SHOP-HOUSES (ZERO GLASS BOXES)
  // =========================================================================
  if (archTheme === 'old_town' || (archTheme === 'riverfront' && districtId.startsWith('dhaka_'))) {
    const heritageTrimMat = materials.getTintedStandard('#9C543B', 0.88, 0.02);
    const subBays = [
      { z: -1.78, len: 3.44, h: Math.min(3, stories) * 3.15 + 0.75, xOff: 0.0, plasterHex: wallHex },
      {
        z: 1.78,
        len: 3.52,
        h: Math.max(2, stories - (slotIdx % 2 === 0 ? 1 : 0)) * 3.1 + 0.65,
        xOff: 0.18,
        plasterHex: slotIdx % 2 === 0 ? '#D49A7A' : '#DFC394',
      },
    ];

    for (let idx = 0; idx < subBays.length; idx++) {
      const sb = subBays[idx];
      const subPlasterMat = materials.getTintedStandard(
        sb.plasterHex,
        0.9,
        0.01,
        textures.weatheredPlasterAlbedo
      );
      const subBody = new THREE.Mesh(
        new THREE.BoxGeometry(widthX - sb.xOff, sb.h, sb.len),
        subPlasterMat
      );
      subBody.position.set(sb.xOff + (widthX - sb.xOff) * 0.5, sb.h * 0.5, sb.z);
      subBody.castShadow = true;
      subBody.receiveShadow = true;
      group.add(subBody);

      // Pilasters + ground shutters + hanging tarpaulin awnings
      for (const pz of [sb.z - sb.len * 0.47, sb.z + sb.len * 0.47]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.18, sb.h, 0.2), heritageTrimMat);
        pil.position.set(sb.xOff - 0.02, sb.h * 0.5, pz);
        group.add(pil);
      }
      const shutter = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 2.08, sb.len * 0.78),
        materials.shutterSteel
      );
      shutter.position.set(sb.xOff - 0.02, 1.04, sb.z);
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.09, sb.len * 0.86),
        idx === 0 ? awningMat : materials.getTintedStandard('#0D9488', 0.6, 0.15, textures.tinRoofAlbedo)
      );
      awning.position.set(sb.xOff - 0.42, 2.34, sb.z);
      awning.rotation.z = 0.28;
      group.add(shutter, awning);

      // Arched upper windows + cantilevered wrought-iron balconies (cleanly clear above signboard)
      const subFloors = Math.max(2, Math.floor(sb.h / 3.1));
      for (let fl = 1; fl < subFloors; fl++) {
        const fy = fl * 3.15 + 1.48;
        for (const wz of [sb.z - 0.82, sb.z + 0.82]) {
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.08, 0.72), materials.darkWindowGlass);
          win.position.set(sb.xOff - 0.02, fy, wz);
          const archCap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.39, 0.39, 0.14, 10, 1, false, 0, Math.PI),
            heritageTrimMat
          );
          archCap.rotation.z = Math.PI * 0.5;
          archCap.position.set(sb.xOff - 0.03, fy + 0.52, wz);
          const sill = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.84), heritageTrimMat);
          sill.position.set(sb.xOff - 0.05, fy - 0.56, wz);
          group.add(win, archCap, sill);
        }
        if (fl === 1) {
          const balcSlab = new THREE.Mesh(
            new THREE.BoxGeometry(0.7, 0.13, sb.len * 0.72),
            heritageTrimMat
          );
          balcSlab.position.set(sb.xOff - 0.35, fy - 0.7, sb.z);
          const grilleRail = new THREE.Mesh(
            new THREE.BoxGeometry(0.06, 0.66, sb.len * 0.7),
            materials.wroughtIronGrille
          );
          grilleRail.position.set(sb.xOff - 0.68, fy - 0.32, sb.z);
          group.add(balcSlab, grilleRail);

          // Hanging dried laundry on Old Dhaka balconies
          if (Math.abs(slotIdx + idx) % 2 === 1) {
            for (let l = 0; l < 2; l++) {
              const cloth = new THREE.Mesh(
                new THREE.BoxGeometry(0.04, 0.44, 0.36),
                materials.getTintedStandard(l === 0 ? '#E11D48' : '#0284C7', 0.85, 0.02)
              );
              cloth.position.set(sb.xOff - 0.72, fy - 0.36, sb.z - 0.35 + l * 0.7);
              group.add(cloth);
            }
          }
        }
      }

      // Roof cornice parapet + occasional unfinished brick extension / rebar rods
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, sb.len), heritageTrimMat);
      parapet.position.set(sb.xOff + 0.12, sb.h + 0.31, sb.z);
      group.add(parapet);

      if (idx === 1 && Math.abs(slotIdx) % 3 === 1) {
        const brickShed = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 2.0, 2.2),
          materials.brickWall
        );
        brickShed.position.set(sb.xOff + 1.8, sb.h + 1.0, sb.z);
        brickShed.castShadow = true;
        group.add(brickShed);
        for (const rz of [-0.95, 0, 0.95]) {
          const rebar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.022, 0.022, 0.72, 5),
            materials.darkSteel
          );
          rebar.position.set(sb.xOff + 0.7, sb.h + 2.32, sb.z + rz);
          group.add(rebar);
        }
      }
    }

    // Crisp Bengali signboard tucked neatly between awning and 1st-floor balcony
    if (shop) {
      const signTex = textures.getShopSignTexture(shop);
      const signBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 3.65), materials.darkSteel);
      signBack.position.set(-0.14, 2.86, -0.45);
      const signFront = buildSignPlane(signTex, 3.56, 0.7);
      signFront.rotation.y = -Math.PI * 0.5;
      signFront.position.set(-0.22, 2.86, -0.45);
      group.add(signBack, signFront);
      addBusinessMicroProps(group, shop, materials, textures, -0.4);
    }
    addRooftopWaterTankAndKiteStrings(group, subBays[0].h, materials, true, -1.6, 1.8);
    return group;
  }

  // =========================================================================
  // STYLE 3: CHATTOGRAM HILLSIDE RETAINING WALLS (GEC / Foy's Lake ONLY)
  // =========================================================================
  if (archTheme === 'hills') {
    // Stepped concrete retaining wall + sloped hillside berm + perched hill houses above
    const retWall = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 3.2, lengthZ),
      materials.getTintedStandard('#949087', 0.9, 0.03)
    );
    retWall.position.set(0.58, 1.6, 0);
    retWall.castShadow = true;
    retWall.receiveShadow = true;

    const coping = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.2, lengthZ), materials.concretePole);
    coping.position.set(0.58, 3.25, 0);

    const hillSlope = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 2.8, lengthZ),
      materials.foliageEmerald
    );
    hillSlope.position.set(3.2, 2.3, 0);
    hillSlope.rotation.z = 0.28;

    const houseBody = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 4.2, 4.8),
      materials.getTintedStandard(wallHex, 0.84, 0.02)
    );
    houseBody.position.set(3.4, 4.5, 0);
    houseBody.castShadow = true;

    const tinPitched = new THREE.Mesh(
      new THREE.ConeGeometry(3.4, 1.4, 4),
      materials.getTintedStandard(awningHex, 0.45, 0.4, textures.tinRoofAlbedo)
    );
    tinPitched.rotation.y = Math.PI * 0.25;
    tinPitched.position.set(3.4, 7.25, 0);
    tinPitched.castShadow = true;

    // Ground storefront pocket inset neatly at base of retaining wall on shop slots
    const stallRecess = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.25, 3.8), materials.shutterSteel);
    stallRecess.position.set(0.02, 1.15, 0);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 4.2), awningMat);
    awning.position.set(-0.42, 2.55, 0);
    awning.rotation.z = 0.26;
    group.add(retWall, coping, hillSlope, houseBody, tinPitched, stallRecess, awning);

    if (shop) {
      const signTex = textures.getShopSignTexture(shop);
      const signFront = buildSignPlane(signTex, 3.8, 0.88);
      signFront.rotation.y = -Math.PI * 0.5;
      signFront.position.set(-0.18, 3.3, 0);
      group.add(signFront);
      addBusinessMicroProps(group, shop, materials, textures, 0);
    }
    return group;
  }

  // =========================================================================
  // STYLE 4: CHATTOGRAM PORT WAREHOUSES + STACKED CONTAINERS (ctg_port)
  // =========================================================================
  if (archTheme === 'port') {
    const whMat = materials.getTintedStandard('#CBD5E1', 0.72, 0.16, textures.tinRoofAlbedo);
    const warehouse = new THREE.Mesh(new THREE.BoxGeometry(widthX - 0.6, 5.4, lengthZ), whMat);
    warehouse.position.set((widthX - 0.6) * 0.5, 2.7, 0);
    warehouse.castShadow = true;
    const dockRoof = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.16, lengthZ * 0.9), awningMat);
    dockRoof.position.set(-0.45, 2.95, 0);
    dockRoof.rotation.z = 0.22;
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, lengthZ * 0.8), materials.shutterSteel);
    shutter.position.set(-0.02, 1.2, 0);
    group.add(warehouse, dockRoof, shutter);

    // Stacked maritime shipping containers visible behind port bay
    const c1Color = slotIdx % 2 === 0 ? '#B91C1C' : '#1D4ED8';
    const c2Color = slotIdx % 2 === 0 ? '#0D9488' : '#D97706';
    const container1 = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 2.3, 4.8),
      materials.getTintedStandard(c1Color, 0.5, 0.35, textures.tinRoofAlbedo)
    );
    container1.position.set(3.4, 6.55, -0.6);
    const container2 = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 2.3, 4.8),
      materials.getTintedStandard(c2Color, 0.5, 0.35, textures.tinRoofAlbedo)
    );
    container2.position.set(3.4, 8.88, 0.5);
    group.add(container1, container2);

    if (shop) {
      const signTex = textures.getShopSignTexture(shop);
      const signFront = buildSignPlane(signTex, 4.1, 0.92);
      signFront.rotation.y = -Math.PI * 0.5;
      signFront.position.set(-0.18, 3.6, 0);
      group.add(signFront);
      addBusinessMicroProps(group, shop, materials, textures, 0);
    }
    return group;
  }

  // =========================================================================
  // STYLE 5: COMMON BASE + CAMPUS (CURZON HALL), CONCRETE JUNGLE (AC/REBAR/SCAFFOLDING), COASTAL & SYLHET GABLES
  // =========================================================================
  const isUnfinishedConcrete =
    !isHall &&
    (archTheme === 'commercial' || archTheme === 'flyover' || archTheme === 'bazaar') &&
    Math.abs(slotIdx) % 5 === 1;
  const hasBambooScaffold =
    !isHall &&
    (archTheme === 'commercial' || archTheme === 'flyover' || archTheme === 'bazaar') &&
    Math.abs(slotIdx) % 7 === 3;
  const heightVariance = isHall ? 0 : (((Math.abs(slotIdx) % 3) - 1) * 1.05);
  const blockH = Math.max(6.2, totalH + heightVariance);

  const wallMat = isHall
    ? materials.brickWall
    : isUnfinishedConcrete
      ? materials.getTintedStandard('#B5AA99', 0.92, 0.02, textures.weatheredPlasterAlbedo)
      : materials.getTintedStandard(wallHex, 0.86, 0.02, textures.weatheredPlasterAlbedo);

  const body = new THREE.Mesh(new THREE.BoxGeometry(widthX, blockH, lengthZ), wallMat);
  body.position.set(widthX * 0.5, blockH * 0.5, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const isCommercialBlock = archTheme === 'commercial' || archTheme === 'flyover';
  const pilasterMat = isCommercialBlock ? materials.concretePole : trimMat;
  for (const pz of [-lengthZ * 0.48, lengthZ * 0.48]) {
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.18, blockH, 0.24), pilasterMat);
    pilaster.position.set(-0.02, blockH * 0.5, pz);
    group.add(pilaster);
  }

  const shutter = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 2.25, lengthZ * 0.78),
    materials.shutterSteel
  );
  shutter.position.set(-0.02, 1.15, 0);
  const transom = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.24, lengthZ * 0.76),
    materials.warmLampGlow
  );
  transom.position.set(-0.03, 2.42, 0);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.11, lengthZ * 0.86), awningMat);
  awning.position.set(-0.46, 2.68, 0);
  awning.rotation.z = 0.28;
  awning.castShadow = true;
  group.add(shutter, transom, awning);

  if (shop) {
    const signTex = textures.getShopSignTexture(shop);
    const signBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.06, 4.4), materials.darkSteel);
    signBack.position.set(-0.14, 3.44, 0);
    const signFront = buildSignPlane(signTex, 4.28, 0.96);
    signFront.rotation.y = -Math.PI * 0.5;
    signFront.position.set(-0.22, 3.44, 0);
    group.add(signBack, signFront);
    addBusinessMicroProps(group, shop, materials, textures, 0);
  }

  const isCommercialOrFlyover = archTheme === 'commercial' || archTheme === 'flyover';
  const isSylhetGable =
    districtId.startsWith('syl_') || shop?.appearance.roofStyle === 'pitched_gable';
  const isCoastal = archTheme === 'coastal' || shop?.appearance.roofStyle === 'coastal_sloped';

  for (let fl = 1; fl < stories; fl++) {
    const fy = fl * floorH + 1.4;
    if (fy + 0.8 > blockH) break;
    if (isCommercialOrFlyover) {
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.34, lengthZ * 0.96),
        materials.concretePole
      );
      band.position.set(-0.04, fy - 0.92, 0);
      const ribbon = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 1.32, lengthZ * 0.82),
        materials.darkWindowGlass
      );
      ribbon.position.set(-0.02, fy, 0);
      group.add(band, ribbon);

      for (const lz of [-2.4, -0.8, 0.8, 2.4]) {
        const louver = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.65, 0.1), materials.concretePole);
        louver.position.set(-0.12, fy, lz);
        group.add(louver);
      }

      if (fl === 1 || fl === 2) {
        const acBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.48, 0.68),
          materials.curbWhite
        );
        acBox.position.set(-0.14, fy - 0.35, fl % 2 === 1 ? -2.3 : 2.3);
        const acFan = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.16, 0.04, 10),
          materials.darkSteel
        );
        acFan.rotation.z = Math.PI * 0.5;
        acFan.position.set(-0.29, fy - 0.35, fl % 2 === 1 ? -2.3 : 2.3);
        group.add(acBox, acFan);
      }
    } else {
      for (const wz of [-1.9, 0, 1.9]) {
        const win = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 1.15, 1.05),
          materials.darkWindowGlass
        );
        win.position.set(-0.02, fy, wz);
        group.add(win);

        if (isHall) {
          const arch = new THREE.Mesh(
            new THREE.CylinderGeometry(0.56, 0.56, 0.16, 10, 1, false, 0, Math.PI),
            materials.curbWhite
          );
          arch.rotation.z = Math.PI * 0.5;
          arch.position.set(-0.04, fy + 0.54, wz);
          group.add(arch);
        } else {
          const chhajja = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 1.3), trimMat);
          chhajja.position.set(-0.18, fy + 0.64, wz);
          group.add(chhajja);
        }
      }

      if (shop?.appearance.hasBalcony && fl === 1) {
        const balcSlab = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 3.4), trimMat);
        balcSlab.position.set(-0.35, fy - 0.68, 0);
        const balcRail = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.62, 3.35),
          materials.wroughtIronGrille
        );
        balcRail.position.set(-0.68, fy - 0.32, 0);
        group.add(balcSlab, balcRail);

        if (Math.abs(slotIdx) % 2 === 0) {
          const shirtHang = new THREE.Mesh(
            new THREE.BoxGeometry(0.04, 0.46, 0.42),
            materials.getTintedStandard('#F59E0B', 0.85, 0.02)
          );
          shirtHang.position.set(-0.72, fy - 0.36, 0.55);
          group.add(shirtHang);
        }
      }
    }
  }

  // Timber veranda posts for Sylhet urban shop-houses
  if (isSylhetGable) {
    for (const vz of [-2.8, 0, 2.8]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.075, 2.55, 7),
        materials.woodTimber
      );
      post.position.set(-0.52, 1.28, vz);
      group.add(post);
    }
  }

  // Bamboo scaffolding on select urban construction fronts
  if (hasBambooScaffold) {
    const scafH = Math.max(6.2, blockH - 1.2);
    for (const sz of [-2.7, -0.9, 0.9, 2.7]) {
      const vPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.052, scafH, 6),
        materials.bambooRaw
      );
      vPole.position.set(-0.55, scafH * 0.5 + 2.8, sz);
      group.add(vPole);
    }
    for (const sy of [4.2, 6.6, 9.0]) {
      if (sy > scafH + 1.8) break;
      const hPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 5.8, 6),
        materials.bambooRaw
      );
      hPole.rotation.x = Math.PI * 0.5;
      hPole.position.set(-0.55, sy, 0);
      group.add(hPole);
    }
    const greenMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 2.4, 5.4),
      materials.getTintedStandard('#15803D', 0.9, 0.0)
    );
    greenMesh.position.set(-0.52, 5.4, 0);
    group.add(greenMesh);
  }

  // Roofline variation: Curzon finials, Sylhet pitched tin gables, Coastal sloped tin, unfinished rebar slab, or rooftop shed
  if (isHall) {
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.68, lengthZ), materials.curbWhite);
    cornice.position.set(0.14, blockH + 0.34, 0);
    group.add(cornice);
    for (const tz of [-lengthZ * 0.45, lengthZ * 0.45]) {
      const turret = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.34, 1.65, 8),
        materials.brickWall
      );
      turret.position.set(0.18, blockH + 0.85, tz);
      const domeCap = new THREE.Mesh(
        new THREE.ConeGeometry(0.38, 0.72, 8),
        materials.curbWhite
      );
      domeCap.position.set(0.18, blockH + 1.98, tz);
      group.add(turret, domeCap);
    }
  } else if (isSylhetGable || isCoastal) {
    const roofSlope = new THREE.Mesh(
      new THREE.ConeGeometry(lengthZ * 0.66, 1.85, 4),
      materials.getTintedStandard(isCoastal ? '#0D9488' : '#B91C1C', 0.44, 0.42, textures.tinRoofAlbedo)
    );
    roofSlope.rotation.y = Math.PI * 0.25;
    roofSlope.scale.set(0.78, 1.0, 1.04);
    roofSlope.position.set(widthX * 0.5, blockH + 0.88, 0);
    roofSlope.castShadow = true;
    group.add(roofSlope);
  } else if (isUnfinishedConcrete) {
    // Exposed brick top-floor expansion + vertical concrete columns + protruding steel rebar stubs
    const halfTopBrick = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 2.2, 3.6),
      materials.brickWall
    );
    halfTopBrick.position.set(1.85, blockH + 1.1, -1.2);
    halfTopBrick.castShadow = true;
    group.add(halfTopBrick);
    for (const [rx, rz] of [[0.4, -2.6], [0.4, 0.2], [0.4, 2.4], [3.2, 2.4]] as const) {
      const colStub = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 1.1, 0.28),
        materials.concretePole
      );
      colStub.position.set(rx, blockH + 0.55, rz);
      const rebar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.9, 5),
        materials.darkSteel
      );
      rebar.position.set(rx, blockH + 1.35, rz);
      group.add(colStub, rebar);
    }
  } else {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, lengthZ), trimMat);
    parapet.position.set(0.14, blockH + 0.36, 0);
    group.add(parapet);
    if (Math.abs(slotIdx) % 3 === 2) {
      const tinShed = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 1.9, 3.2),
        materials.getTintedStandard('#64748B', 0.5, 0.35, textures.tinRoofAlbedo)
      );
      tinShed.position.set(2.4, blockH + 0.95, 1.4);
      group.add(tinShed);
    }
    addRooftopWaterTankAndKiteStrings(
      group,
      blockH,
      materials,
      Boolean(shop?.appearance.hasWaterTank),
      -1.2,
      1.8
    );
  }

  return group;
}

function buildTreeGroup(
  kind: PropEntity['kind'],
  variant: number,
  materials: MaterialLibrary
): THREE.Group {
  const group = new THREE.Group();
  const hScale = 0.88 + (variant % 3) * 0.14;

  // Concrete / brick roadside tree pit collar
  const treePit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.5, 0.12, 10),
    materials.brickWall
  );
  treePit.position.y = 0.06;
  group.add(treePit);

  if (kind === 'COCONUT_TREE' || kind === 'PALM_TREE') {
    const segs = 6;
    const h = (kind === 'PALM_TREE' ? 7.6 : 6.4) * hScale;
    const lean = (variant % 2 === 0 ? 1 : -1) * 0.38;
    let prevX = 0;
    for (let i = 0; i < segs; i++) {
      const segH = h / segs;
      const rBot = 0.24 - i * 0.024;
      const rTop = 0.21 - i * 0.022;
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, segH + 0.08, 8),
        materials.darkBark
      );
      const t = (i + 0.5) / segs;
      const x = Math.sin(t * Math.PI * 0.6) * lean;
      seg.position.set(x, t * h, 0);
      seg.rotation.z = -(x - prevX) * 0.8;
      seg.castShadow = true;
      prevX = x;
      group.add(seg);
    }

    const crownX = Math.sin(Math.PI * 0.6) * lean;
    const crownY = h;
    // Cluster of coconuts under the crown
    if (kind === 'COCONUT_TREE') {
      const cocoMat = materials.getTintedStandard('#5C4D26', 0.72, 0.02);
      for (const [cx, cz] of [[-0.14, 0.12], [0.14, 0.1], [0, -0.15]]) {
        const nut = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), cocoMat);
        nut.position.set(crownX + cx, crownY - 0.18, cz);
        group.add(nut);
      }
    }

    const frondCount = kind === 'PALM_TREE' ? 8 : 7;
    const frondMat = kind === 'PALM_TREE' ? materials.foliageForest : materials.foliageEmerald;
    for (let f = 0; f < frondCount; f++) {
      const ang = (f / frondCount) * Math.PI * 2 + variant * 0.3;
      const frondPivot = new THREE.Group();
      frondPivot.position.set(crownX, crownY, 0);
      frondPivot.rotation.y = ang;

      const innerBlade = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, 0.38), frondMat);
      innerBlade.position.set(0.65, 0.16, 0);
      innerBlade.rotation.z = 0.22;
      innerBlade.castShadow = true;

      const outerBlade = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 0.28), frondMat);
      outerBlade.position.set(1.75, -0.14, 0);
      outerBlade.rotation.z = -0.45;
      outerBlade.castShadow = true;

      frondPivot.add(innerBlade, outerBlade);
      group.add(frondPivot);
    }
    return group;
  }

  // Banyan, Mango, or Tea Shade Tree
  const isBanyan = kind === 'BANYAN_TREE';
  const trunkH = (isBanyan ? 3.2 : 3.6) * hScale;
  const trunkR = isBanyan ? 0.44 : 0.28;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(trunkR * 0.78, trunkR, trunkH, 9),
    materials.darkBark
  );
  trunk.position.y = trunkH * 0.5;
  trunk.castShadow = true;
  group.add(trunk);

  if (isBanyan) {
    for (const rx of [-0.75, 0.72]) {
      const root = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.055, trunkH * 1.15, 6),
        materials.darkBark
      );
      root.position.set(rx, trunkH * 0.58, rx * 0.3);
      group.add(root);
    }
  }

  const canopyMat =
    kind === 'TEA_SHADE_TREE'
      ? materials.foliageLime
      : isBanyan
        ? materials.foliageForest
        : materials.foliageEmerald;
  const accentMat = isBanyan ? materials.foliageEmerald : materials.foliageLime;

  const crownOffsets: Array<[number, number, number, number, boolean]> =
    kind === 'TEA_SHADE_TREE'
      ? [
          [0, trunkH + 1.0, 0, 2.35, false],
          [-1.3, trunkH + 0.85, 0.5, 1.55, true],
          [1.3, trunkH + 0.85, -0.5, 1.55, true],
        ]
      : [
          [0, trunkH + 1.25, 0, 1.85, false],
          [-1.05, trunkH + 0.8, 0.65, 1.4, true],
          [1.05, trunkH + 0.85, -0.6, 1.4, false],
          [-0.4, trunkH + 1.65, -0.7, 1.25, true],
          [0.35, trunkH + 1.85, 0.45, 1.3, false],
        ];

  for (const [cx, cy, cz, rad, useAccent] of crownOffsets) {
    const puff = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rad * hScale, 1),
      useAccent ? accentMat : canopyMat
    );
    puff.position.set(cx, cy, cz);
    if (kind === 'TEA_SHADE_TREE') puff.scale.y = 0.52;
    else puff.scale.y = 0.78;
    puff.castShadow = true;
    group.add(puff);
  }
  return group;
}

export function buildPropMesh(
  prop: PropEntity,
  materials: MaterialLibrary,
  textures: ProceduralTextureSet
): THREE.Group {
  const group = new THREE.Group();

  if (prop.kind === 'BUILDING' || prop.kind === 'UNIVERSITY_HALL') {
    const b = buildShopBuildingGroup(prop, materials, textures);
    // For side === -1 (left of road), rotate 180 deg around Y so facade faces +X (toward road) without inverting winding
    if (prop.side === -1) {
      b.rotation.y = Math.PI;
    }
    group.add(b);
    return group;
  }

  if (prop.kind === 'TIN_HOUSE' || prop.kind === 'SCHOOL_HOUSE') {
    const isSchool = prop.kind === 'SCHOOL_HOUSE';
    const w = isSchool ? 5.6 : 4.0;
    const d = isSchool ? 6.8 : 4.8;
    const h = isSchool ? 3.2 : 2.55;
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.7, 0.42, d + 0.5),
      materials.getTintedStandard('#8C7258', 0.92, 0.02)
    );
    plinth.position.set(w * 0.5, 0.21, 0);
    const wallMat = isSchool
      ? materials.getTintedStandard('#FFF8E8', 0.85, 0.02)
      : materials.getTintedStandard(
          ['#E6D6BC', '#CBD5E1', '#FDE68A', '#D1FAE5'][prop.variant % 4],
          0.65,
          0.25,
          textures.tinRoofAlbedo
        );
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    walls.position.set(w * 0.5, 0.42 + h * 0.5, 0);
    walls.castShadow = true;

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.74, 1.65, 4),
      materials.getTintedStandard(isSchool ? '#B91C1C' : '#94A3B8', 0.42, 0.5, textures.tinRoofAlbedo)
    );
    roof.rotation.y = Math.PI * 0.25;
    roof.position.set(w * 0.5, 0.42 + h + 0.78, 0);
    roof.castShadow = true;

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.85, 1.05), materials.woodTimber);
    door.position.set(-0.02, 1.35, 0);

    // Front veranda eaves + bamboo posts + shuttered windows
    const verandaRoof = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.08, d * 0.92),
      materials.getTintedStandard(isSchool ? '#B91C1C' : '#64748B', 0.45, 0.45, textures.tinRoofAlbedo)
    );
    verandaRoof.position.set(-0.55, 2.38, 0);
    verandaRoof.rotation.z = 0.22;
    verandaRoof.castShadow = true;
    group.add(plinth, walls, roof, door, verandaRoof);

    for (const wz of [-d * 0.34, d * 0.34]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 2.2, 6), materials.bambooRaw);
      post.position.set(-0.98, 1.1, wz);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 0.82), materials.woodTimber);
      win.position.set(-0.02, 1.65, wz);
      group.add(post, win);
    }

    if (!isSchool) {
      // Rural Bari Homestead Compound: woven bamboo bera fence, kitchen lean-to, haystack cone, banana plant cluster
      const fenceN = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.18, 0.1), materials.bambooFence);
      fenceN.position.set(2.5, 0.59, -3.15);
      const fenceS = fenceN.clone();
      fenceS.position.z = 3.15;
      const frontLeftWing = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.18, 1.85), materials.bambooFence);
      frontLeftWing.position.set(-0.15, 0.59, -2.25);
      const frontRightWing = frontLeftWing.clone();
      frontRightWing.position.z = 2.25;
      group.add(fenceN, fenceS, frontLeftWing, frontRightWing);

      // Small kitchen lean-to (rannaghor)
      const kitchen = new THREE.Mesh(
        new THREE.BoxGeometry(1.65, 1.55, 1.85),
        materials.getTintedStandard('#B49A78', 0.88, 0.02)
      );
      kitchen.position.set(4.5, 0.78, -1.9);
      const kRoof = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.08, 2.05),
        materials.getTintedStandard('#78716C', 0.55, 0.35, textures.tinRoofAlbedo)
      );
      kRoof.position.set(4.5, 1.65, -1.9);
      kRoof.rotation.z = -0.24;
      group.add(kitchen, kRoof);

      // Conical straw haystack (kherer gada) + central bamboo pole
      const hayCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.88, 1.85, 12),
        materials.getTintedStandard('#D4A74A', 0.94, 0)
      );
      hayCone.position.set(4.7, 0.92, 1.85);
      hayCone.castShadow = true;
      const hayPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.45, 6), materials.bambooRaw);
      hayPole.position.set(4.7, 1.22, 1.85);
      group.add(hayCone, hayPole);

      // Broad-leaf banana plant (kola gach) cluster
      const bStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.13, 1.9, 7),
        materials.getTintedStandard('#4D7C0F', 0.84, 0)
      );
      bStem.position.set(0.65, 0.95, 2.65);
      group.add(bStem);
      for (let lf = 0; lf < 5; lf++) {
        const ang = (lf / 5) * Math.PI * 2;
        const leaf = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.04, 0.36),
          materials.foliageLime
        );
        leaf.position.set(0.65 + Math.cos(ang) * 0.55, 1.82, 2.65 + Math.sin(ang) * 0.55);
        leaf.rotation.y = -ang;
        leaf.rotation.z = -0.32;
        group.add(leaf);
      }
    }

    if (isSchool) {
      const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 4.8, 8), materials.chromeMetal);
      flagPole.position.set(-0.6, 2.4, -d * 0.42);
      const flagGreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.65, 1.05),
        materials.getTintedStandard('#006A4E', 0.85, 0)
      );
      flagGreen.position.set(-0.6, 4.42, -d * 0.42 + 0.55);
      const flagRed = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 0.05, 14),
        materials.getTintedStandard('#F42A41', 0.85, 0)
      );
      flagRed.rotation.z = Math.PI * 0.5;
      flagRed.position.set(-0.6, 4.42, -d * 0.42 + 0.48);
      group.add(flagPole, flagGreen, flagRed);
    }

    if (prop.side === -1) group.rotation.y = Math.PI;
    return group;
  }

  if (prop.kind === 'TEA_STALL' || prop.kind === 'MARKET_STALL') {
    const isMarket = prop.kind === 'MARKET_STALL';
    const stallMat = materials.woodTimber;
    const canopyColor = isMarket
      ? ['#D92638', '#0D9488', '#D97706', '#1D4ED8'][prop.variant % 4]
      : '#059669';
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.05, 2.35), stallMat);
    base.position.set(0, 0.525, 0);
    base.castShadow = true;

    for (const pz of [-1.05, 1.05]) {
      for (const px of [-0.55, 0.55]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 2.3, 6), materials.bambooRaw);
        post.position.set(px, 1.15, pz);
        group.add(post);
      }
    }
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.14, 2.65),
      materials.getTintedStandard(canopyColor, 0.72, 0.08, textures.tinRoofAlbedo)
    );
    roof.position.set(0, 2.32, 0);
    roof.rotation.z = prop.side === -1 ? -0.14 : 0.14;
    roof.castShadow = true;

    const kettle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 0.26, 10),
      materials.chromeMetal
    );
    kettle.position.set(prop.side === -1 ? 0.3 : -0.3, 1.18, 0.4);

    const sign = buildSignPlane(textures.teaSignTexture, 1.75, 0.48);
    sign.rotation.y = prop.side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    sign.position.set(prop.side === -1 ? 0.72 : -0.72, 2.02, 0);

    // Occupied footpath stall details: plastic stool + biscuit jars / stacked fruit crate
    const stool = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.17, 0.34, 8),
      materials.getTintedStandard(isMarket ? '#DC2626' : '#0284C7', 0.48, 0.05)
    );
    stool.position.set(prop.side === -1 ? 0.72 : -0.72, 0.17, -0.55);
    const jarColor = isMarket ? '#F59E0B' : '#FEF3C7';
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.26, 8),
      materials.getTintedStandard(jarColor, 0.35, 0.08)
    );
    jar.position.set(prop.side === -1 ? 0.22 : -0.22, 1.18, -0.55);

    group.add(base, roof, kettle, sign, stool, jar);
    return group;
  }

  if (prop.kind === 'POLE') {
    const h = 5.4;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.14, h, 8),
      materials.concretePole
    );
    pole.position.y = h * 0.5;
    pole.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.08), materials.darkSteel);
    arm.position.set(0, 4.9, 0);
    const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 6), materials.darkSteel);
    lampArm.rotation.z = prop.side === -1 ? -0.9 : 0.9;
    lampArm.position.set(prop.side === -1 ? 0.3 : -0.3, 5.15, 0);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), materials.warmLampGlow);
    bulb.position.set(prop.side === -1 ? 0.58 : -0.58, 5.32, 0);
    group.add(pole, arm, lampArm, bulb);

    if (prop.hasTransformer) {
      const xfmr = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.78, 10),
        materials.getTintedStandard('#475569', 0.45, 0.55)
      );
      xfmr.position.set(prop.side === -1 ? -0.25 : 0.25, 3.65, 0);
      group.add(xfmr);
    }
    if (prop.hasCoiledCable) {
      const coil = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.055, 6, 14),
        materials.getTintedStandard('#18181B', 0.85, 0.05)
      );
      coil.position.set(prop.side === -1 ? 0.16 : -0.16, 4.05, 0.12);
      group.add(coil);
    }
    return group;
  }

  if (prop.kind === 'METRO_PILLAR') {
    const pier = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.65, 6.2, 8),
      materials.concretePole
    );
    pier.position.y = 3.1;
    pier.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.75, 1.5), materials.concretePole);
    cap.position.y = 6.2;
    const girder = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.95, TILE_WORLD_LEN * 3),
      materials.getTintedStandard('#94A3B8', 0.82, 0.05)
    );
    girder.position.y = 6.9;
    group.add(pier, cap, girder);
    return group;
  }

  if (prop.kind === 'PORT_CRANE') {
    const redSteel = materials.getTintedStandard('#C83C3C', 0.48, 0.55);
    for (const lx of [-1.2, 1.2]) {
      for (const lz of [-1.2, 1.2]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 10.5, 0.32), redSteel);
        leg.position.set(lx, 5.25, lz);
        group.add(leg);
      }
    }
    const boom = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.6, 0.95), redSteel);
    boom.position.set(1.8, 10.6, 0);
    const container = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 2.2, 4.6),
      materials.getTintedStandard('#1D4ED8', 0.52, 0.35, textures.tinRoofAlbedo)
    );
    container.position.set(0, 1.1, 0);
    group.add(boom, container);
    return group;
  }

  if (prop.kind === 'BILLBOARD') {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.6, 8), materials.darkSteel);
    post.position.y = 1.8;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 3.2), materials.darkSteel);
    frame.position.y = 3.7;
    const board = buildSignPlane(textures.teaSignTexture, 3.0, 1.32);
    board.rotation.y = prop.side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    board.position.set(prop.side === -1 ? 0.1 : -0.1, 3.7, 0);
    group.add(post, frame, board);
    return group;
  }

  if (prop.kind === 'RICKSHAW') {
    const r = buildVehicleOrObstacleMesh('RICKSHAW_PROP', prop.variant, materials, textures);
    r.rotation.y = prop.side === -1 ? 0 : Math.PI;
    group.add(r);
    return group;
  }

  if (prop.kind === 'PARKED_BICYCLE') {
    const b = buildVehicleOrObstacleMesh('PARKED_BICYCLE_PROP', prop.variant, materials, textures);
    b.rotation.z = prop.side === -1 ? -0.12 : 0.12;
    group.add(b);
    return group;
  }

  if (prop.kind === 'BUS_STOP') {
    const [bn, en] = (prop.label ?? 'বাস স্টপ|BUS STOP').split('|');
    const towardRoad = prop.side === -1 ? 1 : -1;

    // Back steel posts + bench + corrugated curved/sloped awning
    for (const pz of [-1.45, 1.45]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.065, 2.55, 8),
        materials.darkSteel
      );
      post.position.set(prop.side * 0.42, 1.28, pz);
      post.castShadow = true;
      group.add(post);
    }

    const backPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 1.45, 2.95),
      materials.getTintedStandard('#0F5132', 0.65, 0.12)
    );
    backPanel.position.set(prop.side * 0.45, 1.12, 0);

    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.1, 3.45),
      materials.getTintedStandard('#15803D', 0.48, 0.25, textures.tinRoofAlbedo)
    );
    canopy.position.set(0, 2.52, 0);
    canopy.rotation.z = towardRoad * -0.14;
    canopy.castShadow = true;

    const bench = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.42, 2.35),
      materials.woodTimber
    );
    bench.position.set(prop.side * 0.16, 0.21, 0);
    bench.castShadow = true;

    // Green/white Bangladeshi bus stop signboard facing oncoming player (+Z)
    const signPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.055, 3.05, 8),
      materials.darkSteel
    );
    signPost.position.set(-towardRoad * 0.48, 1.52, 1.65);
    const signTex = textures.getGreenBoardTexture(bn, en, 'bus_stop');
    const signBack = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.64, 0.08), materials.darkSteel);
    signBack.position.set(-towardRoad * 0.48, 2.86, 1.65);
    const signFace = buildSignPlane(signTex, 1.52, 0.58);
    signFace.position.set(-towardRoad * 0.48, 2.86, 1.7);

    group.add(backPanel, canopy, bench, signPost, signBack, signFace);
    return group;
  }

  if (prop.kind === 'TRAFFIC_SIGNAL') {
    const towardRoad = prop.side === -1 ? 1 : -1;
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.09, 4.45, 8),
      materials.darkSteel
    );
    mast.position.y = 2.22;
    mast.castShadow = true;

    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.09, 0.09),
      materials.darkSteel
    );
    arm.position.set(towardRoad * 0.56, 4.25, 0);

    const headX = towardRoad * 1.02;
    const headBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 1.02, 0.3),
      materials.darkSteel
    );
    headBox.position.set(headX, 3.85, 0);
    headBox.castShadow = true;

    const roles = [
      { role: 'red', y: 4.16 },
      { role: 'amber', y: 3.85 },
      { role: 'green', y: 3.54 },
    ] as const;

    const lensGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.06, 12);
    lensGeo.rotateX(Math.PI * 0.5);
    for (const r of roles) {
      for (const zFace of [0.15, -0.15]) {
        const lens = new THREE.Mesh(lensGeo, materials.signalLampOff);
        lens.position.set(headX, r.y, zFace);
        lens.userData = { signalRole: r.role };
        group.add(lens);
      }
      // Small visor hood above each lamp facing +Z
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.05, 0.14),
        materials.darkSteel
      );
      visor.position.set(headX, r.y + 0.11, 0.2);
      group.add(visor);
    }

    group.add(mast, arm, headBox);
    return group;
  }

  if (prop.kind === 'DIRECTION_BOARD') {
    const [bn, en] = (prop.label ?? 'সামনে মোড়|JUNCTION AHEAD').split('|');
    const tex = textures.getGreenBoardTexture(bn, en, 'direction');

    for (const sx of [-0.72, 0.72]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.06, 3.85, 8),
        materials.darkSteel
      );
      post.position.set(sx, 1.92, 0);
      post.castShadow = true;
      group.add(post);
    }
    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(2.75, 1.08, 0.09),
      materials.darkSteel
    );
    backing.position.set(0, 3.32, 0);
    backing.castShadow = true;
    const face = buildSignPlane(tex, 2.66, 1.0);
    face.position.set(0, 3.32, 0.052);
    group.add(backing, face);
    return group;
  }

  if (
    prop.kind === 'PEDESTRIAN' ||
    prop.kind === 'FRIENDS_GROUP' ||
    prop.kind === 'TEA_VENDOR' ||
    prop.kind === 'STREET_VENDOR'
  ) {
    const buildArticulatedPerson = (
      pVariant: number,
      isStudent: boolean,
      carryProp: 'none' | 'bag' | 'basket' | 'umbrella'
    ): THREE.Group => {
      const person = new THREE.Group();
      const shirtHex = isStudent
        ? '#F8FAFC'
        : ['#E11D48', '#2563EB', '#059669', '#F59E0B', '#FAF5E8'][pVariant % 5];
      const pantHex = isStudent
        ? '#1E3A8A'
        : ['#1E293B', '#0F766E', '#3F3F46', '#7C2D12'][pVariant % 4];
      const skinMat = materials.getTintedStandard('#B7794A', 0.62, 0.02);
      const shirtMat = materials.getTintedStandard(shirtHex, 0.8, 0.02);
      const pantMat = materials.getTintedStandard(pantHex, 0.86, 0.02);

      // Articulated Left/Right Legs pivoted at hip (y = 0.72)
      for (const [lx, limbName] of [[-0.075, 'legL'], [0.075, 'legR']] as const) {
        const legPivot = new THREE.Group();
        legPivot.position.set(lx, 0.72, 0);
        legPivot.userData = { limb: limbName };
        const legMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.66, 7), pantMat);
        legMesh.position.y = -0.34;
        legMesh.castShadow = true;
        const shoe = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, 0.06, 0.16),
          materials.darkSteel
        );
        shoe.position.set(0, -0.68, 0.03);
        legPivot.add(legMesh, shoe);
        person.add(legPivot);
      }

      // Torso (panjabi/lungi or shirt)
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.135, 0.56, 8), shirtMat);
      body.position.y = 0.98;
      body.castShadow = true;
      person.add(body);

      // Articulated Left/Right Arms pivoted at shoulder (y = 1.2)
      for (const [ax, limbName] of [[-0.18, 'armL'], [0.18, 'armR']] as const) {
        const armPivot = new THREE.Group();
        armPivot.position.set(ax, 1.2, 0);
        armPivot.userData = { limb: limbName };
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.44, 6), shirtMat);
        arm.position.y = -0.22;
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), skinMat);
        hand.position.y = -0.46;
        armPivot.add(arm, hand);
        person.add(armPivot);
      }

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), skinMat);
      head.position.y = 1.4;
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.125, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
        materials.getTintedStandard('#1E1B18', 0.82, 0.02)
      );
      hair.position.y = 1.42;
      person.add(head, hair);

      if (carryProp === 'bag') {
        const bag = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.34, 0.14),
          materials.getTintedStandard(isStudent ? '#1D4ED8' : '#0F766E', 0.78, 0.04)
        );
        bag.position.set(0, 1.0, -0.16);
        person.add(bag);
      } else if (carryProp === 'basket') {
        const basket = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.12, 0.18, 8),
          materials.bambooFence
        );
        basket.position.set(0.24, 0.96, 0.08);
        person.add(basket);
      } else if (carryProp === 'umbrella') {
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.72, 6), materials.darkSteel);
        shaft.position.set(0.18, 1.42, 0.06);
        const canopy = new THREE.Mesh(
          new THREE.ConeGeometry(0.56, 0.22, 8),
          materials.getTintedStandard('#0D9488', 0.65, 0.05)
        );
        canopy.position.set(0.18, 1.76, 0.06);
        canopy.castShadow = true;
        person.add(shaft, canopy);
      }

      return person;
    };

    if (prop.kind === 'TEA_VENDOR' || prop.kind === 'STREET_VENDOR') {
      const towardRoad = prop.side === -1 ? 1 : -1;
      const vendor = buildArticulatedPerson(
        prop.variant,
        false,
        prop.kind === 'STREET_VENDOR' ? 'basket' : 'none'
      );
      vendor.rotation.y = towardRoad * Math.PI * 0.5;
      vendor.position.set(-towardRoad * 0.22, 0, -0.25);
      group.add(vendor);

      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.88), materials.woodTimber);
      crate.position.set(towardRoad * 0.24, 0.34, 0.18);
      crate.castShadow = true;
      group.add(crate);

      if (prop.kind === 'TEA_VENDOR') {
        const flask = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.13, 0.34, 10),
          materials.chromeMetal
        );
        flask.position.set(towardRoad * 0.24, 0.85, 0.08);
        const kettle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.15, 0.22, 10),
          materials.getTintedStandard('#B45309', 0.4, 0.5)
        );
        kettle.position.set(towardRoad * 0.24, 0.79, 0.38);
        group.add(flask, kettle);
      } else {
        const basket = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.16, 0.24, 9),
          materials.bambooFence
        );
        basket.position.set(towardRoad * 0.24, 0.8, 0.18);
        const fruit = new THREE.Mesh(
          new THREE.SphereGeometry(0.2, 8, 6),
          materials.getTintedStandard('#F59E0B', 0.75, 0.02)
        );
        fruit.scale.y = 0.65;
        fruit.position.set(towardRoad * 0.24, 0.94, 0.18);
        group.add(basket, fruit);
      }
      return group;
    }

    const count = prop.kind === 'FRIENDS_GROUP' ? 2 : 1;
    const isStudent = Boolean(prop.pedAnim?.isStudent);
    const carryProp = prop.pedAnim?.carryProp ?? 'none';
    const hScale = prop.pedAnim?.heightScale ?? 1.0;

    for (let i = 0; i < count; i++) {
      const person = buildArticulatedPerson(prop.variant + i, isStudent, i === 0 ? carryProp : 'none');
      person.scale.setScalar(hScale);
      person.rotation.y = i === 1 ? -0.6 : (prop.variant % 3 - 1) * 0.4;
      person.position.set(i * 0.42, 0, i * 0.38);
      group.add(person);
    }
    return group;
  }

  if (prop.kind === 'SCHOOL_BAGS') {
    const bag1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.42, 0.24),
      materials.getTintedStandard('#1D4ED8', 0.8, 0.05)
    );
    bag1.position.set(0, 0.21, 0);
    const bag2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.38, 0.22),
      materials.getTintedStandard('#DC2626', 0.8, 0.05)
    );
    bag2.position.set(0.28, 0.19, 0.22);
    const bat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.04), materials.woodTimber);
    bat.position.set(-0.22, 0.38, 0.1);
    bat.rotation.z = 0.25;
    group.add(bag1, bag2, bat);
    return group;
  }

  if (
    prop.kind === 'COCONUT_TREE' ||
    prop.kind === 'PALM_TREE' ||
    prop.kind === 'BANYAN_TREE' ||
    prop.kind === 'MANGO_TREE' ||
    prop.kind === 'TEA_SHADE_TREE'
  ) {
    return buildTreeGroup(prop.kind, prop.variant, materials);
  }

  if (prop.kind === 'TEA_BUSH') {
    for (let i = 0; i < 3; i++) {
      const bush = new THREE.Mesh(
        new THREE.SphereGeometry(0.82, 10, 8),
        materials.foliageLime
      );
      bush.scale.set(1.2, 0.65, 1.3);
      bush.position.set((i % 2) * 1.1, 0.42, (i - 1) * 1.45);
      bush.castShadow = true;
      group.add(bush);
    }
    return group;
  }

  if (prop.kind === 'BAMBOO_GROVE') {
    for (let i = 0; i < 6; i++) {
      const h = 4.6 + (i % 3) * 1.1;
      const culm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.075, h, 7),
        materials.getTintedStandard('#65A30D', 0.68, 0.04)
      );
      const px = ((i % 3) - 1) * 0.45;
      const pz = (Math.floor(i / 3) - 0.5) * 0.65;
      culm.position.set(px, h * 0.5, pz);
      culm.rotation.z = (i - 2.5) * 0.04;
      culm.castShadow = true;
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.58, 7, 6), materials.foliageEmerald);
      tuft.position.set(px + (i - 2.5) * 0.14, h * 0.94, pz);
      tuft.scale.y = 0.55;
      group.add(culm, tuft);
    }
    return group;
  }

  if (prop.kind === 'PADDY_FIELD') {
    const plot = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 6.8),
      materials.getTintedStandard('#65A30D', 0.88, 0)
    );
    plot.rotation.x = -Math.PI * 0.5;
    plot.position.set(3.6, 0.03, 0);
    group.add(plot);
    // Raised mud bunds (ail) + lush rice tuft clusters
    const bund = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.16, 0.26),
      materials.mudRoad
    );
    bund.position.set(3.6, 0.08, -3.3);
    group.add(bund);
    for (let r = 0; r < 6; r++) {
      const row = new THREE.Mesh(
        new THREE.BoxGeometry(6.6, 0.36, 0.24),
        materials.foliageLime
      );
      row.position.set(3.6, 0.2, -2.5 + r * 1.0);
      group.add(row);
    }
    if (prop.side === -1) group.rotation.y = Math.PI;
    return group;
  }

  if (prop.kind === 'VILLAGE_POND') {
    const bermMat = materials.getTintedStandard('#4A7C38', 0.92, 0);
    // Four perimeter embankments forming a recessed village pukur basin
    const bankN = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.24, 0.75), bermMat);
    bankN.position.set(3.4, 0.1, -2.75);
    const bankS = bankN.clone();
    bankS.position.z = 2.75;
    const bankW = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.24, 5.2), bermMat);
    bankW.position.set(0.38, 0.1, 0);
    const bankE = bankW.clone();
    bankE.position.x = 6.42;

    const pondWater = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.0), materials.water);
    pondWater.rotation.x = -Math.PI * 0.5;
    pondWater.position.set(3.4, 0.05, 0);

    // Floating green lily pads
    for (const [lx, lz] of [[2.6, -1.1], [4.3, 0.9], [3.8, -1.4]]) {
      const pad = new THREE.Mesh(
        new THREE.CircleGeometry(0.28, 10),
        materials.foliageLime
      );
      pad.rotation.x = -Math.PI * 0.5;
      pad.position.set(lx, 0.07, lz);
      group.add(pad);
    }

    // Brick ghat steps + earthen terracotta kalshi water pot
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 1.4), materials.brickWall);
      step.position.set(0.65 + s * 0.35, 0.2 - s * 0.05, 0);
      group.add(step);
    }
    const kalshi = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      materials.getTintedStandard('#B45309', 0.78, 0.04)
    );
    kalshi.position.set(0.62, 0.34, -0.45);
    group.add(bankN, bankS, bankW, bankE, pondWater, kalshi);
    if (prop.side === -1) group.rotation.y = Math.PI;
    return group;
  }

  if (prop.kind === 'PLAYGROUND_FIELD') {
    const turf = new THREE.Mesh(
      new THREE.PlaneGeometry(7.4, 6.8),
      materials.getTintedStandard('#3F8E47', 0.9, 0)
    );
    turf.rotation.x = -Math.PI * 0.5;
    turf.position.set(3.7, 0.03, 0);
    // Bamboo goalpost
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), materials.bambooRaw);
    postL.position.set(2.4, 0.8, -1.2);
    const postR = postL.clone();
    postR.position.z = 1.2;
    const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.45, 6), materials.bambooRaw);
    cross.rotation.x = Math.PI * 0.5;
    cross.position.set(2.4, 1.6, 0);
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 10),
      materials.getTintedStandard('#F8FAFC', 0.55, 0.05)
    );
    ball.position.set(1.4, 0.2, 0.35);
    group.add(turf, postL, postR, cross, ball);
    if (prop.side === -1) group.rotation.y = Math.PI;
    return group;
  }

  if (prop.kind === 'BOAT') {
    // Slender Bangladeshi wooden dingi/nouka with pointed upturned galui prow & stern + bamboo chhoi canopy
    const tarWood = materials.getTintedStandard('#3B2618', 0.84, 0.04);
    const hullMid = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.42, 2.35),
      tarWood
    );
    hullMid.position.y = 0.24;
    hullMid.castShadow = true;

    const prow = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.15, 4), tarWood);
    prow.rotation.y = Math.PI * 0.25;
    prow.rotation.x = Math.PI * 0.42;
    prow.position.set(0, 0.36, -1.58);
    const stern = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.1, 4), tarWood);
    stern.rotation.y = Math.PI * 0.25;
    stern.rotation.x = -Math.PI * 0.42;
    stern.position.set(0, 0.34, 1.56);

    const gunwaleRim = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, 0.08, 2.4),
      materials.woodTimber
    );
    gunwaleRim.position.y = 0.46;

    const chhoi = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 1.35, 10, 1, false, 0, Math.PI),
      materials.bambooDeck
    );
    chhoi.rotation.z = Math.PI * 0.5;
    chhoi.rotation.y = Math.PI * 0.5;
    chhoi.position.set(0, 0.48, 0.05);
    chhoi.castShadow = true;

    const bambooPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.035, 2.6, 6),
      materials.bambooRaw
    );
    bambooPole.rotation.z = 0.18;
    bambooPole.position.set(0.58, 0.85, -0.75);

    group.add(hullMid, prow, stern, gunwaleRim, chhoi, bambooPole);
    return group;
  }

  // ROOFTOP_KITE
  const kiteHex = ['#D92638', '#E2B43B', '#0D9488', '#7C3AED'][prop.variant % 4];
  const kite = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.65, 0.04),
    materials.getTintedStandard(kiteHex, 0.6, 0.05)
  );
  kite.rotation.z = Math.PI * 0.25;
  kite.position.y = 11.2;
  const tail = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.55, 4),
    materials.getTintedStandard('#FAF5E8', 0.7, 0)
  );
  tail.position.y = 10.55;
  group.add(kite, tail);
  return group;
}

export function buildLandmarkGateMesh(
  gate: LandmarkEntity,
  materials: MaterialLibrary,
  textures: ProceduralTextureSet
): THREE.Group {
  const group = new THREE.Group();
  const halfSpan = (gate.gateSpanHalfY ?? 2.26) * LANE_WORLD_WIDTH;
  const pillarX = Math.max(4.4, halfSpan + 0.55);
  const gateH = 5.4;

  const accentMat = materials.getTintedStandard(gate.accentColor, 0.68, 0.08);
  const creamMat = materials.getTintedStandard(gate.secondaryColor ?? '#FFF8E8', 0.78, 0.04);

  // =========================================================================
  // ICONIC SYLHET KEANE BRIDGE (1936 BOWSTRING TRUSS) + ALI AMJAD'S CLOCK (1874)
  // =========================================================================
  if (gate.id === 'keane_bridge_clock') {
    const crimsonSteel = materials.getTintedStandard('#B91C1C', 0.42, 0.52);
    const spanWidth = pillarX * 2 + 1.1;

    // Stone piers on both sides
    for (const sx of [-1, 1] as const) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.15, gateH + 0.4, 1.35), materials.brickWall);
      pier.position.set(sx * pillarX, (gateH + 0.4) * 0.5, 0);
      pier.castShadow = true;
      group.add(pier);
    }

    // Horizontal overhead steel box girder
    const deckChord = new THREE.Mesh(new THREE.BoxGeometry(spanWidth, 0.62, 0.92), crimsonSteel);
    deckChord.position.set(0, gateH - 0.15, 0);
    deckChord.castShadow = true;
    group.add(deckChord);

    // Parabolic bowstring crimson steel truss arch + vertical web hangers
    const segs = 10;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const x0 = -pillarX + t0 * (pillarX * 2);
      const x1 = -pillarX + t1 * (pillarX * 2);
      const y0 = gateH + Math.sin(t0 * Math.PI) * 3.15;
      const y1 = gateH + Math.sin(t1 * Math.PI) * 3.15;

      const segLen = Math.hypot(x1 - x0, y1 - y0);
      const chordSeg = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.1, 0.34, 0.56), crimsonSteel);
      chordSeg.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, 0);
      chordSeg.rotation.z = Math.atan2(y1 - y0, x1 - x0);
      chordSeg.castShadow = true;
      group.add(chordSeg);

      if (i > 0) {
        const strutH = Math.max(0.25, y0 - gateH);
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.14, strutH, 0.22), materials.darkSteel);
        strut.position.set(x0, gateH + strutH * 0.5, 0);
        group.add(strut);
      }
    }

    // Ali Amjad's Clock Tower perched beside the right bridge abutment facing the player (+Z)
    const towerX = pillarX + 1.15;
    const towerBase = new THREE.Mesh(new THREE.BoxGeometry(1.72, 4.7, 1.72), creamMat);
    towerBase.position.set(towerX, 2.35, 0.2);
    const towerMid = new THREE.Mesh(new THREE.BoxGeometry(1.52, 2.25, 1.52), crimsonSteel);
    towerMid.position.set(towerX, 5.8, 0.2);
    const clockBezel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.64, 0.64, 0.12, 18),
      materials.darkSteel
    );
    clockBezel.rotation.x = Math.PI * 0.5;
    clockBezel.position.set(towerX, 5.82, 0.96);
    const clockDial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.54, 0.54, 0.14, 18),
      materials.curbWhite
    );
    clockDial.rotation.x = Math.PI * 0.5;
    clockDial.position.set(towerX, 5.82, 0.99);
    const clockHandV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.04), materials.darkSteel);
    clockHandV.position.set(towerX, 5.96, 1.07);
    const clockHandH = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.04), materials.darkSteel);
    clockHandH.position.set(towerX + 0.1, 5.82, 1.07);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.16, 2.6, 4), crimsonSteel);
    spire.rotation.y = Math.PI * 0.25;
    spire.position.set(towerX, 8.2, 0.2);
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.95, 8), materials.curbWhite);
    finial.position.set(towerX, 9.8, 0.2);
    group.add(towerBase, towerMid, clockBezel, clockDial, clockHandV, clockHandH, spire, finial);

    const plaqueTex = textures.getLandmarkPlaqueTexture(
      gate.id,
      gate.nameBn,
      gate.name,
      '#B91C1C',
      gate.yearBuilt
    );
    const plaque = buildSignPlane(plaqueTex, Math.min(6.4, spanWidth * 0.7), 1.35);
    plaque.position.set(0, gateH - 0.12, 0.48);
    group.add(plaque);
    return group;
  }

  // Twin side piers
  for (const sx of [-1, 1] as const) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.2, 1.25), creamMat);
    base.position.set(sx * pillarX, 0.6, 0);
    base.castShadow = true;
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, gateH - 1.2, 0.96),
      gate.gateStyle === 'curzon_arch' ? materials.brickWall : accentMat
    );
    shaft.position.set(sx * pillarX, 1.2 + (gateH - 1.2) * 0.5, 0);
    shaft.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.45, 1.18), creamMat);
    cap.position.set(sx * pillarX, gateH + 0.2, 0);
    group.add(base, shaft, cap);

    if (
      gate.gateStyle === 'lalbagh_fort_gate' ||
      gate.gateStyle === 'ahsan_manjil_palace' ||
      gate.gateStyle === 'curzon_arch'
    ) {
      const chhatri = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.95, 8), accentMat);
      chhatri.position.set(sx * pillarX, gateH + 0.92, 0);
      group.add(chhatri);
    }
  }

  // Overhead spanning arch / bridge truss
  const spanWidth = pillarX * 2 + 0.9;
  const headerBeam = new THREE.Mesh(
    new THREE.BoxGeometry(spanWidth, 0.95, 0.86),
    gate.gateStyle === 'bridge' ? materials.darkSteel : accentMat
  );
  headerBeam.position.set(0, gateH - 0.1, 0);
  headerBeam.castShadow = true;
  group.add(headerBeam);

  if (gate.gateStyle === 'ahsan_manjil_palace') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      accentMat
    );
    dome.position.set(0, gateH + 0.42, 0);
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.65, 8), materials.nmvGoldLine);
    finial.position.set(0, gateH + 1.65, 0);
    group.add(dome, finial);
  } else if (gate.gateStyle === 'clock' || gate.archStyle === 'clock') {
    const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.18, 16), creamMat);
    clockFace.rotation.x = Math.PI * 0.5;
    clockFace.position.set(0, gateH + 0.65, 0);
    group.add(clockFace);
  }

  // Bilingual landmark plaque centered on beam facing oncoming runner (+Z)
  const plaqueTex = textures.getLandmarkPlaqueTexture(
    gate.id,
    gate.nameBn,
    gate.name,
    gate.accentColor,
    gate.yearBuilt
  );
  const plaque = buildSignPlane(plaqueTex, Math.min(6.4, spanWidth * 0.72), 1.45);
  plaque.position.set(0, gateH - 0.05, 0.45);
  group.add(plaque);

  return group;
}

export function buildCoinMesh(
  kind: CoinKind,
  materials: MaterialLibrary
): THREE.Group {
  const group = new THREE.Group();
  if (kind === 'HISTORICAL') {
    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.1, 20),
      materials.getTintedStandard('#F59E0B', 0.25, 0.78)
    );
    outer.rotation.x = Math.PI * 0.5;
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.12, 16),
      materials.getTintedStandard('#D92638', 0.35, 0.45)
    );
    core.rotation.x = Math.PI * 0.5;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.04, 8, 24),
      materials.headlightGlow
    );
    group.add(outer, core, halo);
    return group;
  }

  if (kind === 'DOUBLE_2X') {
    const token = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.1, 18),
      materials.getTintedStandard('#2563EB', 0.28, 0.65)
    );
    token.rotation.x = Math.PI * 0.5;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.045, 8, 20),
      materials.getTintedStandard('#FDE047', 0.25, 0.75)
    );
    group.add(token, rim);
    return group;
  }

  if (kind === 'MAGNET') {
    const uShape = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.085, 8, 16, Math.PI),
      materials.getTintedStandard('#DC2626', 0.35, 0.5)
    );
    const tipL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.16, 8),
      materials.chromeMetal
    );
    tipL.position.set(-0.28, -0.08, 0);
    const tipR = tipL.clone();
    tipR.position.x = 0.28;
    group.add(uShape, tipL, tipR);
    return group;
  }

  // GENERAL Coin
  const coin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.27, 0.075, 16),
    materials.getTintedStandard('#F4C542', 0.24, 0.78)
  );
  coin.rotation.x = Math.PI * 0.5;
  const inner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.09, 12),
    materials.getTintedStandard('#D97706', 0.35, 0.6)
  );
  inner.rotation.x = Math.PI * 0.5;
  group.add(coin, inner);
  return group;
}

export interface RegionalBackdropRig {
  group: THREE.Group;
  skyDomeMat: THREE.ShaderMaterial;
  dhakaSkyline: THREE.Group;
  ctgCoastShips: THREE.Group;
  ctgHills: THREE.Group;
  sylhetHills: THREE.Group;
  dispose: () => void;
}

export function createRegionalBackdropRig(materials: MaterialLibrary): RegionalBackdropRig {
  const group = new THREE.Group();

  // Smooth gradient sky dome shader synced to district skyTop / skyBottom
  const skyDomeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color('#B9DCF2') },
      uBottomColor: { value: new THREE.Color('#F9EED7') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uBottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp((vWorldPos.y + 10.0) / 140.0, 0.0, 1.0);
        vec3 col = mix(uBottomColor, uTopColor, pow(h, 0.68));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyGeo = new THREE.SphereGeometry(230, 24, 16);
  const skyMesh = new THREE.Mesh(skyGeo, skyDomeMat);
  group.add(skyMesh);

  // Dhaka urban distant silhouette towers
  const dhakaSkyline = new THREE.Group();
  const towerMat = materials.getTintedStandard('#8FA5BA', 0.9, 0.02);
  for (let i = -8; i <= 8; i++) {
    const h = 14 + ((Math.abs(i * 7) % 5) * 6);
    const w = 6 + ((Math.abs(i * 3) % 3) * 2.5);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, 6), towerMat);
    tower.position.set(i * 11.5, h * 0.5 - 2, -135 - (Math.abs(i) % 3) * 8);
    dhakaSkyline.add(tower);
  }
  group.add(dhakaSkyline);

  // Chattogram Patenga / Port anchored cargo ships on the Bay horizon (right coastal sea side)
  const ctgCoastShips = new THREE.Group();
  for (const [sx, sz] of [[24, -85], [46, -105], [68, -72]] as const) {
    const ship = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(16, 3.2, 4.6),
      materials.getTintedStandard('#991B1B', 0.75, 0.2)
    );
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 4.2, 3.8),
      materials.getTintedStandard('#F8FAFC', 0.65, 0.1)
    );
    deck.position.set(-4.5, 3.2, 0);
    const stack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.7, 2.2, 8),
      materials.getTintedStandard('#D97706', 0.6, 0.2)
    );
    stack.position.set(-4.5, 6.1, 0);
    ship.add(hull, deck, stack);
    ship.rotation.y = -0.35;
    ship.position.set(sx, 0.4, sz);
    ctgCoastShips.add(ship);
  }
  group.add(ctgCoastShips);

  // Chattogram GEC/Foy's Lake lush rounded hills (strictly shown in hill districts!)
  const ctgHills = new THREE.Group();
  const hillMatBack = materials.getTintedStandard('#5D8E7F', 0.92, 0);
  const hillMatFront = materials.getTintedStandard('#4B7D65', 0.92, 0);
  for (let i = -4; i <= 4; i++) {
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(28 + (Math.abs(i) % 2) * 7, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      Math.abs(i) % 2 === 0 ? hillMatBack : hillMatFront
    );
    mound.scale.set(1.45, 0.78 + (Math.abs(i * 3) % 3) * 0.16, 1.0);
    mound.position.set(i * 27, -2, -138 - (Math.abs(i) % 2) * 12);
    ctgHills.add(mound);
  }
  group.add(ctgHills);

  // Sylhet distant tea hills
  const sylhetHills = new THREE.Group();
  const sylHillMat = materials.getTintedStandard('#64957D', 0.92, 0);
  for (let i = -4; i <= 4; i++) {
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(26, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
      sylHillMat
    );
    mound.scale.set(1.5, 0.72, 1.0);
    mound.position.set(i * 28, -1, -138);
    sylhetHills.add(mound);
  }
  group.add(sylhetHills);

  return {
    group,
    skyDomeMat,
    dhakaSkyline,
    ctgCoastShips,
    ctgHills,
    sylhetHills,
    dispose: () => {
      skyGeo.dispose();
      skyDomeMat.dispose();
    },
  };
}

export function buildWireSpanPoints(
  span: WireSpanEntity,
  activeX: number,
  mapId: MapId,
  roadScale: number,
  spine?: LocalSpineTable,
  activeBranch?: ActiveBranchState | null
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const steps = 6;
  const zScale = 0.0245;
  const sagMeters = span.sagBase * 0.018;
  const tmp = { x: 0, y: 0, z: 0 };
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const gx = span.fromX + (span.toX - span.fromX) * t;
    const lat = span.fromYFactor + (span.toYFactor - span.fromYFactor) * t;
    const ez = span.fromZ + (span.toZ - span.fromZ) * t;
    const catenary = 4 * t * (1 - t) * sagMeters;
    if (spine) {
      splineToThreeWorld(spine, gx, lat, 0, roadScale, tmp);
      pts.push(new THREE.Vector3(tmp.x, tmp.y + ez * zScale - catenary, tmp.z));
    } else {
      pts.push(
        new THREE.Vector3(
          lat * roadScale * LANE_WORLD_WIDTH,
          computeFullElevationY(mapId, gx, activeBranch) + ez * zScale - catenary,
          -(gx - activeX) * TILE_WORLD_LEN
        )
      );
    }
  }
  return pts;
}

export function resolvePropWorldX(prop: PropEntity, roadScale: number): number {
  const lat = prop.lateralOffset ?? 3.48;
  const setback = prop.recessedSetback ?? 0;
  return prop.side * (lat + setback) * roadScale * LANE_WORLD_WIDTH;
}

export function resolvePropAnchorGroundX(prop: PropEntity): number {
  if (
    prop.kind === 'BUILDING' ||
    prop.kind === 'UNIVERSITY_HALL' ||
    prop.kind === 'TIN_HOUSE' ||
    prop.kind === 'SCHOOL_HOUSE' ||
    prop.kind === 'PADDY_FIELD' ||
    prop.kind === 'VILLAGE_POND' ||
    prop.kind === 'PLAYGROUND_FIELD'
  ) {
    return prop.groundX + BUILDING_DEPTH_X * 0.5;
  }
  return prop.groundX;
}
