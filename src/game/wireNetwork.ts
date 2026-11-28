import { BUILDING_DEPTH_X } from './shops';
import type {
  DistrictSegmentDef,
  MapId,
  PropEntity,
  WireSpanEntity,
} from './types';
import { getDistrictInfrastructureProfile } from './worldSegments';

export const POLE_LATERAL_FACTOR = 2.3;
export const BUILDING_WALL_LATERAL_FACTOR = 3.48;
export const WIRE_NEAR_PLANE_X = 0.42;

/**
 * Matches the visual building roof height math in renderer.ts so service-drop cables
 * anchor realistically onto each building's upper facade just beneath its parapet/eave.
 */
export function getBuildingFasciaAnchorZ(prop: PropEntity): number {
  const shop = prop.shop;
  const isCommercial = prop.archTheme === 'commercial' || prop.archTheme === 'port';
  const isLowRural = prop.archTheme === 'tea_valley' || prop.archTheme === 'coastal';
  const stories = shop ? shop.appearance.stories : isCommercial ? 4 : 3;
  const bHeight = isLowRural ? 148 + stories * 36 : (isCommercial ? 195 : 165) + stories * 58;
  // Anchor cleanly on the upper facade above the shop signboard (z=98) and below parapet trim
  return Math.max(138, Math.min(208, bHeight - 36));
}

export interface ClippedWireEndpoints {
  relFromX: number;
  fromYFactor: number;
  fromZ: number;
  relToX: number;
  toYFactor: number;
  toZ: number;
  sagScale: number;
}

/**
 * Clips a 3D world-space wire span against the camera near plane so spans entering
 * behind the camera interpolate smoothly instead of inverting across the viewport.
 */
export function clipWireSegmentToNearPlane(
  span: Pick<
    WireSpanEntity,
    'fromX' | 'fromYFactor' | 'fromZ' | 'toX' | 'toYFactor' | 'toZ'
  >,
  cameraX: number,
  nearPlane = WIRE_NEAR_PLANE_X
): ClippedWireEndpoints | null {
  let x0 = span.fromX - cameraX;
  let y0 = span.fromYFactor;
  let z0 = span.fromZ;
  let x1 = span.toX - cameraX;
  let y1 = span.toYFactor;
  let z1 = span.toZ;

  if (x0 <= nearPlane && x1 <= nearPlane) {
    return null;
  }

  let sagScale = 1;
  if (x0 < nearPlane && x1 > nearPlane) {
    const t = (nearPlane - x0) / (x1 - x0);
    x0 = nearPlane;
    y0 = y0 + (y1 - y0) * t;
    z0 = z0 + (z1 - z0) * t;
    sagScale = Math.max(0.15, (1 - t) * (1 - t));
  } else if (x1 < nearPlane && x0 > nearPlane) {
    const t = (nearPlane - x1) / (x0 - x1);
    x1 = nearPlane;
    y1 = y1 + (y0 - y1) * t;
    z1 = z1 + (z0 - z1) * t;
    sagScale = Math.max(0.15, (1 - t) * (1 - t));
  }

  return {
    relFromX: x0,
    fromYFactor: y0,
    fromZ: z0,
    relToX: x1,
    toYFactor: y1,
    toZ: z1,
    sagScale,
  };
}

export interface WireGenerationContext {
  mapId: MapId;
  district: DistrictSegmentDef;
  slotIdx: number;
  side: -1 | 1;
  currPole: PropEntity;
  prevPole: PropEntity | null;
  oppositePole: PropEntity | null;
  adjacentBuildings: PropEntity[];
  allocId: () => number;
}

/**
 * Generates layered overhead electrical and communication wire spans anchored to real
 * generated utility poles and adjacent building facades. Dhaka receives the full
 * 4-layer network (electrical, telecom bundles, building service drops, and cross-street spans);
 * Chattagram & Sylhet remain cleanly minimal with longitudinal electrical lines only.
 */
export function generateWireSpansForPole(ctx: WireGenerationContext): WireSpanEntity[] {
  const {
    mapId,
    district,
    slotIdx,
    side,
    currPole,
    prevPole,
    oppositePole,
    adjacentBuildings,
    allocId,
  } = ctx;

  const infra = getDistrictInfrastructureProfile(mapId, district);
  const spans: WireSpanEntity[] = [];
  const currPoleY = currPole.lateralOffset ?? POLE_LATERAL_FACTOR;

  // 1. Longitudinal Upper Electrical Lines (all 3 cities; strand count & sag vary by neighborhood)
  if (prevPole && currPole.groundX - prevPole.groundX <= 13) {
    const prevPoleY = prevPole.lateralOffset ?? POLE_LATERAL_FACTOR;
    const electricalStrands =
      mapId === 'dhaka'
        ? infra.wireProfile === 'planned_uttara'
          ? 2
          : 3
        : Math.min(2, infra.strandCount);

    spans.push({
      id: allocId(),
      mapId,
      districtId: district.id,
      layer: 'electrical',
      side,
      fromX: prevPole.groundX,
      fromYFactor: side * prevPoleY,
      fromZ: 204,
      toX: currPole.groundX,
      toYFactor: side * currPoleY,
      toZ: 204,
      depthX: (prevPole.groundX + currPole.groundX) * 0.5,
      sagBase: mapId === 'dhaka' ? 11 : 8,
      strandCount: electricalStrands,
    });

    // 2. Dhaka-Specific Layered Communication & Fiber-Optic Bundles (telecom layer)
    if (mapId === 'dhaka') {
      const telecomStrands =
        infra.wireProfile === 'dense_old_dhaka'
          ? 5
          : infra.wireProfile === 'commercial_dhaka' || infra.wireProfile === 'residential_dhaka'
            ? 4
            : 2;

      spans.push({
        id: allocId(),
        mapId,
        districtId: district.id,
        layer: 'telecom',
        side,
        fromX: prevPole.groundX,
        fromYFactor: side * (prevPoleY + 0.03),
        fromZ: 176,
        toX: currPole.groundX,
        toYFactor: side * (currPoleY + 0.03),
        toZ: 176,
        depthX: (prevPole.groundX + currPole.groundX) * 0.5 + 0.02,
        sagBase: infra.wireProfile === 'dense_old_dhaka' ? 17 : 13,
        strandCount: telecomStrands,
        hasSpliceBox: infra.hasCoiledTelecomBundles && Math.abs(slotIdx) % 2 === 0,
        hasMidSpanTie: infra.wireProfile !== 'planned_uttara',
      });
    }
  }

  // 3. Dhaka-Specific Building Service Drops (pole bracket -> actual adjacent building facade)
  if (mapId === 'dhaka' && infra.hasFasciaServiceDrops && adjacentBuildings.length > 0) {
    const primaryBuilding = adjacentBuildings[0];
    const anchorXPrimary = primaryBuilding.groundX + BUILDING_DEPTH_X * 0.74;
    const primaryAnchorZ = getBuildingFasciaAnchorZ(primaryBuilding);
    const buildingWallY =
      (primaryBuilding.lateralOffset ?? BUILDING_WALL_LATERAL_FACTOR) +
      (primaryBuilding.recessedSetback ?? 0);

    spans.push({
      id: allocId(),
      mapId,
      districtId: district.id,
      layer: 'service_drop',
      side,
      fromX: currPole.groundX,
      fromYFactor: side * currPoleY,
      fromZ: 174,
      toX: anchorXPrimary,
      toYFactor: side * buildingWallY,
      toZ: primaryAnchorZ,
      // Sort just behind the pole so pole cap cleanly overlaps the clamp while cable stays in front of building wall
      depthX: currPole.groundX + 0.03,
      sagBase: 9,
      strandCount: infra.wireProfile === 'dense_old_dhaka' ? 2 : 1,
    });

    if (infra.wireProfile === 'dense_old_dhaka' || Math.abs(slotIdx) % 2 === 0) {
      const anchorXSecondary = primaryBuilding.groundX + BUILDING_DEPTH_X * 0.36;
      spans.push({
        id: allocId(),
        mapId,
        districtId: district.id,
        layer: 'service_drop',
        side,
        fromX: currPole.groundX,
        fromYFactor: side * currPoleY,
        fromZ: 180,
        toX: anchorXSecondary,
        toYFactor: side * buildingWallY,
        toZ: primaryAnchorZ - 6,
        depthX: currPole.groundX + 0.04,
        sagBase: 11,
        strandCount: 1,
      });
    }
  }

  // 4. Dhaka-Specific High Cross-Street Feeder Spans (connecting real opposite-side poles high above road traffic)
  if (
    mapId === 'dhaka' &&
    infra.hasCrossStreetSpans &&
    currPole.crossRoadWire &&
    oppositePole &&
    Math.abs(currPole.groundX - oppositePole.groundX) <= 3.5
  ) {
    const leftPole = side === -1 ? currPole : oppositePole;
    const rightPole = side === 1 ? currPole : oppositePole;
    const leftY = leftPole.lateralOffset ?? POLE_LATERAL_FACTOR;
    const rightY = rightPole.lateralOffset ?? POLE_LATERAL_FACTOR;
    spans.push({
      id: allocId(),
      mapId,
      districtId: district.id,
      layer: 'cross_street',
      side: -1,
      fromX: leftPole.groundX,
      fromYFactor: -leftY,
      fromZ: 218,
      toX: rightPole.groundX,
      toYFactor: rightY,
      toZ: 218,
      depthX: (leftPole.groundX + rightPole.groundX) * 0.5,
      sagBase: 8,
      strandCount: 2,
    });
  }

  return spans;
}
