import { useEffect, useRef, useState } from 'react';
import { X, Trophy, Play, Sparkles } from 'lucide-react';
import type { CatState } from '../types/cat';
import { CatAvatar } from './CatAvatar';
import { playChime, playMeow, playNom } from '../lib/sound';

interface FishCatchGameProps {
  cat: CatState;
  onClose: () => void;
  onFinish: (score: number, coinsEarned: number, xpEarned: number) => void;
}

type TargetKind = 'fish' | 'churu' | 'cucumber';

interface FallingTarget {
  id: number;
  kind: TargetKind;
  x: number; // %
  y: number; // %
  speed: number;
}

const KIND_META: Record<TargetKind, { emoji: string; points: number; label: string }> = {
  fish: { emoji: '🐟', points: 1, label: '+1' },
  churu: { emoji: '🍤', points: 3, label: '+3 황금간식!' },
  cucumber: { emoji: '🥒', points: -2, label: '-2 으악 오이!' },
};

export function FishCatchGame({ cat, onClose, onFinish }: FishCatchGameProps) {
  const [phase, setPhase] = useState<'ready' | 'playing' | 'done'>('ready');
  const [timeLeft, setTimeLeft] = useState(15);
  const [score, setScore] = useState(0);
  const [targets, setTargets] = useState<FallingTarget[]>([]);
  const [popups, setPopups] = useState<{ id: number; x: number; y: number; text: string; bad?: boolean }[]>([]);
  const [catX, setCatX] = useState(50);
  const scoreRef = useRef(0);

  const startGame = () => {
    scoreRef.current = 0;
    setScore(0);
    setTimeLeft(15);
    setTargets([]);
    setPhase('playing');
    playMeow();
  };

  // Countdown timer
  useEffect(() => {
    if (phase !== 'playing') return;
    if (timeLeft <= 0) {
      setPhase('done');
      playChime();
      const finalScore = Math.max(0, scoreRef.current);
      const coinsEarned = Math.max(8, finalScore * 2);
      const xpEarned = Math.max(12, finalScore * 2 + 8);
      onFinish(finalScore, coinsEarned, xpEarned);
      return;
    }
    const t = setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, timeLeft, onFinish]);

  // Spawn & animate targets
  useEffect(() => {
    if (phase !== 'playing') return;

    const spawner = setInterval(() => {
      const r = Math.random();
      const kind: TargetKind = r < 0.18 ? 'churu' : r < 0.38 ? 'cucumber' : 'fish';
      const item: FallingTarget = {
        id: Date.now() + Math.random(),
        kind,
        x: 10 + Math.random() * 80,
        y: -8,
        speed: kind === 'churu' ? 3.2 : 2.1 + Math.random() * 1.4,
      };
      setTargets((prev) => [...prev.slice(-14), item]);
    }, 460);

    const ticker = setInterval(() => {
      setTargets((prev) =>
        prev
          .map((t) => ({ ...t, y: t.y + t.speed }))
          .filter((t) => t.y < 104),
      );
    }, 55);

    return () => {
      clearInterval(spawner);
      clearInterval(ticker);
    };
  }, [phase]);

  const handleCatch = (target: FallingTarget) => {
    if (phase !== 'playing') return;
    setTargets((prev) => prev.filter((t) => t.id !== target.id));
    setCatX(Math.max(14, Math.min(86, target.x)));

    const meta = KIND_META[target.kind];
    const nextScore = Math.max(0, scoreRef.current + meta.points);
    scoreRef.current = nextScore;
    setScore(nextScore);

    if (target.kind === 'churu') playChime();
    else if (target.kind === 'fish') playNom();
    else playMeow();

    const pid = Date.now() + Math.random();
    setPopups((prev) => [
      ...prev.slice(-6),
      { id: pid, x: target.x, y: target.y, text: meta.label, bad: target.kind === 'cucumber' },
    ]);
    setTimeout(() => setPopups((prev) => prev.filter((p) => p.id !== pid)), 850);
  };

  const finalCoins = Math.max(8, score * 2);
  const finalXp = Math.max(12, score * 2 + 8);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A2B22]/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl overflow-hidden rounded-[32px] border-2 border-[#F1DAC5] bg-[#FFFBF6] p-5 shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-[#4A3B32]">🐟 간식 캐치 미니게임</h2>
            <p className="text-xs text-[#8D7160]">
              🐟 생선(+1) · 🍤 황금새우(+3)는 클릭하고, 🥒 오이(-2)는 피하세요!
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-[#8D7160] hover:bg-amber-100/70 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* HUD */}
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-2xl border border-[#F2DFCE] bg-white py-2">
            <div className="text-[10px] font-bold text-[#947663]">남은 시간</div>
            <div className="text-xl font-black font-mono text-rose-500">{timeLeft}s</div>
          </div>
          <div className="rounded-2xl border border-[#F2DFCE] bg-white py-2">
            <div className="text-[10px] font-bold text-[#947663]">현재 점수</div>
            <div className="text-xl font-black font-mono text-amber-600">{score}</div>
          </div>
          <div className="rounded-2xl border border-[#F2DFCE] bg-white py-2">
            <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-[#947663]">
              <Trophy className="h-3 w-3 text-amber-500" /> 최고 기록
            </div>
            <div className="text-xl font-black font-mono text-[#4A3B32]">
              {Math.max(cat.minigameBestScore, score)}
            </div>
          </div>
        </div>

        {/* Arena */}
        <div className="relative h-[340px] w-full overflow-hidden rounded-3xl border-2 border-[#F1DAC5] bg-gradient-to-b from-[#E0F2FE] via-[#FFF6E8] to-[#F5D7B8] select-none">
          {phase === 'ready' && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-[#FFFBF6]/75 backdrop-blur-[2px] p-6 text-center">
              <CatAvatar
                breed={cat.breed}
                stage={cat.stage}
                pose="chase"
                accessory={cat.equippedAccessory}
                size={120}
              />
              <div>
                <p className="text-base font-black text-[#4A3B32]">
                  {cat.name}가 간식 사냥을 기다리고 있어요!
                </p>
                <p className="mt-1 text-xs text-[#8D7160]">
                  15초 동안 떨어지는 간식을 클릭해서 츄르 코인을 왕창 벌어보세요.
                </p>
              </div>
              <button
                type="button"
                onClick={startGame}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 px-7 py-3 text-sm font-black text-white shadow-md hover:brightness-105 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-white" />
                게임 시작!
              </button>
            </div>
          )}

          {phase === 'done' && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3.5 bg-[#FFFBF6]/90 backdrop-blur-xs p-6 text-center">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-300 px-3.5 py-1 text-xs font-extrabold text-amber-900">
                <Sparkles className="h-3.5 w-3.5" /> 사냥 완료!
              </div>
              <div className="text-4xl font-black font-mono text-amber-600">{score}점</div>
              <p className="text-sm font-bold text-[#5A4235]">
                보상 지급 완료: <span className="text-amber-600">+{finalCoins} 🪙</span> ·{' '}
                <span className="text-emerald-600">+{finalXp} EXP</span>
              </p>
              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={startGame}
                  className="rounded-2xl bg-amber-400 px-5 py-2.5 text-sm font-black text-white hover:bg-amber-500 cursor-pointer"
                >
                  한 판 더 하기
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-2xl border border-[#E8D2BD] bg-white px-5 py-2.5 text-sm font-bold text-[#6E5343] hover:bg-amber-50 cursor-pointer"
                >
                  방으로 돌아가기
                </button>
              </div>
            </div>
          )}

          {/* Falling Targets */}
          {targets.map((t) => (
            <button
              key={t.id}
              type="button"
              onPointerDown={() => handleCatch(t)}
              style={{ left: `${t.x}%`, top: `${t.y}%` }}
              className="absolute z-10 -translate-x-1/2 -translate-y-1/2 text-4xl transition-transform hover:scale-125 active:scale-90 cursor-pointer"
            >
              {KIND_META[t.kind].emoji}
            </button>
          ))}

          {/* Score Popups */}
          {popups.map((p) => (
            <div
              key={p.id}
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
              className={`animate-float-up pointer-events-none absolute z-20 whitespace-nowrap text-sm font-black ${
                p.bad ? 'text-rose-600' : 'text-amber-600'
              }`}
            >
              {p.text}
            </div>
          ))}

          {/* Cat hopping along bottom */}
          <div
            style={{
              left: `${catX}%`,
              bottom: '4px',
              transform: 'translateX(-50%)',
              transition: 'left 220ms ease-out',
            }}
            className="pointer-events-none absolute z-10"
          >
            <CatAvatar
              breed={cat.breed}
              stage={cat.stage}
              pose={phase === 'playing' ? 'chase' : 'happy'}
              accessory={cat.equippedAccessory}
              size={94}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
