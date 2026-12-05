import { PALETTE } from './palette';
import { mixHexColor, smoothstep } from './perspective';
import {
  getIntersectionAt,
  resolveRoadTypology,
  type IntersectionDef,
} from './roadNetwork';
import type {
  DistrictSegmentDef,
  MapId,
  RoadSurfaceStyle,
  RoadTypologyId,
  RouteBiome,
} from './types';

export interface SampledEnvironment {
  district: DistrictSegmentDef;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  skylineColor: string;
  terrainColor: string;
  roadColor: string;
  roadAltColor: string;
  curbColor: string;
  foliageColor: string;
  hillSlope: number;
  roadScale: number;
  biome: RouteBiome;
  roadSurface: RoadSurfaceStyle;
  typology: RoadTypologyId;
  intersection: IntersectionDef | null;
  rainIntensity: number;
  isRural: boolean;
  hasCenterDivider: boolean;
  hasOpenDrain: boolean;
  isChharaCulvert: boolean;
  hasWaterlogging: boolean;
}

export interface RouteBiomeSample {
  biome: RouteBiome;
  roadSurface: RoadSurfaceStyle;
  rainIntensity: number;
  isRural: boolean;
}

export const DHAKA_DISTRICTS: DistrictSegmentDef[] = [
  {
    id: 'dhaka_sadarghat',
    name: 'Sadarghat',
    nameBn: 'সদরঘাট',
    subtitle: 'Riverfront launch ghat, morning boats & riverside alleys',
    subtitleBn: 'বুড়িগঙ্গার ঘাট, লঞ্চের ভোঁ আর নদীর পাড়ের গলি',
    startX: 0,
    endX: 60,
    skyTop: '#B9DCF2',
    skyBottom: '#F9EED7',
    fogColor: '#EFE4CE',
    skylineColor: '#9BB0C4',
    terrainColor: '#D6C7AF',
    roadColor: '#2B2F38',
    roadAltColor: '#373D48',
    curbColor: PALETTE.curbBrick,
    foliageColor: PALETTE.emeraldGreen,
    hillSlope: 0,
    roadScale: 0.96,
    trafficDensity: 0.9,
    archTheme: 'riverfront',
    signsBn: ['সদরঘাট টার্মিনাল', 'বুড়িগঙ্গা লঞ্চ', 'নৌ-পথ ভান্ডার'],
    treeWeights: ['COCONUT_TREE', 'BANYAN_TREE', 'MANGO_TREE'],
  },
  {
    id: 'dhaka_old_dhaka',
    name: 'Old Dhaka',
    nameBn: 'পুরান ঢাকা',
    subtitle: 'Narrow lanes, rooftop kites, spice shops & courtyard doors',
    subtitleBn: 'ছাদের ঘুড়ি, সরু গলি আর পুরোনো বাড়ির উঠান',
    startX: 60,
    endX: 110,
    skyTop: '#C5DFEF',
    skyBottom: '#FAECD3',
    fogColor: '#EFE0C9',
    skylineColor: '#A69D96',
    terrainColor: '#D8C4AA',
    roadColor: '#2E3038',
    roadAltColor: '#3B3E48',
    curbColor: PALETTE.curbBrick,
    foliageColor: '#047857',
    hillSlope: 0,
    roadScale: 0.95,
    trafficDensity: 1.05,
    archTheme: 'old_town',
    signsBn: ['পুরান ঢাকা', 'চকবাজার', 'লালবাগ কেল্লা'],
    treeWeights: ['BANYAN_TREE', 'MANGO_TREE', 'PALM_TREE'],
  },
  {
    id: 'dhaka_motijheel',
    name: 'Motijheel',
    nameBn: 'মতিঝিল',
    subtitle: 'Busy afternoon streets, local buses & corner tea stalls',
    subtitleBn: 'ব্যস্ত বিকেলের রাস্তা, লোকাল বাস আর মোড়ের চায়ের দোকান',
    startX: 110,
    endX: 160,
    skyTop: '#BCDDF2',
    skyBottom: '#FBF2DE',
    fogColor: '#EAE5D8',
    skylineColor: '#8EA3B8',
    terrainColor: '#CEC8BC',
    roadColor: '#262A32',
    roadAltColor: '#323742',
    curbColor: '#D97706',
    foliageColor: '#059669',
    hillSlope: 0,
    roadScale: 1.04,
    trafficDensity: 1.25,
    archTheme: 'commercial',
    signsBn: ['মতিঝিল বাণিজ্যিক', 'শাপলা চত্বর', 'দিলকুশা'],
    treeWeights: ['MANGO_TREE', 'PALM_TREE', 'BANYAN_TREE'],
  },
  {
    id: 'dhaka_shahbagh',
    name: 'Shahbagh',
    nameBn: 'শাহবাগ',
    subtitle: 'Flower stalls, bookshop corners & evening walks',
    subtitleBn: 'ফুলের দোকান, বইয়ের পাড়া আর বিকেলের হাঁটাহাঁটি',
    startX: 160,
    endX: 210,
    skyTop: '#BEE2F4',
    skyBottom: '#FBF5E4',
    fogColor: '#E9ECD9',
    skylineColor: '#8CA89C',
    terrainColor: '#CBD4BA',
    roadColor: '#2C313A',
    roadAltColor: '#383E49',
    curbColor: PALETTE.rickshawCrimson,
    foliageColor: '#15803D',
    hillSlope: 0,
    roadScale: 1.02,
    trafficDensity: 1.1,
    archTheme: 'bazaar',
    signsBn: ['শাহবাগ ফুল বাজার', 'জাদুঘর মোড়', 'পাবলিক লাইব্রেরি'],
    treeWeights: ['BANYAN_TREE', 'MANGO_TREE', 'COCONUT_TREE'],
  },
  {
    id: 'dhaka_du',
    name: 'Dhaka University',
    nameBn: 'ঢাকা বিশ্ববিদ্যালয়',
    subtitle: 'Shady trees, red-brick gates & friends lingering after school',
    subtitleBn: 'গাছের ছায়া, লাল ইটের গেট আর ছুটির পর বন্ধুদের আড্ডা',
    startX: 210,
    endX: 260,
    skyTop: '#BEE3F4',
    skyBottom: '#FBF5E4',
    fogColor: '#E7EBD6',
    skylineColor: '#86A495',
    terrainColor: '#C2D1B2',
    roadColor: '#2D313A',
    roadAltColor: '#393E4A',
    curbColor: PALETTE.curbBrick,
    foliageColor: '#15803D',
    hillSlope: 0,
    roadScale: 1.02,
    trafficDensity: 0.95,
    archTheme: 'campus',
    signsBn: ['ঢাকা বিশ্ববিদ্যালয়', 'কার্জন হল', 'টিএসসি চত্বর'],
    treeWeights: ['BANYAN_TREE', 'MANGO_TREE', 'BANYAN_TREE'],
  },
  {
    id: 'dhaka_dhanmondi',
    name: 'Dhanmondi',
    nameBn: 'ধানমন্ডি',
    subtitle: 'Playgrounds, lakeside shade & bicycles outside gates',
    subtitleBn: 'পাড়ার খেলার মাঠ, লেকের ধার আর গেটের পাশে রাখা সাইকেল',
    startX: 260,
    endX: 310,
    skyTop: '#BBE2F5',
    skyBottom: '#F9F3DF',
    fogColor: '#E5ECD9',
    skylineColor: '#86A29B',
    terrainColor: '#C4D0B8',
    roadColor: '#2A2F38',
    roadAltColor: '#363C47',
    curbColor: PALETTE.emeraldGreen,
    foliageColor: '#16A34A',
    hillSlope: 0,
    roadScale: 1.05,
    trafficDensity: 1.05,
    archTheme: 'boulevard',
    signsBn: ['ধানমন্ডি লেক', 'সাতমসজিদ রোড', 'রবীন্দ্র সরোবর'],
    treeWeights: ['MANGO_TREE', 'BANYAN_TREE', 'PALM_TREE'],
  },
  {
    id: 'dhaka_farmgate',
    name: 'Farmgate',
    nameBn: 'ফার্মগেট',
    subtitle: 'After-school rush, street tea & rickshaw bells',
    subtitleBn: 'বিকেলের ভিড়, চায়ের কাপে আড্ডা আর রিকশার টুংটাং',
    startX: 310,
    endX: 360,
    skyTop: '#BDDDF0',
    skyBottom: '#F8EED8',
    fogColor: '#E7E2D4',
    skylineColor: '#919FAE',
    terrainColor: '#CEC6B8',
    roadColor: '#282C34',
    roadAltColor: '#343A44',
    curbColor: PALETTE.marigoldGold,
    foliageColor: '#059669',
    hillSlope: 0,
    roadScale: 1.03,
    trafficDensity: 1.25,
    archTheme: 'commercial',
    signsBn: ['ফার্মগেট ওভারপাস', 'আনন্দ সিনেমা মোড়', 'খামারবাড়ি'],
    treeWeights: ['MANGO_TREE', 'PALM_TREE', 'COCONUT_TREE'],
  },
  {
    id: 'dhaka_mirpur',
    name: 'Mirpur',
    nameBn: 'মিরপুর',
    subtitle: 'Neighbourhood markets & trips toward relatives’ homes',
    subtitleBn: 'পাড়ার বাজার আর আত্মীয়ের বাড়ি যাওয়ার পরিচিত রাস্তা',
    startX: 360,
    endX: 405,
    skyTop: '#BDDDF0',
    skyBottom: '#F8F0DC',
    fogColor: '#E6E2D6',
    skylineColor: '#91A0AE',
    terrainColor: '#CEC4B2',
    roadColor: '#292E36',
    roadAltColor: '#353C46',
    curbColor: '#0D9488',
    foliageColor: '#059669',
    hillSlope: 0,
    roadScale: 1.05,
    trafficDensity: 1.2,
    archTheme: 'flyover',
    signsBn: ['মিরপুর-১০', 'মেট্রো করিডোর', 'কাজীপাড়া'],
    treeWeights: ['MANGO_TREE', 'COCONUT_TREE', 'PALM_TREE'],
  },
  {
    id: 'dhaka_uttara',
    name: 'Uttara',
    nameBn: 'উত্তরা',
    subtitle: 'Wide quiet roads & open playgrounds before dusk',
    subtitleBn: 'সন্ধ্যার আগের খোলা রাস্তা আর শান্ত খেলার মাঠ',
    startX: 405,
    endX: 450,
    skyTop: '#BAE0F6',
    skyBottom: '#FCF6E6',
    fogColor: '#E6ECEF',
    skylineColor: '#8CA3B8',
    terrainColor: '#C8D0C2',
    roadColor: '#272C35',
    roadAltColor: '#333A46',
    curbColor: PALETTE.emeraldGreen,
    foliageColor: '#16A34A',
    hillSlope: 0,
    roadScale: 1.1,
    trafficDensity: 1.05,
    archTheme: 'boulevard',
    signsBn: ['উত্তরা সেক্টর-৭', 'জসিমউদ্দীন রোড', 'দিয়াবাড়ি'],
    treeWeights: ['PALM_TREE', 'MANGO_TREE', 'COCONUT_TREE'],
  },
];

export const CHATTOGRAM_DISTRICTS: DistrictSegmentDef[] = [
  {
    id: 'ctg_patenga',
    name: 'Patenga',
    nameBn: 'পতেঙ্গা',
    subtitle: 'Sea breeze, coastal embankment & quiet afternoon walks',
    subtitleBn: 'সমুদ্রের বাতাস, বাঁধের রাস্তা আর বিকেলের খেলা',
    startX: 0,
    endX: 50,
    skyTop: '#9CDCF0',
    skyBottom: '#FBF5DF',
    fogColor: '#DCEFF2',
    skylineColor: '#6EA8B8',
    terrainColor: '#D9D0B4',
    roadColor: '#2C353D',
    roadAltColor: '#38434D',
    curbColor: PALETTE.peacockTeal,
    foliageColor: '#059669',
    hillSlope: -0.15,
    roadScale: 1.04,
    trafficDensity: 0.9,
    archTheme: 'coastal',
    signsBn: ['পতেঙ্গা সৈকত', 'সাগরপাড়', 'বন্দর সড়ক'],
    treeWeights: ['COCONUT_TREE', 'PALM_TREE', 'COCONUT_TREE'],
  },
  {
    id: 'ctg_port',
    name: 'Chattogram Port Area',
    nameBn: 'চট্টগ্রাম বন্দর এলাকা',
    subtitle: 'Port-side roads, distant cranes & everyday city life',
    subtitleBn: 'বন্দর সড়ক, দূরের ক্রেন আর প্রতিদিনের শহর',
    startX: 50,
    endX: 100,
    skyTop: '#A6D8EC',
    skyBottom: '#F6EED9',
    fogColor: '#DAE8EB',
    skylineColor: '#6B889E',
    terrainColor: '#C7C5BB',
    roadColor: '#262E36',
    roadAltColor: '#333D47',
    curbColor: '#D97706',
    foliageColor: '#047857',
    hillSlope: 0.05,
    roadScale: 1.08,
    trafficDensity: 1.25,
    archTheme: 'port',
    signsBn: ['চট্টগ্রাম বন্দর', 'কাস্টমস মোড়', 'সল্টগোলা'],
    treeWeights: ['COCONUT_TREE', 'PALM_TREE', 'MANGO_TREE'],
  },
  {
    id: 'ctg_agrabad',
    name: 'Agrabad',
    nameBn: 'আগ্রাবাদ',
    subtitle: 'Gently sloping streets, Tigerpass hill-cut & corner shops on the way home',
    subtitleBn: 'আগ্রাবাদ ও টাইগারপাসের পাহাড়-কাটা ঢালু সড়ক আর পরিচিত দোকান',
    startX: 100,
    endX: 150,
    skyTop: '#AEDAF0',
    skyBottom: '#F7EED8',
    fogColor: '#DDE7E9',
    skylineColor: '#7691A8',
    terrainColor: '#C9C4B8',
    roadColor: '#283038',
    roadAltColor: '#35404B',
    curbColor: PALETTE.royalIndigo,
    foliageColor: '#047857',
    hillSlope: 0.14,
    roadScale: 1.06,
    trafficDensity: 1.2,
    archTheme: 'commercial',
    signsBn: ['আগ্রাবাদ বাণিজ্যিক', 'টাইগারপাস মোড়', 'শেখ মুজিব রোড'],
    treeWeights: ['COCONUT_TREE', 'PALM_TREE', 'MANGO_TREE'],
  },
  {
    id: 'ctg_new_market',
    name: 'New Market',
    nameBn: 'নিউ মার্কেট',
    subtitle: 'Tigerpass descent, crowded markets & after-school stops',
    subtitleBn: 'টাইগারপাস নামার পথ, স্থানীয় বাজার ও চেনা দোকানদার',
    startX: 150,
    endX: 200,
    skyTop: '#B4DCF0',
    skyBottom: '#F9EFDA',
    fogColor: '#E3EAE3',
    skylineColor: '#7D959C',
    terrainColor: '#CFC6B3',
    roadColor: '#2B323A',
    roadAltColor: '#38404A',
    curbColor: PALETTE.curbBrick,
    foliageColor: '#059669',
    hillSlope: 0.28,
    roadScale: 0.99,
    trafficDensity: 1.15,
    archTheme: 'bazaar',
    signsBn: ['চট্টগ্রাম নিউ মার্কেট', 'টাইগারপাস · আন্দরকিল্লা', 'রেয়াজউদ্দিন বাজার'],
    treeWeights: ['BANYAN_TREE', 'MANGO_TREE', 'COCONUT_TREE'],
  },
  {
    id: 'ctg_gec',
    name: 'GEC Circle',
    nameBn: 'জিইসি মোড়',
    subtitle: 'Sloping neighbourhood lanes, school grounds & distant hills',
    subtitleBn: 'ঢালু পাড়ার পথ, স্কুলের মাঠ আর দূরের সবুজ পাহাড়',
    startX: 200,
    endX: 250,
    skyTop: '#B6DCF2',
    skyBottom: '#F7F1DF',
    fogColor: '#DFE9E1',
    skylineColor: '#789A8E',
    terrainColor: '#BAC9AE',
    roadColor: '#2D343C',
    roadAltColor: '#39424C',
    curbColor: PALETTE.peacockTeal,
    foliageColor: '#15803D',
    hillSlope: 0.65,
    roadScale: 1.0,
    trafficDensity: 1.15,
    archTheme: 'hills',
    signsBn: ['জিইসি মোড়', 'নাসিরাবাদ', 'মেহেদীবাগ'],
    treeWeights: ['BANYAN_TREE', 'COCONUT_TREE', 'MANGO_TREE'],
  },
  {
    id: 'ctg_foys_lake',
    name: "Foy's Lake",
    nameBn: 'ফয়েজ লেক',
    subtitle: 'Green ridges, hillside playground & cool afternoon breeze',
    subtitleBn: 'সবুজ টিলা, পাড়ার মাঠ আর বিকেলের ঠান্ডা হাওয়া',
    startX: 250,
    endX: 300,
    skyTop: '#AEE1EC',
    skyBottom: '#F6F4E2',
    fogColor: '#D8ECE3',
    skylineColor: '#5D8E7F',
    terrainColor: '#A9C49B',
    roadColor: '#2F363D',
    roadAltColor: '#3C454E',
    curbColor: PALETTE.emeraldGreen,
    foliageColor: '#16A34A',
    hillSlope: -0.45,
    roadScale: 0.98,
    trafficDensity: 0.9,
    archTheme: 'hills',
    signsBn: ['ফয়েজ লেক', 'পাহাড়তলী', 'লেক ভ্যালি'],
    treeWeights: ['MANGO_TREE', 'BANYAN_TREE', 'COCONUT_TREE'],
  },
];

export const SYLHET_DISTRICTS: DistrictSegmentDef[] = [
  {
    id: 'syl_surma',
    name: 'Surma Riverfront',
    nameBn: 'সুরমা পাড়',
    subtitle: 'Village lane, tin-roof homes & bamboo bridge over a quiet canal',
    subtitleBn: 'গ্রামের পাড়া, টিনের ঘর আর খালের ওপর বাঁশের সাঁকো',
    startX: 0,
    endX: 50,
    skyTop: '#B2DBE9',
    skyBottom: '#F7F4E4',
    fogColor: '#DDECE7',
    skylineColor: '#6B9690',
    terrainColor: '#B8CFA8',
    roadColor: '#8B6B47',
    roadAltColor: '#7C5E3D',
    curbColor: '#0D9488',
    foliageColor: '#15803D',
    hillSlope: 0.08,
    roadScale: 0.94,
    trafficDensity: 0.72,
    archTheme: 'riverfront',
    signsBn: ['সুরমা পাড়', 'চাঁদনীঘাট', 'নৌকা ঘাট'],
    treeWeights: ['BANYAN_TREE', 'MANGO_TREE', 'TEA_SHADE_TREE'],
  },
  {
    id: 'syl_keane_clock',
    name: "Keane Bridge & Ali Amjad's Clock",
    nameBn: 'কীন ব্রিজ ও আলী আমজাদের ঘড়ি',
    subtitle: 'Old iron bridge road & small tea stalls by the river',
    subtitleBn: 'পুরোনো লোহার সেতু আর নদীর ধারের ছোট চায়ের দোকান',
    startX: 50,
    endX: 100,
    skyTop: '#B5DCEB',
    skyBottom: '#F7F3E2',
    fogColor: '#DEEBE6',
    skylineColor: '#6F9992',
    terrainColor: '#BFD1B8',
    roadColor: '#2B323A',
    roadAltColor: '#37404A',
    curbColor: PALETTE.curbBrick,
    foliageColor: '#15803D',
    hillSlope: 0.2,
    roadScale: 0.98,
    trafficDensity: 0.9,
    archTheme: 'bazaar',
    signsBn: ['কীন ব্রিজ', 'আলী আমজাদের ঘড়ি', 'স্টেশন রোড'],
    treeWeights: ['BANYAN_TREE', 'MANGO_TREE', 'PALM_TREE'],
  },
  {
    id: 'syl_bandar_bazar',
    name: 'Bandar Bazar',
    nameBn: 'বন্দর বাজার',
    subtitle: 'Village market stalls, bicycles & busy afternoon corners',
    subtitleBn: 'হাট-বাজারের দোকান, সাইকেল আর বিকেলের ব্যস্ততা',
    startX: 100,
    endX: 150,
    skyTop: '#BCE0EE',
    skyBottom: '#F6F1DF',
    fogColor: '#E1EBE4',
    skylineColor: '#75998D',
    terrainColor: '#C2CFAF',
    roadColor: '#8B4A36',
    roadAltColor: '#7A3E2D',
    curbColor: PALETTE.royalIndigo,
    foliageColor: '#047857',
    hillSlope: 0.18,
    roadScale: 0.97,
    trafficDensity: 0.95,
    archTheme: 'bazaar',
    signsBn: ['বন্দর বাজার', 'কোর্ট পয়েন্ট', 'সুরমা মার্কেট'],
    treeWeights: ['MANGO_TREE', 'TEA_SHADE_TREE', 'BANYAN_TREE'],
  },
  {
    id: 'syl_zindabazar',
    name: 'Zindabazar',
    nameBn: 'জিন্দাবাজার',
    subtitle: 'Schoolyard, playground football & friends outside the gate',
    subtitleBn: 'স্কুলের মাঠ, পড়ে থাকা ফুটবল আর গেটের সামনে বন্ধুরা',
    startX: 150,
    endX: 200,
    skyTop: '#BFE0EE',
    skyBottom: '#F6F2E0',
    fogColor: '#E2EBE4',
    skylineColor: '#769A8D',
    terrainColor: '#BDD0AE',
    roadColor: '#363C44',
    roadAltColor: '#434A53',
    curbColor: PALETTE.peacockTeal,
    foliageColor: '#15803D',
    hillSlope: 0.22,
    roadScale: 1.0,
    trafficDensity: 0.95,
    archTheme: 'commercial',
    signsBn: ['জিন্দাবাজার', 'চৌহাট্টা', 'জল্লারপাড়'],
    treeWeights: ['MANGO_TREE', 'TEA_SHADE_TREE', 'PALM_TREE'],
  },
  {
    id: 'syl_amberkhana',
    name: 'Amberkhana',
    nameBn: 'আম্বরখানা',
    subtitle: 'Mud path, open green paddy fields, bamboo groves & ponds',
    subtitleBn: 'কাঁচা মেঠো পথ, সবুজ ধানক্ষেত, বাঁশঝাড় আর পুকুরপাড়',
    startX: 200,
    endX: 250,
    skyTop: '#C2E3ED',
    skyBottom: '#F5F4E4',
    fogColor: '#DBEBE0',
    skylineColor: '#699482',
    terrainColor: '#9AC27A',
    roadColor: '#98754E',
    roadAltColor: '#876642',
    curbColor: PALETTE.emeraldGreen,
    foliageColor: '#16A34A',
    hillSlope: 0.35,
    roadScale: 0.92,
    trafficDensity: 0.7,
    archTheme: 'hills',
    signsBn: ['আম্বরখানা পয়েন্ট', 'জাফলং রোড', 'এয়ারপোর্ট রোড'],
    treeWeights: ['TEA_SHADE_TREE', 'BANYAN_TREE', 'MANGO_TREE'],
  },
  {
    id: 'syl_sust',
    name: 'SUST & Tea Surroundings',
    nameBn: 'শাবিপ্রবি ও চা বাগান',
    subtitle: 'Green tea gardens & a rainy village afternoon on wet paths',
    subtitleBn: 'সবুজ চা-বাগান আর বৃষ্টির বিকেলে ভেজা মেঠো পথ',
    startX: 250,
    endX: 300,
    skyTop: '#B8E2E6',
    skyBottom: '#F6F6E6',
    fogColor: '#D6ECDF',
    skylineColor: '#568B72',
    terrainColor: '#8EB978',
    roadColor: '#6D5741',
    roadAltColor: '#5F4B37',
    curbColor: '#15803D',
    foliageColor: '#16A34A',
    hillSlope: -0.25,
    roadScale: 0.96,
    trafficDensity: 0.72,
    archTheme: 'tea_valley',
    signsBn: ['শাবিপ্রবি গেট', 'মালনীছড়া চা বাগান', 'আখালিয়া'],
    treeWeights: ['TEA_SHADE_TREE', 'TEA_SHADE_TREE', 'BANYAN_TREE'],
  },
];

export const MAP_DISTRICTS: Record<MapId, DistrictSegmentDef[]> = {
  dhaka: DHAKA_DISTRICTS,
  chattogram: CHATTOGRAM_DISTRICTS,
  sylhet: SYLHET_DISTRICTS,
};

export function sampleRouteBiomeAt(mapId: MapId, groundX: number): RouteBiomeSample {
  const list = MAP_DISTRICTS[mapId];
  const cycleLength = list[list.length - 1].endX;
  const x = ((groundX % cycleLength) + cycleLength) % cycleLength;

  if (mapId === 'sylhet') {
    if (x < 24) {
      return { biome: 'village_lane', roadSurface: 'hbb_brick', rainIntensity: 0, isRural: true };
    }
    if (x < 46) {
      return { biome: 'canal_crossing', roadSurface: 'bamboo_bridge', rainIntensity: 0, isRural: true };
    }
    if (x < 98) {
      return { biome: 'urban_street', roadSurface: 'asphalt', rainIntensity: 0, isRural: false };
    }
    if (x < 146) {
      return { biome: 'village_market', roadSurface: 'bfs_brick', rainIntensity: 0, isRural: true };
    }
    if (x < 180) {
      return { biome: 'school_ground', roadSurface: 'concrete', rainIntensity: 0, isRural: true };
    }
    if (x < 214) {
      return { biome: 'mud_road', roadSurface: 'mud_road', rainIntensity: 0, isRural: true };
    }
    if (x < 234) {
      return { biome: 'paddy_field', roadSurface: 'mud_road', rainIntensity: 0, isRural: true };
    }
    if (x < 256) {
      return { biome: 'paddy_field', roadSurface: 'haor_embankment', rainIntensity: 0, isRural: true };
    }
    if (x < 276) {
      return { biome: 'tea_valley', roadSurface: 'hbb_brick', rainIntensity: 0, isRural: true };
    }
    return {
      biome: 'rainy_village',
      roadSurface: 'wet_mud',
      rainIntensity: 0.85,
      isRural: true,
    };
  }

  if (mapId === 'chattogram') {
    if (x < 50) {
      return { biome: 'waterfront', roadSurface: 'asphalt', rainIntensity: 0, isRural: false };
    }
    if (x >= 55 && x < 92) {
      return { biome: 'sloping_city', roadSurface: 'concrete', rainIntensity: 0, isRural: false };
    }
    if (x < 150) {
      return { biome: 'sloping_city', roadSurface: 'asphalt', rainIntensity: 0, isRural: false };
    }
    if (x < 200) {
      return { biome: 'village_market', roadSurface: 'asphalt', rainIntensity: 0, isRural: false };
    }
    if (x < 238) {
      return { biome: 'school_ground', roadSurface: 'asphalt', rainIntensity: 0, isRural: false };
    }
    if (x >= 270 && x < 294) {
      return { biome: 'sloping_city', roadSurface: 'asphalt', rainIntensity: 0.25, isRural: false };
    }
    return { biome: 'sloping_city', roadSurface: 'asphalt', rainIntensity: 0, isRural: false };
  }

  // Dhaka (urban neighbourhoods + school/playground environmental pockets)
  if (x < 60) {
    return { biome: 'waterfront', roadSurface: 'asphalt', rainIntensity: 0, isRural: false };
  }
  if (x < 110) {
    return { biome: 'old_alley', roadSurface: 'asphalt', rainIntensity: 0, isRural: false };
  }
  if ((x >= 218 && x < 248) || (x >= 268 && x < 294)) {
    return { biome: 'school_ground', roadSurface: 'asphalt', rainIntensity: 0, isRural: false };
  }
  return { biome: 'urban_street', roadSurface: 'asphalt', rainIntensity: 0, isRural: false };
}

const TRANSITION_HALF_TILES = 10;

export function sampleEnvironmentAt(mapId: MapId, groundX: number): SampledEnvironment {
  const list = MAP_DISTRICTS[mapId];
  const cycleLength = list[list.length - 1].endX;
  const wrappedX = ((groundX % cycleLength) + cycleLength) % cycleLength;
  const route = sampleRouteBiomeAt(mapId, groundX);

  let idx = list.findIndex((d) => wrappedX >= d.startX && wrappedX < d.endX);
  if (idx === -1) idx = list.length - 1;

  const curr = list[idx];
  const nextIdx = (idx + 1) % list.length;
  const prevIdx = (idx - 1 + list.length) % list.length;

  let other: DistrictSegmentDef | null = null;
  let blend = 0;

  if (curr.endX - wrappedX < TRANSITION_HALF_TILES) {
    other = list[nextIdx];
    blend = smoothstep(curr.endX - TRANSITION_HALF_TILES, curr.endX + TRANSITION_HALF_TILES, wrappedX);
  } else if (wrappedX - curr.startX < TRANSITION_HALF_TILES) {
    other = list[prevIdx];
    blend = 1 - smoothstep(curr.startX - TRANSITION_HALF_TILES, curr.startX + TRANSITION_HALF_TILES, wrappedX);
  }

  let skyTop = !other || blend <= 0.001 ? curr.skyTop : mixHexColor(curr.skyTop, other.skyTop, blend);
  let skyBottom = !other || blend <= 0.001 ? curr.skyBottom : mixHexColor(curr.skyBottom, other.skyBottom, blend);
  let fogColor = !other || blend <= 0.001 ? curr.fogColor : mixHexColor(curr.fogColor, other.fogColor, blend);
  let skylineColor = !other || blend <= 0.001 ? curr.skylineColor : mixHexColor(curr.skylineColor, other.skylineColor, blend);
  let terrainColor = !other || blend <= 0.001 ? curr.terrainColor : mixHexColor(curr.terrainColor, other.terrainColor, blend);
  const roadColor = !other || blend <= 0.001 ? curr.roadColor : mixHexColor(curr.roadColor, other.roadColor, blend);
  const roadAltColor = !other || blend <= 0.001 ? curr.roadAltColor : mixHexColor(curr.roadAltColor, other.roadAltColor, blend);
  const curbColor = !other || blend <= 0.001 ? curr.curbColor : mixHexColor(curr.curbColor, other.curbColor, blend);
  const foliageColor = !other || blend <= 0.001 ? curr.foliageColor : mixHexColor(curr.foliageColor, other.foliageColor, blend);
  const hillSlope = !other || blend <= 0.001 ? curr.hillSlope : curr.hillSlope + (other.hillSlope - curr.hillSlope) * blend;
  const roadScale = !other || blend <= 0.001 ? curr.roadScale : curr.roadScale + (other.roadScale - curr.roadScale) * blend;

  // Overcast monsoon shift during rainy village afternoon or misty hillside drizzle
  if (route.rainIntensity > 0) {
    const rainMix = Math.min(0.75, route.rainIntensity * 0.72);
    skyTop = mixHexColor(skyTop, '#8FA6B2', rainMix);
    skyBottom = mixHexColor(skyBottom, '#D4DFDF', rainMix);
    fogColor = mixHexColor(fogColor, '#C8D5D5', rainMix);
    skylineColor = mixHexColor(skylineColor, '#647C7A', rainMix * 0.7);
    terrainColor = mixHexColor(terrainColor, '#7E9E69', rainMix * 0.45);
  }

  const typology = resolveRoadTypology(
    mapId,
    curr.id,
    route.biome,
    route.roadSurface,
    route.isRural
  );
  const intersection = getIntersectionAt(mapId, wrappedX);

  const hasCenterDivider =
    !intersection &&
    ((mapId === 'dhaka' &&
      (curr.id === 'dhaka_motijheel' ||
        curr.id === 'dhaka_dhanmondi' ||
        curr.id === 'dhaka_uttara' ||
        curr.id === 'dhaka_mirpur')) ||
      (mapId === 'chattogram' && (curr.id === 'ctg_agrabad' || curr.id === 'ctg_port')));

  const hasOpenDrain =
    !route.isRural &&
    route.roadSurface !== 'bamboo_bridge' &&
    route.roadSurface !== 'haor_embankment' &&
    (curr.id === 'dhaka_old_dhaka' ||
      curr.id === 'dhaka_sadarghat' ||
      curr.id === 'dhaka_motijheel' ||
      curr.id === 'dhaka_farmgate' ||
      curr.id === 'dhaka_mirpur' ||
      curr.id === 'ctg_port' ||
      curr.id === 'ctg_agrabad' ||
      curr.id === 'ctg_new_market' ||
      curr.id === 'syl_keane_clock');

  const isChharaCulvert =
    mapId === 'sylhet' &&
    ((wrappedX >= 92 && wrappedX < 96) ||
      (wrappedX >= 146 && wrappedX < 150) ||
      (wrappedX >= 182 && wrappedX < 186));

  const hasWaterlogging =
    !intersection &&
    ((mapId === 'chattogram' &&
      (curr.id === 'ctg_agrabad' || curr.id === 'ctg_new_market') &&
      Math.floor(wrappedX) % 14 >= 9 &&
      Math.floor(wrappedX) % 14 <= 11) ||
      (mapId === 'dhaka' &&
        (curr.id === 'dhaka_old_dhaka' || curr.id === 'dhaka_sadarghat') &&
        Math.floor(wrappedX) % 19 >= 13 &&
        Math.floor(wrappedX) % 19 <= 14));

  return {
    district: curr,
    skyTop,
    skyBottom,
    fogColor,
    skylineColor,
    terrainColor,
    roadColor,
    roadAltColor,
    curbColor,
    foliageColor,
    hillSlope,
    roadScale,
    biome: route.biome,
    roadSurface: route.roadSurface,
    typology,
    intersection,
    rainIntensity: route.rainIntensity,
    isRural: route.isRural,
    hasCenterDivider,
    hasOpenDrain,
    isChharaCulvert,
    hasWaterlogging,
  };
}

export type WireInfrastructureProfile =
  | 'dense_old_dhaka'
  | 'commercial_dhaka'
  | 'residential_dhaka'
  | 'planned_uttara'
  | 'coastal_port_ctg'
  | 'tidy_sylhet';

export interface DistrictInfrastructureProfile {
  wireProfile: WireInfrastructureProfile;
  strandCount: number;
  poleModulo: number;
  hasCrossStreetSpans: boolean;
  hasCoiledTelecomBundles: boolean;
  hasTransformers: boolean;
  hasFasciaServiceDrops: boolean;
  /** Curated lateral offset multiplier (relative to roadScale) so trees sit in curb pits or park verges, never mid-footpath */
  treeLateralFactor: number;
  useTreePit: boolean;
  allowRoadsideTrees: boolean;
}

export function getDistrictInfrastructureProfile(
  mapId: MapId,
  district: DistrictSegmentDef
): DistrictInfrastructureProfile {
  if (mapId === 'dhaka') {
    if (district.id === 'dhaka_old_dhaka') {
      return {
        wireProfile: 'dense_old_dhaka',
        strandCount: 5,
        poleModulo: 2,
        hasCrossStreetSpans: true,
        hasCoiledTelecomBundles: true,
        hasTransformers: true,
        hasFasciaServiceDrops: true,
        treeLateralFactor: 1.74,
        useTreePit: true,
        allowRoadsideTrees: false, // Narrow historic bazaar alleys keep trees in occasional open pockets only
      };
    }
    if (district.id === 'dhaka_motijheel' || district.id === 'dhaka_farmgate') {
      return {
        wireProfile: 'commercial_dhaka',
        strandCount: 4,
        poleModulo: 3,
        hasCrossStreetSpans: district.id === 'dhaka_farmgate',
        hasCoiledTelecomBundles: true,
        hasTransformers: true,
        hasFasciaServiceDrops: true,
        treeLateralFactor: 2.29,
        useTreePit: true,
        allowRoadsideTrees: true,
      };
    }
    if (district.id === 'dhaka_mirpur' || district.id === 'dhaka_sadarghat') {
      return {
        wireProfile: 'residential_dhaka',
        strandCount: 4,
        poleModulo: 2,
        hasCrossStreetSpans: true,
        hasCoiledTelecomBundles: true,
        hasTransformers: true,
        hasFasciaServiceDrops: true,
        treeLateralFactor: 2.29,
        useTreePit: true,
        allowRoadsideTrees: true,
      };
    }
    if (district.id === 'dhaka_uttara') {
      return {
        wireProfile: 'planned_uttara',
        strandCount: 2,
        poleModulo: 4,
        hasCrossStreetSpans: false,
        hasCoiledTelecomBundles: false,
        hasTransformers: false,
        hasFasciaServiceDrops: false,
        treeLateralFactor: 2.3,
        useTreePit: true,
        allowRoadsideTrees: true,
      };
    }
    // Shahbagh, Dhaka University, Dhanmondi: greenery + urban poles
    return {
      wireProfile: 'residential_dhaka',
      strandCount: 3,
      poleModulo: 3,
      hasCrossStreetSpans: false,
      hasCoiledTelecomBundles: district.id === 'dhaka_shahbagh',
      hasTransformers: false,
      hasFasciaServiceDrops: true,
      treeLateralFactor: 2.29,
      useTreePit: true,
      allowRoadsideTrees: true,
    };
  }

  if (mapId === 'chattogram') {
    return {
      wireProfile: 'coastal_port_ctg',
      strandCount: district.archTheme === 'commercial' || district.archTheme === 'bazaar' ? 3 : 2,
      poleModulo: district.archTheme === 'hills' ? 4 : 3,
      hasCrossStreetSpans: false,
      hasCoiledTelecomBundles: district.archTheme === 'bazaar',
      hasTransformers: district.archTheme === 'port' || district.archTheme === 'commercial',
      hasFasciaServiceDrops: false,
      treeLateralFactor: district.archTheme === 'hills' ? 2.3 : 2.28,
      useTreePit: district.archTheme !== 'hills',
      allowRoadsideTrees: true,
    };
  }

  // Sylhet: tidy riverfront, urban bridges, and rural tea-valley infrastructure
  const isUrbanSylhet = district.id === 'syl_keane_clock' || district.id === 'syl_zindabazar';
  return {
    wireProfile: 'tidy_sylhet',
    strandCount: district.archTheme === 'tea_valley' ? 1 : 2,
    poleModulo: district.archTheme === 'tea_valley' ? 4 : 3,
    hasCrossStreetSpans: false,
    hasCoiledTelecomBundles: false,
    hasTransformers: false,
    hasFasciaServiceDrops: false,
    treeLateralFactor: isUrbanSylhet ? 2.29 : 1.86,
    useTreePit: isUrbanSylhet,
    allowRoadsideTrees: true,
  };
}
