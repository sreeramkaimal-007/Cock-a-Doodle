import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import hatchShot from '../assets/images/cj_old_hatch_1798397151602.jpg';
import startShot from '../assets/images/cj_old_start_1798397174084.jpg';
import jumpShot from '../assets/images/cj_old_jump_1798397173998.jpg';
import doorShot from '../assets/images/cj_old_door_1798397175880.jpg';

interface OldPrototypeGameProps {
  soundEnabled: boolean;
  onExit: () => void;
}

interface ArchiveScreenshot {
  id: string;
  tag: string;
  shortLabel: string;
  title: string;
  caption: string;
  src: string;
  alt: string;
}

const ARCHIVE_SHOTS: ArchiveScreenshot[] = [
  {
    id: 'hatch',
    tag: 'SNAP 01',
    shortLabel: 'Egg Hatch',
    title: 'Opening Egg Hatch Cutscene',
    caption: 'No main menu at all—you loaded straight inside the nailed wooden plank wall and watched the little chick hatch right out of the egg.',
    src: hatchShot,
    alt: 'Early Chick Jumpers opening egg hatching cutscene in front of a nailed wooden plank wall',
  },
  {
    id: 'start',
    tag: 'SNAP 02',
    shortLabel: 'LVL 1',
    title: 'First Room — Moving Platforms & Exit Door',
    caption: 'No sky, no clouds, no enemies, no spikes, no flags—just nailed wooden planks, moving platforms on dotted tracks, and a wooden EXIT door.',
    src: startShot,
    alt: 'Early Chick Jumpers level 1 with the baby chick, moving wooden platforms, and an exit door against a nailed plank wall',
  },
  {
    id: 'jump',
    tag: 'SNAP 03',
    shortLabel: 'Jump Test',
    title: 'Mid-Jump Over the Moving Platforms',
    caption: 'The same simple yellow chick hopping between sliding wooden ledges toward the door on the right, with plain flat colors and raw pixels.',
    src: jumpShot,
    alt: 'Early Chick Jumpers level 2 showing the baby chick jumping between moving platforms toward the exit door',
  },
  {
    id: 'door',
    tag: 'SNAP 04',
    shortLabel: 'Exit Door',
    title: 'Reaching the Wooden Exit Door',
    caption: 'Opening the plain wooden EXIT door to step straight into the next room—before bosses, coops, shops, or Cock-a-Doodle ever existed.',
    src: doorShot,
    alt: 'Early Chick Jumpers baby chick standing in the open wooden exit door ready for the next room',
  },
];

export const OldPrototypeGame: React.FC<OldPrototypeGameProps> = ({ onExit }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);

  const activeShot = ARCHIVE_SHOTS[activeIndex];

  const goPrev = () => {
    setActiveIndex(prev => (prev - 1 + ARCHIVE_SHOTS.length) % ARCHIVE_SHOTS.length);
  };

  const goNext = () => {
    setActiveIndex(prev => (prev + 1) % ARCHIVE_SHOTS.length);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setActiveIndex(prev => (prev - 1 + ARCHIVE_SHOTS.length) % ARCHIVE_SHOTS.length);
      } else if (e.key === 'ArrowRight') {
        setActiveIndex(prev => (prev + 1) % ARCHIVE_SHOTS.length);
      } else if (e.key === 'Escape') {
        if (zoomed) {
          setZoomed(false);
        } else {
          onExit();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomed, onExit]);

  return (
    <div className="fixed inset-0 z-[70] bg-gradient-to-b from-slate-950 via-stone-900 to-amber-950/35 flex flex-col pt-14 overflow-y-auto select-none">
      {/* Pinned Top Bar to leave the old archive and return to the current game */}
      <div className="fixed top-0 inset-x-0 z-[75] flex items-center justify-between gap-2 bg-slate-950/95 border-b-2 border-amber-400 px-3 sm:px-5 py-2 shadow-[0_2px_14px_rgba(0,0,0,0.65)]">
        <span className="font-pixel-arcade text-[9px] sm:text-[11px] font-bold text-slate-200 truncate">
          LOST ARCHIVE · <span className="text-yellow-300">CHICK JUMPERS</span>
        </span>
        <button
          type="button"
          onClick={onExit}
          className="px-3 py-1.5 bg-gradient-to-r from-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 border-2 border-amber-700 text-slate-950 font-pixel-arcade text-[9px] sm:text-[10px] font-bold shadow-[0_2px_0_#78350f] active:translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          ← BACK TO CURRENT GAME
        </button>
      </div>

      {/* Main Gallery Container */}
      <div className="w-full max-w-4xl mx-auto flex-1 flex flex-col items-center justify-center px-3 sm:px-6 py-4 gap-4">
        {/* Heading */}
        <div className="text-center">
          <div className="inline-block px-3 py-1 mb-2 rounded-full bg-fuchsia-950/80 border border-fuchsia-400/70 font-pixel-arcade text-[8px] sm:text-[9px] text-fuchsia-200 tracking-wider">
            ★ UNCOVERED SECRET · {activeIndex + 1} / {ARCHIVE_SHOTS.length} ★
          </div>
          <h1 className="font-pixel-arcade text-base sm:text-xl text-yellow-300 font-bold drop-shadow-[0_2px_0_#3b1302]">
            CHICK JUMPERS — EARLY SNAPSHOTS
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-300 font-body mt-1 max-w-xl mx-auto">
            Recreated snapshots of the very first Chick Jumpers: straight from the egg into a nailed wooden plank room with moving platforms and an exit door.
          </p>
        </div>

        {/* Main Polaroid-Style Screenshot Frame */}
        <div className="w-full bg-slate-950/90 border-2 border-amber-300/80 rounded-2xl p-2.5 sm:p-3.5 shadow-[0_0_40px_rgba(251,191,36,0.2),0_6px_0_#1e1b4b]">
          <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-slate-900 border-2 border-slate-700 group">
            <img
              src={activeShot.src}
              alt={activeShot.alt}
              onClick={() => setZoomed(true)}
              className="w-full h-full object-cover cursor-zoom-in"
              style={{ imageRendering: 'pixelated' }}
            />

            {/* Zoom button */}
            <button
              type="button"
              onClick={() => setZoomed(true)}
              aria-label="Zoom screenshot"
              className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-slate-950/80 hover:bg-slate-900 border border-slate-500 text-slate-200 cursor-pointer transition-opacity opacity-90 hover:opacity-100"
            >
              <Maximize2 className="w-4 h-4" />
            </button>

            {/* Prev / Next arrows overlaid on edges */}
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous screenshot"
              className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-xl bg-slate-950/80 hover:bg-slate-900 border-2 border-amber-300/70 text-yellow-200 shadow-[0_2px_0_#000] active:translate-y-[-48%] cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next screenshot"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-xl bg-slate-950/80 hover:bg-slate-900 border-2 border-amber-300/70 text-yellow-200 shadow-[0_2px_0_#000] active:translate-y-[-48%] cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Caption Footer */}
          <div className="pt-3 px-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-left">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/60 font-pixel-arcade text-[8px] text-amber-200">
                  {activeShot.tag}
                </span>
                <h2 className="font-pixel-arcade text-[10.5px] sm:text-xs text-yellow-200 font-bold">
                  {activeShot.title}
                </h2>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 font-body mt-1 leading-snug">
                {activeShot.caption}
              </p>
            </div>
          </div>
        </div>

        {/* Clickable Thumbnail Strip */}
        <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {ARCHIVE_SHOTS.map((shot, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <button
                key={shot.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`group rounded-xl overflow-hidden border-2 transition-all cursor-pointer text-left bg-slate-950/90 ${
                  isSelected
                    ? 'border-yellow-300 shadow-[0_0_18px_rgba(250,204,21,0.45),0_3px_0_#78350f] -translate-y-0.5'
                    : 'border-slate-700 hover:border-amber-400/70 opacity-80 hover:opacity-100'
                }`}
              >
                <div className="aspect-video w-full overflow-hidden bg-slate-900">
                  <img
                    src={shot.src}
                    alt={shot.alt}
                    className="w-full h-full object-cover"
                    style={{ imageRendering: 'pixelated' }}
                  />
                </div>
                <div className="px-2 py-1.5 flex items-center justify-between gap-1">
                  <span className={`font-pixel-arcade text-[7.5px] font-bold ${isSelected ? 'text-yellow-300' : 'text-slate-300'}`}>
                    {shot.tag}
                  </span>
                  <span className="text-[9px] text-slate-400 truncate">
                    {shot.shortLabel}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Fullscreen Zoom Modal */}
      {zoomed && (
        <div
          className="fixed inset-0 z-[95] bg-black/94 flex items-center justify-center p-3 sm:p-6 cursor-zoom-out"
          onClick={() => setZoomed(false)}
        >
          <button
            type="button"
            onClick={() => setZoomed(false)}
            aria-label="Close zoom"
            className="fixed top-4 right-4 z-[96] p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border-2 border-amber-400 text-yellow-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={activeShot.src}
            alt={activeShot.alt}
            onClick={e => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-xl border-2 border-amber-300 shadow-2xl cursor-default"
            style={{ imageRendering: 'pixelated' }}
          />
        </div>
      )}
    </div>
  );
};
