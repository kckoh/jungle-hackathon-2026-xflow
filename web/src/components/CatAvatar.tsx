import { BREEDS, STAGE_LABELS } from '../lib/catEngine';
import type { CatBreed, CatPose, CatStage } from '../types/cat';

interface CatAvatarProps {
  breed: CatBreed;
  stage: CatStage;
  pose: CatPose;
  accessory: string | null;
  facing?: 'left' | 'right';
  size?: number;
}

export function CatAvatar({
  breed,
  stage,
  pose,
  accessory,
  facing = 'right',
  size = 150,
}: CatAvatarProps) {
  const b = BREEDS[breed];
  const scale = STAGE_LABELS[stage].scale;
  const isSleeping = pose === 'sleep';
  const isHappy = pose === 'happy' || pose === 'eat';
  const isChasing = pose === 'chase';
  const isLoaf = pose === 'loaf';

  return (
    <div
      style={{
        width: size,
        height: size,
        transform: `scale(${scale}) scaleX(${facing === 'left' ? -1 : 1})`,
        transition: 'transform 220ms ease',
      }}
      className="relative select-none"
    >
      <svg
        viewBox="0 0 160 150"
        className={`h-full w-full overflow-visible drop-shadow-[0_10px_14px_rgba(92,64,51,0.16)] ${
          isChasing ? 'animate-hop' : 'animate-cat-breathe'
        }`}
      >
        {/* Ground Shadow */}
        <ellipse cx="80" cy="134" rx="46" ry="10" fill="rgba(120, 86, 62, 0.16)" />

        {/* Animated Tail */}
        <g className={isSleeping ? '' : 'animate-tail-wag'}>
          <path
            d={
              isSleeping
                ? 'M 38 118 Q 20 128 36 132'
                : 'M 36 106 Q 10 92 18 66 Q 22 56 30 62'
            }
            fill="none"
            stroke={breed === 'calico' ? b.secondary : b.body}
            strokeWidth="12"
            strokeLinecap="round"
          />
          {breed === 'cheese' && (
            <path
              d="M 18 76 Q 20 72 24 72"
              stroke={b.stripe}
              strokeWidth="4"
              strokeLinecap="round"
            />
          )}
        </g>

        {/* Body */}
        <ellipse
          cx="80"
          cy={isLoaf || isSleeping ? 108 : 104}
          rx={isLoaf || isSleeping ? 44 : 38}
          ry={isLoaf || isSleeping ? 26 : 30}
          fill={b.body}
        />

        {/* Calico body patches */}
        {breed === 'calico' && (
          <>
            <ellipse cx="56" cy="100" rx="16" ry="13" fill={b.secondary} opacity="0.92" />
            <ellipse cx="104" cy="106" rx="14" ry="12" fill={b.stripe} opacity="0.88" />
          </>
        )}

        {/* Belly / Tuxedo bib */}
        <ellipse
          cx="82"
          cy="112"
          rx={breed === 'tuxedo' ? 20 : 23}
          ry="17"
          fill={b.belly}
        />

        {/* Paws (hidden nicely when loafing) */}
        {!isLoaf && !isSleeping ? (
          <g>
            <ellipse cx="62" cy="129" rx="10" ry="7" fill={breed === 'tuxedo' ? '#FFFFFF' : b.body} />
            <ellipse cx="98" cy="129" rx="10" ry="7" fill={breed === 'tuxedo' ? '#FFFFFF' : b.body} />
            <ellipse cx="62" cy="130" rx="4" ry="2.5" fill={b.earInner} opacity="0.7" />
            <ellipse cx="98" cy="130" rx="4" ry="2.5" fill={b.earInner} opacity="0.7" />
          </g>
        ) : (
          <g>
            <ellipse cx="68" cy="126" rx="11" ry="6" fill={breed === 'tuxedo' ? '#FFFFFF' : b.belly} />
            <ellipse cx="94" cy="126" rx="11" ry="6" fill={breed === 'tuxedo' ? '#FFFFFF' : b.belly} />
          </g>
        )}

        {/* Raised Paw for Grooming */}
        {pose === 'groom' && (
          <ellipse
            cx="104"
            cy="88"
            rx="9"
            ry="11"
            transform="rotate(-24 104 88)"
            fill={breed === 'tuxedo' ? '#FFFFFF' : b.body}
          />
        )}

        {/* Bell Collar Accessory */}
        {accessory === 'bellCollar' && (
          <g>
            <path
              d="M 54 88 Q 80 99 106 88"
              fill="none"
              stroke="#EF4444"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <circle cx="80" cy="96" r="6.5" fill="#FACC15" stroke="#B45309" strokeWidth="1.5" />
            <circle cx="80" cy="97.5" r="1.6" fill="#92400E" />
          </g>
        )}

        {/* Head Group */}
        <g transform={isSleeping ? 'translate(0, 10)' : 'translate(0, 0)'}>
          {/* Left Ear */}
          <path d="M 45 50 L 38 18 L 68 34 Z" fill={breed === 'calico' ? b.secondary : b.body} strokeLinejoin="round" />
          <path d="M 48 45 L 44 26 L 61 36 Z" fill={b.earInner} />

          {/* Right Ear */}
          <path d="M 115 50 L 122 18 L 92 34 Z" fill={breed === 'calico' ? b.stripe : b.body} strokeLinejoin="round" />
          <path d="M 112 45 L 116 26 L 99 36 Z" fill={b.earInner} />

          {/* Main Head */}
          <ellipse cx="80" cy="60" rx="38" ry="32" fill={b.body} />

          {/* Calico head patch */}
          {breed === 'calico' && (
            <path d="M 44 50 Q 52 28 74 30 Q 68 48 46 56 Z" fill={b.secondary} opacity="0.92" />
          )}

          {/* Cheese Tabby forehead stripes */}
          {breed === 'cheese' && (
            <g stroke={b.stripe} strokeWidth="3.2" strokeLinecap="round" opacity="0.85">
              <line x1="80" y1="31" x2="80" y2="41" />
              <line x1="71" y1="33" x2="73" y2="41" />
              <line x1="89" y1="33" x2="87" y2="41" />
            </g>
          )}

          {/* Tuxedo white muzzle */}
          {breed === 'tuxedo' && (
            <ellipse cx="80" cy="72" rx="18" ry="12" fill="#F8FAFC" />
          )}

          {/* Rosy Cheeks */}
          <ellipse cx="55" cy="68" rx="6.5" ry="4" fill="#FDA4AF" opacity={isHappy ? 0.85 : 0.45} />
          <ellipse cx="105" cy="68" rx="6.5" ry="4" fill="#FDA4AF" opacity={isHappy ? 0.85 : 0.45} />

          {/* Eyes */}
          {isSleeping ? (
            <g stroke="#3F2E26" strokeWidth="2.8" fill="none" strokeLinecap="round">
              <path d="M 58 60 Q 64 65 70 60" />
              <path d="M 90 60 Q 96 65 102 60" />
            </g>
          ) : isHappy ? (
            <g stroke="#3F2E26" strokeWidth="3" fill="none" strokeLinecap="round">
              <path d="M 57 62 Q 64 53 71 62" />
              <path d="M 89 62 Q 96 53 103 62" />
            </g>
          ) : (
            <g>
              <circle cx="64" cy="59" r={isChasing ? 7.5 : stage === 'kitten' ? 7 : 6} fill={b.eyeColor} />
              <circle cx="96" cy="59" r={isChasing ? 7.5 : stage === 'kitten' ? 7 : 6} fill={b.eyeColor} />
              <circle cx="62" cy="56.5" r="2.3" fill="#FFFFFF" />
              <circle cx="94" cy="56.5" r="2.3" fill="#FFFFFF" />
              {isChasing && (
                <>
                  <circle cx="66" cy="61" r="1.2" fill="#FFFFFF" />
                  <circle cx="98" cy="61" r="1.2" fill="#FFFFFF" />
                </>
              )}
            </g>
          )}

          {/* Sunglasses Accessory */}
          {accessory === 'sunglasses' && !isSleeping && (
            <g>
              <rect x="49" y="51" width="27" height="16" rx="5" fill="#1E293B" stroke="#F8FAFC" strokeWidth="1.5" />
              <rect x="84" y="51" width="27" height="16" rx="5" fill="#1E293B" stroke="#F8FAFC" strokeWidth="1.5" />
              <line x1="76" y1="58" x2="84" y2="58" stroke="#F8FAFC" strokeWidth="2" />
              <line x1="54" y1="55" x2="62" y2="63" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
              <line x1="89" y1="55" x2="97" y2="63" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
            </g>
          )}

          {/* Nose & Mouth */}
          <polygon points="77,67 83,67 80,71" fill={b.nose} />
          {pose === 'eat' ? (
            <ellipse cx="80" cy="76" rx="5.5" ry="5" fill="#F472B6" stroke="#3F2E26" strokeWidth="1.8" />
          ) : (
            <path
              d="M 73 74 Q 77 78 80 73 Q 83 78 87 74"
              fill="none"
              stroke="#3F2E26"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          )}

          {/* Whiskers */}
          <g stroke="#7C6354" strokeWidth="1.5" strokeLinecap="round" opacity="0.65">
            <line x1="46" y1="64" x2="31" y2="61" />
            <line x1="46" y1="70" x2="30" y2="71" />
            <line x1="114" y1="64" x2="129" y2="61" />
            <line x1="114" y1="70" x2="130" y2="71" />
          </g>

          {/* Ribbon Accessory */}
          {accessory === 'ribbon' && (
            <g transform="translate(99, 26) rotate(18)">
              <ellipse cx="-7" cy="0" rx="8" ry="5.5" fill="#F472B6" />
              <ellipse cx="7" cy="0" rx="8" ry="5.5" fill="#F472B6" />
              <circle cx="0" cy="0" r="4" fill="#FB7185" />
            </g>
          )}

          {/* Crown Accessory */}
          {accessory === 'crown' && (
            <g transform="translate(80, 21)">
              <path
                d="M -16 10 L -19 -6 L -7 2 L 0 -11 L 7 2 L 19 -6 L 16 10 Z"
                fill="#FACC15"
                stroke="#CA8A04"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <circle cx="0" cy="3" r="2.5" fill="#F43F5E" />
            </g>
          )}
        </g>

        {/* Floating Zzz when sleeping */}
        {isSleeping && (
          <g className="animate-zzz" fill="#94A3B8" fontWeight="bold" fontSize="16">
            <text x="115" y="42">Z</text>
            <text x="126" y="30" fontSize="13">z</text>
          </g>
        )}
      </svg>
    </div>
  );
}
