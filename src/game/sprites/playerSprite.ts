import { getPlayerCharacterImage } from '../assets';
import {
  DEFAULT_EQUIPPED_COSMETICS,
  getCosmeticById,
  isStarterDefaultLoadout,
  type EquippedCosmetics,
} from '../cosmetics';
import { PALETTE } from '../palette';
import { type PerspectiveCamera, projectPoint } from '../perspective';
import type { PlayerAnimState, PlayerState } from '../types';

export interface PlayerVisualParams {
  z: number;
  vz: number;
  playerState: PlayerState;
  speedMult: number;
  scaleX: number;
  scaleY: number;
  invulnTimer: number;
  hitFlashTimer: number;
  isTitle: boolean;
  cosmetics?: EquippedCosmetics;
}

export function resolvePlayerAnimState(params: PlayerVisualParams): PlayerAnimState {
  if (params.playerState === 'DEAD') return 'gameover';
  if (params.playerState === 'STUMBLE') {
    return params.speedMult > 0.72 ? 'recovering' : 'stumbling';
  }
  if (params.isTitle) return 'idle';
  if (params.z > 32) return 'jumping';
  if (params.z > 4 && params.vz < -160) return 'landing';
  return 'hopping';
}

function drawEquippedHat(
  ctx: CanvasRenderingContext2D,
  hatId: string,
  headTopY: number,
  isFlash: boolean
): void {
  if (hatId === 'hat_none') return;
  const hat = getCosmeticById(hatId);
  if (!hat) return;

  const primary = isFlash ? PALETTE.chalkWhite : hat.visual.primary;
  const secondary = isFlash ? PALETTE.chalkWhite : hat.visual.secondary;
  const accent = isFlash ? PALETTE.chalkWhite : hat.visual.accent;

  ctx.save();
  ctx.strokeStyle = '#1E1B18';
  ctx.lineWidth = 2.1;

  if (hat.visual.pattern === 'nakshi') {
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(-14, headTopY + 5);
    ctx.quadraticCurveTo(-13, headTopY - 12, 0, headTopY - 13);
    ctx.quadraticCurveTo(13, headTopY - 12, 14, headTopY + 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = secondary;
    ctx.fillRect(-13.5, headTopY + 0.5, 27, 4.5);
    ctx.strokeRect(-13.5, headTopY + 0.5, 27, 4.5);

    ctx.fillStyle = accent;
    for (const dx of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.moveTo(dx, headTopY - 8);
      ctx.lineTo(dx + 3, headTopY - 4);
      ctx.lineTo(dx, headTopY);
      ctx.lineTo(dx - 3, headTopY - 4);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.arc(0, headTopY + 5, 14.2, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.fillRect(-13.8, headTopY + 2.5, 27.6, 3.2);
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.arc(0, headTopY - 9.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawRunnerFigureLocal(
  ctx: CanvasRenderingContext2D,
  anim: PlayerAnimState,
  z: number,
  isFlash: boolean,
  cosmetics: EquippedCosmetics,
  timeSec: number,
  allowBasePng = true
): void {
  const spriteImg = allowBasePng && isStarterDefaultLoadout(cosmetics) ? getPlayerCharacterImage() : null;
  if (spriteImg) {
    const srcW = spriteImg.naturalWidth;
    const srcH = Math.round(spriteImg.naturalHeight * 0.955);
    const drawH = 98;
    const drawW = drawH * (srcW / srcH);
    if (isFlash && 'filter' in ctx) {
      ctx.filter = 'brightness(2.1) saturate(0.35)';
    }
    ctx.drawImage(spriteImg, 0, 0, srcW, srcH, -drawW * 0.5, 10 - drawH, drawW, drawH);
    return;
  }

  const sackItem = getCosmeticById(cosmetics.sack) ?? getCosmeticById(DEFAULT_EQUIPPED_COSMETICS.sack)!;
  const charItem =
    getCosmeticById(cosmetics.character) ?? getCosmeticById(DEFAULT_EQUIPPED_COSMETICS.character)!;
  const shirtItem =
    getCosmeticById(cosmetics.shirt) ?? getCosmeticById(DEFAULT_EQUIPPED_COSMETICS.shirt)!;

  const sackPrimary = isFlash ? PALETTE.chalkWhite : sackItem.visual.primary;
  const sackSecondary = isFlash ? PALETTE.chalkWhite : sackItem.visual.secondary;
  const sackAccent = isFlash ? PALETTE.chalkWhite : sackItem.visual.accent;

  const skinColor = isFlash ? PALETTE.chalkWhite : charItem.visual.primary;
  const hairColor = isFlash ? PALETTE.chalkWhite : charItem.visual.secondary;
  const bandColor = isFlash ? PALETTE.chalkWhite : charItem.visual.accent;

  const shirtPrimary = isFlash ? PALETTE.chalkWhite : shirtItem.visual.primary;
  const shirtSecondary = isFlash ? PALETTE.chalkWhite : shirtItem.visual.secondary;
  const shirtAccent = isFlash ? PALETTE.chalkWhite : shirtItem.visual.accent;

  const ink = '#1E1B18';

  if (anim === 'jumping' || anim === 'landing') {
    ctx.fillStyle = '#F5EEDB';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.9;
    for (const fx of [-8, 8]) {
      ctx.beginPath();
      ctx.ellipse(fx, 8, 5.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // 1. Equipped Jute Sack (বস্তা) with natural cloth hip creases & bunched drawstring cuff
  ctx.fillStyle = sackPrimary;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-20, -34);
  ctx.bezierCurveTo(-27, -18, -24, -2, -19, 6);
  ctx.quadraticCurveTo(-12, 10.5, 0, 10.5);
  ctx.quadraticCurveTo(12, 10.5, 19, 6);
  ctx.bezierCurveTo(24, -2, 27, -18, 20, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!isFlash) {
    // Right-side oblique shadow fold + left-side warm highlight fold
    ctx.fillStyle = sackSecondary;
    ctx.globalAlpha = sackItem.visual.pattern === 'nakshi' ? 0.14 : 0.32;
    ctx.beginPath();
    ctx.moveTo(3, -33);
    ctx.quadraticCurveTo(22, -12, 17, 4);
    ctx.quadraticCurveTo(7, 9, -2, 8);
    ctx.quadraticCurveTo(8, -10, 3, -33);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Subtle cloth pinch creases along sack waist
    ctx.strokeStyle = 'rgba(30, 27, 24, 0.25)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-16, -22);
    ctx.quadraticCurveTo(-8, -17, -12, -8);
    ctx.moveTo(15, -21);
    ctx.quadraticCurveTo(9, -14, 13, -5);
    ctx.stroke();

    if (sackItem.visual.pattern === 'nakshi') {
      ctx.strokeStyle = sackSecondary;
      ctx.lineWidth = 1.5;
      for (const dy of [-20, -6]) {
        for (const dx of [-10, 0, 10]) {
          ctx.beginPath();
          ctx.moveTo(dx, dy - 4.2);
          ctx.lineTo(dx + 3.8, dy);
          ctx.lineTo(dx, dy + 4.2);
          ctx.lineTo(dx - 3.8, dy);
          ctx.closePath();
          ctx.stroke();
        }
      }
      ctx.strokeStyle = sackAccent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-17, 3);
      ctx.quadraticCurveTo(0, 7, 17, 3);
      ctx.stroke();
    } else if (sackItem.visual.pattern === 'river') {
      ctx.strokeStyle = sackAccent;
      ctx.lineWidth = 1.7;
      for (const wy of [-19, -9, 1]) {
        ctx.beginPath();
        ctx.moveTo(-17, wy);
        ctx.quadraticCurveTo(-6, wy - 4, 0, wy);
        ctx.quadraticCurveTo(6, wy + 4, 17, wy);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = sackItem.visual.pattern === 'gold' ? 'rgba(128, 97, 59, 0.34)' : 'rgba(66, 40, 18, 0.22)';
      ctx.lineWidth = 1.2;
      for (const wx of [-11, -3, 5, 12]) {
        ctx.beginPath();
        ctx.moveTo(wx, -24);
        ctx.quadraticCurveTo(wx * 1.08, -9, wx * 0.85, 5);
        ctx.stroke();
      }
      for (const wy of [-18, -9, 0]) {
        ctx.beginPath();
        ctx.moveTo(-16, wy);
        ctx.quadraticCurveTo(0, wy + 3, 16, wy);
        ctx.stroke();
      }
    }

    // Folded sack rim cuff + knotted jute tie
    ctx.fillStyle = sackPrimary;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(0, -33, 21, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = sackAccent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-19, -29);
    ctx.quadraticCurveTo(0, -23.5, 19, -29);
    ctx.stroke();
  }

  // 2. Tailored Shirt / Panjabi (জামা) with curved shoulder yoke
  ctx.fillStyle = shirtPrimary;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-13, -34);
  ctx.quadraticCurveTo(-18, -46, -17, -54);
  ctx.quadraticCurveTo(0, -58, 17, -54);
  ctx.quadraticCurveTo(18, -46, 13, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!isFlash) {
    if (shirtItem.visual.pattern === 'panjabi') {
      ctx.fillStyle = shirtSecondary;
      ctx.fillRect(-3.5, -55, 7, 17);
      ctx.strokeStyle = shirtAccent;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-3.5, -55, 7, 17);
      ctx.fillStyle = shirtAccent;
      ctx.fillRect(-6, -57, 12, 3.5);
    } else if (shirtItem.visual.pattern === 'flag') {
      ctx.fillStyle = shirtSecondary;
      ctx.beginPath();
      ctx.arc(0, -45, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shirtAccent;
      ctx.fillRect(-15, -54, 30, 3.8);
    } else {
      ctx.fillStyle = shirtSecondary;
      ctx.beginPath();
      ctx.moveTo(-15, -53);
      ctx.lineTo(15, -53);
      ctx.lineTo(14, -46.5);
      ctx.lineTo(-14, -46.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = shirtAccent;
      ctx.fillRect(-3.2, -45, 6.4, 7.5);
    }
  }

  // 3. Natural bent arms holding sack cuff / balancing
  let armYOffset = 0;
  let armSpread = 24;
  if (anim === 'jumping') {
    armYOffset = -14;
    armSpread = 27;
  } else if (anim === 'landing') {
    armYOffset = 6;
    armSpread = 25;
  } else if (anim === 'stumbling') {
    armYOffset = Math.sin(timeSec * 24) * 10;
    armSpread = 29;
  } else if (anim === 'recovering') {
    armYOffset = -6 + Math.sin(timeSec * 14) * 4;
  } else if (anim === 'idle') {
    armYOffset = Math.sin(timeSec * 3.5) * 2.5;
  } else {
    armYOffset = z > 10 ? -8 : 3;
  }

  // Short sleeve cuffs
  ctx.fillStyle = shirtPrimary;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(dir * 16.5, -50, 4.5, 3.8, dir * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.strokeStyle = ink;
  ctx.lineWidth = 6.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16, -49);
  ctx.lineTo(-armSpread, -35 + armYOffset);
  ctx.moveTo(16, -49);
  ctx.lineTo(armSpread, -35 + (anim === 'stumbling' ? -armYOffset : armYOffset));
  ctx.stroke();

  ctx.strokeStyle = skinColor;
  ctx.lineWidth = 4.2;
  ctx.stroke();

  // 4. Head, Hair & Ribbon Headband
  ctx.fillStyle = skinColor;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, -69, 13.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = hairColor;
  ctx.beginPath();
  ctx.arc(0, -71, 13.4, Math.PI * 0.86, Math.PI * 2.14);
  ctx.fill();

  if (cosmetics.hat === 'hat_none') {
    const ribbonWave = Math.sin(timeSec * (anim === 'idle' ? 3 : 11)) * 3;
    ctx.fillStyle = bandColor;
    ctx.fillRect(-13, -73, 26, 4.8);
    ctx.strokeRect(-13, -73, 26, 4.8);

    ctx.strokeStyle = shirtPrimary;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(12, -70);
    ctx.quadraticCurveTo(19, -70 + ribbonWave, 23, -65 + ribbonWave);
    ctx.stroke();
  }

  drawEquippedHat(ctx, cosmetics.hat, -82, isFlash);
}

export function drawPlayerSprite(
  ctx: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  relX: number,
  lanePos: number,
  params: PlayerVisualParams,
  timeSec: number
): void {
  const anim = resolvePlayerAnimState(params);
  const shadowPt = projectPoint(cam, relX, lanePos, 0);
  const bodyPt = projectPoint(cam, relX, lanePos, params.z);
  const sc = shadowPt.scale;
  const cosmetics = params.cosmetics ?? DEFAULT_EQUIPPED_COSMETICS;

  const shadowHeightScale = Math.max(0.32, 1 - params.z / 145);
  ctx.fillStyle = 'rgba(30, 27, 24, 0.36)';
  ctx.beginPath();
  ctx.ellipse(
    shadowPt.x,
    shadowPt.y + 4 * sc,
    28 * sc * shadowHeightScale,
    10.5 * sc * shadowHeightScale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  ctx.save();
  if (params.invulnTimer > 0 && Math.floor(timeSec * 16) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  ctx.translate(bodyPt.x, bodyPt.y);
  ctx.scale(sc * 1.24 * params.scaleX, sc * 1.24 * params.scaleY);

  if (anim === 'gameover') {
    ctx.rotate(-0.56);
    ctx.translate(-8, 8);
  } else if (anim === 'stumbling') {
    ctx.rotate(Math.sin(timeSec * 25) * 0.22);
  } else if (anim === 'recovering') {
    ctx.rotate(Math.sin(timeSec * 16) * 0.09);
  } else if (anim === 'jumping') {
    ctx.rotate(Math.sin(timeSec * 8) * 0.04);
  }

  const isFlash = params.hitFlashTimer > 0;

  const onlyHatChanged =
    cosmetics.sack === DEFAULT_EQUIPPED_COSMETICS.sack &&
    cosmetics.character === DEFAULT_EQUIPPED_COSMETICS.character &&
    cosmetics.shirt === DEFAULT_EQUIPPED_COSMETICS.shirt;
  const spriteImg = onlyHatChanged ? getPlayerCharacterImage() : null;

  if (spriteImg) {
    const srcW = spriteImg.naturalWidth;
    const srcH = Math.round(spriteImg.naturalHeight * 0.955);
    const drawH = 98;
    const drawW = drawH * (srcW / srcH);
    if (isFlash && 'filter' in ctx) {
      ctx.filter = 'brightness(2.1) saturate(0.35)';
    }
    ctx.drawImage(spriteImg, 0, 0, srcW, srcH, -drawW * 0.5, 10 - drawH, drawW, drawH);
    if ('filter' in ctx) ctx.filter = 'none';
    drawEquippedHat(ctx, cosmetics.hat, -84, isFlash);
    ctx.restore();
    return;
  }

  drawRunnerFigureLocal(ctx, anim, params.z, isFlash, cosmetics, timeSec, false);
  ctx.restore();
}
