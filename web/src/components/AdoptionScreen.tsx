import { useState } from 'react';
import { Sparkles, Shuffle, Heart } from 'lucide-react';
import { BREEDS } from '../lib/catEngine';
import type { CatBreed } from '../types/cat';
import { CatAvatar } from './CatAvatar';
import { playMeow } from '../lib/sound';

interface AdoptionScreenProps {
  onAdopt: (name: string, breed: CatBreed) => void;
}

const SAMPLE_NAMES = ['모찌', '치즈', '두부', '라떼', '보리', '까미', '콩이', '호두', '망고', '나비'];

export function AdoptionScreen({ onAdopt }: AdoptionScreenProps) {
  const [selectedBreed, setSelectedBreed] = useState<CatBreed>('cheese');
  const [name, setName] = useState('모찌');

  const breedList = Object.values(BREEDS);

  const handleRandomName = () => {
    const next = SAMPLE_NAMES[Math.floor(Math.random() * SAMPLE_NAMES.length)];
    setName(next);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    playMeow();
    onAdopt(name.trim() || '모찌', selectedBreed);
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-4xl flex-col items-center justify-center px-4 py-10">
      <div className="mb-6 text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-300 px-3.5 py-1 text-xs font-bold text-amber-800">
          <Sparkles className="h-3.5 w-3.5" />
          NYANG-ROOM · 코지 고양이 입양소
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-[#4A3B32] tracking-tight">
          나만의 아기냥을 입양해 보세요 🐾
        </h1>
        <p className="text-sm text-[#846A5A]">
          어떻게 쓰다듬고 놀아주느냐에 따라 개냥이·도도냥·먹보냥·장난꾸러기로 성격이 진화해요!
        </p>
      </div>

      <form onSubmit={handleSubmit} className="cozy-card w-full rounded-[32px] p-6 sm:p-8 space-y-7">
        {/* Live Preview Stage */}
        <div className="flex flex-col items-center justify-center rounded-3xl bg-gradient-to-b from-[#FFF4E4] to-[#FDEBD4] border border-[#F3DFCE] py-6 px-4">
          <CatAvatar
            breed={selectedBreed}
            stage="kitten"
            pose="happy"
            accessory="bellCollar"
            size={165}
          />
          <div className="mt-2 text-center">
            <span className="inline-block rounded-full bg-white/90 px-4 py-1 text-sm font-extrabold text-[#5A4437] shadow-sm border border-[#F2DEC9]">
              {BREEDS[selectedBreed].name} · “{name.trim() || '모찌'}”
            </span>
            <p className="mt-1.5 text-xs text-[#8D7160]">{BREEDS[selectedBreed].tagline}</p>
          </div>
        </div>

        {/* Breed Picker */}
        <div>
          <label className="mb-2.5 block text-xs font-bold uppercase tracking-wider text-[#8C705F]">
            1. 고양이 품종 선택
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {breedList.map((b) => {
              const active = selectedBreed === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setSelectedBreed(b.id);
                    playMeow();
                  }}
                  className={`flex flex-col items-center gap-2 rounded-2xl p-3 border-2 transition cursor-pointer ${
                    active
                      ? 'border-amber-400 bg-amber-50/90 shadow-md scale-[1.02]'
                      : 'border-[#F2E2D4] bg-white/70 hover:border-amber-200'
                  }`}
                >
                  <CatAvatar breed={b.id} stage="kitten" pose="idle" accessory={null} size={74} />
                  <span className="text-sm font-extrabold text-[#4A3B32]">{b.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Name Input + Adopt CTA */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
          <div className="flex-1">
            <label
              htmlFor="cat-name"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#8C705F]"
            >
              2. 고양이 이름 짓기
            </label>
            <div className="flex gap-2">
              <input
                id="cat-name"
                type="text"
                maxLength={10}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="예: 모찌, 치즈, 두부"
                className="w-full rounded-2xl border-2 border-[#EEDACA] bg-white px-4 py-3 text-base font-bold text-[#4A3B32] outline-none focus:border-amber-400"
              />
              <button
                type="button"
                onClick={handleRandomName}
                title="랜덤 이름"
                className="flex items-center justify-center rounded-2xl border-2 border-[#EEDACA] bg-[#FFF8F0] px-4 text-[#7C5F4E] transition hover:bg-amber-100 cursor-pointer"
              >
                <Shuffle className="h-4 w-4" />
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 px-8 py-3.5 text-base font-black text-white shadow-[0_8px_20px_rgba(245,158,11,0.32)] transition hover:brightness-105 cursor-pointer"
          >
            <Heart className="h-5 w-5 fill-white" />
            이 아이로 입양하기
          </button>
        </div>
      </form>
    </div>
  );
}
