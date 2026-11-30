import { CombArmorType } from './types';

export interface CombArmorDefinition {
  id: Exclude<CombArmorType, 'none'>;
  name: string;
  shortLabel: string;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary';
  cost: number;
  description: string;
  perkLabel: string;
  accent: string;
  slotButtonClass: string;
  palette: {
    base: string;
    bright: string;
    shine: string;
    shadow: string;
    dark: string;
    trim: string;
    gem: string;
    glow: string;
  };
}

export const VALID_COMB_ARMORS: CombArmorType[] = [
  'none',
  'copper_crest',
  'spiked_diadem',
  'sunburst_plume',
  'frost_tiara',
  'phoenix_crown',
];

export const UNLOCKABLE_COMB_ARMORS: Exclude<CombArmorType, 'none'>[] = [
  'copper_crest',
  'spiked_diadem',
  'sunburst_plume',
  'frost_tiara',
  'phoenix_crown',
];

export const COMB_ARMOR_CATALOG: CombArmorDefinition[] = [
  {
    id: 'copper_crest',
    name: 'Copper Comb Cap',
    shortLabel: 'COPP',
    rarity: 'Common',
    cost: 0,
    description: 'Hammered bronze guard molded snugly over the chicken comb.',
    perkLabel: '+0.25s Damage Grace',
    accent: 'text-orange-200 border-orange-400 bg-orange-950',
    slotButtonClass: 'bg-orange-950/90 border-orange-400 text-orange-200 hover:bg-orange-900',
    palette: {
      base: '#b45309',
      bright: '#f59e0b',
      shine: '#fef3c7',
      shadow: '#78350f',
      dark: '#451a03',
      trim: '#fb923c',
      gem: '#34d399',
      glow: 'rgba(245, 158, 11, 0.35)',
    },
  },
  {
    id: 'spiked_diadem',
    name: 'Iron Spiked Diadem',
    shortLabel: 'SPIK',
    rarity: 'Rare',
    cost: 40,
    description: 'Forged steel comb band armed with razor-sharp forward battle spikes.',
    perkLabel: '+1 Strike Damage',
    accent: 'text-slate-100 border-slate-300 bg-slate-800',
    slotButtonClass: 'bg-slate-800 border-slate-300 text-slate-100 hover:bg-slate-700',
    palette: {
      base: '#475569',
      bright: '#cbd5e1',
      shine: '#ffffff',
      shadow: '#1e293b',
      dark: '#0f172a',
      trim: '#ef4444',
      gem: '#f43f5e',
      glow: 'rgba(203, 213, 225, 0.35)',
    },
  },
  {
    id: 'sunburst_plume',
    name: 'Sunburst Gold Crest',
    shortLabel: 'SUNB',
    rarity: 'Rare',
    cost: 70,
    description: 'Radiant golden fan crest that draws extra fortune from every coin.',
    perkLabel: '+20% Bonus Coin Chance',
    accent: 'text-yellow-200 border-yellow-400 bg-yellow-950',
    slotButtonClass: 'bg-yellow-950/90 border-yellow-400 text-yellow-200 hover:bg-yellow-900',
    palette: {
      base: '#ca8a04',
      bright: '#facc15',
      shine: '#fef9c3',
      shadow: '#854d0e',
      dark: '#422006',
      trim: '#fb923c',
      gem: '#ef4444',
      glow: 'rgba(250, 204, 21, 0.42)',
    },
  },
  {
    id: 'frost_tiara',
    name: 'Glacial Crystal Tiara',
    shortLabel: 'FROS',
    rarity: 'Epic',
    cost: 95,
    description: 'Faceted permafrost comb tiara that chills incoming blows.',
    perkLabel: '-25% Damage Taken',
    accent: 'text-cyan-200 border-cyan-300 bg-cyan-950',
    slotButtonClass: 'bg-cyan-950/90 border-cyan-300 text-cyan-200 hover:bg-cyan-900',
    palette: {
      base: '#0284c7',
      bright: '#38bdf8',
      shine: '#f0f9ff',
      shadow: '#075985',
      dark: '#082f49',
      trim: '#bae6fd',
      gem: '#ffffff',
      glow: 'rgba(56, 189, 248, 0.45)',
    },
  },
  {
    id: 'phoenix_crown',
    name: 'Phoenix Flame Crest',
    shortLabel: 'PHNX',
    rarity: 'Legendary',
    cost: 130,
    description: 'Blazing royal comb helm crowned with living ember plumes.',
    perkLabel: '+1 Max Heart & +10% Speed',
    accent: 'text-rose-200 border-rose-400 bg-rose-950',
    slotButtonClass: 'bg-rose-950/90 border-rose-400 text-amber-200 hover:bg-rose-900',
    palette: {
      base: '#b91c1c',
      bright: '#f97316',
      shine: '#fef08a',
      shadow: '#7f1d1d',
      dark: '#450a0a',
      trim: '#facc15',
      gem: '#fde047',
      glow: 'rgba(249, 115, 22, 0.5)',
    },
  },
];

export function getCombArmorDefinition(id: CombArmorType | undefined): CombArmorDefinition | null {
  if (!id || id === 'none') return null;
  return COMB_ARMOR_CATALOG.find(item => item.id === id) || null;
}

export function isValidCombArmor(value: unknown): value is CombArmorType {
  return typeof value === 'string' && VALID_COMB_ARMORS.includes(value as CombArmorType);
}
