import { useEffect } from 'react';
import { soundEngine } from '../game/audio';
import type { Language } from '../game/i18n';
import {
  CITY_RALLY_META,
  CITY_SELECT_ORDER,
  getCitySelectionStats,
} from '../game/manualSpec';
import type { MapId } from '../game/types';
import { CityEmblemSvg } from './CityEmblemSvg';

interface CitySelectModalProps {
  open: boolean;
  lang: Language;
  selectedMap: MapId;
  bestDistance: number;
  discoveredHistoricalIds: readonly string[];
  onSelectMap: (mapId: MapId) => void;
  onConfirmStart: (mapId: MapId) => void;
  onClose: () => void;
}

export function CitySelectModal({
  open,
  lang,
  selectedMap,
  bestDistance,
  discoveredHistoricalIds,
  onSelectMap,
  onConfirmStart,
  onClose,
}: CitySelectModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        const idx = CITY_SELECT_ORDER.indexOf(selectedMap);
        const prev =
          CITY_SELECT_ORDER[(idx - 1 + CITY_SELECT_ORDER.length) % CITY_SELECT_ORDER.length];
        soundEngine.unlock();
        soundEngine.playLaneSwitch();
        onSelectMap(prev);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        const idx = CITY_SELECT_ORDER.indexOf(selectedMap);
        const next = CITY_SELECT_ORDER[(idx + 1) % CITY_SELECT_ORDER.length];
        soundEngine.unlock();
        soundEngine.playLaneSwitch();
        onSelectMap(next);
      } else if (e.code === 'Enter') {
        const tag = document.activeElement?.tagName;
        if (tag === 'BUTTON') return;
        e.preventDefault();
        onConfirmStart(selectedMap);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onConfirmStart, onSelectMap, open, selectedMap]);

  if (!open) return null;

  const isEn = lang === 'en';
  const activeMeta = CITY_RALLY_META[selectedMap];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-5 bg-[#1E1B18]/55 animate-hb-fade"
      role="dialog"
      aria-modal="true"
      aria-labelledby="city-select-title"
      data-testid="city-select-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[94vh] flex flex-col rounded-xl hb-paper-surface border-2 border-[#1E1B18] shadow-[0_6px_0_#1E1B18] overflow-hidden animate-hb-panel">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#EAE0C8] border-b border-[#1E1B18]/25 shrink-0">
          <div className="min-w-0">
            <h2
              id="city-select-title"
              className="font-bengali-display font-bold text-xl sm:text-2xl text-[#1E1B18] leading-snug"
            >
              {isEn ? 'Choose an Afternoon' : 'কার বিকেল বেছে নেবেন?'}
            </h2>
            <p className="text-xs sm:text-sm font-medium text-[#5C5042]">
              {isEn
                ? 'Three ordinary childhood neighbourhoods across Bangladesh'
                : 'তিনটি চেনা জনপদ, আলাদা শৈশব ও বিকেলের রাস্তা'}
            </p>
          </div>
          <button
            type="button"
            data-testid="city-select-close"
            onClick={() => {
              soundEngine.playUiClick();
              onClose();
            }}
            className="px-3.5 py-1.5 rounded-lg bg-[#F5EEDB] hover:bg-[#FAF5E8] border border-[#1E1B18] text-xs font-bold text-[#1E1B18] cursor-pointer shrink-0 min-h-[38px]"
          >
            {isEn ? 'Back' : 'ফিরে যাই'}
          </button>
        </div>

        <div className="hb-kantha-rule shrink-0" aria-hidden="true" />

        {/* City Cards */}
        <div className="overflow-y-auto touch-pan-y overscroll-contain p-3.5 sm:p-6 space-y-4">
          <div
            className="grid grid-cols-1 md:grid-cols-3 gap-3"
            role="radiogroup"
            aria-label={isEn ? 'Playable cities' : 'শহর নির্বাচন'}
          >
            {CITY_SELECT_ORDER.map((cityId) => {
              const meta = CITY_RALLY_META[cityId];
              const active = selectedMap === cityId;
              const stats = getCitySelectionStats(cityId, discoveredHistoricalIds);

              return (
                <button
                  key={cityId}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-map-id={cityId}
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playLaneSwitch();
                    onSelectMap(cityId);
                  }}
                  className={`group flex md:flex-col items-center md:items-stretch gap-3 p-3.5 rounded-xl border-2 text-left cursor-pointer transition-colors min-h-[76px] ${
                    active
                      ? 'bg-[#1E3148] text-[#F5EEDB] border-[#1E1B18] shadow-[0_3px_0_#1E1B18]'
                      : 'bg-[#FAF5E8] text-[#1E1B18] border-[#1E1B18]/30 hover:border-[#1E1B18]'
                  }`}
                >
                  <CityEmblemSvg
                    cityId={cityId}
                    className="w-20 h-12 md:w-full md:h-20 shrink-0"
                  />

                  <div className="min-w-0 flex-1 flex flex-col justify-between gap-1.5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bengali-display font-bold text-lg leading-snug">
                          {isEn ? meta.nameEn : meta.nameBn}
                        </span>
                        <span
                          className={`font-mono-num text-[11px] font-bold px-2 py-0.5 rounded border ${
                            active
                              ? 'bg-[#F5EEDB]/15 text-[#F5EEDB] border-[#F5EEDB]/35'
                              : 'bg-[#EAE0C8] text-[#5C5042] border-[#1E1B18]/20'
                          }`}
                        >
                          {stats.foundLandmarks}/{stats.totalLandmarks}
                        </span>
                      </div>
                      <p
                        className={`mt-0.5 text-xs font-medium leading-snug ${
                          active ? 'text-[#F5EEDB]/90' : 'text-[#5C5042]'
                        }`}
                      >
                        {isEn ? meta.summaryEn : meta.summaryBn}
                      </p>
                    </div>

                    <div
                      className={`text-[11px] font-semibold pt-1.5 border-t ${
                        active
                          ? 'text-[#E2B43B] border-[#F5EEDB]/20'
                          : 'text-[#174E3B] border-[#1E1B18]/12'
                      }`}
                    >
                      {isEn ? meta.landmarksEn : meta.landmarksBn}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer Confirm Action */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#EAE0C8] border-t border-[#1E1B18]/25 shrink-0">
          <div className="text-xs font-semibold text-[#5C5042] min-w-0">
            <span className="font-bold text-[#1E1B18]">
              {isEn ? activeMeta.nameEn : activeMeta.nameBn}
            </span>
            {bestDistance > 0 && (
              <span>
                {' '}
                · {isEn ? `Best Run: ${bestDistance}m` : `সেরা দৌড়: ${bestDistance} মি`}
              </span>
            )}
          </div>

          <button
            type="button"
            data-confirm-start="true"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiClick();
              onConfirmStart(selectedMap);
            }}
            className="w-full sm:w-auto px-6 py-2.5 rounded-lg bg-[#A84432] hover:bg-[#913727] active:translate-y-[1px] text-[#F5EEDB] font-display font-bold text-sm sm:text-base border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18] active:shadow-none transition-all cursor-pointer min-h-[44px]"
          >
            {isEn
              ? `Continue · ${activeMeta.nameEn}`
              : `${activeMeta.nameBn} · এগিয়ে যাই`}
          </button>
        </div>
      </div>
    </div>
  );
}
