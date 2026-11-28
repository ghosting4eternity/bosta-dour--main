import type { Language } from './i18n';
import type { MapId, RouteBiome } from './types';

export interface StoryBeat {
  speakerBn: string;
  speakerEn: string;
  lineBn: string;
  lineEn: string;
}

export interface ChildhoodStory {
  mapId: MapId;
  childNameBn: string;
  childNameEn: string;
  cityNameBn: string;
  cityNameEn: string;
  summaryBn: string;
  summaryEn: string;
  surroundingsBn: string;
  surroundingsEn: string;
  scenePlaceBn: string;
  scenePlaceEn: string;
  sceneTimeBn: string;
  sceneTimeEn: string;
  beats: StoryBeat[];
  pauseNoteBn: string;
  pauseNoteEn: string;
  tumbleNoteBn: string;
  tumbleNoteEn: string;
}

export const CHILDHOOD_STORIES: Record<MapId, ChildhoodStory> = {
  dhaka: {
    mapId: 'dhaka',
    childNameBn: 'রাফি',
    childNameEn: 'Rafi',
    cityNameBn: 'ঢাকা',
    cityNameEn: 'Dhaka',
    summaryBn: 'স্কুল ছুটি, পাড়ার গলি, রিকশার ঘণ্টা আর বিকেলের বন্ধুদের আড্ডা।',
    summaryEn: 'School mornings, busy lanes, rickshaw bells, and after-school races with friends.',
    surroundingsBn: 'স্কুল গেট · চায়ের দোকান · খেলার মাঠ · পুরান ঢাকা',
    surroundingsEn: 'School Gate · Tea Stalls · Playgrounds · Old Dhaka',
    scenePlaceBn: 'স্কুল গেটের বাইরে, গলির মোড়',
    scenePlaceEn: 'Outside the school gate, down the lane',
    sceneTimeBn: 'বিকাল ৪:৩০',
    sceneTimeEn: '4:30 PM',
    beats: [
      {
        speakerBn: 'রাফির বন্ধু সাদমান',
        speakerEn: 'Sadman (Neighbourhood friend)',
        lineBn: '“রাফি, পাটের বস্তাটা নিয়ে বের হ—সন্ধ্যা নামার আগেই মোড়ের দোকান অবধি দৌড় দেব!”',
        lineEn: '“Rafi, grab the jute sack—let’s race down to the corner tea stall before dusk!”',
      },
      {
        speakerBn: 'রাফি',
        speakerEn: 'Rafi',
        lineBn: '“বাসায় স্কুলব্যাগটা রেখেই আসছি। আজ গলির রাস্তায় দেখি কে আগে পৌঁছায়!”',
        lineEn: '“Just dropping my school bag by the door. Let’s see who reaches the gate first!”',
      },
    ],
    pauseNoteBn: 'একটু জিরিয়ে নিয়ে আবার পাড়ার গলিতে ফেরা যাক।',
    pauseNoteEn: 'Catch your breath before heading back down the lane.',
    tumbleNoteBn: 'ধুলো ঝেড়ে আবার ওঠা যায়—বন্ধুরা মোড়েই অপেক্ষা করছে।',
    tumbleNoteEn: 'Dust off the sack and hop back up—friends are waiting down the street.',
  },
  chattogram: {
    mapId: 'chattogram',
    childNameBn: 'মেহর',
    childNameEn: 'Mehr',
    cityNameBn: 'চট্টগ্রাম',
    cityNameEn: 'Chattagram',
    summaryBn: 'ঢালু পাড়ার রাস্তা, দূরের সবুজ পাহাড়, স্কুল মাঠ আর সাগরপাড়ের বাতাস।',
    summaryEn: 'Sloping neighbourhood roads, distant green hills, school grounds, and coastal breeze.',
    surroundingsBn: 'পতেঙ্গা পাড় · বাজারের মোড় · স্কুল মাঠ · পাহাড়ি ঢাল',
    surroundingsEn: 'Coastal Lanes · Local Markets · School Yard · Hill Roads',
    scenePlaceBn: 'পাহাড়ের ঢালের পাড়ার রাস্তা',
    scenePlaceEn: 'Sloping neighbourhood lane',
    sceneTimeBn: 'বিকাল ৪:১৫',
    sceneTimeEn: '4:15 PM',
    beats: [
      {
        speakerBn: 'মেহরের বড় বোন',
        speakerEn: 'Mehr’s older sister',
        lineBn: '“মেহর, ঢালু রাস্তায় দেখে দৌড়াস—আর মাগরিবের আজানের আগেই ঘরে ফিরিস।”',
        lineEn: '“Watch your step on the sloping road, Mehr—and be back home before evening.”',
      },
      {
        speakerBn: 'মেহর',
        speakerEn: 'Mehr',
        lineBn: '“আচ্ছা আপু! আমরা স্কুলের মাঠ ঘুরে বাজারের মোড়টা ছুঁয়েই ফিরে আসব।”',
        lineEn: '“Okay, Apu! We’re just hopping past the schoolyard toward the corner market.”',
      },
    ],
    pauseNoteBn: 'পাহাড়ি বাতাসে একটু থেমে ফের দৌড় শুরু করা যাক।',
    pauseNoteEn: 'Take a quick breather in the coastal breeze.',
    tumbleNoteBn: 'ঢালের রাস্তায় ছোটখাট হোঁচট তো লাগবেই—আবার শুরু করা যাক!',
    tumbleNoteEn: 'A tumble on the slope is nothing new—ready to go again!',
  },
  sylhet: {
    mapId: 'sylhet',
    childNameBn: 'অর্ণব',
    childNameEn: 'Arnab',
    cityNameBn: 'সিলেট',
    cityNameEn: 'Sylhet',
    summaryBn: 'মেঠো পথ, বাঁশের সাঁকো, সবুজ ধানক্ষেত, পুকুরপাড় আর বৃষ্টির বিকেল।',
    summaryEn: 'Mud paths, bamboo footbridges, green paddy fields, ponds, and rainy afternoons.',
    surroundingsBn: 'মেঠো পথ · বাঁশের সাঁকো · ধানক্ষেত · গ্রামের স্কুল',
    surroundingsEn: 'Mud Road · Bamboo Bridge · Paddy Fields · Village School',
    scenePlaceBn: 'সাঁকোর পাড়ে, গ্রামের কাঁচা রাস্তা',
    scenePlaceEn: 'By the bamboo bridge, village path',
    sceneTimeBn: 'বিকাল ৪:০০',
    sceneTimeEn: '4:00 PM',
    beats: [
      {
        speakerBn: 'অর্ণবের বন্ধু তপু',
        speakerEn: 'Topu (Village friend)',
        lineBn: '“অর্ণব, আকাশে মেঘ জমছে! বৃষ্টি নামার আগেই ধানক্ষেতের আল ধরে সাঁকো পার হই।”',
        lineEn: '“Arnab, clouds are gathering! Let’s cross the bamboo bridge past the paddy fields before it rains.”',
      },
      {
        speakerBn: 'অর্ণব',
        speakerEn: 'Arnab',
        lineBn: '“বৃষ্টি নামলেও মজা হবে—চলো, পুকুরপাড় হয়ে স্কুলের মাঠে যাই!”',
        lineEn: '“Even better if it drizzles—come on, past the pond to the school playground!”',
      },
    ],
    pauseNoteBn: 'গাছের ছায়ায় একটু থেমে নেওয়া যাক।',
    pauseNoteEn: 'Rest a moment in the shade along the village lane.',
    tumbleNoteBn: 'মেঠো পথে পা পিছলেছে তো কী হয়েছে—আবার দৌড়াই!',
    tumbleNoteEn: 'Slipped on the village path—dust it off and keep going!',
  },
};

export function getChildhoodStory(mapId: MapId): ChildhoodStory {
  return CHILDHOOD_STORIES[mapId];
}

export function getEnvironmentalMomentNote(
  mapId: MapId,
  biome: RouteBiome,
  lang: Language
): string | null {
  const isEn = lang === 'en';
  if (biome === 'canal_crossing') {
    return isEn
      ? 'Quiet canal below the bamboo footbridge'
      : 'বাঁশের সাঁকোর নিচে বয়ে চলা শান্ত খাল';
  }
  if (biome === 'paddy_field') {
    return isEn
      ? 'Open green paddy fields stretching toward the trees'
      : 'দুই পাশে খোলা সবুজ ধানক্ষেত আর দূরের গাছপালা';
  }
  if (biome === 'school_ground') {
    return isEn
      ? 'Schoolyard after hours—bags stacked near the veranda'
      : 'ছুটির পর স্কুল মাঠ—বারান্দার পাশে রাখা ব্যাগ ও বল';
  }
  if (biome === 'rainy_village') {
    return isEn
      ? 'Afternoon drizzle settles on the village path'
      : 'বৃষ্টির বিকেলে ভেজা মেঠো পথ ও জলের ছাঁট';
  }
  if (biome === 'village_market') {
    return isEn
      ? 'Evening voices around small roadside market stalls'
      : 'বিকেলের হাট—দোকানের সামনে সাইকেল ও লোকজনের ভিড়';
  }
  if (biome === 'mud_road' && mapId === 'sylhet') {
    return isEn
      ? 'Narrow earthen path between village ponds and homesteads'
      : 'পুকুরপাড় ও টিনের বাড়ির মাঝ দিয়ে সরু মেঠো পথ';
  }
  return null;
}
