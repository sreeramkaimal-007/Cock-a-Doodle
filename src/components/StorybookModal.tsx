import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { ChevronLeft, ChevronRight, X, BookOpen, Sparkles } from 'lucide-react';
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
    const bufferSize = Math.floor(ctx.sampleRate * 0.11);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.2;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(680, now + 0.11);
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.115);
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 180);
  } catch {
    // Ignore audio errors if blocked
  }
}

export const StorybookModal: React.FC<StorybookModalProps> = ({ onExit, soundEnabled = true }) => {
  const [pageIdx, setPageIdx] = useState<number>(0); // 0..31
  const [flipState, setFlipState] = useState<{
    dir: 'next' | 'prev';
    fromIdx: number;
    nonce: number;
  } | null>(null);
  const [visibleWords, setVisibleWords] = useState<number>(1);
  const [imgFailed, setImgFailed] = useState<boolean>(false);
  const touchStartXRef = useRef<number | null>(null);
  const flipTimeoutRef = useRef<number | null>(null);

  const currentPage = STORY_PAGES[pageIdx];
  const currentChapter = useMemo(
    () => STORY_CHAPTERS.find(c => c.number === currentPage.chapter) || STORY_CHAPTERS[0],
    [currentPage.chapter]
  );
  const words = useMemo(() => currentPage.text.split(' '), [currentPage.text]);
  const isRevealComplete = visibleWords >= words.length;
  const fromPage = flipState ? STORY_PAGES[flipState.fromIdx] : null;

  // Reset image fallback & trigger word-by-word reveal on page change
  useEffect(() => {
    setImgFailed(false);
    setVisibleWords(1);
    const interval = window.setInterval(() => {
      setVisibleWords(prev => {
        if (prev >= words.length) {
          window.clearInterval(interval);
          return prev;
        }
        return prev + 1;
      });
    }, 105);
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
    setFlipState(prev => ({ dir, fromIdx: pageIdx, nonce: (prev?.nonce ?? 0) + 1 }));
    if (flipTimeoutRef.current) window.clearTimeout(flipTimeoutRef.current);
    setPageIdx(clamped);
    flipTimeoutRef.current = window.setTimeout(() => {
      setFlipState(null);
    }, 560);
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
    <div className="fixed inset-0 z-[90] bg-[radial-gradient(circle_at_top,#451f10_0%,#1f0e08_55%,#0b0604_100%)] flex flex-col items-center justify-center p-2.5 sm:p-5 select-none overflow-y-auto">
      {/* Top Bar: Emblem + Chapter Bookmark Tabs + Close */}
      <div className="w-full max-w-5xl flex flex-wrap items-center justify-between gap-2 mb-2.5 sm:mb-3 px-1">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 bg-gradient-to-b from-red-700 to-red-950 border-[3px] border-amber-400 flex items-center justify-center shadow-[0_3px_0_#450a0a,inset_1px_1px_0_rgba(254,240,138,0.45)]">
            <BookOpen className="w-4 h-4 text-amber-300" />
          </div>
          <div>
            <h1 className="font-pixel-arcade text-[10px] sm:text-xs text-amber-300 tracking-wide drop-shadow-[0_2px_0_#000]">
              THE SECRET STORYBOOK
            </h1>
            <p className="font-pixel text-[8px] text-amber-100/80">
              32-Page Handcrafted Pixel Chronicle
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
                className={`px-2.5 py-1.5 font-pixel-arcade text-[8px] sm:text-[9px] font-bold transition-transform cursor-pointer ${
                  active ? '-translate-y-0.5 ring-2 ring-amber-200' : 'opacity-85 hover:opacity-100'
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
          className="px-3 py-1.5 font-pixel-arcade text-[9px] flex items-center gap-1.5 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          <span>CLOSE</span>
        </button>
      </div>

      {/* Crimson Leather-Bound Hardcover Open Book Frame (with Brass Corners & Gold Bookmark Ribbon) */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="w-full max-w-5xl bg-gradient-to-b from-red-700 via-red-900 to-[#4a0808] p-2.5 sm:p-4 border-[4px] border-amber-500 shadow-[0_22px_58px_rgba(0,0,0,0.82),inset_0_2px_0_rgba(254,240,138,0.45),inset_0_-3px_0_rgba(69,10,10,0.9)] relative"
      >
        {/* Ornate Brass Corner Guards */}
        <div className="pointer-events-none hidden sm:block absolute top-1 left-1 w-5 h-5 border-t-[4px] border-l-[4px] border-amber-300 shadow-[1px_1px_0_#78350f]" />
        <div className="pointer-events-none hidden sm:block absolute top-1 right-1 w-5 h-5 border-t-[4px] border-r-[4px] border-amber-300 shadow-[-1px_1px_0_#78350f]" />
        <div className="pointer-events-none hidden sm:block absolute bottom-1 left-1 w-5 h-5 border-b-[4px] border-l-[4px] border-amber-300 shadow-[1px_-1px_0_#78350f]" />
        <div className="pointer-events-none hidden sm:block absolute bottom-1 right-1 w-5 h-5 border-b-[4px] border-r-[4px] border-amber-300 shadow-[-1px_-1px_0_#78350f]" />

        {/* Hanging Crimson & Gold Silk Bookmark Ribbon from Center Spine */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden md:block absolute top-0 left-1/2 -translate-x-1/2 z-30 w-5 h-9 bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 border-x-2 border-amber-900 shadow-md"
          style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)' }}
        />

        {/* Thick Stacked Cream Parchment Page Edge Illusion */}
        <div
          className="relative p-[4px] sm:p-[6px] bg-gradient-to-r from-[#d6bc8b] via-[#8b5a2b] to-[#d6bc8b] border-[2px] border-amber-950 shadow-[0_8px_0_#2c0a04]"
          style={{ perspective: '1600px' }}
        >
          {/* Open Book Two-Page Spread */}
          <div className="relative grid grid-cols-1 md:grid-cols-2 border-[2px] border-amber-900 bg-[#fbf1d6] overflow-hidden">
            {/* ─── LEFT PAGE: Detailed Pixel-Art Illustration ─── */}
            <div
              key={`left-${currentPage.page}`}
              className={`relative bg-gradient-to-br from-[#fdf8e7] via-[#f6e5be] to-[#e7cc94] p-3.5 sm:p-5 flex flex-col justify-between border-b-2 md:border-b-0 md:border-r-2 border-amber-900/40 ${
                flipState?.dir === 'prev' ? 'storybook-page-settle' : ''
              }`}
            >
              {/* Layered Spine Depth Shadow */}
              <div className="pointer-events-none hidden md:block absolute top-0 bottom-0 right-0 w-10 bg-gradient-to-l from-amber-950/32 via-amber-950/10 to-transparent" />
              {/* Subtle Paper Edge Lines */}
              <div className="pointer-events-none absolute top-2 bottom-2 left-1 w-[2px] bg-amber-900/15" />

              {/* Chapter Ribbon Header */}
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span
                  className="px-2.5 py-1 font-pixel-arcade text-[8px] font-bold text-white shadow-[0_2px_0_rgba(0,0,0,0.45)] flex items-center gap-1"
                  style={{ backgroundColor: currentChapter.badgeBg, border: `2px solid ${currentChapter.accent}` }}
                >
                  <Sparkles className="w-2.5 h-2.5 shrink-0" />
                  CHAPTER {currentPage.chapter}
                </span>
                <span className="font-pixel-arcade text-[8px] text-amber-950/85 truncate">
                  {currentChapter.title}
                </span>
              </div>

              {/* Clean Crisp Pixel-Art Illustration Frame */}
              <div
                onClick={handlePrev}
                title="Tap left page to flip back"
                className="w-full aspect-[16/9] overflow-hidden border-[3px] border-amber-950 bg-slate-950 shadow-[0_5px_0_rgba(120,53,15,0.45),inset_0_0_0_2px_rgba(254,240,138,0.25)] cursor-pointer relative group"
              >
                {!imgFailed ? (
                  <img
                    src={getStoryPageImage(currentPage.page)}
                    alt={currentPage.caption}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover object-center block transition-transform duration-300 group-hover:scale-[1.02]"
                    style={{
                      imageRendering: 'pixelated',
                      filter: 'contrast(1.06) saturate(1.08)',
                    }}
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-amber-900 to-slate-900 flex flex-col items-center justify-center p-4 text-center">
                    <BookOpen className="w-8 h-8 text-amber-300 mb-2" />
                    <span className="font-pixel text-[9px] text-amber-100">{currentPage.caption}</span>
                  </div>
                )}
                {/* Crisp subtle inner frame vignette */}
                <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_16px_rgba(0,0,0,0.22)]" />
              </div>

              {/* Illustration Caption */}
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-amber-900/20 pt-2">
                <span className="font-pixel-arcade text-[8px] sm:text-[9px] text-amber-950 font-bold truncate">
                  {currentPage.caption}
                </span>
                <span className="font-pixel text-[8px] text-amber-900/75 shrink-0">
                  ← FLIP BACK
                </span>
              </div>
            </div>

            {/* ─── RIGHT PAGE: Story Text (Word-by-Word Reveal) ─── */}
            <div
              key={`right-${currentPage.page}`}
              onClick={() => {
                if (!isRevealComplete) {
                  setVisibleWords(words.length);
                } else {
                  handleNext();
                }
              }}
              title={isRevealComplete ? 'Click right page to flip forward' : 'Click to show full sentence'}
              className={`relative bg-gradient-to-bl from-[#fdf8e7] via-[#f6e5be] to-[#e7cc94] p-4 sm:p-6 flex flex-col justify-between min-h-[215px] sm:min-h-[285px] cursor-pointer ${
                flipState?.dir === 'next' ? 'storybook-page-settle' : ''
              }`}
            >
              {/* Layered Spine Depth Shadow */}
              <div className="pointer-events-none hidden md:block absolute top-0 bottom-0 left-0 w-10 bg-gradient-to-r from-amber-950/32 via-amber-950/10 to-transparent" />
              {/* Subtle Paper Edge Lines */}
              <div className="pointer-events-none absolute top-2 bottom-2 right-1 w-[2px] bg-amber-900/15" />

              {/* Top Decorative Header */}
              <div className="flex items-center justify-between gap-2 mb-3 border-b border-amber-900/20 pb-2">
                <span className="font-pixel text-[8px] text-amber-900/85 uppercase tracking-wider truncate">
                  {currentPage.chapterTitle}
                </span>
                <span className="font-pixel-arcade text-[8.5px] font-bold text-red-950 bg-amber-200 border-2 border-amber-800/55 px-2 py-0.5 tabular-nums shrink-0">
                  PG {currentPage.page} / {STORY_PAGES.length}
                </span>
              </div>

              {/* Main Story Sentence — Crisp One-by-One Word Reveal */}
              <div className="my-auto py-3 px-1">
                <p className="font-body text-[15px] sm:text-lg md:text-[18.5px] leading-relaxed text-[#2b1810] font-semibold tracking-normal">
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
                  <p className="mt-3 font-pixel text-[8px] text-amber-900/75">
                    Tap page to reveal the full sentence
                  </p>
                )}
              </div>

              {/* Page Footer */}
              <div className="pt-2.5 border-t border-amber-900/20 flex items-center justify-between gap-2">
                <span className="font-pixel text-[8px] text-amber-950/80">
                  {currentPage.page === STORY_PAGES.length ? '★ THE END ★' : 'FLIP FORWARD →'}
                </span>
                <div className="w-28 sm:w-32 h-2.5 bg-amber-950/20 overflow-hidden border border-amber-900/40">
                  <div
                    className="h-full bg-gradient-to-r from-red-700 via-amber-500 to-yellow-400 transition-all duration-300"
                    style={{ width: `${(currentPage.page / STORY_PAGES.length) * 100}%` }}
                  />
                </div>
              </div>
            </div>

            {/* ─── 3D ANIMATED TURNING PAGE LEAF OVERLAY (LEFT OR RIGHT!) ─── */}
            {flipState && fromPage && flipState.dir === 'next' && (
              <div
                key={`leaf-next-${flipState.nonce}`}
                aria-hidden="true"
                className="pointer-events-none hidden md:flex flex-col justify-between p-5 absolute top-0 bottom-0 left-1/2 right-0 z-20 storybook-leaf-next bg-gradient-to-bl from-[#fdf8e7] via-[#f4e0b1] to-[#dfc185] border-l-2 border-amber-900/50 shadow-2xl overflow-hidden"
              >
                <div className="font-pixel text-[8px] text-amber-900/60 flex justify-between border-b border-amber-900/20 pb-2">
                  <span>{fromPage.chapterTitle}</span>
                  <span>PG {fromPage.page}</span>
                </div>
                <p className="font-body text-[15px] text-[#2b1810]/70 leading-relaxed line-clamp-5 my-auto">
                  {fromPage.text}
                </p>
                <div className="h-2 bg-amber-900/15" />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-l from-amber-950/20 via-transparent to-amber-950/30" />
              </div>
            )}

            {flipState && fromPage && flipState.dir === 'prev' && (
              <div
                key={`leaf-prev-${flipState.nonce}`}
                aria-hidden="true"
                className="pointer-events-none hidden md:flex flex-col justify-between p-5 absolute top-0 bottom-0 left-0 right-1/2 z-20 storybook-leaf-prev bg-gradient-to-br from-[#fdf8e7] via-[#f4e0b1] to-[#dfc185] border-r-2 border-amber-900/50 shadow-2xl overflow-hidden"
              >
                <div className="font-pixel text-[8px] text-amber-900/60 flex justify-between border-b border-amber-900/20 pb-2">
                  <span>CHAPTER {fromPage.chapter}</span>
                  <span>PG {fromPage.page}</span>
                </div>
                <div className="w-full aspect-[16/9] border-2 border-amber-950/60 bg-slate-900 overflow-hidden my-auto">
                  <img
                    src={getStoryPageImage(fromPage.page)}
                    alt=""
                    className="w-full h-full object-cover opacity-90"
                    style={{ imageRendering: 'pixelated' }}
                  />
                </div>
                <div className="font-pixel text-[8px] text-amber-950/70 truncate">{fromPage.caption}</div>
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-amber-950/20 via-transparent to-amber-950/30" />
              </div>
            )}
          </div>
        </div>

        {/* Navigation Controls Directly Below Book */}
        <div className="mt-3.5 flex items-center justify-between gap-2 sm:gap-4 px-1">
          <button
            type="button"
            onClick={handlePrev}
            disabled={pageIdx === 0}
            className="min-h-[42px] px-4 py-2 font-pixel-arcade text-[9px] sm:text-[10px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>PREV</span>
          </button>

          <div className="text-center">
            <div className="font-pixel-arcade text-[9px] sm:text-[10px] text-amber-200 tabular-nums">
              PAGE <span className="text-yellow-300 font-bold">{currentPage.page}</span> OF {STORY_PAGES.length}
            </div>
            <div className="font-pixel text-[8px] text-amber-200/75 mt-0.5">
              {currentChapter.title}
            </div>
          </div>

          <button
            type="button"
            onClick={handleNext}
            disabled={pageIdx >= STORY_PAGES.length - 1}
            className="min-h-[42px] px-4 py-2 font-pixel-arcade text-[9px] sm:text-[10px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span>NEXT</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Clear Device Flip Instructions */}
      <div className="w-full max-w-5xl mt-2.5 sm:mt-3 bg-slate-950/90 border-2 border-amber-500/45 px-3.5 py-2 flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-5 text-center shadow-[0_4px_0_rgba(0,0,0,0.65)]">
        <span className="font-pixel text-[8px] sm:text-[8.5px] text-amber-200">
          💻 <strong className="text-yellow-300">Laptop / Computer:</strong> Press <kbd className="px-1 py-0.5 bg-slate-800 border border-slate-600">←</kbd> / <kbd className="px-1 py-0.5 bg-slate-800 border border-slate-600">→</kbd> or <kbd className="px-1 py-0.5 bg-slate-800 border border-slate-600">Space</kbd>, or click pages / buttons.
        </span>
        <span className="font-pixel text-[8px] sm:text-[8.5px] text-amber-200">
          📱 <strong className="text-yellow-300">iPad / Phone:</strong> Swipe left or right on the book, or tap <strong>PREV / NEXT</strong>.
        </span>
      </div>
    </div>
  );
};
