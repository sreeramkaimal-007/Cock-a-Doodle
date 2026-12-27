import { SaveData, QuestItem, BadgeItem, DeathCause } from './types';
import { CHICKEN_SKINS } from './skins';
import { EMOTES, isEmoteUnlocked } from './emotes';
import { LEVELS } from './levels';
import { BESTIARY_ENTRIES, getEncounteredBestiarySet } from './bestiary';
import { DAILY_CHALLENGE_IDS } from './dailyChallenges';

export interface QuestDefinition {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardCoins: number;
  icon: string;
  getProgress: (s: SaveData) => number;
}

// ─── 100+ QUEST DEFINITIONS (ZERO UNICODE EMOJIS, 100% PIXEL ICON KEYS) ───
export const QUEST_DEFINITIONS: QuestDefinition[] = [
  // ── 1. CAMPAIGN PROGRESSION (Levels 1 - 30) ──
  { id: 'prog_lvl_1', title: 'First Steps', description: 'Clear Level 1 in The Chicken Coop', target: 2, rewardCoins: 25, icon: 'chick', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_2', title: 'Coop Explorer', description: 'Reach Level 3 in World 1', target: 3, rewardCoins: 30, icon: 'coop', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_3', title: 'Barnyard Pioneer', description: 'Reach Level 4 in World 1', target: 4, rewardCoins: 35, icon: 'coop', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_4', title: 'Coop Graduate', description: 'Clear World 1 (reach Level 6)', target: 6, rewardCoins: 50, icon: 'coop', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_5', title: 'Grassy Trails Debut', description: 'Venture into World 2 (reach Level 7)', target: 7, rewardCoins: 45, icon: 'chick', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_6', title: 'Meadow Roamer', description: 'Reach Level 8 in World 2', target: 8, rewardCoins: 50, icon: 'chick', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_7', title: 'Trail Master', description: 'Reach Level 9 in World 2', target: 9, rewardCoins: 55, icon: 'chick', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_8', title: 'Juvenile Evolution', description: 'Evolve into Juvenile form at Level 10', target: 10, rewardCoins: 75, icon: 'juvenile', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_9', title: 'Jungle of Fire Entry', description: 'Brave World 4 (reach Level 11)', target: 11, rewardCoins: 60, icon: 'lightning', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_10', title: 'Volcano Hiker', description: 'Reach Level 12 in Jungle of Fire', target: 12, rewardCoins: 65, icon: 'lightning', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_11', title: 'Lava Strider', description: 'Reach Level 13 in Jungle of Fire', target: 13, rewardCoins: 70, icon: 'lightning', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_12', title: 'Temple Raider', description: 'Reach Level 14 in Jungle of Fire', target: 14, rewardCoins: 75, icon: 'totem', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_13', title: 'Teen Evolution', description: 'Evolve into armed Teen Chicken (Level 15)', target: 15, rewardCoins: 90, icon: 'rooster', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_14', title: 'Golden Knight', description: 'Reach Level 16 in Jungle of Fire', target: 16, rewardCoins: 80, icon: 'sword', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_15', title: 'Ancient Ruin Scout', description: 'Reach Level 17 in Jungle of Fire', target: 17, rewardCoins: 85, icon: 'totem', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_16', title: 'Magma Sprinter', description: 'Reach Level 18 in Jungle of Fire', target: 18, rewardCoins: 90, icon: 'lightning', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_17', title: 'Threshold of Frost', description: 'Reach Level 19 before the mountain peaks', target: 19, rewardCoins: 95, icon: 'snowflake', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_18', title: 'Adult Evolution', description: 'Reach Level 20 and evolve into Adult Hero Chicken', target: 20, rewardCoins: 120, icon: 'crown', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_19', title: 'Frozen Heights Scout', description: 'Reach Level 21 in World 5', target: 21, rewardCoins: 100, icon: 'snowflake', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_20', title: 'Blizzard Jumper', description: 'Reach Level 22 in World 5', target: 22, rewardCoins: 105, icon: 'snowflake', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_21', title: 'Glacial Climber', description: 'Reach Level 23 in World 5', target: 23, rewardCoins: 110, icon: 'snowflake', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_22', title: 'Bear Den Infiltrator', description: 'Reach Level 24 in World 5', target: 24, rewardCoins: 115, icon: 'wolf', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_23', title: 'Mount Cluckmore Pass', description: 'Reach Level 25 in World 5', target: 25, rewardCoins: 120, icon: 'snowflake', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_24', title: 'Frostbite Survivor', description: 'Reach Level 26 in World 5', target: 26, rewardCoins: 125, icon: 'snowflake', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_25', title: 'Alpine Champion', description: 'Reach Level 27 in World 5', target: 27, rewardCoins: 130, icon: 'snowflake', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_26', title: 'Apex Peak Climber', description: 'Reach Level 28 in World 5', target: 28, rewardCoins: 135, icon: 'snowflake', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_27', title: 'Dragon Lair Threshold', description: 'Reach Level 29 before Cockatrice lair', target: 29, rewardCoins: 140, icon: 'dragon', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_28', title: 'Grand Finale Level 30', description: 'Reach Level 30 (The Green Fields Finale)', target: 30, rewardCoins: 160, icon: 'crown', getProgress: s => s.unlockedLevel },
  { id: 'prog_lvl_29', title: 'Cockatrice Slayer', description: 'Defeat the 200 Hearts Ancient Cockatrice Boss', target: 1, rewardCoins: 300, icon: 'dragon', getProgress: s => (s.hasCompletedGame ? 1 : 0) },
  { id: 'prog_lvl_30', title: 'Legend of the Roost', description: 'Complete the entire campaign from egg to finale', target: 1, rewardCoins: 350, icon: 'trophy', getProgress: s => (s.hasCompletedGame ? 1 : 0) },

  // ── 2. PELLET COIN WEALTH MILESTONES (15 Quests) ──
  { id: 'coin_10', title: 'Pocket Change', description: 'Collect 10 Pellet Coins', target: 10, rewardCoins: 15, icon: 'money', getProgress: s => s.totalCoins },
  { id: 'coin_25', title: 'Pellet Gatherer', description: 'Collect 25 Pellet Coins', target: 25, rewardCoins: 25, icon: 'money', getProgress: s => s.totalCoins },
  { id: 'coin_50', title: 'Pellet Hoarder', description: 'Gather 50 Pellet Coins', target: 50, rewardCoins: 40, icon: 'money', getProgress: s => s.totalCoins },
  { id: 'coin_75', title: 'Pellet Enthusiast', description: 'Gather 75 Pellet Coins', target: 75, rewardCoins: 50, icon: 'money', getProgress: s => s.totalCoins },
  { id: 'coin_100', title: 'Century of Gold', description: 'Hold 100 Pellet Coins in bank', target: 100, rewardCoins: 65, icon: 'money', getProgress: s => s.totalCoins },
  { id: 'coin_150', title: 'Pellet Baron', description: 'Amass 150 Pellet Coins', target: 150, rewardCoins: 85, icon: 'money', getProgress: s => s.totalCoins },
  { id: 'coin_200', title: 'Golden Roost', description: 'Hold 200 Pellet Coins in bank', target: 200, rewardCoins: 100, icon: 'money', getProgress: s => s.totalCoins },
  { id: 'coin_250', title: 'Silo Stuffer', description: 'Amass 250 Pellet Coins', target: 250, rewardCoins: 120, icon: 'money', getProgress: s => s.totalCoins },
  { id: 'coin_300', title: 'Pellet Magnate', description: 'Amass 300 Pellet Coins', target: 300, rewardCoins: 140, icon: 'money', getProgress: s => s.totalCoins },
  { id: 'coin_400', title: 'Barnyard Tycoon', description: 'Accumulate 400 Pellet Coins', target: 400, rewardCoins: 175, icon: 'money', getProgress: s => s.totalCoins },
  { id: 'coin_500', title: 'Grand Silo Treasury', description: 'Accumulate 500 Pellet Coins', target: 500, rewardCoins: 200, icon: 'money', getProgress: s => s.totalCoins },
  { id: 'coin_600', title: 'Golden Feather Bank', description: 'Accumulate 600 Pellet Coins', target: 600, rewardCoins: 240, icon: 'money', getProgress: s => s.totalCoins },
  { id: 'coin_750', title: 'King of Pellets', description: 'Accumulate 750 Pellet Coins', target: 750, rewardCoins: 280, icon: 'money', getProgress: s => s.totalCoins },
  { id: 'coin_1000', title: 'Avian Millionaire', description: 'Accumulate 1000 Pellet Coins', target: 1000, rewardCoins: 350, icon: 'trophy', getProgress: s => s.totalCoins },
  { id: 'coin_1500', title: 'Legendary Pellet Vault', description: 'Accumulate 1500 Pellet Coins', target: 1500, rewardCoins: 500, icon: 'trophy', getProgress: s => s.totalCoins },

  // ── 3. PREDATOR HUNTING & COMBAT (15 Quests) ──
  { id: 'pred_1', title: 'First Blood', description: 'Defeat your first predator', target: 1, rewardCoins: 25, icon: 'sword', getProgress: s => s.stats?.enemiesDefeated || 0 },
  { id: 'pred_3', title: 'Trail Defender', description: 'Defeat 3 wild predators', target: 3, rewardCoins: 35, icon: 'sword', getProgress: s => s.stats?.enemiesDefeated || 0 },
  { id: 'pred_5', title: 'Predator Hunter', description: 'Defeat 5 wild predators (Foxes, Wolves, Bears)', target: 5, rewardCoins: 50, icon: 'fox', getProgress: s => s.stats?.enemiesDefeated || 0 },
  { id: 'pred_8', title: 'Pack Buster', description: 'Defeat 8 predators', target: 8, rewardCoins: 65, icon: 'wolf', getProgress: s => s.stats?.enemiesDefeated || 0 },
  { id: 'pred_12', title: 'Fox Tracker', description: 'Defeat 12 predators', target: 12, rewardCoins: 80, icon: 'fox', getProgress: s => s.stats?.enemiesDefeated || 0 },
  { id: 'pred_16', title: 'Wolf Stalker', description: 'Defeat 16 predators', target: 16, rewardCoins: 95, icon: 'wolf', getProgress: s => s.stats?.enemiesDefeated || 0 },
  { id: 'pred_20', title: 'Bear Tamer', description: 'Defeat 20 predators in combat', target: 20, rewardCoins: 110, icon: 'wolf', getProgress: s => s.stats?.enemiesDefeated || 0 },
  { id: 'pred_25', title: 'Avian Gladiator', description: 'Defeat 25 predators across levels', target: 25, rewardCoins: 130, icon: 'sword', getProgress: s => s.stats?.enemiesDefeated || 0 },
  { id: 'pred_30', title: 'Forest Warden', description: 'Defeat 30 predators', target: 30, rewardCoins: 150, icon: 'sword', getProgress: s => s.stats?.enemiesDefeated || 0 },
  { id: 'pred_40', title: 'Apex Predator of the Wild', description: 'Defeat 40 predators', target: 40, rewardCoins: 180, icon: 'sword', getProgress: s => s.stats?.enemiesDefeated || 0 },
  { id: 'pred_50', title: 'Half-Century of Slashes', description: 'Defeat 50 predators', target: 50, rewardCoins: 220, icon: 'sword', getProgress: s => s.stats?.enemiesDefeated || 0 },
  { id: 'pred_65', title: 'Claw & Beak Veteran', description: 'Defeat 65 predators', target: 65, rewardCoins: 260, icon: 'sword', getProgress: s => s.stats?.enemiesDefeated || 0 },
  { id: 'pred_80', title: 'Bane of the Wild', description: 'Defeat 80 predators', target: 80, rewardCoins: 300, icon: 'sword', getProgress: s => s.stats?.enemiesDefeated || 0 },
  { id: 'pred_100', title: 'Centurion of Feathered Might', description: 'Defeat 100 predators', target: 100, rewardCoins: 400, icon: 'trophy', getProgress: s => s.stats?.enemiesDefeated || 0 },
  { id: 'pred_150', title: 'The Untamed Champion', description: 'Defeat 150 predators', target: 150, rewardCoins: 550, icon: 'trophy', getProgress: s => s.stats?.enemiesDefeated || 0 },

  // ── 4. TRAPS & HAZARD SURVIVAL (10 Quests) ──
  { id: 'trap_1', title: 'Watch Your Step', description: 'Trigger or dodge 1 falling temple trap', target: 1, rewardCoins: 25, icon: 'totem', getProgress: s => s.stats?.trapsTriggered || 0 },
  { id: 'trap_3', title: 'Boulder Dodger', description: 'Survive 3 falling boulder traps', target: 3, rewardCoins: 45, icon: 'totem', getProgress: s => s.stats?.trapsTriggered || 0 },
  { id: 'trap_5', title: 'Trap Survivor', description: 'Survive 5 falling boulder traps', target: 5, rewardCoins: 65, icon: 'totem', getProgress: s => s.stats?.trapsTriggered || 0 },
  { id: 'trap_8', title: 'Daredevil Cluck', description: 'Survive 8 temple boulder traps', target: 8, rewardCoins: 90, icon: 'lightning', getProgress: s => s.stats?.trapsTriggered || 0 },
  { id: 'trap_12', title: 'Indiana Cluck', description: 'Survive 12 temple boulder traps', target: 12, rewardCoins: 110, icon: 'totem', getProgress: s => s.stats?.trapsTriggered || 0 },
  { id: 'trap_16', title: 'Cat-Like Reflexes', description: 'Survive 16 hazard traps', target: 16, rewardCoins: 135, icon: 'lightning', getProgress: s => s.stats?.trapsTriggered || 0 },
  { id: 'trap_20', title: 'Labyrinth Acrobat', description: 'Survive 20 hazard traps', target: 20, rewardCoins: 160, icon: 'totem', getProgress: s => s.stats?.trapsTriggered || 0 },
  { id: 'trap_25', title: 'Immune to Danger', description: 'Survive 25 hazard traps', target: 25, rewardCoins: 190, icon: 'lightning', getProgress: s => s.stats?.trapsTriggered || 0 },
  { id: 'trap_30', title: 'Master of Agility', description: 'Survive 30 hazard traps', target: 30, rewardCoins: 230, icon: 'trophy', getProgress: s => s.stats?.trapsTriggered || 0 },
  { id: 'trap_40', title: 'Hazard Houdini', description: 'Survive 40 hazard traps', target: 40, rewardCoins: 300, icon: 'trophy', getProgress: s => s.stats?.trapsTriggered || 0 },

  // ── 5. SHIELD DEFENSE & PARRY (10 Quests) ──
  { id: 'shd_1', title: 'Aegis Initiate', description: 'Deflect 1 attack or fireball with Royal Shield', target: 1, rewardCoins: 35, icon: 'shield', getProgress: s => s.stats?.projectilesDeflected || 0 },
  { id: 'shd_2', title: 'Shield Practice', description: 'Deflect 2 enemy attacks or projectiles', target: 2, rewardCoins: 50, icon: 'shield', getProgress: s => s.stats?.projectilesDeflected || 0 },
  { id: 'shd_3', title: 'Shield Guardian', description: 'Deflect 3 attacks or fireballs', target: 3, rewardCoins: 70, icon: 'shield', getProgress: s => s.stats?.projectilesDeflected || 0 },
  { id: 'shd_5', title: 'Iron Bulwark', description: 'Deflect 5 attacks or fireballs', target: 5, rewardCoins: 95, icon: 'shield', getProgress: s => s.stats?.projectilesDeflected || 0 },
  { id: 'shd_8', title: 'Reflective Feather', description: 'Deflect 8 attacks or fireballs', target: 8, rewardCoins: 120, icon: 'shield', getProgress: s => s.stats?.projectilesDeflected || 0 },
  { id: 'shd_12', title: 'Counter-Striker', description: 'Deflect 12 attacks or fireballs', target: 12, rewardCoins: 150, icon: 'shield', getProgress: s => s.stats?.projectilesDeflected || 0 },
  { id: 'shd_16', title: 'Dragon Parrier', description: 'Deflect 16 fireballs back at enemies', target: 16, rewardCoins: 180, icon: 'shield', getProgress: s => s.stats?.projectilesDeflected || 0 },
  { id: 'shd_20', title: 'Titan Aegis Master', description: 'Deflect 20 attacks or projectiles', target: 20, rewardCoins: 220, icon: 'shield', getProgress: s => s.stats?.projectilesDeflected || 0 },
  { id: 'shd_25', title: 'Impenetrable Bastion', description: 'Deflect 25 attacks or projectiles', target: 25, rewardCoins: 270, icon: 'shield', getProgress: s => s.stats?.projectilesDeflected || 0 },
  { id: 'shd_35', title: 'Immortal Mirror', description: 'Deflect 35 attacks or projectiles', target: 35, rewardCoins: 350, icon: 'trophy', getProgress: s => s.stats?.projectilesDeflected || 0 },

  // ── 6. GEAR & SHOP UPGRADES (12 Quests) ──
  { id: 'shop_1', title: 'First Investment', description: 'Make 1 purchase in Silkie’s Emporium', target: 1, rewardCoins: 30, icon: 'shop', getProgress: s => s.stats?.shopPurchases || 0 },
  { id: 'shop_3', title: 'Regular Customer', description: 'Make 3 purchases in Silkie’s Emporium', target: 3, rewardCoins: 50, icon: 'shop', getProgress: s => s.stats?.shopPurchases || 0 },
  { id: 'shop_5', title: 'Big Spender', description: 'Make 5 purchases in Silkie’s Emporium', target: 5, rewardCoins: 75, icon: 'shop', getProgress: s => s.stats?.shopPurchases || 0 },
  { id: 'shop_8', title: 'Silkie VIP', description: 'Make 8 purchases in Silkie’s Emporium', target: 8, rewardCoins: 110, icon: 'shop', getProgress: s => s.stats?.shopPurchases || 0 },
  { id: 'shop_12', title: 'Shopaholic Rooster', description: 'Make 12 purchases in the shop', target: 12, rewardCoins: 160, icon: 'shop', getProgress: s => s.stats?.shopPurchases || 0 },
  { id: 'upg_heart_1', title: 'Healthy Chick', description: 'Upgrade Extra Hearts to Level 1', target: 1, rewardCoins: 35, icon: 'chick', getProgress: s => s.upgrades?.extraHearts || 0 },
  { id: 'upg_heart_3', title: 'Titan Clucker', description: 'Max out Extra Hearts to Level 3', target: 3, rewardCoins: 85, icon: 'chick', getProgress: s => s.upgrades?.extraHearts || 0 },
  { id: 'upg_spd_1', title: 'Swift Feathers I', description: 'Upgrade Speed Boost to Level 1', target: 1, rewardCoins: 35, icon: 'lightning', getProgress: s => s.upgrades?.speedBoost || 0 },
  { id: 'upg_spd_3', title: 'Roadrunner Cluck', description: 'Max out Speed Boost to Level 3', target: 3, rewardCoins: 85, icon: 'lightning', getProgress: s => s.upgrades?.speedBoost || 0 },
  { id: 'upg_jmp_1', title: 'Springy Claws I', description: 'Upgrade Jump Boost to Level 1', target: 1, rewardCoins: 35, icon: 'sparkles', getProgress: s => s.upgrades?.jumpBoost || 0 },
  { id: 'upg_jmp_3', title: 'Sky High Jumper', description: 'Max out Jump Boost to Level 3', target: 3, rewardCoins: 85, icon: 'sparkles', getProgress: s => s.upgrades?.jumpBoost || 0 },
  { id: 'upg_beak_1', title: 'Iron Beak Equip', description: 'Equip the Iron Beak Strike upgrade', target: 1, rewardCoins: 40, icon: 'sword', getProgress: s => s.upgrades?.ironBeak || 0 },

  // ── 7. COMB GEAR, IRON SWORD & TOOLS (8 Quests) ──
  { id: 'arm_iron', title: 'Copper Comb Crest', description: 'Equip your first Comb Gear crest on your comb', target: 1, rewardCoins: 45, icon: 'shield', getProgress: s => (s.comb_armor && s.comb_armor !== 'none' ? 1 : 0) },
  { id: 'arm_gold', title: 'Gilded Comb Crown', description: 'Unlock 3 different Comb Gear pieces in Sam’s Shop', target: 3, rewardCoins: 80, icon: 'crown', getProgress: s => (s.unlockedCombArmors?.length || 1) },
  { id: 'arm_diam', title: 'Comb Gear Master', description: 'Collect all 5 Comb Gear pieces in Sam’s Shop', target: 5, rewardCoins: 150, icon: 'diamond', getProgress: s => (s.unlockedCombArmors?.length || 1) },
  { id: 'swd_iron', title: 'Forged Iron Sword', description: 'Receive Silkie Sam’s Iron Sword in the Boss Arena', target: 1, rewardCoins: 75, icon: 'sword', getProgress: s => (s.sword === 'iron' || (s.unlockedSwords || []).includes('iron') ? 1 : 0) },
  { id: 'swd_gold', title: 'Desert Excavator', description: 'Acquire the Archaeology Brush tool', target: 1, rewardCoins: 80, icon: 'sparkles', getProgress: s => (s.hasBrush ? 1 : 0) },
  { id: 'swd_diam', title: 'Coastal Lumberjack', description: 'Acquire the Woodcutter Axe on Peckerin Coast', target: 1, rewardCoins: 100, icon: 'sword', getProgress: s => (s.hasAxe ? 1 : 0) },
  { id: 'gear_full_gold', title: 'Royal Protector', description: 'Own both the Royal Shield and any Comb Gear crest', target: 2, rewardCoins: 120, icon: 'crown', getProgress: s => ((s.hasShield ? 1 : 0) + (s.comb_armor && s.comb_armor !== 'none' ? 1 : 0)) },
  { id: 'gear_full_diam', title: 'Phoenix Crowned Hero', description: 'Wield both the Iron Sword and Phoenix Comb Crown', target: 2, rewardCoins: 250, icon: 'diamond', getProgress: s => (((s.sword === 'iron' || (s.unlockedSwords || []).includes('iron')) ? 1 : 0) + (s.comb_armor === 'phoenix_crown' ? 1 : 0)) },

  // ── 8. APPEARANCE & SKIN COLLECTOR (10 Quests) ──
  { id: 'skin_first', title: 'New Plumage', description: 'Unlock any color variation in the shop', target: 2, rewardCoins: 40, icon: 'sparkles', getProgress: s => (s.unlockedSkins?.length || 1) },
  { id: 'skin_3', title: 'Fashionable Avian', description: 'Unlock 3 distinct chicken color variations', target: 3, rewardCoins: 60, icon: 'sparkles', getProgress: s => (s.unlockedSkins?.length || 1) },
  { id: 'skin_5', title: 'Rainbow Wardrobe', description: 'Unlock 5 distinct chicken color variations', target: 5, rewardCoins: 90, icon: 'sparkles', getProgress: s => (s.unlockedSkins?.length || 1) },
  { id: 'skin_8', title: 'Plumage Connoisseur', description: 'Unlock 8 distinct chicken color variations', target: 8, rewardCoins: 125, icon: 'sparkles', getProgress: s => (s.unlockedSkins?.length || 1) },
  { id: 'skin_12', title: 'Master of Colors', description: 'Unlock 12 distinct chicken color variations', target: 12, rewardCoins: 175, icon: 'sparkles', getProgress: s => (s.unlockedSkins?.length || 1) },
  { id: 'skin_16', title: 'Avian Artistry', description: 'Unlock 16 distinct chicken color variations', target: 16, rewardCoins: 220, icon: 'sparkles', getProgress: s => (s.unlockedSkins?.length || 1) },
  { id: 'skin_20', title: 'Legendary Stylist', description: 'Unlock 20 distinct chicken color variations', target: 20, rewardCoins: 300, icon: 'trophy', getProgress: s => (s.unlockedSkins?.length || 1) },
  { id: 'skin_25', title: 'Complete Collection 25', description: 'Unlock all 25 chicken skins across all rarities', target: 25, rewardCoins: 500, icon: 'trophy', getProgress: s => (s.unlockedSkins?.length || 1) },
  { id: 'skin_rare', title: 'Rare Elegance', description: 'Equip any Rare or higher plumage skin', target: 1, rewardCoins: 50, icon: 'sparkles', getProgress: s => (s.selectedSkin && s.selectedSkin !== 'classic' ? 1 : 0) },
  { id: 'skin_mythic', title: 'Mythic Ascendance', description: 'Equip a Mythic rarity skin (Phoenix, Cosmic, etc.)', target: 1, rewardCoins: 100, icon: 'crown', getProgress: s => (['phoenix', 'cosmic_nebula', 'prismatic_rainbow', 'dragon_scale', 'cyber_neon'].includes(s.selectedSkin || '') ? 1 : 0) },

  // ── 9. ACROBATICS & FLAWLESS SKILL (10 Quests) ──
  { id: 'flawless_1', title: 'Untouchable Chick', description: 'Clear 1 level without taking any damage', target: 1, rewardCoins: 60, icon: 'sparkles', getProgress: s => s.stats?.levelsClearedWithoutDamage || 0 },
  { id: 'flawless_2', title: 'Ghost of the Barn', description: 'Clear 2 levels without taking any damage', target: 2, rewardCoins: 85, icon: 'sparkles', getProgress: s => s.stats?.levelsClearedWithoutDamage || 0 },
  { id: 'flawless_3', title: 'Feathered Phantom', description: 'Clear 3 levels without taking any damage', target: 3, rewardCoins: 110, icon: 'sparkles', getProgress: s => s.stats?.levelsClearedWithoutDamage || 0 },
  { id: 'flawless_5', title: 'Perfectionist', description: 'Clear 5 levels without taking any damage', target: 5, rewardCoins: 150, icon: 'sparkles', getProgress: s => s.stats?.levelsClearedWithoutDamage || 0 },
  { id: 'flawless_8', title: 'Master of Evading', description: 'Clear 8 levels without taking any damage', target: 8, rewardCoins: 210, icon: 'trophy', getProgress: s => s.stats?.levelsClearedWithoutDamage || 0 },
  { id: 'secret_back_home', title: 'Old Nest Revisited', description: 'Revisit Level 1 coop as an evolved chicken', target: 1, rewardCoins: 100, icon: 'coop', getProgress: s => (s.stats?.visitedCoopEvolved ? 1 : 0) },
  { id: 'revive_token_own', title: 'Second Chance', description: 'Acquire Phoenix Feather revive charm in shop', target: 1, rewardCoins: 60, icon: 'sparkles', getProgress: s => (s.upgrades?.reviveToken ? 1 : 0) },
  { id: 'glider_own', title: 'Fluffy Aviator', description: 'Acquire Fluffy Feathers Glider charm in shop', target: 1, rewardCoins: 60, icon: 'chick', getProgress: s => (s.upgrades?.fluffyGlider ? 1 : 0) },
  { id: 'magnet_own', title: 'Golden Attraction', description: 'Acquire Golden Coin Magnet charm in shop', target: 1, rewardCoins: 60, icon: 'corn', getProgress: s => (s.upgrades?.coinMagnet ? 1 : 0) },
  { id: 'plumage_own', title: 'Dazzling Aura', description: 'Acquire Golden Plumage charm in shop', target: 1, rewardCoins: 75, icon: 'crown', getProgress: s => (s.upgrades?.goldenPlumage ? 1 : 0) },
];

// ─── BADGE DEFINITIONS (4 BRONZE + 4 SILVER + 4 GOLD + 4 DIAMOND BADGES) ───
export const BADGE_DEFINITIONS: Omit<BadgeItem, 'unlocked'>[] = [
  // ── Bronze Badges (Slots 1–4) ──
  {
    id: 'the_first_coin',
    title: 'The First Coin',
    description: 'Collect 1 pellet coin to earn this bronze badge.',
    icon: 'money',
    tier: 'bronze',
  },
  {
    id: 'the_first_enemy',
    title: 'The First Enemy',
    description: 'See your first enemy and slay it to earn this bronze badge.',
    icon: 'sword',
    tier: 'bronze',
  },
  {
    id: 'buy_all',
    title: 'Buy All',
    description: 'Buy all the upgrades, skins, and emotes to earn this bronze badge.',
    icon: 'shop',
    tier: 'bronze',
  },
  {
    id: 'you_died',
    title: 'You Died',
    description: 'Die on any occasion—even if a revive saves you—to earn this bronze badge.',
    icon: 'skull',
    tier: 'bronze',
  },

  // ── Silver Badges (Slots 5–8) ──
  {
    id: 'growing_up',
    title: 'Growing Up',
    description: 'Start growing up into your second stage as a chicken (Juvenile).',
    icon: 'juvenile',
    tier: 'silver',
  },
  {
    id: 'biome_discoveries',
    title: 'Biome Discoveries',
    description: 'Discover all 10 biomes and worlds across the adventure.',
    icon: 'coop',
    tier: 'silver',
  },
  {
    id: 'defeat_all',
    title: 'Defeat All',
    description: 'Defeat one type of enemy across 10 worlds (10 distinct enemy types).',
    icon: 'sword',
    tier: 'silver',
  },
  {
    id: 'so_noisy',
    title: 'So Noisy',
    description: 'Discover all enemies, bosses, wildlife, and plants and play each voice, flora, and hazard sound once.',
    icon: 'sparkles',
    tier: 'silver',
  },

  // ── Gold Badges (Slots 9–12) ──
  {
    id: 'slayer',
    title: 'Slayer',
    description: 'Slay all three bosses in the game: Farmer Jed, The Cockatrice, and The Reptilian.',
    icon: 'crown',
    tier: 'gold',
  },
  {
    id: 'emoter_of_all',
    title: 'Emoter of All',
    description: 'Unlock all 6 emotes and press every single emote at least 3 times.',
    icon: 'sparkles',
    tier: 'gold',
  },
  {
    id: 'dumb_ways_to_die',
    title: 'Dumb Ways to Die',
    description: 'Die in all 23 ways (20 with Phoenix Feather, excluding crocs, gators, and sharks).',
    icon: 'skull',
    tier: 'gold',
  },
  {
    id: 'skill_no_issue',
    title: 'Skill, no Issue',
    description: 'Complete every daily quest shown in the rotation at least 3 times each.',
    icon: 'trophy',
    tier: 'gold',
  },

  // ── Diamond Badges (Slots 13–16) ──
  {
    id: 'mastery_of_the_great',
    title: 'Mastery of the Great',
    description: 'Play this game 10 times to earn this radiant diamond badge.',
    icon: 'crown',
    tier: 'diamond',
  },
  {
    id: 'sorry_closed',
    title: 'Sorry, Closed',
    description: 'Visit the shop while it is closed and press it anyway.',
    icon: 'shop',
    tier: 'diamond',
  },
  {
    id: 'familiar_key',
    title: 'Familiar... 🔑',
    description: 'Discover all 70 rare space samples in the Sample Index.',
    icon: 'diamond',
    tier: 'diamond',
  },
  {
    id: 'struck_by_lightning',
    title: 'Get struct by lightning, Cartoon is nothing',
    description: 'Get struck by lightning 3 times to prove cartoons have nothing on you.',
    icon: 'lightning',
    tier: 'diamond',
  },
];

export const VALID_BADGE_IDS = new Set<string>(BADGE_DEFINITIONS.map(b => b.id));

export const DEFEAT_ALL_ENEMY_IDS = [
  'farmer',
  'wolf',
  'fox',
  'snake',
  'bear',
  'cockatrice',
  'falcon',
  'shark',
  'crocodile',
  'alligator',
  'zlorp',
  'zlorp_spitter',
  'space_lizard',
  'the_reptilian',
] as const;

export const DEFEAT_ALL_TARGET = 10;

const WORLD_MIN_LEVEL: Record<number, number> = LEVELS.reduce<Record<number, number>>((acc, lvl) => {
  if (acc[lvl.world] === undefined || lvl.id < acc[lvl.world]) {
    acc[lvl.world] = lvl.id;
  }
  return acc;
}, {});

export function getDiscoveredWorldsProgress(saveData: SaveData) {
  const discovered = new Set<number>();
  for (const w of saveData.discoveredWorlds || []) {
    if (w >= 1 && w <= 10) discovered.add(w);
  }
  const unlockedLevel = saveData.unlockedLevel || 1;
  for (let w = 1; w <= 10; w++) {
    const minLvl = WORLD_MIN_LEVEL[w];
    if (minLvl !== undefined && unlockedLevel >= minLvl) {
      discovered.add(w);
    }
  }
  return {
    count: discovered.size,
    total: 10,
    allComplete: discovered.size >= 10,
  };
}

export function getDefeatAllProgress(saveData: SaveData) {
  const counts = saveData.enemyDefeatCounts || {};
  const defeated = DEFEAT_ALL_ENEMY_IDS.filter(id => (counts[id] || 0) >= 1).length;
  return {
    defeated: Math.min(DEFEAT_ALL_TARGET, defeated),
    total: DEFEAT_ALL_TARGET,
    allComplete: defeated >= DEFEAT_ALL_TARGET,
  };
}

const SO_NOISY_REQUIRED_CATEGORIES = new Set(['creature', 'boss', 'wildlife', 'plant']);

export function getSoNoisyRequiredSoundKeys(): string[] {
  return BESTIARY_ENTRIES.map(entry => `${entry.id}:main`);
}

export function getSoNoisyProgress(saveData: SaveData) {
  const discoveredSet = getEncounteredBestiarySet(saveData);
  const requiredEntries = BESTIARY_ENTRIES.filter(e => SO_NOISY_REQUIRED_CATEGORIES.has(e.category));
  const entriesDiscovered = requiredEntries.filter(e => discoveredSet.has(e.id)).length;
  const entriesTotal = requiredEntries.length;

  const requiredSoundKeys = getSoNoisyRequiredSoundKeys();
  const playedSet = new Set(saveData.bestiarySoundsPlayed || []);
  const soundsPlayed = requiredSoundKeys.filter(k => playedSet.has(k)).length;
  const soundsTotal = requiredSoundKeys.length;

  return {
    entriesDiscovered,
    entriesTotal,
    soundsPlayed,
    soundsTotal,
    allComplete: entriesDiscovered >= entriesTotal && soundsPlayed >= soundsTotal,
  };
}

export function getBuyAllProgress(saveData: SaveData) {
  const upg = saveData.upgrades || {};
  const upgradesOwned =
    ((upg.extraHearts || 0) >= 3 ? 1 : 0) +
    ((upg.speedBoost || 0) >= 3 ? 1 : 0) +
    ((upg.jumpBoost || 0) >= 3 ? 1 : 0) +
    ((upg.luckyCorn || 0) >= 3 ? 1 : 0) +
    ((upg.ironBeak || 0) >= 3 ? 1 : 0) +
    (upg.fluffyGlider ? 1 : 0) +
    (upg.goldenPlumage ? 1 : 0) +
    (upg.coinMagnet ? 1 : 0) +
    (upg.reviveToken ? 1 : 0) +
    (saveData.hasShield ? 1 : 0);
  const upgradesTotal = 10;

  const ownedSkinsSet = new Set(['classic', ...(saveData.unlockedSkins || [])]);
  const skinsOwned = CHICKEN_SKINS.filter(skin => ownedSkinsSet.has(skin.id)).length;
  const skinsTotal = CHICKEN_SKINS.length;

  const emotesOwned = EMOTES.filter(emote => isEmoteUnlocked(emote.id, saveData)).length;
  const emotesTotal = EMOTES.length;

  const allComplete =
    upgradesOwned >= upgradesTotal &&
    skinsOwned >= skinsTotal &&
    emotesOwned >= emotesTotal;

  return {
    upgradesOwned,
    upgradesTotal,
    skinsOwned,
    skinsTotal,
    emotesOwned,
    emotesTotal,
    allComplete,
  };
}

export const DUMB_WAYS_TO_DIE_CAUSES: DeathCause[] = [
  'wolf',
  'fox',
  'bear',
  'poison',
  'falcon',
  'shark',
  'crocodile',
  'alligator',
  'farmer',
  'cockatrice_boss',
  'cockatrice_fire',
  'thunder',
  'cactus',
  'volcano',
  'boulder',
  'raft_drown',
  'pit',
  'zlorp',
  'toxic_waste',
  'geyser',
  'the_reptilian',
  'reptilian_venom',
  'space_lizard',
];

export const DUMB_WAYS_EXCLUDED_WITH_PHOENIX: DeathCause[] = [
  'shark',
  'crocodile',
  'alligator',
];

const DUMB_WAYS_WITHOUT_PHOENIX_PREDATORS: DeathCause[] = DUMB_WAYS_TO_DIE_CAUSES.filter(
  c => !DUMB_WAYS_EXCLUDED_WITH_PHOENIX.includes(c)
);

export const EMOTER_OF_ALL_USES_PER_EMOTE = 3;
export const SKILL_NO_ISSUE_RUNS_PER_QUEST = 3;

export function getSlayerProgress(saveData: SaveData) {
  const counts = saveData.enemyDefeatCounts || {};
  const farmer = Boolean(saveData.hasDefeatedFarmerBoss) || (counts.farmer || 0) >= 1;
  const cockatrice = Boolean(saveData.hasCompletedGame) || (counts.cockatrice || 0) >= 1;
  const reptilian = Boolean(saveData.hasFinishedEntireGame) || (counts.the_reptilian || 0) >= 1;
  const defeated = (farmer ? 1 : 0) + (cockatrice ? 1 : 0) + (reptilian ? 1 : 0);
  return {
    farmer,
    cockatrice,
    reptilian,
    defeated,
    total: 3,
    allComplete: defeated >= 3,
  };
}

export function getEmoterOfAllProgress(saveData: SaveData) {
  const useCounts = saveData.emoteUseCounts || {};
  const emotesUnlocked = EMOTES.filter(e => isEmoteUnlocked(e.id, saveData)).length;
  const emotesTotal = EMOTES.length;
  const emotesUsed3x = EMOTES.filter(e => (useCounts[e.id] || 0) >= EMOTER_OF_ALL_USES_PER_EMOTE).length;
  return {
    emotesUnlocked,
    emotesUsed3x,
    emotesTotal,
    targetUses: EMOTER_OF_ALL_USES_PER_EMOTE,
    allComplete: emotesUnlocked >= emotesTotal && emotesUsed3x >= emotesTotal,
  };
}

export function getDumbWaysToDieProgress(saveData: SaveData) {
  const hasPhoenixFeather = Boolean(saveData.upgrades?.reviveToken);
  const activeCauses = hasPhoenixFeather
    ? DUMB_WAYS_WITHOUT_PHOENIX_PREDATORS
    : DUMB_WAYS_TO_DIE_CAUSES;
  const seenSet = new Set<string>(saveData.deathCausesEncountered || []);
  const count = activeCauses.filter(c => seenSet.has(c)).length;
  const total = activeCauses.length;
  return {
    count,
    total,
    hasPhoenixFeather,
    allComplete: count >= total,
  };
}

export interface DumbWaysToDieIndexEntry {
  cause: DeathCause;
  collected: boolean;
  excluded: boolean;
}

export function getDumbWaysToDieIndex(saveData: SaveData) {
  const hasPhoenixFeather = Boolean(saveData.upgrades?.reviveToken);
  const seenSet = new Set<string>(saveData.deathCausesEncountered || []);
  const excludedSet = hasPhoenixFeather
    ? new Set<DeathCause>(DUMB_WAYS_EXCLUDED_WITH_PHOENIX)
    : new Set<DeathCause>();
  const entries: DumbWaysToDieIndexEntry[] = DUMB_WAYS_TO_DIE_CAUSES.map(cause => ({
    cause,
    collected: seenSet.has(cause),
    excluded: excludedSet.has(cause),
  }));
  const activeEntries = entries.filter(e => !e.excluded);
  const count = activeEntries.filter(e => e.collected).length;
  const total = activeEntries.length;
  return {
    entries,
    count,
    total,
    hasPhoenixFeather,
    allComplete: count >= total,
  };
}

export function getSkillNoIssueProgress(saveData: SaveData) {
  const counts = saveData.dailyQuestCompletionCounts || {};
  const completed3x = DAILY_CHALLENGE_IDS.filter(id => (counts[id] || 0) >= SKILL_NO_ISSUE_RUNS_PER_QUEST).length;
  const total = DAILY_CHALLENGE_IDS.length;
  return {
    completed3x,
    total,
    targetRuns: SKILL_NO_ISSUE_RUNS_PER_QUEST,
    allComplete: completed3x >= total,
  };
}

export const MASTERY_PLAYS_TARGET = 10;
export const FAMILIAR_SAMPLES_TARGET = 70;
export const LIGHTNING_STRIKES_TARGET = 3;

export function getMasteryOfTheGreatProgress(saveData: SaveData) {
  const plays = Math.max(0, Math.floor(saveData.gamePlayCount || 0));
  return {
    plays: Math.min(MASTERY_PLAYS_TARGET, plays),
    total: MASTERY_PLAYS_TARGET,
    allComplete: plays >= MASTERY_PLAYS_TARGET,
  };
}

export function getSorryClosedProgress(saveData: SaveData) {
  const done = Boolean(saveData.pressedClosedShop);
  return {
    done,
    count: done ? 1 : 0,
    total: 1,
    allComplete: done,
  };
}

export function getFamiliarKeyProgress(saveData: SaveData) {
  const discovered = Math.min(FAMILIAR_SAMPLES_TARGET, saveData.discoveredSamples?.length || 0);
  return {
    discovered,
    total: FAMILIAR_SAMPLES_TARGET,
    allComplete: discovered >= FAMILIAR_SAMPLES_TARGET,
  };
}

export function getStruckByLightningProgress(saveData: SaveData) {
  const strikes = Math.max(0, Math.floor(saveData.lightningStrikeCount || 0));
  return {
    strikes: Math.min(LIGHTNING_STRIKES_TARGET, strikes),
    total: LIGHTNING_STRIKES_TARGET,
    allComplete: strikes >= LIGHTNING_STRIKES_TARGET,
  };
}

export function getQuestsWithStatus(saveData: SaveData): QuestItem[] {
  const claimed = saveData.claimedQuests || {};
  return QUEST_DEFINITIONS.map(q => {
    const current = Math.min(q.target, q.getProgress(saveData));
    const completed = current >= q.target;
    return {
      id: q.id,
      title: q.title,
      description: q.description,
      target: q.target,
      current,
      rewardCoins: q.rewardCoins,
      completed,
      claimed: Boolean(claimed[q.id]),
      icon: q.icon
    };
  });
}

export function getBadgesWithStatus(saveData: SaveData): BadgeItem[] {
  const unlockedSet = new Set(saveData.unlockedBadges || []);

  // Compute unlock conditions dynamically for all 16 badges (4 bronze + 4 silver + 4 gold + 4 diamond)
  const isUnlocked = (id: string): boolean => {
    if (unlockedSet.has(id)) return true;
    switch (id) {
      case 'the_first_coin':
        return (
          (saveData.totalCoins || 0) >= 1 ||
          (saveData.collectedCoinIds?.length || 0) >= 1 ||
          Object.values(saveData.levelCoinsCollected || {}).some(c => Number(c) >= 1)
        );
      case 'the_first_enemy':
        return (
          (saveData.stats?.enemiesDefeated || 0) >= 1 ||
          (saveData.defeatedWorldEnemyIds?.length || 0) >= 1 ||
          Object.values(saveData.enemyDefeatCounts || {}).some(c => Number(c) >= 1)
        );
      case 'buy_all':
        return getBuyAllProgress(saveData).allComplete;
      case 'you_died':
        return (saveData.stats?.deaths || 0) >= 1;
      case 'growing_up':
        return (saveData.unlockedLevel || 1) >= 10;
      case 'biome_discoveries':
        return getDiscoveredWorldsProgress(saveData).allComplete;
      case 'defeat_all':
        return getDefeatAllProgress(saveData).allComplete;
      case 'so_noisy':
        return getSoNoisyProgress(saveData).allComplete;
      case 'slayer':
        return getSlayerProgress(saveData).allComplete;
      case 'emoter_of_all':
        return getEmoterOfAllProgress(saveData).allComplete;
      case 'dumb_ways_to_die':
        return getDumbWaysToDieProgress(saveData).allComplete;
      case 'skill_no_issue':
        return getSkillNoIssueProgress(saveData).allComplete;
      case 'mastery_of_the_great':
        return getMasteryOfTheGreatProgress(saveData).allComplete;
      case 'sorry_closed':
        return getSorryClosedProgress(saveData).allComplete;
      case 'familiar_key':
        return getFamiliarKeyProgress(saveData).allComplete;
      case 'struck_by_lightning':
        return getStruckByLightningProgress(saveData).allComplete;
      default:
        return false;
    }
  };

  return BADGE_DEFINITIONS.map(b => ({
    ...b,
    unlocked: isUnlocked(b.id)
  }));
}

export function countUnclaimedQuests(saveData: SaveData): number {
  const quests = getQuestsWithStatus(saveData);
  return quests.filter(q => q.completed && !q.claimed).length;
}
