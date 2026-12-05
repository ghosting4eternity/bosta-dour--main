import { sampleRoadCurvatureAt, sampleRoadWidthScaleAt } from './roadSpline';
import type {
  BranchArmChoice,
  MapId,
  NetworkJunctionType,
  RoadPointSample,
  RoadSurfaceStyle,
} from './types';
import { sampleEnvironmentAt } from './worldSegments';

export const GRAPH_TILE_LEN = 3.0;
export const JUNCTION_DECISION_WINDOW_TILES = 16;
export const TURN_LEAD_TILES = 3.6;
export const JUNCTION_CLEAR_BUILDING_TILES = 4.8;
const SAMPLE_STEP_TILES = 0.5;

export interface WorldPos3 {
  wx: number;
  wy: number;
  wz: number;
}

export interface HeadingBasis {
  tx: number;
  tz: number;
  nx: number;
  nz: number;
}

export interface TurnTransitionCurve {
  junctionId: string;
  arm: BranchArmChoice;
  fromSegmentId: string;
  toSegmentId: string;
  entryS: number;
  exitS: number;
  totalLengthTiles: number;
  samples: RoadPointSample[];
}

export interface JunctionArmRef {
  arm: BranchArmChoice;
  targetSegmentId: string;
  label: string;
  labelBn: string;
  turnKind:
    | 'straight'
    | 'turn_left_90'
    | 'turn_right_90'
    | 'y_left'
    | 'y_right'
    | 'split_left'
    | 'split_right'
    | 'curve';
  turnAngleDeg: number;
  transitionCurve?: TurnTransitionCurve;
}

export interface RoadJunction {
  id: string;
  mapId: MapId;
  junctionType: NetworkJunctionType;
  name: string;
  nameBn: string;
  incomingSegmentId: string;
  junctionS: number;
  corridorX: number;
  worldPos: WorldPos3;
  incomingHeadingRad: number;
  arms: Partial<Record<BranchArmChoice, JunctionArmRef>>;
  defaultArm: BranchArmChoice;
  isRoundabout: boolean;
  signalized: boolean;
  hasCrosswalk: boolean;
  apronHalfTiles: number;
}

export interface RoadSegment {
  id: string;
  mapId: MapId;
  startCorridorX: number;
  lengthTiles: number;
  startHeadingRad: number;
  endHeadingRad: number;
  startPos: WorldPos3;
  endPos: WorldPos3;
  samples: RoadPointSample[];
  incomingJunctionId: string | null;
  outgoingJunctionId: string | null;
  armFromIncoming?: BranchArmChoice;
  is90TurnEntry: boolean;
  has90TurnExit: boolean;
  isSplitArm?: boolean;
  mergeRejoinPos?: WorldPos3;
  mergeRejoinHeadingRad?: number;
  mergeJunctionId?: string;
  label?: string;
  labelBn?: string;
  roadSurfaceOverride?: RoadSurfaceStyle;
  widthMult?: number;
  congestionBoost?: number;
  templateIndex: number;
}

export interface RoadNetworkGraph {
  mapId: MapId;
  segments: Map<string, RoadSegment>;
  junctions: Map<string, RoadJunction>;
  rootSegmentId: string;
  nextNodeCounter: number;
}

interface JunctionBlueprint {
  junctionType: NetworkJunctionType;
  lengthBeforeTiles: number;
  name: string;
  nameBn: string;
  leftLabel?: string;
  leftLabelBn?: string;
  centerLabel?: string;
  centerLabelBn?: string;
  rightLabel?: string;
  rightLabelBn?: string;
  defaultArm: BranchArmChoice;
  isRoundabout?: boolean;
  signalized?: boolean;
  hasCrosswalk?: boolean;
  curveAngleDeg?: number;
}

const CITY_JUNCTION_BLUEPRINTS: Record<MapId, JunctionBlueprint[]> = {
  dhaka: [
    {
      junctionType: 't_left',
      lengthBeforeTiles: 32.5,
      name: 'Sadarghat · Chawkbazar T',
      nameBn: 'সদরঘাট · চকবাজার মোড়',
      leftLabel: 'Chawkbazar Lane',
      leftLabelBn: 'চকবাজার গলি',
      centerLabel: 'Islampur Main Rd',
      centerLabelBn: 'ইসলামপুর সড়ক',
      defaultArm: 'center',
      hasCrosswalk: true,
    },
    {
      junctionType: 't_headon',
      lengthBeforeTiles: 40,
      name: 'Islampur · Nazira Bazar T',
      nameBn: 'ইসলামপুর · নাজিরাবাজার টি-মোড়',
      leftLabel: 'Lalbagh Fort Rd',
      leftLabelBn: 'লালবাগ কেল্লা রোড',
      rightLabel: 'Motijheel Link',
      rightLabelBn: 'মতিঝিল লিংক রোড',
      defaultArm: 'right',
      hasCrosswalk: true,
    },
    {
      junctionType: 'y_junction',
      lengthBeforeTiles: 36,
      name: 'Babubazar · Curzon Y-Fork',
      nameBn: 'বাবুবাজার · কার্জন ওয়াই-মোড়',
      leftLabel: 'Curzon Hall Crescent',
      leftLabelBn: 'কার্জন হল পথ',
      rightLabel: 'Dilkusha Avenue',
      rightLabelBn: 'দিলকুশা এভিনিউ',
      defaultArm: 'right',
      hasCrosswalk: true,
    },
    {
      junctionType: 'four_way',
      lengthBeforeTiles: 38,
      name: 'Shapla Chattar 4-Way',
      nameBn: 'শাপলা চত্বর চৌরাস্তা',
      leftLabel: 'Gulistan Rd',
      leftLabelBn: 'গুলিস্তান সড়ক',
      centerLabel: 'Motijheel Straight',
      centerLabelBn: 'মতিঝিল সোজা',
      rightLabel: 'Dilkusha Loop',
      rightLabelBn: 'দিলকুশা লুপ',
      defaultArm: 'center',
      isRoundabout: true,
      signalized: true,
      hasCrosswalk: true,
    },
    {
      junctionType: 't_right',
      lengthBeforeTiles: 38,
      name: 'Shahbagh · Katabon T',
      nameBn: 'শাহবাগ · কাঁটাবন মোড়',
      centerLabel: 'Farmgate Rd',
      centerLabelBn: 'ফার্মগেট সড়ক',
      rightLabel: 'TSC · Nilkhet Rd',
      rightLabelBn: 'টিএসসি · নীলক্ষেত',
      defaultArm: 'center',
      signalized: true,
      hasCrosswalk: true,
    },
    {
      junctionType: 'split_merge',
      lengthBeforeTiles: 38,
      name: 'Farmgate Flyover Split',
      nameBn: 'ফার্মগেট ফ্লাইওভার বিভাজন',
      leftLabel: 'Elevated Ramp',
      leftLabelBn: 'ফ্লাইওভার র‍্যাম্প',
      rightLabel: 'Khamarbari Lane',
      rightLabelBn: 'খামারবাড়ি সড়ক',
      defaultArm: 'left',
      hasCrosswalk: false,
    },
    {
      junctionType: 'curved_bend',
      lengthBeforeTiles: 36,
      name: 'Dhanmondi Lake Curve',
      nameBn: 'ধানমন্ডি লেক বাঁক',
      centerLabel: 'Mirpur Road Bend',
      centerLabelBn: 'মিরপুর রোড বাঁক',
      defaultArm: 'center',
      curveAngleDeg: -42,
    },
  ],
  chattogram: [
    {
      junctionType: 't_right',
      lengthBeforeTiles: 32.5,
      name: 'Patenga · Port T-Junction',
      nameBn: 'পতেঙ্গা · বন্দর মোড়',
      centerLabel: 'Port Access Rd',
      centerLabelBn: 'বন্দর সংযোগ সড়ক',
      rightLabel: 'Saltgola Quay',
      rightLabelBn: 'সল্টগোলা ঘাট',
      defaultArm: 'center',
      hasCrosswalk: true,
    },
    {
      junctionType: 't_headon',
      lengthBeforeTiles: 34,
      name: 'Saltgola · Agrabad T-End',
      nameBn: 'সল্টগোলা · আগ্রাবাদ টি-মোড়',
      leftLabel: 'Agrabad C/A',
      leftLabelBn: 'আগ্রাবাদ বাণিজ্যিক পথ',
      rightLabel: 'Halishahar Link',
      rightLabelBn: 'হালিশহর লিংক',
      defaultArm: 'left',
      signalized: true,
      hasCrosswalk: true,
    },
    {
      junctionType: 'four_way',
      lengthBeforeTiles: 36,
      name: 'Agrabad Chowmuhani 4-Way',
      nameBn: 'আগ্রাবাদ চৌমুহনী চৌরাস্তা',
      leftLabel: 'Dewanhat Overpass',
      leftLabelBn: 'দেওয়ানহাট ওভারপাস',
      centerLabel: 'Tigerpass Rd',
      centerLabelBn: 'টাইগারপাস সড়ক',
      rightLabel: 'Kadamtali Bazar',
      rightLabelBn: 'কদমতলী বাজার',
      defaultArm: 'center',
      signalized: true,
      hasCrosswalk: true,
    },
    {
      junctionType: 'y_junction',
      lengthBeforeTiles: 36,
      name: 'Tigerpass Hill Y-Fork',
      nameBn: 'টাইগারপাস পাহাড়ি ওয়াই-মোড়',
      leftLabel: 'Upper Overpass',
      leftLabelBn: 'উপরের ওভারপাস',
      rightLabel: 'New Market Slope',
      rightLabelBn: 'নিউ মার্কেট ঢাল',
      defaultArm: 'right',
      hasCrosswalk: true,
    },
    {
      junctionType: 'split_merge',
      lengthBeforeTiles: 36,
      name: 'GEC Circle Split',
      nameBn: 'জিইসি মোড় বিভাজন',
      leftLabel: '2 No. Gate Rd',
      leftLabelBn: '২ নং গেট সড়ক',
      rightLabel: 'Mehedibag Ridge',
      rightLabelBn: 'মেহেদীবাগ টিলা',
      defaultArm: 'left',
    },
    {
      junctionType: 'curved_bend',
      lengthBeforeTiles: 36,
      name: "Foy's Lake Valley Bend",
      nameBn: 'ফয়েজ লেক পাহাড়ি বাঁক',
      centerLabel: 'Pahartali Curve',
      centerLabelBn: 'পাহাড়তলী বাঁক',
      defaultArm: 'center',
      curveAngleDeg: 45,
    },
  ],
  sylhet: [
    {
      junctionType: 't_left',
      lengthBeforeTiles: 32.5,
      name: 'Surma · Chandnighat T',
      nameBn: 'সুরমা · চাঁদনীঘাট মোড়',
      leftLabel: 'Canal Footpath',
      leftLabelBn: 'খালপাড় পথ',
      centerLabel: 'Keane Bridge Rd',
      centerLabelBn: 'কীন ব্রিজ সড়ক',
      defaultArm: 'center',
      hasCrosswalk: true,
    },
    {
      junctionType: 't_headon',
      lengthBeforeTiles: 34,
      name: 'Keane Bridge · Station T',
      nameBn: 'কীন ব্রিজ · স্টেশন টি-মোড়',
      leftLabel: 'Bandar Bazar',
      leftLabelBn: 'বন্দর বাজার',
      rightLabel: 'Zindabazar Rd',
      rightLabelBn: 'জিন্দাবাজার সড়ক',
      defaultArm: 'right',
      hasCrosswalk: true,
    },
    {
      junctionType: 'y_junction',
      lengthBeforeTiles: 36,
      name: 'Chouhatta Y-Junction',
      nameBn: 'চৌহাট্টা ওয়াই-মোড়',
      leftLabel: 'Amberkhana Rd',
      leftLabelBn: 'আম্বরখানা সড়ক',
      rightLabel: 'Rikabibazar Loop',
      rightLabelBn: 'রিকাবিবাজার লুপ',
      defaultArm: 'left',
      hasCrosswalk: true,
    },
    {
      junctionType: 'four_way',
      lengthBeforeTiles: 38,
      name: 'Zindabazar Point 4-Way',
      nameBn: 'জিন্দাবাজার পয়েন্ট চৌরাস্তা',
      leftLabel: 'Subhanighat',
      leftLabelBn: 'সুবহানীঘাট',
      centerLabel: 'Airport Tea Rd',
      centerLabelBn: 'এয়ারপোর্ট চা সড়ক',
      rightLabel: 'Kumarpara',
      rightLabelBn: 'কুমারপাড়া',
      defaultArm: 'center',
      signalized: true,
      hasCrosswalk: true,
    },
    {
      junctionType: 'split_merge',
      lengthBeforeTiles: 36,
      name: 'Lakkatura Tea Valley Split',
      nameBn: 'লাক্কাতুড়া চা-বাগান বিভাজন',
      leftLabel: 'Tea Garden Ridge',
      leftLabelBn: 'চা-বাগান টিলা পথ',
      rightLabel: 'Haor Causeway',
      rightLabelBn: 'হাওর বাঁধ পথ',
      defaultArm: 'left',
    },
    {
      junctionType: 'curved_bend',
      lengthBeforeTiles: 36,
      name: 'SUST Hill Bend',
      nameBn: 'শাবিপ্রবি পাহাড়ি বাঁক',
      centerLabel: 'Sylhet Valley Curve',
      centerLabelBn: 'সিলেট উপত্যকা বাঁক',
      defaultArm: 'center',
      curveAngleDeg: -40,
    },
  ],
};

export function normalizeAngleRad(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function headingToBasis(headingRad: number): HeadingBasis {
  return {
    tx: Math.sin(headingRad),
    tz: -Math.cos(headingRad),
    nx: Math.cos(headingRad),
    nz: Math.sin(headingRad),
  };
}

function getElevationY(mapId: MapId, corridorX: number): number {
  if (mapId === 'dhaka') return 0;
  if (mapId === 'chattogram') {
    const cycle = 300;
    const x = ((corridorX % cycle) + cycle) % cycle;
    if (x < 95) return 0;
    if (x < 245) {
      const u = Math.max(0, Math.min(1, (x - 95) / 150));
      const sm = u * u * (3 - 2 * u);
      return sm * 7.8 + Math.sin(sm * Math.PI * 2) * 0.35;
    }
    const u = Math.max(0, Math.min(1, (x - 245) / 51));
    const sm = u * u * (3 - 2 * u);
    return (1 - sm) * 7.8;
  }
  const cycle = 300;
  const x = ((corridorX % cycle) + cycle) % cycle;
  let y = 0;
  if (x >= 24 && x <= 46) {
    y += Math.sin(((x - 24) / 22) * Math.PI) * 0.9;
  }
  if (x >= 58 && x <= 88) {
    y += Math.sin(((x - 58) / 30) * Math.PI) * 1.45;
  }
  if (x >= 185 && x <= 296) {
    const t = (x - 185) / 111;
    y += Math.sin(t * Math.PI) * 3.6 + Math.sin(t * Math.PI * 3) * 0.45;
  }
  return y;
}

function buildStraightOrCurvedSamples(params: {
  mapId: MapId;
  startCorridorX: number;
  startPos: WorldPos3;
  startHeadingRad: number;
  lengthTiles: number;
  totalBendRad: number;
  bendWindowStartRatio?: number;
  bendWindowEndRatio?: number;
  widthMult?: number;
}): { samples: RoadPointSample[]; endPos: WorldPos3; endHeadingRad: number } {
  const {
    mapId,
    startCorridorX,
    startPos,
    startHeadingRad,
    lengthTiles,
    totalBendRad,
    bendWindowStartRatio = 0.25,
    bendWindowEndRatio = 0.85,
    widthMult = 1,
  } = params;

  const steps = Math.max(2, Math.round(lengthTiles / SAMPLE_STEP_TILES));
  const ds = lengthTiles / steps;
  const samples: RoadPointSample[] = [];
  let wx = startPos.wx;
  let wz = startPos.wz;
  let h = startHeadingRad;

  const bendSpan = Math.max(0.1, bendWindowEndRatio - bendWindowStartRatio);

  for (let i = 0; i <= steps; i++) {
    const s = i * ds;
    const ratio = lengthTiles > 0 ? s / lengthTiles : 0;
    const cx = startCorridorX + s;
    const env = sampleEnvironmentAt(mapId, Math.max(0, cx));
    const roadScale = sampleRoadWidthScaleAt(mapId, Math.max(0, cx), env.roadScale, null) * widthMult;
    const wy = getElevationY(mapId, cx);

    let kappa = 0;
    if (Math.abs(totalBendRad) > 1e-4 && ratio >= bendWindowStartRatio && ratio <= bendWindowEndRatio) {
      const u = (ratio - bendWindowStartRatio) / bendSpan;
      // Smooth raised cosine curvature lobe integrating exactly to totalBendRad
      kappa = (totalBendRad / (bendSpan * lengthTiles)) * (1 - Math.cos(u * Math.PI * 2));
    }

    const basis = headingToBasis(h);
    samples.push({
      s,
      wx,
      wy,
      wz,
      headingRad: h,
      tx: basis.tx,
      tz: basis.tz,
      nx: basis.nx,
      nz: basis.nz,
      kappa,
      roadScale,
    });

    if (i < steps) {
      const midH = h + kappa * ds * 0.5;
      const midBasis = headingToBasis(midH);
      wx += midBasis.tx * ds * GRAPH_TILE_LEN;
      wz += midBasis.tz * ds * GRAPH_TILE_LEN;
      h = normalizeAngleRad(h + kappa * ds);
    }
  }

  const last = samples[samples.length - 1];
  return {
    samples,
    endPos: { wx: last.wx, wy: last.wy, wz: last.wz },
    endHeadingRad: last.headingRad,
  };
}

export function buildSplitMergeBranchSamples(params: {
  mapId: MapId;
  startCorridorX: number;
  startPos: WorldPos3;
  baseHeadingRad: number;
  lengthTiles: number;
  sideSign: -1 | 1;
  lateralOffsetTiles: number;
  widthMult?: number;
}): { samples: RoadPointSample[]; endPos: WorldPos3; endHeadingRad: number } {
  const {
    mapId,
    startCorridorX,
    startPos,
    baseHeadingRad,
    lengthTiles,
    sideSign,
    lateralOffsetTiles,
    widthMult = 0.96,
  } = params;
  const steps = Math.max(4, Math.round(lengthTiles / SAMPLE_STEP_TILES));
  const ds = lengthTiles / steps;
  const basis0 = headingToBasis(baseHeadingRad);
  const rawPts: Array<{ wx: number; wy: number; wz: number; cx: number; roadScale: number }> = [];

  for (let i = 0; i <= steps; i++) {
    const s = i * ds;
    const u = s / lengthTiles;
    // Smooth bump: 0 at u=0, peaks at lateralOffsetTiles near u=0.5, 0 at u=1 with 0 derivative at both ends!
    const latTiles = sideSign * lateralOffsetTiles * Math.pow(Math.sin(Math.PI * u), 2);
    const fwdMeters = s * GRAPH_TILE_LEN;
    const latMeters = latTiles * GRAPH_TILE_LEN;
    const cx = startCorridorX + s;
    const env = sampleEnvironmentAt(mapId, Math.max(0, cx));
    const roadScale = sampleRoadWidthScaleAt(mapId, Math.max(0, cx), env.roadScale, null) * widthMult;
    rawPts.push({
      wx: startPos.wx + basis0.tx * fwdMeters + basis0.nx * latMeters,
      wy: getElevationY(mapId, cx),
      wz: startPos.wz + basis0.tz * fwdMeters + basis0.nz * latMeters,
      cx,
      roadScale,
    });
  }

  // Arc-length re-sample and compute exact local headings
  const samples: RoadPointSample[] = [];
  let accumS = 0;
  for (let i = 0; i < rawPts.length; i++) {
    const curr = rawPts[i];
    if (i > 0) {
      const prev = rawPts[i - 1];
      accumS += Math.hypot(curr.wx - prev.wx, curr.wz - prev.wz) / GRAPH_TILE_LEN;
    }
    let heading = baseHeadingRad;
    if (i > 0 && i < rawPts.length - 1) {
      const pPrev = rawPts[i - 1];
      const pNext = rawPts[i + 1];
      heading = Math.atan2(pNext.wx - pPrev.wx, -(pNext.wz - pPrev.wz));
    }
    const b = headingToBasis(heading);
    samples.push({
      s: i === 0 ? 0 : accumS,
      wx: curr.wx,
      wy: curr.wy,
      wz: curr.wz,
      headingRad: normalizeAngleRad(heading),
      tx: b.tx,
      tz: b.tz,
      nx: b.nx,
      nz: b.nz,
      kappa: 0,
      roadScale: curr.roadScale,
    });
  }

  for (let i = 1; i < samples.length - 1; i++) {
    const dh = normalizeAngleRad(samples[i + 1].headingRad - samples[i - 1].headingRad);
    const spanS = Math.max(0.1, samples[i + 1].s - samples[i - 1].s);
    samples[i].kappa = dh / spanS;
  }

  const last = samples[samples.length - 1];
  return {
    samples,
    endPos: { wx: last.wx, wy: last.wy, wz: last.wz },
    endHeadingRad: baseHeadingRad,
  };
}

export function buildYBranchSamples(params: {
  mapId: MapId;
  startCorridorX: number;
  startPos: WorldPos3;
  startHeadingRad: number;
  lengthTiles: number;
  targetDeltaHeadingRad: number;
}): { samples: RoadPointSample[]; endPos: WorldPos3; endHeadingRad: number } {
  return buildStraightOrCurvedSamples({
    mapId: params.mapId,
    startCorridorX: params.startCorridorX,
    startPos: params.startPos,
    startHeadingRad: params.startHeadingRad,
    lengthTiles: params.lengthTiles,
    totalBendRad: params.targetDeltaHeadingRad,
    bendWindowStartRatio: 0.04,
    bendWindowEndRatio: 0.45,
    widthMult: 0.96,
  });
}

export function buildTurnTransitionCurve(params: {
  junctionId: string;
  arm: BranchArmChoice;
  fromSegment: RoadSegment;
  toSegment: RoadSegment;
  leadTiles?: number;
}): TurnTransitionCurve {
  const { junctionId, arm, fromSegment, toSegment, leadTiles = TURN_LEAD_TILES } = params;
  const entryS = Math.max(0, fromSegment.lengthTiles - leadTiles);
  const exitS = Math.min(toSegment.lengthTiles, leadTiles);
  const p0Sample = sampleSegmentAt(fromSegment, entryS);
  const p3Sample = sampleSegmentAt(toSegment, exitS);

  const radiusMeters = leadTiles * GRAPH_TILE_LEN;
  // Quarter-circle cubic Bezier constant (4*(sqrt(2)-1)/3)
  const handleMeters = 0.55228 * radiusMeters;

  const p0x = p0Sample.wx;
  const p0z = p0Sample.wz;
  const p1x = p0x + p0Sample.tx * handleMeters;
  const p1z = p0z + p0Sample.tz * handleMeters;

  const p3x = p3Sample.wx;
  const p3z = p3Sample.wz;
  const p2x = p3x - p3Sample.tx * handleMeters;
  const p2z = p3z - p3Sample.tz * handleMeters;

  const rawSteps = 28;
  const raw: Array<{ wx: number; wy: number; wz: number; heading: number; roadScale: number }> = [];
  for (let i = 0; i <= rawSteps; i++) {
    const t = i / rawSteps;
    const mt = 1 - t;
    const wx =
      mt * mt * mt * p0x +
      3 * mt * mt * t * p1x +
      3 * mt * t * t * p2x +
      t * t * t * p3x;
    const wz =
      mt * mt * mt * p0z +
      3 * mt * mt * t * p1z +
      3 * mt * t * t * p2z +
      t * t * t * p3z;
    const dwx =
      3 * mt * mt * (p1x - p0x) +
      6 * mt * t * (p2x - p1x) +
      3 * t * t * (p3x - p2x);
    const dwz =
      3 * mt * mt * (p1z - p0z) +
      6 * mt * t * (p2z - p1z) +
      3 * t * t * (p3z - p2z);
    const heading =
      i === 0
        ? p0Sample.headingRad
        : i === rawSteps
          ? p3Sample.headingRad
          : normalizeAngleRad(Math.atan2(dwx, -dwz));
    const wy = p0Sample.wy + (p3Sample.wy - p0Sample.wy) * t;
    const roadScale = p0Sample.roadScale + (p3Sample.roadScale - p0Sample.roadScale) * t;
    raw.push({ wx, wy, wz, heading, roadScale });
  }

  const samples: RoadPointSample[] = [];
  let accumS = 0;
  for (let i = 0; i < raw.length; i++) {
    const cur = raw[i];
    if (i > 0) {
      const prev = raw[i - 1];
      accumS += Math.hypot(cur.wx - prev.wx, cur.wz - prev.wz) / GRAPH_TILE_LEN;
    }
    const b = headingToBasis(cur.heading);
    samples.push({
      s: accumS,
      wx: cur.wx,
      wy: cur.wy,
      wz: cur.wz,
      headingRad: cur.heading,
      tx: b.tx,
      tz: b.tz,
      nx: b.nx,
      nz: b.nz,
      kappa: 0,
      roadScale: cur.roadScale,
    });
  }

  for (let i = 1; i < samples.length - 1; i++) {
    const dh = normalizeAngleRad(samples[i + 1].headingRad - samples[i - 1].headingRad);
    const spanS = Math.max(0.05, samples[i + 1].s - samples[i - 1].s);
    samples[i].kappa = dh / spanS;
  }

  return {
    junctionId,
    arm,
    fromSegmentId: fromSegment.id,
    toSegmentId: toSegment.id,
    entryS,
    exitS,
    totalLengthTiles: accumS,
    samples,
  };
}

function sampleFromSamples(
  samples: RoadPointSample[],
  s: number,
  out: RoadPointSample = {
    s: 0,
    wx: 0,
    wy: 0,
    wz: 0,
    headingRad: 0,
    tx: 0,
    tz: -1,
    nx: 1,
    nz: 0,
    kappa: 0,
    roadScale: 1,
  }
): RoadPointSample {
  if (samples.length === 0) return out;
  if (s <= samples[0].s) {
    const f = samples[0];
    const ds = s - f.s;
    out.s = s;
    out.wx = f.wx + f.tx * ds * GRAPH_TILE_LEN;
    out.wy = f.wy;
    out.wz = f.wz + f.tz * ds * GRAPH_TILE_LEN;
    out.headingRad = f.headingRad;
    out.tx = f.tx;
    out.tz = f.tz;
    out.nx = f.nx;
    out.nz = f.nz;
    out.kappa = f.kappa;
    out.roadScale = f.roadScale;
    return out;
  }
  const last = samples[samples.length - 1];
  if (s >= last.s) {
    const ds = s - last.s;
    out.s = s;
    out.wx = last.wx + last.tx * ds * GRAPH_TILE_LEN;
    out.wy = last.wy;
    out.wz = last.wz + last.tz * ds * GRAPH_TILE_LEN;
    out.headingRad = last.headingRad;
    out.tx = last.tx;
    out.tz = last.tz;
    out.nx = last.nx;
    out.nz = last.nz;
    out.kappa = last.kappa;
    out.roadScale = last.roadScale;
    return out;
  }

  // Binary search in samples
  let lo = 0;
  let hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].s <= s) lo = mid;
    else hi = mid;
  }
  const a = samples[lo];
  const b = samples[hi];
  const span = b.s - a.s;
  const t = span > 1e-6 ? (s - a.s) / span : 0;
  const dh = normalizeAngleRad(b.headingRad - a.headingRad);
  const heading = normalizeAngleRad(a.headingRad + dh * t);
  const basis = headingToBasis(heading);

  out.s = s;
  out.wx = a.wx + (b.wx - a.wx) * t;
  out.wy = a.wy + (b.wy - a.wy) * t;
  out.wz = a.wz + (b.wz - a.wz) * t;
  out.headingRad = heading;
  out.tx = basis.tx;
  out.tz = basis.tz;
  out.nx = basis.nx;
  out.nz = basis.nz;
  out.kappa = a.kappa + (b.kappa - a.kappa) * t;
  out.roadScale = a.roadScale + (b.roadScale - a.roadScale) * t;
  return out;
}

export function sampleSegmentAt(
  segment: RoadSegment,
  s: number,
  out?: RoadPointSample
): RoadPointSample {
  return sampleFromSamples(segment.samples, s, out);
}

export function sampleTurnTransitionAt(
  curve: TurnTransitionCurve,
  s: number,
  out?: RoadPointSample
): RoadPointSample {
  return sampleFromSamples(curve.samples, s, out);
}

function createSegmentFromBlueprint(params: {
  graph: RoadNetworkGraph;
  startCorridorX: number;
  startPos: WorldPos3;
  startHeadingRad: number;
  lengthTiles: number;
  incomingJunctionId: string | null;
  armFromIncoming?: BranchArmChoice;
  is90TurnEntry: boolean;
  totalBendRad?: number;
  templateIndex: number;
  label?: string;
  labelBn?: string;
  roadSurfaceOverride?: RoadSurfaceStyle;
  widthMult?: number;
  congestionBoost?: number;
}): RoadSegment {
  const {
    graph,
    startCorridorX,
    startPos,
    startHeadingRad,
    lengthTiles,
    incomingJunctionId,
    armFromIncoming,
    is90TurnEntry,
    totalBendRad = 0,
    templateIndex,
    label,
    labelBn,
    roadSurfaceOverride,
    widthMult,
    congestionBoost,
  } = params;

  const built = buildStraightOrCurvedSamples({
    mapId: graph.mapId,
    startCorridorX,
    startPos,
    startHeadingRad,
    lengthTiles,
    totalBendRad,
    widthMult,
  });

  const id = `seg_${graph.mapId}_${graph.nextNodeCounter++}`;
  const seg: RoadSegment = {
    id,
    mapId: graph.mapId,
    startCorridorX,
    lengthTiles,
    startHeadingRad,
    endHeadingRad: built.endHeadingRad,
    startPos: { ...startPos },
    endPos: built.endPos,
    samples: built.samples,
    incomingJunctionId,
    outgoingJunctionId: null,
    armFromIncoming,
    is90TurnEntry,
    has90TurnExit: false,
    label,
    labelBn,
    roadSurfaceOverride,
    widthMult,
    congestionBoost,
    templateIndex,
  };
  graph.segments.set(id, seg);
  return seg;
}

function getNextLengthForTemplate(mapId: MapId, templateIdx: number): number {
  const bps = CITY_JUNCTION_BLUEPRINTS[mapId];
  return bps[templateIdx % bps.length].lengthBeforeTiles;
}

function expandSplitMergePair(graph: RoadNetworkGraph, seg: RoadSegment): void {
  if (seg.outgoingJunctionId !== null) return;
  const junctionId = `junc_${graph.mapId}_${graph.nextNodeCounter++}`;
  const endCorridorX = seg.startCorridorX + seg.lengthTiles;
  const mergeLen = 40;
  const mergeCorridorX = endCorridorX + mergeLen;
  const bp = CITY_JUNCTION_BLUEPRINTS[graph.mapId][seg.templateIndex % CITY_JUNCTION_BLUEPRINTS[graph.mapId].length];
  const baseHeading = seg.endHeadingRad;
  const basis0 = headingToBasis(baseHeading);
  const mergeWorldPos: WorldPos3 = {
    wx: seg.endPos.wx + basis0.tx * mergeLen * GRAPH_TILE_LEN,
    wy: getElevationY(graph.mapId, mergeCorridorX),
    wz: seg.endPos.wz + basis0.tz * mergeLen * GRAPH_TILE_LEN,
  };

  const mergeJunctionId = `junc_${graph.mapId}_${graph.nextNodeCounter++}`;
  const afterLen = getNextLengthForTemplate(graph.mapId, seg.templateIndex + 1);
  const afterSeg = createSegmentFromBlueprint({
    graph,
    startCorridorX: mergeCorridorX,
    startPos: mergeWorldPos,
    startHeadingRad: baseHeading,
    lengthTiles: afterLen,
    incomingJunctionId: mergeJunctionId,
    armFromIncoming: 'center',
    is90TurnEntry: false,
    templateIndex: seg.templateIndex + 1,
  });

  const mergeJunction: RoadJunction = {
    id: mergeJunctionId,
    mapId: graph.mapId,
    junctionType: 'merge_in',
    name: `${bp.name} Merge`,
    nameBn: `${bp.nameBn} সংযোগ`,
    incomingSegmentId: '',
    junctionS: mergeLen,
    corridorX: mergeCorridorX,
    worldPos: mergeWorldPos,
    incomingHeadingRad: baseHeading,
    arms: {
      center: {
        arm: 'center',
        targetSegmentId: afterSeg.id,
        label: 'Main Corridor',
        labelBn: 'মূল সড়ক',
        turnKind: 'straight',
        turnAngleDeg: 0,
      },
    },
    defaultArm: 'center',
    isRoundabout: false,
    signalized: false,
    hasCrosswalk: false,
    apronHalfTiles: 2.0,
  };
  graph.junctions.set(mergeJunctionId, mergeJunction);

  const makeSplitArm = (arm: 'left' | 'right'): RoadSegment => {
    const built = buildSplitMergeBranchSamples({
      mapId: graph.mapId,
      startCorridorX: endCorridorX,
      startPos: seg.endPos,
      baseHeadingRad: baseHeading,
      lengthTiles: mergeLen,
      sideSign: arm === 'left' ? -1 : 1,
      lateralOffsetTiles: 4.5,
    });
    const armSegId = `seg_${graph.mapId}_${graph.nextNodeCounter++}`;
    const armSeg: RoadSegment = {
      id: armSegId,
      mapId: graph.mapId,
      startCorridorX: endCorridorX,
      lengthTiles: built.samples[built.samples.length - 1].s,
      startHeadingRad: baseHeading,
      endHeadingRad: baseHeading,
      startPos: { ...seg.endPos },
      endPos: { ...mergeWorldPos },
      samples: built.samples,
      incomingJunctionId: junctionId,
      outgoingJunctionId: mergeJunctionId,
      armFromIncoming: arm,
      is90TurnEntry: false,
      has90TurnExit: false,
      isSplitArm: true,
      mergeRejoinPos: { ...mergeWorldPos },
      mergeRejoinHeadingRad: baseHeading,
      mergeJunctionId,
      label: arm === 'left' ? bp.leftLabel : bp.rightLabel,
      labelBn: arm === 'left' ? bp.leftLabelBn : bp.rightLabelBn,
      templateIndex: seg.templateIndex + 1,
    };
    graph.segments.set(armSegId, armSeg);
    return armSeg;
  };

  const leftSeg = makeSplitArm('left');
  const rightSeg = makeSplitArm('right');
  mergeJunction.incomingSegmentId = leftSeg.id;

  const junction: RoadJunction = {
    id: junctionId,
    mapId: graph.mapId,
    junctionType: 'split_merge',
    name: bp.name,
    nameBn: bp.nameBn,
    incomingSegmentId: seg.id,
    junctionS: seg.lengthTiles,
    corridorX: endCorridorX,
    worldPos: { ...seg.endPos },
    incomingHeadingRad: baseHeading,
    arms: {
      left: {
        arm: 'left',
        targetSegmentId: leftSeg.id,
        label: bp.leftLabel ?? 'Left Split',
        labelBn: bp.leftLabelBn ?? 'বাম পথ',
        turnKind: 'split_left',
        turnAngleDeg: -26,
      },
      right: {
        arm: 'right',
        targetSegmentId: rightSeg.id,
        label: bp.rightLabel ?? 'Right Split',
        labelBn: bp.rightLabelBn ?? 'ডান পথ',
        turnKind: 'split_right',
        turnAngleDeg: 26,
      },
    },
    defaultArm: bp.defaultArm,
    isRoundabout: false,
    signalized: Boolean(bp.signalized),
    hasCrosswalk: Boolean(bp.hasCrosswalk),
    apronHalfTiles: 2.2,
  };

  seg.outgoingJunctionId = junctionId;
  graph.junctions.set(junctionId, junction);
}

function expandSegmentOutgoingJunction(graph: RoadNetworkGraph, seg: RoadSegment): void {
  if (seg.outgoingJunctionId !== null) return;
  const bps = CITY_JUNCTION_BLUEPRINTS[graph.mapId];
  const bp = bps[seg.templateIndex % bps.length];

  if (bp.junctionType === 'split_merge') {
    expandSplitMergePair(graph, seg);
    return;
  }

  const junctionId = `junc_${graph.mapId}_${graph.nextNodeCounter++}`;
  const endCorridorX = seg.startCorridorX + seg.lengthTiles;
  const nextTemplateIdx = seg.templateIndex + 1;
  const nextLen = getNextLengthForTemplate(graph.mapId, nextTemplateIdx);
  const arms: Partial<Record<BranchArmChoice, JunctionArmRef>> = {};
  const inH = seg.endHeadingRad;

  const has90Arm =
    bp.junctionType === 't_headon' ||
    bp.junctionType === 't_left' ||
    bp.junctionType === 't_right' ||
    bp.junctionType === 'four_way';
  seg.has90TurnExit = has90Arm;

  if (bp.junctionType === 'curved_bend') {
    const bendRad = ((bp.curveAngleDeg ?? -42) * Math.PI) / 180;
    const outSeg = createSegmentFromBlueprint({
      graph,
      startCorridorX: endCorridorX,
      startPos: seg.endPos,
      startHeadingRad: inH,
      lengthTiles: nextLen,
      incomingJunctionId: junctionId,
      armFromIncoming: 'center',
      is90TurnEntry: false,
      totalBendRad: bendRad,
      templateIndex: nextTemplateIdx,
      label: bp.centerLabel,
      labelBn: bp.centerLabelBn,
    });
    arms.center = {
      arm: 'center',
      targetSegmentId: outSeg.id,
      label: bp.centerLabel ?? bp.name,
      labelBn: bp.centerLabelBn ?? bp.nameBn,
      turnKind: 'curve',
      turnAngleDeg: bp.curveAngleDeg ?? -42,
    };
  } else if (bp.junctionType === 'y_junction') {
    const forkRad = (38 * Math.PI) / 180;
    const buildYArm = (arm: 'left' | 'right', deltaRad: number, label?: string, labelBn?: string) => {
      const built = buildYBranchSamples({
        mapId: graph.mapId,
        startCorridorX: endCorridorX,
        startPos: seg.endPos,
        startHeadingRad: inH,
        lengthTiles: nextLen,
        targetDeltaHeadingRad: deltaRad,
      });
      const outId = `seg_${graph.mapId}_${graph.nextNodeCounter++}`;
      const outSeg: RoadSegment = {
        id: outId,
        mapId: graph.mapId,
        startCorridorX: endCorridorX,
        lengthTiles: nextLen,
        startHeadingRad: inH,
        endHeadingRad: built.endHeadingRad,
        startPos: { ...seg.endPos },
        endPos: built.endPos,
        samples: built.samples,
        incomingJunctionId: junctionId,
        outgoingJunctionId: null,
        armFromIncoming: arm,
        is90TurnEntry: false,
        has90TurnExit: false,
        label,
        labelBn,
        templateIndex: nextTemplateIdx,
      };
      graph.segments.set(outId, outSeg);
      arms[arm] = {
        arm,
        targetSegmentId: outId,
        label: label ?? (arm === 'left' ? 'Left Fork' : 'Right Fork'),
        labelBn: labelBn ?? (arm === 'left' ? 'বাম শাখা' : 'ডান শাখা'),
        turnKind: arm === 'left' ? 'y_left' : 'y_right',
        turnAngleDeg: arm === 'left' ? -38 : 38,
      };
    };
    buildYArm('left', -forkRad, bp.leftLabel, bp.leftLabelBn);
    buildYArm('right', forkRad, bp.rightLabel, bp.rightLabelBn);
  } else {
    // 90-degree orthogonal intersections (t_headon, t_left, t_right, four_way)
    if (bp.junctionType === 't_left' || bp.junctionType === 't_right' || bp.junctionType === 'four_way') {
      const centerSeg = createSegmentFromBlueprint({
        graph,
        startCorridorX: endCorridorX,
        startPos: seg.endPos,
        startHeadingRad: inH,
        lengthTiles: nextLen,
        incomingJunctionId: junctionId,
        armFromIncoming: 'center',
        is90TurnEntry: true,
        templateIndex: nextTemplateIdx,
        label: bp.centerLabel,
        labelBn: bp.centerLabelBn,
      });
      arms.center = {
        arm: 'center',
        targetSegmentId: centerSeg.id,
        label: bp.centerLabel ?? 'Straight Ahead',
        labelBn: bp.centerLabelBn ?? 'সোজা পথ',
        turnKind: 'straight',
        turnAngleDeg: 0,
      };
    }

    if (bp.junctionType === 't_headon' || bp.junctionType === 't_left' || bp.junctionType === 'four_way') {
      const leftH = normalizeAngleRad(inH - Math.PI * 0.5);
      const leftSeg = createSegmentFromBlueprint({
        graph,
        startCorridorX: endCorridorX,
        startPos: seg.endPos,
        startHeadingRad: leftH,
        lengthTiles: nextLen,
        incomingJunctionId: junctionId,
        armFromIncoming: 'left',
        is90TurnEntry: true,
        templateIndex: nextTemplateIdx,
        label: bp.leftLabel,
        labelBn: bp.leftLabelBn,
      });
      const curve = buildTurnTransitionCurve({
        junctionId,
        arm: 'left',
        fromSegment: seg,
        toSegment: leftSeg,
      });
      arms.left = {
        arm: 'left',
        targetSegmentId: leftSeg.id,
        label: bp.leftLabel ?? 'Left Turn',
        labelBn: bp.leftLabelBn ?? 'বামে মোড়',
        turnKind: 'turn_left_90',
        turnAngleDeg: -90,
        transitionCurve: curve,
      };
    }

    if (bp.junctionType === 't_headon' || bp.junctionType === 't_right' || bp.junctionType === 'four_way') {
      const rightH = normalizeAngleRad(inH + Math.PI * 0.5);
      const rightSeg = createSegmentFromBlueprint({
        graph,
        startCorridorX: endCorridorX,
        startPos: seg.endPos,
        startHeadingRad: rightH,
        lengthTiles: nextLen,
        incomingJunctionId: junctionId,
        armFromIncoming: 'right',
        is90TurnEntry: true,
        templateIndex: nextTemplateIdx,
        label: bp.rightLabel,
        labelBn: bp.rightLabelBn,
      });
      const curve = buildTurnTransitionCurve({
        junctionId,
        arm: 'right',
        fromSegment: seg,
        toSegment: rightSeg,
      });
      arms.right = {
        arm: 'right',
        targetSegmentId: rightSeg.id,
        label: bp.rightLabel ?? 'Right Turn',
        labelBn: bp.rightLabelBn ?? 'ডানে মোড়',
        turnKind: 'turn_right_90',
        turnAngleDeg: 90,
        transitionCurve: curve,
      };
    }
  }

  const junction: RoadJunction = {
    id: junctionId,
    mapId: graph.mapId,
    junctionType: bp.junctionType,
    name: bp.name,
    nameBn: bp.nameBn,
    incomingSegmentId: seg.id,
    junctionS: seg.lengthTiles,
    corridorX: endCorridorX,
    worldPos: { ...seg.endPos },
    incomingHeadingRad: inH,
    arms,
    defaultArm: bp.defaultArm,
    isRoundabout: Boolean(bp.isRoundabout),
    signalized: Boolean(bp.signalized),
    hasCrosswalk: Boolean(bp.hasCrosswalk),
    apronHalfTiles: has90Arm ? TURN_LEAD_TILES : 2.2,
  };

  seg.outgoingJunctionId = junctionId;
  graph.junctions.set(junctionId, junction);
}

export function createRoadNetworkGraph(mapId: MapId): RoadNetworkGraph {
  const graph: RoadNetworkGraph = {
    mapId,
    segments: new Map(),
    junctions: new Map(),
    rootSegmentId: '',
    nextNodeCounter: 1,
  };

  const firstLen = getNextLengthForTemplate(mapId, 0);
  const rootSeg = createSegmentFromBlueprint({
    graph,
    startCorridorX: 0,
    startPos: { wx: 0, wy: getElevationY(mapId, 0), wz: 0 },
    startHeadingRad: 0,
    lengthTiles: firstLen,
    incomingJunctionId: null,
    is90TurnEntry: false,
    templateIndex: 0,
    label: 'Start Corridor',
    labelBn: 'মূল সড়ক',
  });
  graph.rootSegmentId = rootSeg.id;
  ensureGraphAhead(graph, rootSeg.id, 2);
  return graph;
}

export function ensureGraphAhead(
  graph: RoadNetworkGraph,
  fromSegmentId: string,
  minAheadJunctions = 2
): void {
  let curr = graph.segments.get(fromSegmentId);
  if (!curr) return;

  for (let depth = 0; depth < minAheadJunctions; depth++) {
    if (!curr.outgoingJunctionId) {
      expandSegmentOutgoingJunction(graph, curr);
    }
    const juncId = curr.outgoingJunctionId;
    if (!juncId) break;
    const junc = graph.junctions.get(juncId);
    if (!junc) break;

    // Also expand immediate child junctions for split_merge or primary arm so next road is always populated
    for (const armRef of Object.values(junc.arms)) {
      if (!armRef) continue;
      const childSeg = graph.segments.get(armRef.targetSegmentId);
      if (childSeg && !childSeg.outgoingJunctionId) {
        expandSegmentOutgoingJunction(graph, childSeg);
      }
    }

    const nextRef = junc.arms[junc.defaultArm] ?? Object.values(junc.arms)[0];
    if (!nextRef) break;
    curr = graph.segments.get(nextRef.targetSegmentId);
    if (!curr) break;
  }
}

export function collectReachableSegmentIds(
  graph: RoadNetworkGraph,
  currentSegmentId: string,
  previousSegmentId: string | null,
  maxDepth = 3
): Set<string> {
  const keep = new Set<string>();
  if (previousSegmentId && graph.segments.has(previousSegmentId)) {
    keep.add(previousSegmentId);
  }
  const queue: Array<{ id: string; depth: number }> = [{ id: currentSegmentId, depth: 0 }];
  while (queue.length > 0) {
    const item = queue.shift()!;
    if (keep.has(item.id)) continue;
    const seg = graph.segments.get(item.id);
    if (!seg) continue;
    keep.add(item.id);
    if (item.depth >= maxDepth) continue;
    if (seg.outgoingJunctionId) {
      const junc = graph.junctions.get(seg.outgoingJunctionId);
      if (junc) {
        for (const ref of Object.values(junc.arms)) {
          if (ref) {
            queue.push({ id: ref.targetSegmentId, depth: item.depth + 1 });
          }
        }
      }
    }
  }
  return keep;
}

export function pruneGraphBehind(
  graph: RoadNetworkGraph,
  currentSegmentId: string,
  previousSegmentId: string | null
): void {
  const keepSegs = collectReachableSegmentIds(graph, currentSegmentId, previousSegmentId, 3);
  for (const [id, seg] of graph.segments) {
    if (!keepSegs.has(id)) {
      graph.segments.delete(id);
      if (seg.outgoingJunctionId) {
        const junc = graph.junctions.get(seg.outgoingJunctionId);
        if (junc && !keepSegs.has(junc.incomingSegmentId)) {
          graph.junctions.delete(seg.outgoingJunctionId);
        }
      }
    }
  }
  for (const [jId, junc] of graph.junctions) {
    const hasKeptTarget = Object.values(junc.arms).some((a) => a && keepSegs.has(a.targetSegmentId));
    if (!keepSegs.has(junc.incomingSegmentId) && !hasKeptTarget) {
      graph.junctions.delete(jId);
    }
  }
}

/**
 * Resolves the player's branch choice at an approaching junction.
 * Strictly returns `null` when outside `JUNCTION_DECISION_WINDOW_TILES` (<= 16 tiles),
 * ensuring normal road steering far from junctions never pre-selects a turn.
 */
export function resolveJunctionTurnChoice(
  junction: RoadJunction,
  steerInput: number,
  lanePos: number,
  prevChoice: BranchArmChoice | null,
  distanceTiles: number
): BranchArmChoice | null {
  if (distanceTiles < -2 || distanceTiles > JUNCTION_DECISION_WINDOW_TILES) {
    return null;
  }

  const hasLeft = Boolean(junction.arms.left);
  const hasCenter = Boolean(junction.arms.center);
  const hasRight = Boolean(junction.arms.right);

  if (junction.junctionType === 'curved_bend') {
    return junction.defaultArm;
  }

  // Deliberate directional input inside the decision window selects left/right immediately
  if (steerInput < -0.35 && hasLeft) return 'left';
  if (steerInput > 0.35 && hasRight) return 'right';

  // Lateral position fallback when player holds a side lane approaching the turn
  if (lanePos <= -0.58 && hasLeft) return 'left';
  if (lanePos >= 0.58 && hasRight) return 'right';

  // If the player explicitly queued a valid arm earlier in this junction window and is near center, preserve it
  if (prevChoice && junction.arms[prevChoice]) {
    return prevChoice;
  }

  if (hasCenter) return 'center';
  return junction.defaultArm;
}
