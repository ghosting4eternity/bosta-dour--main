import { useEffect, useState } from 'react';
import { soundEngine } from '../game/audio';
import type { Language } from '../game/i18n';
import { getChildhoodStory } from '../game/stories';
import type { MapId } from '../game/types';

interface StoryIntroModalProps {
  mapId: MapId | null;
  lang: Language;
  onStartRun: (mapId: MapId) => void;
  onBack: () => void;
}

function ChildhoodVignetteSvg({ mapId }: { mapId: MapId }) {
  if (mapId === 'sylhet') {
    return (
      <svg viewBox="0 0 320 92" className="w-full h-24 rounded-lg border border-[#1E1B18]/25 bg-[#E7F0E4]" aria-hidden="true">
        <rect width="320" height="58" fill="#CBE4EA" />
        <circle cx="56" cy="24" r="12" fill="#E2B43B" opacity="0.65" />
        {/* Misty Khasi hills + nearer tea slopes */}
        <path d="M0 58 Q75 28 158 50 T320 42 L320 64 L0 64 Z" fill="#8FB3A4" />
        <path d="M0 58 Q88 38 175 55 T320 49 L320 64 L0 64 Z" fill="#5D8C6B" />
        <rect y="58" width="320" height="34" fill="#9BC37A" />
        {/* Canal & lashed bamboo sanko footbridge */}
        <path d="M112 61 L208 61 L230 92 L90 92 Z" fill="#4B93A8" />
        <path d="M108 74 Q124 72 138 74 M178 81 Q196 79 212 81" stroke="#FAF5E8" strokeOpacity="0.4" strokeWidth="1.4" />
        <line x1="126" y1="53" x2="126" y2="75" stroke="#5C3E1E" strokeWidth="2.6" />
        <line x1="194" y1="53" x2="194" y2="75" stroke="#5C3E1E" strokeWidth="2.6" />
        <rect x="120" y="64" width="80" height="9" rx="2" fill="#B88D54" stroke="#1E1B18" strokeWidth="1.3" />
        <line x1="126" y1="55" x2="194" y2="55" stroke="#6F4E28" strokeWidth="2.2" />
        {/* Raised-vita tin-roof village home & veranda posts */}
        <rect x="22" y="66" width="52" height="6" fill="#8A6945" stroke="#1E1B18" strokeWidth="1.1" />
        <rect x="26" y="47" width="44" height="19" fill="#EADAC0" stroke="#1E1B18" strokeWidth="1.3" />
        <polygon points="19,48 48,32 77,48" fill="#174E3B" stroke="#1E1B18" strokeWidth="1.3" />
        <rect x="42" y="53" width="12" height="13" fill="#5C3E1E" />
        {/* Arching Sylhet bamboo grove */}
        <path d="M262 72 Q254 42 268 18" stroke="#65A30D" strokeWidth="2.5" fill="none" />
        <path d="M270 74 Q266 44 278 22" stroke="#4D7C0F" strokeWidth="2.5" fill="none" />
        <path d="M277 73 Q280 46 290 26" stroke="#65A30D" strokeWidth="2" fill="none" />
      </svg>
    );
  }

  if (mapId === 'chattogram') {
    return (
      <svg viewBox="0 0 320 92" className="w-full h-24 rounded-lg border border-[#1E1B18]/25 bg-[#E6EFF2]" aria-hidden="true">
        <rect width="320" height="60" fill="#BDE3F2" />
        <circle cx="255" cy="23" r="11" fill="#E2B43B" opacity="0.6" />
        {/* Port gantry crane on distant harbour horizon */}
        <path d="M168 58 L171 31 L182 31 L185 58" fill="none" stroke="#A84432" strokeWidth="2" />
        <line x1="160" y1="31" x2="195" y2="31" stroke="#1E1B18" strokeWidth="1.8" />
        {/* Forested Batali hill contours */}
        <path d="M0 60 Q70 28 150 52 T320 44 L320 66 L0 66 Z" fill="#5D8C78" />
        <rect y="60" width="320" height="32" fill="#C4CFAF" />
        {/* Coastal hillside road */}
        <path d="M0 78 L320 62 L320 92 L0 92 Z" fill="#3B424D" />
        <line x1="20" y1="84" x2="300" y2="70" stroke="#FAF5E8" strokeWidth="2" strokeDasharray="10 8" opacity="0.7" />
        {/* Curved coconut palm & neighbourhood school facade */}
        <path d="M46 66 Q41 44 50 26" stroke="#6B4423" strokeWidth="2.8" fill="none" />
        <path d="M50 26 Q38 22 33 28 M50 26 Q62 21 67 27 M50 26 Q48 16 56 17" stroke="#174E3B" strokeWidth="2.2" fill="none" />
        <rect x="218" y="43" width="52" height="23" fill="#F2E5C6" stroke="#1E1B18" strokeWidth="1.4" />
        <rect x="218" y="38" width="52" height="5" fill="#A84432" stroke="#1E1B18" strokeWidth="1.2" />
        <rect x="236" y="51" width="14" height="15" fill="#2E1B16" />
      </svg>
    );
  }

  // Dhaka — Rafi
  return (
    <svg viewBox="0 0 320 92" className="w-full h-24 rounded-lg border border-[#1E1B18]/25 bg-[#F5EEDB]" aria-hidden="true">
      <rect width="320" height="60" fill="#CFE7F5" />
      <circle cx="64" cy="25" r="12" fill="#E2B43B" opacity="0.65" />
      {/* Rooftop diamond ghuri kite with bamboo spar */}
      <polygon points="236,13 247,23 236,34 225,23" fill="#A84432" stroke="#1E1B18" strokeWidth="1.3" />
      <line x1="236" y1="13" x2="236" y2="34" stroke="#1E1B18" strokeWidth="0.9" />
      <path d="M225 23 Q236 19 247 23" fill="none" stroke="#1E1B18" strokeWidth="0.9" />
      <line x1="236" y1="34" x2="210" y2="60" stroke="#1E1B18" strokeWidth="0.9" opacity="0.45" />
      {/* Neighbourhood multi-story houses with awnings & shutters */}
      <rect x="26" y="32" width="48" height="34" fill="#E8D6B9" stroke="#1E1B18" strokeWidth="1.3" />
      <rect x="26" y="52" width="48" height="5" fill="#A84432" stroke="#1E1B18" strokeWidth="1" />
      <rect x="82" y="40" width="40" height="26" fill="#D9C5A3" stroke="#1E1B18" strokeWidth="1.3" />
      <rect x="188" y="36" width="44" height="30" fill="#E6D2B5" stroke="#1E1B18" strokeWidth="1.3" />
      <rect x="188" y="53" width="44" height="5" fill="#174E3B" stroke="#1E1B18" strokeWidth="1" />
      {/* Overhead utility wires */}
      <path d="M0 30 Q110 42 220 29 Q270 37 320 28" fill="none" stroke="#1E1B18" strokeWidth="1" opacity="0.55" />
      {/* Asphalt street & Dhaka cycle rickshaw */}
      <rect y="64" width="320" height="28" fill="#2A2622" />
      <line x1="0" y1="78" x2="320" y2="78" stroke="#FAF5E8" strokeWidth="2" strokeDasharray="12 10" opacity="0.7" />
      <circle cx="143" cy="64" r="6.2" fill="none" stroke="#1E1B18" strokeWidth="1.8" />
      <circle cx="163" cy="64" r="6.2" fill="none" stroke="#1E1B18" strokeWidth="1.8" />
      <path d="M142 58 L164 58 Q163 42 150 42 Q144 43 142 58 Z" fill="#A84432" stroke="#1E1B18" strokeWidth="1.3" />
    </svg>
  );
}

export function StoryIntroModal({
  mapId,
  lang,
  onStartRun,
  onBack,
}: StoryIntroModalProps) {
  const [beatIndex, setBeatIndex] = useState(0);

  useEffect(() => {
    setBeatIndex(0);
  }, [mapId]);

  useEffect(() => {
    if (!mapId) return;
    const story = getChildhoodStory(mapId);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        soundEngine.unlock();
        soundEngine.playStartRally();
        onStartRun(mapId);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        const tag = document.activeElement?.tagName;
        if (tag === 'BUTTON') return;
        e.preventDefault();
        if (beatIndex < story.beats.length - 1) {
          soundEngine.playUiClick();
          setBeatIndex((prev) => prev + 1);
        } else {
          soundEngine.unlock();
          soundEngine.playStartRally();
          onStartRun(mapId);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [beatIndex, mapId, onStartRun]);

  if (!mapId) return null;

  const isEn = lang === 'en';
  const story = getChildhoodStory(mapId);
  const beat = story.beats[Math.min(beatIndex, story.beats.length - 1)];
  const isLastBeat = beatIndex >= story.beats.length - 1;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#1E1B18]/58 animate-hb-fade"
      role="dialog"
      aria-modal="true"
      aria-labelledby="story-intro-title"
      data-testid="story-intro-modal"
    >
      <div className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-xl hb-paper-surface border-2 border-[#1E1B18] shadow-[0_6px_0_#1E1B18] overflow-hidden animate-hb-panel">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-[#EAE0C8] border-b border-[#1E1B18]/25">
          <div className="min-w-0">
            <h2
              id="story-intro-title"
              className="font-bengali-display font-bold text-lg sm:text-xl text-[#1E1B18] leading-snug truncate"
            >
              {isEn
                ? `${story.cityNameEn} · ${story.childNameEn}`
                : `${story.cityNameBn} · ${story.childNameBn}`}
            </h2>
            <p className="text-[11px] sm:text-xs font-medium text-[#5C5042] truncate">
              {isEn
                ? `${story.scenePlaceEn} · ${story.sceneTimeEn}`
                : `${story.scenePlaceBn} · ${story.sceneTimeBn}`}
            </p>
          </div>

          <button
            type="button"
            data-skip-story="true"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playStartRally();
              onStartRun(mapId);
            }}
            className="px-3.5 py-1.5 rounded-lg bg-[#F5EEDB] hover:bg-[#FAF5E8] border border-[#1E1B18] text-xs font-bold text-[#1E1B18] cursor-pointer shrink-0 min-h-[36px]"
          >
            {isEn ? 'Skip' : 'এড়িয়ে যান'}
          </button>
        </div>

        <div className="hb-kantha-rule shrink-0" aria-hidden="true" />

        {/* Scene Vignette & Short Dialogue Beat */}
        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
          <ChildhoodVignetteSvg mapId={mapId} />

          <div className="p-3.5 rounded-xl bg-[#FAF5E8] border border-[#1E1B18]/25 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#A84432]">
                {isEn ? beat.speakerEn : beat.speakerBn}
              </span>
              <span className="font-mono-num text-[11px] font-bold text-[#5C5042]">
                {beatIndex + 1}/{story.beats.length}
              </span>
            </div>
            <p className="text-sm sm:text-base font-semibold text-[#1E1B18] leading-relaxed">
              {isEn ? beat.lineEn : beat.lineBn}
            </p>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between gap-2.5 px-4 sm:px-5 py-3 bg-[#EAE0C8] border-t border-[#1E1B18]/25">
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              onBack();
            }}
            className="px-3.5 py-2 rounded-lg bg-[#F5EEDB] hover:bg-[#FAF5E8] border border-[#1E1B18]/65 text-xs font-bold text-[#1E1B18] cursor-pointer min-h-[40px]"
          >
            {isEn ? 'Change' : 'বদলাই'}
          </button>

          {!isLastBeat ? (
            <button
              type="button"
              data-story-next="true"
              onClick={() => {
                soundEngine.playUiClick();
                setBeatIndex((prev) => prev + 1);
              }}
              className="px-5 py-2 rounded-lg bg-[#1E3148] hover:bg-[#162436] text-[#F5EEDB] font-display font-bold text-sm border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18] active:translate-y-[1px] active:shadow-none cursor-pointer min-h-[42px]"
            >
              {isEn ? 'Next' : 'পরের কথা'}
            </button>
          ) : (
            <button
              type="button"
              data-story-start="true"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playStartRally();
                onStartRun(mapId);
              }}
              className="px-6 py-2 rounded-lg bg-[#A84432] hover:bg-[#913727] text-[#F5EEDB] font-display font-bold text-sm border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18] active:translate-y-[1px] active:shadow-none cursor-pointer min-h-[42px]"
            >
              {isEn ? 'Step Out & Run' : 'দৌড় শুরু করি'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
