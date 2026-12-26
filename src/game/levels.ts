import {
  LevelConfig, Platform, Coin, TreasureChest, Checkpoint, VolcanoHazard, BoulderHazard,
  ThundercloudHazard, Enemy, FarmerMiniBoss, SeaFish, SeaFishSpecies,
  SwampIsland, SwampReptile, SwampPlant, SwampFrog, SwampBug,
  ZlorpEnemy, GeyserHazard, WastelandTree, WastelandStructure,
} from './types';
import { rollStageSampleSpawns } from './samples';

function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function p(id: string, x: number, y: number, width: number, height: number, type: Platform['type'] = 'wood', extras?: Partial<Platform>): Platform {
  return { id, x, y, width, height, type, ...extras };
}

function coin(id: string, x: number, y: number): Coin {
  return { id, x, y, collected: false, radius: 8, animOffset: Math.random() * Math.PI * 2 };
}

function coinLine(prefix: string, startX: number, y: number, count: number, spacing = 45): Coin[] {
  const result: Coin[] = [];
  for (let i = 0; i < count; i++) {
    result.push(coin(`${prefix}_${i}`, startX + i * spacing, y));
  }
  return result;
}

function coinArc(prefix: string, startX: number, baseY: number, count: number, height = 50, spacing = 40): Coin[] {
  const result: Coin[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1 || 1);
    const arcY = baseY - Math.sin(t * Math.PI) * height;
    result.push(coin(`${prefix}_arc_${i}`, startX + i * spacing, arcY));
  }
  return result;
}

function chest(id: string, x: number, y: number, rewardType: TreasureChest['rewardType'], rewardAmount = 1): TreasureChest {
  return { id, x, y, width: 32, height: 26, opened: false, rewardType, rewardAmount, animProgress: 0 };
}

function cp(id: string, x: number, y: number): Checkpoint {
  return { id, x, y, reached: false };
}

function wolf(id: string, x: number, y: number, patrolLeft: number, patrolRight: number): Enemy {
  return {
    id,
    type: 'wolf',
    x,
    y,
    vx: 1.2,
    vy: 0,
    width: 36,
    height: 24,
    patrolLeft,
    patrolRight,
    facing: 'right',
    health: 4,
    maxHealth: 4,
    speed: 1.2,
    damage: 1,
    state: 'patrol',
    detectionRadius: 130,
    isGrounded: true,
    animTimer: 0,
    hurtTimer: 0
  };
}

function fox(id: string, x: number, y: number, patrolLeft: number, patrolRight: number): Enemy {
  return {
    id,
    type: 'fox',
    x,
    y,
    vx: 1.8,
    vy: 0,
    width: 38,
    height: 22,
    patrolLeft,
    patrolRight,
    facing: 'right',
    health: 4,
    maxHealth: 4,
    speed: 1.8,
    damage: 1,
    state: 'patrol',
    detectionRadius: 180,
    isGrounded: true,
    animTimer: 0,
    hurtTimer: 0
  };
}

function bear(id: string, x: number, y: number, patrolLeft: number, patrolRight: number): Enemy {
  return {
    id,
    type: 'bear',
    x,
    y,
    vx: 0.9,
    vy: 0,
    width: 48,
    height: 36,
    patrolLeft,
    patrolRight,
    facing: 'right',
    health: 6,
    maxHealth: 6,
    speed: 1.0,
    damage: 2,
    state: 'patrol',
    detectionRadius: 210,
    isGrounded: true,
    animTimer: 0,
    hurtTimer: 0
  };
}

function snake(id: string, x: number, y: number, patrolLeft: number, patrolRight: number): Enemy {
  return {
    id,
    type: 'snake',
    x,
    y,
    vx: 1.45,
    vy: 0,
    width: 38,
    height: 14,
    patrolLeft,
    patrolRight,
    facing: 'right',
    health: 3,
    maxHealth: 3,
    speed: 1.45,
    damage: 1,
    state: 'patrol',
    detectionRadius: 155,
    isGrounded: true,
    animTimer: 0,
    hurtTimer: 0
  };
}

function farmerMiniBoss(id: string, x: number, groundY: number, patrolLeft: number, patrolRight: number): FarmerMiniBoss {
  const width = 44;
  const height = 62;
  return {
    id,
    x,
    y: groundY - height,
    vx: 0,
    vy: 0,
    width,
    height,
    patrolLeft,
    patrolRight,
    facing: 'right',
    health: 4,
    maxHealth: 4,
    displayHealth: 4,
    mode: 'baby_encounter',
    state: 'idle',
    stateTimer: 0,
    attackCooldown: 1.4,
    hurtTimer: 0,
    animTimer: 0,
    speechText: '',
    speechTimer: 0,
    speechCharIndex: 0,
    hasIntroduced: false,
    hasMidFightLine: false,
    projectiles: [],
  };
}

function volcano(id: string, x: number, y: number, warning = 1.6, erupt = 2.0, cool = 2.4): VolcanoHazard {
  // Varied little-to-medium heights & styles while staying flush on the platform surface (groundY = y + 32)
  const h = hashId(id);
  const sizeTiers = [
    { width: 46, height: 36 },
    { width: 54, height: 44 },
    { width: 60, height: 50 },
  ];
  const tier = sizeTiers[h % sizeTiers.length];
  const styleVariant = Math.floor(h / 3) % 3;
  const groundY = y + 32;
  return {
    id,
    x: x - Math.round((tier.width - 48) / 2),
    y: groundY - tier.height,
    width: tier.width,
    height: tier.height,
    state: 'inactive',
    timer: Math.random() * cool,
    warningDuration: warning,
    eruptionDuration: erupt,
    cooldownDuration: cool,
    lavaParticles: [],
    styleVariant,
  };
}

function boulder(id: string, x: number, y: number, speed = 2.8, isFalling = false, hasTrapDropper = false): BoulderHazard {
  return {
    id,
    x,
    y,
    radius: 18,
    vx: speed,
    vy: 0,
    startX: x,
    startY: y,
    isFalling,
    isRolling: true,
    warningTimer: isFalling ? 1.4 : 0,
    respawnTimer: 0,
    rotation: 0,
    speed,
    hasTrapDropper,
    trapDropperX: x,
    trapDropperY: Math.max(70, y - 200),
    triggered: !hasTrapDropper
  };
}

function lightning(id: string, x: number, y: number, targetX: number, targetY: number, warning = 1.4, strike = 0.5, cool = 2.8): ThundercloudHazard {
  const h = hashId(id);
  const widths = [54, 70, 86];
  const width = widths[h % widths.length];
  return {
    id,
    x,
    y,
    targetX,
    targetY,
    width,
    state: 'idle',
    timer: Math.random() * cool,
    warningDuration: warning,
    strikeDuration: strike,
    cooldownDuration: cool,
    styleVariant: 0,
  };
}

export const LEVELS: LevelConfig[] = [
  // ================= WORLD 1: THE CHICKEN COOP (Levels 1-5) =================
  {
    id: 1,
    world: 1,
    worldName: 'World 1: the Start',
    title: 'The Hatching',
    subtitle: 'Learn basic movement and your first jump!',
    worldWidth: 1500,
    worldHeight: 600,
    spawnPoint: { x: 120, y: 440 },
    exitPoint: { x: 1380, y: 440 },
    theme: 'coop',
    platforms: [
      p('c1_floor1', 0, 480, 500, 120, 'grass'),
      // Medium-sized wooden farm fences with coin-guided pass-through gaps
      p('c1_fence1_bot', 224, 442, 24, 38, 'fence'),
      p('c1_fence1_top', 224, 342, 24, 40, 'fence'),
      p('c1_fence2_mid', 304, 376, 24, 52, 'fence'),
      p('c1_fence3_bot', 384, 438, 24, 42, 'fence'),
      p('c1_fence3_top', 384, 338, 24, 40, 'fence'),
      p('c1_plat1', 560, 420, 160, 30, 'grass'),
      p('c1_plat2', 780, 360, 160, 30, 'grass'),
      p('c1_floor2', 1000, 480, 500, 120, 'grass'),
    ],
    coins: [
      coin('c1_c1_0', 236, 412),
      coin('c1_c1_1', 316, 456),
      coin('c1_c1_2', 396, 408),
      ...coinArc('c1_c2', 580, 410, 3, 30),
      ...coinArc('c1_c3', 800, 350, 3, 30),
      ...coinLine('c1_c4', 1150, 440, 4),
    ],
    chests: [
      {
        id: 'c1_ch1',
        x: 680,
        y: 388,
        width: 36,
        height: 32,
        opened: false,
        rewardType: 'coins',
        rewardAmount: 25,
        animProgress: 0,
      },
      {
        id: 'c1_ch2',
        x: 1185,
        y: 448,
        width: 36,
        height: 32,
        opened: false,
        rewardType: 'coins',
        rewardAmount: 35,
        animProgress: 0,
      },
    ],
    checkpoints: [cp('cp1', 600, 420)],
    farmer: farmerMiniBoss('farmer_lvl1', 42, 480, 10, 214),
    hint: 'Open treasure chests, hop fence gaps, and peck Old Farmer Jed!'
  },
  {
    id: 2,
    world: 1,
    worldName: 'World 1: the Start',
    title: 'First Little Jumps',
    subtitle: 'Master safe landings and collect sweet corn coins!',
    worldWidth: 1700,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 1560, y: 440 },
    theme: 'coop',
    platforms: [
      p('c2_f1', 0, 480, 400, 120, 'wood'),
      p('c2_p1', 470, 430, 140, 24, 'wood'),
      p('c2_p2', 680, 380, 140, 24, 'wood'),
      p('c2_p3', 890, 430, 140, 24, 'wood'),
      p('c2_f2', 1100, 480, 600, 120, 'wood'),
    ],
    coins: [
      ...coinLine('c2_1', 200, 440, 3),
      ...coinArc('c2_2', 480, 410, 3, 35),
      ...coinArc('c2_3', 690, 360, 3, 35),
      ...coinLine('c2_4', 1220, 440, 4),
    ],
    chests: [],
    checkpoints: [cp('c2_cp', 960, 430)],
    hint: 'Hold jump slightly longer for maximum chick height.'
  },
  {
    id: 3,
    world: 1,
    worldName: 'World 1: the Start',
    title: 'The Farmyard',
    subtitle: 'Navigate coop ledges and explore the farmyard grounds.',
    worldWidth: 1850,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 1720, y: 440 },
    theme: 'coop',
    platforms: [
      p('c3_f1', 0, 480, 600, 120, 'wood'),
      p('c3_p1', 670, 410, 160, 24, 'wood'),
      p('c3_p2', 900, 360, 160, 24, 'wood'),
      p('c3_f2', 1120, 480, 730, 120, 'wood'),
    ],
    coins: [
      ...coinArc('c3_1', 300, 440, 3, 40),
      ...coinArc('c3_2', 480, 440, 3, 40),
      ...coinLine('c3_3', 700, 380, 3),
      ...coinLine('c3_4', 930, 330, 3),
      ...coinArc('c3_5', 1380, 440, 3, 40),
    ],
    chests: [],
    checkpoints: [cp('c3_cp', 980, 360)],
    hint: 'Time your jumps cleanly across platforms to keep your speed.'
  },
  {
    id: 4,
    world: 1,
    worldName: 'World 1: the Start',
    title: 'Wooden Obstacles',
    subtitle: 'Ascend raised barn beams and leap across wider gaps.',
    worldWidth: 2000,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 1850, y: 440 },
    theme: 'coop',
    platforms: [
      p('c4_f1', 0, 480, 450, 120, 'wood'),
      p('c4_p1', 520, 420, 130, 24, 'wood'),
      p('c4_p2', 720, 360, 130, 24, 'wood'),
      p('c4_p3', 920, 300, 140, 24, 'wood'),
      p('c4_p4', 1130, 360, 130, 24, 'wood'),
      p('c4_p5', 1330, 420, 140, 24, 'wood'),
      p('c4_f2', 1540, 480, 460, 120, 'wood'),
    ],
    coins: [
      ...coinLine('c4_1', 200, 440, 3),
      ...coinArc('c4_2', 530, 400, 3, 30),
      ...coinArc('c4_3', 730, 340, 3, 35),
      ...coinArc('c4_4', 930, 280, 3, 35),
      ...coinLine('c4_5', 1580, 440, 4),
    ],
    chests: [],
    checkpoints: [cp('c4_cp', 990, 300)],
    hint: 'Barn beams are high, watch your steps!'
  },
  {
    id: 5,
    world: 1,
    worldName: 'World 1: the Start',
    title: 'First Treasure',
    subtitle: 'Discover an ancient farm chest packed with gold coins!',
    worldWidth: 2100,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 1950, y: 440 },
    theme: 'coop',
    platforms: [
      p('c5_f1', 0, 480, 500, 120, 'wood'),
      p('c5_p1', 580, 410, 140, 24, 'wood'),
      p('c5_p_secret', 800, 290, 150, 24, 'wood'),
      p('c5_p2', 1020, 410, 140, 24, 'wood'),
      p('c5_f2', 1230, 480, 870, 120, 'wood'),
    ],
    coins: [
      ...coinLine('c5_1', 250, 440, 4),
      ...coinArc('c5_2', 590, 390, 3, 35),
      ...coinLine('c5_3', 1280, 440, 3),
      ...coinLine('c5_4', 1650, 440, 4),
    ],
    chests: [
      chest('c5_chest1', 860, 264, 'coins', 15),
    ],
    checkpoints: [cp('c5_cp', 1090, 410)],
    hint: 'Walk up to treasure chests to open them and claim rewards!'
  },

  // ================= WORLD 2: THE GRASSY TRAILS (Levels 6-9) =================
  {
    id: 6,
    world: 2,
    worldName: 'World 2: the Adventure starts',
    title: 'Open Trails',
    subtitle: 'Breezy grassy trails with rolling hills and open pastures.',
    worldWidth: 2100,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 1960, y: 440 },
    theme: 'coop',
    platforms: [
      p('t6_f1', 0, 480, 550, 120, 'grass'),
      p('t6_p1', 630, 420, 130, 24, 'grass'),
      p('t6_p2', 830, 370, 140, 24, 'grass'),
      p('t6_f2', 1040, 480, 500, 120, 'grass'),
      p('t6_p3', 1600, 420, 140, 24, 'grass'),
      p('t6_f3', 1800, 480, 300, 120, 'grass'),
    ],
    coins: [
      ...coinArc('t6_1', 330, 440, 3, 40),
      ...coinLine('t6_2', 650, 390, 2),
      ...coinLine('t6_3', 850, 340, 2),
      ...coinArc('t6_4', 1240, 440, 3, 40),
      ...coinLine('t6_5', 1850, 440, 3),
    ],
    chests: [],
    checkpoints: [cp('t6_cp', 1290, 480)],
    hint: 'Out in the open sunshine, watch for deep pits between hills.'
  },
  {
    id: 7,
    world: 2,
    worldName: 'World 2: the Adventure starts',
    title: 'The Hilltop',
    subtitle: 'Ascend the rolling emerald ridges and coast downhill.',
    worldWidth: 2200,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 2050, y: 440 },
    theme: 'trail',
    platforms: [
      p('t7_f1', 0, 480, 400, 120, 'grass'),
      p('t7_p1', 460, 420, 140, 24, 'grass'),
      p('t7_p2', 660, 350, 150, 24, 'grass'),
      p('t7_p3', 880, 290, 160, 24, 'grass'),
      p('t7_p4', 1110, 350, 150, 24, 'grass'),
      p('t7_p5', 1330, 410, 140, 24, 'grass'),
      p('t7_f2', 1530, 480, 670, 120, 'grass'),
      p('t7_secret', 900, 190, 120, 20, 'wood'),
    ],
    coins: [
      ...coinArc('t7_1', 470, 400, 3, 35),
      ...coinArc('t7_2', 670, 330, 3, 35),
      ...coinArc('t7_3', 890, 270, 3, 35),
      ...coinLine('t7_sec', 920, 160, 3),
      ...coinLine('t7_4', 1600, 440, 4),
    ],
    chests: [
      chest('t7_chest', 950, 164, 'heart', 1),
    ],
    checkpoints: [cp('t7_cp', 960, 290)],
    hint: 'A secret high beam atop the hill holds an extra heart!'
  },
  {
    id: 8,
    world: 2,
    worldName: 'World 2: the Adventure starts',
    title: 'The Moving Bridge',
    subtitle: 'Moving platforms carry you safely across the raging creek.',
    worldWidth: 2300,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 2160, y: 440 },
    theme: 'trail',
    platforms: [
      p('t8_f1', 0, 480, 420, 120, 'grass'),
      p('t8_m1', 490, 420, 110, 22, 'wood', { isMoving: true, moveRangeX: 160, moveRangeY: 0, moveSpeed: 1.2, startX: 490, startY: 420 }),
      p('t8_mid', 780, 420, 160, 24, 'grass'),
      p('t8_m2', 1010, 340, 110, 22, 'wood', { isMoving: true, moveRangeX: 0, moveRangeY: 80, moveSpeed: 1.1, startX: 1010, startY: 340 }),
      p('t8_mid2', 1230, 360, 160, 24, 'grass'),
      p('t8_m3', 1470, 420, 120, 22, 'wood', { isMoving: true, moveRangeX: 180, moveRangeY: 0, moveSpeed: 1.4, startX: 1470, startY: 420 }),
      p('t8_f2', 1780, 480, 520, 120, 'grass'),
    ],
    coins: [
      ...coinLine('t8_1', 200, 440, 3),
      ...coinLine('t8_2', 800, 390, 3),
      ...coinLine('t8_3', 1250, 330, 3),
      ...coinLine('t8_4', 1880, 440, 4),
    ],
    chests: [],
    checkpoints: [cp('t8_cp', 860, 420)],
    hint: 'Stay centered on moving platforms. You ride along with their motion!'
  },
  {
    id: 9,
    world: 2,
    worldName: 'World 2: the Adventure starts',
    title: 'The Final Chick Challenge',
    subtitle: 'Combine jumping, timing, and moving platforms before growing up!',
    worldWidth: 2400,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 2260, y: 440 },
    theme: 'trail',
    platforms: [
      p('t9_f1', 0, 480, 400, 120, 'grass'),
      p('t9_p1', 460, 420, 120, 22, 'grass'),
      p('t9_m1', 650, 380, 110, 22, 'wood', { isMoving: true, moveRangeX: 140, moveRangeY: 0, moveSpeed: 1.4, startX: 650, startY: 380 }),
      p('t9_p2', 900, 330, 150, 24, 'grass'),
      p('t9_m2', 1130, 260, 110, 22, 'wood', { isMoving: true, moveRangeX: 0, moveRangeY: 80, moveSpeed: 1.2, startX: 1130, startY: 260 }),
      p('t9_p3', 1330, 380, 140, 24, 'grass'),
      p('t9_p4', 1540, 430, 130, 24, 'grass'),
      p('t9_f2', 1740, 480, 660, 120, 'grass'),
      p('t9_high', 920, 200, 110, 20, 'wood'),
    ],
    coins: [
      ...coinArc('t9_1', 470, 400, 3, 30),
      ...coinLine('t9_2', 910, 300, 3),
      ...coinLine('t9_sec', 930, 170, 3),
      ...coinLine('t9_3', 1800, 440, 5),
    ],
    chests: [
      chest('t9_chest', 955, 174, 'coins', 35),
    ],
    checkpoints: [cp('t9_cp', 975, 330)],
    hint: 'A shiny treasure box above holds a stash of golden coins!'
  },

  // ================= WORLD 3: THE JUVENILE CHICKEN (Level 10) =================
  {
    id: 10,
    world: 3,
    worldName: 'World 3: the Heat up',
    title: 'Growing Up',
    subtitle: 'You grew up into a nimble juvenile chicken! Beware the hungry wolves!',
    worldWidth: 2600,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 2450, y: 440 },
    theme: 'juvenile',
    platforms: [
      p('j10_f1', 0, 480, 450, 120, 'grass'),
      p('j10_p1', 510, 420, 130, 24, 'stone'),
      p('j10_m1', 700, 370, 120, 22, 'wood', { isMoving: true, moveRangeX: 160, moveRangeY: 0, moveSpeed: 1.3, startX: 700, startY: 370 }),
      p('j10_wolf_plat', 980, 420, 280, 24, 'grass'),
      p('j10_p2', 1330, 360, 130, 24, 'stone'),
      p('j10_m2', 1530, 270, 110, 22, 'wood', { isMoving: true, moveRangeX: 0, moveRangeY: 80, moveSpeed: 1.2, startX: 1530, startY: 270 }),
      p('j10_wolf2_plat', 1740, 420, 280, 24, 'grass'),
      p('j10_f2', 2090, 480, 510, 120, 'grass'),
      p('j10_high', 1040, 315, 140, 22, 'stone'),
    ],
    coins: [
      ...coinLine('j10_1', 200, 440, 4),
      ...coinArc('j10_2', 520, 400, 3, 30),
      ...coinLine('j10_3', 1010, 390, 3),
      ...coinLine('j10_4', 1350, 330, 3),
      ...coinLine('j10_5', 2150, 440, 4),
    ],
    chests: [
      chest('j10_chest', 1090, 283, 'coins', 40),
    ],
    checkpoints: [cp('j10_cp', 1395, 360)],
    enemies: [
      wolf('j10_w1', 1060, 396, 990, 1240),
      wolf('j10_w2', 1820, 396, 1750, 2000),
    ],
    hint: 'Use your sharp Peck (X or K) to fight back against hungry wolves!'
  },

  // ================= WORLD 4: THE JUNGLE OF FIRE (Levels 11-19) =================
  {
    id: 11,
    world: 4,
    worldName: 'World 4: the Jungle lands',
    title: 'Teenage Awakening',
    subtitle: 'Your fierce Teen Bite is ready! Volcanoes awaken!',
    worldWidth: 2600,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 2460, y: 440 },
    theme: 'jungle',
    platforms: [
      p('jg11_f1', 0, 480, 450, 120, 'ruins'),
      p('jg11_p1', 510, 420, 140, 24, 'stone'),
      p('jg11_f2', 720, 480, 500, 120, 'ruins'),
      p('jg11_p2', 1290, 420, 140, 24, 'stone'),
      p('jg11_p3', 1500, 360, 140, 24, 'stone'),
      p('jg11_f3', 1710, 480, 890, 120, 'ruins'),
    ],
    coins: [
      ...coinLine('jg11_1', 200, 440, 4),
      ...coinArc('jg11_2', 520, 400, 3, 35),
      ...coinLine('jg11_3', 850, 440, 3),
      ...coinLine('jg11_4', 1800, 440, 5),
    ],
    chests: [
      chest('jg11_c1', 1540, 334, 'coins', 45),
    ],
    volcanoes: [
      volcano('v11_1', 940, 448, 1.5, 2.0, 2.5),
      volcano('v11_2', 1950, 448, 1.5, 2.0, 2.5),
    ],
    checkpoints: [cp('jg11_cp', 1360, 420)],
    hint: 'Press X or K to Bite enemies! Watch volcanoes smoke before erupting!'
  },
  {
    id: 12,
    world: 4,
    worldName: 'World 4: the Jungle lands',
    title: 'The Lava Trail',
    subtitle: 'Time your jumps past chained volcanic vents and flaming lava.',
    worldWidth: 2800,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 2660, y: 440 },
    theme: 'jungle',
    platforms: [
      p('jg12_f1', 0, 480, 400, 120, 'ruins'),
      p('jg12_f2', 460, 480, 480, 120, 'ruins'),
      p('jg12_p1', 1010, 420, 140, 24, 'stone'),
      p('jg12_p2', 1220, 360, 140, 24, 'stone'),
      p('jg12_f3', 1430, 480, 550, 120, 'ruins'),
      p('jg12_p3', 2050, 420, 140, 24, 'stone'),
      p('jg12_f4', 2260, 480, 540, 120, 'ruins'),
    ],
    coins: [
      ...coinLine('jg12_1', 180, 440, 3),
      ...coinArc('jg12_2', 1020, 400, 3, 30),
      ...coinArc('jg12_3', 1230, 340, 3, 30),
      ...coinLine('jg12_4', 2350, 440, 4),
    ],
    chests: [
      chest('jg12_c1', 1260, 334, 'heart', 1),
    ],
    volcanoes: [
      volcano('v12_1', 650, 448, 1.4, 1.8, 2.2),
      volcano('v12_2', 1650, 448, 1.6, 2.0, 2.0),
      volcano('v12_3', 1820, 448, 1.2, 1.8, 2.4),
    ],
    enemies: [
      snake('jg12_s1', 2480, 466, 2320, 2610),
    ],
    checkpoints: [cp('jg12_cp', 1495, 480)],
    hint: 'Never rush past a smoking volcano vent, and watch for venomous jungle snakes!'
  },
  {
    id: 13,
    world: 4,
    worldName: 'World 4: the Jungle lands',
    title: 'The Rolling Giants',
    subtitle: 'Massive boulders roll along platforms. Leap over them!',
    worldWidth: 2800,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 2680, y: 440 },
    theme: 'jungle',
    platforms: [
      p('jg13_f1', 0, 480, 400, 120, 'ruins'),
      p('jg13_run1', 480, 480, 680, 120, 'stone'),
      p('jg13_p1', 1230, 420, 140, 24, 'stone'),
      p('jg13_p2', 1440, 360, 140, 24, 'stone'),
      p('jg13_run2', 1650, 480, 700, 120, 'stone'),
      p('jg13_f2', 2420, 480, 380, 120, 'ruins'),
    ],
    coins: [
      ...coinLine('jg13_1', 200, 440, 3),
      ...coinArc('jg13_2', 680, 450, 4, 45),
      ...coinLine('jg13_3', 1450, 330, 3),
      ...coinArc('jg13_4', 1850, 450, 4, 45),
    ],
    chests: [],
    boulders: [
      boulder('b13_1', 1100, 462, -2.6),
      boulder('b13_2', 2300, 462, -2.8),
    ],
    checkpoints: [cp('jg13_cp', 1510, 360)],
    hint: 'Boulders cannot be stopped—jump high over them!'
  },
  {
    id: 14,
    world: 4,
    worldName: 'World 4: the Jungle lands',
    title: 'Fox Territory',
    subtitle: 'Cunning foxes stalk these ruins. Slay them or evade!',
    worldWidth: 2900,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 2750, y: 440 },
    theme: 'jungle',
    platforms: [
      p('jg14_f1', 0, 480, 450, 120, 'ruins'),
      p('jg14_fox1_p', 520, 480, 520, 120, 'ruins'),
      p('jg14_p1', 1110, 410, 140, 24, 'stone'),
      p('jg14_safe', 1320, 340, 160, 24, 'stone'),
      p('jg14_fox2_p', 1550, 480, 600, 120, 'ruins'),
      p('jg14_f2', 2220, 480, 680, 120, 'ruins'),
    ],
    coins: [
      ...coinLine('jg14_1', 200, 440, 3),
      ...coinLine('jg14_2', 1330, 310, 3),
      ...coinLine('jg14_3', 2350, 440, 5),
    ],
    chests: [
      chest('jg14_c1', 1380, 314, 'coins', 30),
    ],
    enemies: [
      fox('jg14_f1', 750, 458, 540, 1020),
      fox('jg14_f2', 1800, 458, 1570, 2120),
      snake('jg14_s1', 2460, 466, 2280, 2680),
    ],
    checkpoints: [cp('jg14_cp', 1180, 410)],
    hint: 'Foxes will charge when they spot you, and jungle snakes inflict venom! Strike with X or K!'
  },
  {
    id: 15,
    world: 4,
    worldName: 'World 4: the Jungle lands',
    title: 'Jungle of Moving Platforms',
    subtitle: 'Cross bubbling magma pits on shifting basalt stone blocks.',
    worldWidth: 3000,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 2850, y: 440 },
    theme: 'jungle',
    platforms: [
      p('jg15_f1', 0, 480, 400, 120, 'ruins'),
      p('jg15_m1', 480, 420, 110, 22, 'stone', { isMoving: true, moveRangeX: 160, moveRangeY: 0, moveSpeed: 1.4, startX: 480, startY: 420 }),
      p('jg15_isle1', 760, 420, 150, 24, 'stone'),
      p('jg15_m2', 980, 330, 110, 22, 'stone', { isMoving: true, moveRangeX: 0, moveRangeY: 80, moveSpeed: 1.3, startX: 980, startY: 330 }),
      p('jg15_isle2', 1190, 340, 280, 24, 'stone'),
      p('jg15_m3', 1540, 380, 110, 22, 'stone', { isMoving: true, moveRangeX: 180, moveRangeY: 0, moveSpeed: 1.5, startX: 1540, startY: 380 }),
      p('jg15_isle3', 1840, 420, 150, 24, 'stone'),
      p('jg15_m4', 2060, 420, 110, 22, 'stone', { isMoving: true, moveRangeX: 150, moveRangeY: 0, moveSpeed: 1.3, startX: 2060, startY: 420 }),
      p('jg15_f2', 2340, 480, 660, 120, 'ruins'),
    ],
    coins: [
      ...coinLine('jg15_1', 200, 440, 3),
      ...coinLine('jg15_2', 1210, 310, 4),
      ...coinLine('jg15_3', 1860, 390, 2),
      ...coinLine('jg15_4', 2450, 440, 4),
    ],
    chests: [],
    enemies: [
      fox('jg15_f1', 1370, 318, 1300, 1450),
      snake('jg15_s1', 2560, 466, 2390, 2790),
    ],
    volcanoes: [
      volcano('v15_1', 780, 388, 1.5, 2.0, 2.2),
      volcano('v15_2', 1860, 388, 1.5, 2.0, 2.2),
    ],
    checkpoints: [cp('jg15_cp', 1225, 340)],
    hint: 'Ride the moving basalt slabs carefully over lava pits.'
  },
  {
    id: 16,
    world: 4,
    worldName: 'World 4: the Jungle lands',
    title: 'The Boulder Run',
    subtitle: 'Outrun and leap over rolling boulders down a steep ruin terrace.',
    worldWidth: 3000,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 2860, y: 440 },
    theme: 'jungle',
    platforms: [
      p('jg16_f1', 0, 480, 420, 120, 'ruins'),
      p('jg16_step1', 500, 480, 550, 120, 'stone'),
      p('jg16_step2', 1130, 440, 500, 120, 'stone'),
      p('jg16_p1', 1685, 380, 185, 24, 'stone'),
      p('jg16_step3', 1910, 480, 550, 120, 'stone'),
      p('jg16_f2', 2530, 480, 470, 120, 'ruins'),
    ],
    coins: [
      ...coinLine('jg16_1', 200, 440, 3),
      ...coinArc('jg16_2', 680, 450, 4, 40),
      ...coinArc('jg16_3', 1300, 410, 4, 40),
      ...coinLine('jg16_4', 2600, 440, 4),
    ],
    chests: [
      chest('jg16_c1', 1815, 354, 'coins', 35),
    ],
    boulders: [
      boulder('b16_1', 1000, 462, -3.0),
      boulder('b16_2', 1580, 422, -3.2),
      boulder('b16_3', 2400, 462, -3.0),
    ],
    enemies: [
      snake('jg16_s1', 2660, 466, 2560, 2810),
    ],
    checkpoints: [cp('jg16_cp', 1725, 380)],
    hint: 'Time your jumps over boulders on every terrace!'
  },
  {
    id: 17,
    world: 4,
    worldName: 'World 4: the Jungle lands',
    title: 'The Fox Ambush',
    subtitle: 'Fox packs prowl the jungle ruins. Hidden treasure awaits aloft!',
    worldWidth: 3100,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 2950, y: 440 },
    theme: 'jungle',
    platforms: [
      p('jg17_f1', 0, 480, 450, 120, 'ruins'),
      p('jg17_f2', 530, 480, 650, 120, 'ruins'),
      p('jg17_high1', 800, 380, 150, 24, 'stone'),
      p('jg17_f3', 1260, 480, 700, 120, 'ruins'),
      p('jg17_high2', 1520, 375, 195, 24, 'stone'),
      p('jg17_f4', 2040, 480, 650, 120, 'ruins'),
      p('jg17_f5', 2760, 480, 340, 120, 'ruins'),
    ],
    coins: [
      ...coinLine('jg17_1', 200, 440, 4),
      ...coinLine('jg17_sec1', 820, 350, 3),
      ...coinLine('jg17_sec2', 1560, 345, 3),
      ...coinLine('jg17_2', 2800, 440, 4),
    ],
    chests: [
      chest('jg17_c1', 850, 354, 'heart', 1),
      chest('jg17_c2', 1660, 349, 'coins', 40),
    ],
    enemies: [
      fox('jg17_f1', 700, 458, 550, 1150),
      fox('jg17_f2', 1450, 458, 1280, 1920),
      fox('jg17_f3', 2250, 458, 2060, 2650),
      snake('jg17_s1', 2440, 466, 2120, 2660),
    ],
    checkpoints: [cp('jg17_cp', 1560, 375)],
    hint: 'Use the stone ledges to avoid ground foxes and claim twin treasure chests.'
  },
  {
    id: 18,
    world: 4,
    worldName: 'World 4: the Jungle lands',
    title: 'Volcano Escape',
    subtitle: 'Rumbling magma vents erupt across the entire escape causeway!',
    worldWidth: 3200,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 3050, y: 440 },
    theme: 'jungle',
    platforms: [
      p('jg18_f1', 0, 480, 420, 120, 'ruins'),
      p('jg18_f2', 500, 480, 450, 120, 'stone'),
      p('jg18_p1', 1010, 410, 130, 24, 'stone'),
      p('jg18_f3', 1200, 480, 480, 120, 'stone'),
      p('jg18_m1', 1740, 420, 110, 22, 'stone', { isMoving: true, moveRangeX: 180, moveRangeY: 0, moveSpeed: 1.5, startX: 1740, startY: 420 }),
      p('jg18_f4', 2080, 480, 520, 120, 'stone'),
      p('jg18_f5', 2680, 480, 520, 120, 'ruins'),
    ],
    coins: [
      ...coinLine('jg18_1', 200, 440, 3),
      ...coinArc('jg18_2', 650, 440, 4, 40),
      ...coinLine('jg18_3', 1350, 440, 3),
      ...coinLine('jg18_4', 2800, 440, 5),
    ],
    chests: [],
    volcanoes: [
      volcano('v18_1', 720, 448, 1.3, 1.8, 2.0),
      volcano('v18_2', 1420, 448, 1.4, 1.9, 2.2),
      volcano('v18_3', 2320, 448, 1.2, 1.7, 2.1),
    ],
    boulders: [
      boulder('b18_1', 900, 462, -2.8),
      boulder('b18_2', 2550, 462, -3.2),
    ],
    enemies: [
      snake('jg18_s1', 1520, 466, 1240, 1650),
      snake('jg18_s2', 2840, 466, 2710, 2990),
    ],
    checkpoints: [cp('jg18_cp', 1075, 410)],
    hint: 'Keep moving! Volcanoes and rolling rocks are relentless!'
  },
  {
    id: 19,
    world: 4,
    worldName: 'World 4: the Jungle lands',
    title: 'The Ultimate Jungle Test',
    subtitle: 'The supreme test of teenage courage! Volcanoes, foxes, and boulders!',
    worldWidth: 3300,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 3150, y: 440 },
    theme: 'jungle',
    platforms: [
      p('jg19_f1', 0, 480, 420, 120, 'ruins'),
      p('jg19_p1', 480, 420, 130, 24, 'stone'),
      p('jg19_f2', 670, 480, 550, 120, 'stone'),
      p('jg19_m1', 1280, 390, 110, 22, 'stone', { isMoving: true, moveRangeX: 160, moveRangeY: 0, moveSpeed: 1.4, startX: 1280, startY: 390 }),
      p('jg19_f3', 1580, 480, 600, 120, 'stone'),
      p('jg19_p2', 2240, 410, 140, 24, 'stone'),
      p('jg19_p3', 2440, 350, 140, 24, 'stone'),
      p('jg19_f4', 2650, 480, 650, 120, 'ruins'),
    ],
    coins: [
      ...coinLine('jg19_1', 200, 440, 4),
      ...coinArc('jg19_2', 800, 440, 4, 35),
      ...coinLine('jg19_3', 1700, 440, 4),
      ...coinLine('jg19_4', 2800, 440, 5),
    ],
    chests: [
      chest('jg19_c1', 2480, 324, 'coins', 50),
    ],
    enemies: [
      fox('jg19_f1', 880, 458, 700, 1180),
      snake('jg19_s1', 940, 466, 720, 1190),
      fox('jg19_f2', 1850, 458, 1620, 2120),
      snake('jg19_s2', 2820, 466, 2690, 3080),
    ],
    volcanoes: [
      volcano('v19_1', 1050, 448, 1.4, 1.9, 2.3),
      volcano('v19_2', 1980, 448, 1.3, 1.8, 2.0),
    ],
    boulders: [
      boulder('b19_1', 1150, 462, -3.0),
      boulder('b19_2', 2100, 462, -3.2),
    ],
    checkpoints: [cp('jg19_cp', 2310, 410)],
    hint: 'Survive this final gauntlet to emerge as a mighty adult chicken!'
  },

  // ================= WORLD 5: THE ADULT SURVIVAL CHALLENGE (Levels 20-29) =================
  {
    id: 20,
    world: 5,
    worldName: 'World 5: the Arctic lands',
    title: 'The Adult Awakening',
    subtitle: 'You are now an adult chicken! Face colossal bears and thunderclouds!',
    worldWidth: 3200,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 3050, y: 440 },
    theme: 'storm',
    platforms: [
      p('st20_f1', 0, 480, 480, 120, 'stone'),
      p('st20_p1', 540, 410, 140, 24, 'stone'),
      p('st20_bear_p', 740, 480, 600, 120, 'stone'),
      p('st20_p2', 1400, 410, 150, 24, 'stone'),
      p('st20_p3', 1620, 350, 150, 24, 'stone'),
      p('st20_f2', 1840, 480, 1360, 120, 'stone'),
    ],
    coins: [
      ...coinLine('st20_1', 200, 440, 4),
      ...coinArc('st20_2', 550, 390, 3, 30),
      ...coinLine('st20_3', 1640, 320, 3),
      ...coinLine('st20_4', 2100, 440, 5),
    ],
    chests: [
      chest('st20_c1', 1660, 324, 'coins', 40),
    ],
    enemies: [
      bear('st20_b1', 980, 444, 760, 1300),
    ],
    thunderclouds: [
      lightning('th20_1', 1050, 160, 1050, 480, 1.6, 0.5, 3.0),
      lightning('th20_2', 2300, 160, 2300, 480, 1.5, 0.5, 2.8),
    ],
    checkpoints: [cp('st20_cp', 1475, 410)],
    hint: 'Bears deal massive damage! Watch the red warning beam before lightning strikes!'
  },
  {
    id: 21,
    world: 5,
    worldName: 'World 5: the Arctic lands',
    title: 'Bear Country',
    subtitle: 'Tread softly across narrow cliffs guarded by mountain bears.',
    worldWidth: 3200,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 3050, y: 440 },
    theme: 'storm',
    platforms: [
      p('st21_f1', 0, 480, 420, 120, 'stone'),
      p('st21_p1', 480, 420, 130, 24, 'stone'),
      p('st21_b1_p', 670, 480, 560, 120, 'stone'),
      p('st21_m1', 1290, 400, 110, 22, 'stone', { isMoving: true, moveRangeX: 160, moveRangeY: 0, moveSpeed: 1.3, startX: 1290, startY: 400 }),
      p('st21_p2', 1560, 350, 195, 24, 'stone'),
      p('st21_b2_p', 1780, 480, 600, 120, 'stone'),
      p('st21_f2', 2440, 480, 760, 120, 'stone'),
    ],
    coins: [
      ...coinLine('st21_1', 200, 440, 3),
      ...coinArc('st21_2', 490, 400, 3, 30),
      ...coinLine('st21_3', 1600, 320, 3),
      ...coinLine('st21_4', 2600, 440, 5),
    ],
    chests: [
      chest('st21_c1', 1700, 324, 'heart', 1),
    ],
    enemies: [
      bear('st21_b1', 900, 444, 700, 1180),
      bear('st21_b2', 2000, 444, 1800, 2330),
    ],
    thunderclouds: [
      lightning('th21_1', 920, 160, 920, 480, 1.5, 0.5, 3.2),
    ],
    checkpoints: [cp('st21_cp', 1600, 350)],
    hint: 'Your fierce Bite can bring bears down, but timing attacks is critical!'
  },
  {
    id: 22,
    world: 5,
    worldName: 'World 5: the Arctic lands',
    title: 'Thunder Valley',
    subtitle: 'Lightning forks relentlessly across the dark canyon floor.',
    worldWidth: 3200,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 3060, y: 440 },
    theme: 'storm',
    platforms: [
      p('st22_f1', 0, 480, 400, 120, 'stone'),
      p('st22_f2', 460, 480, 500, 120, 'stone'),
      p('st22_p1', 1020, 410, 130, 24, 'stone'),
      p('st22_f3', 1210, 480, 550, 120, 'stone'),
      p('st22_p2', 1800, 380, 195, 24, 'stone'),
      p('st22_f4', 2020, 480, 600, 120, 'stone'),
      p('st22_f5', 2680, 480, 520, 120, 'stone'),
    ],
    coins: [
      ...coinLine('st22_1', 180, 440, 3),
      ...coinArc('st22_2', 700, 450, 4, 35),
      ...coinLine('st22_3', 1450, 450, 3),
      ...coinLine('st22_4', 2800, 440, 4),
    ],
    chests: [
      chest('st22_c1', 1940, 354, 'coins', 55),
    ],
    thunderclouds: [
      lightning('th22_1', 680, 160, 680, 480, 1.4, 0.45, 2.5),
      lightning('th22_2', 1450, 160, 1450, 480, 1.3, 0.45, 2.3),
      lightning('th22_3', 2300, 160, 2300, 480, 1.5, 0.45, 2.6),
    ],
    checkpoints: [cp('st22_cp', 1840, 380)],
    hint: 'Get out of the pulsing red strike zone before lightning crashes down!'
  },
  {
    id: 23,
    world: 5,
    worldName: 'World 5: the Arctic lands',
    title: 'The Falling Rocks',
    subtitle: 'Avalanches of boulders cascade down the misty mountain peaks.',
    worldWidth: 3300,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 3150, y: 440 },
    theme: 'storm',
    platforms: [
      p('st23_f1', 0, 480, 420, 120, 'stone'),
      p('st23_step1', 480, 480, 550, 120, 'stone'),
      p('st23_p1', 1090, 420, 140, 24, 'stone'),
      p('st23_step2', 1290, 480, 580, 120, 'stone'),
      p('st23_p2', 1930, 370, 150, 24, 'stone'),
      p('st23_step3', 2140, 480, 600, 120, 'stone'),
      p('st23_f2', 2800, 480, 500, 120, 'stone'),
    ],
    coins: [
      ...coinLine('st23_1', 200, 440, 3),
      ...coinArc('st23_2', 720, 450, 4, 40),
      ...coinLine('st23_3', 1950, 340, 3),
      ...coinLine('st23_4', 2900, 440, 4),
    ],
    chests: [],
    boulders: [
      boulder('b23_1', 980, 462, -3.2),
      boulder('b23_2', 1820, 462, -3.4),
      boulder('b23_3', 2680, 462, -3.2),
    ],
    enemies: [
      bear('st23_b1', 1500, 444, 1320, 1800),
    ],
    checkpoints: [cp('st23_cp', 2005, 370)],
    hint: 'Boulders and a raging bear share the mountain trail. High jumps are essential!'
  },
  {
    id: 24,
    world: 5,
    worldName: 'World 5: the Arctic lands',
    title: 'The Storm Bridge',
    subtitle: 'Traverse floating sky bridges while lightning strikes from above.',
    worldWidth: 3300,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 3150, y: 440 },
    theme: 'storm',
    platforms: [
      p('st24_f1', 0, 480, 400, 120, 'stone'),
      p('st24_m1', 470, 410, 110, 22, 'stone', { isMoving: true, moveRangeX: 160, moveRangeY: 0, moveSpeed: 1.4, startX: 470, startY: 410 }),
      p('st24_isle1', 750, 410, 140, 24, 'stone'),
      p('st24_m2', 960, 320, 110, 22, 'stone', { isMoving: true, moveRangeX: 0, moveRangeY: 80, moveSpeed: 1.3, startX: 960, startY: 320 }),
      p('st24_isle2', 1170, 330, 240, 24, 'stone'),
      p('st24_m3', 1480, 370, 110, 22, 'stone', { isMoving: true, moveRangeX: 180, moveRangeY: 0, moveSpeed: 1.5, startX: 1480, startY: 370 }),
      p('st24_isle3', 1780, 410, 140, 24, 'stone'),
      p('st24_m4', 1990, 410, 110, 22, 'stone', { isMoving: true, moveRangeX: 160, moveRangeY: 0, moveSpeed: 1.4, startX: 1990, startY: 410 }),
      p('st24_f2', 2270, 480, 1030, 120, 'stone'),
    ],
    coins: [
      ...coinLine('st24_1', 200, 440, 3),
      ...coinLine('st24_2', 1190, 300, 3),
      ...coinLine('st24_3', 1800, 380, 2),
      ...coinLine('st24_4', 2450, 440, 5),
    ],
    chests: [
      chest('st24_c1', 1230, 304, 'coins', 55),
    ],
    thunderclouds: [
      lightning('th24_1', 750, 160, 750, 410, 1.5, 0.45, 2.7),
      lightning('th24_2', 1780, 160, 1780, 410, 1.5, 0.45, 2.7),
      lightning('th24_3', 2700, 160, 2700, 480, 1.4, 0.45, 2.5),
    ],
    checkpoints: [cp('st24_cp', 1355, 330)],
    hint: 'Do not linger on island perches when thunderclouds gather overhead!'
  },
  {
    id: 25,
    world: 5,
    worldName: 'World 5: the Arctic lands',
    title: 'The Impossible Climb',
    subtitle: 'Towering cliff ledges and sheer vertical drops test your resolve.',
    worldWidth: 3400,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 3250, y: 280 },
    theme: 'storm',
    platforms: [
      p('st25_f1', 0, 480, 400, 120, 'stone'),
      p('st25_p1', 460, 420, 120, 22, 'stone'),
      p('st25_p2', 640, 360, 120, 22, 'stone'),
      p('st25_p3', 820, 300, 120, 22, 'stone'),
      p('st25_p4', 1000, 240, 140, 22, 'stone'),
      p('st25_m1', 1210, 240, 100, 20, 'stone', { isMoving: true, moveRangeX: 140, moveRangeY: 0, moveSpeed: 1.4, startX: 1210, startY: 240 }),
      p('st25_p5', 1400, 240, 195, 22, 'stone'),
      p('st25_p6', 1630, 300, 120, 22, 'stone'),
      p('st25_p7', 1820, 360, 120, 22, 'stone'),
      p('st25_p8', 2010, 420, 140, 22, 'stone'),
      p('st25_f2', 2220, 480, 500, 120, 'stone'),
      p('st25_p9', 2780, 410, 120, 22, 'stone'),
      p('st25_p10', 2960, 340, 140, 22, 'stone'),
      p('st25_exit_p', 3160, 320, 240, 280, 'stone'),
    ],
    coins: [
      ...coinArc('st25_1', 470, 400, 3, 30),
      ...coinArc('st25_2', 830, 280, 3, 30),
      ...coinLine('st25_3', 1440, 210, 3),
      ...coinLine('st25_4', 2300, 440, 4),
    ],
    chests: [
      chest('st25_c1', 1540, 214, 'coins', 50),
    ],
    enemies: [
      bear('st25_b1', 2400, 444, 2240, 2680),
    ],
    thunderclouds: [
      lightning('th25_1', 1000, 100, 1000, 240, 1.6, 0.45, 3.0),
    ],
    checkpoints: [cp('st25_cp', 1440, 240)],
    hint: 'Climb step by step. A missed jump means a long plunge!'
  },
  {
    id: 26,
    world: 5,
    worldName: 'World 5: the Arctic lands',
    title: 'The Bear Ambush',
    subtitle: 'Grizzly bears block the mountain pass. Slay or outsmart them!',
    worldWidth: 3400,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 3250, y: 440 },
    theme: 'storm',
    platforms: [
      p('st26_f1', 0, 480, 420, 120, 'stone'),
      p('st26_b1_p', 490, 480, 600, 120, 'stone'),
      p('st26_high1', 750, 330, 140, 24, 'stone'),
      p('st26_b2_p', 1160, 480, 650, 120, 'stone'),
      p('st26_high2', 1400, 320, 195, 24, 'stone'),
      p('st26_b3_p', 1880, 480, 650, 120, 'stone'),
      p('st26_f2', 2600, 480, 800, 120, 'stone'),
    ],
    coins: [
      ...coinLine('st26_1', 200, 440, 3),
      ...coinLine('st26_sec1', 770, 300, 3),
      ...coinLine('st26_sec2', 1440, 290, 3),
      ...coinLine('st26_2', 2700, 440, 5),
    ],
    chests: [
      chest('st26_c1', 800, 304, 'heart', 1),
      chest('st26_c2', 1540, 294, 'coins', 45),
    ],
    enemies: [
      bear('st26_b1', 700, 444, 510, 1050),
      bear('st26_b2', 1380, 444, 1180, 1780),
      bear('st26_b3', 2100, 444, 1900, 2500),
    ],
    checkpoints: [cp('st26_cp', 1440, 320)],
    hint: 'Use the elevated ledges to bypass bears safely or strike from above!'
  },
  {
    id: 27,
    world: 5,
    worldName: 'World 5: the Arctic lands',
    title: 'The Thunderstorm Run',
    subtitle: 'Lightning, falling rocks, and collapsing platforms in a tempest!',
    worldWidth: 3500,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 3350, y: 440 },
    theme: 'storm',
    platforms: [
      p('st27_f1', 0, 480, 400, 120, 'stone'),
      p('st27_step1', 470, 480, 500, 120, 'stone'),
      p('st27_m1', 1040, 410, 110, 22, 'stone', { isMoving: true, moveRangeX: 160, moveRangeY: 0, moveSpeed: 1.4, startX: 1040, startY: 410 }),
      p('st27_step2', 1330, 480, 550, 120, 'stone'),
      p('st27_p1', 1940, 380, 140, 24, 'stone'),
      p('st27_m2', 2150, 380, 110, 22, 'stone', { isMoving: true, moveRangeX: 160, moveRangeY: 0, moveSpeed: 1.5, startX: 2150, startY: 380 }),
      p('st27_step3', 2440, 480, 500, 120, 'stone'),
      p('st27_f2', 3010, 480, 490, 120, 'stone'),
    ],
    coins: [
      ...coinLine('st27_1', 200, 440, 3),
      ...coinArc('st27_2', 680, 450, 4, 35),
      ...coinLine('st27_3', 1500, 450, 3),
      ...coinLine('st27_4', 3100, 440, 4),
    ],
    chests: [],
    thunderclouds: [
      lightning('th27_1', 700, 160, 700, 480, 1.3, 0.4, 2.2),
      lightning('th27_2', 1580, 160, 1580, 480, 1.4, 0.4, 2.4),
      lightning('th27_3', 2650, 160, 2650, 480, 1.3, 0.4, 2.2),
    ],
    boulders: [
      boulder('b27_1', 920, 462, -3.2),
      boulder('b27_2', 2880, 462, -3.4),
    ],
    checkpoints: [cp('st27_cp', 2010, 380)],
    hint: 'Never stop running when the clouds begin to flash!'
  },
  {
    id: 28,
    world: 5,
    worldName: 'World 5: the Arctic lands',
    title: 'The Super Impossible Challenge',
    subtitle: 'Extremely difficult! Bears, lightning, precision jumps, and narrow perches.',
    worldWidth: 3600,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 3450, y: 440 },
    theme: 'storm',
    platforms: [
      p('st28_f1', 0, 480, 380, 120, 'stone'),
      p('st28_p1', 440, 420, 95, 20, 'stone'),
      p('st28_m1', 590, 380, 90, 20, 'stone', { isMoving: true, moveRangeX: 140, moveRangeY: 0, moveSpeed: 1.5, startX: 590, startY: 380 }),
      p('st28_p2', 800, 340, 95, 20, 'stone'),
      p('st28_bear_p1', 960, 480, 480, 120, 'stone'),
      p('st28_p3', 1500, 410, 95, 20, 'stone'),
      p('st28_m2', 1660, 320, 90, 20, 'stone', { isMoving: true, moveRangeX: 0, moveRangeY: 80, moveSpeed: 1.4, startX: 1660, startY: 320 }),
      p('st28_p4', 1830, 320, 155, 20, 'stone'),
      p('st28_bear_p2', 2000, 480, 520, 120, 'stone'),
      p('st28_m3', 2590, 410, 95, 20, 'stone', { isMoving: true, moveRangeX: 160, moveRangeY: 0, moveSpeed: 1.6, startX: 2590, startY: 410 }),
      p('st28_p5', 2880, 370, 95, 20, 'stone'),
      p('st28_f2', 3050, 480, 550, 120, 'stone'),
    ],
    coins: [
      ...coinArc('st28_1', 450, 400, 3, 30),
      ...coinLine('st28_2', 1000, 450, 3),
      ...coinLine('st28_3', 1840, 290, 2),
      ...coinLine('st28_4', 3150, 440, 5),
    ],
    chests: [
      chest('st28_c1', 1938, 294, 'heart', 1),
    ],
    enemies: [
      bear('st28_b1', 1150, 444, 980, 1400),
      bear('st28_b2', 2220, 444, 2020, 2480),
    ],
    thunderclouds: [
      lightning('th28_1', 1180, 160, 1180, 480, 1.3, 0.4, 2.3),
      lightning('th28_2', 2240, 160, 2240, 480, 1.3, 0.4, 2.3),
      lightning('th28_3', 3200, 160, 3200, 480, 1.4, 0.4, 2.5),
    ],
    boulders: [
      boulder('b28_1', 1380, 462, -3.2),
      boulder('b28_2', 2460, 462, -3.4),
    ],
    checkpoints: [
      cp('st28_cp1', 848, 340),
      cp('st28_cp2', 1865, 320),
    ],
    hint: 'Checkpoints will save your progress across this brutal trial!'
  },
  {
    id: 29,
    world: 5,
    worldName: 'World 5: the Arctic lands',
    title: 'The Last Test',
    subtitle: 'The darkest night before dawn. Break through to the Green Fields!',
    worldWidth: 3700,
    worldHeight: 600,
    spawnPoint: { x: 100, y: 440 },
    exitPoint: { x: 3550, y: 440 },
    theme: 'storm',
    platforms: [
      p('st29_f1', 0, 480, 400, 120, 'stone'),
      p('st29_p1', 460, 420, 110, 22, 'stone'),
      p('st29_step1', 630, 480, 550, 120, 'stone'),
      p('st29_m1', 1240, 390, 100, 20, 'stone', { isMoving: true, moveRangeX: 160, moveRangeY: 0, moveSpeed: 1.5, startX: 1240, startY: 390 }),
      p('st29_step2', 1530, 480, 600, 120, 'stone'),
      p('st29_p2', 2180, 400, 175, 22, 'stone'),
      p('st29_m2', 2380, 320, 100, 20, 'stone', { isMoving: true, moveRangeX: 0, moveRangeY: 80, moveSpeed: 1.4, startX: 2380, startY: 320 }),
      p('st29_step3', 2560, 480, 550, 120, 'stone'),
      p('st29_f2', 3170, 480, 530, 120, 'stone'),
    ],
    coins: [
      ...coinLine('st29_1', 200, 440, 4),
      ...coinArc('st29_2', 800, 450, 4, 35),
      ...coinLine('st29_3', 1700, 450, 3),
      ...coinLine('st29_4', 3300, 440, 5),
    ],
    chests: [
      chest('st29_c1', 2305, 374, 'coins', 60),
    ],
    enemies: [
      bear('st29_b1', 850, 444, 650, 1140),
      bear('st29_b2', 1840, 444, 1680, 2090),
    ],
    thunderclouds: [
      lightning('th29_1', 880, 160, 880, 480, 1.3, 0.4, 2.1),
      lightning('th29_2', 1820, 160, 1820, 480, 1.3, 0.4, 2.1),
      lightning('th29_3', 2800, 160, 2800, 480, 1.3, 0.4, 2.1),
    ],
    boulders: [
      boulder('b29_1', 1100, 462, -3.2),
      boulder('b29_2', 3050, 462, -3.4),
    ],
    checkpoints: [
      cp('st29_cp1', 1580, 480),
      cp('st29_cp2', 2220, 400),
    ],
    hint: 'Victory is in sight! The green fields lie just beyond the mountain gate!'
  },

  // ================= WORLD 6: THE BOSS (Level 30 - Cockatrice Boss) =================
  {
    id: 30,
    world: 6,
    worldName: 'the Boss',
    title: 'The Cockatrice Lair',
    subtitle: 'who dares enter my realm? Defeat the legendary Cockatrice!',
    worldWidth: 1600,
    worldHeight: 600,
    spawnPoint: { x: 140, y: 420 },
    exitPoint: { x: 1460, y: 420 },
    theme: 'fields',
    platforms: [
      // One giant continuous land platform across the entire arena so players can never fall in gaps
      p('gf30_giant_land', 0, 460, 1600, 140, 'grass'),
    ],
    coins: [],
    chests: [],
    checkpoints: [],
    silkieSam: {
      x: -48,
      y: 432,
      vx: 0,
      vy: 0,
      targetY: 432,
      state: 'waiting',
      dialogueTimer: 0,
      dialogueCharIndex: 0,
      speechText: '',
      shieldDropped: false,
      shieldX: 220,
      shieldY: 432,
      shieldVy: 0,
      shieldCollected: false,
      swordDropped: false,
      swordX: 256,
      swordY: 432,
      swordVy: 0,
      swordCollected: false,
      wingAngle: 0,
    },
    cockatrice: {
      id: 'boss_cockatrice',
      x: 470,
      y: 130,
      vx: 0,
      vy: 0,
      width: 240,
      height: 190,
      health: 200,
      maxHealth: 200,
      phase: 1,
      rageMode: 'sky rage',
      burntMarksCount: 0,
      state: 'intro_dialogue',
      stateTimer: 0,
      dialogueIndex: 0,
      dialogueCharIndex: 0,
      dialogueTimer: 0,
      stunHitsNeeded: 3,
      stunTimer: 0,
      maxStunTime: 11,
      facing: 'left',
      targetX: 470,
      targetY: 130,
      fireProjectiles: [],
      biteTargetX: 0,
      biteTargetY: 0,
      animTimer: 0,
      invulnerableTimer: 0,
      wingAngle: 0,
      jawOpen: 0,
      bittenLandCraters: [],
      summonWaveIndex: 0,
      attacksSinceSummon: 0,
    },
    hint: 'Hold S or Down Arrow to block the Inferno Flame! Hit his Gold Crown ONLY when he slashes his claws or bites with his fangs — dodge Stomp, 360 Tail Whip, and Fire Beam!'
  },
  // =========================================================================
  // WORLD 7: the Desert lands (Stages 31 - 35)
  // Shield snatched by Falcon in Level 31 cutscene! Crouch (Down Arrow / S) to dodge Falcons.
  // Peaceful Sand Cats (adults + babies) walk, rest, and eat meat on desert bones.
  // =========================================================================
  ...[
    {
      id: 31,
      title: 'Sunscorch Dunes',
      subtitle: 'Watch the skies — hold ▼ Down to crouch under swooping Falcons!',
      worldWidth: 2600,
      hasCutscene: true,
      falconXs: [820, 1480, 2080],
      sandCatSpots: [
        { x: 480, left: 360, right: 640, y: 460, boneX: 540, baby: false, variant: 0 },
        { x: 520, left: 390, right: 620, y: 460, boneX: 540, baby: true, variant: 1 },
        { x: 1620, left: 1500, right: 1790, y: 460, boneX: 1670, baby: false, variant: 2 },
        { x: 1655, left: 1520, right: 1770, y: 460, boneX: 1670, baby: true, variant: 0 },
      ],
      snakeXs: [1150],
    },
    {
      id: 32,
      title: 'Oasis Bone Trail',
      subtitle: 'Travel light without your shield across sun-bleached mesas',
      worldWidth: 2700,
      hasCutscene: false,
      falconXs: [720, 1280, 1840, 2280],
      sandCatSpots: [
        { x: 430, left: 310, right: 590, y: 460, boneX: 480, baby: false, variant: 1 },
        { x: 465, left: 330, right: 570, y: 460, boneX: 480, baby: true, variant: 2 },
        { x: 1450, left: 1330, right: 1620, y: 460, boneX: 1510, baby: false, variant: 0 },
        { x: 2050, left: 1930, right: 2210, y: 460, boneX: 2110, baby: true, variant: 1 },
      ],
      snakeXs: [980, 1740],
    },
    {
      id: 33,
      title: 'Sandstone Canyon',
      subtitle: 'Time your crouches between mesa leaps as Falcons dive low',
      worldWidth: 2800,
      hasCutscene: false,
      falconXs: [680, 1180, 1680, 2180],
      sandCatSpots: [
        { x: 520, left: 400, right: 660, y: 460, boneX: 560, baby: false, variant: 2 },
        { x: 550, left: 420, right: 650, y: 460, boneX: 560, baby: true, variant: 0 },
        { x: 1890, left: 1760, right: 2040, y: 460, boneX: 1920, baby: false, variant: 1 },
        { x: 1920, left: 1780, right: 2020, y: 460, boneX: 1920, baby: true, variant: 2 },
      ],
      snakeXs: [1040, 1520, 2320],
    },
    {
      id: 34,
      title: "Pharaoh's Ruin Ridge",
      subtitle: 'Ancient sandstone bridges patrolled by sharp-eyed raptors',
      worldWidth: 2900,
      hasCutscene: false,
      falconXs: [640, 1120, 1620, 2080, 2460],
      sandCatSpots: [
        { x: 450, left: 340, right: 600, y: 460, boneX: 495, baby: false, variant: 0 },
        { x: 485, left: 360, right: 590, y: 460, boneX: 495, baby: true, variant: 1 },
        { x: 1420, left: 1300, right: 1580, y: 460, boneX: 1470, baby: false, variant: 2 },
        { x: 2280, left: 2150, right: 2420, y: 460, boneX: 2310, baby: true, variant: 0 },
      ],
      snakeXs: [920, 1820, 2240],
    },
    {
      id: 35,
      title: 'Mirage Citadel Pass',
      subtitle: 'Outsmart the Desert Falcons and reach the breezy coast ahead!',
      worldWidth: 3000,
      hasCutscene: false,
      falconXs: [620, 1080, 1540, 1980, 2420],
      sandCatSpots: [
        { x: 420, left: 300, right: 580, y: 460, boneX: 465, baby: false, variant: 1 },
        { x: 455, left: 320, right: 560, y: 460, boneX: 465, baby: true, variant: 2 },
        { x: 1350, left: 1230, right: 1500, y: 460, boneX: 1390, baby: false, variant: 0 },
        { x: 1385, left: 1250, right: 1490, y: 460, boneX: 1390, baby: true, variant: 1 },
        { x: 2180, left: 2060, right: 2340, y: 460, boneX: 2230, baby: false, variant: 2 },
      ],
      snakeXs: [880, 1740, 2580],
    },
  ].map((spec, idx): LevelConfig => {
    const w = spec.worldWidth;
    const platforms: LevelConfig['platforms'] = [
      { id: `d${spec.id}_g1`, x: 0, y: 460, width: 760, height: 80, type: 'stone' },
      { id: `d${spec.id}_g2`, x: 860, y: 460, width: 420, height: 80, type: 'stone' },
      { id: `d${spec.id}_g3`, x: 1360, y: 460, width: 520, height: 80, type: 'stone' },
      { id: `d${spec.id}_g4`, x: 1960, y: 460, width: w - 1960, height: 80, type: 'stone' },
      // Sandstone elevated mesas & faster moving bridge platforms aligned between the floating small lands
      { id: `d${spec.id}_m1`, x: 580, y: 360, width: 150, height: 24, type: 'ruins', oneWay: true },
      { id: `d${spec.id}_m2`, x: 820, y: 342, startX: 820, startY: 342, width: 112, height: 22, type: 'bridge', isMoving: true, moveRangeX: 68, moveRangeY: idx >= 2 ? 16 : 0, moveSpeed: 2.35, oneWay: true },
      { id: `d${spec.id}_m3`, x: 1020, y: 335, width: 165, height: 24, type: 'ruins', oneWay: true },
      { id: `d${spec.id}_m4`, x: 1540, y: 350, width: 170, height: 24, type: 'ruins', oneWay: true },
      { id: `d${spec.id}_m5`, x: 1875, y: 344, startX: 1875, startY: 344, width: 120, height: 22, type: 'bridge', isMoving: true, moveRangeX: 115, moveRangeY: 0, moveSpeed: 2.55, oneWay: true },
      { id: `d${spec.id}_m6`, x: 2160, y: 345, width: 165, height: 24, type: 'ruins', oneWay: true },
    ];

    // Properly placed Desert Lands coins along flat ground stretches, jump arcs, floating small lands & moving platforms
    const desertCoinSpots: Array<{ x: number; y: number }> = [
      // Opening flat desert stretch (g1: 0..760)
      { x: 255, y: 424 },
      { x: 300, y: 424 },
      { x: 345, y: 424 },
      // Floating small land m1 (580..730, y=360)
      { x: 615, y: 326 },
      { x: 655, y: 326 },
      { x: 695, y: 326 },
      // Above moving bridge m2 (aligned between m1 & m3)
      { x: 850, y: 304 },
      { x: 895, y: 304 },
      // Floating small land m3 (1020..1185, y=335)
      { x: 1060, y: 300 },
      { x: 1102, y: 300 },
      { x: 1144, y: 300 },
      // Jump arc across pit between g2 (1280) and g3 (1360)
      { x: 1235, y: 424 },
      { x: 1320, y: 388 },
      { x: 1405, y: 424 },
      // Floating small land m4 (1540..1710, y=350)
      { x: 1580, y: 316 },
      { x: 1625, y: 316 },
      { x: 1670, y: 316 },
      // Above moving bridge m5 (aligned between m4 & m6)
      { x: 1915, y: 304 },
      { x: 1960, y: 304 },
      // Floating small land m6 (2160..2325, y=345)
      { x: 2200, y: 310 },
      { x: 2242, y: 310 },
      { x: 2284, y: 310 },
      // Final desert road sprint on g4
      { x: 2395, y: 424 },
      { x: 2440, y: 424 },
      ...(w >= 2750 ? [{ x: 2560, y: 424 }, { x: 2605, y: 424 }] : []),
      ...(w >= 2950 ? [{ x: 2740, y: 424 }, { x: 2785, y: 424 }] : []),
    ];

    const coins: LevelConfig['coins'] = desertCoinSpots
      .filter(pt => pt.x < w - 180)
      .map((pt, cIdx) => ({
        id: `c_d${spec.id}_${cIdx}`,
        x: pt.x,
        y: pt.y,
        collected: false,
        radius: 10,
        animOffset: (cIdx % 7) * 0.4,
      }));

    // Sand Cats & sun-bleached bones live along the warm golden background dune ridge!
    const bgDuneY = 418;
    const boneMap = new Map<string, { id: string; x: number; y: number; meatRemaining: number }>();
    spec.sandCatSpots.forEach((sc, bIdx) => {
      const key = `${sc.boneX}_${bgDuneY}`;
      if (!boneMap.has(key)) {
        boneMap.set(key, {
          id: `bone_${spec.id}_${bIdx}`,
          x: sc.boneX,
          y: bgDuneY,
          meatRemaining: 100,
        });
      }
    });
    const desertBones = Array.from(boneMap.values());

    const sandCats = spec.sandCatSpots.map((sc, sIdx) => ({
      id: `sandcat_${spec.id}_${sIdx}`,
      x: sc.x,
      y: bgDuneY,
      vx: 0,
      patrolLeft: sc.left,
      patrolRight: sc.right,
      facing: (sIdx % 2 === 0 ? 'right' : 'left') as 'left' | 'right',
      state: (sIdx % 3 === 0 ? 'eat' : sIdx % 3 === 1 ? 'walk' : 'rest') as 'walk' | 'rest' | 'eat',
      stateTimer: 2.2 + (sIdx % 3) * 1.1,
      animTimer: sIdx * 0.9,
      isBaby: sc.baby,
      variantIndex: sc.variant,
      targetBoneId: boneMap.get(`${sc.boneX}_${bgDuneY}`)?.id,
    }));

    const falcons = spec.falconXs.map((fx, fIdx) => ({
      id: `falcon_${spec.id}_${fIdx}`,
      x: fx,
      y: 112 + (fIdx % 2) * 24,
      vx: 0,
      vy: 0,
      width: 48,
      height: 30,
      homeX: fx,
      homeY: 112 + (fIdx % 2) * 24,
      patrolRange: 170,
      facing: (fIdx % 2 === 0 ? 'left' : 'right') as 'left' | 'right',
      state: 'soaring' as const,
      timer: 1.4 + fIdx * 0.5,
      targetX: fx,
      targetY: 420,
      swoopStartX: fx,
      swoopStartY: 120,
      swoopLowY: 422,
      wingPhase: fIdx * 1.3,
      health: 5,
      maxHealth: 5,
      hurtTimer: 0,
      variantIndex: (fIdx + idx) % 4,
      dodgedThisSwoop: false,
    }));

    const enemies: LevelConfig['enemies'] = spec.snakeXs.map((sx, eIdx) => ({
      id: `dsnake_${spec.id}_${eIdx}`,
      type: 'snake' as const,
      x: sx,
      y: 444,
      vx: 0,
      vy: 0,
      width: 38,
      height: 16,
      patrolLeft: sx - 90,
      patrolRight: sx + 110,
      facing: 'left' as const,
      health: 3,
      maxHealth: 3,
      speed: 1.45 + idx * 0.08,
      damage: 1,
      state: 'patrol' as const,
      detectionRadius: 190,
      isGrounded: true,
      animTimer: eIdx * 0.7,
      hurtTimer: 0,
    }));

    // Prickly Desert Cactuses (Saguaro Giant, Prickly Pear, and Golden Barrel) placed on open flat desert ground stretches!
    const cactiLayouts: Array<Array<{ x: number; y: number; variant: 0 | 1 | 2; flower?: boolean }>> = [
      // Stage 31: Open flat desert sand cactuses
      [
        { x: 455, y: 460, variant: 1, flower: true },
        { x: 1010, y: 460, variant: 0, flower: true },
        { x: 1610, y: 460, variant: 2, flower: true },
        { x: 2120, y: 460, variant: 0, flower: false },
      ],
      // Stage 32: Open desert trail cactuses
      [
        { x: 430, y: 460, variant: 0, flower: true },
        { x: 635, y: 460, variant: 2, flower: true },
        { x: 1070, y: 460, variant: 1, flower: true },
        { x: 1580, y: 460, variant: 2, flower: true },
        { x: 2260, y: 460, variant: 0, flower: true },
      ],
      // Stage 33: Open canyon floor cactuses
      [
        { x: 410, y: 460, variant: 1, flower: true },
        { x: 620, y: 460, variant: 0, flower: false },
        { x: 1085, y: 460, variant: 2, flower: true },
        { x: 1630, y: 460, variant: 0, flower: true },
        { x: 2110, y: 460, variant: 1, flower: true },
        { x: 2490, y: 460, variant: 2, flower: true },
      ],
      // Stage 34: Open Pharaoh's ridge ground cactuses
      [
        { x: 435, y: 460, variant: 0, flower: true },
        { x: 645, y: 460, variant: 1, flower: true },
        { x: 1065, y: 460, variant: 0, flower: false },
        { x: 1550, y: 460, variant: 2, flower: true },
        { x: 1735, y: 460, variant: 1, flower: true },
        { x: 2345, y: 460, variant: 0, flower: true },
      ],
      // Stage 35: Open Mirage Pass ground cactuses
      [
        { x: 405, y: 460, variant: 2, flower: true },
        { x: 625, y: 460, variant: 0, flower: true },
        { x: 1095, y: 460, variant: 1, flower: true },
        { x: 1535, y: 460, variant: 2, flower: true },
        { x: 1730, y: 460, variant: 0, flower: true },
        { x: 2140, y: 460, variant: 1, flower: true },
        { x: 2610, y: 460, variant: 0, flower: true },
      ],
    ];

    const cacti = (cactiLayouts[idx] || cactiLayouts[0]).map((c, cIdx) => {
      const dims =
        c.variant === 0
          ? { width: 32, height: 50 } // Saguaro Giant
          : c.variant === 1
            ? { width: 34, height: 34 } // Prickly Pear
            : { width: 28, height: 26 }; // Golden Barrel
      return {
        id: `cactus_${spec.id}_${cIdx}`,
        x: c.x,
        y: c.y,
        width: dims.width,
        height: dims.height,
        variant: c.variant,
        hasFlower: c.flower ?? true,
        hitCooldown: 0,
      };
    });

    return {
      id: spec.id,
      world: 7,
      worldName: 'the Desert lands',
      title: spec.title,
      subtitle: spec.subtitle,
      worldWidth: w,
      worldHeight: 540,
      spawnPoint: { x: 90, y: 400 },
      exitPoint: { x: w - 110, y: 392 },
      theme: 'desert',
      platforms,
      coins,
      chests: [
        // Standalone Dune Chests sitting openly on elevated sandstone mesas (no brush needed!)
        {
          id: `ch_d${spec.id}_1`,
          x: 1085,
          y: 303,
          width: 36,
          height: 32,
          opened: false,
          rewardType: idx % 2 === 0 ? 'coins' : 'heart',
          rewardAmount: idx % 2 === 0 ? 55 : 1,
          animProgress: 0,
          isDigSite: false,
          digProgress: 0,
        },
        {
          id: `ch_d${spec.id}_2`,
          x: 2225,
          y: 313,
          width: 36,
          height: 32,
          opened: false,
          rewardType: 'coins',
          rewardAmount: idx === 2 || idx === 4 ? 85 : 65,
          animProgress: 0,
          isDigSite: false,
          digProgress: 0,
        },
        // Separate Buried Dig Spots on open desert ground (excavated with the Archaeology Brush!)
        {
          id: `dig_d${spec.id}_1`,
          x: 1195,
          y: 428,
          width: 36,
          height: 32,
          opened: false,
          rewardType: idx % 2 === 0 ? 'coins' : 'heart',
          rewardAmount: idx % 2 === 0 ? 45 : 1,
          animProgress: 0,
          isDigSite: true,
          digProgress: 0,
        },
        {
          id: `dig_d${spec.id}_2`,
          x: 1800,
          y: 428,
          width: 36,
          height: 32,
          opened: false,
          rewardType: 'coins',
          rewardAmount: idx === 2 || idx === 4 ? 75 : 55,
          animProgress: 0,
          isDigSite: true,
          digProgress: 0,
        },
      ],
      checkpoints: [
        { id: `cp_d${spec.id}_1`, x: 1460, y: 460, reached: false },
      ],
      enemies,
      falcons,
      sandCats,
      desertBones,
      cacti,
      ...(spec.id === 31 ? { brushPickup: { x: 185, y: 460, taken: false } } : {}),
      hasShieldSnatchCutscene: spec.hasCutscene,
      hint: spec.hasCutscene
        ? 'A Falcon snatched your Shield! Grab the Archaeology Brush ahead, hold ▼ Down to CROUCH under Falcons, and brush desert mounds (X)!'
        : 'Hold ▼ Down to crouch under Falcons, leap over prickly Desert Cactuses, and spot Sand Cats roaming by the pyramids!',
    };
  }),

  // =========================================================================
  // WORLD 8: Peckerin Coast (Stages 36 - 40)
  // Grab the axe from the stump -> chop trees (falling animation!) -> collect wood
  // -> build raft -> push raft into sea -> sail & dodge sea rocks + sharks with friendly seagulls!
  // =========================================================================
  ...[
    {
      id: 36,
      title: 'Driftwood Cove',
      subtitle: 'Grab the axe, chop trees for your raft, and chop 2 tree stumps to carve a paddle!',
      worldWidth: 3200,
      treeXs: [315, 430, 545],
      woodTarget: 3,
      rockSpecs: [
        { x: 1180, laneY: -78 },
        { x: 1470, laneY: 74 },
        { x: 1760, laneY: -18 },
        { x: 2070, laneY: 88 },
        { x: 2370, laneY: -86 },
        { x: 2640, laneY: 32 },
      ],
      sharkRanges: [
        { left: 1240, right: 1760 },
        { left: 2020, right: 2620 },
      ],
      seagullCount: 4,
    },
    {
      id: 37,
      title: 'Barnacle Reef',
      subtitle: 'Stay aboard your raft and weave past jagged reef rocks & prowling Sharks!',
      worldWidth: 3250,
      treeXs: [],
      woodTarget: 0,
      rockSpecs: [
        { x: 640, laneY: 72 },
        { x: 910, laneY: -86 },
        { x: 1160, laneY: 14 },
        { x: 1430, laneY: -94 },
        { x: 1680, laneY: 84 },
        { x: 1950, laneY: -30 },
        { x: 2220, laneY: 92 },
        { x: 2510, laneY: -70 },
      ],
      sharkRanges: [
        { left: 700, right: 1220 },
        { left: 1340, right: 1920 },
        { left: 2040, right: 2620 },
      ],
      seagullCount: 5,
    },
    {
      id: 38,
      title: 'Pelican Shoals',
      subtitle: 'Sail your raft across rocky shoals with crabs perched on the reefs!',
      worldWidth: 3450,
      treeXs: [],
      woodTarget: 0,
      rockSpecs: [
        { x: 640, laneY: -88 },
        { x: 890, laneY: 68 },
        { x: 1150, laneY: -34 },
        { x: 1400, laneY: 94 },
        { x: 1650, laneY: -92 },
        { x: 1900, laneY: 26 },
        { x: 2160, laneY: -80 },
        { x: 2430, laneY: 88 },
        { x: 2720, laneY: -36 },
      ],
      sharkRanges: [
        { left: 720, right: 1240 },
        { left: 1320, right: 1840 },
        { left: 1920, right: 2440 },
        { left: 2480, right: 2880 },
      ],
      seagullCount: 5,
    },
    {
      id: 39,
      title: 'Sharkfin Strait',
      subtitle: 'Keen sharks stalk the strait — steer ▲▼ on your raft or slash lunging fins!',
      worldWidth: 3650,
      treeXs: [],
      woodTarget: 0,
      rockSpecs: [
        { x: 620, laneY: 0 },
        { x: 860, laneY: -94 },
        { x: 1090, laneY: 88 },
        { x: 1330, laneY: -50 },
        { x: 1580, laneY: 76 },
        { x: 1810, laneY: -96 },
        { x: 2050, laneY: 32 },
        { x: 2290, laneY: -84 },
        { x: 2540, laneY: 92 },
        { x: 2790, laneY: -38 },
        { x: 3020, laneY: 68 },
      ],
      sharkRanges: [
        { left: 680, right: 1180 },
        { left: 1260, right: 1780 },
        { left: 1840, right: 2360 },
        { left: 2400, right: 2900 },
        { left: 2800, right: 3180 },
      ],
      seagullCount: 6,
    },
    {
      id: 40,
      title: 'Peckerin Horizon',
      subtitle: 'Paddle your raft across the final stretch of Peckerin Coast through open waters!',
      worldWidth: 3850,
      treeXs: [],
      woodTarget: 0,
      rockSpecs: [
        { x: 620, laneY: -88 },
        { x: 860, laneY: 82 },
        { x: 1090, laneY: -18 },
        { x: 1320, laneY: -96 },
        { x: 1550, laneY: 88 },
        { x: 1790, laneY: 12 },
        { x: 2030, laneY: -92 },
        { x: 2260, laneY: 80 },
        { x: 2500, laneY: -46 },
        { x: 2740, laneY: 92 },
        { x: 2980, laneY: -82 },
        { x: 3220, laneY: 28 },
      ],
      sharkRanges: [
        { left: 700, right: 1220 },
        { left: 1300, right: 1820 },
        { left: 1880, right: 2400 },
        { left: 2460, right: 2980 },
        { left: 2960, right: 3380 },
        { left: 3260, right: 3680 },
      ],
      seagullCount: 6,
    },
  ].map((spec, idx): LevelConfig => {
    const isFirstCoastLevel = spec.id === 36;
    const w = spec.worldWidth;
    // Level 36 has the raft-making beach shore (0..840); Levels 37-40 start directly at sea already aboard your raft!
    const waterStartX = isFirstCoastLevel ? 840 : 0;
    // Spacious wide open ocean! Water spans from y=240 down to y=540 (300px tall sea), center sailing lane at y=385!
    const waterLevelY = 385;
    const seaEndX = w - 60;

    // Only Level 36 has the starting raft-making shore; NO ending land island so you keep paddling across the open sea!
    const platforms: LevelConfig['platforms'] = isFirstCoastLevel
      ? [{ id: `c${spec.id}_shore`, x: 0, y: 460, width: waterStartX, height: 80, type: 'grass' as const }]
      : [];

    const choppableTrees = isFirstCoastLevel
      ? spec.treeXs.map((tx, tIdx) => ({
          id: `tree_${spec.id}_${tIdx}`,
          x: tx,
          y: 460,
          height: 112 + (tIdx % 2) * 16,
          hp: 3,
          maxHp: 3,
          state: 'standing' as const,
          fallAngle: 0,
          fallVel: 0,
          fallDir: (tIdx % 2 === 0 ? 1 : -1) as 1 | -1,
          shakeTimer: 0,
          variant: (tIdx % 2 === 0 ? 'palm' : 'coastal_pine') as 'palm' | 'coastal_pine',
          stumpHp: 2,
          stumpMaxHp: 2,
          stumpChopped: false,
          stumpShakeTimer: 0,
          fallFade: 1,
        }))
      : [];

    const chestRockIndex = Math.min(2, Math.max(0, spec.rockSpecs.length - 1));
    const seaRocks = spec.rockSpecs.map((rs, rIdx) => {
      const hasChest = rIdx === chestRockIndex;
      // Only SOME sea rocks (never the chest rock, roughly ~40% of rocks) have a detailed coastal crab perched on top!
      const hasCrab = !hasChest && ((rIdx + idx) % 3 === 0 || (rIdx === 1 && idx % 2 === 1));
      return {
        id: `rock_${spec.id}_${rIdx}`,
        x: rs.x,
        y: waterLevelY + rs.laneY,
        laneY: rs.laneY,
        width: 44 + (rIdx % 2) * 10,
        height: 30 + (rIdx % 2) * 6,
        hitCooldown: 0,
        variant: rIdx % 3,
        foamPhase: rIdx * 1.1,
        hasChest,
        hasCrab,
        crabVariant: (rIdx + idx) % 3,
      };
    });
    const chestRock = seaRocks[chestRockIndex];

    // Properly placed Sea Lands coins: neat shore guide coins (Lv 36) + rock-free 3-coin sailing ribbons across open sea lanes
    const coins: LevelConfig['coins'] = [];
    if (isFirstCoastLevel) {
      [230, 278, 326, 374].forEach((sx, sIdx) => {
        coins.push({
          id: `c_co${spec.id}_shore_${sIdx}`,
          x: sx,
          y: 424,
          collected: false,
          radius: 10,
          animOffset: sIdx * 0.45,
        });
      });
    }

    const candidateLanes = [-72, -24, 24, 72];
    const seaRibbonStartX = isFirstCoastLevel ? waterStartX + 185 : 320;
    let ribbonIdx = 0;
    for (let rx = seaRibbonStartX; rx < seaEndX - 180; rx += 265) {
      const ribbonCenterX = rx + 42;
      const nearbyRocks = seaRocks.filter(r => Math.abs((r.x + r.width * 0.5) - ribbonCenterX) < 135);
      // Order candidate lanes starting from a smooth alternating sailing pattern
      const preferredOrder = [
        candidateLanes[(ribbonIdx + idx) % candidateLanes.length],
        ...candidateLanes.filter(l => l !== candidateLanes[(ribbonIdx + idx) % candidateLanes.length]),
      ];
      let chosenLane = preferredOrder[0];
      let bestClearance = -1;
      for (const lane of preferredOrder) {
        const minClearance = nearbyRocks.length === 0
          ? 999
          : Math.min(...nearbyRocks.map(r => Math.abs(r.laneY - lane)));
        if (minClearance >= 64) {
          chosenLane = lane;
          break;
        }
        if (minClearance > bestClearance) {
          bestClearance = minClearance;
          chosenLane = lane;
        }
      }

      // Place a neat 3-coin sailing ribbon right at raft-rider height in the safe lane
      for (let k = 0; k < 3; k++) {
        coins.push({
          id: `c_co${spec.id}_${ribbonIdx}_${k}`,
          x: rx + k * 42,
          y: waterLevelY + chosenLane - 12,
          collected: false,
          radius: 10,
          animOffset: (ribbonIdx * 3 + k) * 0.35,
        });
      }
      ribbonIdx++;
    }

    const sharks = spec.sharkRanges.map((sr, sIdx) => ({
      id: `shark_${spec.id}_${sIdx}`,
      x: (sr.left + sr.right) / 2,
      y: waterLevelY + 24 + ((sIdx % 3) - 1) * 42,
      vx: 0,
      vy: 0,
      baseY: waterLevelY + 24 + ((sIdx % 3) - 1) * 42,
      patrolLeft: sr.left,
      patrolRight: sr.right,
      facing: (sIdx % 2 === 0 ? 'left' : 'right') as 'left' | 'right',
      state: 'stalking' as const,
      timer: 1.8 + sIdx * 0.6,
      animTimer: sIdx * 0.8,
      health: 7,
      maxHealth: 7,
      hurtTimer: 0,
      variantIndex: (sIdx + idx) % 4,
      hungerTimer: 7 + sIdx * 4.5,
    }));

    // Vibrant swimming ocean fish of 5 distinct real-life species!
    const fishSpeciesList: SeaFishSpecies[] = [
      'clownfish',
      'blue_tang',
      'red_snapper',
      'golden_angelfish',
      'silver_mackerel',
    ];
    const fishCount = 18 + idx * 2;
    const seaSpan = Math.max(400, (seaEndX - 40) - (waterStartX + 60));
    const seaFish: SeaFish[] = Array.from({ length: fishCount }).map((_, fIdx) => {
      const fx = waterStartX + 75 + Math.round((fIdx / fishCount) * seaSpan + ((fIdx * 53) % 70) - 35);
      const depthBand = fIdx % 5;
      // Spread across upper, mid, and lower ocean waters (surface at y=240, bottom at y=540)
      const baseY = 266 + depthBand * 52 + ((fIdx * 19) % 24);
      const dir = fIdx % 2 === 0 ? 1 : -1;
      const patrolHalf = 130 + (fIdx % 3) * 55;
      const minX = Math.max(waterStartX + 36, fx - patrolHalf);
      const maxX = Math.min(seaEndX - 24, fx + patrolHalf);
      const speed = 28 + (fIdx % 4) * 11;
      return {
        id: `fish_${spec.id}_${fIdx}`,
        x: Math.max(minX, Math.min(maxX, fx)),
        y: baseY,
        baseY,
        vx: dir * speed,
        minX,
        maxX,
        species: fishSpeciesList[(fIdx + idx) % fishSpeciesList.length],
        facing: (dir > 0 ? 'right' : 'left') as 'left' | 'right',
        swimPhase: fIdx * 1.15,
        size: 0.92 + (fIdx % 3) * 0.14,
        caught: false,
      };
    });

    const seagulls = Array.from({ length: spec.seagullCount }).map((_, gIdx) => {
      const gx = (isFirstCoastLevel ? 520 : 280) + gIdx * Math.floor((w - 760) / spec.seagullCount);
      const gy = 68 + (gIdx % 3) * 34;
      return {
        id: `gull_${spec.id}_${gIdx}`,
        x: gx,
        y: gy,
        vx: (gIdx % 2 === 0 ? 1 : -1) * 58,
        vy: 0,
        homeX: gx,
        homeY: gy,
        facing: (gIdx % 2 === 0 ? 'right' : 'left') as 'left' | 'right',
        state: 'flying' as const,
        stateTimer: 2.2 + gIdx * 0.9,
        animTimer: gIdx * 0.7,
        hasFish: false,
        raftOffsetX: gIdx % 2 === 0 ? 22 : 76,
        variantIndex: gIdx % 3,
      };
    });

    return {
      id: spec.id,
      world: 8,
      worldName: 'Peckerin Coast',
      title: spec.title,
      subtitle: spec.subtitle,
      worldWidth: w,
      worldHeight: 540,
      spawnPoint: isFirstCoastLevel ? { x: 80, y: 400 } : { x: 120, y: waterLevelY - 40 },
      exitPoint: { x: w - 80, y: waterLevelY },
      theme: 'coast',
      platforms,
      coins,
      chests: [
        ...(chestRock ? [{
          id: `ch_rock_${spec.id}`,
          x: Math.round(chestRock.x + chestRock.width / 2 - 18),
          y: Math.round(chestRock.y - 26),
          width: 36,
          height: 32,
          opened: false,
          rewardType: 'coins' as const,
          rewardAmount: 75,
          animProgress: 0,
          isRockChest: true,
          rockId: chestRock.id,
        }] : []),
      ],
      checkpoints: isFirstCoastLevel
        ? [{ id: `cp_co${spec.id}_1`, x: 650, y: 460, reached: false }]
        : [],
      enemies: [],
      ...(isFirstCoastLevel
        ? {
            axeStump: {
              x: 205,
              y: 460,
              axeTaken: false,
            },
          }
        : {}),
      choppableTrees,
      woodLogs: [],
      raft: isFirstCoastLevel
        ? {
            x: 695,
            y: 438,
            width: 102,
            height: 22,
            state: 'unbuilt',
            buildProgress: 0,
            pushProgress: 0,
            health: 5,
            maxHealth: 5,
            invulnTimer: 0,
            bobPhase: 0,
            laneOffsetY: 0,
            vx: 0,
            vy: 0,
            dockX: w + 120,
          }
        : {
            x: 90,
            y: waterLevelY,
            width: 102,
            height: 22,
            state: 'sailing',
            buildProgress: 1,
            pushProgress: 1,
            health: 5,
            maxHealth: 5,
            invulnTimer: 0,
            bobPhase: 0,
            laneOffsetY: 0,
            vx: 110,
            vy: 0,
            dockX: w + 120,
          },
      seaRocks,
      sharks,
      seagulls,
      seaFish,
      waterStartX,
      waterLevelY,
      woodTarget: spec.woodTarget,
      paddleStumpsTarget: isFirstCoastLevel ? 2 : 0,
      hint: isFirstCoastLevel
        ? 'Grab the Axe from the big stump, chop down trees for your Raft, chop 2 fallen tree stumps (any side!) for your Paddle, then push off to sea!'
        : 'Row your Paddle aboard the Raft! Steer ▲▼ across the open sea to dodge rocks & Sharks and sail straight into the next stretch!',
    };
  }),

  // =========================================================================
  // WORLD 9: The Swamp Lands (Stages 41 - 45)
  // Sail your raft through misty cypress bayous!
  // Crocodiles & Alligators haul up onto muddy resting islands to bask,
  // then slide back into the water to hunt Catfish & 4 more swamp fish — and snack on you!
  // =========================================================================
  ...[
    {
      id: 41,
      title: 'Cypress Bayou',
      subtitle: 'Enter The Swamp Lands! Dodge prowling Crocodiles, basking Alligators, and mossy bayou logs!',
      worldWidth: 3300,
      islandXs: [640, 1280, 1980, 2660],
      reptileSpecs: [
        { kind: 'alligator' as const, left: 520, right: 1020, islandIdx: 0 },
        { kind: 'crocodile' as const, left: 1120, right: 1680, islandIdx: 1 },
        { kind: 'alligator' as const, left: 1820, right: 2380, islandIdx: 2 },
        { kind: 'crocodile' as const, left: 2480, right: 2980, islandIdx: 3 },
      ],
      rockSpecs: [
        { x: 960, laneY: 78 },
        { x: 1460, laneY: -62 },
        { x: 1840, laneY: 64 },
        { x: 2260, laneY: -48 },
        { x: 2620, laneY: 74 },
      ],
    },
    {
      id: 42,
      title: 'Gator Bank',
      subtitle: 'Alligators climb onto the mudbanks to nap—pass quickly before they slide back in hungry!',
      worldWidth: 3500,
      islandXs: [560, 1140, 1740, 2320, 2900],
      reptileSpecs: [
        { kind: 'alligator' as const, left: 440, right: 940, islandIdx: 0 },
        { kind: 'alligator' as const, left: 980, right: 1480, islandIdx: 1 },
        { kind: 'crocodile' as const, left: 1560, right: 2100, islandIdx: 2 },
        { kind: 'alligator' as const, left: 2160, right: 2680, islandIdx: 3 },
        { kind: 'crocodile' as const, left: 2740, right: 3200, islandIdx: 4 },
      ],
      rockSpecs: [
        { x: 760, laneY: -56 },
        { x: 1080, laneY: 86 },
        { x: 1390, laneY: 22 },
        { x: 1700, laneY: -78 },
        { x: 2040, laneY: 84 },
        { x: 2400, laneY: -36 },
        { x: 2760, laneY: 70 },
      ],
    },
    {
      id: 43,
      title: 'Catfish Lagoon',
      subtitle: 'Spotted Alligator Gar, Golden Koi, Bayou Bass, Paddlefish & whiskered Catfish fill these waters!',
      worldWidth: 3650,
      islandXs: [620, 1260, 1900, 2540, 3100],
      reptileSpecs: [
        { kind: 'crocodile' as const, left: 480, right: 1020, islandIdx: 0 },
        { kind: 'alligator' as const, left: 1080, right: 1620, islandIdx: 1 },
        { kind: 'crocodile' as const, left: 1720, right: 2280, islandIdx: 2 },
        { kind: 'alligator' as const, left: 2360, right: 2880, islandIdx: 3 },
        { kind: 'crocodile' as const, left: 2920, right: 3360, islandIdx: 4 },
      ],
      rockSpecs: [
        { x: 720, laneY: 82 },
        { x: 1020, laneY: -44 },
        { x: 1340, laneY: 58 },
        { x: 1640, laneY: -82 },
        { x: 1980, laneY: 76 },
        { x: 2300, laneY: -22 },
        { x: 2620, laneY: 86 },
        { x: 2960, laneY: -56 },
      ],
    },
    {
      id: 44,
      title: 'Flytrap Marsh',
      subtitle: 'Snapping Venus Flytraps line the mossy banks while swift Crocodiles patrol every channel!',
      worldWidth: 3800,
      islandXs: [540, 1120, 1700, 2280, 2860, 3360],
      reptileSpecs: [
        { kind: 'crocodile' as const, left: 420, right: 920, islandIdx: 0 },
        { kind: 'alligator' as const, left: 980, right: 1480, islandIdx: 1 },
        { kind: 'crocodile' as const, left: 1560, right: 2060, islandIdx: 2 },
        { kind: 'crocodile' as const, left: 2140, right: 2640, islandIdx: 3 },
        { kind: 'alligator' as const, left: 2720, right: 3200, islandIdx: 4 },
        { kind: 'crocodile' as const, left: 3180, right: 3560, islandIdx: 5 },
      ],
      rockSpecs: [
        { x: 680, laneY: -68 },
        { x: 960, laneY: 74 },
        { x: 1240, laneY: 4 },
        { x: 1520, laneY: -84 },
        { x: 1800, laneY: 86 },
        { x: 2080, laneY: -30 },
        { x: 2380, laneY: 78 },
        { x: 2660, laneY: -76 },
        { x: 2960, laneY: 36 },
        { x: 3240, laneY: -52 },
      ],
    },
    {
      id: 45,
      title: 'Ancient Mangrove Finale',
      subtitle: 'Conquer the deepest heart of The Swamp Lands past resting Gators and fierce Crocodiles!',
      worldWidth: 4000,
      islandXs: [560, 1120, 1680, 2240, 2800, 3380],
      reptileSpecs: [
        { kind: 'crocodile' as const, left: 440, right: 940, islandIdx: 0 },
        { kind: 'alligator' as const, left: 980, right: 1480, islandIdx: 1 },
        { kind: 'crocodile' as const, left: 1540, right: 2040, islandIdx: 2 },
        { kind: 'alligator' as const, left: 2100, right: 2600, islandIdx: 3 },
        { kind: 'crocodile' as const, left: 2660, right: 3180, islandIdx: 4 },
        { kind: 'alligator' as const, left: 3200, right: 3720, islandIdx: 5 },
      ],
      rockSpecs: [
        { x: 680, laneY: 76 },
        { x: 940, laneY: -74 },
        { x: 1200, laneY: 16 },
        { x: 1460, laneY: 88 },
        { x: 1720, laneY: -80 },
        { x: 1980, laneY: 42 },
        { x: 2240, laneY: -62 },
        { x: 2520, laneY: 86 },
        { x: 2800, laneY: -28 },
        { x: 3080, laneY: 76 },
        { x: 3360, laneY: -72 },
      ],
    },
  ].map((spec, idx): LevelConfig => {
    const w = spec.worldWidth;
    const waterStartX = 0;
    const waterLevelY = 385;
    const seaEndX = w - 60;

    // Mossy muddy resting banks right along the upper swamp waterline (y=244)
    const swampIslands: SwampIsland[] = spec.islandXs.map((ix, iIdx) => ({
      id: `swamp_island_${spec.id}_${iIdx}`,
      x: ix,
      y: 238,
      width: 170 + (iIdx % 3) * 28,
      height: 36,
      variant: (iIdx % 3) as 0 | 1 | 2,
    }));

    // Rich Swamp Flora placed both on mudbanks and floating along the waterline
    const swampPlants: SwampPlant[] = [];
    swampIslands.forEach((isl, iIdx) => {
      // Tall Bald Cypress, Weeping Willow, or Bayou Mangrove anchoring each mudbank
      const treeKinds: SwampPlant['kind'][] = ['cypress', 'willow', 'mangrove'];
      swampPlants.push({
        id: `sp_tree_${spec.id}_${iIdx}`,
        x: isl.x + (iIdx % 2 === 0 ? 32 : isl.width - 34),
        y: isl.y + 4,
        kind: treeKinds[(iIdx + idx) % treeKinds.length],
        scale: 1.05 + (iIdx % 2) * 0.14,
        variant: iIdx % 3,
      });
      // Snapping Venus Flytrap guarding opposite side of the bank
      swampPlants.push({
        id: `sp_fly_${spec.id}_${iIdx}`,
        x: isl.x + (iIdx % 2 === 0 ? isl.width - 30 : 30),
        y: isl.y + 5,
        kind: 'venus_flytrap',
        scale: 0.95 + (iIdx % 2) * 0.12,
        variant: (iIdx + idx) % 3,
      });
      // Cattails & Bog Ferns framing each resting island
      swampPlants.push({
        id: `sp_cat_${spec.id}_${iIdx}`,
        x: isl.x + 12,
        y: isl.y + 7,
        kind: 'cattails',
        scale: 0.95,
        variant: iIdx % 3,
      });
      swampPlants.push({
        id: `sp_fern_${spec.id}_${iIdx}`,
        x: isl.x + Math.round(isl.width * 0.52),
        y: isl.y + 6,
        kind: 'swamp_fern',
        scale: 0.95,
        variant: (iIdx + 1) % 3,
      });
    });

    // Floating blooming Lily Pads & shoreline Cattails across open murky water
    for (let lx = 260; lx < seaEndX - 120; lx += 210) {
      const pIdx = Math.floor(lx / 210);
      swampPlants.push({
        id: `sp_lily_${spec.id}_${pIdx}`,
        x: lx + ((pIdx * 37) % 60) - 30,
        y: 266 + (pIdx % 4) * 58,
        kind: 'lily_pad',
        scale: 0.92 + (pIdx % 3) * 0.18,
        variant: pIdx % 3,
        hasFlower: pIdx % 2 === 0,
        onWater: true,
      });
      if (pIdx % 2 === 0) {
        swampPlants.push({
          id: `sp_reed_${spec.id}_${pIdx}`,
          x: lx + 88,
          y: 248,
          kind: 'cattails',
          scale: 0.92 + (pIdx % 2) * 0.14,
          variant: pIdx % 3,
          onWater: true,
        });
      }
    }

    // Swamp Frogs perched on blooming lily pads & mossy mudbanks!
    const swampFrogs: SwampFrog[] = [];
    const lilyPads = swampPlants.filter(pl => pl.kind === 'lily_pad');
    lilyPads.forEach((pad, fIdx) => {
      if (fIdx % 2 !== 0 && idx < 2) return;
      swampFrogs.push({
        id: `frog_pad_${spec.id}_${fIdx}`,
        x: pad.x,
        y: pad.y - 4,
        homeX: pad.x,
        homeY: pad.y - 4,
        targetX: pad.x,
        targetY: pad.y - 4,
        hopProgress: 0,
        facing: (fIdx % 2 === 0 ? 'right' : 'left') as 'left' | 'right',
        state: 'idle',
        timer: 1.4 + (fIdx % 4) * 1.1,
        croakAmount: 0,
        tongueProgress: 0,
        variantIndex: ((fIdx + idx) % 3) as 0 | 1 | 2,
        onWater: true,
        scale: 0.92 + (fIdx % 2) * 0.14,
      });
    });
    swampIslands.forEach((isl, iIdx) => {
      const fx = isl.x + Math.round(isl.width * (iIdx % 2 === 0 ? 0.28 : 0.72));
      const fy = isl.y + 4;
      swampFrogs.push({
        id: `frog_isl_${spec.id}_${iIdx}`,
        x: fx,
        y: fy,
        homeX: fx,
        homeY: fy,
        targetX: fx,
        targetY: fy,
        hopProgress: 0,
        facing: (iIdx % 2 === 0 ? 'right' : 'left') as 'left' | 'right',
        state: 'idle',
        timer: 2.0 + (iIdx % 3) * 1.2,
        croakAmount: 0,
        tongueProgress: 0,
        variantIndex: ((iIdx + idx + 1) % 3) as 0 | 1 | 2,
        onWater: false,
        scale: 1.0 + (iIdx % 2) * 0.12,
      });
    });

    // Interactive Swamp Bugs (fireflies & dragonflies) hovering near lily pads & mudbanks for frogs to eat!
    const swampBugs: SwampBug[] = [];
    swampFrogs.forEach((fr, bIdx) => {
      const bugCount = bIdx % 2 === 0 ? 2 : 1;
      for (let k = 0; k < bugCount; k++) {
        const isDragonfly = (bIdx + k) % 3 === 0;
        const offsetX = (k === 0 ? 1 : -1) * (32 + ((bIdx * 17 + k * 23) % 44));
        const offsetY = -(30 + ((bIdx * 19 + k * 15) % 34));
        const bx = fr.x + offsetX;
        const by = fr.y + offsetY;
        swampBugs.push({
          id: `bug_${spec.id}_${bIdx}_${k}`,
          kind: isDragonfly ? 'dragonfly' : 'firefly',
          x: bx,
          y: by,
          homeX: bx,
          homeY: by,
          vx: 0,
          vy: 0,
          phase: bIdx * 1.3 + k * 2.1,
          variantIndex: ((bIdx + k + idx) % 3) as 0 | 1 | 2,
          scale: isDragonfly ? 0.88 : 0.82,
          facing: k % 2 === 0 ? 'left' : 'right',
        });
      }
    });

    // Crocodiles & Alligators that patrol water, walk up onto mudbanks to rest, and return to water!
    const swampReptiles: SwampReptile[] = spec.reptileSpecs.map((rs, rIdx) => {
      const isl = swampIslands[rs.islandIdx % swampIslands.length];
      const startResting = rIdx % 2 === 1;
      const restX = isl.x + isl.width * 0.5;
      const restY = isl.y - 2;
      const waterY = waterLevelY + 18 + ((rIdx % 3) - 1) * 40;
      return {
        id: `${rs.kind}_${spec.id}_${rIdx}`,
        kind: rs.kind,
        x: startResting ? restX : (rs.left + rs.right) / 2,
        y: startResting ? restY : waterY,
        vx: 0,
        vy: 0,
        baseY: waterY,
        patrolLeft: rs.left,
        patrolRight: rs.right,
        facing: (rIdx % 2 === 0 ? 'right' : 'left') as 'left' | 'right',
        state: (startResting ? 'resting_on_land' : 'stalking') as SwampReptile['state'],
        timer: startResting ? 2.8 + rIdx * 0.5 : 1.6 + rIdx * 0.5,
        animTimer: rIdx * 0.9,
        health: rs.kind === 'alligator' ? 9 : 8,
        maxHealth: rs.kind === 'alligator' ? 9 : 8,
        hurtTimer: 0,
        variantIndex: (rIdx + idx) % 3,
        targetIslandId: isl.id,
        landRestX: restX,
        landRestY: restY,
        hungerTimer: 1.8 + (rIdx % 3) * 1.3,
        restCooldown: 8 + rIdx * 2.5,
      };
    });

    // Mossy bayou boulders/logs acting as sailing hazards & chest perches
    const chestRockIndex = Math.min(2, Math.max(0, spec.rockSpecs.length - 1));
    const seaRocks = spec.rockSpecs.map((rs, rIdx) => {
      const hasChest = rIdx === chestRockIndex;
      return {
        id: `swamp_rock_${spec.id}_${rIdx}`,
        x: rs.x,
        y: waterLevelY + rs.laneY,
        laneY: rs.laneY,
        width: 48 + (rIdx % 2) * 12,
        height: 30 + (rIdx % 2) * 6,
        hitCooldown: 0,
        variant: rIdx % 3,
        foamPhase: rIdx * 1.1,
        hasChest,
        hasCrab: !hasChest && (rIdx + idx) % 3 === 0,
        crabVariant: (rIdx + idx) % 3,
      };
    });
    const chestRock = seaRocks[chestRockIndex];

    // Coins arranged in clear safe sailing lanes
    const coins: LevelConfig['coins'] = [];
    const candidateLanes = [-72, -24, 24, 72];
    let ribbonIdx = 0;
    for (let rx = 320; rx < seaEndX - 180; rx += 265) {
      const ribbonCenterX = rx + 42;
      const nearbyRocks = seaRocks.filter(r => Math.abs((r.x + r.width * 0.5) - ribbonCenterX) < 135);
      const preferredOrder = [
        candidateLanes[(ribbonIdx + idx) % candidateLanes.length],
        ...candidateLanes.filter(l => l !== candidateLanes[(ribbonIdx + idx) % candidateLanes.length]),
      ];
      let chosenLane = preferredOrder[0];
      let bestClearance = -1;
      for (const lane of preferredOrder) {
        const minClearance = nearbyRocks.length === 0
          ? 999
          : Math.min(...nearbyRocks.map(r => Math.abs(r.laneY - lane)));
        if (minClearance >= 64) {
          chosenLane = lane;
          break;
        }
        if (minClearance > bestClearance) {
          bestClearance = minClearance;
          chosenLane = lane;
        }
      }
      for (let k = 0; k < 3; k++) {
        coins.push({
          id: `c_sw${spec.id}_${ribbonIdx}_${k}`,
          x: rx + k * 42,
          y: waterLevelY + chosenLane - 12,
          collected: false,
          radius: 10,
          animOffset: (ribbonIdx * 3 + k) * 0.35,
        });
      }
      ribbonIdx++;
    }

    // 5 Distinct Swamp Fish Species: Channel Catfish + 4 more freshwater swamp fish!
    const swampFishSpecies: SeaFishSpecies[] = [
      'catfish',
      'alligator_gar',
      'golden_koi',
      'bayou_bass',
      'spoonbill_paddlefish',
    ];
    const fishCount = 22 + idx * 2;
    const waterSpan = Math.max(400, (seaEndX - 40) - 60);
    const seaFish: SeaFish[] = Array.from({ length: fishCount }).map((_, fIdx) => {
      const fx = 75 + Math.round((fIdx / fishCount) * waterSpan + ((fIdx * 59) % 70) - 35);
      const depthBand = fIdx % 5;
      const baseY = 272 + depthBand * 49 + ((fIdx * 17) % 22);
      const dir = fIdx % 2 === 0 ? 1 : -1;
      const patrolHalf = 135 + (fIdx % 3) * 55;
      const minX = Math.max(36, fx - patrolHalf);
      const maxX = Math.min(seaEndX - 24, fx + patrolHalf);
      const speed = 26 + (fIdx % 4) * 10;
      return {
        id: `sfish_${spec.id}_${fIdx}`,
        x: Math.max(minX, Math.min(maxX, fx)),
        y: baseY,
        baseY,
        vx: dir * speed,
        minX,
        maxX,
        species: swampFishSpecies[(fIdx + idx) % swampFishSpecies.length],
        facing: (dir > 0 ? 'right' : 'left') as 'left' | 'right',
        swimPhase: fIdx * 1.15,
        size: 0.96 + (fIdx % 3) * 0.16,
        caught: false,
      };
    });

    return {
      id: spec.id,
      world: 9,
      worldName: 'The Swamp Lands',
      title: spec.title,
      subtitle: spec.subtitle,
      worldWidth: w,
      worldHeight: 540,
      spawnPoint: { x: 120, y: waterLevelY - 40 },
      exitPoint: { x: w - 80, y: waterLevelY },
      theme: 'swamp',
      platforms: [],
      coins,
      chests: [
        ...(chestRock ? [{
          id: `ch_swamp_${spec.id}`,
          x: Math.round(chestRock.x + chestRock.width / 2 - 18),
          y: Math.round(chestRock.y - 26),
          width: 36,
          height: 32,
          opened: false,
          rewardType: 'coins' as const,
          rewardAmount: 95,
          animProgress: 0,
          isRockChest: true,
          rockId: chestRock.id,
        }] : []),
      ],
      checkpoints: [],
      enemies: [],
      raft: {
        x: 90,
        y: waterLevelY,
        width: 102,
        height: 22,
        state: 'sailing',
        buildProgress: 1,
        pushProgress: 1,
        health: 5,
        maxHealth: 5,
        invulnTimer: 0,
        bobPhase: 0,
        laneOffsetY: 0,
        vx: 112,
        vy: 0,
        dockX: w + 120,
      },
      seaRocks,
      sharks: [],
      seagulls: [],
      seaFish,
      swampIslands,
      swampReptiles,
      swampPlants,
      swampFrogs,
      swampBugs,
      waterStartX,
      waterLevelY,
      woodTarget: 0,
      paddleStumpsTarget: 0,
      hint: 'Steer ▲▼ past mossy rocks! Crocodiles & Alligators climb onto mudbanks to rest, then slide back in to hunt Catfish & ambush you!',
    };
  }),

  // --- World 10: The Roostria Planet (Stage 46: Grassy Landing & Broken Rocket Repair Quest) ---
  (() => {
    const coins = [
      // Breadcrumbs leading from spawn toward broken rocket and across all 5 piece perches
      { x: 250, y: 404 }, { x: 310, y: 404 }, { x: 370, y: 404 },
      { x: 760, y: 404 }, { x: 820, y: 404 },
      { x: 930, y: 342 }, { x: 1090, y: 342 },
      { x: 1260, y: 404 }, { x: 1320, y: 404 },
      { x: 1410, y: 300 }, { x: 1550, y: 300 },
      { x: 1730, y: 356 }, { x: 1850, y: 304 },
      { x: 2110, y: 368 }, { x: 2230, y: 368 },
      { x: 2510, y: 312 }, { x: 2600, y: 290 },
    ].map((pt, i) => ({
      id: `c_r46_${i}`,
      x: pt.x,
      y: pt.y,
      collected: false,
      radius: 10,
      animOffset: i * 0.45,
    }));

    return {
      id: 46,
      world: 10,
      worldName: 'The Roostria Planet',
      title: 'The Roostria Planet',
      subtitle: 'Find 5 missing pieces, fix the broken rocket, push it upright & blast off!',
      worldWidth: 2860,
      worldHeight: 540,
      spawnPoint: { x: 110, y: 392 },
      exitPoint: { x: 2830, y: 440 },
      theme: 'roostria' as const,
      platforms: [
        // Main grassy planet meadow (continuous, peaceful, Worlds 1-3 look)
        { id: 'r46_g0', x: 0, y: 440, width: 2860, height: 100, type: 'grass' as const },
        // Elevated scenic terraces & bridges leading to the 5 missing rocket pieces
        { id: 'r46_p1', x: 860, y: 368, width: 110, height: 24, type: 'grass' as const },
        { id: 'r46_p2', x: 960, y: 352, width: 160, height: 28, type: 'grass' as const },
        { id: 'r46_p3', x: 1320, y: 374, width: 110, height: 24, type: 'grass' as const },
        { id: 'r46_p4', x: 1410, y: 318, width: 160, height: 20, type: 'bridge' as const, oneWay: true },
        { id: 'r46_p5', x: 1680, y: 378, width: 110, height: 24, type: 'grass' as const },
        { id: 'r46_p6', x: 1790, y: 332, width: 110, height: 24, type: 'grass' as const },
        { id: 'r46_p7', x: 1880, y: 282, width: 150, height: 26, type: 'grass' as const },
        { id: 'r46_p8', x: 2150, y: 382, width: 120, height: 24, type: 'grass' as const },
        { id: 'r46_p9', x: 2290, y: 356, width: 150, height: 26, type: 'grass' as const },
        { id: 'r46_p10', x: 2490, y: 344, width: 110, height: 24, type: 'grass' as const },
        { id: 'r46_p11', x: 2600, y: 294, width: 170, height: 28, type: 'grass' as const },
      ],
      coins,
      chests: [
        {
          id: 'ch_r46_1',
          x: 1180,
          y: 408,
          width: 36,
          height: 32,
          opened: false,
          rewardType: 'coins' as const,
          rewardAmount: 60,
          animProgress: 0,
        },
      ],
      checkpoints: [],
      enemies: [],
      roostriaRocket: {
        x: 560,
        y: 440,
        state: 'broken' as const,
        fixProgress: 0,
        pushProgress: 0,
        tiltAngle: 1.18, // lying tilted on its side on the grass
        countdownTimer: 5,
        lastBeepNum: 6,
        launchTimer: 0,
        launchAltitude: 0,
        buttonPressed: false,
        buttonFlash: 0,
        doorOpen: 0,
        playerBracing: false,
      },
      rocketPieces: [
        { id: 'rp_engine', x: 1035, y: 326, type: 'engine_nozzle' as const, label: 'Engine Thruster', collected: false, bobOffset: 0 },
        { id: 'rp_fuel', x: 1490, y: 290, type: 'fuel_tank' as const, label: 'Fuel Cell', collected: false, bobOffset: 1.2 },
        { id: 'rp_fin', x: 1955, y: 254, type: 'fin_wing' as const, label: 'Tail Fin', collected: false, bobOffset: 2.3 },
        { id: 'rp_nose', x: 2365, y: 328, type: 'nose_cone' as const, label: 'Cockpit Dome', collected: false, bobOffset: 3.4 },
        { id: 'rp_gear', x: 2685, y: 266, type: 'control_gear' as const, label: 'Control Gear', collected: false, bobOffset: 4.5 },
      ],
      hint: 'Find all 5 missing rocket pieces, return to fix the rocket, hold → to push it upright, board inside, and press the RED button!',
    };
  })(),

  // --- World 10: The Alien Wasteland (Stage 47: Arrived After Blastoff!) ---
  (() => {
    const coins = [
      { x: 420, y: 404 }, { x: 520, y: 404 }, { x: 760, y: 344 }, { x: 850, y: 344 },
      { x: 1120, y: 404 }, { x: 1290, y: 318 }, { x: 1480, y: 404 }, { x: 1710, y: 332 },
      { x: 1980, y: 404 }, { x: 2210, y: 296 }, { x: 2450, y: 356 }, { x: 2740, y: 404 },
      { x: 2860, y: 404 },
    ].map((pt, i) => ({
      id: `c_r47_${i}`,
      x: pt.x,
      y: pt.y,
      collected: false,
      radius: 10,
      animOffset: i * 0.55,
    }));

    return {
      id: 47,
      world: 10,
      worldName: 'The Roostria Planet',
      title: 'The Alien Wasteland',
      subtitle: 'An empty frontier of weird trees & ancient sci-fi structures...',
      worldWidth: 3200,
      worldHeight: 540,
      spawnPoint: { x: 250, y: 392 },
      exitPoint: { x: 3020, y: 440 },
      theme: 'wasteland' as const,
      hasLandedRocket: true,
      platforms: [
        { id: 'r47_g0', x: 0, y: 440, width: 3200, height: 100, type: 'ruins' as const },
        { id: 'r47_p1', x: 690, y: 374, width: 220, height: 26, type: 'ruins' as const },
        { id: 'r47_p2', x: 1200, y: 348, width: 190, height: 26, type: 'stone' as const },
        { id: 'r47_p3', x: 1620, y: 362, width: 210, height: 26, type: 'ruins' as const },
        { id: 'r47_p4', x: 2110, y: 326, width: 220, height: 26, type: 'stone' as const },
        { id: 'r47_p5', x: 2390, y: 382, width: 160, height: 24, type: 'ruins' as const },
      ],
      coins,
      chests: [
        {
          id: 'ch_r47_1',
          x: 2195,
          y: 294,
          width: 36,
          height: 32,
          opened: false,
          rewardType: 'coins' as const,
          rewardAmount: 100,
          animProgress: 0,
        },
      ],
      checkpoints: [],
      enemies: [],
      wastelandTrees: [
        { x: 430, y: 440, variant: 'spiral_bulb' as const, scale: 1.1, phase: 0.2 },
        { x: 790, y: 374, variant: 'crystal_bark' as const, scale: 0.95, phase: 1.1 },
        { x: 1050, y: 440, variant: 'umbrella_tendril' as const, scale: 1.25, phase: 2.0 },
        { x: 1380, y: 440, variant: 'spiral_bulb' as const, scale: 0.9, phase: 2.9 },
        { x: 1540, y: 440, variant: 'crystal_bark' as const, scale: 1.18, phase: 3.7 },
        { x: 1750, y: 362, variant: 'umbrella_tendril' as const, scale: 0.9, phase: 4.3 },
        { x: 1960, y: 440, variant: 'spiral_bulb' as const, scale: 1.3, phase: 5.1 },
        { x: 2260, y: 326, variant: 'crystal_bark' as const, scale: 0.85, phase: 0.8 },
        { x: 2560, y: 440, variant: 'umbrella_tendril' as const, scale: 1.15, phase: 1.7 },
        { x: 2790, y: 440, variant: 'crystal_bark' as const, scale: 1.22, phase: 2.5 },
      ],
      wastelandStructures: [
        { x: 580, y: 440, variant: 'conduit_pylon' as const, scale: 1.0, phase: 0.4 },
        { x: 890, y: 440, variant: 'sat_dish' as const, scale: 1.05, phase: 1.2 },
        { x: 1290, y: 348, variant: 'relay_tower' as const, scale: 1.0, phase: 2.1 },
        { x: 1680, y: 440, variant: 'biodome' as const, scale: 1.1, phase: 0.0 },
        { x: 2040, y: 440, variant: 'alien_arch' as const, scale: 1.08, phase: 3.2 },
        { x: 2470, y: 382, variant: 'conduit_pylon' as const, scale: 0.95, phase: 1.6 },
        { x: 2680, y: 440, variant: 'sat_dish' as const, scale: 0.92, phase: 2.8 },
        { x: 2990, y: 440, variant: 'relay_tower' as const, scale: 1.2, phase: 0.5 },
      ],
      sampleSpawnSpots: [
        { id: 'sp47_0', x: 780, y: 344 },
        { id: 'sp47_1', x: 1300, y: 318 },
        { id: 'sp47_2', x: 1720, y: 332 },
        { id: 'sp47_3', x: 2220, y: 296 },
        { id: 'sp47_4', x: 2660, y: 410 },
      ],
      hint: 'Use your SAMPLER [F / X] to collect rare space samples glowing across the wasteland — some appear only on lucky visits!',
    };
  })(),

  // --- World 10: 13 New Alien Wasteland Stages (Stages 48–60: Zlorps, Toxic Geysers & Rare Samples!) ---
  ...[
    { id: 48, title: 'Zlorp Outskirts', subtitle: 'Squishy blue & green Zlorps prowl the cracked flats', width: 3200, blues: 2, greens: 1, spitters: 0, geysers: 1, gaps: 1, chestAmt: 110, sampleSpots: 5 },
    { id: 49, title: 'Fume Crater Basin', subtitle: 'Beware boiling geysers erupting with toxic gas!', width: 3300, blues: 1, greens: 2, spitters: 0, geysers: 3, gaps: 2, chestAmt: 120, sampleSpots: 6 },
    { id: 50, title: 'Slime Spitter Ridge', subtitle: 'Evolved Zlorps spit toxic waste across the ledges!', width: 3400, blues: 1, greens: 1, spitters: 2, geysers: 2, gaps: 2, chestAmt: 130, sampleSpots: 6 },
    { id: 51, title: 'Crystal Bark Grove', subtitle: 'Alien crystal trees shelter rich mineral deposits', width: 3450, blues: 2, greens: 2, spitters: 1, geysers: 3, gaps: 2, chestAmt: 140, sampleSpots: 7 },
    { id: 52, title: 'Relay Tower Trench', subtitle: 'Broken sci-fi relays buzz above glowing fume pits', width: 3500, blues: 2, greens: 1, spitters: 2, geysers: 4, gaps: 3, chestAmt: 150, sampleSpots: 7 },
    { id: 53, title: 'Spore Canopy Wastes', subtitle: 'Drift past umbrella trees & bubbling acid vents', width: 3550, blues: 1, greens: 2, spitters: 3, geysers: 4, gaps: 3, chestAmt: 165, sampleSpots: 7 },
    { id: 54, title: 'Twin-Moon Salt Flats', subtitle: 'Rare moonbeam samples shimmer between geyser rings', width: 3650, blues: 2, greens: 2, spitters: 3, geysers: 5, gaps: 3, chestAmt: 180, sampleSpots: 8 },
    { id: 55, title: 'Bio-Dome Gauntlet', subtitle: 'Ancient domes guarded by spitting evolved Zlorps', width: 3700, blues: 2, greens: 2, spitters: 4, geysers: 5, gaps: 3, chestAmt: 195, sampleSpots: 8 },
    { id: 56, title: 'Toxic Conduit Pass', subtitle: 'Twin geyser surges line the path to Roostria’s heart', width: 3800, blues: 2, greens: 3, spitters: 4, geysers: 6, gaps: 4, chestAmt: 215, sampleSpots: 8 },
    { id: 57, title: 'Core of Roostria', subtitle: 'Cross the glowing reactor flats toward the alien rift!', width: 4000, blues: 2, greens: 3, spitters: 5, geysers: 7, gaps: 4, chestAmt: 260, sampleSpots: 9 },
    { id: 58, title: 'Prism Monolith Rift', subtitle: 'Twin alien monoliths pulse above deep toxic canyons', width: 4150, blues: 3, greens: 3, spitters: 5, geysers: 8, gaps: 5, chestAmt: 285, sampleSpots: 9 },
    { id: 59, title: 'Roostria Star-Citadel', subtitle: 'Push past the alien citadel toward Roostria’s toxic summit!', width: 4350, blues: 3, greens: 4, spitters: 6, geysers: 9, gaps: 5, chestAmt: 330, sampleSpots: 10 },
    { id: 60, title: 'Apex of Roostria', subtitle: 'World 10 Finale: conquer the toxic summit & claim mythic samples!', width: 4550, blues: 3, greens: 4, spitters: 7, geysers: 10, gaps: 6, chestAmt: 380, sampleSpots: 11 },
  ].map((spec, sIdx) => {
    const platforms: LevelConfig['platforms'] = [];
    // Build segmented ground with jumpable crater gaps
    const segCount = spec.gaps + 1;
    const gapW = 92;
    const usableW = spec.width - spec.gaps * gapW;
    const segW = Math.floor(usableW / segCount);
    let gx = 0;
    const groundSegments: { x: number; w: number }[] = [];
    for (let i = 0; i < segCount; i++) {
      const w = i === segCount - 1 ? spec.width - gx : segW;
      platforms.push({ id: `r${spec.id}_g${i}`, x: gx, y: 440, width: w, height: 100, type: 'ruins' });
      groundSegments.push({ x: gx, w });
      gx += w + gapW;
    }

    // Elevated alien stone & ruins ledges spaced safely across the stage
    const ledgeCount = 6 + (sIdx % 3);
    const elevated: { x: number; y: number; w: number }[] = [];
    for (let i = 0; i < ledgeCount; i++) {
      const lx = Math.round(440 + i * ((spec.width - 780) / ledgeCount));
      const ly = i % 3 === 0 ? 364 : i % 3 === 1 ? 314 : 346;
      const lw = 175 + ((i * 29 + sIdx * 17) % 60);
      platforms.push({
        id: `r${spec.id}_p${i}`,
        x: lx,
        y: ly,
        width: lw,
        height: 24,
        type: i % 2 === 0 ? 'stone' : 'ruins',
        oneWay: ly < 330,
      });
      elevated.push({ x: lx, y: ly, w: lw });
    }

    // Breadcrumb coins across ground & ledges
    const coins: LevelConfig['coins'] = [];
    elevated.forEach((p, i) => {
      coins.push(
        { id: `c_r${spec.id}_e${i}a`, x: Math.round(p.x + p.w * 0.3), y: p.y - 28, collected: false, radius: 10, animOffset: i * 0.4 },
        { id: `c_r${spec.id}_e${i}b`, x: Math.round(p.x + p.w * 0.7), y: p.y - 28, collected: false, radius: 10, animOffset: i * 0.4 + 0.5 }
      );
    });
    for (let cx = 360; cx < spec.width - 260; cx += 260) {
      if (groundSegments.some(s => cx > s.x + 28 && cx < s.x + s.w - 28)) {
        coins.push({ id: `c_r${spec.id}_g${cx}`, x: cx, y: 406, collected: false, radius: 10, animOffset: cx * 0.01 });
      }
    }

    // Weird alien trees
    const treeVariants: WastelandTree['variant'][] = ['spiral_bulb', 'umbrella_tendril', 'crystal_bark'];
    const wastelandTrees: WastelandTree[] = [];
    for (let i = 0; i < 9 + (sIdx % 3); i++) {
      const tx = Math.round(320 + i * ((spec.width - 520) / (9 + (sIdx % 3))));
      const onSeg = groundSegments.find(s => tx > s.x + 24 && tx < s.x + s.w - 24);
      if (onSeg) {
        wastelandTrees.push({
          x: tx,
          y: 440,
          variant: treeVariants[(i + sIdx) % treeVariants.length],
          scale: 0.92 + ((i * 19 + sIdx * 7) % 38) / 100,
          phase: i * 0.85 + sIdx * 0.4,
        });
      }
    }

    // Ancient sci-fi structures
    const structVariants: WastelandStructure['variant'][] = ['relay_tower', 'biodome', 'alien_arch', 'sat_dish', 'conduit_pylon'];
    const wastelandStructures: WastelandStructure[] = [];
    for (let i = 0; i < 7 + (sIdx % 2); i++) {
      const sx = Math.round(520 + i * ((spec.width - 780) / (7 + (sIdx % 2))));
      const onSeg = groundSegments.find(s => sx > s.x + 54 && sx < s.x + s.w - 54);
      if (onSeg) {
        wastelandStructures.push({
          x: sx,
          y: 440,
          variant: structVariants[(i * 2 + sIdx) % structVariants.length],
          scale: 0.92 + ((i * 13) % 28) / 100,
          phase: i * 1.1,
        });
      }
    }

    // Zlorps (Blue, Green, and Evolved Toxic Slime Spitters!)
    const zlorps: ZlorpEnemy[] = [];
    const totalZlorps = spec.blues + spec.greens + spec.spitters;
    let blueLeft = spec.blues;
    let greenLeft = spec.greens;
    for (let i = 0; i < totalZlorps; i++) {
      const isSpitter = i >= spec.blues + spec.greens;
      let color: 'blue' | 'green' = 'blue';
      if (!isSpitter) {
        if (blueLeft > 0 && (i % 2 === 0 || greenLeft <= 0)) { color = 'blue'; blueLeft--; }
        else { color = 'green'; greenLeft--; }
      } else {
        color = (i + sIdx) % 2 === 0 ? 'green' : 'blue';
      }
      // Pick either an elevated ledge or a wide ground segment
      const targetSeg = groundSegments[i % groundSegments.length];
      const useLedge = isSpitter && i % 2 === 1 && elevated.length > 0;
      const ledge = elevated[i % elevated.length];
      const minX = useLedge ? ledge.x + 14 : Math.max(400, targetSeg.x + 48);
      const maxX = useLedge ? ledge.x + ledge.w - 52 : Math.max(minX + 110, targetSeg.x + targetSeg.w - 72);
      const baseY = useLedge ? ledge.y - 24 : 440 - 24;
      const hp = isSpitter ? 9 : 5;
      zlorps.push({
        id: `zl_${spec.id}_${i}`,
        x: Math.round(minX + ((maxX - minX) * ((i % 3) + 1)) / 4),
        y: baseY,
        vx: 0,
        vy: 0,
        width: 36,
        height: 24,
        patrolLeft: minX,
        patrolRight: Math.max(minX + 40, maxX),
        facing: i % 2 === 0 ? 'left' : 'right',
        color,
        isSpitter,
        health: hp,
        maxHealth: hp,
        speed: isSpitter ? 46 : color === 'green' ? 68 : 58,
        state: 'patrol',
        mouthOpen: 0,
        animTimer: i * 0.9,
        spitCooldown: 1.8 + (i % 3) * 0.65,
        spitWindupTimer: 0,
        hurtTimer: 0,
        slimeBalls: [],
      });
    }

    // Toxic Fume Geysers (volcano-like alien craters)
    const geysers: GeyserHazard[] = [];
    for (let i = 0; i < spec.geysers; i++) {
      const targetSeg = groundSegments[(i + 1) % groundSegments.length];
      const candidateX = Math.round(480 + i * ((spec.width - 780) / Math.max(1, spec.geysers)));
      const clampedSeg = groundSegments.find(s => candidateX > s.x + 56 && candidateX < s.x + s.w - 56) || targetSeg;
      const gxPos = Math.max(clampedSeg.x + 56, Math.min(clampedSeg.x + clampedSeg.w - 56, candidateX));
      geysers.push({
        id: `gy_${spec.id}_${i}`,
        x: gxPos,
        y: 440,
        width: 54,
        height: 28 + (i % 2) * 8,
        plumeHeight: 155 + (i % 3) * 28,
        state: i % 2 === 0 ? 'dormant' : 'bubbling',
        timer: 0.6 + (i * 0.45) % 1.4,
        dormantDuration: Math.max(1.4, 2.2 - sIdx * 0.05),
        warningDuration: 1.05,
        eruptDuration: 1.45,
        cooldownDuration: 0.95,
        fumeParticles: [],
        styleVariant: (i + sIdx) % 3,
      });
    }

    // Candidate space sample spawn spots ("sometimes they appear and sometimes they don't!")
    const sampleSpawnSpots: { id: string; x: number; y: number }[] = [];
    for (let i = 0; i < spec.sampleSpots; i++) {
      if (i % 2 === 0 && elevated.length > 0) {
        const ledge = elevated[Math.floor(i / 2) % elevated.length];
        sampleSpawnSpots.push({
          id: `sp${spec.id}_${i}`,
          x: Math.round(ledge.x + ledge.w * 0.5),
          y: ledge.y - 26,
        });
      } else {
        const sx = Math.round(420 + i * ((spec.width - 720) / Math.max(1, spec.sampleSpots)));
        const seg = groundSegments.find(s => sx > s.x + 40 && sx < s.x + s.w - 40) || groundSegments[0];
        sampleSpawnSpots.push({
          id: `sp${spec.id}_${i}`,
          x: Math.max(seg.x + 40, Math.min(seg.x + seg.w - 40, sx)),
          y: 412,
        });
      }
    }

    const midSeg = groundSegments[Math.floor(groundSegments.length / 2)] || groundSegments[0];
    const chestLedge = elevated[elevated.length - 1];

    const isReptilianStage = spec.id === 60;
    const realmStartX = spec.width - 40;
    const realmWidth = 1600;
    const finalWidth = isReptilianStage ? realmStartX + realmWidth : spec.width;
    const finalExitX = isReptilianStage ? finalWidth - 110 : spec.width - 140;

    if (isReptilianStage) {
      // Solid flat boss realm floor (exact 1600px width matching Cockatrice's Lair!)
      platforms.push({
        id: 'r60_boss_realm_floor',
        x: realmStartX - 20,
        y: 440,
        width: realmWidth + 40,
        height: 100,
        type: 'ruins',
      });
      // Tactical ledges spread across the 1600px realm to dodge sweeping tail whips & reach his lowered head
      platforms.push(
        { id: 'r60_realm_ledge_l', x: realmStartX + 240, y: 344, width: 150, height: 22, type: 'stone', oneWay: true },
        { id: 'r60_realm_ledge_m', x: realmStartX + 715, y: 300, width: 170, height: 22, type: 'stone', oneWay: true },
        { id: 'r60_realm_ledge_r', x: realmStartX + realmWidth - 390, y: 344, width: 150, height: 22, type: 'stone', oneWay: true }
      );
    }

    const reptilianBoss = isReptilianStage
      ? {
          id: 'boss_the_reptilian',
          name: 'The Reptilian',
          x: realmStartX + 640,
          y: 440 - 190,
          vx: 0,
          vy: 0,
          width: 240,
          height: 190,
          arenaLeft: realmStartX,
          arenaRight: finalWidth - 20,
          arenaFloorY: 440,
          health: 40,
          maxHealth: 40,
          displayHealth: 40,
          phase: 1 as const,
          facing: 'left' as const,
          activated: false,
          state: 'dormant' as const,
          stateTimer: 0,
          attackCooldown: 1.0,
          attackPatternIndex: 0,
          attacksSinceTired: 0,
          tiredHitLanded: false,
          summonTimer: 0,
          maxSummonTime: 14,
          summonKind: 'zlorps' as const,
          summonWaveCount: 0,
          invulnerableTimer: 0,
          hurtTimer: 0,
          animTimer: 0,
          jawOpen: 0,
          clawSwing: 0,
          tailWhipAngle: 0,
          spikeGlowColor: null,
          slashArcs: [],
          venomGlobs: [],
          doomShockwaveTimer: 0,
          defeatTimer: 0,
        }
      : undefined;

    return {
      id: spec.id,
      world: 10,
      worldName: 'The Roostria Planet',
      title: spec.title,
      subtitle: isReptilianStage
        ? 'Boss Realm: Survive all 3 stages of The Reptilian with your beak (3 DMG)!'
        : spec.subtitle,
      worldWidth: finalWidth,
      worldHeight: 540,
      spawnPoint: { x: 110, y: 392 },
      exitPoint: { x: finalExitX, y: 440 },
      theme: 'wasteland' as const,
      platforms,
      coins,
      chests: [
        {
          id: `ch_r${spec.id}_1`,
          x: chestLedge ? Math.round(chestLedge.x + chestLedge.w * 0.5 - 18) : spec.width - 420,
          y: chestLedge ? chestLedge.y - 32 : 408,
          width: 36,
          height: 32,
          opened: false,
          rewardType: 'coins' as const,
          rewardAmount: spec.chestAmt,
          animProgress: 0,
        },
      ],
      checkpoints: isReptilianStage
        ? [
            { id: 'cp_r60_1', x: Math.round(midSeg.x + midSeg.w * 0.5), y: 440, reached: false },
            { id: 'cp_r60_boss', x: realmStartX - 110, y: 440, reached: false },
          ]
        : [
            {
              id: `cp_r${spec.id}_1`,
              x: Math.round(midSeg.x + midSeg.w * 0.5),
              y: 440,
              reached: false,
            },
          ],
      enemies: [],
      wastelandTrees,
      wastelandStructures,
      zlorps,
      geysers,
      sampleSpawnSpots,
      ...(isReptilianStage
        ? {
            bossRealmStartX: realmStartX,
            reptilianBoss,
            spaceLizards: [],
          }
        : {}),
      hint: isReptilianStage
        ? '3 Stages: Normal Rage (Zlorps), Enraged Stage (Zlorps + all 3 lizards, 1-heart max bite), Max Rage (regen, 4 tail spikes & thick tri-color beam)!'
        : spec.spitters > 0
          ? 'Evolved Zlorps spit toxic waste! Dodge geyser fumes & press [F / X] to take space samples!'
          : 'Watch for bubbling geysers & wiggling Zlorps! Use [F / X] near glowing samples!',
    };
  }),
];

export function getLevelConfig(id: number): LevelConfig {
  const found = LEVELS.find(l => l.id === id);
  const lvl: LevelConfig = JSON.parse(JSON.stringify(found || LEVELS[0]));

  // World 4 is Jungle Biome, World 5 is Snowy Mountain Biome
  if (lvl.world === 4) {
    lvl.theme = 'jungle';
    // Boulders in World 4 come from jungle temple trap droppers and appear when reaching the other side!
    if (lvl.boulders) {
      lvl.boulders.forEach(b => {
        b.hasTrapDropper = true;
        b.trapDropperX = b.startX;
        b.trapDropperY = Math.max(70, b.startY - 200);
        b.triggered = false;
        b.isFalling = false;
        b.isRolling = false;
        b.y = b.trapDropperY;
      });
    }
  } else if (lvl.world === 5) {
    lvl.theme = 'snowy';
    // Boulders in World 5 also fall from temple traps with snowy and icy tarp canopy
    if (lvl.boulders) {
      lvl.boulders.forEach(b => {
        b.hasTrapDropper = true;
        b.trapDropperX = b.startX;
        b.trapDropperY = Math.max(70, b.startY - 200);
        b.triggered = false;
        b.isFalling = false;
        b.isRolling = false;
        b.y = b.trapDropperY;
      });
    }
  }

  // Ensure ALL checkpoint flags are strictly placed on solid, NON-MOVING platforms
  // and perfectly centered safely in the middle of the floating land (never on or off the edge!)
  if (lvl.checkpoints && lvl.platforms && lvl.platforms.length > 0) {
    const solidPlatforms = lvl.platforms.filter(p => !p.isMoving);

    lvl.checkpoints.forEach(cp => {
      // Find the supporting solid non-moving platform for this checkpoint
      let bestPlat = solidPlatforms.find(p => p.x <= cp.x && p.x + p.width >= cp.x);
      if (!bestPlat) {
        // Find the closest non-moving platform horizontally
        bestPlat = solidPlatforms.reduce((closest, p) => {
          const distCurrent = Math.abs((p.x + p.width / 2) - cp.x);
          const distClosest = Math.abs((closest.x + closest.width / 2) - cp.x);
          return distCurrent < distClosest ? p : closest;
        }, solidPlatforms[0]);
      }

      if (bestPlat) {
        // Anchor checkpoint firmly onto the solid platform without blindly overriding safe coordinates onto chests or hazards
        cp.y = bestPlat.y;
        const margin = Math.min(34, Math.floor(bestPlat.width / 4));
        const minX = Math.round(bestPlat.x + margin);
        const maxX = Math.round(bestPlat.x + bestPlat.width - margin);
        cp.x = Math.max(minX, Math.min(maxX, Math.round(cp.x)));

        // Never place a checkpoint directly behind/beside a chest on the same platform
        if (lvl.chests && lvl.chests.length > 0) {
          const nearbyChest = lvl.chests.find(
            ch => Math.abs((ch.y + ch.height) - bestPlat.y) <= 24 &&
                  ch.x + ch.width >= bestPlat.x &&
                  ch.x <= bestPlat.x + bestPlat.width
          );
          if (nearbyChest) {
            const chestCenter = nearbyChest.x + nearbyChest.width / 2;
            if (Math.abs(cp.x - chestCenter) < 58) {
              const leftSpot = Math.max(minX, Math.round(nearbyChest.x - 42));
              const rightSpot = Math.min(maxX, Math.round(nearbyChest.x + nearbyChest.width + 42));
              cp.x = Math.abs(leftSpot - chestCenter) >= Math.abs(rightSpot - chestCenter) ? leftSpot : rightSpot;
            }
          }
        }
      }
    });
  }

  // Guarantee buried dig spots ONLY appear in World 7 (the Desert lands) — never in Levels 1–30 or Peckerin Coast!
  if (lvl.theme !== 'desert' && lvl.chests) {
    lvl.chests.forEach(ch => {
      if (ch.isDigSite) {
        ch.isDigSite = false;
        ch.digProgress = 0;
      }
    });
  }

  // Roll probabilistic space sample spawns for World 10 wasteland stages ("sometimes they appear and sometimes they don't!")
  if (lvl.theme === 'wasteland' && lvl.sampleSpawnSpots && lvl.sampleSpawnSpots.length > 0) {
    const appearChance = lvl.id === 47 ? 0.72 : Math.min(0.75, 0.54 + (lvl.id - 47) * 0.02);
    lvl.sampleNodes = rollStageSampleSpawns(lvl.id, lvl.sampleSpawnSpots, appearChance);
  }

  return lvl;
}
