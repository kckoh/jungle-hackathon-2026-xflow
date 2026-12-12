export type CityId = 'seoul' | 'kyoto' | 'istanbul' | 'paris' | 'cairo' | 'iceland';
export type CatRarity = 'common' | 'rare' | 'legendary';
export type CatAccessoryId =
  | 'none'
  | 'bell'
  | 'sunglasses'
  | 'gat'
  | 'sakura'
  | 'ribbon'
  | 'scarf'
  | 'turban'
  | 'beret'
  | 'crown'
  | 'pharaoh'
  | 'beanie'
  | 'auroraCrown';

export interface CityDef {
  id: CityId;
  name: string;
  country: string;
  flag: string;
  subtitle: string;
  ticketCost: number;
  mapX: number; // % on world map
  mapY: number; // % on world map
  snack: {
    id: string;
    name: string;
    emoji: string;
    price: number;
    desc: string;
  };
  skyGradient: [string, string, string];
  accentColor: string;
  diaryArrival: string;
}

export interface WorldCatDef {
  id: string;
  cityId: CityId;
  name: string;
  title: string;
  rarity: CatRarity;
  coinsPerMin: number;
  accessory: CatAccessoryId;
  bodyColor: string;
  secondaryColor: string;
  bellyColor: string;
  eyeColor: string;
  oddEyeColor?: string;
  pattern: 'solid' | 'tabby' | 'tuxedo' | 'calico' | 'spotted';
  bio: string;
  catchPhrase: string;
  bondResistance: number; // 1 = easy, 2 = medium, 3 = tricky
}

export interface DiaryEntry {
  id: string;
  cityId: CityId;
  emoji: string;
  title: string;
  body: string;
  timestamp: string;
}

export interface CamperUpgradeDef {
  level: number;
  name: string;
  maxVisibleCats: number;
  coinMultiplier: number;
  cost: number;
  desc: string;
}

export interface WorldGameState {
  currentCityId: CityId;
  unlockedCities: CityId[];
  coins: number;
  collectedCatIds: string[];
  activeCamperCatIds: string[];
  snacks: Record<string, number>; // snackId -> count
  camperLevel: number;
  diary: DiaryEntry[];
  totalPets: number;
  lastTickAt: number;
}
