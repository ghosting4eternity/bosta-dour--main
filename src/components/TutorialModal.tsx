import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import type { EquippedCosmetics } from '../game/cosmetics';
import { BostaEngine } from '../game/engine';
import type { Language } from '../game/i18n';
import {
  ARROW_KEYCAPS,
  classifyTutorialSwipe,
  KEYBOARD_MAIN_ROWS,
  MANUAL_CONTROLS,
  MOBILE_GESTURES,
  resolveManualControlByCode,
  resolveManualInputLayout,
  SPACE_KEYCAP,
  type KeycapDef,
  type ManualActionId,
  type ManualInputTier,
} from '../game/manualSpec';
import { MemoryProgressAdapter } from '../game/persistence';
import { renderGame } from '../game/renderer';
import { drawRunnerFigureLocal } from '../game/sprites/playerSprite';

interface TutorialModalProps {
  open: boolean;
  lang: Language;
  equippedCosmetics: EquippedCosmetics;
  onClose: () => void;
}

export function TutorialModal({
  open,
  lang,
  equippedCosmetics,
  onClose,
}: TutorialModalProps) {
  const isEn = lang === 'en';
  const [mode, setMode] = useState<'guide' | 'practice'>('guide');
  const [inputTier, setInputTier] = useState<ManualInputTier>(() =>
    typeof window !== 'undefined' ? resolveManualInputLayout(window.innerWidth) : 'desktop'
  );
  const [mobileKeyboardOpen, setMobileKeyboardOpen] = useState(false);
  const [activeAction, setActiveAction] = useState<ManualActionId>('jump');
  const [lastGestureHint, setLastGestureHint] = useState<string | null>(null);
  const [pressedCode, setPressedCode] = useState<string | null>(null);
  const [demoPaused, setDemoPaused] = useState(false);
  const [demoMuted, setDemoMuted] = useState(false);

  const keyReleaseTimerRef = useRef<number | null>(null);
  const gestureHintTimerRef = useRef<number | null>(null);
  const demoSwipeStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const practiceSwipeStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const demoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const demoStateRef = useRef({
    lane: 0,
    lanePos: 0,
    z: 0,
    vz: 380,
    landingRing: 0,
    pausedPreview: false,
    mutedPreview: false,
  });

  const practiceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const practiceEngineRef = useRef<BostaEngine | null>(null);
  const [practiceStats, setPracticeStats] = useState({
    distance: 0,
    coins: 0,
    jumping: false,
  });

  useEffect(() => {
    const syncTier = () => {
      setInputTier(resolveManualInputLayout(window.innerWidth));
    };
    syncTier();
    window.addEventListener('resize', syncTier);
    return () => window.removeEventListener('resize', syncTier);
  }, []);

  const flashPressedKey = useCallback((code: string) => {
    setPressedCode(code);
    if (keyReleaseTimerRef.current !== null) {
      window.clearTimeout(keyReleaseTimerRef.current);
    }
    keyReleaseTimerRef.current = window.setTimeout(() => {
      setPressedCode(null);
      keyReleaseTimerRef.current = null;
    }, 200);
  }, []);

  const flashGestureHint = useCallback((text: string) => {
    setLastGestureHint(text);
    if (gestureHintTimerRef.current !== null) {
      window.clearTimeout(gestureHintTimerRef.current);
    }
    gestureHintTimerRef.current = window.setTimeout(() => {
      setLastGestureHint(null);
      gestureHintTimerRef.current = null;
    }, 1100);
  }, []);

  const triggerDemoAction = useCallback(
    (actionId: ManualActionId, keyCode?: string, gestureHint?: string) => {
      soundEngine.unlock();
      setActiveAction(actionId);
      if (keyCode) {
        flashPressedKey(keyCode);
      }
      if (gestureHint) {
        flashGestureHint(gestureHint);
      }

      const st = demoStateRef.current;
      if (actionId === 'left') {
        st.lane = Math.max(-1, st.lane - 1);
        st.pausedPreview = false;
        setDemoPaused(false);
        soundEngine.playLaneSwitch();
      } else if (actionId === 'right') {
        st.lane = Math.min(1, st.lane + 1);
        st.pausedPreview = false;
        setDemoPaused(false);
        soundEngine.playLaneSwitch();
      } else if (actionId === 'jump') {
        st.vz = 610;
        st.pausedPreview = false;
        setDemoPaused(false);
        soundEngine.playHop(true);
      } else if (actionId === 'fall') {
        if (st.z < 20) st.z = 64;
        st.vz = -840;
        st.pausedPreview = false;
        setDemoPaused(false);
        soundEngine.playHop(false);
      } else if (actionId === 'pause') {
        st.pausedPreview = !st.pausedPreview;
        setDemoPaused(st.pausedPreview);
        soundEngine.playUiClick();
      } else if (actionId === 'mute') {
        st.mutedPreview = !st.mutedPreview;
        setDemoMuted(st.mutedPreview);
        soundEngine.playUiClick();
      }
    },
    [flashGestureHint, flashPressedKey]
  );

  const handleDemoPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    demoSwipeStartRef.current = { x: e.clientX, y: e.clientY, time: performance.now() };
  };

  const handleDemoPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = demoSwipeStartRef.current;
    demoSwipeStartRef.current = null;
    if (!start) return;
    const action = classifyTutorialSwipe(
      e.clientX - start.x,
      e.clientY - start.y,
      performance.now() - start.time
    );
    if (!action) return;
    const hintText =
      action === 'left'
        ? isEn
          ? 'Swiped Left'
          : 'বামে সোয়াইপ'
        : action === 'right'
          ? isEn
            ? 'Swiped Right'
            : 'ডানে সোয়াইপ'
          : action === 'jump'
            ? isEn
              ? 'Tap / Swipe Up'
              : 'উঁচু লাফ'
            : isEn
              ? 'Swiped Down'
              : 'নিচে সোয়াইপ';
    triggerDemoAction(action, undefined, hintText);
  };

  const handlePracticePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    practiceSwipeStartRef.current = { x: e.clientX, y: e.clientY, time: performance.now() };
  };

  const handlePracticePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = practiceSwipeStartRef.current;
    practiceSwipeStartRef.current = null;
    const pe = practiceEngineRef.current;
    if (!start || !pe) return;
    const action = classifyTutorialSwipe(
      e.clientX - start.x,
      e.clientY - start.y,
      performance.now() - start.time
    );
    if (action === 'left') pe.requestLaneSwitch(-1);
    else if (action === 'right') pe.requestLaneSwitch(1);
    else if (action === 'jump') pe.requestHighHop();
    else if (action === 'fall') pe.requestFastFall();
  };

  useEffect(() => {
    if (!open) {
      setMode('guide');
      setPressedCode(null);
      setMobileKeyboardOpen(false);
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (mode === 'guide') {
        const matched = resolveManualControlByCode(e.code);
        if (matched) {
          e.preventDefault();
          e.stopPropagation();
          triggerDemoAction(matched.id, e.code);
        }
      } else if (mode === 'practice') {
        const pe = practiceEngineRef.current;
        if (!pe) return;
        if (e.code === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          setMode('guide');
          return;
        }
        if (
          e.code === 'ArrowLeft' ||
          e.code === 'KeyA' ||
          e.code === 'ArrowRight' ||
          e.code === 'KeyD' ||
          e.code === 'ArrowUp' ||
          e.code === 'KeyW' ||
          e.code === 'Space' ||
          e.code === 'ArrowDown' ||
          e.code === 'KeyS' ||
          e.code === 'KeyP' ||
          e.code === 'KeyM'
        ) {
          e.preventDefault();
          e.stopPropagation();
        }
        if (e.repeat) return;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          pe.requestLaneSwitch(-1);
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          pe.requestLaneSwitch(1);
        } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
          pe.requestHighHop();
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          pe.requestFastFall();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [mode, open, triggerDemoAction]);

  useEffect(() => {
    if (!open || mode !== 'guide') return;
    const canvas = demoCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 380;
    const h = 196;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    let rafId = 0;
    let last = performance.now();
    let roadPhase = 0;

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const st = demoStateRef.current;

      if (!st.pausedPreview) {
        roadPhase = (roadPhase + dt * 110) % 28;
        st.lanePos += (st.lane - st.lanePos) * Math.min(1, dt * 13);
        const prevZ = st.z;
        st.vz -= 1460 * dt;
        st.z += st.vz * dt;
        if (st.z <= 0) {
          if (prevZ > 8 && st.vz < -520) {
            st.landingRing = 1;
          }
          st.z = 0;
          st.vz = 365;
        }
        st.landingRing = Math.max(0, st.landingRing - dt * 3.2);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      ctx.fillStyle = '#CFDCE0';
      ctx.fillRect(0, 0, w, 68);
      ctx.fillStyle = '#F5EEDB';
      ctx.fillRect(0, 38, w, 30);

      ctx.fillStyle = '#8F9EA6';
      const skylineBars = [18, 28, 22, 34, 24, 30, 19, 26];
      skylineBars.forEach((bh, idx) => {
        ctx.fillRect(idx * 48 + 4, 68 - bh, 38, bh);
      });

      ctx.fillStyle = '#EAE0C8';
      ctx.fillRect(0, 68, w, h - 68);

      ctx.fillStyle = '#2B2D32';
      ctx.beginPath();
      ctx.moveTo(116, 68);
      ctx.lineTo(264, 68);
      ctx.lineTo(366, h);
      ctx.lineTo(14, h);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#A84432';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(116, 68);
      ctx.lineTo(14, h);
      ctx.moveTo(264, 68);
      ctx.lineTo(366, h);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(245, 238, 219, 0.72)';
      ctx.setLineDash([12, 16]);
      ctx.lineDashOffset = -roadPhase;
      ctx.lineWidth = 2.2;
      for (const offset of [-0.34, 0.34]) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + offset * 74, 70);
        ctx.lineTo(w * 0.5 + offset * 224, h);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      const px = w * 0.5 + st.lanePos * 92;
      const py = 172;
      const shadowScale = Math.max(0.35, 1 - st.z / 138);

      if (st.landingRing > 0.02) {
        ctx.strokeStyle = `rgba(180, 138, 62, ${st.landingRing.toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(
          px,
          py + 5,
          28 + (1 - st.landingRing) * 26,
          9 + (1 - st.landingRing) * 7,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(30, 27, 24, 0.36)';
      ctx.beginPath();
      ctx.ellipse(px, py + 5, 24 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(px, py - st.z * 0.5);
      ctx.scale(0.88, 0.88);
      drawRunnerFigureLocal(
        ctx,
        st.z > 32 ? 'jumping' : 'hopping',
        st.z,
        false,
        equippedCosmetics,
        now / 1000,
        true
      );
      ctx.restore();

      if (st.pausedPreview) {
        ctx.fillStyle = 'rgba(30, 27, 24, 0.58)';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#EAE0C8';
        ctx.strokeStyle = '#1E1B18';
        ctx.lineWidth = 2;
        ctx.fillRect(w * 0.5 - 92, h * 0.5 - 20, 184, 40);
        ctx.strokeRect(w * 0.5 - 92, h * 0.5 - 20, 184, 40);
        ctx.fillStyle = '#1E1B18';
        ctx.font = 'bold 14px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isEn ? 'Paused (P / Esc)' : 'বিরতি চালু (P / Esc)', w * 0.5, h * 0.5 + 5);
      }

      if (st.mutedPreview) {
        ctx.fillStyle = '#A84432';
        ctx.fillRect(w - 114, 10, 104, 24);
        ctx.strokeStyle = '#1E1B18';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(w - 114, 10, 104, 24);
        ctx.fillStyle = '#F5EEDB';
        ctx.font = 'bold 11px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isEn ? 'Sound Off (M)' : 'শব্দ বন্ধ (M)', w - 62, 26);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [equippedCosmetics, isEn, mode, open]);

  useEffect(() => {
    if (!open || mode !== 'practice') return;
    const canvas = practiceCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pe = new BostaEngine({}, new MemoryProgressAdapter());
    pe.setLanguage(lang);
    pe.equippedCosmetics = { ...equippedCosmetics };
    pe.startNewRun('dhaka');
    pe.invulnTimer = 999;
    practiceEngineRef.current = pe;

    const cssW = 580;
    const cssH = 260;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);

    let rafId = 0;
    let last = performance.now();
    let hudTick = 0;

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      pe.invulnTimer = 999;
      if (pe.playerState === 'DEAD' || pe.phase !== 'playing') {
        pe.playerState = 'HOP';
        pe.phase = 'playing';
      }
      pe.step(dt);
      renderGame(ctx, cssW, cssH, pe, now / 1000);

      hudTick += dt;
      if (hudTick >= 0.12) {
        hudTick = 0;
        setPracticeStats({
          distance: Math.floor(pe.playerX),
          coins: pe.coins,
          jumping: pe.z > 28,
        });
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      practiceEngineRef.current = null;
    };
  }, [equippedCosmetics, lang, mode, open]);

  if (!open) return null;

  const isMobileTier = inputTier === 'mobile';
  const activeSpec =
    MANUAL_CONTROLS.find((k) => k.id === activeAction) ?? MANUAL_CONTROLS[2];

  const renderKeycap = (keyDef: KeycapDef, extraClass = '') => {
    const isPressed = pressedCode === keyDef.code;
    const isActionActive = activeAction === keyDef.actionId;

    const widthCls =
      keyDef.wide === 'space'
        ? 'flex-1 min-w-[100px] sm:min-w-[155px]'
        : keyDef.wide === 'esc'
          ? 'w-11 md:w-14'
          : 'w-9 min-[380px]:w-11 md:w-12';

    return (
      <button
        key={keyDef.code}
        type="button"
        data-keycap={keyDef.code}
        data-demo-key={keyDef.actionId}
        aria-pressed={isActionActive}
        onClick={() => triggerDemoAction(keyDef.actionId, keyDef.code)}
        className={`relative h-11 md:h-12 ${widthCls} rounded-lg border-2 border-[#1E1B18] font-mono-num font-extrabold text-xs sm:text-sm flex flex-col items-center justify-center cursor-pointer select-none transition-all ${
          isPressed
            ? 'bg-[#A84432] text-[#F5EEDB] translate-y-[3px] shadow-[0_1px_0_#1E1B18]'
            : isActionActive
              ? 'bg-[#EAE0C8] text-[#1E1B18] ring-2 ring-[#B48A3E] shadow-[0_4px_0_#1E1B18]'
              : 'bg-[#FAF5E8] hover:bg-[#EAE0C8] text-[#1E1B18] shadow-[0_4px_0_#1E1B18]'
        } ${extraClass}`}
      >
        <span>{keyDef.label}</span>
      </button>
    );
  };

  const liveDemoStageCard = (
    <div
      data-testid="tutorial-demo-stage"
      className="p-3 sm:p-4 rounded-xl bg-[#FAF5E8] border-2 border-[#1E1B18]/80 flex flex-col justify-between gap-2.5 sm:gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-xs font-extrabold text-[#5C5042]">
          {isMobileTier
            ? isEn
              ? 'Interactive Touch Preview'
              : 'টাচ ও সোয়াইপ প্রদর্শনী'
            : isEn
              ? 'Live Runner Preview'
              : 'সরাসরি দৌড় প্রদর্শনী'}
        </span>
        <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
          {lastGestureHint && (
            <span
              data-testid="tutorial-gesture-hint"
              className="px-2 py-0.5 rounded bg-[#174E3B] text-[#F5EEDB]"
            >
              {lastGestureHint}
            </span>
          )}
          {demoPaused && (
            <span className="px-1.5 py-0.5 rounded bg-[#1E3148] text-[#F5EEDB]">
              {isEn ? 'Paused' : 'বিরতি'}
            </span>
          )}
          {demoMuted && (
            <span className="px-1.5 py-0.5 rounded bg-[#A84432] text-[#F5EEDB]">
              {isEn ? 'Muted' : 'নিঃশব্দ'}
            </span>
          )}
        </div>
      </div>

      <canvas
        ref={demoCanvasRef}
        data-testid="tutorial-demo-canvas"
        onPointerDown={handleDemoPointerDown}
        onPointerUp={handleDemoPointerUp}
        onPointerCancel={() => {
          demoSwipeStartRef.current = null;
        }}
        className="w-full h-44 sm:h-48 rounded-xl border-2 border-[#1E1B18] bg-[#F5EEDB] touch-none cursor-grab active:cursor-grabbing"
        aria-label={
          isEn
            ? 'Live action preview canvas. Swipe left, right, up, down or tap to test movement.'
            : 'সরাসরি দৌড় প্রদর্শনী ক্যানভাস। বামে, ডানে, উপরে বা নিচে সোয়াইপ অথবা ট্যাপ করুন।'
        }
      />

      {isMobileTier && (
        <div className="text-center text-[11px] font-bold text-[#174E3B] bg-[#174E3B]/10 px-2.5 py-1.5 rounded-lg border border-[#174E3B]/35">
          {isEn
            ? 'Swipe directly on the road above — or tap any gesture card below'
            : 'উপরের রাস্তায় আঙুল দিয়ে সোয়াইপ বা ট্যাপ করে দেখুন — অথবা নিচের কার্ডে চাপুন'}
        </div>
      )}

      {/* Active Control Explanation */}
      <div
        data-testid="tutorial-active-desc"
        className="p-2.5 sm:p-3 rounded-xl bg-[#174E3B]/10 border-2 border-[#174E3B] text-xs sm:text-sm font-bold text-[#1E1B18]"
      >
        <div className="flex items-center justify-between gap-2 mb-0.5">
          <span className="font-display font-extrabold text-[#174E3B]">
            {isEn ? activeSpec.actionEn : activeSpec.actionBn}
          </span>
          <span className="font-mono-num text-[11px] font-extrabold text-[#5C5042]">
            {activeSpec.keysLabel}
          </span>
        </div>
        <p className="font-bengali leading-relaxed text-xs sm:text-[13px]">
          {isEn ? activeSpec.descEn : activeSpec.descBn}
        </p>
      </div>
    </div>
  );

  const keyboardSectionCard = (
    <div
      data-testid="tutorial-keyboard-section"
      className="p-3 sm:p-4 rounded-xl bg-[#EAE0C8] border-2 border-[#1E1B18]/80 flex flex-col justify-between gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-[#174E3B] text-[#F5EEDB] text-[10px] font-extrabold uppercase tracking-wide">
            {isEn ? 'PC · Keyboard' : 'পিসি · কী-বোর্ড'}
          </span>
          <span className="text-xs font-extrabold text-[#1E1B18]">
            {isEn
              ? 'Interactive Arcade Keyboard (Click or Press Keys)'
              : 'ইন্টারেক্টিভ কী-বোর্ড (চাপুন অথবা ক্লিক করুন)'}
          </span>
        </div>
        <span className="px-2 py-0.5 rounded bg-[#1E3148] text-[#F5EEDB] font-mono-num text-[11px] font-bold">
          {activeSpec.keysLabel}
        </span>
      </div>

      {/* Realistic Staggered Keyboard Housing */}
      <div
        className="p-2.5 sm:p-4 rounded-xl bg-[#272320] border-2 border-[#1E1B18] shadow-inner space-y-2 sm:space-y-2.5 overflow-x-auto"
        role="group"
        aria-label={isEn ? 'Interactive Keyboard Controls' : 'ইন্টারেক্টিভ কী-বোর্ড'}
      >
        <div className="min-w-[250px] space-y-2 sm:space-y-2.5">
          {/* Top Row: Esc + W + P */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2">
              {renderKeycap(KEYBOARD_MAIN_ROWS[0][0])}
              <div className="w-2 sm:w-6" aria-hidden="true" />
              {renderKeycap(KEYBOARD_MAIN_ROWS[0][1])}
            </div>
            <div>{renderKeycap(KEYBOARD_MAIN_ROWS[0][2])}</div>
          </div>

          {/* Middle Row: A S D + M */}
          <div className="flex items-center justify-between gap-2 pl-2 sm:pl-6">
            <div className="flex items-center gap-1.5 sm:gap-2">
              {renderKeycap(KEYBOARD_MAIN_ROWS[1][0])}
              {renderKeycap(KEYBOARD_MAIN_ROWS[1][1])}
              {renderKeycap(KEYBOARD_MAIN_ROWS[1][2])}
            </div>
            <div>{renderKeycap(KEYBOARD_MAIN_ROWS[1][3])}</div>
          </div>

          {/* Bottom Row: Spacebar + Inverted-T Arrow Cluster */}
          <div className="flex flex-wrap sm:flex-nowrap items-end justify-between gap-2.5 sm:gap-3 pt-1">
            <div className="flex-1 flex items-end gap-2">{renderKeycap(SPACE_KEYCAP)}</div>

            <div className="flex flex-col items-center gap-1.5 shrink-0 ml-auto">
              <div>{renderKeycap(ARROW_KEYCAPS.up)}</div>
              <div className="flex items-center gap-1.5">
                {renderKeycap(ARROW_KEYCAPS.left)}
                {renderKeycap(ARROW_KEYCAPS.down)}
                {renderKeycap(ARROW_KEYCAPS.right)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Visual Control Legend matching the 6 exact controls */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-1.5">
        {MANUAL_CONTROLS.map((ctrl) => {
          const active = ctrl.id === activeAction;
          return (
            <button
              key={ctrl.id}
              type="button"
              onClick={() => triggerDemoAction(ctrl.id, ctrl.codes[0])}
              className={`px-2.5 py-2 rounded-lg border text-left cursor-pointer transition-colors min-h-[44px] ${
                active
                  ? 'bg-[#FAF5E8] border-[#1E1B18] shadow-[0_2px_0_#1E1B18]'
                  : 'bg-[#F5EEDB]/85 border-[#1E1B18]/25 hover:bg-[#FAF5E8]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className="font-mono-num text-[11px] font-extrabold truncate"
                  style={{ color: ctrl.accentHex }}
                >
                  {ctrl.keysLabel}
                </span>
                {active && (
                  <span className="w-2 h-2 rounded-full bg-[#A84432] shrink-0" aria-hidden="true" />
                )}
              </div>
              <div className="font-display text-xs font-extrabold text-[#1E1B18] truncate">
                {isEn ? ctrl.actionEn : ctrl.actionBn}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  const mobileTouchGuideCard = (
    <div
      data-testid="tutorial-touch-section"
      className="p-3 sm:p-4 rounded-xl bg-[#FAF5E8] border-2 border-[#1E1B18]/80 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-[#A84432] text-[#F5EEDB] text-[10px] font-extrabold uppercase tracking-wide">
            {isEn ? 'Mobile & Tablet · Touch' : 'মোবাইল ও ট্যাবলেট · টাচ'}
          </span>
          <h3 className="font-display font-extrabold text-sm sm:text-base text-[#1E1B18]">
            {isEn ? 'Touch & Swipe Gestures' : 'টাচ ও সোয়াইপ নিয়ন্ত্রণ'}
          </h3>
        </div>
        <span className="text-[11px] font-bold text-[#5C5042]">
          {isEn ? 'Tap a card to test' : 'দেখতে কার্ডে ট্যাপ করুন'}
        </span>
      </div>
      <p className="text-[11px] font-semibold text-[#5C5042]">
        {isEn
          ? 'Additional touch controls for phones and tablets — PC plays completely on keyboard.'
          : 'ফোন ও ট্যাবলেটের জন্য অতিরিক্ত টাচ জেসচার — পিসি সংস্করণ সম্পূর্ণ কী-বোর্ডেই খেলা যায়।'}
      </p>

      {/* Swipe left/right directional cards + Up/Tap + Down */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {MOBILE_GESTURES.map((g) => (
          <button
            key={g.id}
            type="button"
            data-touch-gesture={g.id}
            onClick={() => {
              if (g.id === 'swipe_lr') {
                const nextAction = demoStateRef.current.lane >= 0 ? 'left' : 'right';
                triggerDemoAction(
                  nextAction,
                  undefined,
                  nextAction === 'left'
                    ? isEn
                      ? 'Left Lane'
                      : 'বাম লেন'
                    : isEn
                      ? 'Right Lane'
                      : 'ডান লেন'
                );
              } else {
                triggerDemoAction(g.actionId, undefined, isEn ? g.gestureEn : g.gestureBn);
              }
            }}
            className="flex sm:flex-col items-center sm:items-start gap-3 sm:gap-2 p-2.5 rounded-xl bg-[#F5EEDB] hover:bg-[#EAE0C8] border-2 border-[#1E1B18]/30 hover:border-[#1E1B18] cursor-pointer text-left transition-colors min-h-[54px]"
          >
            <svg viewBox="0 0 64 46" className="w-16 h-11 shrink-0" aria-hidden="true">
              <rect x="2" y="2" width="60" height="42" rx="7" fill="#1E1B18" />
              <rect x="6" y="5" width="52" height="36" rx="4" fill="#F5EEDB" />
              {g.id === 'swipe_lr' && (
                <>
                  <path d="M16 23 H48" stroke="#174E3B" strokeWidth="3" strokeLinecap="round" />
                  <path
                    d="M22 17 L15 23 L22 29"
                    fill="none"
                    stroke="#174E3B"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M42 17 L49 23 L42 29"
                    fill="none"
                    stroke="#174E3B"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </>
              )}
              {g.id === 'swipe_up_tap' && (
                <>
                  <circle cx="32" cy="30" r="5" fill="#A84432" />
                  <circle
                    cx="32"
                    cy="30"
                    r="8.5"
                    fill="none"
                    stroke="#A84432"
                    strokeWidth="1.5"
                    opacity="0.6"
                  />
                  <path
                    d="M32 23 V10 M26 16 L32 10 L38 16"
                    fill="none"
                    stroke="#A84432"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </>
              )}
              {g.id === 'swipe_down' && (
                <path
                  d="M32 11 V34 M25 27 L32 34 L39 27"
                  fill="none"
                  stroke="#B48A3E"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </svg>
            <div className="min-w-0">
              <div className="font-display font-extrabold text-xs sm:text-sm text-[#1E1B18]">
                {isEn ? g.gestureEn : g.gestureBn}
              </div>
              <div className="text-[11px] font-bold text-[#174E3B]">
                {isEn ? g.effectEn : g.effectBn}
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Explicit Pause & Sound Touch Actions for Mobile/Tablet Completeness */}
      <div className="grid grid-cols-2 gap-2 pt-0.5">
        <button
          type="button"
          data-demo-key="pause"
          onClick={() => triggerDemoAction('pause', 'KeyP', isEn ? 'Pause' : 'বিরতি')}
          className="px-3 py-2 rounded-xl bg-[#EAE0C8] hover:bg-[#E0D3B4] border border-[#1E1B18]/50 text-xs font-extrabold text-[#1E1B18] cursor-pointer min-h-[44px]"
        >
          {isEn ? 'Test Pause' : 'বিরতি পরীক্ষা'}
        </button>
        <button
          type="button"
          data-demo-key="mute"
          onClick={() => triggerDemoAction('mute', 'KeyM', isEn ? 'Sound Toggle' : 'শব্দ পরীক্ষা')}
          className="px-3 py-2 rounded-xl bg-[#EAE0C8] hover:bg-[#E0D3B4] border border-[#1E1B18]/50 text-xs font-extrabold text-[#1E1B18] cursor-pointer min-h-[44px]"
        >
          {isEn ? 'Test Mute' : 'শব্দ চালু/বন্ধ পরীক্ষা'}
        </button>
      </div>
    </div>
  );

  const practiceLaunchCard = (
    <div className="p-3.5 sm:p-4 rounded-xl bg-[#1E3148] text-[#F5EEDB] border-2 border-[#1E1B18] flex flex-col justify-between gap-2.5">
      <div>
        <h3 className="font-bengali-display font-bold text-sm sm:text-base">
          {isEn ? 'Safe Practice Track' : 'নিরাপদ অনুশীলন মাঠ'}
        </h3>
        <p className="mt-1 text-xs font-medium text-[#F5EEDB]/88 leading-relaxed">
          {isEn
            ? 'Practice 3-lane dodging, jumping, and fast-falling without losing coins or ending a run.'
            : 'কোনো কয়েন না হারিয়ে ঢাকার রাস্তায় ৩-লেনে ডজ, লাফ ও দ্রুত নিচে নামার অনুশীলন করুন।'}
        </p>
      </div>
      <button
        type="button"
        data-start-practice="true"
        onClick={() => {
          soundEngine.playUiClick();
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
          setMode('practice');
        }}
        className="w-full py-2.5 rounded-xl bg-[#B48A3E] hover:bg-[#9D7631] text-[#1E1B18] font-display font-extrabold text-sm border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18] cursor-pointer min-h-[44px]"
      >
        {isEn ? 'Open Practice Track' : 'অনুশীলন শুরু করি'}
      </button>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-1.5 min-[380px]:p-2.5 sm:p-5 bg-[#1E1B18]/55 animate-hb-fade"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl max-h-[95vh] flex flex-col rounded-xl hb-paper-surface border-2 border-[#1E1B18] shadow-[0_6px_0_#1E1B18] overflow-hidden animate-hb-panel">
        {/* Manual Header */}
        <div className="relative flex flex-wrap items-center justify-between gap-2 px-3 sm:px-6 py-2.5 sm:py-3.5 bg-[#EAE0C8] border-b border-[#1E1B18]/25 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="hidden min-[380px]:block w-2 h-8 rounded-full bg-[#A84432] border border-[#1E1B18] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2
                id="tutorial-modal-title"
                className="font-bengali-display font-bold text-lg sm:text-2xl text-[#1E1B18] leading-snug"
              >
                {isEn ? 'How to Play · Control Guide' : 'খেলার নিয়ম · নির্দেশিকা'}
              </h2>
              <p className="mt-0.5 text-[11px] sm:text-sm font-semibold text-[#5C5042]">
                {isMobileTier
                  ? isEn
                    ? 'Swipe on the preview or tap cards to test movement'
                    : 'প্রদর্শনীতে সোয়াইপ করুন অথবা কার্ডে ট্যাপ করে কৌশল দেখুন'
                  : isEn
                    ? 'Press any key or tap controls to see live sack-runner movement'
                    : 'কী-বোর্ডে চাপুন বা প্রতিটি বোতামে ক্লিক করে সরাসরি দৌড়ের কৌশল দেখুন'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              data-tutorial-mode="guide"
              onClick={() => {
                soundEngine.playUiClick();
                setMode('guide');
              }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#1E1B18] text-[11px] sm:text-xs font-extrabold cursor-pointer transition-colors min-h-[36px] ${
                mode === 'guide'
                  ? 'bg-[#1E3148] text-[#F5EEDB] shadow-[0_2px_0_#1E1B18]'
                  : 'bg-[#F5EEDB] text-[#1E1B18] hover:bg-[#FAF5E8]'
              }`}
            >
              {isEn ? 'Controls Guide' : 'নিয়ন্ত্রণ গাইড'}
            </button>

            <button
              type="button"
              data-tutorial-mode="practice"
              onClick={() => {
                soundEngine.playUiClick();
                setMode('practice');
              }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#1E1B18] text-[11px] sm:text-xs font-extrabold cursor-pointer transition-colors min-h-[36px] ${
                mode === 'practice'
                  ? 'bg-[#A84432] text-[#F5EEDB] shadow-[0_2px_0_#1E1B18]'
                  : 'bg-[#F5EEDB] text-[#1E1B18] hover:bg-[#FAF5E8]'
              }`}
            >
              {isEn ? 'Practice Track' : 'অনুশীলন করি'}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close manual' : 'খেলার নিয়ম বন্ধ করুন'}
              className="px-3 sm:px-3.5 py-1.5 rounded-lg bg-[#F5EEDB] hover:bg-[#FAF5E8] border border-[#1E1B18] shadow-[0_2px_0_#1E1B18] text-[11px] sm:text-xs font-extrabold text-[#1E1B18] cursor-pointer min-h-[36px]"
            >
              {isEn ? 'Close' : 'বন্ধ করি'}
            </button>
          </div>
        </div>

        <div className="hb-kantha-rule shrink-0" aria-hidden="true" />

        {/* Manual Content Body (Touch Scroll Enabled) */}
        <div className="overflow-y-auto touch-pan-y overscroll-contain p-3 sm:p-5 space-y-3.5 sm:space-y-4">
          {mode === 'guide' ? (
            isMobileTier ? (
              /* MOBILE-FIRST TOUCH EXPERIENCE (< 768px): Live Swipeable Demo + Large Touch Illustration First, Keyboard Secondary Collapsible */
              <div className="space-y-3.5" data-tutorial-layout="mobile">
                {liveDemoStageCard}
                {mobileTouchGuideCard}
                {practiceLaunchCard}

                <div className="rounded-xl border border-[#1E1B18]/45 bg-[#EAE0C8]/75 overflow-hidden">
                  <button
                    type="button"
                    data-testid="toggle-mobile-keyboard"
                    aria-expanded={mobileKeyboardOpen}
                    onClick={() => {
                      soundEngine.playUiClick();
                      setMobileKeyboardOpen((prev) => !prev);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-extrabold text-[#1E1B18] cursor-pointer min-h-[44px]"
                  >
                    <span>
                      {isEn
                        ? 'External Keyboard Guide (Optional)'
                        : 'কী-বোর্ড গাইড দেখুন (ঐচ্ছিক)'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#F5EEDB] border border-[#1E1B18] text-[11px]">
                      {mobileKeyboardOpen ? (isEn ? 'Hide' : 'লুকান') : isEn ? 'Show' : 'খুলুন'}
                    </span>
                  </button>
                  {mobileKeyboardOpen && (
                    <div className="p-2.5 pt-0">{keyboardSectionCard}</div>
                  )}
                </div>
              </div>
            ) : (
              /* TABLET & DESKTOP EXPERIENCE (>= 768px): Interactive Keyboard + Live Swipeable Demo Side-by-Side First, Touch Guide + Practice Below */
              <div className="space-y-4" data-tutorial-layout={inputTier}>
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
                  <div className="md:col-span-7">{keyboardSectionCard}</div>
                  <div className="md:col-span-5">{liveDemoStageCard}</div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch">
                  <div className="md:col-span-8">{mobileTouchGuideCard}</div>
                  <div className="md:col-span-4">{practiceLaunchCard}</div>
                </div>
              </div>
            )
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-3.5 py-2 rounded-xl bg-[#FAF5E8] border-2 border-[#1E1B18]/80">
                <div className="text-xs sm:text-sm font-bold text-[#1E1B18]">
                  {practiceStats.jumping
                    ? isEn
                      ? 'Great jump! Press S / ↓ to Fast Fall or A / D to switch lanes.'
                      : 'দারুণ লাফ! এবার S / ↓ দিয়ে দ্রুত নামুন বা A / D দিয়ে লেন বদলান।'
                    : isEn
                      ? 'Safe practice run — press A/D to switch lanes, Space/W to jump, S to fast-fall.'
                      : 'নিরাপদ অনুশীলন — A/D দিয়ে লেন বদলান, Space/W দিয়ে লাফ দিন, S দিয়ে দ্রুত নামুন।'}
                </div>
                <div className="flex items-center gap-3 text-xs font-extrabold font-mono-num">
                  <span className="text-[#174E3B]">
                    {isEn ? 'Distance' : 'দূরত্ব'}: {practiceStats.distance} {isEn ? 'm' : 'মি'}
                  </span>
                  <span className="text-[#5C5042]">
                    {isEn ? 'Practice Coins' : 'অনুশীলন কয়েন'}: {practiceStats.coins}
                  </span>
                </div>
              </div>

              <canvas
                ref={practiceCanvasRef}
                data-testid="practice-canvas"
                onPointerDown={handlePracticePointerDown}
                onPointerUp={handlePracticePointerUp}
                onPointerCancel={() => {
                  practiceSwipeStartRef.current = null;
                }}
                className="w-full h-52 sm:h-72 rounded-xl border-2 border-[#1E1B18] bg-[#F5EEDB] touch-none cursor-grab active:cursor-grabbing"
                aria-label={isEn ? 'Practice mode canvas' : 'বস্তা দৌড় অনুশীলন ক্যানভাস'}
              />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => practiceEngineRef.current?.requestLaneSwitch(-1)}
                    className="px-3.5 py-2.5 rounded-xl bg-[#EAE0C8] hover:bg-[#DED1B2] border-2 border-[#1E1B18] shadow-[0_2px_0_#1E1B18] text-xs font-extrabold text-[#1E1B18] cursor-pointer min-h-[44px]"
                  >
                    {isEn ? '← Left Lane' : '← বাম লেন'}
                  </button>
                  <button
                    type="button"
                    onClick={() => practiceEngineRef.current?.requestHighHop()}
                    className="px-3.5 py-2.5 rounded-xl bg-[#174E3B] hover:bg-[#113B2C] border-2 border-[#1E1B18] shadow-[0_2px_0_#1E1B18] text-xs font-extrabold text-[#F5EEDB] cursor-pointer min-h-[44px]"
                  >
                    {isEn ? '↑ Jump' : '↑ লাফ দিন'}
                  </button>
                  <button
                    type="button"
                    onClick={() => practiceEngineRef.current?.requestFastFall()}
                    className="px-3.5 py-2.5 rounded-xl bg-[#F5EEDB] hover:bg-[#FAF5E8] border-2 border-[#1E1B18] shadow-[0_2px_0_#1E1B18] text-xs font-extrabold text-[#1E1B18] cursor-pointer min-h-[44px]"
                  >
                    {isEn ? '↓ Fast Fall' : '↓ দ্রুত নামা'}
                  </button>
                  <button
                    type="button"
                    onClick={() => practiceEngineRef.current?.requestLaneSwitch(1)}
                    className="px-3.5 py-2.5 rounded-xl bg-[#EAE0C8] hover:bg-[#DED1B2] border-2 border-[#1E1B18] shadow-[0_2px_0_#1E1B18] text-xs font-extrabold text-[#1E1B18] cursor-pointer min-h-[44px]"
                  >
                    {isEn ? 'Right Lane →' : 'ডান লেন →'}
                  </button>
                </div>

                <span className="text-[11px] font-bold text-[#5C5042]">
                  {isEn
                    ? '(Practice coins & distance do not affect your real progress)'
                    : '(অনুশীলনের কয়েন বা দূরত্ব মূল হিসাবে যোগ হয় না)'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Manual Footer: Clear Return to Homepage CTA */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-6 py-2.5 sm:py-3.5 bg-[#EAE0C8] border-t border-[#1E1B18]/25 shrink-0">
          <span className="text-[11px] sm:text-xs font-bold text-[#5C5042]">
            {isEn
              ? 'Tip: Collect Heritage Gold at historical city gates!'
              : 'টিপস: শহরের ঐতিহাসিক তোরণের কাছে ঐতিহ্য মুদ্রা সংগ্রহ করুন!'}
          </span>
          <button
            type="button"
            data-tutorial-home="true"
            onClick={() => {
              soundEngine.playUiClick();
              onClose();
            }}
            className="px-4 sm:px-5 py-2 rounded-lg bg-[#A84432] hover:bg-[#913727] text-[#F5EEDB] font-display font-bold text-xs sm:text-sm border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18] cursor-pointer min-h-[40px]"
          >
            {isEn ? 'Back to Homepage' : 'মূল পাতায় ফিরুন'}
          </button>
        </div>
      </div>
    </div>
  );
}
