import { X, CheckCircle2, Gift } from 'lucide-react';
import type { CatState } from '../types/cat';

export interface MissionDef {
  id: string;
  title: string;
  emoji: string;
  target: number;
  rewardCoins: number;
  rewardXp: number;
  getProgress: (cat: CatState) => number;
}

export const DAILY_MISSIONS: MissionDef[] = [
  {
    id: 'pet-5',
    title: '냥이 5번 쓰다듬어 주기',
    emoji: '💕',
    target: 5,
    rewardCoins: 25,
    rewardXp: 20,
    getProgress: (c) => c.careCounters.pets,
  },
  {
    id: 'play-2',
    title: '레이저 놀이로 2번 잡기',
    emoji: '🔴',
    target: 2,
    rewardCoins: 30,
    rewardXp: 25,
    getProgress: (c) => c.careCounters.plays,
  },
  {
    id: 'chat-2',
    title: '냥이와 2번 대화 나누기',
    emoji: '💬',
    target: 2,
    rewardCoins: 25,
    rewardXp: 20,
    getProgress: (c) => c.careCounters.chats,
  },
  {
    id: 'minigame-1',
    title: '간식 캐치 미니게임 1판 플레이',
    emoji: '🐟',
    target: 1,
    rewardCoins: 35,
    rewardXp: 30,
    getProgress: (c) => c.minigamePlays,
  },
];

interface MissionsModalProps {
  cat: CatState;
  onClose: () => void;
  onClaim: (mission: MissionDef) => void;
}

export function MissionsModal({ cat, onClose, onClaim }: MissionsModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A2B22]/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-[32px] border-2 border-[#F1DAC5] bg-[#FFFBF6] p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-[#F2DFCE] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-100 text-rose-500">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[#4A3B32]">오늘의 집사 미션</h2>
              <p className="text-xs text-[#8D7160]">미션을 달성하고 츄르 코인과 경험치를 받아가세요!</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-[#8D7160] hover:bg-amber-100/70 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3">
          {DAILY_MISSIONS.map((m) => {
            const current = Math.min(m.target, m.getProgress(cat));
            const done = current >= m.target;
            const claimed = cat.claimedMissions.includes(m.id);
            const pct = Math.round((current / m.target) * 100);

            return (
              <div
                key={m.id}
                className={`rounded-2xl border-2 p-4 transition ${
                  claimed
                    ? 'border-emerald-200 bg-emerald-50/50'
                    : done
                      ? 'border-amber-400 bg-amber-50/70'
                      : 'border-[#F2E2D4] bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{m.emoji}</span>
                    <div>
                      <div className="text-sm font-extrabold text-[#4A3B32]">{m.title}</div>
                      <div className="text-xs font-semibold text-[#8D7160]">
                        보상: +{m.rewardCoins} 🪙 · +{m.rewardXp} EXP
                      </div>
                    </div>
                  </div>

                  {claimed ? (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-extrabold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> 수령 완료
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!done}
                      onClick={() => onClaim(m)}
                      className={`rounded-xl px-3.5 py-2 text-xs font-black transition cursor-pointer ${
                        done
                          ? 'bg-amber-400 text-white shadow-sm hover:bg-amber-500'
                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      {done ? '보상 받기' : `${current}/${m.target}`}
                    </button>
                  )}
                </div>

                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#F3E4D6]">
                  <div
                    className={`h-full rounded-full transition-all ${
                      claimed ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
