import React from 'react';

interface CockADoodleSignLogoProps {
  /** 'hero' for the grand cinematic intro reveal; 'menu' for the anchored main menu crown */
  variant?: 'hero' | 'menu';
  /** Show the wooden carved creator credit plaque beneath the main signboard */
  showCreator?: boolean;
  /** Optional extra CSS class */
  className?: string;
}

/**
 * Hand-crafted Pixel-Art Wooden Farm Signboard Logo for "COCK A DOODLE".
 * Features barnwood horizontal planks, wrought-iron corner brackets & rivets,
 * hanging iron chains, a pixel-art red farm rooster comb & sunrise crest topper,
 * and bold 3D golden pixel-art typography.
 */
export const CockADoodleSignLogo: React.FC<CockADoodleSignLogoProps> = ({
  variant = 'menu',
  showCreator = true,
  className = '',
}) => {
  const isHero = variant === 'hero';

  return (
    <div
      className={`relative flex flex-col items-center select-none ${
        isHero ? 'w-full max-w-[540px]' : 'w-full max-w-[400px]'
      } ${className}`}
    >
      {/* Top Hanging Iron Chains + Pixel-Art Rooster Crest & Golden Sunrise Emblem */}
      <div className="relative w-full flex items-end justify-center -mb-2 z-20 pointer-events-none">
        {/* Left Hanging Iron Chain */}
        <svg
          width="16"
          height={isHero ? 32 : 18}
          viewBox="0 0 16 32"
          className="absolute left-[14%] bottom-0"
          style={{ imageRendering: 'pixelated' }}
          aria-hidden="true"
        >
          <rect x="5" y="0" width="6" height="8" fill="#1e293b" />
          <rect x="6" y="1" width="4" height="6" fill="#475569" />
          <rect x="7" y="2" width="2" height="4" fill="#0f172a" />
          <rect x="6" y="7" width="4" height="7" fill="#334155" />
          <rect x="7" y="8" width="2" height="5" fill="#94a3b8" />
          <rect x="5" y="13" width="6" height="8" fill="#1e293b" />
          <rect x="6" y="14" width="4" height="6" fill="#475569" />
          <rect x="7" y="15" width="2" height="4" fill="#0f172a" />
          <rect x="6" y="20" width="4" height="7" fill="#334155" />
          <rect x="7" y="21" width="2" height="5" fill="#94a3b8" />
          <rect x="4" y="26" width="8" height="6" fill="#0f172a" />
          <rect x="5" y="27" width="6" height="4" fill="#64748b" />
        </svg>

        {/* Center Pixel-Art Farm Rooster Comb & Golden Sun Crest Badge */}
        <svg
          width={isHero ? 112 : 84}
          height={isHero ? 48 : 36}
          viewBox="0 0 56 24"
          className="drop-shadow-[0_3px_0_#1c0902]"
          style={{ imageRendering: 'pixelated' }}
          aria-hidden="true"
        >
          {/* Golden sunrise rays behind the comb crest */}
          <rect x="26" y="1" width="4" height="6" fill="#fde047" />
          <rect x="17" y="4" width="4" height="5" fill="#facc15" />
          <rect x="35" y="4" width="4" height="5" fill="#facc15" />
          <rect x="10" y="10" width="5" height="4" fill="#f59e0b" />
          <rect x="41" y="10" width="5" height="4" fill="#f59e0b" />

          {/* Dark outline of classic serrated rooster comb */}
          <rect x="14" y="12" width="28" height="12" fill="#2a0a02" />
          <rect x="16" y="8" width="6" height="6" fill="#2a0a02" />
          <rect x="23" y="5" width="8" height="9" fill="#2a0a02" />
          <rect x="32" y="7" width="7" height="7" fill="#2a0a02" />
          <rect x="38" y="11" width="5" height="5" fill="#2a0a02" />

          {/* Vibrant Scarlet Rooster Comb Lobes */}
          <rect x="16" y="13" width="24" height="9" fill="#dc2626" />
          <rect x="18" y="10" width="4" height="5" fill="#ef4444" />
          <rect x="25" y="7" width="5" height="8" fill="#ef4444" />
          <rect x="33" y="9" width="5" height="6" fill="#ef4444" />
          <rect x="38" y="13" width="3" height="4" fill="#dc2626" />

          {/* Crisp pixel top highlights on comb */}
          <rect x="18" y="10" width="2" height="2" fill="#fca5a5" />
          <rect x="25" y="7" width="3" height="2" fill="#fca5a5" />
          <rect x="33" y="9" width="2" height="2" fill="#fca5a5" />

          {/* Golden Brass Mounting Plate */}
          <rect x="10" y="19" width="36" height="5" fill="#451a03" />
          <rect x="12" y="20" width="32" height="3" fill="#eab308" />
          <rect x="13" y="20" width="30" height="1" fill="#fef08a" />
          <rect x="14" y="21" width="2" height="2" fill="#78350f" />
          <rect x="40" y="21" width="2" height="2" fill="#78350f" />
        </svg>

        {/* Right Hanging Iron Chain */}
        <svg
          width="16"
          height={isHero ? 32 : 18}
          viewBox="0 0 16 32"
          className="absolute right-[14%] bottom-0"
          style={{ imageRendering: 'pixelated' }}
          aria-hidden="true"
        >
          <rect x="5" y="0" width="6" height="8" fill="#1e293b" />
          <rect x="6" y="1" width="4" height="6" fill="#475569" />
          <rect x="7" y="2" width="2" height="4" fill="#0f172a" />
          <rect x="6" y="7" width="4" height="7" fill="#334155" />
          <rect x="7" y="8" width="2" height="5" fill="#94a3b8" />
          <rect x="5" y="13" width="6" height="8" fill="#1e293b" />
          <rect x="6" y="14" width="4" height="6" fill="#475569" />
          <rect x="7" y="15" width="2" height="4" fill="#0f172a" />
          <rect x="6" y="20" width="4" height="7" fill="#334155" />
          <rect x="7" y="21" width="2" height="5" fill="#94a3b8" />
          <rect x="4" y="26" width="8" height="6" fill="#0f172a" />
          <rect x="5" y="27" width="6" height="4" fill="#64748b" />
        </svg>
      </div>

      {/* Main Wooden Farm Signboard Frame */}
      <div
        className={`relative w-full border-[4px] border-[#260e02] bg-[#6b3410] shadow-[0_6px_0_#1a0902,0_12px_28px_rgba(0,0,0,0.65)] overflow-hidden ${
          isHero ? 'px-5 py-4 sm:px-8 sm:py-5' : 'px-4 py-2.5 sm:px-5 sm:py-3'
        }`}
      >
        {/* Crisp Layered Pixel Barnwood Plank Texture & Wood Grain */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `
              linear-gradient(180deg,
                #924c1b 0%, #834216 24%,
                #3f1b07 24%, #3f1b07 27%,
                #783a13 27%, #6e3510 50%,
                #3a1806 50%, #3a1806 53%,
                #7c3d14 53%, #68300e 76%,
                #3a1806 76%, #3a1806 79%,
                #5c2a0c 79%, #4a2008 100%
              )
            `,
          }}
          aria-hidden="true"
        />

        {/* Top Inner Bevel Highlight + Bottom Shadow */}
        <div
          className="absolute inset-x-0 top-0 h-[3px] bg-[#c97a38]/80 pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute inset-x-0 bottom-0 h-[4px] bg-[#2a0f03]/90 pointer-events-none"
          aria-hidden="true"
        />

        {/* Subtle Inner Golden Trim Border */}
        <div
          className="absolute inset-[5px] border-2 border-[#eab308]/45 pointer-events-none"
          aria-hidden="true"
        />

        {/* 4 Wrought-Iron Corner Brackets with Brass Rivets */}
        {[
          'top-0 left-0 border-r-[3px] border-b-[3px]',
          'top-0 right-0 border-l-[3px] border-b-[3px]',
          'bottom-0 left-0 border-r-[3px] border-t-[3px]',
          'bottom-0 right-0 border-l-[3px] border-t-[3px]',
        ].map((pos, idx) => (
          <div
            key={idx}
            className={`absolute w-3.5 h-3.5 bg-[#334155] border-[#0f172a] flex items-center justify-center pointer-events-none ${pos}`}
            aria-hidden="true"
          >
            <span className="w-1.5 h-1.5 bg-[#facc15] block shadow-[1px_1px_0_#1e293b]" />
          </div>
        ))}

        {/* Small Carved Pixel Feathers Flanking the Title */}
        <div className="relative z-10 flex flex-col items-center text-center">
          <div className="relative inline-block py-0.5">
            {/* Deep 3D Pixel Extrusion Shadow */}
            <span
              className={`font-pixel-arcade font-bold tracking-wider text-[#260c02] absolute left-0 right-0 z-0 select-none ${
                isHero
                  ? 'top-[4px] text-2xl sm:text-4xl md:text-[2.65rem] leading-tight'
                  : 'top-[3px] text-xl sm:text-2xl md:text-[1.72rem] leading-tight'
              }`}
              aria-hidden="true"
            >
              Cock a Doodle
            </span>
            {/* Warm Amber Mid-Extrusion */}
            <span
              className={`font-pixel-arcade font-bold tracking-wider text-[#b45309] absolute left-0 right-0 z-[5] select-none ${
                isHero
                  ? 'top-[2px] text-2xl sm:text-4xl md:text-[2.65rem] leading-tight'
                  : 'top-[1.5px] text-xl sm:text-2xl md:text-[1.72rem] leading-tight'
              }`}
              aria-hidden="true"
            >
              Cock a Doodle
            </span>
            {/* Sunlit Golden Front Lettering */}
            <h1
              className={`font-pixel-arcade font-bold tracking-wider text-[#fde047] relative z-10 pixel-title-shadow ${
                isHero
                  ? 'text-2xl sm:text-4xl md:text-[2.65rem] leading-tight'
                  : 'text-xl sm:text-2xl md:text-[1.72rem] leading-tight'
              }`}
            >
              Cock a Doodle
            </h1>
          </div>

          <div
            className={`font-pixel-arcade text-[#fef3c7] tracking-[0.14em] pixel-text-outline ${
              isHero ? 'text-[9px] sm:text-[11px] mt-1.5' : 'text-[7.5px] sm:text-[8.5px] mt-1'
            }`}
          >
            FROM EGG TO LEGENDARY HERO
          </div>
        </div>
      </div>

      {/* Hanging Small Wooden Sub-Plaque for Creator Credit */}
      {showCreator && (
        <div className="relative -mt-[2px] z-10 flex flex-col items-center">
          <div className="flex items-center justify-between w-28 px-3">
            <span className="w-1 h-1.5 bg-[#1e293b] block" />
            <span className="w-1 h-1.5 bg-[#1e293b] block" />
          </div>
          <div className="px-3.5 py-0.5 bg-[#4a2008] border-[2px] border-[#260e02] shadow-[0_3px_0_#140701]">
            <p className="font-body font-medium text-[#fde68a] text-[11px] sm:text-xs tracking-wide whitespace-nowrap">
              Made by: Raj L. Sreekumar :]
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
