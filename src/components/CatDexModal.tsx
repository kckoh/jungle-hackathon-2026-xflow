import { X, Check, Bus } from 'lucide-react';
import { CITIES, RARITY_META, WORLD_CATS } from '../data/worldData';
import { getCamperUpgrade } from '../lib/gameState';
import type { WorldGameState } from '../types/world';
import { WorldCatSvg } from './WorldCatSvg';

interface CatDexModalProps {
  state: WorldGameState;
  onToggleBoard: (catId: string) => void;
  onClose: () => void;
}

export function CatDexModal({ state, onToggleBoard, onClose }: CatDexModalProps) {
  const upgrade = getCamperUpgrade(state.camperLevel);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A2B22]/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-4xl max-h-[86vh] overflow-y-auto rounded-[32px] border-2 border-[#F1DAC5] bg-[#FFFBF6] p-6 shadow-2xl space-y-6">
        <div className="flex items-center justify-between border-b border-[#F2DFCE] pb-4">
          <div>
            <h2 className="text-xl font-black text-[#433329]">
              📖 세계 고양이 도감 ({state.collectedCatIds.length} / {WORLD_CATS.length})
            </h2>
            <p className="text-xs text-[#8D7160]">
              영입한 고양이는 클릭해서 캠핑카 탑승(최대 {upgrade.maxVisibleCats}마리)을 자유롭게 바꿀 수 있어요!
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-[#8D7160] hover:bg-amber-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6">
          {CITIES.map((city) => {
            const cats = WORLD_CATS.filter((c) => c.cityId === city.id);
            const collectedHere = cats.filter((c) => state.collectedCatIds.includes(c.id)).length;
            return (
              <div key={city.id} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-[#433329]">
                    {city.flag} {city.name}, {city.country}
                  </h3>
                  <span className="text-xs font-bold text-[#8D7160]">
                    {collectedHere} / {cats.length} 수집
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {cats.map((cat) => {
                    const collected = state.collectedCatIds.includes(cat.id);
                    const boarded = state.activeCamperCatIds.includes(cat.id);
                    const rarity = RARITY_META[cat.rarity];

                    return (
                      <div
                        key={cat.id}
                        className={`flex flex-col items-center rounded-2xl border-2 p-4 text-center transition ${
                          collected
                            ? boarded
                              ? 'border-amber-400 bg-amber-50/75'
                              : 'border-[#F2E2D4] bg-white'
                            : 'border-dashed border-[#E6D6C7] bg-[#FAF4EC]/70'
                        }`}
                      >
                        <div className="mb-1 flex w-full items-center justify-between">
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-black ${rarity.badgeClass}`}>
                            {rarity.stars} {rarity.label}
                          </span>
                          {collected && (
                            <span className="text-[11px] font-mono font-bold text-amber-700">
                              +{cat.coinsPerMin}🪙/분
                            </span>
                          )}
                        </div>

                        <WorldCatSvg cat={cat} size={96} silhouette={!collected} happy={boarded} />

                        <div className="mt-1 text-sm font-black text-[#433329]">
                          {collected ? `${cat.name} · ${cat.title}` : '??? (미발견)'}
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-[#8D7160] min-h-[30px]">
                          {collected ? cat.bio : `${city.name} 탐험에서 ${city.snack.name}으로 만나보세요!`}
                        </p>

                        {collected && (
                          <button
                            type="button"
                            onClick={() => onToggleBoard(cat.id)}
                            className={`mt-2.5 flex w-full items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-extrabold transition cursor-pointer ${
                              boarded
                                ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                                : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                            }`}
                          >
                            {boarded ? (
                              <>
                                <Check className="h-3.5 w-3.5" /> 캠핑카 탑승 중
                              </>
                            ) : (
                              <>
                                <Bus className="h-3.5 w-3.5" /> 캠핑카 태우기
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
