import { useEffect, useState } from 'react';
import { soundEngine } from '../game/audio';
import type { Language } from '../game/i18n';
import { RallyCrestSvg } from './CityEmblemSvg';

interface TitleOverlayProps {
  lang: Language;
  walletCoins: number;
  walletGold: number;
  discoveredHistoricalCount: number;
  totalHistoricalCount: number;
  muted: boolean;
  onChangeLang: (lang: Language) => void;
  onStart: () => void;
  onToggleMute: () => void;
  onOpenShop: () => void;
  onOpenCollection: () => void;
  onOpenTutorial: () => void;
  onOpenAchievements: () => void;
  onOpenSettings: () => void;
}

export function TitleOverlay({
  lang,
  walletCoins,
  walletGold,
  discoveredHistoricalCount,
  totalHistoricalCount,
  muted,
  onChangeLang,
  onStart,
  onToggleMute,
  onOpenShop,
  onOpenCollection,
  onOpenTutorial,
  onOpenAchievements,
  onOpenSettings,
}: TitleOverlayProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const isEn = lang === 'en';

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [menuOpen]);

  const openMenuAction = (fn: () => void) => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    setMenuOpen(false);
    fn();
  };

  return (
    <div
      data-testid="title-overlay"
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between safe-shell-pad sm:px-6 sm:py-5 overflow-hidden"
    >
      {/* Subtle terracotta-inspired geometric parchment pattern backdrop */}
      <div
        aria-hidden="true"
        data-testid="title-pattern-backdrop"
        className="hb-paper-surface hb-title-surface absolute inset-0 -z-10 pointer-events-none"
      />

      {/* Subtle childhood environmental prop: drifting paper kite (ghuri) in open upper-right sky */}
      <div
        aria-hidden="true"
        data-testid="title-environmental-prop"
        className="pointer-events-none select-none absolute top-[13%] sm:top-[15%] right-[5%] sm:right-[10%] md:right-[14%] -z-[5] opacity-75 sm:opacity-85 animate-hb-kite"
      >
        <svg
          viewBox="0 0 110 118"
          className="w-14 h-16 sm:w-20 sm:h-22 md:w-24 md:h-26 overflow-visible"
          fill="none"
        >
          {/* Gossamer kite string trailing gently toward the rooftops */}
          <path
            d="M48 39 Q64 72 104 114"
            stroke="#5C5042"
            strokeOpacity="0.42"
            strokeWidth="1.15"
            strokeDasharray="2.5 2.5"
          />

          {/* Fluttering paper tail & saffron side streamers */}
          <g className="animate-hb-kite-tail">
            <path
              d="M48 54 L42 66 L54 66 Z"
              fill="#E2B43B"
              stroke="#1E1B18"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <path
              d="M48 66 Q56 76 47 86 Q40 94 49 103"
              stroke="#A84432"
              strokeOpacity="0.72"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M44 65 Q36 74 41 83"
              stroke="#174E3B"
              strokeOpacity="0.55"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>

          {/* Diamond paper kite body in Historical Bengal terracotta & ivory */}
          <path
            d="M48 12 L74 34 L48 55 L22 34 Z"
            fill="#FAF5E8"
            stroke="#1E1B18"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M48 12 L74 34 L48 55 Z" fill="#A84432" fillOpacity="0.88" />
          <path d="M48 12 L22 34 L48 34 Z" fill="#E2B43B" fillOpacity="0.65" />

          {/* Bamboo cross-spars & bridle */}
          <path d="M48 12 V55" stroke="#1E1B18" strokeOpacity="0.55" strokeWidth="1.2" />
          <path d="M22 34 Q48 27 74 34" stroke="#1E1B18" strokeOpacity="0.55" strokeWidth="1.2" />
          <circle cx="48" cy="33" r="1.8" fill="#1E1B18" />
        </svg>
      </div>

      {/* A. COMPACT, UNOBTRUSIVE HEADER */}
      <header className="pointer-events-auto w-full max-w-6xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <RallyCrestSvg className="w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
          <span className="font-bengali-display font-bold text-base sm:text-xl text-[#1E1B18] tracking-tight whitespace-nowrap">
            {isEn ? 'BOUNCE BACK' : 'বস্তা দৌড়'}
          </span>
        </div>

        {/* Animated Three-Line Hamburger Button */}
        <button
          type="button"
          data-testid="menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="main-nav-drawer"
          aria-label={
            menuOpen
              ? isEn
                ? 'Close navigation menu'
                : 'মেনু বন্ধ করুন'
              : isEn
                ? 'Open navigation menu'
                : 'মেনু খুলুন'
          }
          onClick={() => {
            soundEngine.unlock();
            soundEngine.playUiClick();
            setMenuOpen((prev) => !prev);
          }}
          className={`relative z-10 w-11 h-11 rounded-lg bg-[#F5EEDB]/92 hover:bg-[#FAF5E8] border border-[#1E1B18]/75 shadow-[0_2px_0_rgba(30,27,24,0.8)] active:translate-y-[1px] active:shadow-none flex flex-col items-center justify-center gap-[5px] cursor-pointer transition-all shrink-0 ${
            menuOpen ? 'opacity-0 pointer-events-none' : ''
          }`}
        >
          <span
            aria-hidden="true"
            className={`block w-5 h-[2px] bg-[#1E1B18] rounded-full transition-transform duration-200 ${
              menuOpen ? 'translate-y-[7px] rotate-45' : ''
            }`}
          />
          <span
            aria-hidden="true"
            className={`block w-5 h-[2px] bg-[#1E1B18] rounded-full transition-opacity duration-150 ${
              menuOpen ? 'opacity-0' : 'opacity-100'
            }`}
          />
          <span
            aria-hidden="true"
            className={`block w-5 h-[2px] bg-[#1E1B18] rounded-full transition-transform duration-200 ${
              menuOpen ? '-translate-y-[7px] -rotate-45' : ''
            }`}
          />
        </button>
      </header>

      {/* B. QUIET, UNBOXED CENTRAL HERO COMPOSITION */}
      <section
        aria-label={isEn ? 'Title screen' : 'খেলার মূল পর্দা'}
        className="hb-hero-wrap pointer-events-none w-full max-w-3xl mx-auto flex flex-col items-center text-center pt-4 sm:pt-8 md:pt-10 mb-auto"
      >
        <div className="pointer-events-auto flex flex-col items-center max-w-full px-2">
          <h1 className="font-bengali-display font-extrabold hb-hero-title text-[#1E1B18] tracking-tight [text-shadow:0_2px_0_rgba(245,238,219,0.95)]">
            {isEn ? 'BOUNCE BACK' : 'বস্তা দৌড়'}
          </h1>

          <div className="hb-kantha-rule w-16 my-2 sm:my-3 opacity-90" aria-hidden="true" />

          <p className="font-bengali font-semibold hb-hero-tagline text-[#1E3148] max-w-md text-balance [text-shadow:0_1px_0_rgba(245,238,219,0.9)]">
            {isEn
              ? 'Neighbourhood lanes, village paths, an afternoon with friends.'
              : 'পাড়ার রাস্তা, মেঠো পথ, বন্ধুদের সাথে বিকেলের দৌড়।'}
          </p>

          <div className="hb-hero-cta-wrap mt-5 sm:mt-7">
            <button
              type="button"
              data-start="true"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiClick();
                onStart();
              }}
              className="px-8 sm:px-10 py-3 sm:py-3.5 rounded-lg bg-[#A84432] hover:bg-[#913727] active:translate-y-[2px] text-[#F5EEDB] font-display font-bold hb-hero-cta border-2 border-[#1E1B18] shadow-[0_4px_0_#1E1B18] active:shadow-[0_1px_0_#1E1B18] transition-all cursor-pointer whitespace-nowrap min-h-[48px]"
            >
              {isEn ? 'Start Run' : 'দৌড়ানো শুরু'}
            </button>
          </div>
        </div>
      </section>

      {/* Subtle footer spacer keeping central hero elevated over the lower-center protagonist */}
      <div className="h-4 sm:h-8 pointer-events-none" aria-hidden="true" />

      {/* C. HAMBURGER NAVIGATION DRAWER */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 pointer-events-auto flex justify-end bg-[#1E1B18]/45 animate-hb-fade"
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Game Menu' : 'খেলার মেনু'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setMenuOpen(false);
          }}
        >
          <aside
            id="main-nav-drawer"
            className="w-full max-w-[300px] sm:max-w-[348px] h-full hb-paper-surface border-l-2 border-[#1E1B18] shadow-[-6px_0_24px_rgba(30,27,24,0.22)] flex flex-col justify-between overflow-y-auto touch-pan-y overscroll-contain animate-hb-drawer"
          >
            <div>
              {/* Drawer Header */}
              <div className="flex items-center justify-between gap-2 px-5 pt-5 pb-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <RallyCrestSvg className="w-7 h-7 shrink-0" />
                  <span className="font-bengali-display font-bold text-lg text-[#1E1B18] truncate">
                    {isEn ? 'BOUNCE BACK' : 'বস্তা দৌড়'}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="menu-close"
                  onClick={() => {
                    soundEngine.playUiClick();
                    setMenuOpen(false);
                  }}
                  aria-label={isEn ? 'Close menu' : 'মেনু বন্ধ করুন'}
                  className="px-3 py-1.5 rounded-lg bg-[#EAE0C8] hover:bg-[#FAF5E8] border border-[#1E1B18]/65 text-xs font-bold text-[#1E1B18] cursor-pointer min-h-[36px]"
                >
                  {isEn ? 'Close' : 'বন্ধ'}
                </button>
              </div>

              <div className="hb-kantha-rule mx-5" aria-hidden="true" />

              {/* Compact Wallet Ledger inside Menu (not cluttering homepage) */}
              <div className="mx-5 mt-3.5 px-3.5 py-2.5 rounded-lg bg-[#EAE0C8]/75 border border-[#1E1B18]/20 flex items-center justify-between gap-3 text-xs font-bold text-[#1E1B18]">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B48A3E] border border-[#1E1B18]" />
                  <span className="text-[#5C5042]">{isEn ? 'Coins' : 'কয়েন'}</span>
                  <span className="font-mono-num" data-testid="menu-wallet-coins">
                    {walletCoins}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rotate-45 bg-[#A84432] border border-[#1E1B18]" />
                  <span className="text-[#5C5042]">{isEn ? 'Gold' : 'ঐতিহ্য মুদ্রা'}</span>
                  <span className="font-mono-num" data-testid="menu-wallet-gold">
                    {walletGold}
                  </span>
                </div>
              </div>

              {/* 7 Navigation Items */}
              <nav aria-label={isEn ? 'Main menu' : 'প্রধান মেনু'} className="px-5 py-4 space-y-1.5">
                <button
                  type="button"
                  data-nav="shop"
                  onClick={() => openMenuAction(onOpenShop)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg hover:bg-[#EAE0C8] border border-transparent hover:border-[#1E1B18]/25 text-left font-display font-bold text-sm sm:text-base text-[#1E1B18] cursor-pointer transition-colors min-h-[46px]"
                >
                  <span>{isEn ? 'Basta Shop' : 'বস্তার হাট'}</span>
                  <span className="text-xs font-semibold text-[#A84432]">
                    {isEn ? 'Outfits & Sacks' : 'সাজ-পোশাক'}
                  </span>
                </button>

                <button
                  type="button"
                  data-collection="true"
                  data-nav="collection"
                  onClick={() => openMenuAction(onOpenCollection)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg hover:bg-[#EAE0C8] border border-transparent hover:border-[#1E1B18]/25 text-left font-display font-bold text-sm sm:text-base text-[#1E1B18] cursor-pointer transition-colors min-h-[46px]"
                >
                  <span>{isEn ? 'My Collection' : 'আমার সংগ্রহ'}</span>
                  <span className="font-mono-num text-xs font-bold text-[#174E3B]">
                    {discoveredHistoricalCount}/{totalHistoricalCount}
                  </span>
                </button>

                <button
                  type="button"
                  data-nav="achievements"
                  onClick={() => openMenuAction(onOpenAchievements)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg hover:bg-[#EAE0C8] border border-transparent hover:border-[#1E1B18]/25 text-left font-display font-bold text-sm sm:text-base text-[#1E1B18] cursor-pointer transition-colors min-h-[46px]"
                >
                  <span>{isEn ? 'Achievements' : 'অর্জন'}</span>
                  <span className="text-xs font-semibold text-[#5C5042]">
                    {isEn ? 'Milestones' : 'মাইলফলক'}
                  </span>
                </button>

                <button
                  type="button"
                  data-nav="tutorial"
                  onClick={() => openMenuAction(onOpenTutorial)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg hover:bg-[#EAE0C8] border border-transparent hover:border-[#1E1B18]/25 text-left font-display font-bold text-sm sm:text-base text-[#1E1B18] cursor-pointer transition-colors min-h-[46px]"
                >
                  <span>{isEn ? 'How to Play' : 'খেলার নিয়ম'}</span>
                  <span className="text-xs font-semibold text-[#5C5042]">
                    {isEn ? 'Interactive Guide' : 'নিয়ন্ত্রণ ও অনুশীলন'}
                  </span>
                </button>

                <button
                  type="button"
                  data-nav="settings"
                  onClick={() => openMenuAction(onOpenSettings)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg hover:bg-[#EAE0C8] border border-transparent hover:border-[#1E1B18]/25 text-left font-display font-bold text-sm sm:text-base text-[#1E1B18] cursor-pointer transition-colors min-h-[46px]"
                >
                  <span>{isEn ? 'Settings' : 'সেটিংস'}</span>
                  <span className="text-xs font-semibold text-[#5C5042]">
                    {isEn ? 'Preferences' : 'শব্দ ও ভাষা'}
                  </span>
                </button>

                <div className="my-2 border-t border-[#1E1B18]/15" />

                {/* 6. Sound Toggle */}
                <button
                  type="button"
                  data-testid="menu-sound-toggle"
                  aria-pressed={!muted}
                  onClick={() => {
                    soundEngine.unlock();
                    onToggleMute();
                    if (muted) soundEngine.playUiClick();
                  }}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg hover:bg-[#EAE0C8] border border-transparent hover:border-[#1E1B18]/25 text-left font-display font-bold text-sm sm:text-base text-[#1E1B18] cursor-pointer transition-colors min-h-[46px]"
                >
                  <span>{muted ? (isEn ? 'Sound Off' : 'শব্দ বন্ধ') : isEn ? 'Sound On' : 'শব্দ চালু'}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                      muted
                        ? 'bg-[#B5332A]/15 text-[#B5332A]'
                        : 'bg-[#174E3B]/15 text-[#174E3B]'
                    }`}
                  >
                    {muted ? (isEn ? 'Muted' : 'বন্ধ') : isEn ? 'Active' : 'চালু'}
                  </span>
                </button>

                {/* 7. Language Switcher */}
                <div className="flex items-center justify-between px-3.5 py-2.5 min-h-[46px]">
                  <span className="font-display font-bold text-sm text-[#1E1B18]">
                    {isEn ? 'Language' : 'ভাষা'}
                  </span>
                  <div
                    className="inline-flex items-center p-0.5 rounded-lg bg-[#EAE0C8] border border-[#1E1B18]/50"
                    role="group"
                    aria-label={isEn ? 'Language' : 'ভাষা'}
                  >
                    <button
                      type="button"
                      data-lang="bn"
                      aria-pressed={lang === 'bn'}
                      onClick={() => {
                        soundEngine.playUiClick();
                        onChangeLang('bn');
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                        lang === 'bn'
                          ? 'bg-[#1E3148] text-[#F5EEDB]'
                          : 'text-[#1E1B18] hover:bg-[#F5EEDB]/70'
                      }`}
                    >
                      বাংলা
                    </button>
                    <button
                      type="button"
                      data-lang="en"
                      aria-pressed={lang === 'en'}
                      onClick={() => {
                        soundEngine.playUiClick();
                        onChangeLang('en');
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                        lang === 'en'
                          ? 'bg-[#1E3148] text-[#F5EEDB]'
                          : 'text-[#1E1B18] hover:bg-[#F5EEDB]/70'
                      }`}
                    >
                      EN
                    </button>
                  </div>
                </div>
              </nav>
            </div>

            {/* Quiet Drawer Footer */}
            <div className="px-5 py-3.5 border-t border-[#1E1B18]/15 text-[11px] font-medium text-[#5C5042]">
              {isEn
                ? 'Dhaka · Chattagram · Sylhet'
                : 'ঢাকা · চট্টগ্রাম · সিলেট'}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
