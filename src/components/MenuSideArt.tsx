import React, { useState } from 'react';
import { ChickenGender, ChickenSkinId } from '../game/types';
import { isChristmasSeason } from '../game/holidays';
import menuBannerArt from '../assets/images/menu_banner_roostria_halo_1797967739448.jpg';
import menuBannerChristmasArt from '../assets/images/menu_banner_christmas_1798188219869.jpg';

interface MenuFullBackgroundProps {
  gender: ChickenGender;
  skin: ChickenSkinId;
  isIntroActive?: boolean;
}

/**
 * Static, highly detailed 8-bit pixel-art illustrated banner background for the Main Menu.
 * Automatically swaps to the festive Christmas banner (Santa Farmer Jed + animal Santa/reindeer/elf hats)
 * every year from December 25 through December 31.
 */
export const MenuFullBackground: React.FC<MenuFullBackgroundProps> = () => {
  const [imgFailed, setImgFailed] = useState(false);
  const bannerSrc = isChristmasSeason() ? menuBannerChristmasArt : menuBannerArt;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden select-none z-0 bg-[#0b132b]"
    >
      {!imgFailed ? (
        <img
          src={bannerSrc}
          alt=""
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-center block"
        />
      ) : (
        /* Static 8-bit sunset-to-sky fallback banner if image fails to load */
        <div
          className="w-full h-full"
          style={{
            background:
              'linear-gradient(180deg, #0284c7 0%, #38bdf8 38%, #fde047 62%, #15803d 62%, #166534 100%)',
          }}
        />
      )}

      {/* Subtle static dark framing vignette to keep the centered menu card readable while showing off the full banner */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 46% 64% at 50% 50%, rgba(2, 6, 23, 0.42) 0%, rgba(2, 6, 23, 0.12) 64%, rgba(2, 6, 23, 0.34) 100%)',
        }}
      />

      {/* Crisp static 8-bit golden banner border frame around viewport edges */}
      <div
        className="absolute inset-2 sm:inset-3 pointer-events-none border-[3px] border-amber-400/55"
        style={{
          boxShadow: 'inset 0 0 0 2px rgba(15, 23, 42, 0.7), 0 0 0 2px rgba(15, 23, 42, 0.75)',
        }}
      />
    </div>
  );
};
