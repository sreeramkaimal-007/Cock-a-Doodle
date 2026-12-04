import React, { useEffect, useRef, useState } from 'react';
import { Award, X } from 'lucide-react';

export interface AdInterstitialRequest {
  id: number;
  reason: 'achievement_level_clear' | 'achievement_evolution';
  title: string;
  subtitle: string;
}

const AD_SCRIPT_SRC =
  '//massivesalad.com/bzXKV/s.dDG_lb0/YZWkck/ieVmS9XuAZvUZl/kRPlT/cM2iO-TIEYynNdDPk/trNEz/YX5EMsTEI/1ZMZwv';
const SKIP_COUNTDOWN_SECONDS = 3;

interface AdInterstitialModalProps {
  request: AdInterstitialRequest | null;
  onClose: () => void;
}

export const AdInterstitialModal: React.FC<AdInterstitialModalProps> = ({
  request,
  onClose,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(SKIP_COUNTDOWN_SECONDS);
  const [adRendered, setAdRendered] = useState<boolean>(false);
  const scriptHostRef = useRef<HTMLDivElement | null>(null);
  const injectedRequestIdRef = useRef<number | null>(null);

  // Countdown timer before the interstitial can be closed
  useEffect(() => {
    if (!request) return;
    setSecondsLeft(SKIP_COUNTDOWN_SECONDS);
    setAdRendered(false);

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [request]);

  // Inject the ad script inside the interstitial slot whenever a new ad request opens
  useEffect(() => {
    if (!request || !scriptHostRef.current) return;
    if (injectedRequestIdRef.current === request.id) return;
    injectedRequestIdRef.current = request.id;

    const host = scriptHostRef.current;
    host.replaceChildren();

    const anchor = document.createElement('span');
    host.appendChild(anchor);

    const observer = new MutationObserver(() => {
      const hasCreative = Array.from(host.children).some(
        (child) => child !== anchor && child.tagName !== 'SCRIPT'
      );
      if (hasCreative) {
        setAdRendered(true);
      }
    });
    observer.observe(host, { childList: true, subtree: true });

    const s = document.createElement('script') as HTMLScriptElement & {
      settings?: Record<string, unknown>;
    };
    s.settings = {};
    s.src = AD_SCRIPT_SRC;
    s.async = true;
    s.referrerPolicy = 'no-referrer-when-downgrade';
    anchor.parentNode?.insertBefore(s, anchor);

    return () => {
      observer.disconnect();
      host.replaceChildren();
    };
  }, [request]);

  // Allow Escape key to close once countdown finishes
  useEffect(() => {
    if (!request) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && secondsLeft === 0) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [request, secondsLeft, onClose]);

  if (!request) return null;

  const canClose = secondsLeft === 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sponsored Interstitial Advertisement"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 pointer-events-auto"
      onClick={(e) => {
        e.stopPropagation();
        if (canClose && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md bg-slate-900 border-2 border-slate-700 shadow-2xl overflow-hidden text-slate-100">
        {/* Top Interstitial Header Bar */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-slate-950 border-b border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-400 min-w-0">
            <span className="font-bold text-amber-300 tracking-wide shrink-0">Ad</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-200 whitespace-nowrap shrink-0">Sponsored</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="truncate hidden sm:inline text-slate-400">Achievement</span>
          </div>

          <button
            type="button"
            disabled={!canClose}
            onClick={onClose}
            className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
              canClose
                ? 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 cursor-pointer'
                : 'bg-slate-900 text-slate-400 border border-slate-800 cursor-not-allowed'
            }`}
            aria-label={canClose ? 'Close advertisement' : `Wait ${secondsLeft} seconds to close`}
          >
            {canClose ? (
              <>
                <X className="w-3.5 h-3.5" />
                <span>Close Ad</span>
              </>
            ) : (
              <span className="tabular-nums">Close in {secondsLeft}s</span>
            )}
          </button>
        </div>

        {/* Trigger Context Banner */}
        <div className="px-4 py-3 bg-slate-900 border-b border-slate-800/80 flex items-center gap-3">
          <div className="w-9 h-9 flex items-center justify-center shrink-0 border bg-amber-950/70 border-amber-600/70 text-amber-300">
            <Award className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-pixel text-[10px] sm:text-[11px] text-white truncate">
              {request.title}
            </div>
            <div className="text-xs text-slate-400 truncate mt-0.5">
              {request.subtitle}
            </div>
          </div>
        </div>

        {/* Interstitial Ad Creative Slot */}
        <div className="relative min-h-[260px] w-full bg-slate-950 flex flex-col items-center justify-center p-5">
          <div
            ref={scriptHostRef}
            className="w-full flex flex-col items-center justify-center"
          />

          {!adRendered && (
            <div className="w-full flex flex-col items-center text-center gap-2 py-3 pointer-events-none">
              <p className="text-sm font-semibold text-white">Sponsored Break</p>
              <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
                Celebrating your in-game achievement. Your adventure will resume shortly.
              </p>
            </div>
          )}
        </div>

        {/* Bottom Action Footer */}
        <div className="px-4 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-400">
            {canClose ? 'Ready to return to game' : 'Intermission · Game paused'}
          </span>

          <button
            type="button"
            disabled={!canClose}
            onClick={onClose}
            className={`min-h-[40px] px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
              canClose
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            {canClose ? 'Continue Game' : `Wait ${secondsLeft}s`}
          </button>
        </div>
      </div>
    </div>
  );
};
