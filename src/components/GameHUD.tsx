import React, { useEffect, useRef, useState } from 'react';
import { GrowthStage, EmoteId } from '../game/types';
import { EMOTES } from '../game/emotes';
import {
  PixelChick,
  PixelJuvenile,
  PixelRooster,
  PixelCrown,
  PixelLock,
  PixelSpeakerIcon,
  PixelSpeakerMuteIcon,
  PixelMusicIcon,
  PixelPauseIcon,
  PixelHomeIcon,
  PixelGamepadIcon,
  PixelFullscreenIcon,
  PixelExitFullscreenIcon,
  PixelEyeIcon,
  PixelEyeOffIcon,
  PixelSmileIcon,
  PixelLogOutIcon,
} from './PixelIcons';
import { PixelEmoteIcon } from './PixelEmoteIcons';

interface GameHUDProps {
  levelNumber: number;
  worldName: string;
  levelTitle: string;
  health: number;
  maxHealth: number;
  coins: number;
  stage: GrowthStage;
  poisonTimer?: number;
  poisonMaxDuration?: number;
  poisonKind?: 'venom' | 'toxic_waste' | 'reptilian_venom';
  soundEnabled: boolean;
  musicEnabled: boolean;
  showTouchControls: boolean;
  isFullscreen?: boolean;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onToggleTouchControls: () => void;
  onToggleFullscreen?: () => void;
  onPause: () => void;
  onReturnToMenu: () => void;
  onLogOut?: () => void;
  unlockedEmotes?: EmoteId[];
  activeEmote?: EmoteId | null;
  shopPurchases?: number;
  emoteTrayOpen?: boolean;
  onToggleEmoteTray?: () => void;
  onTriggerEmote?: (emoteId: EmoteId) => void;
  hideUI?: boolean;
  onToggleHideUI?: () => void;
}

// Retro 8-bit Pixelated Snake Venom Drop Icon Component
const PixelPoisonIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 10 10"
    className={className}
    style={{ shapeRendering: 'crispEdges' }}
    aria-hidden="true"
  >
    <rect x="4" y="0" width="2" height="1" fill="#052e16" />
    <rect x="3" y="1" width="1" height="2" fill="#052e16" />
    <rect x="6" y="1" width="1" height="2" fill="#052e16" />
    <rect x="2" y="3" width="1" height="2" fill="#052e16" />
    <rect x="7" y="3" width="1" height="2" fill="#052e16" />
    <rect x="1" y="5" width="1" height="3" fill="#052e16" />
    <rect x="8" y="5" width="1" height="3" fill="#052e16" />
    <rect x="2" y="8" width="1" height="1" fill="#052e16" />
    <rect x="7" y="8" width="1" height="1" fill="#052e16" />
    <rect x="3" y="9" width="4" height="1" fill="#052e16" />

    <rect x="4" y="1" width="2" height="2" fill="#22c55e" />
    <rect x="3" y="3" width="4" height="2" fill="#16a34a" />
    <rect x="2" y="5" width="6" height="3" fill="#16a34a" />
    <rect x="3" y="8" width="4" height="1" fill="#15803d" />

    <rect x="4" y="2" width="1" height="2" fill="#86efac" />
    <rect x="3" y="4" width="2" height="2" fill="#4ade80" />
    <rect x="3" y="5" width="1" height="1" fill="#ecfccb" />
    <rect x="6" y="6" width="1" height="1" fill="#a3e635" />
  </svg>
);

// Retro 8-bit Pixelated Heart Component (supports full, half, empty, and poisoned venom tint)
const PixelHeart: React.FC<{ fillState: 'full' | 'half' | 'empty'; poisoned?: boolean; className?: string }> = ({
  fillState,
  poisoned = false,
  className = '',
}) => {
  const baseFill = poisoned ? '#16a34a' : '#dc2626';
  const hiFill = poisoned ? '#4ade80' : '#ef4444';
  const emptyFill = '#1e293b';

  return (
    <svg
      viewBox="0 0 10 9"
      className={`w-5 h-5 sm:w-6 sm:h-6 transition-transform ${fillState !== 'empty' ? 'scale-100' : 'scale-90 opacity-70'} ${className}`}
      style={{ shapeRendering: 'crispEdges' }}
    >
      <rect x="1" y="0" width="3" height="1" fill="#270b02" />
      <rect x="6" y="0" width="3" height="1" fill="#270b02" />
      <rect x="0" y="1" width="1" height="3" fill="#270b02" />
      <rect x="4" y="1" width="2" height="2" fill="#270b02" />
      <rect x="9" y="1" width="1" height="3" fill="#270b02" />
      <rect x="0" y="4" width="1" height="1" fill="#270b02" />
      <rect x="9" y="4" width="1" height="1" fill="#270b02" />
      <rect x="1" y="5" width="1" height="1" fill="#270b02" />
      <rect x="8" y="5" width="1" height="1" fill="#270b02" />
      <rect x="2" y="6" width="1" height="1" fill="#270b02" />
      <rect x="7" y="6" width="1" height="1" fill="#270b02" />
      <rect x="3" y="7" width="1" height="1" fill="#270b02" />
      <rect x="6" y="7" width="1" height="1" fill="#270b02" />
      <rect x="4" y="8" width="2" height="1" fill="#270b02" />

      <rect x="1" y="1" width="3" height="3" fill={emptyFill} />
      <rect x="6" y="1" width="3" height="3" fill={emptyFill} />
      <rect x="1" y="4" width="8" height="1" fill={emptyFill} />
      <rect x="2" y="5" width="6" height="1" fill={emptyFill} />
      <rect x="3" y="6" width="4" height="1" fill={emptyFill} />
      <rect x="4" y="7" width="2" height="1" fill={emptyFill} />

      {fillState !== 'empty' && (
        <>
          <rect x="1" y="1" width="3" height="3" fill={baseFill} />
          <rect x="1" y="4" width="4" height="1" fill={baseFill} />
          <rect x="2" y="5" width="3" height="1" fill={baseFill} />
          <rect x="3" y="6" width="2" height="1" fill={baseFill} />
          <rect x="4" y="7" width="1" height="1" fill={baseFill} />
          <rect x="2" y="2" width="2" height="2" fill={hiFill} />
          <rect x="3" y="4" width="2" height="1" fill={hiFill} />
          <rect x="1" y="1" width="1" height="1" fill="#ffffff" />
          <rect x="2" y="1" width="1" height="1" fill="#ffffff" />
        </>
      )}

      {fillState === 'full' && (
        <>
          <rect x="6" y="1" width="3" height="3" fill={baseFill} />
          <rect x="5" y="4" width="4" height="1" fill={baseFill} />
          <rect x="5" y="5" width="3" height="1" fill={baseFill} />
          <rect x="5" y="6" width="2" height="1" fill={baseFill} />
          <rect x="5" y="7" width="1" height="1" fill={baseFill} />
          <rect x="7" y="2" width="2" height="2" fill={hiFill} />
          <rect x="5" y="4" width="2" height="1" fill={hiFill} />
        </>
      )}
    </svg>
  );
};

// Retro 16-bit Pixelated Pellet Coin Component (unmistakable chicken feed pellet embossed in center)
const PixelCoin: React.FC<{ className?: string }> = ({ className = 'w-5 h-5 sm:w-6 sm:h-6' }) => (
  <svg
    viewBox="0 0 16 16"
    className={className}
    style={{ shapeRendering: 'crispEdges' }}
  >
    {/* Crisp dark ink outline */}
    <rect x="5" y="0" width="6" height="1" fill="#2a0f02" />
    <rect x="3" y="1" width="2" height="1" fill="#2a0f02" />
    <rect x="11" y="1" width="2" height="1" fill="#2a0f02" />
    <rect x="2" y="2" width="1" height="1" fill="#2a0f02" />
    <rect x="13" y="2" width="1" height="1" fill="#2a0f02" />
    <rect x="1" y="3" width="1" height="2" fill="#2a0f02" />
    <rect x="14" y="3" width="1" height="2" fill="#2a0f02" />
    <rect x="0" y="5" width="1" height="6" fill="#2a0f02" />
    <rect x="15" y="5" width="1" height="6" fill="#2a0f02" />
    <rect x="1" y="11" width="1" height="2" fill="#2a0f02" />
    <rect x="14" y="11" width="1" height="2" fill="#2a0f02" />
    <rect x="2" y="13" width="1" height="1" fill="#2a0f02" />
    <rect x="13" y="13" width="1" height="1" fill="#2a0f02" />
    <rect x="3" y="14" width="2" height="1" fill="#2a0f02" />
    <rect x="11" y="14" width="2" height="1" fill="#2a0f02" />
    <rect x="5" y="15" width="6" height="1" fill="#2a0f02" />

    {/* Outer warm gold bevel */}
    <rect x="5" y="1" width="6" height="14" fill="#eab308" />
    <rect x="3" y="2" width="10" height="12" fill="#eab308" />
    <rect x="2" y="3" width="12" height="10" fill="#eab308" />
    <rect x="1" y="5" width="14" height="6" fill="#eab308" />

    {/* Inner coin face bright gold & shadow rim */}
    <rect x="5" y="2" width="6" height="12" fill="#facc15" />
    <rect x="3" y="3" width="10" height="10" fill="#facc15" />
    <rect x="2" y="5" width="12" height="6" fill="#facc15" />
    <rect x="5" y="13" width="6" height="1" fill="#b45309" />
    <rect x="11" y="12" width="2" height="1" fill="#b45309" />
    <rect x="13" y="6" width="1" height="5" fill="#b45309" />

    {/* Top-left bright specular shine */}
    <rect x="5" y="1" width="4" height="1" fill="#fef08a" />
    <rect x="3" y="2" width="3" height="1" fill="#fef08a" />
    <rect x="2" y="3" width="2" height="2" fill="#fef08a" />
    <rect x="3" y="3" width="1" height="1" fill="#ffffff" />

    {/* Embossed recessed ring around pellet */}
    <rect x="5" y="3" width="6" height="1" fill="#ca8a04" />
    <rect x="4" y="4" width="1" height="8" fill="#ca8a04" />
    <rect x="11" y="4" width="1" height="8" fill="#fde047" />
    <rect x="5" y="12" width="6" height="1" fill="#fde047" />

    {/* Distinct diagonal cylindrical chicken feed pellet in center */}
    <rect x="7" y="4" width="3" height="1" fill="#451a03" />
    <rect x="6" y="5" width="5" height="2" fill="#451a03" />
    <rect x="5" y="7" width="6" height="2" fill="#451a03" />
    <rect x="5" y="9" width="5" height="2" fill="#451a03" />
    <rect x="6" y="11" width="3" height="1" fill="#451a03" />
    {/* Pellet toasted body */}
    <rect x="7" y="5" width="3" height="1" fill="#92400e" />
    <rect x="6" y="6" width="4" height="3" fill="#92400e" />
    <rect x="6" y="9" width="3" height="2" fill="#78350f" />
    {/* Grain highlights & pellet rib */}
    <rect x="7" y="5" width="2" height="1" fill="#d97706" />
    <rect x="6" y="6" width="2" height="2" fill="#d97706" />
    <rect x="7" y="6" width="1" height="1" fill="#fde68a" />
    <rect x="8" y="8" width="1" height="1" fill="#b45309" />
  </svg>
);

export const GameHUD: React.FC<GameHUDProps> = React.memo(({
  health,
  maxHealth,
  coins,
  stage,
  poisonTimer = 0,
  poisonMaxDuration = 0,
  poisonKind = 'venom',
  soundEnabled,
  musicEnabled,
  showTouchControls,
  isFullscreen = false,
  onToggleSound,
  onToggleMusic,
  onToggleTouchControls,
  onToggleFullscreen,
  onPause,
  onReturnToMenu,
  onLogOut,
  unlockedEmotes = ['squawk'],
  activeEmote = null,
  shopPurchases = 0,
  emoteTrayOpen = false,
  onToggleEmoteTray,
  onTriggerEmote,
  hideUI = false,
  onToggleHideUI,
}) => {
  const isPoisoned = poisonTimer > 0;
  const isToxicWaste = isPoisoned && poisonKind === 'toxic_waste';
  const isReptilianVenom = isPoisoned && poisonKind === 'reptilian_venom';
  const poisonBaseDuration = Math.max(poisonMaxDuration, poisonTimer, 0.1);
  const poisonPercent = isPoisoned ? Math.max(0, Math.min(100, (poisonTimer / poisonBaseDuration) * 100)) : 0;

  const prevCoinsRef = useRef<number>(coins);
  const [coinBounceKey, setCoinBounceKey] = useState<number>(0);
  const [isCoinBouncing, setIsCoinBouncing] = useState<boolean>(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (coins > prevCoinsRef.current) {
      setCoinBounceKey(k => k + 1);
      setIsCoinBouncing(true);
      timer = setTimeout(() => setIsCoinBouncing(false), 430);
    }
    prevCoinsRef.current = coins;
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [coins]);

  return (
    <>
      {/* Full-Screen Pulsating Toxic-Green Border & Vignette Overlay while Poisoned */}
      {isPoisoned && (
        <div
          className="fixed inset-0 pointer-events-none select-none z-10 overflow-hidden"
          aria-hidden="true"
        >
          <div className="absolute inset-0 poison-screen-vignette" />
          <div className="absolute inset-0 poison-screen-border" />
          <div className="absolute top-0 left-0 w-7 h-7 sm:w-9 sm:h-9 border-t-[5px] border-l-[5px] border-lime-300/90 poison-screen-vignette" />
          <div className="absolute top-0 right-0 w-7 h-7 sm:w-9 sm:h-9 border-t-[5px] border-r-[5px] border-lime-300/90 poison-screen-vignette" />
          <div className="absolute bottom-0 left-0 w-7 h-7 sm:w-9 sm:h-9 border-b-[5px] border-l-[5px] border-lime-300/90 poison-screen-vignette" />
          <div className="absolute bottom-0 right-0 w-7 h-7 sm:w-9 sm:h-9 border-b-[5px] border-r-[5px] border-lime-300/90 poison-screen-vignette" />
        </div>
      )}

      <div className="absolute top-0 left-0 right-0 pt-5 sm:pt-7 md:pt-8 px-3.5 sm:px-6 md:px-8 flex flex-col gap-2 pointer-events-none select-none z-20">
        {/* Top Primary Row: Hearts on Left, Coin & Handcrafted 8-Bit Action Buttons on Right */}
        <div className="w-full flex items-center justify-between gap-2">
          {/* Hearts & Poison Status Container */}
          <div className="pointer-events-auto flex items-center flex-wrap gap-2">
            {/* Hearts Container - Handcrafted 8-Bit Beveled Pixel Frame */}
            <div className={`px-panel flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 ${isPoisoned ? '!border-emerald-400' : ''}`}>
              {Array.from({ length: maxHealth }).map((_, i) => {
                const fillState: 'full' | 'half' | 'empty' =
                  health >= i + 1 ? 'full' : (health >= i + 0.5 ? 'half' : 'empty');
                return (
                  <PixelHeart
                    key={i}
                    fillState={fillState}
                    poisoned={isPoisoned}
                    className="w-4.5 h-4.5 sm:w-5 sm:h-5 md:w-6 md:h-6"
                  />
                );
              })}
            </div>

            {/* Active Snake Venom / Toxic Waste Poison Status & Countdown Timer */}
            {isPoisoned && (
              <div
                role="status"
                aria-live="polite"
                className={`px-panel flex flex-col gap-1 px-2.5 sm:px-3 py-1 whitespace-nowrap ${
                  isToxicWaste
                    ? '!bg-lime-950 !border-lime-300'
                    : isReptilianVenom
                      ? '!bg-purple-950 !border-emerald-400'
                      : '!bg-emerald-950 !border-emerald-400'
                }`}
                title={
                  isToxicWaste
                    ? 'Contaminated by toxic waste: slowly draining half of your health!'
                    : isReptilianVenom
                      ? 'Struck by The Reptilian’s venom: slowly draining half of your health!'
                      : 'Poisoned by Jungle Viper venom: slowly draining half of your health!'
                }
              >
                <div className="flex items-center gap-1.5">
                  <PixelPoisonIcon className="w-4 h-4 shrink-0" />
                  <span
                    className={`font-pixel-arcade text-[8px] sm:text-[9px] font-bold tracking-tight pixel-text-outline ${
                      isToxicWaste ? 'text-lime-300' : isReptilianVenom ? 'text-purple-200' : 'text-emerald-300'
                    }`}
                  >
                    {isToxicWaste ? 'TOXIC WASTE' : isReptilianVenom ? 'VENOM' : 'POISONED'}
                  </span>
                  <span
                    className={`font-pixel-arcade text-[9.5px] sm:text-[10.5px] font-bold tabular-nums pixel-text-outline ${
                      isToxicWaste ? 'text-yellow-200' : isReptilianVenom ? 'text-emerald-200' : 'text-lime-200'
                    }`}
                  >
                    {poisonTimer.toFixed(1)}s
                  </span>
                </div>
                <div
                  className={`w-full h-1.5 bg-slate-950 border overflow-hidden ${
                    isToxicWaste ? 'border-lime-700' : isReptilianVenom ? 'border-purple-600' : 'border-emerald-900'
                  }`}
                >
                  <div
                    className={`w-full h-full origin-left transition-transform duration-100 ease-linear ${
                      isToxicWaste
                        ? 'bg-gradient-to-r from-lime-500 via-yellow-300 to-lime-200'
                        : 'bg-gradient-to-r from-emerald-500 via-green-400 to-lime-300'
                    }`}
                    style={{ transform: `scaleX(${poisonPercent / 100})` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Top Right: Hide/Show UI Toggle + Pixel Coins Counter & Tactile 8-Bit Controls */}
          <div className="flex items-center flex-wrap justify-end gap-1.5 sm:gap-2 pointer-events-auto">
            {hideUI ? (
              onToggleHideUI && (
                <button
                  type="button"
                  onClick={onToggleHideUI}
                  onPointerDown={e => e.stopPropagation()}
                  className="px-btn px-btn-gold h-8 sm:h-9 px-2.5 cursor-pointer flex items-center justify-center gap-1.5 shrink-0 touch-manipulation"
                  aria-label="Show HUD Buttons"
                  title="Show HUD Buttons"
                >
                  <PixelEyeIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="font-pixel text-[7.5px] sm:text-[8px]">SHOW</span>
                </button>
              )
            ) : (
              <>
                {onToggleHideUI && (
                  <button
                    type="button"
                    onClick={onToggleHideUI}
                    onPointerDown={e => e.stopPropagation()}
                    className="px-btn px-btn-slate h-8 sm:h-9 px-2 sm:px-2.5 text-amber-300 cursor-pointer flex items-center justify-center gap-1 shrink-0 touch-manipulation"
                    aria-label="Hide Extra Buttons"
                    title="Hide extra buttons (keeps Hearts & player controls)"
                  >
                    <PixelEyeOffIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span className="font-pixel text-[7.5px] sm:text-[8px] pixel-text-outline">HIDE</span>
                  </button>
                )}

                {/* Pixel Coins Counter */}
                <div
                  key={coinBounceKey}
                  className={`px-panel flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 ${
                    isCoinBouncing ? 'coin-hud-bounce' : ''
                  }`}
                >
                  <PixelCoin
                    className={`w-4 h-4 sm:w-4.5 sm:h-4.5 shrink-0 ${
                      isCoinBouncing ? 'coin-hud-icon-pop' : ''
                    }`}
                  />
                  <span
                    className={`font-pixel-arcade text-xs sm:text-sm font-bold tabular-nums pixel-text-outline transition-colors duration-150 ${
                      isCoinBouncing ? 'text-yellow-100' : 'text-yellow-300'
                    }`}
                  >
                    {coins}
                  </span>
                </div>

                {/* Audio & Control Buttons — Handcrafted 8-Bit Tactile Buttons */}
                <button
                  type="button"
                  onClick={onToggleSound}
                  className={`px-btn w-8 h-8 sm:w-9 sm:h-9 cursor-pointer flex items-center justify-center shrink-0 ${
                    soundEnabled ? 'px-btn-slate text-yellow-300' : 'px-btn-slate opacity-75 text-slate-400'
                  }`}
                  aria-label="Toggle Sound Effects"
                  title={soundEnabled ? 'Mute Sound Effects' : 'Enable Sound Effects'}
                >
                  {soundEnabled ? (
                    <PixelSpeakerIcon className="w-4 h-4" />
                  ) : (
                    <PixelSpeakerMuteIcon className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onToggleMusic}
                  className={`px-btn w-8 h-8 sm:w-9 sm:h-9 cursor-pointer flex items-center justify-center shrink-0 ${
                    musicEnabled ? 'px-btn-slate text-yellow-300' : 'px-btn-slate opacity-75 text-slate-400'
                  }`}
                  aria-label="Toggle Background Music"
                  title={musicEnabled ? 'Mute Music' : 'Enable Music'}
                >
                  <PixelMusicIcon className={`w-4 h-4 ${musicEnabled ? '' : 'opacity-40'}`} />
                </button>

                <button
                  type="button"
                  onClick={onToggleTouchControls}
                  className={`px-btn w-8 h-8 sm:w-9 sm:h-9 cursor-pointer flex items-center justify-center shrink-0 ${
                    showTouchControls ? 'px-btn-gold' : 'px-btn-slate text-yellow-300'
                  }`}
                  aria-label="Toggle On-Screen Touch Controls"
                  title="Toggle On-Screen Controls"
                >
                  <PixelGamepadIcon className="w-4 h-4" />
                </button>

                {onToggleFullscreen && (
                  <button
                    type="button"
                    onClick={onToggleFullscreen}
                    className={`px-btn h-8 sm:h-9 px-2 sm:px-2.5 cursor-pointer flex items-center justify-center gap-1 shrink-0 ${
                      isFullscreen ? 'px-btn-emerald' : 'px-btn-slate text-yellow-300'
                    }`}
                    aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                    title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  >
                    {isFullscreen ? (
                      <PixelExitFullscreenIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    ) : (
                      <PixelFullscreenIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    )}
                    <span className="font-pixel text-[7.5px] sm:text-[8px] pixel-text-outline">
                      {isFullscreen ? 'EXIT' : 'FULL'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onPause}
                  className="px-btn px-btn-slate w-8 h-8 sm:w-9 sm:h-9 text-yellow-300 cursor-pointer flex items-center justify-center shrink-0"
                  aria-label="Pause Game"
                  title="Pause Game"
                >
                  <PixelPauseIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>

                <button
                  type="button"
                  onClick={onReturnToMenu}
                  className="px-btn px-btn-wood h-8 sm:h-9 px-2 sm:px-2.5 cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
                  aria-label="Back to Menu"
                  title="Back to Menu"
                >
                  <PixelHomeIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="hidden md:inline font-pixel text-[8px] text-amber-100 pixel-text-outline">MENU</span>
                </button>

                {onLogOut && (
                  <button
                    type="button"
                    onClick={onLogOut}
                    className="px-btn px-btn-crimson h-8 sm:h-9 px-2 sm:px-2.5 cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
                    aria-label="Log Out"
                    title="Log Out"
                  >
                    <PixelLogOutIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span className="hidden sm:inline font-pixel text-[8px] text-red-100 pixel-text-outline">LOG OUT</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Row 2: Stage + Active Comb Gear on Left (NO body armor or sword bars under health!), Emote Quickbar on Right */}
        {!hideUI && (
          <div className="w-full flex items-start justify-between gap-2 pointer-events-none mt-2 sm:mt-3">
            <div className="flex flex-col items-start gap-2 pointer-events-auto">
              {/* Growth Stage Readout */}
              <div className="px-panel px-3 sm:px-3.5 py-1.5 flex items-center gap-2">
                <span className="w-2 h-2 bg-yellow-400 border border-black shrink-0" />
                <div className="shrink-0">
                  {stage === 'baby' ? (
                    <PixelChick className="w-4 h-4" />
                  ) : stage === 'juvenile' ? (
                    <PixelJuvenile className="w-4 h-4" />
                  ) : stage === 'teen' ? (
                    <PixelRooster className="w-4 h-4" />
                  ) : (
                    <PixelCrown className="w-4 h-4" />
                  )}
                </div>
                <span className="font-pixel-arcade text-[8px] sm:text-[9.5px] text-yellow-300 font-bold tracking-wider pixel-text-outline">
                  Stage: {stage === 'adult' ? 'adult chicken' : (stage === 'baby' ? 'baby chick' : (stage === 'juvenile' ? 'juvenile chicken' : 'teen chicken'))}
                </span>
              </div>
            </div>

            {/* Right Side: Interactive Pixel Emote Trigger & Quickbar */}
            {onTriggerEmote && (
              <div
                onClick={e => e.stopPropagation()}
                onPointerDown={e => e.stopPropagation()}
                className="flex flex-col items-end gap-1.5 pointer-events-auto"
              >
                <button
                  type="button"
                  onClick={onToggleEmoteTray}
                  className={`px-btn h-8 sm:h-9 px-2.5 sm:px-3 cursor-pointer flex items-center gap-1.5 ${
                    emoteTrayOpen || activeEmote ? 'px-btn-gold' : 'px-btn-slate text-yellow-300'
                  }`}
                  aria-label="Toggle Emotes Bar"
                  title="Toggle Emotes (Hotkey: T | Quick Emotes: Keys 1-6)"
                >
                  {activeEmote ? (
                    <PixelEmoteIcon emoteId={activeEmote} className="w-4 h-4 shrink-0 animate-bounce" />
                  ) : (
                    <PixelSmileIcon className="w-4 h-4 shrink-0" />
                  )}
                  <span className={`font-pixel-arcade text-[8px] sm:text-[9px] font-bold tracking-tight ${emoteTrayOpen || activeEmote ? 'text-slate-950' : 'pixel-text-outline'}`}>
                    EMOTES ({unlockedEmotes.length}/{EMOTES.length})
                  </span>
                  <span className={`hidden sm:inline font-pixel-arcade text-[7.5px] ${emoteTrayOpen || activeEmote ? 'text-amber-950' : 'text-amber-300/80'}`}>
                    [T]
                  </span>
                </button>

                {emoteTrayOpen && (
                  <div className="px-panel p-2 grid grid-cols-3 gap-1.5 max-w-[245px] sm:max-w-[275px]">
                    {EMOTES.map(emote => {
                      const unlocked = unlockedEmotes.includes(emote.id);
                      const isActive = activeEmote === emote.id;
                      const remainingBuys = Math.max(0, emote.requiredPurchases - shopPurchases);

                      return (
                        <button
                          key={emote.id}
                          type="button"
                          onClick={() => onTriggerEmote(emote.id)}
                          className={`px-btn relative px-1.5 py-1.5 flex flex-col items-center justify-center gap-0.5 select-none ${
                            unlocked
                              ? isActive
                                ? 'px-btn-gold cursor-pointer'
                                : 'px-btn-slate text-yellow-200 cursor-pointer'
                              : 'px-btn-slate opacity-55 text-slate-400 cursor-not-allowed'
                          }`}
                          title={
                            unlocked
                              ? `${emote.name} (Key ${emote.hotkey}) — ${emote.description}`
                              : `Locked: Make ${remainingBuys} more shop purchase${remainingBuys === 1 ? '' : 's'} (${shopPurchases}/${emote.requiredPurchases}) to unlock ${emote.name}`
                          }
                        >
                          <span className={`absolute top-0.5 left-1 font-pixel-arcade text-[6.5px] ${isActive ? 'text-amber-950' : 'text-slate-400'}`}>
                            {emote.hotkey}
                          </span>
                          {unlocked ? (
                            <PixelEmoteIcon emoteId={emote.id} className="w-5 h-5 mt-1" />
                          ) : (
                            <div className="w-5 h-5 mt-1 flex items-center justify-center">
                              <PixelLock className="w-3.5 h-3.5 text-slate-400" />
                            </div>
                          )}
                          <span className={`font-pixel-arcade text-[7px] font-bold tracking-tight truncate max-w-full ${isActive ? 'text-slate-950' : 'pixel-text-outline'}`}>
                            {unlocked ? emote.shortLabel : `${emote.requiredPurchases} BUY${emote.requiredPurchases === 1 ? '' : 'S'}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
});
