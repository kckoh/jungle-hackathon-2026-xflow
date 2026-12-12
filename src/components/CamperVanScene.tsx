import { useEffect, useState } from 'react';
import { CAT_MAP, CITY_MAP } from '../data/worldData';
import type { WorldGameState } from '../types/world';
import { CityLandmarkBackdrop } from './CityLandmarkBackdrop';
import { WorldCatSvg } from './WorldCatSvg';

interface CamperVanSceneProps {
  state: WorldGameState;
  onPetCat: (catId: string) => void;
}

interface CatPos {
  x: number;
  y: number;
  facing: 'left' | 'right';
}

export function CamperVanScene({ state, onPetCat }: CamperVanSceneProps) {
  const city = CITY_MAP[state.currentCityId];
  const visibleCats = state.activeCamperCatIds
    .map((id) => CAT_MAP[id])
    .filter(Boolean);

  const [positions, setPositions] = useState<Record<string, CatPos>>({});
  const [happyCatId, setHappyCatId] = useState<string | null>(null);
  const [particles, setParticles] = useState<{ id: number; x: number; y: number; text: string }[]>([]);

  // Initialize positions for any newly boarded cats
  useEffect(() => {
    setPositions((prev) => {
      const next = { ...prev };
      visibleCats.forEach((cat, idx) => {
        if (!next[cat.id]) {
          next[cat.id] = {
            x: 16 + ((idx * 23) % 68),
            y: 72 + (idx % 2) * 11,
            facing: idx % 2 === 0 ? 'right' : 'left',
          };
        }
      });
      return next;
    });
  }, [state.activeCamperCatIds.join(',')]);

  // Gentle autonomous roaming inside the camper van
  useEffect(() => {
    const interval = setInterval(() => {
      setPositions((prev) => {
        const next = { ...prev };
        for (const cat of visibleCats) {
          if (Math.random() < 0.45) {
            const cur = next[cat.id] || { x: 50, y: 76, facing: 'right' };
            const targetX = Math.max(12, Math.min(88, cur.x + (Math.random() * 28 - 14)));
            const targetY = Math.max(66, Math.min(86, 70 + Math.random() * 16));
            next[cat.id] = {
              x: targetX,
              y: targetY,
              facing: targetX >= cur.x ? 'right' : 'left',
            };
          }
        }
        return next;
      });
    }, 3200);
    return () => clearInterval(interval);
  }, [state.activeCamperCatIds.join(',')]);

  const handleClickCat = (catId: string) => {
    const pos = positions[catId] || { x: 50, y: 75 };
    setHappyCatId(catId);
    setTimeout(() => setHappyCatId((cur) => (cur === catId ? null : cur)), 950);

    const pid = Date.now() + Math.random();
    setParticles((prev) => [
      ...prev.slice(-8),
      { id: pid, x: pos.x, y: pos.y - 18, text: '💖 +3🪙' },
    ]);
    setTimeout(() => setParticles((prev) => prev.filter((p) => p.id !== pid)), 1100);
    onPetCat(catId);
  };

  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[30px] border-4 border-[#EAD1B8] bg-[#FDF1E4] shadow-xl select-none">
      {/* Camper Van Ceiling & Fairy Lights */}
      <div className="absolute inset-x-0 top-0 z-10 flex h-8 items-center justify-around bg-[#E7C6A5] border-b-2 border-[#D4AA82] px-6">
        {Array.from({ length: 10 }).map((_, i) => (
          <span
            key={i}
            className="h-2.5 w-2.5 rounded-full bg-amber-200 shadow-[0_0_8px_rgba(253,224,71,0.95)]"
          />
        ))}
      </div>

      {/* Panoramic Camper Window showing Current World City */}
      <div className="absolute left-[5%] right-[5%] top-[11%] h-[46%] overflow-hidden rounded-3xl border-[6px] border-[#D8B088] shadow-inner">
        <CityLandmarkBackdrop cityId={state.currentCityId} />

        {/* City Location Tag inside Window */}
        <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 text-xs font-black text-[#433329] shadow-sm backdrop-blur-xs">
          <span>{city.flag}</span>
          <span>
            {city.name}, {city.country}
          </span>
        </div>
      </div>

      {/* Camper Interior Wooden Floor */}
      <div className="absolute inset-x-0 bottom-0 h-[43%] border-t-4 border-[#DFB995] bg-gradient-to-b from-[#F4D8BA] to-[#E9C49F]">
        {/* Cozy Rug */}
        <div className="absolute left-1/2 bottom-[14%] h-[42%] w-[56%] -translate-x-1/2 rounded-[999px] border-4 border-dashed border-[#F7C5CC] bg-[#FFF2F2]/75" />

        {/* Upgraded Camper Level 2+ Cozy Hammock / Bed */}
        {state.camperLevel >= 2 && (
          <div className="absolute left-[7%] bottom-[52%] h-8 w-24 rounded-full border-2 border-[#D4A373] bg-[#FFF8F0] shadow-xs" />
        )}
        {state.camperLevel >= 3 && (
          <div className="absolute right-[7%] bottom-[52%] flex flex-col items-center">
            <div className="h-3 w-16 rounded-full bg-[#D9A77A] border border-[#B98254]" />
            <div className="h-7 w-3 bg-[#E7C6A5]" />
            <div className="h-3 w-20 rounded-full bg-[#C89263]" />
          </div>
        )}
      </div>

      {/* Roaming Collected Cats inside Camper Van */}
      {visibleCats.map((cat) => {
        const pos = positions[cat.id] || { x: 50, y: 76, facing: 'right' };
        const isHappy = happyCatId === cat.id;
        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => handleClickCat(cat.id)}
            style={{
              left: `${pos.x}%`,
              top: `${pos.y}%`,
              transform: 'translate(-50%, -68%)',
              transition: 'left 1300ms ease-in-out, top 1300ms ease-in-out',
            }}
            className="group absolute z-20 cursor-pointer focus:outline-none"
            title={`${cat.name} (${cat.title}) — 클릭해서 쓰다듬기`}
          >
            <div className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-extrabold text-[#5A4235] opacity-0 shadow-xs transition group-hover:opacity-100">
              {cat.name} · {cat.coinsPerMin}🪙/분
            </div>
            <WorldCatSvg
              cat={cat}
              size={visibleCats.length > 6 ? 88 : 104}
              happy={isHappy}
              facing={pos.facing}
            />
          </button>
        );
      })}

      {/* Floating Hearts & Coins */}
      {particles.map((p) => (
        <div
          key={p.id}
          style={{ left: `${p.x}%`, top: `${p.y}%` }}
          className="animate-float-up pointer-events-none absolute z-30 whitespace-nowrap text-sm font-black text-rose-500 drop-shadow-xs"
        >
          {p.text}
        </div>
      ))}

      {/* Bottom Helper Caption */}
      <div className="pointer-events-none absolute bottom-2.5 left-4 rounded-full bg-white/75 px-3 py-1 text-[11px] font-bold text-[#6E5343] backdrop-blur-xs">
        🚐 캠핑카 식구 {visibleCats.length}마리 탑승 중 · 냥이를 클릭하면 쓰다듬고 +3🪙!
      </div>
    </div>
  );
}
