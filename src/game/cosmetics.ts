export type CosmeticCategory = 'sack' | 'character' | 'shirt' | 'hat';
export type ShopCurrency = 'coins' | 'gold';

export interface EquippedCosmetics {
  sack: string;
  character: string;
  shirt: string;
  hat: string;
}

export interface CosmeticItem {
  id: string;
  category: CosmeticCategory;
  nameBn: string;
  descriptionBn: string;
  price: number;
  currency: ShopCurrency;
  isDefault?: boolean;
  /** Visual colors & pattern tags used directly by playerSprite Canvas2D renderer */
  visual: {
    primary: string;
    secondary: string;
    accent: string;
    pattern?: 'jute' | 'gold' | 'nakshi' | 'river' | 'panjabi' | 'flag' | 'cap' | 'none';
  };
}

export const DEFAULT_EQUIPPED_COSMETICS: EquippedCosmetics = {
  sack: 'sack_jute',
  character: 'char_para',
  shirt: 'shirt_red',
  hat: 'hat_none',
};

export const DEFAULT_OWNED_COSMETIC_IDS: readonly string[] = [
  'sack_jute',
  'char_para',
  'shirt_red',
  'hat_none',
];

export const SHOP_CATEGORY_LABELS: Array<{ id: CosmeticCategory; labelBn: string }> = [
  { id: 'sack', labelBn: 'বস্তা' },
  { id: 'character', labelBn: 'চরিত্র' },
  { id: 'shirt', labelBn: 'জামা' },
  { id: 'hat', labelBn: 'টুপি' },
];

export const COSMETIC_CATALOG: CosmeticItem[] = [
  // ১. বস্তা (Sacks)
  {
    id: 'sack_jute',
    category: 'sack',
    nameBn: 'পুরোনো পাট',
    descriptionBn: 'চিরচেনা বাংলাদেশের গ্রামীণ পাটের বস্তা।',
    price: 0,
    currency: 'coins',
    isDefault: true,
    visual: { primary: '#C69C6D', secondary: '#8C6239', accent: '#176B45', pattern: 'jute' },
  },
  {
    id: 'sack_gold',
    category: 'sack',
    nameBn: 'সোনালি বস্তা',
    descriptionBn: 'সোনালি আঁশে বোনা উজ্জ্বল উৎসবের বস্তা।',
    price: 25,
    currency: 'coins',
    visual: { primary: '#F4C542', secondary: '#D9A51B', accent: '#176B45', pattern: 'gold' },
  },
  {
    id: 'sack_nakshi',
    category: 'sack',
    nameBn: 'নকশিকাঁথা',
    descriptionBn: 'বাংলার ঐতিহ্যবাহী সুঁই-সুতার নকশা করা বস্তা।',
    price: 3,
    currency: 'gold',
    visual: { primary: '#FFF8E8', secondary: '#C83C3C', accent: '#176B45', pattern: 'nakshi' },
  },
  {
    id: 'sack_river',
    category: 'sack',
    nameBn: 'নদীর হাওয়া',
    descriptionBn: 'বুড়িগঙ্গা ও সুরমার ঢেউয়ের নকশায় গড়া বস্তা।',
    price: 45,
    currency: 'coins',
    visual: { primary: '#1E7A72', secondary: '#0F4C5C', accent: '#F4C542', pattern: 'river' },
  },

  // ২. চরিত্র (Characters)
  {
    id: 'char_para',
    category: 'character',
    nameBn: 'পাড়ার দৌড়বিদ',
    descriptionBn: 'পাড়ার মাঠে দৌড়াতে ভালোবাসা চটপটে ছেলে।',
    price: 0,
    currency: 'coins',
    isDefault: true,
    visual: { primary: '#B7794A', secondary: '#18181B', accent: '#C83C3C', pattern: 'none' },
  },
  {
    id: 'char_gram',
    category: 'character',
    nameBn: 'গ্রামের ছেলে',
    descriptionBn: 'রোদ-মাখা মেঠোপথের চঞ্চল দৌড়বিদ।',
    price: 30,
    currency: 'coins',
    visual: { primary: '#D99B66', secondary: '#29251F', accent: '#176B45', pattern: 'none' },
  },
  {
    id: 'char_shohure',
    category: 'character',
    nameBn: 'শহুরে পথিক',
    descriptionBn: 'ব্যস্ত ঢাকার অলিতে-গলিতে দক্ষ দৌড়বিদ।',
    price: 4,
    currency: 'gold',
    visual: { primary: '#8F5A36', secondary: '#18181B', accent: '#F4C542', pattern: 'none' },
  },

  // ৩. জামা (Shirts)
  {
    id: 'shirt_red',
    category: 'shirt',
    nameBn: 'সাধারণ শার্ট',
    descriptionBn: 'আরামদায়ক লাল টি-শার্ট, দৌড়ের জন্য প্রস্তুত।',
    price: 0,
    currency: 'coins',
    isDefault: true,
    visual: { primary: '#C83C3C', secondary: '#9E2A2A', accent: '#F4C542', pattern: 'none' },
  },
  {
    id: 'shirt_panjabi',
    category: 'shirt',
    nameBn: 'সাদা পাঞ্জাবি',
    descriptionBn: 'হালকা সুতি সাদা পাঞ্জাবি, ঐতিহ্যবাহী কলার সহ।',
    price: 35,
    currency: 'coins',
    visual: { primary: '#FFF8E8', secondary: '#E5D8B8', accent: '#80613B', pattern: 'panjabi' },
  },
  {
    id: 'shirt_green',
    category: 'shirt',
    nameBn: 'সবুজ জার্সি',
    descriptionBn: 'গাঢ় সবুজ খেলার জার্সি, হলুদ স্ট্রাইপ সহ।',
    price: 40,
    currency: 'coins',
    visual: { primary: '#176B45', secondary: '#0F4D31', accent: '#F4C542', pattern: 'none' },
  },
  {
    id: 'shirt_lal_sobuj',
    category: 'shirt',
    nameBn: 'লাল-সবুজ',
    descriptionBn: 'লাল আর সবুজের চিরসবুজ গর্বিত পোশাক।',
    price: 4,
    currency: 'gold',
    visual: { primary: '#176B45', secondary: '#C83C3C', accent: '#F4C542', pattern: 'flag' },
  },

  // ৪. টুপি (Hats)
  {
    id: 'hat_none',
    category: 'hat',
    nameBn: 'খালি মাথা',
    descriptionBn: 'কোনো টুপি ছাড়াই খোলা বাতাসে দৌড়।',
    price: 0,
    currency: 'coins',
    isDefault: true,
    visual: { primary: '#29251F', secondary: '#29251F', accent: '#C83C3C', pattern: 'none' },
  },
  {
    id: 'hat_white',
    category: 'hat',
    nameBn: 'সাদা টুপি',
    descriptionBn: 'রোদ থেকে বাঁচা সাদা সুতির টুপি।',
    price: 20,
    currency: 'coins',
    visual: { primary: '#FFF8E8', secondary: '#DDD0B4', accent: '#176B45', pattern: 'cap' },
  },
  {
    id: 'hat_red',
    category: 'hat',
    nameBn: 'লাল টুপি',
    descriptionBn: 'চটপটে লাল ক্যাপ, হলুদ পাড় দেওয়া।',
    price: 30,
    currency: 'coins',
    visual: { primary: '#C83C3C', secondary: '#9E2A2A', accent: '#F4C542', pattern: 'cap' },
  },
  {
    id: 'hat_noksha',
    category: 'hat',
    nameBn: 'নকশা টুপি',
    descriptionBn: 'বাংলার লোকজ নকশায় সাজানো বিশেষ টুপি।',
    price: 5,
    currency: 'gold',
    visual: { primary: '#F4C542', secondary: '#176B45', accent: '#C83C3C', pattern: 'nakshi' },
  },
];

export function getCosmeticById(id: string): CosmeticItem | undefined {
  return COSMETIC_CATALOG.find((item) => item.id === id);
}

export function isStarterDefaultLoadout(equipped: EquippedCosmetics): boolean {
  return (
    equipped.sack === DEFAULT_EQUIPPED_COSMETICS.sack &&
    equipped.character === DEFAULT_EQUIPPED_COSMETICS.character &&
    equipped.shirt === DEFAULT_EQUIPPED_COSMETICS.shirt &&
    equipped.hat === DEFAULT_EQUIPPED_COSMETICS.hat
  );
}

export interface WalletCosmeticState {
  walletCoins: number;
  walletGold: number;
  ownedCosmeticIds: string[];
  equippedCosmetics: EquippedCosmetics;
}

export interface ShopActionResult {
  ok: boolean;
  reason: 'purchased' | 'already_owned' | 'insufficient_coins' | 'insufficient_gold' | 'not_found' | 'not_owned' | 'equipped';
  messageBn: string;
  nextState: WalletCosmeticState;
}

export function purchaseCosmeticItem(
  state: WalletCosmeticState,
  itemId: string
): ShopActionResult {
  const item = getCosmeticById(itemId);
  if (!item) {
    return {
      ok: false,
      reason: 'not_found',
      messageBn: 'আইটেম পাওয়া যায়নি।',
      nextState: state,
    };
  }

  if (state.ownedCosmeticIds.includes(item.id)) {
    return {
      ok: false,
      reason: 'already_owned',
      messageBn: 'এটি তোমার সংগ্রহে আছে।',
      nextState: state,
    };
  }

  if (item.currency === 'coins') {
    if (state.walletCoins < item.price) {
      return {
        ok: false,
        reason: 'insufficient_coins',
        messageBn: 'পর্যাপ্ত কয়েন নেই!',
        nextState: state,
      };
    }
    return {
      ok: true,
      reason: 'purchased',
      messageBn: 'নতুন জিনিস সংগ্রহে যোগ হয়েছে!',
      nextState: {
        walletCoins: state.walletCoins - item.price,
        walletGold: state.walletGold,
        ownedCosmeticIds: [...state.ownedCosmeticIds, item.id],
        equippedCosmetics: { ...state.equippedCosmetics },
      },
    };
  }

  // Historical currency ('gold')
  if (state.walletGold < item.price) {
    return {
      ok: false,
      reason: 'insufficient_gold',
      messageBn: 'পর্যাপ্ত কয়েন নেই!',
      nextState: state,
    };
  }

  return {
    ok: true,
    reason: 'purchased',
    messageBn: 'নতুন জিনিস সংগ্রহে যোগ হয়েছে!',
    nextState: {
      walletCoins: state.walletCoins,
      walletGold: state.walletGold - item.price,
      ownedCosmeticIds: [...state.ownedCosmeticIds, item.id],
      equippedCosmetics: { ...state.equippedCosmetics },
    },
  };
}

export function equipCosmeticItem(
  state: WalletCosmeticState,
  itemId: string
): ShopActionResult {
  const item = getCosmeticById(itemId);
  if (!item) {
    return {
      ok: false,
      reason: 'not_found',
      messageBn: 'আইটেম পাওয়া যায়নি।',
      nextState: state,
    };
  }

  if (!state.ownedCosmeticIds.includes(item.id)) {
    return {
      ok: false,
      reason: 'not_owned',
      messageBn: 'প্রথমে এটি কিনতে হবে।',
      nextState: state,
    };
  }

  return {
    ok: true,
    reason: 'equipped',
    messageBn: `${item.nameBn} পরা হয়েছে!`,
    nextState: {
      ...state,
      ownedCosmeticIds: [...state.ownedCosmeticIds],
      equippedCosmetics: {
        ...state.equippedCosmetics,
        [item.category]: item.id,
      },
    },
  };
}
