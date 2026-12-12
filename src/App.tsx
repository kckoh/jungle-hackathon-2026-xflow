import { useEffect, useState } from 'react';
import {
  Compass,
  BookOpen,
  Coins,
  Volume2,
  VolumeX,
  RotateCcw,
  Camera,
  ShoppingBag,
  NotebookPen,
  Sparkles,
  Bus,
} from 'lucide-react';
import { CAMPER_UPGRADES, CITY_MAP, WORLD_CATS } from './data/worldData';
import type { CityDef, WorldCatDef, WorldGameState } from './types/world';
import {
  appendDiary,
  computeCoinsPerMinute,
  getCamperUpgrade,
  loadWorldState,
  resetWorldState,
  rollCityEncounter,
  saveWorldState,
} from './lib/gameState';
import { isMuted, playCoin, playFanfare, playMeow, playPlane, setMuted } from './lib/sound';
import { CamperVanScene } from './components/CamperVanScene';
import { WorldMapPanel } from './components/WorldMapPanel';
import { EncounterModal } from './components/EncounterModal';
import { CatDexModal } from './components/CatDexModal';
import { downloadWorldPostcard } from './lib/postcard';

export default function App() {
  const [state, setState] = useState<WorldGameState>(() => loadWorldState());
  const [rightTab, setRightTab] = useState<'shop' | 'diary'>('shop');
  const [encounterCat, setEncounterCat] = useState<WorldCatDef | null>(null);
  const [dexOpen, setDexOpen] = useState(false);
  const [muted, setMutedState] = useState(() => isMuted());
  const [toast, setToast] = useState<string | null>(null);

  const currentCity = CITY_MAP[state.currentCityId];
  const coinsPerMin = computeCoinsPerMinute(state);
  const currentUpgrade = getCamperUpgrade(state.camperLevel);
  const nextUpgrade = CAMPER_UPGRADES.find((u) => u.level === state.camperLevel + 1) || null;
  const localSnackCount = state.snacks[currentCity.snack.id] || 0;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  // Persist to localStorage
  useEffect(() => {
    saveWorldState(state);
  }, [state]);

  // Passive coin income from all collected cats every 3 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setState((prev) => {
        const cpm = computeCoinsPerMinute(prev);
        const tickCoins = Math.max(1, Math.round(cpm / 20));
        return {
          ...prev,
          coins: prev.coins + tickCoins,
        };
      });
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  const handlePetCat = () => {
    playMeow();
    setState((prev) => ({
      ...prev,
      coins: prev.coins + 3,
      totalPets: prev.totalPets + 1,
    }));
  };

  const handleSelectCity = (city: CityDef) => {
    if (city.id === state.currentCityId) return;

    const unlocked = state.unlockedCities.includes(city.id);
    if (!unlocked) {
      if (state.coins < city.ticketCost) {
        showToast(
          `✈️ ${city.name} 항공권은 ${city.ticketCost}🪙이 필요해요! (현재 ${state.coins}🪙)`,
        );
        return;
      }
      playPlane();
      setState((prev) => ({
        ...prev,
        coins: prev.coins - city.ticketCost,
        unlockedCities: [...prev.unlockedCities, city.id],
        currentCityId: city.id,
        diary: appendDiary(
          prev.diary,
          city.id,
          city.flag,
          `${city.name} 첫 도착! ✈️`,
          city.diaryArrival,
        ),
      }));
      showToast(`✈️ ${city.flag} ${city.name} 항공권 해금! 새 고양이들을 탐험해 보세요!`);
      return;
    }

    playPlane();
    setState((prev) => ({
      ...prev,
      currentCityId: city.id,
    }));
    showToast(`🚐 ${city.flag} ${city.name}(으)로 캠핑카를 이동했어요!`);
  };

  const handleExplore = () => {
    playMeow();
    const rolled = rollCityEncounter(
      state.currentCityId,
      state.collectedCatIds,
      localSnackCount > 0,
    );
    setEncounterCat(rolled);
  };

  const handleUseLocalSnack = () => {
    setState((prev) => {
      const snackId = CITY_MAP[prev.currentCityId].snack.id;
      const cur = prev.snacks[snackId] || 0;
      if (cur <= 0) return prev;
      return {
        ...prev,
        snacks: { ...prev.snacks, [snackId]: cur - 1 },
      };
    });
  };

  const handleEncounterSuccess = (cat: WorldCatDef, alreadyCollected: boolean) => {
    setState((prev) => {
      if (alreadyCollected) {
        return {
          ...prev,
          coins: prev.coins + cat.coinsPerMin,
        };
      }
      const upgrade = getCamperUpgrade(prev.camperLevel);
      const nextActive =
        prev.activeCamperCatIds.length < upgrade.maxVisibleCats
          ? [...prev.activeCamperCatIds, cat.id]
          : prev.activeCamperCatIds;

      const city = CITY_MAP[cat.cityId];
      return {
        ...prev,
        collectedCatIds: [...prev.collectedCatIds, cat.id],
        activeCamperCatIds: nextActive,
        diary: appendDiary(
          prev.diary,
          cat.cityId,
          '🐾',
          `${city.name}에서 ${cat.name}(${cat.title}) 영입!`,
          `“${cat.catchPhrase}” 캠핑카 새 식구가 합류해서 분당 +${cat.coinsPerMin}🪙 수익이 늘었다냥!`,
        ),
      };
    });
  };

  const handleBuySnack = (qty: number) => {
    const totalCost = currentCity.snack.price * qty;
    if (state.coins < totalCost) {
      showToast(`코인이 부족해요! (${totalCost}🪙 필요)`);
      return;
    }
    playCoin();
    setState((prev) => ({
      ...prev,
      coins: prev.coins - totalCost,
      snacks: {
        ...prev.snacks,
        [currentCity.snack.id]: (prev.snacks[currentCity.snack.id] || 0) + qty,
      },
    }));
    showToast(`${currentCity.snack.emoji} ${currentCity.snack.name} ${qty}개 구매 완료!`);
  };

  const handleUpgradeCamper = () => {
    if (!nextUpgrade) return;
    if (state.coins < nextUpgrade.cost) {
      showToast(`업그레이드에는 ${nextUpgrade.cost}🪙이 필요해요!`);
      return;
    }
    playFanfare();
    setState((prev) => {
      // Auto-board waiting cats up to new capacity
      const boarded = [...prev.activeCamperCatIds];
      for (const id of prev.collectedCatIds) {
        if (boarded.length >= nextUpgrade.maxVisibleCats) break;
        if (!boarded.includes(id)) boarded.push(id);
      }
      return {
        ...prev,
        coins: prev.coins - nextUpgrade.cost,
        camperLevel: nextUpgrade.level,
        activeCamperCatIds: boarded,
        diary: appendDiary(
          prev.diary,
          prev.currentCityId,
          '🚐',
          `${nextUpgrade.name} 업그레이드!`,
          `캠핑카가 더 넓어졌다냥! 이제 최대 ${nextUpgrade.maxVisibleCats}마리가 같이 타고 코인 수익도 ${nextUpgrade.coinMultiplier}배다냥!`,
        ),
      };
    });
    showToast(`🎉 ${nextUpgrade.name} 업그레이드 완료!`);
  };

  const handleToggleBoardCat = (catId: string) => {
    setState((prev) => {
      const isBoarded = prev.activeCamperCatIds.includes(catId);
      if (isBoarded) {
        if (prev.activeCamperCatIds.length <= 1) {
          showToast('캠핑카에는 최소 1마리의 고양이가 있어야 해요!');
          return prev;
        }
        return {
          ...prev,
          activeCamperCatIds: prev.activeCamperCatIds.filter((id) => id !== catId),
        };
      }
      const upgrade = getCamperUpgrade(prev.camperLevel);
      if (prev.activeCamperCatIds.length >= upgrade.maxVisibleCats) {
        showToast(
          `현재 캠핑카 최대 탑승(${upgrade.maxVisibleCats}마리)이 가득 찼어요! 업그레이드하거나 다른 냥이를 잠시 내려주세요.`,
        );
        return prev;
      }
      return {
        ...prev,
        activeCamperCatIds: [...prev.activeCamperCatIds, catId],
      };
    });
  };

  return (
    <div className="min-h-screen pb-10">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#F2DFCE] bg-[#FFF8EF]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-400 text-xl text-white shadow-sm">
              🚐
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-black tracking-tight text-[#433329]">
                  NYANG-WORLD
                </h1>
                <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900">
                  {currentCity.flag} {currentCity.name} 체류 중
                </span>
              </div>
              <p className="text-[11px] font-semibold text-[#8D7160]">
                {currentUpgrade.name} · 도감 {state.collectedCatIds.length}/{WORLD_CATS.length} · 수익{' '}
                <span className="font-mono font-bold text-amber-700">+{coinsPerMin}🪙/분</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-amber-300 bg-amber-50 px-3.5 py-1 text-sm font-black text-amber-900">
              <Coins className="h-4 w-4 text-amber-500" />
              {state.coins.toLocaleString()}
            </div>

            <button
              type="button"
              onClick={() => {
                playCoin();
                downloadWorldPostcard(state);
                showToast(`📮 ${currentCity.name} 여행 엽서 PNG를 저장했어요!`);
              }}
              title="현재 도시 여행 엽서 저장"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#EED9C4] bg-white px-3 py-1.5 text-xs font-extrabold text-[#5A4235] hover:bg-amber-50 cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5 text-sky-500" />
              여행 엽서
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !muted;
                setMutedState(next);
                setMuted(next);
              }}
              className="rounded-xl border border-[#EED9C4] bg-white p-2 text-[#6E5343] hover:bg-amber-50 cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                if (window.confirm('세계 일주 기록을 처음부터 다시 시작할까요?')) {
                  setState(resetWorldState());
                  showToast('🚐 서울에서 새 세계 일주를 시작했어요!');
                }
              }}
              title="처음부터 다시 시작"
              className="rounded-xl border border-[#EED9C4] bg-white p-2 text-[#6E5343] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl border-2 border-amber-300 bg-white/95 px-5 py-3 text-sm font-extrabold text-[#433329] shadow-xl">
          {toast}
        </div>
      )}

      {/* Main Workspace */}
      <main className="mx-auto mt-5 max-w-7xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Camper Van + Explore Actions + World Map */}
          <div className="lg:col-span-8 space-y-5">
            <CamperVanScene state={state} onPetCat={handlePetCat} />

            {/* Primary Explore & Dex Action Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={handleExplore}
                className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 px-5 py-3.5 text-sm font-black text-white shadow-[0_8px_20px_rgba(245,158,11,0.3)] transition hover:brightness-105 cursor-pointer"
              >
                <Compass className="h-5 w-5" />
                {currentCity.name} 골목 탐험하기
              </button>

              <button
                type="button"
                onClick={() => setDexOpen(true)}
                className="cozy-card flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-extrabold text-[#433329] transition hover:border-amber-400 hover:bg-amber-50 cursor-pointer"
              >
                <BookOpen className="h-5 w-5 text-amber-500" />
                고양이 도감 ({state.collectedCatIds.length}/{WORLD_CATS.length})
              </button>

              <button
                type="button"
                onClick={() => {
                  playCoin();
                  downloadWorldPostcard(state);
                  showToast(`📮 ${currentCity.name} 여행 엽서 PNG를 저장했어요!`);
                }}
                className="cozy-card flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-extrabold text-[#433329] transition hover:border-sky-300 hover:bg-sky-50 cursor-pointer"
              >
                <Camera className="h-5 w-5 text-sky-500" />
                단체 엽서 저장
              </button>
            </div>

            {/* Interactive World Map */}
            <WorldMapPanel state={state} onSelectCity={handleSelectCity} />
          </div>

          {/* Right Column: Local Snack Shop, Camper Upgrade & Travel Diary */}
          <div className="lg:col-span-4 space-y-4">
            <div className="cozy-card rounded-[28px] overflow-hidden flex flex-col">
              {/* Tabs */}
              <div className="grid grid-cols-2 border-b border-[#F2DFCE] bg-[#FFF8F0]">
                <button
                  type="button"
                  onClick={() => setRightTab('shop')}
                  className={`flex items-center justify-center gap-1.5 py-3.5 text-xs font-black transition cursor-pointer ${
                    rightTab === 'shop'
                      ? 'border-b-3 border-amber-400 bg-white text-[#433329]'
                      : 'text-[#8D7160] hover:text-[#433329]'
                  }`}
                >
                  <ShoppingBag className="h-4 w-4 text-amber-500" />
                  현지 간식 & 캠핑카
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('diary')}
                  className={`flex items-center justify-center gap-1.5 py-3.5 text-xs font-black transition cursor-pointer ${
                    rightTab === 'diary'
                      ? 'border-b-3 border-amber-400 bg-white text-[#433329]'
                      : 'text-[#8D7160] hover:text-[#433329]'
                  }`}
                >
                  <NotebookPen className="h-4 w-4 text-rose-500" />
                  냥이 여행 일기 ({state.diary.length})
                </button>
              </div>

              {rightTab === 'shop' ? (
                <div className="p-5 space-y-5">
                  {/* Local Specialty Snack */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-black uppercase tracking-wider text-[#8C705F]">
                        {currentCity.flag} {currentCity.name} 현지 특산 간식
                      </h3>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-black text-amber-900">
                        보유 {localSnackCount}개
                      </span>
                    </div>

                    <div className="rounded-2xl border-2 border-[#F3DFCE] bg-[#FFFBF6] p-4 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100/80 text-3xl">
                          {currentCity.snack.emoji}
                        </div>
                        <div>
                          <div className="text-sm font-black text-[#433329]">
                            {currentCity.snack.name}
                          </div>
                          <div className="text-xs text-[#8D7160]">{currentCity.snack.desc}</div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleBuySnack(1)}
                          className="rounded-xl bg-amber-400 py-2 text-xs font-black text-white shadow-xs hover:bg-amber-500 cursor-pointer"
                        >
                          1개 구매 ({currentCity.snack.price}🪙)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBuySnack(3)}
                          className="rounded-xl border-2 border-amber-300 bg-amber-50 py-2 text-xs font-black text-amber-900 hover:bg-amber-100 cursor-pointer"
                        >
                          3개 묶음 ({currentCity.snack.price * 3}🪙)
                        </button>
                      </div>
                      <p className="text-[11px] text-[#9A7C68]">
                        💡 현지 간식을 가지고 탐험하면 <strong>희귀·전설 냥이</strong> 조우 확률이 올라갑니다!
                      </p>
                    </div>
                  </div>

                  {/* Camper Van Upgrade */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-black uppercase tracking-wider text-[#8C705F]">
                      🚐 캠핑카 업그레이드 (Lv.{state.camperLevel})
                    </h3>

                    <div className="rounded-2xl border-2 border-[#F3DFCE] bg-white p-4 space-y-3">
                      <div className="flex items-center gap-2.5">
                        <Bus className="h-5 w-5 text-amber-500" />
                        <div>
                          <div className="text-sm font-black text-[#433329]">
                            현재: {currentUpgrade.name}
                          </div>
                          <div className="text-xs text-[#8D7160]">
                            최대 {currentUpgrade.maxVisibleCats}마리 탑승 · 코인 배율 x{currentUpgrade.coinMultiplier}
                          </div>
                        </div>
                      </div>

                      {nextUpgrade ? (
                        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2.5">
                          <div className="flex items-center justify-between text-xs font-black text-amber-950">
                            <span>다음: {nextUpgrade.name}</span>
                            <span className="font-mono text-amber-700">{nextUpgrade.cost}🪙</span>
                          </div>
                          <p className="text-[11px] text-amber-900/80">{nextUpgrade.desc}</p>
                          <button
                            type="button"
                            disabled={state.coins < nextUpgrade.cost}
                            onClick={handleUpgradeCamper}
                            className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 py-2.5 text-xs font-black text-white shadow-xs transition hover:brightness-105 disabled:opacity-45 cursor-pointer"
                          >
                            캠핑카 업그레이드 ({nextUpgrade.cost}🪙)
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-extrabold text-emerald-800">
                          <Sparkles className="h-4 w-4 text-emerald-500" />
                          최고 등급 월드 로열 크루저 달성!
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="max-h-[540px] overflow-y-auto p-4 space-y-3">
                  {state.diary.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-2xl border border-[#F2DFCE] bg-[#FFFDF9] p-3.5 space-y-1 shadow-2xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-[#433329]">
                          {entry.emoji} {entry.title}
                        </span>
                        <span className="text-[10px] font-mono text-[#9A7C68]">
                          {entry.timestamp}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#6E5343]">{entry.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Encounter Modal */}
      {encounterCat && (
        <EncounterModal
          cat={encounterCat}
          alreadyCollected={state.collectedCatIds.includes(encounterCat.id)}
          localSnackCount={localSnackCount}
          onUseLocalSnack={handleUseLocalSnack}
          onSuccess={handleEncounterSuccess}
          onClose={() => setEncounterCat(null)}
        />
      )}

      {/* 18-Cat World Dex Modal */}
      {dexOpen && (
        <CatDexModal
          state={state}
          onToggleBoard={handleToggleBoardCat}
          onClose={() => setDexOpen(false)}
        />
      )}
    </div>
  );
}
