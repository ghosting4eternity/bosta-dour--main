import * as THREE from 'three';
import { BUILDING_DEPTH_X, type ShopIdentity } from '../shops';
import type {
  CoinKind,
  LandmarkEntity,
  MapId,
  PropEntity,
  RoadSurfaceStyle,
  WireSpanEntity,
} from '../types';
import { buildVehicleOrObstacleMesh } from './vehicleBuilder';
import {
  computeHillProfileY,
  ENGINE_Z_TO_METERS,
  LANE_WORLD_WIDTH,
  TILE_WORLD_LEN,
} from './coordinates';
import type { MaterialLibrary } from './materials';
import type { ProceduralTextureSet } from './textures';
import { sampleEnvironmentAt, type SampledEnvironment } from '../worldSegments';
import { resolveRoadZoneLayoutForBiome, resolveSlotArrangementRole, sampleRoadStripAt } from '../placement';

/**
 * Builds a reusable 3.0m long longitudinal road slice group with carriageway,
 * lane markings, NMV lane, alternating curbs, shoulder, footpath, water/embankment,
 * and optional bamboo canal bridge pilings & guardrails.
 */
export interface RoadSliceRig {
  group: THREE.Group;
  carriageway: THREE.Mesh;
  nmvLeft: THREE.Mesh;
  nmvRight: THREE.Mesh;
  nmvLineLeft: THREE.Mesh;
  nmvLineRight: THREE.Mesh;
  dashLeft: THREE.Mesh;
  dashRight: THREE.Mesh;
  curbLeft: THREE.Mesh;
  curbRight: THREE.Mesh;
  shoulderLeft: THREE.Mesh;
  shoulderRight: THREE.Mesh;
  footpathLeft: THREE.Mesh;
  footpathRight: THREE.Mesh;
  skirtLeft: THREE.Mesh;
  skirtRight: THREE.Mesh;
  waterLeft: THREE.Mesh;
  waterRight: THREE.Mesh;
  waterUnderBridge: THREE.Mesh;
  bridgeRails: THREE.Group;
  waterfrontRail: THREE.Group;
  socialDetail: THREE.Group;
  lastSignature: string;
}

export function createRoadSliceRig(materials: MaterialLibrary): RoadSliceRig {
  const group = new THREE.Group();
  const unitPlane = new THREE.PlaneGeometry(1, TILE_WORLD_LEN);
  const unitBox = new THREE.BoxGeometry(1, 0.14, TILE_WORLD_LEN);

  const makeFlat = (mat: THREE.Material, y: number, shadow = true) => {
    const m = new THREE.Mesh(unitPlane, mat);
    m.rotation.x = -Math.PI * 0.5;
    m.position.y = y;
    m.receiveShadow = shadow;
    group.add(m);
    return m;
  };

  const carriageway = makeFlat(materials.asphalt, 0.0);
  const nmvLeft = makeFlat(materials.asphalt, 0.004);
  const nmvRight = makeFlat(materials.asphalt, 0.004);

  const nmvLineLeft = new THREE.Mesh(
    new THREE.PlaneGeometry(0.11, TILE_WORLD_LEN),
    materials.nmvGoldLine
  );
  nmvLineLeft.rotation.x = -Math.PI * 0.5;
  nmvLineLeft.position.y = 0.012;
  group.add(nmvLineLeft);

  const nmvLineRight = nmvLineLeft.clone();
  group.add(nmvLineRight);

  const dashLeft = new THREE.Mesh(
    new THREE.PlaneGeometry(0.14, TILE_WORLD_LEN * 0.52),
    materials.laneDashWhite
  );
  dashLeft.rotation.x = -Math.PI * 0.5;
  dashLeft.position.y = 0.012;
  group.add(dashLeft);

  const dashRight = dashLeft.clone();
  group.add(dashRight);

  const curbLeft = new THREE.Mesh(unitBox, materials.curbRed);
  curbLeft.position.y = 0.07;
  curbLeft.receiveShadow = true;
  group.add(curbLeft);

  const curbRight = new THREE.Mesh(unitBox, materials.curbRed);
  curbRight.position.y = 0.07;
  curbRight.receiveShadow = true;
  group.add(curbRight);

  const shoulderLeft = makeFlat(materials.shoulderEarth, 0.02);
  const shoulderRight = makeFlat(materials.shoulderEarth, 0.02);

  const footpathLeft = new THREE.Mesh(unitBox, materials.footpath);
  footpathLeft.position.y = 0.07;
  footpathLeft.receiveShadow = true;
  group.add(footpathLeft);

  const footpathRight = new THREE.Mesh(unitBox, materials.footpath);
  footpathRight.position.y = 0.07;
  footpathRight.receiveShadow = true;
  group.add(footpathRight);

  const skirtLeft = makeFlat(materials.grassGreen, -0.02);
  const skirtRight = makeFlat(materials.grassGreen, -0.02);
  const waterLeft = makeFlat(materials.water, -0.45, false);
  const waterRight = makeFlat(materials.water, -0.45, false);
  const waterUnderBridge = makeFlat(materials.water, -1.65, false);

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
  group.add(bridgeRails);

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
  group.add(waterfrontRail);

  // Realistic urban shoulder/curb social detail (stacked construction bricks / corner municipal bin)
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
  group.add(socialDetail);

  return {
    group,
    carriageway,
    nmvLeft,
    nmvRight,
    nmvLineLeft,
    nmvLineRight,
    dashLeft,
    dashRight,
    curbLeft,
    curbRight,
    shoulderLeft,
    shoulderRight,
    footpathLeft,
    footpathRight,
    skirtLeft,
    skirtRight,
    waterLeft,
    waterRight,
    waterUnderBridge,
    bridgeRails,
    waterfrontRail,
    socialDetail,
    lastSignature: '',
  };
}

function pickRoadMaterial(
  surface: RoadSurfaceStyle,
  rainIntensity: number,
  materials: MaterialLibrary
): THREE.MeshStandardMaterial {
  if (surface === 'bamboo_bridge') return materials.bambooDeck;
  if (surface === 'brick_lane') return materials.brickLane;
  if (surface === 'wet_mud') return materials.wetMudRoad;
  if (surface === 'mud_road') return materials.mudRoad;
  return rainIntensity > 0.3 ? materials.wetAsphalt : materials.asphalt;
}

export function updateRoadSliceRig(
  slice: RoadSliceRig,
  gx: number,
  activeX: number,
  mapId: MapId,
  materials: MaterialLibrary
): void {
  const y0 = computeHillProfileY(mapId, gx);
  const y1 = computeHillProfileY(mapId, gx + 1);
  const dy = y1 - y0;

  // Position slice center at gx + 0.5 and pitch along slope so hill segments weld seamlessly
  slice.group.position.set(0, (y0 + y1) * 0.5, -(gx + 0.5 - activeX) * TILE_WORLD_LEN);
  const slopeAngle = Math.atan2(dy, TILE_WORLD_LEN);
  slice.group.rotation.x = slopeAngle;
  const stretchZ = Math.hypot(TILE_WORLD_LEN, dy) / TILE_WORLD_LEN;
  slice.group.scale.set(1, 1, stretchZ);

  const sig = `${mapId}_${gx}`;
  if (slice.lastSignature === sig) return;
  slice.lastSignature = sig;

  const sampleX = Math.max(0, gx);
  const env: SampledEnvironment = sampleEnvironmentAt(mapId, sampleX);
  const strip = sampleRoadStripAt(mapId, sampleX, env.roadScale);
  const layout = resolveRoadZoneLayoutForBiome(
    mapId,
    env.biome,
    env.roadSurface,
    env.isRural,
    env.district.archTheme
  );

  const isBridge = strip.surface === 'bamboo_bridge';
  const roadHalfW = strip.roadEdge * LANE_WORLD_WIDTH;
  const roadMat = pickRoadMaterial(strip.surface, env.rainIntensity, materials);

  slice.carriageway.material = roadMat;
  slice.carriageway.scale.set(roadHalfW * 2, 1, 1);

  const showDashes = strip.surface === 'asphalt' && (((gx % 2) + 2) % 2 === 0);
  slice.dashLeft.visible = showDashes;
  slice.dashRight.visible = showDashes;
  slice.dashLeft.position.x = -0.5 * env.roadScale * LANE_WORLD_WIDTH;
  slice.dashRight.position.x = 0.5 * env.roadScale * LANE_WORLD_WIDTH;

  // NMV lanes
  if (strip.hasNmvLane && strip.nmvOuter !== null) {
    const nmvW = Math.max(0.4, (strip.nmvOuter - strip.roadEdge) * LANE_WORLD_WIDTH);
    const nmvCenter = (strip.roadEdge + strip.nmvOuter) * 0.5 * LANE_WORLD_WIDTH;
    slice.nmvLeft.visible = true;
    slice.nmvRight.visible = true;
    slice.nmvLeft.material = roadMat;
    slice.nmvRight.material = roadMat;
    slice.nmvLeft.scale.set(nmvW, 1, 1);
    slice.nmvRight.scale.set(nmvW, 1, 1);
    slice.nmvLeft.position.x = -nmvCenter;
    slice.nmvRight.position.x = nmvCenter;

    slice.nmvLineLeft.visible = true;
    slice.nmvLineRight.visible = true;
    slice.nmvLineLeft.position.x = -roadHalfW;
    slice.nmvLineRight.position.x = roadHalfW;
  } else {
    slice.nmvLeft.visible = false;
    slice.nmvRight.visible = false;
    slice.nmvLineLeft.visible = false;
    slice.nmvLineRight.visible = false;
  }

  const ruralSkirtMat = materials.getTintedStandard('#55873F', 0.94, 0.0);
  const urbanSkirtMat = materials.getTintedStandard('#787368', 0.93, 0.01);

  // Bamboo bridge vs full road curbs/footpaths
  slice.bridgeRails.visible = isBridge;
  slice.waterUnderBridge.visible = isBridge;
  if (isBridge) {
    slice.waterUnderBridge.scale.set(28, 1, 1);
    slice.curbLeft.visible = false;
    slice.curbRight.visible = false;
    slice.shoulderLeft.visible = false;
    slice.shoulderRight.visible = false;
    slice.footpathLeft.visible = false;
    slice.footpathRight.visible = false;
    slice.waterLeft.visible = false;
    slice.waterRight.visible = false;
    slice.waterfrontRail.visible = false;
    slice.skirtLeft.visible = true;
    slice.skirtRight.visible = true;
    slice.skirtLeft.material = ruralSkirtMat;
    slice.skirtRight.material = ruralSkirtMat;
    slice.skirtLeft.scale.set(36, 1, 1);
    slice.skirtRight.scale.set(36, 1, 1);
    slice.skirtLeft.position.x = -29;
    slice.skirtRight.position.x = 29;
    slice.socialDetail.visible = false;
    return;
  }

  // Curbs (alternating red/white or teal/white)
  const isEvenTile = (((gx % 2) + 2) % 2) === 0;
  const curbAccent = mapId === 'dhaka' ? materials.curbRed : materials.curbTeal;
  const curbMat = isEvenTile ? curbAccent : materials.curbWhite;
  const curbW = Math.max(0.24, (strip.curbOuter - strip.curbInner) * LANE_WORLD_WIDTH);
  const curbCenter = (strip.curbInner + strip.curbOuter) * 0.5 * LANE_WORLD_WIDTH;
  slice.curbLeft.visible = true;
  slice.curbRight.visible = true;
  slice.curbLeft.material = curbMat;
  slice.curbRight.material = curbMat;
  slice.curbLeft.scale.set(curbW, 1, 1);
  slice.curbRight.scale.set(curbW, 1, 1);
  slice.curbLeft.position.x = -curbCenter;
  slice.curbRight.position.x = curbCenter;

  // Shoulder
  const shW = Math.max(0.25, (strip.shoulderOuter - strip.curbOuter) * LANE_WORLD_WIDTH);
  const shCenter = (strip.curbOuter + strip.shoulderOuter) * 0.5 * LANE_WORLD_WIDTH;
  slice.shoulderLeft.visible = true;
  slice.shoulderRight.visible = true;
  slice.shoulderLeft.scale.set(shW, 1, 1);
  slice.shoulderRight.scale.set(shW, 1, 1);
  slice.shoulderLeft.position.x = -shCenter;
  slice.shoulderRight.position.x = shCenter;

  // Footpath
  const fpW = Math.max(0.6, (strip.walkOuter - strip.shoulderOuter) * LANE_WORLD_WIDTH);
  const fpCenter = (strip.shoulderOuter + strip.walkOuter) * 0.5 * LANE_WORLD_WIDTH;
  slice.footpathLeft.visible = true;
  slice.footpathRight.visible = true;
  slice.footpathLeft.scale.set(fpW, 1, 1);
  slice.footpathRight.scale.set(fpW, 1, 1);
  slice.footpathLeft.position.x = -fpCenter;
  slice.footpathRight.position.x = fpCenter;

  // Waterfront right-side open river/coastal ghats vs solid terrain skirt
  const slotIdx = Math.floor(sampleX / BUILDING_DEPTH_X);
  const isRural = mapId === 'sylhet' && env.isRural;
  const rightSlotRole = resolveSlotArrangementRole(
    mapId,
    slotIdx,
    1,
    env.biome,
    env.district.archTheme,
    isRural
  );
  const isRightWaterfront = rightSlotRole === 'waterfront_ghat' && layout.waterInner !== null;

  const outerStart = strip.walkOuter * LANE_WORLD_WIDTH;
  const skirtMat = isRural || env.biome === 'tea_valley' ? ruralSkirtMat : urbanSkirtMat;
  slice.skirtLeft.visible = true;
  slice.skirtLeft.material = skirtMat;
  slice.skirtLeft.scale.set(44, 1, 1);
  slice.skirtLeft.position.x = -(outerStart + 22);
  slice.waterLeft.visible = false;

  if (isRightWaterfront) {
    slice.waterRight.visible = true;
    slice.waterRight.scale.set(120, 1, 1);
    slice.waterRight.position.x = outerStart + 60;
    slice.skirtRight.visible = false;
    slice.waterfrontRail.visible = true;
    slice.waterfrontRail.position.set(outerStart + 0.08, 0.14, 0);
  } else {
    slice.waterRight.visible = false;
    slice.waterfrontRail.visible = false;
    slice.skirtRight.visible = true;
    slice.skirtRight.material = skirtMat;
    slice.skirtRight.scale.set(44, 1, 1);
    slice.skirtRight.position.x = outerStart + 22;
  }

  // Realistic urban shoulder detail (brick stack / sand pile in commercial/construction shoulders, never on footpath)
  const showShoulderBricks =
    !isRural &&
    (env.district.archTheme === 'commercial' || env.district.archTheme === 'flyover') &&
    (((gx % 17) + 17) % 17 === 7);
  slice.socialDetail.visible = showShoulderBricks;
  if (showShoulderBricks) {
    slice.socialDetail.position.set(shCenter, 0.02, 0);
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

function buildShopBuildingGroup(
  prop: PropEntity,
  materials: MaterialLibrary,
  textures: ProceduralTextureSet
): THREE.Group {
  const group = new THREE.Group();
  const shop: ShopIdentity | undefined = prop.shop;
  const stories = shop?.appearance.stories ?? (prop.archTheme === 'commercial' ? 4 : 3);
  const widthX = 5.1; // lateral depth away from street
  const lengthZ = 7.1; // longitudinal width along street (matches ~2.46 tiles * 3m minus narrow seam)
  const floorH = 3.15;
  const totalH = stories * floorH + 0.55;

  const wallHex = shop?.appearance.wallColor ?? '#E8D6B9';
  const trimHex = shop?.appearance.trimColor ?? '#C84B31';
  const awningHex = shop?.appearance.awningColor ?? '#059669';
  const isHall = prop.kind === 'UNIVERSITY_HALL' || shop?.appearance.isUniversityHall;

  const wallMat = isHall
    ? materials.brickWall
    : materials.getTintedStandard(wallHex, 0.86, 0.02);
  const trimMat = materials.getTintedStandard(trimHex, 0.78, 0.05);
  const awningMat = materials.getTintedStandard(awningHex, 0.52, 0.25, textures.tinRoofAlbedo);

  // Main facade block: positioned so street-facing inner edge is at local x = 0, extending outward along +x
  // Caller mirrors/rotates by side (-1 or +1)
  const body = new THREE.Mesh(new THREE.BoxGeometry(widthX, totalH, lengthZ), wallMat);
  body.position.set(widthX * 0.5, totalH * 0.5, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Vertical corner pilasters for architectural relief between adjacent buildings
  for (const pz of [-lengthZ * 0.48, lengthZ * 0.48]) {
    const pilaster = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, totalH, 0.24),
      trimMat
    );
    pilaster.position.set(-0.02, totalH * 0.5, pz);
    group.add(pilaster);
  }

  // Ground-floor shop shutter / storefront recess facing street (-x) + warm interior glow transom
  const shutter = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 2.25, lengthZ * 0.78),
    materials.shutterSteel
  );
  shutter.position.set(-0.02, 1.15, 0);
  group.add(shutter);

  const transom = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.24, lengthZ * 0.76),
    materials.warmLampGlow
  );
  transom.position.set(-0.03, 2.42, 0);
  group.add(transom);

  // Sloped corrugated awning canopy projecting out slightly over shopfront bay (never onto footpath!)
  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.11, lengthZ * 0.86), awningMat);
  awning.position.set(-0.46, 2.68, 0);
  awning.rotation.z = 0.28;
  awning.castShadow = true;
  group.add(awning);

  // Single crisp Bengali signboard mounted cleanly above awning (zero overlapping blade sign!)
  if (shop) {
    const signTex = textures.getShopSignTexture(shop);
    const signBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.06, 4.4), materials.darkSteel);
    signBack.position.set(-0.14, 3.44, 0);
    group.add(signBack);

    const signFront = buildSignPlane(signTex, 4.28, 0.96);
    signFront.rotation.y = -Math.PI * 0.5;
    signFront.position.set(-0.22, 3.44, 0);
    group.add(signFront);
  }

  // Upper floor windows + sunshade chhajja + balconies
  for (let fl = 1; fl < stories; fl++) {
    const fy = fl * floorH + 1.4;
    for (const wz of [-1.9, 0, 1.9]) {
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 1.15, 1.05),
        materials.darkWindowGlass
      );
      win.position.set(-0.02, fy, wz);
      group.add(win);

      const chhajja = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 1.3), trimMat);
      chhajja.position.set(-0.18, fy + 0.64, wz);
      group.add(chhajja);
    }

    if (shop?.appearance.hasBalcony && fl === 1) {
      const balcSlab = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 3.4), trimMat);
      balcSlab.position.set(-0.36, fy - 0.68, 0);
      const balcRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.62, 3.35),
        materials.darkSteel
      );
      balcRail.position.set(-0.7, fy - 0.32, 0);
      group.add(balcSlab, balcRail);
    }
  }

  // Rooftop parapet wall + Bangladeshi black plastic rooftop water tank
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, lengthZ), trimMat);
  parapet.position.set(0.14, totalH + 0.36, 0);
  group.add(parapet);

  if (shop?.appearance.hasWaterTank) {
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.58, 1.25, 12),
      materials.getTintedStandard('#141619', 0.45, 0.15)
    );
    tank.position.set(1.8, totalH + 0.62, -1.2);
    tank.castShadow = true;
    group.add(tank);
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
    const w = isSchool ? 5.6 : 4.2;
    const d = isSchool ? 6.8 : 5.4;
    const h = isSchool ? 3.2 : 2.6;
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

    group.add(base, roof, kettle, sign);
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

  if (prop.kind === 'PEDESTRIAN' || prop.kind === 'FRIENDS_GROUP') {
    const count = prop.kind === 'FRIENDS_GROUP' ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const person = new THREE.Group();
      const shirtHex = ['#E11D48', '#2563EB', '#059669', '#F59E0B', '#FFF8E8'][(prop.variant + i) % 5];
      const pantHex = ['#1E293B', '#0F766E', '#3F3F46', '#7C2D12'][(prop.variant + i) % 4];
      const skinMat = materials.getTintedStandard('#B7794A', 0.62, 0.02);
      const shirtMat = materials.getTintedStandard(shirtHex, 0.8, 0.02);
      const pantMat = materials.getTintedStandard(pantHex, 0.86, 0.02);

      const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.72, 8), pantMat);
      legs.position.y = 0.36;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.56, 8), shirtMat);
      body.position.y = 0.98;
      body.castShadow = true;

      for (const ax of [-0.18, 0.18]) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.46, 6), shirtMat);
        arm.position.set(ax, 0.96, 0);
        arm.rotation.z = ax < 0 ? 0.12 : -0.12;
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), skinMat);
        hand.position.set(ax * 1.12, 0.72, 0);
        person.add(arm, hand);
      }

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), skinMat);
      head.position.y = 1.4;
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.124, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
        materials.getTintedStandard('#1E1B18', 0.82, 0.02)
      );
      hair.position.y = 1.42;

      person.add(legs, body, head, hair);
      person.rotation.y = i === 1 ? -0.6 : (prop.variant % 3 - 1) * 0.5;
      person.position.set(i * 0.44, 0, i * 0.42);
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
    // Traditional Bangladeshi wooden dingi/nouka with arched bamboo chhoi canopy
    const hull = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.28, 3.6, 8, 1, false, 0, Math.PI),
      materials.woodTimber
    );
    hull.rotation.z = Math.PI * 0.5;
    hull.rotation.y = Math.PI * 0.5;
    hull.scale.set(1.15, 0.65, 1);
    hull.position.y = 0.22;
    hull.castShadow = true;

    const chhoi = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.52, 1.45, 10, 1, false, 0, Math.PI),
      materials.bambooDeck
    );
    chhoi.rotation.z = Math.PI * 0.5;
    chhoi.rotation.y = Math.PI * 0.5;
    chhoi.position.set(0, 0.42, 0);
    chhoi.castShadow = true;
    group.add(hull, chhoi);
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

    if (gate.gateStyle === 'lalbagh_fort_gate' || gate.gateStyle === 'ahsan_manjil_palace' || gate.gateStyle === 'curzon_arch') {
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

  // Chattogram GEC/Foy's Lake green hills (strictly shown in hill districts!)
  const ctgHills = new THREE.Group();
  const hillMat = materials.getTintedStandard('#5D8E7F', 0.92, 0);
  for (let i = -4; i <= 4; i++) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(28 + (Math.abs(i) % 2) * 8, 26 + (Math.abs(i * 3) % 3) * 7, 10),
      hillMat
    );
    cone.position.set(i * 26, 8, -140);
    ctgHills.add(cone);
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
  roadScale: number
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const steps = 6;
  const zScale = 0.0245;
  const sagMeters = span.sagBase * 0.018;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const gx = span.fromX + (span.toX - span.fromX) * t;
    const lat = span.fromYFactor + (span.toYFactor - span.fromYFactor) * t;
    const ez = span.fromZ + (span.toZ - span.fromZ) * t;
    const catenary = 4 * t * (1 - t) * sagMeters;
    pts.push(
      new THREE.Vector3(
        lat * roadScale * LANE_WORLD_WIDTH,
        computeHillProfileY(mapId, gx) + ez * zScale - catenary,
        -(gx - activeX) * TILE_WORLD_LEN
      )
    );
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
