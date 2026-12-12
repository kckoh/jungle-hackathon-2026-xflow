import type { WorldCatDef } from '../types/world';

interface WorldCatSvgProps {
  cat: WorldCatDef;
  size?: number;
  happy?: boolean;
  facing?: 'left' | 'right';
  silhouette?: boolean;
}

export function WorldCatSvg({
  cat,
  size = 112,
  happy = false,
  facing = 'right',
  silhouette = false,
}: WorldCatSvgProps) {
  const body = silhouette ? '#C7B8A8' : cat.bodyColor;
  const secondary = silhouette ? '#B3A290' : cat.secondaryColor;
  const belly = silhouette ? '#D6C9BB' : cat.bellyColor;

  return (
    <div
      style={{
        width: size,
        height: size,
        transform: `scaleX(${facing === 'left' ? -1 : 1})`,
        transition: 'transform 220ms ease',
      }}
      className="relative select-none"
    >
      <svg
        viewBox="0 0 160 150"
        className="h-full w-full overflow-visible animate-cat-breathe drop-shadow-[0_8px_10px_rgba(74,52,38,0.16)]"
      >
        {/* Ground Shadow */}
        <ellipse cx="80" cy="134" rx="44" ry="9" fill="rgba(96, 68, 48, 0.16)" />

        {/* Tail */}
        <g className="animate-tail-wag">
          <path
            d="M 38 106 Q 12 92 20 66 Q 24 56 32 62"
            fill="none"
            stroke={cat.pattern === 'calico' ? secondary : body}
            strokeWidth="11"
            strokeLinecap="round"
          />
        </g>

        {/* Body */}
        <ellipse cx="80" cy="105" rx="37" ry="28" fill={body} />

        {/* Patterns on Body */}
        {!silhouette && cat.pattern === 'calico' && (
          <>
            <ellipse cx="56" cy="102" rx="15" ry="12" fill={secondary} opacity="0.92" />
            <ellipse cx="103" cy="107" rx="13" ry="11" fill="#4A3F3B" opacity="0.85" />
          </>
        )}
        {!silhouette && cat.pattern === 'spotted' && (
          <g fill={secondary} opacity="0.72">
            <circle cx="58" cy="100" r="4.5" />
            <circle cx="66" cy="112" r="3.5" />
            <circle cx="100" cy="102" r="4.5" />
            <circle cx="96" cy="114" r="3.5" />
          </g>
        )}

        {/* Belly */}
        <ellipse cx="82" cy="112" rx="22" ry="16" fill={belly} />

        {/* Paws */}
        <ellipse cx="62" cy="129" rx="10" ry="6.5" fill={cat.pattern === 'tuxedo' ? '#FFFFFF' : body} />
        <ellipse cx="98" cy="129" rx="10" ry="6.5" fill={cat.pattern === 'tuxedo' ? '#FFFFFF' : body} />

        {/* Neck Accessories */}
        {!silhouette && cat.accessory === 'bell' && (
          <g>
            <path d="M 54 88 Q 80 98 106 88" fill="none" stroke="#EF4444" strokeWidth="5.5" strokeLinecap="round" />
            <circle cx="80" cy="95" r="6" fill="#FACC15" stroke="#B45309" strokeWidth="1.5" />
          </g>
        )}
        {!silhouette && cat.accessory === 'scarf' && (
          <g>
            <path d="M 50 86 Q 80 99 110 86" fill="none" stroke="#FB7185" strokeWidth="11" strokeLinecap="round" />
            <rect x="92" y="90" width="12" height="24" rx="5" fill="#F43F5E" />
          </g>
        )}

        {/* Ears */}
        <path d="M 46 50 L 39 19 L 68 34 Z" fill={cat.pattern === 'calico' ? secondary : body} />
        <path d="M 114 50 L 121 19 L 92 34 Z" fill={cat.pattern === 'calico' ? '#4A3F3B' : body} />
        {!silhouette && (
          <>
            <path d="M 49 45 L 45 27 L 61 36 Z" fill="#F8BFC7" />
            <path d="M 111 45 L 115 27 L 99 36 Z" fill="#F8BFC7" />
          </>
        )}

        {/* Head */}
        <ellipse cx="80" cy="60" rx="38" ry="31" fill={body} />

        {!silhouette && cat.pattern === 'tabby' && (
          <g stroke={secondary} strokeWidth="3" strokeLinecap="round" opacity="0.8">
            <line x1="80" y1="32" x2="80" y2="41" />
            <line x1="71" y1="34" x2="73" y2="41" />
            <line x1="89" y1="34" x2="87" y2="41" />
          </g>
        )}
        {!silhouette && cat.pattern === 'tuxedo' && (
          <ellipse cx="80" cy="72" rx="18" ry="11" fill="#F8FAFC" />
        )}

        {/* Face Details */}
        {!silhouette && (
          <>
            <ellipse cx="55" cy="68" rx="6" ry="3.8" fill="#FDA4AF" opacity={happy ? 0.85 : 0.45} />
            <ellipse cx="105" cy="68" rx="6" ry="3.8" fill="#FDA4AF" opacity={happy ? 0.85 : 0.45} />

            {happy ? (
              <g stroke="#3F2E26" strokeWidth="3" fill="none" strokeLinecap="round">
                <path d="M 57 62 Q 64 53 71 62" />
                <path d="M 89 62 Q 96 53 103 62" />
              </g>
            ) : (
              <g>
                <circle cx="64" cy="59" r="6.2" fill={cat.eyeColor} />
                <circle cx="96" cy="59" r="6.2" fill={cat.oddEyeColor || cat.eyeColor} />
                <circle cx="62" cy="56.5" r="2.2" fill="#FFFFFF" />
                <circle cx="94" cy="56.5" r="2.2" fill="#FFFFFF" />
              </g>
            )}

            <polygon points="77,67 83,67 80,71" fill="#E9919E" />
            <path d="M 73 74 Q 77 78 80 73 Q 83 78 87 74" fill="none" stroke="#3F2E26" strokeWidth="2.1" strokeLinecap="round" />

            <g stroke="#7C6354" strokeWidth="1.4" strokeLinecap="round" opacity="0.6">
              <line x1="46" y1="64" x2="32" y2="61" />
              <line x1="46" y1="70" x2="31" y2="71" />
              <line x1="114" y1="64" x2="128" y2="61" />
              <line x1="114" y1="70" x2="129" y2="71" />
            </g>
          </>
        )}

        {/* Cultural Head Accessories */}
        {!silhouette && cat.accessory === 'sunglasses' && (
          <g>
            <rect x="49" y="51" width="27" height="15" rx="5" fill="#1E293B" stroke="#F8FAFC" strokeWidth="1.5" />
            <rect x="84" y="51" width="27" height="15" rx="5" fill="#1E293B" stroke="#F8FAFC" strokeWidth="1.5" />
            <line x1="76" y1="58" x2="84" y2="58" stroke="#F8FAFC" strokeWidth="2" />
          </g>
        )}

        {!silhouette && cat.accessory === 'gat' && (
          <g transform="translate(80, 26)">
            <ellipse cx="0" cy="6" rx="44" ry="8" fill="#1E293B" stroke="#475569" strokeWidth="1.5" />
            <rect x="-15" y="-18" width="30" height="24" rx="4" fill="#0F172A" stroke="#334155" strokeWidth="1.5" />
            <path d="M -18 8 Q 0 18 18 8" fill="none" stroke="#F59E0B" strokeWidth="2" strokeDasharray="3 2" />
          </g>
        )}

        {!silhouette && cat.accessory === 'sakura' && (
          <g transform="translate(103, 30)">
            <circle cx="0" cy="-6" r="5" fill="#F9A8D4" />
            <circle cx="6" cy="-1" r="5" fill="#F9A8D4" />
            <circle cx="4" cy="6" r="5" fill="#F9A8D4" />
            <circle cx="-4" cy="6" r="5" fill="#F9A8D4" />
            <circle cx="-6" cy="-1" r="5" fill="#F9A8D4" />
            <circle cx="0" cy="1" r="3" fill="#FDE047" />
          </g>
        )}

        {!silhouette && cat.accessory === 'ribbon' && (
          <g transform="translate(100, 27) rotate(18)">
            <ellipse cx="-8" cy="0" rx="9" ry="6" fill="#EC4899" />
            <ellipse cx="8" cy="0" rx="9" ry="6" fill="#EC4899" />
            <circle cx="0" cy="0" r="4" fill="#F43F5E" />
          </g>
        )}

        {!silhouette && cat.accessory === 'turban' && (
          <g transform="translate(80, 24)">
            <ellipse cx="0" cy="4" rx="28" ry="14" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
            <path d="M -22 6 Q 0 -6 22 6" fill="none" stroke="#F59E0B" strokeWidth="3" />
            <circle cx="0" cy="1" r="5" fill="#EF4444" stroke="#FACC15" strokeWidth="2" />
          </g>
        )}

        {!silhouette && cat.accessory === 'beret' && (
          <g transform="translate(82, 26) rotate(-10)">
            <ellipse cx="0" cy="4" rx="28" ry="11" fill="#E11D48" />
            <line x1="0" y1="-6" x2="3" y2="-13" stroke="#9F1239" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        )}

        {!silhouette && cat.accessory === 'crown' && (
          <g transform="translate(80, 22)">
            <path
              d="M -16 10 L -19 -6 L -7 2 L 0 -11 L 7 2 L 19 -6 L 16 10 Z"
              fill="#FACC15"
              stroke="#CA8A04"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="0" cy="3" r="2.8" fill="#A855F7" />
          </g>
        )}

        {!silhouette && cat.accessory === 'pharaoh' && (
          <g transform="translate(80, 30)">
            <path d="M -38 22 L -32 -10 Q 0 -22 32 -10 L 38 22 L 26 22 L 22 -2 Q 0 -10 -22 -2 L -26 22 Z" fill="#1D4ED8" stroke="#FACC15" strokeWidth="2.5" />
            <circle cx="0" cy="-10" r="5" fill="#FACC15" />
          </g>
        )}

        {!silhouette && cat.accessory === 'beanie' && (
          <g transform="translate(80, 25)">
            <path d="M -26 10 Q -24 -14 0 -14 Q 24 -14 26 10 Z" fill="#0EA5E9" />
            <rect x="-28" y="6" width="56" height="8" rx="4" fill="#38BDF8" />
            <circle cx="0" cy="-16" r="6" fill="#F8FAFC" />
          </g>
        )}

        {!silhouette && cat.accessory === 'auroraCrown' && (
          <g transform="translate(80, 20)">
            <path
              d="M -18 10 L -14 -8 L -4 2 L 0 -14 L 4 2 L 14 -8 L 18 10 Z"
              fill="#34D399"
              stroke="#A7F3D0"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="0" cy="-2" r="3.5" fill="#38BDF8" />
          </g>
        )}

        {/* Question mark for uncollected silhouette */}
        {silhouette && (
          <text x="80" y="70" textAnchor="middle" fill="#6B5A4C" fontSize="28" fontWeight="900">
            ?
          </text>
        )}
      </svg>
    </div>
  );
}
