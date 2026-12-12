import type {
  CatBreed,
  CatPersonality,
  CatStage,
  CatState,
  ShopItem,
} from '../types/cat';

const STORAGE_KEY = 'nyang-room-cat-state-v1';

export interface BreedInfo {
  id: CatBreed;
  name: string;
  tagline: string;
  body: string;
  secondary: string;
  belly: string;
  stripe: string;
  earInner: string;
  nose: string;
  eyeColor: string;
}

export const BREEDS: Record<CatBreed, BreedInfo> = {
  cheese: {
    id: 'cheese',
    name: '치즈태비',
    tagline: '햇살처럼 따뜻한 먹보 애교쟁이',
    body: '#F7B267',
    secondary: '#E38B3A',
    belly: '#FFF1DC',
    stripe: '#D97B29',
    earInner: '#F9C5C8',
    nose: '#E58A8A',
    eyeColor: '#4A3321',
  },
  tuxedo: {
    id: 'tuxedo',
    name: '턱시도',
    tagline: '정장 차려입은 도도한 신사냥',
    body: '#3B3F4A',
    secondary: '#262932',
    belly: '#F8FAFC',
    stripe: '#23262E',
    earInner: '#F3B6C0',
    nose: '#F09AA7',
    eyeColor: '#EAB308',
  },
  russian: {
    id: 'russian',
    name: '러시안블루',
    tagline: '은빛 털결의 우아하고 차분한 냥이',
    body: '#9AA8B8',
    secondary: '#7B8A9C',
    belly: '#DCE4EC',
    stripe: '#758599',
    earInner: '#E7BFC7',
    nose: '#64748B',
    eyeColor: '#10B981',
  },
  calico: {
    id: 'calico',
    name: '삼색이',
    tagline: '알록달록 복을 부르는 매력둥이',
    body: '#FFF8EF',
    secondary: '#F2994A',
    belly: '#FFFFFF',
    stripe: '#4A3F3B',
    earInner: '#F8BCC4',
    nose: '#EE8F9B',
    eyeColor: '#5C4033',
  },
};

export const STAGE_LABELS: Record<CatStage, { label: string; scale: number; nextLevel: number | null }> = {
  kitten: { label: '아기냥', scale: 0.82, nextLevel: 3 },
  teen: { label: '청소년냥', scale: 0.96, nextLevel: 6 },
  adult: { label: '어른냥', scale: 1.12, nextLevel: null },
};

export const PERSONALITY_INFO: Record<
  CatPersonality,
  { label: string; emoji: string; badgeClass: string; desc: string }
> = {
  baby: {
    label: '호기심 아기냥',
    emoji: '🍼',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
    desc: '아직 성격이 자라는 중! 어떻게 돌보느냐에 따라 진화가 달라져요.',
  },
  affectionate: {
    label: '무릎 껌딱지 개냥이',
    emoji: '💖',
    badgeClass: 'bg-rose-100 text-rose-700 border-rose-300',
    desc: '쓰다듬기와 대화를 많이 받아 애교가 넘치는 사랑꾼 냥이!',
  },
  tsundere: {
    label: '도도한 츤데레냥',
    emoji: '😼',
    badgeClass: 'bg-indigo-100 text-indigo-700 border-indigo-300',
    desc: '겉으로는 쿨하지만 은근히 집사 곁을 지키는 매력적인 도도냥!',
  },
  foodie: {
    label: '츄르 집착 먹보냥',
    emoji: '🐟',
    badgeClass: 'bg-orange-100 text-orange-800 border-orange-300',
    desc: '간식 봉지 소리만 들려도 순간이동하는 행복 만렙 먹보냥!',
  },
  playful: {
    label: '우다다 장난꾸러기냥',
    emoji: '⚡',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    desc: '레이저 포인터와 장난감을 사랑하는 무한 에너지 캣초딩!',
  },
};

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: 'cushion',
    name: '폭신 햇살 방석',
    category: 'room',
    price: 30,
    emoji: '🛋️',
    description: '식빵 굽기 딱 좋은 폭신한 크림 방석',
  },
  {
    id: 'catTree',
    name: '원목 캣타워',
    category: 'room',
    price: 65,
    emoji: '🪵',
    description: '창밖 구경하기 좋은 3단 코지 캣타워',
  },
  {
    id: 'plant',
    name: '캣그라스 화분',
    category: 'room',
    price: 40,
    emoji: '🪴',
    description: '방 공기를 상쾌하게 해주는 냥이 전용 화분',
  },
  {
    id: 'rug',
    name: '파스텔 체크 러그',
    category: 'room',
    price: 45,
    emoji: '🧶',
    description: '발바닥 젤리가 좋아하는 따뜻한 원형 러그',
  },
  {
    id: 'ribbon',
    name: '딸기우유 리본',
    category: 'accessory',
    price: 35,
    emoji: '🎀',
    description: '귀 옆에 살짝 꽂는 사랑스러운 핑크 리본',
  },
  {
    id: 'crown',
    name: '황금 미니 왕관',
    category: 'accessory',
    price: 80,
    emoji: '👑',
    description: '이 집의 진짜 주인임을 증명하는 미니 왕관',
  },
  {
    id: 'sunglasses',
    name: '힙스터 선글라스',
    category: 'accessory',
    price: 60,
    emoji: '🕶️',
    description: '끼는 순간 도도함 +200% 쿨냥이 선글라스',
  },
  {
    id: 'bellCollar',
    name: '딸랑 방울 목걸이',
    category: 'accessory',
    price: 30,
    emoji: '🔔',
    description: '걸을 때마다 귀여운 황금 방울 목걸이',
  },
];

export function clampStat(val: number): number {
  return Math.max(0, Math.min(100, Number(val.toFixed(1))));
}

export function xpForNextLevel(level: number): number {
  return 60 + (level - 1) * 35;
}

export function createInitialCat(name: string, breed: CatBreed): CatState {
  return {
    name: name.trim() || '모찌',
    breed,
    stage: 'kitten',
    personality: 'baby',
    level: 1,
    xp: 0,
    coins: 50,
    stats: {
      hunger: 82,
      happiness: 85,
      cleanliness: 90,
      energy: 88,
    },
    careCounters: {
      pets: 0,
      feeds: 0,
      plays: 0,
      chats: 0,
      naps: 0,
    },
    isSleeping: false,
    ownedItems: ['cushion'],
    equippedRoomItems: ['cushion'],
    equippedAccessory: null,
    minigameBestScore: 0,
    minigamePlays: 0,
    claimedMissions: [],
    adoptedAt: new Date().toISOString(),
    lastTickAt: Date.now(),
  };
}

export function computePersonality(cat: CatState): CatPersonality {
  if (cat.level < 3) return 'baby';
  const { pets, feeds, plays, chats, naps } = cat.careCounters;
  const affectionScore = pets + chats * 1.4;
  const foodieScore = feeds * 1.6;
  const playfulScore = plays * 1.6;
  const tsundereScore = naps * 1.8 + 2;

  const ranked: [CatPersonality, number][] = [
    ['affectionate', affectionScore],
    ['foodie', foodieScore],
    ['playful', playfulScore],
    ['tsundere', tsundereScore],
  ];
  ranked.sort((a, b) => b[1] - a[1]);
  return ranked[0][0];
}

export function computeStage(level: number): CatStage {
  if (level >= 6) return 'adult';
  if (level >= 3) return 'teen';
  return 'kitten';
}

export function addRewardAndProgress(
  cat: CatState,
  xpGain: number,
  coinGain: number,
): { nextCat: CatState; leveledUp: boolean; evolvedStage: CatStage | null } {
  let xp = cat.xp + xpGain;
  let level = cat.level;
  let leveledUp = false;

  while (xp >= xpForNextLevel(level)) {
    xp -= xpForNextLevel(level);
    level += 1;
    leveledUp = true;
  }

  const nextStage = computeStage(level);
  const evolvedStage = nextStage !== cat.stage ? nextStage : null;
  const draft: CatState = {
    ...cat,
    level,
    xp,
    coins: cat.coins + coinGain + (leveledUp ? 25 : 0),
    stage: nextStage,
  };
  draft.personality = computePersonality(draft);

  return { nextCat: draft, leveledUp, evolvedStage };
}

export function applyTimeDecay(cat: CatState, elapsedSec: number): CatState {
  if (elapsedSec <= 0) return cat;
  const mins = elapsedSec / 60;
  if (cat.isSleeping) {
    return {
      ...cat,
      stats: {
        hunger: clampStat(cat.stats.hunger - mins * 0.9),
        happiness: clampStat(cat.stats.happiness + mins * 0.4),
        cleanliness: clampStat(cat.stats.cleanliness - mins * 0.2),
        energy: clampStat(cat.stats.energy + mins * 6.5),
      },
      lastTickAt: Date.now(),
    };
  }

  return {
    ...cat,
    stats: {
      hunger: clampStat(cat.stats.hunger - mins * 1.8),
      happiness: clampStat(cat.stats.happiness - mins * 1.1),
      cleanliness: clampStat(cat.stats.cleanliness - mins * 0.8),
      energy: clampStat(cat.stats.energy - mins * 1.0),
    },
    lastTickAt: Date.now(),
  };
}

export function loadCatState(): CatState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CatState>;
    if (!parsed || typeof parsed.name !== 'string' || !parsed.stats) return null;
    const normalized: CatState = {
      ...createInitialCat(parsed.name, parsed.breed || 'cheese'),
      ...parsed,
      minigameBestScore: parsed.minigameBestScore ?? 0,
      minigamePlays: parsed.minigamePlays ?? 0,
      claimedMissions: Array.isArray(parsed.claimedMissions) ? parsed.claimedMissions : [],
    };
    // Apply capped offline decay (max 30 mins so the cat never dies while away)
    const elapsedSec = Math.min(1800, Math.max(0, (Date.now() - (normalized.lastTickAt || Date.now())) / 1000));
    return applyTimeDecay(normalized, elapsedSec);
  } catch {
    return null;
  }
}

export function saveCatState(cat: CatState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...cat, lastTickAt: Date.now() }));
  } catch {
    // ignore quota errors
  }
}

export function clearCatState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
