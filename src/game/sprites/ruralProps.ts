import { PALETTE } from '../palette';
import { type PerspectiveCamera, mixHexColor, projectPoint } from '../perspective';
import type { PropEntity } from '../types';

function drawPoly(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ x: number; y: number }>,
  fill: string,
  stroke?: string,
  lineWidth = 1.6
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

export function isGroundSurfaceProp(kind: PropEntity['kind']): boolean {
  return kind === 'PADDY_FIELD' || kind === 'VILLAGE_POND' || kind === 'PLAYGROUND_FIELD';
}

export function isRuralOrStoryProp(kind: PropEntity['kind']): boolean {
  return (
    kind === 'TIN_HOUSE' ||
    kind === 'SCHOOL_HOUSE' ||
    kind === 'MARKET_STALL' ||
    kind === 'PADDY_FIELD' ||
    kind === 'BAMBOO_GROVE' ||
    kind === 'VILLAGE_POND' ||
    kind === 'PLAYGROUND_FIELD' ||
    kind === 'PARKED_BICYCLE' ||
    kind === 'SCHOOL_BAGS' ||
    kind === 'FRIENDS_GROUP' ||
    kind === 'ROOFTOP_KITE'
  );
}

export function drawRuralAndStoryProp(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  prop: PropEntity,
  relX: number,
  foliageColor: string,
  fogColor: string,
  fogMix: number,
  roadScale: number,
  timeSec: number
): void {
  const s = prop.side;
  const ink = mixHexColor('#1E1B18', fogColor, fogMix * 0.85);

  if (prop.kind === 'ROOFTOP_KITE') {
    const sway = Math.sin(timeSec * 2.2 + prop.groundX * 0.7) * 14;
    const bob = Math.cos(timeSec * 1.8 + prop.groundX) * 6;
    const roofLat = prop.lateralOffset ?? 2.96;
    const roofPt = projectPoint(cam, relX, s * (roofLat * roadScale), 168);
    const kitePt = projectPoint(cam, relX + 0.3, s * ((roofLat - 0.5) * roadScale), 252 + bob);
    const sc = kitePt.scale;
    const kx = kitePt.x + sway * sc;
    const ky = kitePt.y;
    const lw = Math.max(0.8, 1.45 * sc);

    // Gossamer kite string
    ctx.strokeStyle = 'rgba(30, 27, 24, 0.36)';
    ctx.lineWidth = Math.max(0.7, 1.05 * sc);
    ctx.beginPath();
    ctx.moveTo(roofPt.x, roofPt.y);
    ctx.quadraticCurveTo((roofPt.x + kx) * 0.5, (roofPt.y + ky) * 0.5 + 14 * sc, kx, ky);
    ctx.stroke();

    const kiteCols = ['#C8372D', '#E2B43B', '#0D9488', '#D97706'];
    const kCol = mixHexColor(kiteCols[prop.variant % kiteCols.length], fogColor, fogMix * 0.6);
    drawPoly(
      ctx,
      [
        { x: kx, y: ky - 14 * sc },
        { x: kx + 12 * sc, y: ky },
        { x: kx, y: ky + 16 * sc },
        { x: kx - 12 * sc, y: ky },
      ],
      kCol,
      ink,
      lw
    );
    // Bamboo spine & bow cross-spar + fluttering tail triangle
    ctx.strokeStyle = 'rgba(30, 27, 24, 0.55)';
    ctx.lineWidth = Math.max(0.7, 1.0 * sc);
    ctx.beginPath();
    ctx.moveTo(kx, ky - 14 * sc);
    ctx.lineTo(kx, ky + 16 * sc);
    ctx.moveTo(kx - 12 * sc, ky);
    ctx.quadraticCurveTo(kx, ky - 4 * sc, kx + 12 * sc, ky);
    ctx.stroke();

    drawPoly(
      ctx,
      [
        { x: kx, y: ky + 16 * sc },
        { x: kx - 4.5 * sc, y: ky + 23 * sc },
        { x: kx + 4.5 * sc, y: ky + 23 * sc },
      ],
      mixHexColor('#F5EEDB', fogColor, fogMix * 0.6),
      ink,
      lw * 0.75
    );
    ctx.strokeStyle = kCol;
    ctx.lineWidth = Math.max(0.8, 1.3 * sc);
    ctx.beginPath();
    ctx.moveTo(kx, ky + 23 * sc);
    ctx.quadraticCurveTo(
      kx + 9 * sc + Math.sin(timeSec * 5) * 5 * sc,
      ky + 32 * sc,
      kx + 3 * sc,
      ky + 41 * sc
    );
    ctx.stroke();
    return;
  }

  if (prop.kind === 'TIN_HOUSE') {
    // Sylhet / village tin-roof homestead with raised mud vita plinth, open veranda posts & woven bamboo bera
    const frontRelX = Math.max(0.35, relX);
    const backRelX = Math.max(frontRelX + 0.35, relX + 2.35);
    const wallFactor = prop.lateralOffset ?? 2.98;
    const verandaY = s * ((wallFactor - 0.36) * roadScale);
    const innerY = s * (wallFactor * roadScale);
    const outerY = s * ((wallFactor + 1.67) * roadScale);
    const wallH = 104;
    const ridgeH = 158;
    const midY = (innerY + outerY) * 0.5;

    const fb = projectPoint(cam, frontRelX, innerY, 12);
    const ft = projectPoint(cam, frontRelX, innerY, wallH);
    const bb = projectPoint(cam, backRelX, innerY, 12);
    const bt = projectPoint(cam, backRelX, innerY, wallH);
    const plinthF = projectPoint(cam, frontRelX, verandaY - s * 0.14, 0);
    const plinthB = projectPoint(cam, backRelX, verandaY - s * 0.14, 0);
    const verF = projectPoint(cam, frontRelX, verandaY, 12);
    const verB = projectPoint(cam, backRelX, verandaY, 12);
    const sc = fb.scale;
    const lw = Math.max(0.8, 1.75 * sc);

    // Raised earthen mud plinth (ভিটা) & veranda deck
    drawPoly(
      ctx,
      [plinthF, plinthB, verB, verF],
      mixHexColor('#8C6D4F', fogColor, fogMix * 0.8),
      ink,
      lw * 0.8
    );
    drawPoly(
      ctx,
      [verF, verB, bb, fb],
      mixHexColor('#AD8E6C', fogColor, fogMix * 0.8),
      ink,
      lw * 0.7
    );

    const wallCols = ['#EFE6D2', '#DCE6DF', '#ECE0C6', '#E0EAE5'];
    const roofCols = ['#7E8D9B', '#9F462A', '#176B45', '#8C3528'];
    const wallCol = mixHexColor(wallCols[prop.variant % wallCols.length], fogColor, fogMix * 0.75);
    const sideCol = mixHexColor('#C7BBA4', fogColor, fogMix * 0.75);
    const roofCol = mixHexColor(roofCols[prop.variant % roofCols.length], fogColor, fogMix * 0.75);

    // Main wall + woven bamboo dado panel on lower half
    drawPoly(ctx, [fb, bb, bt, ft], wallCol, ink, lw);
    const dadoTF = projectPoint(cam, frontRelX, innerY, 44);
    const dadoTB = projectPoint(cam, backRelX, innerY, 44);
    drawPoly(
      ctx,
      [fb, bb, dadoTB, dadoTF],
      mixHexColor('#B89668', fogColor, fogMix * 0.78),
      ink,
      lw * 0.65
    );

    const fbo = projectPoint(cam, frontRelX, outerY, 12);
    const fto = projectPoint(cam, frontRelX, outerY, wallH);
    drawPoly(ctx, [fb, fbo, fto, ft], sideCol, ink, lw);

    // Wooden plank door & twin shuttered windows under veranda
    const d0 = projectPoint(cam, frontRelX + 0.36, innerY, 12);
    const d1 = projectPoint(cam, frontRelX + 0.84, innerY, 12);
    const d2 = projectPoint(cam, frontRelX + 0.84, innerY, 68);
    const d3 = projectPoint(cam, frontRelX + 0.36, innerY, 68);
    drawPoly(ctx, [d0, d1, d2, d3], mixHexColor('#5C3A21', fogColor, fogMix * 0.8), ink, lw * 0.75);

    const w0 = projectPoint(cam, frontRelX + 1.24, innerY, 44);
    const w1 = projectPoint(cam, frontRelX + 1.88, innerY, 44);
    const w2 = projectPoint(cam, frontRelX + 1.88, innerY, 76);
    const w3 = projectPoint(cam, frontRelX + 1.24, innerY, 76);
    drawPoly(ctx, [w0, w1, w2, w3], mixHexColor('#2C3E50', fogColor, fogMix * 0.8), ink, lw * 0.75);

    // Pitched corrugated tin roof + veranda overhang eave + ridge cap
    const eaveF = projectPoint(cam, frontRelX, verandaY - s * 0.14, wallH - 14);
    const eaveB = projectPoint(cam, backRelX, verandaY - s * 0.14, wallH - 14);
    const ridgeF = projectPoint(cam, frontRelX, midY, ridgeH);
    const ridgeB = projectPoint(cam, backRelX, midY, ridgeH);
    drawPoly(ctx, [ft, fto, ridgeF], sideCol, ink, lw * 0.9);
    drawPoly(ctx, [eaveF, eaveB, ridgeB, ridgeF], roofCol, ink, lw);

    // Veranda timber support posts (খুঁটি) & low rail
    for (const pFrac of [0.1, 0.5, 0.9]) {
      const px = frontRelX + (backRelX - frontRelX) * pFrac;
      const pb = projectPoint(cam, px, verandaY, 12);
      const ptPost = projectPoint(cam, px, verandaY, wallH - 12);
      ctx.strokeStyle = mixHexColor('#5C3E24', fogColor, fogMix * 0.8);
      ctx.lineWidth = Math.max(1.2, 2.8 * sc);
      ctx.beginPath();
      ctx.moveTo(pb.x, pb.y);
      ctx.lineTo(ptPost.x, ptPost.y);
      ctx.stroke();
    }

    // Corrugated tin ribs + ridge cap highlight
    ctx.strokeStyle = 'rgba(30, 27, 24, 0.25)';
    ctx.lineWidth = Math.max(0.7, 1.05 * sc);
    for (const frac of [0.16, 0.33, 0.5, 0.67, 0.84]) {
      const rx0 = eaveF.x + (eaveB.x - eaveF.x) * frac;
      const ry0 = eaveF.y + (eaveB.y - eaveF.y) * frac;
      const rx1 = ridgeF.x + (ridgeB.x - ridgeF.x) * frac;
      const ry1 = ridgeF.y + (ridgeB.y - ridgeF.y) * frac;
      ctx.beginPath();
      ctx.moveTo(rx0, ry0);
      ctx.lineTo(rx1, ry1);
      ctx.stroke();
    }
    ctx.strokeStyle = mixHexColor('#F5EEDB', fogColor, fogMix * 0.7);
    ctx.lineWidth = Math.max(1, 2.2 * sc);
    ctx.beginPath();
    ctx.moveTo(ridgeF.x, ridgeF.y);
    ctx.lineTo(ridgeB.x, ridgeB.y);
    ctx.stroke();
    return;
  }

  if (prop.kind === 'SCHOOL_HOUSE') {
    const frontRelX = Math.max(0.35, relX);
    const backRelX = Math.max(frontRelX + 0.4, relX + 2.48);
    const wallFactor = prop.lateralOffset ?? 2.98;
    const verandaY = s * ((wallFactor - 0.32) * roadScale);
    const innerY = s * (wallFactor * roadScale);
    const outerY = s * ((wallFactor + 1.7) * roadScale);
    const wallH = 126;

    const vb = projectPoint(cam, frontRelX, verandaY, 0);
    const vbb = projectPoint(cam, backRelX, verandaY, 0);
    const fb = projectPoint(cam, frontRelX, innerY, 0);
    const ft = projectPoint(cam, frontRelX, innerY, wallH);
    const bb = projectPoint(cam, backRelX, innerY, 0);
    const bt = projectPoint(cam, backRelX, innerY, wallH);
    const sc = fb.scale;
    const lw = Math.max(0.9, 1.85 * sc);

    // Veranda step plinth
    drawPoly(ctx, [vb, vbb, bb, fb], mixHexColor('#C7B99D', fogColor, fogMix * 0.75), ink, lw * 0.75);

    drawPoly(ctx, [fb, bb, bt, ft], mixHexColor('#F2E5C6', fogColor, fogMix * 0.7), ink, lw);
    const fbo = projectPoint(cam, frontRelX, outerY, 0);
    const fto = projectPoint(cam, frontRelX, outerY, wallH);
    drawPoly(ctx, [fb, fbo, fto, ft], mixHexColor('#D7C7A3', fogColor, fogMix * 0.7), ink, lw);

    // Terracotta parapet cornice band
    const pF = projectPoint(cam, frontRelX, innerY, wallH - 16);
    const pB = projectPoint(cam, backRelX, innerY, wallH - 16);
    drawPoly(ctx, [pF, pB, bt, ft], mixHexColor('#A84432', fogColor, fogMix * 0.7), ink, lw * 0.85);

    // Recessed classroom doors & louvered windows
    for (const frac of [0.16, 0.56]) {
      const a = projectPoint(cam, frontRelX + frac * 2.1, innerY, 6);
      const b = projectPoint(cam, frontRelX + (frac + 0.24) * 2.1, innerY, 6);
      const c = projectPoint(cam, frontRelX + (frac + 0.24) * 2.1, innerY, 72);
      const d = projectPoint(cam, frontRelX + frac * 2.1, innerY, 72);
      drawPoly(ctx, [a, b, c, d], mixHexColor('#3B2A22', fogColor, fogMix * 0.75), ink, lw * 0.7);
    }

    // Veranda masonry columns + hanging brass school bell
    for (const pFrac of [0.08, 0.48, 0.92]) {
      const px = frontRelX + (backRelX - frontRelX) * pFrac;
      const pb = projectPoint(cam, px, verandaY, 0);
      const ptPost = projectPoint(cam, px, verandaY, wallH - 22);
      ctx.strokeStyle = mixHexColor('#A84432', fogColor, fogMix * 0.75);
      ctx.lineWidth = Math.max(1.8, 4.5 * sc);
      ctx.beginPath();
      ctx.moveTo(pb.x, pb.y);
      ctx.lineTo(ptPost.x, ptPost.y);
      ctx.stroke();
    }
    const vTopF = projectPoint(cam, frontRelX, verandaY, wallH - 22);
    const vTopB = projectPoint(cam, backRelX, verandaY, wallH - 22);
    drawPoly(
      ctx,
      [vTopF, vTopB, projectPoint(cam, backRelX, innerY, wallH - 16), projectPoint(cam, frontRelX, innerY, wallH - 16)],
      mixHexColor('#788694', fogColor, fogMix * 0.75),
      ink,
      lw * 0.7
    );

    // Hanging brass bell + courtyard flagpole with Bangladesh green-red flag
    const bellPt = projectPoint(cam, frontRelX + 0.25, verandaY, wallH - 32);
    ctx.fillStyle = mixHexColor('#E2B43B', fogColor, fogMix * 0.7);
    ctx.beginPath();
    ctx.moveTo(bellPt.x - 4 * sc, bellPt.y + 6 * sc);
    ctx.lineTo(bellPt.x + 4 * sc, bellPt.y + 6 * sc);
    ctx.lineTo(bellPt.x + 2 * sc, bellPt.y);
    ctx.lineTo(bellPt.x - 2 * sc, bellPt.y);
    ctx.closePath();
    ctx.fill();

    const poleB = projectPoint(cam, frontRelX + 0.2, verandaY - s * 0.26, 0);
    const poleT = projectPoint(cam, frontRelX + 0.2, verandaY - s * 0.26, 134);
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1, 2 * sc);
    ctx.beginPath();
    ctx.moveTo(poleB.x, poleB.y);
    ctx.lineTo(poleT.x, poleT.y);
    ctx.stroke();

    const wave = Math.sin(timeSec * 4.5 + prop.groundX) * 2.5 * sc;
    ctx.fillStyle = mixHexColor('#174E3B', fogColor, fogMix * 0.7);
    ctx.fillRect(poleT.x, poleT.y + 2 * sc, 22 * sc, 13 * sc + wave * 0.2);
    ctx.strokeRect(poleT.x, poleT.y + 2 * sc, 22 * sc, 13 * sc + wave * 0.2);
    ctx.fillStyle = mixHexColor('#C8372D', fogColor, fogMix * 0.7);
    ctx.beginPath();
    ctx.arc(poleT.x + 10 * sc, poleT.y + 8.5 * sc, 4 * sc, 0, Math.PI * 2);
    ctx.fill();

    // Green school signboard + pinned paper notice
    const signPt = projectPoint(cam, frontRelX + 1.15, innerY, 96);
    if (sc > 0.22) {
      const sw = 88 * sc;
      const sh = 20 * sc;
      ctx.fillStyle = mixHexColor('#174E3B', fogColor, fogMix * 0.7);
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw * 0.8;
      ctx.fillRect(signPt.x - sw * 0.5, signPt.y - sh * 0.5, sw, sh);
      ctx.strokeRect(signPt.x - sw * 0.5, signPt.y - sh * 0.5, sw, sh);
      ctx.fillStyle = '#F5EEDB';
      ctx.font = `700 ${Math.max(7, Math.round(10 * sc))}px "Noto Sans Bengali", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('পাড়ার বিদ্যালয়', signPt.x, signPt.y + 0.5);
    }
    return;
  }

  if (prop.kind === 'MARKET_STALL') {
    const stallLat = prop.lateralOffset ?? 2.72;
    const base = projectPoint(cam, relX, s * (stallLat * roadScale), 0);
    const sc = base.scale * 1.16;
    const lw = Math.max(0.9, 1.65 * sc);
    const w = 82 * sc;
    const h = 64 * sc;
    const cx = base.x + s * w * 0.14;

    // Ground shadow
    ctx.fillStyle = 'rgba(30, 27, 24, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, base.y + 2 * sc, w * 0.5, 7 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bamboo posts + diagonal cross brace
    ctx.strokeStyle = mixHexColor('#7C5832', fogColor, fogMix * 0.8);
    ctx.lineWidth = Math.max(1.2, 2.8 * sc);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.44, base.y);
    ctx.lineTo(cx - w * 0.44, base.y - h);
    ctx.moveTo(cx + w * 0.44, base.y);
    ctx.lineTo(cx + w * 0.44, base.y - h);
    ctx.stroke();

    // Wooden slatted display bench & hanging banana bunch
    ctx.fillStyle = mixHexColor('#8C6239', fogColor, fogMix * 0.8);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.fillRect(cx - w * 0.46, base.y - 25 * sc, w * 0.92, 25 * sc);
    ctx.strokeRect(cx - w * 0.46, base.y - 25 * sc, w * 0.92, 25 * sc);

    // Woven produce baskets filled with colorful vegetables/fruits
    const produceCols = ['#DC2626', '#16A34A', '#EA580C'];
    [-20, 0, 20].forEach((bx, idx) => {
      ctx.fillStyle = mixHexColor('#B58950', fogColor, fogMix * 0.8);
      ctx.beginPath();
      ctx.ellipse(cx + bx * sc, base.y - 26 * sc, 9.5 * sc, 5 * sc, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = mixHexColor(produceCols[idx], fogColor, fogMix * 0.8);
      ctx.beginPath();
      ctx.arc(cx + bx * sc, base.y - 29 * sc, 4.8 * sc, 0, Math.PI * 2);
      ctx.fill();
    });

    // Hanging banana cluster under canopy
    ctx.fillStyle = mixHexColor('#E2B43B', fogColor, fogMix * 0.8);
    ctx.beginPath();
    ctx.ellipse(cx - w * 0.3, base.y - h + 15 * sc, 4.5 * sc, 8 * sc, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Striped cloth tarpaulin canopy
    const canopyCols = ['#B5332A', '#1E3148', '#174E3B', '#B45309'];
    const cCol = mixHexColor(canopyCols[prop.variant % canopyCols.length], fogColor, fogMix * 0.8);
    drawPoly(
      ctx,
      [
        { x: cx - w * 0.56, y: base.y - h + 8 * sc },
        { x: cx + w * 0.56, y: base.y - h + 8 * sc },
        { x: cx + w * 0.44, y: base.y - h - 16 * sc },
        { x: cx - w * 0.44, y: base.y - h - 16 * sc },
      ],
      cCol,
      ink,
      lw
    );
    // White fabric stripes
    ctx.fillStyle = 'rgba(245, 238, 219, 0.45)';
    for (const sx of [-0.24, 0.16]) {
      drawPoly(
        ctx,
        [
          { x: cx + w * sx, y: base.y - h + 8 * sc },
          { x: cx + w * (sx + 0.12), y: base.y - h + 8 * sc },
          { x: cx + w * (sx + 0.1), y: base.y - h - 16 * sc },
          { x: cx + w * sx, y: base.y - h - 16 * sc },
        ],
        'rgba(245, 238, 219, 0.42)'
      );
    }
    return;
  }

  if (prop.kind === 'PADDY_FIELD') {
    const frontRelX = Math.max(0.35, relX);
    const backRelX = Math.max(frontRelX + 0.35, relX + 2.45);
    const innerFactor = prop.lateralOffset ?? 2.96;
    const innerY = s * (innerFactor * roadScale);
    const outerY = s * ((innerFactor + 2.95) * roadScale);
    const midX = (frontRelX + backRelX) * 0.5;
    const p00 = projectPoint(cam, frontRelX, innerY, 0);
    const p01 = projectPoint(cam, frontRelX, outerY, 0);
    const p11 = projectPoint(cam, backRelX, outerY, 0);
    const p10 = projectPoint(cam, backRelX, innerY, 0);
    const m0 = projectPoint(cam, midX, innerY, 0);
    const m1 = projectPoint(cam, midX, outerY, 0);
    const sc = p00.scale;

    // Lush green paddy plot + earthen mud bund (আইল) divider
    const greenA = mixHexColor(prop.variant % 2 === 0 ? '#65A30D' : '#4D7C0F', fogColor, fogMix * 0.85);
    const greenB = mixHexColor('#84CC16', fogColor, fogMix * 0.85);
    const bundCol = mixHexColor('#7C6244', fogColor, fogMix * 0.85);
    drawPoly(ctx, [p00, p01, m1, m0], greenA, bundCol, Math.max(1.2, 2.4 * sc));
    drawPoly(ctx, [m0, m1, p11, p10], greenB, bundCol, Math.max(1.2, 2.4 * sc));

    // Clustered swaying rice stalk tufts
    const sway = Math.sin(timeSec * 2.3 + prop.groundX * 0.8) * 3.8 * sc;
    ctx.strokeStyle = mixHexColor('#BEF264', fogColor, fogMix * 0.85);
    ctx.lineWidth = Math.max(0.8, 1.3 * sc);
    for (let r = 0; r < 3; r++) {
      const rx = frontRelX + 0.4 + r * 0.72;
      if (rx >= backRelX) continue;
      for (const yf of [0.2, 0.48, 0.76]) {
        const stalkY = innerY + (outerY - innerY) * yf;
        const base = projectPoint(cam, rx, stalkY, 0);
        const tip = projectPoint(cam, rx, stalkY, 21);
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.lineTo(tip.x - 3 * sc + sway, tip.y);
        ctx.moveTo(base.x, base.y);
        ctx.lineTo(tip.x + sway, tip.y - 2 * sc);
        ctx.moveTo(base.x, base.y);
        ctx.lineTo(tip.x + 3.5 * sc + sway, tip.y);
        ctx.stroke();
      }
    }
    return;
  }

  if (prop.kind === 'BAMBOO_GROVE') {
    const lat = prop.lateralOffset ?? 2.86;
    const base = projectPoint(cam, relX, s * (lat * roadScale), 0);
    const sc = base.scale * 1.12;
    const sway = Math.sin(timeSec * 1.8 + prop.groundX) * 4 * sc;
    const culmCol = mixHexColor('#65A30D', fogColor, fogMix * 0.85);
    const leafCol = mixHexColor(foliageColor, fogColor, fogMix * 0.85);
    const leafBright = mixHexColor('#84CC16', fogColor, fogMix * 0.85);
    const offsets = [-16, -7, 2, 10, 18];

    ctx.fillStyle = 'rgba(30, 27, 24, 0.22)';
    ctx.beginPath();
    ctx.ellipse(base.x, base.y + 1 * sc, 24 * sc, 6 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < offsets.length; i++) {
      const ox = offsets[i] * sc;
      const h = (124 + ((i + prop.variant) % 3) * 24) * sc;
      const lean = (i - 2) * 7 * sc + sway;
      ctx.strokeStyle = culmCol;
      ctx.lineWidth = Math.max(1.4, 3.2 * sc);
      ctx.beginPath();
      ctx.moveTo(base.x + ox, base.y);
      ctx.quadraticCurveTo(base.x + ox + lean * 0.4, base.y - h * 0.5, base.x + ox + lean, base.y - h);
      ctx.stroke();

      // Bamboo node joints
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.7, 1.1 * sc);
      for (const f of [0.25, 0.5, 0.72, 0.88]) {
        const nx = base.x + ox + lean * f;
        const ny = base.y - h * f;
        ctx.beginPath();
        ctx.moveTo(nx - 2.4 * sc, ny);
        ctx.lineTo(nx + 2.4 * sc, ny);
        ctx.stroke();
      }

      // Feathery tapering lanceolate bamboo leaf sprays
      for (const [f, ang] of [
        [0.85, 0.35],
        [0.72, -0.35],
        [0.6, 0.45],
      ] as const) {
        const lx = base.x + ox + lean * f;
        const ly = base.y - h * f;
        ctx.fillStyle = i % 2 === 0 ? leafCol : leafBright;
        ctx.beginPath();
        ctx.ellipse(lx + ang * 18 * sc, ly + 3 * sc, 13 * sc, 3.4 * sc, ang, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }

  if (prop.kind === 'VILLAGE_POND') {
    // Organic curved rural pond (পুকুর) with brick ghat steps, kalshi pot & floating water lilies
    const frontRelX = Math.max(0.35, relX);
    const backRelX = Math.max(frontRelX + 0.35, relX + 2.35);
    const innerFactor = prop.lateralOffset ?? 3.02;
    const innerY = s * (innerFactor * roadScale);
    const outerY = s * ((innerFactor + 2.55) * roadScale);
    const p00 = projectPoint(cam, frontRelX, innerY, 0);
    const p01 = projectPoint(cam, frontRelX, outerY, 0);
    const p11 = projectPoint(cam, backRelX, outerY, 0);
    const p10 = projectPoint(cam, backRelX, innerY, 0);
    const sc = p00.scale;

    // Chamfered/curved earthen pond shoreline (eliminates harsh rectangular corner silhouette)
    const mudBank = mixHexColor('#6B7E45', fogColor, fogMix * 0.82);
    const pondWater = mixHexColor('#3F8396', fogColor, fogMix * 0.82);
    ctx.fillStyle = pondWater;
    ctx.strokeStyle = mudBank;
    ctx.lineWidth = Math.max(1.8, 4.8 * sc);
    ctx.beginPath();
    ctx.moveTo((p00.x + p10.x) * 0.5, (p00.y + p10.y) * 0.5);
    ctx.quadraticCurveTo(p10.x, p10.y, (p10.x + p11.x) * 0.5, (p10.y + p11.y) * 0.5);
    ctx.quadraticCurveTo(p11.x, p11.y, (p11.x + p01.x) * 0.5, (p11.y + p01.y) * 0.5);
    ctx.quadraticCurveTo(p01.x, p01.y, (p01.x + p00.x) * 0.5, (p01.y + p00.y) * 0.5);
    ctx.quadraticCurveTo(p00.x, p00.y, (p00.x + p10.x) * 0.5, (p00.y + p10.y) * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Weathered red-brick pond ghat steps descending into water + small earthen kalshi pot
    const ghatCol = mixHexColor('#A84432', fogColor, fogMix * 0.8);
    for (let st = 0; st < 3; st++) {
      const sy = innerY + s * (0.12 + st * 0.14);
      const a = projectPoint(cam, frontRelX + 0.72, sy, 0);
      const b = projectPoint(cam, frontRelX + 1.38, sy, 0);
      ctx.strokeStyle = ghatCol;
      ctx.lineWidth = Math.max(1.4, 3.0 * sc);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    const potPt = projectPoint(cam, frontRelX + 0.88, innerY + s * 0.22, 4);
    ctx.fillStyle = mixHexColor('#B45309', fogColor, fogMix * 0.78);
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.6, 1 * sc);
    ctx.beginPath();
    ctx.arc(potPt.x, potPt.y, Math.max(1.5, 4 * sc), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Floating lily pads & shapla lotus blooms + soft water shimmer
    const lilyPt = projectPoint(cam, (frontRelX + backRelX) * 0.55, (innerY + outerY) * 0.48, 0);
    ctx.fillStyle = mixHexColor('#15803D', fogColor, fogMix * 0.8);
    ctx.beginPath();
    ctx.ellipse(lilyPt.x - 10 * sc, lilyPt.y + 3 * sc, 7 * sc, 3.5 * sc, 0, 0, Math.PI * 2);
    ctx.ellipse(lilyPt.x + 12 * sc, lilyPt.y - 2 * sc, 6 * sc, 3 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mixHexColor('#F472B6', fogColor, fogMix * 0.75);
    ctx.beginPath();
    ctx.arc(lilyPt.x - 10 * sc, lilyPt.y + 1 * sc, 2.4 * sc, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 253, 247, 0.46)';
    ctx.lineWidth = Math.max(0.8, 1.3 * sc);
    ctx.beginPath();
    ctx.moveTo(lilyPt.x - 18 * sc, lilyPt.y - 6 * sc);
    ctx.lineTo(lilyPt.x + 8 * sc, lilyPt.y - 6 * sc);
    ctx.stroke();
    return;
  }

  if (prop.kind === 'PLAYGROUND_FIELD') {
    const frontRelX = Math.max(0.35, relX);
    const backRelX = Math.max(frontRelX + 0.35, relX + 2.35);
    const innerFactor = prop.lateralOffset ?? 2.96;
    const innerY = s * (innerFactor * roadScale);
    const outerY = s * ((innerFactor + 2.7) * roadScale);
    const p00 = projectPoint(cam, frontRelX, innerY, 0);
    const p01 = projectPoint(cam, frontRelX, outerY, 0);
    const p11 = projectPoint(cam, backRelX, outerY, 0);
    const p10 = projectPoint(cam, backRelX, innerY, 0);
    const sc = p00.scale;

    drawPoly(
      ctx,
      [p00, p01, p11, p10],
      mixHexColor('#4D9B4A', fogColor, fogMix * 0.85),
      mixHexColor('#E5DEC9', fogColor, fogMix * 0.85),
      Math.max(1, 1.6 * sc)
    );

    // Small bamboo goalpost in far corner of the neighbourhood math
    const gpL0 = projectPoint(cam, backRelX - 0.55, outerY - s * 1.1, 0);
    const gpL1 = projectPoint(cam, backRelX - 0.55, outerY - s * 1.1, 32);
    const gpR0 = projectPoint(cam, backRelX - 0.55, outerY - s * 0.3, 0);
    const gpR1 = projectPoint(cam, backRelX - 0.55, outerY - s * 0.3, 32);
    ctx.strokeStyle = mixHexColor('#7C5832', fogColor, fogMix * 0.8);
    ctx.lineWidth = Math.max(1, 2 * sc);
    ctx.beginPath();
    ctx.moveTo(gpL0.x, gpL0.y);
    ctx.lineTo(gpL1.x, gpL1.y);
    ctx.lineTo(gpR1.x, gpR1.y);
    ctx.lineTo(gpR0.x, gpR0.y);
    ctx.stroke();

    // Classic pentagon football resting in the grass
    const ballPt = projectPoint(cam, frontRelX + 1.1, s * ((innerFactor + 0.55) * roadScale), 4);
    const r = Math.max(2.2, 5.6 * ballPt.scale);
    ctx.fillStyle = mixHexColor('#FAF5E8', fogColor, fogMix * 0.7);
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.7, 1.25 * ballPt.scale);
    ctx.beginPath();
    ctx.arc(ballPt.x, ballPt.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(ballPt.x, ballPt.y, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (prop.kind === 'PARKED_BICYCLE') {
    const lat = prop.lateralOffset ?? 2.4;
    const pt = projectPoint(cam, relX, s * (lat * roadScale), 0);
    const sc = pt.scale * 1.25;
    const lw = Math.max(1, 1.8 * sc);
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.fillStyle = 'rgba(30, 27, 24, 0.2)';
    ctx.beginPath();
    ctx.ellipse(0, 1 * sc, 16 * sc, 3.5 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    // Spoked wheels
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    for (const wx of [-12 * sc, 12 * sc]) {
      ctx.beginPath();
      ctx.arc(wx, -8 * sc, 8 * sc, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = lw * 0.45;
      for (let sp = 0; sp < 4; sp++) {
        const a = (sp / 4) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(wx - Math.cos(a) * 7.5 * sc, -8 * sc - Math.sin(a) * 7.5 * sc);
        ctx.lineTo(wx + Math.cos(a) * 7.5 * sc, -8 * sc + Math.sin(a) * 7.5 * sc);
        ctx.stroke();
      }
      ctx.lineWidth = lw;
    }

    // Diamond frame + chain guard
    ctx.strokeStyle = mixHexColor('#991B1B', fogColor, fogMix * 0.8);
    ctx.beginPath();
    ctx.moveTo(-12 * sc, -8 * sc);
    ctx.lineTo(-2 * sc, -18 * sc);
    ctx.lineTo(10 * sc, -18 * sc);
    ctx.lineTo(12 * sc, -8 * sc);
    ctx.moveTo(-2 * sc, -18 * sc);
    ctx.lineTo(0, -8 * sc);
    ctx.lineTo(10 * sc, -18 * sc);
    ctx.stroke();

    // Handlebars & leather saddle
    ctx.strokeStyle = ink;
    ctx.beginPath();
    ctx.moveTo(10 * sc, -18 * sc);
    ctx.lineTo(11 * sc, -24 * sc);
    ctx.moveTo(8 * sc, -24 * sc);
    ctx.lineTo(14 * sc, -24 * sc);
    ctx.moveTo(-5 * sc, -20 * sc);
    ctx.lineTo(1 * sc, -20 * sc);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (prop.kind === 'SCHOOL_BAGS') {
    const lat = prop.lateralOffset ?? 2.46;
    const pt = projectPoint(cam, relX, s * (lat * roadScale), 0);
    const sc = pt.scale * 1.2;
    const lw = Math.max(0.9, 1.45 * sc);
    const cols = ['#1E3A8A', '#A84432', '#174E3B'];
    for (let i = 0; i < 2; i++) {
      const bx = pt.x + (i === 0 ? -9 : 7) * sc;
      const by = pt.y;
      ctx.fillStyle = 'rgba(30, 27, 24, 0.2)';
      ctx.beginPath();
      ctx.ellipse(bx, by + 1 * sc, 7 * sc, 2.5 * sc, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = mixHexColor(cols[(prop.variant + i) % cols.length], fogColor, fogMix * 0.8);
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.roundRect?.(bx - 6 * sc, by - 16 * sc, 12 * sc, 15 * sc, 3 * sc);
      if (!ctx.roundRect) ctx.rect(bx - 6 * sc, by - 16 * sc, 12 * sc, 15 * sc);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = mixHexColor(PALETTE.marigoldGold, fogColor, fogMix * 0.8);
      ctx.fillRect(bx - 4 * sc, by - 11.5 * sc, 8 * sc, 4 * sc);
    }
    return;
  }

  // FRIENDS_GROUP — organically proportioned neighbourhood kids cheering & chatting
  const friendsLat = prop.lateralOffset ?? 2.74;
  const base = projectPoint(cam, relX, s * (friendsLat * roadScale), 0);
  const sc = base.scale * 1.08;
  const lw = Math.max(0.8, 1.35 * sc);
  const shirts = ['#E2B43B', '#0D9488', '#C8372D'];
  for (let i = 0; i < 3; i++) {
    const fx = base.x + (i - 1) * 14 * sc;
    const fy = base.y + (i === 1 ? -2 : 0) * sc;
    const fh = i === 1 ? 30 * sc : 33 * sc;

    // Ground shadow
    ctx.fillStyle = 'rgba(30, 27, 24, 0.2)';
    ctx.beginPath();
    ctx.ellipse(fx, fy + 1 * sc, 6 * sc, 2.2 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs with trousers/shorts
    ctx.fillStyle = mixHexColor('#1E293B', fogColor, fogMix);
    ctx.beginPath();
    ctx.roundRect?.(fx - 3.6 * sc, fy - 14 * sc, 3 * sc, 14 * sc, 1 * sc);
    ctx.roundRect?.(fx + 0.6 * sc, fy - 14 * sc, 3 * sc, 14 * sc, 1 * sc);
    if (!ctx.roundRect) {
      ctx.rect(fx - 3.6 * sc, fy - 14 * sc, 3 * sc, 14 * sc);
      ctx.rect(fx + 0.6 * sc, fy - 14 * sc, 3 * sc, 14 * sc);
    }
    ctx.fill();

    // Rounded shirt shoulders & arms
    const shirt = mixHexColor(shirts[(prop.variant + i) % shirts.length], fogColor, fogMix);
    ctx.fillStyle = shirt;
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(fx - 5 * sc, fy - 14 * sc);
    ctx.quadraticCurveTo(fx - 7.5 * sc, fy - fh + 3 * sc, fx - 4.5 * sc, fy - fh);
    ctx.lineTo(fx + 4.5 * sc, fy - fh);
    ctx.quadraticCurveTo(fx + 7.5 * sc, fy - fh + 3 * sc, fx + 5 * sc, fy - 14 * sc);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Raised waving hand on center friend
    if (i === 1) {
      ctx.strokeStyle = mixHexColor('#D99B66', fogColor, fogMix);
      ctx.lineWidth = Math.max(1.2, 2.4 * sc);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fx + 5 * sc, fy - fh + 4 * sc);
      ctx.lineTo(fx + 10 * sc, fy - fh - 5 * sc);
      ctx.stroke();
    }

    // Head + hair silhouette
    ctx.fillStyle = mixHexColor('#D99B66', fogColor, fogMix);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(fx, fy - fh - 4.5 * sc, 4.6 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(fx, fy - fh - 5.8 * sc, 4.4 * sc, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
  }
}
