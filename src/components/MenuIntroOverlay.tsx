import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Volume2 } from 'lucide-react';
import { audio } from '../game/audio';
import { CockADoodleSignLogo } from './CockADoodleSignLogo';

interface MenuIntroOverlayProps {
  onComplete: () => void;
}

/**
 * Full-screen cinematic pixel-art opening intro sequence for Cock a Doodle.
 * Plays an epic synthesized orchestral/16-bit fanfare while unveiling the
 * panoramic pixel-art world, dropping the wooden "Cock a Doodle" sign logo
 * with a golden sunrise burst, and transitioning seamlessly into the Main Menu.
 */
export const MenuIntroOverlay: React.FC<MenuIntroOverlayProps> = ({ onComplete }) => {
  const prefersReducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<'awaken' | 'sign_drop' | 'hold' | 'exit'>('awaken');
  const [needsAudioTap, setNeedsAudioTap] = useState(false);
  const completedRef = useRef(false);
  const fanfareStartedRef = useRef(false);

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    audio.stopEpicIntroFanfare(0.24);
    onComplete();
  };

  // Attempt to launch epic fanfare immediately; if browser suspended Web Audio
  // before first user gesture, arm a one-shot pointer/key unlock trigger.
  useEffect(() => {
    const tryStartFanfare = () => {
      if (fanfareStartedRef.current || completedRef.current) return;
      audio.unlock();
      const started = audio.playEpicIntroFanfare();
      if (started) {
        fanfareStartedRef.current = true;
        setNeedsAudioTap(false);
      } else {
        setNeedsAudioTap(true);
      }
    };

    tryStartFanfare();

    // Retry briefly in case AudioContext.resume() just settled from the login click
    const retryId = window.setTimeout(() => {
      if (!fanfareStartedRef.current && audio.isContextRunning()) {
        tryStartFanfare();
      }
    }, 120);

    const handleUserGesture = () => {
      if (!fanfareStartedRef.current) {
        audio.unlock();
        window.setTimeout(() => {
          tryStartFanfare();
        }, 30);
      }
    };

    window.addEventListener('pointerdown', handleUserGesture, { capture: true });
    window.addEventListener('keydown', handleUserGesture, { capture: true });

    return () => {
      window.clearTimeout(retryId);
      window.removeEventListener('pointerdown', handleUserGesture, { capture: true });
      window.removeEventListener('keydown', handleUserGesture, { capture: true });
    };
  }, []);

  // Choreographed intro timeline synced to the 4.6s epic fanfare
  useEffect(() => {
    if (prefersReducedMotion) {
      setPhase('hold');
      const quickDone = window.setTimeout(finishIntro, 1400);
      return () => window.clearTimeout(quickDone);
    }

    const tSign = window.setTimeout(() => setPhase('sign_drop'), 1280);
    const tHold = window.setTimeout(() => setPhase('hold'), 2750);
    const tExit = window.setTimeout(() => setPhase('exit'), 4250);
    const tDone = window.setTimeout(() => finishIntro(), 4820);

    return () => {
      window.clearTimeout(tSign);
      window.clearTimeout(tHold);
      window.clearTimeout(tExit);
      window.clearTimeout(tDone);
    };
  }, [prefersReducedMotion]);

  // Keyboard skip (Escape / Space / Enter)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        finishIntro();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const isSignVisible = phase === 'sign_drop' || phase === 'hold' || phase === 'exit';
  const isExiting = phase === 'exit';

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden select-none transition-opacity duration-500 ${
        isExiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Opening Dawn Darkness Veil (smoothly lifts to reveal the living pixel panorama!) */}
      <motion.div
        initial={{ opacity: 0.96 }}
        animate={{ opacity: phase === 'awaken' ? 0.35 : 0.08 }}
        transition={{ duration: 1.25, ease: [0.16, 1, 0.3, 1] }}
        className="absolute inset-0 bg-slate-950 pointer-events-none"
      />

      {/* Cinematic Top & Bottom Letterbox Bars */}
      <motion.div
        initial={{ y: 0 }}
        animate={{ y: isExiting ? '-100%' : '0%' }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="absolute top-0 inset-x-0 h-[9vh] min-h-[44px] bg-slate-950 border-b-2 border-amber-500/30 z-30 pointer-events-none"
      />
      <motion.div
        initial={{ y: 0 }}
        animate={{ y: isExiting ? '100%' : '0%' }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="absolute bottom-0 inset-x-0 h-[10vh] min-h-[52px] bg-slate-950 border-t-2 border-amber-500/30 z-30 flex items-center justify-between px-4 sm:px-8"
      >
        <div className="flex items-center gap-2 min-w-0">
          {needsAudioTap ? (
            <button
              type="button"
              onClick={() => {
                audio.unlock();
                if (!fanfareStartedRef.current) {
                  const ok = audio.playEpicIntroFanfare();
                  if (ok) {
                    fanfareStartedRef.current = true;
                    setNeedsAudioTap(false);
                  }
                }
              }}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 border-2 border-black font-pixel-arcade text-[8.5px] sm:text-[9.5px] font-bold shadow-[2px_2px_0_#000] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Volume2 className="w-3.5 h-3.5 shrink-0" />
              <span>TAP FOR EPIC SOUND</span>
            </button>
          ) : (
            <span className="font-pixel text-[8px] sm:text-[9px] text-amber-300/80 tracking-widest whitespace-nowrap">
              A PIXEL FARM ADVENTURE
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={finishIntro}
          className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 border-2 border-amber-400 text-yellow-300 font-pixel-arcade text-[8.5px] sm:text-[9.5px] shadow-[2px_2px_0_#000] active:translate-y-[1px] cursor-pointer whitespace-nowrap shrink-0"
        >
          SKIP INTRO →
        </button>
      </motion.div>

      {/* Center Stage: Opening Prelude -> Grand Wooden Cock a Doodle Sign Logo Drop! */}
      <div className="relative z-20 flex flex-col items-center justify-center px-4 w-full max-w-2xl pointer-events-none">
        {/* Golden Radial Sunrise Burst behind the Sign Logo on Drop */}
        {isSignVisible && (
          <motion.div
            initial={{ scale: 0.35, opacity: 0 }}
            animate={{ scale: phase === 'hold' ? 1.15 : 1.0, opacity: phase === 'sign_drop' ? 0.95 : 0.6 }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="absolute w-[340px] h-[340px] sm:w-[480px] sm:h-[480px] rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(254,240,138,0.52) 0%, rgba(251,146,60,0.22) 42%, rgba(251,146,60,0) 72%)',
            }}
            aria-hidden="true"
          />
        )}

        {/* Opening Prelude Line (before sign drops) */}
        {phase === 'awaken' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center"
          >
            <p className="font-pixel-arcade text-[10px] sm:text-xs text-amber-200 tracking-[0.22em] pixel-text-outline">
              WHEN DAWN BREAKS OVER THE COOP...
            </p>
          </motion.div>
        )}

        {/* Grand Wooden "COCK A DOODLE" Signboard Dropping with Heroic Bounce */}
        {isSignVisible && (
          <motion.div
            initial={{ y: -180, scale: 0.86, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            transition={{
              type: 'spring',
              stiffness: 230,
              damping: 16,
              mass: 0.9,
            }}
            className="relative w-full flex flex-col items-center"
          >
            {/* Pixel Golden Sparkle Glints Flanking the Wooden Sign */}
            {[
              { top: '-12px', left: '6%', delay: 0.1 },
              { top: '18%', right: '3%', delay: 0.28 },
              { bottom: '18%', left: '2%', delay: 0.42 },
              { bottom: '-6px', right: '8%', delay: 0.55 },
            ].map((sp, i) => (
              <motion.div
                key={i}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: [0, 1.25, 0.85, 1.1], opacity: [0, 1, 0.75, 1] }}
                transition={{ delay: sp.delay, duration: 0.9, repeat: Infinity, repeatType: 'reverse' }}
                className="absolute z-30 pointer-events-none"
                style={{ top: sp.top, left: sp.left, right: sp.right, bottom: sp.bottom }}
                aria-hidden="true"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 9 9"
                  style={{ imageRendering: 'pixelated' }}
                >
                  <rect x="4" y="0" width="1" height="9" fill="#fef08a" />
                  <rect x="0" y="4" width="9" height="1" fill="#fef08a" />
                  <rect x="3" y="3" width="3" height="3" fill="#ffffff" />
                </svg>
              </motion.div>
            ))}

            <CockADoodleSignLogo variant="hero" showCreator={true} />

            {/* Heroic Tagline Reveal */}
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: phase === 'hold' ? 1 : 0.85, y: 0 }}
              transition={{ delay: 0.35, duration: 0.5 }}
              className="mt-5 font-pixel-arcade text-[9px] sm:text-[11px] text-amber-100 tracking-[0.18em] pixel-text-outline text-center"
            >
              EIGHT WORLDS · ONE BRAVE FARM HERO
            </motion.p>
          </motion.div>
        )}
      </div>
    </div>
  );
};
