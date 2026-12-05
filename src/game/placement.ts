import { BUILDING_DEPTH_X } from './shops';
import { isInsideIntersectionApron } from './roadNetwork';
import type {
  DistrictSegmentDef,
  EnvironmentalZoneId,
  LandmarkEntity,
  MapId,
  ObstacleEntity,
  PropEntity,
  PropKind,
  RoadSurfaceStyle,
  RouteBiome,
  WireSpanEntity,
} from './types';
import { sampleEnvironmentAt, sampleRouteBiomeAt } from './worldSegments';

export type { EnvironmentalZoneId };

export type RoadProfileId =
  | 'urban_nmv_corridor'
  | 'waterfront_embankment'
  | 'old_alley'
  | 'rural_village'
  | 'bamboo_bridge'
  | 'haor_embankment';

export interface LateralBand {
  inner: number;
  outer: number;
}

export interface RoadZoneLayout {
  profile: RoadProfileId;
  hasNmvLane: boolean;
  carriagewayEdge: number; // Always 1.5
  nmvLane: LateralBand | null;
  curb: LateralBand | null;
  shoulder: LateralBand | null;
  footpath: LateralBand | null;
  shopFrontage: LateralBand | null;
  buildingInner: number;
  buildingOuter: number;
  walkOuter: number;
  waterInner: number | null;
  poleLateralFactor: number;
  treeLateralFactor: number;
  pedestrianLateralFactor: number;
  nmvRickshawLateralFactor: number | null;
  stallLateralFactor: number;
  billboardLateralFactor: number;
  landmarkGateSpanHalfY: number;
}

const URBAN_NMV_LAYOUT: RoadZoneLayout = {
  profile: 'urban_nmv_corridor',
  hasNmvLane: false,
  carriagewayEdge: 1.5,
  nmvLane: null,
  curb: { inner: 1.54, outer: 1.68 },
  shoulder: { inner: 1.68, outer: 2.02 },
  footpath: { inner: 2.02, outer: 2.98 },
  shopFrontage: { inner: 2.98, outer: 3.48 },
  buildingInner: 3.48,
  buildingOuter: 5.28,
  walkOuter: 2.98,
  waterInner: null,
  poleLateralFactor: 1.84,
  treeLateralFactor: 1.85,
  pedestrianLateralFactor: 2.48,
  nmvRickshawLateralFactor: null,
  stallLateralFactor: 3.22,
  billboardLateralFactor: 3.3,
  landmarkGateSpanHalfY: 2.0,
};

const WATERFRONT_LAYOUT: RoadZoneLayout = {
  ...URBAN_NMV_LAYOUT,
  profile: 'waterfront_embankment',
  waterInner: 3.12,
};

const OLD_ALLEY_LAYOUT: RoadZoneLayout = {
  profile: 'old_alley',
  hasNmvLane: false,
  carriagewayEdge: 1.5,
  nmvLane: null,
  curb: { inner: 1.5, outer: 1.64 },
  shoulder: { inner: 1.64, outer: 1.84 },
  footpath: { inner: 1.84, outer: 2.44 },
  shopFrontage: { inner: 2.44, outer: 2.84 },
  buildingInner: 2.84,
  buildingOuter: 4.64,
  walkOuter: 2.44,
  waterInner: null,
  poleLateralFactor: 1.74,
  treeLateralFactor: 1.74,
  pedestrianLateralFactor: 2.12,
  nmvRickshawLateralFactor: null,
  stallLateralFactor: 2.66,
  billboardLateralFactor: 2.7,
  landmarkGateSpanHalfY: 1.76,
};

const RURAL_VILLAGE_LAYOUT: RoadZoneLayout = {
  profile: 'rural_village',
  hasNmvLane: false,
  carriagewayEdge: 1.5,
  nmvLane: null,
  curb: { inner: 1.5, outer: 1.66 },
  shoulder: { inner: 1.66, outer: 1.98 },
  footpath: { inner: 1.98, outer: 2.52 },
  shopFrontage: { inner: 2.52, outer: 2.98 },
  buildingInner: 2.98,
  buildingOuter: 4.78,
  walkOuter: 2.52,
  waterInner: null,
  poleLateralFactor: 1.84,
  treeLateralFactor: 1.86,
  pedestrianLateralFactor: 2.24,
  nmvRickshawLateralFactor: null,
  stallLateralFactor: 2.72,
  billboardLateralFactor: 2.76,
  landmarkGateSpanHalfY: 1.8,
};

const BAMBOO_BRIDGE_LAYOUT: RoadZoneLayout = {
  profile: 'bamboo_bridge',
  hasNmvLane: false,
  carriagewayEdge: 1.5,
  nmvLane: null,
  curb: null,
  shoulder: null,
  footpath: null,
  shopFrontage: null,
  buildingInner: 4.1,
  buildingOuter: 5.8,
  walkOuter: 3.1,
  waterInner: 1.54,
  poleLateralFactor: 1.84,
  treeLateralFactor: 4.1,
  pedestrianLateralFactor: 2.24,
  nmvRickshawLateralFactor: null,
  stallLateralFactor: 2.72,
  billboardLateralFactor: 2.76,
  landmarkGateSpanHalfY: 1.72,
};

const HAOR_EMBANKMENT_LAYOUT: RoadZoneLayout = {
  profile: 'haor_embankment',
  hasNmvLane: false,
  carriagewayEdge: 1.5,
  nmvLane: null,
  curb: { inner: 1.5, outer: 1.66 },
  shoulder: { inner: 1.66, outer: 1.98 },
  footpath: { inner: 1.98, outer: 2.48 },
  shopFrontage: null,
  buildingInner: 4.2,
  buildingOuter: 5.8,
  walkOuter: 2.48,
  waterInner: 2.52,
  poleLateralFactor: 1.84,
  treeLateralFactor: 4.1,
  pedestrianLateralFactor: 2.22,
  nmvRickshawLateralFactor: null,
  stallLateralFactor: 2.72,
  billboardLateralFactor: 2.76,
  landmarkGateSpanHalfY: 1.8,
};

export function resolveRoadZoneLayoutForBiome(
  mapId: MapId,
  biome: RouteBiome,
  roadSurface: RoadSurfaceStyle,
  isRural: boolean,
  archTheme?: DistrictSegmentDef['archTheme']
): RoadZoneLayout {
  if (roadSurface === 'bamboo_bridge' || biome === 'canal_crossing') {
    return BAMBOO_BRIDGE_LAYOUT;
  }
  if (roadSurface === 'haor_embankment') {
    return HAOR_EMBANKMENT_LAYOUT;
  }
  if (mapId === 'sylhet' && isRural) {
    return RURAL_VILLAGE_LAYOUT;
  }
  if (biome === 'old_alley' || archTheme === 'old_town') {
    return OLD_ALLEY_LAYOUT;
  }
  if (biome === 'waterfront' || archTheme === 'riverfront' || archTheme === 'coastal') {
    return WATERFRONT_LAYOUT;
  }
  return URBAN_NMV_LAYOUT;
}

export function getRoadZoneLayoutAt(mapId: MapId, groundX: number): RoadZoneLayout {
  const env = sampleEnvironmentAt(mapId, Math.max(0, groundX));
  return resolveRoadZoneLayoutForBiome(
    mapId,
    env.biome,
    env.roadSurface,
    env.isRural,
    env.district.archTheme
  );
}

/**
 * Smoothly samples road strip boundaries for continuous rendering across
 * district/biome transitions so NMV lanes, curbs, and footpaths taper cleanly.
 */
export interface InterpolatedRoadStripGeometry {
  roadEdge: number;
  nmvOuter: number | null;
  curbInner: number;
  curbOuter: number;
  shoulderOuter: number;
  walkOuter: number;
  buildingInner: number;
  surface: RoadSurfaceStyle;
  biome: RouteBiome;
  hasNmvLane: boolean;
}

export function sampleRoadStripAt(
  mapId: MapId,
  gx: number,
  roadScale: number
): InterpolatedRoadStripGeometry {
  const route = sampleRouteBiomeAt(mapId, gx);
  const env = sampleEnvironmentAt(mapId, gx);
  const currLayout = resolveRoadZoneLayoutForBiome(
    mapId,
    route.biome,
    route.roadSurface,
    route.isRural,
    env.district.archTheme
  );

  // Neighboring tile blend prevents hard geometric jumps across biome changes
  const prevRoute = sampleRouteBiomeAt(mapId, gx - 1);
  const nextRoute = sampleRouteBiomeAt(mapId, gx + 1);
  const prevEnv = sampleEnvironmentAt(mapId, gx - 1);
  const nextEnv = sampleEnvironmentAt(mapId, gx + 1);
  const prevLayout = resolveRoadZoneLayoutForBiome(
    mapId,
    prevRoute.biome,
    prevRoute.roadSurface,
    prevRoute.isRural,
    prevEnv.district.archTheme
  );
  const nextLayout = resolveRoadZoneLayoutForBiome(
    mapId,
    nextRoute.biome,
    nextRoute.roadSurface,
    nextRoute.isRural,
    nextEnv.district.archTheme
  );

  const avg = (a: number, b: number, c: number) => (a + b + c) / 3;
  const curbInnerVal =
    currLayout.profile === 'bamboo_bridge'
      ? currLayout.carriagewayEdge
      : avg(
          prevLayout.curb?.inner ?? prevLayout.carriagewayEdge,
          currLayout.curb?.inner ?? currLayout.carriagewayEdge,
          nextLayout.curb?.inner ?? nextLayout.carriagewayEdge
        );
  const curbOuterVal =
    currLayout.profile === 'bamboo_bridge'
      ? currLayout.carriagewayEdge
      : avg(
          prevLayout.curb?.outer ?? prevLayout.carriagewayEdge,
          currLayout.curb?.outer ?? currLayout.carriagewayEdge,
          nextLayout.curb?.outer ?? nextLayout.carriagewayEdge
        );
  const shoulderOuterVal =
    currLayout.profile === 'bamboo_bridge'
      ? currLayout.carriagewayEdge
      : avg(
          prevLayout.shoulder?.outer ?? prevLayout.carriagewayEdge,
          currLayout.shoulder?.outer ?? currLayout.carriagewayEdge,
          nextLayout.shoulder?.outer ?? nextLayout.carriagewayEdge
        );
  const walkOuterVal =
    currLayout.profile === 'bamboo_bridge'
      ? currLayout.walkOuter
      : avg(prevLayout.walkOuter, currLayout.walkOuter, nextLayout.walkOuter);

  const hasNmv = currLayout.hasNmvLane && currLayout.nmvLane !== null;
  return {
    roadEdge: currLayout.carriagewayEdge * roadScale,
    nmvOuter: hasNmv ? curbInnerVal * roadScale : null,
    curbInner: curbInnerVal * roadScale,
    curbOuter: curbOuterVal * roadScale,
    shoulderOuter: shoulderOuterVal * roadScale,
    walkOuter: walkOuterVal * roadScale,
    buildingInner: currLayout.buildingInner * roadScale,
    surface: route.roadSurface,
    biome: route.biome,
    hasNmvLane: hasNmv,
  };
}

export type PropCategory =
  | 'building'
  | 'vehicle_nmv'
  | 'vehicle_motor'
  | 'pedestrian'
  | 'stall'
  | 'vegetation'
  | 'utility'
  | 'watercraft'
  | 'scenery';

export interface PropPlacementRule {
  category: PropCategory;
  allowedZones: EnvironmentalZoneId[];
  halfWidthX: number;
  halfWidthY: number;
  requiresGrounded: boolean;
}

export const PROP_PLACEMENT_RULES: Record<PropKind, PropPlacementRule> = {
  BUILDING: {
    category: 'building',
    allowedZones: ['building_zone'],
    halfWidthX: BUILDING_DEPTH_X * 0.49,
    halfWidthY: 0.88,
    requiresGrounded: true,
  },
  UNIVERSITY_HALL: {
    category: 'building',
    allowedZones: ['building_zone'],
    halfWidthX: BUILDING_DEPTH_X * 0.49,
    halfWidthY: 0.88,
    requiresGrounded: true,
  },
  TIN_HOUSE: {
    category: 'building',
    allowedZones: ['building_zone'],
    halfWidthX: 1.15,
    halfWidthY: 0.85,
    requiresGrounded: true,
  },
  SCHOOL_HOUSE: {
    category: 'building',
    allowedZones: ['building_zone'],
    halfWidthX: 1.2,
    halfWidthY: 0.85,
    requiresGrounded: true,
  },
  PORT_CRANE: {
    category: 'utility',
    allowedZones: ['building_zone'],
    halfWidthX: 0.85,
    halfWidthY: 0.5,
    requiresGrounded: true,
  },
  METRO_PILLAR: {
    category: 'utility',
    allowedZones: ['shoulder'],
    halfWidthX: 0.45,
    halfWidthY: 0.09,
    requiresGrounded: true,
  },
  POLE: {
    category: 'utility',
    allowedZones: ['shoulder'],
    halfWidthX: 0.22,
    halfWidthY: 0.08,
    requiresGrounded: true,
  },
  BILLBOARD: {
    category: 'utility',
    allowedZones: ['stall_bay', 'shop_frontage'],
    halfWidthX: 0.55,
    halfWidthY: 0.16,
    requiresGrounded: true,
  },
  TEA_STALL: {
    category: 'stall',
    allowedZones: ['stall_bay', 'shop_frontage'],
    halfWidthX: 0.72,
    halfWidthY: 0.2,
    requiresGrounded: true,
  },
  BUS_STOP: {
    category: 'utility',
    allowedZones: ['stall_bay', 'shop_frontage', 'shoulder'],
    halfWidthX: 0.68,
    halfWidthY: 0.14,
    requiresGrounded: true,
  },
  TRAFFIC_SIGNAL: {
    category: 'utility',
    allowedZones: ['shoulder', 'curb'],
    halfWidthX: 0.24,
    halfWidthY: 0.08,
    requiresGrounded: true,
  },
  DIRECTION_BOARD: {
    category: 'utility',
    allowedZones: ['shoulder', 'stall_bay', 'shop_frontage'],
    halfWidthX: 0.34,
    halfWidthY: 0.09,
    requiresGrounded: true,
  },
  TEA_VENDOR: {
    category: 'stall',
    allowedZones: ['footpath', 'stall_bay', 'shop_frontage'],
    halfWidthX: 0.38,
    halfWidthY: 0.12,
    requiresGrounded: true,
  },
  STREET_VENDOR: {
    category: 'stall',
    allowedZones: ['footpath', 'stall_bay', 'shop_frontage'],
    halfWidthX: 0.4,
    halfWidthY: 0.13,
    requiresGrounded: true,
  },
  MARKET_STALL: {
    category: 'stall',
    allowedZones: ['stall_bay', 'shop_frontage'],
    halfWidthX: 0.74,
    halfWidthY: 0.2,
    requiresGrounded: true,
  },
  RICKSHAW: {
    category: 'vehicle_nmv',
    allowedZones: ['carriageway'],
    halfWidthX: 0.55,
    halfWidthY: 0.22,
    requiresGrounded: true,
  },
  CNG: {
    category: 'vehicle_motor',
    allowedZones: ['carriageway'],
    halfWidthX: 0.55,
    halfWidthY: 0.24,
    requiresGrounded: true,
  },
  PARKED_BICYCLE: {
    category: 'vehicle_nmv',
    allowedZones: ['nmv_lane', 'footpath', 'shoulder'],
    halfWidthX: 0.34,
    halfWidthY: 0.08,
    requiresGrounded: true,
  },
  PEDESTRIAN: {
    category: 'pedestrian',
    allowedZones: ['footpath', 'shoulder'],
    halfWidthX: 0.3,
    halfWidthY: 0.14,
    requiresGrounded: true,
  },
  FRIENDS_GROUP: {
    category: 'pedestrian',
    allowedZones: ['footpath'],
    halfWidthX: 0.46,
    halfWidthY: 0.18,
    requiresGrounded: true,
  },
  SCHOOL_BAGS: {
    category: 'scenery',
    allowedZones: ['footpath', 'shop_frontage'],
    halfWidthX: 0.28,
    halfWidthY: 0.1,
    requiresGrounded: true,
  },
  COCONUT_TREE: {
    category: 'vegetation',
    allowedZones: ['shoulder', 'rural_field'],
    halfWidthX: 0.28,
    halfWidthY: 0.08,
    requiresGrounded: true,
  },
  PALM_TREE: {
    category: 'vegetation',
    allowedZones: ['shoulder', 'rural_field'],
    halfWidthX: 0.28,
    halfWidthY: 0.08,
    requiresGrounded: true,
  },
  BANYAN_TREE: {
    category: 'vegetation',
    allowedZones: ['shoulder', 'rural_field'],
    halfWidthX: 0.32,
    halfWidthY: 0.09,
    requiresGrounded: true,
  },
  MANGO_TREE: {
    category: 'vegetation',
    allowedZones: ['shoulder', 'rural_field'],
    halfWidthX: 0.3,
    halfWidthY: 0.08,
    requiresGrounded: true,
  },
  TEA_SHADE_TREE: {
    category: 'vegetation',
    allowedZones: ['shoulder', 'rural_field'],
    halfWidthX: 0.3,
    halfWidthY: 0.08,
    requiresGrounded: true,
  },
  TEA_BUSH: {
    category: 'vegetation',
    allowedZones: ['rural_field', 'shop_frontage'],
    halfWidthX: 0.65,
    halfWidthY: 0.28,
    requiresGrounded: true,
  },
  BAMBOO_GROVE: {
    category: 'vegetation',
    allowedZones: ['rural_field', 'building_zone'],
    halfWidthX: 0.6,
    halfWidthY: 0.35,
    requiresGrounded: true,
  },
  PADDY_FIELD: {
    category: 'rural_field' as never,
    allowedZones: ['rural_field'],
    halfWidthX: 1.18,
    halfWidthY: 1.45,
    requiresGrounded: true,
  },
  VILLAGE_POND: {
    category: 'scenery',
    allowedZones: ['rural_field'],
    halfWidthX: 1.15,
    halfWidthY: 1.25,
    requiresGrounded: true,
  },
  PLAYGROUND_FIELD: {
    category: 'scenery',
    allowedZones: ['rural_field'],
    halfWidthX: 1.12,
    halfWidthY: 1.2,
    requiresGrounded: true,
  },
  BOAT: {
    category: 'watercraft',
    allowedZones: ['water'],
    halfWidthX: 0.68,
    halfWidthY: 0.32,
    requiresGrounded: false,
  },
  ROOFTOP_KITE: {
    category: 'scenery',
    allowedZones: ['rooftop'],
    halfWidthX: 0.35,
    halfWidthY: 0.35,
    requiresGrounded: false,
  },
};

// Normalize PADDY_FIELD category type cleanly
PROP_PLACEMENT_RULES.PADDY_FIELD.category = 'vegetation';

export type SlotArrangementRole =
  | 'shopfront'
  | 'stall_bay'
  | 'waterfront_ghat'
  | 'rural';

/**
 * Determines whether a slot acts as a permanent shopfront, a recessed stall bay
 * (so TEA_STALL / BILLBOARD never intersect shop awnings or shutters), or an open
 * riverfront/coastal ghat on waterfront routes (where BOAT floats in actual water).
 */
export function resolveSlotArrangementRole(
  mapId: MapId,
  slotIdx: number,
  side: -1 | 1,
  biome: RouteBiome,
  archTheme: DistrictSegmentDef['archTheme'],
  isRuralCountryside: boolean
): SlotArrangementRole {
  if (isRuralCountryside || biome === 'canal_crossing') {
    return 'rural';
  }

  const mod = (((slotIdx + (side === 1 ? 2 : 0)) % 6) + 6) % 6;

  // Riverfront / coastal ghat openings strictly on right embankment (side === 1), never under shops
  if (
    side === 1 &&
    slotIdx >= 2 &&
    (mod === 5 || (archTheme === 'coastal' && mod === 2)) &&
    (biome === 'waterfront' || archTheme === 'riverfront' || archTheme === 'coastal')
  ) {
    return 'waterfront_ghat';
  }

  // Dedicated recessed stall / billboard courtyard bays away from early slot 2 shop tests
  if (slotIdx >= 4 && mod === 0) {
    return 'stall_bay';
  }

  return 'shopfront';
}

export function classifyLateralZone(
  layout: RoadZoneLayout,
  absLat: number,
  slotRole: SlotArrangementRole,
  kind?: PropKind
): EnvironmentalZoneId {
  if (kind === 'ROOFTOP_KITE') return 'rooftop';
  if (absLat < layout.carriagewayEdge) return 'carriageway';

  if (layout.profile === 'bamboo_bridge') {
    if (absLat >= (layout.waterInner ?? 1.54) && absLat < 3.6) {
      return 'water';
    }
    return 'rural_field';
  }

  if (layout.profile === 'haor_embankment') {
    if (absLat >= (layout.waterInner ?? 2.52)) {
      return 'water';
    }
    if (layout.curb && absLat >= layout.curb.inner && absLat < layout.curb.outer) {
      return 'curb';
    }
    if (layout.shoulder && absLat >= layout.shoulder.inner && absLat <= layout.shoulder.outer + 0.02) {
      return 'shoulder';
    }
    if (layout.footpath && absLat > layout.footpath.inner && absLat < layout.footpath.outer) {
      return 'footpath';
    }
    return 'water';
  }

  if (slotRole === 'waterfront_ghat' && layout.waterInner !== null && absLat >= layout.waterInner) {
    return 'water';
  }

  if (layout.nmvLane && absLat >= layout.nmvLane.inner && absLat < layout.nmvLane.outer) {
    return 'nmv_lane';
  }
  if (layout.curb && absLat >= layout.curb.inner && absLat < layout.curb.outer) {
    return 'curb';
  }
  if (layout.shoulder && absLat >= layout.shoulder.inner && absLat <= layout.shoulder.outer + 0.02) {
    return 'shoulder';
  }
  if (layout.footpath && absLat > layout.footpath.inner && absLat < layout.footpath.outer) {
    return 'footpath';
  }

  if (slotRole === 'rural') {
    if (
      kind === 'PADDY_FIELD' ||
      kind === 'VILLAGE_POND' ||
      kind === 'PLAYGROUND_FIELD' ||
      kind === 'BAMBOO_GROVE' ||
      kind === 'TEA_BUSH'
    ) {
      return 'rural_field';
    }
    if (layout.shopFrontage && absLat >= layout.shopFrontage.inner && absLat < layout.buildingInner) {
      return 'stall_bay';
    }
    return 'building_zone';
  }

  if (slotRole === 'stall_bay') {
    if (absLat >= layout.walkOuter && absLat < layout.buildingInner + 0.45) {
      return 'stall_bay';
    }
    return 'building_zone';
  }

  if (layout.shopFrontage && absLat >= layout.shopFrontage.inner && absLat < layout.buildingInner) {
    return 'shop_frontage';
  }
  return 'building_zone';
}

export function getPropCenterX(prop: PropEntity): number {
  if (
    prop.kind === 'BUILDING' ||
    prop.kind === 'UNIVERSITY_HALL' ||
    prop.kind === 'TIN_HOUSE' ||
    prop.kind === 'SCHOOL_HOUSE' ||
    prop.kind === 'PADDY_FIELD' ||
    prop.kind === 'VILLAGE_POND' ||
    prop.kind === 'PLAYGROUND_FIELD'
  ) {
    return prop.groundX + BUILDING_DEPTH_X * 0.48;
  }
  return prop.groundX;
}

export function getPropFootprintBounds(
  prop: PropEntity,
  layout: RoadZoneLayout
): { minX: number; maxX: number; minY: number; maxY: number } {
  const rule = PROP_PLACEMENT_RULES[prop.kind];
  const cx = getPropCenterX(prop);

  let centerY = prop.lateralOffset ?? layout.buildingInner;
  if (prop.kind === 'BUILDING' || prop.kind === 'UNIVERSITY_HALL') {
    const wallY = (prop.lateralOffset ?? layout.buildingInner) + (prop.recessedSetback ?? 0);
    centerY = wallY + rule.halfWidthY;
  } else if (prop.kind === 'TIN_HOUSE' || prop.kind === 'SCHOOL_HOUSE') {
    centerY = (prop.lateralOffset ?? layout.buildingInner) + rule.halfWidthY;
  } else if (
    prop.kind === 'PADDY_FIELD' ||
    prop.kind === 'VILLAGE_POND' ||
    prop.kind === 'PLAYGROUND_FIELD'
  ) {
    centerY = (prop.lateralOffset ?? layout.footpath?.outer ?? 2.54) + rule.halfWidthY;
  }

  return {
    minX: cx - rule.halfWidthX,
    maxX: cx + rule.halfWidthX,
    minY: centerY - rule.halfWidthY,
    maxY: centerY + rule.halfWidthY,
  };
}

export function footprintsOverlap2D(
  a: { minX: number; maxX: number; minY: number; maxY: number },
  b: { minX: number; maxX: number; minY: number; maxY: number },
  padX = 0.04,
  padY = 0.02
): boolean {
  return (
    a.minX < b.maxX + padX &&
    a.maxX + padX > b.minX &&
    a.minY < b.maxY + padY &&
    a.maxY + padY > b.minY
  );
}

/**
 * Resolves the canonical valid lateral factor (positive magnitude, relative to roadScale)
 * for a prop kind within a given RoadZoneLayout and slot role.
 */
export function resolveDefaultLateralForProp(
  kind: PropKind,
  layout: RoadZoneLayout,
  slotRole: SlotArrangementRole
): number | null {
  switch (kind) {
    case 'BUILDING':
    case 'UNIVERSITY_HALL':
    case 'TIN_HOUSE':
    case 'SCHOOL_HOUSE':
      return layout.buildingInner;
    case 'PORT_CRANE':
      return layout.buildingInner + 0.85;
    case 'POLE':
      return layout.poleLateralFactor;
    case 'METRO_PILLAR':
      return layout.shoulder ? (layout.shoulder.inner + layout.shoulder.outer) * 0.5 : null;
    case 'COCONUT_TREE':
    case 'PALM_TREE':
    case 'BANYAN_TREE':
    case 'MANGO_TREE':
    case 'TEA_SHADE_TREE':
      return layout.treeLateralFactor;
    case 'RICKSHAW':
      return layout.nmvRickshawLateralFactor;
    case 'CNG':
      return null; // Motorized CNGs belong on carriageway traffic, never sidewalk/NMV props
    case 'PEDESTRIAN':
      return layout.footpath ? layout.pedestrianLateralFactor : null;
    case 'FRIENDS_GROUP':
      return layout.footpath ? layout.pedestrianLateralFactor + 0.04 : null;
    case 'PARKED_BICYCLE':
      if (layout.hasNmvLane && layout.nmvLane) {
        return layout.nmvLane.outer - 0.1;
      }
      return layout.footpath ? layout.footpath.outer - 0.12 : null;
    case 'SCHOOL_BAGS':
      return layout.footpath ? layout.footpath.outer - 0.08 : null;
    case 'TEA_STALL':
    case 'MARKET_STALL':
      if (slotRole !== 'stall_bay' && slotRole !== 'rural') {
        return null;
      }
      return layout.stallLateralFactor;
    case 'BUS_STOP':
      if (slotRole === 'waterfront_ghat' || layout.profile === 'bamboo_bridge') {
        return null;
      }
      return layout.shopFrontage
        ? (layout.shopFrontage.inner + layout.shopFrontage.outer) * 0.5 - 0.02
        : layout.poleLateralFactor;
    case 'TRAFFIC_SIGNAL':
      return layout.shoulder ? layout.poleLateralFactor : null;
    case 'DIRECTION_BOARD':
      return layout.shoulder ? layout.poleLateralFactor : layout.stallLateralFactor;
    case 'TEA_VENDOR':
    case 'STREET_VENDOR':
      if (slotRole === 'waterfront_ghat') return null;
      return layout.footpath ? layout.footpath.outer - 0.14 : null;
    case 'BILLBOARD':
      if (slotRole !== 'stall_bay') {
        return null;
      }
      return layout.billboardLateralFactor;
    case 'BOAT':
      if (layout.profile === 'bamboo_bridge') {
        return 2.72;
      }
      if (layout.profile === 'haor_embankment') {
        return 3.35;
      }
      if (slotRole === 'waterfront_ghat' && layout.waterInner !== null) {
        return layout.waterInner + 0.88;
      }
      return null;
    case 'TEA_BUSH':
      return (layout.footpath?.outer ?? 2.52) + 0.24;
    case 'BAMBOO_GROVE':
      return layout.profile === 'bamboo_bridge'
        ? 4.1
        : (layout.footpath?.outer ?? 2.52) + 0.34;
    case 'PADDY_FIELD':
    case 'PLAYGROUND_FIELD':
      return (layout.footpath?.outer ?? 2.52) + 0.44;
    case 'VILLAGE_POND':
      return (layout.footpath?.outer ?? 2.52) + 0.5;
    case 'ROOFTOP_KITE':
      return layout.buildingInner + 0.12;
  }
}

export interface PropValidationContext {
  mapId: MapId;
  layout: RoadZoneLayout;
  slotRole: SlotArrangementRole;
  existingProps: PropEntity[];
  landmarks: LandmarkEntity[];
}

/**
 * Validates and auto-corrects a candidate PropEntity before adding it to the world.
 * Returns the validated PropEntity (with resolved zone & lateralOffset) or null if
 * placement would violate spatial zone rules or collide with nearby props/landmarks.
 */
export function validateAndPlaceProp(
  candidate: PropEntity,
  ctx: PropValidationContext
): PropEntity | null {
  const { mapId, layout, slotRole, existingProps, landmarks } = ctx;
  const rule = PROP_PLACEMENT_RULES[candidate.kind];

  const lat = candidate.lateralOffset ?? resolveDefaultLateralForProp(candidate.kind, layout, slotRole);
  if (lat === null || !Number.isFinite(lat)) {
    return null;
  }

  const zone = classifyLateralZone(layout, lat, slotRole, candidate.kind);
  if (!rule.allowedZones.includes(zone)) {
    return null;
  }

  // Keep perpendicular cross-road openings clear of buildings, poles, trees, stalls, and footpath clutter
  if (
    candidate.kind !== 'TRAFFIC_SIGNAL' &&
    candidate.kind !== 'DIRECTION_BOARD' &&
    candidate.kind !== 'ROOFTOP_KITE'
  ) {
    const checkX = getPropCenterX(candidate);
    if (isInsideIntersectionApron(mapId, checkX, candidate.side, rule.halfWidthX * 0.45)) {
      return null;
    }
  }

  // Keep tall roadside street props (trees, poles, stalls, billboards, rickshaws) clear of LandmarkGates
  if (
    candidate.kind !== 'BUILDING' &&
    candidate.kind !== 'UNIVERSITY_HALL' &&
    candidate.kind !== 'PADDY_FIELD' &&
    candidate.kind !== 'ROOFTOP_KITE'
  ) {
    const nearGate = landmarks.some((lm) => Math.abs(lm.groundX - candidate.groundX) < 1.35);
    if (nearGate) {
      return null;
    }
  }

  const normalized: PropEntity = {
    ...candidate,
    lateralOffset: lat,
    zone,
  };

  // Skip 2D overlap check for elevated rooftop kites
  if (candidate.kind === 'ROOFTOP_KITE') {
    return normalized;
  }

  const checkOverlap = (testProp: PropEntity): boolean => {
    const testBounds = getPropFootprintBounds(testProp, layout);
    for (const other of existingProps) {
      if (other.side !== testProp.side || other.kind === 'ROOFTOP_KITE') continue;
      if (testProp.segmentId && other.segmentId && testProp.segmentId !== other.segmentId) continue;
      if (Math.abs(other.groundX - testProp.groundX) > 6.5) continue;

      // Parked bicycles may sit cleanly at the edge of an open stall bay or rural house yard outside the main building wall
      const otherBounds = getPropFootprintBounds(other, layout);
      if (footprintsOverlap2D(testBounds, otherBounds, 0.05, 0.02)) {
        return true;
      }
    }
    return false;
  };

  if (!checkOverlap(normalized)) {
    return normalized;
  }

  // Deterministic auto-adjustment within the same longitudinal slot for movable street props
  if (
    candidate.kind === 'PEDESTRIAN' ||
    candidate.kind === 'FRIENDS_GROUP' ||
    candidate.kind === 'PARKED_BICYCLE' ||
    candidate.kind === 'RICKSHAW'
  ) {
    for (const shiftX of [-0.55, 0.55, -0.9, 0.9]) {
      const shifted: PropEntity = {
        ...normalized,
        groundX: normalized.groundX + shiftX,
      };
      if (!checkOverlap(shifted)) {
        return shifted;
      }
    }
  }

  return null;
}

export interface PlacementViolation {
  entityKind: string;
  entityId: number | string;
  groundX: number;
  side?: -1 | 1;
  reason: string;
}

export interface ScenePlacementReport {
  valid: boolean;
  violations: PlacementViolation[];
}

/**
 * Full-scene spatial invariant auditor used by automated unit tests and diagnostics.
 * Verifies:
 *  1. Zero vehicles/rickshaws on footpaths
 *  2. Zero boats on dry paved sidewalks / non-water zones
 *  3. Zero trees/poles/stalls/billboards blocking carriageway or footpath
 *  4. Zero 2D ground-footprint intersections between same-side props/buildings/awnings
 *  5. Same-lane carriageway vehicles maintain non-overlapping longitudinal spacing
 */
export function validateScenePlacement(
  mapId: MapId,
  props: PropEntity[],
  obstacles: ObstacleEntity[],
  _landmarks: LandmarkEntity[],
  _wireSpans: WireSpanEntity[]
): ScenePlacementReport {
  const violations: PlacementViolation[] = [];

  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const env = sampleEnvironmentAt(mapId, Math.max(0, p.groundX));
    const layout = resolveRoadZoneLayoutForBiome(
      mapId,
      env.biome,
      env.roadSurface,
      env.isRural,
      env.district.archTheme
    );
    const slotIdx = Math.floor(p.groundX / 2.5);
    const isRuralCountryside = mapId === 'sylhet' && env.isRural && slotIdx > 1;
    const slotRole = resolveSlotArrangementRole(
      mapId,
      slotIdx,
      p.side,
      env.biome,
      env.district.archTheme,
      isRuralCountryside
    );

    const rule = PROP_PLACEMENT_RULES[p.kind];
    const lat = p.lateralOffset ?? resolveDefaultLateralForProp(p.kind, layout, slotRole);
    if (lat === null) {
      violations.push({
        entityKind: p.kind,
        entityId: p.id,
        groundX: p.groundX,
        side: p.side,
        reason: `${p.kind} has no valid lateral placement in ${layout.profile}/${slotRole}`,
      });
      continue;
    }

    if (p.kind === 'PEDESTRIAN' && p.pedAnim?.isCrossing) {
      continue;
    }

    const zone = p.zone ?? classifyLateralZone(layout, lat, slotRole, p.kind);
    if (!rule.allowedZones.includes(zone)) {
      violations.push({
        entityKind: p.kind,
        entityId: p.id,
        groundX: p.groundX,
        side: p.side,
        reason: `${p.kind} placed in forbidden zone "${zone}" (lat=${lat.toFixed(2)}, profile=${layout.profile})`,
      });
    }

    if ((p.kind === 'RICKSHAW' || p.kind === 'CNG') && zone === 'footpath') {
      violations.push({
        entityKind: p.kind,
        entityId: p.id,
        groundX: p.groundX,
        side: p.side,
        reason: `Vehicle ${p.kind} placed on pedestrian footpath`,
      });
    }

    if (p.kind === 'BOAT' && zone !== 'water') {
      violations.push({
        entityKind: 'BOAT',
        entityId: p.id,
        groundX: p.groundX,
        side: p.side,
        reason: `BOAT placed outside water zone (${zone})`,
      });
    }

    if (p.kind === 'ROOFTOP_KITE') continue;

    // Pairwise 2D footprint collision check within nearby longitudinal window
    const boundsA = getPropFootprintBounds(p, layout);
    for (let j = i + 1; j < props.length; j++) {
      const q = props[j];
      if (q.side !== p.side || q.kind === 'ROOFTOP_KITE') continue;
      if (p.segmentId && q.segmentId && p.segmentId !== q.segmentId) continue;
      if (q.kind === 'PEDESTRIAN' && q.pedAnim?.isCrossing) continue;
      if (Math.abs(q.groundX - p.groundX) > 6.0) continue;
      const envQ = sampleEnvironmentAt(mapId, Math.max(0, q.groundX));
      const layoutQ = resolveRoadZoneLayoutForBiome(
        mapId,
        envQ.biome,
        envQ.roadSurface,
        envQ.isRural,
        envQ.district.archTheme
      );
      const boundsB = getPropFootprintBounds(q, layoutQ);
      if (footprintsOverlap2D(boundsA, boundsB, 0.01, 0.01)) {
        violations.push({
          entityKind: `${p.kind}<->${q.kind}`,
          entityId: `${p.id}/${q.id}`,
          groundX: p.groundX,
          side: p.side,
          reason: `${p.kind} (${p.groundX.toFixed(2)}, y=[${boundsA.minY.toFixed(2)}..${boundsA.maxY.toFixed(2)}]) overlaps ${q.kind} (${q.groundX.toFixed(2)}, y=[${boundsB.minY.toFixed(2)}..${boundsB.maxY.toFixed(2)}])`,
        });
      }
    }
  }

  // Verify carriageway obstacle spacing & bamboo bridge restrictions
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    const route = sampleRouteBiomeAt(mapId, Math.max(0, o.groundX));
    if (
      route.roadSurface === 'bamboo_bridge' &&
      (o.kind === 'BUS' ||
        o.kind === 'TRUCK' ||
        o.kind === 'CAR' ||
        o.kind === 'CNG_TRAFFIC' ||
        o.kind === 'EASY_BIKE' ||
        o.kind === 'LEGUNA' ||
        o.kind === 'VAN_CART' ||
        o.kind === 'MANHOLE' ||
        o.kind === 'POTHOLE' ||
        o.kind === 'SPEED_BREAKER' ||
        o.kind === 'ROADWORK_BARRICADE' ||
        o.kind === 'VENDING_CART')
    ) {
      violations.push({
        entityKind: o.kind,
        entityId: o.id,
        groundX: o.groundX,
        reason: `Heavy/urban obstacle ${o.kind} spawned on bamboo bridge`,
      });
    }

    for (let j = i + 1; j < obstacles.length; j++) {
      const b = obstacles[j];
      if (o.segmentId && b.segmentId && o.segmentId !== b.segmentId) continue;
      const latA = o.lanePos ?? o.lane;
      const latB = b.lanePos ?? b.lane;
      // Footpath-riding motorbikes outside the main carriageway lanes keep separate lateral tracks
      if (Math.abs(latA) > 1.38 || Math.abs(latB) > 1.38) {
        if (Math.abs(latA - latB) >= 0.4) continue;
      }
      const laneA = Math.round(latA);
      const laneB = Math.round(latB);
      if (laneA !== laneB) continue;
      const minGap = (o.footprintX + b.footprintX) * 0.5 + 0.2;
      if (Math.abs(o.groundX - b.groundX) < minGap) {
        violations.push({
          entityKind: `${o.kind}<->${b.kind}`,
          entityId: `${o.id}/${b.id}`,
          groundX: o.groundX,
          reason: `Same-lane obstacle overlap on lane ${o.lane} (${o.groundX.toFixed(2)} vs ${b.groundX.toFixed(2)})`,
        });
      }
    }
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}
