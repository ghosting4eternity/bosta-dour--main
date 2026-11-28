import { PALETTE } from '../palette';
import { mixHexColor } from '../perspective';
import type { PropKind } from '../types';

function drawBranch(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
  color: string
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function drawLeafCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  darkCol: string,
  midCol: string,
  lightCol: string,
  inkCol: string,
  lw: number
): void {
  // Grounded deep underside shadow lobe
  ctx.fillStyle = darkCol;
  ctx.strokeStyle = inkCol;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.08, cy + ry * 0.16, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Midtone body canopy
  ctx.fillStyle = midCol;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.9, ry * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();

  // Upper-left warm afternoon sunlit highlight mass
  ctx.fillStyle = lightCol;
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.22, cy - ry * 0.24, rx * 0.56, ry * 0.48, -0.15, 0, Math.PI * 2);
  ctx.fill();
}

export function drawBangladeshiTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  kind: PropKind,
  foliageColor: string,
  fogColor: string,
  fogMix: number,
  swayPhase: number,
  timeSec: number,
  hasTreePit = true
): void {
  const sway = Math.sin(timeSec * 2.0 + swayPhase) * 3.8 * scale;
  const trunkCol = mixHexColor('#6A4933', fogColor, fogMix * 0.85);
  const barkShadow = mixHexColor('#4A3222', fogColor, fogMix * 0.85);
  const inkCol = mixHexColor(PALETTE.ink, fogColor, fogMix * 0.85);
  const leafMain = mixHexColor(foliageColor, fogColor, fogMix * 0.88);
  const leafLight = mixHexColor('#4ADE80', fogColor, fogMix * 0.9);
  const leafDark = mixHexColor('#134E2E', fogColor, fogMix * 0.88);
  const lw = Math.max(0.8, 1.65 * scale);

  ctx.save();

  // Ground contact shadow + brick planter pit when on urban sidewalk
  ctx.fillStyle = 'rgba(30, 27, 24, 0.22)';
  ctx.beginPath();
  ctx.ellipse(x + 6 * scale, y + 2 * scale, 22 * scale, 7 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (hasTreePit) {
    ctx.fillStyle = mixHexColor('#A84B32', fogColor, fogMix * 0.85);
    ctx.strokeStyle = inkCol;
    ctx.lineWidth = Math.max(0.8, 1.4 * scale);
    ctx.beginPath();
    ctx.ellipse(x, y + 1 * scale, 18.5 * scale, 6.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = mixHexColor('#523929', fogColor, fogMix * 0.85);
    ctx.beginPath();
    ctx.ellipse(x, y, 14.5 * scale, 4.6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (kind === 'COCONUT_TREE') {
    // Tall tapering curved coconut palm (নারকেল গাছ) with ringed trunk & arched feather fronds
    const bend = ((Math.round(swayPhase) % 3) - 1) * 9 * scale;
    const topX = x + bend + sway * 1.4;
    const topY = y - 126 * scale;

    ctx.fillStyle = trunkCol;
    ctx.strokeStyle = inkCol;
    ctx.lineWidth = lw * 0.85;
    ctx.beginPath();
    ctx.moveTo(x - 4.8 * scale, y);
    ctx.quadraticCurveTo(x + bend * 0.5 - 3 * scale, y - 64 * scale, topX - 2 * scale, topY);
    ctx.lineTo(topX + 2 * scale, topY);
    ctx.quadraticCurveTo(x + bend * 0.5 + 3.5 * scale, y - 64 * scale, x + 4.8 * scale, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Trunk growth rings
    ctx.strokeStyle = barkShadow;
    ctx.lineWidth = Math.max(0.7, 1.1 * scale);
    for (let r = 1; r <= 7; r++) {
      const f = r / 8;
      const rx = x + (topX - x) * f + bend * (0.25 - (f - 0.5) * (f - 0.5)) * 0.5;
      const ry = y + (topY - y) * f;
      const hw = (4.5 - f * 2.2) * scale;
      ctx.beginPath();
      ctx.moveTo(rx - hw, ry);
      ctx.lineTo(rx + hw, ry);
      ctx.stroke();
    }

    // Green-brown coconuts tucked at crown base
    ctx.fillStyle = mixHexColor('#65A30D', fogColor, fogMix * 0.8);
    ctx.strokeStyle = inkCol;
    ctx.lineWidth = lw * 0.65;
    for (const [cx, cy] of [
      [-4, 5],
      [4, 5],
      [0, 8],
    ]) {
      ctx.beginPath();
      ctx.arc(topX + cx * scale, topY + cy * scale, 3.4 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Arching ribbed coconut fronds
    for (const [ang, len] of [
      [-2.9, 38],
      [-2.35, 36],
      [-1.75, 33],
      [-1.1, 35],
      [-0.45, 39],
      [0.2, 34],
    ] as const) {
      const fx = topX + Math.cos(ang) * len * scale;
      const fy = topY + Math.sin(ang) * len * 0.55 * scale + 11 * scale;
      const mx = (topX + fx) * 0.5;
      const my = (topY + fy) * 0.5 - 9 * scale;

      ctx.fillStyle = ang > -1.5 ? leafMain : leafDark;
      ctx.strokeStyle = inkCol;
      ctx.lineWidth = lw * 0.7;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(mx, my - 5 * scale, fx, fy);
      ctx.quadraticCurveTo(mx, my + 7 * scale, topX, topY);
      ctx.fill();
      ctx.stroke();

      // Sunlit frond midrib
      ctx.strokeStyle = leafLight;
      ctx.lineWidth = Math.max(0.7, 1.1 * scale);
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(mx, my, fx, fy);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (kind === 'PALM_TREE') {
    // Tall upright Borassus Tal Palm (তাল গাছ) with flared trunk base & fan crown
    const topX = x + sway * 0.8;
    const topY = y - 118 * scale;

    ctx.fillStyle = mixHexColor('#57534E', fogColor, fogMix * 0.85);
    ctx.strokeStyle = inkCol;
    ctx.lineWidth = lw * 0.85;
    ctx.beginPath();
    ctx.moveTo(x - 6.2 * scale, y);
    ctx.lineTo(topX - 2.6 * scale, topY);
    ctx.lineTo(topX + 2.6 * scale, topY);
    ctx.lineTo(x + 6.2 * scale, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    for (const ang of [-2.65, -2.15, -1.65, -1.15, -0.65, -0.25]) {
      const fx = topX + Math.cos(ang) * 24 * scale;
      const fy = topY + Math.sin(ang) * 18 * scale;
      ctx.fillStyle = ang > -1.6 ? leafMain : leafDark;
      ctx.strokeStyle = inkCol;
      ctx.lineWidth = lw * 0.75;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.lineTo(fx + Math.cos(ang - 0.35) * 8 * scale, fy + Math.sin(ang - 0.35) * 8 * scale);
      ctx.lineTo(fx + Math.cos(ang) * 6 * scale, fy + Math.sin(ang) * 6 * scale);
      ctx.lineTo(fx + Math.cos(ang + 0.35) * 8 * scale, fy + Math.sin(ang + 0.35) * 8 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (kind === 'BANYAN_TREE') {
    // Heritage Bangladeshi Banyan (বটগাছ) with buttressed trunk, forked limbs & hanging prop roots
    const topX = x + sway * 0.4;
    const topY = y - 84 * scale;

    // Tapered flared trunk
    ctx.fillStyle = trunkCol;
    ctx.strokeStyle = inkCol;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x - 10 * scale, y);
    ctx.quadraticCurveTo(x - 6 * scale, y - 34 * scale, topX - 5 * scale, topY + 12 * scale);
    ctx.lineTo(topX + 5 * scale, topY + 12 * scale);
    ctx.quadraticCurveTo(x + 6 * scale, y - 34 * scale, x + 10 * scale, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Main limb forks
    drawBranch(ctx, topX, topY + 18 * scale, topX - 24 * scale, topY - 4 * scale, 5.5 * scale, trunkCol);
    drawBranch(ctx, topX, topY + 18 * scale, topX + 24 * scale, topY - 4 * scale, 5.5 * scale, trunkCol);

    // Hanging aerial prop roots
    ctx.strokeStyle = barkShadow;
    ctx.lineWidth = Math.max(1, 2 * scale);
    for (const rx of [-26, -15, 16, 27]) {
      ctx.beginPath();
      ctx.moveTo(topX + rx * scale, topY + 6 * scale);
      ctx.quadraticCurveTo(topX + rx * 0.96 * scale, (topY + y) * 0.5, topX + rx * 0.9 * scale, y - 2 * scale);
      ctx.stroke();
    }

    // Layered multi-lobed banyan crown (rear dark lobes -> front sunlit clusters)
    drawLeafCluster(ctx, topX - 28 * scale, topY + 4 * scale, 22 * scale, 16 * scale, leafDark, leafMain, leafLight, inkCol, lw * 0.85);
    drawLeafCluster(ctx, topX + 28 * scale, topY + 4 * scale, 22 * scale, 16 * scale, leafDark, leafMain, leafLight, inkCol, lw * 0.85);
    drawLeafCluster(ctx, topX, topY - 12 * scale, 32 * scale, 21 * scale, leafDark, leafMain, leafLight, inkCol, lw);
    ctx.restore();
    return;
  }

  if (kind === 'TEA_SHADE_TREE') {
    // Sylhet Albizia/Koroi tea-garden shade tree (শিরীষ / ছায়াবৃক্ষ)
    const topX = x + sway * 0.7;
    const topY = y - 102 * scale;

    ctx.fillStyle = trunkCol;
    ctx.strokeStyle = inkCol;
    ctx.lineWidth = lw * 0.9;
    ctx.beginPath();
    ctx.moveTo(x - 4.8 * scale, y);
    ctx.lineTo(topX - 2.6 * scale, topY + 14 * scale);
    ctx.lineTo(topX + 2.6 * scale, topY + 14 * scale);
    ctx.lineTo(x + 4.8 * scale, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Spreading V-fork branches supporting the umbrella canopy
    drawBranch(ctx, topX, topY + 16 * scale, topX - 22 * scale, topY + 2 * scale, 3 * scale, trunkCol);
    drawBranch(ctx, topX, topY + 16 * scale, topX + 22 * scale, topY + 2 * scale, 3 * scale, trunkCol);

    // Wide flat-topped feathery umbrella canopy in two airy tiers
    drawLeafCluster(ctx, topX - 18 * scale, topY + 2 * scale, 26 * scale, 10 * scale, leafDark, leafMain, leafLight, inkCol, lw * 0.85);
    drawLeafCluster(ctx, topX + 18 * scale, topY + 2 * scale, 26 * scale, 10 * scale, leafDark, leafMain, leafLight, inkCol, lw * 0.85);
    drawLeafCluster(ctx, topX, topY - 5 * scale, 32 * scale, 11.5 * scale, leafDark, leafMain, leafLight, inkCol, lw * 0.9);
    ctx.restore();
    return;
  }

  // MANGO_TREE (আম গাছ) — gnarled forked trunk, dense shaded lobes & ripening mangoes
  const topX = x + sway * 0.6;
  const topY = y - 88 * scale;

  ctx.fillStyle = trunkCol;
  ctx.strokeStyle = inkCol;
  ctx.lineWidth = lw * 0.9;
  ctx.beginPath();
  ctx.moveTo(x - 5.8 * scale, y);
  ctx.quadraticCurveTo(x + 2 * scale, y - 42 * scale, topX - 3.5 * scale, topY + 14 * scale);
  ctx.lineTo(topX + 3.5 * scale, topY + 14 * scale);
  ctx.quadraticCurveTo(x + 6 * scale, y - 42 * scale, x + 5.8 * scale, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawBranch(ctx, topX, topY + 16 * scale, topX - 14 * scale, topY + 4 * scale, 3.6 * scale, trunkCol);
  drawBranch(ctx, topX, topY + 16 * scale, topX + 14 * scale, topY + 4 * scale, 3.6 * scale, trunkCol);

  drawLeafCluster(ctx, topX - 19 * scale, topY + 6 * scale, 19 * scale, 15 * scale, leafDark, leafMain, leafLight, inkCol, lw * 0.85);
  drawLeafCluster(ctx, topX + 19 * scale, topY + 6 * scale, 19 * scale, 15 * scale, leafDark, leafMain, leafLight, inkCol, lw * 0.85);
  drawLeafCluster(ctx, topX, topY - 7 * scale, 26 * scale, 20 * scale, leafDark, leafMain, leafLight, inkCol, lw);

  if (fogMix < 0.55) {
    ctx.fillStyle = mixHexColor(PALETTE.marigoldGold, fogColor, fogMix);
    ctx.strokeStyle = inkCol;
    ctx.lineWidth = Math.max(0.6, 0.9 * scale);
    for (const [mx, my] of [
      [-13, 5],
      [8, -5],
      [15, 7],
    ]) {
      ctx.beginPath();
      ctx.ellipse(topX + mx * scale, topY + my * scale, 3 * scale, 4 * scale, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}
