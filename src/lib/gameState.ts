import { CAMPER_UPGRADES, CAT_MAP, CITY_MAP, WORLD_CATS } from '../data/worldData';
import type { CityId, DiaryEntry, WorldCatDef, WorldGameState } from '../types/world';

const STORAGE_KEY = 'nyang-world-state-v1';

export function createInitialWorldState(): WorldGameState {
  const now = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
  return {
    currentCityId: 'seoul',
    unlockedCities: ['seoul'],
    coins: 55,
    collectedCatIds: ['seoul-cheese'],
    activeCamperCatIds: ['seoul-cheese'],
    snacks: {
      'snack-seoul': 2,
    },
    camperLevel: 1,
    diary: [
      {
        id: 'diary-start',
        cityId: 'seoul',
        emoji: '🚐',
        title: '서울에서 세계 일주 출발!',
        body: '첫 파트너 한옥 치즈냥 모찌와 함께 캠핑카 시동을 걸었다냥! 전 세계 18마리 냥이 친구들을 만나러 가자냥.',
        timestamp: now,
      },
    ],
    totalPets: 0,
    lastTickAt: Date.now(),
  };
}

export function getCamperUpgrade(level: number) {
  return CAMPER_UPGRADES.find((u) => u.level === level) || CAMPER_UPGRADES[0];
}

export function computeCoinsPerMinute(state: WorldGameState): number {
  const upgrade = getCamperUpgrade(state.camperLevel);
  const base = state.collectedCatIds.reduce((sum, id) => {
    const cat = CAT_MAP[id];
    return sum + (cat ? cat.coinsPerMin : 0);
  }, 0);
  return Math.round(base * upgrade.coinMultiplier);
}

export function appendDiary(
  diary: DiaryEntry[],
  cityId: CityId,
  emoji: string,
  title: string,
  body: string,
): DiaryEntry[] {
  const entry: DiaryEntry = {
    id: `d-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    cityId,
    emoji,
    title,
    body,
    timestamp: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
  };
  return [entry, ...diary].slice(0, 40);
}

export function rollCityEncounter(cityId: CityId, collectedCatIds: string[], hasLocalSnack: boolean): WorldCatDef {
  const cityCats = WORLD_CATS.filter((c) => c.cityId === cityId);
  const uncollected = cityCats.filter((c) => !collectedCatIds.includes(c.id));
  const pool = uncollected.length > 0 ? uncollected : cityCats;

  // Weighted rarity roll; having local snack boosts rare & legendary odds!
  const weighted = pool.map((cat) => {
    let weight = cat.rarity === 'common' ? 55 : cat.rarity === 'rare' ? 32 : 15;
    if (hasLocalSnack && cat.rarity === 'legendary') weight += 18;
    if (hasLocalSnack && cat.rarity === 'rare') weight += 10;
    return { cat, weight };
  });

  const total = weighted.reduce((acc, item) => acc + item.weight, 0);
  let r = Math.random() * total;
  for (const item of weighted) {
    r -= item.weight;
    if (r <= 0) return item.cat;
  }
  return pool[0];
}

export function loadWorldState(): WorldGameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialWorldState();
    const parsed = JSON.parse(raw) as WorldGameState;
    if (!parsed || !CITY_MAP[parsed.currentCityId] || !Array.isArray(parsed.collectedCatIds)) {
      return createInitialWorldState();
    }
    // Grant gentle offline passive coins (capped at 15 min)
    const elapsedMin = Math.min(15, Math.max(0, (Date.now() - (parsed.lastTickAt || Date.now())) / 60000));
    const offlineCoins = Math.floor(computeCoinsPerMinute(parsed) * elapsedMin * 0.5);
    return {
      ...parsed,
      coins: parsed.coins + offlineCoins,
      lastTickAt: Date.now(),
    };
  } catch {
    return createInitialWorldState();
  }
}

export function saveWorldState(state: WorldGameState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, lastTickAt: Date.now() }));
  } catch {
    // ignore storage errors
  }
}

export function resetWorldState(): WorldGameState {
  const fresh = createInitialWorldState();
  saveWorldState(fresh);
  return fresh;
}
