import * as THREE from 'three';
import { PALETTE } from '../palette';
import type { ShopIdentity } from '../shops';
import { getBakedSignboardTexture, getBakedTeaStallTexture } from '../signboardCache';

export interface ProceduralTextureSet {
  asphaltAlbedo: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  brickLaneAlbedo: THREE.CanvasTexture;
  brickLaneBump: THREE.CanvasTexture;
  mudRoadAlbedo: THREE.CanvasTexture;
  mudRoadBump: THREE.CanvasTexture;
  bambooDeckAlbedo: THREE.CanvasTexture;
  bambooDeckBump: THREE.CanvasTexture;
  footpathAlbedo: THREE.CanvasTexture;
  footpathBump: THREE.CanvasTexture;
  brickWallAlbedo: THREE.CanvasTexture;
  brickWallBump: THREE.CanvasTexture;
  tinRoofAlbedo: THREE.CanvasTexture;
  tinRoofBump: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  juteAlbedo: THREE.CanvasTexture;
  juteBump: THREE.CanvasTexture;
  nakshiAlbedo: THREE.CanvasTexture;
  goldSackAlbedo: THREE.CanvasTexture;
  riverSackAlbedo: THREE.CanvasTexture;
  rickshawArtAlbedo: THREE.CanvasTexture;
  truckArtAlbedo: THREE.CanvasTexture;
  teaSignTexture: THREE.CanvasTexture;
  busBoardTexture: THREE.CanvasTexture;
  shopSignCache: Map<string, THREE.CanvasTexture>;
  landmarkPlaqueCache: Map<string, THREE.CanvasTexture>;
  getShopSignTexture: (shop: ShopIdentity) => THREE.CanvasTexture;
  getLandmarkPlaqueTexture: (
    id: string,
    nameBn: string,
    nameEn: string,
    accentHex: string,
    yearBuilt?: string
  ) => THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function seededNoise(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy = 8): ProceduralTextureSet {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));
  const disposable: THREE.Texture[] = [];
  const track = (tex: THREE.CanvasTexture): THREE.CanvasTexture => {
    disposable.push(tex);
    return tex;
  };

  // 1. Asphalt Albedo + Bump + Roughness (aggregate + wear tracks + micro-cracks)
  const [asphC, asphCtx] = makeCanvas(512, 512);
  const [asphBC, asphBCtx] = makeCanvas(512, 512);
  const [asphRC, asphRCtx] = makeCanvas(512, 512);
  const randA = seededNoise(101);
  asphCtx.fillStyle = '#333842';
  asphCtx.fillRect(0, 0, 512, 512);
  asphBCtx.fillStyle = '#808080';
  asphBCtx.fillRect(0, 0, 512, 512);
  asphRCtx.fillStyle = '#D8D8D8';
  asphRCtx.fillRect(0, 0, 512, 512);

  // Subtle tire polish tracks along road direction (V axis)
  for (const cx of [140, 210, 302, 372]) {
    const grad = asphCtx.createLinearGradient(cx - 28, 0, cx + 28, 0);
    grad.addColorStop(0, 'rgba(34,38,46,0)');
    grad.addColorStop(0.5, 'rgba(28,31,38,0.32)');
    grad.addColorStop(1, 'rgba(34,38,46,0)');
    asphCtx.fillStyle = grad;
    asphCtx.fillRect(cx - 28, 0, 56, 512);
    asphRCtx.fillStyle = 'rgba(155,155,155,0.45)';
    asphRCtx.fillRect(cx - 16, 0, 32, 512);
  }
  for (let i = 0; i < 4200; i++) {
    const x = randA() * 512;
    const y = randA() * 512;
    const sz = 1 + randA() * 2.4;
    const v = Math.floor(38 + randA() * 44);
    asphCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    asphCtx.fillRect(x, y, sz, sz);
    const bv = Math.floor(95 + randA() * 90);
    asphBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    asphBCtx.fillRect(x, y, sz, sz);
  }
  // Fine tar repair cracks
  asphCtx.strokeStyle = 'rgba(20, 22, 27, 0.55)';
  asphCtx.lineWidth = 2;
  for (let k = 0; k < 5; k++) {
    let cx = randA() * 460 + 26;
    let cy = randA() * 380;
    asphCtx.beginPath();
    asphCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (randA() - 0.5) * 34;
      cy += 22 + randA() * 26;
      asphCtx.lineTo(cx, cy);
    }
    asphCtx.stroke();
  }
  const asphaltAlbedo = track(finalizeTexture(asphC, true, aniso, 1, 1));
  const asphaltBump = track(finalizeTexture(asphBC, false, aniso, 1, 1));
  const asphaltRoughness = track(finalizeTexture(asphRC, false, aniso, 1, 1));

  // 2. Red Brick Herringbone / Village Brick Lane
  const [brLaneC, brLaneCtx] = makeCanvas(256, 256);
  const [brLaneBC, brLaneBCtx] = makeCanvas(256, 256);
  const randBL = seededNoise(202);
  brLaneCtx.fillStyle = '#6D4C3D';
  brLaneCtx.fillRect(0, 0, 256, 256);
  brLaneBCtx.fillStyle = '#505050';
  brLaneBCtx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 4;
  const bw = 256 / cols;
  const bh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * bw + offset;
      const by = r * bh;
      const tone = randBL();
      const red = Math.floor(146 + tone * 38);
      const grn = Math.floor(72 + tone * 24);
      const blu = Math.floor(54 + tone * 18);
      brLaneCtx.fillStyle = `rgb(${red},${grn},${blu})`;
      brLaneCtx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
      brLaneBCtx.fillStyle = `rgb(${Math.floor(168 + tone * 45)},${Math.floor(168 + tone * 45)},${Math.floor(168 + tone * 45)})`;
      brLaneBCtx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
    }
  }
  const brickLaneAlbedo = track(finalizeTexture(brLaneC, true, aniso, 3, 2));
  const brickLaneBump = track(finalizeTexture(brLaneBC, false, aniso, 3, 2));

  // 3. Rural Packed Mud Road
  const [mudC, mudCtx] = makeCanvas(256, 256);
  const [mudBC, mudBCtx] = makeCanvas(256, 256);
  const randM = seededNoise(303);
  mudCtx.fillStyle = '#8F6F49';
  mudCtx.fillRect(0, 0, 256, 256);
  mudBCtx.fillStyle = '#808080';
  mudBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = randM() * 256;
    const y = randM() * 256;
    const w = 2 + randM() * 6;
    const h = 2 + randM() * 14;
    const d = (randM() - 0.5) * 32;
    mudCtx.fillStyle = `rgb(${Math.floor(142 + d)},${Math.floor(110 + d * 0.8)},${Math.floor(72 + d * 0.6)})`;
    mudCtx.fillRect(x, y, w, h);
    const bv = Math.floor(128 + d * 2);
    mudBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    mudBCtx.fillRect(x, y, w, h);
  }
  const mudRoadAlbedo = track(finalizeTexture(mudC, true, aniso, 2, 1));
  const mudRoadBump = track(finalizeTexture(mudBC, false, aniso, 2, 1));

  // 4. Split Bamboo Bridge Deck
  const [bamC, bamCtx] = makeCanvas(256, 256);
  const [bamBC, bamBCtx] = makeCanvas(256, 256);
  const randB = seededNoise(404);
  bamCtx.fillStyle = '#5B4528';
  bamCtx.fillRect(0, 0, 256, 256);
  bamBCtx.fillStyle = '#404040';
  bamBCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    const shade = randB() * 24;
    bamCtx.fillStyle = `rgb(${Math.floor(176 + shade)},${Math.floor(144 + shade * 0.8)},${Math.floor(82 + shade * 0.5)})`;
    bamCtx.fillRect(0, y + 1, 256, 13);
    bamCtx.fillStyle = 'rgba(110, 82, 42, 0.45)';
    bamCtx.fillRect(0, y + 10, 256, 3);
    bamBCtx.fillStyle = '#DCDCDC';
    bamBCtx.fillRect(0, y + 2, 256, 11);
    // Bamboo nodes
    for (let nx = 32; nx < 256; nx += 64) {
      bamCtx.fillStyle = '#8B6B3B';
      bamCtx.fillRect(nx, y + 1, 4, 13);
    }
  }
  // Longitudinal lashing runners
  for (const rx of [28, 128, 228]) {
    bamCtx.fillStyle = '#4A3620';
    bamCtx.fillRect(rx - 4, 0, 8, 256);
  }
  const bambooDeckAlbedo = track(finalizeTexture(bamC, true, aniso, 1, 2));
  const bambooDeckBump = track(finalizeTexture(bamBC, false, aniso, 1, 2));

  // 5. Footpath Concrete Pavers
  const [fpC, fpCtx] = makeCanvas(256, 256);
  const [fpBC, fpBCtx] = makeCanvas(256, 256);
  const randFP = seededNoise(505);
  fpCtx.fillStyle = '#B9B1A2';
  fpCtx.fillRect(0, 0, 256, 256);
  fpBCtx.fillStyle = '#606060';
  fpBCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      const v = Math.floor(178 + (randFP() - 0.5) * 20);
      fpCtx.fillStyle = `rgb(${v + 4},${v},${v - 8})`;
      fpCtx.fillRect(x + 2, y + 2, 60, 60);
      fpBCtx.fillStyle = '#D4D4D4';
      fpBCtx.fillRect(x + 2, y + 2, 60, 60);
    }
  }
  const footpathAlbedo = track(finalizeTexture(fpC, true, aniso, 1, 2));
  const footpathBump = track(finalizeTexture(fpBC, false, aniso, 1, 2));

  // 6. Brick Wall (for Curzon Hall / Old Dhaka / University Halls / Shops)
  const [bwC, bwCtx] = makeCanvas(256, 256);
  const [bwBC, bwBCtx] = makeCanvas(256, 256);
  const randBW = seededNoise(606);
  bwCtx.fillStyle = '#D6CEBF';
  bwCtx.fillRect(0, 0, 256, 256);
  bwBCtx.fillStyle = '#555555';
  bwBCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 16; r++) {
    const off = (r % 2) * 16;
    for (let c = -1; c < 9; c++) {
      const t = randBW();
      bwCtx.fillStyle = `rgb(${Math.floor(172 + t * 30)},${Math.floor(76 + t * 22)},${Math.floor(58 + t * 14)})`;
      bwCtx.fillRect(c * 32 + off + 1.5, r * 16 + 1.5, 29, 13);
      bwBCtx.fillStyle = '#DCDCDC';
      bwBCtx.fillRect(c * 32 + off + 1.5, r * 16 + 1.5, 29, 13);
    }
  }
  const brickWallAlbedo = track(finalizeTexture(bwC, true, aniso, 2, 2));
  const brickWallBump = track(finalizeTexture(bwBC, false, aniso, 2, 2));

  // 7. Corrugated Tin Sheet (Tin House roofs, shop awnings, rural fences)
  const [tinC, tinCtx] = makeCanvas(128, 128);
  const [tinBC, tinBCtx] = makeCanvas(128, 128);
  for (let x = 0; x < 128; x++) {
    const wave = Math.sin((x / 128) * Math.PI * 16) * 0.5 + 0.5;
    const c = Math.floor(165 + wave * 68);
    tinCtx.fillStyle = `rgb(${c},${c + 4},${c + 8})`;
    tinCtx.fillRect(x, 0, 1, 128);
    const b = Math.floor(80 + wave * 150);
    tinBCtx.fillStyle = `rgb(${b},${b},${b})`;
    tinBCtx.fillRect(x, 0, 1, 128);
  }
  const tinRoofAlbedo = track(finalizeTexture(tinC, true, aniso, 2, 1));
  const tinRoofBump = track(finalizeTexture(tinBC, false, aniso, 2, 1));

  // 8. Water Surface Normal/Ripple Texture
  const [watC, watCtx] = makeCanvas(256, 256);
  const randW = seededNoise(707);
  watCtx.fillStyle = '#8080FF';
  watCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = randW() * 256;
    const y = randW() * 256;
    const len = 10 + randW() * 28;
    const shade = Math.floor(110 + randW() * 40);
    watCtx.fillStyle = `rgb(${shade},${shade},255)`;
    watCtx.fillRect(x, y, len, 2);
  }
  const waterNormal = track(finalizeTexture(watC, false, aniso, 4, 4));

  // 9. Jute Sack Weave + Nakshi + Gold + River Sacks
  const buildSackTexture = (
    baseHex: string,
    stripeHex: string,
    motif: 'jute' | 'nakshi' | 'gold' | 'river'
  ) => {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(40, 25, 12, 0.18)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 256; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
    if (motif === 'jute' || motif === 'gold') {
      ctx.fillStyle = stripeHex;
      ctx.fillRect(0, 110, 256, 14);
      ctx.fillStyle = '#C83C3C';
      ctx.fillRect(0, 130, 256, 8);
    } else if (motif === 'nakshi') {
      ctx.strokeStyle = '#C83C3C';
      ctx.lineWidth = 3;
      for (let y = 32; y < 256; y += 64) {
        for (let x = 32; x < 256; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, y - 16);
          ctx.lineTo(x + 16, y);
          ctx.lineTo(x, y + 16);
          ctx.lineTo(x - 16, y);
          ctx.closePath();
          ctx.stroke();
          ctx.fillStyle = '#176B45';
          ctx.beginPath();
          ctx.arc(x, y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (motif === 'river') {
      ctx.strokeStyle = '#F4C542';
      ctx.lineWidth = 4;
      for (let y = 40; y < 240; y += 44) {
        ctx.beginPath();
        for (let x = 0; x <= 256; x += 16) {
          const wy = y + Math.sin((x / 256) * Math.PI * 4) * 8;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
    }
    return track(finalizeTexture(c, true, aniso, 1, 1));
  };

  const juteAlbedo = buildSackTexture('#C89E6C', '#176B45', 'jute');
  const goldSackAlbedo = buildSackTexture('#F4C542', '#176B45', 'gold');
  const nakshiAlbedo = buildSackTexture('#FAF3E0', '#C83C3C', 'nakshi');
  const riverSackAlbedo = buildSackTexture('#1E7A72', '#F4C542', 'river');

  const [jbC, jbCtx] = makeCanvas(256, 256);
  jbCtx.fillStyle = '#808080';
  jbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 6) {
    for (let x = 0; x < 256; x += 6) {
      jbCtx.fillStyle = (x + y) % 12 === 0 ? '#CCCCCC' : '#555555';
      jbCtx.fillRect(x, y, 4, 4);
    }
  }
  const juteBump = track(finalizeTexture(jbC, false, aniso, 1, 1));

  // 10. Rickshaw & Truck Bangladeshi Folk Art Panels
  const [rkC, rkCtx] = makeCanvas(256, 128);
  rkCtx.fillStyle = '#D92638';
  rkCtx.fillRect(0, 0, 256, 128);
  rkCtx.strokeStyle = '#F59E0B';
  rkCtx.lineWidth = 6;
  rkCtx.strokeRect(5, 5, 246, 118);
  rkCtx.fillStyle = '#0D9488';
  rkCtx.fillRect(14, 14, 228, 100);
  // Stylized lotus & stars
  rkCtx.fillStyle = '#FFFDF7';
  rkCtx.beginPath();
  rkCtx.arc(128, 64, 28, 0, Math.PI * 2);
  rkCtx.fill();
  rkCtx.fillStyle = '#F59E0B';
  rkCtx.beginPath();
  rkCtx.arc(128, 64, 18, 0, Math.PI * 2);
  rkCtx.fill();
  rkCtx.fillStyle = '#D92638';
  rkCtx.beginPath();
  rkCtx.arc(64, 64, 14, 0, Math.PI * 2);
  rkCtx.arc(192, 64, 14, 0, Math.PI * 2);
  rkCtx.fill();
  const rickshawArtAlbedo = track(finalizeTexture(rkC, true, aniso, 1, 1));

  const [trC, trCtx] = makeCanvas(256, 128);
  trCtx.fillStyle = '#0F766E';
  trCtx.fillRect(0, 0, 256, 128);
  trCtx.fillStyle = '#F59E0B';
  for (let x = 0; x < 256; x += 32) {
    trCtx.beginPath();
    trCtx.moveTo(x, 128);
    trCtx.lineTo(x + 16, 86);
    trCtx.lineTo(x + 32, 128);
    trCtx.closePath();
    trCtx.fill();
  }
  trCtx.fillStyle = '#D92638';
  trCtx.fillRect(0, 0, 256, 22);
  trCtx.fillStyle = '#FFFDF7';
  trCtx.beginPath();
  trCtx.arc(128, 56, 20, 0, Math.PI * 2);
  trCtx.fill();
  const truckArtAlbedo = track(finalizeTexture(trC, true, aniso, 1, 1));

  // 11. Tea Sign + Bus Destination Board
  const teaBaked = getBakedTeaStallTexture();
  let teaCanvas: HTMLCanvasElement;
  if (teaBaked) {
    teaCanvas = teaBaked.canvas;
  } else {
    const [tc, tctx] = makeCanvas(300, 82);
    tctx.fillStyle = PALETTE.marigoldGold;
    tctx.fillRect(0, 0, 300, 82);
    teaCanvas = tc;
  }
  const teaSignTexture = track(finalizeTexture(teaCanvas, true, aniso, 1, 1));
  teaSignTexture.wrapS = THREE.ClampToEdgeWrapping;
  teaSignTexture.wrapT = THREE.ClampToEdgeWrapping;

  const [busBC, busBCtx] = makeCanvas(256, 48);
  busBCtx.fillStyle = '#18181B';
  busBCtx.fillRect(0, 0, 256, 48);
  busBCtx.strokeStyle = '#F59E0B';
  busBCtx.lineWidth = 3;
  busBCtx.strokeRect(2, 2, 252, 44);
  busBCtx.fillStyle = '#FDE047';
  busBCtx.font = 'bold 20px "Noto Sans Bengali", sans-serif';
  busBCtx.textAlign = 'center';
  busBCtx.textBaseline = 'middle';
  busBCtx.fillText('সদরঘাট · মতিঝিল', 128, 25);
  const busBoardTexture = track(finalizeTexture(busBC, true, aniso, 1, 1));
  busBoardTexture.wrapS = THREE.ClampToEdgeWrapping;
  busBoardTexture.wrapT = THREE.ClampToEdgeWrapping;

  const shopSignCache = new Map<string, THREE.CanvasTexture>();
  const landmarkPlaqueCache = new Map<string, THREE.CanvasTexture>();

  const getShopSignTexture = (shop: ShopIdentity): THREE.CanvasTexture => {
    const cached = shopSignCache.get(shop.shopId);
    if (cached) return cached;
    const baked = getBakedSignboardTexture(shop);
    if (baked) {
      const tex = track(finalizeTexture(baked.canvas, true, aniso, 1, 1));
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      shopSignCache.set(shop.shopId, tex);
      return tex;
    }
    return teaSignTexture;
  };

  const getLandmarkPlaqueTexture = (
    id: string,
    nameBn: string,
    nameEn: string,
    accentHex: string,
    yearBuilt?: string
  ): THREE.CanvasTexture => {
    const key = `${id}_${nameBn}`;
    const cached = landmarkPlaqueCache.get(key);
    if (cached) return cached;

    const [pc, pctx] = makeCanvas(512, 128);
    pctx.fillStyle = '#FAF3E0';
    pctx.fillRect(0, 0, 512, 128);
    pctx.fillStyle = accentHex;
    pctx.fillRect(0, 0, 512, 14);
    pctx.fillRect(0, 114, 512, 14);
    pctx.strokeStyle = '#1E1B18';
    pctx.lineWidth = 5;
    pctx.strokeRect(3, 3, 506, 122);

    pctx.fillStyle = '#1E1B18';
    pctx.textAlign = 'center';
    pctx.textBaseline = 'middle';
    pctx.font = '800 36px "Noto Serif Bengali", "Noto Sans Bengali", sans-serif';
    pctx.fillText(nameBn, 256, 48, 468);
    pctx.fillStyle = '#5C5042';
    pctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    const sub = yearBuilt ? `${nameEn} · Est. ${yearBuilt}` : nameEn;
    pctx.fillText(sub, 256, 90, 468);

    const tex = track(finalizeTexture(pc, true, aniso, 1, 1));
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    landmarkPlaqueCache.set(key, tex);
    return tex;
  };

  return {
    asphaltAlbedo,
    asphaltBump,
    asphaltRoughness,
    brickLaneAlbedo,
    brickLaneBump,
    mudRoadAlbedo,
    mudRoadBump,
    bambooDeckAlbedo,
    bambooDeckBump,
    footpathAlbedo,
    footpathBump,
    brickWallAlbedo,
    brickWallBump,
    tinRoofAlbedo,
    tinRoofBump,
    waterNormal,
    juteAlbedo,
    juteBump,
    nakshiAlbedo,
    goldSackAlbedo,
    riverSackAlbedo,
    rickshawArtAlbedo,
    truckArtAlbedo,
    teaSignTexture,
    busBoardTexture,
    shopSignCache,
    landmarkPlaqueCache,
    getShopSignTexture,
    getLandmarkPlaqueTexture,
    dispose: () => {
      for (const tex of disposable) {
        tex.dispose();
      }
      shopSignCache.clear();
      landmarkPlaqueCache.clear();
    },
  };
}
