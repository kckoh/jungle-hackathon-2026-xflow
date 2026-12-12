import { useState } from 'react';
import { Heart, Sparkles, X, Hand } from 'lucide-react';
import { CITY_MAP, RARITY_META } from '../data/worldData';
import type { WorldCatDef } from '../types/world';
import { CityLandmarkBackdrop } from './CityLandmarkBackdrop';
import { WorldCatSvg } from './WorldCatSvg';
import { playCoin, playFanfare, playMeow } from '../lib/sound';

interface EncounterModalProps {
  cat: WorldCatDef;
  alreadyCollected: boolean;
  localSnackCount: number;
  onUseLocalSnack: () => void;
  onSuccess: (cat: WorldCatDef, alreadyCollected: boolean) => void;
  onClose: () => void;
}

export function EncounterModal({
  cat,
  alreadyCollected,
  localSnackCount,
  onUseLocalSnack,
  onSuccess,
  onClose,
}: EncounterModalProps) {
  const city = CITY_MAP[cat.cityId];
  const rarity = RARITY_META[cat.rarity];

  const [bond, setBond] = useState(15);
  const [turnsLeft, setTurnsLeft] = useState(4);
  const [status, setStatus] = useState<'active' | 'recruited' | 'fled'>('active');
  const [reaction, setReaction] = useState(
    `${city.name} 골목에서 ${cat.title} '${cat.name}'을(를) 발견했어요!`,
  );
  const [happyFlash, setHappyFlash] = useState(false);

  const applyBondChange = (delta: number, nextMessage: string) => {
    const nextBond = Math.min(100, bond + delta);
    const nextTurns = turnsLeft - 1;
    setBond(nextBond);
    setTurnsLeft(nextTurns);
    setReaction(nextMessage);
    setHappyFlash(delta >= 20);
    setTimeout(() => setHappyFlash(false), 750);

    if (nextBond >= 100) {
      setStatus('recruited');
      playFanfare();
      onSuccess(cat, alreadyCollected);
    } else if (nextTurns <= 0) {
      setStatus('fled');
      playMeow();
    }
  };

  const handleGiveSnack = () => {
    if (status !== 'active' || localSnackCount <= 0) return;
    onUseLocalSnack();
    playCoin();
    const boost = cat.bondResistance === 3 ? 46 : cat.bondResistance === 2 ? 56 : 68;
    applyBondChange(
      boost,
      `${city.snack.emoji} ${city.snack.name} 냄새에 눈이 초롱초롱해졌어요! (+${boost}% 호감도)`,
    );
  };

  const handleGentlePet = () => {
    if (status !== 'active') return;
    playMeow();
    const base = cat.bondResistance === 3 ? 22 : cat.bondResistance === 2 ? 28 : 36;
    const bonus = Math.floor(Math.random() * 10);
    const boost = base + bonus;
    applyBondChange(boost, `살살 턱 밑을 긁어주니 그르릉거려요~ (+${boost}% 호감도)`);
  };

  const handlePlayCall = () => {
    if (status !== 'active') return;
    playMeow();
    const lucky = Math.random() > 0.32;
    const boost = lucky ? 38 : 12;
    applyBondChange(
      boost,
      lucky
        ? `“냐옹~” 소리에 호기심을 갖고 성큼 다가왔어요! (+${boost}% 호감도)`
        : `살짝 경계하며 귀만 쫑긋했어요... (+${boost}% 호감도)`,
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A2B22]/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-[32px] border-2 border-[#F1DAC5] bg-[#FFFBF6] shadow-2xl">
        {/* Scenic Encounter Viewport */}
        <div className="relative h-56 w-full overflow-hidden">
          <CityLandmarkBackdrop cityId={cat.cityId} />

          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 z-20 rounded-full bg-white/85 p-1.5 text-[#5A4235] shadow-sm hover:bg-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="absolute left-3 top-3 z-10 flex items-center gap-1.5">
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-black ${rarity.badgeClass}`}>
              {rarity.stars} {rarity.label}
            </span>
            {alreadyCollected && (
              <span className="rounded-full bg-emerald-500 px-2.5 py-0.5 text-[11px] font-black text-white">
                이미 영입됨 (보너스 코인!)
              </span>
            )}
          </div>

          <div className="absolute bottom-2 left-1/2 -translate-x-1/2">
            <WorldCatSvg cat={cat} size={138} happy={happyFlash || status === 'recruited'} />
          </div>
        </div>

        {/* Encounter Controls */}
        <div className="p-5 space-y-4">
          <div className="text-center">
            <h3 className="text-xl font-black text-[#433329]">
              {cat.name} <span className="text-sm font-bold text-[#8D7160]">· {cat.title}</span>
            </h3>
            <p className="mt-1 text-xs text-[#8D7160]">{cat.bio}</p>
          </div>

          {/* Bond Progress */}
          <div className="rounded-2xl border border-[#F2DFCE] bg-white p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="flex items-center gap-1 text-rose-500">
                <Heart className="h-3.5 w-3.5 fill-rose-500" /> 호감도 {bond}%
              </span>
              <span className="text-[#8D7160]">남은 기회 {turnsLeft}회</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-[#F5E7DA]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-400 to-amber-400 transition-all duration-300"
                style={{ width: `${bond}%` }}
              />
            </div>
            <p className="text-xs font-bold text-[#5A4235] pt-0.5">{reaction}</p>
          </div>

          {status === 'active' && (
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                disabled={localSnackCount <= 0}
                onClick={handleGiveSnack}
                className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 px-4 py-3 text-sm font-black text-white shadow-sm transition hover:brightness-105 disabled:opacity-45 cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <span className="text-lg">{city.snack.emoji}</span>
                  {city.snack.name} 주기 (호감도 대폭 UP!)
                </span>
                <span className="rounded-full bg-black/15 px-2.5 py-0.5 text-xs">
                  보유 {localSnackCount}개
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleGentlePet}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border-2 border-[#F0D8C2] bg-white py-2.5 text-xs font-extrabold text-[#5A4235] transition hover:border-amber-400 hover:bg-amber-50 cursor-pointer"
                >
                  <Hand className="h-4 w-4 text-rose-500" />
                  살살 쓰다듬기
                </button>
                <button
                  type="button"
                  onClick={handlePlayCall}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border-2 border-[#F0D8C2] bg-white py-2.5 text-xs font-extrabold text-[#5A4235] transition hover:border-sky-400 hover:bg-sky-50 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4 text-sky-500" />
                  고양이 말 걸기
                </button>
              </div>
            </div>
          )}

          {status === 'recruited' && (
            <div className="space-y-3 text-center">
              <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-3.5 text-sm font-extrabold text-emerald-800">
                “{cat.catchPhrase}”
                <div className="mt-1 text-xs font-bold text-emerald-600">
                  {alreadyCollected
                    ? `반가운 재회! 우정 보너스 +${cat.coinsPerMin}🪙을 받았어요!`
                    : `🎉 ${cat.name}가 캠핑카 새 식구로 합류했어요! (+${cat.coinsPerMin}🪙/분)`}
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-2xl bg-emerald-500 py-3 text-sm font-black text-white hover:bg-emerald-600 cursor-pointer"
              >
                캠핑카로 돌아가기
              </button>
            </div>
          )}

          {status === 'fled' && (
            <div className="space-y-3 text-center">
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-900">
                아쉽지만 {cat.name}가 지붕 위로 폴짝 사라졌어요! 다음엔 현지 특산 간식({city.snack.name})을 챙겨 도전해 보세요.
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-2xl bg-[#433329] py-3 text-sm font-black text-white hover:opacity-90 cursor-pointer"
              >
                닫기
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
