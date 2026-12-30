import { 
  PlayerState, LevelConfig, Camera, Particle, BloodSplat, FloatingText, Platform, SaveData, Enemy, TreasureChest, ChickenGender, CockatriceBoss, ArmorType, CombArmorType, SwordType, FarmerMiniBoss, EmoteId, ShieldSnatchCutscene, DeathCause, PlayerHurtEffect, ReptilianBoss, SpaceLizardMinion, CoastalRaft
} from './types';
import { getLevelConfig } from './levels';
import { audio } from './audio';
import { getEmoteDefinition } from './emotes';
import { getCombArmorDefinition } from './combArmor';
import { getSampleById, RARITY_META } from './samples';

export interface GameEngineCallbacks {
  onLevelClear: (levelId: number, coinsEarned: number) => void;
  onGameOver: (cause?: DeathCause) => void;
  onLifeLost?: (remainingHealth: number, maxHealth: number, cause: 'enemy' | 'pit') => void;
  onVictory: (totalCoins: number) => void;
  onEvolution: (stage: 'juvenile' | 'teen' | 'adult') => void;
  onStatsUpdate: (health: number, coins: number, stage: PlayerState['stage'], armor?: ArmorType, sword?: SwordType, hasShield?: boolean) => void;
  onActionStat?: (statType: 'enemiesDefeated' | 'deaths' | 'trapsTriggered' | 'projectilesDeflected' | 'levelsClearedWithoutDamage' | 'visitedCoopEvolved' | 'lightningStrikes') => void;
  onSaveDataUpdate?: (patch: Partial<SaveData>) => void;
  onEnemyEncountered?: (enemyId: string) => void;
  onEnemyDefeated?: (enemyId: string) => void;
  onFarmerBossDefeated?: () => void;
  onStationaryJump?: (count: number) => void;
}

export class GameEngine {
  public player: PlayerState;
  public level: LevelConfig;
  public camera: Camera;
  public particles: Particle[] = [];
  public bloodSplats: BloodSplat[] = [];
  public floatingTexts: FloatingText[] = [];
  public activeSampleTargetId: string | null = null;
  public coinsEarnedThisLevel = 0;
  public isPaused = false;
  public time = 0;
  public tookDamageThisLevel = false;
  private callbacks: GameEngineCallbacks;
  private currentCheckpoint: { x: number; y: number } | null = null;
  private input = {
    left: false,
    right: false,
    jump: false,
    attack: false,
    block: false,
    down: false,
  };
  private canvasWidth = 960;
  private canvasHeight = 540;
  public swordType: SwordType = 'none';
  public armorType: ArmorType = 'none';
  public combArmorType: CombArmorType = 'none';
  public hasShield: boolean = false;
  public shieldSnatchCutscene: ShieldSnatchCutscene | null = null;
  private stepTimer = 0;
  private farmerStepTimer = 0;
  private bossStepTimer = 0;
  private lastBossX: number | null = null;
  private enemyStepTimers = new Map<string, number>();
  private crocMissedCooldown = new Map<string, number>();
  private sharkMissedCooldown = new Map<string, number>();
  private sharkHitPlayer = new Set<string>();
  private activePredatorAttackerId: string | null = null;
  private lastPredatorAttackerId: string | null = null;
  private predatorTurnCooldown = 0;
  private baseCamX = 0;
  private baseCamY = 0;
  private shakeIntensity = 0;
  private shakeDuration = 0;
  private shakeTimer = 0;
  public shakeOffsetX = 0;
  public shakeOffsetY = 0;
  private jumpTrailTimer = 0;
  private dashTrailTimer = 0;
  public saveData: SaveData;
  private reviveTokenUsed = false;
  public samLevel1State: 'idle' | 'line1' | 'line2' | 'done' = 'idle';
  public samLevel1Timer = 0;
  private reportedEncounters = new Set<string>();
  private emoteParticleTimer = 0;
  private farmerBossDefeatNotified = false;
  private pendingTimers: number[] = [];
  private destroyed = false;

  private scheduleTimer(fn: () => void, ms: number) {
    if (typeof window === 'undefined') return;
    const id = window.setTimeout(() => {
      this.pendingTimers = this.pendingTimers.filter(t => t !== id);
      if (!this.destroyed) fn();
    }, ms);
    this.pendingTimers.push(id);
  }

  public destroy() {
    this.destroyed = true;
    this.isPaused = true;
    this.setInput({ left: false, right: false, jump: false, attack: false, block: false, down: false });
    if (typeof window !== 'undefined') {
      for (const id of this.pendingTimers) {
        window.clearTimeout(id);
      }
    }
    this.pendingTimers = [];
  }

  public setDifficulty(diff: 'easy' | 'normal' | 'hard') {
    this.saveData.difficulty = diff;
  }

  public setDisableGore(disabled: boolean) {
    this.saveData.disableGore = disabled;
    if (disabled) {
      this.bloodSplats = [];
    }
  }

  constructor(
    levelId: number,
    saveData: SaveData,
    canvasWidth: number,
    canvasHeight: number,
    callbacks: GameEngineCallbacks
  ) {
    this.canvasWidth = canvasWidth;
    this.canvasHeight = canvasHeight;
    this.callbacks = callbacks;
    this.saveData = saveData;
    if (Array.isArray(saveData.encounteredEnemies)) {
      saveData.encounteredEnemies.forEach(id => this.reportedEncounters.add(id));
    }
    this.armorType = 'none';
    this.combArmorType = saveData.comb_armor || 'none';
    // Sword is ONLY used on Level 30 (and briefly at Level 31 start before the Falcon snatches it!)
    // Levels 1-29 (including Level 10) and Levels 32+ have no sword equipped.
    this.swordType = levelId === 30 && saveData.hasCompletedGame ? 'iron' : 'none';
    this.hasShield = Boolean(saveData.hasShield);

    this.level = getLevelConfig(levelId);
    this.camera = {
      x: 0,
      y: 0,
      viewportWidth: canvasWidth,
      viewportHeight: canvasHeight,
      worldWidth: this.level.worldWidth,
      worldHeight: this.level.worldHeight,
    };

    // Keep evolved form if level was already unlocked or chicken grew up
    const stage = this.getStageForLevel(levelId, saveData.unlockedLevel || 1);
    const gender = saveData.gender || 'rooster';
    const size = this.getSizeForStage(stage, gender);
    const combHeartBonus = this.combArmorType === 'phoenix_crown' ? 1 : 0;
    const maxHP = 3 + (saveData.upgrades?.extraHearts || 0) + combHeartBonus;

    // Only clear equipment if playing Level 1 as an actual baby chick on a fresh run!
    // When replaying Level 1 as an evolved chicken (juvenile, teen, or adult), all gear is preserved!
    const isEvolvedRevisit = (saveData.unlockedLevel || 1) >= 10 || stage !== 'baby';
    if (levelId === 1 && !isEvolvedRevisit) {
      this.armorType = 'none';
      this.swordType = 'none';
      this.hasShield = false;
    }

    this.player = {
      x: this.level.spawnPoint.x,
      y: this.level.spawnPoint.y,
      vx: 0,
      vy: 0,
      width: size.w,
      height: size.h,
      facing: 'right',
      isGrounded: false,
      isJumping: false,
      jumpTime: 0,
      isAttacking: false,
      attackTimer: 0,
      attackCooldown: 0,
      isBlocking: false,
      blockTimer: 0,
      hasShield: this.hasShield,
      health: maxHP,
      maxHealth: maxHP,
      invulnerableTimer: 0,
      knockbackTimer: 0,
      stage,
      gender,
      animState: 'idle',
      animTimer: 0,
      walkAnimTimer: 0,
      onMovingPlatform: null,
      fireResistTimer: 0,
      poisonTimer: 0,
      poisonMaxDuration: 0,
      poisonTickTimer: 0,
      poisonTickInterval: 1.6,
      poisonDrainRemaining: 0,
      poisonKind: 'venom',
      activeEmote: null,
      emoteTimer: 0,
      emoteDuration: 0,
      isCrouching: false,
      standingHeight: size.h,
      shieldSnatched: this.level.theme === 'desert',
      hasAxe: Boolean(this.level.theme === 'coast' && this.level.id > 36 && saveData.hasAxe),
      woodCount: 0,
      woodTarget: this.level.woodTarget || 0,
      onRaft: false,
      raftPushProgress: 0,
      hasPaddle: Boolean((this.level.theme === 'coast' && this.level.id > 36) || this.level.theme === 'swamp'),
      paddleStumpsChopped: 0,
      paddleStumpsTarget: this.level.paddleStumpsTarget || 0,
      paddleStrokePhase: 0,
      hasBrush: Boolean(saveData.hasBrush),
      isBrushing: false,
      brushTimer: 0,
      hasSampler: Boolean(saveData.hasSampler || this.level.theme === 'wasteland'),
      isSampling: false,
      samplerTimer: 0,
      selectedItem: 'sword',
    };
    if (this.level.theme === 'wasteland' && !this.saveData.hasSampler) {
      this.saveData.hasSampler = true;
      this.callbacks.onSaveDataUpdate?.({ hasSampler: true });
    }

    // World 7: the Desert lands — Falcon snatches BOTH the Royal Shield AND Iron Sword in Level 31 cutscene,
    // and player must traverse the Desert Lands without a shield or sword using crouch (Down Arrow / S)!
    if (this.level.theme === 'desert') {
      if (this.level.hasShieldSnatchCutscene) {
        // Show Royal Shield & Iron Sword briefly in Level 31 cutscene before Falcon snatches both!
        this.hasShield = true;
        this.player.hasShield = true;
        this.player.isBlocking = true;
        this.player.shieldSnatched = false;
        this.swordType = 'iron';
        this.shieldSnatchCutscene = {
          active: true,
          completed: false,
          timer: 0,
          phase: 'approach',
          falconX: this.level.spawnPoint.x + 560,
          falconY: 75,
          falconFacing: 'left',
          carryingShield: false,
          carryingSword: false,
          speechText: '',
        };
      } else {
        this.hasShield = false;
        this.player.hasShield = false;
        this.player.shieldSnatched = true;
        this.swordType = 'none';
      }
    }

    // World 8 (Levels 37-40) & World 9 (Levels 41-45): Continue sailing directly aboard your wooden raft!
    if ((this.level.theme === 'coast' || this.level.theme === 'swamp') && this.level.raft && this.level.raft.state === 'sailing') {
      this.player.onRaft = true;
      this.player.x = this.level.raft.x + this.level.raft.width * 0.36;
      this.player.y = this.level.raft.y - this.player.height + 6;
      this.player.facing = 'right';
    }

    this.currentCheckpoint = { ...this.level.spawnPoint };

    // Auto-equip defaults only if no armor is currently equipped (sword is NEVER auto-equipped on Levels 1-29 or 32+)
    if (this.armorType === 'none') {
      if (this.player.stage === 'teen' || this.player.stage === 'adult') {
        this.armorType = 'gold';
      } else if (this.player.stage === 'juvenile') {
        this.armorType = 'iron';
      }
    }
    if (levelId < 30 || levelId > 31) {
      this.swordType = 'none';
    }

    // Anchor checkpoint flags firmly on non-moving platforms while preserving safe offsets away from chests & hazards
    this.level.checkpoints.forEach(checkpoint => {
      const solidPlats = this.level.platforms.filter(pl => !pl.isMoving);
      const candidates = solidPlats.length > 0 ? solidPlats : this.level.platforms;
      const matching = candidates.filter(
        pl => pl.x <= checkpoint.x + 80 && pl.x + pl.width >= checkpoint.x - 80
      );
      if (matching.length > 0) {
        matching.sort((a, b) => Math.abs(a.y - checkpoint.y) - Math.abs(b.y - checkpoint.y));
        const plat = matching[0];
        checkpoint.y = plat.y;
        const margin = Math.min(34, Math.floor(plat.width / 4));
        const minX = Math.round(plat.x + margin);
        const maxX = Math.round(plat.x + plat.width - margin);
        checkpoint.x = Math.max(minX, Math.min(maxX, Math.round(checkpoint.x)));

        if (this.level.chests && this.level.chests.length > 0) {
          const nearbyChest = this.level.chests.find(
            ch => Math.abs((ch.y + ch.height) - plat.y) <= 24 &&
                  ch.x + ch.width >= plat.x &&
                  ch.x <= plat.x + plat.width
          );
          if (nearbyChest) {
            const chestCenter = nearbyChest.x + nearbyChest.width / 2;
            if (Math.abs(checkpoint.x - chestCenter) < 58) {
              const leftSpot = Math.max(minX, Math.round(nearbyChest.x - 42));
              const rightSpot = Math.min(maxX, Math.round(nearbyChest.x + nearbyChest.width + 42));
              checkpoint.x = Math.abs(leftSpot - chestCenter) >= Math.abs(rightSpot - chestCenter) ? leftSpot : rightSpot;
            }
          }
        }
      }
    });

    // Ensure enemies do not patrol directly through checkpoint safe standing zones
    if (this.level.enemies && this.level.checkpoints) {
      this.level.enemies.forEach(enemy => {
        this.level.checkpoints.forEach(cp => {
          if (Math.abs(enemy.y - cp.y) < 70) {
            if (cp.x >= enemy.patrolLeft && cp.x <= enemy.patrolRight) {
              if (cp.x - enemy.patrolLeft > enemy.patrolRight - cp.x) {
                enemy.patrolRight = Math.max(enemy.patrolLeft + 40, cp.x - 70);
              } else {
                enemy.patrolLeft = Math.min(enemy.patrolRight - 40, cp.x + 70);
              }
              enemy.x = Math.max(enemy.patrolLeft, Math.min(enemy.patrolRight - enemy.width, enemy.x));
            }
          }
        });
      });
    }

    // When returning to previous levels after defeating the boss / completing the game:
    // Enemies are gone, moving platforms stop moving, volcanoes die, and thunderclouds become peaceful normal clouds!
    if (this.saveData.hasCompletedGame && levelId < 30) {
      this.level.enemies = [];
      this.level.platforms.forEach(p => {
        p.isMoving = false;
        p.moveSpeed = 0;
        p.vx = 0;
        p.vy = 0;
      });
      this.level.volcanoes?.forEach(v => {
        v.isDead = true;
        v.state = 'inactive';
        v.timer = 999999;
        v.lavaParticles = [];
      });
      this.level.thunderclouds?.forEach(th => {
        th.isPeaceful = true;
        th.isNormal = true;
        th.state = 'idle';
        th.timer = 999999;
      });
      this.level.boulders?.forEach(b => {
        b.isRolling = false;
        b.isFalling = false;
        b.speed = 0;
        b.vx = 0;
        b.vy = 0;
      });
    }

    // Always restore previously collected coins, opened chests, and stepped-on checkpoints when revisiting a level
    const collectedSet = new Set(this.saveData.collectedCoinIds || []);
    this.level.coins.forEach(c => {
      const coinKey = `${levelId}_${c.id}`;
      if (collectedSet.has(coinKey)) {
        c.collected = true;
      }
    });

    const openedChestSet = new Set(this.saveData.openedChestIds || []);
    this.level.chests.forEach(chest => {
      // On Level 10, always keep the Sword Chest closed on entry so the player must open it to get their sword!
      if (levelId === 10 && chest.id === 'j10_chest') {
        chest.opened = false;
        return;
      }
      const chestKey = `${levelId}_${chest.id}`;
      if (openedChestSet.has(chestKey)) {
        chest.opened = true;
      }
    });

    if (levelId === 10) {
      this.callbacks.onStatsUpdate(
        this.player.health,
        this.coinsEarnedThisLevel,
        this.player.stage,
        this.armorType,
        this.swordType,
        this.hasShield
      );
    }

    const checkpointSet = new Set(this.saveData.activatedCheckpointIds || []);
    this.level.checkpoints.forEach(cp => {
      const cpKey = `${levelId}_${cp.id}`;
      if (checkpointSet.has(cpKey)) {
        cp.reached = true;
      }
    });

    // Across ALL worlds (1–10), permanently remove only the specific enemies
    // the player already killed — any enemies missed remain in the level until New Run!
    const defeatedSet = new Set(this.saveData.defeatedWorldEnemyIds || []);
    if (this.level.enemies) {
      this.level.enemies = this.level.enemies.filter(e => e.isBossSummon || !defeatedSet.has(`${levelId}_${e.id}`));
    }
    if (this.level.falcons) {
      this.level.falcons = this.level.falcons.filter(f => !defeatedSet.has(`${levelId}_${f.id}`));
    }
    if (this.level.sharks) {
      this.level.sharks = this.level.sharks.filter(s => !defeatedSet.has(`${levelId}_${s.id}`));
    }
    if (this.level.swampReptiles) {
      this.level.swampReptiles = this.level.swampReptiles.filter(r => !defeatedSet.has(`${levelId}_${r.id}`));
    }
    if (this.level.zlorps) {
      this.level.zlorps = this.level.zlorps.filter(z => z.fromBossSummon || !defeatedSet.has(`${levelId}_${z.id}`));
    }
    if (this.level.spaceLizards) {
      this.level.spaceLizards = this.level.spaceLizards.filter(l => l.fromBossSummon || !defeatedSet.has(`${levelId}_${l.id}`));
    }
    if (this.level.reptilianBoss && defeatedSet.has(`${levelId}_${this.level.reptilianBoss.id}`)) {
      const rb = this.level.reptilianBoss;
      rb.health = 0;
      rb.displayHealth = 0;
      rb.state = 'defeated';
      rb.activated = false;
      rb.defeatTimer = 999;
      rb.venomGlobs = [];
      rb.slashArcs = [];
      this.scheduleTimer(() => {
        this.addFloatingText('★ THE REPTILIAN ALREADY DEFEATED — PRESS NEW RUN TO REMATCH! ★', this.player.x + 120, this.player.y - 36, '#fde047');
      }, 350);
    }

    // In Level 30, if the Cockatrice boss was already defeated in this run, keep it defeated & gone until New Run!
    if (this.level.cockatrice && this.saveData.hasCompletedGame) {
      const boss = this.level.cockatrice;
      boss.health = 0;
      boss.displayHealth = 0;
      boss.state = 'defeated';
      boss.defeatSubState = 'escaped';
      boss.ashExplodeFlash = 0;
      boss.fireProjectiles = [];
      boss.shockwaves = [];
      boss.slashTrails = [];
      boss.bittenLandCraters = [];
      if (this.level.silkieSam) {
        this.level.silkieSam.state = 'gone';
        this.level.silkieSam.shieldDropped = false;
        this.level.silkieSam.shieldCollected = true;
        this.level.silkieSam.swordDropped = false;
        this.level.silkieSam.swordCollected = true;
      }
      this.scheduleTimer(() => {
        this.addFloatingText('★ BOSS ALREADY DEFEATED — PRESS NEW RUN TO FIGHT AGAIN! ★', this.player.x + 120, this.player.y - 36, '#fde047');
      }, 350);
    } else if (this.level.silkieSam) {
      // In Level 30, Silkie Sam always prepares to gift the Royal Shield and Netherite Sword!
      this.level.silkieSam.shieldCollected = false;
      this.level.silkieSam.shieldDropped = false;
      this.level.silkieSam.swordCollected = false;
      this.level.silkieSam.swordDropped = false;
      this.level.silkieSam.state = 'waiting';
    }

    if (!this.level.enemies) {
      this.level.enemies = [];
    }

    // Configure Level 1 Mini-Boss: Old Farmer Jed
    // - Once defeated in Adult Rematch, he stays defeated & gone until the player starts a New Run!
    // - As Baby Chick: use peck (X / K) -> Farmer gets injured & limps aside (not permanently defeated)
    // - Returning as Adult (before defeating him): full adult rematch fight!
    // - Returning as Juvenile / Teen: Farmer nurses his shin and challenges you to return as an adult
    const farmerAlreadyDefeated = Boolean(this.saveData.hasDefeatedFarmerBoss);
    if (this.level.farmer) {
      if (farmerAlreadyDefeated) {
        this.level.farmer = undefined;
        this.scheduleTimer(() => {
          this.addFloatingText('★ FARMER JED ALREADY DEFEATED — PRESS NEW RUN TO REMATCH! ★', this.player.x + 90, this.player.y - 54, '#fde047');
        }, 450);
      } else {
        const f = this.level.farmer;
        if (this.player.stage === 'baby') {
          f.mode = 'baby_encounter';
          f.maxHealth = 4;
          f.health = 4;
          f.displayHealth = 4;
          f.state = 'idle';
        } else if (this.player.stage === 'adult') {
          f.mode = 'adult_rematch';
          f.maxHealth = 24;
          f.health = 24;
          f.displayHealth = 24;
          f.state = 'idle';
        } else {
          f.mode = 'growing_visit';
          f.maxHealth = 12;
          f.health = 12;
          f.displayHealth = 12;
          f.state = 'injured';
          f.x = 32;
          f.facing = 'right';
        }
        f.hitCount = 0;
        f.queuedSpeechText = undefined;
        f.queuedSpeechDelay = 0;
        f.projectiles = [];
      }
    }

    // Hide the Level 31 Archaeology Brush once already collected
    if (this.level.brushPickup && this.saveData.hasBrush) {
      this.level.brushPickup = undefined;
    }

    if (levelId === 1 && saveData.hasSeenSamLevel1Joke) {
      this.samLevel1State = 'done';
    }

    // Secret Badge: "Back Home" - Revisit level 1 as an evolved chicken!
    if (levelId === 1 && isEvolvedRevisit) {
      this.callbacks.onActionStat?.('visitedCoopEvolved');
      this.scheduleTimer(() => {
        this.addFloatingText('★ SECRET BADGE UNLOCKED: BACK HOME! ★', this.player.x + this.player.width / 2, this.player.y - 35, '#fde047');
      }, 400);
    }
  }

  public resize(width: number, height: number) {
    this.canvasWidth = width;
    this.canvasHeight = height;
    this.camera.viewportWidth = width;
    this.camera.viewportHeight = height;
  }

  public respawnAtSamSpot() {
    const sam = this.level.silkieSam;
    const groundY = 460;
    const samCenterX = 240;

    // Return directly to the spot where Silkie Sam leaves the Royal Shield & Netherite Sword
    if (this.player.standingHeight) {
      this.player.height = this.player.standingHeight;
    }
    this.player.isCrouching = false;
    this.player.x = Math.round(samCenterX - this.player.width / 2);
    this.player.y = groundY - this.player.height;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.facing = 'right';
    this.player.isGrounded = true;
    this.player.isJumping = false;
    this.player.isAttacking = false;
    this.player.isBlocking = false;
    this.player.isFallingToDeath = false;
    this.player.knockbackTimer = 0;
    this.player.invulnerableTimer = 2.0;
    this.player.fireResistTimer = 0;
    this.player.poisonTimer = 0;
    this.player.poisonMaxDuration = 0;
    this.player.poisonTickTimer = 0;
    this.player.poisonDrainRemaining = 0;
    this.player.onMovingPlatform = null;
    this.player.health = this.player.maxHealth;

    if (sam) {
      if (!sam.shieldCollected) {
        sam.shieldDropped = true;
        sam.shieldX = samCenterX - 18;
        sam.shieldY = 440;
        sam.shieldVy = 0;
      } else {
        this.hasShield = true;
        this.player.hasShield = true;
      }

      if (!sam.swordCollected) {
        sam.swordDropped = true;
        sam.swordX = samCenterX + 20;
        sam.swordY = 440;
        sam.swordVy = 0;
      } else {
        this.swordType = 'iron';
      }
      sam.state = 'gone';
    }

    this.level.enemies = [];
    this.particles = [];
    this.bloodSplats = [];
    this.floatingTexts = [];

    const boss = this.level.cockatrice;
    if (boss && !this.saveData.hasCompletedGame) {
      boss.x = 680;
      boss.y = 160;
      boss.vx = 0;
      boss.vy = 0;
      boss.health = boss.maxHealth;
      boss.displayHealth = boss.maxHealth;
      boss.phase = 1;
      boss.rageMode = 'sky rage';
      boss.burntMarksCount = 0;
      boss.burnIntensity = 0;
      boss.isShakingOff = false;
      boss.shakeOffTimer = 0;
      boss.regrowGlowTimer = 0;
      boss.ashExplodeFlash = 0;
      boss.fireProjectiles = [];
      boss.shockwaves = [];
      boss.slashTrails = [];
      boss.bittenLandCraters = [];
      boss.summonWaveIndex = 0;
      boss.attacksSinceSummon = 0;
      boss.summonWaveType = undefined;
      boss.state = 'countdown';
      boss.countdownTimer = 3.99;
      boss.countdownText = '3..';
      boss.stateTimer = 0;
      boss.jawOpen = 0;
      boss.crownHits = 0;
      boss.crownBroken = false;
      boss.crownHitFlash = 0;
      boss.crownHitThisAttack = false;
    }

    this.player.isDying = false;
    this.player.deathAnimTimer = 0;
    this.player.deathCause = undefined;
    this.player.hurtEffect = null;
    this.player.hurtEffectTimer = 0;
    this.player.hurtEffectDuration = 0;
    this.player.isFallingToDeath = false;

    this.isPaused = false;
    if (this.saveData.hasCompletedGame) {
      audio.playMusic('coop');
    } else {
      audio.playCountdownPip(3);
      audio.playMusic('boss');
    }
    this.addFloatingText("★ BACK AT SAM'S WEAPON SPOT! ★", this.player.x + this.player.width / 2, this.player.y - 28, '#38bdf8');
    this.callbacks.onStatsUpdate(
      this.player.health,
      this.coinsEarnedThisLevel,
      this.player.stage,
      this.armorType,
      this.swordType,
      this.hasShield
    );
  }

  public respawnAtReptilianRealm() {
    const rb = this.level.reptilianBoss;
    if (!rb) return;
    const floorY = rb.arenaFloorY;

    if (this.player.standingHeight) {
      this.player.height = this.player.standingHeight;
    }
    this.player.isCrouching = false;
    this.player.x = Math.round(rb.arenaLeft + 92);
    this.player.y = floorY - this.player.height;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.facing = 'right';
    this.player.isGrounded = true;
    this.player.isJumping = false;
    this.player.isAttacking = false;
    this.player.isBlocking = false;
    this.player.isFallingToDeath = false;
    this.player.knockbackTimer = 0;
    this.player.invulnerableTimer = 2.0;
    this.player.fireResistTimer = 0;
    this.player.poisonTimer = 0;
    this.player.poisonMaxDuration = 0;
    this.player.poisonTickTimer = 0;
    this.player.poisonDrainRemaining = 0;
    this.player.onMovingPlatform = null;
    this.player.health = this.player.maxHealth;

    // Clear leftover summoned minions, slime balls & effects cleanly
    if (this.level.zlorps) {
      this.level.zlorps = this.level.zlorps.filter(z => !z.fromBossSummon);
      this.level.zlorps.forEach(z => { z.slimeBalls = []; });
    }
    this.level.spaceLizards = [];
    this.particles = [];
    this.bloodSplats = [];
    this.floatingTexts = [];

    // Reset The Reptilian directly into arcade countdown inside his realm!
    rb.x = rb.arenaLeft + 640;
    rb.y = rb.arenaFloorY - rb.height;
    rb.vx = 0;
    rb.vy = 0;
    rb.health = rb.maxHealth;
    rb.displayHealth = rb.maxHealth;
    rb.phase = 1;
    rb.facing = 'left';
    rb.activated = true;
    rb.state = 'countdown';
    rb.countdownTimer = 3.99;
    rb.countdownText = '3..';
    rb.stateTimer = 0;
    rb.attackCooldown = 0.65;
    rb.attackPatternIndex = 0;
    rb.attacksSinceTired = 0;
    rb.tiredHitLanded = false;
    rb.stunHitsTaken = 0;
    rb.lastAttackKind = undefined;
    rb.summonTimer = 0;
    rb.summonWaveCount = 0;
    rb.invulnerableTimer = 0;
    rb.hurtTimer = 0;
    rb.jawOpen = 0.1;
    rb.clawSwing = 0;
    rb.tailWhipAngle = 0;
    rb.spikeGlowColor = null;
    rb.atomicTargetX = undefined;
    rb.atomicTargetY = undefined;
    rb.atomicBeamAlpha = 0;
    rb.slashArcs = [];
    rb.venomGlobs = [];
    rb.doomShockwaveTimer = 0;

    // Snap camera directly into the Boss Realm!
    this.camera.x = Math.max(0, Math.min(this.level.worldWidth - this.camera.viewportWidth, rb.arenaLeft - 12));
    this.camera.y = 0;

    this.player.isDying = false;
    this.player.deathAnimTimer = 0;
    this.player.deathCause = undefined;
    this.player.hurtEffect = null;
    this.player.hurtEffectTimer = 0;
    this.player.hurtEffectDuration = 0;
    this.player.isFallingToDeath = false;

    this.isPaused = false;
    audio.playCountdownPip(3);
    audio.playMusic('reptilian_boss', 0.85);
    this.addFloatingText('★ BACK AT THE REPTILIAN REALM! ★', this.player.x + this.player.width / 2, this.player.y - 28, '#34d399');
    this.callbacks.onStatsUpdate(
      this.player.health,
      this.coinsEarnedThisLevel,
      this.player.stage,
      this.armorType,
      this.swordType,
      this.hasShield
    );
  }

  public getStageForLevel(levelId: number, maxUnlockedLevel: number = 1): PlayerState['stage'] {
    // When growing up, going back to Level 1 or early levels keeps the highest evolved stage!
    const effective = Math.max(levelId, maxUnlockedLevel);
    if (effective <= 9) return 'baby';
    if (effective <= 14) return 'juvenile';
    if (effective <= 19) return 'teen';
    return 'adult';
  }

  private getSizeForStage(stage: PlayerState['stage'], gender: ChickenGender = 'rooster'): { w: number; h: number } {
    if (gender === 'rooster') {
      // Rooster: accurate, nimble chicken proportions scaled naturally against wolves, foxes, and bears
      switch (stage) {
        case 'baby': return { w: 16, h: 18 };
        case 'juvenile': return { w: 19, h: 22 };
        case 'teen': return { w: 22, h: 26 };
        case 'adult': return { w: 25, h: 30 };
        default: return { w: 18, h: 20 };
      }
    } else {
      // Hen: compact, rounded chicken proportions scaled naturally against world wildlife and foes
      switch (stage) {
        case 'baby': return { w: 17, h: 16 };
        case 'juvenile': return { w: 21, h: 19 };
        case 'teen': return { w: 24, h: 22 };
        case 'adult': return { w: 29, h: 26 };
        default: return { w: 19, h: 17 };
      }
    }
  }

  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private rocketPushCreakTimer = 0;
  private rocketSparkTimer = 0;
  private rocketLaunchCompleteFired = false;
  private stationaryJumpCount = 0;
  private stationaryJumpAnchorX: number | null = null;
  private stationaryJumpLevelId: number | null = null;
  private stationaryMoveGraceTimer = 0;
  private stationaryRewardChimed = false;

  public setInput(controls: { left?: boolean; right?: boolean; jump?: boolean; attack?: boolean; block?: boolean; down?: boolean }) {
    if (controls.left !== undefined) this.input.left = controls.left;
    if (controls.right !== undefined) this.input.right = controls.right;
    if (!this.input.left && !this.input.right) {
      this.stationaryMoveGraceTimer = 0;
    }
    if (controls.down !== undefined) this.input.down = controls.down;
    if (controls.jump !== undefined) {
      if (controls.jump && this.tryRoostriaCockpitOrBoard('jump')) {
        this.input.jump = controls.jump;
        return;
      }
      if (controls.jump && !this.player.onRaft) {
        this.jumpBufferTimer = 0.16; // Jump buffer window
        if (this.player.isGrounded || this.coyoteTimer > 0) {
          this.startJump();
        }
      }
      this.input.jump = controls.jump;
    }
    if (controls.attack !== undefined) {
      if (controls.attack && !this.input.attack) {
        if (!this.tryRoostriaCockpitOrBoard('attack')) {
          this.triggerAttack();
        }
      }
      this.input.attack = controls.attack;
    }
    if (controls.block !== undefined) {
      const shieldAllowed = this.hasShield && this.level.theme !== 'desert' && !this.player.onRaft;
      if (controls.block && !this.input.block) {
        if (shieldAllowed) {
          audio.playShieldBlock();
        }
      }
      const canBlock = controls.block && shieldAllowed;
      this.input.block = canBlock;
      this.player.isBlocking = canBlock;
    }
  }

  private tryRoostriaCockpitOrBoard(source: 'jump' | 'attack' | 'click'): boolean {
    const rocket = this.level.roostriaRocket;
    if (!rocket) return false;
    if (rocket.state === 'inside_cockpit') {
      if (source === 'attack' || source === 'jump' || source === 'click') {
        this.pressRocketLaunchButton();
        return true;
      }
      return true;
    }
    if (rocket.state === 'countdown' || rocket.state === 'blastoff') {
      return true;
    }
    if (rocket.state === 'upright_ready') {
      const pCenterX = this.player.x + this.player.width / 2;
      if (Math.abs(pCenterX - rocket.x) < 96 && this.player.y + this.player.height >= rocket.y - 60) {
        rocket.state = 'inside_cockpit';
        rocket.buttonPressed = false;
        this.player.vx = 0;
        this.player.vy = 0;
        this.player.facing = 'right';
        audio.playRocketUprightThud();
        return true;
      }
    }
    return false;
  }

  public pressRocketLaunchButton(): boolean {
    const rocket = this.level.roostriaRocket;
    if (!rocket || rocket.state !== 'inside_cockpit' || rocket.buttonPressed) return false;
    rocket.buttonPressed = true;
    rocket.state = 'countdown';
    rocket.countdownTimer = 5.0;
    rocket.lastBeepNum = 6;
    audio.playRocketButtonPress();
    this.triggerScreenShake(4, 0.25);
    return true;
  }

  public handleCanvasClick(normX: number, normY: number): boolean {
    const rocket = this.level.roostriaRocket;
    if (!rocket) return false;
    if (rocket.state === 'inside_cockpit') {
      // Generous hit box centered over the red console launch button
      if (normX >= 0.34 && normX <= 0.66 && normY >= 0.56 && normY <= 0.88) {
        return this.pressRocketLaunchButton();
      }
    } else if (rocket.state === 'upright_ready') {
      return this.tryRoostriaCockpitOrBoard('click');
    }
    return false;
  }

  public triggerEmote(emoteId: EmoteId) {
    const def = getEmoteDefinition(emoteId);
    this.player.activeEmote = emoteId;
    this.player.emoteDuration = def.duration;
    this.player.emoteTimer = def.duration;
    this.emoteParticleTimer = 0;
    audio.playEmote(emoteId, this.player.stage);

    // Playful micro-hop when triggering Happy Hop on solid ground
    if (emoteId === 'happy_hop' && this.player.isGrounded && this.player.knockbackTimer <= 0) {
      this.player.vy = -165;
      this.player.isGrounded = false;
    }

    // Immediate celebratory burst of pixel-art emote particles in world space
    const cx = this.player.x + this.player.width / 2;
    const cy = this.player.y + this.player.height * 0.35;
    const palette: Record<EmoteId, string[]> = {
      squawk: ['#fde047', '#fb923c', '#ffffff'],
      happy_hop: ['#4ade80', '#fde047', '#38bdf8', '#f472b6'],
      angry_ruffle: ['#ef4444', '#f97316', '#f8fafc', '#cbd5e1'],
      heart_flutter: ['#f472b6', '#fb7185', '#fbcfe8'],
      royal_strut: ['#facc15', '#fde047', '#38bdf8', '#ffffff'],
      golden_crow: ['#fde047', '#f59e0b', '#fef08a', '#ffffff'],
    };
    const colors = palette[emoteId];
    const count = emoteId === 'angry_ruffle' ? 12 : 9;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = emoteId === 'angry_ruffle' ? 65 + Math.random() * 85 : 42 + Math.random() * 55;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 10,
        y: cy + (Math.random() - 0.5) * 8,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - (emoteId === 'heart_flutter' ? 45 : 30),
        size: emoteId === 'angry_ruffle' ? 3.5 : 3,
        color: colors[i % colors.length],
        life: 0.55 + Math.random() * 0.3,
        maxLife: 0.85,
        gravity: emoteId === 'heart_flutter' || emoteId === 'golden_crow' ? -22 : 110,
      });
    }
  }

  private updateEmote(dt: number) {
    const emote = this.player.activeEmote;
    if (!emote || !this.player.emoteTimer || this.player.emoteTimer <= 0) {
      this.player.activeEmote = null;
      this.player.emoteTimer = 0;
      this.player.emoteDuration = 0;
      return;
    }

    this.player.emoteTimer = Math.max(0, this.player.emoteTimer - dt);
    if (this.player.emoteTimer <= 0) {
      this.player.activeEmote = null;
      this.player.emoteDuration = 0;
      return;
    }

    this.emoteParticleTimer += dt;
    const emitInterval = emote === 'angry_ruffle' ? 0.14 : 0.22;
    if (this.emoteParticleTimer >= emitInterval) {
      this.emoteParticleTimer = 0;
      const cx = this.player.x + this.player.width / 2;
      const topY = this.player.y;

      if (emote === 'angry_ruffle') {
        // Flying ruffled down feathers + steam specks
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 20,
          y: topY + Math.random() * this.player.height * 0.6,
          vx: (Math.random() - 0.5) * 95,
          vy: -35 - Math.random() * 40,
          size: 3,
          color: Math.random() < 0.5 ? '#f8fafc' : '#fca5a5',
          life: 0.55,
          maxLife: 0.55,
          gravity: 90,
        });
      } else if (emote === 'happy_hop' || emote === 'royal_strut' || emote === 'golden_crow') {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 26,
          y: topY + (Math.random() - 0.5) * 12,
          vx: (Math.random() - 0.5) * 32,
          vy: -28 - Math.random() * 28,
          size: 3,
          color: emote === 'happy_hop' ? (Math.random() < 0.5 ? '#4ade80' : '#fde047') : '#fde047',
          life: 0.6,
          maxLife: 0.6,
          gravity: -15,
        });
      } else if (emote === 'heart_flutter') {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 22,
          y: topY - 2,
          vx: (Math.random() - 0.5) * 24,
          vy: -36 - Math.random() * 18,
          size: 3,
          color: Math.random() < 0.5 ? '#f472b6' : '#fb7185',
          life: 0.7,
          maxLife: 0.7,
          gravity: -18,
        });
      } else if (emote === 'squawk') {
        const dir = this.player.facing === 'right' ? 1 : -1;
        this.particles.push({
          x: cx + dir * (this.player.width * 0.45),
          y: topY + 5,
          vx: dir * (55 + Math.random() * 35),
          vy: -22 - Math.random() * 20,
          size: 2.5,
          color: '#fde047',
          life: 0.42,
          maxLife: 0.42,
          gravity: 0,
        });
      }
    }
  }

  private startJump() {
    const jumpPower = this.player.stage === 'adult' ? -480 : this.player.stage === 'teen' ? -450 : this.player.stage === 'juvenile' ? -430 : -410;
    this.player.vy = jumpPower;
    this.player.isGrounded = false;
    this.player.isJumping = true;
    this.player.jumpTime = 0;
    this.jumpTrailTimer = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.player.onMovingPlatform = null;
    audio.playJump(this.player.stage === 'adult');
    this.addColorfulJumpDustBurst(this.player.x + this.player.width / 2, this.player.y + this.player.height, 8);

    // Track stationary jumps in one spot for the secret "Uncovered Something" badge (100 jumps without moving)
    const driftedAway =
      this.stationaryJumpAnchorX === null ||
      this.stationaryJumpLevelId !== this.level.id ||
      Math.abs(this.player.x - this.stationaryJumpAnchorX) > 64;

    if (driftedAway) {
      this.stationaryJumpAnchorX = this.player.x;
      this.stationaryJumpLevelId = this.level.id;
      this.stationaryJumpCount = 1;
      this.stationaryMoveGraceTimer = 0;
      this.callbacks.onStationaryJump?.(1);
    } else if (!this.input.left && !this.input.right) {
      this.stationaryMoveGraceTimer = 0;
      this.stationaryJumpCount += 1;
      this.callbacks.onStationaryJump?.(this.stationaryJumpCount);

      const c = this.stationaryJumpCount;
      const isMilestone =
        c === 10 || c === 20 || c === 30 || c === 40 || c === 50 ||
        c === 60 || c === 70 || c === 80 || c === 90 ||
        (c >= 95 && c <= 100);
      if (isMilestone) {
        this.floatingTexts.push({
          id: `sj_${Date.now()}_${c}`,
          x: this.player.x + this.player.width / 2,
          y: this.player.y - 16,
          text: c === 100 ? '100/100! ★' : `${c}/100`,
          color: c === 100 ? '#f0abfc' : c >= 90 ? '#fde047' : '#e2e8f0',
          life: c === 100 ? 1.8 : 0.9,
          maxLife: c === 100 ? 1.8 : 0.9,
        });
      }
      if (c >= 100 && !this.stationaryRewardChimed) {
        this.stationaryRewardChimed = true;
        audio.playBadgeUnlock();
        for (let i = 0; i < 18; i++) {
          const ang = (Math.PI * 2 * i) / 18;
          this.particles.push({
            x: this.player.x + this.player.width / 2,
            y: this.player.y + this.player.height / 2,
            vx: Math.cos(ang) * (95 + Math.random() * 55),
            vy: Math.sin(ang) * (95 + Math.random() * 55) - 30,
            size: 4,
            color: i % 2 === 0 ? '#e879f9' : '#facc15',
            life: 0.75,
            maxLife: 0.75,
            gravity: 160,
          });
        }
      }
    }
  }

  private triggerAttack() {
    if (this.player.attackCooldown > 0) return;

    this.player.isAttacking = true;
    this.player.attackTimer = 0.22;
    this.player.attackCooldown = 0.35;
    this.dashTrailTimer = 0;
    if (this.player.knockbackTimer <= 0 && (this.input.left || this.input.right)) {
      const dashDir = this.player.facing === 'right' ? 1 : -1;
      this.player.vx = dashDir * Math.max(Math.abs(this.player.vx), 330);
    }
    this.addDashAttackPixelTrail(8);
    audio.playAttack(this.swordType === 'iron', this.player.stage);

    // Attack hitbox in front of player (generous Peck / Bite reach + Iron Sword arc)
    const stageReach = this.player.stage === 'adult' ? 40 : this.player.stage === 'teen' ? 36 : this.player.stage === 'juvenile' ? 33 : 30;
    const reach = this.swordType === 'iron' ? 54 : stageReach;
    const hitX = this.player.facing === 'right' ? this.player.x + this.player.width - 2 : this.player.x - reach + 2;
    const hitW = reach;
    const hitY = this.player.y - 8;
    const hitH = this.player.height + 10;

    // Natural Peck/Bite damage scales with growth stage; Iron Sword hits hard against apex foes
    const stageBaseDmg = this.player.stage === 'adult' ? 5 : this.player.stage === 'teen' ? 4 : this.player.stage === 'juvenile' ? 2 : 1;

    // Check hit against enemies — each clean strike removes 1 Heart (Snake 3, Wolf/Fox 4, Bear 6)
    if (this.level.enemies) {
      this.level.enemies.forEach(enemy => {
        if (enemy.state === 'defeated' || enemy.hurtTimer > 0) return;
        if (
          hitX < enemy.x + enemy.width &&
          hitX + hitW > enemy.x &&
          hitY < enemy.y + enemy.height &&
          hitY + hitH > enemy.y
        ) {
          this.damageEnemy(enemy, 1);
        }
      });
    }

    // Check hit against Level 1 Mini-Boss: Old Farmer Jed
    if (this.level.farmer) {
      const f = this.level.farmer;
      if (f.state !== 'injured' && f.state !== 'defeated' && f.hurtTimer <= 0) {
        if (
          hitX < f.x + f.width &&
          hitX + hitW > f.x &&
          hitY < f.y + f.height &&
          hitY + hitH > f.y
        ) {
          const ironBeakBonus = this.saveData.upgrades?.ironBeak || 0;
          const combDmgBonus = this.combArmorType === 'spiked_diadem' ? 1 : 0;
          const baseDmg = this.swordType === 'iron' ? 7 : stageBaseDmg;
          const dmg = f.mode === 'baby_encounter' ? 1 : (baseDmg + ironBeakBonus + combDmgBonus);
          this.damageFarmer(f, dmg);
        }
      }
    }

    // Check hit against Cockatrice boss — MUST hit his GOLD CROWN ONLY when he SLASHES his claws or BITES with his fangs!
    if (this.level.cockatrice) {
      const boss = this.level.cockatrice;
      const canFightBoss =
        boss.state !== 'intro_dialogue' &&
        boss.state !== 'waiting_for_sam' &&
        boss.state !== 'countdown' &&
        boss.state !== 'defeated';

      if (canFightBoss) {
        const crownBox = this.getCockatriceCrownBox(boss);
        const hitCrown =
          hitX < crownBox.x + crownBox.width &&
          hitX + hitW > crownBox.x &&
          hitY - 22 < crownBox.y + crownBox.height &&
          hitY + hitH + 14 > crownBox.y;

        const bX = boss.x;
        const bW = boss.width;
        const bY = boss.y;
        const bH = boss.height;
        const hitBody =
          hitX < bX + bW + 10 &&
          hitX + hitW > bX - 10 &&
          hitY - 10 < bY + bH + 6 &&
          hitY + hitH + 10 > bY - 6;

        if (hitCrown) {
          if (boss.state === 'waiting_summons') {
            audio.playRockSmash();
            this.addFloatingText('⚔️ DEFEAT HIS SUMMONED ENEMIES FIRST! ⚔️', boss.x + boss.width / 2, boss.y - 14, '#facc15');
          } else if (this.isCockatriceCrownVulnerable(boss)) {
            this.hitCockatriceGoldCrown(boss);
          } else if (boss.crownHitThisAttack && (boss.state === 'clawing' || boss.state === 'biting_platform')) {
            audio.playRockSmash();
            this.addFloatingText(
              '👑 1 HIT PER ATTACK! WAIT FOR NEXT OPENING! 👑',
              crownBox.cx,
              crownBox.cy - 18,
              '#fde047'
            );
          } else {
            audio.playRockSmash();
            this.addFloatingText(
              '👑 CROWN LOCKED! HIT ON CLAW SLASH OR FANG BITE! 👑',
              crownBox.cx,
              crownBox.cy - 18,
              '#fde047'
            );
            for (let p = 0; p < 10; p++) {
              this.particles.push({
                x: crownBox.cx + (Math.random() - 0.5) * 28,
                y: crownBox.cy + (Math.random() - 0.5) * 18,
                vx: (Math.random() - 0.5) * 140,
                vy: -Math.random() * 90 - 20,
                size: 3,
                color: p % 2 === 0 ? '#ef4444' : '#38bdf8',
                life: 0.28,
                maxLife: 0.28,
              });
            }
          }
        } else if (hitBody) {
          audio.playRockSmash();
          if (boss.state === 'waiting_summons') {
            this.addFloatingText('⚔️ DEFEAT HIS SUMMONED ENEMIES FIRST! ⚔️', boss.x + boss.width / 2, boss.y - 14, '#facc15');
          } else if (this.isCockatriceCrownVulnerable(boss)) {
            this.addFloatingText('👑 JUMP & HIT HIS GOLD CROWN! 👑', crownBox.cx, crownBox.cy - 18, '#fde047');
            for (let p = 0; p < 8; p++) {
              this.particles.push({
                x: boss.x + boss.width / 2 + (Math.random() - 0.5) * 36,
                y: boss.y + boss.height / 2 + (Math.random() - 0.5) * 28,
                vx: (Math.random() - 0.5) * 130,
                vy: -Math.random() * 80 - 20,
                size: 3,
                color: '#fde047',
                life: 0.26,
                maxLife: 0.26,
              });
            }
          } else if (boss.crownHitThisAttack && (boss.state === 'clawing' || boss.state === 'biting_platform')) {
            this.addFloatingText(
              '👑 1 HIT PER ATTACK! WAIT FOR NEXT OPENING! 👑',
              crownBox.cx,
              crownBox.cy - 18,
              '#fde047'
            );
          } else {
            this.addFloatingText(
              '👑 CROWN LOCKED! HIT ON CLAW SLASH OR FANG BITE! 👑',
              crownBox.cx,
              crownBox.cy - 18,
              '#fde047'
            );
          }
        }
      }
    }

    // Check hit against unopened chests & buried dig sites
    this.level.chests.forEach(chest => {
      if (!chest.opened) {
        const dist = Math.hypot((this.player.x + this.player.width / 2) - (chest.x + chest.width / 2), (this.player.y + this.player.height / 2) - (chest.y + chest.height / 2));
        const reach = chest.isRockChest ? 108 : 56;
        if (dist < reach) {
          if (chest.isDigSite) {
            this.brushDigSite(chest, 0.36);
          } else {
            this.openChest(chest);
          }
        }
      }
    });

    // World 7: Strike swooping Desert Falcons with sword/peck
    if (this.level.falcons) {
      for (const falcon of this.level.falcons) {
        if (falcon.state === 'defeated' || falcon.hurtTimer > 0) continue;
        if (
          hitX < falcon.x + falcon.width + 12 &&
          hitX + hitW > falcon.x - 12 &&
          hitY < falcon.y + falcon.height + 14 &&
          hitY + hitH > falcon.y - 14
        ) {
          const dmg = 1;
          falcon.health -= dmg;
          falcon.hurtTimer = 0.3;
          audio.playFalconScreech();
          this.addFloatingText(`-1 ❤`, falcon.x + falcon.width / 2, falcon.y - 10, '#f87171');
          if (falcon.health <= 0) {
            const wasPerched = falcon.state === 'perched';
            const fx = falcon.x + falcon.width / 2;
            const fy = falcon.y + falcon.height;
            falcon.state = 'defeated';
            this.recordDefeatedWorldEnemy(falcon.id);
            const surfaceHit = this.findPlatformBelow(fx, fy - 6);
            const surfaceY = surfaceHit ? surfaceHit.y : null;
            const isResting = wasPerched || (surfaceY !== null && surfaceY - fy <= 10);
            if (isResting) {
              // Resting/sitting falcon: blood stays flat right where it sat (and rides moving platforms!)
              this.spawnBloodSplat(
                fx,
                surfaceY !== null && wasPerched ? surfaceY : fy,
                'red',
                0.95,
                true,
                surfaceHit?.platform
              );
            } else {
              // Airborne falcon: liquid blood drips and rains down from the sky and sticks to platforms below
              this.spawnAirborneFalconBlood(fx, falcon.y + falcon.height * 0.55);
            }
            this.addDefeatExplosion(fx, falcon.y + falcon.height / 2);
            this.callbacks.onActionStat?.('enemiesDefeated');
            this.reportEncounter('falcon');
            this.callbacks.onEnemyDefeated?.('falcon');
            this.triggerScreenShake(5, 0.2);
          }
        }
      }
    }

    // World 10: Strike alien Zlorps with exact standard enemy AABB hitbox
    if (this.level.zlorps) {
      for (const z of this.level.zlorps) {
        if (z.state === 'defeated' || z.hurtTimer > 0) continue;
        if (
          hitX < z.x + z.width &&
          hitX + hitW > z.x &&
          hitY < z.y + z.height &&
          hitY + hitH > z.y
        ) {
          this.damageZlorp(z, 1);
        }
      }
    }

    // World 10 (Stage 60 Boss Realm): Strike Tiny Space Lizards with exact standard enemy AABB hitbox
    if (this.level.spaceLizards) {
      for (const liz of this.level.spaceLizards) {
        if (liz.state === 'defeated' || liz.hurtTimer > 0) continue;
        if (
          hitX < liz.x + liz.width &&
          hitX + hitW > liz.x &&
          hitY < liz.y + liz.height &&
          hitY + hitH > liz.y
        ) {
          this.damageSpaceLizard(liz, 1);
        }
      }
    }

    // World 10 (Stage 60 Boss Realm): Hit The Reptilian — ONLY BARE BEAK hurts him (strictly 3 DMG!)
    // After 4 attacks he gets TIRED with lowered head: hit his HEAD 1 time with bare beak!
    if (this.level.reptilianBoss) {
      const rb = this.level.reptilianBoss;
      if (rb.activated && rb.state !== 'defeated' && rb.state !== 'roar_intro' && rb.state !== 'countdown') {
        const hitRb =
          hitX < rb.x + rb.width + 14 &&
          hitX + hitW > rb.x - 14 &&
          hitY < rb.y + rb.height + 10 &&
          hitY + hitH > rb.y - 14;
        if (hitRb) {
          const equippedTool = this.player.selectedItem || 'sword';
          const isUsingBeak =
            this.swordType === 'none' &&
            equippedTool !== 'sampler' &&
            equippedTool !== 'axe' &&
            equippedTool !== 'brush';
          if (rb.state === 'waiting_summons') {
            audio.playRockSmash();
            this.addFloatingText('DEFEAT HIS SUMMONED MINIONS FIRST!', rb.x + rb.width / 2, rb.y - 16, '#fde047');
          } else if (!isUsingBeak) {
            audio.playRockSmash();
            this.addFloatingText('USE YOUR BEAK! (3 DMG)', rb.x + rb.width / 2, rb.y - 16, '#38bdf8');
          } else if (rb.state === 'tired') {
            // Balanced head hitbox during panting/tired state scaled to Cockatrice-sized 1.62x Reptilian
            const headCx = rb.x + rb.width / 2 + (rb.facing === 'right' ? 66 : -66);
            const headCy = rb.y + 89;
            const hitHead =
              hitX < headCx + 60 &&
              hitX + hitW > headCx - 60 &&
              hitY < headCy + 58 &&
              hitY + hitH > headCy - 60;
            if (hitHead && !rb.tiredHitLanded && rb.invulnerableTimer <= 0) {
              rb.tiredHitLanded = true;
              this.damageReptilianBoss(rb, 3);
              if (rb.health > 0) {
                rb.state = 'hurt';
                rb.stateTimer = 0.55;
                rb.attacksSinceTired = 0;
                rb.jawOpen = 0.7;
                rb.spikeGlowColor = null;
                this.addFloatingText('★ HEAD HIT! -3 DMG! ★', headCx, headCy - 42, '#fde047');
              }
            } else if (!hitHead) {
              audio.playRockSmash();
              this.addFloatingText('HIT HIS HEAD!', rb.x + rb.width / 2, rb.y - 18, '#fde047');
            }
          } else if (rb.state === 'stunned' && rb.invulnerableTimer <= 0) {
            const nextHits = (rb.stunHitsTaken ?? 0) + 1;
            rb.stunHitsTaken = nextHits;
            this.damageReptilianBoss(rb, 3);
            if (rb.health > 0) {
              rb.attacksSinceTired = 0;
              if (nextHits >= 2) {
                rb.state = 'hurt';
                rb.stateTimer = 0.52;
                rb.stunHitsTaken = 0;
                rb.jawOpen = 0.7;
                rb.spikeGlowColor = null;
                this.addFloatingText('★ STUN HIT 2/2! -3 DMG! ★', rb.x + rb.width / 2, rb.y - 34, '#fde047');
              } else {
                this.addFloatingText(`★ STUN HIT ${nextHits}/2! -3 DMG! ★`, rb.x + rb.width / 2, rb.y - 34, '#fde047');
              }
            }
          } else if (rb.state !== 'hurt') {
            audio.playRockSmash();
            const left = Math.max(0, 4 - (rb.attacksSinceTired ?? 0));
            this.addFloatingText(
              left > 0 ? `GUARD UP! (${left} ATK UNTIL TIRED)` : 'HIT HIS HEAD!',
              rb.x + rb.width / 2,
              rb.y - 18,
              '#38bdf8'
            );
          }
        }
      }
    }

    // World 10: If attacking near a glowing space sample, automatically scan it with the Sampler!
    if (this.level.sampleNodes && this.level.sampleNodes.some(n => n.present && !n.collected)) {
      this.trySampleNearby();
    }

    // World 8: Chop coastal trees & extra fallen tree stumps (any side, except the extra big & small stump!) for the Paddle
    if (this.level.choppableTrees && this.player.hasAxe && !this.player.onRaft) {
      const pCenter = this.player.x + this.player.width / 2;
      let choppedStandingTree = false;
      for (const tree of this.level.choppableTrees) {
        if (tree.state !== 'standing') continue;
        if (Math.abs(pCenter - tree.x) < 68 && Math.abs(this.player.y + this.player.height - tree.y) < 42) {
          choppedStandingTree = true;
          tree.hp -= 1;
          tree.shakeTimer = 0.24;
          audio.playTreeChop();
          this.triggerScreenShake(3, 0.12);
          for (let i = 0; i < 8; i++) {
            this.particles.push({
              x: tree.x + (Math.random() - 0.5) * 16,
              y: tree.y - 26 - Math.random() * 24,
              vx: (Math.random() - 0.5) * 140,
              vy: -50 - Math.random() * 90,
              size: 3 + Math.random() * 2.5,
              color: i % 3 === 0 ? '#22c55e' : '#b45309',
              life: 0.45,
              maxLife: 0.45,
              gravity: 340,
            });
          }
          if (tree.hp > 0) {
            this.addFloatingText(`CHOP! (${tree.hp} LEFT)`, tree.x, tree.y - 64, '#fde047');
          } else {
            tree.state = 'falling';
            tree.fallDir = pCenter <= tree.x ? 1 : -1;
            tree.fallVel = 0.85;
            audio.playTreeFall();
            this.addFloatingText('TIMBER!!', tree.x, tree.y - 80, '#fbbf24');
          }
          break;
        }
      }

      // After chopping down a tree trunk, chop any 2 remaining tree stumps (from either side) to craft your Paddle!
      const paddleTarget = this.player.paddleStumpsTarget || this.level.paddleStumpsTarget || 0;
      if (!choppedStandingTree && paddleTarget > 0 && !this.player.hasPaddle) {
        for (const tree of this.level.choppableTrees) {
          if (tree.state !== 'fallen' || tree.stumpChopped) continue;
          if (Math.abs(pCenter - tree.x) < 64 && Math.abs(this.player.y + this.player.height - tree.y) < 42) {
            tree.stumpHp = Math.max(0, (tree.stumpHp ?? 2) - 1);
            tree.stumpShakeTimer = 0.24;
            audio.playTreeChop();
            this.triggerScreenShake(3, 0.12);

            for (let i = 0; i < 9; i++) {
              this.particles.push({
                x: tree.x + (Math.random() - 0.5) * 20,
                y: tree.y - 12 - Math.random() * 10,
                vx: (Math.random() - 0.5) * 145,
                vy: -55 - Math.random() * 90,
                size: 2.8 + Math.random() * 2.5,
                color: i % 2 === 0 ? '#fde68a' : '#92400e',
                life: 0.45,
                maxLife: 0.45,
                gravity: 320,
              });
            }

            if (tree.stumpHp > 0) {
              this.addFloatingText(`CHOP STUMP! (${tree.stumpHp} LEFT)`, tree.x, tree.y - 46, '#fde047');
            } else {
              tree.stumpChopped = true;
              this.player.paddleStumpsChopped = (this.player.paddleStumpsChopped || 0) + 1;
              if (this.player.paddleStumpsChopped >= paddleTarget) {
                this.player.hasPaddle = true;
                audio.playChest();
                this.addFloatingText('🚣 PADDLE CRAFTED!', tree.x, tree.y - 54, '#4ade80');
                for (let i = 0; i < 14; i++) {
                  this.particles.push({
                    x: tree.x + (Math.random() - 0.5) * 26,
                    y: tree.y - 16,
                    vx: (Math.random() - 0.5) * 160,
                    vy: -70 - Math.random() * 95,
                    size: 3.4,
                    color: i % 2 === 0 ? '#fde047' : '#d97706',
                    life: 0.55,
                    maxLife: 0.55,
                    gravity: 240,
                  });
                }
              } else {
                audio.playCoin();
                this.addFloatingText(
                  `🪵 PADDLE WOOD (${this.player.paddleStumpsChopped}/${paddleTarget})`,
                  tree.x,
                  tree.y - 50,
                  '#fde047'
                );
              }
            }
            break;
          }
        }
      }
    }

    // World 8: Slash lunging Coastal Sharks!
    if (this.level.sharks) {
      for (const shark of this.level.sharks) {
        if (shark.state === 'defeated' || shark.hurtTimer > 0) continue;
        const dist = Math.hypot(
          (this.player.x + this.player.width / 2) - shark.x,
          (this.player.y + this.player.height / 2) - shark.y
        );
        if (dist < 94 && (shark.state === 'lunging' || shark.state === 'telegraph' || shark.state === 'submerging')) {
          const dmg = 1;
          shark.health -= dmg;
          shark.hurtTimer = 0.35;
          audio.playEnemyDefeat();
          this.addFloatingText(`-1 ❤`, shark.x, shark.y - 24, '#38bdf8');
          if (shark.health <= 0) {
            shark.state = 'defeated';
            this.recordDefeatedWorldEnemy(shark.id);
            this.spawnBloodSplat(shark.x, shark.y + 12, 'red', 1.25);
            this.addDefeatExplosion(shark.x, shark.y);
            this.callbacks.onActionStat?.('enemiesDefeated');
            this.reportEncounter('shark');
            this.callbacks.onEnemyDefeated?.('shark');
            this.triggerScreenShake(5.5, 0.22);
          } else {
            shark.state = 'submerging';
            shark.vy = 160;
          }
        }
      }
    }

    // World 9: Slash Swamp Crocodiles & Alligators!
    if (this.level.swampReptiles) {
      for (const rep of this.level.swampReptiles) {
        if (rep.state === 'defeated' || rep.hurtTimer > 0) continue;
        const dist = Math.hypot(
          (this.player.x + this.player.width / 2) - rep.x,
          (this.player.y + this.player.height / 2) - rep.y
        );
        const attackable =
          rep.state === 'lunging' ||
          rep.state === 'tail_sweep' ||
          rep.state === 'telegraph' ||
          rep.state === 'submerging' ||
          rep.state === 'climbing_to_land' ||
          rep.state === 'returning_to_water' ||
          rep.state === 'resting_on_land';
        if (dist < 102 && attackable) {
          rep.health -= 1;
          rep.hurtTimer = 0.35;
          if (rep.health <= 0) {
            audio.playEnemyDefeat();
            rep.state = 'defeated';
          } else {
            audio.playCrocHurt(rep.kind);
          }
          this.addFloatingText(`-1 ❤`, rep.x, rep.y - 26, rep.kind === 'crocodile' ? '#84cc16' : '#4ade80');
          if (rep.health <= 0) {
            this.recordDefeatedWorldEnemy(rep.id);
            this.spawnBloodSplat(rep.x, rep.y + 12, 'red', 1.25);
            this.addDefeatExplosion(rep.x, rep.y);
            this.callbacks.onActionStat?.('enemiesDefeated');
            this.reportEncounter(rep.kind);
            this.callbacks.onEnemyDefeated?.(rep.kind);
            this.triggerScreenShake(5.5, 0.22);
          } else {
            rep.state = rep.state === 'resting_on_land' ? 'returning_to_water' : 'submerging';
            rep.timer = 3.5;
            rep.vy = 150;
          }
        }
      }
    }
  }

  private recordDefeatedWorldEnemy(enemyInstanceId: string) {
    const key = `${this.level.id}_${enemyInstanceId}`;
    const current = this.saveData.defeatedWorldEnemyIds || [];
    if (!current.includes(key)) {
      const next = [...current, key];
      this.saveData.defeatedWorldEnemyIds = next;
      this.callbacks.onSaveDataUpdate?.({ defeatedWorldEnemyIds: next });
    }
  }

  private damageEnemy(enemy: Enemy, amount: number) {
    enemy.health -= amount;
    enemy.hurtTimer = 0.25;
    if (enemy.type === 'wolf') audio.playWolfHurt();
    else if (enemy.type === 'fox') audio.playFoxHurt();
    else if (enemy.type === 'bear') audio.playBearHurt();
    else if (enemy.type === 'snake') audio.playSnakeHurt();
    else audio.playEnemyDefeat();

    // Knockback enemy slightly
    enemy.vx = (this.player.facing === 'right' ? 2.5 : -2.5);

    this.addFloatingText(`-${amount} ❤`, enemy.x + enemy.width / 2, enemy.y - 10, '#f87171');

    if (enemy.health <= 0) {
      enemy.state = 'defeated';
      enemy.deathDuration = 0.56;
      enemy.deathTimer = 0.56;
      enemy.deathSpinDir = this.player.facing === 'right' ? 1 : -1;
      enemy.vx = (this.player.facing === 'right' ? 1 : -1) * 1.6;
      enemy.vy = -135;
      if (!enemy.isBossSummon) {
        this.recordDefeatedWorldEnemy(enemy.id);
      }
      const splatScale = enemy.type === 'bear' ? 1.32 : enemy.type === 'snake' ? 0.88 : 1.05;
      this.spawnBloodSplat(enemy.x + enemy.width / 2, enemy.y + enemy.height, 'red', splatScale);
      this.addDefeatExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2);
      this.callbacks.onActionStat?.('enemiesDefeated');
      this.reportEncounter(enemy.type);
      this.callbacks.onEnemyDefeated?.(enemy.type);
    }
  }

  // --- Main Update Loop ---

  public update(dt: number) {
    if (this.isPaused) return;

    // Cap delta time to prevent tunneling during lag spikes
    const delta = Math.min(dt, 0.05);
    this.time += delta;

    // Dramatic cartoon death animation playback before showing Death Loading / Game Over
    if (this.player.isDying) {
      this.player.deathAnimTimer = Math.max(0, (this.player.deathAnimTimer ?? 0) - delta);
      if (this.player.hurtEffectTimer && this.player.hurtEffectTimer > 0) {
        this.player.hurtEffectTimer = Math.max(0, this.player.hurtEffectTimer - delta);
      }

      const effect = this.player.hurtEffect;
      if (effect === 'electrocuted') {
        // Levitate & vibrate rapidly in place while getting zapped with X-ray sparks
        if (Math.random() < 0.7) {
          this.particles.push({
            x: this.player.x + this.player.width / 2 + (Math.random() - 0.5) * 28,
            y: this.player.y + this.player.height / 2 + (Math.random() - 0.5) * 26,
            vx: (Math.random() - 0.5) * 180,
            vy: (Math.random() - 0.5) * 160,
            size: 2.5 + Math.random() * 2.5,
            color: Math.random() > 0.45 ? '#fef08a' : '#38bdf8',
            life: 0.22,
            maxLife: 0.22,
          });
        }
      } else if (effect === 'burned') {
        // Rising smoke & embers during fiery KO
        if (Math.random() < 0.65) {
          this.particles.push({
            x: this.player.x + this.player.width / 2 + (Math.random() - 0.5) * 18,
            y: this.player.y + this.player.height * 0.4,
            vx: (Math.random() - 0.5) * 60,
            vy: -70 - Math.random() * 80,
            size: 3 + Math.random() * 3,
            color: Math.random() > 0.4 ? '#f97316' : '#64748b',
            life: 0.35,
            maxLife: 0.35,
          });
        }
        this.player.vy = Math.min(540, this.player.vy + 780 * delta);
        this.player.x += this.player.vx * delta;
        this.player.y += this.player.vy * delta;
      } else if (effect === 'squashed') {
        // Stay pancake-flat on the ground with spinning stars
        this.player.vx *= 0.85;
        this.player.x += this.player.vx * delta;
      } else if (effect === 'falling') {
        // Plunge down with trailing panic feathers
        this.player.vy = Math.min(680, this.player.vy + 900 * delta);
        this.player.y += this.player.vy * delta;
        if (Math.random() < 0.6) {
          this.particles.push({
            x: this.player.x + this.player.width / 2 + (Math.random() - 0.5) * 18,
            y: Math.min(this.level.worldHeight - 10, this.player.y),
            vx: (Math.random() - 0.5) * 90,
            vy: -90 - Math.random() * 70,
            size: 3.5,
            color: Math.random() > 0.4 ? '#ffffff' : '#fef08a',
            life: 0.5,
            maxLife: 0.5,
            gravity: 110,
          });
        }
      } else {
        // Classic cartoon knockback tumble arc
        this.player.vy = Math.min(620, this.player.vy + 880 * delta);
        this.player.x += this.player.vx * delta;
        this.player.y += this.player.vy * delta;
      }

      this.updateParticles(delta);
      this.updateBloodSplats(delta);
      this.updateFloatingTexts(delta);
      this.updateCamera(delta);

      if ((this.player.deathAnimTimer ?? 0) <= 0) {
        this.player.isDying = false;
        this.handleGameOver(this.player.deathCause || 'generic');
      }
      return;
    }

    // Tick active hit/hazard cartoon animation timer
    if (this.player.hurtEffectTimer && this.player.hurtEffectTimer > 0) {
      this.player.hurtEffectTimer = Math.max(0, this.player.hurtEffectTimer - delta);
      if (this.player.hurtEffectTimer <= 0) {
        this.player.hurtEffect = null;
        this.player.hurtEffectDuration = 0;
      }
    }

    // Coyote timer & jump buffer timer
    if (this.player.isGrounded) {
      this.coyoteTimer = 0.12;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer -= delta;
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= delta;
      if (this.player.isGrounded || this.coyoteTimer > 0) {
        this.startJump();
      }
    }

    this.updateMovingPlatforms(delta);
    this.updateDesertShieldSnatch(delta);
    const rocketState = this.level.roostriaRocket?.state;
    const lockedInsideRocket =
      rocketState === 'inside_cockpit' || rocketState === 'countdown' || rocketState === 'blastoff';
    if (!lockedInsideRocket) {
      this.updatePlayer(delta);
    }
    if (this.input.left || this.input.right) {
      this.stationaryMoveGraceTimer += delta;
    } else {
      this.stationaryMoveGraceTimer = 0;
    }
    if (
      this.stationaryJumpCount > 0 &&
      !this.stationaryRewardChimed &&
      (this.stationaryMoveGraceTimer >= 0.4 ||
        this.stationaryJumpLevelId !== this.level.id ||
        this.stationaryJumpAnchorX === null ||
        Math.abs(this.player.x - this.stationaryJumpAnchorX) > 64)
    ) {
      this.stationaryJumpCount = 0;
      this.stationaryJumpAnchorX = this.player.x;
      this.stationaryJumpLevelId = this.level.id;
      this.callbacks.onStationaryJump?.(0);
    }
    if (this.player.brushTimer && this.player.brushTimer > 0) {
      this.player.brushTimer = Math.max(0, this.player.brushTimer - delta);
      if (this.player.brushTimer <= 0) {
        this.player.isBrushing = false;
      }
    }
    if (this.player.samplerTimer && this.player.samplerTimer > 0) {
      this.player.samplerTimer = Math.max(0, this.player.samplerTimer - delta);
      if (this.player.samplerTimer <= 0) {
        this.player.isSampling = false;
        this.activeSampleTargetId = null;
      }
    }
    this.updateEmote(delta);
    this.updatePoison(delta);
    this.updateHazards(delta);
    this.updateEnemies(delta);
    this.updateDesertFalcons(delta);
    this.updateSandCats(delta);
    this.updatePeckerinCoast(delta);
    this.updateSwampReptiles(delta);
    this.updateSwampBugs(delta);
    this.updateSwampFrogs(delta);
    this.updateZlorps(delta);
    this.updateSpaceLizards(delta);
    this.updateReptilianBoss(delta);
    this.updateGeysers(delta);
    this.updateSampleNodes(delta);
    this.updateRoostriaRocket(delta);
    this.updateFarmer(delta);
    this.updateCockatrice(delta);
    this.updateSilkieSam(delta);
    this.updateCollectibles(delta);
    this.updateParticles(delta);
    this.updateBloodSplats(delta);
    this.updateFloatingTexts(delta);
    this.updateCamera(delta);
    this.checkBestiaryEncounters();
  }

  private setFarmerSpeech(
    f: FarmerMiniBoss,
    text: string,
    duration = 3.6,
    tone: 'gruff' | 'ouch' | 'rematch' | 'defeat' = 'gruff',
    clearQueue = true
  ) {
    f.speechText = text;
    f.speechTimer = duration;
    f.speechCharIndex = 0;
    if (clearQueue) {
      f.queuedSpeechText = undefined;
      f.queuedSpeechDelay = 0;
    }
    audio.playFarmerSpeech(tone);
  }

  private queueFarmerSpeech(
    f: FarmerMiniBoss,
    text: string,
    delay: number,
    duration = 4.2,
    tone: 'gruff' | 'ouch' | 'rematch' | 'defeat' = 'gruff'
  ) {
    f.queuedSpeechText = text;
    f.queuedSpeechDelay = delay;
    f.queuedSpeechDuration = duration;
    f.queuedSpeechTone = tone;
  }

  private damageFarmer(f: FarmerMiniBoss, amount: number) {
    if (f.state === 'injured' || f.state === 'defeated') return;

    f.health = Math.max(0, f.health - amount);
    f.hurtTimer = 0.28;
    f.vx = this.player.facing === 'right' ? 95 : -95;
    audio.playFarmerHurt();
    this.reportEncounter('farmer');

    const label = f.mode === 'baby_encounter' ? `-${amount} PECK!` : `-${amount}`;
    this.addFloatingText(label, f.x + f.width / 2, f.y - 10, '#fde047');

    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: f.x + f.width / 2 + (Math.random() - 0.5) * 18,
        y: f.y + (f.mode === 'baby_encounter' ? f.height - 12 : f.height * 0.45),
        vx: (Math.random() - 0.5) * 130,
        vy: -40 - Math.random() * 80,
        size: 3 + Math.random() * 2,
        color: i % 2 === 0 ? '#facc15' : '#fb923c',
        life: 0.42,
        maxLife: 0.42,
        gravity: 260,
      });
    }

    f.hitCount = (f.hitCount || 0) + 1;
    const hitNum = f.hitCount;

    if (f.mode === 'baby_encounter') {
      if (f.health <= 0) {
        // Baby chick defeats Farmer Jed's first encounter — play 4th-hit YEOOUCH line first, then final line!
        f.state = 'injured';
        f.stateTimer = 0;
        f.vx = 0;
        f.projectiles = [];
        if (hitNum >= 4) {
          this.setFarmerSpeech(f, "YEOOUCHHHHHHHHHH!!!!", 2.1, 'ouch');
          this.queueFarmerSpeech(f, "Fine, you defeat me when your older..", 2.15, 5.2, 'defeat');
        } else {
          this.setFarmerSpeech(f, "Fine, you defeat me when your older..", 5.2, 'defeat');
        }
        this.triggerScreenShake(6.5, 0.28);
        this.addFloatingText('FARMER INJURED! PATH CLEAR!', f.x + f.width / 2, f.y - 34, '#4ade80');
      } else if (hitNum === 1) {
        this.setFarmerSpeech(f, "Ouch!", 2.4, 'ouch');
      } else if (hitNum === 2) {
        this.setFarmerSpeech(f, "Again!?", 2.4, 'ouch');
      } else if (hitNum === 3) {
        this.setFarmerSpeech(f, "STOP!", 2.6, 'ouch');
      } else {
        this.setFarmerSpeech(f, "YEOOUCHHHHHHHHHH!!!!", 3.0, 'ouch');
      }
    } else if (f.mode === 'adult_rematch') {
      if (f.health <= 0) {
        f.state = 'defeated';
        f.stateTimer = 0;
        f.vx = 0;
        f.projectiles = [];
        audio.playEnemyDefeat();
        this.addDefeatExplosion(f.x + f.width / 2, f.y + f.height / 2);
        this.triggerScreenShake(11.5, 0.5);
        this.setFarmerSpeech(
          f,
          "Okay, fine you can go and roam the wild and leave me ALONE!",
          5.8,
          'defeat'
        );
        this.addFloatingText(
          'FARMER JED DEFEATED!',
          f.x + f.width / 2,
          f.y - 34,
          '#fde047'
        );
        this.callbacks.onActionStat?.('enemiesDefeated');
        this.callbacks.onEnemyDefeated?.('farmer');
        this.callbacks.onSaveDataUpdate?.({ hasDefeatedFarmerBoss: true });
      } else if (hitNum === 1) {
        this.setFarmerSpeech(f, "Ouch!", 2.4, 'ouch');
      } else if (hitNum === 2) {
        this.setFarmerSpeech(f, "Again!?", 2.4, 'ouch');
      }
    }
  }

  private updateFarmer(dt: number) {
    const f = this.level.farmer;
    if (!f) return;

    f.animTimer += dt;
    f.stateTimer += dt;
    if (f.hurtTimer > 0) f.hurtTimer = Math.max(0, f.hurtTimer - dt);

    // Smooth visual HP bar drain
    if (f.displayHealth > f.health) {
      f.displayHealth = Math.max(f.health, f.displayHealth - 16 * dt);
    } else {
      f.displayHealth = f.health;
    }

    // Queued follow-up speech line progression
    if (f.queuedSpeechText && (f.queuedSpeechDelay || 0) > 0) {
      f.queuedSpeechDelay = (f.queuedSpeechDelay || 0) - dt;
      if (f.queuedSpeechDelay <= 0) {
        const nextText = f.queuedSpeechText;
        const nextDur = f.queuedSpeechDuration || 4.2;
        const nextTone = f.queuedSpeechTone || 'gruff';
        f.queuedSpeechText = undefined;
        f.queuedSpeechDelay = 0;
        this.setFarmerSpeech(f, nextText, nextDur, nextTone, false);
      }
    }

    // Speech typewriter & fade timer
    if (f.speechTimer > 0) {
      f.speechTimer = Math.max(0, f.speechTimer - dt);
      if (f.speechCharIndex < f.speechText.length) {
        f.speechCharIndex = Math.min(f.speechText.length, f.speechCharIndex + dt * 42);
      }
    }

    // Update thrown hay-bale projectiles (adult rematch)
    if (f.projectiles.length > 0) {
      f.projectiles.forEach(proj => {
        proj.vy += 420 * dt;
        proj.x += proj.vx * dt;
        proj.y += proj.vy * dt;
        proj.rotation += (proj.vx >= 0 ? 7 : -7) * dt;
        proj.life -= dt;

        // Bounce cleanly on the coop yard floor (x: 0..500, y = 480)
        if (proj.x >= 0 && proj.x <= 500 && proj.y + proj.radius >= 480 && proj.vy > 0) {
          proj.y = 480 - proj.radius;
          proj.vy = -Math.abs(proj.vy) * 0.45;
        }

        // Player hit check
        const px = this.player.x + this.player.width / 2;
        const py = this.player.y + this.player.height / 2;
        const dist = Math.hypot(px - proj.x, py - proj.y);
        if (dist < proj.radius + this.player.width * 0.45 && this.player.invulnerableTimer <= 0) {
          if (this.player.isBlocking) {
            audio.playShieldBlock();
            proj.vx = -proj.vx * 1.1;
            proj.vy = -180;
            proj.life = Math.min(proj.life, 0.35);
            this.player.invulnerableTimer = 0.4;
            this.addFloatingText('BLOCKED HAY!', px, this.player.y - 18, '#38bdf8');
          } else {
            this.takeDamage(1, proj.vx >= 0 ? 1 : -1, 'farmer', 'mauled');
            proj.life = 0;
          }
        }
      });
      f.projectiles = f.projectiles.filter(proj => proj.life > 0 && proj.x > -40 && proj.x < 680);
    }

    const pCenter = this.player.x + this.player.width / 2;
    const fCenter = f.x + f.width / 2;
    const distX = Math.abs(pCenter - fCenter);

    // Growing visit (Juvenile / Teen): Farmer rests right beside the coop nursing his bandaged shin
    if (f.mode === 'growing_visit') {
      f.facing = pCenter < fCenter ? 'left' : 'right';
      if (!f.hasIntroduced && distX < 260) {
        f.hasIntroduced = true;
        this.reportEncounter('farmer');
        this.setFarmerSpeech(
          f,
          "Still growing, eh? Come back as a full-grown Adult for a real rematch!",
          4.8,
          'gruff'
        );
      }
      return;
    }

    // Injured (Baby encounter cleared): hobble gently behind the coop, leaving the fence path right completely clear
    if (f.state === 'injured') {
      const restX = 24;
      if (Math.abs(f.x - restX) > 2) {
        const dir = restX < f.x ? -1 : 1;
        f.facing = dir < 0 ? 'left' : 'right';
        f.x = dir < 0 ? Math.max(restX, f.x - 75 * dt) : Math.min(restX, f.x + 75 * dt);
        this.farmerStepTimer += dt;
        if (this.farmerStepTimer >= 0.44) {
          this.farmerStepTimer = 0;
          const vol = Math.max(0.15, 1 - distX / 520);
          audio.playFarmerStep(false, vol);
        }
      } else {
        f.x = restX;
        f.facing = 'right';
      }
      return;
    }

    if (f.state === 'defeated') {
      if (f.mode === 'adult_rematch' && !this.farmerBossDefeatNotified && f.stateTimer >= 3.2) {
        this.farmerBossDefeatNotified = true;
        this.isPaused = true;
        this.callbacks.onFarmerBossDefeated?.();
      }
      return;
    }

    // Trigger intro speech right next to the coop when the player starts near him
    if (!f.hasIntroduced && distX < 280) {
      f.hasIntroduced = true;
      f.state = 'intro_talk';
      f.stateTimer = 0;
      f.facing = pCenter < fCenter ? 'left' : 'right';
      this.reportEncounter('farmer');
      if (f.mode === 'baby_encounter') {
        this.setFarmerSpeech(
          f,
          "Hey!, going somewhere?",
          3.6,
          'gruff'
        );
      } else {
        this.setFarmerSpeech(
          f,
          "Well well well, look who came back...",
          2.6,
          'rematch'
        );
        this.queueFarmerSpeech(
          f,
          "It's time to finish you of as thanksgiving offering",
          2.65,
          4.4,
          'rematch'
        );
      }
    }

    if (f.state === 'idle') {
      f.facing = pCenter < fCenter ? 'left' : 'right';
      return;
    }

    if (f.state === 'intro_talk') {
      f.facing = pCenter < fCenter ? 'left' : 'right';
      if (f.stateTimer >= 1.5) {
        f.state = 'patrol';
        f.stateTimer = 0;
        f.attackCooldown = f.mode === 'adult_rematch' ? 1.1 : 1.8;
      }
      return;
    }

    // Knockback friction right after getting pecked/slashed
    if (f.hurtTimer > 0) {
      f.x += f.vx * dt;
      f.vx *= 0.86;
      f.x = Math.max(f.patrolLeft, Math.min(f.patrolRight - f.width, f.x));
      return;
    }

    const diff = this.saveData.difficulty || 'normal';
    const speedMult = diff === 'easy' ? 0.8 : (diff === 'hard' ? 1.2 : 1.0);
    const prevFarmerX = f.x;

    if (f.mode === 'baby_encounter') {
      // Gentle, readable patrol with slow telegraph hops so a baby chick can safely approach and peck his boots
      f.facing = pCenter < fCenter ? 'left' : 'right';
      const walkSpeed = 62 * speedMult;
      if (distX > 36) {
        f.vx = (f.facing === 'right' ? 1 : -1) * walkSpeed;
        f.x += f.vx * dt;
      } else {
        f.vx = 0;
      }
      f.x = Math.max(f.patrolLeft, Math.min(f.patrolRight - f.width, f.x));
    } else {
      // Adult Rematch AI: stride, telegraphed pitchfork lunge, and spinning hay-bale toss!
      f.attackCooldown -= dt;

      if (f.state === 'patrol') {
        f.facing = pCenter < fCenter ? 'left' : 'right';
        const chaseSpeed = 105 * speedMult;
        if (distX > 64) {
          f.vx = (f.facing === 'right' ? 1 : -1) * chaseSpeed;
          f.x += f.vx * dt;
        } else {
          f.vx = 0;
        }

        if (f.attackCooldown <= 0 && distX < 380) {
          if (distX > 155 && Math.random() < 0.48) {
            f.state = 'toss';
            f.stateTimer = 0;
            f.vx = 0;
          } else {
            f.state = 'windup';
            f.stateTimer = 0;
            f.vx = 0;
          }
        }
      } else if (f.state === 'windup') {
        f.facing = pCenter < fCenter ? 'left' : 'right';
        if (f.stateTimer >= 0.45) {
          f.state = 'lunge';
          f.stateTimer = 0;
          f.vx = (f.facing === 'right' ? 1 : -1) * 290 * speedMult;
          audio.playFarmerLunge();
        }
      } else if (f.state === 'lunge') {
        f.x += f.vx * dt;
        if (f.stateTimer >= 0.42) {
          f.state = 'patrol';
          f.stateTimer = 0;
          f.vx = 0;
          f.attackCooldown = 1.45;
        }
      } else if (f.state === 'toss') {
        f.facing = pCenter < fCenter ? 'left' : 'right';
        if (f.stateTimer >= 0.35) {
          const dir = f.facing === 'right' ? 1 : -1;
          f.projectiles.push({
            id: `hay_${Date.now()}_${Math.random()}`,
            x: f.x + f.width / 2 + dir * 16,
            y: f.y + 22,
            vx: dir * (210 * speedMult),
            vy: -200,
            radius: 12,
            rotation: 0,
            life: 2.6,
          });
          audio.playFarmerLunge();
          f.state = 'patrol';
          f.stateTimer = 0;
          f.attackCooldown = 1.65;
        }
      }

      f.x = Math.max(f.patrolLeft, Math.min(f.patrolRight - f.width, f.x));
    }

    // Farmer Jed boot-stomp footsteps when striding or lunging
    if (Math.abs(f.x - prevFarmerX) > 0.25 && distX < 520) {
      this.farmerStepTimer += dt;
      const stepCadence = f.state === 'lunge' ? 0.16 : (f.mode === 'adult_rematch' ? 0.28 : 0.36);
      if (this.farmerStepTimer >= stepCadence) {
        this.farmerStepTimer = 0;
        const vol = Math.max(0.18, 1 - distX / 520);
        audio.playFarmerStep(f.state === 'lunge', vol);
      }
    } else {
      this.farmerStepTimer = 0.15;
    }

    // Contact collision between Player and Farmer
    const pitchforkReach = f.state === 'lunge' ? 20 : 0;
    const hitLeft = f.facing === 'left' ? f.x - pitchforkReach : f.x + 4;
    const hitRight = f.facing === 'right' ? f.x + f.width + pitchforkReach : f.x + f.width - 4;
    if (
      this.player.x < hitRight &&
      this.player.x + this.player.width > hitLeft &&
      this.player.y < f.y + f.height &&
      this.player.y + this.player.height > f.y + 6
    ) {
      // Jumping onto Farmer's straw hat bounces you safely!
      if (this.player.vy > 0 && this.player.y + this.player.height < f.y + 20) {
        this.player.vy = -380;
        if (f.mode === 'baby_encounter') {
          if (f.speechTimer <= 0.1 && (f.hitCount || 0) === 0) {
            this.setFarmerSpeech(f, "Hey!, going somewhere?", 2.6, 'gruff');
          }
        } else {
          this.damageFarmer(f, 2);
        }
      } else if (this.player.invulnerableTimer <= 0) {
        const knockDir = pCenter >= fCenter ? 1 : -1;
        if (this.player.isBlocking) {
          audio.playShieldBlock();
          this.player.invulnerableTimer = 0.65;
          this.player.knockbackTimer = 0.14;
          this.player.vx = knockDir * 170;
          this.addFloatingText('BLOCKED!', pCenter, this.player.y - 18, '#38bdf8');
        } else {
          this.takeDamage(1, knockDir, 'farmer', 'mauled');
        }
      }
    }
  }

  private inflictPoison(kind: 'venom' | 'toxic_waste' | 'reptilian_venom' = 'venom') {
    // Short, punchy venom/toxic countdown: max 1.5 hearts across 3 ticks x 0.9s (= 2.7s max!)
    const totalDrain = Math.min(1.5, Math.max(0.5, Math.round((this.player.maxHealth * 0.25) * 2) / 2));
    const tickInterval = 0.9;
    const ticks = Math.max(1, Math.min(3, Math.ceil(totalDrain / 0.5)));
    const totalDuration = ticks * tickInterval;
    this.player.poisonDrainRemaining = ticks * 0.5;
    this.player.poisonTickInterval = tickInterval;
    this.player.poisonTickTimer = tickInterval;
    this.player.poisonTimer = totalDuration;
    this.player.poisonMaxDuration = totalDuration;
    this.player.poisonKind = kind;

    for (let i = 0; i < 12; i++) {
      this.particles.push({
        x: this.player.x + this.player.width / 2 + (Math.random() - 0.5) * 16,
        y: this.player.y + this.player.height / 2 + (Math.random() - 0.5) * 16,
        vx: (Math.random() - 0.5) * 90,
        vy: -Math.random() * 85 - 25,
        size: 3 + Math.random() * 2.5,
        color: kind === 'toxic_waste'
          ? (i % 2 === 0 ? '#a3e635' : '#fde047')
          : kind === 'reptilian_venom'
            ? (i % 2 === 0 ? '#34d399' : '#c084fc')
            : (i % 2 === 0 ? '#22c55e' : '#a3e635'),
        life: 0.55,
        maxLife: 0.55,
      });
    }
  }

  private updatePoison(dt: number) {
    if ((this.player.poisonTimer ?? 0) <= 0 || (this.player.poisonDrainRemaining ?? 0) <= 0) {
      this.player.poisonTimer = 0;
      this.player.poisonMaxDuration = 0;
      this.player.poisonDrainRemaining = 0;
      this.player.poisonKind = 'venom';
      return;
    }

    const isToxicWaste = this.player.poisonKind === 'toxic_waste';
    const isReptilianVenom = this.player.poisonKind === 'reptilian_venom';
    this.player.poisonTimer = Math.max(0, (this.player.poisonTimer ?? 0) - dt);
    this.player.poisonTickTimer = (this.player.poisonTickTimer ?? 0.9) - dt;

    // Emit rising venom / toxic waste bubbles while poisoned
    if (Math.random() < dt * 7.5) {
      this.particles.push({
        x: this.player.x + this.player.width / 2 + (Math.random() - 0.5) * 18,
        y: this.player.y + this.player.height * 0.65,
        vx: (Math.random() - 0.5) * 20,
        vy: -35 - Math.random() * 35,
        size: 2.5 + Math.random() * 2,
        color: isToxicWaste
          ? (Math.random() > 0.45 ? '#bef264' : '#facc15')
          : isReptilianVenom
            ? (Math.random() > 0.45 ? '#34d399' : '#a855f7')
            : (Math.random() > 0.4 ? '#4ade80' : '#84cc16'),
        life: 0.55,
        maxLife: 0.55,
      });
    }

    if ((this.player.poisonTickTimer ?? 0) <= 0) {
      const remaining = this.player.poisonDrainRemaining ?? 0;
      const tickDamage = Math.min(0.5, remaining);
      this.player.poisonDrainRemaining = Math.max(0, Math.round((remaining - tickDamage) * 2) / 2);
      this.player.poisonTickTimer = this.player.poisonTickInterval || 0.9;
      this.tookDamageThisLevel = true;
      this.player.health = Math.max(0, Math.round((this.player.health - tickDamage) * 2) / 2);
      this.player.hurtEffect = 'poisoned';
      this.player.hurtEffectDuration = 0.55;
      this.player.hurtEffectTimer = 0.55;
      audio.playPoisonTick();
      this.addFloatingText(
        isToxicWaste ? '-0.5 TOXIC WASTE' : isReptilianVenom ? '-0.5 VENOM' : '-0.5 POISON',
        this.player.x + this.player.width / 2,
        this.player.y - 18,
        isToxicWaste ? '#bef264' : isReptilianVenom ? '#c084fc' : '#4ade80'
      );
      this.callbacks.onStatsUpdate(this.player.health, this.coinsEarnedThisLevel, this.player.stage);

      if (this.player.health <= 0) {
        if (this.saveData.upgrades?.reviveToken && !this.reviveTokenUsed) {
          this.reviveTokenUsed = true;
          this.callbacks.onActionStat?.('deaths');
          this.player.health = this.player.maxHealth;
          this.player.poisonTimer = 0;
          this.player.poisonMaxDuration = 0;
          this.player.poisonDrainRemaining = 0;
          this.player.poisonKind = 'venom';
          this.player.invulnerableTimer = 2.5;
          audio.playEvolution();
          this.addFloatingText('★ PHOENIX FEATHER REVIVAL! CLEANSED! ★', this.player.x + this.player.width / 2, this.player.y - 35, '#facc15');
          this.callbacks.onStatsUpdate(this.player.health, this.coinsEarnedThisLevel, this.player.stage);
          return;
        }
        const cause: DeathCause = isToxicWaste
          ? 'toxic_waste'
          : isReptilianVenom
            ? 'reptilian_venom'
            : 'poison';
        this.player.poisonTimer = 0;
        this.player.poisonMaxDuration = 0;
        this.player.poisonDrainRemaining = 0;
        this.player.poisonKind = 'venom';
        this.startDeathAnimation(cause, 'poisoned', 0);
        return;
      }

      if ((this.player.poisonDrainRemaining ?? 0) <= 0) {
        this.player.poisonTimer = 0;
        this.player.poisonMaxDuration = 0;
        this.player.poisonKind = 'venom';
      }
    }
  }

  private reportEncounter(enemyId: string) {
    if (this.reportedEncounters.has(enemyId)) return;
    this.reportedEncounters.add(enemyId);
    this.callbacks.onEnemyEncountered?.(enemyId);
  }

  private checkBestiaryEncounters() {
    const viewLeft = this.camera.x - 40;
    const viewRight = this.camera.x + this.camera.viewportWidth + 40;

    if (this.level.enemies) {
      for (const enemy of this.level.enemies) {
        if (enemy.state === 'defeated') continue;
        if (enemy.x + enemy.width >= viewLeft && enemy.x <= viewRight) {
          this.reportEncounter(enemy.type);
        }
      }
    }

    if (this.level.farmer && this.level.farmer.x + this.level.farmer.width >= viewLeft && this.level.farmer.x <= viewRight) {
      this.reportEncounter('farmer');
    }

    if (this.level.cockatrice && this.level.cockatrice.defeatSubState !== 'escaped') {
      this.reportEncounter('cockatrice');
    }

    if (this.level.volcanoes) {
      for (const v of this.level.volcanoes) {
        if (v.x + v.width >= viewLeft && v.x <= viewRight) {
          this.reportEncounter('volcano');
          break;
        }
      }
    }

    if (this.level.boulders) {
      for (const b of this.level.boulders) {
        const bx = b.hasTrapDropper ? (b.trapDropperX ?? b.x) : b.x;
        if (bx + b.radius >= viewLeft && bx - b.radius <= viewRight) {
          this.reportEncounter('boulder');
          break;
        }
      }
    }

    if (this.level.thunderclouds) {
      for (const th of this.level.thunderclouds) {
        if (th.x + th.width >= viewLeft && th.x - th.width <= viewRight) {
          this.reportEncounter('thundercloud');
          break;
        }
      }
    }

    if (this.level.falcons) {
      for (const f of this.level.falcons) {
        if (f.state !== 'defeated' && f.x + f.width >= viewLeft && f.x <= viewRight) {
          this.reportEncounter('falcon');
          break;
        }
      }
    }

    if (this.level.sharks) {
      for (const s of this.level.sharks) {
        if (s.state !== 'defeated' && s.x + 50 >= viewLeft && s.x - 50 <= viewRight) {
          this.reportEncounter('shark');
          break;
        }
      }
    }

    if (this.level.cacti) {
      for (const c of this.level.cacti) {
        if (c.x + c.width >= viewLeft && c.x <= viewRight) {
          this.reportEncounter('desert_cactus');
          break;
        }
      }
    }

    // Background Wildlife & Botanical Flora Discoveries by Biome
    if (this.level.id <= 10) {
      this.reportEncounter('sheep');
      this.reportEncounter('meadow_sunflower');
      this.reportEncounter('grass_wildflower');
      this.reportEncounter('meadow_oak_tree');
    } else if (this.level.world === 4) {
      this.reportEncounter('monkey');
      this.reportEncounter('firefly');
      this.reportEncounter('jungle_palm');
      this.reportEncounter('jungle_fern');
      this.reportEncounter('grass_wildflower');
    } else if (this.level.world === 5) {
      this.reportEncounter('hare');
      this.reportEncounter('pine_evergreen');
    } else if (this.level.world === 6 || this.level.theme === 'fields') {
      this.reportEncounter('volcanic_ember_bush');
      this.reportEncounter('meadow_sunflower');
      this.reportEncounter('grass_wildflower');
      this.reportEncounter('meadow_oak_tree');
    } else if (this.level.world === 7 || this.level.theme === 'desert') {
      this.reportEncounter('sand_cat');
      this.reportEncounter('falcon');
      this.reportEncounter('desert_cactus');
      this.reportEncounter('desert_oasis_shrub');
    } else if (this.level.world === 8 || this.level.theme === 'coast') {
      this.reportEncounter('seagull');
      this.reportEncounter('sea_fish');
      this.reportEncounter('rock_crab');
      this.reportEncounter('sea_starfish');
      this.reportEncounter('coastal_tree');
      this.reportEncounter('sea_kelp_coral');
    } else if (this.level.world === 9 || this.level.theme === 'swamp') {
      this.reportEncounter('swamp_fish');
      this.reportEncounter('swamp_frog');
      this.reportEncounter('firefly');
      this.reportEncounter('swamp_cypress');
      this.reportEncounter('swamp_willow');
      this.reportEncounter('swamp_mangrove');
      this.reportEncounter('swamp_lily_cattail');
      this.reportEncounter('swamp_flytrap');
      this.reportEncounter('dragonfly');
      if (this.level.swampReptiles) {
        for (const r of this.level.swampReptiles) {
          if (r.state !== 'defeated' && r.x + 70 >= viewLeft && r.x - 70 <= viewRight) {
            this.reportEncounter(r.kind);
          }
        }
      }
    } else if (this.level.world === 10 || this.level.theme === 'wasteland') {
      if (this.level.theme === 'wasteland') {
        this.reportEncounter('alien_spiral_bulb');
        this.reportEncounter('alien_umbrella_tendril');
        this.reportEncounter('alien_crystal_bark');
      }
      if (this.level.zlorps) {
        for (const z of this.level.zlorps) {
          if (z.state !== 'defeated' && z.x + z.width >= viewLeft && z.x <= viewRight) {
            this.reportEncounter(z.isSpitter ? 'zlorp_spitter' : 'zlorp');
          }
        }
      }
      if (this.level.geysers) {
        for (const g of this.level.geysers) {
          if (g.x + g.width >= viewLeft && g.x - g.width <= viewRight) {
            this.reportEncounter('geyser');
            break;
          }
        }
      }
    }
    if (
      this.level.id === 30 &&
      (this.saveData.hasCompletedGame || this.level.cockatrice?.state === 'defeated')
    ) {
      this.reportEncounter('butterfly');
      this.reportEncounter('dragonfly');
      this.reportEncounter('honeybee');
      this.reportEncounter('ladybug');
    }
  }

  private updateMovingPlatforms(dt: number) {
    this.level.platforms.forEach(p => {
      if (!p.isMoving) return;

      p.moveSpeed = p.moveSpeed || 1.2;
      p.startX = p.startX ?? p.x;
      p.startY = p.startY ?? p.y;
      p.moveRangeX = p.moveRangeX ?? 0;
      p.moveRangeY = p.moveRangeY ?? 0;

      const oldX = p.x;
      const oldY = p.y;

      if (p.moveRangeX > 0) {
        p.x = p.startX + Math.sin(this.time * p.moveSpeed) * p.moveRangeX;
      }
      if (p.moveRangeY > 0) {
        p.y = p.startY + Math.sin(this.time * p.moveSpeed) * p.moveRangeY;
      }

      p.vx = (p.x - oldX) / dt;
      p.vy = (p.y - oldY) / dt;

      // Carry player with moving platform if grounded on this platform
      if (this.player.onMovingPlatform === p && this.player.isGrounded && !this.player.isJumping) {
        const isHorizontallyOn = this.player.x + this.player.width > p.x && this.player.x < p.x + p.width;
        if (isHorizontallyOn) {
          this.player.x += (p.x - oldX);
          this.player.y = p.y - this.player.height;
          this.player.vy = 0;
        } else {
          this.player.onMovingPlatform = null;
        }
      }
    });
  }

  private updatePlayer(dt: number) {
    const p = this.player;

    // Timers
    if (p.invulnerableTimer > 0) p.invulnerableTimer -= dt;
    if (this.predatorTurnCooldown > 0) this.predatorTurnCooldown = Math.max(0, this.predatorTurnCooldown - dt);
    if (p.knockbackTimer > 0) p.knockbackTimer -= dt;
    if (p.attackTimer > 0) {
      p.attackTimer -= dt;
      if (p.attackTimer <= 0) p.isAttacking = false;
    }
    if (p.attackCooldown > 0) p.attackCooldown -= dt;

    // Fire-resist buff removed per player request
    p.fireResistTimer = 0;

    // Freeze movement gently during the brief Desert Shield-Snatch intro cutscene
    if (this.shieldSnatchCutscene?.active) {
      p.vx = 0;
      p.vy += 980 * dt;
      if (p.vy > 680) p.vy = 680;
      const prevY = p.y;
      p.y += p.vy * dt;
      this.resolveVerticalCollisions(prevY);
      p.animState = 'idle';
      p.animTimer += dt;
      return;
    }

    // While sailing the wooden raft in Peckerin Coast, raft physics control position
    if (p.onRaft && this.level.raft && this.level.raft.state === 'sailing') {
      p.isCrouching = false;
      p.isBlocking = false;
      p.isGrounded = true;
      p.animTimer += dt;
      p.animState = 'idle';
      return;
    }

    // Crouch handling (Down Arrow / S when shieldless or in the Desert Lands!)
    const standingH = p.standingHeight || p.height;
    const crouchH = Math.max(16, Math.round(standingH * 0.54));
    const canCrouch = !this.hasShield || this.level.theme === 'desert';
    const wantsCrouch = canCrouch && this.input.down && p.isGrounded && !p.isAttacking;

    if (wantsCrouch && !p.isCrouching) {
      p.isCrouching = true;
      p.y += (p.height - crouchH);
      p.height = crouchH;
    } else if (!wantsCrouch && p.isCrouching) {
      p.y -= (standingH - p.height);
      p.height = standingH;
      p.isCrouching = false;
    }

    // Movement speed & acceleration (shield or crouching slows advance)
    let baseSpeed = p.stage === 'adult' ? 270 : p.stage === 'teen' ? 250 : p.stage === 'juvenile' ? 230 : 210;
    if (this.saveData.upgrades?.speedBoost) {
      baseSpeed *= (1 + this.saveData.upgrades.speedBoost * 0.15);
    }
    if (this.combArmorType === 'phoenix_crown') {
      baseSpeed *= 1.1;
    }
    if (p.isBlocking) baseSpeed *= 0.55;
    if (p.isCrouching) baseSpeed *= 0.42;
    const accel = 3400;
    const friction = 4200;

    if (p.knockbackTimer <= 0) {
      const activeSpeed = (p.isAttacking && p.attackTimer > 0.06) ? Math.max(baseSpeed, 330) : baseSpeed;
      if (this.input.left && !this.input.right) {
        p.vx = Math.max(-activeSpeed, p.vx - accel * dt);
        p.facing = 'left';
      } else if (this.input.right && !this.input.left) {
        p.vx = Math.min(activeSpeed, p.vx + accel * dt);
        p.facing = 'right';
      } else {
        // Snappy friction deceleration - cleanly halt without sliding
        if (Math.abs(p.vx) < 25) {
          p.vx = 0;
        } else if (p.vx > 0) {
          p.vx = Math.max(0, p.vx - friction * dt);
        } else if (p.vx < 0) {
          p.vx = Math.min(0, p.vx + friction * dt);
        }
      }

      // Biome & surface-aware realistic footstep + organic grass/plant rustle sound
      if (p.isGrounded && Math.abs(p.vx) > 30) {
        this.stepTimer += dt;
        const stepInterval = p.stage === 'baby' ? 0.21 : p.stage === 'juvenile' ? 0.24 : p.stage === 'teen' ? 0.26 : 0.28;
        if (this.stepTimer >= stepInterval) {
          this.stepTimer = 0;
          const surface = this.getSurfaceAt(p.x + p.width / 2, p.y + p.height + 2);
          audio.playFootstep(surface, p.stage);
          if ((surface === 'grass' || surface === 'jungle') && Math.random() < 0.22) {
            audio.playPlantRustle();
          }
        }
      } else {
        this.stepTimer = 0.16;
      }

      // Variable jump height handling: holding jump button sustains upward lift
      const maxJumpTime = 0.22 + (this.saveData.upgrades?.jumpBoost ? this.saveData.upgrades.jumpBoost * 0.04 : 0);
      if (this.input.jump && p.isJumping && p.jumpTime < maxJumpTime && p.vy < 0) {
        p.vy -= 460 * dt;
        p.jumpTime += dt;
      }

      // Fluffy Feathers Glider Upgrade: hold jump while falling to glide gently!
      if (this.saveData.upgrades?.fluffyGlider && this.input.jump && p.vy > 60 && !p.isGrounded) {
        p.vy = Math.min(p.vy, 135);
        if (Math.random() < 0.25) {
          this.particles.push({
            x: p.x + p.width / 2 + (Math.random() - 0.5) * 16,
            y: p.y + p.height - 4,
            vx: (Math.random() - 0.5) * 20,
            vy: 25,
            size: 2.5,
            color: '#fef08a',
            life: 0.3,
            maxLife: 0.3
          });
        }
      }

      // Golden Plumage Aura: radiant sparkle trail while moving
      if (this.saveData.upgrades?.goldenPlumage && Math.abs(p.vx) > 30) {
        if (Math.random() < 0.25) {
          this.particles.push({
            x: p.x + p.width / 2 + (Math.random() - 0.5) * 12,
            y: p.y + p.height / 2 + (Math.random() - 0.5) * 12,
            vx: (Math.random() - 0.5) * 25,
            vy: (Math.random() - 0.5) * 25,
            size: 2.2,
            color: '#facc15',
            life: 0.35,
            maxLife: 0.35
          });
        }
      }
    }

    // Apply gravity
    const gravity = 980;
    p.vy += gravity * dt;
    if (p.vy > 680) p.vy = 680; // terminal velocity

    // Keep vertical position locked to moving platform if standing on one
    if (p.onMovingPlatform && p.isGrounded && !p.isJumping) {
      p.y = p.onMovingPlatform.y - p.height;
      p.vy = 0;
    }

    // Colorful pixel dust trail while jumping in mid-air
    if (!p.isGrounded && (p.isJumping || p.vy < -25)) {
      this.jumpTrailTimer += dt;
      if (this.jumpTrailTimer >= 0.028) {
        this.jumpTrailTimer = 0;
        const jumpColors = ['#fde047', '#38bdf8', '#4ade80', '#f472b6', '#c084fc', '#fb923c', '#ffffff'];
        const tailDir = p.facing === 'right' ? -1 : 1;
        for (let i = 0; i < 2; i++) {
          this.particles.push({
            x: p.x + p.width / 2 + tailDir * (4 + Math.random() * 6) + (Math.random() - 0.5) * 8,
            y: p.y + p.height - 2 - Math.random() * 6,
            vx: tailDir * (20 + Math.random() * 35) - p.vx * 0.12 + (Math.random() - 0.5) * 18,
            vy: 15 + Math.random() * 35,
            size: Math.random() > 0.4 ? 4 : 3,
            color: jumpColors[Math.floor(Math.random() * jumpColors.length)],
            life: 0.28 + Math.random() * 0.12,
            maxLife: 0.4,
            gravity: 160,
          });
        }
      }
    } else {
      this.jumpTrailTimer = 0;
    }

    // Colorful pixel dust trail behind chick during dash-attack
    if (p.isAttacking && p.attackTimer > 0) {
      this.dashTrailTimer += dt;
      if (this.dashTrailTimer >= 0.02) {
        this.dashTrailTimer = 0;
        this.addDashAttackPixelTrail(2);
      }
    } else {
      this.dashTrailTimer = 0;
    }

    // Horizontal integration & collision
    p.x += p.vx * dt;
    this.resolveHorizontalCollisions();

    // Vertical integration & swept collision
    const prevY = p.y;
    const wasGrounded = p.isGrounded;
    p.y += p.vy * dt;
    this.resolveVerticalCollisions(prevY);

    if (!wasGrounded && p.isGrounded) {
      this.addColorfulJumpDustBurst(p.x + p.width / 2, p.y + p.height, 6);
    }

    // Animation state & walk timer
    p.animTimer += dt;
    if (!p.isGrounded) {
      p.animState = p.vy < 0 ? 'jump' : 'fall';
      p.walkAnimTimer = 0;
    } else if (Math.abs(p.vx) > 12) {
      p.animState = 'walk';
      p.walkAnimTimer += dt;
    } else {
      p.animState = 'idle';
      p.walkAnimTimer = 0; // Frozen feet when stopped - no walk animation during idle
      p.vx = 0; // cleanly zero out remaining fractional velocity
    }

    // Detect falling into a bottomless abyss so the chicken plays a frantic cartoon tumble-fall animation!
    if (!p.isGrounded && !p.onRaft && p.vy > 210 && p.y > this.level.worldHeight - 130) {
      const pCenterX = p.x + p.width / 2;
      const hasFloorBelow = this.level.platforms.some(
        plat => pCenterX >= plat.x - 10 && pCenterX <= plat.x + plat.width + 10 && plat.y >= p.y + p.height - 6
      );
      if (!hasFloorBelow) {
        if (!p.isFallingToDeath) {
          p.isFallingToDeath = true;
          this.addFloatingText('AAAAAH!', pCenterX, Math.min(this.level.worldHeight - 36, p.y - 14), '#f5d0fe');
        }
        if (Math.random() < 0.35) {
          this.particles.push({
            x: pCenterX + (Math.random() - 0.5) * 16,
            y: p.y + p.height * 0.4,
            vx: (Math.random() - 0.5) * 70,
            vy: -45 - Math.random() * 55,
            size: 3,
            color: Math.random() > 0.4 ? '#ffffff' : '#fef08a',
            life: 0.4,
            maxLife: 0.4,
            gravity: 60,
          });
        }
      } else {
        p.isFallingToDeath = false;
      }
    } else if (p.isGrounded || p.onRaft || p.vy <= 0) {
      p.isFallingToDeath = false;
    }

    // Check pit fall
    if (p.y > this.level.worldHeight + 52) {
      this.handlePitFall();
    }

    // Check reaching the end of the level (goal area)
    // On the boss level, do NOT play the ending cutscene when reaching the end until the boss is defeated!
    // On Level 1, Old Farmer Jed guards the coop exit until injured (baby) or defeated (adult rematch)!
    if (p.x >= this.level.exitPoint.x - 20) {
      if (this.level.cockatrice) {
        if (this.level.cockatrice.state === 'defeated') {
          this.handleLevelClear();
        }
      } else if (this.level.reptilianBoss) {
        if (this.level.reptilianBoss.state === 'defeated') {
          this.handleLevelClear();
        } else {
          p.x = Math.min(p.x, this.level.exitPoint.x - 24);
          p.vx = Math.min(0, p.vx);
        }
      } else if (
        this.level.farmer &&
        this.level.farmer.state !== 'injured' &&
        this.level.farmer.state !== 'defeated'
      ) {
        p.x = Math.min(p.x, this.level.exitPoint.x - 24);
        p.vx = Math.min(0, p.vx);
        if (this.level.farmer.speechTimer <= 0.1) {
          this.setFarmerSpeech(
            this.level.farmer,
            this.level.farmer.mode === 'baby_encounter'
              ? "Not so fast, runt! Peck my boots (X / K) if you want past!"
              : "No escaping this rematch! Face my pitchfork!",
            2.8,
            'gruff'
          );
          this.addFloatingText(
            this.level.farmer.mode === 'baby_encounter'
              ? 'PECK FARMER JED BY THE COOP FIRST!'
              : 'DEFEAT FARMER JED BY THE COOP FIRST!',
            p.x + p.width / 2,
            p.y - 26,
            '#fbbf24'
          );
        }
      } else if (this.level.roostriaRocket) {
        // On The Roostria Planet (Stage 46), you leave by fixing & launching the rocket!
        p.x = Math.min(p.x, this.level.exitPoint.x - 24);
        p.vx = Math.min(0, p.vx);
      } else {
        this.handleLevelClear();
      }
    }
  }

  private resolveHorizontalCollisions() {
    const p = this.player;
    // Boundary clamps
    if (p.x < 0) {
      p.x = 0;
      p.vx = 0;
    }
    if (p.x + p.width > this.level.worldWidth) {
      p.x = this.level.worldWidth - p.width;
      p.vx = 0;
    }

    for (const plat of this.level.platforms) {
      // Do not treat the platform player is currently riding as a blocking horizontal wall!
      if (plat === p.onMovingPlatform) continue;

      if (
        p.x < plat.x + plat.width &&
        p.x + p.width > plat.x &&
        p.y + p.height > plat.y + 6 &&
        p.y < plat.y + plat.height - 4
      ) {
        if (p.vx > 0) {
          p.x = plat.x - p.width;
          p.vx = 0;
        } else if (p.vx < 0) {
          p.x = plat.x + plat.width;
          p.vx = 0;
        }
      }
    }
  }

  private resolveVerticalCollisions(prevY: number) {
    const p = this.player;
    let grounded = false;
    let groundPlat: Platform | null = null;

    for (const plat of this.level.platforms) {
      if (
        p.x + p.width > plat.x + 1 &&
        p.x < plat.x + plat.width - 1
      ) {
        // Landing on top of platform (crisp settling on static platforms, generous catch on moving platforms)
        const snapTolerance = plat.isMoving ? 28 : 14;
        const catchMargin = plat.isMoving ? 6 : 1;
        const isFallingOrCatching = p.vy >= 0 || (plat.isMoving && plat.vy !== undefined && plat.vy < 0);
        if (isFallingOrCatching && prevY + p.height <= plat.y + snapTolerance && p.y + p.height >= plat.y - catchMargin) {
          p.y = plat.y - p.height;
          p.vy = 0;
          p.isJumping = false;
          grounded = true;
          groundPlat = plat;
        }
        // Hitting ceiling from underneath
        else if (p.vy < 0 && prevY >= plat.y + plat.height - 8 && p.y <= plat.y + plat.height) {
          p.y = plat.y + plat.height;
          p.vy = 0;
        }
      }
    }

    p.isGrounded = grounded;
    p.onMovingPlatform = (grounded && groundPlat && groundPlat.isMoving) ? groundPlat : null;
  }

  private updateHazards(dt: number) {
    // When returning to previous levels after completing the game:
    // Zero volcano eruptions or sounds, temples do NOT drop boulders and boulders don't roll, thunderclouds are peaceful with zero lightning or sounds!
    if (this.saveData.hasCompletedGame && this.level.id < 30) {
      if (this.level.volcanoes) {
        this.level.volcanoes.forEach(v => {
          v.isDead = true;
          v.state = 'inactive';
          v.timer = 0;
          v.lavaParticles = [];
        });
      }
      if (this.level.boulders) {
        this.level.boulders.forEach(b => {
          b.isRolling = false;
          b.isFalling = false;
          b.triggered = false;
          b.speed = 0;
          b.vx = 0;
          b.vy = 0;
        });
      }
      if (this.level.thunderclouds) {
        this.level.thunderclouds.forEach(th => {
          th.isPeaceful = true;
          th.isNormal = true;
          th.state = 'idle';
          th.timer = 0;
        });
      }
      // Spikes remain static obstacles
      if (this.level.spikes) {
        this.level.spikes.forEach(s => {
          if (
            this.player.x < s.x + s.width - 4 &&
            this.player.x + this.player.width > s.x + 4 &&
            this.player.y + this.player.height >= s.y + 4 &&
            this.player.y < s.y + s.height
          ) {
            this.takeDamage(1, this.player.facing === 'right' ? -1 : 1, 'spikes', 'spiked');
          }
        });
      }
      return;
    }

    // 1. Volcanoes
    if (this.level.volcanoes) {
      this.level.volcanoes.forEach(v => {
        v.timer += dt;

        if (v.state === 'inactive' && v.timer >= v.cooldownDuration) {
          v.state = 'warning';
          v.timer = 0;
          audio.playVolcanoWarning();
        } else if (v.state === 'warning' && v.timer >= v.warningDuration) {
          v.state = 'erupting';
          v.timer = 0;
          audio.playVolcanoEruption();
          this.triggerProximityShake(v.x + v.width / 2, v.y, 6.0, 0.28, 520);
          // Spawn lava burst particles
          for (let i = 0; i < 14; i++) {
            v.lavaParticles.push({
              x: v.x + v.width / 2 + (Math.random() - 0.5) * 16,
              y: v.y,
              vx: (Math.random() - 0.5) * 140,
              vy: -220 - Math.random() * 140,
              radius: 4 + Math.random() * 3,
              life: 1.6,
              maxLife: 1.6
            });
          }
        } else if (v.state === 'erupting') {
          if (v.timer >= v.eruptionDuration) {
            v.state = 'cooldown';
            v.timer = 0;
          }
        } else if (v.state === 'cooldown' && v.timer >= 1.5) {
          v.state = 'inactive';
          v.timer = 0;
        }

        // Always settle remaining airborne lava blobs smoothly even during cooldown so they never vanish mid-air
        if (v.lavaParticles.length > 0) {
          v.lavaParticles.forEach(lp => {
            lp.vy += 380 * dt;
            lp.x += lp.vx * dt;
            lp.y += lp.vy * dt;
            lp.life -= dt;

            // Damage player if touched by flying lava
            if (lp.life > 0.1 && this.player.invulnerableTimer <= 0) {
              const dist = Math.hypot(this.player.x + this.player.width / 2 - lp.x, this.player.y + this.player.height / 2 - lp.y);
              if (dist < lp.radius + this.player.width / 2) {
                this.takeDamage(1, lp.vx > 0 ? 1 : -1, 'volcano', 'burned');
              }
            }
          });
          v.lavaParticles = v.lavaParticles.filter(lp => lp.life > 0);
        }

        // Stepping directly on volcano crater during eruption
        if (
          v.state === 'erupting' &&
          this.player.x < v.x + v.width &&
          this.player.x + this.player.width > v.x &&
          this.player.y + this.player.height >= v.y &&
          this.player.y < v.y + v.height
        ) {
          this.takeDamage(1, this.player.x > v.x ? 1 : -1, 'volcano', 'burned');
        }
      });
    }

    // 2. Rolling & Falling Boulders
    if (this.level.boulders) {
      const isWorld4Or5 = this.level.world === 4 || this.level.world === 5 || this.level.id >= 16;
      this.level.boulders.forEach(b => {
        if (b.respawnTimer > 0) {
          b.respawnTimer -= dt;
          return;
        }

        // Temple trap dropper mechanism in World 4 and World 5
        if (b.hasTrapDropper && !b.triggered) {
          // Trigger when player reaches the opposite side of the terrace
          const triggerDist = 420;
          const playerReachedOtherSide = b.vx < 0
            ? (this.player.x >= b.startX - triggerDist && this.player.x <= b.startX + 80)
            : (this.player.x <= b.startX + triggerDist && this.player.x >= b.startX - 80);

          if (playerReachedOtherSide) {
            b.triggered = true;
            b.isFalling = true;
            b.isRolling = false;
            b.warningTimer = 0.5;
            b.y = b.trapDropperY || (b.startY - 190);
            b.vy = 0;
            audio.playRockSmash();
            this.callbacks.onActionStat?.('trapsTriggered');
          } else {
            // Stays held inside the overhead trap dropper until triggered
            b.x = b.startX;
            b.y = b.trapDropperY || (b.startY - 190);
            return;
          }
        }

        // Falling warning from trap dropper
        if (b.isFalling && b.warningTimer > 0) {
          b.warningTimer -= dt;
          this.addDustPuff(b.startX, (b.trapDropperY || b.startY - 190) + 20, 2);
          return;
        }

        // Falling vertically down from trap dropper onto platform
        if (b.isFalling) {
          b.vy = (b.vy || 0) + 1100 * dt;
          b.y += b.vy * dt;
          const supportingPlatform = this.level.platforms.find(p => 
            b.x >= p.x - 6 && 
            b.x <= p.x + p.width + 6 &&
            b.y + b.radius >= p.y - 12 &&
            b.y + b.radius <= p.y + 24
          );
          if (supportingPlatform && b.vy > 0) {
            b.y = supportingPlatform.y - b.radius;
            b.vy = 0;
            b.isFalling = false;
            b.isRolling = true;
            this.addDustPuff(b.x, b.y + b.radius, 6);
            audio.playRockSmash();
            this.triggerProximityShake(b.x, b.y + b.radius, 9.5, 0.34, 640);
          }
          return;
        }

        // Rolling horizontal movement
        b.x += b.vx * dt * 60;
        b.rotation += (b.vx / b.radius) * dt * 25;

        // In World 4 and World 5: Boulders realistically fall into gaps between floating lands!
        if (isWorld4Or5) {
          // Check if there is any supporting solid platform directly beneath the boulder
          const supportingPlatform = this.level.platforms.find(p => 
            b.x >= p.x - 2 && 
            b.x <= p.x + p.width + 2 &&
            b.y + b.radius >= p.y - 8 &&
            b.y + b.radius <= p.y + 18
          );

          if (!supportingPlatform) {
            // Gap detected! Boulder plunges downward into the gap
            b.vy = (b.vy || 0) + 980 * dt;
            b.y += b.vy * dt;
          } else if ((b.vy || 0) > 0) {
            // Landed on a lower platform after falling through a gap
            const impactSpeed = b.vy || 0;
            b.y = supportingPlatform.y - b.radius;
            b.vy = 0;
            this.addDustPuff(b.x, b.y + b.radius, 3);
            if (impactSpeed > 120) {
              this.triggerProximityShake(b.x, b.y + b.radius, 6.5, 0.24, 540);
            }
          } else {
            // Securely rolling along the surface
            b.y = supportingPlatform.y - b.radius;
            b.vy = 0;
          }

          // When boulder falls off screen / into the abyss
          if (b.y > this.level.worldHeight + 80 || b.y > 660 || b.x < -80 || b.x > this.level.worldWidth + 80) {
            b.x = b.startX;
            b.y = b.hasTrapDropper ? (b.trapDropperY || b.startY - 190) : b.startY;
            b.vy = 0;
            b.isRolling = false;
            b.isFalling = false;
            b.triggered = false;
            b.respawnTimer = 2.4;
            return;
          }
        }

        // Collision with player
        const dist = Math.hypot(
          this.player.x + this.player.width / 2 - b.x,
          this.player.y + this.player.height / 2 - b.y
        );
        if (dist < b.radius + this.player.width / 2 - 4) {
          this.takeDamage(1, b.vx > 0 ? 1 : -1, 'boulder', 'squashed');
        }

        // Boulder loop / respawn when rolling out of level bounds
        if (b.x < -80 || b.x > this.level.worldWidth + 80) {
          b.x = b.startX;
          b.y = b.hasTrapDropper ? (b.trapDropperY || b.startY - 190) : b.startY;
          b.vy = 0;
          b.isRolling = false;
          b.isFalling = false;
          b.triggered = false;
          b.respawnTimer = 2.0;
        }
      });
    }

    // 3. Thunderclouds & Lightning
    if (this.level.thunderclouds) {
      this.level.thunderclouds.forEach(th => {
        th.timer += dt;

        if (th.state === 'idle' && th.timer >= th.cooldownDuration) {
          th.state = 'warning';
          th.timer = 0;
        } else if (th.state === 'warning' && th.timer >= th.warningDuration) {
          th.state = 'striking';
          th.timer = 0;
          audio.playLightning();
          this.triggerProximityShake(th.targetX, th.targetY, 9.0, 0.32, 620);
        } else if (th.state === 'striking') {
          // Active lightning column check throughout strike duration (invulnerableTimer prevents double hits)
          const strikeRadius = Math.max(28, Math.round(th.width * 0.45));
          if (
            this.player.invulnerableTimer <= 0 &&
            Math.abs((this.player.x + this.player.width / 2) - th.targetX) < strikeRadius &&
            this.player.y + this.player.height >= th.y + 20 &&
            this.player.y <= th.targetY + 12
          ) {
            this.takeDamage(2, 0, 'thunder', 'electrocuted');
            this.callbacks.onActionStat?.('lightningStrikes');
            this.addFloatingText('⚡ BZZZT! ZAP! ⚡', this.player.x + this.player.width / 2, this.player.y - 24, '#fef08a');
          }
          if (th.timer >= th.strikeDuration) {
            th.state = 'cooldown';
            th.timer = 0;
          }
        } else if (th.state === 'cooldown' && th.timer >= 1.5) {
          th.state = 'idle';
          th.timer = 0;
        }
      });
    }

    // 4. Spikes Obstacles
    if (this.level.spikes) {
      this.level.spikes.forEach(s => {
        if (
          this.player.x < s.x + s.width - 4 &&
          this.player.x + this.player.width > s.x + 4 &&
          this.player.y + this.player.height >= s.y + 4 &&
          this.player.y < s.y + s.height
        ) {
          this.takeDamage(1, this.player.facing === 'right' ? -1 : 1, 'spikes', 'spiked');
        }
      });
    }

    // Prickly Desert Cactuses (World 7): needle prick damage, bounce knockback & cactus spine burst when getting close!
    if (this.level.cacti && !this.shieldSnatchCutscene?.active) {
      this.level.cacti.forEach(c => {
        if (c.hitCooldown && c.hitCooldown > 0) {
          c.hitCooldown = Math.max(0, c.hitCooldown - dt);
        }
        // Slightly expanded horizontal prick zone so getting close to the outer spines pricks you
        const padX = 6;
        const padTop = 2;
        const cLeft = c.x - padX;
        const cRight = c.x + c.width + padX;
        const cTop = c.y - c.height - padTop;
        const cBottom = c.y;

        if (
          this.player.x + this.player.width > cLeft &&
          this.player.x < cRight &&
          this.player.y + this.player.height > cTop &&
          this.player.y < cBottom
        ) {
          const cactusCenterX = c.x + c.width / 2;
          const playerCenterX = this.player.x + this.player.width / 2;
          this.reportEncounter('desert_cactus');

          if ((!c.hitCooldown || c.hitCooldown <= 0) && this.player.invulnerableTimer <= 0) {
            c.hitCooldown = 0.85;
            const knockDir = playerCenterX < cactusCenterX ? -1 : 1;

            audio.playCactusPrick();
            this.takeDamage(1, knockDir, 'cactus', 'pricked');
            this.addFloatingText('OUCH! PRICK!', playerCenterX, this.player.y - 16, '#bef264');

            // Sharp needle & cactus spine burst radiating outward
            for (let i = 0; i < 12; i++) {
              const angle = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
              const speed = 65 + Math.random() * 95;
              this.particles.push({
                x: cactusCenterX + (Math.random() - 0.5) * (c.width * 0.7),
                y: cTop + Math.random() * (c.height * 0.75),
                vx: Math.cos(angle) * speed + knockDir * 40,
                vy: Math.sin(angle) * speed - 25,
                size: i % 2 === 0 ? 2.6 : 1.9,
                color: i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#ffffff' : '#4ade80',
                life: 0.38 + Math.random() * 0.18,
                maxLife: 0.56,
                gravity: 160,
              });
            }
          }
        }
      });
    }
  }

  private updateEnemies(dt: number) {
    if (!this.level.enemies) return;

    this.level.enemies.forEach(enemy => {
      if (enemy.state === 'defeated') {
        if (enemy.deathTimer && enemy.deathTimer > 0) {
          enemy.deathTimer = Math.max(0, enemy.deathTimer - dt);
          enemy.x += enemy.vx * dt * 28;
          enemy.vy += 420 * dt;
          enemy.y += enemy.vy * dt * 0.25;
        }
        return;
      }

      if (enemy.hurtTimer > 0) enemy.hurtTimer -= dt;
      enemy.animTimer += dt;

      const playerCenter = this.player.x + this.player.width / 2;
      const enemyCenter = enemy.x + enemy.width / 2;
      const distToPlayer = Math.abs(playerCenter - enemyCenter);

      // Detection & State AI
      const diff = this.saveData.difficulty || 'normal';
      const speedMult = diff === 'easy' ? 0.75 : (diff === 'hard' ? 1.25 : 1.0);

      if (enemy.hurtTimer > 0) {
        // Settle knockback smoothly instead of gliding forever
        enemy.vx *= 0.88;
      } else if (distToPlayer < enemy.detectionRadius && Math.abs(this.player.y - enemy.y) < 80) {
        if (enemy.state !== 'chase') {
          if (enemy.type === 'wolf') audio.playWolfHowl();
          else if (enemy.type === 'fox') audio.playFoxBark();
          else if (enemy.type === 'bear') audio.playBearRoar();
          else if (enemy.type === 'snake') audio.playSnakeHiss();
        }
        // Chase player
        enemy.state = 'chase';
        enemy.facing = playerCenter > enemyCenter ? 'right' : 'left';
        enemy.vx = (enemy.facing === 'right' ? enemy.speed * 1.5 : -enemy.speed * 1.5) * speedMult;
      } else {
        enemy.state = 'patrol';
        if (enemy.x <= enemy.patrolLeft) {
          enemy.facing = 'right';
        } else if (enemy.x + enemy.width >= enemy.patrolRight) {
          enemy.facing = 'left';
        }
        // Always restore clean directional patrol velocity (prevents moonwalking or runaway knockback speed)
        enemy.vx = (enemy.facing === 'right' ? enemy.speed : -enemy.speed) * speedMult;
      }

      const prevEnemyX = enemy.x;
      enemy.x += enemy.vx * dt * 50;

      // Platform edge turn-around
      if (enemy.x < enemy.patrolLeft) enemy.x = enemy.patrolLeft;
      if (enemy.x + enemy.width > enemy.patrolRight) enemy.x = enemy.patrolRight - enemy.width;

      // Proximity-attenuated enemy footsteps & snake slithering sounds
      const enemyMoved = Math.abs(enemy.x - prevEnemyX) > 0.18;
      if (enemyMoved && enemy.hurtTimer <= 0) {
        const dist2D = Math.hypot(
          playerCenter - (enemy.x + enemy.width / 2),
          (this.player.y + this.player.height / 2) - (enemy.y + enemy.height / 2)
        );
        if (dist2D < 460) {
          const prevT = this.enemyStepTimers.get(enemy.id) ?? 0.2;
          const nextT = prevT + dt;
          const cadence =
            enemy.type === 'snake'
              ? (enemy.state === 'chase' ? 0.42 : 0.62)
              : enemy.type === 'fox'
                ? (enemy.state === 'chase' ? 0.19 : 0.28)
                : enemy.type === 'bear'
                  ? (enemy.state === 'chase' ? 0.36 : 0.54)
                  : (enemy.state === 'chase' ? 0.24 : 0.36);
          if (nextT >= cadence) {
            this.enemyStepTimers.set(enemy.id, 0);
            const vol = Math.max(0.1, (1 - dist2D / 460) * 0.92);
            const surface = this.getSurfaceAt(enemy.x + enemy.width / 2, enemy.y + enemy.height + 2);
            audio.playEnemyStep(enemy.type, vol, surface);
          } else {
            this.enemyStepTimers.set(enemy.id, nextT);
          }
        }
      }

      // Collision with Player
      if (
        this.player.x < enemy.x + enemy.width &&
        this.player.x + this.player.width > enemy.x &&
        this.player.y < enemy.y + enemy.height &&
        this.player.y + this.player.height > enemy.y
      ) {
        // Jump Stomp from above!
        const stompMargin = enemy.type === 'snake' ? 10 : 14;
        if (this.player.vy > 0 && this.player.y + this.player.height < enemy.y + stompMargin) {
          this.player.vy = -380; // bounce up
          this.damageEnemy(enemy, 1);
        } else if (this.player.invulnerableTimer <= 0) {
          if (enemy.type === 'snake') {
            this.reportEncounter('snake');
            const dir = enemy.facing === 'right' ? 1 : -1;
            if (this.player.isBlocking) {
              audio.playShieldBlock();
              this.player.invulnerableTimer = 0.6;
              this.player.knockbackTimer = 0.14;
              this.player.vx = dir * 160;
              this.addFloatingText('BLOCKED FANGS!', this.player.x + this.player.width / 2, this.player.y - 18, '#38bdf8');
            } else {
              audio.playSnakeHiss();
              const alreadyPoisoned = (this.player.poisonTimer ?? 0) > 0;
              if (alreadyPoisoned) {
                this.takeDamage(0.5, dir, 'snake', 'poisoned');
                if (this.player.health > 0) this.inflictPoison();
              } else {
                this.tookDamageThisLevel = true;
                this.player.invulnerableTimer = 1.0;
                this.player.knockbackTimer = 0.2;
                this.player.vx = dir * 190;
                this.player.vy = -220;
                this.player.hurtEffect = 'poisoned';
                this.player.hurtEffectDuration = 0.78;
                this.player.hurtEffectTimer = 0.78;
                audio.playHurt();
                this.inflictPoison();
              }
            }
          } else {
            if (enemy.type === 'wolf') audio.playWolfBite();
            else if (enemy.type === 'bear') audio.playBearSlam();
            const enemyCause: DeathCause =
              enemy.type === 'wolf' ? 'wolf'
              : enemy.type === 'fox' ? 'fox'
              : enemy.type === 'bear' ? 'bear'
              : 'generic';
            this.takeDamage(enemy.damage, enemy.facing === 'right' ? 1 : -1, enemyCause, 'mauled');
          }
        }
      }
    });
  }

  private getSurfaceAt(x: number, feetY: number): 'grass' | 'wood' | 'snow' | 'stone' | 'jungle' | 'desert' | 'coast' | 'swamp' {
    const plat = this.level.platforms.find(
      pl => x >= pl.x - 4 && x <= pl.x + pl.width + 4 && Math.abs(pl.y - feetY) <= 18
    );
    if (this.level.theme === 'storm' || this.level.theme === 'snowy') {
      return plat && (plat.type === 'wood' || plat.type === 'bridge' || plat.type === 'fence') ? 'wood' : 'snow';
    }
    if (this.level.theme === 'desert') {
      return plat && (plat.type === 'wood' || plat.type === 'bridge') ? 'wood' : 'desert';
    }
    if (this.level.theme === 'coast') {
      return plat && (plat.type === 'wood' || plat.type === 'bridge') ? 'wood' : 'coast';
    }
    if (this.level.theme === 'swamp') {
      return plat && (plat.type === 'wood' || plat.type === 'bridge') ? 'wood' : 'swamp';
    }
    if (this.level.theme === 'wasteland') {
      return 'stone';
    }
    if (this.level.theme === 'roostria') {
      return plat && (plat.type === 'wood' || plat.type === 'bridge') ? 'wood' : 'grass';
    }
    if (plat) {
      if (plat.type === 'wood' || plat.type === 'bridge' || plat.type === 'fence') return 'wood';
      if (plat.type === 'stone' || plat.type === 'ruins') return 'stone';
      if (plat.type === 'grass') return this.level.theme === 'jungle' ? 'jungle' : 'grass';
    }
    return this.level.theme === 'jungle' ? 'jungle' : 'grass';
  }

  // --- World 7: The Desert Lands (Shield-Snatch Cutscene, Swooping Falcons & Sand Cat Wildlife) ---

  private updateDesertShieldSnatch(dt: number) {
    const cs = this.shieldSnatchCutscene;
    if (!cs || !cs.active) return;

    cs.timer += dt;
    const p = this.player;
    const targetX = p.x + p.width / 2;
    const targetY = p.y + p.height * 0.35;

    if (cs.phase === 'approach') {
      const progress = Math.min(1, cs.timer / 1.15);
      const startX = this.level.spawnPoint.x + 560;
      const startY = 72;
      cs.falconX = startX + (targetX - startX) * progress;
      cs.falconY = startY + (targetY - startY) * (progress * progress);
      cs.falconFacing = 'left';
      if (progress >= 0.45 && cs.timer - dt < 0.52) {
        audio.playFalconScreech();
      }
      if (progress >= 1) {
        cs.phase = 'snatch';
        cs.timer = 0;
        cs.carryingShield = true;
        cs.carryingSword = true;
        this.hasShield = false;
        this.player.hasShield = false;
        this.player.isBlocking = false;
        this.player.shieldSnatched = true;
        this.swordType = 'none';
        this.saveData.sword = 'none';
        this.saveData.hasShield = false;
        audio.playFalconScreech();
        this.triggerScreenShake(7.5, 0.32);
        cs.speechText = '';
        this.callbacks.onSaveDataUpdate?.({ sword: 'none', hasShield: false });
        this.callbacks.onStatsUpdate(
          this.player.health,
          this.coinsEarnedThisLevel,
          this.player.stage,
          this.armorType,
          'none',
          false
        );
        for (let i = 0; i < 16; i++) {
          this.particles.push({
            x: targetX,
            y: targetY,
            vx: (Math.random() - 0.5) * 200,
            vy: -60 - Math.random() * 110,
            size: 3.5,
            color: i % 2 === 0 ? '#38bdf8' : '#fde047',
            life: 0.6,
            maxLife: 0.6,
            gravity: 220,
          });
        }
      }
    } else if (cs.phase === 'snatch') {
      cs.falconX -= 190 * dt;
      cs.falconY -= 125 * dt;
      if (cs.timer >= 0.65) {
        cs.phase = 'escape';
        cs.timer = 0;
      }
    } else if (cs.phase === 'escape') {
      cs.falconX += 270 * dt;
      cs.falconY -= 165 * dt;
      cs.falconFacing = 'right';
      if (cs.timer >= 1.75) {
        cs.phase = 'done';
        cs.active = false;
        cs.completed = true;
      }
    }
  }

  private updateDesertFalcons(dt: number) {
    const falcons = this.level.falcons;
    if (!falcons || falcons.length === 0) return;
    if (this.shieldSnatchCutscene?.active) return;

    const p = this.player;
    const pCenterX = p.x + p.width / 2;
    const diffMult = this.saveData.difficulty === 'easy' ? 0.8 : this.saveData.difficulty === 'hard' ? 1.2 : 1.0;

    // Track snakes already being hunted by another falcon
    const targetedSnakeIds = new Set(
      falcons
        .filter(fl => fl.state === 'hunting_snake' && fl.targetSnakeId)
        .map(fl => fl.targetSnakeId as string)
    );

    const findNearbySnake = (falcon: (typeof falcons)[number]) => {
      let best: Enemy | null = null;
      let bestDist = 390;
      for (const e of (this.level.enemies || [])) {
        if (e.type !== 'snake' || e.state === 'defeated' || targetedSnakeIds.has(e.id)) continue;
        const d = Math.abs((e.x + e.width / 2) - (falcon.x + falcon.width / 2));
        if (d < bestDist) {
          bestDist = d;
          best = e;
        }
      }
      return best;
    };

    const findNearbyPerch = (falcon: (typeof falcons)[number]) => {
      // Pick an elevated desert rock/sandstone platform near homeX to sit perched calmly
      const candidates = this.level.platforms.filter(
        pl => pl.y <= 395 && pl.width >= 60 && Math.abs((pl.x + pl.width / 2) - falcon.homeX) < falcon.patrolRange + 140
      );
      if (candidates.length === 0) return null;
      const picked = candidates[Math.floor(Math.random() * candidates.length)];
      return {
        x: picked.x + picked.width * (0.25 + Math.random() * 0.5) - falcon.width / 2,
        y: picked.y - falcon.height + 6,
      };
    };

    for (const f of falcons) {
      if (f.state === 'defeated') continue;
      f.wingPhase += dt * (f.state === 'swooping' || f.state === 'hunting_snake' ? 14 : f.state === 'perched' ? 2.2 : 7.5);
      if (f.hurtTimer > 0) f.hurtTimer = Math.max(0, f.hurtTimer - dt);

      if (f.state === 'soaring') {
        f.timer -= dt;
        const speed = 78 * diffMult;
        f.x += (f.facing === 'right' ? speed : -speed) * dt;
        f.y = f.homeY + Math.sin(this.time * 2.4 + f.homeX * 0.01) * 14;

        if (f.x > f.homeX + f.patrolRange) f.facing = 'left';
        if (f.x < f.homeX - f.patrolRange) f.facing = 'right';

        const dx = pCenterX - (f.x + f.width / 2);

        if (f.timer <= 0) {
          // 1. Sometimes spot a desert snake below and swoop down to eat it! (Levels 31-35)
          const nearbySnake = findNearbySnake(f);
          if (nearbySnake && Math.random() < 0.52) {
            f.state = 'hunting_snake';
            f.targetSnakeId = nearbySnake.id;
            targetedSnakeIds.add(nearbySnake.id);
            f.timer = 2.6;
            f.facing = (nearbySnake.x + nearbySnake.width / 2) >= (f.x + f.width / 2) ? 'right' : 'left';
            audio.playFalconScreech();
          } else if (Math.abs(dx) < 330 && Math.abs(dx) > 45) {
            // 2. Lock onto player if within horizontal hunting range
            f.state = 'telegraph';
            f.timer = 0.72;
            f.facing = dx >= 0 ? 'right' : 'left';
            f.targetX = pCenterX;
            f.targetY = p.y + p.height;
            f.swoopStartX = f.x;
            f.swoopStartY = f.y;
            // Aim right through standing head-height so crouching cleanly ducks underneath!
            const standingH = p.standingHeight || 42;
            f.swoopLowY = Math.min(440, (p.y + p.height) - standingH * 0.72);
            f.dodgedThisSwoop = false;
            audio.playFalconScreech();
          } else if (Math.random() < 0.42) {
            // 3. Perch & sit calmly on a desert sandstone platform (matching the sitting falcon from the menu!)
            const perch = findNearbyPerch(f);
            if (perch) {
              f.state = 'perched';
              f.perchX = perch.x;
              f.perchY = perch.y;
              f.timer = 3.8 + Math.random() * 2.6;
              f.facing = perch.x >= f.x ? 'right' : 'left';
            } else {
              f.timer = 1.6 + Math.random() * 1.2;
            }
          } else {
            f.timer = 1.4 + Math.random() * 1.2;
          }
        }
      } else if (f.state === 'perched') {
        // Glide smoothly down to the sandstone perch and sit upright with folded wings
        const px = f.perchX ?? f.homeX;
        const py = f.perchY ?? f.homeY;
        const distToPerch = Math.hypot(px - f.x, py - f.y);
        if (distToPerch > 4) {
          f.x += (px - f.x) * Math.min(1, dt * 4.2);
          f.y += (py - f.y) * Math.min(1, dt * 4.2);
        } else {
          f.x = px;
          f.y = py;
          f.timer -= dt;
          // Curious gentle look-around while perched
          if (Math.sin(this.time * 0.7 + f.homeX) > 0.65) {
            f.facing = pCenterX >= f.x ? 'right' : 'left';
          }
          // Opportunistically swoop on a passing snake even from a sitting perch!
          const nearbySnake = findNearbySnake(f);
          if (nearbySnake && f.timer < 2.2 && Math.random() < dt * 0.85) {
            f.state = 'hunting_snake';
            f.targetSnakeId = nearbySnake.id;
            targetedSnakeIds.add(nearbySnake.id);
            f.timer = 2.6;
            f.facing = (nearbySnake.x + nearbySnake.width / 2) >= (f.x + f.width / 2) ? 'right' : 'left';
            audio.playFalconScreech();
          } else if (f.timer <= 0 || Math.abs(pCenterX - (f.x + f.width / 2)) < 115) {
            f.state = 'recovering';
            f.timer = 0;
          }
        }
      } else if (f.state === 'hunting_snake') {
        f.timer -= dt;
        const snake = (this.level.enemies || []).find(e => e.id === f.targetSnakeId && e.state !== 'defeated');
        if (!snake || f.timer <= 0) {
          f.targetSnakeId = undefined;
          f.state = 'recovering';
          f.timer = 0;
        } else {
          const sx = snake.x + snake.width / 2;
          const sy = snake.y + snake.height / 2;
          const fx = f.x + f.width / 2;
          const fy = f.y + f.height / 2;
          const dx = sx - fx;
          const dy = sy - fy;
          const dist = Math.hypot(dx, dy);
          f.facing = dx >= 0 ? 'right' : 'left';
          const diveSpeed = 305 * diffMult;
          if (dist > 1) {
            f.x += (dx / dist) * diveSpeed * dt;
            f.y += (dy / dist) * diveSpeed * dt;
          }
          if (dist <= 30) {
            // Snatched & eaten!
            snake.state = 'defeated';
            snake.health = 0;
            this.recordDefeatedWorldEnemy(snake.id);
            f.targetSnakeId = undefined;
            f.state = 'recovering';
            f.timer = 0;
            audio.playBossBiteCrunch();
            this.addFloatingText('🦅 FALCON ATE SNAKE!', sx, sy - 20, '#facc15');
            for (let sp = 0; sp < 14; sp++) {
              this.particles.push({
                x: sx + (Math.random() - 0.5) * 18,
                y: sy + (Math.random() - 0.5) * 12,
                vx: (Math.random() - 0.5) * 150,
                vy: -40 - Math.random() * 95,
                size: 2.5 + Math.random() * 2.5,
                color: sp % 3 === 0 ? '#22c55e' : sp % 3 === 1 ? '#facc15' : '#d97706',
                life: 0.5,
                maxLife: 0.5,
                gravity: 220,
              });
            }
          }
        }
      } else if (f.state === 'telegraph') {
        f.timer -= dt;
        f.y = f.swoopStartY - Math.sin(f.timer * 18) * 3;
        f.targetX = f.targetX * 0.92 + pCenterX * 0.08;
        if (f.timer <= 0) {
          f.state = 'swooping';
          f.timer = 0;
        }
      } else if (f.state === 'swooping') {
        const swoopDuration = 1.15 / diffMult;
        f.timer += dt;
        const t = Math.min(1, f.timer / swoopDuration);
        const dir = f.facing === 'right' ? 1 : -1;
        const spanX = Math.max(240, Math.abs(f.targetX - f.swoopStartX) * 2.05);
        f.x = f.swoopStartX + dir * spanX * t;
        // Parabolic dive peaking at swoopLowY at t = 0.5
        const dip = Math.sin(t * Math.PI);
        f.y = f.swoopStartY + (f.swoopLowY - f.swoopStartY) * dip;

        // Check snatch hit vs crouch-dodge!
        const fCenterX = f.x + f.width / 2;
        const fBottom = f.y + f.height;
        const horizontalOverlap = Math.abs(fCenterX - pCenterX) < 30;

        if (horizontalOverlap && t > 0.25 && t < 0.78) {
          if (p.isCrouching) {
            if (!f.dodgedThisSwoop) {
              f.dodgedThisSwoop = true;
              this.addFloatingText('✓ CROUCH DODGE!', pCenterX, p.y - 22, '#4ade80');
              this.addDustPuff(pCenterX, p.y + p.height, 6);
            }
          } else if (
            p.invulnerableTimer <= 0 &&
            fBottom > p.y + 4 &&
            f.y < p.y + p.height - 4
          ) {
            this.takeDamage(1.5, dir, 'falcon', 'mauled');
            f.state = 'recovering';
            f.timer = 0;
          }
        }

        if (t >= 1) {
          f.state = 'recovering';
          f.timer = 0;
        }
      } else if (f.state === 'recovering') {
        f.timer += dt;
        f.x += (f.homeX - f.x) * Math.min(1, dt * 1.9);
        f.y += (f.homeY - f.y) * Math.min(1, dt * 2.5);
        if (f.timer >= 1.2) {
          f.state = 'soaring';
          f.timer = 1.6 + Math.random() * 1.0;
        }
      }
    }
  }

  private updateSandCats(dt: number) {
    const cats = this.level.sandCats;
    if (!cats || cats.length === 0) return;

    const bones = this.level.desertBones || [];
    for (const cat of cats) {
      cat.animTimer += dt;
      cat.stateTimer -= dt;

      const bone = bones.find(b => b.id === cat.targetBoneId) || bones[0];

      if (cat.state === 'walk') {
        const spd = cat.isBaby ? 38 : 32;
        cat.x += (cat.facing === 'right' ? spd : -spd) * dt;
        if (cat.x <= cat.patrolLeft) {
          cat.x = cat.patrolLeft;
          cat.facing = 'right';
        } else if (cat.x >= cat.patrolRight) {
          cat.x = cat.patrolRight;
          cat.facing = 'left';
        }
        if (cat.stateTimer <= 0) {
          // Pick cozy sitting rest in the warm sand (like the menu background!) or walk to eat leftover meat on desert bones
          if (bone && Math.abs(cat.x - bone.x) < 95 && Math.random() < 0.45) {
            cat.state = 'eat';
            cat.facing = bone.x >= cat.x ? 'right' : 'left';
            cat.stateTimer = 3.2 + Math.random() * 2.4;
          } else {
            cat.state = 'rest';
            cat.stateTimer = 4.2 + Math.random() * 3.0;
          }
        }
      } else if (cat.state === 'eat') {
        if (bone && Math.abs(cat.x - bone.x) > 18) {
          const dir = bone.x > cat.x ? 1 : -1;
          cat.facing = dir > 0 ? 'right' : 'left';
          cat.x += dir * 36 * dt;
        } else if (Math.random() < 0.06) {
          // Tiny meat crumb sparkle while nibbling desert bones
          this.particles.push({
            x: (bone ? bone.x : cat.x) + (Math.random() - 0.5) * 10,
            y: cat.y - 6,
            vx: (Math.random() - 0.5) * 28,
            vy: -18 - Math.random() * 22,
            size: 2,
            color: '#ef4444',
            life: 0.35,
            maxLife: 0.35,
            gravity: 160,
          });
        }
        if (cat.stateTimer <= 0) {
          cat.state = Math.random() < 0.68 ? 'rest' : 'walk';
          cat.stateTimer = cat.state === 'rest' ? 4.2 + Math.random() * 2.8 : 2.6 + Math.random() * 2.2;
        }
      } else {
        // Sitting / curling peacefully in the warm desert sand
        if (cat.stateTimer <= 0) {
          cat.state = 'walk';
          cat.facing = Math.random() < 0.5 ? 'left' : 'right';
          cat.stateTimer = 2.4 + Math.random() * 2.5;
        }
      }
    }
  }

  // --- World 8: Peckerin Coast (Axe Stump, Tree Chopping/Falling, Raft Build/Push/Sail, Rocks, Sharks & Seagulls) ---

  private updatePeckerinCoast(dt: number) {
    if (this.level.theme !== 'coast' && this.level.theme !== 'swamp') return;
    const p = this.player;
    const pCenterX = p.x + p.width / 2;
    const waterStartX = this.level.waterStartX ?? 840;
    const waterLevelY = this.level.waterLevelY ?? 426;

    // 1. Axe in Tree Stump Pickup
    const stump = this.level.axeStump;
    if (stump && !stump.axeTaken) {
      if (Math.abs(pCenterX - stump.x) < 44 && Math.abs((p.y + p.height) - stump.y) < 42) {
        stump.axeTaken = true;
        p.hasAxe = true;
        p.selectedItem = 'axe';
        if (!this.saveData.hasAxe) {
          this.saveData.hasAxe = true;
          this.callbacks.onSaveDataUpdate?.({ hasAxe: true });
        }
        audio.playChest();
        this.addFloatingText('🪓 AXE EQUIPPED! PRESS X/K TO CHOP TREES!', stump.x, stump.y - 54, '#fde047');
        for (let i = 0; i < 12; i++) {
          this.particles.push({
            x: stump.x,
            y: stump.y - 24,
            vx: (Math.random() - 0.5) * 140,
            vy: -40 - Math.random() * 90,
            size: 3,
            color: i % 2 === 0 ? '#fde047' : '#e2e8f0',
            life: 0.45,
            maxLife: 0.45,
            gravity: 220,
          });
        }
      }
    }

    // 2. Choppable Trees Falling Animation & Wood Log Spawning
    if (this.level.choppableTrees) {
      for (const tree of this.level.choppableTrees) {
        if (tree.shakeTimer > 0) tree.shakeTimer = Math.max(0, tree.shakeTimer - dt);
        if (tree.stumpShakeTimer && tree.stumpShakeTimer > 0) {
          tree.stumpShakeTimer = Math.max(0, tree.stumpShakeTimer - dt);
        }
        if (tree.state === 'falling') {
          tree.fallVel += 5.2 * dt;
          tree.fallAngle += tree.fallDir * tree.fallVel * dt;
          if (Math.abs(tree.fallAngle) >= Math.PI / 2) {
            tree.fallAngle = tree.fallDir * (Math.PI / 2);
            tree.state = 'fallen';
            tree.fallFade = 1;
            this.triggerScreenShake(5.5, 0.24);
            // Burst of coastal leaves & sand dust on timber impact
            const tipX = tree.x + tree.fallDir * (tree.height * 0.72);
            for (let i = 0; i < 16; i++) {
              this.particles.push({
                x: tipX + (Math.random() - 0.5) * 44,
                y: tree.y - 6,
                vx: (Math.random() - 0.5) * 140,
                vy: -55 - Math.random() * 95,
                size: 3.5,
                color: i % 2 === 0 ? '#22c55e' : '#eab308',
                life: 0.55,
                maxLife: 0.55,
                gravity: 280,
              });
            }
            // Spawn collectible wood log right on the beach
            if (!this.level.woodLogs) this.level.woodLogs = [];
            this.level.woodLogs.push({
              id: `log_${tree.id}`,
              x: tree.x + tree.fallDir * 44,
              y: tree.y - 16,
              vx: tree.fallDir * 42,
              vy: -130,
              collected: false,
            });
          }
        } else if (tree.state === 'fallen') {
          if ((tree.fallFade ?? 1) > 0) {
            tree.fallFade = Math.max(0, (tree.fallFade ?? 1) - dt * 0.9);
          }
        }
      }
    }

    // 3. Collectible Wood Logs
    if (this.level.woodLogs) {
      for (const log of this.level.woodLogs) {
        if (log.collected) continue;
        log.vy += 480 * dt;
        log.x += log.vx * dt;
        log.y += log.vy * dt;
        if (log.y >= 446) {
          log.y = 446;
          log.vy = 0;
          log.vx *= 0.7;
        }
        // Keep wood logs on the beach shore
        log.x = Math.max(40, Math.min(waterStartX - 40, log.x));
        if (Math.hypot(pCenterX - log.x, (p.y + p.height / 2) - log.y) < 52) {
          log.collected = true;
          p.woodCount = (p.woodCount || 0) + 1;
          const target = p.woodTarget || this.level.woodTarget || 3;
          audio.playCoin();
          if (p.woodCount >= target) {
            this.addFloatingText(`🪵 WOOD READY (${p.woodCount}/${target})! BUILD RAFT AT SHORE →`, log.x, log.y - 34, '#4ade80');
          } else {
            this.addFloatingText(`🪵 +1 WOOD (${p.woodCount}/${target})`, log.x, log.y - 26, '#fde047');
          }
        }
      }
    }

    // 4. Raft Building, Pushing into Sea & Sailing
    const raft = this.level.raft;
    if (raft) {
      raft.bobPhase += dt * 3.2;
      if (raft.invulnTimer > 0) raft.invulnTimer = Math.max(0, raft.invulnTimer - dt);
      const woodTarget = this.level.woodTarget || 3;
      const raftCenterX = raft.x + raft.width / 2;

      if (raft.state === 'unbuilt') {
        if ((p.woodCount || 0) >= woodTarget && Math.abs(pCenterX - raftCenterX) < 92) {
          raft.state = 'building';
          raft.buildProgress = 0;
          audio.playRaftBuild();
          this.addFloatingText('🔨 BUILDING WOODEN RAFT...', raftCenterX, raft.y - 34, '#fde047');
        }
      } else if (raft.state === 'building') {
        raft.buildProgress = Math.min(1, raft.buildProgress + dt * 1.25);
        if (Math.random() < 0.35) {
          this.particles.push({
            x: raftCenterX + (Math.random() - 0.5) * raft.width,
            y: raft.y + 6,
            vx: (Math.random() - 0.5) * 90,
            vy: -40 - Math.random() * 70,
            size: 3,
            color: Math.random() > 0.5 ? '#d97706' : '#fef08a',
            life: 0.38,
            maxLife: 0.38,
            gravity: 240,
          });
        }
        if (raft.buildProgress >= 1) {
          raft.state = 'built_on_shore';
          audio.playChest();
          const needsPaddle = (this.level.paddleStumpsTarget || 0) > 0 && !p.hasPaddle;
          this.addFloatingText(
            needsPaddle
              ? 'RAFT COMPLETE! CHOP 2 STUMPS FOR YOUR PADDLE!'
              : 'RAFT COMPLETE! PUSH IT RIGHT INTO THE SEA! →',
            raftCenterX,
            raft.y - 40,
            '#4ade80'
          );
        }
      } else if (raft.state === 'built_on_shore' || raft.state === 'pushing') {
        const paddleReady = (this.level.paddleStumpsTarget || 0) <= 0 || Boolean(p.hasPaddle);
        // Player pushes the raft along the sandy beach into the waves (once paddle is crafted!)
        const playerPushing =
          paddleReady &&
          this.input.right &&
          p.x + p.width >= raft.x - 16 &&
          p.x <= raft.x + raft.width * 0.6 &&
          Math.abs((p.y + p.height) - 460) < 28;

        if (playerPushing) {
          raft.state = 'pushing';
          raft.x += 92 * dt;
          p.x = raft.x - p.width + 6;
          raft.pushProgress = Math.min(1, (raft.x - 695) / Math.max(1, (waterStartX + 26) - 695));
          p.raftPushProgress = raft.pushProgress;

          if (Math.random() < 0.35) {
            this.particles.push({
              x: raft.x + raft.width,
              y: 458,
              vx: 30 + Math.random() * 45,
              vy: -25 - Math.random() * 45,
              size: 3,
              color: raft.x > waterStartX - 30 ? '#bae6fd' : '#fde68a',
              life: 0.35,
              maxLife: 0.35,
              gravity: 220,
            });
          }

          if (raft.x >= waterStartX + 24) {
            raft.state = 'sailing';
            // Start smoothly from beach launch elevation into the wide ocean!
            raft.laneOffsetY = Math.max(-125, Math.min(118, 438 - waterLevelY));
            raft.y = waterLevelY + raft.laneOffsetY;
            p.onRaft = true;
            p.facing = 'right';
            audio.playSharkLunge();
            this.triggerScreenShake(4, 0.2);
            this.addFloatingText('🚣 ALL ABOARD! ROW & STEER ▲▼ FREELY!', raft.x + 50, raft.y - 54, '#38bdf8');
            for (let i = 0; i < 18; i++) {
              this.particles.push({
                x: raft.x + Math.random() * raft.width,
                y: raft.y + 10,
                vx: (Math.random() - 0.5) * 140,
                vy: -55 - Math.random() * 95,
                size: 3.5,
                color: i % 2 === 0 ? '#ffffff' : '#38bdf8',
                life: 0.55,
                maxLife: 0.55,
                gravity: 260,
              });
            }
          }
        } else {
          raft.state = 'built_on_shore';
        }
      } else if (raft.state === 'sailing') {
        // Horizontal sailing speed (gentle forward breeze + active paddle rowing!)
        const targetVx = this.input.right ? 235 : this.input.left ? 56 : 145;
        raft.vx += (targetVx - raft.vx) * Math.min(1, dt * 6);
        raft.x += raft.vx * dt;

        // Spacious vertical wave-lane steering across the entire tall ocean (Up/Space steers up, Down/S steers down!)
        const steerDir = (this.input.jump ? -1 : 0) + (this.input.down ? 1 : 0);
        const targetVy = steerDir * 195;
        raft.vy += (targetVy - raft.vy) * Math.min(1, dt * 10);
        raft.laneOffsetY = Math.max(-125, Math.min(118, raft.laneOffsetY + raft.vy * dt));
        raft.y = waterLevelY + raft.laneOffsetY + Math.sin(raft.bobPhase) * 3.5;

        // Keep hero perched cleanly on the raft deck & animate continuous paddle rowing strokes
        p.x = raft.x + raft.width * 0.36;
        p.y = raft.y - p.height + 6;
        p.vx = raft.vx;
        p.vy = 0;
        p.facing = this.input.left ? 'left' : 'right';

        if (p.hasPaddle) {
          const prevPhase = p.paddleStrokePhase || 0;
          const strokeRate = this.input.right ? 8.4 : this.input.left ? -4.2 : steerDir !== 0 ? 6.8 : 4.8;
          const nextPhase = prevPhase + dt * strokeRate;
          p.paddleStrokePhase = nextPhase;

          // Emit crisp ocean droplets whenever the paddle blade dips cleanly into the water
          if (Math.sin(prevPhase) <= 0.65 && Math.sin(nextPhase) > 0.65) {
            for (let i = 0; i < 4; i++) {
              this.particles.push({
                x: raft.x + raft.width * 0.44 + (Math.random() - 0.5) * 10,
                y: raft.y + raft.height - 2,
                vx: -55 - Math.random() * 45,
                vy: -22 - Math.random() * 38,
                size: 2.5 + Math.random() * 1.5,
                color: i % 2 === 0 ? '#ffffff' : '#bae6fd',
                life: 0.34,
                maxLife: 0.34,
                gravity: 210,
              });
            }
          }
        }

        // Sea foam wake behind raft
        if (Math.random() < 0.38) {
          this.particles.push({
            x: raft.x + 4,
            y: raft.y + raft.height - 4,
            vx: -40 - Math.random() * 30,
            vy: (Math.random() - 0.5) * 16,
            size: 3,
            color: '#e0f2fe',
            life: 0.4,
            maxLife: 0.4,
          });
        }

        // World 9 (The Swamp Lands): Crashing into the sides or front of any mangrove mudbank island wrecks the raft instantly!
        if (this.level.theme === 'swamp' && this.level.swampIslands && this.level.swampIslands.length > 0) {
          const raftLeft = raft.x + 14;
          const raftRight = raft.x + raft.width - 14;
          const raftTop = raft.y + 3;
          for (const isl of this.level.swampIslands) {
            const islLeft = isl.x + 12;
            const islRight = isl.x + isl.width - 12;
            const islBottom = isl.y + isl.height - 4;
            if (raftRight > islLeft && raftLeft < islRight && raftTop < islBottom) {
              this.handleRaftMangroveCrash(raft, waterLevelY, isl);
              return;
            }
          }
        }

        // Check Sea Rock collisions (rocks crumble away on impact & damage the raft!)
        if (this.level.seaRocks) {
          for (const rock of this.level.seaRocks) {
            if (rock.destroyed) continue;
            if (rock.hitCooldown > 0) rock.hitCooldown = Math.max(0, rock.hitCooldown - dt);
            rock.foamPhase += dt * 3;
            const rockY = waterLevelY + rock.laneY;

            // Advance active crumble animation until rock vanishes cleanly into the sea
            if (rock.crumbling) {
              rock.crumbleProgress = Math.min(1, (rock.crumbleProgress ?? 0) + dt * 1.9);
              if (Math.random() < 0.45) {
                this.particles.push({
                  x: rock.x + Math.random() * rock.width,
                  y: rockY + Math.random() * rock.height * 0.8,
                  vx: (Math.random() - 0.5) * 90,
                  vy: -25 - Math.random() * 55,
                  size: 2.5 + Math.random() * 3,
                  color: Math.random() > 0.35 ? '#475569' : '#e0f2fe',
                  life: 0.38,
                  maxLife: 0.38,
                  gravity: 260,
                });
              }
              if (rock.crumbleProgress >= 1) {
                rock.destroyed = true;
                rock.crumbling = false;
              }
              continue;
            }

            // Accurate hitbox aligned with rendered rock bounds (rock.x is left edge, rock.y is top edge)
            const overlapX = raft.x + raft.width - 12 > rock.x + 4 && raft.x + 12 < rock.x + rock.width - 4;
            const overlapY = Math.abs((raft.y + raft.height * 0.5) - (rockY + rock.height * 0.55)) < 24;

            if (overlapX && overlapY) {
              // Check if this rock holds a treasure chest that has NOT been scavenged yet
              const rockChest = rock.hasChest && this.level.chests
                ? this.level.chests.find(
                    ch => ch.isRockChest && (ch.rockId === rock.id || Math.abs(ch.x - rock.x) < 60)
                  )
                : undefined;

              if (rockChest && !rockChest.opened) {
                // Chest rock stays solid and does NOT break until the chest is scavenged!
                if (rock.hitCooldown <= 0) {
                  rock.hitCooldown = 0.9;
                  audio.playRockCrunch();
                  this.triggerScreenShake(4.2, 0.16);

                  // Small splash & stone spark without breaking the rock
                  const rockCenterX = rock.x + rock.width * 0.5;
                  const rockCenterY = rockY + rock.height * 0.45;
                  for (let i = 0; i < 8; i++) {
                    this.particles.push({
                      x: rockCenterX + (Math.random() - 0.5) * rock.width * 0.6,
                      y: rockCenterY,
                      vx: (Math.random() - 0.5) * 120,
                      vy: -45 - Math.random() * 60,
                      size: 2.8,
                      color: i % 2 === 0 ? '#e0f2fe' : '#94a3b8',
                      life: 0.36,
                      maxLife: 0.36,
                      gravity: 220,
                    });
                  }

                  if (raft.invulnTimer <= 0) {
                    if (this.armorType === 'coral' && Math.random() < 0.5) {
                      raft.invulnTimer = 0.9;
                      audio.playShieldBlock();
                    } else {
                      raft.health = Math.max(0, raft.health - 1);
                      raft.invulnTimer = 1.25;
                      if (raft.health <= 0) {
                        this.handleRaftBreakDrown(raft, waterLevelY);
                      }
                    }
                  }
                }
                continue;
              }

              // If a coastal crab was perched on this rock, knock it into the ocean to live by the kelp & starfish!
              if (rock.hasCrab) {
                if (!this.level.seafloorCrabs) this.level.seafloorCrabs = [];
                const launchDir = Math.random() > 0.5 ? 1 : -1;
                this.level.seafloorCrabs.push({
                  id: `seafloor_crab_${rock.id}`,
                  x: rock.x + rock.width * 0.48,
                  y: rockY - 2,
                  vx: launchDir * (38 + Math.random() * 24),
                  vy: -95,
                  state: 'falling',
                  floorY: 527 + Math.random() * 6,
                  patrolMinX: Math.max(waterStartX + 24, rock.x - 60),
                  patrolMaxX: Math.min(this.level.worldWidth - 36, rock.x + rock.width + 60),
                  dir: launchDir > 0 ? 1 : -1,
                  animPhase: rock.foamPhase,
                  variant: rock.crabVariant ?? 0,
                  spinAngle: 0,
                });
              }

              // Shatter & crumble the rock away on raft contact
              rock.crumbling = true;
              rock.crumbleProgress = 0;
              rock.hasCrab = false;
              rock.hitCooldown = 1.4;
              audio.playRockCrunch();
              this.triggerScreenShake(7.0, 0.25);

              // Shattering stone rubble & ocean spray burst
              const rockCenterX = rock.x + rock.width * 0.5;
              const rockCenterY = rockY + rock.height * 0.45;
              for (let i = 0; i < 18; i++) {
                const isFoam = i >= 12;
                this.particles.push({
                  x: rockCenterX + (Math.random() - 0.5) * rock.width * 0.7,
                  y: rockCenterY + (Math.random() - 0.5) * rock.height * 0.6,
                  vx: (Math.random() - 0.5) * (isFoam ? 150 : 190),
                  vy: -70 - Math.random() * (isFoam ? 85 : 130),
                  size: isFoam ? 3 + Math.random() * 2.5 : 3.5 + Math.random() * 4,
                  color: isFoam ? '#e0f2fe' : (i % 3 === 0 ? '#1e293b' : i % 3 === 1 ? '#475569' : '#94a3b8'),
                  life: 0.48 + Math.random() * 0.22,
                  maxLife: 0.7,
                  gravity: isFoam ? 180 : 340,
                });
              }

              if (raft.invulnTimer <= 0) {
                if (this.armorType === 'coral' && Math.random() < 0.5) {
                  raft.invulnTimer = 0.9;
                  audio.playShieldBlock();
                  for (let i = 0; i < 10; i++) {
                    this.particles.push({
                      x: raft.x + raft.width * 0.7,
                      y: raft.y + 8,
                      vx: (Math.random() - 0.5) * 140,
                      vy: -50 - Math.random() * 80,
                      size: 3.5,
                      color: i % 2 === 0 ? '#fb7185' : '#2dd4bf',
                      life: 0.45,
                      maxLife: 0.45,
                      gravity: 120,
                    });
                  }
                  continue;
                }
                raft.health = Math.max(0, raft.health - 1);
                raft.invulnTimer = 1.25;

                // Wood splinter burst
                for (let i = 0; i < 12; i++) {
                  this.particles.push({
                    x: raft.x + raft.width * 0.7,
                    y: raft.y + 8,
                    vx: (Math.random() - 0.5) * 165,
                    vy: -55 - Math.random() * 95,
                    size: 3.2,
                    color: i % 2 === 0 ? '#92400e' : '#fcd34d',
                    life: 0.52,
                    maxLife: 0.52,
                    gravity: 280,
                  });
                }

                if (raft.health <= 0) {
                  this.handleRaftBreakDrown(raft, waterLevelY);
                }
              }
            }
          }
        }

        // Keep paddling right across the open water until reaching the end of the stage!
        if (raft.x + raft.width * 0.65 >= this.level.exitPoint.x - 20) {
          this.handleLevelClear();
          return;
        }
      }
    }

    // 4b. Fallen Rock Crabs tumbling into the ocean & scuttling on the seafloor beside the kelp & starfish!
    if (this.level.seafloorCrabs && this.level.seafloorCrabs.length > 0) {
      for (const crab of this.level.seafloorCrabs) {
        if (crab.state === 'falling') {
          crab.vy = Math.min(130, crab.vy + 235 * dt);
          crab.vx *= Math.max(0, 1 - 1.7 * dt);
          crab.x = Math.max(waterStartX + 20, Math.min(this.level.worldWidth - 30, crab.x + crab.vx * dt));
          crab.y += crab.vy * dt;
          crab.spinAngle += dt * (crab.vx >= 0 ? 4.4 : -4.4);
          if (Math.random() < 0.28) {
            this.particles.push({
              x: crab.x + (Math.random() - 0.5) * 8,
              y: crab.y - 4,
              vx: (Math.random() - 0.5) * 14,
              vy: -32 - Math.random() * 26,
              size: 2 + Math.random() * 1.5,
              color: '#e0f2fe',
              life: 0.45,
              maxLife: 0.45,
            });
          }
          if (crab.y >= crab.floorY) {
            crab.y = crab.floorY;
            crab.vx = 0;
            crab.vy = 0;
            crab.spinAngle = 0;
            crab.state = 'scuttling';
            crab.patrolMinX = Math.max(waterStartX + 24, crab.x - 58);
            crab.patrolMaxX = Math.min(this.level.worldWidth - 34, crab.x + 58);
            for (let i = 0; i < 6; i++) {
              this.particles.push({
                x: crab.x + (Math.random() - 0.5) * 14,
                y: crab.y - 2,
                vx: (Math.random() - 0.5) * 40,
                vy: -20 - Math.random() * 28,
                size: 2.2,
                color: i % 2 === 0 ? '#bae6fd' : '#e0f2fe',
                life: 0.42,
                maxLife: 0.42,
              });
            }
          }
        } else {
          crab.animPhase += dt * 4.5;
          crab.x += crab.dir * 26 * dt;
          if (crab.x <= crab.patrolMinX) {
            crab.x = crab.patrolMinX;
            crab.dir = 1;
          } else if (crab.x >= crab.patrolMaxX) {
            crab.x = crab.patrolMaxX;
            crab.dir = -1;
          }
        }
      }
    }

    // 5. Watching & Lunging Sea Sharks (hunt and eat swimming sea fish & seagulls in Levels 36-40!)
    if (this.level.sharks) {
      const diffMult = this.saveData.difficulty === 'easy' ? 0.8 : this.saveData.difficulty === 'hard' ? 1.2 : 1.0;
      const sharkTargetedFishIds = new Set(
        this.level.sharks
          .filter(s => s.state !== 'defeated' && s.targetFishId)
          .map(s => s.targetFishId as string)
      );
      const sharkTargetedGullIds = new Set(
        this.level.sharks
          .filter(s => s.state !== 'defeated' && s.targetGullId)
          .map(s => s.targetGullId as string)
      );
      for (const shark of this.level.sharks) {
        if (shark.state === 'defeated') continue;
        shark.animTimer += dt;
        if (shark.hurtTimer > 0) shark.hurtTimer = Math.max(0, shark.hurtTimer - dt);
        if (shark.hungerTimer === undefined) shark.hungerTimer = 9 + Math.random() * 7;
        if (shark.hungerTimer > 0 && shark.state === 'stalking') {
          shark.hungerTimer = Math.max(0, shark.hungerTimer - dt);
        }

        const missedCd = Math.max(0, (this.sharkMissedCooldown.get(shark.id) ?? 0) - dt);
        if (missedCd > 0) {
          this.sharkMissedCooldown.set(shark.id, missedCd);
        } else {
          this.sharkMissedCooldown.delete(shark.id);
        }

        const spotPlayerAndAmbush = (wasEatingPrey: boolean): boolean => {
          if (missedCd > 0 || !p.onRaft || !raft || raft.state !== 'sailing') return false;
          const dx = (raft.x + raft.width / 2) - shark.x;
          if (Math.abs(dx) >= 195) return false;
          if (!this.canPredatorTakeTurn(shark.id)) return false;
          this.activePredatorAttackerId = shark.id;
          shark.facing = dx >= 0 ? 'right' : 'left';
          shark.state = 'telegraph';
          shark.targetGullId = undefined;
          shark.targetFishId = undefined;
          this.sharkHitPlayer.delete(shark.id);
          shark.timer = 0.65;
          shark.baseY = Math.max(waterLevelY - 112, Math.min(waterLevelY + 104, raft.y + 18));
          shark.y = shark.baseY;
          if (wasEatingPrey) {
            this.addFloatingText('!', shark.x, shark.y - 28, '#f87171');
          }
          return true;
        };

        if (shark.state === 'stalking') {
          shark.timer -= dt;
          const spd = 72 * diffMult;
          shark.x += (shark.facing === 'right' ? spd : -spd) * dt;
          shark.y = shark.baseY + Math.sin(this.time * 3 + shark.x * 0.02) * 5;
          if (shark.x <= shark.patrolLeft) shark.facing = 'right';
          if (shark.x >= shark.patrolRight) shark.facing = 'left';

          // 1. Watch player on raft — when close, boil water and prepare lunge!
          let startedAttack = false;
          if (shark.timer <= 0) {
            startedAttack = spotPlayerAndAmbush(false);
          }

          // 2. When HUNGRY (hungerTimer <= 0), spot a nearby fish or seagull and begin stalking/chasing it!
          if (!startedAttack && shark.hungerTimer <= 0 && shark.timer <= 0) {
            let bestFish: NonNullable<typeof this.level.seaFish>[number] | null = null;
            let bestFishDist = 260;
            if (this.level.seaFish) {
              for (const f of this.level.seaFish) {
                if (f.caught || sharkTargetedFishIds.has(f.id)) continue;
                const fd = Math.hypot(f.x - shark.x, f.y - shark.y);
                if (fd < bestFishDist && Math.abs(f.y - shark.y) < 135) {
                  bestFishDist = fd;
                  bestFish = f;
                }
              }
            }

            let bestGull: NonNullable<typeof this.level.seagulls>[number] | null = null;
            let bestGullDist = 320;
            if (this.level.seagulls) {
              for (const g of this.level.seagulls) {
                if (g.state === 'eaten' || g.state === 'resting_on_raft' || sharkTargetedGullIds.has(g.id)) continue;
                if (g.y < waterLevelY - 190) continue;
                const gd = Math.abs(g.x - shark.x);
                if (gd < bestGullDist) {
                  bestGullDist = gd;
                  bestGull = g;
                }
              }
            }

            const pickGull = bestGull && (!bestFish || Math.random() < 0.45);
            if (pickGull && bestGull) {
              shark.facing = bestGull.x >= shark.x ? 'right' : 'left';
              shark.state = 'hunting_fish';
              shark.targetFishId = undefined;
              shark.targetGullId = bestGull.id;
              sharkTargetedGullIds.add(bestGull.id);
              shark.timer = 2.8;
            } else if (bestFish) {
              shark.facing = bestFish.x >= shark.x ? 'right' : 'left';
              shark.state = 'hunting_fish';
              shark.targetGullId = undefined;
              shark.targetFishId = bestFish.id;
              sharkTargetedFishIds.add(bestFish.id);
              // Give chase up to ~2.8s (must stalk for at least 0.75s before biting so it's never instant!)
              shark.timer = 2.8;
            }
          }
        } else if (shark.state === 'hunting_fish') {
          shark.timer -= dt;

          // If the shark sees the player while hunting/eating fish or seagulls, it immediately targets the player instead!
          if (spotPlayerAndAmbush(true)) continue;

          const huntedFish = shark.targetFishId
            ? this.level.seaFish?.find(f => f.id === shark.targetFishId && !f.caught)
            : undefined;
          const huntedGull = shark.targetGullId
            ? this.level.seagulls?.find(g => g.id === shark.targetGullId && g.state !== 'eaten' && g.state !== 'resting_on_raft')
            : undefined;

          if ((!huntedFish && !huntedGull) || shark.timer <= 0) {
            shark.targetFishId = undefined;
            shark.targetGullId = undefined;
            shark.state = 'stalking';
            shark.timer = 1.2;
            shark.hungerTimer = 0; // Resume hunting prey soon if target got away
            continue;
          }

          const elapsedChase = 2.8 - shark.timer;
          if (huntedGull) {
            const targetSurfaceY = Math.max(waterLevelY - 110, Math.min(waterLevelY + 20, huntedGull.y + 45));
            const dx = huntedGull.x - shark.x;
            const dy = targetSurfaceY - shark.y;
            const dist = Math.hypot(dx, dy);
            shark.facing = dx >= 0 ? 'right' : 'left';
            const chaseSpeed = 142 * diffMult;
            if (dist > 1) {
              shark.x += (dx / dist) * chaseSpeed * dt;
              shark.y += (dy / dist) * chaseSpeed * dt;
            }
            shark.baseY = Math.max(waterLevelY - 112, Math.min(waterLevelY + 24, shark.y));

            if (elapsedChase >= 0.55 && Math.abs(dx) < 95 && huntedGull.y > waterLevelY - 210) {
              shark.state = 'telegraph';
              shark.timer = 0.52;
              shark.baseY = Math.max(waterLevelY - 96, Math.min(waterLevelY + 20, shark.y));
              shark.y = shark.baseY;
            }
          } else if (huntedFish) {
            // Smoothly swim & stalk after the fish instead of instantly snapping it
            const dx = huntedFish.x - shark.x;
            const dy = huntedFish.y - shark.y;
            const dist = Math.hypot(dx, dy);
            shark.facing = dx >= 0 ? 'right' : 'left';
            const chaseSpeed = 128 * diffMult;
            if (dist > 1) {
              shark.x += (dx / dist) * chaseSpeed * dt;
              shark.y += (dy / dist) * chaseSpeed * dt;
            }
            shark.baseY = Math.max(waterLevelY - 112, Math.min(waterLevelY + 115, shark.y));

            // Once the shark has visibly chased for >= 0.75s and closed inside strike range, coil to lunge!
            if (elapsedChase >= 0.75 && dist < 56) {
              shark.state = 'telegraph';
              shark.timer = 0.52;
              shark.baseY = Math.max(waterLevelY - 112, Math.min(waterLevelY + 115, huntedFish.y));
              shark.y = shark.baseY;
            }
          }
        } else if (shark.state === 'telegraph') {
          shark.timer -= dt;
          const isPreyHunt = Boolean(shark.targetFishId || shark.targetGullId);

          // If player sails into sight mid-windup for a fish or seagull, switch immediately to the player!
          if (isPreyHunt && spotPlayerAndAmbush(true)) continue;

          const huntedFish = shark.targetFishId
            ? this.level.seaFish?.find(f => f.id === shark.targetFishId && !f.caught)
            : undefined;
          const huntedGull = shark.targetGullId
            ? this.level.seagulls?.find(g => g.id === shark.targetGullId && g.state !== 'eaten' && g.state !== 'resting_on_raft')
            : undefined;

          if (huntedFish) {
            shark.facing = huntedFish.x >= shark.x ? 'right' : 'left';
            shark.x += (huntedFish.x - shark.x) * Math.min(1, dt * 3.0);
            shark.y += (huntedFish.y - shark.y) * Math.min(1, dt * 3.4);
            shark.baseY = shark.y;
          } else if (huntedGull) {
            if (huntedGull.y < waterLevelY - 260) {
              shark.targetGullId = undefined;
              shark.state = 'stalking';
              shark.hungerTimer = 0;
              shark.timer = 0.5;
              continue;
            }
            shark.facing = huntedGull.x >= shark.x ? 'right' : 'left';
            shark.x += (huntedGull.x - shark.x) * Math.min(1, dt * 3.2);
            const surfaceY = Math.max(waterLevelY - 96, Math.min(waterLevelY + 24, shark.baseY));
            shark.y += (surfaceY - shark.y) * Math.min(1, dt * 3.2);
            shark.baseY = shark.y;
          } else if (isPreyHunt) {
            // Target prey already gone — resume hunting quickly
            shark.targetFishId = undefined;
            shark.targetGullId = undefined;
            shark.state = 'stalking';
            shark.hungerTimer = 0;
            shark.timer = 0.8;
            continue;
          } else if (raft) {
            // Track raft horizontally slightly while boiling bubbles
            shark.x += ((raft.x + raft.width * 0.65) - shark.x) * Math.min(1, dt * 2.2);
          }
          if (Math.random() < 0.45) {
            this.particles.push({
              x: shark.x + (Math.random() - 0.5) * 32,
              y: shark.y - 6,
              vx: (Math.random() - 0.5) * 30,
              vy: -35 - Math.random() * 45,
              size: 3,
              color: '#e0f2fe',
              life: 0.32,
              maxLife: 0.32,
            });
          }
          if (shark.timer <= 0) {
            shark.state = 'lunging';
            if (shark.targetGullId && huntedGull) {
              const verticalGap = Math.max(60, shark.y - huntedGull.y);
              shark.vy = Math.min(-210, Math.max(-460, -(verticalGap * 2.5 + 120))) * diffMult;
              shark.timer = 0.95;
            } else if (shark.targetFishId) {
              shark.vy = -175 * diffMult;
              shark.timer = 0.75;
            } else {
              this.sharkHitPlayer.delete(shark.id);
              shark.vy = -315 * diffMult;
              shark.timer = 0.92;
            }
            audio.playSharkLunge();
          }
        } else if (shark.state === 'lunging') {
          shark.timer -= dt;
          const isPreyHunt = Boolean(shark.targetFishId || shark.targetGullId);
          const huntedFish = shark.targetFishId
            ? this.level.seaFish?.find(f => f.id === shark.targetFishId && !f.caught)
            : undefined;
          const huntedGull = shark.targetGullId
            ? this.level.seagulls?.find(g => g.id === shark.targetGullId && g.state !== 'eaten')
            : undefined;

          const gravity = shark.targetFishId ? 440 : shark.targetGullId ? 560 : 640;
          shark.vy += gravity * dt;
          shark.y += shark.vy * dt;
          if (huntedFish) {
            const dxFish = huntedFish.x - shark.x;
            shark.facing = dxFish >= 0 ? 'right' : 'left';
            shark.x += Math.max(-175, Math.min(175, dxFish * 4.2)) * dt;
          } else if (huntedGull) {
            const dxGull = huntedGull.x - shark.x;
            shark.facing = dxGull >= 0 ? 'right' : 'left';
            shark.x += Math.max(-195, Math.min(195, dxGull * 4.2)) * dt;
          } else {
            shark.x += (shark.facing === 'right' ? 68 : -68) * dt;
          }

          // When hungry & lunging at its targeted fish, chomp THAT fish cleanly and become full!
          if (shark.targetFishId && huntedFish) {
            const fDist = Math.hypot(huntedFish.x - shark.x, huntedFish.y - shark.y);
            if (fDist < 38) {
              huntedFish.caught = true;
              huntedFish.respawnTimer = 12.0 + Math.random() * 6.0;
              shark.targetFishId = undefined;
              shark.targetGullId = undefined;
              shark.hungerTimer = 15.0 + Math.random() * 10.0; // Satisfied for 15–25s!
              shark.state = 'submerging';
              shark.vy = 110;
              audio.playBossBiteCrunch();
              this.addFloatingText('🦈 CHOMP!', huntedFish.x, huntedFish.y - 16, '#38bdf8');

              const splashAccent =
                huntedFish.species === 'clownfish' ? '#fb923c' :
                huntedFish.species === 'blue_tang' ? '#38bdf8' :
                huntedFish.species === 'red_snapper' ? '#f43f5e' :
                huntedFish.species === 'golden_angelfish' ? '#facc15' :
                '#e2e8f0';
              for (let fp = 0; fp < 14; fp++) {
                this.particles.push({
                  x: huntedFish.x + (Math.random() - 0.5) * 14,
                  y: huntedFish.y + (Math.random() - 0.5) * 12,
                  vx: (Math.random() - 0.5) * 145,
                  vy: -40 - Math.random() * 85,
                  size: fp % 3 === 0 ? 3.5 : 2.5,
                  color: fp % 3 === 0 ? splashAccent : '#e0f2fe',
                  life: 0.5,
                  maxLife: 0.5,
                  gravity: 200,
                });
              }
            }
          } else if (shark.targetGullId && huntedGull) {
            const gDist = Math.hypot(huntedGull.x - shark.x, huntedGull.y - shark.y);
            if (gDist < 52) {
              huntedGull.state = 'eaten';
              huntedGull.respawnTimer = 10.0 + Math.random() * 5.0;
              shark.targetFishId = undefined;
              shark.targetGullId = undefined;
              shark.hungerTimer = 12.0 + Math.random() * 8.0; // Satisfied for 12–20s!
              shark.state = 'submerging';
              shark.vy = 120;
              audio.playBossBiteCrunch();
              audio.playSeagullCall();
              this.addFloatingText('🦈 CHOMP!', huntedGull.x, huntedGull.y - 18, '#f8fafc');
              for (let gp = 0; gp < 14; gp++) {
                this.particles.push({
                  x: huntedGull.x + (Math.random() - 0.5) * 16,
                  y: huntedGull.y + (Math.random() - 0.5) * 12,
                  vx: (Math.random() - 0.5) * 155,
                  vy: -45 - Math.random() * 90,
                  size: gp % 3 === 0 ? 3.8 : 2.6,
                  color: gp % 3 === 0 ? '#f8fafc' : gp % 2 === 0 ? '#bae6fd' : '#fb923c',
                  life: 0.55,
                  maxLife: 0.55,
                  gravity: 165,
                });
              }
            }
          }

          // Check bite against player on raft!
          const dist = Math.hypot((p.x + p.width / 2) - shark.x, (p.y + p.height / 2) - shark.y);
          const biteRadius = isPreyHunt ? 28 : 40;
          const canDealTurnDamage = !this.activePredatorAttackerId || this.activePredatorAttackerId === shark.id;
          if (dist < biteRadius && p.invulnerableTimer <= 0 && canDealTurnDamage) {
            this.sharkHitPlayer.add(shark.id);
            this.sharkMissedCooldown.delete(shark.id);
            this.takeDamage(3, 0, 'shark', 'mauled');
            this.releasePredatorTurn(shark.id, true);
            shark.targetGullId = undefined;
            shark.targetFishId = undefined;
            shark.state = 'submerging';
            shark.vy = 140;
          }

          if (shark.y >= shark.baseY + 24 && shark.vy > 0) {
            const hitPlayer = this.sharkHitPlayer.has(shark.id);
            // If it failed to catch the player, go right back to eating fish and seagulls!
            if (!isPreyHunt && !hitPlayer) {
              shark.hungerTimer = 0;
              this.sharkMissedCooldown.set(shark.id, 3.0);
              this.releasePredatorTurn(shark.id, false);
            } else if (isPreyHunt) {
              // Missed the fish or seagull — stay hungry and try again right away
              shark.hungerTimer = 0;
              if (this.activePredatorAttackerId === shark.id) {
                this.releasePredatorTurn(shark.id, false);
              }
            }
            this.sharkHitPlayer.delete(shark.id);
            shark.targetGullId = undefined;
            shark.targetFishId = undefined;
            shark.state = 'submerging';
          }
        } else if (shark.state === 'submerging') {
          shark.y += (waterLevelY + 22 - shark.y) * Math.min(1, dt * 4);
          if (Math.abs(shark.y - (waterLevelY + 22)) < 6) {
            shark.state = 'stalking';
            shark.targetGullId = undefined;
            shark.targetFishId = undefined;
            shark.timer = (shark.hungerTimer ?? 1) <= 0 ? 0.2 : 2.0 + Math.random() * 1.2;
          }
        }
      }
    }

    // 5b. Vibrant Swimming Sea Fish (multiple real-life species cruising the ocean & replenishing after being eaten!)
    const seaTopY = waterLevelY - 145;
    if (this.level.seaFish) {
      for (const fish of this.level.seaFish) {
        if (fish.caught) {
          if (fish.respawnTimer !== undefined) {
            fish.respawnTimer -= dt;
            if (fish.respawnTimer <= 0) {
              fish.caught = false;
              fish.respawnTimer = undefined;
              const fromLeft = Math.random() < 0.5;
              fish.x = fromLeft ? fish.minX : fish.maxX;
              fish.vx = fromLeft ? Math.abs(fish.vx) : -Math.abs(fish.vx);
              fish.facing = fromLeft ? 'right' : 'left';
              fish.y = fish.baseY;
            }
          }
          continue;
        }
        fish.swimPhase += dt * 3.4;
        fish.x += fish.vx * dt;
        if (fish.x <= fish.minX) {
          fish.x = fish.minX;
          fish.vx = Math.abs(fish.vx);
          fish.facing = 'right';
        } else if (fish.x >= fish.maxX) {
          fish.x = fish.maxX;
          fish.vx = -Math.abs(fish.vx);
          fish.facing = 'left';
        }
        fish.y = Math.max(seaTopY + 18, Math.min(516, fish.baseY + Math.sin(fish.swimPhase) * 9));
      }
    }

    // 5b. Respawn rock crabs later after coastal seagulls snatch them (even if raft isn't sailing)
    if (this.level.seaRocks) {
      for (const rock of this.level.seaRocks) {
        if (
          !rock.destroyed &&
          !rock.crumbling &&
          !rock.hasCrab &&
          !rock.hasChest &&
          rock.crabRespawnTimer !== undefined &&
          rock.crabRespawnTimer > 0
        ) {
          rock.crabRespawnTimer -= dt;
          if (rock.crabRespawnTimer <= 0) {
            rock.hasCrab = true;
            rock.crabRespawnTimer = undefined;
            rock.crabVariant = Math.floor(Math.random() * 3);
          }
        }
      }
    }

    // 6. Innocent Coastal Seagulls (flying, diving to catch REAL sea fish, sitting on rocks & raft!)
    if (this.level.seagulls) {
      const anyGullOnRaft = this.level.seagulls.some(
        g => g.state === 'approaching_raft' || g.state === 'resting_on_raft'
      );
      const targetedFishIds = new Set(
        this.level.seagulls
          .filter(g => g.state === 'diving_fish' && g.targetFishId)
          .map(g => g.targetFishId as string)
      );
      const targetedCrabRockIds = new Set(
        this.level.seagulls
          .filter(g => g.state === 'diving_crab' && g.targetCrabRockId)
          .map(g => g.targetCrabRockId as string)
      );

      for (const gull of this.level.seagulls) {
        gull.animTimer += dt;
        gull.stateTimer -= dt;

        if (gull.state === 'eaten') {
          gull.hasFish = false;
          gull.targetFishId = undefined;
          gull.hasCrab = false;
          gull.targetCrabRockId = undefined;
          gull.respawnTimer = (gull.respawnTimer ?? 10) - dt;
          if (gull.respawnTimer <= 0) {
            // A fresh seagull glides back into the sky!
            gull.state = 'flying';
            gull.x = gull.homeX;
            gull.y = Math.max(48, gull.homeY - 50);
            gull.vx = (Math.random() < 0.5 ? 1 : -1) * 60;
            gull.facing = gull.vx >= 0 ? 'right' : 'left';
            gull.stateTimer = 2.6 + Math.random() * 2.0;
          }
          continue;
        }

        if (gull.state === 'flying') {
          gull.x += gull.vx * dt;
          gull.y = gull.homeY + Math.sin(this.time * 2.2 + gull.homeX * 0.01) * 16;
          if (gull.x < 120) {
            gull.vx = Math.abs(gull.vx);
            gull.facing = 'right';
          } else if (gull.x > this.level.worldWidth - 140) {
            gull.vx = -Math.abs(gull.vx);
            gull.facing = 'left';
          }

          if (gull.stateTimer <= 0) {
            // 1. If raft is sailing nearby and nobody is perched yet, swoop down to sit on the raft!
            if (
              raft &&
              raft.state === 'sailing' &&
              !anyGullOnRaft &&
              Math.abs(gull.x - (raft.x + raft.width / 2)) < 260 &&
              Math.random() < 0.5
            ) {
              gull.state = 'approaching_raft';
              gull.hasFish = false;
              gull.targetFishId = undefined;
              gull.caughtFishSpecies = undefined;
              gull.stateTimer = 4.5;
            } else if (this.level.seaRocks && Math.random() < 0.38) {
              // 2. Sit calmly on a nearby sea rock (in-game sitting animation matching menu!)
              const perchRock = this.level.seaRocks.find(
                r => !r.destroyed && !r.crumbling && Math.abs((r.x + r.width / 2) - gull.x) < 280
              );
              if (perchRock) {
                gull.state = 'resting_on_rock';
                gull.targetRockId = perchRock.id;
                gull.hasFish = false;
                gull.targetFishId = undefined;
                gull.caughtFishSpecies = undefined;
                gull.stateTimer = 4.2 + Math.random() * 2.8;
              } else {
                gull.stateTimer = 2.2 + Math.random() * 2.0;
              }
            } else if (this.level.seaRocks && gull.x > waterStartX + 40 && gull.x < this.level.worldWidth - 260 && Math.random() < 0.45) {
              // 3. Spot a live Rock Crab perched on a nearby sea rock and swoop down to snatch it!
              let bestRock: typeof this.level.seaRocks[number] | null = null;
              let bestCrabDist = 420;
              for (const r of this.level.seaRocks) {
                if (r.destroyed || r.crumbling || !r.hasCrab || r.hasChest || targetedCrabRockIds.has(r.id)) continue;
                const rx = r.x + r.width * 0.48;
                const d = Math.abs(rx - gull.x);
                if (d < bestCrabDist) {
                  bestCrabDist = d;
                  bestRock = r;
                }
              }
              if (bestRock) {
                gull.state = 'diving_crab';
                gull.hasFish = false;
                gull.targetFishId = undefined;
                gull.caughtFishSpecies = undefined;
                gull.hasCrab = false;
                gull.targetCrabRockId = bestRock.id;
                gull.caughtCrabVariant = bestRock.crabVariant ?? 0;
                targetedCrabRockIds.add(bestRock.id);
                gull.facing = (bestRock.x + bestRock.width * 0.48) >= gull.x ? 'right' : 'left';
                gull.stateTimer = 3.2;
              } else {
                gull.stateTimer = 2.2 + Math.random() * 2.0;
              }
            } else if (this.level.seaFish && gull.x > waterStartX + 40 && gull.x < this.level.worldWidth - 340) {
              // 4. Spot a live uncaught fish swimming in the sea below and dive straight for it!
              let bestFish: typeof this.level.seaFish[number] | null = null;
              let bestDist = 420;
              for (const f of this.level.seaFish) {
                if (f.caught || targetedFishIds.has(f.id)) continue;
                const d = Math.abs(f.x - gull.x);
                if (d < bestDist) {
                  bestDist = d;
                  bestFish = f;
                }
              }
              if (bestFish) {
                gull.state = 'diving_fish';
                gull.hasFish = false;
                gull.targetFishId = bestFish.id;
                gull.caughtFishSpecies = undefined;
                gull.hasCrab = false;
                gull.targetCrabRockId = undefined;
                targetedFishIds.add(bestFish.id);
                gull.facing = bestFish.x >= gull.x ? 'right' : 'left';
                gull.stateTimer = 3.2;
              } else {
                gull.stateTimer = 2.4 + Math.random() * 2.2;
              }
            } else {
              gull.stateTimer = 2.5 + Math.random() * 2.5;
            }
          }
        } else if (gull.state === 'resting_on_rock') {
          const rock = this.level.seaRocks?.find(r => r.id === gull.targetRockId && !r.destroyed && !r.crumbling);
          if (!rock || gull.stateTimer <= 0) {
            gull.targetRockId = undefined;
            gull.state = 'taking_off';
            gull.stateTimer = 1.6;
          } else {
            const perchX = rock.x + rock.width / 2;
            const perchY = rock.y - 10;
            if (Math.hypot(perchX - gull.x, perchY - gull.y) > 4) {
              gull.facing = perchX >= gull.x ? 'right' : 'left';
              gull.x += (perchX - gull.x) * Math.min(1, dt * 4.5);
              gull.y += (perchY - gull.y) * Math.min(1, dt * 4.5);
            } else {
              gull.x = perchX;
              gull.y = perchY;
              gull.facing = Math.sin(gull.animTimer * 0.85) >= 0 ? 'right' : 'left';
            }
          }
        } else if (gull.state === 'diving_fish') {
          const targetFish = this.level.seaFish?.find(f => f.id === gull.targetFishId && !f.caught);
          if (!targetFish || gull.stateTimer <= 0) {
            // Fish already gone or dive timed out — pull smoothly back up to sky
            gull.targetFishId = undefined;
            gull.state = 'taking_off';
            gull.stateTimer = 1.4;
          } else {
            const dx = targetFish.x - gull.x;
            const dy = targetFish.y - gull.y;
            const dist = Math.hypot(dx, dy);
            gull.facing = dx >= 0 ? 'right' : 'left';
            const diveSpeed = 235;
            if (dist > 1) {
              gull.x += (dx / dist) * diveSpeed * dt;
              gull.y += (dy / dist) * diveSpeed * dt;
            }
            if (dist <= 22) {
              // Snatched! That exact fish disappears from the sea and is now held in the seagull's beak!
              targetFish.caught = true;
              targetFish.respawnTimer = 13.0 + Math.random() * 5.0;
              gull.hasFish = true;
              gull.caughtFishSpecies = targetFish.species;
              gull.targetFishId = undefined;
              gull.state = 'carrying_fish';
              gull.stateTimer = 3.8;
              audio.playSeagullCall();

              const splashAccent =
                targetFish.species === 'clownfish' ? '#fb923c' :
                targetFish.species === 'blue_tang' ? '#38bdf8' :
                targetFish.species === 'red_snapper' ? '#f43f5e' :
                targetFish.species === 'golden_angelfish' ? '#facc15' :
                '#e2e8f0';
              for (let i = 0; i < 12; i++) {
                this.particles.push({
                  x: targetFish.x,
                  y: targetFish.y,
                  vx: (Math.random() - 0.5) * 115,
                  vy: -45 - Math.random() * 75,
                  size: i % 3 === 0 ? 3.2 : 2.5,
                  color: i % 3 === 0 ? splashAccent : '#e0f2fe',
                  life: 0.45,
                  maxLife: 0.45,
                  gravity: 220,
                });
              }
            }
          }
        } else if (gull.state === 'carrying_fish') {
          gull.x += (gull.facing === 'right' ? 68 : -68) * dt;
          gull.y += (gull.homeY - gull.y) * Math.min(1, dt * 2.4);
          if (gull.stateTimer <= 0) {
            gull.hasFish = false;
            gull.caughtFishSpecies = undefined;
            gull.state = 'flying';
            gull.stateTimer = 3.0 + Math.random() * 2.5;
          }
        } else if (gull.state === 'diving_crab') {
          const rock = this.level.seaRocks?.find(
            r => r.id === gull.targetCrabRockId && !r.destroyed && !r.crumbling && r.hasCrab && !r.hasChest
          );
          if (!rock || gull.stateTimer <= 0) {
            gull.targetCrabRockId = undefined;
            gull.state = 'taking_off';
            gull.stateTimer = 1.4;
          } else {
            const targetX = rock.x + rock.width * 0.48;
            const targetY = (waterLevelY + rock.laneY) - 2;
            const dx = targetX - gull.x;
            const dy = targetY - gull.y;
            const dist = Math.hypot(dx, dy);
            gull.facing = dx >= 0 ? 'right' : 'left';
            const diveSpeed = 225;
            if (dist > 1) {
              gull.x += (dx / dist) * diveSpeed * dt;
              gull.y += (dy / dist) * diveSpeed * dt;
            }
            if (dist <= 22) {
              const variant = rock.crabVariant ?? 0;
              rock.hasCrab = false;
              rock.crabRespawnTimer = 16.0 + Math.random() * 8.0;
              gull.hasCrab = true;
              gull.caughtCrabVariant = variant;
              gull.targetCrabRockId = undefined;
              gull.state = 'carrying_crab';
              gull.stateTimer = 3.8;
              audio.playSeagullCall();

              const shellAccent = variant === 1 ? '#38bdf8' : variant === 2 ? '#fbbf24' : '#f97316';
              for (let i = 0; i < 10; i++) {
                this.particles.push({
                  x: targetX,
                  y: targetY,
                  vx: (Math.random() - 0.5) * 105,
                  vy: -42 - Math.random() * 72,
                  size: i % 2 === 0 ? 3.0 : 2.3,
                  color: i % 3 === 0 ? shellAccent : '#e0f2fe',
                  life: 0.44,
                  maxLife: 0.44,
                  gravity: 210,
                });
              }
            }
          }
        } else if (gull.state === 'carrying_crab') {
          gull.x += (gull.facing === 'right' ? 62 : -62) * dt;
          gull.y += (gull.homeY - gull.y) * Math.min(1, dt * 2.3);
          if (gull.stateTimer <= 0) {
            const shellCol = gull.caughtCrabVariant === 1 ? '#38bdf8' : gull.caughtCrabVariant === 2 ? '#fbbf24' : '#f97316';
            for (let i = 0; i < 6; i++) {
              this.particles.push({
                x: gull.x + (gull.facing === 'right' ? 18 : -18),
                y: gull.y - 2,
                vx: (Math.random() - 0.5) * 75,
                vy: -18 - Math.random() * 40,
                size: 2.3,
                color: i % 2 === 0 ? shellCol : '#fef3c7',
                life: 0.36,
                maxLife: 0.36,
                gravity: 220,
              });
            }
            gull.hasCrab = false;
            gull.caughtCrabVariant = undefined;
            gull.state = 'flying';
            gull.stateTimer = 3.0 + Math.random() * 2.5;
          }
        } else if (gull.state === 'approaching_raft') {
          if (!raft || raft.state !== 'sailing') {
            gull.state = 'taking_off';
            gull.stateTimer = 1.6;
          } else {
            const raftWaveBob = Math.sin(raft.bobPhase) * 3;
            const perchX = raft.x + gull.raftOffsetX;
            const perchY = raft.y + raftWaveBob - 12;
            gull.facing = perchX >= gull.x ? 'right' : 'left';
            gull.x += (perchX - gull.x) * Math.min(1, dt * 4.5);
            gull.y += (perchY - gull.y) * Math.min(1, dt * 4.5);
            if (Math.hypot(perchX - gull.x, perchY - gull.y) < 16) {
              gull.state = 'resting_on_raft';
              gull.stateTimer = 5.4 + Math.random() * 2.8;
              gull.facing = 'right';
              audio.playSeagullCall();
            }
          }
        } else if (gull.state === 'resting_on_raft') {
          if (!raft || raft.state !== 'sailing' || gull.stateTimer <= 0) {
            gull.state = 'taking_off';
            gull.stateTimer = 1.8;
            gull.vx = 95;
            gull.facing = 'right';
          } else {
            const raftWaveBob = Math.sin(raft.bobPhase) * 3;
            // Subtle side-step shuffle while standing on the raft deck
            const deckShift = Math.sin(gull.animTimer * 1.35) * 3.5;
            gull.x = raft.x + gull.raftOffsetX + deckShift;
            gull.y = raft.y + raftWaveBob - 12;
            // Curious periodic look-around left/right while perched on our raft
            gull.facing = Math.sin(gull.animTimer * 0.95) >= -0.25 ? 'right' : 'left';
          }
        } else if (gull.state === 'taking_off') {
          gull.x += (gull.facing === 'right' ? 95 : -95) * dt;
          gull.y -= 105 * dt;
          if (gull.y <= gull.homeY || gull.stateTimer <= 0) {
            gull.state = 'flying';
            gull.vx = (gull.facing === 'right' ? 1 : -1) * 60;
            gull.stateTimer = 3.5 + Math.random() * 2.5;
          }
        }
      }
    }
  }

  private validateActivePredator(): void {
    const id = this.activePredatorAttackerId;
    if (!id) return;
    const shark = this.level.sharks?.find(s => s.id === id);
    if (shark) {
      const attackingPlayer =
        shark.state !== 'defeated' &&
        (shark.state === 'telegraph' || shark.state === 'lunging') &&
        !shark.targetFishId &&
        !shark.targetGullId;
      if (!attackingPlayer) this.activePredatorAttackerId = null;
      return;
    }
    const rep = this.level.swampReptiles?.find(r => r.id === id);
    if (rep) {
      const attackingPlayer =
        rep.state !== 'defeated' &&
        (rep.state === 'telegraph' || rep.state === 'lunging' || rep.state === 'tail_sweep') &&
        !rep.targetFishId &&
        !rep.targetFrogId;
      if (!attackingPlayer) this.activePredatorAttackerId = null;
      return;
    }
    this.activePredatorAttackerId = null;
  }

  private canPredatorTakeTurn(id: string): boolean {
    this.validateActivePredator();
    if (this.predatorTurnCooldown > 0 || this.player.invulnerableTimer > 0) return false;
    if (this.activePredatorAttackerId && this.activePredatorAttackerId !== id) return false;

    const raft = this.level.raft;
    if (this.lastPredatorAttackerId === id && raft && raft.state === 'sailing') {
      const raftCenterX = raft.x + raft.width * 0.5;
      const hasOtherShark = Boolean(
        this.level.sharks?.some(s =>
          s.id !== id &&
          s.state !== 'defeated' &&
          s.state !== 'submerging' &&
          (this.sharkMissedCooldown.get(s.id) ?? 0) <= 0 &&
          Math.abs(raftCenterX - s.x) < 210
        )
      );
      const hasOtherReptile = Boolean(
        this.level.swampReptiles?.some(r => {
          if (r.id === id || r.state === 'defeated' || r.state === 'submerging') return false;
          if (r.state === 'resting_on_land' || r.state === 'climbing_to_land' || r.state === 'returning_to_water') return false;
          if ((this.crocMissedCooldown.get(r.id) ?? 0) > 0) return false;
          const range = r.kind === 'alligator' ? 205 : 230;
          return Math.abs(raftCenterX - r.x) < range;
        })
      );
      if (hasOtherShark || hasOtherReptile) return false;
    }
    return true;
  }

  private releasePredatorTurn(id: string, didHitPlayer: boolean): void {
    if (this.activePredatorAttackerId === id) {
      this.activePredatorAttackerId = null;
    }
    if (didHitPlayer) {
      this.lastPredatorAttackerId = id;
      this.predatorTurnCooldown = Math.max(0.45, this.player.invulnerableTimer + 0.12);
    }
  }

  // --- World 9: The Swamp Lands (Amphibious Crocodiles & Alligators walking to mudbanks, resting, & returning to hunt!) ---

  private updateSwampReptiles(dt: number) {
    if (this.level.theme !== 'swamp' || !this.level.swampReptiles) return;
    const p = this.player;
    const raft = this.level.raft;
    const waterLevelY = this.level.waterLevelY ?? 385;
    const diffMult = this.saveData.difficulty === 'easy' ? 0.8 : this.saveData.difficulty === 'hard' ? 1.2 : 1.0;

    const targetedFishIds = new Set(
      this.level.swampReptiles
        .filter(r => r.state !== 'defeated' && r.targetFishId)
        .map(r => r.targetFishId as string)
    );
    const targetedFrogIds = new Set(
      this.level.swampReptiles
        .filter(r => r.state !== 'defeated' && r.targetFrogId)
        .map(r => r.targetFrogId as string)
    );

    for (const rep of this.level.swampReptiles) {
      if (rep.state === 'defeated') continue;
      rep.animTimer += dt;
      if (rep.hurtTimer > 0) rep.hurtTimer = Math.max(0, rep.hurtTimer - dt);
      if (rep.hungerTimer === undefined) rep.hungerTimer = 5 + Math.random() * 5;
      if (rep.restCooldown === undefined) rep.restCooldown = 7 + Math.random() * 5;

      const isGator = rep.kind === 'alligator';
      const swimSpeed = (isGator ? 62 : 76) * diffMult;
      const sightRange = isGator ? 195 : 220;
      const missedCd = Math.max(0, (this.crocMissedCooldown.get(rep.id) ?? 0) - dt);
      if (missedCd > 0) {
        this.crocMissedCooldown.set(rep.id, missedCd);
      } else {
        this.crocMissedCooldown.delete(rep.id);
      }

      const spotPlayerAndAmbush = (wasEatingPrey: boolean): boolean => {
        if (missedCd > 0 || !p.onRaft || !raft || raft.state !== 'sailing') return false;
        const dx = (raft.x + raft.width * 0.5) - rep.x;
        const absDx = Math.abs(dx);
        if (absDx >= sightRange) return false;
        if (!this.canPredatorTakeTurn(rep.id)) return false;
        this.activePredatorAttackerId = rep.id;

        rep.facing = dx >= 0 ? 'right' : 'left';
        const closeForSweep = absDx < (isGator ? 132 : 122);
        const sweepChance = closeForSweep ? (isGator ? 0.62 : 0.38) : (isGator ? 0.25 : 0.14);
        const chosenAttack: 'lunge' | 'tail_sweep' = Math.random() < sweepChance ? 'tail_sweep' : 'lunge';
        const telegraphDur = chosenAttack === 'tail_sweep'
          ? (isGator ? 0.82 : 0.72)
          : (isGator ? 0.85 : 0.75);
        rep.state = 'telegraph';
        rep.attackType = chosenAttack;
        rep.telegraphDuration = telegraphDur;
        rep.attackPhase = 0;
        rep.hasDealtAttackDamage = false;
        rep.targetFishId = undefined;
        rep.targetFrogId = undefined;
        rep.timer = telegraphDur;
        rep.baseY = Math.max(waterLevelY - 108, Math.min(waterLevelY + 102, raft.y + 18));
        rep.y = rep.baseY;
        audio.playCrocBellow(rep.kind);
        if (wasEatingPrey) {
          this.addFloatingText('!', rep.x, rep.y - 30, '#f87171');
        }
        return true;
      };

      // Subtle distance-attenuated bayou swim ripple SFX while sneaking/patrolling/hunting
      if (
        rep.state === 'stalking' ||
        rep.state === 'climbing_to_land' ||
        rep.state === 'returning_to_water' ||
        rep.state === 'hunting_fish' ||
        rep.state === 'hunting_frog'
      ) {
        const distPlayer = Math.hypot((p.x + p.width * 0.5) - rep.x, (p.y + p.height * 0.5) - rep.y);
        if (distPlayer < 420) {
          const prevT = this.enemyStepTimers.get(rep.id) ?? 0.3;
          const nextT = prevT + dt;
          const isHunting = rep.state === 'hunting_fish' || rep.state === 'hunting_frog';
          const cadence = isHunting ? 0.52 : rep.state === 'stalking' ? 0.95 : 0.72;
          if (nextT >= cadence) {
            this.enemyStepTimers.set(rep.id, 0);
            const vol = Math.max(0.08, (1 - distPlayer / 420) * (isHunting ? 0.85 : 0.52));
            audio.playCrocSwim(vol, rep.kind);
          } else {
            this.enemyStepTimers.set(rep.id, nextT);
          }
        }
      }

      if (rep.state === 'stalking') {
        rep.timer -= dt;
        rep.hungerTimer = Math.max(0, rep.hungerTimer - dt);
        rep.restCooldown = Math.max(0, rep.restCooldown - dt);

        rep.x += (rep.facing === 'right' ? swimSpeed : -swimSpeed) * dt;
        rep.y = rep.baseY + Math.sin(this.time * 2.6 + rep.x * 0.02) * 4;
        if (rep.x <= rep.patrolLeft) rep.facing = 'right';
        if (rep.x >= rep.patrolRight) rep.facing = 'left';

        // 1. Ambush the passing player raft with either a Lunge out of water or a heavy Tail Sweep!
        let triggered = false;
        if (rep.timer <= 0) {
          triggered = spotPlayerAndAmbush(false);
        }

        // 2. When tired of patrolling, haul up onto the muddy resting bank to sunbathe & nap!
        if (!triggered && rep.restCooldown <= 0 && rep.landRestX !== undefined && rep.landRestY !== undefined) {
          if (Math.abs(rep.x - rep.landRestX) < 120) {
            rep.state = 'climbing_to_land';
            rep.targetFishId = undefined;
            rep.targetFrogId = undefined;
            rep.timer = 4.2;
            triggered = true;
          }
        }

        // 3. When hungry (or passing right next to a frog), actively hunt a nearby Swamp Frog or Swamp Fish!
        if (!triggered && (rep.hungerTimer <= 0 || rep.hungerTimer <= 2.5) && rep.timer <= 0) {
          let bestFish: NonNullable<typeof this.level.seaFish>[number] | null = null;
          let bestFishDist = 300;
          if (rep.hungerTimer <= 0 && this.level.seaFish) {
            for (const f of this.level.seaFish) {
              if (f.caught || targetedFishIds.has(f.id)) continue;
              const fd = Math.hypot(f.x - rep.x, f.y - rep.y);
              if (fd < bestFishDist && Math.abs(f.y - rep.y) < 165) {
                bestFishDist = fd;
                bestFish = f;
              }
            }
          }
          let bestFrog: NonNullable<typeof this.level.swampFrogs>[number] | null = null;
          let bestFrogDist = rep.hungerTimer <= 0 ? 360 : 92;
          if (this.level.swampFrogs) {
            for (const fr of this.level.swampFrogs) {
              if (fr.eaten || targetedFrogIds.has(fr.id)) continue;
              const frd = Math.hypot(fr.x - rep.x, fr.y - rep.y);
              if (frd < bestFrogDist && Math.abs(fr.y - rep.y) < 250) {
                bestFrogDist = frd;
                bestFrog = fr;
              }
            }
          }
          // Prefer frogs ~58% of the time when both are nearby so players clearly see frogs getting hunted!
          const chooseFrog = bestFrog && (!bestFish || Math.random() < 0.58);
          if (chooseFrog && bestFrog) {
            rep.facing = bestFrog.x >= rep.x ? 'right' : 'left';
            rep.state = 'hunting_frog';
            rep.targetFrogId = bestFrog.id;
            rep.targetFishId = undefined;
            targetedFrogIds.add(bestFrog.id);
            rep.timer = 4.0;
          } else if (bestFish) {
            rep.facing = bestFish.x >= rep.x ? 'right' : 'left';
            rep.state = 'hunting_fish';
            rep.targetFishId = bestFish.id;
            rep.targetFrogId = undefined;
            targetedFishIds.add(bestFish.id);
            rep.timer = 3.4;
          }
        }
      } else if (rep.state === 'climbing_to_land') {
        rep.timer -= dt;
        const tx = rep.landRestX ?? rep.x;
        const ty = rep.landRestY ?? 236;
        const dx = tx - rep.x;
        const dy = ty - rep.y;
        const dist = Math.hypot(dx, dy);
        rep.facing = dx >= 0 ? 'right' : 'left';
        if (dist > 6 && rep.timer > 0) {
          rep.x += (dx / dist) * (swimSpeed * 0.92) * dt;
          rep.y += (dy / dist) * (swimSpeed * 0.92) * dt;
          if (Math.abs(rep.y - 250) < 16 && Math.random() < 0.25) {
            this.particles.push({
              x: rep.x + (Math.random() - 0.5) * 26,
              y: 250,
              vx: (Math.random() - 0.5) * 35,
              vy: -24 - Math.random() * 28,
              size: 2.8,
              color: '#86efac',
              life: 0.34,
              maxLife: 0.34,
            });
          }
        } else {
          rep.x = tx;
          rep.y = ty;
          rep.state = 'resting_on_land';
          rep.timer = isGator ? (5.2 + Math.random() * 2.5) : (4.0 + Math.random() * 2.0);
        }
      } else if (rep.state === 'resting_on_land') {
        rep.timer -= dt;
        rep.hungerTimer = Math.max(0, rep.hungerTimer - dt * 0.65);
        // Wake up early if player sails right beside the mudbank or a hungry reptile spots a nearby frog!
        const playerClose = p.onRaft && raft && Math.abs((raft.x + raft.width * 0.5) - rep.x) < 155;
        let nearbyFrog: NonNullable<typeof this.level.swampFrogs>[number] | null = null;
        if (rep.hungerTimer <= 0.5 && this.level.swampFrogs) {
          for (const fr of this.level.swampFrogs) {
            if (fr.eaten || targetedFrogIds.has(fr.id)) continue;
            if (Math.hypot(fr.x - rep.x, fr.y - rep.y) < 120) {
              nearbyFrog = fr;
              break;
            }
          }
        }
        if (nearbyFrog) {
          rep.facing = nearbyFrog.x >= rep.x ? 'right' : 'left';
          rep.state = 'hunting_frog';
          rep.targetFrogId = nearbyFrog.id;
          rep.targetFishId = undefined;
          targetedFrogIds.add(nearbyFrog.id);
          rep.timer = 3.6;
        } else if (rep.timer <= 0 || (playerClose && rep.timer < 2.2)) {
          rep.state = 'returning_to_water';
          rep.timer = 4.2;
          rep.facing = (raft && raft.x + raft.width * 0.5 >= rep.x) ? 'right' : 'left';
        }
      } else if (rep.state === 'returning_to_water') {
        rep.timer -= dt;
        const targetWaterX = Math.max(
          rep.patrolLeft,
          Math.min(rep.patrolRight, rep.x + (rep.facing === 'right' ? 42 : -42))
        );
        const ty = (raft && raft.state === 'sailing')
          ? Math.max(waterLevelY - 102, Math.min(waterLevelY + 92, raft.y + 16))
          : waterLevelY + 18;
        const dx = targetWaterX - rep.x;
        const dy = ty - rep.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 8 && rep.timer > 0) {
          rep.x += (dx / dist) * (swimSpeed * 0.96) * dt;
          rep.y += (dy / dist) * (swimSpeed * 0.96) * dt;
          if (Math.abs(rep.y - 252) < 10 && Math.random() < 0.35) {
            // Ripple splash back into the swamp!
            this.particles.push({
              x: rep.x + (Math.random() - 0.5) * 28,
              y: 252,
              vx: (Math.random() - 0.5) * 60,
              vy: -42 - Math.random() * 35,
              size: 3.0,
              color: '#a7f3d0',
              life: 0.4,
              maxLife: 0.4,
              gravity: 190,
            });
          }
        } else {
          rep.baseY = Math.max(waterLevelY - 102, Math.min(waterLevelY + 92, rep.y));
          rep.y = rep.baseY;
          rep.restCooldown = isGator ? (9.5 + Math.random() * 4) : (12.5 + Math.random() * 5);
          rep.hungerTimer = Math.min(rep.hungerTimer ?? 4, 2.5);
          rep.state = 'stalking';
          rep.timer = 0.85; // Slip back hungry to snack!
        }
      } else if (rep.state === 'hunting_fish') {
        // Stop eating/chasing fish immediately if the croc/gator spots the player!
        if (spotPlayerAndAmbush(true)) continue;
        rep.timer -= dt;
        const huntedFish = rep.targetFishId
          ? this.level.seaFish?.find(f => f.id === rep.targetFishId && !f.caught)
          : undefined;
        if (!huntedFish || rep.timer <= 0) {
          rep.targetFishId = undefined;
          rep.state = 'stalking';
          rep.timer = 1.4;
          rep.hungerTimer = 3.0;
          continue;
        }
        const dx = huntedFish.x - rep.x;
        const dy = huntedFish.y - rep.y;
        const dist = Math.hypot(dx, dy);
        rep.facing = dx >= 0 ? 'right' : 'left';
        const chaseSpd = (isGator ? 112 : 128) * diffMult;
        if (dist > 1) {
          rep.x += (dx / dist) * chaseSpd * dt;
          rep.y += (dy / dist) * chaseSpd * dt;
        }
        rep.baseY = Math.max(waterLevelY - 108, Math.min(waterLevelY + 110, rep.y));
        const elapsed = 3.4 - rep.timer;
        if (elapsed >= 0.4 && dist < 64) {
          rep.state = 'telegraph';
          rep.attackType = 'lunge';
          rep.telegraphDuration = 0.44;
          rep.attackPhase = 0;
          rep.hasDealtAttackDamage = false;
          rep.timer = 0.44;
          rep.baseY = huntedFish.y;
          rep.y = huntedFish.y;
        }
      } else if (rep.state === 'hunting_frog') {
        // Stop eating/chasing frogs immediately if the croc/gator spots the player!
        if (spotPlayerAndAmbush(true)) continue;
        rep.timer -= dt;
        const huntedFrog = rep.targetFrogId
          ? this.level.swampFrogs?.find(fr => fr.id === rep.targetFrogId && !fr.eaten)
          : undefined;
        if (!huntedFrog || rep.timer <= 0) {
          rep.targetFrogId = undefined;
          rep.state = 'stalking';
          rep.timer = 1.0;
          rep.hungerTimer = 2.0;
          continue;
        }
        const dx = huntedFrog.x - rep.x;
        const dy = huntedFrog.y - rep.y;
        const dist = Math.hypot(dx, dy);
        rep.facing = dx >= 0 ? 'right' : 'left';
        const chaseSpd = (isGator ? 118 : 132) * diffMult;
        if (dist > 1) {
          rep.x += (dx / dist) * chaseSpd * dt;
          rep.y += (dy / dist) * chaseSpd * dt;
        }
        rep.baseY = Math.max(waterLevelY - 160, Math.min(waterLevelY + 110, rep.y));
        const elapsed = 4.0 - rep.timer;
        if (dist < 72 || (elapsed >= 0.45 && dist < 88)) {
          rep.state = 'telegraph';
          rep.attackType = 'lunge';
          rep.telegraphDuration = 0.42;
          rep.attackPhase = 0;
          rep.hasDealtAttackDamage = false;
          rep.timer = 0.42;
          rep.baseY = huntedFrog.y + 6;
          rep.y = rep.baseY;
        }
      } else if (rep.state === 'telegraph') {
        const wasPreyHunt = Boolean(rep.targetFishId || rep.targetFrogId);
        // Even mid-windup on a frog or fish, abandon prey immediately upon spotting the player!
        if (wasPreyHunt && spotPlayerAndAmbush(true)) continue;
        rep.timer -= dt;
        const totalDur = rep.telegraphDuration || (isGator ? 0.82 : 0.72);
        const progress = Math.max(0, Math.min(1, 1 - rep.timer / totalDur));
        rep.attackPhase = progress;
        const isPreyHunt = Boolean(rep.targetFishId || rep.targetFrogId);
        const isTailSweep = !isPreyHunt && rep.attackType === 'tail_sweep';
        const huntedFish = rep.targetFishId
          ? this.level.seaFish?.find(f => f.id === rep.targetFishId && !f.caught)
          : undefined;
        const huntedFrog = rep.targetFrogId
          ? this.level.swampFrogs?.find(fr => fr.id === rep.targetFrogId && !fr.eaten)
          : undefined;
        if (huntedFish) {
          rep.facing = huntedFish.x >= rep.x ? 'right' : 'left';
          rep.x += (huntedFish.x - rep.x) * Math.min(1, dt * 3.0);
          rep.y += (huntedFish.y - rep.y) * Math.min(1, dt * 3.2);
          rep.baseY = rep.y;
        } else if (huntedFrog) {
          rep.facing = huntedFrog.x >= rep.x ? 'right' : 'left';
          rep.x += (huntedFrog.x - rep.x) * Math.min(1, dt * 2.8);
          rep.y += ((huntedFrog.y + 8) - rep.y) * Math.min(1, dt * 2.8);
          rep.baseY = rep.y;
        } else if (raft) {
          // Track raft gently during early telegraph, lock direction near launch so player can dodge!
          const trackRate = progress < 0.65 ? (isTailSweep ? 1.8 : 2.1) : 0.45;
          rep.x += ((raft.x + raft.width * 0.55) - rep.x) * Math.min(1, dt * trackRate);
          if (progress < 0.55) {
            rep.facing = (raft.x + raft.width * 0.5) >= rep.x ? 'right' : 'left';
          }
        }
        // Escalating warning churn particles
        if (Math.random() < 0.35 + progress * 0.45) {
          const offsetX = isTailSweep
            ? (Math.random() - 0.5) * 92
            : (Math.random() - 0.5) * 42;
          this.particles.push({
            x: rep.x + offsetX,
            y: rep.y - 2,
            vx: isTailSweep ? (Math.random() - 0.5) * 95 : (Math.random() - 0.5) * 34,
            vy: -28 - progress * 46 - Math.random() * 28,
            size: 2.6 + progress * 2.0,
            color: isPreyHunt
              ? '#bef264'
              : (progress > 0.65 ? '#f87171' : '#fde047'),
            life: 0.34,
            maxLife: 0.34,
          });
        }
        if (rep.timer <= 0) {
          rep.hasDealtAttackDamage = false;
          rep.attackPhase = 0;
          if (isTailSweep) {
            const sweepDur = isGator ? 0.58 : 0.5;
            rep.state = 'tail_sweep';
            rep.telegraphDuration = sweepDur;
            rep.timer = sweepDur;
            rep.vy = 0;
            audio.playCrocTailSweep(rep.kind);
            this.triggerScreenShake(2.8, 0.14);
          } else {
            rep.state = 'lunging';
            rep.telegraphDuration = isPreyHunt ? 0.72 : 0.92;
            rep.vy = (isPreyHunt ? -172 : -318) * diffMult;
            rep.timer = rep.telegraphDuration;
            audio.playCrocSnap(rep.kind);
            if (!isPreyHunt) {
              this.triggerScreenShake(3.2, 0.16);
            }
            // Explosive breach splash crown right as jaws burst from the swamp!
            const burstCount = isPreyHunt ? 8 : 16;
            for (let sp = 0; sp < burstCount; sp++) {
              const side = sp % 2 === 0 ? 1 : -1;
              this.particles.push({
                x: rep.x + (Math.random() - 0.5) * 36,
                y: rep.baseY - 4,
                vx: side * (45 + Math.random() * 125),
                vy: -85 - Math.random() * 120,
                size: 3 + Math.random() * 2.4,
                color: sp % 3 === 0 ? '#fef9c3' : '#a7f3d0',
                life: 0.48,
                maxLife: 0.48,
                gravity: 260,
              });
            }
          }
        }
      } else if (rep.state === 'lunging') {
        rep.timer -= dt;
        const isPreyHunt = Boolean(rep.targetFishId || rep.targetFrogId);
        const totalDur = rep.telegraphDuration || (isPreyHunt ? 0.72 : 0.92);
        rep.attackPhase = Math.max(0, Math.min(1, 1 - rep.timer / totalDur));
        const huntedFish = rep.targetFishId
          ? this.level.seaFish?.find(f => f.id === rep.targetFishId && !f.caught)
          : undefined;
        const huntedFrog = rep.targetFrogId
          ? this.level.swampFrogs?.find(fr => fr.id === rep.targetFrogId && !fr.eaten)
          : undefined;
        rep.vy += (isPreyHunt ? 430 : 620) * dt;
        rep.y += rep.vy * dt;
        // Trailing water droplets flying off scales during breach
        if (Math.random() < 0.55) {
          this.particles.push({
            x: rep.x + (Math.random() - 0.5) * 44,
            y: rep.y + 4,
            vx: (Math.random() - 0.5) * 55,
            vy: -12 - Math.random() * 45,
            size: 2.5 + Math.random() * 1.5,
            color: '#d9f99d',
            life: 0.36,
            maxLife: 0.36,
            gravity: 230,
          });
        }
        if (huntedFish) {
          const dxFish = huntedFish.x - rep.x;
          rep.facing = dxFish >= 0 ? 'right' : 'left';
          rep.x += Math.max(-185, Math.min(185, dxFish * 4.5)) * dt;
          if (Math.hypot(huntedFish.x - rep.x, huntedFish.y - rep.y) < 52) {
            huntedFish.caught = true;
            huntedFish.respawnTimer = 11.0 + Math.random() * 6.0;
            rep.targetFishId = undefined;
            rep.hungerTimer = 7.0 + Math.random() * 5.0;
            rep.state = 'submerging';
            rep.attackType = undefined;
            rep.attackPhase = 0;
            rep.vy = 110;
            audio.playBossBiteCrunch();
            this.addFloatingText('SNAP!', huntedFish.x, huntedFish.y - 16, '#bef264');
            for (let fp = 0; fp < 10; fp++) {
              this.particles.push({
                x: huntedFish.x + (Math.random() - 0.5) * 14,
                y: huntedFish.y + (Math.random() - 0.5) * 10,
                vx: (Math.random() - 0.5) * 130,
                vy: -35 - Math.random() * 75,
                size: 3,
                color: fp % 2 === 0 ? '#a3e635' : '#bbf7d0',
                life: 0.45,
                maxLife: 0.45,
                gravity: 190,
              });
            }
          }
        } else if (huntedFrog) {
          const dxFrog = huntedFrog.x - rep.x;
          const dyFrog = huntedFrog.y - rep.y;
          rep.facing = dxFrog >= 0 ? 'right' : 'left';
          rep.x += Math.max(-185, Math.min(185, dxFrog * 4.8)) * dt;
          const frogDist = Math.hypot(dxFrog, dyFrog);
          const descendingSnap = rep.vy > 0 && rep.y >= rep.baseY - 4 && Math.abs(dxFrog) < 78;
          if (frogDist < 62 || descendingSnap) {
            huntedFrog.eaten = true;
            huntedFrog.targetBugId = undefined;
            huntedFrog.caughtBugKind = undefined;
            huntedFrog.respawnTimer = 11.0 + Math.random() * 5.0;
            rep.targetFrogId = undefined;
            rep.hungerTimer = 6.0 + Math.random() * 4.5;
            rep.state = 'submerging';
            rep.attackType = undefined;
            rep.attackPhase = 0;
            rep.vy = 110;
            audio.playBossBiteCrunch();
            audio.playFrogCroak(huntedFrog.variantIndex, 0.34);
            this.addFloatingText('CHOMP!', huntedFrog.x, huntedFrog.y - 18, '#86efac');
            for (let fp = 0; fp < 10; fp++) {
              this.particles.push({
                x: huntedFrog.x + (Math.random() - 0.5) * 12,
                y: huntedFrog.y + (Math.random() - 0.5) * 10,
                vx: (Math.random() - 0.5) * 120,
                vy: -35 - Math.random() * 75,
                size: 2.8,
                color: fp % 3 === 0 ? '#fda4af' : fp % 2 === 0 ? '#86efac' : '#fef08a',
                life: 0.46,
                maxLife: 0.46,
                gravity: 190,
              });
            }
          }
        } else {
          rep.x += (rep.facing === 'right' ? 76 : -76) * dt;
        }

        const distPlayer = Math.hypot((p.x + p.width / 2) - rep.x, (p.y + p.height / 2) - rep.y);
        const canDealTurnDamage = !this.activePredatorAttackerId || this.activePredatorAttackerId === rep.id;
        if (!rep.hasDealtAttackDamage && distPlayer < (isPreyHunt ? 28 : 44) && p.invulnerableTimer <= 0 && canDealTurnDamage) {
          rep.hasDealtAttackDamage = true;
          this.takeDamage(3, 0, rep.kind, 'mauled');
          this.releasePredatorTurn(rep.id, true);
          rep.targetFishId = undefined;
          rep.targetFrogId = undefined;
          rep.state = 'submerging';
          rep.attackType = undefined;
          rep.attackPhase = 0;
          rep.vy = 135;
        }

        if (rep.y >= rep.baseY + 26 && rep.vy > 0) {
          // If it failed to catch the player, go right back to eating frogs and fish!
          if (!isPreyHunt && !rep.hasDealtAttackDamage) {
            rep.hungerTimer = 0;
            this.crocMissedCooldown.set(rep.id, 3.0);
            this.releasePredatorTurn(rep.id, false);
          } else if (isPreyHunt && this.activePredatorAttackerId === rep.id) {
            this.releasePredatorTurn(rep.id, false);
          }
          rep.targetFishId = undefined;
          rep.targetFrogId = undefined;
          rep.state = 'submerging';
          rep.attackType = undefined;
          rep.attackPhase = 0;
        }
      } else if (rep.state === 'tail_sweep') {
        rep.timer -= dt;
        const totalDur = rep.telegraphDuration || (isGator ? 0.58 : 0.5);
        const phase = Math.max(0, Math.min(1, 1 - rep.timer / totalDur));
        rep.attackPhase = phase;
        const dir = rep.facing === 'right' ? 1 : -1;

        // Slight surge forward and upward arc at peak whip
        rep.x += dir * (isGator ? 46 : 56) * (1 - phase * 0.6) * dt;
        rep.y = rep.baseY - Math.sin(phase * Math.PI) * 26;

        // Fanning swamp water spray droplets sweeping along the tail arc
        if (phase >= 0.14 && phase <= 0.86) {
          for (let sp = 0; sp < 2; sp++) {
            const arcAngle = -dir * Math.PI * 0.1 + dir * (phase - 0.5) * Math.PI * 1.1;
            const rDist = 48 + Math.random() * 44;
            this.particles.push({
              x: rep.x + Math.cos(arcAngle) * rDist * dir * -1,
              y: rep.baseY - 4 - Math.sin(phase * Math.PI) * 18,
              vx: dir * (70 + Math.random() * 140),
              vy: -65 - Math.random() * 105,
              size: 2.8 + Math.random() * 2.2,
              color: sp === 0 ? '#fef08a' : '#86efac',
              life: 0.42,
              maxLife: 0.42,
              gravity: 250,
            });
          }
        }

        // Active tail-sweep hitbox across the whipping crescent
        const canDealSweepDamage = !this.activePredatorAttackerId || this.activePredatorAttackerId === rep.id;
        if (!rep.hasDealtAttackDamage && phase >= 0.25 && phase <= 0.72 && p.invulnerableTimer <= 0 && canDealSweepDamage) {
          const pcx = p.x + p.width / 2;
          const pcy = p.y + p.height / 2;
          const relX = pcx - rep.x;
          const relY = Math.abs(pcy - (rep.baseY - 12));
          if (Math.abs(relX) < 98 && relY < 54) {
            rep.hasDealtAttackDamage = true;
            this.takeDamage(3, relX >= 0 ? 1 : -1, rep.kind, 'mauled');
            this.releasePredatorTurn(rep.id, true);
            this.triggerScreenShake(4.8, 0.2);
          }
        }

        if (rep.timer <= 0) {
          // If tail sweep missed the player, head right back to hunting frogs and fish!
          if (!rep.hasDealtAttackDamage) {
            rep.hungerTimer = 0;
            this.crocMissedCooldown.set(rep.id, 3.0);
            this.releasePredatorTurn(rep.id, false);
          }
          rep.state = 'submerging';
          rep.attackType = undefined;
          rep.attackPhase = 0;
          rep.hasDealtAttackDamage = false;
        }
      } else if (rep.state === 'submerging') {
        const destY = Math.max(waterLevelY - 102, Math.min(waterLevelY + 95, rep.baseY));
        rep.y += (destY - rep.y) * Math.min(1, dt * 4.2);
        if (Math.abs(rep.y - destY) < 8) {
          rep.state = 'stalking';
          rep.targetFishId = undefined;
          rep.targetFrogId = undefined;
          rep.attackType = undefined;
          rep.attackPhase = 0;
          rep.hasDealtAttackDamage = false;
          rep.timer = (rep.hungerTimer ?? 1) <= 0 ? 0.2 : (1.9 + Math.random() * 1.2);
        }
      }
      rep.x = Math.max(48, Math.min(this.level.worldWidth - 64, rep.x));
    }
  }

  private updateSwampBugs(dt: number) {
    if (this.level.theme !== 'swamp' || !this.level.swampBugs) return;
    for (const bug of this.level.swampBugs) {
      if (bug.eaten) {
        bug.respawnTimer = (bug.respawnTimer ?? 7) - dt;
        if (bug.respawnTimer <= 0) {
          bug.eaten = false;
          bug.respawnTimer = undefined;
          bug.x = bug.homeX + (Math.random() - 0.5) * 28;
          bug.y = bug.homeY + (Math.random() - 0.5) * 16;
          this.particles.push({
            x: bug.x,
            y: bug.y,
            vx: (Math.random() - 0.5) * 18,
            vy: -14,
            size: 2.4,
            color: bug.kind === 'firefly' ? '#fef08a' : '#67e8f9',
            life: 0.3,
            maxLife: 0.3,
          });
        }
        continue;
      }
      const prevX = bug.x;
      const spd = bug.kind === 'dragonfly' ? 1.55 : 1.05;
      const rangeX = bug.kind === 'dragonfly' ? 54 : 36;
      const rangeY = bug.kind === 'dragonfly' ? 18 : 16;
      bug.x = bug.homeX + Math.sin(this.time * spd + bug.phase) * rangeX;
      bug.y = bug.homeY + Math.cos(this.time * (spd * 1.6) + bug.phase * 1.3) * rangeY;
      bug.vx = dt > 0 ? (bug.x - prevX) / dt : 0;
      bug.facing = bug.vx >= 0 ? 'right' : 'left';
    }
  }

  private updateSwampFrogs(dt: number) {
    if (this.level.theme !== 'swamp' || !this.level.swampFrogs) return;
    const p = this.player;
    const px = p.x + p.width * 0.5;
    const py = p.y + p.height * 0.5;
    const lilyPads = this.level.swampPlants?.filter(pl => pl.kind === 'lily_pad') || [];
    const bugs = this.level.swampBugs || [];
    const targetedBugIds = new Set(
      this.level.swampFrogs
        .filter(fr => !fr.eaten && fr.state === 'tongue' && fr.targetBugId)
        .map(fr => fr.targetBugId as string)
    );
    const reptiles = this.level.swampReptiles || [];
    const raft = this.level.raft;
    const hasRaftThreat = Boolean(raft && raft.state !== 'docked');
    const raftCX = raft ? raft.x + raft.width * 0.5 : -9999;
    const raftCY = raft ? raft.y + raft.height * 0.5 : -9999;
    const waterMinY = 264;
    const waterMaxY = Math.min(486, (this.level.waterLevelY ?? 385) + 96);

    const launchFrogAwayFromRaft = (frog: NonNullable<typeof this.level.swampFrogs>[number]) => {
      // Cancel any active tongue grab cleanly
      frog.targetBugId = undefined;
      frog.tongueTargetX = undefined;
      frog.tongueTargetY = undefined;
      frog.caughtBugKind = undefined;
      frog.caughtBugVariant = undefined;
      frog.tongueProgress = 0;
      frog.croakAmount = 0;

      // Remember original lily pad so the frog knows where it lived
      if (frog.onWater && (frog.padX === undefined || frog.padY === undefined)) {
        frog.padX = frog.homeX;
        frog.padY = frog.homeY;
      }

      // Find safe lily pads far enough from the raft
      const safePads = lilyPads
        .filter(lp => {
          const dFrog = Math.hypot(lp.x - frog.x, lp.y - frog.y);
          const dRaft = Math.hypot(lp.x - raftCX, lp.y - raftCY);
          return dFrog > 48 && dFrog < 290 && dRaft > 150;
        })
        .sort((a, b) => Math.hypot(b.x - raftCX, b.y - raftCY) - Math.hypot(a.x - raftCX, a.y - raftCY));

      const jumpToWater = safePads.length === 0 || Math.random() < 0.5;
      if (!jumpToWater && safePads.length > 0) {
        const pick = safePads[Math.min(safePads.length - 1, Math.floor(Math.random() * Math.min(2, safePads.length)))];
        frog.targetX = pick.x;
        frog.targetY = pick.y - 4;
        frog.padX = pick.x;
        frog.padY = pick.y - 4;
        frog.onWater = true;
        frog.hopIntoWater = false;
      } else {
        // Plunge into open swamp water away from the approaching raft!
        const awayDirX = frog.x >= raftCX ? 1 : -1;
        const awayDirY = frog.y >= raftCY ? 1 : -1;
        const tx = Math.max(92, Math.min(this.level.worldWidth - 92, frog.x + awayDirX * (68 + Math.random() * 44)));
        const rawTy = frog.y < waterMinY
          ? waterMinY + 24 + Math.random() * 38
          : frog.y + awayDirY * (26 + Math.random() * 32);
        const ty = Math.max(waterMinY, Math.min(waterMaxY, rawTy));
        frog.targetX = tx;
        frog.targetY = ty;
        frog.hopIntoWater = true;
      }

      frog.facing = frog.targetX >= frog.x ? 'right' : 'left';
      frog.homeX = frog.x;
      frog.homeY = frog.y;
      frog.hopProgress = 0;
      frog.state = 'hopping';
      const dist = Math.hypot(px - frog.x, py - frog.y);
      if (dist < 420) {
        audio.playFrogCroak(frog.variantIndex, Math.max(0.08, (1 - dist / 420) * 0.34));
      }
      for (let sp = 0; sp < 4; sp++) {
        this.particles.push({
          x: frog.x + (Math.random() - 0.5) * 14,
          y: frog.y,
          vx: (Math.random() - 0.5) * 55,
          vy: -22 - Math.random() * 30,
          size: 2.3,
          color: frog.onWater ? '#a7f3d0' : '#d9f99d',
          life: 0.28,
          maxLife: 0.28,
        });
      }
    };

    for (const frog of this.level.swampFrogs) {
      if (frog.eaten) {
        frog.respawnTimer = (frog.respawnTimer ?? 12) - dt;
        if (frog.respawnTimer <= 0) {
          frog.eaten = false;
          frog.respawnTimer = undefined;
          frog.x = frog.padX ?? frog.homeX;
          frog.y = frog.padY ?? frog.homeY;
          frog.homeX = frog.x;
          frog.homeY = frog.y;
          frog.state = 'idle';
          frog.hopIntoWater = false;
          frog.swimTimer = 0;
          frog.croakAmount = 0;
          frog.tongueProgress = 0;
          frog.targetBugId = undefined;
          frog.tongueTargetX = undefined;
          frog.tongueTargetY = undefined;
          frog.caughtBugKind = undefined;
          frog.caughtBugVariant = undefined;
          frog.timer = 1.6 + Math.random() * 2.0;
        }
        continue;
      }

      const raftDist = hasRaftThreat ? Math.hypot(raftCX - frog.x, raftCY - frog.y) : 9999;

      // Startle peaceful frogs on lily pads or mudbanks when the raft glides close!
      if (
        (frog.state === 'idle' || frog.state === 'croaking' || frog.state === 'tongue') &&
        raftDist < 132
      ) {
        launchFrogAwayFromRaft(frog);
        continue;
      }

      if (frog.state === 'idle') {
        frog.croakAmount = Math.max(0, frog.croakAmount - dt * 3.0);
        frog.timer -= dt;

        // Panic-hop check if a croc/gator is rushing straight at this frog!
        const stalker = reptiles.find(
          r => r.state === 'hunting_frog' && r.targetFrogId === frog.id && Math.hypot(r.x - frog.x, r.y - frog.y) < 115
        );
        if (stalker && Math.random() < dt * 0.85) {
          let tx = frog.x + (frog.x >= stalker.x ? 56 : -56);
          let ty = frog.homeY;
          if (frog.onWater && lilyPads.length > 1) {
            const away = lilyPads
              .filter(lp => Math.hypot(lp.x - frog.x, lp.y - frog.y) > 40 && Math.hypot(lp.x - frog.x, lp.y - frog.y) < 250)
              .sort((a, b) => Math.hypot(b.x - stalker.x, b.y - stalker.y) - Math.hypot(a.x - stalker.x, a.y - stalker.y));
            if (away.length > 0) {
              tx = away[0].x;
              ty = away[0].y - 4;
            }
          } else {
            const hostIsland = this.level.swampIslands?.find(
              isl => frog.x >= isl.x - 10 && frog.x <= isl.x + isl.width + 10
            );
            if (hostIsland) {
              tx = Math.max(hostIsland.x + 18, Math.min(hostIsland.x + hostIsland.width - 18, tx));
            } else {
              tx = Math.max(frog.homeX - 30, Math.min(frog.homeX + 30, tx));
            }
          }
          frog.facing = tx >= frog.x ? 'right' : 'left';
          frog.targetX = Math.max(80, Math.min(this.level.worldWidth - 80, tx));
          frog.targetY = ty;
          frog.hopProgress = 0;
          frog.homeX = frog.x;
          frog.homeY = frog.y;
          frog.state = 'hopping';
          continue;
        }

        // Proactively spot and snatch any live flying bug passing right overhead!
        let bestBug: NonNullable<typeof this.level.swampBugs>[number] | null = null;
        let bestBugDist = frog.timer <= 0 ? 170 : 105;
        for (const bug of bugs) {
          if (bug.eaten || targetedBugIds.has(bug.id)) continue;
          const bd = Math.hypot(bug.x - frog.x, bug.y - frog.y);
          if (bd < bestBugDist && bug.y < frog.y + 18) {
            bestBugDist = bd;
            bestBug = bug;
          }
        }
        if (bestBug && (frog.timer <= 0.6 || bestBugDist < 85)) {
          frog.facing = bestBug.x >= frog.x ? 'right' : 'left';
          frog.targetBugId = bestBug.id;
          frog.tongueTargetX = bestBug.x;
          frog.tongueTargetY = bestBug.y;
          frog.caughtBugKind = undefined;
          frog.caughtBugVariant = undefined;
          frog.tongueProgress = 0;
          frog.state = 'tongue';
          frog.timer = 0.36;
          targetedBugIds.add(bestBug.id);
          continue;
        }

        if (frog.timer <= 0) {
          const roll = Math.random();
          if (roll < 0.45) {
            frog.state = 'croaking';
            frog.timer = 0.75;
            frog.croakAmount = 0.2;
            const dist = Math.hypot(px - frog.x, py - frog.y);
            if (dist < 420) {
              const vol = Math.max(0.08, (1 - dist / 420) * 0.52);
              audio.playFrogCroak(frog.variantIndex, vol);
            }
          } else {
            // Pick a nearby lily pad (if on water) or short mudbank hop
            let tx = frog.homeX + (Math.random() - 0.5) * 32;
            let ty = frog.homeY;
            if (frog.onWater && lilyPads.length > 1) {
              const nearby = lilyPads.filter(lp => {
                const d = Math.hypot(lp.x - frog.x, lp.y - frog.y);
                return d > 40 && d < 280;
              });
              if (nearby.length > 0) {
                const pick = nearby[Math.floor(Math.random() * nearby.length)];
                tx = pick.x;
                ty = pick.y - 4;
              }
            } else {
              tx = frog.homeX + (Math.random() - 0.5) * 26;
              ty = frog.homeY;
            }
            frog.facing = tx >= frog.x ? 'right' : 'left';
            frog.targetX = tx;
            frog.targetY = ty;
            frog.hopProgress = 0;
            frog.state = 'hopping';
            frog.homeX = frog.x;
            frog.homeY = frog.y;
          }
        }
      } else if (frog.state === 'croaking') {
        frog.timer -= dt;
        frog.croakAmount = Math.max(0, Math.sin(Math.min(1, (0.75 - frog.timer) / 0.75) * Math.PI));
        if (frog.timer <= 0) {
          frog.state = 'idle';
          frog.croakAmount = 0;
          frog.timer = 2.6 + Math.random() * 3.4;
        }
      } else if (frog.state === 'tongue') {
        frog.timer -= dt;
        frog.tongueProgress = Math.max(0, Math.min(1, 1 - frog.timer / 0.36));
        const targetBug = frog.targetBugId
          ? bugs.find(b => b.id === frog.targetBugId && !b.eaten)
          : undefined;
        if (targetBug && frog.tongueProgress < 0.46) {
          frog.tongueTargetX = targetBug.x;
          frog.tongueTargetY = targetBug.y;
          frog.facing = targetBug.x >= frog.x ? 'right' : 'left';
        }
        // Snap and swallow the bug right at peak tongue extension!
        if (targetBug && frog.tongueProgress >= 0.46 && !frog.caughtBugKind) {
          targetBug.eaten = true;
          targetBug.respawnTimer = 6.0 + Math.random() * 4.5;
          frog.caughtBugKind = targetBug.kind;
          frog.caughtBugVariant = targetBug.variantIndex;
          frog.targetBugId = undefined;
          const dist = Math.hypot(px - frog.x, py - frog.y);
          if (dist < 420) {
            audio.playFrogCroak(frog.variantIndex, Math.max(0.08, (1 - dist / 420) * 0.28));
          }
          this.addFloatingText(
            targetBug.kind === 'dragonfly' ? 'ZAP!' : 'SLURP!',
            targetBug.x,
            targetBug.y - 10,
            targetBug.kind === 'dragonfly' ? '#67e8f9' : '#fef08a'
          );
          for (let bp = 0; bp < 6; bp++) {
            this.particles.push({
              x: targetBug.x,
              y: targetBug.y,
              vx: (Math.random() - 0.5) * 75,
              vy: -25 - Math.random() * 45,
              size: 2.3,
              color: targetBug.kind === 'dragonfly' ? '#38bdf8' : '#fef08a',
              life: 0.32,
              maxLife: 0.32,
            });
          }
        }
        if (frog.timer <= 0) {
          frog.state = 'idle';
          frog.tongueProgress = 0;
          frog.targetBugId = undefined;
          frog.tongueTargetX = undefined;
          frog.tongueTargetY = undefined;
          frog.caughtBugKind = undefined;
          frog.caughtBugVariant = undefined;
          frog.timer = 1.9 + Math.random() * 2.6;
        }
      } else if (frog.state === 'hopping') {
        frog.hopProgress += dt * (frog.hopIntoWater ? 1.75 : 1.9);
        if (frog.hopProgress >= 1) {
          frog.x = frog.targetX;
          frog.y = frog.targetY;
          frog.homeX = frog.targetX;
          frog.homeY = frog.targetY;
          frog.hopProgress = 0;
          if (frog.hopIntoWater) {
            frog.hopIntoWater = false;
            frog.onWater = true;
            frog.state = 'swimming';
            frog.swimTimer = 0;
            frog.timer = 1.4 + Math.random() * 1.1;
            this.addFloatingText('PLOP!', frog.x, frog.y - 12, '#a7f3d0');
            for (let sp = 0; sp < 8; sp++) {
              this.particles.push({
                x: frog.x + (Math.random() - 0.5) * 16,
                y: frog.y + 2,
                vx: (Math.random() - 0.5) * 85,
                vy: -42 - Math.random() * 54,
                size: 2.6 + Math.random() * 1.4,
                color: sp % 2 === 0 ? '#ecfeff' : '#86efac',
                life: 0.42,
                maxLife: 0.42,
                gravity: 210,
              });
            }
          } else {
            frog.state = 'idle';
            frog.timer = 2.0 + Math.random() * 2.8;
          }
        } else {
          frog.x = frog.homeX + (frog.targetX - frog.homeX) * frog.hopProgress;
          frog.y = frog.homeY + (frog.targetY - frog.homeY) * frog.hopProgress;
        }
      } else if (frog.state === 'swimming') {
        frog.swimTimer = (frog.swimTimer ?? 0) + dt;
        const predatorClose = reptiles.some(
          r => r.state !== 'defeated' && r.state !== 'resting_on_land' && Math.hypot(r.x - frog.x, r.y - frog.y) < 105
        );
        const coastIsClear = raftDist > 175 && !predatorClose && frog.swimTimer >= 1.2;

        // Soft trailing water-kick droplets while swimming
        if (Math.random() < 0.28) {
          this.particles.push({
            x: frog.x + (frog.facing === 'right' ? -12 : 12) + (Math.random() - 0.5) * 6,
            y: frog.y + 3,
            vx: (frog.facing === 'right' ? -16 : 16) + (Math.random() - 0.5) * 14,
            vy: -10 - Math.random() * 14,
            size: 2.0,
            color: '#a7f3d0',
            life: 0.28,
            maxLife: 0.28,
          });
        }

        if (!coastIsClear) {
          // Paddle smoothly away from the passing raft (and keep inside swamp water band)
          let vx = 0;
          let vy = 0;
          if (hasRaftThreat && raftDist < 220) {
            const dx = frog.x - raftCX;
            const dy = frog.y - raftCY;
            const d = Math.max(1, Math.hypot(dx, dy));
            vx = (dx / d) * 66;
            vy = (dy / d) * 44;
          } else {
            vx = Math.cos(this.time * 1.4 + frog.variantIndex * 1.7) * 42;
            vy = Math.sin(this.time * 1.9 + frog.variantIndex * 1.1) * 20;
          }
          frog.x = Math.max(92, Math.min(this.level.worldWidth - 92, frog.x + vx * dt));
          frog.y = Math.max(waterMinY, Math.min(waterMaxY, frog.y + vy * dt));
          if (Math.abs(vx) > 4) frog.facing = vx >= 0 ? 'right' : 'left';
        } else {
          // Coast is clear! Swim smoothly toward the nearest safe lily pad and climb up to rest peacefully
          const safePads = lilyPads
            .filter(lp => {
              const dRaft = hasRaftThreat ? Math.hypot(lp.x - raftCX, lp.y - raftCY) : 9999;
              return dRaft > 160;
            })
            .sort((a, b) => Math.hypot(a.x - frog.x, a.y - frog.y) - Math.hypot(b.x - frog.x, b.y - frog.y));
          const goalPad = safePads[0];
          const gx = goalPad ? goalPad.x : (frog.padX ?? frog.homeX);
          const gy = goalPad ? goalPad.y - 4 : Math.max(waterMinY, Math.min(waterMaxY, frog.padY ?? frog.homeY));
          const dx = gx - frog.x;
          const dy = gy - frog.y;
          const dist = Math.hypot(dx, dy);
          frog.facing = dx >= 0 ? 'right' : 'left';
          if (dist < 62) {
            // Hop right up onto the lily pad to sit peacefully!
            frog.homeX = frog.x;
            frog.homeY = frog.y;
            frog.targetX = gx;
            frog.targetY = gy;
            frog.padX = gx;
            frog.padY = gy;
            frog.hopIntoWater = false;
            frog.hopProgress = 0;
            frog.onWater = true;
            frog.state = 'hopping';
          } else {
            const swimSpd = 64;
            frog.x += (dx / dist) * swimSpd * dt;
            frog.y = Math.max(waterMinY, Math.min(waterMaxY, frog.y + (dy / dist) * swimSpd * dt));
          }
        }
      }
    }
  }

  // --- Boss Fight: The Ancient Cockatrice ---

  private updateCockatrice(dt: number) {
    const boss = this.level.cockatrice;
    if (!boss || boss.defeatSubState === 'escaped') return;

    boss.animTimer += dt;
    boss.stateTimer += dt;
    if (boss.invulnerableTimer > 0) boss.invulnerableTimer -= dt;
    if (boss.crownHitFlash && boss.crownHitFlash > 0) boss.crownHitFlash = Math.max(0, boss.crownHitFlash - dt);

    // Colossal boss ground footsteps when striding or charging across the arena floor
    if (this.lastBossX !== null && boss.state !== 'defeated' && boss.state !== 'stunned' && boss.state !== 'intro_dialogue') {
      const movedX = Math.abs(boss.x - this.lastBossX);
      const nearGround = boss.y + boss.height >= 400;
      if (nearGround && movedX > 0.9) {
        this.bossStepTimer += dt;
        const isCharge = movedX > 4.2;
        if (this.bossStepTimer >= (isCharge ? 0.25 : 0.42)) {
          this.bossStepTimer = 0;
          audio.playBossStep(isCharge, 0.92);
        }
      }
    }
    this.lastBossX = boss.x;

    // Smooth visual HP bar drain ("slowly, not really that slow, just a little fast")
    if (boss.displayHealth === undefined) {
      boss.displayHealth = boss.health;
    } else if (boss.displayHealth > boss.health) {
      boss.displayHealth = Math.max(boss.health, boss.displayHealth - 95 * dt);
    } else if (boss.displayHealth < boss.health) {
      boss.displayHealth = boss.health;
    }

    // Wing flapping animation
    boss.wingAngle = Math.sin(boss.animTimer * 10) * 0.45;

    // Update bitten land craters lifetime
    if (boss.bittenLandCraters) {
      boss.bittenLandCraters.forEach(crater => {
        crater.timer -= dt;
      });
      boss.bittenLandCraters = boss.bittenLandCraters.filter(c => c.timer > 0);
    }

    // Shake-off charred feathers & scales timer & animation
    if (boss.shakeOffTimer && boss.shakeOffTimer > 0) {
      boss.shakeOffTimer -= dt;
      // High-frequency shake wobble
      boss.x += Math.sin(boss.shakeOffTimer * 45) * 5;
      // Burnt feather & scale particle burst!
      if (Math.random() < 0.8) {
        for (let p = 0; p < 2; p++) {
          this.particles.push({
            x: boss.x + boss.width / 2 + (Math.random() - 0.5) * 120,
            y: boss.y + boss.height / 2 + (Math.random() - 0.5) * 70,
            vx: (Math.random() - 0.5) * 200,
            vy: -Math.random() * 120 - 30,
            size: 3 + Math.random() * 4,
            color: Math.random() > 0.5 ? '#1e293b' : (Math.random() > 0.5 ? '#0f172a' : '#78350f'),
            life: 0.5,
            maxLife: 0.5
          });
        }
      }
      if (boss.shakeOffTimer <= 0) {
        boss.isShakingOff = false;
        boss.burntMarksCount = 0;
        boss.burnIntensity = 0;
        boss.regrowGlowTimer = 2.0;
        // Sparkle regrowth burst!
        for (let sp = 0; sp < 20; sp++) {
          this.particles.push({
            x: boss.x + boss.width / 2 + (Math.random() - 0.5) * 120,
            y: boss.y + boss.height / 2 + (Math.random() - 0.5) * 70,
            vx: (Math.random() - 0.5) * 160,
            vy: (Math.random() - 0.5) * 160,
            size: 3 + Math.random() * 3,
            color: Math.random() > 0.5 ? '#22c55e' : (Math.random() > 0.5 ? '#facc15' : '#38bdf8'),
            life: 0.65,
            maxLife: 0.65
          });
        }
        this.addFloatingText('✨ PRISTINE FEATHERS & SCALES REGROWN! ✨', boss.x + boss.width / 2, boss.y - 30, '#4ade80');
      }
    }
    if (boss.regrowGlowTimer && boss.regrowGlowTimer > 0) {
      boss.regrowGlowTimer -= dt;
    }

    const playerCenter = this.player.x + this.player.width / 2;
    const bossCenter = boss.x + boss.width / 2;
    if (
      boss.state !== 'stunned' &&
      boss.state !== 'clawing' &&
      boss.state !== 'biting_platform' &&
      boss.state !== 'tail_whipping'
    ) {
      boss.facing = playerCenter > bossCenter ? 'right' : 'left';
    }

    // 0. DEFEAT SEQUENCE
    if (boss.state === 'defeated') {
      const prevDefeatTimer = boss.defeatTimer || 0;
      boss.defeatTimer = prevDefeatTimer + dt;
      boss.burnIntensity = 1.0;

      const groundPlat = this.level.platforms.find(p => p.x <= boss.x + boss.width / 2 && p.x + p.width >= boss.x + boss.width / 2 && p.y >= 350) || this.level.platforms[0];
      const targetFloorY = groundPlat ? groundPlat.y - boss.height + 14 : 370;

      if (!boss.defeatSubState || boss.defeatSubState === 'falling') {
        boss.defeatSubState = 'falling';
        boss.wingAngle = Math.sin(boss.animTimer * 8) * 0.25;
        boss.y += 280 * dt;
        if (boss.y >= targetFloorY) {
          boss.y = targetFloorY;
          boss.defeatSubState = 'ground_talk_1';
          boss.defeatTimer = 0;
          boss.dialogueIndex = 0;
          boss.dialogueCharIndex = 0;
          boss.stateTimer = 0;
          boss.dialogueTimer = 0;
          audio.playRockSmash();
          // Ground impact dust
          for (let p = 0; p < 24; p++) {
            this.particles.push({
              x: boss.x + boss.width / 2 + (Math.random() - 0.5) * 120,
              y: targetFloorY + boss.height - 10,
              vx: (Math.random() - 0.5) * 160,
              vy: -Math.random() * 90 - 20,
              size: 4 + Math.random() * 4,
              color: '#64748b',
              life: 0.45,
              maxLife: 0.45,
            });
          }
        }
        return;
      }

      if (boss.defeatSubState === 'ground_talk_1') {
        // Holds upright posture with shocked eyes while screaming "NOOOOOOOOOOO!!!"
        boss.y = targetFloorY;
        boss.wingAngle = Math.sin(boss.animTimer * 6) * 0.22;
        boss.stateTimer += dt;
        boss.dialogueTimer += dt;
        const finalLine = "NOOOOOOOOOOO!!!";
        const isSpeaking = boss.dialogueCharIndex < finalLine.length;
        boss.jawOpen = isSpeaking ? Math.abs(Math.sin(boss.animTimer * 15)) * 0.95 : 0.95;

        if (isSpeaking) {
          if (boss.dialogueTimer > 0.045) {
            boss.dialogueTimer = 0;
            boss.dialogueCharIndex++;
            if (boss.dialogueCharIndex % 2 === 0) {
              audio.playBossDialogueVoice();
            }
          }
        } else {
          // After finishing "NOOOOOOOOOOO!!!", let out a LOUD DEATH CAW and disintegrate into ash & gold dust!
          if (boss.stateTimer > 1.9 || ((this.input.jump || this.input.attack) && boss.stateTimer > 0.35)) {
            boss.defeatSubState = 'exploding_ashes';
            boss.stateTimer = 0;
            boss.defeatTimer = 0;
            boss.ashExplodeFlash = 0.35;
            audio.playCockatriceDeathCaw();
            audio.playRockSmash();
            audio.playEnemyDefeat();

            // Massive disintegration burst of golden crown dust & bright ash chunks!
            const ashPalette = ['#fde047', '#f59e0b', '#ffffff', '#fef08a', '#cbd5e1', '#94a3b8', '#475569'];
            for (let ap = 0; ap < 96; ap++) {
              const angle = Math.random() * Math.PI * 2;
              const speed = 55 + Math.random() * 340;
              this.particles.push({
                x: bossCenter + (Math.random() - 0.5) * 110,
                y: boss.y + boss.height / 2 + (Math.random() - 0.5) * 85,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 75,
                size: 3.5 + Math.random() * 5.5,
                color: ashPalette[Math.floor(Math.random() * ashPalette.length)],
                life: 0.8 + Math.random() * 0.8,
                maxLife: 1.6,
              });
            }
          }
        }
        return;
      }

      if (boss.defeatSubState === 'exploding_ashes') {
        const t = boss.defeatTimer || 0;
        // Ramps up to blinding pure white-gold disintegration flash, then fades back to normal world!
        if (t < 0.55) {
          boss.ashExplodeFlash = Math.min(1, 0.3 + (t / 0.55) * 0.7);
        } else if (t < 0.78) {
          boss.ashExplodeFlash = 1.0;
        } else {
          boss.ashExplodeFlash = Math.max(0, 1.0 - (t - 0.78) / 1.15);
        }

        // Switch to peaceful music right at the peak as he disintegrates completely
        if (prevDefeatTimer < 0.65 && t >= 0.65) {
          this.triggerScreenShake(18, 0.9);
          audio.playMusic('coop');
        }

        // Continuously shed drifting golden & ash disintegration pixels
        if (t < 1.35 && Math.random() < 0.9) {
          for (let a = 0; a < 4; a++) {
            this.particles.push({
              x: bossCenter + (Math.random() - 0.5) * 125,
              y: boss.y + boss.height / 2 + (Math.random() - 0.5) * 90,
              vx: (Math.random() - 0.5) * 145,
              vy: -Math.random() * 105 - 30,
              size: 2.5 + Math.random() * 4.5,
              color: a === 0 ? '#fde047' : Math.random() > 0.45 ? '#cbd5e1' : (Math.random() > 0.5 ? '#64748b' : '#ffffff'),
              life: 0.75 + Math.random() * 0.65,
              maxLife: 1.4,
            });
          }
        }

        if (t >= 2.2) {
          boss.defeatSubState = 'escaped';
          boss.ashExplodeFlash = 0;
          this.callbacks.onStatsUpdate(this.player.health, this.coinsEarnedThisLevel, this.player.stage, this.armorType, this.swordType, this.player.hasShield);
          audio.playBossDefeat();
          audio.playMusic('coop');
          this.callbacks.onSaveDataUpdate?.({ hasCompletedGame: true });
        }
        return;
      }

      return;
    }

    // 1. INTRO DIALOGUE
    if (boss.state === 'intro_dialogue') {
      boss.dialogueTimer += dt;
      const dialogues = [
        "who dares enter my realm?",
        "well.. i guess i need to spice things up!"
      ];
      const currentText = dialogues[boss.dialogueIndex] || '';

      // Beak flap in sync with speech
      const isSpeaking = boss.dialogueCharIndex < currentText.length;
      boss.jawOpen = isSpeaking ? Math.abs(Math.sin(boss.animTimer * 14)) * 0.85 : 0;

      if (isSpeaking) {
        if (boss.dialogueTimer > 0.038) {
          boss.dialogueTimer = 0;
          boss.dialogueCharIndex++;
          if (boss.dialogueCharIndex % 2 === 0) {
            audio.playBossDialogueVoice();
          }
        }
      } else {
        // Line finished typing, generous pause for reading (4.5s)
        if (boss.stateTimer > 4.5) {
          if (boss.dialogueIndex < dialogues.length - 1) {
            boss.dialogueIndex++;
            boss.dialogueCharIndex = 0;
            boss.stateTimer = 0;
            boss.dialogueTimer = 0;
          } else {
            // Intro dialogue complete! Boss waits for Silkie Sam to deliver the shield & sword
            if (this.level.silkieSam && this.level.silkieSam.state === 'waiting') {
              boss.state = 'waiting_for_sam';
              boss.stateTimer = 0;
              this.level.silkieSam.state = 'flying_in';
              this.level.silkieSam.dialogueTimer = 0;
              this.level.silkieSam.dialogueCharIndex = 0;
            } else {
              // If Sam already gave shield or not present, start retro countdown immediately
              boss.state = 'countdown';
              boss.countdownTimer = 3.99;
              boss.countdownText = '3..';
              boss.stateTimer = 0;
              audio.playCountdownPip(3);
            }
          }
        }
      }

      // Quick advance with key press or tap
      if (this.input.jump || this.input.attack || this.input.block) {
        if (boss.dialogueCharIndex < currentText.length) {
          boss.dialogueCharIndex = currentText.length;
        } else if (boss.stateTimer > 0.35) {
          if (boss.dialogueIndex < dialogues.length - 1) {
            boss.dialogueIndex++;
            boss.dialogueCharIndex = 0;
            boss.stateTimer = 0;
            boss.dialogueTimer = 0;
          } else {
            if (this.level.silkieSam && this.level.silkieSam.state === 'waiting') {
              boss.state = 'waiting_for_sam';
              boss.stateTimer = 0;
              this.level.silkieSam.state = 'flying_in';
              this.level.silkieSam.dialogueTimer = 0;
              this.level.silkieSam.dialogueCharIndex = 0;
            } else {
              boss.state = 'countdown';
              boss.countdownTimer = 3.99;
              boss.countdownText = '3..';
              boss.stateTimer = 0;
              audio.playCountdownPip(3);
            }
          }
        }
      }
      return;
    }

    // 1.5. WAITING FOR SAM TO SNEAK IN QUIETLY (Boss turns away gloating high in the sky so he doesn't spot Sam!)
    if (boss.state === 'waiting_for_sam') {
      boss.facing = 'right';
      boss.wingAngle = Math.sin(this.time * 5.2) * 0.2;
      boss.y += (118 - boss.y) * 2.2 * dt;
      boss.x += (760 - boss.x) * 1.8 * dt;
      return;
    }

    // 1.6. RETRO ARCADE COUNTDOWN (3.. -> 2.. -> 1.. -> FIGHT !)
    if (boss.state === 'countdown') {
      boss.countdownTimer = (boss.countdownTimer ?? 3.99) - dt;
      boss.wingAngle = Math.sin(this.time * 8) * 0.28;
      boss.y += (160 - boss.y) * 3.0 * dt;

      if (boss.countdownTimer > 3.0) {
        if (boss.countdownText !== '3..') {
          boss.countdownText = '3..';
          audio.playCountdownPip(3);
        }
      } else if (boss.countdownTimer > 2.0) {
        if (boss.countdownText !== '2..') {
          boss.countdownText = '2..';
          audio.playCountdownPip(2);
        }
      } else if (boss.countdownTimer > 1.0) {
        if (boss.countdownText !== '1..') {
          boss.countdownText = '1..';
          audio.playCountdownPip(1);
        }
      } else if (boss.countdownTimer > 0) {
        if (boss.countdownText !== 'FIGHT !') {
          boss.countdownText = 'FIGHT !';
          audio.playFightFanfare();
        }
      } else {
        // Countdown finished: boss fight officially begins!
        boss.state = 'flying_idle';
        boss.stateTimer = 0;
        boss.phase = 1;
        boss.rageMode = 'sky rage';
        boss.burntMarksCount = 0;
        audio.playCockatriceScreech();
      }
      return;
    }

    // 2. FLYING IDLE (High menacing sky prowl; escalates pace as the battle goes on!)
    if (boss.state === 'flying_idle') {
      boss.crownHitThisAttack = false;
      const done = boss.totalAttacksDone ?? 0;
      if (boss.health <= 65 || done >= 7) {
        boss.phase = 3;
        boss.rageMode = 'max rage';
      } else if (boss.health <= 130 || done >= 3) {
        boss.phase = 2;
        boss.rageMode = 'inferno rage';
      } else {
        boss.phase = 1;
        boss.rageMode = 'sky rage';
      }

      const trackingSpeed = boss.phase === 3 ? 4.3 : (boss.phase === 2 ? 3.6 : 2.9);
      const targetHoverY = 188 + Math.sin(boss.animTimer * 3.1) * 28;
      const targetHoverX = this.player.facing === 'right' ? this.player.x + 210 : this.player.x - 210;
      const clampedX = Math.max(140, Math.min(targetHoverX, this.level.worldWidth - boss.width - 140));

      boss.x += (clampedX - boss.x) * trackingSpeed * dt;
      boss.y += (targetHoverY - boss.y) * (trackingSpeed + 0.5) * dt;

      // Brisk, challenging attack cadence (tuned slightly slower for fair reaction windows)
      const attackWait = boss.phase === 3 ? 0.78 : (boss.phase === 2 ? 0.96 : 1.15);
      if (boss.stateTimer >= attackWait && (!boss.shakeOffTimer || boss.shakeOffTimer <= 0)) {
        boss.stateTimer = 0;
        const aliveSummons = (this.level.enemies || []).filter(e => e.isBossSummon && e.state !== 'defeated');
        const attacksSinceSummon = boss.attacksSinceSummon ?? 0;
        const standingPlat = this.level.platforms.find(p => playerCenter >= p.x - 30 && playerCenter <= p.x + p.width + 30) || this.level.platforms[0];

        if (done >= 2 && aliveSummons.length === 0 && attacksSinceSummon >= 4) {
          // 0. SUMMON ATTACK (Wolves -> Foxes -> Snakes -> Bears)
          boss.attacksSinceSummon = 0;
          boss.totalAttacksDone = done + 1;
          boss.lastAttackType = 'summon';
          const wave = (boss.summonWaveIndex ?? 0) % 4;
          boss.summonWaveType = wave === 0 ? 'wolf' : (wave === 1 ? 'fox' : (wave === 2 ? 'snake' : 'bear'));
          boss.state = 'prepare_summon';
          audio.playCockatriceScreech();
        } else {
          boss.attacksSinceSummon = attacksSinceSummon + 1;
          boss.totalAttacksDone = done + 1;

          // First 2 attacks are always locked-crown pressure attacks (Fire Beam, Stomp, or 360 Tail Whip)
          // so the player must survive real boss hazards before an opening arrives!
          const pool = done < 2
            ? ['inferno', 'stomp', 'tail_whip']
            : ['inferno', 'stomp', 'tail_whip', 'claw', 'bite'];
          const filtered = pool.filter(a => a !== boss.lastAttackType);
          const chosen = filtered[Math.floor(Math.random() * filtered.length)] || 'claw';
          boss.lastAttackType = chosen;

          if (chosen === 'inferno') {
            // 1. INFERNO FIRE BEAM (CROWN LOCKED — BLOCK WITH SHIELD!)
            boss.state = 'prepare_fire';
            boss.fireAttackType = 'inferno';
            audio.playBossFireWindup();
            this.addFloatingText('🔥 FIRE BEAM! HOLD SHIELD! 🔥', boss.x + boss.width / 2, boss.y - 24, '#fb923c');
          } else if (chosen === 'bite') {
            // 2. FANG BITE LUNGE (CROWN VULNERABLE DURING THE BITE!)
            boss.state = 'prepare_bite';
            boss.bitePlatformId = standingPlat.id;
            boss.biteTargetX = Math.max(standingPlat.x + 80, Math.min(standingPlat.x + standingPlat.width - 80, playerCenter));
            boss.biteTargetY = standingPlat.y;
            boss.biteTelegraphTimer = boss.phase === 3 ? 0.60 : (boss.phase === 2 ? 0.68 : 0.78);
            audio.playBossBiteCrunch();
            this.addFloatingText('🦷 FANG BITE! JUMP FOR HIS CROWN! 👑', boss.x + boss.width / 2, boss.y - 24, '#fde047');
          } else if (chosen === 'claw') {
            // 3. CLAW SLASH SWOOP (CROWN VULNERABLE DURING THE SLASH!)
            boss.state = 'prepare_claw';
            boss.bitePlatformId = standingPlat.id;
            boss.biteTargetX = playerCenter;
            boss.biteTargetY = standingPlat.y;
            audio.playBossBiteCrunch();
            this.addFloatingText('⚡ CLAW SLASH! JUMP FOR HIS CROWN! 👑', boss.x + boss.width / 2, boss.y - 24, '#fde047');
          } else if (chosen === 'tail_whip') {
            // 4. 360° TAIL WHIP (CROWN LOCKED — JUMP OVER THE SWEEP!)
            boss.state = 'prepare_tail_whip';
            boss.bitePlatformId = standingPlat.id;
            boss.biteTargetX = Math.max(standingPlat.x + 120, Math.min(standingPlat.x + standingPlat.width - 120, playerCenter));
            boss.biteTargetY = standingPlat.y;
            audio.playCockatriceScreech();
            this.addFloatingText('🌀 360° TAIL WHIP! JUMP! 🌀', boss.x + boss.width / 2, boss.y - 24, '#38bdf8');
          } else {
            // 5. CRUSHING STOMP (CROWN LOCKED — DODGE & JUMP SHOCKWAVES!)
            boss.state = 'prepare_stomp';
            boss.bitePlatformId = standingPlat.id;
            boss.biteTargetX = Math.max(standingPlat.x + 80, Math.min(standingPlat.x + standingPlat.width - 80, playerCenter));
            boss.biteTargetY = standingPlat.y;
            boss.biteTelegraphTimer = boss.phase === 3 ? 0.60 : (boss.phase === 2 ? 0.70 : 0.82);
            audio.playCockatriceScreech();
            this.addFloatingText('💥 CRUSHING STOMP! DODGE! 💥', boss.x + boss.width / 2, boss.y - 24, '#f87171');
          }
        }
      }
    }

    // 2.5. PREPARE & EXECUTE SUMMON ATTACK (WOLVES -> FOXES -> SNAKES -> BEARS)
    else if (boss.state === 'prepare_summon') {
      const wave = (boss.summonWaveIndex ?? 0) % 4;
      const waveType = wave === 0 ? 'wolf' : (wave === 1 ? 'fox' : (wave === 2 ? 'snake' : 'bear'));
      boss.summonWaveType = waveType;

      // Hover high & center while channeling summons
      const centerArenaX = this.level.worldWidth / 2 - boss.width / 2;
      boss.x += (centerArenaX - boss.x) * 4.0 * dt;
      boss.y += (105 - boss.y) * 4.0 * dt;
      boss.wingAngle = Math.sin(this.time * 18) * 0.65;
      boss.jawOpen = 0.75;

      if (boss.stateTimer < dt * 2) {
        audio.playCockatriceScreech();
      }

      // Ground summoning sparkles
      if (Math.random() < 0.75) {
        const offsets = waveType === 'bear' ? [-260, 260] : [-320, 0, 320];
        const ox = offsets[Math.floor(Math.random() * offsets.length)];
        const sx = Math.max(80, Math.min(this.level.worldWidth - 80, this.level.worldWidth / 2 + ox));
        this.particles.push({
          x: sx + (Math.random() - 0.5) * 44,
          y: 458,
          vx: (Math.random() - 0.5) * 40,
          vy: -Math.random() * 110 - 30,
          size: 3.5 + Math.random() * 3,
          color: waveType === 'snake' ? (Math.random() > 0.5 ? '#22c55e' : '#a3e635') : (Math.random() > 0.5 ? '#c084fc' : '#f43f5e'),
          life: 0.45,
          maxLife: 0.45
        });
      }

      if (boss.stateTimer >= 1.15) {
        const groundY = 460;
        const pCenterX = this.player.x + this.player.width / 2;
        const baseOffsets = waveType === 'bear' ? [-280, 280] : [-340, 20, 340];

        if (!this.level.enemies) this.level.enemies = [];

        baseOffsets.forEach((offset, idx) => {
          let spawnX = Math.max(80, Math.min(this.level.worldWidth - 120, this.level.worldWidth / 2 + offset));
          // Keep fair distance from player so summoned beast never overlaps player on spawn frame
          if (Math.abs(spawnX - pCenterX) < 140) {
            spawnX = pCenterX < this.level.worldWidth / 2
              ? Math.min(this.level.worldWidth - 120, pCenterX + 180)
              : Math.max(80, pCenterX - 180);
          }

          const isBear = waveType === 'bear';
          const isFox = waveType === 'fox';
          const isSnake = waveType === 'snake';
          const eWidth = isBear ? 48 : (isFox ? 38 : (isSnake ? 38 : 36));
          const eHeight = isBear ? 36 : (isFox ? 22 : (isSnake ? 14 : 24));
          const eHealth = isBear ? 6 : (isFox ? 4 : (isSnake ? 3 : 4));
          const eSpeed = isBear ? 1.0 : (isFox ? 1.75 : (isSnake ? 1.5 : 1.25));
          const eDamage = isBear ? 2 : 1;

          const summonedEnemy: Enemy = {
            id: `boss_summon_${waveType}_${Date.now()}_${idx}`,
            type: waveType,
            x: spawnX,
            y: groundY - eHeight,
            vx: spawnX > pCenterX ? -eSpeed : eSpeed,
            vy: 0,
            width: eWidth,
            height: eHeight,
            patrolLeft: 40,
            patrolRight: this.level.worldWidth - 40,
            facing: spawnX > pCenterX ? 'left' : 'right',
            health: eHealth,
            maxHealth: eHealth,
            speed: eSpeed,
            damage: eDamage,
            state: 'chase',
            detectionRadius: 1600,
            isGrounded: true,
            animTimer: 0,
            hurtTimer: 0,
            isBossSummon: true,
          };
          this.level.enemies!.push(summonedEnemy);

          // Spawn burst VFX
          for (let sp = 0; sp < 14; sp++) {
            this.particles.push({
              x: spawnX + eWidth / 2,
              y: groundY - eHeight / 2,
              vx: (Math.random() - 0.5) * 180,
              vy: -Math.random() * 140 - 20,
              size: 4,
              color: isSnake ? (sp % 2 === 0 ? '#22c55e' : '#facc15') : (sp % 2 === 0 ? '#c084fc' : '#facc15'),
              life: 0.55,
              maxLife: 0.55
            });
          }
        });

        if (waveType === 'wolf') audio.playWolfHowl();
        else if (waveType === 'fox') audio.playFoxBark();
        else if (waveType === 'snake') audio.playSnakeHiss();
        else audio.playBearRoar();

        boss.summonWaveIndex = (wave + 1) % 4;
        boss.state = 'waiting_summons';
        boss.stateTimer = 0;
        boss.jawOpen = 0;
      }
    }

    // 2.6. WAITING FOR SUMMONS (Boss stays passive and does nothing until all summoned enemies are defeated!)
    else if (boss.state === 'waiting_summons') {
      const centerArenaX = this.level.worldWidth / 2 - boss.width / 2;
      const hoverY = 95 + Math.sin(boss.animTimer * 2.2) * 14;
      boss.x += (centerArenaX - boss.x) * 2.0 * dt;
      boss.y += (hoverY - boss.y) * 2.5 * dt;
      boss.wingAngle = Math.sin(boss.animTimer * 6) * 0.25;
      boss.jawOpen = 0;

      const aliveSummons = (this.level.enemies || []).filter(e => e.isBossSummon && e.state !== 'defeated');
      if (aliveSummons.length === 0) {
        boss.state = 'flying_idle';
        boss.stateTimer = 0;
        boss.summonWaveType = undefined;
        audio.playPowerUp();
        this.addFloatingText('★ SUMMONED PACK DEFEATED! ★', bossCenter, boss.y - 24, '#4ade80');
      }
    }

    // 3. PREPARE FIRE (INFERNO FLAME ONLY — Fireball attack removed!)
    else if (boss.state === 'prepare_fire') {
      if (boss.stateTimer < dt * 2) {
        audio.playBossFireWindup();
      }
      boss.jawOpen = Math.min(1, boss.stateTimer / 0.6);
      const mouthX = boss.facing === 'right' ? boss.x + boss.width - 25 : boss.x + 25;
      const mouthY = boss.y + 60;
      if (Math.random() < 0.75) {
        this.particles.push({
          x: mouthX + (Math.random() - 0.5) * 24,
          y: mouthY + (Math.random() - 0.5) * 24,
          vx: (Math.random() - 0.5) * 80,
          vy: -Math.random() * 50,
          size: 4 + Math.random() * 4,
          color: Math.random() > 0.5 ? '#f97316' : '#facc15',
          life: 0.35,
          maxLife: 0.35
        });
      }

      const windupDuration = boss.phase === 3 ? 0.66 : (boss.phase === 2 ? 0.75 : 0.85);
      if (boss.stateTimer >= windupDuration) {
        boss.stateTimer = 0;
        boss.state = 'inferno_flame';
        boss.infernoFlameTimer = 4.5;
        boss.infernoFlameDuration = 4.5;
        boss.infernoFlameBlockedTime = 0;
        audio.playBossFireShoot();
      }
    }

    // 3.5. Fireball attack removed — redirect cleanly to flying_idle if ever entered
    else if (boss.state === 'shooting_fire') {
      boss.fireProjectiles = [];
      boss.state = 'flying_idle';
      boss.stateTimer = 0;
      boss.jawOpen = 0;
    }

    // 4. INFERNO FLAME (5-SECOND CONTINUOUS ROARING FLAME STREAM)
    else if (boss.state === 'inferno_flame') {
      boss.infernoFlameTimer = Math.max(0, (boss.infernoFlameTimer ?? 5.0) - dt);
      boss.jawOpen = 1.0;
      boss.wingAngle = Math.sin(this.time * 18) * 0.45;

      const pCenterX = this.player.x + this.player.width / 2;
      const pCenterY = this.player.y + this.player.height / 2;

      // Cockatrice faces player when projecting inferno flame
      if (pCenterX < boss.x + boss.width / 2) {
        boss.facing = 'left';
      } else {
        boss.facing = 'right';
      }

      const mouthX = boss.facing === 'right' ? boss.x + boss.width - 25 : boss.x + 25;
      const mouthY = boss.y + 60;
      const dir = boss.facing === 'right' ? 1 : -1;

      const dx = pCenterX - mouthX;
      const dy = pCenterY - mouthY;
      const angle = Math.atan2(dy, dx);
      const dist = Math.hypot(dx, dy);

      // Spawn streaming fire ember particles at a smooth particle budget
      if (Math.random() < 0.75) {
        const distAlong = Math.random() * Math.min(dist + 60, 1000);
        const lateralSpread = (Math.random() - 0.5) * (18 + distAlong * 0.08);
        const perpX = -Math.sin(angle) * lateralSpread;
        const perpY = Math.cos(angle) * lateralSpread;
        const speed = Math.random() * 320 + 400;

        this.particles.push({
          x: mouthX + Math.cos(angle) * distAlong + perpX,
          y: mouthY + Math.sin(angle) * distAlong + perpY,
          vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 40,
          vy: Math.sin(angle) * speed + (Math.random() - 0.5) * 40,
          size: 4 + Math.random() * 5,
          color: Math.random() > 0.4 ? (Math.random() > 0.5 ? '#f97316' : '#facc15') : (Math.random() > 0.3 ? '#ef4444' : '#ffffff'),
          life: 0.40,
          maxLife: 0.40,
        });
      }

      // Check collision with player along directional flame beam
      const isPlayerInFront = dir > 0 ? (pCenterX >= mouthX - 30) : (pCenterX <= mouthX + 30);
      const isWithinBeamReach = dist < 1300;
      const perpDist = Math.abs(-Math.sin(angle) * (pCenterX - mouthX) + Math.cos(angle) * (pCenterY - mouthY));
      const flameRadiusAtPlayer = 65 + dist * 0.08;
      const isPlayerInBeam = isPlayerInFront && isWithinBeamReach && perpDist < flameRadiusAtPlayer;

      if (isPlayerInBeam) {
        if (this.player.isBlocking && this.hasShield) {
          // BLOCKING WITH SHIELD (Holding S or Down Arrow)
          boss.infernoFlameBlockedTime = (boss.infernoFlameBlockedTime ?? 0) + dt;
          this.callbacks.onActionStat?.('projectilesDeflected');

          // Deflection sparks bursting from the shield
          if (Math.random() < 0.55) {
            const shieldEdgeX = dir > 0 ? this.player.x : this.player.x + this.player.width;
            this.particles.push({
              x: shieldEdgeX,
              y: pCenterY + (Math.random() - 0.5) * 35,
              vx: -dir * (Math.random() * 180 + 90),
              vy: (Math.random() - 0.5) * 160,
              size: 3.5 + Math.random() * 3,
              color: Math.random() > 0.4 ? '#38bdf8' : '#fef08a',
              life: 0.32,
              maxLife: 0.32,
            });
          }

          if (Math.floor(boss.stateTimer * 4) !== Math.floor((boss.stateTimer - dt) * 4)) {
            audio.playFireDeflect();
          }
        } else {
          // NOT BLOCKING: Inferno flame engulfs and damages player!
          if (this.player.invulnerableTimer <= 0) {
            this.takeDamage(1.5, dir, 'cockatrice_fire', 'burned');
            audio.playBossFireShoot();
          }
        }
      }

      // After 5 seconds: "and then he stops"
      if (boss.infernoFlameTimer <= 0) {
        boss.state = 'flying_idle';
        boss.stateTimer = 0;
        boss.jawOpen = 0;
        audio.playRockSmash();

        const blockedTime = boss.infernoFlameBlockedTime ?? 0;
        const totalDuration = boss.infernoFlameDuration ?? 5.0;
        const successfullyBlockedEntireAttack = blockedTime >= (totalDuration * 0.70);

        if (successfullyBlockedEntireAttack && this.hasShield) {
          audio.playFireDeflect();
          this.addFloatingText('🛡️ PERFECT FLAME BLOCK! 🛡️', this.player.x + this.player.width / 2, this.player.y - 32, '#38bdf8');
        } else {
          this.addFloatingText('✨ INFERNO FLAME EXTINGUISHED! ✨', this.player.x + this.player.width / 2, this.player.y - 28, '#4ade80');
        }
        // Billowing smoke puffs from mouth
        for (let sm = 0; sm < 14; sm++) {
          this.particles.push({
            x: mouthX + (Math.random() - 0.5) * 30,
            y: mouthY + (Math.random() - 0.5) * 20,
            vx: dir * (Math.random() * 80 + 30),
            vy: -Math.random() * 60 - 10,
            size: 4 + Math.random() * 5,
            color: '#64748b',
            life: 0.5,
            maxLife: 0.5,
          });
        }
      }
    }

    // 4.8. PREPARE BITE ATTACK (Coils low with jaws snapping — crown opens as soon as he lunges!)
    else if (boss.state === 'prepare_bite') {
      boss.jawOpen = 0.7 + Math.sin(boss.stateTimer * 22) * 0.22;
      boss.wingAngle = Math.sin(boss.stateTimer * 16) * 0.48;
      const sideOffset = boss.facing === 'right' ? -155 : 155;
      const approachX = Math.max(90, Math.min(this.level.worldWidth - boss.width - 90, playerCenter + sideOffset - boss.width / 2));
      const approachY = boss.biteTargetY - boss.height + 4;
      boss.x += (approachX - boss.x) * 6.4 * dt;
      boss.y += (approachY - boss.y) * 6.4 * dt;
      boss.biteTargetX = playerCenter;

      const windupDur = boss.phase === 3 ? 0.60 : (boss.phase === 2 ? 0.68 : 0.78);
      if (boss.stateTimer >= windupDur) {
        boss.facing = playerCenter >= boss.x + boss.width / 2 ? 'right' : 'left';
        boss.state = 'biting_platform';
        boss.bitePlatformId = 'bite_ready';
        boss.crownHitThisAttack = false;
        boss.stateTimer = 0;
        audio.playBossBiteCrunch();
      }
    }

    // 4.9. BITING LUNGE (Ferocious low fang chomp — CROWN IS VULNERABLE NOW!)
    else if (boss.state === 'biting_platform') {
      const dir = boss.facing === 'right' ? 1 : -1;
      const lungeSpeed = boss.phase === 3 ? 405 : (boss.phase === 2 ? 375 : 345);
      if (boss.stateTimer < 0.44) {
        boss.jawOpen = 1.0;
        boss.x = Math.max(70, Math.min(this.level.worldWidth - boss.width - 70, boss.x + dir * lungeSpeed * dt));
        boss.y += (boss.biteTargetY - boss.height + 34 - boss.y) * 14 * dt;

        // Active fang contact while lunging forward
        const beakX = dir > 0 ? boss.x + boss.width + 14 : boss.x - 14;
        const beakY = boss.y + boss.height * 0.58;
        const pCenterX = this.player.x + this.player.width / 2;
        const pCenterY = this.player.y + this.player.height / 2;
        if (Math.hypot(beakX - pCenterX, beakY - pCenterY) < 68 && this.player.invulnerableTimer <= 0) {
          if (this.player.isBlocking) {
            audio.playFireDeflect();
            this.player.vx = dir * 180;
            this.addFloatingText('BLOCKED FANGS!', pCenterX, this.player.y - 20, '#38bdf8');
          } else {
            this.takeDamage(1.5, dir, 'cockatrice_boss', 'mauled');
          }
        }
      } else if (boss.stateTimer < 0.90) {
        // Jaws slam shut with crunch & brief reachable recovery pause right above the floor
        boss.y += (boss.biteTargetY - boss.height + 34 - boss.y) * 10 * dt;
        if (boss.bitePlatformId !== 'bite_snapped') {
          boss.bitePlatformId = 'bite_snapped';
          audio.playBossBiteCrunch();
          this.triggerScreenShake(8.5, 0.28);
          const beakX = dir > 0 ? boss.x + boss.width + 14 : boss.x - 14;
          const beakY = boss.y + boss.height * 0.58;
          for (let sp = 0; sp < 16; sp++) {
            this.particles.push({
              x: beakX + (Math.random() - 0.5) * 32,
              y: beakY + (Math.random() - 0.5) * 22,
              vx: dir * (70 + Math.random() * 160),
              vy: -45 - Math.random() * 95,
              size: 3.5,
              color: sp % 2 === 0 ? '#facc15' : '#ef4444',
              life: 0.38,
              maxLife: 0.38,
            });
          }
          const pCenterX = this.player.x + this.player.width / 2;
          const pCenterY = this.player.y + this.player.height / 2;
          if (Math.hypot(beakX - pCenterX, beakY - pCenterY) < 84 && this.player.invulnerableTimer <= 0) {
            if (this.player.isBlocking) {
              audio.playFireDeflect();
              this.player.vx = dir * 180;
              this.addFloatingText('BLOCKED BITE!', pCenterX, this.player.y - 20, '#38bdf8');
            } else {
              this.takeDamage(1.5, dir, 'cockatrice_boss', 'mauled');
            }
          }
        }
        boss.jawOpen = 0.15;
      } else {
        boss.y -= 175 * dt;
        if (boss.stateTimer >= 1.16) {
          boss.state = 'flying_idle';
          boss.stateTimer = 0;
        }
      }
    }

    // 5. STOMP ATTACK (CROWN LOCKED!)
    else if (boss.state === 'prepare_stomp') {
      boss.jawOpen = 0.45;
      boss.wingAngle = Math.sin(boss.stateTimer * 15) * 0.45;
      // Continuously tracks player's horizontal position during early windup so you have to keep moving!
      if (boss.stateTimer < 0.42) {
        boss.biteTargetX = Math.max(90, Math.min(this.level.worldWidth - 90, playerCenter));
      }
      boss.x += (boss.biteTargetX - boss.width / 2 - boss.x) * 6.8 * dt;
      boss.y += (boss.biteTargetY - 220 - boss.y) * 6.5 * dt;

      const stompDuration = boss.phase === 3 ? 0.60 : (boss.phase === 2 ? 0.70 : 0.82);
      if (boss.stateTimer >= stompDuration) {
        boss.state = 'stomping_platform';
        boss.stateTimer = 0;
      }
    }

    // 6. STOMPING LAND PLATFORM (IMPACT & FAST DUAL GROUND SHOCKWAVES — CROWN LOCKED!)
    else if (boss.state === 'stomping_platform') {
      if (boss.stateTimer < 0.20) {
        // Massive talons slamming down with ferocious speed
        boss.y += (boss.biteTargetY - boss.height + 25 - boss.y) * 22 * dt;
      } else if (boss.stateTimer < 0.36) {
        if (!boss.bitePlatformId?.startsWith('impact_done')) {
          boss.bitePlatformId = 'impact_done';
          audio.playBossBiteCrunch();
          audio.playRockSmash();
          this.triggerScreenShake(13.5, 0.46);

          // Spawn crater on this land platform
          if (!boss.bittenLandCraters) boss.bittenLandCraters = [];
          boss.bittenLandCraters.push({
            x: boss.biteTargetX,
            y: boss.biteTargetY,
            width: 170,
            timer: 7.0
          });

          // Burst dirt clods, grass clumps, and rock debris!
          for (let pIdx = 0; pIdx < 36; pIdx++) {
            const isGrass = pIdx % 3 === 0;
            const isStone = pIdx % 4 === 0;
            this.particles.push({
              x: boss.biteTargetX + (Math.random() - 0.5) * 120,
              y: boss.biteTargetY + Math.random() * 8,
              vx: (Math.random() - 0.5) * 280,
              vy: -Math.random() * 220 - 45,
              size: 4 + Math.random() * 5,
              color: isGrass ? '#22c55e' : (isStone ? '#64748b' : '#78350f'),
              life: 0.65,
              maxLife: 0.65
            });
          }

          // Fast dual ground shockwaves travelling left and right across the arena!
          if (!boss.shockwaves) boss.shockwaves = [];
          const swSpeed = boss.phase === 3 ? 330 : (boss.phase === 2 ? 300 : 275);
          boss.shockwaves.push({
            x: boss.biteTargetX - 30,
            y: boss.biteTargetY - 10,
            vx: -swSpeed,
            radius: 24,
            timer: 1.9
          });
          boss.shockwaves.push({
            x: boss.biteTargetX + 30,
            y: boss.biteTargetY - 10,
            vx: swSpeed,
            radius: 24,
            timer: 1.9
          });

          // Direct stomp hit check
          if (
            Math.abs(playerCenter - boss.biteTargetX) < 92 &&
            Math.abs((this.player.y + this.player.height) - boss.biteTargetY) < 42
          ) {
            this.takeDamage(2, this.player.x > boss.biteTargetX ? 1 : -1, 'cockatrice_boss', 'squashed');
          }
        }
      } else {
        boss.y -= 180 * dt;
        if (boss.stateTimer >= 0.94) {
          boss.state = 'flying_idle';
          boss.stateTimer = 0;
        }
      }
    }

    // 7. PREPARE CLAW ATTACK (Swoops into position — crown opens as soon as he slashes!)
    else if (boss.state === 'prepare_claw') {
      const sideOffset = playerCenter < this.level.worldWidth / 2 ? 235 : -235;
      const flySide = Math.max(85, Math.min(this.level.worldWidth - boss.width - 85, playerCenter + sideOffset - boss.width / 2));
      boss.x += (flySide - boss.x) * 5.0 * dt;
      boss.y += (boss.biteTargetY - boss.height + 10 - boss.y) * 5.0 * dt;
      boss.wingAngle = Math.sin(boss.stateTimer * 14) * 0.55;

      const clawWindup = boss.phase === 3 ? 0.60 : (boss.phase === 2 ? 0.68 : 0.78);
      if (boss.stateTimer >= clawWindup) {
        boss.facing = playerCenter >= boss.x + boss.width / 2 ? 'right' : 'left';
        boss.state = 'clawing';
        boss.crownHitThisAttack = false;
        boss.stateTimer = 0;
        audio.playBossFireShoot();
      }
    }

    // 8. CLAWING (FAST LOW SWOOPING CLAW SLASH — CROWN IS VULNERABLE NOW!)
    else if (boss.state === 'clawing') {
      const dir = boss.facing === 'right' ? 1 : -1;
      const slashSpeed = boss.phase === 3 ? 475 : (boss.phase === 2 ? 445 : 410);
      boss.x = Math.max(70, Math.min(this.level.worldWidth - boss.width - 70, boss.x + dir * slashSpeed * dt));
      const targetSlashY = boss.biteTargetY - boss.height + 32;
      boss.y += (targetSlashY - boss.y) * 12 * dt;
      boss.wingAngle = Math.sin(boss.stateTimer * 18) * 0.5;

      // Spawn crimson claw slash trail
      if (!boss.slashTrails) boss.slashTrails = [];
      if (Math.random() < 0.45) {
        boss.slashTrails.push({
          x: boss.x + (dir > 0 ? boss.width - 10 : 10),
          y: boss.y + boss.height * 0.72,
          vx: dir * 210,
          timer: 0.30
        });
      }

      // Check talon slash collision with player (lower body/claws hit — jumping over to hit the crown dodges it!)
      const clawX = boss.x + boss.width / 2 + dir * 22;
      const clawY = boss.y + boss.height * 0.72;
      const pCenterX = this.player.x + this.player.width / 2;
      const pCenterY = this.player.y + this.player.height / 2;
      const distToClaws = Math.hypot(clawX - pCenterX, clawY - pCenterY);
      if (distToClaws < 82 && this.player.invulnerableTimer <= 0) {
        if (this.player.isBlocking) {
          audio.playFireDeflect();
          this.player.vx = dir * 210;
          this.addFloatingText('BLOCKED CLAWS!', pCenterX, this.player.y - 20, '#38bdf8');
        } else {
          this.takeDamage(1.5, dir, 'cockatrice_boss', 'mauled');
        }
      }

      if (boss.stateTimer >= 0.96) {
        boss.state = 'flying_idle';
        boss.stateTimer = 0;
      }
    }

    // 9. PREPARE PECK ATTACK
    else if (boss.state === 'prepare_peck') {
      const approachX = boss.facing === 'right' ? this.player.x - 110 : this.player.x + 110;
      boss.x += (approachX - boss.x) * 4 * dt;
      boss.y += (this.player.y - 40 - boss.y) * 4 * dt;
      boss.jawOpen = 0.3;

      if (boss.stateTimer >= 0.85) {
        boss.state = 'pecking';
        boss.stateTimer = 0;
      }
    }

    // 10. PECKING (RAPID BEAK STABS)
    else if (boss.state === 'pecking') {
      const peckCycle = boss.stateTimer % 0.28;
      boss.jawOpen = peckCycle < 0.14 ? 0.9 : 0.1;
      const dir = boss.facing === 'right' ? 1 : -1;

      if (peckCycle < 0.05 && boss.stateTimer < 0.84) {
        audio.playBossBiteCrunch();
        const beakX = dir > 0 ? boss.x + boss.width : boss.x;
        const beakY = boss.y + 60;
        const pCenterX = this.player.x + this.player.width / 2;
        const pCenterY = this.player.y + this.player.height / 2;

        if (Math.hypot(beakX - pCenterX, beakY - pCenterY) < 65 && this.player.invulnerableTimer <= 0) {
          if (this.player.isBlocking) {
            audio.playFireDeflect();
          } else {
            this.takeDamage(1, dir, 'cockatrice_boss', 'mauled');
          }
        }
      }

      if (boss.stateTimer >= 0.88) {
        boss.state = 'flying_idle';
        boss.stateTimer = 0;
      }
    }

    // 11. PREPARE TAIL WHIP (360 FLOOR SWEEP — CROWN LOCKED!)
    else if (boss.state === 'prepare_tail_whip') {
      if (boss.stateTimer < 0.36) {
        boss.biteTargetX = Math.max(120, Math.min(this.level.worldWidth - 120, playerCenter));
      }
      boss.x += (boss.biteTargetX - boss.width / 2 - boss.x) * 6.5 * dt;
      boss.y += (boss.biteTargetY - boss.height + 24 - boss.y) * 6.5 * dt;

      const tailWindup = boss.phase === 3 ? 0.58 : (boss.phase === 2 ? 0.66 : 0.76);
      if (boss.stateTimer >= tailWindup) {
        boss.state = 'tail_whipping';
        boss.bitePlatformId = 'tail_spin_start';
        boss.stateTimer = 0;
        audio.playCockatriceScreech();
        this.triggerScreenShake(7, 0.25);
      }
    }

    // 12. TAIL WHIP (360° FLOOR SWEEP + TWIN WIND GUSTS — CROWN LOCKED!)
    else if (boss.state === 'tail_whipping') {
      boss.wingAngle = Math.sin(boss.stateTimer * 18) * 0.72;

      // Launch twin sweeping ground gusts on spin start so player must time a clean jump!
      if (boss.bitePlatformId === 'tail_spin_start') {
        boss.bitePlatformId = 'tail_spinning';
        if (!boss.shockwaves) boss.shockwaves = [];
        const gustSpeed = boss.phase === 3 ? 335 : 295;
        const bCx = boss.x + boss.width / 2;
        boss.shockwaves.push({
          x: bCx - 45,
          y: boss.biteTargetY - 10,
          vx: -gustSpeed,
          radius: 19,
          timer: 1.35
        });
        boss.shockwaves.push({
          x: bCx + 45,
          y: boss.biteTargetY - 10,
          vx: gustSpeed,
          radius: 19,
          timer: 1.35
        });
      }

      // Whirlwind dust particles
      if (Math.random() < 0.75) {
        const sweepAngle = boss.stateTimer * 16;
        this.particles.push({
          x: boss.x + boss.width / 2 + Math.cos(sweepAngle) * 110,
          y: boss.y + boss.height - 12 + Math.sin(sweepAngle) * 22,
          vx: Math.cos(sweepAngle) * 165,
          vy: -35,
          size: 4,
          color: Math.random() > 0.45 ? '#38bdf8' : '#fde047',
          life: 0.3,
          maxLife: 0.3
        });
      }

      // Check grounded player hit within 360° tail sweep radius
      const pCenterX = this.player.x + this.player.width / 2;
      const bCenterX = boss.x + boss.width / 2;
      const dist = Math.abs(pCenterX - bCenterX);

      if (dist < 175 && this.player.isGrounded && this.player.invulnerableTimer <= 0) {
        this.takeDamage(1.5, pCenterX > bCenterX ? 1 : -1, 'cockatrice_boss', 'mauled');
      }

      if (boss.stateTimer >= 0.85) {
        boss.state = 'flying_idle';
        boss.stateTimer = 0;
      }
    }

    // 7. STUNNED (KNOCKED DOWN! 3 HITS NEEDED BEFORE IT WAKES UP!)
    else if (boss.state === 'stunned') {
      boss.stunTimer += dt;
      boss.jawOpen = 0.3;

      const groundPlat = this.level.platforms.find(p => p.x <= boss.x + boss.width / 2 && p.x + p.width >= boss.x + boss.width / 2 && p.y >= 350) || this.level.platforms[0];
      const targetY = groundPlat.y - boss.height + 12;
      // Smooth brisk descent onto ground instead of instant teleport
      if (boss.y < targetY) {
        boss.y = Math.min(targetY, boss.y + Math.max(240, (targetY - boss.y) * 6.5) * dt);
      } else {
        boss.y = targetY;
      }

      // Dizzy cartoon stars circling head
      if (Math.random() < 0.3) {
        const starAngle = boss.animTimer * 6;
        this.particles.push({
          x: bossCenter + Math.cos(starAngle) * 32,
          y: boss.y - 10 + Math.sin(starAngle) * 12,
          vx: 0,
          vy: -6,
          size: 4,
          color: '#facc15',
          life: 0.45,
          maxLife: 0.45
        });
      }

      // Check player jump stomp bounce on stunned boss's GOLD CROWN!
      const pCenterX = this.player.x + this.player.width / 2;
      const crownBox = this.getCockatriceCrownBox(boss);
      const isAboveCrown = (
        this.player.vy > 0 &&
        pCenterX >= crownBox.x - 24 &&
        pCenterX <= crownBox.x + crownBox.width + 24 &&
        this.player.y + this.player.height >= crownBox.y - 12 &&
        this.player.y + this.player.height <= crownBox.y + crownBox.height + 24
      );

      if (isAboveCrown) {
        this.player.vy = -440; // High bounce for consecutive crown stomps
        this.player.isJumping = true;
        this.player.jumpTime = 0.1;
        this.hitCockatriceGoldCrown(boss);
      }

      if (boss.stunTimer >= boss.maxStunTime) {
        boss.state = 'flying_idle';
        boss.stateTimer = 0;
        boss.isShakingOff = true;
        boss.shakeOffTimer = 0.95;
        boss.regrowGlowTimer = 1.4;
        boss.burntMarksCount = 0;
        boss.burnIntensity = 0;
        // When the boss regrows his feathers his health regenerates by 1:
        boss.health = Math.min(boss.maxHealth, boss.health + 1);
        this.callbacks.onStatsUpdate(this.player.health, this.coinsEarnedThisLevel, this.player.stage);
        audio.playCockatriceScreech();

        // Emerald and golden healing/regrow feather particles
        for (let rp = 0; rp < 14; rp++) {
          this.particles.push({
            x: bossCenter + (Math.random() - 0.5) * 80,
            y: boss.y + boss.height / 2 + (Math.random() - 0.5) * 50,
            vx: (Math.random() - 0.5) * 90,
            vy: -Math.random() * 80 - 20,
            size: 3 + Math.random() * 3,
            color: Math.random() > 0.5 ? '#34d399' : '#fef08a',
            life: 0.45,
            maxLife: 0.45
          });
        }
      }
    }

    // 7.5. JUMP-STOMP DIRECTLY ONTO HIS GOLD CROWN — ONLY HITS WHEN HE SLASHES HIS CLAWS OR BITES WITH HIS FANGS!
    if (
      boss.state !== 'waiting_summons' &&
      boss.state !== 'stunned' &&
      this.player.vy > 0 &&
      boss.invulnerableTimer <= 0
    ) {
      const pCenterX = this.player.x + this.player.width / 2;
      const pBottom = this.player.y + this.player.height;
      const crownBox = this.getCockatriceCrownBox(boss);
      if (
        pCenterX >= crownBox.x - 14 &&
        pCenterX <= crownBox.x + crownBox.width + 14 &&
        pBottom >= crownBox.y - 10 &&
        pBottom <= crownBox.y + crownBox.height + 16
      ) {
        this.player.vy = -445;
        this.player.isJumping = true;
        this.player.jumpTime = 0.1;
        if (this.isCockatriceCrownVulnerable(boss)) {
          this.hitCockatriceGoldCrown(boss);
        } else if (boss.crownHitThisAttack && (boss.state === 'clawing' || boss.state === 'biting_platform')) {
          audio.playRockSmash();
          this.addFloatingText('👑 1 HIT PER ATTACK! WAIT FOR NEXT OPENING! 👑', crownBox.cx, crownBox.cy - 18, '#fde047');
        } else {
          audio.playRockSmash();
          this.addFloatingText('👑 CROWN LOCKED! HIT ON CLAW SLASH OR FANG BITE! 👑', crownBox.cx, crownBox.cy - 18, '#fde047');
        }
      }
    }

    // 8. FIREBALLS REMOVED — ensure no fire projectiles remain active
    if (boss.fireProjectiles.length > 0) {
      boss.fireProjectiles = [];
    }
    boss.fireProjectiles.forEach(proj => {
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (proj.isFading) {
        proj.fadeTimer = (proj.fadeTimer ?? 0.45) - dt;
        proj.radius += 18 * dt; // expanding dissipation ring
        if (proj.fadeTimer <= 0) {
          proj.life = 0;
        }
      } else {
        proj.life -= dt;
      }

      if (Math.random() < 0.6) {
        this.particles.push({
          x: proj.x,
          y: proj.y,
          vx: (Math.random() - 0.5) * 30,
          vy: (Math.random() - 0.5) * 30,
          size: 3 + Math.random() * 3,
          color: proj.isDeflected ? '#38bdf8' : '#f97316',
          life: 0.25,
          maxLife: 0.25
        });
      }

      // Collision with Player
      if (!proj.isDeflected && !proj.isFading) {
        const distToPlayer = Math.hypot(
          proj.x - (this.player.x + this.player.width / 2),
          proj.y - (this.player.y + this.player.height / 2)
        );

        if (distToPlayer < proj.radius + this.player.width / 2) {
          // SHIELD DEFLECTION CHECK!
          if (this.player.isBlocking) {
            proj.isDeflected = true;
            proj.vx = -proj.vx * 1.5;
            proj.vy = (boss.y + boss.height / 2 - proj.y) / 0.8;
            proj.targetBoss = true;
            audio.playFireDeflect();
            this.callbacks.onActionStat?.('projectilesDeflected');
            this.addFloatingText('DEFLECTED!', this.player.x + this.player.width / 2, this.player.y - 20, '#38bdf8');
            for (let sp = 0; sp < 12; sp++) {
              this.particles.push({
                x: proj.x,
                y: proj.y,
                vx: (Math.random() - 0.5) * 130,
                vy: (Math.random() - 0.5) * 130,
                size: 3,
                color: '#38bdf8',
                life: 0.35,
                maxLife: 0.35
              });
            }
          } else {
            // Fire touches player: immediately fades and dissipates
            proj.life = 0;
            this.takeDamage(1, proj.vx > 0 ? 1 : -1, 'cockatrice_fire', 'burned');
            this.addDefeatExplosion(proj.x, proj.y);
            for (let sp = 0; sp < 10; sp++) {
              this.particles.push({
                x: proj.x,
                y: proj.y,
                vx: (Math.random() - 0.5) * 90,
                vy: (Math.random() - 0.5) * 90,
                size: 3,
                color: '#f97316',
                life: 0.35,
                maxLife: 0.35
              });
            }
          }
        }
      }

      // Fire touches the grass / platforms -> fades and extinguishes
      if (proj.life > 0 && !proj.isFading) {
        for (const plat of this.level.platforms) {
          if (
            proj.x + proj.radius > plat.x &&
            proj.x - proj.radius < plat.x + plat.width &&
            proj.y + proj.radius >= plat.y &&
            proj.y - proj.radius <= plat.y + 14
          ) {
            proj.isFading = true;
            proj.fadeTimer = 0.35;
            proj.maxFadeTime = 0.35;
            proj.vx = 0;
            proj.vy = 0;
            // Fading grass embers & smoke
            for (let gp = 0; gp < 8; gp++) {
              this.particles.push({
                x: proj.x + (Math.random() - 0.5) * 16,
                y: plat.y,
                vx: (Math.random() - 0.5) * 50,
                vy: -Math.random() * 35 - 10,
                size: 2.5 + Math.random() * 2,
                color: Math.random() > 0.5 ? '#22c55e' : (Math.random() > 0.5 ? '#f97316' : '#94a3b8'),
                life: 0.4,
                maxLife: 0.4
              });
            }
            break;
          }
        }
      }

      // Deflected Fireball hits Boss!
      if (proj.isDeflected && proj.targetBoss && !proj.isFading) {
        const distToBoss = Math.hypot(
          proj.x - (boss.x + boss.width / 2),
          proj.y - (boss.y + boss.height / 2)
        );

        if (distToBoss < proj.radius + boss.width / 2.2) {
          const nextMarks = Math.min(3, (boss.burntMarksCount || 0) + 1);
          const nextHealth = Math.max(0, boss.health - 20);
          const isFinalHit = nextMarks >= 3 || nextHealth <= 0;

          // Deflected fireball hits boss: vanishes fast with a smokey animation fading effect!
          proj.isFading = true;
          proj.fadeTimer = 0.16;
          proj.maxFadeTime = 0.16;
          proj.targetBoss = false;
          proj.vx *= 0.05;
          proj.vy *= 0.05;

          // If this hit knocks down the boss or finishes him, all active fireballs vanish fast with the smokey fading effect:
          if (isFinalHit) {
            boss.fireProjectiles.forEach(otherProj => {
              otherProj.isFading = true;
              otherProj.fadeTimer = Math.min(otherProj.fadeTimer || 0.16, 0.16);
              otherProj.maxFadeTime = 0.16;
              otherProj.targetBoss = false;
              otherProj.vx *= 0.05;
              otherProj.vy *= 0.05;
            });
          }

          // Dense smokey animation puff particles
          for (let sp = 0; sp < 18; sp++) {
            this.particles.push({
              x: proj.x + (Math.random() - 0.5) * 16,
              y: proj.y + (Math.random() - 0.5) * 16,
              vx: (Math.random() - 0.5) * 140,
              vy: -Math.random() * 90 - 20,
              size: 3 + Math.random() * 4,
              color: Math.random() > 0.6 ? '#64748b' : (Math.random() > 0.3 ? '#94a3b8' : '#38bdf8'),
              life: 0.22,
              maxLife: 0.22
            });
          }

          this.addDefeatExplosion(proj.x, proj.y);
          audio.playEnemyDefeat();

          // The boss will ONLY get burnt marks when we deflect his own fireballs at him!
          // 1 deflected fireball: 1 burnt mark
          // 2 deflected fireballs: 2 burnt marks
          // 3 deflected fireballs: 3 burnt marks
          boss.burntMarksCount = nextMarks;
          boss.burnIntensity = boss.burntMarksCount / 3;
          boss.health = nextHealth;
          this.callbacks.onStatsUpdate(this.player.health, this.coinsEarnedThisLevel, this.player.stage);

          if (boss.health <= 0) {
            this.hitCockatriceGoldCrown(boss);
            return;
          }

          // 3 deflected fireballs knock down the boss smoothly instead of snapping
          if (boss.burntMarksCount >= 3) {
            boss.state = 'stunned';
            boss.stunTimer = 0;
            boss.stunHitsNeeded = 3;
            boss.maxStunTime = boss.phase === 3 ? 6.5 : (boss.phase === 2 ? 8.5 : 12);
            boss.invulnerableTimer = 0.2;
            const groundPlat = this.level.platforms.find(p => p.x <= boss.x + boss.width / 2 && p.x + p.width >= boss.x + boss.width / 2 && p.y >= 350) || this.level.platforms[0];
            const targetY = groundPlat.y - boss.height + 12;
            boss.vy = 0;
            audio.playRockSmash();
            audio.playCockatriceScreech();
            this.addDustPuff(boss.x + boss.width / 2, targetY + boss.height, 14);
          }
        }
      }
    });

    boss.fireProjectiles = boss.fireProjectiles.filter(p => p.life > 0);

    // Update stomp & 360 tail-whip shockwaves
    if (boss.shockwaves) {
      boss.shockwaves.forEach(sw => {
        sw.x += sw.vx * dt;
        sw.timer -= dt;
        const pCenterX = this.player.x + this.player.width / 2;
        const pBottom = this.player.y + this.player.height;
        if (
          Math.abs(pCenterX - sw.x) < sw.radius + 18 &&
          Math.abs(pBottom - sw.y) < 34 &&
          this.player.isGrounded &&
          this.player.invulnerableTimer <= 0
        ) {
          this.takeDamage(1.5, sw.vx > 0 ? 1 : -1, 'cockatrice_boss', 'mauled');
        }
      });
      boss.shockwaves = boss.shockwaves.filter(sw => sw.timer > 0);
    }

    // Update claw slash trails
    if (boss.slashTrails) {
      boss.slashTrails.forEach(st => {
        st.timer -= dt;
      });
      boss.slashTrails = boss.slashTrails.filter(st => st.timer > 0);
    }
  }

  private isCockatriceCrownVulnerable(boss: CockatriceBoss): boolean {
    // ONLY vulnerable once per attack when he actively SLASHES his claws or BITES with his fangs —
    // NOT when he stomps, does a 360 tail whip, shoots his fire beam, or hovers idle!
    return (
      !boss.crownBroken &&
      !boss.crownHitThisAttack &&
      (boss.state === 'clawing' || boss.state === 'biting_platform')
    );
  }

  private getCockatriceCrownBox(boss: CockatriceBoss) {
    // Matches the exact rendered Gold Crown atop the Cockatrice's head (scaled 1.75x)!
    const dir = boss.facing === 'right' ? 1 : -1;
    const headXLocal = boss.state === 'biting_platform' ? 44 : 38;
    const crownCenterX = boss.x + boss.width / 2 + dir * (headXLocal * 1.75);
    const crownCenterY = boss.y + boss.height / 2 - 104;
    const w = 90;
    const h = 74;
    return {
      x: crownCenterX - w / 2,
      y: crownCenterY - h / 2,
      width: w,
      height: h,
      cx: crownCenterX,
      cy: crownCenterY,
    };
  }

  private hitCockatriceGoldCrown(boss: CockatriceBoss) {
    if (boss.invulnerableTimer > 0 || boss.state === 'defeated' || boss.crownBroken) return;

    const crownBox = this.getCockatriceCrownBox(boss);
    if (!this.isCockatriceCrownVulnerable(boss)) {
      audio.playRockSmash();
      if (boss.crownHitThisAttack && (boss.state === 'clawing' || boss.state === 'biting_platform')) {
        this.addFloatingText('👑 1 HIT PER ATTACK! WAIT FOR NEXT OPENING! 👑', crownBox.cx, crownBox.cy - 22, '#fde047');
      } else {
        this.addFloatingText('👑 CROWN LOCKED! HIT ON CLAW SLASH OR FANG BITE! 👑', crownBox.cx, crownBox.cy - 22, '#fde047');
      }
      return;
    }

    // Only 1 hit allowed per claw slash or fang bite; each strike removes 2 Health Cubes (40 HP / 200 Max HP = 5 hits total)!
    boss.crownHitThisAttack = true;
    boss.invulnerableTimer = 0.85;
    boss.crownHitFlash = 0.65;
    boss.crownHits = (boss.crownHits ?? 0) + 1;
    const crownDamage = 40;
    boss.health = Math.max(0, boss.health - crownDamage);
    this.player.invulnerableTimer = Math.max(this.player.invulnerableTimer, 0.4);

    if (boss.health <= 65) {
      boss.phase = 3;
      boss.rageMode = 'max rage';
    } else if (boss.health <= 130) {
      boss.phase = 2;
      boss.rageMode = 'inferno rage';
    }

    this.callbacks.onStatsUpdate(this.player.health, this.coinsEarnedThisLevel, this.player.stage);

    if (boss.health <= 0) {
      boss.crownBroken = true;

      // Gleaming golden crown shard & jewel spark burst!
      for (let i = 0; i < 36; i++) {
        this.particles.push({
          x: crownBox.cx + (Math.random() - 0.5) * 44,
          y: crownBox.cy + (Math.random() - 0.5) * 28,
          vx: (Math.random() - 0.5) * 320,
          vy: -Math.random() * 240 - 50,
          size: 3.5 + Math.random() * 3.5,
          color: i % 4 === 0 ? '#ef4444' : i % 4 === 1 ? '#ffffff' : i % 4 === 2 ? '#fde047' : '#f59e0b',
          life: 0.65,
          maxLife: 0.65,
          gravity: 260,
        });
      }

      for (let s = 0; s < 42; s++) {
        const ang = (s / 42) * Math.PI * 2;
        const spd = 120 + Math.random() * 260;
        this.particles.push({
          x: crownBox.cx,
          y: crownBox.cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 95,
          size: 4.5 + Math.random() * 4,
          color: s % 3 === 0 ? '#fde047' : s % 3 === 1 ? '#f59e0b' : '#ef4444',
          life: 0.85,
          maxLife: 0.85,
          gravity: 240,
        });
      }

      audio.playFireDeflect();
      audio.playEnemyDefeat();
      audio.playCockatriceScreech();
      this.triggerScreenShake(11, 0.38);
      this.addFloatingText('👑 CROWN SHATTERED! BOSS DEFEATED! 👑', crownBox.cx, crownBox.cy - 28, '#fde047');
      this.defeatCockatrice(boss);
      return;
    }

    // Non-lethal crown hit feedback: golden jewel sparks + sound + hit counter!
    for (let i = 0; i < 20; i++) {
      this.particles.push({
        x: crownBox.cx + (Math.random() - 0.5) * 34,
        y: crownBox.cy + (Math.random() - 0.5) * 22,
        vx: (Math.random() - 0.5) * 230,
        vy: -Math.random() * 170 - 35,
        size: 3 + Math.random() * 3,
        color: i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#ffffff' : '#10b981',
        life: 0.48,
        maxLife: 0.48,
        gravity: 240,
      });
    }

    audio.playFireDeflect();
    audio.playRockSmash();
    this.triggerScreenShake(7.5, 0.24);
    this.addFloatingText(`👑 CROWN HIT! (${boss.crownHits}/5) 👑`, crownBox.cx, crownBox.cy - 24, '#fde047');
  }

  private defeatCockatrice(boss: CockatriceBoss) {
    boss.health = 0;
    boss.crownBroken = true;
    boss.state = 'defeated';
    boss.defeatSubState = 'falling';
    boss.defeatTimer = 0;
    boss.dialogueIndex = 0;
    boss.dialogueCharIndex = 0;
    boss.stateTimer = 0;
    boss.dialogueTimer = 0;
    boss.burnIntensity = 1.0;

    // Dismiss any remaining summoned beasts cleanly when boss falls
    this.level.enemies?.forEach(enemy => {
      if (enemy.isBossSummon && enemy.state !== 'defeated') {
        enemy.state = 'defeated';
        this.addDefeatExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2);
      }
    });

    this.callbacks.onStatsUpdate(this.player.health, this.coinsEarnedThisLevel, this.player.stage);
    this.addDefeatExplosion(boss.x + boss.width / 2, boss.y + boss.height / 2);
    this.triggerScreenShake(14, 0.72);
    audio.playEnemyDefeat();
    audio.playCockatriceScreech();
    audio.playFightFanfare();
    this.reportEncounter('cockatrice');
    this.callbacks.onEnemyDefeated?.('cockatrice');
    this.addFloatingText('★ THE COCKATRICE IS DEFEATED! ★', boss.x + boss.width / 2, boss.y - 25, '#fde047');
  }

  public advanceBossDialogue() {
    const boss = this.level.cockatrice;
    if (!boss) return;

    if (boss.state === 'defeated') {
      if (boss.defeatSubState === 'ground_talk_1') {
        const finalLine = "NOOOOOOOOOOO!!!";
        if (boss.dialogueCharIndex < finalLine.length) {
          boss.dialogueCharIndex = finalLine.length;
        } else if (boss.stateTimer > 0.25) {
          boss.defeatSubState = 'exploding_ashes';
          boss.stateTimer = 0;
          boss.defeatTimer = 0;
          boss.ashExplodeFlash = 0.35;
          audio.playCockatriceDeathCaw();
          audio.playRockSmash();
          audio.playEnemyDefeat();
        }
      }
      return;
    }

    if (boss.state !== 'intro_dialogue') return;
    const dialogues = [
      "who dares enter my realm?",
      "well.. i guess i need to spice things up!"
    ];
    const currentText = dialogues[boss.dialogueIndex] || '';
    if (boss.dialogueCharIndex < currentText.length) {
      boss.dialogueCharIndex = currentText.length;
    } else {
      if (boss.dialogueIndex < dialogues.length - 1) {
        boss.dialogueIndex++;
        boss.dialogueCharIndex = 0;
        boss.stateTimer = 0;
        boss.dialogueTimer = 0;
      } else {
        boss.burntMarksCount = 0;
        if (this.level.silkieSam && this.level.silkieSam.state === 'waiting') {
          boss.state = 'waiting_for_sam';
          boss.stateTimer = 0;
          this.level.silkieSam.state = 'flying_in';
          this.level.silkieSam.dialogueTimer = 0;
          this.level.silkieSam.dialogueCharIndex = 0;
        } else {
          boss.state = 'countdown';
          boss.countdownTimer = 3.99;
          boss.countdownText = '3..';
          boss.stateTimer = 0;
          audio.playCountdownPip(3);
        }
      }
    }
  }

  private updateSilkieSam(dt: number) {
    const sam = this.level.silkieSam;
    if (!sam || sam.state === 'waiting') return;

    // Keep Sam's wings tucked quietly down while sneaking so he doesn't alert the Cockatrice!
    sam.wingAngle = Math.sin(this.time * 4.5) * 0.08;

    // Fast-skip dialogues with tap or jump/attack keys
    const wantsSkipDialogue = this.input.jump || this.input.attack || this.input.block;

    // 1. QUIETLY SNEAKING IN LOW BEHIND THE PLAYER (so the boss doesn't see him!)
    if (sam.state === 'flying_in') {
      const targetX = Math.max(76, Math.min(230, this.player.x - 42));
      const sneakSpeed = 115;
      sam.y = 432;
      if (sam.x < targetX) {
        sam.x = Math.min(targetX, sam.x + sneakSpeed * dt);
      } else {
        sam.x = Math.max(targetX, sam.x - sneakSpeed * dt);
      }
      sam.shieldX = sam.x - 10;
      sam.shieldY = sam.y + 8;
      sam.swordX = sam.x + 14;
      sam.swordY = sam.y + 8;
      if (Math.abs(sam.x - targetX) < 3) {
        sam.x = targetX;
        sam.state = 'talk_psst';
        sam.dialogueTimer = 0;
        sam.dialogueCharIndex = 0;
      }
    }

    // 1.5. TALK PSST: "psst!" (hushed whisper so the boss doesn't hear!)
    else if (sam.state === 'talk_psst') {
      sam.dialogueTimer += dt;
      const linePsst = "psst!";
      if (sam.dialogueCharIndex < linePsst.length) {
        if (wantsSkipDialogue) {
          sam.dialogueCharIndex = linePsst.length;
        } else if (sam.dialogueTimer > 0.055) {
          sam.dialogueTimer = 0;
          sam.dialogueCharIndex++;
        }
      } else {
        if (sam.dialogueTimer > 0.9 || (wantsSkipDialogue && sam.dialogueTimer > 0.2)) {
          sam.state = 'talk_1';
          sam.dialogueTimer = 0;
          sam.dialogueCharIndex = 0;
        }
      }
    }

    // 2. TALK 1: "here take this" -> quietly sets down the shield
    else if (sam.state === 'talk_1') {
      sam.dialogueTimer += dt;
      const line1 = "here take this";
      if (sam.dialogueCharIndex < line1.length) {
        if (wantsSkipDialogue) {
          sam.dialogueCharIndex = line1.length;
        } else if (sam.dialogueTimer > 0.025) {
          sam.dialogueTimer = 0;
          sam.dialogueCharIndex++;
        }
      } else {
        if (sam.dialogueTimer > 0.65 || (wantsSkipDialogue && sam.dialogueTimer > 0.2)) {
          sam.state = 'dropping_shield';
          sam.dialogueTimer = 0;
          sam.shieldDropped = true;
          sam.shieldX = sam.x + 24;
          sam.shieldY = 434;
          sam.shieldVy = 15;
          audio.playEvolution();
        }
      }
    }

    // 3. DROPPING SHIELD -> TRANSITION TO TALK 2: "oh here is a sword"
    else if (sam.state === 'dropping_shield') {
      sam.dialogueTimer += dt;
      if (sam.dialogueTimer > 0.35 || wantsSkipDialogue) {
        sam.state = 'talk_2';
        sam.dialogueTimer = 0;
        sam.dialogueCharIndex = 0;
      }
    }

    // 4. TALK 2: "oh here is a sword" -> quietly sets down the netherite sword!
    else if (sam.state === 'talk_2') {
      sam.dialogueTimer += dt;
      const line2 = "oh here is a sword";
      if (sam.dialogueCharIndex < line2.length) {
        if (wantsSkipDialogue) {
          sam.dialogueCharIndex = line2.length;
        } else if (sam.dialogueTimer > 0.025) {
          sam.dialogueTimer = 0;
          sam.dialogueCharIndex++;
        }
      } else {
        if (sam.dialogueTimer > 0.65 || (wantsSkipDialogue && sam.dialogueTimer > 0.2)) {
          sam.state = 'dropping_sword';
          sam.dialogueTimer = 0;
          sam.swordDropped = true;
          sam.swordX = sam.x + 52;
          sam.swordY = 434;
          sam.swordVy = 15;
          audio.playEvolution();
        }
      }
    }

    // 5. DROPPING SWORD -> TRANSITION TO TALK 3: "good luck!"
    else if (sam.state === 'dropping_sword') {
      sam.dialogueTimer += dt;
      if (sam.dialogueTimer > 0.35 || wantsSkipDialogue) {
        sam.state = 'talk_3';
        sam.dialogueTimer = 0;
        sam.dialogueCharIndex = 0;
      }
    }

    // 6. TALK 3: "good luck!" (last whispered line)
    else if (sam.state === 'talk_3') {
      sam.dialogueTimer += dt;
      const line3 = "good luck!";
      if (sam.dialogueCharIndex < line3.length) {
        if (wantsSkipDialogue) {
          sam.dialogueCharIndex = line3.length;
        } else if (sam.dialogueTimer > 0.025) {
          sam.dialogueTimer = 0;
          sam.dialogueCharIndex++;
        }
      } else {
        if (sam.dialogueTimer > 0.65 || (wantsSkipDialogue && sam.dialogueTimer > 0.2)) {
          sam.state = 'flying_away';
          sam.dialogueTimer = 0;
        }
      }
    }

    // 7. TIPTOE QUIETLY BACK OUT OF SIGHT -> THEN BOSS TURNS AROUND & COUNTDOWN BEGINS!
    else if (sam.state === 'flying_away') {
      sam.x -= 145 * dt;
      sam.y = 432;
      if (sam.x < -58) {
        sam.state = 'gone';
        // Once Silkie Sam sneaks safely out of sight, the Cockatrice turns back around and begins the countdown!
        const boss = this.level.cockatrice;
        if (boss && (boss.state === 'waiting_for_sam' || boss.state === 'flying_idle')) {
          boss.facing = 'left';
          boss.state = 'countdown';
          boss.countdownTimer = 3.99;
          boss.countdownText = '3..';
          boss.stateTimer = 0;
          audio.playCountdownPip(3);
        }
      }
    }

    // UPDATE DROPPED ROYAL SHIELD PHYSICS & PROXIMITY PICKUP
    if (sam.shieldDropped && !sam.shieldCollected) {
      const targetGroundY = 440;
      if (sam.shieldY < targetGroundY) {
        sam.shieldVy += 700 * dt;
        sam.shieldY += sam.shieldVy * dt;
        if (sam.shieldY >= targetGroundY) {
          sam.shieldY = targetGroundY;
          sam.shieldVy = 0;
          audio.playRockSmash();
          this.addDustPuff(sam.shieldX, targetGroundY + 10, 5);
        }
      } else {
        sam.shieldY = targetGroundY;
      }

      // Proximity pickup: player walks over or touches the shield
      const distToPlayer = Math.hypot(
        (this.player.x + this.player.width / 2) - sam.shieldX,
        (this.player.y + this.player.height / 2) - sam.shieldY
      );

      if (distToPlayer < 40) {
        sam.shieldCollected = true;
        this.hasShield = true;
        this.player.hasShield = true;
        this.saveData.hasShield = true;
        audio.playEvolution();
        this.addFloatingText('★ ROYAL SHIELD EQUIPPED! ★', sam.shieldX, sam.shieldY - 38, '#38bdf8');
        this.addFloatingText('PRESS C / S / DOWN TO BLOCK & DEFLECT FIRE!', sam.shieldX, sam.shieldY - 14, '#fde047');

        for (let s = 0; s < 30; s++) {
          this.particles.push({
            x: sam.shieldX,
            y: sam.shieldY,
            vx: (Math.random() - 0.5) * 200,
            vy: -Math.random() * 160 - 40,
            size: 4 + Math.random() * 3,
            color: Math.random() > 0.4 ? '#38bdf8' : '#fde047',
            life: 0.85,
            maxLife: 0.85
          });
        }

        this.callbacks.onStatsUpdate(
          this.player.health,
          this.coinsEarnedThisLevel,
          this.player.stage,
          this.armorType,
          this.swordType,
          this.hasShield
        );
        this.callbacks.onSaveDataUpdate?.({ hasShield: true });
      }
    }

    // UPDATE DROPPED NETHERITE SWORD PHYSICS & PROXIMITY PICKUP
    if (sam.swordDropped && !sam.swordCollected) {
      const targetGroundY = 440;
      if ((sam.swordY ?? 0) < targetGroundY) {
        sam.swordVy = (sam.swordVy ?? 0) + 700 * dt;
        sam.swordY = (sam.swordY ?? 0) + sam.swordVy * dt;
        if (sam.swordY >= targetGroundY) {
          sam.swordY = targetGroundY;
          sam.swordVy = 0;
          audio.playRockSmash();
          this.addDustPuff(sam.swordX ?? (sam.x + 20), targetGroundY + 10, 5);
        }
      } else {
        sam.swordY = targetGroundY;
      }

      const swordX = sam.swordX ?? (sam.x + 20);
      const swordY = sam.swordY ?? targetGroundY;

      // Proximity pickup: player walks over or touches the Iron Sword
      const distToPlayer = Math.hypot(
        (this.player.x + this.player.width / 2) - swordX,
        (this.player.y + this.player.height / 2) - swordY
      );

      if (distToPlayer < 44) {
        sam.swordCollected = true;
        this.swordType = 'iron';
        this.player.selectedItem = 'sword';
        this.unlockSwordInSave('iron');
        audio.playEvolution();
        this.addFloatingText('★ IRON SWORD EQUIPPED! ★', swordX, swordY - 38, '#e2e8f0');
        this.addFloatingText('PRESS X / BITE TO SLASH & COUNTER ATTACKS!', swordX, swordY - 14, '#fde047');

        for (let s = 0; s < 32; s++) {
          this.particles.push({
            x: swordX,
            y: swordY,
            vx: (Math.random() - 0.5) * 220,
            vy: -Math.random() * 180 - 40,
            size: 4 + Math.random() * 4,
            color: Math.random() > 0.45 ? '#f8fafc' : (Math.random() > 0.4 ? '#94a3b8' : '#fde047'),
            life: 0.85,
            maxLife: 0.85
          });
        }

        this.callbacks.onStatsUpdate(
          this.player.health,
          this.coinsEarnedThisLevel,
          this.player.stage,
          this.armorType,
          this.swordType,
          this.hasShield
        );
      }
    }
  }

  private updateCollectibles(dt: number = 0.016) {
    const p = this.player;

    // Coins
    this.level.coins.forEach(c => {
      if (c.collected) return;

      // Golden Coin Magnet Upgrade: Attract coins towards the player
      if (this.saveData.upgrades?.coinMagnet) {
        const dx = (p.x + p.width / 2) - c.x;
        const dy = (p.y + p.height / 2) - c.y;
        const distToPlayer = Math.hypot(dx, dy);
        if (distToPlayer < 190 && distToPlayer > 1) {
          c.x += (dx / distToPlayer) * 280 * dt;
          c.y += (dy / distToPlayer) * 280 * dt;
        }
      }

      const dist = Math.hypot(p.x + p.width / 2 - c.x, p.y + p.height / 2 - c.y);
      if (dist < c.radius + p.width / 2) {
        c.collected = true;
        let earned = 1;
        if (this.saveData.upgrades?.luckyCorn) {
          const chance = this.saveData.upgrades.luckyCorn * 0.3;
          if (Math.random() < chance) {
            earned = 2;
            this.addFloatingText('+2 LUCKY CORN!', c.x, c.y - 15, '#fde047');
          }
        }
        if (this.combArmorType === 'sunburst_plume' && Math.random() < 0.2) {
          earned += 1;
          this.addFloatingText('+1 SUNBURST BONUS!', c.x, c.y - 28, '#fbbf24');
        }
        this.coinsEarnedThisLevel += earned;
        audio.playCoin();
        this.addCoinSparkles(c.x, c.y);
        this.callbacks.onStatsUpdate(p.health, this.coinsEarnedThisLevel, p.stage);

        // Track permanently finished coins for current and post-boss level replays
        const coinKey = `${this.level.id}_${c.id}`;
        const currentList = this.saveData.collectedCoinIds || [];
        if (!currentList.includes(coinKey)) {
          const nextList = [...currentList, coinKey];
          this.saveData.collectedCoinIds = nextList;
          this.callbacks.onSaveDataUpdate?.({ collectedCoinIds: nextList });
        }
      }
    });

    // Checkpoints (Guaranteed safe center standing position)
    this.level.checkpoints.forEach(cp => {
      if (!cp.reached) {
        const dist = Math.hypot(p.x + p.width / 2 - cp.x, p.y + p.height / 2 - cp.y);
        if (dist < 54) {
          cp.reached = true;
          const solidPlats = this.level.platforms.filter(pl => !pl.isMoving);
          const candidates = solidPlats.length > 0 ? solidPlats : this.level.platforms;
          const matchingPlats = candidates.filter(pl => pl.x <= cp.x + 60 && pl.x + pl.width >= cp.x - 60);
          let groundY = cp.y;
          let safeX = cp.x - p.width / 2;
          if (matchingPlats.length > 0) {
            matchingPlats.sort((a, b) => Math.abs(a.y - cp.y) - Math.abs(b.y - cp.y));
            const bestPlat = matchingPlats[0];
            groundY = bestPlat.y;
            const minSpawnX = Math.round(bestPlat.x + 16);
            const maxSpawnX = Math.max(minSpawnX, Math.round(bestPlat.x + bestPlat.width - p.width - 16));
            safeX = Math.max(minSpawnX, Math.min(maxSpawnX, Math.round(cp.x - p.width / 2)));
          }
          this.currentCheckpoint = { x: safeX, y: groundY - p.height };
          audio.playCheckpoint();
          this.addFloatingText('★ SAFE HAVEN CHECKPOINT! ★', cp.x, groundY - 45, '#4ade80');

          // Track permanently finished checkpoints for current and post-boss level replays
          const cpKey = `${this.level.id}_${cp.id}`;
          const currentCps = this.saveData.activatedCheckpointIds || [];
          if (!currentCps.includes(cpKey)) {
            const nextCps = [...currentCps, cpKey];
            this.saveData.activatedCheckpointIds = nextCps;
            this.callbacks.onSaveDataUpdate?.({ activatedCheckpointIds: nextCps });
          }
        }
      }
    });

    // Level 31 Archaeology Brush Pickup
    const brush = this.level.brushPickup;
    if (brush && !brush.taken) {
      const dist = Math.hypot((p.x + p.width / 2) - brush.x, (p.y + p.height) - brush.y);
      if (dist < 42) {
        brush.taken = true;
        p.hasBrush = true;
        audio.playDigDiscover();
        this.addFloatingText('🖌️ GOT ARCHAEOLOGY BRUSH! DIG MOUNDS WITH X!', brush.x, brush.y - 44, '#fde047');
        for (let i = 0; i < 16; i++) {
          this.particles.push({
            x: brush.x,
            y: brush.y - 16,
            vx: (Math.random() - 0.5) * 160,
            vy: -50 - Math.random() * 110,
            size: 3.5,
            color: i % 2 === 0 ? '#fde047' : '#fb923c',
            life: 0.65,
            maxLife: 0.65,
            gravity: 220,
          });
        }
        if (!this.saveData.hasBrush) {
          this.saveData.hasBrush = true;
          this.callbacks.onSaveDataUpdate?.({ hasBrush: true });
        }
      }
    }

    // Chests, Buried Dig Sites & Peckerin Coast Sea Rock Chests
    this.level.chests.forEach(chest => {
      if (!chest.opened) {
        const cx = chest.x + chest.width / 2;
        const cy = chest.y + chest.height / 2;
        const playerDist = Math.hypot(p.x + p.width / 2 - cx, p.y + p.height / 2 - cy);

        if (chest.isRockChest) {
          // Only open when the chicken directly reaches the chest top (or presses X/K to scavenge it),
          // so simply bashing the rock underneath keeps the rock intact until the chest is scavenged!
          if (playerDist < 42) {
            this.openChest(chest);
          }
        } else if (chest.isDigSite && this.level.theme === 'desert') {
          if (playerDist < 38) {
            if (p.hasBrush) {
              const prevStep = Math.floor((chest.digProgress ?? 0) * 3);
              chest.digProgress = Math.min(1, (chest.digProgress ?? 0) + dt * 0.58);
              const nextStep = Math.floor(chest.digProgress * 3);
              p.isBrushing = true;
              p.brushTimer = Math.max(p.brushTimer ?? 0, 0.16);
              if (nextStep > prevStep || Math.random() < 0.12) {
                if (nextStep > prevStep) audio.playBrushSweep();
                this.particles.push({
                  x: cx + (Math.random() - 0.5) * 24,
                  y: chest.y + chest.height - 6,
                  vx: (Math.random() - 0.5) * 85,
                  vy: -40 - Math.random() * 55,
                  size: 3,
                  color: this.level.theme === 'desert' ? '#fcd34d' : '#a16207',
                  life: 0.4,
                  maxLife: 0.4,
                  gravity: 200,
                });
              }
              if (chest.digProgress >= 1) {
                this.openChest(chest);
              }
            } else if (Math.floor(this.time * 2) % 3 === 0 && !this.floatingTexts.some(ft => ft.text.includes('GRAB THE BRUSH'))) {
              this.addFloatingText('🖌️ GRAB THE BRUSH AT THE START TO DIG!', cx, chest.y - 24, '#fde047');
            }
          }
        } else if (playerDist < 32) {
          this.openChest(chest);
        }
      }
    });
  }

  private brushDigSite(chest: TreasureChest, amount: number) {
    if (chest.opened) return;
    if (!this.player.hasBrush) {
      this.addFloatingText('🖌️ GRAB THE BRUSH AT THE START TO DIG!', chest.x + chest.width / 2, chest.y - 24, '#fde047');
      return;
    }

    this.player.isBrushing = true;
    this.player.brushTimer = 0.28;
    audio.playBrushSweep();
    chest.digProgress = Math.min(1, (chest.digProgress ?? 0) + amount);

    const cx = chest.x + chest.width / 2;
    const cy = chest.y + chest.height - 6;
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 26,
        y: cy,
        vx: (Math.random() - 0.5) * 130,
        vy: -45 - Math.random() * 80,
        size: 3 + Math.random() * 2,
        color: this.level.theme === 'desert' ? (i % 2 === 0 ? '#fcd34d' : '#d97706') : (i % 2 === 0 ? '#a16207' : '#d6b48c'),
        life: 0.45,
        maxLife: 0.45,
        gravity: 220,
      });
    }

    if (chest.digProgress >= 1) {
      this.openChest(chest);
    } else {
      const pct = Math.round(chest.digProgress * 100);
      this.addFloatingText(`🖌️ BRUSHING ${pct}%`, cx, chest.y - 18, '#fef08a');
    }
  }

  private unlockSwordInSave(sword: SwordType) {
    const existing = this.saveData.unlockedSwords || [];
    const nextSwords = sword === 'none' ? existing : Array.from(new Set([...existing, sword]));
    this.saveData.unlockedSwords = nextSwords;
    this.saveData.sword = sword;
    this.callbacks.onSaveDataUpdate?.({ unlockedSwords: nextSwords, sword });
  }

  public equipArmor(armor: ArmorType) {
    this.armorType = armor;
    this.saveData.armor = armor;
    const cx = this.player.x + this.player.width / 2;
    const cy = this.player.y + this.player.height / 2;
    audio.playCoin();
    const label = armor === 'none' ? 'ARMOR UNEQUIPPED' : `${armor.toUpperCase()} ARMOR EQUIPPED!`;
    const color =
      armor === 'netherite' ? '#c084fc' :
      armor === 'coral' ? '#fb7185' :
      armor === 'diamond' ? '#38bdf8' :
      armor === 'gold' ? '#fde047' :
      armor === 'iron' ? '#e2e8f0' : '#94a3b8';
    this.addFloatingText(`🛡️ ${label}`, cx, this.player.y - 18, color);
    for (let i = 0; i < 12; i++) {
      this.particles.push({
        x: cx,
        y: cy,
        vx: (Math.random() - 0.5) * 140,
        vy: -30 - Math.random() * 90,
        size: 3 + Math.random() * 2,
        color,
        life: 0.45,
        maxLife: 0.45,
      });
    }
    this.callbacks.onSaveDataUpdate?.({ armor });
    this.callbacks.onStatsUpdate(
      this.player.health,
      this.coinsEarnedThisLevel,
      this.player.stage,
      this.armorType,
      this.swordType,
      this.hasShield
    );
  }

  public equipCombArmor(combArmor: CombArmorType) {
    const prevComb = this.combArmorType;
    this.combArmorType = combArmor;
    this.saveData.comb_armor = combArmor;

    // Update Phoenix Flame Crest max heart bonus live
    const prevBonus = prevComb === 'phoenix_crown' ? 1 : 0;
    const nextBonus = combArmor === 'phoenix_crown' ? 1 : 0;
    if (nextBonus !== prevBonus) {
      const baseMax = 3 + (this.saveData.upgrades?.extraHearts || 0);
      this.player.maxHealth = baseMax + nextBonus;
      if (nextBonus > prevBonus) {
        this.player.health = Math.min(this.player.maxHealth, this.player.health + 1);
      } else {
        this.player.health = Math.min(this.player.maxHealth, this.player.health);
      }
    }

    const cx = this.player.x + this.player.width / 2;
    audio.playCoin();
    const def = getCombArmorDefinition(combArmor);
    const label = def ? `${def.name.toUpperCase()} EQUIPPED!` : 'COMB GEAR UNEQUIPPED';
    const color = def ? def.palette.bright : '#94a3b8';
    this.addFloatingText(`👑 ${label}`, cx, this.player.y - 22, color);
    for (let i = 0; i < 12; i++) {
      this.particles.push({
        x: cx,
        y: this.player.y,
        vx: (Math.random() - 0.5) * 140,
        vy: -40 - Math.random() * 90,
        size: 3 + Math.random() * 2,
        color,
        life: 0.45,
        maxLife: 0.45,
      });
    }
    this.callbacks.onSaveDataUpdate?.({ comb_armor: combArmor });
    this.callbacks.onStatsUpdate(
      this.player.health,
      this.coinsEarnedThisLevel,
      this.player.stage,
      this.armorType,
      this.swordType,
      this.hasShield
    );
  }

  public equipSword(sword: SwordType) {
    this.swordType = sword;
    this.player.selectedItem = 'sword';
    this.saveData.sword = sword;
    const cx = this.player.x + this.player.width / 2;
    const cy = this.player.y + this.player.height / 2;
    audio.playCoin();
    const label = sword === 'none' ? 'SWORD SHEATHED' : `${sword.toUpperCase()} SWORD EQUIPPED!`;
    const color =
      sword === 'netherite' ? '#c084fc' :
      sword === 'coral' ? '#2dd4bf' :
      sword === 'diamond' ? '#38bdf8' :
      sword === 'gold' ? '#fde047' :
      sword === 'iron' ? '#e2e8f0' : '#94a3b8';
    this.addFloatingText(`⚔️ ${label}`, cx, this.player.y - 18, color);
    for (let i = 0; i < 12; i++) {
      this.particles.push({
        x: cx,
        y: cy,
        vx: (Math.random() - 0.5) * 140,
        vy: -30 - Math.random() * 90,
        size: 3 + Math.random() * 2,
        color,
        life: 0.45,
        maxLife: 0.45,
      });
    }
    this.callbacks.onSaveDataUpdate?.({ sword });
    this.callbacks.onStatsUpdate(
      this.player.health,
      this.coinsEarnedThisLevel,
      this.player.stage,
      this.armorType,
      this.swordType,
      this.hasShield
    );
  }

  public selectInventoryItem(item: 'sword' | 'axe' | 'brush' | 'sampler') {
    if (item === 'axe') {
      if (!this.player.hasAxe && !this.saveData.hasAxe) return;
      this.player.hasAxe = true;
    }
    if (item === 'brush') {
      if (!this.player.hasBrush && !this.saveData.hasBrush) return;
      this.player.hasBrush = true;
    }
    if (item === 'sampler') {
      if (!this.player.hasSampler && !this.saveData.hasSampler && this.level.theme !== 'wasteland') return;
      this.player.hasSampler = true;
    }
    this.player.selectedItem = item;
    audio.playCoin();
  }

  private awardRandomizedLoot(chest: TreasureChest) {
    const cx = chest.x + chest.width / 2;
    const cy = chest.y;
    const isDig = Boolean(chest.isDigSite);
    const isSwamp = this.level.theme === 'swamp';
    const isCoast = !isSwamp && (this.level.theme === 'coast' || Boolean(chest.isRockChest));
    const isDesert = this.level.theme === 'desert' && !isDig;
    const isJungle = this.level.theme === 'jungle';
    const isArctic = this.level.theme === 'storm' || this.level.theme === 'snowy';
    const isRoostria = this.level.theme === 'roostria' || this.level.theme === 'wasteland';
    const worldScale = Math.max(1, this.level.world);

    const spawnBurst = (colors: string[], count = 16) => {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: cx,
          y: cy + 10,
          vx: (Math.random() - 0.5) * 190,
          vy: -Math.random() * 140 - 40,
          size: 3.5 + Math.random() * 2.5,
          color: colors[i % colors.length],
          life: 0.65,
          maxLife: 0.65,
        });
      }
    };

    const roll = Math.random();

    // 1. Heart & Antidote / Full Vitality Feast
    if (roll < 0.34) {
      const wasPoisoned = (this.player.poisonTimer ?? 0) > 0;
      const missingHp = this.player.maxHealth - this.player.health;
      if (missingHp > 0 || wasPoisoned) {
        const healAmt = Math.random() < 0.4 ? this.player.maxHealth : 1;
        this.player.health = Math.min(this.player.maxHealth, this.player.health + healAmt);
        this.player.poisonTimer = 0;
        this.player.poisonMaxDuration = 0;
        this.player.poisonDrainRemaining = 0;
        const bonusCoins = 16 + Math.floor(Math.random() * 20);
        this.coinsEarnedThisLevel += bonusCoins;
        const msg = healAmt >= this.player.maxHealth
          ? (isDig ? `OASIS ELIXIR! FULL HP +${bonusCoins}c` : isRoostria ? `NANO-MED! FULL HP +${bonusCoins}c` : isJungle ? `JUNGLE NECTAR! FULL HP +${bonusCoins}c` : isArctic ? `FROST TONIC! FULL HP +${bonusCoins}c` : `FULL HEART FEAST +${bonusCoins}c!`)
          : (wasPoisoned ? (isRoostria ? `BIO-CURE +1 ❤ +${bonusCoins}c!` : `+1 HEART & CURE +${bonusCoins}c!`) : `+1 HEART & +${bonusCoins} COINS!`);
        this.addFloatingText(msg, cx, cy - 26, wasPoisoned ? '#4ade80' : isRoostria ? '#22d3ee' : isJungle ? '#4ade80' : isArctic ? '#7dd3fc' : '#f43f5e');
        spawnBurst(
          isRoostria
            ? ['#22d3ee', '#c084fc', '#4ade80']
            : isJungle
              ? ['#4ade80', '#fde047', '#f43f5e']
              : isArctic
                ? ['#7dd3fc', '#f0f9ff', '#a78bfa']
                : ['#f43f5e', '#4ade80', '#fde047'],
          16
        );
        return;
      }
    }

    // 2. Rare Treasure Relic / Gem Drop (No Armor, Swords, or Fire-Resist!)
    if (roll < 0.68) {
      const relics = isDesert
        ? [
            { name: 'GOLDEN SCARAB', col: '#facc15', mult: 1.5 },
            { name: 'PHARAOH RUBY', col: '#f43f5e', mult: 1.7 },
            { name: 'ANCIENT EMERALD', col: '#34d399', mult: 1.6 },
            { name: 'SUNSTONE FOSSIL', col: '#fb923c', mult: 1.4 },
          ]
        : isSwamp
        ? [
            { name: 'EMERALD LOTUS GEM', col: '#4ade80', mult: 1.65 },
            { name: 'MOSSY AMBER RELIC', col: '#a3e635', mult: 1.6 },
            { name: 'GOLDEN CATFISH IDOL', col: '#facc15', mult: 1.75 },
            { name: 'BAYOU JADE CHARM', col: '#2dd4bf', mult: 1.55 },
          ]
        : isCoast
        ? [
            { name: 'ROYAL SEA PEARL', col: '#e0f2fe', mult: 1.6 },
            { name: 'CORAL SAPPHIRE', col: '#38bdf8', mult: 1.7 },
            { name: 'CAPTAIN DOUBLOONS', col: '#facc15', mult: 1.5 },
            { name: 'STARFISH AMULET', col: '#fb7185', mult: 1.4 },
          ]
        : isJungle
        ? [
            { name: 'JUNGLE EMERALD', col: '#4ade80', mult: 1.55 },
            { name: 'ANCIENT VINE IDOL', col: '#a3e635', mult: 1.6 },
            { name: 'GOLDEN BAMBOO', col: '#facc15', mult: 1.5 },
            { name: 'CANOPY AMBER', col: '#fbbf24', mult: 1.45 },
          ]
        : isArctic
        ? [
            { name: 'GLACIER DIAMOND', col: '#e0f2fe', mult: 1.65 },
            { name: 'FROST SAPPHIRE', col: '#38bdf8', mult: 1.6 },
            { name: 'AURORA CRYSTAL', col: '#a78bfa', mult: 1.7 },
            { name: 'ICEBOUND RELIC', col: '#7dd3fc', mult: 1.5 },
          ]
        : isRoostria
        ? [
            { name: 'QUANTUM CORE', col: '#22d3ee', mult: 1.7 },
            { name: 'PLASMA CELL', col: '#c084fc', mult: 1.65 },
            { name: 'NEBULA SHARD', col: '#67e8f9', mult: 1.6 },
            { name: 'CYBER DATA-CHIP', col: '#4ade80', mult: 1.55 },
          ]
        : [
            { name: 'SHINY EMERALD', col: '#34d399', mult: 1.5 },
            { name: 'ROYAL RUBY', col: '#f43f5e', mult: 1.7 },
            { name: 'SKY SAPPHIRE', col: '#38bdf8', mult: 1.6 },
            { name: 'GOLDEN EGG RELIC', col: '#facc15', mult: 1.8 },
          ];
      const pick = relics[Math.floor(Math.random() * relics.length)];
      const value = Math.round((30 + worldScale * 8 + Math.floor(Math.random() * 28)) * pick.mult);
      this.coinsEarnedThisLevel += value;
      this.addFloatingText(
        isDesert
          ? `DUNE CHEST: ${pick.name}! +${value}c`
          : isDig
            ? `DUG UP ${pick.name}! +${value}c`
            : isRoostria
              ? `SCI-FI CHEST: ${pick.name}! +${value}c`
              : isJungle
                ? `GRASSY CHEST: ${pick.name}! +${value}c`
                : isArctic
                  ? `FROST CHEST: ${pick.name}! +${value}c`
                  : `${pick.name}! +${value} COINS!`,
        cx,
        cy - 28,
        pick.col
      );
      spawnBurst(
        [pick.col, '#ffffff', isRoostria ? '#a855f7' : isJungle ? '#4ade80' : isArctic ? '#7dd3fc' : '#facc15'],
        18
      );
      return;
    }

    // 3. Randomized Coin Pouch / Lucky Triple Jackpot!
    const isJackpot = Math.random() < 0.3;
    const baseCoins = 26 + worldScale * 8 + Math.floor(Math.random() * 34);
    const totalCoins = isJackpot ? Math.round(baseCoins * 2.1) : baseCoins;
    this.coinsEarnedThisLevel += totalCoins;
    const chestPrefix = isDesert
      ? 'DUNE CHEST: '
      : isRoostria
        ? 'SCI-FI CHEST: '
        : isJungle
          ? 'GRASSY CHEST: '
          : isArctic
            ? 'FROST CHEST: '
            : '';
    this.addFloatingText(
      isJackpot
        ? (isDesert ? `DUNE JACKPOT! +${totalCoins} COINS!` : isDig ? `JACKPOT DIG! +${totalCoins} COINS!` : isRoostria ? `SCI-FI JACKPOT! +${totalCoins} COINS!` : isJungle ? `GRASSY JACKPOT! +${totalCoins} COINS!` : isArctic ? `FROST JACKPOT! +${totalCoins} COINS!` : `MEGA JACKPOT! +${totalCoins} COINS!`)
        : (isDesert ? `DUNE CHEST: +${totalCoins} COINS!` : isDig ? `DUG UP +${totalCoins} COINS!` : `${chestPrefix}+${totalCoins} COINS!`),
      cx,
      cy - 26,
      isRoostria ? '#67e8f9' : isJungle ? '#86efac' : isArctic ? '#bae6fd' : isDesert ? '#fde68a' : isJackpot ? '#fde047' : '#facc15'
    );
    spawnBurst(
      isRoostria
        ? ['#22d3ee', '#c084fc', '#fde047']
        : isJungle
          ? ['#4ade80', '#fde047', '#ffffff']
          : isArctic
            ? ['#7dd3fc', '#f0f9ff', '#a78bfa']
            : isJackpot
              ? ['#fde047', '#f59e0b', '#ffffff']
              : ['#facc15', '#fbbf24'],
      isJackpot ? 24 : 14
    );
  }

  private openChest(chest: TreasureChest) {
    if (chest.opened) return;
    chest.opened = true;
    if (chest.isDigSite) {
      chest.digProgress = 1;
      audio.playDigDiscover();
    } else {
      audio.playChest();
    }

    if (chest.rewardType === 'shield') {
      // Mandatory Quest Chest: Royal Shield
      this.hasShield = true;
      this.player.hasShield = true;
      audio.playEvolution();
      this.addFloatingText('★ ROYAL SHIELD UNLOCKED! ★', chest.x + chest.width / 2, chest.y - 38, '#38bdf8');
      this.addFloatingText('PRESS C / S / DOWN / SHIELD TO DEFLECT FIRE!', chest.x + chest.width / 2, chest.y - 14, '#fde047');
      for (let s = 0; s < 25; s++) {
        this.particles.push({
          x: chest.x + chest.width / 2,
          y: chest.y + 10,
          vx: (Math.random() - 0.5) * 180,
          vy: -Math.random() * 150 - 40,
          size: 4 + Math.random() * 3,
          color: Math.random() > 0.4 ? '#38bdf8' : '#fde047',
          life: 0.8,
          maxLife: 0.8
        });
      }
    } else {
      // All chests, desert dig spots, and Peckerin Coast coral rock chests drop pure treasure (coins, relics, hearts — never armor, swords, or fire-resist!)
      this.awardRandomizedLoot(chest);
    }

    // Permanently remember this chest as already opened/empty when returning to this level
    const chestKey = `${this.level.id}_${chest.id}`;
    const currentChests = this.saveData.openedChestIds || [];
    if (!currentChests.includes(chestKey)) {
      const nextChests = [...currentChests, chestKey];
      this.saveData.openedChestIds = nextChests;
      this.callbacks.onSaveDataUpdate?.({ openedChestIds: nextChests });
    }

    this.callbacks.onStatsUpdate(
      this.player.health,
      this.coinsEarnedThisLevel,
      this.player.stage,
      this.armorType,
      this.swordType,
      this.hasShield
    );
  }

  private spawnHurtEffectParticles(effect: PlayerHurtEffect, dir: number) {
    const cx = this.player.x + this.player.width / 2;
    const cy = this.player.y + this.player.height / 2;

    if (effect === 'electrocuted') {
      for (let i = 0; i < 20; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 90 + Math.random() * 160;
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 18,
          y: cy + (Math.random() - 0.5) * 18,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: i % 2 === 0 ? 3.5 : 2.5,
          color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#fef08a' : '#38bdf8',
          life: 0.35 + Math.random() * 0.2,
          maxLife: 0.55,
        });
      }
    } else if (effect === 'burned') {
      for (let i = 0; i < 16; i++) {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 16,
          y: cy + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 110,
          vy: -60 - Math.random() * 110,
          size: 3 + Math.random() * 3,
          color: i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#f97316' : '#475569',
          life: 0.45 + Math.random() * 0.2,
          maxLife: 0.65,
        });
      }
    } else if (effect === 'squashed') {
      for (let i = 0; i < 14; i++) {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 24,
          y: this.player.y + this.player.height - 4,
          vx: (Math.random() - 0.5) * 190,
          vy: -40 - Math.random() * 80,
          size: 3.5,
          color: i % 2 === 0 ? '#facc15' : '#cbd5e1',
          life: 0.42,
          maxLife: 0.42,
          gravity: 220,
        });
      }
    } else if (effect === 'spiked' || effect === 'pricked') {
      for (let i = 0; i < 12; i++) {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 16,
          y: cy + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 150 + dir * 40,
          vy: -70 - Math.random() * 90,
          size: 2.8,
          color: effect === 'pricked' ? (i % 2 === 0 ? '#bef264' : '#ffffff') : (i % 2 === 0 ? '#f8fafc' : '#f87171'),
          life: 0.42,
          maxLife: 0.42,
          gravity: 190,
        });
      }
    } else if (effect === 'poisoned') {
      for (let i = 0; i < 12; i++) {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 18,
          y: cy + (Math.random() - 0.5) * 16,
          vx: (Math.random() - 0.5) * 80,
          vy: -45 - Math.random() * 75,
          size: 3 + Math.random() * 2,
          color: i % 2 === 0 ? '#4ade80' : '#a3e635',
          life: 0.5,
          maxLife: 0.5,
        });
      }
    } else {
      // Mauled / enemy hit: flying cartoon feathers & red comic impact sparks
      for (let i = 0; i < 14; i++) {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 16,
          y: cy + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 170 + dir * 55,
          vy: -65 - Math.random() * 105,
          size: i % 3 === 0 ? 3.8 : 2.8,
          color: i % 3 === 0 ? '#ef4444' : i % 3 === 1 ? '#ffffff' : '#fde047',
          life: 0.45 + Math.random() * 0.15,
          maxLife: 0.6,
          gravity: 190,
        });
      }
    }
  }

  private startDeathAnimation(cause: DeathCause, hurtEffect: PlayerHurtEffect, dir: number) {
    if (this.player.isDying) return;
    this.callbacks.onActionStat?.('deaths');
    const dur = hurtEffect === 'electrocuted' ? 1.05 : hurtEffect === 'falling' ? 0.5 : 0.85;
    this.player.isDying = true;
    this.player.deathCause = cause;
    this.player.deathAnimTimer = dur;
    this.player.hurtEffect = hurtEffect;
    this.player.hurtEffectDuration = dur;
    this.player.hurtEffectTimer = dur;
    this.player.invulnerableTimer = 99;
    this.player.isBlocking = false;
    this.player.isAttacking = false;
    this.player.vx = hurtEffect === 'electrocuted' ? 0 : dir * 130;
    this.player.vy = hurtEffect === 'electrocuted' ? 0 : (hurtEffect === 'falling' ? 300 : -235);
    this.spawnHurtEffectParticles(hurtEffect, dir);
  }

  private handleRaftBreakDrown(raft: CoastalRaft, waterLevelY: number) {
    if (this.player.isDying) return;
    raft.health = 0;
    raft.state = 'broken';
    raft.vx = 0;
    raft.vy = 0;
    this.player.onRaft = false;
    this.tookDamageThisLevel = true;
    this.player.health = 0;

    const cx = raft.x + raft.width * 0.5;
    const cy = Math.max(raft.y, waterLevelY);

    // Shattering wooden raft splinters + foaming wave splash + rising drowning air bubbles
    for (let i = 0; i < 16; i++) {
      this.particles.push({
        x: cx + (Math.random() - 0.5) * raft.width * 0.9,
        y: cy + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 180,
        vy: -70 - Math.random() * 120,
        size: 3.5 + Math.random() * 3.5,
        color: i % 3 === 0 ? '#78350f' : i % 3 === 1 ? '#b45309' : '#fcd34d',
        life: 0.72,
        maxLife: 0.72,
        gravity: 310,
      });
    }
    for (let i = 0; i < 20; i++) {
      const isBubble = i >= 12;
      this.particles.push({
        x: this.player.x + this.player.width * 0.5 + (Math.random() - 0.5) * 44,
        y: cy + 4 + Math.random() * 10,
        vx: (Math.random() - 0.5) * (isBubble ? 42 : 175),
        vy: isBubble ? (-55 - Math.random() * 65) : (-95 - Math.random() * 115),
        size: isBubble ? (2.5 + Math.random() * 3) : (3.5 + Math.random() * 3),
        color: isBubble ? '#bae6fd' : (i % 2 === 0 ? '#ffffff' : '#38bdf8'),
        life: isBubble ? 0.95 : 0.55,
        maxLife: isBubble ? 0.95 : 0.55,
        gravity: isBubble ? -35 : 290,
      });
    }

    audio.playHurt();
    this.triggerScreenShake(9.5, 0.36);
    this.addFloatingText('RAFT SHATTERED! DROWNING!', cx, cy - 34, '#38bdf8');
    this.callbacks.onStatsUpdate(0, this.coinsEarnedThisLevel, this.player.stage);
    this.startDeathAnimation('raft_drown', 'falling', 0);
  }

  private handleRaftMangroveCrash(
    raft: CoastalRaft,
    waterLevelY: number,
    island: { x: number; y: number; width: number; height: number }
  ) {
    if (this.player.isDying) return;
    // Instant lethal crash — bypasses the Phoenix Feather upgrade completely!
    raft.health = 0;
    raft.state = 'broken';
    raft.vx = 0;
    raft.vy = 0;
    this.player.onRaft = false;
    this.tookDamageThisLevel = true;
    this.player.health = 0;
    this.player.vx = 0;
    this.player.vy = 0;

    const cx = raft.x + raft.width * 0.5;
    const cy = Math.min(waterLevelY, raft.y + 4);
    const islCx = island.x + island.width * 0.5;
    const knockDir = cx < islCx ? -1 : 1;

    // 1. Flying shattered wooden raft planks & splinters
    for (let i = 0; i < 22; i++) {
      this.particles.push({
        x: cx + (Math.random() - 0.5) * raft.width * 0.9,
        y: cy + (Math.random() - 0.5) * 12,
        vx: knockDir * (35 + Math.random() * 145) + (Math.random() - 0.5) * 90,
        vy: -90 - Math.random() * 145,
        size: 3.5 + Math.random() * 4,
        color: i % 3 === 0 ? '#78350f' : i % 3 === 1 ? '#b45309' : '#fde68a',
        life: 0.85,
        maxLife: 0.85,
        gravity: 340,
      });
    }
    // 2. Mangrove leaves & mudbank clods tossed upward on impact
    for (let i = 0; i < 16; i++) {
      const isLeaf = i < 10;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 60,
        y: Math.max(island.y + 8, cy - 8),
        vx: (Math.random() - 0.5) * 170,
        vy: isLeaf ? (-65 - Math.random() * 85) : (-85 - Math.random() * 100),
        size: isLeaf ? (3.5 + Math.random() * 2.5) : (4 + Math.random() * 3),
        color: isLeaf ? (i % 2 === 0 ? '#4ade80' : '#15803d') : (i % 2 === 0 ? '#4a3019' : '#6b4726'),
        life: isLeaf ? 1.05 : 0.72,
        maxLife: isLeaf ? 1.05 : 0.72,
        gravity: isLeaf ? 75 : 320,
      });
    }
    // 3. Bayou foam splash ring
    for (let i = 0; i < 14; i++) {
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 70,
        y: cy + 6,
        vx: (Math.random() - 0.5) * 185,
        vy: -55 - Math.random() * 90,
        size: 3.2 + Math.random() * 2.5,
        color: i % 2 === 0 ? '#ecfccb' : '#84cc16',
        life: 0.58,
        maxLife: 0.58,
        gravity: 250,
      });
    }

    audio.playRockCrunch();
    audio.playHurt();
    this.triggerScreenShake(12, 0.44);
    this.addFloatingText('CRASH! MANGROVE WRECK!', cx, cy - 36, '#a3e635');
    this.callbacks.onStatsUpdate(0, this.coinsEarnedThisLevel, this.player.stage);
    this.startDeathAnimation('raft_crash', 'squashed', knockDir);
  }

  public takeDamage(
    amount: number,
    dir: number,
    cause: DeathCause = 'generic',
    hurtEffect: PlayerHurtEffect = 'mauled',
    maxDamage?: number
  ) {
    if (this.player.invulnerableTimer > 0 || this.player.isDying) return;

    // Armor damage reduction
    let actualDamage = amount;
    if (this.armorType === 'netherite') {
      actualDamage = Math.max(0.5, Math.round(amount * 0.25 * 2) / 2);
    } else if (this.armorType === 'coral') {
      const coastalBonus = this.level.theme === 'coast' ? 0.25 : 0.35;
      actualDamage = Math.max(0.5, Math.round(amount * coastalBonus * 2) / 2);
    } else if (this.armorType === 'diamond') {
      actualDamage = Math.max(1, Math.floor(amount * 0.25));
    } else if (this.armorType === 'gold') {
      actualDamage = Math.max(1, Math.floor(amount * 0.5));
    } else if (this.armorType === 'iron' && amount > 1) {
      actualDamage = amount - 1;
    }

    // Comb Armor frost damage mitigation
    if (this.combArmorType === 'frost_tiara') {
      actualDamage = Math.max(0.5, Math.round(actualDamage * 0.75 * 2) / 2);
    }

    // Shield block damage mitigation
    if (this.player.isBlocking) {
      actualDamage = Math.max(1, Math.floor(actualDamage * 0.5));
      audio.playShieldBlock();
    }

    // Difficulty Mode Modifiers (Easy / Normal / Hard)
    const difficulty = this.saveData.difficulty || 'normal';
    if (difficulty === 'easy') {
      actualDamage = Math.max(1, Math.floor(actualDamage * 0.5));
    } else if (difficulty === 'hard') {
      actualDamage = Math.max(1, Math.ceil(actualDamage * 1.5));
    }

    if (maxDamage !== undefined) {
      actualDamage = Math.min(actualDamage, maxDamage);
    }

    // Crocs, gators, and sharks still take a full 3 hearts even with the Phoenix Feather upgrade
    const isApexWaterPredator = cause === 'shark' || cause === 'crocodile' || cause === 'alligator';
    if (isApexWaterPredator && this.saveData.upgrades?.reviveToken) {
      actualDamage = 3;
    }

    this.tookDamageThisLevel = true;
    this.player.health -= actualDamage;
    if (isApexWaterPredator && actualDamage > 0) {
      this.addFloatingText(
        `-${actualDamage} ❤`,
        this.player.x + this.player.width / 2,
        this.player.y - 18,
        '#f43f5e'
      );
    }
    const combGraceBonus = this.combArmorType === 'copper_crest' ? 0.25 : 0;
    this.player.invulnerableTimer = (difficulty === 'easy' ? 1.7 : (difficulty === 'hard' ? 0.9 : 1.2)) + combGraceBonus;
    this.player.knockbackTimer = hurtEffect === 'electrocuted' ? 0.38 : 0.22;
    this.player.vx = hurtEffect === 'electrocuted' ? dir * 35 : dir * 200;
    this.player.vy = hurtEffect === 'electrocuted' ? -115 : (hurtEffect === 'squashed' ? -130 : -260);

    // Trigger cartoon hit/hazard animation!
    const effectDur = hurtEffect === 'electrocuted' ? 0.98 : 0.74;
    this.player.hurtEffect = hurtEffect;
    this.player.hurtEffectDuration = effectDur;
    this.player.hurtEffectTimer = effectDur;
    this.spawnHurtEffectParticles(hurtEffect, dir);

    audio.playHurt();
    this.triggerScreenShake(
      hurtEffect === 'electrocuted' || actualDamage >= 2 ? 10 : 6.5,
      hurtEffect === 'electrocuted' || actualDamage >= 2 ? 0.34 : 0.22
    );

    this.callbacks.onStatsUpdate(this.player.health, this.coinsEarnedThisLevel, this.player.stage);

    if (this.player.health <= 0) {
      if (this.saveData.upgrades?.reviveToken && !this.reviveTokenUsed) {
        this.reviveTokenUsed = true;
        this.callbacks.onActionStat?.('deaths');
        this.player.health = this.player.maxHealth;
        this.player.invulnerableTimer = 2.5;
        audio.playEvolution();
        this.addFloatingText('★ PHOENIX FEATHER REVIVAL! FULL HEALTH! ★', this.player.x + this.player.width / 2, this.player.y - 35, '#facc15');
        this.callbacks.onStatsUpdate(this.player.health, this.coinsEarnedThisLevel, this.player.stage);
        return;
      }
      this.startDeathAnimation(cause, hurtEffect, dir);
    } else if (actualDamage > 0) {
      this.callbacks.onLifeLost?.(this.player.health, this.player.maxHealth, 'enemy');
    }
  }

  private handlePitFall() {
    if (this.player.isDying) return;
    this.tookDamageThisLevel = true;
    this.player.health -= 1;
    audio.playHurt();
    this.triggerScreenShake(7.5, 0.26);
    this.callbacks.onStatsUpdate(this.player.health, this.coinsEarnedThisLevel, this.player.stage);

    const isCoastNoRaftWaterDrop = this.level.theme === 'coast' && !this.player.onRaft;
    const isRoostriaVoidFall = this.level.theme === 'roostria' || this.level.theme === 'wasteland';

    // Burst of trailing feathers (or water splashes & drowning bubbles on Peckerin Coast!)
    const edgeX = this.player.x + this.player.width / 2;
    const edgeY = isCoastNoRaftWaterDrop
      ? Math.max(this.level.waterLevelY ?? 385, this.level.worldHeight - 40)
      : this.level.worldHeight - 8;
    for (let i = 0; i < 16; i++) {
      if (isCoastNoRaftWaterDrop) {
        const isBubble = i >= 10;
        this.particles.push({
          x: edgeX + (Math.random() - 0.5) * 38,
          y: edgeY,
          vx: (Math.random() - 0.5) * (isBubble ? 44 : 160),
          vy: isBubble ? (-55 - Math.random() * 65) : (-110 - Math.random() * 120),
          size: isBubble ? (2.5 + Math.random() * 3) : (3.5 + Math.random() * 2.5),
          color: isBubble ? '#bae6fd' : (i % 2 === 0 ? '#ffffff' : '#38bdf8'),
          life: isBubble ? 0.9 : 0.55,
          maxLife: isBubble ? 0.9 : 0.55,
          gravity: isBubble ? -35 : 260,
        });
      } else {
        this.particles.push({
          x: edgeX + (Math.random() - 0.5) * 28,
          y: edgeY,
          vx: (Math.random() - 0.5) * 140,
          vy: -130 - Math.random() * 150,
          size: 3.5 + Math.random() * 2,
          color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? (isRoostriaVoidFall ? '#818cf8' : '#fef08a') : (isRoostriaVoidFall ? '#c084fc' : '#f5d0fe'),
          life: 0.65,
          maxLife: 0.65,
          gravity: 160,
        });
      }
    }

    if (this.player.health <= 0) {
      if (this.saveData.upgrades?.reviveToken && !this.reviveTokenUsed) {
        this.reviveTokenUsed = true;
        this.callbacks.onActionStat?.('deaths');
        this.player.health = this.player.maxHealth;
        this.player.invulnerableTimer = 2.5;
        this.player.isFallingToDeath = false;
        audio.playEvolution();
        this.addFloatingText('★ PHOENIX FEATHER REVIVAL! FULL HEALTH! ★', this.player.x + this.player.width / 2, edgeY - 40, '#facc15');
        this.callbacks.onStatsUpdate(this.player.health, this.coinsEarnedThisLevel, this.player.stage);
      } else if (isCoastNoRaftWaterDrop) {
        this.addFloatingText('SPLASH! DROWNING!', edgeX, edgeY - 36, '#38bdf8');
        this.startDeathAnimation('raft_drown', 'falling', 0);
        return;
      } else if (isRoostriaVoidFall) {
        this.addFloatingText('FELL INTO THE VOID!', edgeX, edgeY - 36, '#818cf8');
        this.startDeathAnimation('roostria_void', 'falling', 0);
        return;
      } else {
        this.addFloatingText('SQUAAAWK!', edgeX, edgeY - 36, '#e879f9');
        this.startDeathAnimation('pit', 'falling', 0);
        return;
      }
    }

    // Respawn safely on raft for Peckerin Coast & Swamp Lands levels sailing on open water
    if ((this.level.theme === 'coast' || this.level.theme === 'swamp') && this.level.raft) {
      const raft = this.level.raft;
      if (this.level.id > 36 || raft.state === 'sailing') {
        raft.state = 'sailing';
        raft.laneOffsetY = 0;
        raft.y = this.level.waterLevelY ?? 385;
        raft.vx = 60;
        raft.vy = 0;
        this.player.onRaft = true;
        this.player.x = raft.x + raft.width * 0.36;
        this.player.y = raft.y - this.player.height + 6;
      } else {
        const cp = this.currentCheckpoint || this.level.spawnPoint;
        this.player.x = cp.x;
        this.player.y = cp.y;
      }
    } else {
      // Respawn at safe checkpoint with firm footing & cure lingering pit poison
      const cp = this.currentCheckpoint || this.level.spawnPoint;
      this.player.x = cp.x;
      this.player.y = cp.y;
    }
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.isCrouching = false;
    if (this.player.standingHeight) {
      this.player.height = this.player.standingHeight;
    }
    this.player.poisonTimer = 0;
    this.player.poisonMaxDuration = 0;
    this.player.poisonDrainRemaining = 0;
    this.player.isFallingToDeath = false;
    this.player.hurtEffect = 'falling';
    this.player.hurtEffectDuration = 0.45;
    this.player.hurtEffectTimer = 0.45;
    this.player.onMovingPlatform = null;
    this.player.isJumping = false;
    this.player.isGrounded = true;
    this.player.invulnerableTimer = 2.5;
    this.callbacks.onLifeLost?.(this.player.health, this.player.maxHealth, 'pit');
  }

  private handleGameOver(cause: DeathCause = 'generic') {
    this.isPaused = true;
    this.callbacks.onGameOver(cause);
  }

  private updateRoostriaRocket(dt: number) {
    const rocket = this.level.roostriaRocket;
    if (!rocket) return;
    const pieces = this.level.rocketPieces || [];
    const p = this.player;
    const pCenterX = p.x + p.width / 2;
    const pCenterY = p.y + p.height / 2;

    // 1. Collect any missing rocket pieces & gear
    let collectedCount = 0;
    for (const piece of pieces) {
      if (piece.collected) {
        collectedCount++;
        continue;
      }
      const dist = Math.hypot(pCenterX - piece.x, pCenterY - piece.y);
      if (dist < 42) {
        piece.collected = true;
        collectedCount++;
        audio.playRocketPiecePickup(collectedCount);
        this.addFloatingText(
          `+1 ${piece.label.toUpperCase()} (${collectedCount}/${pieces.length})`,
          piece.x,
          piece.y - 24,
          '#fde047'
        );
        for (let i = 0; i < 14; i++) {
          const ang = (i / 14) * Math.PI * 2;
          const spd = 45 + Math.random() * 85;
          this.particles.push({
            x: piece.x,
            y: piece.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 30,
            size: 3 + Math.random() * 2,
            color: i % 2 === 0 ? '#fde047' : '#38bdf8',
            life: 0.55,
            maxLife: 0.55,
            gravity: 140,
          });
        }
        if (collectedCount >= pieces.length) {
          this.addFloatingText(
            '★ ALL 5 PIECES FOUND! RETURN TO THE ROCKET! ★',
            pCenterX,
            p.y - 44,
            '#4ade80'
          );
        }
      }
    }

    const distToRocketX = Math.abs(pCenterX - rocket.x);
    const nearRocket = distToRocketX < 118 && p.y + p.height >= rocket.y - 52;
    rocket.playerBracing = false;
    rocket.buttonFlash += dt * 4;

    if (rocket.state === 'broken') {
      // Gentle smoke puffs drifting off the crashed broken hull
      if (Math.random() < dt * 4.5) {
        this.particles.push({
          x: rocket.x + 14 + (Math.random() - 0.5) * 32,
          y: rocket.y - 26 + (Math.random() - 0.5) * 14,
          vx: -10 + Math.random() * 20,
          vy: -26 - Math.random() * 24,
          size: 5 + Math.random() * 4,
          color: Math.random() < 0.3 ? '#fb923c' : '#94a3b8',
          life: 0.9,
          maxLife: 0.9,
          gravity: -18,
        });
      }
      // Once all 5 pieces are collected, returning near the rocket automatically begins fixing it!
      if (pieces.length > 0 && collectedCount >= pieces.length && nearRocket) {
        rocket.state = 'fixing';
        rocket.fixProgress = 0;
        this.rocketSparkTimer = 0;
        audio.playRocketFix();
        this.addFloatingText('FIXING ROCKET...', rocket.x, rocket.y - 98, '#38bdf8');
      }
    } else if (rocket.state === 'fixing') {
      rocket.fixProgress = Math.min(1, rocket.fixProgress + dt * 0.58);
      this.rocketSparkTimer -= dt;
      if (this.rocketSparkTimer <= 0) {
        this.rocketSparkTimer = 0.08;
        for (let i = 0; i < 6; i++) {
          this.particles.push({
            x: rocket.x + (Math.random() - 0.5) * 76,
            y: rocket.y - 20 - Math.random() * 28,
            vx: (Math.random() - 0.5) * 140,
            vy: -70 - Math.random() * 90,
            size: 2.5 + Math.random() * 2,
            color: i % 2 === 0 ? '#fde047' : '#38bdf8',
            life: 0.35,
            maxLife: 0.35,
            gravity: 340,
          });
        }
      }
      if (rocket.fixProgress >= 1) {
        rocket.state = 'fixed_tilted';
        this.triggerScreenShake(5, 0.25);
        this.addFloatingText('FIXED! HOLD → TO PUSH ROCKET UPRIGHT!', rocket.x, rocket.y - 106, '#4ade80');
      }
    } else if (rocket.state === 'fixed_tilted') {
      const pushingToward =
        nearRocket &&
        (this.input.right || this.input.attack || (pCenterX > rocket.x + 12 && this.input.left));
      if (pushingToward) {
        rocket.playerBracing = true;
        rocket.pushProgress = Math.min(1, rocket.pushProgress + dt * 0.48);
        const eased = 1 - Math.pow(1 - rocket.pushProgress, 2.2);
        rocket.tiltAngle = 1.18 * (1 - eased);
        this.rocketPushCreakTimer -= dt;
        if (this.rocketPushCreakTimer <= 0) {
          this.rocketPushCreakTimer = 0.28;
          audio.playRocketPushCreak();
          this.addDustPuff(rocket.x + (Math.random() - 0.5) * 28, rocket.y, 2);
          this.triggerScreenShake(2.2, 0.14);
        }
        if (rocket.pushProgress >= 1) {
          rocket.tiltAngle = 0;
          rocket.state = 'upright_ready';
          rocket.playerBracing = false;
          audio.playRocketUprightThud();
          this.triggerScreenShake(8, 0.32);
          this.addDustPuff(rocket.x - 24, rocket.y, 5);
          this.addDustPuff(rocket.x + 24, rocket.y, 5);
          this.addFloatingText('★ UPRIGHT! PRESS X / ▲ TO BOARD! ★', rocket.x, rocket.y - 186, '#fde047');
        }
      }
    } else if (rocket.state === 'upright_ready') {
      rocket.doorOpen = Math.min(1, rocket.doorOpen + dt * 2.6);
    } else if (rocket.state === 'countdown') {
      rocket.countdownTimer = Math.max(0, rocket.countdownTimer - dt);
      const displayNum = Math.max(1, Math.ceil(rocket.countdownTimer));
      if (rocket.countdownTimer > 0 && displayNum < rocket.lastBeepNum) {
        rocket.lastBeepNum = displayNum;
        audio.playRocketCountdownBeep(displayNum);
        this.triggerScreenShake(2.2 + (5 - displayNum) * 1.1, 0.22);
      }
      if (rocket.countdownTimer <= 0) {
        rocket.state = 'blastoff';
        rocket.launchTimer = 0;
        rocket.launchAltitude = 0;
        this.rocketLaunchCompleteFired = false;
        audio.playRocketBlastoff();
        this.triggerScreenShake(12, 0.8);
      }
    } else if (rocket.state === 'blastoff') {
      rocket.launchTimer += dt;
      rocket.launchAltitude += (125 + rocket.launchTimer * rocket.launchTimer * 380) * dt;
      this.triggerScreenShake(Math.min(11, 5 + rocket.launchTimer * 1.6), 0.16);
      if (rocket.launchTimer >= 4.4 && !this.rocketLaunchCompleteFired) {
        this.rocketLaunchCompleteFired = true;
        this.handleLevelClear();
      }
    }
  }

  private damageZlorp(z: import('./types').ZlorpEnemy, amount: number, fromStomp = false) {
    if (z.state === 'defeated') return;
    z.health -= amount;
    z.hurtTimer = 0.25;
    z.vx = (this.player.facing === 'right' ? 1 : -1) * 125;
    z.mouthOpen = 1;
    audio.playZlorpSquelch();
    this.addFloatingText(`-${amount} ❤`, z.x + z.width / 2, z.y - 12, z.color === 'blue' ? '#38bdf8' : '#a3e635');
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: z.x + z.width / 2,
        y: z.y + z.height / 2,
        vx: (Math.random() - 0.5) * 140,
        vy: -50 - Math.random() * 90,
        size: 3 + Math.random() * 2.5,
        color: i % 2 === 0 ? '#bef264' : z.color === 'blue' ? '#38bdf8' : '#84cc16',
        life: 0.4,
        maxLife: 0.4,
        gravity: 260,
      });
    }
    if (z.health <= 0) {
      z.state = 'defeated';
      z.deathDuration = 0.52;
      z.deathTimer = 0.52;
      if (!z.fromBossSummon) {
        this.recordDefeatedWorldEnemy(z.id);
      }
      // Mushy, slushy greenish-yellow blood splat (bigger for evolved spitting Zlorps!)
      const splatScale = z.isSpitter ? 1.48 : 1.0;
      audio.playMushySplat(z.isSpitter);
      this.spawnBloodSplat(z.x + z.width / 2, z.y + z.height, 'zlorp', splatScale);
      const bonus = z.isSpitter ? 18 : 10;
      this.coinsEarnedThisLevel += bonus;
      if (fromStomp) {
        this.addFloatingText(z.isSpitter ? 'BIG SPLAT!' : 'SPLAT!', z.x + z.width / 2, z.y - 42, '#d9f99d');
      }
      this.addFloatingText(`+${bonus} 🪙`, z.x + z.width / 2, z.y - 26, '#fde047');
      this.callbacks.onActionStat?.('enemiesDefeated');
      const entryId = z.isSpitter ? 'zlorp_spitter' : 'zlorp';
      this.reportEncounter(entryId);
      this.callbacks.onEnemyDefeated?.(entryId);
      this.callbacks.onStatsUpdate(this.player.health, this.coinsEarnedThisLevel, this.player.stage);
      this.triggerScreenShake(z.isSpitter ? 6.0 : 4.5, 0.18);
    }
  }

  private updateZlorps(dt: number) {
    const zlorps = this.level.zlorps;
    if (!zlorps) return;
    const p = this.player;
    const pCx = p.x + p.width / 2;
    const pCy = p.y + p.height / 2;

    for (const z of zlorps) {
      z.animTimer += dt;
      if (z.hurtTimer > 0) z.hurtTimer = Math.max(0, z.hurtTimer - dt);

      // Always update in-flight slime balls even if spitter was defeated
      for (let i = z.slimeBalls.length - 1; i >= 0; i--) {
        const b = z.slimeBalls[i];
        b.life -= dt;
        b.vy += 290 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // Player hit check
        if (b.life > 0 && p.invulnerableTimer <= 0 && !p.isDying) {
          const dist = Math.hypot(b.x - pCx, b.y - pCy);
          if (dist < b.radius + 16) {
            if (p.isBlocking) {
              audio.playShieldBlock();
              this.callbacks.onActionStat?.('projectilesDeflected');
              this.addFloatingText('BLOCKED!', pCx, p.y - 16, '#38bdf8');
              p.invulnerableTimer = 0.3;
            } else {
              this.takeDamage(0.5, b.vx >= 0 ? 1 : -1, 'toxic_waste', 'poisoned');
              this.inflictPoison('toxic_waste');
              this.addFloatingText('TOXIC WASTE!', pCx, p.y - 26, '#bef264');
            }
            z.slimeBalls.splice(i, 1);
            continue;
          }
        }
        // Remove expired or off-ground slime balls
        if (b.life <= 0 || b.y > this.level.worldHeight + 40) {
          z.slimeBalls.splice(i, 1);
        }
      }

      if (z.state === 'defeated') {
        if (z.deathTimer && z.deathTimer > 0) {
          z.deathTimer = Math.max(0, z.deathTimer - dt);
        }
        continue;
      }

      const zCx = z.x + z.width / 2;
      const zCy = z.y + z.height / 2;
      const dx = pCx - zCx;
      const dy = pCy - zCy;
      const dist = Math.hypot(dx, dy);

      // When player enters The Reptilian's realm, non-summoned Zlorps flee left and stay away from the boss!
      const rb = this.level.reptilianBoss;
      const fleeFromBoss = Boolean(rb && rb.activated && !z.fromBossSummon);

      // Open mouth reactively whenever player comes close (kept closed while fleeing from boss)!
      const closeMouthTarget = !fleeFromBoss && dist < 175 ? Math.min(1, (175 - dist) / 100) : 0;
      const mouthTarget = !fleeFromBoss && z.state === 'windup' ? 1 : Math.max(closeMouthTarget, z.mouthOpen > 0.7 ? 0.5 : 0);
      z.mouthOpen += (mouthTarget - z.mouthOpen) * Math.min(1, dt * 8);

      const diff = this.saveData.difficulty || 'normal';
      const speedMult = diff === 'easy' ? 0.75 : (diff === 'hard' ? 1.25 : 1.0);
      const detectionRadius = 150;

      if (fleeFromBoss && rb) {
        if (z.state === 'windup') {
          z.state = 'patrol';
          z.spitWindupTimer = 0;
        }
        const safeRightX = Math.max(0, rb.arenaLeft - 240);
        z.patrolRight = Math.min(z.patrolRight, Math.max(z.patrolLeft, safeRightX));
        z.facing = 'left';
        const fleeSpeed = Math.max(z.speed, 118);
        const fleeTargetX = Math.min(z.patrolLeft, safeRightX);
        if (z.x > fleeTargetX) {
          z.x = Math.max(0, Math.max(fleeTargetX, z.x - fleeSpeed * 1.15 * dt));
        }
        continue;
      }

      // Standard enemy AI personality: hurt knockback settle -> detect/alert/chase (1.5x) -> patrol!
      if (z.hurtTimer > 0) {
        z.vx *= 0.88;
        z.x += z.vx * dt;
      } else if (z.state !== 'windup') {
        if (Math.abs(dx) < detectionRadius && Math.abs(p.y - z.y) < 80) {
          if (z.state !== 'chase') {
            audio.playZlorpSquelch();
          }
          z.state = 'chase';
          z.facing = pCx > zCx ? 'right' : 'left';
          z.vx = (z.facing === 'right' ? z.speed * 1.5 : -z.speed * 1.5) * speedMult;
        } else {
          z.state = 'patrol';
          if (z.x <= z.patrolLeft) {
            z.facing = 'right';
          } else if (z.x + z.width >= z.patrolRight) {
            z.facing = 'left';
          }
          z.vx = (z.facing === 'right' ? z.speed : -z.speed) * speedMult;
        }
        z.x += z.vx * dt;
      }
      if (z.x < z.patrolLeft) z.x = z.patrolLeft;
      if (z.x + z.width > z.patrolRight) z.x = z.patrolRight - z.width;

      // Evolved Zlorps spit toxic waste slime balls!
      if (z.isSpitter) {
        z.spitCooldown -= dt;
        if (z.state === 'windup') {
          z.spitWindupTimer -= dt;
          if (z.spitWindupTimer <= 0) {
            const spdX = Math.max(-230, Math.min(230, dx * 1.15));
            const spdY = -175 - Math.min(80, Math.max(0, -dy * 0.45));
            z.slimeBalls.push({
              id: `sb_${z.id}_${Math.random().toString(36).slice(2, 6)}`,
              x: zCx + (z.facing === 'right' ? 16 : -16),
              y: zCy - 2,
              vx: Math.abs(spdX) < 85 ? (z.facing === 'right' ? 140 : -140) : spdX,
              vy: spdY,
              radius: 7.5,
              color: z.color,
              life: 2.8,
            });
            audio.playZlorpSpit();
            z.state = 'patrol';
            z.spitCooldown = 2.4 + Math.random() * 1.1;
          }
        } else if (dist < 380 && Math.abs(dy) < 160 && z.spitCooldown <= 0) {
          z.state = 'windup';
          z.spitWindupTimer = 0.52;
          z.facing = dx >= 0 ? 'right' : 'left';
          audio.playZlorpSquelch();
        }
      }

      // Exact standard enemy body collision & stomp check!
      if (
        !p.isDying &&
        p.x < z.x + z.width &&
        p.x + p.width > z.x &&
        p.y < z.y + z.height &&
        p.y + p.height > z.y
      ) {
        const stompMargin = Math.max(18, z.height * 0.45);
        if (p.vy > 0 && p.y + p.height < z.y + stompMargin) {
          p.vy = -380;
          if (z.hurtTimer <= 0) {
            this.damageZlorp(z, 1, true);
          }
        } else if (p.invulnerableTimer <= 0) {
          this.takeDamage(1, z.facing === 'right' ? 1 : -1, 'zlorp', 'mauled');
        }
      }
    }
  }

  // --- World 10 (Stage 60 Boss Realm): Tiny Space Lizards (Normal & Bomb-Throwing!) & The Reptilian (40 Hearts, Beak-Only 3 DMG!) ---
  private explodeSpaceLizardBomb(
    bomb: { x: number; y: number; radius: number; color: 'violet' | 'lime' },
    floorY: number
  ) {
    audio.playLizardBombExplode();
    this.triggerScreenShake(4.2, 0.14);
    const primary = bomb.color === 'violet' ? '#c084fc' : '#4ade80';
    const secondary = bomb.color === 'violet' ? '#f43f5e' : '#22d3ee';
    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16 + Math.random() * 0.25;
      const spd = 70 + Math.random() * 145;
      this.particles.push({
        x: bomb.x,
        y: Math.min(bomb.y, floorY - 4),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 65,
        size: 3.5 + Math.random() * 3,
        color: i % 3 === 0 ? '#fde047' : i % 2 === 0 ? primary : secondary,
        life: 0.45 + Math.random() * 0.16,
        maxLife: 0.61,
      });
    }
    // Expanding shockwave check against player (can jump clear or shield block!)
    const p = this.player;
    if (!p.isDying) {
      const pCx = p.x + p.width / 2;
      const pCy = p.y + p.height / 2;
      const dist = Math.hypot(pCx - bomb.x, pCy - bomb.y);
      const blastRadius = 44;
      if (dist <= blastRadius && p.invulnerableTimer <= 0) {
        const dir = pCx >= bomb.x ? 1 : -1;
        this.takeDamage(1.0, dir, 'space_lizard', 'burned');
        if (!p.isDying) {
          this.inflictPoison('reptilian_venom');
        }
      }
    }
  }

  private damageSpaceLizard(liz: SpaceLizardMinion, amount: number) {
    if (liz.state === 'defeated' || liz.hurtTimer > 0) return;
    liz.health = Math.max(0, liz.health - amount);
    liz.hurtTimer = 0.25;
    liz.holdingBomb = false;
    liz.spittingVenom = false;
    liz.vx = (this.player.facing === 'right' ? 1 : -1) * 125;
    audio.playZlorpSquelch();
    const cx = liz.x + liz.width / 2;
    const cy = liz.y + liz.height / 2;
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: cx,
        y: cy,
        vx: (Math.random() - 0.5) * 160,
        vy: -Math.random() * 110 - 20,
        size: 3 + Math.random() * 2,
        color: liz.isBomber
          ? (i % 2 === 0 ? '#c084fc' : '#f43f5e')
          : liz.isSpitter
            ? (i % 2 === 0 ? '#a3e635' : '#22c55e')
            : (i % 2 === 0 ? '#10b981' : '#38bdf8'),
        life: 0.42,
        maxLife: 0.42,
      });
    }
    if (liz.health <= 0) {
      liz.state = 'defeated';
      liz.deathDuration = 0.6;
      liz.deathTimer = 0.6;
      if (!liz.fromBossSummon) {
        this.recordDefeatedWorldEnemy(liz.id);
      }
      const splatScale = liz.isBomber || liz.isSpitter ? 1.15 : 0.98;
      audio.playMushySplat(liz.isBomber || liz.isSpitter);
      this.spawnBloodSplat(cx, liz.y + liz.height, 'lizard', splatScale);
      this.addDefeatExplosion(cx, cy);
      this.callbacks.onEnemyDefeated?.('space_lizard');
      const defeatedLabel = liz.isBomber
        ? 'BOMBER DEFEATED!'
        : liz.isSpitter
          ? 'SPITTER DEFEATED!'
          : 'LIZARD DEFEATED!';
      const defeatedColor = liz.isBomber ? '#e879f9' : liz.isSpitter ? '#a3e635' : '#34d399';
      this.addFloatingText(defeatedLabel, cx, liz.y - 12, defeatedColor);
      this.triggerScreenShake(3, 0.12);
    } else {
      const hitColor = liz.isBomber ? '#f0abfc' : liz.isSpitter ? '#bef264' : '#6ee7b7';
      this.addFloatingText(`-${amount} ❤`, cx, liz.y - 10, hitColor);
      this.triggerScreenShake(2, 0.08);
    }
  }

  private updateSpaceLizards(dt: number) {
    const lizards = this.level.spaceLizards;
    if (!lizards || lizards.length === 0) return;
    const p = this.player;
    const pCx = p.x + p.width / 2;
    const pCy = p.y + p.height / 2;
    const diff = this.saveData.difficulty || 'normal';
    const speedMult = diff === 'easy' ? 0.75 : (diff === 'hard' ? 1.25 : 1.0);
    const detectionRadius = 180;

    for (const liz of lizards) {
      const floorY = liz.arenaFloorY ?? 440;
      const minX = (liz.arenaLeft ?? 0) + 12;
      const maxX = (liz.arenaRight ?? this.level.worldWidth) - liz.width - 12;

      // Always update active in-flight plasma bombs even if the bomber was defeated!
      if (liz.bombs && liz.bombs.length > 0) {
        for (let bi = liz.bombs.length - 1; bi >= 0; bi--) {
          const b = liz.bombs[bi];
          b.life -= dt;
          b.fuseTimer -= dt;
          b.vy = Math.min(580, b.vy + 760 * dt);
          b.x += b.vx * dt;
          b.y += b.vy * dt;

          // Keep bombs inside arena horizontal walls with a soft bounce
          if (b.x < minX) {
            b.x = minX;
            b.vx = Math.abs(b.vx) * 0.55;
          } else if (b.x > maxX + liz.width) {
            b.x = maxX + liz.width;
            b.vx = -Math.abs(b.vx) * 0.55;
          }

          // Trailing fuse spark particle
          if (Math.random() < 0.45) {
            this.particles.push({
              x: b.x + (Math.random() - 0.5) * 4,
              y: b.y - b.radius,
              vx: (Math.random() - 0.5) * 35,
              vy: -30 - Math.random() * 25,
              size: 2.2,
              color: b.color === 'violet' ? '#fde047' : '#a3e635',
              life: 0.2,
              maxLife: 0.2,
            });
          }

          const hitPlayer =
            !p.isDying &&
            Math.hypot(pCx - b.x, pCy - b.y) < b.radius + Math.max(p.width, p.height) * 0.42;
          const hitFloor = b.y + b.radius >= b.floorY;

          if (hitPlayer || hitFloor || b.fuseTimer <= 0 || b.life <= 0) {
            this.explodeSpaceLizardBomb(b, b.floorY);
            liz.bombs.splice(bi, 1);
          }
        }
      }

      // Always update active in-flight venom globs even if the spitter was defeated!
      if (liz.venomGlobs && liz.venomGlobs.length > 0) {
        for (let gi = liz.venomGlobs.length - 1; gi >= 0; gi--) {
          const g = liz.venomGlobs[gi];
          g.life -= dt;
          g.vy = Math.min(460, g.vy + 420 * dt);
          g.x += g.vx * dt;
          g.y += g.vy * dt;

          // Trailing venom droplet particle
          if (Math.random() < 0.35) {
            this.particles.push({
              x: g.x + (Math.random() - 0.5) * 4,
              y: g.y + (Math.random() - 0.5) * 4,
              vx: (Math.random() - 0.5) * 28,
              vy: -18 - Math.random() * 20,
              size: 2.2,
              color: Math.random() < 0.5 ? '#a3e635' : '#c084fc',
              life: 0.22,
              maxLife: 0.22,
            });
          }

          const hitPlayer =
            g.life > 0 &&
            !p.isDying &&
            p.invulnerableTimer <= 0 &&
            Math.hypot(pCx - g.x, pCy - g.y) < g.radius + Math.max(p.width, p.height) * 0.4;
          const hitFloor = g.y + g.radius >= g.floorY;

          if (hitPlayer) {
            if (p.isBlocking) {
              audio.playShieldBlock();
              this.callbacks.onActionStat?.('projectilesDeflected');
              this.addFloatingText('BLOCKED!', pCx, p.y - 16, '#38bdf8');
              p.invulnerableTimer = 0.3;
            } else {
              this.takeDamage(0.5, g.vx >= 0 ? 1 : -1, 'space_lizard', 'poisoned');
              if (!p.isDying) {
                this.inflictPoison('reptilian_venom');
              }
              this.addFloatingText('VENOM!', pCx, p.y - 24, '#a3e635');
            }
            liz.venomGlobs.splice(gi, 1);
            continue;
          }

          if (hitFloor || g.life <= 0 || g.x < minX - 24 || g.x > maxX + liz.width + 24) {
            // Splash particles on ground hit
            if (hitFloor) {
              for (let s = 0; s < 5; s++) {
                this.particles.push({
                  x: g.x,
                  y: g.floorY - 2,
                  vx: (Math.random() - 0.5) * 90,
                  vy: -35 - Math.random() * 55,
                  size: 2.4,
                  color: s % 2 === 0 ? '#a3e635' : '#10b981',
                  life: 0.28,
                  maxLife: 0.28,
                });
              }
            }
            liz.venomGlobs.splice(gi, 1);
          }
        }
      }

      if (liz.state === 'defeated') {
        if (liz.deathTimer && liz.deathTimer > 0) {
          liz.deathTimer = Math.max(0, liz.deathTimer - dt);
        }
        continue;
      }
      liz.animTimer += dt;
      if (liz.hurtTimer > 0) liz.hurtTimer = Math.max(0, liz.hurtTimer - dt);
      if (liz.biteCooldown > 0) liz.biteCooldown = Math.max(0, liz.biteCooldown - dt);
      if (liz.bombCooldown !== undefined && liz.bombCooldown > 0) {
        liz.bombCooldown = Math.max(0, liz.bombCooldown - dt);
      }
      if (liz.spitCooldown !== undefined && liz.spitCooldown > 0) {
        liz.spitCooldown = Math.max(0, liz.spitCooldown - dt);
      }

      const lCx = liz.x + liz.width / 2;
      const dx = pCx - lCx;
      const distX = Math.abs(dx);

      // Apply gravity so spawned lizards drop cleanly onto the realm floor
      liz.vy = Math.min(620, liz.vy + 980 * dt);
      liz.y += liz.vy * dt;
      if (liz.y + liz.height >= floorY) {
        liz.y = floorY - liz.height;
        liz.vy = 0;
      }

      // Standard enemy AI personality: hurt knockback settle -> detect/alert/chase (1.5x) -> patrol + bite lunge (or arcing bomb toss for Bombers!)
      if (liz.hurtTimer > 0) {
        liz.vx *= 0.88;
        liz.x = Math.max(minX, Math.min(maxX, liz.x + liz.vx * dt));
      } else if (liz.isBomber && liz.holdingBomb) {
        // Brief visible windup holding the glowing bomb overhead before lobbing
        liz.facing = dx >= 0 ? 'right' : 'left';
        liz.jawOpen = Math.min(0.85, liz.jawOpen + dt * 5);
        liz.stateTimer -= dt;
        if (liz.stateTimer <= 0) {
          liz.holdingBomb = false;
          if (!liz.bombs) liz.bombs = [];
          const flightTime = 0.72 + Math.min(0.32, distX / 900);
          const targetX = pCx + (p.vx || 0) * 0.2;
          const clampedDx = Math.max(-360, Math.min(360, targetX - lCx));
          const vx = clampedDx / flightTime;
          const vy = -Math.min(430, Math.max(255, 0.5 * 760 * flightTime - (pCy - (liz.y - 12)) / flightTime));
          liz.bombs.push({
            id: `liz_bomb_${liz.id}_${Date.now()}_${Math.random()}`,
            x: lCx + (liz.facing === 'right' ? 8 : -8),
            y: liz.y - 10,
            vx,
            vy,
            radius: 9,
            life: 2.6,
            fuseTimer: 1.65,
            maxFuse: 1.65,
            color: (liz.bombs.length + Math.floor(liz.animTimer)) % 2 === 0 ? 'violet' : 'lime',
            floorY,
          });
          liz.bombCooldown = (diff === 'hard' ? 2.1 : diff === 'easy' ? 3.6 : 2.6);
          audio.playLizardBombThrow();
        }
      } else if (liz.isSpitter && liz.spittingVenom) {
        // Brief visible windup swelling glowing venom inside open jaws before spitting!
        liz.facing = dx >= 0 ? 'right' : 'left';
        liz.jawOpen = Math.min(1, liz.jawOpen + dt * 7);
        liz.stateTimer -= dt;
        if (Math.random() < 0.3) {
          this.particles.push({
            x: lCx + (liz.facing === 'right' ? 14 : -14),
            y: liz.y + 4,
            vx: (liz.facing === 'right' ? 22 : -22) + (Math.random() - 0.5) * 20,
            vy: -18 - Math.random() * 18,
            size: 2.2,
            color: '#a3e635',
            life: 0.22,
            maxLife: 0.22,
          });
        }
        if (liz.stateTimer <= 0) {
          liz.spittingVenom = false;
          if (!liz.venomGlobs) liz.venomGlobs = [];
          const dir = liz.facing === 'right' ? 1 : -1;
          const speedX = Math.max(185, Math.min(340, distX * 0.92 + 95));
          const flightTime = Math.max(0.32, distX / speedX);
          const launchX = lCx + dir * 15;
          const launchY = liz.y + 3;
          const rawVy = (pCy - launchY - 0.5 * 420 * flightTime * flightTime) / flightTime;
          const vy = Math.max(-290, Math.min(-75, rawVy));
          liz.venomGlobs.push({
            id: `liz_ven_${liz.id}_${Date.now()}_${Math.random()}`,
            x: launchX,
            y: launchY,
            vx: dir * speedX,
            vy,
            radius: 7.5,
            life: 2.4,
            floorY,
          });
          liz.spitCooldown = diff === 'hard' ? 1.9 : diff === 'easy' ? 3.3 : 2.35;
          liz.jawOpen = 0.25;
          audio.playZlorpSpit();
        }
      } else if (liz.state === 'bite_windup') {
        liz.jawOpen = Math.min(1, liz.jawOpen + dt * 7);
        liz.stateTimer -= dt;
        if (liz.stateTimer <= 0) {
          liz.state = 'biting';
          liz.stateTimer = 0.24;
          liz.vx = (liz.facing === 'right' ? 1 : -1) * 235 * speedMult;
        }
      } else if (liz.state === 'biting') {
        liz.stateTimer -= dt;
        liz.x = Math.max(minX, Math.min(maxX, liz.x + liz.vx * dt));
        if (liz.stateTimer <= 0) {
          liz.state = 'chase';
          liz.vx = 0;
          liz.biteCooldown = 1.1;
          liz.jawOpen = 0.15;
        }
      } else if (
        liz.isBomber &&
        distX >= 95 &&
        distX < 460 &&
        (liz.bombCooldown ?? 0) <= 0 &&
        liz.vy === 0
      ) {
        // Start telegraphing bomb throw!
        liz.facing = dx >= 0 ? 'right' : 'left';
        liz.holdingBomb = true;
        liz.stateTimer = 0.55;
        liz.vx = 0;
      } else if (
        liz.isSpitter &&
        distX >= 72 &&
        distX < 470 &&
        (liz.spitCooldown ?? 0) <= 0 &&
        liz.vy === 0
      ) {
        // Start telegraphing venom spit!
        liz.facing = dx >= 0 ? 'right' : 'left';
        liz.spittingVenom = true;
        liz.stateTimer = 0.46;
        liz.vx = 0;
      } else if (distX < detectionRadius && Math.abs(p.y - liz.y) < 80) {
        if (liz.state !== 'chase') {
          audio.playLizardBite();
        }
        liz.state = 'chase';
        liz.jawOpen += ((distX < 105 ? 0.65 : 0.12) - liz.jawOpen) * Math.min(1, dt * 8);
        liz.facing = dx >= 0 ? 'right' : 'left';
        liz.vx = (liz.facing === 'right' ? liz.speed * 1.5 : -liz.speed * 1.5) * speedMult;
        liz.x = Math.max(minX, Math.min(maxX, liz.x + liz.vx * dt));

        if (distX < 62 && liz.biteCooldown <= 0 && Math.abs(p.y + p.height - (liz.y + liz.height)) < 58) {
          liz.state = 'bite_windup';
          liz.stateTimer = 0.34;
          audio.playLizardBite();
        }
      } else {
        liz.state = 'patrol';
        liz.jawOpen += (0.12 - liz.jawOpen) * Math.min(1, dt * 8);
        if (liz.x <= minX) liz.facing = 'right';
        else if (liz.x >= maxX) liz.facing = 'left';
        liz.vx = (liz.facing === 'right' ? liz.speed : -liz.speed) * speedMult;
        liz.x = Math.max(minX, Math.min(maxX, liz.x + liz.vx * dt));
      }

      // Exact standard enemy body collision & stomp check!
      if (
        !p.isDying &&
        p.x < liz.x + liz.width &&
        p.x + p.width > liz.x &&
        p.y < liz.y + liz.height &&
        p.y + p.height > liz.y
      ) {
        const stompMargin = 14;
        if (p.vy > 0 && p.y + p.height < liz.y + stompMargin) {
          p.vy = -380;
          if (liz.hurtTimer <= 0) {
            this.damageSpaceLizard(liz, 1);
          }
        } else if (p.invulnerableTimer <= 0) {
          audio.playLizardBite();
          this.takeDamage(1, liz.facing === 'right' ? 1 : -1, 'space_lizard', 'mauled', 1);
        }
      }
    }
  }

  private damageReptilianBoss(rb: ReptilianBoss, dmg: number) {
    if (rb.state === 'defeated' || rb.invulnerableTimer > 0) return;
    const prevPhase = rb.phase;
    rb.health = Math.max(0, rb.health - dmg);
    rb.invulnerableTimer = 0.38;
    rb.hurtTimer = 0.25;
    // Once a higher stage is reached, never downgrade back (even while regenerating in Max Rage!)
    const hpPhase: 1 | 2 | 3 = rb.health <= 14 ? 3 : rb.health <= 27 ? 2 : 1;
    if (hpPhase > rb.phase) rb.phase = hpPhase;
    if (rb.health > 0 && rb.phase > prevPhase) {
      audio.playReptilianRoar();
      if (rb.phase === 2) {
        this.triggerScreenShake(9, 0.45);
        this.addFloatingText('★ STAGE 2 — ENRAGED STAGE! ★', rb.x + rb.width / 2, rb.y - 34, '#38bdf8');
      } else if (rb.phase === 3) {
        this.triggerScreenShake(13, 0.65);
        this.addFloatingText('★ STAGE 3 — MAX RAGE! ★', rb.x + rb.width / 2, rb.y - 38, '#ef4444');
        const bx = rb.x + rb.width / 2;
        const by = rb.y + rb.height * 0.45;
        for (let i = 0; i < 24; i++) {
          const ang = (Math.PI * 2 * i) / 24;
          const spd = 120 + Math.random() * 140;
          this.particles.push({
            x: bx,
            y: by,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: 4 + Math.random() * 3,
            color: i % 4 === 0 ? '#ef4444' : i % 4 === 1 ? '#fde047' : i % 4 === 2 ? '#38bdf8' : '#a855f7',
            life: 0.68,
            maxLife: 0.68,
          });
        }
      }
    }
    audio.playBossHit(Math.max(1, Math.round((rb.maxHealth - rb.health) / 6)));
    this.triggerScreenShake(5.5, 0.16);

    const cx = rb.x + rb.width / 2;
    const cy = rb.y + rb.height * 0.45;
    for (let i = 0; i < 12; i++) {
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 32,
        y: cy + (Math.random() - 0.5) * 32,
        vx: (Math.random() - 0.5) * 210,
        vy: -Math.random() * 140 - 30,
        size: 3.5 + Math.random() * 2.5,
        color: i % 3 === 0 ? '#fde047' : i % 2 === 0 ? '#10b981' : '#38bdf8',
        life: 0.48,
        maxLife: 0.48,
      });
    }
    this.addFloatingText(`-${dmg} BEAK!`, cx, rb.y - 16, '#fde047');

    if (rb.health <= 0) {
      rb.state = 'defeated';
      rb.defeatTimer = 0;
      rb.venomGlobs = [];
      rb.slashArcs = [];
      // Clear any lingering venom/toxic ticks when the boss falls so player cannot die after winning!
      this.player.poisonTimer = 0;
      this.player.poisonMaxDuration = 0;
      this.player.poisonTickTimer = 0;
      this.player.poisonDrainRemaining = 0;
      this.player.poisonKind = 'venom';
      audio.playReptilianDeathRoarScreech();
      audio.playMusic('victory', 1.15);
      this.triggerScreenShake(18, 1.4);
      // Initial energy surge sparks around the shocked roaring boss
      for (let i = 0; i < 22; i++) {
        const ang = (Math.PI * 2 * i) / 22 + Math.random() * 0.2;
        const spd = 90 + Math.random() * 140;
        this.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          size: 4 + Math.random() * 3,
          color: i % 3 === 0 ? '#38bdf8' : i % 3 === 1 ? '#4ade80' : '#a855f7',
          life: 0.85,
          maxLife: 0.85,
        });
      }
      // Clear any leftover summoned minions & bombs on boss defeat
      if (this.level.zlorps) {
        this.level.zlorps.forEach(z => {
          z.slimeBalls = [];
          if (z.fromBossSummon) z.state = 'defeated';
        });
      }
      if (this.level.spaceLizards) {
        this.level.spaceLizards.forEach(l => {
          l.bombs = [];
          l.venomGlobs = [];
          if (l.fromBossSummon) l.state = 'defeated';
        });
      }
      this.recordDefeatedWorldEnemy(rb.id);
      this.callbacks.onEnemyDefeated?.('the_reptilian');
      this.addFloatingText('★ THE REPTILIAN DEFEATED! ★', cx, rb.y - 36, '#34d399');
    }
  }

  private spawnReptilianSummons(rb: ReptilianBoss) {
    if (!this.level.zlorps) this.level.zlorps = [];
    if (!this.level.spaceLizards) this.level.spaceLizards = [];
    rb.summonWaveCount += 1;

    // Stage 1 (Normal Rage): Zlorps ONLY
    // Stage 2 (Enraged Stage) & Stage 3 (Max Rage): Zlorps AND Lizards of every type!
    const kind: 'zlorps' | 'lizards' | 'both' =
      rb.phase === 1 ? 'zlorps' : 'both';
    rb.summonKind = kind;
    rb.maxSummonTime = rb.phase === 3 ? 12 : rb.phase === 2 ? 15 : 16;
    rb.summonTimer = rb.maxSummonTime;

    audio.playReptilianSummon();
    this.triggerScreenShake(6, 0.25);

    const spawnBurst = (bx: number, by: number, colorA: string, colorB: string) => {
      for (let i = 0; i < 12; i++) {
        this.particles.push({
          x: bx,
          y: by,
          vx: (Math.random() - 0.5) * 180,
          vy: -Math.random() * 140 - 30,
          size: 3.5 + Math.random() * 2.5,
          color: i % 2 === 0 ? colorA : colorB,
          life: 0.55,
          maxLife: 0.55,
        });
      }
    };

    const arenaMid = (rb.arenaLeft + rb.arenaRight) / 2;

    if (kind === 'zlorps' || kind === 'both') {
      const count = 2;
      for (let i = 0; i < count; i++) {
        const sx = arenaMid - 340 + i * 680;
        const zColor: 'blue' | 'green' = i % 2 === 0 ? 'green' : 'blue';
        const isSpitter = rb.phase >= 2 && i === 1;
        const zHp = isSpitter ? 9 : 5;
        this.level.zlorps.push({
          id: `rb_zl_${rb.summonWaveCount}_${i}_${Date.now()}`,
          x: Math.max(rb.arenaLeft + 48, Math.min(rb.arenaRight - 88, sx)),
          y: rb.arenaFloorY - 24,
          vx: 0,
          vy: 0,
          width: 36,
          height: 24,
          patrolLeft: rb.arenaLeft + 24,
          patrolRight: rb.arenaRight - 64,
          facing: sx < this.player.x ? 'right' : 'left',
          color: zColor,
          isSpitter,
          health: zHp,
          maxHealth: zHp,
          speed: rb.phase === 3 ? 82 : rb.phase === 2 ? 70 : 60,
          state: 'patrol',
          mouthOpen: 0,
          animTimer: i * 0.7,
          spitCooldown: isSpitter ? (rb.phase === 3 ? 1.9 : 2.6) : 99,
          spitWindupTimer: 0,
          hurtTimer: 0,
          slimeBalls: [],
          fromBossSummon: true,
        });
        spawnBurst(sx + 18, rb.arenaFloorY - 22, '#38bdf8', '#22c55e');
      }
      this.reportEncounter('zlorp');
    }

    if (kind === 'both') {
      // Spawn ALL 3 Lizard types in Enraged Stage & Max Rage: Normal (0), Spitter (1), Bomber (2)!
      const count = 3;
      const span = 340;
      for (let i = 0; i < count; i++) {
        const sx = arenaMid - ((count - 1) * span) / 2 + i * span;
        const isBomber = i === 2;
        const isSpitter = i === 1;
        this.level.spaceLizards.push({
          id: `rb_liz_${rb.summonWaveCount}_${i}_${Date.now()}`,
          x: Math.max(rb.arenaLeft + 48, Math.min(rb.arenaRight - 88, sx)),
          y: rb.arenaFloorY - 68,
          vx: 0,
          vy: -120,
          width: 36,
          height: 24,
          facing: sx < this.player.x ? 'right' : 'left',
          health: 3,
          maxHealth: 3,
          speed: isBomber
            ? (rb.phase === 3 ? 86 : 76)
            : isSpitter
              ? (rb.phase === 3 ? 90 : 80)
              : (rb.phase === 3 ? 98 : 86),
          state: 'patrol',
          stateTimer: 0,
          biteCooldown: 0.9,
          hurtTimer: 0,
          animTimer: i * 0.5,
          jawOpen: 0.2,
          fromBossSummon: true,
          isBomber,
          bombCooldown: isBomber ? (rb.phase === 3 ? 1.35 : 1.7) : 99,
          holdingBomb: false,
          bombs: [],
          isSpitter,
          spitCooldown: isSpitter ? (rb.phase === 3 ? 1.05 : 1.35) : 99,
          spittingVenom: false,
          venomGlobs: [],
          arenaLeft: rb.arenaLeft,
          arenaRight: rb.arenaRight,
          arenaFloorY: rb.arenaFloorY,
        });
        spawnBurst(
          sx + 17,
          rb.arenaFloorY - 40,
          isBomber ? '#c084fc' : isSpitter ? '#a3e635' : '#10b981',
          isBomber ? '#f43f5e' : isSpitter ? '#22c55e' : '#22d3ee'
        );
      }
      this.reportEncounter('space_lizard');
    }

    const label =
      kind === 'zlorps'
        ? 'DEFEAT THE SUMMONED ZLORPS!'
        : rb.phase === 3
          ? 'MAX RAGE! ALL ZLORPS & LIZARDS!'
          : 'DEFEAT ZLORPS & ALL LIZARD TYPES!';
    this.addFloatingText(label, rb.x + rb.width / 2, rb.y - 26, rb.phase === 3 ? '#f87171' : '#fde047');
  }

  private getActiveReptilianMinionCount(): number {
    let count = 0;
    if (this.level.zlorps) {
      for (const z of this.level.zlorps) {
        if (z.fromBossSummon && z.state !== 'defeated') count++;
      }
    }
    if (this.level.spaceLizards) {
      for (const l of this.level.spaceLizards) {
        if (l.fromBossSummon && l.state !== 'defeated') count++;
      }
    }
    return count;
  }

  private finishReptilianAttack(rb: ReptilianBoss, baseCooldown?: number) {
    rb.vx = 0;
    rb.clawSwing = 0;
    rb.tailWhipAngle = 0;
    rb.jawOpen = 0.1;
    rb.spikeGlowColor = null;
    rb.atomicBeamAlpha = 0;
    rb.attacksSinceTired = (rb.attacksSinceTired ?? 0) + 1;
    if (rb.attacksSinceTired >= 4) {
      // Exhausted after exactly 4 attacks — lower head and wait for ONE bare beak hit to the head!
      rb.state = 'tired';
      rb.stateTimer = rb.phase === 3 ? 3.0 : rb.phase === 2 ? 3.6 : 4.4;
      rb.tiredHitLanded = false;
      rb.jawOpen = 0.55;
      audio.playReptilianRoar();
      this.addFloatingText('★ TIRED! HIT HIS HEAD (3 DMG)! ★', rb.x + rb.width / 2, rb.y - 26, '#fde047');
    } else {
      rb.state = 'idle';
      const defaultCd = rb.phase === 3 ? 0.44 : rb.phase === 2 ? 0.7 : 0.96;
      rb.attackCooldown = baseCooldown !== undefined
        ? (rb.phase === 3 ? Math.min(baseCooldown, 0.52) : baseCooldown)
        : defaultCd;
    }
  }

  private updateReptilianBoss(dt: number) {
    const rb = this.level.reptilianBoss;
    if (!rb) return;
    const p = this.player;
    const pCx = p.x + p.width / 2;
    const pCy = p.y + p.height / 2;
    const rbCx = rb.x + rb.width / 2;
    const rbCy = rb.y + rb.height / 2;

    rb.animTimer += dt;
    if (rb.invulnerableTimer > 0) rb.invulnerableTimer = Math.max(0, rb.invulnerableTimer - dt);
    if (rb.hurtTimer > 0) rb.hurtTimer = Math.max(0, rb.hurtTimer - dt);
    if (rb.doomShockwaveTimer > 0) rb.doomShockwaveTimer = Math.max(0, rb.doomShockwaveTimer - dt);

    // Smooth visual HP bar drain matching Cockatrice
    if (rb.displayHealth === undefined) {
      rb.displayHealth = rb.health;
    } else if (rb.displayHealth > rb.health) {
      rb.displayHealth = Math.max(rb.health, rb.displayHealth - 18 * dt);
    } else if (rb.displayHealth < rb.health) {
      rb.displayHealth = rb.health;
    }

    // Update slash arcs
    for (let i = rb.slashArcs.length - 1; i >= 0; i--) {
      const arc = rb.slashArcs[i];
      arc.life -= dt;
      arc.x += (arc.facing === 'right' ? 1 : -1) * 210 * dt;
      if (arc.life <= 0) rb.slashArcs.splice(i, 1);
    }

    // Update in-flight venom globs even if boss finishes an attack or falls
    for (let i = rb.venomGlobs.length - 1; i >= 0; i--) {
      const g = rb.venomGlobs[i];
      g.life -= dt;
      g.vy += 320 * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;

      if (g.life > 0 && p.invulnerableTimer <= 0 && !p.isDying) {
        const dist = Math.hypot(g.x - pCx, g.y - pCy);
        if (dist < g.radius + 17) {
          if (p.isBlocking) {
            audio.playShieldBlock();
            this.callbacks.onActionStat?.('projectilesDeflected');
            this.addFloatingText('BLOCKED!', pCx, p.y - 16, '#38bdf8');
            p.invulnerableTimer = 0.35;
          } else {
            this.takeDamage(0.5, g.vx >= 0 ? 1 : -1, 'reptilian_venom', 'poisoned');
            this.inflictPoison('reptilian_venom');
            this.addFloatingText('VENOM!', pCx, p.y - 26, '#c084fc');
          }
          rb.venomGlobs.splice(i, 1);
          continue;
        }
      }
      if (g.life <= 0 || g.y > this.level.worldHeight + 40) {
        rb.venomGlobs.splice(i, 1);
      }
    }

    if (rb.state === 'defeated') {
      const prevDef = rb.defeatTimer;
      rb.defeatTimer += dt;
      rb.spikeGlowColor = null;
      rb.atomicBeamAlpha = 0;
      // At 0.88s trigger the massive blue-greenish-purple atomic detonation burst!
      if (prevDef < 0.88 && rb.defeatTimer >= 0.88) {
        this.triggerScreenShake(22, 0.85);
        const atomicColors = ['#38bdf8', '#22d3ee', '#34d399', '#4ade80', '#a855f7', '#c084fc', '#e0f2fe'];
        for (let i = 0; i < 42; i++) {
          const ang = (Math.PI * 2 * i) / 42 + (Math.random() - 0.5) * 0.2;
          const spd = 110 + Math.random() * 260;
          this.particles.push({
            x: rbCx,
            y: rb.y + rb.height * 0.45,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 85,
            size: 5 + Math.random() * 5,
            color: atomicColors[i % atomicColors.length],
            life: 0.95 + Math.random() * 0.55,
            maxLife: 1.5,
            gravity: 110,
          });
        }
      } else if (rb.defeatTimer >= 0.88 && rb.defeatTimer < 2.2 && Math.random() < 0.55) {
        const atomicColors = ['#38bdf8', '#2dd4bf', '#4ade80', '#a855f7', '#d8b4fe'];
        this.particles.push({
          x: rbCx + (Math.random() - 0.5) * 140,
          y: rb.y + rb.height * (0.25 + Math.random() * 0.6),
          vx: (Math.random() - 0.5) * 120,
          vy: -70 - Math.random() * 140,
          size: 4 + Math.random() * 5,
          color: atomicColors[Math.floor(Math.random() * atomicColors.length)],
          life: 0.75 + Math.random() * 0.35,
          maxLife: 1.1,
        });
      }
      return;
    }

    // Activate boss realm when the player crosses the gateway!
    if (!rb.activated) {
      if (p.x >= rb.arenaLeft + 26) {
        rb.activated = true;
        rb.state = 'roar_intro';
        rb.stateTimer = 1.45;
        rb.facing = 'left';
        rb.attacksSinceTired = 0;
        rb.tiredHitLanded = false;
        audio.playReptilianRoar();
        audio.playMusic('reptilian_boss', 0.85);
        this.reportEncounter('the_reptilian');
        this.triggerScreenShake(9, 0.5);
        this.addFloatingText('★ REALM OF THE REPTILIAN ★', rbCx - 80, rb.y - 36, '#34d399');
        this.addFloatingText('DODGE 4 ATTACKS -> HIT HEAD (3 DMG)!', pCx, p.y - 30, '#fde047');
      }
      return;
    }

    // Seal player inside the Boss Realm until The Reptilian is defeated
    if (p.x < rb.arenaLeft + 6) {
      p.x = rb.arenaLeft + 6;
      if (p.vx < 0) p.vx = 0;
    }
    if (p.x + p.width > rb.arenaRight - 6) {
      p.x = rb.arenaRight - p.width - 6;
      if (p.vx > 0) p.vx = 0;
    }

    const dx = pCx - rbCx;
    const distX = Math.abs(dx);
    // 3-Stage Pace: Normal Rage (1.15x), Enraged Stage (1.36x), Max Rage (1.64x)!
    const speedScale = rb.phase === 3 ? 1.64 : rb.phase === 2 ? 1.36 : 1.15;

    // STAGE 3 — MAX RAGE: steady slow health regeneration in boss health bar (capped at 20 HP so player can beat him!)
    const regenCap = Math.round(rb.maxHealth * 0.5);
    const canRegen =
      rb.phase === 3 &&
      rb.activated &&
      rb.health > 0 &&
      rb.health < regenCap &&
      rb.state !== 'dormant' &&
      rb.state !== 'roar_intro' &&
      rb.state !== 'countdown' &&
      rb.state !== 'tired' &&
      rb.state !== 'stunned' &&
      rb.state !== 'hurt';
    rb.isRegenerating = canRegen;
    if (canRegen) {
      rb.health = Math.min(regenCap, rb.health + 0.52 * dt);
      if (Math.random() < 0.16) {
        this.particles.push({
          x: rb.x + Math.random() * rb.width,
          y: rb.y + 30 + Math.random() * (rb.height - 45),
          vx: (Math.random() - 0.5) * 18,
          vy: -42 - Math.random() * 28,
          size: 3,
          color: Math.random() < 0.5 ? '#fde047' : '#4ade80',
          life: 0.45,
          maxLife: 0.45,
        });
      }
    }

    const pickAtomicSpot = (avoidX?: number): number => {
      let target = Math.max(rb.arenaLeft + 74, Math.min(rb.arenaRight - 74, pCx));
      if (avoidX !== undefined && Math.abs(target - avoidX) < 260) {
        // Guarantee second shot hits a DIFFERENT spot across the 1600px arena!
        const goLeft = avoidX > (rb.arenaLeft + rb.arenaRight) / 2;
        target = goLeft
          ? Math.max(rb.arenaLeft + 88, avoidX - 340)
          : Math.min(rb.arenaRight - 88, avoidX + 340);
      }
      return target;
    };

    switch (rb.state) {
      case 'roar_intro':
        rb.jawOpen = Math.min(1, rb.jawOpen + dt * 4.5);
        rb.stateTimer -= dt;
        if (rb.stateTimer <= 0) {
          rb.state = 'countdown';
          rb.countdownTimer = 3.99;
          rb.countdownText = '3..';
          rb.jawOpen = 0.1;
          audio.playCountdownPip(3);
        }
        break;

      case 'countdown':
        rb.facing = dx >= 0 ? 'right' : 'left';
        rb.countdownTimer = (rb.countdownTimer ?? 3.99) - dt;
        if (rb.countdownTimer > 3.0) {
          if (rb.countdownText !== '3..') {
            rb.countdownText = '3..';
            audio.playCountdownPip(3);
          }
        } else if (rb.countdownTimer > 2.0) {
          if (rb.countdownText !== '2..') {
            rb.countdownText = '2..';
            audio.playCountdownPip(2);
          }
        } else if (rb.countdownTimer > 1.0) {
          if (rb.countdownText !== '1..') {
            rb.countdownText = '1..';
            audio.playCountdownPip(1);
          }
        } else if (rb.countdownTimer > 0) {
          if (rb.countdownText !== 'FIGHT !') {
            rb.countdownText = 'FIGHT !';
            audio.playFightFanfare();
          }
        } else {
          rb.state = 'idle';
          rb.attackCooldown = 0.6;
          rb.countdownText = undefined;
          audio.playReptilianRoar();
        }
        break;

      case 'idle':
        rb.facing = dx >= 0 ? 'right' : 'left';
        rb.jawOpen += (0.1 - rb.jawOpen) * Math.min(1, dt * 6);
        rb.clawSwing *= Math.max(0, 1 - dt * 8);
        rb.tailWhipAngle = (rb.tailWhipAngle ?? 0) * Math.max(0, 1 - dt * 8);
        rb.spikeGlowColor = null;
        rb.atomicBeamAlpha = 0;
        rb.attackCooldown -= dt;
        if (rb.attackCooldown <= 0) {
          // Exciting 6-attack rotation mixing Claw Slash, Bite (Venom), Tail Whip, Venom Spit, Venom Atomic Breath (2 spots), and Summons!
          const pattern: Array<'claw' | 'bite' | 'tail_whip' | 'venom' | 'atomic' | 'summon'> = [
            'claw',
            'bite',
            'atomic',
            'tail_whip',
            'venom',
            'summon',
          ];
          const chosen = pattern[rb.attackPatternIndex % pattern.length];
          rb.attackPatternIndex += 1;
          rb.lastAttackKind = chosen;

          if (chosen === 'claw') {
            rb.state = 'stalk';
            rb.stateTimer = rb.phase === 3 ? 0.56 : 0.85;
          } else if (chosen === 'bite') {
            rb.state = 'prepare_bite';
            rb.stateTimer = rb.phase === 3 ? 0.38 : rb.phase === 2 ? 0.5 : 0.64;
            rb.facing = dx >= 0 ? 'right' : 'left';
            rb.biteLungeDir = dx >= 0 ? 1 : -1;
            audio.playReptilianRoar();
            this.addFloatingText(rb.phase === 3 ? 'MAX BITE!' : 'BITE!', rbCx, rb.y - 22, rb.phase === 3 ? '#f87171' : '#c084fc');
          } else if (chosen === 'tail_whip') {
            rb.state = 'prepare_tail_whip';
            rb.stateTimer = rb.phase === 3 ? 0.42 : rb.phase === 2 ? 0.52 : 0.66;
            rb.facing = dx >= 0 ? 'right' : 'left';
            this.addFloatingText(
              rb.phase === 3 ? 'SPIKED TAIL WHIP — JUMP!' : 'TAIL WHIP — JUMP!',
              rbCx,
              rb.y - 22,
              rb.phase === 3 ? '#f87171' : '#38bdf8'
            );
          } else if (chosen === 'venom') {
            rb.state = 'prepare_venom';
            rb.stateTimer = rb.phase === 3 ? 0.36 : rb.phase === 2 ? 0.48 : 0.6;
            rb.facing = dx >= 0 ? 'right' : 'left';
            audio.playReptilianRoar();
          } else if (chosen === 'atomic') {
            const firstColor: 'blue' | 'green' = rb.attackPatternIndex % 2 === 0 ? 'blue' : 'green';
            rb.state = 'atomic_charge_1';
            rb.stateTimer = rb.phase === 3 ? 0.64 : rb.phase === 2 ? 0.78 : 0.94;
            rb.atomicShotNumber = 1;
            rb.spikeGlowColor = firstColor;
            rb.atomicTargetX = pickAtomicSpot();
            rb.atomicTargetY = rb.arenaFloorY;
            rb.facing = (rb.atomicTargetX >= rbCx) ? 'right' : 'left';
            rb.atomicBeamAlpha = 0;
            audio.playReptilianAtomicCharge(firstColor);
            this.addFloatingText(
              rb.phase === 3 ? 'MAX ATOMIC BEAM — MOVE!' : 'DODGE THE SPOT!',
              rb.atomicTargetX,
              rb.arenaFloorY - 95,
              rb.phase === 3 ? '#c084fc' : firstColor === 'blue' ? '#38bdf8' : '#4ade80'
            );
          } else {
            rb.state = 'prepare_summon';
            rb.stateTimer = 0.76;
            audio.playReptilianSummon();
            this.addFloatingText('SUMMONING MINIONS!', rbCx, rb.y - 24, '#38bdf8');
          }
        }
        break;

      case 'stalk':
        rb.facing = dx >= 0 ? 'right' : 'left';
        rb.x = Math.max(
          rb.arenaLeft + 10,
          Math.min(rb.arenaRight - rb.width - 10, rb.x + (dx >= 0 ? 1 : -1) * 180 * speedScale * dt)
        );
        rb.stateTimer -= dt;
        if (distX < 185 || rb.stateTimer <= 0) {
          rb.state = 'prepare_claw';
          rb.stateTimer = rb.phase === 3 ? 0.28 : rb.phase === 2 ? 0.38 : 0.5;
          rb.facing = dx >= 0 ? 'right' : 'left';
        }
        break;

      case 'prepare_claw':
        rb.clawSwing = Math.max(-1, rb.clawSwing - dt * 4.8);
        rb.jawOpen = Math.min(0.85, rb.jawOpen + dt * 4.5);
        rb.stateTimer -= dt;
        if (rb.stateTimer <= 0) {
          rb.state = 'clawing';
          rb.stateTimer = rb.phase === 3 ? 0.28 : 0.35;
          audio.playReptilianSlash();
          const dir = rb.facing === 'right' ? 1 : -1;
          rb.vx = dir * 355 * speedScale;
          rb.slashArcs.push({
            x: rbCx + dir * 78,
            y: rbCy + 10,
            facing: rb.facing,
            life: 0.36,
            maxLife: 0.36,
          });
          if (rb.phase >= 2) {
            rb.slashArcs.push({
              x: rbCx + dir * 112,
              y: rbCy - 6,
              facing: rb.facing,
              life: 0.28,
              maxLife: 0.28,
            });
          }
          if (rb.phase === 3) {
            rb.slashArcs.push({
              x: rbCx + dir * 142,
              y: rbCy + 18,
              facing: rb.facing,
              life: 0.28,
              maxLife: 0.28,
            });
          }
          this.triggerScreenShake(6, 0.16);
        }
        break;

      case 'clawing':
        rb.clawSwing = Math.min(1.2, rb.clawSwing + dt * 11.5);
        rb.x = Math.max(rb.arenaLeft + 10, Math.min(rb.arenaRight - rb.width - 10, rb.x + rb.vx * dt));
        rb.stateTimer -= dt;
        if (!p.isDying && p.invulnerableTimer <= 0) {
          const dir = rb.facing === 'right' ? 1 : -1;
          const clawX = dir > 0 ? rbCx + 28 : rbCx - 140;
          const clawW = 112;
          if (
            p.x + p.width > clawX &&
            p.x < clawX + clawW &&
            p.y + p.height > rb.y + 26 &&
            p.y < rb.y + rb.height
          ) {
            if (p.isBlocking) {
              audio.playShieldBlock();
              p.invulnerableTimer = 0.45;
              p.vx = dir * 215;
              this.addFloatingText('BLOCKED!', pCx, p.y - 16, '#38bdf8');
            } else {
              this.takeDamage(1, dir, 'the_reptilian', 'mauled');
              this.addFloatingText('SLASH!', pCx, p.y - 24, '#34d399');
            }
          }
        }
        if (rb.stateTimer <= 0) {
          this.finishReptilianAttack(rb);
        }
        break;

      // NEW ATTACK 1: Venomous Bite Attack (lunge + chomp inflicting VENOM!)
      case 'prepare_bite':
        rb.facing = dx >= 0 ? 'right' : 'left';
        rb.biteLungeDir = dx >= 0 ? 1 : -1;
        rb.jawOpen = Math.min(1, rb.jawOpen + dt * 5.8);
        rb.stateTimer -= dt;
        if (rb.stateTimer <= 0) {
          rb.state = 'biting';
          rb.stateTimer = 0.36;
          audio.playReptilianBite();
          rb.vx = (rb.biteLungeDir ?? -1) * 395 * speedScale;
          this.triggerScreenShake(8, 0.2);
        }
        break;

      case 'biting':
        rb.x = Math.max(rb.arenaLeft + 10, Math.min(rb.arenaRight - rb.width - 10, rb.x + rb.vx * dt));
        rb.jawOpen = rb.stateTimer > 0.16 ? 1.0 : Math.max(0.05, rb.jawOpen - dt * 10);
        rb.stateTimer -= dt;
        if (!p.isDying && p.invulnerableTimer <= 0) {
          const dir = rb.biteLungeDir ?? (rb.facing === 'right' ? 1 : -1);
          const jawX = dir > 0 ? rbCx + 24 : rbCx - 132;
          const jawW = 108;
          if (
            p.x + p.width > jawX &&
            p.x < jawX + jawW &&
            p.y + p.height > rb.y + 18 &&
            p.y < rb.y + rb.height - 24
          ) {
            if (p.isBlocking) {
              audio.playShieldBlock();
              p.invulnerableTimer = 0.45;
              p.vx = dir * 220;
              this.addFloatingText('BLOCKED!', pCx, p.y - 16, '#38bdf8');
            } else {
              this.takeDamage(1, dir, 'the_reptilian', 'poisoned');
              this.inflictPoison('reptilian_venom');
              this.addFloatingText('VENOM BITE!', pCx, p.y - 26, '#c084fc');
            }
          }
        }
        if (rb.stateTimer <= 0) {
          this.finishReptilianAttack(rb);
        }
        break;

      // NEW ATTACK 2: Sweeping Tail Whip (low horizontal shock sweep — jump over it!)
      case 'prepare_tail_whip':
        rb.tailWhipAngle = Math.max(-1.1, (rb.tailWhipAngle ?? 0) - dt * 4.2);
        rb.jawOpen = Math.min(0.6, rb.jawOpen + dt * 2.8);
        rb.stateTimer -= dt;
        if (rb.stateTimer <= 0) {
          rb.state = 'tail_whipping';
          rb.stateTimer = 0.48;
          audio.playReptilianTailWhip();
          this.triggerScreenShake(9, 0.24);
        }
        break;

      case 'tail_whipping': {
        const prog = 1 - Math.max(0, rb.stateTimer / 0.48);
        rb.tailWhipAngle = -1.1 + prog * 3.4;
        rb.stateTimer -= dt;
        // Wide low tail sweep hitbox scaled to colossal 1.62x Reptilian (jump cleanly over or use ledges!)
        if (!p.isDying && p.invulnerableTimer <= 0 && prog > 0.12 && prog < 0.90) {
          const sweepLeft = rbCx - 225;
          const sweepRight = rbCx + 225;
          const sweepTop = rb.arenaFloorY - 58;
          if (
            p.x + p.width > sweepLeft &&
            p.x < sweepRight &&
            p.y + p.height > sweepTop
          ) {
            const kDir = pCx >= rbCx ? 1 : -1;
            const isMaxRage = rb.phase === 3;
            if (p.isBlocking) {
              audio.playShieldBlock();
              if (isMaxRage) {
                this.takeDamage(1.0, kDir, 'the_reptilian', 'mauled');
                this.addFloatingText('HEAVY BLOCK!', pCx, p.y - 18, '#f59e0b');
              } else {
                p.invulnerableTimer = 0.4;
                p.vx = kDir * 260;
                this.addFloatingText('BLOCKED!', pCx, p.y - 16, '#38bdf8');
              }
            } else {
              this.takeDamage(isMaxRage ? 2.0 : 1.0, kDir, 'the_reptilian', 'mauled');
              p.vy = isMaxRage ? -290 : -225;
              this.addFloatingText(
                isMaxRage ? 'SPIKED TAIL WHIP! (-2)' : 'TAIL WHIP!',
                pCx,
                p.y - 24,
                isMaxRage ? '#f87171' : '#38bdf8'
              );
            }
          }
        }
        if (rb.stateTimer <= 0) {
          this.finishReptilianAttack(rb);
        }
        break;
      }

      case 'prepare_venom':
        rb.facing = dx >= 0 ? 'right' : 'left';
        rb.jawOpen = Math.min(1, rb.jawOpen + dt * 5.6);
        rb.stateTimer -= dt;
        if (rb.stateTimer <= 0) {
          rb.state = 'spitting_venom';
          rb.stateTimer = 0.36;
          audio.playReptilianVenomSpit();
          const dir = rb.facing === 'right' ? 1 : -1;
          const mouthX = rbCx + dir * 62;
          const mouthY = rb.y + 51;
          const globCount = rb.phase === 3 ? 5 : rb.phase === 2 ? 4 : 3;
          for (let i = 0; i < globCount; i++) {
            const spread = (i - (globCount - 1) / 2) * 84;
            rb.venomGlobs.push({
              id: `rv_${Date.now()}_${i}`,
              x: mouthX,
              y: mouthY,
              vx: Math.max(-440, Math.min(440, dir * Math.max(210, Math.min(365, distX * 0.9)) + spread)),
              vy: -220 - i * 24,
              radius: 11,
              life: 3.4,
            });
          }
        }
        break;

      case 'spitting_venom':
        rb.stateTimer -= dt;
        rb.jawOpen = Math.max(0.1, rb.jawOpen - dt * 2.5);
        if (rb.stateTimer <= 0) {
          this.finishReptilianAttack(rb);
        }
        break;

      // NEW ATTACK 3: Venom Atomic Breath (dorsal spikes light up BLUE or GREEN, locks 1 spot, fires, then repeats on a DIFFERENT spot!)
      case 'atomic_charge_1':
      case 'atomic_charge_2':
        rb.jawOpen = Math.min(1, rb.jawOpen + dt * 4.0);
        rb.facing = (rb.atomicTargetX ?? pCx) >= rbCx ? 'right' : 'left';
        rb.atomicBeamAlpha = 0;
        rb.stateTimer -= dt;
        if (rb.stateTimer <= 0) {
          rb.state = rb.state === 'atomic_charge_1' ? 'atomic_fire_1' : 'atomic_fire_2';
          rb.stateTimer = rb.phase === 3 ? 0.56 : rb.phase === 2 ? 0.62 : 0.74;
          rb.atomicBeamAlpha = 1;
          audio.playReptilianAtomicBreath();
          this.triggerScreenShake(rb.phase === 3 ? 16 : 12, rb.phase === 3 ? 0.65 : 0.55);
        }
        break;

      case 'atomic_fire_1':
      case 'atomic_fire_2': {
        rb.jawOpen = 1;
        rb.atomicBeamAlpha = Math.max(0.25, Math.min(1, rb.stateTimer * 2.4));
        const targetX = rb.atomicTargetX ?? rbCx;
        const isMaxRage = rb.phase === 3;
        const hitHalfW = isMaxRage ? 78 : 52;
        // Single-spot thick laser impact zone (~156px wide in Max Rage, ~104px in Stages 1–2!)
        if (!p.isDying && p.invulnerableTimer <= 0 && rb.stateTimer > 0.08) {
          const hitBeam =
            Math.abs(pCx - targetX) < hitHalfW &&
            p.y + p.height > rb.arenaFloorY - 260;
          if (hitBeam) {
            const kDir = pCx >= rbCx ? 1 : -1;
            if (p.isBlocking) {
              audio.playShieldBlock();
              this.takeDamage(isMaxRage ? 1.0 : 0.5, kDir, 'reptilian_venom', 'poisoned');
              this.addFloatingText(isMaxRage ? 'SCORCHING BLOCK!' : 'SEARING BLOCK!', pCx, p.y - 18, isMaxRage ? '#c084fc' : '#38bdf8');
            } else {
              this.takeDamage(isMaxRage ? 2.5 : 1.5, kDir, 'reptilian_venom', 'poisoned');
              this.inflictPoison('reptilian_venom');
              this.addFloatingText(isMaxRage ? 'MAX ATOMIC BEAM!' : 'ATOMIC VENOM!', pCx, p.y - 26, isMaxRage ? '#c084fc' : '#4ade80');
            }
          }
        }
        rb.stateTimer -= dt;
        if (rb.stateTimer <= 0) {
          if (rb.state === 'atomic_fire_1') {
            // Immediately re-aim onto a DIFFERENT spot with opposite blue/green spike glow!
            const secondColor: 'blue' | 'green' = rb.spikeGlowColor === 'blue' ? 'green' : 'blue';
            const nextX = pickAtomicSpot(rb.atomicTargetX);
            rb.state = 'atomic_charge_2';
            rb.stateTimer = rb.phase === 3 ? 0.58 : rb.phase === 2 ? 0.72 : 0.88;
            rb.atomicShotNumber = 2;
            rb.spikeGlowColor = secondColor;
            rb.atomicTargetX = nextX;
            rb.atomicTargetY = rb.arenaFloorY;
            rb.facing = nextX >= rbCx ? 'right' : 'left';
            rb.atomicBeamAlpha = 0;
            audio.playReptilianAtomicCharge(secondColor);
            this.addFloatingText(
              rb.phase === 3 ? 'MAX SECOND SPOT!' : 'SECOND SPOT!',
              nextX,
              rb.arenaFloorY - 95,
              rb.phase === 3 ? '#c084fc' : secondColor === 'blue' ? '#38bdf8' : '#4ade80'
            );
          } else {
            this.finishReptilianAttack(rb);
          }
        }
        break;
      }

      case 'prepare_summon':
        rb.jawOpen = Math.min(1, rb.jawOpen + dt * 3.2);
        rb.stateTimer -= dt;
        if (rb.stateTimer <= 0) {
          this.spawnReptilianSummons(rb);
          rb.state = 'waiting_summons';
        }
        break;

      case 'waiting_summons': {
        rb.facing = dx >= 0 ? 'right' : 'left';
        const remaining = this.getActiveReptilianMinionCount();
        rb.summonTimer -= dt;
        if (remaining <= 0) {
          rb.state = 'stunned';
          rb.stateTimer = 4.6;
          rb.stunHitsTaken = 0;
          audio.playBossStunKnockdown();
          this.triggerScreenShake(7, 0.3);
          this.addFloatingText('★ STUNNED! HIT HIM 2 TIMES! (3 DMG) ★', rbCx, rb.y - 26, '#fde047');
        } else if (rb.summonTimer <= 0) {
          rb.state = 'summon_doom_blast';
          rb.stateTimer = 1.0;
          rb.doomShockwaveTimer = 0.95;
          audio.playReptilianRoar();
          this.triggerScreenShake(14, 0.55);
          this.addFloatingText('★ REPTILIAN BLAST! ★', rbCx, rb.y - 28, '#f43f5e');
          if (!p.isDying && p.invulnerableTimer <= 0) {
            if (p.isBlocking) {
              audio.playShieldBlock();
              this.takeDamage(0.5, pCx >= rbCx ? 1 : -1, 'the_reptilian', 'mauled');
              this.addFloatingText('PARTIAL BLOCK!', pCx, p.y - 18, '#38bdf8');
            } else {
              this.takeDamage(2.0, pCx >= rbCx ? 1 : -1, 'the_reptilian', 'mauled');
              this.inflictPoison('reptilian_venom');
            }
          }
          if (this.level.zlorps) {
            this.level.zlorps.forEach(z => { if (z.fromBossSummon) z.state = 'defeated'; });
          }
          if (this.level.spaceLizards) {
            this.level.spaceLizards.forEach(l => {
              l.bombs = [];
              l.venomGlobs = [];
              if (l.fromBossSummon) l.state = 'defeated';
            });
          }
        }
        break;
      }

      case 'summon_doom_blast':
        rb.stateTimer -= dt;
        if (rb.stateTimer <= 0) {
          this.finishReptilianAttack(rb, 1.1);
        }
        break;

      // TIRED after 4 attacks — waits for 1 bare beak hit on his HEAD (3 DMG)!
      case 'tired':
        rb.jawOpen = 0.48 + Math.sin(rb.animTimer * 6.5) * 0.22;
        rb.clawSwing = 0;
        rb.spikeGlowColor = null;
        rb.stateTimer -= dt;
        if (rb.stateTimer <= 0) {
          rb.attacksSinceTired = 0;
          rb.tiredHitLanded = false;
          rb.state = 'idle';
          rb.attackCooldown = rb.phase === 3 ? 0.44 : rb.phase === 2 ? 0.68 : 0.9;
        }
        break;

      case 'hurt':
        rb.jawOpen = 0.65;
        rb.stateTimer -= dt;
        if (rb.stateTimer <= 0) {
          rb.state = 'idle';
          rb.attackCooldown = rb.phase === 3 ? 0.46 : rb.phase === 2 ? 0.68 : 0.92;
        }
        break;

      case 'stunned':
        rb.jawOpen = 0.25;
        rb.stateTimer -= dt;
        if (rb.stateTimer <= 0) {
          rb.attacksSinceTired = 0;
          rb.state = 'idle';
          rb.attackCooldown = 0.8;
        }
        break;
    }

    // Contact / stomp check against The Reptilian (tight core body padding inside 240x190 hitbox!)
    if (!p.isDying && rb.state !== 'roar_intro' && rb.state !== 'countdown') {
      const overlap =
        p.x + p.width - 6 > rb.x + 48 &&
        p.x + 6 < rb.x + rb.width - 48 &&
        p.y + p.height > rb.y + 22 &&
        p.y < rb.y + rb.height;
      if (overlap) {
        const isStomp = p.vy > 40 && p.y + p.height - p.vy * dt <= rb.y + 48;
        if (isStomp) {
          p.vy = -380;
          audio.playRockSmash();
          this.addFloatingText(
            rb.state === 'tired' ? 'PECK HIS HEAD! (3 DMG)' : 'BEAK ONLY! (3 DMG)',
            rbCx,
            rb.y - 16,
            '#fde047'
          );
        } else if (rb.state !== 'stunned' && rb.state !== 'tired' && rb.state !== 'hurt' && p.invulnerableTimer <= 0) {
          const knockDir = pCx >= rbCx ? 1 : -1;
          if (p.isBlocking) {
            audio.playShieldBlock();
            p.invulnerableTimer = 0.45;
            p.vx = knockDir * 160;
          } else {
            this.takeDamage(1, knockDir, 'the_reptilian', 'mauled');
          }
        }
      }
    }
  }

  private updateGeysers(dt: number) {
    const geysers = this.level.geysers;
    if (!geysers) return;
    const p = this.player;
    const pCx = p.x + p.width / 2;
    const pCy = p.y + p.height / 2;

    for (const g of geysers) {
      g.timer -= dt;
      if (g.state === 'dormant') {
        if (g.timer <= 0) {
          g.state = 'bubbling';
          g.timer = g.warningDuration;
        }
      } else if (g.state === 'bubbling') {
        if (Math.random() < dt * 10) {
          g.fumeParticles.push({
            x: g.x + (Math.random() - 0.5) * 20,
            y: g.y - g.height,
            vx: (Math.random() - 0.5) * 28,
            vy: -36 - Math.random() * 44,
            radius: 4 + Math.random() * 4,
            life: 0.55,
            maxLife: 0.55,
          });
        }
        if (g.timer <= 0) {
          g.state = 'erupting';
          g.timer = g.eruptDuration;
          if (Math.abs(pCx - g.x) < 420) {
            audio.playGeyserHiss();
            this.triggerProximityShake(g.x, g.y, 4.5, 0.25, 420);
          }
        }
      } else if (g.state === 'erupting') {
        if (Math.random() < dt * 26) {
          g.fumeParticles.push({
            x: g.x + (Math.random() - 0.5) * 22,
            y: g.y - g.height + 2,
            vx: (Math.random() - 0.5) * 40,
            vy: -165 - Math.random() * 90,
            radius: 7 + Math.random() * 8,
            life: 0.72,
            maxLife: 0.72,
          });
        }
        // Toxic fume column damages player & inflicts toxic waste!
        if (p.invulnerableTimer <= 0 && !p.isDying) {
          const hitX = Math.abs(pCx - g.x) < 26;
          const hitY = pCy > g.y - g.height - g.plumeHeight && pCy < g.y - 6;
          if (hitX && hitY) {
            this.takeDamage(1, pCx >= g.x ? 1 : -1, 'geyser', 'poisoned');
            this.inflictPoison('toxic_waste');
            this.player.vy = -260;
            this.addFloatingText('TOXIC FUMES!', pCx, p.y - 24, '#bef264');
          }
        }
        if (g.timer <= 0) {
          g.state = 'cooldown';
          g.timer = g.cooldownDuration;
        }
      } else if (g.state === 'cooldown') {
        if (g.timer <= 0) {
          g.state = 'dormant';
          g.timer = g.dormantDuration;
        }
      }

      // Advance fume particles
      for (let i = g.fumeParticles.length - 1; i >= 0; i--) {
        const fp = g.fumeParticles[i];
        fp.life -= dt;
        fp.x += fp.vx * dt;
        fp.y += fp.vy * dt;
        fp.radius += dt * 10;
        if (fp.life <= 0) g.fumeParticles.splice(i, 1);
      }
    }
  }

  public trySampleNearby(): boolean {
    const nodes = this.level.sampleNodes;
    if (!nodes) return false;
    const p = this.player;
    const pCx = p.x + p.width / 2;
    const pCy = p.y + p.height / 2;

    let closest: import('./types').SpaceSampleNode | null = null;
    let bestDist = 86;
    for (const node of nodes) {
      if (!node.present || node.collected) continue;
      const d = Math.hypot(pCx - node.x, pCy - node.y);
      if (d < bestDist) {
        bestDist = d;
        closest = node;
      }
    }
    if (!closest) return false;

    closest.collected = true;
    p.hasSampler = true;
    p.isSampling = true;
    p.samplerTimer = 0.6;
    p.facing = closest.x >= pCx ? 'right' : 'left';
    this.activeSampleTargetId = closest.id;

    const sample = getSampleById(closest.sampleId);
    if (!sample) return true;

    const rarityOrder = RARITY_META[sample.rarity].order;
    audio.playSamplerScan(rarityOrder);

    const prevDiscovered = Array.isArray(this.saveData.discoveredSamples) ? this.saveData.discoveredSamples : [];
    const isNew = !prevDiscovered.includes(sample.id);
    const nextDiscovered = isNew ? [...prevDiscovered, sample.id].slice(0, 70) : prevDiscovered;
    const prevInv = this.saveData.sampleInventory || {};
    const nextInv = { ...prevInv, [sample.id]: Math.min(999, (prevInv[sample.id] || 0) + 1) };

    this.saveData.hasSampler = true;
    this.saveData.discoveredSamples = nextDiscovered;
    this.saveData.sampleInventory = nextInv;
    this.callbacks.onSaveDataUpdate?.({
      hasSampler: true,
      discoveredSamples: nextDiscovered,
      sampleInventory: nextInv,
    });

    this.addFloatingText(
      isNew
        ? `★ NEW! ${sample.name.toUpperCase()} (${RARITY_META[sample.rarity].label})`
        : `+1 ${sample.name.toUpperCase()}`,
      closest.x,
      closest.y - 26,
      RARITY_META[sample.rarity].glowHex
    );

    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const spd = 40 + Math.random() * 85;
      this.particles.push({
        x: closest.x,
        y: closest.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        size: 2.5 + Math.random() * 2.5,
        color: i % 2 === 0 ? sample.color : sample.accent,
        life: 0.55,
        maxLife: 0.55,
      });
    }
    return true;
  }

  private updateSampleNodes(dt: number) {
    const nodes = this.level.sampleNodes;
    if (!nodes) return;
    for (const node of nodes) {
      if (!node.present || node.collected) continue;
      if (Math.random() < dt * 2.2) {
        const def = getSampleById(node.sampleId);
        this.particles.push({
          x: node.x + (Math.random() - 0.5) * 18,
          y: node.y + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 14,
          vy: -20 - Math.random() * 22,
          size: 2,
          color: def ? def.accent : '#67e8f9',
          life: 0.5,
          maxLife: 0.5,
        });
      }
    }
  }

  private handleLevelClear() {
    this.isPaused = true;
    audio.playLevelClear();

    if (!this.tookDamageThisLevel) {
      this.callbacks.onActionStat?.('levelsClearedWithoutDamage');
    }

    if (this.level.id === 60) {
      // Conquered all 15 stages of The Roostria Planet — trigger Farmer Jed rematch / THE END finale!
      audio.playVictory();
      this.callbacks.onVictory(this.coinsEarnedThisLevel);
    } else {
      // Level 45 clears smoothly into World 10: The Roostria Planet!
      // Level 30 clears smoothly without an end cutscene and unlocks World 7: the Desert lands!
      // Level 15 triggers Teen Chicken evolution inside World 4 (unless already replaying as an adult!)
      const nextLevel = this.level.id + 1;
      if (nextLevel === 15 && this.player.stage !== 'adult') {
        this.callbacks.onEvolution('teen');
      } else {
        this.callbacks.onLevelClear(this.level.id, this.coinsEarnedThisLevel);
      }
    }
  }

  public triggerScreenShake(intensity: number, duration: number) {
    const clampedIntensity = Math.min(18, Math.max(1, intensity));
    const clampedDuration = Math.max(0.08, duration);
    if (this.shakeTimer > 0) {
      const currentStrength = this.shakeIntensity * (this.shakeTimer / Math.max(0.01, this.shakeDuration));
      if (clampedIntensity >= currentStrength * 0.85) {
        this.shakeIntensity = Math.max(this.shakeIntensity, clampedIntensity);
        this.shakeDuration = Math.max(this.shakeTimer, clampedDuration);
        this.shakeTimer = Math.max(this.shakeTimer, clampedDuration);
      }
    } else {
      this.shakeIntensity = clampedIntensity;
      this.shakeDuration = clampedDuration;
      this.shakeTimer = clampedDuration;
    }
  }

  private triggerProximityShake(
    worldX: number,
    worldY: number,
    maxIntensity: number,
    duration: number,
    maxRange = 580
  ) {
    const pCenterX = this.player.x + this.player.width / 2;
    const pCenterY = this.player.y + this.player.height / 2;
    const dist = Math.hypot(pCenterX - worldX, pCenterY - worldY);
    if (dist > maxRange) return;
    const falloff = 1 - dist / maxRange;
    const intensity = maxIntensity * (0.28 + 0.72 * falloff);
    this.triggerScreenShake(intensity, duration);
  }

  private updateCamera(dt: number) {
    const maxCamX = Math.max(0, this.level.worldWidth - this.canvasWidth);
    const maxCamY = Math.max(0, this.level.worldHeight - this.canvasHeight);
    const targetX = Math.max(0, Math.min(this.player.x + this.player.width / 2 - this.canvasWidth / 2, maxCamX));
    const targetY = Math.max(0, Math.min(this.player.y + this.player.height / 2 - this.canvasHeight / 2, maxCamY));

    // Smooth camera lerp on the unshaken base position with crisp sub-pixel settling
    this.baseCamX += (targetX - this.baseCamX) * 0.14;
    this.baseCamY += (targetY - this.baseCamY) * 0.1;

    if (Math.abs(targetX - this.baseCamX) < 0.35) this.baseCamX = targetX;
    if (Math.abs(targetY - this.baseCamY) < 0.35) this.baseCamY = targetY;

    this.baseCamX = Math.max(0, Math.min(this.baseCamX, maxCamX));
    this.baseCamY = Math.max(0, Math.min(this.baseCamY, maxCamY));

    // Apply decaying high-frequency screen shake offset on top of the settled base camera
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const progress = this.shakeTimer / Math.max(0.01, this.shakeDuration);
      const mag = this.shakeIntensity * progress * progress;
      this.shakeOffsetX = Math.round((Math.sin(this.time * 68) * 0.65 + (Math.random() * 2 - 1) * 0.35) * mag);
      this.shakeOffsetY = Math.round((Math.cos(this.time * 57) * 0.65 + (Math.random() * 2 - 1) * 0.35) * mag);
    } else {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }

    this.camera.x = this.baseCamX + this.shakeOffsetX;
    this.camera.y = this.baseCamY + this.shakeOffsetY;
  }

  // --- Particles & VFX ---

  private addDustPuff(x: number, y: number, count = 4) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y - 2,
        vx: (Math.random() - 0.5) * 40,
        vy: -Math.random() * 25,
        size: 3 + Math.random() * 3,
        color: '#e2e8f0',
        life: 0.35,
        maxLife: 0.35,
      });
    }
  }

  private addColorfulJumpDustBurst(x: number, y: number, count = 8) {
    const colors = ['#fde047', '#38bdf8', '#4ade80', '#f472b6', '#c084fc', '#fb923c', '#ffffff'];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y - 2 - Math.random() * 4,
        vx: (Math.random() - 0.5) * 95,
        vy: -15 - Math.random() * 45,
        size: Math.random() > 0.35 ? 4 : 3,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.3 + Math.random() * 0.14,
        maxLife: 0.44,
        gravity: 190,
      });
    }
  }

  private addDashAttackPixelTrail(count = 4) {
    const p = this.player;
    const tailDir = p.facing === 'right' ? -1 : 1;
    const originX = p.facing === 'right' ? p.x + 2 : p.x + p.width - 2;
    const originY = p.y + p.height * 0.55;
    const weaponColors =
      this.swordType === 'iron'
        ? ['#f8fafc', '#cbd5e1', '#94a3b8', '#fde047', '#ffffff']
        : ['#f43f5e', '#fb923c', '#fde047', '#4ade80', '#38bdf8', '#ffffff'];

    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: originX + tailDir * (Math.random() * 10),
        y: originY + (Math.random() - 0.5) * (p.height * 0.72),
        vx: tailDir * (55 + Math.random() * 85),
        vy: (Math.random() - 0.5) * 50 - 10,
        size: Math.random() > 0.3 ? 4 : 3,
        color: weaponColors[Math.floor(Math.random() * weaponColors.length)],
        life: 0.24 + Math.random() * 0.12,
        maxLife: 0.36,
        gravity: 90,
      });
    }
  }

  private addCoinSparkles(x: number, y: number) {
    for (let i = 0; i < 6; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 80,
        vy: (Math.random() - 0.5) * 80,
        size: 3,
        color: '#fde047',
        life: 0.45,
        maxLife: 0.45,
      });
    }
  }

  private addDefeatExplosion(x: number, y: number) {
    const colors = ['#f87171', '#fb923c', '#facc15', '#ffffff'];
    for (let i = 0; i < 16; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 140,
        vy: (Math.random() - 0.5) * 140,
        size: 3 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.5,
        maxLife: 0.5,
      });
    }
  }

  public addFloatingText(text: string, x: number, y: number, color: string) {
    this.floatingTexts.push({
      id: Math.random().toString(),
      text,
      x,
      y,
      color,
      life: 0.9,
      maxLife: 0.9,
    });
  }

  private findPlatformBelow(x: number, y: number): { platform: Platform; y: number } | null {
    let best: { platform: Platform; y: number } | null = null;
    for (const p of this.level.platforms) {
      if (x >= p.x && x <= p.x + p.width && p.y >= y) {
        if (best === null || p.y < best.y) {
          best = { platform: p, y: p.y };
        }
      }
    }
    return best;
  }

  private findSurfaceBelow(x: number, y: number): number | null {
    const hit = this.findPlatformBelow(x, y);
    return hit ? hit.y : null;
  }

  private spawnAirborneFalconBlood(x: number, y: number) {
    if (this.saveData.disableGore) return;
    const dropCount = 15;
    for (let i = 0; i < dropCount; i++) {
      const spreadX = (Math.random() - 0.5) * 34;
      const spreadY = (Math.random() - 0.5) * 14;
      const dx = x + spreadX;
      const dy = y + spreadY;
      const scale = i < 4 ? (0.85 + Math.random() * 0.3) : (0.42 + Math.random() * 0.42);
      const targetY = this.findSurfaceBelow(dx, dy);
      this.bloodSplats.push({
        id: `drip_${Math.random().toString(36).slice(2, 9)}`,
        x: dx,
        y: dy,
        radiusX: 4.5 * scale,
        radiusY: 9.5 * scale,
        life: 3.6,
        maxLife: 3.6,
        kind: 'red',
        scale,
        lobes: [],
        droplets: [],
        isDrip: true,
        vx: (Math.random() - 0.5) * 24,
        vy: 15 + Math.random() * 115 + i * 6,
        targetY,
        dripLength: 14 * scale + Math.random() * 12,
      });
    }
    if (this.bloodSplats.length > 48) {
      this.bloodSplats = this.bloodSplats.slice(this.bloodSplats.length - 48);
    }

    // Fine liquid crimson droplets dripping downward from mid-air impact
    const splashColors = ['#ef4444', '#dc2626', '#b91c1c', '#991b1b', '#fca5a5'];
    for (let i = 0; i < 16; i++) {
      const spdX = (Math.random() - 0.5) * 65;
      const spdY = 20 + Math.random() * 95;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 12,
        vx: spdX,
        vy: spdY,
        size: 2.2 + Math.random() * 3.0,
        color: splashColors[i % splashColors.length],
        life: 0.75 + Math.random() * 0.45,
        maxLife: 1.2,
        gravity: 440,
      });
    }
  }

  private spawnBloodSplat(
    x: number,
    y: number,
    kind: 'red' | 'zlorp' | 'lizard',
    scale = 1.0,
    withParticles = true,
    attachPlatform?: Platform
  ) {
    if (this.saveData.disableGore) return;
    const lobeCount = kind === 'red' ? 6 : 7;
    const lobes: BloodSplat['lobes'] = [];
    for (let i = 0; i < lobeCount; i++) {
      const ang = (Math.PI * 2 * i) / lobeCount + (Math.random() - 0.5) * 0.45;
      const dist = (6 + Math.random() * 14) * scale;
      lobes.push({
        ox: Math.cos(ang) * dist,
        oy: Math.sin(ang) * dist * 0.34,
        rx: (7 + Math.random() * 7) * scale,
        ry: (3 + Math.random() * 2.5) * scale,
        rot: (Math.random() - 0.5) * 0.4,
      });
    }
    const dropCount = kind === 'red' ? 6 : Math.round(8 * scale);
    const droplets: BloodSplat['droplets'] = [];
    for (let i = 0; i < dropCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = (18 + Math.random() * 22) * scale;
      droplets.push({
        ox: Math.cos(ang) * dist,
        oy: Math.sin(ang) * dist * 0.34,
        r: (2 + Math.random() * 2.6) * scale,
      });
    }
    // Auto-attach to a moving platform underneath if caller didn't specify one explicitly
    let targetPlatform = attachPlatform;
    if (!targetPlatform) {
      for (const p of this.level.platforms) {
        if (p.isMoving && x >= p.x - 4 && x <= p.x + p.width + 4 && Math.abs(p.y - y) <= 10) {
          targetPlatform = p;
          break;
        }
      }
    }
    const clampedX = targetPlatform
      ? Math.max(targetPlatform.x + 6, Math.min(targetPlatform.x + targetPlatform.width - 6, x))
      : x;
    this.bloodSplats.push({
      id: `splat_${Math.random().toString(36).slice(2, 9)}`,
      x: clampedX,
      y: (targetPlatform ? targetPlatform.y : y) + 1,
      radiusX: 20 * scale,
      radiusY: 7 * scale,
      life: 5.0,
      maxLife: 5.0,
      kind,
      scale,
      lobes,
      droplets,
      ...(targetPlatform
        ? {
            attachedPlatformId: targetPlatform.id,
            platformOffsetX: clampedX - targetPlatform.x,
            platformOffsetY: 1,
          }
        : {}),
    });
    if (withParticles) {
      audio.playBloodSplat(scale, kind);
    } else if (Math.random() < 0.35) {
      audio.playBloodDrip(scale);
    }
    if (this.bloodSplats.length > 48) {
      this.bloodSplats = this.bloodSplats.slice(this.bloodSplats.length - 48);
    }

    if (!withParticles) return;

    // Wet splattering droplet burst right at impact!
    const splashColors = kind === 'zlorp'
      ? ['#d9f99d', '#bef264', '#a3e635', '#65a30d', '#facc15']
      : kind === 'lizard'
        ? ['#22c55e', '#4ade80', '#16a34a', '#fde047', '#facc15']
        : ['#ef4444', '#dc2626', '#b91c1c', '#7f1d1d', '#fca5a5'];
    const count = kind === 'red' ? 14 : Math.round(18 * scale);
    for (let i = 0; i < count; i++) {
      const spd = (65 + Math.random() * 145) * Math.min(1.35, scale);
      const ang = -Math.PI * (0.1 + Math.random() * 0.8);
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14 * scale,
        y: y - 10 - Math.random() * 12,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        size: (2.8 + Math.random() * 3.4) * Math.min(1.3, scale),
        color: splashColors[i % splashColors.length],
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        gravity: 340,
      });
    }
  }

  private updateBloodSplats(dt: number) {
    if (this.bloodSplats.length === 0) return;
    const toConvert: { x: number; y: number; scale: number; platform?: Platform }[] = [];
    for (let i = this.bloodSplats.length - 1; i >= 0; i--) {
      const s = this.bloodSplats[i];
      if (s.isDrip) {
        const prevY = s.y;
        s.vy = Math.min(540, (s.vy || 0) + 520 * dt);
        s.x += (s.vx || 0) * dt;
        s.vx = (s.vx || 0) * 0.96;
        s.y += s.vy * dt;
        s.dripLength = Math.min(34 * s.scale, Math.max(10 * s.scale, (s.vy || 0) * 0.068 * Math.max(0.65, s.scale)));
        // Generous vertical sweep so drips reliably catch upward-moving platforms too
        const hit = this.findPlatformBelow(s.x, prevY - 8);
        if (hit !== null && s.y >= hit.y - 2) {
          if (s.scale >= 0.72) {
            toConvert.push({ x: s.x, y: hit.y, scale: Math.max(0.55, s.scale * 0.85), platform: hit.platform });
          } else {
            // Smaller drops still splash gently onto the surface (and stick if moving!)
            toConvert.push({ x: s.x, y: hit.y, scale: 0.42, platform: hit.platform });
          }
          this.bloodSplats.splice(i, 1);
          continue;
        }
        if (s.y > this.level.worldHeight + 120) {
          this.bloodSplats.splice(i, 1);
          continue;
        }
      } else if (s.attachedPlatformId) {
        // Keep splat firmly stuck to its moving platform until it fades away!
        const plat = this.level.platforms.find(p => p.id === s.attachedPlatformId);
        if (plat) {
          s.x = plat.x + (s.platformOffsetX ?? 0);
          s.y = plat.y + (s.platformOffsetY ?? 1);
        }
      }
      s.life -= dt;
      if (s.life <= 0) {
        this.bloodSplats.splice(i, 1);
      }
    }
    for (const hit of toConvert) {
      if (hit.scale >= 0.6) {
        this.spawnBloodSplat(hit.x, hit.y, 'red', hit.scale, true, hit.platform);
      } else {
        // Smaller rain drops softly add tiny wet crimson puddles without heavy particle bursts
        this.spawnBloodSplat(hit.x, hit.y, 'red', 0.45, false, hit.platform);
      }
    }
  }

  private updateParticles(dt: number) {
    this.particles.forEach(p => {
      if (p.gravity) p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    });
    this.particles = this.particles.filter(p => p.life > 0);
    if (this.particles.length > 180) {
      this.particles = this.particles.slice(this.particles.length - 180);
    }
  }

  private updateFloatingTexts(dt: number) {
    this.floatingTexts.forEach(ft => {
      ft.y -= 35 * dt;
      ft.life -= dt;
    });
    this.floatingTexts = this.floatingTexts.filter(ft => ft.life > 0);
    if (this.floatingTexts.length > 24) {
      this.floatingTexts = this.floatingTexts.slice(this.floatingTexts.length - 24);
    }
  }
}
