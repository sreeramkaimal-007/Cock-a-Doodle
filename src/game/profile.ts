export type ProfileNameStyle = 'classic' | 'fire' | 'ocean' | 'royal' | 'emerald' | 'rainbow';
export type ProfileFrameStyle = 'gold' | 'wood' | 'flame' | 'frost' | 'jungle' | 'starlight';
export type ProfileBannerTheme = 'meadow' | 'forest' | 'jungle' | 'arctic' | 'volcano' | 'desert' | 'coast' | 'swamp';

export interface UserProfileCustomization {
  displayName: string;
  profileAvatarPixels: string; // Empty string or 512 digits (256 cells x 2-digit index 00..90)
  profileNameStyle: ProfileNameStyle;
  profileFrameStyle: ProfileFrameStyle;
  profileTitle: string;
  profileBio: string;
  profileBannerTheme: ProfileBannerTheme;
}

export const PROFILE_PIXEL_SIZE = 16;
export const PROFILE_PIXEL_COUNT = PROFILE_PIXEL_SIZE * PROFILE_PIXEL_SIZE; // 256
export const PROFILE_USERNAME_MAX_LENGTH = 140;
export const PROFILE_TITLE_MAX_LENGTH = 40;
export const PROFILE_BIO_MAX_LENGTH = 80;

export interface PixelPaletteColor {
  index: number; // 1..90 (0 is transparent/empty)
  hex: string;
  name: string;
  row: string;
}

/**
 * Curated 90-color pixel art palette arranged in 9 spectrum rows of 10 colors each.
 * Index 0 is reserved for transparent/empty dotted grid cells; indices 1..90 map 1-to-1 here.
 */
const RAW_PALETTE_ROWS: Array<{ row: string; colors: Array<[string, string]> }> = [
  {
    row: 'Neutrals & Ink',
    colors: [
      ['#09090b', 'Ink Black'],
      ['#18181b', 'Charcoal'],
      ['#27272a', 'Obsidian'],
      ['#3f3f46', 'Iron Slate'],
      ['#52525b', 'Graphite'],
      ['#71717a', 'Storm Grey'],
      ['#a1a1aa', 'Silver Dust'],
      ['#d4d4d8', 'Cloud Grey'],
      ['#f4f4f5', 'Feather White'],
      ['#ffffff', 'Pure White'],
    ],
  },
  {
    row: 'Reds & Berries',
    colors: [
      ['#450a0a', 'Dark Garnet'],
      ['#7f1d1d', 'Crimson Barn'],
      ['#991b1b', 'Rooster Comb'],
      ['#b91c1c', 'Scarlet'],
      ['#dc2626', 'Ruby Red'],
      ['#ef4444', 'Bright Red'],
      ['#f87171', 'Coral Red'],
      ['#fca5a5', 'Blush Red'],
      ['#e11d48', 'Rose Berry'],
      ['#fb7185', 'Watermelon'],
    ],
  },
  {
    row: 'Oranges & Earth',
    colors: [
      ['#431407', 'Espresso Bark'],
      ['#7c2d12', 'Mahogany'],
      ['#9a3412', 'Rust Clay'],
      ['#c2410c', 'Autumn Fox'],
      ['#ea580c', 'Blaze Orange'],
      ['#f97316', 'Tangerine'],
      ['#fb923c', 'Sunset Peach'],
      ['#fdba74', 'Apricot'],
      ['#d97706', 'Honey Amber'],
      ['#f59e0b', 'Golden Beak'],
    ],
  },
  {
    row: 'Yellows & Golds',
    colors: [
      ['#422006', 'Dark Bronze'],
      ['#713f12', 'Ochre Gold'],
      ['#854d0e', 'Harvest Brass'],
      ['#a16207', 'Mustard Seed'],
      ['#ca8a04', 'Royal Coin'],
      ['#eab308', 'Sunny Gold'],
      ['#facc15', 'Chick Yellow'],
      ['#fde047', 'Lemon Spark'],
      ['#fef08a', 'Butter Cream'],
      ['#fef9c3', 'Pale Custard'],
    ],
  },
  {
    row: 'Greens & Meadow',
    colors: [
      ['#052e16', 'Deep Pine'],
      ['#14532d', 'Forest Moss'],
      ['#166534', 'Cactus Spine'],
      ['#15803d', 'Clover Green'],
      ['#16a34a', 'Meadow Grass'],
      ['#22c55e', 'Emerald Leaf'],
      ['#4ade80', 'Spring Sprout'],
      ['#86efac', 'Mint Dew'],
      ['#84cc16', 'Lime Zest'],
      ['#bef264', 'Neon Pistachio'],
    ],
  },
  {
    row: 'Teals & Cyans',
    colors: [
      ['#042f2e', 'Abyssal Teal'],
      ['#115e59', 'Deep Lagoon'],
      ['#0f766e', 'Sea Kelp'],
      ['#0d9488', 'Harbor Teal'],
      ['#14b8a6', 'Turquoise'],
      ['#2dd4bf', 'Seafoam'],
      ['#0891b2', 'Ocean Cyan'],
      ['#06b6d4', 'Coastal Wave'],
      ['#22d3ee', 'Glacier Aqua'],
      ['#a5f3fc', 'Ice Frost'],
    ],
  },
  {
    row: 'Blues & Sky',
    colors: [
      ['#172554', 'Midnight Sea'],
      ['#1e3a8a', 'Royal Navy'],
      ['#1d4ed8', 'Cobalt'],
      ['#2563eb', 'Sapphire'],
      ['#3b82f6', 'Sky Blue'],
      ['#60a5fa', 'Clear Day'],
      ['#93c5fd', 'Periwinkle'],
      ['#0284c7', 'Cerulean'],
      ['#38bdf8', 'Summer Sky'],
      ['#bae6fd', 'Arctic Mist'],
    ],
  },
  {
    row: 'Purples & Pinks',
    colors: [
      ['#2e1065', 'Shadow Plum'],
      ['#4c1d95', 'Imperial Violet'],
      ['#6d28d9', 'Amethyst'],
      ['#7c3aed', 'Wizard Purple'],
      ['#a855f7', 'Orchid Glow'],
      ['#c084fc', 'Lavender'],
      ['#a21caf', 'Fuchsia Berry'],
      ['#d946ef', 'Magenta Pop'],
      ['#ec4899', 'Bubblegum Pink'],
      ['#f9a8d4', 'Sakura Petal'],
    ],
  },
  {
    row: 'Woods & Warm Skins',
    colors: [
      ['#291810', 'Dark Walnut'],
      ['#45281a', 'Barn Timber'],
      ['#5c3824', 'Chestnut'],
      ['#784c32', 'Cedar Wood'],
      ['#9c6644', 'Caramel Fur'],
      ['#b08968', 'Desert Sand'],
      ['#c69c6d', 'Toasted Oat'],
      ['#ddb892', 'Warm Biscuit'],
      ['#edd3b8', 'Cream Shell'],
      ['#fae5d3', 'Ivory Blush'],
    ],
  },
];

export const PROFILE_PIXEL_PALETTE: PixelPaletteColor[] = RAW_PALETTE_ROWS.flatMap((group, rIdx) =>
  group.colors.map(([hex, name], cIdx) => ({
    index: rIdx * 10 + cIdx + 1,
    hex,
    name,
    row: group.row,
  }))
);

export const PROFILE_PALETTE_BY_INDEX: Record<number, string> = Object.fromEntries(
  PROFILE_PIXEL_PALETTE.map(c => [c.index, c.hex])
);

export const DEFAULT_PROFILE_CUSTOMIZATION: UserProfileCustomization = {
  displayName: '',
  profileAvatarPixels: '',
  profileNameStyle: 'classic',
  profileFrameStyle: 'gold',
  profileTitle: 'Farmhouse Scout',
  profileBio: '',
  profileBannerTheme: 'meadow',
};

export const PROFILE_NAME_STYLES: Array<{
  id: ProfileNameStyle;
  label: string;
  previewClass: string;
  badgeClass: string;
}> = [
  {
    id: 'classic',
    label: 'Gold Arcade',
    previewClass: 'text-yellow-300 drop-shadow-[0_2px_0_#451a03]',
    badgeClass: 'text-yellow-300',
  },
  {
    id: 'fire',
    label: 'Ember Blaze',
    previewClass: 'bg-gradient-to-r from-amber-300 via-orange-400 to-rose-500 bg-clip-text text-transparent',
    badgeClass: 'bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 bg-clip-text text-transparent',
  },
  {
    id: 'ocean',
    label: 'Ocean Tide',
    previewClass: 'bg-gradient-to-r from-cyan-200 via-sky-400 to-blue-400 bg-clip-text text-transparent',
    badgeClass: 'bg-gradient-to-r from-cyan-200 via-sky-400 to-blue-400 bg-clip-text text-transparent',
  },
  {
    id: 'royal',
    label: 'Royal Crown',
    previewClass: 'bg-gradient-to-r from-fuchsia-300 via-purple-300 to-amber-200 bg-clip-text text-transparent',
    badgeClass: 'bg-gradient-to-r from-fuchsia-300 via-purple-300 to-amber-200 bg-clip-text text-transparent',
  },
  {
    id: 'emerald',
    label: 'Jungle Leaf',
    previewClass: 'bg-gradient-to-r from-lime-300 via-emerald-300 to-teal-300 bg-clip-text text-transparent',
    badgeClass: 'bg-gradient-to-r from-lime-300 via-emerald-300 to-teal-300 bg-clip-text text-transparent',
  },
  {
    id: 'rainbow',
    label: 'Prismatic',
    previewClass: 'bg-gradient-to-r from-rose-400 via-yellow-300 via-emerald-300 to-sky-400 bg-clip-text text-transparent',
    badgeClass: 'bg-gradient-to-r from-rose-400 via-yellow-300 via-emerald-300 to-sky-400 bg-clip-text text-transparent',
  },
];

export const PROFILE_FRAME_STYLES: Array<{
  id: ProfileFrameStyle;
  label: string;
  frameClass: string;
  accentHex: string;
}> = [
  {
    id: 'gold',
    label: 'Golden Coop',
    frameClass: 'border-amber-400 bg-amber-950/50 shadow-[0_0_0_2px_#000,inset_0_0_0_1px_rgba(253,224,71,0.5)]',
    accentHex: '#facc15',
  },
  {
    id: 'wood',
    label: 'Barn Timber',
    frameClass: 'border-amber-700 bg-stone-900 shadow-[0_0_0_2px_#000,inset_0_0_0_1px_rgba(217,119,6,0.4)]',
    accentHex: '#b45309',
  },
  {
    id: 'flame',
    label: 'Volcano Ember',
    frameClass: 'border-orange-500 bg-red-950/60 shadow-[0_0_0_2px_#000,0_0_10px_rgba(249,115,22,0.45)]',
    accentHex: '#f97316',
  },
  {
    id: 'frost',
    label: 'Arctic Ice',
    frameClass: 'border-cyan-300 bg-sky-950/60 shadow-[0_0_0_2px_#000,0_0_10px_rgba(56,189,248,0.4)]',
    accentHex: '#38bdf8',
  },
  {
    id: 'jungle',
    label: 'Emerald Vine',
    frameClass: 'border-emerald-400 bg-emerald-950/60 shadow-[0_0_0_2px_#000,0_0_10px_rgba(52,211,153,0.35)]',
    accentHex: '#34d399',
  },
  {
    id: 'starlight',
    label: 'Starlight',
    frameClass: 'border-purple-400 bg-indigo-950/70 shadow-[0_0_0_2px_#000,0_0_10px_rgba(192,132,252,0.45)]',
    accentHex: '#c084fc',
  },
];

export const PROFILE_BANNER_THEMES: Array<{
  id: ProfileBannerTheme;
  label: string;
  bgClass: string;
  borderClass: string;
}> = [
  {
    id: 'meadow',
    label: 'Sunny Meadow',
    bgClass: 'bg-gradient-to-br from-emerald-950 via-slate-900 to-amber-950/80',
    borderClass: 'border-emerald-500/70',
  },
  {
    id: 'forest',
    label: 'Deep Forest',
    bgClass: 'bg-gradient-to-br from-green-950 via-slate-950 to-teal-950',
    borderClass: 'border-green-500/70',
  },
  {
    id: 'jungle',
    label: 'Canopy Jungle',
    bgClass: 'bg-gradient-to-br from-teal-950 via-emerald-950 to-lime-950/80',
    borderClass: 'border-lime-500/70',
  },
  {
    id: 'arctic',
    label: 'Alpine Snow',
    bgClass: 'bg-gradient-to-br from-sky-950 via-slate-900 to-indigo-950',
    borderClass: 'border-sky-400/70',
  },
  {
    id: 'volcano',
    label: 'Magma Peak',
    bgClass: 'bg-gradient-to-br from-red-950 via-stone-950 to-orange-950',
    borderClass: 'border-orange-500/70',
  },
  {
    id: 'desert',
    label: 'Golden Dunes',
    bgClass: 'bg-gradient-to-br from-amber-950 via-stone-900 to-yellow-950/80',
    borderClass: 'border-amber-400/70',
  },
  {
    id: 'coast',
    label: 'Coral Coast',
    bgClass: 'bg-gradient-to-br from-cyan-950 via-blue-950 to-slate-900',
    borderClass: 'border-cyan-400/70',
  },
  {
    id: 'swamp',
    label: 'Swamp Lands',
    bgClass: 'bg-gradient-to-br from-emerald-950 via-lime-950 to-stone-950',
    borderClass: 'border-lime-500/70',
  },
];

export const PROFILE_TITLES: string[] = [
  'Farmhouse Scout',
  'Golden Chick',
  'Cactus Hopper',
  'Falcon Dodger',
  'Cockatrice Slayer',
  'Pixel Artist',
  'Coop Defender',
  'Sand Cat Friend',
  'Ocean Raider',
  'Swamp Stalker',
  'Crown Champion',
];

export function createEmptyPixelGrid(): number[] {
  return new Array<number>(PROFILE_PIXEL_COUNT).fill(0);
}

export function encodePixelGrid(grid: number[]): string {
  let hasAny = false;
  let out = '';
  for (let i = 0; i < PROFILE_PIXEL_COUNT; i++) {
    const raw = Number(grid[i]) || 0;
    const clamped = raw >= 1 && raw <= PROFILE_PIXEL_PALETTE.length ? Math.floor(raw) : 0;
    if (clamped > 0) hasAny = true;
    out += clamped < 10 ? `0${clamped}` : String(clamped);
  }
  return hasAny ? out : '';
}

export function decodePixelGrid(encoded?: string): number[] {
  const grid = createEmptyPixelGrid();
  if (!encoded || typeof encoded !== 'string' || encoded.length !== PROFILE_PIXEL_COUNT * 2) {
    return grid;
  }
  for (let i = 0; i < PROFILE_PIXEL_COUNT; i++) {
    const val = parseInt(encoded.slice(i * 2, i * 2 + 2), 10);
    if (!Number.isNaN(val) && val >= 1 && val <= PROFILE_PIXEL_PALETTE.length) {
      grid[i] = val;
    }
  }
  return grid;
}

export function hasDrawnPixels(encoded?: string): boolean {
  if (!encoded || typeof encoded !== 'string' || encoded.length !== PROFILE_PIXEL_COUNT * 2) {
    return false;
  }
  return /[1-9]/.test(encoded);
}

export interface UsernameValidationResult {
  valid: boolean;
  trimmed: string;
  letterCount: number;
  wordCount: number;
  digitCount: number;
  hasInvalidChars: boolean;
  tooLong: boolean;
  errors: string[];
}

const ALLOWED_USERNAME_REGEX = /^[A-Za-z0-9 _.\-'!]+$/;

/**
 * Validates custom adventurer usernames:
 * - At least 10 letters (and allows multi-word / 10-word usernames up to 140 characters)
 * - Between 3 and 7 numbers (digits 0-9)
 * - Clean safe characters only
 */
export function validateProfileUsername(input: string): UsernameValidationResult {
  const trimmed = input.trim().replace(/\s+/g, ' ');
  const letterMatches = trimmed.match(/[A-Za-z]/g) || [];
  const digitMatches = trimmed.match(/[0-9]/g) || [];
  const wordMatches = trimmed.match(/[A-Za-z]+/g) || [];
  const letterCount = letterMatches.length;
  const digitCount = digitMatches.length;
  const wordCount = wordMatches.length;
  const hasInvalidChars = trimmed.length > 0 && !ALLOWED_USERNAME_REGEX.test(trimmed);
  const tooLong = trimmed.length > PROFILE_USERNAME_MAX_LENGTH;

  const errors: string[] = [];
  if (letterCount < 10) {
    errors.push(`Need at least 10 letters (currently ${letterCount})`);
  }
  if (digitCount < 3 || digitCount > 7) {
    errors.push(`Need 3 to 7 numbers (currently ${digitCount})`);
  }
  if (tooLong) {
    errors.push(`Keep username under ${PROFILE_USERNAME_MAX_LENGTH} characters`);
  }
  if (hasInvalidChars) {
    errors.push("Use only letters, numbers, spaces, or _ . - ' !");
  }

  return {
    valid: errors.length === 0 && trimmed.length > 0,
    trimmed,
    letterCount,
    wordCount,
    digitCount,
    hasInvalidChars,
    tooLong,
    errors,
  };
}

const SAMPLE_PREFIXES = [
  'GoldenRooster',
  'MightyChickHero',
  'SunnyCoopJumper',
  'CactusHopper',
  'FalconDodger',
  'RoyalFeatherKnight',
  'PixelBarnChampion',
  'SandCatExplorer',
  'EmeraldWingHero',
  'CoralCoastCaptain',
];

export function generateFunUsername(): string {
  const prefix = SAMPLE_PREFIXES[Math.floor(Math.random() * SAMPLE_PREFIXES.length)];
  const numLen = 3 + Math.floor(Math.random() * 5); // 3..7 digits
  let digits = '';
  for (let i = 0; i < numLen; i++) {
    digits += String(Math.floor(Math.random() * 10));
  }
  return `${prefix}${digits}`;
}

export function isValidNameStyle(val: unknown): val is ProfileNameStyle {
  return typeof val === 'string' && PROFILE_NAME_STYLES.some(s => s.id === val);
}

export function isValidFrameStyle(val: unknown): val is ProfileFrameStyle {
  return typeof val === 'string' && PROFILE_FRAME_STYLES.some(s => s.id === val);
}

export function isValidBannerTheme(val: unknown): val is ProfileBannerTheme {
  return typeof val === 'string' && PROFILE_BANNER_THEMES.some(s => s.id === val);
}

export function sanitizeProfileAvatarPixels(val: unknown): string {
  if (typeof val !== 'string') return '';
  if (val === '') return '';
  if (val.length !== PROFILE_PIXEL_COUNT * 2 || !/^[0-9]{512}$/.test(val)) return '';
  return decodePixelGrid(val).some(n => n > 0) ? encodePixelGrid(decodePixelGrid(val)) : '';
}

export function sanitizeProfileCustomization(raw: Partial<UserProfileCustomization> | null | undefined): UserProfileCustomization {
  const safeName = typeof raw?.displayName === 'string'
    ? raw.displayName.trim().slice(0, PROFILE_USERNAME_MAX_LENGTH)
    : '';
  const safeTitle = typeof raw?.profileTitle === 'string' && raw.profileTitle.trim().length > 0
    ? raw.profileTitle.trim().slice(0, PROFILE_TITLE_MAX_LENGTH)
    : DEFAULT_PROFILE_CUSTOMIZATION.profileTitle;
  const safeBio = typeof raw?.profileBio === 'string'
    ? raw.profileBio.trim().slice(0, PROFILE_BIO_MAX_LENGTH)
    : '';

  return {
    displayName: safeName,
    profileAvatarPixels: sanitizeProfileAvatarPixels(raw?.profileAvatarPixels),
    profileNameStyle: isValidNameStyle(raw?.profileNameStyle) ? raw.profileNameStyle : DEFAULT_PROFILE_CUSTOMIZATION.profileNameStyle,
    profileFrameStyle: isValidFrameStyle(raw?.profileFrameStyle) ? raw.profileFrameStyle : DEFAULT_PROFILE_CUSTOMIZATION.profileFrameStyle,
    profileTitle: safeTitle,
    profileBio: safeBio,
    profileBannerTheme: isValidBannerTheme(raw?.profileBannerTheme) ? raw.profileBannerTheme : DEFAULT_PROFILE_CUSTOMIZATION.profileBannerTheme,
  };
}

export function getNameStyleMeta(style?: ProfileNameStyle) {
  return PROFILE_NAME_STYLES.find(s => s.id === style) || PROFILE_NAME_STYLES[0];
}

export function getFrameStyleMeta(style?: ProfileFrameStyle) {
  return PROFILE_FRAME_STYLES.find(s => s.id === style) || PROFILE_FRAME_STYLES[0];
}

export function getBannerThemeMeta(theme?: ProfileBannerTheme) {
  return PROFILE_BANNER_THEMES.find(s => s.id === theme) || PROFILE_BANNER_THEMES[0];
}

/**
 * Compact 3x5 pixel bitmap font for stamping crisp pixel letters directly onto the 16x16 canvas!
 */
const PIXEL_FONT_3X5: Record<string, string[]> = {
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['110', '101', '101', '101', '101'],
  O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'],
  Q: ['010', '101', '101', '111', '011'],
  R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['110', '001', '010', '100', '111'],
  '3': ['110', '001', '010', '001', '110'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '110', '001', '110'],
  '6': ['011', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '110'],
  '!': ['010', '010', '010', '000', '010'],
  '?': ['110', '001', '010', '000', '010'],
  '.': ['000', '000', '000', '000', '010'],
  '-': ['000', '000', '111', '000', '000'],
};

/**
 * Stamps up to 4 short pixel letters centered onto a copy of the 16x16 grid in the selected color index.
 */
export function stampPixelTextOnGrid(baseGrid: number[], rawText: string, colorIndex: number, startRow: number = 5): number[] {
  const next = [...baseGrid];
  const chars = rawText
    .toUpperCase()
    .split('')
    .filter(ch => ch === ' ' || Boolean(PIXEL_FONT_3X5[ch]))
    .slice(0, 4);
  if (chars.length === 0) return next;

  const glyphWidths = chars.map(ch => (ch === ' ' ? 2 : 3));
  const totalWidth = glyphWidths.reduce((sum, w) => sum + w, 0) + Math.max(0, chars.length - 1);
  let cursorX = Math.max(0, Math.floor((PROFILE_PIXEL_SIZE - totalWidth) / 2));

  chars.forEach((ch, idx) => {
    const bitmap = PIXEL_FONT_3X5[ch];
    if (bitmap) {
      for (let r = 0; r < 5; r++) {
        const y = startRow + r;
        if (y < 0 || y >= PROFILE_PIXEL_SIZE) continue;
        for (let c = 0; c < 3; c++) {
          const x = cursorX + c;
          if (x < 0 || x >= PROFILE_PIXEL_SIZE) continue;
          if (bitmap[r][c] === '1') {
            next[y * PROFILE_PIXEL_SIZE + x] = colorIndex;
          }
        }
      }
    }
    cursorX += glyphWidths[idx] + 1;
  });

  return next;
}

function parseTemplate(rows: string[], legend: Record<string, number>): number[] {
  const grid = createEmptyPixelGrid();
  for (let y = 0; y < PROFILE_PIXEL_SIZE; y++) {
    const line = rows[y] || '';
    for (let x = 0; x < PROFILE_PIXEL_SIZE; x++) {
      const ch = line[x] || '.';
      grid[y * PROFILE_PIXEL_SIZE + x] = legend[ch] || 0;
    }
  }
  return grid;
}

export interface PixelStarterTemplate {
  id: string;
  label: string;
  grid: number[];
}

export const PIXEL_STARTER_TEMPLATES: PixelStarterTemplate[] = [
  {
    id: 'chick',
    label: 'Chick',
    grid: parseTemplate(
      [
        '................',
        '......RRR.......',
        '.....RRRRR......',
        '....KYYYYYK.....',
        '...KYYYYYYYK....',
        '..KYYYYYYYYYK...',
        '..KYYKYYYKYYK...',
        '..KYYYYOYYYYK...',
        '..KYYYOOOYYYK...',
        '...KYYYYYYYK....',
        '..KWWYYYYYWWK...',
        '..KYYYYYYYYYK...',
        '...KYYYYYYYK....',
        '....KK...KK.....',
        '...OO.....OO....',
        '................',
      ],
      { K: 1, R: 15, Y: 37, O: 26, W: 39 }
    ),
  },
  {
    id: 'crown',
    label: 'Crown',
    grid: parseTemplate(
      [
        '................',
        '.......K........',
        '..K...KYK...K...',
        '.KAK..KYK..KAK..',
        '.KYK.KYYYK.KYK..',
        '.KYYKYYYYYKYYK..',
        '.KYYYYYYYYYYYK..',
        '.KYYRYYBYYRYYK..',
        '.KYYYYYYYYYYYK..',
        '.KGGGGGGGGGGGK..',
        '.KYYYYYYYYYYYK..',
        '.KKKKKKKKKKKKK..',
        '................',
        '................',
        '................',
        '................',
      ],
      { K: 1, Y: 37, G: 35, A: 38, R: 15, B: 69 }
    ),
  },
  {
    id: 'heart',
    label: 'Heart',
    grid: parseTemplate(
      [
        '................',
        '................',
        '...KKK...KKK....',
        '..KRRRK.KRRRK...',
        '.KRWWRRKRBRRRK..',
        '.KRWRRRRRRRRRK..',
        '.KRRRRRRRRRRRK..',
        '.KRRRRRRRRRRRK..',
        '..KRRRRRRRRRK...',
        '...KRRRRRRRK....',
        '....KRRRRRK.....',
        '.....KRRRK......',
        '......KRK.......',
        '.......K........',
        '................',
        '................',
      ],
      { K: 1, R: 15, W: 18, B: 19 }
    ),
  },
  {
    id: 'star',
    label: 'Star',
    grid: parseTemplate(
      [
        '................',
        '.......K........',
        '......KYK.......',
        '......KYK.......',
        '.....KYYYK......',
        '.KKKKYYYYYKKKK..',
        '..KYYYYYYYYYK...',
        '...KYYYWYYYK....',
        '....KYYYYYK.....',
        '....KYYYYYK.....',
        '...KYYYKYYYK....',
        '..KYYYK.KYYYK...',
        '..KKK.....KKK...',
        '................',
        '................',
        '................',
      ],
      { K: 1, Y: 37, W: 39 }
    ),
  },
  {
    id: 'cactus',
    label: 'Cactus',
    grid: parseTemplate(
      [
        '................',
        '......PPP.......',
        '......KGGK......',
        '.....KGLGGK.....',
        '..KK.KGLGGK.KK..',
        '.KGGKKGLGGKKGGK.',
        '.KGLGKGLGGKGLGK.',
        '.KGLGKGLGGKGLGK.',
        '..KKGKGLGGKGKK..',
        '....KKGLGGKK....',
        '.....KGLGGK.....',
        '.....KGLGGK.....',
        '.....KGLGGK.....',
        '....KGGGGGGK....',
        '...DDDDDDDDDD...',
        '................',
      ],
      { K: 1, G: 45, L: 47, P: 79, D: 86 }
    ),
  },
];
