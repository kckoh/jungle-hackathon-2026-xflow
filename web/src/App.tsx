import { useCallback, useEffect, useState } from 'react';
import {
  Utensils,
  Fish,
  Sparkles,
  Moon,
  Sun,
  ShoppingBag,
  Volume2,
  VolumeX,
  RotateCcw,
  Coins,
  FastForward,
  Target,
  Gamepad2,
  Gift,
  Camera,
  Dices,
} from 'lucide-react';
import type { CatBreed, CatPose, CatState, ChatMessage, ShopItem } from './types/cat';
import {
  addRewardAndProgress,
  applyTimeDecay,
  clampStat,
  clearCatState,
  createInitialCat,
  loadCatState,
  PERSONALITY_INFO,
  saveCatState,
  STAGE_LABELS,
  xpForNextLevel,
} from './lib/catEngine';
import { isSoundMuted, playChime, playMeow, playNom, playPurr, setSoundMuted } from './lib/sound';
import { AdoptionScreen } from './components/AdoptionScreen';
import { CozyRoom } from './components/CozyRoom';
import { ChatPanel } from './components/ChatPanel';
import { ShopModal } from './components/ShopModal';
import { FishCatchGame } from './components/FishCatchGame';
import { DAILY_MISSIONS, MissionsModal, type MissionDef } from './components/MissionsModal';
import { downloadCatPolaroid } from './lib/polaroid';

const RANDOM_EVENTS = [
  {
    bubble: '택배 박스 최고다냥!! 📦',
    toast: '📦 택배 상자가 도착했어요! 냥이가 쏙 들어가서 행복도가 크게 올랐어요 (+15 행복, +8🪙)',
    pose: 'loaf' as CatPose,
    coins: 8,
    xp: 12,
    happiness: 15,
    energy: 4,
  },
  {
    bubble: '깍깍깍! 저기 비둘기다냥!! 🐦',
    toast: '🐦 창밖 비둘기를 보고 채터링 중! 사냥 본능이 깨어났어요 (+10 행복, +10🪙)',
    pose: 'chase' as CatPose,
    coins: 10,
    xp: 14,
    happiness: 10,
    energy: -4,
  },
  {
    bubble: '집사야 보은 선물이다냥! 🧦',
    toast: '🧦 냥이가 집사한테 양말 한 짝을 보은 선물로 물어왔어요! (+15🪙, +15 EXP)',
    pose: 'happy' as CatPose,
    coins: 15,
    xp: 15,
    happiness: 12,
    energy: 0,
  },
  {
    bubble: '완벽한 식빵 각도 완성이다냥 🍞',
    toast: '🍞 황금빛 햇살 아래 완벽한 식빵 굽기 성공! (+10 에너지, +8🪙)',
    pose: 'loaf' as CatPose,
    coins: 8,
    xp: 10,
    happiness: 10,
    energy: 10,
  },
  {
    bubble: '키보드 위에 앉아버렸다냥 ⌨️',
    toast: '⌨️ 집사 노트북 키보드 위를 점령했어요! (냥이 행복 +18, +12🪙)',
    pose: 'happy' as CatPose,
    coins: 12,
    xp: 14,
    happiness: 18,
    energy: -2,
  },
];

function StatBar({
  label,
  value,
  emoji,
  colorClass,
}: {
  label: string;
  value: number;
  emoji: string;
  colorClass: string;
}) {
  return (
    <div className="rounded-2xl border border-[#F3E1D1] bg-white/85 px-3.5 py-2.5">
      <div className="flex items-center justify-between text-xs font-bold text-[#6E5343]">
        <span>
          {emoji} {label}
        </span>
        <span className="font-mono">{Math.round(value)}%</span>
      </div>
      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#F5E7DA]">
        <div
          className={`h-full rounded-full transition-all duration-500 ${colorClass}`}
          style={{ width: `${Math.max(4, Math.min(100, value))}%` }}
        />
      </div>
    </div>
  );
}

export default function App() {
  const [cat, setCat] = useState<CatState | null>(() => loadCatState());
  const [pose, setPose] = useState<CatPose>('idle');
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const [laserMode, setLaserMode] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [gameOpen, setGameOpen] = useState(false);
  const [missionsOpen, setMissionsOpen] = useState(false);
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [sendingChat, setSendingChat] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      sender: 'cat',
      emoji: '🐾',
      text: '집사야 안녕! 나랑 같이 놀아주고 쓰다듬어 줘냥~ 💕',
      timestamp: Date.now(),
    },
  ]);

  const showBubble = useCallback((text: string, duration = 2600) => {
    setBubbleText(text);
    setTimeout(() => {
      setBubbleText((prev) => (prev === text ? null : prev));
    }, duration);
  }, []);

  const showToast = useCallback((text: string) => {
    setToast(text);
    setTimeout(() => {
      setToast((prev) => (prev === text ? null : prev));
    }, 3200);
  }, []);

  // Persist cat state to localStorage
  useEffect(() => {
    if (cat) saveCatState(cat);
  }, [cat]);

  // Gentle live tick every 10 seconds
  useEffect(() => {
    if (!cat) return;
    const timer = setInterval(() => {
      setCat((prev) => (prev ? applyTimeDecay(prev, 10) : prev));
    }, 10000);
    return () => clearInterval(timer);
  }, [Boolean(cat)]);

  const handleAdopt = (name: string, breed: CatBreed) => {
    const fresh = createInitialCat(name, breed);
    setCat(fresh);
    setMessages([
      {
        id: 'adopted',
        sender: 'cat',
        emoji: '🍼',
        text: `삐약! 내 이름은 ${fresh.name}다냥! 오늘부터 잘 부탁해 집사야~ 💛`,
        timestamp: Date.now(),
      },
    ]);
    showBubble(`안녕 집사야! ${fresh.name} 왔어냥! 🐾`, 3200);
  };

  const applyCareAction = useCallback(
    (
      updater: (c: CatState) => CatState,
      xpGain: number,
      coinGain: number,
      tempPose: CatPose,
      bubble: string,
    ) => {
      setCat((prev) => {
        if (!prev) return prev;
        const updated = updater(prev);
        const { nextCat, leveledUp, evolvedStage } = addRewardAndProgress(updated, xpGain, coinGain);

        if (evolvedStage) {
          playChime();
          const pLabel = PERSONALITY_INFO[nextCat.personality].label;
          showToast(
            `🎉 ${nextCat.name}가 [${STAGE_LABELS[evolvedStage].label}]로 성장하고 '${pLabel}' 성격이 개화했어요! (+25🪙)`,
          );
        } else if (leveledUp) {
          playChime();
          showToast(`✨ 레벨 업! Lv.${nextCat.level} 달성! 보너스 +25 츄르 코인 🪙`);
        }
        return nextCat;
      });

      setPose(tempPose);
      showBubble(bubble);
      if (tempPose !== 'sleep') {
        setTimeout(() => setPose((p) => (p === tempPose ? 'idle' : p)), 1500);
      }
    },
    [showBubble, showToast],
  );

  const handleFeed = (isChuru: boolean) => {
    if (!cat) return;
    if (cat.isSleeping) {
      showBubble('음냐... 자고 있어서 못 먹어냥 💤');
      return;
    }
    if (isChuru && cat.coins < 10) {
      showToast('츄르는 10 🪙이 필요해요! 쓰다듬기나 레이저 놀이로 코인을 모아보세요.');
      return;
    }
    playNom();
    applyCareAction(
      (c) => ({
        ...c,
        coins: isChuru ? c.coins - 10 : c.coins,
        stats: {
          ...c.stats,
          hunger: clampStat(c.stats.hunger + (isChuru ? 32 : 22)),
          happiness: clampStat(c.stats.happiness + (isChuru ? 20 : 8)),
        },
        careCounters: {
          ...c.careCounters,
          feeds: c.careCounters.feeds + (isChuru ? 2 : 1),
        },
      }),
      isChuru ? 22 : 12,
      isChuru ? 0 : 4,
      'eat',
      isChuru ? '츄르 천국이다냥!! 😻🐟' : '냠냠 맛있다냥! 🥣',
    );
  };

  const handleBrush = () => {
    if (!cat || cat.isSleeping) {
      showBubble('자고 있을 땐 살살해 줘냥 💤');
      return;
    }
    playPurr();
    applyCareAction(
      (c) => ({
        ...c,
        stats: {
          ...c.stats,
          cleanliness: clampStat(c.stats.cleanliness + 28),
          happiness: clampStat(c.stats.happiness + 10),
        },
        careCounters: {
          ...c.careCounters,
          pets: c.careCounters.pets + 1,
        },
      }),
      12,
      6,
      'groom',
      '털이 보송보송해졌다냥~ ✨',
    );
  };

  const handlePetCat = useCallback(() => {
    playPurr();
    setCat((prev) => {
      if (!prev) return prev;
      const updated: CatState = {
        ...prev,
        stats: {
          ...prev.stats,
          happiness: clampStat(prev.stats.happiness + 6),
        },
        careCounters: {
          ...prev.careCounters,
          pets: prev.careCounters.pets + 1,
        },
      };
      const { nextCat, leveledUp, evolvedStage } = addRewardAndProgress(updated, 8, 3);
      if (evolvedStage) {
        playChime();
        showToast(
          `🎉 ${nextCat.name}가 [${STAGE_LABELS[evolvedStage].label}]로 성장했어요! (${PERSONALITY_INFO[nextCat.personality].label})`,
        );
      } else if (leveledUp) {
        playChime();
        showToast(`✨ 레벨 업! Lv.${nextCat.level} (+25🪙)`);
      }
      return nextCat;
    });
    if (!cat?.isSleeping) {
      setPose('happy');
      setTimeout(() => setPose((p) => (p === 'happy' ? 'idle' : p)), 900);
    }
  }, [cat?.isSleeping, showToast]);

  const handleLaserCatch = useCallback(() => {
    playMeow();
    setCat((prev) => {
      if (!prev) return prev;
      const updated: CatState = {
        ...prev,
        stats: {
          ...prev.stats,
          happiness: clampStat(prev.stats.happiness + 12),
          energy: clampStat(prev.stats.energy - 5),
        },
        careCounters: {
          ...prev.careCounters,
          plays: prev.careCounters.plays + 1,
        },
      };
      const { nextCat, leveledUp, evolvedStage } = addRewardAndProgress(updated, 14, 5);
      if (evolvedStage) {
        playChime();
        showToast(
          `🎉 ${nextCat.name}가 [${STAGE_LABELS[evolvedStage].label}]로 성장했어요! (${PERSONALITY_INFO[nextCat.personality].label})`,
        );
      } else if (leveledUp) {
        playChime();
        showToast(`✨ 레벨 업! Lv.${nextCat.level} (+25🪙)`);
      }
      return nextCat;
    });
  }, [showToast]);

  const handleToggleSleep = () => {
    if (!cat) return;
    setLaserMode(false);
    const nextSleeping = !cat.isSleeping;
    if (nextSleeping) {
      playPurr();
    } else {
      playMeow();
    }
    setCat((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        isSleeping: nextSleeping,
        careCounters: {
          ...prev.careCounters,
          naps: prev.careCounters.naps + (nextSleeping ? 1 : 0),
        },
      };
    });
    setPose(nextSleeping ? 'sleep' : 'idle');
    showBubble(nextSleeping ? '잘 자 집사야... zzZ 🌙' : '잘 잤다냥! 기지개 쭉~ ☀️');
  };

  const handleDemoBoost = () => {
    if (!cat) return;
    playChime();
    const needed = xpForNextLevel(cat.level) - cat.xp;
    applyCareAction(
      (c) => ({ ...c }),
      needed,
      20,
      'happy',
      '폭풍 성장했다냥!! ✨🐾',
    );
  };

  const handleMinigameFinish = useCallback(
    (score: number, coinsEarned: number, xpEarned: number) => {
      setCat((prev) => {
        if (!prev) return prev;
        const updated: CatState = {
          ...prev,
          minigameBestScore: Math.max(prev.minigameBestScore, score),
          minigamePlays: prev.minigamePlays + 1,
          stats: {
            ...prev.stats,
            happiness: clampStat(prev.stats.happiness + 14),
            energy: clampStat(prev.stats.energy - 8),
          },
          careCounters: {
            ...prev.careCounters,
            plays: prev.careCounters.plays + 1,
          },
        };
        const { nextCat, leveledUp, evolvedStage } = addRewardAndProgress(
          updated,
          xpEarned,
          coinsEarned,
        );
        if (evolvedStage) {
          showToast(
            `🎉 ${nextCat.name}가 [${STAGE_LABELS[evolvedStage].label}]로 성장했어요! (${PERSONALITY_INFO[nextCat.personality].label})`,
          );
        } else if (leveledUp) {
          showToast(`✨ 레벨 업! Lv.${nextCat.level} (+25🪙)`);
        }
        return nextCat;
      });
      showBubble(`간식 ${score}점 사냥했다냥! 🐟✨`);
    },
    [showBubble, showToast],
  );

  const handleClaimMission = (mission: MissionDef) => {
    if (!cat || cat.claimedMissions.includes(mission.id)) return;
    playChime();
    setCat((prev) => {
      if (!prev) return prev;
      const updated: CatState = {
        ...prev,
        claimedMissions: [...prev.claimedMissions, mission.id],
      };
      return addRewardAndProgress(updated, mission.rewardXp, mission.rewardCoins).nextCat;
    });
    showToast(`🎁 미션 완료 보상 수령! +${mission.rewardCoins} 🪙 · +${mission.rewardXp} EXP`);
  };

  const handleRandomEvent = () => {
    if (!cat) return;
    if (cat.isSleeping) {
      showBubble('자고 있을 땐 꿈속에서 놀래냥... 💤');
      return;
    }
    const ev = RANDOM_EVENTS[Math.floor(Math.random() * RANDOM_EVENTS.length)];
    playMeow();
    applyCareAction(
      (c) => ({
        ...c,
        stats: {
          ...c.stats,
          happiness: clampStat(c.stats.happiness + ev.happiness),
          energy: clampStat(c.stats.energy + ev.energy),
        },
      }),
      ev.xp,
      ev.coins,
      ev.pose,
      ev.bubble,
    );
    showToast(ev.toast);
  };

  const handleBuyOrToggleItem = (item: ShopItem) => {
    if (!cat) return;
    const owned = cat.ownedItems.includes(item.id);
    if (!owned) {
      if (cat.coins < item.price) return;
      playChime();
      setCat((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          coins: prev.coins - item.price,
          ownedItems: [...prev.ownedItems, item.id],
          equippedRoomItems:
            item.category === 'room'
              ? [...prev.equippedRoomItems, item.id]
              : prev.equippedRoomItems,
          equippedAccessory:
            item.category === 'accessory' ? item.id : prev.equippedAccessory,
        };
      });
      showToast(`${item.emoji} ${item.name}을(를) 구매해서 바로 적용했어요!`);
      return;
    }

    // Toggle equip
    setCat((prev) => {
      if (!prev) return prev;
      if (item.category === 'room') {
        const exists = prev.equippedRoomItems.includes(item.id);
        return {
          ...prev,
          equippedRoomItems: exists
            ? prev.equippedRoomItems.filter((id) => id !== item.id)
            : [...prev.equippedRoomItems, item.id],
        };
      }
      return {
        ...prev,
        equippedAccessory: prev.equippedAccessory === item.id ? null : item.id,
      };
    });
  };

  const handleSendMessage = async (text: string) => {
    if (!cat || sendingChat) return;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: Date.now(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setSendingChat(true);

    try {
      const res = await fetch('/api/cat/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cat,
          message: text,
          history: nextHistory.slice(-6),
        }),
      });
      const data = res.ok
        ? await res.json()
        : {
            reply: `${cat.name}가 고개를 갸웃거리며 야옹~ 하고 대답했어요!`,
            moodEmoji: '🐱',
            source: 'local',
          };

      playMeow();
      const catMsg: ChatMessage = {
        id: `c-${Date.now()}`,
        sender: 'cat',
        text: data.reply,
        emoji: data.moodEmoji,
        source: data.source,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, catMsg]);
      showBubble(data.reply.slice(0, 32) + (data.reply.length > 32 ? '…' : ''), 3400);

      setCat((prev) => {
        if (!prev) return prev;
        const updated: CatState = {
          ...prev,
          stats: {
            ...prev.stats,
            happiness: clampStat(prev.stats.happiness + 5),
          },
          careCounters: {
            ...prev.careCounters,
            chats: prev.careCounters.chats + 1,
          },
        };
        return addRewardAndProgress(updated, 10, 3).nextCat;
      });
    } finally {
      setSendingChat(false);
    }
  };

  if (!cat) {
    return <AdoptionScreen onAdopt={handleAdopt} />;
  }

  const stageInfo = STAGE_LABELS[cat.stage];
  const pInfo = PERSONALITY_INFO[cat.personality];
  const nextXp = xpForNextLevel(cat.level);
  const xpPct = Math.min(100, Math.round((cat.xp / nextXp) * 100));
  const claimableMissionsCount = DAILY_MISSIONS.filter(
    (m) => !cat.claimedMissions.includes(m.id) && m.getProgress(cat) >= m.target,
  ).length;

  return (
    <div className="min-h-screen pb-10">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#F2DFCE] bg-[#FFF8F0]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-400 text-xl text-white shadow-sm">
              🐾
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-black text-[#4A3B32]">{cat.name}네 방</h1>
                <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900">
                  {stageInfo.label} · Lv.{cat.level}
                </span>
                <span
                  className={`hidden sm:inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${pInfo.badgeClass}`}
                >
                  {pInfo.emoji} {pInfo.label}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[#EFE0D2]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-400 transition-all duration-500"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
                <span className="text-[10px] font-mono text-[#947663]">
                  EXP {cat.xp}/{nextXp}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-sm font-black text-amber-900">
              <Coins className="h-4 w-4 text-amber-500" />
              {cat.coins}
            </div>

            <button
              type="button"
              onClick={handleDemoBoost}
              title="데모용 빠른 성장 (+1 레벨)"
              className="inline-flex items-center gap-1 rounded-xl border border-[#EED9C4] bg-white px-3 py-1.5 text-xs font-bold text-[#6E5343] hover:bg-amber-50 cursor-pointer"
            >
              <FastForward className="h-3.5 w-3.5 text-amber-500" />
              성장+1
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !muted;
                setMuted(next);
                setSoundMuted(next);
              }}
              title={muted ? '소리 켜기' : '음소거'}
              className="rounded-xl border border-[#EED9C4] bg-white p-2 text-[#6E5343] hover:bg-amber-50 cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                if (window.confirm('새 고양이를 입양할까요? 현재 고양이 기록이 초기화됩니다.')) {
                  clearCatState();
                  setCat(null);
                }
              }}
              title="새로 입양하기"
              className="rounded-xl border border-[#EED9C4] bg-white p-2 text-[#6E5343] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Evolution / Level-Up Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl border-2 border-amber-300 bg-white/95 px-5 py-3 text-sm font-extrabold text-[#4A3B32] shadow-xl">
          {toast}
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto mt-6 max-w-6xl px-4 sm:px-6 space-y-5">
        {/* 4 Stat Meters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatBar
            label="포만감"
            emoji="🥣"
            value={cat.stats.hunger}
            colorClass="bg-gradient-to-r from-amber-400 to-orange-400"
          />
          <StatBar
            label="행복도"
            emoji="💖"
            value={cat.stats.happiness}
            colorClass="bg-gradient-to-r from-rose-400 to-pink-400"
          />
          <StatBar
            label="청결도"
            emoji="🫧"
            value={cat.stats.cleanliness}
            colorClass="bg-gradient-to-r from-sky-400 to-cyan-400"
          />
          <StatBar
            label="에너지"
            emoji="⚡"
            value={cat.stats.energy}
            colorClass="bg-gradient-to-r from-emerald-400 to-teal-400"
          />
        </div>

        {/* Room + Chat Split Layout */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Cozy Room + Care Controls */}
          <div className="lg:col-span-8 space-y-4">
            <CozyRoom
              cat={cat}
              pose={pose}
              bubbleText={bubbleText}
              laserMode={laserMode}
              onPetCat={handlePetCat}
              onLaserCatch={handleLaserCatch}
              onPoseChange={setPose}
            />

            {/* Care Action Dock */}
            <div className="cozy-card grid grid-cols-3 sm:grid-cols-6 gap-2.5 rounded-3xl p-3.5">
              <button
                type="button"
                onClick={() => handleFeed(false)}
                className="flex flex-col items-center gap-1 rounded-2xl bg-[#FFF6EB] border border-[#F2DCBF] py-3 px-2 text-xs font-extrabold text-[#5A4235] transition hover:bg-amber-100 cursor-pointer"
              >
                <Utensils className="h-5 w-5 text-amber-500" />
                사료 주기
                <span className="text-[10px] font-medium text-[#9A7C68]">무료 · +4🪙</span>
              </button>

              <button
                type="button"
                onClick={() => handleFeed(true)}
                className="flex flex-col items-center gap-1 rounded-2xl bg-[#FFF2E8] border border-[#F5CEB8] py-3 px-2 text-xs font-extrabold text-[#5A4235] transition hover:bg-orange-100 cursor-pointer"
              >
                <Fish className="h-5 w-5 text-orange-500" />
                특식 츄르
                <span className="text-[10px] font-medium text-orange-600">10🪙 · +22 EXP</span>
              </button>

              <button
                type="button"
                disabled={cat.isSleeping}
                onClick={() => setLaserMode((m) => !m)}
                className={`flex flex-col items-center gap-1 rounded-2xl border py-3 px-2 text-xs font-extrabold transition cursor-pointer disabled:opacity-40 ${
                  laserMode
                    ? 'bg-rose-500 border-rose-600 text-white shadow-md'
                    : 'bg-[#FFF0F3] border-[#F8CED7] text-[#5A4235] hover:bg-rose-100'
                }`}
              >
                <Target className={`h-5 w-5 ${laserMode ? 'text-white' : 'text-rose-500'}`} />
                {laserMode ? '레이저 끄기' : '레이저 놀이'}
                <span className={`text-[10px] font-medium ${laserMode ? 'text-rose-100' : 'text-rose-600'}`}>
                  잡으면 +5🪙
                </span>
              </button>

              <button
                type="button"
                onClick={handleBrush}
                className="flex flex-col items-center gap-1 rounded-2xl bg-[#F0F9FF] border border-[#CBE7FA] py-3 px-2 text-xs font-extrabold text-[#5A4235] transition hover:bg-sky-100 cursor-pointer"
              >
                <Sparkles className="h-5 w-5 text-sky-500" />
                빗질하기
                <span className="text-[10px] font-medium text-sky-700">청결 · +6🪙</span>
              </button>

              <button
                type="button"
                onClick={handleToggleSleep}
                className={`flex flex-col items-center gap-1 rounded-2xl border py-3 px-2 text-xs font-extrabold transition cursor-pointer ${
                  cat.isSleeping
                    ? 'bg-indigo-600 border-indigo-700 text-white'
                    : 'bg-[#F3F0FF] border-[#D8CEFA] text-[#5A4235] hover:bg-indigo-100'
                }`}
              >
                {cat.isSleeping ? (
                  <Sun className="h-5 w-5 text-amber-300" />
                ) : (
                  <Moon className="h-5 w-5 text-indigo-500" />
                )}
                {cat.isSleeping ? '불 켜기' : '불 끄고 재우기'}
                <span className={`text-[10px] font-medium ${cat.isSleeping ? 'text-indigo-100' : 'text-indigo-600'}`}>
                  {cat.isSleeping ? '깨우기' : '에너지 회복'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShopOpen(true)}
                className="flex flex-col items-center gap-1 rounded-2xl bg-gradient-to-b from-amber-400 to-orange-400 border border-amber-500 py-3 px-2 text-xs font-black text-white shadow-sm transition hover:brightness-105 cursor-pointer"
              >
                <ShoppingBag className="h-5 w-5 text-white" />
                방 꾸미기
                <span className="text-[10px] font-semibold text-amber-50">상점 열기</span>
              </button>
            </div>

            {/* Extra Play & Fun Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                disabled={cat.isSleeping}
                onClick={() => {
                  setLaserMode(false);
                  setGameOpen(true);
                }}
                className="cozy-card flex items-center justify-center gap-2 rounded-2xl px-3.5 py-3 text-xs font-extrabold text-[#4A3B32] transition hover:border-amber-400 hover:bg-amber-50/90 disabled:opacity-45 cursor-pointer"
              >
                <Gamepad2 className="h-4 w-4 text-orange-500" />
                간식 캐치 게임
              </button>

              <button
                type="button"
                onClick={() => setMissionsOpen(true)}
                className="cozy-card relative flex items-center justify-center gap-2 rounded-2xl px-3.5 py-3 text-xs font-extrabold text-[#4A3B32] transition hover:border-rose-300 hover:bg-rose-50/80 cursor-pointer"
              >
                <Gift className="h-4 w-4 text-rose-500" />
                오늘의 미션
                {claimableMissionsCount > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white shadow">
                    {claimableMissionsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={handleRandomEvent}
                className="cozy-card flex items-center justify-center gap-2 rounded-2xl px-3.5 py-3 text-xs font-extrabold text-[#4A3B32] transition hover:border-emerald-300 hover:bg-emerald-50/80 cursor-pointer"
              >
                <Dices className="h-4 w-4 text-emerald-500" />
                돌발 이벤트
              </button>

              <button
                type="button"
                onClick={() => {
                  playChime();
                  downloadCatPolaroid(cat);
                  showToast('📸 냥이 폴라로이드 사진이 저장되었어요!');
                }}
                className="cozy-card flex items-center justify-center gap-2 rounded-2xl px-3.5 py-3 text-xs font-extrabold text-[#4A3B32] transition hover:border-sky-300 hover:bg-sky-50/80 cursor-pointer"
              >
                <Camera className="h-4 w-4 text-sky-500" />
                폴라로이드 저장
              </button>
            </div>
          </div>

          {/* Right: Personality-Aware Cat Chat */}
          <div className="lg:col-span-4">
            <ChatPanel
              cat={cat}
              messages={messages}
              sending={sendingChat}
              onSendMessage={handleSendMessage}
            />
          </div>
        </div>
      </main>

      {/* Shop Modal */}
      {shopOpen && (
        <ShopModal
          cat={cat}
          onClose={() => setShopOpen(false)}
          onBuyOrToggle={handleBuyOrToggleItem}
        />
      )}

      {/* Fish Catch Mini-Game Modal */}
      {gameOpen && (
        <FishCatchGame
          cat={cat}
          onClose={() => setGameOpen(false)}
          onFinish={handleMinigameFinish}
        />
      )}

      {/* Daily Missions Modal */}
      {missionsOpen && (
        <MissionsModal
          cat={cat}
          onClose={() => setMissionsOpen(false)}
          onClaim={handleClaimMission}
        />
      )}
    </div>
  );
}
