import React, { useEffect, useState } from 'react';
import leftRealmsArt from '../assets/images/menu_bg_left_realms_1796403985029.jpg';
import rightRealmsArt from '../assets/images/menu_bg_right_realms_1796403988260.jpg';

const PC_MEDIA_QUERY = '(min-width: 1024px) and (hover: hover) and (pointer: fine)';

export function useIsDesktopPC(): boolean {
  const [isDesktopPC, setIsDesktopPC] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia(PC_MEDIA_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia(PC_MEDIA_QUERY);
    const handleChange = () => setIsDesktopPC(mq.matches);
    handleChange();

    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  return isDesktopPC;
}

export const MenuFullBackground: React.FC = () => {
  const [leftFailed, setLeftFailed] = useState(false);
  const [rightFailed, setRightFailed] = useState(false);

  return (
    <div
      aria-hidden="true"
      className="hidden lg:grid grid-cols-2 fixed inset-0 z-0 pointer-events-none select-none overflow-hidden bg-slate-950"
    >
      {/* Left Half: Heroic Chicken Knight, Baby Chick, Silkie Sam, Sheep, Fox, Wolf, Monkey, Hare & Arctic Bear */}
      <div className="relative w-full h-full overflow-hidden">
        {!leftFailed ? (
          <img
            src={leftRealmsArt}
            alt=""
            referrerPolicy="no-referrer"
            loading="eager"
            decoding="async"
            onError={() => setLeftFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-amber-950 via-emerald-950 to-slate-950" />
        )}
      </div>

      {/* Right Half: Ancient Cockatrice, Volcano, Desert Sand Cats, Falcon, Armored Rooster Raft, Seagulls, Crab, Chest, Fish & Shark */}
      <div className="relative w-full h-full overflow-hidden">
        {!rightFailed ? (
          <img
            src={rightRealmsArt}
            alt=""
            referrerPolicy="no-referrer"
            loading="eager"
            decoding="async"
            onError={() => setRightFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-bl from-rose-950 via-amber-950 to-slate-950" />
        )}
      </div>

      {/* Seamless Center Atmospheric Blend behind the Main Menu Panel */}
      <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[560px] bg-gradient-to-r from-transparent via-slate-950/85 to-transparent" />

      {/* Subtle Top Edge Scrim for Top-Right Utility Controls Legibility */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-slate-950/50 to-transparent" />
    </div>
  );
};
