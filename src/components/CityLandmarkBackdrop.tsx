import type { CityId } from '../types/world';
import { CITY_MAP } from '../data/worldData';

interface CityLandmarkBackdropProps {
  cityId: CityId;
}

export function CityLandmarkBackdrop({ cityId }: CityLandmarkBackdropProps) {
  const city = CITY_MAP[cityId];
  const [c1, c2, c3] = city.skyGradient;

  return (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{
        background: `linear-gradient(180deg, ${c1} 0%, ${c2} 60%, ${c3} 100%)`,
      }}
    >
      {/* Floating Clouds / Stars */}
      {cityId === 'iceland' ? (
        <>
          <div className="animate-aurora pointer-events-none absolute -top-6 inset-x-0 h-32 bg-gradient-to-r from-emerald-400/10 via-teal-300/60 to-cyan-400/20 blur-xl" />
          <div className="animate-aurora pointer-events-none absolute top-4 inset-x-6 h-20 bg-gradient-to-r from-cyan-400/10 via-emerald-300/50 to-purple-400/25 blur-lg" />
          <div className="absolute left-[14%] top-[18%] h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
          <div className="absolute left-[34%] top-[12%] h-1 w-1 rounded-full bg-emerald-200" />
          <div className="absolute right-[24%] top-[16%] h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
          <div className="absolute right-[12%] top-[28%] h-1 w-1 rounded-full bg-cyan-100" />
        </>
      ) : (
        <>
          <div className="animate-drift absolute left-[12%] top-[16%] h-5 w-20 rounded-full bg-white/55" />
          <div className="animate-drift absolute right-[16%] top-[22%] h-4 w-16 rounded-full bg-white/45" />
        </>
      )}

      {/* Landmark SVG */}
      <svg viewBox="0 0 600 220" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        {cityId === 'seoul' && (
          <g>
            {/* Sun */}
            <circle cx="490" cy="58" r="24" fill="#FDE047" opacity="0.85" />
            {/* Namsan hill & Tower */}
            <path d="M 180 220 Q 300 110 420 220 Z" fill="#D4A373" opacity="0.65" />
            <rect x="296" y="56" width="8" height="84" fill="#64748B" />
            <rect x="285" y="74" width="30" height="14" rx="4" fill="#475569" />
            <line x1="300" y1="32" x2="300" y2="56" stroke="#64748B" strokeWidth="3" />
            {/* Hanok Roofs */}
            <path d="M 40 220 L 40 168 L 160 168 L 160 220 Z" fill="#E9D5C0" />
            <path d="M 24 170 Q 100 132 176 170 L 164 178 Q 100 150 36 178 Z" fill="#475569" />
            <path d="M 420 220 L 420 174 L 560 174 L 560 220 Z" fill="#E9D5C0" />
            <path d="M 405 176 Q 490 140 575 176 L 562 184 Q 490 156 418 184 Z" fill="#475569" />
          </g>
        )}

        {cityId === 'kyoto' && (
          <g>
            {/* Pagoda */}
            <rect x="282" y="96" width="36" height="124" fill="#7C2D12" opacity="0.8" />
            <path d="M 252 176 Q 300 156 348 176 Z" fill="#9A3412" />
            <path d="M 260 144 Q 300 126 340 144 Z" fill="#9A3412" />
            <path d="M 268 114 Q 300 98 332 114 Z" fill="#9A3412" />
            <line x1="300" y1="74" x2="300" y2="100" stroke="#9A3412" strokeWidth="4" />
            {/* Sakura Trees */}
            <circle cx="95" cy="146" r="48" fill="#F9A8D4" opacity="0.88" />
            <circle cx="140" cy="160" r="36" fill="#FBCFE8" opacity="0.9" />
            <circle cx="505" cy="148" r="52" fill="#F9A8D4" opacity="0.88" />
            <circle cx="458" cy="164" r="34" fill="#FBCFE8" opacity="0.9" />
            {/* Falling petals */}
            <circle cx="210" cy="82" r="4" fill="#F472B6" />
            <circle cx="388" cy="108" r="3.5" fill="#F472B6" />
            <circle cx="240" cy="134" r="3" fill="#F9A8D4" />
          </g>
        )}

        {cityId === 'istanbul' && (
          <g>
            <circle cx="300" cy="118" r="44" fill="#FEF08A" opacity="0.8" />
            {/* Blue Mosque silhouette */}
            <rect x="220" y="150" width="160" height="70" fill="#7C2D12" opacity="0.72" />
            <path d="M 248 150 Q 300 94 352 150 Z" fill="#9A3412" opacity="0.85" />
            <path d="M 205 162 Q 230 132 255 162 Z" fill="#9A3412" opacity="0.8" />
            <path d="M 345 162 Q 370 132 395 162 Z" fill="#9A3412" opacity="0.8" />
            {/* Minarets */}
            <rect x="184" y="72" width="10" height="148" fill="#7C2D12" opacity="0.8" />
            <polygon points="184,72 194,72 189,52" fill="#7C2D12" />
            <rect x="406" y="72" width="10" height="148" fill="#7C2D12" opacity="0.8" />
            <polygon points="406,72 416,72 411,52" fill="#7C2D12" />
            {/* Bosphorus water */}
            <rect x="0" y="192" width="600" height="28" fill="#0284C7" opacity="0.45" />
          </g>
        )}

        {cityId === 'paris' && (
          <g>
            {/* Eiffel Tower */}
            <path
              d="M 294 34 L 306 34 L 320 140 L 352 220 L 326 220 Q 300 172 274 220 L 248 220 L 280 140 Z"
              fill="#6D28D9"
              opacity="0.75"
            />
            <rect x="275" y="138" width="50" height="8" rx="2" fill="#5B21B6" />
            <rect x="285" y="96" width="30" height="6" rx="2" fill="#5B21B6" />
            {/* Parisian Buildings */}
            <rect x="30" y="156" width="130" height="64" fill="#C4B5FD" opacity="0.8" />
            <rect x="440" y="148" width="130" height="72" fill="#C4B5FD" opacity="0.8" />
          </g>
        )}

        {cityId === 'cairo' && (
          <g>
            <circle cx="486" cy="54" r="28" fill="#FEF08A" opacity="0.9" />
            {/* Pyramids */}
            <polygon points="80,220 205,86 330,220" fill="#D97706" opacity="0.82" />
            <polygon points="205,86 330,220 250,220" fill="#B45309" opacity="0.45" />
            <polygon points="260,220 375,112 490,220" fill="#F59E0B" opacity="0.9" />
            <polygon points="375,112 490,220 412,220" fill="#B45309" opacity="0.38" />
            <polygon points="430,220 505,152 580,220" fill="#D97706" opacity="0.85" />
          </g>
        )}

        {cityId === 'iceland' && (
          <g>
            {/* Snowy Mountains */}
            <polygon points="-20,220 130,96 270,220" fill="#334155" />
            <polygon points="98,122 130,96 164,124 142,132 130,120 116,132" fill="#F8FAFC" />
            <polygon points="200,220 360,82 520,220" fill="#1E293B" />
            <polygon points="322,115 360,82 398,116 376,124 360,110 342,124" fill="#F8FAFC" />
            <polygon points="430,220 540,120 630,220" fill="#334155" />
            {/* Snow Ground */}
            <rect x="0" y="196" width="600" height="24" fill="#E2E8F0" opacity="0.85" />
          </g>
        )}
      </svg>
    </div>
  );
}
