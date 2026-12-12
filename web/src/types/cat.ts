export type CatBreed = 'cheese' | 'tuxedo' | 'russian' | 'calico';
export type CatStage = 'kitten' | 'teen' | 'adult';
export type CatPersonality = 'baby' | 'affectionate' | 'tsundere' | 'foodie' | 'playful';
export type CatPose = 'idle' | 'loaf' | 'walk' | 'chase' | 'eat' | 'groom' | 'happy' | 'sleep';

export interface CatStats {
  hunger: number;      // 0 - 100
  happiness: number;   // 0 - 100
  cleanliness: number; // 0 - 100
  energy: number;      // 0 - 100
}

export interface CareCounters {
  pets: number;
  feeds: number;
  plays: number;
  chats: number;
  naps: number;
}

export interface CatState {
  name: string;
  breed: CatBreed;
  stage: CatStage;
  personality: CatPersonality;
  level: number;
  xp: number;
  coins: number;
  stats: CatStats;
  careCounters: CareCounters;
  isSleeping: boolean;
  ownedItems: string[];
  equippedRoomItems: string[];
  equippedAccessory: string | null;
  minigameBestScore: number;
  minigamePlays: number;
  claimedMissions: string[];
  adoptedAt: string;
  lastTickAt: number;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'cat';
  text: string;
  emoji?: string;
  source?: 'gemini' | 'local';
  timestamp: number;
}

export interface ShopItem {
  id: string;
  name: string;
  category: 'room' | 'accessory';
  price: number;
  emoji: string;
  description: string;
}
