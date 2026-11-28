import {
  COSMETIC_CATALOG,
  SHOP_CATEGORY_LABELS,
  type ShopActionResult,
} from '../game/cosmetics';
import { CATEGORY_EN_LABELS, COSMETIC_EN_COPY, type Language } from '../game/i18n';
import { MAP_IDS, MAPS } from '../game/maps';
import type { HudSnapshot } from '../game/types';
import { CosmeticPreview } from './CosmeticPreview';

interface CollectionModalProps {
  open: boolean;
  lang: Language;
  hud: HudSnapshot;
  onClose: () => void;
  onEquipCosmetic: (itemId: string) => ShopActionResult;
}

export function CollectionModal({
  open,
  lang,
  hud,
  onClose,
  onEquipCosmetic,
}: CollectionModalProps) {
  if (!open) return null;

  const isEn = lang === 'en';
  const discoveredSet = new Set(hud.discoveredHistoricalIds);
  const ownedSet = new Set(hud.ownedCosmeticIds);
  const lifetimeRounded = Math.floor(hud.lifetimeDistanceMetres);
  const progressPct = Math.min(
    100,
    Math.max(0, (hud.lifetimeDistanceMetres / hud.platinumThresholdMetres) * 100)
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-1.5 min-[380px]:p-3 sm:p-5 bg-[#1E1B18]/55 animate-hb-fade"
      role="dialog"
      aria-modal="true"
      aria-labelledby="collection-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[94vh] flex flex-col rounded-xl hb-paper-surface border-2 border-[#1E1B18] shadow-[0_6px_0_#1E1B18] overflow-hidden animate-hb-panel">
        <div className="flex items-center justify-between gap-2 px-3.5 sm:px-5 py-3.5 bg-[#EAE0C8] border-b border-[#1E1B18]/25 shrink-0">
          <div className="min-w-0">
            <h2
              id="collection-modal-title"
              className="font-bengali-display font-bold text-lg sm:text-2xl text-[#1E1B18] leading-snug"
            >
              {isEn ? 'My Collection' : 'আমার সংগ্রহ'}
            </h2>
            <p className="text-[11px] sm:text-xs font-semibold text-[#5C5042]">
              {isEn
                ? 'Unlocked sacks, outfits, historical coins & Platinum milestone'
                : 'সংগৃহীত বস্তা, পোশাক, ঐতিহাসিক মুদ্রা ও প্ল্যাটিনাম মাইলফলক'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close collection' : 'আমার সংগ্রহ বন্ধ করুন'}
            className="px-3 sm:px-3.5 py-1.5 rounded-lg bg-[#F5EEDB] hover:bg-[#FAF5E8] border border-[#1E1B18] shadow-[0_2px_0_#1E1B18] text-xs font-extrabold text-[#1E1B18] cursor-pointer shrink-0 min-h-[36px]"
          >
            {isEn ? 'Close' : 'বন্ধ করি'}
          </button>
        </div>

        <div className="hb-kantha-rule shrink-0" aria-hidden="true" />

        <div className="overflow-y-auto touch-pan-y overscroll-contain p-3 sm:p-5 space-y-5">
          <section aria-label={isEn ? 'Outfits & Sacks' : 'পোশাক ও বস্তা সংগ্রহ'} className="space-y-3">
            <h3 className="font-bengali-display font-bold text-base text-[#1E1B18]">
              {isEn
                ? `Sacks & Outfits (${hud.ownedCosmeticIds.length}/${COSMETIC_CATALOG.length})`
                : `বস্তা ও সাজ-পোশাক (${hud.ownedCosmeticIds.length}/${COSMETIC_CATALOG.length})`}
            </h3>

            {SHOP_CATEGORY_LABELS.map((cat) => {
              const items = COSMETIC_CATALOG.filter((item) => item.category === cat.id);
              return (
                <div key={cat.id} className="space-y-2">
                  <div className="text-xs font-extrabold text-[#174E3B]">
                    {isEn ? CATEGORY_EN_LABELS[cat.id] : cat.labelBn}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {items.map((item) => {
                      const owned = ownedSet.has(item.id);
                      const equipped = hud.equippedCosmetics[item.category] === item.id;
                      const statusLabel = equipped
                        ? isEn
                          ? 'Equipped'
                          : 'পরা আছে'
                        : owned
                          ? isEn
                            ? 'Collected'
                            : 'সংগৃহীত'
                          : isEn
                            ? 'Locked'
                            : 'লক করা';

                      return (
                        <div
                          key={item.id}
                          className={`p-2.5 rounded-xl border-2 flex flex-col justify-between ${
                            equipped
                              ? 'bg-[#EAE0C8] border-[#1E1B18]'
                              : owned
                                ? 'bg-[#FAF5E8] border-[#1E1B18]'
                                : 'bg-[#EAE0C8]/55 border-[#1E1B18]/30 opacity-85'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="rounded-lg bg-[#F5EEDB] border border-[#1E1B18]/25 p-0.5 shrink-0">
                              <CosmeticPreview highlightItemId={item.id} width={52} height={60} />
                            </div>
                            <div className="min-w-0">
                              <div className="font-display font-extrabold text-xs sm:text-sm text-[#1E1B18] truncate">
                                {isEn ? COSMETIC_EN_COPY[item.id]?.nameEn ?? item.nameBn : item.nameBn}
                              </div>
                              <span
                                className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold border ${
                                  equipped
                                    ? 'bg-[#174E3B] text-[#F5EEDB] border-[#1E1B18]'
                                    : owned
                                      ? 'bg-[#B48A3E]/25 text-[#1E1B18] border-[#1E1B18]/30'
                                      : 'bg-[#F5EEDB] text-[#5C5042] border-[#1E1B18]/25'
                                }`}
                              >
                                {statusLabel}
                              </span>
                            </div>
                          </div>

                          {owned && !equipped && (
                            <button
                              type="button"
                              onClick={() => onEquipCosmetic(item.id)}
                              className="mt-2 w-full py-1 rounded-lg bg-[#174E3B] hover:bg-[#113B2C] text-[#F5EEDB] text-[11px] font-extrabold border border-[#1E1B18] cursor-pointer"
                            >
                              {isEn ? 'Equip' : 'পরুন'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </section>

          <section
            aria-label={isEn ? 'Platinum Distance Milestone' : 'প্ল্যাটিনাম দূরত্ব মাইলফলক'}
            className="p-4 rounded-xl border-2 border-[#1E1B18]/80 bg-[#FAF5E8]"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bengali-display font-bold text-base text-[#1E1B18]">
                    {isEn ? 'Platinum Distance Badge' : 'প্ল্যাটিনাম দূরত্ব ব্যাজ'}
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-extrabold border border-[#1E1B18] ${
                      hud.platinumUnlocked
                        ? 'bg-[#174E3B] text-[#F5EEDB]'
                        : 'bg-[#F5EEDB] text-[#5C5042]'
                    }`}
                  >
                    {hud.platinumUnlocked
                      ? isEn
                        ? 'Collected'
                        : 'সংগৃহীত'
                      : isEn
                        ? 'Locked'
                        : 'লক করা'}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-semibold text-[#5C5042]">
                  {isEn ? (
                    <>
                      Unlocked after travelling over{' '}
                      <span className="font-mono-num font-extrabold text-[#1E1B18]">
                        {hud.platinumThresholdMetres.toLocaleString()} m
                      </span>{' '}
                      across Dhaka, Chattagram & Sylhet.
                    </>
                  ) : (
                    <>
                      ঢাকা, চট্টগ্রাম ও সিলেটে মোট{' '}
                      <span className="font-mono-num font-extrabold text-[#1E1B18]">
                        {hud.platinumThresholdMetres.toLocaleString()} মিটার
                      </span>{' '}
                      দূরত্ব অতিক্রম করলে আনলক হয়।
                    </>
                  )}
                </p>
              </div>
              <div className="text-left sm:text-right font-mono-num text-sm font-extrabold text-[#1E1B18]">
                {lifetimeRounded.toLocaleString()} / {hud.platinumThresholdMetres.toLocaleString()}{' '}
                {isEn ? 'm' : 'মি'} ({progressPct.toFixed(2)}%)
              </div>
            </div>
            <div className="mt-2.5 h-2.5 w-full rounded-full bg-[#F5EEDB] border border-[#1E1B18] overflow-hidden">
              <div
                className="h-full bg-[#174E3B]"
                style={{ width: `${Math.max(hud.platinumUnlocked ? 100 : 1.5, progressPct)}%` }}
              />
            </div>
          </section>

          <section aria-label={isEn ? 'Heritage Coins' : 'ঐতিহ্য মুদ্রা সংগ্রহ'}>
            <h3 className="font-bengali-display font-bold text-base text-[#1E1B18] mb-2">
              {isEn
                ? `Heritage Coins (${hud.discoveredHistoricalIds.length}/${hud.totalHistoricalCount})`
                : `ঐতিহ্য মুদ্রা (${hud.discoveredHistoricalIds.length}/${hud.totalHistoricalCount})`}
            </h3>

            <div className="space-y-3">
              {MAP_IDS.map((mapId) => {
                const mapDef = MAPS[mapId];
                return (
                  <div key={mapId} className="space-y-1.5">
                    <div className="text-xs font-extrabold text-[#1E3148]">
                      {isEn ? mapDef.name : mapDef.nameBn}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {mapDef.landmarks.map((lm) => {
                        const found = discoveredSet.has(lm.id);
                        return (
                          <div
                            key={lm.id}
                            className={`p-2.5 rounded-xl border-2 ${
                              found
                                ? 'bg-[#FAF5E8] border-[#1E1B18]'
                                : 'bg-[#EAE0C8]/65 border-[#1E1B18]/30 text-[#5C5042]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-display text-xs font-extrabold text-[#1E1B18] truncate">
                                {isEn ? lm.name : lm.nameBn}
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-extrabold shrink-0 border ${
                                  found
                                    ? 'bg-[#174E3B] text-[#F5EEDB] border-[#1E1B18]'
                                    : 'bg-[#F5EEDB] text-[#5C5042] border-[#1E1B18]/30'
                                }`}
                              >
                                {found
                                  ? isEn
                                    ? 'Collected'
                                    : 'সংগৃহীত'
                                  : isEn
                                    ? 'Locked'
                                    : 'লক করা'}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] leading-snug text-[#5C5042]">
                              {found
                                ? lm.history
                                : isEn
                                  ? `Find the Heritage Coin near ${lm.name} in ${mapDef.name}.`
                                  : `${mapDef.nameBn} মাঠে ${lm.nameBn} গেটের পাশে ঐতিহ্য মুদ্রাটি খুঁজে নিন।`}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
