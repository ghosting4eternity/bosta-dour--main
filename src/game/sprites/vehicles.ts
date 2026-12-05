import { PALETTE } from '../palette';
import { type PerspectiveCamera, mixHexColor, projectPoint } from '../perspective';
import type { MapId, ObstacleEntity } from '../types';

function drawPoly(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ x: number; y: number }>,
  fill: string,
  stroke?: string,
  lineWidth = 2
): void {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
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

function drawSpokedWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  ink: string,
  rimCol: string,
  spokeCount = 10,
  lw = 1.4
): void {
  // Rubber tire outer ring
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Inner metallic rim cavity
  ctx.fillStyle = 'rgba(245, 238, 219, 0.28)';
  ctx.strokeStyle = rimCol;
  ctx.lineWidth = Math.max(0.9, lw * 0.85);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Radial wire spokes
  ctx.strokeStyle = rimCol;
  ctx.lineWidth = Math.max(0.6, lw * 0.45);
  ctx.beginPath();
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * rx * 0.7, cy + Math.sin(a) * ry * 0.7);
  }
  ctx.stroke();

  // Center axle hub
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(1.2, rx * 0.22), Math.max(1.2, ry * 0.22), 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawTrafficVehicle(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  obs: ObstacleEntity,
  relX: number,
  mapId: MapId,
  fogColor: string,
  fogMix: number,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha;

  if (obs.kind === 'BUS') {
    drawBangladeshiBus(ctx, cam, obs, relX, mapId, fogColor, fogMix);
  } else if (obs.kind === 'TRUCK' || obs.kind === 'LEGUNA') {
    drawBangladeshiTruck(ctx, cam, obs, relX, fogColor, fogMix);
  } else if (obs.kind === 'CNG_TRAFFIC' || obs.kind === 'EASY_BIKE') {
    drawTrafficCng(ctx, cam, obs, relX, fogColor, fogMix);
  } else if (obs.kind === 'CAR') {
    drawTrafficCar(ctx, cam, obs, relX, fogColor, fogMix);
  } else if (obs.kind === 'MOTORCYCLE') {
    drawTrafficMotorcycle(ctx, cam, obs, relX, fogColor, fogMix);
  } else if (obs.kind === 'BICYCLE') {
    drawTrafficBicycle(ctx, cam, obs, relX, fogColor, fogMix);
  } else if (obs.kind === 'VAN_CART') {
    drawTrafficVanCart(ctx, cam, obs, relX, fogColor, fogMix);
  } else if (obs.kind === 'RICKSHAW_TRAFFIC') {
    drawTrafficRickshaw(ctx, cam, obs, relX, fogColor, fogMix);
  }

  ctx.restore();
}

function drawBangladeshiBus(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  obs: ObstacleEntity,
  relX: number,
  mapId: MapId,
  fogColor: string,
  fogMix: number
): void {
  const frontRelX = Math.max(0.35, relX - 0.65);
  const backRelX = Math.max(0.45, relX + 0.88);
  const halfW = 0.42;
  const busH = 104;

  const bFL = projectPoint(cam, frontRelX, obs.lane - halfW, 7);
  const bFR = projectPoint(cam, frontRelX, obs.lane + halfW, 7);
  const bBL = projectPoint(cam, backRelX, obs.lane - halfW, 7);
  const bBR = projectPoint(cam, backRelX, obs.lane + halfW, 7);

  const gFL = projectPoint(cam, frontRelX, obs.lane - halfW, 0);
  const gFR = projectPoint(cam, frontRelX, obs.lane + halfW, 0);
  const gBL = projectPoint(cam, backRelX, obs.lane - halfW, 0);
  const gBR = projectPoint(cam, backRelX, obs.lane + halfW, 0);

  const tFL = projectPoint(cam, frontRelX, obs.lane - halfW * 0.94, busH);
  const tFR = projectPoint(cam, frontRelX, obs.lane + halfW * 0.94, busH);
  const tBL = projectPoint(cam, backRelX, obs.lane - halfW * 0.94, busH);
  const tBR = projectPoint(cam, backRelX, obs.lane + halfW * 0.94, busH);

  const fsc = bFL.scale;
  const lw = Math.max(1, 2.0 * fsc);
  const ink = mixHexColor('#1E1B18', fogColor, fogMix);

  // Soft ground shadow
  drawPoly(ctx, [gFL, gFR, gBR, gBL], 'rgba(30, 27, 24, 0.34)');

  // Underbody rubber tires
  for (const ty of [-halfW * 0.78, halfW * 0.78]) {
    const tireF = projectPoint(cam, frontRelX + 0.14, obs.lane + ty, 8);
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.roundRect?.(tireF.x - 6.5 * fsc, tireF.y - 8 * fsc, 13 * fsc, 15 * fsc, 3 * fsc);
    if (!ctx.roundRect) {
      ctx.rect(tireF.x - 6.5 * fsc, tireF.y - 8 * fsc, 13 * fsc, 15 * fsc);
    }
    ctx.fill();
  }

  // Regional Dhaka / BRTC / Intercity colorways
  const variant = obs.variant ?? 0;
  const isBrtc = variant % 2 === 0;
  const frontCol = mixHexColor(isBrtc ? '#C8372D' : '#1E6B52', fogColor, fogMix);
  const sideCol = mixHexColor(isBrtc ? '#9E261E' : '#14513D', fogColor, fogMix);
  const stripeGold = mixHexColor('#E2B43B', fogColor, fogMix);
  const stripeCream = mixHexColor('#F5EEDB', fogColor, fogMix);
  const glassCol = mixHexColor('#9AC7D8', fogColor, fogMix * 0.75);

  // Visible perspective flank with recessed passenger window bays & vertical pillars
  const showRightFlank = obs.lane <= 0;
  const flankY = showRightFlank ? halfW : -halfW;
  const flankTopY = showRightFlank ? halfW * 0.94 : -halfW * 0.94;
  if (showRightFlank) {
    drawPoly(ctx, [bFR, bBR, tBR, tFR], sideCol, ink, lw);
  } else {
    drawPoly(ctx, [bFL, bBL, tBL, tFL], sideCol, ink, lw);
  }

  // Side livery stripe along flank
  const sF0 = projectPoint(cam, frontRelX, flankY, 34);
  const sB0 = projectPoint(cam, backRelX, flankY, 34);
  const sF1 = projectPoint(cam, frontRelX, flankY, 44);
  const sB1 = projectPoint(cam, backRelX, flankY, 44);
  drawPoly(ctx, [sF0, sB0, sB1, sF1], stripeCream, ink, lw * 0.55);

  // Side passenger window bays along the visible flank
  const winCount = 3;
  for (let wi = 0; wi < winCount; wi++) {
    const wf0 = frontRelX + 0.14 + (wi / winCount) * (backRelX - frontRelX - 0.24);
    const wf1 = wf0 + (backRelX - frontRelX - 0.24) / winCount - 0.08;
    const wyBot = flankY + (flankTopY - flankY) * 0.52;
    const wyTop = flankY + (flankTopY - flankY) * 0.84;
    const p0 = projectPoint(cam, wf0, wyBot, 52);
    const p1 = projectPoint(cam, wf1, wyBot, 52);
    const p2 = projectPoint(cam, wf1, wyTop, 84);
    const p3 = projectPoint(cam, wf0, wyTop, 84);
    drawPoly(ctx, [p0, p1, p2, p3], glassCol, ink, lw * 0.55);
  }

  // Curved cream bus roof + luggage carrier rails
  drawPoly(ctx, [tFL, tFR, tBR, tBL], stripeCream, ink, lw);
  const railL0 = projectPoint(cam, frontRelX + 0.2, obs.lane - halfW * 0.72, busH + 4);
  const railL1 = projectPoint(cam, backRelX - 0.15, obs.lane - halfW * 0.72, busH + 4);
  const railR0 = projectPoint(cam, frontRelX + 0.2, obs.lane + halfW * 0.72, busH + 4);
  const railR1 = projectPoint(cam, backRelX - 0.15, obs.lane + halfW * 0.72, busH + 4);
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(0.8, 1.4 * fsc);
  ctx.beginPath();
  ctx.moveTo(railL0.x, railL0.y);
  ctx.lineTo(railL1.x, railL1.y);
  ctx.moveTo(railR0.x, railR0.y);
  ctx.lineTo(railR1.x, railR1.y);
  ctx.stroke();

  // Front bus face
  drawPoly(ctx, [bFL, bFR, tFR, tFL], frontCol, ink, lw);

  // Cream & marigold Dhaka livery bands on nose
  const mFL = projectPoint(cam, frontRelX, obs.lane - halfW, 24);
  const mFR = projectPoint(cam, frontRelX, obs.lane + halfW, 24);
  const cFL = projectPoint(cam, frontRelX, obs.lane - halfW, 38);
  const cFR = projectPoint(cam, frontRelX, obs.lane + halfW, 38);
  drawPoly(ctx, [mFL, mFR, cFR, cFL], stripeCream, ink, lw * 0.65);

  const gBFL = projectPoint(cam, frontRelX, obs.lane - halfW, 38);
  const gBFR = projectPoint(cam, frontRelX, obs.lane + halfW, 38);
  const gTFL = projectPoint(cam, frontRelX, obs.lane - halfW * 0.98, 45);
  const gTFR = projectPoint(cam, frontRelX, obs.lane + halfW * 0.98, 45);
  drawPoly(ctx, [gBFL, gBFR, gTFR, gTFL], stripeGold, ink, lw * 0.55);

  // Split panoramic windshield with sun-visor strip, rubber gaskets & wiper blades
  const wBL = projectPoint(cam, frontRelX, obs.lane - halfW * 0.84, 48);
  const wBR = projectPoint(cam, frontRelX, obs.lane + halfW * 0.84, 48);
  const wTL = projectPoint(cam, frontRelX, obs.lane - halfW * 0.8, 82);
  const wTR = projectPoint(cam, frontRelX, obs.lane + halfW * 0.8, 82);
  drawPoly(ctx, [wBL, wBR, wTR, wTL], glassCol, ink, lw * 0.9);

  // Top green-tinted sunstrip + glass diagonal glare
  const vBL = projectPoint(cam, frontRelX, obs.lane - halfW * 0.82, 74);
  const vBR = projectPoint(cam, frontRelX, obs.lane + halfW * 0.82, 74);
  drawPoly(ctx, [vBL, vBR, wTR, wTL], 'rgba(23, 78, 59, 0.34)');

  ctx.strokeStyle = 'rgba(255, 253, 247, 0.45)';
  ctx.lineWidth = Math.max(1, 2.2 * fsc);
  ctx.beginPath();
  ctx.moveTo(wBL.x + (wBR.x - wBL.x) * 0.16, wBL.y - 3 * fsc);
  ctx.lineTo(wTL.x + (wTR.x - wTL.x) * 0.36, wTL.y + 4 * fsc);
  ctx.stroke();

  // Center mullion + windshield wipers
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw * 0.85;
  ctx.beginPath();
  ctx.moveTo((wBL.x + wBR.x) * 0.5, wBL.y);
  ctx.lineTo((wTL.x + wTR.x) * 0.5, wTL.y);
  // Wipers
  ctx.moveTo(wBL.x + (wBR.x - wBL.x) * 0.25, wBL.y);
  ctx.lineTo(wBL.x + (wBR.x - wBL.x) * 0.15, wBL.y - 12 * fsc);
  ctx.moveTo(wBL.x + (wBR.x - wBL.x) * 0.72, wBL.y);
  ctx.lineTo(wBL.x + (wBR.x - wBL.x) * 0.62, wBL.y - 12 * fsc);
  ctx.stroke();

  // Heavy wraparound steel bumper & slatted radiator grille
  const bmpL = projectPoint(cam, frontRelX, obs.lane - halfW * 1.03, 5);
  const bmpR = projectPoint(cam, frontRelX, obs.lane + halfW * 1.03, 12);
  ctx.fillStyle = mixHexColor('#2B2D32', fogColor, fogMix);
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw * 0.75;
  ctx.fillRect(bmpL.x, bmpR.y, bmpR.x - bmpL.x, bmpL.y - bmpR.y);
  ctx.strokeRect(bmpL.x, bmpR.y, bmpR.x - bmpL.x, bmpL.y - bmpR.y);

  const grL = projectPoint(cam, frontRelX, obs.lane - 0.18, 13);
  const grR = projectPoint(cam, frontRelX, obs.lane + 0.18, 22);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(grL.x, grR.y, grR.x - grL.x, grL.y - grR.y);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = Math.max(0.6, 0.9 * fsc);
  for (const frac of [0.33, 0.66]) {
    const sy = grR.y + (grL.y - grR.y) * frac;
    ctx.beginPath();
    ctx.moveTo(grL.x + 2 * fsc, sy);
    ctx.lineTo(grR.x - 2 * fsc, sy);
    ctx.stroke();
  }

  // Twin dual-bulb headlights & corner amber indicators
  for (const hy of [-0.3, 0.3]) {
    const hl = projectPoint(cam, frontRelX, obs.lane + hy, 17);
    ctx.fillStyle = '#FEF3C7';
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw * 0.7;
    ctx.beginPath();
    ctx.arc(hl.x, hl.y, Math.max(2, 4.8 * fsc), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const ind = projectPoint(cam, frontRelX, obs.lane + (hy < 0 ? -0.37 : 0.37), 22);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(ind.x - 2 * fsc, ind.y - 2 * fsc, 4 * fsc, 4 * fsc);
  }

  // Destination marquee plate
  if (fsc > 0.25) {
    const signPt = projectPoint(cam, frontRelX, obs.lane, 93);
    const label =
      mapId === 'chattogram'
        ? isBrtc
          ? 'বিআরটিসি · বন্দর'
          : 'নিউ মার্কেট'
        : mapId === 'sylhet'
          ? 'সুরমা · সিলেট'
          : isBrtc
            ? 'বিআরটিসি · মিরপুর'
            : 'মতিঝিল · সদরঘাট';
    const sw = 60 * fsc;
    const sh = 14 * fsc;
    ctx.fillStyle = mixHexColor('#1E3148', fogColor, fogMix);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw * 0.6;
    ctx.fillRect(signPt.x - sw * 0.5, signPt.y - sh * 0.5, sw, sh);
    ctx.strokeRect(signPt.x - sw * 0.5, signPt.y - sh * 0.5, sw, sh);
    ctx.fillStyle = PALETTE.chalkWhite;
    ctx.font = `700 ${Math.max(6.5, Math.round(9 * fsc))}px "Noto Sans Bengali", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, signPt.x, signPt.y + 0.5, sw - 4 * fsc);
  }
}

function drawBangladeshiTruck(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  obs: ObstacleEntity,
  relX: number,
  fogColor: string,
  fogMix: number
): void {
  // Traditional custom coach-built Bangladeshi timber-slat cargo truck (মায়ের দোয়া)
  const frontRelX = Math.max(0.35, relX - 0.58);
  const cabBackX = frontRelX + 0.38;
  const backRelX = Math.max(0.45, relX + 0.84);
  const halfW = 0.4;
  const cabH = 74;
  const cargoH = 104;

  const gFL = projectPoint(cam, frontRelX, obs.lane - halfW, 0);
  const gFR = projectPoint(cam, frontRelX, obs.lane + halfW, 0);
  const gBL = projectPoint(cam, backRelX, obs.lane - halfW, 0);
  const gBR = projectPoint(cam, backRelX, obs.lane + halfW, 0);

  const bFL = projectPoint(cam, frontRelX, obs.lane - halfW, 7);
  const bFR = projectPoint(cam, frontRelX, obs.lane + halfW, 7);
  const bML = projectPoint(cam, cabBackX, obs.lane - halfW, 7);
  const bMR = projectPoint(cam, cabBackX, obs.lane + halfW, 7);
  const bBL = projectPoint(cam, backRelX, obs.lane - halfW, 7);
  const bBR = projectPoint(cam, backRelX, obs.lane + halfW, 7);

  const cFL = projectPoint(cam, frontRelX, obs.lane - halfW * 0.94, cabH);
  const cFR = projectPoint(cam, frontRelX, obs.lane + halfW * 0.94, cabH);
  const tML = projectPoint(cam, cabBackX, obs.lane - halfW, cargoH);
  const tMR = projectPoint(cam, cabBackX, obs.lane + halfW, cargoH);
  const tBL = projectPoint(cam, backRelX, obs.lane - halfW, cargoH);
  const tBR = projectPoint(cam, backRelX, obs.lane + halfW, cargoH);

  const fsc = bFL.scale;
  const lw = Math.max(1, 2.0 * fsc);
  const ink = mixHexColor('#1E1B18', fogColor, fogMix);

  drawPoly(ctx, [gFL, gFR, gBR, gBL], 'rgba(30, 27, 24, 0.34)');

  // Front tires + mudflaps
  for (const ty of [-halfW * 0.78, halfW * 0.78]) {
    const tire = projectPoint(cam, frontRelX + 0.14, obs.lane + ty, 8);
    ctx.fillStyle = ink;
    ctx.fillRect(tire.x - 6 * fsc, tire.y - 7 * fsc, 12 * fsc, 14 * fsc);
  }

  // Painted wooden cargo body peeking over and beside the cab
  const cargoBlue = mixHexColor('#1E40AF', fogColor, fogMix);
  const cargoWood = mixHexColor('#92400E', fogColor, fogMix);
  drawPoly(ctx, [cFL, cFR, tMR, tML], cargoBlue, ink, lw);

  const showRightFlank = obs.lane <= 0;
  if (showRightFlank) {
    drawPoly(ctx, [bMR, bBR, tBR, tMR], cargoWood, ink, lw);
  } else {
    drawPoly(ctx, [bML, bBL, tBL, tML], cargoWood, ink, lw);
  }

  // Horizontal timber slat ribs & painted folk diamond stripe on cargo flank
  const flankY = showRightFlank ? halfW : -halfW;
  for (const zSlat of [34, 52, 70, 88]) {
    const p0 = projectPoint(cam, cabBackX, flankY, zSlat);
    const p1 = projectPoint(cam, backRelX, flankY, zSlat);
    ctx.strokeStyle = zSlat === 52 ? mixHexColor('#E2B43B', fogColor, fogMix) : ink;
    ctx.lineWidth = Math.max(0.8, (zSlat === 52 ? 2.4 : 1.1) * fsc);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }

  // Folk-art lotus/eye painted motif on upper cargo face
  const artC = projectPoint(cam, cabBackX, obs.lane, 90);
  if (fsc > 0.24) {
    ctx.fillStyle = mixHexColor('#E2B43B', fogColor, fogMix);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw * 0.65;
    ctx.fillRect(artC.x - 30 * fsc, artC.y - 7 * fsc, 60 * fsc, 14 * fsc);
    ctx.strokeRect(artC.x - 30 * fsc, artC.y - 7 * fsc, 60 * fsc, 14 * fsc);
  }

  // Ornate marigold & crimson Bedford/Tata truck cab
  drawPoly(ctx, [bFL, bFR, cFR, cFL], mixHexColor('#E2B43B', fogColor, fogMix), ink, lw);
  const hoodL = projectPoint(cam, frontRelX, obs.lane - halfW * 0.96, 36);
  const hoodR = projectPoint(cam, frontRelX, obs.lane + halfW * 0.96, 36);
  drawPoly(ctx, [bFL, bFR, hoodR, hoodL], mixHexColor('#B5332A', fogColor, fogMix), ink, lw * 0.85);

  // Split cab windshield + sun visor
  const wBL = projectPoint(cam, frontRelX, obs.lane - halfW * 0.8, 40);
  const wBR = projectPoint(cam, frontRelX, obs.lane + halfW * 0.8, 40);
  const wTL = projectPoint(cam, frontRelX, obs.lane - halfW * 0.76, 66);
  const wTR = projectPoint(cam, frontRelX, obs.lane + halfW * 0.76, 66);
  drawPoly(ctx, [wBL, wBR, wTR, wTL], mixHexColor('#A7D2E4', fogColor, fogMix * 0.75), ink, lw * 0.8);
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw * 0.8;
  ctx.beginPath();
  ctx.moveTo((wBL.x + wBR.x) * 0.5, wBL.y);
  ctx.lineTo((wTL.x + wTR.x) * 0.5, wTL.y);
  ctx.stroke();

  // Slatted radiator grille & painted steel bumper with corner marker tassels
  const grL = projectPoint(cam, frontRelX, obs.lane - 0.19, 14);
  const grR = projectPoint(cam, frontRelX, obs.lane + 0.19, 30);
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw * 0.7;
  ctx.fillRect(grL.x, grR.y, grR.x - grL.x, grL.y - grR.y);
  ctx.strokeRect(grL.x, grR.y, grR.x - grL.x, grL.y - grR.y);

  const bmpL = projectPoint(cam, frontRelX, obs.lane - halfW * 1.04, 5);
  const bmpR = projectPoint(cam, frontRelX, obs.lane + halfW * 1.04, 12);
  ctx.fillStyle = mixHexColor('#174E3B', fogColor, fogMix);
  ctx.fillRect(bmpL.x, bmpR.y, bmpR.x - bmpL.x, bmpL.y - bmpR.y);
  ctx.strokeRect(bmpL.x, bmpR.y, bmpR.x - bmpL.x, bmpL.y - bmpR.y);

  // Twin headlights + dangling crimson tassels on bumper corners
  for (const hy of [-0.28, 0.28]) {
    const hl = projectPoint(cam, frontRelX, obs.lane + hy, 20);
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw * 0.7;
    ctx.beginPath();
    ctx.arc(hl.x, hl.y, Math.max(2, 4.6 * fsc), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const tas = projectPoint(cam, frontRelX, obs.lane + (hy < 0 ? -halfW : halfW), 5);
    ctx.fillStyle = PALETTE.rickshawCrimson;
    ctx.beginPath();
    ctx.moveTo(tas.x, tas.y);
    ctx.lineTo(tas.x - 3 * fsc, tas.y + 8 * fsc);
    ctx.lineTo(tas.x + 3 * fsc, tas.y + 8 * fsc);
    ctx.closePath();
    ctx.fill();
  }

  if (fsc > 0.26) {
    const bannerPt = projectPoint(cam, cabBackX, obs.lane, 90);
    ctx.fillStyle = ink;
    ctx.font = `800 ${Math.max(7, Math.round(9.5 * fsc))}px "Noto Sans Bengali", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('মায়ের দোয়া', bannerPt.x, bannerPt.y + 0.5);
  }
}

function drawTrafficCng(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  obs: ObstacleEntity,
  relX: number,
  fogColor: string,
  fogMix: number
): void {
  // True 3D-foreshortened Dhaka green CNG auto-rickshaw (Bajaj RE / TVS King)
  const frontRelX = Math.max(0.35, relX - 0.36);
  const cabinRelX = frontRelX + 0.34;
  const backRelX = frontRelX + 0.74;
  const halfW = 0.33;

  const fPt = projectPoint(cam, frontRelX, obs.lane, 0);
  const bL = projectPoint(cam, cabinRelX, obs.lane - halfW, 0);
  const bR = projectPoint(cam, cabinRelX, obs.lane + halfW, 0);
  const rBL = projectPoint(cam, backRelX, obs.lane - halfW, 0);
  const rBR = projectPoint(cam, backRelX, obs.lane + halfW, 0);

  const sc = fPt.scale * 1.12;
  const lw = Math.max(1, 1.8 * sc);
  const ink = mixHexColor('#1E1B18', fogColor, fogMix);
  const greenBody = mixHexColor('#0F7A52', fogColor, fogMix);
  const greenDark = mixHexColor('#0B5B3D', fogColor, fogMix);
  const roofBlack = mixHexColor('#272320', fogColor, fogMix);
  const goldStrip = mixHexColor('#E2B43B', fogColor, fogMix);

  // Ground shadow under 3-point stance
  drawPoly(
    ctx,
    [
      { x: fPt.x - 10 * sc, y: fPt.y + 2 * sc },
      { x: fPt.x + 10 * sc, y: fPt.y + 2 * sc },
      { x: rBR.x + 2 * sc, y: rBR.y + 3 * sc },
      { x: rBL.x - 2 * sc, y: rBL.y + 3 * sc },
    ],
    'rgba(30, 27, 24, 0.3)'
  );

  // Rear wheels peeking under wheel arches + central front wheel
  for (const rPt of [bL, bR]) {
    drawSpokedWheel(ctx, rPt.x, rPt.y - 6 * sc, 5 * sc, 7.5 * sc, ink, '#CBD5E1', 6, lw * 0.75);
  }
  drawSpokedWheel(ctx, fPt.x, fPt.y - 6 * sc, 4.8 * sc, 7.2 * sc, ink, '#CBD5E1', 6, lw * 0.75);

  // Side perspective cabin wall (shows passenger door rail + green wire-mesh security cage!)
  const showRightSide = obs.lane <= 0;
  const cMidFL = projectPoint(cam, cabinRelX, obs.lane - halfW, 38);
  const cMidFR = projectPoint(cam, cabinRelX, obs.lane + halfW, 38);
  const cTopFL = projectPoint(cam, cabinRelX, obs.lane - halfW * 0.85, 68);
  const cTopFR = projectPoint(cam, cabinRelX, obs.lane + halfW * 0.85, 68);
  const rTopBL = projectPoint(cam, backRelX, obs.lane - halfW * 0.85, 68);
  const rTopBR = projectPoint(cam, backRelX, obs.lane + halfW * 0.85, 68);
  const rMidBL = projectPoint(cam, backRelX, obs.lane - halfW, 38);
  const rMidBR = projectPoint(cam, backRelX, obs.lane + halfW, 38);

  if (showRightSide) {
    drawPoly(ctx, [bR, rBR, rMidBR, cMidFR], greenDark, ink, lw);
    drawPoly(ctx, [cMidFR, rMidBR, rTopBR, cTopFR], 'rgba(30, 41, 59, 0.45)', ink, lw * 0.8);
    // Green security cage bars along passenger bay
    ctx.strokeStyle = greenBody;
    ctx.lineWidth = Math.max(0.8, 1.4 * sc);
    ctx.beginPath();
    for (const f of [0.35, 0.68]) {
      const mx = cMidFR.x + (rMidBR.x - cMidFR.x) * f;
      const my = cMidFR.y + (rMidBR.y - cMidFR.y) * f;
      const tx = cTopFR.x + (rTopBR.x - cTopFR.x) * f;
      const ty = cTopFR.y + (rTopBR.y - cTopFR.y) * f;
      ctx.moveTo(mx, my);
      ctx.lineTo(tx, ty);
    }
    ctx.stroke();
  } else {
    drawPoly(ctx, [bL, rBL, rMidBL, cMidFL], greenDark, ink, lw);
    drawPoly(ctx, [cMidFL, rMidBL, rTopBL, cTopFL], 'rgba(30, 41, 59, 0.45)', ink, lw * 0.8);
    ctx.strokeStyle = greenBody;
    ctx.lineWidth = Math.max(0.8, 1.4 * sc);
    ctx.beginPath();
    for (const f of [0.35, 0.68]) {
      const mx = cMidFL.x + (rMidBL.x - cMidFL.x) * f;
      const my = cMidFL.y + (rMidBL.y - cMidFL.y) * f;
      const tx = cTopFL.x + (rTopBL.x - cTopFL.x) * f;
      const ty = cTopFL.y + (rTopBL.y - cTopFL.y) * f;
      ctx.moveTo(mx, my);
      ctx.lineTo(tx, ty);
    }
    ctx.stroke();
  }

  // Folded black canvas roof hood
  const roofPeakF = projectPoint(cam, frontRelX + 0.16, obs.lane, 72);
  drawPoly(ctx, [cTopFL, roofPeakF, cTopFR, rTopBR, rTopBL], roofBlack, ink, lw);

  // Tapered front nose fairing + flared mudguard over front wheel
  const noseL = projectPoint(cam, frontRelX + 0.08, obs.lane - halfW * 0.72, 34);
  const noseR = projectPoint(cam, frontRelX + 0.08, obs.lane + halfW * 0.72, 34);
  const noseLowL = projectPoint(cam, frontRelX, obs.lane - halfW * 0.68, 12);
  const noseLowR = projectPoint(cam, frontRelX, obs.lane + halfW * 0.68, 12);
  drawPoly(ctx, [noseLowL, noseLowR, noseR, noseL], greenBody, ink, lw);

  // Yellow Dhaka CNG meter/registration stripe across front cowl
  const stripL = projectPoint(cam, frontRelX + 0.04, obs.lane - halfW * 0.68, 22);
  const stripR = projectPoint(cam, frontRelX + 0.04, obs.lane + halfW * 0.68, 22);
  const stripTL = projectPoint(cam, frontRelX + 0.06, obs.lane - halfW * 0.7, 29);
  const stripTR = projectPoint(cam, frontRelX + 0.06, obs.lane + halfW * 0.7, 29);
  drawPoly(ctx, [stripL, stripR, stripTR, stripTL], goldStrip, ink, lw * 0.65);

  // Curved laminated front windshield + wiper + driver silhouette inside
  const wTL = projectPoint(cam, frontRelX + 0.2, obs.lane - halfW * 0.66, 63);
  const wTR = projectPoint(cam, frontRelX + 0.2, obs.lane + halfW * 0.66, 63);
  drawPoly(ctx, [noseL, noseR, wTR, wTL], mixHexColor('#BAE6FD', fogColor, fogMix * 0.75), ink, lw * 0.85);

  // Driver head & handlebars visible inside windshield
  const drvX = (noseL.x + noseR.x) * 0.5;
  const drvY = (noseL.y + wTL.y) * 0.55;
  ctx.fillStyle = 'rgba(30, 27, 24, 0.55)';
  ctx.beginPath();
  ctx.arc(drvX, drvY - 4 * sc, 5.2 * sc, 0, Math.PI * 2);
  ctx.fill();
  // Single wiper arm
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(0.8, 1.3 * sc);
  ctx.beginPath();
  ctx.moveTo(drvX, noseL.y);
  ctx.lineTo(drvX - 7 * sc, noseL.y - 12 * sc);
  ctx.stroke();

  // Twin side mirrors sticking out on stalks
  for (const sideS of [-1, 1]) {
    const baseM = sideS < 0 ? noseL : noseR;
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.8, 1.4 * sc);
    ctx.beginPath();
    ctx.moveTo(baseM.x, baseM.y - 4 * sc);
    ctx.lineTo(baseM.x + sideS * 6 * sc, baseM.y - 10 * sc);
    ctx.stroke();
    ctx.fillStyle = roofBlack;
    ctx.fillRect(baseM.x + sideS * 6 * sc - 2 * sc, baseM.y - 12 * sc, 4 * sc, 4 * sc);
  }

  // Front wraparound tubular bumper & round single headlamp
  const bmpPt = projectPoint(cam, frontRelX, obs.lane, 9);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = Math.max(1.4, 2.8 * sc);
  ctx.beginPath();
  ctx.moveTo(noseLowL.x - 2 * sc, bmpPt.y);
  ctx.lineTo(noseLowR.x + 2 * sc, bmpPt.y);
  ctx.stroke();

  const hlPt = projectPoint(cam, frontRelX, obs.lane, 17);
  ctx.fillStyle = '#FEF08A';
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw * 0.7;
  ctx.beginPath();
  ctx.arc(hlPt.x, hlPt.y, Math.max(2, 4.2 * sc), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawTrafficCar(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  obs: ObstacleEntity,
  relX: number,
  fogColor: string,
  fogMix: number
): void {
  const frontRelX = Math.max(0.35, relX - 0.45);
  const hoodBackX = frontRelX + 0.28;
  const backRelX = Math.max(0.45, relX + 0.62);
  const halfW = 0.35;

  const gFL = projectPoint(cam, frontRelX, obs.lane - halfW, 0);
  const gFR = projectPoint(cam, frontRelX, obs.lane + halfW, 0);
  const gBL = projectPoint(cam, backRelX, obs.lane - halfW, 0);
  const gBR = projectPoint(cam, backRelX, obs.lane + halfW, 0);

  const bFL = projectPoint(cam, frontRelX, obs.lane - halfW, 6);
  const bFR = projectPoint(cam, frontRelX, obs.lane + halfW, 6);
  const hFL = projectPoint(cam, frontRelX, obs.lane - halfW * 0.94, 30);
  const hFR = projectPoint(cam, frontRelX, obs.lane + halfW * 0.94, 30);
  const hBL = projectPoint(cam, hoodBackX, obs.lane - halfW * 0.92, 34);
  const hBR = projectPoint(cam, hoodBackX, obs.lane + halfW * 0.92, 34);
  const rTL = projectPoint(cam, backRelX - 0.14, obs.lane - halfW * 0.74, 58);
  const rTR = projectPoint(cam, backRelX - 0.14, obs.lane + halfW * 0.74, 58);

  const sc = bFL.scale;
  const lw = Math.max(1, 1.9 * sc);
  const ink = mixHexColor('#1E1B18', fogColor, fogMix);
  const carColors = ['#F1F5F9', '#CBD5E1', '#60A5FA', '#E6DEC8'];
  const bodyCol = mixHexColor(carColors[(obs.variant ?? 0) % carColors.length], fogColor, fogMix);
  const sideCol = mixHexColor('#94A3B8', fogColor, fogMix);

  drawPoly(ctx, [gFL, gFR, gBR, gBL], 'rgba(30, 27, 24, 0.3)');

  // Side fender/doors when offset from center lane
  const bML = projectPoint(cam, backRelX, obs.lane - halfW, 6);
  const bMR = projectPoint(cam, backRelX, obs.lane + halfW, 6);
  const sTL = projectPoint(cam, backRelX, obs.lane - halfW * 0.92, 34);
  const sTR = projectPoint(cam, backRelX, obs.lane + halfW * 0.92, 34);
  if (obs.lane <= 0) {
    drawPoly(ctx, [bFR, bMR, sTR, hFR], sideCol, ink, lw);
  } else {
    drawPoly(ctx, [bFL, bML, sTL, hFL], sideCol, ink, lw);
  }

  // Front bumper, hood & windshield
  drawPoly(ctx, [bFL, bFR, hFR, hFL], bodyCol, ink, lw);
  drawPoly(ctx, [hFL, hFR, hBR, hBL], bodyCol, ink, lw * 0.85);
  drawPoly(ctx, [hBL, hBR, rTR, rTL], mixHexColor('#334155', fogColor, fogMix * 0.7), ink, lw * 0.85);

  // Slatted front grille + license plate
  const grL = projectPoint(cam, frontRelX, obs.lane - 0.14, 14);
  const grR = projectPoint(cam, frontRelX, obs.lane + 0.14, 24);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(grL.x, grR.y, grR.x - grL.x, grL.y - grR.y);
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw * 0.6;
  ctx.strokeRect(grL.x, grR.y, grR.x - grL.x, grL.y - grR.y);

  for (const hy of [-0.24, 0.24]) {
    const hl = projectPoint(cam, frontRelX, obs.lane + hy, 20);
    ctx.fillStyle = '#FEF9C3';
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw * 0.7;
    ctx.beginPath();
    ctx.ellipse(hl.x, hl.y, 5.2 * sc, 3.2 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawTrafficMotorcycle(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  obs: ObstacleEntity,
  relX: number,
  fogColor: string,
  fogMix: number
): void {
  const pt = projectPoint(cam, Math.max(0.35, relX - 0.24), obs.lane, 0);
  const sc = pt.scale * 1.16;
  const lw = Math.max(1, 1.8 * sc);
  const ink = mixHexColor('#1E1B18', fogColor, fogMix);

  ctx.fillStyle = 'rgba(30, 27, 24, 0.3)';
  ctx.beginPath();
  ctx.ellipse(pt.x, pt.y + 2 * sc, 13 * sc, 5 * sc, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(pt.x, pt.y);

  // Front mudguard & alloy tire
  drawSpokedWheel(ctx, 0, -10 * sc, 4.2 * sc, 10.5 * sc, ink, '#CBD5E1', 6, lw * 0.75);

  // Telescopic front forks
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = Math.max(1.2, 2.4 * sc);
  ctx.beginPath();
  ctx.moveTo(-4 * sc, -10 * sc);
  ctx.lineTo(-4 * sc, -34 * sc);
  ctx.moveTo(4 * sc, -10 * sc);
  ctx.lineTo(4 * sc, -34 * sc);
  ctx.stroke();

  // Contoured fuel tank & front headlamp cowl
  const tankCol = mixHexColor((obs.variant ?? 0) % 2 === 0 ? '#B5332A' : '#1E3148', fogColor, fogMix);
  drawPoly(
    ctx,
    [
      { x: -10 * sc, y: -25 * sc },
      { x: 10 * sc, y: -25 * sc },
      { x: 12 * sc, y: -38 * sc },
      { x: -12 * sc, y: -38 * sc },
    ],
    tankCol,
    ink,
    lw
  );

  // Wide commuter handlebars + twin wing mirrors
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1.4, 2.6 * sc);
  ctx.beginPath();
  ctx.moveTo(-17 * sc, -42 * sc);
  ctx.lineTo(17 * sc, -42 * sc);
  // Mirror stalks
  ctx.moveTo(-11 * sc, -42 * sc);
  ctx.lineTo(-14 * sc, -48 * sc);
  ctx.moveTo(11 * sc, -42 * sc);
  ctx.lineTo(14 * sc, -48 * sc);
  ctx.stroke();

  // Headlight lens
  ctx.fillStyle = '#FEF08A';
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw * 0.75;
  ctx.beginPath();
  ctx.arc(0, -33 * sc, 4.5 * sc, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rider's splayed knees straddling tank + contoured jacket + helmet with dark visor
  ctx.fillStyle = mixHexColor('#334155', fogColor, fogMix);
  ctx.beginPath();
  ctx.ellipse(-10 * sc, -27 * sc, 4.2 * sc, 7 * sc, 0.25, 0, Math.PI * 2);
  ctx.ellipse(10 * sc, -27 * sc, 4.2 * sc, 7 * sc, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Torso with rounded shoulders
  ctx.fillStyle = mixHexColor('#1E293B', fogColor, fogMix);
  ctx.beginPath();
  ctx.moveTo(-9 * sc, -38 * sc);
  ctx.quadraticCurveTo(-13 * sc, -54 * sc, -7 * sc, -59 * sc);
  ctx.lineTo(7 * sc, -59 * sc);
  ctx.quadraticCurveTo(13 * sc, -54 * sc, 9 * sc, -38 * sc);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Helmet + visor
  ctx.fillStyle = mixHexColor('#E2B43B', fogColor, fogMix);
  ctx.beginPath();
  ctx.arc(0, -68 * sc, 9.5 * sc, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect?.(-6.5 * sc, -71 * sc, 13 * sc, 5 * sc, 2 * sc);
  if (!ctx.roundRect) ctx.rect(-6.5 * sc, -71 * sc, 13 * sc, 5 * sc);
  ctx.fill();

  ctx.restore();
}

export function drawSidewalkRickshaw(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  fogColor: string,
  fogMix: number
): void {
  // Detailed parked Bangladeshi cycle rickshaw (3/4 rear/side craft with collapsible hood & floral folk art)
  const sc = scale * 1.48;
  const lw = Math.max(1, 1.55 * sc);
  const ink = mixHexColor('#1E1B18', fogColor, fogMix);
  const crimson = mixHexColor('#C8372D', fogColor, fogMix);
  const marigold = mixHexColor('#E2B43B', fogColor, fogMix);
  const teal = mixHexColor('#0D9488', fogColor, fogMix);
  const cream = mixHexColor('#F5EEDB', fogColor, fogMix);

  ctx.save();
  ctx.translate(x, y);

  // Ground contact shadow
  ctx.fillStyle = 'rgba(30, 27, 24, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 1 * sc, 22 * sc, 6.5 * sc, 0, 0, Math.PI * 2);
  ctx.fill();

  // Front bicycle fork + spoked wheel slightly behind cabin
  drawSpokedWheel(ctx, 0, -8 * sc, 3.6 * sc, 8.2 * sc, ink, '#E2E8F0', 8, lw * 0.7);

  // Twin spoked rear wheels with decorative red/gold painted mudguards
  for (const wx of [-16 * sc, 16 * sc]) {
    drawSpokedWheel(ctx, wx, -10.5 * sc, 9.2 * sc, 9.8 * sc, ink, '#E2E8F0', 12, lw * 0.75);
    // Mudguard arc
    ctx.strokeStyle = crimson;
    ctx.lineWidth = Math.max(1.4, 2.8 * sc);
    ctx.beginPath();
    ctx.arc(wx, -10.5 * sc, 10.6 * sc, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  // Tubular axle bar & footrest step
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(-16 * sc, -10.5 * sc);
  ctx.lineTo(16 * sc, -10.5 * sc);
  ctx.stroke();

  // Padded rexine passenger seat & crimson/teal body tub
  drawPoly(
    ctx,
    [
      { x: -17 * sc, y: -15 * sc },
      { x: 17 * sc, y: -15 * sc },
      { x: 19 * sc, y: -30 * sc },
      { x: -19 * sc, y: -30 * sc },
    ],
    crimson,
    ink,
    lw
  );

  // Curved collapsible folding hood canopy with radial fabric pleats & brass fringe
  drawPoly(
    ctx,
    [
      { x: -19 * sc, y: -30 * sc },
      { x: 19 * sc, y: -30 * sc },
      { x: 16 * sc, y: -49 * sc },
      { x: 0, y: -53 * sc },
      { x: -16 * sc, y: -49 * sc },
    ],
    marigold,
    ink,
    lw
  );

  // Hood pleat ribs
  ctx.strokeStyle = 'rgba(30, 27, 24, 0.35)';
  ctx.lineWidth = Math.max(0.7, 1.1 * sc);
  ctx.beginPath();
  ctx.moveTo(-14 * sc, -30 * sc);
  ctx.lineTo(-10 * sc, -49 * sc);
  ctx.moveTo(0, -30 * sc);
  ctx.lineTo(0, -52.5 * sc);
  ctx.moveTo(14 * sc, -30 * sc);
  ctx.lineTo(10 * sc, -49 * sc);
  ctx.stroke();

  // Ornate folk-art back panel frame with floral diamond & lotus centerpiece
  ctx.fillStyle = teal;
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw * 0.75;
  ctx.fillRect(-13 * sc, -28 * sc, 26 * sc, 11 * sc);
  ctx.strokeRect(-13 * sc, -28 * sc, 26 * sc, 11 * sc);

  // Lotus petal center medallion + side dots
  drawPoly(
    ctx,
    [
      { x: 0, y: -27 * sc },
      { x: 5.5 * sc, y: -22.5 * sc },
      { x: 0, y: -18 * sc },
      { x: -5.5 * sc, y: -22.5 * sc },
    ],
    cream,
    ink,
    lw * 0.6
  );
  ctx.fillStyle = crimson;
  ctx.beginPath();
  ctx.arc(0, -22.5 * sc, 2.2 * sc, 0, Math.PI * 2);
  ctx.fill();

  for (const dx of [-8.5 * sc, 8.5 * sc]) {
    ctx.fillStyle = marigold;
    ctx.beginPath();
    ctx.arc(dx, -22.5 * sc, 1.8 * sc, 0, Math.PI * 2);
    ctx.fill();
  }

  // Scalloped hood fringe trim along top visor
  ctx.strokeStyle = crimson;
  ctx.lineWidth = Math.max(1.2, 2.2 * sc);
  ctx.beginPath();
  ctx.moveTo(-16.5 * sc, -48 * sc);
  ctx.quadraticCurveTo(0, -51.5 * sc, 16.5 * sc, -48 * sc);
  ctx.stroke();

  ctx.restore();
}

export function drawSidewalkCng(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  fogColor: string,
  fogMix: number
): void {
  const sc = scale * 1.44;
  const lw = Math.max(1, 1.6 * sc);
  const ink = mixHexColor('#1E1B18', fogColor, fogMix);
  const greenBody = mixHexColor('#0F7A52', fogColor, fogMix);
  const roofBlack = mixHexColor('#272320', fogColor, fogMix);
  const goldStrip = mixHexColor('#E2B43B', fogColor, fogMix);

  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = 'rgba(30, 27, 24, 0.26)';
  ctx.beginPath();
  ctx.ellipse(0, 1 * sc, 23 * sc, 6.5 * sc, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const wx of [-16 * sc, 16 * sc, 0]) {
    drawSpokedWheel(ctx, wx, wx === 0 ? -4 * sc : -6 * sc, 4.5 * sc, 6.5 * sc, ink, '#CBD5E1', 6, lw * 0.7);
  }

  // Folded black canvas hood top
  drawPoly(
    ctx,
    [
      { x: -19 * sc, y: -38 * sc },
      { x: 19 * sc, y: -38 * sc },
      { x: 14 * sc, y: -50 * sc },
      { x: -14 * sc, y: -50 * sc },
    ],
    roofBlack,
    ink,
    lw
  );

  // Lower green body shell
  drawPoly(
    ctx,
    [
      { x: -22 * sc, y: -6 * sc },
      { x: 22 * sc, y: -6 * sc },
      { x: 19 * sc, y: -38 * sc },
      { x: -19 * sc, y: -38 * sc },
    ],
    greenBody,
    ink,
    lw
  );

  // Windshield & wiper
  ctx.fillStyle = mixHexColor('#BAE6FD', fogColor, fogMix * 0.75);
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw * 0.8;
  ctx.fillRect(-13 * sc, -37 * sc, 26 * sc, 14 * sc);
  ctx.strokeRect(-13 * sc, -37 * sc, 26 * sc, 14 * sc);

  // Yellow Dhaka CNG fare strip + headlight
  ctx.fillStyle = goldStrip;
  ctx.fillRect(-20 * sc, -19 * sc, 40 * sc, 6 * sc);
  ctx.strokeRect(-20 * sc, -19 * sc, 40 * sc, 6 * sc);

  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(0, -11 * sc, 3.6 * sc, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawTrafficBicycle(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  obs: ObstacleEntity,
  relX: number,
  fogColor: string,
  fogMix: number
): void {
  const pt = projectPoint(cam, Math.max(0.35, relX - 0.22), obs.lane, 0);
  const sc = pt.scale * 1.15;
  const lw = Math.max(1, 1.8 * sc);
  const ink = mixHexColor('#1E1B18', fogColor, fogMix);

  ctx.fillStyle = 'rgba(30, 27, 24, 0.25)';
  ctx.beginPath();
  ctx.ellipse(pt.x, pt.y + 2 * sc, 11 * sc, 4.5 * sc, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(pt.x, pt.y);

  // Spoked front wheel
  drawSpokedWheel(ctx, 0, -11 * sc, 3.4 * sc, 11 * sc, ink, '#E2E8F0', 8, lw * 0.75);

  // Front mudguard & fork tubes
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(-2.5 * sc, -11 * sc);
  ctx.lineTo(-1 * sc, -34 * sc);
  ctx.moveTo(2.5 * sc, -11 * sc);
  ctx.lineTo(1 * sc, -34 * sc);
  ctx.stroke();

  // Woven front wire basket with small parcel
  ctx.fillStyle = mixHexColor('#D4A36A', fogColor, fogMix);
  ctx.fillRect(-6 * sc, -30 * sc, 12 * sc, 7 * sc);
  ctx.strokeStyle = mixHexColor('#475569', fogColor, fogMix);
  ctx.lineWidth = lw * 0.7;
  ctx.strokeRect(-7 * sc, -31 * sc, 14 * sc, 9.5 * sc);

  // Curved commuter handlebars + brass bell
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1.3, 2.3 * sc);
  ctx.beginPath();
  ctx.moveTo(-14 * sc, -34 * sc);
  ctx.quadraticCurveTo(0, -37 * sc, 14 * sc, -34 * sc);
  ctx.stroke();

  // Rider torso with rounded shoulders & shirt collar
  const shirtCols = [PALETTE.chalkWhite, PALETTE.emeraldGreen, PALETTE.marigoldGold, PALETTE.peacockTeal];
  const shirt = mixHexColor(shirtCols[(obs.variant ?? 0) % shirtCols.length], fogColor, fogMix);
  ctx.fillStyle = shirt;
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(-8 * sc, -34 * sc);
  ctx.quadraticCurveTo(-12 * sc, -49 * sc, -6 * sc, -54 * sc);
  ctx.lineTo(6 * sc, -54 * sc);
  ctx.quadraticCurveTo(12 * sc, -49 * sc, 8 * sc, -34 * sc);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Arms reaching down to handlebar grips
  ctx.strokeStyle = mixHexColor('#D99B66', fogColor, fogMix);
  ctx.lineWidth = Math.max(1.8, 3.2 * sc);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-9 * sc, -50 * sc);
  ctx.lineTo(-13 * sc, -35 * sc);
  ctx.moveTo(9 * sc, -50 * sc);
  ctx.lineTo(13 * sc, -35 * sc);
  ctx.stroke();

  // Head + hair
  ctx.fillStyle = mixHexColor('#D99B66', fogColor, fogMix);
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.arc(0, -62 * sc, 7.8 * sc, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(0, -64 * sc, 7.6 * sc, Math.PI * 0.9, Math.PI * 2.1);
  ctx.fill();

  ctx.restore();
}

function drawTrafficVanCart(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  obs: ObstacleEntity,
  relX: number,
  fogColor: string,
  fogMix: number
): void {
  // Traditional Bangladeshi 3-wheel pedal flatbed van (ভ্যানগাড়ি)
  const frontRelX = Math.max(0.35, relX - 0.36);
  const backRelX = Math.max(0.45, relX + 0.54);
  const halfW = 0.36;
  const bFL = projectPoint(cam, frontRelX, obs.lane - halfW, 0);
  const bFR = projectPoint(cam, frontRelX, obs.lane + halfW, 0);
  const bBL = projectPoint(cam, backRelX, obs.lane - halfW, 0);
  const bBR = projectPoint(cam, backRelX, obs.lane + halfW, 0);

  const dFL = projectPoint(cam, frontRelX, obs.lane - halfW, 19);
  const dFR = projectPoint(cam, frontRelX, obs.lane + halfW, 19);
  const dBL = projectPoint(cam, backRelX, obs.lane - halfW, 19);
  const dBR = projectPoint(cam, backRelX, obs.lane + halfW, 19);

  const sc = bFL.scale;
  const lw = Math.max(1, 1.8 * sc);
  const ink = mixHexColor('#1E1B18', fogColor, fogMix);

  drawPoly(ctx, [bFL, bFR, bBR, bBL], 'rgba(30, 27, 24, 0.3)');

  // Spoked side tricycle wheels
  for (const wy of [-halfW - 0.04, halfW + 0.04]) {
    const wPt = projectPoint(cam, frontRelX + 0.22, obs.lane + wy, 10);
    drawSpokedWheel(ctx, wPt.x, wPt.y, 4 * sc, 10.5 * sc, ink, '#E2E8F0', 8, lw * 0.75);
  }

  // Timber plank flatbed deck + painted crimson & green front trim board
  drawPoly(ctx, [dFL, dFR, dBR, dBL], mixHexColor('#A47548', fogColor, fogMix), ink, lw);
  // Plank seams across deck
  ctx.strokeStyle = 'rgba(30, 27, 24, 0.32)';
  ctx.lineWidth = Math.max(0.7, 1.1 * sc);
  for (const f of [0.33, 0.66]) {
    const p0 = projectPoint(cam, frontRelX, obs.lane - halfW + f * halfW * 2, 19);
    const p1 = projectPoint(cam, backRelX, obs.lane - halfW + f * halfW * 2, 19);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }

  drawPoly(
    ctx,
    [bFL, bFR, dFR, dFL],
    mixHexColor('#C8372D', fogColor, fogMix),
    ink,
    lw
  );

  // Jute sacks with tied corners & green vegetable produce basket on deck
  const cargoPt = projectPoint(cam, frontRelX + 0.24, obs.lane, 23);
  ctx.fillStyle = mixHexColor(PALETTE.juteSack, fogColor, fogMix);
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.ellipse(cargoPt.x - 10 * sc, cargoPt.y - 6 * sc, 13 * sc, 8.5 * sc, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Woven bamboo basket piled with greens
  drawPoly(
    ctx,
    [
      { x: cargoPt.x + 2 * sc, y: cargoPt.y },
      { x: cargoPt.x + 20 * sc, y: cargoPt.y },
      { x: cargoPt.x + 23 * sc, y: cargoPt.y - 11 * sc },
      { x: cargoPt.x - 1 * sc, y: cargoPt.y - 11 * sc },
    ],
    mixHexColor('#B58950', fogColor, fogMix),
    ink,
    lw * 0.85
  );
  ctx.fillStyle = mixHexColor('#15803D', fogColor, fogMix);
  ctx.beginPath();
  ctx.ellipse(cargoPt.x + 11 * sc, cargoPt.y - 12 * sc, 11 * sc, 5 * sc, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pedaling van driver in contoured shirt & gamcha band behind deck
  const driverPt = projectPoint(cam, backRelX - 0.08, obs.lane, 20);
  const dsc = driverPt.scale;
  ctx.fillStyle = mixHexColor('#0D9488', fogColor, fogMix);
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(0.9, 1.5 * dsc);
  ctx.beginPath();
  ctx.moveTo(driverPt.x - 7 * dsc, driverPt.y - 16 * dsc);
  ctx.quadraticCurveTo(driverPt.x - 10 * dsc, driverPt.y - 31 * dsc, driverPt.x - 5 * dsc, driverPt.y - 35 * dsc);
  ctx.lineTo(driverPt.x + 5 * dsc, driverPt.y - 35 * dsc);
  ctx.quadraticCurveTo(driverPt.x + 10 * dsc, driverPt.y - 31 * dsc, driverPt.x + 7 * dsc, driverPt.y - 16 * dsc);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = mixHexColor('#D99B66', fogColor, fogMix);
  ctx.beginPath();
  ctx.arc(driverPt.x, driverPt.y - 42 * dsc, 6.8 * dsc, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Red/white gamcha headband
  ctx.fillStyle = mixHexColor('#B5332A', fogColor, fogMix);
  ctx.fillRect(driverPt.x - 6.5 * dsc, driverPt.y - 45 * dsc, 13 * dsc, 3 * dsc);
}

function drawTrafficRickshaw(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  obs: ObstacleEntity,
  relX: number,
  fogColor: string,
  fogMix: number
): void {
  // Oncoming Bangladeshi cycle rickshaw on the carriageway (puller in front, pleated hood & folk-art cabin behind)
  const frontRelX = Math.max(0.35, relX - 0.34);
  const cabinRelX = frontRelX + 0.3;
  const backRelX = frontRelX + 0.68;
  const halfW = 0.34;

  const frontPt = projectPoint(cam, frontRelX, obs.lane, 0);
  const cabBL = projectPoint(cam, cabinRelX, obs.lane - halfW, 0);
  const cabBR = projectPoint(cam, cabinRelX, obs.lane + halfW, 0);
  const rearBL = projectPoint(cam, backRelX, obs.lane - halfW, 0);
  const rearBR = projectPoint(cam, backRelX, obs.lane + halfW, 0);

  const sc = frontPt.scale * 1.18;
  const lw = Math.max(1, 1.7 * sc);
  const ink = mixHexColor('#1E1B18', fogColor, fogMix);
  const crimson = mixHexColor('#C8372D', fogColor, fogMix);
  const marigold = mixHexColor('#E2B43B', fogColor, fogMix);
  const teal = mixHexColor('#0D9488', fogColor, fogMix);
  const cream = mixHexColor('#F5EEDB', fogColor, fogMix);

  // Ground shadow under triangular 3-wheel stance
  drawPoly(
    ctx,
    [
      { x: frontPt.x - 7 * sc, y: frontPt.y + 2 * sc },
      { x: frontPt.x + 7 * sc, y: frontPt.y + 2 * sc },
      { x: rearBR.x + 3 * sc, y: rearBR.y + 3 * sc },
      { x: rearBL.x - 3 * sc, y: rearBL.y + 3 * sc },
    ],
    'rgba(30, 27, 24, 0.28)'
  );

  // Rear passenger cabin first (slightly behind the pedaling puller)
  const cMidL = projectPoint(cam, cabinRelX, obs.lane - halfW, 18);
  const cMidR = projectPoint(cam, cabinRelX, obs.lane + halfW, 18);
  const cTopL = projectPoint(cam, cabinRelX, obs.lane - halfW * 1.04, 34);
  const cTopR = projectPoint(cam, cabinRelX, obs.lane + halfW * 1.04, 34);
  const rTopL = projectPoint(cam, backRelX, obs.lane - halfW * 1.04, 34);
  const rTopR = projectPoint(cam, backRelX, obs.lane + halfW * 1.04, 34);

  // Spoked rear wheels + red/gold mudguards
  for (const rPt of [cabBL, cabBR]) {
    drawSpokedWheel(ctx, rPt.x, rPt.y - 9 * sc, 4.2 * sc, 9.5 * sc, ink, '#E2E8F0', 10, lw * 0.72);
  }

  // Side cabin panel when off center lane
  if (obs.lane <= 0) {
    drawPoly(ctx, [cMidR, rearBR, rTopR, cTopR], mixHexColor('#9E261E', fogColor, fogMix), ink, lw);
  } else {
    drawPoly(ctx, [cMidL, rearBL, rTopL, cTopL], mixHexColor('#9E261E', fogColor, fogMix), ink, lw);
  }

  // Passenger seat tub & teal footwell trim
  drawPoly(ctx, [cMidL, cMidR, cTopR, cTopL], crimson, ink, lw);
  ctx.fillStyle = teal;
  ctx.fillRect(cMidL.x + (cMidR.x - cMidL.x) * 0.16, cTopL.y + 2 * sc, (cMidR.x - cMidL.x) * 0.68, 7 * sc);

  // Folding pleated marigold canopy hood over cabin
  const hoodL = projectPoint(cam, cabinRelX + 0.04, obs.lane - halfW * 0.94, 58);
  const hoodR = projectPoint(cam, cabinRelX + 0.04, obs.lane + halfW * 0.94, 58);
  const hoodPeak = projectPoint(cam, cabinRelX + 0.06, obs.lane, 64);
  const rearHoodL = projectPoint(cam, backRelX, obs.lane - halfW * 0.9, 58);
  const rearHoodR = projectPoint(cam, backRelX, obs.lane + halfW * 0.9, 58);

  if (obs.lane <= 0) {
    drawPoly(ctx, [cTopR, rTopR, rearHoodR, hoodR], marigold, ink, lw * 0.9);
  } else {
    drawPoly(ctx, [cTopL, rTopL, rearHoodL, hoodL], marigold, ink, lw * 0.9);
  }
  drawPoly(ctx, [cTopL, cTopR, hoodR, hoodPeak, hoodL], 'rgba(30, 27, 24, 0.25)', ink, lw * 0.85);
  drawPoly(ctx, [hoodL, hoodPeak, hoodR, rearHoodR, rearHoodL], marigold, ink, lw);

  // Scalloped crimson visor fringe & lotus emblem
  ctx.strokeStyle = crimson;
  ctx.lineWidth = Math.max(1.2, 2.2 * sc);
  ctx.beginPath();
  ctx.moveTo(hoodL.x, hoodL.y);
  ctx.quadraticCurveTo(hoodPeak.x, hoodPeak.y - 2 * sc, hoodR.x, hoodR.y);
  ctx.stroke();

  // Front bicycle wheel & fork
  drawSpokedWheel(ctx, frontPt.x, frontPt.y - 9.5 * sc, 3.4 * sc, 9.8 * sc, ink, '#E2E8F0', 8, lw * 0.72);
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(frontPt.x - 2.2 * sc, frontPt.y - 9.5 * sc);
  ctx.lineTo(frontPt.x - 1 * sc, frontPt.y - 31 * sc);
  ctx.moveTo(frontPt.x + 2.2 * sc, frontPt.y - 9.5 * sc);
  ctx.lineTo(frontPt.x + 1 * sc, frontPt.y - 31 * sc);
  ctx.moveTo(frontPt.x - 12 * sc, frontPt.y - 31 * sc);
  ctx.quadraticCurveTo(frontPt.x, frontPt.y - 34 * sc, frontPt.x + 12 * sc, frontPt.y - 31 * sc);
  ctx.stroke();

  // Rickshaw puller (shirt + lungi + gamcha over shoulder)
  const pullerPt = projectPoint(cam, frontRelX + 0.14, obs.lane, 0);
  const psc = pullerPt.scale * 1.12;
  const shirtCol = mixHexColor(
    (obs.variant ?? 0) % 2 === 0 ? '#E2B43B' : '#0D9488',
    fogColor,
    fogMix
  );
  ctx.fillStyle = shirtCol;
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(0.8, 1.5 * psc);
  ctx.beginPath();
  ctx.moveTo(pullerPt.x - 6.5 * psc, pullerPt.y - 28 * psc);
  ctx.quadraticCurveTo(pullerPt.x - 10 * psc, pullerPt.y - 43 * psc, pullerPt.x - 4.5 * psc, pullerPt.y - 47 * psc);
  ctx.lineTo(pullerPt.x + 4.5 * psc, pullerPt.y - 47 * psc);
  ctx.quadraticCurveTo(pullerPt.x + 10 * psc, pullerPt.y - 43 * psc, pullerPt.x + 6.5 * psc, pullerPt.y - 28 * psc);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shoulder gamcha
  ctx.fillStyle = crimson;
  ctx.fillRect(pullerPt.x - 5 * psc, pullerPt.y - 46 * psc, 3.5 * psc, 11 * psc);

  // Arms reaching forward to handlebars
  ctx.strokeStyle = mixHexColor('#D49563', fogColor, fogMix);
  ctx.lineWidth = Math.max(1.5, 2.8 * psc);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pullerPt.x - 7 * psc, pullerPt.y - 43 * psc);
  ctx.lineTo(frontPt.x - 11 * sc, frontPt.y - 31 * sc);
  ctx.moveTo(pullerPt.x + 7 * psc, pullerPt.y - 43 * psc);
  ctx.lineTo(frontPt.x + 11 * sc, frontPt.y - 31 * sc);
  ctx.stroke();

  // Head + hair + headband
  ctx.fillStyle = mixHexColor('#D49563', fogColor, fogMix);
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(0.8, 1.5 * psc);
  ctx.beginPath();
  ctx.arc(pullerPt.x, pullerPt.y - 54 * psc, 6.8 * psc, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = cream;
  ctx.fillRect(pullerPt.x - 6.2 * psc, pullerPt.y - 57 * psc, 12.4 * psc, 2.6 * psc);
}
