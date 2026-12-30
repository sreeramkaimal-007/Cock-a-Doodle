import type { DeathCause, PlayerHurtEffect } from './deathMessages';
export type { DeathCause, PlayerHurtEffect };

export type GrowthStage = 'egg' | 'baby' | 'juvenile' | 'teen' | 'adult';
export type ChickenGender = 'rooster' | 'hen';
export type EmoteId = 'squawk' | 'happy_hop' | 'angry_ruffle' | 'heart_flutter' | 'royal_strut' | 'golden_crow';

export type GameScreen = 
  | 'MENU'
  | 'GENDER_SELECT'
  | 'LEVEL_SELECT'
  | 'INTRO_CINEMATIC'
  | 'ENDING_CINEMATIC'
  | 'PLAYING'
  | 'PAUSED'
  | 'EVOLUTION'
  | 'WORLD_LOADING'
  | 'RESTART_LOADING'
  | 'DEATH_LOADING'
  | 'LEVEL_CLEAR'
  | 'GAME_OVER'
  | 'VICTORY'
  | 'HOW_TO_PLAY'
  | 'SETTINGS'
  | 'QUESTS_BADGES'
  | 'SHOP'
  | 'BESTIARY'
  | 'SAMPLE_INDEX'
  | 'EARNINGS'
  | 'TO_BE_CONTINUED'
  | 'OLD_GAME';

export type ArmorType = 'none' | 'iron' | 'gold' | 'diamond' | 'netherite' | 'coral';
export type CombArmorType = 'none' | 'copper_crest' | 'spiked_diadem' | 'sunburst_plume' | 'frost_tiara' | 'phoenix_crown';
export type SwordType = 'none' | 'iron' | 'gold' | 'diamond' | 'coral' | 'netherite';

export interface PlayerStats {
  maxHealth: number;
  speed: number;
  jumpForce: number;
  armor: ArmorType;
  comb_armor: CombArmorType;
  sword: SwordType;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  facing: 'left' | 'right';
  isGrounded: boolean;
  isJumping: boolean;
  jumpTime: number;
  isAttacking: boolean;
  attackTimer: number;
  attackCooldown: number;
  isBlocking: boolean;
  blockTimer: number;
  hasShield: boolean;
  health: number;
  maxHealth: number;
  invulnerableTimer: number;
  knockbackTimer: number;
  stage: GrowthStage;
  gender: ChickenGender;
  animState: 'idle' | 'walk' | 'jump' | 'fall' | 'attack' | 'hurt' | 'celebrate';
  animTimer: number;
  walkAnimTimer: number;
  onMovingPlatform: Platform | null;
  fireResistTimer?: number;
  poisonTimer?: number;
  poisonMaxDuration?: number;
  poisonTickTimer?: number;
  poisonTickInterval?: number;
  poisonDrainRemaining?: number;
  poisonKind?: 'venom' | 'toxic_waste' | 'reptilian_venom';
  activeEmote?: EmoteId | null;
  emoteTimer?: number;
  emoteDuration?: number;
  isCrouching?: boolean;
  standingHeight?: number;
  shieldSnatched?: boolean;
  hasAxe?: boolean;
  woodCount?: number;
  woodTarget?: number;
  onRaft?: boolean;
  raftPushProgress?: number;
  hasPaddle?: boolean;
  paddleStumpsChopped?: number;
  paddleStumpsTarget?: number;
  paddleStrokePhase?: number;
  hasBrush?: boolean;
  isBrushing?: boolean;
  brushTimer?: number;
  hasSampler?: boolean;
  isSampling?: boolean;
  samplerTimer?: number;
  selectedItem?: 'sword' | 'axe' | 'brush' | 'sampler';
  hurtEffect?: PlayerHurtEffect | null;
  hurtEffectTimer?: number;
  hurtEffectDuration?: number;
  isDying?: boolean;
  deathAnimTimer?: number;
  deathCause?: DeathCause;
  isFallingToDeath?: boolean;
}

export type PlatformType = 'wood' | 'grass' | 'stone' | 'ruins' | 'bridge' | 'fence';

export interface Platform {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  type: PlatformType;
  isMoving?: boolean;
  moveRangeX?: number;
  moveRangeY?: number;
  moveSpeed?: number;
  startX?: number;
  startY?: number;
  vx?: number;
  vy?: number;
  oneWay?: boolean;
}

export interface Coin {
  id: string;
  x: number;
  y: number;
  collected: boolean;
  radius: number;
  animOffset: number;
}

export interface BrushPickup {
  x: number;
  y: number;
  taken: boolean;
}

export interface TreasureChest {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  opened: boolean;
  rewardType:
    | 'coins'
    | 'heart'
    | 'iron_armor'
    | 'iron_sword'
    | 'gold_armor'
    | 'gold_sword'
    | 'diamond_armor'
    | 'diamond_sword'
    | 'netherite_armor'
    | 'coral_armor'
    | 'coral_sword'
    | 'shield';
  rewardAmount: number;
  animProgress: number;
  isDigSite?: boolean;
  digProgress?: number;
  isRockChest?: boolean;
  rockId?: string;
}

export interface Checkpoint {
  id: string;
  x: number;
  y: number;
  reached: boolean;
}

export interface ExitPortal {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type HazardType = 'spike' | 'volcano' | 'boulder' | 'thundercloud';

export interface VolcanoLavaParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface VolcanoHazard {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  state: 'inactive' | 'warning' | 'erupting' | 'cooldown';
  timer: number;
  warningDuration: number;
  eruptionDuration: number;
  cooldownDuration: number;
  lavaParticles: VolcanoLavaParticle[];
  isDead?: boolean;
  styleVariant?: number;
}

export interface BoulderHazard {
  id: string;
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  startX: number;
  startY: number;
  isFalling: boolean;
  isRolling: boolean;
  warningTimer: number;
  respawnTimer: number;
  rotation: number;
  speed: number;
  hasTrapDropper?: boolean;
  trapDropperX?: number;
  trapDropperY?: number;
  triggered?: boolean;
}

export interface ThundercloudHazard {
  id: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  width: number;
  state: 'idle' | 'tracking' | 'warning' | 'striking' | 'cooldown';
  timer: number;
  strikeDuration: number;
  warningDuration: number;
  cooldownDuration: number;
  isPeaceful?: boolean;
  isNormal?: boolean;
  styleVariant?: number;
}

export type EnemyType = 'wolf' | 'fox' | 'bear' | 'snake';

export interface DesertFalcon {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  homeX: number;
  homeY: number;
  patrolRange: number;
  facing: 'left' | 'right';
  state: 'soaring' | 'telegraph' | 'swooping' | 'recovering' | 'defeated' | 'perched' | 'hunting_snake';
  timer: number;
  targetX: number;
  targetY: number;
  swoopStartX: number;
  swoopStartY: number;
  swoopLowY: number;
  wingPhase: number;
  health: number;
  maxHealth: number;
  hurtTimer: number;
  variantIndex: number;
  dodgedThisSwoop?: boolean;
  targetSnakeId?: string;
  perchX?: number;
  perchY?: number;
}

export interface DesertBonePile {
  id: string;
  x: number;
  y: number;
  meatRemaining: number;
}

export interface SandCatWildlife {
  id: string;
  x: number;
  y: number;
  vx: number;
  patrolLeft: number;
  patrolRight: number;
  facing: 'left' | 'right';
  state: 'walk' | 'rest' | 'eat';
  stateTimer: number;
  animTimer: number;
  isBaby: boolean;
  variantIndex: number;
  targetBoneId?: string;
}

export interface DesertCactus {
  id: string;
  x: number;
  y: number; // Ground surface Y (cactus grows upward from y - height to y)
  width: number;
  height: number;
  variant: 0 | 1 | 2; // 0: Saguaro Giant, 1: Prickly Pear, 2: Golden Barrel
  hasFlower?: boolean;
  hitCooldown?: number;
}

export interface ShieldSnatchCutscene {
  active: boolean;
  completed: boolean;
  timer: number;
  phase: 'approach' | 'snatch' | 'escape' | 'done';
  falconX: number;
  falconY: number;
  falconFacing: 'left' | 'right';
  carryingShield: boolean;
  carryingSword?: boolean;
  speechText: string;
}

export interface AxeStump {
  x: number;
  y: number;
  axeTaken: boolean;
}

export interface ChoppableTree {
  id: string;
  x: number;
  y: number;
  height: number;
  hp: number;
  maxHp: number;
  state: 'standing' | 'falling' | 'fallen';
  fallAngle: number;
  fallVel: number;
  fallDir: 1 | -1;
  shakeTimer: number;
  variant: 'palm' | 'coastal_pine';
  stumpHp?: number;
  stumpMaxHp?: number;
  stumpChopped?: boolean;
  stumpShakeTimer?: number;
  fallFade?: number;
}

export interface WoodLogPickup {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  collected: boolean;
}

export interface CoastalRaft {
  x: number;
  y: number;
  width: number;
  height: number;
  state: 'unbuilt' | 'building' | 'built_on_shore' | 'pushing' | 'sailing' | 'docked' | 'broken';
  buildProgress: number;
  pushProgress: number;
  health: number;
  maxHealth: number;
  invulnTimer: number;
  bobPhase: number;
  laneOffsetY: number;
  vx: number;
  vy: number;
  dockX: number;
}

export interface SeaRock {
  id: string;
  x: number;
  y: number;
  laneY: number;
  width: number;
  height: number;
  hitCooldown: number;
  variant: number;
  foamPhase: number;
  hasChest?: boolean;
  hasCrab?: boolean;
  crabVariant?: number;
  crabRespawnTimer?: number;
  crumbling?: boolean;
  crumbleProgress?: number;
  destroyed?: boolean;
}

export interface SeafloorCrab {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  state: 'falling' | 'scuttling';
  floorY: number;
  patrolMinX: number;
  patrolMaxX: number;
  dir: 1 | -1;
  animPhase: number;
  variant: number;
  spinAngle: number;
}

export interface SeaShark {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseY: number;
  patrolLeft: number;
  patrolRight: number;
  facing: 'left' | 'right';
  state: 'stalking' | 'hunting_fish' | 'telegraph' | 'lunging' | 'submerging' | 'defeated';
  timer: number;
  animTimer: number;
  health: number;
  maxHealth: number;
  hurtTimer: number;
  variantIndex: number;
  targetGullId?: string;
  targetFishId?: string;
  hungerTimer?: number;
}

export type SeaFishSpecies =
  | 'clownfish'
  | 'blue_tang'
  | 'red_snapper'
  | 'golden_angelfish'
  | 'silver_mackerel'
  | 'catfish'
  | 'alligator_gar'
  | 'golden_koi'
  | 'bayou_bass'
  | 'spoonbill_paddlefish';

export type SwampReptileKind = 'crocodile' | 'alligator';

export interface SwampIsland {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  variant: 0 | 1 | 2;
}

export interface SwampPlant {
  id: string;
  x: number;
  y: number;
  kind: 'cypress' | 'willow' | 'mangrove' | 'cattails' | 'lily_pad' | 'venus_flytrap' | 'swamp_fern';
  scale: number;
  variant: number;
  hasFlower?: boolean;
  onWater?: boolean;
}

export interface SwampBug {
  id: string;
  kind: 'firefly' | 'dragonfly';
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  phase: number;
  variantIndex: 0 | 1 | 2;
  scale: number;
  facing: 'left' | 'right';
  eaten?: boolean;
  respawnTimer?: number;
}

export interface SwampFrog {
  id: string;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  targetX: number;
  targetY: number;
  hopProgress: number;
  facing: 'left' | 'right';
  state: 'idle' | 'croaking' | 'hopping' | 'tongue' | 'swimming';
  timer: number;
  croakAmount: number;
  tongueProgress: number;
  variantIndex: 0 | 1 | 2;
  onWater: boolean;
  scale: number;
  eaten?: boolean;
  respawnTimer?: number;
  targetBugId?: string;
  tongueTargetX?: number;
  tongueTargetY?: number;
  caughtBugKind?: 'firefly' | 'dragonfly';
  caughtBugVariant?: 0 | 1 | 2;
  hopIntoWater?: boolean;
  swimTimer?: number;
  padX?: number;
  padY?: number;
}

export interface SwampReptile {
  id: string;
  kind: SwampReptileKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseY: number;
  patrolLeft: number;
  patrolRight: number;
  facing: 'left' | 'right';
  state:
    | 'stalking'
    | 'hunting_fish'
    | 'hunting_frog'
    | 'climbing_to_land'
    | 'resting_on_land'
    | 'returning_to_water'
    | 'telegraph'
    | 'lunging'
    | 'tail_sweep'
    | 'submerging'
    | 'defeated';
  timer: number;
  animTimer: number;
  health: number;
  maxHealth: number;
  hurtTimer: number;
  variantIndex: number;
  targetFishId?: string;
  targetFrogId?: string;
  targetIslandId?: string;
  landRestX?: number;
  landRestY?: number;
  hungerTimer?: number;
  restCooldown?: number;
  attackType?: 'lunge' | 'tail_sweep';
  telegraphDuration?: number;
  attackPhase?: number;
  hasDealtAttackDamage?: boolean;
}

export interface SeaFish {
  id: string;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  minX: number;
  maxX: number;
  species: SeaFishSpecies;
  facing: 'left' | 'right';
  swimPhase: number;
  size: number;
  caught: boolean;
  respawnTimer?: number;
}

export interface CoastalSeagull {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  homeX: number;
  homeY: number;
  facing: 'left' | 'right';
  state: 'flying' | 'diving_fish' | 'carrying_fish' | 'diving_crab' | 'carrying_crab' | 'approaching_raft' | 'resting_on_raft' | 'resting_on_rock' | 'taking_off' | 'eaten';
  stateTimer: number;
  animTimer: number;
  hasFish: boolean;
  targetFishId?: string;
  caughtFishSpecies?: SeaFishSpecies;
  hasCrab?: boolean;
  targetCrabRockId?: string;
  caughtCrabVariant?: number;
  raftOffsetX: number;
  variantIndex: number;
  targetRockId?: string;
  respawnTimer?: number;
}

export interface Enemy {
  id: string;
  type: EnemyType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  patrolLeft: number;
  patrolRight: number;
  facing: 'left' | 'right';
  health: number;
  maxHealth: number;
  speed: number;
  damage: number;
  state: 'patrol' | 'chase' | 'attack' | 'hurt' | 'defeated';
  detectionRadius: number;
  isGrounded: boolean;
  animTimer: number;
  hurtTimer: number;
  isBossSummon?: boolean;
  deathTimer?: number;
  deathDuration?: number;
  deathSpinDir?: 1 | -1;
}

export interface BloodSplat {
  id: string;
  x: number;
  y: number;
  radiusX: number;
  radiusY: number;
  life: number;
  maxLife: number;
  kind: 'red' | 'zlorp' | 'lizard';
  scale: number;
  lobes: { ox: number; oy: number; rx: number; ry: number; rot: number }[];
  droplets: { ox: number; oy: number; r: number }[];
  isDrip?: boolean;
  vx?: number;
  vy?: number;
  targetY?: number | null;
  dripLength?: number;
  attachedPlatformId?: string;
  platformOffsetX?: number;
  platformOffsetY?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity?: number;
}

export interface FloatingText {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface Camera {
  x: number;
  y: number;
  viewportWidth: number;
  viewportHeight: number;
  worldWidth: number;
  worldHeight: number;
}

export interface BossFireProjectile {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  isDeflected: boolean;
  targetBoss?: boolean;
  life: number;
  isFading?: boolean;
  fadeTimer?: number;
  maxFadeTime?: number;
}

export interface CockatriceBoss {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  health: number;
  maxHealth: number; // 200 hearts EXP!
  phase: number;      // 1, 2, 3
  rageMode?: 'sky rage' | 'inferno rage' | 'max rage';
  state: 
    | 'intro_dialogue'
    | 'waiting_for_sam'
    | 'countdown'
    | 'flying_idle'
    | 'prepare_fire'
    | 'shooting_fire'
    | 'inferno_flame'
    | 'prepare_stomp'
    | 'stomping_platform'
    | 'prepare_claw'
    | 'clawing'
    | 'prepare_peck'
    | 'pecking'
    | 'prepare_tail_whip'
    | 'tail_whipping'
    | 'prepare_bite'
    | 'biting_platform'
    | 'prepare_summon'
    | 'waiting_summons'
    | 'stunned'
    | 'hurt'
    | 'defeated';
  stateTimer: number;
  dialogueIndex: number;
  dialogueCharIndex: number;
  dialogueTimer: number;
  stunHitsNeeded: number;
  stunTimer: number;
  maxStunTime: number;
  facing: 'left' | 'right';
  targetX: number;
  targetY: number;
  fireProjectiles: BossFireProjectile[];
  bitePlatformId?: string;
  biteTargetX: number;
  biteTargetY: number;
  animTimer: number;
  invulnerableTimer: number;
  wingAngle: number;
  jawOpen: number;
  biteTelegraphTimer?: number;
  bittenLandCraters?: { x: number; y: number; width: number; timer: number }[];
  shockwaves?: { x: number; y: number; vx: number; radius: number; timer: number }[];
  slashTrails?: { x: number; y: number; vx: number; timer: number }[];
  defeatSubState?: 'falling' | 'ground_talk_1' | 'exploding_ashes' | 'fly_away' | 'escaped';
  defeatTimer?: number;
  ashExplodeFlash?: number;
  displayHealth?: number;
  burnIntensity?: number;
  burntMarksCount?: number;
  crownBroken?: boolean;
  crownHits?: number;
  crownHitFlash?: number;
  crownHitThisAttack?: boolean;
  isShakingOff?: boolean;
  shakeOffTimer?: number;
  regrowGlowTimer?: number;
  countdownText?: string;
  countdownTimer?: number;
  infernoFlameTimer?: number;
  infernoFlameDuration?: number;
  infernoFlameStartX?: number;
  infernoFlameStartY?: number;
  infernoFlameBlockedTime?: number;
  summonWaveIndex?: number;
  summonWaveType?: EnemyType;
  attacksSinceSummon?: number;
  fireAttackType?: 'inferno' | 'fireballs';
  lastAttackType?: string;
  totalAttacksDone?: number;
  fireShotsFired?: number;
}

export interface SilkieSamFriend {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  state: 'waiting' | 'flying_in' | 'talk_psst' | 'talk_1' | 'dropping_shield' | 'talk_2' | 'dropping_sword' | 'talk_3' | 'flying_away' | 'gone';
  dialogueTimer: number;
  dialogueCharIndex: number;
  speechText: string;
  shieldDropped: boolean;
  shieldX: number;
  shieldY: number;
  shieldVy: number;
  shieldCollected: boolean;
  swordDropped?: boolean;
  swordX?: number;
  swordY?: number;
  swordVy?: number;
  swordCollected?: boolean;
  wingAngle: number;
}

export interface FarmerProjectile {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  life: number;
}

export interface FarmerMiniBoss {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  patrolLeft: number;
  patrolRight: number;
  facing: 'left' | 'right';
  health: number;
  maxHealth: number;
  displayHealth: number;
  mode: 'baby_encounter' | 'growing_visit' | 'adult_rematch';
  state: 'idle' | 'intro_talk' | 'patrol' | 'windup' | 'lunge' | 'toss' | 'hurt' | 'injured' | 'defeated';
  stateTimer: number;
  attackCooldown: number;
  hurtTimer: number;
  animTimer: number;
  speechText: string;
  speechTimer: number;
  speechCharIndex: number;
  hasIntroduced: boolean;
  hasMidFightLine: boolean;
  hitCount?: number;
  queuedSpeechText?: string;
  queuedSpeechTone?: 'gruff' | 'ouch' | 'rematch' | 'defeat';
  queuedSpeechDuration?: number;
  queuedSpeechDelay?: number;
  projectiles: FarmerProjectile[];
}

export interface LevelConfig {
  id: number;
  world: number;
  worldName: string;
  title: string;
  subtitle: string;
  worldWidth: number;
  worldHeight: number;
  spawnPoint: { x: number; y: number };
  exitPoint: { x: number; y: number };
  theme: 'coop' | 'trail' | 'juvenile' | 'jungle' | 'storm' | 'snowy' | 'fields' | 'desert' | 'coast' | 'swamp' | 'roostria' | 'wasteland';
  platforms: Platform[];
  coins: Coin[];
  chests: TreasureChest[];
  checkpoints: Checkpoint[];
  volcanoes?: VolcanoHazard[];
  boulders?: BoulderHazard[];
  thunderclouds?: ThundercloudHazard[];
  enemies?: Enemy[];
  farmer?: FarmerMiniBoss;
  cockatrice?: CockatriceBoss;
  spikes?: { x: number; y: number; width: number; height: number }[];
  hint?: string;
  silkieSam?: SilkieSamFriend;
  // World 7: The Desert Lands
  falcons?: DesertFalcon[];
  sandCats?: SandCatWildlife[];
  desertBones?: DesertBonePile[];
  cacti?: DesertCactus[];
  hasShieldSnatchCutscene?: boolean;
  // World 8: Peckerin Coast
  axeStump?: AxeStump;
  choppableTrees?: ChoppableTree[];
  woodLogs?: WoodLogPickup[];
  raft?: CoastalRaft;
  seaRocks?: SeaRock[];
  seafloorCrabs?: SeafloorCrab[];
  sharks?: SeaShark[];
  seagulls?: CoastalSeagull[];
  seaFish?: SeaFish[];
  waterStartX?: number;
  waterLevelY?: number;
  woodTarget?: number;
  paddleStumpsTarget?: number;
  // World 9: The Swamp Lands
  swampIslands?: SwampIsland[];
  swampReptiles?: SwampReptile[];
  swampPlants?: SwampPlant[];
  swampFrogs?: SwampFrog[];
  swampBugs?: SwampBug[];
  // World 10: The Roostria Planet & Alien Wasteland
  rocketPieces?: RocketPiece[];
  roostriaRocket?: RoostriaRocket;
  wastelandTrees?: WastelandTree[];
  reptilianBoss?: ReptilianBoss;
  spaceLizards?: SpaceLizardMinion[];
  bossRealmStartX?: number;
  wastelandStructures?: WastelandStructure[];
  hasLandedRocket?: boolean;
  zlorps?: ZlorpEnemy[];
  geysers?: GeyserHazard[];
  sampleNodes?: SpaceSampleNode[];
  sampleSpawnSpots?: { id: string; x: number; y: number }[];
  // Archaeology Brush pickup (shown on Level 1 to dig buried treasure mounds)
  brushPickup?: BrushPickup;
}

export type RocketPieceType = 'engine_nozzle' | 'fuel_tank' | 'fin_wing' | 'nose_cone' | 'control_gear';

export interface RocketPiece {
  id: string;
  x: number;
  y: number;
  type: RocketPieceType;
  label: string;
  collected: boolean;
  bobOffset: number;
}

export interface RoostriaRocket {
  x: number;
  y: number; // ground surface y directly under rocket base
  state:
    | 'broken'
    | 'fixing'
    | 'fixed_tilted'
    | 'upright_ready'
    | 'inside_cockpit'
    | 'countdown'
    | 'blastoff';
  fixProgress: number;     // 0..1 while installing the 5 pieces
  pushProgress: number;    // 0..1 while pushing from tilted to upright
  tiltAngle: number;       // radians: ~1.18 (lying sideways) -> 0 (pointing straight to sky)
  countdownTimer: number;  // 5 -> 0
  lastBeepNum: number;     // tracks integer countdown beeps (5,4,3,2,1)
  launchTimer: number;     // seconds elapsed since blastoff
  launchAltitude: number;  // vertical climb distance in pixels
  buttonPressed: boolean;
  buttonFlash: number;
  doorOpen: number;        // 0..1 boarding hatch open animation
  playerBracing: boolean;  // true while player actively pushes
}

export interface WastelandTree {
  x: number;
  y: number;
  variant: 'spiral_bulb' | 'umbrella_tendril' | 'crystal_bark';
  scale: number;
  phase: number;
}

export interface WastelandStructure {
  x: number;
  y: number;
  variant: 'relay_tower' | 'biodome' | 'alien_arch' | 'sat_dish' | 'conduit_pylon';
  scale: number;
  phase: number;
}

export type ZlorpColor = 'blue' | 'green';

export interface ZlorpSlimeBall {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: ZlorpColor;
  life: number;
}

export interface ZlorpEnemy {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  patrolLeft: number;
  patrolRight: number;
  facing: 'left' | 'right';
  color: ZlorpColor;
  isSpitter: boolean;
  health: number;
  maxHealth: number;
  speed: number;
  state: 'patrol' | 'alert' | 'chase' | 'windup' | 'hurt' | 'defeated';
  mouthOpen: number;       // 0..1 opens wide when player is close or spitting
  animTimer: number;
  deathTimer?: number;
  deathDuration?: number;
  spitCooldown: number;
  spitWindupTimer: number;
  hurtTimer: number;
  slimeBalls: ZlorpSlimeBall[];
  fromBossSummon?: boolean;
}

export interface SpaceLizardBomb {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  fuseTimer: number;
  maxFuse: number;
  color: 'violet' | 'lime';
  floorY: number;
}

export interface SpaceLizardVenomGlob {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  floorY: number;
}

export interface SpaceLizardMinion {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  facing: 'left' | 'right';
  health: number;
  maxHealth: number;
  speed: number;
  state: 'patrol' | 'chase' | 'bite_windup' | 'biting' | 'hurt' | 'defeated';
  stateTimer: number;
  biteCooldown: number;
  hurtTimer: number;
  animTimer: number;
  jawOpen: number;
  deathTimer?: number;
  deathDuration?: number;
  fromBossSummon?: boolean;
  isBomber?: boolean;
  bombCooldown?: number;
  holdingBomb?: boolean;
  bombs?: SpaceLizardBomb[];
  isSpitter?: boolean;
  spitCooldown?: number;
  spittingVenom?: boolean;
  venomGlobs?: SpaceLizardVenomGlob[];
  arenaLeft?: number;
  arenaRight?: number;
  arenaFloorY?: number;
}

export interface ReptilianVenomGlob {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
}

export interface ReptilianBoss {
  id: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  arenaLeft: number;
  arenaRight: number;
  arenaFloorY: number;
  health: number;
  maxHealth: number;
  displayHealth?: number;
  phase: 1 | 2 | 3;
  isRegenerating?: boolean;
  facing: 'left' | 'right';
  activated: boolean;
  state:
    | 'dormant'
    | 'roar_intro'
    | 'countdown'
    | 'idle'
    | 'stalk'
    | 'prepare_claw'
    | 'clawing'
    | 'prepare_bite'
    | 'biting'
    | 'prepare_tail_whip'
    | 'tail_whipping'
    | 'prepare_venom'
    | 'spitting_venom'
    | 'atomic_charge_1'
    | 'atomic_fire_1'
    | 'atomic_charge_2'
    | 'atomic_fire_2'
    | 'prepare_summon'
    | 'waiting_summons'
    | 'summon_doom_blast'
    | 'tired'
    | 'stunned'
    | 'hurt'
    | 'defeated';
  stateTimer: number;
  attackCooldown: number;
  attackPatternIndex: number;
  attacksSinceTired: number;
  tiredHitLanded?: boolean;
  stunHitsTaken?: number;
  lastAttackKind?: string;
  countdownText?: string;
  countdownTimer?: number;
  summonTimer: number;
  maxSummonTime: number;
  summonKind: 'zlorps' | 'lizards' | 'both';
  summonWaveCount: number;
  invulnerableTimer: number;
  hurtTimer: number;
  animTimer: number;
  jawOpen: number;
  clawSwing: number;
  tailWhipAngle?: number;
  biteLungeDir?: 1 | -1;
  spikeGlowColor?: 'blue' | 'green' | null;
  atomicTargetX?: number;
  atomicTargetY?: number;
  atomicShotNumber?: 1 | 2;
  atomicBeamAlpha?: number;
  slashArcs: { x: number; y: number; facing: 'left' | 'right'; life: number; maxLife: number }[];
  venomGlobs: ReptilianVenomGlob[];
  doomShockwaveTimer: number;
  defeatTimer: number;
}

export interface GeyserFumeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface GeyserHazard {
  id: string;
  x: number;
  y: number; // ground surface y
  width: number;
  height: number; // crater cone height
  plumeHeight: number; // toxic fume column height when erupting
  state: 'dormant' | 'bubbling' | 'erupting' | 'cooldown';
  timer: number;
  dormantDuration: number;
  warningDuration: number;
  eruptDuration: number;
  cooldownDuration: number;
  fumeParticles: GeyserFumeParticle[];
  styleVariant?: number;
}

export interface SpaceSampleNode {
  id: string;
  sampleId: string;
  x: number;
  y: number;
  present: boolean;
  collected: boolean;
  bobOffset: number;
  scanProgress: number;
}

export interface QuestItem {
  id: string;
  title: string;
  description: string;
  target: number;
  current: number;
  rewardCoins: number;
  completed: boolean;
  claimed: boolean;
  icon: string;
}

export interface BadgeItem {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  unlockedAt?: string;
  icon: string;
  tier: 'bronze' | 'silver' | 'gold' | 'diamond';
  isSecret?: boolean;
}

export interface ShopUpgrades {
  extraHearts?: number;
  speedBoost?: number;
  jumpBoost?: number;
  coinMagnet?: boolean;
  reviveToken?: boolean;
  luckyCorn?: number;
  ironBeak?: number;
  fluffyGlider?: boolean;
  goldenPlumage?: boolean;
}

export type ChickenSkinId = string;

export type DailyChallengeMetric =
  | 'coins_collected'
  | 'enemies_defeated'
  | 'levels_cleared'
  | 'flawless_clears'
  | 'chests_opened'
  | 'projectiles_deflected';

export interface DailyChallengesSave {
  dateKey: string;
  progress: Partial<Record<DailyChallengeMetric, number>>;
  claimedIds: string[];
  bonusClaimed?: boolean;
}

export type BobbyPelletType = 'regular' | 'exotic' | 'enchanting';

export interface BobbyEarningsState {
  stock: Record<BobbyPelletType, number>;
  owned: Record<BobbyPelletType, number>;
  nextRestockAt: number;
  totalFed?: number;
  totalEarned?: number;
}

export interface SaveData {
  unlockedLevel: number;
  totalCoins: number;
  armor: ArmorType;
  comb_armor: CombArmorType;
  sword: SwordType;
  preBossSword?: SwordType;
  gender: ChickenGender;
  hasSeenIntro: boolean;
  hasCompletedGame?: boolean;
  hasFinishedEntireGame?: boolean;
  hasDefeatedFarmerBoss?: boolean;
  hasShield?: boolean;
  levelCoinsCollected: Record<number, number>;
  soundEnabled: boolean;
  musicEnabled: boolean;
  sfxVolume?: number;
  musicVolume?: number;
  disableGore?: boolean;
  claimedQuests?: Record<string, boolean>;
  unlockedBadges?: string[];
  dailyChallenges?: DailyChallengesSave;
  stats?: {
    enemiesDefeated?: number;
    deaths?: number;
    trapsTriggered?: number;
    projectilesDeflected?: number;
    levelsClearedWithoutDamage?: number;
    visitedCoopEvolved?: boolean;
    shopPurchases?: number;
  };
  hasVisitedShop?: boolean;
  hasSeenSamLevel1Joke?: boolean;
  hasClaimedBossReward?: boolean;
  hasClaimedReptilianReward?: boolean;
  shopClosedUntil?: number;
  upgrades?: ShopUpgrades;
  selectedSkin?: ChickenSkinId;
  unlockedSkins?: ChickenSkinId[];
  difficulty?: 'easy' | 'normal' | 'hard';
  collectedCoinIds?: string[];
  activatedCheckpointIds?: string[];
  openedChestIds?: string[];
  defeatedWorldEnemyIds?: string[];
  discoveredWorlds?: number[];
  encounteredEnemies?: string[];
  enemyDefeatCounts?: Record<string, number>;
  bestiarySoundsPlayed?: string[];
  unlockedEmotes?: EmoteId[];
  emoteUseCounts?: Partial<Record<EmoteId, number>>;
  deathCausesEncountered?: DeathCause[];
  dailyQuestCompletionCounts?: Record<string, number>;
  dailyQuestCompletedDates?: Record<string, string>;
  gamePlayCount?: number;
  pressedClosedShop?: boolean;
  lightningStrikeCount?: number;
  uncoveredOldGame?: boolean;
  bobbyState?: BobbyEarningsState;
  hasBrush?: boolean;
  hasAxe?: boolean;
  hasSampler?: boolean;
  discoveredSamples?: string[];
  sampleInventory?: Record<string, number>;
  samplesSoldCount?: number;
  unlockedArmors?: ArmorType[];
  unlockedCombArmors?: CombArmorType[];
  unlockedSwords?: SwordType[];
  displayName?: string;
  profileAvatarPixels?: string;
  profileNameStyle?: 'classic' | 'fire' | 'ocean' | 'royal' | 'emerald' | 'rainbow';
  profileFrameStyle?: 'gold' | 'wood' | 'flame' | 'frost' | 'jungle' | 'starlight';
  profileTitle?: string;
  profileBio?: string;
  profileBannerTheme?: 'meadow' | 'forest' | 'jungle' | 'arctic' | 'volcano' | 'desert' | 'coast' | 'swamp';
}
