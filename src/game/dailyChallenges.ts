import { DailyChallengeMetric, DailyChallengesSave } from './types';

export interface DailyChallengeTemplate {
  id: string;
  title: string;
  description: string;
  metric: DailyChallengeMetric;
  target: number;
  rewardCoins: number;
  icon: string;
  slotGroup: 'gather' | 'combat' | 'stages';
}

export interface DailyChallengeItem {
  id: string;
  title: string;
  description: string;
  metric: DailyChallengeMetric;
  target: number;
  current: number;
  rewardCoins: number;
  icon: string;
  completed: boolean;
  claimed: boolean;
}

export interface DailyChallengesSummary {
  dateKey: string;
  challenges: DailyChallengeItem[];
  completedCount: number;
  claimedCount: number;
  unclaimedCount: number;
  allCompleted: boolean;
  bonusClaimed: boolean;
  canClaimAllBonus: boolean;
  allBonusCoins: number;
}

export const DAILY_ALL_CLEAR_BONUS_COINS = 150;

export const DAILY_CHALLENGE_POOL: DailyChallengeTemplate[] = [
  // Slot 1: Coin & Treasure Gathering
  {
    id: 'daily_coins_20',
    title: 'Pellet Collector',
    description: 'Collect 20 Pellet Coins today',
    metric: 'coins_collected',
    target: 20,
    rewardCoins: 75,
    icon: 'money',
    slotGroup: 'gather',
  },
  {
    id: 'daily_coins_45',
    title: 'Golden Haul',
    description: 'Collect 45 Pellet Coins today',
    metric: 'coins_collected',
    target: 45,
    rewardCoins: 125,
    icon: 'money',
    slotGroup: 'gather',
  },
  {
    id: 'daily_chests_2',
    title: 'Treasure Seeker',
    description: 'Open 2 chests or dig spots today',
    metric: 'chests_opened',
    target: 2,
    rewardCoins: 95,
    icon: 'trophy',
    slotGroup: 'gather',
  },

  // Slot 2: Combat & Defense
  {
    id: 'daily_enemies_3',
    title: 'Trail Hunter',
    description: 'Defeat 3 enemies today',
    metric: 'enemies_defeated',
    target: 3,
    rewardCoins: 80,
    icon: 'sword',
    slotGroup: 'combat',
  },
  {
    id: 'daily_enemies_7',
    title: 'Predator Brawler',
    description: 'Defeat 7 enemies today',
    metric: 'enemies_defeated',
    target: 7,
    rewardCoins: 140,
    icon: 'wolf',
    slotGroup: 'combat',
  },
  {
    id: 'daily_deflect_2',
    title: 'Shield Guardian',
    description: 'Deflect 2 attacks or projectiles today',
    metric: 'projectiles_deflected',
    target: 2,
    rewardCoins: 100,
    icon: 'shield',
    slotGroup: 'combat',
  },

  // Slot 3: Stage Progression & Skill
  {
    id: 'daily_stages_2',
    title: 'Stage Sprinter',
    description: 'Clear 2 stages today',
    metric: 'levels_cleared',
    target: 2,
    rewardCoins: 90,
    icon: 'chick',
    slotGroup: 'stages',
  },
  {
    id: 'daily_stages_4',
    title: 'World Traveler',
    description: 'Clear 4 stages today',
    metric: 'levels_cleared',
    target: 4,
    rewardCoins: 150,
    icon: 'crown',
    slotGroup: 'stages',
  },
  {
    id: 'daily_flawless_1',
    title: 'Flawless Feathers',
    description: 'Clear 1 stage without taking damage today',
    metric: 'flawless_clears',
    target: 1,
    rewardCoins: 110,
    icon: 'sparkles',
    slotGroup: 'stages',
  },
];

export function getTodayDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTimeUntilDailyReset(now: Date = new Date()): string {
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((nextMidnight.getTime() - now.getTime()) / 1000));
  const hours = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${String(mins).padStart(2, '0')}m`;
  }
  const secs = diffSec % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

function hashDateKey(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

export function getDailyTemplatesForDate(dateKey: string): DailyChallengeTemplate[] {
  const seed = hashDateKey(dateKey);
  const gatherPool = DAILY_CHALLENGE_POOL.filter(c => c.slotGroup === 'gather');
  const combatPool = DAILY_CHALLENGE_POOL.filter(c => c.slotGroup === 'combat');
  const stagesPool = DAILY_CHALLENGE_POOL.filter(c => c.slotGroup === 'stages');

  return [
    gatherPool[seed % gatherPool.length],
    combatPool[Math.floor(seed / 7) % combatPool.length],
    stagesPool[Math.floor(seed / 31) % stagesPool.length],
  ];
}

export function createEmptyDailyChallengesSave(dateKey: string = getTodayDateKey()): DailyChallengesSave {
  return {
    dateKey,
    progress: {},
    claimedIds: [],
    bonusClaimed: false,
  };
}

export function normalizeDailyChallengesSave(
  saved?: DailyChallengesSave,
  now: Date = new Date()
): DailyChallengesSave {
  const today = getTodayDateKey(now);
  if (!saved || saved.dateKey !== today) {
    return createEmptyDailyChallengesSave(today);
  }
  const rawProgress = saved.progress && typeof saved.progress === 'object' ? saved.progress : {};
  const cleanProgress: Partial<Record<DailyChallengeMetric, number>> = {};
  const validMetrics: DailyChallengeMetric[] = [
    'coins_collected',
    'enemies_defeated',
    'levels_cleared',
    'flawless_clears',
    'chests_opened',
    'projectiles_deflected',
  ];
  for (const metric of validMetrics) {
    const val = rawProgress[metric];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      cleanProgress[metric] = Math.floor(val);
    }
  }
  const claimedIds = Array.isArray(saved.claimedIds)
    ? Array.from(new Set(saved.claimedIds.filter((id): id is string => typeof id === 'string')))
    : [];
  return {
    dateKey: today,
    progress: cleanProgress,
    claimedIds,
    bonusClaimed: Boolean(saved.bonusClaimed),
  };
}

export function incrementDailyChallengeProgress(
  saved: DailyChallengesSave | undefined,
  metric: DailyChallengeMetric,
  amount = 1,
  now: Date = new Date()
): DailyChallengesSave {
  const normalized = normalizeDailyChallengesSave(saved, now);
  if (!Number.isFinite(amount) || amount <= 0) return normalized;
  const current = normalized.progress[metric] || 0;
  return {
    ...normalized,
    progress: {
      ...normalized.progress,
      [metric]: current + Math.floor(amount),
    },
  };
}

export function getDailyChallengesWithStatus(
  saved?: DailyChallengesSave,
  now: Date = new Date()
): DailyChallengesSummary {
  const normalized = normalizeDailyChallengesSave(saved, now);
  const templates = getDailyTemplatesForDate(normalized.dateKey);
  const claimedSet = new Set(normalized.claimedIds);

  const challenges: DailyChallengeItem[] = templates.map(tpl => {
    const rawVal = normalized.progress[tpl.metric] || 0;
    const current = Math.min(tpl.target, Math.max(0, Math.floor(rawVal)));
    const completed = current >= tpl.target;
    const claimed = claimedSet.has(tpl.id);
    return {
      id: tpl.id,
      title: tpl.title,
      description: tpl.description,
      metric: tpl.metric,
      target: tpl.target,
      current,
      rewardCoins: tpl.rewardCoins,
      icon: tpl.icon,
      completed,
      claimed,
    };
  });

  const completedCount = challenges.filter(c => c.completed).length;
  const claimedCount = challenges.filter(c => c.claimed).length;
  const allCompleted = completedCount === challenges.length;
  const bonusClaimed = Boolean(normalized.bonusClaimed);
  const canClaimAllBonus = allCompleted && !bonusClaimed;
  const unclaimedCount =
    challenges.filter(c => c.completed && !c.claimed).length + (canClaimAllBonus ? 1 : 0);

  return {
    dateKey: normalized.dateKey,
    challenges,
    completedCount,
    claimedCount,
    unclaimedCount,
    allCompleted,
    bonusClaimed,
    canClaimAllBonus,
    allBonusCoins: DAILY_ALL_CLEAR_BONUS_COINS,
  };
}

export const DAILY_CHALLENGE_IDS: string[] = DAILY_CHALLENGE_POOL.map(c => c.id);

export function recordCompletedDailyChallenges(
  dailyChallenges: DailyChallengesSave | undefined,
  prevCounts?: Record<string, number>,
  prevDates?: Record<string, string>
): {
  changed: boolean;
  counts: Record<string, number>;
  dates: Record<string, string>;
} {
  const counts = prevCounts || {};
  const dates = prevDates || {};
  if (!dailyChallenges) {
    return { changed: false, counts, dates };
  }
  const summary = getDailyChallengesWithStatus(dailyChallenges);
  let nextCounts: Record<string, number> | null = null;
  let nextDates: Record<string, string> | null = null;
  for (const ch of summary.challenges) {
    if (ch.completed && dates[ch.id] !== summary.dateKey) {
      if (!nextCounts) nextCounts = { ...counts };
      if (!nextDates) nextDates = { ...dates };
      nextCounts[ch.id] = (nextCounts[ch.id] || 0) + 1;
      nextDates[ch.id] = summary.dateKey;
    }
  }
  if (!nextCounts || !nextDates) {
    return { changed: false, counts, dates };
  }
  return { changed: true, counts: nextCounts, dates: nextDates };
}
