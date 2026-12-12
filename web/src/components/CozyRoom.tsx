import { useEffect, useRef, useState } from 'react';
import type { CatPose, CatState } from '../types/cat';
import { CatAvatar } from './CatAvatar';

interface FloatingParticle {
  id: number;
  x: number;
  y: number;
  text: string;
}

interface CozyRoomProps {
  cat: CatState;
  pose: CatPose;
  bubbleText: string | null;
  laserMode: boolean;
  onPetCat: () => void;
  onLaserCatch: () => void;
  onPoseChange: (pose: CatPose) => void;
}

export function CozyRoom({
  cat,
  pose,
  bubbleText,
  laserMode,
  onPetCat,
  onLaserCatch,
  onPoseChange,
}: CozyRoomProps) {
  const roomRef = useRef<HTMLDivElement | null>(null);
  const [catPos, setCatPos] = useState({ x: 50, y: 74 }); // percentages inside room
  const [facing, setFacing] = useState<'left' | 'right'>('right');
  const [laserPos, setLaserPos] = useState<{ x: number; y: number } | null>(null);
  const [particles, setParticles] = useState<FloatingParticle[]>([]);
  const lastPetRef = useRef<number>(0);
  const lastCatchRef = useRef<number>(0);

  const spawnParticle = (x: number, y: number, text: string) => {
    const id = Date.now() + Math.random();
    setParticles((prev) => [...prev.slice(-10), { id, x, y, text }]);
    setTimeout(() => {
      setParticles((prev) => prev.filter((p) => p.id !== id));
    }, 1150);
  };

  // Autonomous cozy wandering / loafing / grooming when not sleeping or chasing laser
  useEffect(() => {
    if (cat.isSleeping || laserMode) return;
    const interval = setInterval(() => {
      if (pose === 'eat' || pose === 'happy') return;
      const roll = Math.random();
      if (roll < 0.42) {
        const nextX = 20 + Math.random() * 60;
        const nextY = 66 + Math.random() * 17;
        setCatPos((prev) => {
          setFacing(nextX >= prev.x ? 'right' : 'left');
          return { x: nextX, y: nextY };
        });
        onPoseChange('walk');
        setTimeout(() => onPoseChange('idle'), 1100);
      } else if (roll < 0.72) {
        onPoseChange('loaf');
      } else {
        onPoseChange('groom');
        setTimeout(() => onPoseChange('idle'), 2000);
      }
    }, 4500);
    return () => clearInterval(interval);
  }, [cat.isSleeping, laserMode, pose, onPoseChange]);

  // Laser chase movement
  useEffect(() => {
    if (!laserMode || !laserPos || cat.isSleeping) return;
    const timer = setInterval(() => {
      setCatPos((prev) => {
        const targetX = Math.max(12, Math.min(88, laserPos.x));
        const targetY = Math.max(54, Math.min(86, laserPos.y));
        const dx = targetX - prev.x;
        const dy = targetY - prev.y;
        const dist = Math.hypot(dx, dy);

        setFacing(dx >= 0 ? 'right' : 'left');

        if (dist < 6) {
          const now = Date.now();
          if (now - lastCatchRef.current > 1800) {
            lastCatchRef.current = now;
            spawnParticle(targetX, targetY - 12, '🔴 잡았다냥! +5🪙');
            onLaserCatch();
          }
          return prev;
        }
        return {
          x: prev.x + dx * 0.22,
          y: prev.y + dy * 0.22,
        };
      });
    }, 55);
    return () => clearInterval(timer);
  }, [laserMode, laserPos, cat.isSleeping, onLaserCatch]);

  const handleRoomPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!laserMode || !roomRef.current) return;
    const rect = roomRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setLaserPos({ x, y });
  };

  const handlePetInteraction = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (laserMode) return;
    const now = Date.now();
    if (now - lastPetRef.current < 480) return;
    lastPetRef.current = now;

    spawnParticle(
      catPos.x + (Math.random() * 10 - 5),
      catPos.y - 22,
      cat.isSleeping ? '💤 그르릉...' : Math.random() > 0.4 ? '💖' : '✨ 그르릉',
    );
    onPetCat();
  };

  const hasItem = (id: string) => cat.equippedRoomItems.includes(id);

  return (
    <div
      ref={roomRef}
      onPointerMove={handleRoomPointerMove}
      onPointerLeave={() => setLaserPos(null)}
      className={`relative aspect-[16/10] w-full overflow-hidden rounded-[28px] border-2 transition-colors duration-700 select-none ${
        cat.isSleeping
          ? 'border-[#334155] bg-gradient-to-b from-[#1E293B] via-[#283548] to-[#312E42]'
          : 'border-[#F1DAC5] bg-gradient-to-b from-[#FFF6E8] via-[#FFEEDB] to-[#F7DEC5]'
      } ${laserMode ? 'cursor-none' : 'cursor-default'}`}
    >
      {/* Wall Trim & Floor */}
      <div
        className={`absolute inset-x-0 bottom-0 h-[40%] border-t-4 transition-colors duration-700 ${
          cat.isSleeping
            ? 'bg-[#2A2438] border-[#3F3654]'
            : 'bg-[#F0CFAF] border-[#E5BC96]'
        }`}
      />

      {/* Cozy Sunlit / Starry Window */}
      <div
        className={`absolute left-[10%] top-[10%] h-[36%] w-[26%] overflow-hidden rounded-2xl border-4 transition-colors duration-700 ${
          cat.isSleeping
            ? 'border-[#475569] bg-gradient-to-b from-[#0F172A] to-[#1E293B]'
            : 'border-[#FFF9F2] bg-gradient-to-b from-[#BAE6FD] to-[#E0F2FE]'
        }`}
      >
        {cat.isSleeping ? (
          <>
            <div className="absolute right-4 top-3 h-7 w-7 rounded-full bg-amber-200 shadow-[0_0_18px_rgba(253,230,138,0.8)]" />
            <div className="absolute left-5 top-5 h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
            <div className="absolute left-12 top-10 h-1 w-1 rounded-full bg-amber-100" />
            <div className="absolute right-12 bottom-6 h-1.5 w-1.5 rounded-full bg-white/80" />
          </>
        ) : (
          <>
            <div className="absolute right-4 top-3 h-8 w-8 rounded-full bg-amber-300 shadow-[0_0_24px_rgba(252,211,77,0.9)]" />
            <div className="absolute left-3 bottom-3 h-5 w-14 rounded-full bg-white/80" />
            <div className="absolute right-6 bottom-5 h-4 w-10 rounded-full bg-white/70" />
          </>
        )}
        {/* Window mullions */}
        <div
          className={`absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 ${
            cat.isSleeping ? 'bg-[#475569]' : 'bg-[#FFF9F2]'
          }`}
        />
        <div
          className={`absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 ${
            cat.isSleeping ? 'bg-[#475569]' : 'bg-[#FFF9F2]'
          }`}
        />
      </div>

      {/* Sunbeam diagonal glow in daytime */}
      {!cat.isSleeping && (
        <div
          className="pointer-events-none absolute left-[12%] top-[44%] h-[48%] w-[36%] opacity-35"
          style={{
            background: 'linear-gradient(135deg, rgba(255,251,235,0.9), rgba(255,251,235,0))',
            clipPath: 'polygon(0 0, 75% 0, 100% 100%, 20% 100%)',
          }}
        />
      )}

      {/* Equipped Furniture: Pastel Rug */}
      {hasItem('rug') && (
        <div
          className="pointer-events-none absolute left-1/2 bottom-[10%] h-[22%] w-[52%] -translate-x-1/2 rounded-[999px] border-4 border-dashed border-[#F9C6C9]/80"
          style={{
            background: cat.isSleeping
              ? 'rgba(244, 114, 182, 0.16)'
              : 'rgba(255, 228, 230, 0.78)',
          }}
        />
      )}

      {/* Equipped Furniture: Wooden Cat Tree */}
      {hasItem('catTree') && (
        <div className="pointer-events-none absolute right-[8%] bottom-[26%] flex flex-col items-center">
          <div className="h-3.5 w-20 rounded-full bg-[#D9A77A] border-2 border-[#B98254]" />
          <div className="h-12 w-3.5 bg-[#E7C6A5] border-x border-[#C49A71]" />
          <div className="h-3.5 w-24 rounded-full bg-[#D9A77A] border-2 border-[#B98254]" />
          <div className="h-14 w-4 bg-[#E7C6A5] border-x border-[#C49A71]" />
          <div className="h-4 w-28 rounded-xl bg-[#C89263] border-2 border-[#A67144]" />
        </div>
      )}

      {/* Equipped Furniture: Cat Grass Plant */}
      {hasItem('plant') && (
        <div className="pointer-events-none absolute left-[8%] bottom-[28%] flex flex-col items-center">
          <div className="text-3xl leading-none -mb-1">🌿</div>
          <div className="h-8 w-10 rounded-b-xl rounded-t-sm bg-[#E08E6D] border-2 border-[#BE6C4C]" />
        </div>
      )}

      {/* Equipped Furniture: Cozy Cushion */}
      {hasItem('cushion') && (
        <div
          className={`pointer-events-none absolute left-[24%] bottom-[14%] h-9 w-24 rounded-full border-2 shadow-sm ${
            cat.isSleeping
              ? 'bg-[#4C3F6E] border-[#6D5B97]'
              : 'bg-[#FFF5EB] border-[#F0C8A8]'
          }`}
        />
      )}

      {/* Food Bowl */}
      <div className="pointer-events-none absolute right-[20%] bottom-[11%] flex flex-col items-center">
        <div className="text-xs -mb-1">{cat.stats.hunger > 45 ? '🐟' : ''}</div>
        <div className="h-5 w-14 rounded-b-2xl rounded-t-md bg-amber-300 border-2 border-amber-500 shadow-sm" />
      </div>

      {/* Mode Banner */}
      <div className="pointer-events-none absolute right-4 top-4 flex items-center gap-2">
        {laserMode && (
          <span className="rounded-full bg-rose-500 px-3 py-1 text-xs font-extrabold text-white shadow-md animate-pulse">
            🔴 레이저 포인터 ON · 방 안에서 커서를 움직여 보세요!
          </span>
        )}
        {cat.isSleeping && (
          <span className="rounded-full bg-indigo-950/80 border border-indigo-400/40 px-3 py-1 text-xs font-bold text-indigo-200">
            🌙 수면 중 (에너지 회복 중)
          </span>
        )}
      </div>

      {/* Interactive Cat Entity */}
      <div
        onPointerDown={handlePetInteraction}
        onPointerMove={(e) => {
          if (e.buttons === 1) handlePetInteraction(e);
        }}
        style={{
          left: `${catPos.x}%`,
          top: `${catPos.y}%`,
          transform: 'translate(-50%, -68%)',
          transition: laserMode ? 'left 60ms linear, top 60ms linear' : 'left 950ms ease-in-out, top 950ms ease-in-out',
        }}
        className={`absolute z-10 ${laserMode ? '' : 'cursor-grab active:cursor-grabbing'}`}
        title="클릭하거나 드래그해서 쓰다듬어 주세요!"
      >
        {/* Speech Bubble */}
        {bubbleText && (
          <div className="pointer-events-none absolute -top-11 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-2xl border-2 border-[#F0D6BE] bg-white/95 px-3.5 py-1.5 text-xs font-extrabold text-[#4A3B32] shadow-md">
            {bubbleText}
          </div>
        )}

        <CatAvatar
          breed={cat.breed}
          stage={cat.stage}
          pose={cat.isSleeping ? 'sleep' : laserMode ? 'chase' : pose}
          accessory={cat.equippedAccessory}
          facing={facing}
          size={148}
        />
      </div>

      {/* Laser Red Dot */}
      {laserMode && laserPos && (
        <div
          style={{ left: `${laserPos.x}%`, top: `${laserPos.y}%` }}
          className="pointer-events-none absolute z-20 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-500 shadow-[0_0_16px_6px_rgba(244,63,94,0.85)]"
        />
      )}

      {/* Floating Hearts / Particles */}
      {particles.map((p) => (
        <div
          key={p.id}
          style={{ left: `${p.x}%`, top: `${p.y}%` }}
          className="animate-float-up pointer-events-none absolute z-30 whitespace-nowrap text-sm font-black text-rose-500 drop-shadow-sm"
        >
          {p.text}
        </div>
      ))}

      {/* Subtle Bottom Hint */}
      <div className="pointer-events-none absolute left-4 bottom-3 rounded-full bg-black/10 px-3 py-1 text-[11px] font-semibold text-[#5C4538]/80 backdrop-blur-xs">
        {cat.isSleeping
          ? '불을 켜면 냥이가 깨어나요'
          : laserMode
            ? '빨간 점을 움직이면 냥이가 우다다 쫓아와요!'
            : '냥이를 클릭하거나 문질러서 쓰다듬어 보세요 💕'}
      </div>
    </div>
  );
}
