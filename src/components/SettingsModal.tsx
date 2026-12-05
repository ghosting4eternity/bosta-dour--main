import { useEffect, useState } from 'react';
import type { Language } from '../game/i18n';

interface SettingsModalProps {
  open: boolean;
  lang: Language;
  muted: boolean;
  volume: number;
  showControls: boolean;
  steeringSensitivity: number;
  onClose: () => void;
  onChangeLang: (lang: Language) => void;
  onToggleMute: () => void;
  onChangeVolume: (vol: number) => void;
  onToggleShowControls: () => void;
  onChangeSteeringSensitivity: (sens: number) => void;
  onTestSound: () => void;
  onResetProgress: () => void;
}

export function SettingsModal({
  open,
  lang,
  muted,
  volume,
  showControls,
  steeringSensitivity,
  onClose,
  onChangeLang,
  onToggleMute,
  onChangeVolume,
  onToggleShowControls,
  onChangeSteeringSensitivity,
  onTestSound,
  onResetProgress,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDoneMsg, setResetDoneMsg] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const isEn = lang === 'en';
  const canFullscreen =
    typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);

  useEffect(() => {
    if (!open) {
      setConfirmReset(false);
      setResetDoneMsg(false);
      return;
    }
    const syncFs = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    syncFs();
    document.addEventListener('fullscreenchange', syncFs);
    return () => document.removeEventListener('fullscreenchange', syncFs);
  }, [open]);

  if (!open) return null;

  const handleToggleFullscreen = async () => {
    if (!canFullscreen) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial inside embedded iframe
    }
  };

  const handleConfirmReset = () => {
    onResetProgress();
    setConfirmReset(false);
    setResetDoneMsg(true);
  };

  const volumePct = Math.round(volume * 100);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-1.5 min-[380px]:p-3 sm:p-5 bg-[#1E1B18]/55 animate-hb-fade"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl max-h-[94vh] flex flex-col rounded-xl hb-paper-surface border-2 border-[#1E1B18] shadow-[0_6px_0_#1E1B18] overflow-hidden animate-hb-panel">
        <div className="flex items-center justify-between gap-2 px-3.5 sm:px-5 py-3.5 bg-[#EAE0C8] border-b border-[#1E1B18]/25 shrink-0">
          <div className="min-w-0">
            <h2
              id="settings-modal-title"
              className="font-bengali-display font-bold text-lg sm:text-2xl text-[#1E1B18] leading-snug"
            >
              {isEn ? 'Settings' : 'সেটিংস'}
            </h2>
            <p className="text-[11px] sm:text-xs font-semibold text-[#5C5042]">
              {isEn
                ? 'Language, controls, sound & saved game progress'
                : 'ভাষা, নিয়ন্ত্রণ, শব্দ ও সংরক্ষিত অগ্রগতি নিয়ন্ত্রণ করুন'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close settings' : 'সেটিংস বন্ধ করুন'}
            className="px-3 sm:px-3.5 py-1.5 rounded-lg bg-[#F5EEDB] hover:bg-[#FAF5E8] border border-[#1E1B18] shadow-[0_2px_0_#1E1B18] text-xs font-extrabold text-[#1E1B18] cursor-pointer shrink-0 min-h-[36px]"
          >
            {isEn ? 'Close' : 'বন্ধ করি'}
          </button>
        </div>

        <div className="hb-kantha-rule shrink-0" aria-hidden="true" />

        <div className="overflow-y-auto touch-pan-y overscroll-contain p-3 sm:p-5 space-y-3 sm:space-y-4">
          {/* Language Switcher */}
          <div className="p-3 sm:p-4 rounded-xl bg-[#FAF5E8] border-2 border-[#1E1B18]/80 flex flex-col min-[380px]:flex-row min-[380px]:items-center justify-between gap-2.5 sm:gap-4">
            <div className="min-w-0">
              <div className="font-display font-extrabold text-sm sm:text-base text-[#1E1B18]">
                {isEn ? 'Language / ভাষা' : 'ভাষা (Language)'}
              </div>
              <p className="text-xs font-semibold text-[#5C5042]">
                {isEn
                  ? 'Switch all menus and HUD text between বাংলা and English'
                  : 'সম্পূর্ণ খেলার ভাষা বাংলা ও ইংরেজির মধ্যে পরিবর্তন করুন'}
              </p>
            </div>
            <div className="inline-flex items-center self-start min-[380px]:self-auto p-1 rounded-lg bg-[#EAE0C8] border border-[#1E1B18] shrink-0">
              <button
                type="button"
                data-settings-lang="bn"
                onClick={() => onChangeLang('bn')}
                className={`px-3 py-1.5 rounded-md text-xs font-extrabold cursor-pointer ${
                  lang === 'bn' ? 'bg-[#1E3148] text-[#F5EEDB]' : 'text-[#1E1B18]'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                data-settings-lang="en"
                onClick={() => onChangeLang('en')}
                className={`px-3 py-1.5 rounded-md text-xs font-extrabold cursor-pointer ${
                  lang === 'en' ? 'bg-[#1E3148] text-[#F5EEDB]' : 'text-[#1E1B18]'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {/* On-Screen Controls Toggle */}
          <div className="p-3 sm:p-4 rounded-xl bg-[#FAF5E8] border-2 border-[#1E1B18]/80 flex flex-col min-[380px]:flex-row min-[380px]:items-center justify-between gap-2.5 sm:gap-4">
            <div className="min-w-0">
              <div className="font-display font-extrabold text-sm sm:text-base text-[#1E1B18]">
                {isEn ? 'On-Screen Game Controls' : 'অন-স্ক্রিন গেম বাটন'}
              </div>
              <p className="text-xs font-semibold text-[#5C5042]">
                {isEn
                  ? 'Show tactile Left, Right, Jump & Drop buttons during runs'
                  : 'দৌড়ের সময় পর্দার নিচে বাম, ডান, লাফ ও নামার বাটন দেখান'}
              </p>
            </div>
            <button
              type="button"
              data-testid="settings-controls-toggle"
              onClick={onToggleShowControls}
              className={`self-start min-[380px]:self-auto px-4 py-2 rounded-lg border-2 border-[#1E1B18] shadow-[0_2px_0_#1E1B18] text-xs font-extrabold cursor-pointer shrink-0 min-h-[40px] ${
                showControls
                  ? 'bg-[#174E3B] text-[#F5EEDB]'
                  : 'bg-[#F5EEDB] text-[#5C5042]'
              }`}
            >
              {showControls
                ? isEn
                  ? 'Enabled'
                  : 'চালু'
                : isEn
                  ? 'Hidden'
                  : 'লুকানো'}
            </button>
          </div>

          {/* Steering Sensitivity Slider */}
          <div className="p-4 rounded-xl bg-[#FAF5E8] border-2 border-[#1E1B18]/80 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <label
                  htmlFor="steering-sens-slider"
                  className="font-display font-extrabold text-sm sm:text-base text-[#1E1B18]"
                >
                  {isEn ? 'Lane & Reflex Sensitivity' : 'লেন ও রিফ্লেক্স সংবেদনশীলতা'}
                </label>
                <p className="text-xs font-semibold text-[#5C5042]">
                  {isEn
                    ? 'Adjust lateral dodge responsiveness and reaction feel'
                    : 'পাশে সরে যাওয়ার গতি ও রিফ্লেক্স প্রতিক্রিয়া নিয়ন্ত্রণ করুন'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-num text-sm font-extrabold text-[#174E3B]">
                  {Math.round(steeringSensitivity * 100)}%
                </span>
                {Math.abs(steeringSensitivity - 1.0) > 0.01 && (
                  <button
                    type="button"
                    onClick={() => onChangeSteeringSensitivity(1.0)}
                    className="px-2 py-1 rounded-lg bg-[#EAE0C8] hover:bg-[#DFD2B4] border border-[#1E1B18] text-[11px] font-extrabold text-[#1E1B18] cursor-pointer"
                  >
                    {isEn ? 'Default' : 'স্বাভাবিক'}
                  </button>
                )}
              </div>
            </div>
            <input
              id="steering-sens-slider"
              data-testid="settings-steering-slider"
              type="range"
              min={60}
              max={160}
              step={10}
              value={Math.round(steeringSensitivity * 100)}
              onChange={(e) => onChangeSteeringSensitivity(Number(e.target.value) / 100)}
              className="w-full accent-[#174E3B] cursor-pointer"
            />
          </div>

          {/* Sound Toggle */}
          <div className="p-3 sm:p-4 rounded-xl bg-[#FAF5E8] border-2 border-[#1E1B18]/80 flex flex-col min-[380px]:flex-row min-[380px]:items-center justify-between gap-2.5 sm:gap-4">
            <div className="min-w-0">
              <div className="font-display font-extrabold text-sm sm:text-base text-[#1E1B18]">
                {isEn ? 'Game Sound (SFX)' : 'খেলার শব্দ (SFX)'}
              </div>
              <p className="text-xs font-semibold text-[#5C5042]">
                {isEn
                  ? 'Mute or enable hops, coin chimes, and street sound effects'
                  : 'লাফ, কয়েন, ল্যান্ডমার্ক ও রাস্তার শব্দের আওয়াজ চালু বা বন্ধ রাখুন'}
              </p>
            </div>
            <button
              type="button"
              data-testid="settings-sound-toggle"
              onClick={onToggleMute}
              className={`self-start min-[380px]:self-auto px-4 py-2 rounded-lg border-2 border-[#1E1B18] shadow-[0_2px_0_#1E1B18] text-xs sm:text-sm font-extrabold cursor-pointer shrink-0 min-h-[40px] ${
                muted
                  ? 'bg-[#B5332A] text-[#F5EEDB]'
                  : 'bg-[#174E3B] text-[#F5EEDB]'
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
          </div>

          {/* Sound Volume Slider */}
          <div className="p-4 rounded-xl bg-[#FAF5E8] border-2 border-[#1E1B18]/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="sfx-volume-slider"
                className="font-display font-extrabold text-base text-[#1E1B18]"
              >
                {isEn ? 'Sound Volume' : 'শব্দের মাত্রা'}
              </label>
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-sm font-extrabold text-[#174E3B]">
                  {muted ? (isEn ? 'Muted' : 'বন্ধ') : `${volumePct}%`}
                </span>
                <button
                  type="button"
                  onClick={onTestSound}
                  className="px-2.5 py-1 rounded-lg bg-[#EAE0C8] hover:bg-[#DFD2B4] border border-[#1E1B18] text-xs font-extrabold text-[#1E1B18] cursor-pointer"
                >
                  {isEn ? 'Test' : 'শুনে দেখি'}
                </button>
              </div>
            </div>
            <input
              id="sfx-volume-slider"
              type="range"
              min={0}
              max={100}
              step={5}
              value={volumePct}
              onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
              className="w-full accent-[#174E3B] cursor-pointer"
            />
          </div>

          {canFullscreen && (
            <div className="p-3 sm:p-4 rounded-xl bg-[#FAF5E8] border-2 border-[#1E1B18]/80 flex flex-col min-[380px]:flex-row min-[380px]:items-center justify-between gap-2.5 sm:gap-4">
              <div className="min-w-0">
                <div className="font-display font-extrabold text-sm sm:text-base text-[#1E1B18]">
                  {isEn ? 'Fullscreen' : 'বড় পর্দা (Fullscreen)'}
                </div>
                <p className="text-xs font-semibold text-[#5C5042]">
                  {isEn
                    ? 'Expand the race to fill your whole screen'
                    : 'পুরো স্ক্রিনে বস্তা দৌড় উপভোগ করুন'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="self-start min-[380px]:self-auto px-4 py-2 rounded-lg bg-[#EAE0C8] hover:bg-[#DFD2B4] border-2 border-[#1E1B18] shadow-[0_2px_0_#1E1B18] text-xs font-extrabold text-[#1E1B18] cursor-pointer shrink-0 min-h-[40px]"
              >
                {isFullscreen
                  ? isEn
                    ? 'Exit'
                    : 'ছোট করি'
                  : isEn
                    ? 'Fullscreen'
                    : 'পূর্ণ পর্দা'}
              </button>
            </div>
          )}

          {/* Controls quick summary */}
          <div className="p-4 rounded-xl bg-[#FAF5E8] border-2 border-[#1E1B18]/80">
            <div className="font-display font-extrabold text-base text-[#1E1B18] mb-2">
              {isEn ? 'Controls Guide' : 'নিয়ন্ত্রণ পরিচিতি'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs font-bold text-[#1E1B18]">
              <div>A / ← : {isEn ? 'Move Left Lane' : 'বাম লেনে যান'}</div>
              <div>D / → : {isEn ? 'Move Right Lane' : 'ডান লেনে যান'}</div>
              <div>W / ↑ / Space : {isEn ? 'Jump' : 'লাফ দিন'}</div>
              <div>S / ↓ : {isEn ? 'Fast Fall' : 'দ্রুত নিচে নামুন'}</div>
              <div>P / Esc : {isEn ? 'Pause' : 'বিরতি'}</div>
              <div>M : {isEn ? 'Mute / Unmute' : 'শব্দ চালু/বন্ধ'}</div>
            </div>
          </div>

          {/* Reset Progress with confirmation */}
          <div className="p-4 rounded-xl bg-[#FAF0EE] border-2 border-[#B5332A]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-display font-extrabold text-base text-[#B5332A]">
                  {isEn ? 'Reset Progress' : 'অগ্রগতি মুছে ফেলুন'}
                </div>
                <p className="text-xs font-semibold text-[#5C5042]">
                  {isEn
                    ? 'Clears coins, heritage gold, unlocked items, and distance records.'
                    : 'সব কয়েন, ঐতিহ্য মুদ্রা, কেনা জিনিস ও রেকর্ড দূরত্ব শুরুতে ফিরে যাবে।'}
                </p>
              </div>
              {!confirmReset && (
                <button
                  type="button"
                  data-testid="settings-reset-btn"
                  onClick={() => {
                    setConfirmReset(true);
                    setResetDoneMsg(false);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-[#B5332A] hover:bg-[#992921] text-[#F5EEDB] border-2 border-[#1E1B18] shadow-[0_2px_0_#1E1B18] text-xs font-extrabold cursor-pointer shrink-0"
                >
                  {isEn ? 'Reset All' : 'সব মুছে ফেলি'}
                </button>
              )}
            </div>

            {confirmReset && (
              <div className="mt-3 pt-3 border-t border-[#B5332A]/30 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#B5332A]">
                  {isEn ? 'Are you sure you want to reset everything?' : 'সত্যিই সব অগ্রগতি মুছে ফেলতে চান?'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-1.5 rounded-lg bg-[#F5EEDB] border border-[#1E1B18] text-xs font-extrabold text-[#1E1B18] cursor-pointer"
                  >
                    {isEn ? 'Cancel' : 'বাতিল'}
                  </button>
                  <button
                    type="button"
                    data-testid="settings-confirm-reset"
                    onClick={handleConfirmReset}
                    className="px-3 py-1.5 rounded-lg bg-[#B5332A] text-[#F5EEDB] border border-[#1E1B18] text-xs font-extrabold cursor-pointer"
                  >
                    {isEn ? 'Yes, Reset' : 'হ্যাঁ, মুছে ফেলুন'}
                  </button>
                </div>
              </div>
            )}

            {resetDoneMsg && (
              <div role="status" className="mt-2 text-xs font-extrabold text-[#174E3B]">
                {isEn ? 'All saved progress has been reset.' : 'সব অগ্রগতি সফলভাবে রিসেট করা হয়েছে।'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
