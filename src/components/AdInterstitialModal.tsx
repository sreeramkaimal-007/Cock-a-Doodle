import React, { useEffect, useRef, useState } from 'react';
import { Award, Clock, ExternalLink, Sparkles, X, Zap } from 'lucide-react';

export interface AdInterstitialRequest {
  id: number;
  reason: 'achievement_level_clear' | 'achievement_evolution';
  title: string;
  subtitle: string;
}

const AD_SCRIPT_SRC =
  '//massivesalad.com/bzXKV/s.dDG_lb0/YZWkck/ieVmS9XuAZvUZl/kRPlT/cM2iO-TIEYynNdDPk/trNEz/YX5EMsTEI/1ZMZwv';
const SKIP_COUNTDOWN_SECONDS = 20;

interface SponsoredCard {
  id: string;
  eyebrow: string;
  headline: string;
  copy: string;
  cta: string;
  accentFrom: string;
  accentTo: string;
  badgeColor: string;
}

const SPONSORED_CARDS: SponsoredCard[] = [
  {
    id: 'spotlight_arcade',
    eyebrow: 'Sponsored Feature',
    headline: 'Discover Fast Retro Adventures',
    copy: 'Tap below to visit our sponsor showcase while your next stage loads right up.',
    cta: 'Check Out Sponsor',
    accentFrom: '#f59e0b',
    accentTo: '#dc2626',
    badgeColor: '#fef08a',
  },
  {
    id: 'spotlight_gear',
    eyebrow: 'Sponsored Spotlight',
    headline: 'Level Up Your Gaming Setup',
    copy: 'Quick partner highlight — tap to explore deals and support free indie arcade updates.',
    cta: 'Explore Partner Offer',
    accentFrom: '#06b6d4',
    accentTo: '#2563eb',
    badgeColor: '#bae6fd',
  },
  {
    id: 'spotlight_boost',
    eyebrow: 'Sponsored Partner',
    headline: 'More Free Worlds Coming Soon',
    copy: 'Checking out sponsors helps keep Roostria, skins, and new bosses free to play.',
    cta: 'Visit Sponsor Page',
    accentFrom: '#10b981',
    accentTo: '#047857',
    badgeColor: '#bbf7d0',
  },
];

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
  const [cardIndex, setCardIndex] = useState<number>(0);
  const [sponsorInteracted, setSponsorInteracted] = useState<boolean>(false);
  const scriptHostRef = useRef<HTMLDivElement | null>(null);
  const injectedRequestIdRef = useRef<number | null>(null);

  // 20-second mandatory countdown before close/continue buttons appear
  useEffect(() => {
    if (!request) return;
    setSecondsLeft(SKIP_COUNTDOWN_SECONDS);
    setAdRendered(false);
    setSponsorInteracted(false);
    setCardIndex(request.id % SPONSORED_CARDS.length);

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

  // Fast rotating sponsored showcase cards every 5 seconds while fallback is visible
  useEffect(() => {
    if (!request || adRendered) return;
    const rot = window.setInterval(() => {
      setCardIndex((prev) => (prev + 1) % SPONSORED_CARDS.length);
    }, 5000);
    return () => window.clearInterval(rot);
  }, [request, adRendered]);

  // Inject the external ad script inside the interstitial slot immediately on open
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

  // Allow Escape key to close strictly after the 20s countdown finishes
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
  const elapsed = SKIP_COUNTDOWN_SECONDS - secondsLeft;
  const progressPct = Math.min(100, (elapsed / SKIP_COUNTDOWN_SECONDS) * 100);
  const activeCard = SPONSORED_CARDS[cardIndex];

  const handleSponsorClick = () => {
    setSponsorInteracted(true);
    // Focus/trigger any real anchor injected by the ad script if present
    const realLink = scriptHostRef.current?.querySelector('a[href]') as HTMLAnchorElement | null;
    if (realLink) {
      realLink.click();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sponsored Interstitial Advertisement"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 backdrop-blur-sm p-3 sm:p-4 pointer-events-auto"
      onClick={(e) => {
        e.stopPropagation();
        if (canClose && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md px-panel border-[4px] border-amber-500 shadow-[0_22px_60px_rgba(0,0,0,0.85),0_0_28px_rgba(245,158,11,0.22)] overflow-hidden text-slate-100">
        {/* Top Header Bar: NO buttons at all while secondsLeft > 0 */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#090d16] border-b-2 border-amber-500/40">
          <div className="flex items-center gap-2 text-[11px] min-w-0">
            <span className="font-pixel-arcade text-[9px] text-amber-300 tracking-wide shrink-0">
              AD
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="font-pixel text-[10px] text-slate-200 whitespace-nowrap shrink-0">
              Sponsored
            </span>
          </div>

          {canClose ? (
            <button
              type="button"
              onClick={onClose}
              className="ad-reveal-pop min-h-[38px] px-3 py-1.5 font-pixel-arcade text-[9px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Close advertisement"
            >
              <X className="w-3.5 h-3.5" />
              <span>CLOSE AD</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 text-[10px] font-pixel text-amber-200 tabular-nums shrink-0">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>{secondsLeft}s</span>
            </div>
          )}
        </div>

        {/* Animated 20-Second Progress Strip */}
        <div className="w-full h-2.5 bg-slate-950 border-b border-slate-800 overflow-hidden">
          <div
            className="h-full ad-progress-stripe transition-all duration-1000 ease-linear"
            style={{
              width: `${progressPct}%`,
              backgroundColor: canClose ? '#22c55e' : '#facc15',
            }}
          />
        </div>

        {/* Achievement Context Strip */}
        <div className="px-4 py-2.5 bg-slate-900/95 border-b border-slate-800 flex items-center gap-3">
          <div className="w-9 h-9 flex items-center justify-center shrink-0 border-2 bg-amber-950/80 border-amber-400 text-amber-300 shadow-[inset_1px_1px_0_rgba(255,255,255,0.2)]">
            <Award className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-pixel-arcade text-[9.5px] sm:text-[10px] text-yellow-200 truncate">
              {request.title}
            </div>
            <div className="font-pixel text-[9px] text-slate-300 truncate mt-0.5">
              {request.subtitle}
            </div>
          </div>
          <Zap className="w-4 h-4 text-amber-400 shrink-0" />
        </div>

        {/* Interstitial Ad Creative Slot (Fast, Vibrant, High-Engagement) */}
        <div className="relative min-h-[268px] w-full bg-[#070b14] flex flex-col items-center justify-center p-4 sm:p-5 overflow-hidden">
          {/* Subtle decorative radial spotlight */}
          <div
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              background: `radial-gradient(circle at 50% 25%, ${activeCard.accentFrom}, transparent 68%)`,
            }}
          />

          <div
            ref={scriptHostRef}
            className="relative z-10 w-full flex flex-col items-center justify-center"
          />

          {!adRendered && (
            <div
              key={activeCard.id}
              className="relative z-10 w-full p-4 border-2 border-amber-400/70 bg-slate-900/95 shadow-[inset_2px_2px_0_rgba(255,255,255,0.12),0_6px_0_#020617] flex flex-col items-center text-center gap-3 ad-reveal-pop"
            >
              <div
                className="w-full py-1.5 px-3 font-pixel-arcade text-[8.5px] text-white tracking-wider border-b-2 border-black/40 flex items-center justify-center gap-1.5"
                style={{
                  backgroundImage: `linear-gradient(90deg, ${activeCard.accentFrom}, ${activeCard.accentTo})`,
                }}
              >
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>{activeCard.eyebrow}</span>
              </div>

              <p
                className="font-pixel-arcade text-[12px] sm:text-[13px] leading-snug"
                style={{ color: activeCard.badgeColor }}
              >
                {activeCard.headline}
              </p>

              <p className="font-pixel text-[9.5px] sm:text-[10px] text-slate-200 leading-relaxed max-w-xs">
                {activeCard.copy}
              </p>

              {/* Clear, honest interactive Sponsored CTA (kept visible so players can tap the ad!) */}
              <button
                type="button"
                onClick={handleSponsorClick}
                className="mt-1 min-h-[42px] px-5 py-2.5 font-pixel-arcade text-[9.5px] font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{sponsorInteracted ? 'SPONSOR NOTED — THANK YOU!' : activeCard.cta}</span>
                {!sponsorInteracted && <ExternalLink className="w-3.5 h-3.5 shrink-0" />}
              </button>

              {/* Subtle 3-slide progress dots */}
              <div className="flex items-center gap-2 pt-1">
                {SPONSORED_CARDS.map((card, i) => (
                  <span
                    key={card.id}
                    aria-hidden="true"
                    className={`h-1.5 transition-all ${
                      i === cardIndex ? 'w-6 bg-amber-300' : 'w-2 bg-slate-600'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Footer: ZERO Close/Continue buttons until the 20s countdown finishes */}
        <div className="px-4 py-3 bg-[#090d16] border-t-2 border-amber-500/40 flex items-center justify-between gap-3 min-h-[60px]">
          <span className="font-pixel text-[9.5px] text-slate-300">
            {canClose
              ? 'Ad finished — ready to jump back in!'
              : `Sponsored break · Buttons appear in ${secondsLeft}s`}
          </span>

          {canClose && (
            <button
              type="button"
              onClick={onClose}
              className="ad-reveal-pop min-h-[42px] px-4 py-2 font-pixel-arcade text-[9.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              CONTINUE GAME
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
