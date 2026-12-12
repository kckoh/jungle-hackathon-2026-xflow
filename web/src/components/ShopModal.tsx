import { X, Check, ShoppingBag, Coins } from 'lucide-react';
import { SHOP_ITEMS } from '../lib/catEngine';
import type { CatState, ShopItem } from '../types/cat';

interface ShopModalProps {
  cat: CatState;
  onClose: () => void;
  onBuyOrToggle: (item: ShopItem) => void;
}

export function ShopModal({ cat, onClose, onBuyOrToggle }: ShopModalProps) {
  const roomItems = SHOP_ITEMS.filter((i) => i.category === 'room');
  const accessoryItems = SHOP_ITEMS.filter((i) => i.category === 'accessory');

  const renderCard = (item: ShopItem) => {
    const owned = cat.ownedItems.includes(item.id);
    const equipped =
      item.category === 'room'
        ? cat.equippedRoomItems.includes(item.id)
        : cat.equippedAccessory === item.id;
    const canAfford = cat.coins >= item.price;

    return (
      <div
        key={item.id}
        className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-3.5 transition ${
          equipped
            ? 'border-amber-400 bg-amber-50/70'
            : 'border-[#F2E2D4] bg-white'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFF6EB] text-2xl border border-[#F3DFCE]">
            {item.emoji}
          </div>
          <div>
            <div className="text-sm font-extrabold text-[#4A3B32]">{item.name}</div>
            <div className="text-xs text-[#8D7160]">{item.description}</div>
          </div>
        </div>

        <button
          type="button"
          disabled={!owned && !canAfford}
          onClick={() => onBuyOrToggle(item)}
          className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
            equipped
              ? 'bg-emerald-500 text-white hover:bg-emerald-600'
              : owned
                ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                : canAfford
                  ? 'bg-amber-400 text-white hover:bg-amber-500'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed'
          }`}
        >
          {equipped ? (
            <span className="flex items-center gap-1">
              <Check className="h-3.5 w-3.5" /> 착용 중
            </span>
          ) : owned ? (
            '배치/착용'
          ) : (
            `${item.price} 🪙`
          )}
        </button>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A2B22]/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-[32px] border-2 border-[#F1DAC5] bg-[#FFFBF6] p-6 shadow-2xl space-y-6">
        <div className="flex items-center justify-between border-b border-[#F2DFCE] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[#4A3B32]">냥이네 방 꾸미기 상점</h2>
              <p className="text-xs text-[#8D7160]">돌봄과 레이저 놀이로 모은 츄르 코인으로 꾸며보세요!</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-300 px-3.5 py-1 text-sm font-black text-amber-900">
              <Coins className="h-4 w-4 text-amber-600" />
              {cat.coins}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-[#8D7160] hover:bg-amber-100/70 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-black uppercase tracking-wider text-[#8C705F]">
            🏠 방 가구 (여러 개 동시 배치 가능)
          </h3>
          <div className="grid grid-cols-1 gap-2.5">{roomItems.map(renderCard)}</div>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-black uppercase tracking-wider text-[#8C705F]">
            🎀 냥이 악세서리 (1개 착용)
          </h3>
          <div className="grid grid-cols-1 gap-2.5">{accessoryItems.map(renderCard)}</div>
        </div>
      </div>
    </div>
  );
}
