import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { ChevronLeft, ChevronRight, X, BookOpen } from 'lucide-react';
import { STORY_CHAPTERS, STORY_PAGES } from '../game/storybookData';

const STORY_IMAGE_MODULES = import.meta.glob<string>(
  '../assets/images/storybook/page_*.jpg',
  { eager: true, import: 'default' }
);

function getStoryPageImage(pageNumber: number): string {
  const key = `../assets/images/storybook/page_${String(pageNumber).padStart(2, '0')}.jpg`;
  return STORY_IMAGE_MODULES[key] || '';
}

interface StorybookModalProps {
  onExit: () => void;
  soundEnabled?: boolean;
}

function playPageFlipSound(enabled = true) {
  if (!enabled) return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.08);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) * 0.16;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(750, now + 0.08);
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.085);
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 150);
  } catch {
    // Ignore audio errors if blocked
  }
}

export const StorybookModal: React.FC<StorybookModalProps> = ({ onExit, soundEnabled = true }) => {
  const [pageIdx, setPageIdx] = useState<number>(0); // 0..31
  const [flipDir, setFlipDir] = useState<'next' | 'prev' | null>(null);
  const [visibleWords, setVisibleWords] = useState<number>(1);
  const touchStartXRef = useRef<number | null>(null);
  const flipTimeoutRef = useRef<number | null>(null);

  const currentPage = STORY_PAGES[pageIdx];
  const currentChapter = useMemo(
    () => STORY_CHAPTERS.find(c => c.number === currentPage.chapter) || STORY_CHAPTERS[0],
    [currentPage.chapter]
  );
  const words = useMemo(() => currentPage.text.split(' '), [currentPage.text]);
  const isRevealComplete = visibleWords >= words.length;

  // One-by-one word reveal whenever the page changes
  useEffect(() => {
    setVisibleWords(1);
    const interval = window.setInterval(() => {
      setVisibleWords(prev => {
        if (prev >= words.length) {
          window.clearInterval(interval);
          return prev;
        }
        return prev + 1;
      });
    }, 115);
    return () => window.clearInterval(interval);
  }, [pageIdx, words.length]);

  // Preload neighboring page illustrations so flipping feels instant & silky-smooth
  useEffect(() => {
    const neighbors = [currentPage.page - 1, currentPage.page + 1, currentPage.page + 2];
    for (const p of neighbors) {
      if (p >= 1 && p <= STORY_PAGES.length) {
        const src = getStoryPageImage(p);
        if (src) {
          const img = new Image();
          img.src = src;
        }
      }
    }
  }, [currentPage.page]);

  const goToPage = useCallback((targetIdx: number, dir: 'next' | 'prev') => {
    const clamped = Math.max(0, Math.min(STORY_PAGES.length - 1, targetIdx));
    if (clamped === pageIdx) return;
    playPageFlipSound(soundEnabled);
    setFlipDir(dir);
    if (flipTimeoutRef.current) window.clearTimeout(flipTimeoutRef.current);
    setPageIdx(clamped);
    flipTimeoutRef.current = window.setTimeout(() => {
      setFlipDir(null);
    }, 260);
  }, [pageIdx, soundEnabled]);

  const handlePrev = useCallback(() => {
    goToPage(pageIdx - 1, 'prev');
  }, [goToPage, pageIdx]);

  const handleNext = useCallback(() => {
    if (pageIdx < STORY_PAGES.length - 1) {
      goToPage(pageIdx + 1, 'next');
    }
  }, [goToPage, pageIdx]);

  // Keyboard navigation for laptop / computer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!isRevealComplete) {
          setVisibleWords(words.length);
        } else {
          handleNext();
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev, isRevealComplete, words.length, onExit]);

  useEffect(() => {
    return () => {
      if (flipTimeoutRef.current) window.clearTimeout(flipTimeoutRef.current);
    };
  }, []);

  // Touch swipe navigation for iPad / phone
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (delta < -45) {
      handleNext();
    } else if (delta > 45) {
      handlePrev();
    }
  };

  return (
    <div className="fixed inset-0 z-[90] bg-[radial-gradient(circle_at_top,#3b1d12_0%,#1c0e0a_55%,#0c0705_100%)] flex flex-col items-center justify-center p-2.5 sm:p-5 select-none overflow-y-auto">
      {/* Top Bar: Title + Chapter Bookmark Tabs + Close */}
      <div className="w-full max-w-5xl flex flex-wrap items-center justify-between gap-2 mb-2.5 sm:mb-3 px-1">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-red-900 border-2 border-amber-400 flex items-center justify-center shadow-[0_2px_0_#450a0a]">
            <BookOpen className="w-4 h-4 text-amber-300" />
          </div>
          <div>
            <h1 className="font-pixel-arcade text-[10px] sm:text-xs text-amber-300 tracking-wide drop-shadow-[0_2px_0_#000]">
              THE SECRET STORYBOOK
            </h1>
            <p className="font-pixel text-[8px] text-amber-100/75">
              32-Page Illustrated Pixel Chronicle
            </p>
          </div>
        </div>

        {/* Chapter Bookmark Tabs */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {STORY_CHAPTERS.map(ch => {
            const active = ch.number === currentPage.chapter;
            return (
              <button
                key={ch.number}
                type="button"
                onClick={() => goToPage(ch.startPage - 1, ch.startPage - 1 >= pageIdx ? 'next' : 'prev')}
                className={`px-2.5 py-1 rounded-t-md border-2 font-pixel-arcade text-[8px] sm:text-[9px] font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-amber-300 text-slate-950 border-amber-500 -translate-y-0.5 shadow-[0_3px_0_#78350f]'
                    : 'bg-red-950/90 text-amber-100/80 border-red-800 hover:border-amber-400 hover:text-amber-200'
                }`}
              >
                CH.{ch.number}: {ch.title.toUpperCase()}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onExit}
          className="px-3 py-1.5 rounded-lg bg-slate-900/95 hover:bg-slate-800 border-2 border-amber-400/80 text-amber-200 font-pixel-arcade text-[9px] flex items-center gap-1 shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          <span>CLOSE</span>
        </button>
      </div>

      {/* Crimson Leather-Bound Hardcover Open Book Frame (📕) */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="w-full max-w-5xl rounded-2xl bg-gradient-to-b from-red-800 via-red-900 to-red-950 p-2.5 sm:p-4 border-[4px] border-amber-600 shadow-[0_18px_50px_rgba(0,0,0,0.75),inset_0_2px_0_rgba(254,240,138,0.35)] relative"
      >
        {/* Stitched Gold Corner Clasps */}
        <div className="pointer-events-none hidden sm:block absolute top-1.5 left-1.5 w-4 h-4 border-t-2 border-l-2 border-amber-300/80 rounded-tl" />
        <div className="pointer-events-none hidden sm:block absolute top-1.5 right-1.5 w-4 h-4 border-t-2 border-r-2 border-amber-300/80 rounded-tr" />
        <div className="pointer-events-none hidden sm:block absolute bottom-1.5 left-1.5 w-4 h-4 border-b-2 border-l-2 border-amber-300/80 rounded-bl" />
        <div className="pointer-events-none hidden sm:block absolute bottom-1.5 right-1.5 w-4 h-4 border-b-2 border-r-2 border-amber-300/80 rounded-br" />

        {/* Stacked Cream Parchment Open Book Spread */}
        <div
          className={`grid grid-cols-1 md:grid-cols-2 rounded-xl overflow-hidden border-[3px] border-amber-900 bg-[#fbf1d6] shadow-[inset_0_0_30px_rgba(120,53,15,0.28)] transition-transform duration-200 ${
            flipDir === 'next' ? 'translate-x-1 opacity-95' : flipDir === 'prev' ? '-translate-x-1 opacity-95' : ''
          }`}
        >
          {/* ─── LEFT PAGE: Detailed Pixel-Art Illustration ─── */}
          <div className="relative bg-gradient-to-br from-[#fdf6e3] via-[#f7e7c0] to-[#ebd4a2] p-3.5 sm:p-5 flex flex-col justify-between border-b-2 md:border-b-0 md:border-r-2 border-amber-800/35">
            {/* Subtle center spine shadow on desktop */}
            <div className="pointer-events-none hidden md:block absolute top-0 bottom-0 right-0 w-7 bg-gradient-to-l from-amber-950/22 to-transparent" />

            {/* Chapter Ribbon Header */}
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span
                className="px-2.5 py-0.5 rounded font-pixel-arcade text-[8px] font-bold text-white shadow"
                style={{ backgroundColor: currentChapter.badgeBg, border: `1px solid ${currentChapter.accent}` }}
              >
                CHAPTER {currentPage.chapter}
              </span>
              <span className="font-pixel-arcade text-[8px] text-amber-900/85 truncate">
                {currentChapter.title}
              </span>
            </div>

            {/* High-Detail 16-Bit Pixel-Art Illustration (Matching Main Menu Banner Style!) */}
            <div
              onClick={handlePrev}
              title="Tap left page to go back"
              className="w-full aspect-[16/9] rounded-lg overflow-hidden border-[3px] border-amber-900 bg-slate-950 shadow-[0_5px_0_rgba(120,53,15,0.45)] cursor-pointer"
            >
              <img
                src={getStoryPageImage(currentPage.page)}
                alt={currentPage.caption}
                draggable={false}
                className="w-full h-full object-cover object-center block"
                style={{ imageRendering: 'pixelated' }}
              />
            </div>

            {/* Illustration Caption */}
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className="font-pixel-arcade text-[8px] sm:text-[9px] text-amber-950 font-bold truncate">
                {currentPage.caption}
              </span>
              <span className="font-pixel text-[8px] text-amber-800/75 shrink-0">
                ← LEFT PAGE
              </span>
            </div>
          </div>

          {/* ─── RIGHT PAGE: Story Text (One-by-One Word Reveal!) ─── */}
          <div
            onClick={() => {
              if (!isRevealComplete) {
                setVisibleWords(words.length);
              } else {
                handleNext();
              }
            }}
            title={isRevealComplete ? 'Click right page to flip forward' : 'Click to show full sentence'}
            className="relative bg-gradient-to-bl from-[#fdf6e3] via-[#f7e7c0] to-[#ebd4a2] p-4 sm:p-6 flex flex-col justify-between min-h-[210px] sm:min-h-[280px] cursor-pointer"
          >
            {/* Subtle center spine shadow on desktop */}
            <div className="pointer-events-none hidden md:block absolute top-0 bottom-0 left-0 w-7 bg-gradient-to-r from-amber-950/22 to-transparent" />

            {/* Top decorative divider */}
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="font-pixel text-[8px] text-amber-800/80 uppercase tracking-wider">
                {currentPage.chapterTitle}
              </span>
              <span className="font-pixel-arcade text-[9px] font-bold text-red-900 bg-amber-200/80 border border-amber-700/40 px-2 py-0.5 rounded">
                PAGE {currentPage.page} / {STORY_PAGES.length}
              </span>
            </div>

            {/* Main Sentence — One Word at a Time */}
            <div className="my-auto py-3 px-1">
              <p className="font-body text-base sm:text-lg md:text-[19px] leading-relaxed text-[#2b1810] font-semibold tracking-normal">
                {words.map((word, i) => {
                  const shown = i < visibleWords;
                  return (
                    <span
                      key={i}
                      className={`inline-block mr-[0.3em] transition-all duration-150 ${
                        shown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1'
                      }`}
                    >
                      {word}
                    </span>
                  );
                })}
              </p>
              {!isRevealComplete && (
                <p className="mt-3 font-pixel text-[8px] text-amber-800/70">
                  Tap text to show all words immediately
                </p>
              )}
            </div>

            {/* Page Footer */}
            <div className="pt-3 border-t border-amber-800/20 flex items-center justify-between gap-2">
              <span className="font-pixel text-[8px] text-amber-900/70">
                {currentPage.page === STORY_PAGES.length ? '★ THE END OF THE BOOK ★' : 'RIGHT PAGE →'}
              </span>
              <div className="w-24 sm:w-28 h-2 bg-amber-900/20 rounded-full overflow-hidden border border-amber-800/30">
                <div
                  className="h-full bg-gradient-to-r from-red-700 to-amber-500 transition-all duration-200"
                  style={{ width: `${(currentPage.page / STORY_PAGES.length) * 100}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Controls Directly Below Spread */}
        <div className="mt-3 flex items-center justify-between gap-2 sm:gap-4 px-1">
          <button
            type="button"
            onClick={handlePrev}
            disabled={pageIdx === 0}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-pixel-arcade text-[9px] sm:text-[10px] font-bold border-2 border-amber-800 shadow-[0_3px_0_#451a03] active:translate-y-0.5 flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>PREV</span>
          </button>

          <div className="text-center">
            <div className="font-pixel-arcade text-[9px] sm:text-[10px] text-amber-200">
              PAGE <span className="text-yellow-300 font-bold">{currentPage.page}</span> OF {STORY_PAGES.length}
            </div>
          </div>

          <button
            type="button"
            onClick={handleNext}
            disabled={pageIdx >= STORY_PAGES.length - 1}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-pixel-arcade text-[9px] sm:text-[10px] font-bold border-2 border-amber-800 shadow-[0_3px_0_#451a03] active:translate-y-0.5 flex items-center gap-1 cursor-pointer"
          >
            <span>NEXT</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Clear Device Flip Instructions */}
      <div className="w-full max-w-5xl mt-2.5 sm:mt-3 rounded-xl bg-slate-950/85 border border-amber-500/40 px-3.5 py-2 flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-5 text-center">
        <span className="font-pixel text-[8px] sm:text-[8.5px] text-amber-200">
          💻 <strong className="text-yellow-300">Laptop / Computer:</strong> Press <kbd className="px-1 py-0.5 bg-slate-800 border border-slate-600 rounded">←</kbd> / <kbd className="px-1 py-0.5 bg-slate-800 border border-slate-600 rounded">→</kbd> or <kbd className="px-1 py-0.5 bg-slate-800 border border-slate-600 rounded">Space</kbd>, or click the pages / buttons.
        </span>
        <span className="font-pixel text-[8px] sm:text-[8.5px] text-amber-200">
          📱 <strong className="text-yellow-300">iPad / Phone:</strong> Swipe left or right on the book, or tap <strong>PREV / NEXT</strong>.
        </span>
      </div>
    </div>
  );
};
