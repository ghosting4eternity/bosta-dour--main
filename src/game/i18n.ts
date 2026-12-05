import type { CosmeticCategory } from './cosmetics';
import { clampSteeringSensitivity, STEERING_SENSITIVITY_DEFAULT } from './steering';
import type { MapId } from './types';

export type Language = 'bn' | 'en';

const LANG_STORAGE_KEY = 'bounce_back_lang_v1';
const CONTROLS_PREF_KEY = 'bounce_back_controls_v1';
const STEER_SENS_PREF_KEY = 'bounce_back_steer_sens_v1';

export function getStoredLanguage(): Language {
  if (typeof window === 'undefined' || !window.localStorage) return 'bn';
  try {
    const val = window.localStorage.getItem(LANG_STORAGE_KEY);
    return val === 'en' ? 'en' : 'bn';
  } catch {
    return 'bn';
  }
}

export function saveLanguage(lang: Language): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}

export function getStoredShowControls(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return true;
  try {
    const val = window.localStorage.getItem(CONTROLS_PREF_KEY);
    return val === 'false' ? false : true;
  } catch {
    return true;
  }
}

export function saveShowControls(show: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CONTROLS_PREF_KEY, show ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export function getStoredSteeringSensitivity(): number {
  if (typeof window === 'undefined' || !window.localStorage) return STEERING_SENSITIVITY_DEFAULT;
  try {
    const raw = window.localStorage.getItem(STEER_SENS_PREF_KEY);
    if (!raw) return STEERING_SENSITIVITY_DEFAULT;
    return clampSteeringSensitivity(Number(raw));
  } catch {
    return STEERING_SENSITIVITY_DEFAULT;
  }
}

export function saveSteeringSensitivity(value: number): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STEER_SENS_PREF_KEY, String(clampSteeringSensitivity(value)));
  } catch {
    // Ignore storage errors
  }
}

export const CITY_COPY: Record<
  MapId,
  { nameBn: string; nameEn: string; vibeBn: string; vibeEn: string }
> = {
  dhaka: {
    nameBn: 'ঢাকা',
    nameEn: 'Dhaka',
    vibeBn: 'সদরঘাট · পুরান ঢাকা · মতিঝিল · উত্তরা',
    vibeEn: 'Sadarghat · Old Dhaka · Motijheel · Uttara',
  },
  chattogram: {
    nameBn: 'চট্টগ্রাম',
    nameEn: 'Chattagram',
    vibeBn: 'পতেঙ্গা · বন্দর · আগ্রাবাদ · ফয়েজ লেক',
    vibeEn: 'Patenga · Port Area · Agrabad · Foy’s Lake',
  },
  sylhet: {
    nameBn: 'সিলেট',
    nameEn: 'Sylhet',
    vibeBn: 'সুরমা · কীন ব্রিজ · জিন্দাবাজার · চা বাগান',
    vibeEn: 'Surma · Keane Bridge · Zindabazar · Tea Gardens',
  },
};

export const COSMETIC_EN_COPY: Record<string, { nameEn: string; descriptionEn: string }> = {
  sack_jute: {
    nameEn: 'Classic Jute Sack',
    descriptionEn: 'Traditional Bangladeshi woven burlap sack for timeless street hops.',
  },
  sack_gold: {
    nameEn: 'Golden Jute Sack',
    descriptionEn: 'Festive golden-fiber sack woven with sunlit shimmer.',
  },
  sack_nakshi: {
    nameEn: 'Nakshi Kantha Sack',
    descriptionEn: 'Hand-stitched folk diamond embroidery inspired by Bengali Nakshi Kantha.',
  },
  sack_river: {
    nameEn: 'River Wave Sack',
    descriptionEn: 'Deep teal waves honoring the Buriganga and Surma rivers.',
  },
  char_para: {
    nameEn: 'Neighborhood Runner',
    descriptionEn: 'Agile neighborhood kid always ready for a lively street race.',
  },
  char_gram: {
    nameEn: 'Village Sprinter',
    descriptionEn: 'Cheerful countryside hopper raised on sunny village fields.',
  },
  char_shohure: {
    nameEn: 'City Dasher',
    descriptionEn: 'Seasoned urban runner built for Dhaka’s bustling alleyways.',
  },
  shirt_red: {
    nameEn: 'Classic Red Tee',
    descriptionEn: 'Breathable crimson jersey made for nonstop hopping.',
  },
  shirt_panjabi: {
    nameEn: 'White Panjabi',
    descriptionEn: 'Crisp traditional cotton Panjabi with heritage mandarin collar.',
  },
  shirt_green: {
    nameEn: 'Emerald Jersey',
    descriptionEn: 'Deep forest-green athletic jersey with marigold accents.',
  },
  shirt_lal_sobuj: {
    nameEn: 'Lal-Sobuj Kit',
    descriptionEn: 'Proud red-and-green heritage colors of Bangladesh.',
  },
  hat_none: {
    nameEn: 'No Hat',
    descriptionEn: 'Run free in the open breeze with a classic runner headband.',
  },
  hat_white: {
    nameEn: 'White Cotton Cap',
    descriptionEn: 'Light sunlit cap keeping street glare away.',
  },
  hat_red: {
    nameEn: 'Crimson Cap',
    descriptionEn: 'Sporty red street cap trimmed with warm yellow piping.',
  },
  hat_noksha: {
    nameEn: 'Nakshi Folk Cap',
    descriptionEn: 'Artisan embroidered cap crafted in traditional folk colors.',
  },
};

export const CATEGORY_EN_LABELS: Record<CosmeticCategory, string> = {
  sack: 'Sack',
  character: 'Runner',
  shirt: 'Shirt',
  hat: 'Hat',
};
