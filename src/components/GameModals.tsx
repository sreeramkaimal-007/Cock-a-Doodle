import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { 
  Play, RotateCcw, Menu as MenuIcon, Volume2, Music,
  Lock, Check, Trophy, Shield, Sword, X, ChevronRight, ChevronUp, ChevronDown,
  Flame, Zap, HelpCircle, Settings,
  Star, Heart, Sparkles, Map, Scroll, Award, Store, Palette, BookOpen, Smile, Pencil, FlaskConical, Droplets
} from 'lucide-react';
import { GameScreen, SaveData, GrowthStage, ChickenGender, ArmorType, CombArmorType, SwordType } from '../game/types';
import { LEVELS } from '../game/levels';
import { Renderer } from '../game/renderer';
import {
  getQuestsWithStatus,
  getBadgesWithStatus,
  countUnclaimedQuests,
  getBuyAllProgress,
  getDiscoveredWorldsProgress,
  getDefeatAllProgress,
  getSoNoisyProgress,
  getSlayerProgress,
  getEmoterOfAllProgress,
  getDumbWaysToDieProgress,
  getDumbWaysToDieIndex,
  getMasteryOfTheGreatProgress,
  getSorryClosedProgress,
  getFamiliarKeyProgress,
  getGottaGetThemAllProgress,
} from '../game/quests';
import { getDailyChallengesWithStatus } from '../game/dailyChallenges';
import { getBestiaryProgress } from '../game/bestiary';
import {
  RARITY_META,
  getSampleProgress,
  getSampleInventoryEntries,
  getTotalOwnedSampleCount,
  getTotalOwnedSampleValue,
} from '../game/samples';
import { audio } from '../game/audio';
import { CHICKEN_SKINS, getSkinDefinition } from '../game/skins';
import { EMOTES, MAX_EMOTE_MILESTONE_PURCHASES, getNextEmoteMilestone, getShopPurchaseCount, getUnlockedEmotes, isEmoteUnlocked, getNewlyUnlockedEmotes } from '../game/emotes';
import { BadgeItem } from '../game/types';
import { 
  PixelQuestIcon, PixelChick, PixelJuvenile, PixelRooster, 
  PixelHen, PixelCrown, PixelBell, PixelLock, PixelSecret,
  PixelCoins, PixelShop
} from './PixelIcons';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';
import { BestiaryView } from './BestiaryView';
import { SampleIndexView } from './SampleIndexView';
import { BobbyEarningsModal } from './BobbyEarningsModal';
import { PixelEmoteIcon } from './PixelEmoteIcons';
import { DailyQuestPanel } from './DailyQuestPanel';
import { MenuFullBackground } from './MenuSideArt';
import { CockADoodleSignLogo } from './CockADoodleSignLogo';
import { MenuIntroOverlay } from './MenuIntroOverlay';
import { PixelAvatarDisplay } from './ProfileCustomizerModal';
import { getNameStyleMeta, getBannerThemeMeta } from '../game/profile';
import { DeathMessage, DeathIconType, getDeathCauseMeta, pickDeathMessage } from '../game/deathMessages';

interface ModalProps {
  currentScreen: GameScreen;
  saveData: SaveData;
  activeLevelId: number;
  coinsEarned: number;
  evolutionStage: GrowthStage | null;
  renderer?: Renderer | null;
  foundBadge?: BadgeItem | null;
  farmerAlreadyDefeatedFinale?: boolean;
  onDismissFoundBadge?: () => void;
  onStartGame: (levelId?: number, watchIntro?: boolean) => void;
  onStartNewRun?: () => void;
  onSelectGender: (gender: ChickenGender) => void;
  onResume: () => void;
  onRestartLevel: () => void;
  onRetryLevel?: () => void;
  onReplayLevel?: () => void;
  onRespawn?: () => void;
  restartLoadingKind?: 'reincarnation' | 'restart' | 'retry' | 'replay' | 'respawn';
  onNextLevel: () => void;
  onSelectLevel: (levelId: number) => void;
  onReturnToMenu: () => void;
  onOpenScreen: (screen: GameScreen) => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onSfxVolumeChange?: (volume: number) => void;
  onMusicVolumeChange?: (volume: number) => void;
  onToggleGore?: () => void;
  onResetProgress: () => void;
  onClaimQuest?: (questId: string, rewardCoins: number) => void;
  onClaimDailyChallenge?: (challengeId: string, rewardCoins: number) => void;
  onClaimDailyAllBonus?: () => void;
  onPurchaseUpgrade?: (cost: number, itemType: 'heart' | 'speed' | 'jump' | 'magnet' | 'revive' | 'lucky_corn' | 'iron_beak' | 'glider' | 'plumage' | 'armor' | 'sword' | 'shield', tierValue?: string) => boolean;
  onMarkShopVisited?: () => void;
  onClaimBossReward?: () => void;
  onClaimReptilianReward?: () => void;
  onFinishWorldLoading?: () => void;
  onFinishRestartLoading?: () => void;
  onFinishDeathLoading?: () => void;
  onToggleShopStatus?: () => void;
  onBuySkin?: (skinId: string, cost: number) => boolean;
  onEquipSkin?: (skinId: string) => void;
  onUnlockSkin?: (skinId: string, autoEquip?: boolean) => void;
  onChangeDifficulty?: (diff: 'easy' | 'normal' | 'hard') => void;
  currentUser?: { email?: string | null; displayName?: string | null; uid?: string; emailVerified?: boolean } | null;
  onLogOut?: () => void;
  onOpenProfileCustomizer?: () => void;
  deathMessage?: DeathMessage | null;
  isMenuIntroPlaying?: boolean;
  onFinishMenuIntro?: () => void;
  onReplayMenuIntro?: () => void;
  pendingNextLevelAfterShop?: number | null;
  onContinueNextLevelFromShop?: () => void;
  onSellSamples?: (sampleId: string | 'all') => number;
  onUnlockSampler?: () => void;
  onBestiarySoundPlayed?: (soundKey: string) => void;
  onBuyBobbyPellet?: (type: 'regular' | 'exotic' | 'enchanting', mode: 'one' | 'all') => { bought: number; reason?: 'no_stock' | 'no_coins' };
  onConsumeOwnedBobbyPellet?: (type: 'regular' | 'exotic' | 'enchanting') => boolean;
  onAwardBobbyCoins?: (type: 'regular' | 'exotic' | 'enchanting', coins: number) => void;
  onCheckBobbyRestock?: () => boolean;
  onOpenOldGame?: () => void;
}

const DeathCauseEmblem: React.FC<{ iconType: DeathIconType; accentColor: string }> = ({ iconType, accentColor }) => {
  switch (iconType) {
    case 'lightning':
      return (
        <svg viewBox="0 0 12 12" className="w-7 h-7" style={{ shapeRendering: 'crispEdges' }}>
          <rect x="6" y="1" width="3" height="2" fill="#fef08a" />
          <rect x="5" y="3" width="3" height="2" fill="#fde047" />
          <rect x="3" y="5" width="6" height="2" fill="#38bdf8" />
          <rect x="4" y="7" width="3" height="2" fill="#fde047" />
          <rect x="3" y="9" width="2" height="2" fill="#fef08a" />
        </svg>
      );
    case 'cactus':
      return (
        <svg viewBox="0 0 12 12" className="w-7 h-7" style={{ shapeRendering: 'crispEdges' }}>
          <rect x="5" y="1" width="2" height="10" fill="#4ade80" />
          <rect x="2" y="4" width="2" height="4" fill="#22c55e" />
          <rect x="3" y="6" width="2" height="2" fill="#22c55e" />
          <rect x="8" y="3" width="2" height="4" fill="#22c55e" />
          <rect x="7" y="5" width="2" height="2" fill="#22c55e" />
          <rect x="1" y="4" width="1" height="1" fill="#fef08a" />
          <rect x="10" y="4" width="1" height="1" fill="#fef08a" />
          <rect x="4" y="2" width="1" height="1" fill="#fef08a" />
          <rect x="7" y="2" width="1" height="1" fill="#fef08a" />
        </svg>
      );
    case 'fire':
      return (
        <svg viewBox="0 0 12 12" className="w-7 h-7" style={{ shapeRendering: 'crispEdges' }}>
          <rect x="5" y="1" width="2" height="2" fill="#fef08a" />
          <rect x="4" y="3" width="4" height="2" fill="#fb923c" />
          <rect x="3" y="5" width="6" height="4" fill="#ef4444" />
          <rect x="4" y="6" width="4" height="3" fill="#facc15" />
          <rect x="5" y="8" width="2" height="2" fill="#ffffff" />
          <rect x="4" y="9" width="4" height="2" fill="#dc2626" />
        </svg>
      );
    case 'boulder':
      return (
        <svg viewBox="0 0 12 12" className="w-7 h-7" style={{ shapeRendering: 'crispEdges' }}>
          <rect x="3" y="2" width="6" height="8" fill="#64748b" />
          <rect x="2" y="3" width="8" height="6" fill="#94a3b8" />
          <rect x="3" y="3" width="3" height="2" fill="#cbd5e1" />
          <rect x="5" y="5" width="1" height="3" fill="#1e293b" />
          <rect x="6" y="7" width="2" height="1" fill="#1e293b" />
        </svg>
      );
    case 'spikes':
      return (
        <svg viewBox="0 0 12 12" className="w-7 h-7" style={{ shapeRendering: 'crispEdges' }}>
          <rect x="1" y="9" width="10" height="2" fill="#475569" />
          <rect x="2" y="6" width="2" height="3" fill="#cbd5e1" />
          <rect x="2" y="4" width="1" height="2" fill="#f8fafc" />
          <rect x="5" y="5" width="2" height="4" fill="#cbd5e1" />
          <rect x="5" y="2" width="1" height="3" fill="#f8fafc" />
          <rect x="8" y="6" width="2" height="3" fill="#cbd5e1" />
          <rect x="9" y="4" width="1" height="2" fill="#f8fafc" />
        </svg>
      );
    case 'poison':
      return (
        <svg viewBox="0 0 12 12" className="w-7 h-7" style={{ shapeRendering: 'crispEdges' }}>
          <rect x="3" y="3" width="6" height="5" fill="#4ade80" />
          <rect x="4" y="2" width="4" height="1" fill="#86efac" />
          <rect x="4" y="8" width="4" height="2" fill="#22c55e" />
          <rect x="4" y="5" width="1.5" height="2" fill="#052e16" />
          <rect x="6.5" y="5" width="1.5" height="2" fill="#052e16" />
          <rect x="2" y="1" width="1" height="1" fill="#a3e635" />
          <rect x="9" y="2" width="1" height="1" fill="#a3e635" />
        </svg>
      );
    case 'fall':
      return (
        <svg viewBox="0 0 12 12" className="w-7 h-7" style={{ shapeRendering: 'crispEdges' }}>
          <rect x="5" y="1" width="2" height="6" fill="#e879f9" />
          <rect x="3" y="6" width="6" height="2" fill="#c084fc" />
          <rect x="4" y="8" width="4" height="1" fill="#a855f7" />
          <rect x="5" y="9" width="2" height="2" fill="#f5d0fe" />
          <rect x="2" y="2" width="1" height="3" fill="#ffffff" />
          <rect x="9" y="2" width="1" height="3" fill="#ffffff" />
        </svg>
      );
    case 'crown':
      return (
        <svg viewBox="0 0 12 12" className="w-7 h-7" style={{ shapeRendering: 'crispEdges' }}>
          <rect x="1" y="7" width="10" height="3" fill="#f59e0b" />
          <rect x="1" y="4" width="2" height="3" fill="#facc15" />
          <rect x="5" y="2" width="2" height="5" fill="#fef08a" />
          <rect x="9" y="4" width="2" height="3" fill="#facc15" />
          <rect x="5" y="8" width="2" height="1" fill="#ef4444" />
          <rect x="2" y="8" width="1" height="1" fill="#10b981" />
          <rect x="9" y="8" width="1" height="1" fill="#10b981" />
        </svg>
      );
    case 'shark':
      return (
        <svg viewBox="0 0 12 12" className="w-7 h-7" style={{ shapeRendering: 'crispEdges' }}>
          <rect x="5" y="2" width="3" height="2" fill="#38bdf8" />
          <rect x="4" y="4" width="5" height="2" fill="#0ea5e9" />
          <rect x="2" y="6" width="8" height="3" fill="#0284c7" />
          <rect x="3" y="9" width="1" height="1" fill="#ffffff" />
          <rect x="5" y="9" width="1" height="1" fill="#ffffff" />
          <rect x="7" y="9" width="1" height="1" fill="#ffffff" />
        </svg>
      );
    case 'alligator':
      return (
        <svg viewBox="0 0 12 12" className="w-7 h-7" style={{ shapeRendering: 'crispEdges' }}>
          <rect x="2" y="3" width="4" height="2" fill="#15803d" />
          <rect x="1" y="5" width="10" height="2" fill="#22c55e" />
          <rect x="2" y="4" width="2" height="1" fill="#4ade80" />
          <rect x="4" y="4" width="1" height="1" fill="#facc15" />
          <rect x="9" y="5" width="1" height="1" fill="#14532d" />
          <rect x="2" y="7" width="8" height="1" fill="#14532d" />
          <rect x="3" y="7" width="1" height="1" fill="#ffffff" />
          <rect x="5" y="7" width="1" height="1" fill="#ffffff" />
          <rect x="7" y="7" width="1" height="1" fill="#ffffff" />
          <rect x="9" y="7" width="1" height="1" fill="#ffffff" />
          <rect x="2" y="8" width="8" height="2" fill="#15803d" />
          <rect x="2" y="9" width="7" height="1" fill="#bbf7d0" />
        </svg>
      );
    case 'drown':
      return (
        <svg viewBox="0 0 12 12" className="w-7 h-7" style={{ shapeRendering: 'crispEdges' }}>
          <rect x="4" y="1" width="2" height="2" fill="#bae6fd" />
          <rect x="7" y="2" width="1" height="1" fill="#e0f2fe" />
          <rect x="3" y="4" width="1" height="1" fill="#e0f2fe" />
          <rect x="2" y="5" width="4" height="2" fill="#92400e" />
          <rect x="7" y="6" width="3" height="1" fill="#b45309" />
          <rect x="0" y="7" width="12" height="2" fill="#0284c7" />
          <rect x="1" y="7" width="3" height="1" fill="#38bdf8" />
          <rect x="6" y="7" width="4" height="1" fill="#38bdf8" />
          <rect x="0" y="9" width="12" height="3" fill="#0369a1" />
        </svg>
      );
    case 'farmer':
      return (
        <svg viewBox="0 0 12 12" className="w-7 h-7" style={{ shapeRendering: 'crispEdges' }}>
          <rect x="3" y="2" width="6" height="3" fill="#facc15" />
          <rect x="1" y="5" width="10" height="2" fill="#eab308" />
          <rect x="3" y="4" width="6" height="1" fill="#dc2626" />
          <rect x="3" y="7" width="6" height="3" fill="#fed7aa" />
          <rect x="4" y="8" width="1" height="1" fill="#1e293b" />
          <rect x="7" y="8" width="1" height="1" fill="#1e293b" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 12 12" className="w-7 h-7" style={{ shapeRendering: 'crispEdges' }}>
          <rect x="2" y="2" width="2" height="2" fill={accentColor} />
          <rect x="3" y="4" width="2" height="2" fill={accentColor} />
          <rect x="4" y="6" width="2" height="2" fill={accentColor} />
          <rect x="5" y="8" width="2" height="2" fill={accentColor} />
          <rect x="6" y="2" width="2" height="2" fill="#ffffff" />
          <rect x="7" y="4" width="2" height="2" fill={accentColor} />
          <rect x="8" y="6" width="2" height="2" fill={accentColor} />
        </svg>
      );
  }
};

// Tablet and Mobile Ultra-Loose Continuous Smooth Scroll Buttons
const TabletScrollButtons: React.FC<{
  containerRef: React.RefObject<HTMLDivElement | null>;
  className?: string;
  step?: number;
}> = ({ containerRef, className = '', step = 320 }) => {
  const animFrameRef = useRef<number | null>(null);
  const isHoldingRef = useRef<boolean>(false);
  const velocityRef = useRef<number>(0);

  const scrollElement = (delta: number, smooth = true) => {
    const el = containerRef.current;
    if (!el) return;
    let didScroll = false;
    // Check if the element itself can scroll
    if (el.scrollHeight > el.clientHeight + 2) {
      el.scrollBy({ top: delta, behavior: smooth ? 'smooth' : 'auto' });
      didScroll = true;
    }
    // Check if the parent element can scroll
    if (el.parentElement && el.parentElement.scrollHeight > el.parentElement.clientHeight + 2) {
      el.parentElement.scrollBy({ top: delta, behavior: smooth ? 'smooth' : 'auto' });
      didScroll = true;
    }
    // Check query selector for any overflow child container
    const scrollChild = el.querySelector<HTMLElement>('.overflow-y-auto');
    if (scrollChild && scrollChild.scrollHeight > scrollChild.clientHeight + 2) {
      scrollChild.scrollBy({ top: delta, behavior: smooth ? 'smooth' : 'auto' });
      didScroll = true;
    }
    // Fallback: unconditional scroll on both
    if (!didScroll) {
      el.scrollBy({ top: delta, behavior: smooth ? 'smooth' : 'auto' });
      if (el.parentElement) el.parentElement.scrollBy({ top: delta, behavior: smooth ? 'smooth' : 'auto' });
    }
  };

  const startContinuousScroll = (direction: 'up' | 'down') => {
    isHoldingRef.current = true;
    velocityRef.current = direction === 'up' ? -20 : 20;

    const loop = () => {
      if (!isHoldingRef.current) return;
      scrollElement(velocityRef.current, false);
      animFrameRef.current = requestAnimationFrame(loop);
    };

    // Snappy immediate loose jump on touch start
    scrollElement(direction === 'up' ? -step : step, true);

    // If held down, glide smoothly and loosely without stiffness
    setTimeout(() => {
      if (isHoldingRef.current && !animFrameRef.current) {
        animFrameRef.current = requestAnimationFrame(loop);
      }
    }, 120);
  };

  const stopContinuousScroll = () => {
    isHoldingRef.current = false;
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, []);

  return (
    <div className={`flex items-center justify-center gap-2 py-1 select-none pointer-events-auto z-20 ${className}`}>
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          startContinuousScroll('up');
        }}
        onPointerUp={stopContinuousScroll}
        onPointerLeave={stopContinuousScroll}
        onPointerCancel={stopContinuousScroll}
        onClick={() => scrollElement(-step, true)}
        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-yellow-500/25 via-slate-900/95 to-yellow-500/25 hover:from-yellow-400 hover:to-amber-500 active:from-yellow-300 active:to-yellow-400 border-2 border-yellow-400 text-yellow-300 active:text-slate-950 font-pixel-arcade text-[8.5px] sm:text-[9.5px] shadow-[0_3px_10px_rgba(245,158,11,0.35)] active:scale-95 transition-all cursor-pointer touch-manipulation"
        title="Scroll Up (Tap or Hold to Glide)"
        aria-label="Scroll Up"
      >
        <ChevronUp className="w-3.5 h-3.5 stroke-[3] text-yellow-400" />
        <span>SCROLL UP</span>
      </button>
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          startContinuousScroll('down');
        }}
        onPointerUp={stopContinuousScroll}
        onPointerLeave={stopContinuousScroll}
        onPointerCancel={stopContinuousScroll}
        onClick={() => scrollElement(step, true)}
        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-yellow-500/25 via-slate-900/95 to-yellow-500/25 hover:from-yellow-400 hover:to-amber-500 active:from-yellow-300 active:to-yellow-400 border-2 border-yellow-400 text-yellow-300 active:text-slate-950 font-pixel-arcade text-[8.5px] sm:text-[9.5px] shadow-[0_3px_10px_rgba(245,158,11,0.35)] active:scale-95 transition-all cursor-pointer touch-manipulation"
        title="Scroll Down (Tap or Hold to Glide)"
        aria-label="Scroll Down"
      >
        <ChevronDown className="w-3.5 h-3.5 stroke-[3] text-yellow-400" />
        <span>SCROLL DOWN</span>
      </button>
    </div>
  );
};

// Mini animated chicken model canvas preview component
const ChickenPreviewCanvas: React.FC<{
  gender: ChickenGender;
  stage: GrowthStage;
  armor?: ArmorType;
  combArmor?: CombArmorType;
  sword?: SwordType;
  skin?: string;
  renderer?: Renderer | null;
  size?: number;
}> = ({ gender, stage, armor = 'none', combArmor = 'none', sword = 'none', skin = 'classic', renderer, size = 120 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const localRendererRef = useRef<Renderer | null>(null);

  useEffect(() => {
    let animId: number;
    const startTime = performance.now();

    const render = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const time = (now - startTime) / 1000;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Radial pedestal glow
      const grad = ctx.createRadialGradient(
        canvas.width / 2, canvas.height * 0.72, 4,
        canvas.width / 2, canvas.height * 0.72, canvas.width * 0.46
      );
      if (gender === 'rooster') {
        grad.addColorStop(0, 'rgba(245, 158, 11, 0.35)');
        grad.addColorStop(0.65, 'rgba(245, 158, 11, 0.12)');
        grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      } else {
        grad.addColorStop(0, 'rgba(244, 63, 94, 0.35)');
        grad.addColorStop(0.65, 'rgba(244, 63, 94, 0.12)');
        grad.addColorStop(1, 'rgba(244, 63, 94, 0)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Circular pedestal base
      ctx.fillStyle = gender === 'rooster' ? '#78350f' : '#881337';
      ctx.beginPath();
      ctx.ellipse(canvas.width / 2, canvas.height * 0.76, canvas.width * 0.35, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = gender === 'rooster' ? '#fde047' : '#fda4af';
      ctx.beginPath();
      ctx.ellipse(canvas.width / 2, canvas.height * 0.75, canvas.width * 0.32, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Render model with automatic renderer fallback
      let activeRenderer = renderer;
      if (!activeRenderer) {
        if (!localRendererRef.current) {
          localRendererRef.current = new Renderer(canvas);
        }
        activeRenderer = localRendererRef.current;
      }

      if (activeRenderer) {
        const scale = stage === 'adult' ? 1.4 : (stage === 'teen' ? 1.6 : (stage === 'juvenile' ? 1.8 : 2.0));
        activeRenderer.renderCharacterModel(
          ctx,
          canvas.width / 2,
          canvas.height * 0.52,
          gender,
          stage,
          armor,
          sword,
          {
            facing: 'right',
            scale,
            time,
            isMoving: false,
            isJumping: false,
            isAttacking: false,
            skin,
            combArmor,
          }
        );
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [gender, stage, armor, combArmor, sword, skin, renderer]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className="rounded-2xl bg-slate-950/70 border border-slate-700/60 shadow-inner block mx-auto"
    />
  );
};

// --- Official Cock a Doodle Static Emblem Logo Badge ---
export const CrackingEggLogoCanvas: React.FC<{
  size?: number;
}> = ({ size = 120 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // High DPI scaling for ultra-crisp static rendering
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 4;

    ctx.clearRect(0, 0, size, size);

    // 1. Circular Crest Mask
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    // Deep royal shield background gradient
    const bgGrad = ctx.createRadialGradient(cx, cy * 0.75, 4, cx, cy, radius);
    bgGrad.addColorStop(0, '#78350f');     // Warm glowing amber center
    bgGrad.addColorStop(0.35, '#451a03');   // Deep mahogany
    bgGrad.addColorStop(0.7, '#1e1b4b');    // Royal deep navy
    bgGrad.addColorStop(1, '#090815');      // Midnight slate border
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    // Static radiant sunburst rays (completely still)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.15)';
    for (let r = 0; r < 12; r++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, (r * Math.PI) / 6 - 0.1, (r * Math.PI) / 6 + 0.1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Golden ambient core glow
    const coreGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius * 0.85);
    coreGlow.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
    coreGlow.addColorStop(0.45, 'rgba(245, 158, 11, 0.22)');
    coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = coreGlow;
    ctx.fillRect(0, 0, size, size);

    // 2. Crossed Hero Knight Swords (Behind Rooster)
    const drawSword = (angle: number) => {
      ctx.save();
      ctx.translate(cx, cy + 6);
      ctx.rotate(angle);

      // Steel blade
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(-3, -38);
      ctx.lineTo(0, -48);
      ctx.lineTo(3, -38);
      ctx.lineTo(3, 10);
      ctx.lineTo(-3, 10);
      ctx.closePath();
      ctx.fill();

      // Blade center fuller & shadow
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(3, -38);
      ctx.lineTo(3, 10);
      ctx.lineTo(0, 10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-0.75, -44, 1.5, 50);

      // Golden crossguard
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(-10, 9, 20, 4, 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-8, 9.5, 16, 1.5);

      // Ruby in crossguard center
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(0, 11, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Leather hilt
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-2, 13, 4, 11);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-2, 15, 4, 1.5);
      ctx.fillRect(-2, 19, 4, 1.5);

      // Golden pommel
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 26, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-1, 25, 1.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    drawSword(-Math.PI / 4);
    drawSword(Math.PI / 4);

    // 3. Proud Rooster (Cock a Doodle) Hero Portrait
    // A. Arching Sickle Tail Feathers (Left Side)
    // Emerald Green Tail
    ctx.fillStyle = '#047857';
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 22);
    ctx.bezierCurveTo(cx - 40, cy + 8, cx - 44, cy - 22, cx - 22, cy - 34);
    ctx.bezierCurveTo(cx - 30, cy - 14, cx - 24, cy + 6, cx - 8, cy + 24);
    ctx.closePath();
    ctx.fill();

    // Peacock Blue Tail Feather
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy + 24);
    ctx.bezierCurveTo(cx - 48, cy + 18, cx - 48, cy - 8, cx - 30, cy - 22);
    ctx.bezierCurveTo(cx - 38, cy - 4, cx - 32, cy + 12, cx - 10, cy + 26);
    ctx.closePath();
    ctx.fill();

    // Cyan highlight sheen on tail
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy + 18);
    ctx.bezierCurveTo(cx - 36, cy + 6, cx - 40, cy - 18, cx - 24, cy - 30);
    ctx.stroke();

    // B. Heroic Chest and Shoulder (Navy Armor with Gold Trim)
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy + 12);
    ctx.quadraticCurveTo(cx - 4, cy + 42, cx + 24, cy + 40);
    ctx.quadraticCurveTo(cx + 34, cy + 28, cx + 22, cy + 12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 14);
    ctx.quadraticCurveTo(cx - 2, cy + 38, cx + 22, cy + 36);
    ctx.quadraticCurveTo(cx + 30, cy + 26, cx + 18, cy + 14);
    ctx.closePath();
    ctx.fill();

    // Breast feathers / armor scalloping
    ctx.fillStyle = '#334155';
    for (let f = 0; f < 3; f++) {
      ctx.beginPath();
      ctx.arc(cx + 2 + f * 7, cy + 26, 4, 0, Math.PI);
      ctx.fill();
    }

    // C. Fiery Golden Neck Hackles (Flowing Feathers)
    // Dark amber background hackles
    ctx.fillStyle = '#9a3412';
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - 8);
    ctx.lineTo(cx - 18, cy + 18);
    ctx.lineTo(cx - 4, cy + 14);
    ctx.lineTo(cx - 8, cy + 24);
    ctx.lineTo(cx + 8, cy + 16);
    ctx.lineTo(cx + 6, cy + 24);
    ctx.lineTo(cx + 20, cy + 14);
    ctx.lineTo(cx + 14, cy - 6);
    ctx.closePath();
    ctx.fill();

    // Vibrant Orange Hackles
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 6);
    ctx.lineTo(cx - 14, cy + 14);
    ctx.lineTo(cx - 2, cy + 12);
    ctx.lineTo(cx - 4, cy + 20);
    ctx.lineTo(cx + 8, cy + 14);
    ctx.lineTo(cx + 4, cy + 20);
    ctx.lineTo(cx + 16, cy + 12);
    ctx.lineTo(cx + 12, cy - 4);
    ctx.closePath();
    ctx.fill();

    // Golden Yellow Hackle Highlights
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy - 4);
    ctx.lineTo(cx - 10, cy + 10);
    ctx.lineTo(cx - 1, cy + 8);
    ctx.lineTo(cx - 1, cy + 16);
    ctx.lineTo(cx + 7, cy + 10);
    ctx.lineTo(cx + 12, cy + 8);
    ctx.lineTo(cx + 10, cy - 2);
    ctx.closePath();
    ctx.fill();

    // D. Head Profile (Facing Right)
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(cx + 2, cy - 10, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(cx + 4, cy - 11, 12, 0, Math.PI * 2);
    ctx.fill();

    // Silky White Earlobe
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(cx - 2, cy - 7, 4.5, 6, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.stroke();

    // E. Glorious 5-Point Crimson Rooster Crown Comb
    // Shaded base comb
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 15);
    ctx.lineTo(cx - 15, cy - 25);
    ctx.lineTo(cx - 9, cy - 22);
    ctx.lineTo(cx - 6, cy - 31);
    ctx.lineTo(cx - 1, cy - 23);
    ctx.lineTo(cx + 5, cy - 33);
    ctx.lineTo(cx + 9, cy - 23);
    ctx.lineTo(cx + 15, cy - 29);
    ctx.lineTo(cx + 16, cy - 19);
    ctx.lineTo(cx + 20, cy - 21);
    ctx.lineTo(cx + 18, cy - 12);
    ctx.closePath();
    ctx.fill();

    // Scarlet Red Comb Body
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy - 14);
    ctx.lineTo(cx - 14, cy - 24);
    ctx.lineTo(cx - 8, cy - 21);
    ctx.lineTo(cx - 5, cy - 30);
    ctx.lineTo(cx - 1, cy - 22);
    ctx.lineTo(cx + 5, cy - 32);
    ctx.lineTo(cx + 8, cy - 22);
    ctx.lineTo(cx + 14, cy - 28);
    ctx.lineTo(cx + 15, cy - 18);
    ctx.lineTo(cx + 19, cy - 20);
    ctx.lineTo(cx + 17, cy - 12);
    ctx.closePath();
    ctx.fill();

    // Vibrant Red Comb Highlights
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy - 28);
    ctx.lineTo(cx - 1, cy - 21);
    ctx.lineTo(cx + 5, cy - 30);
    ctx.lineTo(cx + 8, cy - 21);
    ctx.lineTo(cx + 13, cy - 26);
    ctx.lineTo(cx + 13, cy - 16);
    ctx.closePath();
    ctx.fill();

    // Comb Tip Shines
    ctx.fillStyle = '#fca5a5';
    ctx.beginPath();
    ctx.arc(cx - 13.5, cy - 23.5, 1.2, 0, Math.PI * 2);
    ctx.arc(cx - 4.5, cy - 29.5, 1.2, 0, Math.PI * 2);
    ctx.arc(cx + 5, cy - 31.5, 1.4, 0, Math.PI * 2);
    ctx.arc(cx + 14, cy - 27.5, 1.2, 0, Math.PI * 2);
    ctx.arc(cx + 18.5, cy - 19.5, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // F. Ruby Wattle Hanging Under Beak
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.ellipse(cx + 7, cy - 1, 5, 8.5, 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(cx + 6.5, cy - 1.5, 4, 7.5, 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f87171';
    ctx.beginPath();
    ctx.ellipse(cx + 5.5, cy - 2, 1.8, 4, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // G. Sharp Golden Hero Beak
    // Upper mandible
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(cx + 8, cy - 14);
    ctx.lineTo(cx + 26, cy - 9);
    ctx.lineTo(cx + 9, cy - 7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(cx + 8, cy - 13);
    ctx.lineTo(cx + 25, cy - 9);
    ctx.lineTo(cx + 9, cy - 9.5);
    ctx.closePath();
    ctx.fill();

    // Beak shine
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx + 11, cy - 12);
    ctx.lineTo(cx + 22, cy - 9.5);
    ctx.lineTo(cx + 12, cy - 10.5);
    ctx.closePath();
    ctx.fill();

    // Lower mandible
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.moveTo(cx + 9, cy - 7);
    ctx.lineTo(cx + 21, cy - 8.5);
    ctx.lineTo(cx + 9, cy - 4.5);
    ctx.closePath();
    ctx.fill();

    // Mouth line
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + 8, cy - 7.5);
    ctx.lineTo(cx + 24, cy - 9);
    ctx.stroke();

    // Nostril slit
    ctx.fillStyle = '#78350f';
    ctx.fillRect(cx + 11, cy - 12, 1.5, 1);

    // H. Fierce Hero Champion Eye
    // Eye socket shadow
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.ellipse(cx + 4, cy - 12, 5, 4.5, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Eyeball base (White)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx + 4, cy - 12, 4, 3.5, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Fiery Amber Iris
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.arc(cx + 5, cy - 12, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Black Pupil
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx + 5.5, cy - 12, 1.6, 0, Math.PI * 2);
    ctx.fill();

    // White Star Glint / Sparkle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + 5, cy - 13, 0.9, 0, Math.PI * 2);
    ctx.arc(cx + 6.2, cy - 11.2, 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Hero eyebrow ridge
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 15);
    ctx.quadraticCurveTo(cx + 5, cy - 17, cx + 9, cy - 14);
    ctx.stroke();

    // I. Hero Collar & Ruby Gem Crest
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(cx + 4, cy + 22, 16, 4, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(cx + 4, cy + 21, 14, 2.5, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Ruby Pendant
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(cx + 4, cy + 23);
    ctx.lineTo(cx + 7, cy + 27);
    ctx.lineTo(cx + 4, cy + 32);
    ctx.lineTo(cx + 1, cy + 27);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx + 3, cy + 25, 1.5, 2);

    ctx.restore(); // end circular mask

    // 4. Ornate Static Golden Ring Border with Star Rivets
    ctx.save();
    // Outer shadow rim
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Brilliant golden ring
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Inner bright yellow highlight
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 1.8, 0, Math.PI * 2);
    ctx.stroke();

    // 8 Cardinal and Ordinal Star Rivets on the Golden Ring
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const rx = cx + Math.cos(angle) * radius;
      const ry = cy + Math.sin(angle) * radius;

      // Ruby/Gold alternating studs
      ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#fde047';
      ctx.beginPath();
      ctx.arc(rx, ry, i % 2 === 0 ? 2.5 : 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rx - 0.75, ry - 0.75, 1.5, 1.5);
    }

    ctx.restore();
  }, [size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className="rounded-full shadow-[0_0_28px_rgba(245,158,11,0.45)] block border-2 border-yellow-500/70 select-none"
      title="Cock a Doodle Official Hero Logo"
    />
  );
};

// --- Detailed Silkie Chicken Master Merchant Portrait Canvas ---
const SilkiePortraitCanvas: React.FC<{ size?: number; isSpeaking?: boolean }> = ({ size = 64, isSpeaking = false }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let animId: number;
    const startTime = performance.now();

    const render = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const time = (now - startTime) / 1000;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);

      const cx = size / 2;
      const cy = size / 2;

      ctx.clearRect(0, 0, size, size);

      // Warm sunlit royal-amber studio backdrop with glowing sunburst halo
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, size, size);

      const grad = ctx.createRadialGradient(cx, cy * 0.85, 3, cx, cy, size * 0.6);
      grad.addColorStop(0, '#fefce8');
      grad.addColorStop(0.38, '#fbbf24');
      grad.addColorStop(0.76, '#b45309');
      grad.addColorStop(1, '#3b0f26');
      ctx.fillStyle = grad;
      ctx.fillRect(1, 1, size - 2, size - 2);

      // Rotating crisp golden sunburst rays behind Silkie Sam
      ctx.save();
      ctx.translate(cx, cy - 2);
      ctx.rotate(time * 0.14);
      ctx.fillStyle = 'rgba(254, 249, 195, 0.16)';
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        const a1 = (i / 8) * Math.PI * 2;
        const a2 = a1 + 0.24;
        ctx.lineTo(Math.cos(a1) * size * 0.85, Math.sin(a1) * size * 0.85);
        ctx.lineTo(Math.cos(a2) * size * 0.85, Math.sin(a2) * size * 0.85);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Soft luminous rim halo behind Sam
      ctx.fillStyle = 'rgba(254, 249, 195, 0.28)';
      ctx.beginPath();
      ctx.arc(cx, cy - 1, size * 0.39, 0, Math.PI * 2);
      ctx.fill();

      // Silkie Chicken Body: Ultra-fluffy snowy white cloud plumage with crisp outline & shaded depth
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(cx, cy + 18, 20.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(cx, cy + 18, 18.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(cx - 2.5, cy + 15.5, 16.2, 0, Math.PI * 2);
      ctx.fill();

      // Fluffy shoulder feather puffs with subtle slate rim
      const puffs = [
        [-13, 12, 8.2], [13, 12, 8.2], [-6.5, 18, 7.2], [6.5, 18, 7.2], [0, 22, 8.2]
      ];
      puffs.forEach(([px, py, pr]) => {
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(cx + px, cy + py + 0.8, pr + 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx + px, cy + py, pr, 0, Math.PI * 2);
        ctx.fill();
      });

      // Royal crimson-and-gold merchant waistcoat collar peek at bottom
      ctx.fillStyle = '#7f1d1d';
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 17, cy + 31);
      ctx.lineTo(cx - 10, cy + 20);
      ctx.lineTo(cx, cy + 25);
      ctx.lineTo(cx + 10, cy + 20);
      ctx.lineTo(cx + 17, cy + 31);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gold embroidered trim on waistcoat
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy + 21);
      ctx.lineTo(cx, cy + 25.5);
      ctx.lineTo(cx + 10, cy + 21);
      ctx.stroke();

      // Dark Slate Face & Beak (Iconic Silkie characteristic: melanistic skin with subtle cool sheen)
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 12.2, 11.2, 0, 0, Math.PI * 2);
      ctx.fill();

      const faceGrad = ctx.createRadialGradient(cx - 3, cy - 2, 2, cx, cy + 2, 12);
      faceGrad.addColorStop(0, '#475569');
      faceGrad.addColorStop(0.6, '#1e293b');
      faceGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = faceGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 11, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Signature Turquoise / Sky-Blue Earlobe (Biological hallmark with luminous sheen & crisp rim)
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(cx - 7.1, cy + 4.1, 4.7, 5.7, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0891b2';
      ctx.beginPath();
      ctx.ellipse(cx - 7, cy + 4, 3.9, 4.9, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.ellipse(cx - 7.3, cy + 3.5, 3.0, 3.8, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cffafe';
      ctx.beginPath();
      ctx.arc(cx - 8, cy + 2.1, 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Friendly sparkling merchant eye with warm gold monocle frame!
      const isBlinking = isSpeaking ? (Math.sin(time * 12) > 0.88) : false;
      if (!isBlinking) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(cx + 2, cy - 1, 4.7, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(cx + 2.6, cy - 1, 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(cx + 2.9, cy - 0.5, 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx + 1.8, cy - 2.3, 1.35, 0, Math.PI * 2);
        ctx.arc(cx + 3.5, cy - 0.1, 0.7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Happy squint while chirping
        ctx.strokeStyle = '#fef9c3';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(cx + 2, cy - 1, 3.3, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      }

      // Stylish 24K gold merchant monocle + delicate chain
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx + 2.1, cy - 1, 5.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(cx - 2.8, cy + 1.5);
      ctx.quadraticCurveTo(cx - 4.5, cy + 10, cx - 2, cy + 19);
      ctx.stroke();

      // Animated beak chatter when speaking (crisp dark outline + glossy highlight)
      const mouthFlap = isSpeaking ? Math.abs(Math.sin(time * 18)) * 2.5 : 0;
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.moveTo(cx + 7.5, cy - 0.6);
      ctx.lineTo(cx + 18.2, cy + 3.5 - mouthFlap * 0.3);
      ctx.lineTo(cx + 7.5, cy + 7.6 + mouthFlap);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(cx + 8, cy);
      ctx.lineTo(cx + 17, cy + 3.5 - mouthFlap * 0.3);
      ctx.lineTo(cx + 8, cy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 8, cy + 4 + mouthFlap * 0.5);
      ctx.lineTo(cx + 15, cy + 4.5 + mouthFlap * 0.8);
      ctx.lineTo(cx + 8, cy + 7 + mouthFlap);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(cx + 8.5, cy + 1.6, 5.2, 1.1);

      // Walnut / Mulberry Comb under crest with glossy ruby sheen
      ctx.fillStyle = '#4a044e';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 7, 5.4, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a21caf';
      ctx.beginPath();
      ctx.ellipse(cx - 1.2, cy - 7.8, 2.2, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glorious Fluffy Silkie Pom-Pom Crest (Crown of clouds with dark outline & speech bounce!)
      const bob = isSpeaking ? Math.sin(time * 14) * 1.2 : 0;
      const crestPuffs = [
        [0, -14 + bob, 9], [-8, -12 + bob, 8], [8, -12 + bob, 8],
        [-5, -18 + bob, 7], [5, -18 + bob, 7], [0, -21 + bob, 6],
        [-12, -7 + bob, 6], [12, -7 + bob, 6]
      ];
      // Outer crisp ink silhouette
      crestPuffs.forEach(([px, py, pr]) => {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(cx + px, cy + py, pr + 2, 0, Math.PI * 2);
        ctx.fill();
      });
      // Soft cool underside shading
      crestPuffs.forEach(([px, py, pr]) => {
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(cx + px, cy + py, pr + 0.8, 0, Math.PI * 2);
        ctx.fill();
      });
      // Pure snow top puffs
      crestPuffs.forEach(([px, py, pr]) => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx + px - 0.6, cy + py - 0.8, pr - 0.4, 0, Math.PI * 2);
        ctx.fill();
      });

      // Merchant crimson bowtie with gleaming gold coin pin & crisp highlight
      ctx.fillStyle = '#450a0a';
      ctx.beginPath();
      ctx.moveTo(cx - 9.2, cy + 25.8);
      ctx.lineTo(cx, cy + 22);
      ctx.lineTo(cx - 9.2, cy + 18.2);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 9.2, cy + 25.8);
      ctx.lineTo(cx, cy + 22);
      ctx.lineTo(cx + 9.2, cy + 18.2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(cx - 7.8, cy + 24.8);
      ctx.lineTo(cx, cy + 22);
      ctx.lineTo(cx - 7.8, cy + 19.2);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 7.8, cy + 24.8);
      ctx.lineTo(cx, cy + 22);
      ctx.lineTo(cx + 7.8, cy + 19.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f87171';
      ctx.fillRect(cx - 6.5, cy + 20.4, 3.2, 1.3);
      ctx.fillRect(cx + 3.3, cy + 20.4, 3.2, 1.3);

      // Gleaming gold medallion center pin
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(cx, cy + 22, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(cx, cy + 22, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fefce8';
      ctx.fillRect(cx - 1.1, cy + 20.7, 1.4, 1.4);

      // Subtle floating gold studio sparkles
      const spA = 0.55 + 0.45 * Math.sin(time * 4.5);
      const spB = 0.55 + 0.45 * Math.sin(time * 3.7 + 2.1);
      ctx.fillStyle = `rgba(254, 249, 195, ${spA.toFixed(2)})`;
      ctx.fillRect(size * 0.16, size * 0.22, 2.5, 2.5);
      ctx.fillStyle = `rgba(254, 249, 195, ${spB.toFixed(2)})`;
      ctx.fillRect(size * 0.81, size * 0.18, 2, 2);

      // Crisp golden inner portrait rim
      ctx.strokeStyle = 'rgba(254, 249, 195, 0.52)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(2, 2, size - 4, size - 4);

      if (isSpeaking) {
        animId = requestAnimationFrame(render);
      }
    };

    animId = requestAnimationFrame(render);
    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [size, isSpeaking]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className="border-[3px] border-yellow-400 shadow-[0_3px_0_#78350f,inset_0_0_0_1px_#451a03] block bg-amber-950 select-none"
    />
  );
};

export const GameModals: React.FC<ModalProps> = ({
  currentScreen,
  saveData,
  activeLevelId,
  coinsEarned,
  evolutionStage: _evolutionStage,
  renderer,
  foundBadge,
  farmerAlreadyDefeatedFinale,
  onDismissFoundBadge,
  onStartGame,
  onStartNewRun,
  onSelectGender,
  onResume,
  onRestartLevel,
  onRetryLevel,
  onReplayLevel,
  onRespawn,
  restartLoadingKind = 'reincarnation',
  onNextLevel,
  onSelectLevel,
  onReturnToMenu,
  onOpenScreen,
  onToggleSound,
  onToggleMusic,
  onSfxVolumeChange,
  onMusicVolumeChange,
  onToggleGore,
  onResetProgress,
  onClaimQuest,
  onClaimDailyChallenge,
  onClaimDailyAllBonus,
  onPurchaseUpgrade,
  onMarkShopVisited,
  onClaimBossReward,
  onClaimReptilianReward,
  onFinishWorldLoading,
  onFinishRestartLoading,
  onFinishDeathLoading,
  onToggleShopStatus,
  onBuySkin,
  onEquipSkin,
  onUnlockSkin,
  onChangeDifficulty,
  currentUser,
  onLogOut,
  onOpenProfileCustomizer,
  deathMessage,
  isMenuIntroPlaying = false,
  onFinishMenuIntro,
  onReplayMenuIntro,
  pendingNextLevelAfterShop = null,
  onContinueNextLevelFromShop,
  onSellSamples,
  onUnlockSampler,
  onBestiarySoundPlayed,
  onBuyBobbyPellet,
  onConsumeOwnedBobbyPellet,
  onAwardBobbyCoins,
  onCheckBobbyRestock,
  onOpenOldGame,
}) => {
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showPrivacyPolicy, setShowPrivacyPolicy] = useState(false);
  const [selectedGender, setSelectedGender] = useState<ChickenGender>(saveData.gender || 'rooster');
  const [previewStage, setPreviewStage] = useState<GrowthStage>('adult');
  const [questTab, setQuestTab] = useState<'daily' | 'quests' | 'badges'>('daily');
  const [showDumbWaysIndex, setShowDumbWaysIndex] = useState(false);
  const [dumbWaysFilter, setDumbWaysFilter] = useState<'all' | 'collected' | 'missing'>('all');
  
  // Real-time clock for 2-hour shop cooldown (only ticks while MENU/SHOP is visible and cooldown is active)
  const [nowTime, setNowTime] = useState<number>(Date.now());
  const isShopTimerNeeded =
    (currentScreen === 'MENU' || currentScreen === 'SHOP') &&
    !saveData.hasCompletedGame &&
    Boolean(saveData.shopClosedUntil && saveData.shopClosedUntil > nowTime);
  useEffect(() => {
    if (!isShopTimerNeeded) return;
    setNowTime(Date.now());
    const timer = window.setInterval(() => {
      setNowTime(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [isShopTimerNeeded]);
  
  // Shop tabs & Appearance preview state
  const [shopTab, setShopTab] = useState<'upgrades' | 'appearance' | 'emotes' | 'samples'>('upgrades');
  const [appearanceStage, setAppearanceStage] = useState<GrowthStage>('adult');
  const [previewSkinId, setPreviewSkinId] = useState<string>(saveData.selectedSkin || 'classic');
  const [skinRarityFilter, setSkinRarityFilter] = useState<'ALL' | 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic' | 'Secret'>('ALL');

  // Post-Boss Silkie Sam dialogue state & Secret Skin / 1,000,000 Coin reward
  const postBossStepRef = useRef<number>(0);
  const postBossTimerRef = useRef<number | null>(null);
  const postBossTimer2Ref = useRef<number | null>(null);
  const postBossTimer3Ref = useRef<number | null>(null);
  const shopSessionActiveRef = useRef<boolean>(false);
  const shopSessionInitialTextRef = useRef<string>("Welcome to my shop.");
  const shopSessionPostBossCanClaimRef = useRef<boolean>(false);
  const [secretModalSkinId, setSecretModalSkinId] = useState<'thanksgiving_roast' | 'chicken_nugget' | null>(null);
  // Post-Reptilian Silkie Sam black-fading cutscene state
  const REPTILIAN_SAM_LINES = useMemo(() => ([
    { text: "WAIT, you went to roostria!?", sound: 'talk' as const },
    { text: "and defeated the reptilian that conquered the planet and stayed there?!", sound: 'talk' as const },
    { text: "dang, you are tuff 😎🔥", sound: 'welcome' as const },
    { text: "well, thank you for defeating it.. because that thing has been spitting venom balls at us from space", sound: 'talk' as const },
    { text: "Here is your reward", sound: 'purchase' as const },
  ]), []);
  const [reptilianCutsceneActive, setReptilianCutsceneActive] = useState<boolean>(false);
  const [reptilianCutsceneVisible, setReptilianCutsceneVisible] = useState<boolean>(false);
  const [reptilianCutsceneStep, setReptilianCutsceneStep] = useState<number>(0);
  const reptilianFadeTimerRef = useRef<number | null>(null);
  const reptilianCloseTimerRef = useRef<number | null>(null);
  const [isClaimingBadge, setIsClaimingBadge] = useState<boolean>(false);
  const badgeClaimTimerRef = useRef<number | null>(null);
  const badgeAutoHideTimerRef = useRef<number | null>(null);
  const onDismissFoundBadgeRef = useRef(onDismissFoundBadge);
  onDismissFoundBadgeRef.current = onDismissFoundBadge;
  const prefersReducedMotion = useReducedMotion();

  const handleClaimBadgeClick = useCallback(() => {
    if (isClaimingBadge) return;
    if (badgeAutoHideTimerRef.current) {
      clearTimeout(badgeAutoHideTimerRef.current);
      badgeAutoHideTimerRef.current = null;
    }
    if (prefersReducedMotion) {
      onDismissFoundBadgeRef.current?.();
      return;
    }
    setIsClaimingBadge(true);
    if (badgeClaimTimerRef.current) clearTimeout(badgeClaimTimerRef.current);
    badgeClaimTimerRef.current = window.setTimeout(() => {
      setIsClaimingBadge(false);
      onDismissFoundBadgeRef.current?.();
    }, 400);
  }, [isClaimingBadge, prefersReducedMotion]);

  useEffect(() => {
    setIsClaimingBadge(false);
    if (badgeAutoHideTimerRef.current) {
      clearTimeout(badgeAutoHideTimerRef.current);
      badgeAutoHideTimerRef.current = null;
    }
    if (badgeClaimTimerRef.current) {
      clearTimeout(badgeClaimTimerRef.current);
      badgeClaimTimerRef.current = null;
    }

    if (foundBadge?.id) {
      // Slide in (~0.38s), stay visible for 3 full seconds (3000ms), then slide back out right (~0.40s)
      const slideInMs = prefersReducedMotion ? 0 : 380;
      const holdMs = 3000;
      badgeAutoHideTimerRef.current = window.setTimeout(() => {
        if (prefersReducedMotion) {
          onDismissFoundBadgeRef.current?.();
          return;
        }
        setIsClaimingBadge(true);
        badgeClaimTimerRef.current = window.setTimeout(() => {
          setIsClaimingBadge(false);
          onDismissFoundBadgeRef.current?.();
        }, 400);
      }, slideInMs + holdMs);
    }

    return () => {
      if (badgeAutoHideTimerRef.current) {
        clearTimeout(badgeAutoHideTimerRef.current);
        badgeAutoHideTimerRef.current = null;
      }
      if (badgeClaimTimerRef.current) {
        clearTimeout(badgeClaimTimerRef.current);
        badgeClaimTimerRef.current = null;
      }
    };
  }, [foundBadge?.id, prefersReducedMotion]);

  // 1% -> 100% Next-World Loading Screen State (Tap button stays hidden until 100%)
  const [worldLoadPercent, setWorldLoadPercent] = useState<number>(1);
  useEffect(() => {
    if (currentScreen !== 'WORLD_LOADING') {
      setWorldLoadPercent(1);
      return;
    }
    setWorldLoadPercent(1);
    const interval = window.setInterval(() => {
      setWorldLoadPercent(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + 1;
      });
    }, 24);
    return () => clearInterval(interval);
  }, [currentScreen, activeLevelId]);

  useEffect(() => {
    if (currentScreen !== 'WORLD_LOADING' || worldLoadPercent < 100) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        onFinishWorldLoading?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentScreen, worldLoadPercent, onFinishWorldLoading]);

  // 1% -> 100% Heavenly Reincarnation, Updated Restarting, & Death Loading Screen Progress
  const [transitionLoadPercent, setTransitionLoadPercent] = useState<number>(1);
  useEffect(() => {
    if (currentScreen !== 'RESTART_LOADING' && currentScreen !== 'DEATH_LOADING') {
      setTransitionLoadPercent(1);
      return;
    }
    setTransitionLoadPercent(1);
    const stepMs =
      currentScreen === 'RESTART_LOADING'
        ? restartLoadingKind === 'reincarnation'
          ? 18
          : 13
        : 14;
    const interval = window.setInterval(() => {
      setTransitionLoadPercent(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return Math.min(100, prev + 2);
      });
    }, stepMs);
    return () => clearInterval(interval);
  }, [currentScreen, restartLoadingKind]);

  useEffect(() => {
    if (transitionLoadPercent < 100) return undefined;
    if (currentScreen === 'RESTART_LOADING') {
      const settleMs = restartLoadingKind === 'reincarnation' ? 360 : 240;
      const doneTimer = window.setTimeout(() => {
        onFinishRestartLoading?.();
      }, settleMs);
      return () => clearTimeout(doneTimer);
    }
    if (currentScreen === 'DEATH_LOADING') {
      const doneTimer = window.setTimeout(() => {
        onFinishDeathLoading?.();
      }, 320);
      return () => clearTimeout(doneTimer);
    }
    return undefined;
  }, [currentScreen, restartLoadingKind, transitionLoadPercent, onFinishRestartLoading, onFinishDeathLoading]);

  // Tablet & Mobile Scroll Container Refs
  const shopScrollRef = useRef<HTMLDivElement>(null);
  const appearanceScrollRef = useRef<HTMLDivElement>(null);
  const menuScrollRef = useRef<HTMLDivElement>(null);
  const questsScrollRef = useRef<HTMLDivElement>(null);
  const badgesScrollRef = useRef<HTMLDivElement>(null);
  const dumbWaysIndexScrollRef = useRef<HTMLDivElement>(null);
  const levelScrollRef = useRef<HTMLDivElement>(null);
  const settingsScrollRef = useRef<HTMLDivElement>(null);
  const howToPlayScrollRef = useRef<HTMLDivElement>(null);
  
  // Silkie Chicken Shopkeeper Dialogue & Speech Audio State
  const isFirstPostBossRewardVisit = Boolean(saveData.hasCompletedGame && !saveData.hasClaimedBossReward);
  const initialDialogue = isFirstPostBossRewardVisit
    ? "Thank you for saving Mount Cluckmore."
    : (saveData.hasVisitedShop ? "Hello again!" : "Welcome to my shop.");
  const [shopkeeperDialogue, setShopkeeperDialogue] = useState<string>(initialDialogue);
  const [displayedDialogue, setDisplayedDialogue] = useState<string>(initialDialogue);
  const [isSilkieSpeaking, setIsSilkieSpeaking] = useState<boolean>(false);
  const typewriterTimerRef = useRef<number | null>(null);

  // Typewriter effect with typewriter chirp sound effect
  const speakDialogue = useCallback((fullText: string, speechType: 'welcome' | 'again' | 'purchase' | 'talk') => {
    if (typewriterTimerRef.current) {
      clearInterval(typewriterTimerRef.current);
      typewriterTimerRef.current = null;
    }

    setShopkeeperDialogue(fullText);
    setDisplayedDialogue('');
    setIsSilkieSpeaking(true);

    // Play signature vocal melodic speech track
    audio.playSilkieSpeech(speechType);

    const chars = Array.from(fullText);
    let charIndex = 0;
    typewriterTimerRef.current = window.setInterval(() => {
      charIndex++;
      setDisplayedDialogue(chars.slice(0, charIndex).join(''));

      // Play light speech typewriter chirp every few characters
      if (charIndex % 3 === 0 && charIndex < chars.length) {
        audio.playSilkieSpeechChirp(charIndex);
      }

      if (charIndex >= chars.length) {
        if (typewriterTimerRef.current) {
          clearInterval(typewriterTimerRef.current);
          typewriterTimerRef.current = null;
        }
        setIsSilkieSpeaking(false);
      }
    }, 28);
  }, []);

  // Cleanup typewriter & post-boss intervals on unmount
  useEffect(() => {
    return () => {
      if (typewriterTimerRef.current) clearInterval(typewriterTimerRef.current);
      if (postBossTimerRef.current) clearTimeout(postBossTimerRef.current);
      if (postBossTimer2Ref.current) clearTimeout(postBossTimer2Ref.current);
      if (postBossTimer3Ref.current) clearTimeout(postBossTimer3Ref.current);
      if (reptilianFadeTimerRef.current) clearTimeout(reptilianFadeTimerRef.current);
      if (reptilianCloseTimerRef.current) clearTimeout(reptilianCloseTimerRef.current);
    };
  }, []);

  const handleAdvanceReptilianCutscene = useCallback(() => {
    if (!reptilianCutsceneActive) return;
    const nextStep = reptilianCutsceneStep + 1;
    if (nextStep < REPTILIAN_SAM_LINES.length) {
      setReptilianCutsceneStep(nextStep);
      const nextLine = REPTILIAN_SAM_LINES[nextStep];
      speakDialogue(nextLine.text, nextLine.sound);
    } else {
      // Award +1,000 pellet coins + unlock & equip 2nd secret skin (chicken_nugget)
      onClaimReptilianReward?.();
      setPreviewSkinId('chicken_nugget');
      setReptilianCutsceneVisible(false);
      if (reptilianCloseTimerRef.current) clearTimeout(reptilianCloseTimerRef.current);
      reptilianCloseTimerRef.current = window.setTimeout(() => {
        setReptilianCutsceneActive(false);
        setSecretModalSkinId('chicken_nugget');
      }, 650);
    }
  }, [reptilianCutsceneActive, reptilianCutsceneStep, REPTILIAN_SAM_LINES, speakDialogue, onClaimReptilianReward]);

  // Track opening the shop & trigger Silkie Sam's voice cleanly once per shop open!
  useEffect(() => {
    if (currentScreen === 'SHOP') {
      if (shopSessionActiveRef.current) return;
      shopSessionActiveRef.current = true;

      if (saveData.hasCompletedGame && !saveData.hasClaimedBossReward) {
        // First time visiting Sam's shop after defeating the Mount Cluckmore boss:
        // Plays boss defeat gratitude lines and awards 1,000 pellet coins + secret skin!
        const hasRewardSkin = Boolean(saveData.unlockedSkins?.includes('thanksgiving_roast'));
        shopSessionPostBossCanClaimRef.current = true;
        postBossStepRef.current = 1;
        speakDialogue("Thank you for saving Mount Cluckmore.", 'talk');

        if (postBossTimerRef.current) clearTimeout(postBossTimerRef.current);
        if (postBossTimer2Ref.current) clearTimeout(postBossTimer2Ref.current);
        if (postBossTimer3Ref.current) clearTimeout(postBossTimer3Ref.current);

        postBossTimerRef.current = window.setTimeout(() => {
          postBossStepRef.current = 2;
          speakDialogue("Here is your reward", 'purchase');
          onClaimBossReward?.();
          if (!hasRewardSkin) {
            onUnlockSkin?.('thanksgiving_roast', true);
            setPreviewSkinId('thanksgiving_roast');
          }
          postBossTimer2Ref.current = window.setTimeout(() => {
            setSecretModalSkinId('thanksgiving_roast');
          }, 1200);
        }, 2800);
      } else if (saveData.hasFinishedEntireGame && !saveData.hasClaimedReptilianReward) {
        // First time visiting Sam's shop after defeating the Reptilian boss on Roostria:
        // Dramatic black fading screen with Silkie Sam's 5 lines + 1,000 coins + Chicken Nugget secret skin!
        shopSessionPostBossCanClaimRef.current = false;
        setReptilianCutsceneStep(0);
        setReptilianCutsceneActive(true);
        setReptilianCutsceneVisible(false);
        if (reptilianFadeTimerRef.current) clearTimeout(reptilianFadeTimerRef.current);
        reptilianFadeTimerRef.current = window.setTimeout(() => {
          setReptilianCutsceneVisible(true);
          speakDialogue(REPTILIAN_SAM_LINES[0].text, REPTILIAN_SAM_LINES[0].sound);
        }, 60);
      } else {
        // Normal shop visits (including revisiting after defeating the boss again!):
        // Uses Sam's regular greetings & normal lines, never repeating boss defeat lines.
        shopSessionPostBossCanClaimRef.current = false;
        const isShopClosed = !saveData.hasCompletedGame && Boolean(saveData.shopClosedUntil && Date.now() < saveData.shopClosedUntil);
        if (isShopClosed) {
          shopSessionInitialTextRef.current = "Sorry, we are currently closed! Please check back later!";
          speakDialogue(shopSessionInitialTextRef.current, 'again');
        } else {
          const isFirst = !saveData.hasVisitedShop;
          const text = isFirst ? "Welcome to my shop." : "Hello again!";
          shopSessionInitialTextRef.current = text;
          speakDialogue(text, isFirst ? 'welcome' : 'again');
          if (isFirst) {
            onMarkShopVisited?.();
          }
        }
      }
    } else {
      shopSessionActiveRef.current = false;
      setReptilianCutsceneActive(false);
      setReptilianCutsceneVisible(false);
      if (typewriterTimerRef.current) clearInterval(typewriterTimerRef.current);
      if (postBossTimerRef.current) clearTimeout(postBossTimerRef.current);
      if (postBossTimer2Ref.current) clearTimeout(postBossTimer2Ref.current);
      if (postBossTimer3Ref.current) clearTimeout(postBossTimer3Ref.current);
      if (reptilianFadeTimerRef.current) clearTimeout(reptilianFadeTimerRef.current);
      if (reptilianCloseTimerRef.current) clearTimeout(reptilianCloseTimerRef.current);
      setIsSilkieSpeaking(false);
    }
  }, [currentScreen, saveData.shopClosedUntil, saveData.hasVisitedShop, saveData.hasCompletedGame, saveData.hasClaimedBossReward, saveData.hasFinishedEntireGame, saveData.hasClaimedReptilianReward, saveData.unlockedSkins, onMarkShopVisited, onClaimBossReward, speakDialogue, onUnlockSkin, REPTILIAN_SAM_LINES]);

  // --- Badge Found Bottom-Right Slide-In Toast (slides left in -> holds 3s -> slides right out) ---
  const renderBadgeFoundPopup = () => {
    if (!foundBadge) return null;
    const isSecret = Boolean((foundBadge as any).isSecret);
    const tierColor = isSecret
      ? 'text-purple-300'
      : foundBadge.tier === 'diamond'
      ? 'text-cyan-300'
      : foundBadge.tier === 'gold'
      ? 'text-yellow-300'
      : foundBadge.tier === 'silver'
      ? 'text-slate-200'
      : 'text-amber-400';

    const tierBorder = isSecret
      ? 'border-purple-400 bg-purple-950/95 shadow-[0_8px_32px_rgba(168,85,247,0.45)]'
      : foundBadge.tier === 'diamond'
      ? 'border-cyan-400 bg-slate-900/95 shadow-[0_8px_30px_rgba(34,211,238,0.4)]'
      : foundBadge.tier === 'gold'
      ? 'border-yellow-400 bg-slate-900/95 shadow-[0_8px_30px_rgba(250,204,21,0.4)]'
      : foundBadge.tier === 'silver'
      ? 'border-slate-300 bg-slate-900/95 shadow-[0_8px_28px_rgba(226,232,240,0.3)]'
      : 'border-amber-500 bg-slate-900/95 shadow-[0_8px_28px_rgba(245,158,11,0.35)]';

    const progressColor = isSecret
      ? 'bg-purple-400'
      : foundBadge.tier === 'diamond'
      ? 'bg-cyan-400'
      : foundBadge.tier === 'gold'
      ? 'bg-yellow-400'
      : foundBadge.tier === 'silver'
      ? 'bg-slate-200'
      : 'bg-amber-400';

    return (
      <div className="fixed bottom-4 right-4 z-[90] pointer-events-none max-w-[calc(100vw-2rem)]">
        <motion.button
          key={`badge-toast-${foundBadge.id}`}
          type="button"
          onClick={handleClaimBadgeClick}
          initial={prefersReducedMotion ? { opacity: 0 } : { x: '118%', opacity: 0 }}
          animate={
            prefersReducedMotion
              ? { opacity: isClaimingBadge ? 0 : 1 }
              : isClaimingBadge
              ? { x: '118%', opacity: 0 }
              : { x: 0, opacity: 1 }
          }
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.38, ease: [0.16, 1, 0.3, 1] }}
          className={`pointer-events-auto w-[290px] sm:w-[330px] ${tierBorder} border-[3px] px-3.5 py-3 flex items-center gap-3 text-left relative overflow-hidden select-none cursor-pointer will-change-transform`}
          title="Click to dismiss"
        >
          {/* Icon box */}
          <div className="w-12 h-12 shrink-0 border-2 border-yellow-400/80 bg-gradient-to-b from-yellow-500/20 to-slate-950 flex items-center justify-center shadow-[0_0_16px_rgba(250,204,21,0.28)]">
            <PixelQuestIcon name={foundBadge.icon} className="w-8 h-8" />
          </div>

          {/* Copy */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[7.5px] font-pixel-arcade text-yellow-300/95 mb-1">
              <Sparkles className="w-3 h-3 text-yellow-400 shrink-0" />
              <span className="truncate">
                {isSecret ? 'SECRET BADGE UNLOCKED!' : `${foundBadge.tier.toUpperCase()} BADGE UNLOCKED!`}
              </span>
            </div>
            <div className={`font-pixel-arcade text-[11px] sm:text-xs font-bold leading-snug truncate ${tierColor}`}>
              {foundBadge.title}
            </div>
            <p className="text-[7.5px] sm:text-[8px] font-pixel-arcade text-slate-200/90 leading-relaxed line-clamp-2 mt-0.5">
              {foundBadge.description}
            </p>
          </div>

          {/* 3-second hold countdown bar */}
          <motion.div
            key={`badge-timer-${foundBadge.id}`}
            initial={{ scaleX: 1 }}
            animate={{ scaleX: 0 }}
            transition={{
              duration: prefersReducedMotion ? 3 : 3.38,
              ease: 'linear',
            }}
            style={{ transformOrigin: 'left center' }}
            className={`absolute bottom-0 left-0 right-0 h-[3px] ${progressColor}`}
          />
        </motion.button>
      </div>
    );
  };

  const wrapWithPopup = (element: React.ReactNode) => (
    <>
      {element}
      {renderBadgeFoundPopup()}
      {showPrivacyPolicy && <PrivacyPolicyModal onClose={() => setShowPrivacyPolicy(false)} />}
    </>
  );

  // If in PLAYING or OLD_GAME mode but a badge was just found, pop up immediately over gameplay!
  if (currentScreen === 'PLAYING' || currentScreen === 'OLD_GAME') {
    return renderBadgeFoundPopup();
  }

  // --- Gender Selection Modal ---
  if (currentScreen === 'GENDER_SELECT') {
    const previewArmor: 'none' | 'iron' | 'gold' =
      previewStage === 'baby' ? 'none' : (previewStage === 'juvenile' ? 'iron' : 'gold');
    const previewSword: 'none' | 'iron' | 'gold' =
      previewStage === 'baby' ? 'none' : (previewStage === 'juvenile' ? 'iron' : 'gold');

    return wrapWithPopup(
      <div className="absolute inset-0 bg-slate-950/92 flex flex-col items-center justify-center pt-14 px-3 pb-3 sm:pt-14 sm:px-5 sm:pb-5 z-40 overflow-y-auto">
        <div className="w-full max-w-2xl bg-gradient-to-b from-slate-900 to-slate-950 border-2 border-amber-500/80 rounded-3xl p-4 sm:p-6 flex flex-col items-center shadow-[0_0_50px_rgba(245,158,11,0.25)] max-h-[92vh] overflow-y-auto">
          
          <div className="flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-500/20 border border-amber-400 text-amber-300 text-xs font-pixel tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            CHOOSE YOUR CHICKEN IDENTITY
          </div>

          <h2 className="font-pixel text-xl sm:text-2xl text-amber-400 text-center mb-1">
            ROOSTER OR HEN?
          </h2>
          <p className="text-xs text-slate-300 font-body mb-3 text-center max-w-md">
            Biologically authentic avian models! Preview each growth stage below to inspect the magnificent combs, wattles, plumage, tails, and armor!
          </p>

          {/* Interactive Stage Preview Switcher Tabs */}
          <div className="flex items-center justify-center gap-1.5 p-1 bg-slate-800/80 border border-slate-700/80 rounded-xl mb-2 w-full max-w-md">
            {[
              { id: 'baby', label: 'Baby Chick', icon: <PixelChick className="w-3.5 h-3.5" /> },
              { id: 'juvenile', label: 'Juvenile', icon: <PixelJuvenile className="w-3.5 h-3.5" /> },
              { id: 'teen', label: 'Teen (Lvl 15)', icon: <PixelRooster className="w-3.5 h-3.5" /> },
              { id: 'adult', label: 'Adult Hero', icon: <PixelCrown className="w-3.5 h-3.5" /> },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setPreviewStage(tab.id as GrowthStage)}
                className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] sm:text-[11px] font-pixel transition-all cursor-pointer flex items-center justify-center gap-1 ${
                  previewStage === tab.id
                    ? 'bg-amber-400 text-slate-950 font-bold shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Down middle under the button that says "baby chick" and also juvenile, teen, and adult: Equipped Armour */}
          <div className="flex items-center justify-center mb-4">
            <div className="px-3.5 py-1 rounded-full bg-slate-900/90 border border-amber-400/50 shadow-md flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-pixel text-[10px] text-amber-300">
                {previewStage === 'baby'
                  ? 'Baby Chick: Fluffy Down (No Armor in Inventory)'
                  : previewStage === 'juvenile'
                  ? 'Juvenile Stage: Iron Cuirass Armor & Iron Sword'
                  : previewStage === 'teen'
                  ? 'Teen Stage: Golden Battle Plate & Gold Sword'
                  : 'Adult Hero: Royal Queen / King Battle Armor & Sword'}
              </span>
            </div>
          </div>

          <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            {/* 1. ROOSTER (Male) */}
            <div 
              onClick={() => {
                setSelectedGender('rooster');
                onSelectGender('rooster');
              }}
              className={`p-4 rounded-2xl border-2 transition-all cursor-pointer relative text-left flex flex-col justify-between ${
                selectedGender === 'rooster'
                  ? 'bg-amber-950/40 border-amber-400 ring-2 ring-amber-400/50 shadow-[0_0_20px_rgba(245,158,11,0.3)] scale-[1.01]'
                  : 'bg-slate-900/80 border-slate-700/80 hover:border-slate-600 opacity-85 hover:opacity-100'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-pixel text-sm text-amber-400 font-bold">ROOSTER (MALE)</span>
                  <span className="text-[10px] font-pixel px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40">
                    Brave Guardian
                  </span>
                </div>

                {/* Animated Model Preview Canvas */}
                <div className="my-2 flex justify-center">
                  <ChickenPreviewCanvas
                    gender="rooster"
                    stage={previewStage}
                    armor={previewArmor}
                    sword={previewSword}
                    skin={saveData.selectedSkin || 'classic'}
                    renderer={renderer}
                    size={120}
                  />
                </div>

                {/* Color Swatches */}
                <div className="flex items-center justify-center gap-1.5 mb-2.5">
                  <div className="w-3.5 h-3.5 rounded-full bg-red-600 border border-red-400 shadow-sm" title="Crown Comb" />
                  <div className="w-3.5 h-3.5 rounded-full bg-amber-400 border border-amber-300 shadow-sm" title="Golden Body" />
                  <div className="w-3.5 h-3.5 rounded-full bg-orange-600 border border-orange-400 shadow-sm" title="Copper Hackles" />
                  <div className="w-3.5 h-3.5 rounded-full bg-emerald-700 border border-emerald-500 shadow-sm" title="Sickle Tail" />
                </div>

                <div className="space-y-1 text-[11px] text-slate-300 font-body">
                  {previewStage === 'baby' ? (
                    <>
                      <p>• <strong>Baby Chick:</strong> Lively sunny yellow with spunky orange crest tuft</p>
                      <p>• <strong>Stance:</strong> Athletic bouncy posture with alert dark eyes</p>
                    </>
                  ) : previewStage === 'juvenile' ? (
                    <>
                      <p>• <strong>Juvenile:</strong> Fiery copper hackles & rising 3-point scarlet crown</p>
                      <p>• <strong>Features:</strong> Budding chin wattle & emerald sickle tail sprout</p>
                    </>
                  ) : previewStage === 'teen' ? (
                    <>
                      <p>• <strong>Teen (Lvl 15):</strong> Tall 4-point comb, emerald sickle plumes & leg spurs</p>
                      <p>• <strong>Armor:</strong> Heavy battle cuirass, pauldrons & broadsword</p>
                    </>
                  ) : (
                    <>
                      <p>• <strong>Adult Legend:</strong> Colossal serrated crown comb & double wattles</p>
                      <p>• <strong>Sickle Plumes:</strong> Flowing iridescent emerald & sapphire tail</p>
                      <p>• <strong>Leg Spurs:</strong> Deadly calcified ivory spurs on hocks</p>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-700/60 flex items-center justify-between">
                <span className="text-[11px] font-pixel text-amber-300 font-bold">
                  {selectedGender === 'rooster' ? '✓ ACTIVE & EQUIPPED' : 'Click to Become Rooster'}
                </span>
                <PixelRooster className="w-4 h-4 inline" />
              </div>
            </div>

            {/* 2. HEN (Female) */}
            <div 
              onClick={() => {
                setSelectedGender('hen');
                onSelectGender('hen');
              }}
              className={`p-4 rounded-2xl border-2 transition-all cursor-pointer relative text-left flex flex-col justify-between ${
                selectedGender === 'hen'
                  ? 'bg-rose-950/40 border-rose-400 ring-2 ring-rose-400/50 shadow-[0_0_20px_rgba(244,63,94,0.3)] scale-[1.01]'
                  : 'bg-slate-900/80 border-slate-700/80 hover:border-slate-600 opacity-85 hover:opacity-100'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-pixel text-sm text-rose-300 font-bold">HEN (FEMALE)</span>
                  <span className="text-[10px] font-pixel px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-400/40">
                    Swift Heroine
                  </span>
                </div>

                {/* Animated Model Preview Canvas */}
                <div className="my-2 flex justify-center">
                  <ChickenPreviewCanvas
                    gender="hen"
                    stage={previewStage}
                    armor={previewArmor}
                    sword={previewSword}
                    skin={saveData.selectedSkin || 'classic'}
                    renderer={renderer}
                    size={120}
                  />
                </div>

                {/* Color Swatches */}
                <div className="flex items-center justify-center gap-1.5 mb-2.5">
                  <div className="w-3.5 h-3.5 rounded-full bg-rose-500 border border-rose-300 shadow-sm" title="Rose Comb" />
                  <div className="w-3.5 h-3.5 rounded-full bg-amber-200 border border-amber-100 shadow-sm" title="Honey Buff" />
                  <div className="w-3.5 h-3.5 rounded-full bg-amber-700 border border-amber-600 shadow-sm" title="Cinnamon" />
                  <div className="w-3.5 h-3.5 rounded-full bg-yellow-100 border border-yellow-200 shadow-sm" title="Speckles" />
                </div>

                <div className="space-y-1 text-[11px] text-slate-300 font-body">
                  {previewStage === 'baby' ? (
                    <>
                      <p>• <strong>Baby Chick:</strong> Soft honey-buff down with blushing peach cheeks</p>
                      <p>• <strong>Eyes:</strong> Large expressive eyes with sweet double catchlights</p>
                    </>
                  ) : previewStage === 'juvenile' ? (
                    <>
                      <p>• <strong>Juvenile:</strong> Plump cinnamon plumage with speckled feather bars</p>
                      <p>• <strong>Features:</strong> Velvety red rose comb & compact rounded fan tail</p>
                    </>
                  ) : previewStage === 'teen' ? (
                    <>
                      <p>• <strong>Teen (Lvl 15):</strong> Swift curvaceous silhouette, rich chestnut coat</p>
                      <p>• <strong>Armor:</strong> Form-fitted cuirass & smooth agile legs (no spurs)</p>
                    </>
                  ) : (
                    <>
                      <p>• <strong>Adult Queen:</strong> Plump majestic matriarch in rich caramel & cinnamon</p>
                      <p>• <strong>Features:</strong> Velvety beaded rose comb & broad tiered fan tail</p>
                      <p>• <strong>Armor:</strong> Custom filigree queen's battle cuirass & sword</p>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-700/60 flex items-center justify-between">
                <span className="text-[11px] font-pixel text-rose-300 font-bold">
                  {selectedGender === 'hen' ? '✓ ACTIVE & EQUIPPED' : 'Click to Become Hen'}
                </span>
                <PixelHen className="w-4 h-4 inline" />
              </div>
            </div>
          </div>

          {/* Active Identity Confirmation Status */}
          <div className="w-full py-2.5 px-4 rounded-xl bg-amber-950/50 border border-amber-500/60 text-amber-300 font-pixel text-[11px] tracking-wide flex items-center justify-center gap-2 shadow-inner mb-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>IDENTITY ACTIVE: {selectedGender.toUpperCase()} (SAVED)</span>
          </div>

          <button
            onClick={onReturnToMenu}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold font-pixel text-xs tracking-wider shadow-[0_0_20px_rgba(245,158,11,0.3)] transition-all active:scale-98 cursor-pointer flex items-center justify-center gap-2"
          >
            ← RETURN TO MAIN MENU
          </button>
        </div>
      </div>
    );
  }

  // --- Main Menu: Static 8-Bit Illustrated Banner, Epic Intro & Wooden Cock a Doodle Sign Logo ---
  if (currentScreen === 'MENU') {
    return wrapWithPopup(
      <div
        className="absolute inset-0 flex flex-col items-center justify-start sm:justify-center pt-14 px-3 pb-3 sm:pt-14 sm:px-5 sm:pb-5 z-40 overflow-y-auto overscroll-contain bg-slate-950"
      >
        {/* Static 8-Bit Pixel-Art Illustrated Banner Drawing of Cock a Doodle (zero movement) */}
        <MenuFullBackground
          gender={saveData.gender || 'rooster'}
          skin={saveData.selectedSkin || 'classic'}
          isIntroActive={Boolean(isMenuIntroPlaying)}
        />

        {/* Cinematic Opening Intro with Epic Music & Grand Cock a Doodle Sign Drop */}
        {isMenuIntroPlaying && onFinishMenuIntro ? (
          <MenuIntroOverlay onComplete={onFinishMenuIntro} />
        ) : (
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          ref={menuScrollRef}
          className="px-panel w-full max-w-md shrink-0 my-auto !border-amber-400 p-4 sm:p-5 flex flex-col items-center text-center relative z-10 overflow-y-auto max-h-[92vh] shadow-[0_0_55px_rgba(2,6,23,0.92)]"
        >
          {/* Wooden Pixel-Art "COCK A DOODLE" Farm Sign Logo */}
          <CockADoodleSignLogo
            variant="menu"
            showCreator={true}
            className="mb-3.5"
          />

          {/* Authenticated Adventurer Passport Badge — Click Adventurer button to customize profile; Logout stays separate */}
          {currentUser && (() => {
            const customName = saveData.displayName || currentUser.displayName || '';
            const nameStyleMeta = getNameStyleMeta(saveData.profileNameStyle);
            const bannerMeta = getBannerThemeMeta(saveData.profileBannerTheme);
            return (
              <div className={`w-full mb-3 p-1.5 border-[2px] border-amber-500 shadow-[3px_3px_0_#000000] flex items-center justify-between gap-2 ${bannerMeta.bgClass}`}>
                <button
                  type="button"
                  onClick={onOpenProfileCustomizer}
                  className="flex-1 min-w-0 flex items-center gap-2.5 text-left p-1 rounded hover:bg-white/10 active:translate-y-[1px] transition-colors cursor-pointer group"
                  title="Customize your Adventurer profile, pixel avatar & username"
                >
                  <PixelAvatarDisplay
                    encodedPixels={saveData.profileAvatarPixels}
                    frameStyle={saveData.profileFrameStyle || 'gold'}
                    size={36}
                    fallbackClassName="w-5 h-5"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-pixel-arcade text-[7.5px] text-yellow-400 font-bold group-hover:text-yellow-200 transition-colors">
                        ADVENTURER:
                      </span>
                      <span className="text-[10px] text-amber-200/90 font-semibold truncate max-w-[95px]">
                        {saveData.profileTitle || 'Farmhouse Scout'}
                      </span>
                      <span className={`font-pixel text-[7px] ${currentUser.emailVerified ? 'text-emerald-400' : 'text-amber-300'}`}>
                        {currentUser.emailVerified ? 'VERIFIED ✓' : 'LOCAL'}
                      </span>
                    </div>
                    <div className={`font-pixel text-[8.5px] font-bold truncate max-w-[175px] sm:max-w-[215px] ${customName ? nameStyleMeta.badgeClass : 'text-slate-200'}`}>
                      {customName || currentUser.email || 'Registered Hero'}
                    </div>
                    <div className="flex items-center gap-1 text-[9.5px] text-amber-300/80 group-hover:text-amber-200 mt-0.5">
                      <Pencil className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">Customize profile &amp; pixel art</span>
                    </div>
                  </div>
                </button>
                {onLogOut && (
                  <button
                    type="button"
                    onClick={onLogOut}
                    className="px-2 py-1.5 bg-red-950 hover:bg-red-900 border border-red-500 text-red-200 font-pixel text-[7.5px] shadow-[1px_1px_0_#000] active:translate-x-[1px] active:translate-y-[1px] cursor-pointer shrink-0 mr-1"
                    title="Log out of account"
                  >
                    LOGOUT
                  </button>
                )}
              </div>
            );
          })()}

          {/* Detailed Action Buttons matching Cock a Doodle font & vibrant arcade yellow color */}
          <div className="w-full flex flex-col gap-2.5">
            {/* 1. PLAY / START BUTTON - Always routes to Gender Selection first! */}
            {saveData.unlockedLevel > 1 ? (
              <>
                {/* Continue button */}
                <button
                  onClick={() => onStartGame(saveData.unlockedLevel, false)}
                  className="px-btn px-btn-gold w-full min-h-[50px] py-3 px-4 text-[10px] sm:text-xs flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 bg-amber-950/20 border-2 border-amber-900/60 flex items-center justify-center shrink-0">
                      <Play className="w-4 h-4 fill-current text-slate-950" />
                    </div>
                    <span className="font-pixel-arcade text-slate-950 text-[10px] sm:text-xs font-bold">
                      CONTINUE ADVENTURE
                    </span>
                  </div>
                  <span className="text-amber-950 text-[9px] font-pixel-arcade font-bold tabular-nums">
                    STAGE {saveData.unlockedLevel} →
                  </span>
                </button>

                {/* New run button */}
                <button
                  onClick={() => {
                    if (onStartNewRun) onStartNewRun();
                    else onOpenScreen('GENDER_SELECT');
                  }}
                  className="px-btn px-btn-slate w-full min-h-[44px] py-2.5 px-4 text-[10px] sm:text-[11px] flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <RotateCcw className="w-4 h-4 text-amber-400 stroke-[2.5] shrink-0" />
                    <span className="font-pixel-arcade text-slate-100 text-[10px] sm:text-[11px] pixel-text-outline">
                      NEW RUN
                    </span>
                  </div>
                  <span className="text-amber-300 text-[9px] font-pixel-arcade pixel-text-outline">
                    STAGE 1
                  </span>
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  if (onStartNewRun) onStartNewRun();
                  else onOpenScreen('GENDER_SELECT');
                }}
                className="px-btn px-btn-gold w-full min-h-[52px] py-3.5 px-5 text-xs flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current text-slate-950" />
                <span className="font-pixel-arcade text-slate-950 text-xs font-bold">
                  START ADVENTURE
                </span>
              </button>
            )}

            {/* DAILY QUEST SECTION (Daily Challenges with Bonus Coin Rewards) */}
            {onClaimDailyChallenge && onClaimDailyAllBonus && (
              <DailyQuestPanel
                dailyChallenges={saveData.dailyChallenges}
                onClaimChallenge={onClaimDailyChallenge}
                onClaimAllBonus={onClaimDailyAllBonus}
                defaultExpanded={true}
              />
            )}

            {/* 2. CHICKEN GENDER CUSTOMIZER BUTTON */}
            <button
              onClick={() => onOpenScreen('GENDER_SELECT')}
              className="w-full min-h-[44px] py-2.5 px-4 bg-slate-900/95 hover:bg-slate-800 border-2 border-slate-700 hover:border-amber-400 shadow-[0_3px_0_#020617] active:translate-y-0.5 active:shadow-[0_1px_0_#020617] transition-all flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="w-4 h-4 text-yellow-400 shrink-0" />
                <div className="text-left min-w-0">
                  <div className="text-[8px] text-slate-400 font-pixel-arcade">CHARACTER IDENTITY</div>
                  <div className="text-[10px] sm:text-[11px] font-pixel-arcade font-bold text-yellow-300 truncate">
                    {saveData.gender === 'hen' ? 'HEN (FEMALE)' : 'ROOSTER (MALE)'}
                  </div>
                </div>
              </div>
              <span className="text-[9px] font-pixel-arcade text-amber-300 shrink-0">
                SWITCH →
              </span>
            </button>

            {/* 3. UPGRADES AND SKINS BUTTON */}
            {(() => {
              const isShopClosed = !saveData.hasCompletedGame && Boolean(saveData.shopClosedUntil && nowTime < saveData.shopClosedUntil);
              const remainingSec = isShopClosed ? Math.max(0, Math.floor((saveData.shopClosedUntil! - nowTime) / 1000)) : 0;
              const hours = Math.floor(remainingSec / 3600);
              const mins = Math.floor((remainingSec % 3600) / 60);
              const secs = remainingSec % 60;
              const timeStr = hours > 0 ? `${hours}h ${mins.toString().padStart(2, '0')}m` : `${mins}m ${secs.toString().padStart(2, '0')}s`;

              return (
                <button
                  type="button"
                  onClick={() => onOpenScreen('SHOP')}
                  className={`w-full min-h-[44px] py-2.5 px-4 border-2 transition-all flex items-center justify-between cursor-pointer ${
                    isShopClosed
                      ? 'bg-slate-950/90 hover:bg-rose-950/40 border-slate-800 hover:border-rose-500/70 opacity-75 shadow-none'
                      : 'bg-slate-900/95 hover:bg-slate-800 border-amber-500/70 hover:border-yellow-300 shadow-[0_3px_0_#020617] active:translate-y-0.5 active:shadow-[0_1px_0_#020617]'
                  }`}
                  title={isShopClosed ? `Shop is closed for 2 hours! Reopens in ${timeStr}` : 'Enter Upgrades & Skins Shop'}
                  aria-disabled={isShopClosed}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Store className={`w-4 h-4 stroke-[2.2] shrink-0 ${isShopClosed ? 'text-slate-500' : 'text-amber-400'}`} />
                    <div className="text-left min-w-0">
                      <div className={`text-[8px] font-pixel-arcade ${isShopClosed ? 'text-slate-500' : 'text-slate-400'}`}>
                        SILKIE SAM&apos;S EMPORIUM
                      </div>
                      <div className={`text-[10px] sm:text-[11px] font-pixel-arcade font-bold truncate ${isShopClosed ? 'text-slate-400' : 'text-yellow-300'}`}>
                        UPGRADES &amp; SKINS
                      </div>
                    </div>
                  </div>
                  {isShopClosed ? (
                    <span className="text-[9px] font-pixel-arcade text-rose-400 font-bold flex items-center gap-1 shrink-0 tabular-nums">
                      <Lock className="w-3 h-3 text-rose-400" />
                      <span>{timeStr}</span>
                    </span>
                  ) : (
                    <span className="text-[9px] font-pixel-arcade text-emerald-400 font-bold shrink-0">
                      OPEN →
                    </span>
                  )}
                </button>
              );
            })()}

            {/* 4. QUESTS & BESTIARY TWO-COLUMN ROW */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(() => {
                const unclaimedCount = countUnclaimedQuests(saveData);
                return (
                  <button
                    onClick={() => onOpenScreen('QUESTS_BADGES')}
                    className={`w-full min-h-[44px] py-2.5 px-3.5 bg-slate-900/95 hover:bg-slate-800 border-2 shadow-[0_3px_0_#020617] active:translate-y-0.5 active:shadow-[0_1px_0_#020617] transition-all flex items-center justify-between gap-2 cursor-pointer ${
                      unclaimedCount > 0 ? 'border-amber-400' : 'border-slate-700 hover:border-amber-400'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Scroll className="w-4 h-4 text-amber-400 stroke-[2.2] shrink-0" />
                      <span className="font-pixel-arcade text-[9px] sm:text-[10px] text-slate-100 font-bold truncate">
                        QUESTS
                      </span>
                    </div>
                    {unclaimedCount > 0 ? (
                      <span className="text-[8px] font-pixel-arcade text-rose-400 font-bold tabular-nums shrink-0">
                        {unclaimedCount} READY
                      </span>
                    ) : (
                      <span className="text-[8px] font-pixel-arcade text-slate-400 shrink-0">
                        BADGES
                      </span>
                    )}
                  </button>
                );
              })()}

              {(() => {
                const { discovered, total } = getBestiaryProgress(saveData);
                return (
                  <button
                    type="button"
                    onClick={() => onOpenScreen('BESTIARY')}
                    className="w-full min-h-[44px] py-2.5 px-3.5 bg-slate-900/95 hover:bg-slate-800 border-2 border-slate-700 hover:border-amber-400 shadow-[0_3px_0_#020617] active:translate-y-0.5 active:shadow-[0_1px_0_#020617] transition-all flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <BookOpen className="w-4 h-4 text-emerald-400 stroke-[2.2] shrink-0" />
                      <span className="font-pixel-arcade text-[9px] sm:text-[10px] text-slate-100 font-bold truncate">
                        BESTIARY
                      </span>
                    </div>
                    <span className="text-[8px] font-pixel-arcade text-amber-300 font-bold tabular-nums shrink-0">
                      {discovered}/{total}
                    </span>
                  </button>
                );
              })()}
            </div>

            {/* 4B. SAMPLE INDEX & BOBBY'S EARNINGS TWO-COLUMN ROW */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(() => {
                const sampleProgress = getSampleProgress(saveData);
                const ownedSamples = getTotalOwnedSampleCount(saveData);
                return (
                  <button
                    type="button"
                    onClick={() => onOpenScreen('SAMPLE_INDEX')}
                    className="w-full min-h-[58px] py-2.5 px-3 bg-slate-900/95 hover:bg-slate-800 border-2 border-cyan-600/80 hover:border-cyan-300 shadow-[0_3px_0_#020617] active:translate-y-0.5 active:shadow-[0_1px_0_#020617] transition-all flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <FlaskConical className="w-4 h-4 text-cyan-300 stroke-[2.2] shrink-0" />
                      <span className="font-pixel-arcade text-[9.5px] sm:text-[10.5px] text-cyan-200 font-bold whitespace-nowrap tracking-wide">
                        SAMPLE INDEX
                      </span>
                    </div>
                    <div className="flex items-center justify-center gap-2">
                      <span className="text-[8.5px] font-pixel-arcade text-amber-300 font-bold tabular-nums whitespace-nowrap">
                        {sampleProgress.discovered}/{sampleProgress.total}
                      </span>
                      {ownedSamples > 0 && (
                        <span className="text-[7.5px] font-pixel-arcade text-lime-300 tabular-nums whitespace-nowrap">
                          {ownedSamples} BAG
                        </span>
                      )}
                    </div>
                  </button>
                );
              })()}

              <button
                type="button"
                onClick={() => onOpenScreen('EARNINGS')}
                className="w-full min-h-[58px] py-2.5 px-3 bg-gradient-to-r from-amber-900/95 via-yellow-800/80 to-orange-900/95 hover:from-amber-800 hover:to-orange-800 border-2 border-yellow-400 hover:border-yellow-200 shadow-[0_3px_0_#020617,0_0_12px_rgba(250,204,21,0.18)] active:translate-y-0.5 active:shadow-[0_1px_0_#020617] transition-all flex flex-col items-center justify-center gap-1 cursor-pointer"
              >
                <div className="flex items-center justify-center gap-2">
                  <Star className="w-4 h-4 text-yellow-300 fill-yellow-300 stroke-[2] shrink-0" />
                  <span className="font-pixel-arcade text-[9.5px] sm:text-[10.5px] text-yellow-200 font-bold whitespace-nowrap tracking-wide">
                    EARNINGS
                  </span>
                </div>
                <span className="text-[8.5px] font-pixel-arcade text-amber-200 font-bold whitespace-nowrap">
                  Bobby
                </span>
              </button>
            </div>

            {/* 5. CAMPAIGN LEVEL SELECT BUTTON */}
            <button
              onClick={() => onOpenScreen('LEVEL_SELECT')}
              className="w-full min-h-[44px] py-2.5 px-4 bg-slate-900/95 hover:bg-slate-800 border-2 border-slate-700 hover:border-amber-400 shadow-[0_3px_0_#020617] active:translate-y-0.5 active:shadow-[0_1px_0_#020617] transition-all flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <Trophy className="w-4 h-4 text-yellow-400 stroke-[2.2] shrink-0" />
                <span className="font-pixel-arcade text-[10px] sm:text-[11px] text-slate-100 font-bold">
                  LEVEL SELECTION
                </span>
              </div>
              <span className="text-[8px] sm:text-[9px] font-pixel-arcade text-emerald-300 tabular-nums">
                60 · REPTILIAN · 3 STAGES
              </span>
            </button>

            {/* 6. HOW TO PLAY & SETTINGS TWO-COLUMN ROW */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onOpenScreen('HOW_TO_PLAY')}
                className="w-full min-h-[42px] py-2 px-3 bg-slate-900/90 hover:bg-slate-800 border-2 border-slate-700 hover:border-sky-400 shadow-[0_3px_0_#020617] active:translate-y-0.5 active:shadow-[0_1px_0_#020617] transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <HelpCircle className="w-4 h-4 text-sky-400 stroke-[2.2] shrink-0" />
                <span className="font-pixel-arcade text-[9px] sm:text-[10px] text-slate-200 font-bold whitespace-nowrap">
                  GUIDE
                </span>
              </button>

              <button
                onClick={() => onOpenScreen('SETTINGS')}
                className="w-full min-h-[42px] py-2 px-3 bg-slate-900/90 hover:bg-slate-800 border-2 border-slate-700 hover:border-amber-400 shadow-[0_3px_0_#020617] active:translate-y-0.5 active:shadow-[0_1px_0_#020617] transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Settings className="w-4 h-4 text-amber-300 stroke-[2.2] shrink-0" />
                <span className="font-pixel-arcade text-[9px] sm:text-[10px] text-slate-200 font-bold whitespace-nowrap">
                  SETTINGS
                </span>
              </button>
            </div>
          </div>

          {/* Tablet & Mobile Scroll Helper */}
          <TabletScrollButtons containerRef={menuScrollRef} className="mt-3" />

          {/* Footer Links: Replay Epic Intro & Privacy Policy */}
          <div className="mt-3 pt-2 border-t border-slate-800/80 w-full flex items-center justify-center gap-4">
            {onReplayMenuIntro && (
              <>
                <button
                  type="button"
                  onClick={onReplayMenuIntro}
                  className="font-pixel text-[8px] text-amber-300 hover:text-yellow-200 underline underline-offset-2 cursor-pointer transition-colors"
                >
                  REPLAY INTRO
                </button>
                <span className="text-slate-600 text-[8px]" aria-hidden="true">·</span>
              </>
            )}
            <button
              type="button"
              onClick={() => setShowPrivacyPolicy(true)}
              className="font-pixel text-[8px] text-slate-400 hover:text-yellow-300 underline underline-offset-2 cursor-pointer transition-colors"
            >
              PRIVACY POLICY
            </button>
          </div>
        </motion.div>
        )}
      </div>
    );
  }

  // --- Level Select (All 45 Levels) ---
  if (currentScreen === 'LEVEL_SELECT') {
    const worlds = [
      { id: 1, name: 'World 1: The Start', levels: [1, 2, 3, 4, 5], badge: 'Baby Chick', biome: 'coop' },
      { id: 2, name: 'World 2: The Adventure Starts', levels: [6, 7, 8, 9], badge: 'Baby Chick', biome: 'trail' },
      { id: 3, name: 'World 3: The Heat Up', levels: [10], badge: 'Juvenile', biome: 'juvenile' },
      { id: 4, name: 'World 4: the Jungle lands', levels: [11, 12, 13, 14, 15, 16, 17, 18, 19], badge: 'Teen & Gold Armor', biome: 'jungle' },
      { id: 5, name: 'World 5: the Arctic lands', levels: [20, 21, 22, 23, 24, 25, 26, 27, 28, 29], badge: 'Adult & Bears', biome: 'storm' },
      { id: 6, name: 'World 6: the Boss', levels: [30], badge: 'Cockatrice Boss', biome: 'fields' },
      { id: 7, name: 'World 7: the Desert lands', levels: [31, 32, 33, 34, 35], badge: 'Shieldless & Falcons', biome: 'desert' },
      { id: 8, name: 'World 8: Peckerin Coast', levels: [36, 37, 38, 39, 40], badge: 'Raft & Sharks', biome: 'coast' },
      { id: 9, name: 'World 9: The Swamp Lands', levels: [41, 42, 43, 44, 45], badge: 'Crocs, Gators & Fish', biome: 'swamp' },
      { id: 10, name: 'World 10: The Roostria Planet', levels: [46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60], badge: 'Rocket, Zlorps & The Reptilian', biome: 'roostria' },
    ];

    return wrapWithPopup(
      <div ref={levelScrollRef} className="absolute inset-0 bg-slate-950/94 flex flex-col pt-14 px-4 pb-4 sm:pt-16 sm:px-6 sm:pb-6 z-40 overflow-y-auto">
        <div className="max-w-4xl mx-auto w-full">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
            <div>
              <h2 className="font-pixel text-xl sm:text-2xl text-amber-400">
                CAMPAIGN LEVEL SELECTION
              </h2>
              <p className="text-xs text-slate-400 font-body">
                Survive all 60 levels across 10 worlds — from coop hatchling to The Roostria Planet
              </p>
            </div>
            <button
              onClick={onReturnToMenu}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tablet & Mobile Scroll Buttons */}
          <TabletScrollButtons containerRef={levelScrollRef} className="mb-4" />

          <div className="space-y-6">
            {worlds.map(w => (
              <div
                key={w.id}
                onMouseEnter={() => audio.playBiomeAmbient(w.biome, Boolean(saveData.hasCompletedGame), 1.35)}
                onFocus={() => audio.playBiomeAmbient(w.biome, Boolean(saveData.hasCompletedGame), 1.35)}
                className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 transition-colors hover:border-slate-700"
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-slate-200 text-sm">
                    {w.name}
                  </h3>
                  <span className="text-[11px] text-amber-400 font-pixel">
                    {w.badge}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {w.levels.map(lvlId => {
                    const isUnlocked = lvlId <= saveData.unlockedLevel;
                    const isBossAlreadyDefeated = lvlId === 30 && Boolean(saveData.hasCompletedGame);
                    const isDisabled = !isUnlocked || isBossAlreadyDefeated;
                    const isReptilianStage = lvlId === 60;
                    const isCurrent = lvlId === activeLevelId && !isBossAlreadyDefeated;

                    return (
                      <button
                        key={lvlId}
                        disabled={isDisabled}
                        onClick={() => !isDisabled && onSelectLevel(lvlId)}
                        title={
                          isBossAlreadyDefeated
                            ? 'Boss already defeated — press New Run to fight again'
                            : isReptilianStage
                              ? 'Boss Realm: The Reptilian — 3 Stages (Normal Rage, Enraged Stage & Max Rage), 40 Hearts, Beak Only (3 DMG)!'
                              : undefined
                        }
                        className={`p-3 rounded-xl border-[2px] text-left transition-all relative ${
                          !isDisabled
                            ? isReptilianStage
                              ? 'bg-emerald-950/90 hover:bg-emerald-900/90 border-cyan-400 shadow-[0_3px_0_#000000] active:translate-y-[2px] active:shadow-[0_1px_0_#000000] cursor-pointer'
                              : 'bg-slate-800 hover:bg-slate-700 border-black shadow-[0_3px_0_#000000] active:translate-y-[2px] active:shadow-[0_1px_0_#000000] cursor-pointer'
                            : 'bg-slate-950/80 border-slate-900 opacity-50 cursor-not-allowed'
                        } ${isCurrent ? 'ring-2 ring-yellow-400 !border-yellow-400' : ''}`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className={`font-pixel-arcade text-xs font-bold ${!isDisabled ? (isReptilianStage ? 'text-emerald-300' : 'text-yellow-400') + ' drop-shadow-[0_1px_0_#000]' : 'text-slate-500'}`}>
                            LVL {lvlId}
                          </span>
                          {!isUnlocked ? (
                            <Lock className="w-3.5 h-3.5 text-slate-600" />
                          ) : (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          )}
                        </div>
                        <p className={`text-[10px] font-pixel-arcade truncate ${isReptilianStage && !isDisabled ? 'text-cyan-300' : 'text-slate-300'}`}>
                          {!isUnlocked
                            ? isReptilianStage ? 'Reptilian · 3 Stages' : 'Locked'
                            : isBossAlreadyDefeated
                              ? 'Defeated · New Run'
                              : isReptilianStage
                                ? 'Reptilian · 3 Stages'
                                : 'Stage Ready'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // --- How To Play & Adventurer Field Manual ---
  if (currentScreen === 'HOW_TO_PLAY') {
    return wrapWithPopup(
      <div ref={howToPlayScrollRef} className="absolute inset-0 bg-slate-950/92 backdrop-blur-md flex flex-col pt-12 px-3 pb-4 sm:pt-14 sm:px-6 sm:pb-6 z-40 overflow-y-auto">
        <div className="max-w-2xl mx-auto w-full bg-slate-900 border-2 border-yellow-400 pixel-panel-bevel p-5 sm:p-7">
          <div className="flex items-center justify-between pb-4 border-b-2 border-slate-800 mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-gradient-to-b from-yellow-300 to-amber-500 border-2 border-amber-700 flex items-center justify-center shrink-0">
                <HelpCircle className="w-4 h-4 text-slate-950 stroke-[2.5]" />
              </div>
              <div>
                <h2 className="font-pixel-arcade text-sm sm:text-base text-yellow-300 tracking-wide">
                  ADVENTURER FIELD MANUAL
                </h2>
                <p className="font-pixel text-[9px] text-slate-400 mt-0.5">
                  CONTROLS · EVOLUTION · WILDLIFE · COMBAT
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onReturnToMenu}
              className="min-w-[40px] min-h-[40px] p-2 bg-slate-800 hover:bg-slate-700 text-yellow-300 border-2 border-slate-600 shadow-[0_3px_0_#0f172a] active:translate-y-0.5 cursor-pointer flex items-center justify-center"
              aria-label="Close How to Play"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-5 text-sm text-slate-300 font-body">
            {/* Controls Grid */}
            <div>
              <h3 className="text-yellow-300 font-pixel-arcade text-[10px] sm:text-xs tracking-wider mb-3 flex items-center gap-2">
                <Play className="w-3.5 h-3.5 text-amber-400" />
                <span>KEYBOARD &amp; TOUCH CONTROLS</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {[
                  { key: 'A / D · ◀ ▶', action: 'Walk, Push Raft & Set Sea Speed' },
                  { key: 'SPACE / W / ▲', action: 'Jump · Steer Raft Up at Sea' },
                  { key: 'X / K', action: 'Peck / Bite · Sword (Lv 30) · Axe' },
                  { key: '▼ / S · C', action: 'Crouch (Desert) · Shield · Raft Down' },
                  { key: 'E · T / 1–6', action: "Silkie Sam's Shop · Pixel Emotes" },
                  { key: 'ESC / P · R', action: 'Pause Menu · Quick Restart' },
                ].map(item => (
                  <div
                    key={item.key}
                    className="bg-slate-950/90 px-3 py-2.5 border-2 border-slate-800 flex items-center justify-between gap-2"
                  >
                    <span className="font-pixel-arcade text-[9px] text-amber-300 bg-slate-900 px-2 py-1 border border-amber-500/40 shrink-0">
                      {item.key}
                    </span>
                    <span className="text-[11px] text-slate-200 text-right">{item.action}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Growth Stages */}
            <div>
              <h3 className="text-yellow-300 font-pixel-arcade text-[10px] sm:text-xs tracking-wider mb-2.5 flex items-center gap-2">
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                <span>CHICKEN GROWTH &amp; EVOLUTION</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="bg-slate-950/80 p-3 border border-slate-800">
                  <div className="text-yellow-300 font-pixel-arcade text-[9px] mb-1">1. BABY CHICK (STAGES 1–9)</div>
                  <p className="text-[11px] text-slate-300 leading-snug">Nimble hatchling learning jumps, pellet collecting, and pasture trails.</p>
                </div>
                <div className="bg-slate-950/80 p-3 border border-slate-800">
                  <div className="text-yellow-300 font-pixel-arcade text-[9px] mb-1">2. JUVENILE (STAGES 10–14)</div>
                  <p className="text-[11px] text-slate-300 leading-snug">Stronger leaps and feathered crest—ready to face wild Timber Wolves.</p>
                </div>
                <div className="bg-slate-950/80 p-3 border border-slate-800">
                  <div className="text-yellow-300 font-pixel-arcade text-[9px] mb-1">3. TEEN HERO (STAGES 15–19)</div>
                  <p className="text-[11px] text-slate-300 leading-snug">Unlocks fierce Bite strikes and bold plumage across volcanic jungle temples.</p>
                </div>
                <div className="bg-slate-950/80 p-3 border border-slate-800">
                  <div className="text-yellow-300 font-pixel-arcade text-[9px] mb-1">4. ADULT CHAMPION (STAGES 20–45)</div>
                  <p className="text-[11px] text-slate-300 leading-snug">Conquer Arctic peaks, wield the Iron Sword against the Cockatrice, brave the Desert Lands, sail Peckerin Coast, and survive The Swamp Lands!</p>
                </div>
              </div>
            </div>

            {/* New Worlds Field Guide: World 7 (Desert Lands), World 8 (Peckerin Coast) & World 9 (The Swamp Lands) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="bg-amber-950/35 p-3.5 border border-amber-500/60 space-y-1.5">
                <span className="font-pixel-arcade text-[9px] text-amber-300 block">WORLD 7: THE DESERT LANDS (31–35)</span>
                <p className="text-[11px] text-slate-200"><strong className="text-rose-300">Falcon Ambush:</strong> On Stage 31, a Falcon steals your Royal Shield and Iron Sword! Hold <strong className="text-yellow-300">Down Arrow (▼ / S)</strong> to <strong>Crouch</strong> beneath diving Falcons and jump over <strong className="text-lime-300">Prickly Cactuses</strong>.</p>
                <p className="text-[11px] text-slate-200"><strong className="text-amber-300">Archaeology Brush &amp; Buried Hoards:</strong> Grab the <strong>Dig Brush</strong> on Level 31, then sweep Desert buried mounds (<strong className="text-yellow-300">X / K</strong>) in World 7 to unearth hidden treasure hoards of Pellet Coins!</p>
                <p className="text-[11px] text-slate-200"><strong className="text-yellow-200">Pyramid Background Sand Cats &amp; Kittens:</strong> Real-life Sahara Sand Cats roam, curl up to sleep, and eat meat from bones right on the sunlit dunes beside the Great Pyramids.</p>
              </div>
              <div className="bg-sky-950/40 p-3.5 border border-sky-500/60 space-y-1.5">
                <span className="font-pixel-arcade text-[9px] text-sky-300 block">WORLD 8: PECKERIN COAST (36–40)</span>
                <p className="text-[11px] text-slate-200"><strong className="text-amber-300">Axe, Trees &amp; Raft:</strong> Pull the <strong>Axe</strong> from the beach stump, chop coastal trees with <strong>X / K</strong>, build your raft from fallen logs, and push it into the sea.</p>
                <p className="text-[11px] text-slate-200"><strong className="text-rose-300">Sea Rocks, Sharks &amp; Rock Chests:</strong> Dodge rocks &amp; lunging <strong>Sharks</strong> with <strong className="text-yellow-300">▲ / ▼</strong>, and sail close to the <strong>Rock Chest</strong> perched on sea rocks to crack open a rich stash of Pellet Coins!</p>
                <p className="text-[11px] text-slate-200"><strong className="text-sky-200">Coastal Seagulls:</strong> Real-life coastal gulls soar overhead, dive for silver fish, and perch peacefully on your raft before flying away.</p>
              </div>
              <div className="bg-emerald-950/45 p-3.5 border border-lime-500/60 space-y-1.5 sm:col-span-2">
                <span className="font-pixel-arcade text-[9px] text-lime-300 block">WORLD 9: THE SWAMP LANDS (41–45)</span>
                <p className="text-[11px] text-slate-200"><strong className="text-rose-300">Crocodiles (8 Hearts) &amp; Alligators (9 Hearts):</strong> Like sharks of the bayou, they stalk through murky emerald water, hunt fish, <strong>climb onto mossy mudbanks to rest and nap</strong>, then slip back into the water to snack on you!</p>
                <p className="text-[11px] text-slate-200"><strong className="text-amber-300">Catfish &amp; 4 Bayou Fish:</strong> Spot whiskered <strong>Catfish</strong>, armored <strong>Alligator Gar</strong>, shimmering <strong>Golden Koi</strong>, emerald <strong>Bayou Bass</strong>, and flat-snouted <strong>Spoonbill Paddlefish</strong> darting beneath blooming lily pads.</p>
                <p className="text-[11px] text-slate-200"><strong className="text-lime-200">Lush Chests &amp; Swamp Flora:</strong> Open mossy <strong>Lush Chests</strong> perched on swamp rocks, and sail past moss-draped <strong>Bald Cypress</strong>, <strong>Weeping Willows</strong>, <strong>Bayou Mangroves</strong>, velvet <strong>Cattails</strong>, blooming <strong>Lily Pads</strong>, and snapping <strong>Venus Flytraps</strong>!</p>
              </div>
              <div className="bg-indigo-950/55 p-3.5 border border-cyan-400/60 space-y-1.5 sm:col-span-2">
                <span className="font-pixel-arcade text-[9px] text-cyan-300 block">WORLD 10: THE ROOSTRIA PLANET (46–60)</span>
                <p className="text-[11px] text-slate-200"><strong className="text-emerald-300">Grassy Landing &amp; Broken Rocket (46):</strong> Arrive on a peaceful grassy land filled only with trees and flowers. Find all <strong className="text-yellow-300">5 missing rocket pieces &amp; gear</strong>, return to fix the rocket, hold <strong className="text-yellow-300">→ / X</strong> to push it upright toward the sky, board inside (<strong className="text-yellow-300">▲ / X</strong>), and press the <strong className="text-rose-400">RED button</strong> to count down and blast off!</p>
                <p className="text-[11px] text-slate-200"><strong className="text-purple-300">Alien Wasteland (47–60):</strong> Dodge Blue &amp; Green <strong>Zlorps</strong> (evolved spitters fire toxic slime balls!) and erupting <strong>Toxic Fume Geysers</strong> that cause <strong>TOXIC WASTE</strong> drain.</p>
                <p className="text-[11px] text-slate-200"><strong className="text-emerald-300">Final Boss — The Reptilian (3 Stages · Stage 60):</strong> Only your <strong>BEAK</strong> hurts him (<strong>3 DMG</strong>)! <strong>1. Normal Rage:</strong> standard attacks &amp; Zlorps only. <strong>2. Enraged Stage:</strong> summons Zlorps plus Normal, Spitter &amp; Bomber Lizards. <strong>3. Max Rage:</strong> fast attacks, health regen, 4 extra tail spikes, red-yellow eyes, heavy tail whip &amp; thick green-blue-purple atomic beam!</p>
                <p className="text-[11px] text-slate-200"><strong className="text-cyan-200">Sampler Tool &amp; 70 Space Samples:</strong> Press <strong>F</strong> (or attack nearby / key <strong>Q</strong> to hold the Sampler) to scan sparkling rare samples that appear randomly across Stages 47–60. View them in the <strong>Sample Index</strong> and sell duplicates repeatedly at <strong>Silkie Sam&apos;s Shop</strong> for pellet coins!</p>
              </div>
            </div>

            {/* Creatures, Hazards & Field Journal */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="bg-slate-950/80 p-3.5 border border-rose-900/60 space-y-1.5">
                <span className="font-pixel-arcade text-[9px] text-rose-400 block">ENEMIES &amp; BOSS HEARTS</span>
                <p className="text-[11px] text-slate-300"><strong className="text-emerald-300">Snakes (3 Hearts):</strong> Venomous vipers &amp; Desert Rattlesnakes poison you (heart chests cure venom).</p>
                <p className="text-[11px] text-slate-300"><strong className="text-slate-100">Wolves &amp; Foxes (4 Hearts each):</strong> Timber Wolves &amp; swift Foxes take 4 hearts to beat—stomp or slash after their turns.</p>
                <p className="text-[11px] text-slate-300"><strong className="text-amber-200">Falcons (5) · Bears (6) · Sharks (7) · Crocs (8) · Gators (9):</strong> Strike crocs and gators while they rest on mudbanks or counter-slash their bayou lunges!</p>
                <p className="text-[11px] text-slate-300"><strong className="text-yellow-300">Farmer Jed &amp; The Cockatrice:</strong> Peck Farmer Jed’s boots on Stage 1 (rematch as Adult). Against the Cockatrice Boss, strike <strong className="text-yellow-200">1 decisive hit</strong> right when he <strong className="text-rose-300">bites or slashes</strong>!</p>
                <p className="text-[11px] text-slate-300"><strong className="text-emerald-300">The Reptilian (3 Stages · 40 Hearts) &amp; Space Lizards (3):</strong> Peck with your <strong className="text-cyan-300">BEAK ONLY (3 DMG)</strong>! Normal Rage summons Zlorps only; Enraged Stage adds all 3 lizard types (bites deal <strong>1 Heart max</strong>!); Max Rage regens HP, grows 4 tail spikes &amp; fires a thick green-blue-purple beam.</p>
              </div>
              <div className="bg-slate-950/80 p-3.5 border border-amber-900/60 space-y-1.5">
                <span className="font-pixel-arcade text-[9px] text-amber-400 block">HAZARDS, PLANTS &amp; BESTIARY LOG</span>
                <p className="text-[11px] text-slate-300"><strong className="text-slate-100">Magma Vents, Boulders &amp; Cactuses:</strong> Read volcanic plumes, leap over rolling granite and prickly Desert Cactuses.</p>
                <p className="text-[11px] text-slate-300"><strong className="text-slate-100">Stormclouds &amp; Sea Rocks:</strong> Dodge plasma lightning reticles in World 5 and steer clear of jagged sea rocks in World 8.</p>
                <p className="text-[11px] text-slate-300"><strong className="text-slate-100">Bestiary &amp; Plants Log:</strong> Every foe, boss, innocent animal (Pyramid Sand Cats &amp; Seagulls), and plant logs automatically!</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onReturnToMenu}
              className="w-full min-h-[44px] py-3 bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 hover:from-yellow-300 hover:to-amber-400 text-slate-950 font-bold font-pixel-arcade text-xs tracking-wider border-2 border-amber-700 shadow-[0_4px_0_#78350f] active:translate-y-1 active:shadow-[0_1px_0_#78350f] cursor-pointer"
            >
              GOT IT — RETURN TO MENU
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Settings Modal ---
  if (currentScreen === 'SETTINGS') {
    const currentDiff = saveData.difficulty || 'normal';

    return wrapWithPopup(
      <div className="absolute inset-0 bg-slate-950/92 flex flex-col items-center justify-center pt-14 px-3 pb-3 sm:pt-14 sm:px-4 sm:pb-4 z-40 overflow-y-auto">
        <div ref={settingsScrollRef} className="w-full max-w-md my-auto bg-slate-900 border-[3px] border-black rounded-2xl p-5 sm:p-6 flex flex-col max-h-[92vh] overflow-y-auto shadow-[0_4px_0_#000000]">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b-2 border-black mb-4">
            <div className="flex items-center gap-2">
              <Settings className="w-5 h-5 text-yellow-400" />
              <h2 className="font-pixel-arcade text-lg text-yellow-400 font-bold drop-shadow-[0_2px_0_#3b1302]">SETTINGS & MODES</h2>
            </div>
            <button
              onClick={onReturnToMenu}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-yellow-400 border-[2px] border-black shadow-[0_2px_0_#000000] cursor-pointer active:translate-y-[1px] active:shadow-none"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4">
            {/* Authenticated Adventurer Account Card — Press Adventurer side to customize profile; Logout stays separate */}
            {currentUser && (() => {
              const customName = saveData.displayName || currentUser.displayName || '';
              const nameStyleMeta = getNameStyleMeta(saveData.profileNameStyle);
              const bannerMeta = getBannerThemeMeta(saveData.profileBannerTheme);
              return (
                <div className={`p-2 border-[2px] border-amber-500 shadow-[2px_2px_0_#000000] flex items-center justify-between gap-2 ${bannerMeta.bgClass}`}>
                  <button
                    type="button"
                    onClick={onOpenProfileCustomizer}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-left p-1 rounded hover:bg-white/10 active:translate-y-[1px] transition-colors cursor-pointer group"
                    title="Customize your Adventurer profile, pixel avatar & username"
                  >
                    <PixelAvatarDisplay
                      encodedPixels={saveData.profileAvatarPixels}
                      frameStyle={saveData.profileFrameStyle || 'gold'}
                      size={40}
                      fallbackClassName="w-5 h-5"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-pixel-arcade text-[8px] text-yellow-400 font-bold group-hover:text-yellow-200">
                          ADVENTURER ACCOUNT
                        </span>
                        <Pencil className="w-3 h-3 text-amber-300 shrink-0" />
                      </div>
                      <div className={`font-pixel text-[8.5px] font-bold truncate max-w-[190px] ${customName ? nameStyleMeta.badgeClass : 'text-slate-200'}`}>
                        {customName || currentUser.email}
                      </div>
                      <div className={`font-pixel text-[7.5px] mt-0.5 ${currentUser.emailVerified ? 'text-emerald-400' : 'text-amber-300'}`}>
                        {saveData.profileTitle || 'Farmhouse Scout'} · {currentUser.emailVerified ? 'Cloud Sync ✓' : 'Local Save'}
                      </div>
                    </div>
                  </button>
                  {onLogOut && (
                    <button
                      type="button"
                      onClick={onLogOut}
                      className="px-2.5 py-1.5 bg-red-950 hover:bg-red-900 border border-red-500 text-red-200 font-pixel text-[8px] shadow-[1px_1px_0_#000] active:translate-x-[1px] active:translate-y-[1px] cursor-pointer shrink-0"
                    >
                      LOGOUT
                    </button>
                  )}
                </div>
              );
            })()}

            {/* ═══════════════════════════════════════════════════════════════
                GAME DIFFICULTY MODES (EASY, NORMAL, HARD) WITH LIVE DESCRIPTION
                ═══════════════════════════════════════════════════════════════ */}
            <div className="p-3.5 rounded-xl bg-slate-950 border-[2.5px] border-black shadow-[0_3px_0_#000000]">
              <div className="flex items-center justify-between mb-2">
                <span className="font-pixel-arcade text-[10px] text-yellow-400 font-bold flex items-center gap-1.5 drop-shadow-[0_1px_0_#3b1302]">
                  <Shield className="w-3.5 h-3.5 text-yellow-400" />
                  <span>DIFFICULTY MODE</span>
                </span>
                <span className="font-pixel-arcade text-[8.5px] text-yellow-300 uppercase px-2 py-0.5 rounded bg-yellow-950 border border-yellow-500/50">
                  {currentDiff.toUpperCase()}
                </span>
              </div>

              {/* 3 Difficulty Buttons */}
              <div className="grid grid-cols-3 gap-2 mb-3">
                {(['easy', 'normal', 'hard'] as const).map(d => {
                  const isActive = currentDiff === d;
                  const label = d === 'easy' ? 'EASY' : (d === 'normal' ? 'NORMAL' : 'HARD');
                  return (
                    <button
                      key={d}
                      onClick={() => onChangeDifficulty?.(d)}
                      className={`py-2 px-1 rounded-lg text-center font-pixel-arcade text-[10px] font-bold border-[2.5px] transition-all cursor-pointer ${
                        isActive
                          ? (d === 'easy'
                              ? 'bg-emerald-500 text-slate-950 border-black shadow-[0_3px_0_#000000]'
                              : d === 'hard'
                              ? 'bg-rose-500 text-slate-950 border-black shadow-[0_3px_0_#000000]'
                              : 'bg-yellow-400 text-slate-950 border-black shadow-[0_3px_0_#000000]')
                          : 'bg-slate-900 text-slate-400 border-slate-700/80 hover:bg-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Live Description of what happens to the game */}
              <div className="bg-slate-900 border border-slate-700/80 rounded-lg p-2.5 text-left text-[9.5px] font-pixel-arcade leading-relaxed">
                {currentDiff === 'easy' ? (
                  <div className="text-emerald-300 space-y-1">
                    <span className="text-emerald-400 font-bold block">🌱 EASY MODE SELECTED:</span>
                    <p>• <strong>50% Damage Taken:</strong> Hazards, enemies, and fireballs deal half damage!</p>
                    <p>• <strong>1.7s Invulnerability:</strong> Generous recovery window after taking any hit.</p>
                    <p>• <strong>Gentle Enemies:</strong> All enemies patrol and chase 25% slower.</p>
                  </div>
                ) : currentDiff === 'hard' ? (
                  <div className="text-rose-300 space-y-1">
                    <span className="text-rose-400 font-bold block">🔥 HARD MODE SELECTED:</span>
                    <p>• <strong>1.5x Damage Taken:</strong> Hazards, wolves, bears, and boss hits strike harder!</p>
                    <p>• <strong>0.9s Invulnerability:</strong> Tight recovery window tests fast reflexes.</p>
                    <p>• <strong>Fierce Enemies:</strong> Wolves, foxes, and bears charge & chase 25% faster!</p>
                  </div>
                ) : (
                  <div className="text-yellow-200 space-y-1">
                    <span className="text-yellow-400 font-bold block">⚔️ NORMAL MODE SELECTED (DEFAULT):</span>
                    <p>• <strong>Standard Balanced Damage:</strong> Classic platforming hearts & health scaling.</p>
                    <p>• <strong>1.2s Invulnerability:</strong> Standard recovery window after damage.</p>
                    <p>• <strong>Standard Agility:</strong> Balanced enemy patrols and genuine retro challenge.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Sound & Music Controls */}
            {(() => {
              const sfxPercent = saveData.soundEnabled ? Math.round((saveData.sfxVolume ?? 1) * 100) : 0;
              const musicPercent = saveData.musicEnabled ? Math.round((saveData.musicVolume ?? 1) * 100) : 0;
              return (
                <>
                  <div className="p-3 bg-slate-950 border-2 border-slate-700 shadow-[0_3px_0_#000000] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Volume2 className={`w-4 h-4 ${saveData.soundEnabled && sfxPercent > 0 ? 'text-emerald-400' : 'text-slate-500'}`} />
                        <div>
                          <span className="text-xs font-pixel-arcade text-slate-100 font-bold block">SOUND EFFECTS</span>
                          <span className="text-[9px] text-slate-400 font-body">Layered feather, steel &amp; wildlife audio</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onToggleSound}
                        className={`min-h-[38px] px-3.5 py-1.5 text-[10px] font-pixel-arcade font-bold border-2 border-black transition-all cursor-pointer active:translate-y-0.5 ${
                          saveData.soundEnabled && sfxPercent > 0
                            ? 'bg-emerald-500 text-slate-950 shadow-[0_3px_0_#064e3b]'
                            : 'bg-slate-800 text-slate-400 shadow-[0_3px_0_#000000]'
                        }`}
                      >
                        {saveData.soundEnabled && sfxPercent > 0 ? 'ON' : 'MUTED'}
                      </button>
                    </div>
                    <div className="flex items-center gap-2.5 pt-2 border-t border-slate-800">
                      <span className="text-[9px] font-pixel-arcade text-slate-400 w-16 shrink-0">SFX VOL</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={sfxPercent}
                        onChange={(e) => onSfxVolumeChange?.(Number(e.target.value) / 100)}
                        aria-label="Sound effects master volume"
                        className="flex-1 h-2 bg-slate-800 border border-slate-600 cursor-pointer accent-emerald-400"
                      />
                      <span
                        className={`text-[10px] font-pixel-arcade font-bold tabular-nums w-10 text-right shrink-0 ${
                          sfxPercent > 0 ? 'text-emerald-300' : 'text-slate-500'
                        }`}
                      >
                        {sfxPercent}%
                      </span>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-950 border-2 border-slate-700 shadow-[0_3px_0_#000000] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Music className={`w-4 h-4 ${saveData.musicEnabled && musicPercent > 0 ? 'text-yellow-400' : 'text-slate-500'}`} />
                        <div>
                          <span className="text-xs font-pixel-arcade text-slate-100 font-bold block">BIOME SOUNDTRACK</span>
                          <span className="text-[9px] text-slate-400 font-body">8 world themes, boss symphony &amp; lounge</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onToggleMusic}
                        className={`min-h-[38px] px-3.5 py-1.5 text-[10px] font-pixel-arcade font-bold border-2 border-black transition-all cursor-pointer active:translate-y-0.5 ${
                          saveData.musicEnabled && musicPercent > 0
                            ? 'bg-yellow-400 text-slate-950 shadow-[0_3px_0_#78350f]'
                            : 'bg-slate-800 text-slate-400 shadow-[0_3px_0_#000000]'
                        }`}
                      >
                        {saveData.musicEnabled && musicPercent > 0 ? 'ON' : 'MUTED'}
                      </button>
                    </div>
                    <div className="flex items-center gap-2.5 pt-2 border-t border-slate-800">
                      <span className="text-[9px] font-pixel-arcade text-slate-400 w-16 shrink-0">MUSIC VOL</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={musicPercent}
                        onChange={(e) => onMusicVolumeChange?.(Number(e.target.value) / 100)}
                        aria-label="Background music master volume"
                        className="flex-1 h-2 bg-slate-800 border border-slate-600 cursor-pointer accent-yellow-400"
                      />
                      <span
                        className={`text-[10px] font-pixel-arcade font-bold tabular-nums w-10 text-right shrink-0 ${
                          musicPercent > 0 ? 'text-yellow-300' : 'text-slate-500'
                        }`}
                      >
                        {musicPercent}%
                      </span>
                    </div>
                  </div>
                </>
              );
            })()}

            {/* Blood & Gore Toggle */}
            {onToggleGore && (() => {
              const goreRemoved = Boolean(saveData.disableGore);
              return (
                <div className="p-3 bg-slate-950 border-2 border-slate-700 shadow-[0_3px_0_#000000]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Droplets className={`w-4 h-4 ${goreRemoved ? 'text-slate-500' : 'text-rose-500'}`} />
                      <div>
                        <span className="text-xs font-pixel-arcade text-slate-100 font-bold block">BLOOD &amp; GORE</span>
                        <span className="text-[9px] text-slate-400 font-body">
                          {goreRemoved ? 'Blood hidden on enemies & wildlife' : 'Show blood splats on enemies & wildlife'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onToggleGore}
                      className={`min-h-[38px] px-3.5 py-1.5 text-[10px] font-pixel-arcade font-bold border-2 border-black transition-all cursor-pointer active:translate-y-0.5 whitespace-nowrap ${
                        goreRemoved
                          ? 'bg-emerald-500 text-slate-950 shadow-[0_3px_0_#064e3b]'
                          : 'bg-rose-600 text-white shadow-[0_3px_0_#4c0519]'
                      }`}
                    >
                      {goreRemoved ? 'Include gore' : 'Remove gore'}
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Coop Shop 2-Hour Cooldown Status */}
            {(() => {
              const isShopClosed = !saveData.hasCompletedGame && Boolean(saveData.shopClosedUntil && nowTime < saveData.shopClosedUntil);
              const remainingSec = isShopClosed ? Math.max(0, Math.floor((saveData.shopClosedUntil! - nowTime) / 1000)) : 0;
              const hours = Math.floor(remainingSec / 3600);
              const mins = Math.floor((remainingSec % 3600) / 60);
              const secs = remainingSec % 60;
              const timeStr = hours > 0 ? `${hours}h ${mins.toString().padStart(2, '0')}m` : `${mins}m ${secs.toString().padStart(2, '0')}s`;

              return (
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border-[2.5px] border-black shadow-[0_3px_0_#000000]">
                  <div className="flex items-center gap-2.5">
                    <Store className="w-4 h-4 text-yellow-400" />
                    <div className="text-left">
                      <span className="text-xs font-pixel-arcade text-slate-200 font-bold block">UPGRADES & SKINS SHOP</span>
                      <span className="text-[8px] font-pixel-arcade text-slate-400">
                        {isShopClosed ? `Reopens in ${timeStr}` : 'Shop currently OPEN'}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1.5 rounded-lg text-[9px] font-pixel-arcade font-bold border-[2px] border-black flex items-center gap-1.5 ${
                      isShopClosed
                        ? 'bg-rose-950 border-rose-500 text-rose-300'
                        : 'bg-emerald-500 text-slate-950'
                    }`}
                  >
                    <PixelBell className="w-3 h-3" />
                    <span>{isShopClosed ? 'CLOSED' : 'OPEN'}</span>
                  </span>
                </div>
              );
            })()}

            {/* Reset Saved Progress */}
            <div className="pt-2 border-t-2 border-slate-800">
              {!showResetConfirm ? (
                <button
                  onClick={() => setShowResetConfirm(true)}
                  className="w-full py-2.5 px-4 rounded-xl bg-rose-950/80 hover:bg-rose-900 text-rose-300 text-[10px] font-pixel-arcade font-bold border-[2px] border-black shadow-[0_2px_0_#000000] transition-colors cursor-pointer"
                >
                  RESET SAVED PROGRESS...
                </button>
              ) : (
                <div className="p-3 bg-rose-950/95 border-[2.5px] border-black rounded-xl space-y-2 text-center shadow-[0_3px_0_#000000]">
                  <p className="text-[10px] font-pixel-arcade text-rose-200 font-bold">
                    ARE YOU SURE? THIS RESETS UNLOCKED STAGES & COINS!
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      onClick={() => {
                        onResetProgress();
                        setShowResetConfirm(false);
                      }}
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-[9px] font-pixel-arcade font-bold border border-black cursor-pointer shadow-[0_2px_0_#000000]"
                    >
                      YES, RESET
                    </button>
                    <button
                      onClick={() => setShowResetConfirm(false)}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[9px] font-pixel-arcade font-bold border border-black cursor-pointer"
                    >
                      CANCEL
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <TabletScrollButtons containerRef={settingsScrollRef} className="mt-4" />

          <button
            onClick={onReturnToMenu}
            className="mt-3 w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-yellow-400 font-pixel-arcade text-[10px] font-bold border-[2.5px] border-black shadow-[0_3px_0_#000000] cursor-pointer active:translate-y-[1px]"
          >
            ← BACK TO MENU
          </button>
        </div>
      </div>
    );
  }

  // --- Pause Menu ---
  if (currentScreen === 'PAUSED') {
    return wrapWithPopup(
      <div className="absolute inset-0 bg-slate-950/92 flex flex-col items-center justify-center p-3 sm:p-4 z-40 overflow-y-auto">
        <div className="px-panel !border-amber-400 w-full max-w-sm my-auto p-5 sm:p-7 flex flex-col items-center text-center max-h-[92vh] overflow-y-auto">
          <h2 className="font-pixel-arcade text-xl sm:text-2xl text-yellow-400 mb-1 pixel-title-shadow">
            GAME PAUSED
          </h2>
          <p className="text-[10px] text-yellow-300 mb-5 font-pixel-arcade pixel-text-outline">STAGE {activeLevelId} / 60</p>

          <div className="w-full space-y-2.5">
            <button
              onClick={onResume}
              className="px-btn px-btn-emerald w-full py-3 px-4 text-xs cursor-pointer flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current text-emerald-50" />
              <span className="pixel-text-outline">RESUME GAME</span>
            </button>
            <button
              onClick={onRestartLevel}
              className="px-btn px-btn-gold w-full py-2.5 px-4 text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-950 stroke-[2.5]" />
              <span>RESTART STAGE</span>
            </button>
            {(() => {
              const isShopClosed = !saveData.hasCompletedGame && Boolean(saveData.shopClosedUntil && nowTime < saveData.shopClosedUntil);
              const remainingSec = isShopClosed ? Math.max(0, Math.floor((saveData.shopClosedUntil! - nowTime) / 1000)) : 0;
              const hours = Math.floor(remainingSec / 3600);
              const mins = Math.floor((remainingSec % 3600) / 60);
              const secs = remainingSec % 60;
              const timeStr = hours > 0 ? `${hours}h ${mins.toString().padStart(2, '0')}m` : `${mins}m ${secs.toString().padStart(2, '0')}s`;

              return (
                <button
                  type="button"
                  onClick={() => onOpenScreen('SHOP')}
                  className={`px-btn w-full py-2.5 px-4 text-xs flex items-center justify-between cursor-pointer ${
                    isShopClosed
                      ? 'px-btn-slate opacity-75 hover:opacity-90'
                      : 'px-btn-wood'
                  }`}
                  title={isShopClosed ? `Shop is closed for 2 hours! Reopens in: ${timeStr}` : 'Enter Upgrades & Skins Shop'}
                  aria-disabled={isShopClosed}
                >
                  <div className="flex items-center gap-2">
                    <Store className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span className="pixel-text-outline">UPGRADES &amp; SKINS</span>
                  </div>
                  {isShopClosed ? (
                    <span className="text-[8.5px] font-pixel-arcade px-1.5 py-0.5 bg-rose-950 border border-rose-500 text-rose-300 font-bold flex items-center gap-1">
                      <Lock className="w-2.5 h-2.5 text-rose-400" />
                      <span>CLOSED</span>
                    </span>
                  ) : (
                    <span className="text-[8.5px] font-pixel-arcade px-1.5 py-0.5 bg-emerald-950 border border-emerald-400 text-emerald-300 font-bold">
                      OPEN
                    </span>
                  )}
                </button>
              );
            })()}
            <button
              onClick={() => onOpenScreen('QUESTS_BADGES')}
              className="px-btn px-btn-cobalt w-full py-2.5 px-4 text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Scroll className="w-3.5 h-3.5 stroke-[2.5]" />
              <span className="pixel-text-outline">QUESTS &amp; BADGES</span>
            </button>
            <button
              onClick={() => onOpenScreen('LEVEL_SELECT')}
              className="px-btn px-btn-violet w-full py-2.5 px-4 text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5 stroke-[2.5]" />
              <span className="pixel-text-outline">LEVEL SELECTION</span>
            </button>
            <button
              onClick={onReturnToMenu}
              className="px-btn px-btn-slate w-full py-2.5 px-4 text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <MenuIcon className="w-3.5 h-3.5 stroke-[2.5]" />
              <span className="pixel-text-outline">MAIN MENU</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Evolution Screen: Only the centered 'Continue Adventure!' button ---
  if (currentScreen === 'EVOLUTION') {
    return wrapWithPopup(
      <div className="absolute inset-0 bg-slate-950/92 flex items-center justify-center p-4 z-40 select-none">
        <button
          onClick={onNextLevel}
          className="px-btn px-btn-gold px-8 sm:px-12 py-4 sm:py-5 text-xs sm:text-sm cursor-pointer flex items-center justify-center gap-3 animate-pulse hover:animate-none"
        >
          <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current text-slate-950" />
          <span>CONTINUE ADVENTURE!</span>
        </button>
      </div>
    );
  }

  // --- Next World Loading Screen (1% to 100%, Biome Preview & Field Tip) ---
  if (currentScreen === 'WORLD_LOADING') {
    const targetLevel = LEVELS.find(l => l.id === activeLevelId) || LEVELS[0];
    const isReady = worldLoadPercent >= 100;
    const loadingStatus =
      worldLoadPercent < 30
        ? 'SHAPING BIOME TERRAIN...'
        : worldLoadPercent < 65
        ? 'PLACING SAFE CHECKPOINTS...'
        : worldLoadPercent < 95
        ? 'SUMMONING WILDLIFE & COAT MORPHS...'
        : isReady
        ? 'BIOME READY — 100%'
        : 'TUNING ATMOSPHERE...';

    const worldThemes: Record<number, { gradient: string; accent: string; tip: string }> = {
      1: {
        gradient: 'from-sky-950 via-slate-950 to-emerald-950',
        accent: 'border-emerald-400 text-emerald-300',
        tip: 'Collect every golden corn pellet you spot—Silkie Sam rewards early explorers with lasting upgrades.',
      },
      2: {
        gradient: 'from-sky-950 via-slate-950 to-teal-950',
        accent: 'border-sky-400 text-sky-300',
        tip: 'Heritage Suffolk, Merino, Jacob, and Herdwick sheep graze these hills—all log automatically in your Bestiary.',
      },
      3: {
        gradient: 'from-indigo-950 via-slate-950 to-amber-950',
        accent: 'border-amber-400 text-amber-300',
        tip: 'Timber Wolves take 4 Hearts to beat and prowl in 4 coat colors. Leap onto their backs or strike after they turn.',
      },
      4: {
        gradient: 'from-emerald-950 via-slate-950 to-lime-950',
        accent: 'border-lime-400 text-lime-300',
        tip: 'Cunning Foxes take 4 Hearts (same as Wolves) and venomous Vipers take 3 Hearts—watch magma vents on stone bridges.',
      },
      5: {
        gradient: 'from-slate-900 via-blue-950 to-slate-950',
        accent: 'border-cyan-400 text-cyan-300',
        tip: 'Tundra Bears take 6 Hearts to beat! Keep moving whenever Stormclouds lock a red lightning ring underfoot.',
      },
      6: {
        gradient: 'from-red-950 via-slate-950 to-amber-950',
        accent: 'border-rose-400 text-rose-300',
        tip: 'Wait for the Ancient Cockatrice to SLASH his claws or BITE his jaws—land ONE decisive hit right then to defeat him!',
      },
      7: {
        gradient: 'from-amber-950 via-orange-950 to-slate-950',
        accent: 'border-amber-400 text-amber-300',
        tip: 'Desert Falcons take 5 Hearts and Rattlesnakes take 3 Hearts! Hold Down Arrow (▼ / S) to crouch under Falcon dives.',
      },
      8: {
        gradient: 'from-sky-950 via-cyan-950 to-slate-950',
        accent: 'border-sky-400 text-sky-300',
        tip: 'Coastal Sharks are fierce sea foes at 7 Hearts! Steer your raft with ▲ / ▼ or counter-slash as they lunge.',
      },
      9: {
        gradient: 'from-emerald-950 via-teal-950 to-slate-950',
        accent: 'border-lime-400 text-lime-300',
        tip: 'Crocodiles (8 Hearts) & Alligators (9 Hearts) climb onto mudbanks to nap—slash them while resting or dodge their water lunges!',
      },
      10: {
        gradient: 'from-emerald-950 via-indigo-950 to-slate-950',
        accent: 'border-cyan-400 text-cyan-300',
        tip: 'The Reptilian has 3 stages (Normal Rage, Enraged Stage & Max Rage)! Peck with your BEAK (3 DMG), watch his Max Rage regen & tri-color laser, and know tiny lizards bite for only 1 Heart max!',
      },
    };
    const wt = worldThemes[targetLevel.world] || worldThemes[1];
    const filledSegments = Math.round((worldLoadPercent / 100) * 12);

    return wrapWithPopup(
      <div
        onClick={() => {
          if (isReady) {
            onFinishWorldLoading?.();
          }
        }}
        className={`absolute inset-0 bg-slate-950 flex flex-col items-center justify-center p-4 z-40 select-none ${
          isReady ? 'cursor-pointer' : 'cursor-wait'
        }`}
      >
        <div className={`w-full max-w-md bg-gradient-to-b ${wt.gradient} border-4 border-yellow-400 pixel-panel-bevel p-6 sm:p-8 flex flex-col items-center text-center shadow-[0_0_60px_rgba(250,204,21,0.3)]`}>
          <div className={`px-3 py-1 bg-slate-950/80 border-2 ${wt.accent} font-pixel-arcade text-[9px] tracking-widest mb-3`}>
            WORLD {targetLevel.world} EXPEDITION
          </div>

          <h2 className="font-pixel-arcade text-lg sm:text-xl text-yellow-300 drop-shadow-[0_3px_0_#3b1302] mb-1.5">
            {targetLevel.worldName}
          </h2>
          <p className="font-pixel text-xs text-sky-200 mb-5">
            STAGE {targetLevel.id} / 60 · {targetLevel.title}
          </p>

          {/* Percentage Readout */}
          <div className="font-pixel-arcade text-3xl sm:text-4xl text-yellow-300 drop-shadow-[0_3px_0_#000000] tabular-nums mb-3">
            {worldLoadPercent}%
          </div>

          {/* 12-Segment Tactile Retro Progress Bar */}
          <div className="w-full h-7 bg-slate-950 border-2 border-yellow-400 p-1 mb-2.5 grid grid-cols-12 gap-1 shadow-inner">
            {Array.from({ length: 12 }).map((_, idx) => (
              <div
                key={idx}
                className={`h-full transition-colors duration-75 ${
                  idx < filledSegments
                    ? isReady
                      ? 'bg-emerald-400'
                      : 'bg-yellow-400'
                    : 'bg-slate-800/70'
                }`}
              />
            ))}
          </div>

          <p className="font-pixel text-[10px] text-amber-200/85 tracking-wider mb-5">
            {loadingStatus}
          </p>

          {/* Silkie Sam's Trail Tip Box */}
          <div className="w-full bg-slate-950/85 border-2 border-slate-700 p-3 text-left mb-5">
            <div className="font-pixel-arcade text-[8px] text-yellow-400 mb-1 tracking-wider">
              SILKIE SAM&apos;S FIELD TIP
            </div>
            <p className="text-[11px] text-slate-200 font-body leading-snug">
              {wt.tip}
            </p>
          </div>

          {/* Tap Screen Button ONLY renders once loading hits 100%! */}
          {isReady && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onFinishWorldLoading?.();
              }}
              className="w-full min-h-[46px] py-3.5 px-6 bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 hover:from-yellow-300 hover:to-amber-400 text-slate-950 font-pixel-arcade font-bold text-xs tracking-wider border-2 border-amber-700 shadow-[0_4px_0_#78350f] active:translate-y-1 active:shadow-[0_1px_0_#78350f] cursor-pointer animate-pulse"
            >
              ▶ ENTER WORLD {targetLevel.world} ◀
            </button>
          )}
        </div>
      </div>
    );
  }

  // --- Reincarnation (New Run / Restart Stage) vs Updated Restarting Loading Screen ---
  if (currentScreen === 'RESTART_LOADING') {
    if (restartLoadingKind !== 'reincarnation') {
      const targetLevel = LEVELS.find(l => l.id === activeLevelId) || LEVELS[0];
      const isBossStage = activeLevelId === 30 || activeLevelId === 60;
      const isReady = transitionLoadPercent >= 100;

      const worldStyles: Record<number, {
        bg: string;
        panel: string;
        accentHex: string;
        barGlow: string;
        horizonTop: string;
        horizonBottom: string;
        groundLip: string;
        groundSoil: string;
        groundStripe: string;
        tip: string;
      }> = {
        1: {
          bg: 'from-slate-950 via-emerald-950/90 to-slate-950',
          panel: 'bg-slate-950/94',
          accentHex: '#34d399',
          barGlow: 'rgba(52,211,153,0.45)',
          horizonTop: '#064e3b',
          horizonBottom: '#022c22',
          groundLip: '#22c55e',
          groundSoil: '#713f12',
          groundStripe: '#854d0e',
          tip: 'Collect golden corn pellets and keep an eye out for Silkie Sam’s upgrades.',
        },
        2: {
          bg: 'from-slate-950 via-sky-950/90 to-slate-950',
          panel: 'bg-slate-950/94',
          accentHex: '#38bdf8',
          barGlow: 'rgba(56,189,248,0.45)',
          horizonTop: '#0c4a6e',
          horizonBottom: '#082f49',
          groundLip: '#4ade80',
          groundSoil: '#78350f',
          groundStripe: '#92400e',
          tip: 'Time your hops across pasture hills and watch roaming sheep patrols.',
        },
        3: {
          bg: 'from-slate-950 via-indigo-950/90 to-slate-950',
          panel: 'bg-slate-950/94',
          accentHex: '#fbbf24',
          barGlow: 'rgba(251,191,36,0.45)',
          horizonTop: '#1e1b4b',
          horizonBottom: '#0f172a',
          groundLip: '#65a30d',
          groundSoil: '#451a03',
          groundStripe: '#713f12',
          tip: 'Timber Wolves take 4 Hearts — strike right after they turn around.',
        },
        4: {
          bg: 'from-slate-950 via-orange-950/90 to-slate-950',
          panel: 'bg-slate-950/94',
          accentHex: '#fb923c',
          barGlow: 'rgba(251,146,60,0.45)',
          horizonTop: '#7c2d12',
          horizonBottom: '#1c1917',
          groundLip: '#ea580c',
          groundSoil: '#292524',
          groundStripe: '#44403c',
          tip: 'Watch magma vents on bridges and dodge Venomous Vipers.',
        },
        5: {
          bg: 'from-slate-950 via-cyan-950/90 to-slate-950',
          panel: 'bg-slate-950/94',
          accentHex: '#22d3ee',
          barGlow: 'rgba(34,211,238,0.45)',
          horizonTop: '#164e63',
          horizonBottom: '#0f172a',
          groundLip: '#bae6fd',
          groundSoil: '#334155',
          groundStripe: '#475569',
          tip: 'Keep moving when Stormclouds mark a red lightning ring beneath you.',
        },
        6: {
          bg: 'from-slate-950 via-rose-950/92 to-slate-950',
          panel: 'bg-slate-950/95',
          accentHex: '#fb7185',
          barGlow: 'rgba(251,113,133,0.5)',
          horizonTop: '#881337',
          horizonBottom: '#1e1b2e',
          groundLip: '#e11d48',
          groundSoil: '#27272a',
          groundStripe: '#3f3f46',
          tip: 'Watch the Cockatrice wind up his SLASH or BITE — strike in that opening!',
        },
        7: {
          bg: 'from-slate-950 via-amber-950/90 to-slate-950',
          panel: 'bg-slate-950/94',
          accentHex: '#f59e0b',
          barGlow: 'rgba(245,158,11,0.45)',
          horizonTop: '#78350f',
          horizonBottom: '#292524',
          groundLip: '#fbbf24',
          groundSoil: '#92400e',
          groundStripe: '#b45309',
          tip: 'Hold Down Arrow (S / ▼) to duck beneath diving Desert Falcons.',
        },
        8: {
          bg: 'from-slate-950 via-sky-950/92 to-slate-950',
          panel: 'bg-slate-950/94',
          accentHex: '#38bdf8',
          barGlow: 'rgba(56,189,248,0.45)',
          horizonTop: '#0369a1',
          horizonBottom: '#082f49',
          groundLip: '#7dd3fc',
          groundSoil: '#0c4a6e',
          groundStripe: '#075985',
          tip: 'Steer your raft carefully and slash lunging Coastal Sharks.',
        },
        9: {
          bg: 'from-slate-950 via-emerald-950/92 to-slate-950',
          panel: 'bg-slate-950/94',
          accentHex: '#a3e635',
          barGlow: 'rgba(163,230,53,0.45)',
          horizonTop: '#14532d',
          horizonBottom: '#052e16',
          groundLip: '#84cc16',
          groundSoil: '#3f3f46',
          groundStripe: '#52525b',
          tip: 'Strike resting Crocodiles & Alligators on mudbanks before they lunge.',
        },
        10: {
          bg: 'from-slate-950 via-teal-950/92 to-indigo-950',
          panel: 'bg-slate-950/95',
          accentHex: '#2dd4bf',
          barGlow: 'rgba(45,212,191,0.5)',
          horizonTop: '#134e4a',
          horizonBottom: '#0f172a',
          groundLip: '#10b981',
          groundSoil: '#1e293b',
          groundStripe: '#334155',
          tip:
            activeLevelId === 60
              ? '3-Stage Reptilian: Zlorps only → Zlorps & all 3 lizards (1-heart max bite!) → Max Rage regen, 4 tail spikes & thick green-blue-purple laser!'
              : 'Clear Zlorps (5 HP), Spitters (9 HP), and Bomber Lizards before toxic geysers trap you.',
        },
      };
      const ws = worldStyles[targetLevel.world] || worldStyles[1];

      const headline =
        restartLoadingKind === 'restart'
          ? 'RESTARTING STAGE'
          : restartLoadingKind === 'replay'
          ? 'REPLAYING STAGE'
          : restartLoadingKind === 'respawn'
          ? isBossStage
            ? 'RETURNING TO ARENA'
            : 'RESPAWNING'
          : 'RETRYING STAGE';

      const statusText = isReady
        ? 'READY TO GO'
        : transitionLoadPercent < 30
        ? 'RESETTING ARENA...'
        : transitionLoadPercent < 62
        ? 'RESTORING HEARTS...'
        : transitionLoadPercent < 88
        ? 'RELOADING STAGE...'
        : 'LOCKING CHECKPOINT...';

      const totalSegments = 16;
      const filledSegments = Math.round((transitionLoadPercent / 100) * totalSegments);
      const activeBarColor = isReady ? '#4ade80' : ws.accentHex;

      return wrapWithPopup(
        <div
          onClick={() => {
            if (isReady) onFinishRestartLoading?.();
          }}
          className={`absolute inset-0 overflow-hidden bg-gradient-to-b ${ws.bg} flex flex-col items-center justify-center p-4 z-40 select-none ${
            isReady ? 'cursor-pointer' : 'cursor-wait'
          }`}
        >
          {/* Subtle 8-bit tactical grid backdrop */}
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)',
              backgroundSize: '32px 32px',
            }}
          />

          {/* Ambient corner glow */}
          <div
            className="pointer-events-none absolute inset-0 opacity-45"
            style={{
              background: `radial-gradient(circle at 50% 42%, ${ws.barGlow} 0%, rgba(2,6,23,0) 64%)`,
            }}
          />

          {/* Main Updated Restart Card */}
          <div
            className={`relative z-10 w-full max-w-md ${ws.panel} border-4 p-5 sm:p-7 flex flex-col items-center text-center`}
            style={{
              borderColor: ws.accentHex,
              boxShadow: `0 0 0 3px #020617, 0 12px 0 rgba(0,0,0,0.72), 0 0 42px ${ws.barGlow}`,
            }}
          >
            {/* Unboxed Stage Context Metadata */}
            <div className="flex items-center gap-2 font-pixel text-[9px] text-slate-300 tracking-wider mb-2.5">
              <span style={{ color: ws.accentHex }}>
                {isBossStage ? 'BOSS REALM' : `WORLD ${targetLevel.world}`}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="tabular-nums">STAGE {targetLevel.id} / 60</span>
            </div>

            {/* Action Headline */}
            <h2
              className="font-pixel-arcade text-base sm:text-lg tracking-wider mb-1.5 leading-snug"
              style={{
                color: '#fef9c3',
                textShadow: `0 3px 0 #020617, 0 0 14px ${ws.barGlow}`,
              }}
            >
              {headline}
            </h2>
            <p className="font-pixel text-[10px] text-slate-300 mb-4 max-w-xs leading-snug">
              {targetLevel.title}
            </p>

            {/* Animated Pixel Runner Lane */}
            <div
              className="relative w-full h-24 border-2 border-slate-950 overflow-hidden mb-4"
              style={{
                background: `linear-gradient(to bottom, ${ws.horizonTop} 0%, ${ws.horizonBottom} 100%)`,
                boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.14), inset 0 -3px 0 rgba(0,0,0,0.55)',
              }}
            >
              {/* Distant pixel stars / atmospheric specks */}
              <div className="absolute top-3 left-[12%] w-1 h-1 bg-white/75" />
              <div className="absolute top-6 left-[34%] w-1.5 h-1.5 bg-white/55" />
              <div className="absolute top-2.5 left-[62%] w-1 h-1 bg-white/80" />
              <div className="absolute top-7 left-[82%] w-1.5 h-1.5 bg-white/60" />

              {/* Checkpoint / Arena flag marker on right */}
              <div className="absolute right-6 bottom-6 flex flex-col items-center">
                <div
                  className="w-5 h-3.5 border border-slate-950 ml-3 retry-spark-glow"
                  style={{ backgroundColor: activeBarColor }}
                />
                <div className="w-1 h-8 bg-slate-200 border-x border-slate-950" />
              </div>

              {/* Trailing feathers behind hopping chick */}
              <div className="pointer-events-none absolute left-[24%] bottom-9 w-2.5 h-1 bg-yellow-100 retry-feather-drift" />
              <div
                className="pointer-events-none absolute left-[22%] bottom-12 w-2 h-1 bg-white retry-feather-drift"
                style={{ animationDelay: '0.32s' }}
              />

              {/* Hopping Pixel Chick */}
              <div className="absolute left-[26%] bottom-[26px] flex flex-col items-center">
                <div className="retry-chick-hop">
                  <PixelChick className="w-10 h-10 drop-shadow-[0_2px_0_rgba(0,0,0,0.65)]" />
                </div>
              </div>
              {/* Ground shadow under chick */}
              <div className="absolute left-[28%] bottom-[21px] w-7 h-1.5 bg-black retry-shadow-scale" />

              {/* Scrolling 8-bit ground strip (compositor-only translateX) */}
              <div
                className="absolute bottom-0 left-0 h-6 flex retry-track-scroll"
                style={{ width: 'calc(100% + 96px)' }}
              >
                {Array.from({ length: 16 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="w-12 h-full shrink-0 flex flex-col"
                    style={{ backgroundColor: idx % 2 === 0 ? ws.groundSoil : ws.groundStripe }}
                  >
                    <div
                      className="h-2 w-full border-b border-slate-950/60"
                      style={{ backgroundColor: ws.groundLip }}
                    />
                    <div className="flex-1 flex items-center justify-around opacity-40">
                      <span className="w-2 h-1 bg-slate-950" />
                      <span className="w-1.5 h-1 bg-black/60" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Percentage + Status Line */}
            <div className="w-full flex items-baseline justify-between mb-2">
              <span className="font-pixel text-[9px] text-slate-300 tracking-wider">
                {statusText}
              </span>
              <span
                className="font-pixel-arcade text-xl sm:text-2xl tabular-nums"
                style={{
                  color: activeBarColor,
                  textShadow: '0 2px 0 #020617',
                }}
              >
                {transitionLoadPercent}%
              </span>
            </div>

            {/* 16-Segment Retro Progress Bar */}
            <div
              className="w-full h-6 bg-slate-900 border-2 p-1 grid grid-cols-16 gap-0.5 mb-4"
              style={{
                borderColor: ws.accentHex,
                boxShadow: 'inset 0 2px 0 rgba(0,0,0,0.65)',
              }}
            >
              {Array.from({ length: totalSegments }).map((_, idx) => {
                const isLit = idx < filledSegments;
                return (
                  <div
                    key={idx}
                    className="h-full transition-opacity duration-75"
                    style={{
                      backgroundColor: isLit ? activeBarColor : '#1e293b',
                      opacity: isLit ? 1 : 0.55,
                      boxShadow: isLit ? `inset 0 2px 0 rgba(255,255,255,0.42)` : 'none',
                    }}
                  />
                );
              })}
            </div>

            {/* Quick Tip Footer */}
            <div className="w-full border-t-2 border-slate-800 pt-3 text-left">
              <p className="text-[10.5px] text-slate-300 font-body leading-snug">
                <span className="font-pixel-arcade text-[8px] mr-1.5" style={{ color: ws.accentHex }}>
                  TIP:
                </span>
                {ws.tip}
              </p>
            </div>
          </div>
        </div>
      );
    }

    const filledSegments = Math.round((transitionLoadPercent / 100) * 12);
    return wrapWithPopup(
      <div
        onClick={() => {
          if (transitionLoadPercent >= 100) onFinishRestartLoading?.();
        }}
        className="absolute inset-0 overflow-hidden bg-gradient-to-b from-sky-300 via-sky-100 to-amber-50 flex flex-col items-center justify-center p-4 z-40 select-none"
      >
        {/* Radiant Heavenly Golden Sunbeams */}
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              'radial-gradient(circle at 50% 12%, rgba(254, 240, 138, 0.95) 0%, rgba(254, 249, 195, 0.45) 36%, rgba(186, 230, 253, 0) 72%)',
          }}
        />
        <div
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[560px] opacity-35"
          style={{
            background:
              'conic-gradient(from 160deg at 50% 0%, transparent 0deg, rgba(253,224,71,0.55) 14deg, transparent 28deg, rgba(255,255,255,0.65) 42deg, transparent 58deg, rgba(253,224,71,0.5) 74deg, transparent 90deg)',
          }}
        />

        {/* Billowing Upper Clouds of Heaven */}
        <div className="pointer-events-none absolute -top-8 left-0 right-0 flex justify-between opacity-90">
          <div className="w-56 h-24 rounded-full bg-white/90 blur-[2px] -ml-10 shadow-[0_12px_30px_rgba(125,211,252,0.45)]" />
          <div className="w-72 h-28 rounded-full bg-white/95 blur-[1px] -mt-6 shadow-[0_12px_32px_rgba(253,224,71,0.3)]" />
          <div className="w-60 h-24 rounded-full bg-white/90 blur-[2px] -mr-10 shadow-[0_12px_30px_rgba(125,211,252,0.45)]" />
        </div>

        {/* Billowing Lower Sea of Heaven Clouds */}
        <div className="pointer-events-none absolute -bottom-10 left-0 right-0 flex items-end justify-around">
          <div className="w-64 h-32 rounded-full bg-white/95 -ml-12 shadow-[0_-10px_30px_rgba(255,255,255,0.9)]" />
          <div className="w-80 h-36 rounded-full bg-white -mb-4 shadow-[0_-12px_36px_rgba(254,240,138,0.5)]" />
          <div className="w-72 h-32 rounded-full bg-white/95 -mr-12 shadow-[0_-10px_30px_rgba(255,255,255,0.9)]" />
        </div>

        {/* Gentle Floating Feathers & Heavenly Light Motes */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute left-[18%] top-[34%] w-2.5 h-2.5 rounded-full bg-yellow-200 animate-bounce opacity-85" />
          <div className="absolute left-[80%] top-[28%] w-2 h-2 rounded-full bg-white animate-pulse opacity-90" />
          <div className="absolute left-[24%] bottom-[26%] w-3 h-1.5 rounded-full bg-white/90 -rotate-12 animate-pulse" />
          <div className="absolute right-[22%] bottom-[30%] w-3 h-1.5 rounded-full bg-amber-100 rotate-12 animate-bounce" />
        </div>

        {/* Heavenly Reincarnation Shrine Card */}
        <div className="relative z-10 w-full max-w-md bg-white/85 backdrop-blur-md border-4 border-amber-300 shadow-[0_16px_50px_rgba(14,116,144,0.22),0_0_40px_rgba(253,224,71,0.55)] p-6 sm:p-8 flex flex-col items-center text-center">
          {/* Glowing Golden Halo + Chick Emblem */}
          <div className="flex flex-col items-center mb-3">
            <div className="w-12 h-3 rounded-full border-2 border-amber-400 bg-yellow-200/70 shadow-[0_0_16px_rgba(250,204,21,0.95)] mb-1.5 animate-pulse" />
            <div className="w-14 h-14 bg-gradient-to-b from-sky-100 to-amber-50 border-2 border-amber-300 flex items-center justify-center shadow-inner">
              <PixelChick className="w-10 h-10" />
            </div>
          </div>

          <h2 className="font-pixel-arcade text-sm sm:text-base text-amber-800 drop-shadow-[0_2px_0_rgba(255,255,255,0.9)] mb-2 leading-relaxed">
            reincarnation processing...
          </h2>
          <p className="font-pixel text-[10px] text-sky-800/90 mb-5">
            DRIFTING THROUGH THE CLOUDS OF HEAVEN
          </p>

          {/* Percentage Readout */}
          <div className="font-pixel-arcade text-2xl sm:text-3xl text-amber-600 tabular-nums mb-3">
            {transitionLoadPercent}%
          </div>

          {/* 12-Segment Heavenly Golden Progress Bar */}
          <div className="w-full h-6 bg-sky-100/90 border-2 border-amber-400 p-1 grid grid-cols-12 gap-1 shadow-inner">
            {Array.from({ length: 12 }).map((_, idx) => (
              <div
                key={idx}
                className={`h-full transition-colors duration-75 ${
                  idx < filledSegments ? 'bg-gradient-to-t from-amber-400 to-yellow-300' : 'bg-sky-200/60'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // --- Death Transition Loading Screen (Shown immediately upon dying before Game Over) ---
  if (currentScreen === 'DEATH_LOADING') {
    const filledSegments = Math.round((transitionLoadPercent / 100) * 12);
    const activeDeath = deathMessage || pickDeathMessage('generic');
    return wrapWithPopup(
      <div
        onClick={() => {
          if (transitionLoadPercent >= 100) onFinishDeathLoading?.();
        }}
        className="absolute inset-0 overflow-hidden bg-gradient-to-b from-black via-rose-950 to-slate-950 flex flex-col items-center justify-center p-4 z-40 select-none"
      >
        {/* Subtle Crimson Fallen Vignette */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(159, 18, 57, 0.25) 0%, rgba(2, 6, 23, 0.88) 78%)',
          }}
        />

        {/* Drifting Fallen Feathers */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-70">
          <div className="absolute left-[22%] top-[24%] w-3.5 h-1.5 rounded-full bg-rose-200/80 rotate-12 animate-bounce" />
          <div className="absolute right-[24%] top-[30%] w-3 h-1.5 rounded-full bg-slate-200/75 -rotate-12 animate-pulse" />
          <div className="absolute left-[32%] bottom-[25%] w-2.5 h-1 rounded-full bg-rose-300/70 rotate-45 animate-pulse" />
        </div>

        <div
          className="relative z-10 w-full max-w-md bg-slate-950/92 border-4 p-6 sm:p-8 flex flex-col items-center text-center shadow-[0_0_60px_rgba(225,29,72,0.38)]"
          style={{ borderColor: activeDeath.borderColor }}
        >
          {/* Cause-Specific Pixel Emblem */}
          <div
            className="w-13 h-13 bg-slate-900/90 border-2 flex items-center justify-center mb-3 shadow-[0_0_22px_rgba(244,63,94,0.4)]"
            style={{ borderColor: activeDeath.accentColor }}
          >
            <DeathCauseEmblem iconType={activeDeath.iconType} accentColor={activeDeath.accentColor} />
          </div>

          <div
            className="font-pixel text-[8px] tracking-widest px-2.5 py-1 border mb-2.5 uppercase"
            style={{
              color: activeDeath.accentColor,
              borderColor: activeDeath.borderColor,
              backgroundColor: 'rgba(15, 23, 42, 0.85)',
            }}
          >
            {activeDeath.badge}
          </div>

          <h2
            className="font-pixel-arcade text-sm sm:text-base drop-shadow-[0_3px_0_#0f172a] mb-2 leading-snug"
            style={{ color: activeDeath.accentColor }}
          >
            {activeDeath.loadingTitle}
          </h2>
          <p className="font-pixel text-[9px] text-slate-200/90 mb-4 leading-relaxed">
            {activeDeath.subtitle}
          </p>
          <p className="font-pixel text-[8px] text-rose-200/70 mb-4">
            GATHERING SCATTERED FEATHERS · STAGE {activeLevelId}
          </p>

          <div className="font-pixel-arcade text-2xl sm:text-3xl text-rose-300 tabular-nums mb-3">
            {transitionLoadPercent}%
          </div>

          {/* 12-Segment Progress Bar */}
          <div
            className="w-full h-6 bg-slate-950 border-2 p-1 grid grid-cols-12 gap-1 shadow-inner"
            style={{ borderColor: activeDeath.borderColor }}
          >
            {Array.from({ length: 12 }).map((_, idx) => (
              <div
                key={idx}
                className="h-full transition-colors duration-75"
                style={{
                  backgroundColor: idx < filledSegments ? activeDeath.accentColor : 'rgba(30, 41, 59, 0.8)',
                }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // --- Waiting Screen & Level Clear Summary (Styled with Cock a Doodle Yellow Theme) ---
  if (currentScreen === 'LEVEL_CLEAR') {
    const currentLevel = LEVELS.find(l => l.id === activeLevelId);
    const nextLevel = LEVELS.find(l => l.id === activeLevelId + 1);
    const isMaxLevel = activeLevelId >= 60;
    const maxHearts = 3 + (saveData.upgrades?.extraHearts || 0);

    let stageName = 'Baby Chick';
    let nextMilestone = 'Level 10 (Juvenile Chicken)';
    let progressPercent = (activeLevelId / 10) * 100;
    if (activeLevelId >= 46) {
      stageName = 'Roostria Star Voyager';
      nextMilestone = activeLevelId >= 60 ? 'Apex of Roostria Complete!' : `Level ${activeLevelId + 1} (Roostria Wasteland)`;
      progressPercent = ((activeLevelId - 45) / 15) * 100;
    } else if (activeLevelId >= 41) {
      stageName = 'Swamp Lands Explorer';
      nextMilestone = 'Level 46 (The Roostria Planet)';
      progressPercent = ((activeLevelId - 40) / 5) * 100;
    } else if (activeLevelId >= 36) {
      stageName = 'Peckerin Coast Sea Captain';
      nextMilestone = 'Level 41 (The Swamp Lands)';
      progressPercent = ((activeLevelId - 35) / 5) * 100;
    } else if (activeLevelId >= 31) {
      stageName = 'Shieldless Desert Survivor';
      nextMilestone = 'Level 36 (Peckerin Coast)';
      progressPercent = ((activeLevelId - 30) / 5) * 100;
    } else if (activeLevelId >= 20) {
      stageName = 'Mighty Adult Chicken';
      nextMilestone = 'Level 30 (Mount Cluckmore Summit)';
      progressPercent = ((activeLevelId - 20) / 10) * 100;
    } else if (activeLevelId >= 15) {
      stageName = 'Teen Chicken (Gold Armor & Sword)';
      nextMilestone = 'Level 20 (Adult Chicken)';
      progressPercent = ((activeLevelId - 15) / 5) * 100;
    } else if (activeLevelId >= 10) {
      stageName = 'Juvenile Chicken (Iron Armor & Sword)';
      nextMilestone = 'Level 15 (Teen Chicken)';
      progressPercent = ((activeLevelId - 10) / 5) * 100;
    }

    const hasFullCoins = coinsEarned >= 8;
    const starCount = hasFullCoins ? 3 : (coinsEarned >= 3 ? 2 : 1);

    return wrapWithPopup(
      <div className="absolute inset-0 bg-slate-950/92 flex flex-col items-center justify-center p-3 sm:p-4 z-40 overflow-y-auto">
        <div className="w-full max-w-lg bg-gradient-to-b from-slate-900 to-slate-950 border-2 border-yellow-500/80 rounded-3xl p-5 sm:p-7 flex flex-col items-center shadow-[0_0_50px_rgba(245,158,11,0.35)] max-h-[92vh] overflow-y-auto">
          
          {/* Header Badge */}
          <div className="flex items-center gap-2 px-3.5 py-1 rounded-full bg-yellow-950/40 border-2 border-yellow-500/80 text-yellow-400 text-[10px] font-pixel-arcade tracking-wider mb-2.5 drop-shadow-[0_2px_0_#3b1302]">
            <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
            <span>STAGE CLEARED</span>
          </div>

          <h2 className="font-pixel-arcade text-lg sm:text-2xl text-yellow-400 text-center mb-1 drop-shadow-[0_2px_0_#3b1302]">
            LEVEL {activeLevelId} CLEARED!
          </h2>
          <p className="text-[10px] sm:text-xs text-yellow-400/80 font-pixel-arcade mb-4 text-center">
            WORLD {currentLevel?.world || 1} • STAGE {activeLevelId} / 60
          </p>

          {/* 3 Golden Pixel Stars */}
          <div className="flex items-center gap-3 mb-4">
            {[1, 2, 3].map(s => {
              const earned = s <= starCount;
              return (
                <div
                  key={s}
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center border-2 transition-all ${
                    earned
                      ? 'bg-yellow-950/60 border-yellow-400 text-yellow-400 shadow-[0_0_15px_rgba(250,204,21,0.5)] scale-105'
                      : 'bg-slate-900/60 border-slate-700/60 text-slate-700 scale-95'
                  }`}
                >
                  <Star className={`w-5 h-5 ${earned ? 'fill-yellow-400 text-yellow-400' : 'text-slate-700'}`} />
                </div>
              );
            })}
          </div>

          {/* Chick Growth & Status Card */}
          <div className="w-full bg-slate-900/90 border-2 border-yellow-500/70 rounded-2xl p-4 mb-3.5 text-left space-y-2.5 shadow-[0_0_15px_rgba(245,158,11,0.2)]">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[9px] uppercase font-pixel-arcade tracking-wider text-yellow-400/70 block">Current Form</span>
                <span className="font-pixel-arcade text-xs text-yellow-400 font-bold drop-shadow-[0_2px_0_#3b1302]">{stageName}</span>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-yellow-950/60 border border-yellow-500/70 text-[10px] text-yellow-400 font-pixel-arcade">
                <span>{maxHearts} / {maxHearts} HEARTS</span>
              </div>
            </div>

            {/* Growth Progress Bar */}
            <div>
              <div className="flex items-center justify-between text-[9px] text-yellow-400/90 font-pixel-arcade mb-1">
                <span>Next Milestone:</span>
                <span className="text-yellow-400 font-bold">{nextMilestone}</span>
              </div>
              <div className="w-full h-3 bg-slate-950 rounded-full overflow-hidden border border-yellow-500/60 p-0.5">
                <div 
                  className="h-full bg-gradient-to-r from-yellow-500 to-yellow-300 rounded-full transition-all duration-500 shadow-[0_0_8px_rgba(250,204,21,0.6)]"
                  style={{ width: `${Math.min(100, Math.max(10, progressPercent))}%` }}
                />
              </div>
            </div>
          </div>

          {/* Pellet Coin Stats Bar */}
          <div className="w-full grid grid-cols-2 gap-3 mb-4">
            <div className="bg-slate-900/90 border-2 border-yellow-500/70 rounded-xl p-2.5 text-center shadow-[0_0_12px_rgba(245,158,11,0.2)]">
              <span className="text-[9px] text-yellow-400/80 block font-pixel-arcade">PELLET COINS COLLECTED</span>
              <span className="font-pixel-arcade text-sm text-yellow-400 font-bold drop-shadow-[0_2px_0_#3b1302]">+{coinsEarned} PELLET COINS</span>
            </div>
            <div className="bg-slate-900/90 border-2 border-yellow-500/70 rounded-xl p-2.5 text-center shadow-[0_0_12px_rgba(245,158,11,0.2)]">
              <span className="text-[9px] text-yellow-400/80 block font-pixel-arcade">LIFETIME PELLET COINS</span>
              <span className="font-pixel-arcade text-sm text-yellow-400 font-bold drop-shadow-[0_2px_0_#3b1302]">{saveData.totalCoins}</span>
            </div>
          </div>

          {/* Next Level Briefing & Scout Report */}
          {!isMaxLevel && nextLevel && (
            <div className="w-full bg-yellow-950/30 border-2 border-yellow-500/60 rounded-2xl p-3.5 mb-4 text-left shadow-sm">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[9px] font-pixel-arcade text-yellow-400 uppercase tracking-wider">
                  NEXT STAGE: LEVEL {nextLevel.id}
                </span>
                <span className="text-[9px] font-pixel-arcade text-yellow-400 bg-yellow-950/80 border border-yellow-500/50 px-2 py-0.5 rounded-full">
                  {nextLevel.worldName}
                </span>
              </div>
              <h4 className="font-pixel-arcade text-[11px] text-yellow-400 mb-1 drop-shadow-[0_2px_0_#3b1302]">STAGE {nextLevel.id} / 60</h4>
              <p className="text-[10px] text-yellow-300/90 font-pixel leading-relaxed">
                {nextLevel.hint || nextLevel.subtitle || 'Prepare your jumps! Safe resting spots are fewer ahead.'}
              </p>
            </div>
          )}

          {/* Action Buttons styled like Cock a Doodle */}
          <div className="w-full space-y-2">
            {!isMaxLevel ? (
              <button
                onClick={onNextLevel}
                className="w-full py-3.5 px-4 rounded-xl bg-slate-900/95 hover:bg-slate-800 text-yellow-400 font-bold font-pixel-arcade text-xs tracking-wider border-2 border-yellow-500/90 shadow-[0_0_20px_rgba(245,158,11,0.4)] drop-shadow-[0_2px_0_#3b1302] transition-all active:scale-98 cursor-pointer flex items-center justify-center gap-2"
              >
                <span>PROCEED TO LEVEL {activeLevelId + 1}</span>
                <ChevronRight className="w-4 h-4 text-yellow-400" />
              </button>
            ) : (
              <button
                onClick={onNextLevel}
                className="w-full py-3.5 px-4 rounded-xl bg-slate-900/95 hover:bg-slate-800 text-yellow-400 font-bold font-pixel-arcade text-xs tracking-wider border-2 border-yellow-500/90 shadow-[0_0_20px_rgba(245,158,11,0.4)] drop-shadow-[0_2px_0_#3b1302] transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <span>CLAIM VICTORY!</span>
                <Trophy className="w-4 h-4 text-yellow-400" />
              </button>
            )}

            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={onReplayLevel ?? onRestartLevel}
                className="py-2.5 px-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-yellow-400 text-[10px] font-pixel-arcade border-2 border-yellow-500/70 drop-shadow-[0_2px_0_#3b1302] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-yellow-400" /> REPLAY
              </button>
              <button
                onClick={() => onOpenScreen('LEVEL_SELECT')}
                className="py-2.5 px-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-yellow-400 text-[10px] font-pixel-arcade border-2 border-yellow-500/70 drop-shadow-[0_2px_0_#3b1302] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Map className="w-3.5 h-3.5 text-yellow-400" /> STAGES
              </button>
              <button
                onClick={onReturnToMenu}
                className="py-2.5 px-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-yellow-400 text-[10px] font-pixel-arcade border-2 border-yellow-500/70 drop-shadow-[0_2px_0_#3b1302] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MenuIcon className="w-3.5 h-3.5 text-yellow-400" /> MENU
              </button>
            </div>
          </div>

        </div>
      </div>
    );
  }

  // --- Game Over Modal (Pixelated Theme with Cause-Specific Death Message & Tip) ---
  if (currentScreen === 'GAME_OVER') {
    const activeDeath = deathMessage || pickDeathMessage('generic');
    return wrapWithPopup(
      <div className="absolute inset-0 bg-slate-950/92 flex flex-col items-center justify-center p-4 z-40">
        <div
          className="px-panel w-full max-w-md p-6 sm:p-7 flex flex-col items-center text-center"
          style={{ borderColor: activeDeath.borderColor }}
        >
          {/* Cause-Specific Pixel Death Emblem */}
          <div
            className="w-13 h-13 bg-slate-950 border-2 flex items-center justify-center mb-2.5 shadow-[3px_3px_0_#000000]"
            style={{ borderColor: activeDeath.accentColor }}
          >
            <DeathCauseEmblem iconType={activeDeath.iconType} accentColor={activeDeath.accentColor} />
          </div>

          <div
            className="font-pixel text-[8px] tracking-widest px-2.5 py-0.5 border mb-2 uppercase"
            style={{
              color: activeDeath.accentColor,
              borderColor: activeDeath.borderColor,
              backgroundColor: 'rgba(15, 23, 42, 0.9)',
            }}
          >
            {activeDeath.badge}
          </div>

          <h2
            className="font-pixel-arcade text-base sm:text-xl mb-1.5 pixel-title-shadow leading-snug"
            style={{ color: activeDeath.accentColor }}
          >
            {activeDeath.headline}
          </h2>
          <p className="text-[9.5px] text-slate-100 font-pixel leading-relaxed mb-3">
            {activeDeath.subtitle}
          </p>

          {/* Survival Tip Box */}
          <div className="w-full bg-slate-950/85 border-2 border-slate-700 px-3 py-2 mb-5 text-left">
            <div className="font-pixel text-[7.5px] text-yellow-300 mb-1 tracking-wider">
              ★ SURVIVAL TIP
            </div>
            <p className="font-pixel text-[8px] text-slate-300 leading-relaxed">
              {activeDeath.tip}
            </p>
          </div>

          <div className="w-full space-y-2.5">
            {/* RESPAWN / RETRY BUTTON WITH PIXELATED '!' SIGN */}
            <button
              onClick={
                (activeLevelId === 30 ||
                  (activeLevelId === 60 &&
                    (activeDeath.cause === 'the_reptilian' ||
                      activeDeath.cause === 'reptilian_venom' ||
                      activeDeath.cause === 'space_lizard' ||
                      activeDeath.cause === 'zlorp'))) &&
                onRespawn
                  ? onRespawn
                  : (onRetryLevel ?? onRestartLevel)
              }
              className="px-btn px-btn-gold w-full py-3.5 px-4 text-xs cursor-pointer flex items-center justify-center gap-2"
            >
              <svg viewBox="0 0 5 9" className="w-3.5 h-4.5" style={{ shapeRendering: 'crispEdges' }}>
                <rect x="1" y="0" width="3" height="5" fill="#3b1302" />
                <rect x="1.5" y="0.5" width="2" height="4" fill="#fef08a" />
                <rect x="2" y="1" width="1" height="3" fill="#ffffff" />
                <rect x="1" y="6" width="3" height="3" fill="#3b1302" />
                <rect x="1.5" y="6.5" width="2" height="2" fill="#fef08a" />
                <rect x="2" y="7" width="1" height="1" fill="#ffffff" />
              </svg>
              <span>
                {activeLevelId === 30 ||
                (activeLevelId === 60 &&
                  (activeDeath.cause === 'the_reptilian' ||
                    activeDeath.cause === 'reptilian_venom' ||
                    activeDeath.cause === 'space_lizard' ||
                    activeDeath.cause === 'zlorp'))
                  ? 'RESPAWN'
                  : 'RETRY LEVEL'}
              </span>
              <svg viewBox="0 0 5 9" className="w-3.5 h-4.5" style={{ shapeRendering: 'crispEdges' }}>
                <rect x="1" y="0" width="3" height="5" fill="#3b1302" />
                <rect x="1.5" y="0.5" width="2" height="4" fill="#fef08a" />
                <rect x="2" y="1" width="1" height="3" fill="#ffffff" />
                <rect x="1" y="6" width="3" height="3" fill="#3b1302" />
                <rect x="1.5" y="6.5" width="2" height="2" fill="#fef08a" />
                <rect x="2" y="7" width="1" height="1" fill="#ffffff" />
              </svg>
            </button>

            <button
              onClick={() => onOpenScreen('LEVEL_SELECT')}
              className="px-btn px-btn-slate w-full py-2.5 px-4 text-yellow-300 text-[10px] cursor-pointer"
            >
              <span className="pixel-text-outline">LEVEL SELECTION</span>
            </button>
            <button
              onClick={onReturnToMenu}
              className="px-btn px-btn-slate w-full py-2.5 px-4 text-yellow-300 text-[10px] cursor-pointer"
            >
              <span className="pixel-text-outline">MAIN MENU</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Grand Finale "TO BE CONTINUED..." Sign Screen (Level 45 Completion) ---
  if (currentScreen === 'VICTORY') {
    return wrapWithPopup(
      <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-md flex flex-col items-center justify-center p-4 z-40 overflow-y-auto">
        <div className="w-full max-w-lg bg-gradient-to-b from-slate-900 to-slate-950 border-2 border-amber-400 rounded-3xl p-6 sm:p-8 flex flex-col items-center text-center shadow-[0_0_65px_rgba(245,158,11,0.35)]">
          {/* Iconic Wooden & Gold Adventure Signpost: TO BE CONTINUED... */}
          <div className="relative mb-5 w-full max-w-md flex flex-col items-center">
            <div className="w-full bg-gradient-to-b from-amber-700 via-amber-800 to-amber-950 border-4 border-slate-950 shadow-[0_6px_0_#0f172a,inset_0_2px_0_rgba(253,224,71,0.5)] px-5 py-4 relative">
              {/* Corner iron rivets */}
              <span className="absolute top-2 left-2 w-2.5 h-2.5 bg-amber-300 border border-slate-950" />
              <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-amber-300 border border-slate-950" />
              <span className="absolute bottom-2 left-2 w-2.5 h-2.5 bg-amber-300 border border-slate-950" />
              <span className="absolute bottom-2 right-2 w-2.5 h-2.5 bg-amber-300 border border-slate-950" />
              <div className="font-pixel-arcade text-[9px] text-amber-200 tracking-[0.22em] mb-1.5">
                ★ STAGE 60 · THE ROOSTRIA PLANET COMPLETE ★
              </div>
              <h1 className="font-pixel-arcade text-xl sm:text-2xl text-yellow-300 tracking-wider drop-shadow-[0_3px_0_#0f172a] animate-pulse">
                THE END
              </h1>
            </div>
            {/* Wooden signpost vertical beam */}
            <div className="w-5 h-5 bg-gradient-to-r from-amber-900 via-amber-700 to-amber-950 border-x-2 border-b-2 border-slate-950" />
          </div>

          <p className="font-pixel text-xs sm:text-sm text-emerald-400 mb-3 tracking-wide">
            YOU CONQUERED ALL 60 LEVELS &amp; 10 WORLDS!
          </p>

          <p className="font-body text-slate-200 text-sm mb-6 leading-relaxed max-w-md">
            From a tiny coop hatchling to conquering The Swamp Lands, fixing the rocket, surviving Zlorps and toxic geysers, collecting rare space samples, and defeating The Reptilian—your legend is complete!
          </p>

          {/* Stats Box */}
          <div className="w-full bg-slate-800/80 border border-slate-700 rounded-2xl p-4 mb-6 grid grid-cols-2 gap-3 text-left">
            <div className="bg-slate-900/60 p-3 rounded-xl border border-slate-800">
              <span className="text-[11px] text-slate-400 font-body block">Total Pellet Coins Collected</span>
              <span className="font-pixel text-base text-amber-400 font-bold">{saveData.totalCoins} Pellet Coins</span>
            </div>
            <div className="bg-slate-900/60 p-3 rounded-xl border border-slate-800">
              <span className="text-[11px] text-slate-400 font-body block">Journey Progress</span>
              <span className="font-pixel text-base text-emerald-400 font-bold">60 / 60 Finished</span>
            </div>
            <div className="bg-slate-900/60 p-3 rounded-xl border border-slate-800 col-span-2 flex items-center justify-between">
              <div>
                <span className="text-[11px] text-slate-400 font-body block">Hero Rank</span>
                <span className="font-pixel text-sm text-cyan-300 font-bold">Star Voyager of The Roostria Planet</span>
              </div>
              <Trophy className="w-6 h-6 text-amber-400" />
            </div>
          </div>

          {/* Final Navigation Actions */}
          <div className="w-full flex flex-col gap-2.5">
            <button
              onClick={() => onStartGame(46, false)}
              className="px-btn px-btn-gold w-full py-3 text-xs cursor-pointer"
            >
              REPLAY THE ROOSTRIA PLANET (STAGE 46)
            </button>
            <button
              onClick={() => onStartGame(1, false)}
              className="px-btn px-btn-cobalt w-full py-2.5 text-xs cursor-pointer"
            >
              <span className="pixel-text-outline">PLAY AGAIN FROM LEVEL 1 (AS ADULT)</span>
            </button>
            <button
              onClick={() => onOpenScreen('LEVEL_SELECT')}
              className="px-btn px-btn-slate w-full py-2.5 text-xs cursor-pointer"
            >
              <span className="pixel-text-outline">EXPLORE ALL 10 WORLDS</span>
            </button>
            <button
              onClick={() => {
                if (onStartNewRun) onStartNewRun();
                else onStartGame(1, true);
              }}
              className="px-btn px-btn-slate w-full py-2.5 text-xs cursor-pointer"
            >
              <span className="pixel-text-outline">START A NEW GAME</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- 🏪 UPGRADE SHOP SCREEN: Silkie Chicken Master Merchant & Upgrades ---
  if (currentScreen === 'SHOP') {
    const extraHearts = saveData.upgrades?.extraHearts || 0;
    const speedBoost = saveData.upgrades?.speedBoost || 0;
    const jumpBoost = saveData.upgrades?.jumpBoost || 0;
    const hasMagnet = Boolean(saveData.upgrades?.coinMagnet);
    const hasRevive = Boolean(saveData.upgrades?.reviveToken);
    const hasShield = Boolean(saveData.hasShield);
    const luckyCorn = saveData.upgrades?.luckyCorn || 0;
    const ironBeak = saveData.upgrades?.ironBeak || 0;
    const hasGlider = Boolean(saveData.upgrades?.fluffyGlider);
    const hasPlumage = Boolean(saveData.upgrades?.goldenPlumage);

    const isShopClosed = !saveData.hasCompletedGame && Boolean(saveData.shopClosedUntil && nowTime < saveData.shopClosedUntil);
    const remainingSec = isShopClosed ? Math.max(0, Math.floor((saveData.shopClosedUntil! - nowTime) / 1000)) : 0;
    const hours = Math.floor(remainingSec / 3600);
    const mins = Math.floor((remainingSec % 3600) / 60);
    const secs = remainingSec % 60;
    const timeStr = hours > 0 ? `${hours}h ${mins.toString().padStart(2, '0')}m` : `${mins}m ${secs.toString().padStart(2, '0')}s`;

    // Upgrade items definition (expanded with more upgrades!)
    const shopItems = [
      {
        id: 'heart_container',
        type: 'heart' as const,
        title: 'Heart Container',
        desc: '+1 Permanent Max Health Heart in all levels',
        icon: <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />,
        cost: 25 + extraHearts * 15,
        level: extraHearts,
        maxLevel: 3,
        isMaxed: extraHearts >= 3,
      },
      {
        id: 'swift_feathers',
        type: 'speed' as const,
        title: 'Swift Feathers',
        desc: '+15% Agile Running Speed & Rapid Dodging',
        icon: <Zap className="w-5 h-5 text-amber-500 fill-amber-400" />,
        cost: 20 + speedBoost * 10,
        level: speedBoost,
        maxLevel: 3,
        isMaxed: speedBoost >= 3,
      },
      {
        id: 'spring_boots',
        type: 'jump' as const,
        title: 'Springy Claws',
        desc: '+15% Sustained Jump Lift to clear high hazards',
        icon: <Flame className="w-5 h-5 text-orange-500 fill-orange-400" />,
        cost: 20 + jumpBoost * 10,
        level: jumpBoost,
        maxLevel: 3,
        isMaxed: jumpBoost >= 3,
      },
      {
        id: 'lucky_corn',
        type: 'lucky_corn' as const,
        title: 'Lucky Corn Harvest',
        desc: '+30% chance per level for double (+2) corn coins on pickup',
        icon: <Sparkles className="w-5 h-5 text-yellow-300 fill-yellow-300" />,
        cost: 25 + luckyCorn * 15,
        level: luckyCorn,
        maxLevel: 3,
        isMaxed: luckyCorn >= 3,
      },
      {
        id: 'iron_beak',
        type: 'iron_beak' as const,
        title: 'Iron Beak Strike',
        desc: '+1 lethal peck strike attack damage against wild predators',
        icon: <Sword className="w-5 h-5 text-orange-400 stroke-[2.5]" />,
        cost: 25 + ironBeak * 15,
        level: ironBeak,
        maxLevel: 3,
        isMaxed: ironBeak >= 3,
      },
      {
        id: 'fluffy_glider',
        type: 'glider' as const,
        title: 'Fluffy Feathers Glider',
        desc: 'Hold jump in mid-air to float and glide gently over hazards',
        icon: <Flame className="w-5 h-5 text-yellow-200 fill-yellow-200" />,
        cost: 40,
        isMaxed: hasGlider,
      },
      {
        id: 'golden_plumage',
        type: 'plumage' as const,
        title: 'Golden Plumage Aura',
        desc: 'Radiates a dazzling golden sparkle trail and aura in battle',
        icon: <Sparkles className="w-5 h-5 text-amber-400 fill-amber-400" />,
        cost: 45,
        isMaxed: hasPlumage,
      },
      {
        id: 'coin_magnet',
        type: 'magnet' as const,
        title: 'Golden Coin Magnet',
        desc: 'Magnetic aura pulls nearby pellet coins right to you',
        icon: <Sparkles className="w-5 h-5 text-yellow-400 fill-yellow-400" />,
        cost: 35,
        isMaxed: hasMagnet,
      },
      {
        id: 'revive_token',
        type: 'revive' as const,
        title: 'Phoenix Feather',
        desc: 'Miraculously revives you with full hearts on fatal damage',
        icon: <Shield className="w-5 h-5 text-emerald-400 fill-emerald-400" />,
        cost: 50,
        isMaxed: hasRevive,
      },
      {
        id: 'royal_shield',
        type: 'shield' as const,
        title: 'Royal Shield',
        desc: 'Press C / Down to block attacks and deflect dragon fire',
        icon: <Shield className="w-5 h-5 text-cyan-400 fill-cyan-400" />,
        cost: 30,
        isMaxed: hasShield,
      },
    ];

    const handleBuyItem = (item: typeof shopItems[0]) => {
      if (isShopClosed && !(item as any).isEquipOnly) {
        speakDialogue("Sorry, we are currently closed! Please check back later!", 'again');
        return;
      }
      if (item.isMaxed) return;
      if (saveData.totalCoins < item.cost) {
        return;
      }
      const prevPurchases = getShopPurchaseCount(saveData);
      const success = onPurchaseUpgrade?.(item.cost, item.type, (item as any).tierValue);
      if (success) {
        if ((item as any).isEquipOnly) {
          speakDialogue(`Equipped ${item.title}! Looking sharp!`, 'purchase');
          return;
        }
        const unlockedNow = getNewlyUnlockedEmotes(prevPurchases, prevPurchases + 1);
        if (unlockedNow.length > 0) {
          speakDialogue(`Shop milestone reached! You unlocked the ${unlockedNow[0].name} Emote!`, 'purchase');
        } else {
          speakDialogue("Thanks for your purchase!", 'purchase');
        }
      }
    };

    return wrapWithPopup(
      <div className="absolute inset-0 bg-slate-950/94 flex flex-col items-center justify-center pt-14 px-3 pb-3 sm:pt-14 sm:px-5 sm:pb-5 z-40 overflow-y-auto">
        <div className="w-full max-w-2xl bg-gradient-to-b from-amber-950/80 via-slate-900 to-slate-950 border-2 border-yellow-400 rounded-3xl p-4 sm:p-6 shadow-[0_0_60px_rgba(245,158,11,0.35)] flex flex-col max-h-[94vh] overflow-y-auto relative">
          
          {/* Header Banner */}
          <div className="flex items-center justify-between pb-3 border-b-2 border-yellow-500/60 mb-3 shrink-0">
            <div className="text-left">
              <div className="flex items-center gap-2">
                <Store className="w-5 h-5 text-yellow-400" />
                <h2 className="font-pixel-arcade text-lg sm:text-xl text-yellow-400 font-bold drop-shadow-[0_2px_0_#3b1302]">
                  UPGRADE SHOP
                </h2>
              </div>
              <p className="text-[9px] sm:text-[10px] text-yellow-400/80 font-pixel-arcade">
                SILKIE CHICKEN'S COOP EMPORIUM
              </p>
            </div>

            {/* Test Toggle Bell & Pellet Coin Wallet Display */}
            <div className="flex items-center gap-2">
              {onToggleShopStatus && (
                <button
                  onClick={onToggleShopStatus}
                  className="px-2.5 py-1.5 rounded-xl bg-yellow-950/70 border-2 border-yellow-500/60 hover:bg-yellow-900/80 text-yellow-300 font-pixel-arcade text-[8px] sm:text-[9px] cursor-pointer shadow transition-transform active:scale-95 flex items-center gap-1.5"
                  title="Click to toggle shop open or closed for testing"
                >
                  <PixelBell className="w-3 h-3 text-yellow-300" />
                  <span>{isShopClosed ? 'OPEN SHOP' : 'CLOSE (2H)'}</span>
                </button>
              )}

              {/* Pellet Coin Wallet Display */}
              <div className="flex items-center gap-2 bg-gradient-to-r from-yellow-400 to-amber-500 border-2 border-amber-600 px-3.5 py-1.5 rounded-xl shadow-[0_3px_0_#78350f]">
                <PixelCoins className="w-5 h-5 shrink-0" />
                <span className="font-pixel-arcade text-slate-950 text-xs sm:text-sm font-bold tabular-nums">
                  {saveData.totalCoins} PELLET COINS
                </span>
              </div>
            </div>
          </div>

          {/* Closed Shop Notice Banner */}
          {isShopClosed && (
            <div className="w-full shrink-0 bg-gradient-to-r from-rose-950/90 via-slate-900 to-rose-950/90 border-2 border-rose-500 rounded-2xl p-3 sm:p-3.5 mb-3.5 shadow-[0_0_25px_rgba(244,63,94,0.3)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-left">
                <div className="w-9 h-9 rounded-xl bg-rose-900/60 border border-rose-400 flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5 text-rose-400 animate-bounce" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-pixel-arcade text-[10px] sm:text-xs text-rose-300 font-bold flex items-center gap-1.5">
                      <PixelLock className="w-3.5 h-3.5 text-rose-400 inline" />
                      <span>SILKIE'S EMPORIUM IS TEMPORARILY CLOSED</span>
                    </span>
                  </div>
                  <p className="text-[9px] text-rose-200/90 font-pixel-arcade mt-0.5">
                    Closed for restock for 2 hours! Silkie Sam is away in the mystic hills. Reopens in: <span className="text-yellow-300 font-bold underline">{timeStr}</span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════
              SILKIE CHICKEN SHOPKEEPER DIALOGUE BUBBLE
              (Meticulously styled just like the boss's dialogue bubble with speech sound effects!)
              ═══════════════════════════════════════════════════════════════ */}
          <div 
            onClick={() => {
              // Click to replay Silkie Sam's voice!
              if (saveData.hasCompletedGame && shopSessionPostBossCanClaimRef.current) {
                if (postBossTimerRef.current) {
                  clearTimeout(postBossTimerRef.current);
                  postBossTimerRef.current = null;
                }
                if (postBossTimer2Ref.current) {
                  clearTimeout(postBossTimer2Ref.current);
                  postBossTimer2Ref.current = null;
                }
                if (postBossTimer3Ref.current) {
                  clearTimeout(postBossTimer3Ref.current);
                  postBossTimer3Ref.current = null;
                }
                if (postBossStepRef.current === 1) {
                  postBossStepRef.current = 2;
                  speakDialogue("Here is your reward", 'purchase');
                } else {
                  postBossStepRef.current = 1;
                  speakDialogue("Thank you for saving Mount Cluckmore.", 'talk');
                }
                return;
              }
              const sType = isShopClosed ? 'again' : (shopkeeperDialogue.includes('Equipped') || shopkeeperDialogue.includes('Unlocked')
                ? 'purchase'
                : (shopSessionInitialTextRef.current === "Welcome to my shop." ? 'welcome' : 'again'));
              speakDialogue(shopkeeperDialogue, sType);
            }}
            title="Click Silkie Sam to talk!"
            className="relative w-full shrink-0 rounded-2xl bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 border-[3px] border-yellow-400 ring-1 ring-inset ring-sky-400/40 p-3.5 sm:p-4 mb-4 shadow-[0_8px_28px_rgba(2,6,23,0.75),0_0_24px_rgba(250,204,21,0.2)] flex items-center gap-3.5 cursor-pointer hover:border-yellow-300 transition-all select-none group overflow-hidden"
          >
            {/* Subtle top glass sheen */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/[0.07] to-transparent" />

            {/* 4 Diamond Corner Studs */}
            <div className="absolute top-1.5 left-1.5 w-2 h-2 bg-yellow-400 rotate-45 flex items-center justify-center shadow-sm">
              <div className="w-1 h-1 bg-white" />
            </div>
            <div className="absolute top-1.5 right-1.5 w-2 h-2 bg-yellow-400 rotate-45 flex items-center justify-center shadow-sm">
              <div className="w-1 h-1 bg-white" />
            </div>
            <div className="absolute bottom-1.5 left-1.5 w-2 h-2 bg-yellow-400 rotate-45 flex items-center justify-center shadow-sm">
              <div className="w-1 h-1 bg-white" />
            </div>
            <div className="absolute bottom-1.5 right-1.5 w-2 h-2 bg-yellow-400 rotate-45 flex items-center justify-center shadow-sm">
              <div className="w-1 h-1 bg-white" />
            </div>

            {/* Upgraded Framed Silkie Sam Profile Portrait */}
            <div className="relative shrink-0 p-1 bg-slate-950 border-2 border-yellow-400 rounded-xl shadow-[0_0_16px_rgba(250,204,21,0.3)] group-hover:scale-105 transition-transform">
              <div className="rounded-lg overflow-hidden">
                <SilkiePortraitCanvas size={60} isSpeaking={isSilkieSpeaking} />
              </div>
            </div>

            {/* Speech Bubble Panel with Left Pointer Tail to Sam's Portrait */}
            <div className="relative flex-1 min-w-0 text-left bg-slate-950/75 border border-sky-400/45 rounded-xl px-4 py-3 sm:px-5 sm:py-3.5 min-h-[86px] sm:min-h-[96px] flex flex-col justify-center shadow-inner">
              <div className="hidden sm:block absolute -left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rotate-45 bg-slate-950 border-l border-b border-sky-400/45" />
              <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                <div className="px-2.5 py-0.5 rounded-md bg-sky-950 border border-sky-400/80 text-sky-100 font-pixel-arcade text-[9px] tracking-wider inline-flex items-center gap-1.5 drop-shadow-[0_1px_0_#0f172a]">
                  <PixelShop className="w-3.5 h-3.5 inline text-yellow-400" />
                  <span>SILKIE SAM • COOP MERCHANT</span>
                </div>
                {isSilkieSpeaking && (
                  <span className="flex items-center gap-1 text-[8px] font-pixel-arcade text-yellow-300 animate-pulse">
                    <Volume2 className="w-3 h-3 text-yellow-300" />
                    <span>TALKING</span>
                  </span>
                )}
              </div>

              {/* Dynamic Spoken Dialogue with Retro Typewriter Cursor */}
              <div className="text-yellow-200 font-pixel-arcade text-[11px] sm:text-[13px] leading-[1.6] break-words whitespace-normal min-h-[2.6em] pr-1 drop-shadow-[0_2px_0_#000000]">
                “{displayedDialogue}”
                {isSilkieSpeaking && (
                  <span className="inline-block w-1.5 h-3 bg-yellow-400 ml-1 animate-pulse align-middle" />
                )}
              </div>

              <div className="mt-1.5 text-[8px] sm:text-[9px] text-sky-200/75 font-pixel-arcade flex items-center justify-between gap-2 flex-wrap">
                <span>Fluffy Silkie chicken merchant with rare avian gear &amp; charms!</span>
                <span className="text-[8px] text-amber-300/85 hidden sm:inline shrink-0">(Click to replay voice)</span>
              </div>
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════════════
              SHOP TABS SWITCHER: [ UPGRADES ] vs [ APPEARANCE ] vs [ EMOTES ]
              ═══════════════════════════════════════════════════════════════ */}
          {(() => {
            const unlockedEmoteCount = getUnlockedEmotes(saveData).length;
            const totalShopBuys = getShopPurchaseCount(saveData);
            const nextMilestone = getNextEmoteMilestone(saveData);
            const ownedSamplesCount = getTotalOwnedSampleCount(saveData);
            return (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2 mb-3 select-none shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setShopTab('upgrades');
                      speakDialogue("Buy any upgrades to help you on your journey.", 'talk');
                    }}
                    className={`py-2 sm:py-2.5 px-2 rounded-2xl font-pixel-arcade text-[8.5px] sm:text-[9.5px] font-bold border-2 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-sm whitespace-nowrap ${
                      shopTab === 'upgrades'
                        ? 'bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 text-slate-950 border-amber-600 shadow-[0_3px_0_#78350f,0_0_15px_rgba(245,158,11,0.35)]'
                        : 'bg-slate-900/90 text-yellow-400/80 border-yellow-500/40 hover:bg-slate-800 hover:text-yellow-300'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                    <span>UPGRADES</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShopTab('appearance');
                      speakDialogue("Dye yourself into any color you want!", 'talk');
                    }}
                    className={`py-2 sm:py-2.5 px-2 rounded-2xl font-pixel-arcade text-[8.5px] sm:text-[9.5px] font-bold border-2 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-sm whitespace-nowrap ${
                      shopTab === 'appearance'
                        ? 'bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 text-slate-950 border-amber-600 shadow-[0_3px_0_#78350f,0_0_15px_rgba(245,158,11,0.35)]'
                        : 'bg-slate-900/90 text-yellow-400/80 border-yellow-500/40 hover:bg-slate-800 hover:text-yellow-300'
                    }`}
                  >
                    <Palette className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                    <span>APPEARANCE</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShopTab('emotes');
                      speakDialogue("Expressions make what you feel, so buy them!", 'talk');
                    }}
                    className={`py-2 sm:py-2.5 px-2 rounded-2xl font-pixel-arcade text-[8.5px] sm:text-[9.5px] font-bold border-2 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-sm whitespace-nowrap ${
                      shopTab === 'emotes'
                        ? 'bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 text-slate-950 border-amber-600 shadow-[0_3px_0_#78350f,0_0_15px_rgba(245,158,11,0.35)]'
                        : 'bg-slate-900/90 text-yellow-400/80 border-yellow-500/40 hover:bg-slate-800 hover:text-yellow-300'
                    }`}
                  >
                    <Smile className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                    <span>EMOTES ({unlockedEmoteCount}/{EMOTES.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShopTab('samples');
                      speakDialogue("Have samples?, give them to me to get coins!", 'talk');
                    }}
                    className={`py-2 sm:py-2.5 px-2 rounded-2xl font-pixel-arcade text-[8.5px] sm:text-[9.5px] font-bold border-2 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-sm whitespace-nowrap ${
                      shopTab === 'samples'
                        ? 'bg-gradient-to-r from-cyan-300 via-teal-300 to-lime-300 text-slate-950 border-cyan-700 shadow-[0_3px_0_#083344,0_0_15px_rgba(34,211,238,0.35)]'
                        : 'bg-slate-900/90 text-cyan-300/90 border-cyan-500/45 hover:bg-slate-800 hover:text-cyan-200'
                    }`}
                  >
                    <FlaskConical className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                    <span>SAMPLES ({ownedSamplesCount})</span>
                  </button>
                </div>

                {/* Compact Next Emote Milestone Banner inside Upgrades/Appearance */}
                {shopTab !== 'emotes' && shopTab !== 'samples' && (
                  <button
                    type="button"
                    onClick={() => setShopTab('emotes')}
                    className="w-full shrink-0 mb-2.5 px-3 py-2 bg-slate-950/90 hover:bg-slate-900 border-2 border-amber-500/50 hover:border-yellow-400 transition-all cursor-pointer flex items-center justify-between gap-2 text-left"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <PixelEmoteIcon
                        emoteId={nextMilestone ? nextMilestone.emote.id : 'golden_crow'}
                        className="w-5 h-5 shrink-0"
                      />
                      <span className="font-pixel-arcade text-[8.5px] sm:text-[9.5px] text-amber-200 truncate">
                        {nextMilestone
                          ? `NEXT EMOTE MILESTONE: ${nextMilestone.emote.name} (${nextMilestone.remaining} more shop buy${nextMilestone.remaining === 1 ? '' : 's'})`
                          : `ALL ${EMOTES.length} SHOP MILESTONE EMOTES UNLOCKED!`}
                      </span>
                    </div>
                    <span className="font-pixel-arcade text-[8px] text-yellow-400 shrink-0 tabular-nums">
                      {totalShopBuys}/{MAX_EMOTE_MILESTONE_PURCHASES} BUYS →
                    </span>
                  </button>
                )}
              </>
            );
          })()}

          {/* ═══════════════════════════════════════════════════════════════
              TAB 1: UPGRADE CARDS GRID
              ═══════════════════════════════════════════════════════════════ */}
          {shopTab === 'upgrades' && (
            <>
              <div 
                ref={shopScrollRef}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-2 max-h-[44vh] overflow-y-auto pr-1 touch-pan-y scrollbar-thin shrink-0"
              >
                {shopItems.map(item => {
                  const canAfford = saveData.totalCoins >= item.cost;
                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 border-2 transition-all flex flex-col justify-between ${
                        item.isMaxed
                          ? 'bg-emerald-950/20 border-emerald-700/60'
                          : 'bg-gradient-to-b from-slate-900 to-slate-950 border-yellow-500/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_3px_0_#000000] hover:border-yellow-300'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 mb-2.5">
                        <div className="w-10 h-10 bg-amber-500/15 border-2 border-yellow-500/60 flex items-center justify-center shrink-0">
                          {item.icon}
                        </div>
                        <div className="text-left flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1.5">
                            <h4 className="font-pixel-arcade text-[10px] sm:text-[11px] text-yellow-300 font-bold truncate">
                              {item.title}
                            </h4>
                            {item.level !== undefined && item.maxLevel !== undefined && (
                              <div className="flex items-center gap-1 shrink-0" title={`Level ${item.level}/${item.maxLevel}`}>
                                {Array.from({ length: item.maxLevel }).map((_, i) => (
                                  <span
                                    key={i}
                                    className={`w-2 h-2 border ${
                                      i < item.level!
                                        ? 'bg-yellow-400 border-amber-600'
                                        : 'bg-slate-800 border-slate-600'
                                    }`}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-300 font-body leading-snug mt-1">
                            {item.desc}
                          </p>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-slate-800 flex items-center justify-between gap-2">
                        {item.isMaxed ? (
                          <span className="text-[9px] font-pixel-arcade text-emerald-300 font-bold px-2.5 py-2 bg-emerald-950/70 border border-emerald-500/70 w-full text-center">
                            ✓ MAXED OUT
                          </span>
                        ) : (
                          <>
                            <div className="flex items-center gap-1.5">
                              <PixelCoins className="w-3.5 h-3.5 shrink-0" />
                              <span className="font-pixel-arcade text-[10px] text-yellow-300 font-bold tabular-nums">
                                {item.cost}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleBuyItem(item)}
                              disabled={!canAfford || isShopClosed}
                              className={`min-h-[36px] px-3.5 py-1.5 font-pixel-arcade text-[9px] font-bold transition-all cursor-pointer ${
                                isShopClosed
                                  ? 'bg-rose-950/80 text-rose-300 border-2 border-rose-600/70 opacity-80'
                                  : canAfford
                                  ? 'bg-gradient-to-r from-yellow-400 to-amber-500 hover:from-yellow-300 hover:to-amber-400 text-slate-950 border-2 border-amber-700 shadow-[0_3px_0_#78350f] active:translate-y-0.5 active:shadow-none'
                                  : 'bg-slate-800 text-slate-500 border-2 border-slate-700 cursor-not-allowed opacity-60'
                              }`}
                            >
                              {isShopClosed ? 'CLOSED' : 'BUY UPGRADE'}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* Tablet & Mobile Smooth Scroll Helper Buttons */}
              <TabletScrollButtons containerRef={shopScrollRef} className="mb-3" />
            </>
          )}

          {/* ═══════════════════════════════════════════════════════════════
              TAB 2: APPEARANCE SHOP & COLOR VARIATIONS
              ═══════════════════════════════════════════════════════════════ */}
          {shopTab === 'appearance' && (
            <div className="flex flex-col mb-2 shrink-0">
              {/* Interactive Growth Stage Switcher for Live Skin Preview */}
              <div className="grid grid-cols-4 gap-1 p-1 bg-slate-950 border-2 border-slate-700 mb-2.5 w-full">
                {[
                  { id: 'baby', label: 'Baby', icon: <PixelChick className="w-3.5 h-3.5" /> },
                  { id: 'juvenile', label: 'Juvenile', icon: <PixelJuvenile className="w-3.5 h-3.5" /> },
                  { id: 'teen', label: 'Teen', icon: <PixelRooster className="w-3.5 h-3.5" /> },
                  { id: 'adult', label: 'Adult', icon: <PixelCrown className="w-3.5 h-3.5" /> },
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAppearanceStage(tab.id as GrowthStage)}
                    className={`min-h-[34px] py-1 px-1.5 text-[9px] sm:text-[10px] font-pixel-arcade transition-all cursor-pointer flex items-center justify-center gap-1 border ${
                      appearanceStage === tab.id
                        ? 'bg-yellow-400 text-slate-950 border-amber-600 font-bold shadow-[0_2px_0_#78350f]'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-yellow-300 hover:border-slate-600'
                    }`}
                  >
                    {tab.icon}
                    <span className="whitespace-nowrap">{tab.label}</span>
                  </button>
                ))}
              </div>

              {/* Rarity Filter Tabs */}
              <div className="flex items-center gap-1.5 mb-2.5 overflow-x-auto pb-1 scrollbar-none select-none">
                {[
                  { id: 'ALL', label: `ALL (${CHICKEN_SKINS.length})` },
                  { id: 'Common', label: `COMMON (${CHICKEN_SKINS.filter(s => s.rarity === 'Common').length})` },
                  { id: 'Rare', label: `RARE (${CHICKEN_SKINS.filter(s => s.rarity === 'Rare').length})` },
                  { id: 'Epic', label: `EPIC (${CHICKEN_SKINS.filter(s => s.rarity === 'Epic').length})` },
                  { id: 'Legendary', label: `LEGENDARY (${CHICKEN_SKINS.filter(s => s.rarity === 'Legendary').length})` },
                  { id: 'Mythic', label: `MYTHIC (${CHICKEN_SKINS.filter(s => s.rarity === 'Mythic').length})` },
                  { id: 'Secret', label: `★ SECRET (${CHICKEN_SKINS.filter(s => s.rarity === 'Secret').length})` },
                ].map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSkinRarityFilter(f.id as typeof skinRarityFilter)}
                    className={`min-h-[32px] px-2.5 py-1 text-[8px] sm:text-[9px] font-pixel-arcade font-bold border-2 transition-all cursor-pointer whitespace-nowrap ${
                      skinRarityFilter === f.id
                        ? 'bg-yellow-400 text-slate-950 border-amber-600 shadow-[0_2px_0_#78350f]'
                        : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-yellow-300 hover:border-slate-500'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Live Character Model Preview Canvas with Active Skin */}
              {(() => {
                const currentPreviewDef = getSkinDefinition(previewSkinId);
                return (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 bg-gradient-to-r from-slate-950 via-slate-900 to-amber-950/50 border-2 border-yellow-500/80 mb-3 pixel-panel-bevel">
                    <div className="shrink-0 border-2 border-slate-700 bg-slate-950 p-1">
                      <ChickenPreviewCanvas
                        gender={saveData.gender || 'rooster'}
                        stage={appearanceStage}
                        armor={saveData.armor || 'none'}
                        combArmor="none"
                        sword={saveData.sword || 'none'}
                        skin={previewSkinId}
                        renderer={renderer}
                        size={112}
                      />
                    </div>

                    <div className="flex-1 text-left">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
                        <span className="font-pixel-arcade text-xs text-yellow-300 font-bold">
                          {currentPreviewDef.name}
                        </span>
                        <span className="text-[9px] font-pixel-arcade text-amber-300/90">
                          {currentPreviewDef.rarity.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-[9px] text-amber-200/90 font-pixel-arcade mb-1.5">
                        {currentPreviewDef.subtitle}
                      </p>
                      <p className="text-xs text-slate-300 font-body leading-snug">
                        {currentPreviewDef.description}
                      </p>

                      {/* Crisp Plumage Swatch Tiles */}
                      <div className="flex items-center gap-1.5 mt-2.5">
                        <span className="text-[8px] font-pixel-arcade text-slate-400 mr-1">PLUMAGE:</span>
                        {currentPreviewDef.swatches.map((color, idx) => (
                          <div
                            key={idx}
                            className="w-4 h-4 border border-slate-950/90 ring-1 ring-white/25"
                            style={{ backgroundColor: color }}
                            title={color}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Appearance Skins Grid */}
              <div 
                ref={appearanceScrollRef}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[36vh] overflow-y-auto pr-1 touch-pan-y scrollbar-thin"
              >
                {(() => {
                  const displaySkins = skinRarityFilter === 'ALL'
                    ? CHICKEN_SKINS
                    : CHICKEN_SKINS.filter(s => s.rarity === skinRarityFilter);

                  return displaySkins.map(skin => {
                    const unlockedList = saveData.unlockedSkins || ['classic'];
                    const isUnlocked = unlockedList.includes(skin.id);
                    const isEquipped = (saveData.selectedSkin || 'classic') === skin.id;
                    const canAfford = saveData.totalCoins >= skin.price;

                    return (
                      <div
                        key={skin.id}
                        onClick={() => setPreviewSkinId(skin.id)}
                        className={`p-3 border-2 transition-all flex flex-col justify-between cursor-pointer text-left ${
                          previewSkinId === skin.id
                            ? 'border-yellow-300 bg-amber-950/45 shadow-[0_0_16px_rgba(250,204,21,0.25)]'
                            : isEquipped
                            ? 'border-emerald-500 bg-emerald-950/25'
                            : 'border-slate-700 bg-slate-900/95 hover:border-amber-400'
                        }`}
                      >
                        <div>
                          <div className="flex items-baseline justify-between gap-2 mb-1.5">
                            <h4 className="font-pixel-arcade text-[10px] sm:text-[11px] text-yellow-300 font-bold truncate">
                              {skin.name}
                            </h4>
                            <span className={`text-[8px] font-pixel-arcade shrink-0 ${
                              skin.rarity === 'Secret'
                                ? 'text-yellow-300 font-bold'
                                : skin.rarity === 'Mythic'
                                ? 'text-rose-300'
                                : skin.rarity === 'Legendary'
                                ? 'text-amber-300'
                                : skin.rarity === 'Epic'
                                ? 'text-purple-300'
                                : 'text-slate-400'
                            }`}>
                              {skin.rarity === 'Secret' ? '★ SECRET' : skin.rarity.toUpperCase()}
                            </span>
                          </div>

                          {/* Palette Swatches */}
                          <div className="flex items-center gap-1.5 mb-1.5">
                            {skin.swatches.map((sw, i) => (
                              <div
                                key={i}
                                className="w-3.5 h-3.5 border border-slate-950 ring-1 ring-white/20 shrink-0"
                                style={{ backgroundColor: sw }}
                              />
                            ))}
                            <span className="text-[8px] text-slate-400 font-pixel-arcade ml-1 truncate">
                              {skin.subtitle}
                            </span>
                          </div>

                          <p className="text-[11px] text-slate-300 font-body leading-snug mb-2.5">
                            {skin.description}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                          {isEquipped ? (
                            <span className="min-h-[36px] text-[9px] font-pixel-arcade text-emerald-300 font-bold px-2 py-1.5 bg-emerald-950/75 border-2 border-emerald-600 w-full text-center flex items-center justify-center gap-1">
                              <span>✓</span>
                              <span>EQUIPPED</span>
                            </span>
                          ) : isUnlocked ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (postBossTimerRef.current) {
                                  clearTimeout(postBossTimerRef.current);
                                  postBossTimerRef.current = null;
                                }
                                if (postBossTimer2Ref.current) {
                                  clearTimeout(postBossTimer2Ref.current);
                                  postBossTimer2Ref.current = null;
                                }
                                if (postBossTimer3Ref.current) {
                                  clearTimeout(postBossTimer3Ref.current);
                                  postBossTimer3Ref.current = null;
                                }
                                onEquipSkin?.(skin.id);
                                setPreviewSkinId(skin.id);
                                if (skin.id === 'thanksgiving_roast') {
                                  speakDialogue('oh that looks.. good?😅', 'talk');
                                } else if (skin.id === 'chicken_nugget') {
                                  speakDialogue('bruh, this skin? 😐', 'talk');
                                } else {
                                  speakDialogue(`Equipped the ${skin.name}! You look splendid!`, 'purchase');
                                }
                              }}
                              className="w-full min-h-[36px] py-1.5 bg-gradient-to-b from-yellow-300 to-amber-500 hover:from-yellow-200 hover:to-amber-400 text-slate-950 font-pixel-arcade text-[9px] font-bold border-2 border-amber-700 shadow-[0_3px_0_#78350f] active:translate-y-0.5 active:shadow-[0_1px_0_#78350f] cursor-pointer transition-all"
                            >
                              EQUIP SKIN
                            </button>
                          ) : (
                            <>
                              <div className="flex items-center gap-1.5">
                                <PixelCoins className="w-3.5 h-3.5 shrink-0" />
                                <span className="font-pixel-arcade text-[10px] text-yellow-300 font-bold tabular-nums">
                                  {skin.price.toLocaleString()}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isShopClosed) {
                                    speakDialogue("Sorry, we are currently closed! Please check back later!", 'again');
                                    return;
                                  }
                                  if (!canAfford) return;
                                  const ok = onBuySkin?.(skin.id, skin.price);
                                  if (ok) {
                                    setPreviewSkinId(skin.id);
                                    if (skin.id === 'thanksgiving_roast') {
                                      speakDialogue('oh that looks.. good?😅', 'talk');
                                    } else if (skin.id === 'chicken_nugget') {
                                      speakDialogue('bruh, this skin? 😐', 'talk');
                                    } else {
                                      speakDialogue(`Unlocked the ${skin.name}! Enjoy your new plumage!`, 'purchase');
                                    }
                                  }
                                }}
                                disabled={!canAfford || isShopClosed}
                                className={`min-h-[36px] px-3.5 py-1.5 font-pixel-arcade text-[9px] font-bold border-2 transition-all cursor-pointer whitespace-nowrap ${
                                  isShopClosed
                                    ? 'bg-rose-950/80 text-rose-300 border-rose-600 opacity-80'
                                    : canAfford
                                    ? 'bg-gradient-to-b from-yellow-300 to-amber-500 hover:from-yellow-200 hover:to-amber-400 text-slate-950 border-amber-700 shadow-[0_3px_0_#78350f] active:translate-y-0.5 active:shadow-[0_1px_0_#78350f]'
                                    : 'bg-slate-800 text-slate-500 border-slate-700 opacity-60 cursor-not-allowed'
                                }`}
                              >
                                {isShopClosed ? 'CLOSED' : 'BUY SKIN'}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
              {/* Tablet & Mobile Smooth Scroll Helper Buttons */}
              <TabletScrollButtons containerRef={appearanceScrollRef} className="my-2" />
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════
              TAB 3: SHOP MILESTONE EMOTES
              ═══════════════════════════════════════════════════════════════ */}
          {shopTab === 'emotes' && (() => {
            const totalShopBuys = getShopPurchaseCount(saveData);
            const overallPct = Math.min(100, Math.round((totalShopBuys / MAX_EMOTE_MILESTONE_PURCHASES) * 100));
            return (
              <div className="flex flex-col mb-3 shrink-0">
                {/* Milestone Track Header */}
                <div className="p-3 bg-slate-950/90 border-2 border-yellow-500/60 mb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <span className="font-pixel-arcade text-[10px] text-yellow-300 font-bold">
                      SHOP MILESTONE EMOTES
                    </span>
                    <span className="font-pixel-arcade text-[9px] text-amber-300 tabular-nums">
                      {totalShopBuys} / {MAX_EMOTE_MILESTONE_PURCHASES} SHOP PURCHASES
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-900 border border-slate-700 overflow-hidden mb-2">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 transition-all duration-300"
                      style={{ width: `${overallPct}%` }}
                    />
                  </div>
                  <p className="text-[9.5px] text-slate-300 font-body">
                    Buy upgrades or skins in Silkie&apos;s Emporium to unlock expressive pixel-art world emotes! Press <span className="text-yellow-300 font-semibold">T</span> or number keys <span className="text-yellow-300 font-semibold">1–6</span> during gameplay to trigger them.
                  </p>
                </div>

                {/* Emote Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[42vh] overflow-y-auto pr-1 scrollbar-thin">
                  {EMOTES.map(emote => {
                    const unlocked = isEmoteUnlocked(emote.id, saveData);
                    const remaining = Math.max(0, emote.requiredPurchases - totalShopBuys);
                    const progressPct = emote.requiredPurchases === 0
                      ? 100
                      : Math.min(100, Math.round((totalShopBuys / emote.requiredPurchases) * 100));

                    return (
                      <div
                        key={emote.id}
                        className={`p-3 border-2 flex flex-col justify-between transition-all ${
                          unlocked
                            ? 'bg-gradient-to-b from-slate-900 to-emerald-950/30 border-emerald-500/75 shadow-[0_3px_0_#000000]'
                            : 'bg-slate-950/80 border-slate-800 opacity-90'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 mb-2.5">
                          <div
                            className={`w-11 h-11 border-2 flex items-center justify-center shrink-0 ${
                              unlocked
                                ? 'bg-amber-500/15 border-yellow-400/80'
                                : 'bg-slate-900 border-slate-700 grayscale opacity-70'
                            }`}
                          >
                            <PixelEmoteIcon emoteId={emote.id} className="w-7 h-7" />
                          </div>
                          <div className="text-left flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1.5">
                              <h4 className={`font-pixel-arcade text-[10px] sm:text-[11px] font-bold truncate ${unlocked ? 'text-yellow-300' : 'text-slate-300'}`}>
                                {emote.name}
                              </h4>
                              <span className="font-pixel-arcade text-[8px] px-1.5 py-0.5 bg-slate-900 border border-slate-700 text-amber-300 shrink-0">
                                KEY {emote.hotkey}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-300 font-body leading-snug mt-1">
                              {emote.description}
                            </p>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                          {unlocked ? (
                            <>
                              <span className="font-pixel-arcade text-[8.5px] text-emerald-300 font-bold">
                                ✓ {emote.milestoneLabel}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  audio.playEmote(emote.id, saveData.unlockedLevel >= 20 ? 'adult' : saveData.unlockedLevel >= 10 ? 'juvenile' : 'baby');
                                  speakDialogue(`${emote.bubbleText} Try pressing Key ${emote.hotkey} in-game!`, 'talk');
                                }}
                                className="px-2.5 py-1.5 bg-amber-400 hover:bg-yellow-300 text-slate-950 border-2 border-amber-700 font-pixel-arcade text-[8px] font-bold shadow-[0_2px_0_#78350f] active:translate-y-0.5 active:shadow-none cursor-pointer"
                              >
                                PREVIEW SFX
                              </button>
                            </>
                          ) : (
                            <div className="w-full flex items-center justify-between gap-2">
                              <div className="flex-1">
                                <div className="flex items-center justify-between text-[8px] font-pixel-arcade text-amber-300/90 mb-1">
                                  <span>{emote.milestoneLabel}</span>
                                  <span>{totalShopBuys}/{emote.requiredPurchases}</span>
                                </div>
                                <div className="w-full h-1.5 bg-slate-900 border border-slate-700 overflow-hidden">
                                  <div
                                    className="h-full bg-amber-400"
                                    style={{ width: `${progressPct}%` }}
                                  />
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setShopTab('upgrades')}
                                className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-yellow-300 border border-yellow-500/60 font-pixel-arcade text-[7.5px] font-bold cursor-pointer shrink-0"
                              >
                                +{remaining} BUY{remaining === 1 ? '' : 'S'}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* ═══════════════════════════════════════════════════════════════
              TAB 4: ROOSTRIA SPACE SAMPLES (REPEATABLE SELLING FOR COINS)
              ═══════════════════════════════════════════════════════════════ */}
          {shopTab === 'samples' && (() => {
            const invEntries = getSampleInventoryEntries(saveData);
            const totalValue = getTotalOwnedSampleValue(saveData);
            const sampleProg = getSampleProgress(saveData);
            const hasSampler = Boolean(saveData.hasSampler || (saveData.unlockedLevel || 1) >= 47);

            return (
              <div className="flex flex-col gap-2.5 mb-3 shrink-0">
                <div className="p-3 bg-slate-950/90 border-2 border-cyan-500/60 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-pixel-arcade text-[10px] text-cyan-300 font-bold">
                      SILKIE SAM&apos;S SPACE SAMPLE BUYBACK
                    </div>
                    <p className="text-[10px] text-slate-300 font-body mt-0.5">
                      Sell rare Roostrian samples repeatedly for pellet coins! Discovered samples stay logged permanently in your Sample Index ({sampleProg.discovered}/{sampleProg.total}).
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenScreen('SAMPLE_INDEX')}
                      className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-200 border border-cyan-400/70 font-pixel-arcade text-[8px] cursor-pointer"
                    >
                      INDEX ({sampleProg.discovered}/70)
                    </button>
                    {!hasSampler && onUnlockSampler && (
                      <button
                        type="button"
                        onClick={() => {
                          onUnlockSampler();
                          speakDialogue("Take this Space Sampler on the house! Press F near sparkling wasteland nodes!", 'talk');
                        }}
                        className="px-2.5 py-1.5 bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-2 border-emerald-700 font-pixel-arcade text-[8px] font-bold cursor-pointer"
                      >
                        CLAIM SAMPLER (FREE)
                      </button>
                    )}
                  </div>
                </div>

                {invEntries.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const earned = onSellSamples?.('all') || 0;
                      if (earned > 0) {
                        speakDialogue("Nice haul, come back when you have more!", 'purchase');
                      }
                    }}
                    className="w-full py-2.5 px-4 bg-gradient-to-r from-amber-400 via-yellow-300 to-lime-300 hover:brightness-105 text-slate-950 font-pixel-arcade font-bold text-[10px] border-2 border-amber-700 shadow-[0_3px_0_#78350f] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Store className="w-4 h-4" />
                    <span>SELL ALL SAMPLES (+{totalValue} PELLET COINS)</span>
                  </button>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[38vh] overflow-y-auto pr-1 scrollbar-thin">
                  {invEntries.length === 0 ? (
                    <div className="sm:col-span-2 p-6 text-center bg-slate-950/75 border-2 border-dashed border-slate-800">
                      <FlaskConical className="w-8 h-8 text-cyan-500/60 mx-auto mb-2" />
                      <div className="font-pixel-arcade text-[10px] text-slate-200 mb-1">
                        NO SAMPLES IN YOUR BAG YET
                      </div>
                      <p className="text-[11px] text-slate-400 font-body max-w-md mx-auto">
                        Explore Stages 47–60 on World 10: The Roostria Planet! Sparkling samples appear randomly — press <strong>F</strong> (or swing with the Sampler) to collect them, then return here to sell as many times as you like.
                      </p>
                    </div>
                  ) : (
                    invEntries.map(({ sample, count, totalValue: entryTotal }) => {
                      const meta = RARITY_META[sample.rarity];
                      return (
                        <div
                          key={sample.id}
                          className={`p-3 bg-slate-950/90 border-2 ${meta.borderClass} flex items-center justify-between gap-2.5`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-3 h-3 border border-black shrink-0"
                                style={{ backgroundColor: sample.color }}
                              />
                              <span className={`font-pixel-arcade text-[9px] truncate ${meta.textClass}`}>
                                {sample.name}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-300 font-body mt-0.5 tabular-nums">
                              Owned: <strong>{count}</strong> · {sample.value}c each ({entryTotal}c total)
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const earned = onSellSamples?.(sample.id) || 0;
                              if (earned > 0) {
                                speakDialogue("Nice haul, come back when you have more!", 'purchase');
                              }
                            }}
                            className="px-2.5 py-1.5 bg-amber-400 hover:bg-yellow-300 text-slate-950 border-2 border-amber-700 font-pixel-arcade text-[8px] font-bold cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            SELL +{entryTotal}c
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })()}

          {/* Bottom Navigation */}
          {pendingNextLevelAfterShop && onContinueNextLevelFromShop ? (
            <div className="w-full flex flex-col gap-2 shrink-0">
              <button
                onClick={onContinueNextLevelFromShop}
                className="w-full min-h-[44px] py-2.5 px-4 bg-gradient-to-b from-emerald-300 via-emerald-400 to-emerald-500 hover:from-emerald-200 hover:via-emerald-300 hover:to-emerald-400 text-slate-950 font-pixel-arcade font-bold text-xs tracking-wider border-2 border-emerald-700 shadow-[0_4px_0_#064e3b] active:translate-y-1 active:shadow-[0_1px_0_#064e3b] transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <span>
                  CONTINUE TO LEVEL {pendingNextLevelAfterShop}
                  {(() => {
                    const nextMeta = LEVELS.find(l => l.id === pendingNextLevelAfterShop);
                    return nextMeta ? ` (${nextMeta.worldName.toUpperCase()})` : '';
                  })()}
                </span>
                <ChevronRight className="w-4 h-4 text-slate-950" />
              </button>
              <button
                onClick={onReturnToMenu}
                className="w-full min-h-[36px] py-2 px-4 bg-slate-800/90 hover:bg-slate-700 text-yellow-300 font-pixel-arcade font-bold text-[10px] tracking-wider border-2 border-amber-600/80 shadow-[0_3px_0_#451a03] active:translate-y-0.5 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                ← RETURN TO MAIN MENU
              </button>
            </div>
          ) : (
            <button
              onClick={onReturnToMenu}
              className="w-full shrink-0 min-h-[42px] py-2.5 px-4 bg-gradient-to-b from-yellow-300 via-amber-400 to-amber-500 hover:from-yellow-200 hover:via-amber-300 hover:to-amber-400 text-slate-950 font-pixel-arcade font-bold text-xs tracking-wider border-2 border-amber-700 shadow-[0_4px_0_#78350f] active:translate-y-1 active:shadow-[0_1px_0_#78350f] transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              ← RETURN TO MAIN MENU
            </button>
          )}

          {/* Silkie Sam Post-Reptilian Boss Black-Fading Cutscene */}
          {reptilianCutsceneActive && (
            <div
              onClick={handleAdvanceReptilianCutscene}
              className={`fixed inset-0 z-[85] bg-black flex flex-col items-center justify-center p-5 sm:p-8 cursor-pointer select-none transition-opacity duration-700 pointer-events-auto ${
                reptilianCutsceneVisible ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <div className="w-full max-w-xl flex flex-col items-center gap-5">
                {/* Spotlighted Silkie Sam Portrait */}
                <div className="relative p-2.5 bg-gradient-to-b from-amber-900/50 via-slate-900 to-slate-950 border-[3px] border-yellow-400/90 shadow-[0_0_60px_rgba(250,204,21,0.35)]">
                  <SilkiePortraitCanvas size={108} isSpeaking={isSilkieSpeaking} />
                  <div className="mt-1.5 text-center font-pixel-arcade text-[9px] text-yellow-300 tracking-widest">
                    SILKIE SAM
                  </div>
                </div>

                {/* Cinematic Speech Box */}
                <div className="w-full bg-slate-950/95 border-[3px] border-amber-400 p-5 sm:p-6 shadow-[0_0_40px_rgba(245,158,11,0.22)]">
                  <p className="font-pixel-arcade text-xs sm:text-sm text-amber-100 leading-relaxed min-h-[3.5rem] text-center">
                    &ldquo;{displayedDialogue || REPTILIAN_SAM_LINES[reptilianCutsceneStep]?.text}&rdquo;
                  </p>
                </div>

                {/* Progress Dots + Next / Claim Button */}
                <div className="w-full flex items-center justify-between gap-4 px-1">
                  <div className="flex items-center gap-2">
                    {REPTILIAN_SAM_LINES.map((_, idx) => (
                      <div
                        key={idx}
                        className={`h-2 transition-all duration-300 ${
                          idx === reptilianCutsceneStep
                            ? 'w-6 bg-yellow-400'
                            : idx < reptilianCutsceneStep
                            ? 'w-2 bg-emerald-400'
                            : 'w-2 bg-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAdvanceReptilianCutscene();
                    }}
                    className="px-5 py-2.5 bg-gradient-to-b from-yellow-300 to-amber-500 hover:from-yellow-200 hover:to-amber-400 text-slate-950 font-pixel-arcade text-[10px] font-bold border-2 border-amber-700 shadow-[0_3px_0_#78350f] active:translate-y-0.5 cursor-pointer"
                  >
                    {reptilianCutsceneStep >= REPTILIAN_SAM_LINES.length - 1
                      ? 'CLAIM REWARD ★'
                      : 'NEXT ▶'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Secret Skin Celebration Popup Modal (supports BOTH Thanksgiving Roast & Crispy Chicken Nugget!) */}
          {secretModalSkinId && (() => {
            const isNugget = secretModalSkinId === 'chicken_nugget';
            const rewardSkinDef = getSkinDefinition(secretModalSkinId);
            return (
              <div className="fixed inset-0 z-50 bg-slate-950/92 flex items-center justify-center p-4 animate-in fade-in zoom-in-95 duration-200 pointer-events-auto">
                <div className="w-full max-w-md border-[3px] border-yellow-400 bg-gradient-to-b from-yellow-950/95 via-slate-900/95 to-amber-950/95 rounded-3xl p-5 sm:p-6 flex flex-col items-center text-center relative overflow-hidden select-none shadow-[0_0_50px_rgba(250,204,21,0.5)]">
                  <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-400 text-slate-950 font-pixel-arcade text-[9px] font-bold mb-3.5 shadow">
                    <Sparkles className="w-3.5 h-3.5 animate-spin" />
                    <span>{isNugget ? '★ 2ND SECRET SKIN FROM SILKIE SAM! ★' : '★ SECRET HERO REWARD FROM SILKIE SAM! ★'}</span>
                    <Sparkles className="w-3.5 h-3.5 animate-spin" />
                  </div>

                  <div className="p-2 bg-gradient-to-b from-yellow-500/20 to-amber-950 border-2 border-yellow-400 flex items-center justify-center mb-3 shadow-[0_0_30px_rgba(250,204,21,0.4)]">
                    <ChickenPreviewCanvas
                      size={104}
                      gender={saveData.gender || 'rooster'}
                      stage="adult"
                      armor={saveData.armor || 'none'}
                      sword={saveData.sword || 'none'}
                      skin={secretModalSkinId}
                      renderer={renderer}
                    />
                  </div>

                  <h3 className="font-pixel-arcade text-base sm:text-lg text-yellow-300 drop-shadow-[0_2px_0_#000] mb-1">
                    {rewardSkinDef.name}
                  </h3>
                  <div className="text-[11px] text-yellow-400 font-pixel-arcade mb-2">
                    {isNugget
                      ? '"Here is your reward"'
                      : '"Thank you for saving Mount Cluckmore. Here is your reward"'}
                  </div>

                  <p className="text-xs text-amber-100/90 font-body leading-relaxed mb-3">
                    {rewardSkinDef.description}
                  </p>

                  <div className="px-3 py-1.5 rounded-xl bg-amber-950/90 border border-yellow-400 text-yellow-300 font-pixel-arcade text-[10px] mb-2 font-bold">
                    ★ +1,000 PELLET COINS AWARDED! ★
                  </div>

                  <div className="px-3 py-1.5 rounded-xl bg-emerald-950/80 border border-emerald-500 text-emerald-300 font-pixel-arcade text-[9px] mb-4">
                    ✓ SECRET SKIN UNLOCKED &amp; EQUIPPED!
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const closedSkin = secretModalSkinId;
                      setSecretModalSkinId(null);
                      if (closedSkin === 'chicken_nugget') {
                        speakDialogue('Enjoy your reward, hero!', 'purchase');
                      } else {
                        speakDialogue('oh that looks.. good?😅', 'talk');
                      }
                    }}
                    className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-yellow-400 to-amber-500 text-slate-950 font-pixel-arcade text-xs font-bold border border-amber-600 shadow-[0_3px_0_#78350f] active:translate-y-0.5 cursor-pointer"
                  >
                    AWESOME! THANKS SILKIE SAM!
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    );
  }

  // --- 📜 QUESTS & BADGES SCREEN ---
  if (currentScreen === 'QUESTS_BADGES') {
    const quests = getQuestsWithStatus(saveData);
    const badges = getBadgesWithStatus(saveData);
    const unclaimedCount = countUnclaimedQuests(saveData);
    const dailySummary = getDailyChallengesWithStatus(saveData.dailyChallenges);

    return wrapWithPopup(
      <div className="absolute inset-0 bg-slate-950/94 flex flex-col items-center justify-center pt-14 px-3 pb-3 sm:pt-14 sm:px-5 sm:pb-5 z-40 overflow-y-auto">
        <div className="w-full max-w-2xl bg-gradient-to-b from-amber-950/80 via-slate-900 to-slate-950 border-2 border-yellow-400 rounded-3xl p-4 sm:p-6 shadow-[0_0_60px_rgba(245,158,11,0.35)] flex flex-col max-h-[94vh] overflow-y-auto relative">
          
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b-2 border-yellow-500/60 mb-3">
            <div>
              <h2 className="font-pixel-arcade text-lg sm:text-xl text-yellow-400 font-bold drop-shadow-[0_2px_0_#3b1302]">
                QUESTS &amp; BADGES
              </h2>
              <p className="text-[9px] sm:text-[10px] text-yellow-400/80 font-pixel-arcade">
                COMPLETE DAILY &amp; HERO FEATS TO EARN PELLET COINS
              </p>
            </div>

            {/* Quick Coin Status */}
            <div className="flex items-center gap-2 bg-gradient-to-r from-yellow-400 to-amber-500 border-2 border-amber-600 px-3 py-1 shadow-[0_2px_0_#78350f]">
              <PixelCoins className="w-4 h-4 shrink-0" />
              <span className="font-pixel-arcade text-slate-950 text-xs font-bold tabular-nums">
                {saveData.totalCoins} PELLET COINS
              </span>
            </div>
          </div>

          {/* Tab Switcher */}
          <div className="flex items-center gap-1.5 mb-4 bg-slate-950/60 p-1.5 border-2 border-yellow-500/60">
            <button
              type="button"
              onClick={() => setQuestTab('daily')}
              className={`flex-1 py-2 px-2.5 font-pixel-arcade text-[9px] sm:text-[10px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                questTab === 'daily'
                  ? 'bg-gradient-to-r from-yellow-400 to-amber-500 text-slate-950 border border-amber-600 shadow-[0_2px_0_#78350f]'
                  : 'text-yellow-400 hover:bg-slate-800'
              }`}
            >
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>DAILY QUEST</span>
              {dailySummary.unclaimedCount > 0 && (
                <span className="px-1.5 py-0.5 bg-emerald-600 text-white text-[8px] tabular-nums">
                  {dailySummary.unclaimedCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setQuestTab('quests')}
              className={`flex-1 py-2 px-2.5 font-pixel-arcade text-[9px] sm:text-[10px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                questTab === 'quests'
                  ? 'bg-gradient-to-r from-yellow-400 to-amber-500 text-slate-950 border border-amber-600 shadow-[0_2px_0_#78350f]'
                  : 'text-yellow-400 hover:bg-slate-800'
              }`}
            >
              <Scroll className="w-3.5 h-3.5 shrink-0" />
              <span>QUESTS</span>
              {unclaimedCount > 0 && (
                <span className="px-1.5 py-0.5 bg-rose-600 text-white text-[8px] tabular-nums">
                  {unclaimedCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setQuestTab('badges')}
              className={`flex-1 py-2 px-2.5 font-pixel-arcade text-[9px] sm:text-[10px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                questTab === 'badges'
                  ? 'bg-gradient-to-r from-yellow-400 to-amber-500 text-slate-950 border border-amber-600 shadow-[0_2px_0_#78350f]'
                  : 'text-yellow-400 hover:bg-slate-800'
              }`}
            >
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span>BADGES</span>
            </button>
          </div>

          {/* Daily Quest Tab Content */}
          {questTab === 'daily' && onClaimDailyChallenge && onClaimDailyAllBonus && (
            <div className="mb-4">
              <DailyQuestPanel
                dailyChallenges={saveData.dailyChallenges}
                onClaimChallenge={onClaimDailyChallenge}
                onClaimAllBonus={onClaimDailyAllBonus}
                embedded={true}
              />
            </div>
          )}

          {/* Quests Tab Content */}
          {questTab === 'quests' && (
            <>
              <div ref={questsScrollRef} className="space-y-2.5 max-h-[50vh] overflow-y-auto pr-1 mb-2 touch-pan-y scrollbar-thin">
                {quests.map(quest => {
                  const progressPct = Math.min(100, Math.floor((quest.current / quest.target) * 100));
                  return (
                    <div
                      key={quest.id}
                      className={`p-3 rounded-2xl border-2 transition-all flex items-center justify-between gap-3 ${
                        quest.claimed
                          ? 'bg-yellow-950/20 border-yellow-700/40 opacity-70'
                          : quest.completed
                          ? 'bg-yellow-950/50 border-yellow-400 shadow-[0_0_15px_rgba(250,204,21,0.25)]'
                          : 'bg-slate-900/90 border-yellow-600/50'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-xl bg-yellow-400/20 border border-yellow-500/60 flex items-center justify-center text-lg shrink-0">
                        <PixelQuestIcon name={quest.icon} className="w-5 h-5" />
                      </div>

                      <div className="flex-1 text-left min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-pixel-arcade text-[10px] sm:text-[11px] text-yellow-400 font-bold truncate">
                            {quest.title}
                          </h4>
                          <span className="font-pixel-arcade text-[9px] text-yellow-300 font-bold shrink-0">
                            +{quest.rewardCoins} PELLET COINS
                          </span>
                        </div>
                        <p className="text-[9px] text-slate-300 font-body leading-tight mt-0.5">
                          {quest.description}
                        </p>

                        {/* Progress Bar */}
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-950 rounded-full border border-yellow-600/50 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-yellow-400 to-amber-500 transition-all"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          <span className="text-[8px] font-pixel-arcade text-yellow-400/80 tabular-nums shrink-0">
                            {quest.current}/{quest.target}
                          </span>
                        </div>
                      </div>

                      {/* Claim Button or Status */}
                      <div className="shrink-0">
                        {quest.claimed ? (
                          <span className="text-[9px] font-pixel-arcade text-emerald-400 font-bold px-2 py-1 rounded bg-emerald-950/60 border border-emerald-600">
                            CLAIMED ✓
                          </span>
                        ) : quest.completed ? (
                          <button
                            onClick={() => onClaimQuest?.(quest.id, quest.rewardCoins)}
                            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 hover:from-yellow-300 hover:to-amber-400 active:from-yellow-300 active:to-yellow-400 text-slate-950 font-pixel-arcade text-[9px] font-bold border-2 border-amber-600 shadow-[0_2px_0_#78350f,0_0_12px_rgba(250,204,21,0.4)] active:translate-y-0.5 active:shadow-none transition-all animate-pulse cursor-pointer"
                          >
                            CLAIM REWARD!
                          </button>
                        ) : (
                          <span className="text-[9px] font-pixel-arcade text-yellow-400/60 px-2 py-1 rounded bg-yellow-950/40 border border-yellow-700/50">
                            {progressPct}%
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <TabletScrollButtons containerRef={questsScrollRef} className="mb-3" />
            </>
          )}

          {/* Badges Tab Content */}
          {questTab === 'badges' && (() => {
            const buyAll = getBuyAllProgress(saveData);
            const biomes = getDiscoveredWorldsProgress(saveData);
            const defeats = getDefeatAllProgress(saveData);
            const noisy = getSoNoisyProgress(saveData);
            const slayer = getSlayerProgress(saveData);
            const emoter = getEmoterOfAllProgress(saveData);
            const dumbDeaths = getDumbWaysToDieProgress(saveData);
            const mastery = getMasteryOfTheGreatProgress(saveData);
            const sorryClosed = getSorryClosedProgress(saveData);
            const familiarKey = getFamiliarKeyProgress(saveData);
            const gottaGetAll = getGottaGetThemAllProgress(saveData);
            const bronzeBadges = badges.filter(b => b.tier === 'bronze' && !b.isSecret);
            const silverBadges = badges.filter(b => b.tier === 'silver' && !b.isSecret);
            const goldBadges = badges.filter(b => b.tier === 'gold' && !b.isSecret);
            const diamondBadges = badges.filter(b => b.tier === 'diamond' && !b.isSecret);
            const secretBadges = badges.filter(b => Boolean(b.isSecret));
            const unlockedTotal = badges.filter(b => b.unlocked).length;

            const renderBadgeCard = (badge: BadgeItem) => {
              const isUnlocked = badge.unlocked;
              const isSecret = Boolean(badge.isSecret);
              const isSilver = badge.tier === 'silver';
              const isGold = badge.tier === 'gold';
              const isDiamond = badge.tier === 'diamond';
              const cardBorder = isSecret
                ? isUnlocked
                  ? 'border-fuchsia-300 bg-fuchsia-950/45 text-fuchsia-100 shadow-[0_3px_0_#000000,0_0_20px_rgba(232,121,249,0.32)]'
                  : 'border-dashed border-purple-700/80 bg-slate-950/80 text-slate-300'
                : isUnlocked
                  ? isDiamond
                    ? 'border-cyan-300 bg-cyan-950/45 text-cyan-100 shadow-[0_3px_0_#000000,0_0_18px_rgba(34,211,238,0.28)]'
                    : isGold
                      ? 'border-yellow-400 bg-yellow-950/35 text-yellow-200 shadow-[0_3px_0_#000000,0_0_16px_rgba(250,204,21,0.18)]'
                      : isSilver
                        ? 'border-slate-300 bg-slate-800/60 text-slate-100 shadow-[0_3px_0_#000000]'
                        : 'border-amber-600 bg-amber-950/35 text-amber-300 shadow-[0_3px_0_#000000]'
                  : isDiamond
                    ? 'border-cyan-900/70 bg-slate-950/75 text-slate-300'
                    : isGold
                      ? 'border-yellow-900/60 bg-slate-950/70 text-slate-300'
                      : 'border-slate-800 bg-slate-950/65 text-slate-300';
              const iconBorder = isUnlocked
                ? isSecret
                  ? 'border-fuchsia-300'
                  : isDiamond
                    ? 'border-cyan-300'
                    : isGold
                      ? 'border-yellow-400/90'
                      : isSilver
                        ? 'border-slate-300/80'
                        : 'border-amber-500/80'
                : isSecret
                  ? 'border-purple-800/80'
                  : 'border-slate-700';
              const titleColor = isUnlocked
                ? isSecret
                  ? 'text-fuchsia-200'
                  : isDiamond
                    ? 'text-cyan-200'
                    : isGold
                      ? 'text-yellow-300'
                      : isSilver
                        ? 'text-slate-100'
                        : 'text-amber-300'
                : isSecret
                  ? 'text-purple-200'
                  : 'text-slate-200';
              const tierColor = isSecret
                ? 'text-fuchsia-300'
                : isDiamond
                  ? 'text-cyan-300'
                  : isGold
                    ? 'text-yellow-400'
                    : isSilver
                      ? 'text-slate-300'
                      : 'text-amber-400';

              let progressMeta: React.ReactNode = null;
              if (badge.id === 'buy_all') {
                progressMeta = (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1.5 text-[8.5px] font-pixel text-slate-300 tabular-nums">
                    <span>Upgrades {buyAll.upgradesOwned}/{buyAll.upgradesTotal}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span>Skins {buyAll.skinsOwned}/{buyAll.skinsTotal}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span>Emotes {buyAll.emotesOwned}/{buyAll.emotesTotal}</span>
                  </div>
                );
              } else if (badge.id === 'biome_discoveries') {
                progressMeta = (
                  <div className="mt-1.5 text-[8.5px] font-pixel text-slate-300 tabular-nums">
                    Worlds {biomes.count}/{biomes.total}
                  </div>
                );
              } else if (badge.id === 'defeat_all') {
                progressMeta = (
                  <div className="mt-1.5 text-[8.5px] font-pixel text-slate-300 tabular-nums">
                    Enemy Types {defeats.defeated}/{defeats.total}
                  </div>
                );
              } else if (badge.id === 'so_noisy') {
                progressMeta = (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1.5 text-[8.5px] font-pixel text-slate-300 tabular-nums">
                    <span>Entries {noisy.entriesDiscovered}/{noisy.entriesTotal}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span>Sounds {noisy.soundsPlayed}/{noisy.soundsTotal}</span>
                  </div>
                );
              } else if (badge.id === 'slayer') {
                progressMeta = (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1.5 text-[8.5px] font-pixel text-slate-300 tabular-nums">
                    <span>Bosses {slayer.defeated}/{slayer.total}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className={slayer.farmer ? 'text-emerald-400' : 'text-slate-500'}>
                      {slayer.farmer ? '✓' : '○'} Farmer Jed
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className={slayer.cockatrice ? 'text-emerald-400' : 'text-slate-500'}>
                      {slayer.cockatrice ? '✓' : '○'} Cockatrice
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className={slayer.reptilian ? 'text-emerald-400' : 'text-slate-500'}>
                      {slayer.reptilian ? '✓' : '○'} Reptilian
                    </span>
                  </div>
                );
              } else if (badge.id === 'emoter_of_all') {
                progressMeta = (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1.5 text-[8.5px] font-pixel text-slate-300 tabular-nums">
                    <span>Unlocked {emoter.emotesUnlocked}/{emoter.emotesTotal}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span>Used 3× {emoter.emotesUsed3x}/{emoter.emotesTotal}</span>
                  </div>
                );
              } else if (badge.id === 'dumb_ways_to_die') {
                progressMeta = (
                  <div className="mt-1.5 text-[8.5px] font-pixel text-slate-300 tabular-nums space-y-1.5">
                    <div>
                      Ways to Die {dumbDeaths.count}/{dumbDeaths.total}
                      {dumbDeaths.hasPhoenixFeather && (
                        <span className="block text-[7.5px] text-amber-300/90 mt-0.5">
                          Excludes crocs, gators &amp; sharks (Phoenix Feather)
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDumbWaysFilter('all');
                        setShowDumbWaysIndex(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-950/80 hover:bg-rose-900/90 border border-rose-400/70 text-rose-200 font-pixel-arcade text-[8px] font-bold tracking-wide shadow-[0_2px_0_#4c0519] active:translate-y-0.5 transition-all cursor-pointer"
                    >
                      <BookOpen className="w-3 h-3 shrink-0" />
                      <span>DEATH INDEX ({dumbDeaths.count}/{dumbDeaths.total})</span>
                    </button>
                  </div>
                );
              } else if (badge.id === 'mastery_of_the_great') {
                progressMeta = (
                  <div className="mt-1.5 text-[8.5px] font-pixel text-slate-300 tabular-nums">
                    Plays {mastery.plays}/{mastery.total}
                  </div>
                );
              } else if (badge.id === 'sorry_closed') {
                progressMeta = (
                  <div className="mt-1.5 text-[8.5px] font-pixel text-slate-300 tabular-nums">
                    Pressed Closed Shop {sorryClosed.count}/{sorryClosed.total}
                  </div>
                );
              } else if (badge.id === 'familiar_key') {
                progressMeta = (
                  <div className="mt-1.5 text-[8.5px] font-pixel text-slate-300 tabular-nums">
                    Samples {familiarKey.discovered}/{familiarKey.total}
                  </div>
                );
              } else if (badge.id === 'gotta_get_them_all') {
                progressMeta = (
                  <div className="mt-1.5 text-[8.5px] font-pixel text-fuchsia-200/90 tabular-nums">
                    Badges {gottaGetAll.unlocked}/{gottaGetAll.total}
                  </div>
                );
              } else if (badge.id === 'uncovered_something' && isUnlocked && onOpenOldGame) {
                progressMeta = (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={onOpenOldGame}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 font-pixel-arcade text-[8.5px] font-bold tracking-wide cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5 shrink-0" />
                      <span>OPEN STORYBOOK (32 PG)</span>
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={badge.id}
                  className={`p-3.5 border-2 transition-all flex items-start gap-3.5 ${cardBorder}`}
                >
                  <div className={`w-11 h-11 bg-slate-900/90 border-2 flex items-center justify-center shrink-0 mt-0.5 ${iconBorder}`}>
                    {isUnlocked ? (
                      <PixelQuestIcon name={badge.icon} className="w-6 h-6" />
                    ) : (
                      <PixelLock className="w-5 h-5" />
                    )}
                  </div>
                  <div className="text-left flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2.5">
                      <h4 className={`font-pixel-arcade font-bold leading-snug whitespace-normal break-words ${badge.title.length > 22 ? 'text-[10.5px]' : 'text-[11px]'} ${titleColor}`}>
                        {badge.title}
                      </h4>
                      <span className={`text-[8px] font-pixel-arcade uppercase shrink-0 pt-0.5 ${tierColor}`}>
                        {badge.isSecret ? 'SECRET' : badge.tier}
                      </span>
                    </div>
                    <p className="text-[9.5px] text-slate-300 font-body leading-snug mt-0.5">
                      {badge.description}
                    </p>
                    {progressMeta}
                    <div className="mt-1.5">
                      {isUnlocked ? (
                        <span className="text-[8px] font-pixel-arcade text-emerald-400 font-bold">
                          ✓ UNLOCKED
                        </span>
                      ) : (
                        <span className="text-[8px] font-pixel-arcade text-slate-500">
                          LOCKED
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            };

            return (
              <>
                <div className="flex items-center justify-between text-[9px] font-pixel-arcade text-yellow-300/90 px-1 mb-2">
                  <span>BADGES</span>
                  <span className="tabular-nums">{unlockedTotal} / {badges.length} UNLOCKED</span>
                </div>
                <div ref={badgesScrollRef} className="space-y-4 max-h-[50vh] overflow-y-auto pr-1 mb-2 touch-pan-y scrollbar-thin">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[8.5px] font-pixel-arcade text-amber-400 px-1">
                      <span>BRONZE BADGES</span>
                      <span className="tabular-nums">
                        {bronzeBadges.filter(b => b.unlocked).length} / {bronzeBadges.length}
                      </span>
                    </div>
                    {bronzeBadges.map(renderBadgeCard)}
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[8.5px] font-pixel-arcade text-slate-300 px-1 pt-2 border-t border-slate-800">
                      <span>SILVER BADGES</span>
                      <span className="tabular-nums">
                        {silverBadges.filter(b => b.unlocked).length} / {silverBadges.length}
                      </span>
                    </div>
                    {silverBadges.map(renderBadgeCard)}
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[8.5px] font-pixel-arcade text-yellow-400 px-1 pt-2 border-t border-yellow-900/60">
                      <span>GOLD BADGES</span>
                      <span className="tabular-nums">
                        {goldBadges.filter(b => b.unlocked).length} / {goldBadges.length}
                      </span>
                    </div>
                    {goldBadges.map(renderBadgeCard)}
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[8.5px] font-pixel-arcade text-cyan-300 px-1 pt-2 border-t border-cyan-800/70">
                      <span>DIAMOND BADGES</span>
                      <span className="tabular-nums">
                        {diamondBadges.filter(b => b.unlocked).length} / {diamondBadges.length}
                      </span>
                    </div>
                    {diamondBadges.map(renderBadgeCard)}
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[8.5px] font-pixel-arcade text-fuchsia-300 px-1 pt-2 border-t border-fuchsia-800/70">
                      <span>SECRET BADGES</span>
                      <span className="tabular-nums">
                        {secretBadges.filter(b => b.unlocked).length} / {secretBadges.length}
                      </span>
                    </div>
                    {secretBadges.map(renderBadgeCard)}
                  </div>
                </div>
                <TabletScrollButtons containerRef={badgesScrollRef} className="mb-3" />
              </>
            );
          })()}

          {/* Bottom Return Button */}
          <button
            onClick={onReturnToMenu}
            className="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 hover:from-yellow-300 hover:via-amber-300 hover:to-yellow-400 text-slate-950 font-pixel-arcade font-bold text-xs tracking-wider border-2 border-amber-600 shadow-[0_4px_0_#78350f,0_0_18px_rgba(245,158,11,0.3)] active:translate-y-1 active:shadow-[0_1px_0_#78350f] transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            ← RETURN TO MAIN MENU
          </button>

          {/* Dumb Ways to Die Death Index Overlay */}
          {showDumbWaysIndex && questTab === 'badges' && (() => {
            const indexData = getDumbWaysToDieIndex(saveData);
            const activeCount = indexData.total;
            const collectedCount = indexData.count;
            const missingCount = Math.max(0, activeCount - collectedCount);
            const progressPct = activeCount > 0 ? Math.min(100, Math.round((collectedCount / activeCount) * 100)) : 0;
            const indexedEntries = indexData.entries.map((entry, idx) => ({
              ...entry,
              num: idx + 1,
            }));
            const filteredEntries = indexedEntries.filter(entry => {
              if (dumbWaysFilter === 'collected') return entry.collected && !entry.excluded;
              if (dumbWaysFilter === 'missing') return !entry.collected && !entry.excluded;
              return true;
            });

            return (
              <div
                className="fixed inset-0 z-50 bg-slate-950/88 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
                onClick={() => setShowDumbWaysIndex(false)}
              >
                <div
                  className="w-full max-w-2xl bg-gradient-to-b from-rose-950/90 via-slate-900 to-slate-950 border-2 border-rose-400/90 rounded-3xl p-4 sm:p-5 shadow-[0_0_50px_rgba(244,63,94,0.3)] flex flex-col max-h-[90vh]"
                  onClick={e => e.stopPropagation()}
                >
                  {/* Header */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b-2 border-rose-500/40 mb-3">
                    <div className="min-w-0">
                      <h3 className="font-pixel-arcade text-sm sm:text-base text-rose-200 font-bold flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-rose-300 shrink-0" />
                        <span>DUMB WAYS TO DIE INDEX</span>
                      </h3>
                      <p className="text-[9px] text-slate-300 font-pixel mt-1 tabular-nums">
                        {collectedCount} / {activeCount} COLLECTED ({progressPct}%) · {missingCount} MISSING
                      </p>
                      {indexData.hasPhoenixFeather && (
                        <p className="text-[8px] text-amber-300 font-pixel mt-0.5">
                          Phoenix Feather owned: sharks, crocs &amp; gators are excluded.
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowDumbWaysIndex(false)}
                      aria-label="Close Death Index"
                      className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Progress Bar */}
                  <div className="h-2.5 w-full bg-slate-950 border border-rose-500/50 rounded-full overflow-hidden mb-3 shrink-0">
                    <div
                      className="h-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>

                  {/* Filter Tabs */}
                  <div className="flex flex-wrap items-center gap-1.5 mb-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => setDumbWaysFilter('all')}
                      className={`px-2.5 py-1.5 rounded-lg font-pixel-arcade text-[8.5px] font-bold border transition-all cursor-pointer tabular-nums ${
                        dumbWaysFilter === 'all'
                          ? 'bg-rose-400 text-slate-950 border-rose-200 shadow-[0_2px_0_#881337]'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-rose-400/60'
                      }`}
                    >
                      ALL ({indexData.entries.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDumbWaysFilter('collected')}
                      className={`px-2.5 py-1.5 rounded-lg font-pixel-arcade text-[8.5px] font-bold border transition-all cursor-pointer tabular-nums ${
                        dumbWaysFilter === 'collected'
                          ? 'bg-emerald-400 text-slate-950 border-emerald-200 shadow-[0_2px_0_#064e3b]'
                          : 'bg-slate-900 text-emerald-300 border-emerald-800/70 hover:border-emerald-400/60'
                      }`}
                    >
                      COLLECTED ({collectedCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDumbWaysFilter('missing')}
                      className={`px-2.5 py-1.5 rounded-lg font-pixel-arcade text-[8.5px] font-bold border transition-all cursor-pointer tabular-nums ${
                        dumbWaysFilter === 'missing'
                          ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-[0_2px_0_#78350f]'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-400/60'
                      }`}
                    >
                      NOT YET ({missingCount})
                    </button>
                  </div>

                  {/* Deaths Grid */}
                  <div
                    ref={dumbWaysIndexScrollRef}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-2 overflow-y-auto pr-1 mb-2 touch-pan-y scrollbar-thin flex-1 min-h-0"
                  >
                    {filteredEntries.length === 0 ? (
                      <div className="col-span-full py-8 text-center border border-dashed border-slate-700 rounded-2xl bg-slate-950/60">
                        <p className="font-pixel-arcade text-[10px] text-slate-300">
                          {dumbWaysFilter === 'missing'
                            ? '🎉 ALL REQUIRED DEATHS COLLECTED!'
                            : 'NO DEATHS COLLECTED YET — KEEP EXPLORING!'}
                        </p>
                      </div>
                    ) : (
                      filteredEntries.map(entry => {
                        const meta = getDeathCauseMeta(entry.cause);
                        const isCollected = entry.collected;
                        const isExcluded = entry.excluded;
                        const cardClasses = isExcluded
                          ? 'border-amber-700/60 bg-amber-950/20'
                          : isCollected
                            ? 'border-emerald-400/80 bg-emerald-950/30 shadow-[0_2px_0_#022c22]'
                            : 'border-dashed border-slate-700 bg-slate-950/75';
                        return (
                          <div
                            key={entry.cause}
                            className={`p-2.5 rounded-xl border-2 flex items-start gap-2.5 transition-all ${cardClasses}`}
                          >
                            <div
                              className={`w-9 h-9 rounded-lg bg-slate-900/90 border flex items-center justify-center shrink-0 mt-0.5 ${
                                isExcluded
                                  ? 'border-amber-600/60 opacity-75'
                                  : isCollected
                                    ? 'border-emerald-400/80'
                                    : 'border-slate-700 opacity-45 grayscale'
                              }`}
                            >
                              <DeathCauseEmblem iconType={meta.iconType} accentColor={meta.accentColor} />
                            </div>
                            <div className="min-w-0 flex-1 text-left">
                              <div className="flex items-start justify-between gap-1.5">
                                <h4
                                  className={`font-pixel-arcade text-[8.5px] font-bold leading-snug break-words ${
                                    isExcluded
                                      ? 'text-amber-200/85'
                                      : isCollected
                                        ? 'text-emerald-200'
                                        : 'text-slate-300'
                                  }`}
                                >
                                  <span className="text-slate-500 mr-1 tabular-nums">#{entry.num}</span>
                                  {meta.badge}
                                </h4>
                                {isExcluded ? (
                                  <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-900/70 border border-amber-500/60 text-amber-200 font-pixel-arcade text-[7px] font-bold">
                                    {isCollected ? 'EXCL · SEEN' : 'EXCLUDED'}
                                  </span>
                                ) : isCollected ? (
                                  <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-900/80 border border-emerald-400/70 text-emerald-200 font-pixel-arcade text-[7px] font-bold">
                                    <Check className="w-2.5 h-2.5" />
                                    <span>DONE</span>
                                  </span>
                                ) : (
                                  <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-800/90 border border-slate-600/80 text-slate-400 font-pixel-arcade text-[7px] font-bold">
                                    <Lock className="w-2.5 h-2.5" />
                                    <span>NOT YET</span>
                                  </span>
                                )}
                              </div>
                              <p className="text-[8.5px] text-slate-400 font-body leading-snug mt-0.5">
                                {isExcluded
                                  ? 'Skipped while you own the Phoenix Feather.'
                                  : isCollected
                                    ? 'Collected for Dumb Ways to Die.'
                                    : meta.tip}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <TabletScrollButtons containerRef={dumbWaysIndexScrollRef} className="mb-2" />

                  <button
                    type="button"
                    onClick={() => setShowDumbWaysIndex(false)}
                    className="w-full py-2 px-4 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 text-slate-950 font-pixel-arcade font-bold text-[10px] border-2 border-rose-200 shadow-[0_3px_0_#4c0519] active:translate-y-0.5 transition-all cursor-pointer shrink-0"
                  >
                    CLOSE INDEX
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    );
  }

  if (currentScreen === 'BESTIARY') {
    return wrapWithPopup(
      <BestiaryView
        saveData={saveData}
        onReturnToMenu={onReturnToMenu}
        onSoundPlayed={onBestiarySoundPlayed}
      />
    );
  }

  if (currentScreen === 'SAMPLE_INDEX') {
    return (
      <SampleIndexView
        saveData={saveData}
        onReturnToMenu={onReturnToMenu}
        onOpenShop={() => {
          setShopTab('samples');
          onOpenScreen('SHOP');
        }}
      />
    );
  }

  if (currentScreen === 'EARNINGS') {
    return wrapWithPopup(
      <BobbyEarningsModal
        saveData={saveData}
        onReturnToMenu={onReturnToMenu}
        onBuyPellet={(type, mode) => onBuyBobbyPellet ? onBuyBobbyPellet(type, mode) : { bought: 0, reason: 'no_stock' }}
        onConsumeOwnedPellet={(type) => onConsumeOwnedBobbyPellet ? onConsumeOwnedBobbyPellet(type) : false}
        onAwardBobbyCoins={(type, coins) => onAwardBobbyCoins?.(type, coins)}
        onCheckRestock={() => onCheckBobbyRestock ? onCheckBobbyRestock() : false}
      />
    );
  }

  // --- Post-Farmer-Jed-Boss "THE END" Wooden Sign Screen ---
  if (currentScreen === 'TO_BE_CONTINUED') {
    return wrapWithPopup(
      <div className="absolute inset-0 z-40 flex flex-col items-center justify-center p-4 sm:p-6 bg-slate-950 overflow-hidden">
        {/* Static 8-bit twilight sky & subtle golden glow backdrop */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 68% 58% at 50% 44%, rgba(180, 83, 9, 0.28) 0%, rgba(15, 23, 42, 0.92) 60%, #020617 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-3 sm:inset-5 pointer-events-none border-[3px] border-amber-500/35"
          style={{
            boxShadow: 'inset 0 0 0 2px rgba(2, 6, 23, 0.8)',
          }}
        />

        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 w-full max-w-2xl flex flex-col items-center text-center"
        >
          {/* Handcrafted 8-Bit Wooden Roadside Sign */}
          <div className="relative w-full max-w-xl flex flex-col items-center">
            {/* Top decorative pixel nails & crown emblem */}
            <div className="flex items-center justify-center gap-3 mb-2">
              <span className="w-2.5 h-2.5 bg-amber-300 border-2 border-amber-950 shadow-[2px_2px_0_#000]" />
              <span className="font-pixel-arcade text-[9px] sm:text-[10px] text-amber-300 tracking-[0.18em] pixel-text-outline">
                {farmerAlreadyDefeatedFinale ? 'FARMER JED ALREADY DEFEATED' : 'FARMER JED DEFEATED'}
              </span>
              <span className="w-2.5 h-2.5 bg-amber-300 border-2 border-amber-950 shadow-[2px_2px_0_#000]" />
            </div>

            {/* Wooden Signboard Plank */}
            <div
              className="px-panel-wood relative w-full px-6 py-8 sm:px-10 sm:py-11 border-[4px] border-[#1a0802]"
              style={{
                boxShadow:
                  'inset 4px 4px 0 #d97706, inset -4px -5px 0 #2b0f02, 0 0 0 3px #facc15, 0 0 0 6px #1a0802, 0 12px 0 rgba(0, 0, 0, 0.72)',
              }}
            >
              {/* Four corner iron rivets */}
              <span aria-hidden="true" className="absolute top-3 left-3 w-3 h-3 bg-slate-300 border-2 border-slate-950 shadow-[1px_1px_0_#000]" />
              <span aria-hidden="true" className="absolute top-3 right-3 w-3 h-3 bg-slate-300 border-2 border-slate-950 shadow-[1px_1px_0_#000]" />
              <span aria-hidden="true" className="absolute bottom-3 left-3 w-3 h-3 bg-slate-300 border-2 border-slate-950 shadow-[1px_1px_0_#000]" />
              <span aria-hidden="true" className="absolute bottom-3 right-3 w-3 h-3 bg-slate-300 border-2 border-slate-950 shadow-[1px_1px_0_#000]" />

              {/* Subtle horizontal wooden plank seam */}
              <div
                aria-hidden="true"
                className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-[3px] bg-black/25 pointer-events-none"
              />

              <h1 className="relative z-10 font-pixel-arcade text-2xl sm:text-4xl md:text-5xl text-yellow-300 tracking-wider leading-snug pixel-title-shadow">
                THE END
              </h1>
            </div>

            {/* Twin 8-Bit Wooden Signposts Underneath */}
            <div aria-hidden="true" className="w-full max-w-md flex justify-between px-12 sm:px-20">
              <div className="w-5 sm:w-6 h-10 sm:h-12 bg-[#5c2808] border-x-[3px] border-b-[3px] border-[#1a0802] shadow-[inset_2px_0_0_#92400e,inset_-2px_0_0_#2b0f02]" />
              <div className="w-5 sm:w-6 h-10 sm:h-12 bg-[#5c2808] border-x-[3px] border-b-[3px] border-[#1a0802] shadow-[inset_2px_0_0_#92400e,inset_-2px_0_0_#2b0f02]" />
            </div>
          </div>

          {/* Action Buttons: Return to Menu & Start from Level 1 */}
          <div className="mt-4 sm:mt-5 w-full max-w-sm flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onReturnToMenu}
              className="px-btn px-btn-gold w-full min-h-[50px] py-3 px-6 text-xs sm:text-sm font-pixel-arcade font-bold tracking-wider cursor-pointer flex items-center justify-center gap-2"
            >
              <span>PRESS TO CONTINUE</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (onStartNewRun) onStartNewRun();
                else onStartGame(1, true);
              }}
              className="px-btn px-btn-cobalt w-full min-h-[48px] py-3 px-6 text-[11px] sm:text-xs font-pixel-arcade font-bold tracking-wider cursor-pointer flex items-center justify-center gap-2"
            >
              <span className="pixel-text-outline">START FROM LEVEL 1</span>
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return null;
};
