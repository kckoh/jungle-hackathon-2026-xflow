import { Lock, Plane, Check } from 'lucide-react';
import { CITIES, WORLD_CATS } from '../data/worldData';
import type { CityDef, CityId, WorldGameState } from '../types/world';

interface WorldMapPanelProps {
  state: WorldGameState;
  onSelectCity: (city: CityDef) => void;
}

export function WorldMapPanel({ state, onSelectCity }: WorldMapPanelProps) {
  const getCityCollectedCount = (cityId: CityId) =>
    WORLD_CATS.filter((c) => c.cityId === cityId && state.collectedCatIds.includes(c.id)).length;

  return (
    <div className="cozy-card rounded-[28px] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-black text-[#433329]">🗺️ 세계 여행 지도</h2>
          <p className="text-xs text-[#8D7160]">
            항공권을 열어 새 도시로 캠핑카를 몰고 떠나보세요!
          </p>
        </div>
        <span className="rounded-full bg-amber-100 border border-amber-300 px-3 py-1 text-xs font-extrabold text-amber-900">
          해금 도시 {state.unlockedCities.length} / {CITIES.length}
        </span>
      </div>

      {/* Stylized Pastel Map */}
      <div className="relative aspect-[21/9] w-full overflow-hidden rounded-2xl border-2 border-[#EED9C4] bg-gradient-to-b from-[#DBEAFE] to-[#E0F2FE]">
        {/* Decorative stylized continents */}
        <svg viewBox="0 0 100 45" className="absolute inset-0 h-full w-full opacity-85">
          {/* Europe / Asia landmass */}
          <path
            d="M 38 14 Q 52 8 72 12 Q 92 14 94 26 Q 82 32 68 28 Q 56 26 44 24 Z"
            fill="#FDE8CE"
            stroke="#E9C69F"
            strokeWidth="0.6"
          />
          {/* Africa */}
          <path
            d="M 46 25 Q 58 24 62 34 Q 56 42 48 39 Q 44 33 46 25 Z"
            fill="#FDE8CE"
            stroke="#E9C69F"
            strokeWidth="0.6"
          />
          {/* Iceland */}
          <ellipse cx="40" cy="8.5" rx="3.2" ry="1.8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="0.5" />
          {/* Americas silhouette */}
          <path
            d="M 8 10 Q 22 10 24 22 Q 16 27 12 21 Z"
            fill="#FDE8CE"
            stroke="#E9C69F"
            strokeWidth="0.5"
            opacity="0.65"
          />
          <path
            d="M 18 26 Q 27 28 24 40 Q 18 42 16 33 Z"
            fill="#FDE8CE"
            stroke="#E9C69F"
            strokeWidth="0.5"
            opacity="0.65"
          />

          {/* Dotted travel path between cities */}
          <polyline
            fill="none"
            stroke="#F59E0B"
            strokeWidth="0.6"
            strokeDasharray="1.4 1.2"
            points={CITIES.map((c) => `${c.mapX},${c.mapY * 0.45}`).join(' ')}
          />
        </svg>

        {/* Interactive City Pins */}
        {CITIES.map((city) => {
          const unlocked = state.unlockedCities.includes(city.id);
          const isCurrent = state.currentCityId === city.id;
          const count = getCityCollectedCount(city.id);

          return (
            <button
              key={city.id}
              type="button"
              onClick={() => onSelectCity(city)}
              style={{ left: `${city.mapX}%`, top: `${city.mapY}%` }}
              className={`group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition cursor-pointer ${
                isCurrent ? 'z-20 scale-110' : 'z-10 hover:scale-110'
              }`}
            >
              <span
                className={`flex items-center gap-1 rounded-full border-2 px-2.5 py-1 text-[11px] font-black shadow-md whitespace-nowrap ${
                  isCurrent
                    ? 'border-amber-500 bg-amber-400 text-white'
                    : unlocked
                      ? 'border-[#EED5BC] bg-white text-[#433329] hover:border-amber-400'
                      : 'border-slate-300 bg-slate-100/95 text-slate-600'
                }`}
              >
                <span>{city.flag}</span>
                <span>{city.name}</span>
                {!unlocked && <Lock className="h-3 w-3 text-slate-400" />}
                {unlocked && count === 3 && <Check className="h-3 w-3 text-emerald-600" />}
              </span>
              <span className="mt-0.5 rounded-full bg-white/90 px-1.5 text-[9px] font-bold text-[#7C5F4E] shadow-xs">
                {unlocked ? `${count}/3 🐾` : `${city.ticketCost}🪙`}
              </span>
            </button>
          );
        })}
      </div>

      {/* Quick City Selector Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {CITIES.map((city) => {
          const unlocked = state.unlockedCities.includes(city.id);
          const isCurrent = state.currentCityId === city.id;
          const count = getCityCollectedCount(city.id);
          const canAfford = state.coins >= city.ticketCost;

          return (
            <button
              key={city.id}
              type="button"
              onClick={() => onSelectCity(city)}
              className={`flex items-center justify-between rounded-2xl border-2 px-3 py-2.5 text-left transition cursor-pointer ${
                isCurrent
                  ? 'border-amber-400 bg-amber-50/90 shadow-xs'
                  : unlocked
                    ? 'border-[#F2E2D4] bg-white hover:border-amber-300'
                    : canAfford
                      ? 'border-sky-200 bg-sky-50/60 hover:border-sky-400'
                      : 'border-slate-200 bg-slate-50/70 opacity-75'
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5 text-xs font-black text-[#433329]">
                  <span>{city.flag}</span>
                  <span>{city.name}</span>
                </div>
                <div className="mt-0.5 text-[10px] font-semibold text-[#8D7160]">
                  {unlocked ? `도감 ${count}/3 완성` : `항공권 ${city.ticketCost}🪙`}
                </div>
              </div>
              {isCurrent ? (
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-white">
                  체류중
                </span>
              ) : unlocked ? (
                <Plane className="h-4 w-4 text-amber-500" />
              ) : (
                <Lock className={`h-4 w-4 ${canAfford ? 'text-sky-500' : 'text-slate-400'}`} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
