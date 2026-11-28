import { COSMETIC_CATALOG, DEFAULT_OWNED_COSMETIC_IDS } from '../game/cosmetics';
import type { Language } from '../game/i18n';
import type { HudSnapshot } from '../game/types';

interface AchievementsModalProps {
  open: boolean;
  lang: Language;
  hud: HudSnapshot;
  onClose: () => void;
}

export function AchievementsModal({ open, lang, hud, onClose }: AchievementsModalProps) {
  if (!open) return null;

  const isEn = lang === 'en';
  const lifetimeM = Math.floor(hud.lifetimeDistanceMetres);
  const platinumPct = Math.min(
    100,
    Math.max(0, (hud.lifetimeDistanceMetres / hud.platinumThresholdMetres) * 100)
  );
  const unlockedCosmeticsCount = Math.max(
    0,
    hud.ownedCosmeticIds.length - DEFAULT_OWNED_COSMETIC_IDS.length
  );
  const totalBuyableCosmetics =
    COSMETIC_CATALOG.length - DEFAULT_OWNED_COSMETIC_IDS.length;

  const milestones = [
    {
      id: 'first_100m',
      title: isEn ? 'First Street Run' : 'মাঠের প্রথম দৌড়',
      desc: isEn
        ? 'Travel at least 100m in a single run.'
        : 'এক দৌড়ে কমপক্ষে ১০০ মিটার অতিক্রম করুন।',
      current: hud.bestDistance,
      target: 100,
      unit: isEn ? 'm' : 'মিটার',
      done: hud.bestDistance >= 100,
    },
    {
      id: 'coin_collector',
      title: isEn ? 'Coin Collector' : 'কয়েন সংগ্রাহক',
      desc: isEn
        ? 'Collect 50 general coins across your runs.'
        : 'মোট ৫০টি সাধারণ কয়েন সংগ্রহ করুন।',
      current: hud.totalCoinsCollectedLifetime,
      target: 50,
      unit: isEn ? 'Coins' : 'কয়েন',
      done: hud.totalCoinsCollectedLifetime >= 50,
    },
    {
      id: 'heritage_explorer',
      title: isEn ? 'Heritage Explorer' : 'ঐতিহ্য অভিযাত্রী',
      desc: isEn
        ? 'Discover all Heritage Coins across Dhaka, Chattagram & Sylhet.'
        : 'ঢাকা, চট্টগ্রাম ও সিলেটের সব ঐতিহ্য মুদ্রা আবিষ্কার করুন।',
      current: hud.discoveredHistoricalIds.length,
      target: hud.totalHistoricalCount,
      unit: isEn ? 'Sites' : 'স্থান',
      done:
        hud.totalHistoricalCount > 0 &&
        hud.discoveredHistoricalIds.length >= hud.totalHistoricalCount,
    },
    {
      id: 'bastar_hat_patron',
      title: isEn ? 'Basta Shop Patron' : 'বস্তার হাটের ক্রেতা',
      desc: isEn
        ? 'Unlock at least 3 new cosmetic items from Basta Shop.'
        : 'বস্তার হাট থেকে কমপক্ষে ৩টি নতুন সাজ সংগ্রহ করুন।',
      current: unlockedCosmeticsCount,
      target: Math.min(3, totalBuyableCosmetics),
      unit: isEn ? 'Items' : 'টি',
      done: unlockedCosmeticsCount >= 3,
    },
    {
      id: 'platinum_916km',
      title: isEn ? 'Platinum Runner' : 'প্ল্যাটিনাম দৌড়বিদ',
      desc: isEn
        ? 'Surpass 916,000 metres of genuine travelled distance across Bangladesh.'
        : 'সারা বাংলাদেশে মোট ৯,১৬,০০০ মিটার দূরত্ব অতিক্রম করুন।',
      current: lifetimeM,
      target: hud.platinumThresholdMetres,
      unit: isEn ? 'm' : 'মিটার',
      done: hud.platinumUnlocked,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-1.5 min-[380px]:p-3 sm:p-5 bg-[#1E1B18]/55 animate-hb-fade"
      role="dialog"
      aria-modal="true"
      aria-labelledby="achievements-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[94vh] flex flex-col rounded-xl hb-paper-surface border-2 border-[#1E1B18] shadow-[0_6px_0_#1E1B18] overflow-hidden animate-hb-panel">
        <div className="flex items-center justify-between gap-2 px-3.5 sm:px-5 py-3.5 bg-[#EAE0C8] border-b border-[#1E1B18]/25 shrink-0">
          <div className="min-w-0">
            <h2
              id="achievements-modal-title"
              className="font-bengali-display font-bold text-lg sm:text-2xl text-[#1E1B18] leading-snug"
            >
              {isEn ? 'Achievements & Milestones' : 'অর্জন ও মাইলফলক'}
            </h2>
            <p className="text-[11px] sm:text-xs font-semibold text-[#5C5042]">
              {isEn
                ? 'Live stats and milestones from your actual runs'
                : 'আপনার বাস্তব খেলার রেকর্ড ও ঐতিহ্য অভিযানের অগ্রগতি'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close achievements' : 'অর্জন বন্ধ করুন'}
            className="px-3 sm:px-3.5 py-1.5 rounded-lg bg-[#F5EEDB] hover:bg-[#FAF5E8] border border-[#1E1B18] shadow-[0_2px_0_#1E1B18] text-xs font-extrabold text-[#1E1B18] cursor-pointer shrink-0 min-h-[36px]"
          >
            {isEn ? 'Close' : 'বন্ধ করি'}
          </button>
        </div>

        <div className="hb-kantha-rule shrink-0" aria-hidden="true" />

        <div className="overflow-y-auto touch-pan-y overscroll-contain p-3 sm:p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-[#FAF5E8] border-2 border-[#1E1B18]/80">
              <div className="text-xs font-bold text-[#5C5042]">
                {isEn ? 'Total Distance' : 'মোট দূরত্ব'}
              </div>
              <div className="font-mono-num text-lg font-extrabold text-[#1E1B18]">
                {lifetimeM.toLocaleString()} {isEn ? 'm' : 'মি'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF5E8] border-2 border-[#1E1B18]/80">
              <div className="text-xs font-bold text-[#5C5042]">
                {isEn ? 'Best Run' : 'সেরা দৌড়'}
              </div>
              <div className="font-mono-num text-lg font-extrabold text-[#174E3B]">
                {hud.bestDistance.toLocaleString()} {isEn ? 'm' : 'মি'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF5E8] border-2 border-[#1E1B18]/80">
              <div className="text-xs font-bold text-[#5C5042]">
                {isEn ? 'Lifetime Coins' : 'মোট সংগৃহীত কয়েন'}
              </div>
              <div className="font-mono-num text-lg font-extrabold text-[#B48A3E]">
                {hud.totalCoinsCollectedLifetime.toLocaleString()}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF5E8] border-2 border-[#1E1B18]/80">
              <div className="text-xs font-bold text-[#5C5042]">
                {isEn ? 'Heritage Sites' : 'ঐতিহ্য আবিষ্কার'}
              </div>
              <div className="font-mono-num text-lg font-extrabold text-[#A84432]">
                {hud.discoveredHistoricalIds.length}/{hud.totalHistoricalCount}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#FAF5E8] border-2 border-[#1E1B18]/80">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bengali-display font-bold text-base text-[#1E1B18]">
                  {isEn ? '916,000m Platinum Badge' : '৯,১৬,০০০ মিটার প্ল্যাটিনাম ব্যাজ'}
                </span>
                <p className="text-xs font-semibold text-[#5C5042]">
                  {isEn
                    ? 'Earned strictly through genuine distance travelled on foot'
                    : 'কেবল প্রকৃত দৌড়ে অতিক্রান্ত দূরত্ব থেকেই এই সম্মাননা অর্জিত হয়'}
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold border border-[#1E1B18] ${
                  hud.platinumUnlocked
                    ? 'bg-[#174E3B] text-[#F5EEDB]'
                    : 'bg-[#EAE0C8] text-[#1E1B18]'
                }`}
              >
                {hud.platinumUnlocked
                  ? isEn
                    ? 'Unlocked'
                    : 'অর্জিত'
                  : `${platinumPct.toFixed(2)}%`}
              </span>
            </div>
            <div className="mt-2.5 h-2.5 rounded-full bg-[#F5EEDB] border border-[#1E1B18] overflow-hidden">
              <div
                className="h-full bg-[#174E3B]"
                style={{ width: `${Math.max(hud.platinumUnlocked ? 100 : 1.5, platinumPct)}%` }}
              />
            </div>
          </div>

          <div className="space-y-2.5">
            {milestones.map((m) => {
              const pct = Math.min(100, Math.round((m.current / Math.max(1, m.target)) * 100));
              return (
                <div
                  key={m.id}
                  className={`p-3.5 rounded-xl border-2 border-[#1E1B18]/80 ${
                    m.done ? 'bg-[#174E3B]/10' : 'bg-[#FAF5E8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-extrabold text-sm sm:text-base text-[#1E1B18]">
                        {m.title}
                      </h3>
                      <p className="text-xs font-semibold text-[#5C5042]">{m.desc}</p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg border border-[#1E1B18] text-[11px] font-extrabold shrink-0 ${
                        m.done
                          ? 'bg-[#174E3B] text-[#F5EEDB]'
                          : 'bg-[#F5EEDB] text-[#5C5042]'
                      }`}
                    >
                      {m.done
                        ? isEn
                          ? 'Done'
                          : 'সম্পন্ন'
                        : `${Math.min(m.current, m.target).toLocaleString()} / ${m.target.toLocaleString()} ${m.unit}`}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-[#F5EEDB] border border-[#1E1B18]/45 overflow-hidden">
                    <div
                      className={`h-full ${m.done ? 'bg-[#174E3B]' : 'bg-[#B48A3E]'}`}
                      style={{ width: `${Math.max(m.done ? 100 : 2, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
