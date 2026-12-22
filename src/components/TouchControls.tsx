import React, { useState, useEffect, useCallback } from 'react';
import { GrowthStage } from '../game/types';
import { audio } from '../game/audio';
import {
  PixelArrowLeft,
  PixelArrowRight,
  PixelArrowUp,
  PixelArrowDown,
  PixelPeckIcon,
  PixelBiteIcon,
  PixelAxeIcon,
  PixelShield,
  PixelPauseIcon,
  PixelFullscreenIcon,
  PixelExitFullscreenIcon,
  PixelEyeOffIcon,
} from './PixelIcons';

interface TouchControlsProps {
  onInput: (controls: { left?: boolean; right?: boolean; jump?: boolean; attack?: boolean; block?: boolean; down?: boolean }) => void;
  canAttack: boolean;
  stage?: GrowthStage;
  hasAxe?: boolean;
  selectedItem?: 'sword' | 'axe' | 'brush' | 'sampler';
  hasShield?: boolean;
  biome?: string;
  onRaft?: boolean;
  onPause?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  hideExtraUI?: boolean;
  onToggleHideUI?: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = React.memo(({
  onInput,
  stage = 'baby',
  hasAxe = false,
  selectedItem = 'sword',
  hasShield = false,
  biome,
  onRaft = false,
  onPause,
  isFullscreen = false,
  onToggleFullscreen,
  hideExtraUI = false,
  onToggleHideUI,
}) => {
  const [pressedState, setPressedState] = useState<{
    left: boolean;
    right: boolean;
    jump: boolean;
    attack: boolean;
    block: boolean;
    down: boolean;
  }>({
    left: false,
    right: false,
    jump: false,
    attack: false,
    block: false,
    down: false,
  });

  const setKey = useCallback((key: 'left' | 'right' | 'jump' | 'attack' | 'block' | 'down', pressed: boolean) => {
    setPressedState(prev => (prev[key] === pressed ? prev : { ...prev, [key]: pressed }));
    onInput({ [key]: pressed });
  }, [onInput]);

  const releaseAllKeys = useCallback(() => {
    setPressedState(prev => {
      if (!prev.left && !prev.right && !prev.jump && !prev.attack && !prev.block && !prev.down) {
        return prev;
      }
      return { left: false, right: false, jump: false, attack: false, block: false, down: false };
    });
    onInput({ left: false, right: false, jump: false, attack: false, block: false, down: false });
  }, [onInput]);

  // Clear all inputs on unmount, window blur, or tab switch so character never gets stuck moving
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') releaseAllKeys();
    };
    window.addEventListener('blur', releaseAllKeys);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('blur', releaseAllKeys);
      document.removeEventListener('visibilitychange', handleVisibility);
      onInput({ left: false, right: false, jump: false, attack: false, block: false, down: false });
    };
  }, [onInput, releaseAllKeys]);

  const bindTouchButton = (key: 'left' | 'right' | 'jump' | 'attack' | 'block' | 'down') => ({
    style: { touchAction: 'none' } as React.CSSProperties,
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      audio.unlock();
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore capture errors on synthetic/unsupported pointers
      }
      setKey(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setKey(key, false);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setKey(key, false);
    },
    onLostPointerCapture: () => {
      setKey(key, false);
    },
  });

  const showCrouchOrSteerDown = biome === 'desert' || onRaft || !hasShield;
  const showShieldButton = hasShield && biome !== 'desert' && !onRaft;

  // Dynamic mobile/tablet attack label:
  // - CHOP when actively holding Axe on Peckerin Coast shore
  // - BITE when Teen or Adult chicken
  // - PECK when Baby or Juvenile chicken
  const isChopping = biome === 'coast' && !onRaft && hasAxe && selectedItem === 'axe';
  const isBiteStage = stage === 'teen' || stage === 'adult';
  const attackLabel = isChopping ? 'CHOP' : isBiteStage ? 'BITE' : 'PECK';

  return (
    <div
      onClick={e => e.stopPropagation()}
      className="absolute inset-x-0 bottom-3 px-3 sm:px-6 flex items-end justify-between pointer-events-none select-none z-30 pb-safe"
    >
      {/* ═══════════════════════════════════════════════════════════════
          LEFT: HANDCRAFTED 8-BIT DIRECTIONAL PAD (LEFT ◀ & RIGHT ▶)
          ═══════════════════════════════════════════════════════════════ */}
      <div className="flex flex-col items-start gap-1.5 pointer-events-auto">
        {!hideExtraUI && (
          <div className="px-panel flex items-center gap-1.5 px-2.5 py-1 text-[7.5px] font-pixel-arcade text-amber-300">
            <span className="text-yellow-400">◀</span>
            <span className="pixel-text-outline">{onRaft ? 'RAFT SPEED' : 'MOVE PAD'}</span>
            <span className="text-yellow-400">▶</span>
          </div>
        )}

        <div className="flex items-center gap-2.5">
          {/* LEFT 8-BIT ARCADE KEYCAP */}
          <button
            type="button"
            {...bindTouchButton('left')}
            className={`px-btn w-15 h-15 sm:w-17 sm:h-17 flex flex-col items-center justify-center cursor-pointer select-none ${
              pressedState.left
                ? 'px-btn-gold px-btn-pressed'
                : 'px-btn-slate text-amber-300'
            }`}
            aria-label="Move Left"
          >
            {/* Inner pixel corner rivets */}
            <span className="pointer-events-none absolute top-1 left-1 w-1 h-1 bg-white/45" />
            <span className="pointer-events-none absolute top-1 right-1 w-1 h-1 bg-white/45" />
            <span className="pointer-events-none absolute bottom-1 left-1 w-1 h-1 bg-black/50" />
            <span className="pointer-events-none absolute bottom-1 right-1 w-1 h-1 bg-black/50" />
            <PixelArrowLeft className={`w-7 h-7 ${pressedState.left ? 'text-slate-950' : 'text-amber-300 drop-shadow-[0_2px_0_#000]'}`} />
            <span className={`text-[7.5px] font-pixel-arcade mt-0.5 ${pressedState.left ? 'text-slate-950' : 'text-amber-200 pixel-text-outline'}`}>
              LEFT
            </span>
          </button>

          {/* RIGHT 8-BIT ARCADE KEYCAP */}
          <button
            type="button"
            {...bindTouchButton('right')}
            className={`px-btn w-15 h-15 sm:w-17 sm:h-17 flex flex-col items-center justify-center cursor-pointer select-none ${
              pressedState.right
                ? 'px-btn-gold px-btn-pressed'
                : 'px-btn-slate text-amber-300'
            }`}
            aria-label="Move Right"
          >
            <span className="pointer-events-none absolute top-1 left-1 w-1 h-1 bg-white/45" />
            <span className="pointer-events-none absolute top-1 right-1 w-1 h-1 bg-white/45" />
            <span className="pointer-events-none absolute bottom-1 left-1 w-1 h-1 bg-black/50" />
            <span className="pointer-events-none absolute bottom-1 right-1 w-1 h-1 bg-black/50" />
            <PixelArrowRight className={`w-7 h-7 ${pressedState.right ? 'text-slate-950' : 'text-amber-300 drop-shadow-[0_2px_0_#000]'}`} />
            <span className={`text-[7.5px] font-pixel-arcade mt-0.5 ${pressedState.right ? 'text-slate-950' : 'text-amber-200 pixel-text-outline'}`}>
              RIGHT
            </span>
          </button>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          RIGHT: HANDCRAFTED 8-BIT ACTION BUTTONS
          - Shield / Crouch-Steer Down
          - PECK (Baby/Juvenile) -> BITE (Teen/Adult) / CHOP (Coast Axe)
          - JUMP / STEER UP
          ═══════════════════════════════════════════════════════════════ */}
      <div className="flex flex-col items-end gap-2 pointer-events-auto">
        {!hideExtraUI && (
          <div className="flex items-center gap-2">
            {onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                onPointerDown={e => e.stopPropagation()}
                className={`px-btn h-8 px-2.5 text-[7.5px] sm:text-[8.5px] flex items-center gap-1.5 cursor-pointer select-none touch-manipulation ${
                  isFullscreen ? 'px-btn-emerald' : 'px-btn-slate text-amber-300'
                }`}
                title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              >
                {isFullscreen ? <PixelExitFullscreenIcon className="w-3.5 h-3.5" /> : <PixelFullscreenIcon className="w-3.5 h-3.5 text-amber-300" />}
                <span className="pixel-text-outline">{isFullscreen ? 'EXIT FULL' : 'FULL'}</span>
              </button>
            )}

            {onPause && (
              <button
                type="button"
                onClick={onPause}
                onPointerDown={e => e.stopPropagation()}
                className="px-btn px-btn-slate h-8 px-2.5 text-slate-100 flex items-center gap-1.5 text-[7.5px] sm:text-[8.5px] cursor-pointer touch-manipulation"
                title="Pause Game"
                aria-label="Pause Game"
              >
                <PixelPauseIcon className="w-3.5 h-3.5 text-amber-300" />
                <span className="pixel-text-outline">PAUSE</span>
              </button>
            )}

            {onToggleHideUI && (
              <button
                type="button"
                onClick={onToggleHideUI}
                onPointerDown={e => e.stopPropagation()}
                className="px-btn px-btn-wood h-8 flex items-center gap-1.5 px-2.5 text-[7.5px] sm:text-[8.5px] cursor-pointer select-none touch-manipulation"
                aria-label="Hide Extra Buttons"
                title="Hide extra buttons (keeps Hearts & player controls)"
              >
                <PixelEyeOffIcon className="w-3.5 h-3.5 text-amber-200" />
                <span className="pixel-text-outline">HIDE UI</span>
              </button>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 sm:gap-2.5">
          {showShieldButton && (
            <button
              type="button"
              {...bindTouchButton('block')}
              className={`px-btn px-btn-cobalt w-14 h-14 sm:w-16 sm:h-16 flex flex-col items-center justify-center cursor-pointer ${
                pressedState.block ? 'px-btn-pressed brightness-110' : ''
              }`}
              aria-label="Shield Deflect"
            >
              <span className="pointer-events-none absolute top-1 left-1 w-1 h-1 bg-white/55" />
              <span className="pointer-events-none absolute top-1 right-1 w-1 h-1 bg-white/55" />
              <PixelShield className="w-6 h-6 drop-shadow-[0_2px_0_#000]" />
              <span className="text-[7px] font-pixel-arcade mt-0.5 pixel-text-outline">
                SHIELD
              </span>
            </button>
          )}

          {showCrouchOrSteerDown && (
            <button
              type="button"
              {...bindTouchButton('down')}
              className={`px-btn w-14 h-14 sm:w-16 sm:h-16 flex flex-col items-center justify-center cursor-pointer ${
                onRaft ? 'px-btn-cobalt' : 'px-btn-wood'
              } ${pressedState.down ? 'px-btn-pressed brightness-110' : ''}`}
              aria-label={onRaft ? 'Steer Raft Down' : 'Crouch'}
            >
              <span className="pointer-events-none absolute top-1 left-1 w-1 h-1 bg-white/50" />
              <span className="pointer-events-none absolute top-1 right-1 w-1 h-1 bg-white/50" />
              <PixelArrowDown className="w-6 h-6 text-amber-100 drop-shadow-[0_2px_0_#000]" />
              <span className="text-[7px] font-pixel-arcade mt-0.5 pixel-text-outline">
                {onRaft ? 'DOWN' : 'CROUCH'}
              </span>
            </button>
          )}

          {/* PECK (Baby/Juvenile) -> BITE (Teen/Adult) / CHOP (Axe) 8-BIT ACTION BUTTON */}
          <button
            type="button"
            {...bindTouchButton('attack')}
            className={`px-btn w-15 h-15 sm:w-17 sm:h-17 flex flex-col items-center justify-center cursor-pointer ${
              isChopping ? 'px-btn-emerald' : isBiteStage ? 'px-btn-crimson' : 'px-btn-wood'
            } ${pressedState.attack ? 'px-btn-pressed brightness-115' : ''}`}
            aria-label={attackLabel}
          >
            <span className="pointer-events-none absolute top-1 left-1 w-1.5 h-1.5 bg-white/55" />
            <span className="pointer-events-none absolute top-1 right-1 w-1.5 h-1.5 bg-white/55" />
            <span className="pointer-events-none absolute bottom-1 left-1 w-1 h-1 bg-black/45" />
            <span className="pointer-events-none absolute bottom-1 right-1 w-1 h-1 bg-black/45" />
            {isChopping ? (
              <PixelAxeIcon className="w-7 h-7 drop-shadow-[0_2px_0_#000]" />
            ) : isBiteStage ? (
              <PixelBiteIcon className="w-7 h-7 drop-shadow-[0_2px_0_#000]" />
            ) : (
              <PixelPeckIcon className="w-7 h-7 drop-shadow-[0_2px_0_#000]" />
            )}
            <span className="text-[8px] font-pixel-arcade mt-0.5 text-amber-100 pixel-text-outline">
              {attackLabel}
            </span>
          </button>

          {/* JUMP / STEER UP 8-BIT ARCADE BUTTON */}
          <button
            type="button"
            {...bindTouchButton('jump')}
            className={`px-btn px-btn-gold w-15 h-15 sm:w-17 sm:h-17 flex flex-col items-center justify-center cursor-pointer ${
              pressedState.jump ? 'px-btn-pressed brightness-110' : ''
            }`}
            aria-label={onRaft ? 'Steer Raft Up' : 'Jump'}
          >
            <span className="pointer-events-none absolute top-1 left-1 w-1.5 h-1.5 bg-white/75" />
            <span className="pointer-events-none absolute top-1 right-1 w-1.5 h-1.5 bg-white/75" />
            <span className="pointer-events-none absolute bottom-1 left-1 w-1 h-1 bg-amber-950/60" />
            <span className="pointer-events-none absolute bottom-1 right-1 w-1 h-1 bg-amber-950/60" />
            <PixelArrowUp className="w-7 h-7 text-amber-950" />
            <span className="text-[8px] font-pixel-arcade mt-0.5 text-amber-950">
              {onRaft ? 'UP' : 'JUMP'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
});
