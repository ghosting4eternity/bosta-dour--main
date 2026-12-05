import { MAPS } from './maps';
import type { MapId } from './types';

export type ManualActionId = 'left' | 'right' | 'jump' | 'fall' | 'pause' | 'mute';

export interface ManualControlSpec {
  id: ManualActionId;
  keysLabel: string;
  codes: string[];
  actionBn: string;
  actionEn: string;
  descBn: string;
  descEn: string;
  accentHex: string;
}

export const MANUAL_CONTROLS: ManualControlSpec[] = [
  {
    id: 'left',
    keysLabel: 'A / ←',
    codes: ['KeyA', 'ArrowLeft'],
    actionBn: 'বাম লেনে যান',
    actionEn: 'Move Left Lane',
    descBn: 'এক চাপে দ্রুত বাম লেনে সরে গিয়ে সামনে আসা গাড়ি ও বাধা এড়ান।',
    descEn: 'Snap one lane left instantaneously to dodge oncoming traffic and hazards.',
    accentHex: '#174E3B',
  },
  {
    id: 'right',
    keysLabel: 'D / →',
    codes: ['KeyD', 'ArrowRight'],
    actionBn: 'ডান লেনে যান',
    actionEn: 'Move Right Lane',
    descBn: 'এক চাপে দ্রুত ডান লেনে গিয়ে ফাঁকা রাস্তা ও কয়েন ধরুন।',
    descEn: 'Snap one lane right to slip into clear gaps and collect coins.',
    accentHex: '#174E3B',
  },
  {
    id: 'jump',
    keysLabel: 'W / ↑ / Space',
    codes: ['KeyW', 'ArrowUp', 'Space'],
    actionBn: 'উঁচু লাফ দেওয়া',
    actionEn: 'Jump',
    descBn: 'খোলা ম্যানহোল, গর্ত, স্পিড-ব্রেকার ও গাছের ডালের ওপর দিয়ে উঁচু লাফ দিন।',
    descEn: 'Leap high over open manholes, potholes, speed breakers, and street hazards.',
    accentHex: '#A84432',
  },
  {
    id: 'fall',
    keysLabel: 'S / ↓',
    codes: ['KeyS', 'ArrowDown'],
    actionBn: 'দ্রুত নিচে নামা',
    actionEn: 'Fast Fall',
    descBn: 'শূন্যে থাকা অবস্থায় দ্রুত মাটিতে নেমে উপরের ব্যারিয়ারের নিচ দিয়ে পার হন।',
    descEn: 'Drop fast mid-air to duck under overhead barriers and chain your next dodge.',
    accentHex: '#9A6F26',
  },
  {
    id: 'pause',
    keysLabel: 'P / Esc',
    codes: ['KeyP', 'Escape'],
    actionBn: 'বিরতি',
    actionEn: 'Pause',
    descBn: 'দৌড়ের মাঝে যেকোনো সময় খেলা থামিয়ে বিশ্রাম বা পুনরায় শুরু করুন।',
    descEn: 'Pause your run at any time to take a breather or restart.',
    accentHex: '#1E3148',
  },
  {
    id: 'mute',
    keysLabel: 'M',
    codes: ['KeyM'],
    actionBn: 'শব্দ চালু/বন্ধ',
    actionEn: 'Sound On / Off',
    descBn: 'এক চাপে খেলার সব সাউন্ড ইফেক্ট চালু বা নিঃশব্দ করুন।',
    descEn: 'Toggle all arcade street & hop audio effects instantaneously.',
    accentHex: '#5C5042',
  },
];

export interface KeycapDef {
  code: string;
  label: string;
  subLabel?: string;
  actionId: ManualActionId;
  wide?: 'space' | 'esc';
}

export const KEYBOARD_MAIN_ROWS: KeycapDef[][] = [
  [
    { code: 'Escape', label: 'Esc', actionId: 'pause', wide: 'esc' },
    { code: 'KeyW', label: 'W', actionId: 'jump' },
    { code: 'KeyP', label: 'P', actionId: 'pause' },
  ],
  [
    { code: 'KeyA', label: 'A', actionId: 'left' },
    { code: 'KeyS', label: 'S', actionId: 'fall' },
    { code: 'KeyD', label: 'D', actionId: 'right' },
    { code: 'KeyM', label: 'M', actionId: 'mute' },
  ],
];

export const SPACE_KEYCAP: KeycapDef = {
  code: 'Space',
  label: 'Space',
  actionId: 'jump',
  wide: 'space',
};

export const ARROW_KEYCAPS: {
  up: KeycapDef;
  left: KeycapDef;
  down: KeycapDef;
  right: KeycapDef;
} = {
  up: { code: 'ArrowUp', label: '↑', actionId: 'jump' },
  left: { code: 'ArrowLeft', label: '←', actionId: 'left' },
  down: { code: 'ArrowDown', label: '↓', actionId: 'fall' },
  right: { code: 'ArrowRight', label: '→', actionId: 'right' },
};

export interface MobileGestureSpec {
  id: 'swipe_lr' | 'swipe_up_tap' | 'swipe_down';
  actionId: ManualActionId;
  gestureBn: string;
  gestureEn: string;
  effectBn: string;
  effectEn: string;
}

export const MOBILE_GESTURES: MobileGestureSpec[] = [
  {
    id: 'swipe_lr',
    actionId: 'left',
    gestureBn: 'বামে / ডানে সোয়াইপ করুন',
    gestureEn: 'Swipe Left / Right',
    effectBn: 'লেন বদলান',
    effectEn: 'Switch Lane',
  },
  {
    id: 'swipe_up_tap',
    actionId: 'jump',
    gestureBn: 'উপরে সোয়াইপ বা ট্যাপ',
    gestureEn: 'Swipe Up or Tap',
    effectBn: 'উঁচু লাফ দেওয়া',
    effectEn: 'Jump',
  },
  {
    id: 'swipe_down',
    actionId: 'fall',
    gestureBn: 'নিচে সোয়াইপ',
    gestureEn: 'Swipe Down',
    effectBn: 'দ্রুত নিচে নামা',
    effectEn: 'Fast Fall',
  },
];

export function resolveManualControlByCode(code: string): ManualControlSpec | null {
  return MANUAL_CONTROLS.find((spec) => spec.codes.includes(code)) ?? null;
}

export type ManualInputTier = 'mobile' | 'tablet' | 'desktop';

export function resolveManualInputLayout(viewportWidth: number): ManualInputTier {
  if (viewportWidth < 768) return 'mobile';
  if (viewportWidth < 1024) return 'tablet';
  return 'desktop';
}

export function classifyTutorialSwipe(
  dx: number,
  dy: number,
  elapsedMs: number
): ManualActionId | null {
  const dist = Math.hypot(dx, dy);
  if (dist < 14) {
    return elapsedMs <= 340 ? 'jump' : null;
  }
  if (dist < 24) {
    return null;
  }
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx < 0 ? 'left' : 'right';
  }
  return dy < 0 ? 'jump' : 'fall';
}

export interface CityRallyMeta {
  id: MapId;
  nameBn: string;
  nameEn: string;
  summaryBn: string;
  summaryEn: string;
  landmarksBn: string;
  landmarksEn: string;
  accentBg: string;
  accentText: string;
  badgeColor: string;
}

export const CITY_RALLY_META: Record<MapId, CityRallyMeta> = {
  dhaka: {
    id: 'dhaka',
    nameBn: 'ঢাকা · রাফি',
    nameEn: 'Dhaka · Rafi',
    summaryBn: 'স্কুল ছুটি, পাড়ার গলি, রিকশার ঘণ্টা আর বিকেলের বন্ধুদের দৌড়।',
    summaryEn: 'School mornings, busy lanes, rickshaws & after-school races.',
    landmarksBn: 'সদরঘাট · পুরান ঢাকা · ধানমন্ডি · উত্তরা',
    landmarksEn: 'Sadarghat · Old Dhaka · Dhanmondi · Uttara',
    accentBg: '#A84432',
    accentText: '#F5EEDB',
    badgeColor: '#B48A3E',
  },
  chattogram: {
    id: 'chattogram',
    nameBn: 'চট্টগ্রাম · মেহর',
    nameEn: 'Chattagram · Mehr',
    summaryBn: 'ঢালু পাড়ার রাস্তা, দূরের পাহাড়, স্কুল মাঠ আর সাগরপাড়ের হাওয়া।',
    summaryEn: 'Sloping lanes, distant hills, school grounds & coastal breeze.',
    landmarksBn: 'পতেঙ্গা · আগ্রাবাদ · জিইসি · ফয়েজ লেক',
    landmarksEn: 'Patenga · Agrabad · GEC · Foy’s Lake',
    accentBg: '#1E3148',
    accentText: '#F5EEDB',
    badgeColor: '#9CDCF0',
  },
  sylhet: {
    id: 'sylhet',
    nameBn: 'সিলেট · অর্ণব',
    nameEn: 'Sylhet · Arnab',
    summaryBn: 'মেঠো পথ, বাঁশের সাঁকো, সবুজ ধানক্ষেত, পুকুরপাড় আর বৃষ্টির বিকেল।',
    summaryEn: 'Mud paths, bamboo bridge, green paddy fields & rainy afternoons.',
    landmarksBn: 'বাঁশের সাঁকো · হাটবাজার · ধানক্ষেত · চা বাগান',
    landmarksEn: 'Bamboo Bridge · Village Market · Paddy Fields · Tea Hills',
    accentBg: '#174E3B',
    accentText: '#F5EEDB',
    badgeColor: '#A7DFC0',
  },
};

export const CITY_SELECT_ORDER: readonly MapId[] = ['dhaka', 'chattogram', 'sylhet'];

export function getCitySelectionStats(
  mapId: MapId,
  discoveredHistoricalIds: readonly string[]
): { totalLandmarks: number; foundLandmarks: number } {
  const mapDef = MAPS[mapId];
  const discovered = new Set(discoveredHistoricalIds);
  const totalLandmarks = mapDef.landmarks.length;
  const foundLandmarks = mapDef.landmarks.filter((lm) => discovered.has(lm.id)).length;
  return { totalLandmarks, foundLandmarks };
}
