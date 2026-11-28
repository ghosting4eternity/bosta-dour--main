import { useState } from 'react';
import {
  COSMETIC_CATALOG,
  SHOP_CATEGORY_LABELS,
  type CosmeticCategory,
  type ShopActionResult,
} from '../game/cosmetics';
import { CATEGORY_EN_LABELS, COSMETIC_EN_COPY, type Language } from '../game/i18n';
import type { HudSnapshot } from '../game/types';
import { CosmeticPreview } from './CosmeticPreview';

interface ShopModalProps {
  open: boolean;
  lang: Language;
  hud: HudSnapshot;
  onClose: () => void;
  onPurchase: (itemId: string) => ShopActionResult;
  onEquip: (itemId: string) => ShopActionResult;
}

function localizeShopResult(res: ShopActionResult, itemId: string, lang: Language): string {
  if (lang === 'bn') return res.messageBn;
  if (res.reason === 'purchased') return 'Added to your collection!';
  if (res.reason === 'already_owned') return 'Already in your collection.';
  if (res.reason === 'insufficient_coins' || res.reason === 'insufficient_gold') {
    return 'Not enough coins!';
  }
  if (res.reason === 'equipped') {
    const enName = COSMETIC_EN_COPY[itemId]?.nameEn ?? 'Item';
    return `Equipped ${enName}!`;
  }
  return 'Purchase required first.';
}

export function ShopModal({
  open,
  lang,
  hud,
  onClose,
  onPurchase,
  onEquip,
}: ShopModalProps) {
  const [activeCategory, setActiveCategory] = useState<CosmeticCategory>('sack');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  if (!open) return null;

  const isEn = lang === 'en';
  const ownedSet = new Set(hud.ownedCosmeticIds);
  const categoryItems = COSMETIC_CATALOG.filter((item) => item.category === activeCategory);

  const handleBuy = (itemId: string) => {
    const res = onPurchase(itemId);
    setFeedback({ ok: res.ok, text: localizeShopResult(res, itemId, lang) });
  };

  const handleEquip = (itemId: string) => {
    const res = onEquip(itemId);
    setFeedback({ ok: res.ok, text: localizeShopResult(res, itemId, lang) });
  };

  const getItemName = (id: string, fallbackBn: string) =>
    isEn ? COSMETIC_EN_COPY[id]?.nameEn ?? fallbackBn : fallbackBn;

  const getItemDesc = (id: string, fallbackBn: string) =>
    isEn ? COSMETIC_EN_COPY[id]?.descriptionEn ?? fallbackBn : fallbackBn;

  const activeSack = COSMETIC_CATALOG.find((c) => c.id === hud.equippedCosmetics.sack);
  const activeShirt = COSMETIC_CATALOG.find((c) => c.id === hud.equippedCosmetics.shirt);
  const activeChar = COSMETIC_CATALOG.find((c) => c.id === hud.equippedCosmetics.character);
  const activeHat = COSMETIC_CATALOG.find((c) => c.id === hud.equippedCosmetics.hat);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-1.5 min-[380px]:p-3 sm:p-5 bg-[#1E1B18]/55 animate-hb-fade"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shop-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[94vh] flex flex-col rounded-xl hb-paper-surface border-2 border-[#1E1B18] shadow-[0_6px_0_#1E1B18] overflow-hidden animate-hb-panel">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 px-3.5 sm:px-6 py-3.5 bg-[#EAE0C8] border-b border-[#1E1B18]/25 shrink-0">
          <div className="min-w-0">
            <h2
              id="shop-modal-title"
              className="font-bengali-display font-bold text-lg sm:text-2xl text-[#1E1B18] leading-snug"
            >
              {isEn ? 'Basta Shop' : 'বস্তার হাট'}
            </h2>
            <p className="text-[11px] sm:text-sm font-semibold text-[#5C5042]">
              {isEn
                ? 'Unlock sacks, runners, shirts & caps with Coins and Heritage Gold'
                : 'কয়েন ও ঐতিহ্য মুদ্রা দিয়ে বস্তা, চরিত্র, জামা এবং টুপি সংগ্রহ করুন'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-3">
            <div
              className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-[#F5EEDB] border border-[#1E1B18]/65"
              aria-label={`${isEn ? 'Coins' : 'কয়েন'} ${hud.walletCoins}`}
            >
              <span className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-[#B48A3E] border border-[#1E1B18] inline-block shrink-0" />
              <span className="hidden min-[380px]:inline text-[11px] sm:text-xs font-bold text-[#5C5042]">
                {isEn ? 'Coins' : 'কয়েন'}
              </span>
              <span className="font-mono-num text-xs sm:text-sm font-extrabold text-[#1E1B18]" data-testid="shop-wallet-coins">
                {hud.walletCoins}
              </span>
            </div>

            <div
              className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-[#F5EEDB] border border-[#1E1B18]/65"
              aria-label={`${isEn ? 'Gold' : 'ঐতিহ্য মুদ্রা'} ${hud.walletGold}`}
            >
              <span className="w-3 h-3 sm:w-3.5 sm:h-3.5 rotate-45 bg-[#A84432] border border-[#1E1B18] inline-block shrink-0" />
              <span className="hidden min-[380px]:inline text-[11px] sm:text-xs font-bold text-[#5C5042]">
                {isEn ? 'Gold' : 'ঐতিহ্য মুদ্রা'}
              </span>
              <span className="font-mono-num text-xs sm:text-sm font-extrabold text-[#1E1B18]" data-testid="shop-wallet-gold">
                {hud.walletGold}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close shop' : 'বস্তার হাট বন্ধ করুন'}
              className="px-3 sm:px-3.5 py-1.5 rounded-lg bg-[#F5EEDB] hover:bg-[#FAF5E8] border border-[#1E1B18] shadow-[0_2px_0_#1E1B18] text-xs sm:text-sm font-extrabold text-[#1E1B18] cursor-pointer min-h-[36px]"
            >
              {isEn ? 'Close' : 'বন্ধ করি'}
            </button>
          </div>
        </div>

        <div className="hb-kantha-rule shrink-0" aria-hidden="true" />

        {/* Body */}
        <div className="overflow-y-auto touch-pan-y overscroll-contain p-3 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#FAF5E8] border-2 border-[#1E1B18]/80">
            <div className="flex items-center gap-3.5">
              <div className="rounded-xl bg-[#EAE0C8] border border-[#1E1B18]/30 p-1">
                <CosmeticPreview
                  equipped={hud.equippedCosmetics}
                  width={76}
                  height={88}
                  animate
                />
              </div>
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wide text-[#5C5042]">
                  {isEn ? 'Equipped Loadout' : 'বর্তমান সাজ'}
                </div>
                <div className="text-sm sm:text-base font-extrabold text-[#1E1B18]">
                  {activeSack ? getItemName(activeSack.id, activeSack.nameBn) : ''} ·{' '}
                  {activeShirt ? getItemName(activeShirt.id, activeShirt.nameBn) : ''}
                </div>
                <div className="text-xs font-semibold text-[#5C5042]">
                  {isEn ? 'Runner' : 'চরিত্র'}: {activeChar ? getItemName(activeChar.id, activeChar.nameBn) : ''} ·{' '}
                  {isEn ? 'Hat' : 'টুপি'}: {activeHat ? getItemName(activeHat.id, activeHat.nameBn) : ''}
                </div>
              </div>
            </div>

            {feedback && (
              <div
                role="status"
                data-testid="shop-feedback"
                className={`px-3.5 py-2 rounded-lg border-2 border-[#1E1B18] text-xs sm:text-sm font-extrabold ${
                  feedback.ok
                    ? 'bg-[#174E3B] text-[#F5EEDB]'
                    : 'bg-[#B5332A] text-[#F5EEDB]'
                }`}
              >
                {feedback.text}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 sm:gap-2" role="tablist" aria-label={isEn ? 'Shop Categories' : 'বস্তার হাট বিভাগ'}>
            {SHOP_CATEGORY_LABELS.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-shop-tab={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg border-2 border-[#1E1B18] text-xs sm:text-sm font-extrabold cursor-pointer transition-colors min-h-[40px] ${
                    active
                      ? 'bg-[#1E3148] text-[#F5EEDB] shadow-[0_2px_0_#1E1B18]'
                      : 'bg-[#FAF5E8] text-[#1E1B18] hover:bg-[#EAE0C8]'
                  }`}
                >
                  {isEn ? CATEGORY_EN_LABELS[cat.id] : cat.labelBn}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {categoryItems.map((item) => {
              const isOwned = ownedSet.has(item.id);
              const isEquipped = hud.equippedCosmetics[item.category] === item.id;
              const canAfford =
                item.currency === 'coins'
                  ? hud.walletCoins >= item.price
                  : hud.walletGold >= item.price;

              return (
                <div
                  key={item.id}
                  data-shop-item={item.id}
                  className={`flex flex-col justify-between p-3.5 rounded-xl border-2 border-[#1E1B18] transition-colors ${
                    isEquipped
                      ? 'bg-[#EAE0C8] shadow-[0_3px_0_#1E1B18]'
                      : 'bg-[#FAF5E8] shadow-[0_2px_0_#1E1B18]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-[#F5EEDB] border border-[#1E1B18]/25 p-1 shrink-0">
                      <CosmeticPreview highlightItemId={item.id} width={68} height={78} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <h3 className="font-display font-extrabold text-base text-[#1E1B18] leading-snug">
                          {getItemName(item.id, item.nameBn)}
                        </h3>
                        {isEquipped && (
                          <span className="px-2 py-0.5 rounded bg-[#174E3B] text-[#F5EEDB] text-[10px] font-extrabold shrink-0">
                            {isEn ? 'Equipped' : 'পরা আছে'}
                          </span>
                        )}
                        {!isEquipped && isOwned && (
                          <span className="px-2 py-0.5 rounded bg-[#B48A3E]/25 border border-[#1E1B18]/30 text-[#1E1B18] text-[10px] font-extrabold shrink-0">
                            {isEn ? 'Owned' : 'সংগৃহীত'}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-medium text-[#5C5042] leading-relaxed">
                        {getItemDesc(item.id, item.descriptionBn)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-[#1E1B18]/15 flex items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-[#1E1B18] font-mono-num">
                      {item.price === 0
                        ? isEn
                          ? 'Starter Gift'
                          : 'শুরুর উপহার'
                        : item.currency === 'coins'
                          ? `${item.price} ${isEn ? 'Coins' : 'কয়েন'}`
                          : `${item.price} ${isEn ? 'Gold' : 'ঐতিহ্য মুদ্রা'}`}
                    </div>

                    {isEquipped ? (
                      <button
                        type="button"
                        disabled
                        className="px-3 py-1.5 rounded-lg bg-[#174E3B]/15 text-[#174E3B] border border-[#174E3B]/40 text-xs font-extrabold cursor-default"
                      >
                        {isEn ? 'Equipped' : 'পরা আছে'}
                      </button>
                    ) : isOwned ? (
                      <button
                        type="button"
                        data-equip-item={item.id}
                        onClick={() => handleEquip(item.id)}
                        className="px-3.5 py-1.5 rounded-lg bg-[#174E3B] hover:bg-[#113B2C] text-[#F5EEDB] border-2 border-[#1E1B18] shadow-[0_2px_0_#1E1B18] text-xs font-extrabold cursor-pointer"
                      >
                        {isEn ? 'Equip' : 'পরুন'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-buy-item={item.id}
                        onClick={() => handleBuy(item.id)}
                        className={`px-3.5 py-1.5 rounded-lg border-2 border-[#1E1B18] shadow-[0_2px_0_#1E1B18] text-xs font-extrabold cursor-pointer ${
                          canAfford
                            ? 'bg-[#A84432] hover:bg-[#913727] text-[#F5EEDB]'
                            : 'bg-[#F5EEDB] hover:bg-[#EAE0C8] text-[#5C5042]'
                        }`}
                      >
                        {isEn ? 'Buy' : 'কিনুন'}
                      </button>
                    )}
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
