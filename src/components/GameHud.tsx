import { POWERUP_DURATION_SEC } from '../game/engine';
import { DIFFICULTY_PHASE_LABELS } from '../game/events';
import type { Language } from '../game/i18n';
import { getChildhoodStory } from '../game/stories';
import type { HudSnapshot } from '../game/types';

export type ControlAction = 'left' | 'right' | 'jump' | 'fall';

interface GameHudProps {
  lang: Language;
  hud: HudSnapshot;
  muted: boolean;
  showControls: boolean;
  activeControlKey: ControlAction | null;
  onToggleMute: () => void;
  onPause: () => void;
  onLaneSwitch: (dir: -1 | 1) => void;
  onControlAction: (action: 'jump' | 'fall') => void;
}

export function GameHud({
  lang,
  hud,
  muted,
  showControls,
  activeControlKey,
  onToggleMute,
  onPause,
  onLaneSwitch,
  onControlAction,
}: GameHudProps) {
  const isEn = lang === 'en';
  const story = getChildhoodStory(hud.mapId);
  const phaseLabel = DIFFICULTY_PHASE_LABELS[hud.difficultyPhase];
  const balancePct = Math.min(100, Math.max(0, Math.round(hud.speedMult * 100)));
  const isStumbling = hud.playerState === 'STUMBLE' || balancePct < 99;
  const platinumPct = Math.min(
    100,
    (hud.lifetimeDistanceMetres / hud.platinumThresholdMetres) * 100
  );

  const fireControl = (e: React.PointerEvent<HTMLButtonElement>, action: 'jump' | 'fall') => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.blur();
    onControlAction(action);
  };

  const fireLaneSwitch = (e: React.PointerEvent<HTMLButtonElement>, dir: -1 | 1) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.blur();
    onLaneSwitch(dir);
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between safe-shell-pad sm:p-4">
      <div>
        {/* Top perimeter HUD row inside upper sky band */}
        <div className="flex flex-wrap items-start justify-between gap-1.5 sm:gap-3">
          {/* Top-left: Score, Coins, Heritage Gold & Active City / District */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5 min-w-0 max-w-full">
            <div className="flex items-center gap-2 sm:gap-3.5 px-2.5 sm:px-4 py-1 sm:py-2 rounded-lg bg-[#FAF5E8]/95 border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18]">
              <div
                className="flex flex-col leading-none pr-1.5 sm:pr-2 border-r border-[#1E1B18]/20"
                aria-label={`${isEn ? 'Score' : 'স্কোর'} ${hud.score}`}
              >
                <span className="text-[9px] sm:text-[10px] font-extrabold text-[#5C5042]">
                  {isEn ? 'Score' : 'স্কোর'}
                </span>
                <span className="font-mono-num text-sm sm:text-lg font-extrabold text-[#1E1B18]">
                  {hud.score}
                </span>
              </div>

              <div
                className="flex items-center gap-1 sm:gap-1.5"
                aria-label={`${isEn ? 'Coins' : 'কয়েন'} ${hud.coins}`}
              >
                <span className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-[#E2B43B] border border-[#1E1B18] inline-block shrink-0" />
                <div className="flex flex-col leading-none">
                  <span className="text-[9px] font-bold text-[#5C5042]">
                    {isEn ? 'Coins' : 'কয়েন'}
                  </span>
                  <span className="font-mono-num text-xs sm:text-base font-extrabold text-[#1E1B18]">
                    {hud.coins}
                  </span>
                </div>
              </div>

              <div
                className="flex items-center gap-1 sm:gap-1.5 pl-1.5 sm:pl-2 border-l border-[#1E1B18]/20"
                aria-label={`${isEn ? 'Gold' : 'ঐতিহ্য মুদ্রা'} ${hud.gold}`}
              >
                <span className="w-3 h-3 sm:w-3.5 sm:h-3.5 rotate-45 bg-[#A84432] border border-[#1E1B18] inline-block shrink-0" />
                <div className="flex flex-col leading-none">
                  <span className="text-[9px] font-bold text-[#5C5042]">
                    {isEn ? 'Gold' : 'ঐতিহ্য মুদ্রা'}
                  </span>
                  <span className="font-mono-num text-xs sm:text-base font-extrabold text-[#1E1B18]">
                    {hud.gold}
                  </span>
                </div>
              </div>

              <div
                className="hidden sm:flex items-center gap-1 pl-2 border-l border-[#1E1B18]/20 text-xs font-extrabold text-[#174E3B] font-mono-num"
                aria-label={`${isEn ? 'Heritage' : 'ঐতিহ্য'} ${hud.discoveredHistoricalIds.length}/${hud.totalHistoricalCount}`}
              >
                {hud.discoveredHistoricalIds.length}/{hud.totalHistoricalCount}
              </div>
            </div>

            <div className="px-2.5 sm:px-3.5 py-1 sm:py-2 rounded-lg bg-[#FAF5E8]/95 border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18] min-w-0 max-w-full sm:min-w-[225px]">
              <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs font-extrabold text-[#1E1B18]">
                <span className="truncate">
                  <span className="text-[#174E3B] mr-1">
                    {isEn
                      ? `${hud.mapName} (${story.childNameEn})`
                      : `${hud.mapNameBn} (${story.childNameBn})`}
                  </span>
                  <span className="text-[#5C5042] mx-0.5">·</span>
                  <span>{isEn ? hud.districtName : hud.districtNameBn}</span>
                </span>
                <span className="font-mono-num shrink-0">
                  {hud.distanceTiles} {isEn ? 'm' : 'মি'}
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] font-bold text-[#5C5042]">
                <span className="truncate font-extrabold text-[#A84432]">
                  {isEn ? phaseLabel.en : phaseLabel.bn}
                  {hud.combo >= 2 && (
                    <span className="ml-1.5 text-[#174E3B] font-mono-num">
                      · {hud.combo}x ({hud.scoreMultiplier.toFixed(1)}x)
                    </span>
                  )}
                </span>
                {hud.platinumUnlocked ? (
                  <span className="font-extrabold text-[#174E3B] shrink-0">
                    {isEn ? 'Platinum' : 'প্ল্যাটিনাম'}
                  </span>
                ) : (
                  <span className="font-mono-num shrink-0">
                    {isEn ? `Pt ${platinumPct.toFixed(1)}%` : `প্ল্যাটিনাম ${platinumPct.toFixed(1)}%`}
                  </span>
                )}
              </div>
            </div>

            {hud.combo >= 2 && (
              <div
                data-testid="reflex-combo-badge"
                className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-[#E2B43B] text-[#1E1B18] border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18] flex items-center gap-1.5 font-mono-num"
              >
                <span className="text-xs sm:text-sm font-extrabold">{hud.combo}x</span>
                <span className="text-[10px] font-extrabold text-[#174E3B]">
                  {hud.scoreMultiplier.toFixed(1)}x
                </span>
              </div>
            )}
          </div>

          {/* Top-right: Active Powerups + Balance + Mute + Pause */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
            {hud.doubleCoinsTimer > 0 && (
              <div
                role="status"
                className="flex flex-col justify-center px-2.5 py-1 rounded-lg bg-[#174E3B] text-[#F5EEDB] border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18] min-w-[74px]"
              >
                <div className="flex items-center justify-between gap-1.5 text-[11px] font-extrabold leading-tight">
                  <span>{isEn ? '2X COINS' : '২X কয়েন'}</span>
                  <span className="font-mono-num">{Math.ceil(hud.doubleCoinsTimer)}s</span>
                </div>
                <div className="mt-1 h-1 w-full rounded-full bg-[#1E1B18]/40 overflow-hidden">
                  <div
                    className="h-full bg-[#E2B43B] origin-left"
                    style={{ transform: `scaleX(${Math.min(1, hud.doubleCoinsTimer / POWERUP_DURATION_SEC)})` }}
                  />
                </div>
              </div>
            )}

            {hud.magnetTimer > 0 && (
              <div
                role="status"
                className="flex flex-col justify-center px-2.5 py-1 rounded-lg bg-[#E2B43B] text-[#1E1B18] border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18] min-w-[80px]"
              >
                <div className="flex items-center justify-between gap-1.5 text-[11px] font-extrabold leading-tight">
                  <span>{isEn ? 'MAGNET' : 'চুম্বক'}</span>
                  <span className="font-mono-num">{Math.ceil(hud.magnetTimer)}s</span>
                </div>
                <div className="mt-1 h-1 w-full rounded-full bg-[#1E1B18]/25 overflow-hidden">
                  <div
                    className="h-full bg-[#A84432] origin-left"
                    style={{ transform: `scaleX(${Math.min(1, hud.magnetTimer / POWERUP_DURATION_SEC)})` }}
                  />
                </div>
              </div>
            )}

            <div
              className={`hidden md:flex flex-col justify-center px-3 py-1.5 rounded-lg border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18] min-w-[138px] ${
                isStumbling ? 'bg-[#FAF0EE]' : 'bg-[#FAF5E8]/95'
              }`}
              aria-label={`${isEn ? 'Balance' : 'ভারসাম্য'} ${balancePct}%`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
                <span className={isStumbling ? 'text-[#A84432]' : 'text-[#5C5042]'}>
                  {isStumbling
                    ? isEn
                      ? 'Recovering'
                      : 'উঠে দাঁড়ানো'
                    : isEn
                      ? 'Balance'
                      : 'ভারসাম্য'}
                </span>
                <span className="font-mono-num text-[#1E1B18]">{balancePct}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-[#EAE0C8] border border-[#1E1B18] overflow-hidden">
                <div
                  className={`h-full origin-left ${isStumbling ? 'bg-[#A84432]' : 'bg-[#174E3B]'}`}
                  style={{ transform: `scaleX(${balancePct / 100})` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                aria-label={
                  muted
                    ? isEn
                      ? 'Sound Off (M)'
                      : 'শব্দ বন্ধ (M)'
                    : isEn
                      ? 'Sound On (M)'
                      : 'শব্দ চালু (M)'
                }
                className={`px-2.5 sm:px-3 h-9 sm:h-10 rounded-lg border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18] flex items-center justify-center cursor-pointer text-[11px] sm:text-xs font-extrabold whitespace-nowrap ${
                  muted
                    ? 'bg-[#B5332A] text-[#F5EEDB]'
                    : 'bg-[#FAF5E8] hover:bg-[#EAE0C8] text-[#1E1B18]'
                }`}
              >
                {muted
                  ? isEn
                    ? 'Sound Off'
                    : 'শব্দ বন্ধ'
                  : isEn
                    ? 'Sound On'
                    : 'শব্দ চালু'}
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-pause="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                aria-label={isEn ? 'Pause (P)' : 'বিরতি (P)'}
                className="px-2.5 sm:px-3.5 h-9 sm:h-10 rounded-lg bg-[#E2B43B] hover:bg-[#D1A229] border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18] flex items-center justify-center cursor-pointer text-[11px] sm:text-xs font-extrabold text-[#1E1B18] whitespace-nowrap"
              >
                {isEn ? 'Pause' : 'বিরতি'}
              </button>
            </div>
          </div>
        </div>

        {/* Transient sky-band notifications */}
        <div className="mt-2.5 flex flex-col items-center gap-2">
          {isStumbling && (
            <div className="md:hidden px-3 py-1 rounded-lg bg-[#B5332A] text-[#F5EEDB] border-2 border-[#1E1B18] shadow-[0_2px_0_#1E1B18] text-xs font-bold font-mono-num">
              {isEn ? `Recovering (${balancePct}%)` : `উঠে দাঁড়ানো (${balancePct}%)`}
            </div>
          )}

          {hud.achievementToast && (
            <div
              role="status"
              className="max-w-md w-full px-4 py-2.5 rounded-lg bg-[#FAF5E8] border-2 border-[#1E1B18] shadow-[0_4px_0_#1E1B18] text-left"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-display font-extrabold text-sm sm:text-base text-[#1E1B18]">
                  {hud.achievementToast.title}
                </span>
                <span className="text-[11px] font-extrabold text-[#174E3B] whitespace-nowrap">
                  {hud.achievementToast.badge}
                </span>
              </div>
              <p className="mt-0.5 text-xs font-semibold text-[#5C5042] leading-snug">
                {hud.achievementToast.subtitle}
              </p>
            </div>
          )}

          {hud.landmarkToast && (
            <div
              role="status"
              className="max-w-md w-full px-4 py-2 rounded-lg bg-[#FAF5E8] border-2 border-[#1E1B18] shadow-[0_4px_0_#1E1B18] text-left"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-display font-extrabold text-sm sm:text-base text-[#1E1B18]">
                  {hud.landmarkToast.name}
                </span>
                {hud.landmarkToast.badge && (
                  <span className="text-[11px] font-extrabold text-[#174E3B] whitespace-nowrap">
                    {hud.landmarkToast.badge}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs font-medium text-[#5C5042] leading-snug">
                {hud.landmarkToast.history}
              </p>
            </div>
          )}

          {hud.activeMoment && (
            <div
              role="status"
              data-testid="active-special-moment"
              className="max-w-sm w-full px-3 py-1.5 rounded-lg bg-[#1E3148] text-[#F5EEDB] border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18]"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                <span className="text-[#E2B43B]">
                  {isEn ? hud.activeMoment.label : hud.activeMoment.labelBn}
                </span>
                <span className="font-mono-num">
                  {Math.max(1, Math.ceil(hud.activeMoment.remainingSec))}s
                </span>
              </div>
              <div className="mt-1 h-1 w-full rounded-full bg-[#F5EEDB]/20 overflow-hidden">
                <div
                  className="h-full bg-[#E2B43B] origin-left"
                  style={{
                    transform: `scaleX(${Math.max(0, Math.min(1, hud.activeMoment.remainingSec / hud.activeMoment.totalSec))})`,
                  }}
                />
              </div>
            </div>
          )}

          {hud.reflexFeedback && (
            <div
              role="status"
              data-testid="reflex-feedback-popup"
              className={`px-3.5 py-1 rounded-lg border-2 border-[#1E1B18] shadow-[0_2px_0_#1E1B18] font-bengali-display text-xs sm:text-sm font-extrabold ${
                hud.reflexFeedback.kind === 'combo' || hud.reflexFeedback.kind === 'moment'
                  ? 'bg-[#E2B43B] text-[#1E1B18]'
                  : hud.reflexFeedback.kind === 'near_miss' || hud.reflexFeedback.kind === 'warning'
                    ? 'bg-[#A84432] text-[#F5EEDB]'
                    : 'bg-[#174E3B] text-[#F5EEDB]'
              }`}
            >
              {hud.reflexFeedback.text}
            </div>
          )}

          {hud.caption && (
            <div
              role="status"
              className={`max-w-md px-4 py-1.5 rounded-lg border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18] text-center text-xs sm:text-sm font-bold ${
                hud.caption.kind === 'DEADLY'
                  ? 'bg-[#B5332A] text-[#F5EEDB]'
                  : hud.caption.kind === 'STUMBLE'
                    ? 'bg-[#E2B43B] text-[#1E1B18]'
                    : 'bg-[#174E3B] text-[#F5EEDB]'
              }`}
            >
              {hud.caption.text}
            </div>
          )}
        </div>
      </div>

      {/* Real-Game On-Screen Control Pad (visible during active gameplay when enabled) */}
      {hud.phase === 'playing' && showControls && (
        <div
          className="w-full flex items-end justify-between gap-2 sm:gap-4 pb-1 sm:pb-2"
          data-testid="game-controls-pad"
        >
          {/* Left Side: Snappy 1-Lane Switch Buttons */}
          <div className="pointer-events-auto flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              tabIndex={-1}
              data-control="left"
              aria-label={isEn ? 'Move Left Lane (A / ←)' : 'বাম লেনে যান (A / ←)'}
              onPointerDown={(e) => fireLaneSwitch(e, -1)}
              className={`w-12 h-12 min-[380px]:w-14 min-[380px]:h-14 sm:w-16 sm:h-16 rounded-xl border-2 border-[#1E1B18] flex flex-col items-center justify-center cursor-pointer select-none transition-transform ${
                activeControlKey === 'left'
                  ? 'bg-[#E2B43B] translate-y-0.5 shadow-[0_1px_0_#1E1B18]'
                  : 'bg-[#FAF5E8]/92 hover:bg-[#EAE0C8] shadow-[0_4px_0_#1E1B18]'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 sm:w-6 sm:h-6 text-[#1E1B18]" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 18l-6-6 6-6" />
              </svg>
              <span className="text-[9px] sm:text-[10px] font-extrabold text-[#5C5042] leading-none">
                {isEn ? 'LEFT' : 'বাম'}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-control="right"
              aria-label={isEn ? 'Move Right Lane (D / →)' : 'ডান লেনে যান (D / →)'}
              onPointerDown={(e) => fireLaneSwitch(e, 1)}
              className={`w-12 h-12 min-[380px]:w-14 min-[380px]:h-14 sm:w-16 sm:h-16 rounded-xl border-2 border-[#1E1B18] flex flex-col items-center justify-center cursor-pointer select-none transition-transform ${
                activeControlKey === 'right'
                  ? 'bg-[#E2B43B] translate-y-0.5 shadow-[0_1px_0_#1E1B18]'
                  : 'bg-[#FAF5E8]/92 hover:bg-[#EAE0C8] shadow-[0_4px_0_#1E1B18]'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 sm:w-6 sm:h-6 text-[#1E1B18]" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 18l6-6-6-6" />
              </svg>
              <span className="text-[9px] sm:text-[10px] font-extrabold text-[#5C5042] leading-none">
                {isEn ? 'RIGHT' : 'ডান'}
              </span>
            </button>
          </div>

          {/* Right Side: Fast Drop & High Jump Action Buttons */}
          <div className="pointer-events-auto flex items-end gap-2 sm:gap-2.5">
            <button
              type="button"
              tabIndex={-1}
              data-control="fall"
              aria-label={isEn ? 'Fast Drop (S)' : 'দ্রুত নামুন (S)'}
              onPointerDown={(e) => fireControl(e, 'fall')}
              className={`w-12 h-12 min-[380px]:w-13 min-[380px]:h-13 sm:w-14 sm:h-14 rounded-xl border-2 border-[#1E1B18] flex flex-col items-center justify-center cursor-pointer select-none transition-transform ${
                activeControlKey === 'fall'
                  ? 'bg-[#E2B43B] translate-y-0.5 shadow-[0_1px_0_#1E1B18]'
                  : 'bg-[#FAF5E8]/92 hover:bg-[#EAE0C8] shadow-[0_4px_0_#1E1B18]'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#1E1B18]" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
              <span className="text-[9px] font-extrabold text-[#5C5042] leading-none">
                {isEn ? 'DROP' : 'নামা'}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-control="jump"
              aria-label={isEn ? 'High Jump (Space / W)' : 'উঁচু লাফ (Space / W)'}
              onPointerDown={(e) => fireControl(e, 'jump')}
              className={`w-14 h-14 min-[380px]:w-16 min-[380px]:h-16 sm:w-[72px] sm:h-[72px] rounded-xl border-2 border-[#1E1B18] flex flex-col items-center justify-center cursor-pointer select-none transition-transform ${
                activeControlKey === 'jump'
                  ? 'bg-[#A84432] translate-y-0.5 shadow-[0_1px_0_#1E1B18] text-[#F5EEDB]'
                  : 'bg-[#174E3B]/95 hover:bg-[#113B2C] shadow-[0_4px_0_#1E1B18] text-[#F5EEDB]'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-6 h-6 sm:w-7 sm:h-7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 15l-6-6-6 6" />
              </svg>
              <span className="text-[10px] font-extrabold leading-none">
                {isEn ? 'JUMP' : 'লাফ'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
