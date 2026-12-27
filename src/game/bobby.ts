import { BobbyEarningsState, BobbyPelletType } from './types';

export const BOBBY_RESTOCK_MS = 2 * 60 * 60 * 1000; // 2 hours

export interface BobbyPelletSpec {
  id: BobbyPelletType;
  name: string;
  shortName: string;
  cost: number;
  minReward: number;
  maxReward: number;
  maxStock: number;
  eatDurationMs: number;
  bagPrimary: string;
  bagSecondary: string;
  bagLabel: string;
  accentHex: string;
  pelletColors: string[];
  badgeText: string;
}

export const BOBBY_PELLET_LIST: BobbyPelletSpec[] = [
  {
    id: 'regular',
    name: 'Regular Pellets',
    shortName: 'REGULAR',
    cost: 10,
    minReward: 1,
    maxReward: 10,
    maxStock: 5,
    eatDurationMs: 1800,
    bagPrimary: '#d97706',
    bagSecondary: '#92400e',
    bagLabel: '#fef3c7',
    accentHex: '#f59e0b',
    pelletColors: ['#d97706', '#b45309', '#f59e0b', '#fcd34d'],
    badgeText: 'COMMON',
  },
  {
    id: 'exotic',
    name: 'Exotic Pellets',
    shortName: 'EXOTIC',
    cost: 20,
    minReward: 10,
    maxReward: 20,
    maxStock: 3,
    eatDurationMs: 2200,
    bagPrimary: '#0891b2',
    bagSecondary: '#a21caf',
    bagLabel: '#cffafe',
    accentHex: '#22d3ee',
    pelletColors: ['#22d3ee', '#e879f9', '#14b8a6', '#f472b6'],
    badgeText: 'EXOTIC',
  },
  {
    id: 'enchanting',
    name: 'Enchanting Pellets',
    shortName: 'ENCHANTING',
    cost: 1400,
    minReward: 100,
    maxReward: 1000,
    maxStock: 2,
    eatDurationMs: 2900,
    bagPrimary: '#6d28d9',
    bagSecondary: '#0284c7',
    bagLabel: '#fef08a',
    accentHex: '#c084fc',
    pelletColors: ['#c084fc', '#38bdf8', '#fde047', '#f472b6', '#4ade80'],
    badgeText: 'RARE',
  },
];

export const BOBBY_PELLET_MAP: Record<BobbyPelletType, BobbyPelletSpec> = {
  regular: BOBBY_PELLET_LIST[0],
  exotic: BOBBY_PELLET_LIST[1],
  enchanting: BOBBY_PELLET_LIST[2],
};

function randInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function rollBobbyStock(isInitial = false): Record<BobbyPelletType, number> {
  if (isInitial) {
    // First visit: full starter regular & exotic stock + rare enchanting roll
    const enchRoll = Math.random();
    return {
      regular: 5,
      exotic: 3,
      enchanting: enchRoll < 0.08 ? 2 : enchRoll < 0.30 ? 1 : 0,
    };
  }
  // Restock every 2 hours: sometimes up to 5 regular, up to 3 exotic, rare 1 or 2 enchanting
  const regRoll = Math.random();
  const regular = regRoll < 0.55 ? 5 : regRoll < 0.85 ? randInt(3, 4) : randInt(2, 4);
  const exoRoll = Math.random();
  const exotic = exoRoll < 0.45 ? 3 : exoRoll < 0.8 ? randInt(1, 2) : 0;
  const enchRoll = Math.random();
  const enchanting = enchRoll < 0.08 ? 2 : enchRoll < 0.25 ? 1 : 0;
  return { regular, exotic, enchanting };
}

export function createInitialBobbyState(now: number = Date.now()): BobbyEarningsState {
  return {
    stock: rollBobbyStock(true),
    owned: { regular: 0, exotic: 0, enchanting: 0 },
    nextRestockAt: now + BOBBY_RESTOCK_MS,
    totalFed: 0,
    totalEarned: 0,
  };
}

export function sanitizeBobbyState(
  raw: unknown,
  now: number = Date.now()
): BobbyEarningsState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createInitialBobbyState(now);
  }
  const obj = raw as Record<string, unknown>;
  const rawStock = (obj.stock && typeof obj.stock === 'object' ? obj.stock : {}) as Record<string, unknown>;
  const rawOwned = (obj.owned && typeof obj.owned === 'object' ? obj.owned : {}) as Record<string, unknown>;
  const clampInt = (v: unknown, max: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0;

  const stock: Record<BobbyPelletType, number> = {
    regular: clampInt(rawStock.regular, 5),
    exotic: clampInt(rawStock.exotic, 3),
    enchanting: clampInt(rawStock.enchanting, 2),
  };
  const owned: Record<BobbyPelletType, number> = {
    regular: clampInt(rawOwned.regular, 9999),
    exotic: clampInt(rawOwned.exotic, 9999),
    enchanting: clampInt(rawOwned.enchanting, 9999),
  };
  const nextRestockAt =
    typeof obj.nextRestockAt === 'number' && Number.isFinite(obj.nextRestockAt) && obj.nextRestockAt > 0
      ? obj.nextRestockAt
      : now + BOBBY_RESTOCK_MS;

  const state: BobbyEarningsState = {
    stock,
    owned,
    nextRestockAt,
    totalFed: clampInt(obj.totalFed, 9999999),
    totalEarned: clampInt(obj.totalEarned, 999999999),
  };
  return refreshBobbyRestock(state, now).state;
}

export function refreshBobbyRestock(
  state: BobbyEarningsState,
  now: number = Date.now()
): { state: BobbyEarningsState; restocked: boolean } {
  if (now < state.nextRestockAt) {
    return { state, restocked: false };
  }
  return {
    state: {
      ...state,
      stock: rollBobbyStock(false),
      nextRestockAt: now + BOBBY_RESTOCK_MS,
    },
    restocked: true,
  };
}

export function rollPelletReward(type: BobbyPelletType): number {
  const spec = BOBBY_PELLET_MAP[type];
  return randInt(spec.minReward, spec.maxReward);
}

export function formatRestockCountdown(nextRestockAt: number, now: number): string {
  const remSec = Math.max(0, Math.ceil((nextRestockAt - now) / 1000));
  const hours = Math.floor(remSec / 3600);
  const mins = Math.floor((remSec % 3600) / 60);
  const secs = remSec % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const BOBBY_LINES = {
  welcome: [
    'Oh... it’s you. Got pellets?',
    'Pull up a chair. Feed the boss.',
    'My bowl is painfully empty, pal.',
    'Bobby’s Earnings Diner is open. Barely.',
  ],
  idle: [
    'I’m not fat. I’m coin-dense.',
    'Drag a bag to my bowl already.',
    'Restock’s every 2 hours. Watch closely.',
    'Enchanting pellets? Now THOSE sparkle.',
    'Don’t stare at my feet. Feed me.',
  ],
  hoverRegular: [
    'Classic crunchy stuff. Pour it in!',
    'Regular pellets? I’ll take it.',
  ],
  hoverExotic: [
    'Ooh, fancy colors. Pour ’em!',
    'Exotic crunch! My favorite smell.',
  ],
  hoverEnchanting: [
    'WHOA... IS THAT ENCHANTING?! POUR IT!',
    'My sleepy eyes just woke up!!',
  ],
  eatingRegular: [
    'Nom nom... not bad.',
    'Crunch, crunch... steady coins.',
  ],
  eatingExotic: [
    'Chomp! Tastes like rainbow profit!',
    'Mmm... exotic zing!',
  ],
  eatingEnchanting: [
    'GLITTERY DELICIOUSNESS!! CHOMP CHOMP!',
    'MY FEATHERS ARE VIBRATING!!',
  ],
  paidRegular: (coins: number) => [
    `Burp. Here’s +${coins} coins.`,
    `Not bad. Take +${coins} pellet coins!`,
    `+${coins} coins for the service!`,
  ],
  paidExotic: (coins: number) => [
    `Solid crunch! +${coins} coins!`,
    `Ooh, exotic payout: +${coins} coins!`,
  ],
  paidEnchanting: (coins: number) => [
    `JACKPOT SNACK!! +${coins} COINS!!`,
    `PURE MAGIC!! TAKE +${coins} COINS!!`,
    `WHOA! +${coins} COINS! WORTH EVERY BITE!`,
  ],
  buy: [
    'Good call. Now drag it to my bowl!',
    'Bag secured! Pour it over here.',
    'Snappy purchase. Feed me!',
  ],
  buyAll: [
    'WHOA, clearing the shelf? Respect!',
    'All of ’em?! My stomach approves.',
  ],
  busy: [
    'Hold on, I’m still chewing!',
    'One bowl at a time, turbo.',
  ],
  noStock: [
    'Shelf’s dry. Wait for the 2-hour restock!',
    'Out of stock! Check back soon.',
  ],
  noCoins: [
    'Not enough pellet coins, broke bird!',
    'Come back with heavier pockets!',
  ],
  restocked: [
    'Fresh pellets just dropped!!',
    'DING! Restock arrived!',
  ],
  leaving: [
    'Sold out! I’m outta this chair—see ya in 2 hours!',
    'No pellets left? Catch me napping out back!',
    'Empty shelves, empty belly. Be right back!',
    'Restock time! Call me in 2 hours, pal.',
  ],
  returning: [
    'I’m back!! Missed this chair. Got coins?',
    'Two hours up! Fresh pellets on the menu!',
    'Waddle waddle—Bobby has returned!',
    'Alright, I’m back in my seat. Feed me!',
  ],
};

export function pickBobbyLine(lines: string[]): string {
  return lines[Math.floor(Math.random() * lines.length)] || lines[0] || '';
}
