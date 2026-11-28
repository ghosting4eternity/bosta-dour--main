import { useCallback, useEffect, useRef, useState } from 'react';
import { AchievementsModal } from './components/AchievementsModal';
import { CitySelectModal } from './components/CitySelectModal';
import { CollectionModal } from './components/CollectionModal';
import { GameHud, type ControlAction } from './components/GameHud';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import { StatusModals } from './components/StatusModals';
import { StoryIntroModal } from './components/StoryIntroModal';
import { TitleOverlay } from './components/TitleOverlay';
import { TutorialModal } from './components/TutorialModal';
import { preloadGameAssets } from './game/assets';
import { soundEngine } from './game/audio';
import type { ShopActionResult } from './game/cosmetics';
import { BostaEngine, MAP_IDS } from './game/engine';
import {
  getStoredLanguage,
  getStoredShowControls,
  saveLanguage,
  saveShowControls,
  type Language,
} from './game/i18n';
import { ThreeWorldRenderer } from './game/three/ThreeWorldRenderer';
import type { HudSnapshot, MapId } from './game/types';

type ActiveModal = 'shop' | 'collection' | 'tutorial' | 'achievements' | 'settings' | null;

const SWIPE_THRESHOLD_PX = 34;
const TAP_MAX_MS = 260;

function bodyStateForPhase(phase: HudSnapshot['phase']): string {
  if (phase === 'title') return 'title';
  if (phase === 'playing') return 'playing';
  if (phase === 'paused') return 'paused';
  return 'gameover';
}

function hudChanged(prev: HudSnapshot, next: HudSnapshot): boolean {
  return (
    prev.phase !== next.phase ||
    prev.mapId !== next.mapId ||
    prev.lockedMapId !== next.lockedMapId ||
    prev.districtName !== next.districtName ||
    prev.score !== next.score ||
    prev.coins !== next.coins ||
    prev.gold !== next.gold ||
    prev.walletCoins !== next.walletCoins ||
    prev.walletGold !== next.walletGold ||
    prev.totalCoinsCollectedLifetime !== next.totalCoinsCollectedLifetime ||
    prev.ownedCosmeticIds.length !== next.ownedCosmeticIds.length ||
    prev.equippedCosmetics.sack !== next.equippedCosmetics.sack ||
    prev.equippedCosmetics.character !== next.equippedCosmetics.character ||
    prev.equippedCosmetics.shirt !== next.equippedCosmetics.shirt ||
    prev.equippedCosmetics.hat !== next.equippedCosmetics.hat ||
    prev.distanceTiles !== next.distanceTiles ||
    prev.playerState !== next.playerState ||
    prev.revivesUsed !== next.revivesUsed ||
    Math.round(prev.speedMult * 20) !== Math.round(next.speedMult * 20) ||
    Math.ceil(prev.doubleCoinsTimer * 4) !== Math.ceil(next.doubleCoinsTimer * 4) ||
    Math.ceil(prev.magnetTimer * 4) !== Math.ceil(next.magnetTimer * 4) ||
    prev.discoveredHistoricalIds.length !== next.discoveredHistoricalIds.length ||
    Math.floor(prev.lifetimeDistanceMetres) !== Math.floor(next.lifetimeDistanceMetres) ||
    prev.platinumUnlocked !== next.platinumUnlocked ||
    prev.caption?.text !== next.caption?.text ||
    prev.landmarkToast?.name !== next.landmarkToast?.name ||
    prev.achievementToast?.title !== next.achievementToast?.title ||
    Boolean(prev.caption) !== Boolean(next.caption) ||
    Boolean(prev.landmarkToast) !== Boolean(next.landmarkToast) ||
    Boolean(prev.achievementToast) !== Boolean(next.achievementToast)
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BostaEngine | null>(null);

  if (!engineRef.current) {
    engineRef.current = new BostaEngine({
      onHop: (high) => soundEngine.playHop(high),
      onLaneSwitch: () => soundEngine.playLaneSwitch(),
      onCoin: () => soundEngine.playCoin(),
      onHistoricalCoin: () => soundEngine.playHistoricalCoin(),
      onDouble2X: () => soundEngine.playDouble2X(),
      onMagnet: () => soundEngine.playMagnet(),
      onPlatinumUnlock: () => soundEngine.playPlatinumBadge(),
      onStumble: () => soundEngine.playStumble(),
      onCrash: () => soundEngine.playCrash(),
      onLandmark: () => soundEngine.playLandmark(),
      onRevive: () => soundEngine.playRevive(),
    });
  }

  const [lang, setLang] = useState<Language>(() => getStoredLanguage());
  const [selectedMap, setSelectedMap] = useState<MapId>('dhaka');
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [volume, setVolume] = useState(() => soundEngine.getVolume());
  const [showControls, setShowControls] = useState(() => getStoredShowControls());
  const [activeControlKey, setActiveControlKey] = useState<ControlAction | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [citySelectOpen, setCitySelectOpen] = useState(false);
  const [storyIntroMap, setStoryIntroMap] = useState<MapId | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(() => engineRef.current!.getSnapshot());
  const selectedMapRef = useRef<MapId>(selectedMap);
  selectedMapRef.current = selectedMap;
  const controlFlashTimerRef = useRef<number | null>(null);

  const flashControlIndicator = useCallback((action: ControlAction) => {
    setActiveControlKey(action);
    if (controlFlashTimerRef.current !== null) {
      window.clearTimeout(controlFlashTimerRef.current);
    }
    controlFlashTimerRef.current = window.setTimeout(() => {
      setActiveControlKey(null);
      controlFlashTimerRef.current = null;
    }, 140);
  }, []);

  const syncHudImmediate = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const snap = engine.getSnapshot();
    document.body.dataset.state = bodyStateForPhase(snap.phase);
    document.body.dataset.mapId = snap.mapId;
    setHud(snap);
  }, []);

  const handleChangeLang = useCallback(
    (nextLang: Language) => {
      setLang(nextLang);
      saveLanguage(nextLang);
      document.documentElement.lang = nextLang;
      engineRef.current?.setLanguage(nextLang);
      syncHudImmediate();
    },
    [syncHudImmediate]
  );

  const handleToggleShowControls = useCallback(() => {
    setShowControls((prev) => {
      const next = !prev;
      saveShowControls(next);
      return next;
    });
  }, []);

  const handleControlAction = useCallback(
    (action: ControlAction) => {
      const engine = engineRef.current;
      if (!engine || engine.phase !== 'playing') return;
      soundEngine.unlock();
      flashControlIndicator(action);
      if (action === 'left') engine.requestLaneSwitch(-1);
      else if (action === 'right') engine.requestLaneSwitch(1);
      else if (action === 'jump') engine.requestHighHop();
      else if (action === 'fall') engine.requestFastFall();
    },
    [flashControlIndicator]
  );

  const handleOpenCitySelect = useCallback(() => {
    soundEngine.unlock();
    setActiveModal(null);
    setStoryIntroMap(null);
    setCitySelectOpen(true);
  }, []);

  const handleConfirmCityStart = useCallback((mapId: MapId) => {
    soundEngine.unlock();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setCitySelectOpen(false);
    setActiveModal(null);
    setStoryIntroMap(mapId);
  }, []);

  const handleStartRunAfterStory = useCallback(
    (mapId: MapId) => {
      soundEngine.unlock();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      setStoryIntroMap(null);
      setCitySelectOpen(false);
      setActiveModal(null);
      const engine = engineRef.current;
      if (!engine) return;
      engine.startNewRun(mapId);
      syncHudImmediate();
      canvasRef.current?.focus();
    },
    [syncHudImmediate]
  );

  const handleSelectMap = useCallback(
    (mapId: MapId) => {
      const engine = engineRef.current;
      if (!engine || engine.isMapLocked() || engine.phase !== 'title') return;
      setSelectedMap(mapId);
      selectedMapRef.current = mapId;
      engine.selectTitleMap(mapId);
      syncHudImmediate();
    },
    [syncHudImmediate]
  );

  const handlePause = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.phase === 'playing') {
      engine.phase = 'paused';
      syncHudImmediate();
    } else if (engine.phase === 'paused') {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      engine.phase = 'playing';
      syncHudImmediate();
      canvasRef.current?.focus();
    }
  }, [syncHudImmediate]);

  const handleRestart = useCallback(() => {
    soundEngine.unlock();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setActiveModal(null);
    const engine = engineRef.current;
    if (!engine) return;
    engine.startNewRun(engine.lockedMapId ?? selectedMapRef.current);
    syncHudImmediate();
    canvasRef.current?.focus();
  }, [syncHudImmediate]);

  const handleReturnTitle = useCallback(() => {
    setActiveModal(null);
    const engine = engineRef.current;
    if (!engine) return;
    engine.returnToTitle(selectedMapRef.current);
    syncHudImmediate();
  }, [syncHudImmediate]);

  const handleRevive = useCallback(() => {
    soundEngine.unlock();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.performRevive()) {
      syncHudImmediate();
      canvasRef.current?.focus();
    }
  }, [syncHudImmediate]);

  const handleDeclineRevive = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.declineRevive();
    syncHudImmediate();
  }, [syncHudImmediate]);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    const next = soundEngine.toggleMute();
    setMuted(next);
    if (engineRef.current?.phase === 'playing') {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      canvasRef.current?.focus();
    }
  }, []);

  const handleChangeVolume = useCallback((nextVol: number) => {
    soundEngine.unlock();
    soundEngine.setVolume(nextVol);
    setVolume(soundEngine.getVolume());
  }, []);

  const handleTestSound = useCallback(() => {
    soundEngine.unlock();
    if (soundEngine.isMuted()) {
      soundEngine.setMuted(false);
      setMuted(false);
    }
    soundEngine.playCoin();
  }, []);

  const handlePurchaseCosmetic = useCallback(
    (itemId: string): ShopActionResult => {
      soundEngine.unlock();
      const engine = engineRef.current!;
      const res = engine.purchaseCosmetic(itemId);
      if (res.ok) {
        soundEngine.playLandmark();
        syncHudImmediate();
      }
      return res;
    },
    [syncHudImmediate]
  );

  const handleEquipCosmetic = useCallback(
    (itemId: string): ShopActionResult => {
      soundEngine.unlock();
      const engine = engineRef.current!;
      const res = engine.equipCosmetic(itemId);
      if (res.ok) {
        soundEngine.playLaneSwitch();
        syncHudImmediate();
      }
      return res;
    },
    [syncHudImmediate]
  );

  const handleResetProgress = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.resetAllProgress();
    syncHudImmediate();
  }, [syncHudImmediate]);

  useEffect(() => {
    preloadGameAssets();
    document.documentElement.lang = getStoredLanguage();
    const params = new URLSearchParams(window.location.search);
    const paramMap = params.get('map') as MapId | null;
    const validParamMap: MapId =
      paramMap && MAP_IDS.includes(paramMap) ? paramMap : 'dhaka';

    if (paramMap && MAP_IDS.includes(paramMap)) {
      setSelectedMap(validParamMap);
      selectedMapRef.current = validParamMap;
      engineRef.current?.selectTitleMap(validParamMap);
    }

    if (params.get('autostart') === '1') {
      engineRef.current?.startNewRun(validParamMap);
      canvasRef.current?.focus();
    }
    syncHudImmediate();
  }, [syncHudImmediate]);

  useEffect(() => {
    const container = containerRef.current;
    const engine = engineRef.current;
    if (!container || !engine) return;

    const threeRenderer = new ThreeWorldRenderer(container);
    canvasRef.current = threeRenderer.canvas;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const cssW = Math.max(320, rect.width || window.innerWidth);
      const cssH = Math.max(240, rect.height || window.innerHeight);
      threeRenderer.resize(cssW, cssH);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();
    let prevSnap = engine.getSnapshot();
    let lastRenderedPhase = engine.phase;
    let needsStaticRender = true;

    const afterDraw = (nextTick: () => void) => {
      if (!threeRenderer.isSoftwareGl) {
        rafId = requestAnimationFrame(nextTick);
        return;
      }
      const gl = threeRenderer.renderer.getContext();
      if ('fenceSync' in gl) {
        const gl2 = gl as WebGL2RenderingContext;
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          const poll = () => {
            if (disposed) {
              gl2.deleteSync(sync);
              return;
            }
            const status = gl2.clientWaitSync(sync, 0, 0);
            if (status === gl2.TIMEOUT_EXPIRED) {
              timerId = window.setTimeout(poll, 16);
              return;
            }
            gl2.deleteSync(sync);
            timerId = window.setTimeout(nextTick, 80);
          };
          timerId = window.setTimeout(poll, 80);
          return;
        }
      }
      timerId = window.setTimeout(nextTick, 80);
    };

    const frame = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.max(0, (now - lastTime) / 1000);
      lastTime = now;

      const prevPhase = engine.phase;
      engine.step(rawDt);

      const hasActiveFx =
        engine.trauma > 0.01 ||
        engine.hitFlashTimer > 0 ||
        engine.particles.some((p) => p.active);

      const isAnimatingPhase = engine.phase === 'title' || engine.phase === 'playing';
      if (isAnimatingPhase || hasActiveFx || prevPhase !== lastRenderedPhase || needsStaticRender) {
        threeRenderer.render(engine, Math.min(rawDt, 0.05), now / 1000);
        lastRenderedPhase = engine.phase;
        needsStaticRender = false;
      }

      const nextSnap = engine.getSnapshot();
      if (hudChanged(prevSnap, nextSnap)) {
        prevSnap = nextSnap;
        document.body.dataset.state = bodyStateForPhase(nextSnap.phase);
        document.body.dataset.mapId = nextSnap.mapId;
        setHud(nextSnap);
        needsStaticRender = true;
      }

      afterDraw(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (timerId) window.clearTimeout(timerId);
      ro.disconnect();
      canvasRef.current = null;
      threeRenderer.dispose();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (activeModal !== null || citySelectOpen || storyIntroMap !== null) {
        if (e.repeat) return;
        if (activeModal !== 'tutorial' && storyIntroMap === null && e.code === 'Escape') {
          e.preventDefault();
          setActiveModal(null);
          setCitySelectOpen(false);
        }
        return;
      }

      const isActiveGameplayKey =
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'KeyP' ||
        e.code === 'Escape' ||
        e.code === 'KeyM';

      if ((engine.phase === 'playing' || engine.phase === 'paused') && isActiveGameplayKey) {
        e.preventDefault();
      }

      if (e.repeat) return;

      if (engine.phase === 'title') {
        if (e.code === 'KeyM') {
          e.preventDefault();
          handleToggleMute();
          return;
        }
        if (e.code === 'Space' || e.code === 'Enter') {
          const activeTag = document.activeElement?.tagName;
          if (activeTag === 'BUTTON' || activeTag === 'INPUT') return;
          e.preventDefault();
          handleOpenCitySelect();
        }
        return;
      }

      if (e.code === 'KeyM') {
        e.preventDefault();
        handleToggleMute();
        return;
      }

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (engine.phase === 'playing' || engine.phase === 'paused') {
          e.preventDefault();
          handlePause();
        }
        return;
      }

      if (engine.phase !== 'playing') return;

      soundEngine.unlock();

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        flashControlIndicator('jump');
        engine.requestHighHop();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        flashControlIndicator('left');
        engine.requestLaneSwitch(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        flashControlIndicator('right');
        engine.requestLaneSwitch(1);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        flashControlIndicator('fall');
        engine.requestFastFall();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, citySelectOpen, storyIntroMap, flashControlIndicator, handleOpenCitySelect, handlePause, handleToggleMute]);

  const touchStartRef = useRef<{ x: number; y: number; time: number; handled: boolean } | null>(
    null
  );

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const engine = engineRef.current;
    if (!engine || engine.phase !== 'playing') return;
    soundEngine.unlock();
    touchStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: performance.now(),
      handled: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const engine = engineRef.current;
    const start = touchStartRef.current;
    if (!engine || !start || start.handled || engine.phase !== 'playing') return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (Math.abs(dx) >= SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy)) {
      start.handled = true;
      const dir = dx > 0 ? 1 : -1;
      flashControlIndicator(dir > 0 ? 'right' : 'left');
      engine.requestLaneSwitch(dir);
    } else if (dy >= SWIPE_THRESHOLD_PX && Math.abs(dy) > Math.abs(dx)) {
      start.handled = true;
      flashControlIndicator('fall');
      engine.requestFastFall();
    } else if (dy <= -SWIPE_THRESHOLD_PX && Math.abs(dy) > Math.abs(dx)) {
      start.handled = true;
      flashControlIndicator('jump');
      engine.requestHighHop();
    }
  };

  const onPointerUp = () => {
    const engine = engineRef.current;
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!engine || !start || start.handled || engine.phase !== 'playing') return;

    if (performance.now() - start.time <= TAP_MAX_MS) {
      flashControlIndicator('jump');
      engine.requestHighHop();
    }
  };

  return (
    <main
      id="game-shell"
      data-phase={hud.phase}
      className="relative w-full h-full overflow-hidden bg-[#EFE4CE]"
    >
      <div
        ref={containerRef}
        aria-label={lang === 'en' ? 'BOUNCE BACK 3D game viewport' : 'বস্তা দৌড় ৩ডি খেলার পর্দা'}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          touchStartRef.current = null;
        }}
        className="w-full h-full touch-none"
      />

      {hud.phase === 'title' && (
        <TitleOverlay
          lang={lang}
          walletCoins={hud.walletCoins}
          walletGold={hud.walletGold}
          discoveredHistoricalCount={hud.discoveredHistoricalIds.length}
          totalHistoricalCount={hud.totalHistoricalCount}
          muted={muted}
          onChangeLang={handleChangeLang}
          onStart={handleOpenCitySelect}
          onToggleMute={handleToggleMute}
          onOpenShop={() => setActiveModal('shop')}
          onOpenCollection={() => setActiveModal('collection')}
          onOpenTutorial={() => setActiveModal('tutorial')}
          onOpenAchievements={() => setActiveModal('achievements')}
          onOpenSettings={() => setActiveModal('settings')}
        />
      )}

      <CitySelectModal
        open={hud.phase === 'title' && citySelectOpen}
        lang={lang}
        selectedMap={selectedMap}
        bestDistance={hud.bestDistance}
        discoveredHistoricalIds={hud.discoveredHistoricalIds}
        onSelectMap={handleSelectMap}
        onConfirmStart={handleConfirmCityStart}
        onClose={() => setCitySelectOpen(false)}
      />

      <StoryIntroModal
        mapId={hud.phase === 'title' ? storyIntroMap : null}
        lang={lang}
        onStartRun={handleStartRunAfterStory}
        onBack={() => {
          setStoryIntroMap(null);
          setCitySelectOpen(true);
        }}
      />

      {hud.phase !== 'title' && (
        <GameHud
          lang={lang}
          hud={hud}
          muted={muted}
          showControls={showControls}
          activeControlKey={activeControlKey}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onControlAction={handleControlAction}
        />
      )}

      <StatusModals
        lang={lang}
        hud={hud}
        onResume={handlePause}
        onRestart={handleRestart}
        onReturnTitle={handleReturnTitle}
        onRevive={handleRevive}
        onDeclineRevive={handleDeclineRevive}
        onOpenCollection={() => setActiveModal('collection')}
        onOpenShop={() => setActiveModal('shop')}
      />

      <ShopModal
        open={activeModal === 'shop'}
        lang={lang}
        hud={hud}
        onClose={() => setActiveModal(null)}
        onPurchase={handlePurchaseCosmetic}
        onEquip={handleEquipCosmetic}
      />

      <CollectionModal
        open={activeModal === 'collection'}
        lang={lang}
        hud={hud}
        onClose={() => setActiveModal(null)}
        onEquipCosmetic={handleEquipCosmetic}
      />

      <TutorialModal
        open={activeModal === 'tutorial'}
        lang={lang}
        equippedCosmetics={hud.equippedCosmetics}
        onClose={() => setActiveModal(null)}
      />

      <AchievementsModal
        open={activeModal === 'achievements'}
        lang={lang}
        hud={hud}
        onClose={() => setActiveModal(null)}
      />

      <SettingsModal
        open={activeModal === 'settings'}
        lang={lang}
        muted={muted}
        volume={volume}
        showControls={showControls}
        onClose={() => setActiveModal(null)}
        onChangeLang={handleChangeLang}
        onToggleMute={handleToggleMute}
        onChangeVolume={handleChangeVolume}
        onToggleShowControls={handleToggleShowControls}
        onTestSound={handleTestSound}
        onResetProgress={handleResetProgress}
      />
    </main>
  );
}
