import { 
  PlayerState, Platform, Coin, TreasureChest, BrushPickup, Checkpoint,
  VolcanoHazard, BoulderHazard, ThundercloudHazard, Enemy, Particle, FloatingText, Camera, LevelConfig,
  ChickenGender, ArmorType, CombArmorType, SwordType, GrowthStage, CockatriceBoss, BossFireProjectile, SilkieSamFriend, FarmerMiniBoss,
  DesertFalcon, DesertBonePile, SandCatWildlife, DesertCactus, ShieldSnatchCutscene,
  AxeStump, ChoppableTree, WoodLogPickup, CoastalRaft, SeaRock, SeafloorCrab, SeaShark, CoastalSeagull, SeaFish, SeaFishSpecies,
  SwampIsland, SwampReptile, SwampReptileKind, SwampPlant, SwampFrog, SwampBug,
  RocketPiece, RoostriaRocket, WastelandTree, WastelandStructure,
  ZlorpEnemy, ZlorpColor, GeyserHazard, GeyserFumeParticle, SpaceSampleNode,
  ReptilianBoss, SpaceLizardMinion
} from './types';
import { getSkinPalette } from './skins';
import { getCombArmorDefinition } from './combArmor';
import { getSampleById, SampleShape, RARITY_META } from './samples';
import { audio } from './audio';

export class GameRenderer {
  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;
  private fenceGateStates: Map<string, { angle: number; vel: number; lastTime: number; isOpen: boolean; lastLatchSoundTime: number }> = new Map();
  private outlineSrcCanvas: HTMLCanvasElement | null = null;
  private outlineSrcCtx: CanvasRenderingContext2D | null = null;
  private outlineTintCanvas: HTMLCanvasElement | null = null;
  private outlineTintCtx: CanvasRenderingContext2D | null = null;
  private outlineSmallSrcCanvas: HTMLCanvasElement | null = null;
  private outlineSmallSrcCtx: CanvasRenderingContext2D | null = null;
  private outlineSmallTintCanvas: HTMLCanvasElement | null = null;
  private outlineSmallTintCtx: CanvasRenderingContext2D | null = null;
  private coinStampCanvas: HTMLCanvasElement | null = null;
  private spriteStampCache: Map<string, { canvas: HTMLCanvasElement; anchorX: number; anchorY: number }> = new Map();
  private plantLivePool: Map<
    string,
    {
      canvas: HTMLCanvasElement;
      ctx: CanvasRenderingContext2D;
      cw: number;
      ch: number;
      anchorX: number;
      anchorY: number;
      lastTime: number;
      isStatic: boolean;
    }
  > = new Map();
  private platformPatterns: Map<string, CanvasPattern | null> = new Map();
  private gradientCache: Map<string, CanvasGradient> = new Map();
  private stampsBuiltThisFrame: number = 0;
  private isInsideOutline: boolean = false;
  private lastRenderTime: number = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
    if (!context) throw new Error('Failed to get 2D canvas context');
    this.ctx = context;
    this.ctx.imageSmoothingEnabled = false;
  }

  private getCachedLinearGrad(
    key: string,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    stops: ReadonlyArray<readonly [number, string]>
  ): CanvasGradient {
    let g = this.gradientCache.get(key);
    if (!g) {
      if (this.gradientCache.size > 64) this.gradientCache.clear();
      g = this.ctx.createLinearGradient(x0, y0, x1, y1);
      for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
      this.gradientCache.set(key, g);
    }
    return g;
  }

  public clear() {
    this.stampsBuiltThisFrame = 0;
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private getPlatformPattern(
    key: 'grass_pebbles' | 'grass_teeth' | 'snow_drifts' | 'snow_icicles'
  ): CanvasPattern | null {
    if (this.platformPatterns.has(key)) {
      return this.platformPatterns.get(key) ?? null;
    }
    if (typeof document === 'undefined' || typeof this.ctx.createPattern !== 'function') {
      this.platformPatterns.set(key, null);
      return null;
    }
    const tile = document.createElement('canvas');
    let pctx: CanvasRenderingContext2D | null = null;
    if (key === 'grass_pebbles') {
      tile.width = 52;
      tile.height = 40;
      pctx = tile.getContext('2d');
      if (pctx) {
        // Row 0: offset 8 and 34
        pctx.fillStyle = '#543009';
        pctx.fillRect(8, 0, 5, 4);
        pctx.fillRect(34, 0, 5, 4);
        pctx.fillRect(21, 20, 5, 4);
        pctx.fillRect(47, 20, 5, 4);
        pctx.fillStyle = '#b45309';
        pctx.fillRect(9, 0, 2, 2);
        pctx.fillRect(35, 0, 2, 2);
        pctx.fillRect(22, 20, 2, 2);
        pctx.fillRect(48, 20, 2, 2);
      }
    } else if (key === 'grass_teeth') {
      tile.width = 8;
      tile.height = 7;
      pctx = tile.getContext('2d');
      if (pctx) {
        pctx.fillStyle = '#15803d';
        pctx.fillRect(4, 0, 4, 5);
        pctx.fillRect(5, 4, 2, 3);
      }
    } else if (key === 'snow_drifts') {
      tile.width = 14;
      tile.height = 8;
      pctx = tile.getContext('2d');
      if (pctx) {
        pctx.fillStyle = '#ffffff';
        pctx.beginPath();
        pctx.arc(6, 4, 3.5, 0, Math.PI * 2);
        pctx.fill();
      }
    } else if (key === 'snow_icicles') {
      tile.width = 98;
      tile.height = 22;
      pctx = tile.getContext('2d');
      if (pctx) {
        for (let i = 0; i < 7; i++) {
          const ix = i * 14 + 4;
          const iLen = 8 + ((i * 7) % 11);
          pctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
          pctx.beginPath();
          pctx.moveTo(ix, 0);
          pctx.lineTo(ix + 3, iLen);
          pctx.lineTo(ix + 6, 0);
          pctx.closePath();
          pctx.fill();
          pctx.strokeStyle = '#09090b';
          pctx.lineWidth = 1.6;
          pctx.stroke();

          pctx.fillStyle = '#ffffff';
          pctx.beginPath();
          pctx.moveTo(ix + 1.5, 0);
          pctx.lineTo(ix + 3, iLen - 1);
          pctx.lineTo(ix + 4, 0);
          pctx.closePath();
          pctx.fill();
        }
      }
    }
    const pattern = pctx ? this.ctx.createPattern(tile, 'repeat') : null;
    this.platformPatterns.set(key, pattern);
    return pattern;
  }

  private ensureOutlineCanvases(w: number, h: number): {
    srcCanvas: HTMLCanvasElement;
    srcCtx: CanvasRenderingContext2D;
    tintCanvas: HTMLCanvasElement;
    tintCtx: CanvasRenderingContext2D;
  } | null {
    if (typeof document === 'undefined') return null;

    // Use a compact 160x160 buffer pool for regular sprites so small entities
    // never stall on giant 460x410 boss-sized GPU surfaces!
    if (w <= 160 && h <= 160) {
      if (!this.outlineSmallSrcCanvas) {
        this.outlineSmallSrcCanvas = document.createElement('canvas');
        this.outlineSmallSrcCanvas.width = 160;
        this.outlineSmallSrcCanvas.height = 160;
        this.outlineSmallSrcCtx = this.outlineSmallSrcCanvas.getContext('2d');
        if (this.outlineSmallSrcCtx) this.outlineSmallSrcCtx.imageSmoothingEnabled = false;
      }
      if (!this.outlineSmallTintCanvas) {
        this.outlineSmallTintCanvas = document.createElement('canvas');
        this.outlineSmallTintCanvas.width = 160;
        this.outlineSmallTintCanvas.height = 160;
        this.outlineSmallTintCtx = this.outlineSmallTintCanvas.getContext('2d');
        if (this.outlineSmallTintCtx) this.outlineSmallTintCtx.imageSmoothingEnabled = false;
      }
      if (!this.outlineSmallSrcCtx || !this.outlineSmallTintCtx) return null;
      return {
        srcCanvas: this.outlineSmallSrcCanvas,
        srcCtx: this.outlineSmallSrcCtx,
        tintCanvas: this.outlineSmallTintCanvas,
        tintCtx: this.outlineSmallTintCtx,
      };
    }

    if (!this.outlineSrcCanvas) {
      this.outlineSrcCanvas = document.createElement('canvas');
      this.outlineSrcCanvas.width = Math.max(256, w);
      this.outlineSrcCanvas.height = Math.max(256, h);
      this.outlineSrcCtx = this.outlineSrcCanvas.getContext('2d');
      if (this.outlineSrcCtx) this.outlineSrcCtx.imageSmoothingEnabled = false;
    }
    if (!this.outlineTintCanvas) {
      this.outlineTintCanvas = document.createElement('canvas');
      this.outlineTintCanvas.width = Math.max(256, w);
      this.outlineTintCanvas.height = Math.max(256, h);
      this.outlineTintCtx = this.outlineTintCanvas.getContext('2d');
      if (this.outlineTintCtx) this.outlineTintCtx.imageSmoothingEnabled = false;
    }
    if (this.outlineSrcCanvas.width < w || this.outlineSrcCanvas.height < h) {
      const nw = Math.max(this.outlineSrcCanvas.width, w);
      const nh = Math.max(this.outlineSrcCanvas.height, h);
      this.outlineSrcCanvas.width = nw;
      this.outlineSrcCanvas.height = nh;
      this.outlineTintCanvas.width = nw;
      this.outlineTintCanvas.height = nh;
      if (this.outlineSrcCtx) this.outlineSrcCtx.imageSmoothingEnabled = false;
      if (this.outlineTintCtx) this.outlineTintCtx.imageSmoothingEnabled = false;
    }
    if (!this.outlineSrcCtx || !this.outlineTintCtx) return null;
    return {
      srcCanvas: this.outlineSrcCanvas,
      srcCtx: this.outlineSrcCtx,
      tintCanvas: this.outlineTintCanvas,
      tintCtx: this.outlineTintCtx,
    };
  }

  /**
   * Renders & caches a pre-outlined sprite stamp so repeated animated plants & starfish draw in 1 blit instead of 6!
   */
  private drawCachedOutlinedStamp(
    targetCtx: CanvasRenderingContext2D,
    cacheKey: string,
    boxW: number,
    boxH: number,
    anchorX: number,
    anchorY: number,
    drawFn: (ctx: CanvasRenderingContext2D) => void,
    thickness: number = 1.75,
    smoothBlit: boolean = false
  ) {
    if (this.isInsideOutline || typeof document === 'undefined') {
      drawFn(targetCtx);
      return;
    }
    let cached = this.spriteStampCache.get(cacheKey);
    if (!cached) {
      const pad = Math.ceil(thickness) + 2;
      const bw = Math.max(16, Math.ceil(boxW));
      const bh = Math.max(16, Math.ceil(boxH));
      const cw = bw + pad * 2;
      const ch = bh + pad * 2;
      const stampCanvas = document.createElement('canvas');
      stampCanvas.width = cw;
      stampCanvas.height = ch;
      const stampCtx = stampCanvas.getContext('2d');
      if (!stampCtx) {
        this.drawCartoonOutlined(targetCtx, bw, bh, anchorX, anchorY, drawFn, thickness);
        return;
      }
      stampCtx.imageSmoothingEnabled = false;
      stampCtx.save();
      stampCtx.translate(anchorX + pad, anchorY + pad);
      this.drawCartoonOutlined(stampCtx, bw, bh, anchorX, anchorY, drawFn, thickness);
      stampCtx.restore();

      if (this.spriteStampCache.size >= 1600) {
        const oldestKey = this.spriteStampCache.keys().next().value;
        if (oldestKey !== undefined) {
          this.spriteStampCache.delete(oldestKey);
        }
      }
      cached = { canvas: stampCanvas, anchorX: anchorX + pad, anchorY: anchorY + pad };
      this.spriteStampCache.set(cacheKey, cached);
    }
    if (smoothBlit) {
      const prevSmooth = targetCtx.imageSmoothingEnabled;
      targetCtx.imageSmoothingEnabled = true;
      targetCtx.drawImage(cached.canvas, -cached.anchorX, -cached.anchorY);
      targetCtx.imageSmoothingEnabled = prevSmooth;
    } else {
      targetCtx.drawImage(cached.canvas, Math.round(-cached.anchorX), Math.round(-cached.anchorY));
    }
  }

  /**
   * Renders a cyclic animated sprite using a permanent frame-bank in spriteStampCache.
   * Caps new stamp builds to 2 per frame (falling back to an already-cached neighbor frame
   * while warming up) so neither startup nor steady-state gameplay ever drops frames!
   */
  private drawCyclicOutlinedStamp(
    targetCtx: CanvasRenderingContext2D,
    baseKey: string,
    frameIdx: number,
    frameCount: number,
    boxW: number,
    boxH: number,
    anchorX: number,
    anchorY: number,
    drawFn: (ctx: CanvasRenderingContext2D) => void,
    thickness: number = 1.75
  ) {
    if (this.isInsideOutline || typeof document === 'undefined') {
      drawFn(targetCtx);
      return;
    }
    const cacheKey = `${baseKey}_f${frameIdx}`;
    const existing = this.spriteStampCache.get(cacheKey);
    if (existing) {
      targetCtx.drawImage(existing.canvas, Math.round(-existing.anchorX), Math.round(-existing.anchorY));
      return;
    }
    if (this.stampsBuiltThisFrame >= 3) {
      // Reuse nearest already-cached frame this frame to avoid any frame-time spike
      for (let off = 1; off < frameCount; off++) {
        const alt = this.spriteStampCache.get(`${baseKey}_f${(frameIdx - off + frameCount) % frameCount}`);
        if (alt) {
          targetCtx.drawImage(alt.canvas, Math.round(-alt.anchorX), Math.round(-alt.anchorY));
          return;
        }
      }
    }
    this.stampsBuiltThisFrame++;
    this.drawCachedOutlinedStamp(targetCtx, cacheKey, boxW, boxH, anchorX, anchorY, drawFn, thickness);
  }

  /**
   * Renders smooth 60fps+ animated plants using a tiny reusable per-variant canvas pool.
   * Each unique (plant, variant, scale) is outlined at most ONCE per render frame at full
   * continuous animTime — eliminating both choppy 6-8 frame stepping and per-frame allocations!
   */
  private drawLiveOutlinedPlant(
    targetCtx: CanvasRenderingContext2D,
    poolKey: string,
    frameClock: number,
    isStatic: boolean,
    boxW: number,
    boxH: number,
    anchorX: number,
    anchorY: number,
    drawFn: (ctx: CanvasRenderingContext2D) => void,
    thickness: number = 1.75
  ) {
    if (this.isInsideOutline || typeof document === 'undefined') {
      drawFn(targetCtx);
      return;
    }
    const pad = Math.ceil(thickness) + 2;
    const bw = Math.max(16, Math.ceil(boxW));
    const bh = Math.max(16, Math.ceil(boxH));
    const cw = bw + pad * 2;
    const ch = bh + pad * 2;

    let entry = this.plantLivePool.get(poolKey);
    if (!entry || entry.cw !== cw || entry.ch !== ch) {
      let canvas: HTMLCanvasElement;
      let ctx: CanvasRenderingContext2D | null;
      if (entry) {
        canvas = entry.canvas;
        canvas.width = cw;
        canvas.height = ch;
        ctx = canvas.getContext('2d');
      } else {
        if (this.plantLivePool.size >= 64) {
          const oldestKey = this.plantLivePool.keys().next().value;
          if (oldestKey !== undefined) {
            this.plantLivePool.delete(oldestKey);
          }
        }
        canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        ctx = canvas.getContext('2d');
      }
      if (!ctx) {
        this.drawCartoonOutlined(targetCtx, bw, bh, anchorX, anchorY, drawFn, thickness);
        return;
      }
      ctx.imageSmoothingEnabled = false;
      entry = {
        canvas,
        ctx,
        cw,
        ch,
        anchorX: anchorX + pad,
        anchorY: anchorY + pad,
        lastTime: Number.NaN,
        isStatic: false,
      };
      this.plantLivePool.set(poolKey, entry);
    }

    const needsRedraw = isStatic ? !entry.isStatic : entry.lastTime !== frameClock;
    if (needsRedraw) {
      entry.ctx.clearRect(0, 0, cw, ch);
      entry.ctx.save();
      entry.ctx.translate(anchorX + pad, anchorY + pad);
      this.drawCartoonOutlined(entry.ctx, bw, bh, anchorX, anchorY, drawFn, thickness);
      entry.ctx.restore();
      entry.lastTime = frameClock;
      entry.isStatic = isStatic;
    }

    targetCtx.drawImage(entry.canvas, Math.round(-entry.anchorX), Math.round(-entry.anchorY));
  }

  /**
   * Wraps any world sprite (enemy, wildlife, plant, tree, flower, hero, or prop) in a
   * crisp 4-direction cardinal 8-bit ink-black (#09090b) cartoon outline (cuts GPU blits in half!).
   */
  private drawCartoonOutlined(
    targetCtx: CanvasRenderingContext2D,
    boxW: number,
    boxH: number,
    anchorX: number,
    anchorY: number,
    drawFn: (ctx: CanvasRenderingContext2D) => void,
    thickness: number = 1.75
  ) {
    if (this.isInsideOutline) {
      drawFn(targetCtx);
      return;
    }
    const bw = Math.max(16, Math.ceil(boxW));
    const bh = Math.max(16, Math.ceil(boxH));
    const buffers = this.ensureOutlineCanvases(bw, bh);
    if (!buffers) {
      drawFn(targetCtx);
      return;
    }

    const { srcCanvas, srcCtx, tintCanvas, tintCtx } = buffers;
    const prevThisCtx = this.ctx;
    this.isInsideOutline = true;
    try {
      srcCtx.clearRect(0, 0, bw, bh);
      srcCtx.save();
      srcCtx.translate(anchorX, anchorY);
      if (targetCtx === prevThisCtx) {
        this.ctx = srcCtx;
      }
      drawFn(srcCtx);
      srcCtx.restore();
    } finally {
      this.ctx = prevThisCtx;
      this.isInsideOutline = false;
    }

    tintCtx.globalCompositeOperation = 'source-over';
    tintCtx.clearRect(0, 0, bw, bh);
    tintCtx.drawImage(srcCanvas, 0, 0, bw, bh, 0, 0, bw, bh);
    tintCtx.globalCompositeOperation = 'source-in';
    tintCtx.fillStyle = '#09090b';
    tintCtx.fillRect(0, 0, bw, bh);
    tintCtx.globalCompositeOperation = 'source-over';

    const t = Math.max(1, Math.round(thickness));
    const ox = Math.round(-anchorX);
    const oy = Math.round(-anchorY);
    targetCtx.drawImage(tintCanvas, 0, 0, bw, bh, ox - t, oy, bw, bh);
    targetCtx.drawImage(tintCanvas, 0, 0, bw, bh, ox + t, oy, bw, bh);
    targetCtx.drawImage(tintCanvas, 0, 0, bw, bh, ox, oy - t, bw, bh);
    targetCtx.drawImage(tintCanvas, 0, 0, bw, bh, ox, oy + t, bw, bh);
    targetCtx.drawImage(srcCanvas, 0, 0, bw, bh, ox, oy, bw, bh);
  }

  // --- Background: Biome Themes (Jungle at World 4, Snowy at World 5, Sunny Farm/Meadow) ---

  public renderBackground(
    theme: LevelConfig['theme'], 
    camera: Camera, 
    time: number, 
    levelId: number = 1, 
    isBossDefeated: boolean = false,
    isCheering: boolean = isBossDefeated
  ) {
    this.stampsBuiltThisFrame = 0;
    this.ctx.imageSmoothingEnabled = false;
    this.lastRenderTime = time;
    if (theme === 'fields' || levelId === 30) {
      this.renderLevel30SanctuaryBackground(camera, time, isBossDefeated);
    } else if (theme === 'desert') {
      this.renderDesertBackground(camera, time, levelId);
    } else if (theme === 'coast') {
      this.renderCoastBackground(camera, time, levelId);
    } else if (theme === 'swamp') {
      this.renderSwampBackground(camera, time, levelId);
    } else if (theme === 'wasteland') {
      this.renderAlienWastelandBackground(camera, time);
    } else if (theme === 'jungle') {
      this.renderJungleBackground(camera, time, levelId, isBossDefeated, isCheering);
    } else if (theme === 'snowy' || theme === 'storm') {
      this.renderSnowyBackground(camera, time, levelId, isBossDefeated, isCheering);
    } else {
      this.renderMeadowBackground(theme, camera, time, levelId, isBossDefeated, isCheering);
    }
  }

  // World 4: Lush Tropical Jungle Biome with Sunbeams, Giant Ferns, Hanging Vines & Exotic Flora
  private renderJungleBackground(camera: Camera, time: number, levelId: number = 11, isBossDefeated: boolean = false, isCheering: boolean = isBossDefeated) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // 1. Sky Gradient (cached by height & boss-defeated state — zero per-frame alloc)
    const skyGrad = this.getCachedLinearGrad(
      `sky_jungle_${isBossDefeated ? 1 : 0}_${h}`,
      0, 0, 0, h,
      isBossDefeated
        ? [[0, '#0284c7'], [0.35, '#38bdf8'], [0.68, '#7dd3fc'], [0.9, '#bae6fd'], [1, '#e0f2fe']]
        : [[0, '#064e3b'], [0.35, '#065f46'], [0.65, '#047857'], [0.88, '#d97706'], [1, '#92400e']]
    );
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Warm Sunny Golden Sun
    const sunX = w * 0.75;
    const sunY = 90;
    ctx.fillStyle = isBossDefeated ? 'rgba(254, 240, 138, 0.35)' : 'rgba(251, 191, 36, 0.25)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 80 + Math.sin(time * 2) * 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isBossDefeated ? '#fde047' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    if (isBossDefeated) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 18, 0, Math.PI * 2);
      ctx.fill();
    }

    // Diagonal Jungle Sunrays Cutting Through Mist
    ctx.save();
    ctx.fillStyle = 'rgba(254, 240, 138, 0.08)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(sunX - 100 + i * 80, 0);
      ctx.lineTo(sunX - 300 + i * 120, h);
      ctx.lineTo(sunX - 220 + i * 120, h);
      ctx.lineTo(sunX - 60 + i * 80, 0);
      ctx.fill();
    }
    ctx.restore();

    // 3. Far Distant Misty Volcanic Jungle Ridges with sunlit emerald crest rim
    ctx.fillStyle = '#064e3b';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 24) {
      const worldX = x + camera.x * 0.12;
      const ridgeY = h - 210 + Math.sin(worldX * 0.003) * 50 + Math.cos(worldX * 0.008) * 25;
      ctx.lineTo(x, ridgeY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Soft golden-jade canopy mist veil separating distant ridges from midground
    ctx.fillStyle = 'rgba(167, 243, 208, 0.10)';
    ctx.fillRect(0, h - 195, w, 58);

    // 4. Mid Jungle Ridge with Ancient Massive Tropical Trees
    ctx.fillStyle = '#047857';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 20) {
      const worldX = x + camera.x * 0.25;
      const hillY = h - 145 + Math.sin(worldX * 0.004 + 1.5) * 35;
      ctx.lineTo(x, hillY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.42)';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Floating sunlit rainforest pollen motes
    ctx.fillStyle = 'rgba(254, 240, 138, 0.52)';
    for (let m = 0; m < 10; m++) {
      const mx = (((m * 165) + time * (10 + (m % 3) * 4) - camera.x * 0.18) % (w + 40) + (w + 40)) % (w + 40) - 20;
      const my = 70 + ((m * 53) % Math.max(80, h - 220)) + Math.sin(time * 2.1 + m) * 10;
      ctx.fillRect(Math.round(mx), Math.round(my), 2.5, 2.5);
    }

    // Giant Jungle Palms & Tropical Ferns (exact Bestiary Log plant models!) with Monkeys!
    for (let i = 0; i < 7; i++) {
      const tx = (((i * 260) - (camera.x * 0.25)) % (w + 160)) - 60;
      const worldX = tx + camera.x * 0.25;
      const ty = h - 145 + Math.sin(worldX * 0.004 + 1.5) * 35;

      // Exact Bestiary Canopy Jungle Palm
      ctx.save();
      ctx.translate(tx, ty + 10);
      this.drawPlantSprite(ctx, 'jungle_palm', time + i * 0.6, 1.55, i % 3, false);
      ctx.restore();

      // Exact Bestiary Rainforest Fern sprouting beside palm base
      const fx = tx + (i % 2 === 0 ? 40 : -40);
      const fWorldX = fx + camera.x * 0.25;
      const fy = h - 145 + Math.sin(fWorldX * 0.004 + 1.5) * 35;
      ctx.save();
      ctx.translate(fx, fy + 6);
      this.drawPlantSprite(ctx, 'jungle_fern', time + i * 0.5, 0.78, i % 3, false);
      ctx.restore();

      // MONKEYS & BABY MONKEYS: Squeak in trees, climb down to walk/rest/eat bananas, and climb back up!
      if (i % 2 === 0 || i === 3) {
        const isScared = levelId === 19 && !isBossDefeated;
        const hasBaby = i === 0 || i === 3 || i === 4;

        if (isScared || isCheering) {
          this.renderJungleMonkey(tx, ty - 22, time, isScared, i, isCheering, i % 4);
          if (hasBaby) {
            const babyOffsetX = (i % 2 === 0) ? -14 : 14;
            this.renderJungleMonkey(tx + babyOffsetX, ty - 16, time + 0.4, isScared, i + 1, isCheering, i % 4, {
              isBaby: true,
              activity: 'squeak',
              skipBranchOffset: true,
            });
          }
        } else {
          // 22-second autonomous primate routine staggered per tree
          const period = 22.0;
          const phase = (time + i * 5.3) % period;
          const roamDir: 1 | -1 = (i % 2 === 0) ? 1 : -1;
          const maxRoam = 56;
          const branchX = tx + ((i % 2 === 0) ? 12 : -12);
          const branchY = ty - 20;
          const trunkX = tx + roamDir * 5;

          const getRidgeYAt = (screenX: number) => {
            const wx = screenX + camera.x * 0.25;
            return h - 145 + Math.sin(wx * 0.004 + 1.5) * 35;
          };

          const computeMonkeyPose = (p: number) => {
            if (p < 5.5) {
              // Squeaking playfully up in the tree canopy
              return { x: branchX, y: branchY, activity: 'squeak' as const, facingDir: roamDir };
            } else if (p < 7.5) {
              // Climbing smoothly down the tree trunk
              const t = (p - 5.5) / 2.0;
              const groundAtTrunk = getRidgeYAt(trunkX) - 6;
              return {
                x: branchX + (trunkX - branchX) * t,
                y: branchY + (groundAtTrunk - branchY) * t,
                activity: 'climb' as const,
                facingDir: roamDir,
              };
            } else if (p < 11.5) {
              // Walking out along the jungle ridge floor
              const t = (p - 7.5) / 4.0;
              const curX = trunkX + roamDir * maxRoam * t;
              return {
                x: curX,
                y: getRidgeYAt(curX) - 6,
                activity: 'walk' as const,
                facingDir: roamDir,
              };
            } else if (p < 16.0) {
              // Resting or eating a banana on the jungle ridge
              const curX = trunkX + roamDir * maxRoam;
              const restCycle = Math.floor((time + i * 5.3) / period) + i;
              const act = (restCycle % 2 === 0) ? ('eat' as const) : ('rest' as const);
              return {
                x: curX,
                y: getRidgeYAt(curX) - 5,
                activity: act,
                facingDir: roamDir,
              };
            } else if (p < 19.5) {
              // Walking back toward the tree trunk
              const t = (p - 16.0) / 3.5;
              const curX = trunkX + roamDir * maxRoam * (1 - t);
              return {
                x: curX,
                y: getRidgeYAt(curX) - 6,
                activity: 'walk' as const,
                facingDir: (roamDir * -1) as 1 | -1,
              };
            } else {
              // Climbing back up into the canopy
              const t = (p - 19.5) / 2.5;
              const groundAtTrunk = getRidgeYAt(trunkX) - 6;
              return {
                x: trunkX + (branchX - trunkX) * t,
                y: groundAtTrunk + (branchY - groundAtTrunk) * t,
                activity: 'climb' as const,
                facingDir: (roamDir * -1) as 1 | -1,
              };
            }
          };

          const adultPose = computeMonkeyPose(phase);
          this.renderJungleMonkey(adultPose.x, adultPose.y, time, false, i, false, i % 4, {
            isBaby: false,
            activity: adultPose.activity,
            facingDir: adultPose.facingDir,
            skipBranchOffset: true,
          });

          if (hasBaby) {
            const babyPhase = (phase - 0.85 + period) % period;
            const babyPose = computeMonkeyPose(babyPhase);
            const sideGap = babyPose.activity === 'squeak' ? -roamDir * 13 : -roamDir * 14;
            const bx = babyPose.activity === 'climb' ? babyPose.x - roamDir * 3 : babyPose.x + sideGap;
            const by = babyPose.activity === 'squeak'
              ? babyPose.y + 4
              : (babyPose.activity === 'climb' ? babyPose.y + 8 : getRidgeYAt(bx) - 4);
            this.renderJungleMonkey(bx, by, time + 0.5, false, i + 2, false, i % 4, {
              isBaby: true,
              activity: babyPose.activity,
              facingDir: babyPose.facingDir,
              skipBranchOffset: true,
            });
          }
        }
      }
    }

    // In Level 19 (Last level of World 4): Foxes are chasing the monkeys in the background (stops upon defeat!)
    if (levelId === 19 && !isBossDefeated) {
      this.renderJungleFoxChase(w, h, camera, time);
    }

    // 5. Foreground Deep Emerald Jungle Undergrowth
    ctx.fillStyle = '#064e3b';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) {
      const worldX = x + camera.x * 0.45;
      const fgY = h - 75 + Math.sin(worldX * 0.006 + 3) * 20;
      ctx.lineTo(x, fgY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Exact Bestiary Rainforest Ferns lining the foreground undergrowth
    const fernStride = 110;
    const firstFern = Math.floor((camera.x * 0.45 - 60) / fernStride);
    const lastFern = Math.ceil((camera.x * 0.45 + w + 60) / fernStride);
    for (let idx = firstFern; idx <= lastFern; idx++) {
      const worldX = idx * fernStride + 30;
      const fx = worldX - camera.x * 0.45;
      const fgY = h - 75 + Math.sin(worldX * 0.006 + 3) * 20;
      ctx.save();
      ctx.translate(fx, fgY + 6);
      this.drawPlantSprite(ctx, 'jungle_fern', time + idx * 0.7, 0.85, Math.abs(idx) % 3, false);
      ctx.restore();
    }

    // Glowing Jungle Fireflies & Floating Pollen Spores
    for (let i = 0; i < 15; i++) {
      const px = ((i * 110 + time * 30) % (w + 120)) - 50;
      const py = (i * 38 + Math.sin(time * 2.5 + i * 1.8) * 22) % (h - 80);
      const glow = 0.4 + Math.sin(time * 5 + i) * 0.35;
      ctx.fillStyle = `rgba(253, 224, 71, ${glow})`;
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Render Jungle Monkey (Adult or Baby) with autonomous activities: squeak, climb, walk, eat, rest
  public renderJungleMonkey(
    tx: number,
    ty: number,
    time: number,
    isScared: boolean,
    treeIndex: number,
    isCheering: boolean = false,
    variantIndex?: number,
    options?: {
      isBaby?: boolean;
      activity?: 'squeak' | 'climb' | 'walk' | 'eat' | 'rest';
      facingDir?: 1 | -1;
      skipBranchOffset?: boolean;
      scale?: number;
      hideChirpText?: boolean;
    }
  ) {
    const ctx = this.ctx;
    const scale = options?.scale ?? 1;
    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil(116 * s);
    const bh = Math.ceil(116 * s);
    const baseOutline = Math.max(1.4, Math.min(2.3, 1.6 * Math.sqrt(s)));
    const outlineThickness = isScared ? Math.max(2.1, baseOutline + 0.5) : baseOutline;
    ctx.save();
    ctx.translate(tx, ty);
    if (this.lastRenderTime > 0) {
      const cycleTime = time + treeIndex * 0.25;
      const frameIdx = Math.floor((((cycleTime % 1.2) + 1.2) % 1.2) / 0.1);
      const qTime = frameIdx * 0.1;
      const vKey = variantIndex !== undefined ? Math.abs(variantIndex) % 4 : Math.abs(treeIndex) % 4;
      const baseKey = `monkey_${options?.isBaby ? 1 : 0}_${options?.activity || 'squeak'}_${options?.facingDir || 1}_${isScared ? 1 : 0}_${isCheering ? 1 : 0}_${vKey}_${Math.round(s * 6)}_${options?.skipBranchOffset ? 1 : 0}`;
      const bobY = Math.sin(time * (isScared ? 14 : 5.5) + treeIndex * 1.7) * (isScared ? 1.8 : 1.0);
      ctx.translate(0, bobY);
      this.drawCyclicOutlinedStamp(
        ctx,
        baseKey,
        frameIdx,
        12,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh * 0.54),
        (octx) => {
          octx.save();
          if (scale !== 1) octx.scale(scale, scale);
          const prevCtx = this.ctx;
          this.ctx = octx;
          try {
            this._renderJungleMonkey(0, 0, qTime, isScared, vKey, isCheering, variantIndex, options);
          } finally {
            this.ctx = prevCtx;
          }
          octx.restore();
        },
        outlineThickness
      );
    } else {
      this.drawCartoonOutlined(
        ctx,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh * 0.54),
        (octx) => {
          octx.save();
          if (scale !== 1) octx.scale(scale, scale);
          this._renderJungleMonkey(0, 0, time, isScared, treeIndex, isCheering, variantIndex, options);
          octx.restore();
        },
        outlineThickness
      );
    }
    ctx.restore();
  }

  private _renderJungleMonkey(
    tx: number,
    ty: number,
    time: number,
    isScared: boolean,
    treeIndex: number,
    isCheering: boolean = false,
    variantIndex?: number,
    options?: {
      isBaby?: boolean;
      activity?: 'squeak' | 'climb' | 'walk' | 'eat' | 'rest';
      facingDir?: 1 | -1;
      skipBranchOffset?: boolean;
      scale?: number;
      hideChirpText?: boolean;
    }
  ) {
    const ctx = this.ctx;
    ctx.save();

    const isBaby = !!options?.isBaby;
    const activity = options?.activity ?? 'eat';
    const morph = ((variantIndex ?? treeIndex) % 6 + 6) % 6;
    const palettes = [
      // 0: White-Headed Capuchin
      { fur: '#5c2d16', furDark: '#3b1b0c', furLight: '#854d27', belly: '#fde6c4', face: '#fbd3a8', earInner: '#f4b6c2' },
      // 1: Golden Lion Tamarin
      { fur: '#d97706', furDark: '#92400e', furLight: '#fbbf24', belly: '#fef08a', face: '#b45309', earInner: '#fca5a5' },
      // 2: Chestnut Rhesus Macaque
      { fur: '#7c3f1d', furDark: '#4a210d', furLight: '#a16236', belly: '#e7d5c0', face: '#f5c2a8', earInner: '#f4acb7' },
      // 3: Dusky Spider Monkey
      { fur: '#292524', furDark: '#171412', furLight: '#57534e', belly: '#d6ccc2', face: '#a89f96', earInner: '#d4a5a5' },
      // 4: Silver-Mist Langur
      { fur: '#64748b', furDark: '#334155', furLight: '#94a3b8', belly: '#f1f5f9', face: '#cbd5e1', earInner: '#fbcfe8' },
      // 5: Cinnamon Squirrel Monkey
      { fur: '#b45309', furDark: '#78350f', furLight: '#f59e0b', belly: '#fef3c7', face: '#fde68a', earInner: '#fda4af' },
    ];
    const p = palettes[morph];

    const branchOffset = options?.skipBranchOffset ? 0 : ((treeIndex % 2 === 0) ? 14 : -14);
    const mx = tx + branchOffset;
    const shudder = isScared ? Math.sin(time * 35 + treeIndex * 2) * 1.5 : 0;
    const cheerHop = isCheering ? Math.abs(Math.sin(time * 8 + treeIndex * 1.7)) * 7 : 0;
    const walkBob = (!isScared && !isCheering && activity === 'walk') ? Math.abs(Math.sin(time * 10 + treeIndex)) * 2.2 : 0;
    const squeakBob = (!isScared && !isCheering && activity === 'squeak') ? Math.abs(Math.sin(time * 7 + treeIndex)) * 1.8 : 0;
    const restBreath = (!isScared && !isCheering && activity === 'rest') ? Math.sin(time * 2.4 + treeIndex) * 0.7 : 0;
    const restDrop = (!isScared && !isCheering && activity === 'rest') ? 2.5 : 0;
    const my = ty + (options?.skipBranchOffset ? 0 : 4) + shudder - cheerHop - walkBob - squeakBob + restDrop + restBreath;

    ctx.translate(mx, my);
    const facing = options?.facingDir ?? ((treeIndex % 2 === 0) ? -1 : 1);
    const babyScale = isBaby ? 0.72 : 1.0;
    ctx.scale(facing * babyScale, babyScale);

    // Subtle ground shadow when on the jungle ridge
    if (!isScared && (activity === 'walk' || activity === 'eat' || activity === 'rest')) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.beginPath();
      ctx.ellipse(0, 9.5 + walkBob * 0.5, activity === 'rest' ? 9 : 7.5, 2.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 1. Prehensile Curly Tail with sunlit top highlight & dark underside
    ctx.strokeStyle = p.furDark;
    ctx.lineWidth = isBaby ? 3.0 : 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const tailSpeed = isCheering ? 12 : (isScared ? 8 : (activity === 'walk' ? 7 : (activity === 'rest' ? 1.5 : 3.5)));
    const tailWiggle = Math.sin(time * tailSpeed + treeIndex) * (isScared ? 8 : (isCheering ? 7 : (activity === 'rest' ? 1.5 : 4)));
    if (activity === 'rest' && !isScared && !isCheering) {
      ctx.moveTo(-5, 4);
      ctx.bezierCurveTo(-13.5, 6.5, -13.5, -1.5 + tailWiggle * 0.4, -7.8, 0.8);
    } else {
      ctx.moveTo(-5, 3);
      ctx.bezierCurveTo(-14.5, 1 + tailWiggle, -19.5, -9.5, -12.5, -14.5);
    }
    ctx.stroke();
    ctx.strokeStyle = p.fur;
    ctx.lineWidth = isBaby ? 1.7 : 2.1;
    ctx.stroke();
    ctx.strokeStyle = p.furLight;
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // 2. Sculpted Plush Primate Torso with warm layered fur shading
    const torsoTilt = activity === 'walk' ? 0.24 : (activity === 'rest' ? 0.14 : 0.05);
    const torsoRx = activity === 'rest' ? 7.8 : 7.0;
    const torsoRy = activity === 'rest' ? 7.5 : 9.0;
    ctx.fillStyle = p.furDark;
    ctx.beginPath();
    ctx.ellipse(-0.6, 0.9, torsoRx + 0.5, torsoRy + 0.5, torsoTilt + 0.03, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.fur;
    ctx.beginPath();
    ctx.ellipse(0, 0, torsoRx, torsoRy, torsoTilt, 0, Math.PI * 2);
    ctx.fill();
    // Sunlit shoulder & back rim gleam
    ctx.fillStyle = p.furLight;
    ctx.beginPath();
    ctx.ellipse(-2.8, -3.4, 3.4, 4.4, -0.22, 0, Math.PI * 2);
    ctx.fill();

    // Soft creamy chest/belly puff
    ctx.fillStyle = p.belly;
    ctx.beginPath();
    ctx.ellipse(2.1, 1.3, 4.2, activity === 'rest' ? 5.3 : 6.4, torsoTilt * 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Feet / Legs adapted to current activity
    if (!isScared && !isCheering && activity === 'walk') {
      const stride = Math.sin(time * 10 + treeIndex) * 4.2;
      ctx.strokeStyle = p.furDark;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-2, 6);
      ctx.lineTo(-3 - stride, 10.5);
      ctx.moveTo(2.5, 6);
      ctx.lineTo(3.5 + stride, 10.5);
      ctx.stroke();
      ctx.fillStyle = p.face;
      ctx.beginPath();
      ctx.ellipse(-3 - stride, 10.7, 2.5, 1.4, 0, 0, Math.PI * 2);
      ctx.ellipse(3.5 + stride, 10.7, 2.5, 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (!isScared && !isCheering && activity === 'climb') {
      const climbLeg = Math.sin(time * 11 + treeIndex) * 3.5;
      ctx.fillStyle = p.furDark;
      ctx.beginPath();
      ctx.ellipse(-2.5, 7.5 + climbLeg, 3.1, 1.9, 0.2, 0, Math.PI * 2);
      ctx.ellipse(3, 7.5 - climbLeg, 3.1, 1.9, -0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (!isScared && !isCheering && activity === 'rest') {
      ctx.fillStyle = p.furDark;
      ctx.beginPath();
      ctx.ellipse(-1, 7.2, 4.3, 2.3, 0.1, 0, Math.PI * 2);
      ctx.ellipse(4.2, 7.2, 3.8, 2.1, -0.1, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.furDark;
      ctx.beginPath();
      ctx.ellipse(-2.5, 8.8, 3.3, 1.9, 0.1, 0, Math.PI * 2);
      ctx.ellipse(3, 8.8, 3.3, 1.9, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Expressive Storybook Primate Head, Cheek Tufts & Fluffy Crown
    const headScale = isBaby ? 1.16 : 1.02;
    const headY = isScared ? -9.2 : (activity === 'rest' ? -6.4 : -8.2);
    const headX = activity === 'walk' ? 1.4 : 0;

    ctx.save();
    ctx.translate(headX, headY);
    ctx.scale(headScale, headScale);

    if (morph === 1) {
      // Golden Lion Tamarin radiant spiky sunlit mane ruff
      ctx.fillStyle = '#f59e0b';
      for (let m = 0; m < 8; m++) {
        const ma = (m / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(ma) * 5.2, Math.sin(ma) * 5.2, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, -1, 7.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Round storybook ears with rosy inner shell
    const earR = isBaby ? 3.2 : 2.8;
    ctx.fillStyle = p.fur;
    ctx.beginPath();
    ctx.arc(-6.0, -0.6, earR, 0, Math.PI * 2);
    ctx.arc(6.0, -0.6, earR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.earInner;
    ctx.beginPath();
    ctx.arc(-6.0, -0.6, earR * 0.58, 0, Math.PI * 2);
    ctx.arc(6.0, -0.6, earR * 0.58, 0, Math.PI * 2);
    ctx.fill();

    // Plush monkey head with warm cheek tufts
    ctx.fillStyle = p.furDark;
    ctx.beginPath();
    ctx.arc(0, 0.4, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.fur;
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    // Fluffy side cheek tufts
    ctx.beginPath();
    ctx.ellipse(-5.2, 2.2, 2.4, 1.8, -0.3, 0, Math.PI * 2);
    ctx.ellipse(5.2, 2.2, 2.4, 1.8, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Curly storybook hair tuft on crown
    ctx.fillStyle = p.furLight;
    ctx.beginPath();
    ctx.ellipse(-0.4, -5.0, isBaby ? 4.5 : 4.2, isBaby ? 2.6 : 2.2, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.fur;
    ctx.beginPath();
    ctx.moveTo(-1.2, -6.2);
    ctx.quadraticCurveTo(0.4, -9.8, 2.4, -6.6);
    ctx.quadraticCurveTo(0.8, -6.2, -1.2, -6.2);
    ctx.fill();

    // Heart-shaped pale face mask & soft rosy cheeks
    ctx.fillStyle = p.face;
    ctx.beginPath();
    ctx.arc(-2.0, -0.8, 3.1, 0, Math.PI * 2);
    ctx.arc(2.0, -0.8, 3.1, 0, Math.PI * 2);
    ctx.ellipse(0, 1.9, 4.1, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(244, 114, 182, 0.35)';
    ctx.beginPath();
    ctx.ellipse(-3.2, 1.5, 1.3, 0.8, 0, 0, Math.PI * 2);
    ctx.ellipse(3.2, 1.5, 1.3, 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tiny cute nostrils
    ctx.fillStyle = p.furDark;
    ctx.beginPath();
    ctx.arc(-0.7, 0.8, 0.45, 0, Math.PI * 2);
    ctx.arc(0.7, 0.8, 0.45, 0, Math.PI * 2);
    ctx.fill();

    if (isCheering) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-2.2, -1, 1.6, 0.2, Math.PI - 0.2);
      ctx.arc(2.2, -1, 1.6, 0.2, Math.PI - 0.2);
      ctx.stroke();

      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.arc(0, 1.8, 2.8, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(0, 3.2, 1.4, 0, Math.PI);
      ctx.fill();
    } else if (isScared) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-2.5, -1.5, 2.3, 0, Math.PI * 2);
      ctx.arc(2.5, -1.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-2.5, -1.5, 0.85, 0, Math.PI * 2);
      ctx.arc(2.5, -1.5, 0.85, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.ellipse(0, 2.2, 1.8, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(7, -6, 1.5, 0, Math.PI * 2);
      ctx.arc(-8, -5, 1.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (activity === 'rest') {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-2.0, -0.8, 1.35, 0.15, Math.PI - 0.15);
      ctx.arc(2.0, -0.8, 1.35, 0.15, Math.PI - 0.15);
      ctx.stroke();

      ctx.strokeStyle = p.furDark;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 1.9, 1.5, 0.25, Math.PI - 0.25);
      ctx.stroke();
    } else {
      // Sparkling dual-catchlight cartoon eyes!
      const eyeR = isBaby ? 1.65 : 1.35;
      const isBlink = (time + treeIndex * 1.1) % 4.2 < 0.14;
      if (isBlink) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-3.2, -1); ctx.lineTo(-0.8, -1);
        ctx.moveTo(0.8, -1); ctx.lineTo(3.2, -1);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-2.1, -1, eyeR, 0, Math.PI * 2);
        ctx.arc(2.1, -1, eyeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-1.6, -1.5, eyeR * 0.42, 0, Math.PI * 2);
        ctx.arc(2.6, -1.5, eyeR * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(-2.5, -0.5, eyeR * 0.22, 0, Math.PI * 2);
        ctx.arc(1.7, -0.5, eyeR * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }

      if (activity === 'squeak' && Math.sin(time * 9 + treeIndex) > 0.05) {
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.ellipse(0, 2.3, 1.4, 1.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f472b6';
        ctx.beginPath();
        ctx.arc(0, 3.1, 0.8, 0, Math.PI);
        ctx.fill();
      } else if (activity === 'eat') {
        // Chewing banana rhythm
        const chewOpen = Math.abs(Math.sin(time * 11 + treeIndex)) * 1.1;
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.ellipse(0, 2.1, 1.5, 0.7 + chewOpen, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Cute friendly smile
        ctx.strokeStyle = p.furDark;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 1.5, 1.8, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }

      if (isBaby) {
        // Cute rosy baby cheeks
        ctx.fillStyle = 'rgba(244, 114, 182, 0.45)';
        ctx.beginPath();
        ctx.arc(-3.6, 1.1, 1.1, 0, Math.PI * 2);
        ctx.arc(3.6, 1.1, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore(); // restore head transform

    // 4. Arms, Props & Floating Expressions
    if (isCheering) {
      const armWave = Math.sin(time * 12 + treeIndex) * 3;
      ctx.strokeStyle = p.fur;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-3, -3);
      ctx.lineTo(-7 + armWave, -15);
      ctx.moveTo(3, -3);
      ctx.lineTo(7 - armWave, -15);
      ctx.stroke();

      ctx.fillStyle = p.face;
      ctx.beginPath();
      ctx.arc(-7 + armWave, -15, 1.8, 0, Math.PI * 2);
      ctx.arc(7 - armWave, -15, 1.8, 0, Math.PI * 2);
      ctx.fill();

      const symIdx = (treeIndex + Math.floor(time * 2.2)) % 3;
      const symY = headY - 16 - Math.sin(time * 5 + treeIndex) * 5;
      ctx.save();
      ctx.scale(facing, 1); // keep symbols upright
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      if (symIdx === 0) {
        ctx.fillStyle = '#f43f5e';
        ctx.fillText('♥', 0, symY);
      } else if (symIdx === 1) {
        ctx.fillStyle = '#facc15';
        ctx.fillText('★', 0, symY);
      } else {
        ctx.fillStyle = '#38bdf8';
        ctx.fillText('♪', 0, symY);
      }
      ctx.restore();
    } else if (isScared) {
      const armWave = Math.sin(time * 25 + treeIndex) * 3;
      ctx.strokeStyle = p.fur;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -4);
      ctx.lineTo(-8 + armWave, -14);
      ctx.moveTo(4, -4);
      ctx.lineTo(8 - armWave, -14);
      ctx.stroke();

      // Dropped banana tumbling down
      const tumbleY = (time * 60 + treeIndex * 20) % 45;
      ctx.save();
      ctx.translate(0, tumbleY);
      ctx.rotate(time * 8);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0.4, 2.2);
      ctx.stroke();
      ctx.restore();
    } else if (activity === 'squeak') {
      // One paw perched, one paw waving playfully while squeaking in the tree!
      const wave = Math.sin(time * 10 + treeIndex) * 2.5;
      ctx.strokeStyle = p.fur;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-3, -2);
      ctx.lineTo(-6, 3);
      ctx.moveTo(3, -2);
      ctx.lineTo(7, -8 + wave);
      ctx.stroke();
      ctx.fillStyle = p.face;
      ctx.beginPath();
      ctx.arc(7, -8 + wave, 1.6, 0, Math.PI * 2);
      ctx.fill();

      // Floating playful squeak chirps ("eek!" / "ooh!" / ♪) — omitted in Bestiary profile for clarity
      if (!options?.hideChirpText) {
        const squeakPulse = (time * 1.4 + treeIndex * 0.7) % 2.2;
        if (squeakPulse < 1.35) {
          const rise = squeakPulse * 8;
          const alpha = Math.sin((squeakPulse / 1.35) * Math.PI);
          ctx.save();
          ctx.scale(facing, 1); // ensure readable text regardless of facing
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          ctx.font = isBaby ? '700 7px "Silkscreen", monospace' : '700 8px "Silkscreen", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fef08a';
          const chirpLabel = isBaby ? 'pip!♪' : ((treeIndex % 2 === 0) ? 'eek!♪' : 'ooh!♪');
          ctx.fillText(chirpLabel, 0, headY - 12 - rise);
          ctx.restore();
        }
      }
    } else if (activity === 'climb') {
      // Alternating climbing arms gripping trunk
      const reach = Math.sin(time * 11 + treeIndex) * 4.5;
      ctx.strokeStyle = p.fur;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-3, -3);
      ctx.lineTo(-5, -10 + reach);
      ctx.moveTo(3, -3);
      ctx.lineTo(5, -10 - reach);
      ctx.stroke();
      ctx.fillStyle = p.face;
      ctx.beginPath();
      ctx.arc(-5, -10 + reach, 1.5, 0, Math.PI * 2);
      ctx.arc(5, -10 - reach, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (activity === 'walk') {
      // Natural swinging arms while walking across the jungle floor
      const swing = Math.sin(time * 10 + treeIndex) * 3.8;
      ctx.strokeStyle = p.fur;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-2, -2);
      ctx.lineTo(-3 + swing, 4.5);
      ctx.moveTo(3, -2);
      ctx.lineTo(4 - swing, 4.5);
      ctx.stroke();
      ctx.fillStyle = p.face;
      ctx.beginPath();
      ctx.arc(-3 + swing, 4.8, 1.5, 0, Math.PI * 2);
      ctx.arc(4 - swing, 4.8, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (activity === 'rest') {
      // Arms folded peacefully across lap
      ctx.strokeStyle = p.fur;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(-4, -1);
      ctx.quadraticCurveTo(0, 4, 4, 2);
      ctx.stroke();
      // Tiny sleepy floating "z"
      const zCycle = (time * 0.9 + treeIndex) % 2.4;
      if (zCycle < 1.6) {
        ctx.save();
        ctx.scale(facing, 1);
        ctx.globalAlpha = Math.sin((zCycle / 1.6) * Math.PI) * 0.85;
        ctx.fillStyle = '#e0f2fe';
        ctx.font = '700 7px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('z', 4, headY - 9 - zCycle * 6);
        ctx.restore();
      }
    } else {
      // Eating a bright yellow banana!
      const lift = Math.sin(time * 6 + treeIndex) * 1.4;
      ctx.fillStyle = p.fur;
      ctx.fillRect(-2, -3, 3, 5);
      ctx.fillRect(1, -3 - lift * 0.5, 3, 5);

      // Peeled bright yellow banana lifted toward mouth
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(2.5, -2 - lift, 4.2, 0.35, 2.25);
      ctx.stroke();
      // Creamy banana fruit tip
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(5.8, -3.5 - lift, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.fillRect(3.6, 0.8 - lift, 1.1, 1.1);
    }

    ctx.restore();
  }

  // Level 19: Foxes Chasing Multi-Color Monkeys in Background Jungle Ridge
  private renderJungleFoxChase(w: number, h: number, camera: Camera, time: number) {
    const ctx = this.ctx;
    const cyclePeriod = 8.0;
    const cycleTime = time % cyclePeriod;
    const cycleNum = Math.floor(time / cyclePeriod);
    const isPouncing = cycleTime >= 5.2 && cycleTime <= 7.0;

    // Distinct color variations for the chased monkeys!
    const monkeyCoats = [
      { fur: '#d97706', light: '#fbbf24', face: '#fef08a', variant: 1 }, // Golden Lion Tamarin
      { fur: '#5c2d16', light: '#854d27', face: '#fbd3a8', variant: 0 }, // White-Headed Capuchin
      { fur: '#64748b', light: '#cbd5e1', face: '#f1f5f9', variant: 4 }, // Silver-Mist Langur
      { fur: '#b45309', light: '#f59e0b', face: '#fde68a', variant: 5 }, // Cinnamon Squirrel Monkey
      { fur: '#7c3f1d', light: '#a16236', face: '#f5c2a8', variant: 2 }, // Chestnut Macaque
      { fur: '#292524', light: '#57534e', face: '#d6ccc2', variant: 3 }, // Dusky Spider Monkey
    ];

    // 1. Panicked Multi-Color Monkeys Fleeing Ahead of the Foxes!
    for (let m = 0; m < 3; m++) {
      if (m === 0 && isPouncing) continue;
      const coat = monkeyCoats[(m * 2 + cycleNum) % monkeyCoats.length];
      const cycleSpeed = time * 130 + m * 240 + 78;
      const mx = (((cycleSpeed) - (camera.x * 0.25)) % (w + 200)) - 80;
      if (mx < -70 || mx > w + 70) continue;
      const worldX = mx + camera.x * 0.25;
      const baseY = h - 145 + Math.sin(worldX * 0.004 + 1.5) * 35;
      const boundY = Math.abs(Math.sin(time * 13 + m * 2.1)) * 18;
      const my = baseY - 12 - boundY;

      this.renderJungleMonkey(mx, my, time * 1.4, true, m, false, coat.variant, {
        isBaby: m === 2,
        activity: 'walk',
        facingDir: 1,
        skipBranchOffset: true,
        hideChirpText: true,
      });

      // Flying panic sweat drops & "EEK!" tag
      ctx.save();
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(mx - 8, my - 14, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx - 12, my - 11, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (m === 1) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(mx - 12, my - 30, 26, 11, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#dc2626';
        ctx.font = '700 7px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('EEK!', mx + 1, my - 22);
      }
      ctx.restore();
    }

    // 2. Sprinting Foxes in Pursuit
    for (let f = 0; f < 3; f++) {
      const cycleSpeed = time * 130 + f * 240;
      const fx = (((cycleSpeed) - (camera.x * 0.25)) % (w + 200)) - 80;
      const worldX = fx + camera.x * 0.25;
      const baseY = h - 145 + Math.sin(worldX * 0.004 + 1.5) * 35;
      const jumpY = Math.abs(Math.sin(time * 10 + f * 2.2)) * 14;
      const fy = baseY - jumpY;

      ctx.save();
      ctx.translate(fx, fy);

      // Exact same fox model as the in-game combat fox with natural coat morphs!
      this.drawFoxSprite(ctx, 36, 24, false, time * 1.5 + f * 0.5, 1.0, f % 4);

      // Dust puff behind sprinting fox
      ctx.fillStyle = 'rgba(217, 119, 6, 0.45)';
      ctx.beginPath();
      ctx.arc(-16, 6, 4 + Math.sin(time * 12 + f) * 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // 3. Comic Chase Scuffle Cloud with Multi-Color Monkey Fur Tufts!
    if (isPouncing) {
      const caughtCoat = monkeyCoats[(cycleNum) % monkeyCoats.length];
      const scuffleX = (((time * 130 + 62) - (camera.x * 0.25)) % (w + 200)) - 80;
      if (scuffleX >= -70 && scuffleX <= w + 70) {
        const worldX = scuffleX + camera.x * 0.25;
        const baseY = h - 145 + Math.sin(worldX * 0.004 + 1.5) * 35;
        ctx.save();
        ctx.translate(scuffleX, baseY - 12);
        const pulse = 1 + Math.sin(time * 14) * 0.14;
        this.drawCartoonOutlined(
          ctx,
          96,
          84,
          48,
          44,
          (octx) => {
            octx.fillStyle = 'rgba(241, 245, 249, 0.96)';
            octx.beginPath();
            octx.arc(0, 0, 16 * pulse, 0, Math.PI * 2);
            octx.arc(-11, -6, 12 * pulse, 0, Math.PI * 2);
            octx.arc(11, -6, 12 * pulse, 0, Math.PI * 2);
            octx.fill();
            for (let t = 0; t < 6; t++) {
              const ang = t * (Math.PI / 3) + time * 6;
              const dist = 20 + (t % 2) * 6;
              octx.fillStyle = t % 2 === 0 ? caughtCoat.fur : caughtCoat.light;
              octx.beginPath();
              octx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist * 0.75, 2.8, 0, Math.PI * 2);
              octx.fill();
            }
          },
          2.0
        );
        ctx.restore();
      }
    }
  }

  // World 5: Freezing Arctic Alpine Snowy Mountain Biome with Aurora Borealis & Falling Snowflakes
  private renderSnowyBackground(camera: Camera, time: number, levelId: number = 20, isBossDefeated: boolean = false, isCheering: boolean = isBossDefeated) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // 1. Sky Gradient (cached by height & boss-defeated state)
    const skyGrad = this.getCachedLinearGrad(
      `sky_snowy_${isBossDefeated ? 1 : 0}_${h}`,
      0, 0, 0, h,
      isBossDefeated
        ? [[0, '#0284c7'], [0.35, '#38bdf8'], [0.68, '#7dd3fc'], [0.9, '#bae6fd'], [1, '#e0f2fe']]
        : [[0, '#020617'], [0.35, '#0f172a'], [0.68, '#1e293b'], [0.88, '#0e7490'], [1, '#38bdf8']]
    );
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Bright Sunny Daylight Sun when boss is defeated!
    if (isBossDefeated) {
      const sunX = w * 0.8;
      const sunY = 75;
      ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 70 + Math.sin(time * 2) * 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 18, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // 2. Twinkling Arctic Night Starfield & Animated Aurora Borealis Shimmering Bands
      ctx.save();
      for (let st = 0; st < 26; st++) {
        const sx = (((st * 137) - camera.x * 0.02) % w + w) % w;
        const sy = 14 + ((st * 47) % Math.max(80, Math.floor(h * 0.42)));
        const tw = 0.4 + Math.sin(time * 3.1 + st * 1.9) * 0.4;
        ctx.fillStyle = st % 4 === 0 ? `rgba(186, 230, 253, ${tw.toFixed(2)})` : `rgba(255, 255, 255, ${tw.toFixed(2)})`;
        ctx.fillRect(Math.round(sx), Math.round(sy), st % 5 === 0 ? 2.5 : 1.8, st % 5 === 0 ? 2.5 : 1.8);
      }
      const auroraColors: ReadonlyArray<readonly [string, string]> = [
        ['rgba(56, 189, 248, 0.30)', 'rgba(56, 189, 248, 0)'],
        ['rgba(52, 211, 153, 0.26)', 'rgba(52, 211, 153, 0)'],
        ['rgba(168, 85, 247, 0.22)', 'rgba(168, 85, 247, 0)'],
      ];
      for (let b = 0; b < 3; b++) {
        ctx.fillStyle = this.getCachedLinearGrad(
          `aurora_${b}`,
          0, 20 + b * 35, 0, 160 + b * 40,
          [[0, auroraColors[b][0]], [1, auroraColors[b][1]]]
        );
        ctx.beginPath();
        ctx.moveTo(0, 160);
        for (let x = 0; x <= w; x += 36) {
          const ay = 40 + b * 30 + Math.sin(time * 1.5 + x * 0.005 + b * 2) * 28 + Math.cos(time * 0.8 + x * 0.009) * 16;
          ctx.lineTo(x, ay);
        }
        ctx.lineTo(w, 170);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Distant Colossal Snow-Capped Jagged Mountain Peaks
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 30) {
      const worldX = x + camera.x * 0.08;
      const peakY = h - 230 + Math.sin(worldX * 0.0025) * 75 + Math.cos(worldX * 0.006) * 35;
      ctx.lineTo(x, peakY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Snowy Glaciers & White Mountain Peaks
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.8;
    for (let x = 0; x <= w; x += 60) {
      const worldX = x + camera.x * 0.08;
      const peakY = h - 230 + Math.sin(worldX * 0.0025) * 75 + Math.cos(worldX * 0.006) * 35;
      ctx.beginPath();
      ctx.moveTo(x, peakY);
      ctx.lineTo(x - 22, peakY + 45);
      ctx.lineTo(x + 22, peakY + 45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 4. Mid Alpine Ridge with Snow-Laden Evergreen Pine Trees
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 20) {
      const worldX = x + camera.x * 0.22;
      const hillY = h - 140 + Math.sin(worldX * 0.0042 + 1.8) * 32;
      ctx.lineTo(x, hillY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Snow-Dusted Pine Trees (exact Bestiary Log Frosty Alpine Pine!)
    for (let i = 0; i < 8; i++) {
      const tx = (((i * 240) - (camera.x * 0.22)) % (w + 160)) - 40;
      const worldX = tx + camera.x * 0.22;
      const ty = h - 140 + Math.sin(worldX * 0.0042 + 1.8) * 32;
      ctx.save();
      ctx.translate(tx, ty + 10);
      this.drawPlantSprite(ctx, 'pine_evergreen', time + i * 0.5, 1.38, i % 3, false);
      ctx.restore();
    }

    // 5. Foreground Pure White Snowdrifts
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) {
      const worldX = x + camera.x * 0.45;
      const fgY = h - 80 + Math.sin(worldX * 0.0055 + 2.5) * 22;
      ctx.lineTo(x, fgY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Snow surface gleam with crisp black cartoon outline
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) {
      const worldX = x + camera.x * 0.45;
      const fgY = h - 85 + Math.sin(worldX * 0.0055 + 2.5) * 22;
      ctx.lineTo(x, fgY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // World 5 Background Snowshoe Hares & Level 29 Bear Chase (stops upon defeat!)
    if (levelId === 29 && !isBossDefeated) {
      this.renderSnowyBearHareChase(w, h, camera, time);
    } else {
      this.renderSnowshoeHares(w, h, camera, time, isCheering);
    }

    // 6. Dynamic Animated Snowflakes (Multi-layered parallax snowfall)
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 45; i++) {
      const speed = 40 + (i % 4) * 30;
      const size = 1.5 + (i % 3) * 1.5;
      const drift = Math.sin(time * 2 + i) * 24;
      const sx = ((i * 73 + time * 18 + drift - camera.x * 0.1) % (w + 40)) - 20;
      const sy = (i * 28 + time * speed) % h;

      ctx.beginPath();
      ctx.arc(sx, sy, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // World 5: Autonomous Snowshoe Hares & Baby Leverets (hopping/walking, digging snow for hidden grass, eating, and resting)
  private renderSnowshoeHares(w: number, h: number, camera: Camera, time: number, isCheering: boolean = false) {
    const ctx = this.ctx;
    const span = w + 240;

    for (let i = 0; i < 4; i++) {
      const period = 22.0;
      const phase = (time + i * 5.6) % period;
      const roamDir: 1 | -1 = (i % 2 === 0) ? 1 : -1;
      const roamDist = 68;

      let activity: 'hop' | 'dig' | 'eat' | 'rest' = 'hop';
      let offsetX = 0;
      let facing: 1 | -1 = roamDir;

      if (isCheering) {
        activity = 'hop';
        offsetX = 0;
      } else if (phase < 5.0) {
        // Walking / bounding across the snowdrift
        const t = phase / 5.0;
        offsetX = roamDir * roamDist * t;
        activity = 'hop';
        facing = roamDir;
      } else if (phase < 9.2) {
        // Digging in the snow to reveal hidden grass
        offsetX = roamDir * roamDist;
        activity = 'dig';
        facing = roamDir;
      } else if (phase < 14.2) {
        // Eating the freshly uncovered green alpine grass
        offsetX = roamDir * roamDist;
        activity = 'eat';
        facing = roamDir;
      } else if (phase < 18.2) {
        // Resting cozy in the snow
        offsetX = roamDir * roamDist;
        activity = 'rest';
        facing = roamDir;
      } else {
        // Hopping back across the snowbank
        const t = (phase - 18.2) / 3.8;
        offsetX = roamDir * roamDist * (1 - t);
        activity = 'hop';
        facing = (roamDir * -1) as 1 | -1;
      }

      const rawX = i * 260 + 90 + offsetX - camera.x * 0.45;
      const hx = (((rawX % span) + span) % span) - 60;
      if (hx < -70 || hx > w + 70) continue;

      const worldX = hx + camera.x * 0.45;
      const groundY = h - 85 + Math.sin(worldX * 0.0055 + 2.5) * 22;
      const hopSpeed = isCheering ? 6.2 : 5.0;
      const hopHeight = isCheering ? 24 : 11;
      const hopCycle = (activity === 'hop' || isCheering) ? Math.abs(Math.sin(time * hopSpeed + i * 1.7)) : 0;
      const hy = groundY - hopCycle * hopHeight;

      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(facing, 1);
      this.drawSnowshoeHareSprite(ctx, time + i * 0.7, 1.0, isCheering, i % 3, false, activity);

      // Snow landing dust when hopping
      if ((activity === 'hop' || isCheering) && hopCycle < 0.16) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.fillRect(-6, 7, 14, 2);
      }

      if (isCheering) {
        ctx.save();
        ctx.scale(facing, 1);
        const symIdx = (i + Math.floor(time * 2.2)) % 3;
        const symY = -22 - Math.sin(time * 5 + i) * 6;
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        if (symIdx === 0) {
          ctx.fillStyle = '#f43f5e';
          ctx.fillText('♥', 0, symY);
        } else if (symIdx === 1) {
          ctx.fillStyle = '#facc15';
          ctx.fillText('★', 0, symY);
        } else {
          ctx.fillStyle = '#38bdf8';
          ctx.fillText('♪', 0, symY);
        }
        ctx.restore();
      }
      ctx.restore();

      // Baby Snowshoe Leveret accompanying Hares #0 and #2!
      if (i === 0 || i === 2) {
        const babyGap = activity === 'eat' ? 18 : -facing * 20;
        const bx = hx + babyGap;
        const bWorldX = bx + camera.x * 0.45;
        const bGroundY = h - 85 + Math.sin(bWorldX * 0.0055 + 2.5) * 22 + 3;
        const babyActivity: 'hop' | 'dig' | 'eat' | 'rest' = isCheering ? 'hop' : activity;
        const bHop = (babyActivity === 'hop' || isCheering) ? Math.abs(Math.sin(time * (hopSpeed + 1.2) + i * 2.3)) : 0;
        const by = bGroundY - bHop * (isCheering ? 16 : 8);
        const babyFacing: 1 | -1 = activity === 'eat' ? (facing * -1 as 1 | -1) : facing;

        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(babyFacing, 1);
        this.drawSnowshoeHareSprite(ctx, time + i * 1.1 + 0.5, 0.95, isCheering, i % 3, true, babyActivity);
        ctx.restore();
      }
    }
  }

  // Level 29: Fierce Bears Chasing Multi-Color Snowshoe Hares & Catching Them
  private renderSnowyBearHareChase(w: number, h: number, camera: Camera, time: number) {
    const ctx = this.ctx;
    const cyclePeriod = 8.0;
    const cycleTime = time % cyclePeriod;
    const cycleNum = Math.floor(time / cyclePeriod);
    const isCatching = cycleTime >= 5.2 && cycleTime <= 7.2;

    // Distinct natural seasonal & coat color variations for chased snowshoe hares!
    const hareCoats = [
      { body: '#ffffff', patch: '#e2e8f0', ear: '#f8fafc', earTip: '#0f172a', tuft: '#ffffff' }, // Arctic Winter White
      { body: '#b48a64', patch: '#f8fafc', ear: '#a67b5b', earTip: '#292524', tuft: '#d6a87c' }, // Spring Molt Tawny-Spotted
      { body: '#cbd5e1', patch: '#94a3b8', ear: '#e2e8f0', earTip: '#1e293b', tuft: '#cbd5e1' }, // Frost Silver-Grey
      { body: '#c28b5a', patch: '#fef3c7', ear: '#9a6439', earTip: '#1c1917', tuft: '#f5c28b' }, // Cinnamon-Fawn
      { body: '#f5efe6', patch: '#d6c3a5', ear: '#ede2d0', earTip: '#334155', tuft: '#f5efe6' }, // Cream Ivory
    ];

    // 1. Chased Panicked Snowshoe Hares with Rich Coat Color Variations
    for (let i = 0; i < 3; i++) {
      // If caught hare during catch phase, hide it as it's in the dust cloud
      if (i === 0 && isCatching) continue;

      const coat = hareCoats[(i + cycleNum) % hareCoats.length];
      const speed = 160 + i * 20;
      const hx = (((cycleTime * speed + i * 110 + 200) - (camera.x * 0.45)) % (w + 280)) - 80;
      if (hx < -80 || hx > w + 80) continue;
      const worldX = hx + camera.x * 0.45;
      const groundY = h - 85 + Math.sin(worldX * 0.0055 + 2.5) * 22;
      const hop = Math.abs(Math.sin(time * 12 + i * 2)) * 26;
      const hy = groundY - hop;

      ctx.save();
      ctx.translate(hx, hy);

      const coatIdx = (i + cycleNum) % hareCoats.length;
      ctx.rotate(Math.sin(time * 12 + i * 2) * 0.14);
      this.drawCachedOutlinedStamp(
        ctx,
        `chase_hare_${coatIdx}`,
        64,
        52,
        34,
        28,
        (octx) => {
          // Fluffy colored snowshoe hare body
          octx.fillStyle = coat.body;
          octx.beginPath();
          octx.ellipse(0, 0, 9.5, 7.5, -0.2, 0, Math.PI * 2);
          octx.fill();

          // Natural seasonal molt coat patch on back & flank
          octx.fillStyle = coat.patch;
          octx.beginPath();
          octx.ellipse(-2.5, -1.5, 5.2, 3.6, -0.25, 0, Math.PI * 2);
          octx.fill();

          // Cotton-puff tail
          octx.fillStyle = '#ffffff';
          octx.beginPath();
          octx.arc(-9.5, 2, 3.0, 0, Math.PI * 2);
          octx.fill();

          // Ears pinned flat backwards in sheer terror!
          octx.fillStyle = coat.ear;
          octx.beginPath();
          octx.ellipse(-7, -4, 8, 2.2, -0.2, 0, Math.PI * 2);
          octx.fill();
          octx.fillStyle = coat.earTip; // dark tips
          octx.fillRect(-15, -6, 4, 2.5);

          // Wide terrified eyes with pinhead pupils!
          octx.fillStyle = '#ffffff';
          octx.beginPath();
          octx.arc(6, -4, 2.5, 0, Math.PI * 2);
          octx.fill();
          octx.strokeStyle = '#09090b';
          octx.lineWidth = 0.8;
          octx.stroke();
          octx.fillStyle = '#0f172a';
          octx.beginPath();
          octx.arc(6.5, -4, 0.8, 0, Math.PI * 2);
          octx.fill();

          // Screaming mouth
          octx.fillStyle = '#1c1917';
          octx.fillRect(8, -1.5, 2, 2.5);
        },
        2.0
      );

      // Sweat droplets flying off
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 0.8;
      ctx.fillRect(-4, -8, 1.8, 2.2);
      ctx.strokeRect(-4, -8, 1.8, 2.2);
      ctx.fillRect(-7, -10, 1.8, 2.2);
      ctx.strokeRect(-7, -10, 1.8, 2.2);

      ctx.restore();
    }

    // 2. Colossal Charging Grizzly Bears
    for (let b = 0; b < 2; b++) {
      const bSpeed = 150 + b * 10;
      const bx = (((cycleTime * bSpeed + b * 160 + 50) - (camera.x * 0.45)) % (w + 300)) - 100;
      if (bx < -100 || bx > w + 100) continue;
      const worldX = bx + camera.x * 0.45;
      const groundY = h - 85 + Math.sin(worldX * 0.0055 + 2.5) * 22;
      const gallop = Math.sin(time * 10 + b * 2) * 6;
      const by = groundY - 10 + gallop;

      ctx.save();
      ctx.translate(bx, by);

      // Exact same bear model as the in-game combat bear with natural coat morphs!
      this.drawBearSprite(ctx, 48, 32, false, time * 1.5 + b, 1.05, b % 4);

      // Steaming frosty breath in the freezing air
      ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
      ctx.beginPath();
      ctx.arc(32, -10, 4 + Math.sin(time * 12) * 2, 0, Math.PI * 2);
      ctx.arc(38, -13, 6, 0, Math.PI * 2);
      ctx.fill();

      // Massive snow spray kicked up
      const stride = Math.sin(time * 14 + b) * 12;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(-22, 6, 6 + Math.abs(stride) * 0.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // 3. Comic Catching & Eating Animation!
    if (isCatching) {
      const caughtCoat = hareCoats[cycleNum % hareCoats.length];
      const catchBaseX = (((cycleTime * 170 + 200) - (camera.x * 0.45)) % (w + 280)) - 80;
      const worldX = catchBaseX + camera.x * 0.45;
      const groundY = h - 85 + Math.sin(worldX * 0.0055 + 2.5) * 22;

      ctx.save();
      ctx.translate(catchBaseX, groundY - 14);

      const puffScale = 1 + Math.sin((cycleTime - 5.2) * 10) * 0.2;
      this.drawCartoonOutlined(
        ctx,
        124,
        116,
        62,
        62,
        (octx) => {
          // Big cartoon snow explosion cloud!
          octx.fillStyle = '#ffffff';
          octx.beginPath();
          octx.arc(0, 0, 22 * puffScale, 0, Math.PI * 2);
          octx.arc(-14, -8, 16 * puffScale, 0, Math.PI * 2);
          octx.arc(14, -8, 16 * puffScale, 0, Math.PI * 2);
          octx.arc(0, -18, 18 * puffScale, 0, Math.PI * 2);
          octx.fill();

          // Flying snow particles & matching colored bunny fur tufts!
          for (let p = 0; p < 8; p++) {
            const pAngle = p * (Math.PI / 4) + cycleTime * 5;
            const pDist = 26 + (p % 3) * 8;
            const px = Math.cos(pAngle) * pDist;
            const py = Math.sin(pAngle) * pDist * 0.8;
            octx.fillStyle = p % 3 === 0 ? caughtCoat.tuft : p % 3 === 1 ? caughtCoat.patch : '#fbcfe8';
            octx.beginPath();
            octx.arc(px, py, 3, 0, Math.PI * 2);
            octx.fill();
          }
        },
        2.0
      );

      // Comic "CHOMP!" starburst badge with bold black outline
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let s = 0; s < 10; s++) {
        const sAngle = (s / 10) * Math.PI * 2;
        const sR = (s % 2 === 0) ? 18 : 9;
        const sx = Math.cos(sAngle) * sR;
        const sy = Math.sin(sAngle) * sR - 10;
        if (s === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // "CHOMP!" text
      ctx.fillStyle = '#b91c1c';
      ctx.font = '700 8px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('CHOMP!', 0, -8);

      ctx.restore();
    }
  }

  // ================= LEVEL 30: THE GRAND PARADISE SANCTUARY =================
  // Rich carpet of flowers, waterfalls, rivers, ponds, butterflies, dragonflies, bees & ladybugs!
  private renderLevel30SanctuaryBackground(camera: Camera, time: number, isBossDefeated: boolean = false) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    if (!isBossDefeated) {
      // =========================================================================
      // STAGE 30: TERRIFYING BLOOD-RED NIGHTMARE REALM (BEFORE BOSS DEFEAT)
      // =========================================================================

      // 1. Abyssal Blood-Crimson Nightmare Sky (cached)
      ctx.fillStyle = this.getCachedLinearGrad(
        `sky_fields_boss_${h}`,
        0, 0, 0, h,
        [[0, '#070102'], [0.22, '#2a0307'], [0.5, '#5c070e'], [0.76, '#991b1b'], [1, '#dc2626']]
      );
      ctx.fillRect(0, 0, w, h);

      // Periodic Eerie Crimson Lightning Flash tearing across the nightmare sky
      const stormCycle = (time * 0.65) % 4.6;
      const lightningAlpha =
        (stormCycle > 3.9 && stormCycle < 4.02) || (stormCycle > 4.12 && stormCycle < 4.22)
          ? 0.24
          : 0;
      if (lightningAlpha > 0) {
        ctx.fillStyle = `rgba(254, 100, 100, ${lightningAlpha})`;
        ctx.fillRect(0, 0, w, h);

        // Jagged forked crimson-white sky lightning bolt
        const boltX = w * 0.28 + Math.sin(Math.floor(time) * 7) * 90;
        ctx.strokeStyle = 'rgba(254, 202, 202, 0.92)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(boltX, 0);
        ctx.lineTo(boltX - 18, 52);
        ctx.lineTo(boltX + 12, 95);
        ctx.lineTo(boltX - 24, 152);
        ctx.lineTo(boltX + 4, 210);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.7)';
        ctx.lineWidth = 5;
        ctx.stroke();
      }

      // 2. Ominous Pulsing Blood-Red Eclipse (cached starburst + halo to avoid 14x full-screen overdraw)
      const sunX = w * 0.75;
      const sunY = 92;
      const pulse = Math.sin(time * 2.8) * 6;

      const eclipseCacheKey = 'l30_blood_eclipse_v1';
      let eclipseStamp = this.spriteStampCache.get(eclipseCacheKey);
      if (!eclipseStamp && typeof document !== 'undefined') {
        const ecSize = 360;
        const ecCanvas = document.createElement('canvas');
        ecCanvas.width = ecSize;
        ecCanvas.height = ecSize;
        const ectx = ecCanvas.getContext('2d');
        if (ectx) {
          ectx.translate(ecSize / 2, ecSize / 2);
          for (let i = 0; i < 12; i++) {
            const angle = (i / 12) * Math.PI * 2;
            ectx.fillStyle = i % 2 === 0 ? 'rgba(220, 38, 38, 0.22)' : 'rgba(127, 29, 29, 0.16)';
            ectx.beginPath();
            ectx.moveTo(0, 0);
            ectx.lineTo(Math.cos(angle - 0.08) * 180, Math.sin(angle - 0.08) * 180);
            ectx.lineTo(Math.cos(angle + 0.08) * 180, Math.sin(angle + 0.08) * 180);
            ectx.closePath();
            ectx.fill();
          }
          ectx.fillStyle = 'rgba(127, 29, 29, 0.28)';
          ectx.beginPath();
          ectx.arc(0, 0, 122, 0, Math.PI * 2);
          ectx.fill();
          ectx.fillStyle = 'rgba(185, 28, 28, 0.45)';
          ectx.beginPath();
          ectx.arc(0, 0, 84, 0, Math.PI * 2);
          ectx.fill();
          ectx.fillStyle = 'rgba(239, 68, 68, 0.68)';
          ectx.beginPath();
          ectx.arc(0, 0, 58, 0, Math.PI * 2);
          ectx.fill();
          eclipseStamp = { canvas: ecCanvas, anchorX: ecSize / 2, anchorY: ecSize / 2 };
          this.spriteStampCache.set(eclipseCacheKey, eclipseStamp);
        }
      }
      if (eclipseStamp) {
        ctx.save();
        ctx.translate(sunX, sunY);
        ctx.rotate(-time * 0.08);
        const sScale = 1 + pulse * 0.008;
        ctx.scale(sScale, sScale);
        ctx.drawImage(eclipseStamp.canvas, -eclipseStamp.anchorX, -eclipseStamp.anchorY);
        ctx.restore();
      }

      // Blazing red eclipse ring with crisp black cartoon outline
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.fillStyle = '#fca5a5';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 40, 0, Math.PI * 2);
      ctx.fill();

      // Pitch-black void core eclipsing the blood moon
      ctx.fillStyle = '#090103';
      ctx.beginPath();
      ctx.arc(sunX - 2, sunY + 1, 35, 0, Math.PI * 2);
      ctx.fill();

      // Sinister glowing red slit eye pulsing faintly inside the dark eclipse!
      const eyeGlow = 0.35 + Math.sin(time * 3.5) * 0.25;
      ctx.fillStyle = `rgba(239, 68, 68, ${eyeGlow.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(sunX - 2, sunY + 1, 14, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090103';
      ctx.fillRect(sunX - 3.5, sunY - 3, 3, 8);

      // 3. Dark Charred-Crimson Nightmare Clouds with black cartoon outlines
      for (let i = 0; i < 5; i++) {
        const cx = (((i * 290) + time * 12 - (camera.x * 0.04)) % (w + 260)) - 100;
        const cy = 18 + (i % 3) * 32;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(30, 4, 8, 0.85)' : 'rgba(69, 10, 14, 0.78)';
        ctx.beginPath();
        ctx.ellipse(cx + 45, cy + 12, 56 + (i % 2) * 18, 16, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 22, cy + 5, 34, 14, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 72, cy + 7, 36, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.fillStyle = 'rgba(220, 38, 38, 0.35)';
        ctx.fillRect(cx + 8, cy + 20, 74, 3);
      }

      // 4. Jagged Obsidian Nightmare Peaks & Volcanic Spires (with glowing molten fissures)
      ctx.fillStyle = '#140205';
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 32; x += 32) {
        const worldX = x + camera.x * 0.08;
        const peakY = h - 295
          + Math.sin(worldX * 0.0026) * 80
          + Math.cos(worldX * 0.0064) * 44
          + Math.abs(Math.sin(worldX * 0.015)) * -22;
        ctx.lineTo(x, peakY);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Secondary Crimson-Lit Crag Ridge
      ctx.fillStyle = '#240509';
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 32; x += 32) {
        const worldX = x + camera.x * 0.12;
        const ridgeY = h - 245 + Math.sin(worldX * 0.0034 + 1.2) * 65 + Math.cos(worldX * 0.008) * 30;
        ctx.lineTo(x, ridgeY);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Razor-Sharp Obsidian Spires with Pulsing Red Magma Cracks
      for (let pIdx = 0; pIdx < 6; pIdx++) {
        const peakBaseWorldX = pIdx * 420 + 110;
        const peakScreenX = (((peakBaseWorldX - camera.x * 0.09) % (w + 380)) + (w + 380)) % (w + 380) - 90;
        const peakScreenY = h - 335 - (pIdx % 3) * 32;

        ctx.fillStyle = '#0c0204';
        ctx.beginPath();
        ctx.moveTo(peakScreenX, peakScreenY);
        ctx.lineTo(peakScreenX + 74, peakScreenY + 135);
        ctx.lineTo(peakScreenX - 74, peakScreenY + 135);
        ctx.closePath();
        ctx.fill();

        // Blood-red backlit eastern spire face
        ctx.fillStyle = '#3b070c';
        ctx.beginPath();
        ctx.moveTo(peakScreenX, peakScreenY);
        ctx.lineTo(peakScreenX + 74, peakScreenY + 135);
        ctx.lineTo(peakScreenX + 4, peakScreenY + 135);
        ctx.closePath();
        ctx.fill();

        // Glowing crimson lava vein splitting down the spire
        ctx.strokeStyle = `rgba(239, 68, 68, ${(0.65 + Math.sin(time * 4 + pIdx) * 0.25).toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(peakScreenX, peakScreenY + 18);
        ctx.lineTo(peakScreenX - 10, peakScreenY + 56);
        ctx.lineTo(peakScreenX + 8, peakScreenY + 94);
        ctx.lineTo(peakScreenX - 6, peakScreenY + 128);
        ctx.stroke();
      }

      // 5. Molten Blood-Lava Waterfalls plunging down Obsidian Cliffs
      const lavaFalls = [
        { baseX: 440, parallax: 0.12, originY: h - 320, basinY: h - 165, width: 24 },
        { baseX: 1040, parallax: 0.12, originY: h - 300, basinY: h - 170, width: 18 },
      ];
      lavaFalls.forEach((lf, idx) => {
        const fx = (((lf.baseX - camera.x * lf.parallax) % (w + 420)) + (w + 420)) % (w + 420) - 60;
        if (fx < -80 || fx > w + 80) return;
        const fallH = lf.basinY - lf.originY;

        ctx.fillStyle = '#090103';
        ctx.fillRect(fx - lf.width / 2 - 7, lf.originY, lf.width + 14, fallH);
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(fx - lf.width / 2, lf.originY, lf.width, fallH);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(fx - lf.width / 4, lf.originY, lf.width / 2, fallH);
        ctx.fillStyle = '#fca5a5';
        for (let fy = lf.originY + 8; fy < lf.basinY; fy += 20) {
          const offset = (time * 135 + fy * 3 + idx * 17) % 14;
          ctx.fillRect(fx - lf.width / 3, fy + offset * 0.3, lf.width * 0.66, 3);
        }
        ctx.fillStyle = 'rgba(220, 38, 38, 0.55)';
        ctx.beginPath();
        ctx.ellipse(fx, lf.basinY, lf.width * 1.4, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      // 6. Scorched Ash Foothills & Boiling Blood-Lava River
      ctx.fillStyle = '#1b0306';
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 32; x += 32) {
        const worldX = x + camera.x * 0.26;
        const hillY = h - 140 + Math.sin(worldX * 0.004 + 1.1) * 30;
        ctx.lineTo(x, hillY);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Boiling Crimson Magma River snaking across the midground
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.moveTo(0, h - 88);
      for (let x = 0; x <= w + 36; x += 36) {
        const worldX = x + camera.x * 0.26;
        const riverY = h - 92 + Math.sin(worldX * 0.0045 + time * 1.6) * 7;
        ctx.lineTo(x, riverY);
      }
      ctx.lineTo(w, h - 66);
      for (let x = w; x >= 0; x -= 36) {
        const worldX = x + camera.x * 0.26;
        const riverY = h - 73 + Math.sin(worldX * 0.0045 + time * 1.6) * 7;
        ctx.lineTo(x, riverY);
      }
      ctx.closePath();
      ctx.fill();

      // Glowing molten lava ripples & bursting magma bubbles
      for (let rx = 10; rx < w; rx += 58) {
        const rippleX = (time * 48 + rx * 2) % w;
        const ry = h - 84 + Math.sin(rx * 0.06 + time * 3) * 4;
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(rippleX, ry, 18, 2.5);
        ctx.fillStyle = '#fca5a5';
        ctx.fillRect(rippleX + 4, ry, 6, 1.5);
      }

      // Haunted Twisted Dead Trees & Sharp Obsidian Thorns along the ridge
      for (let t = 0; t < 5; t++) {
        const tx = (((t * 280 + 70 - camera.x * 0.34) % (w + 220)) + (w + 220)) % (w + 220) - 60;
        const wx = tx + camera.x * 0.34;
        const ty = h - 134 + Math.sin(wx * 0.004 + 1.1) * 26;
        ctx.strokeStyle = '#090102';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(tx, ty + 14);
        ctx.lineTo(tx - 4, ty - 22);
        ctx.lineTo(tx - 18, ty - 42);
        ctx.moveTo(tx - 4, ty - 18);
        ctx.lineTo(tx + 14, ty - 38);
        ctx.moveTo(tx + 6, ty - 29);
        ctx.lineTo(tx + 20, ty - 31);
        ctx.stroke();

        const blinkCycle = (time + t * 1.9) % 5.2;
        if (blinkCycle > 0.35 && blinkCycle < 4.5) {
          ctx.fillStyle = '#ff2222';
          ctx.fillRect(tx - 6, ty + 2, 2.5, 2);
          ctx.fillRect(tx + 1, ty + 2, 2.5, 2);
        }
      }

      // 7. Foreground Charred Abyssal Terrain with Jagged Crimson Thorns & Skulls
      ctx.fillStyle = '#110204';
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 28; x += 28) {
        const worldX = x + camera.x * 0.45;
        const fgY = h - 74 + Math.sin(worldX * 0.006 + 2.2) * 18;
        ctx.lineTo(x, fgY);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Scorched Ember Bushes (cached stamps!) & eerie skulls lining World 6: the Boss
      const emberStride = 112;
      const firstEmber = Math.floor((camera.x * 0.45 - 60) / emberStride);
      const lastEmber = Math.ceil((camera.x * 0.45 + w + 60) / emberStride);
      for (let idx = firstEmber; idx <= lastEmber; idx++) {
        const worldX = idx * emberStride + 24;
        const ex = worldX - camera.x * 0.45;
        const hillY = h - 74 + Math.sin(worldX * 0.006 + 2.2) * 18;
        ctx.save();
        ctx.translate(ex, hillY + 5);
        this.drawPlantSprite(ctx, 'volcanic_ember_bush', time + idx * 0.6, 0.92, Math.abs(idx) % 3, false);
        ctx.restore();

        if (Math.abs(idx) % 2 === 0) {
          ctx.fillStyle = '#09090b';
          ctx.fillRect(ex + 22, hillY - 5, 9, 7);
          ctx.fillStyle = '#b8a5a5';
          ctx.fillRect(ex + 23, hillY - 4, 7, 5);
          ctx.fillStyle = '#090103';
          ctx.fillRect(ex + 24, hillY - 2.5, 1.8, 1.8);
          ctx.fillRect(ex + 27.2, hillY - 2.5, 1.8, 1.8);
        }
      }

      // 8. Rising Crimson Embers & Falling Charred Ash Flakes
      for (let e = 0; e < 18; e++) {
        const emberX = (((e * 59 + Math.sin(time * 1.6 + e) * 24 + time * 16) % (w + 60)) + (w + 60)) % (w + 60) - 30;
        const emberY = h - (((e * 41 + time * (38 + (e % 3) * 14)) % (h * 0.92)));
        const eSize = 1.6 + (e % 3) * 0.9;
        ctx.fillStyle = e % 3 === 0 ? '#ef4444' : (e % 3 === 1 ? '#f97316' : '#fca5a5');
        ctx.fillRect(emberX, emberY, eSize, eSize);
      }

      // 9. Oppressive Blood-Red Atmospheric Edge Framing (zero full-screen radial gradient!)
      ctx.fillStyle = 'rgba(20, 1, 4, 0.36)';
      ctx.fillRect(0, 0, w, 24);
      ctx.fillRect(0, h - 24, w, 24);
      ctx.fillRect(0, 24, 24, h - 48);
      ctx.fillRect(w - 24, 24, 24, h - 48);

      return;
    }

    // 1. SKY & PARADISE SANCTUARY RESTORED AFTER BOSS DEFEAT (cached)
    ctx.fillStyle = this.getCachedLinearGrad(
      `sky_fields_clear_${h}`,
      0, 0, 0, h,
      [[0, '#0284c7'], [0.32, '#38bdf8'], [0.65, '#7dd3fc'], [0.85, '#bae6fd'], [1, '#e0f2fe']]
    );
    ctx.fillRect(0, 0, w, h);

    // Warm Radiant Golden Sun
    const sunX = w * 0.78;
    const sunY = 80;
    ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 80 + Math.sin(time * 2) * 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 20, 0, Math.PI * 2);
    ctx.fill();

    // Gentle Golden Rays
    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.rotate(time * 0.08);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.12)';
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle - 0.1) * (w + h), Math.sin(angle - 0.1) * (w + h));
      ctx.lineTo(Math.cos(angle + 0.1) * (w + h), Math.sin(angle + 0.1) * (w + h));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Soft Pure White Fluffy Clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    for (let i = 0; i < 6; i++) {
      const cx = (((i * 280) + time * 12 - (camera.x * 0.04)) % (w + 240)) - 80;
      const cy = 20 + (i % 3) * 28;
      this.drawFluffyCloud(cx, cy, 75 + (i % 2) * 25);
    }

    // 4. Towering Alpine Mountain Range: Majestic Peaks with Rocky Crags & Snow Caps
    // The great waterfalls visibly originate high in these mountains!
    const mountainScale = 0.08;
    
    // Distant Purple-Slate Mountain Massifs
    ctx.fillStyle = '#1e1b4b'; // Deep twilight mountain base
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) {
      const worldX = x + camera.x * mountainScale;
      // Majestic jagged peaks and saddles
      const peakY = h - 290 
        + Math.sin(worldX * 0.0022) * 85 
        + Math.cos(worldX * 0.0048) * 45 
        + Math.sin(worldX * 0.012) * 18;
      ctx.lineTo(x, peakY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Rugged Shaded Mountain Ridges (Layer 2)
    ctx.fillStyle = '#312e81';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 18) {
      const worldX = x + camera.x * (mountainScale * 1.3);
      const ridgeY = h - 250 
        + Math.sin(worldX * 0.0031 + 1.2) * 70 
        + Math.cos(worldX * 0.0075) * 35;
      ctx.lineTo(x, ridgeY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Snow-Capped Alpine Mountain Summits & Sunlit Crags
    for (let pIdx = 0; pIdx < 7; pIdx++) {
      const peakBaseWorldX = pIdx * 450 + 120;
      const peakScreenX = ((peakBaseWorldX - camera.x * mountainScale) % (w + 400)) - 100;
      const peakScreenY = h - 330 - (pIdx % 3) * 35;

      // Draw craggy alpine peak with snow
      ctx.fillStyle = '#4338ca';
      ctx.beginPath();
      ctx.moveTo(peakScreenX, peakScreenY);
      ctx.lineTo(peakScreenX + 85, peakScreenY + 120);
      ctx.lineTo(peakScreenX - 85, peakScreenY + 120);
      ctx.closePath();
      ctx.fill();

      // Sunlit eastern rock face
      ctx.fillStyle = '#6366f1';
      ctx.beginPath();
      ctx.moveTo(peakScreenX, peakScreenY);
      ctx.lineTo(peakScreenX + 85, peakScreenY + 120);
      ctx.lineTo(peakScreenX, peakScreenY + 120);
      ctx.closePath();
      ctx.fill();

      // Pure White Snow Cap
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(peakScreenX, peakScreenY);
      ctx.lineTo(peakScreenX + 28, peakScreenY + 40);
      ctx.lineTo(peakScreenX + 12, peakScreenY + 32);
      ctx.lineTo(peakScreenX, peakScreenY + 42);
      ctx.lineTo(peakScreenX - 16, peakScreenY + 34);
      ctx.lineTo(peakScreenX - 28, peakScreenY + 40);
      ctx.closePath();
      ctx.fill();

      // Mountain crevice shadows
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(peakScreenX, peakScreenY + 20);
      ctx.lineTo(peakScreenX - 14, peakScreenY + 70);
      ctx.lineTo(peakScreenX - 6, peakScreenY + 110);
      ctx.stroke();
    }

    // Midground Emerald Mountain Foothills
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 20) {
      const worldX = x + camera.x * 0.14;
      const hillY = h - 190 + Math.sin(worldX * 0.0028) * 38 + Math.cos(worldX * 0.006) * 18;
      ctx.lineTo(x, hillY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // =========================================================================
    // MOUNTAIN WATERFALLS: FLOWING FORTH DIRECTLY FROM HIGH MOUNTAIN GORGES!
    // =========================================================================

    // MOUNTAIN WATERFALL 1: Grand Alpine Cascade bursting from High Mountain Cleft
    const wf1ScreenX = ((460 - camera.x * 0.12) % (w + 400)) - 60;
    if (wf1ScreenX > -90 && wf1ScreenX < w + 90) {
      const originY = h - 335; // Originates high up on the mountain peak!
      const basinY = h - 170;  // Plunges into the lush foothills
      const fallHeight = basinY - originY;

      // 1. Dark Mountain Gorge Cleft where water bursts from the rock face
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(wf1ScreenX, originY + 5, 22, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rugged cliff sides framing the waterfall chute
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(wf1ScreenX - 22, originY + 6, 8, fallHeight);
      ctx.fillRect(wf1ScreenX + 14, originY + 6, 8, fallHeight);
      // Rocky shelves where water breaks
      ctx.fillStyle = '#334155';
      ctx.fillRect(wf1ScreenX - 26, originY + 50, 52, 10);
      ctx.fillRect(wf1ScreenX - 22, originY + 105, 44, 9);

      // 2. High Alpine Cascading Water Stream (Vivid Glacial Cyan)
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(wf1ScreenX - 13, originY + 6, 26, fallHeight);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(wf1ScreenX - 7, originY + 6, 14, fallHeight);

      // 3. Fast animated churning white foam rapids cascading down the mountain face
      ctx.fillStyle = '#ffffff';
      for (let fy = originY + 8; fy < basinY; fy += 12) {
        const flowOffset = (time * 180 + fy * 4) % 15;
        const widthWave = 18 + Math.sin(fy * 0.15 + time * 6) * 4;
        ctx.fillRect(wf1ScreenX - widthWave / 2, fy + flowOffset * 0.25, widthWave, 3.5);
      }

      // 4. Intermediate Splash Shelves on mountain ledges
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.ellipse(wf1ScreenX, originY + 50, 20, 5, 0, 0, Math.PI * 2);
      ctx.ellipse(wf1ScreenX, originY + 105, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 5. Billowing White Mountain Mist Spray at Base
      ctx.fillStyle = 'rgba(224, 242, 254, 0.82)';
      ctx.beginPath();
      ctx.ellipse(wf1ScreenX, basinY, 36, 11, 0, 0, Math.PI * 2);
      ctx.ellipse(wf1ScreenX - 12, basinY - 8, 20, 10, 0, 0, Math.PI * 2);
      ctx.ellipse(wf1ScreenX + 12, basinY - 8, 20, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Airborne water spray mist particles
      ctx.fillStyle = '#ffffff';
      for (let s = 0; s < 6; s++) {
        const sx = wf1ScreenX + Math.sin(time * 5 + s * 2) * 26;
        const sy = basinY - 14 - Math.abs(Math.cos(time * 6 + s)) * 18;
        ctx.fillRect(sx, sy, 2.5, 2.5);
      }
    }

    // MOUNTAIN WATERFALL 2: Twin Glacial Falls Carving through Rocky Saddle
    const wf2ScreenX = ((1080 - camera.x * 0.12) % (w + 450)) - 60;
    if (wf2ScreenX > -90 && wf2ScreenX < w + 90) {
      const originY = h - 315; // Originates high up in mountain saddle
      const basinY = h - 175;
      const fallHeight = basinY - originY;

      // Dark mountain gorge
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(wf2ScreenX, originY + 4, 18, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rock cliff face borders
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(wf2ScreenX - 18, originY + 5, 6, fallHeight);
      ctx.fillRect(wf2ScreenX + 12, originY + 5, 6, fallHeight);
      // Intermediate rock shelf
      ctx.fillStyle = '#334155';
      ctx.fillRect(wf2ScreenX - 20, originY + 65, 40, 8);

      // Glacial cyan water stream
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(wf2ScreenX - 11, originY + 5, 22, fallHeight);
      ctx.fillStyle = '#a5f3fc';
      ctx.fillRect(wf2ScreenX - 5, originY + 5, 10, fallHeight);

      // Churning water rapids
      ctx.fillStyle = '#ffffff';
      for (let fy = originY + 6; fy < basinY; fy += 11) {
        const flowOffset = (time * 160 + fy * 3) % 13;
        ctx.fillRect(wf2ScreenX - 8, fy + flowOffset * 0.25, 16, 3);
      }

      // Base splash mist
      ctx.fillStyle = 'rgba(224, 242, 254, 0.82)';
      ctx.beginPath();
      ctx.ellipse(wf2ScreenX, basinY, 30, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // MOUNTAIN WATERFALL 3: Distant Alpine Vein Cascading from Snowy Peak
    const wf3ScreenX = ((780 - camera.x * 0.10) % (w + 400)) - 50;
    if (wf3ScreenX > -60 && wf3ScreenX < w + 60) {
      const originY = h - 350;
      const basinY = h - 210;
      const fallHeight = basinY - originY;

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(wf3ScreenX - 6, originY, 12, fallHeight);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(wf3ScreenX - 4, originY, 8, fallHeight);
      ctx.fillStyle = '#ffffff';
      for (let fy = originY + 4; fy < basinY; fy += 10) {
        const flowOffset = (time * 140 + fy * 3) % 10;
        ctx.fillRect(wf3ScreenX - 3, fy + flowOffset * 0.2, 6, 2.5);
      }
      ctx.fillStyle = 'rgba(224, 242, 254, 0.7)';
      ctx.beginPath();
      ctx.ellipse(wf3ScreenX, basinY, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Middle Rolling Meadow with Winding River & Lush Willow Trees
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 18) {
      const worldX = x + camera.x * 0.26;
      const hillY = h - 135 + Math.sin(worldX * 0.0038 + 1.2) * 32;
      ctx.lineTo(x, hillY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // WATER SOURCE 3: Winding Sparkling River along Midground
    ctx.fillStyle = '#0284c7'; // deep river blue
    ctx.beginPath();
    ctx.moveTo(0, h - 85);
    for (let x = 0; x <= w; x += 22) {
      const worldX = x + camera.x * 0.26;
      const riverY = h - 90 + Math.sin(worldX * 0.004 + time * 1.5) * 8;
      ctx.lineTo(x, riverY);
    }
    ctx.lineTo(w, h - 65);
    for (let x = w; x >= 0; x -= 22) {
      const worldX = x + camera.x * 0.26;
      const riverY = h - 72 + Math.sin(worldX * 0.004 + time * 1.5) * 8;
      ctx.lineTo(x, riverY);
    }
    ctx.closePath();
    ctx.fill();

    // Flowing water surface ripples & foam
    ctx.fillStyle = '#7dd3fc';
    for (let rx = 10; rx < w; rx += 36) {
      const rippleOffset = (time * 70 + rx * 2) % w;
      const ry = h - 82 + Math.sin(rx * 0.05 + time * 3) * 5;
      ctx.fillRect(rippleOffset, ry, 18, 2.5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rippleOffset + 4, ry, 6, 1.5);
      ctx.fillStyle = '#7dd3fc';
    }

    // 6. Foreground Meadow with Ponds, Lotus Flowers & Bubbling Spring
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) {
      const worldX = x + camera.x * 0.45;
      const fgY = h - 75 + Math.sin(worldX * 0.005 + 2.2) * 20;
      ctx.lineTo(x, fgY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // WATER SOURCE 4: Crystal Clear Foreground Pond with Water Lilies & Lotus
    const pond1X = ((280 - camera.x * 0.45) % (w + 260)) - 30;
    if (pond1X > -90 && pond1X < w + 90) {
      const pondY = h - 45;
      // Pond body
      ctx.fillStyle = '#0369a1';
      ctx.beginPath();
      ctx.ellipse(pond1X, pondY, 48, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(pond1X, pondY, 42, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // Wavelet shimmer
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pond1X - 20 + Math.sin(time * 3) * 4, pondY - 3, 12, 1.5);
      ctx.fillRect(pond1X + 8 + Math.cos(time * 3) * 4, pondY + 2, 10, 1.5);

      // Water Lily Pads & Pink Lotus Flowers
      for (let lp = 0; lp < 3; lp++) {
        const lx = pond1X - 22 + lp * 20;
        const ly = pondY - 2 + (lp % 2) * 5;
        // Lily pad
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(lx, ly, 6, 0.4, Math.PI * 2);
        ctx.lineTo(lx, ly);
        ctx.closePath();
        ctx.fill();
        // Blooming pink lotus
        if (lp % 2 === 0) {
          ctx.fillStyle = '#f472b6';
          ctx.beginPath();
          ctx.arc(lx + 2, ly - 3, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.fillRect(lx + 1, ly - 4, 2, 2);
        }
      }
    }

    // WATER SOURCE 5: Bubbling Natural Rock Spring Fountain
    const springX = ((760 - camera.x * 0.45) % (w + 280)) - 30;
    if (springX > -60 && springX < w + 60) {
      const sy = h - 60;
      // Stone spring basin
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(springX, sy, 14, 0, Math.PI * 2);
      ctx.fill();
      // Glistening pool inside basin
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(springX, sy, 10, 0, Math.PI * 2);
      ctx.fill();
      // Bubbling upward water jet
      ctx.fillStyle = '#ffffff';
      const jetH = 8 + Math.sin(time * 8) * 3;
      ctx.fillRect(springX - 1.5, sy - jetH, 3, jetH);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(springX - 4, sy - jetH + 2, 8, 2);
    }

    // 7. ABUNDANT DENSE FLOWER CARPET (exact Bestiary Log Meadow Grass Flowers & Sunflowers!)
    const sanctuaryStride = 74;
    const firstSanc = Math.floor((camera.x * 0.45 - 50) / sanctuaryStride);
    const lastSanc = Math.ceil((camera.x * 0.45 + w + 50) / sanctuaryStride);
    for (let idx = firstSanc; idx <= lastSanc; idx++) {
      const worldX = idx * sanctuaryStride + 20;
      const fx = worldX - camera.x * 0.45;
      const hillY = h - 75 + Math.sin(worldX * 0.005 + 2.2) * 20;
      const isSunflower = ((idx % 3) + 3) % 3 === 0;
      ctx.save();
      ctx.translate(fx, hillY + 4);
      this.drawPlantSprite(
        ctx,
        isSunflower ? 'meadow_sunflower' : 'grass_wildflower',
        time + idx * 0.5,
        isSunflower ? 0.85 : 0.78,
        Math.abs(idx) % 3,
        false
      );
      ctx.restore();
    }

    // 8. BUTTERFLIES AND INSECTS! (Only appear when the boss is defeated and sanctuary peace is restored)
    if (isBossDefeated) {
      // A. 8 Animated Fluttering Butterflies across 4 real species morphs
      for (let b = 0; b < 8; b++) {
        const bx = (((b * 140 + time * 32) - camera.x * 0.3) % (w + 120)) - 40;
        const by = h - 115 + Math.sin(time * 3 + b * 1.7) * 26;
        ctx.save();
        ctx.translate(bx, by);
        this.drawButterflySprite(ctx, time + b * 0.65, 0.92, b % 4);
        ctx.restore();
      }

      // B. Iridescent Dragonflies across 3 species morphs hovering above waters
      for (let d = 0; d < 3; d++) {
        const dx = (((d * 320 + 150 + Math.sin(time * 4 + d) * 40) - camera.x * 0.35) % (w + 100)) - 30;
        const dy = h - 68 + Math.cos(time * 3.5 + d * 2) * 12;
        ctx.save();
        ctx.translate(dx, dy);
        this.drawDragonflySprite(ctx, time + d * 0.9, 0.92, d % 3);
        ctx.restore();
      }

      // C. Fuzzy Honeybees & Bumblebees across 3 morphs orbiting sunflowers
      for (let bee = 0; bee < 4; bee++) {
        const beex = (((bee * 240 + 80 + Math.sin(time * 6 + bee) * 18) - camera.x * 0.4) % (w + 100)) - 30;
        const beey = h - 90 + Math.cos(time * 5 + bee * 2) * 14;
        ctx.save();
        ctx.translate(beex, beey);
        this.drawHoneybeeSprite(ctx, time + bee * 0.7, 0.85, bee % 3);
        ctx.restore();
      }

      // D. Glossy Ladybugs across 3 natural beetle morphs on grass blades
      for (let lb = 0; lb < 4; lb++) {
        const lx = ((lb * 220 + 60 - camera.x * 0.45) % (w + 100)) - 20;
        const ly = h - 70 + ((lb * 11) % 15);
        ctx.save();
        ctx.translate(lx, ly);
        this.drawLadybugSprite(ctx, time + lb * 0.5, 0.78, lb % 3);
        ctx.restore();
      }
    }
  }

  // World 1, 2, 3: Sunny Meadows, Barn, and Grassy Trail
  private renderMeadowBackground(theme: LevelConfig['theme'], camera: Camera, time: number, levelId: number = 1, isBossDefeated: boolean = false, isCheering: boolean = isBossDefeated) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // 1. Radiant Sunny Blue Sky Gradient (cached)
    ctx.fillStyle = this.getCachedLinearGrad(
      `sky_meadow_${theme === 'fields' ? 'f' : 'm'}_${h}`,
      0, 0, 0, h,
      theme === 'fields'
        ? [[0, '#38bdf8'], [0.5, '#fde047'], [1, '#fed7aa']]
        : [[0, '#0284c7'], [0.35, '#38bdf8'], [0.68, '#7dd3fc'], [0.9, '#bae6fd'], [1, '#e0f2fe']]
    );
    ctx.fillRect(0, 0, w, h);

    // 2. Warm Radiant Sun
    const sunX = w * 0.82;
    const sunY = 75;
    ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 70 + Math.sin(time * 2) * 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // 3. Clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    const slowCloud = time * 7;
    for (let i = 0; i < 5; i++) {
      const cx = (((i * 320) + slowCloud - (camera.x * 0.05)) % (w + 260)) - 100;
      const cy = 25 + (i % 3) * 32;
      this.drawFluffyCloud(cx, cy, 75 + (i % 2) * 20);
    }

    // 4. Far Rolling Pastel Green Hills with sunlit golden crest rim
    ctx.fillStyle = this.getCachedLinearGrad(
      `hill_far_${h}`,
      0, h - 220, 0, h,
      [[0, '#86efac'], [0.55, '#4ade80'], [1, '#22c55e']]
    );
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 20) {
      const worldX = x + camera.x * 0.15;
      const hillY = h - 170 + Math.sin(worldX * 0.0028) * 35 + Math.cos(worldX * 0.006) * 16;
      ctx.lineTo(x, hillY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(254, 249, 195, 0.52)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // 5. Middle Meadow with Trees & Fences
    ctx.fillStyle = this.getCachedLinearGrad(
      `hill_mid_${h}`,
      0, h - 160, 0, h,
      [[0, '#4ade80'], [0.55, '#22c55e'], [1, '#15803d']]
    );
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 20) {
      const worldX = x + camera.x * 0.3;
      const hillY = h - 125 + Math.sin(worldX * 0.0042 + 1.2) * 30;
      ctx.lineTo(x, hillY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(217, 249, 157, 0.55)';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Sunlit drifting meadow pollen specks
    ctx.fillStyle = 'rgba(254, 249, 195, 0.6)';
    for (let p = 0; p < 8; p++) {
      const px = (((p * 190) + time * (12 + (p % 3) * 3) - camera.x * 0.14) % (w + 40) + (w + 40)) % (w + 40) - 20;
      const py = 95 + ((p * 41) % Math.max(80, h - 220)) + Math.sin(time * 2 + p) * 8;
      ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
    }

    // Meadow Oak Trees on Middle Meadow (exact Bestiary Log Coop Oak & Orchard Tree!)
    for (let i = 0; i < 8; i++) {
      const tx = (((i * 240) - (camera.x * 0.3)) % (w + 140)) - 40;
      const worldX = tx + camera.x * 0.3;
      const ty = h - 125 + Math.sin(worldX * 0.0042 + 1.2) * 30;
      ctx.save();
      ctx.translate(tx, ty + 8);
      this.drawPlantSprite(ctx, 'meadow_oak_tree', time + i * 0.6, 1.18, i % 3, false);
      ctx.restore();
    }

    // 6. Foreground Hill with Grass & Exact Bestiary Background Wildflowers & Sunflowers
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) {
      const worldX = x + camera.x * 0.45;
      const hillY = h - 85 + Math.sin(worldX * 0.0055 + 2.4) * 24;
      ctx.lineTo(x, hillY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Background Meadow Grass Wildflowers & Sunflowers (exact 1:1 match with Plants Bestiary!)
    const flowerStride = 82;
    const firstFlowerIdx = Math.floor((camera.x * 0.45 - 50) / flowerStride);
    const lastFlowerIdx = Math.ceil((camera.x * 0.45 + w + 50) / flowerStride);
    for (let idx = firstFlowerIdx; idx <= lastFlowerIdx; idx++) {
      const worldX = idx * flowerStride + 22;
      const fx = worldX - camera.x * 0.45;
      const fy = h - 85 + Math.sin(worldX * 0.0055 + 2.4) * 24;
      const isSunflower = ((idx % 4) + 4) % 4 === 0;
      ctx.save();
      ctx.translate(fx, fy + 4);
      this.drawPlantSprite(
        ctx,
        isSunflower ? 'meadow_sunflower' : 'grass_wildflower',
        time + idx * 0.7,
        isSunflower ? 0.85 : 0.76,
        Math.abs(idx) % 3,
        false
      );
      ctx.restore();
    }

    // --- Pasture Animals & Level 10 Wolf Chase ---
    // On The Roostria Planet (theme === 'roostria'), the background has ONLY trees and flowers — no sheep or animals!
    if (theme === 'roostria') {
      // Intentionally empty: peaceful trees & wildflowers only!
    } else if (levelId === 10 && !isBossDefeated) {
      // Level 10: Panicked sheep fleeing from ravenous wolves in the background!
      this.renderLevel10SheepWolfChase(w, h, camera, time);
    } else {
      // Autonomous wandering pasture sheep & baby lambs (naturally walking, grazing clover, and resting!)
      const computeSheepState = (
        t: number,
        seed: number,
        roamRange: number
      ): { dx: number; facing: 'left' | 'right'; activity: 'walk' | 'graze' | 'rest' } => {
        if (isCheering) {
          return { dx: 0, facing: seed % 2 === 0 ? 'right' : 'left', activity: 'graze' };
        }
        const period = 20.0;
        const phase = (t + seed * 4.9) % period;
        if (phase < 5.0) {
          // Naturally strolling right across the hillside
          const u = phase / 5.0;
          return { dx: -roamRange * 0.5 + roamRange * u, facing: 'right', activity: 'walk' };
        } else if (phase < 10.2) {
          // Grazing sweet meadow clover
          return { dx: roamRange * 0.5, facing: 'right', activity: 'graze' };
        } else if (phase < 13.5) {
          // Curled down resting in the grass
          return { dx: roamRange * 0.5, facing: 'right', activity: 'rest' };
        } else if (phase < 17.5) {
          // Strolling back left across the pasture
          const u = (phase - 13.5) / 4.0;
          return { dx: roamRange * 0.5 - roamRange * u, facing: 'left', activity: 'walk' };
        } else {
          // Grazing at the far end of the pasture
          return { dx: -roamRange * 0.5, facing: 'left', activity: 'graze' };
        }
      };

      const wrapX = (raw: number, span: number) => (((raw % span) + span) % span) - 70;

      // Midground Sheep 1: Suffolk Blackface + playful Midground Baby Lamb
      const s1State = computeSheepState(time, 0, 74);
      const s1ScreenX = wrapX(380 + s1State.dx - camera.x * 0.3, w + 260);
      if (s1ScreenX > -80 && s1ScreenX < w + 80) {
        const s1WorldX = s1ScreenX + camera.x * 0.3;
        const s1Y = h - 125 + Math.sin(s1WorldX * 0.0042 + 1.2) * 30 - 2;
        this.renderGrazingSheep(s1ScreenX, s1Y, time, {
          facing: s1State.facing,
          animOffset: 0.6,
          isCheering,
          variantIndex: 0,
          activity: s1State.activity,
        });

        // Midground Baby Lamb trotting behind Suffolk ewe
        const midLambX = s1ScreenX + (s1State.facing === 'right' ? -28 : 28);
        const midLambWorldX = midLambX + camera.x * 0.3;
        const midLambY = h - 125 + Math.sin(midLambWorldX * 0.0042 + 1.2) * 30 + 1;
        this.renderGrazingSheep(midLambX, midLambY, time + 0.3, {
          facing: s1State.facing,
          isLamb: true,
          animOffset: 2.1,
          isCheering,
          variantIndex: 0,
          activity: s1State.activity,
        });
      }

      // Midground Sheep 2: Merino Cream strolling & grazing along the ridge
      const s2State = computeSheepState(time, 1, 68);
      const s2ScreenX = wrapX(860 + s2State.dx - camera.x * 0.3, w + 280);
      if (s2ScreenX > -80 && s2ScreenX < w + 80) {
        const s2WorldX = s2ScreenX + camera.x * 0.3;
        const s2Y = h - 125 + Math.sin(s2WorldX * 0.0042 + 1.2) * 30 - 2;
        this.renderGrazingSheep(s2ScreenX, s2Y, time, {
          facing: s2State.facing,
          animOffset: 2.3,
          isCheering,
          variantIndex: 1,
          activity: s2State.activity,
        });
      }

      // Foreground Sheep 3: Mother Ewe (Jacob Spotted) + Baby Lamb following closely
      const s3State = computeSheepState(time, 2, 86);
      const s3ScreenX = wrapX(220 + s3State.dx - camera.x * 0.45, w + 320);
      if (s3ScreenX > -90 && s3ScreenX < w + 90) {
        const s3WorldX = s3ScreenX + camera.x * 0.45;
        const s3Y = h - 85 + Math.sin(s3WorldX * 0.0055 + 2.4) * 24 - 4;
        this.renderGrazingSheep(s3ScreenX, s3Y, time, {
          facing: s3State.facing,
          scale: 1.05,
          animOffset: 1.1,
          isCheering,
          variantIndex: 2,
          activity: s3State.activity,
        });

        // Cute Little Baby Lamb following its mother across the meadow!
        const lambGap = s3State.activity === 'walk'
          ? (s3State.facing === 'right' ? -34 : 34)
          : (s3State.facing === 'right' ? 36 : -36);
        const lambScreenX = s3ScreenX + lambGap;
        const lambWorldX = lambScreenX + camera.x * 0.45;
        const lambY = h - 85 + Math.sin(lambWorldX * 0.0055 + 2.4) * 24 + 1;
        this.renderGrazingSheep(lambScreenX, lambY, time, {
          facing: s3State.activity === 'walk' ? s3State.facing : (s3State.facing === 'right' ? 'left' : 'right'),
          isLamb: true,
          animOffset: 3.5,
          isCheering,
          variantIndex: 1,
          activity: s3State.activity,
        });
      }

      // Foreground Sheep 4: Herdwick Silver-Grey wandering across the field
      const s4State = computeSheepState(time, 3, 76);
      const s4ScreenX = wrapX(680 + s4State.dx - camera.x * 0.45, w + 300);
      if (s4ScreenX > -90 && s4ScreenX < w + 90) {
        const s4WorldX = s4ScreenX + camera.x * 0.45;
        const s4Y = h - 85 + Math.sin(s4WorldX * 0.0055 + 2.4) * 24 - 4;
        this.renderGrazingSheep(s4ScreenX, s4Y, time, {
          facing: s4State.facing,
          scale: 1.0,
          animOffset: 4.2,
          isCheering,
          variantIndex: 3,
          activity: s4State.activity,
        });
      }
    }

    // Swaying Grass Blades & Wildflowers (batched into 1 single stroke path + crisp pixel flowers!)
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x < w + 60; x += 22) {
      const worldX = x + camera.x * 0.45;
      const hillY = h - 85 + Math.sin(worldX * 0.0055 + 2.4) * 24;
      const sway = Math.sin(time * 4 + x) * 2.5;
      ctx.moveTo(x, hillY);
      ctx.lineTo(x + sway, hillY - 8);
    }
    ctx.stroke();

    for (let x = 0; x < w + 60; x += 44) {
      const worldX = x + camera.x * 0.45;
      const hillY = h - 85 + Math.sin(worldX * 0.0055 + 2.4) * 24;
      const sway = Math.sin(time * 4 + x) * 2.5;
      ctx.fillStyle = (x % 88 === 0) ? '#f43f5e' : (x % 66 === 0 ? '#facc15' : '#38bdf8');
      ctx.fillRect(Math.round(x + sway - 2), Math.round(hillY - 11), 5, 5);
    }

    // Floating Petals
    for (let i = 0; i < 12; i++) {
      const px = ((i * 125 + time * 45) % (w + 140)) - 60;
      const py = (i * 35 + Math.sin(time * 2.2 + i * 1.5) * 20) % (h - 70);
      ctx.fillStyle = i % 3 === 0 ? '#f472b6' : (i % 3 === 1 ? '#fde047' : '#93c5fd');
      ctx.fillRect(px, py, 4, 3);
    }
  }

  // Level 10: Scared Multi-Color Sheep Running from Wolves in the Background & Getting Eaten
  private renderLevel10SheepWolfChase(w: number, h: number, camera: Camera, time: number) {
    const ctx = this.ctx;
    const cyclePeriod = 8.0;
    const cycleTime = time % cyclePeriod;
    const cycleNum = Math.floor(time / cyclePeriod);
    const isCatching = cycleTime >= 4.8 && cycleTime <= 7.0;

    // Distinct heritage sheep breed color variations when chased/attacked!
    const sheepCoats = [
      { fleece: '#f8fafc', shadow: '#cbd5e1', face: '#334155', ear: '#1e293b', leg: '#1e293b', spot: null as string | null }, // Suffolk Snow-White & Blackface
      { fleece: '#fef3c7', shadow: '#e7d5a8', face: '#92400e', ear: '#78350f', leg: '#78350f', spot: null as string | null }, // Warm Merino Cream & Tan
      { fleece: '#faf5ef', shadow: '#d6ccc2', face: '#451a03', ear: '#292524', leg: '#292524', spot: '#5c2d16' },               // Jacob Spotted Ivory & Espresso
      { fleece: '#cbd5e1', shadow: '#94a3b8', face: '#1e293b', ear: '#0f172a', leg: '#0f172a', spot: null as string | null }, // Herdwick Silver-Grey
      { fleece: '#d6a472', shadow: '#a67346', face: '#4a210d', ear: '#3b1b0c', leg: '#3b1b0c', spot: '#f8fafc' },               // Caramel-Cinnamon Fleece
    ];

    // --- 1. Panicked Multi-Color Sheep Running for their Lives! ---
    for (let i = 0; i < 3; i++) {
      // Sheep 2 is the straggler caught and eaten during catch phase
      if (i === 2 && isCatching) continue;

      const coat = sheepCoats[(i + cycleNum) % sheepCoats.length];
      const speed = 175 + i * 15;
      const sx = (((cycleTime * speed + (2 - i) * 130 + 160) - (camera.x * 0.4)) % (w + 320)) - 80;
      if (sx < -90 || sx > w + 90) continue;
      const worldX = sx + camera.x * 0.4;
      const groundY = h - 90 + Math.sin(worldX * 0.005 + 2.0) * 22;
      const gallop = Math.abs(Math.sin(time * 18 + i * 2)) * 14;
      const sy = groundY - gallop;

      ctx.save();
      ctx.translate(sx, sy);

      const coatIdx = (i + cycleNum) % sheepCoats.length;
      const runPhase = time + i * 0.14;
      const runFrame = Math.floor((((runPhase % 0.48) + 0.48) % 0.48) / 0.04);
      const qRunTime = runFrame * 0.04;
      const legStride = Math.sin((runFrame / 12) * Math.PI * 2) * 12;
      this.drawCyclicOutlinedStamp(
        ctx,
        `chase_sheep_${coatIdx}`,
        runFrame,
        12,
        92,
        76,
        46,
        40,
        (octx) => {
          octx.save();
          // Running rightwards away from the wolves
          octx.scale(-1, 1); // Face right

          // Fluffy woolly body bouncing (with distinct breed fleece color!)
          octx.fillStyle = coat.fleece;
          octx.beginPath();
          octx.arc(0, 0, 14, 0, Math.PI * 2);
          octx.arc(-8, -4, 11, 0, Math.PI * 2);
          octx.arc(8, -3, 11, 0, Math.PI * 2);
          octx.arc(-4, 6, 10, 0, Math.PI * 2);
          octx.arc(6, 6, 10, 0, Math.PI * 2);
          octx.fill();

          // Spotted patches for spotted heritage breeds
          if (coat.spot) {
            octx.fillStyle = coat.spot;
            octx.beginPath();
            octx.arc(-5, -3, 5.5, 0, Math.PI * 2);
            octx.arc(6, 2, 4.8, 0, Math.PI * 2);
            octx.fill();
          }

          // Shadow under fleece
          octx.fillStyle = coat.shadow;
          octx.beginPath();
          octx.arc(-4, 7, 7, 0, Math.PI * 2);
          octx.arc(6, 7, 7, 0, Math.PI * 2);
          octx.fill();

          // Frantically galloping legs kicking up dirt
          octx.fillStyle = coat.leg;
          octx.fillRect(-12 - legStride, 10, 3.2, 10);
          octx.fillRect(-7 + legStride, 10, 3.2, 10);
          octx.fillRect(5 + legStride, 10, 3.2, 10);
          octx.fillRect(10 - legStride, 10, 3.2, 10);

          // Kicked up turf and grass clods
          octx.fillStyle = '#15803d';
          octx.fillRect(16 + Math.sin(qRunTime * 30) * 4, 18, 3, 2.5);
          octx.fillRect(20 + Math.cos(qRunTime * 25) * 5, 16, 2.5, 2.5);

          // Sheep Head (stretched forward in terror)
          octx.fillStyle = coat.face;
          octx.beginPath();
          octx.ellipse(-16, -6, 8, 6, -0.2, 0, Math.PI * 2);
          octx.fill();

          // Woolly cap on head
          octx.fillStyle = coat.fleece;
          octx.beginPath();
          octx.arc(-14, -12, 5.5, 0, Math.PI * 2);
          octx.fill();

          // Floppy ear pinned flat back in sheer terror
          octx.fillStyle = coat.ear;
          octx.beginPath();
          octx.ellipse(-8, -9, 6, 2.5, 0.4, 0, Math.PI * 2);
          octx.fill();

          // HUGE terrified eye looking backwards with pinpoint pupil!
          octx.fillStyle = '#ffffff';
          octx.beginPath();
          octx.arc(-14, -7, 3.8, 0, Math.PI * 2);
          octx.fill();
          octx.strokeStyle = '#09090b';
          octx.lineWidth = 0.9;
          octx.stroke();
          octx.fillStyle = '#000000';
          octx.beginPath();
          octx.arc(-12.8, -7, 1.3, 0, Math.PI * 2); // Looking back at wolf!
          octx.fill();

          // Wide screaming open mouth bleating!
          octx.fillStyle = '#0f172a';
          octx.fillRect(-22, -4, 4, 4);
          octx.fillStyle = '#f43f5e';
          octx.fillRect(-21, -2, 2.5, 2); // pink tongue

          octx.restore();
        },
        2.0
      );

      // Blue sweat droplets flying off forehead!
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(10, -18, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(5, -16, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Little floating "BAA!" speech bubble (right-side-up with bold black outline)
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-4, -30, 28, 12, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.font = '700 8px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('BAA!', 10, -21);

      ctx.restore();
    }

    // --- 2. Hungry Wolves in Fierce Pursuit! ---
    for (let wIdx = 0; wIdx < 2; wIdx++) {
      const wSpeed = 178 + wIdx * 12;
      const wx = (((cycleTime * wSpeed + wIdx * 90 + 30) - (camera.x * 0.4)) % (w + 320)) - 90;
      if (wx < -90 || wx > w + 90) continue;
      const worldX = wx + camera.x * 0.4;
      const groundY = h - 90 + Math.sin(worldX * 0.005 + 2.0) * 22;
      const gallop = Math.sin(time * 20 + wIdx) * 5;
      const wy = groundY - 6 + gallop;

      ctx.save();
      ctx.translate(wx, wy);

      // Exact same wolf model as the in-game combat wolf with natural coat morphs!
      this.drawWolfSprite(ctx, 36, 24, false, time * 2 + wIdx, 1.05, wIdx % 4);

      // Drool droplets
      ctx.fillStyle = 'rgba(56, 189, 248, 0.7)';
      ctx.fillRect(20, -2, 1.5, 3);

      ctx.restore();
    }

    // --- 3. Comic Catch & Eat Scene! (A sheep gets caught and eaten!) ---
    if (isCatching) {
      const caughtCoat = sheepCoats[(2 + cycleNum) % sheepCoats.length];
      const catchBaseX = (((cycleTime * 175 + 160) - (camera.x * 0.4)) % (w + 320)) - 80;
      const worldX = catchBaseX + camera.x * 0.4;
      const groundY = h - 90 + Math.sin(worldX * 0.005 + 2.0) * 22;

      ctx.save();
      ctx.translate(catchBaseX, groundY - 10);

      // Billowing Comic Dust & Wool Cloud + Flying Wool Tufts + Wolf Tail with bold black outline
      const puffPulse = Math.sin((cycleTime - 4.8) * 8) * 4;
      const cloudPuffs = [
        { x: -16, y: -8, r: 18 + puffPulse, c: 'rgba(255, 255, 255, 0.96)' },
        { x: 12, y: -12, r: 20 + puffPulse, c: 'rgba(241, 245, 249, 0.96)' },
        { x: 0, y: -20, r: 22 + puffPulse, c: 'rgba(226, 232, 240, 0.96)' },
        { x: -10, y: 4, r: 16, c: 'rgba(203, 213, 225, 0.94)' },
        { x: 14, y: 2, r: 15, c: 'rgba(255, 255, 255, 0.94)' }
      ];

      this.drawCartoonOutlined(
        ctx,
        132,
        128,
        66,
        80,
        (octx) => {
          cloudPuffs.forEach(p => {
            octx.fillStyle = p.c;
            octx.beginPath();
            octx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            octx.fill();
            octx.strokeStyle = '#94a3b8';
            octx.lineWidth = 1;
            octx.stroke();
          });

          // Flying tufts of matching colored wool around the cloud!
          for (let t = 0; t < 6; t++) {
            const woolX = Math.sin(cycleTime * 7 + t * 2) * 32;
            const woolY = -24 - Math.abs(Math.cos(cycleTime * 6 + t)) * 26;
            octx.fillStyle = t % 2 === 0 ? caughtCoat.fleece : (caughtCoat.spot || caughtCoat.shadow);
            octx.beginPath();
            octx.arc(woolX, woolY, 4, 0, Math.PI * 2);
            octx.arc(woolX + 3, woolY + 1, 3, 0, Math.PI * 2);
            octx.arc(woolX - 3, woolY + 1, 3, 0, Math.PI * 2);
            octx.fill();
          }

          // Wolf bushy tail with dark charcoal tip sticking out of the scuffle
          octx.save();
          octx.translate(-18, -4);
          octx.rotate(-0.5 + Math.sin(time * 25) * 0.2);
          octx.fillStyle = '#334155';
          octx.beginPath();
          octx.ellipse(-10, 0, 11, 5, 0, 0, Math.PI * 2);
          octx.fill();
          octx.fillStyle = '#1e293b';
          octx.beginPath();
          octx.ellipse(-16, 0, 6, 3, 0, 0, Math.PI * 2);
          octx.fill();
          octx.restore();
        },
        2.0
      );

      // Comic action stars
      for (let s = 0; s < 3; s++) {
        const starX = (s - 1) * 22;
        const starY = -34 + (s % 2) * 8;
        ctx.fillStyle = s % 2 === 0 ? '#facc15' : '#ef4444';
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('★', starX, starY);
      }

      // BOLD COMIC "CHOMP!!" SOUND BANNER
      ctx.save();
      const bannerRot = Math.sin(time * 12) * 0.1;
      ctx.rotate(bannerRot);
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-36, -56, 72, 22, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 10px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('CHOMP!!', 0, -40);
      ctx.restore();

      ctx.restore();
    }
  }

  /**
   * Animated Fluffy Sheep Feeding on Grass
   * Features cloud-like fleece lobes, wagging woolly tail, dark hooves,
   * drooping floppy ears, and grazing animation (head lowering down to chew grass,
   * grass blades dangling from mouth, chewing jaw, and lifting head happily).
   */
  public renderGrazingSheep(
    x: number,
    y: number,
    time: number,
    options?: {
      facing?: 'left' | 'right';
      scale?: number;
      isLamb?: boolean;
      animOffset?: number;
      isCheering?: boolean;
      variantIndex?: number;
      activity?: 'graze' | 'walk' | 'rest';
    }
  ) {
    const sc = options?.scale || (options?.isLamb ? 0.68 : 1.0);
    const padW = Math.ceil(104 * sc);
    const padH = Math.ceil(88 * sc);
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    const thickness = Math.max(1.35, Math.min(2.3, 1.55 * Math.sqrt(sc)));
    if (this.lastRenderTime > 0) {
      const sheepPhase = time + (options?.animOffset || 0);
      const frameIdx = Math.floor((((sheepPhase % 1.2) + 1.2) % 1.2) / 0.1);
      const qTime = frameIdx * 0.1;
      const vKey = Math.abs(options?.variantIndex ?? 0) % 4;
      const baseKey = `sheep_${options?.facing || 'left'}_${options?.isLamb ? 1 : 0}_${options?.isCheering ? 1 : 0}_${options?.activity || 'graze'}_${vKey}_${Math.round(sc * 6)}`;
      const breath = 1 + Math.sin(sheepPhase * 3.2) * 0.018;
      ctx.scale(1, breath);
      this.drawCyclicOutlinedStamp(
        ctx,
        baseKey,
        frameIdx,
        12,
        padW,
        padH,
        Math.ceil(padW / 2),
        Math.ceil(padH * 0.62),
        (octx) => {
          const prevCtx = this.ctx;
          this.ctx = octx;
          try {
            this._renderGrazingSheep(0, 0, qTime, options ? { ...options, animOffset: 0 } : undefined);
          } finally {
            this.ctx = prevCtx;
          }
        },
        thickness
      );
    } else {
      this.drawCartoonOutlined(
        ctx,
        padW,
        padH,
        Math.ceil(padW / 2),
        Math.ceil(padH * 0.62),
        () => this._renderGrazingSheep(0, 0, time, options),
        thickness
      );
    }
    ctx.restore();
  }

  private _renderGrazingSheep(
    x: number,
    y: number,
    time: number,
    options?: {
      facing?: 'left' | 'right';
      scale?: number;
      isLamb?: boolean;
      animOffset?: number;
      isCheering?: boolean;
      variantIndex?: number;
      activity?: 'graze' | 'walk' | 'rest';
    }
  ) {
    const ctx = this.ctx;
    const facing = options?.facing || 'left';
    const scale = options?.scale || (options?.isLamb ? 0.68 : 1.0);
    const offset = options?.animOffset || 0;
    const isLamb = !!options?.isLamb;
    const isCheering = !!options?.isCheering;
    const activity = isCheering ? 'graze' : (options?.activity || 'graze');
    const isWalking = activity === 'walk';
    const isResting = activity === 'rest';
    const morph = ((options?.variantIndex ?? 0) % 4 + 4) % 4;

    // 4 Real-World Sheep Breeds
    const breeds = [
      // 0: Suffolk Blackface (snowy wool, sleek dark charcoal face & legs)
      { wool: '#f8fafc', woolShadow: '#cbd5e1', woolStroke: '#e2e8f0', woolHi: '#ffffff', face: '#334155', muzzle: '#1e293b', leg: '#334155', legFar: '#1e293b', spot: null as string | null },
      // 1: Merino Cream (warm ivory fleece, soft biscuit-tan face)
      { wool: '#fefce8', woolShadow: '#e7dcc5', woolStroke: '#ece3ce', woolHi: '#fffef5', face: '#d6bfa9', muzzle: '#b89f87', leg: '#c7ae95', legFar: '#a88f77', spot: null as string | null },
      // 2: Jacob Spotted (ivory fleece with authentic espresso wool patches)
      { wool: '#fafaf9', woolShadow: '#d6d3d1', woolStroke: '#e7e5e4', woolHi: '#ffffff', face: '#44403c', muzzle: '#292524', leg: '#57534e', legFar: '#292524', spot: '#5c3a21' },
      // 3: Herdwick Silver-Grey (alpine silver fleece, pale forehead & slate face)
      { wool: '#d1d5db', woolShadow: '#9ca3af', woolStroke: '#b5bcc6', woolHi: '#f3f4f6', face: '#475569', muzzle: '#334155', leg: '#475569', legFar: '#334155', spot: null as string | null },
    ];
    const b = breeds[morph];

    // Grazing state cycle (5.5s cycle) - only active when activity === 'graze' and not cheering
    const cycle = (time + offset) % 5.5;
    const isFeedingDown = !isCheering && activity === 'graze' && cycle < 3.4;
    const chewSpeed = 14;
    const chew = isFeedingDown ? Math.sin(time * chewSpeed) * 1.5 : 0;

    let headDownProgress = 0;
    if (!isCheering && activity === 'graze') {
      if (cycle < 0.4) {
        headDownProgress = cycle / 0.4;
      } else if (cycle < 3.4) {
        headDownProgress = 1;
      } else if (cycle < 3.8) {
        headDownProgress = 1 - (cycle - 3.4) / 0.4;
      } else {
        headDownProgress = 0;
      }
    }

    const cheerHop = isCheering ? Math.abs(Math.sin(time * 7.5 + offset * 2.2)) * 8 : 0;
    const walkBob = isWalking ? Math.abs(Math.sin(time * (isLamb ? 9.5 : 7.0) + offset)) * (isLamb ? 2.4 : 1.5) : 0;
    const restDrop = isResting ? (isLamb ? 4.5 : 6.0) : 0;
    const restBreath = isResting ? Math.sin(time * 2.2 + offset) * 0.6 : 0;

    ctx.save();
    ctx.translate(x, y - cheerHop - walkBob + restDrop + restBreath);
    // Note: in local sprite space, the sheep's head faces +X (right), so flip when facing left!
    if (facing === 'left') {
      ctx.scale(-1, 1);
    }
    ctx.scale(scale, scale);

    // 1. Soft Ground Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, (isResting ? 5 : 8) + (cheerHop * 0.4), isLamb ? 16 : 24, isLamb ? 4.5 : 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Sculpted Rounded Legs with Cloven Hooves
    if (isResting) {
      ctx.fillStyle = b.legFar;
      ctx.beginPath();
      ctx.ellipse(-9, 6, 4.4, 2.3, 0.1, 0, Math.PI * 2);
      ctx.ellipse(10, 6, 4.6, 2.3, -0.1, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const legW = isLamb ? 3.2 : 4.0;
      const legH = isLamb ? 10.5 : 14.5;
      const footY = 8;
      const hoofColor = '#0f172a';
      const stride = isWalking ? Math.sin(time * (isLamb ? 9.5 : 7.0) + offset) * (isLamb ? 3.8 : 4.2) : 0;

      const drawSheepLeg = (lx: number, col: string, hOff: number) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(lx, footY - legH + hOff, legW, legH - hOff, 1.6);
        ctx.fill();
        ctx.fillStyle = hoofColor;
        ctx.beginPath();
        ctx.roundRect(lx - 0.5, footY - 2.8, legW + 1.1, 3.0, 1.2);
        ctx.fill();
      };
      drawSheepLeg(-14 - stride, b.legFar, 0);
      drawSheepLeg(8 + stride, b.legFar, 0);
      drawSheepLeg(-9 + stride, b.leg, 1);
      drawSheepLeg(13 - stride, b.leg, 1);
    }

    // 3. Plush Bouncing Cloud Tail
    const tailWag = Math.sin(time * (isCheering ? 14 : (isWalking ? 10 : (isResting ? 2 : 7))) + offset * 3) * (isCheering ? 0.45 : (isResting ? 0.08 : 0.25));
    ctx.save();
    ctx.translate(-19, -4);
    ctx.rotate(-0.35 + tailWag);
    ctx.fillStyle = b.woolShadow;
    ctx.beginPath();
    ctx.ellipse(0, 1, isLamb ? 3.8 : 5.4, isLamb ? 5.2 : 7.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.wool;
    ctx.beginPath();
    ctx.ellipse(0.4, -0.5, isLamb ? 3.4 : 4.8, isLamb ? 4.8 : 6.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Storybook Cloud-Puff Fluffy Fleece Body (Overlapping Sunlit Wool Puffs!)
    ctx.fillStyle = b.woolShadow;
    ctx.beginPath();
    ctx.ellipse(0, 2, isLamb ? 17.5 : 24.8, isLamb ? 12.2 : 17.0, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = b.wool;
    ctx.beginPath();
    ctx.ellipse(0, -1, isLamb ? 16.5 : 23.6, isLamb ? 11.8 : 16.0, 0, 0, Math.PI * 2);
    ctx.fill();

    const puffs = isLamb
      ? [
          { px: -11.5, py: -7, r: 6.8 },
          { px: -3, py: -10.5, r: 7.8 },
          { px: 5.5, py: -9.5, r: 7.2 },
          { px: 11.5, py: -4, r: 6.4 },
          { px: -12.5, py: 1.2, r: 6.4 },
          { px: 10.5, py: 3, r: 6.2 },
          { px: -5, py: 4.5, r: 6.8 },
          { px: 3.5, py: 4.5, r: 6.8 },
        ]
      : [
          { px: -16.5, py: -8, r: 9.4 },
          { px: -6, py: -13.5, r: 10.5 },
          { px: 6.2, py: -12.5, r: 10 },
          { px: 15.5, py: -6, r: 8.8 },
          { px: -17.5, py: 1.2, r: 8.8 },
          { px: 14.5, py: 3.2, r: 8.4 },
          { px: -7, py: 5.5, r: 8.8 },
          { px: 5.5, py: 5.5, r: 8.8 },
        ];

    puffs.forEach((p, idx) => {
      const isSpottedPuff = b.spot && (idx === 1 || idx === 4 || idx === 6);
      ctx.fillStyle = isSpottedPuff ? '#3e2716' : b.woolShadow;
      ctx.beginPath();
      ctx.arc(p.px, p.py + 1.1, p.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isSpottedPuff ? b.spot! : b.wool;
      ctx.beginPath();
      ctx.arc(p.px, p.py, p.r * 0.96, 0, Math.PI * 2);
      ctx.fill();

      if (!isSpottedPuff && p.py < 0) {
        ctx.fillStyle = b.woolHi;
        ctx.beginPath();
        ctx.arc(p.px - p.r * 0.18, p.py - p.r * 0.25, p.r * 0.52, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Soft central fleece glow & wool curl accent
    ctx.fillStyle = b.woolHi;
    ctx.beginPath();
    ctx.ellipse(-2, -5.5, isLamb ? 9.5 : 14, isLamb ? 5.2 : 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 5. Storybook Sheep Head with Fluffy Wool Bangs, Rosy Cheeks & Sparkling Eyes
    const headUpX = isLamb ? 15 : 21;
    const headUpY = isLamb ? (isResting ? -5 : -8) : (isResting ? -7 : -11);
    const headDownX = isLamb ? 18 : 25;
    const headDownY = isLamb ? 2 : 4;

    const walkNod = isWalking ? Math.sin(time * (isLamb ? 9.5 : 7.0) + offset) * 1.1 : 0;
    const headX = headUpX + (headDownX - headUpX) * headDownProgress;
    const headY = headUpY + (headDownY - headUpY) * headDownProgress + (isFeedingDown ? chew : walkNod);

    ctx.save();
    ctx.translate(headX, headY);

    const headAngle = isResting ? 0.14 : (headDownProgress * 0.45);
    ctx.rotate(headAngle);

    // Floppy cute ear behind crown
    const earWiggle = Math.sin(time * (isCheering ? 14 : (isResting ? 3 : 8)) + offset) * (isCheering ? 0.3 : (isResting ? 0.06 : 0.15));
    ctx.save();
    ctx.translate(-2.5, -2);
    ctx.rotate(0.35 + earWiggle);
    ctx.fillStyle = b.face;
    ctx.beginPath();
    ctx.ellipse(0, 0, isLamb ? 2.4 : 3.4, isLamb ? 5.4 : 7.6, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.ellipse(0, 0.3, isLamb ? 1.2 : 1.7, isLamb ? 3.2 : 4.8, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sleek rounded face/head
    ctx.fillStyle = b.face;
    ctx.beginPath();
    ctx.ellipse(3, 0.2, isLamb ? 5.8 : 8.4, isLamb ? 4.8 : 6.9, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Snout / muzzle + cute pink nose
    ctx.fillStyle = b.muzzle;
    ctx.beginPath();
    ctx.ellipse(7.2, 2.2, isLamb ? 3.4 : 4.8, isLamb ? 2.6 : 3.7, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.ellipse(10.0, 1.8, isLamb ? 1.2 : 1.6, isLamb ? 0.9 : 1.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft fluffy wool tuft bangs across top of forehead
    ctx.fillStyle = b.wool;
    ctx.beginPath();
    ctx.arc(0.5, -6.0, isLamb ? 4.6 : 6.2, 0, Math.PI * 2);
    ctx.arc(-3.2, -4.0, isLamb ? 3.8 : 5.2, 0, Math.PI * 2);
    ctx.arc(4.2, -5.2, isLamb ? 3.0 : 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.woolHi;
    ctx.beginPath();
    ctx.arc(0.2, -7.2, isLamb ? 2.6 : 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Soft rosy cheek blush
    ctx.fillStyle = 'rgba(244, 114, 182, 0.42)';
    ctx.beginPath();
    ctx.ellipse(2.0, 2.0, isLamb ? 1.4 : 2.0, isLamb ? 0.9 : 1.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive eyes & mouth
    if (isCheering) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(2.5, -1, isLamb ? 1.7 : 2.5, 0.2, Math.PI - 0.2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(6.8, 2.2, isLamb ? 1.8 : 2.5, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(6.8, 3.4, isLamb ? 0.9 : 1.3, 0, Math.PI);
      ctx.fill();
    } else {
      const isBlink = (time + offset) % 3.6 < 0.14;
      if (isBlink || isFeedingDown || isResting) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(2.5, -1, isLamb ? 1.5 : 2.2, 0.2, Math.PI - 0.2);
        ctx.stroke();
      } else {
        const er = isLamb ? 2.0 : 2.6;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(2.6, -1.0, er, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(3.2, -1.8, er * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(1.9, -0.3, er * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6. Green Grass Blades in mouth ONLY when grazing
    if (!isCheering && activity === 'graze' && (isFeedingDown || cycle < 4.2)) {
      const grassSway = Math.sin(time * chewSpeed) * 3;
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(8, 3);
      ctx.quadraticCurveTo(12 + grassSway, 7, 10 + grassSway, 12);
      ctx.moveTo(7, 3);
      ctx.quadraticCurveTo(14 - grassSway, 5, 13, 9);
      ctx.stroke();

      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(10 + grassSway, 12, 1.8, 0, Math.PI * 2);
      ctx.arc(13, 9, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore(); // restore head transform

    // 7. Grass tufts around feet when grazing or resting
    if (!isWalking) {
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(8, isResting ? 2 : 4, 3, 5);
      ctx.fillRect(12, isResting ? 3 : 5, 2.5, 4);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(10, isResting ? 0 : 2, 2, 6);
      ctx.fillRect(-12, isResting ? 3 : 5, 2, 4);
    }

    if (!isCheering && isFeedingDown && Math.sin(time * 10 + offset) > 0.6) {
      ctx.fillStyle = '#86efac';
      ctx.fillRect(headX + 4, headY + 6, 1.5, 1.5);
    }

    if (isCheering) {
      const symIdx = (Math.floor(offset * 2) + Math.floor(time * 2.2)) % 3;
      const symY = headY - 14 - Math.sin(time * 5 + offset) * 5;
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      if (symIdx === 0) {
        ctx.fillStyle = '#f43f5e';
        ctx.fillText('♥', headX, symY);
      } else if (symIdx === 1) {
        ctx.fillStyle = '#facc15';
        ctx.fillText('★', headX, symY);
      } else {
        ctx.fillStyle = '#38bdf8';
        ctx.fillText('♪', headX, symY);
      }
    }

    ctx.restore();
  }

  private drawFluffyCloud(x: number, y: number, width: number) {
    const ctx = this.ctx;
    const callerColor = ctx.fillStyle;
    const isStormTint = typeof callerColor === 'string' && !callerColor.startsWith('rgba(255') && callerColor !== '#ffffff' && callerColor !== '#f8fafc' && callerColor !== '#e2e8f0' && callerColor !== '#bae6fd';
    ctx.save();
    // Crisp black cartoon cloud silhouette outline behind every cloud layer
    ctx.fillStyle = '#09090b';
    ctx.fillRect(x + 2, y + 14, width - 4, 18);
    ctx.fillRect(x - 2, y + 8, width + 4, 20);
    ctx.fillRect(x + 8, y, width - 16, 28);
    ctx.fillRect(x + 20, y - 8, width - 40, 34);
    ctx.fillRect(x + width * 0.35 - 2, y - 12, width * 0.3 + 4, 18);

    ctx.fillStyle = isStormTint ? callerColor : 'rgba(226, 232, 240, 0.92)';
    ctx.fillRect(x + 4, y + 16, width - 8, 14);

    ctx.fillStyle = isStormTint ? callerColor : '#ffffff';
    ctx.fillRect(x, y + 10, width, 16);
    ctx.fillRect(x + 10, y + 2, width - 20, 24);
    ctx.fillRect(x + 22, y - 6, width - 44, 30);
    ctx.fillRect(x + width * 0.35, y - 10, width * 0.3, 14);
    ctx.restore();
  }

  // --- Starting Coop: ONLY on Level 1, Firmly Sits on the Ground Platform (No Floating!) ---

  public renderStartingCoop(
    spawnPoint: { x: number; y: number }, 
    camera: Camera, 
    time: number, 
    platforms?: Platform[],
    player?: PlayerState
  ) {
    const ctx = this.ctx;
    const coopW = 44;
    const coopH = 42;

    // Pin the bottom of the coop exactly on top of the ground platform surface (never floating!)
    let groundY = 480;
    if (platforms && platforms.length > 0) {
      const matching = platforms.filter(p => p.x - 24 <= spawnPoint.x && p.x + p.width + 24 >= spawnPoint.x);
      if (matching.length > 0) {
        matching.sort((a, b) => Math.abs(a.y - spawnPoint.y) - Math.abs(b.y - spawnPoint.y));
        groundY = matching[0].y;
      }
    }

    const coopWorldX = spawnPoint.x - 14;
    const coopWorldY = groundY - coopH;
    const sx = coopWorldX - camera.x;
    const sy = coopWorldY - camera.y;

    if (sx < -80 || sx > this.canvas.width + 80) return;

    // Subtle home-base proximity shake when the chicken is nearby
    let proximity = 0;
    let shakeIntensity = 0;
    if (player) {
      const pCenterX = player.x + player.width / 2;
      const pCenterY = player.y + player.height / 2;
      const coopCenterX = coopWorldX + coopW / 2;
      const coopCenterY = coopWorldY + coopH / 2;
      const dist = Math.hypot(pCenterX - coopCenterX, pCenterY - coopCenterY);
      const nearbyRadius = 115;
      if (dist < nearbyRadius) {
        const t = 1 - dist / nearbyRadius;
        proximity = t * t * (3 - 2 * t); // smoothstep falloff
        // Periodic gentle cozy rustle pulse + instant reactive wiggle when moving/hopping nearby
        const cycle = (time * 0.8) % 1.0;
        const rustlePulse = cycle < 0.42 ? Math.sin((cycle / 0.42) * Math.PI) : 0;
        const moveBoost = Math.min(1, Math.hypot(player.vx, player.vy) / 220) * 0.72;
        shakeIntensity = proximity * Math.max(rustlePulse, moveBoost);
      }
    }

    ctx.save();

    // Solid ground shadow right under base (stays planted while the coop wiggles)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(
      sx + coopW / 2,
      sy + coopH + 1,
      coopW / 2 + 6 + shakeIntensity * 1.4,
      4,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Apply subtle shake/tilt pivoted at the bottom-center foundation of the coop
    const pivotX = sx + coopW / 2;
    const pivotY = sy + coopH;
    if (shakeIntensity > 0.01) {
      const shakeX = Math.sin(time * 34) * 1.45 * shakeIntensity;
      const shakeAngle = Math.sin(time * 28) * 0.042 * shakeIntensity;
      const bounce = Math.abs(Math.sin(time * 28)) * shakeIntensity;
      ctx.translate(pivotX + shakeX, pivotY);
      ctx.rotate(shakeAngle);
      ctx.scale(1 - bounce * 0.018, 1 + bounce * 0.028);
      ctx.translate(-pivotX, -pivotY);
    }

    // Wooden wall structure with crisp black cartoon outline
    ctx.fillStyle = '#92400e';
    ctx.fillRect(sx, sy + 14, coopW, coopH - 14);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(sx, sy + 14, coopW, coopH - 14);

    // Vertical timber plank lines & highlights
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.5;
    for (let px = sx + 7; px < sx + coopW; px += 7) {
      ctx.beginPath();
      ctx.moveTo(px, sy + 14);
      ctx.lineTo(px, sy + coopH);
      ctx.stroke();
    }
    ctx.fillStyle = '#b45309';
    ctx.fillRect(sx + 1, sy + 15, coopW - 2, 2);

    // Cozy arched doorway where the chick emerges
    const doorW = 20;
    const doorH = 22;
    const doorX = sx + (coopW - doorW) / 2;
    const doorY = sy + coopH - doorH;

    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(doorX + doorW / 2, doorY + 7, doorW / 2, Math.PI, 0);
    ctx.lineTo(doorX + doorW, doorY + doorH);
    ctx.lineTo(doorX, doorY + doorH);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Warm cozy home glow inside the doorway when the chicken is nearby
    if (proximity > 0.02) {
      const glowAlpha = (0.14 + 0.12 * Math.sin(time * 5)) * proximity;
      ctx.fillStyle = `rgba(254, 240, 138, ${glowAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(doorX + doorW / 2, doorY + 7, doorW / 2 - 1, Math.PI, 0);
      ctx.lineTo(doorX + doorW - 1, doorY + doorH - 2);
      ctx.lineTo(doorX + 1, doorY + doorH - 2);
      ctx.closePath();
      ctx.fill();
    }

    // Golden straw / hay bedding spilling onto the ground
    ctx.fillStyle = '#fde047';
    ctx.fillRect(doorX + 2, doorY + doorH - 4, doorW - 4, 4);
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(doorX + 4, doorY + doorH - 2, 4, 2);
    ctx.fillRect(doorX + doorW - 7, doorY + doorH - 3, 5, 2);

    // Wooden perch bar across door
    ctx.fillStyle = '#d97706';
    ctx.fillRect(doorX - 2, doorY + doorH - 2, doorW + 4, 3);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(doorX - 2, doorY + doorH - 2, doorW + 4, 3);

    // Red pitched shingle roof with crisp black cartoon outline
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.moveTo(sx + coopW / 2, sy);
    ctx.lineTo(sx + coopW + 7, sy + 15);
    ctx.lineTo(sx - 7, sy + 15);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Roof eaves & ridge cap
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(sx + coopW / 2 - 4, sy - 2, 8, 4);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(sx + coopW / 2 - 4, sy - 2, 8, 4);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(sx - 7, sy + 13, coopW + 14, 3);
    ctx.strokeRect(sx - 7, sy + 13, coopW + 14, 3);

    // Cute painted wooden sign: "COOP"
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(sx + coopW / 2 - 12, sy + 15, 24, 8);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx + coopW / 2 - 12, sy + 15, 24, 8);

    ctx.fillStyle = '#92400e';
    ctx.font = '700 6px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('COOP', sx + coopW / 2, sy + 21);

    // Little golden egg finial on roof peak
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(sx + coopW / 2, sy + 7, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();

    // Subtle floating straw/feather motes rustling off the coop when shaking nearby
    if (shakeIntensity > 0.25) {
      ctx.save();
      for (let i = 0; i < 2; i++) {
        const phase = (time * 1.4 + i * 0.52) % 1;
        const moteX = sx + (i === 0 ? 4 : coopW - 4) + Math.sin(time * 6 + i * 2.5) * 4;
        const moteY = sy + 16 - phase * 14;
        const alpha = (1 - phase) * shakeIntensity * 0.75;
        ctx.fillStyle = i === 0
          ? `rgba(253, 224, 71, ${alpha.toFixed(3)})`
          : `rgba(254, 249, 195, ${alpha.toFixed(3)})`;
        ctx.fillRect(moteX, moteY, 3, 2);
      }
      ctx.restore();
    }
  }

  // --- Silkie Sam Outside The Shop (Level 1 Exterior Stand & Upgraded Dialogue) ---
  public renderSilkieSamOutsideShop(
    player: PlayerState,
    camera: Camera,
    time: number,
    _hasCompletedGame: boolean = false,
    _hasRewardSkin: boolean = false,
    isShopClosed: boolean = false,
    _hasVisitedShop: boolean = false,
    level1SpeechText: string | null = null
  ) {
    const ctx = this.ctx;
    const standX = 380;
    const groundY = 480;
    const sx = standX - camera.x;
    const sy = groundY - camera.y;

    if (sx < -200 || sx > this.canvas.width + 200) return;

    ctx.save();

    // 1. Wooden Market Stand Foundation & Posts
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(sx + 36, sy + 1, 46, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wooden timber counter base with crisp black cartoon outline
    const counterW = 68;
    const counterH = 28;
    ctx.fillStyle = '#78350f';
    ctx.fillRect(sx, sy - counterH, counterW, counterH);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(sx + 2, sy - counterH + 2, counterW - 4, counterH - 4);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(sx, sy - counterH, counterW, counterH);

    // Vertical plank lines
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.5;
    for (let px = sx + 14; px < sx + counterW; px += 14) {
      ctx.beginPath();
      ctx.moveTo(px, sy - counterH);
      ctx.lineTo(px, sy);
      ctx.stroke();
    }

    // Polished Counter Tabletop Slab
    ctx.fillStyle = '#b45309';
    ctx.fillRect(sx - 4, sy - counterH - 4, counterW + 8, 5);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(sx - 4, sy - counterH - 4, counterW + 8, 2);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(sx - 4, sy - counterH - 4, counterW + 8, 5);

    // Market Stall Timber Canopy Posts
    ctx.fillStyle = '#543009';
    ctx.fillRect(sx + 2, sy - counterH - 46, 4, 46);
    ctx.fillRect(sx + counterW - 6, sy - counterH - 46, 4, 46);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(sx + 2, sy - counterH - 46, 4, 46);
    ctx.strokeRect(sx + counterW - 6, sy - counterH - 46, 4, 46);

    // Awning Canopy with Scalloped Red & Gold Fabric Stripes
    const awningY = sy - counterH - 52;
    const awningW = counterW + 16;
    const awningStartX = sx - 8;

    for (let s = 0; s < 7; s++) {
      const sw = awningW / 7;
      const stripeX = awningStartX + s * sw;
      ctx.fillStyle = s % 2 === 0 ? '#b91c1c' : '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(stripeX, awningY - 4);
      ctx.lineTo(stripeX + sw, awningY - 4);
      ctx.lineTo(stripeX + sw + 2, awningY + 12);
      ctx.lineTo(stripeX - 2, awningY + 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Scalloped fringe
      ctx.beginPath();
      ctx.arc(stripeX + sw / 2, awningY + 12, sw / 2, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
    }

    // Wooden Hanging Sign: "UPGRADES"
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(sx + 10, awningY - 14, counterW - 20, 10);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(sx + 10, awningY - 14, counterW - 20, 10);
    ctx.fillStyle = '#78350f';
    ctx.font = '700 6.5px "Silkscreen", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('UPGRADES', sx + counterW / 2, awningY - 6);

    // Display Items on Counter with crisp black cartoon outlines
    // 1. Glowing Heart Jar
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.fillRect(sx + 8, sy - counterH - 12, 8, 8);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(sx + 8, sy - counterH - 12, 8, 8);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(sx + 10, sy - counterH - 10, 4, 4);

    // 2. Mini Steel Sword on Display Stand
    ctx.fillStyle = '#09090b';
    ctx.fillRect(sx + 25, sy - counterH - 13, 4, 11);
    ctx.fillRect(sx + 23, sy - counterH - 8, 8, 4);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(sx + 26, sy - counterH - 12, 2, 8);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(sx + 24, sy - counterH - 7, 6, 2);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(sx + 26, sy - counterH - 4, 2, 2);

    // 3. Mini Shield
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(sx + 44, sy - counterH - 11);
    ctx.lineTo(sx + 52, sy - counterH - 11);
    ctx.lineTo(sx + 52, sy - counterH - 5);
    ctx.lineTo(sx + 48, sy - counterH - 2);
    ctx.lineTo(sx + 44, sy - counterH - 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Hanging Brass Lantern swaying in gentle breeze
    const lanternSway = Math.sin(time * 3) * 3;
    const lX = sx + counterW + 4;
    const lY = awningY + 6;
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sx + counterW - 4, awningY);
    ctx.lineTo(lX + lanternSway, lY);
    ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(lX - 3 + lanternSway, lY, 6, 8);
    ctx.strokeRect(lX - 3 + lanternSway, lY, 6, 8);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(lX - 1.5 + lanternSway, lY + 1.5, 3, 5);

    // 2. Silkie Sam Character Model Standing Outside
    const samX = sx + counterW + 22;
    const samY = sy - 20;

    // Check speaking state from Level 1 Sam dialogue progression
    const pCenter = player.x + player.width / 2;
    const distToPlayer = Math.abs(pCenter - (standX + counterW / 2));
    const isSpeaking = level1SpeechText !== null && distToPlayer < 320;

    ctx.save();
    ctx.translate(samX, samY);

    // Gentle breathing / talking bounce
    const samBob = isSpeaking ? Math.sin(time * 12) * 1.5 : Math.sin(time * 3) * 0.8;
    ctx.translate(0, samBob);

    // Silkie shadow under feet
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 20, 14, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    this.drawCartoonOutlined(ctx, 84, 76, 42, 42, (ctx) => {
    // Fluffy cloud plumage tail
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(-14, 2, 8, 0, Math.PI * 2);
    ctx.arc(-18, -2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-13, 1, 7, 0, Math.PI * 2);
    ctx.arc(-17, -3, 6, 0, Math.PI * 2);
    ctx.fill();

    // Body: Snowy white cloud puffs
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.ellipse(0, 5, 14, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(-1, 3, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    [
      [-8, 0, 6.5], [6, 1, 6.5], [-4, 7, 6], [4, 7, 6]
    ].forEach(([px, py, pr]) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    });

    // Dark Slate Face (Melanistic skin - authentic Silkie trait)
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(8, -5, 7, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Signature Turquoise / Sky-Blue Earglobe (layered glossy sheen)
    ctx.fillStyle = '#0891b2';
    ctx.beginPath();
    ctx.ellipse(4, -4, 3.3, 4.1, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.ellipse(3.9, -4.3, 2.3, 3, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cffafe';
    ctx.fillRect(3.2, -5.4, 1.4, 1.6);

    // Textured Walnut / Mulberry Comb
    ctx.fillStyle = '#4a044e';
    ctx.beginPath();
    ctx.ellipse(9, -11, 3.7, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#701a75';
    ctx.fillRect(7.4, -12, 1.5, 1.2);
    ctx.fillRect(9.8, -11.6, 1.4, 1.2);

    // Fluffy Pom-Pom Crest (6 cloud puffs + fine hair-like silk filaments)
    const crestBob = isSpeaking ? Math.sin(time * 16) * 1.2 : 0;
    const crestPuffs = [
      [5, -15 + crestBob, 6], [10, -14 + crestBob, 5.5], [1, -13 + crestBob, 5.5],
      [7, -19 + crestBob, 5], [4, -16 + crestBob, 5.5], [10, -17 + crestBob, 4.5]
    ];
    crestPuffs.forEach(([cpx, cpy, cpr]) => {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(cpx, cpy, cpr + 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cpx, cpy, cpr, 0, Math.PI * 2);
      ctx.fill();
    });
    // Fine hair-like Silkie crest wisps
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(4, -22 + crestBob); ctx.lineTo(2, -25.5 + crestBob);
    ctx.moveTo(8, -23 + crestBob); ctx.lineTo(9.5, -26 + crestBob);
    ctx.moveTo(12, -19 + crestBob); ctx.lineTo(15, -21 + crestBob);
    ctx.stroke();

    // Sparkling anime eye with dual catchlights
    const isBlinking = Math.sin(time * 8) > 0.9;
    if (!isBlinking) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(9.5, -6.5, 3.2, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(10, -6.5, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(9.5, -7.5, 1, 1);
      ctx.fillRect(10.5, -6, 0.6, 0.6);
    } else {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(9.5, -6.5, 2.2, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }

    // Animated talking beak chattering
    const mouthFlap = isSpeaking ? Math.abs(Math.sin(time * 20)) * 2 : 0;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(13, -6);
    ctx.lineTo(20, -4 - mouthFlap * 0.3);
    ctx.lineTo(13, -3);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(13, -3 + mouthFlap * 0.5);
    ctx.lineTo(18, -2 + mouthFlap * 0.8);
    ctx.lineTo(13, -1 + mouthFlap);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.fillRect(13, -5, 3.5, 1);

    // Merchant Red Bowtie & Golden Coin Pin
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(2, 3);
    ctx.lineTo(6, 1);
    ctx.lineTo(2, -1);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, 3);
    ctx.lineTo(6, 1);
    ctx.lineTo(10, -1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(5, 0, 2.5, 2.5);

    // Authentic feathered Silkie ankles/shanks & 5-toed melanistic slate claws
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.ellipse(0.5, 15, 3.4, 3.6, 0.1, 0, Math.PI * 2);
    ctx.ellipse(6.5, 15, 3.4, 3.6, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0.5, 14.5, 2.5, 2.8, 0.1, 0, Math.PI * 2);
    ctx.ellipse(6.5, 14.5, 2.5, 2.8, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-1.5, 17.5, 4.5, 2.4);
    ctx.fillRect(4.5, 17.5, 4.5, 2.4);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-2.5, 18.8, 1.5, 1.2);
    ctx.fillRect(2.5, 18.8, 1.5, 1.2);
    ctx.fillRect(8.5, 18.8, 1.5, 1.2);
    }, 1.7);

    ctx.restore(); // restore Sam

    // 3. UPGRADED RETRO ARCADE DIALOGUE BUBBLE (Only shown during first Level 1 joke sequence, silent on revisits!)
    if (level1SpeechText !== null) {
      const fullDialogue = level1SpeechText;
      const nowSec = Date.now() / 1000;
      const cursor = Math.floor(Date.now() / 250) % 2 === 0 ? '▮' : '';
      const bubbleW = Math.max(180, Math.min(410, this.canvas.width - 24));
      const maxTextW = Math.max(84, bubbleW - 88);

      ctx.save();
      ctx.font = '700 9.5px "Silkscreen", monospace';
      const wrappedLines = this.wrapDialogueText(ctx, `“${fullDialogue}${cursor}”`, maxTextW, 2);
      const lineHeight = 14;
      const bubbleH = Math.max(90, 48 + wrappedLines.length * lineHeight + 22);
      const bx = Math.max(12, Math.min(this.canvas.width - bubbleW - 12, samX - bubbleW * 0.45));
      const by = Math.max(58, sy - counterH - 70 - bubbleH);

      const tailX = Math.max(bx + 28, Math.min(bx + bubbleW - 28, samX));
      this.drawDeluxeSpeechBubbleFrame(ctx, bx, by, bubbleW, bubbleH, 'sam', {
        side: 'bottom',
        pos: tailX,
      });

      const pSize = 54;
      const px = bx + 11;
      const py = by + Math.round((bubbleH - pSize) / 2);
      this.drawSilkieSamPortrait(ctx, px, py, pSize, true, nowSec);

      const textX = bx + 74;
      const nameplate = 'SILKIE SAM • COOP MERCHANT';
      ctx.font = '700 8px "Silkscreen", monospace';
      const plaqueW = Math.max(40, Math.min(bubbleW - 86, ctx.measureText(nameplate).width + 14));
      const plaqueY = by + 10;

      ctx.fillStyle = '#0c4a6e';
      ctx.beginPath();
      ctx.roundRect(textX - 2, plaqueY, plaqueW, 15, 4);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#e0f2fe';
      ctx.fillText(nameplate, textX + 5, plaqueY + 11);

      ctx.font = '700 9.5px "Silkscreen", monospace';
      wrappedLines.forEach((line, idx) => {
        const ly = by + 40 + idx * lineHeight;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.fillText(line, textX + 1, ly + 1);
        ctx.fillStyle = '#fef08a';
        ctx.fillText(line, textX, ly);
      });

      ctx.font = '700 7.5px "Silkscreen", monospace';
      ctx.fillStyle = isShopClosed ? '#fda4af' : '#4ade80';
      const actionHint = isShopClosed
        ? '[ SHOP CLOSED (2H) - CHECK SETTINGS ]'
        : '[ PRESS E OR OPEN SHOP IN MENU ]';
      ctx.fillText(actionHint, textX, by + bubbleH - 11);

      ctx.restore();
    }

    ctx.restore();
  }

  private drawDeluxeSpeechBubbleFrame(
    ctx: CanvasRenderingContext2D,
    bx: number,
    by: number,
    bw: number,
    bh: number,
    theme: 'sam' | 'boss' | 'farmer',
    tail?: { side: 'bottom' | 'left' | 'right'; pos: number }
  ) {
    bw = Math.max(60, bw);
    bh = Math.max(40, bh);
    const r = 10;
    const palettes = {
      sam: {
        top: '#0f172a',
        mid: '#1e1b4b',
        bot: '#090d16',
        border: '#facc15',
        innerBorder: 'rgba(56, 189, 248, 0.55)',
        rivet: '#facc15',
        rivetCore: '#ffffff',
        tailFill: '#1e1b4b',
        sheen: 'rgba(255, 255, 255, 0.08)',
      },
      boss: {
        top: '#180814',
        mid: '#2b0910',
        bot: '#0b0509',
        border: '#facc15',
        innerBorder: 'rgba(239, 68, 68, 0.65)',
        rivet: '#fde047',
        rivetCore: '#ef4444',
        tailFill: '#220911',
        sheen: 'rgba(254, 240, 138, 0.09)',
      },
      farmer: {
        top: '#3b1e0a',
        mid: '#291508',
        bot: '#1a0d05',
        border: '#f59e0b',
        innerBorder: 'rgba(253, 224, 71, 0.5)',
        rivet: '#fbbf24',
        rivetCore: '#fef3c7',
        tailFill: '#291508',
        sheen: 'rgba(254, 243, 199, 0.08)',
      },
    };
    const pal = palettes[theme];

    ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
    ctx.beginPath();
    ctx.roundRect(bx + 4, by + 5, bw, bh, r);
    ctx.fill();

    const bgGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
    bgGrad.addColorStop(0, pal.top);
    bgGrad.addColorStop(0.55, pal.mid);
    bgGrad.addColorStop(1, pal.bot);
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, r);
    ctx.fill();

    ctx.fillStyle = pal.sheen;
    ctx.beginPath();
    ctx.roundRect(bx + 3, by + 3, bw - 6, Math.max(12, bh * 0.28), [r - 2, r - 2, 4, 4]);
    ctx.fill();

    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, r);
    ctx.stroke();

    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(bx + 1.5, by + 1.5, bw - 3, bh - 3, r - 1);
    ctx.stroke();

    ctx.strokeStyle = pal.innerBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx + 4.5, by + 4.5, bw - 9, bh - 9, r - 3);
    ctx.stroke();

    const studs = [
      [bx + 6, by + 6],
      [bx + bw - 6, by + 6],
      [bx + 6, by + bh - 6],
      [bx + bw - 6, by + bh - 6],
    ];
    studs.forEach(([sx, sy]) => {
      ctx.fillStyle = pal.rivet;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 3);
      ctx.lineTo(sx + 3, sy);
      ctx.lineTo(sx, sy + 3);
      ctx.lineTo(sx - 3, sy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.rivetCore;
      ctx.fillRect(sx - 1, sy - 1, 2, 2);
    });

    if (tail) {
      ctx.save();
      if (tail.side === 'bottom') {
        const tx = Math.max(bx + 22, Math.min(bx + bw - 22, tail.pos));
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.moveTo(tx - 11, by + bh - 1);
        ctx.lineTo(tx, by + bh + 15);
        ctx.lineTo(tx + 11, by + bh - 1);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = pal.tailFill;
        ctx.beginPath();
        ctx.moveTo(tx - 8.5, by + bh - 3);
        ctx.lineTo(tx, by + bh + 11);
        ctx.lineTo(tx + 8.5, by + bh - 3);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = pal.border;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tx - 9, by + bh - 1);
        ctx.lineTo(tx, by + bh + 12);
        ctx.lineTo(tx + 9, by + bh - 1);
        ctx.stroke();
      } else if (tail.side === 'left') {
        const ty = Math.max(by + 22, Math.min(by + bh - 22, tail.pos));
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.moveTo(bx + 1, ty - 11);
        ctx.lineTo(bx - 16, ty);
        ctx.lineTo(bx + 1, ty + 11);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = pal.tailFill;
        ctx.beginPath();
        ctx.moveTo(bx + 3, ty - 8.5);
        ctx.lineTo(bx - 12, ty);
        ctx.lineTo(bx + 3, ty + 8.5);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = pal.border;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx + 1, ty - 9);
        ctx.lineTo(bx - 13, ty);
        ctx.lineTo(bx + 1, ty + 9);
        ctx.stroke();
      } else if (tail.side === 'right') {
        const ty = Math.max(by + 22, Math.min(by + bh - 22, tail.pos));
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.moveTo(bx + bw - 1, ty - 11);
        ctx.lineTo(bx + bw + 16, ty);
        ctx.lineTo(bx + bw - 1, ty + 11);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = pal.tailFill;
        ctx.beginPath();
        ctx.moveTo(bx + bw - 3, ty - 8.5);
        ctx.lineTo(bx + bw + 12, ty);
        ctx.lineTo(bx + bw - 3, ty + 8.5);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = pal.border;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx + bw - 1, ty - 9);
        ctx.lineTo(bx + bw + 13, ty);
        ctx.lineTo(bx + bw - 1, ty + 9);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawSilkieSamPortrait(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    pSize: number,
    isSpeaking: boolean,
    nowSec: number
  ) {
    ctx.save();
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.roundRect(px - 2, py - 2, pSize + 4, pSize + 4, 8);
    ctx.fill();

    const bgGrad = ctx.createRadialGradient(
      px + pSize * 0.5,
      py + pSize * 0.45,
      3,
      px + pSize * 0.5,
      py + pSize * 0.5,
      pSize * 0.68
    );
    bgGrad.addColorStop(0, '#fde68a');
    bgGrad.addColorStop(0.55, '#d97706');
    bgGrad.addColorStop(1, '#31102f');
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.roundRect(px, py, pSize, pSize, 7);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(px + 1.5, py + 1.5, pSize - 3, pSize - 3, 6);
    ctx.clip();

    const s = pSize / 56;
    const cx = px + pSize * 0.48;
    const cy = py + pSize * 0.54;
    ctx.translate(cx, cy);
    ctx.scale(s, s);

    ctx.fillStyle = 'rgba(254, 249, 195, 0.28)';
    ctx.beginPath();
    ctx.arc(0, -2, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(0, 14, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(-2, 12, 15.5, 0, Math.PI * 2);
    ctx.fill();
    [[-10, 12, 7.5], [10, 12, 7.5], [0, 16, 8]].forEach(([fx, fy, fr]) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(2, -1, 11.5, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(2, -1.5, 10.2, 8.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0891b2';
    ctx.beginPath();
    ctx.ellipse(-5.5, 1.5, 3.8, 5, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.ellipse(-5.8, 1.1, 2.7, 3.7, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cffafe';
    ctx.beginPath();
    ctx.arc(-6.4, -0.3, 1.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#581c87';
    ctx.beginPath();
    ctx.ellipse(2, -9.5, 5.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    const bob = isSpeaking ? Math.sin(nowSec * 14) * 1.1 : Math.sin(nowSec * 3) * 0.4;
    const puffs = [
      [-9, -10 + bob, 6.8],
      [9, -10 + bob, 6.8],
      [-5, -15 + bob, 7.2],
      [5, -15 + bob, 7.2],
      [0, -18 + bob, 6.5],
      [0, -11 + bob, 7.6],
    ];
    puffs.forEach(([fx, fy, fr]) => {
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(fx, fy + 0.8, fr + 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();
    });

    const isBlinking = isSpeaking ? Math.sin(nowSec * 11) > 0.88 : Math.sin(nowSec * 2.1) > 0.96;
    if (!isBlinking) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(4, -2.5, 4.2, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.arc(4.6, -2.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(3.8, -3.7, 1.15, 0, Math.PI * 2);
      ctx.arc(5.5, -1.6, 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(4, -2, 3, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }

    const flap = isSpeaking ? Math.abs(Math.sin(nowSec * 18)) * 2.2 : 0;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(10, -2.5);
    ctx.lineTo(18, 0.5 - flap * 0.25);
    ctx.lineTo(10, 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(10, -2.2);
    ctx.lineTo(16.5, -0.2 - flap * 0.2);
    ctx.lineTo(10, -0.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.moveTo(10, 1.5 + flap * 0.45);
    ctx.lineTo(16, 2 + flap * 0.75);
    ctx.lineTo(10, 4.5 + flap * 0.9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.moveTo(-8, 17);
    ctx.lineTo(0, 14.5);
    ctx.lineTo(-8, 12);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, 17);
    ctx.lineTo(0, 14.5);
    ctx.lineTo(8, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-6, 15.8);
    ctx.lineTo(-1, 14.5);
    ctx.lineTo(-6, 13.2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6, 15.8);
    ctx.lineTo(1, 14.5);
    ctx.lineTo(6, 13.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, 14.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(-0.8, 13.4, 1.2, 1.2);

    ctx.restore();

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(px, py, pSize, pSize, 7);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(px + 2, py + 2, pSize - 4, pSize - 4, 5);
    ctx.stroke();
    ctx.restore();
  }

  private drawFarmerJedPortrait(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    pSize: number,
    isSpeaking: boolean,
    nowSec: number
  ) {
    ctx.save();
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.roundRect(px - 2, py - 2, pSize + 4, pSize + 4, 8);
    ctx.fill();

    const bgGrad = ctx.createRadialGradient(
      px + pSize * 0.5,
      py + pSize * 0.42,
      3,
      px + pSize * 0.5,
      py + pSize * 0.5,
      pSize * 0.7
    );
    bgGrad.addColorStop(0, '#fef3c7');
    bgGrad.addColorStop(0.55, '#d97706');
    bgGrad.addColorStop(1, '#451a03');
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.roundRect(px, py, pSize, pSize, 7);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(px + 1.5, py + 1.5, pSize - 3, pSize - 3, 6);
    ctx.clip();

    const s = pSize / 56;
    const cx = px + pSize * 0.5;
    const cy = py + pSize * 0.54;
    ctx.translate(cx, cy);
    ctx.scale(s, s);

    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.ellipse(0, 22, 22, 13, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-14, 14);
    ctx.lineTo(-14, 26);
    ctx.moveTo(14, 14);
    ctx.lineTo(14, 26);
    ctx.moveTo(-18, 19);
    ctx.lineTo(18, 19);
    ctx.stroke();

    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(-10, 12, 5.5, 16);
    ctx.fillRect(4.5, 12, 5.5, 16);
    ctx.fillRect(-10, 18, 20, 10);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(-7.2, 19.5, 1.7, 0, Math.PI * 2);
    ctx.arc(7.2, 19.5, 1.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d99a72';
    ctx.fillRect(-5, 7, 10, 8);
    ctx.fillStyle = '#f4be96';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12.5, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
    ctx.beginPath();
    ctx.arc(-6, 2.5, 3, 0, Math.PI * 2);
    ctx.arc(6, 2.5, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e6a87c';
    ctx.beginPath();
    ctx.arc(-12, 0, 3, 0, Math.PI * 2);
    ctx.arc(12, 0, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-4.5, -2, 2.8, 2.2, 0, 0, Math.PI * 2);
    ctx.ellipse(4.5, -2, 2.8, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-4.2, -2, 1.5, 0, Math.PI * 2);
    ctx.arc(4.8, -2, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-4.8, -2.8, 0.9, 0.9);
    ctx.fillRect(4.2, -2.8, 0.9, 0.9);

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8.5, -6);
    ctx.lineTo(-2, -4.5);
    ctx.moveTo(8.5, -6);
    ctx.lineTo(2, -4.5);
    ctx.stroke();

    ctx.fillStyle = '#e09169';
    ctx.beginPath();
    ctx.ellipse(0.5, 1.2, 2.8, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    const mouthOpen = isSpeaking ? 1.5 + Math.abs(Math.sin(nowSec * 16)) * 3.2 : 0.8;
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(0, 6.8, 4.2, mouthOpen, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.ellipse(-4.5, 4.8, 5.5, 2.6, -0.18, 0, Math.PI * 2);
    ctx.ellipse(4.5, 4.8, 5.5, 2.6, 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.ellipse(-4, 4.3, 3.8, 1.4, -0.15, 0, Math.PI * 2);
    ctx.ellipse(4, 4.3, 3.8, 1.4, 0.15, 0, Math.PI * 2);
    ctx.fill();

    const hatBob = isSpeaking ? Math.sin(nowSec * 14) * 0.7 : 0;
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath();
    ctx.ellipse(0, -10 + hatBob, 24, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(0, -11 + hatBob, 23, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.moveTo(-12.5, -11 + hatBob);
    ctx.quadraticCurveTo(-11, -24 + hatBob, 0, -24 + hatBob);
    ctx.quadraticCurveTo(11, -24 + hatBob, 12.5, -11 + hatBob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-12, -14 + hatBob, 24, 3.2);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-9, -13.2 + hatBob, 18, 1);

    ctx.restore();

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(px, py, pSize, pSize, 7);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(254, 243, 199, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(px + 2, py + 2, pSize - 4, pSize - 4, 5);
    ctx.stroke();
    ctx.restore();
  }

  private drawEnemyHearts(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    topY: number,
    currentHp: number,
    maxHp: number
  ) {
    const count = Math.max(1, Math.round(maxHp));
    const filled = Math.max(0, Math.min(count, Math.ceil(currentHp)));
    const heartW = 7;
    const gap = 2;
    const totalW = count * heartW + (count - 1) * gap;
    const startX = centerX - totalW / 2;

    ctx.save();
    ctx.fillStyle = 'rgba(9, 13, 22, 0.72)';
    ctx.beginPath();
    ctx.roundRect(startX - 3, topY - 2, totalW + 6, 10, 4);
    ctx.fill();

    for (let i = 0; i < count; i++) {
      const hx = startX + i * (heartW + gap) + heartW / 2;
      const hy = topY + 2.5;
      const isFull = i < filled;

      ctx.beginPath();
      ctx.moveTo(hx, hy + 4.2);
      ctx.bezierCurveTo(hx - 4.2, hy + 1.4, hx - 4.2, hy - 2.2, hx - 1.7, hy - 2.2);
      ctx.bezierCurveTo(hx - 0.5, hy - 2.2, hx, hy - 1.1, hx, hy - 0.4);
      ctx.bezierCurveTo(hx, hy - 1.1, hx + 0.5, hy - 2.2, hx + 1.7, hy - 2.2);
      ctx.bezierCurveTo(hx + 4.2, hy - 2.2, hx + 4.2, hy + 1.4, hx, hy + 4.2);
      ctx.closePath();

      ctx.fillStyle = isFull ? '#ef4444' : '#1e293b';
      ctx.fill();
      ctx.strokeStyle = isFull ? '#7f1d1d' : '#475569';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      if (isFull) {
        ctx.fillStyle = '#fecaca';
        ctx.fillRect(hx - 2.1, hy - 1.2, 1.3, 1.3);
      }
    }
    ctx.restore();
  }

  private wrapDialogueText(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
    maxLines: number = 2
  ): string[] {
    const words = text.split(' ');
    const lines: string[] = [];
    let currentLine = '';

    for (let i = 0; i < words.length; i++) {
      const testLine = currentLine ? `${currentLine} ${words[i]}` : words[i];
      if (ctx.measureText(testLine).width > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = words[i];
        if (lines.length >= maxLines - 1) {
          const rest = [currentLine, ...words.slice(i + 1)].join(' ');
          let trimmed = rest;
          while (ctx.measureText(trimmed).width > maxWidth && trimmed.length > 4) {
            trimmed = trimmed.slice(0, -4) + '...';
          }
          lines.push(trimmed);
          return lines;
        }
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) {
      lines.push(currentLine);
    }
    return lines;
  }

  // --- Platforms & Detailed Colorful Obstacles ---

  public renderPlatform(
    plat: Platform, 
    camera: Camera, 
    enemies?: Enemy[], 
    levelTheme?: LevelConfig['theme'],
    isBossDefeated: boolean = false
  ) {
    const ctx = this.ctx;
    const sx = plat.x - camera.x;
    const sy = plat.y - camera.y;
    const cw = this.canvas.width;

    if (sx + plat.width < -50 || sx > cw + 50) return;

    // Phase-preserving visible horizontal span so wide ground platforms never draw thousands of off-screen details
    const visLeft = Math.max(sx, -48);
    const visRight = Math.min(sx + plat.width, cw + 48);
    const alignedStart = (origin: number, step: number) =>
      visLeft <= origin ? origin : origin + Math.floor((visLeft - origin) / step) * step;

    // Stage 30 Crimson Nightmare Obsidian Ground (transforms back to lush sanctuary grass once Cockatrice is defeated!)
    if (levelTheme === 'fields' && !isBossDefeated) {
      // Multi-stop charred basalt obsidian body
      const obsGrad = this.getCachedLinearGrad(
        `plat_obs_${Math.round(sy / 16)}_${Math.round(plat.height / 16)}`,
        0, sy, 0, sy + plat.height,
        [[0, '#2a070d'], [0.28, '#1b0408'], [0.75, '#110204'], [1, '#070102']]
      );
      ctx.fillStyle = obsGrad;
      ctx.fillRect(sx, sy, plat.width, plat.height);

      // Chiseled volcanic basalt stone blocks
      const basaltEnd = Math.min(sx + plat.width - 12, visRight);
      for (let bx = alignedStart(sx + 8, 44); bx < basaltEnd; bx += 44) {
        const seed = Math.abs(Math.round((bx - sx + plat.x) * 3));
        ctx.fillStyle = 'rgba(82, 17, 27, 0.42)';
        ctx.fillRect(bx, sy + 14, 34, 10);
        ctx.fillStyle = 'rgba(127, 29, 29, 0.25)';
        ctx.fillRect(bx, sy + 14, 34, 2);
        if (plat.height > 44) {
          ctx.fillStyle = 'rgba(69, 10, 10, 0.48)';
          ctx.fillRect(bx + (seed % 2) * 14, sy + 30, 32, 12);
          ctx.fillStyle = 'rgba(185, 28, 28, 0.16)';
          ctx.fillRect(bx + (seed % 2) * 14, sy + 30, 32, 1.5);
        }
      }

      // Glowing layered crimson-to-gold magma cracks slicing down into the obsidian floor
      const crackEnd = Math.min(sx + plat.width - 20, visRight);
      const lavaPulse = 0.55 + Math.sin(this.lastRenderTime * 4.5) * 0.25;
      for (let cx = alignedStart(sx + 28, 72); cx < crackEnd; cx += 72) {
        const endY = sy + Math.min(plat.height - 8, 98);
        // Outer crimson heat halo
        ctx.strokeStyle = `rgba(220, 38, 38, ${(0.38 * lavaPulse + 0.22).toFixed(2)})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(cx, sy + 9);
        ctx.lineTo(cx - 8, sy + 32);
        ctx.lineTo(cx + 6, sy + 64);
        ctx.lineTo(cx - 4, endY);
        ctx.stroke();
        // Hot molten orange-crimson vein
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Incandescent ember pockets
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(cx - 6, sy + 28, 5, 4);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(cx - 5, sy + 29, 2.5, 2);
        if (plat.height > 60) {
          ctx.fillStyle = '#fb923c';
          ctx.fillRect(cx + 4, sy + 60, 4, 3);
        }
      }

      // Jagged scorched crimson-ember top crust
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(sx, sy, plat.width, 10);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(sx, sy, plat.width, 5);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(sx, sy, plat.width, 2.5);
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(sx, sy, plat.width, 1);

      // Dripping crimson basalt teeth & specular ember flecks along top lip
      const toothEnd = Math.min(sx + plat.width - 6, visRight);
      for (let gx = alignedStart(sx + 6, 14); gx < toothEnd; gx += 14) {
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(gx, sy + 9, 5, 5);
        ctx.fillStyle = '#450a0a';
        ctx.fillRect(gx + 1, sy + 13, 3, 4);
        if ((Math.round(gx - sx + plat.x) & 3) === 0) {
          ctx.fillStyle = '#fde047';
          ctx.fillRect(gx + 2, sy + 2, 2, 2);
        }
      }
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.6;
      ctx.strokeRect(sx, sy, plat.width, plat.height);
      return;
    }

    // World 10: The Alien Wasteland — Cracked Slate-Violet Basalt & Glowing Cyan/Magenta Crystal Fissures
    if (levelTheme === 'wasteland') {
      const wasteGrad = this.getCachedLinearGrad(
        `plat_waste_${Math.round(sy / 16)}_${Math.round(plat.height / 16)}`,
        0, sy, 0, sy + plat.height,
        [[0, '#312e47'], [0.22, '#231f36'], [0.68, '#171426'], [1, '#0c0a16']]
      );
      ctx.fillStyle = wasteGrad;
      ctx.fillRect(sx, sy, plat.width, plat.height);

      // Layered alien stone plates
      const plateEnd = Math.min(sx + plat.width - 10, visRight);
      for (let bx = alignedStart(sx + 6, 48); bx < plateEnd; bx += 48) {
        const seed = Math.abs(Math.round((bx - sx + plat.x) * 3));
        ctx.fillStyle = 'rgba(71, 85, 105, 0.28)';
        ctx.fillRect(bx, sy + 14, 38, 10);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.fillRect(bx, sy + 14, 38, 2);
        if (plat.height > 44) {
          ctx.fillStyle = 'rgba(88, 28, 135, 0.24)';
          ctx.fillRect(bx + (seed % 2) * 16, sy + 32, 34, 14);
        }
      }

      // Faint glowing cyan & violet mineral veins
      const pulse = 0.5 + 0.35 * Math.sin(this.lastRenderTime * 2.4);
      const veinEnd = Math.min(sx + plat.width - 16, visRight);
      for (let cx = alignedStart(sx + 24, 96); cx < veinEnd; cx += 96) {
        ctx.strokeStyle = `rgba(34, 211, 238, ${(0.35 * pulse).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, sy + 6);
        ctx.lineTo(cx - 7, sy + Math.min(plat.height - 6, 28));
        ctx.lineTo(cx + 5, sy + Math.min(plat.height - 4, 52));
        ctx.stroke();
      }

      // Top alien regolith crust with teal-slate sheen
      ctx.fillStyle = '#4c4669';
      ctx.fillRect(sx, sy, plat.width, 8);
      ctx.fillStyle = '#6d668f';
      ctx.fillRect(sx, sy, plat.width, 4);
      ctx.fillStyle = 'rgba(103, 232, 249, 0.45)';
      ctx.fillRect(sx, sy, plat.width, 2);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(sx, sy, plat.width, plat.height);
      return;
    }

    // World 7: The Desert Lands — Sun-baked Golden Sandstone & Terracotta Ashlar Platforms
    if (levelTheme === 'desert') {
      // Warm sandstone depth gradient
      const desGrad = this.getCachedLinearGrad(
        `plat_des_${Math.round(sy / 16)}_${Math.round(plat.height / 16)}`,
        0, sy, 0, sy + plat.height,
        [[0, '#c26921'], [0.22, '#b45309'], [0.68, '#9a3f15'], [1, '#6c240c']]
      );
      ctx.fillStyle = desGrad;
      ctx.fillRect(sx, sy, plat.width, plat.height);

      // Chiseled sedimentary sandstone ashlar masonry with sunlit bevels & mortar seams
      const brickEnd = Math.min(sx + plat.width - 10, visRight);
      for (let syRow = sy + 14; syRow < sy + plat.height - 6; syRow += 16) {
        const rowIdx = Math.floor((syRow - sy) / 16);
        const shift = (rowIdx % 2) * 19;
        // Mortar groove
        ctx.fillStyle = '#6c240c';
        ctx.fillRect(sx + 2, syRow, plat.width - 4, 2);
        // Sunlit top ledge highlight under mortar
        ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
        ctx.fillRect(sx + 2, syRow + 2, plat.width - 4, 1.5);
        for (let bx = alignedStart(sx + 10 + shift, 38); bx < brickEnd; bx += 38) {
          ctx.fillStyle = '#6c240c';
          ctx.fillRect(bx, syRow + 2, 1.8, Math.min(14, sy + plat.height - syRow - 4));
          ctx.fillStyle = rowIdx % 2 === 0 ? 'rgba(245, 158, 11, 0.22)' : 'rgba(254, 243, 199, 0.14)';
          ctx.fillRect(bx + 2, syRow + 3, 22, 5);
        }
      }
      // Dark weathered sandstone base lip
      ctx.fillStyle = '#4a1808';
      ctx.fillRect(sx, sy + plat.height - 4, plat.width, 4);

      // Sunlit golden sand drift crust on top with scalloped overhang
      ctx.fillStyle = '#d97706';
      ctx.fillRect(sx, sy, plat.width, 10);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(sx, sy, plat.width, 6);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(sx, sy, plat.width, 2.5);
      ctx.fillStyle = '#fffbeb';
      ctx.fillRect(sx, sy, plat.width, 1);

      // Sculpted sand drape lip, terracotta pebbles & sparkling quartz flecks
      const scrubEnd = Math.min(sx + plat.width - 12, visRight);
      for (let px = alignedStart(sx + 8, 22); px < scrubEnd; px += 22) {
        ctx.fillStyle = '#d97706';
        ctx.fillRect(px, sy + 9, 11, 3);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(px + 2, sy + 11, 7, 2);
      }
      for (let px = alignedStart(sx + 18, 48); px < scrubEnd; px += 48) {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(px, sy + 6, 4.5, 2.5);
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(px + 1, sy + 5.5, 2, 1.2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px + 22, sy + 2, 2.5, 1.5);
      }
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.6;
      ctx.strokeRect(sx, sy, plat.width, plat.height);
      return;
    }

    // World 8: Peckerin Coast — Warm Beach Sand, Seashells & Driftwood Island Shores
    if (levelTheme === 'coast') {
      // Wet coastal sand moisture gradient
      const coastGrad = this.getCachedLinearGrad(
        `plat_coast_${Math.round(sy / 16)}_${Math.round(plat.height / 16)}`,
        0, sy, 0, sy + plat.height,
        [[0, '#d97706'], [0.22, '#b45309'], [0.65, '#92400e'], [1, '#662b0b']]
      );
      ctx.fillStyle = coastGrad;
      ctx.fillRect(sx, sy, plat.width, plat.height);

      // Layered wet tidal sand ripples
      for (let syRow = sy + 18; syRow < sy + plat.height - 6; syRow += 16) {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(sx + 2, syRow, plat.width - 4, 2.5);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.16)';
        ctx.fillRect(sx + 4, syRow + 2.5, plat.width - 8, 1.5);
      }

      // Bright sunlit coastal beach sand top
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(sx, sy, plat.width, 11);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(sx, sy, plat.width, 7);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(sx, sy, plat.width, 3);
      ctx.fillStyle = '#fefce8';
      ctx.fillRect(sx, sy, plat.width, 1.2);

      // Scalloped sand overhang lip
      const sandLipEnd = Math.min(sx + plat.width - 10, visRight);
      for (let lx = alignedStart(sx + 6, 18); lx < sandLipEnd; lx += 18) {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(lx, sy + 9, 10, 3);
        ctx.fillStyle = '#a16207';
        ctx.fillRect(lx + 1, sy + 11.5, 8, 1.5);
      }

      // Pearly pink & sky seashells + smooth river pebbles with shadows
      const shellEnd = Math.min(sx + plat.width - 14, visRight);
      for (let px = alignedStart(sx + 14, 44); px < shellEnd; px += 44) {
        // Scallop shell
        ctx.fillStyle = 'rgba(120, 53, 15, 0.45)';
        ctx.fillRect(px - 0.5, sy + 4, 6, 3);
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(px, sy + 2.5, 5, 3.5);
        ctx.fillStyle = '#ffe4e6';
        ctx.fillRect(px + 1, sy + 2.5, 3, 1.5);
        // Sea-glass pebble
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(px + 22, sy + 5, 4, 2.5);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(px + 22.5, sy + 5, 2, 1);
        // Tiny warm quartz sparkle
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px + 33, sy + 2, 2, 1.5);
      }
      // Subtle sea grass tufts along top with crisp black cartoon outlines
      const seaGrassEnd = Math.min(sx + plat.width - 30, visRight);
      for (let gx = alignedStart(sx + 30, 76); gx < seaGrassEnd; gx += 76) {
        ctx.fillStyle = '#09090b';
        ctx.fillRect(gx - 1, sy - 5, 4, 5);
        ctx.fillRect(gx + 2, sy - 8, 4, 8);
        ctx.fillRect(gx + 5, sy - 4, 3, 4);
        ctx.fillStyle = '#15803d';
        ctx.fillRect(gx, sy - 4, 2, 4);
        ctx.fillRect(gx + 3, sy - 7, 2, 7);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(gx + 3, sy - 6, 1.5, 3.5);
        ctx.fillRect(gx + 6, sy - 3, 1.5, 3);
      }
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.6;
      ctx.strokeRect(sx, sy, plat.width, plat.height);

      // Gentle sparkling white sea foam & lace bubbles hugging the floating land's ocean waterline!
      const foamWave = Math.sin(this.lastRenderTime * 4.2 + plat.x * 0.02) * 3;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.88)';
      ctx.fillRect(Math.round(sx - 6 + foamWave), Math.round(sy + plat.height - 5), plat.width + 12, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(sx - 4 + foamWave), Math.round(sy + plat.height - 5), Math.min(plat.width, 46), 2);
      ctx.fillRect(Math.round(sx - 4 - foamWave * 0.6), Math.round(sy + 4), 4, Math.min(plat.height - 8, 22));
      return;
    }

    // In World 4 (or wherever a fox patrols/spawns), keep the lush floating land (grass with dirt under) permanently!
    // Even when the fox is defeated, do NOT change the platform texture!
    const hasFox = Boolean(
      (levelTheme === 'jungle' && plat.type === 'ruins') ||
      enemies?.some(e => e.type === 'fox' && (
        (e.patrolLeft < plat.x + plat.width && e.patrolRight > plat.x) ||
        (e.x + e.width > plat.x - 10 && e.x < plat.x + plat.width + 10)
      ))
    );
    const hasBear = Boolean(
      enemies?.some(e => e.type === 'bear' && (e.x + e.width > plat.x - 10 && e.x < plat.x + plat.width + 10))
    );
    const isSnowy = levelTheme === 'snowy';

    // 1. "make the floating lands in world 4 grass with dirt under but it would only show if there is a fox on top of the land"
    if (hasFox) {
      // Rich vertical soil depth gradient
      const foxDirtGrad = this.getCachedLinearGrad(
        `plat_dirt_${Math.round(sy / 16)}_${Math.round(plat.height / 16)}`,
        0, sy, 0, sy + plat.height,
        [[0, '#92400e'], [0.35, '#78350f'], [0.78, '#542609'], [1, '#361704']]
      );
      ctx.fillStyle = foxDirtGrad;
      ctx.fillRect(sx, sy, plat.width, plat.height);
      const dirtSpan = Math.max(4, plat.height - 20);
      const foxDirtEnd = Math.min(sx + plat.width - 8, visRight);
      for (let px = alignedStart(sx + 8, 22); px < foxDirtEnd; px += 22) {
        const worldPx = Math.round(px - sx + plat.x);
        const py = sy + 14 + (Math.abs(worldPx * 5) % dirtSpan);
        ctx.fillStyle = '#451f06';
        ctx.fillRect(px, py, 6, 4.5);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(px + 1, py, 2.5, 1.8);
      }
      // Subtle tangled root fibers under the grass overhang
      ctx.fillStyle = '#3f1e03';
      for (let rx = alignedStart(sx + 16, 46); rx < foxDirtEnd; rx += 46) {
        ctx.fillRect(rx, sy + 11, 2, 7);
        ctx.fillRect(rx + 2, sy + 16, 3, 2);
      }
      ctx.fillStyle = '#2d1302';
      ctx.fillRect(sx, sy + plat.height - 3, plat.width, 3); // dark bottom edge

      // Lush emerald grass turf on top
      ctx.fillStyle = '#15803d';
      ctx.fillRect(sx, sy, plat.width, 10);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(sx, sy, plat.width, 5);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(sx, sy, plat.width, 2);
      ctx.fillStyle = '#dcfce7';
      ctx.fillRect(sx, sy, plat.width, 0.9);

      // Hanging roots & grass tufts over the dirt (cached repeating pattern -> 1 fillRect!)
      const foxTeethPat = this.getPlatformPattern('grass_teeth');
      const foxGrassStart = Math.max(sx, visLeft);
      const foxGrassW = Math.min(sx + plat.width, visRight) - foxGrassStart;
      if (foxTeethPat && foxGrassW > 0) {
        ctx.save();
        ctx.translate(sx, sy + 7);
        ctx.fillStyle = foxTeethPat;
        ctx.fillRect(foxGrassStart - sx, 0, foxGrassW, 7);
        ctx.restore();
      } else {
        ctx.fillStyle = '#15803d';
        const foxGrassEnd = Math.min(sx + plat.width - 4, visRight);
        for (let gx = alignedStart(sx + 4, 8); gx < foxGrassEnd; gx += 8) {
          ctx.fillRect(gx, sy + 7, 4, 5);
          ctx.fillRect(gx + 1, sy + 11, 2, 3);
        }
      }

      // Grass Wildflower Clusters (exact 1:1 match with Plants Bestiary!)
      const foxFlowerStart = Math.max(26, 26 + Math.floor((visLeft - sx - 26) / 76) * 76);
      const foxFlowerEnd = Math.min(plat.width - 26, visRight - sx);
      for (let lx = foxFlowerStart; lx < foxFlowerEnd; lx += 76) {
        const fx = sx + lx;
        const fIdx = Math.abs(Math.floor((plat.x + lx) / 76)) % 3;
        ctx.save();
        ctx.translate(fx, sy + 1);
        this.drawPlantSprite(ctx, 'grass_wildflower', this.lastRenderTime + fIdx * 0.7, 0.52, fIdx, false);
        ctx.restore();
      }

    // 2. "make the platforms at world 5 make everthing snow and under dirt and icicles"
    } else if (isSnowy || hasBear) {
      // Frosted permafrost & dark loam depth gradient
      const snowDirtGrad = this.getCachedLinearGrad(
        `plat_snow_${Math.round(sy / 16)}_${Math.round(plat.height / 16)}`,
        0, sy, 0, sy + plat.height,
        [[0, '#4c3528'], [0.42, '#3a271d'], [0.85, '#251c1b'], [1, '#17151b']]
      );
      ctx.fillStyle = snowDirtGrad;
      ctx.fillRect(sx, sy, plat.width, plat.height);
      const snowDirtEnd = Math.min(sx + plat.width - 6, visRight);
      for (let px = alignedStart(sx + 6, 26); px < snowDirtEnd; px += 26) {
        ctx.fillStyle = '#241711';
        ctx.fillRect(px, sy + 14, 5, 4);
        // Embedded sparkling frost crystal vein inside the frozen loam
        if ((Math.abs(Math.round(px - sx + plat.x)) % 52) < 26) {
          ctx.fillStyle = 'rgba(125, 211, 252, 0.36)';
          ctx.fillRect(px + 10, sy + 19, 8, 2);
          ctx.fillStyle = 'rgba(224, 242, 254, 0.5)';
          ctx.fillRect(px + 12, sy + 18.5, 3, 1);
        }
      }
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(sx, sy + plat.height - 3, plat.width, 3);

      // Thick crystalline snow blanket covering the top
      ctx.fillStyle = '#94a3b8'; // crisp glacial underside shadow
      ctx.fillRect(sx, sy, plat.width, 10);
      ctx.fillStyle = '#e0f2fe'; // cool ice-tinted mid snow
      ctx.fillRect(sx, sy, plat.width, 7);
      ctx.fillStyle = '#f8fafc'; // crisp white snow
      ctx.fillRect(sx, sy, plat.width, 5);
      ctx.fillStyle = '#ffffff'; // sunlit snow edge
      ctx.fillRect(sx, sy, plat.width, 2.5);

      // Twinkling diamond snow glints along surface
      for (let gx = alignedStart(sx + 18, 62); gx < snowDirtEnd; gx += 62) {
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(gx, sy + 3.5, 3, 1.5);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(gx + 1, sy + 2.5, 1.5, 3);
      }

      // Fluffy rounded snowdrifts along surface (cached repeating pattern -> 1 fillRect!)
      const snowVisStart = Math.max(sx, visLeft);
      const snowVisW = Math.min(sx + plat.width, visRight) - snowVisStart;
      const driftPat = this.getPlatformPattern('snow_drifts');
      if (driftPat && snowVisW > 0) {
        ctx.save();
        ctx.translate(sx, sy - 2);
        ctx.fillStyle = driftPat;
        ctx.fillRect(snowVisStart - sx, 0, snowVisW, 8);
        ctx.restore();
      } else {
        ctx.fillStyle = '#ffffff';
        const driftEnd = Math.min(sx + plat.width - 4, visRight);
        for (let sxPos = alignedStart(sx + 2, 14); sxPos < driftEnd; sxPos += 14) {
          ctx.fillRect(sxPos + 1, sy - 1, 6, 6);
        }
      }

      // Hanging Crystalline Icicles on the underside of the dirt (cached repeating pattern -> 1 fillRect!)
      const iciclePat = this.getPlatformPattern('snow_icicles');
      if (iciclePat && snowVisW > 0) {
        ctx.save();
        ctx.translate(sx, sy + plat.height);
        ctx.fillStyle = iciclePat;
        ctx.fillRect(snowVisStart - sx, 0, snowVisW, 22);
        ctx.restore();
      } else {
        const icicleCount = Math.max(2, Math.floor(plat.width / 14));
        const firstIcicle = Math.max(0, Math.floor((visLeft - sx - 4) / 14));
        const lastIcicle = Math.min(icicleCount - 1, Math.ceil((visRight - sx - 4) / 14));
        for (let i = firstIcicle; i <= lastIcicle; i++) {
          const ix = sx + i * 14 + 4;
          const iLen = 8 + ((i * 7) % 11);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
          ctx.beginPath();
          ctx.moveTo(ix, sy + plat.height);
          ctx.lineTo(ix + 3, sy + plat.height + iLen);
          ctx.lineTo(ix + 6, sy + plat.height);
          ctx.closePath();
          ctx.fill();
        }
      }

    } else if (plat.type === 'grass') {
      // 3. Regular Lush Grassy Platform over Layered Rich Soil Earth
      const dirtGrad = this.getCachedLinearGrad(
        `plat_dirt_${Math.round(sy / 16)}_${Math.round(plat.height / 16)}`,
        0, sy, 0, sy + plat.height,
        [[0, '#9a4f16'], [0.3, '#853c0e'], [0.68, '#632b0a'], [1, '#431a05']]
      );
      ctx.fillStyle = dirtGrad;
      ctx.fillRect(sx, sy, plat.width, plat.height);

      // Subtle deeper rock strata lines on tall ground walls
      if (plat.height > 42) {
        ctx.fillStyle = 'rgba(42, 16, 4, 0.35)';
        ctx.fillRect(sx, sy + 36, plat.width, 3);
        if (plat.height > 78) {
          ctx.fillStyle = 'rgba(28, 10, 2, 0.42)';
          ctx.fillRect(sx, sy + 74, plat.width, 3);
        }
      }

      // Earthy dirt clods & small pebbles scattered through the soil (cached repeating pattern -> 1 fillRect!)
      const grassVisStart = Math.max(sx, visLeft);
      const grassVisW = Math.min(sx + plat.width, visRight) - grassVisStart;
      const pebbleH = Math.max(0, plat.height - 23);
      const pebblePat = this.getPlatformPattern('grass_pebbles');
      if (pebblePat && grassVisW > 0 && pebbleH > 0) {
        ctx.save();
        ctx.translate(sx, sy + 15);
        ctx.fillStyle = pebblePat;
        ctx.fillRect(grassVisStart - sx, 0, grassVisW, pebbleH);
        ctx.restore();
      } else {
        const pebbleEnd = Math.min(sx + plat.width - 8, visRight);
        for (let py = sy + 15; py < sy + plat.height - 8; py += 20) {
          const rowShift = ((Math.floor((py - sy) / 20)) % 2) * 13;
          for (let px = alignedStart(sx + 8 + rowShift, 26); px < pebbleEnd; px += 26) {
            ctx.fillStyle = '#543009';
            ctx.fillRect(px, py, 5, 4);
            ctx.fillStyle = '#b45309';
            ctx.fillRect(px + 1, py, 2, 2);
          }
        }
      }

      // Subtle dangling soil roots right under the grass turf
      const rootEnd = Math.min(sx + plat.width - 10, visRight);
      ctx.fillStyle = 'rgba(67, 26, 5, 0.72)';
      for (let rx = alignedStart(sx + 18, 54); rx < rootEnd; rx += 54) {
        ctx.fillRect(rx, sy + 11, 2, 8);
        ctx.fillRect(rx + 2, sy + 17, 3, 2);
      }

      // Lush green grass turf on top with crisp sunlit rim highlight
      ctx.fillStyle = '#14532d';
      ctx.fillRect(sx, sy, plat.width, 10);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(sx, sy, plat.width, 7);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(sx, sy, plat.width, 3);
      ctx.fillStyle = '#dcfce7';
      ctx.fillRect(sx, sy, plat.width, 1);

      // Tiny sunlit grass-blade tips along the lip
      for (let bx = alignedStart(sx + 10, 32); bx < rootEnd; bx += 32) {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(bx, sy - 2, 2, 3);
        ctx.fillStyle = '#86efac';
        ctx.fillRect(bx + 3, sy - 3, 1.8, 3.5);
      }

      const teethPat = this.getPlatformPattern('grass_teeth');
      if (teethPat && grassVisW > 0) {
        ctx.save();
        ctx.translate(sx, sy + 7);
        ctx.fillStyle = teethPat;
        ctx.fillRect(grassVisStart - sx, 0, grassVisW, 7);
        ctx.restore();
      } else {
        ctx.fillStyle = '#15803d';
        const grassEnd = Math.min(sx + plat.width - 4, visRight);
        for (let gx = alignedStart(sx + 4, 8); gx < grassEnd; gx += 8) {
          ctx.fillRect(gx, sy + 7, 4, 5);
          ctx.fillRect(gx + 1, sy + 11, 2, 3);
        }
      }

      // Grass Wildflower Clusters (exact 1:1 match with Plants Bestiary!)
      const flowerStart = Math.max(26, 26 + Math.floor((visLeft - sx - 26) / 76) * 76);
      const flowerEnd = Math.min(plat.width - 26, visRight - sx);
      for (let lx = flowerStart; lx < flowerEnd; lx += 76) {
        const fx = sx + lx;
        const fIdx = Math.abs(Math.floor((plat.x + lx) / 76)) % 3;
        ctx.save();
        ctx.translate(fx, sy + 1);
        this.drawPlantSprite(ctx, 'grass_wildflower', this.lastRenderTime + fIdx * 0.7, 0.52, fIdx, false);
        ctx.restore();
      }

    } else if (plat.type === 'wood' || plat.type === 'bridge') {
      // 4. Handcrafted Beveled Timber Plank Platform & Bridge
      const woodGrad = this.getCachedLinearGrad(
        `plat_wood_${Math.round(sy / 12)}_${Math.round(plat.height / 12)}`,
        0, sy, 0, sy + plat.height,
        [[0, '#b47120'], [0.24, '#925210'], [0.76, '#713a0a'], [1, '#4a2305']]
      );
      ctx.fillStyle = woodGrad;
      ctx.fillRect(sx, sy, plat.width, plat.height);
      // Warm sunlit top plank bevel
      ctx.fillStyle = '#d97706';
      ctx.fillRect(sx, sy, plat.width, 4.5);
      ctx.fillStyle = '#fcd34d';
      ctx.fillRect(sx, sy, plat.width, 1.4);
      // Deep underside beam shadow
      ctx.fillStyle = '#3b1804';
      ctx.fillRect(sx, sy + plat.height - 4, plat.width, 4);

      const woodEnd = Math.min(sx + plat.width, visRight);
      for (let px = alignedStart(sx + 28, 28); px < woodEnd; px += 28) {
        // Horizontal woodgrain fibers inside each plank
        ctx.fillStyle = 'rgba(69, 26, 3, 0.28)';
        ctx.fillRect(px - 26, sy + 8, 24, 1.2);
        if (plat.height > 18) {
          ctx.fillRect(px - 24, sy + 14, 20, 1.2);
        }
        // Subtle bevel seam between planks
        ctx.fillStyle = '#3f1804';
        ctx.fillRect(px - 1, sy, 2, plat.height);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
        ctx.fillRect(px + 1, sy + 1, 1.2, plat.height - 3);

        // Galvanized brass-and-iron bolt studs with specular glints
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(px - 5, sy + 2.5, 3, 3);
        ctx.fillRect(px + 3, sy + 2.5, 3, 3);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(px - 4.5, sy + 3, 1.8, 1.8);
        ctx.fillRect(px + 3.5, sy + 3, 1.8, 1.8);
      }

      // Reinforced brass-bound timber end caps
      ctx.fillStyle = '#d97706';
      ctx.fillRect(sx, sy + 1, 5, plat.height - 2);
      ctx.fillRect(sx + plat.width - 5, sy + 1, 5, plat.height - 2);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(sx + 1, sy + 2, 1.5, plat.height - 5);
      ctx.fillRect(sx + plat.width - 4, sy + 2, 1.5, plat.height - 5);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx, sy, plat.width, plat.height);

    } else if (plat.type === 'fence') {
      // 5. Realistic Weathered Cedar & Oak Real-Life Wooden Farm Fence (Multi-Picket + Recessed Back Rails, fast clip-free rendering)
      const railYs: number[] = [];
      const railSpacing = Math.max(15, Math.floor(plat.height / 2.35));
      for (let ry = sy + 9; ry < sy + plat.height - 6; ry += railSpacing) {
        railYs.push(ry);
      }
      if (railYs.length === 0) railYs.push(sy + Math.floor(plat.height * 0.45));

      // A. Recessed structural horizontal cross-rails spanning behind the vertical slats
      for (const ry of railYs) {
        ctx.fillStyle = '#5c4330';
        ctx.fillRect(sx - 3, ry, plat.width + 6, 5.5);
        // Sunlit top bevel on cross-rail
        ctx.fillStyle = '#8f7054';
        ctx.fillRect(sx - 3, ry, plat.width + 6, 1.6);
        // Deep shadow under rail
        ctx.fillStyle = '#332318';
        ctx.fillRect(sx - 3, ry + 4.3, plat.width + 6, 1.2);
        // Crisp weathered timber edge
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(sx - 3, ry, plat.width + 6, 5.5);
      }

      // B. Individual vertical weathered wooden fence pickets with realistic air gaps & dog-ear tops
      const slatCount = Math.max(3, Math.round(plat.width / 8));
      const gap = 1.4;
      const slatW = (plat.width - gap * (slatCount - 1)) / slatCount;
      const slatStep = slatW + gap;
      const woodBasePalette = ['#9a7b5c', '#8b6d50', '#a68768', '#836549'];
      const woodLightPalette = ['#bea182', '#b09172', '#c8ab8c', '#a88a6c'];
      const woodDarkPalette = ['#684e38', '#5e4531', '#71553c', '#573f2c'];
      const seedBase = Math.abs(Math.round(plat.x * 3 + plat.y * 7));
      const botY = sy + plat.height;
      const bevel = Math.min(2.2, slatW * 0.3);
      const lightW = Math.max(1.5, slatW * 0.34);
      const darkW = Math.max(1.4, slatW * 0.26);

      // Single shared ground-moisture gradient for the whole fence (instead of allocating one per picket!)
      const dampGrad = ctx.createLinearGradient(0, botY - 8, 0, botY);
      dampGrad.addColorStop(0, 'rgba(42, 33, 22, 0)');
      dampGrad.addColorStop(1, 'rgba(38, 48, 28, 0.45)');

      const firstSlat = Math.max(0, Math.floor((visLeft - sx) / slatStep));
      const lastSlat = Math.min(slatCount - 1, Math.ceil((visRight - sx) / slatStep));

      for (let i = firstSlat; i <= lastSlat; i++) {
        const px = sx + i * slatStep;
        const palIdx = (seedBase + i) % woodBasePalette.length;
        const heightJitter = ((seedBase + i * 5) % 3) - 1;
        const topY = sy - 3 + heightJitter;
        const bodyTop = topY + bevel + 1.2;
        const bodyH = Math.max(1, botY - bodyTop);

        // Dog-ear cedar picket silhouette (chamfered corners like a real-life wood fence!)
        ctx.beginPath();
        ctx.moveTo(px + bevel, topY);
        ctx.lineTo(px + slatW - bevel, topY);
        ctx.lineTo(px + slatW, bodyTop);
        ctx.lineTo(px + slatW, botY);
        ctx.lineTo(px, botY);
        ctx.lineTo(px, bodyTop);
        ctx.closePath();

        // Natural weathered cedar base coat
        ctx.fillStyle = woodBasePalette[palIdx];
        ctx.fill();

        // Left sunlit grain sheen & right weathered edge shadow (fitted cleanly below bevel, zero ctx.clip needed!)
        ctx.fillStyle = woodLightPalette[palIdx];
        ctx.fillRect(px, bodyTop, lightW, bodyH);
        ctx.fillStyle = woodDarkPalette[palIdx];
        ctx.fillRect(px + slatW - darkW, bodyTop, darkW, bodyH);

        // Fine vertical wood grain fibers
        ctx.fillStyle = 'rgba(51, 35, 24, 0.24)';
        for (let g = 1.4; g < slatW - 1.2; g += 2.4) {
          ctx.fillRect(px + g, bodyTop + 1, 0.8, Math.max(1, bodyH - 2));
        }

        // Authentic small dark oval wood knot on occasional planks
        if ((seedBase + i) % 2 === 0 && plat.height >= 26) {
          const knotY = sy + 8 + ((seedBase + i * 11) % Math.max(10, plat.height - 16));
          ctx.fillStyle = '#4a3525';
          ctx.fillRect(px + slatW * 0.52 - 1, knotY - 2, 2.2, 4);
        }

        // Subtle moisture & mossy weathering near ground edge
        ctx.fillStyle = dampGrad;
        ctx.fillRect(px, botY - 8, slatW, 8);

        // Subtle horizontal shadow cast across slat where back cross-rail sits + galvanized iron nail head
        for (const ry of railYs) {
          ctx.fillStyle = 'rgba(28, 20, 14, 0.16)';
          ctx.fillRect(px, ry + 4.5, slatW, 1.8);
          const nailX = px + slatW * 0.5;
          const nailY = ry + 2.6;
          ctx.fillStyle = '#292524';
          ctx.fillRect(nailX - 1.1, nailY - 1.1, 2.2, 2.2);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(nailX - 0.7, nailY - 0.7, 1.2, 1.2);
        }

        // Crisp natural dark outline around each individual picket so fence gaps stay crystal clear
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

    } else if (plat.type === 'ruins') {
      // 6. Temple Ruins (Ancient weathered carved stone, zero lava fissures)
      ctx.fillStyle = '#292524';
      ctx.fillRect(sx, sy, plat.width, plat.height);
      ctx.fillStyle = '#44403c';
      ctx.fillRect(sx, sy, plat.width, 5);
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(sx, sy + plat.height - 4, plat.width, 4);

      // Ancient stone brick grooves
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.5;
      const ruinsEnd = Math.min(sx + plat.width, visRight);
      for (let bx = alignedStart(sx + 28, 28); bx < ruinsEnd; bx += 28) {
        ctx.beginPath();
        ctx.moveTo(bx, sy);
        ctx.lineTo(bx, sy + plat.height);
        ctx.stroke();
      }

      // Overgrowing clean moss patches
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(sx + 4, sy, 12, 4);
      ctx.fillRect(sx + plat.width - 20, sy, 14, 4);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(sx + 6, sy + 3, 8, 3);

    } else {
      // 7. Cobblestone
      ctx.fillStyle = '#475569';
      ctx.fillRect(sx, sy, plat.width, plat.height);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(sx, sy, plat.width, 3);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx, sy + plat.height - 4, plat.width, 4);

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      const cobbleEnd = Math.min(sx + plat.width, visRight);
      for (let bx = alignedStart(sx + 26, 26); bx < cobbleEnd; bx += 26) {
        ctx.beginPath();
        ctx.moveTo(bx, sy);
        ctx.lineTo(bx, sy + plat.height);
        ctx.stroke();
      }

      if (plat.width >= 80) {
        const gemX = sx + plat.width / 2;
        const gemY = sy + plat.height / 2;
        ctx.fillStyle = '#a855f7';
        ctx.beginPath();
        ctx.arc(gemX, gemY, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f3e8ff';
        ctx.fillRect(gemX - 1, gemY - 2, 2, 2);
      }
    }

    if (plat.type !== 'fence') {
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(sx, sy, plat.width, plat.height);
    }

    if (plat.isMoving) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(sx + plat.width / 2 - 5, sy + plat.height / 2 - 4, 10, 8);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx + plat.width / 2 - 5, sy + plat.height / 2 - 4, 10, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx + plat.width / 2 - 2, sy + plat.height / 2 - 2, 4, 4);

      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(sx + 2, sy + 3, 5, plat.height - 6);
      ctx.fillRect(sx + plat.width - 7, sy + 3, 5, plat.height - 6);
      ctx.strokeRect(sx + 2, sy + 3, 5, plat.height - 6);
      ctx.strokeRect(sx + plat.width - 7, sy + 3, 5, plat.height - 6);
    }
  }

  // --- Interactive Swinging Farm Gates Inside Fence Gaps ---
  public renderFenceGates(
    platforms: Platform[],
    player: PlayerState,
    camera: Camera,
    time: number
  ) {
    const fences = platforms.filter(p => p.type === 'fence');
    if (fences.length === 0) return;

    // Group fence posts by horizontal column so we can locate every pass-through gap
    const columns = new Map<number, Platform[]>();
    for (const f of fences) {
      const col = columns.get(f.x);
      if (col) col.push(f);
      else columns.set(f.x, [f]);
    }

    const groundPlatforms = platforms.filter(p => p.type !== 'fence');
    const pCenterX = player.x + player.width / 2;
    const pCenterY = player.y + player.height / 2;
    const ctx = this.ctx;

    let colIdx = 0;
    for (const [colX, segments] of columns.entries()) {
      colIdx++;
      segments.sort((a, b) => a.y - b.y);
      const colW = segments[0].width;

      // Collect gaps: between stacked fence posts, and under elevated fence posts down to the grass floor
      const gaps: { key: string; topY: number; bottomY: number; isGroundGap: boolean }[] = [];
      for (let i = 0; i < segments.length - 1; i++) {
        const upper = segments[i];
        const lower = segments[i + 1];
        const gapTop = upper.y + upper.height;
        const gapBottom = lower.y;
        if (gapBottom - gapTop >= 28) {
          gaps.push({ key: `${upper.id}_gap`, topY: gapTop, bottomY: gapBottom, isGroundGap: false });
        }
      }

      const last = segments[segments.length - 1];
      const lastBottom = last.y + last.height;
      let supportingGroundY = Infinity;
      for (const g of groundPlatforms) {
        if (g.x <= colX + colW && g.x + g.width >= colX && g.y >= lastBottom) {
          if (g.y < supportingGroundY) supportingGroundY = g.y;
        }
      }
      if (supportingGroundY < Infinity && supportingGroundY - lastBottom >= 32) {
        gaps.push({
          key: `${last.id}_ground_gap`,
          topY: lastBottom,
          bottomY: supportingGroundY,
          isGroundGap: true
        });
      }

      for (const gap of gaps) {
        const sx = colX - camera.x;
        if (sx < -80 || sx > this.canvas.width + 80) continue;

        const gateCenterX = colX + colW / 2;
        const gapH = gap.bottomY - gap.topY;
        const gateLen = Math.max(24, gapH - 6);
        const hingeScreenX = sx + colW / 2;
        const hingeScreenY = gap.topY - camera.y + 2;

        // Retrieve or initialize damped spring state for this swinging gate
        let state = this.fenceGateStates.get(gap.key);
        if (!state || time < state.lastTime) {
          state = { angle: 0, vel: 0, lastTime: time, isOpen: false, lastLatchSoundTime: -1 };
          this.fenceGateStates.set(gap.key, state);
        }
        const dt = Math.min(0.05, Math.max(0.001, time - state.lastTime));
        state.lastTime = time;

        // Detect when the chicken approaches or moves through this fence gap
        const dx = pCenterX - gateCenterX;
        const absDx = Math.abs(dx);
        const inVerticalBand = pCenterY >= gap.topY - 26 && pCenterY <= gap.bottomY + 26;
        const triggerRadius = 56;
        const isInteracting = absDx < triggerRadius && inVerticalBand;
        const approachGlow = inVerticalBand && absDx < 84 ? Math.max(0, 1 - absDx / 84) : 0;

        let targetAngle = Math.sin(time * 2.1 + colIdx * 1.7) * 0.032; // subtle idle farm breeze
        let stiffness = 46;
        let damping = 5.4;

        if (isInteracting) {
          const proximity = Math.min(1, 1 - (absDx / triggerRadius) * 0.55);
          // Negative angle swings bottom of the hanging gate to the RIGHT; positive swings it LEFT
          let swingSign: number;
          if (Math.abs(player.vx) > 15) {
            swingSign = player.vx > 0 ? -1 : 1;
          } else {
            swingSign = dx <= 0 ? -1 : 1;
          }
          targetAngle = swingSign * (1.28 * proximity + 0.16);
          stiffness = 88;
          damping = 10.5;
        }

        const accel = (targetAngle - state.angle) * stiffness - state.vel * damping;
        state.vel += accel * dt;
        state.angle += state.vel * dt;
        state.angle = Math.max(-1.52, Math.min(1.52, state.angle));

        // Crisp latch clicking sound when opening and when latching back shut
        if (isInteracting && !state.isOpen && Math.abs(state.angle) > 0.18) {
          state.isOpen = true;
          if (time - state.lastLatchSoundTime > 0.16) {
            audio.playGateLatch(true);
            state.lastLatchSoundTime = time;
          }
        } else if (!isInteracting && state.isOpen && Math.abs(state.angle) < 0.16 && Math.abs(state.vel) < 3.2) {
          state.isOpen = false;
          if (time - state.lastLatchSoundTime > 0.16) {
            audio.playGateLatch(false);
            state.lastLatchSoundTime = time;
          }
        }

        ctx.save();

        // Forged iron catch bracket on lower fence post (when there is a lower post)
        if (!gap.isGroundGap) {
          const catchY = gap.bottomY - camera.y - 3;
          ctx.fillStyle = approachGlow > 0.1 ? '#cbd5e1' : '#52525b';
          ctx.fillRect(hingeScreenX - 4, catchY, 8, 4);
          ctx.strokeStyle = '#18181b';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(hingeScreenX - 4, catchY, 8, 4);
          ctx.fillStyle = '#27272a';
          ctx.fillRect(hingeScreenX - 2, catchY + 1, 4, 2);
        }

        // Subtle curved motion-arc trail while swinging briskly open/shut
        const swingSpeed = Math.abs(state.vel);
        if (swingSpeed > 1.4) {
          const trailAlpha = Math.min(0.42, (swingSpeed - 1.4) * 0.1);
          ctx.strokeStyle = `rgba(226, 213, 195, ${trailAlpha.toFixed(3)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          const a0 = Math.PI / 2 + state.angle;
          const a1 = a0 - Math.sign(state.vel) * Math.min(0.42, swingSpeed * 0.06);
          ctx.arc(hingeScreenX, hingeScreenY, gateLen - 4, Math.min(a0, a1), Math.max(a0, a1));
          ctx.stroke();

          // Tiny wood dust flecks puffing off the swinging gate tip
          const tipX = hingeScreenX - Math.sin(state.angle) * (gateLen - 6);
          const tipY = hingeScreenY + Math.cos(state.angle) * (gateLen - 6);
          ctx.fillStyle = `rgba(196, 168, 137, ${(trailAlpha * 1.4).toFixed(3)})`;
          ctx.fillRect(tipX + Math.sin(time * 22) * 4, tipY - 3, 2.2, 2.2);
          ctx.fillRect(tipX - Math.cos(time * 18) * 5, tipY + 2, 1.8, 1.8);
        }

        // Swinging Realistic Weathered Timber Farm Gate Leaf pivoted at the top iron strap hinge
        ctx.translate(hingeScreenX, hingeScreenY);
        ctx.rotate(state.angle);

        const leafW = 10;
        // Soft natural drop shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.fillRect(-leafW / 2 + 2, 2, leafW, gateLen);

        // Weathered natural cedar gate frame
        ctx.fillStyle = '#8d6e53';
        ctx.fillRect(-leafW / 2, 0, leafW, gateLen);

        // Sun-bleached cedar highlight & dark weathered bevel edge
        ctx.fillStyle = '#b89a7a';
        ctx.fillRect(-leafW / 2 + 1.2, 1, 2.6, gateLen - 2);
        ctx.fillStyle = '#5e4531';
        ctx.fillRect(leafW / 2 - 2.4, 1, 2.0, gateLen - 2);

        // Fine vertical wood grain line down gate leaf
        ctx.strokeStyle = 'rgba(42, 28, 18, 0.35)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.lineTo(0, gateLen - 2);
        ctx.stroke();

        // Diagonal wooden carpenter's brace slat across gate
        ctx.strokeStyle = '#684e38';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-leafW / 2 + 1.5, Math.round(gateLen * 0.28));
        ctx.lineTo(leafW / 2 - 1.5, Math.round(gateLen * 0.68));
        ctx.stroke();

        // Horizontal weathered timber cross-bars with galvanized bolts
        const bar1Y = Math.round(gateLen * 0.26);
        const bar2Y = Math.round(gateLen * 0.68);
        for (const by of [bar1Y, bar2Y]) {
          ctx.fillStyle = '#6e523a';
          ctx.fillRect(-leafW / 2 - 1.5, by, leafW + 3, 4);
          ctx.fillStyle = '#b49678';
          ctx.fillRect(-leafW / 2 - 1.5, by, leafW + 3, 1);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(-1, by + 1.5, 2, 1.5);
        }

        // Crisp dark wood outline
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(-leafW / 2, 0, leafW, gateLen);

        // Galvanized iron gate slide latch at bottom of the swinging gate
        const latchGlow = Math.abs(state.angle) > 0.25 || approachGlow > 0.15;
        ctx.fillStyle = latchGlow ? '#e2e8f0' : '#71717a';
        ctx.fillRect(-3.5, gateLen - 5, 7, 4);
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 1.3;
        ctx.strokeRect(-3.5, gateLen - 5, 7, 4);
        ctx.fillStyle = '#3f3f46';
        ctx.fillRect(-1.5, gateLen - 4, 3, 2);

        ctx.restore();

        // Stationary forged blackened-iron strap hinge pinned to the upper fence beam
        ctx.save();
        ctx.fillStyle = '#27272a';
        ctx.fillRect(hingeScreenX - 6, hingeScreenY - 4, 12, 6);
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(hingeScreenX - 6, hingeScreenY - 4, 12, 6);
        ctx.fillStyle = '#71717a';
        ctx.beginPath();
        ctx.arc(hingeScreenX, hingeScreenY, 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e4e4e7';
        ctx.fillRect(hingeScreenX - 1, hingeScreenY - 1.5, 1.5, 1.5);
        ctx.restore();
      }
    }
  }

  // --- Spikes & Hazardous Obstacles: Styled High-Definition Caltrops ---

  public renderSpikes(spikes: { x: number; y: number; width: number; height: number }[], camera: Camera) {
    const ctx = this.ctx;
    spikes.forEach(s => {
      const sx = s.x - camera.x;
      const sy = s.y - camera.y;

      if (sx + s.width < -40 || sx > this.canvas.width + 40) return;

      // 1. Carved stone bedrock foundation with crisp black cartoon outline
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx, sy + s.height - 6, s.width, 6);
      ctx.fillStyle = '#475569';
      ctx.fillRect(sx, sy + s.height - 7, s.width, 2);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(sx, sy + s.height - 2, s.width, 2);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx, sy + s.height - 7, s.width, 7);

      // Warning rivets along base
      for (let rx = sx + 6; rx < sx + s.width; rx += 14) {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(rx, sy + s.height - 5, 2.5, 2.5);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(rx, sy + s.height - 5, 1, 1);
      }

      // 2. Individual gleam-honed steel spikes with crisp black cartoon outlines
      const spikeW = 12;
      const count = Math.max(1, Math.floor(s.width / spikeW));
      for (let i = 0; i < count; i++) {
        const spkX = sx + i * spikeW;
        const spkPeakX = spkX + spikeW / 2;
        const spkPeakY = sy;

        // Dark steel shadow side
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.moveTo(spkPeakX, spkPeakY);
        ctx.lineTo(spkX + spikeW, sy + s.height - 6);
        ctx.lineTo(spkPeakX, sy + s.height - 6);
        ctx.closePath();
        ctx.fill();

        // Gleaming steel lit side
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.moveTo(spkPeakX, spkPeakY);
        ctx.lineTo(spkX, sy + s.height - 6);
        ctx.lineTo(spkPeakX, sy + s.height - 6);
        ctx.closePath();
        ctx.fill();

        // Razor-sharp specular highlight on edge
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(spkPeakX, spkPeakY);
        ctx.lineTo(spkPeakX, sy + s.height - 6);
        ctx.stroke();

        // Glistening crimson blood-dipped barb tip
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(spkPeakX, spkPeakY);
        ctx.lineTo(spkPeakX + 3.5, spkPeakY + 7);
        ctx.lineTo(spkPeakX - 3.5, spkPeakY + 7);
        ctx.closePath();
        ctx.fill();

        // Crisp black cartoon outline around full spike triangle
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(spkPeakX, spkPeakY);
        ctx.lineTo(spkX + spikeW, sy + s.height - 6);
        ctx.lineTo(spkX, sy + s.height - 6);
        ctx.closePath();
        ctx.stroke();

        // Glossy highlight dot on tip
        ctx.fillStyle = '#fca5a5';
        ctx.fillRect(spkPeakX - 0.5, spkPeakY + 1.5, 1.5, 2);
      }
    });
  }

  // --- Checkpoints: Firmly Planted on the Floating Land (Never Floating in Air!) ---

  public renderCheckpoint(
    cp: Checkpoint, 
    camera: Camera, 
    time: number, 
    platforms?: Platform[]
  ) {
    const ctx = this.ctx;
    const sx = cp.x - camera.x;

    // Anchor firmly on top of the solid floating platform land (never floating in air!)
    let groundY = cp.y;
    if (platforms && platforms.length > 0) {
      // Find the supporting platform directly beneath or around this checkpoint
      const matching = platforms.filter(p => p.x - 24 <= cp.x && p.x + p.width + 24 >= cp.x);
      if (matching.length > 0) {
        matching.sort((a, b) => Math.abs(a.y - cp.y) - Math.abs(b.y - cp.y));
        groundY = matching[0].y;
      }
    }
    const sy = groundY - camera.y;

    if (sx < -40 || sx > this.canvas.width + 40) return;

    ctx.save();

    // Small 5 by 5 square platform pad sitting firmly on the ground platform
    const padSize = 24; // 5x5 square matrix platform pad
    const padX = sx - padSize / 2;
    const padY = sy - 8;

    if (cp.reached) {
      // ACTIVE CHECKPOINT: Platform has changed after being stepped on!
      // 1. Radiant emerald beacon light pillar shooting into the sky
      const beamGrad = ctx.createLinearGradient(0, padY - 70, 0, padY);
      beamGrad.addColorStop(0, 'rgba(74, 222, 128, 0)');
      beamGrad.addColorStop(0.5, 'rgba(74, 222, 128, 0.25)');
      beamGrad.addColorStop(1, 'rgba(74, 222, 128, 0.65)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(padX - 4, padY - 70, padSize + 8, 70);

      // 2. Glowing platform stone foundation with crisp black cartoon outline
      ctx.fillStyle = '#064e3b';
      ctx.fillRect(padX - 2, padY, padSize + 4, 8);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(padX - 2, padY, padSize + 4, 8);

      // 3. 5 by 5 Grid of Luminous Energy Squares (small square cells)
      const cellSize = 3.8;
      const gridStartX = padX + 2;
      const gridStartY = padY + 1;

      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 5; col++) {
          const cx = gridStartX + col * (cellSize + 0.3);
          const cy = gridStartY + (row % 2) * 2;
          const isCross = row === 2 || col === 2;
          const isCenter = row === 2 && col === 2;
          ctx.fillStyle = isCenter ? '#ffffff' : (isCross ? '#fef08a' : '#4ade80');
          ctx.fillRect(cx, cy, cellSize, 2);
        }
      }

      // 4. Center Glowing Runic Symbol
      const runePulse = 0.85 + Math.sin(time * 8) * 0.15;
      ctx.fillStyle = `rgba(254, 240, 138, ${runePulse})`;
      ctx.beginPath();
      ctx.arc(sx, padY + 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#15803d';
      ctx.fillRect(sx - 1, padY + 1, 2, 2);

      // 5. Rising Sparkles & Magic Stars
      for (let s = 0; s < 4; s++) {
        const sparkOffset = (time * 25 + s * 14) % 35;
        const sparkX = sx + Math.sin(time * 4 + s * 2) * 10;
        const sparkY = padY - sparkOffset;
        ctx.fillStyle = s % 2 === 0 ? '#4ade80' : '#fef08a';
        ctx.fillRect(sparkX, sparkY, 2.5, 2.5);
      }

    } else {
      // DORMANT CHECKPOINT: Small 5 by 5 square platform before being stepped on
      // 1. Weathered ancient slate stone foundation with crisp black cartoon outline
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(padX - 2, padY, padSize + 4, 8);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(padX - 2, padY, padSize + 4, 8);

      // 2. 5 by 5 Grid of Dormant Stone Squares
      const cellSize = 3.8;
      const gridStartX = padX + 2;
      const gridStartY = padY + 1;

      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 5; col++) {
          const cx = gridStartX + col * (cellSize + 0.3);
          const cy = gridStartY + (row % 2) * 2;
          const isBorder = row === 0 || row === 4 || col === 0 || col === 4;
          ctx.fillStyle = isBorder ? '#334155' : '#475569';
          ctx.fillRect(cx, cy, cellSize, 2);
        }
      }

      // 3. Dormant unlit central rune stone
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(sx, padY + 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Dim resting yellow amber notch
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(sx - 1, padY + 1, 2, 2);
    }

    ctx.restore();
  }

  // --- Collectibles & Treasure Chests ---

  private getCoinStampCanvas(): HTMLCanvasElement | null {
    if (this.coinStampCanvas) return this.coinStampCanvas;
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 24;
    c.height = 24;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = false;
    const u = 2.2;
    const ox = 1;
    const oy = 1;

    // --- 1. Crisp Ink-Black Cartoon Outline (#09090b) ---
    ctx.fillStyle = '#09090b';
    ctx.fillRect(ox + 3 * u, oy + 0 * u, 4 * u, u);
    ctx.fillRect(ox + 3 * u, oy + 9 * u, 4 * u, u);
    ctx.fillRect(ox + 1 * u, oy + 1 * u, 2 * u, u);
    ctx.fillRect(ox + 7 * u, oy + 1 * u, 2 * u, u);
    ctx.fillRect(ox + 1 * u, oy + 8 * u, 2 * u, u);
    ctx.fillRect(ox + 7 * u, oy + 8 * u, 2 * u, u);
    ctx.fillRect(ox + 0 * u, oy + 2 * u, u, u);
    ctx.fillRect(ox + 9 * u, oy + 2 * u, u, u);
    ctx.fillRect(ox + 0 * u, oy + 3 * u, u, 4 * u);
    ctx.fillRect(ox + 9 * u, oy + 3 * u, u, 4 * u);
    ctx.fillRect(ox + 0 * u, oy + 7 * u, u, u);
    ctx.fillRect(ox + 9 * u, oy + 7 * u, u, u);

    // --- 2. Bright Golden Yellow Base Fill (#facc15) ---
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ox + 3 * u, oy + 1 * u, 4 * u, u);
    ctx.fillRect(ox + 1 * u, oy + 2 * u, 8 * u, 6 * u);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(ox + 3 * u, oy + 8 * u, 4 * u, u);

    // --- 3. Top-Left Golden & White Shine Highlights ---
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(ox + 3 * u, oy + 1 * u, 3 * u, u);
    ctx.fillRect(ox + 1 * u, oy + 2 * u, 2 * u, u);
    ctx.fillRect(ox + 1 * u, oy + 3 * u, u, 2 * u);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 2 * u, oy + 2 * u, u, u);

    // --- 4. Bottom-Right Warm Amber Shadow Rim ---
    ctx.fillStyle = '#b45309';
    ctx.fillRect(ox + 8 * u, oy + 4 * u, u, 3 * u);
    ctx.fillRect(ox + 7 * u, oy + 7 * u, 2 * u, u);
    ctx.fillRect(ox + 3 * u, oy + 8 * u, 4 * u, u);

    // --- 5. Chicken Feed Pellet in Center of Pellet Coin ---
    ctx.fillStyle = '#451a03';
    ctx.fillRect(ox + 3 * u, oy + 3 * u, 4 * u, 4 * u);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(ox + 3.5 * u, oy + 3.5 * u, 3 * u, 3 * u);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(ox + 4 * u, oy + 4 * u, 2 * u, 2 * u);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(ox + 4 * u, oy + 4 * u, u, u);

    this.coinStampCanvas = c;
    return c;
  }

  public renderCoin(coin: Coin, camera: Camera, time: number) {
    if (coin.collected) return;
    const ctx = this.ctx;
    const sx = Math.round(coin.x - camera.x);
    const sy = Math.round(coin.y - camera.y + Math.sin(time * 4.2 + coin.animOffset) * 3.5);

    if (sx < -24 || sx > this.canvas.width + 24) return;

    const scaleX = 0.85 + Math.cos(time * 3 + coin.animOffset) * 0.25;
    const glowPulse = 0.35 + Math.sin(time * 6 + coin.animOffset) * 0.2;
    const stamp = this.getCoinStampCanvas();

    if (stamp) {
      const drawW = Math.round(24 * scaleX);
      const halfW = Math.round(drawW / 2);
      // Warm double-layered golden coin halo
      ctx.fillStyle = `rgba(251, 191, 36, ${(glowPulse * 0.45).toFixed(2)})`;
      ctx.fillRect(sx - halfW - 5, sy - 16, drawW + 10, 32);
      ctx.fillStyle = `rgba(254, 240, 138, ${glowPulse.toFixed(2)})`;
      ctx.fillRect(sx - halfW - 2, sy - 13, drawW + 4, 26);
      ctx.drawImage(stamp, sx - halfW, sy - 12, drawW, 24);
      // Crisp twinkling specular star glint on upper-left rim
      if (Math.sin(time * 7 + coin.animOffset) > 0.38) {
        const gx = sx - Math.max(2, halfW * 0.4);
        const gy = sy - 7;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(gx) - 1, Math.round(gy) - 3, 2, 6);
        ctx.fillRect(Math.round(gx) - 3, Math.round(gy) - 1, 6, 2);
      }
      return;
    }

    // Headless fallback
    const u = 2.2;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(scaleX, 1);
    ctx.fillStyle = `rgba(250, 204, 21, ${glowPulse.toFixed(2)})`;
    ctx.fillRect(-6 * u, -6 * u, 12 * u, 12 * u);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-4 * u, -4 * u, 8 * u, 8 * u);
    ctx.restore();
  }

  public renderBrushPickup(pickup: BrushPickup, camera: Camera, time: number) {
    if (pickup.taken) return;
    const ctx = this.ctx;
    const sx = Math.round(pickup.x - camera.x);
    const sy = Math.round(pickup.y - camera.y);
    if (sx < -80 || sx > this.canvas.width + 80) return;

    const bob = Math.sin(time * 4.2) * 4;
    ctx.save();

    // Warm golden sunlit beam around the Archaeology Brush on Level 1
    const beam = ctx.createLinearGradient(sx, sy - 92, sx, sy);
    beam.addColorStop(0, 'rgba(250, 204, 21, 0)');
    beam.addColorStop(0.6, 'rgba(250, 204, 21, 0.22)');
    beam.addColorStop(1, 'rgba(251, 146, 60, 0.42)');
    ctx.fillStyle = beam;
    ctx.fillRect(sx - 18, sy - 92, 36, 92);

    // Subtle mossy wooden stand/dirt mound beneath the brush with black cartoon outline
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.ellipse(sx, sy - 2, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.ellipse(sx, sy - 3, 12, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Detailed angled Archaeology Brush (wooden handle, brass ferrule, layered fine bristles)
    ctx.save();
    ctx.translate(sx, sy - 24 + bob);
    ctx.rotate(-0.42 + Math.sin(time * 3) * 0.08);

    // Crisp black cartoon outline around entire brush
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-5, -19, 10, 34);
    ctx.fillRect(-6.5, -12, 13, 10);
    ctx.fillRect(-7.5, -23, 15, 15);
    // Turned cedar wood handle
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-3, -4, 6, 17);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-2, -3, 2, 15);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(1, -3, 2, 15);
    // Brass copper ferrule band with rivet shine
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(-4.5, -10, 9, 6);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-3, -9, 3, 4);
    ctx.fillStyle = '#a16207';
    ctx.fillRect(2, -9, 2, 4);
    // Natural horsehair brush bristles
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(-5.5, -21, 11, 11);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-5.5, -21, 11, 3);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-3, -20, 1.5, 9);
    ctx.fillRect(0, -20, 1.5, 9);
    ctx.fillRect(3, -20, 1.5, 9);
    ctx.restore();

    // Floating sparkle motes
    for (let i = 0; i < 3; i++) {
      const spX = sx + Math.sin(time * 3 + i * 2.1) * 18;
      const spY = sy - 18 - ((time * 24 + i * 14) % 36);
      ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#ffffff';
      ctx.fillRect(Math.round(spX), Math.round(spY), 3, 3);
    }

    // Crisp retro floating pickup sign
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(sx - 48, sy - 64 + bob * 0.4, 96, 17);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx - 48, sy - 64 + bob * 0.4, 96, 17);
    ctx.fillStyle = '#fef08a';
    ctx.font = '700 8px "Silkscreen", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('DIG BRUSH!', sx, sy - 53 + bob * 0.4);

    ctx.restore();
  }

  public renderChest(chest: TreasureChest, camera: Camera, time: number, levelTheme?: LevelConfig['theme']) {
    const ctx = this.ctx;
    const sx = chest.x - camera.x;
    const sy = chest.y - camera.y;

    if (sx < -70 || sx > this.canvas.width + 70) return;

    // 1. BURIED DIG SITE (Excavated with Archaeology Brush instead of regular chests!)
    if (chest.isDigSite) {
      const progress = chest.opened ? 1 : (chest.digProgress ?? 0);
      const isDesert = levelTheme === 'desert';
      const baseX = sx + chest.width / 2;
      const groundY = sy + chest.height;

      ctx.save();
      if (chest.opened) {
        // Neatly brushed hollow excavation crater with scattered sand/soil rim
        ctx.fillStyle = isDesert ? '#92400e' : '#451a03';
        ctx.beginPath();
        ctx.ellipse(baseX, groundY - 3, 21, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isDesert ? '#d97706' : '#78350f';
        ctx.beginPath();
        ctx.ellipse(baseX, groundY - 4, 15, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      // Mound height shrinks smoothly as the player brushes layers away!
      const moundH = Math.max(8, 22 * (1 - progress * 0.55));
      const moundW = 24;

      // Subtle golden/amethyst aura for Netherite Armor buried sites
      const isNetheriteSite = chest.rewardType === 'netherite_armor';
      if (isNetheriteSite) {
        const pulse = 0.25 + Math.sin(time * 5) * 0.14;
        const grad = ctx.createRadialGradient(baseX, groundY - 10, 4, baseX, groundY - 10, 34);
        grad.addColorStop(0, `rgba(192, 132, 252, ${pulse + 0.2})`);
        grad.addColorStop(0.6, `rgba(245, 158, 11, ${pulse})`);
        grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(baseX, groundY - 10, 34, 0, Math.PI * 2);
        ctx.fill();
      }

      // Layered sandy/earthy buried mound with crisp black cartoon outline
      ctx.fillStyle = isDesert ? '#b45309' : '#713f12';
      ctx.beginPath();
      ctx.moveTo(baseX - moundW, groundY);
      ctx.quadraticCurveTo(baseX, groundY - moundH * 1.65, baseX + moundW, groundY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Sunlit upper crust of suspicious sand/dirt
      ctx.fillStyle = isDesert ? '#f59e0b' : '#a16207';
      ctx.beginPath();
      ctx.moveTo(baseX - moundW + 4, groundY - 2);
      ctx.quadraticCurveTo(baseX, groundY - moundH * 1.48, baseX + moundW - 5, groundY - 2);
      ctx.closePath();
      ctx.fill();

      // Sand grains & tiny suspicious pebbles
      ctx.fillStyle = isDesert ? '#fef08a' : '#d6b48c';
      ctx.fillRect(Math.round(baseX - 12), Math.round(groundY - 7), 3, 2);
      ctx.fillRect(Math.round(baseX + 7), Math.round(groundY - 9), 3, 2);
      ctx.fillRect(Math.round(baseX - 2), Math.round(groundY - moundH + 3), 4, 2);

      // Buried artifact / armor corner gradually emerging as player brushes!
      const peekH = 4 + progress * 12;
      ctx.fillStyle = '#09090b';
      ctx.fillRect(Math.round(baseX - 8.5), Math.round(groundY - 5.5 - peekH), 17, Math.round(peekH + 2.5));
      ctx.fillStyle = isNetheriteSite ? '#1c1917' : '#d97706';
      ctx.fillRect(Math.round(baseX - 7), Math.round(groundY - 4 - peekH), 14, Math.round(peekH));
      ctx.fillStyle = isNetheriteSite ? '#c084fc' : '#fde047';
      ctx.fillRect(Math.round(baseX - 5), Math.round(groundY - 3 - peekH), 10, 3);

      // Twinkling excavation glint
      const glint = Math.sin(time * 7 + chest.x) > 0.25;
      if (glint) {
        ctx.fillStyle = isNetheriteSite ? '#e879f9' : '#fef9c3';
        ctx.fillRect(Math.round(baseX + 2), Math.round(groundY - moundH - 4), 2, 7);
        ctx.fillRect(Math.round(baseX - 0.5), Math.round(groundY - moundH - 1.5), 7, 2);
      }

      // Progress bar when partially brushed, or crisp BRUSH prompt
      if (progress > 0.02) {
        const bw = 38;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillRect(Math.round(baseX - bw / 2 - 1), Math.round(sy - 14), bw + 2, 7);
        ctx.fillStyle = isNetheriteSite ? '#c084fc' : '#facc15';
        ctx.fillRect(Math.round(baseX - bw / 2), Math.round(sy - 13), Math.round(bw * progress), 5);
      } else {
        const bobTag = Math.sin(time * 5) * 2;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(Math.round(baseX - 36), Math.round(sy - 20 + bobTag), 72, 14);
        ctx.strokeStyle = isNetheriteSite ? '#c084fc' : '#facc15';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(Math.round(baseX - 36), Math.round(sy - 20 + bobTag), 72, 14);
        ctx.fillStyle = isNetheriteSite ? '#e9d5ff' : '#fef08a';
        ctx.font = '700 7.5px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(isNetheriteSite ? 'DIG RELIC!' : 'BRUSH (X)', baseX, sy - 10 + bobTag);
      }
      ctx.restore();
      return;
    }

    // 2. PECKERIN COAST CORAL CHEST / SWAMP LANDS LUSH CHEST
    if (chest.isRockChest) {
      const isSwamp = levelTheme === 'swamp';
      const bob = Math.sin(time * 3.0) * 1.5;
      const ry = sy + bob;
      ctx.save();

      // Zero-alloc soft glowing aura behind unopened chest
      if (!chest.opened) {
        const pulse = 0.92 + Math.sin(time * 3.4) * 0.08;
        ctx.fillStyle = isSwamp ? 'rgba(132, 204, 22, 0.16)' : 'rgba(45, 212, 191, 0.16)';
        ctx.beginPath();
        ctx.arc(sx + chest.width / 2, ry + 14, 34 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isSwamp ? 'rgba(250, 204, 21, 0.18)' : 'rgba(251, 113, 133, 0.22)';
        ctx.beginPath();
        ctx.arc(sx + chest.width / 2, ry + 14, 22 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      if (isSwamp) {
        // ── WORLD 9: LUSH CHEST (Mossy Bayou Timber, Hanging Vines, Lotus Buds & Firefly Glow!) ──
        // Outer outline & dark ancient moss-wood base
        ctx.fillStyle = '#09090b';
        ctx.fillRect(sx - 3, ry + 5, chest.width + 6, chest.height - 3);
        ctx.fillStyle = '#14532d';
        ctx.fillRect(sx - 1, ry + 7, chest.width + 2, chest.height - 6);
        ctx.fillStyle = '#3f2e21';
        ctx.fillRect(sx, ry + 8, chest.width, chest.height - 8);
        // Warm carved cypress woodgrain plank highlights & recessed seams
        ctx.fillStyle = '#5c4028';
        ctx.fillRect(sx + 2, ry + 11, chest.width - 4, 4);
        ctx.fillRect(sx + 2, ry + 19, chest.width - 4, 3);
        ctx.fillStyle = '#7c5838';
        ctx.fillRect(sx + 3, ry + 11, chest.width - 6, 1.5);
        ctx.fillRect(sx + 3, ry + 19, chest.width - 6, 1.2);
        ctx.fillStyle = '#291c12';
        ctx.fillRect(sx + 1, ry + 16, chest.width - 2, 1.2);
        // Lush gold-olive bronze straps with rivet shine
        ctx.fillStyle = '#a3e635';
        ctx.fillRect(sx + 3, ry + 8, 4, chest.height - 8);
        ctx.fillRect(sx + chest.width - 7, ry + 8, 4, chest.height - 8);
        ctx.fillRect(sx, ry + chest.height - 4, chest.width, 4);
        ctx.fillStyle = '#ecfccb';
        ctx.fillRect(sx + 4, ry + 10, 1.5, 2);
        ctx.fillRect(sx + 4, ry + 18, 1.5, 2);
        ctx.fillRect(sx + chest.width - 6, ry + 10, 1.5, 2);
        ctx.fillRect(sx + chest.width - 6, ry + 18, 1.5, 2);
        ctx.fillStyle = '#65a30d';
        ctx.fillRect(sx + 3, ry + chest.height - 4, 4, 4);
        ctx.fillRect(sx + chest.width - 7, ry + chest.height - 4, 4, 4);

        // Creeping emerald ivy vines & drooping moss draping over corners
        ctx.fillStyle = '#09090b';
        ctx.fillRect(sx - 4, ry + 6, 6, 13);
        ctx.fillRect(sx + chest.width - 2, ry + 7, 6, 14);
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(sx - 3, ry + 7, 4, 11);
        ctx.fillRect(sx + chest.width - 1, ry + 8, 4, 12);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(sx - 2, ry + 7, 2, 5);
        ctx.fillRect(sx + chest.width, ry + 8, 2, 6);
        // Tiny moss pads along lower base
        ctx.fillStyle = '#65a30d';
        ctx.fillRect(sx + 1, ry + chest.height - 7, 7, 3);
        ctx.fillRect(sx + chest.width - 11, ry + chest.height - 6, 8, 3);

        // Glowing golden-amber leaf clasp lock
        ctx.fillStyle = '#facc15';
        ctx.fillRect(sx + chest.width / 2 - 4, ry + 10, 8, 7);
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(sx + chest.width / 2 - 4, ry + 10, 8, 7);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(sx + chest.width / 2 - 2, ry + 12, 4, 3);

        if (chest.opened) {
          // Opened mossy lid with golden-lime spore sunbeam
          ctx.fillStyle = '#166534';
          ctx.beginPath();
          ctx.moveTo(sx, ry + 8);
          ctx.lineTo(sx - 4, ry - 8);
          ctx.lineTo(sx + chest.width + 4, ry - 8);
          ctx.lineTo(sx + chest.width, ry + 8);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.globalAlpha = 0.5 + Math.sin(time * 6) * 0.18;
          ctx.fillStyle = '#bef264';
          ctx.beginPath();
          ctx.moveTo(sx + 4, ry + 10);
          ctx.lineTo(sx - 8, ry - 24);
          ctx.lineTo(sx + chest.width + 8, ry - 24);
          ctx.lineTo(sx + chest.width - 4, ry + 10);
          ctx.closePath();
          ctx.fill();
        } else {
          // Closed domed lush-moss lid with sprouting fern leaves & pink lotus bloom!
          ctx.fillStyle = '#166534';
          ctx.fillRect(sx, ry, chest.width, 11);
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 2;
          ctx.strokeRect(sx, ry, chest.width, 11);
          ctx.fillStyle = '#65a30d';
          ctx.fillRect(sx + 2, ry + 1, chest.width - 4, 4);
          ctx.fillStyle = '#a3e635';
          ctx.fillRect(sx + 4, ry, 4, 11);
          ctx.fillRect(sx + chest.width - 8, ry, 4, 11);
          // Sprouting top fern tuft & blooming lotus bud
          ctx.fillStyle = '#09090b';
          ctx.fillRect(sx + 7, ry - 5, 8, 6);
          ctx.fillRect(sx + 19, ry - 6, 9, 7);
          ctx.fillStyle = '#4ade80';
          ctx.fillRect(sx + 8, ry - 4, 6, 4);
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(sx + 20, ry - 3, 7, 3);
          ctx.fillStyle = '#f472b6';
          ctx.fillRect(sx + 21, ry - 5, 5, 3);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(sx + 22.5, ry - 4, 2, 2);

          // Tiny orbiting firefly pollen speck
          const fpx = sx + chest.width / 2 + Math.cos(time * 2.8) * 20;
          const fpy = ry + 2 + Math.sin(time * 4.2) * 6;
          ctx.fillStyle = '#fef9c3';
          ctx.fillRect(Math.round(fpx), Math.round(fpy), 2.5, 2.5);

          // Floating tag: LUSH CHEST?
          const tagY = Math.round(ry - 24 + Math.sin(time * 4.5) * 2.5);
          ctx.fillStyle = 'rgba(10, 31, 22, 0.92)';
          ctx.fillRect(Math.round(sx - 24), tagY, 84, 15);
          ctx.strokeStyle = '#84cc16';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(Math.round(sx - 24), tagY, 84, 15);
          ctx.fillStyle = '#ecfccb';
          ctx.font = '700 7.5px "Silkscreen", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('LUSH CHEST?', sx + chest.width / 2, tagY + 10.5);
        }

        ctx.restore();
        return;
      }

      // ── WORLD 8: PECKERIN COAST CORAL CHEST ──
      // Weathered sea-driftwood chest body with crisp black cartoon outline & turquoise copper straps
      ctx.fillStyle = '#09090b';
      ctx.fillRect(sx - 3, ry + 5, chest.width + 6, chest.height - 3);
      ctx.fillStyle = '#134e4a';
      ctx.fillRect(sx - 1, ry + 7, chest.width + 2, chest.height - 6);
      ctx.fillStyle = '#0f766e';
      ctx.fillRect(sx, ry + 8, chest.width, chest.height - 8);
      // Weathered teal driftwood plank seams & sunlit bevel highlights
      ctx.fillStyle = '#14b8a6';
      ctx.fillRect(sx + 2, ry + 11, chest.width - 4, 2);
      ctx.fillRect(sx + 2, ry + 19, chest.width - 4, 2);
      ctx.fillStyle = '#042f2e';
      ctx.fillRect(sx + 1, ry + 16, chest.width - 2, 1.2);
      // Reef turquoise metal bands with pearl-sheen brass rivets
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(sx + 3, ry + 8, 4, chest.height - 8);
      ctx.fillRect(sx + chest.width - 7, ry + 8, 4, chest.height - 8);
      ctx.fillRect(sx, ry + chest.height - 4, chest.width, 4);
      ctx.fillStyle = '#ccfbf1';
      ctx.fillRect(sx + 4, ry + 10, 1.5, 2);
      ctx.fillRect(sx + 4, ry + 18, 1.5, 2);
      ctx.fillRect(sx + chest.width - 6, ry + 10, 1.5, 2);
      ctx.fillRect(sx + chest.width - 6, ry + 18, 1.5, 2);

      // Living pink & orange staghorn coral branches growing off the chest corners with black outlines!
      ctx.fillStyle = '#09090b';
      ctx.fillRect(sx - 5.5, ry + 4.5, 6, 13);
      ctx.fillRect(sx - 7.5, ry + 1.5, 6, 8);
      ctx.fillRect(sx + chest.width - 1, ry + 8.5, 6.5, 12);
      ctx.fillRect(sx + chest.width + 0.5, ry + 4.5, 6, 9);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(sx - 4, ry + 6, 4, 10);
      ctx.fillRect(sx - 6, ry + 3, 3, 5);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(sx + chest.width, ry + 10, 4, 9);
      ctx.fillRect(sx + chest.width + 2, ry + 6, 3, 6);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(sx + 1, ry + chest.height - 8, 5, 4);

      // Pearl clasp lock
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(sx + chest.width / 2 - 4, ry + 10, 8, 7);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(sx + chest.width / 2 - 4, ry + 10, 8, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx + chest.width / 2 - 2, ry + 12, 4, 3);

      if (chest.opened) {
        // Opened coral lid with crisp black cartoon outline
        ctx.fillStyle = '#115e59';
        ctx.beginPath();
        ctx.moveTo(sx, ry + 8);
        ctx.lineTo(sx - 4, ry - 8);
        ctx.lineTo(sx + chest.width + 4, ry - 8);
        ctx.lineTo(sx + chest.width, ry + 8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.globalAlpha = 0.55 + Math.sin(time * 7) * 0.2;
        ctx.fillStyle = '#5eead4';
        ctx.beginPath();
        ctx.moveTo(sx + 4, ry + 10);
        ctx.lineTo(sx - 8, ry - 24);
        ctx.lineTo(sx + chest.width + 8, ry - 24);
        ctx.lineTo(sx + chest.width - 4, ry + 10);
        ctx.closePath();
        ctx.fill();
      } else {
        // Closed domed sea-chest lid with black cartoon outline & pink coral polyps
        ctx.fillStyle = '#115e59';
        ctx.fillRect(sx, ry, chest.width, 11);
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx, ry, chest.width, 11);
        ctx.fillStyle = '#14b8a6';
        ctx.fillRect(sx + 2, ry + 1, chest.width - 4, 3);
        ctx.fillStyle = '#2dd4bf';
        ctx.fillRect(sx + 4, ry, 4, 11);
        ctx.fillRect(sx + chest.width - 8, ry, 4, 11);
        ctx.fillStyle = '#09090b';
        ctx.fillRect(sx + 9, ry - 4.5, 5, 5.5);
        ctx.fillRect(sx + 13, ry - 6.5, 5, 7.5);
        ctx.fillRect(sx + 23, ry - 4.5, 5, 5.5);
        ctx.fillStyle = '#fda4af';
        ctx.fillRect(sx + 10, ry - 3, 3, 4);
        ctx.fillRect(sx + 14, ry - 5, 3, 6);
        ctx.fillRect(sx + 24, ry - 3, 3, 4);

        // Floating tag above the Sea Rock Chest
        const tagY = Math.round(ry - 24 + Math.sin(time * 4.5) * 2.5);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(Math.round(sx - 24), tagY, 84, 15);
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(Math.round(sx - 24), tagY, 84, 15);
        ctx.fillStyle = '#fda4af';
        ctx.font = '700 7.5px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('CORAL CHEST?', sx + chest.width / 2, tagY + 10.5);
      }

      ctx.restore();
      return;
    }

    const isShieldChest = chest.rewardType === 'shield';

    // Radiant vertical beacon beam for Shield Chest!
    if (isShieldChest && !chest.opened) {
      ctx.save();
      const beamGrad = ctx.createLinearGradient(0, sy - 140, 0, sy + chest.height);
      beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      beamGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.35)');
      beamGrad.addColorStop(0.9, 'rgba(250, 204, 21, 0.45)');
      beamGrad.addColorStop(1, 'rgba(250, 204, 21, 0.7)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(sx - 10, sy - 140, chest.width + 20, 140 + chest.height);

      // Rotating floating Shield Hologram above the chest
      const shieldHoverY = sy - 28 + Math.sin(time * 4) * 4;
      ctx.translate(sx + chest.width / 2, shieldHoverY);
      
      // Mini shield icon
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.moveTo(-9, -11);
      ctx.lineTo(9, -11);
      ctx.lineTo(9, 2);
      ctx.lineTo(0, 12);
      ctx.lineTo(-9, 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(-7, -9);
      ctx.lineTo(7, -9);
      ctx.lineTo(7, 1);
      ctx.lineTo(0, 10);
      ctx.lineTo(-7, 1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1.5, -6, 3, 3);
      ctx.fillRect(-1, -1, 2, 6);

      // Floating Tag Label (zero shadowBlur)
      ctx.textAlign = 'center';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillStyle = '#09090b';
      ctx.fillText("★ ROYAL SHIELD ★", 1, -17);
      ctx.fillStyle = '#fde047';
      ctx.fillText("★ ROYAL SHIELD ★", 0, -18);
      ctx.restore();
    }

    // Crisp black cartoon outline around regular Treasure Chest
    ctx.fillStyle = '#09090b';
    ctx.fillRect(sx - 2, sy + 6, chest.width + 4, chest.height - 4);
    if (!chest.opened) {
      ctx.fillRect(sx - 2, sy - 2, chest.width + 4, 14);
    }

    ctx.fillStyle = isShieldChest ? '#0f172a' : '#78350f';
    ctx.fillRect(sx, sy + 8, chest.width, chest.height - 8);

    ctx.fillStyle = isShieldChest ? '#38bdf8' : '#f59e0b';
    ctx.fillRect(sx + 3, sy + 8, 4, chest.height - 8);
    ctx.fillRect(sx + chest.width - 7, sy + 8, 4, chest.height - 8);
    ctx.fillRect(sx, sy + chest.height - 4, chest.width, 4);

    ctx.fillStyle = isShieldChest ? '#e0f2fe' : '#facc15';
    ctx.fillRect(sx + chest.width / 2 - 3, sy + 10, 6, 6);
    ctx.fillStyle = '#000000';
    ctx.fillRect(sx + chest.width / 2 - 1, sy + 12, 2, 3);

    if (chest.opened) {
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.moveTo(sx - 2, sy + 9);
      ctx.lineTo(sx - 6, sy - 10);
      ctx.lineTo(sx + chest.width + 6, sy - 10);
      ctx.lineTo(sx + chest.width + 2, sy + 9);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isShieldChest ? '#0284c7' : '#92400e';
      ctx.beginPath();
      ctx.moveTo(sx, sy + 8);
      ctx.lineTo(sx - 4, sy - 8);
      ctx.lineTo(sx + chest.width + 4, sy - 8);
      ctx.lineTo(sx + chest.width, sy + 8);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.globalAlpha = 0.6 + Math.sin(time * 8) * 0.25;
      ctx.fillStyle = isShieldChest ? '#38bdf8' : '#fef08a';
      ctx.beginPath();
      ctx.moveTo(sx + 4, sy + 10);
      ctx.lineTo(sx - 10, sy - 30);
      ctx.lineTo(sx + chest.width + 10, sy - 30);
      ctx.lineTo(sx + chest.width - 4, sy + 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = isShieldChest ? '#0369a1' : '#92400e';
      ctx.fillRect(sx, sy, chest.width, 11);
      ctx.fillStyle = isShieldChest ? '#0284c7' : '#b45309';
      ctx.fillRect(sx + 2, sy + 1, chest.width - 4, 3);
      ctx.fillStyle = isShieldChest ? '#38bdf8' : '#f59e0b';
      ctx.fillRect(sx + 4, sy, 4, 11);
      ctx.fillRect(sx + chest.width - 8, sy, 4, 11);
    }
  }

  // --- Local Friend: Silkie Sam (Quietly sneaks in behind the boss to deliver Royal Shield & Netherite Sword!) ---
  public renderSilkieSam(sam: SilkieSamFriend, camera: Camera, time: number, player?: PlayerState) {
    if (sam.state === 'waiting') return;

    if (sam.state === 'gone') {
      // Even after Sam sneaks away, render dropped shield or sword until picked up!
      if (sam.shieldDropped && !sam.shieldCollected) {
        this.renderDroppedRoyalShield(sam.shieldX, sam.shieldY, camera, time);
      }
      if (sam.swordDropped && !sam.swordCollected && sam.swordX !== undefined && sam.swordY !== undefined) {
        this.renderDroppedNetheriteSword(sam.swordX, sam.swordY, camera, time);
      }
      return;
    }

    const ctx = this.ctx;
    const sx = sam.x - camera.x;
    const sy = sam.y - camera.y;

    // 1. If shield or sword is on the ground, render them
    if (sam.shieldDropped && !sam.shieldCollected) {
      this.renderDroppedRoyalShield(sam.shieldX, sam.shieldY, camera, time);
    }
    if (sam.swordDropped && !sam.swordCollected && sam.swordX !== undefined && sam.swordY !== undefined) {
      this.renderDroppedNetheriteSword(sam.swordX, sam.swordY, camera, time);
    }

    if (sx < -100 || sx > this.canvas.width + 100 || sy < -100 || sy > this.canvas.height + 100) return;

    const isTiptoeing = sam.state === 'flying_in' || sam.state === 'flying_away';
    const isSneakLeaving = sam.state === 'flying_away';
    const hoverBob = isTiptoeing ? Math.abs(Math.sin(time * 9)) * -1.8 : Math.sin(time * 3) * 0.9;

    // Match Silkie Sam's visual size to the player chicken in the boss fight
    // (Player uses PLAYER_VISUAL_SCALE = 0.72 -> ~34.5px adult rooster / ~30.5px adult hen;
    // Sam's local sprite spans 54.3px vertically from crest -31.3 to claws +23.0)
    const playerRefH = player ? (player.standingHeight || player.height) : 30;
    const sizeRatio = Math.max(0.55, Math.min(1.05, playerRefH / 30));
    const samScaleX = 0.65 * (0.5 + 0.5 * sizeRatio);
    const samScaleY = 0.63 * (0.35 + 0.65 * sizeRatio);
    const groundScreenY = sy + 27.5;
    const samOriginY = groundScreenY - 23 * samScaleY + hoverBob;

    ctx.save();
    ctx.translate(sx, samOriginY);

    // Subtle tiptoe crouch tilt so Sam looks stealthy & quiet behind the boss!
    ctx.scale(isSneakLeaving ? -samScaleX : samScaleX, samScaleY);
    ctx.rotate(isTiptoeing ? 0.14 : 0.06);

    // 2. Silkie Sam Character Model
    const isSpeaking = sam.state === 'talk_psst' || sam.state === 'talk_1' || sam.state === 'talk_2' || sam.state === 'talk_3';

    // Ground shadow directly beneath tiptoeing feet
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(2, 23, 18, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle tiny stealth tiptoe dust specks while sneaking quietly
    if (isTiptoeing && Math.sin(time * 12) > 0.35) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.beginPath();
      ctx.arc(-14, 21, 2.2, 0, Math.PI * 2);
      ctx.arc(-19, 19, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    this.drawCartoonOutlined(ctx, 114, 112, 56, 58, (ctx) => {
    // Silkie Tail: Ultra-fluffy cloud puffs (Cloud plumage)
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(-18, -4, 10, 0, Math.PI * 2);
    ctx.arc(-24, -9, 9, 0, Math.PI * 2);
    ctx.arc(-22, 3, 8.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(-17, -4, 9, 0, Math.PI * 2);
    ctx.arc(-23, -8, 8, 0, Math.PI * 2);
    ctx.arc(-21, 2, 7.5, 0, Math.PI * 2);
    ctx.fill();

    // Pure White Fluffy Body: Soft cotton cloud puffs
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.ellipse(0, 3, 19, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(-2, 1, 18, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft feathery cloud puffs around torso
    const bodyPuffs = [
      { x: -12, y: -6, r: 8.5 },
      { x: 0, y: -8, r: 9 },
      { x: 12, y: -6, r: 8.5 },
      { x: -13, y: 6, r: 8 },
      { x: 12, y: 6, r: 8 },
      { x: 0, y: 9, r: 8.5 },
    ];
    bodyPuffs.forEach(bp => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, bp.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Fluffy Wings (Animated Flapping)
    ctx.save();
    ctx.translate(-4, -1);
    ctx.rotate(sam.wingAngle);
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.ellipse(-6, 2, 14, 8, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-5, 0, 12, 6, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Silkie Head - Snowy white plumage
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(10, -9, 11, 0, Math.PI * 2);
    ctx.fill();

    // Dark Slate Face (Iconic Silkie melanistic skin - matches shop portrait)
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(13, -7, 8.5, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glorious Fluffy Silkie Pom-Pom Crest (Crown of clouds with animated speech bounce!)
    const crestBob = isSpeaking ? Math.sin(time * 16) * 1.5 : 0;
    const crestPuffs = [
      [8, -19 + crestBob, 8], [15, -18 + crestBob, 7], [3, -16 + crestBob, 7],
      [10, -24 + crestBob, 6.5], [6, -21 + crestBob, 7], [14, -22 + crestBob, 6],
      [0, -12 + crestBob, 6], [18, -13 + crestBob, 6]
    ];
    crestPuffs.forEach(([px, py, pr]) => {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(px, py, pr + 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    });

    // Walnut / Mulberry Comb under crest
    ctx.fillStyle = '#4a044e';
    ctx.beginPath();
    ctx.ellipse(14, -14, 4, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // SIGNATURE TURQUOISE / SKY-BLUE EARGLOBE (The authentic biological trademark of Silkie chickens!)
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.ellipse(8, -6, 3.8, 4.5, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.arc(7.5, -6.5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Sparkling anime eye with dual catchlights (just like shop portrait)
    const isBlinking = isSpeaking ? (Math.sin(time * 14) > 0.88) : false;
    if (!isBlinking) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(14, -9, 4, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(14.5, -9, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(13.8, -10, 1.1, 0, Math.PI * 2);
      ctx.arc(15.2, -8.2, 0.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(14, -9, 2.8, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }

    // Slate Blue-Black Beak with animated speech chattering
    const mouthFlap = isSpeaking ? Math.abs(Math.sin(time * 20)) * 2.5 : 0;
    ctx.fillStyle = '#0f172a';
    // Upper beak
    ctx.beginPath();
    ctx.moveTo(19, -8);
    ctx.lineTo(28, -5 - mouthFlap * 0.3);
    ctx.lineTo(19, -4);
    ctx.closePath();
    ctx.fill();
    // Lower beak
    ctx.beginPath();
    ctx.moveTo(19, -4 + mouthFlap * 0.5);
    ctx.lineTo(26, -3 + mouthFlap * 0.8);
    ctx.lineTo(19, -1 + mouthFlap);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.fillRect(19, -6, 5, 1);

    // Merchant Red Bowtie & Golden Coin Pin (matching shop profile)
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(4, 2);
    ctx.lineTo(10, 0);
    ctx.lineTo(4, -2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(16, 2);
    ctx.lineTo(10, 0);
    ctx.lineTo(16, -2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(8.5, -1.5, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(9, -1, 1, 1);

    // Authentic Feathered Silkie Shanks & Five-Toed Slate Feet
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.ellipse(0.5, 16, 4.5, 6, 0.12, 0, Math.PI * 2);
    ctx.ellipse(9.5, 16, 4.5, 6, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0.5, 15, 3.6, 5, 0.1, 0, Math.PI * 2);
    ctx.ellipse(9.5, 15, 3.6, 5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    // Fine silky ankle filaments
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-2, 17); ctx.lineTo(-5, 19);
    ctx.moveTo(12, 17); ctx.lineTo(15, 19);
    ctx.stroke();
    // Dark slate-blue melanistic claws
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-2.5, 20, 6, 3);
    ctx.fillRect(6.5, 20, 6, 3);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-1.5, 20.5, 4, 1.5);
    ctx.fillRect(7.5, 20.5, 4, 1.5);

    // If carrying the shield before dropping it:
    if (!sam.shieldDropped) {
      ctx.save();
      ctx.translate(-8, 22);
      this.drawShieldSprite(ctx, 0.9);
      ctx.restore();
    }

    // If carrying the Netherite sword before dropping it:
    if (!sam.swordDropped) {
      ctx.save();
      ctx.translate(14, 20);
      ctx.rotate(0.35);
      this.drawDroppedNetheriteSwordSprite(ctx, 0.85);
      ctx.restore();
    }
    }, 1.5 / samScaleY);

    ctx.restore(); // restore Sam transform

    // 3. UPGRADED DELUXE WHISPER DIALOGUE SPEECH BUBBLE & PROFILE
    if (sam.state === 'talk_psst' || sam.state === 'talk_1' || sam.state === 'talk_2' || sam.state === 'talk_3' || sam.state === 'dropping_shield' || sam.state === 'dropping_sword') {
      let fullText = "here take this";
      if (sam.state === 'talk_psst') {
        fullText = "psst!";
      } else if (sam.state === 'talk_2' || sam.state === 'dropping_sword') {
        fullText = "oh here is a sword";
      } else if (sam.state === 'talk_3') {
        fullText = "good luck!";
      }
      const displayText = fullText.slice(0, sam.dialogueCharIndex);
      const nowSec = Date.now() / 1000;

      ctx.save();
      const bubbleW = Math.max(176, Math.min(284, this.canvas.width - 28));
      ctx.font = '700 10px "Silkscreen", monospace';
      const isTyping = sam.dialogueCharIndex < fullText.length;
      const cursor = (isTyping && Math.floor(Date.now() / 200) % 2 === 0) ? '▮' : '';
      const wrappedSamLines = this.wrapDialogueText(ctx, `“${displayText}${cursor}”`, Math.max(76, bubbleW - 82), 2);
      const bubbleH = wrappedSamLines.length > 1 ? 74 : 64;
      const bx = Math.max(18, Math.min(this.canvas.width - bubbleW - 12, sx + 28));
      const by = Math.max(58, samOriginY - 68);

      this.drawDeluxeSpeechBubbleFrame(ctx, bx, by, bubbleW, bubbleH, 'sam', {
        side: 'left',
        pos: by + bubbleH * 0.5,
      });

      const portSize = 46;
      const portX = bx + 10;
      const portY = by + Math.round((bubbleH - portSize) / 2);
      this.drawSilkieSamPortrait(ctx, portX, portY, portSize, isTyping || sam.state !== 'dropping_sword', nowSec);

      const textX = bx + 66;
      const plaqueLabel = 'SILKIE SAM • ALLY';
      ctx.font = '700 8px "Silkscreen", monospace';
      const plaqueW = Math.max(40, Math.min(bubbleW - 76, ctx.measureText(plaqueLabel).width + 12));
      const plaqueY = by + 9;

      ctx.fillStyle = '#0c4a6e';
      ctx.beginPath();
      ctx.roundRect(textX - 2, plaqueY, plaqueW, 14, 4);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.fillStyle = '#e0f2fe';
      ctx.textAlign = 'left';
      ctx.fillText(plaqueLabel, textX + 4, plaqueY + 10);

      ctx.font = '700 10px "Silkscreen", monospace';
      wrappedSamLines.forEach((line, idx) => {
        const ly = by + 39 + idx * 13;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.fillText(line, textX + 1, ly + 1);
        ctx.fillStyle = '#fef08a';
        ctx.fillText(line, textX, ly);
      });

      ctx.restore();
    }
  }

  // Render Dropped Royal Shield on the platform
  private renderDroppedRoyalShield(shieldX: number, shieldY: number, camera: Camera, time: number) {
    const ctx = this.ctx;
    const sx = shieldX - camera.x;
    const sy = shieldY - camera.y;

    if (sx < -80 || sx > this.canvas.width + 80) return;

    ctx.save();

    // 1. Radiant Celestial Beacon Light Pillar
    const beamGrad = ctx.createLinearGradient(0, sy - 130, 0, sy + 10);
    beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    beamGrad.addColorStop(0.4, 'rgba(56, 189, 248, 0.28)');
    beamGrad.addColorStop(0.85, 'rgba(250, 204, 21, 0.42)');
    beamGrad.addColorStop(1, 'rgba(250, 204, 21, 0.75)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(sx - 16, sy - 130, 32, 140);

    // Ground platform bounce shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 12, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bobbing hover motion
    const hover = Math.sin(time * 5) * 4;
    ctx.translate(sx, sy + hover);

    // Draw the Royal Shield Model
    this.drawShieldSprite(ctx, 1.2);

    // Floating item badge tag (zero shadowBlur)
    ctx.textAlign = 'center';
    ctx.font = '700 10px "Silkscreen", monospace';
    ctx.fillStyle = '#09090b';
    ctx.fillText('★ ROYAL SHIELD ★', 1, -21);
    ctx.fillStyle = '#fde047';
    ctx.fillText('★ ROYAL SHIELD ★', 0, -22);
    ctx.font = '700 8px monospace';
    ctx.fillStyle = '#09090b';
    ctx.fillText('WALK OVER TO EQUIP', 1, -10);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('WALK OVER TO EQUIP', 0, -11);

    // Rising sparkle particles
    for (let i = 0; i < 4; i++) {
      const spkY = -((time * 30 + i * 16) % 45);
      const spkX = Math.sin(time * 4 + i * 2) * 12;
      ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#fde047';
      ctx.fillRect(spkX, spkY, 2.5, 2.5);
    }

    ctx.restore();
  }

  // Core Royal Shield Kite Artwork (shared by Boss Level shield, dropped shield, and Level 31 Falcon snatch!)
  private _drawRoyalShieldBody(ctx: CanvasRenderingContext2D) {
    // Outer Gilded Golden Dragon Rim
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath();
    ctx.moveTo(-11, -13);
    ctx.lineTo(11, -13);
    ctx.lineTo(11, 2);
    ctx.lineTo(0, 15);
    ctx.lineTo(-11, 2);
    ctx.closePath();
    ctx.fill();

    // Gilded Edge Highlight
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(-10, -12);
    ctx.lineTo(10, -12);
    ctx.lineTo(10, 1);
    ctx.lineTo(0, 14);
    ctx.lineTo(-10, 1);
    ctx.closePath();
    ctx.fill();

    // Royal Azure Sapphire Field
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(-8, -10);
    ctx.lineTo(8, -10);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 11);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(6, -8);
    ctx.lineTo(6, -1);
    ctx.lineTo(0, 9);
    ctx.lineTo(-6, -1);
    ctx.closePath();
    ctx.fill();

    // Golden Heraldic Rooster Emblem on Shield
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Crown crest
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-2, -7, 4, 2.5);
    // Beak
    ctx.fillStyle = '#f97316';
    ctx.fillRect(1.5, -3, 2.5, 1.5);

    // Diamond Star Flash in center
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1, -3, 2, 2);
  }

  // Draw Royal Shield Kite Sprite (cached static stamp — 1 blit forever!)
  private drawShieldSprite(ctx: CanvasRenderingContext2D, scale: number = 1) {
    const s = Math.max(0.5, Math.abs(scale));
    const bw = Math.ceil(36 * s);
    const bh = Math.ceil(42 * s);
    this.drawCachedOutlinedStamp(
      ctx,
      `shield_kite_${Math.round(s * 10)}`,
      bw,
      bh,
      Math.ceil(18 * s),
      Math.ceil(20 * s),
      (octx) => {
        octx.save();
        octx.scale(scale, scale);
        this._drawRoyalShieldBody(octx);
        octx.restore();
      },
      1.7
    );
  }

  // Render Dropped Iron Sword on the platform (delivered by Silkie Sam!)
  private renderDroppedNetheriteSword(swordX: number, swordY: number, camera: Camera, time: number) {
    const ctx = this.ctx;
    const sx = swordX - camera.x;
    const sy = swordY - camera.y;

    if (sx < -80 || sx > this.canvas.width + 80) return;

    ctx.save();

    // 1. Crisp 8-bit Forged Steel Light Pillar
    const beamGrad = ctx.createLinearGradient(0, sy - 130, 0, sy + 10);
    beamGrad.addColorStop(0, 'rgba(226, 232, 240, 0)');
    beamGrad.addColorStop(0.4, 'rgba(226, 232, 240, 0.28)');
    beamGrad.addColorStop(0.85, 'rgba(148, 163, 184, 0.42)');
    beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0.72)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(Math.round(sx - 16), Math.round(sy - 130), 32, 140);

    // Pixelated ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fillRect(Math.round(sx - 16), Math.round(sy + 12), 32, 6);
    ctx.fillRect(Math.round(sx - 12), Math.round(sy + 11), 24, 8);

    // Bobbing hover motion (stepped pixel rhythm)
    const hover = Math.round(Math.sin(time * 5.5) * 4);
    ctx.translate(Math.round(sx), Math.round(sy + hover));

    // Draw the Iron Sword Model tilted in glory
    ctx.save();
    ctx.rotate(-0.5);
    this.drawDroppedNetheriteSwordSprite(ctx, 1.25);
    ctx.restore();

    // Floating 8-bit item badge tag
    ctx.textAlign = 'center';
    ctx.font = '700 10px "Silkscreen", monospace';
    ctx.fillStyle = '#000000';
    ctx.fillText('★ IRON SWORD ★', 2, -20);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('★ IRON SWORD ★', 0, -22);
    ctx.font = '700 8px "Silkscreen", monospace';
    ctx.fillStyle = '#000000';
    ctx.fillText('WALK OVER TO EQUIP', 1, -10);
    ctx.fillStyle = '#fde047';
    ctx.fillText('WALK OVER TO EQUIP', 0, -11);

    // Rising forged steel sparkle pixels
    for (let i = 0; i < 4; i++) {
      const spkY = -Math.round((time * 30 + i * 16) % 45);
      const spkX = Math.round(Math.sin(time * 4 + i * 2) * 12);
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#cbd5e1';
      ctx.fillRect(spkX, spkY, 3, 3);
    }

    ctx.restore();
  }

  // Core Forged Iron Sword Artwork (shared by Level 30 boss drop and Level 31 Falcon snatch!)
  private _drawIronSwordBody(ctx: CanvasRenderingContext2D) {
    // Leather-wrapped hilt with brass wire bands
    ctx.fillStyle = '#451a03';
    ctx.fillRect(-2, 7, 4, 11);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-2, 9, 4, 2);
    ctx.fillRect(-2, 13, 4, 2);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-1, 9, 2, 1);
    ctx.fillRect(-1, 13, 2, 1);

    // Forged Iron Pommel
    ctx.fillStyle = '#334155';
    ctx.fillRect(-4, 17, 8, 5);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-3, 18, 6, 3);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-2, 18, 2, 1);

    // Heavy Forged Iron Crossguard
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-11, 4, 22, 4);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-10, 5, 20, 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-9, 5, 18, 1);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-1, 4, 2, 4);

    // Double-Edged Tempered Iron Blade (crisp 8-bit pixel shading)
    const bladeLen = 32;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-5, -bladeLen + 4, 10, bladeLen);

    // Left steel shadow bevel
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-4, -bladeLen + 4, 4, bladeLen);

    // Right polished steel bevel
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, -bladeLen + 4, 4, bladeLen);

    // Razor-bright edge highlight
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, -bladeLen + 4, 2, bladeLen);

    // Central iron fuller groove
    ctx.fillStyle = '#475569';
    ctx.fillRect(-1, -bladeLen + 7, 2, bladeLen - 7);

    // Stepped 8-bit pointed tip
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-4, -bladeLen + 1, 8, 3);
    ctx.fillRect(-3, -bladeLen - 2, 6, 3);
    ctx.fillRect(-1, -bladeLen - 5, 2, 3);

    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-3, -bladeLen + 2, 6, 2);
    ctx.fillRect(-2, -bladeLen - 1, 4, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, -bladeLen - 3, 2, 5);

    // Crisp metallic specular pixel glints
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(1, -bladeLen + 12, 2, 2);
    ctx.fillRect(-2, -bladeLen + 21, 2, 2);
  }

  // Draw Handcrafted 8-Bit Iron Sword Sprite (cached static stamp — 1 blit forever!)
  private drawDroppedNetheriteSwordSprite(ctx: CanvasRenderingContext2D, scale: number = 1) {
    ctx.save();
    ctx.scale(scale, scale);

    this.drawCachedOutlinedStamp(ctx, 'iron_sword_prop', 36, 76, 18, 46, (octx) => {
      this._drawIronSwordBody(octx);
    }, 1.8);

    ctx.restore();
  }

  // --- Hazards: Volcano, Boulder, Thundercloud (Styled & Detailed) ---

  public renderVolcano(v: VolcanoHazard, camera: Camera) {
    const ctx = this.ctx;
    const sx = v.x - camera.x;
    const sy = v.y - camera.y;

    if (sx < -80 || sx > this.canvas.width + 80) return;

    const styleIdx = ((v.styleVariant ?? this.hashVariant(v.id, 3)) % 3 + 3) % 3;
    const styles = [
      // 0: Obsidian & Arterial Crimson Magma Vent
      {
        base: '#18181b',
        mid: '#27272a',
        ridge: '#3f3f46',
        crust: '#52525b',
        veinCold: '#7f1d1d',
        veinHot: '#ef4444',
        veinBright: '#fb923c',
        rimCold: '#991b1b',
        rimHot: '#f97316',
        coreHot: '#fef08a',
        aura: 'rgba(239, 68, 68, 0.45)',
        smoke: 'rgba(113, 113, 122, 0.78)',
        blobOuter: 'rgba(239, 68, 68, 0.82)',
      },
      // 1: Basalt & Sulfur-Amber Caldera Vent
      {
        base: '#231812',
        mid: '#3b261c',
        ridge: '#573726',
        crust: '#ca8a04',
        veinCold: '#92400e',
        veinHot: '#f59e0b',
        veinBright: '#fde047',
        rimCold: '#b45309',
        rimHot: '#facc15',
        coreHot: '#ffffff',
        aura: 'rgba(245, 158, 11, 0.48)',
        smoke: 'rgba(161, 138, 102, 0.76)',
        blobOuter: 'rgba(245, 158, 11, 0.85)',
      },
      // 2: Scorched Slate & Magma-Rose Vent
      {
        base: '#171526',
        mid: '#26233d',
        ridge: '#3c375c',
        crust: '#6d28d9',
        veinCold: '#881337',
        veinHot: '#f43f5e',
        veinBright: '#fda4af',
        rimCold: '#9f1239',
        rimHot: '#fb7185',
        coreHot: '#fff1f2',
        aura: 'rgba(244, 63, 94, 0.46)',
        smoke: 'rgba(124, 115, 155, 0.75)',
        blobOuter: 'rgba(244, 63, 94, 0.82)',
      },
    ];
    const pal = styles[styleIdx];

    // Peaceful mode: Dead / Dormant Extinct Volcano
    if (v.isDead) {
      ctx.fillStyle = pal.base;
      ctx.beginPath();
      ctx.moveTo(sx - 5, sy + v.height);
      ctx.lineTo(sx + 10, sy);
      ctx.lineTo(sx + v.width - 10, sy);
      ctx.lineTo(sx + v.width + 5, sy + v.height);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.fillStyle = pal.mid;
      ctx.fillRect(sx + 4, sy + v.height * 0.45, v.width - 8, v.height * 0.55);

      ctx.fillStyle = '#15803d';
      ctx.fillRect(sx + 12, sy + 10, 10, 6);
      ctx.fillRect(sx + v.width - 22, sy + Math.round(v.height * 0.45), 12, 7);

      ctx.fillStyle = '#292524';
      ctx.fillRect(sx + 10, sy, v.width - 20, 6);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(sx + 10, sy, v.width - 20, 6);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(sx + 14, sy - 2, v.width - 28, 2);
      return;
    }

    const isHot = v.state === 'warning' || v.state === 'erupting';

    // 1. Stepped medium volcanic cone silhouette with chunky basalt shoulders & black cartoon outline
    ctx.fillStyle = pal.base;
    ctx.beginPath();
    ctx.moveTo(sx - 6, sy + v.height);
    ctx.lineTo(sx + 4, sy + v.height * 0.42);
    ctx.lineTo(sx + 11, sy);
    ctx.lineTo(sx + v.width - 11, sy);
    ctx.lineTo(sx + v.width - 4, sy + v.height * 0.42);
    ctx.lineTo(sx + v.width + 6, sy + v.height);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Faceted rock ribs for depth
    ctx.fillStyle = pal.mid;
    ctx.beginPath();
    ctx.moveTo(sx + 6, sy + v.height);
    ctx.lineTo(sx + 16, sy + 6);
    ctx.lineTo(sx + v.width * 0.48, sy + v.height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.ridge;
    ctx.beginPath();
    ctx.moveTo(sx + v.width * 0.55, sy + v.height);
    ctx.lineTo(sx + v.width - 15, sy + 7);
    ctx.lineTo(sx + v.width - 5, sy + v.height);
    ctx.closePath();
    ctx.fill();

    // Mineral / sulfur crust shelves on medium slopes
    ctx.fillStyle = pal.crust;
    ctx.fillRect(sx + 8, sy + Math.round(v.height * 0.52), 8, 4);
    ctx.fillRect(sx + v.width - 16, sy + Math.round(v.height * 0.36), 7, 4);

    // 2. Glowing arterial magma veins snaking up the vent
    ctx.strokeStyle = isHot ? pal.veinHot : pal.veinCold;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx + v.width * 0.34, sy + 7);
    ctx.lineTo(sx + v.width * 0.42, sy + v.height * 0.48);
    ctx.lineTo(sx + v.width * 0.28, sy + v.height - 2);
    ctx.stroke();

    ctx.strokeStyle = isHot ? pal.veinBright : pal.rimCold;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx + v.width * 0.66, sy + 7);
    ctx.lineTo(sx + v.width * 0.57, sy + v.height * 0.44);
    ctx.lineTo(sx + v.width * 0.72, sy + v.height - 2);
    ctx.stroke();

    // 3. Stepped boiling caldera rim with crisp black cartoon outline
    ctx.fillStyle = pal.base;
    ctx.fillRect(sx + 9, sy - 1, v.width - 18, 9);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx + 9, sy - 1, v.width - 18, 9);
    ctx.fillStyle = isHot ? pal.rimHot : pal.rimCold;
    ctx.fillRect(sx + 12, sy + 1, v.width - 24, 6);
    ctx.fillStyle = isHot ? pal.coreHot : pal.veinCold;
    ctx.fillRect(sx + 16, sy + 2, v.width - 32, 3);

    // 4. Warning heat halo & sulfur smoke plumes
    if (v.state === 'warning') {
      ctx.fillStyle = pal.aura;
      ctx.beginPath();
      ctx.arc(sx + v.width / 2, sy - 6, 18 + (v.height - 36) * 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.smoke;
      ctx.beginPath();
      ctx.arc(sx + v.width / 2 - 6, sy - 18, 10, 0, Math.PI * 2);
      ctx.arc(sx + v.width / 2 + 7, sy - 27, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = pal.coreHot;
      ctx.fillRect(sx + v.width / 2 - 3, sy - 14, 3, 3);
      ctx.fillRect(sx + v.width / 2 + 8, sy - 33, 3, 3);
    }

    // 5. Eruption lip flare
    if (v.state === 'erupting') {
      ctx.fillStyle = pal.coreHot;
      ctx.fillRect(sx + 13, sy - 6, v.width - 26, 9);
      ctx.fillStyle = pal.rimHot;
      ctx.fillRect(sx + 9, sy - 2, v.width - 18, 4);
    }

    // 6. Render flying magma blobs smoothly with crisp black cartoon outline!
    if (v.lavaParticles && v.lavaParticles.length > 0) {
      v.lavaParticles.forEach(lp => {
        const lx = lp.x - camera.x;
        const ly = lp.y - camera.y;

        ctx.fillStyle = lp.life > 0.4 ? pal.blobOuter : 'rgba(220, 38, 38, 0.55)';
        ctx.beginPath();
        ctx.arc(lx, ly, lp.radius + 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = lp.life > 0.5 ? '#ffffff' : (lp.life > 0.25 ? pal.coreHot : pal.veinHot);
        ctx.beginPath();
        ctx.arc(lx, ly, lp.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    }
  }

  public renderBoulder(b: BoulderHazard, camera: Camera, levelTheme?: LevelConfig['theme']) {
    if (b.respawnTimer > 0) return;
    const ctx = this.ctx;
    const sx = b.x - camera.x;
    const sy = b.y - camera.y;

    // Render Temple Trap Dropper overhead in World 4 and World 5
    if (b.hasTrapDropper) {
      const trapX = (b.trapDropperX ?? b.startX) - camera.x;
      const trapY = (b.trapDropperY ?? (b.startY - 190)) - camera.y;

      if (trapX > -80 && trapX < this.canvas.width + 80) {
        ctx.save();
        const isSnowy = levelTheme === 'snowy' || levelTheme === 'storm';

        // 1. Temple Stone Chute Structure with crisp black cartoon outline
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(trapX - 34, trapY - 24, 68, 30);
        ctx.fillStyle = '#292524';
        ctx.fillRect(trapX - 30, trapY - 20, 60, 24);
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 2.4;
        ctx.strokeRect(trapX - 34, trapY - 24, 68, 30);

        if (isSnowy) {
          // World 5: Temple trap with wooden supports & tarp covered in snow and ice!
          // Heavy timber crossbeams
          ctx.fillStyle = '#451a03';
          ctx.fillRect(trapX - 36, trapY - 14, 72, 8);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(trapX - 34, trapY - 12, 68, 4);
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1.8;
          ctx.strokeRect(trapX - 36, trapY - 14, 72, 8);

          // Heavy temple tarp / canopy draped over the trap
          ctx.fillStyle = '#1e293b'; // weathered heavy canvas tarp
          ctx.beginPath();
          ctx.moveTo(trapX - 42, trapY - 10);
          ctx.lineTo(trapX + 42, trapY - 10);
          ctx.lineTo(trapX + 38, trapY + 14);
          ctx.lineTo(trapX - 38, trapY + 14);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 2.2;
          ctx.stroke();

          // Thick snow drifts piled on top of the tarp
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(trapX - 42, trapY - 14, 84, 6);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(trapX - 42, trapY - 16, 84, 4);
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1.8;
          ctx.strokeRect(trapX - 42, trapY - 16, 84, 8);
          for (let sxPos = trapX - 38; sxPos <= trapX + 34; sxPos += 12) {
            ctx.beginPath();
            ctx.arc(sxPos + 4, trapY - 16, 4, 0, Math.PI * 2);
            ctx.fill();
          }

          // Glistening hanging icicles on the temple tarp hem!
          for (let i = 0; i < 7; i++) {
            const icicleX = trapX - 32 + i * 10;
            const icicleLen = 7 + ((i * 5) % 9);
            ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
            ctx.beginPath();
            ctx.moveTo(icicleX, trapY + 14);
            ctx.lineTo(icicleX + 2.5, trapY + 14 + icicleLen);
            ctx.lineTo(icicleX + 5, trapY + 14);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#09090b';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(icicleX + 1, trapY + 14);
            ctx.lineTo(icicleX + 2.5, trapY + 14 + icicleLen - 1);
            ctx.lineTo(icicleX + 3.5, trapY + 14);
            ctx.closePath();
            ctx.fill();
          }
        } else {
          // World 4: Ancient jungle temple stone carved gargoyle/serpent trap
          ctx.fillStyle = '#064e3b';
          ctx.fillRect(trapX - 34, trapY - 26, 68, 6);
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1.8;
          ctx.strokeRect(trapX - 34, trapY - 26, 68, 6);
          // Carved teeth on chute with black cartoon outlines
          ctx.fillStyle = '#e7e5e4';
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1.6;
          for (let t = trapX - 26; t < trapX + 26; t += 10) {
            ctx.beginPath();
            ctx.moveTo(t, trapY + 4);
            ctx.lineTo(t + 4, trapY + 12);
            ctx.lineTo(t + 8, trapY + 4);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
          // Hanging jungle vines
          ctx.strokeStyle = '#15803d';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(trapX - 28, trapY + 2);
          ctx.bezierCurveTo(trapX - 32, trapY + 16, trapX - 24, trapY + 24, trapX - 30, trapY + 36);
          ctx.moveTo(trapX + 28, trapY + 2);
          ctx.bezierCurveTo(trapX + 34, trapY + 14, trapX + 26, trapY + 22, trapX + 32, trapY + 34);
          ctx.stroke();
        }

        // 2. Trap doors / Hatch mechanism
        if (!b.triggered) {
          // Trap doors firmly closed with iron latch
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(trapX - 24, trapY + 4, 48, 6);
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(trapX - 24, trapY + 4, 48, 6);
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(trapX - 4, trapY + 3, 8, 8); // Gold trigger pin
          ctx.strokeRect(trapX - 4, trapY + 3, 8, 8);
        } else {
          // Trap doors swung wide open downward!
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(trapX - 26, trapY + 4, 6, 20);
          ctx.fillRect(trapX + 20, trapY + 4, 6, 20);
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(trapX - 26, trapY + 4, 6, 20);
          ctx.strokeRect(trapX + 20, trapY + 4, 6, 20);
        }

        ctx.restore();
      }
    }

    if (sx < -50 || sx > this.canvas.width + 50) return;

    // Falling warning target arrow with crisp black cartoon outline
    if (b.isFalling && b.warningTimer > 0) {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(sx - 2, 20, 4, 32);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 2, 20, 4, 32);
      ctx.beginPath();
      ctx.moveTo(sx - 9, 52);
      ctx.lineTo(sx + 9, 52);
      ctx.lineTo(sx, 66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pulsing impact beacon on ground
      ctx.fillStyle = 'rgba(239, 68, 68, 0.4)';
      ctx.beginPath();
      ctx.ellipse(sx, b.y - camera.y + b.radius, b.radius * 1.2, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(b.rotation);

    // 1. Granite rock body with multi-tone depth
    ctx.fillStyle = '#44403c'; // stone shadow
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#78716c'; // lit granite face
    ctx.beginPath();
    ctx.arc(-b.radius * 0.15, -b.radius * 0.15, b.radius * 0.85, 0, Math.PI * 2);
    ctx.fill();

    // 2. Bold ink-black cartoon outline & chiseled crags
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Internal fracture lines
    ctx.strokeStyle = '#292524';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-b.radius * 0.6, -b.radius * 0.3);
    ctx.lineTo(-b.radius * 0.1, 0);
    ctx.lineTo(-b.radius * 0.4, b.radius * 0.6);
    ctx.moveTo(0, -b.radius * 0.7);
    ctx.lineTo(b.radius * 0.4, -b.radius * 0.2);
    ctx.lineTo(b.radius * 0.6, b.radius * 0.4);
    ctx.stroke();

    // 3. Mossy / Mineral patches
    ctx.fillStyle = '#15803d'; // rich moss patina
    ctx.fillRect(-b.radius * 0.5, -b.radius * 0.5, 7, 5);
    ctx.fillRect(b.radius * 0.2, b.radius * 0.3, 8, 6);

    // Specular mineral glint
    ctx.fillStyle = '#e7e5e4';
    ctx.fillRect(-b.radius * 0.3, -b.radius * 0.6, 3, 3);

    ctx.restore();
  }

  public renderThundercloud(th: ThundercloudHazard, camera: Camera, time: number) {
    const ctx = this.ctx;
    const sx = th.x - camera.x;
    const sy = th.y - camera.y;
    const tx = th.targetX - camera.x;
    const ty = th.targetY - camera.y;

    if (sx < -110 || sx > this.canvas.width + 110) return;

    // Peaceful mode: Thunderclouds turn into beautiful, harmless normal clouds!
    if (th.isPeaceful || th.isNormal) {
      ctx.save();
      ctx.fillStyle = '#f8fafc';
      this.drawFluffyCloud(sx - th.width / 2, sy, th.width);
      ctx.fillStyle = '#e2e8f0';
      this.drawFluffyCloud(sx - th.width * 0.4, sy - 5, th.width * 0.8);
      ctx.fillStyle = '#bae6fd';
      this.drawFluffyCloud(sx - th.width * 0.22, sy + 3, th.width * 0.45);
      ctx.restore();
      return;
    }

    const sp = {
      // Stormfront Charcoal Cloud & Bright Yellow Lightning
      base: '#111c24',
      baseFlash: '#2d4554',
      top: '#1b2e3b',
      topFlash: '#426175',
      belly: '#eab308',
      rain: 'rgba(253, 224, 71, 0.24)',
      boltGlow: 'rgba(250, 204, 21, 0.8)',
      boltMid: '#facc15',
      boltCore: '#fef08a',
      warnRing: '#facc15',
      warnFill: 'rgba(250, 204, 21, 0.26)',
      spark: '#fde047',
    };

    // 1. Multi-layered stormy anvil cloud with distinct color & size
    const flash = th.state === 'striking' || (th.state === 'warning' && Math.sin(time * 22) > 0.45);
    ctx.fillStyle = flash ? sp.baseFlash : sp.base;
    this.drawFluffyCloud(sx - th.width / 2, sy, th.width);

    // Towering upper thunderhead
    ctx.fillStyle = flash ? sp.topFlash : sp.top;
    this.drawFluffyCloud(sx - th.width * 0.42, sy - 7, th.width * 0.84);

    // Charged glowing underbelly seam
    ctx.fillStyle = flash ? sp.boltMid : sp.belly;
    ctx.globalAlpha = flash ? 0.85 : 0.45;
    ctx.fillRect(sx - th.width * 0.34, sy + 16, th.width * 0.68, 4);
    ctx.globalAlpha = 1;

    // Ambient rain sheets falling beneath the cloud
    ctx.strokeStyle = sp.rain;
    ctx.lineWidth = 1.2;
    for (let rx = sx - th.width * 0.4; rx < sx + th.width * 0.4; rx += 13) {
      const dropY = sy + 24 + ((time * 125 + rx * 3) % 44);
      ctx.beginPath();
      ctx.moveTo(rx, dropY);
      ctx.lineTo(rx - 2, dropY + 6);
      ctx.stroke();
    }

    // 2. Warning Phase: Pre-strike static crackles & color-matched ground reticle
    if (th.state === 'warning') {
      const pulse = 0.45 + Math.sin(time * 20) * 0.35;
      ctx.save();

      // Dancing static tendrils under the cloud belly
      ctx.strokeStyle = sp.spark;
      ctx.lineWidth = 2;
      for (let f = -1; f <= 1; f++) {
        const bx = sx + f * (th.width * 0.22);
        const zig = Math.sin(time * 38 + f * 4) * 7;
        ctx.beginPath();
        ctx.moveTo(bx, sy + 18);
        ctx.lineTo(bx + zig, sy + 32);
        ctx.lineTo(bx - zig * 0.5, sy + 44);
        ctx.stroke();
      }

      ctx.globalAlpha = pulse;
      // Electric guide beam
      ctx.strokeStyle = sp.warnRing;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(tx, sy + 28);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      // Double concentric hazard reticle rings scaled to cloud width
      const ringRx = Math.max(26, Math.round(th.width * 0.46));
      ctx.fillStyle = sp.warnFill;
      ctx.beginPath();
      ctx.ellipse(tx, ty, ringRx, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = sp.warnRing;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(tx, ty, ringRx * 0.55, 5.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Redesigned Multi-Branch Forked Lightning Bolt Effect!
    if (th.state === 'striking') {
      ctx.save();
      const startY = sy + 18;
      const totalH = Math.max(40, ty - startY);
      const jitterStep = Math.floor(time * 28);
      const pts: { x: number; y: number }[] = [{ x: tx, y: startY }];
      const segments = 6;
      const boltSeed = this.hashVariant(th.id, 7);
      for (let i = 1; i < segments; i++) {
        const frac = i / segments;
        const swing = Math.sin(jitterStep * 2.7 + i * 3.1 + boltSeed * 1.9) * (16 + (th.width - 54) * 0.14);
        pts.push({ x: tx + swing, y: startY + totalH * frac });
      }
      pts.push({ x: tx, y: ty });

      // Cloud-base electrical discharge orb
      ctx.fillStyle = sp.boltGlow;
      ctx.beginPath();
      ctx.arc(tx, startY + 2, 16, 0, Math.PI * 2);
      ctx.fill();

      // Outer plasma halo trunk + crisp ink-black cartoon outline behind lightning bolt
      ctx.lineCap = 'square';
      ctx.lineJoin = 'miter';
      ctx.strokeStyle = sp.boltGlow;
      ctx.lineWidth = 14 + (th.width > 75 ? 4 : 0);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 10.5;
      ctx.stroke();

      // Mid colored electric lightning trunk
      ctx.strokeStyle = sp.boltMid;
      ctx.lineWidth = 7;
      ctx.stroke();

      // Blinding white jagged bolt core
      ctx.strokeStyle = sp.boltCore;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Forked branching side arcs splitting off mid-air!
      const branchIndices = [1, 2, 4];
      branchIndices.forEach((bIdx, n) => {
        const origin = pts[bIdx];
        if (!origin) return;
        const dir = n % 2 === 0 ? 1 : -1;
        const midX = origin.x + dir * (16 + ((jitterStep + n * 7) % 12));
        const midY = origin.y + totalH * 0.11;
        const endX = midX + dir * (14 + ((jitterStep * 3 + n) % 14));
        const endY = midY + totalH * 0.12;

        ctx.strokeStyle = sp.boltGlow;
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(midX, midY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 4.2;
        ctx.stroke();

        ctx.strokeStyle = sp.boltCore;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      });

      // Electrified shockwave rings & radial sparks on ground impact
      const impactRx = Math.max(34, Math.round(th.width * 0.55));
      ctx.fillStyle = sp.boltGlow;
      ctx.beginPath();
      ctx.ellipse(tx, ty, impactRx, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = sp.boltCore;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(tx, ty, impactRx * 0.65, 7, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Sizzling ground spark spikes
      ctx.strokeStyle = sp.spark;
      ctx.lineWidth = 2;
      for (let s = 0; s < 6; s++) {
        const angle = -Math.PI + (s + 0.5) * (Math.PI / 6);
        const len = 14 + ((jitterStep + s * 5) % 14);
        ctx.beginPath();
        ctx.moveTo(tx + Math.cos(angle) * 10, ty - 2);
        ctx.lineTo(tx + Math.cos(angle) * (10 + len), ty - 2 + Math.sin(angle) * len);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // --- Enemies (Wolf, Fox, Bear): High Fidelity Pixel Art Models & Animations ---

  // ================= SHARED ENEMY SPRITE MODELS (COMBAT & BACKGROUND) =================
  // Ensures every enemy in the background looks 100% identical to the enemies fought in combat!

  private hashVariant(id: string, count: number): number {
    let h = 2166136261;
    for (let i = 0; i < id.length; i++) {
      h ^= id.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h) % count;
  }

  public drawWolfSprite(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    facingLeft: boolean,
    animTimer: number,
    scale: number = 1,
    variantIndex: number = 0,
    isInfected: boolean = false
  ) {
    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil((width + 48) * s);
    const bh = Math.ceil((height + 44) * s);
    const thickness = Math.max(1.5, Math.min(2.5, 1.65 * Math.sqrt(s)));
    if (this.lastRenderTime > 0) {
      const period = (Math.PI * 2) / 12; // Exact walk cycle period (0.5236s -> 22.9 FPS)
      const norm = ((animTimer % period) + period) % period;
      const frameIdx = Math.floor((norm / period) * 12) % 12;
      const qTime = (frameIdx / 12) * period;
      const baseKey = `wolf_${Math.round(width)}_${Math.round(height)}_${facingLeft ? 1 : 0}_${((variantIndex % 4) + 4) % 4}_${isInfected ? 1 : 0}_${Math.round(s * 6)}`;
      ctx.save();
      ctx.translate(0, -Math.abs(Math.sin(animTimer * 12)) * 0.9);
      this.drawCyclicOutlinedStamp(
        ctx,
        baseKey,
        frameIdx,
        12,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh / 2),
        (octx) => this._drawWolfSprite(octx, width, height, facingLeft, qTime, scale, variantIndex, isInfected),
        thickness
      );
      ctx.restore();
      return;
    }
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh / 2),
      (octx) => this._drawWolfSprite(octx, width, height, facingLeft, animTimer, scale, variantIndex, isInfected),
      thickness
    );
  }

  private _drawWolfSprite(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    facingLeft: boolean,
    animTimer: number,
    scale: number = 1,
    variantIndex: number = 0,
    isInfected: boolean = false
  ) {
    ctx.save();
    ctx.scale(scale * (facingLeft ? -1 : 1), scale);
    const halfW = width / 2;
    const halfH = height / 2;

    const morph = ((variantIndex % 4) + 4) % 4;
    const palettes = [
      // 0: Timber Grey Wolf
      { coat: '#475569', coatHi: '#64748b', back: '#1e293b', ruff: '#94a3b8', belly: '#e2e8f0', muzzle: '#cbd5e1', legFar: '#1e293b', legNear: '#334155', tailTip: '#0f172a', earInner: '#f1d4c8', eye: '#f59e0b' },
      // 1: Arctic White Wolf
      { coat: '#e2e8f0', coatHi: '#ffffff', back: '#94a3b8', ruff: '#f8fafc', belly: '#ffffff', muzzle: '#f8fafc', legFar: '#94a3b8', legNear: '#cbd5e1', tailTip: '#64748b', earInner: '#fbcfe8', eye: '#facc15' },
      // 2: Cinnamon / Russet Timber Wolf
      { coat: '#8c4f2b', coatHi: '#b4693b', back: '#4a2511', ruff: '#c98a5b', belly: '#f5e1c8', muzzle: '#d9b38c', legFar: '#3d1e0d', legNear: '#66371c', tailTip: '#1c0f08', earInner: '#f3d5b5', eye: '#fbbf24' },
      // 3: Shadow Obsidian Wolf
      { coat: '#27272a', coatHi: '#3f3f46', back: '#09090b', ruff: '#52525b', belly: '#71717a', muzzle: '#52525b', legFar: '#09090b', legNear: '#18181b', tailTip: '#030712', earInner: '#a1a1aa', eye: '#fbbf24' },
    ];
    const infectedPalette = {
      coat: '#180509', coatHi: '#450a0a', back: '#050102', ruff: '#991b1b', belly: '#dc2626', muzzle: '#2a080d', legFar: '#050102', legNear: '#1c060a', tailTip: '#ef4444', earInner: '#ef4444', eye: '#ff1e1e',
    };
    const p = isInfected ? infectedPalette : palettes[morph];

    const walk = Math.sin(animTimer * 12) * 3.8;
    const bodyBob = Math.abs(Math.sin(animTimer * 12)) * 1.3;
    const tailSway = Math.sin(animTimer * 7.5) * 0.2;

    // Soft ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, halfH + 0.5, halfW * 0.85, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // 1. Far-Side Digitigrade Legs
    ctx.fillStyle = p.legFar;
    ctx.beginPath();
    ctx.moveTo(-halfW + 9 - walk * 0.8, halfH - 9.5);
    ctx.lineTo(-halfW + 13.5 - walk, halfH - 4);
    ctx.lineTo(-halfW + 11 - walk, halfH + 1);
    ctx.lineTo(-halfW + 7 - walk, halfH + 1);
    ctx.lineTo(-halfW + 9 - walk, halfH - 4);
    ctx.lineTo(-halfW + 5.5 - walk * 0.8, halfH - 9.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(halfW - 14 - walk, halfH - 9.5, 4, 10.5);

    // 2. Plush Multi-Tuft Lupine Tail with Dark Brush Tip
    ctx.save();
    ctx.translate(-halfW + 4, -halfH + 9 - bodyBob * 0.4);
    ctx.rotate(-0.3 + tailSway);
    ctx.fillStyle = p.back;
    ctx.beginPath();
    ctx.ellipse(-10.5, 0.6, 12.2, 5.2, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.coat;
    ctx.beginPath();
    ctx.ellipse(-9.5, 0, 11.2, 4.4, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.ruff;
    ctx.beginPath();
    ctx.ellipse(-6.5, -1.6, 7.2, 2.4, -0.05, 0, Math.PI * 2);
    ctx.fill();
    // Fluffy tail fur tufts
    ctx.fillStyle = p.tailTip;
    ctx.beginPath();
    ctx.moveTo(-14, -2.5);
    ctx.quadraticCurveTo(-22, -2, -24, 0.6);
    ctx.quadraticCurveTo(-21, 3.8, -14, 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 3. Athletic Layered Lupine Torso
    ctx.fillStyle = p.coat;
    ctx.beginPath();
    ctx.ellipse(-2, -halfH + 10.5 - bodyBob, halfW - 3, 7.2, -0.06, 0, Math.PI * 2);
    ctx.fill();
    // Lighter tucked chest & belly
    ctx.fillStyle = p.belly;
    ctx.beginPath();
    ctx.ellipse(2.5, -halfH + 14.4 - bodyBob, halfW - 7.5, 3.4, -0.1, 0, Math.PI * 2);
    ctx.fill();
    // Dark saddle coat along spine + shaggy shoulder fur spikes
    ctx.fillStyle = p.back;
    ctx.beginPath();
    ctx.ellipse(-3, -halfH + 6.0 - bodyBob, halfW - 5.5, 3.6, -0.04, 0, Math.PI * 2);
    ctx.fill();
    // Crisp fur highlight along upper haunch
    ctx.fillStyle = p.coatHi;
    ctx.beginPath();
    ctx.ellipse(-5, -halfH + 8.5 - bodyBob, 7.5, 2.2, -0.08, 0, Math.PI * 2);
    ctx.fill();

    // 4. Shaggy Layered Neck & Shoulder Mane Ruff (3 jagged fur points)
    ctx.fillStyle = p.ruff;
    ctx.beginPath();
    ctx.moveTo(halfW - 18, -halfH + 3.5 - bodyBob);
    ctx.quadraticCurveTo(halfW - 8, -halfH + 0.5 - bodyBob, halfW - 1.5, -halfH + 5 - bodyBob);
    ctx.lineTo(halfW - 3.5, -halfH + 15.5 - bodyBob);
    ctx.lineTo(halfW - 9, -halfH + 13.5 - bodyBob);
    ctx.lineTo(halfW - 13, -halfH + 16.5 - bodyBob);
    ctx.lineTo(halfW - 16, -halfH + 13 - bodyBob);
    ctx.lineTo(halfW - 20.5, -halfH + 11.5 - bodyBob);
    ctx.closePath();
    ctx.fill();
    // Plush cream throat fur
    ctx.fillStyle = p.belly;
    ctx.beginPath();
    ctx.ellipse(halfW - 7, -halfH + 12.8 - bodyBob, 5.0, 3.5, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // 5. Sculpted Lupine Head, Cheek Fluff, Dual Ears & Snarling Jaw
    const headY = -halfH - bodyBob;

    // Back ear
    ctx.fillStyle = p.back;
    ctx.beginPath();
    ctx.moveTo(halfW - 6.5, headY + 0.5);
    ctx.lineTo(halfW - 3.8, headY - 6.6);
    ctx.lineTo(halfW - 1.2, headY + 0.6);
    ctx.closePath();
    ctx.fill();

    // Skull cranium + fluffy cheek tuft
    ctx.fillStyle = p.coat;
    ctx.beginPath();
    ctx.ellipse(halfW - 6.5, headY + 4.5, 7.6, 5.8, 0.08, 0, Math.PI * 2);
    ctx.fill();
    // Cheek ruff spike
    ctx.fillStyle = p.belly;
    ctx.beginPath();
    ctx.moveTo(halfW - 12.5, headY + 5.8);
    ctx.lineTo(halfW - 15.2, headY + 8.0);
    ctx.lineTo(halfW - 10.2, headY + 9.4);
    ctx.closePath();
    ctx.fill();

    // Dark crown / brow cap
    ctx.fillStyle = p.back;
    ctx.beginPath();
    ctx.ellipse(halfW - 7.5, headY + 1.4, 5.8, 2.7, 0.05, 0, Math.PI * 2);
    ctx.fill();

    // Tapered upper muzzle
    ctx.fillStyle = p.muzzle;
    ctx.beginPath();
    ctx.moveTo(halfW - 2, headY + 2.0);
    ctx.lineTo(halfW + 8.2, headY + 4.1);
    ctx.lineTo(halfW + 7.0, headY + 7.5);
    ctx.lineTo(halfW - 3, headY + 8.2);
    ctx.closePath();
    ctx.fill();
    // Snarl mouth cavity + lower jaw
    ctx.fillStyle = '#450a0a';
    ctx.fillRect(halfW - 1, headY + 7.2, 6.2, 2.0);
    ctx.fillStyle = p.belly;
    ctx.beginPath();
    ctx.moveTo(halfW - 4, headY + 8.0);
    ctx.lineTo(halfW + 5.6, headY + 8.4);
    ctx.lineTo(halfW + 4.2, headY + 10.2);
    ctx.lineTo(halfW - 5, headY + 9.6);
    ctx.closePath();
    ctx.fill();
    // Twin sharp white canine fangs
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(halfW + 2.0, headY + 7.3);
    ctx.lineTo(halfW + 3.1, headY + 9.8);
    ctx.lineTo(halfW + 4.2, headY + 7.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(halfW + 0.2, headY + 7.3, 1.3, 1.6);

    // Wet black nose with crisp shine
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.ellipse(halfW + 7.8, headY + 4.6, 2.2, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(halfW + 7.0, headY + 3.7, 1.2, 0.7);

    // Front alert triangular ear
    ctx.fillStyle = p.back;
    ctx.beginPath();
    ctx.moveTo(halfW - 12.2, headY + 0.8);
    ctx.lineTo(halfW - 9.4, headY - 7.6);
    ctx.lineTo(halfW - 5.2, headY + 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p.earInner;
    ctx.beginPath();
    ctx.moveTo(halfW - 10.5, headY - 0.1);
    ctx.lineTo(halfW - 9.1, headY - 5.2);
    ctx.lineTo(halfW - 7.0, headY - 0.1);
    ctx.closePath();
    ctx.fill();

    // 6. Fierce Expressive Amber Eye + Angled Brow
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.ellipse(halfW - 4.0, headY + 3.6, 2.5, 2.0, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.eye;
    ctx.beginPath();
    ctx.arc(halfW - 3.9, headY + 3.6, 1.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090d16';
    ctx.fillRect(halfW - 4.2, headY + 2.8, 0.9, 1.6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(halfW - 4.9, headY + 2.6, 0.9, 0.9);
    // Fierce dark brow ridge
    ctx.strokeStyle = p.back;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(halfW - 6.8, headY + 1.4);
    ctx.lineTo(halfW - 1.8, headY + 2.4);
    ctx.stroke();

    // 7. Near-Side Muscular Legs, Tufted Ankles & Paws
    ctx.fillStyle = p.legNear;
    ctx.beginPath();
    ctx.moveTo(-halfW + 6 + walk * 0.8, halfH - 9.5);
    ctx.lineTo(-halfW + 10.5 + walk, halfH - 4);
    ctx.lineTo(-halfW + 8 + walk, halfH + 1);
    ctx.lineTo(-halfW + 4 + walk, halfH + 1);
    ctx.lineTo(-halfW + 5.5 + walk, halfH - 4);
    ctx.lineTo(-halfW + 2.8 + walk * 0.8, halfH - 9.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(halfW - 9.2 + walk, halfH - 9.5, 4.2, 10.5);
    // Paws & sharp claws
    ctx.fillStyle = p.belly;
    ctx.beginPath();
    ctx.ellipse(-halfW + 6.8 + walk, halfH + 0.3, 3.0, 1.5, 0, 0, Math.PI * 2);
    ctx.ellipse(halfW - 6.8 + walk, halfH + 0.3, 3.2, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-halfW + 8.8 + walk, halfH + 0.1, 1.6, 1.4);
    ctx.fillRect(halfW - 4.6 + walk, halfH + 0.1, 1.6, 1.4);

    ctx.restore();
  }

  public drawFoxSprite(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    facingLeft: boolean,
    animTimer: number,
    scale: number = 1,
    variantIndex: number = 0,
    isInfected: boolean = false
  ) {
    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil((width + 52) * s);
    const bh = Math.ceil((height + 44) * s);
    const thickness = Math.max(1.5, Math.min(2.5, 1.65 * Math.sqrt(s)));
    if (this.lastRenderTime > 0) {
      const period = (Math.PI * 2) / 16; // Exact fox sprint cycle (0.3927s -> 30.5 FPS)
      const norm = ((animTimer % period) + period) % period;
      const frameIdx = Math.floor((norm / period) * 12) % 12;
      const qTime = (frameIdx / 12) * period;
      const baseKey = `fox_${Math.round(width)}_${Math.round(height)}_${facingLeft ? 1 : 0}_${((variantIndex % 4) + 4) % 4}_${isInfected ? 1 : 0}_${Math.round(s * 6)}`;
      ctx.save();
      ctx.translate(0, -Math.abs(Math.sin(animTimer * 16)) * 1.0);
      this.drawCyclicOutlinedStamp(
        ctx,
        baseKey,
        frameIdx,
        12,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh / 2),
        (octx) => this._drawFoxSprite(octx, width, height, facingLeft, qTime, scale, variantIndex, isInfected),
        thickness
      );
      ctx.restore();
      return;
    }
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh / 2),
      (octx) => this._drawFoxSprite(octx, width, height, facingLeft, animTimer, scale, variantIndex, isInfected),
      thickness
    );
  }

  private _drawFoxSprite(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    facingLeft: boolean,
    animTimer: number,
    scale: number = 1,
    variantIndex: number = 0,
    isInfected: boolean = false
  ) {
    ctx.save();
    ctx.scale(scale * (facingLeft ? -1 : 1), scale);
    const halfW = width / 2;
    const halfH = height / 2;

    const morph = ((variantIndex % 4) + 4) % 4;
    const palettes = [
      // 0: Vibrant Red Fox
      { coat: '#ea580c', back: '#9a3412', light: '#fb923c', belly: '#fff7ed', earBack: '#1c1917', earInner: '#fed7aa', leg: '#1c1917', tailTip: '#ffffff', eye: '#f59e0b' },
      // 1: Silver Fox
      { coat: '#27272a', back: '#09090b', light: '#52525b', belly: '#e4e4e7', earBack: '#09090b', earInner: '#d4d4d8', leg: '#09090b', tailTip: '#f8fafc', eye: '#fbbf24' },
      // 2: Cross Fox
      { coat: '#c2591a', back: '#29201c', light: '#ea8b42', belly: '#f5ebe0', earBack: '#1c1917', earInner: '#e7d5c8', leg: '#1c1917', tailTip: '#f8fafc', eye: '#f59e0b' },
      // 3: Arctic White Fox
      { coat: '#f1f5f9', back: '#cbd5e1', light: '#ffffff', belly: '#ffffff', earBack: '#94a3b8', earInner: '#fbcfe8', leg: '#cbd5e1', tailTip: '#ffffff', eye: '#eab308' },
    ];
    const infectedPalette = {
      coat: '#140508', back: '#050102', light: '#b91c1c', belly: '#dc2626', earBack: '#050102', earInner: '#ef4444', leg: '#050102', tailTip: '#ef4444', eye: '#ff1e1e',
    };
    const p = isInfected ? infectedPalette : palettes[morph];

    const runCycle = Math.sin(animTimer * 16) * 4.5;
    const bounce = Math.abs(Math.sin(animTimer * 16)) * 1.4;
    const tailSway = Math.sin(animTimer * 10) * 0.26;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, halfH + 0.5, halfW * 0.8, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 1. Far Slender Stocking Legs
    ctx.fillStyle = p.leg;
    ctx.fillRect(-halfW + 10 - runCycle, halfH - 7.5, 3, 8.5);
    ctx.fillRect(halfW - 12 - runCycle, halfH - 7.5, 3, 8.5);

    // 2. Oversized Plush Storybook Fox Brush Tail with Fluffy White Tip
    ctx.save();
    ctx.translate(-halfW + 4, -halfH + 7 - bounce * 0.4);
    ctx.rotate(-0.26 + tailSway);
    ctx.fillStyle = p.back;
    ctx.beginPath();
    ctx.ellipse(-13, 0.8, 15, 6.4, -0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.coat;
    ctx.beginPath();
    ctx.ellipse(-12.5, 0, 14.5, 5.8, -0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.light;
    ctx.beginPath();
    ctx.ellipse(-9, -2.0, 8.8, 2.6, -0.12, 0, Math.PI * 2);
    ctx.fill();
    // Fluffy white multi-tuft tail tip
    ctx.fillStyle = p.tailTip;
    ctx.beginPath();
    ctx.moveTo(-18, -5.2);
    ctx.quadraticCurveTo(-26, -5.5, -28.5, -1.6);
    ctx.quadraticCurveTo(-26, 2.8, -18, 2.6);
    ctx.lineTo(-20.5, -1.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 3. Lithe Agile Vulpine Body with Warm Rim Highlight
    ctx.fillStyle = p.coat;
    ctx.beginPath();
    ctx.ellipse(-1, -halfH + 9.5 - bounce, halfW - 3.2, 6.1, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.back;
    ctx.beginPath();
    ctx.ellipse(-2, -halfH + 5.6 - bounce, halfW - 5.5, 2.6, -0.03, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.light;
    ctx.beginPath();
    ctx.ellipse(-3, -halfH + 7.6 - bounce, halfW - 7.5, 1.9, -0.04, 0, Math.PI * 2);
    ctx.fill();

    // 4. Fluffy Snow-White Chest Ruff & Tufted Bib
    ctx.fillStyle = p.belly;
    ctx.beginPath();
    ctx.ellipse(halfW - 10, -halfH + 11.8 - bounce, 7.8, 3.8, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(halfW - 5, -halfH + 12.5 - bounce);
    ctx.lineTo(halfW - 2.5, -halfH + 14.2 - bounce);
    ctx.lineTo(halfW - 7, -halfH + 15.2 - bounce);
    ctx.closePath();
    ctx.fill();

    // 5. Expressive Cunning Vulpine Head, Dual Ears & Fluffed Cheek Whiskers
    const headY = -halfH - bounce;

    // Back ear
    ctx.fillStyle = p.earBack;
    ctx.beginPath();
    ctx.moveTo(halfW - 5.5, headY + 0.5);
    ctx.lineTo(halfW - 2.5, headY - 8.0);
    ctx.lineTo(halfW - 0.5, headY + 0.8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = p.coat;
    ctx.beginPath();
    ctx.ellipse(halfW - 6, headY + 4, 6.8, 5.4, 0.08, 0, Math.PI * 2);
    ctx.fill();
    // Crown sheen
    ctx.fillStyle = p.light;
    ctx.beginPath();
    ctx.ellipse(halfW - 6.5, headY + 1.4, 4.2, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sharp tapered fox snout
    ctx.fillStyle = p.coat;
    ctx.beginPath();
    ctx.moveTo(halfW - 1, headY + 1.5);
    ctx.lineTo(halfW + 9.2, headY + 5.4);
    ctx.lineTo(halfW - 1, headY + 8.0);
    ctx.closePath();
    ctx.fill();

    // Crisp white cheek whisker-tufts & lower muzzle
    ctx.fillStyle = p.belly;
    ctx.beginPath();
    ctx.moveTo(halfW - 10.2, headY + 6.0);
    ctx.lineTo(halfW - 13.5, headY + 7.8);
    ctx.lineTo(halfW - 8.0, headY + 8.8);
    ctx.lineTo(halfW + 1.2, headY + 8.8);
    ctx.lineTo(halfW + 8.0, headY + 6.2);
    ctx.quadraticCurveTo(halfW - 1, headY + 5.4, halfW - 10.2, headY + 6.0);
    ctx.closePath();
    ctx.fill();

    // Cheeky smirk + tiny fang
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(halfW + 1, headY + 6.8);
    ctx.quadraticCurveTo(halfW + 4, headY + 7.8, halfW + 6.5, headY + 6.6);
    ctx.stroke();

    // Glossy black nose tip with highlight
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(halfW + 8.8, headY + 5.5, 1.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(halfW + 8.2, headY + 4.7, 0.9, 0.6);

    // Front tall triangular black-backed ear with warm inner fluff
    ctx.fillStyle = p.earBack;
    ctx.beginPath();
    ctx.moveTo(halfW - 12.0, headY + 0.6);
    ctx.lineTo(halfW - 8.4, headY - 9.8);
    ctx.lineTo(halfW - 3.6, headY + 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p.earInner;
    ctx.beginPath();
    ctx.moveTo(halfW - 9.9, headY - 0.1);
    ctx.lineTo(halfW - 8.2, headY - 6.8);
    ctx.lineTo(halfW - 5.4, headY - 0.1);
    ctx.closePath();
    ctx.fill();

    // 6. Sly Expressive Golden-Amber Fox Eye with Dark Eyeliner
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.ellipse(halfW - 4.1, headY + 3.2, 2.6, 2.0, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.eye;
    ctx.beginPath();
    ctx.arc(halfW - 4.0, headY + 3.3, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090d16';
    ctx.fillRect(halfW - 4.2, headY + 2.4, 0.75, 1.8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(halfW - 4.9, headY + 2.3, 0.9, 0.9);

    // 7. Near Sleek Dark Stocking Paws
    ctx.fillStyle = p.leg;
    ctx.fillRect(-halfW + 4.5 + runCycle, halfH - 7.5, 3.2, 8.5);
    ctx.fillRect(halfW - 6.8 + runCycle, halfH - 7.5, 3.2, 8.5);
    ctx.beginPath();
    ctx.ellipse(-halfW + 6.8 + runCycle, halfH + 0.4, 2.5, 1.3, 0, 0, Math.PI * 2);
    ctx.ellipse(halfW - 4.5 + runCycle, halfH + 0.4, 2.5, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  public drawBearSprite(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    facingLeft: boolean,
    animTimer: number,
    scale: number = 1,
    variantIndex: number = 0,
    isInfected: boolean = false
  ) {
    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil((width + 48) * s);
    const bh = Math.ceil((height + 44) * s);
    const thickness = Math.max(1.6, Math.min(2.6, 1.75 * Math.sqrt(s)));
    if (this.lastRenderTime > 0) {
      const period = (Math.PI * 2) / 8; // Exact bear lumber cycle (0.7854s -> 15.3 FPS)
      const norm = ((animTimer % period) + period) % period;
      const frameIdx = Math.floor((norm / period) * 12) % 12;
      const qTime = (frameIdx / 12) * period;
      const baseKey = `bear_${Math.round(width)}_${Math.round(height)}_${facingLeft ? 1 : 0}_${((variantIndex % 4) + 4) % 4}_${isInfected ? 1 : 0}_${Math.round(s * 6)}`;
      ctx.save();
      ctx.translate(0, -Math.abs(Math.sin(animTimer * 8)) * 0.9);
      this.drawCyclicOutlinedStamp(
        ctx,
        baseKey,
        frameIdx,
        12,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh / 2),
        (octx) => this._drawBearSprite(octx, width, height, facingLeft, qTime, scale, variantIndex, isInfected),
        thickness
      );
      ctx.restore();
      return;
    }
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh / 2),
      (octx) => this._drawBearSprite(octx, width, height, facingLeft, animTimer, scale, variantIndex, isInfected),
      thickness
    );
  }

  private _drawBearSprite(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    facingLeft: boolean,
    animTimer: number,
    scale: number = 1,
    variantIndex: number = 0,
    isInfected: boolean = false
  ) {
    ctx.save();
    ctx.scale(scale * (facingLeft ? -1 : 1), scale);
    const halfW = width / 2;
    const halfH = height / 2;

    const morph = ((variantIndex % 4) + 4) % 4;
    const palettes = [
      // 0: Grizzly Brown Bear
      { coat: '#542a14', hump: '#6e381c', highlight: '#9a5832', muzzle: '#c49672', muzzleDark: '#85583a', legFar: '#2e1508', legNear: '#42200e', earInner: '#b5835f', eye: '#fbbf24' },
      // 1: Kodiak Cinnamon Bear
      { coat: '#7c3912', hump: '#9a4716', highlight: '#c96828', muzzle: '#e0b384', muzzleDark: '#a97447', legFar: '#451a03', legNear: '#62290a', earInner: '#d49a6a', eye: '#f59e0b' },
      // 2: Polar White Bear
      { coat: '#e2e8f0', hump: '#f1f5f9', highlight: '#ffffff', muzzle: '#ffffff', muzzleDark: '#cbd5e1', legFar: '#94a3b8', legNear: '#cbd5e1', earInner: '#cbd5e1', eye: '#38bdf8' },
      // 3: American Black Bear
      { coat: '#24201c', hump: '#342e29', highlight: '#524942', muzzle: '#9c714c', muzzleDark: '#694a30', legFar: '#0f0e0d', legNear: '#1c1917', earInner: '#6b635b', eye: '#f59e0b' },
    ];
    const infectedPalette = {
      coat: '#140407', hump: '#7f1d1d', highlight: '#dc2626', muzzle: '#2a080c', muzzleDark: '#070102', legFar: '#050102', legNear: '#1a0609', earInner: '#ef4444', eye: '#ff1e1e',
    };
    const p = isInfected ? infectedPalette : palettes[morph];

    const walk = Math.sin(animTimer * 8) * 3.5;
    const sway = Math.abs(Math.sin(animTimer * 8)) * 1.1;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, halfH + 0.5, halfW * 0.92, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 1. Far Heavy Plantigrade Legs
    ctx.fillStyle = p.legFar;
    ctx.fillRect(-halfW + 14.5 - walk, halfH - 11.5, 9, 12);
    ctx.fillRect(halfW - 19.5 - walk, halfH - 11.5, 9, 12);

    // 2. Fluffy Round Bear Tail Puff
    ctx.fillStyle = p.legNear;
    ctx.beginPath();
    ctx.arc(-halfW + 2.2, -halfH + 14 - sway, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.coat;
    ctx.beginPath();
    ctx.arc(-halfW + 3.0, -halfH + 13.4 - sway, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 3. Massive Shaggy Ursine Torso & Grizzly Shoulder Hump
    ctx.fillStyle = p.coat;
    ctx.beginPath();
    ctx.ellipse(-2, -halfH + 16.5 - sway, halfW - 2.5, 12.6, 0.03, 0, Math.PI * 2);
    ctx.fill();
    // Grizzly hump + layered shaggy fur tufts
    ctx.fillStyle = p.hump;
    ctx.beginPath();
    ctx.ellipse(halfW - 22, -halfH + 8.2 - sway, 15.2, 10.6, -0.1, 0, Math.PI * 2);
    ctx.fill();
    // Shaggy fur highlights along shoulders & haunch
    ctx.fillStyle = p.highlight;
    ctx.beginPath();
    ctx.ellipse(halfW - 22.5, -halfH + 4.8 - sway, 10.2, 4.2, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-8, -halfH + 12.2 - sway, 9.5, 4.2, 0.1, 0, Math.PI * 2);
    ctx.fill();
    // Chest fur tuft
    ctx.fillStyle = p.hump;
    ctx.beginPath();
    ctx.moveTo(halfW - 8, -halfH + 19 - sway);
    ctx.lineTo(halfW - 3, -halfH + 22 - sway);
    ctx.lineTo(halfW - 12, -halfH + 24 - sway);
    ctx.closePath();
    ctx.fill();

    // 4. Imposing Storybook Bear Head, Twin Fuzzy Ears & Snarling Muzzle
    const headY = -halfH + 1 - sway;

    // Back ear
    ctx.fillStyle = p.legFar;
    ctx.beginPath();
    ctx.arc(halfW - 6.5, headY + 1.5, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Broad skull + shaggy cheek ruff
    ctx.fillStyle = p.coat;
    ctx.beginPath();
    ctx.ellipse(halfW - 9.5, headY + 9.5, 10.4, 9.4, 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.hump;
    ctx.beginPath();
    ctx.ellipse(halfW - 11.5, headY + 12.5, 6.2, 5.2, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Front rounded bear ear
    ctx.fillStyle = p.legNear;
    ctx.beginPath();
    ctx.arc(halfW - 15.5, headY + 1.2, 5.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.earInner;
    ctx.beginPath();
    ctx.arc(halfW - 15.2, headY + 1.4, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Broad pale ursine muzzle + snarling mouth
    ctx.fillStyle = p.muzzle;
    ctx.beginPath();
    ctx.ellipse(halfW + 1.8, headY + 11.8, 6.8, 5.6, 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#450a0a';
    ctx.fillRect(halfW - 1.5, headY + 14.0, 7.6, 3.0);
    ctx.fillStyle = p.muzzleDark;
    ctx.fillRect(halfW - 2.0, headY + 16.4, 7.4, 2.2);

    // Glossy black nose with specular shine
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.ellipse(halfW + 6.8, headY + 10.0, 2.9, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(halfW + 5.7, headY + 8.9, 1.8, 0.9);

    // Twin sharp grizzly fangs
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(halfW + 1.6, headY + 14.0);
    ctx.lineTo(halfW + 2.9, headY + 17.2);
    ctx.lineTo(halfW + 4.2, headY + 14.0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(halfW - 0.8, headY + 14.0);
    ctx.lineTo(halfW + 0.1, headY + 16.2);
    ctx.lineTo(halfW + 1.0, headY + 14.0);
    ctx.closePath();
    ctx.fill();

    // 5. Fierce Furrowed Ursine Eye with Expressive Brow
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(halfW - 7.2, headY + 7.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.eye;
    ctx.beginPath();
    ctx.arc(halfW - 7.1, headY + 7.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090d16';
    ctx.fillRect(halfW - 7.4, headY + 6.9, 0.9, 1.2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(halfW - 8.1, headY + 6.4, 0.9, 0.9);
    // Heavy furrowed brow ridge
    ctx.fillStyle = p.legFar;
    ctx.beginPath();
    ctx.moveTo(halfW - 11.2, headY + 4.4);
    ctx.lineTo(halfW - 4.4, headY + 6.0);
    ctx.lineTo(halfW - 4.8, headY + 7.4);
    ctx.lineTo(halfW - 11.2, headY + 6.0);
    ctx.closePath();
    ctx.fill();

    // 6. Colossal Near Paws with Big Curved Ivory Grizzly Claws
    ctx.fillStyle = p.legNear;
    ctx.fillRect(-halfW + 3.8 + walk, halfH - 11, 9.6, 11.5);
    ctx.fillRect(halfW - 9.4 + walk, halfH - 11, 9.6, 11.5);
    ctx.fillStyle = p.coat;
    ctx.fillRect(-halfW + 4.8 + walk, halfH - 10, 4.5, 7);
    ctx.fillRect(halfW - 8.4 + walk, halfH - 10, 4.5, 7);
    // Curved ivory claws
    ctx.fillStyle = '#f8fafc';
    for (let c = 0; c < 3; c++) {
      ctx.beginPath();
      ctx.moveTo(halfW - 0.5 + walk + c * 1.3, halfH - 2.4 + c * 0.35);
      ctx.lineTo(halfW + 2.5 + walk + c * 1.3, halfH - 0.4 + c * 0.35);
      ctx.lineTo(halfW - 0.5 + walk + c * 1.3, halfH + 0.5 + c * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-halfW + 12.2 + walk + c * 1.2, halfH - 2.4 + c * 0.35);
      ctx.lineTo(-halfW + 15.0 + walk + c * 1.2, halfH - 0.4 + c * 0.35);
      ctx.lineTo(-halfW + 12.2 + walk + c * 1.2, halfH + 0.5 + c * 0.35);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  // ================= SHARED BACKGROUND WILDLIFE SPRITE MODELS (BESTIARY & WORLDS) =================

  public drawSnowshoeHareSprite(
    ctx: CanvasRenderingContext2D,
    time: number,
    scale: number = 1,
    isCheering: boolean = false,
    variantIndex: number = 0,
    isBaby: boolean = false,
    activity: 'hop' | 'dig' | 'eat' | 'rest' = 'hop'
  ) {
    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil(92 * s);
    const bh = Math.ceil(96 * s);
    const thickness = Math.max(1.35, Math.min(2.3, 1.55 * Math.sqrt(s)));
    if (this.lastRenderTime > 0) {
      const frameIdx = Math.floor((((time % 0.96) + 0.96) % 0.96) / 0.08);
      const qTime = frameIdx * 0.08;
      const baseKey = `hare_${Math.abs(variantIndex) % 3}_${isCheering ? 1 : 0}_${isBaby ? 1 : 0}_${activity}_${Math.round(s * 6)}`;
      ctx.save();
      const hopBob = activity === 'hop' || isCheering ? -Math.abs(Math.sin(time * 6.5)) * 2.2 : Math.sin(time * 3.5) * 0.6;
      ctx.translate(0, hopBob);
      this.drawCyclicOutlinedStamp(
        ctx,
        baseKey,
        frameIdx,
        12,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh * 0.64),
        (octx) => this._drawSnowshoeHareSprite(octx, qTime, scale, isCheering, variantIndex, isBaby, activity),
        thickness
      );
      ctx.restore();
      return;
    }
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh * 0.64),
      (octx) => this._drawSnowshoeHareSprite(octx, time, scale, isCheering, variantIndex, isBaby, activity),
      thickness
    );
  }

  private _drawSnowshoeHareSprite(
    ctx: CanvasRenderingContext2D,
    time: number,
    scale: number = 1,
    isCheering: boolean = false,
    variantIndex: number = 0,
    isBaby: boolean = false,
    activity: 'hop' | 'dig' | 'eat' | 'rest' = 'hop'
  ) {
    ctx.save();
    const effActivity = isCheering ? 'hop' : activity;
    const hopCycle = (effActivity === 'hop' || isCheering) ? Math.abs(Math.sin(time * (isCheering ? 6.0 : 4.2))) : 0;
    const restBreath = effActivity === 'rest' ? Math.sin(time * 2.4) * 0.45 : 0;
    const bodyDrop = effActivity === 'rest' ? 2.6 : (effActivity === 'dig' || effActivity === 'eat' ? 1.2 : 0);
    const babyFactor = isBaby ? 0.7 : 1.0;

    ctx.translate(0, (-hopCycle * (isCheering ? 7 : 4.5) + bodyDrop + restBreath) * scale * babyFactor);
    ctx.scale(scale * babyFactor, scale * babyFactor);

    const morph = ((variantIndex % 3) + 3) % 3;
    const coats = [
      // 0: Pure Winter White (Lepus americanus winter phase)
      { body: '#ffffff', shadow: '#cbd5e1', patch: null as string | null, earInner: '#fbcfe8', eye: '#0f172a' },
      // 1: Spring Molt (Tawny-brown back transitioning from winter white)
      { body: '#f8fafc', shadow: '#cbd5e1', patch: '#a16236', earInner: '#f5b8c6', eye: '#0f172a' },
      // 2: Arctic Frost Silver
      { body: '#e2e8f0', shadow: '#94a3b8', patch: '#cbd5e1', earInner: '#fbcfe8', eye: '#0f172a' },
    ];
    const c = coats[morph];

    // Uncovered snow hole & hidden green alpine grass when digging or eating!
    if (effActivity === 'dig' || effActivity === 'eat') {
      // Dark frozen earth pocket exposed beneath snow
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.ellipse(12.5, 7.6, 6.2, 2.3, 0, 0, Math.PI * 2);
      ctx.fill();
      // Rim of pushed-up snow
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.ellipse(12.5, 8.8, 7.2, 1.5, 0, 0, Math.PI);
      ctx.fill();

      // Hidden emerald alpine grass blades revealed beneath the snow!
      const grassGrow = effActivity === 'eat' ? 1.0 : 0.65 + Math.sin(time * 4) * 0.15;
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(9.5, 7.2); ctx.lineTo(8.5, 7.2 - 5.5 * grassGrow);
      ctx.moveTo(12, 7.5); ctx.lineTo(12.8, 7.5 - 6.8 * grassGrow);
      ctx.moveTo(14.5, 7.3); ctx.lineTo(16.2, 7.3 - 5.2 * grassGrow);
      ctx.stroke();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(11, 7.4); ctx.lineTo(10.2, 7.4 - 5.8 * grassGrow);
      ctx.moveTo(13.6, 7.4); ctx.lineTo(14.4, 7.4 - 6.0 * grassGrow);
      ctx.stroke();
    }

    // Plush storybook alpine snowshoe hare body with soft chest ruff & rim highlight
    const bodyRx = effActivity === 'rest' ? 11.4 : (isBaby ? 9.6 : 9.9);
    const bodyRy = effActivity === 'rest' ? 6.5 : (isBaby ? 8.1 : 7.8);
    const bodyTilt = effActivity === 'dig' ? 0.14 : (effActivity === 'rest' ? 0 : -0.15);

    ctx.fillStyle = c.shadow;
    ctx.beginPath();
    ctx.ellipse(0, 1.3, bodyRx + 0.6, bodyRy + 0.5, bodyTilt, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.body;
    ctx.beginPath();
    ctx.ellipse(0, 0, bodyRx, bodyRy, bodyTilt, 0, Math.PI * 2);
    ctx.fill();

    // Fluffy cloud chest ruff & sunlit dorsal rim
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(5.5, 1.4, 4.2, 3.6, 0.2, 0, Math.PI * 2);
    ctx.ellipse(-2.5, -4.5, 5.2, 2.2, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Seasonal molt saddle patch if applicable
    if (c.patch) {
      ctx.fillStyle = c.patch;
      ctx.beginPath();
      ctx.ellipse(-1.2, -2.2, 6.4, 3.9, bodyTilt, 0, Math.PI * 2);
      ctx.fill();
    }

    // Oversized furry hind snowshoe feet (tucked neatly under loaf when resting)
    if (effActivity === 'rest') {
      ctx.fillStyle = c.shadow;
      ctx.beginPath();
      ctx.ellipse(-2, 5.8, 7.6, 1.9, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = c.shadow;
      ctx.beginPath();
      ctx.ellipse(-4.5, 6.6, 5.8, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.body;
      ctx.beginPath();
      ctx.ellipse(-4, 5.9, 5.6, 2.4, 0, 0, Math.PI * 2);
      if (effActivity === 'dig') {
        const digCycle = Math.sin(time * 20);
        ctx.ellipse(6.5 + digCycle * 2.2, 5.8 - Math.abs(digCycle) * 1.6, 3.5, 1.9, 0.4, 0, Math.PI * 2);
        ctx.ellipse(4.5 - digCycle * 2.0, 6.4, 3.3, 1.8, 0.2, 0, Math.PI * 2);
      } else {
        ctx.ellipse(3.6, 5.9, 4.2, 2.1, 0, 0, Math.PI * 2);
      }
      ctx.fill();

      if (effActivity === 'dig') {
        for (let sp = 0; sp < 4; sp++) {
          const pAge = (time * 3.8 + sp * 0.25) % 1.0;
          const px = 8 - pAge * 12 + Math.sin(sp * 2.4) * 2;
          const py = 5.5 - Math.sin(pAge * Math.PI) * 7.5;
          ctx.fillStyle = `rgba(255, 255, 255, ${(1 - pAge) * 0.9})`;
          ctx.beginPath();
          ctx.arc(px, py, 1.9 * (1 - pAge * 0.4), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    if (isCheering) {
      ctx.fillStyle = c.body;
      ctx.beginPath();
      ctx.ellipse(5.5, 0, 3.8, 2.2, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Plush bouncy cotton-puff tail with soft shade
    const tailX = effActivity === 'rest' ? -10.8 : -10.2;
    const tailY = effActivity === 'rest' ? 0.5 : -2.0;
    const tailR = isBaby ? 3.5 : 3.9;
    ctx.fillStyle = c.shadow;
    ctx.beginPath();
    ctx.arc(tailX, tailY + 0.6, tailR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(tailX + 0.3, tailY - 0.3, tailR * 0.88, 0, Math.PI * 2);
    ctx.fill();

    // Expressive Storybook Hare Head (cheeks, fluffy forehead tuft, ink-tipped ears & sparkling eyes)
    const chewBob = effActivity === 'eat' ? Math.sin(time * 13) * 0.9 : 0;
    const headX = effActivity === 'eat' ? 8.2 : (effActivity === 'dig' ? 7.6 : (effActivity === 'rest' ? 6.8 : 6.2));
    const headY = effActivity === 'eat' ? (0.4 + chewBob) : (effActivity === 'dig' ? -0.6 : (effActivity === 'rest' ? -1.8 : -4.2));
    const headR = isBaby ? 6.4 : 5.8;

    ctx.save();
    ctx.translate(headX, headY);
    if (effActivity === 'eat') {
      ctx.rotate(0.42);
    } else if (effActivity === 'dig') {
      ctx.rotate(0.28);
    }

    // Long Silky Snowshoe Ears with Rounded Ink-Black Tips
    const earWiggle = Math.sin(time * (isCheering ? 13 : (effActivity === 'rest' ? 2 : 8))) * (isCheering ? 0.22 : (effActivity === 'rest' ? 0.04 : 0.14));
    const earFold = effActivity === 'rest' ? -1.05 : -0.18;
    const earLen = isBaby ? 6.3 : 7.6;
    const earWidth = isBaby ? 2.6 : 2.3;
    ctx.save();
    ctx.translate(-2, -4);
    ctx.rotate(earFold + earWiggle);
    ctx.fillStyle = c.body;
    ctx.beginPath();
    ctx.ellipse(-2.1, -earLen * 0.85, earWidth, earLen, -0.12, 0, Math.PI * 2);
    ctx.ellipse(2.1, -earLen * 0.85, earWidth, earLen, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.earInner;
    ctx.beginPath();
    ctx.ellipse(-2.1, -earLen * 0.72, earWidth * 0.54, earLen * 0.62, -0.12, 0, Math.PI * 2);
    ctx.ellipse(2.1, -earLen * 0.72, earWidth * 0.54, earLen * 0.62, 0.12, 0, Math.PI * 2);
    ctx.fill();
    // Rounded ink-black snowshoe hare ear tips
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(-2.8, -earLen * 1.66, earWidth * 0.65, 1.8, -0.12, 0, Math.PI * 2);
    ctx.ellipse(2.8, -earLen * 1.66, earWidth * 0.65, 1.8, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Plush rounded head & fluffy cheek puff
    ctx.fillStyle = c.shadow;
    ctx.beginPath();
    ctx.arc(0, 0.6, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.body;
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(2.4, 2.2, 3.2, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    if (morph === 1) {
      ctx.fillStyle = '#a16236';
      ctx.beginPath();
      ctx.arc(-1.2, -2.4, 3.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft rosy cheek blush
    ctx.fillStyle = 'rgba(244, 114, 182, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0.6, 1.7, 1.4, 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isCheering || effActivity === 'rest') {
      ctx.strokeStyle = c.eye;
      ctx.lineWidth = 1.3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(1.9, -1, 1.6, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else {
      // Big sparkling dual-catchlight bunny eye!
      const eyeR = isBaby ? 1.95 : 1.6;
      ctx.fillStyle = c.eye;
      ctx.beginPath();
      ctx.arc(2.1, -1.1, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(2.6, -1.7, eyeR * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(1.5, -0.5, eyeR * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cute rounded pink twitching nose & fine curved whiskers
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.ellipse(5.1, 1.0, 1.1, 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.8)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(4.6, 1.3); ctx.quadraticCurveTo(6.8, 0.6, 8.8, 0.4);
    ctx.moveTo(4.6, 1.9); ctx.quadraticCurveTo(6.6, 2.3, 8.5, 2.6);
    ctx.stroke();

    // Nibbled green grass blade dangling from mouth when eating!
    if (effActivity === 'eat') {
      const grassWiggle = Math.sin(time * 14) * 1.4;
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(4.8, 2.2);
      ctx.quadraticCurveTo(7.5, 4.2 + grassWiggle, 8.8, 6.2 + grassWiggle);
      ctx.stroke();
    }

    ctx.restore(); // restore head

    ctx.restore();
  }

  public drawButterflySprite(
    ctx: CanvasRenderingContext2D,
    time: number,
    scale: number = 1,
    variantIndex: number = 0
  ) {
    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil(68 * s);
    const bh = Math.ceil(68 * s);
    const thickness = Math.max(1.25, Math.min(2.1, 1.45 * Math.sqrt(s)));
    if (this.lastRenderTime > 0) {
      const period = Math.PI / 10; // Wing flap half-period (0.314s -> 25 FPS!)
      const frameIdx = Math.floor(((((time % period) + period) % period) / period) * 8) % 8;
      const qTime = (frameIdx / 8) * period;
      ctx.save();
      ctx.translate(0, Math.sin(time * 4.5) * 3.5 * s);
      this.drawCyclicOutlinedStamp(
        ctx,
        `bfly_${((variantIndex % 4) + 4) % 4}_${Math.round(s * 6)}`,
        frameIdx,
        8,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh / 2),
        (octx) => this._drawButterflySprite(octx, qTime, scale, variantIndex),
        thickness
      );
      ctx.restore();
      return;
    }
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh / 2),
      (octx) => this._drawButterflySprite(octx, time, scale, variantIndex),
      thickness
    );
  }

  private _drawButterflySprite(
    ctx: CanvasRenderingContext2D,
    time: number,
    scale: number = 1,
    variantIndex: number = 0
  ) {
    ctx.save();
    const flutterY = Math.sin(time * 4.5) * 4 * scale;
    ctx.translate(0, flutterY);
    ctx.scale(scale, scale);

    const morph = ((variantIndex % 4) + 4) % 4;
    const species = [
      // 0: Monarch (Danaus plexippus)
      { upper: '#ea580c', upperHi: '#fdba74', lower: '#f97316', lowerHi: '#fed7aa', rim: '#1c1917', spots: '#ffffff', vein: 'rgba(28, 25, 23, 0.72)' },
      // 1: Blue Morpho (Morpho menelaus)
      { upper: '#0284c7', upperHi: '#7dd3fc', lower: '#38bdf8', lowerHi: '#bae6fd', rim: '#0f172a', spots: '#f0f9ff', vein: 'rgba(15, 23, 42, 0.52)' },
      // 2: Emerald Swallowtail (Papilio palinurus)
      { upper: '#059669', upperHi: '#6ee7b7', lower: '#10b981', lowerHi: '#a7f3d0', rim: '#064e3b', spots: '#fef08a', vein: 'rgba(6, 78, 59, 0.62)' },
      // 3: Clouded Sulphur (Colias philodice)
      { upper: '#ca8a04', upperHi: '#fef08a', lower: '#eab308', lowerHi: '#fef9c3', rim: '#422006', spots: '#ffffff', vein: 'rgba(66, 32, 6, 0.45)' },
    ];
    const sp = species[morph];

    const flap = 0.25 + Math.abs(Math.sin(time * 10)) * 0.75;
    const wingW = Math.max(2.2, 8.6 * flap);

    // Lower hindwings with iridescent 2-stop gradient & swallowtail scallops
    const lGrad = ctx.createLinearGradient(0, 0, 0, 7);
    lGrad.addColorStop(0, sp.lower);
    lGrad.addColorStop(1, sp.lowerHi);
    ctx.fillStyle = lGrad;
    ctx.strokeStyle = sp.rim;
    ctx.lineWidth = 1.05;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * (wingW * 0.44 + 0.6), 2.3, wingW * 0.44, 4.4, side * -0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Inner vein stroke
      ctx.strokeStyle = sp.vein;
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(side * 0.8, 0.8);
      ctx.lineTo(side * (wingW * 0.72), 3.9);
      ctx.stroke();
      ctx.strokeStyle = sp.rim;
      ctx.lineWidth = 1.05;
    }

    // Upper forewings with rich gradient sheen & dark border veining
    const uGrad = ctx.createLinearGradient(0, -8, 0, 2);
    uGrad.addColorStop(0, sp.upperHi);
    uGrad.addColorStop(0.55, sp.upper);
    uGrad.addColorStop(1, sp.rim);
    ctx.fillStyle = uGrad;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * (wingW * 0.58 + 0.6), -2.4, wingW * 0.6, 5.8, side * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Delicate wing veins
      ctx.strokeStyle = sp.vein;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(side * 0.9, -1.6);
      ctx.lineTo(side * (wingW * 0.95), -4.5);
      ctx.moveTo(side * 0.9, -0.8);
      ctx.lineTo(side * (wingW * 0.86), -1.8);
      ctx.stroke();
      ctx.strokeStyle = sp.rim;
      ctx.lineWidth = 1.05;
      // Specular translucent shimmer crescent
      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.beginPath();
      ctx.ellipse(side * (wingW * 0.45 + 0.5), -4.3, wingW * 0.25, 1.1, side * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = uGrad;
    }

    // Crisp rim pearl spots
    ctx.fillStyle = sp.spots;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * (wingW * 0.72 + 0.7), -4.1, 0.85, 0, Math.PI * 2);
      ctx.arc(side * (wingW * 0.8 + 0.6), -2.0, 0.72, 0, Math.PI * 2);
      ctx.arc(side * (wingW * 0.52 + 0.6), 3.0, 0.68, 0, Math.PI * 2);
      ctx.fill();
    }

    // Velvety thorax/abdomen with light dorsal bands & clubbed antennae
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(0, 0.2, 1.2, 4.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.fillRect(-0.5, -2.5, 0.8, 1.1);
    ctx.fillRect(-0.4, 0.2, 0.7, 1.0);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-0.7, -4.6); ctx.quadraticCurveTo(-2.6, -6.8, -3.6, -8.5);
    ctx.moveTo(0.7, -4.6); ctx.quadraticCurveTo(2.6, -6.8, 3.6, -8.5);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-3.6, -8.5, 0.7, 0, Math.PI * 2);
    ctx.arc(3.6, -8.5, 0.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  public drawDragonflySprite(
    ctx: CanvasRenderingContext2D,
    time: number,
    scale: number = 1,
    variantIndex: number = 0
  ) {
    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil(74 * s);
    const bh = Math.ceil(64 * s);
    const thickness = Math.max(1.25, Math.min(2.1, 1.45 * Math.sqrt(s)));
    if (this.lastRenderTime > 0) {
      const period = 0.24;
      const frameIdx = Math.floor(((((time % period) + period) % period) / period) * 6) % 6;
      const qTime = (frameIdx / 6) * period;
      ctx.save();
      ctx.translate(Math.sin(time * 3.2) * 3 * s, Math.cos(time * 4.2) * 3 * s);
      this.drawCyclicOutlinedStamp(
        ctx,
        `dfly_${((variantIndex % 3) + 3) % 3}_${Math.round(s * 6)}`,
        frameIdx,
        6,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh / 2),
        (octx) => this._drawDragonflySprite(octx, qTime, scale, variantIndex),
        thickness
      );
      ctx.restore();
      return;
    }
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh / 2),
      (octx) => this._drawDragonflySprite(octx, time, scale, variantIndex),
      thickness
    );
  }

  private _drawDragonflySprite(
    ctx: CanvasRenderingContext2D,
    time: number,
    scale: number = 1,
    variantIndex: number = 0
  ) {
    ctx.save();
    const hoverX = Math.sin(time * 3.2) * 3 * scale;
    const hoverY = Math.cos(time * 4.2) * 3 * scale;
    ctx.translate(hoverX, hoverY);
    ctx.scale(scale, scale);

    const morph = ((variantIndex % 3) + 3) % 3;
    const species = [
      // 0: Azure Emperor (Anax imperator)
      { bodyDark: '#0369a1', body: '#0284c7', band: '#7dd3fc', thorax: '#0ea5e9', wing: 'rgba(224, 242, 254, 0.86)', vein: 'rgba(14, 165, 233, 0.62)', eye: '#0c4a6e', eyeRim: '#38bdf8' },
      // 1: Emerald Darner (Anax junius)
      { bodyDark: '#047857', body: '#059669', band: '#6ee7b7', thorax: '#10b981', wing: 'rgba(236, 253, 245, 0.86)', vein: 'rgba(16, 185, 129, 0.62)', eye: '#064e3b', eyeRim: '#34d399' },
      // 2: Scarlet Skimmer (Crocothemis erythraea)
      { bodyDark: '#b91c1c', body: '#dc2626', band: '#fca5a5', thorax: '#ef4444', wing: 'rgba(254, 242, 242, 0.86)', vein: 'rgba(239, 68, 68, 0.56)', eye: '#7f1d1d', eyeRim: '#f87171' },
    ];
    const sp = species[morph];

    // Translucent iridescent veined forewings & hindwings
    const dFlap = Math.sin(time * 36) * 1.15;
    for (const side of [-1, 1]) {
      const wGrad = ctx.createLinearGradient(0, -4, side * 14, 2);
      wGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      wGrad.addColorStop(0.65, sp.wing);
      wGrad.addColorStop(1, 'rgba(255, 255, 255, 0.35)');
      ctx.fillStyle = wGrad;
      ctx.strokeStyle = sp.vein;
      ctx.lineWidth = 0.65;
      // Forewing
      ctx.beginPath();
      ctx.ellipse(side * 7.2, -2.9 + dFlap, 6.8, 1.75, side * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Wingtip stigma mark
      ctx.fillStyle = sp.bodyDark;
      ctx.fillRect(side > 0 ? 11.1 : -12.6, -3.1 + dFlap, 1.5, 0.85);
      // Cross-vein detail
      ctx.beginPath();
      ctx.moveTo(side * 1.2, -2.9 + dFlap * 0.2);
      ctx.lineTo(side * 12.2, -2.8 + dFlap);
      ctx.stroke();
      // Hindwing
      ctx.fillStyle = wGrad;
      ctx.beginPath();
      ctx.ellipse(side * 6.0, 0.3 - dFlap, 5.7, 1.55, side * -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Metallic gradient segmented abdomen with forked tail clasps
    const abGrad = ctx.createLinearGradient(-1.3, 0, 1.3, 0);
    abGrad.addColorStop(0, sp.bodyDark);
    abGrad.addColorStop(0.5, sp.band);
    abGrad.addColorStop(1, sp.body);
    ctx.fillStyle = abGrad;
    ctx.beginPath();
    ctx.roundRect(-1.25, -2.6, 2.5, 12.4, 1.2);
    ctx.fill();
    ctx.fillStyle = '#09090b';
    for (let seg = 0; seg < 4; seg++) {
      ctx.fillRect(-1.25, -0.3 + seg * 2.4, 2.5, 0.55);
    }
    // Tail cerci
    ctx.strokeStyle = sp.bodyDark;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-0.5, 9.6); ctx.lineTo(-1.2, 11.2);
    ctx.moveTo(0.5, 9.6); ctx.lineTo(1.2, 11.2);
    ctx.stroke();

    // Iridescent muscular thorax with sheen highlight
    const thGrad = ctx.createLinearGradient(-2.3, -5.8, 2.3, -1.2);
    thGrad.addColorStop(0, sp.band);
    thGrad.addColorStop(0.55, sp.thorax);
    thGrad.addColorStop(1, sp.bodyDark);
    ctx.fillStyle = thGrad;
    ctx.beginPath();
    ctx.ellipse(0, -3.5, 2.35, 2.65, 0, 0, Math.PI * 2);
    ctx.fill();

    // Broad wraparound jewel compound eyes with twin specular glints
    for (const side of [-1, 1]) {
      ctx.fillStyle = sp.eyeRim;
      ctx.beginPath();
      ctx.arc(side * 1.45, -6.2, 1.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sp.eye;
      ctx.beginPath();
      ctx.arc(side * 1.4, -6.1, 1.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.beginPath();
      ctx.arc(side * 1.4 - 0.38, -6.6, 0.52, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // Studio-crafted bioluminescent Firefly / Lightning Bug (3 morphs: Bayou Lime, Lantern Gold, Marsh Aqua)
  public drawFireflySprite(
    ctx: CanvasRenderingContext2D,
    time: number,
    scale: number = 1,
    variantIndex: number = 0
  ) {
    const s = Math.max(0.65, Math.abs(scale));
    const safeV = ((variantIndex % 3) + 3) % 3;
    const glowPal = [
      { outer: 'rgba(190, 242, 100, ', mid: 'rgba(217, 249, 157, ', core: '#fef9c3' },
      { outer: 'rgba(250, 204, 21, ', mid: 'rgba(254, 240, 138, ', core: '#fffbeb' },
      { outer: 'rgba(103, 232, 249, ', mid: 'rgba(165, 243, 252, ', core: '#ecfeff' },
    ][safeV];
    const pulse = 0.32 + 0.68 * Math.pow(0.5 + 0.5 * Math.sin(time * 3.8 + safeV * 1.7), 1.6);

    // Zero-alloc pulsing bioluminescent lantern halo beneath the beetle sprite
    ctx.save();
    ctx.translate(0, Math.sin(time * 4.2 + safeV) * 2.2 * s);
    ctx.fillStyle = `${glowPal.outer}${(pulse * 0.24).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(-4.2 * s, 2.2 * s, 12.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `${glowPal.mid}${(pulse * 0.38).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(-4.2 * s, 2.2 * s, 6.8 * s, 0, Math.PI * 2);
    ctx.fill();

    const bw = Math.ceil(54 * s);
    const bh = Math.ceil(46 * s);
    const thickness = Math.max(1.2, Math.min(2.0, 1.38 * Math.sqrt(s)));
    if (this.lastRenderTime > 0) {
      const period = 0.32;
      const frameIdx = Math.floor(((((time % period) + period) % period) / period) * 6) % 6;
      const qTime = (frameIdx / 6) * period;
      this.drawCyclicOutlinedStamp(
        ctx,
        `ffly_${safeV}_${Math.round(s * 6)}`,
        frameIdx,
        6,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh / 2),
        (octx) => this._drawFireflySprite(octx, qTime, scale, safeV, glowPal.core),
        thickness
      );
    } else {
      this.drawCartoonOutlined(
        ctx,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh / 2),
        (octx) => this._drawFireflySprite(octx, time, scale, safeV, glowPal.core),
        thickness
      );
    }
    ctx.restore();
  }

  private _drawFireflySprite(
    ctx: CanvasRenderingContext2D,
    time: number,
    scale: number,
    variantIndex: number,
    coreColor: string
  ) {
    ctx.save();
    ctx.scale(scale, scale);
    const wingBeat = Math.sin(time * 28) * 2.2;
    const shellPal = [
      { wing: '#365314', wingHi: '#65a30d', collar: '#f97316', lantern: '#bef264' },
      { wing: '#451a03', wingHi: '#92400e', collar: '#fbbf24', lantern: '#fde047' },
      { wing: '#164e63', wingHi: '#0e7490', collar: '#38bdf8', lantern: '#67e8f9' },
    ][variantIndex];

    // Fluttering translucent hindwings beneath raised elytra
    ctx.fillStyle = 'rgba(248, 250, 252, 0.78)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.ellipse(-1.2, -4.4 + wingBeat * 0.45, 5.4, 2.0, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tucked beetle legs
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(0.8, 1.5); ctx.lineTo(-0.2, 4.4);
    ctx.moveTo(2.4, 1.3); ctx.lineTo(2.1, 4.1);
    ctx.stroke();

    // Segmented glowing lantern abdomen tip
    const abGrad = ctx.createLinearGradient(-7.6, -1, -1.6, 3.8);
    abGrad.addColorStop(0, coreColor);
    abGrad.addColorStop(0.55, shellPal.lantern);
    abGrad.addColorStop(1, '#3f3f46');
    ctx.fillStyle = abGrad;
    ctx.beginPath();
    ctx.ellipse(-4.0, 1.5, 4.2, 2.5, -0.22, 0, Math.PI * 2);
    ctx.fill();

    // Raised glossy elytra wing casing with gradient sheen
    const elGrad = ctx.createLinearGradient(-4, -3.5, 2.5, 1.2);
    elGrad.addColorStop(0, shellPal.wingHi);
    elGrad.addColorStop(1, shellPal.wing);
    ctx.fillStyle = elGrad;
    ctx.beginPath();
    ctx.ellipse(-0.2, -1.2, 4.9, 2.2, -0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-0.6, -2.0, 2.2, 0.65, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Warm pronotum shield collar
    ctx.fillStyle = shellPal.collar;
    ctx.beginPath();
    ctx.ellipse(3.6, -0.4, 2.1, 2.3, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Dark head, glossy eye & curved antennae
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(5.4, 0.1, 1.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(5.8, -0.35, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(6.2, -0.8); ctx.quadraticCurveTo(7.4, -2.6, 8.6, -3.1);
    ctx.moveTo(6.4, 0.2); ctx.quadraticCurveTo(7.9, -0.6, 8.9, -1.4);
    ctx.stroke();

    ctx.restore();
  }

  public drawHoneybeeSprite(
    ctx: CanvasRenderingContext2D,
    time: number,
    scale: number = 1,
    variantIndex: number = 0
  ) {
    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil(64 * s);
    const bh = Math.ceil(64 * s);
    const thickness = Math.max(1.25, Math.min(2.1, 1.45 * Math.sqrt(s)));
    if (this.lastRenderTime > 0) {
      const period = 0.24;
      const frameIdx = Math.floor(((((time % period) + period) % period) / period) * 6) % 6;
      const qTime = (frameIdx / 6) * period;
      ctx.save();
      ctx.translate(0, Math.sin(time * 7.5) * 3.5 * s);
      this.drawCyclicOutlinedStamp(
        ctx,
        `bee_${((variantIndex % 3) + 3) % 3}_${Math.round(s * 6)}`,
        frameIdx,
        6,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh / 2),
        (octx) => this._drawHoneybeeSprite(octx, qTime, scale, variantIndex),
        thickness
      );
      ctx.restore();
      return;
    }
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh / 2),
      (octx) => this._drawHoneybeeSprite(octx, time, scale, variantIndex),
      thickness
    );
  }

  private _drawHoneybeeSprite(
    ctx: CanvasRenderingContext2D,
    time: number,
    scale: number = 1,
    variantIndex: number = 0
  ) {
    ctx.save();
    const buzzY = Math.sin(time * 7.5) * 3.5 * scale;
    ctx.translate(0, buzzY);
    ctx.scale(scale, scale);

    const morph = ((variantIndex % 3) + 3) % 3;
    const species = [
      // 0: Golden Italian Honeybee (Apis mellifera ligustica)
      { body: '#facc15', thorax: '#d97706', stripe: '#1c1917', pollen: '#fde047', rx: 5.4, ry: 3.7 },
      // 1: Dark Carniolan Honeybee (Apis mellifera carnica)
      { body: '#d97706', thorax: '#57534e', stripe: '#0f172a', pollen: '#fbbf24', rx: 5.3, ry: 3.6 },
      // 2: Alpine Bumblebee (Bombus alpinus)
      { body: '#fef08a', thorax: '#1c1917', stripe: '#09090b', pollen: '#f59e0b', rx: 6.1, ry: 4.5 },
    ];
    const sp = species[morph];

    // Vibrating veined translucent wings
    ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.6)';
    ctx.lineWidth = 0.55;
    const wBuzz = Math.sin(time * 48) * 1.1;
    ctx.beginPath();
    ctx.ellipse(-1.4, -4.6 + wBuzz, 3.6, 2.0, -0.32, 0, Math.PI * 2);
    ctx.ellipse(2.0, -4.6 - wBuzz, 3.4, 1.9, 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pollen baskets on hind legs
    ctx.fillStyle = sp.pollen;
    ctx.beginPath();
    ctx.arc(-1.8, 3.8, 1.25, 0, Math.PI * 2);
    ctx.arc(0.8, 3.9, 1.1, 0, Math.PI * 2);
    ctx.fill();

    // Fuzzy striped abdomen with 3-stop golden gradient sheen
    const beeGrad = ctx.createLinearGradient(0, -sp.ry, 0, sp.ry);
    beeGrad.addColorStop(0, sp.pollen);
    beeGrad.addColorStop(0.5, sp.body);
    beeGrad.addColorStop(1, sp.thorax);
    ctx.fillStyle = beeGrad;
    ctx.beginPath();
    ctx.ellipse(-0.4, 0.2, sp.rx, sp.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Velvety thorax collar
    ctx.fillStyle = sp.thorax;
    ctx.beginPath();
    ctx.ellipse(2.4, -0.1, 2.4, 3.05, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.beginPath();
    ctx.ellipse(2.2, -1.6, 1.4, 0.85, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Crisp contoured black bands & stinger
    ctx.fillStyle = sp.stripe;
    ctx.beginPath();
    ctx.ellipse(-3.0, 0.2, 0.95, sp.ry * 0.86, 0, 0, Math.PI * 2);
    ctx.ellipse(-0.2, 0.2, 0.95, sp.ry * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-sp.rx - 0.1, 0.1);
    ctx.lineTo(-sp.rx - 2.4, 0.45);
    ctx.lineTo(-sp.rx - 0.1, 1.15);
    ctx.closePath();
    ctx.fill();

    // Head, compound eye & delicate antennae
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(4.8, -0.3, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(5.2, -1.2, 0.9, 0.9);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(5.8, -1.7); ctx.lineTo(7.4, -3.4);
    ctx.moveTo(6.1, -1.1); ctx.lineTo(7.8, -2.0);
    ctx.stroke();

    ctx.restore();
  }

  public drawLadybugSprite(
    ctx: CanvasRenderingContext2D,
    time: number,
    scale: number = 1,
    variantIndex: number = 0
  ) {
    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil(64 * s);
    const bh = Math.ceil(64 * s);
    const thickness = Math.max(1.25, Math.min(2.1, 1.45 * Math.sqrt(s)));
    if (this.lastRenderTime > 0) {
      ctx.save();
      ctx.translate(Math.sin(time * 4) * 1.5 * s, 0);
      this.drawCachedOutlinedStamp(
        ctx,
        `ladybug_${((variantIndex % 3) + 3) % 3}_${Math.round(s * 6)}`,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh / 2),
        (octx) => this._drawLadybugSprite(octx, 0, scale, variantIndex),
        thickness
      );
      ctx.restore();
      return;
    }
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh / 2),
      (octx) => this._drawLadybugSprite(octx, time, scale, variantIndex),
      thickness
    );
  }

  private _drawLadybugSprite(
    ctx: CanvasRenderingContext2D,
    time: number,
    scale: number = 1,
    variantIndex: number = 0
  ) {
    ctx.save();
    const crawl = Math.sin(time * 4) * 1.5 * scale;
    ctx.translate(crawl, 0);
    ctx.scale(scale, scale);

    const morph = ((variantIndex % 3) + 3) % 3;
    const species = [
      // 0: Seven-Spot Crimson (Coccinella septempunctata)
      { shell: '#dc2626', rim: '#7f1d1d', spot: '#0f172a' },
      // 1: Golden 22-Spot (Psyllobora vigintiduopunctata)
      { shell: '#facc15', rim: '#a16207', spot: '#1c1917' },
      // 2: Harlequin Orange (Harmonia axyridis)
      { shell: '#f97316', rim: '#9a3412', spot: '#0f172a' },
    ];
    const sp = species[morph];

    // Tiny articulated legs
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-4, 3.6, 1.3, 2.1);
    ctx.fillRect(-0.6, 3.9, 1.3, 2.1);
    ctx.fillRect(2.8, 3.6, 1.3, 2.1);

    // Glossy domed elytra shell with 2-stop radial lacquer sheen
    const ladyGrad = ctx.createRadialGradient(-2.0, -2.2, 0.8, -0.3, 0, 6.0);
    ladyGrad.addColorStop(0, '#ffffff');
    ladyGrad.addColorStop(0.22, sp.shell);
    ladyGrad.addColorStop(1, sp.rim);
    ctx.fillStyle = ladyGrad;
    ctx.strokeStyle = sp.rim;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.ellipse(-0.3, 0, 5.5, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pronotum & head with authentic white cheek spots
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(4.2, 0, 2.3, 3.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(3.4, -2.0, 1.2, 1.1);
    ctx.fillRect(3.4, 0.9, 1.2, 1.1);

    // Antennae
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(6.1, -1.2); ctx.lineTo(7.6, -2.6);
    ctx.moveTo(6.1, 1.2); ctx.lineTo(7.6, 2.6);
    ctx.stroke();

    // Central wing seam & symmetrical spots
    ctx.fillStyle = sp.spot;
    ctx.fillRect(-5.4, -0.35, 8.2, 0.7);
    ctx.beginPath();
    ctx.arc(-2.9, -2.2, 1.0, 0, Math.PI * 2);
    ctx.arc(-0.2, -2.0, 1.05, 0, Math.PI * 2);
    ctx.arc(-2.9, 2.2, 1.0, 0, Math.PI * 2);
    ctx.arc(-0.2, 2.0, 1.05, 0, Math.PI * 2);
    ctx.arc(1.7, 0, 0.85, 0, Math.PI * 2);
    ctx.fill();

    // Curved specular dome sheen
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.beginPath();
    ctx.ellipse(-2.0, -3.2, 2.1, 0.8, -0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // --- Realistic Jungle Viper / Snake Sprite (4 Natural Rainforest Color Morphs) ---

  public drawSnakeSprite(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    facingLeft: boolean,
    animTimer: number,
    scale: number = 1,
    variantIndex: number = 0,
    isInfected: boolean = false,
    isDesert: boolean = false
  ) {
    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil((width + 56) * s);
    const bh = Math.ceil((height + 48) * s);
    const thickness = Math.max(1.45, Math.min(2.4, 1.6 * Math.sqrt(s)));
    if (this.lastRenderTime > 0) {
      const period = (Math.PI * 2) / 6.5; // Smooth slither & rattle cycle (0.967s -> 12.4 FPS)
      const norm = ((animTimer % period) + period) % period;
      const frameIdx = Math.floor((norm / period) * 12) % 12;
      const qTime = (frameIdx / 12) * period;
      const baseKey = `snake_${Math.round(width)}_${Math.round(height)}_${facingLeft ? 1 : 0}_${((variantIndex % 5) + 5) % 5}_${isInfected ? 1 : 0}_${isDesert ? 1 : 0}_${Math.round(s * 6)}`;
      ctx.save();
      ctx.translate(Math.sin(animTimer * 6.5) * 1.1, 0);
      this.drawCyclicOutlinedStamp(
        ctx,
        baseKey,
        frameIdx,
        12,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh / 2),
        (octx) => this._drawSnakeSprite(octx, width, height, facingLeft, qTime, scale, variantIndex, isInfected, isDesert),
        thickness
      );
      ctx.restore();
      return;
    }
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh / 2),
      (octx) => this._drawSnakeSprite(octx, width, height, facingLeft, animTimer, scale, variantIndex, isInfected, isDesert),
      thickness
    );
  }

  private _drawSnakeSprite(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    facingLeft: boolean,
    animTimer: number,
    scale: number = 1,
    variantIndex: number = 0,
    isInfected: boolean = false,
    isDesert: boolean = false
  ) {
    ctx.save();
    ctx.scale(scale * (facingLeft ? -1 : 1), scale);
    const halfW = width / 2;
    const halfH = height / 2;

    const isRattlesnake = isDesert || variantIndex === 4;
    const morph = ((variantIndex % 4) + 4) % 4;
    const palettes = [
      // 0: Emerald Jungle Viper
      { body: '#16a34a', dark: '#052e16', pattern: '#86efac', belly: '#fef08a', head: '#15803d', eye: '#facc15', isRinged: false },
      // 1: Golden Eyelash Viper
      { body: '#eab308', dark: '#713f12', pattern: '#fef08a', belly: '#fef9c3', head: '#ca8a04', eye: '#dc2626', isRinged: false },
      // 2: Scarlet Coral Viper
      { body: '#ef4444', dark: '#18181b', pattern: '#fde047', belly: '#fecaca', head: '#18181b', eye: '#facc15', isRinged: true },
      // 3: Amethyst Rainforest Bushmaster
      { body: '#6d4c41', dark: '#1c1917', pattern: '#d6d3d1', belly: '#f5f5f4', head: '#4e342e', eye: '#f59e0b', isRinged: false },
    ];
    const desertPalettes = [
      // Desert Diamondback Rattlesnake
      { body: '#dfb886', dark: '#6b4226', pattern: '#c2410c', belly: '#fefce8', head: '#cfa168', eye: '#facc15', isRinged: false },
      // Mojave Sidewinder Rattlesnake
      { body: '#cf9d6c', dark: '#57371d', pattern: '#9a3412', belly: '#fef3c7', head: '#bc8856', eye: '#f59e0b', isRinged: false },
    ];
    const infectedPalette = {
      body: '#180408', dark: '#050102', pattern: '#ef4444', belly: '#991b1b', head: '#24060b', eye: '#ff1e1e', isRinged: false,
    };
    const p = isInfected ? infectedPalette : (isRattlesnake ? desertPalettes[morph % desertPalettes.length] : palettes[morph]);

    const slitherPhase = animTimer * 9.8;
    const baseY = halfH - 2.6;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(-1, halfH - 0.3, halfW * 0.9, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Multi-segment sinuous viper body from tapered rattle/tail to flared hood neck
    const segments = 14;
    const segPoints: Array<{ x: number; y: number; r: number }> = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const x = -halfW + 2 + t * (width - 10);
      const waveAmp = 2.9 * Math.sin(t * Math.PI);
      const y = baseY - Math.abs(Math.sin(slitherPhase - t * 5.2)) * waveAmp - (t > 0.76 ? (t - 0.76) * 21 : 0);
      const r = t < 0.18 ? 1.2 + t * 8.5 : (t > 0.84 ? 3.5 - (t - 0.84) * 3.5 : 3.1 + Math.sin(t * Math.PI) * 1.1);
      segPoints.push({ x, y, r });
    }

    // Desert rattlesnake tail rattle beads!
    if (isRattlesnake) {
      const tail = segPoints[0];
      const rattleShake = Math.sin(animTimer * 36) * 0.8;
      for (let rb = 0; rb < 3; rb++) {
        ctx.fillStyle = rb % 2 === 0 ? '#d97706' : '#fef08a';
        ctx.beginPath();
        ctx.arc(tail.x - 1.5 - rb * 1.6, tail.y - 1.2 - rb * 0.7 + rattleShake, 1.45 - rb * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 1. Bold scale contour pass
    for (let i = 0; i < segPoints.length; i++) {
      const pt = segPoints[i];
      ctx.fillStyle = p.dark;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r + 1.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Overlapping armored scales, ventral scutes & diamond saddles
    for (let i = 0; i < segPoints.length; i++) {
      const pt = segPoints[i];
      let fill = p.body;
      if (p.isRinged) {
        const band = i % 4;
        fill = band === 0 ? p.dark : (band === 1 ? p.pattern : p.body);
      }
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();

      // Segmented cream belly plates
      ctx.fillStyle = p.belly;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y + pt.r * 0.42, pt.r * 0.56, 0, Math.PI);
      ctx.fill();

      // Rich dorsal diamond saddles
      if (!p.isRinged && i > 1 && i < segPoints.length - 1 && i % 2 === 0) {
        ctx.fillStyle = p.dark;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - pt.r * 0.92);
        ctx.lineTo(pt.x + pt.r * 0.72, pt.y - pt.r * 0.12);
        ctx.lineTo(pt.x, pt.y + pt.r * 0.34);
        ctx.lineTo(pt.x - pt.r * 0.72, pt.y - pt.r * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = p.pattern;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y - pt.r * 0.26, pt.r * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glossy wet dorsal scale gleam
      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y - pt.r * 0.48, pt.r * 0.5, pt.r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Flared Viper Hood & Sculpted Venomous Head
    const neck = segPoints[segPoints.length - 1];
    const headBob = Math.sin(animTimer * 6.5) * 0.85;
    const hx = neck.x + 2.8;
    const hy = neck.y - 1.3 + headBob;

    // Subtle flared viper hood behind skull
    ctx.fillStyle = p.dark;
    ctx.beginPath();
    ctx.ellipse(neck.x - 0.5, neck.y + 1.2, 4.4, 5.2, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.pattern;
    ctx.beginPath();
    ctx.ellipse(neck.x - 0.3, neck.y + 1.2, 2.8, 3.6, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Flickering forked crimson tongue
    const tongueCycle = (animTimer * 2.5) % 1;
    if (tongueCycle < 0.38) {
      const ext = Math.sin((tongueCycle / 0.38) * Math.PI);
      const tLen = 3.8 + ext * 5.0;
      const tipX = hx + 6.0 + tLen;
      const tipY = hy + 0.6 + Math.sin(animTimer * 38) * 1.0;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(hx + 5.2, hy + 0.5);
      ctx.lineTo(tipX - 2.0, tipY);
      ctx.moveTo(tipX - 2.0, tipY);
      ctx.lineTo(tipX, tipY - 1.8);
      ctx.moveTo(tipX - 2.0, tipY);
      ctx.lineTo(tipX, tipY + 1.7);
      ctx.stroke();
    }

    // Head dark contour
    ctx.fillStyle = p.dark;
    ctx.beginPath();
    ctx.moveTo(hx - 4.8, hy - 4.0);
    ctx.lineTo(hx + 6.8, hy - 1.2);
    ctx.lineTo(hx + 6.6, hy + 2.0);
    ctx.lineTo(hx - 3.8, hy + 3.8);
    ctx.closePath();
    ctx.fill();

    // Head upper fill
    ctx.fillStyle = p.head;
    ctx.beginPath();
    ctx.moveTo(hx - 3.8, hy - 3.1);
    ctx.lineTo(hx + 5.8, hy - 0.7);
    ctx.lineTo(hx + 5.5, hy + 1.4);
    ctx.lineTo(hx - 3.0, hy + 2.8);
    ctx.closePath();
    ctx.fill();

    // Desert Horned Viper supraocular horns!
    if (isDesert) {
      ctx.fillStyle = p.dark;
      ctx.beginPath();
      ctx.moveTo(hx - 0.8, hy - 2.8);
      ctx.lineTo(hx - 2.2, hy - 6.0);
      ctx.lineTo(hx + 1.0, hy - 2.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = p.belly;
      ctx.fillRect(hx - 1.5, hy - 5.2, 0.9, 2.0);
    }

    // Pale jaw + twin curved venom fangs
    ctx.fillStyle = p.belly;
    ctx.fillRect(hx - 1.5, hy + 1.3, 6.2, 1.1);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(hx + 2.8, hy + 1.8);
    ctx.lineTo(hx + 3.6, hy + 3.8);
    ctx.lineTo(hx + 4.3, hy + 1.8);
    ctx.closePath();
    ctx.fill();

    // Armored supraocular brow ridge
    ctx.fillStyle = p.pattern;
    ctx.fillRect(hx - 0.8, hy - 2.7, 3.6, 1.0);

    // Fierce vertical-slit jewel reptile eye
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.ellipse(hx + 1.2, hy - 0.7, 1.85, 1.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.eye;
    ctx.beginPath();
    ctx.ellipse(hx + 1.2, hy - 0.7, 1.45, 1.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#09090b';
    ctx.fillRect(hx + 0.95, hy - 1.75, 0.55, 2.1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(hx + 1.5, hy - 1.4, 0.65, 0.65);

    ctx.restore();
  }

  /**
   * Biome-authentic enemy coat selection:
   * 1. Grass / Plains biome ('coop', 'trail', 'juvenile', 'fields'): regular + other non-arctic coats (NO Arctic White).
   * 2. Jungle biome ('jungle'): exact same non-arctic coats as Plains (NO Arctic White), plus all 4 snake morphs.
   * 3. Snowy / Arctic biome ('storm', 'snowy'): ONLY Arctic White and regular coat (NOT the rest).
   */
  private getBiomeEnemyVariant(enemy: Enemy, levelTheme?: LevelConfig['theme']): number {
    if (enemy.type === 'snake') {
      return this.hashVariant(enemy.id, 4);
    }

    const isSnowy = levelTheme === 'storm' || levelTheme === 'snowy';
    let allowed: number[];

    if (enemy.type === 'wolf') {
      // Wolf palettes: 0=Timber Grey (regular), 1=Arctic White, 2=Cinnamon, 3=Melanistic Black
      allowed = isSnowy ? [0, 1] : [0, 2, 3];
    } else if (enemy.type === 'fox') {
      // Fox palettes: 0=Red Fox (regular), 1=Silver Fox, 2=Cross Fox, 3=Arctic White
      allowed = isSnowy ? [0, 3] : [0, 1, 2];
    } else {
      // Bear palettes: 0=Grizzly Brown (regular), 1=Kodiak Cinnamon, 2=Polar/Arctic White, 3=Black Bear
      allowed = isSnowy ? [0, 2] : [0, 1, 3];
    }

    return allowed[this.hashVariant(enemy.id, allowed.length)];
  }

  // --- Enemies (Wolf, Fox, Snake, Bear): Render in-combat on platforms ---

  public renderEnemy(enemy: Enemy, camera: Camera, levelTheme?: LevelConfig['theme'], levelId?: number) {
    if (enemy.state === 'defeated') return;
    const ctx = this.ctx;
    const sx = enemy.x - camera.x;
    const sy = enemy.y - camera.y;

    if (sx + enemy.width < -60 || sx > this.canvas.width + 60) return;

    const isInfected = Boolean(levelId === 30 || levelTheme === 'fields' || enemy.isBossSummon);

    ctx.save();

    if (enemy.hurtTimer > 0) {
      // Subtle hurt blink/alpha so the creature texture and detail are never replaced or lost
      ctx.globalAlpha = 0.75;
    }

    const isLeft = enemy.facing === 'left';
    ctx.translate(sx + enemy.width / 2, sy + enemy.height / 2);

    const halfW = enemy.width / 2;
    const halfH = enemy.height / 2;

    // 1. Dark crimson-and-black cursed corruption aura behind Level 30 infected enemies
    if (isInfected) {
      const pulse = 0.55 + Math.sin(enemy.animTimer * 7.5) * 0.25;
      const auraR = Math.max(enemy.width, enemy.height) * 0.82;
      const auraGrad = ctx.createRadialGradient(0, 0, 3, 0, 0, auraR);
      auraGrad.addColorStop(0, `rgba(220, 38, 38, ${0.42 * pulse})`);
      auraGrad.addColorStop(0.55, `rgba(12, 2, 5, ${0.52 * pulse})`);
      auraGrad.addColorStop(1, 'rgba(12, 2, 5, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    const variantIdx = this.getBiomeEnemyVariant(enemy, levelTheme);
    if (enemy.type === 'wolf') {
      this.drawWolfSprite(ctx, enemy.width, enemy.height, isLeft, enemy.animTimer, 1, variantIdx, isInfected);
    } else if (enemy.type === 'fox') {
      this.drawFoxSprite(ctx, enemy.width, enemy.height, isLeft, enemy.animTimer, 1, variantIdx, isInfected);
    } else if (enemy.type === 'snake') {
      this.drawSnakeSprite(ctx, enemy.width, enemy.height, isLeft, enemy.animTimer, 1, variantIdx, isInfected, levelTheme === 'desert');
    } else {
      this.drawBearSprite(ctx, enemy.width, enemy.height, isLeft, enemy.animTimer, 1, variantIdx, isInfected);
    }

    // 2. Crimson corruption veins, dark tendrils & drifting red-and-black infection spores
    if (isInfected) {
      const dir = isLeft ? -1 : 1;
      const veinPulse = 0.7 + Math.sin(enemy.animTimer * 9.5) * 0.3;

      // Glowing crimson corruption veins etched across the beast's body
      ctx.save();
      ctx.strokeStyle = `rgba(239, 68, 68, ${veinPulse})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-halfW * 0.35 * dir, -halfH * 0.15);
      ctx.lineTo(-halfW * 0.08 * dir, halfH * 0.08);
      ctx.lineTo(halfW * 0.14 * dir, -halfH * 0.22);
      ctx.moveTo(-halfW * 0.08 * dir, halfH * 0.08);
      ctx.lineTo(halfW * 0.26 * dir, halfH * 0.2);
      ctx.stroke();

      // Glowing crimson eye flare
      const eyeX = dir * (enemy.type === 'bear' ? halfW - 3.5 : enemy.type === 'snake' ? halfW - 3 : halfW - 4.5);
      const eyeY = enemy.type === 'snake' ? -halfH + 4 : enemy.type === 'bear' ? -halfH + 8 : -halfH + 4.5;
      ctx.fillStyle = `rgba(255, 30, 30, ${0.85 * veinPulse})`;
      ctx.fillRect(eyeX - 1.5, eyeY - 1, 3, 2);
      ctx.fillStyle = '#fecaca';
      ctx.fillRect(eyeX - 0.5, eyeY - 0.5, 1, 1);

      // Rising red-and-black infection spores / shadow wisps
      for (let i = 0; i < 4; i++) {
        const phase = (enemy.animTimer * 1.4 + i * 0.25) % 1;
        const px = Math.round(Math.sin(enemy.animTimer * 4 + i * 1.7) * (halfW * 0.72));
        const py = Math.round(halfH * 0.25 - phase * (enemy.height + 12));
        const size = i % 2 === 0 ? 3 : 2.5;
        ctx.globalAlpha = (1 - phase) * 0.92;
        ctx.fillStyle = i % 2 === 0 ? '#090204' : '#ef4444';
        ctx.fillRect(px - 1, py - 1, size + 1, size + 1);
        ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#090204';
        ctx.fillRect(px, py, size - 1, size - 1);
      }
      ctx.restore();
    }

    if (enemy.health < enemy.maxHealth) {
      this.drawEnemyHearts(ctx, 0, -halfH - 14, enemy.health, enemy.maxHealth);
    }

    ctx.restore();
  }

  // --- Mini-Boss: Old Farmer Jed (Sprite + In-World Combat & Speech Bubble Renderer) ---

  public drawFarmerSprite(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    facingLeft: boolean,
    animTimer: number,
    scale: number = 1,
    state: FarmerMiniBoss['state'] = 'patrol',
    isSpeaking: boolean = false,
    hasPitchfork: boolean = true
  ) {
    ctx.save();
    if (scale !== 1) ctx.scale(scale, scale);
    const bw = Math.max(136, Math.ceil(width + 88));
    const bh = Math.max(116, Math.ceil(height + 60));
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh * 0.56),
      (octx) => this._drawFarmerSprite(octx, width, height, facingLeft, animTimer, 1, state, isSpeaking, hasPitchfork),
      1.6
    );
    ctx.restore();
  }

  private _drawFarmerSprite(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    facingLeft: boolean,
    animTimer: number,
    scale: number = 1,
    state: FarmerMiniBoss['state'] = 'patrol',
    isSpeaking: boolean = false,
    hasPitchfork: boolean = true
  ) {
    ctx.save();
    ctx.scale(scale * (facingLeft ? -1 : 1), scale);

    const isInjured = state === 'injured';
    const isDefeated = state === 'defeated';
    const isLunging = state === 'lunge';
    const isWindup = state === 'windup';
    const isWalking = state === 'patrol' || state === 'lunge';
    const stride = isWalking ? Math.sin(animTimer * (isLunging ? 18 : 10)) * 5 : 0;
    const hopOffset = isInjured ? -Math.abs(Math.sin(animTimer * 7)) * 3.5 : (isWalking ? -Math.abs(Math.sin(animTimer * 10)) * 1.8 : 0);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, height / 2 - 0.5, width * 0.46, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, hopOffset + (isDefeated ? 14 : 0));
    if (isDefeated) {
      ctx.rotate(-0.18);
    } else if (isLunging) {
      ctx.rotate(0.15);
    } else if (isWindup) {
      ctx.rotate(-0.14);
    }

    // 1. Sturdy Cuffed Denim Legs & Chunky Leather Farm Boots
    const legTop = 8;
    const bootY = height / 2 - 9;

    // Back leg + boot
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(-10 - stride * 0.6, legTop, 9.5, 15);
    ctx.fillStyle = '#60a5fa';
    ctx.fillRect(-10.5 - stride * 0.6, bootY - 2, 10.5, 2.5); // cuffed denim hem
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.roundRect(-11 - stride * 0.6, bootY, 13, 8.5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-9.5 - stride * 0.6, bootY + 1.2, 9.5, 3);
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(-11 - stride * 0.6, bootY + 6.8, 13, 1.8); // sole

    // Front leg (bandaged when pecked!)
    const frontLegLift = isInjured ? -5 : 0;
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(1 + stride * 0.6, legTop + frontLegLift, 9.5, 15);
    ctx.fillStyle = '#93c5fd';
    ctx.fillRect(0.5 + stride * 0.6, bootY - 2 + frontLegLift, 10.5, 2.5);
    ctx.fillStyle = '#5c2d16';
    ctx.beginPath();
    ctx.roundRect(1 + stride * 0.6, bootY + frontLegLift, 14, 8.5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#b45309';
    ctx.fillRect(2.5 + stride * 0.6, bootY + 1.2 + frontLegLift, 10.5, 3);
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(1 + stride * 0.6, bootY + 6.8 + frontLegLift, 14, 1.8);

    if (isInjured) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, legTop + 5.5 + frontLegLift, 11.5, 7.5);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(4, legTop + 8 + frontLegLift, 3.5, 1.2);
      ctx.fillRect(5.2, legTop + 6.8 + frontLegLift, 1.2, 3.5);
    }

    // 2. Rounded Storybook Flannel Torso & Stitched Denim Overalls
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.roundRect(-14, -13, 28, 23, 5);
    ctx.fill();
    // Crisp lumberjack plaid grid
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(-14, -7, 28, 2.2);
    ctx.fillRect(-14, 0.5, 28, 2.2);
    ctx.fillRect(-6, -13, 2.2, 23);
    ctx.fillRect(5, -13, 2.2, 23);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-13, -11, 6, 4);
    ctx.fillRect(8, -11, 5, 4);

    // Denim Overalls Bib, Pocket & Gold Stitching
    ctx.fillStyle = '#1e40af';
    ctx.beginPath();
    ctx.roundRect(-11, -5, 22, 16.5, 3);
    ctx.fill();
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(-9, -3.5, 18, 13);
    // Chest bib pocket
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(-4.5, -1, 9, 6.5);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-4.5, -1, 9, 6.5);
    // Overall straps
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(-9.5, -13, 4.2, 9.5);
    ctx.fillRect(5.3, -13, 4.2, 9.5);
    // Gleaming brass overall buttons
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(-7.4, -4.5, 1.8, 0, Math.PI * 2);
    ctx.arc(7.4, -4.5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Red neckerchief bandana at collar
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-6, -12.5);
    ctx.lineTo(6, -12.5);
    ctx.lineTo(0, -7.5);
    ctx.closePath();
    ctx.fill();

    // 3. Expressive Cartoon Farmer Head, Rosy Nose, Bushy Sideburns & Mustache
    ctx.fillStyle = '#f5c29b';
    ctx.beginPath();
    ctx.roundRect(-10, -28, 20, 16, 5);
    ctx.fill();
    // Ear + sideburn fluff
    ctx.fillStyle = '#eab186';
    ctx.beginPath();
    ctx.arc(-10.2, -20.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5c2d16';
    ctx.fillRect(-9.5, -24, 3, 5);
    // Warm rosy cheeks & rounded farmer nose
    ctx.fillStyle = '#fca5a5';
    ctx.beginPath();
    ctx.ellipse(-4.5, -18.5, 2.4, 1.6, 0, 0, Math.PI * 2);
    ctx.ellipse(5.5, -18.5, 2.4, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e59872';
    ctx.beginPath();
    ctx.ellipse(1.5, -19.2, 2.4, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive eyes with sclera & catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-3.5, -21.8, 2.4, 2.2, 0, 0, Math.PI * 2);
    ctx.ellipse(4.8, -21.8, 2.4, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-3.0, -21.8, 1.35, 0, Math.PI * 2);
    ctx.arc(5.3, -21.8, 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-3.6, -22.7, 0.8, 0.8);
    ctx.fillRect(4.7, -22.7, 0.8, 0.8);

    // Stern angled bushy eyebrows
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6.8, -25.2); ctx.lineTo(-1.2, -23.6);
    ctx.moveTo(8.0, -25.2); ctx.lineTo(2.4, -23.6);
    ctx.stroke();

    // Sculpted fluffy barnyard handlebar mustache
    ctx.fillStyle = '#5c2d16';
    ctx.beginPath();
    ctx.ellipse(-2.5, -16.2, 5.2, 2.5, -0.18, 0, Math.PI * 2);
    ctx.ellipse(4.8, -16.2, 5.2, 2.5, 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.ellipse(-2.0, -16.8, 3.6, 1.4, -0.15, 0, Math.PI * 2);
    ctx.ellipse(4.2, -16.8, 3.6, 1.4, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Animated speaking / yelping mouth
    if (isSpeaking || isInjured) {
      const mouthOpen = Math.sin(animTimer * 24) > 0 ? 3.5 : 1.8;
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(1.5, -13.6, 3.0, mouthOpen * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Handcrafted Woven Golden Straw Hat with Red Band & Wheat Stalk
    ctx.fillStyle = '#a16207';
    ctx.beginPath();
    ctx.ellipse(0, -28.0, 20.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(0, -29.2, 19.5, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Hat crown
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.roundRect(-11.5, -40, 23, 11.5, [6, 6, 1, 1]);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.roundRect(-9.5, -39, 15, 4.5, 3);
    ctx.fill();
    // Braided crimson hatband
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-11.5, -32.2, 23, 3.4);
    ctx.fillStyle = '#f87171';
    ctx.fillRect(-9.5, -31.6, 16, 1.1);
    // Jaunty straw wheat sprig tucked in hatband
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-8, -32);
    ctx.quadraticCurveTo(-14, -37, -16, -42);
    ctx.stroke();

    // 5. Front Arm & Forged Steel 3-Prong Pitchfork (or White Surrender Flag!)
    const armSwing = isLunging ? 9 : (isWindup ? -7 : Math.sin(animTimer * 10) * 2.2);
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.roundRect(4 + armSwing * 0.3, -9.5, 11, 6.5, 3);
    ctx.fill();
    ctx.fillStyle = '#f5c29b';
    ctx.beginPath();
    ctx.arc(15 + armSwing * 0.3, -6.2, 3.2, 0, Math.PI * 2);
    ctx.fill();

    if (isDefeated) {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(14, -31, 3, 25);
      const wave = Math.sin(animTimer * 8) * 2.2;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(17, -31);
      ctx.quadraticCurveTo(24, -32 + wave, 31, -30 + wave * 0.6);
      ctx.lineTo(31, -20 + wave * 0.6);
      ctx.quadraticCurveTo(24, -22 + wave, 17, -20);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (hasPitchfork && !isInjured) {
      ctx.save();
      ctx.translate(14.5 + armSwing * 0.5, -6);
      const forkAngle = isLunging ? 0.04 : (isWindup ? -0.45 : -0.18);
      ctx.rotate(forkAngle);
      // Polished hardwood shaft + leather wrap
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-19, -2.2, 37, 4.0);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-17, -2.0, 33, 1.5);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(-2, -2.4, 7, 4.4);
      // Forged steel curved 3-prong head
      ctx.fillStyle = isLunging ? '#e0f2fe' : '#cbd5e1';
      ctx.beginPath();
      ctx.roundRect(17.5, -8.5, 3.6, 17, 1.5);
      ctx.fill();
      ctx.fillRect(20, -8.5, 11, 2.6);
      ctx.fillRect(20, -1.3, 13, 2.6);
      ctx.fillRect(20, 5.9, 11, 2.6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(21, -8.2, 8, 1.0);
      ctx.fillRect(21, -1.0, 10, 1.0);
      if (isLunging) {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.8)';
        ctx.fillRect(29, -9.5, 6, 19);
      }
      ctx.restore();
    }

    // Comic stars spinning over head when injured or defeated
    if (isInjured || isDefeated) {
      for (let s = 0; s < 3; s++) {
        const ang = animTimer * 4.5 + (s * Math.PI * 2) / 3;
        const stx = Math.cos(ang) * 15;
        const sty = -44 + Math.sin(ang) * 4;
        ctx.fillStyle = s % 2 === 0 ? '#fde047' : '#ffffff';
        ctx.beginPath();
        ctx.arc(stx, sty, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  public renderFarmer(farmer: FarmerMiniBoss, camera: Camera, time: number) {
    const ctx = this.ctx;
    const sx = farmer.x - camera.x;
    const sy = farmer.y - camera.y;

    // Render any thrown hay bales even if Farmer is near edge
    farmer.projectiles.forEach(proj => {
      const px = proj.x - camera.x;
      const py = proj.y - camera.y;
      if (px < -40 || px > this.canvas.width + 40) return;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(proj.rotation);
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(-proj.radius, -proj.radius * 0.8, proj.radius * 2, proj.radius * 1.6);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-proj.radius + 2, -proj.radius * 0.8 + 2, proj.radius * 2 - 4, proj.radius * 1.6 - 4);
      // Twine straps on hay bale
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-proj.radius * 0.45, -proj.radius * 0.8, 2.5, proj.radius * 1.6);
      ctx.fillRect(proj.radius * 0.35, -proj.radius * 0.8, 2.5, proj.radius * 1.6);
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      ctx.strokeRect(-proj.radius, -proj.radius * 0.8, proj.radius * 2, proj.radius * 1.6);
      ctx.restore();
    });

    if (sx + farmer.width < -140 || sx > this.canvas.width + 140) return;

    ctx.save();
    if (farmer.hurtTimer > 0) {
      ctx.globalAlpha = 0.72;
    }

    const isSpeaking = farmer.speechTimer > 0 && farmer.speechText.length > 0;
    ctx.translate(sx + farmer.width / 2, sy + farmer.height / 2);
    this.drawFarmerSprite(
      ctx,
      farmer.width,
      farmer.height,
      farmer.facing === 'left',
      farmer.animTimer,
      1,
      farmer.state,
      isSpeaking,
      farmer.mode === 'adult_rematch' || farmer.state !== 'injured'
    );

    // Compact Mini-Boss HP bar above Farmer when actively fighting
    if (farmer.state !== 'idle' && farmer.state !== 'injured' && farmer.state !== 'defeated') {
      const barW = 68;
      const barH = 7;
      const barX = -barW / 2;
      const barY = -farmer.height / 2 - 22;

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(barX - 2, barY - 2, barW + 4, barH + 4);
      ctx.fillStyle = '#450a0a';
      ctx.fillRect(barX, barY, barW, barH);
      const dispRatio = Math.max(0, Math.min(1, farmer.displayHealth / Math.max(1, farmer.maxHealth)));
      const hpRatio = Math.max(0, Math.min(1, farmer.health / Math.max(1, farmer.maxHealth)));
      ctx.fillStyle = '#facc15';
      ctx.fillRect(barX, barY, barW * dispRatio, barH);
      ctx.fillStyle = farmer.mode === 'adult_rematch' ? '#f97316' : '#ef4444';
      ctx.fillRect(barX, barY, barW * hpRatio, barH);

      ctx.fillStyle = '#fef08a';
      ctx.font = '700 8px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      const title = farmer.mode === 'adult_rematch' ? 'FARMER JED · REMATCH' : 'FARMER JED';
      ctx.fillText(title, 0, barY - 5);
    }

    ctx.restore();

    // Upgraded Deluxe Speech Bubble & Profile Portrait when Old Farmer Jed speaks!
    if (isSpeaking) {
      const visibleText = farmer.speechText.slice(0, Math.max(1, Math.floor(farmer.speechCharIndex)));
      const isTyping = farmer.speechCharIndex < farmer.speechText.length;
      const cursor = isTyping && Math.floor(Date.now() / 220) % 2 === 0 ? '▮' : '';
      ctx.save();
      ctx.font = '700 9.5px "Silkscreen", monospace';

      const maxLineW = 228;
      const lines = this.wrapDialogueText(ctx, `“${visibleText}${cursor}”`, maxLineW, 2);
      const lineH = 14;
      const measuredW = Math.max(150, ...lines.map(l => ctx.measureText(l).width));
      const boxW = Math.max(180, Math.min(334, this.canvas.width - 24, Math.max(246, measuredW + 84)));
      const boxH = Math.max(72, lines.length * lineH + 44);

      const anchorX = sx + farmer.width / 2;
      const boxX = Math.max(12, Math.min(this.canvas.width - boxW - 12, anchorX - boxW / 2));
      const boxY = Math.max(66, sy - boxH - 34 + Math.sin(time * 5) * 1.4);

      this.drawDeluxeSpeechBubbleFrame(ctx, boxX, boxY, boxW, boxH, 'farmer', {
        side: 'bottom',
        pos: anchorX,
      });

      const pSize = 50;
      const px = boxX + 10;
      const py = boxY + Math.round((boxH - pSize) / 2);
      this.drawFarmerJedPortrait(ctx, px, py, pSize, isTyping || isSpeaking, time);

      const textX = boxX + 70;
      const plaqueLabel = 'OLD FARMER JED';
      ctx.font = '700 8px "Silkscreen", monospace';
      const plaqueW = Math.max(40, Math.min(boxW - 82, ctx.measureText(plaqueLabel).width + 14));
      const plaqueY = boxY + 9;

      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.roundRect(textX - 2, plaqueY, plaqueW, 14, 4);
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#fef3c7';
      ctx.fillText(plaqueLabel, textX + 5, plaqueY + 10);

      ctx.font = '700 9.5px "Silkscreen", monospace';
      lines.forEach((line, idx) => {
        const ly = boxY + 39 + idx * lineH;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.fillText(line, textX + 1, ly + 1);
        ctx.fillStyle = '#fef08a';
        ctx.fillText(line, textX, ly);
      });

      ctx.restore();
    }
  }

  // --- Protective Shield & Royal Champion Crown Renderers ---

  public drawShield(
    ctx: CanvasRenderingContext2D,
    walkBounce: number,
    _type: 'iron' | 'gold' | 'diamond',
    halfW: number,
    fireResistActive: boolean = false
  ) {
    ctx.save();
    ctx.translate(halfW + 4, walkBounce - 1);

    // Protective glowing barrier aura when guarding
    const auraGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, 26);
    if (fireResistActive) {
      auraGrad.addColorStop(0, 'rgba(251, 146, 60, 0.9)');
      auraGrad.addColorStop(0.5, 'rgba(239, 68, 68, 0.6)');
      auraGrad.addColorStop(0.85, 'rgba(250, 204, 21, 0.4)');
      auraGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    } else {
      auraGrad.addColorStop(0, 'rgba(56, 189, 248, 0.7)');
      auraGrad.addColorStop(0.7, 'rgba(250, 204, 21, 0.35)');
      auraGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    }
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();

    // RENDER THE EXACT SAME ROYAL SHIELD THAT SAM HOLDS & GIVES YOU!
    this.drawShieldSprite(ctx, 0.95);

    // If Fire-Resist buff is active, crown the shield with small dancing fire embers!
    if (fireResistActive) {
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-6, -14, 2.5, 3);
      ctx.fillRect(4, -14, 2.5, 3);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-1, -16, 3, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, -15, 1, 1);
    }

    ctx.restore();
  }

  public drawCrown(
    _ctx: CanvasRenderingContext2D,
    _walkBounce: number,
    _halfH: number,
    _stage: GrowthStage
  ) {
    // Detailed crown removed per user request: chick's natural tiny crest/crown is visible
    return;
  }

  // --- Boss Fight: The Ancient Cockatrice Rendering ---

  public renderCockatrice(boss: CockatriceBoss, camera: Camera, time: number) {
    if (boss.defeatSubState === 'escaped') return;
    const ctx = this.ctx;

    // 1. Render permanent/semi-permanent bite craters on the land platforms with grass and dirt!
    if (boss.bittenLandCraters && boss.bittenLandCraters.length > 0) {
      boss.bittenLandCraters.forEach(crater => {
        const cx = crater.x - camera.x;
        const cy = crater.y - camera.y;
        if (cx < -120 || cx > this.canvas.width + 120) return;

        ctx.save();
        // Dark jagged bite trench in the grass and dirt
        ctx.fillStyle = '#290c02';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 8, crater.width / 2, 20, 0, 0, Math.PI);
        ctx.fill();

        // Exposed deep earth layers
        ctx.fillStyle = '#451a03';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 12, (crater.width / 2) * 0.78, 14, 0, 0, Math.PI);
        ctx.fill();

        // Jagged dragon teeth puncture gouges + glowing volcanic scorch embers
        ctx.fillStyle = '#78350f';
        for (let tooth = -crater.width / 2 + 12; tooth < crater.width / 2 - 12; tooth += 22) {
          ctx.beginPath();
          ctx.moveTo(cx + tooth, cy + 2);
          ctx.lineTo(cx + tooth + 11, cy + 22);
          ctx.lineTo(cx + tooth + 22, cy + 2);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(249, 115, 22, 0.55)';
        ctx.fillRect(cx - crater.width * 0.25, cy + 10, 4, 2.5);
        ctx.fillRect(cx + crater.width * 0.14, cy + 13, 3.5, 2.5);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(cx - crater.width * 0.25 + 1, cy + 10.5, 2, 1.5);

        // Shredded grass fringes along crater edges
        ctx.fillStyle = '#15803d';
        for (let g = -crater.width / 2 + 4; g < crater.width / 2 - 4; g += 14) {
          ctx.fillRect(cx + g, cy - 2, 4, 7);
          ctx.fillRect(cx + g + 2, cy - 5, 2, 5);
        }
        ctx.restore();
      });
    }

    // 2. Render Stomp / Bite Danger Telegraph Warning on the targeted land platform
    if (boss.state === 'prepare_stomp' || boss.state === 'prepare_bite') {
      const tx = boss.biteTargetX - camera.x;
      const ty = boss.biteTargetY - camera.y;

      if (tx > -160 && tx < this.canvas.width + 160) {
        ctx.save();
        const pulse = 0.55 + Math.sin(time * 18) * 0.45;
        const warningW = 220;

        // Pulsating crimson hazard beacon over the targeted land platform (2 crisp layered bands, zero gradient alloc)
        ctx.fillStyle = `rgba(239, 68, 68, ${(pulse * 0.24).toFixed(2)})`;
        ctx.fillRect(tx - warningW / 2, ty - 50, warningW, 38);
        ctx.fillStyle = `rgba(220, 38, 38, ${(pulse * 0.62).toFixed(2)})`;
        ctx.fillRect(tx - warningW / 2, ty - 12, warningW, 32);

        // Flashing razor teeth outline across land platform
        ctx.strokeStyle = `rgba(254, 240, 138, ${pulse})`;
        ctx.lineWidth = 3;
        ctx.strokeRect(tx - warningW / 2, ty - 6, warningW, 36);

        // Serrated stomp teeth marks
        for (let t = -warningW / 2 + 10; t < warningW / 2 - 10; t += 24) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.moveTo(tx + t, ty - 5);
          ctx.lineTo(tx + t + 12, ty + 18);
          ctx.lineTo(tx + t + 24, ty - 5);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    } else if (boss.state === 'prepare_tail_whip') {
      // 360° Tail Whip floor sweep warning zone (cyan-gold whirlwind zone!)
      const tx = boss.biteTargetX - camera.x;
      const ty = boss.biteTargetY - camera.y;
      if (tx > -220 && tx < this.canvas.width + 220) {
        ctx.save();
        const pulse = 0.5 + Math.sin(time * 20) * 0.45;
        const sweepW = 340;
        ctx.fillStyle = `rgba(56, 189, 248, ${(pulse * 0.25).toFixed(2)})`;
        ctx.fillRect(tx - sweepW / 2, ty - 28, sweepW, 28);
        ctx.strokeStyle = `rgba(250, 204, 21, ${(0.55 + pulse * 0.45).toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.strokeRect(tx - sweepW / 2, ty - 8, sweepW, 12);
        ctx.restore();
      }
    }

    // 2.5. Render Summoning Telegraph Runes (no warning text banners)
    if (boss.state === 'prepare_summon') {
      const waveType = boss.summonWaveType || 'wolf';
      const offsets = waveType === 'bear' ? [-280, 280] : [-340, 20, 340];
      const groundY = 460 - camera.y;
      const pulse = 0.5 + Math.sin(time * 16) * 0.45;

      ctx.save();
      offsets.forEach((offset) => {
        const rx = 800 + offset - camera.x;
        if (rx < -80 || rx > this.canvas.width + 80) return;

        ctx.fillStyle = `rgba(168, 85, 247, ${pulse * 0.32})`;
        ctx.fillRect(rx - 28, groundY - 46, 56, 46);

        ctx.strokeStyle = pulse > 0.5 ? '#c084fc' : '#f43f5e';
        ctx.lineWidth = 3;
        ctx.strokeRect(rx - 30, groundY - 6, 60, 10);

        ctx.fillStyle = '#fde047';
        ctx.fillRect(rx - 4, groundY - 22 - Math.sin(time * 14) * 6, 8, 8);
      });
      ctx.restore();
    }

    // 3. Colossal Cockatrice Boss Model (Scaled, Magnificent & Fearsome!)
    const sx = boss.x - camera.x;
    const sy = boss.y - camera.y;
    const isDefeated = boss.state === 'defeated';
    const defeatSub = boss.defeatSubState;
    const isExplodingAshes = isDefeated && defeatSub === 'exploding_ashes';

    if (sx + boss.width < -140 || sx > this.canvas.width + 140) return;

    const explodeProgress = isExplodingAshes ? Math.min(1, (boss.defeatTimer || 0) / 0.85) : 0;

    ctx.save();
    const cx = sx + boss.width / 2;
    const cy = sy + boss.height / 2;

    if (!isExplodingAshes || explodeProgress < 0.95) {
      ctx.save();
      ctx.translate(cx, cy);

      if (isExplodingAshes) {
        const trembleX = Math.sin(time * 95) * (8 * (1 - explodeProgress));
        const trembleY = Math.cos(time * 85) * (6 * (1 - explodeProgress));
        ctx.translate(trembleX, trembleY);
      }

      // Apply scale so the boss is huge and imposing!
      const bossScale = 1.75 * (isExplodingAshes ? (1 + explodeProgress * 0.18) : 1);

      // Dissolve alpha during bright ash explosion or invulnerability blink
      if (isExplodingAshes) {
        ctx.globalAlpha = Math.max(0, 1 - explodeProgress * 1.15);
      } else if (boss.invulnerableTimer > 0 && Math.sin(time * 35) > 0) {
        ctx.globalAlpha = 0.45;
      }

      // Scale & orientation OUTSIDE cached stamp so Left/Right facing and 360 spin share cached outline buffers!
      ctx.scale(bossScale, bossScale);

      const isLeft = boss.facing === 'left';
      const isStunned = boss.state === 'stunned';
      const isPreparingFire = boss.state === 'prepare_fire' || boss.state === 'inferno_flame';
      const isSlumpedLookingDown = false;
      const isEnragedLookingAtPlayer = false;
      const isFlyingAway = isDefeated && defeatSub === 'fly_away';
      const marks = boss.burntMarksCount ?? 0;
      const isShakingOff = Boolean(boss.isShakingOff || (boss.shakeOffTimer && boss.shakeOffTimer > 0));
      const isRegrowing = Boolean(boss.regrowGlowTimer && boss.regrowGlowTimer > 0);
      const isTailWhipping = boss.state === 'tail_whipping';
      const isPrepareTailWhip = boss.state === 'prepare_tail_whip';

      if (isShakingOff) {
        const shakeOffset = Math.sin(time * 50) * 6;
        ctx.translate(shakeOffset, 0);
      }

      if (isTailWhipping) {
        const progress = Math.min(1, boss.stateTimer / 0.75);
        const spinAngle = progress * Math.PI * 2;
        // 360 Degree Whirlwind Slash Vortex Ring (drawn smoothly outside stamp)
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.arc(0, 0, 74, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.52)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(0, 0, 82, 0, Math.PI * 2);
        ctx.stroke();

        for (let a = 0; a < 4; a++) {
          const arcStart = spinAngle * 2.5 + a * (Math.PI / 2);
          ctx.strokeStyle = a % 2 === 0 ? '#38bdf8' : '#fde047';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, 80 + a * 4, arcStart, arcStart + 1.1);
          ctx.stroke();
        }
        ctx.rotate(spinAngle);
      } else if (isPrepareTailWhip) {
        const coil = Math.sin(boss.stateTimer * 16) * 0.15;
        ctx.rotate(-0.35 + coil);
      }

      if (isLeft) ctx.scale(-1, 1);

      const frameCount = 6;
      const frameIdx = Math.floor(time * 9) % frameCount;
      const poseTag =
        isDefeated ? (isFlyingAway ? 'df' : 'dt') :
        isStunned ? 'st' :
        boss.state === 'clawing' ? 'cl' :
        boss.state === 'prepare_claw' ? 'cp' :
        boss.state === 'biting_platform' ? 'bt' :
        boss.state === 'prepare_bite' ? 'bp' :
        isPreparingFire ? 'fi' :
        isTailWhipping ? 'tw' :
        isPrepareTailWhip ? 'tp' :
        'id';
      const crownTier = boss.crownBroken ? 'b' : Math.min(4, boss.crownHits ?? 0);
      const isCrownFlashing = (boss.crownHitFlash ?? 0) > 0;
      const isVuln = !boss.crownBroken && !boss.crownHitThisAttack && (boss.state === 'clawing' || boss.state === 'biting_platform');
      const isShielded = boss.crownHitThisAttack || boss.state === 'prepare_stomp' || boss.state === 'stomping_platform' || isPrepareTailWhip || isTailWhipping || isPreparingFire;
      const crownVis = isVuln ? (Math.floor(time * 14) % 2 === 0 ? 'v0' : 'v1') : (isShielded ? 's' : 'n');
      const stampKey = `cockatrice_${poseTag}_m${marks}_c${crownTier}_${crownVis}_f${isCrownFlashing ? 1 : 0}_r${isRegrowing ? 1 : 0}`;
      const animPhase = (frameIdx / frameCount) * Math.PI * 2;
      const cTime = animPhase / 5;

      this.drawCyclicOutlinedStamp(ctx, stampKey, frameIdx, frameCount, 276, 248, 138, 130, (ctx) => {
        const time = cTime;
        const tailSway = isStunned ? 0 : Math.sin(animPhase) * 0.28;

    // 1. Serpentine Dragon Tail (Tapered S-curve emerald scales, golden dorsal barbs & fiery mace plume)
    let tailAngle = -0.35 + tailSway;
    let tailScaleW = 1;
    if (isTailWhipping) {
      tailAngle = Math.sin(animPhase * 2) * 0.85;
      tailScaleW = 1.35; // Elongated high-speed whip stretch!
    } else if (isPrepareTailWhip) {
      tailAngle = 0.75; // Coiled spring
    } else if (isSlumpedLookingDown) {
      tailAngle = 0.22;
    } else if (isFlyingAway) {
      tailAngle = -0.55 + Math.sin(time * 20) * 0.18;
    }

    ctx.save();
    ctx.translate(-38, 15);
    ctx.scale(tailScaleW, 1);
    ctx.rotate(tailAngle);

    // Tapered serpentine tail silhouette
    ctx.fillStyle = '#047857';
    ctx.beginPath();
    ctx.moveTo(4, -9);
    ctx.quadraticCurveTo(-24, -13, -58, -9);
    ctx.quadraticCurveTo(-66, -7, -64, -2);
    ctx.quadraticCurveTo(-30, 12, 4, 10);
    ctx.closePath();
    ctx.fill();

    // Warm sunlit upper tail ridge + golden ventral plates
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.moveTo(2, -7);
    ctx.quadraticCurveTo(-24, -11, -54, -7.5);
    ctx.quadraticCurveTo(-26, -3, 2, -2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.4;
    for (let u = -8; u >= -46; u -= 9) {
      ctx.beginPath();
      ctx.moveTo(u, 4);
      ctx.quadraticCurveTo(u - 3, 7.5, u - 6, 4.5);
      ctx.stroke();
    }

    // Burnt Mark 3: Charred scorch mark on dragon tail scales (only when 3 fireballs deflected)
    if (marks >= 3) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.beginPath();
      ctx.ellipse(-28, 0, 20, 8.5, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-34, -1, 5, 1.8);
      ctx.fillRect(-22, 2, 4, 1.5);
    }

    // Curved obsidian-and-amber razor dorsal spines along tail
    for (let sp = -50; sp <= -8; sp += 10.5) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(sp + 3, -7);
      ctx.quadraticCurveTo(sp - 2, -16, sp - 6, -20);
      ctx.quadraticCurveTo(sp - 5, -12, sp - 4, -6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(sp + 1, -8);
      ctx.lineTo(sp - 4.5, -17);
      ctx.lineTo(sp - 2, -8);
      ctx.closePath();
      ctx.fill();
    }

    // Royal Cockatrice Tail Plume Fan + Crimson Venom Stinger Barb
    const tailFeathers = [
      { ang: -0.68, len: 22, w: 6.5, col: '#047857' },
      { ang: -0.35, len: 26, w: 7, col: '#059669' },
      { ang: 0.02, len: 21, w: 6, col: '#10b981' },
    ];
    tailFeathers.forEach(tf => {
      ctx.save();
      ctx.translate(-56, -6);
      ctx.rotate(tf.ang);
      ctx.fillStyle = tf.col;
      ctx.beginPath();
      ctx.ellipse(-tf.len * 0.5, 0, tf.len * 0.52, tf.w * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.ellipse(-tf.len * 0.72, 0, 4.5, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    // Crimson spearhead tail stinger
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-66, -9);
    ctx.lineTo(-82, -12);
    ctx.lineTo(-68, -2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(-71, -8.5);
    ctx.lineTo(-79, -11);
    ctx.lineTo(-72, -6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 2. Colossal Muscular Dragon-Rooster Torso with Iridescent Scales & Furnace Breastplate
    const bodyBob = isSlumpedLookingDown ? 8 : (isStunned ? 0 : Math.sin(time * 6) * 3.5);
    const emberPulse = 0.65 + Math.sin(time * 8) * 0.35;

    ctx.fillStyle = '#047857';
    ctx.beginPath();
    ctx.ellipse(0, 10 + bodyBob, 47, 33, -0.06, 0, Math.PI * 2);
    ctx.fill();
    // Deep emerald lower belly shading
    ctx.fillStyle = '#064e3b';
    ctx.beginPath();
    ctx.ellipse(2, 20 + bodyBob, 40, 18, -0.04, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted dorsal shoulder ridge highlight
    ctx.fillStyle = 'rgba(52, 211, 153, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-10, -6 + bodyBob, 30, 13, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Royal Dragon Breastplate with Ribbed Crimson Plates & Glowing Furnace Core
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.ellipse(21, 11 + bodyBob, 21, 25, 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.ellipse(20, 4 + bodyBob, 16, 14, 0.24, 0, Math.PI * 2);
    ctx.fill();

    // Ribbed armored breast scutes with ember glow seams
    for (let sc = 0; sc < 4; sc++) {
      const sy = -4 + sc * 9 + bodyBob;
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.ellipse(23 - sc * 1.2, sy, 12 - sc * 0.8, 3.6, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(254, 240, 138, ${(0.72 * emberPulse + 0.28).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(24 - sc * 1.2, sy - 0.5, 6.5 - sc * 0.5, 1.5, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Burnt Mark 2: Deep charred scorch patch on torso scales (only when 2 or more fireballs deflected)
    if (marks >= 2) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.beginPath();
      ctx.ellipse(6, 12 + bodyBob, 26, 18, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-14, 8 + bodyBob, 20, 15, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(18, 4 + bodyBob, 14, 12, 0.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2;
      for (let c = -14; c <= 16; c += 8) {
        ctx.beginPath();
        ctx.moveTo(c, 0 + bodyBob);
        ctx.lineTo(c + 4, 12 + bodyBob);
        ctx.lineTo(c - 2, 22 + bodyBob);
        ctx.stroke();
      }
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(4, 10 + bodyBob, 5, 2.5);
      ctx.fillRect(-8, 13 + bodyBob, 4, 2);
      ctx.fillRect(14, 6 + bodyBob, 4, 2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(6, 11 + bodyBob, 2.5, 1.5);
      ctx.fillRect(-7, 14 + bodyBob, 2, 1);
      ctx.restore();
    } else if (marks === 0 || isRegrowing) {
      // Overlapping scalloped metallic jade dragon scales
      ctx.save();
      ctx.strokeStyle = isRegrowing ? '#fef08a' : '#34d399';
      ctx.lineWidth = 1.5;
      for (let row = 0; row < 3; row++) {
        for (let r = 0; r < 6; r++) {
          ctx.beginPath();
          ctx.arc(-22 + r * 7.5 + (row % 2) * 3.8, -1 + row * 7.5 + bodyBob, 4.6, Math.PI * 0.12, Math.PI * 0.88);
          ctx.stroke();
        }
      }
      ctx.fillStyle = isRegrowing ? '#fef08a' : 'rgba(167, 243, 208, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-6, 1 + bodyBob, 4.5, 1.6, -0.2, 0, Math.PI * 2);
      ctx.ellipse(6, 8 + bodyBob, 3.8, 1.4, -0.2, 0, Math.PI * 2);
      ctx.fill();
      if (isRegrowing) {
        const blink = Math.sin(time * 16) > 0;
        ctx.fillStyle = blink ? '#fef08a' : '#ffffff';
        ctx.beginPath();
        ctx.arc(10, 2 + bodyBob, 2.6, 0, Math.PI * 2);
        ctx.arc(-12, 10 + bodyBob, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Sculpted Armored Raptor Talons (Feathered Dragon Thighs, Scaled Legs & Sickle Ivory Claws)
    const legY = 36 + bodyBob;
    const isClawSlashing = boss.state === 'clawing' || boss.state === 'prepare_claw';
    const drawCockatriceLeg = (lx: number, isFront: boolean) => {
      ctx.save();
      if (isClawSlashing) {
        const swipeKick = boss.state === 'clawing' ? Math.sin(time * 28) * 0.28 - 0.55 : -0.32;
        ctx.translate(lx + (isFront ? 10 : 4), legY - 4);
        ctx.rotate(swipeKick);
        ctx.translate(-lx, -(legY - 4));
      }
      // Feathered thigh
      ctx.fillStyle = isFront ? '#059669' : '#047857';
      ctx.beginPath();
      ctx.ellipse(lx, legY - 6, 9.5, 11, 0.1, 0, Math.PI * 2);
      ctx.fill();
      // Scaled golden-bronze shin
      ctx.fillStyle = isFront ? '#d97706' : '#b45309';
      ctx.beginPath();
      ctx.roundRect(lx - 4.5, legY + 1, 9, 12, 3);
      ctx.fill();
      // Gold knee spur guard
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.ellipse(lx + 1, legY + 2, 5.2, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Armored obsidian-bronze toes
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(lx + 2, legY + 13, 12, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      // Front curved ivory sickle claws + rear dewclaw (gleaming crimson-tipped when slashing!)
      const clawReach = isClawSlashing ? 27 : 20;
      ctx.fillStyle = boss.state === 'clawing' ? '#fecdd3' : '#fefce8';
      ctx.beginPath();
      ctx.moveTo(lx + 10, legY + 10.5);
      ctx.quadraticCurveTo(lx + clawReach - 1, legY + 11.5, lx + clawReach, legY + 18.5);
      ctx.lineTo(lx + 12, legY + 15.5);
      ctx.closePath();
      ctx.fill();
      if (boss.state === 'clawing') {
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(lx - 8, legY + 11);
      ctx.quadraticCurveTo(lx - 15, legY + 12.5, lx - 16, legY + 17);
      ctx.lineTo(lx - 9, legY + 15.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawCockatriceLeg(-14, false);
    drawCockatriceLeg(15, true);

    // 4. Colossal Feathered Wyvern Wings (Swept Bone Spar, Magma Membrane & Jade Flight Plumes)
    let wingFlap = isStunned ? 0.25 : Math.sin(animPhase * 2) * 0.45;
    if (isSlumpedLookingDown) {
      wingFlap = 0.82;
    } else if (isEnragedLookingAtPlayer) {
      wingFlap = 0.15;
    } else if (isFlyingAway) {
      wingFlap = Math.sin(animPhase * 2) * 0.85;
    }

    ctx.save();
    ctx.translate(-6, -8 + bodyBob);
    ctx.rotate(wingFlap);

    // Sculpted fiery dragon wing membrane web with sunlit molten amber rim
    ctx.fillStyle = '#9a3412';
    ctx.beginPath();
    ctx.moveTo(-28, -20);
    ctx.quadraticCurveTo(8, -32, 39, -20);
    ctx.quadraticCurveTo(44, 4, 30, 24);
    ctx.quadraticCurveTo(22, 16, 14, 28);
    ctx.quadraticCurveTo(4, 18, -6, 30);
    ctx.quadraticCurveTo(-16, 16, -26, 20);
    ctx.quadraticCurveTo(-34, 0, -28, -20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.moveTo(-22, -17);
    ctx.quadraticCurveTo(8, -26, 34, -17);
    ctx.quadraticCurveTo(36, 2, 24, 17);
    ctx.quadraticCurveTo(10, 9, -4, 18);
    ctx.quadraticCurveTo(-18, 9, -24, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `rgba(251, 191, 36, ${(0.35 * emberPulse + 0.16).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(6, 2, 22, 11, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Swept muscular wing bone arm
    ctx.fillStyle = '#064e3b';
    ctx.beginPath();
    ctx.moveTo(-28, -22);
    ctx.quadraticCurveTo(4, -30, 38, -21);
    ctx.lineTo(36, -13);
    ctx.quadraticCurveTo(4, -20, -26, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.moveTo(-22, -21);
    ctx.quadraticCurveTo(4, -27, 34, -20);
    ctx.lineTo(32, -17);
    ctx.quadraticCurveTo(4, -23, -22, -18);
    ctx.closePath();
    ctx.fill();

    // Gold-plated wing knuckle + hooked obsidian wing claw
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(37, -19, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fefce8';
    ctx.beginPath();
    ctx.moveTo(36, -23);
    ctx.quadraticCurveTo(45, -31, 49, -35);
    ctx.quadraticCurveTo(44, -23, 39, -17);
    ctx.closePath();
    ctx.fill();

    // Articulated dark finger spars + pulsing magma veins
    ctx.strokeStyle = '#022c22';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(36, -19); ctx.quadraticCurveTo(36, 2, 29, 23);
    ctx.moveTo(33, -19); ctx.quadraticCurveTo(24, 5, 13, 26);
    ctx.moveTo(22, -20); ctx.quadraticCurveTo(8, 5, -6, 28);
    ctx.stroke();

    ctx.strokeStyle = `rgba(253, 224, 71, ${(0.72 * emberPulse + 0.28).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(34, -18); ctx.quadraticCurveTo(26, -2, 18, 15);
    ctx.moveTo(22, -18); ctx.quadraticCurveTo(10, 0, 1, 20);
    ctx.moveTo(8, -18); ctx.quadraticCurveTo(-5, -1, -15, 16);
    ctx.stroke();

    // Layered emerald-jade upper covert feathers
    for (let f = 0; f < 5; f++) {
      ctx.fillStyle = f % 2 === 0 ? '#10b981' : '#059669';
      ctx.beginPath();
      ctx.ellipse(22 - f * 10.5, -14 + f * 3.5, 9.5, 18, 0.42 - f * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(167, 243, 208, 0.45)';
      ctx.beginPath();
      ctx.ellipse(23 - f * 10.5, -18 + f * 3.5, 4, 8, 0.42 - f * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }

    // Burnt Mark 1: Wing flight feather tips singed and charred (when 1 or more fireballs deflected)
    if (marks >= 1) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      for (let f = 0; f < 5; f++) {
        ctx.beginPath();
        ctx.ellipse(22 - f * 11, -10 + f * 6, 9, 14, 0.4 - f * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f97316';
      ctx.fillRect(18, -4, 3, 2.5);
      ctx.fillRect(6, 4, 3, 2.5);
      ctx.fillRect(-6, 10, 2.5, 2);
    }
    ctx.restore();

    // 5. Arched Muscular Serpent Neck with Crimson-Gold Rooster Hackle Collar
    ctx.fillStyle = '#047857';
    ctx.beginPath();
    if (isSlumpedLookingDown) {
      ctx.moveTo(12, 10 + bodyBob);
      ctx.quadraticCurveTo(24, -2 + bodyBob, 42, 2 + bodyBob);
      ctx.lineTo(32, 17 + bodyBob);
    } else {
      ctx.moveTo(10, 10 + bodyBob);
      ctx.quadraticCurveTo(22, -14 + bodyBob, 33, -29 + bodyBob);
      ctx.lineTo(48, -24 + bodyBob);
      ctx.quadraticCurveTo(40, -4 + bodyBob, 32, 15 + bodyBob);
    }
    ctx.closePath();
    ctx.fill();

    // Glowing furnace throat scutes
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.ellipse(28, (isSlumpedLookingDown ? 6 : -8) + bodyBob, 6.5, isSlumpedLookingDown ? 7 : 15, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(29, (isSlumpedLookingDown ? 6 : -8) + bodyBob, 3.2, isSlumpedLookingDown ? 4.5 : 10, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Flared Royal Rooster-Dragon Hackle Collar Ruff
    if (!isSlumpedLookingDown) {
      for (let hIdx = 0; hIdx < 5; hIdx++) {
        ctx.fillStyle = hIdx % 2 === 0 ? '#065f46' : '#dc2626';
        ctx.beginPath();
        ctx.moveTo(14 + hIdx * 5.2, -9 + hIdx * 2.2 + bodyBob);
        ctx.lineTo(9 + hIdx * 5.2, 6 + hIdx * 2.2 + bodyBob);
        ctx.lineTo(21 + hIdx * 5.2, 1 + hIdx * 2.2 + bodyBob);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(13 + hIdx * 5.2, 2 + hIdx * 2.2 + bodyBob, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Burnt Mark 3 on throat scutes (only when 3 fireballs deflected)
    if (marks >= 3) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.beginPath();
      ctx.ellipse(26, (isSlumpedLookingDown ? 6 : -10) + bodyBob, 8, 14, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Colossal Chimera Dragon-Rooster Head with Swept Dragon Horns & Flame Crown Comb
    let headX = boss.state === 'biting_platform' ? 44 : 38;
    let headY = -34 + bodyBob;
    if (isSlumpedLookingDown) {
      headX = 35;
      headY = 2 + bodyBob;
    } else if (isEnragedLookingAtPlayer) {
      headX = 42;
      headY = -38 + bodyBob;
    } else if (isFlyingAway) {
      headX = 36;
      headY = -48 + bodyBob;
    }

    // Swept-back twin obsidian-and-gold dragon horns behind skull
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(headX - 8, headY - 8);
    ctx.quadraticCurveTo(headX - 24, headY - 18, headX - 30, headY - 26);
    ctx.quadraticCurveTo(headX - 18, headY - 11, headX - 6, headY - 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(headX - 12, headY - 10);
    ctx.quadraticCurveTo(headX - 22, headY - 17, headX - 27, headY - 23);
    ctx.lineTo(headX - 15, headY - 10);
    ctx.closePath();
    ctx.fill();

    // Sculpted Emerald Dragon-Rooster Skull
    ctx.fillStyle = '#047857';
    ctx.beginPath();
    ctx.ellipse(headX, headY, 20, 15.5, isSlumpedLookingDown ? 0.35 : 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.ellipse(headX - 3, headY - 4, 13, 8, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Cheek scale armor highlight
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.ellipse(headX - 5, headY + 4, 8, 4.5, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // GLEAMING ROYAL GOLD CROWN (Weak-Point Crown — ONLY vulnerable during Claw Slash & Fang Bite!)
    if (!boss.crownBroken) {
      const crownFlash = isCrownFlashing;
      const crownHits = boss.crownHits ?? 0;
      const isCrownVulnerable = isVuln;
      const isCrownShielded = isShielded;
      const crownPulse = 0.55 + Math.sin(time * (isCrownVulnerable ? 16 : 6)) * 0.38;

      // Radiant golden aura when vulnerable; dark protective barrier sheen when locked during Stomp/Tail Whip/Fire Beam
      ctx.save();
      if (isCrownVulnerable) {
        const glowRadius = 38 + Math.sin(time * 18) * 4;
        ctx.fillStyle = `rgba(250, 204, 21, ${(0.42 * crownPulse).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(headX, headY - 26, glowRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.58 * crownPulse).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(headX, headY - 26, glowRadius * 0.52, 0, Math.PI * 2);
        ctx.fill();
      } else if (isCrownShielded) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
        ctx.beginPath();
        ctx.arc(headX, headY - 26, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(headX, headY - 26, 28, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = `rgba(250, 204, 21, ${(0.16 * crownPulse).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(headX, headY - 26, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Royal 5-Point Solid Gold Crown Spires
      ctx.fillStyle = crownFlash || crownVis === 'v0'
        ? '#fef08a'
        : (isCrownShielded ? '#d97706' : '#facc15');
      ctx.beginPath();
      ctx.moveTo(headX - 17, headY - 13);
      if (crownHits < 2) {
        ctx.lineTo(headX - 19, headY - 31);
        ctx.lineTo(headX - 10, headY - 22);
      } else {
        ctx.lineTo(headX - 16, headY - 21);
        ctx.lineTo(headX - 10, headY - 20);
      }
      ctx.lineTo(headX - 7, headY - (crownHits >= 2 ? 32 : 39));
      ctx.lineTo(headX - 2, headY - 24);
      ctx.lineTo(headX + 1, headY - (crownHits >= 4 ? 36 : (crownHits >= 3 ? 40 : 44))); // Tallest regal center spire
      ctx.lineTo(headX + 5, headY - 24);
      ctx.lineTo(headX + 10, headY - (crownHits >= 1 ? 30 : 38));
      if (crownHits < 1) {
        ctx.lineTo(headX + 13, headY - 22);
        ctx.lineTo(headX + 19, headY - 30);
      } else {
        ctx.lineTo(headX + 14, headY - 20);
      }
      ctx.lineTo(headX + 17, headY - 13);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isCrownVulnerable ? '#ffffff' : '#92400e';
      ctx.lineWidth = isCrownVulnerable ? 1.9 : 1.4;
      ctx.stroke();

      // Golden Crown Rim Band with Inset Ruby & Emerald Royal Jewels
      ctx.fillStyle = crownFlash ? '#ffffff' : '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(headX - 17, headY - 19, 34, 7.5, 3);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(headX - 15, headY - 18, 30, 2);

      // Glowing crown gems (Ruby center, Emerald flanks)
      ctx.fillStyle = crownHits >= 4 ? '#450a0a' : (crownHits >= 3 ? '#b91c1c' : '#ef4444');
      ctx.beginPath();
      ctx.arc(headX + 1, headY - 15.2, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = crownHits >= 2 ? '#1e293b' : '#10b981';
      ctx.beginPath();
      ctx.arc(headX - 9, headY - 15.2, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = crownHits >= 1 ? '#1e293b' : '#10b981';
      ctx.beginPath();
      ctx.arc(headX + 10, headY - 15.2, 2.1, 0, Math.PI * 2);
      ctx.fill();

      // Golden orb tips on intact spires
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      if (crownHits < 4) ctx.arc(headX + 1, headY - (crownHits >= 3 ? 40 : 44), 2.4, 0, Math.PI * 2);
      if (crownHits < 2) ctx.arc(headX - 7, headY - 39, 1.9, 0, Math.PI * 2);
      if (crownHits < 1) ctx.arc(headX + 10, headY - 38, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glossy Hanging Crimson Wattles
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.ellipse(headX + 5, headY + 15, 6.5, 12.5, 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(headX + 4, headY + 14, 4, 8.5, 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fca5a5';
    ctx.beginPath();
    ctx.ellipse(headX + 2.5, headY + 11, 1.6, 4.5, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Upper Razor Hooked Dragon-Raptor Beak
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(headX + 10, headY - 8);
    ctx.quadraticCurveTo(headX + 36, headY - 4, headX + 37, headY + 6);
    ctx.quadraticCurveTo(headX + 30, headY + 3, headX + 24, headY + 4.5);
    ctx.lineTo(headX + 10, headY + 4.5);
    ctx.closePath();
    ctx.fill();
    // Specular ridge & nostril slit on beak
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(headX + 22, headY - 4, 8, 1.8, 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.ellipse(headX + 16, headY - 2, 2.2, 1.1, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Lower Beak / Jaw (Unhinges dramatically during roar, speech, and bite!)
    const stampJaw = isPreparingFire ? 1.0 : (boss.state === 'biting_platform' ? 0.85 : (boss.state === 'prepare_bite' ? (0.7 + Math.sin(animPhase * 2) * 0.2) : (isDefeated ? 0.9 : 0)));
    const jawDrop = (isEnragedLookingAtPlayer ? 0.9 : stampJaw) * 18;
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(headX + 10, headY + 5);
    ctx.lineTo(headX + 31, headY + 6 + jawDrop);
    ctx.quadraticCurveTo(headX + 20, headY + 12 + jawDrop, headX + 10, headY + 10 + jawDrop);
    ctx.closePath();
    ctx.fill();

    // Molten furnace glow inside open maw + sharp ivory dragon fangs!
    if (jawDrop > 3) {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.72)';
      ctx.beginPath();
      ctx.ellipse(headX + 18, headY + 5 + jawDrop * 0.45, 11.5, 5 + jawDrop * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.92)';
      ctx.beginPath();
      ctx.ellipse(headX + 18, headY + 5 + jawDrop * 0.42, 6.5, 2.8 + jawDrop * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();

      const fangLen = (boss.state === 'biting_platform' || boss.state === 'prepare_bite') ? 9.5 : 6.5;
      ctx.fillStyle = '#ffffff';
      for (let t = 0; t < 3; t++) {
        ctx.beginPath();
        ctx.moveTo(headX + 13 + t * 6, headY + 4);
        ctx.lineTo(headX + 16 + t * 6, headY + 4 + fangLen);
        ctx.lineTo(headX + 19 + t * 6, headY + 4);
        ctx.closePath();
        ctx.fill();
      }
      for (let t = 0; t < 3; t++) {
        ctx.beginPath();
        ctx.moveTo(headX + 13 + t * 6, headY + 7 + jawDrop);
        ctx.lineTo(headX + 16 + t * 6, headY + 7 + jawDrop - (fangLen - 1));
        ctx.lineTo(headX + 19 + t * 6, headY + 7 + jawDrop);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 7. Fierce Armored Brow & Glowing Piercing Predatory Ruby Eye
    if (isStunned) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(headX + 2, headY - 6);
      ctx.lineTo(headX + 10, headY + 2);
      ctx.moveTo(headX + 10, headY - 6);
      ctx.lineTo(headX + 2, headY + 2);
      ctx.stroke();
    } else if (isDefeated) {
      const pupilShake = Math.sin(time * 42) * 0.7;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(headX + 6, headY - 3, 9.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(headX + 6, headY - 3, 7.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(headX + 7 + pupilShake, headY - 3, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(headX + 7 + pupilShake, headY - 3, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(headX + 4, headY - 6, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const eyeR = isEnragedLookingAtPlayer ? 7.2 : 6.4;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(headX + 6, headY - 3, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(headX + 6, headY - 3, eyeR - 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(headX + 6, headY - 3, eyeR - 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(headX + 6, headY - 3, eyeR - 3.6, 0, Math.PI * 2);
      ctx.fill();
      // Sharp vertical dragon slit pupil
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(headX + 6.4, headY - 3, 1.4, eyeR - 2, 0, 0, Math.PI * 2);
      ctx.fill();
      // Dual specular jewel glint
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(headX + 4.3, headY - 5.2, 1.5, 0, Math.PI * 2);
      ctx.arc(headX + 8.1, headY - 1.5, 0.8, 0, Math.PI * 2);
      ctx.fill();
      // Sculpted armored brow ridge
      ctx.strokeStyle = '#022c22';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(headX - 2, headY - 10);
      ctx.lineTo(headX + 12.5, headY - 7);
      ctx.stroke();
    }

    // 8. Fire vortex swirl in mouth if preparing fire
    if (isPreparingFire) {
      const mouthX = headX + 24;
      const mouthY = headY + 6;
      const fGlow = 0.55 + Math.sin(time * 16) * 0.4;
      ctx.fillStyle = `rgba(249, 115, 22, ${fGlow})`;
      ctx.beginPath();
      ctx.arc(mouthX, mouthY, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(mouthX, mouthY, 10.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 9. Stunned Dizzy Effect: 3 Sparkling Cartoon Stars (drawn live outside stamp if stunned)
      }, 1.45);
      if (isStunned) {
        const headY = -34;
        const starT = time * 5;
        for (let s = 0; s < 3; s++) {
          const starAngle = starT + (s * Math.PI * 2) / 3;
          const starX = Math.cos(starAngle) * 42;
          const starY = headY - 32 + Math.sin(starAngle) * 12;
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(starX, starY, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(starX - 1.2, starY - 1.2, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Crisp world-space Weak-Point Target Ring & Callout directly over the Gold Crown ONLY during Claw Slash & Fang Bite (before 1 hit is landed)!
      if (!boss.crownBroken && !boss.crownHitThisAttack && (boss.state === 'clawing' || boss.state === 'biting_platform')) {
        const dir = boss.facing === 'right' ? 1 : -1;
        const headXLocal = boss.state === 'biting_platform' ? 44 : 38;
        const crownWorldX = cx + dir * (headXLocal * bossScale);
        const crownWorldY = cy - 104;
        const ringPulse = 38 + Math.sin(time * 20) * 4.5;
        ctx.save();
        ctx.translate(crownWorldX, crownWorldY);
        ctx.strokeStyle = Math.floor(time * 16) % 2 === 0 ? '#ffffff' : '#fde047';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, ringPulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Crisp readable label directly above crown
        ctx.font = '700 10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 4;
        ctx.strokeText('HIT CROWN!', 0, -ringPulse - 8);
        ctx.fillStyle = Math.floor(time * 16) % 2 === 0 ? '#ffffff' : '#fde047';
        ctx.fillText('HIT CROWN!', 0, -ringPulse - 8);
        ctx.restore();
      }
    }

    // 4. Stomp Ground Shockwaves (Expanding across floor)
    if (boss.shockwaves && boss.shockwaves.length > 0) {
      boss.shockwaves.forEach(sw => {
        const swX = sw.x - camera.x;
        const swY = sw.y - camera.y;
        if (swX < -40 || swX > this.canvas.width + 40) return;

        ctx.save();
        ctx.fillStyle = 'rgba(239, 68, 68, 0.72)';
        ctx.beginPath();
        ctx.ellipse(swX, swY, sw.radius * 1.3, sw.radius * 0.9, 0, Math.PI, 0, false);
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.ellipse(swX, swY, sw.radius * 0.92, sw.radius * 0.62, 0, Math.PI, 0, false);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.ellipse(swX, swY, sw.radius * 0.45, sw.radius * 0.32, 0, Math.PI, 0, false);
        ctx.fill();

        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(swX - sw.radius, swY);
        ctx.lineTo(swX - sw.radius * 0.5, swY - sw.radius * 0.7);
        ctx.lineTo(swX, swY - sw.radius * 0.9);
        ctx.lineTo(swX + sw.radius * 0.5, swY - sw.radius * 0.7);
        ctx.lineTo(swX + sw.radius, swY);
        ctx.stroke();

        ctx.restore();
      });
    }

    // 5. Claw Slash Trails (Swooping claw arcs)
    if (boss.slashTrails && boss.slashTrails.length > 0) {
      boss.slashTrails.forEach(st => {
        const stX = st.x - camera.x;
        const stY = st.y - camera.y;
        if (stX < -60 || stX > this.canvas.width + 60) return;

        ctx.save();
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(stX - 35, stY - 22);
        ctx.lineTo(stX + 35, stY + 22);
        ctx.moveTo(stX - 25, stY - 32);
        ctx.lineTo(stX + 45, stY + 12);
        ctx.moveTo(stX - 45, stY - 12);
        ctx.lineTo(stX + 25, stY + 32);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(stX - 20, stY - 12);
        ctx.lineTo(stX + 20, stY + 12);
        ctx.stroke();
        ctx.restore();
      });
    }

    // 6. Disintegrating into Golden Crown Dust & Pixel Ash Shards!
    if (isExplodingAshes) {
      const t = boss.defeatTimer || 0;
      const burstAlpha = Math.max(0, 1 - t / 1.65);
      if (burstAlpha > 0) {
        ctx.save();
        const blastR = 65 + t * 295;
        ctx.fillStyle = `rgba(203, 213, 225, ${(burstAlpha * 0.42).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cx, cy, blastR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(253, 224, 71, ${(burstAlpha * 0.68).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cx, cy, blastR * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, burstAlpha * 0.95).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cx, cy, blastR * 0.3, 0, Math.PI * 2);
        ctx.fill();

        // Crisp 8-bit expanding shockwave rings
        ctx.strokeStyle = `rgba(254, 240, 138, ${burstAlpha})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, 24 + t * 245, 0, Math.PI * 2);
        ctx.stroke();

        // Rising pixelated disintegration cubes peeling off his dissolving silhouette!
        for (let i = 0; i < 34; i++) {
          const seedX = Math.sin(i * 12.9898) * 78;
          const seedY = Math.cos(i * 78.233) * 62;
          const driftX = seedX + Math.sin(i * 3.1 + t * 5) * (22 + t * 95);
          const driftY = seedY - t * (95 + (i % 5) * 34);
          const sz = Math.max(2, 7.5 - t * 3.6);
          ctx.fillStyle =
            i % 4 === 0 ? '#fde047' :
            i % 4 === 1 ? '#ffffff' :
            i % 4 === 2 ? '#cbd5e1' :
            '#475569';
          ctx.globalAlpha = burstAlpha;
          ctx.fillRect(cx + driftX - sz / 2, cy + driftY - sz / 2, sz, sz);
        }
        ctx.restore();
      }
    }

    ctx.restore();
  }

  public renderBossAshExplosionFlash(boss: CockatriceBoss) {
    if (boss.state !== 'defeated' || boss.defeatSubState !== 'exploding_ashes') return;
    const flash = boss.ashExplodeFlash ?? 0;
    if (flash <= 0.01) return;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.save();
    // Bright radiant white-gold full-screen explosion glow before world turns back to normal
    const glowGrad = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, Math.max(w, h) * 0.85);
    glowGrad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, flash * 0.98)})`);
    glowGrad.addColorStop(0.6, `rgba(254, 249, 195, ${Math.min(1, flash * 0.92)})`);
    glowGrad.addColorStop(1, `rgba(255, 255, 255, ${Math.min(1, flash * 0.82)})`);
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  public renderBossFireProjectiles(projectiles: BossFireProjectile[], camera: Camera, time: number) {
    const ctx = this.ctx;
    projectiles.forEach(proj => {
      const sx = proj.x - camera.x;
      const sy = proj.y - camera.y;

      if (sx < -40 || sx > this.canvas.width + 40) return;

      ctx.save();
      ctx.translate(sx, sy);

      const isDeflected = proj.isDeflected;

      // Fast smokey animation fading effect when fireball hits boss or deflects away
      if (proj.isFading) {
        const fadeRatio = Math.max(0, (proj.fadeTimer ?? 0.16) / (proj.maxFadeTime ?? 0.16));
        const progress = 1 - fadeRatio; // 0 to 1
        ctx.globalAlpha = Math.max(0, Math.min(1, fadeRatio * 1.15));

        // Rapid billowing smoke clouds expanding and rising
        const baseRadius = proj.radius * (1.1 + progress * 1.4);
        const smokeOffsetY = -progress * 18; // Smoke rises

        // Core residual spark fading out rapidly (layered discs, zero radial gradient)
        if (fadeRatio > 0.4) {
          ctx.fillStyle = isDeflected ? 'rgba(56, 189, 248, 0.42)' : 'rgba(249, 115, 22, 0.42)';
          ctx.beginPath();
          ctx.arc(0, smokeOffsetY * 0.3, baseRadius * 0.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = isDeflected ? 'rgba(224, 242, 254, 0.85)' : 'rgba(254, 240, 138, 0.85)';
          ctx.beginPath();
          ctx.arc(0, smokeOffsetY * 0.3, baseRadius * 0.32, 0, Math.PI * 2);
          ctx.fill();
        }

        // Billowing pixel-arcade smoke puffs: layered cluster of expanding smoke circles
        const smokePuffs = [
          { dx: -baseRadius * 0.45, dy: smokeOffsetY - baseRadius * 0.25, r: baseRadius * 0.72, col: '#334155' },
          { dx: baseRadius * 0.45, dy: smokeOffsetY - baseRadius * 0.22, r: baseRadius * 0.70, col: '#475569' },
          { dx: 0, dy: smokeOffsetY - baseRadius * 0.5, r: baseRadius * 0.85, col: '#64748b' },
          { dx: -baseRadius * 0.22, dy: smokeOffsetY + baseRadius * 0.1, r: baseRadius * 0.65, col: '#475569' },
          { dx: baseRadius * 0.28, dy: smokeOffsetY + baseRadius * 0.12, r: baseRadius * 0.62, col: '#334155' },
          { dx: 0, dy: smokeOffsetY, r: baseRadius * 0.92, col: '#94a3b8' }
        ];

        smokePuffs.forEach(puff => {
          ctx.fillStyle = puff.col;
          ctx.beginPath();
          ctx.arc(puff.dx, puff.dy, Math.max(2, puff.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        });

        // Delicate outer ash smoke rim
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, smokeOffsetY - baseRadius * 0.25, baseRadius * 0.9, 0, Math.PI * 2);
        ctx.stroke();

        // Pixelated dissolving ash & ember flecks
        for (let i = 0; i < 7; i++) {
          const a = (i * Math.PI * 2) / 7 + progress * 3;
          const dist = baseRadius * (0.8 + progress * 0.6);
          const px = Math.cos(a) * dist;
          const py = Math.sin(a) * dist + smokeOffsetY;
          ctx.fillStyle = i % 2 === 0 ? (isDeflected ? '#7dd3fc' : '#fed7aa') : '#94a3b8';
          const sz = Math.max(1, 4 * fadeRatio);
          ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz);
        }

        ctx.restore();
        return;
      }

      const pulse = Math.sin(time * 18) * 3;
      const r = proj.radius + pulse;

      ctx.fillStyle = isDeflected ? 'rgba(56, 189, 248, 0.32)' : 'rgba(249, 115, 22, 0.34)';
      ctx.beginPath();
      ctx.arc(0, 0, r + 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isDeflected ? 'rgba(2, 132, 199, 0.52)' : 'rgba(220, 38, 38, 0.52)';
      ctx.beginPath();
      ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isDeflected ? '#38bdf8' : '#ea580c';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.fillStyle = isDeflected ? '#ffffff' : '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });
  }

  // --- Colossal Inferno Flame Stream (Continuous 5-Second Dragon Breath) ---

  public renderInfernoFlame(boss: CockatriceBoss, player: PlayerState, camera: Camera, time: number) {
    if (boss.state !== 'inferno_flame') return;
    const ctx = this.ctx;

    const mouthX = boss.facing === 'right' ? boss.x + boss.width - 25 : boss.x + 25;
    const mouthY = boss.y + 60;
    const smx = mouthX - camera.x;
    const smy = mouthY - camera.y;

    // Target player's shield / chest center
    const spx = player.x + player.width / 2 - camera.x;
    const spy = player.y + player.height / 2 - camera.y;

    // Compute angle and distance pointing directly from Cockatrice's beak to player / shield
    const dx = spx - smx;
    const dy = spy - smy;
    const distToPlayer = Math.hypot(dx, dy);
    const flameAngle = Math.atan2(dy, dx);

    const isBlocking = player.isBlocking;
    // When blocking with the shield, the flame collides and terminates right at the shield!
    // When not blocking, the flame punches through and engulfs the player!
    const impactDist = Math.max(40, distToPlayer - 10);
    const flameReach = isBlocking ? impactDist : Math.max(1300, distToPlayer + 450);

    ctx.save();

    // 1. Mouth ignition flash & flare at Cockatrice's beak (layered discs, zero radial gradient)
    ctx.fillStyle = 'rgba(249, 115, 22, 0.45)';
    ctx.beginPath();
    ctx.arc(smx, smy, 50, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(254, 240, 138, 0.82)';
    ctx.beginPath();
    ctx.arc(smx, smy, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(smx, smy, 13, 0, Math.PI * 2);
    ctx.fill();

    // 2. Continuous Directional Inferno Beam pointed directly at player / shield
    ctx.save();
    ctx.translate(smx, smy);
    ctx.rotate(flameAngle);

    const segments = 7;
    const stepDist = flameReach / segments;

    // A. Outer Roaring Crimson & Orange Heat Cone
    ctx.fillStyle = 'rgba(239, 68, 68, 0.42)';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    for (let i = 1; i <= segments; i++) {
      const dist = i * stepDist;
      const wave = Math.sin(time * 26 + i * 0.7) * (12 + i * 2.2);
      const halfW = 18 + (dist / flameReach) * (isBlocking ? 55 : 95);
      ctx.lineTo(dist, wave - halfW);
    }
    // End cap at flame reach
    if (isBlocking) {
      // Violent deflection spread along shield face
      ctx.lineTo(impactDist + 6, -72);
      ctx.lineTo(impactDist + 12, 0);
      ctx.lineTo(impactDist + 6, 72);
    } else {
      ctx.lineTo(flameReach, 0);
    }
    for (let i = segments; i >= 1; i--) {
      const dist = i * stepDist;
      const wave = Math.sin(time * 26 + i * 0.7) * (12 + i * 2.2);
      const halfW = 18 + (dist / flameReach) * (isBlocking ? 55 : 95);
      ctx.lineTo(dist, wave + halfW);
    }
    ctx.closePath();
    ctx.fill();

    // B. Mid Blazing Dragon Fire Core
    ctx.fillStyle = 'rgba(249, 115, 22, 0.82)';
    ctx.beginPath();
    ctx.moveTo(0, -9);
    for (let i = 1; i <= segments; i++) {
      const dist = i * stepDist;
      const wave = Math.sin(time * 28 + i * 0.8 + 1) * (9 + i * 1.6);
      const halfW = 12 + (dist / flameReach) * (isBlocking ? 36 : 60);
      ctx.lineTo(dist, wave - halfW);
    }
    if (isBlocking) {
      ctx.lineTo(impactDist + 3, -50);
      ctx.lineTo(impactDist + 8, 0);
      ctx.lineTo(impactDist + 3, 50);
    } else {
      ctx.lineTo(flameReach, 0);
    }
    for (let i = segments; i >= 1; i--) {
      const dist = i * stepDist;
      const wave = Math.sin(time * 28 + i * 0.8 + 1) * (9 + i * 1.6);
      const halfW = 12 + (dist / flameReach) * (isBlocking ? 36 : 60);
      ctx.lineTo(dist, wave + halfW);
    }
    ctx.closePath();
    ctx.fill();

    // C. Inner Solar Gold Thermal Stream
    ctx.fillStyle = 'rgba(254, 240, 138, 0.9)';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    for (let i = 1; i <= segments; i++) {
      const dist = i * stepDist;
      const wave = Math.sin(time * 32 + i * 0.9 + 2) * (5 + i * 1.2);
      const halfW = 7 + (dist / flameReach) * (isBlocking ? 20 : 34);
      ctx.lineTo(dist, wave - halfW);
    }
    if (isBlocking) {
      ctx.lineTo(impactDist, -28);
      ctx.lineTo(impactDist + 4, 0);
      ctx.lineTo(impactDist, 28);
    } else {
      ctx.lineTo(flameReach, 0);
    }
    for (let i = segments; i >= 1; i--) {
      const dist = i * stepDist;
      const wave = Math.sin(time * 32 + i * 0.9 + 2) * (5 + i * 1.2);
      const halfW = 7 + (dist / flameReach) * (isBlocking ? 20 : 34);
      ctx.lineTo(dist, wave + halfW);
    }
    ctx.closePath();
    ctx.fill();

    // D. White-Hot Searing Laser Core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -3);
    for (let i = 1; i <= segments; i++) {
      const dist = i * stepDist;
      const wave = Math.sin(time * 38 + i * 1.1) * 4;
      const halfW = 3.5 + (dist / flameReach) * (isBlocking ? 8 : 14);
      ctx.lineTo(dist, wave - halfW);
    }
    if (isBlocking) {
      ctx.lineTo(impactDist - 2, -14);
      ctx.lineTo(impactDist + 2, 0);
      ctx.lineTo(impactDist - 2, 14);
    } else {
      ctx.lineTo(flameReach, 0);
    }
    for (let i = segments; i >= 1; i--) {
      const dist = i * stepDist;
      const wave = Math.sin(time * 38 + i * 1.1) * 4;
      const halfW = 3.5 + (dist / flameReach) * (isBlocking ? 8 : 14);
      ctx.lineTo(dist, wave + halfW);
    }
    ctx.closePath();
    ctx.fill();

    // E. Sizzling high-frequency flame tongues & ember streaks along the directed beam
    for (let e = 0; e < 8; e++) {
      const eDist = ((time * 700 + e * 160) % flameReach);
      const eSpread = Math.sin(time * 20 + e * 2.3) * (8 + (eDist / flameReach) * 25);
      ctx.fillStyle = e % 2 === 0 ? '#ffffff' : '#facc15';
      ctx.fillRect(eDist, eSpread, 6 + (e % 3) * 3, 2.5);
    }

    // 3. Shield Deflection Climax: Flame crashes right into the player's shield!
    if (isBlocking) {
      // A. Shield Energy Dome Aura (layered translucent discs, zero radial gradient)
      ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
      ctx.beginPath();
      ctx.arc(impactDist + 10, 0, 50, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(14, 165, 233, 0.52)';
      ctx.beginPath();
      ctx.arc(impactDist + 10, 0, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.beginPath();
      ctx.arc(impactDist + 10, 0, 18, 0, Math.PI * 2);
      ctx.fill();

      // B. Curved Deflection Barrier Shockwave (facing back against the flame!)
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(impactDist + 14, 0, 42, Math.PI * 0.62, Math.PI * 1.38);
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(impactDist + 14, 0, 47, Math.PI * 0.58, Math.PI * 1.42);
      ctx.stroke();

      // C. Deflected Flame Plumes spraying dramatically along the shield perimeter
      for (let df = 0; df < 8; df++) {
        const side = df % 2 === 0 ? 1 : -1;
        const sprayY = side * (24 + (df * 7) + Math.sin(time * 30 + df) * 8);
        const sprayX = impactDist - Math.abs(Math.sin(time * 24 + df)) * 35;
        ctx.fillStyle = df % 3 === 0 ? '#38bdf8' : (df % 2 === 0 ? '#fef08a' : '#f97316');
        ctx.beginPath();
        ctx.ellipse(sprayX, sprayY, 14, 6, side * -0.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // D. Deflection Sparks & Embers exploding backward from shield
      for (let sp = 0; sp < 10; sp++) {
        const sparkProg = ((time * 3.5 + sp * 0.1) % 1);
        const sparkX = impactDist - sparkProg * 90;
        const sparkY = (Math.sin(sp * 4.7 + time * 12)) * (35 + sparkProg * 45);
        ctx.fillStyle = sp % 2 === 0 ? '#ffffff' : '#38bdf8';
        ctx.fillRect(sparkX, sparkY, 3.5, 3.5);
      }
    } else {
      // Not blocking: Fiery explosion engulfing the player (layered discs, zero radial gradient)
      ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
      ctx.beginPath();
      ctx.arc(distToPlayer, 0, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(249, 115, 22, 0.72)';
      ctx.beginPath();
      ctx.arc(distToPlayer, 0, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.arc(distToPlayer, 0, 14, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore(); // Restore rotated beam transform

    ctx.restore();
  }

  // --- Boss Speech Bubble Dialogue: Immersive Retro Arcade Fantasy Dialogue Box ---

  // --- Cinematic Boss Fight Intro: Epic Title Card Banner & Letterbox Bars ---

  public renderBossIntro(boss: CockatriceBoss, time: number) {
    if (boss.state !== 'intro_dialogue') return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.save();

    // 1. Cinematic letterbox bars top & bottom
    const barH = Math.min(48, Math.max(32, h * 0.08));
    ctx.fillStyle = '#050508';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);

    // Glowing molten gold trim on letterbox bars
    const pulse = 0.6 + Math.sin(time * 6) * 0.4;
    ctx.fillStyle = `rgba(250, 204, 21, ${pulse * 0.85})`;
    ctx.fillRect(0, barH - 2, w, 2);
    ctx.fillRect(0, h - barH, w, 2);

    // 2. Cinematic Epic Boss Intro Title Card Banner (Center Top)
    const cardW = Math.min(540, w - 24);
    const cardH = 54;
    const cardX = (w - cardW) / 2;
    const cardY = barH + 6;

    // Ambient fiery backdrop glow
    const glowGrad = ctx.createRadialGradient(w / 2, cardY + cardH / 2, 20, w / 2, cardY + cardH / 2, cardW * 0.65);
    glowGrad.addColorStop(0, 'rgba(239, 68, 68, 0.45)');
    glowGrad.addColorStop(0.5, 'rgba(234, 88, 12, 0.2)');
    glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(cardX - 40, cardY - 20, cardW + 80, cardH + 40);

    // Dark obsidian chassis with crimson fade
    const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
    cardGrad.addColorStop(0, '#1c0505');
    cardGrad.addColorStop(0.5, '#090d16');
    cardGrad.addColorStop(1, '#2a0808');
    ctx.fillStyle = cardGrad;
    ctx.fillRect(cardX, cardY, cardW, cardH);

    // Heavy black outline + gold border
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(cardX, cardY, cardW, cardH);

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.strokeRect(cardX + 2, cardY + 2, cardW - 4, cardH - 4);

    // Corner pixel studs
    const studs = [
      [cardX + 3, cardY + 3],
      [cardX + cardW - 9, cardY + 3],
      [cardX + 3, cardY + cardH - 9],
      [cardX + cardW - 9, cardY + cardH - 9],
    ];
    studs.forEach(([sx, sy]) => {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(sx, sy, 6, 6);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(sx + 3, sy + 3, 3, 3);
    });

    // Boss Name: ★ THE ANCIENT COCKATRICE ★ (zero shadowBlur)
    ctx.textAlign = 'center';
    ctx.font = '800 14px "Silkscreen", monospace';
    ctx.fillStyle = '#7f1d1d';
    ctx.fillText("⚡ ★ THE ANCIENT COCKATRICE ★ ⚡", w / 2 + 1.5, cardY + 24.5);
    ctx.fillStyle = '#fef08a';
    ctx.fillText("⚡ ★ THE ANCIENT COCKATRICE ★ ⚡", w / 2, cardY + 23);

    // Subtitle: APEX SKY PREDATOR • FINAL BOSS
    ctx.font = '700 9px "Silkscreen", monospace';
    ctx.fillStyle = '#0c4a6e';
    ctx.fillText("👑 APEX SKY PREDATOR • LEVEL 30 FINAL SUMMIT 👑", w / 2 + 1, cardY + 43);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText("👑 APEX SKY PREDATOR • LEVEL 30 FINAL SUMMIT 👑", w / 2, cardY + 42);

    ctx.restore();
  }

  // --- Boss Speech Bubble Dialogue: Upgraded Deluxe Speech Bubble Directly Next to Boss (Identical Left & Right) ---

  public renderBossDialogue(boss: CockatriceBoss, camera: Camera, player?: PlayerState) {
    const isIntro = boss.state === 'intro_dialogue';
    const isDefeatTalk = boss.state === 'defeated' && boss.defeatSubState === 'ground_talk_1';
    if (!isIntro && !isDefeatTalk) return;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    let fullText = '';
    if (isIntro) {
      const introDialogues = [
        "who dares enter my realm?",
        "well.. i guess i need to spice things up!"
      ];
      fullText = introDialogues[boss.dialogueIndex] || '';
    } else {
      fullText = "NOOOOOOOOOOO!!!";
    }
    const displayText = fullText.slice(0, boss.dialogueCharIndex);

    // Position the speech bubble DIRECTLY NEXT TO the Cockatrice boss!
    // When the player goes RIGHT of the boss -> bubble sits on the boss's LEFT.
    // When the player goes LEFT of the boss  -> bubble sits on the boss's RIGHT.
    const bossCenterWorld = boss.x + boss.width * 0.5;
    const playerCenterWorld = player ? (player.x + player.width * 0.5) : (bossCenterWorld - 200);
    const placeOnRight = playerCenterWorld <= bossCenterWorld;

    const bossCenterX = bossCenterWorld - camera.x;
    const bossCenterY = boss.y + boss.height * 0.5 - camera.y;
    const bossLeftEdge = bossCenterX - (boss.facing === 'left' ? 98 : 72);
    const bossRightEdge = bossCenterX + (boss.facing === 'right' ? 98 : 72);
    const spaceRight = w - bossRightEdge - 24;
    const spaceLeft = bossLeftEdge - 24;

    const availableSideW = placeOnRight ? spaceRight : spaceLeft;
    const maxCanvasBubbleW = Math.max(196, w - 28);
    const bubbleW = Math.min(maxCanvasBubbleW, Math.max(225, Math.min(340, availableSideW)));

    ctx.save();

    ctx.font = isDefeatTalk ? '700 9.5px "Press Start 2P", monospace' : '700 9.5px "Silkscreen", monospace';
    const isTyping = boss.dialogueCharIndex < fullText.length;
    const cursor = (isTyping && Math.floor(Date.now() / 250) % 2 === 0) ? "▮" : "";
    const bossLines = this.wrapDialogueText(ctx, `“${displayText}${cursor}”`, Math.max(92, bubbleW - 92), 3);
    const bubbleH = Math.max(92, 46 + bossLines.length * 14 + 22);

    const maxBubbleX = Math.max(14, w - bubbleW - 14);
    const bubbleX = placeOnRight
      ? Math.max(14, Math.min(maxBubbleX, bossRightEdge + 12))
      : Math.max(14, Math.min(maxBubbleX, bossLeftEdge - bubbleW - 12));
    const minTopY = isIntro ? 112 : 68;
    const targetY = bossCenterY - bubbleH * 0.58 - (isIntro ? 20 : 28);
    const bubbleY = Math.max(minTopY, Math.min(h - bubbleH - 16, targetY));

    // Unified deluxe frame with identical styling on left and right side, tail pointing directly at boss's head
    this.drawDeluxeSpeechBubbleFrame(ctx, bubbleX, bubbleY, bubbleW, bubbleH, 'boss', {
      side: placeOnRight ? 'left' : 'right',
      pos: Math.max(bubbleY + 24, Math.min(bubbleY + bubbleH - 24, bossCenterY - 34)),
    });

    // 5. Upgraded Deluxe Framed Boss Avatar Portrait Box on the Left (faithful match to the Ancient Cockatrice!)
    const portraitSize = 58;
    const portraitX = bubbleX + 11;
    const portraitY = bubbleY + Math.round((bubbleH - portraitSize) / 2);

    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.roundRect(portraitX - 2, portraitY - 2, portraitSize + 4, portraitSize + 4, 8);
    ctx.fill();

    const portGrad = ctx.createRadialGradient(
      portraitX + portraitSize * 0.5,
      portraitY + portraitSize * 0.45,
      4,
      portraitX + portraitSize * 0.5,
      portraitY + portraitSize * 0.5,
      portraitSize * 0.72
    );
    portGrad.addColorStop(0, isDefeatTalk ? '#991b1b' : '#b91c1c');
    portGrad.addColorStop(0.55, '#3b0764');
    portGrad.addColorStop(1, '#020617');
    ctx.fillStyle = portGrad;
    ctx.beginPath();
    ctx.roundRect(portraitX, portraitY, portraitSize, portraitSize, 7);
    ctx.fill();

    // Clipped redesigned Ancient Cockatrice head portrait (matching renderCockatrice details!)
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(portraitX + 1.5, portraitY + 1.5, portraitSize - 3, portraitSize - 3, 6);
    ctx.clip();

    // Translate so Cockatrice head local origin (0, 0) sits right in the portrait center, facing right toward the text
    const headOriginX = portraitX + portraitSize * 0.44;
    const headOriginY = portraitY + portraitSize * 0.60;
    ctx.translate(headOriginX, headOriginY);
    ctx.scale(0.62, 0.62);

    // Arched emerald neck + glowing furnace throat scutes + royal hackle collar
    ctx.fillStyle = '#047857';
    ctx.beginPath();
    ctx.moveTo(-24, 34);
    ctx.quadraticCurveTo(-15, 16, -6, 2);
    ctx.lineTo(10, 8);
    ctx.quadraticCurveTo(2, 22, -4, 36);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.ellipse(-6, 22, 6, 12, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(-5, 22, 3, 8, 0.25, 0, Math.PI * 2);
    ctx.fill();

    for (let hIdx = 0; hIdx < 4; hIdx++) {
      ctx.fillStyle = hIdx % 2 === 0 ? '#065f46' : '#dc2626';
      ctx.beginPath();
      ctx.moveTo(-18 + hIdx * 5.2, 17 + hIdx * 2.1);
      ctx.lineTo(-22 + hIdx * 5.2, 30 + hIdx * 2.1);
      ctx.lineTo(-11 + hIdx * 5.2, 25 + hIdx * 2.1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(-18 + hIdx * 5.2, 26 + hIdx * 2.1, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Swept-back twin obsidian-and-gold dragon horns behind skull
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-8, -8);
    ctx.quadraticCurveTo(-24, -18, -30, -26);
    ctx.quadraticCurveTo(-18, -11, -6, -1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(-12, -10);
    ctx.quadraticCurveTo(-22, -17, -27, -23);
    ctx.lineTo(-15, -10);
    ctx.closePath();
    ctx.fill();

    // Sculpted Emerald Dragon-Rooster Skull
    const headGrad = ctx.createRadialGradient(-3, -5, 3, 0, 0, 22);
    headGrad.addColorStop(0, '#10b981');
    headGrad.addColorStop(0.6, '#047857');
    headGrad.addColorStop(1, '#022c22');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 15.5, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Cheek scale armor highlight
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.ellipse(-5, 4, 8, 4.5, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Matching Royal Gold Crown in portrait (shattered/gone when defeated!)
    if (!isDefeatTalk && !boss.crownBroken) {
      const pGold = ctx.createLinearGradient(-16, -42, 16, -12);
      pGold.addColorStop(0, '#fef08a');
      pGold.addColorStop(0.5, '#facc15');
      pGold.addColorStop(1, '#d97706');
      ctx.fillStyle = pGold;
      ctx.beginPath();
      ctx.moveTo(-16, -12);
      ctx.lineTo(-18, -29);
      ctx.lineTo(-9, -20);
      ctx.lineTo(-6, -36);
      ctx.lineTo(-1, -22);
      ctx.lineTo(2, -41);
      ctx.lineTo(6, -22);
      ctx.lineTo(10, -35);
      ctx.lineTo(13, -20);
      ctx.lineTo(18, -28);
      ctx.lineTo(16, -12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(-16, -18, 32, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(1, -14.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(-8, -14.5, 1.8, 0, Math.PI * 2);
      ctx.arc(9.5, -14.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glossy Hanging Crimson Wattles
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.ellipse(5, 15, 6.2, 11.5, 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(4, 14, 3.8, 8.0, 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fca5a5';
    ctx.beginPath();
    ctx.ellipse(2.5, 11, 1.5, 4.2, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Upper Razor Hooked Golden Dragon-Raptor Beak
    const beakGrad = ctx.createLinearGradient(10, -8, 36, 6);
    beakGrad.addColorStop(0, '#fbbf24');
    beakGrad.addColorStop(0.65, '#f59e0b');
    beakGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = beakGrad;
    ctx.beginPath();
    ctx.moveTo(10, -8);
    ctx.quadraticCurveTo(36, -4, 37, 6);
    ctx.quadraticCurveTo(30, 3, 24, 4.5);
    ctx.lineTo(10, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(22, -4, 8, 1.8, 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.ellipse(16, -2, 2.2, 1.1, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Lower Beak / Jaw (animates open as the Cockatrice speaks!)
    const talkJaw = isDefeatTalk
      ? 11
      : isTyping
        ? (0.28 + Math.abs(Math.sin(Date.now() * 0.018)) * 0.42) * 14
        : (boss.jawOpen || 0) * 14;
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(10, 5);
    ctx.lineTo(31, 6 + talkJaw);
    ctx.quadraticCurveTo(20, 12 + talkJaw, 10, 10 + talkJaw);
    ctx.closePath();
    ctx.fill();

    if (talkJaw > 3) {
      const mawGlow = ctx.createRadialGradient(18, 5 + talkJaw * 0.4, 1, 18, 5 + talkJaw * 0.4, 13);
      mawGlow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
      mawGlow.addColorStop(0.55, 'rgba(249, 115, 22, 0.72)');
      mawGlow.addColorStop(1, 'rgba(185, 28, 28, 0)');
      ctx.fillStyle = mawGlow;
      ctx.beginPath();
      ctx.ellipse(18, 5 + talkJaw * 0.45, 10.5, 4 + talkJaw * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      for (let t = 0; t < 3; t++) {
        ctx.beginPath();
        ctx.moveTo(13 + t * 5.5, 4);
        ctx.lineTo(15.5 + t * 5.5, 9.5);
        ctx.lineTo(18 + t * 5.5, 4);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Dragon Eye: Wide shocked eye when defeated, glowing fiery ruby slit eye with armored brow otherwise
    if (isDefeatTalk) {
      const pupilShake = Math.sin(Date.now() * 0.042) * 0.7;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(6, -3, 9.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(6, -3, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(7 + pupilShake, -3, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(7 + pupilShake, -3, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(4, -6, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const eyeR = 6.5;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(6, -3, eyeR, 0, Math.PI * 2);
      ctx.fill();
      const irisGrad = ctx.createRadialGradient(6, -3, 1, 6, -3, eyeR - 1);
      irisGrad.addColorStop(0, '#fef08a');
      irisGrad.addColorStop(0.5, '#f97316');
      irisGrad.addColorStop(1, '#dc2626');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.arc(6, -3, eyeR - 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(6.4, -3, 1.4, eyeR - 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(4.3, -5.2, 1.5, 0, Math.PI * 2);
      ctx.arc(8.1, -1.5, 0.8, 0, Math.PI * 2);
      ctx.fill();
      // Sculpted dark emerald armored brow ridge
      ctx.strokeStyle = '#022c22';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.lineTo(12.5, -7);
      ctx.stroke();
    }

    ctx.restore();

    // Crisp gilded boss portrait frame overlay + inner rim glint
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(portraitX, portraitY, portraitSize, portraitSize, 7);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(portraitX + 2, portraitY + 2, portraitSize - 4, portraitSize - 4, 5);
    ctx.stroke();

    // 6. Nameplate Plaque Ribbon: "THE COCKATRICE" or "DEFEATED COCKATRICE"
    const textStartX = bubbleX + 78;
    const nameplateTitle = isDefeatTalk ? "DEFEATED COCKATRICE" : "THE COCKATRICE • BOSS";

    ctx.font = '700 8px "Silkscreen", monospace';
    const titleWidth = ctx.measureText(nameplateTitle).width;
    const plaqueW = Math.max(48, Math.min(bubbleW - 90, Math.max(132, titleWidth + 14)));
    const plaqueH = 15;
    const plaqueY = bubbleY + 10;

    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.roundRect(textStartX - 2, plaqueY, plaqueW, plaqueH, 4);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(nameplateTitle, textStartX + 5, plaqueY + 11);

    // 7. Spoken Dialogue Text with High Contrast & Rich Pixel Font (zero shadowBlur)
    ctx.font = isDefeatTalk ? '700 9.5px "Press Start 2P", monospace' : '700 9.5px "Silkscreen", monospace';
    bossLines.forEach((line, idx) => {
      const ly = bubbleY + 41 + idx * 14;
      ctx.fillStyle = isDefeatTalk ? '#7f1d1d' : '#000000';
      ctx.fillText(line, textStartX + 2, ly + 1);
      ctx.fillStyle = isDefeatTalk ? '#fca5a5' : '#fef08a';
      ctx.fillText(line, textStartX + 1, ly);
    });

    // 8. Action Advance Prompt Badge (Rounded Gold Button at Bottom Right)
    const promptW = 128;
    const promptH = 16;
    const promptX = bubbleX + bubbleW - promptW - 10;
    const promptY = bubbleY + bubbleH - promptH - 8;

    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.roundRect(promptX - 1, promptY - 1, promptW + 2, promptH + 2, 4);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.roundRect(promptX, promptY, promptW, promptH, 3);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.font = '700 7px "Silkscreen", monospace';
    ctx.textAlign = 'center';
    ctx.fillText("SPACE / TAP ▶", promptX + promptW / 2, promptY + 11);

    ctx.restore();
  }

  // --- Boss Countdown: Massive Middle-Of-Screen Arcade Countdown (3.. -> 2.. -> 1.. -> FIGHT !) ---

  public renderBossCountdown(boss: CockatriceBoss, time: number) {
    if (boss.state !== 'countdown' || !boss.countdownText) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const centerX = w / 2;
    const centerY = h / 2 - 20;

    ctx.save();
    const isFight = boss.countdownText.includes('FIGHT');
    const timer = boss.countdownTimer ?? 1;
    const phaseProgress = Math.max(0, Math.min(1, 1 - (timer % 1)));
    const pulseScale = isFight ? (1.0 + Math.sin(time * 25) * 0.12) : (1.35 - phaseProgress * 0.35);

    // 1. Dark ambient vignette & radial shockwave ring
    const vignetteGrad = ctx.createRadialGradient(centerX, centerY, 40, centerX, centerY, Math.min(w * 0.48, 360));
    vignetteGrad.addColorStop(0, isFight ? 'rgba(236, 72, 153, 0.45)' : 'rgba(0, 0, 0, 0.65)');
    vignetteGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = vignetteGrad;
    ctx.fillRect(0, 0, w, h);

    // Expanding pixel shockwave ring
    const waveRadius = isFight ? ((time * 220) % 240) : (phaseProgress * 150);
    ctx.strokeStyle = isFight ? '#ec4899' : (boss.countdownText === '1..' ? '#ef4444' : (boss.countdownText === '2..' ? '#f97316' : '#facc15'));
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(centerX, centerY, waveRadius + 30, 0, Math.PI * 2);
    ctx.stroke();

    // 2. High-Tech Pixelated Backdrop Banner Box
    const bannerW = isFight ? 360 : 220;
    const bannerH = isFight ? 104 : 96;
    const bx = centerX - bannerW / 2;
    const by = centerY - bannerH / 2;

    ctx.fillStyle = '#090d16';
    ctx.fillRect(bx - 4, by - 4, bannerW + 8, bannerH + 8);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    ctx.strokeRect(bx - 4, by - 4, bannerW + 8, bannerH + 8);

    const bannerGrad = ctx.createLinearGradient(bx, by, bx, by + bannerH);
    if (isFight) {
      bannerGrad.addColorStop(0, '#831843');
      bannerGrad.addColorStop(0.5, '#4c0519');
      bannerGrad.addColorStop(1, '#090d16');
    } else {
      bannerGrad.addColorStop(0, '#451a03');
      bannerGrad.addColorStop(0.5, '#1e1b4b');
      bannerGrad.addColorStop(1, '#090d16');
    }
    ctx.fillStyle = bannerGrad;
    ctx.fillRect(bx, by, bannerW, bannerH);

    ctx.strokeStyle = isFight ? '#ec4899' : '#facc15';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(bx, by, bannerW, bannerH);

    [
      [bx, by],
      [bx + bannerW - 8, by],
      [bx, by + bannerH - 8],
      [bx + bannerW - 8, by + bannerH - 8]
    ].forEach(([cx, cy]) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx, cy, 8, 8);
      ctx.fillStyle = '#000000';
      ctx.fillRect(cx + 2, cy + 2, 4, 4);
    });

    // 3. Huge Middle Text
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = isFight ? '900 48px "Silkscreen", monospace' : '900 58px "Silkscreen", monospace';

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.scale(pulseScale, pulseScale);

    // Heavy drop shadow
    ctx.fillStyle = '#000000';
    ctx.fillText(boss.countdownText, 4, 4);

    // Crisp 8-bit arcade text without expensive GPU shadowBlur
    if (isFight) {
      ctx.fillStyle = '#090d16';
      ctx.fillText(boss.countdownText, 4, 4);
      ctx.fillStyle = '#ec4899';
      ctx.fillText(boss.countdownText, 2, 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(boss.countdownText, 0, 0);
    } else {
      ctx.fillStyle = '#090d16';
      ctx.fillText(boss.countdownText, 4, 4);
      ctx.fillStyle = boss.countdownText === '1..' ? '#ef4444' : (boss.countdownText === '2..' ? '#f97316' : '#fde047');
      ctx.fillText(boss.countdownText, 0, 0);
    }
    ctx.restore();

    ctx.restore();
  }

  // --- Boss Bar: Gilded 200 Hearts EXP Health Bar with Generous Text Spacing ---

  public renderBossBar(boss: CockatriceBoss, _time: number) {
    if (boss.state === 'defeated' || boss.state === 'intro_dialogue') return;
    const ctx = this.ctx;
    const w = this.canvas.width;

    // Generous width and vertical spacing to prevent any overlapping text!
    const barW = Math.min(680, w - 36);
    const barH = 26;
    const barX = (w - barW) / 2;
    const barY = 38;

    ctx.save();

    // 1. Radiant Outer Glow (layered translucent frame, zero radial gradient)
    ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
    ctx.fillRect(barX - 24, barY - 18, barW + 48, barH + 36);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
    ctx.fillRect(barX - 15, barY - 11, barW + 30, barH + 22);

    // 2. Heavy Obsidian & Yellow Gold Frame
    ctx.fillStyle = '#090d16';
    ctx.fillRect(barX - 10, barY - 6, barW + 20, barH + 12);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(barX - 10, barY - 6, barW + 20, barH + 12);

    // Inner crimson filigree rim
    ctx.strokeStyle = '#854d0e';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX - 8, barY - 4, barW + 16, barH + 8);

    // Corner Pixel Gold Jewels with Reflections
    const corners = [
      [barX - 9, barY - 5],
      [barX + barW + 3, barY - 5],
      [barX - 9, barY + barH + 1],
      [barX + barW + 3, barY + barH + 1]
    ];
    corners.forEach(([cx, cy]) => {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx, cy, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx + 1, cy + 1, 2, 2);
    });

    // 3. Middle Top Title: "The Cockatrice" with Details of Color
    ctx.textAlign = 'center';
    ctx.font = '700 13px "Silkscreen", monospace';

    const titleText = "The Cockatrice";
    const titleFill = boss.phase === 3 ? '#f43f5e' : (boss.phase === 2 ? '#f97316' : '#fde047');

    // Outer dark stroke & crisp pixel drop shadow (zero shadowBlur or gradient alloc)
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3.5;
    ctx.strokeText(titleText, w / 2, barY - 14);
    ctx.fillStyle = '#090d16';
    ctx.fillText(titleText, w / 2 + 2, barY - 12);

    ctx.fillStyle = titleFill;
    ctx.fillText(titleText, w / 2, barY - 14);

    // Colorful gem accents flanking his title
    const titleWidth = ctx.measureText(titleText).width;
    const leftGemX = w / 2 - titleWidth / 2 - 14;
    const rightGemX = w / 2 + titleWidth / 2 + 14;
    const gemY = barY - 18;

    [leftGemX, rightGemX].forEach(gx => {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(gx, gemY, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = boss.phase === 3 ? '#ec4899' : (boss.phase === 2 ? '#ef4444' : '#38bdf8');
      ctx.beginPath();
      ctx.arc(gx, gemY, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });

    // 4. Health Bar Track - Keeping ONLY the Health Cubes
    ctx.fillStyle = '#090d16';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, barY, barW, barH);

    // 5. 10 Distinct Health Cubes (Each Cube = 20 HP of 200 Max HP)
    const totalCubes = 10;
    const cubeGap = 3;
    const totalGapsWidth = (totalCubes - 1) * cubeGap;
    const cubeW = (barW - 8 - totalGapsWidth) / totalCubes;
    const cubeH = barH - 8;
    const cubeStartY = barY + 4;
    const cubeStartX = barX + 4;

    const shownHealth = boss.displayHealth !== undefined ? boss.displayHealth : boss.health;
    for (let c = 0; c < totalCubes; c++) {
      const cx = cubeStartX + c * (cubeW + cubeGap);
      const cubeMinHP = c * 20;
      const cubeFraction = Math.max(0, Math.min(1, (shownHealth - cubeMinHP) / 20));

      // Socket backdrop for cube
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx, cubeStartY, cubeW, cubeH);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx, cubeStartY, cubeW, cubeH);

      if (cubeFraction > 0) {
        const fillCubeW = cubeW * cubeFraction;
        const topColor = boss.phase === 3 ? '#f43f5e' : (boss.phase === 2 ? '#ea580c' : '#facc15');
        const botColor = boss.phase === 3 ? '#9333ea' : (boss.phase === 2 ? '#dc2626' : '#ca8a04');
        ctx.fillStyle = botColor;
        ctx.fillRect(cx, cubeStartY, fillCubeW, cubeH);
        ctx.fillStyle = topColor;
        ctx.fillRect(cx, cubeStartY, fillCubeW, Math.ceil(cubeH * 0.55));

        // 3D Bevel Highlight across top & left edge of health cube
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillRect(cx, cubeStartY, fillCubeW, 2.5);
        ctx.fillRect(cx, cubeStartY, 2, cubeH);

        // Dark bottom bevel of health cube
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(cx, cubeStartY + cubeH - 2, fillCubeW, 2);

        // Jewel pixel sheen
        if (cubeFraction >= 0.8) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(cx + 3, cubeStartY + 3, 2, 2);
        }
      }
    }

    ctx.restore();
  }

  // --- Player Chicken Sprites: Authentic Rooster vs Hen Real-Life Characteristics & Proper Idle/Move ---

  public renderPlayer(
    player: PlayerState, 
    camera: Camera, 
    time: number,
    _equippedArmor?: ArmorType,
    equippedSword?: SwordType,
    extraOptions?: { hasCrown?: boolean; skin?: string; combArmor?: CombArmorType }
  ) {
    const sx = player.x - camera.x;
    const sy = player.y - camera.y;
    const cx = sx + player.width / 2;
    const cy = sy + player.height / 2;

    const isGrounded = player.isGrounded;
    const isMoving = isGrounded && Math.abs(player.vx) > 12 && player.animState === 'walk';
    const isJumping = !isGrounded && player.vy < 0;
    const isFalling = !isGrounded && player.vy >= 0;

    // Body armor has been removed (only Comb Armor is equipped on the comb);
    // only the forged Iron Sword is wielded when acquired in the boss fight!
    const effArmor: ArmorType = 'none';

    const selectedItem = player.selectedItem || 'sword';
    const holdingPaddle = Boolean(
      player.hasPaddle &&
      (player.onRaft || ((player.woodTarget || 0) <= 0 || (player.woodCount || 0) >= (player.woodTarget || 0)))
    );
    const holdingAxe = Boolean(player.hasAxe && !player.onRaft && !holdingPaddle && selectedItem === 'axe');
    const holdingBrush = Boolean(!holdingPaddle && ((player.isBrushing && (player.brushTimer ?? 0) > 0) || (player.hasBrush && selectedItem === 'brush')));
    const effSword: SwordType =
      holdingPaddle || holdingAxe || holdingBrush
        ? 'none'
        : (equippedSword === 'iron' || equippedSword === 'netherite' ? 'iron' : 'none');

    const isBlinking = isGrounded && !isMoving && ((time % 3.6) < 0.14);

    const PLAYER_VISUAL_SCALE = 0.72;
    const activeEmote = player.activeEmote || null;
    const emoteTimer = player.emoteTimer ?? 0;
    const emoteDuration = player.emoteDuration ?? 0;
    const hasEmote = Boolean(activeEmote && emoteTimer > 0 && emoteDuration > 0);
    const emoteElapsed = hasEmote ? Math.max(0, emoteDuration - emoteTimer) : 0;

    // Optional radiant pixel sunrise beams behind chicken during Golden Crow
    if (hasEmote && activeEmote === 'golden_crow') {
      const ctx = this.ctx;
      const fade = Math.min(1, emoteElapsed / 0.25) * Math.min(1, emoteTimer / 0.45);
      ctx.save();
      ctx.translate(cx, cy - 2);
      ctx.globalAlpha = 0.36 * fade;
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4 + emoteElapsed * 0.9;
        ctx.save();
        ctx.rotate(ang);
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#fbbf24';
        ctx.fillRect(-3, -38, 6, 26);
        ctx.restore();
      }
      ctx.restore();
    }

    // Body transform modifiers while an emote animation is playing
    let emoteOffsetX = 0;
    let emoteOffsetY = 0;
    let emoteScaleX = 1;
    let emoteScaleY = 1;
    let emoteRot = 0;

    if (hasEmote) {
      if (activeEmote === 'squawk') {
        const chirp = Math.abs(Math.sin(emoteElapsed * 13));
        emoteScaleX = 1 - chirp * 0.06;
        emoteScaleY = 1 + chirp * 0.14;
        emoteOffsetY = -chirp * 2.5;
      } else if (activeEmote === 'happy_hop') {
        const hop = Math.abs(Math.sin(emoteElapsed * 9.5));
        emoteOffsetY = -hop * 8.5;
        emoteRot = Math.sin(emoteElapsed * 9.5) * 0.11;
        emoteScaleX = 1 + (1 - hop) * 0.08;
        emoteScaleY = 1 - (1 - hop) * 0.06;
      } else if (activeEmote === 'angry_ruffle') {
        emoteOffsetX = Math.sin(emoteElapsed * 52) * 2.5;
        const puff = 0.5 + 0.5 * Math.sin(emoteElapsed * 18);
        emoteScaleX = 1.11 + puff * 0.06;
        emoteScaleY = 1.05 + puff * 0.04;
      } else if (activeEmote === 'heart_flutter') {
        emoteOffsetY = -Math.sin(emoteElapsed * 7.5) * 3.2 - 1;
        emoteRot = Math.sin(emoteElapsed * 9.5) * 0.08;
      } else if (activeEmote === 'royal_strut') {
        const strut = Math.abs(Math.sin(emoteElapsed * 6.5));
        emoteOffsetY = -strut * 3.5;
        emoteScaleX = 1.04;
        emoteScaleY = 1.07 + strut * 0.04;
        emoteRot = Math.sin(emoteElapsed * 6.5) * 0.05;
      } else if (activeEmote === 'golden_crow') {
        const crow = Math.abs(Math.sin(emoteElapsed * 8));
        emoteScaleY = 1.08 + crow * 0.1;
        emoteOffsetY = -crow * 3;
      }
    }

    const feetY = sy + player.height;
    const isCrouching = Boolean(player.isCrouching);
    const visualBaseHeight = isCrouching && player.standingHeight ? player.standingHeight : player.height;
    const renderCenterY = isCrouching ? feetY - visualBaseHeight * 0.34 : cy;

    // Active cartoon hurt / hazard / enemy / fall-to-death animation modifiers
    const activeHurtEffect = player.hurtEffect || (player.isFallingToDeath ? 'falling' : null);
    const hurtTimer = player.hurtEffectTimer ?? 0;
    const hurtDuration = Math.max(0.01, player.hurtEffectDuration ?? 0.72);
    const hasHurtAnim = Boolean(
      (activeHurtEffect && hurtTimer > 0) ||
      player.isFallingToDeath ||
      (player.isDying && activeHurtEffect)
    );
    const hurtDecay = player.isFallingToDeath
      ? 1
      : Math.max(0, Math.min(1, hurtTimer / hurtDuration));
    const facingSign = player.facing === 'right' ? 1 : -1;
    const isElectrocuted = hasHurtAnim && activeHurtEffect === 'electrocuted';
    const isElectroXrayFrame = isElectrocuted && Math.floor(time * 18) % 2 === 0;

    let hurtOffsetX = 0;
    let hurtOffsetY = 0;
    let hurtScaleX = 1;
    let hurtScaleY = 1;
    let hurtRot = 0;

    if (hasHurtAnim && activeHurtEffect) {
      if (activeHurtEffect === 'electrocuted') {
        hurtOffsetX = Math.sin(time * 95) * 3.8 * (0.45 + hurtDecay * 0.55);
        hurtOffsetY = Math.cos(time * 82) * 2.2 * (0.45 + hurtDecay * 0.55);
        hurtScaleX = 1.1 + Math.sin(time * 70) * 0.08;
        hurtScaleY = 1.08 + Math.cos(time * 65) * 0.08;
      } else if (activeHurtEffect === 'squashed') {
        const flat = Math.min(1, hurtDecay * 1.35);
        hurtScaleX = 1 + 0.72 * flat;
        hurtScaleY = 1 - 0.62 * flat;
      } else if (activeHurtEffect === 'burned') {
        hurtOffsetY = -Math.abs(Math.sin(time * 34)) * 6.5 * hurtDecay;
        hurtRot = Math.sin(time * 30) * 0.16 * hurtDecay;
      } else if (activeHurtEffect === 'pricked') {
        hurtOffsetX = Math.sin(time * 64) * 2.4 * hurtDecay;
        hurtOffsetY = -Math.sin(hurtDecay * Math.PI) * 5.5;
        hurtScaleX = 1 + 0.16 * hurtDecay;
        hurtScaleY = 1 + 0.2 * hurtDecay;
      } else if (activeHurtEffect === 'spiked') {
        hurtOffsetY = -6 * hurtDecay;
        hurtRot = -facingSign * 0.34 * hurtDecay;
        hurtScaleY = 1 + 0.14 * hurtDecay;
      } else if (activeHurtEffect === 'poisoned') {
        hurtRot = Math.sin(time * 18) * 0.24 * hurtDecay;
        hurtScaleX = 1 + Math.sin(time * 22) * 0.09 * hurtDecay;
        hurtScaleY = 1 - Math.sin(time * 22) * 0.07 * hurtDecay;
      } else if (activeHurtEffect === 'mauled') {
        hurtOffsetX = Math.sin(time * 52) * 2.5 * hurtDecay;
        hurtRot = -facingSign * (player.isDying ? time * 11 : 0.44 * hurtDecay);
        hurtScaleX = 1 + 0.14 * hurtDecay;
        hurtScaleY = 1 - 0.12 * hurtDecay;
      } else if (activeHurtEffect === 'falling') {
        hurtRot = time * 14 * facingSign;
        hurtOffsetX = Math.sin(time * 28) * 2.2;
      }
    }

    this.ctx.save();
    if (isCrouching) {
      this.ctx.translate(cx, feetY);
      this.ctx.scale(1.18, 0.58);
      this.ctx.translate(-cx, -feetY);
    }
    if (hasEmote) {
      this.ctx.translate(cx + emoteOffsetX, feetY + emoteOffsetY);
      this.ctx.rotate(emoteRot);
      this.ctx.scale(emoteScaleX, emoteScaleY);
      this.ctx.translate(-cx, -feetY);
    }
    if (hasHurtAnim && activeHurtEffect) {
      const pivotY = activeHurtEffect === 'squashed' ? feetY : renderCenterY;
      this.ctx.translate(cx + hurtOffsetX, pivotY + hurtOffsetY);
      this.ctx.rotate(hurtRot);
      this.ctx.scale(hurtScaleX, hurtScaleY);
      this.ctx.translate(-cx, -pivotY);
    }

    // During alternating X-ray frames of Thunder Cloud electrocution, draw the iconic cartoon chicken skeleton!
    if (isElectroXrayFrame) {
      this.renderElectrocutedChickenXray(cx, renderCenterY, player.width, visualBaseHeight, facingSign, time);
    } else {
      this.renderCharacterModel(
        this.ctx,
        cx,
        renderCenterY,
        player.gender || 'rooster',
        player.stage,
        effArmor,
        effSword,
        {
          facing: player.facing,
          width: player.width / PLAYER_VISUAL_SCALE,
          height: visualBaseHeight / PLAYER_VISUAL_SCALE,
          scale: PLAYER_VISUAL_SCALE,
          time,
          isAttacking: player.isAttacking,
          isBlocking: player.isBlocking,
          hasCrown: extraOptions?.hasCrown || (hasEmote && activeEmote === 'royal_strut'),
          isMoving,
          isJumping,
          isFalling,
          isBlinking,
          walkAnimTimer: player.walkAnimTimer,
          invulnerable: player.invulnerableTimer > 0 && !isElectrocuted && !player.isDying,
          skin: extraOptions?.skin,
          combArmor: extraOptions?.combArmor,
        fireResistActive: false,
        }
      );
    }

    // Draw gleaming woodcutter's axe when selected (or actively chopping on shore)
    if (holdingAxe) {
      const ctx = this.ctx;
      const dir = player.facing === 'right' ? 1 : -1;
      const swingAngle = player.isAttacking ? 1.15 : -0.25 + Math.sin(time * 5) * 0.06;
      ctx.save();
      ctx.translate(cx + dir * 10, renderCenterY + 2);
      ctx.scale(dir, 1);
      ctx.rotate(swingAngle);
      // Wooden handle
      ctx.fillStyle = '#451a03';
      ctx.fillRect(-2, -18, 4, 24);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(-1, -17, 2, 22);
      // Steel axe head
      ctx.fillStyle = '#334155';
      ctx.fillRect(-3, -20, 12, 9);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(1, -19, 8, 7);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(7, -19, 2, 7);
      ctx.restore();
    }

    // Draw Archaeology Brush when selected in inventory or actively sweeping a buried dig site!
    if (holdingBrush) {
      const ctx = this.ctx;
      const dir = player.facing === 'right' ? 1 : -1;
      const activelySweeping = Boolean(player.isBrushing && (player.brushTimer ?? 0) > 0);
      const sweepAngle = activelySweeping
        ? 0.55 + Math.sin(time * 28) * 0.48
        : 0.25 + Math.sin(time * 4) * 0.07;
      ctx.save();
      ctx.translate(cx + dir * 11, renderCenterY + 4);
      ctx.scale(dir, 1);
      ctx.rotate(sweepAngle);
      // Cedar wood handle
      ctx.fillStyle = '#451a03';
      ctx.fillRect(-2, -10, 4, 16);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-1, -9, 2, 14);
      // Brass ferrule
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(-3, 4, 6, 4);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-2, 4.5, 2, 3);
      // Bristle fan sweeping the sand
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(-4, 8, 8, 8);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-3, 13, 6, 3);
      ctx.restore();
    }

    // Draw handcrafted Wooden Boat Paddle when sailing on the raft (animated rowing stroke!) or carried on shore!
    if (holdingPaddle) {
      const ctx = this.ctx;
      const dir = player.facing === 'right' ? 1 : -1;
      const strokePhase = player.paddleStrokePhase ?? time * 5.2;
      const isSailing = Boolean(player.onRaft);
      const isSwinging = Boolean(player.isAttacking);

      ctx.save();
      if (isSailing) {
        // Active elliptical rowing motion dipping the blade smoothly into the ocean waves!
        const rowX = isSwinging ? 5 : Math.cos(strokePhase) * 6.5;
        const rowY = isSwinging ? -2 : Math.sin(strokePhase) * 3.8;
        const paddleAngle = isSwinging
          ? -0.75 + Math.sin(time * 36) * 0.45
          : 0.42 + Math.cos(strokePhase) * 0.34;
        ctx.translate(cx + dir * (6 + rowX), renderCenterY + 5 + rowY);
        ctx.scale(dir, 1);
        ctx.rotate(paddleAngle);

        // Ink-black cartoon outline for shaft & teardrop blade
        ctx.fillStyle = '#09090b';
        ctx.fillRect(-5, -16, 10, 4.5); // T-grip pommel outline
        ctx.fillRect(-3.2, -14, 6.4, 34); // Shaft outline
        ctx.beginPath();
        ctx.ellipse(0, 26, 6.6, 11.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // T-grip wooden handle at top
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-4, -15, 8, 2.8);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(-3, -14.5, 6, 1.3);

        // Smooth carved cedar shaft
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-2, -13, 4, 32);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(-1.2, -12, 2.2, 30);

        // Cream rope hand-grip wrap
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(-2.4, -2, 4.8, 5);
        ctx.fillStyle = '#ca8a04';
        ctx.fillRect(-2.4, 0, 4.8, 1.2);

        // Broad wooden paddle blade dipping into water
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.ellipse(0, 26, 5.2, 9.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.ellipse(-0.8, 25.5, 3.0, 7.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(-1.5, 19, 1.4, 12);

        // Crisp white foam splash collar right around blade tip when dipped deep in water
        if (!isSwinging && Math.sin(strokePhase) > 0.35) {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.92)';
          ctx.beginPath();
          ctx.ellipse(0, 31, 7.5, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Proudly carried upright on shore after carving from the 2 stumps!
        const bobAngle = -0.18 + Math.sin(time * 4.5) * 0.05;
        ctx.translate(cx + dir * 11, renderCenterY + 2);
        ctx.scale(dir, 1);
        ctx.rotate(bobAngle);

        ctx.fillStyle = '#09090b';
        ctx.fillRect(-4.5, 10, 9, 4);
        ctx.fillRect(-2.8, -16, 5.6, 28);
        ctx.beginPath();
        ctx.ellipse(0, -18, 5.8, 9.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#78350f';
        ctx.fillRect(-3.5, 11, 7, 2.2);
        ctx.fillRect(-1.8, -15, 3.6, 26);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(-1, -14, 1.8, 24);
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(-2.2, -1, 4.4, 4.5);

        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.ellipse(0, -18, 4.4, 8.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.ellipse(-0.7, -18, 2.4, 6.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    this.ctx.restore();

    // Subtle crouch indicator dust puff & label when tucked low
    if (isCrouching) {
      const ctx = this.ctx;
      ctx.save();
      ctx.fillStyle = 'rgba(254, 243, 199, 0.5)';
      ctx.fillRect(Math.round(cx - 14), Math.round(feetY - 3), 5, 3);
      ctx.fillRect(Math.round(cx + 9), Math.round(feetY - 3), 5, 3);
      ctx.restore();
    }

    // Subtle toxic-emerald venom or chartreuse toxic-waste shimmer around the chicken
    if ((player.poisonTimer ?? 0) > 0) {
      const ctx = this.ctx;
      const isToxic = player.poisonKind === 'toxic_waste';
      const pulse = 0.25 + Math.sin(time * 9) * 0.14;
      const pr = Math.max(player.width, player.height) * 0.82;
      ctx.save();
      ctx.fillStyle = isToxic
        ? `rgba(132, 204, 22, ${(pulse * 0.5).toFixed(2)})`
        : `rgba(22, 163, 74, ${(pulse * 0.45).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isToxic
        ? `rgba(250, 204, 21, ${(pulse * 0.65).toFixed(2)})`
        : `rgba(74, 222, 128, ${(pulse * 0.72).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, pr * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Held handheld Space Sampler tool when equipped or actively scanning!
    if ((player.selectedItem === 'sampler' && player.hasSampler) || (player.isSampling && (player.samplerTimer ?? 0) > 0)) {
      const ctx = this.ctx;
      const fDir = player.facing === 'left' ? -1 : 1;
      const bob = Math.sin(time * 6) * 1.5;
      ctx.save();
      ctx.translate(cx + fDir * 14, cy + 2 + bob);
      ctx.scale(fDir, 1);
      if (player.isSampling) ctx.rotate(-0.14);
      // Tool grip & chassis
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2;
      ctx.fillStyle = '#334155';
      ctx.fillRect(-3, 2, 6, 8);
      ctx.strokeRect(-3, 2, 6, 8);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-5, -5, 16, 8);
      ctx.strokeRect(-5, -5, 16, 8);
      // Glowing glass sample chamber
      ctx.fillStyle = player.isSampling ? '#bef264' : '#22d3ee';
      ctx.fillRect(-1, -3, 7, 4);
      // Emitter dish tip
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(11, -5); ctx.lineTo(15, -8); ctx.lineTo(15, 6); ctx.lineTo(11, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Cartoon hit / hazard / enemy / electrocuted / falling-to-death visual FX overlays!
    if (hasHurtAnim && activeHurtEffect) {
      this.renderPlayerHurtEffectOverlay(
        activeHurtEffect,
        cx + hurtOffsetX,
        renderCenterY + hurtOffsetY,
        feetY,
        player.width,
        visualBaseHeight,
        facingSign,
        hurtDecay,
        time
      );
    }

    // Persistent crisp pixel-art emote animation floating in the game world
    if (hasEmote && activeEmote) {
      this.renderPlayerEmote(player, cx + emoteOffsetX, sy + emoteOffsetY, emoteElapsed, emoteTimer, emoteDuration);
    }
  }

  private renderElectrocutedChickenXray(
    cx: number,
    cy: number,
    _w: number,
    h: number,
    dir: number,
    time: number
  ) {
    const ctx = this.ctx;
    const scale = Math.max(0.75, h / 26);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(dir * scale, scale);

    // Glowing electric cyan-yellow X-ray silhouette aura (layered discs, zero radial gradient)
    ctx.fillStyle = 'rgba(254, 240, 138, 0.32)';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.58)';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();

    // Dark X-ray chicken silhouette body + spiky shocked comb/tail
    ctx.fillStyle = '#070b1e';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-1, 2, 10, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head silhouette
    ctx.beginPath();
    ctx.arc(5, -7, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spiky frizzy electrified comb & tail bristles sticking straight out
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(2, -13);
    ctx.lineTo(0, -19);
    ctx.moveTo(5, -13.5);
    ctx.lineTo(6, -20);
    ctx.moveTo(8, -12.5);
    ctx.lineTo(12, -18);
    ctx.moveTo(-10, -1);
    ctx.lineTo(-16, -6);
    ctx.moveTo(-11, 2);
    ctx.lineTo(-17, 2);
    ctx.moveTo(-10, 5);
    ctx.lineTo(-15, 9);
    ctx.stroke();

    // Glowing White Cartoon Chicken Skeleton INSIDE the X-ray!
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';

    // Cartoon Skull
    ctx.beginPath();
    ctx.arc(5, -7.2, 4.6, 0, Math.PI * 2);
    ctx.fill();
    // Hollow shocked eye socket
    ctx.fillStyle = '#070b1e';
    ctx.beginPath();
    ctx.arc(6.6, -7.8, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Little bone beak open in shock
    ctx.strokeStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(9.2, -8);
    ctx.lineTo(13.2, -9.2);
    ctx.moveTo(9.2, -6);
    ctx.lineTo(12.8, -4.6);
    ctx.stroke();

    // Neck vertebrae + spine + cartoon ribcage
    ctx.beginPath();
    ctx.moveTo(3.5, -2.5);
    ctx.lineTo(1, 0);
    ctx.lineTo(-6, 3.5);
    // 4 curved ribs
    ctx.moveTo(1.5, -0.5);
    ctx.quadraticCurveTo(3.5, 4, 0.5, 6.2);
    ctx.moveTo(-1, 0.8);
    ctx.quadraticCurveTo(0.8, 5.2, -2, 6.8);
    ctx.moveTo(-3.5, 2);
    ctx.quadraticCurveTo(-2.2, 5.5, -4.5, 6.8);
    // Wing bones splayed out in electric shock
    const wingTwitch = Math.sin(time * 90) * 1.4;
    ctx.moveTo(-1, 0.5);
    ctx.lineTo(-8, -5 + wingTwitch);
    ctx.lineTo(-12, -2 + wingTwitch);
    // Stick-bone chicken legs & feet
    ctx.moveTo(-2, 7);
    ctx.lineTo(-3, 13.5);
    ctx.lineTo(0, 14.5);
    ctx.moveTo(-3, 13.5);
    ctx.lineTo(-5.5, 14.5);
    ctx.moveTo(2, 7);
    ctx.lineTo(2.8, 13.5);
    ctx.lineTo(5.8, 14.5);
    ctx.stroke();

    ctx.restore();
  }

  private renderPlayerHurtEffectOverlay(
    effect: NonNullable<PlayerState['hurtEffect']>,
    cx: number,
    cy: number,
    feetY: number,
    w: number,
    h: number,
    dir: number,
    decay: number,
    time: number
  ) {
    const ctx = this.ctx;
    ctx.save();

    if (effect === 'electrocuted') {
      // Crackling animated jagged cartoon lightning bolts & electric shock glow!
      const isFlashFrame = Math.floor(time * 18) % 2 === 1;
      if (isFlashFrame) {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.42)';
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(w, h) * 0.95, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5 crackling jagged lightning arcs orbiting the chicken
      for (let b = 0; b < 5; b++) {
        const baseAng = (b * Math.PI * 2) / 5 + time * 11;
        const r1 = Math.max(w, h) * 0.45;
        const r2 = Math.max(w, h) * 1.15;
        const x0 = cx + Math.cos(baseAng) * r1;
        const y0 = cy + Math.sin(baseAng) * r1;
        const xm = cx + Math.cos(baseAng + 0.22) * ((r1 + r2) * 0.52) + Math.sin(time * 75 + b) * 4;
        const ym = cy + Math.sin(baseAng + 0.22) * ((r1 + r2) * 0.52) + Math.cos(time * 70 + b) * 4;
        const x1 = cx + Math.cos(baseAng - 0.12) * r2;
        const y1 = cy + Math.sin(baseAng - 0.12) * r2;

        ctx.strokeStyle = b % 2 === 0 ? '#fef08a' : '#38bdf8';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(xm, ym);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(xm, ym);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }

      // Comic "ZAP!" callout flickering overhead
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      const zapText = Math.floor(time * 16) % 2 === 0 ? 'BZZZT!' : 'ZAP!';
      ctx.strokeText(zapText, cx, cy - h * 0.85);
      ctx.fillStyle = Math.floor(time * 16) % 2 === 0 ? '#fef08a' : '#38bdf8';
      ctx.fillText(zapText, cx, cy - h * 0.85);
    } else if (effect === 'squashed') {
      // Classic cartoon orbiting yellow dizzy stars above the flattened chicken!
      const orbitY = feetY - h * 0.65;
      for (let i = 0; i < 3; i++) {
        const ang = time * 8.5 + (i * Math.PI * 2) / 3;
        const sx = cx + Math.cos(ang) * 18;
        const sy = orbitY + Math.sin(ang) * 5;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(time * 7 + i);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-3.5, -3.5, 7, 7);
        ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#fef08a';
        ctx.beginPath();
        ctx.moveTo(0, -4.5);
        ctx.lineTo(1.5, -1.5);
        ctx.lineTo(4.5, 0);
        ctx.lineTo(1.5, 1.5);
        ctx.lineTo(0, 4.5);
        ctx.lineTo(-1.5, 1.5);
        ctx.lineTo(-4.5, 0);
        ctx.lineTo(-1.5, -1.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else if (effect === 'burned') {
      // Charred puff + flickering cartoon flames + rising smoke curls!
      ctx.globalAlpha = 0.55 * decay;
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(w, h) * 0.52, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.92 * Math.min(1, decay * 1.4);
      for (let f = 0; f < 3; f++) {
        const fx = cx + (f - 1) * 9 - dir * 5;
        const fy = cy - h * 0.15 - Math.abs(Math.sin(time * 22 + f * 1.7)) * 5;
        const flameH = 9 + Math.sin(time * 28 + f) * 3;
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(fx - 4, fy + 4);
        ctx.quadraticCurveTo(fx, fy - flameH, fx + 4, fy + 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(fx - 2, fy + 3);
        ctx.quadraticCurveTo(fx, fy - flameH * 0.55, fx + 2, fy + 3);
        ctx.closePath();
        ctx.fill();
      }

      // Curly grey smoke puffs drifting up
      ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
      for (let s = 0; s < 3; s++) {
        const lift = ((time * 38 + s * 11) % 24);
        ctx.beginPath();
        ctx.arc(cx + Math.sin(time * 9 + s * 2) * 7, cy - h * 0.45 - lift, 3.5 + s * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (effect === 'pricked') {
      // Tiny sharp cactus needles poking out around the puffed-up chicken!
      ctx.strokeStyle = '#bef264';
      ctx.lineWidth = 1.8;
      for (let n = 0; n < 7; n++) {
        const ang = (n * Math.PI * 2) / 7 + 0.3;
        const rIn = Math.max(w, h) * 0.36;
        const rOut = Math.max(w, h) * 0.76;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
        ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      for (let n = 0; n < 7; n++) {
        const ang = (n * Math.PI * 2) / 7 + 0.3;
        const rIn = Math.max(w, h) * 0.52;
        const rOut = Math.max(w, h) * 0.8;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
        ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
        ctx.stroke();
      }
    } else if (effect === 'spiked') {
      // Bright metallic spike glint starburst + impact lines!
      ctx.globalAlpha = Math.min(1, decay * 1.4);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      for (let s = 0; s < 6; s++) {
        const ang = (s * Math.PI) / 3 + 0.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * 8, cy + 4 + Math.sin(ang) * 8);
        ctx.lineTo(cx + Math.cos(ang) * 20, cy + 4 + Math.sin(ang) * 20);
        ctx.stroke();
      }
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 4.5 * decay, 0, Math.PI * 2);
      ctx.fill();
    } else if (effect === 'poisoned') {
      // Woozy toxic green halo & rising cartoon venom bubbles!
      ctx.globalAlpha = 0.85 * Math.min(1, decay * 1.4);
      for (let b = 0; b < 4; b++) {
        const bx = cx + Math.sin(time * 7 + b * 1.8) * 14;
        const by = cy - ((time * 28 + b * 9) % 24);
        ctx.fillStyle = b % 2 === 0 ? '#4ade80' : '#a3e635';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bx, by, 2.5 + (b % 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (effect === 'mauled') {
      // Dramatic cartoon crimson claw-slash streaks & comic impact starburst!
      ctx.globalAlpha = Math.min(1, decay * 1.45);
      for (let c = -1; c <= 1; c++) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 14 + c * 5, cy - 12 + c * 4);
        ctx.lineTo(cx + 14 + c * 5, cy + 12 + c * 4);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(cx - 11 + c * 5, cy - 9 + c * 4);
        ctx.lineTo(cx + 11 + c * 5, cy + 9 + c * 4);
        ctx.stroke();
      }
    } else if (effect === 'falling') {
      // Frantic vertical wind speed lines + blue panic sweat drops + "AAAAAH!" callout!
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.6;
      for (let l = -1; l <= 1; l++) {
        const lx = cx + l * 11;
        const ly = cy - h * 0.85 - ((time * 90 + l * 7) % 14);
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx, ly - 10);
        ctx.stroke();
      }
      // Flying cyan sweat drops
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(cx - 14, cy - 8, 2.4, 0, Math.PI * 2);
      ctx.arc(cx + 15, cy - 5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private renderPlayerEmote(
    player: PlayerState,
    cx: number,
    topY: number,
    elapsed: number,
    remaining: number,
    duration: number
  ) {
    const emote = player.activeEmote;
    if (!emote) return;
    const ctx = this.ctx;
    const dir = player.facing === 'right' ? 1 : -1;

    // Smooth snappy pop-in and gentle fade-out
    const popIn = Math.min(1, elapsed / 0.16);
    const fadeOut = Math.min(1, remaining / 0.42);
    const popScale = popIn < 1 ? 0.55 + Math.sin(popIn * Math.PI * 0.65) * 0.55 : 1;
    const alpha = Math.max(0, Math.min(1, popIn * fadeOut));
    const bob = Math.sin(elapsed * 6.5) * 2.5;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. World-space pixel-art effects directly around the chicken
    if (emote === 'squawk') {
      // Expanding crisp 8-bit sound-wave pixel arcs from beak
      const beakX = cx + dir * (player.width * 0.55);
      const beakY = topY + player.height * 0.28;
      for (let w = 0; w < 3; w++) {
        const phase = (elapsed * 2.2 + w * 0.33) % 1;
        const dist = 4 + phase * 22;
        const waveAlpha = (1 - phase) * alpha;
        ctx.save();
        ctx.globalAlpha = waveAlpha;
        ctx.fillStyle = w % 2 === 0 ? '#fde047' : '#fb923c';
        const wx = Math.round(beakX + dir * dist);
        const wy = Math.round(beakY - 5);
        ctx.fillRect(wx, wy, 2, 3);
        ctx.fillRect(wx + dir * 2, wy + 3, 2, 5);
        ctx.fillRect(wx, wy + 8, 2, 3);
        ctx.restore();
      }
    } else if (emote === 'angry_ruffle') {
      // Rising 8-bit pixel steam puffs from both sides of head
      for (let s = 0; s < 2; s++) {
        const side = s === 0 ? -1 : 1;
        const phase = (elapsed * 1.9 + s * 0.5) % 1;
        const px = Math.round(cx + side * (11 + phase * 11));
        const py = Math.round(topY + 4 - phase * 18);
        ctx.save();
        ctx.globalAlpha = (1 - phase) * alpha * 0.9;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(px - 3, py - 2, 6, 4);
        ctx.fillRect(px - 2, py - 4, 4, 2);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(px - 2, py + 1, 5, 1);
        ctx.restore();
      }
    } else if (emote === 'heart_flutter') {
      // Floating mini 8-bit pixel hearts drifting upward around chicken
      for (let h = 0; h < 3; h++) {
        const phase = (elapsed * 1.15 + h * 0.34) % 1;
        const hx = Math.round(cx + Math.sin(elapsed * 4 + h * 2.1) * 14 + (h - 1) * 8);
        const hy = Math.round(topY + 2 - phase * 26);
        ctx.save();
        ctx.globalAlpha = (1 - phase) * alpha;
        ctx.fillStyle = h % 2 === 0 ? '#f472b6' : '#fb7185';
        ctx.fillRect(hx - 3, hy - 2, 2, 2);
        ctx.fillRect(hx + 1, hy - 2, 2, 2);
        ctx.fillRect(hx - 3, hy, 6, 2);
        ctx.fillRect(hx - 2, hy + 2, 4, 1);
        ctx.fillRect(hx - 1, hy + 3, 2, 1);
        ctx.restore();
      }
    } else if (emote === 'happy_hop' || emote === 'royal_strut' || emote === 'golden_crow') {
      // Orbiting 8-bit pixel star glints
      for (let k = 0; k < 4; k++) {
        const ang = elapsed * 3.4 + (k * Math.PI) / 2;
        const sx = Math.round(cx + Math.cos(ang) * 19);
        const sy = Math.round(topY + player.height * 0.3 + Math.sin(ang) * 9);
        ctx.fillStyle = emote === 'happy_hop' ? (k % 2 === 0 ? '#4ade80' : '#fde047') : '#fef08a';
        ctx.fillRect(sx - 2, sy, 5, 1);
        ctx.fillRect(sx, sy - 2, 1, 5);
      }
    }

    // 2. Chunky 8-bit Pixel Emote Bubble Floating Above the Chicken
    const bx = Math.round(cx);
    const by = Math.round(topY - 26 + bob);
    ctx.translate(bx, by);
    ctx.scale(popScale, popScale);

    const badgeW = 30;
    const badgeH = 22;
    const left = -badgeW / 2;
    const top = -badgeH / 2;

    // Bubble border & dark pixel drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(left + 2, top + 2, badgeW, badgeH);

    ctx.fillStyle = '#09090b';
    ctx.fillRect(left - 2.5, top - 0.5, badgeW + 5, badgeH + 1);
    ctx.fillRect(left - 0.5, top - 2.5, badgeW + 1, badgeH + 5);

    // Cream pixel interior
    ctx.fillStyle = emote === 'angry_ruffle' ? '#fef2f2' : '#fffbeb';
    ctx.fillRect(left, top, badgeW, badgeH);

    // Crisp speech pointer triangle (pixel steps)
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-4.5, top + badgeH + 1, 9, 2.5);
    ctx.fillRect(-2.5, top + badgeH + 3, 5, 2.5);
    ctx.fillStyle = emote === 'angry_ruffle' ? '#fef2f2' : '#fffbeb';
    ctx.fillRect(-2, top + badgeH, 4, 3);

    // Inner animated pixel-art icon for each emote
    if (emote === 'squawk') {
      // Animated pixel beak + pulsing sound waves
      const pulse = Math.floor(elapsed * 8) % 2;
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(-10, -3, 4, 6);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-6, -5, 4, 10);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-2, -6, 2, 12);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(2, -3, 2, 6);
      if (pulse === 0) {
        ctx.fillRect(6, -5, 2, 10);
        ctx.fillRect(10, -7, 2, 14);
      } else {
        ctx.fillRect(7, -6, 2, 12);
      }
    } else if (emote === 'happy_hop') {
      // Bouncing pixel star with joyful smiling face
      const hopIcon = Math.round(Math.sin(elapsed * 12) * 1.5);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(-4, -7 + hopIcon, 8, 12);
      ctx.fillRect(-8, -3 + hopIcon, 16, 6);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(-3, -6 + hopIcon, 6, 10);
      ctx.fillRect(-6, -2 + hopIcon, 12, 4);
      ctx.fillStyle = '#14532d';
      ctx.fillRect(-3, -2 + hopIcon, 2, 2);
      ctx.fillRect(1, -2 + hopIcon, 2, 2);
      ctx.fillRect(-2, 1 + hopIcon, 4, 1);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-10, -6, 2, 2);
      ctx.fillRect(8, -6, 2, 2);
    } else if (emote === 'angry_ruffle') {
      // Pulsing 8-bit red anger vein mark
      const throb = Math.floor(elapsed * 10) % 2;
      ctx.fillStyle = '#dc2626';
      const s = throb === 0 ? 1 : 0;
      ctx.fillRect(-8 - s, -6 - s, 5, 2);
      ctx.fillRect(-5 - s, -8 - s, 2, 5);
      ctx.fillRect(3 + s, -6 - s, 5, 2);
      ctx.fillRect(3 + s, -8 - s, 2, 5);
      ctx.fillRect(-8 - s, 4 + s, 5, 2);
      ctx.fillRect(-5 - s, 3 + s, 2, 5);
      ctx.fillRect(3 + s, 4 + s, 5, 2);
      ctx.fillRect(3 + s, 3 + s, 2, 5);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-2, -2, 4, 4);
    } else if (emote === 'heart_flutter') {
      // Beating 8-bit pixel heart
      const beat = Math.sin(elapsed * 10) > 0 ? 1 : 0;
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(-7 - beat, -5 - beat, 5 + beat, 5 + beat);
      ctx.fillRect(2, -5 - beat, 5 + beat, 5 + beat);
      ctx.fillRect(-7 - beat, -1, 14 + beat * 2, 4);
      ctx.fillRect(-5, 3, 10, 2);
      ctx.fillRect(-3, 5, 6, 2);
      ctx.fillRect(-1, 7, 2, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-5, -4, 2, 2);
    } else if (emote === 'royal_strut') {
      // Floating 8-bit royal crown with gem glint
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(-9, -2, 18, 9);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-9, -6, 3, 5);
      ctx.fillRect(-2, -8, 4, 7);
      ctx.fillRect(6, -6, 3, 5);
      ctx.fillRect(-8, -1, 16, 6);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-2, 0, 4, 4);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-6, 1, 2, 2);
      ctx.fillRect(4, 1, 2, 2);
      if (Math.floor(elapsed * 6) % 2 === 0) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-1, -7, 2, 2);
      }
    } else {
      // 'golden_crow': Animated pixel music note + golden sunrise sparkles
      const noteY = Math.round(Math.sin(elapsed * 8) * 1.5);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-2, -7 + noteY, 9, 3);
      ctx.fillRect(-2, -4 + noteY, 2, 8);
      ctx.fillRect(5, -4 + noteY, 2, 7);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-6, 2 + noteY, 6, 4);
      ctx.fillRect(1, 1 + noteY, 6, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, 3 + noteY, 2, 1);
      ctx.fillRect(3, 2 + noteY, 2, 1);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(-11, -6, 2, 2);
      ctx.fillRect(9, -6, 2, 2);
    }

    // Subtle depleting pixel timer bar along bottom of emote bubble
    const pct = Math.max(0, Math.min(1, remaining / Math.max(0.1, duration)));
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(left + 2, top + badgeH - 2, badgeW - 4, 2);
    ctx.fillStyle =
      emote === 'angry_ruffle' ? '#ef4444' :
      emote === 'happy_hop' ? '#22c55e' :
      emote === 'heart_flutter' ? '#ec4899' : '#f59e0b';
    ctx.fillRect(left + 2, top + badgeH - 2, Math.round((badgeW - 4) * pct), 2);

    ctx.restore();
  }

  /**
   * Universal high-definition character renderer for both in-game and UI preview screens.
   * Renders biologically authentic, artistic Rooster and Hen models across Baby, Juvenile, Teen, and Adult stages.
   */
  public renderCharacterModel(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    gender: ChickenGender,
    stage: GrowthStage,
    armor: ArmorType = 'none',
    sword: SwordType = 'none',
    options?: {
      facing?: 'left' | 'right';
      width?: number;
      height?: number;
      scale?: number;
      time?: number;
      isAttacking?: boolean;
      isBlocking?: boolean;
      hasCrown?: boolean;
      isMoving?: boolean;
      isJumping?: boolean;
      isFalling?: boolean;
      isBlinking?: boolean;
      walkAnimTimer?: number;
      invulnerable?: boolean;
      skin?: string;
      combArmor?: CombArmorType;
      fireResistActive?: boolean;
    }
  ) {
    const s = Math.max(0.65, Math.abs(options?.scale ?? 1));
    const boxW = Math.ceil(156 * s);
    const boxH = Math.ceil(156 * s);
    ctx.save();
    ctx.translate(cx, cy);
    this.drawCartoonOutlined(
      ctx,
      boxW,
      boxH,
      Math.ceil(boxW / 2),
      Math.ceil(boxH * 0.56),
      (octx) => this._renderCharacterModel(octx, 0, 0, gender, stage, armor, sword, options),
      Math.max(1.4, Math.min(2.4, 1.65 * Math.sqrt(s)))
    );
    ctx.restore();
  }

  private _renderCharacterModel(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    gender: ChickenGender,
    stage: GrowthStage,
    armor: ArmorType = 'none',
    sword: SwordType = 'none',
    options?: {
      facing?: 'left' | 'right';
      width?: number;
      height?: number;
      scale?: number;
      time?: number;
      isAttacking?: boolean;
      isBlocking?: boolean;
      hasCrown?: boolean;
      isMoving?: boolean;
      isJumping?: boolean;
      isFalling?: boolean;
      isBlinking?: boolean;
      walkAnimTimer?: number;
      invulnerable?: boolean;
      skin?: string;
      combArmor?: CombArmorType;
      fireResistActive?: boolean;
    }
  ) {
    const opts = options || {};
    const time = opts.time || 0;
    const isRooster = gender !== 'hen';
    const facing = opts.facing || 'right';
    const scale = opts.scale ?? 1;
    const pal = getSkinPalette(opts.skin);

    // Dimensions
    const defaultW = stage === 'baby' ? 24 : (stage === 'juvenile' ? 30 : (stage === 'teen' ? 36 : 42));
    const defaultH = stage === 'baby' ? 24 : (stage === 'juvenile' ? 32 : (stage === 'teen' ? 38 : 44));
    const halfW = (opts.width || defaultW) / 2;
    const halfH = (opts.height || defaultH) / 2;

    const isMoving = !!opts.isMoving;
    const isJumping = !!opts.isJumping;
    const isFalling = !!opts.isFalling;
    const isAttacking = !!opts.isAttacking;
    const isBlinking = opts.isBlinking ?? ((time % 3.6) < 0.14);

    const walkAnimTimer = opts.walkAnimTimer || 0;
    const walkBounce = isMoving
      ? Math.sin(walkAnimTimer * 16) * 2.5
      : Math.sin(time * 3.5) * 0.75;

    const footCycle = isMoving ? Math.sin(walkAnimTimer * 16) * 3.8 : 0;
    const jumpStretch = isJumping ? -3 : (isFalling ? 2.5 : 0);

    // Body armor removed; normalize sword to 'iron' or 'none' so every preview & entity stays consistent
    armor = 'none';
    if (sword !== 'none') sword = 'iron';

    ctx.save();
    ctx.translate(cx, cy);
    if (scale !== 1) ctx.scale(scale, scale);
    if (facing === 'left') ctx.scale(-1, 1);

    // Dynamic Peck / Bite forward lunge tilt when attacking without a sword!
    if (isAttacking && sword === 'none') {
      const isBiteStage = stage === 'teen' || stage === 'adult';
      ctx.translate(isBiteStage ? 4 : 3, isBiteStage ? -1 : 0);
      ctx.rotate(isBiteStage ? 0.18 : 0.13);
    }

    if (opts.invulnerable && Math.sin(time * 30) > 0) {
      ctx.globalAlpha = 0.45;
    }

    // ─── SECRET THANKSGIVING ROAST / CRISPY FRIED CHICKEN SKIN ───
    if (opts.skin === 'thanksgiving_roast') {
      this.renderThanksgivingRoastModel(ctx, gender, stage, halfW, halfH, armor, sword, {
        time,
        walkBounce,
        footCycle,
        jumpStretch,
        isJumping,
        isFalling,
        isMoving,
        isAttacking,
        isBlocking: !!opts.isBlocking,
        hasCrown: !!opts.hasCrown,
        fireResistActive: !!opts.fireResistActive,
      });
      ctx.restore();
      return;
    }

    // =========================================================================
    // NORMAL FARM ROOSTER & HEN MODEL (UPGRADED CEL-SHADED ART STYLE — BABY, JUVENILE, TEEN, ADULT)
    // =========================================================================
    const stageKey: 'baby' | 'juvenile' | 'teen' | 'adult' =
      (stage === 'baby' || stage === 'egg') ? 'baby' : stage;

    const bodyLight = stageKey === 'baby'
      ? (isRooster ? pal.babyRoosterBody[0] : pal.babyHenBody[0])
      : (isRooster ? pal.roosterBodyGrad[0] : pal.henBodyGrad[0]);
    const bodyMid = stageKey === 'baby'
      ? (isRooster ? pal.babyRoosterBody[1] : pal.babyHenBody[1])
      : (isRooster ? pal.roosterBodyGrad[1] : pal.henBodyGrad[1]);
    const bodyShade = stageKey === 'baby'
      ? (isRooster ? pal.babyRoosterBody[2] : pal.babyHenBody[2])
      : (isRooster ? pal.roosterBodyGrad[2] : pal.henBodyGrad[2]);

    const bellyTint = stageKey === 'baby' ? pal.babyBelly : pal.bars[1];
    const hackleDark = pal.hackles[0];
    const hackleMid = pal.hackles[1];
    const hackleHi = pal.hackles[2];
    const combDark = pal.comb[0];
    const combMid = pal.comb[1];
    const combHi = pal.comb[2];
    const wattleColor = pal.wattles;
    const sickleDark = pal.sickles[1];
    const sickleMid = pal.sickles[0];
    const sickleHi = pal.sickles[2];
    const wingBarDark = pal.bars[0];
    const wingBarHi = pal.bars[1];
    const henTailDark = pal.tailHen[1];
    const henTailMid = pal.tailHen[0];

    const beakBase = '#f59e0b';
    const beakShade = '#b45309';
    const beakHi = '#fef08a';
    const legBase = '#f59e0b';
    const legShade = '#b45309';
    const legHi = '#fde047';

    const wb = walkBounce;
    const js = jumpStretch;
    const attackMouthOpen = (isAttacking && sword === 'none') ? 2.8 : 0;
    const crestMotion = isMoving
      ? Math.sin(walkAnimTimer * 16) * 0.85
      : Math.sin(time * 3.8) * 0.35;

    // Wing flap animation responsive to jump, fall, movement, and idle breathing
    let wingAngle = isRooster ? -0.14 : -0.1;
    if (isJumping) wingAngle = -0.78;
    else if (isFalling) wingAngle = 0.48 + Math.sin(time * 18) * 0.22;
    else if (isMoving) wingAngle = (isRooster ? -0.14 : -0.1) + Math.sin(walkAnimTimer * 16) * 0.34;
    else wingAngle = (isRooster ? -0.12 : -0.08) + Math.sin(time * 3.5) * 0.05;

    // Helper: expressive cel-shaded glossy eye (matching Silkie Sam's crisp eye craft!)
    const drawFarmEye = (ex: number, ey: number, rx: number, ry: number, pr: number) => {
      if (isBlinking) {
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = Math.max(1.5, rx * 0.44);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ex, ey, rx * 0.72, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
        if (!isRooster) {
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(ex - rx * 0.7, ey + 0.3);
          ctx.lineTo(ex - rx * 1.05, ey - 0.8);
          ctx.stroke();
        }
        return;
      }
      // Subtle warm eyelid ring
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx + 0.55, ry + 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      // Crisp white sclera
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      // Glossy deep iris/pupil
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ex + rx * 0.14, ey, pr, 0, Math.PI * 2);
      ctx.fill();
      // Warm amber/gold iris glint
      ctx.fillStyle = isRooster ? '#b45309' : '#92400e';
      ctx.beginPath();
      ctx.arc(ex + rx * 0.18, ey + pr * 0.28, pr * 0.48, 0, Math.PI * 2);
      ctx.fill();
      // Dual anime catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - rx * 0.06, ey - ry * 0.28, Math.max(0.85, pr * 0.44), 0, Math.PI * 2);
      ctx.arc(ex + rx * 0.34, ey + ry * 0.24, Math.max(0.5, pr * 0.24), 0, Math.PI * 2);
      ctx.fill();

      if (!isRooster) {
        // Graceful curved hen eyelashes
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = Math.max(1.1, rx * 0.32);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - rx * 0.55, ey - ry * 0.72);
        ctx.lineTo(ex - rx * 1.1, ey - ry * 1.18);
        ctx.moveTo(ex - rx * 0.1, ey - ry * 0.92);
        ctx.lineTo(ex - rx * 0.4, ey - ry * 1.45);
        ctx.stroke();
      } else if (stageKey === 'teen' || stageKey === 'adult') {
        // Determined heroic rooster brow ridge
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.45;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - rx * 0.9, ey - ry * 1.0);
        ctx.lineTo(ex + rx * 0.92, ey - ry * 0.62);
        ctx.stroke();
      }
    };

    // Helper: sleek golden-amber curved farm chicken beak (opens when pecking/biting!)
    const drawFarmBeak = (bx: number, by: number, len: number, h: number) => {
      // Dark beak outline & upper mandible
      ctx.fillStyle = beakBase;
      ctx.beginPath();
      ctx.moveTo(bx - 0.6, by - h * 0.65);
      ctx.quadraticCurveTo(bx + len * 0.62, by - h * 0.55 - attackMouthOpen * 0.22, bx + len, by + h * 0.05 - attackMouthOpen * 0.35);
      ctx.lineTo(bx - 0.4, by + h * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 0.85;
      ctx.stroke();

      // Specular golden ridge on top mandible
      ctx.fillStyle = beakHi;
      ctx.beginPath();
      ctx.moveTo(bx + 0.4, by - h * 0.44);
      ctx.quadraticCurveTo(bx + len * 0.46, by - h * 0.36 - attackMouthOpen * 0.14, bx + len * 0.68, by - h * 0.12 - attackMouthOpen * 0.2);
      ctx.lineTo(bx + 0.4, by - h * 0.12);
      ctx.closePath();
      ctx.fill();

      // Lower mandible
      ctx.fillStyle = beakShade;
      ctx.beginPath();
      ctx.moveTo(bx - 0.4, by + h * 0.12 + attackMouthOpen * 0.35);
      ctx.lineTo(bx + len * 0.78, by + h * 0.28 + attackMouthOpen * 0.62);
      ctx.lineTo(bx - 0.4, by + h * 0.68 + attackMouthOpen * 0.7);
      ctx.closePath();
      ctx.fill();

      // Tiny nostril dot
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(bx + len * 0.22, by - h * 0.2, Math.max(0.55, h * 0.12), 0, Math.PI * 2);
      ctx.fill();
    };

    // Helper: clean golden-yellow scaly farm chicken shanks + 3-toed claws (+ rooster spur!)
    const drawFarmLegs = (
      hipY: number,
      footY: number,
      backX: number,
      frontX: number,
      shankW: number,
      toeLen: number,
      hasSpurs: boolean
    ) => {
      const bx = backX + footCycle;
      const fx = frontX - footCycle;

      const drawOneLeg = (lx: number, isBack: boolean, withSpur: boolean) => {
        const legCol = isBack ? legShade : legBase;
        const kneeX = lx - shankW * 0.45;
        const kneeY = hipY + (footY - hipY) * 0.42;

        // Feathered upper drumstick tuft
        ctx.fillStyle = isBack ? bodyShade : bodyMid;
        ctx.beginPath();
        ctx.ellipse(lx, hipY + 1.2, shankW * 1.45, Math.max(2.4, shankW * 1.15), 0.12, 0, Math.PI * 2);
        ctx.fill();

        // Crisp angled farm chicken shank
        ctx.strokeStyle = legCol;
        ctx.lineWidth = shankW;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(lx, hipY + 1.5);
        ctx.lineTo(kneeX, kneeY);
        ctx.lineTo(lx + 0.6, footY);
        ctx.stroke();

        // Front leg highlight strip
        if (!isBack) {
          ctx.strokeStyle = legHi;
          ctx.lineWidth = Math.max(0.8, shankW * 0.34);
          ctx.beginPath();
          ctx.moveTo(lx + 0.3, hipY + 2);
          ctx.lineTo(kneeX + 0.4, kneeY);
          ctx.lineTo(lx + 0.9, footY - 0.5);
          ctx.stroke();
        }

        // Fighting rooster spur on rear of shank
        if (withSpur) {
          ctx.fillStyle = '#fef3c7';
          ctx.strokeStyle = '#92400e';
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(kneeX - 0.2, kneeY + 1.4);
          ctx.lineTo(kneeX - toeLen * 0.78, kneeY - 0.6);
          ctx.lineTo(kneeX + 0.6, kneeY + 3.4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Classic 3-toed farm chicken foot (2 forward toes + 1 back hallux)
        ctx.strokeStyle = legCol;
        ctx.lineWidth = Math.max(1.4, shankW * 0.78);
        ctx.lineCap = 'round';
        ctx.beginPath();
        // Back toe
        ctx.moveTo(lx + 0.6, footY);
        ctx.lineTo(lx - toeLen * 0.58, footY + 0.8);
        // Middle long toe
        ctx.moveTo(lx + 0.6, footY);
        ctx.lineTo(lx + toeLen * 1.05, footY + 0.6);
        // Outer toe
        ctx.moveTo(lx + 0.6, footY);
        ctx.lineTo(lx + toeLen * 0.72, footY + 2.1);
        ctx.stroke();
      };

      drawOneLeg(bx, true, hasSpurs);
      drawOneLeg(fx, false, hasSpurs);
    };

    // Helper: sculpted cel-shaded serrated red farm comb (distinct rooster peaks vs petite hen scallops)
    const drawSerratedComb = (
      baseX: number,
      baseY: number,
      peaks: Array<{ dx: number; dy: number; r: number }>
    ) => {
      // Back shadow pass
      ctx.fillStyle = combDark;
      ctx.beginPath();
      for (const p of peaks) {
        ctx.moveTo(baseX + p.dx + p.r + 0.5, baseY + p.dy + crestMotion);
        ctx.arc(baseX + p.dx, baseY + p.dy + crestMotion, p.r + 0.55, 0, Math.PI * 2);
      }
      ctx.fill();

      // Main vibrant scarlet comb fill
      ctx.fillStyle = combMid;
      ctx.beginPath();
      for (const p of peaks) {
        ctx.moveTo(baseX + p.dx + p.r, baseY + p.dy - 0.4 + crestMotion);
        ctx.arc(baseX + p.dx, baseY + p.dy - 0.4 + crestMotion, p.r, 0, Math.PI * 2);
      }
      ctx.fill();

      // Glossy top-edge specular highlights on each peak
      ctx.fillStyle = combHi;
      for (const p of peaks) {
        ctx.beginPath();
        ctx.arc(baseX + p.dx - p.r * 0.12, baseY + p.dy - p.r * 0.36 + crestMotion, Math.max(0.7, p.r * 0.42), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // Helper: layered sleek cel-shaded farm wing with covert bar & flight feather tips
    const drawFarmWing = (
      pivX: number,
      pivY: number,
      rx: number,
      ry: number,
      detailed: boolean
    ) => {
      ctx.save();
      ctx.translate(pivX, pivY);
      ctx.rotate(wingAngle);

      // Wing drop shade
      ctx.fillStyle = bodyShade;
      ctx.beginPath();
      ctx.ellipse(-rx * 0.26, ry * 0.18, rx, ry, -0.22, 0, Math.PI * 2);
      ctx.fill();

      // Main wing body
      ctx.fillStyle = detailed ? wingBarDark : bodyMid;
      ctx.beginPath();
      ctx.ellipse(-rx * 0.22, 0, rx * 0.92, ry * 0.88, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Upper shoulder covert highlight
      ctx.fillStyle = detailed ? bodyLight : bodyLight;
      ctx.beginPath();
      ctx.ellipse(-rx * 0.08, -ry * 0.25, rx * 0.72, ry * 0.54, -0.18, 0, Math.PI * 2);
      ctx.fill();

      // Classic farm wing bar stripe & notched flight feather tips
      if (detailed) {
        ctx.fillStyle = wingBarHi;
        ctx.beginPath();
        ctx.ellipse(-rx * 0.22, ry * 0.05, rx * 0.65, ry * 0.26, -0.22, 0, Math.PI * 2);
        ctx.fill();

        // Crisp scalloped flight feathers along trailing edge
        ctx.fillStyle = isRooster ? sickleDark : bodyShade;
        for (let f = 0; f < 3; f++) {
          ctx.beginPath();
          ctx.ellipse(-rx * (0.68 + f * 0.16), ry * (0.18 - f * 0.18), rx * 0.34, ry * 0.22, -0.35 + f * 0.12, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };

    // Helper: sweeping curved rooster sickle tail plume
    const drawSickleFeather = (
      sx: number,
      sy: number,
      cpx: number,
      cpy: number,
      ex: number,
      ey: number,
      width: number,
      baseCol: string,
      hiCol: string
    ) => {
      const sway = Math.sin(time * 4.2 + width) * 1.1;
      ctx.strokeStyle = baseCol;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(cpx, cpy + sway, ex, ey + sway);
      ctx.stroke();

      ctx.strokeStyle = hiCol;
      ctx.lineWidth = Math.max(1.0, width * 0.36);
      ctx.beginPath();
      ctx.moveTo(sx - 0.5, sy - width * 0.22);
      ctx.quadraticCurveTo(cpx - 0.5, cpy - width * 0.22 + sway, ex + 0.5, ey - width * 0.18 + sway);
      ctx.stroke();
    };

    // Special skin aura behind the character
    if (pal.auraColor) {
      ctx.save();
      const auraR = halfW + (stageKey === 'adult' ? 12 : 7);
      const auraGrad = ctx.createRadialGradient(0, wb, halfW * 0.35, 0, wb, auraR);
      auraGrad.addColorStop(0, pal.auraColor);
      auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, wb, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ground shadow
    const shadowRx = stageKey === 'baby' ? 10 : (stageKey === 'juvenile' ? 13 : (stageKey === 'teen' ? 16 : 19));
    const shadowRy = stageKey === 'baby' ? 3.2 : (stageKey === 'juvenile' ? 3.8 : (stageKey === 'teen' ? 4.4 : 5));
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, halfH - 0.5, shadowRx, shadowRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // =========================================================================
    // 1. BABY FARM CHICK (Rooster & Hen)
    // =========================================================================
    if (stageKey === 'baby') {
      const footY = isJumping ? halfH - 3.2 : halfH - 1.2;

      // Little upbeat downy tail tuft
      ctx.fillStyle = pal.babyRump;
      ctx.beginPath();
      ctx.moveTo(-halfW + 3, 0 + wb);
      ctx.lineTo(-halfW - 3.8, -3.5 + wb);
      ctx.lineTo(-halfW - 1.8, 3.2 + wb);
      ctx.closePath();
      ctx.fill();

      // Cute golden chick legs & 3-toed feet
      drawFarmLegs(halfH - 5.5 + wb, footY, -3.2, 3.0, 2.0, 4.2, false);

      // Plump shaded golden-yellow chick body
      ctx.fillStyle = bodyShade;
      ctx.beginPath();
      ctx.ellipse(-0.4, 1.8 + wb, halfW - 0.6, halfH - 2.4 + js, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bodyMid;
      ctx.beginPath();
      ctx.ellipse(-0.8, 0.6 + wb, halfW - 1.2, halfH - 3.0 + js, 0, 0, Math.PI * 2);
      ctx.fill();
      // Soft sunlit chest & belly glow
      ctx.fillStyle = bellyTint;
      ctx.beginPath();
      ctx.ellipse(2.6, 2.0 + wb, halfW * 0.52, halfH * 0.52, 0.15, 0, Math.PI * 2);
      ctx.fill();

      // Round chick head
      ctx.fillStyle = bodyMid;
      ctx.beginPath();
      ctx.arc(3.8, -4.0 + wb, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bodyLight;
      ctx.beginPath();
      ctx.arc(3.0, -5.0 + wb, 6.2, 0, Math.PI * 2);
      ctx.fill();

      // Cute fluttering chick wing
      drawFarmWing(-2.4, 1.6 + wb, 6.2, 4.0, false);

      // Top head tuft & budding comb (spunky tuft + tiny red nub for Rooster; sweet downy curl + rosy cheek for Hen!)
      if (isRooster) {
        ctx.fillStyle = pal.babyCrest[0];
        ctx.beginPath();
        ctx.moveTo(1.2, -10.6 + wb + crestMotion);
        ctx.quadraticCurveTo(2.4, -15.2 + wb + crestMotion, 5.2, -11.4 + wb + crestMotion);
        ctx.quadraticCurveTo(6.8, -14.2 + wb + crestMotion, 8.0, -10.2 + wb + crestMotion);
        ctx.closePath();
        ctx.fill();
        drawSerratedComb(5.6, -10.8 + wb, [
          { dx: -1.4, dy: -0.5, r: 1.45 },
          { dx: 1.0, dy: -0.8, r: 1.55 },
        ]);
      } else {
        // Soft round downy curl & delicate rosy blush
        ctx.fillStyle = bodyLight;
        ctx.beginPath();
        ctx.arc(3.0, -11.4 + wb + crestMotion, 2.2, 0, Math.PI * 2);
        ctx.arc(5.4, -10.9 + wb + crestMotion, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(251, 113, 133, 0.42)';
        ctx.beginPath();
        ctx.ellipse(5.4, -1.2 + wb, 2.2, 1.3, 0, 0, Math.PI * 2);
        ctx.fill();
        drawSerratedComb(5.8, -10.4 + wb, [
          { dx: 0, dy: -0.4, r: 1.15 },
        ]);
      }

      // Expressive glossy chick eye & golden beak
      drawFarmEye(6.4, -4.4 + wb, 2.8, 2.6, 1.75);
      drawFarmBeak(10.0, -3.2 + wb, 5.4, 3.0);

      if (sword !== 'none') {
        this.drawSword(ctx, wb, isAttacking, sword, false);
      }

    // =========================================================================
    // 2. JUVENILE FARM COCKEREL / PULLET (Rooster & Hen)
    // =========================================================================
    } else if (stageKey === 'juvenile') {
      const footY = isJumping ? halfH - 3.2 : halfH - 1.2;

      // Growing farm chicken tail fan
      if (isRooster) {
        drawSickleFeather(-11, -1 + wb, -20, -11 + wb, -21, -4 + wb, 3.4, sickleDark, sickleHi);
        drawSickleFeather(-10, 1 + wb, -18, -6 + wb, -19, 1 + wb, 3.0, sickleMid, sickleHi);
      } else {
        ctx.fillStyle = henTailDark;
        ctx.beginPath();
        ctx.moveTo(-10, -2 + wb);
        ctx.lineTo(-19.5, -8.5 + wb);
        ctx.lineTo(-20.5, 0.5 + wb);
        ctx.lineTo(-17.5, 5.0 + wb);
        ctx.lineTo(-9, 4 + wb);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = henTailMid;
        ctx.beginPath();
        ctx.moveTo(-10, -1 + wb);
        ctx.lineTo(-18, -5.5 + wb);
        ctx.lineTo(-18, 2.5 + wb);
        ctx.lineTo(-10, 3 + wb);
        ctx.closePath();
        ctx.fill();
      }

      // Clean golden farm chicken legs
      drawFarmLegs(halfH - 7.5 + wb, footY, -4.2, 4.2, 2.4, 5.2, false);

      // Sleek farm chicken torso (upright tapered chest + soft underside)
      const bodyRx = isRooster ? 13.4 : 14.2;
      const bodyRy = isRooster ? 10.2 : 10.8;
      ctx.fillStyle = bodyShade;
      ctx.beginPath();
      ctx.ellipse(-0.6, 2.6 + wb, bodyRx, bodyRy + js, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bodyMid;
      ctx.beginPath();
      ctx.ellipse(-0.4, 1.2 + wb, bodyRx - 1.0, bodyRy - 1.0 + js, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bodyLight;
      ctx.beginPath();
      ctx.ellipse(2.8, -0.6 + wb, bodyRx * 0.62, bodyRy * 0.62, -0.15, 0, Math.PI * 2);
      ctx.fill();

      // Neck & emerging hackle ruff
      ctx.fillStyle = isRooster ? hackleMid : bodyLight;
      ctx.beginPath();
      ctx.ellipse(6.5, -3.5 + wb, 6.2, 7.2, 0.22, 0, Math.PI * 2);
      ctx.fill();
      // Scalloped hackle tips
      ctx.fillStyle = isRooster ? hackleHi : bodyMid;
      for (let h = 0; h < 3; h++) {
        ctx.beginPath();
        ctx.moveTo(2.5 + h * 3.0, -1.5 + wb);
        ctx.lineTo(4.0 + h * 3.0, 2.8 + wb);
        ctx.lineTo(5.6 + h * 3.0, -1.2 + wb);
        ctx.closePath();
        ctx.fill();
      }

      // Layered farm wing
      drawFarmWing(-3.0, 1.2 + wb, 9.6, 5.5, true);

      // Sleek farm chicken head
      ctx.fillStyle = isRooster ? hackleMid : bodyMid;
      ctx.beginPath();
      ctx.arc(8.2, -8.0 + wb, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isRooster ? hackleHi : bodyLight;
      ctx.beginPath();
      ctx.arc(7.8, -8.8 + wb, 5.6, 0, Math.PI * 2);
      ctx.fill();

      // Cream/white farm cheek earlobe
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(5.8, -6.2 + wb, 1.9, 2.2, -0.1, 0, Math.PI * 2);
      ctx.fill();

      if (!isRooster) {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.36)';
        ctx.beginPath();
        ctx.ellipse(9.6, -4.8 + wb, 2.3, 1.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Classic serrated red farm comb & wattle
      if (isRooster) {
        drawSerratedComb(8.2, -14.2 + wb, [
          { dx: -3.4, dy: 0.6, r: 2.1 },
          { dx: -0.6, dy: -1.1, r: 2.5 },
          { dx: 2.4, dy: -0.5, r: 2.2 },
        ]);
        ctx.fillStyle = wattleColor;
        ctx.beginPath();
        ctx.ellipse(12.2, -3.0 + wb, 1.9, 2.7, 0.14, 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawSerratedComb(8.4, -14.0 + wb, [
          { dx: -1.8, dy: 0.2, r: 1.7 },
          { dx: 0.8, dy: -0.3, r: 1.85 },
          { dx: 3.0, dy: 0.4, r: 1.4 },
        ]);
        ctx.fillStyle = wattleColor;
        ctx.beginPath();
        ctx.ellipse(12.0, -3.4 + wb, 1.3, 1.8, 0.12, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glossy eye & golden farm beak
      drawFarmEye(10.6, -8.6 + wb, 3.1, 2.8, 1.9);
      drawFarmBeak(14.4, -7.2 + wb, 6.6, 3.6);

      if (sword !== 'none') {
        this.drawSword(ctx, wb, isAttacking, sword, false);
      }

    // =========================================================================
    // 3. TEEN FARM ROOSTER & HEN
    // =========================================================================
    } else if (stageKey === 'teen') {
      const footY = isJumping ? halfH - 3.2 : halfH - 1.2;

      // Sweeping iridescent sickle tail for Rooster; full layered fan tail for Hen
      if (isRooster) {
        drawSickleFeather(-13, -3 + wb, -28, -20 + wb, -27, -6 + wb, 4.4, sickleDark, sickleHi);
        drawSickleFeather(-14, -1 + wb, -26, -13 + wb, -29, 0 + wb, 4.0, sickleMid, sickleHi);
        drawSickleFeather(-13, 2 + wb, -23, -4 + wb, -25, 5 + wb, 3.4, sickleDark, sickleMid);
      } else {
        ctx.fillStyle = henTailDark;
        ctx.beginPath();
        ctx.moveTo(-12, -3 + wb);
        ctx.quadraticCurveTo(-22, -13 + wb, -24.5, -8.5 + wb);
        ctx.lineTo(-26, -1.5 + wb);
        ctx.lineTo(-22.5, 5.5 + wb);
        ctx.lineTo(-11, 5 + wb);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = henTailMid;
        ctx.beginPath();
        ctx.moveTo(-12, -2 + wb);
        ctx.lineTo(-22.5, -7.5 + wb);
        ctx.lineTo(-23, 0.5 + wb);
        ctx.lineTo(-20, 4.5 + wb);
        ctx.lineTo(-11, 3.5 + wb);
        ctx.closePath();
        ctx.fill();
      }

      // Golden scaly farm chicken legs (with emerging rooster spur!)
      drawFarmLegs(halfH - 9.0 + wb, footY, -5.0, 5.0, 2.8, 6.0, isRooster);

      // Athletic farm torso
      const bodyRx = isRooster ? 16.0 : 17.2;
      const bodyRy = isRooster ? 11.8 : 12.6;
      ctx.fillStyle = bodyShade;
      ctx.beginPath();
      ctx.ellipse(-0.8, 3.2 + wb, bodyRx, bodyRy + js, -0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bodyMid;
      ctx.beginPath();
      ctx.ellipse(-0.5, 1.5 + wb, bodyRx - 1.2, bodyRy - 1.2 + js, -0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bodyLight;
      ctx.beginPath();
      ctx.ellipse(3.8, -0.8 + wb, bodyRx * 0.6, bodyRy * 0.58, -0.16, 0, Math.PI * 2);
      ctx.fill();

      // Flowing feathered neck hackles (proud cape for Rooster, soft scalloped collar for Hen)
      ctx.fillStyle = isRooster ? hackleDark : bodyMid;
      ctx.beginPath();
      ctx.ellipse(7.8, -4.5 + wb, 7.6, 8.8, 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isRooster ? hackleMid : bodyLight;
      ctx.beginPath();
      ctx.ellipse(8.2, -5.5 + wb, 6.8, 7.8, 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isRooster ? hackleHi : bellyTint;
      for (let h = 0; h < 4; h++) {
        const hx = 2.4 + h * 3.2;
        ctx.beginPath();
        ctx.moveTo(hx, -2.0 + wb);
        ctx.lineTo(hx + 1.5, 3.4 + wb + (h % 2));
        ctx.lineTo(hx + 3.2, -1.6 + wb);
        ctx.closePath();
        ctx.fill();
      }

      // Detailed cel-shaded farm wing
      drawFarmWing(-3.8, 0.8 + wb, 12.2, 6.8, true);

      // Expressive farm chicken head
      ctx.fillStyle = isRooster ? hackleMid : bodyMid;
      ctx.beginPath();
      ctx.arc(9.8, -10.2 + wb, 8.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isRooster ? hackleHi : bodyLight;
      ctx.beginPath();
      ctx.arc(9.2, -11.2 + wb, 6.6, 0, Math.PI * 2);
      ctx.fill();

      // Subtle farm earlobe patch
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(6.8, -8.2 + wb, 2.3, 2.7, -0.1, 0, Math.PI * 2);
      ctx.fill();

      if (!isRooster) {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.34)';
        ctx.beginPath();
        ctx.ellipse(11.4, -6.2 + wb, 2.8, 1.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Tall 4-peak serrated scarlet comb for Rooster; neat 3-scallop coral comb for Hen
      if (isRooster) {
        drawSerratedComb(9.8, -17.6 + wb, [
          { dx: -5.2, dy: 1.4, r: 2.5 },
          { dx: -1.8, dy: -1.2, r: 3.1 },
          { dx: 1.8, dy: -1.6, r: 3.2 },
          { dx: 5.0, dy: 0.4, r: 2.5 },
        ]);
        ctx.fillStyle = combDark;
        ctx.beginPath();
        ctx.ellipse(14.5, -3.2 + wb, 2.4, 3.8, 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = wattleColor;
        ctx.beginPath();
        ctx.ellipse(14.2, -3.5 + wb, 2.0, 3.3, 0.16, 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawSerratedComb(10.0, -17.2 + wb, [
          { dx: -2.4, dy: 0.4, r: 2.1 },
          { dx: 0.6, dy: -0.6, r: 2.3 },
          { dx: 3.4, dy: 0.4, r: 1.9 },
        ]);
        ctx.fillStyle = wattleColor;
        ctx.beginPath();
        ctx.ellipse(14.0, -4.0 + wb, 1.7, 2.3, 0.15, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sparkling eye & sharp golden beak
      drawFarmEye(12.6, -10.8 + wb, 3.5, 3.1, 2.15);
      drawFarmBeak(17.0, -9.0 + wb, 7.8, 4.2);

      if (sword !== 'none') {
        this.drawSword(ctx, wb, isAttacking, sword, false);
      }

    // =========================================================================
    // 4. ADULT FARM ROOSTER & REGAL FARM HEN (Heroic Normal Farm Chicken!)
    // =========================================================================
    } else {
      const footY = isJumping ? halfH - 3.2 : halfH - 1.2;

      // Iconic arched iridescent rooster sickle tail / plush tiered farm hen tail
      if (isRooster) {
        drawSickleFeather(-15, -5 + wb, -34, -27 + wb, -31, -8 + wb, 5.4, sickleDark, sickleHi);
        drawSickleFeather(-16, -2 + wb, -33, -18 + wb, -35, -1 + wb, 4.8, sickleMid, sickleHi);
        drawSickleFeather(-15, 1 + wb, -29, -8 + wb, -32, 6 + wb, 4.2, sickleDark, sickleMid);
        drawSickleFeather(-14, 4 + wb, -25, -1 + wb, -27, 9 + wb, 3.4, bodyShade, bodyLight);
      } else {
        // Layered rounded farm hen fan tail
        ctx.fillStyle = henTailDark;
        ctx.beginPath();
        ctx.moveTo(-14, -4 + wb);
        ctx.quadraticCurveTo(-26, -16 + wb, -29.5, -10 + wb);
        ctx.lineTo(-31, -1.5 + wb);
        ctx.lineTo(-27, 6.8 + wb);
        ctx.lineTo(-13, 6 + wb);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = henTailMid;
        ctx.beginPath();
        ctx.moveTo(-14, -2.5 + wb);
        ctx.lineTo(-27, -9 + wb);
        ctx.lineTo(-27.8, 0.5 + wb);
        ctx.lineTo(-24, 5.5 + wb);
        ctx.lineTo(-13, 4.5 + wb);
        ctx.closePath();
        ctx.fill();
        // Tail highlight feather ribs
        ctx.strokeStyle = bodyLight;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-15, -1 + wb);
        ctx.lineTo(-25.5, -6.5 + wb);
        ctx.moveTo(-15, 1 + wb);
        ctx.lineTo(-26, -0.5 + wb);
        ctx.stroke();
      }

      // Strong golden scaly farm legs + 3-toed claws (+ fighting spur for Rooster!)
      drawFarmLegs(halfH - 10.5 + wb, footY, -5.5, 5.8, 3.2, 6.8, isRooster);

      // Proud sculpted farm chicken body
      const bodyRx = isRooster ? 18.8 : 20.2;
      const bodyRy = isRooster ? 13.8 : 14.8;
      ctx.fillStyle = bodyShade;
      ctx.beginPath();
      ctx.ellipse(-1.0, 3.6 + wb, bodyRx, bodyRy + js, -0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bodyMid;
      ctx.beginPath();
      ctx.ellipse(-0.6, 1.8 + wb, bodyRx - 1.4, bodyRy - 1.4 + js, -0.12, 0, Math.PI * 2);
      ctx.fill();
      // Broad heroic breast highlight
      ctx.fillStyle = bodyLight;
      ctx.beginPath();
      ctx.ellipse(4.8, -0.8 + wb, bodyRx * 0.58, bodyRy * 0.58, -0.18, 0, Math.PI * 2);
      ctx.fill();

      // Rich cascading farm neck hackles
      ctx.fillStyle = isRooster ? hackleDark : bodyMid;
      ctx.beginPath();
      ctx.ellipse(9.2, -5.5 + wb, 8.8, 10.4, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isRooster ? hackleMid : bodyLight;
      ctx.beginPath();
      ctx.ellipse(9.6, -6.6 + wb, 7.8, 9.2, 0.25, 0, Math.PI * 2);
      ctx.fill();
      // Layered pointed hackle feather tips draping over chest
      ctx.fillStyle = isRooster ? hackleHi : bellyTint;
      for (let h = 0; h < 5; h++) {
        const hx = 2.2 + h * 3.1;
        ctx.beginPath();
        ctx.moveTo(hx, -2.5 + wb);
        ctx.lineTo(hx + 1.5, 4.4 + wb + (h % 2) * 1.4);
        ctx.lineTo(hx + 3.2, -2.0 + wb);
        ctx.closePath();
        ctx.fill();
      }

      // Detailed cel-shaded farm wing with wing-bar & flight feathers
      drawFarmWing(-4.2, 0.6 + wb, 14.4, 8.0, true);

      // Proud farm chicken head
      ctx.fillStyle = isRooster ? hackleMid : bodyMid;
      ctx.beginPath();
      ctx.arc(11.4, -12.0 + wb, 9.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isRooster ? hackleHi : bodyLight;
      ctx.beginPath();
      ctx.arc(10.8, -13.0 + wb, 7.6, 0, Math.PI * 2);
      ctx.fill();

      // Cream/white classic farm cheek earlobe
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(7.8, -9.6 + wb, 2.7, 3.2, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(7.3, -10.5 + wb, 1.0, 0, Math.PI * 2);
      ctx.fill();

      if (!isRooster) {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.34)';
        ctx.beginPath();
        ctx.ellipse(13.2, -7.2 + wb, 3.2, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Grand 5-peak serrated scarlet Rooster comb + twin wattles / Regal 3-scallop Hen comb + petite wattle
      if (isRooster) {
        drawSerratedComb(11.2, -20.6 + wb, [
          { dx: -6.8, dy: 2.0, r: 2.7 },
          { dx: -3.2, dy: -1.0, r: 3.4 },
          { dx: 0.6, dy: -2.2, r: 3.8 },
          { dx: 4.4, dy: -1.0, r: 3.3 },
          { dx: 7.4, dy: 1.4, r: 2.5 },
        ]);
        // Twin glossy red wattles beneath chin
        ctx.fillStyle = combDark;
        ctx.beginPath();
        ctx.ellipse(16.6, -3.2 + wb, 2.8, 4.6, 0.16, 0, Math.PI * 2);
        ctx.ellipse(18.6, -2.5 + wb, 2.2, 3.6, 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = wattleColor;
        ctx.beginPath();
        ctx.ellipse(16.3, -3.6 + wb, 2.2, 3.9, 0.16, 0, Math.PI * 2);
        ctx.ellipse(18.3, -2.8 + wb, 1.8, 3.0, 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = combHi;
        ctx.beginPath();
        ctx.arc(15.8, -5.0 + wb, 0.95, 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawSerratedComb(11.6, -20.0 + wb, [
          { dx: -3.0, dy: 0.6, r: 2.4 },
          { dx: 0.4, dy: -0.8, r: 2.7 },
          { dx: 3.8, dy: 0.5, r: 2.2 },
        ]);
        // Petite graceful hen wattle
        ctx.fillStyle = wattleColor;
        ctx.beginPath();
        ctx.ellipse(16.4, -4.4 + wb, 2.0, 2.8, 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = combHi;
        ctx.beginPath();
        ctx.arc(16.0, -5.4 + wb, 0.75, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sparkling expressive farm eye & curved golden beak
      drawFarmEye(14.4, -12.6 + wb, 3.9, 3.5, 2.35);
      drawFarmBeak(19.2, -10.6 + wb, 9.0, 4.8);

      // Mighty Iron Sword if equipped
      if (sword !== 'none') {
        this.drawSword(ctx, wb, isAttacking, sword, true);
      }
    }


    // Handcrafted 8-bit Pixel Skin Detail Overlay (gives every character & skin crisp living pixel craft!)
    this.drawSkinPixelDetails(ctx, opts.skin || 'classic', stage, walkBounce, halfW, halfH, time, pal);

    // Dynamic 8-bit PECK (Baby/Juvenile) & BITE (Teen/Adult) Attack Effect when attacking without a sword!
    if (isAttacking && sword === 'none') {
      const isBiteStage = stage === 'teen' || stage === 'adult';
      const bx = halfW + (isBiteStage ? 7 : 5);
      const by = -2 + walkBounce;
      if (isBiteStage) {
        // Fierce 8-bit BITE chomp jaw-snap lines & crimson-gold impact sparks
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(bx - 1, by - 9, 10, 4);
        ctx.fillRect(bx - 1, by + 5, 10, 4);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(bx, by - 8, 8, 2);
        ctx.fillRect(bx, by + 6, 8, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx + 2, by - 6, 2, 3);
        ctx.fillRect(bx + 6, by - 6, 2, 3);
        ctx.fillRect(bx + 2, by + 3, 2, 3);
        ctx.fillRect(bx + 6, by + 3, 2, 3);
        // Crimson bite energy snap burst
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(bx + 9, by - 5, 3, 3);
        ctx.fillRect(bx + 11, by - 1, 4, 2);
        ctx.fillRect(bx + 9, by + 3, 3, 3);
      } else {
        // Crisp 8-bit PECK golden impact star & kinetic speed lines
        ctx.fillStyle = '#facc15';
        ctx.fillRect(bx + 2, by - 4, 3, 2);
        ctx.fillRect(bx + 4, by - 1, 5, 2);
        ctx.fillRect(bx + 2, by + 2, 3, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx + 3, by - 1, 3, 2);
      }
    }

    // Draw dedicated Comb Armor equipment directly on the chicken's comb
    if (opts.combArmor && opts.combArmor !== 'none') {
      this.drawCombArmor(ctx, gender, stage, opts.combArmor, walkBounce, halfW, halfH, time);
    }

    // Draw Shield when blocking (classic forged iron shield, no fire-resist aura)
    if (opts.isBlocking) {
      this.drawShield(ctx, walkBounce, 'iron', halfW, false);
    }

    // Draw Royal Champion Crown
    if (opts.hasCrown) {
      this.drawCrown(ctx, walkBounce, halfH, stage);
    }

    ctx.restore();
  }

  /**
   * Handcrafted 8-bit pixel plumage textures, feather dithering, and animated skin accents
   * so every chicken stage and all 26 skins look alive like a classic pixel-art platformer.
   */
  private drawSkinPixelDetails(
    ctx: CanvasRenderingContext2D,
    skin: string,
    stage: GrowthStage,
    walkBounce: number,
    halfW: number,
    halfH: number,
    time: number,
    pal: ReturnType<typeof getSkinPalette>
  ) {
    const isBaby = stage === 'baby' || stage === 'egg';
    const px = isBaby ? 1.5 : 2;
    const wb = Math.round(walkBounce);

    // Universal crisp 8-bit feather dither highlights on upper back & wing crest
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.fillRect(Math.round(-halfW * 0.35), Math.round(-halfH * 0.45 + wb), px * 2, px);
    ctx.fillRect(Math.round(-halfW * 0.12), Math.round(-halfH * 0.62 + wb), px, px);

    // Crisp dark feather-layer step ticks on lower torso for authentic 8-bit depth
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.fillRect(Math.round(-halfW * 0.45), Math.round(halfH * 0.32 + wb), px * 2, px);
    ctx.fillRect(Math.round(halfW * 0.05), Math.round(halfH * 0.42 + wb), px * 2, px);

    if (skin === 'speckled_brown' || skin === 'buff_orpington' || skin === 'autumn_amber') {
      // Rustic chalk/ochre pixel speckles across plumage
      ctx.fillStyle = skin === 'speckled_brown' ? '#fef3c7' : '#fde68a';
      ctx.fillRect(Math.round(-halfW * 0.35), Math.round(wb - 1), px, px);
      ctx.fillRect(Math.round(-halfW * 0.05), Math.round(wb + 3), px, px);
      ctx.fillRect(Math.round(halfW * 0.18), Math.round(wb - 3), px, px);
    } else if (skin === 'silver_laced' || skin === 'slate_blue' || skin === 'copper_black') {
      // Crisp pixel feather-lacing chevrons
      ctx.fillStyle = skin === 'copper_black' ? '#f97316' : '#0f172a';
      ctx.fillRect(Math.round(-halfW * 0.42), Math.round(wb + 1), px, px);
      ctx.fillRect(Math.round(-halfW * 0.2), Math.round(wb + 3), px, px);
      ctx.fillRect(Math.round(halfW * 0.02), Math.round(wb + 1), px, px);
    } else if (skin === 'snow' || skin === 'glacier_frost') {
      // Twinkling 8-bit frost crystal glints
      const twinkle = Math.floor(time * 5) % 2 === 0;
      ctx.fillStyle = twinkle ? '#ffffff' : '#bae6fd';
      ctx.fillRect(Math.round(-halfW * 0.3), Math.round(-halfH * 0.25 + wb), px, px);
      ctx.fillRect(Math.round(halfW * 0.15), Math.round(halfH * 0.15 + wb), px, px);
      if (twinkle) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(Math.round(-halfW * 0.5), Math.round(-halfH * 0.55 + wb), px, px);
      }
    } else if (skin === 'phoenix' || skin === 'volcanic_magma' || skin === 'solar_flare') {
      // Animated rising 8-bit ember & molten crack pixels
      const pulse = Math.floor(time * 7) % 3;
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(Math.round(-halfW * 0.38), Math.round(wb + 1 - pulse), px, px);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(Math.round(-halfW * 0.1), Math.round(-halfH * 0.35 + wb - ((pulse + 1) % 3)), px, px);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(Math.round(halfW * 0.12), Math.round(halfH * 0.2 + wb), px, px);
    } else if (skin === 'cosmic_nebula' || skin === 'midnight' || skin === 'amethyst_twilight') {
      // Twinkling pixel starlight flecks inside dark plumage
      const starBeat = Math.floor(time * 4) % 2;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(-halfW * 0.32), Math.round(-halfH * 0.18 + wb), px, px);
      ctx.fillStyle = starBeat === 0 ? '#38bdf8' : '#e879f9';
      ctx.fillRect(Math.round(halfW * 0.08), Math.round(halfH * 0.12 + wb), px, px);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(Math.round(-halfW * 0.14), Math.round(halfH * 0.28 + wb), px, px);
    } else if (skin === 'cyber_neon') {
      // 8-bit cybernetic visor scanline & glowing circuit pixels
      const scan = Math.floor(time * 8) % 2;
      ctx.fillStyle = scan === 0 ? '#22d3ee' : '#f472b6';
      ctx.fillRect(Math.round(-halfW * 0.4), Math.round(wb), px * 3, px * 0.8);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(Math.round(-halfW * 0.1), Math.round(wb + 3), px, px);
    } else if (skin === 'golden_emperor' || skin === 'sapphire' || skin === 'emerald' || skin === 'rose_quartz') {
      // Regal gem sparkle glint cycling across plumage
      const glintX = Math.round(((Math.floor(time * 3) % 3) - 1) * halfW * 0.25);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(glintX, Math.round(-halfH * 0.2 + wb), px, px);
      ctx.fillStyle = pal.comb[2] || '#fef08a';
      ctx.fillRect(Math.round(-glintX * 0.6), Math.round(halfH * 0.2 + wb), px, px);
    } else if (skin === 'prismatic_rainbow') {
      // Shifting 8-bit rainbow prism pixels
      const hue = (Math.floor(time * 120)) % 360;
      ctx.fillStyle = `hsl(${hue}, 95%, 68%)`;
      ctx.fillRect(Math.round(-halfW * 0.35), Math.round(wb - 1), px, px);
      ctx.fillStyle = `hsl(${(hue + 120) % 360}, 95%, 68%)`;
      ctx.fillRect(Math.round(0), Math.round(wb + 2), px, px);
      ctx.fillStyle = `hsl(${(hue + 240) % 360}, 95%, 68%)`;
      ctx.fillRect(Math.round(halfW * 0.2), Math.round(wb - 2), px, px);
    } else if (skin === 'dragon_scale') {
      // Armored pixel scale notches
      ctx.fillStyle = '#10b981';
      ctx.fillRect(Math.round(-halfW * 0.36), Math.round(wb), px, px);
      ctx.fillRect(Math.round(-halfW * 0.12), Math.round(wb + 3), px, px);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(Math.round(halfW * 0.1), Math.round(wb - 1), px, px);
    } else if (skin === 'shadow_ninja') {
      // Crimson shinobi headband knot pixels at back of head
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(Math.round(-halfW * 0.55), Math.round(-halfH * 0.5 + wb), px * 2, px);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(Math.round(-halfW * 0.72), Math.round(-halfH * 0.42 + wb), px * 1.5, px);
    }
  }

  /**
   * Secret Thanksgiving Roasted / Crispy Fried Chicken Model:
   * Authentic oven-roasted golden-brown feast with rosemary herb seasoning,
   * completely headless (carved roasted neck fold with fresh rosemary sprig),
   * and pure ivory drumstick bone legs ending in double-knuckle cartilage condyles!
   * Dynamically alters body shape, size, glaze, and paper frill accents
   * across Baby Chick, Juvenile, Teen, and Adult stages, with distinct Rooster & Hen nuances.
   */
  private renderThanksgivingRoastModel(
    ctx: CanvasRenderingContext2D,
    gender: ChickenGender,
    stage: GrowthStage,
    halfW: number,
    halfH: number,
    armor: ArmorType,
    sword: SwordType,
    anim: {
      time: number;
      walkBounce: number;
      footCycle: number;
      jumpStretch: number;
      isJumping: boolean;
      isFalling: boolean;
      isMoving: boolean;
      isAttacking: boolean;
      isBlocking: boolean;
      hasCrown: boolean;
      fireResistActive?: boolean;
    }
  ) {
    const isRooster = gender !== 'hen';
    const { time, walkBounce, footCycle, jumpStretch, isJumping, isMoving, isAttacking } = anim;

    // Stage-specific size scale & proportions
    const isBaby = stage === 'baby' || stage === 'egg';
    const isJuvenile = stage === 'juvenile';
    const isTeen = stage === 'teen';
    const isAdult = stage === 'adult';

    // Scale dimensions based on growth stage
    const bodyW = isBaby ? halfW * 0.95 : (isJuvenile ? halfW * 1.05 : (isTeen ? halfW * 1.15 : halfW * 1.3));
    const bodyH = isBaby ? halfH * 0.85 : (isJuvenile ? halfH * 0.95 : (isTeen ? halfH * 1.1 : halfH * 1.25));
    const boneWidth = isBaby ? 2.5 : (isJuvenile ? 3.5 : (isTeen ? 4.2 : 5));
    const knuckleRadius = isBaby ? 2.2 : (isJuvenile ? 3.0 : (isTeen ? 3.8 : 4.8));

    // 1. Soft Warm Sizzling Ground Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, halfH - 1, bodyW * 0.85, isAdult ? 5.5 : 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Glistening Roasted Feast Aura & Rising Steam Trails (Looks mouth-watering & hot from the oven!)
    const steamCount = isBaby ? 2 : (isAdult ? 5 : 3);
    for (let s = 0; s < steamCount; s++) {
      const sPhase = (time * 2 + s * 1.3) % 3;
      const sAlpha = Math.max(0, 0.45 * (1 - sPhase / 3));
      const sX = -bodyW * 0.4 + (s * bodyW * 0.8) / (steamCount - 1 || 1) + Math.sin(time * 3 + s) * 4;
      const sY = -bodyH * 0.6 - sPhase * 12 + walkBounce;
      ctx.fillStyle = `rgba(254, 240, 138, ${sAlpha})`;
      ctx.beginPath();
      ctx.arc(sX, sY, 3 + sPhase * 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. PLUMP ROASTED CHICKEN / TURKEY BODY (COMPLETELY HEADLESS!)
    // Roast color gradient:
    // Rooster: Fiery roasted paprika, dark bronzed molasses, golden crispy crust
    // Hen: Sweet honey-butter basting glaze, rich golden-amber, delicate caramelized edges
    ctx.fillStyle = isRooster ? '#d97706' : '#f59e0b';
    ctx.beginPath();
    if (isBaby) {
      // Cute bite-sized golden-crispy tender / nugget
      ctx.ellipse(0, walkBounce, bodyW, bodyH + jumpStretch, 0, 0, Math.PI * 2);
    } else {
      // Authentic sculpted Thanksgiving roasted turkey shape
      ctx.moveTo(-bodyW * 0.75, bodyH * 0.2 + walkBounce);
      // Back roasted rump/tail cavity
      ctx.quadraticCurveTo(-bodyW * 0.9, -bodyH * 0.3 + walkBounce, -bodyW * 0.4, -bodyH * 0.7 + walkBounce);
      // Top roasted breast curve leading to headless neck fold
      ctx.quadraticCurveTo(0, -bodyH * 0.95 + walkBounce, bodyW * 0.5, -bodyH * 0.6 + walkBounce);
      // Headless roasted neck fold / carved opening
      ctx.quadraticCurveTo(bodyW * 0.85, -bodyH * 0.3 + walkBounce, bodyW * 0.8, 0 + walkBounce);
      // Plump front breast & belly
      ctx.quadraticCurveTo(bodyW * 0.75, bodyH * 0.6 + walkBounce, bodyW * 0.2, bodyH * 0.75 + walkBounce);
      ctx.quadraticCurveTo(-bodyW * 0.4, bodyH * 0.7 + walkBounce, -bodyW * 0.75, bodyH * 0.2 + walkBounce);
    }
    ctx.closePath();
    ctx.fill();

    // 4. ROAST TEXTURE: Crispy skin cracks, basting glaze shine & herb seasoning rub
    // A. Crispy Basting Glaze Sheen
    ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-bodyW * 0.15, -bodyH * 0.35 + walkBounce, bodyW * 0.45, bodyH * 0.25, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // B. Seasoning Specks (Cracked Black Pepper, Paprika & Thyme/Rosemary Flecks)
    const speckCoords = isBaby 
      ? [[-3, -2], [2, 1], [-1, 4], [4, -3]]
      : [[-8, -6], [-4, -10], [3, -8], [7, -3], [-5, 2], [2, 6], [-9, 3], [8, 4], [0, 0]];
    
    speckCoords.forEach(([sx, sy], idx) => {
      ctx.fillStyle = idx % 3 === 0 ? '#1c1917' : (idx % 3 === 1 ? '#15803d' : (isRooster ? '#dc2626' : '#b45309'));
      ctx.fillRect(sx, sy + walkBounce, idx % 2 === 0 ? 1.8 : 1.2, idx % 2 === 0 ? 1.8 : 1.2);
    });

    // 5. HEADLESS NECK FOLD & ROSEMARY SPRIG GARNISH
    // Instead of a head, eyes, beak, comb, or wattles: a clean, golden-roasted cavity fold!
    const neckX = bodyW * 0.55;
    const neckY = -bodyH * 0.45 + walkBounce;
    
    // Roasted neck fold shadow & rim
    ctx.fillStyle = isRooster ? '#78350f' : '#92400e';
    ctx.beginPath();
    ctx.ellipse(neckX, neckY, isBaby ? 3.5 : 5.5, isBaby ? 4.5 : 7, 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isRooster ? '#b45309' : '#d97706';
    ctx.beginPath();
    ctx.ellipse(neckX - 1, neckY, isBaby ? 2.5 : 4, isBaby ? 3.5 : 5.5, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Festive fresh aromatic rosemary herb sprig tucked in the neck cavity!
    ctx.save();
    ctx.translate(neckX + 1, neckY - 2);
    ctx.rotate(0.25 + Math.sin(time * 4) * 0.08);
    // Main stem
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(4, -8);
    ctx.stroke();
    // Rosemary needles
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(1, -3, 3.5, 1.2);
    ctx.fillRect(0, -5, -3.5, 1.2);
    ctx.fillRect(2, -7, 3, 1.2);
    ctx.fillRect(3, -9, 2, 2);
    ctx.restore();

    // 6. ROASTED WING DRUMETTES (Folded or swinging when attacking)
    let wingRot = 0.15;
    if (isAttacking) wingRot = -1.1 + Math.sin(time * 24) * 0.3;
    else if (isJumping) wingRot = -0.55;
    else if (isMoving) wingRot = 0.15 + Math.sin(time * 16) * 0.25;

    ctx.save();
    ctx.translate(-bodyW * 0.1, 1 + walkBounce);
    ctx.rotate(wingRot);

    // Roasted wing drumette (flat crisp 8-bit shade, zero gradient alloc)
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.ellipse(0, 0, isBaby ? 5.5 : (isAdult ? 11 : 8), isBaby ? 4 : (isAdult ? 7 : 5.5), -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Wing bone tip or crisp golden point
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(isBaby ? 2 : 4, -2, 2, 2);

    // If attacking, sizzling golden whoosh arc!
    if (isAttacking) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, isAdult ? 18 : 13, -0.6, 0.8);
      ctx.stroke();
    }
    ctx.restore();

    // 7. DRUMSTICK BONE LEGS WITH DETAILED DUAL-KNUCKLE CARTILAGE ENDS
    // "our legs are bones just like the end of a drumstick with details and color"
    const legBaseY = bodyH * 0.45 + walkBounce;
    const footY = isJumping ? halfH - 4 : halfH - 1.5;

    // Helper to draw a single drumstick bone leg
    const drawDrumstickBoneLeg = (
      hipX: number,
      cycleOffset: number,
      isBackLeg: boolean
    ) => {
      const legX = hipX + (isMoving ? cycleOffset : 0);
      const legTopY = legBaseY - 1;
      const legBottomY = footY;

      // A. Plump roasted golden thigh bulge / meat socket where the meat ends
      ctx.fillStyle = isRooster ? '#92400e' : '#b45309';
      ctx.beginPath();
      ctx.ellipse(legX, legTopY, boneWidth * 1.4, boneWidth * 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isRooster ? '#d97706' : '#f59e0b';
      ctx.beginPath();
      ctx.ellipse(legX, legTopY - 1, boneWidth * 1.1, boneWidth * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // B. Decorative White Paper Chef Frill (Papillote) on Hen, or roasted skin ring on Rooster!
      if (!isRooster || isBaby) {
        // Pretty pleated white chef frill on drumstick
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(legX - boneWidth * 1.1, legTopY + 1, boneWidth * 2.2, 2.5);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(legX - boneWidth * 0.8, legTopY + 2.5, boneWidth * 1.6, 1);
      } else {
        // Roasted brown skin cuff
        ctx.fillStyle = '#78350f';
        ctx.fillRect(legX - boneWidth * 0.9, legTopY + 1, boneWidth * 1.8, 2);
      }

      // C. Pure Ivory/White Bone Shaft (Cartilaginous smooth cylinder)
      const shaftTop = legTopY + 3;
      const shaftBottom = legBottomY - knuckleRadius * 0.6;
      const shaftHeight = Math.max(4, shaftBottom - shaftTop);

      // Bone back shadow side
      ctx.fillStyle = isBackLeg ? '#cbd5e1' : '#e2e8f0';
      ctx.fillRect(legX - boneWidth / 2, shaftTop, boneWidth, shaftHeight);

      // Bone lit highlight side
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(legX - boneWidth / 2 + 1, shaftTop, boneWidth - 1.5, shaftHeight);

      // Specular bright bone shine
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(legX - 0.5, shaftTop + 1, 1, Math.max(2, shaftHeight - 2));

      // D. THE ICONIC DOUBLE-LOBED DRUMSTICK BONE KNUCKLE (Cartilage Condyles!)
      // Two distinct rounded condyle lobes forming the classic drumstick end!
      const kY = legBottomY;
      const kSpread = knuckleRadius * 0.75;

      // Outer bone knuckle lobe (left condyle)
      ctx.fillStyle = isBackLeg ? '#cbd5e1' : '#f1f5f9';
      ctx.beginPath();
      ctx.arc(legX - kSpread, kY, knuckleRadius, 0, Math.PI * 2);
      ctx.fill();

      // Inner bone knuckle lobe (right condyle)
      ctx.beginPath();
      ctx.arc(legX + kSpread, kY, knuckleRadius, 0, Math.PI * 2);
      ctx.fill();

      // High-definition bone highlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(legX - kSpread, kY - 0.8, knuckleRadius * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(legX + kSpread, kY - 0.8, knuckleRadius * 0.65, 0, Math.PI * 2);
      ctx.fill();

      // Joint marrow indent / cartilage cleft between the two lobes
      ctx.fillStyle = isBackLeg ? '#94a3b8' : '#cbd5e1';
      ctx.beginPath();
      ctx.arc(legX, kY + knuckleRadius * 0.3, knuckleRadius * 0.5, 0, Math.PI * 2);
      ctx.fill();
    };

    // Draw Back Leg first (renders behind body)
    drawDrumstickBoneLeg(-bodyW * 0.25, footCycle, true);

    // Draw Front Leg second (renders in front of body)
    drawDrumstickBoneLeg(bodyW * 0.2, -footCycle, false);

    // 8. EQUIPPED ARMOR ON THANKSGIVING ROAST
    if (armor !== 'none') {
      const isNetherite = armor === 'netherite';
      const isCoral = armor === 'coral';
      const isDiamond = armor === 'diamond';
      const isGold = armor === 'gold';
      const armPal = isNetherite ? {
        base: '#292524', bright: '#57534e', shine: '#c084fc', dark: '#0c0a09', trim: '#f59e0b'
      } : isCoral ? {
        base: '#f43f5e', bright: '#fb7185', shine: '#fef08a', dark: '#4c0519', trim: '#2dd4bf'
      } : isDiamond ? {
        base: '#0284c7', bright: '#38bdf8', shine: '#e0f2fe', dark: '#082f49', trim: '#bae6fd'
      } : isGold ? {
        base: '#ca8a04', bright: '#facc15', shine: '#fef08a', dark: '#451a03', trim: '#fde047'
      } : {
        base: '#475569', bright: '#94a3b8', shine: '#cbd5e1', dark: '#0f172a', trim: '#f8fafc'
      };

      if (isBaby) {
        // Baby Fried Chicken Nugget / Tender Armor - Custom Fitted to Baby Size!
        const bW = bodyW * 0.85;
        const bH = bodyH * 0.7;
        const bY = -bH * 0.25 + walkBounce;
        
        // Mini golden basting breastplate
        ctx.fillStyle = armPal.dark;
        ctx.fillRect(-bW * 0.45, bY - 1, bW * 0.9, bH + 2);
        ctx.fillStyle = armPal.base;
        ctx.fillRect(-bW * 0.4, bY, bW * 0.8, bH);
        ctx.fillStyle = armPal.bright;
        ctx.fillRect(-bW * 0.35, bY + 1, bW * 0.7, 2);
        
        // Mini basting pin & herb gem
        ctx.fillStyle = armPal.shine;
        ctx.fillRect(-1.5, bY + bH * 0.3, 3, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-0.5, bY + bH * 0.3 + 0.5, 1, 1);

        // Mini basting skewers
        ctx.fillStyle = armPal.trim;
        ctx.fillRect(-bW * 0.3, bY - 2, 1.5, 2);
        ctx.fillRect(bW * 0.3 - 1.5, bY - 2, 1.5, 2);
      } else {
        // Full Size Roasted Feather Armor Rack & Basting Plates
        const bW = bodyW * 0.75;
        const bH = bodyH * 0.6;
        const bY = -bodyH * 0.25 + walkBounce;

        ctx.fillStyle = armPal.dark;
        ctx.fillRect(-bW * 0.5, bY - 1, bW, bH + 2);
        ctx.fillStyle = armPal.base;
        ctx.fillRect(-bW * 0.45, bY, bW * 0.9, bH);
        ctx.fillStyle = armPal.bright;
        ctx.fillRect(-bW * 0.35, bY + 1.5, bW * 0.7, 2.5);
        ctx.fillStyle = armPal.shine;
        ctx.fillRect(-bW * 0.2, bY + 4, bW * 0.4, 2);

        // Overlapping basting feather plates
        for (let fp = 0; fp < 3; fp++) {
          const fx = -bW * 0.3 + fp * (bW * 0.3);
          ctx.fillStyle = armPal.dark;
          ctx.fillRect(fx - 1, bY + bH - 3, 5, 4);
          ctx.fillStyle = armPal.bright;
          ctx.fillRect(fx, bY + bH - 2, 3, 3);
        }

        // Center jewel basting crest
        ctx.fillStyle = armPal.shine;
        ctx.fillRect(-2.5, bY + bH * 0.35, 5, 5);
        ctx.fillStyle = isDiamond ? '#ffffff' : (isGold ? '#ef4444' : '#38bdf8');
        ctx.fillRect(-1.5, bY + bH * 0.35 + 1, 3, 3);
      }
    }

    // 9. EQUIPPED SWORD
    if (sword !== 'none') {
      this.drawSword(ctx, walkBounce, isAttacking, sword, isAdult);
    }

    // 10. BLOCKING SHIELD
    if (anim.isBlocking) {
      const shieldType = armor === 'diamond' ? 'diamond' : (armor === 'gold' ? 'gold' : 'iron');
      this.drawShield(ctx, walkBounce, shieldType, bodyW, anim.fireResistActive);
    }

    // 11. ROYAL BANQUET CROWN
    if (anim.hasCrown) {
      this.drawCrown(ctx, walkBounce, bodyH, stage);
    }
  }

  private drawSword(
    ctx: CanvasRenderingContext2D,
    walkBounce: number,
    isAttacking: boolean,
    type: 'iron' | 'gold' | 'diamond' | 'coral' | 'netherite',
    isLarge = false
  ) {
    const isNetherite = type === 'netherite';
    const isCoral = type === 'coral';
    const isDiamond = type === 'diamond';
    const isGold = type === 'gold';
    const bladeLen = isLarge ? (isNetherite ? 30 : isCoral ? 29 : 28) : (isNetherite ? 22 : isCoral ? 21 : 20);
    const bladeW = isLarge ? (isNetherite ? 5.5 : isCoral ? 5.2 : 5) : (isNetherite ? 4 : isCoral ? 3.8 : 3.5);

    ctx.save();

    if (isAttacking) {
      ctx.translate(14, 2 + walkBounce);
      ctx.rotate(0.35);

      // 1. Smooth Aerodynamic Wind Animation
      ctx.save();
      const windR = bladeLen + (isLarge ? 8 : 6);

      // Primary translucent soft wind gust ribbon
      const windGrad1 = ctx.createRadialGradient(0, 0, bladeLen * 0.45, 0, 0, windR + 10);
      if (isNetherite) {
        windGrad1.addColorStop(0, 'rgba(126, 34, 206, 0)');
        windGrad1.addColorStop(0.45, 'rgba(192, 132, 252, 0.42)');
        windGrad1.addColorStop(0.85, 'rgba(232, 121, 249, 0.55)');
        windGrad1.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else if (isCoral) {
        windGrad1.addColorStop(0, 'rgba(244, 63, 94, 0)');
        windGrad1.addColorStop(0.45, 'rgba(45, 212, 191, 0.38)');
        windGrad1.addColorStop(0.85, 'rgba(251, 113, 133, 0.48)');
        windGrad1.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else if (isDiamond) {
        windGrad1.addColorStop(0, 'rgba(56, 189, 248, 0)');
        windGrad1.addColorStop(0.45, 'rgba(186, 230, 253, 0.32)');
        windGrad1.addColorStop(0.85, 'rgba(240, 249, 255, 0.42)');
        windGrad1.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else if (isGold) {
        windGrad1.addColorStop(0, 'rgba(250, 204, 21, 0)');
        windGrad1.addColorStop(0.45, 'rgba(254, 240, 138, 0.32)');
        windGrad1.addColorStop(0.85, 'rgba(254, 249, 195, 0.42)');
        windGrad1.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else {
        windGrad1.addColorStop(0, 'rgba(241, 245, 249, 0)');
        windGrad1.addColorStop(0.45, 'rgba(226, 232, 240, 0.32)');
        windGrad1.addColorStop(0.85, 'rgba(255, 255, 255, 0.4)');
        windGrad1.addColorStop(1, 'rgba(255, 255, 255, 0)');
      }

      ctx.fillStyle = windGrad1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, windR + 8, -0.85, 0.95, false);
      ctx.closePath();
      ctx.fill();

      // Secondary feathered wind vapor swooshes
      const windVapors = [
        { startA: -0.65, endA: 0.85, r: windR + 3, w: 5, alpha: 0.3 },
        { startA: -0.4, endA: 0.6, r: windR - 2, w: 4, alpha: 0.25 },
        { startA: -0.15, endA: 0.95, r: windR + 8, w: 3, alpha: 0.2 }
      ];

      windVapors.forEach(wv => {
        const vGrad = ctx.createRadialGradient(0, 0, wv.r - wv.w, 0, 0, wv.r + wv.w);
        vGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        vGrad.addColorStop(
          0.5,
          isNetherite
            ? `rgba(192, 132, 252, ${wv.alpha})`
            : isCoral
            ? `rgba(94, 234, 212, ${wv.alpha})`
            : isDiamond
            ? `rgba(186, 230, 253, ${wv.alpha})`
            : isGold
            ? `rgba(254, 240, 138, ${wv.alpha})`
            : `rgba(255, 255, 255, ${wv.alpha})`
        );
        vGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = vGrad;
        ctx.beginPath();
        ctx.arc(0, 0, wv.r + wv.w, wv.startA, wv.endA, false);
        ctx.arc(0, 0, Math.max(1, wv.r - wv.w), wv.endA, wv.startA, true);
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();

      // Slashing wind sparkles
      if (isNetherite) {
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(bladeLen - 4, -8, 2.5, 2.5);
        ctx.fillRect(bladeLen + 2, 4, 2, 2);
      } else if (isCoral) {
        ctx.fillStyle = '#5eead4';
        ctx.fillRect(bladeLen - 4, -8, 2.5, 2.5);
        ctx.fillStyle = '#fda4af';
        ctx.fillRect(bladeLen + 2, 4, 2, 2);
      } else if (isDiamond) {
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(bladeLen - 4, -8, 2.5, 2.5);
        ctx.fillRect(bladeLen + 2, 4, 2, 2);
      } else if (isGold) {
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(bladeLen - 4, -8, 2.5, 2.5);
        ctx.fillRect(bladeLen + 2, 4, 2, 2);
      }
    } else {
      ctx.translate(5, 4 + walkBounce);
      ctx.rotate(0.52);
    }

    // 2. Leather-wrapped hilt & pommel (Pixelated Arcade Style)
    const hiltLen = isLarge ? 8 : 6;
    ctx.fillStyle = '#000000';
    ctx.fillRect(-hiltLen - 1, -2.5, hiltLen + 2, 5);
    ctx.fillStyle = isNetherite ? '#09090b' : (isCoral ? '#134e4a' : (isDiamond ? '#0f172a' : '#78350f'));
    ctx.fillRect(-hiltLen, -1.5, hiltLen, 3);
    ctx.fillStyle = isNetherite ? '#7e22ce' : (isCoral ? '#fb7185' : (isDiamond ? '#0369a1' : '#92400e'));
    for (let b = 1; b < hiltLen - 1; b += 2.5) {
      ctx.fillRect(-hiltLen + b, -1.5, 1, 3);
    }

    // Pixelated Pommel
    const pommelR = isLarge ? 3.5 : 2.5;
    ctx.fillStyle = '#000000';
    ctx.fillRect(-hiltLen - pommelR - 1, -pommelR - 0.5, pommelR * 2 + 1, pommelR * 2 + 1);
    ctx.fillStyle = isNetherite ? '#18181b' : (isCoral ? '#f43f5e' : (isDiamond ? '#0284c7' : (isGold ? '#f59e0b' : '#64748b')));
    ctx.fillRect(-hiltLen - pommelR, -pommelR, pommelR * 2, pommelR * 2);
    // Gem glint in pommel
    ctx.fillStyle = isNetherite ? '#c084fc' : (isCoral ? '#fef08a' : (isDiamond ? '#38bdf8' : (isGold ? '#ef4444' : '#cbd5e1')));
    ctx.fillRect(-hiltLen - 1.5, -1, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-hiltLen - 1, -1, 1, 1);

    // 3. Ornate Crossguard / Quillons (Pixelated with Bevels & Studs)
    const guardH = isLarge ? 15 : 11;
    ctx.fillStyle = '#000000';
    ctx.fillRect(-1, -guardH / 2 - 1, 5, guardH + 2);
    ctx.fillStyle = isNetherite ? '#18181b' : (isCoral ? '#0d9488' : (isDiamond ? '#0284c7' : (isGold ? '#ca8a04' : '#475569')));
    ctx.fillRect(0, -guardH / 2, 3, guardH);
    ctx.fillStyle = isNetherite ? '#c084fc' : (isCoral ? '#5eead4' : (isDiamond ? '#bae6fd' : (isGold ? '#fde047' : '#94a3b8')));
    ctx.fillRect(1, -guardH / 2 + 1, 1, guardH - 2);
    // Guard tips & rivets
    ctx.fillStyle = isNetherite ? '#a855f7' : (isCoral ? '#fb7185' : (isDiamond ? '#38bdf8' : (isGold ? '#eab308' : '#334155')));
    ctx.fillRect(-1, -guardH / 2 - 1, 3, 2);
    ctx.fillRect(-1, guardH / 2 - 1, 3, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, -guardH / 2, 1, 1);
    ctx.fillRect(0, guardH / 2 - 1, 1, 1);

    // 4. Double-Edged Blade with stepped pixel tip and edge bevels
    const bColor = isNetherite ? '#18181b' : (isCoral ? '#f43f5e' : (isDiamond ? '#38bdf8' : (isGold ? '#facc15' : '#cbd5e1')));
    const highlightColor = isNetherite ? '#c084fc' : (isCoral ? '#5eead4' : (isDiamond ? '#ffffff' : (isGold ? '#fef9c3' : '#ffffff')));
    const shadowColor = isNetherite ? '#09090b' : (isCoral ? '#9f1239' : (isDiamond ? '#0369a1' : (isGold ? '#a16207' : '#64748b')));

    // Black pixel blade outline
    ctx.fillStyle = '#000000';
    ctx.fillRect(2, -bladeW / 2 - 1, bladeLen + 2, bladeW + 2);

    // Lower blade half (shadow)
    ctx.fillStyle = shadowColor;
    ctx.fillRect(3, 0, bladeLen, bladeW / 2);
    // Upper blade half (lit)
    ctx.fillStyle = bColor;
    ctx.fillRect(3, -bladeW / 2, bladeLen, bladeW / 2);
    // Razor edge highlight
    ctx.fillStyle = highlightColor;
    ctx.fillRect(3, -bladeW / 2, bladeLen, isNetherite || isCoral ? 1.4 : 1);
    // Central fuller ridge
    ctx.fillStyle = isNetherite ? '#a855f7' : (isCoral ? '#fef08a' : (isDiamond ? '#0284c7' : (isGold ? '#854d0e' : '#475569')));
    ctx.fillRect(4, -0.5, bladeLen - 4, 1);

    // Stepped Pixel Blade Tip
    const tipX = 3 + bladeLen;
    ctx.fillStyle = '#000000';
    ctx.fillRect(tipX, -bladeW / 2 - 1, 2, bladeW + 2);
    ctx.fillRect(tipX + 2, -bladeW / 2 + 0.5, 2, bladeW - 1);
    ctx.fillRect(tipX + 4, -1, 2, 2);

    ctx.fillStyle = bColor;
    ctx.fillRect(tipX, -bladeW / 2, 2, bladeW / 2);
    ctx.fillRect(tipX + 2, -1, 2, 1.5);
    ctx.fillStyle = shadowColor;
    ctx.fillRect(tipX, 0, 2, bladeW / 2);
    ctx.fillRect(tipX + 2, 0.5, 2, 1);
    ctx.fillStyle = highlightColor;
    ctx.fillRect(tipX + 4, -0.5, 1.5, 1);

    // Glint Sparkles on blade
    ctx.fillStyle = isNetherite ? '#e879f9' : (isCoral ? '#fef9c3' : '#ffffff');
    ctx.fillRect(bladeLen * 0.45 + 3, -bladeW / 2, 1.5, 1.5);
    ctx.fillRect(bladeLen * 0.8 + 3, -bladeW / 2, 1.5, 1.5);

    ctx.restore();
  }

  /**
   * Universal Powerful Feather Armor Renderer
   * Renders battle-forged feather armor across all growth stages:
   * - Juvenile, Teen, and Adult: Layered metallic feather plates, razor flight feather pauldrons,
   *   swept plumage battle crests, winged ankle greaves, and tail covert armor.
   * - Baby: Size-matched custom armor scaled dynamically, with adaptive crispy basting armor for fried chicken
   *   and vibrant harmonized feather trims/auras for colorful skins!
   */
  public drawPixelArmor(
    ctx: CanvasRenderingContext2D,
    gender: ChickenGender,
    stage: GrowthStage,
    armor: ArmorType,
    walkBounce: number,
    halfW: number,
    halfH: number,
    skin?: string,
    time: number = 0,
    skipCombHelmet: boolean = false
  ) {
    if (!armor || armor === 'none') return;
    const isNetherite = armor === 'netherite';
    const isCoral = armor === 'coral';
    const isDiamond = armor === 'diamond';
    const isGold = armor === 'gold';

    // Palette setup (including Forged Obsidian Netherite & Vibrant Living-Reef Coral Armor!)
    const pal = isNetherite ? {
      base: '#292524',
      bright: '#57534e',
      shine: '#d6d3d1',
      shadow: '#1c1917',
      dark: '#09090b',
      trim: '#c084fc',
      gem: '#f59e0b',
      quill: '#e879f9',
      aura: 'rgba(168, 85, 247, 0.42)',
    } : isCoral ? {
      base: '#f43f5e',
      bright: '#fb7185',
      shine: '#ffe4e6',
      shadow: '#be123c',
      dark: '#4c0519',
      trim: '#2dd4bf',
      gem: '#fef08a',
      quill: '#5eead4',
      aura: 'rgba(45, 212, 191, 0.44)',
    } : isDiamond ? {
      base: '#0284c7',
      bright: '#38bdf8',
      shine: '#e0f2fe',
      shadow: '#0369a1',
      dark: '#082f49',
      trim: '#bae6fd',
      gem: '#ffffff',
      quill: '#7dd3fc',
      aura: 'rgba(56, 189, 248, 0.45)',
    } : isGold ? {
      base: '#ca8a04',
      bright: '#facc15',
      shine: '#fef08a',
      shadow: '#854d0e',
      dark: '#451a03',
      trim: '#fde047',
      gem: '#ef4444',
      quill: '#fef9c3',
      aura: 'rgba(250, 204, 21, 0.45)',
    } : {
      base: '#475569',
      bright: '#94a3b8',
      shine: '#f1f5f9',
      shadow: '#334155',
      dark: '#0f172a',
      trim: '#cbd5e1',
      gem: '#38bdf8',
      quill: '#f8fafc',
      aura: 'rgba(148, 163, 184, 0.35)',
    };

    ctx.save();

    // Stage flags
    const isRooster = gender !== 'hen';
    const isBaby = stage === 'baby' || stage === 'egg';
    const isJuvenile = stage === 'juvenile';
    const isTeen = stage === 'teen';
    const isAdult = stage === 'adult';

    // Dynamic colorful skin accent detection
    let accentTrim = pal.trim;
    let gemAccent = pal.gem;
    let auraGlow = pal.aura;
    let hasColorfulSkin = false;

    if (skin && skin !== 'classic' && skin !== 'thanksgiving_roast') {
      hasColorfulSkin = true;
      if (skin === 'phoenix') {
        accentTrim = '#f97316';
        gemAccent = '#fbbf24';
        auraGlow = 'rgba(249, 115, 22, 0.6)';
      } else if (skin === 'prismatic_rainbow') {
        const hue = (time * 100) % 360;
        accentTrim = `hsl(${hue}, 90%, 65%)`;
        gemAccent = '#ffffff';
        auraGlow = `hsla(${hue}, 85%, 60%, 0.5)`;
      } else if (skin === 'cyber_neon') {
        accentTrim = '#06b6d4';
        gemAccent = '#ec4899';
        auraGlow = 'rgba(6, 182, 212, 0.6)';
      } else if (skin === 'cosmic_nebula') {
        accentTrim = '#c084fc';
        gemAccent = '#38bdf8';
        auraGlow = 'rgba(192, 132, 252, 0.55)';
      } else if (skin === 'golden_emperor') {
        accentTrim = '#fde047';
        gemAccent = '#ef4444';
        auraGlow = 'rgba(253, 224, 71, 0.6)';
      } else if (skin === 'glacier_frost' || skin === 'snow') {
        accentTrim = '#a5f3fc';
        gemAccent = '#ffffff';
        auraGlow = 'rgba(165, 243, 252, 0.55)';
      } else if (skin === 'dragon_scale') {
        accentTrim = '#059669';
        gemAccent = '#dc2626';
        auraGlow = 'rgba(5, 150, 105, 0.5)';
      } else if (skin === 'volcanic_magma') {
        accentTrim = '#ea580c';
        gemAccent = '#facc15';
        auraGlow = 'rgba(234, 88, 12, 0.55)';
      } else if (skin === 'emerald') {
        accentTrim = '#10b981';
        gemAccent = '#6ee7b7';
        auraGlow = 'rgba(16, 185, 129, 0.5)';
      } else if (skin === 'sapphire') {
        accentTrim = '#38bdf8';
        gemAccent = '#60a5fa';
        auraGlow = 'rgba(56, 189, 248, 0.5)';
      } else if (skin === 'rose_quartz') {
        accentTrim = '#f472b6';
        gemAccent = '#fbcfe8';
        auraGlow = 'rgba(244, 114, 182, 0.5)';
      } else if (skin === 'amethyst_twilight') {
        accentTrim = '#c084fc';
        gemAccent = '#e879f9';
        auraGlow = 'rgba(192, 132, 252, 0.5)';
      } else if (skin === 'solar_flare') {
        accentTrim = '#f59e0b';
        gemAccent = '#ef4444';
        auraGlow = 'rgba(245, 158, 11, 0.55)';
      } else if (skin === 'shadow_ninja') {
        accentTrim = '#3b82f6';
        gemAccent = '#93c5fd';
        auraGlow = 'rgba(59, 130, 246, 0.45)';
      }
    }

    // =========================================================================
    // 1. BABY STAGE ADAPTIVE ARMOR (Scales depending on size & skin!)
    // =========================================================================
    if (isBaby) {
      const babyScale = Math.min(halfW / 12, halfH / 12);

      // Baby Fried Chicken Nugget Skin Adaptation
      if (skin === 'thanksgiving_roast') {
        const bW = 10 * babyScale;
        const bH = 8 * babyScale;
        const bX = -bW / 2;
        const bY = -bH / 2 + 1 + walkBounce;

        // Mini fried chicken basting harness
        ctx.fillStyle = pal.dark;
        ctx.fillRect(bX - 1, bY - 1, bW + 2, bH + 2);
        ctx.fillStyle = pal.base;
        ctx.fillRect(bX, bY, bW, bH);
        ctx.fillStyle = pal.bright;
        ctx.fillRect(bX + 1, bY + 1, bW - 2, 2);
        // Mini basting gem
        ctx.fillStyle = pal.shine;
        ctx.fillRect(bX + bW / 2 - 1.5, bY + bH / 2 - 1.5, 3, 3);
        ctx.fillStyle = gemAccent;
        ctx.fillRect(bX + bW / 2 - 0.5, bY + bH / 2 - 0.5, 1, 1);
        ctx.restore();
        return;
      }

      // Standard Baby Chick / Colorful Skin Adaptive Feather Armor (centered & level on torso & crown)
      const bW = Math.max(8, Math.floor((10 * babyScale) / 2) * 2);
      const bH = Math.max(6, Math.round(6.5 * babyScale));
      const bX = -bW / 2;
      const bY = Math.round(1.5 + walkBounce);

      // Subtle glowing magical aura for netherite/coral/diamond/gold or colorful skin
      if (isNetherite || isCoral || isDiamond || isGold || hasColorfulSkin) {
        ctx.fillStyle = auraGlow;
        ctx.beginPath();
        ctx.ellipse(0, walkBounce, bW * 0.85, bH * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // A. Baby Comb Helmet / Crown Diadem (aligned directly over baby crest/tuft; skipped if custom comb_armor equipped)
      if (!skipCombHelmet) {
        const hW = Math.max(8, Math.floor((9 * babyScale) / 2) * 2);
        const babyHelmCenterX = isRooster ? 0 : -0.5;
        const hX = Math.round(babyHelmCenterX - hW / 2);
        const hY = Math.round(-halfH - 3.5 + walkBounce);
        const midX = Math.round(babyHelmCenterX - 1);

        ctx.fillStyle = pal.dark;
        ctx.fillRect(hX - 1, hY - 1, hW + 2, 5);
        ctx.fillStyle = pal.base;
        ctx.fillRect(hX, hY, hW, 3);
        ctx.fillStyle = pal.bright;
        ctx.fillRect(hX + 1, hY, hW - 2, 1);
        // 3 Straight, symmetrical upright crest tips
        ctx.fillStyle = pal.dark;
        ctx.fillRect(hX + 1, hY - 3, 2, 3);
        ctx.fillRect(midX, hY - 4, 2, 4);
        ctx.fillRect(hX + hW - 3, hY - 3, 2, 3);
        ctx.fillStyle = accentTrim;
        ctx.fillRect(hX + 1, hY - 2, 2, 2);
        ctx.fillRect(midX, hY - 3, 2, 3);
        ctx.fillRect(hX + hW - 3, hY - 2, 2, 2);
        // Center baby rune gem
        ctx.fillStyle = gemAccent;
        ctx.fillRect(midX, hY + 1, 2, 2);
      }

      // B. Straight Centered Baby Breastplate (Cuirass)
      ctx.fillStyle = pal.dark;
      ctx.fillRect(bX - 1, bY - 1, bW + 2, bH + 2);
      ctx.fillStyle = pal.base;
      ctx.fillRect(bX, bY, bW, bH);

      // Crisp straight gorget & plate lines
      ctx.fillStyle = pal.bright;
      ctx.fillRect(bX, bY, bW, 1.5);
      ctx.fillStyle = pal.shadow;
      ctx.fillRect(bX, bY + bH - 2, bW, 2);
      ctx.fillStyle = accentTrim;
      ctx.fillRect(bX + 1, bY + Math.floor(bH / 2), bW - 2, 1);

      // Center baby hero emblem
      ctx.fillStyle = pal.shine;
      ctx.fillRect(-1.5, bY + Math.floor(bH / 2) - 1, 3, 3);
      ctx.fillStyle = gemAccent;
      ctx.fillRect(-0.5, bY + Math.floor(bH / 2), 1, 1);

      // C. Snug Baby Shoulder Guard (tucked cleanly against left shoulder)
      const wW = Math.max(4, Math.round(4.5 * babyScale));
      const wH = Math.max(4, Math.round(4.5 * babyScale));
      const wx = bX - Math.round(wW * 0.65);
      const wy = bY;

      ctx.fillStyle = pal.dark;
      ctx.fillRect(wx - 1, wy - 1, wW + 2, wH + 2);
      ctx.fillStyle = pal.base;
      ctx.fillRect(wx, wy, wW, wH);
      ctx.fillStyle = accentTrim;
      ctx.fillRect(wx + 1, wy + 1, wW - 2, 1);

      ctx.restore();
      return;
    }

    // =========================================================================
    // 2. STRAIGHT, TAILORED FEATHER ARMOR (JUVENILE, TEEN, AND ADULT)
    // =========================================================================
    // Even-width, straight, symmetrical breastplate centered cleanly on torso above legs
    const rawCuirassW = Math.min(isJuvenile ? 12 : (isTeen ? 16 : 18), Math.round(halfW * 1.12));
    const cuirassW = Math.max(10, Math.floor(rawCuirassW / 2) * 2);
    const cuirassH = Math.min(isJuvenile ? 8 : (isTeen ? 10 : 12), Math.max(7, Math.round(halfH * 0.52)));
    const cuirassX = -cuirassW / 2;
    const cuirassY = Math.round((isJuvenile ? 2 : (isTeen ? 2.5 : 3)) + walkBounce);

    // A. Radiant Enchanted Aura
    if (isNetherite || isCoral || isDiamond || isGold || hasColorfulSkin) {
      ctx.fillStyle = auraGlow;
      ctx.beginPath();
      ctx.ellipse(0, walkBounce, halfW * 0.9, halfH * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 1. STRAIGHT, SYMMETRICAL COMB HELMET (Positioned directly over the chicken's comb)
    // ─────────────────────────────────────────────────────────────────────────
    const helmW = isJuvenile
      ? 12
      : isTeen
      ? (isRooster ? 16 : 14)
      : (isRooster ? 18 : 16);
    const helmCenterX = isJuvenile
      ? (isRooster ? 1.5 : 4.5)
      : isTeen
      ? (isRooster ? 6 : 5)
      : (isRooster ? 5.5 : 6);
    const helmYOffset = isJuvenile
      ? (isRooster ? 5 : 4.5)
      : isTeen
      ? (isRooster ? 6 : 5)
      : (isRooster ? 6.5 : 6);
    const hx = Math.round(helmCenterX - helmW / 2);
    const hy = Math.round(-halfH - helmYOffset + walkBounce);

    if (!skipCombHelmet) {
      // Straight level browplate band
      ctx.fillStyle = pal.dark;
      ctx.fillRect(hx - 1, hy - 1, helmW + 2, 6);
      ctx.fillStyle = pal.base;
      ctx.fillRect(hx, hy, helmW, 4);
      ctx.fillStyle = pal.bright;
      ctx.fillRect(hx, hy, helmW, 1.5);
      ctx.fillStyle = pal.shadow;
      ctx.fillRect(hx, hy + 3, helmW, 1);
      // Symmetrical corner brow rivets
      ctx.fillStyle = pal.shine;
      ctx.fillRect(hx + 1, hy + 1.5, 1.5, 1.5);
      ctx.fillRect(hx + helmW - 2.5, hy + 1.5, 1.5, 1.5);

      // Straight, Upright, Symmetrical Pixel Comb Crest Fins (tallest peak dead-center on comb)
      const finSpecs = isJuvenile
        ? [
            { dx: -4, w: 2, h: 4 },
            { dx: -1, w: 2, h: 6 },
            { dx: 2, w: 2, h: 4 },
          ]
        : isTeen
        ? (isRooster
          ? [
              { dx: -6, w: 2, h: 4 },
              { dx: -2.5, w: 2, h: 6 },
              { dx: 0.5, w: 2, h: 8 },
              { dx: 4, w: 2, h: 5 },
            ]
          : [
              { dx: -5, w: 2, h: 4 },
              { dx: -1.5, w: 3, h: 6 },
              { dx: 3, w: 2, h: 4 },
            ])
        : (isRooster
          ? [
              { dx: -7, w: 2, h: 5 },
              { dx: -4, w: 2, h: 8 },
              { dx: -1, w: 2, h: 10 },
              { dx: 2, w: 2, h: 8 },
              { dx: 5, w: 2, h: 5 },
            ]
          : [
              { dx: -6, w: 2, h: 4 },
              { dx: -3.5, w: 2, h: 6 },
              { dx: -1, w: 2, h: 7 },
              { dx: 1.5, w: 2, h: 6 },
              { dx: 4, w: 2, h: 4 },
            ]);

      for (const fin of finSpecs) {
        const fx = Math.round(helmCenterX + fin.dx);
        const fy = hy - fin.h;
        ctx.fillStyle = pal.dark;
        ctx.fillRect(fx - 1, fy - 1, fin.w + 2, fin.h + 1);
        ctx.fillStyle = pal.base;
        ctx.fillRect(fx, fy, fin.w, fin.h);
        ctx.fillStyle = accentTrim;
        ctx.fillRect(fx, fy, fin.w, Math.max(2, fin.h - 2));
        ctx.fillStyle = pal.shine;
        ctx.fillRect(fx, fy, fin.w, 1.5);
      }

      // Centered Forehead Inlaid Rune Gem
      const gemW = isJuvenile ? 2 : (isTeen ? 3 : 4);
      const gemX = Math.round(helmCenterX - gemW / 2);
      ctx.fillStyle = pal.dark;
      ctx.fillRect(gemX - 1, hy - 0.5, gemW + 2, gemW + 1);
      ctx.fillStyle = gemAccent;
      ctx.fillRect(gemX, hy + 0.5, gemW, Math.max(2, gemW - 1));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gemX, hy + 0.5, 1, 1);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 2. STRAIGHT, TAILORED CHEST PLATE / CUIRASS (Centered squarely on chest)
    // ─────────────────────────────────────────────────────────────────────────
    // A. Level Gorget Collar Plate (sits straight beneath beak & chin)
    ctx.fillStyle = pal.dark;
    ctx.fillRect(cuirassX - 2, cuirassY - 2, cuirassW + 4, 4);
    ctx.fillStyle = pal.base;
    ctx.fillRect(cuirassX - 1, cuirassY - 1, cuirassW + 2, 2.5);
    ctx.fillStyle = accentTrim;
    ctx.fillRect(cuirassX, cuirassY - 1, cuirassW, 1);

    // B. Straight Main Breastplate Body
    ctx.fillStyle = pal.dark;
    ctx.fillRect(cuirassX - 1, cuirassY + 1, cuirassW + 2, cuirassH);
    ctx.fillStyle = pal.base;
    ctx.fillRect(cuirassX, cuirassY + 2, cuirassW, cuirassH - 2);
    // Crisp top bevel & bottom shadow across full straight plate
    ctx.fillStyle = pal.bright;
    ctx.fillRect(cuirassX, cuirassY + 2, cuirassW, 1.5);
    ctx.fillStyle = pal.shadow;
    ctx.fillRect(cuirassX, cuirassY + cuirassH - 2, cuirassW, 2);

    // C. Neat Symmetrical Horizontal Armored Bands & Corner Rivets
    const rowCount = isJuvenile ? 2 : 3;
    const bandStep = Math.max(2, Math.floor((cuirassH - 2) / rowCount));
    for (let r = 1; r < rowCount; r++) {
      const ry = cuirassY + 2 + r * bandStep;
      ctx.fillStyle = pal.shadow;
      ctx.fillRect(cuirassX + 1, ry, cuirassW - 2, 1);
      ctx.fillStyle = pal.bright;
      ctx.fillRect(cuirassX + 1, ry + 1, cuirassW - 2, 0.8);
    }
    // Symmetrical chest rivets on left & right edges
    ctx.fillStyle = pal.shine;
    ctx.fillRect(cuirassX + 1, cuirassY + 3, 1.5, 1.5);
    ctx.fillRect(cuirassX + cuirassW - 2.5, cuirassY + 3, 1.5, 1.5);
    ctx.fillRect(cuirassX + 1, cuirassY + cuirassH - 3.5, 1.5, 1.5);
    ctx.fillRect(cuirassX + cuirassW - 2.5, cuirassY + cuirassH - 3.5, 1.5, 1.5);

    // D. Tidy Straight Waist Trim / Fauld Plate (never hangs into feet)
    ctx.fillStyle = pal.dark;
    ctx.fillRect(cuirassX + 1, cuirassY + cuirassH, cuirassW - 2, 2.5);
    ctx.fillStyle = accentTrim;
    ctx.fillRect(cuirassX + 2, cuirassY + cuirassH, cuirassW - 4, 1.5);

    // E. Dead-Center Heraldic Chest Emblem
    const emW = isJuvenile ? 4 : (isTeen ? 5 : 6);
    const emH = emW;
    const emX = Math.round(-emW / 2);
    const emY = Math.round(cuirassY + 2 + (cuirassH - 2 - emH) / 2);

    ctx.fillStyle = pal.dark;
    ctx.fillRect(emX - 1, emY - 1, emW + 2, emH + 2);
    ctx.fillStyle = pal.shine;
    ctx.fillRect(emX, emY, emW, emH);
    ctx.fillStyle = gemAccent;
    ctx.fillRect(emX + 1, emY + 1, emW - 2, emH - 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(emX + 1, emY + 1, 1.2, 1.2);

    // ─────────────────────────────────────────────────────────────────────────
    // 3. SNUG SHOULDER PAULDRON (Tucked neatly against left edge of chestplate)
    // ─────────────────────────────────────────────────────────────────────────
    const pW = isJuvenile ? 5 : (isTeen ? 6 : 7);
    const pH = isJuvenile ? 5 : (isTeen ? 6 : 7);
    const pwX = Math.round(cuirassX - pW + 2);
    const pwY = cuirassY + 1;

    // Base shoulder plate
    ctx.fillStyle = pal.dark;
    ctx.fillRect(pwX - 1, pwY - 1, pW + 2, pH + 2);
    ctx.fillStyle = pal.base;
    ctx.fillRect(pwX, pwY, pW, pH);
    ctx.fillStyle = pal.bright;
    ctx.fillRect(pwX + 1, pwY + 1, pW - 2, 1.5);
    ctx.fillStyle = accentTrim;
    ctx.fillRect(pwX + 1, pwY + pH - 2, pW - 2, 1);

    // Compact tidy shoulder feather trim
    const wFeatherCount = isJuvenile ? 2 : 3;
    for (let wf = 0; wf < wFeatherCount; wf++) {
      const fx = pwX - 2 - wf;
      const fy = pwY + 1 + wf * 2;
      const fLen = 3;
      ctx.fillStyle = pal.dark;
      ctx.fillRect(fx - 0.5, fy - 0.5, fLen + 1, 2);
      ctx.fillStyle = accentTrim;
      ctx.fillRect(fx, fy, fLen, 1.2);
    }

    // 3B. SIGNATURE DETAILS FOR NETHERITE & CORAL ARMOR!
    if (isNetherite) {
      const emberPulse = 0.65 + Math.sin(time * 7) * 0.35;
      // Straight obsidian-gold shoulder ridge studs
      ctx.fillStyle = '#09090b';
      ctx.fillRect(pwX + 1, pwY - 3, 2, 3);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(pwX + 1.5, pwY - 2.5, 1, 2);
      // Symmetrical glowing rune trim across breastplate
      ctx.fillStyle = `rgba(192, 132, 252, ${emberPulse.toFixed(2)})`;
      ctx.fillRect(cuirassX + 2, cuirassY + 3, cuirassW - 4, 1);
      ctx.fillStyle = `rgba(245, 158, 11, ${emberPulse.toFixed(2)})`;
      ctx.fillRect(-0.5, cuirassY + 2, 1, cuirassH - 2);
    } else if (isCoral) {
      // Straight symmetrical coral crown tips & gleaming sea pearls on breastplate
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(pwX + 1, pwY - 3, 2, 3);
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(pwX + 1, pwY - 4, 2, 1.5);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(cuirassX + 2, cuirassY + 2, 1.5, 1.5);
      ctx.fillRect(cuirassX + cuirassW - 3.5, cuirassY + 2, 1.5, 1.5);
      if (!skipCombHelmet) {
        ctx.fillStyle = '#5eead4';
        ctx.fillRect(hx + 1, hy - 3, 2, 2);
        ctx.fillRect(hx + helmW - 3, hy - 3, 2, 2);
      }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 4. ARMORED FEATHER GREAVES & WINGED ANKLE SPURS (Teen & Adult)
    // ─────────────────────────────────────────────────────────────────────────
    if (isTeen || isAdult) {
      const gW = isAdult ? 6 : 5;
      const gH = isAdult ? 7 : 5.5;
      const gy = halfH - (isAdult ? 6 : 5);

      [-halfW * 0.35, halfW * 0.2].forEach(lx => {
        // Main shinguard plate
        ctx.fillStyle = pal.dark;
        ctx.fillRect(lx - 1, gy - 1, gW + 2, gH + 2);
        ctx.fillStyle = pal.base;
        ctx.fillRect(lx, gy, gW, gH);
        ctx.fillStyle = pal.bright;
        ctx.fillRect(lx, gy, 2, gH);
        ctx.fillStyle = accentTrim;
        ctx.fillRect(lx + 1, gy + 1, gW - 2, 1.5);

        // Flared winged feather fin curving back from ankle
        ctx.fillStyle = pal.dark;
        ctx.fillRect(lx - 3.5, gy + 2, 3, 3);
        ctx.fillStyle = pal.bright;
        ctx.fillRect(lx - 3, gy + 2.5, 2.5, 2);
        ctx.fillStyle = pal.shine;
        ctx.fillRect(lx - 3, gy + 2.5, 1, 1);

        // Rooster armored fighting spur cap
        if (isRooster) {
          ctx.fillStyle = pal.dark;
          ctx.fillRect(lx - 4.5, gy + gH - 3, 4, 3);
          ctx.fillStyle = pal.shine;
          ctx.fillRect(lx - 4, gy + gH - 2.5, 3, 2);
        }
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 5. ARMORED TAIL COVERTS / SICKLE PLUME BASE (Teen & Adult Roosters/Hens)
    // ─────────────────────────────────────────────────────────────────────────
    if (isTeen || isAdult) {
      const tx = -halfW * 0.85;
      const ty = (isTeen ? 0.5 : 1.5) + walkBounce;
      const tW = isAdult ? 8 : 6;
      const tH = isAdult ? 7 : 5;

      ctx.fillStyle = pal.dark;
      ctx.fillRect(tx - 1, ty - 1, tW + 2, tH + 2);
      ctx.fillStyle = pal.base;
      ctx.fillRect(tx, ty, tW, tH);
      ctx.fillStyle = accentTrim;
      ctx.fillRect(tx + 1, ty + 1, tW - 2, 1.5);
      ctx.fillStyle = pal.shine;
      ctx.fillRect(tx + 1, ty + tH - 2, 2, 1.5);
    }

    ctx.restore();
  }

  /**
   * Renders dedicated 'comb_armor' equipment items directly over the chicken's comb
   * across Baby, Juvenile, Teen, and Adult stages for both Roosters and Hens.
   */
  public drawCombArmor(
    ctx: CanvasRenderingContext2D,
    gender: ChickenGender,
    stage: GrowthStage,
    combArmor: CombArmorType,
    walkBounce: number,
    halfW: number,
    halfH: number,
    time: number = 0
  ) {
    const def = getCombArmorDefinition(combArmor);
    if (!def) return;
    const pal = def.palette;
    const isRooster = gender !== 'hen';
    const isBaby = stage === 'baby' || stage === 'egg';
    const isJuvenile = stage === 'juvenile';
    const isTeen = stage === 'teen';

    const babyScale = Math.min(halfW / 12, halfH / 12);
    const helmW = isBaby
      ? Math.max(8, Math.floor((9 * babyScale) / 2) * 2)
      : isJuvenile
      ? 12
      : isTeen
      ? (isRooster ? 16 : 14)
      : (isRooster ? 18 : 16);

    const helmCenterX = isBaby
      ? (isRooster ? 0 : -0.5)
      : isJuvenile
      ? (isRooster ? 1.5 : 4.5)
      : isTeen
      ? (isRooster ? 6 : 5)
      : (isRooster ? 5.5 : 6);

    const helmYOffset = isBaby
      ? 3.5
      : isJuvenile
      ? (isRooster ? 5 : 4.5)
      : isTeen
      ? (isRooster ? 6 : 5)
      : (isRooster ? 6.5 : 6);

    const hx = Math.round(helmCenterX - helmW / 2);
    const hy = Math.round(-halfH - helmYOffset + walkBounce);
    const bandH = isBaby ? 3 : 4;

    ctx.save();

    // Subtle magical comb aura for higher-tier comb gear
    if (combArmor === 'frost_tiara' || combArmor === 'phoenix_crown' || combArmor === 'sunburst_plume') {
      ctx.fillStyle = pal.glow;
      ctx.beginPath();
      ctx.ellipse(helmCenterX, hy - 2, helmW * 0.72, isBaby ? 5 : 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Base comb-guard band
    ctx.fillStyle = pal.dark;
    ctx.fillRect(hx - 1, hy - 1, helmW + 2, bandH + 2);
    ctx.fillStyle = pal.base;
    ctx.fillRect(hx, hy, helmW, bandH);
    ctx.fillStyle = pal.bright;
    ctx.fillRect(hx, hy, helmW, 1.5);
    ctx.fillStyle = pal.shadow;
    ctx.fillRect(hx, hy + bandH - 1, helmW, 1);

    // Distinct silhouette per special comb item
    if (combArmor === 'copper_crest') {
      // Riveted hammered bronze comb hood
      const domeW = Math.max(6, helmW - 2);
      const domeH = isBaby ? 3 : (isJuvenile ? 5 : (isTeen ? 6 : 7));
      const dx = Math.round(helmCenterX - domeW / 2);
      ctx.fillStyle = pal.dark;
      ctx.fillRect(dx - 1, hy - domeH - 1, domeW + 2, domeH + 1);
      ctx.fillStyle = pal.base;
      ctx.fillRect(dx, hy - domeH, domeW, domeH);
      ctx.fillStyle = pal.bright;
      ctx.fillRect(dx + 1, hy - domeH, domeW - 2, 2);
      ctx.fillStyle = pal.shine;
      ctx.fillRect(dx + 2, hy - domeH, Math.max(2, domeW - 5), 1);
      // Corner rivets & emerald stud
      ctx.fillStyle = pal.shine;
      ctx.fillRect(hx + 1, hy + 1, 1.5, 1.5);
      ctx.fillRect(hx + helmW - 2.5, hy + 1, 1.5, 1.5);
      ctx.fillStyle = pal.gem;
      ctx.fillRect(Math.round(helmCenterX - 1), hy + 0.5, 2, 2);
    } else if (combArmor === 'spiked_diadem') {
      // Sharp steel battle spikes along the comb ridge
      const spikeCount = isBaby ? 3 : (isJuvenile ? 3 : 4);
      const span = helmW - 2;
      for (let i = 0; i < spikeCount; i++) {
        const t = i / (spikeCount - 1);
        const sx = Math.round(hx + 1 + t * (span - 2));
        const isFront = i === spikeCount - 1;
        const sh = (isBaby ? 4 : isJuvenile ? 6 : isTeen ? 7 : 9) + (isFront ? 1 : 0);
        ctx.fillStyle = pal.dark;
        ctx.fillRect(sx - 1, hy - sh - 1, 4, sh + 1);
        ctx.fillStyle = pal.bright;
        ctx.fillRect(sx, hy - sh, 2, sh);
        ctx.fillStyle = pal.shine;
        ctx.fillRect(sx, hy - sh, 1, Math.max(2, sh - 2));
      }
      // Crimson war stripe & center ruby
      ctx.fillStyle = pal.trim;
      ctx.fillRect(hx + 1, hy + 1, helmW - 2, 1.5);
      ctx.fillStyle = pal.gem;
      ctx.fillRect(Math.round(helmCenterX - 1), hy + 0.5, 2.5, 2.5);
    } else if (combArmor === 'sunburst_plume') {
      // Radiant golden sunburst crest rays
      const rayCount = isBaby ? 3 : 5;
      const mid = (rayCount - 1) / 2;
      for (let i = 0; i < rayCount; i++) {
        const offset = i - mid;
        const rx = Math.round(helmCenterX + offset * (isBaby ? 2.5 : 3) - 1);
        const rh = Math.round((isBaby ? 5 : isJuvenile ? 7 : isTeen ? 8 : 10) - Math.abs(offset) * 1.6);
        ctx.fillStyle = pal.dark;
        ctx.fillRect(rx - 1, hy - rh - 1, 4, rh + 1);
        ctx.fillStyle = pal.bright;
        ctx.fillRect(rx, hy - rh, 2, rh);
        ctx.fillStyle = pal.shine;
        ctx.fillRect(rx, hy - rh, 2, 2);
      }
      // Center sun ruby
      ctx.fillStyle = pal.dark;
      ctx.fillRect(Math.round(helmCenterX - 2), hy - 0.5, 4, 4);
      ctx.fillStyle = pal.gem;
      ctx.fillRect(Math.round(helmCenterX - 1), hy + 0.5, 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(helmCenterX - 1), hy + 0.5, 1, 1);
    } else if (combArmor === 'frost_tiara') {
      // Faceted crystalline ice tiara with gentle glint
      const shimmer = Math.sin(time * 5) > 0.25;
      const spires = isBaby
        ? [{ dx: -3, h: 4 }, { dx: -1, h: 6 }, { dx: 1, h: 4 }]
        : isJuvenile
        ? [{ dx: -4, h: 5 }, { dx: -1, h: 8 }, { dx: 2, h: 5 }]
        : [{ dx: -6, h: 5 }, { dx: -3.5, h: 7 }, { dx: -1, h: 10 }, { dx: 1.5, h: 7 }, { dx: 4, h: 5 }];
      for (const sp of spires) {
        const sx = Math.round(helmCenterX + sp.dx);
        ctx.fillStyle = pal.dark;
        ctx.fillRect(sx - 1, hy - sp.h - 1, 4, sp.h + 1);
        ctx.fillStyle = pal.bright;
        ctx.fillRect(sx, hy - sp.h, 2, sp.h);
        ctx.fillStyle = pal.trim;
        ctx.fillRect(sx, hy - sp.h, 2, Math.max(2, Math.floor(sp.h * 0.55)));
        ctx.fillStyle = shimmer ? '#ffffff' : pal.shine;
        ctx.fillRect(sx, hy - sp.h, 1, 2);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(helmCenterX - 1), hy + 0.5, 2, 2);
    } else if (combArmor === 'phoenix_crown') {
      // Living ember flame plumes dancing along the royal comb crown
      const flicker = Math.sin(time * 12) * 1.4;
      const flames = isBaby
        ? [{ dx: -3, h: 5 }, { dx: -1, h: 7 }, { dx: 1, h: 5 }]
        : [{ dx: -6, h: 5 }, { dx: -3.5, h: 8 }, { dx: -1, h: 11 }, { dx: 1.5, h: 8 }, { dx: 4, h: 5 }];
      for (let i = 0; i < flames.length; i++) {
        const fl = flames[i];
        const fx = Math.round(helmCenterX + fl.dx);
        const fh = Math.max(3, Math.round(fl.h + (i % 2 === 0 ? flicker : -flicker * 0.7)));
        ctx.fillStyle = pal.dark;
        ctx.fillRect(fx - 1, hy - fh - 1, 4, fh + 1);
        ctx.fillStyle = pal.base;
        ctx.fillRect(fx, hy - fh, 2, fh);
        ctx.fillStyle = pal.bright;
        ctx.fillRect(fx, hy - fh, 2, Math.max(2, fh - 2));
        ctx.fillStyle = pal.shine;
        ctx.fillRect(fx, hy - fh, 2, 2);
      }
      // Golden royal diadem trim & fiery heart gem
      ctx.fillStyle = pal.trim;
      ctx.fillRect(hx + 1, hy + 1, helmW - 2, 1.5);
      ctx.fillStyle = pal.dark;
      ctx.fillRect(Math.round(helmCenterX - 2), hy - 0.5, 4, 4);
      ctx.fillStyle = pal.gem;
      ctx.fillRect(Math.round(helmCenterX - 1), hy + 0.5, 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(helmCenterX - 1), hy + 0.5, 1, 1);
    }

    ctx.restore();
  }

  // --- Intro Cinematic: Cracking & Hatching Inside Egg & Chick Emerging ---

  public renderEggIntro(
    progress: number, 
    time: number, 
    gender: ChickenGender = 'rooster', 
    hasCompletedGame: boolean = false,
    skinId?: string
  ) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Wooden chicken coop barn background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#451a03');
    bgGrad.addColorStop(0.5, '#78350f');
    bgGrad.addColorStop(1, '#290c02');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Barn wood planks
    ctx.strokeStyle = '#290c02';
    ctx.lineWidth = 3;
    for (let x = 0; x < w; x += 50) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // Wooden rafters overhead
    ctx.fillStyle = '#290c02';
    ctx.fillRect(0, 30, w, 20);

    // Warm glowing barn lantern
    const lanternX = w * 0.18;
    const lanternY = 90;
    ctx.fillStyle = 'rgba(253, 224, 71, 0.2)';
    ctx.beginPath();
    ctx.arc(lanternX, lanternY, 80 + Math.sin(time * 3) * 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(lanternX - 10, lanternY - 14, 20, 28);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(lanternX - 6, lanternY - 10, 12, 20);

    // Hay Nest
    const eggX = w / 2;
    const eggY = h * 0.58;

    ctx.fillStyle = '#ca8a04';
    ctx.beginPath();
    ctx.ellipse(eggX, eggY + 38, 70, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fde047';
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2;
      const hx = eggX + Math.cos(angle) * 55;
      const hy = eggY + 36 + Math.sin(angle) * 16;
      ctx.fillRect(hx, hy, 8, 3);
    }

    // Egg wobble from chick pecking inside
    const isWobbling = progress > 0.15 && progress < 0.62;
    const wobbleAngle = isWobbling ? Math.sin(time * 28) * 0.15 : 0;

    // Render Egg / Hatching
    if (progress < 0.62) {
      ctx.save();
      ctx.translate(eggX, eggY);
      ctx.rotate(wobbleAngle);

      // Egg shell
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(0, 0, 34, 44, 0, 0, Math.PI * 2);
      ctx.fill();

      // Shadow underside
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(4, 10, 26, 32, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Glowing peck cracks from inside
      if (progress > 0.28) {
        ctx.strokeStyle = '#f59e0b'; // golden light shining through crack
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-10, -4);
        ctx.lineTo(2, 6);
        ctx.lineTo(-4, 18);
        ctx.stroke();

        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-10, -4);
        ctx.lineTo(2, 6);
        ctx.lineTo(-4, 18);
        ctx.stroke();
      }

      if (progress > 0.44) {
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(8, -14);
        ctx.lineTo(16, 2);
        ctx.lineTo(6, 14);
        ctx.lineTo(-6, 8);
        ctx.stroke();

        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(8, -14);
        ctx.lineTo(16, 2);
        ctx.lineTo(6, 14);
        ctx.lineTo(-6, 8);
        ctx.stroke();
      }

      ctx.restore();

    } else {
      // Hatched! Shell bursts open & baby chick emerges!
      // Bottom half of broken eggshell
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(eggX, eggY + 16, 34, 24, 0, 0, Math.PI);
      ctx.fill();

      // Jagged teeth
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(eggX - 34, eggY + 16);
      ctx.lineTo(eggX - 22, eggY + 8);
      ctx.lineTo(eggX - 10, eggY + 16);
      ctx.lineTo(eggX + 4, eggY + 6);
      ctx.lineTo(eggX + 18, eggY + 16);
      ctx.lineTo(eggX + 34, eggY + 16);
      ctx.fill();

      // Flying shell shards
      const shardDist = (progress - 0.62) * 90;
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(eggX - 35 - shardDist * 0.7, eggY - 10 - shardDist * 0.5, 8, 6);
      ctx.fillRect(eggX + 35 + shardDist * 0.7, eggY - 8 - shardDist * 0.4, 7, 7);

      // Detailed Baby Chick emerging with identical high-fidelity player model & crown!
      const chickPopY = eggY - 8 - Math.min(28, (progress - 0.62) * 95);

      this.renderCharacterModel(
        ctx,
        eggX,
        chickPopY,
        gender || 'rooster',
        'baby',
        'none',
        'none',
        {
          facing: 'right',
          scale: 1.6,
          time,
          hasCrown: hasCompletedGame,
          isJumping: true,
          isMoving: false,
          skin: skinId,
        }
      );

      // Top eggshell cap flying off
      ctx.save();
      const capY = eggY - 48 - (progress - 0.65) * 45;
      ctx.translate(w / 2 + 18, capY);
      ctx.rotate(0.4);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 14, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Intro story banner text (crisp 8-bit drop shadow — zero shadowBlur lag)
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '700 20px "Silkscreen", monospace';
    if (hasCompletedGame) {
      ctx.fillStyle = '#000000';
      ctx.fillText("★ THE REBORN ROYAL CHAMPION ★", w / 2 + 2, h * 0.20 + 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillText("★ THE REBORN ROYAL CHAMPION ★", w / 2, h * 0.20);
      ctx.font = '700 13px "Silkscreen", monospace';
      ctx.fillStyle = '#000000';
      ctx.fillText("Crowned Victor of the Cockatrice Summit", w / 2 + 2, h * 0.25 + 2);
      ctx.fillStyle = '#facc15';
      ctx.fillText("Crowned Victor of the Cockatrice Summit", w / 2, h * 0.25);
    } else {
      ctx.fillStyle = '#000000';
      ctx.fillText("A Little Chick's Big Adventure Begins!", w / 2 + 2, h * 0.22 + 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillText("A Little Chick's Big Adventure Begins!", w / 2, h * 0.22);
    }

    // 8-Bit 1% -> 100% Loading Bar; only reveal Tap Screen button once at 100%!
    const pct = Math.max(1, Math.min(100, Math.round(progress * 100)));
    const barW = Math.min(300, w - 48);
    const barH = 18;
    const barX = (w - barW) / 2;
    const barY = h * 0.80;

    ctx.fillStyle = '#090d16';
    ctx.fillRect(barX - 3, barY - 3, barW + 6, barH + 6);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX - 2, barY - 2, barW + 4, barH + 4);

    const fillW = Math.round(((barW - 4) * pct) / 100);
    ctx.fillStyle = pct >= 100 ? '#4ade80' : '#f59e0b';
    ctx.fillRect(barX + 2, barY + 2, fillW, barH - 4);
    ctx.fillStyle = pct >= 100 ? '#bbf7d0' : '#fef08a';
    ctx.fillRect(barX + 2, barY + 2, fillW, 4);

    ctx.font = '700 10px "Silkscreen", monospace';
    const loadLabel = pct >= 100 ? "READY! 100%" : `LOADING WORLD 1... ${pct}%`;
    ctx.fillStyle = '#000000';
    ctx.fillText(loadLabel, w / 2 + 1, barY + 14);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(loadLabel, w / 2, barY + 13);

    if (pct >= 100) {
      const btnW = Math.min(320, w - 36);
      const btnH = 34;
      const btnX = (w - btnW) / 2;
      const btnY = barY + barH + 14;
      const pulse = Math.sin(time * 6) > 0 ? 1 : 0;

      ctx.fillStyle = '#020617';
      ctx.fillRect(btnX + 3, btnY + 3, btnW, btnH);
      ctx.fillStyle = pulse ? '#facc15' : '#eab308';
      ctx.fillRect(btnX, btnY, btnW, btnH);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(btnX, btnY, btnW, btnH);

      ctx.font = '700 11px "Silkscreen", monospace';
      ctx.fillStyle = '#0f172a';
      ctx.fillText("▶ TAP SCREEN TO PLAY ◀", w / 2, btnY + 21);
    }
    ctx.restore();
  }

  // --- Ending Cinematic: Mount Cluckmore Summit Celebration & Epilogue ---

  public renderEndingCutscene(
    progress: number, 
    time: number, 
    gender: ChickenGender = 'rooster',
    skinId?: string,
    armor: ArmorType = 'gold',
    _sword: SwordType = 'gold'
  ) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // 1. Glorious Sunrise Sky Gradient over Mount Cluckmore
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, '#1e1b4b'); // deep indigo twilight top
    skyGrad.addColorStop(0.25, '#431407'); // rich ember dawn
    skyGrad.addColorStop(0.55, '#ea580c'); // vibrant orange horizon
    skyGrad.addColorStop(0.75, '#fde047'); // golden yellow sunrise
    skyGrad.addColorStop(1, '#15803d'); // lush green lower valley
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Radiant Solar Beams shining from behind the mountain
    const sunX = w * 0.5;
    const sunY = h * 0.48;

    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.rotate(time * 0.15);
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      ctx.fillStyle = (i % 2 === 0) ? 'rgba(254, 240, 138, 0.18)' : 'rgba(253, 224, 71, 0.08)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle - 0.1) * (w + h), Math.sin(angle - 0.1) * (w + h));
      ctx.lineTo(Math.cos(angle + 0.1) * (w + h), Math.sin(angle + 0.1) * (w + h));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Golden sun orb rising
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(sunX, sunY - 10, 48, 0, Math.PI * 2);
    ctx.fill();

    // 3. Mountain Ranges: Silhouettes and Mount Cluckmore Peak
    ctx.fillStyle = '#312e81';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.65);
    ctx.lineTo(w * 0.22, h * 0.42);
    ctx.lineTo(w * 0.48, h * 0.62);
    ctx.lineTo(w * 0.78, h * 0.38);
    ctx.lineTo(w, h * 0.6);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Midground alpine crags
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.lineTo(w * 0.15, h * 0.52);
    ctx.lineTo(w * 0.35, h * 0.68);
    ctx.lineTo(w * 0.85, h * 0.48);
    ctx.lineTo(w, h * 0.7);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Mount Cluckmore Summit in foreground
    const summitX = w * 0.5;
    const summitY = h * 0.62;

    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.moveTo(summitX - 180, h);
    ctx.lineTo(summitX - 70, summitY + 20);
    ctx.lineTo(summitX + 70, summitY + 20);
    ctx.lineTo(summitX + 180, h);
    ctx.closePath();
    ctx.fill();

    // Lush golden-lit mossy summit meadow platform
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(summitX - 90, summitY + 18, 180, 18);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(summitX - 90, summitY + 18, 180, 4);

    // Golden Roost Monument Pedestal
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(summitX - 40, summitY - 2, 80, 20);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(summitX - 42, summitY - 4, 84, 4);
    ctx.fillRect(summitX - 35, summitY + 14, 70, 4);

    // Carved Golden Rooster emblem on pedestal
    ctx.fillStyle = '#78350f';
    ctx.font = '700 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MOUNT CLUCKMORE', summitX, summitY + 10);

    // 4. The Hero Chicken: In Full Masterwork Golden Battle Armor, Holding the Golden Sunblade Skyward!
    const heroY = summitY - 26;

    ctx.save();
    ctx.translate(summitX, heroY);

    // Triumphant bobbing
    const heroBob = Math.sin(time * 4) * 2;
    ctx.translate(0, heroBob);

    // Render the high-definition Adult Rooster / Hen model in full glory!
    // Old sword is removed so only the glorious held-aloft golden sword is displayed!
    this.renderCharacterModel(
      ctx,
      0,
      0,
      gender,
      'adult',
      armor || 'gold',
      'none',
      {
        facing: 'right',
        scale: 1.15,
        time,
        isAttacking: false,
        isMoving: false,
        isJumping: false,
        skin: skinId,
      }
    );

    // Held-Aloft Legendary Netherite Sword that Sam gave us, blazing with cosmic purple celestial light!
    ctx.save();
    ctx.translate(16, -12);
    ctx.rotate(-0.25); // pointed straight up into the heavens

    // Radiating purple blade aura
    const bladeAura = ctx.createRadialGradient(8, -24, 6, 8, -24, 52);
    bladeAura.addColorStop(0, 'rgba(232, 121, 249, 0.9)');
    bladeAura.addColorStop(0.35, 'rgba(192, 132, 252, 0.55)');
    bladeAura.addColorStop(0.7, 'rgba(126, 34, 206, 0.25)');
    bladeAura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bladeAura;
    ctx.beginPath();
    ctx.arc(8, -24, 52, 0, Math.PI * 2);
    ctx.fill();

    // Netherite Blade Body (Matte obsidian charcoal black)
    ctx.fillStyle = '#18181b';
    ctx.fillRect(5.5, -46, 7, 46);
    // Left shadow bevel (Abyssal pure black)
    ctx.fillStyle = '#09090b';
    ctx.fillRect(5.5, -46, 3, 46);
    // Right sharp razor edge (Radiant purple shine)
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(10.5, -46, 2, 46);
    // Central fuller ridge pulsing with purple energy
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(8.2, -44, 1.6, 42);

    // Stepped Blade Tip pointing into the heavens
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.moveTo(5.5, -46);
    ctx.lineTo(9, -57);
    ctx.lineTo(12.5, -46);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.moveTo(6.5, -46);
    ctx.lineTo(9, -55);
    ctx.lineTo(11.5, -46);
    ctx.closePath();
    ctx.fill();

    // Radiant purple gleam at tip
    ctx.fillStyle = '#e879f9';
    ctx.beginPath();
    ctx.moveTo(9, -55);
    ctx.lineTo(11.5, -46);
    ctx.lineTo(9.5, -46);
    ctx.closePath();
    ctx.fill();

    // Heavy Netherite Crossguard
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-1, 0, 20, 5.5);
    ctx.fillStyle = '#27272a';
    ctx.fillRect(0, 1, 18, 3.5);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(2, 1.5, 14, 2);
    // Guard gem studs
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(8, 1, 2, 3);
    ctx.fillRect(0.5, 1.5, 2, 2);
    ctx.fillRect(15.5, 1.5, 2, 2);

    // Hilt Grip with purple crying obsidian bindings
    ctx.fillStyle = '#09090b';
    ctx.fillRect(7, 5.5, 4, 8);
    ctx.fillStyle = '#7e22ce';
    ctx.fillRect(7, 7.5, 4, 1.5);
    ctx.fillRect(7, 10.5, 4, 1.5);

    // Pommel with crying obsidian purple gem
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(9, 16.5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(7.5, 15, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8, 15.5, 1.5, 1.5);

    // Floating purple star sparkles around blade
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(11, -38, 2, 2);
    ctx.fillRect(6, -26, 2, 2);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(12, -18, 2.5, 2.5);
    ctx.fillRect(4, -34, 2, 2);

    ctx.restore();

    ctx.restore(); // end hero translate

    // 5. Cheering Baby Chick Companions bouncing with joy on the summit
    const chick1X = summitX - 58;
    const chick2X = summitX + 58;
    const chick1Y = summitY - 4 - Math.abs(Math.sin(time * 6) * 14);
    const chick2Y = summitY - 4 - Math.abs(Math.cos(time * 6) * 14);

    // Left chick (Rooster Baby Chick cheering)
    ctx.save();
    ctx.translate(chick1X, chick1Y);
    this.renderCharacterModel(ctx, 0, 0, 'rooster', 'baby', 'none', 'none', {
      facing: 'right',
      scale: 0.9,
      time: time + 1,
      isMoving: true,
      walkAnimTimer: time * 2,
    });
    // Party cone hat!
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.lineTo(0, -26);
    ctx.lineTo(4, -14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Right chick (Hen Baby Chick cheering)
    ctx.save();
    ctx.translate(chick2X, chick2Y);
    this.renderCharacterModel(ctx, 0, 0, 'hen', 'baby', 'none', 'none', {
      facing: 'left',
      scale: 0.9,
      time: time + 2,
      isMoving: true,
      walkAnimTimer: time * 2,
    });
    // Party cone hat!
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.lineTo(0, -26);
    ctx.lineTo(4, -14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 6. Confetti Shower
    const confettiColors = ['#f43f5e', '#38bdf8', '#facc15', '#a855f7', '#22c55e', '#ffffff'];
    for (let c = 0; c < 36; c++) {
      const cx = (Math.sin(c * 99 + time * 0.8) * 0.5 + 0.5) * w;
      const cy = ((time * 80 + c * 35) % (h * 0.85));
      ctx.fillStyle = confettiColors[c % confettiColors.length];
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 4 + c);
      ctx.fillRect(-3, -2, 6, 4);
      ctx.restore();
    }

    // 7. Firework Bursts in the sky
    const fwColors = ['#facc15', '#ec4899', '#38bdf8', '#4ade80'];
    for (let fw = 0; fw < 3; fw++) {
      const fProgress = (time * 0.7 + fw * 0.33) % 1;
      const fX = w * (0.2 + fw * 0.3);
      const fY = h * (0.18 + (fw % 2) * 0.12);
      const fColor = fwColors[fw % fwColors.length];

      if (fProgress < 0.8) {
        const radius = fProgress * 55;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - fProgress * 1.2);
        ctx.fillStyle = fColor;
        for (let s = 0; s < 12; s++) {
          const sAngle = (s / 12) * Math.PI * 2;
          const px = fX + Math.cos(sAngle) * radius;
          const py = fY + Math.sin(sAngle) * radius;
          ctx.fillRect(px - 2, py - 2, 4, 4);
        }
        ctx.restore();
      }
    }

    // 8. Epic Cinematic Overlay: Title, "You Did It!" sign, "Thanks for Playing" sign & Return Button
    ctx.save();
    ctx.textAlign = 'center';

    // Title banner: "★ VICTORY OF THE ROOST ★" (crisp pixel drop shadow, zero shadowBlur)
    ctx.font = '900 24px "Silkscreen", monospace';
    ctx.fillStyle = '#000000';
    ctx.fillText("★ VICTORY OF THE ROOST ★", w / 2 + 2, Math.max(30, h * 0.105) + 2);
    ctx.fillStyle = '#fef08a';
    ctx.fillText("★ VICTORY OF THE ROOST ★", w / 2, Math.max(30, h * 0.105));

    // Sign replacing "All 30 Stages...": "You Did It!"
    const didItW = Math.min(220, w - 24);
    const didItH = 34;
    const didItX = (w - didItW) / 2;
    const didItY = Math.max(56, h * 0.155);

    // Pixel shadow
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(didItX + 3, didItY + 3, didItW, didItH);

    // Wooden / gold frame
    ctx.fillStyle = '#78350f';
    ctx.fillRect(didItX, didItY, didItW, didItH);

    // Gold highlight border
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(didItX + 2, didItY + 2, didItW - 4, didItH - 4);

    // Dark sign plate
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(didItX + 4, didItY + 4, didItW - 8, didItH - 8);

    // Corner pixel rivets
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(didItX + 6, didItY + 6, 3, 3);
    ctx.fillRect(didItX + didItW - 9, didItY + 6, 3, 3);
    ctx.fillRect(didItX + 6, didItY + didItH - 9, 3, 3);
    ctx.fillRect(didItX + didItW - 9, didItY + didItH - 9, 3, 3);

    // "You Did It!" text
    ctx.font = '700 15px "Silkscreen", monospace';
    ctx.fillStyle = '#000000';
    ctx.fillText("You Did It!", w / 2 + 1, didItY + 24);
    ctx.fillStyle = '#fde047';
    ctx.fillText("You Did It!", w / 2, didItY + 23);

    // Down sign: "Thanks for Playing" (Epilogue removed)
    const thanksW = Math.min(290, w - 24);
    const thanksH = 38;
    const thanksX = (w - thanksW) / 2;
    const thanksY = Math.min(h - 100, h * 0.80);

    // Outer pixel shadow
    ctx.fillStyle = '#090d16';
    ctx.fillRect(thanksX + 4, thanksY + 4, thanksW, thanksH);

    // Wooden / gold border
    ctx.fillStyle = '#92400e';
    ctx.fillRect(thanksX, thanksY, thanksW, thanksH);

    // Inner gold bevel
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(thanksX + 2, thanksY + 2, thanksW - 4, thanksH - 4);

    // Deep slate plate
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(thanksX + 4, thanksY + 4, thanksW - 8, thanksH - 8);

    // Corner rivets
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(thanksX + 7, thanksY + 7, 3, 3);
    ctx.fillRect(thanksX + thanksW - 10, thanksY + 7, 3, 3);
    ctx.fillRect(thanksX + 7, thanksY + thanksH - 10, 3, 3);
    ctx.fillRect(thanksX + thanksW - 10, thanksY + thanksH - 10, 3, 3);

    // "Thanks for Playing" text
    ctx.font = '700 14px "Silkscreen", monospace';
    ctx.fillStyle = '#0284c7';
    ctx.fillText("★ Thanks for Playing ★", w / 2 + 1, thanksY + 25);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText("★ Thanks for Playing ★", w / 2, thanksY + 24);

    // Sign button right below: "TAP SCREEN TO RETURN TO MENU" (only once celebration has finished!)
    if (progress >= 0.85) {
      const btnW = Math.min(340, w - 24);
      const btnH = 38;
      const btnX = (w - btnW) / 2;
      const btnY = thanksY + thanksH + 10;

      const pulse = Math.sin(time * 5) * 2;

      // Button pixel shadow
      ctx.fillStyle = '#020617';
      ctx.fillRect(btnX + 4, btnY + 4, btnW, btnH);

      // Button pixel frame (emerald arcade)
      ctx.fillStyle = '#047857';
      ctx.fillRect(btnX, btnY, btnW, btnH);

      // Top/left highlight
      ctx.fillStyle = '#34d399';
      ctx.fillRect(btnX + 2, btnY + 2, btnW - 4, 3);
      ctx.fillRect(btnX + 2, btnY + 2, 3, btnH - 4);

      // Bottom/right shadow
      ctx.fillStyle = '#065f46';
      ctx.fillRect(btnX + 2, btnY + btnH - 5, btnW - 4, 3);
      ctx.fillRect(btnX + btnW - 5, btnY + 2, 3, btnH - 4);

      // Button body
      ctx.fillStyle = '#064e3b';
      ctx.fillRect(btnX + 5, btnY + 5, btnW - 10, btnH - 10);

      // Button text
      ctx.font = '700 11px "Silkscreen", monospace';
      ctx.fillStyle = '#000000';
      ctx.fillText("▶ TAP SCREEN TO RETURN TO MENU ◀", w / 2 + 1, btnY + 25 + pulse * 0.4);
      ctx.fillStyle = '#fef08a';
      ctx.fillText("▶ TAP SCREEN TO RETURN TO MENU ◀", w / 2, btnY + 24 + pulse * 0.4);
    }

    ctx.restore();
  }

  // --- Biome-Specific Ambient Atmospheric Effects (Subtle, Non-Weather Environmental Life) ---

  public renderBiomeAmbientEffects(
    theme: LevelConfig['theme'],
    camera: Camera,
    time: number,
    isSkyBlue = false
  ) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const wrap = (val: number, span: number) => ((val % span) + span) % span;

    ctx.save();

    if (theme === 'jungle') {
      // Soft emerald dappled canopy sunbeams (gradient-free translucent polygons for max FPS)
      ctx.fillStyle = 'rgba(134, 239, 172, 0.045)';
      for (let i = 0; i < 3; i++) {
        const beamX = wrap(i * 340 - camera.x * 0.14 + Math.sin(time * 0.35 + i) * 18, w + 260) - 130;
        ctx.beginPath();
        ctx.moveTo(beamX, 0);
        ctx.lineTo(beamX + 64, 0);
        ctx.lineTo(beamX + 150, h * 0.78);
        ctx.lineTo(beamX + 52, h * 0.78);
        ctx.closePath();
        ctx.fill();
      }

      // Bioluminescent 8-bit jungle fireflies (crisp 2-layer pixel halo, zero radial gradients!)
      for (let i = 0; i < 14; i++) {
        const seed = i * 97.3;
        const baseX = Math.round(wrap(seed * 23 - camera.x * (0.28 + (i % 3) * 0.12) + Math.sin(time * (0.7 + (i % 4) * 0.2) + seed) * 28, w + 80) - 40);
        const baseY = Math.round(95 + ((i * 53) % Math.max(120, h - 170)) + Math.cos(time * (0.9 + (i % 3) * 0.25) + seed) * 16);
        const pulse = 0.28 + 0.72 * Math.max(0, Math.sin(time * (2.2 + (i % 4) * 0.55) + seed));
        const haloSz = pulse > 0.65 ? 8 : 6;
        const halfHalo = haloSz >> 1;

        ctx.fillStyle = `rgba(132, 204, 22, ${(0.24 * pulse).toFixed(2)})`;
        ctx.fillRect(baseX - halfHalo, baseY - halfHalo, haloSz, haloSz);
        ctx.fillStyle = `rgba(254, 249, 195, ${(0.88 * pulse).toFixed(2)})`;
        ctx.fillRect(baseX - 1, baseY - 1, 2, 2);
      }

      // Gentle tumbling 8-bit jungle leaves (zero per-leaf save/rotate/ellipse overhead)
      for (let i = 0; i < 5; i++) {
        const lx = Math.round(wrap(i * 210 - camera.x * 0.45 + time * (16 + i * 3) + Math.sin(time * 1.8 + i) * 24, w + 60) - 30);
        const ly = Math.round(wrap(i * 118 + time * (14 + (i % 3) * 4), h - 70));
        const wide = Math.sin(time * 3.2 + i * 1.4) >= 0;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(34, 197, 94, 0.56)' : 'rgba(101, 163, 13, 0.52)';
        ctx.fillRect(lx - (wide ? 4 : 2), ly - (wide ? 2 : 4), wide ? 8 : 4, wide ? 4 : 8);
      }
    } else if (theme === 'storm' || theme === 'snowy') {
      // Subtle high-altitude aurora shimmer curtains along the upper arctic horizon
      for (let band = 0; band < 2; band++) {
        const yBase = 48 + band * 26;
        ctx.fillStyle = band === 0 ? 'rgba(56, 189, 248, 0.065)' : 'rgba(167, 139, 250, 0.055)';
        ctx.beginPath();
        ctx.moveTo(0, yBase + 32);
        for (let x = 0; x <= w; x += 48) {
          const wave = Math.sin(x * 0.008 + time * (0.55 + band * 0.2) + band * 2.1) * 12;
          ctx.lineTo(x, yBase + wave);
        }
        ctx.lineTo(w, yBase + 32);
        ctx.closePath();
        ctx.fill();
      }

      // Delicate twinkling 4-point frost crystal glints (crystalline diamond dust, NOT a snowstorm)
      for (let i = 0; i < 16; i++) {
        const seed = i * 73.1;
        const gx = wrap(seed * 19 - camera.x * (0.22 + (i % 3) * 0.08) + Math.sin(time * 0.5 + seed) * 14, w + 40) - 20;
        const gy = 60 + ((i * 61) % Math.max(120, h - 140)) + Math.cos(time * 0.65 + seed) * 8;
        const twinkle = Math.max(0, Math.sin(time * (2.6 + (i % 4) * 0.65) + seed));
        if (twinkle < 0.2) continue;
        const alpha = (twinkle - 0.2) * 0.85;
        const arm = 2 + twinkle * 3;
        ctx.fillStyle = i % 3 === 0
          ? `rgba(186, 230, 253, ${alpha.toFixed(2)})`
          : `rgba(248, 250, 252, ${alpha.toFixed(2)})`;
        ctx.fillRect(Math.round(gx - arm), Math.round(gy), Math.round(arm * 2 + 1), 1.2);
        ctx.fillRect(Math.round(gx), Math.round(gy - arm), 1.2, Math.round(arm * 2 + 1));
      }
    } else if (theme === 'fields' && !isSkyBlue) {
      // Cursed Boss Lair: glowing volcanic hearth embers rising slowly across the arena
      for (let i = 0; i < 10; i++) {
        const seed = i * 67.7;
        const ex = wrap(seed * 21 - camera.x * 0.35 + Math.sin(time * (1.2 + (i % 3) * 0.4) + seed) * 22, w + 40) - 20;
        const ey = h - wrap(seed * 17 + time * (24 + (i % 5) * 8), h + 40) + 10;
        const flicker = 0.45 + 0.55 * Math.sin(time * 7 + seed);
        const sz = i % 4 === 0 ? 3 : 2;

        ctx.fillStyle = i % 3 === 0
          ? `rgba(253, 224, 71, ${(0.78 * flicker).toFixed(2)})`
          : `rgba(249, 115, 22, ${(0.72 * flicker).toFixed(2)})`;
        ctx.fillRect(Math.round(ex), Math.round(ey), sz, sz);
      }
    } else if (theme === 'desert') {
      // Warm drifting Sahara sand motes & golden desert sun haze (gradient-free translucent beams)
      ctx.fillStyle = 'rgba(253, 224, 71, 0.05)';
      for (let i = 0; i < 2; i++) {
        const beamX = wrap(180 + i * 420 - camera.x * 0.08, w + 320) - 140;
        ctx.beginPath();
        ctx.moveTo(beamX, 0);
        ctx.lineTo(beamX + 90, 0);
        ctx.lineTo(beamX + 210, h * 0.78);
        ctx.lineTo(beamX + 80, h * 0.78);
        ctx.closePath();
        ctx.fill();
      }
      for (let i = 0; i < 20; i++) {
        const seed = i * 59.3;
        const sx = wrap(seed * 27 - camera.x * (0.35 + (i % 3) * 0.1) - time * (38 + (i % 5) * 14), w + 60) - 30;
        const sy = 90 + ((i * 49) % Math.max(120, h - 130)) + Math.sin(time * 2.2 + seed) * 10;
        const alpha = 0.25 + 0.35 * Math.abs(Math.sin(time * 2.8 + seed));
        ctx.fillStyle = i % 2 === 0
          ? `rgba(253, 230, 138, ${alpha.toFixed(2)})`
          : `rgba(245, 158, 11, ${(alpha * 0.9).toFixed(2)})`;
        ctx.fillRect(Math.round(sx), Math.round(sy), i % 3 === 0 ? 4 : 2, 2);
      }
    } else if (theme === 'coast') {
      // Sparkling ocean mist glints & breezy sea spray
      for (let i = 0; i < 16; i++) {
        const seed = i * 71.9;
        const sx = wrap(seed * 23 - camera.x * (0.28 + (i % 3) * 0.08) - time * (22 + (i % 4) * 8), w + 60) - 30;
        const sy = 110 + ((i * 53) % Math.max(120, h - 140)) + Math.cos(time * 1.9 + seed) * 12;
        const glint = 0.28 + 0.5 * Math.max(0, Math.sin(time * 3.1 + seed));
        ctx.fillStyle = i % 3 === 0
          ? `rgba(186, 230, 253, ${glint.toFixed(2)})`
          : `rgba(255, 255, 255, ${(glint * 0.85).toFixed(2)})`;
        ctx.fillRect(Math.round(sx), Math.round(sy), 3, 2);
      }
    } else if (theme === 'swamp') {
      // Distant ambient bayou fireflies & bioluminescent sparks (interactive frog prey bugs render in world layer!)
      for (let i = 0; i < 2; i++) {
        const seed = i * 83.7 + 19;
        const fx = wrap(seed * 31 - camera.x * (0.28 + (i % 2) * 0.08) + Math.sin(time * (0.9 + (i % 2) * 0.2) + seed) * 44, w + 100) - 50;
        const fy = 62 + i * 48 + Math.sin(time * (1.4 + i * 0.35) + seed) * 16;
        ctx.save();
        ctx.translate(fx, fy);
        if (Math.cos(time * 0.9 + seed) < 0) ctx.scale(-1, 1);
        this.drawFireflySprite(ctx, time + i * 0.7, 0.74, i % 3);
        ctx.restore();
      }
      for (let i = 0; i < 10; i++) {
        const seed = i * 67.3;
        const fx = wrap(seed * 29 - camera.x * (0.24 + (i % 3) * 0.07) + Math.sin(time * 0.8 + seed) * 26, w + 80) - 40;
        const fy = 85 + ((i * 51) % Math.max(120, h - 135)) + Math.sin(time * (1.4 + (i % 4) * 0.35) + seed) * 16;
        const pulse = 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(time * (2.6 + (i % 3) * 0.9) + seed), 2);
        ctx.fillStyle = `rgba(190, 242, 100, ${(pulse * 0.26).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(254, 249, 195, ${(pulse * 0.94).toFixed(2)})`;
        ctx.fillRect(Math.round(fx - 1), Math.round(fy - 1), 2.5, 2.5);
      }
      // Single high distant soaring dragonfly silhouette
      const dSeed = 97.1 + 12;
      const dx = wrap(dSeed * 41 - camera.x * 0.35 + Math.sin(time * 0.9) * 85, w + 120) - 60;
      const dy = 72 + Math.cos(time * 2.1 + dSeed) * 14;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(Math.cos(time * 0.9) >= 0 ? 0.45 : -0.45);
      this.drawDragonflySprite(ctx, time + 0.45, 0.82, 1);
      ctx.restore();
    } else if (theme === 'wasteland') {
      // Drifting bioluminescent cyan & violet alien wasteland dust spores
      for (let i = 0; i < 20; i++) {
        const seed = i * 71.3;
        const sx = wrap(seed * 25 - camera.x * (0.2 + (i % 3) * 0.08) + Math.sin(time * 0.7 + seed) * 32 - time * (10 + (i % 4) * 5), w + 60) - 30;
        const sy = 50 + ((i * 53) % Math.max(120, h - 110)) + Math.cos(time * 1.1 + seed) * 14;
        const glow = 0.25 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(time * (1.8 + (i % 3) * 0.6) + seed), 2);
        ctx.fillStyle = i % 3 === 0
          ? `rgba(192, 132, 252, ${(glow * 0.75).toFixed(2)})`
          : `rgba(103, 232, 249, ${(glow * 0.75).toFixed(2)})`;
        ctx.fillRect(Math.round(sx), Math.round(sy), i % 4 === 0 ? 3 : 2, i % 4 === 0 ? 3 : 2);
      }
    } else {
      // Plains / Coop / Trail / Juvenile / Restored Green Fields: warm sunlight beams, golden pollen & drifting petals/dandelions
      ctx.fillStyle = 'rgba(254, 249, 195, 0.045)';
      for (let i = 0; i < 2; i++) {
        const beamX = wrap(120 + i * 440 - camera.x * 0.1, w + 300) - 120;
        ctx.beginPath();
        ctx.moveTo(beamX, 0);
        ctx.lineTo(beamX + 82, 0);
        ctx.lineTo(beamX + 190, h * 0.72);
        ctx.lineTo(beamX + 70, h * 0.72);
        ctx.closePath();
        ctx.fill();
      }

      // Floating sunlit pollen motes & fluffy dandelion seeds
      for (let i = 0; i < 14; i++) {
        const seed = i * 83.4;
        const mx = wrap(seed * 19 - camera.x * (0.25 + (i % 3) * 0.09) + time * (10 + (i % 4) * 3.5), w + 50) - 25;
        const my = 80 + ((i * 57) % Math.max(120, h - 155)) + Math.sin(time * (1.1 + (i % 3) * 0.3) + seed) * 14;
        const glowAlpha = 0.32 + 0.38 * Math.sin(time * 2.1 + seed);

        if (theme === 'fields' && isSkyBlue && i % 3 === 0) {
          // Restored sanctuary floating flower petals
          const petalColors = ['rgba(251, 113, 133, 0.65)', 'rgba(253, 224, 71, 0.68)', 'rgba(255, 255, 255, 0.65)'];
          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(time * 1.4 + seed);
          ctx.fillStyle = petalColors[i % petalColors.length];
          ctx.fillRect(-2.5, -1.5, 5, 3);
          ctx.restore();
        } else if (i % 4 === 0) {
          // Fluffy dandelion seed puff
          ctx.fillStyle = `rgba(255, 255, 255, ${(glowAlpha + 0.15).toFixed(3)})`;
          ctx.fillRect(Math.round(mx - 1), Math.round(my - 1), 3, 2);
          ctx.fillStyle = `rgba(254, 240, 138, ${glowAlpha.toFixed(3)})`;
          ctx.fillRect(Math.round(mx), Math.round(my + 1), 1, 2);
        } else {
          // Warm golden sunlit pollen mote
          ctx.fillStyle = `rgba(254, 240, 138, ${glowAlpha.toFixed(3)})`;
          ctx.fillRect(Math.round(mx), Math.round(my), 2, 2);
        }
      }
    }

    ctx.restore();
  }

  // --- Particles & Floating Text ---

  public renderParticles(particles: Particle[], camera: Camera) {
    if (particles.length === 0) return;
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const sx = p.x - camera.x;
      const sy = p.y - camera.y;
      if (sx < -20 || sx > cw + 20 || sy < -20 || sy > ch + 20) continue;

      const sz = Math.max(2, Math.round(p.size));
      const px = Math.round(sx - sz / 2);
      const py = Math.round(sy - sz / 2);
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      // Crisp 1px ink-black cartoon outline around every particle
      ctx.fillStyle = '#09090b';
      ctx.fillRect(px - 1, py - 1, sz + 2, sz + 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(px, py, sz, sz);
    }
    ctx.restore();
  }

  public renderFloatingTexts(texts: FloatingText[], camera: Camera) {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = '700 12px "Silkscreen", monospace';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';

    texts.forEach(ft => {
      const sx = ft.x - camera.x;
      const sy = ft.y - camera.y;
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 3.5;
      ctx.strokeText(ft.text, sx, sy);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, sx, sy);
    });
    ctx.restore();
  }

  // ═══════════════════════════════════════════════════════════════════════
  // WORLD 7: THE DESERT LANDS (Background, Falcon, Shield-Snatch, Sand Cats, Bones)
  // ═══════════════════════════════════════════════════════════════════════

  private renderDesertBackground(camera: Camera, time: number, _levelId: number = 31) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // 1. Sun-drenched Sahara Sky Gradient (cached)
    ctx.fillStyle = this.getCachedLinearGrad(
      `sky_desert_${h}`,
      0, 0, 0, h,
      [[0, '#0284c7'], [0.28, '#38bdf8'], [0.58, '#fcd34d'], [0.84, '#fb923c'], [1, '#ea580c']]
    );
    ctx.fillRect(0, 0, w, h);

    // 2. Blazing Desert Sun with pulsing mirage halo
    const sunX = w * 0.78;
    const sunY = 86;
    ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 78 + Math.sin(time * 2.2) * 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 50, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // 3. Distant Ancient Pyramids & Red Sandstone Mesas (Parallax 0.12) with crisp black cartoon outlines
    const p1 = -(camera.x * 0.12) % 900;
    for (let x = p1 - 900; x < w + 900; x += 900) {
      // Great Pyramid with sunlit face & chiseled sandstone masonry courses
      ctx.fillStyle = '#b43d0b';
      ctx.beginPath();
      ctx.moveTo(x + 120, h - 130);
      ctx.lineTo(x + 250, h - 295);
      ctx.lineTo(x + 380, h - 130);
      ctx.closePath();
      ctx.fill();
      // Lit face
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(x + 250, h - 295);
      ctx.lineTo(x + 380, h - 130);
      ctx.lineTo(x + 266, h - 130);
      ctx.closePath();
      ctx.fill();
      // Golden capstone gleam
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.moveTo(x + 250, h - 295);
      ctx.lineTo(x + 271, h - 268);
      ctx.lineTo(x + 252, h - 268);
      ctx.closePath();
      ctx.fill();
      // Subtle stepped limestone masonry strata across pyramid faces
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.34)';
      ctx.lineWidth = 1.4;
      for (let st = 1; st <= 6; st++) {
        const f = st / 7;
        const syLine = h - 295 + f * 165;
        ctx.beginPath();
        ctx.moveTo(x + 250 - f * 130, syLine);
        ctx.lineTo(x + 250 + f * 130, syLine);
        ctx.stroke();
      }
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x + 120, h - 130);
      ctx.lineTo(x + 250, h - 295);
      ctx.lineTo(x + 380, h - 130);
      ctx.closePath();
      ctx.stroke();

      // Smaller Companion Pyramid
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.moveTo(x + 330, h - 130);
      ctx.lineTo(x + 415, h - 235);
      ctx.lineTo(x + 500, h - 130);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(x + 415, h - 235);
      ctx.lineTo(x + 500, h - 130);
      ctx.lineTo(x + 426, h - 130);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x + 330, h - 130);
      ctx.lineTo(x + 415, h - 235);
      ctx.lineTo(x + 500, h - 130);
      ctx.closePath();
      ctx.stroke();

      // Flat-topped Desert Mesa Butte
      ctx.fillStyle = '#9a3412';
      ctx.beginPath();
      ctx.moveTo(x + 600, h - 130);
      ctx.lineTo(x + 635, h - 240);
      ctx.lineTo(x + 785, h - 240);
      ctx.lineTo(x + 820, h - 130);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(x + 638, h - 240, 144, 14);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x + 600, h - 130);
      ctx.lineTo(x + 635, h - 240);
      ctx.lineTo(x + 785, h - 240);
      ctx.lineTo(x + 820, h - 130);
      ctx.closePath();
      ctx.stroke();
    }

    // 4. Rolling Midground Golden Dunes right below the Great Pyramids (Parallax 0.28)
    const p2 = -(camera.x * 0.28) % 640;
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = p2 - 640; x <= w + 640; x += 320) {
      ctx.quadraticCurveTo(x + 160, h - 205, x + 320, h - 135);
    }
    ctx.lineTo(w + 640, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Midground Background Sand Cats & Baby Kittens roaming the pyramid-base dunes!
    this.renderDesertBackgroundSandCats(w, h, camera, time, 'mid');

    // 5. Foreground Warm Ochre Dunes & Saguaro Silhouettes (Parallax 0.45)
    const p3 = -(camera.x * 0.45) % 520;
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = p3 - 520; x <= w + 520; x += 260) {
      ctx.quadraticCurveTo(x + 130, h - 148, x + 260, h - 98);
    }
    ctx.lineTo(w + 520, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Distant Desert Cactuses & Desert Oasis Shrubs along the ochre ridge (exact Bestiary Log models!)
    let duneIdx = 0;
    for (let x = p3 - 520; x < w + 520; x += 520) {
      const cx = Math.round(x + 115);
      const cy = Math.round(h - 118);
      if (cx > -70 && cx < w + 70) {
        ctx.save();
        ctx.translate(cx, cy);
        this.drawPlantSprite(ctx, 'desert_cactus', time + duneIdx * 0.5, 0.85, duneIdx % 3, false);
        ctx.restore();
      }

      const sx = Math.round(x + 365);
      const sy = Math.round(h - 104);
      if (sx > -70 && sx < w + 70) {
        ctx.save();
        ctx.translate(sx, sy);
        this.drawPlantSprite(ctx, 'desert_oasis_shrub', time + duneIdx * 0.7, 0.96, duneIdx % 3, false);
        ctx.restore();
      }
      duneIdx++;
    }

    // Foreground Background Sand Cats, Baby Kittens & Sun-Bleached Bones on the sunlit ochre dunes (just like Sheep, Monkeys & Snowshoe Hares!)
    this.renderDesertBackgroundSandCats(w, h, camera, time, 'near');
  }

  private drawBackgroundDesertBonePile(ctx: CanvasRenderingContext2D, sx: number, sy: number, scale: number, hasMeat: boolean) {
    const s = Math.max(0.65, Math.abs(scale));
    ctx.save();
    ctx.translate(sx, sy);
    this.drawCachedOutlinedStamp(
      ctx,
      `desert_bone_${hasMeat ? 1 : 0}_${Math.round(s * 6)}`,
      Math.ceil(56 * s),
      Math.ceil(36 * s),
      Math.ceil(28 * s),
      Math.ceil(24 * s),
      (octx) => this._drawBackgroundDesertBonePile(octx, scale, hasMeat),
      Math.max(1.2, Math.min(2.0, 1.35 * Math.sqrt(s)))
    );
    ctx.restore();
  }

  private _drawBackgroundDesertBonePile(ctx: CanvasRenderingContext2D, scale: number, hasMeat: boolean) {
    ctx.save();
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(69, 26, 3, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 17, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sun-bleached femur & rib bones
    ctx.fillStyle = '#e7e0d4';
    ctx.beginPath();
    ctx.ellipse(-11, -3, 3.5, 2.5, 0, 0, Math.PI * 2);
    ctx.ellipse(11, -3, 3.5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-11, -5, 22, 3.5);

    ctx.strokeStyle = '#f5f0e6';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-7, -3); ctx.quadraticCurveTo(-9, -11, -1, -11);
    ctx.moveTo(-1, -3); ctx.quadraticCurveTo(-2, -13, 5, -12);
    ctx.moveTo(4, -3); ctx.quadraticCurveTo(4, -10, 10, -9);
    ctx.stroke();

    if (hasMeat) {
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(-1, -5, 6.2, 3.1, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.ellipse(-1, -5.4, 4.4, 2.0, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fecaca';
      ctx.fillRect(-2.5, -6.2, 2.5, 1.2);
    }
    ctx.restore();
  }

  // World 7 Background Wildlife: Autonomous Sahara Sand Cats & Baby Kittens roaming, resting & eating bone meat right on the desert pyramid dunes!
  private renderDesertBackgroundSandCats(
    w: number,
    h: number,
    camera: Camera,
    time: number,
    layer: 'mid' | 'near'
  ) {
    const ctx = this.ctx;
    const isMid = layer === 'mid';
    const parallax = isMid ? 0.28 : 0.45;
    const catScale = isMid ? 0.68 : 0.94;
    const count = isMid ? 3 : 4;
    const spacing = isMid ? 360 : 285;
    const span = count * spacing;

    const getDuneY = (screenX: number) => {
      if (isMid) {
        const period = 320;
        const p2 = -(camera.x * 0.28) % 640;
        const local = (((screenX - p2) % period) + period) % period;
        const u = local / period;
        return (h - 135) - 140 * u * (1 - u) + 12;
      } else {
        const period = 260;
        const p3 = -(camera.x * 0.45) % 520;
        const local = (((screenX - p3) % period) + period) % period;
        const u = local / period;
        return (h - 98) - 100 * u * (1 - u) + 10;
      }
    };

    for (let i = 0; i < count; i++) {
      const cycle = 21.0;
      const phase = (time + i * 5.8 + (isMid ? 3.1 : 0)) % cycle;
      const roamDir: 1 | -1 = (i % 2 === 0) ? 1 : -1;
      const roamDist = isMid ? 44 : 58;

      let activity: 'walk' | 'eat' | 'rest' = 'walk';
      let offsetX = 0;
      let facingLeft = roamDir < 0;

      if (phase < 5.5) {
        // Padding smoothly across the warm sand toward the desert bone pile
        const t = phase / 5.5;
        offsetX = roamDir * roamDist * t;
        activity = 'walk';
        facingLeft = roamDir < 0;
      } else if (phase < 11.2) {
        // Eating leftover meat from sun-bleached desert bones
        offsetX = roamDir * roamDist;
        activity = 'eat';
        facingLeft = roamDir < 0;
      } else if (phase < 16.0) {
        // Curled up resting peacefully in the desert sun
        offsetX = roamDir * roamDist * 0.85;
        activity = 'rest';
        facingLeft = roamDir < 0;
      } else {
        // Strolling back along the dune crest
        const t = (phase - 16.0) / 5.0;
        offsetX = roamDir * roamDist * 0.85 * (1 - t);
        activity = 'walk';
        facingLeft = roamDir > 0;
      }

      const anchorWorldX = i * spacing + (isMid ? 175 : 140);
      const rawBoneX = anchorWorldX + roamDir * (roamDist + (isMid ? 12 : 16)) - camera.x * parallax;
      const boneX = (((rawBoneX % span) + span) % span) - 80;
      if (boneX >= -70 && boneX <= w + 70) {
        const boneY = getDuneY(boneX);
        this.drawBackgroundDesertBonePile(ctx, boneX, boneY, catScale * 0.92, true);
      }

      const rawCatX = anchorWorldX + offsetX - camera.x * parallax;
      const cx = (((rawCatX % span) + span) % span) - 80;
      if (cx < -75 || cx > w + 75) continue;

      const cy = getDuneY(cx);

      // Subtle warm desert contact shadow beneath the sand cat
      ctx.save();
      ctx.fillStyle = 'rgba(69, 26, 3, 0.24)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 1, 13 * catScale, 3 * catScale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(cx, cy);
      this.drawSandCatSprite(
        ctx,
        time + i * 1.3,
        catScale,
        facingLeft,
        (i + (isMid ? 2 : 0)) % 4,
        false,
        activity
      );
      ctx.restore();

      // Accompanying Baby Sand Kitten staying close to parent Sand Cat!
      if (i % 2 === 0) {
        const babyOffset = activity === 'eat' ? (facingLeft ? -16 : 16) * catScale : (facingLeft ? 20 : -20) * catScale;
        const bx = cx + babyOffset;
        const by = getDuneY(bx) + 2;
        const babyFacingLeft = activity === 'eat' ? !facingLeft : facingLeft;

        ctx.save();
        ctx.fillStyle = 'rgba(69, 26, 3, 0.2)';
        ctx.beginPath();
        ctx.ellipse(bx, by + 1, 9 * catScale, 2.2 * catScale, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(bx, by);
        this.drawSandCatSprite(
          ctx,
          time * 1.2 + i * 1.9 + 0.6,
          catScale * 0.98,
          babyFacingLeft,
          (i + 1) % 4,
          true,
          activity
        );
        ctx.restore();
      }
    }
  }

  public drawFalconSprite(
    ctx: CanvasRenderingContext2D,
    _width: number,
    _height: number,
    flipLeft: boolean,
    animTime: number,
    scale: number = 1,
    variantIndex: number = 0,
    carryingShield: boolean = false,
    carryingSword: boolean = false,
    isPerched: boolean = false
  ) {
    const s = Math.max(0.75, Math.abs(scale));
    const hasLoot = carryingShield || carryingSword;
    const bw = Math.ceil((hasLoot ? 142 : 116) * s);
    const bh = Math.ceil((hasLoot ? 132 : 96) * s);
    const anchorY = Math.ceil(bh * (hasLoot ? 0.42 : 0.5));
    const thickness = Math.max(1.45, Math.min(2.4, 1.65 * Math.sqrt(s)));
    if (this.lastRenderTime > 0) {
      const fCount = isPerched ? 6 : 12;
      const period = isPerched ? (Math.PI * 2) / 2.2 : (Math.PI * 2) / 10.5;
      const norm = ((animTime % period) + period) % period;
      const frameIdx = Math.floor((norm / period) * fCount) % fCount;
      const qTime = (frameIdx / fCount) * period;
      const baseKey = `falcon_${flipLeft ? 1 : 0}_${((variantIndex % 4) + 4) % 4}_${carryingShield ? 1 : 0}_${carryingSword ? 1 : 0}_${isPerched ? 1 : 0}_${Math.round(s * 6)}`;
      ctx.save();
      if (!isPerched) ctx.translate(0, Math.sin(animTime * 10.5) * 1.4);
      this.drawCyclicOutlinedStamp(
        ctx,
        baseKey,
        frameIdx,
        fCount,
        bw,
        bh,
        Math.ceil(bw / 2),
        anchorY,
        (octx) => this._drawFalconSprite(octx, _width, _height, flipLeft, qTime, scale, variantIndex, carryingShield, carryingSword, isPerched),
        thickness
      );
      ctx.restore();
      return;
    }
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw / 2),
      anchorY,
      (octx) => this._drawFalconSprite(octx, _width, _height, flipLeft, animTime, scale, variantIndex, carryingShield, carryingSword, isPerched),
      thickness
    );
  }

  private _drawFalconSprite(
    ctx: CanvasRenderingContext2D,
    _width: number,
    _height: number,
    flipLeft: boolean,
    animTime: number,
    scale: number = 1,
    variantIndex: number = 0,
    carryingShield: boolean = false,
    carryingSword: boolean = false,
    isPerched: boolean = false
  ) {
    // Stylized Handcrafted Desert Falcons (Lanner, Peregrine, Barbary & Saker)
    const palettes = [
      { crown: '#452c1e', mantle: '#7c5338', covert: '#b07b52', covertHi: '#d6a477', primary: '#1c1917', chest: '#fef3c7', cheek: '#fffbeb', spot: '#451a03', cere: '#facc15', iris: '#d97706' },
      { crown: '#1e293b', mantle: '#475569', covert: '#64748b', covertHi: '#94a3b8', primary: '#0f172a', chest: '#f8fafc', cheek: '#ffffff', spot: '#1e293b', cere: '#fde047', iris: '#b45309' },
      { crown: '#7c2d12', mantle: '#9a3412', covert: '#c2410c', covertHi: '#fb923c', primary: '#29150b', chest: '#ffedd5', cheek: '#fff7ed', spot: '#431407', cere: '#facc15', iris: '#ea580c' },
      { crown: '#573f28', mantle: '#85603f', covert: '#b0865c', covertHi: '#d9b991', primary: '#1f160f', chest: '#fef9e7', cheek: '#fffbeb', spot: '#3f2a17', cere: '#f59e0b', iris: '#b45309' },
    ];
    const pal = palettes[Math.abs(variantIndex) % palettes.length];

    if (isPerched) {
      const breath = Math.sin(animTime * 2.2) * 0.35;
      ctx.save();
      ctx.scale(flipLeft ? -scale : scale, scale);

      // 1. Sleek Folded Barred Tail angled downward behind perch
      ctx.fillStyle = pal.mantle;
      ctx.beginPath();
      ctx.moveTo(-6, 7);
      ctx.lineTo(-17, 21);
      ctx.lineTo(-11, 23);
      ctx.lineTo(-2, 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.primary;
      ctx.fillRect(-13, 14, 5, 2);
      ctx.fillRect(-15.5, 18, 5, 2);
      ctx.fillStyle = pal.chest;
      ctx.fillRect(-16.5, 20.5, 5.5, 1.8);

      // 2. Upright Sitting Raptor Torso & Speckled Cream Breast
      ctx.fillStyle = pal.mantle;
      ctx.beginPath();
      ctx.ellipse(-1, 1 + breath, 9.5, 12.2, -0.18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.chest;
      ctx.beginPath();
      ctx.ellipse(3.4, 2.2 + breath, 6.8, 10.2, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Teardrop breast spots
      ctx.fillStyle = pal.spot;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(2.6 + (i % 2) * 2.8, -2.5 + i * 3.1 + breath, 1.15, 0.85, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Neatly Folded Wing draped cleanly over back & side
      ctx.fillStyle = pal.covert;
      ctx.beginPath();
      ctx.moveTo(-4, -7 + breath);
      ctx.quadraticCurveTo(-12.5, 0 + breath, -11, 13 + breath);
      ctx.quadraticCurveTo(-5, 12 + breath, 0.5, 3 + breath);
      ctx.quadraticCurveTo(1.5, -4 + breath, -4, -7 + breath);
      ctx.closePath();
      ctx.fill();
      // Wing shoulder highlight & dark primary tip
      ctx.fillStyle = pal.covertHi;
      ctx.beginPath();
      ctx.ellipse(-4.5, -2.5 + breath, 3.6, 5.2, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.moveTo(-11, 13 + breath);
      ctx.lineTo(-14.5, 17.5 + breath);
      ctx.lineTo(-7.5, 13 + breath);
      ctx.closePath();
      ctx.fill();

      // 4. Feathered Thighs + Golden Perched Legs & Gripping Talons
      ctx.fillStyle = pal.chest;
      ctx.beginPath();
      ctx.ellipse(-0.5, 12, 3.6, 2.6, 0, 0, Math.PI * 2);
      ctx.ellipse(4.2, 12, 3.4, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-1.8, 13.5, 2.4, 4.6);
      ctx.fillRect(3.0, 13.5, 2.4, 4.6);
      // Gripping toes & black talons
      ctx.fillStyle = '#eab308';
      ctx.fillRect(-3.2, 17.5, 5.2, 1.6);
      ctx.fillRect(1.8, 17.5, 5.2, 1.6);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-3.8, 18.2, 1.4, 1.6);
      ctx.fillRect(1.6, 18.2, 1.4, 1.6);
      ctx.fillRect(6.5, 18.2, 1.4, 1.6);

      // 5. Regal Upright Raptor Head (matching exact flying falcon crown, cheek, malar & beak)
      const hy = -12.5 + breath;
      ctx.fillStyle = pal.crown;
      ctx.beginPath();
      ctx.ellipse(2.6, hy, 6.8, 5.8, 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.covertHi;
      ctx.beginPath();
      ctx.ellipse(1.0, hy - 4.0, 4.0, 1.4, 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Crisp white cheek & throat
      ctx.fillStyle = pal.cheek;
      ctx.beginPath();
      ctx.ellipse(3.4, hy + 2.8, 4.8, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Signature dark malar moustache stripe
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.moveTo(4.2, hy + 0.2);
      ctx.lineTo(6.6, hy + 0.5);
      ctx.quadraticCurveTo(5.6, hy + 4.0, 4.4, hy + 5.2);
      ctx.lineTo(2.8, hy + 4.2);
      ctx.closePath();
      ctx.fill();

      // Golden cere & sharp hooked slate-steel beak
      ctx.fillStyle = pal.cere;
      ctx.beginPath();
      ctx.ellipse(8.8, hy + 0.1, 2.1, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(9.4, hy - 1.4);
      ctx.quadraticCurveTo(14.8, hy - 1.2, 14.3, hy + 4.1);
      ctx.quadraticCurveTo(12.2, hy + 2.0, 9.4, hy + 2.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(11.3, hy - 0.1, 1.8, 0.65, 0.22, 0, Math.PI * 2);
      ctx.fill();

      // Expressive raptor eye
      ctx.fillStyle = pal.cere;
      ctx.beginPath();
      ctx.arc(5.5, hy - 0.7, 2.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(5.7, hy - 0.7, 1.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.iris;
      ctx.beginPath();
      ctx.arc(5.7, hy - 0.7, 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.arc(5.8, hy - 0.7, 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(5.1, hy - 1.3, 0.55, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      return;
    }

    const flap = Math.sin(animTime * 10.5) * 11.5;

    ctx.save();
    ctx.scale(flipLeft ? -scale : scale, scale);

    // 1. Far Sweeping Wing (splayed dark primaries + warm scalloped covert edge)
    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.moveTo(-2, -4);
    ctx.quadraticCurveTo(-15, -15 - flap * 0.72, -28, -20 - flap);
    ctx.lineTo(-23, -14 - flap * 0.85);
    ctx.lineTo(-25, -11.5 - flap * 0.75);
    ctx.lineTo(-16, -8.5 - flap * 0.6);
    ctx.lineTo(-6, -2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.mantle;
    ctx.beginPath();
    ctx.moveTo(-2, -4);
    ctx.quadraticCurveTo(-11, -12 - flap * 0.58, -19, -15 - flap * 0.75);
    ctx.lineTo(-8, -3 - flap * 0.25);
    ctx.closePath();
    ctx.fill();

    // 2. Sculpted Barred Fan Tail Feathers
    ctx.fillStyle = pal.mantle;
    ctx.beginPath();
    ctx.moveTo(-10, -2.5);
    ctx.quadraticCurveTo(-20, -6.5, -29, -5.5);
    ctx.quadraticCurveTo(-30.5, -0.5, -29.5, 4);
    ctx.quadraticCurveTo(-19, 5, -10.5, 3.5);
    ctx.closePath();
    ctx.fill();
    // Crisp dark tail bars + cream feather tip
    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.roundRect(-18, -4.2, 2.2, 8, 1);
    ctx.roundRect(-23, -4.8, 2.2, 8.6, 1);
    ctx.roundRect(-27.5, -5, 2.6, 8.8, 1);
    ctx.fill();
    ctx.fillStyle = pal.chest;
    ctx.beginPath();
    ctx.roundRect(-29.8, -4.8, 1.8, 8.4, 0.8);
    ctx.fill();

    // 3. Aerodynamic Torso with Sunlit Gradient Mantle & Speckled Cream Breast
    const bodyGrad = ctx.createLinearGradient(0, -9, 2, 7);
    bodyGrad.addColorStop(0, pal.covertHi);
    bodyGrad.addColorStop(0.45, pal.mantle);
    bodyGrad.addColorStop(1, pal.crown);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, -1, 14.5, 7.8, -0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.chest;
    ctx.beginPath();
    ctx.ellipse(3.2, 2.1, 11.4, 5.4, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Teardrop breast markings
    ctx.fillStyle = pal.spot;
    for (let s = 0; s < 5; s++) {
      const sx = -4 + s * 3.4;
      const sy = 1.6 + (s % 2) * 1.9;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 1.35, 0.9, 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(1.5, 4.7, 1.4, 0.85, 0.2, 0, Math.PI * 2);
    ctx.ellipse(6.2, 4.3, 1.35, 0.85, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // 4. Fluffy Feathered Thighs + Articulated Golden Raptor Legs & Razor Black Talons
    ctx.fillStyle = pal.chest;
    ctx.beginPath();
    ctx.ellipse(-2, 6.2, 4.2, 3.2, 0, 0, Math.PI * 2);
    ctx.ellipse(4.5, 6.2, 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.roundRect(-3.6, 7.8, 2.7, 5, 1.2);
    ctx.roundRect(3.1, 7.8, 2.7, 5, 1.2);
    ctx.fill();
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(-3.6, 9.5, 2.7, 1);
    ctx.fillRect(3.1, 9.5, 2.7, 1);
    // Curved needle talons
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, 12.2); ctx.quadraticCurveTo(-6, 14.8, -3.2, 15.6);
    ctx.moveTo(-1, 12.2); ctx.quadraticCurveTo(0.8, 14.8, -1.5, 15.6);
    ctx.moveTo(2.5, 12.2); ctx.quadraticCurveTo(0.8, 14.8, 3.6, 15.6);
    ctx.moveTo(5.8, 12.2); ctx.quadraticCurveTo(7.5, 14.8, 5, 15.6);
    ctx.stroke();

    // 5. Expressive Storybook Raptor Head (Dark Hood, White Cheek, Signature Malar Moustache)
    ctx.fillStyle = pal.crown;
    ctx.beginPath();
    ctx.ellipse(14.2, -6.6, 7.6, 6.1, 0.1, 0, Math.PI * 2);
    ctx.fill();
    // Sunlit crown crest highlight
    ctx.fillStyle = pal.covertHi;
    ctx.beginPath();
    ctx.ellipse(12.2, -10.8, 4.6, 1.6, 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Crisp white cheek & throat
    ctx.fillStyle = pal.cheek;
    ctx.beginPath();
    ctx.ellipse(13.6, -3.4, 5.4, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Signature Peregrine malar "moustache" teardrop
    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.moveTo(15.2, -6.5);
    ctx.lineTo(17.8, -6.1);
    ctx.quadraticCurveTo(16.8, -2.2, 15.4, -0.8);
    ctx.lineTo(13.6, -1.8);
    ctx.closePath();
    ctx.fill();

    // Golden waxy cere + sharp hooked slate-steel raptor beak with tomial notch
    ctx.fillStyle = pal.cere;
    ctx.beginPath();
    ctx.ellipse(20.5, -6.6, 2.3, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(21.2, -8.2);
    ctx.quadraticCurveTo(27.2, -8, 26.8, -2.2);
    ctx.quadraticCurveTo(24.4, -4.6, 21.2, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.ellipse(23.4, -6.8, 2.1, 0.75, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Fierce Expressive Raptor Eye (golden ring, glowing amber iris, catchlight, furrowed brow)
    ctx.fillStyle = pal.cere;
    ctx.beginPath();
    ctx.arc(16.9, -7.4, 2.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(17.1, -7.4, 1.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.iris;
    ctx.beginPath();
    ctx.arc(17.1, -7.4, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(17.2, -7.4, 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(16.4, -8.1, 0.65, 0, Math.PI * 2);
    ctx.fill();
    // Sharp furrowed raptor brow
    ctx.strokeStyle = pal.primary;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(14.2, -9.6);
    ctx.lineTo(19.6, -8.4);
    ctx.stroke();

    // 6. Near Scalloped Wing (Splayed Primaries, Layered Tawny Coverts & Feather Arcs)
    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.quadraticCurveTo(-13, -17 + flap * 0.75, -28, -22 + flap);
    ctx.lineTo(-22, -16 + flap * 0.86);
    ctx.lineTo(-25.5, -14 + flap * 0.8);
    ctx.lineTo(-19, -11.5 + flap * 0.68);
    ctx.lineTo(-21, -9 + flap * 0.58);
    ctx.lineTo(-12, -8 + flap * 0.45);
    ctx.lineTo(4.5, -8 + flap * 0.35);
    ctx.lineTo(6.5, 1.2);
    ctx.closePath();
    ctx.fill();

    // Warm sunlit mantle & covert feather tiers
    ctx.fillStyle = pal.mantle;
    ctx.beginPath();
    ctx.moveTo(-3, -2);
    ctx.quadraticCurveTo(-9, -13.5 + flap * 0.56, -19.5, -16.5 + flap * 0.75);
    ctx.lineTo(4.5, -7 + flap * 0.32);
    ctx.lineTo(5.5, 0.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.covert;
    ctx.beginPath();
    ctx.moveTo(-1, -1.5);
    ctx.quadraticCurveTo(-6, -9.5 + flap * 0.4, -14, -11.5 + flap * 0.56);
    ctx.lineTo(3.5, -5 + flap * 0.22);
    ctx.closePath();
    ctx.fill();

    // Crisp scalloped feather highlight arcs across coverts
    ctx.strokeStyle = pal.covertHi;
    ctx.lineWidth = 1.1;
    for (let f = 0; f < 3; f++) {
      ctx.beginPath();
      ctx.arc(-11 + f * 5.2, -9.5 + f * 1.8 + flap * (0.48 - f * 0.1), 2.5, Math.PI * 0.15, Math.PI * 0.9);
      ctx.stroke();
    }

    // 7. Stolen Boss-Level Iron Sword clutched in the back talon during the Level 31 cutscene!
    if (carryingSword) {
      ctx.save();
      ctx.translate(-7, 17);
      ctx.rotate(-0.78 + Math.sin(animTime * 8 + 0.8) * 0.12);
      ctx.scale(0.68, 0.68);
      this._drawIronSwordBody(ctx);
      ctx.restore();
    }

    // 8. Stolen Boss-Level Royal Shield clutched in talons during the Level 31 cutscene!
    // Matches the exact Royal Shield used in the Level 30 Cockatrice Boss Fight!
    if (carryingShield) {
      ctx.save();
      ctx.translate(4, 21);
      ctx.rotate(Math.sin(animTime * 8) * 0.14);
      ctx.scale(0.95, 0.95);
      this._drawRoyalShieldBody(ctx);
      ctx.restore();
    }

    ctx.restore();
  }

  public renderDesertFalcons(falcons: DesertFalcon[], camera: Camera, time: number) {
    const ctx = this.ctx;
    falcons.forEach(f => {
      if (f.state === 'defeated') return;
      const sx = f.x - camera.x;
      const sy = f.y - camera.y;
      if (sx < -160 || sx > this.canvas.width + 160) return;

      // Subtle swoop arc without any warning badge/text
      if (f.state === 'telegraph') {
        const pulse = 0.55 + 0.45 * Math.sin(time * 22);
        const tx = f.targetX - camera.x;
        const ty = f.swoopLowY - camera.y;
        ctx.save();
        ctx.strokeStyle = `rgba(239, 68, 68, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(sx + f.width / 2, sy + f.height / 2);
        ctx.quadraticCurveTo(tx, ty + 18, tx + (f.facing === 'right' ? 140 : -140), sy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      ctx.save();
      if (f.hurtTimer > 0 && Math.floor(time * 24) % 2 === 0) {
        ctx.globalAlpha = 0.55;
      }
      ctx.translate(sx + f.width / 2, sy + f.height / 2);
      if (f.state === 'swooping' || f.state === 'hunting_snake') {
        ctx.rotate(f.facing === 'right' ? 0.24 : -0.24);
      }
      const isPerchedSitting = f.state === 'perched' && Math.hypot((f.perchX ?? f.x) - f.x, (f.perchY ?? f.y) - f.y) < 12;
      this.drawFalconSprite(
        ctx,
        f.width,
        f.height,
        f.facing === 'left',
        f.wingPhase,
        1.15,
        f.variantIndex,
        false,
        false,
        isPerchedSitting
      );
      ctx.restore();
      if (f.health < f.maxHealth) {
        this.drawEnemyHearts(ctx, sx + f.width / 2, sy - 14, f.health, f.maxHealth);
      }
    });
  }

  public renderShieldSnatchCutscene(cs: ShieldSnatchCutscene, camera: Camera, time: number) {
    if (!cs.active) return;
    const ctx = this.ctx;
    const sx = cs.falconX - camera.x;
    const sy = cs.falconY - camera.y;

    // Cinematic letterbox bars (no warning text overlays)
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(0, 0, this.canvas.width, 36);
    ctx.fillRect(0, this.canvas.height - 40, this.canvas.width, 40);

    // Draw the thieving Desert Falcon clutching the Boss-Level Royal Shield & Iron Sword!
    ctx.save();
    ctx.translate(sx, sy);
    this.drawFalconSprite(
      ctx,
      54,
      36,
      cs.falconFacing === 'left',
      time * 1.4,
      1.35,
      0,
      cs.carryingShield,
      Boolean(cs.carryingSword)
    );
    ctx.restore();
    ctx.restore();
  }

  public renderDesertBones(bones: DesertBonePile[], camera: Camera) {
    const ctx = this.ctx;
    bones.forEach(b => {
      const sx = Math.round(b.x - camera.x);
      const sy = Math.round(b.y - camera.y);
      if (sx < -70 || sx > this.canvas.width + 70) return;

      ctx.save();
      // Background sand dune mound resting cleanly behind foreground platforms
      ctx.fillStyle = '#c26d18';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 2, 34, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(69, 26, 3, 0.25)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 20, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sun-bleached realistic ribs & femur bones with crisp black cartoon outlines
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.ellipse(sx - 13, sy - 4, 5.5, 4.5, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + 13, sy - 4, 5.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(sx - 14, sy - 7.5, 28, 7);

      ctx.fillStyle = '#e7e0d4';
      ctx.beginPath();
      ctx.ellipse(sx - 13, sy - 4, 4, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + 13, sy - 4, 4, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(sx - 13, sy - 6, 26, 4);

      // Curved ivory ribs with black cartoon outline
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.moveTo(sx - 9, sy - 4); ctx.quadraticCurveTo(sx - 11, sy - 14, sx - 2, sy - 14);
      ctx.moveTo(sx - 2, sy - 4); ctx.quadraticCurveTo(sx - 3, sy - 16, sx + 6, sy - 15);
      ctx.moveTo(sx + 5, sy - 4); ctx.quadraticCurveTo(sx + 5, sy - 13, sx + 12, sy - 11);
      ctx.stroke();
      ctx.strokeStyle = '#f5f0e6';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Leftover meat scraps for Background Sand Cats & Kittens to eat!
      if (b.meatRemaining > 0) {
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.ellipse(sx - 1, sy - 6, 7.5, 3.8, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.ellipse(sx - 1, sy - 6.5, 5.5, 2.5, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fecaca';
        ctx.fillRect(sx - 3, sy - 7.5, 3, 1.5);
      }
      ctx.restore();
    });
  }

  public drawSandCatSprite(
    ctx: CanvasRenderingContext2D,
    animTime: number,
    scale: number = 1,
    flipLeft: boolean = false,
    variantIndex: number = 0,
    isBaby: boolean = false,
    activity: 'walk' | 'rest' | 'eat' = 'walk'
  ) {
    const s = Math.max(0.65, Math.abs(scale));
    const bw = Math.ceil(96 * s);
    const bh = Math.ceil(78 * s);
    const thickness = Math.max(1.3, Math.min(2.2, 1.5 * Math.sqrt(s)));
    if (this.lastRenderTime > 0) {
      const frameIdx = Math.floor((((animTime % 1.2) + 1.2) % 1.2) / 0.1);
      const qTime = frameIdx * 0.1;
      const baseKey = `sandcat_${Math.abs(variantIndex) % 4}_${flipLeft ? 1 : 0}_${isBaby ? 1 : 0}_${activity}_${Math.round(s * 6)}`;
      ctx.save();
      const strideBob = activity === 'walk' ? -Math.abs(Math.sin(animTime * 6)) * 1.2 : Math.sin(animTime * 2.6) * 0.4;
      ctx.translate(0, strideBob);
      this.drawCyclicOutlinedStamp(
        ctx,
        baseKey,
        frameIdx,
        12,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh * 0.68),
        (octx) => this._drawSandCatSprite(octx, qTime, scale, flipLeft, variantIndex, isBaby, activity),
        thickness
      );
      ctx.restore();
      return;
    }
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh * 0.68),
      (octx) => this._drawSandCatSprite(octx, animTime, scale, flipLeft, variantIndex, isBaby, activity),
      thickness
    );
  }

  private _drawSandCatSprite(
    ctx: CanvasRenderingContext2D,
    animTime: number,
    scale: number = 1,
    flipLeft: boolean = false,
    variantIndex: number = 0,
    isBaby: boolean = false,
    activity: 'walk' | 'rest' | 'eat' = 'walk'
  ) {
    // True-to-life Felis margarita (Sahara & Arabian Sand Cat) natural sandy-ochre pelts
    const palettes = [
      { coat: '#d9bc92', back: '#be9869', belly: '#faf2e1', bar: '#7c4d2b', earBack: '#a87e52', earInner: '#f3d5c5', cheekLine: '#9a4626', nose: '#b96f66', eye: '#a3e635' }, // Classic Sahara Sand Cat
      { coat: '#cfb38c', back: '#b08f66', belly: '#f7f1e3', bar: '#6e472b', earBack: '#94704a', earInner: '#eed0c2', cheekLine: '#8b3e22', nose: '#a6625a', eye: '#bef264' }, // Pale Erg Sand Cat
      { coat: '#e0b77e', back: '#c49252', belly: '#fcf5e6', bar: '#854d27', earBack: '#ad7a42', earInner: '#f5d2be', cheekLine: '#9c4121', nose: '#bd7268', eye: '#d9f99d' }, // Golden Arabian Sand Cat
      { coat: '#cbbba3', back: '#a8967c', belly: '#f6f3ed', bar: '#5c4b3c', earBack: '#8c7a63', earInner: '#ebd5cb', cheekLine: '#7d4431', nose: '#9c6860', eye: '#a3e635' }, // Silver Dune Sand Cat
    ];
    const pal = palettes[Math.abs(variantIndex) % palettes.length];
    const effScale = isBaby ? scale * 0.72 : scale;

    ctx.save();
    ctx.scale(flipLeft ? -effScale : effScale, effScale);

    // Helper: realistic Felis margarita broad head with low-set extra-wide triangular ears & reddish cheek tear streaks!
    const drawSandCatHead = (hx: number, hy: number, sleeping: boolean) => {
      const earScale = isBaby ? 1.18 : 1.0;

      // Iconic oversized low-set wide triangular Sand Cat ears (black tips, tawny backs, fluffy pale inner tufts)
      // Left/back ear
      ctx.fillStyle = pal.earBack;
      ctx.beginPath();
      ctx.moveTo(hx - 1.5, hy - 2.5);
      ctx.lineTo(hx - 7.5 * earScale, hy - 10.5 * earScale);
      ctx.lineTo(hx + 2.8, hy - 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.moveTo(hx - 6.0 * earScale, hy - 8.5 * earScale);
      ctx.lineTo(hx - 7.5 * earScale, hy - 10.5 * earScale);
      ctx.lineTo(hx - 4.2 * earScale, hy - 9.0 * earScale);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.earInner;
      ctx.beginPath();
      ctx.moveTo(hx - 1.2, hy - 3.3);
      ctx.lineTo(hx - 5.2 * earScale, hy - 8.5 * earScale);
      ctx.lineTo(hx + 1.5, hy - 5.3);
      ctx.closePath();
      ctx.fill();

      // Right/front ear
      ctx.fillStyle = pal.earBack;
      ctx.beginPath();
      ctx.moveTo(hx + 5.2, hy - 5.2);
      ctx.lineTo(hx + 12.5 * earScale, hy - 10.0 * earScale);
      ctx.lineTo(hx + 9.2, hy - 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.moveTo(hx + 10.4 * earScale, hy - 8.5 * earScale);
      ctx.lineTo(hx + 12.5 * earScale, hy - 10.0 * earScale);
      ctx.lineTo(hx + 11.2 * earScale, hy - 7.2 * earScale);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.earInner;
      ctx.beginPath();
      ctx.moveTo(hx + 5.8, hy - 4.6);
      ctx.lineTo(hx + 10.4 * earScale, hy - 8.0 * earScale);
      ctx.lineTo(hx + 8.3, hy - 2.3);
      ctx.closePath();
      ctx.fill();

      // Broad sandy feline skull with fluffy cheek tufts & sunlit crown highlight
      ctx.fillStyle = pal.coat;
      ctx.beginPath();
      ctx.ellipse(hx + 4.2, hy - 1.2, 7.1, 5.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Plush side cheek tufts
      ctx.beginPath();
      ctx.ellipse(hx + 0.8, hy + 1.2, 2.6, 1.8, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.back;
      ctx.beginPath();
      ctx.ellipse(hx + 3.5, hy - 4.6, 4.6, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Creamy-white chin & whisker muzzle pads
      ctx.fillStyle = pal.belly;
      ctx.beginPath();
      ctx.ellipse(hx + 7.4, hy + 1.4, 4.0, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Signature reddish-brown cheek tear streak sweeping down-back from outer eye corner!
      ctx.strokeStyle = pal.cheekLine;
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx + 5.0, hy - 0.6);
      ctx.quadraticCurveTo(hx + 3.2, hy + 0.8, hx + 1.0, hy + 1.9);
      ctx.stroke();

      // Luminous large emerald-gold feline eyes with dual sparkles (or peaceful sleeping lids)
      if (sleeping) {
        ctx.strokeStyle = '#292524';
        ctx.lineWidth = 1.3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(hx + 6.4, hy - 1.4, 1.9, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#1c1917';
        ctx.beginPath();
        ctx.ellipse(hx + 6.6, hy - 1.8, 2.4, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.eye;
        ctx.beginPath();
        ctx.ellipse(hx + 6.6, hy - 1.8, 1.95, 1.85, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.ellipse(hx + 6.8, hy - 1.8, 0.58, 1.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(hx + 6.0, hy - 2.5, 0.72, 0, Math.PI * 2);
        ctx.arc(hx + 7.4, hy - 1.1, 0.35, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft pink feline nose & delicate white whiskers
      ctx.fillStyle = pal.nose;
      ctx.beginPath();
      ctx.moveTo(hx + 9.2, hy - 0.1);
      ctx.lineTo(hx + 11.2, hy - 0.1);
      ctx.lineTo(hx + 10.2, hy + 1.2);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(hx + 9.4, hy + 1.2); ctx.quadraticCurveTo(hx + 11.6, hy + 0.7, hx + 14.0, hy + 0.5);
      ctx.moveTo(hx + 9.2, hy + 1.9); ctx.quadraticCurveTo(hx + 11.4, hy + 2.2, hx + 13.7, hy + 2.5);
      ctx.stroke();
    };

    if (activity === 'rest') {
      const breathe = Math.sin(animTime * 2.4) * 0.7;
      ctx.fillStyle = pal.coat;
      ctx.beginPath();
      ctx.ellipse(-2, -5.2 - breathe * 0.4, 12.8, 6.0 + breathe * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.back;
      ctx.beginPath();
      ctx.ellipse(-3, -8.6 - breathe * 0.5, 9.6, 2.5, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.belly;
      ctx.beginPath();
      ctx.ellipse(0, -1.8, 8.8, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Plush curled ringed tail with jet-black tip
      ctx.strokeStyle = pal.coat;
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-12, -3.5);
      ctx.quadraticCurveTo(-17.5, -0.8, -8.8, -0.4);
      ctx.stroke();
      ctx.fillStyle = pal.bar;
      ctx.beginPath();
      ctx.roundRect(-15.5, -3.5, 2.1, 3.2, 0.8);
      ctx.fill();
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(-8.8, -0.5, 2.0, 0, Math.PI * 2);
      ctx.fill();

      drawSandCatHead(5.5, -7.2 - breathe * 0.4, true);
    } else {
      const legStride = activity === 'walk' ? Math.sin(animTime * 8.5) * 3.2 : 0;
      const headDip = activity === 'eat' ? 5.5 + Math.abs(Math.sin(animTime * 7.5)) * 2.5 : 0;
      const tailWag = Math.sin(animTime * 4.2) * 2.6;

      // 1. Plush curved ringed tail with jet-black tip
      ctx.strokeStyle = pal.coat;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10.5, -9.5);
      ctx.quadraticCurveTo(-17.8, -13.8 + tailWag * 0.4, -22.2, -9.5 + tailWag);
      ctx.stroke();
      ctx.fillStyle = pal.bar;
      ctx.beginPath();
      ctx.roundRect(-15.6, -12.8 + tailWag * 0.3, 1.9, 3.4, 0.8);
      ctx.roundRect(-19.2, -12.2 + tailWag * 0.65, 1.9, 3.4, 0.8);
      ctx.fill();
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(-22.2, -9.5 + tailWag, 2.1, 0, Math.PI * 2);
      ctx.fill();

      // 2. Sculpted rounded back legs & furred sand paws
      ctx.fillStyle = pal.back;
      ctx.beginPath();
      ctx.roundRect(-9.6 - legStride * 0.8, -6.5, 3.6, 7.2, 1.6);
      ctx.roundRect(4.4 - legStride * 0.8, -6.5, 3.6, 7.2, 1.6);
      ctx.fill();
      ctx.fillStyle = pal.belly;
      ctx.beginPath();
      ctx.ellipse(-7.5 - legStride * 0.8, 0.2, 2.5, 1.2, 0, 0, Math.PI * 2);
      ctx.ellipse(6.5 - legStride * 0.8, 0.2, 2.5, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3. Sculpted slender desert cat torso with warm sunlit gradient & creamy belly
      const catGrad = ctx.createLinearGradient(0, -14, 0, -4);
      catGrad.addColorStop(0, pal.back);
      catGrad.addColorStop(0.55, pal.coat);
      catGrad.addColorStop(1, pal.belly);
      ctx.fillStyle = catGrad;
      ctx.beginPath();
      ctx.ellipse(-0.5, -9.2, 12.6, 5.4, 0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.belly;
      ctx.beginPath();
      ctx.ellipse(0.5, -5.8, 9.0, 2.3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft natural russet tabby flank stripes
      ctx.fillStyle = pal.bar;
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      ctx.roundRect(-6.2, -12.6, 2.2, 5.2, 1);
      ctx.roundRect(-1.6, -12.8, 2.2, 5.4, 1);
      ctx.roundRect(3.0, -12.4, 2.0, 4.8, 1);
      ctx.fill();
      ctx.globalAlpha = 1;

      // 4. Sculpted near legs with dark horizontal foreleg bars & plush creamy paws!
      ctx.fillStyle = pal.coat;
      ctx.beginPath();
      ctx.roundRect(-7.6 + legStride, -6.6, 3.8, 7.4, 1.7);
      ctx.roundRect(6.4 + legStride, -6.6, 3.8, 7.4, 1.7);
      ctx.fill();
      ctx.fillStyle = pal.bar;
      ctx.beginPath();
      ctx.roundRect(-7.6 + legStride, -5.2, 3.8, 1.3, 0.5);
      ctx.roundRect(-7.6 + legStride, -3.1, 3.8, 1.2, 0.5);
      ctx.roundRect(6.4 + legStride, -5.2, 3.8, 1.3, 0.5);
      ctx.roundRect(6.4 + legStride, -3.1, 3.8, 1.2, 0.5);
      ctx.fill();
      ctx.fillStyle = pal.belly;
      ctx.beginPath();
      ctx.ellipse(-5.3 + legStride, 0.3, 2.7, 1.3, 0, 0, Math.PI * 2);
      ctx.ellipse(8.7 + legStride, 0.3, 2.7, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();

      // 5. Storybook Sand Cat Head
      drawSandCatHead(7.5, -12.8 + headDip, false);
    }

    ctx.restore();
  }

  public renderSandCats(cats: SandCatWildlife[], camera: Camera, time: number) {
    const ctx = this.ctx;
    cats.forEach(cat => {
      const sx = cat.x - camera.x;
      const sy = cat.y - camera.y;
      if (sx < -70 || sx > this.canvas.width + 70) return;

      ctx.save();
      ctx.translate(sx, sy);

      // Soft warm sand shadow grounding the Sand Cat on the background dune shelf
      ctx.fillStyle = 'rgba(120, 53, 15, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 1.5, cat.isBaby ? 11 : 16, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Slightly scaled back for natural background depth behind foreground platforms
      this.drawSandCatSprite(
        ctx,
        cat.animTimer,
        0.92,
        cat.facing === 'left',
        cat.variantIndex,
        cat.isBaby,
        cat.state
      );

      // Gentle Zzz when resting on background dunes or subtle crumb when eating
      if (cat.state === 'rest') {
        const floatY = (time * 10) % 12;
        ctx.fillStyle = 'rgba(254, 240, 138, 0.8)';
        ctx.font = '700 7px "Silkscreen", monospace';
        ctx.fillText('z', 9, -15 - floatY);
      } else if (cat.state === 'eat' && Math.floor(time * 4) % 2 === 0) {
        ctx.fillStyle = '#fca5a5';
        ctx.fillRect(cat.facing === 'right' ? 12 : -15, -5, 2.5, 2.5);
      }
      ctx.restore();
    });
  }

  // ═══════════════════════════════════════════════════════════════════════
  // WORLD 8: PECKERIN COAST (Ocean, Axe Stump, Falling Trees, Raft, Rocks, Sharks, Seagulls)
  // ═══════════════════════════════════════════════════════════════════════

  private renderCoastBackground(camera: Camera, time: number, _levelId: number = 36) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    // Spacious wide sea horizon starting at y = 240 so the boat has over 2x vertical steering room!
    const seaTopY = Math.round(240 - camera.y);

    // 1. Clean Open Coastal Azure Sky (cached)
    const skyH = Math.max(1, seaTopY);
    ctx.fillStyle = this.getCachedLinearGrad(
      `sky_coast_${skyH}`,
      0, 0, 0, skyH,
      [[0, '#0284c7'], [0.46, '#38bdf8'], [0.82, '#bae6fd'], [1, '#fef9c3']]
    );
    ctx.fillRect(0, 0, w, seaTopY + 4);

    // Warm tropical coastal sun & trade-wind clouds above the open sea horizon
    if (seaTopY > 20) {
      const sunX = w * 0.78;
      const sunY = Math.max(36, seaTopY * 0.44);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.24)';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 58 + Math.sin(time * 2) * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#fefce8';
      ctx.beginPath();
      ctx.arc(sunX - 5, sunY - 5, 11, 0, Math.PI * 2);
      ctx.fill();

      // Fluffy trade-wind coastal clouds
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      for (let c = 0; c < 4; c++) {
        const cx = (((c * 340) + time * 8 - camera.x * 0.04) % (w + 260) + (w + 260)) % (w + 260) - 120;
        const cy = Math.max(22, seaTopY * (0.28 + (c % 2) * 0.26));
        this.drawFluffyCloud(cx, cy, 62 + (c % 2) * 18);
      }

      // Soft distant turquoise island silhouettes on the far horizon
      ctx.fillStyle = 'rgba(14, 116, 144, 0.45)';
      const islBase = -(camera.x * 0.06) % 780;
      for (let ix = islBase - 780; ix < w + 780; ix += 780) {
        ctx.beginPath();
        ctx.moveTo(ix + 120, seaTopY + 2);
        ctx.quadraticCurveTo(ix + 210, seaTopY - 38, ix + 300, seaTopY + 2);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 2. Identical Sea-Like Ocean Texture Seamlessly Extending Underneath (cached)
    ctx.fillStyle = this.getCachedLinearGrad(
      `sea_coast_${seaTopY}_${h}`,
      0, seaTopY, 0, h,
      [[0, '#0ea5e9'], [0.28, '#0284c7'], [0.7, '#0369a1'], [1, '#0c4a6e']]
    );
    ctx.fillRect(0, seaTopY, w, Math.max(0, h - seaTopY + 40));

    // Shimmering golden sunlight reflection pillar across ocean surface
    const reflX = w * 0.78;
    for (let ry = 0; ry < 5; ry++) {
      const rw = 68 - ry * 9 + Math.sin(time * 3.5 + ry) * 6;
      ctx.fillStyle = `rgba(254, 249, 195, ${(0.28 - ry * 0.045).toFixed(2)})`;
      ctx.fillRect(Math.round(reflX - rw / 2), seaTopY + 8 + ry * 14, Math.round(rw), 3.5);
    }

    // Animated whitecap wave crest ribbon (batched into 2 fillStyle passes!)
    ctx.fillStyle = '#09090b';
    for (let x = 0; x < w; x += 22) {
      const waveY = Math.sin((x + camera.x) * 0.045 + time * 4.2) * 3.5;
      ctx.fillRect(Math.round(x) - 1, Math.round(seaTopY + waveY - 3), 18, 6);
    }
    ctx.fillStyle = '#e0f2fe';
    for (let x = 0; x < w; x += 22) {
      const waveY = Math.sin((x + camera.x) * 0.045 + time * 4.2) * 3.5;
      ctx.fillRect(Math.round(x), Math.round(seaTopY + waveY - 2), 16, 4);
    }

    // Exact same glistening horizontal wave bands scrolling smoothly across the expanded sea
    for (let row = 0; row < 7; row++) {
      const rowY = seaTopY + 28 + row * 38;
      ctx.fillStyle = row % 2 === 1 ? 'rgba(125, 211, 252, 0.24)' : 'rgba(186, 230, 253, 0.16)';
      const offset = (camera.x + time * (26 + (row % 4) * 9)) % 76;
      for (let x = -offset - 76; x < w + 76; x += 76) {
        ctx.fillRect(Math.round(x), Math.round(rowY + Math.sin(time * 3 + (x + camera.x) * 0.02) * 2), 30, 3);
      }
    }
  }

  public renderCoastalWater(
    waterStartX: number,
    waterLevelY: number,
    worldWidth: number,
    camera: Camera,
    time: number
  ) {
    const ctx = this.ctx;
    const startSX = Math.max(0, waterStartX - camera.x);
    const endSX = Math.min(this.canvas.width, worldWidth - camera.x);
    if (endSX <= startSX) return;

    // Wide open sea top surface sits 145px above the center sailing lane (y = 240 for waterLevelY = 385)
    const topY = Math.round((waterLevelY - 145) - camera.y);
    const waterH = Math.max(0, this.canvas.height - topY + 40);

    ctx.save();
    // Main turquoise-to-deep-cobalt ocean body (cached gradient)
    ctx.fillStyle = this.getCachedLinearGrad(
      `water_coast_${topY}_${this.canvas.height}`,
      0, topY, 0, this.canvas.height,
      [[0, 'rgba(14, 165, 233, 0.86)'], [0.28, 'rgba(2, 132, 199, 0.92)'], [0.7, 'rgba(3, 105, 161, 0.96)'], [1, 'rgba(12, 74, 110, 0.98)']]
    );
    ctx.fillRect(startSX, topY, endSX - startSX, waterH);

    // Subtle angled aquamarine underwater sunbeams streaming into the sea
    ctx.fillStyle = 'rgba(186, 230, 253, 0.07)';
    for (let sb = 0; sb < 4; sb++) {
      const sbx = (((sb * 290) - camera.x * 0.25) % (this.canvas.width + 260) + (this.canvas.width + 260)) % (this.canvas.width + 260) - 100;
      ctx.beginPath();
      ctx.moveTo(sbx, topY);
      ctx.lineTo(sbx + 56, topY);
      ctx.lineTo(sbx - 42, topY + Math.min(waterH, 280));
      ctx.lineTo(sbx - 108, topY + Math.min(waterH, 280));
      ctx.closePath();
      ctx.fill();
    }

    // Animated whitecap wave crest ribbon along water surface (batched into 2 fillStyle passes!)
    ctx.fillStyle = '#09090b';
    for (let x = startSX; x < endSX; x += 22) {
      const waveY = Math.sin((x + camera.x) * 0.045 + time * 4.2) * 3.5;
      ctx.fillRect(Math.round(x) - 1, Math.round(topY + waveY - 3), 18, 6);
    }
    ctx.fillStyle = '#e0f2fe';
    for (let x = startSX; x < endSX; x += 22) {
      const waveY = Math.sin((x + camera.x) * 0.045 + time * 4.2) * 3.5;
      ctx.fillRect(Math.round(x), Math.round(topY + waveY - 2), 16, 4);
    }

    // Mid-depth glistening wave bands (visual cues across all wide raft steering lanes!)
    for (let row = 0; row < 6; row++) {
      const rowY = topY + 28 + row * 38;
      ctx.fillStyle = row % 2 === 1 ? 'rgba(125, 211, 252, 0.24)' : 'rgba(186, 230, 253, 0.16)';
      for (let x = startSX - ((time * (26 + (row % 4) * 9)) % 76); x < endSX; x += 76) {
        if (x + 30 < startSX) continue;
        const dx = Math.max(startSX, x);
        ctx.fillRect(Math.round(dx), Math.round(rowY + Math.sin(time * 3 + x * 0.02) * 2), 30, 3);
      }
    }

    // Swaying underwater Sea Kelp & Reef Coral along the ocean floor (exact 1:1 Bestiary Log plant!)
    const kelpStride = 155;
    const firstK = Math.floor((startSX + camera.x) / kelpStride);
    const lastK = Math.ceil((endSX + camera.x) / kelpStride);
    const floorY = this.canvas.height - 2;
    for (let k = firstK; k <= lastK; k++) {
      const kx = k * kelpStride + 55 - camera.x;
      if (kx < startSX - 35 || kx > endSX + 35) continue;
      ctx.save();
      ctx.translate(kx, floorY);
      this.drawPlantSprite(ctx, 'sea_kelp_coral', time + k * 0.65, 1.32, Math.abs(k) % 3, false);

      // Colorful real-life Sea Starfish clinging inside ONLY SOME of the ocean kelp beds!
      if (Math.abs(k * 7 + 3) % 3 === 0) {
        const kelpT = time + (Math.abs(k) % 3) * 0.72;
        const starSide = k % 2 === 0 ? -10 : 11;
        const starLift = k % 2 === 0 ? -24 : -17;
        const swayX = Math.sin(kelpT * 2.8 - (k % 2 === 0 ? 9 : 2)) * 2.6;
        ctx.save();
        ctx.translate(starSide + swayX, starLift);
        ctx.rotate((k % 2 === 0 ? -0.24 : 0.28) + Math.sin(time * 1.6 + k) * 0.05);
        this.drawStarfishSprite(ctx, time + k, 0.95, Math.abs(k) % 4);
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // ═══════════════════════════════════════════════════════════════════════
  // WORLD 9: THE SWAMP LANDS (Bayou Water, Mudbanks, Crocs, Gators, Fish & Plants)
  // ═══════════════════════════════════════════════════════════════════════

  private renderSwampBackground(camera: Camera, time: number, levelId: number = 41) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const waterTopY = Math.round(240 - camera.y);

    // 1. Misty bayou twilight sky (warm chartreuse horizon fading into deep cypress canopy green)
    const skyH = Math.max(1, waterTopY);
    const skyBucket = Math.round(skyH / 8) * 8;
    ctx.fillStyle = this.getCachedLinearGrad(
      `sky_swamp_${skyBucket}`,
      0, 0, 0, Math.max(1, skyBucket),
      [[0, '#0f291e'], [0.42, '#1f4e3d'], [0.76, '#4d7c54'], [1, '#a3b86c']]
    );
    ctx.fillRect(0, 0, w, waterTopY + 6);

    // Soft bayou moon/sun haze behind the cypress mist (zero per-frame gradient alloc!)
    const orbX = Math.round(w * 0.72 - (camera.x * 0.03) % 240);
    const orbY = Math.round(Math.max(48, waterTopY * 0.48));
    ctx.fillStyle = 'rgba(190, 242, 100, 0.09)';
    ctx.beginPath();
    ctx.arc(orbX, orbY, 108, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(217, 249, 157, 0.16)';
    ctx.beginPath();
    ctx.arc(orbX, orbY, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(254, 249, 195, 0.30)';
    ctx.beginPath();
    ctx.arc(orbX, orbY, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = levelId === 45 ? '#fde68a' : '#ecfccb';
    ctx.beginPath();
    ctx.arc(orbX, orbY, 22, 0, Math.PI * 2);
    ctx.fill();

    // 2. Distant layered bald cypress silhouettes & hanging Spanish moss curtains
    const layerSpeeds = [0.1, 0.22];
    layerSpeeds.forEach((spd, li) => {
      const stride = li === 0 ? 150 : 210;
      const start = Math.floor((camera.x * spd) / stride) - 1;
      const count = Math.ceil(w / stride) + 3;
      ctx.fillStyle = li === 0 ? 'rgba(15, 41, 30, 0.58)' : 'rgba(10, 31, 22, 0.76)';
      for (let i = 0; i < count; i++) {
        const idx = start + i;
        const hash = Math.abs(Math.sin(idx * 12.9898 + li * 78.233) * 43758.5453) % 1;
        const tx = Math.round(idx * stride - camera.x * spd + hash * 45);
        const trunkW = (li === 0 ? 16 : 24) + hash * 12;
        const canopyH = (li === 0 ? 85 : 120) + hash * 55;
        // Flared buttress trunk
        ctx.beginPath();
        ctx.moveTo(tx - trunkW * 0.9, waterTopY + 8);
        ctx.quadraticCurveTo(tx - trunkW * 0.35, waterTopY - 35, tx - trunkW * 0.3, waterTopY - canopyH);
        ctx.lineTo(tx + trunkW * 0.3, waterTopY - canopyH);
        ctx.quadraticCurveTo(tx + trunkW * 0.35, waterTopY - 35, tx + trunkW * 0.9, waterTopY + 8);
        ctx.closePath();
        ctx.fill();
        // Flat broad cypress crown
        ctx.beginPath();
        ctx.ellipse(tx, waterTopY - canopyH, 48 + hash * 28, 22 + hash * 10, 0, 0, Math.PI * 2);
        ctx.fill();
        // Hanging Spanish moss drapes swaying gently
        if (li === 1) {
          const mossSway = Math.sin(time * 1.1 + idx) * 3;
          for (let m = -2; m <= 2; m++) {
            const mx = tx + m * 18;
            const mh = 22 + ((Math.abs(idx + m) * 11) % 24);
            ctx.beginPath();
            ctx.moveTo(mx - 3, waterTopY - canopyH + 10);
            ctx.quadraticCurveTo(mx + mossSway, waterTopY - canopyH + 10 + mh * 0.55, mx + mossSway * 1.3, waterTopY - canopyH + 10 + mh);
            ctx.quadraticCurveTo(mx + 4 + mossSway, waterTopY - canopyH + 10 + mh * 0.5, mx + 3, waterTopY - canopyH + 10);
            ctx.fill();
          }
        }
      }
    });

    // Low drifting marsh mist ribbon along horizon
    ctx.fillStyle = 'rgba(217, 249, 157, 0.14)';
    for (let i = 0; i < 6; i++) {
      const mx = ((i * 260 - camera.x * 0.18 + time * (8 + (i % 3) * 3)) % (w + 320)) - 160;
      ctx.beginPath();
      ctx.ellipse(mx, waterTopY - 6 - (i % 2) * 10, 140, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Murky emerald bayou water base extending beneath
    const waterBgBucket = Math.round(waterTopY / 8) * 8;
    ctx.fillStyle = this.getCachedLinearGrad(
      `water_swamp_bg_${waterBgBucket}_${h}`,
      0, waterBgBucket, 0, h,
      [[0, '#1e4d3b'], [0.3, '#143b2e'], [0.72, '#0d2920'], [1, '#071a14']]
    );
    ctx.fillRect(0, waterTopY, w, Math.max(0, h - waterTopY + 40));

    // Gently undulating murky shoreline foam ribbon
    ctx.fillStyle = '#071510';
    for (let x = 0; x < w; x += 24) {
      const wy = Math.sin((x + camera.x) * 0.04 + time * 2.5) * 2.5;
      ctx.fillRect(Math.round(x) - 1, Math.round(waterTopY + wy - 2), 20, 5);
    }
    ctx.fillStyle = '#65a30d';
    for (let x = 0; x < w; x += 24) {
      const wy = Math.sin((x + camera.x) * 0.04 + time * 2.5) * 2.5;
      ctx.fillRect(Math.round(x), Math.round(waterTopY + wy - 1), 16, 3);
    }
  }

  public renderSwampWater(
    waterStartX: number,
    waterLevelY: number,
    worldWidth: number,
    camera: Camera,
    time: number
  ) {
    const ctx = this.ctx;
    const startSX = Math.max(0, waterStartX - camera.x);
    const endSX = Math.min(this.canvas.width, worldWidth - camera.x);
    if (endSX <= startSX) return;

    const topY = Math.round((waterLevelY - 145) - camera.y);
    const waterH = Math.max(0, this.canvas.height - topY + 40);

    ctx.save();
    const waterTopBucket = Math.round(topY / 8) * 8;
    ctx.fillStyle = this.getCachedLinearGrad(
      `water_swamp_${waterTopBucket}_${this.canvas.height}`,
      0, waterTopBucket, 0, this.canvas.height,
      [[0, 'rgba(38, 92, 64, 0.88)'], [0.3, 'rgba(22, 64, 48, 0.93)'], [0.72, 'rgba(13, 44, 34, 0.96)'], [1, 'rgba(7, 26, 20, 0.99)']]
    );
    ctx.fillRect(startSX, topY, endSX - startSX, waterH);

    // Dappled golden-lime bayou sunbeams piercing down through the canopy mist
    ctx.fillStyle = 'rgba(217, 249, 157, 0.065)';
    for (let sb = 0; sb < 4; sb++) {
      const sbx = (((sb * 310) - camera.x * 0.22) % (this.canvas.width + 280) + (this.canvas.width + 280)) % (this.canvas.width + 280) - 120;
      ctx.beginPath();
      ctx.moveTo(sbx, topY);
      ctx.lineTo(sbx + 54, topY);
      ctx.lineTo(sbx - 48, topY + Math.min(waterH, 270));
      ctx.lineTo(sbx - 110, topY + Math.min(waterH, 270));
      ctx.closePath();
      ctx.fill();
    }

    // Murky algae / moss crest line with shimmering dew highlights
    ctx.fillStyle = '#071510';
    for (let x = startSX; x < endSX; x += 24) {
      const wy = Math.sin((x + camera.x) * 0.04 + time * 2.6) * 2.5;
      ctx.fillRect(Math.round(x) - 1, Math.round(topY + wy - 2), 20, 5);
    }
    ctx.fillStyle = '#84cc16';
    for (let x = startSX; x < endSX; x += 24) {
      const wy = Math.sin((x + camera.x) * 0.04 + time * 2.6) * 2.5;
      ctx.fillRect(Math.round(x), Math.round(topY + wy - 1), 16, 3);
    }
    ctx.fillStyle = 'rgba(236, 252, 203, 0.6)';
    for (let x = startSX; x < endSX; x += 48) {
      const wy = Math.sin((x + camera.x) * 0.04 + time * 2.6) * 2.5;
      ctx.fillRect(Math.round(x + 2), Math.round(topY + wy - 1), 7, 1.4);
    }

    // Slow emerald bayou ripple bands & duckweed flecks
    for (let row = 0; row < 6; row++) {
      const rowY = topY + 30 + row * 40;
      ctx.fillStyle = row % 2 === 0 ? 'rgba(132, 204, 22, 0.16)' : 'rgba(163, 230, 53, 0.10)';
      const offset = (time * (12 + (row % 3) * 5)) % 92;
      for (let x = startSX - offset; x < endSX; x += 92) {
        if (x + 36 < startSX) continue;
        const dx = Math.max(startSX, x);
        ctx.fillRect(Math.round(dx), Math.round(rowY + Math.sin(time * 2 + x * 0.025) * 2), 34, 3);
      }
    }

    // Floating duckweed mats near the waterline
    const stride = 190;
    const firstD = Math.floor((startSX + camera.x) / stride);
    const lastD = Math.ceil((endSX + camera.x) / stride);
    for (let d = firstD; d <= lastD; d++) {
      const hash = Math.abs(Math.sin(d * 41.7) * 9999) % 1;
      const wx = d * stride + hash * 120 - camera.x;
      const wy = topY + 14 + (hash * 210);
      if (wx < startSX - 30 || wx > endSX + 30) continue;
      ctx.fillStyle = 'rgba(101, 163, 13, 0.55)';
      ctx.beginPath();
      ctx.ellipse(wx, wy, 12 + hash * 10, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(190, 242, 100, 0.45)';
      ctx.beginPath();
      ctx.arc(wx - 4, wy - 1, 2.2, 0, Math.PI * 2);
      ctx.arc(wx + 5, wy + 0.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Submerged bog reeds & tangled cypress roots along bottom
    const reedStride = 165;
    const firstR = Math.floor((startSX + camera.x) / reedStride);
    const lastR = Math.ceil((endSX + camera.x) / reedStride);
    const floorY = this.canvas.height - 2;
    for (let r = firstR; r <= lastR; r++) {
      const rx = r * reedStride + 40 - camera.x;
      if (rx < startSX - 35 || rx > endSX + 35) continue;
      ctx.save();
      ctx.translate(rx, floorY);
      this.drawPlantSprite(ctx, 'swamp_lily_cattail', time + r * 0.55, 1.15, Math.abs(r) % 3, false);
      ctx.restore();
    }
    ctx.restore();
  }

  public renderSwampIslands(islands: SwampIsland[], camera: Camera, time: number) {
    const ctx = this.ctx;
    islands.forEach((isl, idx) => {
      const sx = isl.x - camera.x;
      const sy = isl.y - camera.y;
      if (sx + isl.width < -100 || sx > this.canvas.width + 100) return;

      const cx = sx + isl.width / 2;
      const cy = sy + isl.height / 2;
      const rx = isl.width / 2;
      const ry = isl.height / 2;

      ctx.save();
      // Gentle muddy water ring around the mudbank
      const ripple = 2.5 + Math.sin(time * 2.2 + idx * 1.7) * 1.6;
      ctx.strokeStyle = 'rgba(190, 242, 100, 0.34)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, rx + ripple + 4, ry + ripple * 0.7 + 3, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Dark shoreline shadow underneath mudbank
      ctx.fillStyle = '#071a14';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 6, rx + 2, ry + 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Peat-brown mudbank ledge base
      ctx.fillStyle = '#4a3019';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Upper warm wet-mud shelf
      ctx.fillStyle = '#6b4726';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 2, rx * 0.94, ry * 0.84, 0, 0, Math.PI * 2);
      ctx.fill();

      // Lush mossy emerald turf crown (with rounded irregular lobes)
      ctx.fillStyle = '#3f6212';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 4, rx * 0.88, ry * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#65a30d';
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.08, cy - 6, rx * 0.74, ry * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sunlit moss highlight patch
      ctx.fillStyle = 'rgba(190, 242, 100, 0.35)';
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.2, cy - 8, rx * 0.38, ry * 0.24, -0.08, 0, Math.PI * 2);
      ctx.fill();

      // Stepping stones & tiny mud-bank roots
      ctx.fillStyle = '#57534e';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(cx + rx * 0.36, cy + ry * 0.16, 7, 4, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.42, cy + ry * 0.22, 5.5, 3.2, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crisp swamp grass tufts poking around the mudbank rim
      ctx.strokeStyle = '#84cc16';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (let g = 0; g < 5; g++) {
        const ang = (g / 5) * Math.PI * 2 + 0.4;
        const gx = cx + Math.cos(ang) * rx * 0.72;
        const gy = cy - 3 + Math.sin(ang) * ry * 0.58;
        const sway = Math.sin(time * 2.5 + g + idx) * 2;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx - 3 + sway, gy - 6, gx - 5 + sway, gy - 9);
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + 3 + sway, gy - 7, gx + 4 + sway, gy - 10);
        ctx.stroke();
      }

      ctx.restore();
    });
  }

  public renderSwampPlants(plants: SwampPlant[], camera: Camera, time: number, layer: 'back' | 'water') {
    const ctx = this.ctx;
    plants.forEach(p => {
      const isWater = p.kind === 'lily_pad' || p.kind === 'cattails';
      if ((layer === 'water') !== isWater) return;
      const sx = Math.round(p.x - camera.x);
      const sy = Math.round(p.y - camera.y);
      if (sx < -120 || sx > this.canvas.width + 120) return;

      ctx.save();
      ctx.translate(sx, sy);
      const sc = p.scale || 1;
      if (p.kind === 'lily_pad') {
        const bob = Math.sin(time * 2.0 + p.variant) * 1.8;
        ctx.translate(0, bob);
        // Lily pad shadow
        ctx.fillStyle = 'rgba(7, 26, 20, 0.45)';
        ctx.beginPath();
        ctx.ellipse(2, 3, 18 * sc, 9 * sc, 0, 0.25, Math.PI * 2 - 0.15);
        ctx.lineTo(2, 3);
        ctx.closePath();
        ctx.fill();
        // Rich green notched lily pad
        ctx.fillStyle = p.variant % 2 === 0 ? '#15803d' : '#16a34a';
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, 17 * sc, 8.5 * sc, 0, 0.22, Math.PI * 2 - 0.18);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Radial vein highlights
        ctx.strokeStyle = 'rgba(190, 242, 100, 0.55)';
        ctx.lineWidth = 1;
        for (const a of [1.2, 2.2, 3.1, 4.1, 5.0]) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * 13 * sc, Math.sin(a) * 6.5 * sc);
          ctx.stroke();
        }
        // Optional blooming water lily lotus flower
        if (p.variant % 2 === 0) {
          const petalCol = p.variant % 4 === 0 ? '#f472b6' : '#fef08a';
          const petalHi = p.variant % 4 === 0 ? '#fbcfe8' : '#fefce8';
          ctx.fillStyle = petalCol;
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1.0;
          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2 + Math.sin(time * 0.8 + p.variant) * 0.05;
            ctx.beginPath();
            ctx.ellipse(Math.cos(ang) * 4.5 * sc, -2 * sc + Math.sin(ang) * 2.5 * sc, 4.2 * sc, 2.2 * sc, ang, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.fillStyle = petalHi;
          ctx.beginPath();
          ctx.arc(0, -2 * sc, 2.6 * sc, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (p.kind === 'cattails') {
        this.drawPlantSprite(ctx, 'swamp_lily_cattail', time + p.variant * 0.5, sc, p.variant, false);
      } else if (p.kind === 'cypress') {
        this.drawPlantSprite(ctx, 'swamp_cypress', time + p.variant * 0.6, sc, p.variant, false);
      } else if (p.kind === 'willow') {
        this.drawPlantSprite(ctx, 'swamp_willow', time + p.variant * 0.6, sc, p.variant, false);
      } else if (p.kind === 'mangrove') {
        this.drawPlantSprite(ctx, 'swamp_mangrove', time + p.variant * 0.6, sc, p.variant, false);
      } else {
        // venus_flytrap or swamp_fern
        this.drawPlantSprite(ctx, 'swamp_flytrap', time + p.variant * 0.4, sc, p.kind === 'swamp_fern' ? 1 : 0, false);
      }
      ctx.restore();
    });
  }

  // ═══════════════════════════════════════════════════════════════════════
  // STUDIO-CRAFTED SWAMP FROGS (Bayou Bullfrog, Mossy Tree Frog, Golden Marsh Toad)
  // ═══════════════════════════════════════════════════════════════════════

  public drawSwampFrogSprite(
    ctx: CanvasRenderingContext2D,
    animTime: number,
    scale: number = 1,
    flipLeft: boolean = false,
    variantIndex: number = 0,
    pose: 'idle' | 'croaking' | 'hopping' | 'tongue' | 'swimming' = 'idle',
    croakAmount: number = 0
  ) {
    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil(54 * s);
    const bh = Math.ceil(46 * s);
    const thickness = Math.max(1.3, Math.min(2.2, 1.55 * Math.sqrt(s)));
    const safeV = ((variantIndex % 3) + 3) % 3;
    const isHopping = pose === 'hopping';
    const isSwimming = pose === 'swimming';
    const isCroaking = pose === 'croaking' || croakAmount > 0.15;
    if (this.lastRenderTime > 0 && !isCroaking) {
      const period = isSwimming ? 0.56 : isHopping ? 0.48 : 1.6;
      const frameIdx = Math.floor(((((animTime % period) + period) % period) / period) * 6) % 6;
      const qTime = (frameIdx / 6) * period;
      const pTag = isSwimming ? 's' : isHopping ? 'h' : pose === 'tongue' ? 't' : 'i';
      this.drawCyclicOutlinedStamp(
        ctx,
        `frog_${safeV}_${flipLeft ? 1 : 0}_${pTag}_${Math.round(s * 6)}`,
        frameIdx,
        6,
        bw,
        bh,
        Math.ceil(bw * 0.5),
        Math.ceil(bh * 0.7),
        (octx) => this._drawSwampFrogBody(octx, qTime, scale, flipLeft, safeV, pose, 0),
        thickness
      );
      return;
    }
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw * 0.5),
      Math.ceil(bh * 0.7),
      (octx) => this._drawSwampFrogBody(octx, animTime, scale, flipLeft, safeV, pose, croakAmount),
      thickness
    );
  }

  private _drawSwampFrogBody(
    ctx: CanvasRenderingContext2D,
    animTime: number,
    scale: number,
    flipLeft: boolean,
    variantIndex: number,
    pose: 'idle' | 'croaking' | 'hopping' | 'tongue' | 'swimming',
    croakAmount: number
  ) {
    const palettes = [
      // 0: Green Bayou Bullfrog
      { top: '#15803d', mid: '#22c55e', belly: '#fef9c3', spot: '#14532d', sac: '#fde047', eye: '#facc15', toe: '#166534' },
      // 1: Mossy Tree Frog
      { top: '#4d7c0f', mid: '#a3e635', belly: '#ecfccb', spot: '#0d9488', sac: '#d9f99d', eye: '#fb923c', toe: '#f97316' },
      // 2: Golden Marsh Toad
      { top: '#92400e', mid: '#d97706', belly: '#fef3c7', spot: '#451a03', sac: '#fde68a', eye: '#f59e0b', toe: '#78350f' },
    ];
    const pal = palettes[variantIndex];
    const breath = pose === 'idle' ? Math.sin(animTime * 4.2) * 0.55 : 0;
    const isHopping = pose === 'hopping';
    const isSwimming = pose === 'swimming';
    const kick = isSwimming ? Math.sin(animTime * ((Math.PI * 2) / 0.56)) : 0;

    ctx.save();
    ctx.scale(flipLeft ? -scale : scale, scale);

    // Back far webbed hind leg
    ctx.fillStyle = pal.top;
    if (isSwimming) {
      ctx.beginPath();
      ctx.ellipse(-11.5 - kick * 3.8, 3.2, 8.8, 2.7, -0.08 + kick * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.toe;
      ctx.beginPath();
      ctx.moveTo(-18.5 - kick * 4.2, 3.4);
      ctx.lineTo(-23.5 - kick * 4.8, 5.2 + kick * 1.4);
      ctx.lineTo(-20.5 - kick * 4.2, 1.4);
      ctx.closePath();
      ctx.fill();
    } else if (isHopping) {
      ctx.beginPath();
      ctx.ellipse(-11.5, 4.5, 8.2, 3.0, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.toe;
      ctx.beginPath();
      ctx.moveTo(-18, 6.2); ctx.lineTo(-22.5, 9.0); ctx.lineTo(-19.5, 4.2); ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(-7.8, 3.2, 6.2, 4.1, -0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Plump curved amphibian body with 3-stop dorsal gradient
    const bGrad = ctx.createLinearGradient(0, -10.5, 0, 6.5);
    bGrad.addColorStop(0, pal.top);
    bGrad.addColorStop(0.58, pal.mid);
    bGrad.addColorStop(1, pal.belly);
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.ellipse(
      0,
      isSwimming ? 0.6 : -1.2 - breath * 0.4,
      isSwimming ? 11.4 : 10.6,
      isSwimming ? 5.6 : 6.8 + breath * 0.35,
      isHopping ? -0.24 : isSwimming ? -0.02 : -0.06,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Soft creamy underbelly patch
    ctx.fillStyle = pal.belly;
    ctx.beginPath();
    ctx.ellipse(2.6, 2.8, 7.2, 2.8, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Mottled dorsal camouflage spots
    ctx.fillStyle = pal.spot;
    ctx.beginPath();
    ctx.ellipse(-4.6, -4.4, 2.1, 1.3, -0.2, 0, Math.PI * 2);
    ctx.ellipse(-0.4, -5.0, 1.7, 1.1, 0.15, 0, Math.PI * 2);
    ctx.ellipse(-6.5, -1.5, 1.4, 1.0, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Head dome sloping into snout
    const hGrad = ctx.createLinearGradient(4, -9, 10, 2);
    hGrad.addColorStop(0, pal.mid);
    hGrad.addColorStop(1, pal.top);
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.ellipse(6.8, -3.5, 6.2, 4.7, 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Inflating glowing vocal sac during croak!
    const sacR = Math.max(0, Math.min(1, croakAmount));
    if (sacR > 0.08 || pose === 'croaking') {
      const puff = pose === 'croaking' ? Math.max(0.55, sacR) : sacR;
      const sg = ctx.createRadialGradient(8.4, 1.0, 1, 8.8, 1.8, 4.8 * (0.6 + puff * 0.7));
      sg.addColorStop(0, '#fffbeb');
      sg.addColorStop(0.6, pal.sac);
      sg.addColorStop(1, pal.mid);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(8.8, 1.9, 3.6 + puff * 3.8, 2.8 + puff * 2.8, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp wide frog mouth smile line (opens slightly when flicking tongue)
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.05;
    if (pose === 'tongue') {
      ctx.fillStyle = '#9f1239';
      ctx.beginPath();
      ctx.ellipse(11.6, -2.0, 2.5, 1.6, 0.1, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(6.2, -1.6);
      ctx.quadraticCurveTo(9.8, -0.9, 12.6, -2.1);
      ctx.stroke();
    }

    // Bulging glossy eyes on top of skull with horizontal pupil & bright highlight
    for (const exOff of [3.5, 8.2]) {
      const ey = exOff < 5 ? -8.2 : -8.5;
      ctx.fillStyle = pal.top;
      ctx.beginPath();
      ctx.arc(exOff, ey, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.eye;
      ctx.beginPath();
      ctx.arc(exOff + 0.2, ey + 0.1, 2.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.ellipse(exOff + 0.45, ey + 0.15, 1.25, 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(exOff - 0.35, ey - 0.85, 0.72, 0, Math.PI * 2);
      ctx.fill();
    }

    // Front gripping leg & splayed suction toes
    ctx.fillStyle = pal.mid;
    ctx.beginPath();
    ctx.ellipse(4.8, 3.6 + (isHopping ? -1.4 : 0), 2.3, 4.4, isHopping ? -0.42 : -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.toe;
    ctx.beginPath();
    ctx.arc(5.8, 7.2 + (isHopping ? -2.2 : 0), 1.0, 0, Math.PI * 2);
    ctx.arc(7.6, 6.8 + (isHopping ? -2.6 : 0), 0.95, 0, Math.PI * 2);
    ctx.arc(4.0, 7.0 + (isHopping ? -2.0 : 0), 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Near webbed hind thigh & foot
    const legGrad = ctx.createLinearGradient(-10, -2, -2, 8);
    legGrad.addColorStop(0, pal.mid);
    legGrad.addColorStop(1, pal.top);
    ctx.fillStyle = legGrad;
    if (isSwimming) {
      ctx.beginPath();
      ctx.ellipse(-9.8 + kick * 3.4, 4.2, 8.6, 2.7, -0.14 - kick * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.toe;
      ctx.beginPath();
      ctx.moveTo(-16.5 + kick * 3.8, 4.6);
      ctx.lineTo(-21.8 + kick * 4.4, 6.6 - kick * 1.4);
      ctx.lineTo(-18.6 + kick * 3.8, 2.5);
      ctx.closePath();
      ctx.fill();
    } else if (isHopping) {
      ctx.beginPath();
      ctx.ellipse(-9.5, 5.2, 7.6, 2.8, -0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.toe;
      ctx.beginPath();
      ctx.moveTo(-15.5, 7.5); ctx.lineTo(-20.2, 10.6); ctx.lineTo(-17.4, 5.8); ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(-5.2, 3.8, 5.8, 3.6, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.toe;
      ctx.beginPath();
      ctx.ellipse(-2.0, 7.1, 4.2, 1.35, 0.05, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wet specular back sheen
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-2.2, -5.6, 3.8, 0.95, -0.12, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  public renderSwampFrogs(frogs: SwampFrog[], camera: Camera, time: number) {
    const ctx = this.ctx;
    frogs.forEach(f => {
      if (f.eaten) return;
      const sx = Math.round(f.x - camera.x);
      const sy = Math.round(f.y - camera.y);
      if (sx < -80 || sx > this.canvas.width + 80) return;

      const isSwimming = f.state === 'swimming';
      const bob = isSwimming
        ? Math.sin(time * 4.5 + f.variantIndex) * 1.4
        : f.onWater && f.state !== 'hopping'
          ? Math.sin(time * 2.0 + f.variantIndex) * 1.8
          : 0;
      const hopArc = f.state === 'hopping' ? Math.sin(f.hopProgress * Math.PI) * (f.hopIntoWater ? 34 : 28) : 0;
      const drawY = sy + bob - hopArc;

      ctx.save();
      if (isSwimming) {
        // Expanding oval ripple rings & V-shaped wake behind the swimming frog!
        const dir = f.facing === 'right' ? 1 : -1;
        const rip = (time * 1.6 + f.variantIndex * 0.37) % 1;
        ctx.strokeStyle = `rgba(187, 247, 208, ${(0.72 * (1 - rip)).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(sx, drawY + 2, (14 + rip * 18) * f.scale, (5.5 + rip * 7) * f.scale, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(224, 242, 254, 0.62)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sx - dir * 6 * f.scale, drawY + 1);
        ctx.lineTo(sx - dir * 24 * f.scale, drawY - 5 * f.scale);
        ctx.moveTo(sx - dir * 6 * f.scale, drawY + 3);
        ctx.lineTo(sx - dir * 24 * f.scale, drawY + 9 * f.scale);
        ctx.stroke();
      } else {
        // Ground/lily-pad contact shadow
        const shScale = Math.max(0.45, 1 - hopArc / 48);
        ctx.fillStyle = 'rgba(7, 26, 20, 0.36)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + bob + 5, 13 * f.scale * shScale, 4.2 * f.scale * shScale, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Gentle croak soundwave ring around vocalizing frog
      if (f.state === 'croaking' && f.croakAmount > 0.25) {
        const ringR = 14 + (1 - f.croakAmount) * 18;
        ctx.strokeStyle = `rgba(217, 249, 157, ${(f.croakAmount * 0.55).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(sx, drawY + 2, ringR * f.scale, ringR * 0.5 * f.scale, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Snappy pink tongue flicking directly toward the real flying bug!
      if (f.state === 'tongue' && f.tongueProgress > 0) {
        const ext = Math.sin(f.tongueProgress * Math.PI);
        const dir = f.facing === 'right' ? 1 : -1;
        const mouthX = sx + dir * 10 * f.scale;
        const mouthY = drawY - 2 * f.scale;
        const fullTX = f.tongueTargetX !== undefined
          ? f.tongueTargetX - camera.x
          : sx + dir * (12 * f.scale + 34);
        const fullTY = f.tongueTargetY !== undefined
          ? f.tongueTargetY - camera.y
          : drawY - 4 * f.scale - 26;
        const tx = mouthX + (fullTX - mouthX) * ext;
        const ty = mouthY + (fullTY - mouthY) * ext;
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 4.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(mouthX, mouthY);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(mouthX, mouthY);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.fillStyle = '#fda4af';
        ctx.beginPath();
        ctx.arc(tx, ty, 2.2, 0, Math.PI * 2);
        ctx.fill();
        // Draw the caught firefly or dragonfly stuck on the retracting tongue tip!
        if (f.tongueProgress >= 0.46 && f.caughtBugKind) {
          ctx.save();
          ctx.translate(tx, ty);
          if (f.caughtBugKind === 'dragonfly') {
            this.drawDragonflySprite(ctx, time, 0.72, f.caughtBugVariant ?? 0);
          } else {
            this.drawFireflySprite(ctx, time, 0.72, f.caughtBugVariant ?? 0);
          }
          ctx.restore();
        }
      }

      ctx.translate(sx, drawY + (isSwimming ? 1 : -4 * f.scale));
      this.drawSwampFrogSprite(
        ctx,
        time + f.variantIndex * 0.7,
        f.scale,
        f.facing === 'left',
        f.variantIndex,
        f.state,
        f.croakAmount
      );

      // Subtle murky swamp waterline lapping across the frog's belly while swimming
      if (isSwimming) {
        ctx.fillStyle = 'rgba(20, 83, 45, 0.56)';
        ctx.beginPath();
        ctx.ellipse(0, 5.2 * f.scale, 15.5 * f.scale, 3.8 * f.scale, 0, 0, Math.PI);
        ctx.fill();
        ctx.strokeStyle = 'rgba(187, 247, 208, 0.7)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-14 * f.scale, 3.2 * f.scale);
        ctx.quadraticCurveTo(0, 5.2 * f.scale, 14 * f.scale, 3.2 * f.scale);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  public renderSwampBugs(bugs: SwampBug[], camera: Camera, time: number) {
    const ctx = this.ctx;
    bugs.forEach(b => {
      if (b.eaten) return;
      const sx = b.x - camera.x;
      const sy = b.y - camera.y;
      if (sx < -60 || sx > this.canvas.width + 60) return;

      ctx.save();
      ctx.translate(sx, sy);
      if (b.kind === 'dragonfly') {
        ctx.rotate(b.facing === 'right' ? 0.38 : -0.38);
        this.drawDragonflySprite(ctx, time + b.phase, b.scale, b.variantIndex);
      } else {
        if (b.facing === 'left') ctx.scale(-1, 1);
        this.drawFireflySprite(ctx, time + b.phase, b.scale, b.variantIndex);
      }
      ctx.restore();
    });
  }

  public drawSwampReptileSprite(
    ctx: CanvasRenderingContext2D,
    kind: SwampReptileKind,
    animTime: number,
    scale: number = 1,
    flipLeft: boolean = false,
    variantIndex: number = 0,
    pose: 'swimming' | 'walking' | 'resting' | 'lunging' | 'tail_sweep' = 'swimming'
  ) {
    const s = Math.max(0.75, Math.abs(scale));
    const isSweep = pose === 'tail_sweep';
    const bw = Math.ceil((isSweep ? 142 : 128) * s);
    const bh = Math.ceil((isSweep ? 86 : 74) * s);
    const thickness = Math.max(1.5, Math.min(2.5, 1.75 * Math.sqrt(s)));
    const safeVariant = ((variantIndex % 3) + 3) % 3;
    if (this.lastRenderTime > 0) {
      const freq = pose === 'tail_sweep' ? 18 : pose === 'lunging' ? 14 : pose === 'walking' ? 9 : pose === 'resting' ? 1.4 : 6.2;
      const period = (Math.PI * 2) / freq;
      const norm = ((animTime % period) + period) % period;
      const frameIdx = Math.floor((norm / period) * 10) % 10;
      const qTime = (frameIdx / 10) * period;
      const baseKey = `swamprep_${kind}_${flipLeft ? 1 : 0}_${safeVariant}_${pose}_${Math.round(s * 6)}`;
      this.drawCyclicOutlinedStamp(
        ctx,
        baseKey,
        frameIdx,
        10,
        bw,
        bh,
        Math.ceil(bw * 0.52),
        Math.ceil(bh * 0.56),
        (octx) => this._drawSwampReptileSprite(octx, kind, qTime, scale, flipLeft, safeVariant, pose),
        thickness
      );
      return;
    }
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw * 0.52),
      Math.ceil(bh * 0.56),
      (octx) => this._drawSwampReptileSprite(octx, kind, animTime, scale, flipLeft, safeVariant, pose),
      thickness
    );
  }

  private _drawSwampReptileSprite(
    octx: CanvasRenderingContext2D,
    kind: SwampReptileKind,
    animTime: number,
    scale: number = 1,
    flipLeft: boolean = false,
    variantIndex: number = 0,
    pose: 'swimming' | 'walking' | 'resting' | 'lunging' | 'tail_sweep' = 'swimming'
  ) {
    const isCroc = kind === 'crocodile';
    // Handcrafted Studio Palettes matching Sharks, Wolves, Bears & Falcons!
    const palettes = isCroc
      ? [
          { top: '#3f5a2d', mid: '#5a7841', low: '#314622', belly: '#e5d4a1', bellyShade: '#bfa66d', scute: '#26381b', scuteHi: '#7c9c59', stripe: 'rgba(20, 32, 14, 0.34)', eye: '#f59e0b', gum: '#be123c' },
          { top: '#53622d', mid: '#74843d', low: '#3e4a20', belly: '#eadcb0', bellyShade: '#c2ae74', scute: '#2f3817', scuteHi: '#99ab56', stripe: 'rgba(30, 36, 12, 0.32)', eye: '#fbbf24', gum: '#e11d48' },
          { top: '#3c4f37', mid: '#576d4f', low: '#2b3a27', belly: '#d8cfb0', bellyShade: '#aea382', scute: '#202e1d', scuteHi: '#7d9674', stripe: 'rgba(18, 28, 16, 0.36)', eye: '#facc15', gum: '#9f1239' },
        ]
      : [
          { top: '#1d332a', mid: '#2f4d41', low: '#15251e', belly: '#b2c2b2', bellyShade: '#7d927e', scute: '#0e1d17', scuteHi: '#4e7565', stripe: 'rgba(7, 17, 13, 0.38)', eye: '#fde047', gum: '#be123c' },
          { top: '#24352f', mid: '#3a5047', low: '#1a2823', belly: '#bcc6bc', bellyShade: '#879687', scute: '#121d19', scuteHi: '#5b766c', stripe: 'rgba(10, 18, 15, 0.38)', eye: '#bef264', gum: '#e11d48' },
          { top: '#1e2b33', mid: '#30434e', low: '#151f26', belly: '#a8bac4', bellyShade: '#768d99', scute: '#0f171d', scuteHi: '#4e6878', stripe: 'rgba(7, 14, 19, 0.40)', eye: '#facc15', gum: '#9f1239' },
        ];
    const pal = palettes[Math.abs(variantIndex) % palettes.length];
    const s = Math.max(0.75, Math.abs(scale));
    const isSweep = pose === 'tail_sweep';
    const tailWag = isSweep
      ? Math.sin(animTime * 18) * 14.5
      : (pose === 'resting' ? Math.sin(animTime * 1.4) * 1.5 : Math.sin(animTime * (pose === 'lunging' ? 14 : 6.2)) * 5.2);
    const step = pose === 'walking' ? Math.sin(animTime * 9) * 5.2 : 0;
    const breath = pose === 'resting' ? Math.sin(animTime * 1.4) * 0.65 : 0;
    const jawOpen = pose === 'lunging'
      ? 0.44
      : isSweep
      ? 0.16 + Math.abs(Math.sin(animTime * 18)) * 0.08
      : (pose === 'resting' ? 0.02 : 0.07 + Math.sin(animTime * 6.2) * 0.02);

    octx.save();
    octx.scale(flipLeft ? -s : s, s);

    // 1. Tapered Muscular Armored Tail with Countershading & Sawtooth Crest Plates (extra whip reach during tail_sweep!)
    const tailLen = isSweep ? -57 : -48;
    const tailGrad = octx.createLinearGradient(tailLen, -8, -12, 8);
    tailGrad.addColorStop(0, isSweep ? pal.scuteHi : pal.low);
    tailGrad.addColorStop(0.55, pal.mid);
    tailGrad.addColorStop(1, pal.top);
    octx.fillStyle = tailGrad;
    octx.beginPath();
    octx.moveTo(-13, isSweep ? -7.5 : -6);
    octx.quadraticCurveTo(-31, -5.5 + tailWag * 0.48, tailLen, tailWag);
    octx.quadraticCurveTo(-32, 7.5 + tailWag * 0.52, -13, 7.5);
    octx.closePath();
    octx.fill();
    // Tail pale under-edge
    octx.fillStyle = pal.bellyShade;
    octx.beginPath();
    octx.moveTo(-14, 4);
    octx.quadraticCurveTo(-30, 5.8 + tailWag * 0.48, tailLen + 4, tailWag + 1.2);
    octx.quadraticCurveTo(-30, 7.2 + tailWag * 0.52, -14, 7.5);
    octx.closePath();
    octx.fill();
    // Sawtooth caudal ridge osteoderms
    const scuteCount = isSweep ? 6 : 5;
    for (let i = 0; i < scuteCount; i++) {
      const tx = -18 - i * (isSweep ? 6.4 : 6);
      const ty = tailWag * (i / (scuteCount + 0.3)) - 4.2 + i * 0.32;
      const th = (isSweep ? 6.4 : 5.4) - i * 0.52;
      octx.fillStyle = pal.scute;
      octx.beginPath();
      octx.moveTo(tx - 2.8, ty + 2.5);
      octx.lineTo(tx, ty - th);
      octx.lineTo(tx + 2.8, ty + 2.5);
      octx.closePath();
      octx.fill();
      octx.fillStyle = pal.scuteHi;
      octx.fillRect(tx - 0.6, ty - th + 1.4, 1.2, th * 0.65);
    }

    // 2. Back legs (tucked tightly during tail sweep spin, slightly darker for 3D depth)
    const legDrop = pose === 'walking' ? 11.5 : (pose === 'resting' ? 6.5 : isSweep ? 3.8 : 5);
    const drawLeg = (lx: number, ly: number, isFront: boolean, backShade: boolean) => {
      octx.fillStyle = backShade ? pal.low : pal.mid;
      octx.beginPath();
      octx.roundRect(lx - 4.4, ly, 8.8, legDrop, 3.5);
      octx.fill();
      if (!backShade) {
        octx.fillStyle = pal.scuteHi;
        octx.globalAlpha = 0.45;
        octx.fillRect(lx - 2.6, ly + 1.5, 2.2, legDrop * 0.55);
        octx.globalAlpha = 1;
      }
      // Webbed clawed foot with 3 sharp ivory claws
      octx.fillStyle = backShade ? pal.bellyShade : pal.belly;
      octx.beginPath();
      octx.ellipse(lx + (isFront ? 3.5 : 2.8), ly + legDrop - 1, 6.2, 2.7, 0.12, 0, Math.PI * 2);
      octx.fill();
      octx.fillStyle = '#fef9c3';
      for (const cx of [6.5, 8.4, 9.6]) {
        octx.beginPath();
        octx.moveTo(lx + cx - 1.5, ly + legDrop - 2);
        octx.lineTo(lx + cx + 0.8, ly + legDrop - 0.3);
        octx.lineTo(lx + cx - 1.2, ly + legDrop + 0.8);
        octx.closePath();
        octx.fill();
      }
    };
    drawLeg(-10 - step * 0.3, 4.5, false, true);
    drawLeg(10 + step * 0.3, 4.5, true, true);

    // 3. Heavy Countershaded Reptile Torso with Flank Bands & Wet Sheen (matches Shark craft!)
    const bodyGrad = octx.createLinearGradient(0, -11, 0, 9);
    bodyGrad.addColorStop(0, pal.top);
    bodyGrad.addColorStop(0.55, pal.mid);
    bodyGrad.addColorStop(1, pal.low);
    octx.fillStyle = bodyGrad;
    octx.beginPath();
    octx.ellipse(0, 1 + breath * 0.3, 23, (isCroc ? 8.8 : 10.6) + breath * 0.4, 0, 0, Math.PI * 2);
    octx.fill();

    // Natural banded flank blotches (distinct Croc/Gator camouflage)
    octx.fillStyle = pal.stripe;
    for (let st = -14; st <= 10; st += 6.2) {
      octx.beginPath();
      octx.moveTo(st, -6.5);
      octx.quadraticCurveTo(st - 1.5, -1.5, st + 0.8, 3.2);
      octx.lineTo(st + 3.0, 2.6);
      octx.quadraticCurveTo(st + 1.2, -1.8, st + 2.4, -6.5);
      octx.closePath();
      octx.fill();
    }

    // Crisp segmented cream/amber underbelly scute plates
    octx.fillStyle = pal.belly;
    octx.beginPath();
    octx.moveTo(-19, 3.5);
    octx.quadraticCurveTo(-4, 1.2, 19, 3.2);
    octx.quadraticCurveTo(15, isCroc ? 10.2 : 11.4, 1, isCroc ? 10.4 : 11.6);
    octx.quadraticCurveTo(-12, 9.8, -19, 3.5);
    octx.closePath();
    octx.fill();
    octx.fillStyle = pal.bellyShade;
    octx.beginPath();
    octx.ellipse(1, isCroc ? 8.6 : 9.4, 14, 1.8, 0, 0, Math.PI * 2);
    octx.fill();
    // Subtle vertical belly plate seams
    octx.strokeStyle = 'rgba(20, 28, 18, 0.25)';
    octx.lineWidth = 0.8;
    for (let bx = -12; bx <= 12; bx += 5) {
      octx.beginPath();
      octx.moveTo(bx, 3.2);
      octx.lineTo(bx + 0.4, 9.5);
      octx.stroke();
    }

    // Wet specular highlight sheen along upper flank
    octx.fillStyle = 'rgba(236, 252, 203, 0.30)';
    octx.beginPath();
    octx.ellipse(2, -4.6, 14, 1.8, 0.04, 0, Math.PI * 2);
    octx.fill();

    // Raised armored dorsal osteoderm plates (2 staggered ridges with highlight bevels)
    for (let sx = -13; sx <= 11; sx += 5.4) {
      octx.fillStyle = pal.scute;
      octx.beginPath();
      octx.moveTo(sx - 2.6, -6.2 + breath * 0.2);
      octx.lineTo(sx, -11.4 + breath * 0.3);
      octx.lineTo(sx + 2.6, -6.2 + breath * 0.2);
      octx.closePath();
      octx.fill();
      octx.fillStyle = pal.scuteHi;
      octx.beginPath();
      octx.moveTo(sx - 0.8, -6.8 + breath * 0.2);
      octx.lineTo(sx, -10.2 + breath * 0.3);
      octx.lineTo(sx + 0.8, -6.8 + breath * 0.2);
      octx.closePath();
      octx.fill();
    }

    // 4. Foreground muscular legs
    drawLeg(-12 + step * 0.45, 5.5, false, false);
    drawLeg(9 - step * 0.45, 5.5, true, false);

    // 5. Distinctive Predator Head:
    // Crocodile = longer narrow V-snout with interlocking protruding teeth
    // Alligator = chunkier broader U-snout with heavy armored brow
    const headLen = isCroc ? 29 : 23;
    const headH = isCroc ? 4.8 : 6.6;
    octx.save();
    octx.translate(18, -1.5);

    // Crimson interior throat/gums when jaws open
    if (jawOpen > 0.1) {
      octx.fillStyle = pal.gum;
      octx.beginPath();
      octx.moveTo(-2, 1.5);
      octx.lineTo(headLen - 4, 2.5 - jawOpen * 8);
      octx.lineTo(headLen - 5, 4.5 + jawOpen * 9);
      octx.lineTo(-2, 6);
      octx.closePath();
      octx.fill();
    }

    // Lower jaw with curved jaw hinge
    octx.save();
    octx.rotate(jawOpen);
    octx.fillStyle = pal.belly;
    octx.beginPath();
    octx.moveTo(-3, 2);
    octx.lineTo(headLen - 1, isCroc ? 3.2 : 4.8);
    octx.quadraticCurveTo(headLen + 2.5, 7.2, headLen - 4, 7.6);
    octx.lineTo(-3, 7.2);
    octx.closePath();
    octx.fill();
    octx.fillStyle = pal.bellyShade;
    octx.fillRect(-1, 5.4, headLen - 5, 2);
    // Ivory lower teeth (crocodile's iconic protruding 4th tooth!)
    const toothCount = isCroc ? 5 : 4;
    octx.fillStyle = '#ffffff';
    for (let t = 0; t < toothCount; t++) {
      const tx = 5 + t * (headLen - 9) / toothCount;
      const tH = isCroc && t === 1 ? 3.8 : 2.6;
      octx.beginPath();
      octx.moveTo(tx - 1.2, 3.0);
      octx.lineTo(tx, 3.0 - tH);
      octx.lineTo(tx + 1.2, 3.0);
      octx.closePath();
      octx.fill();
    }
    octx.restore();

    // Upper armored skull & snout with gradient shading
    octx.save();
    octx.rotate(-jawOpen * 0.65);
    const skullGrad = octx.createLinearGradient(0, -8, headLen, 4);
    skullGrad.addColorStop(0, pal.top);
    skullGrad.addColorStop(0.6, pal.mid);
    skullGrad.addColorStop(1, pal.low);
    octx.fillStyle = skullGrad;
    octx.beginPath();
    octx.moveTo(-5, 2.5);
    octx.quadraticCurveTo(2, -8.5, 9.5, -headH * 0.92);
    octx.lineTo(headLen - (isCroc ? 0 : 2.2), -headH * 0.42);
    octx.quadraticCurveTo(headLen + (isCroc ? 2.6 : 4.2), 0.6, headLen - 1, 3.5);
    octx.lineTo(-5, 3.2);
    octx.closePath();
    octx.fill();

    // Subtle snout scale highlight sheen
    octx.fillStyle = 'rgba(236, 252, 203, 0.34)';
    octx.beginPath();
    octx.ellipse(headLen * 0.56, -headH * 0.25, headLen * 0.28, 1.2, 0.08, 0, Math.PI * 2);
    octx.fill();

    // Upper serrated fangs (always visible on crocs, lunges, & tail sweeps!)
    if (pose === 'lunging' || pose === 'tail_sweep' || isCroc) {
      octx.fillStyle = '#ffffff';
      for (let t = 0; t < toothCount; t++) {
        const tx = 6 + t * (headLen - 10) / toothCount;
        octx.beginPath();
        octx.moveTo(tx - 1.15, 2.6);
        octx.lineTo(tx, 6.4);
        octx.lineTo(tx + 1.15, 2.6);
        octx.closePath();
        octx.fill();
      }
    }

    // Raised nostril ridge bump
    octx.fillStyle = pal.scute;
    octx.beginPath();
    octx.ellipse(headLen - 3.6, -1.5, 2.1, 1.4, -0.1, 0, Math.PI * 2);
    octx.fill();
    octx.fillStyle = '#09090b';
    octx.beginPath();
    octx.arc(headLen - 3.2, -1.6, 0.9, 0, Math.PI * 2);
    octx.fill();

    // Heavy armored eye brow ridge & gleaming slit predator eye!
    octx.fillStyle = pal.scute;
    octx.beginPath();
    octx.arc(6.8, -6.2, 4.6, 0, Math.PI * 2);
    octx.fill();
    if (pose === 'resting') {
      // Sleepy curved closed eyelid
      octx.fillStyle = pal.mid;
      octx.beginPath();
      octx.arc(6.8, -6.1, 3.0, 0, Math.PI * 2);
      octx.fill();
      octx.strokeStyle = '#09090b';
      octx.lineWidth = 1.6;
      octx.beginPath();
      octx.moveTo(4.0, -5.8);
      octx.quadraticCurveTo(6.8, -4.1, 9.6, -5.8);
      octx.stroke();
    } else {
      octx.fillStyle = pal.eye;
      octx.beginPath();
      octx.arc(7.0, -6.0, 3.0, 0, Math.PI * 2);
      octx.fill();
      octx.fillStyle = '#09090b';
      octx.fillRect(6.5, -8.5, 1.3, 4.8);
      octx.fillStyle = '#ffffff';
      octx.beginPath();
      octx.arc(5.8, -7.2, 0.85, 0, Math.PI * 2);
      octx.fill();
      // Fierce brow crease matching Shark/Wolf predators
      octx.strokeStyle = '#09090b';
      octx.lineWidth = 1.4;
      octx.beginPath();
      octx.moveTo(4.0, -9.2);
      octx.lineTo(10.0, -7.8);
      octx.stroke();
    }
    octx.restore();
    octx.restore();
    octx.restore();
  }

  private drawSneakingSwampReptile(
    ctx: CanvasRenderingContext2D,
    r: SwampReptile,
    sx: number,
    sy: number,
    time: number
  ) {
    const isCroc = r.kind === 'crocodile';
    const bob = Math.sin(time * 3.8 + r.animTimer) * 1.5;
    const dir = r.facing === 'right' ? 1 : -1;
    const wakeDir = -dir;

    // Smooth rippling V-wake trailing behind sneaking croc/gator
    ctx.strokeStyle = 'rgba(190, 242, 100, 0.40)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(sx + dir * 24, sy + bob);
    ctx.lineTo(sx + wakeDir * 46, sy - 11 + bob);
    ctx.moveTo(sx + dir * 24, sy + bob);
    ctx.lineTo(sx + wakeDir * 46, sy + 11 + bob);
    ctx.stroke();

    // Soft shadowy submerged body silhouette beneath murky bayou water
    ctx.fillStyle = 'rgba(7, 26, 20, 0.56)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 4 + bob, 34, isCroc ? 8.5 : 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Armored dorsal scutes + snout tip emerging just above the waterline
    const scuteCol = isCroc ? '#3f5a2d' : '#1d332a';
    const scuteHi = isCroc ? '#7c9c59' : '#4e7565';
    ctx.fillStyle = scuteCol;
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.6;
    for (let i = -2; i <= 0; i++) {
      const px = sx + i * 11 * dir;
      ctx.beginPath();
      ctx.ellipse(px, sy - 2 + bob, 5.8, 3.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = scuteHi;
      ctx.fillRect(px - 2, sy - 3.6 + bob, 4, 1.4);
      ctx.fillStyle = scuteCol;
    }

    // Distinct Croc (narrow V) vs Gator (broad U) nostril bump peeking ahead
    const noseX = sx + dir * (isCroc ? 30 : 27);
    ctx.fillStyle = scuteCol;
    ctx.beginPath();
    ctx.ellipse(noseX, sy - 1 + bob, isCroc ? 4.8 : 6.5, 3.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing amber/yellow vertical slit eyes piercing the bayou mist
    const eyeX = sx + dir * 13;
    ctx.fillStyle = scuteCol;
    ctx.beginPath();
    ctx.arc(eyeX, sy - 4.5 + bob, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isCroc ? '#f59e0b' : '#fde047';
    ctx.beginPath();
    ctx.arc(eyeX, sy - 4.8 + bob, 2.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#09090b';
    ctx.fillRect(eyeX - 0.6, sy - 7.1 + bob, 1.3, 4.6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(eyeX - 1.4, sy - 6.6 + bob, 1.0, 1.0);
  }

  private drawSwampWarningBadge(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    progress: number,
    time: number
  ) {
    const urgent = progress > 0.6;
    const pulse = 1 + Math.sin(time * (urgent ? 32 : 18)) * (urgent ? 0.16 : 0.1);
    const jitterX = urgent ? Math.sin(time * 58) * 2.2 : 0;
    const bobY = Math.sin(time * 12) * 3 - progress * 6;
    const fill = urgent ? '#ef4444' : '#facc15';
    const glow = urgent ? 'rgba(239, 68, 68, 0.42)' : 'rgba(250, 204, 21, 0.36)';

    ctx.save();
    ctx.translate(x + jitterX, y + bobY);
    ctx.scale(pulse, pulse);

    // Ambient halo glow for instant readability over swamp foliage
    const rad = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
    rad.addColorStop(0, glow);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();

    // Cartoon-outlined rounded warning triangle
    ctx.fillStyle = fill;
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(13, 10);
    ctx.lineTo(-13, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp inner highlight bevel
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -9.2);
    ctx.lineTo(8.5, 6.2);
    ctx.stroke();

    // Bold exclamation mark
    ctx.fillStyle = urgent ? '#ffffff' : '#09090b';
    ctx.beginPath();
    ctx.roundRect(-2, -6.2, 4, 8.8, 1.5);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 5.8, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  public renderSwampReptiles(reptiles: SwampReptile[], camera: Camera, time: number) {
    const ctx = this.ctx;
    reptiles.forEach(r => {
      if (r.health <= 0 || r.state === 'defeated') return;
      const sx = Math.round(r.x - camera.x);
      const sy = Math.round(r.y - camera.y);
      if (sx < -180 || sx > this.canvas.width + 180) return;

      const dir = r.facing === 'right' ? 1 : -1;
      const baseScreenY = Math.round((r.baseY ?? r.y) - camera.y);

      ctx.save();
      if (r.hurtTimer > 0) {
        ctx.globalAlpha = 0.72 + Math.sin(time * 40) * 0.28;
      }

      if (
        r.state === 'stalking' ||
        r.state === 'hunting_fish' ||
        r.state === 'hunting_frog' ||
        r.state === 'submerging' ||
        r.state === 'climbing_to_land' ||
        r.state === 'returning_to_water'
      ) {
        // Always swim smoothly with the sneaking animation when stalking, hunting fish or frogs,
        // heading to land to rest, OR slipping back into the water!
        if (r.state === 'hunting_fish' || r.state === 'hunting_frog') {
          const wakePulse = 0.55 + Math.sin(time * 14) * 0.25;
          ctx.strokeStyle = `rgba(190, 242, 100, ${wakePulse.toFixed(2)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.ellipse(sx, sy + 2, 34, 12, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        this.drawSneakingSwampReptile(ctx, r, sx, sy, time);
      } else if (r.state === 'telegraph') {
        const totalDur = r.telegraphDuration || 0.75;
        const progress = Math.max(0, Math.min(1, r.attackPhase ?? (1 - r.timer / totalDur)));
        const isPreyHunt = Boolean(r.targetFishId || r.targetFrogId);
        const isTailSweep = !isPreyHunt && r.attackType === 'tail_sweep';
        const urgent = progress > 0.62;
        const pulse = 1 + Math.sin(time * 26) * 0.14;
        const shakeX = isPreyHunt ? 0 : Math.sin(time * 52) * (1.2 + progress * 2.6);

        if (isPreyHunt) {
          // Subtle aqua-lime ripple ring when ambushing a fish or frog (no red player alarm)
          ctx.strokeStyle = 'rgba(190, 242, 100, 0.85)';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.ellipse(sx, sy + 2, 32 * pulse, 13 * pulse, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.save();
          ctx.translate(sx, sy - 2);
          this.drawSwampReptileSprite(ctx, r.kind, r.animTimer, 0.96, r.facing === 'left', r.variantIndex, 'swimming');
          ctx.restore();
        } else if (isTailSweep) {
          // --- TAIL SWEEP WARNING INDICATOR: Wide crescent sweep zone + animated direction chevrons + coiled body + ! badge ---
          const sweepRadius = 94;
          const warnColor = urgent ? `rgba(239, 68, 68, ${(0.55 + progress * 0.4).toFixed(2)})` : `rgba(250, 204, 21, ${(0.5 + progress * 0.35).toFixed(2)})`;
          const fillAlpha = 0.12 + progress * 0.24;

          ctx.save();
          // Translucent filled danger arc across full whip hitbox
          ctx.fillStyle = urgent ? `rgba(239, 68, 68, ${fillAlpha.toFixed(2)})` : `rgba(250, 204, 21, ${fillAlpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(sx, baseScreenY + 2, sweepRadius, 24, 0, Math.PI, Math.PI * 2);
          ctx.ellipse(sx, baseScreenY + 2, 22, 9, 0, Math.PI * 2, Math.PI, true);
          ctx.closePath();
          ctx.fill();

          // Bold dashed outer whip perimeter
          ctx.strokeStyle = warnColor;
          ctx.lineWidth = 3;
          ctx.setLineDash([9, 6]);
          ctx.lineDashOffset = -dir * time * 55;
          ctx.beginPath();
          ctx.ellipse(sx, baseScreenY + 2, sweepRadius, 24, 0, Math.PI * 0.95, Math.PI * 2.05);
          ctx.stroke();
          ctx.setLineDash([]);

          // Inner tightening charge ring showing exact sweep release moment
          const innerR = 24 + (sweepRadius - 24) * progress;
          ctx.strokeStyle = urgent ? 'rgba(254, 202, 202, 0.95)' : 'rgba(254, 240, 138, 0.9)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(sx, baseScreenY + 2, innerR, 24 * (innerR / sweepRadius), 0, Math.PI, Math.PI * 2);
          ctx.stroke();

          // Two animated sweeping chevrons riding around the crescent
          for (let c = 0; c < 2; c++) {
            const t = ((time * 2.1 + c * 0.5) % 1);
            const ang = dir === 1 ? Math.PI + t * Math.PI : Math.PI * 2 - t * Math.PI;
            const cx = sx + Math.cos(ang) * (sweepRadius - 6);
            const cy = baseScreenY + 2 + Math.sin(ang) * 22;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(dir === 1 ? 0 : Math.PI);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-6, -5);
            ctx.lineTo(4, 0);
            ctx.lineTo(-6, 5);
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();

          // Coiled reptile leaning back before whipping its armored tail
          ctx.save();
          ctx.translate(sx + shakeX - dir * (4 + progress * 6), sy - 2 - progress * 4);
          ctx.rotate(-dir * (0.1 + progress * 0.16));
          ctx.scale(1 - progress * 0.06, 1 + progress * 0.08);
          this.drawSwampReptileSprite(ctx, r.kind, r.animTimer, 1.0, r.facing === 'left', r.variantIndex, 'tail_sweep');
          ctx.restore();

          // Bold floating ! warning badge
          this.drawSwampWarningBadge(ctx, sx, sy - 46, progress, time);
        } else {
          // --- LUNGE WARNING INDICATOR: Concentric lock-on rings + parabolic breach arc + climbing chevron + ! badge ---
          const ringColor = urgent ? `rgba(239, 68, 68, ${(0.62 + progress * 0.35).toFixed(2)})` : `rgba(250, 204, 21, ${(0.58 + progress * 0.35).toFixed(2)})`;

          // Outer pulsing water danger ellipse
          ctx.strokeStyle = ringColor;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.ellipse(sx, baseScreenY + 2, 40 * pulse, 15 * pulse, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Shrinking lock-on inner ring tightening right before breach!
          const lockScale = 1.45 - progress * 0.85;
          ctx.strokeStyle = urgent ? 'rgba(254, 202, 202, 0.95)' : 'rgba(254, 240, 138, 0.9)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.ellipse(sx, baseScreenY + 2, 44 * lockScale, 15 * lockScale, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Dashed parabolic lunge trajectory arc rising out of the water
          const arcEndX = sx + dir * 72;
          const arcCtrlX = sx + dir * 34;
          const arcApexY = baseScreenY - 88;
          ctx.save();
          ctx.strokeStyle = ringColor;
          ctx.lineWidth = 3;
          ctx.setLineDash([7, 6]);
          ctx.lineDashOffset = -time * 58;
          ctx.beginPath();
          ctx.moveTo(sx, baseScreenY - 4);
          ctx.quadraticCurveTo(arcCtrlX, arcApexY, arcEndX, baseScreenY - 10);
          ctx.stroke();
          ctx.setLineDash([]);

          // Animated climbing arrowhead along the breach path
          const bt = (progress * 0.85 + ((time * 1.4) % 0.15));
          const u = Math.min(0.95, Math.max(0.08, bt));
          const px = (1 - u) * (1 - u) * sx + 2 * (1 - u) * u * arcCtrlX + u * u * arcEndX;
          const py = (1 - u) * (1 - u) * (baseScreenY - 4) + 2 * (1 - u) * u * arcApexY + u * u * (baseScreenY - 10);
          const dxA = 2 * (1 - u) * (arcCtrlX - sx) + 2 * u * (arcEndX - arcCtrlX);
          const dyA = 2 * (1 - u) * (arcApexY - (baseScreenY - 4)) + 2 * u * ((baseScreenY - 10) - arcApexY);
          const ang = Math.atan2(dyA, dxA);
          ctx.translate(px, py);
          ctx.rotate(ang);
          ctx.fillStyle = urgent ? '#ef4444' : '#facc15';
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(9, 0);
          ctx.lineTo(-6, -6);
          ctx.lineTo(-3, 0);
          ctx.lineTo(-6, 6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // Trembling reptile rearing upward with cracking jaws before exploding out of water
          ctx.save();
          ctx.translate(sx + shakeX, sy - 2 - progress * 7);
          ctx.rotate(dir * -(0.06 + progress * 0.18));
          this.drawSwampReptileSprite(
            ctx,
            r.kind,
            r.animTimer,
            0.98 + progress * 0.06,
            r.facing === 'left',
            r.variantIndex,
            progress > 0.65 ? 'lunging' : 'swimming'
          );
          ctx.restore();

          // Bold floating ! warning badge
          this.drawSwampWarningBadge(ctx, sx, sy - 48, progress, time);
        }
      } else if (r.state === 'lunging') {
        const phase = r.attackPhase ?? 0.35;
        const isFishHunt = Boolean(r.targetFishId || r.targetFrogId);

        // Twin water-breach plume fans erupting at the waterline during launch!
        if (phase < 0.52) {
          const plumeT = phase / 0.52;
          const plumeAlpha = (1 - plumeT) * 0.85;
          const spread = 16 + plumeT * 42;
          const height = Math.sin(plumeT * Math.PI) * (isFishHunt ? 26 : 42);
          ctx.save();
          ctx.globalAlpha *= plumeAlpha;
          ctx.strokeStyle = '#fef9c3';
          ctx.lineWidth = 3.2;
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(sx + side * 6, baseScreenY + 2);
            ctx.quadraticCurveTo(sx + side * (spread * 0.65), baseScreenY - height, sx + side * spread, baseScreenY + 2);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Subtle translucent motion echo trailing the leaping predator
        ctx.save();
        ctx.globalAlpha *= 0.28;
        ctx.translate(sx - dir * 12, sy - 2 + Math.sign(r.vy || -1) * 6);
        const pitch = Math.max(-0.44, Math.min(0.46, -(r.vy || -200) * 0.00145));
        ctx.rotate(dir === 1 ? -pitch : pitch);
        this.drawSwampReptileSprite(ctx, r.kind, r.animTimer - 0.06, 1.06, r.facing === 'left', r.variantIndex, 'lunging');
        ctx.restore();

        // Main breaching sprite following exact upward/downward velocity arc
        ctx.save();
        ctx.translate(sx, sy - 8);
        ctx.rotate(dir === 1 ? -pitch : pitch);
        this.drawSwampReptileSprite(ctx, r.kind, r.animTimer, isFishHunt ? 1.04 : 1.12, r.facing === 'left', r.variantIndex, 'lunging');

        // Crisp curved jaw-snap bite flash arc at peak breach!
        if (!isFishHunt && phase > 0.12 && phase < 0.62) {
          const biteAlpha = Math.sin(((phase - 0.12) / 0.5) * Math.PI) * 0.9;
          ctx.strokeStyle = `rgba(254, 240, 138, ${biteAlpha.toFixed(2)})`;
          ctx.lineWidth = 3.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          if (dir === 1) {
            ctx.arc(42, 2, 18, -Math.PI * 0.42, Math.PI * 0.42);
          } else {
            ctx.arc(-42, 2, 18, Math.PI * 0.58, Math.PI * 1.42);
          }
          ctx.stroke();
        }
        ctx.restore();
      } else if (r.state === 'tail_sweep') {
        const phase = r.attackPhase ?? 0.5;
        const arcAlpha = Math.sin(phase * Math.PI) * 0.92;
        const sweepAngleStart = dir === 1 ? Math.PI * 0.92 : Math.PI * 2.08;
        const sweepSpan = dir === 1 ? Math.PI * (0.28 + phase * 0.88) : -Math.PI * (0.28 + phase * 0.88);

        // Flat expanding water-slap shock ring at base waterline
        ctx.save();
        ctx.globalAlpha *= (1 - phase) * 0.85;
        ctx.strokeStyle = '#d9f99d';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(sx, baseScreenY + 2, 30 + phase * 82, 10 + phase * 20, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Huge layered motion-blur tail-whip crescent slash across the swamp!
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(163, 230, 53, ${(arcAlpha * 0.55).toFixed(2)})`;
        ctx.lineWidth = 14 * (1 - phase * 0.35);
        ctx.beginPath();
        ctx.ellipse(sx, baseScreenY - 12, 92, 28, 0, sweepAngleStart, sweepAngleStart + sweepSpan, dir === -1);
        ctx.stroke();

        ctx.strokeStyle = `rgba(254, 240, 138, ${(arcAlpha * 0.85).toFixed(2)})`;
        ctx.lineWidth = 6.5 * (1 - phase * 0.3);
        ctx.beginPath();
        ctx.ellipse(sx, baseScreenY - 12, 94, 29, 0, sweepAngleStart + sweepSpan * 0.2, sweepAngleStart + sweepSpan, dir === -1);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${arcAlpha.toFixed(2)})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(sx, baseScreenY - 12, 95, 30, 0, sweepAngleStart + sweepSpan * 0.45, sweepAngleStart + sweepSpan, dir === -1);
        ctx.stroke();
        ctx.restore();

        // Dynamic whipping body twist & slight stretch synced to attackPhase
        ctx.save();
        ctx.translate(sx, sy - 6);
        const whipRot = dir * Math.sin(phase * Math.PI * 2) * 0.22;
        const stretchX = 1 + Math.sin(phase * Math.PI) * 0.1;
        const stretchY = 1 - Math.sin(phase * Math.PI) * 0.06;
        ctx.rotate(whipRot);
        ctx.scale(stretchX, stretchY);
        this.drawSwampReptileSprite(ctx, r.kind, r.animTimer, 1.12, r.facing === 'left', r.variantIndex, 'tail_sweep');
        ctx.restore();
      } else {
        // resting_on_land: peacefully sunning/napping on the mudbank with drifting zZ sleep bubbles!
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 10, 34, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(sx, sy - 2);
        this.drawSwampReptileSprite(ctx, r.kind, r.animTimer, 1.04, r.facing === 'left', r.variantIndex, 'resting');
        ctx.restore();
        // Clean floating sleepy "z Z" markers
        const zPhase = (time * 0.9 + r.variantIndex * 0.4) % 1;
        ctx.font = 'bold 12px monospace';
        ctx.fillStyle = `rgba(254, 249, 195, ${(1 - zPhase * 0.85).toFixed(2)})`;
        ctx.fillText('z', sx + (r.facing === 'right' ? 24 : -30), sy - 16 - zPhase * 16);
        ctx.font = 'bold 15px monospace';
        ctx.fillStyle = `rgba(253, 224, 71, ${(1 - zPhase * 0.9).toFixed(2)})`;
        ctx.fillText('Z', sx + (r.facing === 'right' ? 32 : -40), sy - 24 - zPhase * 18);
      }

      ctx.restore();
      if (r.health < r.maxHealth) {
        this.drawEnemyHearts(ctx, sx, sy - 32, r.health, r.maxHealth);
      }
    });
  }

  public renderAxeStump(stump: AxeStump, camera: Camera, time: number) {
    const ctx = this.ctx;
    const sx = Math.round(stump.x - camera.x);
    const sy = Math.round(stump.y - camera.y);
    if (sx < -80 || sx > this.canvas.width + 80) return;

    ctx.save();
    // Crisp black cartoon outline around wooden tree stump
    ctx.fillStyle = '#09090b';
    ctx.fillRect(sx - 22, sy - 28, 44, 29);
    ctx.fillRect(sx - 27, sy - 8, 54, 9);
    // Wooden tree stump firmly rooted in beach sand
    ctx.fillStyle = '#451a03';
    ctx.fillRect(sx - 20, sy - 24, 40, 24);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(sx - 17, sy - 22, 34, 21);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(sx - 12, sy - 21, 8, 19);
    ctx.fillRect(sx + 4, sy - 21, 7, 19);
    // Flared roots
    ctx.fillStyle = '#451a03';
    ctx.fillRect(sx - 25, sy - 6, 8, 6);
    ctx.fillRect(sx + 17, sy - 6, 8, 6);
    // Pale cut timber ring top
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(sx - 18, sy - 26, 36, 5);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(sx - 12, sy - 25, 24, 2);

    // Embedded Woodcutter's Axe waiting to be picked up with crisp black cartoon outline!
    if (!stump.axeTaken) {
      ctx.save();
      ctx.translate(sx + 2, sy - 25);
      ctx.rotate(-0.42);
      // Black cartoon outline behind blade & wooden handle
      ctx.fillStyle = '#09090b';
      ctx.fillRect(-12, -10, 18, 15);
      ctx.fillRect(-4, -34, 9, 34);
      // Steel blade stuck into stump
      ctx.fillStyle = '#334155';
      ctx.fillRect(-10, -8, 14, 11);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-9, -6, 11, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-9, -2, 11, 3);
      // Wooden axe handle angled upward
      ctx.fillStyle = '#451a03';
      ctx.fillRect(-2, -32, 5, 30);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-1, -31, 3, 28);
      ctx.restore();

      // Bobbing prompt badge
      const bob = Math.sin(time * 5.5) * 4;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.fillRect(sx - 34, Math.round(sy - 74 + bob), 68, 18);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 34, Math.round(sy - 74 + bob), 68, 18);
      ctx.fillStyle = '#fde047';
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('GRAB AXE!', sx, Math.round(sy - 62 + bob));
    }
    ctx.restore();
  }

  public renderChoppableTrees(
    trees: ChoppableTree[],
    camera: Camera,
    time: number,
    needsPaddleStumps: boolean = false
  ) {
    const ctx = this.ctx;
    trees.forEach(tree => {
      const sx = Math.round(tree.x - camera.x);
      const sy = Math.round(tree.y - camera.y);
      if (sx < -160 || sx > this.canvas.width + 160) return;

      ctx.save();
      const stumpShakeX = (tree.stumpShakeTimer && tree.stumpShakeTimer > 0) ? Math.sin(time * 58) * 3.5 : 0;

      if (tree.state === 'fallen' && tree.stumpChopped) {
        // Chopped-away wood stump: flat split roots & warm wood chips in the sand
        ctx.fillStyle = '#09090b';
        ctx.fillRect(sx - 14, sy - 6, 28, 7);
        ctx.fillStyle = '#451a03';
        ctx.fillRect(sx - 12, sy - 4, 24, 4);
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(sx - 8, sy - 5, 16, 2);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(sx - 17, sy - 3, 5, 3);
        ctx.fillRect(sx + 13, sy - 3, 5, 3);
      } else {
        // Remaining cut wood stump (medium size — choppable after trunk falls to craft your Paddle!)
        const stx = Math.round(sx + stumpShakeX);
        if (tree.state === 'fallen' && needsPaddleStumps) {
          const glowPulse = 0.25 + 0.18 * Math.sin(time * 5.2 + tree.x);
          ctx.fillStyle = `rgba(250, 204, 21, ${glowPulse.toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(stx, sy - 9, 20, 14, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#09090b';
        ctx.fillRect(stx - 14, sy - 19, 28, 20);
        ctx.fillStyle = '#451a03';
        ctx.fillRect(stx - 12, sy - 16, 24, 16);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(stx - 9, sy - 15, 18, 14);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(stx - 5, sy - 14, 5, 12);
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(stx - 10, sy - 17, 20, 3.5);
      }

      // Smooth fading-out effect for knocked-down tree trunks while keeping the medium wood stump solid!
      const trunkAlpha = tree.state === 'fallen' ? Math.max(0, tree.fallFade ?? 1) : 1;
      if (trunkAlpha > 0.01) {
        ctx.globalAlpha = trunkAlpha;

        // Shake offset when struck by the axe
        const shakeX = tree.shakeTimer > 0 ? Math.sin(time * 55) * 4 : 0;

        // Pivot at trunk cut point so the exact Bestiary Peckerin Coastal Tree falls realistically!
        ctx.translate(sx + shakeX, sy - 12);
        ctx.rotate(tree.fallAngle);

        const treeScale = Math.max(2.3, tree.height / 42);
        const variantIdx = tree.variant === 'palm' ? 0 : 1;
        this.drawPlantSprite(
          ctx,
          'coastal_tree',
          tree.state === 'fallen' ? 0 : time + tree.x * 0.01,
          treeScale,
          variantIdx,
          false
        );
      }

      ctx.restore();

      // Show crisp chop HP pips above standing trees that have been hit
      if (tree.state === 'standing' && tree.hp < tree.maxHp) {
        ctx.save();
        const barW = 36;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(sx - barW / 2 - 2, sy - tree.height - 26, barW + 4, 8);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(sx - barW / 2, sy - tree.height - 24, Math.round((tree.hp / tree.maxHp) * barW), 4);
        ctx.restore();
      }

      // Show neat stump cue / HP bar for fallen tree stumps ready to be chopped for the Paddle!
      if (tree.state === 'fallen' && !tree.stumpChopped && needsPaddleStumps) {
        ctx.save();
        const stumpHp = tree.stumpHp ?? 2;
        const stumpMaxHp = tree.stumpMaxHp ?? 2;
        const bob = Math.sin(time * 5 + tree.x * 0.05) * 2.5;
        if (stumpHp < stumpMaxHp) {
          const barW = 28;
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(sx - barW / 2 - 2, sy - 34, barW + 4, 7);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(sx - barW / 2, sy - 32, Math.round((stumpHp / stumpMaxHp) * barW), 3);
        } else {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.fillRect(sx - 30, Math.round(sy - 40 + bob), 60, 14);
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(sx - 30, Math.round(sy - 40 + bob), 60, 14);
          ctx.fillStyle = '#fde047';
          ctx.font = '700 7.5px "Silkscreen", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('PADDLE', sx, Math.round(sy - 30 + bob));
        }
        ctx.restore();
      }
    });
  }

  public renderWoodLogs(logs: WoodLogPickup[], camera: Camera, time: number) {
    const ctx = this.ctx;
    logs.forEach(log => {
      if (log.collected) return;
      const sx = Math.round(log.x - camera.x);
      const sy = Math.round(log.y - camera.y + Math.sin(time * 6 + log.x) * 2.5);
      if (sx < -40 || sx > this.canvas.width + 40) return;

      ctx.save();
      // Golden glow aura so wood pickups pop on beach sand
      ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
      ctx.beginPath();
      ctx.arc(sx, sy - 6, 16, 0, Math.PI * 2);
      ctx.fill();

      // Bundled wooden log sprite with crisp black cartoon outline
      ctx.fillStyle = '#09090b';
      ctx.fillRect(sx - 15, sy - 13, 30, 15);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(sx - 13, sy - 11, 26, 11);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(sx - 11, sy - 9, 22, 7);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(sx - 10, sy - 8, 20, 3);
      // Cut timber ends
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(sx + 8, sy - 9, 4, 7);
      // Rope tie in center
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(sx - 2, sy - 11, 4, 11);
      ctx.restore();
    });
  }

  public renderCoastalRaft(
    raft: CoastalRaft,
    woodCount: number,
    woodTarget: number,
    camera: Camera,
    time: number,
    paddleInfo?: { hasPaddle: boolean; stumpsChopped: number; stumpsTarget: number }
  ) {
    const ctx = this.ctx;
    const sx = Math.round(raft.x - camera.x);
    const sy = Math.round(raft.y - camera.y);
    if (sx + raft.width < -120 || sx > this.canvas.width + 120) return;

    ctx.save();

    if (raft.state === 'unbuilt') {
      // Dashed glowing raft blueprint waiting on the beach!
      const pulse = 0.55 + 0.35 * Math.sin(time * 4.5);
      ctx.strokeStyle = `rgba(250, 204, 21, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.strokeRect(sx, sy, raft.width, raft.height);
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(sx - 12, sy - 38, raft.width + 24, 24);
      ctx.strokeStyle = woodCount >= woodTarget ? '#4ade80' : '#facc15';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 12, sy - 38, raft.width + 24, 24);

      ctx.fillStyle = woodCount >= woodTarget ? '#86efac' : '#fde047';
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        woodCount >= woodTarget ? 'WALK HERE TO BUILD!' : `RAFT WOOD: ${woodCount}/${woodTarget}`,
        sx + raft.width / 2,
        sy - 23
      );
      ctx.restore();
      return;
    }

    if (raft.state === 'building') {
      // Partially assembled logs & construction progress bar with crisp black cartoon outline
      const planks = Math.max(1, Math.ceil(raft.buildProgress * 5));
      for (let i = 0; i < planks; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#78350f' : '#92400e';
        ctx.fillRect(sx + i * (raft.width / 5), sy + 2, raft.width / 5 - 1, raft.height - 2);
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx + i * (raft.width / 5), sy + 2, raft.width / 5 - 1, raft.height - 2);
      }
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(sx + 6, sy - 24, raft.width - 12, 10);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(sx + 8, sy - 22, Math.round((raft.width - 16) * raft.buildProgress), 6);
      ctx.fillStyle = '#fef08a';
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('BUILDING RAFT...', sx + raft.width / 2, sy - 30);
      ctx.restore();
      return;
    }

    // Built / Pushing / Sailing / Docked Wooden Raft!
    const bob = raft.state === 'sailing' ? Math.sin(raft.bobPhase) * 3 : 0;
    const hitFlash = raft.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0;
    const ry = Math.round(sy + bob);

    if (hitFlash) {
      ctx.globalAlpha = 0.62;
    }

    // Wooden mast & billowing cream sail with crisp black cartoon outline
    ctx.fillStyle = '#451a03';
    ctx.fillRect(sx + raft.width * 0.48, ry - 52, 6, 54);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx + raft.width * 0.48, ry - 52, 6, 54);
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(sx + raft.width * 0.54, ry - 48);
    ctx.quadraticCurveTo(
      sx + raft.width * 0.92 + Math.sin(time * 5) * 4,
      ry - 30,
      sx + raft.width * 0.54,
      ry - 12
    );
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Little crimson pennant flag at mast peak
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(sx + raft.width * 0.48 - 12, ry - 52, 12, 6);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(sx + raft.width * 0.48 - 12, ry - 52, 12, 6);

    // Lashed wooden log deck with bold ink-black cartoon outline
    ctx.fillStyle = '#09090b';
    ctx.fillRect(sx - 4, ry - 3, raft.width + 8, raft.height + 8);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(sx - 2, ry - 1, raft.width + 4, raft.height + 4);
    const logCount = 6;
    const logW = raft.width / logCount;
    for (let i = 0; i < logCount; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#92400e' : '#78350f';
      ctx.fillRect(Math.round(sx + i * logW), ry + 1, Math.ceil(logW - 1), raft.height);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(Math.round(sx + i * logW + 2), ry + 2, Math.max(2, Math.floor(logW - 5)), 4);
    }
    // Cross-beam lashings (ropes)
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(sx + 4, ry + 5, raft.width - 8, 3);
    ctx.fillRect(sx + 4, ry + raft.height - 6, raft.width - 8, 3);

    // Progressive jagged damage cracks as rocks hit the raft!
    const dmg = Math.max(0, raft.maxHealth - raft.health);
    if (dmg > 0) {
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2;
      for (let c = 0; c < dmg; c++) {
        const cx = sx + 14 + c * 18;
        ctx.beginPath();
        ctx.moveTo(cx, ry + 2);
        ctx.lineTo(cx + 5, ry + 10);
        ctx.lineTo(cx - 2, ry + 18);
        ctx.stroke();
      }
    }

    // Wake foam trail behind sailing raft
    if (raft.state === 'sailing') {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.8)';
      ctx.fillRect(sx - 18, ry + raft.height - 4, 14, 4);
      ctx.fillRect(sx - 30, ry + raft.height - 2, 10, 3);
    }

    ctx.globalAlpha = 1;

    // Action prompt when built on shore or being pushed
    if (raft.state === 'built_on_shore' || raft.state === 'pushing') {
      const bobText = Math.sin(time * 6) * 3;
      const needsPaddle = Boolean(paddleInfo && paddleInfo.stumpsTarget > 0 && !paddleInfo.hasPaddle);
      const label = needsPaddle
        ? `PADDLE: ${paddleInfo?.stumpsChopped || 0}/${paddleInfo?.stumpsTarget || 2} STUMPS`
        : 'PUSH RAFT RIGHT →';
      const boxW = needsPaddle ? raft.width + 64 : raft.width + 28;
      const boxX = Math.round(sx + raft.width / 2 - boxW / 2);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.fillRect(boxX, Math.round(ry - 82 + bobText), boxW, 22);
      ctx.strokeStyle = needsPaddle ? '#facc15' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(boxX, Math.round(ry - 82 + bobText), boxW, 22);
      ctx.fillStyle = needsPaddle ? '#fde047' : '#7dd3fc';
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label, sx + raft.width / 2, Math.round(ry - 68 + bobText));
    }

    // Raft hull durability bar while sailing
    if (raft.state === 'sailing') {
      const barW = 76;
      const bx = Math.round(sx + raft.width / 2 - barW / 2);
      const by = Math.round(ry - 66);
      const ratio = Math.max(0, raft.health / raft.maxHealth);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(bx - 2, by - 2, barW + 4, 10);
      ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#f59e0b' : '#ef4444';
      ctx.fillRect(bx, by, Math.round(barW * ratio), 6);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '700 8px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`RAFT ${raft.health}/${raft.maxHealth}`, sx + raft.width / 2, by - 5);
    }

    ctx.restore();
  }

  public renderSeaRocks(rocks: SeaRock[], _waterLevelY: number, camera: Camera, time: number) {
    const ctx = this.ctx;
    rocks.forEach(rock => {
      if (rock.destroyed) return;
      const sx = Math.round(rock.x - camera.x);
      const sy = Math.round(rock.y - camera.y);
      if (sx + rock.width < -60 || sx > this.canvas.width + 60) return;

      ctx.save();

      // Animated crumbling rubble & splashing surf when struck by the raft
      if (rock.crumbling) {
        const p = Math.max(0, Math.min(1, rock.crumbleProgress ?? 0));
        const alpha = Math.max(0, 1 - p * 1.05);
        ctx.globalAlpha = alpha;

        // Expanding white ocean splash ring where the rock collapses
        const ringExpand = p * 22;
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
        ctx.lineWidth = Math.max(1, 3.2 * (1 - p));
        ctx.beginPath();
        ctx.ellipse(
          sx + rock.width * 0.5,
          sy + rock.height - 2,
          rock.width * 0.55 + ringExpand,
          6 + p * 6,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();

        // Five tumbling fractured slate stone chunks breaking apart and sinking into the waves
        const chunks = [
          { ox: 0.18, oy: 0.45, vx: -28, vy: -18, rot: -2.4, w: rock.width * 0.34, h: rock.height * 0.46, col: '#1e293b' },
          { ox: 0.50, oy: 0.22, vx: -6, vy: -30, rot: 1.9, w: rock.width * 0.32, h: rock.height * 0.44, col: '#475569' },
          { ox: 0.78, oy: 0.42, vx: 28, vy: -20, rot: 2.6, w: rock.width * 0.34, h: rock.height * 0.46, col: '#334155' },
          { ox: 0.36, oy: 0.72, vx: -16, vy: -8, rot: -1.6, w: rock.width * 0.28, h: rock.height * 0.34, col: '#64748b' },
          { ox: 0.66, oy: 0.74, vx: 18, vy: -10, rot: 1.8, w: rock.width * 0.26, h: rock.height * 0.34, col: '#1e293b' },
        ];
        const gravityDrop = p * p * 36;
        chunks.forEach(ch => {
          const cx = sx + rock.width * ch.ox + ch.vx * p;
          const cy = sy + rock.height * ch.oy + ch.vy * p + gravityDrop;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ch.rot * p);
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 2.2;
          ctx.fillStyle = ch.col;
          ctx.beginPath();
          ctx.moveTo(-ch.w * 0.5, ch.h * 0.45);
          ctx.lineTo(-ch.w * 0.22, -ch.h * 0.5);
          ctx.lineTo(ch.w * 0.42, -ch.h * 0.25);
          ctx.lineTo(ch.w * 0.5, ch.h * 0.48);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });

        ctx.restore();
        return;
      }

      // Jagged dark coastal reef silhouette with crisp black cartoon outline
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(sx, sy + rock.height);
      ctx.lineTo(sx + rock.width * 0.16, sy + rock.height * 0.25);
      ctx.lineTo(sx + rock.width * 0.48, sy);
      ctx.lineTo(sx + rock.width * 0.82, sy + rock.height * 0.28);
      ctx.lineTo(sx + rock.width, sy + rock.height);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();

      // Sunlit slate rock facet
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(sx + rock.width * 0.48, sy);
      ctx.lineTo(sx + rock.width * 0.82, sy + rock.height * 0.28);
      ctx.lineTo(sx + rock.width * 0.92, sy + rock.height);
      ctx.lineTo(sx + rock.width * 0.44, sy + rock.height);
      ctx.closePath();
      ctx.fill();

      // Barnacle specks & highlight ridge
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(Math.round(sx + rock.width * 0.46), Math.round(sy + 4), 4, 8);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(Math.round(sx + rock.width * 0.28), Math.round(sy + rock.height - 9), 4, 3);
      ctx.fillRect(Math.round(sx + rock.width * 0.65), Math.round(sy + rock.height - 11), 4, 3);

      // Animated white sea surf foam crashing around rock base
      const foamOffset = Math.sin(time * 5 + rock.foamPhase) * 3;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.88)';
      ctx.fillRect(Math.round(sx - 6 + foamOffset), Math.round(sy + rock.height - 4), rock.width + 12, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(sx + 2 - foamOffset), Math.round(sy + rock.height - 6), rock.width - 4, 3);

      // Detailed coastal Rock Crab perched & gently scuttling on top of ONLY SOME sea rocks!
      if (rock.hasCrab && !rock.hasChest) {
        const scuttleX = Math.sin(time * 2.2 + rock.foamPhase) * 4.5;
        ctx.save();
        ctx.translate(Math.round(sx + rock.width * 0.48 + scuttleX), Math.round(sy - 1));
        this.drawRockCrabSprite(ctx, time + rock.foamPhase, 0.92, rock.crabVariant ?? 0);
        ctx.restore();
      }
      ctx.restore();
    });
  }

  public renderSeafloorCrabs(crabs: SeafloorCrab[], camera: Camera, time: number) {
    const ctx = this.ctx;
    crabs.forEach(crab => {
      const sx = Math.round(crab.x - camera.x);
      const sy = crab.state === 'scuttling'
        ? Math.round(this.canvas.height - 9)
        : Math.round(Math.min(this.canvas.height - 9, crab.y - camera.y));
      if (sx < -40 || sx > this.canvas.width + 40) return;

      ctx.save();
      // Subtle seabed shadow when scuttling down among the sea kelp and starfish
      if (crab.state === 'scuttling') {
        ctx.fillStyle = 'rgba(2, 6, 23, 0.34)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2, 11, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.translate(sx, sy);
      if (crab.state === 'falling') {
        ctx.rotate(crab.spinAngle);
      } else if (crab.dir < 0) {
        ctx.scale(-1, 1);
      }
      // Slightly tinted underwater alpha so it blends naturally with the kelp & starfish seabed
      ctx.globalAlpha = 0.94;
      this.drawRockCrabSprite(ctx, time + crab.animPhase, 0.96, crab.variant);
      ctx.restore();

      // Tiny rising underwater bubble above scuttling seafloor crab
      const bubbleCycle = (time * 1.4 + crab.animPhase) % 1;
      const by = sy - 8 - bubbleCycle * 22;
      const bx = sx + Math.sin(time * 5 + crab.animPhase) * 3;
      ctx.save();
      ctx.globalAlpha = (1 - bubbleCycle) * 0.72;
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  }

  private getSharkPalette(variantIndex: number) {
    const palettes = [
      { top: '#475569', mid: '#64748b', belly: '#f8fafc', fin: '#334155', finTip: '#0f172a' }, // Real Great White Shark
      { top: '#4b5563', mid: '#71717a', belly: '#f4f4f5', fin: '#3f3f46', finTip: '#18181b' }, // Real Blacktip Reef Shark
      { top: '#1e3a5f', mid: '#3b6796', belly: '#f0f9ff', fin: '#172c4a', finTip: '#0c192c' }, // Real Shortfin Mako Shark
      { top: '#3d4c53', mid: '#5b6d75', belly: '#f1f5f9', fin: '#2b373d', finTip: '#11181c' }, // Real Blue-Grey Coastal Shark
    ];
    return palettes[Math.abs(variantIndex) % palettes.length];
  }

  // Identical anatomically realistic swept-back Shark Dorsal Fin (used for prowling, telegraphing, lunging, and Bestiary!)
  private drawSharkDorsalFin(
    ctx: CanvasRenderingContext2D,
    pal: { top: string; mid: string; belly: string; fin: string; finTip: string },
    baseX: number,
    baseY: number,
    finScale: number = 1
  ) {
    const s = Math.max(0.75, Math.abs(finScale));
    ctx.save();
    ctx.translate(baseX, baseY);
    this.drawCachedOutlinedStamp(
      ctx,
      `shark_fin_${pal.fin}_${pal.mid}_${Math.round(s * 10)}_${finScale < 0 ? 'l' : 'r'}`,
      Math.ceil(36 * s),
      Math.ceil(34 * s),
      Math.ceil(18 * s),
      Math.ceil(26 * s),
      (octx) => this._drawSharkDorsalFin(octx, pal, finScale),
      Math.max(1.4, Math.min(2.2, 1.55 * Math.sqrt(s)))
    );
    ctx.restore();
  }

  private _drawSharkDorsalFin(
    ctx: CanvasRenderingContext2D,
    pal: { top: string; mid: string; belly: string; fin: string; finTip: string },
    finScale: number = 1
  ) {
    ctx.save();
    ctx.scale(finScale, finScale);

    // Swept-back triangular dorsal fin with sleek ocean sheen & notched trailing edge
    ctx.fillStyle = pal.fin;
    ctx.beginPath();
    ctx.moveTo(9.8, 0);
    ctx.quadraticCurveTo(3.6, -12, -4.6, -18.2);
    ctx.quadraticCurveTo(-2.1, -9.8, -6.8, -1.6);
    ctx.lineTo(-9.2, 0);
    ctx.closePath();
    ctx.fill();

    // Wet sunlit leading-edge gleam
    ctx.fillStyle = pal.mid;
    ctx.beginPath();
    ctx.moveTo(7.8, 0);
    ctx.quadraticCurveTo(2.8, -10.2, -3.8, -16.4);
    ctx.quadraticCurveTo(-0.4, -8.5, 2.0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(6.5, -2);
    ctx.quadraticCurveTo(2.5, -9, -2.6, -14.8);
    ctx.stroke();

    // Crisp darker apex tip
    ctx.fillStyle = pal.finTip;
    ctx.beginPath();
    ctx.moveTo(-0.4, -12.8);
    ctx.quadraticCurveTo(-2.6, -15.8, -4.6, -18.2);
    ctx.quadraticCurveTo(-3.4, -14.2, -3.1, -11.6);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  public drawSharkSprite(
    ctx: CanvasRenderingContext2D,
    animTime: number,
    scale: number = 1,
    flipLeft: boolean = false,
    variantIndex: number = 0,
    isLunging: boolean = false
  ) {
    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil(110 * s);
    const bh = Math.ceil(86 * s);
    const thickness = Math.max(1.5, Math.min(2.5, 1.7 * Math.sqrt(s)));
    if (this.lastRenderTime > 0) {
      const freq = isLunging ? 15 : 6.2;
      const period = (Math.PI * 2) / freq;
      const norm = ((animTime % period) + period) % period;
      const frameIdx = Math.floor((norm / period) * 12) % 12;
      const qTime = (frameIdx / 12) * period;
      const baseKey = `shark_${flipLeft ? 1 : 0}_${((variantIndex % 4) + 4) % 4}_${isLunging ? 1 : 0}_${Math.round(s * 6)}`;
      ctx.save();
      ctx.rotate(Math.sin(animTime * freq) * 0.035);
      this.drawCyclicOutlinedStamp(
        ctx,
        baseKey,
        frameIdx,
        12,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh * 0.56),
        (octx) => this._drawSharkSprite(octx, qTime, scale, flipLeft, variantIndex, isLunging),
        thickness
      );
      ctx.restore();
      return;
    }
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh * 0.56),
      (octx) => this._drawSharkSprite(octx, animTime, scale, flipLeft, variantIndex, isLunging),
      thickness
    );
  }

  private _drawSharkSprite(
    ctx: CanvasRenderingContext2D,
    animTime: number,
    scale: number = 1,
    flipLeft: boolean = false,
    variantIndex: number = 0,
    isLunging: boolean = false
  ) {
    // Stylized Handcrafted Apex Coastal Sharks (Great White, Grey Reef, Mako & Tiger Shark)
    const pal = this.getSharkPalette(variantIndex);
    const tailSwish = Math.sin(animTime * (isLunging ? 15 : 6.2)) * 4.8;

    ctx.save();
    ctx.scale(flipLeft ? -scale : scale, scale);

    // 1. Crescent Heterocercal Caudal Tail Fin with wet rim gleam
    ctx.fillStyle = pal.fin;
    ctx.beginPath();
    ctx.moveTo(-18, -1.8);
    ctx.quadraticCurveTo(-26, -6.5, -35, -16 + tailSwish);
    ctx.quadraticCurveTo(-30, -8 + tailSwish * 0.7, -26, -1.2 + tailSwish * 0.35);
    ctx.quadraticCurveTo(-29.5, 5.2 + tailSwish * 0.65, -31.5, 11.5 + tailSwish * 0.8);
    ctx.quadraticCurveTo(-24, 5, -18, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.finTip;
    ctx.beginPath();
    ctx.moveTo(-30.5, -11.5 + tailSwish * 0.82);
    ctx.lineTo(-35, -16 + tailSwish);
    ctx.lineTo(-32.2, -10.5 + tailSwish * 0.78);
    ctx.closePath();
    ctx.fill();

    // 2. Second Dorsal Fin & Pelvic Fin
    ctx.fillStyle = pal.fin;
    ctx.beginPath();
    ctx.moveTo(-9.5, -6);
    ctx.lineTo(-15, -11.5);
    ctx.lineTo(-15.8, -5.5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-7, 6.5);
    ctx.lineTo(-15.5, 11);
    ctx.lineTo(-11, 5.5);
    ctx.closePath();
    ctx.fill();

    // 3. Tall Swept-Back Primary Dorsal Fin (matches surface fin)
    this.drawSharkDorsalFin(ctx, pal, 2.5, -8.5, 1.04);

    // 4. Sleek Hydrodynamic Torpedo Body with Gradient Countershading & Flank Stripes
    const bodyGrad = ctx.createLinearGradient(0, -12, 0, 5);
    bodyGrad.addColorStop(0, pal.top);
    bodyGrad.addColorStop(0.55, pal.mid);
    bodyGrad.addColorStop(1, pal.fin);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-20.5, -1);
    ctx.quadraticCurveTo(-8, -12.5, 12.5, -10.8);
    ctx.quadraticCurveTo(26, -8.5, 33, -2.4);
    ctx.quadraticCurveTo(25.5, 2.2, 14, 3.2);
    ctx.quadraticCurveTo(-5, 3.2, -20.5, 2);
    ctx.closePath();
    ctx.fill();

    // Subtle aquatic dorsal reef/tiger flank bars
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    for (let st = 0; st < 4; st++) {
      const sx = -10 + st * 5.2;
      ctx.beginPath();
      ctx.moveTo(sx, -9.2 + Math.abs(st - 1.5) * 0.6);
      ctx.quadraticCurveTo(sx - 1.2, -4.5, sx + 0.8, -1.5);
      ctx.lineTo(sx + 2.4, -2);
      ctx.quadraticCurveTo(sx + 1, -5, sx + 2, -9.4 + Math.abs(st - 1.5) * 0.6);
      ctx.closePath();
      ctx.fill();
    }

    // Wet specular highlight gleam along dorsal spine
    ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
    ctx.beginPath();
    ctx.ellipse(9, -7.8, 12.5, 1.6, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Crisp Countershaded Snowy-White Belly with scalloped lateral seam
    ctx.fillStyle = pal.belly;
    ctx.beginPath();
    ctx.moveTo(-18.5, 1.4);
    ctx.quadraticCurveTo(-6, -0.8, 6, 0.4);
    ctx.quadraticCurveTo(15.5, 1.2, 24, 0.4);
    ctx.quadraticCurveTo(16.5, 9.2, 2, 9.4);
    ctx.quadraticCurveTo(-10, 8.8, -18.5, 2.5);
    ctx.closePath();
    ctx.fill();
    // Soft cool underside shadow along belly edge
    ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 7.6, 12, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // 5. Sweeping Falcate Pectoral Fin with wet edge & dark apex tip
    ctx.fillStyle = pal.fin;
    ctx.beginPath();
    ctx.moveTo(4, 3.2);
    ctx.quadraticCurveTo(-2.5, 11.5, -10.8, 17.5);
    ctx.quadraticCurveTo(-3, 14.5, 10.5, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.finTip;
    ctx.beginPath();
    ctx.moveTo(-5.8, 12.5);
    ctx.lineTo(-10.8, 17.5);
    ctx.lineTo(-4.6, 14.8);
    ctx.closePath();
    ctx.fill();

    // 6. Five Recessed Curved Gill Slits with highlight lip
    for (let g = 0; g < 5; g++) {
      const gx = 5.2 + g * 2.1;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(gx, -3.6);
      ctx.quadraticCurveTo(gx - 0.9, 0.2, gx, 3.8);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.32)';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(gx + 0.6, -3.2);
      ctx.quadraticCurveTo(gx - 0.2, 0.2, gx + 0.6, 3.4);
      ctx.stroke();
    }

    // 7. Flared Nostril + Fierce Scarred Brow & Gleaming Apex Predator Eye
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(27.2, -2.2, 1.1, 0.65, -0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(20.6, -4.5, 2.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isLunging ? '#f59e0b' : '#475569';
    ctx.beginPath();
    ctx.arc(20.7, -4.5, 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(20.9, -4.5, 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(19.9, -5.2, 0.72, 0, Math.PI * 2);
    ctx.fill();
    // Fierce angry brow crease
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(18.0, -7.2);
    ctx.lineTo(23.2, -5.6);
    ctx.stroke();

    // 8. Menacing Underslung Shark Jaw with Pink Gums & Dual-Row Serrated Teeth
    const jawDrop = isLunging ? 8.8 : 3.4;
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(14.5, 1.1);
    ctx.quadraticCurveTo(21.5, 0.1, 27.4, 0.8);
    ctx.quadraticCurveTo(25, 2.2 + jawDrop, 15.5, 2.1 + jawDrop * 0.76);
    ctx.closePath();
    ctx.fill();

    // Upper & lower gum ridge
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.roundRect(15.4, 0.9, 11.2, 1.5, 0.7);
    ctx.fill();

    // Gleaming serrated triangular shark teeth
    ctx.fillStyle = '#ffffff';
    for (let t = 0; t < 5; t++) {
      const tx = 15.9 + t * 2.15;
      ctx.beginPath();
      ctx.moveTo(tx, 1.8);
      ctx.lineTo(tx + 1.05, 5.0);
      ctx.lineTo(tx + 2.1, 1.8);
      ctx.closePath();
      ctx.fill();

      if (isLunging) {
        const by = 1.8 + jawDrop * 0.82;
        ctx.beginPath();
        ctx.moveTo(tx + 0.25, by);
        ctx.lineTo(tx + 1.2, by - 3.1);
        ctx.lineTo(tx + 2.15, by);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
  }

  public renderSeaSharks(sharks: SeaShark[], camera: Camera, time: number) {
    const ctx = this.ctx;
    sharks.forEach(s => {
      if (s.state === 'defeated') return;
      const sx = Math.round(s.x - camera.x);
      const sy = Math.round(s.y - camera.y);
      if (sx < -100 || sx > this.canvas.width + 100) return;

      const pal = this.getSharkPalette(s.variantIndex);
      const dir = s.facing === 'right' ? 1 : -1;

      ctx.save();
      if (s.hurtTimer > 0 && Math.floor(time * 24) % 2 === 0) {
        ctx.globalAlpha = 0.55;
      }

      if (s.state === 'stalking' || s.state === 'hunting_fish' || s.state === 'submerging') {
        // True-to-life shark patrolling/chasing right below ocean surface with IDENTICAL dorsal fin + tail fin tip!
        const tailWave = Math.sin(s.animTimer * (s.state === 'hunting_fish' ? 11 : 6)) * 2.5;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(dir, 1);

        // Submerged countershaded silhouette gliding beneath waves
        ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
        ctx.beginPath();
        ctx.ellipse(0, 8, 28, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Trailing upper caudal tail fin tip slicing the water behind dorsal
        ctx.fillStyle = pal.fin;
        ctx.beginPath();
        ctx.moveTo(-25, 4);
        ctx.quadraticCurveTo(-29, -4 + tailWave * 0.4, -32, -9 + tailWave * 0.5);
        ctx.lineTo(-22, 4);
        ctx.closePath();
        ctx.fill();

        // Identical swept-back Shark Dorsal Fin breaking the ocean surface!
        this.drawSharkDorsalFin(ctx, pal, 1.5, 4.5, 1.08);

        // Crisp white surface wake V-ripple around fin
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.88)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-18, 4.5);
        ctx.quadraticCurveTo(0, 2.5, 14, 4.5);
        ctx.stroke();
        ctx.restore();
      } else if (s.state === 'telegraph') {
        // Churning whitewater / warning ring right before Shark strikes (aqua foam for fish hunts, red ring for raft attacks)
        const pulse = 0.55 + 0.45 * Math.sin(time * 24);
        ctx.strokeStyle = s.targetFishId
          ? `rgba(56, 189, 248, ${(pulse * 0.9).toFixed(2)})`
          : `rgba(239, 68, 68, ${pulse.toFixed(2)})`;
        ctx.lineWidth = s.targetFishId ? 2.4 : 3;
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2, 30, 9.5, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(dir, 1);
        this.drawSharkDorsalFin(ctx, pal, 1.5, 4.5, 1.15);
        ctx.restore();
      } else if (s.state === 'lunging') {
        // Full realistic Shark breaching/snapping with wide-open jaws!
        ctx.save();
        ctx.translate(sx, sy);
        const pitch = s.targetFishId ? 0.22 : 0.42;
        ctx.rotate(s.facing === 'right' ? -pitch : pitch);
        this.drawSharkSprite(ctx, s.animTimer, 1.08, s.facing === 'left', s.variantIndex, true);
        ctx.restore();
      }

      ctx.restore();
      if (s.health < s.maxHealth) {
        this.drawEnemyHearts(ctx, sx, sy - 34, s.health, s.maxHealth);
      }
    });
  }

  public drawSeagullSprite(
    ctx: CanvasRenderingContext2D,
    animTime: number,
    scale: number = 1,
    flipLeft: boolean = false,
    variantIndex: number = 0,
    activity: CoastalSeagull['state'] = 'flying',
    hasFish: boolean = false,
    caughtFishSpecies: SeaFishSpecies = 'silver_mackerel',
    hasCrab: boolean = false,
    caughtCrabVariant: number = 0
  ) {
    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil(108 * s);
    const bh = Math.ceil(84 * s);
    const thickness = Math.max(1.35, Math.min(2.3, 1.55 * Math.sqrt(s)));
    if (this.lastRenderTime > 0) {
      const frameIdx = Math.floor((((animTime % 0.72) + 0.72) % 0.72) / 0.06);
      const qTime = frameIdx * 0.06;
      const preyTag = hasCrab ? `crab${Math.abs(caughtCrabVariant) % 3}` : hasFish ? caughtFishSpecies : '0';
      const baseKey = `gull_${Math.abs(variantIndex) % 4}_${flipLeft ? 1 : 0}_${activity}_${preyTag}_${Math.round(s * 6)}`;
      ctx.save();
      if (activity !== 'resting_on_raft' && activity !== 'resting_on_rock' && activity !== 'eaten') {
        ctx.translate(0, Math.sin(animTime * 8.5) * 1.6);
      }
      this.drawCyclicOutlinedStamp(
        ctx,
        baseKey,
        frameIdx,
        12,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh * 0.56),
        (octx) => this._drawSeagullSprite(octx, qTime, scale, flipLeft, variantIndex, activity, hasFish, caughtFishSpecies, hasCrab, caughtCrabVariant),
        thickness
      );
      ctx.restore();
      return;
    }
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh * 0.56),
      (octx) => this._drawSeagullSprite(octx, animTime, scale, flipLeft, variantIndex, activity, hasFish, caughtFishSpecies, hasCrab, caughtCrabVariant),
      thickness
    );
  }

  private _drawSeagullSprite(
    ctx: CanvasRenderingContext2D,
    animTime: number,
    scale: number = 1,
    flipLeft: boolean = false,
    variantIndex: number = 0,
    activity: CoastalSeagull['state'] = 'flying',
    hasFish: boolean = false,
    caughtFishSpecies: SeaFishSpecies = 'silver_mackerel',
    hasCrab: boolean = false,
    caughtCrabVariant: number = 0
  ) {
    // Stylized Handcrafted Coastal Gulls (Herring, Western, California & Harbor Gulls)
    const palettes = [
      { mantle: '#64748b', mantleMid: '#94a3b8', mantleLight: '#cbd5e1', primary: '#0f172a', body: '#ffffff', shade: '#dbeafe', beak: '#facc15', beakTip: '#eab308', legs: '#f59e0b', legsDark: '#d97706' },
      { mantle: '#475569', mantleMid: '#64748b', mantleLight: '#94a3b8', primary: '#09090b', body: '#ffffff', shade: '#e2e8f0', beak: '#fbbf24', beakTip: '#d97706', legs: '#fb923c', legsDark: '#ea580c' },
      { mantle: '#7c93ad', mantleMid: '#a8b8c8', mantleLight: '#e2e8f0', primary: '#1e293b', body: '#ffffff', shade: '#e0f2fe', beak: '#fde047', beakTip: '#eab308', legs: '#eab308', legsDark: '#ca8a04' },
      { mantle: '#52657a', mantleMid: '#7c8b99', mantleLight: '#cbd5e1', primary: '#0f172a', body: '#fcfcfc', shade: '#e2e8f0', beak: '#f59e0b', beakTip: '#d97706', legs: '#f97316', legsDark: '#c2410c' },
    ];
    const pal = palettes[Math.abs(variantIndex) % palettes.length];
    const isPerched = activity === 'resting_on_raft';

    ctx.save();
    ctx.scale(flipLeft ? -scale : scale, scale);

    if (isPerched) {
      // ── LIVELY STANDING-ON-RAFT ANIMATION ──
      // Subtle rhythmic standing breath, balance sway, periodic foot-shift step,
      // calm tucked wings (no flapping on the raft!), curious head bob/tilt, eye blink & cheerful squawk!
      const breath = Math.sin(animTime * 3.2) * 0.9;
      const sway = Math.sin(animTime * 1.8) * 0.045;
      const stepPhase = (animTime * 1.45) % (Math.PI * 2);
      const leftLift = stepPhase < 0.75 ? Math.sin((stepPhase / 0.75) * Math.PI) * 2.4 : 0;
      const rightLift = stepPhase > 3.14 && stepPhase < 3.89 ? Math.sin(((stepPhase - 3.14) / 0.75) * Math.PI) * 2.4 : 0;
      const headBob = Math.sin(animTime * 3.2 - 0.5) * 1.15;
      const headTilt = Math.sin(animTime * 1.6) * 0.12;
      const isBlinking = (animTime % 3.4) < 0.14;
      const isSquawking = (animTime % 4.8) > 4.25;
      const tailBalance = Math.sin(animTime * 3.2 + 0.8) * 0.07;

      // Ground contact shadow right on the raft planks
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0.5, 11.4, 9.2, 2.3, 0, 0, Math.PI * 2);
      ctx.fill();

      // 1. Standing Jointed Orange Legs & Planted Webbed Feet (animated weight-shift step!)
      const drawStandingLeg = (hipX: number, footX: number, lift: number, isBack: boolean) => {
        const kneeX = hipX - 1.2;
        const kneeY = 6.2 - lift * 0.5;
        const ankleY = 10.6 - lift;

        // Upper feathered thigh drumstick puff
        ctx.fillStyle = isBack ? pal.shade : pal.body;
        ctx.beginPath();
        ctx.ellipse(hipX, 3.0 + breath * 0.35, 2.5, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Jointed tarsus leg
        ctx.strokeStyle = isBack ? pal.legsDark : pal.legs;
        ctx.lineWidth = 2.0;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(hipX, 3.6 + breath * 0.35);
        ctx.lineTo(kneeX, kneeY);
        ctx.lineTo(footX, ankleY);
        ctx.stroke();

        // Wide 3-toed webbed gull foot planted flat on raft planks (curls slightly when lifted!)
        ctx.fillStyle = isBack ? pal.legsDark : pal.legs;
        ctx.beginPath();
        ctx.moveTo(footX - 3.2, ankleY + 0.9 + lift * 0.2);
        ctx.lineTo(footX, ankleY - 0.6);
        ctx.lineTo(footX + 4.4, ankleY + 0.9 + lift * 0.15);
        ctx.lineTo(footX + 1.2, ankleY + 1.2);
        ctx.closePath();
        ctx.fill();
      };

      drawStandingLeg(-2.8, -3.2, leftLift, true);
      drawStandingLeg(2.6, 3.0, rightLift, false);

      // Torso + Head pivot gently with balance sway & breathing
      ctx.save();
      ctx.translate(0, breath * 0.65);
      ctx.rotate(sway);

      // 2. Crisp White Fan Tail balancing gently
      ctx.save();
      ctx.translate(-9.5, -1.2);
      ctx.rotate(tailBalance);
      ctx.fillStyle = pal.shade;
      ctx.beginPath();
      ctx.moveTo(0, -1.5);
      ctx.lineTo(-8.5, -2.5);
      ctx.lineTo(-9.2, 2.2);
      ctx.lineTo(0, 2.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.moveTo(0, -2.2);
      ctx.lineTo(-8.0, -3.0);
      ctx.lineTo(-7.8, 0.8);
      ctx.lineTo(0, 1.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 3. Plump Upright Pure-White Gull Chest & Belly (with soft sky-tint underbelly shading)
      ctx.fillStyle = pal.shade;
      ctx.beginPath();
      ctx.ellipse(-0.4, -1.2, 11.0, 6.2, -0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.ellipse(0.4, -2.4, 10.2, 5.4, -0.14, 0, Math.PI * 2);
      ctx.fill();
      // Fluffy breast feather highlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(6.5, -1.8, 4.0, 0, Math.PI * 2);
      ctx.fill();

      // 4. Layered Folded Slate Mantle Wing (calmly tucked at rest — no flapping on the raft!)
      ctx.save();
      ctx.translate(-1.5, -3.4);
      ctx.rotate(-0.06);

      // Folded jet-black primary wingtips extending past white tail
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.moveTo(-6.5, -1.2);
      ctx.lineTo(-16.2, 1.2);
      ctx.lineTo(-15.0, 3.8);
      ctx.lineTo(-6.0, 2.4);
      ctx.closePath();
      ctx.fill();
      // Signature white mirror spots on folded black primary tips
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-13.8, 1.2, 1.8, 1.2);
      ctx.fillRect(-11.2, 0.6, 1.5, 1.1);

      // Main folded slate wing coverts
      ctx.fillStyle = pal.mantle;
      ctx.beginPath();
      ctx.ellipse(-1.4, 0.2, 8.8, 4.0, -0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.mantleMid;
      ctx.beginPath();
      ctx.ellipse(-0.8, -0.5, 7.6, 3.0, -0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.mantleLight;
      ctx.beginPath();
      ctx.ellipse(0.4, -1.3, 5.4, 1.8, -0.06, 0, Math.PI * 2);
      ctx.fill();
      // Crisp white tertial crescent edge
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-8.8, -1.0, 2.6, 3.4);
      // Individual layered wing feather scallop lines
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.lineWidth = 0.9;
      for (let f = 0; f < 3; f++) {
        ctx.beginPath();
        ctx.arc(-4.5 + f * 3.4, 0.6, 2.0, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
      ctx.restore();

      // 5. Proud Upright Curved Neck & Expressive Standing Head
      ctx.fillStyle = pal.shade;
      ctx.beginPath();
      ctx.ellipse(6.0, -6.8 + headBob * 0.45, 4.2, 5.4, 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.ellipse(6.5, -7.2 + headBob * 0.45, 3.8, 5.0, 0.16, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(8.0, -11.4 + headBob);
      ctx.rotate(headTilt - (isSquawking ? 0.18 : 0));

      // Rounded coastal gull head with subtle crown fluff
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.3, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-0.8, -1.4, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Expressive Gull Eye (with red orbital ring, pale gold iris, pupil & crisp catchlight!)
      if (isBlinking) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(1.7, -0.5, 1.5, 0.15, Math.PI - 0.15);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(1.7, -0.5, 2.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(1.7, -0.5, 1.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(2.0, -0.5, 0.92, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(1.3, -1.3, 0.85, 0.85);
      }

      // Golden-Yellow Hooked Gull Bill with Crimson Gonys Spot (opens during cheerful squawk!)
      const mouthOpen = isSquawking ? 1.8 : 0;
      ctx.fillStyle = pal.beak;
      // Upper mandible
      ctx.beginPath();
      ctx.moveTo(4.0, -1.3);
      ctx.quadraticCurveTo(9.4, -1.5 - mouthOpen * 0.4, 11.4, 0.4 - mouthOpen * 0.5);
      ctx.lineTo(4.0, 0.6);
      ctx.closePath();
      ctx.fill();
      // Lower mandible
      ctx.fillStyle = pal.beakTip;
      ctx.beginPath();
      ctx.moveTo(4.0, 0.5 + mouthOpen * 0.3);
      ctx.lineTo(10.0, 1.2 + mouthOpen * 0.85);
      ctx.lineTo(4.0, 1.9 + mouthOpen * 0.5);
      ctx.closePath();
      ctx.fill();
      // Signature crimson gonys spot
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(8.1, 1.0 + mouthOpen * 0.45, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    } else {
      // ── SOARING / DIVING COASTAL SEAGULL ──
      const flap = Math.sin(animTime * 9.0) * 9.5;

      // 1. Far Graceful Angled Gull Wing
      ctx.fillStyle = pal.mantle;
      ctx.beginPath();
      ctx.moveTo(-1, -2.5);
      ctx.quadraticCurveTo(-7, -11 - flap * 0.55, -17.5, -14.5 - flap * 0.85);
      ctx.lineTo(-10, -8 - flap * 0.45);
      ctx.lineTo(4, -4 - flap * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.moveTo(-12.5, -11.2 - flap * 0.65);
      ctx.lineTo(-19.0, -15.2 - flap * 0.9);
      ctx.lineTo(-14.5, -9.8 - flap * 0.58);
      ctx.closePath();
      ctx.fill();

      // 2. Crisp Pure-White Fan Tail with soft feather notches
      ctx.fillStyle = pal.shade;
      ctx.beginPath();
      ctx.moveTo(-9, -2.2);
      ctx.lineTo(-20.0, -4.6);
      ctx.lineTo(-18.6, -1.2);
      ctx.lineTo(-20.0, 2.4);
      ctx.lineTo(-9, 2.0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.moveTo(-9, -2.5);
      ctx.lineTo(-19.2, -4.4);
      ctx.lineTo(-19.2, 1.4);
      ctx.lineTo(-9, 1.2);
      ctx.closePath();
      ctx.fill();

      // 3. Tucked webbed orange feet (extend down when approaching raft to land!)
      if (activity === 'approaching_raft') {
        ctx.strokeStyle = pal.legs;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-3, 2.5); ctx.lineTo(-1, 8.8);
        ctx.moveTo(1.5, 2.5); ctx.lineTo(3.5, 8.6);
        ctx.stroke();
        ctx.fillStyle = pal.legs;
        ctx.fillRect(-3, 8.4, 4.2, 1.6);
        ctx.fillRect(1.5, 8.2, 4.2, 1.6);
      } else {
        ctx.fillStyle = pal.legs;
        ctx.fillRect(-10.5, 2.2, 5.8, 2.0);
      }

      // 4. Smooth Pearlescent White Gull Torso & Head
      ctx.fillStyle = pal.shade;
      ctx.beginPath();
      ctx.ellipse(-0.5, -0.6, 11.4, 4.8, -0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.ellipse(-0.3, -1.6, 10.8, 4.2, -0.04, 0, Math.PI * 2);
      ctx.fill();

      // Streamlined gull head
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.ellipse(10.4, -3.6, 5.1, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp eye with red orbital ring, golden iris & white catchlight
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(11.8, -4.1, 1.75, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(11.8, -4.1, 1.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(12.0, -4.1, 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(11.5, -4.8, 0.75, 0.75);

      // Golden yellow hooked gull bill with crimson gonys spot
      ctx.fillStyle = pal.beak;
      ctx.beginPath();
      ctx.moveTo(14.5, -4.6);
      ctx.quadraticCurveTo(19.6, -4.5, 21.5, -2.3);
      ctx.lineTo(14.5, -1.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(18.3, -2.4, 1.1, 0, Math.PI * 2);
      ctx.fill();

      // 5. Exact Caught Sea Fish Species OR Rock Crab wiggling inside the Seagull's Beak!
      if (hasCrab) {
        ctx.save();
        ctx.translate(19.6, 2.2);
        ctx.rotate(Math.sin(animTime * 14) * 0.16);
        this._drawRockCrabBody(ctx, animTime * 2.2, 0.72, caughtCrabVariant);
        ctx.restore();
      } else if (hasFish) {
        ctx.save();
        ctx.translate(19.8, -1.0);
        ctx.rotate(0.28 + Math.sin(animTime * 15) * 0.14);
        ctx.scale(-0.78, 0.78);
        this._drawSeaFishBody(ctx, caughtFishSpecies, animTime * 2.2);
        ctx.restore();
      }

      // 6. Near Graceful Herring Gull Wing
      ctx.fillStyle = pal.mantle;
      ctx.beginPath();
      ctx.moveTo(-2, -1.8);
      ctx.quadraticCurveTo(-8, -12 + flap * 0.6, -19.5, -15.8 + flap);
      ctx.lineTo(-10, -7.5 + flap * 0.45);
      ctx.lineTo(5, -4.2 + flap * 0.25);
      ctx.lineTo(4, 0.6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = pal.mantleMid;
      ctx.beginPath();
      ctx.moveTo(-1, -1.8);
      ctx.quadraticCurveTo(-6, -8.8 + flap * 0.45, -13.5, -11.8 + flap * 0.72);
      ctx.lineTo(3.8, -3.6 + flap * 0.2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = pal.mantleLight;
      ctx.beginPath();
      ctx.moveTo(0, -2.0);
      ctx.quadraticCurveTo(-4, -6.5 + flap * 0.35, -9, -8.5 + flap * 0.5);
      ctx.lineTo(3.2, -3.2 + flap * 0.18);
      ctx.closePath();
      ctx.fill();

      // Crisp white trailing feather border
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-11, -8 + flap * 0.48);
      ctx.lineTo(3, -3.5 + flap * 0.22);
      ctx.stroke();

      // Jet-black outer primary tips + signature white mirror dot!
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.moveTo(-13, -11.8 + flap * 0.75);
      ctx.lineTo(-21.0, -16.6 + flap * 1.04);
      ctx.lineTo(-15.5, -10.5 + flap * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-18.0, -13.8 + flap * 0.88, 1.8, 1.3);
    }

    ctx.restore();
  }

  public renderCoastalSeagulls(seagulls: CoastalSeagull[], camera: Camera, time: number) {
    const ctx = this.ctx;
    seagulls.forEach(g => {
      if (g.state === 'eaten') return;
      const sx = Math.round(g.x - camera.x);
      const sy = Math.round(g.y - camera.y);
      if (sx < -80 || sx > this.canvas.width + 80) return;

      ctx.save();
      ctx.translate(sx, sy);
      if (g.state === 'diving_fish' || g.state === 'diving_crab') {
        ctx.rotate(g.facing === 'right' ? 0.45 : -0.45);
      }
      const spriteState = g.state === 'resting_on_rock' ? 'resting_on_raft' : g.state;
      this.drawSeagullSprite(
        ctx,
        g.animTimer + time * 0.2,
        1.05,
        g.facing === 'left',
        g.variantIndex,
        spriteState,
        g.hasFish,
        g.caughtFishSpecies || 'silver_mackerel',
        Boolean(g.hasCrab),
        g.caughtCrabVariant ?? 0
      );
      ctx.restore();
    });
  }

  // ═══════════════════════════════════════════════════════════════════════
  // VIBRANT MULTI-SPECIES OCEAN FISH (PECKERIN COAST)
  // ═══════════════════════════════════════════════════════════════════════

  private _drawSeaFishBody(
    ctx: CanvasRenderingContext2D,
    species: SeaFishSpecies,
    animTime: number
  ) {
    const tailWag = Math.sin(animTime * 9.5) * 2.4;
    const finFlutter = Math.sin(animTime * 7.5) * 0.24;

    const drawGlossyEye = (ex: number, ey: number, ringCol: string, r: number = 1.75) => {
      ctx.fillStyle = ringCol;
      ctx.beginPath();
      ctx.arc(ex, ey, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(ex + 0.3, ey, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 0.15, ey - 0.55, r * 0.34, 0, Math.PI * 2);
      ctx.arc(ex + 0.55, ey + 0.35, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    };

    if (species === 'clownfish') {
      // Vibrant Handcrafted Reef Clownfish with glossy gradient scales & scalloped fins
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.quadraticCurveTo(-14, -5.8 + tailWag * 0.65, -15, tailWag * 0.4);
      ctx.quadraticCurveTo(-14, 5.8 + tailWag * 0.65, -7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(-1, -5.4, 6.2, 2.9, -0.1, 0, Math.PI * 2);
      ctx.ellipse(-2, 5.2, 4.8, 2.3, 0.1, 0, Math.PI * 2);
      ctx.fill();

      const cfGrad = ctx.createLinearGradient(0, -5.5, 0, 5.5);
      cfGrad.addColorStop(0, '#ea580c');
      cfGrad.addColorStop(0.5, '#fb923c');
      cfGrad.addColorStop(1, '#fdba74');
      ctx.fillStyle = cfGrad;
      ctx.beginPath();
      ctx.ellipse(0.5, 0, 9.5, 5.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3 crisp rounded white bands with black edges
      const stripes = [
        { x: 4.2, w: 2.0, h: 8.6 },
        { x: -0.6, w: 2.3, h: 10.2 },
        { x: -5.8, w: 1.7, h: 6.4 },
      ];
      stripes.forEach(st => {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(st.x - st.w / 2 - 0.6, -st.h / 2, st.w + 1.2, st.h, 1.2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(st.x - st.w / 2, -st.h / 2 + 0.5, st.w, st.h - 1, 0.9);
        ctx.fill();
      });

      // Wet dorsal specular sheen
      ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.beginPath();
      ctx.ellipse(1.5, -2.8, 5.4, 1.1, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(1.5, 1.4);
      ctx.rotate(finFlutter);
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.ellipse(-1.5, 1.8, 3.4, 1.9, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawGlossyEye(6.6, -1.2, '#fef08a', 1.8);
    } else if (species === 'blue_tang') {
      // Royal Blue Reef Tang with luminous cobalt gradient & golden wedge tail
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-7.5, 0);
      ctx.lineTo(-15.0, -5.5 + tailWag * 0.7);
      ctx.lineTo(-13.4, tailWag * 0.3);
      ctx.lineTo(-15.0, 5.5 + tailWag * 0.7);
      ctx.closePath();
      ctx.fill();

      const btGrad = ctx.createLinearGradient(0, -6.5, 0, 6.5);
      btGrad.addColorStop(0, '#1d4ed8');
      btGrad.addColorStop(0.55, '#2563eb');
      btGrad.addColorStop(1, '#38bdf8');
      ctx.fillStyle = btGrad;
      ctx.beginPath();
      ctx.ellipse(0.5, 0, 10.0, 6.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Iconic jet-black painter's palette marking
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(6.4, -2.6);
      ctx.quadraticCurveTo(0, -5.9, -8.0, -1.6);
      ctx.quadraticCurveTo(-2, -0.4, 2.5, -2.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(-1.2, -2.3, 2.9, 1.4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(1.2, 1.8);
      ctx.rotate(finFlutter);
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(-1.5, 1.5, 3.2, 1.6, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawGlossyEye(6.8, -1.0, '#fef08a', 1.75);
    } else if (species === 'red_snapper') {
      // Glossy Crimson-Red Coastal Snapper with scalloped iridescent scales
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.moveTo(-7.5, 0);
      ctx.lineTo(-15.8, -6.0 + tailWag * 0.7);
      ctx.lineTo(-11.8, tailWag * 0.3);
      ctx.lineTo(-15.8, 6.0 + tailWag * 0.7);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#be123c';
      ctx.beginPath();
      ctx.moveTo(4.5, -4.4);
      ctx.lineTo(1.5, -8.5);
      ctx.lineTo(-1.2, -6.6);
      ctx.lineTo(-3.8, -8.0);
      ctx.lineTo(-6.5, -4.0);
      ctx.closePath();
      ctx.fill();

      const rsGrad = ctx.createLinearGradient(0, -5, 0, 5);
      rsGrad.addColorStop(0, '#e11d48');
      rsGrad.addColorStop(0.55, '#fb7185');
      rsGrad.addColorStop(1, '#ffe4e6');
      ctx.fillStyle = rsGrad;
      ctx.beginPath();
      ctx.ellipse(0.8, 0, 10.4, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Delicate scalloped scale sheen
      ctx.strokeStyle = 'rgba(255, 228, 230, 0.72)';
      ctx.lineWidth = 0.9;
      for (let sc = 0; sc < 3; sc++) {
        ctx.beginPath();
        ctx.arc(-3.5 + sc * 2.8, -0.8 + (sc % 2) * 1.4, 1.5, -0.8, 0.8);
        ctx.stroke();
      }

      ctx.strokeStyle = '#9f1239';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(4.2, 0, 3.2, 1.0, 2.3);
      ctx.stroke();

      drawGlossyEye(7.3, -1.1, '#fde047', 1.85);
    } else if (species === 'golden_angelfish') {
      // Regal Tall Diamond Golden Angelfish with Turquoise Flowing Ribbon Fins
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-6.5, 0);
      ctx.lineTo(-13.8, -5.0 + tailWag * 0.7);
      ctx.lineTo(-12.2, tailWag * 0.3);
      ctx.lineTo(-13.8, 5.0 + tailWag * 0.7);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.moveTo(4.5, -4.5);
      ctx.quadraticCurveTo(-2, -14.0, -11.0, -11.8 + tailWag * 0.35);
      ctx.lineTo(-6.5, -3.5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(4.0, 4.5);
      ctx.quadraticCurveTo(-2, 13.5, -10.5, 11.5 + tailWag * 0.35);
      ctx.lineTo(-6.5, 3.5);
      ctx.closePath();
      ctx.fill();

      const gaGrad = ctx.createLinearGradient(0, -8, 0, 8);
      gaGrad.addColorStop(0, '#fde047');
      gaGrad.addColorStop(0.55, '#facc15');
      gaGrad.addColorStop(1, '#f59e0b');
      ctx.fillStyle = gaGrad;
      ctx.beginPath();
      ctx.moveTo(9.4, 0);
      ctx.quadraticCurveTo(2.5, -8.8, -7.6, -3.2);
      ctx.lineTo(-7.6, 3.2);
      ctx.quadraticCurveTo(2.5, 8.8, 9.4, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0369a1';
      ctx.beginPath();
      ctx.roundRect(-0.9, -6.4, 2.3, 12.8, 1);
      ctx.roundRect(-5.1, -4.8, 2.0, 9.6, 1);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-0.2, -5.8, 0.9, 11.6);

      drawGlossyEye(5.4, -1.2, '#ffffff', 1.75);
    } else if (species === 'silver_mackerel') {
      // 'silver_mackerel': Sleek Metallic Teal-Blue & Chrome Silver Coastal Mackerel
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.moveTo(-8.5, 0);
      ctx.lineTo(-16.2, -5.8 + tailWag * 0.75);
      ctx.lineTo(-12.2, tailWag * 0.3);
      ctx.lineTo(-16.2, 5.8 + tailWag * 0.75);
      ctx.closePath();
      ctx.fill();

      const mkGrad = ctx.createLinearGradient(0, -4.5, 0, 4.5);
      mkGrad.addColorStop(0, '#0284c7');
      mkGrad.addColorStop(0.45, '#38bdf8');
      mkGrad.addColorStop(0.65, '#f1f5f9');
      mkGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = mkGrad;
      ctx.beginPath();
      ctx.ellipse(0.5, 0, 10.8, 4.3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Signature wavy dark blue mackerel stripes
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = 1.25;
      for (let sx = -5.5; sx <= 3.5; sx += 2.8) {
        ctx.beginPath();
        ctx.moveTo(sx, -3.7);
        ctx.quadraticCurveTo(sx + 0.8, -1.8, sx - 0.5, -0.3);
        ctx.stroke();
      }

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(1.5, -3.9);
      ctx.lineTo(-2.5, -7.0);
      ctx.lineTo(-3.5, -3.6);
      ctx.closePath();
      ctx.fill();

      drawGlossyEye(7.5, -0.7, '#ffffff', 1.7);
    } else if (species === 'catfish') {
      // Whiskered Bayou Channel Catfish with broad slate-olive body & 4 iconic barbels!
      ctx.fillStyle = '#4b5563';
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.quadraticCurveTo(-14, -5.5 + tailWag * 0.65, -16, -4 + tailWag * 0.85);
      ctx.lineTo(-13, tailWag * 0.4);
      ctx.lineTo(-16, 4 + tailWag * 0.85);
      ctx.quadraticCurveTo(-14, 5.5 + tailWag * 0.65, -7, 0);
      ctx.closePath();
      ctx.fill();

      const catGrad = ctx.createLinearGradient(0, -6, 0, 6);
      catGrad.addColorStop(0, '#374151');
      catGrad.addColorStop(0.55, '#6b7280');
      catGrad.addColorStop(1, '#e5e7eb');
      ctx.fillStyle = catGrad;
      ctx.beginPath();
      ctx.ellipse(0.5, 0, 11.2, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Speckled olive catfish spots
      ctx.fillStyle = '#1f2937';
      for (const [dx, dy, r] of [[-4, -2, 1.1], [-1, 1, 1.0], [2, -2.5, 0.9], [4.5, 0.8, 1.0], [-6.5, 1.2, 0.8]]) {
        ctx.beginPath();
        ctx.arc(dx, dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Small dorsal spine fin
      ctx.fillStyle = '#4b5563';
      ctx.beginPath();
      ctx.moveTo(2, -4.8);
      ctx.lineTo(-2.5, -8.5);
      ctx.lineTo(-3.5, -4.5);
      ctx.closePath();
      ctx.fill();

      // Signature long sweeping catfish whiskers (barbels)
      ctx.strokeStyle = '#d1d5db';
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      const wWiggle = Math.sin(animTime * 6) * 1.1;
      ctx.beginPath();
      ctx.moveTo(10.5, 0.2); ctx.quadraticCurveTo(15.5, -2.5 + wWiggle, 18.2, -5.2 + wWiggle);
      ctx.moveTo(10.5, 1.2); ctx.quadraticCurveTo(15.2, 2.5 + wWiggle * 0.6, 17.8, 5.5 + wWiggle);
      ctx.moveTo(9.8, 2.6); ctx.quadraticCurveTo(13, 5.2, 14.2, 7.2);
      ctx.stroke();

      drawGlossyEye(7.8, -1.5, '#fef08a', 1.6);
    } else if (species === 'alligator_gar') {
      // Sleek Armored Alligator Gar with long toothed snout & olive-gold diamond scales
      ctx.fillStyle = '#4d7c0f';
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.quadraticCurveTo(-15, -4.5 + tailWag * 0.6, -16.5, -1.5 + tailWag * 0.7);
      ctx.lineTo(-16, 2.5 + tailWag * 0.7);
      ctx.quadraticCurveTo(-14, 4.5 + tailWag * 0.6, -10, 0);
      ctx.closePath();
      ctx.fill();

      const garGrad = ctx.createLinearGradient(0, -4, 0, 4);
      garGrad.addColorStop(0, '#365314');
      garGrad.addColorStop(0.5, '#65a30d');
      garGrad.addColorStop(1, '#d9f99d');
      ctx.fillStyle = garGrad;
      ctx.beginPath();
      ctx.ellipse(-1, 0, 12.2, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      // Long narrow gar snout
      ctx.beginPath();
      ctx.moveTo(9, -2.1);
      ctx.lineTo(18.5, -0.5);
      ctx.lineTo(18.5, 0.8);
      ctx.lineTo(9, 2.1);
      ctx.closePath();
      ctx.fill();
      // Tiny sharp gar teeth
      ctx.fillStyle = '#ffffff';
      for (let tx = 11; tx <= 17; tx += 2) {
        ctx.fillRect(tx, 0.5, 0.8, 1.3);
      }
      // Armored olive-gold side spots
      ctx.fillStyle = '#1a2e05';
      for (const sx of [-7, -3.5, 0, 3.5, 6.5]) {
        ctx.fillRect(sx, -1.5, 1.8, 1.4);
      }
      drawGlossyEye(9.6, -0.8, '#fde047', 1.45);
    } else if (species === 'golden_koi') {
      // Shimmering Golden Bayou Koi with flowing orange-cream calico swirls
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.quadraticCurveTo(-14.5, -6.8 + tailWag * 0.7, -16.5, -4.5 + tailWag);
      ctx.quadraticCurveTo(-12.5, tailWag * 0.4, -16.5, 4.5 + tailWag);
      ctx.quadraticCurveTo(-14.5, 6.8 + tailWag * 0.7, -7, 0);
      ctx.closePath();
      ctx.fill();

      // Flowing pectoral silk fins
      ctx.fillStyle = 'rgba(254, 243, 199, 0.88)';
      ctx.beginPath();
      ctx.ellipse(2, 5.2, 5.2, 2.4, 0.4 + finFlutter * 0.3, 0, Math.PI * 2);
      ctx.fill();

      const koiGrad = ctx.createLinearGradient(0, -5.5, 0, 5.5);
      koiGrad.addColorStop(0, '#d97706');
      koiGrad.addColorStop(0.5, '#fbbf24');
      koiGrad.addColorStop(1, '#fef9c3');
      ctx.fillStyle = koiGrad;
      ctx.beginPath();
      ctx.ellipse(0.5, 0, 10.2, 5.3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Vivid calico orange & ivory markings
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.ellipse(4.5, -1.8, 3.8, 2.4, 0.2, 0, Math.PI * 2);
      ctx.ellipse(-3.5, -1.4, 3.2, 2.2, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0.2, 1.5, 3.1, 2.0, 0.1, 0, Math.PI * 2);
      ctx.fill();

      drawGlossyEye(7.8, -0.8, '#fffbeb', 1.65);
    } else if (species === 'bayou_bass') {
      // Plump Emerald Bayou Largemouth Bass with dark jagged lateral stripe
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.quadraticCurveTo(-14.5, -6.2 + tailWag * 0.65, -16, -4.5 + tailWag * 0.8);
      ctx.lineTo(-13.5, tailWag * 0.4);
      ctx.lineTo(-16, 4.5 + tailWag * 0.8);
      ctx.quadraticCurveTo(-14.5, 6.2 + tailWag * 0.65, -8, 0);
      ctx.closePath();
      ctx.fill();

      // Spiny dorsal crest
      ctx.fillStyle = '#166534';
      ctx.beginPath();
      ctx.moveTo(4, -5.0);
      ctx.lineTo(1.5, -8.8);
      ctx.lineTo(-0.5, -6.2);
      ctx.lineTo(-3, -8.4);
      ctx.lineTo(-5, -4.8);
      ctx.closePath();
      ctx.fill();

      const bassGrad = ctx.createLinearGradient(0, -6, 0, 6);
      bassGrad.addColorStop(0, '#14532d');
      bassGrad.addColorStop(0.5, '#4d7c0f');
      bassGrad.addColorStop(0.75, '#d9f99d');
      bassGrad.addColorStop(1, '#fefce8');
      ctx.fillStyle = bassGrad;
      ctx.beginPath();
      ctx.ellipse(0.5, 0, 10.6, 5.7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Iconic jagged dark horizontal bass stripe
      ctx.fillStyle = '#0f291e';
      for (let bx = -6; bx <= 5.5; bx += 2.6) {
        ctx.fillRect(bx, -0.8 + (bx % 2 === 0 ? -0.6 : 0.4), 2.2, 2.0);
      }

      drawGlossyEye(7.8, -1.2, '#fef08a', 1.75);
    } else if (species === 'spoonbill_paddlefish') {
      // Unique Bayou Spoonbill Paddlefish with long flat paddle rostrum & dusky blue-slate body
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.quadraticCurveTo(-14.5, -6.5 + tailWag * 0.7, -16.5, -6 + tailWag * 0.85);
      ctx.lineTo(-12.5, tailWag * 0.35);
      ctx.lineTo(-16.5, 5.2 + tailWag * 0.85);
      ctx.quadraticCurveTo(-14.5, 6 + tailWag * 0.7, -9, 0);
      ctx.closePath();
      ctx.fill();

      // Distinctive long flat spoonbill paddle snout
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(6, -1.8);
      ctx.lineTo(18.5, -2.5);
      ctx.quadraticCurveTo(21.2, 0, 18.5, 2.2);
      ctx.lineTo(6, 1.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(9, -1.1, 8.5, 1.1);

      const spGrad = ctx.createLinearGradient(0, -5, 0, 5);
      spGrad.addColorStop(0, '#1e293b');
      spGrad.addColorStop(0.55, '#475569');
      spGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = spGrad;
      ctx.beginPath();
      ctx.ellipse(-1, 0, 10.2, 4.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Swept dorsal fin
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(-1, -4.3);
      ctx.lineTo(-5.5, -8.5);
      ctx.lineTo(-6, -3.5);
      ctx.closePath();
      ctx.fill();

      drawGlossyEye(5.6, -1.0, '#e2e8f0', 1.4);
    }
  }

  public drawSeaFishSprite(
    ctx: CanvasRenderingContext2D,
    species: SeaFishSpecies,
    animTime: number,
    scale: number = 1,
    flipLeft: boolean = false
  ) {
    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil(52 * s);
    const bh = Math.ceil(42 * s);
    const thickness = Math.max(1.25, Math.min(2.2, 1.45 * Math.sqrt(s)));
    if (this.lastRenderTime > 0) {
      const frameIdx = Math.floor((((animTime % 0.72) + 0.72) % 0.72) / 0.06);
      const qTime = frameIdx * 0.06;
      const baseKey = `fish_${species}_${flipLeft ? 1 : 0}_${Math.round(s * 6)}`;
      ctx.save();
      ctx.translate(0, Math.sin(animTime * 5.2) * 1.2);
      ctx.rotate(Math.sin(animTime * 6.4) * 0.045);
      this.drawCyclicOutlinedStamp(
        ctx,
        baseKey,
        frameIdx,
        12,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh / 2),
        (octx) => {
          octx.save();
          octx.scale(flipLeft ? -scale : scale, scale);
          this._drawSeaFishBody(octx, species, qTime);
          octx.restore();
        },
        thickness
      );
      ctx.restore();
      return;
    }
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh / 2),
      (octx) => {
        octx.save();
        octx.scale(flipLeft ? -scale : scale, scale);
        this._drawSeaFishBody(octx, species, animTime);
        octx.restore();
      },
      thickness
    );
  }

  public renderSeaFish(fishList: SeaFish[], camera: Camera, time: number) {
    const ctx = this.ctx;
    fishList.forEach(fish => {
      if (fish.caught) return;
      const sx = Math.round(fish.x - camera.x);
      const sy = Math.round(fish.y - camera.y);
      if (sx < -60 || sx > this.canvas.width + 60) return;

      ctx.save();
      // Subtle underwater shimmer trail bubbles behind swimming fish
      const bubbleX = sx + (fish.facing === 'right' ? -15 : 15);
      const bubbleBob = Math.sin(time * 5 + fish.swimPhase) * 3;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.fillRect(Math.round(bubbleX - 2), Math.round(sy - 4 + bubbleBob), 4, 4);
      ctx.fillRect(Math.round(bubbleX + (fish.facing === 'right' ? -7 : 5)), Math.round(sy - 7 - bubbleBob * 0.5), 3, 3);

      ctx.translate(sx, sy);
      this.drawSeaFishSprite(ctx, fish.species, time + fish.swimPhase, fish.size, fish.facing === 'left');
      ctx.restore();
    });
  }

  // Detailed Real-Life Coastal Rock Crab (3 natural species palettes, scuttling legs, snapping claws, stalked eyes!)
  public drawRockCrabSprite(
    ctx: CanvasRenderingContext2D,
    animTime: number,
    scale: number = 1,
    variantIndex: number = 0
  ) {
    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil(46 * s);
    const bh = Math.ceil(36 * s);
    const thickness = Math.max(1.3, Math.min(2.2, 1.55 * Math.sqrt(s)));
    if (this.lastRenderTime > 0) {
      const frameIdx = Math.floor((((animTime % 0.72) + 0.72) % 0.72) / 0.06);
      const qTime = frameIdx * 0.06;
      const baseKey = `crab_${Math.abs(variantIndex) % 3}_${Math.round(s * 6)}`;
      ctx.save();
      ctx.translate(0, Math.sin(animTime * 9.5) * 0.7);
      this.drawCyclicOutlinedStamp(
        ctx,
        baseKey,
        frameIdx,
        12,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh * 0.68),
        (octx) => this._drawRockCrabBody(octx, qTime, scale, variantIndex),
        thickness
      );
      ctx.restore();
      return;
    }
    this.drawCartoonOutlined(
      ctx,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh * 0.68),
      (octx) => this._drawRockCrabBody(octx, animTime, scale, variantIndex),
      thickness
    );
  }

  private _drawRockCrabBody(
    ctx: CanvasRenderingContext2D,
    animTime: number,
    scale: number = 1,
    variantIndex: number = 0
  ) {
    const palettes = [
      { shell: '#dc2626', light: '#f97316', belly: '#fed7aa', claw: '#ef4444', tip: '#fef3c7', leg: '#b91c1c' }, // Scarlet Rock Crab
      { shell: '#0284c7', light: '#38bdf8', belly: '#e0f2fe', claw: '#0369a1', tip: '#f43f5e', leg: '#334155' }, // Atlantic Blue Crab
      { shell: '#d97706', light: '#fbbf24', belly: '#fef3c7', claw: '#ea580c', tip: '#fffbeb', leg: '#92400e' }, // Golden Dungeness Crab
    ];
    const pal = palettes[Math.abs(variantIndex) % palettes.length];

    ctx.save();
    ctx.scale(scale, scale);

    const legStep = Math.sin(animTime * 9.5) * 1.8;
    const clawSnap = Math.sin(animTime * 4.2) * 0.14;

    // 6 jointed scuttling legs (3 left, 3 right)
    ctx.strokeStyle = pal.leg;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const dir of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const w = (i % 2 === 0 ? legStep : -legStep) * dir;
        const baseX = dir * (6 + i * 1.4);
        const baseY = -2 + i * 2.2;
        const kneeX = dir * (12.5 + i * 1.2);
        const kneeY = -3 + i * 2.4 + w * 0.5;
        const footX = dir * (15 + i * 1.2);
        const footY = 4 + i * 1.4 + w;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.lineTo(kneeX, kneeY);
        ctx.lineTo(footX, footY);
        ctx.stroke();
      }
    }

    // Two raised curved pincer claws (chelae)
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * 9.5, -5.5);
      ctx.rotate(dir * (0.28 + clawSnap));
      // Claw arm
      ctx.strokeStyle = pal.leg;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(dir * 3.5, -4.5);
      ctx.stroke();
      // Plump pincer claw body
      ctx.fillStyle = pal.claw;
      ctx.beginPath();
      ctx.ellipse(dir * 4.5, -7.2, 4.0, 2.8, dir * 0.4, 0, Math.PI * 2);
      ctx.fill();
      // Ivory/tipped pincer scissor jaws
      ctx.fillStyle = pal.tip;
      ctx.beginPath();
      ctx.moveTo(dir * 3.0, -8.5);
      ctx.lineTo(dir * 0.8, -11.5);
      ctx.lineTo(dir * 4.5, -9.6);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(dir * 5.8, -8.2);
      ctx.lineTo(dir * 7.8, -11.2);
      ctx.lineTo(dir * 6.5, -6.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Broad oval coastal carapace
    ctx.fillStyle = pal.shell;
    ctx.beginPath();
    ctx.ellipse(0, -3.5, 10.5, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sunlit dorsal shell ridge & natural speckles
    ctx.fillStyle = pal.light;
    ctx.beginPath();
    ctx.ellipse(0, -5.2, 7.6, 3.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.belly;
    ctx.beginPath();
    ctx.ellipse(0, 0.8, 6.5, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.tip;
    ctx.fillRect(-4.5, -5.8, 1.8, 1.4);
    ctx.fillRect(2.6, -5.6, 1.8, 1.4);
    ctx.fillRect(-0.8, -7.0, 1.6, 1.2);

    // Pair of alert stalked eyes
    for (const dir of [-1, 1]) {
      ctx.fillStyle = pal.leg;
      ctx.fillRect(dir * 3.2 - 0.8, -11.2, 1.6, 3.6);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(dir * 3.2, -11.6, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(dir * 3.2 - 0.6, -12.3, 1.0, 1.0);
    }

    ctx.restore();
  }

  // Detailed Real-Life Reef Sea Starfish (4 vibrant species palettes, 5 plump arms, ossicle dots, cached for zero lag!)
  public drawStarfishSprite(
    ctx: CanvasRenderingContext2D,
    animTime: number,
    scale: number = 1,
    variantIndex: number = 0
  ) {
    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil(36 * s);
    const bh = Math.ceil(36 * s);
    const scaleBucket = Math.round(s * 20);
    const v = Math.abs(variantIndex) % 4;
    const cacheKey = `starfish_${v}_${scaleBucket}`;
    this.drawCachedOutlinedStamp(
      ctx,
      cacheKey,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh / 2),
      (octx) => this._drawStarfishBody(octx, animTime, scale, v),
      Math.max(1.3, Math.min(2.1, 1.5 * Math.sqrt(s)))
    );
  }

  private _drawStarfishBody(
    ctx: CanvasRenderingContext2D,
    _animTime: number,
    scale: number = 1,
    variantIndex: number = 0
  ) {
    const palettes = [
      { body: '#f97316', ridge: '#fbbf24', dots: '#fef3c7', center: '#ea580c' }, // Ochre Sunset Sea Star
      { body: '#7e22ce', ridge: '#c084fc', dots: '#f5d0fe', center: '#581c87' }, // Royal Purple Sea Star
      { body: '#e11d48', ridge: '#fb7185', dots: '#ffe4e6', center: '#9f1239' }, // Crimson Reef Starfish
      { body: '#0284c7', ridge: '#38bdf8', dots: '#e0f2fe', center: '#075985' }, // Cobalt Blue Linckia Star
    ];
    const pal = palettes[Math.abs(variantIndex) % palettes.length];

    ctx.save();
    ctx.scale(scale, scale);

    // Organic plump 5-armed sea star silhouette
    const arms = 5;
    const outerR = 11.5;
    const innerR = 4.6;
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    for (let i = 0; i < arms; i++) {
      const aTip = -Math.PI / 2 + (i * Math.PI * 2) / arms;
      const aPrev = aTip - Math.PI / arms;
      const aNext = aTip + Math.PI / arms;
      const tipX = Math.cos(aTip) * outerR;
      const tipY = Math.sin(aTip) * outerR;
      const prevX = Math.cos(aPrev) * innerR;
      const prevY = Math.sin(aPrev) * innerR;
      const nextX = Math.cos(aNext) * innerR;
      const nextY = Math.sin(aNext) * innerR;
      if (i === 0) ctx.moveTo(prevX, prevY);
      ctx.quadraticCurveTo(
        Math.cos(aTip - 0.22) * (outerR * 0.72),
        Math.sin(aTip - 0.22) * (outerR * 0.72),
        tipX,
        tipY
      );
      ctx.quadraticCurveTo(
        Math.cos(aTip + 0.22) * (outerR * 0.72),
        Math.sin(aTip + 0.22) * (outerR * 0.72),
        nextX,
        nextY
      );
    }
    ctx.closePath();
    ctx.fill();

    // Raised radial ridges & tiny natural cream ossicle spine dots along each arm
    for (let i = 0; i < arms; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / arms;
      ctx.strokeStyle = pal.ridge;
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 1.8, Math.sin(a) * 1.8);
      ctx.lineTo(Math.cos(a) * 8.4, Math.sin(a) * 8.4);
      ctx.stroke();

      ctx.fillStyle = pal.dots;
      for (const r of [4.2, 6.8, 9.2]) {
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Central disc & tiny madreporite highlight
    ctx.fillStyle = pal.center;
    ctx.beginPath();
    ctx.arc(0, 0, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.dots;
    ctx.beginPath();
    ctx.arc(0.8, -0.7, 0.95, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // ═══════════════════════════════════════════════════════════════════════
  // PRICKLY DESERT CACTUSES & BOTANICAL BESTIARY PLANT SPRITES
  // ═══════════════════════════════════════════════════════════════════════

  public drawCactusSprite(
    ctx: CanvasRenderingContext2D,
    animTime: number,
    scale: number = 1,
    variant: 0 | 1 | 2 = 0,
    hasFlower: boolean = true
  ) {
    // Grounded desert sand contact shadow drawn softly BEFORE the crisp black outline
    ctx.save();
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(69, 26, 3, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 14, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil(74 * s);
    const bh = Math.ceil(96 * s);
    const thickness = Math.max(1.45, Math.min(2.4, 1.65 * Math.sqrt(s)));
    const safeAnimTime = Number.isFinite(animTime) ? animTime : 0;
    if (this.lastRenderTime === 0) {
      this.drawCartoonOutlined(
        ctx,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh - 14 * s),
        (octx) => this._drawCactusSprite(octx, safeAnimTime, scale, variant, hasFlower),
        thickness
      );
      return;
    }
    const renderClock = Number.isFinite(this.lastRenderTime) ? this.lastRenderTime : 0;
    const scaleBucket = Math.round(Math.abs(scale) * 10);
    const vBucket = Math.abs(variant) % 3;
    const isStatic = safeAnimTime === 0;
    const liveAnimTime = isStatic ? 0 : renderClock + vBucket * 0.72;
    const poolKey = `cactus_l_${vBucket}_${hasFlower ? 1 : 0}_${scaleBucket}_${isStatic ? 's' : 'a'}`;
    this.drawLiveOutlinedPlant(
      ctx,
      poolKey,
      renderClock,
      isStatic,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh - 14 * s),
      (octx) => this._drawCactusSprite(octx, liveAnimTime, scale, vBucket as 0 | 1 | 2, hasFlower),
      thickness
    );
  }

  private _drawCactusSprite(
    ctx: CanvasRenderingContext2D,
    animTime: number,
    scale: number = 1,
    variant: 0 | 1 | 2 = 0,
    hasFlower: boolean = true
  ) {
    ctx.save();
    ctx.scale(scale, scale);
    const sway = Math.sin(animTime * 2) * 0.78;

    if (variant === 0) {
      // Variant 0: Handcrafted Storybook Saguaro Giant Cactus
      const colGrad = ctx.createLinearGradient(-7, -24, 7, -24);
      colGrad.addColorStop(0, '#14532d');
      colGrad.addColorStop(0.45, '#16a34a');
      colGrad.addColorStop(0.75, '#4ade80');
      colGrad.addColorStop(1, '#15803d');

      // Sculpted Left Arm
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.roundRect(-16, -35, 8.8, 17, 4.4);
      ctx.roundRect(-12, -24, 9.5, 6.8, 3);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.roundRect(-14.2, -33.5, 4.6, 14, 2.3);
      ctx.fill();
      ctx.fillStyle = '#86efac';
      ctx.beginPath();
      ctx.roundRect(-13.2, -32, 1.8, 10, 0.9);
      ctx.fill();

      // Sculpted Right Arm
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.roundRect(7.2, -29, 8.8, 16, 4.4);
      ctx.roundRect(2.8, -19.5, 9, 6.6, 3);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.roundRect(8.8, -27.5, 4.6, 13, 2.3);
      ctx.fill();
      ctx.fillStyle = '#86efac';
      ctx.beginPath();
      ctx.roundRect(10.0, -26, 1.8, 9.5, 0.9);
      ctx.fill();

      // Main Central Saguaro Column with Rich Sunlit Gradient
      ctx.fillStyle = colGrad;
      ctx.beginPath();
      ctx.roundRect(-7, -49, 14, 49.5, 7);
      ctx.fill();

      // Vertical Pleated Cactus Ribs + Sunlit Highlight Ridge
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(-3.2, -46); ctx.lineTo(-3.2, -1.5);
      ctx.moveTo(2.8, -46); ctx.lineTo(2.8, -1.5);
      ctx.stroke();
      ctx.fillStyle = 'rgba(187, 247, 208, 0.55)';
      ctx.beginPath();
      ctx.roundRect(-0.8, -46, 2.2, 43, 1.1);
      ctx.fill();

      // Crisp Golden-Ivory Starburst Needle Clusters
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 1.1;
      const spinePts: Array<[number, number, number]> = [
        [-6.8, -41, -1], [-6.8, -30, -1], [-6.8, -14, -1],
        [6.8, -42, 1], [6.8, -32, 1], [6.8, -10, 1],
        [-15.8, -31, -1], [-15.8, -23, -1],
        [15.8, -25, 1], [15.8, -17, 1],
      ];
      spinePts.forEach(([px, py, dir]) => {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + dir * 4.0, py - 1.9);
        ctx.moveTo(px, py);
        ctx.lineTo(px + dir * 3.5, py + 1.6);
        ctx.stroke();
      });

      // Layered Desert Crown Blossoms on Main Column & Arm
      if (hasFlower) {
        const drawDesertBloom = (fx: number, fy: number, r: number, petalCol: string) => {
          ctx.fillStyle = petalCol;
          for (let p = 0; p < 5; p++) {
            const pa = (p / 5) * Math.PI * 2 + sway * 0.08;
            ctx.beginPath();
            ctx.arc(fx + Math.cos(pa) * r * 0.58, fy + Math.sin(pa) * r * 0.45, r * 0.55, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(fx, fy, r * 0.42, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(fx - 0.5, fy - 0.5, r * 0.18, 0, Math.PI * 2);
          ctx.fill();
        };
        drawDesertBloom(0.2 + sway * 0.4, -49.5, 4.2, '#fffbeb');
        drawDesertBloom(-11.8 + sway * 0.3, -35.8, 3.0, '#fda4af');
      }
    } else if (variant === 1) {
      // Variant 1: Handcrafted Storybook Prickly Pear Cactus
      const drawPaddle = (px: number, py: number, rx: number, ry: number, rot: number) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        const pGrad = ctx.createRadialGradient(-rx * 0.25, -ry * 0.25, 1, 0, 0, Math.max(rx, ry) + 1.5);
        pGrad.addColorStop(0, '#4ade80');
        pGrad.addColorStop(0.55, '#16a34a');
        pGrad.addColorStop(1, '#14532d');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx + 0.8, ry + 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(187, 247, 208, 0.42)';
        ctx.beginPath();
        ctx.ellipse(-rx * 0.24, -ry * 0.22, rx * 0.36, ry * 0.45, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 0.95;
        for (let a = -1; a <= 1; a++) {
          const ax = a * (rx * 0.48);
          const ay = (a === 0 ? -ry * 0.3 : ry * 0.16);
          ctx.fillStyle = '#78350f';
          ctx.beginPath();
          ctx.arc(ax, ay, 0.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(ax, ay); ctx.lineTo(ax - 2.7, ay - 2.2);
          ctx.moveTo(ax, ay); ctx.lineTo(ax + 2.7, ay - 2.2);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(-rx, 0); ctx.lineTo(-rx - 3.3, -1.6);
        ctx.moveTo(rx, 0); ctx.lineTo(rx + 3.3, -1.6);
        ctx.moveTo(0, -ry); ctx.lineTo(0, -ry - 3.5);
        ctx.stroke();
        ctx.restore();
      };

      drawPaddle(0, -9, 9.8, 9.8, 0);
      drawPaddle(-9.6, -20.5, 7.4, 9.4, -0.32);
      drawPaddle(9.6, -19.5, 7.4, 9.0, 0.34);
      drawPaddle(0, -24.5, 7.2, 8.8, 0.05);

      if (hasFlower) {
        // Glossy Ruby Prickly Pear Fruit + Multi-Petal Golden Desert Blossoms
        ctx.fillStyle = '#be123c';
        ctx.beginPath();
        ctx.ellipse(-10.5, -29.8, 3.5, 4.5, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fda4af';
        ctx.beginPath();
        ctx.ellipse(-11.6, -31.2, 1.1, 1.8, -0.2, 0, Math.PI * 2);
        ctx.fill();

        const drawPearBloom = (bx: number, by: number, r: number) => {
          ctx.fillStyle = '#facc15';
          for (let p = 0; p < 5; p++) {
            const pa = (p / 5) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(bx + Math.cos(pa) * r * 0.55, by + Math.sin(pa) * r * 0.45, r * 0.55, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#ea580c';
          ctx.beginPath();
          ctx.arc(bx, by, r * 0.4, 0, Math.PI * 2);
          ctx.fill();
        };
        drawPearBloom(0.5 + sway * 0.3, -34, 3.8);
        drawPearBloom(10.0, -29, 3.0);
      }
    } else {
      // Variant 2: Handcrafted Storybook Golden Barrel Cactus
      const bGrad = ctx.createRadialGradient(-3.5, -14.5, 2, 0, -11.5, 14.5);
      bGrad.addColorStop(0, '#a3e635');
      bGrad.addColorStop(0.5, '#65a30d');
      bGrad.addColorStop(1, '#14532d');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.ellipse(0, -11.5, 13.8, 12.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Deep Curved Barrel Ribs
      ctx.strokeStyle = '#1a2e05';
      ctx.lineWidth = 1.1;
      for (const rx of [-7.8, -3.7, 0, 3.7, 7.8]) {
        ctx.beginPath();
        ctx.moveTo(rx * 0.5, -22.5);
        ctx.quadraticCurveTo(rx * 1.28, -11.5, rx * 0.6, -1.2);
        ctx.stroke();
      }

      // Radiant Golden Needle Halo
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.15;
      for (let i = 0; i < 12; i++) {
        const ang = Math.PI + (i / 11) * Math.PI;
        const bx = Math.cos(ang) * 12.6;
        const by = -11.5 + Math.sin(ang) * 11.4;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(ang) * 4.8, by + Math.sin(ang) * 4.8);
        ctx.stroke();
      }

      // Lush Crown of Multi-Petal Golden Barrel Blossoms
      if (hasFlower) {
        for (const [fx, fy, fr] of [[-4.0, -22.8, 3.0], [0, -24.2, 3.5], [4.0, -22.8, 3.0]]) {
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(fx + sway * 0.3, fy, fr, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(fx - 0.6 + sway * 0.3, fy - 0.6, fr * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ea580c';
          ctx.beginPath();
          ctx.arc(fx + sway * 0.3, fy, fr * 0.34, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();
  }

  public renderDesertCacti(cacti: DesertCactus[], camera: Camera, time: number) {
    const ctx = this.ctx;
    cacti.forEach(c => {
      const cx = Math.round(c.x + c.width / 2 - camera.x);
      const cy = Math.round(c.y - camera.y);
      if (cx < -60 || cx > this.canvas.width + 60) return;

      ctx.save();
      ctx.translate(cx, cy);
      const isPricking = !!(c.hitCooldown && c.hitCooldown > 0.52);
      if (isPricking) {
        const shake = Math.sin(time * 55) * 2.8;
        ctx.translate(shake, 0);
      }
      this.drawCactusSprite(ctx, time + c.x * 0.01, 1.04, c.variant, c.hasFlower ?? true);

      // Sharp comic prick-needles flaring out when the cactus stings the player!
      if (isPricking) {
        const progress = 1 - ((c.hitCooldown! - 0.52) / 0.33);
        const burstY = -c.height * 0.52;
        const innerR = 12 + progress * 6;
        const outerR = 22 + progress * 12;
        ctx.save();
        ctx.translate(0, burstY);
        ctx.globalAlpha = Math.max(0, 1 - progress * 0.85);
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + 0.2;
          const x1 = Math.cos(ang) * innerR;
          const y1 = Math.sin(ang) * innerR;
          const x2 = Math.cos(ang) * outerR;
          const y2 = Math.sin(ang) * outerR;
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          ctx.strokeStyle = i % 2 === 0 ? '#fef08a' : '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    });
  }

  public drawPlantSprite(
    ctx: CanvasRenderingContext2D,
    plantId:
      | 'desert_cactus'
      | 'grass_wildflower'
      | 'meadow_sunflower'
      | 'meadow_oak_tree'
      | 'jungle_palm'
      | 'jungle_fern'
      | 'pine_evergreen'
      | 'volcanic_ember_bush'
      | 'desert_oasis_shrub'
      | 'coastal_tree'
      | 'sea_kelp_coral'
      | 'swamp_cypress'
      | 'swamp_willow'
      | 'swamp_mangrove'
      | 'swamp_lily_cattail'
      | 'swamp_flytrap'
      | 'alien_spiral_bulb'
      | 'alien_umbrella_tendril'
      | 'alien_crystal_bark',
    animTime: number,
    scale: number = 1,
    variantIndex: number = 0,
    showShadow: boolean = true
  ) {
    if (plantId === 'desert_cactus') {
      const variant = (Math.abs(variantIndex) % 3) as 0 | 1 | 2;
      this.drawCactusSprite(ctx, animTime, scale * 0.95, variant, true);
      return;
    }

    // Soft ground contact shadow drawn outside black cartoon outline
    if (showShadow) {
      ctx.save();
      ctx.scale(scale, scale);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 1.5, 14, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const s = Math.max(0.75, Math.abs(scale));
    const bw = Math.ceil(98 * s);
    const bh = Math.ceil(116 * s);
    const thickness = Math.max(1.5, Math.min(2.5, 1.65 * Math.sqrt(s)));
    const safeAnimTime = Number.isFinite(animTime) ? animTime : 0;
    const vBucket =
      plantId === 'swamp_lily_cattail'
        ? 0
        : plantId === 'swamp_flytrap' || plantId === 'coastal_tree'
          ? Math.abs(variantIndex) % 2
          : Math.abs(variantIndex) % 3;
    if (this.lastRenderTime === 0) {
      this.drawCartoonOutlined(
        ctx,
        bw,
        bh,
        Math.ceil(bw / 2),
        Math.ceil(bh - 16 * s),
        (octx) => this._drawPlantSprite(octx, plantId, safeAnimTime, scale, variantIndex),
        thickness
      );
      return;
    }
    // Full 60fps+ smooth Bestiary Log animation pooled once per (plant, variant, scale) per frame
    const renderClock = Number.isFinite(this.lastRenderTime) ? this.lastRenderTime : 0;
    const scaleBucket = Math.round(Math.abs(scale) * 10);
    const isStatic = safeAnimTime === 0;
    const liveAnimTime = isStatic ? 0 : renderClock + vBucket * 0.72;
    const poolKey = `plant_l_${plantId}_${vBucket}_${scaleBucket}_${isStatic ? 's' : 'a'}`;
    this.drawLiveOutlinedPlant(
      ctx,
      poolKey,
      renderClock,
      isStatic,
      bw,
      bh,
      Math.ceil(bw / 2),
      Math.ceil(bh - 16 * s),
      (octx) => this._drawPlantSprite(octx, plantId, liveAnimTime, scale, vBucket),
      thickness
    );
  }

  private _drawPlantSprite(
    ctx: CanvasRenderingContext2D,
    plantId:
      | 'grass_wildflower'
      | 'meadow_sunflower'
      | 'meadow_oak_tree'
      | 'jungle_palm'
      | 'jungle_fern'
      | 'pine_evergreen'
      | 'volcanic_ember_bush'
      | 'desert_oasis_shrub'
      | 'coastal_tree'
      | 'sea_kelp_coral'
      | 'swamp_cypress'
      | 'swamp_willow'
      | 'swamp_mangrove'
      | 'swamp_lily_cattail'
      | 'swamp_flytrap'
      | 'alien_spiral_bulb'
      | 'alien_umbrella_tendril'
      | 'alien_crystal_bark',
    animTime: number,
    scale: number = 1,
    variantIndex: number = 0
  ) {
    ctx.save();
    ctx.scale(scale, scale);
    const sway = Math.sin(animTime * 2) * 2.4;
    const v = Math.abs(variantIndex);

    if (plantId === 'grass_wildflower') {
      // Storybook Meadow Wildflower Cluster with Dewy Grass Blades & Layered 6-Petal Blooms
      const colorSets = [
        { p: ['#f43f5e', '#facc15', '#38bdf8'], hi: ['#fda4af', '#fef08a', '#bae6fd'] },
        { p: ['#ec4899', '#a855f7', '#fb7185'], hi: ['#fbcfe8', '#e9d5ff', '#fecdd3'] },
        { p: ['#facc15', '#fb923c', '#fde047'], hi: ['#fef9c3', '#fed7aa', '#ffffff'] },
      ];
      const set = colorSets[v % colorSets.length];

      // Layered sweeping grass blades (dark back + sunlit lime front)
      for (let b = -13; b <= 13; b += 4.2) {
        const bh = 11 + (Math.abs(Math.round(b)) % 5);
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.moveTo(b - 2.2, 1);
        ctx.quadraticCurveTo(b - 0.5 + sway * 0.15, -bh * 0.55, b + sway * 0.3, -bh);
        ctx.quadraticCurveTo(b + 1.5, -bh * 0.45, b + 2.4, 1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#4ade80';
      for (let b = -9; b <= 9; b += 6) {
        ctx.beginPath();
        ctx.moveTo(b - 1.2, 1);
        ctx.quadraticCurveTo(b + sway * 0.2, -5.5, b + 1.2 + sway * 0.35, -9.5);
        ctx.lineTo(b + 1.4, 1);
        ctx.closePath();
        ctx.fill();
      }

      const blooms = [
        { ox: -10.5, h: 21, r: 5.8, col: set.p[0], hi: set.hi[0], phase: 0 },
        { ox: 0, h: 29, r: 7.2, col: set.p[1], hi: set.hi[1], phase: 0.7 },
        { ox: 10.5, h: 23, r: 6.0, col: set.p[2], hi: set.hi[2], phase: 1.4 },
      ];
      blooms.forEach(bl => {
        const bSway = Math.sin(animTime * 2 + bl.phase) * 2.4;
        ctx.strokeStyle = '#16a34a';
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bl.ox, 0);
        ctx.quadraticCurveTo(bl.ox + bSway * 0.4, -bl.h * 0.5, bl.ox + bSway, -bl.h);
        ctx.stroke();

        // Veined paired stem leaves
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.ellipse(bl.ox - 3.8 + bSway * 0.3, -bl.h * 0.45, 4.5, 2.3, -0.52, 0, Math.PI * 2);
        ctx.ellipse(bl.ox + 3.8 + bSway * 0.35, -bl.h * 0.56, 4.3, 2.2, 0.52, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#86efac';
        ctx.beginPath();
        ctx.ellipse(bl.ox - 4.0 + bSway * 0.3, -bl.h * 0.47, 2.4, 0.9, -0.52, 0, Math.PI * 2);
        ctx.fill();

        // 6 plump rounded petals + specular sheen + sunny pollen dome
        ctx.save();
        ctx.translate(bl.ox + bSway, -bl.h);
        for (let p = 0; p < 6; p++) {
          const ang = (p / 6) * Math.PI * 2 + Math.sin(animTime * 2 + bl.phase) * 0.22;
          ctx.fillStyle = bl.col;
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * (bl.r * 0.6), Math.sin(ang) * (bl.r * 0.6), bl.r * 0.52, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = bl.hi;
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * (bl.r * 0.56) - 0.5, Math.sin(ang) * (bl.r * 0.56) - 0.6, bl.r * 0.24, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(0, 0, bl.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(-0.4, -0.5, bl.r * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-0.9, -1.0, bl.r * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    } else if (plantId === 'meadow_sunflower') {
      // Storybook Sanctuary Sunflower (Double-Ring Sunburst Petals & Seed-Spiral Center)
      const petals = ['#fde047', '#fb923c', '#fef08a'][v % 3];
      const petalOuter = ['#ca8a04', '#c2410c', '#eab308'][v % 3];

      // Sturdy curving stem with sunlit ridge
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(sway * 0.4, -18, sway, -34);
      ctx.stroke();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-0.8, -1);
      ctx.quadraticCurveTo(sway * 0.4 - 0.8, -18, sway - 0.8, -33);
      ctx.stroke();

      // Broad scalloped heart-shaped leaves with center vein
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.ellipse(-7.5 + sway * 0.25, -14, 8.2, 4.2, -0.46, 0, Math.PI * 2);
      ctx.ellipse(8.0 + sway * 0.35, -20.5, 7.8, 4.0, 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-2 + sway * 0.2, -12); ctx.lineTo(-12 + sway * 0.25, -16.5);
      ctx.moveTo(2 + sway * 0.3, -18.5); ctx.lineTo(12.5 + sway * 0.35, -23);
      ctx.stroke();

      // Radiant double-tiered sunflower head
      ctx.save();
      ctx.translate(sway, -35.5);
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + Math.sin(animTime * 2) * 0.16;
        ctx.save();
        ctx.rotate(ang);
        ctx.fillStyle = petalOuter;
        ctx.beginPath();
        ctx.ellipse(0, -10.4, 2.9, 6.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = petals;
        ctx.beginPath();
        ctx.ellipse(0, -9.7, 2.1, 4.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Roasted textured seed disc with golden seed dots
      const discGrad = ctx.createRadialGradient(-1.8, -1.8, 1, 0, 0, 6.8);
      discGrad.addColorStop(0, '#92400e');
      discGrad.addColorStop(0.65, '#451a03');
      discGrad.addColorStop(1, '#290f02');
      ctx.fillStyle = discGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 6.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      for (let d = 0; d < 7; d++) {
        const da = (d / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(da) * 3.4, Math.sin(da) * 3.4, 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (plantId === 'meadow_oak_tree') {
      // Storybook Meadow Oak Tree (Sculpted Bark Trunk, Cloud-Cluster Canopy & Glossy Fruit/Blossoms)
      const canopies = [
        { dark: '#14532d', mid: '#16a34a', hi: '#4ade80', rim: '#bbf7d0', accent: '#ef4444', accentHi: '#fecaca' },
        { dark: '#9a3412', mid: '#ea580c', hi: '#fb923c', rim: '#fde047', accent: '#fef08a', accentHi: '#ffffff' },
        { dark: '#be185d', mid: '#ec4899', hi: '#f9a8d4', rim: '#fdf2f8', accent: '#ffffff', accentHi: '#fef08a' },
      ];
      const pal = canopies[v % canopies.length];

      // Flared Sculpted Oak Trunk with Warm Bark Highlight & Root Buttress
      const trunkGrad = ctx.createLinearGradient(-8, -12, 8, -12);
      trunkGrad.addColorStop(0, '#451a03');
      trunkGrad.addColorStop(0.45, '#78350f');
      trunkGrad.addColorStop(0.78, '#92400e');
      trunkGrad.addColorStop(1, '#451a03');
      ctx.fillStyle = trunkGrad;
      ctx.beginPath();
      ctx.moveTo(-9.5, 1.5);
      ctx.quadraticCurveTo(-5.5, -7, -5.0, -24);
      ctx.lineTo(5.0, -24);
      ctx.quadraticCurveTo(5.5, -7, 9.5, 1.5);
      ctx.closePath();
      ctx.fill();
      // Bark wood grain highlight & little hollow knot
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.roundRect(-2.2, -22, 3.0, 20, 1.4);
      ctx.fill();
      ctx.fillStyle = '#290f02';
      ctx.beginPath();
      ctx.ellipse(1.8, -11, 1.6, 2.3, 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Plush Multi-Lobed Cloud-Cluster Oak Canopy
      const cx = sway * 0.45;
      ctx.fillStyle = pal.dark;
      ctx.beginPath();
      ctx.arc(cx, -33, 19, 0, Math.PI * 2);
      ctx.arc(cx - 13, -26, 13.5, 0, Math.PI * 2);
      ctx.arc(cx + 13, -26, 13.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.mid;
      ctx.beginPath();
      ctx.arc(cx, -35.5, 15.8, 0, Math.PI * 2);
      ctx.arc(cx - 11, -28.5, 11, 0, Math.PI * 2);
      ctx.arc(cx + 11, -28.5, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.hi;
      ctx.beginPath();
      ctx.arc(cx - 5, -40, 9.5, 0, Math.PI * 2);
      ctx.arc(cx + 6.5, -34.5, 7.2, 0, Math.PI * 2);
      ctx.arc(cx - 12, -31.5, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.rim;
      ctx.beginPath();
      ctx.ellipse(cx - 5.5, -44.2, 5.2, 2.2, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Glossy Apples / Blossoms with Specular Glint
      for (const [ax, ay] of [[-9.5, -28], [8, -30], [1, -41.5], [-2, -25]]) {
        ctx.fillStyle = pal.accent;
        ctx.beginPath();
        ctx.arc(cx + ax, ay, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.accentHi;
        ctx.beginPath();
        ctx.arc(cx + ax - 0.7, ay - 0.8, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (plantId === 'jungle_palm') {
      // Storybook Canopy Jungle Palm (Ringed Trunk, Notched Sunlit Fronds & Glossy Coconuts/Orchids)
      const frondDark = ['#14532d', '#065f46', '#14532d'][v % 3];
      const frondMid = ['#16a34a', '#10b981', '#15803d'][v % 3];
      const frondHi = ['#4ade80', '#6ee7b7', '#86efac'][v % 3];

      // Curved Tropical Palm Trunk with Bark Ring Segments
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 6.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0.5);
      ctx.quadraticCurveTo(-5.5, -19, sway * 0.8, -36.5);
      ctx.stroke();
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(1.2, 0);
      ctx.quadraticCurveTo(-3.8, -19, sway * 0.8 + 1.2, -36.5);
      ctx.stroke();
      // Bark ring notches
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.1;
      for (let r = 1; r <= 5; r++) {
        const t = r / 6;
        const rx = -5.5 * 2 * t * (1 - t) + sway * 0.8 * t * t;
        const ry = -36.5 * t;
        ctx.beginPath();
        ctx.moveTo(rx - 2.6, ry);
        ctx.lineTo(rx + 2.6, ry - 0.8);
        ctx.stroke();
      }

      // Sweeping Multi-Layered Tropical Palm Fronds with Notched Leaflets
      ctx.save();
      ctx.translate(sway * 0.8, -36.5);
      const frondAngles = [-2.6, -2.02, -1.25, -0.52, 0.08, 0.55];
      frondAngles.forEach((ang, idx) => {
        const wave = Math.sin(animTime * 2 + idx) * 0.085;
        ctx.save();
        ctx.rotate(ang + wave);
        ctx.fillStyle = idx % 2 === 0 ? frondDark : frondMid;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(10, -8, 22, -2);
        ctx.lineTo(17, 1);
        ctx.lineTo(14, -1.5);
        ctx.lineTo(10, 2);
        ctx.lineTo(7, -0.5);
        ctx.quadraticCurveTo(4, 2.2, 0, 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = frondHi;
        ctx.beginPath();
        ctx.moveTo(2, -1.2);
        ctx.quadraticCurveTo(10.5, -5.8, 19, -2.2);
        ctx.lineTo(4, 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      // Glossy Coconuts or Vibrant Rainforest Orchids
      if (v % 3 === 2) {
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.arc(-3.2, 2.2, 3.4, 0, Math.PI * 2);
        ctx.arc(3.6, 2.6, 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f5d0fe';
        ctx.beginPath();
        ctx.arc(-4.0, 1.4, 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(0, 2.5, 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        for (const [cx, cy, cr] of [[-2.8, 2.6, 3.0], [2.9, 3.1, 2.8], [0, 4.4, 2.6]]) {
          ctx.fillStyle = '#451a03';
          ctx.beginPath();
          ctx.arc(cx, cy, cr, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#92400e';
          ctx.beginPath();
          ctx.arc(cx - 0.8, cy - 0.8, cr * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    } else if (plantId === 'jungle_fern') {
      // Storybook Tropical Emerald Jungle Fern (Tapered Pinnae Leaflets & Twin Fiddleheads)
      const fernCols = [
        { dark: '#065f46', mid: '#16a34a', light: '#4ade80', tip: '#bbf7d0' },
        { dark: '#0f766e', mid: '#10b981', light: '#6ee7b7', tip: '#ccfbf1' },
        { dark: '#3f6212', mid: '#65a30d', light: '#bef264', tip: '#ecfccb' },
      ];
      const fc = fernCols[v % fernCols.length];

      const fronds = [
        { ang: -1.18, len: 29 },
        { ang: -0.62, len: 35 },
        { ang: 0.0, len: 37 },
        { ang: 0.62, len: 35 },
        { ang: 1.18, len: 29 },
      ];
      fronds.forEach((f, idx) => {
        const wave = Math.sin(animTime * 2 + idx * 0.7) * 0.08;
        ctx.save();
        ctx.rotate(f.ang + wave);
        ctx.fillStyle = idx % 2 === 0 ? fc.dark : fc.mid;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-7.5, -f.len * 0.45, 0, -f.len);
        ctx.quadraticCurveTo(7.5, -f.len * 0.45, 0, 0);
        ctx.closePath();
        ctx.fill();
        // Tapered rounded fern pinnae leaflets & glowing spine
        ctx.fillStyle = fc.light;
        ctx.beginPath();
        ctx.roundRect(-0.85, -f.len + 3, 1.7, f.len - 5, 0.8);
        ctx.fill();
        for (let y = -8; y > -f.len + 6; y -= 5.5) {
          const wFactor = 1 - Math.abs(y + f.len * 0.45) / (f.len * 0.65);
          const lw = Math.max(1.8, 4.4 * wFactor);
          ctx.beginPath();
          ctx.ellipse(-lw * 0.6, y, lw * 0.6, 1.3, -0.3, 0, Math.PI * 2);
          ctx.ellipse(lw * 0.6, y, lw * 0.6, 1.3, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // Curled Glowing Fiddlehead Spiral Shoot
      ctx.strokeStyle = fc.tip;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(2.5, -12, -1, -16.5);
      ctx.arc(-2.6, -16.5, 2.4, 0, Math.PI * 1.65);
      ctx.stroke();
    } else if (plantId === 'pine_evergreen') {
      // Storybook Snow-Dusted Alpine Evergreen Pine (Scalloped Boughs, Frosted Snow Caps & Glints)
      const pineCols = [
        { dark: '#0f766e', mid: '#14b8a6', hi: '#5eead4', snow: '#ffffff', snowShade: '#bae6fd' },
        { dark: '#14532d', mid: '#16a34a', hi: '#4ade80', snow: '#f8fafc', snowShade: '#cbd5e1' },
        { dark: '#1e3a8a', mid: '#0284c7', hi: '#38bdf8', snow: '#f0f9ff', snowShade: '#bae6fd' },
      ];
      const pc = pineCols[v % pineCols.length];

      // Flared Timber Trunk
      ctx.fillStyle = '#5c2d0c';
      ctx.beginPath();
      ctx.roundRect(-4.5, -15, 9, 16, 2);
      ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.roundRect(-2.2, -14, 3.2, 14, 1);
      ctx.fill();

      // 3 Lush Scalloped Conifer Tiers with Plush Snow Blankets
      const tiers = [
        { y: -11, w: 21, h: 18, c: pc.dark },
        { y: -23, w: 17, h: 16, c: pc.mid },
        { y: -34.5, w: 12.5, h: 15, c: pc.mid },
      ];
      tiers.forEach((t, idx) => {
        const sOff = sway * (0.18 + idx * 0.14);
        ctx.fillStyle = t.c;
        ctx.beginPath();
        ctx.moveTo(sOff, t.y - t.h);
        ctx.quadraticCurveTo(-t.w * 0.55 + sOff * 0.6, t.y - t.h * 0.4, -t.w + sOff * 0.5, t.y);
        ctx.quadraticCurveTo(-t.w * 0.5 + sOff * 0.5, t.y + 2.5, sOff * 0.5, t.y + 0.5);
        ctx.quadraticCurveTo(t.w * 0.5 + sOff * 0.5, t.y + 2.5, t.w + sOff * 0.5, t.y);
        ctx.quadraticCurveTo(t.w * 0.55 + sOff * 0.6, t.y - t.h * 0.4, sOff, t.y - t.h);
        ctx.closePath();
        ctx.fill();

        // Sunlit needle highlight on left slope
        ctx.fillStyle = pc.hi;
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.moveTo(sOff, t.y - t.h + 1);
        ctx.lineTo(-t.w * 0.68 + sOff * 0.5, t.y - 1);
        ctx.lineTo(-t.w * 0.15 + sOff * 0.5, t.y - 1);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;

        // Plush snow cap with soft icy shadow edge
        ctx.fillStyle = pc.snowShade;
        ctx.beginPath();
        ctx.moveTo(sOff, t.y - t.h);
        ctx.lineTo(-t.w * 0.62 + sOff * 0.65, t.y - t.h * 0.36);
        ctx.quadraticCurveTo(-t.w * 0.28 + sOff * 0.65, t.y - t.h * 0.25, sOff * 0.65, t.y - t.h * 0.44);
        ctx.quadraticCurveTo(t.w * 0.28 + sOff * 0.65, t.y - t.h * 0.25, t.w * 0.62 + sOff * 0.65, t.y - t.h * 0.36);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = pc.snow;
        ctx.beginPath();
        ctx.moveTo(sOff, t.y - t.h);
        ctx.lineTo(-t.w * 0.56 + sOff * 0.65, t.y - t.h * 0.44);
        ctx.quadraticCurveTo(-t.w * 0.25 + sOff * 0.65, t.y - t.h * 0.35, sOff * 0.65, t.y - t.h * 0.52);
        ctx.quadraticCurveTo(t.w * 0.25 + sOff * 0.65, t.y - t.h * 0.35, t.w * 0.56 + sOff * 0.65, t.y - t.h * 0.44);
        ctx.closePath();
        ctx.fill();
      });
    } else if (plantId === 'volcanic_ember_bush') {
      // Storybook Scorched Ember Bush (Magma-Veined Basalt Thorns & Pulsing Fire-Lotus Blossoms)
      const emberCols = [
        { glow: '#ef4444', mid: '#f97316', core: '#fef08a', branch: '#290c10' },
        { glow: '#f97316', mid: '#fbbf24', core: '#ffffff', branch: '#1c1917' },
        { glow: '#dc2626', mid: '#fb7185', core: '#fef08a', branch: '#3b0712' },
      ];
      const ec = emberCols[v % emberCols.length];

      // Gnarled Obsidian Thorn Branches
      ctx.strokeStyle = ec.branch;
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0.5);
      ctx.quadraticCurveTo(-6, -14, -14 + sway * 0.4, -27.5);
      ctx.moveTo(0, 0.5);
      ctx.quadraticCurveTo(2, -16, sway * 0.6, -35);
      ctx.moveTo(0, 0.5);
      ctx.quadraticCurveTo(7, -13, 15 + sway * 0.4, -24.5);
      ctx.stroke();

      // Glowing magma fissures running up branches
      ctx.strokeStyle = ec.mid;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -1);
      ctx.quadraticCurveTo(1.5, -14, sway * 0.5, -28);
      ctx.stroke();

      // Razor volcanic basalt thorns
      ctx.fillStyle = '#450a0a';
      ctx.beginPath();
      ctx.moveTo(-10, -16); ctx.lineTo(-18, -19.5); ctx.lineTo(-9, -12); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(9, -14); ctx.lineTo(18, -16.5); ctx.lineTo(8, -10); ctx.closePath(); ctx.fill();

      // Pulsing Fire-Lotus Blossoms + Floating Ember Sparks (exact seamless harmonic loop)
      const pulse = 0.88 + Math.sin(animTime * 4) * 0.18;
      const buds = [
        { x: -14 + sway * 0.4, y: -27.5, r: 5.6 * pulse },
        { x: sway * 0.6, y: -35, r: 6.8 * pulse },
        { x: 15 + sway * 0.4, y: -24.5, r: 5.2 * pulse },
      ];
      buds.forEach((b, bi) => {
        ctx.fillStyle = ec.glow;
        for (let p = 0; p < 5; p++) {
          const pa = (p / 5) * Math.PI * 2 + Math.sin(animTime * 2 + bi) * 0.28;
          ctx.beginPath();
          ctx.arc(b.x + Math.cos(pa) * b.r * 0.45, b.y + Math.sin(pa) * b.r * 0.45, b.r * 0.58, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = ec.mid;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ec.core;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r * 0.34, 0, Math.PI * 2);
        ctx.fill();
        // Tiny rising ember spark
        const sparkAge = ((((animTime / Math.PI) + bi * 0.37) % 1) + 1) % 1;
        ctx.fillStyle = `rgba(254, 240, 138, ${(1 - sparkAge).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(b.x + Math.sin(animTime * 4 + bi) * 2.5, b.y - 5 - sparkAge * 10, 1.3 * (1 - sparkAge * 0.5), 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (plantId === 'desert_oasis_shrub') {
      // Storybook Desert Oasis Shrub (Twisted Wood Stems, Cloud-Sage Foliage & Marigold Blossoms)
      const shrubCols = [
        { dark: '#3f6212', mid: '#65a30d', hi: '#a3e635', rim: '#ecfccb', bloom: '#facc15', center: '#ea580c' },
        { dark: '#365314', mid: '#4d7c0f', hi: '#84cc16', rim: '#d9f99d', bloom: '#fb923c', center: '#b91c1c' },
        { dark: '#115e59', mid: '#0d9488', hi: '#5eead4', rim: '#ccfbf1', bloom: '#fde047', center: '#f59e0b' },
      ];
      const sc = shrubCols[v % shrubCols.length];

      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 1); ctx.quadraticCurveTo(-4, -6, -9, -12);
      ctx.moveTo(0, 1); ctx.lineTo(0, -15);
      ctx.moveTo(0, 1); ctx.quadraticCurveTo(4, -5, 10, -11);
      ctx.stroke();

      const cx = sway * 0.35;
      ctx.fillStyle = sc.dark;
      ctx.beginPath();
      ctx.arc(cx - 10.5, -12, 9.5, 0, Math.PI * 2);
      ctx.arc(cx + 10.5, -11, 9.5, 0, Math.PI * 2);
      ctx.arc(cx, -18.5, 12.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = sc.mid;
      ctx.beginPath();
      ctx.arc(cx - 9.2, -14.2, 7.5, 0, Math.PI * 2);
      ctx.arc(cx + 9.2, -13.2, 7.5, 0, Math.PI * 2);
      ctx.arc(cx, -20.5, 10.0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = sc.hi;
      ctx.beginPath();
      ctx.arc(cx - 2.5, -23.5, 5.6, 0, Math.PI * 2);
      ctx.arc(cx + 6.5, -16.5, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sc.rim;
      ctx.beginPath();
      ctx.ellipse(cx - 3.5, -26.2, 3.2, 1.4, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Bright Desert Marigold Blossoms
      for (const [bx, by] of [[-9.5, -15.5], [8.5, -15], [1, -24.5]]) {
        ctx.fillStyle = sc.bloom;
        ctx.beginPath();
        ctx.arc(cx + bx, by, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = sc.center;
        ctx.beginPath();
        ctx.arc(cx + bx, by, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (plantId === 'coastal_tree') {
      // Storybook Peckerin Coastal Tree (Driftwood Coconut Palm vs Sea Breeze Coastal Pine)
      if (v % 2 === 0) {
        // Driftwood Shoreline Coconut Palm
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 6.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0.5);
        ctx.quadraticCurveTo(6.5, -18, 2 + sway, -36.5);
        ctx.stroke();
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-1, 0);
        ctx.quadraticCurveTo(5, -18, 1 + sway, -36.5);
        ctx.stroke();

        ctx.save();
        ctx.translate(2 + sway, -36.5);
        [-2.62, -1.92, -1.12, -0.38, 0.28].forEach((ang, idx) => {
          ctx.save();
          ctx.rotate(ang + Math.sin(animTime * 2 + idx) * 0.09);
          ctx.fillStyle = idx % 2 === 0 ? '#15803d' : '#16a34a';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(10, -7.8, 21.5, -1.2);
          ctx.lineTo(15.5, 1.2);
          ctx.lineTo(12, -1);
          ctx.quadraticCurveTo(6, 2.5, 0, 2.2);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.moveTo(2, -1);
          ctx.quadraticCurveTo(10.5, -5.5, 18.5, -1.5);
          ctx.lineTo(4, 0.2);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        });
        // Glossy coastal coconuts
        ctx.fillStyle = '#451a03';
        ctx.beginPath();
        ctx.arc(-2.5, 2.8, 2.8, 0, Math.PI * 2);
        ctx.arc(2.6, 3.0, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.arc(-3.2, 2.1, 1.1, 0, Math.PI * 2);
        ctx.arc(1.9, 2.3, 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // Sea Breeze Coastal Pine
        ctx.fillStyle = '#5c2d0c';
        ctx.beginPath();
        ctx.roundRect(-4.2, -18, 8.4, 18.5, 2);
        ctx.fill();
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.roundRect(-2, -17, 3, 16.5, 1);
        ctx.fill();

        const tiers = [
          { y: -15.5, w: 19, h: 15, c: '#0f766e', hi: '#2dd4bf' },
          { y: -26, w: 15.5, h: 14, c: '#0d9488', hi: '#5eead4' },
          { y: -35.5, w: 11.8, h: 13, c: '#14b8a6', hi: '#99f6e4' },
        ];
        tiers.forEach(t => {
          ctx.fillStyle = t.c;
          ctx.beginPath();
          ctx.moveTo(sway * 0.4, t.y - t.h);
          ctx.quadraticCurveTo(-t.w * 0.55 + sway * 0.2, t.y - t.h * 0.35, -t.w + sway * 0.2, t.y);
          ctx.quadraticCurveTo(-t.w * 0.45 + sway * 0.2, t.y + 2.4, sway * 0.2, t.y + 0.5);
          ctx.quadraticCurveTo(t.w * 0.45 + sway * 0.2, t.y + 2.4, t.w + sway * 0.2, t.y);
          ctx.quadraticCurveTo(t.w * 0.55 + sway * 0.2, t.y - t.h * 0.35, sway * 0.4, t.y - t.h);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = t.hi;
          ctx.globalAlpha = 0.32;
          ctx.beginPath();
          ctx.moveTo(sway * 0.4, t.y - t.h + 1);
          ctx.lineTo(-t.w * 0.65 + sway * 0.2, t.y - 1);
          ctx.lineTo(-t.w * 0.1 + sway * 0.2, t.y - 1);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        });
      }
    } else if (plantId === 'sea_kelp_coral') {
      // Storybook Sea Kelp & Staghorn Reef Coral (Flowing Ribbon Blades, Air Bladders & Bubbles)
      const reefSets = [
        { kelp: '#059669', kelpHi: '#6ee7b7', coral: '#fb7185', coralMid: '#f43f5e', coralHi: '#ffe4e6' },
        { kelp: '#0d9488', kelpHi: '#5eead4', coral: '#fb923c', coralMid: '#ea580c', coralHi: '#ffedd5' },
        { kelp: '#65a30d', kelpHi: '#d9f99d', coral: '#c084fc', coralMid: '#9333ea', coralHi: '#f3e8ff' },
      ];
      const rs = reefSets[v % reefSets.length];

      // Undulating Ribbon Kelp Stalks with Glowing Air Bladders
      for (const kx of [-9.5, -2.2]) {
        const wave = Math.sin(animTime * 2 + kx) * 4.4;
        ctx.strokeStyle = rs.kelp;
        ctx.lineWidth = 4.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(kx, 0.5);
        ctx.quadraticCurveTo(kx + wave, -18, kx - wave * 0.5, -37);
        ctx.stroke();

        for (let ly = -9; ly >= -31; ly -= 8.5) {
          const lx = kx + wave * (0.35 + ((ly + 9) / -22) * 0.12);
          ctx.fillStyle = rs.kelpHi;
          ctx.beginPath();
          ctx.ellipse(lx + 4.4, ly, 4.8, 2.3, -0.35, 0, Math.PI * 2);
          ctx.ellipse(lx - 4.4, ly - 3, 4.8, 2.3, 0.35, 0, Math.PI * 2);
          ctx.fill();
          // Tiny floating kelp air-bladder pearl
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(lx + 1.2, ly - 1.2, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Vibrant Branching Staghorn Reef Coral with Shaded Stems & Glowing Polyp Tips
      ctx.strokeStyle = rs.coralMid;
      ctx.lineWidth = 5.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(9, 0.5); ctx.lineTo(9, -15.5);
      ctx.moveTo(9, -10); ctx.quadraticCurveTo(5, -14, 2, -20.5);
      ctx.moveTo(9, -12); ctx.quadraticCurveTo(13, -16, 16.5, -22.5);
      ctx.moveTo(13, -17); ctx.lineTo(19.5, -15);
      ctx.stroke();

      ctx.strokeStyle = rs.coral;
      ctx.lineWidth = 3.0;
      ctx.stroke();

      // Luminous coral polyp tips
      for (const [px, py, pr] of [[2, -20.5, 2.6], [9, -16.5, 2.4], [16.5, -22.5, 2.6], [19.5, -15, 2.2]]) {
        ctx.fillStyle = rs.coralHi;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Gentle rising ocean bubble above reef (exact seamless harmonic loop)
      const bAge = ((((animTime / Math.PI) + v * 0.33) % 1) + 1) % 1;
      ctx.strokeStyle = `rgba(224, 242, 254, ${(0.85 * (1 - bAge)).toFixed(2)})`;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(6 + Math.sin(animTime * 4) * 2, -24 - bAge * 13, 1.8, 0, Math.PI * 2);
      ctx.stroke();
    } else if (plantId === 'swamp_cypress') {
      // Majestic Bald Cypress with wide flared buttress roots, cypress knees & hanging Spanish moss!
      const isAutumn = v % 3 === 2;
      const canopyMain = isAutumn ? '#a16207' : '#166534';
      const canopyHi = isAutumn ? '#facc15' : '#4ade80';
      const mossCol = v % 3 === 1 ? '#e2e8f0' : '#cbd5e1';

      // Flared buttress trunk
      ctx.fillStyle = '#4a3019';
      ctx.beginPath();
      ctx.moveTo(-12, 1);
      ctx.quadraticCurveTo(-5, -15, -4, -36);
      ctx.lineTo(4, -36);
      ctx.quadraticCurveTo(5, -15, 12, 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6b4726';
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.quadraticCurveTo(-2, -14, -1.6, -36);
      ctx.lineTo(1.4, -36);
      ctx.quadraticCurveTo(1, -14, 3, 0);
      ctx.closePath();
      ctx.fill();

      // Knobby cypress root knees popping around the base
      ctx.fillStyle = '#4a3019';
      ctx.beginPath();
      ctx.moveTo(-14, 1); ctx.quadraticCurveTo(-12, -9, -9.5, 1);
      ctx.moveTo(9.5, 1); ctx.quadraticCurveTo(12, -10, 14, 1);
      ctx.moveTo(-7, 1); ctx.quadraticCurveTo(-5.5, -5, -4, 1);
      ctx.fill();

      // Flat broad ancient cypress crown
      ctx.fillStyle = canopyMain;
      ctx.beginPath();
      ctx.ellipse(sway * 0.5, -39, 22, 9, 0, 0, Math.PI * 2);
      ctx.ellipse(-12 + sway * 0.4, -35, 12, 6.5, 0, 0, Math.PI * 2);
      ctx.ellipse(12 + sway * 0.4, -35, 12, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = canopyHi;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.ellipse(-3 + sway * 0.5, -42, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Draping curtains of silver Spanish moss
      ctx.strokeStyle = mossCol;
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      for (const mx of [-17, -10, -3, 5, 12, 18]) {
        const mh = 12 + (Math.abs(mx * 3) % 10);
        const mSway = Math.sin(animTime * 2 + mx * 0.35) * 2.6;
        ctx.beginPath();
        ctx.moveTo(mx + sway * 0.4, -33);
        ctx.quadraticCurveTo(mx + mSway, -33 + mh * 0.55, mx + mSway * 1.4, -33 + mh);
        ctx.stroke();
      }
    } else if (plantId === 'swamp_willow') {
      // Graceful Weeping Swamp Willow with sweeping arching branches & glowing vine curtains!
      const curtainPal = v % 3 === 1
        ? { dome: '#334155', hi: '#94a3b8', vine: '#cbd5e1' }
        : v % 3 === 2
        ? { dome: '#713f12', hi: '#eab308', vine: '#fde047' }
        : { dome: '#3f6212', hi: '#84cc16', vine: '#bef264' };

      // Gently curved willow trunk & forked boughs
      ctx.fillStyle = '#4a3019';
      ctx.beginPath();
      ctx.moveTo(-7.5, 1);
      ctx.quadraticCurveTo(-4, -14, -2.5, -31);
      ctx.lineTo(3.5, -31);
      ctx.quadraticCurveTo(5, -14, 8, 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.moveTo(-2, 0);
      ctx.quadraticCurveTo(-1, -13, 0, -30);
      ctx.lineTo(2, -30);
      ctx.quadraticCurveTo(2, -13, 3.5, 0);
      ctx.closePath();
      ctx.fill();

      // Broad domed weeping willow canopy
      ctx.fillStyle = curtainPal.dome;
      ctx.beginPath();
      ctx.ellipse(sway * 0.5, -35, 24, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(-13 + sway * 0.4, -31, 12, 9, 0, 0, Math.PI * 2);
      ctx.ellipse(13 + sway * 0.4, -31, 12, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = curtainPal.hi;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.ellipse(-4 + sway * 0.5, -40, 16, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Long cascading willow curtain tendrils almost reaching the ground
      ctx.strokeStyle = curtainPal.vine;
      ctx.lineWidth = 2.3;
      ctx.lineCap = 'round';
      for (const mx of [-20, -14, -8, -2, 4, 10, 16, 21]) {
        const mh = 22 + ((Math.abs(mx) * 5) % 9);
        const mSway = Math.sin(animTime * 2 + mx * 0.25) * 3.2;
        ctx.beginPath();
        ctx.moveTo(mx + sway * 0.4, -32);
        ctx.quadraticCurveTo(mx + mSway * 0.8, -32 + mh * 0.52, mx + mSway * 1.45, -32 + mh);
        ctx.stroke();
      }
    } else if (plantId === 'swamp_mangrove') {
      // Iconic Bayou Mangrove perched on tangled arched stilt prop-roots!
      const pal = v % 3 === 1
        ? { bark: '#7c2d12', barkHi: '#b45309', leaf: '#065f46', leafHi: '#34d399' }
        : v % 3 === 2
        ? { bark: '#4a3019', barkHi: '#78350f', leaf: '#0f766e', leafHi: '#5eead4' }
        : { bark: '#4a3019', barkHi: '#6b4726', leaf: '#064e3b', leafHi: '#10b981' };

      // Arched prop-root cage rising above the swamp bank
      ctx.strokeStyle = pal.bark;
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-1, -17); ctx.quadraticCurveTo(-15, -13, -17, 1);
      ctx.moveTo(-1, -16); ctx.quadraticCurveTo(-9, -11, -10, 1);
      ctx.moveTo(0, -16); ctx.quadraticCurveTo(-3, -10, -2.5, 1);
      ctx.moveTo(1, -16); ctx.quadraticCurveTo(5, -10, 5.5, 1);
      ctx.moveTo(1, -16); ctx.quadraticCurveTo(10, -11, 11.5, 1);
      ctx.moveTo(1, -17); ctx.quadraticCurveTo(16, -13, 18, 1);
      ctx.stroke();

      // Central mangrove trunk lifting into thick glossy dome
      ctx.fillStyle = pal.bark;
      ctx.beginPath();
      ctx.moveTo(-4.5, -14);
      ctx.lineTo(-3.5, -31);
      ctx.lineTo(3.5, -31);
      ctx.lineTo(4.5, -14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.barkHi;
      ctx.fillRect(-1.5, -30, 2.5, 16);

      // Dense rounded evergreen mangrove canopy domes
      ctx.fillStyle = pal.leaf;
      ctx.beginPath();
      ctx.ellipse(-11 + sway * 0.4, -31, 11, 8.5, 0, 0, Math.PI * 2);
      ctx.ellipse(11 + sway * 0.4, -31, 11, 8.5, 0, 0, Math.PI * 2);
      ctx.ellipse(sway * 0.5, -38, 17, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.leafHi;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.ellipse(-6 + sway * 0.45, -36, 7.5, 4.5, -0.2, 0, Math.PI * 2);
      ctx.ellipse(4 + sway * 0.5, -42, 9, 4.2, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Dangling aerial drop-roots beneath canopy
      ctx.strokeStyle = pal.barkHi;
      ctx.lineWidth = 1.6;
      for (const rx of [-12, -6, 7, 13]) {
        const rSway = Math.sin(animTime * 2 + rx) * 1.8;
        ctx.beginPath();
        ctx.moveTo(rx + sway * 0.35, -26);
        ctx.quadraticCurveTo(rx + rSway, -17, rx + rSway * 1.2, -9);
        ctx.stroke();
      }
    } else if (plantId === 'swamp_lily_cattail') {
      // Cluster of velvet-brown Swamp Cattails (bulrushes) swaying beside a lotus bloom
      const stalks = [-8, -1, 6, 12];
      stalks.forEach((sx, i) => {
        const h = 24 + (i % 2) * 11;
        const tipX = sx + sway * (0.7 + i * 0.12);
        // Tall tapered reed blade
        ctx.strokeStyle = i % 2 === 0 ? '#4d7c0f' : '#65a30d';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, 1);
        ctx.quadraticCurveTo(sx + sway * 0.25, -h * 0.55, tipX, -h);
        ctx.stroke();
        // Signature brown fuzzy cattail sausage head
        if (i < 3) {
          ctx.fillStyle = '#5c2d0c';
          ctx.beginPath();
          ctx.ellipse(sx + (tipX - sx) * 0.72, -h * 0.72, 2.8, 6.2, (tipX - sx) * 0.025, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#92400e';
          ctx.beginPath();
          ctx.ellipse(sx + (tipX - sx) * 0.72 - 0.8, -h * 0.75, 1.0, 4.2, (tipX - sx) * 0.025, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      // Floating blooming pink lotus tucked at the base
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.ellipse(-10, -1, 8, 3.5, 0, 0.2, Math.PI * 2 - 0.2);
      ctx.fill();
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.ellipse(-12, -3.5, 3.5, 2, -0.3, 0, Math.PI * 2);
      ctx.ellipse(-8, -3.5, 3.5, 2, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-10, -4, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (plantId === 'swamp_flytrap') {
      if (v % 2 === 1) {
        // Lush Bog Fern & Glowing Swamp Toadstools
        for (let i = -2; i <= 2; i++) {
          const ang = i * 0.42 + Math.sin(animTime * 2 + i) * 0.06;
          ctx.save();
          ctx.rotate(ang);
          ctx.fillStyle = i % 2 === 0 ? '#15803d' : '#4d7c0f';
          ctx.beginPath();
          ctx.ellipse(0, -11, 4.2, 11.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#84cc16';
          ctx.fillRect(-0.8, -19, 1.6, 16);
          ctx.restore();
        }
        // Glowing bioluminescent toadstool pair
        for (const [mx, mh, r] of [[-8, 9, 5.5], [8, 12, 6.5]]) {
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(mx - 1.5, -mh, 3, mh);
          ctx.fillStyle = '#a3e635';
          ctx.beginPath();
          ctx.ellipse(mx, -mh, r, r * 0.58, 0, Math.PI, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef9c3';
          ctx.beginPath();
          ctx.arc(mx - r * 0.3, -mh - r * 0.25, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Snapping Crimson Venus Flytrap with interlocking bristle teeth! (2 seamless chomps per cycle)
        const snap = 0.22 + Math.max(0, Math.sin(animTime * 4 + v)) * 0.34;
        const drawTrap = (tx: number, ty: number, tilt: number, trapScale: number) => {
          ctx.save();
          ctx.translate(tx, ty);
          ctx.rotate(tilt);
          ctx.scale(trapScale, trapScale);
          // Upper jaw
          ctx.save();
          ctx.rotate(-snap);
          ctx.fillStyle = '#65a30d';
          ctx.beginPath();
          ctx.ellipse(0, -3.5, 8.5, 4.2, 0, Math.PI, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e11d48';
          ctx.beginPath();
          ctx.ellipse(0, -2.6, 7.2, 2.8, 0, Math.PI, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef9c3';
          for (let dx = -6; dx <= 6; dx += 3) {
            ctx.beginPath();
            ctx.moveTo(dx - 1, -2.5); ctx.lineTo(dx, 1.2); ctx.lineTo(dx + 1, -2.5); ctx.fill();
          }
          ctx.restore();
          // Lower jaw
          ctx.save();
          ctx.rotate(snap);
          ctx.fillStyle = '#65a30d';
          ctx.beginPath();
          ctx.ellipse(0, 3.5, 8.5, 4.2, 0, 0, Math.PI);
          ctx.fill();
          ctx.fillStyle = '#e11d48';
          ctx.beginPath();
          ctx.ellipse(0, 2.6, 7.2, 2.8, 0, 0, Math.PI);
          ctx.fill();
          ctx.fillStyle = '#fef9c3';
          for (let dx = -5; dx <= 5; dx += 3.2) {
            ctx.beginPath();
            ctx.moveTo(dx - 1, 2.5); ctx.lineTo(dx, -1.2); ctx.lineTo(dx + 1, 2.5); ctx.fill();
          }
          ctx.restore();
          ctx.restore();
        };

        // Arching green flytrap stems
        ctx.strokeStyle = '#4d7c0f';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 1); ctx.quadraticCurveTo(-8, -10, -10 + sway * 0.4, -20);
        ctx.moveTo(0, 1); ctx.quadraticCurveTo(9, -11, 10 + sway * 0.4, -22);
        ctx.moveTo(0, 1); ctx.quadraticCurveTo(1, -15, sway * 0.5, -28);
        ctx.stroke();

        drawTrap(-10 + sway * 0.4, -20, -0.35, 0.85);
        drawTrap(10 + sway * 0.4, -22, 0.35, 0.9);
        drawTrap(sway * 0.5, -28, 0, 1.05);
      }
    } else if (plantId === 'alien_spiral_bulb') {
      const b1 = v === 1 ? '#a855f7' : v === 2 ? '#4ade80' : '#22d3ee';
      const b2 = v === 1 ? '#38bdf8' : v === 2 ? '#fde047' : '#c084fc';
      ctx.strokeStyle = '#312e47';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-8, -14, 3 + sway * 0.4, -29);
      ctx.quadraticCurveTo(10 + sway * 0.5, -40, sway * 0.7, -48);
      ctx.stroke();
      const pulse = 0.8 + 0.2 * Math.sin(animTime * 2.8);
      const bulbs = [
        { x: -7 + sway * 0.25, y: -23, r: 5.5, col: b1 },
        { x: 8 + sway * 0.45, y: -35, r: 6.2, col: b2 },
        { x: sway * 0.7, y: -49, r: 7.5 * pulse, col: b1 },
      ];
      for (const b of bulbs) {
        ctx.fillStyle = b.col;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (plantId === 'alien_umbrella_tendril') {
      const capCol = v === 1 ? '#7e22ce' : v === 2 ? '#0f766e' : '#0e7490';
      const glowCol = v === 1 ? '#e879f9' : v === 2 ? '#5eead4' : '#22d3ee';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(6, -22, sway * 0.6, -42);
      ctx.stroke();
      ctx.fillStyle = capCol;
      ctx.beginPath();
      ctx.ellipse(sway * 0.6, -42, 20, 8.5, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = glowCol;
      ctx.beginPath();
      ctx.ellipse(sway * 0.6 - 4, -45, 7, 2.5, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = glowCol;
      ctx.lineWidth = 1.4;
      for (let fx = -14; fx <= 14; fx += 7) {
        ctx.beginPath();
        ctx.moveTo(sway * 0.6 + fx, -42);
        ctx.lineTo(sway * 0.6 + fx + Math.sin(animTime * 2.4 + fx) * 2.4, -31);
        ctx.stroke();
      }
    } else if (plantId === 'alien_crystal_bark') {
      const cA = v === 1 ? '#06b6d4' : v === 2 ? '#f43f5e' : '#a855f7';
      const cB = v === 1 ? '#fde047' : v === 2 ? '#c084fc' : '#22d3ee';
      ctx.fillStyle = '#3b0764';
      ctx.beginPath();
      ctx.moveTo(-4.5, 0); ctx.lineTo(-2.8, -32); ctx.lineTo(0, -48); ctx.lineTo(3.2, -31); ctx.lineTo(4.5, 0);
      ctx.closePath();
      ctx.fill();
      const shards = [
        [[-2.5, -20], [-15, -31], [-8, -36], [-1.5, -26]],
        [[2.5, -24], [14, -36], [9, -41], [1.5, -29]],
        [[0, -39], [-7, -53], [1, -56], [4.5, -41]],
      ];
      shards.forEach((pts, idx) => {
        ctx.fillStyle = idx % 2 === 0 ? cA : cB;
        ctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
        ctx.closePath();
        ctx.fill();
      });
    }

    ctx.restore();
  }

  // =====================================================================
  // WORLD 10: THE ROOSTRIA PLANET (ROCKET QUEST) & THE ALIEN WASTELAND
  // =====================================================================

  public renderRocketPieces(pieces: RocketPiece[], camera: Camera, time: number) {
    const ctx = this.ctx;
    for (const piece of pieces) {
      if (piece.collected) continue;
      const sx = piece.x - camera.x;
      const bob = Math.sin(time * 3.6 + piece.bobOffset) * 5;
      const sy = piece.y - camera.y + bob;
      if (sx < -60 || sx > this.canvas.width + 60) continue;

      ctx.save();
      ctx.translate(Math.round(sx), Math.round(sy));

      // Glowing collectible beacon aura
      const pulse = 0.45 + 0.35 * Math.sin(time * 4.5 + piece.bobOffset);
      ctx.fillStyle = `rgba(56, 189, 248, ${(pulse * 0.25).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, 22 + Math.sin(time * 4 + piece.bobOffset) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(253, 224, 71, ${(pulse * 0.75).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.4;

      if (piece.type === 'engine_nozzle') {
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.moveTo(-7, -9);
        ctx.lineTo(7, -9);
        ctx.lineTo(12, 9);
        ctx.lineTo(-12, 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-5, -6, 10, 4);
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(-8, 6, 16, 3);
      } else if (piece.type === 'fuel_tank') {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-8, -11, 16, 22);
        ctx.strokeRect(-8, -11, 16, 22);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-5, -6, 10, 12);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-8, -11, 16, 4);
        ctx.fillRect(-8, 7, 16, 4);
      } else if (piece.type === 'fin_wing') {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(-10, -12);
        ctx.lineTo(10, 4);
        ctx.lineTo(10, 12);
        ctx.lineTo(-10, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-7, 6, 12, 3);
      } else if (piece.type === 'nose_cone') {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(11, 10);
        ctx.lineTo(-11, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fca5a5';
        ctx.fillRect(-2, -6, 3, 10);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, 3, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // control_gear
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + time * 1.6;
          const rOuter = 12;
          const rInner = 8;
          const ax = Math.cos(a - 0.16) * rInner;
          const ay = Math.sin(a - 0.16) * rInner;
          const bx = Math.cos(a - 0.08) * rOuter;
          const by = Math.sin(a - 0.08) * rOuter;
          const cx = Math.cos(a + 0.08) * rOuter;
          const cy = Math.sin(a + 0.08) * rOuter;
          const dx = Math.cos(a + 0.16) * rInner;
          const dy = Math.sin(a + 0.16) * rInner;
          if (i === 0) ctx.moveTo(ax, ay);
          else ctx.lineTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.lineTo(cx, cy);
          ctx.lineTo(dx, dy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Crisp micro label above piece
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#09090b';
      ctx.fillText(piece.label.toUpperCase(), 1, -19);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(piece.label.toUpperCase(), 0, -20);

      ctx.restore();
    }
  }

  private drawRocketHull(ctx: CanvasRenderingContext2D, isBroken: boolean, doorOpen: number, showFlame: boolean, time: number) {
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 3;

    // Optional blastoff exhaust plume
    if (showFlame) {
      const flicker = 0.85 + Math.sin(time * 42) * 0.25;
      const flameH = 72 * flicker;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-18, -2);
      ctx.lineTo(18, -2);
      ctx.lineTo(0, flameH);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-10, -2);
      ctx.lineTo(10, -2);
      ctx.lineTo(0, flameH * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-5, -2);
      ctx.lineTo(5, -2);
      ctx.lineTo(0, flameH * 0.3);
      ctx.closePath();
      ctx.fill();
    }

    // Engine nozzle
    if (!isBroken) {
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(-16, -24);
      ctx.lineTo(16, -24);
      ctx.lineTo(22, -4);
      ctx.lineTo(-22, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-13, -18, 26, 4);
    }

    // Landing fins (left & right; broken rocket missing left fin!)
    if (!isBroken) {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(-24, -52);
      ctx.lineTo(-46, -6);
      ctx.lineTo(-24, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = isBroken ? '#991b1b' : '#dc2626';
    ctx.beginPath();
    ctx.moveTo(24, -52);
    ctx.lineTo(isBroken ? 40 : 46, isBroken ? -14 : -6);
    ctx.lineTo(24, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Main cylindrical fuselage
    ctx.fillStyle = isBroken ? '#cbd5e1' : '#f1f5f9';
    ctx.beginPath();
    ctx.moveTo(-26, -20);
    ctx.lineTo(-26, -116);
    ctx.quadraticCurveTo(0, -130, 26, -116);
    ctx.lineTo(26, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Metallic shading stripe & highlight
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(10, -114, 15, 92);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-20, -112, 7, 86);

    // Red retro fuselage accent band
    ctx.fillStyle = isBroken ? '#7f1d1d' : '#ef4444';
    ctx.fillRect(-25, -42, 50, 12);
    ctx.strokeRect(-25, -42, 50, 12);

    // Nose cone (missing/dented when broken!)
    if (!isBroken) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(-26, -114);
      ctx.quadraticCurveTo(-18, -158, 0, -172);
      ctx.quadraticCurveTo(18, -158, 26, -114);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Pointed tip sheen
      ctx.fillStyle = '#fca5a5';
      ctx.beginPath();
      ctx.moveTo(-12, -120);
      ctx.quadraticCurveTo(-6, -150, -1, -162);
      ctx.lineTo(0, -120);
      ctx.closePath();
      ctx.fill();
    } else {
      // Exposed broken wiring & scorch marks
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-24, -120, 48, 12);
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, -118); ctx.lineTo(-14, -132);
      ctx.moveTo(4, -118); ctx.lineTo(10, -134);
      ctx.moveTo(12, -118); ctx.lineTo(18, -126);
      ctx.stroke();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.6;
      // Scorch patches
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.beginPath(); ctx.arc(-8, -68, 11, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(10, -96, 8, 0, Math.PI * 2); ctx.fill();
      // Hull crack
      ctx.beginPath();
      ctx.moveTo(-14, -56); ctx.lineTo(-2, -72); ctx.lineTo(-8, -88);
      ctx.stroke();
    }

    // Round porthole window
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(0, -92, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isBroken ? '#475569' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, -92, 9.5, 0, Math.PI * 2);
    ctx.fill();
    if (!isBroken) {
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(-3, -95, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Cracked glass lines
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-7, -96); ctx.lineTo(2, -91); ctx.lineTo(7, -85);
      ctx.stroke();
    }

    // Boarding hatch & ladder when upright!
    if (doorOpen > 0.02) {
      const openW = Math.round(18 * doorOpen);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-10, -70, 20, 26);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-10, -70, 20, 3);
      // Sliding hatch cover
      ctx.fillStyle = '#64748b';
      ctx.fillRect(-10 + openW, -70, Math.max(0, 20 - openW), 26);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2;
      ctx.strokeRect(-10, -70, 20, 26);

      // Metal boarding ladder down to ground
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-7, -44); ctx.lineTo(-7, -2);
      ctx.moveTo(7, -44); ctx.lineTo(7, -2);
      for (let ly = -38; ly <= -6; ly += 8) {
        ctx.moveTo(-7, ly); ctx.lineTo(7, ly);
      }
      ctx.stroke();
    }
  }

  public renderRoostriaRocket(
    rocket: RoostriaRocket,
    collectedCount: number,
    totalCount: number,
    playerX: number,
    camera: Camera,
    time: number
  ) {
    const ctx = this.ctx;
    const sx = rocket.x - camera.x;
    const sy = rocket.y - camera.y - rocket.launchAltitude;
    if (sx < -260 || sx > this.canvas.width + 260) return;

    // Ground scorch crater mark under rocket
    if (rocket.launchAltitude < 40) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.beginPath();
      ctx.ellipse(sx + (rocket.tiltAngle > 0.2 ? 32 : 0), rocket.y - camera.y + 2, rocket.tiltAngle > 0.2 ? 78 : 42, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(Math.round(sx), Math.round(sy));
    ctx.rotate(rocket.tiltAngle);
    this.drawRocketHull(
      ctx,
      rocket.state === 'broken',
      rocket.doorOpen,
      rocket.state === 'blastoff',
      time
    );
    ctx.restore();

    // Diegetic overhead progress bar & prompt
    const nearRocket = Math.abs(playerX - rocket.x) < 120;
    const labelY = rocket.tiltAngle > 0.4 ? rocket.y - camera.y - 96 : rocket.y - camera.y - 196;
    if (rocket.state === 'broken') {
      ctx.save();
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      const txt =
        collectedCount < totalCount
          ? `BROKEN ROCKET · ${collectedCount}/${totalCount} PIECES`
          : 'ALL PIECES FOUND! APPROACH TO FIX';
      ctx.fillStyle = 'rgba(9, 9, 11, 0.85)';
      ctx.fillRect(sx - 122, labelY - 16, 244, 24);
      ctx.strokeStyle = collectedCount >= totalCount ? '#4ade80' : '#facc15';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 122, labelY - 16, 244, 24);
      ctx.fillStyle = collectedCount >= totalCount ? '#4ade80' : '#fef08a';
      ctx.fillText(txt, sx, labelY);
      ctx.restore();
    } else if (rocket.state === 'fixing') {
      ctx.save();
      ctx.fillStyle = 'rgba(9, 9, 11, 0.9)';
      ctx.fillRect(sx - 92, labelY - 14, 184, 20);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(sx - 88, labelY - 10, Math.round(176 * rocket.fixProgress), 12);
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 92, labelY - 14, 184, 20);
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(`FIXING... ${Math.round(rocket.fixProgress * 100)}%`, sx, labelY - 22);
      ctx.restore();
    } else if (rocket.state === 'fixed_tilted') {
      ctx.save();
      ctx.fillStyle = 'rgba(9, 9, 11, 0.9)';
      ctx.fillRect(sx - 116, labelY - 20, 232, 34);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 116, labelY - 20, 232, 34);
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(nearRocket ? 'HOLD → / X TO PUSH UPRIGHT' : 'ROCKET FIXED! PUSH IT UPRIGHT', sx, labelY - 6);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx - 96, labelY + 1, 192, 8);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(sx - 96, labelY + 1, Math.round(192 * rocket.pushProgress), 8);
      ctx.restore();
    } else if (rocket.state === 'upright_ready') {
      const bob = Math.sin(time * 5) * 3;
      ctx.save();
      ctx.fillStyle = 'rgba(9, 9, 11, 0.9)';
      ctx.fillRect(sx - 108, labelY - 14 + bob, 216, 24);
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 108, labelY - 14 + bob, 216, 24);
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef08a';
      ctx.fillText('PRESS ▲ / X / CLICK TO BOARD', sx, labelY + 2 + bob);
      ctx.restore();
    }
  }

  public renderRoostriaCockpitOverlay(
    rocket: RoostriaRocket,
    player: PlayerState,
    skinId: string,
    time: number
  ) {
    if (rocket.state !== 'inside_cockpit' && rocket.state !== 'countdown' && rocket.state !== 'blastoff') return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const shakeAmt =
      rocket.state === 'blastoff'
        ? Math.min(8, 3 + rocket.launchTimer * 1.4)
        : rocket.state === 'countdown'
        ? Math.max(0, (5 - rocket.countdownTimer) * 1.1)
        : 0;
    const ox = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
    const oy = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;

    ctx.save();
    ctx.translate(ox, oy);

    // 1. Panoramic Cockpit Window View Outside (Blue Roostria Sky -> Upper Atmosphere -> Starry Deep Space!)
    const climbT = rocket.state === 'blastoff' ? Math.min(1, rocket.launchTimer / 3.2) : 0;
    const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);
    const skyTop = `rgb(${lerp(2, 5, climbT)}, ${lerp(132, 6, climbT)}, ${lerp(199, 26, climbT)})`;
    const skyBot = `rgb(${lerp(186, 24, climbT)}, ${lerp(230, 16, climbT)}, ${lerp(253, 56, climbT)})`;
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    skyGrad.addColorStop(0, skyTop);
    skyGrad.addColorStop(1, skyBot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h * 0.65);

    // Stars fade in & streak downward as we blast into space!
    if (climbT > 0.1) {
      const starAlpha = Math.min(1, (climbT - 0.1) * 1.4);
      ctx.fillStyle = `rgba(255, 255, 255, ${starAlpha.toFixed(2)})`;
      for (let i = 0; i < 42; i++) {
        const sx = ((i * 173 + 47) % w);
        const speed = 220 + (i % 5) * 130;
        const sy = ((i * 89 + rocket.launchTimer * speed) % (h * 0.68));
        ctx.fillRect(sx, sy, 2, 2 + Math.round(climbT * 18));
      }
    }

    // Clouds rushing down past viewport during launch
    const cloudDrop = rocket.state === 'blastoff' ? rocket.launchTimer * 360 : 0;
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.max(0, 0.88 - climbT * 0.9).toFixed(2)})`;
    for (let i = 0; i < 4; i++) {
      const cx = (i * 0.28 + 0.1) * w;
      const cy = h * 0.22 + (i % 2) * 55 + cloudDrop;
      if (cy < h * 0.68) this.drawFluffyCloud(cx, cy, 85);
    }

    // Fiery steam rising outside during countdown & blastoff
    if (rocket.state === 'countdown' || rocket.state === 'blastoff') {
      const steamCount = rocket.state === 'blastoff' ? 18 : 8;
      for (let i = 0; i < steamCount; i++) {
        const px = w * (0.2 + ((i * 0.097) % 0.6));
        const py = h * 0.56 - ((time * 120 + i * 37) % 140);
        ctx.fillStyle =
          rocket.state === 'blastoff'
            ? (i % 2 === 0 ? 'rgba(251, 146, 60, 0.45)' : 'rgba(254, 240, 138, 0.42)')
            : 'rgba(226, 232, 240, 0.35)';
        ctx.beginPath();
        ctx.arc(px, py, 20 + (i % 3) * 14, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Retro Steel Rocket Cockpit Bulkhead & Window Frame
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, w, Math.round(h * 0.08));
    ctx.fillRect(0, 0, Math.round(w * 0.12), h);
    ctx.fillRect(Math.round(w * 0.88), 0, Math.round(w * 0.12), h);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 4;
    ctx.strokeRect(Math.round(w * 0.12), Math.round(h * 0.08), Math.round(w * 0.76), Math.round(h * 0.52));

    // Red flashing cockpit alarm beacons during countdown
    if (rocket.state === 'countdown' || rocket.state === 'blastoff') {
      const alarmOn = Math.sin(time * (rocket.state === 'blastoff' ? 20 : 10)) > 0;
      if (alarmOn) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.fillStyle = alarmOn ? '#ef4444' : '#7f1d1d';
      ctx.beginPath();
      ctx.arc(w * 0.18, h * 0.14, 12, 0, Math.PI * 2);
      ctx.arc(w * 0.82, h * 0.14, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 3. Cute Chicken Pilot Silhouette looking out the cockpit viewport!
    const pilotX = w * 0.28;
    const pilotY = h * 0.53;
    const skin = getSkinPalette(skinId);
    ctx.save();
    ctx.translate(pilotX, pilotY);
    ctx.scale(1.8, 1.8);
    const pilotColor = player.gender === 'hen' ? skin.henBodyGrad[0] : skin.roosterBodyGrad[0];
    ctx.fillStyle = pilotColor;
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -10, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = skin.comb[0];
    ctx.beginPath();
    ctx.arc(-2, -21, 4, 0, Math.PI * 2);
    ctx.arc(3, -20, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(9, -12); ctx.lineTo(17, -9); ctx.lineTo(9, -6); ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#09090b';
    ctx.fillRect(3, -14, 2.5, 2.5);
    ctx.restore();

    // 4. Control Console Dashboard (Bottom)
    const consoleTop = Math.round(h * 0.56);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, consoleTop, w, h - consoleTop);
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, consoleTop, w, 12);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, consoleTop);
    ctx.lineTo(w, consoleTop);
    ctx.stroke();

    // Glowing side gauges & indicator bars
    const gaugeY = consoleTop + (h - consoleTop) * 0.42;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(w * 0.14, consoleTop + 26, w * 0.2, h * 0.22);
    ctx.strokeRect(w * 0.14, consoleTop + 26, w * 0.2, h * 0.22);
    ctx.fillRect(w * 0.66, consoleTop + 26, w * 0.2, h * 0.22);
    ctx.strokeRect(w * 0.66, consoleTop + 26, w * 0.2, h * 0.22);

    // Fuel / Thruster bars on left monitor
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('FUEL: 100%', w * 0.16, consoleTop + 48);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(w * 0.16, consoleTop + 56, w * 0.16, 12);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(w * 0.16, consoleTop + 56, w * 0.16, 12);
    ctx.fillStyle = '#fde047';
    ctx.fillText(
      rocket.state === 'blastoff' ? 'THRUST: MAX!' : rocket.state === 'countdown' ? 'IGNITION...' : 'READY TO LAUNCH',
      w * 0.16,
      gaugeY + 34
    );

    // Destination radar on right monitor
    const radarX = w * 0.76;
    const radarY = consoleTop + 26 + h * 0.11;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(radarX, radarY, Math.min(34, h * 0.08), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.arc(radarX + 10, radarY - 6, 4 + Math.sin(time * 6), 0, Math.PI * 2);
    ctx.fill();

    // 5. BIG SHINY RED LAUNCH BUTTON (Right in the middle of the console!)
    const btnX = w * 0.5;
    const btnY = h * 0.72;
    const btnR = Math.min(58, Math.max(40, h * 0.095));

    // Metallic recessed bezel
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(btnX, btnY + 6, btnR + 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Button glow ring
    const btnGlow = 0.5 + 0.4 * Math.sin(rocket.buttonFlash);
    if (!rocket.buttonPressed) {
      ctx.fillStyle = `rgba(239, 68, 68, ${(btnGlow * 0.45).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(btnX, btnY, btnR + 18, 0, Math.PI * 2);
      ctx.fill();
    }

    // Button base + cap (depresses when clicked!)
    const pressOffset = rocket.buttonPressed ? 6 : 0;
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.arc(btnX, btnY + 8, btnR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rocket.buttonPressed ? '#dc2626' : '#ef4444';
    ctx.beginPath();
    ctx.arc(btnX, btnY + pressOffset, btnR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Specular highlight
    ctx.fillStyle = 'rgba(254, 202, 202, 0.55)';
    ctx.beginPath();
    ctx.ellipse(btnX - btnR * 0.25, btnY + pressOffset - btnR * 0.3, btnR * 0.32, btnR * 0.16, -0.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(rocket.buttonPressed ? 'PRESSED!' : 'LAUNCH', btnX, btnY + pressOffset + 5);

    // 6. Big Center Prompt / Countdown / Blastoff Banner!
    ctx.textAlign = 'center';
    if (rocket.state === 'inside_cockpit') {
      ctx.font = 'bold 16px monospace';
      ctx.fillStyle = 'rgba(9, 9, 11, 0.85)';
      ctx.fillRect(w * 0.5 - 205, h * 0.24 - 22, 410, 42);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.strokeRect(w * 0.5 - 205, h * 0.24 - 22, 410, 42);
      ctx.fillStyle = '#fef08a';
      ctx.fillText('PRESS RED BUTTON (CLICK / X / SPACE)', w * 0.5, h * 0.24 + 5);
    } else if (rocket.state === 'countdown') {
      const countNum = Math.max(1, Math.ceil(rocket.countdownTimer));
      ctx.font = 'bold 84px monospace';
      ctx.fillStyle = '#09090b';
      ctx.fillText(`${countNum}`, w * 0.5 + 4, h * 0.34 + 4);
      ctx.fillStyle = countNum <= 2 ? '#ef4444' : '#fde047';
      ctx.fillText(`${countNum}`, w * 0.5, h * 0.34);
      ctx.font = 'bold 18px monospace';
      ctx.fillStyle = '#e0f2fe';
      ctx.fillText('PREPARE FOR LAUNCH...', w * 0.5, h * 0.43);
    } else if (rocket.state === 'blastoff') {
      ctx.font = 'bold 48px monospace';
      ctx.fillStyle = '#09090b';
      ctx.fillText('BLASTOFF!', w * 0.5 + 3, h * 0.34 + 3);
      ctx.fillStyle = '#fde047';
      ctx.fillText('BLASTOFF!', w * 0.5, h * 0.34);
      // White descent warp flash near the very end before arriving on the Alien Wasteland
      if (rocket.launchTimer > 3.5) {
        const flash = Math.min(1, (rocket.launchTimer - 3.5) / 0.85);
        ctx.fillStyle = `rgba(224, 242, 254, ${flash.toFixed(2)})`;
        ctx.fillRect(0, 0, w, h);
      }
    }

    ctx.restore();
  }

  public renderRoostriaHudPill(rocket: RoostriaRocket, collectedCount: number, totalCount: number) {
    if (rocket.state === 'inside_cockpit' || rocket.state === 'countdown' || rocket.state === 'blastoff') return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    let label = `ROCKET PIECES: ${collectedCount} / ${totalCount}`;
    let border = '#38bdf8';
    if (rocket.state === 'broken' && collectedCount >= totalCount) {
      label = 'RETURN TO ROCKET TO FIX IT!';
      border = '#4ade80';
    } else if (rocket.state === 'fixing') {
      label = `FIXING ROCKET ${Math.round(rocket.fixProgress * 100)}%`;
      border = '#38bdf8';
    } else if (rocket.state === 'fixed_tilted') {
      label = `PUSH ROCKET UPRIGHT (${Math.round(rocket.pushProgress * 100)}%)`;
      border = '#facc15';
    } else if (rocket.state === 'upright_ready') {
      label = 'BOARD THE ROCKET (▲ / X)';
      border = '#4ade80';
    }
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
    ctx.fillRect(w * 0.5 - 150, 14, 300, 30);
    ctx.strokeStyle = border;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(w * 0.5 - 150, 14, 300, 30);
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(label, w * 0.5, 34);
    ctx.restore();
  }

  public renderLandedRocket(x: number, y: number, camera: Camera, time: number) {
    const ctx = this.ctx;
    const sx = x - camera.x;
    const sy = y - camera.y;
    if (sx < -160 || sx > this.canvas.width + 160) return;
    ctx.fillStyle = 'rgba(103, 232, 249, 0.14)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 2, 46, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(Math.round(sx), Math.round(sy));
    this.drawRocketHull(ctx, false, 0.85, false, time);
    ctx.restore();
  }

  private renderAlienWastelandBackground(camera: Camera, time: number) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // 1. Dusky Alien Twilight Sky (deep violet -> misty teal-indigo -> dusty mauve horizon)
    const skyGrad = this.getCachedLinearGrad(
      `sky_wasteland_${h}`,
      0, 0, 0, h,
      [[0, '#0b061d'], [0.32, '#1e1038'], [0.62, '#164e63'], [0.86, '#3b2e5a'], [1, '#1e1b2e']]
    );
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Twinkling Alien Starfield
    for (let i = 0; i < 48; i++) {
      const sx = ((i * 157 + 31) % w);
      const sy = ((i * 83 + 17) % Math.round(h * 0.55));
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * (1.2 + (i % 4) * 0.5) + i));
      ctx.fillStyle = i % 5 === 0
        ? `rgba(103, 232, 249, ${tw.toFixed(2)})`
        : `rgba(248, 250, 252, ${tw.toFixed(2)})`;
      ctx.fillRect(sx, sy, i % 7 === 0 ? 3 : 2, i % 7 === 0 ? 3 : 2);
    }

    // 3. Giant Ringed Alien Planet + Small Cyan Moon
    const px = w * 0.72 - (camera.x * 0.015);
    const py = h * 0.22;
    ctx.save();
    ctx.translate(px, py);
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, 82, 18, -0.24, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#4c1d95';
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7e22ce';
    ctx.beginPath();
    ctx.arc(-8, -8, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(216, 180, 254, 0.72)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, 82, 18, -0.24, 0, Math.PI);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.arc(w * 0.24 - camera.x * 0.01, h * 0.16, 14, 0, Math.PI * 2);
    ctx.fill();

    // 4. Far Barren Alien Ridge & Distant Sci-Fi Citadel Silhouettes
    ctx.fillStyle = '#1b1533';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 24) {
      const wx = x + camera.x * 0.1;
      const ry = h - 185 + Math.sin(wx * 0.003) * 28 + Math.cos(wx * 0.009) * 14;
      ctx.lineTo(x, ry);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Distant futuristic monolith spires & domed outposts on the far ridge
    for (let i = 0; i < 6; i++) {
      const bx = (((i * 290) - camera.x * 0.14) % (w + 260) + (w + 260)) % (w + 260) - 90;
      const by = h - 172;
      if (i % 2 === 0) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(bx, by - 78, 26, 95);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(bx + 14, by - 78, 12, 95);
        const blink = Math.sin(time * 2.5 + i) > 0.2;
        ctx.fillStyle = blink ? '#22d3ee' : '#083344';
        ctx.fillRect(bx + 10, by - 84, 6, 6);
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(bx + 36, by + 6, 44, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(34, 211, 238, 0.2)';
        ctx.fillRect(bx + 18, by - 14, 36, 6);
      }
    }

    // 5. Midground Cracked Wasteland Mesa Hills
    ctx.fillStyle = '#251e3d';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 20) {
      const wx = x + camera.x * 0.25;
      const my = h - 120 + Math.sin(wx * 0.0045 + 1.5) * 24;
      ctx.lineTo(x, my);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Soft eerie horizon mist band
    const mistGrad = this.getCachedLinearGrad(
      `waste_mist_${h}`,
      0, h - 160, 0, h,
      [[0, 'rgba(34, 211, 238, 0)'], [1, 'rgba(103, 232, 249, 0.1)']]
    );
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, h - 160, w, 160);
  }

  public renderWastelandTrees(trees: WastelandTree[], camera: Camera, time: number) {
    const ctx = this.ctx;
    for (const t of trees) {
      const sx = t.x - camera.x;
      const sy = t.y - camera.y;
      if (sx < -120 || sx > this.canvas.width + 120) continue;
      const sway = Math.sin(time * 1.4 + t.phase) * 4;

      ctx.save();
      ctx.translate(Math.round(sx), Math.round(sy));
      ctx.scale(t.scale, t.scale);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.6;

      if (t.variant === 'spiral_bulb') {
        // Twisted obsidian trunk with glowing bioluminescent spore bulbs
        ctx.strokeStyle = '#312e47';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-18, -36, 8 + sway * 0.4, -74);
        ctx.quadraticCurveTo(24 + sway * 0.5, -104, sway, -124);
        ctx.stroke();

        const pulse = 0.72 + 0.28 * Math.sin(time * 2.5 + t.phase);
        const bulbs = [
          { x: -16 + sway * 0.3, y: -62, r: 11, col: '#22d3ee' },
          { x: 18 + sway * 0.6, y: -92, r: 13, col: '#c084fc' },
          { x: sway, y: -128, r: 16, col: '#22d3ee' },
        ];
        bulbs.forEach(b => {
          ctx.fillStyle = `rgba(103, 232, 249, ${(pulse * 0.24).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r + 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = b.col;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 2;
          ctx.stroke();
        });
      } else if (t.variant === 'umbrella_tendril') {
        // Curved alien stalk with wide translucent glowing umbrella cap & dangling tendrils
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(16, -54, sway, -108);
        ctx.stroke();

        ctx.fillStyle = '#0e7490';
        ctx.beginPath();
        ctx.ellipse(sway, -108, 46, 18, 0, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.ellipse(sway - 8, -114, 18, 6, -0.1, 0, Math.PI * 2);
        ctx.fill();

        // Glowing hanging filaments
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.72)';
        ctx.lineWidth = 2;
        for (let fx = -32; fx <= 32; fx += 16) {
          ctx.beginPath();
          ctx.moveTo(sway + fx, -108);
          ctx.lineTo(sway + fx + Math.sin(time * 2.2 + fx + t.phase) * 4, -84);
          ctx.stroke();
        }
      } else {
        // crystal_bark: Jagged magenta/indigo alien crystal tree
        ctx.fillStyle = '#3b0764';
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(-6, -78);
        ctx.lineTo(0, -118);
        ctx.lineTo(8, -76);
        ctx.lineTo(10, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Crystalline angular branches
        const shards = [
          [[-6, -48], [-34, -76], [-18, -86], [-4, -64]],
          [[6, -58], [32, -88], [20, -98], [4, -70]],
          [[0, -98], [-16, -132], [2, -138], [10, -102]],
        ];
        shards.forEach((pts, idx) => {
          ctx.fillStyle = idx % 2 === 0 ? '#a855f7' : '#22d3ee';
          ctx.beginPath();
          pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });
      }
      ctx.restore();
    }
  }

  public renderWastelandStructures(structures: WastelandStructure[], camera: Camera, time: number) {
    const ctx = this.ctx;
    for (const s of structures) {
      const sx = s.x - camera.x;
      const sy = s.y - camera.y;
      if (sx < -160 || sx > this.canvas.width + 160) continue;

      ctx.save();
      ctx.translate(Math.round(sx), Math.round(sy));
      ctx.scale(s.scale, s.scale);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.6;

      if (s.variant === 'relay_tower') {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.moveTo(-22, 0); ctx.lineTo(-10, -142); ctx.lineTo(10, -142); ctx.lineTo(22, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(-4, -124, 8, 92);
        const blink = Math.sin(time * 3 + s.phase) > 0;
        ctx.fillStyle = blink ? '#f43f5e' : '#22d3ee';
        ctx.beginPath();
        ctx.arc(0, -152, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (s.variant === 'biodome') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-68, -20, 136, 20);
        ctx.strokeRect(-68, -20, 136, 20);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.24)';
        ctx.beginPath();
        ctx.arc(0, -20, 62, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Curved geodesic ribs
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, -20, 26, 62, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
        // Glowing interior beacon
        ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
        ctx.fillRect(-16, -42, 32, 22);
      } else if (s.variant === 'alien_arch') {
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.moveTo(-58, 0);
        ctx.lineTo(-42, -120);
        ctx.lineTo(0, -148);
        ctx.lineTo(42, -120);
        ctx.lineTo(58, 0);
        ctx.lineTo(36, 0);
        ctx.lineTo(24, -104);
        ctx.lineTo(0, -122);
        ctx.lineTo(-24, -104);
        ctx.lineTo(-36, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Floating energy core inside arch
        const bob = Math.sin(time * 3 + s.phase) * 5;
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.moveTo(0, -76 + bob); ctx.lineTo(12, -62 + bob); ctx.lineTo(0, -48 + bob); ctx.lineTo(-12, -62 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (s.variant === 'sat_dish') {
        ctx.fillStyle = '#475569';
        ctx.fillRect(-8, -56, 16, 56);
        ctx.strokeRect(-8, -56, 16, 56);
        ctx.save();
        ctx.translate(0, -56);
        ctx.rotate(-0.45 + Math.sin(time * 0.7 + s.phase) * 0.08);
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(0, 0, 32, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#09090b';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -28); ctx.stroke();
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath(); ctx.arc(0, -30, 5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        // conduit_pylon
        ctx.fillStyle = '#334155';
        ctx.fillRect(-10, -72, 20, 72);
        ctx.strokeRect(-10, -72, 20, 72);
        ctx.fillStyle = Math.sin(time * 4 + s.phase) > 0 ? '#22d3ee' : '#c084fc';
        ctx.fillRect(-6, -64, 12, 10);
        ctx.fillRect(-6, -42, 12, 10);
      }
      ctx.restore();
    }
  }

  public renderWastelandExitBeacon(exitPoint: { x: number; y: number }, camera: Camera, time: number) {
    const ctx = this.ctx;
    const sx = exitPoint.x - camera.x;
    const sy = exitPoint.y - camera.y;
    if (sx < -100 || sx > this.canvas.width + 100) return;

    const pulse = 0.65 + 0.35 * Math.sin(time * 4);
    ctx.save();
    ctx.fillStyle = `rgba(34, 211, 238, ${(pulse * 0.22).toFixed(2)})`;
    ctx.fillRect(sx - 20, sy - 220, 40, 220);
    ctx.fillStyle = `rgba(216, 180, 254, ${(pulse * 0.32).toFixed(2)})`;
    ctx.fillRect(sx - 8, sy - 220, 16, 220);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(sx - 30, sy - 12, 60, 12);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(sx - 30, sy - 12, 60, 12);
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText('BEACON EXIT', sx, sy - 26);
    ctx.restore();
  }

  // ═══════════════════════════════════════════════════════════════════
  // WORLD 10: ZLORPS, TOXIC SLIME BALLS, FUME GEYSERS & SPACE SAMPLES
  // ═══════════════════════════════════════════════════════════════════

  public drawZlorpSprite(
    ctx: CanvasRenderingContext2D,
    color: ZlorpColor,
    isSpitter: boolean,
    mouthOpen: number,
    animTime: number,
    scale: number = 1,
    flipped: boolean = false
  ) {
    ctx.save();
    ctx.scale(flipped ? -scale : scale, scale);

    const bodyDark = color === 'blue' ? '#0369a1' : '#15803d';
    const bodyMid = color === 'blue' ? '#0ea5e9' : '#22c55e';
    const bodyLight = color === 'blue' ? '#7dd3fc' : '#86efac';
    const belly = color === 'blue' ? '#bae6fd' : '#bbf7d0';
    const tentacleCol = color === 'blue' ? '#0284c7' : '#16a34a';
    const toxicGlow = isSpitter ? '#bef264' : '#f43f5e';

    const squishX = 1 + Math.sin(animTime * 4.8) * 0.06;
    const squishY = 1 - Math.sin(animTime * 4.8) * 0.06;

    // 1. Animated wiggling tentacles underneath & curling at the sides
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const tx = -14 + i * 7;
      const sway = Math.sin(animTime * 6.5 + i * 1.35) * 4.5;
      const len = 10 + (i % 2) * 3;
      ctx.fillStyle = tentacleCol;
      ctx.beginPath();
      ctx.moveTo(tx - 3, 6);
      ctx.quadraticCurveTo(tx + sway * 0.6, 6 + len * 0.5, tx + sway, 6 + len);
      ctx.quadraticCurveTo(tx + sway * 0.6 + 3.5, 6 + len * 0.45, tx + 3, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 2. Main blobby dome body
    ctx.save();
    ctx.scale(squishX, squishY);

    // Evolved Spitter dorsal glowing toxic sacs & crest spikes
    if (isSpitter) {
      const sacPulse = 0.88 + Math.sin(animTime * 6) * 0.14;
      for (const sx of [-9, 0, 9]) {
        ctx.fillStyle = sx === 0 ? '#a3e635' : '#84cc16';
        ctx.beginPath();
        ctx.arc(sx, -15 + Math.abs(sx) * 0.25, (sx === 0 ? 5.8 : 4.4) * sacPulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(sx - 1.4, -16.5 + Math.abs(sx) * 0.25, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.fillStyle = bodyDark;
    ctx.beginPath();
    ctx.moveTo(-18, 6);
    ctx.quadraticCurveTo(-20, -14, 0, -16);
    ctx.quadraticCurveTo(20, -14, 18, 6);
    ctx.quadraticCurveTo(0, 12, -18, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner midtone & glossy alien spots
    ctx.fillStyle = bodyMid;
    ctx.beginPath();
    ctx.ellipse(-2, -3, 14, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = belly;
    ctx.beginPath();
    ctx.ellipse(2, 5, 10, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = bodyLight;
    ctx.beginPath();
    ctx.ellipse(-9, -8, 4.2, 2.4, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isSpitter ? '#d9f99d' : bodyLight;
    ctx.beginPath();
    ctx.arc(9, -7, 2.6, 0, Math.PI * 2);
    ctx.arc(-12, 0, 2.1, 0, Math.PI * 2);
    ctx.fill();

    // 3. Expressive alien eyes
    const eyeY = -6;
    for (const ex of [-2, 8]) {
      ctx.fillStyle = isSpitter ? '#fef08a' : '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 4.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(ex + 1.4, eyeY, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ex + 0.2, eyeY - 2.2, 1.4, 1.4);
    }

    // 4. Reactive mouth — closed smirk normally, wide open fang maw when close or spitting!
    const mo = Math.max(0, Math.min(1, mouthOpen));
    if (mo < 0.14) {
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 2.5);
      ctx.quadraticCurveTo(6, 4.5, 11, 2);
      ctx.stroke();
    } else {
      const mH = 2.5 + mo * 8.5;
      const mW = 6 + mo * 4.5;
      ctx.fillStyle = '#1e1b2e';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(6, 3.2, mW, mH, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Glowing tongue / toxic drool inside open mouth
      ctx.fillStyle = toxicGlow;
      ctx.beginPath();
      ctx.ellipse(6, 3.2 + mH * 0.45, mW * 0.58, mH * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      // Tiny sharp alien fangs
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(2, 3.2 - mH * 0.85); ctx.lineTo(4, 3.2 - mH * 0.3); ctx.lineTo(6, 3.2 - mH * 0.85);
      ctx.moveTo(6.5, 3.2 - mH * 0.85); ctx.lineTo(8.5, 3.2 - mH * 0.3); ctx.lineTo(10.5, 3.2 - mH * 0.85);
      ctx.fill();
      // Dripping lime waste droplet on evolved spitters
      if (isSpitter && mo > 0.5) {
        ctx.fillStyle = '#a3e635';
        ctx.beginPath();
        ctx.arc(8, 3.2 + mH + (animTime * 16) % 5, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
    ctx.restore();
  }

  public renderZlorps(zlorps: ZlorpEnemy[], camera: Camera, time: number) {
    const ctx = this.ctx;
    for (const z of zlorps) {
      if (z.state === 'defeated') continue;
      const sx = z.x + z.width / 2 - camera.x;
      const sy = z.y + z.height / 2 + 4 - camera.y;
      if (sx < -80 || sx > this.canvas.width + 80) continue;

      ctx.save();
      if (z.hurtTimer > 0 && Math.floor(z.hurtTimer * 20) % 2 === 0) {
        ctx.globalAlpha = 0.6;
      }
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(sx, z.y + z.height - camera.y + 1, z.width * 0.45, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(Math.round(sx), Math.round(sy));
      this.drawZlorpSprite(
        ctx,
        z.color,
        z.isSpitter,
        z.mouthOpen,
        time + z.animTimer,
        z.isSpitter ? 1.15 : 1.0,
        z.facing === 'left'
      );
      ctx.restore();

      // Tiny HP pips when damaged
      if (z.health < z.maxHealth) {
        const bw = 34;
        const bx = sx - bw / 2;
        const by = z.y - camera.y - 14;
        ctx.fillStyle = 'rgba(9, 9, 11, 0.8)';
        ctx.fillRect(bx, by, bw, 5);
        ctx.fillStyle = z.isSpitter ? '#a3e635' : z.color === 'blue' ? '#38bdf8' : '#4ade80';
        ctx.fillRect(bx + 1, by + 1, Math.round((bw - 2) * Math.max(0, z.health / z.maxHealth)), 3);
      }
    }
  }

  public renderZlorpSlimeBalls(zlorps: ZlorpEnemy[], camera: Camera, time: number) {
    const ctx = this.ctx;
    for (const z of zlorps) {
      for (const b of z.slimeBalls) {
        const sx = b.x - camera.x;
        const sy = b.y - camera.y;
        if (sx < -30 || sx > this.canvas.width + 30) continue;
        ctx.save();
        ctx.translate(sx, sy);
        const pulse = 1 + Math.sin(time * 18 + b.x) * 0.14;
        ctx.fillStyle = 'rgba(163, 230, 53, 0.28)';
        ctx.beginPath();
        ctx.arc(0, 0, b.radius * 1.75 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#84cc16';
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(-2.5, -2.5, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  public drawGeyserSprite(
    ctx: CanvasRenderingContext2D,
    state: GeyserHazard['state'],
    styleVariant: number,
    height: number,
    plumeHeight: number,
    animTime: number,
    scale: number = 1,
    fumeParticles?: GeyserFumeParticle[]
  ) {
    ctx.save();
    ctx.scale(scale, scale);

    const rockDark = styleVariant === 1 ? '#1e293b' : styleVariant === 2 ? '#2e1065' : '#27272a';
    const rockMid = styleVariant === 1 ? '#334155' : styleVariant === 2 ? '#4c1d95' : '#3f3f46';

    // Erupting tall toxic fume column!
    if (state === 'erupting') {
      const wobble = Math.sin(animTime * 22) * 3;
      const gGrad = ctx.createLinearGradient(0, -height, 0, -height - plumeHeight);
      gGrad.addColorStop(0, 'rgba(190, 242, 100, 0.92)');
      gGrad.addColorStop(0.55, 'rgba(132, 204, 22, 0.68)');
      gGrad.addColorStop(1, 'rgba(163, 230, 53, 0)');
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.moveTo(-14, -height + 2);
      ctx.quadraticCurveTo(-24 + wobble, -height - plumeHeight * 0.5, -34 - wobble, -height - plumeHeight);
      ctx.lineTo(34 + wobble, -height - plumeHeight);
      ctx.quadraticCurveTo(24 - wobble, -height - plumeHeight * 0.5, 14, -height + 2);
      ctx.closePath();
      ctx.fill();

      // Inner bright acid core
      ctx.fillStyle = 'rgba(254, 240, 138, 0.55)';
      ctx.fillRect(-6 + wobble * 0.3, -height - plumeHeight * 0.72, 12, plumeHeight * 0.72);
    }

    // Volcanic alien crater cone
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.6;
    ctx.fillStyle = rockDark;
    ctx.beginPath();
    ctx.moveTo(-28, 0);
    ctx.lineTo(-14, -height);
    ctx.lineTo(14, -height);
    ctx.lineTo(28, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = rockMid;
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.lineTo(-12, -height);
    ctx.lineTo(2, -height);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();

    // Glowing toxic fissures running down the cone
    ctx.strokeStyle = state === 'erupting' ? '#fef08a' : state === 'bubbling' ? '#bef264' : '#65a30d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-5, -height + 4); ctx.lineTo(-9, -height * 0.5); ctx.lineTo(-4, -5);
    ctx.moveTo(6, -height + 5); ctx.lineTo(11, -height * 0.45);
    ctx.stroke();

    // Glowing toxic crater pool rim
    ctx.fillStyle = state === 'erupting' ? '#fef08a' : state === 'bubbling' ? '#a3e635' : '#4d7c0f';
    ctx.beginPath();
    ctx.ellipse(0, -height + 1, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Bubbling warning dome before eruption
    if (state === 'bubbling') {
      const bR = 4 + Math.abs(Math.sin(animTime * 11)) * 5;
      ctx.fillStyle = '#bef264';
      ctx.beginPath();
      ctx.arc(-4, -height - 2, bR * 0.7, 0, Math.PI * 2);
      ctx.arc(5, -height - 3, bR * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Draw world-space fume puffs if supplied
    if (fumeParticles && fumeParticles.length > 0) {
      for (const fp of fumeParticles) {
        const a = Math.max(0, Math.min(1, fp.life / fp.maxLife));
        ctx.fillStyle = a > 0.5
          ? `rgba(190, 242, 100, ${(a * 0.65).toFixed(2)})`
          : `rgba(101, 163, 13, ${(a * 0.55).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(fp.x, fp.y, fp.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  public renderGeysers(geysers: GeyserHazard[], camera: Camera, time: number) {
    const ctx = this.ctx;
    for (const g of geysers) {
      const sx = g.x - camera.x;
      const sy = g.y - camera.y;
      if (sx < -120 || sx > this.canvas.width + 120) continue;

      ctx.save();
      ctx.translate(Math.round(sx), Math.round(sy));
      const shake = g.state === 'bubbling' ? Math.sin(time * 38) * 1.5 : 0;
      ctx.translate(shake, 0);
      this.drawGeyserSprite(ctx, g.state, g.styleVariant ?? 0, g.height, g.plumeHeight, time, 1, undefined);
      ctx.restore();

      // Render world-space fume particles relative to camera
      for (const fp of g.fumeParticles) {
        const a = Math.max(0, Math.min(1, fp.life / fp.maxLife));
        ctx.fillStyle = a > 0.5
          ? `rgba(190, 242, 100, ${(a * 0.68).toFixed(2)})`
          : `rgba(101, 163, 13, ${(a * 0.55).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(fp.x - camera.x, fp.y - camera.y, fp.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  public drawSampleIconSprite(
    ctx: CanvasRenderingContext2D,
    shape: SampleShape,
    color: string,
    accent: string,
    time: number,
    scale: number = 1
  ) {
    ctx.save();
    ctx.scale(scale, scale);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2;

    if (shape === 'crystal') {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -13); ctx.lineTo(8, -2); ctx.lineTo(5, 11); ctx.lineTo(-5, 11); ctx.lineTo(-8, -2);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0, -11); ctx.lineTo(3, -1); ctx.lineTo(0, 8); ctx.lineTo(-4, -1);
      ctx.closePath(); ctx.fill();
    } else if (shape === 'orb') {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(-3, -3, 3.8, 0, Math.PI * 2); ctx.fill();
    } else if (shape === 'shard') {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-2, -13); ctx.lineTo(9, 2); ctx.lineTo(2, 12); ctx.lineTo(-9, 6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-1, -9); ctx.lineTo(5, 1); ctx.lineTo(-1, 6);
      ctx.closePath(); ctx.fill();
    } else if (shape === 'spore') {
      ctx.fillStyle = accent;
      ctx.fillRect(-3, 2, 6, 9);
      ctx.strokeRect(-3, 2, 6, 9);
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(0, 2, 11, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-4, -3, 2, 0, Math.PI * 2); ctx.arc(4, -4, 1.7, 0, Math.PI * 2); ctx.fill();
    } else if (shape === 'core') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, 13, 5, time * 1.4, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#09090b';
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(-2, -2, 2.8, 0, Math.PI * 2); ctx.fill();
    } else if (shape === 'geode') {
      ctx.fillStyle = '#475569';
      ctx.beginPath(); ctx.arc(0, 1, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(0, 1, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.moveTo(-4, 5); ctx.lineTo(-1, -4); ctx.lineTo(2, 5); ctx.moveTo(1, 4); ctx.lineTo(4, -2); ctx.lineTo(6, 4); ctx.fill();
    } else if (shape === 'vial') {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-4, -12, 8, 5); ctx.strokeRect(-4, -12, 8, 5);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-7, -7, 14, 18); ctx.strokeRect(-7, -7, 14, 18);
      ctx.fillStyle = color;
      ctx.fillRect(-5, -1, 10, 10);
      ctx.fillStyle = accent;
      ctx.fillRect(-4, 0, 3, 6);
    } else if (shape === 'fossil') {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.ellipse(0, 1, 11, 8, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 1, 5.5, 0, Math.PI * 1.6); ctx.stroke();
    } else if (shape === 'prisma') {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(12, 9); ctx.lineTo(-12, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 6); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
    } else {
      // relic
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(10, 0); ctx.lineTo(0, 13); ctx.lineTo(-10, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();
  }

  public renderSampleNodes(
    nodes: SpaceSampleNode[],
    camera: Camera,
    player: PlayerState,
    time: number
  ) {
    const ctx = this.ctx;
    const pCx = player.x + player.width / 2;
    const pCy = player.y + player.height / 2;

    for (const node of nodes) {
      if (!node.present || node.collected) continue;
      const sample = getSampleById(node.sampleId);
      if (!sample) continue;
      const sx = node.x - camera.x;
      const bob = Math.sin(time * 3.4 + node.bobOffset) * 4;
      const sy = node.y - camera.y + bob;
      if (sx < -60 || sx > this.canvas.width + 60) continue;

      const glowHex = RARITY_META[sample.rarity].glowHex;
      const nearPlayer = Math.hypot(pCx - node.x, pCy - node.y) < 92;

      ctx.save();
      ctx.translate(Math.round(sx), Math.round(sy));

      // Shimmering rarity aura ring
      const pulse = 0.4 + 0.35 * Math.sin(time * 5 + node.bobOffset);
      ctx.strokeStyle = glowHex;
      ctx.globalAlpha = pulse;
      ctx.lineWidth = nearPlayer ? 2.5 : 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 19 + Math.sin(time * 4 + node.bobOffset) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      this.drawSampleIconSprite(ctx, sample.shape, sample.color, sample.accent, time + node.bobOffset, 1.0);

      if (nearPlayer) {
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
        ctx.fillRect(-52, -33, 104, 14);
        ctx.fillStyle = glowHex;
        ctx.fillText('[F / X] SAMPLE', 0, -23);
      }

      ctx.restore();
    }
  }

  // --- Stage 60: Realm of The Reptilian Boss Arena ---
  public renderReptilianBossRealm(boss: ReptilianBoss, camera: Camera, time: number) {
    const ctx = this.ctx;
    const leftX = boss.arenaLeft - camera.x;
    const rightX = boss.arenaRight - camera.x;
    const floorY = boss.arenaFloorY - camera.y;
    const realmW = rightX - leftX;

    ctx.save();

    // Subtle alien green-blue realm sky veil
    if (rightX > 0 && leftX < this.canvas.width) {
      const grad = ctx.createLinearGradient(leftX, floorY - 340, leftX, floorY);
      grad.addColorStop(0, 'rgba(6, 78, 59, 0.0)');
      grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.28)');
      grad.addColorStop(1, 'rgba(14, 116, 144, 0.36)');
      ctx.fillStyle = grad;
      ctx.fillRect(Math.max(0, leftX), floorY - 340, Math.min(this.canvas.width, realmW + 80), 340);
    }

    // Glowing obsidian-prism floor trim across the realm
    ctx.fillStyle = 'rgba(16, 185, 129, 0.55)';
    ctx.fillRect(leftX, floorY - 3, realmW, 4);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.5)';
    for (let gx = 20; gx < realmW - 20; gx += 64) {
      const pulse = 0.35 + 0.35 * Math.sin(time * 3 + gx * 0.04);
      ctx.globalAlpha = pulse;
      ctx.fillRect(leftX + gx, floorY - 1, 28, 3);
    }
    ctx.globalAlpha = 1;

    // Towering alien monolith pillars flanking the realm
    const pillarPositions = [leftX + 34, rightX - 58, (leftX + rightX) / 2 - 12];
    pillarPositions.forEach((px, idx) => {
      if (px < -80 || px > this.canvas.width + 80) return;
      const ph = idx === 2 ? 155 : 210;
      const pw = idx === 2 ? 24 : 32;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(px, floorY - ph, pw, ph);
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, floorY - ph, pw, ph);
      // Glowing blue energy runes down the pillar
      const runeGlow = 0.45 + 0.45 * Math.sin(time * 4 + idx * 1.3);
      ctx.fillStyle = `rgba(56, 189, 248, ${runeGlow.toFixed(2)})`;
      for (let ry = floorY - ph + 18; ry < floorY - 16; ry += 24) {
        ctx.fillRect(px + pw / 2 - 3, ry, 6, 10);
      }
      // Crown crystal on pillar top
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.moveTo(px + pw / 2, floorY - ph - 18);
      ctx.lineTo(px + pw / 2 + 10, floorY - ph);
      ctx.lineTo(px + pw / 2 - 10, floorY - ph);
      ctx.closePath();
      ctx.fill();
    });

    // Entrance gateway barrier (seals with glowing teal/green energy while boss is active!)
    if (leftX > -30 && leftX < this.canvas.width + 30) {
      if (boss.activated && boss.state !== 'defeated') {
        const flicker = 0.55 + 0.3 * Math.sin(time * 12);
        ctx.fillStyle = `rgba(16, 185, 129, ${(flicker * 0.45).toFixed(2)})`;
        ctx.fillRect(leftX - 4, floorY - 260, 10, 260);
        ctx.fillStyle = `rgba(56, 189, 248, ${flicker.toFixed(2)})`;
        ctx.fillRect(leftX, floorY - 260, 3, 260);
      } else if (!boss.activated) {
        // Welcoming realm sign above entrance
        const bob = Math.sin(time * 3.5) * 3;
        ctx.font = 'bold 10px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
        ctx.fillRect(leftX - 88, floorY - 238 + bob, 176, 20);
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2;
        ctx.strokeRect(leftX - 88, floorY - 238 + bob, 176, 20);
        ctx.fillStyle = '#38bdf8';
        ctx.fillText('BOSS REALM →', leftX, floorY - 224 + bob);
      }
    }

    // Doom shockwave ring expanding across realm when summon timer fails
    if (boss.doomShockwaveTimer > 0) {
      const prog = 1 - boss.doomShockwaveTimer / 0.95;
      const alpha = Math.max(0, 1 - prog);
      const r = 40 + prog * 560;
      const bx = boss.x + boss.width / 2 - camera.x;
      const by = boss.y + boss.height / 2 - camera.y;
      ctx.strokeStyle = `rgba(52, 211, 153, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 10 * alpha + 2;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(56, 189, 248, ${(alpha * 0.85).toFixed(2)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.86, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  public static drawReptilianSprite(
    ctx: CanvasRenderingContext2D,
    opts: {
      time: number;
      jawOpen?: number;
      clawSwing?: number;
      isHurt?: boolean;
      isCharging?: boolean;
      isStunned?: boolean;
      facing?: 'left' | 'right';
      scale?: number;
    }
  ) {
    const t = opts.time;
    const jaw = opts.jawOpen ?? 0.15;
    const swing = opts.clawSwing ?? 0;
    const facing = opts.facing ?? 'left';
    const scale = opts.scale ?? 1;
    const breathe = Math.sin(t * 3.8) * 2.5;
    const tailWag = Math.sin(t * 4.5) * 6;

    ctx.save();
    ctx.scale(facing === 'left' ? -scale : scale, scale);

    // Subtle hurt white-cyan flash tint
    const scaleGreen = opts.isHurt ? '#a7f3d0' : '#10b981';
    const darkGreen = opts.isHurt ? '#6ee7b7' : '#047857';
    const scaleBlue = opts.isHurt ? '#bae6fd' : '#2563eb';
    const lightBlue = opts.isHurt ? '#e0f2fe' : '#38bdf8';
    const bellyBlue = '#0ea5e9';
    const clawColor = '#e2e8f0';
    const outline = '#022c22';

    // 1. Long muscular green-and-blue striped tail sweeping behind
    ctx.fillStyle = darkGreen;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-16, -24);
    ctx.quadraticCurveTo(-48, -18 + tailWag * 0.5, -72, -32 + tailWag);
    ctx.quadraticCurveTo(-52, -4 + tailWag * 0.3, -12, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Blue tail stripes & dorsal fins
    ctx.fillStyle = scaleBlue;
    [-30, -44, -56].forEach((tx, idx) => {
      ctx.fillRect(tx, -24 + tailWag * (0.2 + idx * 0.18), 6, 12 - idx * 2);
      ctx.fillStyle = lightBlue;
      ctx.beginPath();
      ctx.moveTo(tx + 3, -34 + tailWag * (0.25 + idx * 0.2));
      ctx.lineTo(tx + 8, -22 + tailWag * (0.2 + idx * 0.18));
      ctx.lineTo(tx - 2, -22 + tailWag * (0.2 + idx * 0.18));
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = scaleBlue;
    });

    // 2. Back leg (standing upright on two legs!)
    const stride = Math.sin(t * 5.2) * (opts.isStunned ? 0 : 3);
    ctx.fillStyle = darkGreen;
    ctx.beginPath();
    ctx.roundRect(-22 - stride, -38, 18, 32, 6);
    ctx.fill();
    ctx.stroke();
    // Back foot claws
    ctx.fillStyle = clawColor;
    ctx.fillRect(-10 - stride, -8, 10, 6);
    ctx.strokeRect(-10 - stride, -8, 10, 6);

    // 3. Back arm & sharp curved claws
    ctx.save();
    ctx.translate(10, -68 + breathe);
    ctx.rotate(-0.35 + swing * 0.9);
    ctx.fillStyle = darkGreen;
    ctx.fillRect(-4, 0, 26, 11);
    ctx.strokeRect(-4, 0, 26, 11);
    // Razor claws
    ctx.fillStyle = lightBlue;
    for (let c = 0; c < 3; c++) {
      ctx.beginPath();
      ctx.moveTo(20, c * 4);
      ctx.lineTo(36, c * 5 - 3);
      ctx.lineTo(22, c * 4 + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 4. Giant muscular bipedal torso (emerald green scales + cobalt blue dorsal spines)
    ctx.fillStyle = scaleGreen;
    ctx.beginPath();
    ctx.roundRect(-24, -82 + breathe, 48, 56, 12);
    ctx.fill();
    ctx.stroke();

    // Blue armored belly plates
    ctx.fillStyle = bellyBlue;
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(0, -72 + breathe + i * 11, 20, 8);
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(0, -72 + breathe + i * 11, 20, 8);
    }
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.5;

    // Glowing blue dorsal spikes down the spine
    ctx.fillStyle = scaleBlue;
    for (let s = 0; s < 5; s++) {
      const sy = -78 + breathe + s * 11;
      ctx.beginPath();
      ctx.moveTo(-22, sy);
      ctx.lineTo(-37 - (s === 1 ? 4 : 0), sy + 5);
      ctx.lineTo(-22, sy + 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = lightBlue;
      ctx.fillRect(-30, sy + 3, 5, 3);
      ctx.fillStyle = scaleBlue;
    }

    // 5. Front leg standing strong on two feet
    ctx.fillStyle = scaleGreen;
    ctx.beginPath();
    ctx.roundRect(-4 + stride, -38, 22, 34, 7);
    ctx.fill();
    ctx.stroke();
    // Blue knee patch
    ctx.fillStyle = scaleBlue;
    ctx.fillRect(4 + stride, -26, 12, 8);
    // Sharp toe claws
    ctx.fillStyle = clawColor;
    for (let c = 0; c < 3; c++) {
      ctx.beginPath();
      ctx.moveTo(14 + stride, -8 + c * 2);
      ctx.lineTo(28 + stride, -3 + c * 2);
      ctx.lineTo(14 + stride, -2 + c * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 6. Reptilian Head & Articulated Fang Jaw
    ctx.save();
    ctx.translate(4, -92 + breathe);

    // Lower jaw (drops down when roaring or spitting venom!)
    ctx.save();
    ctx.translate(4, 8);
    ctx.rotate(jaw * 0.55);
    ctx.fillStyle = darkGreen;
    ctx.beginPath();
    ctx.roundRect(-10, -4, 38, 12, 4);
    ctx.fill();
    ctx.stroke();
    // Lower sharp fangs
    ctx.fillStyle = '#f8fafc';
    for (let f = 0; f < 3; f++) {
      ctx.beginPath();
      ctx.moveTo(6 + f * 8, -4);
      ctx.lineTo(9 + f * 8, -11);
      ctx.lineTo(12 + f * 8, -4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Glowing venom throat sac when jaw opens wide
    if (jaw > 0.35) {
      ctx.fillStyle = `rgba(192, 132, 252, ${Math.min(0.9, jaw).toFixed(2)})`;
      ctx.fillRect(8, 2, 16, 8);
    }

    // Upper skull
    ctx.fillStyle = scaleGreen;
    ctx.beginPath();
    ctx.roundRect(-22, -20, 56, 26, 9);
    ctx.fill();
    ctx.stroke();

    // Blue snout crest & swept horns
    ctx.fillStyle = scaleBlue;
    ctx.beginPath();
    ctx.moveTo(-18, -18);
    ctx.lineTo(-34, -34);
    ctx.lineTo(-8, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = lightBlue;
    ctx.fillRect(-10, -21, 32, 6);

    // Upper fangs
    ctx.fillStyle = '#f8fafc';
    for (let f = 0; f < 4; f++) {
      ctx.beginPath();
      ctx.moveTo(8 + f * 6.5, 6);
      ctx.lineTo(11 + f * 6.5, 13);
      ctx.lineTo(14 + f * 6.5, 6);
      ctx.closePath();
      ctx.fill();
    }

    // Fierce alien glowing eye
    ctx.fillStyle = opts.isStunned ? '#fde047' : '#020617';
    ctx.fillRect(4, -12, 13, 9);
    ctx.fillStyle = opts.isCharging ? '#c084fc' : '#facc15';
    ctx.fillRect(6, -10, 9, 5);
    ctx.fillStyle = '#020617';
    ctx.fillRect(10, -10, 3, 5);
    // Glowing brow ridge
    ctx.fillStyle = scaleBlue;
    ctx.fillRect(2, -15, 16, 4);

    ctx.restore();

    // 7. Front arm with huge glowing sharp claws (slashes dynamically!)
    ctx.save();
    ctx.translate(-2, -62 + breathe);
    ctx.rotate(0.18 + swing * 1.15);
    ctx.fillStyle = scaleGreen;
    ctx.beginPath();
    ctx.roundRect(-6, -5, 32, 13, 5);
    ctx.fill();
    ctx.stroke();
    // Blue forearm bracer scales
    ctx.fillStyle = scaleBlue;
    ctx.fillRect(8, -5, 14, 13);
    // Giant wicked razor-sharp claws
    ctx.fillStyle = clawColor;
    for (let c = 0; c < 3; c++) {
      ctx.beginPath();
      ctx.moveTo(24, -4 + c * 5);
      ctx.lineTo(44, -8 + c * 6);
      ctx.lineTo(26, c * 5 + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(31, -5 + c * 5, 5, 2);
      ctx.fillStyle = clawColor;
    }
    ctx.restore();

    // Charging electric shield aura while waiting for minions to be defeated!
    if (opts.isCharging) {
      const pulse = 0.45 + 0.35 * Math.sin(t * 14);
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, -56, 62, 72, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(192, 132, 252, ${(pulse * 0.85).toFixed(2)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -56, 70 + Math.sin(t * 10) * 4, 78, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Golden dizzy stars above head when stunned!
    if (opts.isStunned) {
      for (let i = 0; i < 3; i++) {
        const ang = t * 5 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(ang) * 28;
        const sy = -126 + Math.sin(ang) * 7;
        ctx.fillStyle = '#fde047';
        ctx.fillRect(sx - 4, sy - 4, 8, 8);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }
    }

    ctx.restore();
  }

  public renderReptilianBoss(boss: ReptilianBoss, camera: Camera, time: number) {
    const ctx = this.ctx;
    const cx = boss.x + boss.width / 2 - camera.x;
    const footY = boss.y + boss.height - camera.y;

    // Draw venom globs even if boss falls
    for (const g of boss.venomGlobs) {
      const gx = g.x - camera.x;
      const gy = g.y - camera.y;
      ctx.save();
      ctx.fillStyle = 'rgba(168, 85, 247, 0.35)';
      ctx.beginPath();
      ctx.arc(gx, gy, g.radius + 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(gx, gy, g.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#a7f3d0';
      ctx.fillRect(gx - 3, gy - 4, 4, 4);
      ctx.restore();
    }

    // Draw sweeping claw slash arcs
    for (const arc of boss.slashArcs) {
      const ax = arc.x - camera.x;
      const ay = arc.y - camera.y;
      const alpha = Math.max(0, arc.life / arc.maxLife);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.scale(arc.facing === 'left' ? -1 : 1, 1);
      ctx.strokeStyle = `rgba(52, 211, 153, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 8 * alpha;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(-10, i * 16, 42, -0.7, 0.7);
        ctx.stroke();
      }
      ctx.strokeStyle = `rgba(56, 189, 248, ${(alpha * 0.9).toFixed(2)})`;
      ctx.lineWidth = 3 * alpha;
      ctx.beginPath();
      ctx.arc(-6, 0, 44, -0.75, 0.75);
      ctx.stroke();
      ctx.restore();
    }

    if (boss.state === 'defeated') {
      if (boss.defeatTimer < 1.2) {
        const fade = Math.max(0, 1 - boss.defeatTimer / 1.2);
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(cx, footY);
        GameRenderer.drawReptilianSprite(ctx, {
          time,
          jawOpen: 1,
          isHurt: Math.floor(time * 24) % 2 === 0,
          facing: boss.facing,
          scale: 1 + boss.defeatTimer * 0.12,
        });
        ctx.restore();
      }
      return;
    }

    // Ground shadow
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx, footY + 2, 46, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(cx, footY);
    GameRenderer.drawReptilianSprite(ctx, {
      time,
      jawOpen: boss.jawOpen,
      clawSwing: boss.clawSwing,
      isHurt: boss.hurtTimer > 0,
      isCharging: boss.state === 'waiting_summons' || boss.state === 'prepare_summon',
      isStunned: boss.state === 'stunned',
      facing: boss.facing,
      scale: 1,
    });
    ctx.restore();
  }

  public static drawSpaceLizardSprite(
    ctx: CanvasRenderingContext2D,
    opts: {
      time: number;
      jawOpen?: number;
      isHurt?: boolean;
      facing?: 'left' | 'right';
      scale?: number;
    }
  ) {
    const t = opts.time;
    const jaw = opts.jawOpen ?? 0.2;
    const facing = opts.facing ?? 'left';
    const scale = opts.scale ?? 1;
    const hop = Math.abs(Math.sin(t * 10)) * 3;
    const tailWag = Math.sin(t * 12) * 3;

    ctx.save();
    ctx.scale(facing === 'left' ? -scale : scale, scale);

    const gBody = opts.isHurt ? '#a7f3d0' : '#10b981';
    const bTrim = opts.isHurt ? '#e0f2fe' : '#2563eb';
    const outline = '#022c22';

    // Tiny striped tail
    ctx.fillStyle = '#047857';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -12 - hop);
    ctx.lineTo(-22, -16 - hop + tailWag);
    ctx.lineTo(-8, -6 - hop);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Two tiny legs
    const legSwing = Math.sin(t * 14) * 3;
    ctx.fillStyle = '#047857';
    ctx.fillRect(-6 - legSwing, -10, 6, 10);
    ctx.fillStyle = gBody;
    ctx.fillRect(1 + legSwing, -10, 6, 10);
    ctx.strokeRect(1 + legSwing, -10, 6, 10);

    // Upright mini lizard body
    ctx.fillStyle = gBody;
    ctx.beginPath();
    ctx.roundRect(-8, -24 - hop, 16, 16, 5);
    ctx.fill();
    ctx.stroke();
    // Blue belly & spine ridge
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, -21 - hop, 6, 10);
    ctx.fillStyle = bTrim;
    ctx.fillRect(-11, -22 - hop, 4, 4);
    ctx.fillRect(-11, -16 - hop, 4, 4);

    // Tiny sharp claws
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(6, -18 - hop, 7, 3);

    // Head with snapping jaw
    ctx.fillStyle = gBody;
    ctx.beginPath();
    ctx.roundRect(-6, -33 - hop, 20, 12, 4);
    ctx.fill();
    ctx.stroke();
    // Blue crest
    ctx.fillStyle = bTrim;
    ctx.fillRect(-8, -36 - hop, 10, 4);
    // Open lower jaw + mini fangs
    ctx.fillStyle = '#047857';
    ctx.fillRect(2, -22 - hop + jaw * 5, 13, 4);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(6, -24 - hop, 2, 3);
    ctx.fillRect(10, -24 - hop, 2, 3);
    // Bright glowing eye
    ctx.fillStyle = '#facc15';
    ctx.fillRect(4, -30 - hop, 5, 4);
    ctx.fillStyle = '#020617';
    ctx.fillRect(6, -30 - hop, 2, 4);

    ctx.restore();
  }

  public renderSpaceLizards(lizards: SpaceLizardMinion[], camera: Camera, time: number) {
    const ctx = this.ctx;
    for (const liz of lizards) {
      if (liz.state === 'defeated') continue;
      const sx = liz.x + liz.width / 2 - camera.x;
      const sy = liz.y + liz.height - camera.y;
      if (sx < -60 || sx > this.canvas.width + 60) continue;

      ctx.save();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 1, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(sx, sy);
      GameRenderer.drawSpaceLizardSprite(ctx, {
        time: liz.animTimer,
        jawOpen: liz.jawOpen,
        isHurt: liz.hurtTimer > 0,
        facing: liz.facing,
        scale: 1,
      });
      ctx.restore();

      // Tiny HP pips when damaged
      if (liz.health < liz.maxHealth) {
        ctx.save();
        for (let i = 0; i < liz.maxHealth; i++) {
          ctx.fillStyle = i < liz.health ? '#34d399' : '#0f172a';
          ctx.fillRect(sx - 12 + i * 9, sy - 44, 7, 4);
          ctx.strokeStyle = '#020617';
          ctx.lineWidth = 1;
          ctx.strokeRect(sx - 12 + i * 9, sy - 44, 7, 4);
        }
        ctx.restore();
      }
    }
  }

  public renderReptilianBossBar(
    boss: ReptilianBoss,
    zlorps: ZlorpEnemy[] | undefined,
    lizards: SpaceLizardMinion[] | undefined,
    time: number
  ) {
    if (!boss.activated || boss.state === 'defeated') return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const barW = Math.min(620, w - 40);
    const barH = 22;
    const barX = (w - barW) / 2;
    const barY = 38;

    ctx.save();

    // Outer emerald-blue glow frame
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.fillRect(barX - 18, barY - 14, barW + 36, barH + 28);

    ctx.fillStyle = '#020617';
    ctx.fillRect(barX - 8, barY - 5, barW + 16, barH + 10);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3;
    ctx.strokeRect(barX - 8, barY - 5, barW + 16, barH + 10);
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX - 6, barY - 3, barW + 12, barH + 6);

    // Title
    ctx.textAlign = 'center';
    ctx.font = '700 12px "Silkscreen", monospace';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 3.5;
    const title = boss.phase === 2 ? 'THE REPTILIAN · ENRAGED' : 'THE REPTILIAN';
    ctx.strokeText(title, w / 2, barY - 11);
    ctx.fillStyle = boss.phase === 2 ? '#38bdf8' : '#34d399';
    ctx.fillText(title, w / 2, barY - 11);

    // HP Fill (40 Hearts)
    const ratio = Math.max(0, Math.min(1, boss.health / boss.maxHealth));
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(barX, barY, barW, barH);
    const fillGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
    fillGrad.addColorStop(0, '#059669');
    fillGrad.addColorStop(0.55, '#10b981');
    fillGrad.addColorStop(1, '#2563eb');
    ctx.fillStyle = fillGrad;
    ctx.fillRect(barX, barY, Math.round(barW * ratio), barH);

    // Crisp 10-segment ticks (each = 4 Hearts)
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 10; i++) {
      const tx = barX + (barW * i) / 10;
      ctx.beginPath();
      ctx.moveTo(tx, barY);
      ctx.lineTo(tx, barY + barH);
      ctx.stroke();
    }

    // Numeric HP & Beak rule
    ctx.font = '700 10px "Silkscreen", monospace';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 2.5;
    const hpText = `${Math.ceil(boss.health)} / ${boss.maxHealth} HP  •  BEAK ONLY (3 DMG)`;
    ctx.strokeText(hpText, w / 2, barY + barH - 7);
    ctx.fillText(hpText, w / 2, barY + barH - 7);

    // Urgent Minion Summon Countdown Bar!
    if (boss.state === 'waiting_summons') {
      const aliveZlorps = (zlorps || []).filter(z => z.fromBossSummon && z.state !== 'defeated').length;
      const aliveLizards = (lizards || []).filter(l => l.fromBossSummon && l.state !== 'defeated').length;
      const totalLeft = aliveZlorps + aliveLizards;
      const subW = Math.min(440, w - 60);
      const subX = (w - subW) / 2;
      const subY = barY + barH + 14;
      const timerRatio = Math.max(0, Math.min(1, boss.summonTimer / Math.max(0.1, boss.maxSummonTime)));
      const urgent = boss.summonTimer < 5 && Math.floor(time * 8) % 2 === 0;

      ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
      ctx.fillRect(subX - 4, subY - 3, subW + 8, 22);
      ctx.strokeStyle = urgent ? '#f43f5e' : '#c084fc';
      ctx.lineWidth = 2;
      ctx.strokeRect(subX - 4, subY - 3, subW + 8, 22);
      ctx.fillStyle = urgent ? '#e11d48' : '#7c3aed';
      ctx.fillRect(subX, subY, Math.round(subW * timerRatio), 16);

      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(
        `DEFEAT MINIONS (${totalLeft} LEFT) — ${boss.summonTimer.toFixed(1)}s`,
        w / 2,
        subY + 12
      );
    } else if (boss.state === 'stunned') {
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillStyle = '#fde047';
      ctx.fillText('★ STUNNED — PECK WITH BEAK NOW! (3 DMG) ★', w / 2, barY + barH + 22);
    }

    ctx.restore();
  }
}

export { GameRenderer as Renderer };
