import { PALETTE } from './palette';
import type { ShopIdentity } from './shops';

export const BAKED_SIGN_WIDTH = 300;
export const BAKED_SIGN_HEIGHT = 82;
const BAKED_SUPERSAMPLE = 2;
const HEADER_STRIP_HEIGHT = 7;
const SIGN_PADDING_X = 16;
export const SIGN_INNER_MAX_WIDTH = BAKED_SIGN_WIDTH - SIGN_PADDING_X * 2;
export const SIGN_MAX_FONT_PX = 38;
export const SIGN_MIN_FONT_PX = 16;

export interface BakedSignboardTexture {
  canvas: HTMLCanvasElement;
  logicalWidth: number;
  logicalHeight: number;
}

const signboardCache = new Map<string, BakedSignboardTexture>();

export function buildSignboardFont(fontPx: number): string {
  return `700 ${fontPx}px "Shahid Tahmid Tamim", "শহীদ তাহমিদ তামিম", "Noto Sans Bengali", sans-serif`;
}

export function fitSignboardFontSize(
  label: string,
  measureWidth: (fontPx: number) => number,
  maxInnerWidth = SIGN_INNER_MAX_WIDTH
): number {
  for (let px = SIGN_MAX_FONT_PX; px >= SIGN_MIN_FONT_PX; px--) {
    if (measureWidth(px) <= maxInnerWidth) {
      return px;
    }
  }
  return SIGN_MIN_FONT_PX;
}

function createOffscreenSignCanvas(logicalW: number, logicalH: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = logicalW * BAKED_SUPERSAMPLE;
  canvas.height = logicalH * BAKED_SUPERSAMPLE;
  return canvas;
}

function bakeSignboardBitmap(
  key: string,
  label: string,
  bgColor: string,
  borderColor: string,
  textColor: string,
  accentStripColor: string
): BakedSignboardTexture | null {
  const existing = signboardCache.get(key);
  if (existing) return existing;

  const canvas = createOffscreenSignCanvas(BAKED_SIGN_WIDTH, BAKED_SIGN_HEIGHT);
  if (!canvas) return null;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.scale(BAKED_SUPERSAMPLE, BAKED_SUPERSAMPLE);

  // Enamel painted signboard plate + subtle vertical highlight sheen + top sign-painter border band
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, BAKED_SIGN_WIDTH, BAKED_SIGN_HEIGHT);

  const sheen = ctx.createLinearGradient(0, 0, 0, BAKED_SIGN_HEIGHT);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(1, 'rgba(30, 27, 24, 0.08)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, BAKED_SIGN_WIDTH, BAKED_SIGN_HEIGHT);

  ctx.fillStyle = accentStripColor;
  ctx.fillRect(0, 0, BAKED_SIGN_WIDTH, HEADER_STRIP_HEIGHT);

  // Outer metal/wooden frame + crisp inner sign-painter hairline rule
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3.6;
  ctx.strokeRect(1.8, 1.8, BAKED_SIGN_WIDTH - 3.6, BAKED_SIGN_HEIGHT - 3.6);

  ctx.strokeStyle = borderColor;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(7, HEADER_STRIP_HEIGHT + 4, BAKED_SIGN_WIDTH - 14, BAKED_SIGN_HEIGHT - HEADER_STRIP_HEIGHT - 9);
  ctx.globalAlpha = 1;

  // Corner brass/iron mounting rivets
  ctx.fillStyle = borderColor;
  for (const [rx, ry] of [
    [11, 16],
    [BAKED_SIGN_WIDTH - 11, 16],
    [11, BAKED_SIGN_HEIGHT - 9],
    [BAKED_SIGN_WIDTH - 11, BAKED_SIGN_HEIGHT - 9],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Baked static Bengali typography measured once at bake time
  const staticFontPx = fitSignboardFontSize(label, (px) => {
    ctx.font = buildSignboardFont(px);
    return ctx.measureText(label).width;
  });

  ctx.beginPath();
  ctx.rect(
    SIGN_PADDING_X - 4,
    HEADER_STRIP_HEIGHT + 2,
    BAKED_SIGN_WIDTH - (SIGN_PADDING_X - 4) * 2,
    BAKED_SIGN_HEIGHT - HEADER_STRIP_HEIGHT - 6
  );
  ctx.clip();

  ctx.fillStyle = textColor;
  ctx.font = buildSignboardFont(staticFontPx);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    label,
    BAKED_SIGN_WIDTH * 0.5,
    HEADER_STRIP_HEIGHT + (BAKED_SIGN_HEIGHT - HEADER_STRIP_HEIGHT) * 0.5 + 1.5,
    SIGN_INNER_MAX_WIDTH
  );

  ctx.restore();

  const baked: BakedSignboardTexture = {
    canvas,
    logicalWidth: BAKED_SIGN_WIDTH,
    logicalHeight: BAKED_SIGN_HEIGHT,
  };
  signboardCache.set(key, baked);
  return baked;
}

export function getBakedSignboardTexture(shop: ShopIdentity): BakedSignboardTexture | null {
  return bakeSignboardBitmap(
    shop.shopId,
    shop.nameBn,
    shop.signboard.bgColor,
    shop.signboard.borderColor,
    shop.signboard.textColor,
    shop.signboard.accentStripColor
  );
}

export function getBakedTeaStallTexture(): BakedSignboardTexture | null {
  return bakeSignboardBitmap(
    'static_tea_stall_sign',
    'চা ও নাস্তা',
    PALETTE.marigoldGold,
    PALETTE.ink,
    PALETTE.ink,
    PALETTE.peacockTeal
  );
}
