import { useEffect, useRef, useState } from 'react';
import { Send, MessageCircleHeart, Loader2 } from 'lucide-react';
import type { CatState, ChatMessage } from '../types/cat';
import { PERSONALITY_INFO } from '../lib/catEngine';

interface ChatPanelProps {
  cat: CatState;
  messages: ChatMessage[];
  sending: boolean;
  onSendMessage: (text: string) => void;
}

const QUICK_PROMPTS = [
  '안녕 뭐해?',
  '츄르 줄까? 🐟',
  '너무 귀여워 사랑해 💕',
  '레이저 놀자! 🔴',
  '오늘 좀 힘들어 😮‍💨',
];

export function ChatPanel({ cat, messages, sending, onSendMessage }: ChatPanelProps) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);
  const pInfo = PERSONALITY_INFO[cat.personality];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;
    setInput('');
    onSendMessage(trimmed);
  };

  return (
    <div className="cozy-card flex h-full min-h-[480px] flex-col rounded-[28px] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#F2DFCE] bg-[#FFF8F1] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <MessageCircleHeart className="h-5 w-5 text-amber-500" />
          <div>
            <h2 className="text-sm font-black text-[#4A3B32]">{cat.name}와(과) 대화하기</h2>
            <p className="text-[11px] text-[#8E7361]">
              {pInfo.emoji} {pInfo.label} 말투 적용 중
            </p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 max-h-[360px] lg:max-h-[430px]">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs ${
                msg.sender === 'user'
                  ? 'rounded-br-sm bg-amber-400 font-semibold text-white'
                  : 'rounded-bl-sm border border-[#F0D9C4] bg-[#FFFDF9] text-[#4A3B32]'
              }`}
            >
              {msg.sender === 'cat' && msg.emoji && <span className="mr-1.5">{msg.emoji}</span>}
              {msg.text}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-[#9C7F6D]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-500" />
            {cat.name}가 귀를 쫑긋거리며 대답 생각 중...
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5 border-t border-[#F6E8DB] bg-[#FFFBF6] px-3.5 py-2.5">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={sending}
            onClick={() => onSendMessage(q)}
            className="rounded-full border border-[#EED9C4] bg-white px-2.5 py-1 text-[11px] font-bold text-[#6E5343] transition hover:border-amber-400 hover:bg-amber-50 disabled:opacity-50 cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-[#F2DFCE] bg-white px-3.5 py-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`${cat.name}에게 말을 걸어보세요...`}
          className="flex-1 rounded-xl border border-[#ECD8C4] bg-[#FFFBF7] px-3.5 py-2 text-sm text-[#4A3B32] outline-none focus:border-amber-400"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-white shadow-sm transition hover:bg-amber-500 disabled:opacity-40 cursor-pointer"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
