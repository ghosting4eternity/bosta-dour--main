import { useEffect, useRef } from 'react';
import {
  DEFAULT_EQUIPPED_COSMETICS,
  getCosmeticById,
  type EquippedCosmetics,
} from '../game/cosmetics';
import { drawRunnerFigureLocal } from '../game/sprites/playerSprite';

interface CosmeticPreviewProps {
  equipped?: EquippedCosmetics;
  highlightItemId?: string;
  width?: number;
  height?: number;
  animate?: boolean;
  className?: string;
}

export function CosmeticPreview({
  equipped = DEFAULT_EQUIPPED_COSMETICS,
  highlightItemId,
  width = 88,
  height = 98,
  animate = false,
  className = '',
}: CosmeticPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const previewLoadout: EquippedCosmetics = (() => {
    if (!highlightItemId) return equipped;
    const item = getCosmeticById(highlightItemId);
    if (!item) return equipped;
    return {
      ...DEFAULT_EQUIPPED_COSMETICS,
      [item.category]: item.id,
    };
  })();

  const useStaticDefaultPng = !highlightItemId;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    let rafId = 0;

    const drawFrame = (timeSec: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Subtle warm ground ellipse
      ctx.fillStyle = 'rgba(41, 37, 31, 0.14)';
      ctx.beginPath();
      ctx.ellipse(width * 0.5, height * 0.86, width * 0.28, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      const bob = animate ? Math.abs(Math.sin(timeSec * 4.2)) * 5 : 0;
      const scale = Math.min(width / 82, height / 106);

      ctx.save();
      ctx.translate(width * 0.5, height * 0.84 - bob);
      ctx.scale(scale, scale);
      drawRunnerFigureLocal(
        ctx,
        'idle',
        0,
        false,
        previewLoadout,
        timeSec,
        useStaticDefaultPng
      );
      ctx.restore();
    };

    drawFrame(0);

    if (animate) {
      const tick = (now: number) => {
        drawFrame(now / 1000);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [
    animate,
    height,
    previewLoadout.character,
    previewLoadout.hat,
    previewLoadout.sack,
    previewLoadout.shirt,
    useStaticDefaultPng,
    width,
  ]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      className={`block shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
}
