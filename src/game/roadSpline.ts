import { smoothstep } from './perspective';
import { getCycleLengthForMap, wrapGroundX } from './roadNetwork';
import type {
  ActiveBranchState,
  BranchArmChoice,
  BranchJunctionDef,
  LaneIndex,
  MapId,
} from './types';

/** Longitudinal length (metres) per game groundX tile (kept aligned with coordinates.ts). */
const SPLINE_TILE_LEN = 3.0;

/** Reflex Mode runs on a pure straight corridor with zero horizontal turning or branching. */
export const ROAD_IS_STRAIGHT = true;

export interface CurvatureLobe {
  centerX: number;
  halfWidthX: number;
  /** Peak curvature in radians per tile (+ curves right/+X, - curves left/-X). */
  peakKappa: number;
}

/**
 * Piecewise-smooth horizontal curve alignments grounded in actual Dhaka, Chattogram,
 * and Sylhet corridors (RHD / DTCA / LGED road geometry), periodic over each city's cycle.
 */
const CITY_CURVATURE_LOBES: Record<MapId, CurvatureLobe[]> = {
  dhaka: [
    // Sadarghat riverside sweep -> Chawkbazar bend
    { centerX: 28, halfWidthX: 14, peakKappa: 0.024 },
    // Old Dhaka Chawkbazar -> Islampur S-curve
    { centerX: 68, halfWidthX: 13, peakKappa: -0.032 },
    { centerX: 94, halfWidthX: 12, peakKappa: 0.026 },
    // Motijheel Shapla Chattar arterial arc
    { centerX: 132, halfWidthX: 16, peakKappa: -0.025 },
    // Shahbagh curve -> Dhaka University Curzon Hall crescent
    { centerX: 178, halfWidthX: 14, peakKappa: 0.028 },
    { centerX: 222, halfWidthX: 15, peakKappa: -0.022 },
    // Dhanmondi Lake Road signature S-curve
    { centerX: 274, halfWidthX: 15, peakKappa: -0.031 },
    { centerX: 298, halfWidthX: 12, peakKappa: 0.028 },
    // Farmgate Flyover elevated sweeping turn
    { centerX: 332, halfWidthX: 17, peakKappa: 0.027 },
    // Mirpur-10 roundabout & Kazipara corridor bends
    { centerX: 376, halfWidthX: 14, peakKappa: -0.025 },
    // Uttara Sector-7 gentle arterial return
    { centerX: 424, halfWidthX: 15, peakKappa: 0.02 },
  ],
  chattogram: [
    // Patenga coastal embankment curve along Bay shore
    { centerX: 26, halfWidthX: 14, peakKappa: -0.024 },
    // Port Link flyover ramp sweeping right
    { centerX: 68, halfWidthX: 15, peakKappa: 0.026 },
    // Agrabad -> Tigerpass Hill-Cut dramatic S-curve climb
    { centerX: 126, halfWidthX: 16, peakKappa: -0.034 },
    { centerX: 162, halfWidthX: 16, peakKappa: 0.038 },
    // New Market -> GEC Circle hillside curve
    { centerX: 214, halfWidthX: 17, peakKappa: -0.032 },
    // Foy's Lake winding valley descent
    { centerX: 268, halfWidthX: 16, peakKappa: 0.03 },
  ],
  sylhet: [
    // Surma riverbank village curve -> Bamboo canal bend
    { centerX: 26, halfWidthX: 14, peakKappa: 0.026 },
    // Keane Bridge river approach S-curve
    { centerX: 66, halfWidthX: 14, peakKappa: -0.034 },
    { centerX: 94, halfWidthX: 12, peakKappa: 0.024 },
    // Bandar Bazar -> Zindabazar market bends
    { centerX: 138, halfWidthX: 15, peakKappa: -0.024 },
    { centerX: 176, halfWidthX: 14, peakKappa: 0.026 },
    // Amberkhana -> Lakkatura Tea Garden scenic winding hills
    { centerX: 222, halfWidthX: 16, peakKappa: -0.036 },
    { centerX: 264, halfWidthX: 16, peakKappa: 0.036 },
  ],
};

/**
 * Interactive player-selectable junction forks integrated cleanly into real intersections.
 * Selecting left or right routes onto a genuine connected corridor segment before merging back.
 */
export const BRANCH_JUNCTIONS: BranchJunctionDef[] = [
  // Dhaka (cycle 450)
  {
    id: 'dhaka_br_old_lalbagh',
    mapId: 'dhaka',
    groundX: 68,
    endX: 108,
    name: 'Chawkbazar Fork',
    nameBn: 'চকবাজার মোড়',
    leftArm: {
      label: 'Lalbagh Fort Lane',
      labelBn: 'লালবাগ কেল্লা গলি',
      extraCurvature: -0.024,
      widthMult: 0.92,
      congestionBoost: 1.08,
    },
    centerArm: {
      label: 'Islampur Main Rd',
      labelBn: 'ইসলামপুর প্রধান সড়ক',
      extraCurvature: 0,
      widthMult: 1.0,
    },
    rightArm: {
      label: 'Mitford Spice Alley',
      labelBn: 'মিটফোর্ড মসলা গলি',
      extraCurvature: 0.022,
      widthMult: 0.94,
      roadSurfaceOverride: 'brick_lane',
    },
  },
  {
    id: 'dhaka_br_motijheel',
    mapId: 'dhaka',
    groundX: 127,
    endX: 162,
    name: 'Shapla Chattar Split',
    nameBn: 'শাপলা চত্বর বিভাজন',
    leftArm: {
      label: 'Gulistan Link Rd',
      labelBn: 'গুলিস্তান লিংক রোড',
      extraCurvature: -0.02,
      widthMult: 0.98,
      congestionBoost: 1.18,
    },
    centerArm: {
      label: 'Motijheel Arterial',
      labelBn: 'মতিঝিল প্রধান সড়ক',
      extraCurvature: 0,
      widthMult: 1.04,
    },
    rightArm: {
      label: 'Dilkusha Bypass',
      labelBn: 'দিলকুশা বাইপাস',
      extraCurvature: 0.021,
      widthMult: 1.06,
      congestionBoost: 0.92,
    },
  },
  {
    id: 'dhaka_br_farmgate',
    mapId: 'dhaka',
    groundX: 316,
    endX: 358,
    name: 'Farmgate Flyover Split',
    nameBn: 'ফার্মগেট ফ্লাইওভার সংযোগ',
    leftArm: {
      label: 'Elevated Flyover Ramp',
      labelBn: 'এলিভেটেড ফ্লাইওভার র‍্যাম্প',
      extraCurvature: -0.016,
      extraElevation: 2.8,
      widthMult: 1.02,
    },
    centerArm: {
      label: 'Farmgate Underpass Rd',
      labelBn: 'ফার্মগেট নিচের সড়ক',
      extraCurvature: 0,
      widthMult: 1.0,
    },
    rightArm: {
      label: 'Khamarbari Service Lane',
      labelBn: 'খামারবাড়ি সার্ভিস লেন',
      extraCurvature: 0.02,
      widthMult: 0.95,
    },
  },

  // Chattogram (cycle 300)
  {
    id: 'ctg_br_tigerpass',
    mapId: 'chattogram',
    groundX: 132,
    endX: 184,
    name: 'Tigerpass Hill Split',
    nameBn: 'টাইগারপাস পাহাড়ি মোড়',
    leftArm: {
      label: 'Tigerpass Upper Overpass',
      labelBn: 'টাইগারপাস উপরের ওভারপাস',
      extraCurvature: -0.024,
      extraElevation: 2.2,
      widthMult: 1.0,
    },
    centerArm: {
      label: 'Tigerpass Hill-Cut Rd',
      labelBn: 'টাইগারপাস পাহাড়-কাটা পথ',
      extraCurvature: 0,
      widthMult: 1.0,
    },
    rightArm: {
      label: 'Kadamtali Bazar Loop',
      labelBn: 'কদমতলী বাজার পথ',
      extraCurvature: 0.022,
      widthMult: 0.94,
    },
  },
  {
    id: 'ctg_br_gec',
    mapId: 'chattogram',
    groundX: 214,
    endX: 252,
    name: 'GEC Radial Junction',
    nameBn: 'জিইসি গোলচত্বর মোড়',
    leftArm: {
      label: '2 No. Gate Corridor',
      labelBn: '২ নং গেট সড়ক',
      extraCurvature: -0.022,
      widthMult: 1.02,
    },
    centerArm: {
      label: 'GEC Main Slope',
      labelBn: 'জিইসি মূল ঢাল',
      extraCurvature: 0,
      widthMult: 1.0,
    },
    rightArm: {
      label: 'Mehedibag Ridge Rd',
      labelBn: 'মেহেদীবাগ টিলা সড়ক',
      extraCurvature: 0.02,
      extraElevation: 1.4,
      widthMult: 0.96,
    },
  },

  // Sylhet (cycle 300)
  {
    id: 'syl_br_keane',
    mapId: 'sylhet',
    groundX: 54,
    endX: 98,
    name: 'Keane Bridge Approach',
    nameBn: 'কীন ব্রিজ সংযোগ মোড়',
    leftArm: {
      label: 'Surma Riverbank Loop',
      labelBn: 'সুরমা পাড়ের পথ',
      extraCurvature: -0.022,
      widthMult: 0.94,
      roadSurfaceOverride: 'hbb_brick',
    },
    centerArm: {
      label: 'Keane Bridge Rd',
      labelBn: 'কীন ব্রিজ সড়ক',
      extraCurvature: 0,
      widthMult: 1.0,
    },
    rightArm: {
      label: 'Station Bazar Lane',
      labelBn: 'স্টেশন বাজার লেন',
      extraCurvature: 0.022,
      widthMult: 0.96,
    },
  },
  {
    id: 'syl_br_amberkhana',
    mapId: 'sylhet',
    groundX: 212,
    endX: 256,
    name: 'Amberkhana Tea Fork',
    nameBn: 'আম্বরখানা চা-বাগান মোড়',
    leftArm: {
      label: 'Lakkatura Tea Garden Trail',
      labelBn: 'লাক্কাতুরা চা-বাগান পথ',
      extraCurvature: -0.025,
      extraElevation: 1.2,
      widthMult: 0.94,
      roadSurfaceOverride: 'hbb_brick',
    },
    centerArm: {
      label: 'Amberkhana Main Way',
      labelBn: 'আম্বরখানা প্রধান পথ',
      extraCurvature: 0,
      widthMult: 1.0,
    },
    rightArm: {
      label: 'Airport Hill Bypass',
      labelBn: 'এয়ারপোর্ট টিলা বাইপাস',
      extraCurvature: 0.022,
      widthMult: 1.0,
    },
  },
];

function bellWeight(dist: number, halfWidth: number): number {
  if (Math.abs(dist) >= halfWidth) return 0;
  const norm = dist / halfWidth;
  return 0.5 * (1 + Math.cos(Math.PI * norm));
}

function circularDelta(a: number, b: number, cycle: number): number {
  let d = a - b;
  if (d > cycle * 0.5) d -= cycle;
  if (d < -cycle * 0.5) d += cycle;
  return d;
}

/**
 * Computes instantaneous horizontal curvature kappa (radians per tile) at groundX.
 * In Reflex Mode the road remains 100% straight (kappa = 0) so players react cleanly in 3 lanes.
 */
export function sampleRoadCurvatureAt(
  _mapId: MapId,
  _groundX: number,
  _activeBranch?: ActiveBranchState | null
): number {
  return 0;
}

/**
 * Smooth road width scale multiplier (accounts for narrowing Old Dhaka alleys, wide boulevards,
 * Tigerpass hill-cut tapers, and active branch width multipliers).
 */
export function sampleRoadWidthScaleAt(
  mapId: MapId,
  groundX: number,
  baseDistrictRoadScale = 1,
  activeBranch?: ActiveBranchState | null
): number {
  let scale = baseDistrictRoadScale;
  if (activeBranch && groundX >= activeBranch.startX && groundX <= activeBranch.endX) {
    const span = Math.max(4, activeBranch.endX - activeBranch.startX);
    const t = (groundX - activeBranch.startX) / span;
    const blend = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);
    scale *= 1 + (activeBranch.widthMult - 1) * blend;
  }
  return Math.max(0.88, Math.min(1.18, scale));
}

/**
 * Computes additional flyover / overpass / branch ramp elevation on top of base regional hill height.
 */
export function computeFlyoverAndBranchElevationY(
  mapId: MapId,
  groundX: number,
  activeBranch?: ActiveBranchState | null
): number {
  const cycle = getCycleLengthForMap(mapId);
  const wx = wrapGroundX(mapId, groundX);
  let y = 0;

  if (mapId === 'dhaka') {
    // Farmgate flyover approach crest (s = 322..354)
    if (wx > 322 && wx < 354) {
      const t = (wx - 322) / 32;
      y += Math.sin(t * Math.PI) * 2.1;
    }
    // Mirpur-10 metro overpass rise (s = 368..396)
    if (wx > 368 && wx < 396) {
      const t = (wx - 368) / 28;
      y += Math.sin(t * Math.PI) * 1.35;
    }
  } else if (mapId === 'chattogram') {
    // Port Link flyover ramp (s = 54..82)
    if (wx > 54 && wx < 82) {
      const t = (wx - 54) / 28;
      y += Math.sin(t * Math.PI) * 1.9;
    }
    // Tigerpass hill-cut saddle ridge (s = 136..178)
    if (wx > 136 && wx < 178) {
      const t = (wx - 136) / 42;
      y += Math.sin(t * Math.PI) * 1.55;
    }
  }

  if (
    activeBranch &&
    activeBranch.extraElevation !== 0 &&
    groundX >= activeBranch.startX &&
    groundX <= activeBranch.endX
  ) {
    const span = Math.max(4, activeBranch.endX - activeBranch.startX);
    const t = (groundX - activeBranch.startX) / span;
    y += Math.sin(t * Math.PI) * activeBranch.extraElevation;
  }

  return y;
}

export interface SpineSample {
  s: number;
  x: number;
  y: number;
  z: number;
  headingRad: number;
  /** Forward unit tangent in XZ: (sin(heading), -cos(heading)) */
  tx: number;
  tz: number;
  /** Right unit normal in XZ: (cos(heading), sin(heading)) */
  nx: number;
  nz: number;
  kappa: number;
}

export interface LocalSpineTable {
  activeS: number;
  minS: number;
  maxS: number;
  step: number;
  samples: SpineSample[];
}

/**
 * Integrates road spline relative to (activeS -> origin (0, y0, 0), heading = 0 facing -Z).
 * Because integration only covers [-8, +52] tiles around activeS, 916 km runs retain full precision.
 */
export function integrateLocalSpine(params: {
  mapId: MapId;
  activeS: number;
  minS: number;
  maxS: number;
  step?: number;
  baseElevationFn: (mapId: MapId, s: number) => number;
  activeBranch?: ActiveBranchState | null;
}): LocalSpineTable {
  const { mapId, activeS, minS, maxS, step = 0.5, baseElevationFn, activeBranch } = params;
  const totalSpan = Math.max(step, maxS - minS);
  const count = Math.ceil(totalSpan / step) + 1;
  const samples: SpineSample[] = new Array(count);

  const evalY = (s: number) =>
    baseElevationFn(mapId, s) + computeFlyoverAndBranchElevationY(mapId, s, activeBranch);

  // Locate index closest to activeS
  const anchorIdx = Math.max(0, Math.min(count - 1, Math.round((activeS - minS) / step)));
  const anchorS = minS + anchorIdx * step;

  // Compute exact offset from activeS to anchorS first
  const dsInit = anchorS - activeS;
  const kInit = sampleRoadCurvatureAt(mapId, activeS + dsInit * 0.5, activeBranch);
  const hAnchor = kInit * dsInit;
  const xAnchor = Math.sin(hAnchor * 0.5) * (dsInit * SPLINE_TILE_LEN);
  const zAnchor = -Math.cos(hAnchor * 0.5) * (dsInit * SPLINE_TILE_LEN);

  samples[anchorIdx] = {
    s: anchorS,
    x: xAnchor,
    y: evalY(anchorS),
    z: zAnchor,
    headingRad: hAnchor,
    tx: Math.sin(hAnchor),
    tz: -Math.cos(hAnchor),
    nx: Math.cos(hAnchor),
    nz: Math.sin(hAnchor),
    kappa: sampleRoadCurvatureAt(mapId, anchorS, activeBranch),
  };

  // Forward pass (anchorIdx + 1 .. count - 1)
  let h = hAnchor;
  let x = xAnchor;
  let z = zAnchor;
  for (let i = anchorIdx + 1; i < count; i++) {
    const prevS = minS + (i - 1) * step;
    const curS = minS + i * step;
    const midK = sampleRoadCurvatureAt(mapId, (prevS + curS) * 0.5, activeBranch);
    const hMid = h + 0.5 * midK * step;
    x += Math.sin(hMid) * (step * SPLINE_TILE_LEN);
    z += -Math.cos(hMid) * (step * SPLINE_TILE_LEN);
    h += midK * step;
    samples[i] = {
      s: curS,
      x,
      y: evalY(curS),
      z,
      headingRad: h,
      tx: Math.sin(h),
      tz: -Math.cos(h),
      nx: Math.cos(h),
      nz: Math.sin(h),
      kappa: sampleRoadCurvatureAt(mapId, curS, activeBranch),
    };
  }

  // Backward pass (anchorIdx - 1 .. 0)
  h = hAnchor;
  x = xAnchor;
  z = zAnchor;
  for (let i = anchorIdx - 1; i >= 0; i--) {
    const nextS = minS + (i + 1) * step;
    const curS = minS + i * step;
    const midK = sampleRoadCurvatureAt(mapId, (curS + nextS) * 0.5, activeBranch);
    const hMid = h - 0.5 * midK * step;
    x -= Math.sin(hMid) * (step * SPLINE_TILE_LEN);
    z -= -Math.cos(hMid) * (step * SPLINE_TILE_LEN);
    h -= midK * step;
    samples[i] = {
      s: curS,
      x,
      y: evalY(curS),
      z,
      headingRad: h,
      tx: Math.sin(h),
      tz: -Math.cos(h),
      nx: Math.cos(h),
      nz: Math.sin(h),
      kappa: sampleRoadCurvatureAt(mapId, curS, activeBranch),
    };
  }

  return {
    activeS,
    minS,
    maxS,
    step,
    samples,
  };
}

/**
 * Linearly interpolates a SpineSample at any longitudinal coordinate s inside table bounds.
 */
export function sampleLocalSpineAt(
  table: LocalSpineTable,
  s: number,
  out: SpineSample = {
    s: 0,
    x: 0,
    y: 0,
    z: 0,
    headingRad: 0,
    tx: 0,
    tz: -1,
    nx: 1,
    nz: 0,
    kappa: 0,
  }
): SpineSample {
  const fIdx = (s - table.minS) / table.step;
  const maxIdx = table.samples.length - 1;
  if (fIdx <= 0) {
    const a = table.samples[0];
    const ds = s - a.s;
    out.s = s;
    out.headingRad = a.headingRad + a.kappa * ds;
    out.x = a.x + a.tx * (ds * SPLINE_TILE_LEN);
    out.y = a.y;
    out.z = a.z + a.tz * (ds * SPLINE_TILE_LEN);
    out.tx = Math.sin(out.headingRad);
    out.tz = -Math.cos(out.headingRad);
    out.nx = Math.cos(out.headingRad);
    out.nz = Math.sin(out.headingRad);
    out.kappa = a.kappa;
    return out;
  }
  if (fIdx >= maxIdx) {
    const b = table.samples[maxIdx];
    const ds = s - b.s;
    out.s = s;
    out.headingRad = b.headingRad + b.kappa * ds;
    out.x = b.x + b.tx * (ds * SPLINE_TILE_LEN);
    out.y = b.y;
    out.z = b.z + b.tz * (ds * SPLINE_TILE_LEN);
    out.tx = Math.sin(out.headingRad);
    out.tz = -Math.cos(out.headingRad);
    out.nx = Math.cos(out.headingRad);
    out.nz = Math.sin(out.headingRad);
    out.kappa = b.kappa;
    return out;
  }

  const i0 = Math.floor(fIdx);
  const i1 = Math.min(maxIdx, i0 + 1);
  const t = fIdx - i0;
  const a = table.samples[i0];
  const b = table.samples[i1];

  const h = a.headingRad + (b.headingRad - a.headingRad) * t;
  out.s = s;
  out.x = a.x + (b.x - a.x) * t;
  out.y = a.y + (b.y - a.y) * t;
  out.z = a.z + (b.z - a.z) * t;
  out.headingRad = h;
  out.tx = Math.sin(h);
  out.tz = -Math.cos(h);
  out.nx = Math.cos(h);
  out.nz = Math.sin(h);
  out.kappa = a.kappa + (b.kappa - a.kappa) * t;
  return out;
}

/**
 * Road turning and branch junction selection are disabled in Reflex Mode.
 */
export function findApproachingBranchJunction(
  _mapId: MapId,
  _groundX: number,
  _lookaheadTiles = 16
): { def: BranchJunctionDef; worldForkX: number; worldEndX: number; distanceTiles: number } | null {
  return null;
}

/**
 * Physical Y-fork splitting is disabled on straight Reflex Mode roads.
 */
export function findBranchForkVisualAt(
  _mapId: MapId,
  _s: number
): { def: BranchJunctionDef; forkProgress: number } | null {
  return null;
}

export const BRANCH_SELECT_LATERAL_THRESHOLD = 0.62;

/**
 * Resolves which branch arm corresponds to player's continuous lateral position at the junction threshold.
 * Small adjustments near center (|lateralPos| < 0.62) stay cleanly on the main corridor,
 * while intentional left/right steering selects connected left/right branch routes.
 * Never alters ArrowUp/W/Space jump!
 */
export function resolveBranchChoiceForLateral(
  def: BranchJunctionDef,
  lateralPos: number,
  threshold = BRANCH_SELECT_LATERAL_THRESHOLD
): BranchArmChoice {
  if (lateralPos <= -threshold && def.leftArm) return 'left';
  if (lateralPos >= threshold && def.rightArm) return 'right';
  return 'center';
}

/**
 * Resolves which branch arm corresponds to player's lane position at the junction threshold.
 * Left lane (-1) picks Left branch if present; Right lane (1) picks Right branch if present;
 * Center lane (0) stays on Main corridor. Never alters ArrowUp/W/Space jump!
 */
export function resolveBranchChoiceForLane(
  def: BranchJunctionDef,
  lane: LaneIndex
): BranchArmChoice {
  return resolveBranchChoiceForLateral(def, lane);
}
