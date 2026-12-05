import type {
  IntersectionKind,
  LaneIndex,
  MapId,
  RoadSurfaceStyle,
  RoadTypologyId,
  RouteBiome,
  TrafficCongestionLevel,
  TrafficSignalColor,
} from './types';

export interface RoadTypologySpec {
  id: RoadTypologyId;
  name: string;
  nameBn: string;
  hasMedian: boolean;
  hasNmvLane: boolean;
  hasFootpath: boolean;
  hasOpenDrain: boolean;
  hasCenterMarkings: boolean;
  hasRoadsideMarkets: boolean;
  hasDamagePatches: boolean;
  carriagewayWidthMult: number;
  baseTrafficCongestion: TrafficCongestionLevel;
  speedLimitScale: number;
}

export const ROAD_TYPOLOGIES: Record<RoadTypologyId, RoadTypologySpec> = {
  urban_arterial: {
    id: 'urban_arterial',
    name: 'Urban Arterial',
    nameBn: 'প্রধান নগর সড়ক',
    hasMedian: true,
    hasNmvLane: true,
    hasFootpath: true,
    hasOpenDrain: false,
    hasCenterMarkings: true,
    hasRoadsideMarkets: false,
    hasDamagePatches: true,
    carriagewayWidthMult: 1.08,
    baseTrafficCongestion: 'heavy',
    speedLimitScale: 1.06,
  },
  commercial_city: {
    id: 'commercial_city',
    name: 'Commercial City Road',
    nameBn: 'বাণিজ্যিক সড়ক',
    hasMedian: true,
    hasNmvLane: true,
    hasFootpath: true,
    hasOpenDrain: true,
    hasCenterMarkings: true,
    hasRoadsideMarkets: false,
    hasDamagePatches: true,
    carriagewayWidthMult: 1.04,
    baseTrafficCongestion: 'stop_and_go',
    speedLimitScale: 0.94,
  },
  mixed_urban: {
    id: 'mixed_urban',
    name: 'Mixed Urban Street',
    nameBn: 'মিশ্র শহরের রাস্তা',
    hasMedian: false,
    hasNmvLane: true,
    hasFootpath: true,
    hasOpenDrain: true,
    hasCenterMarkings: true,
    hasRoadsideMarkets: true,
    hasDamagePatches: true,
    carriagewayWidthMult: 1.0,
    baseTrafficCongestion: 'moderate',
    speedLimitScale: 0.98,
  },
  narrow_residential: {
    id: 'narrow_residential',
    name: 'Narrow Residential Lane',
    nameBn: 'আবাসিক গলি',
    hasMedian: false,
    hasNmvLane: true,
    hasFootpath: true,
    hasOpenDrain: false,
    hasCenterMarkings: false,
    hasRoadsideMarkets: false,
    hasDamagePatches: false,
    carriagewayWidthMult: 0.98,
    baseTrafficCongestion: 'light',
    speedLimitScale: 0.9,
  },
  old_dhaka_lane: {
    id: 'old_dhaka_lane',
    name: 'Old Dhaka Alley',
    nameBn: 'পুরান ঢাকার গলি',
    hasMedian: false,
    hasNmvLane: false,
    hasFootpath: true,
    hasOpenDrain: true,
    hasCenterMarkings: false,
    hasRoadsideMarkets: true,
    hasDamagePatches: true,
    carriagewayWidthMult: 0.94,
    baseTrafficCongestion: 'jam',
    speedLimitScale: 0.78,
  },
  market_road: {
    id: 'market_road',
    name: 'Market Road',
    nameBn: 'বাজারের রাস্তা',
    hasMedian: false,
    hasNmvLane: true,
    hasFootpath: true,
    hasOpenDrain: true,
    hasCenterMarkings: false,
    hasRoadsideMarkets: true,
    hasDamagePatches: true,
    carriagewayWidthMult: 1.0,
    baseTrafficCongestion: 'stop_and_go',
    speedLimitScale: 0.82,
  },
  school_institutional: {
    id: 'school_institutional',
    name: 'School & Campus Avenue',
    nameBn: 'বিদ্যালয় ও ক্যাম্পাস সড়ক',
    hasMedian: false,
    hasNmvLane: true,
    hasFootpath: true,
    hasOpenDrain: false,
    hasCenterMarkings: true,
    hasRoadsideMarkets: false,
    hasDamagePatches: false,
    carriagewayWidthMult: 1.02,
    baseTrafficCongestion: 'moderate',
    speedLimitScale: 0.84,
  },
  flyover_approach: {
    id: 'flyover_approach',
    name: 'Flyover & Metro Approach',
    nameBn: 'ফ্লাইওভার ও মেট্রো সড়ক',
    hasMedian: true,
    hasNmvLane: true,
    hasFootpath: true,
    hasOpenDrain: true,
    hasCenterMarkings: true,
    hasRoadsideMarkets: false,
    hasDamagePatches: true,
    carriagewayWidthMult: 1.06,
    baseTrafficCongestion: 'heavy',
    speedLimitScale: 1.04,
  },
  rural_paved: {
    id: 'rural_paved',
    name: 'Rural Paved Road',
    nameBn: 'গ্রামীণ পাকা রাস্তা',
    hasMedian: false,
    hasNmvLane: false,
    hasFootpath: true,
    hasOpenDrain: false,
    hasCenterMarkings: true,
    hasRoadsideMarkets: false,
    hasDamagePatches: false,
    carriagewayWidthMult: 0.96,
    baseTrafficCongestion: 'light',
    speedLimitScale: 0.95,
  },
  rural_brick: {
    id: 'rural_brick',
    name: 'Herringbone Brick Road',
    nameBn: 'ইটের সোলিং পথ',
    hasMedian: false,
    hasNmvLane: false,
    hasFootpath: true,
    hasOpenDrain: false,
    hasCenterMarkings: false,
    hasRoadsideMarkets: true,
    hasDamagePatches: false,
    carriagewayWidthMult: 0.94,
    baseTrafficCongestion: 'light',
    speedLimitScale: 0.85,
  },
  earthen_village: {
    id: 'earthen_village',
    name: 'Earthen Village Path',
    nameBn: 'কাঁচা মেঠো পথ',
    hasMedian: false,
    hasNmvLane: false,
    hasFootpath: true,
    hasOpenDrain: false,
    hasCenterMarkings: false,
    hasRoadsideMarkets: false,
    hasDamagePatches: false,
    carriagewayWidthMult: 0.92,
    baseTrafficCongestion: 'light',
    speedLimitScale: 0.8,
  },
  river_canal_wetland: {
    id: 'river_canal_wetland',
    name: 'River, Canal & Haor Causeway',
    nameBn: 'নদী, খাল ও হাওর বাঁধ',
    hasMedian: false,
    hasNmvLane: false,
    hasFootpath: true,
    hasOpenDrain: false,
    hasCenterMarkings: false,
    hasRoadsideMarkets: false,
    hasDamagePatches: false,
    carriagewayWidthMult: 0.98,
    baseTrafficCongestion: 'light',
    speedLimitScale: 0.88,
  },
};

export interface IntersectionDef {
  id: string;
  mapId: MapId;
  kind: IntersectionKind;
  /** Wrapped cycle groundX center of the intersection */
  groundX: number;
  /** Half longitudinal extent in ground tiles along the road */
  halfSpanX: number;
  /** Which sides have physical perpendicular cross-streets (-1 left, 1 right) */
  arms: ReadonlyArray<-1 | 1>;
  signalized: boolean;
  signalCycleSec: number;
  phaseOffsetSec: number;
  hasCrosswalk: boolean;
  isRoundabout: boolean;
  signBn: string;
  signEn: string;
}

export interface BusStopDef {
  id: string;
  mapId: MapId;
  groundX: number;
  side: -1 | 1;
  nameBn: string;
  nameEn: string;
  dwellLane: LaneIndex;
}

export const INTERSECTIONS: IntersectionDef[] = [
  // Dhaka (cycle 450) — all >= 25 tiles and >= 8 tiles clear of landmarks (52, 92, 235)
  {
    id: 'dhaka_sadarghat_t',
    mapId: 'dhaka',
    kind: 't_junction',
    groundX: 32.5,
    halfSpanX: 2.2,
    arms: [-1],
    signalized: false,
    signalCycleSec: 16,
    phaseOffsetSec: 0,
    hasCrosswalk: true,
    isRoundabout: false,
    signBn: 'চকবাজার · সদরঘাট',
    signEn: 'Chawkbazar · Sadarghat',
  },
  {
    id: 'dhaka_old_lane_cross',
    mapId: 'dhaka',
    kind: 'narrow_lane',
    groundX: 72.5,
    halfSpanX: 2.0,
    arms: [-1, 1],
    signalized: false,
    signalCycleSec: 14,
    phaseOffsetSec: 2,
    hasCrosswalk: false,
    isRoundabout: false,
    signBn: 'ইসলামপুর · নাজিরাবাজার',
    signEn: 'Islampur · Nazira Bazar',
  },
  {
    id: 'dhaka_motijheel_shapla',
    mapId: 'dhaka',
    kind: 'roundabout_apron',
    groundX: 127.5,
    halfSpanX: 3.1,
    arms: [-1, 1],
    signalized: true,
    signalCycleSec: 18,
    phaseOffsetSec: 3,
    hasCrosswalk: true,
    isRoundabout: true,
    signBn: 'শাপলা চত্বর · দিলকুশা',
    signEn: 'Shapla Chattar · Dilkusha',
  },
  {
    id: 'dhaka_shahbagh_market',
    mapId: 'dhaka',
    kind: 'market_crossing',
    groundX: 182.5,
    halfSpanX: 2.6,
    arms: [-1, 1],
    signalized: true,
    signalCycleSec: 16,
    phaseOffsetSec: 7,
    hasCrosswalk: true,
    isRoundabout: false,
    signBn: 'শাহবাগ মোড় · কাঁটাবন',
    signEn: 'Shahbagh · Katabon',
  },
  {
    id: 'dhaka_dhanmondi_3way',
    mapId: 'dhaka',
    kind: 'three_way',
    groundX: 282.5,
    halfSpanX: 2.4,
    arms: [-1],
    signalized: false,
    signalCycleSec: 15,
    phaseOffsetSec: 4,
    hasCrosswalk: true,
    isRoundabout: false,
    signBn: 'ধানমন্ডি ২৭ · লেক রোড',
    signEn: 'Dhanmondi 27 · Lake Rd',
  },
  {
    id: 'dhaka_farmgate_ramp',
    mapId: 'dhaka',
    kind: 'flyover_ramp',
    groundX: 332.5,
    halfSpanX: 2.8,
    arms: [-1, 1],
    signalized: true,
    signalCycleSec: 17,
    phaseOffsetSec: 1,
    hasCrosswalk: true,
    isRoundabout: false,
    signBn: 'ফার্মগেট · খামারবাড়ি',
    signEn: 'Farmgate · Khamarbari',
  },
  {
    id: 'dhaka_mirpur10_roundabout',
    mapId: 'dhaka',
    kind: 'roundabout_apron',
    groundX: 382.5,
    halfSpanX: 3.1,
    arms: [-1, 1],
    signalized: true,
    signalCycleSec: 18,
    phaseOffsetSec: 9,
    hasCrosswalk: true,
    isRoundabout: true,
    signBn: 'মিরপুর-১০ · কাজীপাড়া',
    signEn: 'Mirpur-10 · Kazipara',
  },
  {
    id: 'dhaka_uttara_service',
    mapId: 'dhaka',
    kind: 'service_merge',
    groundX: 427.5,
    halfSpanX: 2.5,
    arms: [1],
    signalized: true,
    signalCycleSec: 15,
    phaseOffsetSec: 5,
    hasCrosswalk: true,
    isRoundabout: false,
    signBn: 'উত্তরা সেক্টর-৭ · দিয়াবাড়ি',
    signEn: 'Uttara Sec-7 · Diabari',
  },

  // Chattogram (cycle 300) — clear of landmarks (34, 82, 175, 272)
  {
    id: 'ctg_port_ramp',
    mapId: 'chattogram',
    kind: 'flyover_ramp',
    groundX: 62.5,
    halfSpanX: 2.6,
    arms: [-1],
    signalized: true,
    signalCycleSec: 16,
    phaseOffsetSec: 2,
    hasCrosswalk: true,
    isRoundabout: false,
    signBn: 'বন্দর সংযোগ · সল্টগোলা',
    signEn: 'Port Link · Saltgola',
  },
  {
    id: 'ctg_agrabad_4way',
    mapId: 'chattogram',
    kind: 'four_way',
    groundX: 127.5,
    halfSpanX: 2.8,
    arms: [-1, 1],
    signalized: true,
    signalCycleSec: 17,
    phaseOffsetSec: 6,
    hasCrosswalk: true,
    isRoundabout: false,
    signBn: 'আগ্রাবাদ · টাইগারপাস মোড়',
    signEn: 'Agrabad · Tigerpass',
  },
  {
    id: 'ctg_newmarket_junction',
    mapId: 'chattogram',
    kind: 'market_crossing',
    groundX: 157.5,
    halfSpanX: 2.4,
    arms: [1],
    signalized: false,
    signalCycleSec: 15,
    phaseOffsetSec: 3,
    hasCrosswalk: true,
    isRoundabout: false,
    signBn: 'রেয়াজউদ্দিন বাজার · কোতোয়ালি',
    signEn: 'Reazuddin Bazar · Kotwali',
  },
  {
    id: 'ctg_gec_roundabout',
    mapId: 'chattogram',
    kind: 'roundabout_apron',
    groundX: 227.5,
    halfSpanX: 3.0,
    arms: [-1, 1],
    signalized: true,
    signalCycleSec: 18,
    phaseOffsetSec: 10,
    hasCrosswalk: true,
    isRoundabout: true,
    signBn: 'জিইসি মোড় · নাসিরাবাদ',
    signEn: 'GEC Circle · Nasirabad',
  },

  // Sylhet (cycle 300) — clear of landmarks (30, 74, 175, 272)
  {
    id: 'syl_keane_approach',
    mapId: 'sylhet',
    kind: 'three_way',
    groundX: 57.5,
    halfSpanX: 2.3,
    arms: [-1],
    signalized: false,
    signalCycleSec: 15,
    phaseOffsetSec: 1,
    hasCrosswalk: true,
    isRoundabout: false,
    signBn: 'কীন ব্রিজ · চাঁদনীঘাট',
    signEn: 'Keane Bridge · Chandnighat',
  },
  {
    id: 'syl_bandar_market',
    mapId: 'sylhet',
    kind: 'market_crossing',
    groundX: 127.5,
    halfSpanX: 2.5,
    arms: [-1, 1],
    signalized: true,
    signalCycleSec: 15,
    phaseOffsetSec: 4,
    hasCrosswalk: true,
    isRoundabout: false,
    signBn: 'বন্দর বাজার · কোর্ট পয়েন্ট',
    signEn: 'Bandar Bazar · Court Pt',
  },
  {
    id: 'syl_zindabazar_cross',
    mapId: 'sylhet',
    kind: 'four_way',
    groundX: 192.5,
    halfSpanX: 2.6,
    arms: [-1, 1],
    signalized: true,
    signalCycleSec: 16,
    phaseOffsetSec: 8,
    hasCrosswalk: true,
    isRoundabout: false,
    signBn: 'চৌহাট্টা · জিন্দাবাজার',
    signEn: 'Chouhatta · Zindabazar',
  },
  {
    id: 'syl_amberkhana_t',
    mapId: 'sylhet',
    kind: 'narrow_lane',
    groundX: 217.5,
    halfSpanX: 2.1,
    arms: [1],
    signalized: false,
    signalCycleSec: 14,
    phaseOffsetSec: 0,
    hasCrosswalk: false,
    isRoundabout: false,
    signBn: 'আম্বরখানা · এয়ারপোর্ট রোড',
    signEn: 'Amberkhana · Airport Rd',
  },
];

export const BUS_STOPS: BusStopDef[] = [
  // Dhaka
  {
    id: 'bus_dhaka_sadarghat',
    mapId: 'dhaka',
    groundX: 42.5,
    side: -1,
    nameBn: 'সদরঘাট বাস স্ট্যান্ড',
    nameEn: 'Sadarghat Stop',
    dwellLane: -1,
  },
  {
    id: 'bus_dhaka_motijheel',
    mapId: 'dhaka',
    groundX: 117.5,
    side: 1,
    nameBn: 'মতিঝিল শাপলা স্টপ',
    nameEn: 'Motijheel Stop',
    dwellLane: 1,
  },
  {
    id: 'bus_dhaka_shahbagh',
    mapId: 'dhaka',
    groundX: 197.5,
    side: -1,
    nameBn: 'শাহবাগ মোড় বাস স্টপ',
    nameEn: 'Shahbagh Stop',
    dwellLane: -1,
  },
  {
    id: 'bus_dhaka_farmgate',
    mapId: 'dhaka',
    groundX: 317.5,
    side: 1,
    nameBn: 'ফার্মগেট বাস বে',
    nameEn: 'Farmgate Bus Bay',
    dwellLane: 1,
  },
  {
    id: 'bus_dhaka_mirpur',
    mapId: 'dhaka',
    groundX: 367.5,
    side: -1,
    nameBn: 'মিরপুর কাজীপাড়া স্টপ',
    nameEn: 'Kazipara Stop',
    dwellLane: -1,
  },
  {
    id: 'bus_dhaka_uttara',
    mapId: 'dhaka',
    groundX: 417.5,
    side: 1,
    nameBn: 'উত্তরা আজমপুর স্টপ',
    nameEn: 'Azampur Stop',
    dwellLane: 1,
  },

  // Chattogram
  {
    id: 'bus_ctg_agrabad',
    mapId: 'chattogram',
    groundX: 107.5,
    side: 1,
    nameBn: 'আগ্রাবাদ বাস স্টপ',
    nameEn: 'Agrabad Stop',
    dwellLane: 1,
  },
  {
    id: 'bus_ctg_newmarket',
    mapId: 'chattogram',
    groundX: 192.5,
    side: -1,
    nameBn: 'নিউ মার্কেট মোড় স্টপ',
    nameEn: 'New Market Stop',
    dwellLane: -1,
  },
  {
    id: 'bus_ctg_pahartali',
    mapId: 'chattogram',
    groundX: 247.5,
    side: 1,
    nameBn: 'পাহাড়তলী বাস স্টপ',
    nameEn: 'Pahartali Stop',
    dwellLane: 1,
  },

  // Sylhet
  {
    id: 'bus_syl_keane',
    mapId: 'sylhet',
    groundX: 87.5,
    side: -1,
    nameBn: 'কীন ব্রিজ স্টেশন স্টপ',
    nameEn: 'Station Rd Stop',
    dwellLane: -1,
  },
  {
    id: 'bus_syl_zindabazar',
    mapId: 'sylhet',
    groundX: 157.5,
    side: 1,
    nameBn: 'জিন্দাবাজার পয়েন্ট',
    nameEn: 'Zindabazar Stop',
    dwellLane: 1,
  },
];

export function getCycleLengthForMap(mapId: MapId): number {
  return mapId === 'dhaka' ? 450 : 300;
}

export function wrapGroundX(mapId: MapId, groundX: number): number {
  const cycle = getCycleLengthForMap(mapId);
  return ((groundX % cycle) + cycle) % cycle;
}

export function resolveRoadTypology(
  mapId: MapId,
  districtId: string,
  biome: RouteBiome,
  roadSurface: RoadSurfaceStyle,
  isRural: boolean
): RoadTypologyId {
  if (roadSurface === 'bamboo_bridge' || roadSurface === 'haor_embankment') {
    return 'river_canal_wetland';
  }
  if (biome === 'waterfront' && (districtId === 'ctg_patenga' || districtId === 'dhaka_sadarghat')) {
    return 'river_canal_wetland';
  }
  if (roadSurface === 'mud_road' || roadSurface === 'wet_mud' || biome === 'mud_road' || biome === 'rainy_village') {
    return 'earthen_village';
  }
  if (roadSurface === 'hbb_brick' && (biome === 'village_lane' || districtId === 'syl_surma')) {
    return 'rural_brick';
  }
  if (biome === 'tea_valley' || (mapId === 'chattogram' && districtId === 'ctg_foys_lake')) {
    return 'rural_paved';
  }
  if (biome === 'old_alley' || districtId === 'dhaka_old_dhaka') {
    return 'old_dhaka_lane';
  }
  if (biome === 'school_ground' || districtId === 'dhaka_du') {
    return 'school_institutional';
  }
  if (biome === 'village_market' || districtId === 'dhaka_shahbagh' || districtId === 'ctg_new_market' || districtId === 'syl_bandar_bazar') {
    return 'market_road';
  }
  if (districtId === 'dhaka_mirpur' || districtId === 'ctg_port') {
    return 'flyover_approach';
  }
  if (districtId === 'dhaka_motijheel' || districtId === 'syl_zindabazar') {
    return 'commercial_city';
  }
  if (districtId === 'dhaka_farmgate' || districtId === 'dhaka_uttara' || districtId === 'ctg_agrabad') {
    return 'urban_arterial';
  }
  if (districtId === 'dhaka_dhanmondi' || districtId === 'ctg_gec') {
    return 'narrow_residential';
  }
  if (isRural) {
    return 'rural_paved';
  }
  return 'mixed_urban';
}

export function getIntersectionAt(
  mapId: MapId,
  groundX: number,
  extraPadX = 0
): IntersectionDef | null {
  const wx = wrapGroundX(mapId, groundX);
  for (const inter of INTERSECTIONS) {
    if (inter.mapId !== mapId) continue;
    if (Math.abs(wx - inter.groundX) <= inter.halfSpanX + extraPadX) {
      return inter;
    }
  }
  return null;
}

export function isInsideIntersectionApron(
  mapId: MapId,
  groundX: number,
  armSide?: -1 | 1,
  extraPadX = 0.25
): boolean {
  const inter = getIntersectionAt(mapId, groundX, extraPadX);
  if (!inter) return false;
  if (armSide === undefined) return true;
  return inter.arms.includes(armSide);
}

export function isSpanCrossingIntersectionBuildingGap(
  mapId: MapId,
  minX: number,
  maxX: number,
  side: -1 | 1
): boolean {
  const centerX = (minX + maxX) * 0.5;
  const halfLen = (maxX - minX) * 0.5;
  return isInsideIntersectionApron(mapId, centerX, side, halfLen + 0.35);
}

export function getSignalStateAt(
  inter: IntersectionDef,
  simTimeSec: number
): TrafficSignalColor {
  if (!inter.signalized) return 'green';
  const cycle = Math.max(8, inter.signalCycleSec);
  const t = ((simTimeSec + inter.phaseOffsetSec) % cycle + cycle) % cycle;
  // ~52% green, ~13% amber, ~35% red (crosswalk active)
  const greenEnd = cycle * 0.52;
  const amberEnd = cycle * 0.65;
  if (t < greenEnd) return 'green';
  if (t < amberEnd) return 'amber';
  return 'red';
}

export function getBusStopAt(
  mapId: MapId,
  groundX: number,
  toleranceX = 1.6
): BusStopDef | null {
  const wx = wrapGroundX(mapId, groundX);
  for (const stop of BUS_STOPS) {
    if (stop.mapId !== mapId) continue;
    if (Math.abs(wx - stop.groundX) <= toleranceX) {
      return stop;
    }
  }
  return null;
}

export function getNearestIntersectionAhead(
  mapId: MapId,
  groundX: number,
  maxLookahead = 18
): { intersection: IntersectionDef; distance: number } | null {
  const cycle = getCycleLengthForMap(mapId);
  const wx = wrapGroundX(mapId, groundX);
  let best: { intersection: IntersectionDef; distance: number } | null = null;
  for (const inter of INTERSECTIONS) {
    if (inter.mapId !== mapId) continue;
    let dist = wx - inter.groundX; // oncoming vehicle moves in -groundX toward smaller groundX
    if (dist < 0) dist += cycle;
    if (dist >= 0 && dist <= maxLookahead) {
      if (!best || dist < best.distance) {
        best = { intersection: inter, distance: dist };
      }
    }
  }
  return best;
}

export function getNearestBusStopAhead(
  mapId: MapId,
  groundX: number,
  maxLookahead = 14
): { busStop: BusStopDef; distance: number } | null {
  const cycle = getCycleLengthForMap(mapId);
  const wx = wrapGroundX(mapId, groundX);
  let best: { busStop: BusStopDef; distance: number } | null = null;
  for (const stop of BUS_STOPS) {
    if (stop.mapId !== mapId) continue;
    let dist = wx - stop.groundX;
    if (dist < 0) dist += cycle;
    if (dist >= 0 && dist <= maxLookahead) {
      if (!best || dist < best.distance) {
        best = { busStop: stop, distance: dist };
      }
    }
  }
  return best;
}

export function getCongestionWaveAt(
  typology: RoadTypologyId,
  simTimeSec: number,
  groundX: number
): number {
  const spec = ROAD_TYPOLOGIES[typology];
  const baseFactor =
    spec.baseTrafficCongestion === 'jam'
      ? 0.56
      : spec.baseTrafficCongestion === 'stop_and_go'
      ? 0.68
      : spec.baseTrafficCongestion === 'heavy'
      ? 0.78
      : spec.baseTrafficCongestion === 'moderate'
      ? 0.9
      : 1.0;

  if (spec.baseTrafficCongestion === 'stop_and_go' || spec.baseTrafficCongestion === 'jam') {
    const wave = 0.75 + 0.25 * Math.sin(simTimeSec * 0.65 + groundX * 0.14);
    return Math.max(0.32, baseFactor * wave);
  }
  return baseFactor;
}
