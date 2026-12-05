import { BostaEngine } from './engine';
import { PALETTE } from './palette';
import {
  PLAYER_CAM_OFFSET_X,
  type PerspectiveCamera,
  computeDepthVisibility,
  createPerspectiveCamera,
  mixHexColor,
  projectPoint,
} from './perspective';
import { resolveSlotArrangementRole, sampleRoadStripAt } from './placement';
import { BUILDING_DEPTH_X, BUILDING_SLOT_SPACING_X } from './shops';
import { getBakedSignboardTexture, getBakedTeaStallTexture } from './signboardCache';
import { drawBounceCoin } from './sprites/coinSprite';
import { drawPlayerSprite } from './sprites/playerSprite';
import {
  drawRuralAndStoryProp,
  isGroundSurfaceProp,
  isRuralOrStoryProp,
} from './sprites/ruralProps';
import { drawBangladeshiTree } from './sprites/treeSprites';
import {
  drawSidewalkCng,
  drawSidewalkRickshaw,
  drawTrafficVehicle,
} from './sprites/vehicles';
import type {
  LandmarkEntity,
  ObstacleEntity,
  PropEntity,
  WireSpanEntity,
} from './types';
import {
  BUILDING_WALL_LATERAL_FACTOR,
  clipWireSegmentToNearPlane,
  POLE_LATERAL_FACTOR,
} from './wireNetwork';
import { sampleEnvironmentAt } from './worldSegments';

interface DrawableItem {
  depthX: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ x: number; y: number }>,
  fill: string,
  stroke?: string,
  lineWidth = 2
): void {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  engine: BostaEngine,
  timeSec: number
): void {
  const map = engine.currentMap;
  const activeX = engine.phase === 'title' ? engine.titleScrollX : engine.playerX;
  const cameraX = activeX - PLAYER_CAM_OFFSET_X;
  const cameraLaneOffset = engine.phase === 'title' ? 0 : engine.lanePos;

  const env = sampleEnvironmentAt(map.id, activeX);

  // Subtle hillside horizon pitch for hilly regions (Chattogram GEC/Foy's Lake, Sylhet hills)
  const hillPitchPx = env.hillSlope * height * 0.035;

  const shakeMag = engine.trauma * engine.trauma * 15;
  const shakeX = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
  const shakeY = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

  const cam = createPerspectiveCamera(
    width,
    height,
    cameraLaneOffset,
    shakeX,
    shakeY,
    hillPitchPx
  );

  // 1. Sky & Regional Parallax Skyline
  drawSkyAndHorizon(
    ctx,
    cam,
    map.id,
    env.district.archTheme,
    env.biome,
    env.rainIntensity,
    env.skyTop,
    env.skyBottom,
    env.skylineColor,
    activeX
  );

  // 2. Roadside Terrain Base (smoothly blended by district; canal water under bamboo bridge)
  ctx.fillStyle = env.roadSurface === 'bamboo_bridge' ? '#4B93A8' : env.terrainColor;
  ctx.fillRect(0, cam.horizonY, width, height - cam.horizonY);

  // Smoothly blended water horizon for urban Sadarghat / Patenga waterfronts (never behind Sylhet rural village lanes)
  if (
    !env.isRural &&
    env.roadSurface !== 'bamboo_bridge' &&
    (env.district.archTheme === 'riverfront' || env.district.archTheme === 'coastal')
  ) {
    const waterTop = cam.horizonY;
    const waterHeight = (height - waterTop) * 0.28;
    const waterGrad = ctx.createLinearGradient(width * 0.46, waterTop, width * 0.72, waterTop + waterHeight);
    waterGrad.addColorStop(0, toRgba(env.terrainColor, 0));
    waterGrad.addColorStop(0.45, toRgba('#7EB3C6', 0.65));
    waterGrad.addColorStop(1, '#5B9BB2');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(width * 0.46, waterTop, width * 0.54, waterHeight);

    // Subtle bay wave glints and distant anchored harbour freighters for coastal/riverfront zones
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 245, 232, 0.28)';
    ctx.lineWidth = 1.2;
    for (let wIdx = 0; wIdx < 6; wIdx++) {
      const wx = width * (0.58 + (wIdx % 3) * 0.13) - ((activeX * 6) % 40);
      const wy = waterTop + waterHeight * (0.28 + wIdx * 0.11);
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + 24 + (wIdx % 2) * 14, wy);
      ctx.stroke();
    }
    if (env.district.archTheme === 'coastal') {
      const shipX = width * 0.79;
      const shipY = waterTop + 8;
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(shipX - 30, shipY - 4);
      ctx.lineTo(shipX + 32, shipY - 4);
      ctx.lineTo(shipX + 24, shipY + 3);
      ctx.lineTo(shipX - 24, shipY + 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#E5DEC9';
      ctx.fillRect(shipX - 18, shipY - 12, 14, 8);
      ctx.fillStyle = '#A84432';
      ctx.fillRect(shipX + 2, shipY - 10, 12, 6);
    }
    ctx.restore();
  }

  // 3. Perspective Road, Dedicated NMV Lanes, Curbs, Shoulders, Footpaths & Waterfront Ghat Bays
  const nearTile = Math.floor(cameraX) + 1;
  const farTile = Math.floor(activeX) + 32;
  const minX = Math.max(0.35, nearTile - 1 - cameraX);
  const maxX = Math.max(0.35, farTile + 1 - cameraX);
  const startStrip = sampleRoadStripAt(map.id, Math.max(0, Math.floor(activeX)), env.roadScale);
  const roadEdge = startStrip.roadEdge;
  const baseCurbOuter = Math.min(startStrip.curbOuter, 1.85 * env.roadScale);
  const baseWalkOuter = Math.min(startStrip.walkOuter, 2.44 * env.roadScale);

  // Continuous underlayer prevents any 1px anti-aliasing seams across tile slices without bleeding past old-town walls
  const baseShoulderColor =
    env.roadSurface === 'bamboo_bridge'
      ? '#4B93A8'
      : env.isRural
        ? mixHexColor(env.foliageColor, env.terrainColor, 0.58)
        : '#C7BFB1';
  drawQuadStrip(ctx, cam, minX, maxX, -baseWalkOuter, -baseCurbOuter, baseShoulderColor);
  drawQuadStrip(ctx, cam, minX, maxX, baseCurbOuter, baseWalkOuter, baseShoulderColor);
  drawQuadStrip(ctx, cam, minX, maxX, -roadEdge, roadEdge, env.roadColor);

  const isGreenVergeDistrict =
    !env.isRural &&
    (env.district.archTheme === 'campus' ||
      env.district.archTheme === 'boulevard' ||
      env.district.archTheme === 'tea_valley' ||
      env.district.archTheme === 'hills');

  for (let gx = farTile; gx >= nearTile - 1; gx--) {
    const x0 = Math.max(0.35, gx - cameraX);
    const x1 = Math.max(0.35, gx + 1 - cameraX);
    if (x1 <= x0) continue;
    const x1Fill = x1 + 0.015;

    const vis = computeDepthVisibility(x0, 'scenery');
    const isAlt = ((gx % 2) + 2) % 2 === 0;
    const sampleGx = Math.max(0, gx);
    const strip = sampleRoadStripAt(map.id, sampleGx, env.roadScale);
    const tileEnv = sampleEnvironmentAt(map.id, sampleGx);
    const surface = strip.surface;
    const slotIdx = Math.floor(gx / BUILDING_SLOT_SPACING_X);
    const isRuralCountryside = map.id === 'sylhet' && tileEnv.isRural;

    if (surface === 'bamboo_bridge') {
      // Open canal water outside the bridge deck + shimmering ripple strokes
      const canalOuter = strip.walkOuter + 1.2 * env.roadScale;
      const waterCol = mixHexColor(isAlt ? '#4B93A8' : '#41859A', env.fogColor, vis.fogMix * 0.85);
      drawQuadStrip(ctx, cam, x0, x1Fill, -canalOuter, -strip.roadEdge, waterCol);
      drawQuadStrip(ctx, cam, x0, x1Fill, strip.roadEdge, canalOuter, waterCol);

      if (isAlt && x0 < 16) {
        for (const rippleSide of [-1, 1]) {
          const rA = projectPoint(cam, x0 + 0.25, rippleSide * (strip.roadEdge + 0.62 * env.roadScale), 0);
          const rB = projectPoint(cam, x0 + 0.25, rippleSide * (strip.roadEdge + 1.05 * env.roadScale), 0);
          ctx.strokeStyle = 'rgba(250, 245, 232, 0.26)';
          ctx.lineWidth = Math.max(0.8, 1.4 * rA.scale);
          ctx.beginPath();
          ctx.moveTo(rA.x, rA.y);
          ctx.lineTo(rB.x, rB.y);
          ctx.stroke();
        }
      }

      // Vertical support pilings descending into submerged water shadow
      if (isAlt) {
        for (const postY of [-strip.roadEdge + 0.06, strip.roadEdge - 0.06]) {
          const waterFoot = projectPoint(cam, x0 + 0.15, postY, -18);
          const deckJoin = projectPoint(cam, x0 + 0.15, postY, 0);
          ctx.strokeStyle = mixHexColor('#4A3219', env.fogColor, vis.fogMix * 0.8);
          ctx.lineWidth = Math.max(1.4, 3.8 * deckJoin.scale);
          ctx.beginPath();
          ctx.moveTo(waterFoot.x, waterFoot.y);
          ctx.lineTo(deckJoin.x, deckJoin.y);
          ctx.stroke();
        }
      }

      // Woven split-bamboo / timber deck planks with cross-slat seams
      const deckCol = mixHexColor(isAlt ? '#B88D54' : '#A07641', env.fogColor, vis.fogMix * 0.85);
      const deckStroke = mixHexColor('#5C3E1E', env.fogColor, vis.fogMix * 0.8);
      drawQuadStrip(ctx, cam, x0, x1Fill, -strip.roadEdge, strip.roadEdge, deckCol, deckStroke, 1.1);

      // Transverse split-bamboo slats across the deck
      for (const slatFrac of [0.33, 0.67]) {
        const sx = x0 + (x1 - x0) * slatFrac;
        const pL = projectPoint(cam, sx, -strip.roadEdge + 0.04, 0);
        const pR = projectPoint(cam, sx, strip.roadEdge - 0.04, 0);
        ctx.strokeStyle = 'rgba(74, 50, 25, 0.38)';
        ctx.lineWidth = Math.max(0.7, 1.2 * pL.scale);
        ctx.beginPath();
        ctx.moveTo(pL.x, pL.y);
        ctx.lineTo(pR.x, pR.y);
        ctx.stroke();
      }

      // Twin bamboo handrails & lashed cross-braces
      for (const railY of [-strip.roadEdge + 0.04, strip.roadEdge - 0.04]) {
        const rb = projectPoint(cam, x0, railY, 0);
        const rt = projectPoint(cam, x0, railY, 36);
        const nt = projectPoint(cam, x1, railY, 36);
        const rm = projectPoint(cam, x0, railY, 19);
        const nm = projectPoint(cam, x1, railY, 19);
        ctx.strokeStyle = mixHexColor('#6F4E28', env.fogColor, vis.fogMix * 0.8);
        ctx.lineWidth = Math.max(1.2, 3 * rb.scale);
        ctx.beginPath();
        ctx.moveTo(rt.x, rt.y);
        ctx.lineTo(nt.x, nt.y);
        ctx.moveTo(rm.x, rm.y);
        ctx.lineTo(nm.x, nm.y);
        if (isAlt) {
          ctx.moveTo(rb.x, rb.y);
          ctx.lineTo(rt.x, rt.y);
        }
        ctx.stroke();

        // Lash-tie knot highlight at top of each post
        if (isAlt && rb.scale > 0.25) {
          ctx.fillStyle = mixHexColor('#D4B483', env.fogColor, vis.fogMix * 0.8);
          ctx.beginPath();
          ctx.arc(rt.x, rt.y, Math.max(1, 2.2 * rb.scale), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (surface === 'mud_road' || surface === 'wet_mud') {
      const grassCol = mixHexColor(
        isAlt ? '#749E4D' : '#658D42',
        env.fogColor,
        vis.fogMix * 0.85
      );
      const pathCol = mixHexColor(
        isAlt ? '#A68860' : '#967954',
        env.fogColor,
        vis.fogMix * 0.85
      );
      drawQuadStrip(ctx, cam, x0, x1Fill, -strip.curbOuter, -strip.roadEdge, grassCol);
      drawQuadStrip(ctx, cam, x0, x1Fill, strip.roadEdge, strip.curbOuter, grassCol);
      drawQuadStrip(ctx, cam, x0, x1Fill, -strip.walkOuter, -strip.curbOuter, pathCol);
      drawQuadStrip(ctx, cam, x0, x1Fill, strip.curbOuter, strip.walkOuter, pathCol);

      const mudA = surface === 'wet_mud' ? '#6B5540' : '#9B7850';
      const mudB = surface === 'wet_mud' ? '#5E4936' : '#8A6945';
      const mudCol = mixHexColor(isAlt ? mudA : mudB, env.fogColor, vis.fogMix * 0.85);
      drawQuadStrip(ctx, cam, x0, x1Fill, -strip.roadEdge, strip.roadEdge, mudCol);

      // Subtle organic wheel-rut tracks along the dirt path
      for (const laneCenter of [-1, 0, 1]) {
        drawQuadStrip(
          ctx,
          cam,
          x0,
          x1Fill,
          laneCenter - 0.24,
          laneCenter + 0.24,
          surface === 'wet_mud' ? 'rgba(135, 175, 195, 0.16)' : 'rgba(62, 42, 24, 0.1)'
        );
      }
    } else if (surface === 'brick_lane') {
      const vergeCol = mixHexColor(
        isAlt ? '#79A052' : '#6D9247',
        env.fogColor,
        vis.fogMix * 0.85
      );
      drawQuadStrip(ctx, cam, x0, x1Fill, -strip.walkOuter, -strip.curbOuter, vergeCol);
      drawQuadStrip(ctx, cam, x0, x1Fill, strip.curbOuter, strip.walkOuter, vergeCol);

      const curbBrick = mixHexColor(PALETTE.curbBrick, env.fogColor, vis.fogMix * 0.8);
      drawQuadStrip(ctx, cam, x0, x1Fill, -strip.curbOuter, -strip.roadEdge, curbBrick, 'rgba(30,27,24,0.22)', 1);
      drawQuadStrip(ctx, cam, x0, x1Fill, strip.roadEdge, strip.curbOuter, curbBrick, 'rgba(30,27,24,0.22)', 1);

      const brickCol = mixHexColor(isAlt ? '#96543D' : '#854834', env.fogColor, vis.fogMix * 0.85);
      drawQuadStrip(ctx, cam, x0, x1Fill, -strip.roadEdge, strip.roadEdge, brickCol, 'rgba(30,27,24,0.16)', 1);

      // Staggered herringbone / running-bond brick mortar lines
      if (x0 < 14) {
        const midX = (x0 + x1) * 0.5;
        const pL = projectPoint(cam, midX, -strip.roadEdge, 0);
        const pR = projectPoint(cam, midX, strip.roadEdge, 0);
        ctx.strokeStyle = 'rgba(30, 27, 24, 0.14)';
        ctx.lineWidth = Math.max(0.7, 1.1 * pL.scale);
        ctx.beginPath();
        ctx.moveTo(pL.x, pL.y);
        ctx.lineTo(pR.x, pR.y);
        ctx.stroke();
      }
    } else {
      const roadFill = mixHexColor(isAlt ? env.roadColor : env.roadAltColor, env.fogColor, vis.fogMix * 0.85);
      const sidewalkFill = mixHexColor(isAlt ? '#CFC8BA' : '#C3BCAE', env.fogColor, vis.fogMix * 0.85);
      const curbStroke = mixHexColor(PALETTE.ink, env.fogColor, vis.fogMix * 0.8);

      // Pedestrian footpath & road shoulder
      drawQuadStrip(ctx, cam, x0, x1Fill, -strip.walkOuter, -strip.curbOuter, sidewalkFill, 'rgba(24,24,27,0.14)', 1);
      drawQuadStrip(ctx, cam, x0, x1Fill, strip.curbOuter, strip.walkOuter, sidewalkFill, 'rgba(24,24,27,0.14)', 1);

      // Landscaped shoulder green verge strip (campus / boulevard / tea_valley / hills)
      if (isGreenVergeDistrict && strip.shoulderOuter > strip.curbOuter + 0.05) {
        const vergeCol = mixHexColor(env.foliageColor, '#78716C', 0.38);
        drawQuadStrip(ctx, cam, x0, x1Fill, -strip.shoulderOuter, -strip.curbOuter, vergeCol);
        drawQuadStrip(ctx, cam, x0, x1Fill, strip.curbOuter, strip.shoulderOuter, vergeCol);
      }

      // Dedicated recessed stall bay courtyard aprons & waterfront river/sea ghat water
      for (const side of [-1, 1] as const) {
        const slotRole = resolveSlotArrangementRole(
          map.id,
          slotIdx,
          side,
          tileEnv.biome,
          tileEnv.district.archTheme,
          isRuralCountryside
        );
        if (slotRole === 'stall_bay') {
          const bayFill = mixHexColor(isAlt ? '#BFA98E' : '#B29B7F', env.fogColor, vis.fogMix * 0.85);
          const bayY0 = side * strip.walkOuter;
          const bayY1 = side * (strip.walkOuter + 0.98 * env.roadScale);
          drawQuadStrip(
            ctx,
            cam,
            x0,
            x1Fill,
            Math.min(bayY0, bayY1),
            Math.max(bayY0, bayY1),
            bayFill,
            'rgba(30,27,24,0.12)',
            0.8
          );
        } else if (slotRole === 'waterfront_ghat') {
          const paraOuter = strip.walkOuter + 0.12 * env.roadScale;
          const waterOuter = strip.walkOuter + 9.5 * env.roadScale;
          const paraCol = mixHexColor(isAlt ? '#9C8F7C' : '#8C7F6D', env.fogColor, vis.fogMix * 0.82);
          const ghatWater = mixHexColor(isAlt ? '#4D90A4' : '#448396', env.fogColor, vis.fogMix * 0.85);
          drawQuadStrip(ctx, cam, x0, x1Fill, strip.walkOuter, paraOuter, paraCol, curbStroke, 0.9);
          drawQuadStrip(ctx, cam, x0, x1Fill, paraOuter, waterOuter, ghatWater);
          if (isAlt && x0 < 18) {
            const rA = projectPoint(cam, x0 + 0.25, paraOuter + 0.5 * env.roadScale, 0);
            const rB = projectPoint(cam, x0 + 0.75, paraOuter + 0.85 * env.roadScale, 0);
            ctx.strokeStyle = 'rgba(250, 245, 232, 0.25)';
            ctx.lineWidth = Math.max(0.7, 1.2 * rA.scale);
            ctx.beginPath();
            ctx.moveTo(rA.x, rA.y);
            ctx.lineTo(rB.x, rB.y);
            ctx.stroke();
          }
        }
      }

      // Dedicated Non-Motorised Vehicle (NMV / cycle & rickshaw) lane where profile includes it
      if (strip.hasNmvLane && strip.nmvOuter !== null) {
        const nmvFill = mixHexColor(isAlt ? '#5B504A' : '#524843', env.fogColor, vis.fogMix * 0.85);
        drawQuadStrip(ctx, cam, x0, x1Fill, -strip.nmvOuter, -strip.roadEdge, nmvFill);
        drawQuadStrip(ctx, cam, x0, x1Fill, strip.roadEdge, strip.nmvOuter, nmvFill);

        // Amber-cream NMV lane separator line
        const sepAlpha = Math.max(0.14, 0.65 * (1 - vis.fogMix * 0.82));
        for (const sepY of [-(strip.roadEdge + 0.03 * env.roadScale), strip.roadEdge + 0.03 * env.roadScale]) {
          const a = projectPoint(cam, x0, sepY, 0);
          const b = projectPoint(cam, x1, sepY, 0);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `rgba(226, 180, 59, ${sepAlpha.toFixed(2)})`;
          ctx.lineWidth = Math.max(1, 2.1 * a.scale);
          ctx.stroke();
        }

        // Subtle periodic NMV lane diamond marker
        if (((gx % 6) + 6) % 6 === 0 && x0 < 18) {
          const laneMidY = (strip.roadEdge + strip.nmvOuter) * 0.5;
          for (const dSide of [-1, 1] as const) {
            const pN = projectPoint(cam, x0 + 0.65, dSide * laneMidY, 0);
            const pS = projectPoint(cam, x0 + 0.25, dSide * laneMidY, 0);
            const pIn = projectPoint(cam, x0 + 0.45, dSide * (laneMidY - 0.1 * env.roadScale), 0);
            const pOut = projectPoint(cam, x0 + 0.45, dSide * (laneMidY + 0.1 * env.roadScale), 0);
            ctx.strokeStyle = `rgba(245, 238, 219, ${(sepAlpha * 0.65).toFixed(2)})`;
            ctx.lineWidth = Math.max(0.8, 1.4 * pS.scale);
            ctx.beginPath();
            ctx.moveTo(pN.x, pN.y);
            ctx.lineTo(pOut.x, pOut.y);
            ctx.lineTo(pS.x, pS.y);
            ctx.lineTo(pIn.x, pIn.y);
            ctx.closePath();
            ctx.stroke();
          }
        }
      }

      // Alternating painted curb blocks separating carriageway/NMV lane from shoulder & footpath
      const curbCol = mixHexColor(env.curbColor, env.fogColor, vis.fogMix * 0.8);
      const whiteCurb = mixHexColor(PALETTE.chalkWhite, env.fogColor, vis.fogMix * 0.8);
      const curbL = isAlt ? curbCol : whiteCurb;
      const curbR = isAlt ? whiteCurb : curbCol;
      drawQuadStrip(ctx, cam, x0, x1Fill, -strip.curbOuter, -strip.curbInner, curbL, curbStroke, 1);
      drawQuadStrip(ctx, cam, x0, x1Fill, strip.curbInner, strip.curbOuter, curbR, curbStroke, 1);

      // Main 3-lane carriageway
      drawQuadStrip(ctx, cam, x0, x1Fill, -strip.roadEdge, strip.roadEdge, roadFill);

      // Subtle wheel-track wear inside the 3 lanes (-1, 0, +1)
      for (const laneCenter of [-1, 0, 1]) {
        drawQuadStrip(
          ctx,
          cam,
          x0,
          x1Fill,
          laneCenter - 0.28,
          laneCenter + 0.28,
          isAlt ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.06)'
        );
      }

      // Occasional roadside storm-drain grates along outer curb gutter
      if (((gx % 7) + 7) % 7 === 0 && x0 < 15) {
        drawQuadStrip(
          ctx,
          cam,
          x0 + 0.2,
          x0 + 0.65,
          strip.curbInner - 0.14 * env.roadScale,
          strip.curbInner - 0.02 * env.roadScale,
          mixHexColor('#1E293B', env.fogColor, vis.fogMix * 0.8),
          curbStroke,
          0.9
        );
      }
      if (env.district.archTheme === 'coastal' && isAlt && x0 < 18) {
        const tp = projectPoint(cam, x0 + 0.4, strip.walkOuter - 0.1 * env.roadScale, 0);
        const tsc = tp.scale;
        ctx.fillStyle = mixHexColor('#9CA3AF', env.fogColor, vis.fogMix * 0.8);
        ctx.strokeStyle = curbStroke;
        ctx.lineWidth = Math.max(0.7, 1.2 * tsc);
        ctx.beginPath();
        ctx.moveTo(tp.x - 10 * tsc, tp.y);
        ctx.lineTo(tp.x - 4 * tsc, tp.y - 12 * tsc);
        ctx.lineTo(tp.x + 5 * tsc, tp.y - 10 * tsc);
        ctx.lineTo(tp.x + 11 * tsc, tp.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Outer white carriageway edge stripes
      const lineAlpha = Math.max(0.08, 0.52 * (1 - vis.fogMix * 0.85));
      for (const edgeY of [-strip.roadEdge + 0.05, strip.roadEdge - 0.05]) {
        const a = projectPoint(cam, x0, edgeY, 0);
        const b = projectPoint(cam, x1, edgeY, 0);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = `rgba(255, 253, 247, ${lineAlpha.toFixed(2)})`;
        ctx.lineWidth = Math.max(1, 2.3 * a.scale);
        ctx.stroke();
      }

      // Dashed lane dividers (-0.5, +0.5) — mechanically consistent across all widths
      if (isAlt) {
        const dx0 = Math.max(0.35, gx + 0.15 - cameraX);
        const dx1 = Math.max(0.35, gx + 0.78 - cameraX);
        if (dx1 > dx0) {
          const dashAlpha = Math.max(0.1, 0.78 * (1 - vis.fogMix * 0.8));
          for (const divY of [-0.5, 0.5]) {
            const a = projectPoint(cam, dx0, divY, 0);
            const b = projectPoint(cam, dx1, divY, 0);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(255, 253, 247, ${dashAlpha.toFixed(2)})`;
            ctx.lineWidth = Math.max(1.1, 3.4 * a.scale);
            ctx.lineCap = 'round';
            ctx.stroke();
          }
        }
      }
    }
  }

  // 4. Horizon Haze Band behind buildings & foreground (buildings must never be fogged)
  const fogBandTop = cam.horizonY - 14;
  const fogBandHeight = (height - cam.horizonY) * 0.2 + 16;
  const haze = ctx.createLinearGradient(0, fogBandTop, 0, fogBandTop + fogBandHeight);
  haze.addColorStop(0, 'rgba(255, 253, 247, 0)');
  haze.addColorStop(0.35, toRgba(env.fogColor, 0.58));
  haze.addColorStop(1, 'rgba(255, 253, 247, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, fogBandTop, width, fogBandHeight);

  // 4b. Ground-plane Rural Fields, Ponds & Playgrounds (strictly beneath buildings, poles, trees & houses)
  const groundSurfaceProps = engine.props
    .filter((p) => {
      if (!isGroundSurfaceProp(p.kind)) return false;
      const relX = p.groundX - cameraX;
      return relX + BUILDING_DEPTH_X > 0.35 && relX <= 36;
    })
    .sort((a, b) => b.groundX - a.groundX);

  for (const prop of groundSurfaceProps) {
    drawStreetProp(
      ctx,
      cam,
      prop,
      prop.groundX - cameraX,
      env.foliageColor,
      env.fogColor,
      env.roadScale,
      timeSec
    );
  }

  // 5. Back-to-Front Depth-Sorted Buildings, Sidewalk Props, Overhead Wire Spans, Landmarks, Coins, Obstacles, Particles & Player
  const drawList: DrawableItem[] = [];

  for (const prop of engine.props) {
    if (prop.kind !== 'BUILDING' && prop.kind !== 'UNIVERSITY_HALL') continue;
    const relX = prop.groundX - cameraX;
    if (relX + BUILDING_DEPTH_X <= 0.35 || relX > 42) continue;
    drawList.push({
      depthX: prop.groundX + BUILDING_DEPTH_X,
      draw: (c) => drawPermanentBuilding(c, cam, prop, relX, env.roadScale),
    });
  }

  for (const span of engine.wireSpans) {
    const minRel = Math.min(span.fromX, span.toX) - cameraX;
    const maxRel = Math.max(span.fromX, span.toX) - cameraX;
    if (maxRel <= 0.42 || minRel >= 33) continue;
    const sortDepthX =
      span.layer === 'electrical' || span.layer === 'telecom'
        ? Math.min(span.fromX, span.toX)
        : span.depthX;
    drawList.push({
      depthX: sortDepthX,
      draw: (c) => drawLayeredWireSpan(c, cam, span, cameraX, env.roadScale, env.fogColor),
    });
  }

  for (const prop of engine.props) {
    if (prop.kind === 'BUILDING' || prop.kind === 'UNIVERSITY_HALL' || isGroundSurfaceProp(prop.kind)) {
      continue;
    }
    const relX = prop.groundX - cameraX;
    if (relX < 0.42 || relX > 33) continue;
    drawList.push({
      depthX: prop.groundX,
      draw: (c) =>
        drawStreetProp(
          c,
          cam,
          prop,
          relX,
          env.foliageColor,
          env.fogColor,
          env.roadScale,
          timeSec
        ),
    });
  }

  if (engine.phase !== 'title') {
    for (const lm of engine.landmarks) {
      const relX = lm.groundX - cameraX;
      if (relX < 0.4 || relX > 33) continue;
      drawList.push({
        depthX: lm.groundX,
        draw: (c) => drawLandmarkGate(c, cam, lm, relX, env.fogColor, env.roadScale, timeSec),
      });
    }

    for (const coin of engine.coinItems) {
      if (coin.collected) continue;
      const relX = coin.groundX - cameraX;
      if (relX < 0.4 || relX > 31) continue;
      const vis = computeDepthVisibility(relX, 'hazard');
      drawList.push({
        depthX: coin.groundX,
        draw: (c) => drawBounceCoin(c, cam, coin, relX, timeSec, vis.alpha),
      });
    }

    for (const obs of engine.obstacles) {
      const relX = obs.groundX - cameraX;
      if (relX < 0.35 || relX > 32) continue;
      const isVehicle =
        obs.kind === 'BUS' ||
        obs.kind === 'TRUCK' ||
        obs.kind === 'CNG_TRAFFIC' ||
        obs.kind === 'EASY_BIKE' ||
        obs.kind === 'LEGUNA' ||
        obs.kind === 'CAR' ||
        obs.kind === 'MOTORCYCLE' ||
        obs.kind === 'BICYCLE' ||
        obs.kind === 'VAN_CART' ||
        obs.kind === 'RICKSHAW_TRAFFIC';
      const vis = computeDepthVisibility(relX, isVehicle ? 'vehicle' : 'hazard');
      drawList.push({
        depthX: obs.groundX,
        draw: (c) =>
          isVehicle
            ? drawTrafficVehicle(c, cam, obs, relX, map.id, env.fogColor, vis.fogMix, vis.alpha)
            : drawRoadHazard(c, cam, obs, relX, env.fogColor, vis.fogMix, vis.alpha),
      });
    }
  }

  // Player in lower-center foreground (with subtle active Magnet / 2X field indicator)
  drawList.push({
    depthX: activeX,
    draw: (c) => {
      if (engine.phase === 'playing' && (engine.magnetTimer > 0 || engine.doubleCoinsTimer > 0)) {
        const ringPt = projectPoint(cam, PLAYER_CAM_OFFSET_X, engine.lanePos, 6);
        const rsc = ringPt.scale;
        c.save();
        if (engine.magnetTimer > 0) {
          const pulse = 1 + Math.sin(timeSec * 8) * 0.12;
          c.strokeStyle = 'rgba(20, 184, 166, 0.72)';
          c.lineWidth = Math.max(1.5, 2.8 * rsc);
          c.beginPath();
          c.ellipse(ringPt.x, ringPt.y, 44 * rsc * pulse, 15 * rsc * pulse, 0, 0, Math.PI * 2);
          c.stroke();
        }
        if (engine.doubleCoinsTimer > 0) {
          c.strokeStyle = 'rgba(59, 130, 246, 0.72)';
          c.lineWidth = Math.max(1.2, 2.2 * rsc);
          c.setLineDash([6 * rsc, 5 * rsc]);
          c.beginPath();
          c.ellipse(ringPt.x, ringPt.y, 35 * rsc, 11 * rsc, 0, 0, Math.PI * 2);
          c.stroke();
        }
        c.restore();
      }
      drawPlayerSprite(
        c,
        cam,
        PLAYER_CAM_OFFSET_X,
        engine.phase === 'title' ? 0 : engine.lanePos,
        {
          z: engine.z,
          vz: engine.vz,
          playerState: engine.playerState,
          speedMult: engine.speedMult,
          scaleX: engine.scaleX,
          scaleY: engine.scaleY,
          invulnTimer: engine.invulnTimer,
          hitFlashTimer: engine.hitFlashTimer,
          isTitle: engine.phase === 'title',
          cosmetics: engine.equippedCosmetics,
        },
        timeSec
      );
    },
  });

  // Ground-space particles
  for (const p of engine.particles) {
    if (!p.active) continue;
    const relX = p.groundX - cameraX;
    if (relX < 0.4 || relX > 28) continue;
    drawList.push({
      depthX: p.groundX,
      draw: (c) => {
        const pt = projectPoint(cam, relX, p.groundY, p.z);
        const alpha = Math.max(0, p.life / p.maxLife);
        c.save();
        c.globalAlpha = alpha;
        c.fillStyle = p.color;
        c.strokeStyle = PALETTE.ink;
        c.lineWidth = Math.max(0.8, 1.3 * pt.scale);
        c.beginPath();
        c.arc(pt.x, pt.y, Math.max(1.5, p.size * pt.scale * alpha), 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.restore();
      },
    });
  }

  drawList.sort((a, b) => b.depthX - a.depthX);
  for (const item of drawList) {
    item.draw(ctx);
  }

  // Gentle monsoon drizzle streaks during rainy afternoon segments (without obscuring road readability)
  if (env.rainIntensity > 0.05) {
    drawRainOverlay(ctx, width, height, env.rainIntensity, timeSec);
  }

  // Quiet parchment-morning atmosphere over the upper title band so unboxed ink typography breathes cleanly
  if (engine.phase === 'title') {
    const veilBottom = Math.min(height * 0.62, cam.horizonY + (height - cam.horizonY) * 0.24);
    const titleVeil = ctx.createLinearGradient(0, 0, 0, veilBottom);
    titleVeil.addColorStop(0, 'rgba(245, 238, 219, 0.82)');
    titleVeil.addColorStop(0.62, 'rgba(245, 238, 219, 0.54)');
    titleVeil.addColorStop(1, 'rgba(245, 238, 219, 0)');
    ctx.fillStyle = titleVeil;
    ctx.fillRect(0, 0, width, veilBottom);
  }
}

function drawRainOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  intensity: number,
  timeSec: number
): void {
  const dropCount = Math.round(48 * Math.min(1, intensity));
  ctx.save();
  ctx.strokeStyle = `rgba(224, 242, 254, ${(0.34 * Math.min(1, intensity)).toFixed(2)})`;
  ctx.lineWidth = 1.25;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < dropCount; i++) {
    const seedX = (i * 197 + 43) % 1000;
    const seedY = (i * 313 + 71) % 1000;
    const rx = ((seedX / 1000) * width + timeSec * 140) % (width + 40) - 20;
    const ry = ((seedY / 1000) * height + timeSec * 620) % (height + 40) - 20;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 7, ry + 20);
  }
  ctx.stroke();
  ctx.restore();
}

function toRgba(color: string, alpha: number): string {
  if (color.startsWith('rgb(')) {
    return color.replace('rgb(', 'rgba(').replace(')', `, ${alpha})`);
  }
  const clean = color.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 240;
  const g = parseInt(clean.slice(2, 4), 16) || 230;
  const b = parseInt(clean.slice(4, 6), 16) || 210;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawQuadStrip(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  fill: string,
  stroke?: string,
  lineWidth = 1
): void {
  const p00 = projectPoint(cam, x0, y0, 0);
  const p01 = projectPoint(cam, x0, y1, 0);
  const p11 = projectPoint(cam, x1, y1, 0);
  const p10 = projectPoint(cam, x1, y0, 0);
  drawPolygon(ctx, [p00, p01, p11, p10], fill, stroke, lineWidth);
}

function drawSkyAndHorizon(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  mapId: string,
  archTheme: string,
  biome: string,
  rainIntensity: number,
  skyTop: string,
  skyBottom: string,
  skylineColor: string,
  scrollX: number
): void {
  const { width, horizonY } = cam;
  const grad = ctx.createLinearGradient(0, 0, 0, horizonY + 14);
  grad.addColorStop(0, skyTop);
  grad.addColorStop(1, skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, horizonY + 14);

  ctx.save();
  // Soft morning/afternoon sun disc (dimmed during rainy afternoon clouds)
  if (rainIntensity < 0.45) {
    ctx.fillStyle = `rgba(245, 158, 11, ${(0.2 * (1 - rainIntensity)).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(width * 0.24, horizonY * 0.42, Math.min(width, horizonY) * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drifting clouds (darker & fuller in monsoon rain)
  const cloudDrift = (scrollX * 2.5) % (width + 260);
  ctx.fillStyle =
    rainIntensity > 0.35 ? 'rgba(203, 213, 225, 0.78)' : 'rgba(255, 253, 247, 0.72)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 360 - cloudDrift * 0.35 + width + 260) % (width + 260)) - 130;
    const cy = horizonY * (0.24 + (i % 2) * 0.16);
    ctx.beginPath();
    ctx.ellipse(cx, cy, 56, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 28, cy - 8, 34, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Regional skyline silhouette (multi-layered atmospheric ridges & authentic city landmarks)
  const baseY = horizonY + 5;

  if (
    archTheme === 'hills' ||
    archTheme === 'tea_valley' ||
    mapId === 'sylhet' ||
    biome === 'paddy_field' ||
    biome === 'mud_road'
  ) {
    // Far misty Khasi / Chittagong Hill Tracts ridgeline (soft atmospheric blend)
    ctx.fillStyle = mixHexColor(skylineColor, skyBottom, 0.56);
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    const farContour: Array<[number, number]> = [
      [0.0, 0.14],
      [0.14, 0.34],
      [0.29, 0.21],
      [0.44, 0.38],
      [0.6, 0.24],
      [0.77, 0.36],
      [0.91, 0.22],
      [1.0, 0.18],
    ];
    for (let i = 0; i < farContour.length - 1; i++) {
      const [xA, hA] = farContour[i];
      const [xB, hB] = farContour[i + 1];
      const midX = (xA + xB) * 0.5 * width;
      const midY = baseY - horizonY * ((hA + hB) * 0.5);
      ctx.quadraticCurveTo(width * xA, baseY - horizonY * hA, midX, midY);
    }
    ctx.lineTo(width, baseY - horizonY * 0.16);
    ctx.lineTo(width, baseY);
    ctx.closePath();
    ctx.fill();

    // Closer verdant hillock / tea-slope contour
    ctx.fillStyle = mixHexColor(skylineColor, skyBottom, 0.2);
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    const nearContour: Array<[number, number]> = [
      [0.0, 0.09],
      [0.12, 0.21],
      [0.26, 0.12],
      [0.41, 0.23],
      [0.57, 0.13],
      [0.72, 0.22],
      [0.88, 0.12],
      [1.0, 0.14],
    ];
    for (let i = 0; i < nearContour.length - 1; i++) {
      const [xA, hA] = nearContour[i];
      const [xB, hB] = nearContour[i + 1];
      const midX = (xA + xB) * 0.5 * width;
      const midY = baseY - horizonY * ((hA + hB) * 0.5);
      ctx.quadraticCurveTo(width * xA, baseY - horizonY * hA, midX, midY);
    }
    ctx.lineTo(width, baseY - horizonY * 0.12);
    ctx.lineTo(width, baseY);
    ctx.closePath();
    ctx.fill();
  } else if (archTheme === 'coastal') {
    // Distant continuous Sitakunda / Patenga coastal headland tapering into the Bay of Bengal
    ctx.fillStyle = mixHexColor(skylineColor, skyBottom, 0.48);
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    const headland: Array<[number, number]> = [
      [0.0, 0.17],
      [0.12, 0.23],
      [0.24, 0.15],
      [0.37, 0.19],
      [0.5, 0.11],
      [0.62, 0.03],
    ];
    for (let i = 0; i < headland.length - 1; i++) {
      const [xA, hA] = headland[i];
      const [xB, hB] = headland[i + 1];
      const midX = (xA + xB) * 0.5 * width;
      const midY = baseY - horizonY * ((hA + hB) * 0.5);
      ctx.quadraticCurveTo(width * xA, baseY - horizonY * hA, midX, midY);
    }
    ctx.lineTo(width * 0.64, baseY);
    ctx.closePath();
    ctx.fill();

    // Closer misty tree-lined shore strip along the western headland
    ctx.fillStyle = mixHexColor(skylineColor, skyBottom, 0.2);
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    ctx.quadraticCurveTo(width * 0.16, baseY - horizonY * 0.11, width * 0.34, baseY - horizonY * 0.06);
    ctx.quadraticCurveTo(width * 0.48, baseY - horizonY * 0.09, width * 0.58, baseY);
    ctx.closePath();
    ctx.fill();

    // Distant port gantry cranes on eastern sea horizon
    ctx.strokeStyle = mixHexColor(skylineColor, skyBottom, 0.18);
    ctx.lineWidth = 2;
    for (const cx of [width * 0.68, width * 0.77]) {
      ctx.beginPath();
      ctx.moveTo(cx - 8, baseY);
      ctx.lineTo(cx, baseY - horizonY * 0.24);
      ctx.lineTo(cx + 8, baseY);
      ctx.moveTo(cx - 22, baseY - horizonY * 0.2);
      ctx.lineTo(cx + 22, baseY - horizonY * 0.22);
      ctx.stroke();
    }
  } else {
    // Urban Dhaka / Agrabad skyline with domes, comms spires & mid-rise blocks
    ctx.fillStyle = skylineColor;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    const blocks = [
      { w: 0.08, h: 0.24, dome: false, spire: false },
      { w: 0.09, h: 0.39, dome: false, spire: true },
      { w: 0.1, h: 0.27, dome: true, spire: false },
      { w: 0.08, h: 0.45, dome: false, spire: false },
      { w: 0.14, h: 0.17, dome: false, spire: false },
      { w: 0.09, h: 0.29, dome: true, spire: false },
      { w: 0.12, h: 0.41, dome: false, spire: true },
      { w: 0.11, h: 0.22, dome: false, spire: false },
      { w: 0.1, h: 0.35, dome: false, spire: false },
      { w: 0.09, h: 0.2, dome: false, spire: false },
    ];
    let cx = 0;
    for (const b of blocks) {
      const segW = width * b.w;
      const bh = horizonY * b.h;
      ctx.lineTo(cx, baseY - bh);
      if (b.dome) {
        ctx.arc(cx + segW * 0.5, baseY - bh, segW * 0.3, Math.PI, 0);
        ctx.lineTo(cx + segW, baseY - bh);
      } else {
        ctx.lineTo(cx + segW, baseY - bh);
      }
      ctx.lineTo(cx + segW, baseY);
      cx += segW;
    }
    ctx.lineTo(width, baseY);
    ctx.closePath();
    ctx.fill();

    // Subtle rooftop antennae/spires
    ctx.strokeStyle = skylineColor;
    ctx.lineWidth = 1.6;
    let sx = 0;
    for (const b of blocks) {
      const segW = width * b.w;
      if (b.spire) {
        const bh = horizonY * b.h;
        ctx.beginPath();
        ctx.moveTo(sx + segW * 0.5, baseY - bh);
        ctx.lineTo(sx + segW * 0.5, baseY - bh - 12);
        ctx.stroke();
      }
      sx += segW;
    }
  }

  ctx.restore();
}

function drawLayeredWireSpan(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  span: WireSpanEntity,
  cameraX: number,
  roadScale: number,
  fogColor: string
): void {
  const clipped = clipWireSegmentToNearPlane(span, cameraX);
  if (!clipped) return;

  const avgRelX = (clipped.relFromX + clipped.relToX) * 0.5;
  const vis = computeDepthVisibility(avgRelX, 'scenery');
  if (vis.alpha <= 0.04) return;

  const { relFromX, fromYFactor, fromZ, relToX, toYFactor, toZ, sagScale } = clipped;

  ctx.save();

  if (span.layer === 'electrical') {
    const strokeCol = mixHexColor('#1E293B', fogColor, vis.fogMix * 0.8);
    ctx.globalAlpha = vis.alpha * 0.84;
    ctx.strokeStyle = strokeCol;

    const lateralStep = 0.09;
    const centerOffset = (span.strandCount - 1) * 0.5;
    for (let sIdx = 0; sIdx < span.strandCount; sIdx++) {
      const yShift = (sIdx - centerOffset) * lateralStep;
      const zShift = sIdx % 2 === 0 ? 0 : -4;
      const a = projectPoint(cam, relFromX, (fromYFactor + yShift) * roadScale, fromZ + zShift);
      const b = projectPoint(cam, relToX, (toYFactor + yShift) * roadScale, toZ + zShift);
      const minScale = Math.min(a.scale, b.scale);
      const sagPx = (span.sagBase + sIdx * 2.4) * sagScale * minScale;
      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y + b.y) * 0.5 + sagPx;

      ctx.lineWidth = Math.max(0.8, 1.75 * minScale);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(midX, midY, b.x, b.y);
      ctx.stroke();
    }
  } else if (span.layer === 'telecom') {
    const primaryCol = mixHexColor('#09090B', fogColor, vis.fogMix * 0.78);
    const accentCol = mixHexColor('#334155', fogColor, vis.fogMix * 0.78);
    ctx.globalAlpha = vis.alpha * 0.86;

    let midAnchorX = 0;
    let midAnchorY = 0;
    let splicePtX = 0;
    let splicePtY = 0;
    let refScale = 1;

    for (let sIdx = 0; sIdx < span.strandCount; sIdx++) {
      const yShift = ((sIdx % 3) - 1) * 0.035;
      const zShift = -sIdx * 4.2;
      const a = projectPoint(cam, relFromX, (fromYFactor + yShift) * roadScale, fromZ + zShift);
      const b = projectPoint(cam, relToX, (toYFactor + yShift) * roadScale, toZ + zShift);
      const minScale = Math.min(a.scale, b.scale);
      const sagPx = (span.sagBase + sIdx * 3.8) * sagScale * minScale;
      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y + b.y) * 0.5 + sagPx;

      ctx.strokeStyle = sIdx === 0 ? primaryCol : accentCol;
      ctx.lineWidth = Math.max(0.75, (sIdx === 0 ? 2.1 : 1.35) * minScale);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(midX, midY, b.x, b.y);
      ctx.stroke();

      if (sIdx === 0) {
        refScale = minScale;
        // True quadratic midpoint at t = 0.5
        midAnchorX = 0.25 * a.x + 0.5 * midX + 0.25 * b.x;
        midAnchorY = 0.25 * a.y + 0.5 * midY + 0.25 * b.y;
        // Splice point near far pole at t = 0.22
        const t = 0.22;
        const mt = 1 - t;
        splicePtX = mt * mt * a.x + 2 * mt * t * midX + t * t * b.x;
        splicePtY = mt * mt * a.y + 2 * mt * t * midY + t * t * b.y;
      }
    }

    if (span.hasSpliceBox && refScale > 0.14) {
      ctx.fillStyle = primaryCol;
      ctx.fillRect(splicePtX - 5 * refScale, splicePtY - 2.5 * refScale, 10 * refScale, 5.5 * refScale);
    }
    if (span.hasMidSpanTie && refScale > 0.16) {
      ctx.fillStyle = mixHexColor('#475569', fogColor, vis.fogMix * 0.8);
      ctx.fillRect(midAnchorX - 1.5 * refScale, midAnchorY - 2 * refScale, 3 * refScale, 6 * refScale);
    }
  } else if (span.layer === 'service_drop') {
    ctx.globalAlpha = vis.alpha * 0.82;
    ctx.strokeStyle = mixHexColor('#18181B', fogColor, vis.fogMix * 0.78);

    let wallPtX = 0;
    let wallPtY = 0;
    let wallScale = 1;

    for (let sIdx = 0; sIdx < span.strandCount; sIdx++) {
      const a = projectPoint(cam, relFromX, fromYFactor * roadScale, fromZ - sIdx * 5);
      const b = projectPoint(cam, relToX, toYFactor * roadScale, toZ - sIdx * 4);
      const minScale = Math.min(a.scale, b.scale);
      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y + b.y) * 0.5 + (span.sagBase + sIdx * 3) * sagScale * minScale;

      ctx.lineWidth = Math.max(0.7, 1.35 * minScale);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(midX, midY, b.x, b.y);
      ctx.stroke();

      if (sIdx === 0) {
        wallPtX = b.x;
        wallPtY = b.y;
        wallScale = b.scale;
      }
    }

    // Wall-mount insulator bracket anchoring the service drop onto the building facade
    if (wallScale > 0.12) {
      ctx.fillStyle = mixHexColor('#334155', fogColor, vis.fogMix * 0.75);
      ctx.fillRect(wallPtX - 2.5 * wallScale, wallPtY - 2.5 * wallScale, 5 * wallScale, 5 * wallScale);
    }
  } else {
    // High cross-street feeder spans high above all road traffic & jumping player
    ctx.globalAlpha = vis.alpha * 0.7;
    ctx.strokeStyle = mixHexColor('#18181B', fogColor, vis.fogMix * 0.82);

    for (let sIdx = 0; sIdx < span.strandCount; sIdx++) {
      const zCross = fromZ - sIdx * 6;
      const a = projectPoint(cam, relFromX, fromYFactor * roadScale, zCross);
      const b = projectPoint(cam, relToX, toYFactor * roadScale, zCross);
      const minScale = Math.min(a.scale, b.scale);
      const sagPx = (span.sagBase + sIdx * 3.5) * sagScale * minScale;

      ctx.lineWidth = Math.max(0.7, 1.45 * minScale);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 + sagPx, b.x, b.y);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawPermanentBuilding(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  prop: PropEntity,
  relX: number,
  roadScale: number
): void {
  const s = prop.side;
  const depth = BUILDING_DEPTH_X;
  const nearPlane = 0.35;
  const backRelX = relX + depth;
  if (backRelX <= nearPlane) return;

  // Buildings never fade or receive atmospheric fog
  const vis = computeDepthVisibility(relX, 'building');
  const frontRelX = Math.max(nearPlane, relX);

  const shop = prop.shop;
  const isUniversity = shop ? shop.appearance.isUniversityHall : prop.kind === 'UNIVERSITY_HALL';
  const isCommercial = prop.archTheme === 'commercial' || prop.archTheme === 'port';
  const isLowRural = prop.archTheme === 'tea_valley' || prop.archTheme === 'coastal';
  const stories = shop ? shop.appearance.stories : isCommercial ? 4 : 3;
  const bHeight = isLowRural ? 148 + stories * 36 : (isCommercial ? 195 : 165) + stories * 58;

  const baseWallFactor = prop.lateralOffset ?? BUILDING_WALL_LATERAL_FACTOR;
  const recessed = prop.recessedSetback ?? 0;
  const wallFactor = baseWallFactor + recessed;
  const innerY = s * (wallFactor * roadScale);
  const outerY = s * ((wallFactor + 1.8) * roadScale);
  const ink = PALETTE.ink;

  const wallCol = shop ? shop.appearance.wallColor : isUniversity ? '#B94E3E' : '#E8D6B9';
  const frontWallCol = shop ? shop.appearance.sideWallColor : isUniversity ? '#9B3B2D' : '#CEB898';
  const trimCol = shop ? shop.appearance.trimColor : PALETTE.curbBrick;
  const awningCol = shop ? shop.appearance.awningColor : trimCol;

  const frontBaseInner = projectPoint(cam, frontRelX, innerY, 0);
  const frontTopInner = projectPoint(cam, frontRelX, innerY, bHeight);
  const backBaseInner = projectPoint(cam, backRelX, innerY, 0);
  const backTopInner = projectPoint(cam, backRelX, innerY, bHeight);
  const lw = Math.max(0.8, 1.9 * frontBaseInner.scale);

  ctx.save();
  ctx.globalAlpha = vis.alpha; // Always 1.0

  // Main road-facing facade (clips seamlessly at camera nearPlane without vanishing)
  drawPolygon(ctx, [frontBaseInner, backBaseInner, backTopInner, frontTopInner], wallCol, ink, lw);

  // Subtle weathered base plinth dado along footpath line
  const plinthF = projectPoint(cam, frontRelX, innerY, 16);
  const plinthB = projectPoint(cam, backRelX, innerY, 16);
  drawPolygon(
    ctx,
    [frontBaseInner, backBaseInner, plinthB, plinthF],
    mixHexColor(wallCol, '#5C5042', 0.22),
    ink,
    lw * 0.55
  );

  // Side street-facing wall when front edge is in front of the camera plane
  if (relX >= nearPlane) {
    const frontBaseOuter = projectPoint(cam, frontRelX, outerY, 0);
    const frontTopOuter = projectPoint(cam, frontRelX, outerY, bHeight);
    drawPolygon(ctx, [frontBaseInner, frontBaseOuter, frontTopOuter, frontTopInner], frontWallCol, ink, lw);
  }

  // Roof treatment by regional building style (keeps Dhaka, Chattagram & Sylhet distinct)
  const roofStyle = shop?.appearance.roofStyle ?? (isCommercial ? 'modern_glass' : 'flat_parapet');
  if (roofStyle === 'pitched_gable') {
    const ridgeH = bHeight + 58;
    const midY = (innerY + outerY) * 0.5;
    const eaveInnerY = innerY - s * 0.16;
    const eaveFront = projectPoint(cam, frontRelX, eaveInnerY, bHeight - 6);
    const eaveBack = projectPoint(cam, backRelX, eaveInnerY, bHeight - 6);
    const ridgeFront = projectPoint(cam, frontRelX, midY, ridgeH);
    const ridgeBack = projectPoint(cam, backRelX, midY, ridgeH);
    if (relX >= nearPlane) {
      const frontTopOuter = projectPoint(cam, frontRelX, outerY, bHeight);
      drawPolygon(ctx, [frontTopInner, frontTopOuter, ridgeFront], frontWallCol, ink, lw * 0.8);
    }
    drawPolygon(ctx, [eaveFront, eaveBack, ridgeBack, ridgeFront], trimCol, ink, lw * 0.85);

    // Corrugated tin seam ribs down the sloped roof
    if (frontBaseInner.scale > 0.14) {
      ctx.strokeStyle = 'rgba(30, 27, 24, 0.25)';
      ctx.lineWidth = Math.max(0.7, 1.1 * frontBaseInner.scale);
      for (const t of [0.22, 0.45, 0.68, 0.88]) {
        const rf = projectPoint(cam, frontRelX + (backRelX - frontRelX) * t, eaveInnerY, bHeight - 6);
        const rr = projectPoint(cam, frontRelX + (backRelX - frontRelX) * t, midY, ridgeH);
        ctx.beginPath();
        ctx.moveTo(rf.x, rf.y);
        ctx.lineTo(rr.x, rr.y);
        ctx.stroke();
      }
    }
  } else if (roofStyle === 'coastal_sloped') {
    const slopeH = bHeight + 30;
    const backSlopeTop = projectPoint(cam, backRelX, outerY, slopeH);
    const frontSlopeTop = projectPoint(cam, frontRelX, outerY, slopeH);
    const eaveFront = projectPoint(cam, frontRelX, innerY - s * 0.14, bHeight - 4);
    const eaveBack = projectPoint(cam, backRelX, innerY - s * 0.14, bHeight - 4);
    drawPolygon(ctx, [eaveFront, eaveBack, backSlopeTop, frontSlopeTop], trimCol, ink, lw * 0.8);
  } else {
    // Parapet trim (with deeper colonial cornice & brick dentil band on heritage facades)
    const parDepth = roofStyle === 'colonial_arch' ? 20 : 12;
    const parF = projectPoint(cam, frontRelX, innerY, bHeight - parDepth);
    const parB = projectPoint(cam, backRelX, innerY, bHeight - parDepth);
    drawPolygon(ctx, [parF, parB, backTopInner, frontTopInner], trimCol, ink, lw * 0.7);
  }

  // Horizontal story stringcourses (subtle Bangladeshi floor slab bands)
  for (let st = 1; st < stories; st++) {
    const bandZ = 76 + st * 48;
    if (bandZ >= bHeight - 24) continue;
    const bf = projectPoint(cam, frontRelX, innerY, bandZ);
    const bb = projectPoint(cam, backRelX, innerY, bandZ);
    ctx.strokeStyle = mixHexColor(trimCol, wallCol, 0.45);
    ctx.lineWidth = Math.max(0.8, 1.8 * bf.scale);
    ctx.beginPath();
    ctx.moveTo(bf.x, bf.y);
    ctx.lineTo(bb.x, bb.y);
    ctx.stroke();
  }

  // Ground-floor shutters or arched campus colonnade (clipped to [frontRelX, backRelX])
  for (const sxFrac of [0.14, 0.56]) {
    const wx0 = Math.max(frontRelX, relX + sxFrac * depth);
    const wx1 = Math.min(backRelX, relX + (sxFrac + 0.3) * depth);
    if (wx1 <= wx0 + 0.04) continue;
    const sa = projectPoint(cam, wx0, innerY, 4);
    const sb = projectPoint(cam, wx1, innerY, 4);
    const sc = projectPoint(cam, wx1, innerY, 62);
    const sd = projectPoint(cam, wx0, innerY, 62);
    const bayFill = isUniversity || roofStyle === 'colonial_arch' ? '#2E1B16' : '#5B6775';
    drawPolygon(ctx, [sa, sb, sc, sd], bayFill, ink, lw * 0.7);

    if (isUniversity || roofStyle === 'colonial_arch') {
      // Pointed Mughal / Curzon brick arch highlight over bay top
      const archTop = projectPoint(cam, (wx0 + wx1) * 0.5, innerY, 68);
      ctx.strokeStyle = trimCol;
      ctx.lineWidth = Math.max(1, 2.1 * sa.scale);
      ctx.beginPath();
      ctx.moveTo(sd.x, sd.y);
      ctx.quadraticCurveTo(archTop.x, archTop.y, sc.x, sc.y);
      ctx.stroke();
    } else if (sa.scale > 0.14) {
      // Pleated corrugated steel rolling shutter slats & bottom lock-plate
      ctx.strokeStyle = 'rgba(30, 27, 24, 0.34)';
      ctx.lineWidth = Math.max(0.6, 1 * sa.scale);
      for (const rz of [16, 28, 40, 52]) {
        const ra = projectPoint(cam, wx0, innerY, rz);
        const rb = projectPoint(cam, wx1, innerY, rz);
        ctx.beginPath();
        ctx.moveTo(ra.x, ra.y);
        ctx.lineTo(rb.x, rb.y);
        ctx.stroke();
      }
      const lockPt = projectPoint(cam, (wx0 + wx1) * 0.5, innerY, 8);
      ctx.fillStyle = '#1E1B18';
      ctx.fillRect(lockPt.x - 3 * sa.scale, lockPt.y - 2 * sa.scale, 6 * sa.scale, 4 * sa.scale);
    }
  }

  // Permanent shop awning confined cleanly within shopFrontage (0.40 inward, never overlapping footpath or recessed stall bays)
  if (!isUniversity && recessed <= 0) {
    const awnEnd = Math.min(backRelX, relX + depth * 0.94);
    const awnOutFactor = baseWallFactor - 0.4;
    if (awnEnd > frontRelX + 0.06) {
      const awnTop = projectPoint(cam, frontRelX, innerY, 76);
      const awnBack = projectPoint(cam, awnEnd, innerY, 76);
      const awnOutF = projectPoint(cam, frontRelX, s * (awnOutFactor * roadScale), 60);
      const awnOutB = projectPoint(cam, awnEnd, s * (awnOutFactor * roadScale), 60);
      drawPolygon(ctx, [awnTop, awnBack, awnOutB, awnOutF], awningCol, ink, lw);

      // Front valance lip & diagonal angle-iron brackets
      const valF = projectPoint(cam, frontRelX, s * (awnOutFactor * roadScale), 55);
      const valB = projectPoint(cam, awnEnd, s * (awnOutFactor * roadScale), 55);
      drawPolygon(
        ctx,
        [awnOutF, awnOutB, valB, valF],
        mixHexColor(awningCol, '#1E1B18', 0.25),
        ink,
        lw * 0.65
      );
      if (frontBaseInner.scale > 0.16) {
        const wallBracket = projectPoint(cam, frontRelX + 0.12, innerY, 56);
        ctx.strokeStyle = ink;
        ctx.lineWidth = Math.max(0.8, 1.4 * frontBaseInner.scale);
        ctx.beginPath();
        ctx.moveTo(wallBracket.x, wallBracket.y);
        ctx.lineTo(awnOutF.x, awnOutF.y);
        ctx.stroke();
      }
    }
  }

  // Upper floor windows (with chajja concrete sunshades, grilles & wrought-iron balconies)
  const winCol = roofStyle === 'modern_glass' || isCommercial ? '#2E6295' : '#25394D';
  const hasBalcony = shop ? shop.appearance.hasBalcony : prop.variant % 2 === 1 && !isCommercial;
  for (let st = 1; st < stories; st++) {
    const wz0 = 86 + st * 48;
    const wz1 = wz0 + 26;
    for (const wxFrac of [0.16, 0.58]) {
      const wx0 = Math.max(frontRelX, relX + wxFrac * depth);
      const wx1 = Math.min(backRelX, relX + (wxFrac + 0.24) * depth);
      if (wx1 <= wx0 + 0.03) continue;
      const wa = projectPoint(cam, wx0, innerY, wz0);
      const wb = projectPoint(cam, wx1, innerY, wz0);
      const wc = projectPoint(cam, wx1, innerY, wz1);
      const wd = projectPoint(cam, wx0, innerY, wz1);
      drawPolygon(ctx, [wa, wb, wc, wd], winCol, ink, lw * 0.65);

      // Sunshade chajja hood & window pane divider
      if (wa.scale > 0.14) {
        const chF = projectPoint(cam, wx0, innerY - s * 0.08, wz1 + 2);
        const chB = projectPoint(cam, wx1, innerY - s * 0.08, wz1 + 2);
        ctx.strokeStyle = trimCol;
        ctx.lineWidth = Math.max(1, 2 * wa.scale);
        ctx.beginPath();
        ctx.moveTo(chF.x, chF.y);
        ctx.lineTo(chB.x, chB.y);
        ctx.stroke();

        // Warm interior glow or glass highlight diagonally
        ctx.strokeStyle = 'rgba(250, 245, 232, 0.35)';
        ctx.lineWidth = Math.max(0.7, 1.1 * wa.scale);
        ctx.beginPath();
        ctx.moveTo((wa.x + wb.x) * 0.5, wa.y);
        ctx.lineTo((wd.x + wc.x) * 0.5, wd.y);
        ctx.stroke();
      }
    }
    if (st === 1 && hasBalcony) {
      const bx0 = Math.max(frontRelX, relX + 0.14 * depth);
      const bx1 = Math.min(backRelX, relX + 0.86 * depth);
      if (bx1 > bx0 + 0.06) {
        const bl0 = projectPoint(cam, bx0, innerY, wz0 - 6);
        const bl1 = projectPoint(cam, bx1, innerY, wz0 - 6);
        const bl2 = projectPoint(cam, bx1, innerY - s * 0.18, wz0 + 6);
        const bl3 = projectPoint(cam, bx0, innerY - s * 0.18, wz0 + 6);
        drawPolygon(ctx, [bl0, bl1, bl2, bl3], '#E5DEC9', ink, lw * 0.6);

        // Wrought-iron balcony top rail & balusters
        const railF = projectPoint(cam, bx0, innerY - s * 0.18, wz0 + 20);
        const railB = projectPoint(cam, bx1, innerY - s * 0.18, wz0 + 20);
        ctx.strokeStyle = ink;
        ctx.lineWidth = Math.max(0.8, 1.3 * bl0.scale);
        ctx.beginPath();
        ctx.moveTo(railF.x, railF.y);
        ctx.lineTo(railB.x, railB.y);
        ctx.moveTo(bl3.x, bl3.y);
        ctx.lineTo(railF.x, railF.y);
        ctx.moveTo(bl2.x, bl2.y);
        ctx.lineTo(railB.x, railB.y);
        for (const rf of [0.25, 0.5, 0.75]) {
          const rx = bl3.x + (bl2.x - bl3.x) * rf;
          const ry = bl3.y + (bl2.y - bl3.y) * rf;
          const tx = railF.x + (railB.x - railF.x) * rf;
          const ty = railF.y + (railB.y - railF.y) * rf;
          ctx.moveTo(rx, ry);
          ctx.lineTo(tx, ty);
        }
        ctx.stroke();

        // Small terracotta flowerpot on residential veranda
        if (bl0.scale > 0.18) {
          const potX = bl3.x + (bl2.x - bl3.x) * 0.3;
          const potY = bl3.y + (bl2.y - bl3.y) * 0.3;
          ctx.fillStyle = '#A84432';
          ctx.fillRect(potX - 2.5 * bl0.scale, potY - 4 * bl0.scale, 5 * bl0.scale, 4 * bl0.scale);
          ctx.fillStyle = '#174E3B';
          ctx.beginPath();
          ctx.arc(potX, potY - 6 * bl0.scale, 3.2 * bl0.scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Rooftop ribbed water tank (on steel stand legs, common across Dhaka/Chattogram flat roofs)
  const hasWaterTank =
    roofStyle !== 'pitched_gable' &&
    roofStyle !== 'coastal_sloped' &&
    (shop ? shop.appearance.hasWaterTank : prop.variant % 2 === 0 && !isUniversity);
  if (hasWaterTank) {
    const tx0 = Math.max(frontRelX, relX + 0.58);
    const tx1 = Math.min(backRelX, relX + 1.24);
    if (tx1 > tx0 + 0.06) {
      const ty = s * ((wallFactor + 0.4) * roadScale);
      const leg0 = projectPoint(cam, tx0 + 0.06, ty, bHeight);
      const leg1 = projectPoint(cam, tx1 - 0.06, ty, bHeight);
      const t0 = projectPoint(cam, tx0, ty, bHeight + 8);
      const t1 = projectPoint(cam, tx1, ty, bHeight + 8);
      const t2 = projectPoint(cam, tx1, ty, bHeight + 36);
      const t3 = projectPoint(cam, tx0, ty, bHeight + 36);

      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.8, 1.5 * leg0.scale);
      ctx.beginPath();
      ctx.moveTo(leg0.x, leg0.y);
      ctx.lineTo(t0.x, t0.y);
      ctx.moveTo(leg1.x, leg1.y);
      ctx.lineTo(t1.x, t1.y);
      ctx.stroke();

      drawPolygon(ctx, [t0, t1, t2, t3], '#1E293B', ink, lw * 0.7);
      // Ribbed horizontal rings + domed cap
      const midT = projectPoint(cam, tx0, ty, bHeight + 22);
      const midR = projectPoint(cam, tx1, ty, bHeight + 22);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = Math.max(0.7, 1.2 * leg0.scale);
      ctx.beginPath();
      ctx.moveTo(midT.x, midT.y);
      ctx.lineTo(midR.x, midR.y);
      ctx.stroke();
    }
  }

  // Static world-space baked shop signboard (positioned cleanly at shopfront fascia; omitted on recessed stall-bay backdrops)
  const signRelX = relX + depth * 0.44;
  if (shop && recessed <= 0 && signRelX >= nearPlane && signRelX <= 38) {
    const signMount = projectPoint(cam, signRelX, innerY, 76);
    const signCenter = projectPoint(cam, signRelX, s * ((wallFactor - 0.13) * roadScale), 98);
    const baked = getBakedSignboardTexture(shop);
    const sw = (baked ? baked.logicalWidth * 0.44 : 132) * signCenter.scale;
    const sh = (baked ? baked.logicalHeight * 0.44 : 36) * signCenter.scale;
    const dx = signCenter.x - sw * 0.5;
    const dy = signCenter.y - sh * 0.5;

    // Steel mounting struts physically anchoring the signboard onto the building fascia
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.9, 1.8 * signCenter.scale);
    ctx.beginPath();
    ctx.moveTo(signMount.x - sw * 0.25, signMount.y);
    ctx.lineTo(signCenter.x - sw * 0.25, dy + sh);
    ctx.moveTo(signMount.x + sw * 0.25, signMount.y);
    ctx.lineTo(signCenter.x + sw * 0.25, dy + sh);
    ctx.stroke();

    if (baked) {
      ctx.drawImage(baked.canvas, dx, dy, sw, sh);
    } else {
      ctx.fillStyle = shop.signboard.bgColor;
      ctx.strokeStyle = shop.signboard.borderColor;
      ctx.lineWidth = Math.max(0.8, 1.6 * signCenter.scale);
      ctx.fillRect(dx, dy, sw, sh);
      ctx.strokeRect(dx, dy, sw, sh);
    }
  }

  ctx.restore();
}

function drawStreetProp(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  prop: PropEntity,
  relX: number,
  foliageColor: string,
  fogColor: string,
  roadScale: number,
  timeSec: number
): void {
  const s = prop.side;
  const isTree =
    prop.kind === 'COCONUT_TREE' ||
    prop.kind === 'PALM_TREE' ||
    prop.kind === 'BANYAN_TREE' ||
    prop.kind === 'MANGO_TREE' ||
    prop.kind === 'TEA_SHADE_TREE';
  const vis = computeDepthVisibility(relX, isTree ? 'tree' : 'scenery');
  if (vis.alpha <= 0.02) return;

  ctx.save();
  ctx.globalAlpha = vis.alpha;
  const ink = mixHexColor(PALETTE.ink, fogColor, vis.fogMix * 0.85);

  if (isRuralOrStoryProp(prop.kind)) {
    drawRuralAndStoryProp(
      ctx,
      cam,
      prop,
      relX,
      foliageColor,
      fogColor,
      vis.fogMix,
      roadScale,
      timeSec
    );
    ctx.restore();
    return;
  }

  if (isTree) {
    const treeLat = prop.lateralOffset ?? 2.29;
    const base = projectPoint(cam, relX, s * (treeLat * roadScale), 0);
    drawBangladeshiTree(
      ctx,
      base.x,
      base.y,
      base.scale,
      prop.kind,
      foliageColor,
      fogColor,
      vis.fogMix,
      prop.groundX,
      timeSec,
      prop.hasTreePit !== false
    );
    ctx.restore();
    return;
  }

  if (prop.kind === 'POLE') {
    const poleLat = prop.lateralOffset ?? POLE_LATERAL_FACTOR;
    const poleY = poleLat * roadScale;
    const base = projectPoint(cam, relX, s * poleY, 0);
    const top = projectPoint(cam, relX, s * poleY, 220);
    const crossIn = projectPoint(cam, relX, s * (poleY - 0.14), 204);
    const crossOut = projectPoint(cam, relX, s * (poleY + 0.14), 204);
    const telecomClamp = projectPoint(cam, relX, s * poleY, 176);
    const armOut = projectPoint(cam, relX, s * (Math.max(1.38, poleLat - 0.46) * roadScale), 188);
    const sc = base.scale;

    // Tapered reinforced concrete utility pole
    drawPolygon(
      ctx,
      [
        { x: base.x - 4.2 * sc, y: base.y },
        { x: base.x + 4.2 * sc, y: base.y },
        { x: top.x + 2.4 * sc, y: top.y },
        { x: top.x - 2.4 * sc, y: top.y },
      ],
      mixHexColor('#94A3B8', fogColor, vis.fogMix),
      ink,
      Math.max(0.8, 1.4 * sc)
    );

    // Steel cross-arm + 3 ceramic insulators matching electrical span height (z=204)
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.2, 2.8 * sc);
    ctx.beginPath();
    ctx.moveTo(crossIn.x, crossIn.y);
    ctx.lineTo(crossOut.x, crossOut.y);
    ctx.stroke();

    ctx.fillStyle = mixHexColor('#E2E8F0', fogColor, vis.fogMix);
    for (const frac of [0.1, 0.5, 0.9]) {
      const ix = crossIn.x + (crossOut.x - crossIn.x) * frac;
      const iy = crossIn.y + (crossOut.y - crossIn.y) * frac - 2.5 * sc;
      ctx.beginPath();
      ctx.arc(ix, iy, Math.max(1, 2.3 * sc), 0, Math.PI * 2);
      ctx.fill();
    }

    // Steel telecom mounting collar at z=176
    ctx.fillStyle = mixHexColor('#334155', fogColor, vis.fogMix);
    ctx.fillRect(telecomClamp.x - 3.8 * sc, telecomClamp.y - 2 * sc, 7.6 * sc, 4 * sc);

    // Pole-mounted cylindrical distribution transformer (Motijheel / Mirpur / Agrabad)
    if (prop.hasTransformer) {
      const trPt = projectPoint(cam, relX, s * (poleY + 0.08), 148);
      ctx.fillStyle = mixHexColor('#475569', fogColor, vis.fogMix);
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.8, 1.5 * sc);
      ctx.fillRect(trPt.x - 6.5 * sc, trPt.y - 12 * sc, 13 * sc, 22 * sc);
      ctx.strokeRect(trPt.x - 6.5 * sc, trPt.y - 12 * sc, 13 * sc, 22 * sc);
    }

    // Coiled black telecom / fiber cable loop hanging below telecom clamp (Old Dhaka / Mirpur signature)
    if (prop.hasCoiledCable) {
      const coilPt = projectPoint(cam, relX, s * poleY, 166);
      ctx.strokeStyle = mixHexColor('#09090B', fogColor, vis.fogMix * 0.75);
      ctx.lineWidth = Math.max(1.1, 2.2 * sc);
      ctx.beginPath();
      ctx.ellipse(coilPt.x + s * 4 * sc, coilPt.y + 6 * sc, 6.5 * sc, 8.5 * sc, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(coilPt.x + s * 2 * sc, coilPt.y + 8 * sc, 5 * sc, 7 * sc, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Streetlight bracket arm & warm sodium lamp
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1, 2.2 * sc);
    ctx.beginPath();
    ctx.moveTo(top.x, top.y + 24 * sc);
    ctx.lineTo(armOut.x, armOut.y);
    ctx.stroke();

    ctx.fillStyle = mixHexColor(PALETTE.marigoldGold, fogColor, vis.fogMix * 0.7);
    ctx.beginPath();
    ctx.arc(armOut.x, armOut.y + 3 * sc, Math.max(1.5, 4.3 * sc), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (prop.kind === 'METRO_PILLAR') {
    const pillarLat = prop.lateralOffset ?? 2.31;
    const base = projectPoint(cam, relX, s * (pillarLat * roadScale), 0);
    const top = projectPoint(cam, relX, s * (pillarLat * roadScale), 235);
    const sc = base.scale;
    const lw = Math.max(1, 2 * sc);
    const w = 36 * sc;
    const colFill = mixHexColor('#9CA3AF', fogColor, vis.fogMix);
    const colShade = mixHexColor('#6B7280', fogColor, vis.fogMix);

    // Chamfered concrete pier + flared V-cap pierhead supporting viaduct girder
    drawPolygon(
      ctx,
      [
        { x: base.x - w * 0.46, y: base.y },
        { x: base.x + w * 0.46, y: base.y },
        { x: top.x + w * 0.62, y: top.y },
        { x: top.x - w * 0.62, y: top.y },
      ],
      colFill,
      ink,
      lw
    );
    // Vertical shadow strip along inner pier edge
    drawPolygon(
      ctx,
      [
        { x: base.x + w * 0.14, y: base.y },
        { x: base.x + w * 0.46, y: base.y },
        { x: top.x + w * 0.62, y: top.y },
        { x: top.x + w * 0.18, y: top.y },
      ],
      colShade,
      undefined,
      0
    );
    drawPolygon(
      ctx,
      [
        { x: top.x - w * 0.85, y: top.y },
        { x: top.x + w * 0.85, y: top.y },
        { x: top.x + w * 1.45, y: top.y - 26 * sc },
        { x: top.x - w * 1.45, y: top.y - 26 * sc },
      ],
      colShade,
      ink,
      lw
    );
    ctx.restore();
    return;
  }

  if (prop.kind === 'PORT_CRANE') {
    const craneLat = prop.lateralOffset ?? 4.33;
    const base = projectPoint(cam, relX, s * (craneLat * roadScale), 0);
    const sc = base.scale;
    const craneCol = mixHexColor('#B5332A', fogColor, vis.fogMix * 0.88);
    const steelCol = mixHexColor('#475569', fogColor, vis.fogMix * 0.88);
    const dir = s === -1 ? 1 : -1;
    const h = 215 * sc;
    const span = 28 * sc;

    // Grounded concrete quay pad
    ctx.fillStyle = mixHexColor('#64748B', fogColor, vis.fogMix * 0.85);
    ctx.fillRect(base.x - span * 1.25, base.y - 4 * sc, span * 2.5, 6 * sc);

    // Steel A-frame straddle legs + X-bracing
    ctx.strokeStyle = craneCol;
    ctx.lineWidth = Math.max(1.6, 4.4 * sc);
    ctx.beginPath();
    ctx.moveTo(base.x - span, base.y);
    ctx.lineTo(base.x - span * 0.35, base.y - h);
    ctx.moveTo(base.x + span, base.y);
    ctx.lineTo(base.x + span * 0.35, base.y - h);
    ctx.moveTo(base.x - span * 0.72, base.y - h * 0.42);
    ctx.lineTo(base.x + span * 0.72, base.y - h * 0.42);
    // Long seaward boom + landward counterweight beam
    ctx.moveTo(base.x - dir * 56 * sc, base.y - h * 0.78);
    ctx.lineTo(base.x + dir * 82 * sc, base.y - h * 0.92);
    ctx.stroke();

    // Support stay cables from mast apex to boom tips
    ctx.strokeStyle = steelCol;
    ctx.lineWidth = Math.max(0.9, 1.6 * sc);
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - h - 18 * sc);
    ctx.lineTo(base.x + dir * 78 * sc, base.y - h * 0.91);
    ctx.moveTo(base.x, base.y - h - 18 * sc);
    ctx.lineTo(base.x - dir * 52 * sc, base.y - h * 0.78);
    ctx.stroke();

    // Operator cab & suspended shipping container
    ctx.fillStyle = mixHexColor('#F5EEDB', fogColor, vis.fogMix * 0.85);
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.8, 1.4 * sc);
    ctx.fillRect(base.x + dir * 16 * sc, base.y - h * 0.78, 16 * sc, 11 * sc);
    ctx.strokeRect(base.x + dir * 16 * sc, base.y - h * 0.78, 16 * sc, 11 * sc);

    // Suspended container over quay
    const cx = base.x + dir * 48 * sc;
    const cy = base.y - h * 0.56;
    ctx.strokeStyle = steelCol;
    ctx.beginPath();
    ctx.moveTo(cx - 8 * sc, base.y - h * 0.88);
    ctx.lineTo(cx - 8 * sc, cy);
    ctx.moveTo(cx + 8 * sc, base.y - h * 0.88);
    ctx.lineTo(cx + 8 * sc, cy);
    ctx.stroke();
    ctx.fillStyle = mixHexColor('#1E3148', fogColor, vis.fogMix * 0.85);
    ctx.fillRect(cx - 18 * sc, cy, 36 * sc, 14 * sc);
    ctx.strokeRect(cx - 18 * sc, cy, 36 * sc, 14 * sc);
    ctx.restore();
    return;
  }

  if (prop.kind === 'PEDESTRIAN') {
    const pedLat = prop.lateralOffset ?? 2.7;
    const pt = projectPoint(cam, relX, s * (pedLat * roadScale), 0);
    const sc = pt.scale * 1.1;
    const lw = Math.max(0.8, 1.5 * sc);
    const shirtCols = [PALETTE.peacockTeal, PALETTE.marigoldGold, PALETTE.chalkWhite, PALETTE.royalIndigo];
    const shirt = mixHexColor(shirtCols[prop.variant % shirtCols.length], fogColor, vis.fogMix);
    const isLungi = prop.variant % 3 === 0;
    const skin = mixHexColor('#D49563', fogColor, vis.fogMix);
    const walkSwing = Math.sin(timeSec * 4 + prop.groundX) * 2.2 * sc;

    // Grounded contact shadow
    ctx.fillStyle = 'rgba(30, 27, 24, 0.25)';
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y + 1.5 * sc, 9 * sc, 3.2 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lungi or trousers
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    if (isLungi) {
      drawPolygon(
        ctx,
        [
          { x: pt.x - 5.5 * sc, y: pt.y - 20 * sc },
          { x: pt.x + 5.5 * sc, y: pt.y - 20 * sc },
          { x: pt.x + 6.5 * sc, y: pt.y - 2 * sc },
          { x: pt.x - 6.5 * sc, y: pt.y - 2 * sc },
        ],
        mixHexColor('#174E3B', fogColor, vis.fogMix),
        ink,
        lw
      );
    } else {
      ctx.fillStyle = mixHexColor('#1E293B', fogColor, vis.fogMix);
      ctx.beginPath();
      ctx.roundRect?.(pt.x - 5.2 * sc, pt.y - 20 * sc, 4.2 * sc, 19 * sc, 1.5 * sc);
      ctx.roundRect?.(pt.x + 1 * sc, pt.y - 20 * sc + walkSwing * 0.4, 4.2 * sc, 19 * sc, 1.5 * sc);
      ctx.fill();
    }

    // Tapered shoulders / panjabi or shirt silhouette
    drawPolygon(
      ctx,
      [
        { x: pt.x - 7.2 * sc, y: pt.y - 36 * sc },
        { x: pt.x + 7.2 * sc, y: pt.y - 36 * sc },
        { x: pt.x + 6 * sc, y: pt.y - 19 * sc },
        { x: pt.x - 6 * sc, y: pt.y - 19 * sc },
      ],
      shirt,
      ink,
      lw
    );

    // Arms + occasional woven market bag
    ctx.strokeStyle = skin;
    ctx.lineWidth = Math.max(1.2, 2.8 * sc);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x - 7 * sc, pt.y - 34 * sc);
    ctx.lineTo(pt.x - 9 * sc, pt.y - 22 * sc - walkSwing * 0.5);
    ctx.moveTo(pt.x + 7 * sc, pt.y - 34 * sc);
    ctx.lineTo(pt.x + 9 * sc, pt.y - 22 * sc + walkSwing * 0.5);
    ctx.stroke();

    if (prop.variant % 2 === 1) {
      ctx.fillStyle = mixHexColor('#B48A3E', fogColor, vis.fogMix);
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw * 0.8;
      ctx.fillRect(pt.x + 7 * sc, pt.y - 22 * sc + walkSwing * 0.5, 5.5 * sc, 7 * sc);
      ctx.strokeRect(pt.x + 7 * sc, pt.y - 22 * sc + walkSwing * 0.5, 5.5 * sc, 7 * sc);
    }

    // Head & dark hair cap
    ctx.fillStyle = skin;
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y - 43 * sc, 5.3 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y - 44.5 * sc, 5.2 * sc, Math.PI, 0);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (prop.kind === 'TEA_STALL') {
    const stallLat = prop.lateralOffset ?? 3.28;
    const base = projectPoint(cam, relX, s * (stallLat * roadScale), 0);
    const sc = base.scale * 1.15;
    const w = 78 * sc;
    const h = 68 * sc;
    const dir = s === -1 ? -1 : 1;
    const cx = base.x + dir * w * 0.08;
    const lw = Math.max(1, 1.8 * sc);

    // Timber rear booth + tea-seller behind open serving counter
    ctx.fillStyle = mixHexColor('#6F4E28', fogColor, vis.fogMix);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.fillRect(cx - w * 0.5, base.y - h, w, h);
    ctx.strokeRect(cx - w * 0.5, base.y - h, w, h);

    // Interior shadow recess above counter
    ctx.fillStyle = mixHexColor('#2A1F17', fogColor, vis.fogMix);
    ctx.fillRect(cx - w * 0.44, base.y - h + 6 * sc, w * 0.88, h * 0.48);

    // Cha-wala (tea maker) inside booth
    ctx.fillStyle = mixHexColor('#F5EEDB', fogColor, vis.fogMix);
    ctx.fillRect(cx - 10 * sc, base.y - h * 0.66, 12 * sc, 15 * sc);
    ctx.fillStyle = mixHexColor('#D49563', fogColor, vis.fogMix);
    ctx.beginPath();
    ctx.arc(cx - 4 * sc, base.y - h * 0.74, 4.5 * sc, 0, Math.PI * 2);
    ctx.fill();

    // Wooden service counter ledge
    ctx.fillStyle = mixHexColor('#9E733E', fogColor, vis.fogMix);
    ctx.fillRect(cx - w * 0.53, base.y - h * 0.46, w * 1.06, 7 * sc);
    ctx.strokeRect(cx - w * 0.53, base.y - h * 0.46, w * 1.06, 7 * sc);

    // Aluminum kettle & glass biscuit jars on counter
    if (sc > 0.22) {
      // Kettle
      ctx.fillStyle = mixHexColor('#CBD5E1', fogColor, vis.fogMix);
      ctx.beginPath();
      ctx.arc(cx + 12 * sc, base.y - h * 0.5, 5.5 * sc, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Two glass biscuit jars
      ctx.fillStyle = mixHexColor('#FDE68A', fogColor, vis.fogMix);
      ctx.fillRect(cx - 26 * sc, base.y - h * 0.6, 7 * sc, 10 * sc);
      ctx.strokeRect(cx - 26 * sc, base.y - h * 0.6, 7 * sc, 10 * sc);
      ctx.fillStyle = mixHexColor('#FDBA74', fogColor, vis.fogMix);
      ctx.fillRect(cx - 17 * sc, base.y - h * 0.6, 7 * sc, 10 * sc);
      ctx.strokeRect(cx - 17 * sc, base.y - h * 0.6, 7 * sc, 10 * sc);

      // Hanging cluster of yellow bananas (কলার ছড়া) under awning eave
      ctx.fillStyle = mixHexColor('#EAB308', fogColor, vis.fogMix);
      ctx.beginPath();
      ctx.ellipse(cx + w * 0.34, base.y - h + 10 * sc, 4 * sc, 9 * sc, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Low wooden bench (বেঞ্চি) in front of stall
      ctx.fillStyle = mixHexColor('#8C6239', fogColor, vis.fogMix);
      ctx.fillRect(cx - w * 0.36, base.y - 10 * sc, w * 0.72, 5 * sc);
      ctx.strokeRect(cx - w * 0.36, base.y - 10 * sc, w * 0.72, 5 * sc);
    }

    // Corrugated tin sloped awning roof
    drawPolygon(
      ctx,
      [
        { x: cx - w * 0.6, y: base.y - h + 2 * sc },
        { x: cx + w * 0.6, y: base.y - h + 2 * sc },
        { x: cx + w * 0.5, y: base.y - h - 18 * sc },
        { x: cx - w * 0.5, y: base.y - h - 18 * sc },
      ],
      mixHexColor(PALETTE.peacockTeal, fogColor, vis.fogMix),
      ink,
      lw
    );

    const bakedTea = getBakedTeaStallTexture();
    if (bakedTea && sc > 0.24) {
      const signW = w * 0.94;
      const signH = signW * (bakedTea.logicalHeight / bakedTea.logicalWidth);
      ctx.drawImage(bakedTea.canvas, cx - signW * 0.5, base.y - h - signH - 2 * sc, signW, signH);
    } else {
      ctx.fillStyle = mixHexColor(PALETTE.marigoldGold, fogColor, vis.fogMix);
      ctx.fillRect(cx - w * 0.42, base.y - h * 0.4, w * 0.84, 12 * sc);
    }
    ctx.restore();
    return;
  }

  if (prop.kind === 'RICKSHAW') {
    const rickshawLat = prop.lateralOffset ?? 1.81;
    const pt = projectPoint(cam, relX, s * (rickshawLat * roadScale), 0);
    drawSidewalkRickshaw(ctx, pt.x, pt.y, pt.scale, fogColor, vis.fogMix);
    ctx.restore();
    return;
  }

  if (prop.kind === 'CNG') {
    const cngLat = prop.lateralOffset ?? 1.15;
    const pt = projectPoint(cam, relX, s * (cngLat * roadScale), 0);
    drawSidewalkCng(ctx, pt.x, pt.y, pt.scale, fogColor, vis.fogMix);
    ctx.restore();
    return;
  }

  if (
    prop.kind === 'BUS_STOP' ||
    prop.kind === 'TRAFFIC_SIGNAL' ||
    prop.kind === 'DIRECTION_BOARD' ||
    prop.kind === 'TEA_VENDOR' ||
    prop.kind === 'STREET_VENDOR'
  ) {
    const lat = prop.lateralOffset ?? (prop.kind === 'BUS_STOP' ? 3.25 : 2.3);
    const pt = projectPoint(cam, relX, s * (lat * roadScale), 0);
    const sc = pt.scale;
    const lw = Math.max(1, 1.6 * sc);

    if (prop.kind === 'TRAFFIC_SIGNAL') {
      ctx.fillStyle = mixHexColor('#334155', fogColor, vis.fogMix);
      ctx.fillRect(pt.x - 2.5 * sc, pt.y - 98 * sc, 5 * sc, 98 * sc);
      ctx.fillStyle = mixHexColor('#111827', fogColor, vis.fogMix);
      ctx.fillRect(pt.x - 6 * sc, pt.y - 105 * sc, 12 * sc, 28 * sc);
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y - 99 * sc, 2.8 * sc, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === 'DIRECTION_BOARD') {
      ctx.fillStyle = mixHexColor('#475569', fogColor, vis.fogMix);
      ctx.fillRect(pt.x - 14 * sc, pt.y - 78 * sc, 3 * sc, 78 * sc);
      ctx.fillRect(pt.x + 11 * sc, pt.y - 78 * sc, 3 * sc, 78 * sc);
      ctx.fillStyle = mixHexColor('#14532D', fogColor, vis.fogMix);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = lw;
      ctx.fillRect(pt.x - 32 * sc, pt.y - 98 * sc, 64 * sc, 26 * sc);
      ctx.strokeRect(pt.x - 32 * sc, pt.y - 98 * sc, 64 * sc, 26 * sc);
    } else if (prop.kind === 'BUS_STOP') {
      ctx.fillStyle = mixHexColor('#0F766E', fogColor, vis.fogMix);
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.fillRect(pt.x - 30 * sc, pt.y - 68 * sc, 60 * sc, 8 * sc);
      ctx.fillStyle = mixHexColor('#475569', fogColor, vis.fogMix);
      ctx.fillRect(pt.x - 24 * sc, pt.y - 60 * sc, 4 * sc, 60 * sc);
      ctx.fillRect(pt.x + 20 * sc, pt.y - 60 * sc, 4 * sc, 60 * sc);
    } else {
      // TEA_VENDOR / STREET_VENDOR
      ctx.fillStyle = mixHexColor('#B45309', fogColor, vis.fogMix);
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.fillRect(pt.x - 10 * sc, pt.y - 24 * sc, 20 * sc, 16 * sc);
      ctx.strokeRect(pt.x - 10 * sc, pt.y - 24 * sc, 20 * sc, 16 * sc);
      ctx.fillStyle = mixHexColor('#D49563', fogColor, vis.fogMix);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y - 34 * sc, 4.5 * sc, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (prop.kind === 'BILLBOARD') {
    const bbLat = prop.lateralOffset ?? 3.34;
    const base = projectPoint(cam, relX, s * (bbLat * roadScale), 0);
    const sc = base.scale;
    const lw = Math.max(1, 1.8 * sc);

    // Twin steel H-beam stanchions + diagonal X-brace
    ctx.strokeStyle = mixHexColor('#334155', fogColor, vis.fogMix);
    ctx.lineWidth = Math.max(1.2, 3.2 * sc);
    ctx.beginPath();
    ctx.moveTo(base.x - 20 * sc, base.y);
    ctx.lineTo(base.x - 20 * sc, base.y - 82 * sc);
    ctx.moveTo(base.x + 20 * sc, base.y);
    ctx.lineTo(base.x + 20 * sc, base.y - 82 * sc);
    ctx.lineWidth = Math.max(0.8, 1.5 * sc);
    ctx.moveTo(base.x - 20 * sc, base.y - 20 * sc);
    ctx.lineTo(base.x + 20 * sc, base.y - 68 * sc);
    ctx.moveTo(base.x + 20 * sc, base.y - 20 * sc);
    ctx.lineTo(base.x - 20 * sc, base.y - 68 * sc);
    ctx.stroke();

    // Board backing & painted civic / folk header
    ctx.fillStyle = mixHexColor('#FAF5E8', fogColor, vis.fogMix);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.fillRect(base.x - 46 * sc, base.y - 120 * sc, 92 * sc, 42 * sc);

    ctx.fillStyle = mixHexColor('#1E3148', fogColor, vis.fogMix);
    ctx.fillRect(base.x - 46 * sc, base.y - 120 * sc, 92 * sc, 13 * sc);
    ctx.fillStyle = mixHexColor('#A84432', fogColor, vis.fogMix);
    ctx.fillRect(base.x - 38 * sc, base.y - 101 * sc, 34 * sc, 17 * sc);
    ctx.fillStyle = mixHexColor('#174E3B', fogColor, vis.fogMix);
    ctx.fillRect(base.x + 2 * sc, base.y - 101 * sc, 36 * sc, 7 * sc);
    ctx.fillStyle = mixHexColor('#B48A3E', fogColor, vis.fogMix);
    ctx.fillRect(base.x + 2 * sc, base.y - 91 * sc, 28 * sc, 7 * sc);
    ctx.strokeRect(base.x - 46 * sc, base.y - 120 * sc, 92 * sc, 42 * sc);

    // Gooseneck spotlights above billboard
    if (sc > 0.2) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.8, 1.4 * sc);
      for (const lx of [-24, 24]) {
        ctx.beginPath();
        ctx.moveTo(base.x + lx * sc, base.y - 120 * sc);
        ctx.lineTo(base.x + lx * sc, base.y - 126 * sc);
        ctx.stroke();
        ctx.fillStyle = mixHexColor('#FDE68A', fogColor, vis.fogMix);
        ctx.beginPath();
        ctx.arc(base.x + lx * sc, base.y - 126 * sc, 2.2 * sc, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  if (prop.kind === 'BOAT') {
    const boatLat = prop.lateralOffset ?? 4.13;
    const pt = projectPoint(cam, relX, s * (boatLat * roadScale), 0);
    const sc = pt.scale * 1.12;
    const lw = Math.max(1, 1.8 * sc);

    // Subtle water wake / ripple rings around floating hull
    ctx.strokeStyle = 'rgba(250, 245, 232, 0.38)';
    ctx.lineWidth = Math.max(0.7, 1.2 * sc);
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y + 8 * sc, 40 * sc, 9 * sc, 0, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();

    // Curved wooden dingi / sampan hull with upturned prow & stern
    ctx.fillStyle = mixHexColor('#6F4E28', fogColor, vis.fogMix);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(pt.x - 38 * sc, pt.y - 10 * sc);
    ctx.quadraticCurveTo(pt.x, pt.y - 3 * sc, pt.x + 38 * sc, pt.y - 10 * sc);
    ctx.quadraticCurveTo(pt.x + 26 * sc, pt.y + 10 * sc, pt.x, pt.y + 10 * sc);
    ctx.quadraticCurveTo(pt.x - 26 * sc, pt.y + 10 * sc, pt.x - 38 * sc, pt.y - 10 * sc);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Painted teal gunwale stripe
    ctx.strokeStyle = mixHexColor(PALETTE.peacockTeal, fogColor, vis.fogMix);
    ctx.lineWidth = Math.max(1, 2.2 * sc);
    ctx.beginPath();
    ctx.moveTo(pt.x - 32 * sc, pt.y - 6 * sc);
    ctx.quadraticCurveTo(pt.x, pt.y + 1 * sc, pt.x + 32 * sc, pt.y - 6 * sc);
    ctx.stroke();

    // Woven arched chhoi bamboo canopy + resting stern oar
    ctx.fillStyle = mixHexColor(PALETTE.juteSack, fogColor, vis.fogMix);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y - 6 * sc, 13 * sc, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = mixHexColor('#9E733E', fogColor, vis.fogMix);
    ctx.lineWidth = Math.max(0.9, 1.8 * sc);
    ctx.beginPath();
    ctx.moveTo(pt.x + 12 * sc, pt.y - 5 * sc);
    ctx.lineTo(pt.x + 36 * sc, pt.y + 9 * sc);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // TEA_BUSH — Pruned Sylhet tea bush row with bright young two-leaf flush crown
  const bushLat = prop.lateralOffset ?? 2.64;
  const pt = projectPoint(cam, relX, s * (bushLat * roadScale), 0);
  const sc = pt.scale;
  const lw = Math.max(1, 1.7 * sc);
  const darkBush = mixHexColor(foliageColor, '#174E3B', 0.48);
  const midBush = mixHexColor(foliageColor, fogColor, vis.fogMix * 0.85);
  const flushTop = mixHexColor('#84CC16', foliageColor, 0.42);

  // Ground shadow & woody lower hedge
  ctx.fillStyle = 'rgba(30, 27, 24, 0.22)';
  ctx.beginPath();
  ctx.ellipse(pt.x, pt.y + 2 * sc, 31 * sc, 7 * sc, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = mixHexColor(darkBush, fogColor, vis.fogMix * 0.85);
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.ellipse(pt.x, pt.y - 9 * sc, 31 * sc, 13 * sc, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Contoured pruned mid-canopy & sunlit new tea-leaf flush tufts
  ctx.fillStyle = midBush;
  for (const [ox, oy, rx, ry] of [
    [-14, -14, 15, 10],
    [14, -14, 15, 10],
    [0, -17, 18, 11],
  ]) {
    ctx.beginPath();
    ctx.ellipse(pt.x + ox * sc, pt.y + oy * sc, rx * sc, ry * sc, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = mixHexColor(flushTop, fogColor, vis.fogMix * 0.85);
  for (const [ox, oy, rx, ry] of [
    [-11, -18, 10, 5.5],
    [3, -21, 12, 6],
    [15, -17, 9, 5],
  ]) {
    ctx.beginPath();
    ctx.ellipse(pt.x + ox * sc, pt.y + oy * sc, rx * sc, ry * sc, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLandmarkGate(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  lm: LandmarkEntity,
  relX: number,
  fogColor: string,
  roadScale: number,
  timeSec: number
): void {
  const vis = computeDepthVisibility(relX, 'scenery');
  if (vis.alpha <= 0.04) return;

  const spanHalfY = (lm.gateSpanHalfY ?? 1.72) * roadScale;
  const gateHeight = lm.gateHeight ?? 168;
  const leftBase = projectPoint(cam, relX, -spanHalfY, 0);
  const rightBase = projectPoint(cam, relX, spanHalfY, 0);
  const leftTop = projectPoint(cam, relX, -spanHalfY, gateHeight);
  const rightTop = projectPoint(cam, relX, spanHalfY, gateHeight);
  const sc = leftBase.scale;
  const lw = Math.max(1, 2.2 * sc);
  const ink = mixHexColor(PALETTE.ink, fogColor, vis.fogMix);
  const accent = mixHexColor(lm.accentColor, fogColor, vis.fogMix);
  const trim = mixHexColor(lm.secondaryColor ?? PALETTE.chalkWhite, fogColor, vis.fogMix);

  ctx.save();
  ctx.globalAlpha = vis.alpha;

  const pillarW = (lm.gateStyle === 'lalbagh_fort_gate' ? 18 : 14) * sc;
  for (const [b, t] of [
    [leftBase, leftTop],
    [rightBase, rightTop],
  ]) {
    drawPolygon(
      ctx,
      [
        { x: b.x - pillarW, y: b.y },
        { x: b.x + pillarW, y: b.y },
        { x: t.x + pillarW, y: t.y },
        { x: t.x - pillarW, y: t.y },
      ],
      accent,
      ink,
      lw
    );
    // Decorative trim strip along each gate pier
    ctx.fillStyle = trim;
    ctx.fillRect(t.x - pillarW * 0.7, t.y + 8 * sc, pillarW * 1.4, 5 * sc);
  }

  const beamH = 40 * sc;
  drawPolygon(
    ctx,
    [
      { x: leftTop.x - pillarW, y: leftTop.y + beamH * 0.3 },
      { x: rightTop.x + pillarW, y: rightTop.y + beamH * 0.3 },
      { x: rightTop.x + pillarW, y: rightTop.y - beamH * 0.7 },
      { x: leftTop.x - pillarW, y: leftTop.y - beamH * 0.7 },
    ],
    lm.triggered ? mixHexColor(PALETTE.marigoldGold, fogColor, vis.fogMix) : accent,
    ink,
    lw
  );

  const midX = (leftTop.x + rightTop.x) * 0.5;
  const midY = (leftTop.y + rightTop.y) * 0.5;

  if (lm.gateStyle === 'ahsan_manjil_palace') {
    // Ahsan Manjil Pink Palace: triangular portico pediment + iconic ribbed central dome
    drawPolygon(
      ctx,
      [
        { x: midX - 42 * sc, y: midY - beamH * 0.7 },
        { x: midX + 42 * sc, y: midY - beamH * 0.7 },
        { x: midX, y: midY - beamH * 0.7 - 22 * sc },
      ],
      trim,
      ink,
      lw
    );
    ctx.fillStyle = accent;
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(midX, midY - beamH * 0.7 - 20 * sc, 22 * sc, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ribbed dome finial spire
    ctx.beginPath();
    ctx.moveTo(midX, midY - beamH * 0.7 - 42 * sc);
    ctx.lineTo(midX, midY - beamH * 0.7 - 54 * sc);
    ctx.stroke();
  } else if (lm.gateStyle === 'lalbagh_fort_gate') {
    // Lalbagh Fort: Mughal crenellated merlons & central chhatri dome
    const spanW = rightTop.x - leftTop.x;
    const merlonCount = 7;
    for (let i = 0; i < merlonCount; i++) {
      const mx = leftTop.x + ((i + 0.5) / merlonCount) * spanW;
      ctx.fillStyle = accent;
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.fillRect(mx - 6 * sc, midY - beamH * 0.7 - 12 * sc, 12 * sc, 12 * sc);
      ctx.strokeRect(mx - 6 * sc, midY - beamH * 0.7 - 12 * sc, 12 * sc, 12 * sc);
    }
    // Mughal onion kiosk dome + sandstone arch inlay
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.arc(midX, midY - beamH * 0.7 - 12 * sc, 20 * sc, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (lm.archStyle === 'bridge') {
    // Sylhet Keane Bridge riveted steel X-truss arch + Ali Amjad's clock tower face & hands
    const archSpan = rightTop.x - leftTop.x;
    const archR = archSpan * 0.44;
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.5, 3 * sc);
    ctx.beginPath();
    ctx.arc(midX, midY - beamH * 0.35, archR, Math.PI, 0);
    ctx.stroke();

    // Truss verticals hanging from steel arch
    ctx.lineWidth = Math.max(1, 1.6 * sc);
    for (const frac of [-0.28, 0, 0.28]) {
      const vx = midX + archSpan * frac;
      const dy = Math.sqrt(Math.max(0, archR * archR - (vx - midX) * (vx - midX)));
      ctx.beginPath();
      ctx.moveTo(vx, midY - beamH * 0.35);
      ctx.lineTo(vx, midY - beamH * 0.35 - dy);
      ctx.stroke();
    }

    // Ali Amjad's Clock Tower pitched rooflet & dial with clock hands on right pier
    const cx = rightTop.x;
    const cy = rightTop.y - beamH * 1.15;
    drawPolygon(
      ctx,
      [
        { x: cx - 18 * sc, y: cy - 12 * sc },
        { x: cx + 18 * sc, y: cy - 12 * sc },
        { x: cx, y: cy - 28 * sc },
      ],
      accent,
      ink,
      lw
    );
    ctx.fillStyle = PALETTE.chalkWhite;
    ctx.beginPath();
    ctx.arc(cx, cy, 15 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1, 1.8 * sc);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy - 8 * sc);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 6 * sc, cy + 3 * sc);
    ctx.stroke();
  } else {
    ctx.fillStyle = trim;
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(midX, midY - beamH * 0.7, 24 * sc, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const wave = Math.sin(timeSec * 4) * 3 * sc;
  const beaconOffsetY =
    lm.gateStyle === 'ahsan_manjil_palace'
      ? 60 * sc
      : lm.gateStyle === 'lalbagh_fort_gate'
        ? 44 * sc
        : 30 * sc;
  ctx.fillStyle = lm.triggered ? PALETTE.emeraldGreen : PALETTE.marigoldGold;
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.arc(midX, midY - beamH * 0.7 - beaconOffsetY + wave, 8 * sc, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (sc > 0.2) {
    ctx.font = `800 ${Math.max(9, Math.round(14 * sc))}px "Bricolage Grotesque", "Shahid Tahmid Tamim", "Noto Sans Bengali", sans-serif`;
    ctx.fillStyle = PALETTE.chalkWhite;
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.5, 3 * sc);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = `${lm.nameBn} · ${lm.name.toUpperCase()}`;
    ctx.strokeText(label, midX, midY - beamH * 0.2);
    ctx.fillText(label, midX, midY - beamH * 0.2);
  }
  ctx.restore();
}

function drawRoadHazard(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  obs: ObstacleEntity,
  relX: number,
  fogColor: string,
  fogMix: number,
  alpha: number
): void {
  const pos = projectPoint(cam, relX, obs.lanePos ?? obs.lane, 0);
  const sc = pos.scale;
  const lw = Math.max(1, 2.2 * sc);
  const ink = mixHexColor(PALETTE.ink, fogColor, fogMix);

  ctx.save();
  ctx.globalAlpha = alpha;

  if (obs.kind === 'SPEED_BREAKER') {
    const w = 82 * sc;
    const h = 11 * sc;
    ctx.fillStyle = mixHexColor('#18181B', fogColor, fogMix * 0.6);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.fillRect(pos.x - w * 0.5, pos.y - h, w, h);
    ctx.fillStyle = mixHexColor('#FACC15', fogColor, fogMix * 0.6);
    for (let i = -2; i <= 2; i += 2) {
      ctx.fillRect(pos.x + i * 14 * sc - 7 * sc, pos.y - h, 14 * sc, h);
    }
    ctx.strokeRect(pos.x - w * 0.5, pos.y - h, w, h);
    ctx.restore();
    return;
  }

  if (obs.kind === 'ROADWORK_BARRICADE') {
    const w = 64 * sc;
    const h = 42 * sc;
    ctx.fillStyle = mixHexColor('#F97316', fogColor, fogMix * 0.6);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.fillRect(pos.x - w * 0.5, pos.y - h, w, 12 * sc);
    ctx.strokeRect(pos.x - w * 0.5, pos.y - h, w, 12 * sc);
    ctx.fillStyle = mixHexColor('#FAF5E8', fogColor, fogMix * 0.6);
    ctx.fillRect(pos.x - w * 0.28, pos.y - h, w * 0.22, 12 * sc);
    ctx.fillRect(pos.x + w * 0.14, pos.y - h, w * 0.22, 12 * sc);
    ctx.fillStyle = mixHexColor('#475569', fogColor, fogMix * 0.6);
    ctx.fillRect(pos.x - w * 0.42, pos.y - h + 12 * sc, 5 * sc, h - 12 * sc);
    ctx.fillRect(pos.x + w * 0.42 - 5 * sc, pos.y - h + 12 * sc, 5 * sc, h - 12 * sc);
    ctx.restore();
    return;
  }

  if (obs.kind === 'VENDING_CART') {
    const w = 68 * sc;
    const h = 46 * sc;
    ctx.fillStyle = mixHexColor('#8C6239', fogColor, fogMix * 0.6);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.fillRect(pos.x - w * 0.5, pos.y - h, w, 24 * sc);
    ctx.strokeRect(pos.x - w * 0.5, pos.y - h, w, 24 * sc);
    ctx.fillStyle = mixHexColor('#EF4444', fogColor, fogMix * 0.6);
    ctx.beginPath();
    ctx.arc(pos.x, pos.y - h - 16 * sc, 24 * sc, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (obs.kind === 'FALLEN_BRANCH') {
    const w = 60 * sc;
    ctx.strokeStyle = mixHexColor('#5C3A21', fogColor, fogMix * 0.6);
    ctx.lineWidth = Math.max(2, 6 * sc);
    ctx.beginPath();
    ctx.moveTo(pos.x - w * 0.5, pos.y - 4 * sc);
    ctx.lineTo(pos.x + w * 0.45, pos.y - 16 * sc);
    ctx.stroke();
    ctx.fillStyle = mixHexColor('#15803D', fogColor, fogMix * 0.6);
    ctx.beginPath();
    ctx.arc(pos.x + 12 * sc, pos.y - 18 * sc, 12 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (obs.kind === 'RAIN_PUDDLE') {
    // Organic multi-lobed rain puddle with muddy verge & soft sky reflection
    ctx.fillStyle = mixHexColor('#5D4933', fogColor, fogMix * 0.65);
    ctx.beginPath();
    ctx.moveTo(pos.x - 42 * sc, pos.y + 1 * sc);
    ctx.bezierCurveTo(pos.x - 36 * sc, pos.y - 14 * sc, pos.x - 6 * sc, pos.y - 16 * sc, pos.x + 14 * sc, pos.y - 12 * sc);
    ctx.bezierCurveTo(pos.x + 44 * sc, pos.y - 9 * sc, pos.x + 44 * sc, pos.y + 10 * sc, pos.x + 12 * sc, pos.y + 14 * sc);
    ctx.bezierCurveTo(pos.x - 16 * sc, pos.y + 16 * sc, pos.x - 44 * sc, pos.y + 11 * sc, pos.x - 42 * sc, pos.y + 1 * sc);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = mixHexColor('#5B9BB2', fogColor, fogMix * 0.65);
    ctx.strokeStyle = mixHexColor('#3B2F22', fogColor, fogMix * 0.65);
    ctx.lineWidth = lw * 0.85;
    ctx.beginPath();
    ctx.moveTo(pos.x - 36 * sc, pos.y + 1 * sc);
    ctx.bezierCurveTo(pos.x - 31 * sc, pos.y - 11 * sc, pos.x - 4 * sc, pos.y - 12 * sc, pos.x + 12 * sc, pos.y - 9 * sc);
    ctx.bezierCurveTo(pos.x + 37 * sc, pos.y - 6 * sc, pos.x + 37 * sc, pos.y + 8 * sc, pos.x + 10 * sc, pos.y + 11 * sc);
    ctx.bezierCurveTo(pos.x - 14 * sc, pos.y + 12 * sc, pos.x - 38 * sc, pos.y + 8 * sc, pos.x - 36 * sc, pos.y + 1 * sc);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(240, 249, 255, 0.82)';
    ctx.lineWidth = Math.max(0.8, 1.5 * sc);
    ctx.beginPath();
    ctx.moveTo(pos.x - 20 * sc, pos.y - 3 * sc);
    ctx.quadraticCurveTo(pos.x, pos.y - 7 * sc, pos.x + 16 * sc, pos.y - 2 * sc);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (obs.kind === 'WOOD_LOG') {
    // Fallen tree trunk & lashed green bamboo pole across the village path
    const logW = 56 * sc;
    const logH = 21 * sc;
    ctx.fillStyle = 'rgba(24, 24, 27, 0.28)';
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 3 * sc, logW * 0.6, 8 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rounded timber log body with bark grooves
    ctx.fillStyle = mixHexColor('#6F4427', fogColor, fogMix * 0.65);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.roundRect?.(pos.x - logW * 0.5, pos.y - logH, logW, logH, 5 * sc);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = mixHexColor('#4A2B16', fogColor, fogMix * 0.65);
    ctx.lineWidth = Math.max(0.7, 1.3 * sc);
    ctx.beginPath();
    ctx.moveTo(pos.x - logW * 0.34, pos.y - logH * 0.65);
    ctx.lineTo(pos.x + logW * 0.24, pos.y - logH * 0.65);
    ctx.moveTo(pos.x - logW * 0.18, pos.y - logH * 0.32);
    ctx.lineTo(pos.x + logW * 0.34, pos.y - logH * 0.32);
    ctx.stroke();

    // Cut wood grain end-ring
    ctx.fillStyle = mixHexColor('#C89B6E', fogColor, fogMix * 0.65);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw * 0.85;
    ctx.beginPath();
    ctx.ellipse(pos.x + logW * 0.48, pos.y - logH * 0.5, 5.5 * sc, logH * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Lashed bamboo pole resting on top
    ctx.fillStyle = mixHexColor('#65A30D', fogColor, fogMix * 0.65);
    ctx.beginPath();
    ctx.roundRect?.(pos.x - logW * 0.46, pos.y - logH - 7 * sc, logW * 0.92, 7 * sc, 3 * sc);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (obs.kind === 'POTHOLE') {
    // Jagged broken-asphalt cavity with inner shadow pool & radiating surface cracks
    ctx.fillStyle = mixHexColor('#3A3734', fogColor, fogMix * 0.6);
    ctx.strokeStyle = mixHexColor(PALETTE.curbBrick, fogColor, fogMix * 0.6);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(pos.x - 34 * sc, pos.y - 1 * sc);
    ctx.lineTo(pos.x - 18 * sc, pos.y - 12 * sc);
    ctx.lineTo(pos.x + 8 * sc, pos.y - 13 * sc);
    ctx.lineTo(pos.x + 35 * sc, pos.y - 4 * sc);
    ctx.lineTo(pos.x + 26 * sc, pos.y + 11 * sc);
    ctx.lineTo(pos.x - 12 * sc, pos.y + 13 * sc);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = mixHexColor('#111317', fogColor, fogMix * 0.6);
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 1 * sc, 24 * sc, 8 * sc, -0.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = mixHexColor(PALETTE.asphaltMid, fogColor, fogMix * 0.6);
    ctx.lineWidth = Math.max(0.8, 1.6 * sc);
    ctx.beginPath();
    ctx.moveTo(pos.x - 24 * sc, pos.y - 3 * sc);
    ctx.lineTo(pos.x - 42 * sc, pos.y - 9 * sc);
    ctx.moveTo(pos.x + 22 * sc, pos.y + 3 * sc);
    ctx.lineTo(pos.x + 40 * sc, pos.y + 9 * sc);
    ctx.moveTo(pos.x - 4 * sc, pos.y + 11 * sc);
    ctx.lineTo(pos.x - 12 * sc, pos.y + 18 * sc);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (obs.kind === 'OVERHEAD_BARRIER' || obs.kind === 'CONSTRUCTION_GANTRY') {
    const isBamboo = obs.kind === 'CONSTRUCTION_GANTRY';
    const postHalf = 36 * sc;
    const beamBottom = 64 * sc;
    const beamTop = 86 * sc;
    ctx.fillStyle = isBamboo ? mixHexColor('#9C7245', fogColor, fogMix * 0.6) : mixHexColor('#272A30', fogColor, fogMix * 0.6);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.fillRect(pos.x - postHalf - 3 * sc, pos.y - beamTop, 6 * sc, beamTop);
    ctx.strokeRect(pos.x - postHalf - 3 * sc, pos.y - beamTop, 6 * sc, beamTop);
    ctx.fillRect(pos.x + postHalf - 3 * sc, pos.y - beamTop, 6 * sc, beamTop);
    ctx.strokeRect(pos.x + postHalf - 3 * sc, pos.y - beamTop, 6 * sc, beamTop);

    ctx.fillStyle = isBamboo ? mixHexColor('#B7944B', fogColor, fogMix * 0.6) : mixHexColor('#F59E0B', fogColor, fogMix * 0.6);
    ctx.fillRect(pos.x - postHalf - 4 * sc, pos.y - beamTop, (postHalf + 4 * sc) * 2, beamTop - beamBottom);
    ctx.strokeRect(pos.x - postHalf - 4 * sc, pos.y - beamTop, (postHalf + 4 * sc) * 2, beamTop - beamBottom);

    ctx.fillStyle = mixHexColor('#DC2626', fogColor, fogMix * 0.6);
    ctx.fillRect(pos.x - 18 * sc, pos.y - beamTop - 8 * sc, 36 * sc, 10 * sc);
    ctx.restore();
    return;
  }

  // MANHOLE — Open street drain ring, shifted heavy iron slab & striped safety cone
  ctx.fillStyle = mixHexColor('#B48A3E', fogColor, fogMix * 0.6);
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y, 35 * sc, 15 * sc, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#09090B';
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y + 1 * sc, 25 * sc, 11 * sc, 0, 0, Math.PI * 2);
  ctx.fill();

  // Inner brick/concrete rim depth lip
  ctx.strokeStyle = mixHexColor('#475569', fogColor, fogMix * 0.6);
  ctx.lineWidth = Math.max(1, 2 * sc);
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y - 1 * sc, 25 * sc, 10 * sc, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  // Heavy cast-iron manhole cover resting beside opening
  ctx.fillStyle = mixHexColor('#475569', fogColor, fogMix * 0.6);
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw * 0.85;
  ctx.beginPath();
  ctx.ellipse(pos.x + 31 * sc, pos.y - 6 * sc, 15 * sc, 6.5 * sc, 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Striped roadside hazard cone with square base
  ctx.fillStyle = mixHexColor('#1E1B18', fogColor, fogMix * 0.6);
  ctx.fillRect(pos.x - 34 * sc, pos.y, 20 * sc, 5 * sc);
  drawPolygon(
    ctx,
    [
      { x: pos.x - 32 * sc, y: pos.y + 2 * sc },
      { x: pos.x - 16 * sc, y: pos.y + 2 * sc },
      { x: pos.x - 21 * sc, y: pos.y - 26 * sc },
      { x: pos.x - 27 * sc, y: pos.y - 26 * sc },
    ],
    mixHexColor(PALETTE.rickshawCrimson, fogColor, fogMix * 0.6),
    ink,
    lw
  );
  // White reflective band on cone
  drawPolygon(
    ctx,
    [
      { x: pos.x - 29 * sc, y: pos.y - 9 * sc },
      { x: pos.x - 19 * sc, y: pos.y - 9 * sc },
      { x: pos.x - 20 * sc, y: pos.y - 16 * sc },
      { x: pos.x - 28 * sc, y: pos.y - 16 * sc },
    ],
    PALETTE.chalkWhite,
    undefined,
    0
  );
  ctx.restore();
}
