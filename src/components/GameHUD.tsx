import React from 'react';
import { GrowthStage, CombArmorType, SwordType, EmoteId } from '../game/types';
import { COMB_ARMOR_CATALOG, getCombArmorDefinition } from '../game/combArmor';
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
  combArmor?: CombArmorType;
  sword: SwordType;
  poisonTimer?: number;
  poisonMaxDuration?: number;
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
  unlockedCombArmors?: CombArmorType[];
  unlockedSwords?: SwordType[];
  hasAxe?: boolean;
  hasBrush?: boolean;
  selectedItem?: 'sword' | 'axe' | 'brush';
  onEquipCombArmor?: (combArmor: CombArmorType) => void;
  onEquipSword?: (sword: SwordType) => void;
  onSelectInventoryItem?: (item: 'sword' | 'axe' | 'brush') => void;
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

// Retro 8-bit Pixelated Coin Component
const PixelCoin: React.FC<{ className?: string }> = ({ className = 'w-5 h-5 sm:w-6 sm:h-6' }) => (
  <svg
    viewBox="0 0 10 10"
    className={className}
    style={{ shapeRendering: 'crispEdges' }}
  >
    <rect x="3" y="0" width="4" height="1" fill="#3b1302" />
    <rect x="1" y="1" width="2" height="1" fill="#3b1302" />
    <rect x="7" y="1" width="2" height="1" fill="#3b1302" />
    <rect x="0" y="2" width="1" height="1" fill="#3b1302" />
    <rect x="9" y="2" width="1" height="1" fill="#3b1302" />
    <rect x="0" y="3" width="1" height="4" fill="#3b1302" />
    <rect x="9" y="3" width="1" height="4" fill="#3b1302" />
    <rect x="0" y="7" width="1" height="1" fill="#3b1302" />
    <rect x="9" y="7" width="1" height="1" fill="#3b1302" />
    <rect x="1" y="8" width="2" height="1" fill="#3b1302" />
    <rect x="7" y="8" width="2" height="1" fill="#3b1302" />
    <rect x="3" y="9" width="4" height="1" fill="#3b1302" />

    <rect x="3" y="1" width="4" height="1" fill="#facc15" />
    <rect x="1" y="2" width="8" height="6" fill="#facc15" />
    <rect x="3" y="8" width="4" height="1" fill="#d97706" />

    <rect x="3" y="1" width="3" height="1" fill="#fef08a" />
    <rect x="1" y="2" width="2" height="1" fill="#fef08a" />
    <rect x="1" y="3" width="1" height="2" fill="#fef08a" />
    <rect x="2" y="2" width="1" height="1" fill="#ffffff" />

    <rect x="8" y="4" width="1" height="3" fill="#b45309" />
    <rect x="7" y="7" width="2" height="1" fill="#b45309" />
    <rect x="3" y="8" width="4" height="1" fill="#b45309" />

    <rect x="3" y="3" width="4" height="4" fill="#451a03" />
    <rect x="3.5" y="3.5" width="3" height="3" fill="#78350f" />
    <rect x="4" y="4" width="2" height="2" fill="#b45309" />
    <rect x="4" y="4" width="1" height="1" fill="#fde68a" />
  </svg>
);

// Retro 8-bit Forged Iron Sword Icon Component
const PixelHUDIronSword: React.FC<{ equipped: boolean; className?: string }> = ({ equipped, className = 'w-4 h-4' }) => {
  const blade = equipped ? '#cbd5e1' : '#64748b';
  const shine = equipped ? '#ffffff' : '#94a3b8';
  const edge = equipped ? '#475569' : '#334155';
  const hilt = equipped ? '#94a3b8' : '#475569';
  const grip = equipped ? '#78350f' : '#3f2e21';

  return (
    <svg viewBox="0 0 12 12" className={className} style={{ shapeRendering: 'crispEdges' }}>
      <rect x="1" y="9" width="2" height="2" fill="#09090b" />
      <rect x="1" y="10" width="1" height="1" fill={hilt} />
      <rect x="2" y="8" width="2" height="2" fill={grip} />
      <rect x="2" y="6" width="5" height="2" fill="#09090b" />
      <rect x="3" y="6" width="3" height="1" fill={hilt} />
      <rect x="4" y="4" width="3" height="3" fill="#09090b" />
      <rect x="5" y="4" width="2" height="2" fill={blade} />
      <rect x="6" y="2" width="3" height="3" fill="#09090b" />
      <rect x="7" y="2" width="2" height="2" fill={blade} />
      <rect x="8" y="1" width="3" height="3" fill="#09090b" />
      <rect x="9" y="1" width="2" height="2" fill={shine} />
      <rect x="7" y="3" width="1" height="1" fill={shine} />
      <rect x="5" y="5" width="1" height="1" fill={edge} />
    </svg>
  );
};

// Retro 8-bit Pixelated Woodcutter Axe Component
const PixelHUDAxe: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 10 10" className={className} style={{ shapeRendering: 'crispEdges' }}>
    <rect x="1" y="7" width="2" height="2" fill="#451a03" />
    <rect x="2" y="6" width="2" height="2" fill="#92400e" />
    <rect x="3" y="5" width="2" height="2" fill="#92400e" />
    <rect x="4" y="4" width="2" height="2" fill="#b45309" />
    <rect x="5" y="3" width="2" height="2" fill="#92400e" />
    <rect x="4" y="0" width="4" height="1" fill="#000000" />
    <rect x="3" y="1" width="6" height="4" fill="#334155" />
    <rect x="4" y="1" width="4" height="3" fill="#cbd5e1" />
    <rect x="7" y="1" width="2" height="3" fill="#f8fafc" />
    <rect x="6" y="4" width="3" height="2" fill="#94a3b8" />
    <rect x="8" y="4" width="1" height="2" fill="#f8fafc" />
  </svg>
);

// Retro 8-bit Pixelated Archaeology Brush Component
const PixelHUDBrush: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 10 10" className={className} style={{ shapeRendering: 'crispEdges' }}>
    <rect x="1" y="7" width="2" height="2" fill="#451a03" />
    <rect x="2" y="6" width="2" height="2" fill="#b45309" />
    <rect x="3" y="5" width="2" height="2" fill="#d97706" />
    <rect x="4" y="3" width="3" height="3" fill="#a16207" />
    <rect x="5" y="4" width="1" height="1" fill="#fef08a" />
    <rect x="5" y="1" width="4" height="3" fill="#fde68a" />
    <rect x="6" y="0" width="3" height="2" fill="#f59e0b" />
    <rect x="7" y="1" width="2" height="2" fill="#fef3c7" />
    <rect x="8" y="2" width="1" height="2" fill="#b45309" />
  </svg>
);

// Retro 8-bit Pixelated Comb Armor Crest Icon Component
export const PixelHUDCombArmor: React.FC<{ type: CombArmorType; className?: string }> = ({ type, className = 'w-4 h-4' }) => {
  const def = getCombArmorDefinition(type);
  const dark = def ? def.palette.dark : '#0f172a';
  const base = def ? def.palette.base : '#475569';
  const bright = def ? def.palette.bright : '#64748b';
  const shine = def ? def.palette.shine : '#94a3b8';
  const gem = def ? def.palette.gem : '#64748b';

  return (
    <svg viewBox="0 0 12 12" className={className} style={{ shapeRendering: 'crispEdges' }}>
      <rect x="2" y="2" width="2" height="4" fill={dark} />
      <rect x="5" y="1" width="2" height="5" fill={dark} />
      <rect x="8" y="2" width="2" height="4" fill={dark} />
      <rect x="2" y="3" width="2" height="3" fill={bright} />
      <rect x="5" y="2" width="2" height="4" fill={bright} />
      <rect x="8" y="3" width="2" height="3" fill={bright} />
      <rect x="5" y="2" width="1" height="2" fill={shine} />
      <rect x="1" y="6" width="10" height="4" fill={dark} />
      <rect x="2" y="7" width="8" height="2" fill={base} />
      <rect x="2" y="7" width="8" height="1" fill={bright} />
      <rect x="5" y="7" width="2" height="2" fill={gem} />
    </svg>
  );
};

export const GameHUD: React.FC<GameHUDProps> = ({
  health,
  maxHealth,
  coins,
  stage,
  combArmor = 'none',
  sword,
  poisonTimer = 0,
  poisonMaxDuration = 0,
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
  unlockedCombArmors = ['copper_crest'],
  unlockedSwords = [],
  hasAxe = false,
  hasBrush = false,
  selectedItem = 'sword',
  onEquipCombArmor,
  onEquipSword,
  onSelectInventoryItem,
}) => {
  const [openSlotMenu, setOpenSlotMenu] = React.useState<'none' | 'comb_armor' | 'sword'>('none');

  React.useEffect(() => {
    if (hideUI) {
      setOpenSlotMenu('none');
    }
  }, [hideUI]);

  const isPoisoned = poisonTimer > 0;
  const poisonBaseDuration = Math.max(poisonMaxDuration, poisonTimer, 0.1);
  const poisonPercent = isPoisoned ? Math.max(0, Math.min(100, (poisonTimer / poisonBaseDuration) * 100)) : 0;

  const effectiveUnlockedCombArmors: CombArmorType[] = React.useMemo(() => {
    const list = new Set<CombArmorType>(['copper_crest', ...unlockedCombArmors]);
    if (combArmor && combArmor !== 'none') list.add(combArmor);
    return Array.from(list);
  }, [unlockedCombArmors, combArmor]);

  const hasIronSword = sword === 'iron' || unlockedSwords.includes('iron');
  const activeCombArmorDef = getCombArmorDefinition(combArmor);

  const combArmorChoices: { id: CombArmorType; label: string; shortLabel: string; perk: string; accent: string }[] = [
    { id: 'none', label: 'No Comb Gear', shortLabel: 'NONE', perk: 'Bare chicken comb', accent: 'text-slate-300 border-slate-600 bg-slate-900' },
    ...COMB_ARMOR_CATALOG.map(item => ({
      id: item.id as CombArmorType,
      label: item.name,
      shortLabel: item.shortLabel,
      perk: item.perkLabel,
      accent: item.accent,
    })),
  ];

  const swordChoices: { id: SwordType; label: string; shortLabel: string }[] = [
    { id: 'none', label: stage === 'teen' || stage === 'adult' ? 'Bare Bite' : 'Bare Peck', shortLabel: stage === 'teen' || stage === 'adult' ? 'BITE' : 'PECK' },
    { id: 'iron', label: 'Iron Sword', shortLabel: 'IRON' },
  ];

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

            {/* Active Snake Venom Poison Status & Countdown Timer */}
            {isPoisoned && (
              <div
                role="status"
                aria-live="polite"
                className="px-panel !bg-emerald-950 !border-emerald-400 flex flex-col gap-1 px-2.5 sm:px-3 py-1 whitespace-nowrap"
                title="Poisoned by Jungle Viper venom: slowly draining half of your health!"
              >
                <div className="flex items-center gap-1.5">
                  <PixelPoisonIcon className="w-4 h-4 shrink-0" />
                  <span className="font-pixel-arcade text-[8px] sm:text-[9px] text-emerald-300 font-bold tracking-tight pixel-text-outline">
                    POISONED
                  </span>
                  <span className="font-pixel-arcade text-[9.5px] sm:text-[10.5px] text-lime-200 font-bold tabular-nums pixel-text-outline">
                    {poisonTimer.toFixed(1)}s
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-950 border border-emerald-900 overflow-hidden">
                  <div
                    className="w-full h-full origin-left bg-gradient-to-r from-emerald-500 via-green-400 to-lime-300 transition-transform duration-100 ease-linear"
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
                <div className="px-panel flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5">
                  <PixelCoin className="w-4 h-4 sm:w-4.5 sm:h-4.5 shrink-0" />
                  <span className="font-pixel-arcade text-yellow-300 text-xs sm:text-sm font-bold tabular-nums pixel-text-outline">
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

              {/* Active Comb Gear Readout (only shown when a Comb Crest is equipped) */}
              {activeCombArmorDef && (
                <div className={`px-panel px-3 sm:px-3.5 py-1 flex items-center gap-1.5 text-[8px] sm:text-[9px] font-pixel-arcade ${activeCombArmorDef.accent}`}>
                  <PixelHUDCombArmor type={combArmor} className="w-3.5 h-3.5 shrink-0" />
                  <span className="pixel-text-outline">Comb: {activeCombArmorDef.name}</span>
                </div>
              )}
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

      {/* Bottom-Center Gameplay Inventory Hotbar (Iron Sword when unlocked, Axe, Brush, Comb Gear) */}
      {!hideUI && (
        <div
          onClick={e => e.stopPropagation()}
          onPointerDown={e => e.stopPropagation()}
          className="fixed bottom-2.5 sm:bottom-3.5 left-1/2 -translate-x-1/2 z-30 pointer-events-auto select-none flex flex-col items-center gap-1.5"
        >
          {/* Upward Iron Sword Toggle Popup (only available after unlocking Iron Sword) */}
          {openSlotMenu === 'sword' && hasIronSword && onEquipSword && (
            <div className="px-panel p-1.5 flex items-center gap-1.5 justify-center">
              {swordChoices.map(choice => {
                const isEquipped = sword === choice.id;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() => {
                      onEquipSword(choice.id);
                      onSelectInventoryItem?.('sword');
                      setOpenSlotMenu('none');
                    }}
                    className={`px-btn px-2 py-1 flex flex-col items-center justify-center gap-0.5 min-w-[52px] cursor-pointer ${
                      isEquipped ? 'px-btn-gold' : 'px-btn-slate text-slate-200'
                    }`}
                    title={`Switch to ${choice.label}`}
                  >
                    <PixelHUDIronSword equipped={choice.id === 'iron'} className="w-4 h-4" />
                    <span className={`font-pixel-arcade text-[6.5px] font-bold tracking-tight ${isEquipped ? 'text-slate-950' : 'pixel-text-outline'}`}>
                      {choice.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Upward Comb Armor Selection Popup */}
          {openSlotMenu === 'comb_armor' && onEquipCombArmor && (
            <div className="px-panel p-1.5 flex items-center gap-1.5 flex-wrap justify-center max-w-[320px] sm:max-w-[400px]">
              {combArmorChoices.map(choice => {
                const isUnlocked = choice.id === 'none' || effectiveUnlockedCombArmors.includes(choice.id);
                const isEquipped = combArmor === choice.id;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={!isUnlocked}
                    onClick={() => {
                      if (!isUnlocked) return;
                      onEquipCombArmor(choice.id);
                      setOpenSlotMenu('none');
                    }}
                    className={`px-btn px-2 py-1 flex flex-col items-center justify-center gap-0.5 min-w-[50px] ${
                      isUnlocked
                        ? isEquipped
                          ? 'px-btn-gold cursor-pointer'
                          : 'px-btn-slate text-slate-200 cursor-pointer'
                        : 'px-btn-slate opacity-50 text-slate-500 cursor-not-allowed'
                    }`}
                    title={isUnlocked ? `Equip ${choice.label} (${choice.perk})` : `${choice.label} (Buy in Sam's Shop → Comb Gear)`}
                  >
                    {isUnlocked ? (
                      <PixelHUDCombArmor type={choice.id} className="w-4 h-4" />
                    ) : (
                      <PixelLock className="w-3.5 h-3.5 text-slate-400" />
                    )}
                    <span className={`font-pixel-arcade text-[6.5px] font-bold tracking-tight ${isEquipped ? 'text-slate-950' : 'pixel-text-outline'}`}>
                      {choice.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Main Compact 8-Bit Inventory Hotbar */}
          <div className="px-panel px-2 py-1.5 flex items-center gap-1.5">
            {/* Iron Sword Slot — ONLY visible once the Iron Sword is unlocked/bestowed! */}
            {hasIronSword && (
              <button
                type="button"
                onClick={() => {
                  onSelectInventoryItem?.('sword');
                  if (onEquipSword) {
                    setOpenSlotMenu(prev => (prev === 'sword' ? 'none' : 'sword'));
                  }
                }}
                className={`px-btn w-11 h-11 sm:w-12 sm:h-12 flex flex-col items-center justify-center gap-0.5 cursor-pointer touch-manipulation ${
                  selectedItem === 'sword' && sword === 'iron' ? 'px-btn-gold' : 'px-btn-slate text-slate-200'
                }`}
                aria-label="Iron Sword Inventory Slot"
                title="Iron Sword (Click to wield or sheathe)"
              >
                <PixelHUDIronSword equipped={sword === 'iron'} className="w-4.5 h-4.5" />
                <span className={`font-pixel-arcade text-[6px] sm:text-[6.5px] font-bold leading-none tracking-tight ${selectedItem === 'sword' && sword === 'iron' ? 'text-slate-950' : 'pixel-text-outline'}`}>
                  {sword === 'iron' ? 'IRON' : (stage === 'teen' || stage === 'adult' ? 'BITE' : 'PECK')}
                </span>
              </button>
            )}

            {/* Axe Slot */}
            <button
              type="button"
              onClick={() => {
                setOpenSlotMenu('none');
                if (hasAxe) {
                  onSelectInventoryItem?.(selectedItem === 'axe' ? 'sword' : 'axe');
                }
              }}
              className={`px-btn w-11 h-11 sm:w-12 sm:h-12 flex flex-col items-center justify-center gap-0.5 touch-manipulation ${
                hasAxe
                  ? selectedItem === 'axe'
                    ? 'px-btn-gold cursor-pointer'
                    : 'px-btn-wood text-amber-100 cursor-pointer'
                  : 'px-btn-slate opacity-50 text-slate-500 cursor-not-allowed'
              }`}
              aria-label="Axe Inventory Slot"
              title={hasAxe ? 'Woodcutter Axe (Click to hold)' : 'Axe Slot (Locked — find the axe on Peckerin Coast)'}
            >
              {hasAxe ? (
                <PixelHUDAxe className="w-4.5 h-4.5" />
              ) : (
                <PixelLock className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span className={`font-pixel-arcade text-[6px] sm:text-[6.5px] font-bold leading-none tracking-tight ${selectedItem === 'axe' && hasAxe ? 'text-slate-950' : 'pixel-text-outline'}`}>
                AXE
              </span>
            </button>

            {/* Brush Slot */}
            <button
              type="button"
              onClick={() => {
                setOpenSlotMenu('none');
                if (hasBrush) {
                  onSelectInventoryItem?.(selectedItem === 'brush' ? 'sword' : 'brush');
                }
              }}
              className={`px-btn w-11 h-11 sm:w-12 sm:h-12 flex flex-col items-center justify-center gap-0.5 touch-manipulation ${
                hasBrush
                  ? selectedItem === 'brush'
                    ? 'px-btn-gold cursor-pointer'
                    : 'px-btn-wood text-amber-100 cursor-pointer'
                  : 'px-btn-slate opacity-50 text-slate-500 cursor-not-allowed'
              }`}
              aria-label="Brush Inventory Slot"
              title={hasBrush ? 'Archaeology Brush (Click to hold)' : 'Brush Slot (Locked — get the brush in Desert Lands)'}
            >
              {hasBrush ? (
                <PixelHUDBrush className="w-4.5 h-4.5" />
              ) : (
                <PixelLock className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span className={`font-pixel-arcade text-[6px] sm:text-[6.5px] font-bold leading-none tracking-tight ${selectedItem === 'brush' && hasBrush ? 'text-slate-950' : 'pixel-text-outline'}`}>
                BRUSH
              </span>
            </button>

            {/* Crisp Pixel Divider */}
            <div className="w-[3px] h-8 bg-slate-700 border-x border-black mx-0.5" />

            {/* Comb Armor Equipment Slot */}
            <button
              type="button"
              onClick={() => setOpenSlotMenu(prev => (prev === 'comb_armor' ? 'none' : 'comb_armor'))}
              className={`px-btn h-11 sm:h-12 px-2.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer touch-manipulation ${
                openSlotMenu === 'comb_armor' || activeCombArmorDef
                  ? 'px-btn-gold'
                  : 'px-btn-slate text-slate-200'
              }`}
              aria-label="Comb Armor Equipment Slot"
              title={activeCombArmorDef ? `Comb Slot: ${activeCombArmorDef.name} (${activeCombArmorDef.perkLabel})` : 'Comb Gear Slot (Click to equip comb gear)'}
            >
              <PixelHUDCombArmor type={combArmor} className={`w-4.5 h-4.5 ${combArmor === 'none' ? 'opacity-65' : ''}`} />
              <span className={`font-pixel-arcade text-[6px] sm:text-[6.5px] font-bold leading-none tracking-tight ${openSlotMenu === 'comb_armor' || activeCombArmorDef ? 'text-slate-950' : 'pixel-text-outline'}`}>
                {activeCombArmorDef ? activeCombArmorDef.shortLabel : 'COMB'}
              </span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
