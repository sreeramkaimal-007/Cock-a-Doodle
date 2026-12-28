import { SaveData, ArmorType, CombArmorType, SwordType, ChickenGender } from './types';
import { CHICKEN_SKINS } from './skins';
import { normalizeDailyChallengesSave } from './dailyChallenges';
import { isValidCombArmor, UNLOCKABLE_COMB_ARMORS } from './combArmor';
import { DEFAULT_PROFILE_CUSTOMIZATION, sanitizeProfileCustomization } from './profile';
import { VALID_BADGE_IDS } from './quests';
import { createInitialBobbyState, sanitizeBobbyState } from './bobby';

const SAVE_KEY = 'chick_jumpers_save_v1';

const DEFAULT_SAVE: SaveData = {
  unlockedLevel: 1,
  totalCoins: 0,
  armor: 'none',
  comb_armor: 'none',
  sword: 'none',
  gender: 'rooster',
  hasSeenIntro: false,
  hasCompletedGame: false,
  hasFinishedEntireGame: false,
  hasDefeatedFarmerBoss: false,
  levelCoinsCollected: {},
  soundEnabled: true,
  musicEnabled: true,
  sfxVolume: 1,
  musicVolume: 1,
  hasVisitedShop: false,
  hasSeenSamLevel1Joke: false,
  hasClaimedBossReward: false,
  hasClaimedReptilianReward: false,
  shopClosedUntil: Date.now() + 2 * 60 * 60 * 1000, // Closed for at least 2 hours as requested
  selectedSkin: 'classic',
  unlockedSkins: ['classic'],
  difficulty: 'normal',
  collectedCoinIds: [],
  activatedCheckpointIds: [],
  openedChestIds: [],
  defeatedWorldEnemyIds: [],
  discoveredWorlds: [],
  encounteredEnemies: [],
  enemyDefeatCounts: {},
  bestiarySoundsPlayed: [],
  unlockedEmotes: ['squawk'],
  emoteUseCounts: {},
  deathCausesEncountered: [],
  dailyQuestCompletionCounts: {},
  dailyQuestCompletedDates: {},
  gamePlayCount: 0,
  pressedClosedShop: false,
  lightningStrikeCount: 0,
  uncoveredOldGame: false,
  bobbyState: createInitialBobbyState(),
  hasBrush: false,
  hasAxe: false,
  hasSampler: false,
  discoveredSamples: [],
  sampleInventory: {},
  samplesSoldCount: 0,
  unlockedArmors: [],
  unlockedCombArmors: ['copper_crest'],
  unlockedSwords: [],
  ...DEFAULT_PROFILE_CUSTOMIZATION,
};

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw);
    const validSkins: string[] = CHICKEN_SKINS.map(s => s.id);
    const selectedSkin = validSkins.includes(parsed.selectedSkin) ? parsed.selectedSkin : 'classic';
    const unlockedSkins = Array.isArray(parsed.unlockedSkins) 
      ? Array.from(new Set(['classic', ...parsed.unlockedSkins.filter((s: string) => validSkins.includes(s))]))
      : ['classic'];

    const validDiff = ['easy', 'normal', 'hard'].includes(parsed.difficulty) ? parsed.difficulty : 'normal';

    const rawUnlocked = typeof parsed.unlockedLevel === 'number' ? Math.max(1, Math.min(60, parsed.unlockedLevel)) : 1;
    let effectiveUnlocked = parsed.hasCompletedGame ? Math.max(31, rawUnlocked) : rawUnlocked;
    if (parsed.hasFinishedEntireGame || parsed.hasDefeatedFarmerBoss) {
      effectiveUnlocked = Math.max(46, effectiveUnlocked);
    }

    const parsedSword: SwordType = parsed.sword === 'netherite' || parsed.sword === 'iron' ? 'iron' : 'none';
    const parsedUnlockedSwords: SwordType[] =
      parsedSword === 'iron' ||
      (Array.isArray(parsed.unlockedSwords) &&
        (parsed.unlockedSwords.includes('iron') || parsed.unlockedSwords.includes('netherite')))
        ? ['iron']
        : [];

    const parsedCombArmor: CombArmorType = isValidCombArmor(parsed.comb_armor) ? parsed.comb_armor : 'none';
    const parsedUnlockedCombArmors: CombArmorType[] = Array.isArray(parsed.unlockedCombArmors)
      ? Array.from(
          new Set([
            'copper_crest',
            ...parsed.unlockedCombArmors.filter(
              (c: unknown) => typeof c === 'string' && UNLOCKABLE_COMB_ARMORS.includes(c as Exclude<CombArmorType, 'none'>)
            ),
          ])
        ) as CombArmorType[]
      : ['copper_crest'];
    if (parsedCombArmor !== 'none' && !parsedUnlockedCombArmors.includes(parsedCombArmor)) {
      parsedUnlockedCombArmors.push(parsedCombArmor);
    }

    return {
      unlockedLevel: effectiveUnlocked,
      totalCoins: typeof parsed.totalCoins === 'number' ? parsed.totalCoins : 0,
      armor: 'none' as ArmorType,
      comb_armor: parsedCombArmor,
      sword: parsedSword,
      preBossSword: 'none' as SwordType,
      gender: (parsed.gender === 'hen' ? 'hen' : 'rooster') as ChickenGender,
      hasSeenIntro: Boolean(parsed.hasSeenIntro),
      hasCompletedGame: Boolean(parsed.hasCompletedGame),
      hasFinishedEntireGame: Boolean(parsed.hasFinishedEntireGame),
      hasDefeatedFarmerBoss: parsed.hasDefeatedFarmerBoss !== undefined
        ? Boolean(parsed.hasDefeatedFarmerBoss)
        : Boolean((parsed.enemyDefeatCounts?.farmer || 0) > 0 && effectiveUnlocked >= 20),
      levelCoinsCollected: parsed.levelCoinsCollected && typeof parsed.levelCoinsCollected === 'object' ? parsed.levelCoinsCollected : {},
      soundEnabled: parsed.soundEnabled !== undefined ? Boolean(parsed.soundEnabled) : true,
      musicEnabled: parsed.musicEnabled !== undefined ? Boolean(parsed.musicEnabled) : true,
      sfxVolume:
        typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)
          ? Math.max(0, Math.min(1, parsed.sfxVolume))
          : 1,
      musicVolume:
        typeof parsed.musicVolume === 'number' && Number.isFinite(parsed.musicVolume)
          ? Math.max(0, Math.min(1, parsed.musicVolume))
          : 1,
      claimedQuests: parsed.claimedQuests && typeof parsed.claimedQuests === 'object' ? parsed.claimedQuests : {},
      unlockedBadges: Array.isArray(parsed.unlockedBadges)
        ? Array.from(new Set(parsed.unlockedBadges.filter((b: unknown): b is string => typeof b === 'string' && VALID_BADGE_IDS.has(b))))
        : [],
      dailyChallenges: normalizeDailyChallengesSave(parsed.dailyChallenges),
      stats: parsed.stats && typeof parsed.stats === 'object' ? {
        ...parsed.stats,
        deaths: typeof parsed.stats.deaths === 'number' && Number.isFinite(parsed.stats.deaths)
          ? Math.max(0, Math.floor(parsed.stats.deaths))
          : 0,
      } : {
        enemiesDefeated: 0,
        deaths: 0,
        trapsTriggered: 0,
        projectilesDeflected: 0,
        levelsClearedWithoutDamage: 0,
        visitedCoopEvolved: false,
        shopPurchases: 0
      },
      hasVisitedShop: Boolean(parsed.hasVisitedShop),
      hasSeenSamLevel1Joke: Boolean(parsed.hasSeenSamLevel1Joke),
      hasClaimedBossReward: Boolean(parsed.hasClaimedBossReward),
      hasClaimedReptilianReward: Boolean(parsed.hasClaimedReptilianReward),
      shopClosedUntil: typeof parsed.shopClosedUntil === 'number' ? parsed.shopClosedUntil : Date.now() + 2 * 60 * 60 * 1000,
      selectedSkin: selectedSkin as any,
      unlockedSkins: unlockedSkins as any,
      difficulty: validDiff as any,
      collectedCoinIds: Array.isArray(parsed.collectedCoinIds) ? parsed.collectedCoinIds : [],
      activatedCheckpointIds: Array.isArray(parsed.activatedCheckpointIds) ? parsed.activatedCheckpointIds : [],
      openedChestIds: Array.isArray(parsed.openedChestIds) ? parsed.openedChestIds : [],
      defeatedWorldEnemyIds: Array.isArray(parsed.defeatedWorldEnemyIds) ? parsed.defeatedWorldEnemyIds.filter((id: unknown) => typeof id === 'string') : [],
      discoveredWorlds: Array.isArray(parsed.discoveredWorlds)
        ? Array.from(new Set(parsed.discoveredWorlds.filter((w: unknown): w is number => typeof w === 'number' && Number.isInteger(w) && w >= 1 && w <= 10)))
        : [],
      encounteredEnemies: Array.isArray(parsed.encounteredEnemies) ? parsed.encounteredEnemies.filter((id: unknown) => typeof id === 'string') : [],
      enemyDefeatCounts: parsed.enemyDefeatCounts && typeof parsed.enemyDefeatCounts === 'object' ? parsed.enemyDefeatCounts : {},
      bestiarySoundsPlayed: Array.isArray(parsed.bestiarySoundsPlayed)
        ? Array.from(new Set(parsed.bestiarySoundsPlayed.filter((s: unknown): s is string => typeof s === 'string' && s.length > 0 && s.length <= 64)))
        : [],
      unlockedEmotes: Array.isArray(parsed.unlockedEmotes)
        ? Array.from(new Set(['squawk', ...parsed.unlockedEmotes.filter((id: unknown) => typeof id === 'string')])) as SaveData['unlockedEmotes']
        : ['squawk'],
      emoteUseCounts:
        parsed.emoteUseCounts && typeof parsed.emoteUseCounts === 'object' && !Array.isArray(parsed.emoteUseCounts)
          ? Object.fromEntries(
              Object.entries(parsed.emoteUseCounts)
                .filter(([k, v]) => typeof k === 'string' && typeof v === 'number' && Number.isFinite(v) && v > 0)
                .map(([k, v]) => [k, Math.min(999999, Math.floor(v as number))])
            )
          : {},
      deathCausesEncountered: Array.isArray(parsed.deathCausesEncountered)
        ? Array.from(new Set(parsed.deathCausesEncountered.filter((c: unknown): c is string => typeof c === 'string' && c.length > 0 && c.length <= 40))) as SaveData['deathCausesEncountered']
        : [],
      dailyQuestCompletionCounts:
        parsed.dailyQuestCompletionCounts && typeof parsed.dailyQuestCompletionCounts === 'object' && !Array.isArray(parsed.dailyQuestCompletionCounts)
          ? Object.fromEntries(
              Object.entries(parsed.dailyQuestCompletionCounts)
                .filter(([k, v]) => typeof k === 'string' && typeof v === 'number' && Number.isFinite(v) && v > 0)
                .map(([k, v]) => [k, Math.min(999999, Math.floor(v as number))])
            )
          : {},
      dailyQuestCompletedDates:
        parsed.dailyQuestCompletedDates && typeof parsed.dailyQuestCompletedDates === 'object' && !Array.isArray(parsed.dailyQuestCompletedDates)
          ? Object.fromEntries(
              Object.entries(parsed.dailyQuestCompletedDates)
                .filter((entry): entry is [string, string] => typeof entry[0] === 'string' && typeof entry[1] === 'string' && entry[1].length <= 16)
            )
          : {},
      gamePlayCount:
        typeof parsed.gamePlayCount === 'number' && Number.isFinite(parsed.gamePlayCount)
          ? Math.max(0, Math.floor(parsed.gamePlayCount))
          : 0,
      pressedClosedShop: Boolean(parsed.pressedClosedShop),
      lightningStrikeCount:
        typeof parsed.lightningStrikeCount === 'number' && Number.isFinite(parsed.lightningStrikeCount)
          ? Math.max(0, Math.floor(parsed.lightningStrikeCount))
          : 0,
      uncoveredOldGame: Boolean(parsed.uncoveredOldGame),
      bobbyState: sanitizeBobbyState(parsed.bobbyState),
      hasBrush: Boolean(parsed.hasBrush),
      hasAxe: Boolean(parsed.hasAxe),
      hasSampler: Boolean(parsed.hasSampler || effectiveUnlocked >= 47),
      discoveredSamples: Array.isArray(parsed.discoveredSamples)
        ? Array.from(new Set<string>(parsed.discoveredSamples.filter((id: unknown): id is string => typeof id === 'string' && id.length <= 24))).slice(0, 70)
        : [],
      sampleInventory:
        parsed.sampleInventory && typeof parsed.sampleInventory === 'object' && !Array.isArray(parsed.sampleInventory)
          ? Object.fromEntries(
              Object.entries(parsed.sampleInventory)
                .filter(([k, v]) => typeof k === 'string' && k.length <= 24 && typeof v === 'number' && Number.isFinite(v) && v > 0)
                .slice(0, 70)
                .map(([k, v]) => [k, Math.min(999, Math.floor(v as number))])
            )
          : {},
      samplesSoldCount:
        typeof parsed.samplesSoldCount === 'number' && Number.isFinite(parsed.samplesSoldCount)
          ? Math.max(0, Math.floor(parsed.samplesSoldCount))
          : 0,
      unlockedArmors: [] as ArmorType[],
      unlockedCombArmors: parsedUnlockedCombArmors,
      unlockedSwords: parsedUnlockedSwords,
      upgrades: parsed.upgrades && typeof parsed.upgrades === 'object' ? parsed.upgrades : {
        extraHearts: 0,
        speedBoost: 0,
        jumpBoost: 0,
        coinMagnet: false,
        reviveToken: false,
        luckyCorn: 0,
        ironBeak: 0,
        fluffyGlider: false,
        goldenPlumage: false
      },
      ...sanitizeProfileCustomization({
        displayName: parsed.displayName,
        profileAvatarPixels: parsed.profileAvatarPixels,
        profileNameStyle: parsed.profileNameStyle,
        profileFrameStyle: parsed.profileFrameStyle,
        profileTitle: parsed.profileTitle,
        profileBio: parsed.profileBio,
        profileBannerTheme: parsed.profileBannerTheme,
      }),
    };
  } catch (err) {
    console.error('Failed to load save data:', err);
    return { ...DEFAULT_SAVE };
  }
}

export function saveSaveData(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (err) {
    console.error('Failed to write save data:', err);
  }
}

export function clearSaveData(): SaveData {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (err) {
    console.error('Failed to remove save data:', err);
  }
  return { ...DEFAULT_SAVE };
}
