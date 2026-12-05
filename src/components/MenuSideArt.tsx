import React, { useEffect, useRef, useState } from 'react';
import { GameRenderer } from '../game/renderer';
import {
  Camera,
  ChickenGender,
  CoastalSeagull,
  CockatriceBoss,
  SeaFishSpecies,
} from '../game/types';

const PC_MEDIA_QUERY = '(min-width: 1024px) and (hover: hover) and (pointer: fine)';

export function useIsDesktopPC(): boolean {
  const [isDesktopPC, setIsDesktopPC] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia(PC_MEDIA_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia(PC_MEDIA_QUERY);
    const handleChange = () => setIsDesktopPC(mq.matches);
    handleChange();

    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  return isDesktopPC;
}

interface MenuFullBackgroundProps {
  gender?: ChickenGender;
  skin?: string;
  /** True while the cinematic intro camera sweep is playing */
  isIntroActive?: boolean;
}

/**
 * Lightweight pixel-art storybook micro-effects (zZz sleep bubbles, water splashes,
 * tiny hearts, snow digging puffs, underwater bubbles, sparkles, fire embers, music notes).
 */
interface FxParticle {
  kind: 'zzz' | 'heart' | 'splash' | 'bubble' | 'snow' | 'sparkle' | 'ember' | 'note';
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  color: string;
  size: number;
}

function drawFxParticles(ctx: CanvasRenderingContext2D, particles: FxParticle[]) {
  for (const p of particles) {
    const t = p.age / p.life;
    const alpha = Math.max(0, Math.min(1, t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85));
    const px = Math.round(p.x);
    const py = Math.round(p.y);

    ctx.save();
    ctx.globalAlpha = alpha;

    if (p.kind === 'zzz') {
      // Crisp tiny pixel "Z" sleep letter drifting upward
      const s = p.size;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(px - 1, py - 1, s * 3 + 2, s * 3 + 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(px, py, s * 3, s);
      ctx.fillRect(px + s, py + s, s, s);
      ctx.fillRect(px, py + s * 2, s * 3, s);
    } else if (p.kind === 'heart') {
      // Tiny 5x5 pixel heart
      ctx.fillStyle = p.color;
      ctx.fillRect(px - 2, py - 1, 2, 2);
      ctx.fillRect(px + 1, py - 1, 2, 2);
      ctx.fillRect(px - 2, py, 5, 2);
      ctx.fillRect(px - 1, py + 2, 3, 1);
      ctx.fillRect(px, py + 3, 1, 1);
    } else if (p.kind === 'note') {
      // Tiny pixel musical chirp note
      ctx.fillStyle = p.color;
      ctx.fillRect(px, py + 2, 3, 2);
      ctx.fillRect(px + 2, py - 3, 1, 5);
      ctx.fillRect(px + 3, py - 3, 2, 2);
    } else if (p.kind === 'sparkle') {
      // 4-point pixel star glint
      ctx.fillStyle = p.color;
      ctx.fillRect(px - 2, py, 5, 1);
      ctx.fillRect(px, py - 2, 1, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px, py, 1, 1);
    } else if (p.kind === 'bubble') {
      // Hollow underwater pixel air bubble
      ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.fillRect(px - 1, py - 1, 3, 1);
      ctx.fillRect(px - 1, py + 1, 3, 1);
      ctx.fillRect(px - 1, py, 1, 1);
      ctx.fillRect(px + 1, py, 1, 1);
    } else {
      // Splash / snow / ember pixel droplet
      ctx.fillStyle = p.color;
      ctx.fillRect(px, py, p.size, p.size);
    }
    ctx.restore();
  }
}

/**
 * Super-detailed pixel-art faceted mountain peak with lit/shadow sides & crisp snow cap.
 */
function drawDetailedMountain(
  ctx: CanvasRenderingContext2D,
  peakX: number,
  baseY: number,
  halfWidth: number,
  height: number,
  litColor: string,
  shadowColor: string,
  snowLit?: string,
  snowShadow?: string
) {
  const px = Math.round(peakX);
  const by = Math.round(baseY);
  const hw = Math.round(halfWidth);
  const h = Math.round(height);

  ctx.fillStyle = shadowColor;
  ctx.beginPath();
  ctx.moveTo(px - hw, by);
  ctx.lineTo(px, by - h);
  ctx.lineTo(px + hw, by);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = litColor;
  ctx.beginPath();
  ctx.moveTo(px - hw, by);
  ctx.lineTo(px, by - h);
  ctx.lineTo(px + Math.round(hw * 0.14), by);
  ctx.closePath();
  ctx.fill();

  if (snowLit && snowShadow) {
    const capH = Math.round(h * 0.36);
    const capW = Math.round(hw * 0.36);
    ctx.fillStyle = snowShadow;
    ctx.beginPath();
    ctx.moveTo(px - capW, by - h + capH);
    ctx.lineTo(px, by - h);
    ctx.lineTo(px + capW, by - h + capH);
    ctx.lineTo(px + Math.round(capW * 0.45), by - h + Math.round(capH * 0.78));
    ctx.lineTo(px, by - h + Math.round(capH * 1.12));
    ctx.lineTo(px - Math.round(capW * 0.45), by - h + Math.round(capH * 0.78));
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = snowLit;
    ctx.beginPath();
    ctx.moveTo(px - capW, by - h + capH);
    ctx.lineTo(px, by - h);
    ctx.lineTo(px + Math.round(capW * 0.12), by - h + Math.round(capH * 1.05));
    ctx.lineTo(px - Math.round(capW * 0.45), by - h + Math.round(capH * 0.78));
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Detailed multi-tone pixel cumulus cloud with soft under-shading.
 */
function drawDetailedCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number = 1,
  tint: 'day' | 'golden' | 'dusk' = 'day'
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const s = scale;

  const topCol = tint === 'day' ? '#ffffff' : tint === 'golden' ? '#fef3c7' : '#fdba74';
  const midCol = tint === 'day' ? '#e2e8f0' : tint === 'golden' ? '#fde68a' : '#f97316';
  const shadeCol = tint === 'day' ? '#94a3b8' : tint === 'golden' ? '#f59e0b' : '#9a3412';

  ctx.fillStyle = shadeCol;
  ctx.fillRect(rx + Math.round(3 * s), ry + Math.round(6 * s), Math.round(42 * s), Math.round(3 * s));

  ctx.fillStyle = midCol;
  ctx.fillRect(rx, ry + Math.round(1 * s), Math.round(48 * s), Math.round(6 * s));
  ctx.fillRect(rx + Math.round(6 * s), ry - Math.round(5 * s), Math.round(28 * s), Math.round(7 * s));
  ctx.fillRect(rx + Math.round(14 * s), ry - Math.round(10 * s), Math.round(16 * s), Math.round(6 * s));
  ctx.fillRect(rx + Math.round(30 * s), ry - Math.round(3 * s), Math.round(12 * s), Math.round(5 * s));

  ctx.fillStyle = topCol;
  ctx.fillRect(rx + Math.round(2 * s), ry + Math.round(1 * s), Math.round(42 * s), Math.round(2 * s));
  ctx.fillRect(rx + Math.round(8 * s), ry - Math.round(5 * s), Math.round(22 * s), Math.round(3 * s));
  ctx.fillRect(rx + Math.round(16 * s), ry - Math.round(10 * s), Math.round(12 * s), Math.round(3 * s));
}

/**
 * Draws our exact in-game normal farm chicken with golden body armor, sword & shield,
 * and ZERO comb helmet so the vibrant natural serrated red comb stands proud and uncovered!
 */
function drawMenuHeroChicken(
  renderer: GameRenderer,
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  gender: ChickenGender,
  stage: 'baby' | 'adult',
  skin: string,
  animClock: number,
  scale: number,
  withArmor: boolean,
  withSwordAndShield: boolean,
  facing: 'left' | 'right' = 'right',
  opts?: {
    isMoving?: boolean;
    isJumping?: boolean;
    isAttacking?: boolean;
    isBlocking?: boolean;
    isBlinking?: boolean;
    walkAnimTimer?: number;
  }
) {
  const isMoving = Boolean(opts?.isMoving);
  const isJumping = Boolean(opts?.isJumping);
  const isAttacking = Boolean(opts?.isAttacking);
  const isBlocking = opts?.isBlocking ?? withSwordAndShield;

  renderer.renderCharacterModel(
    ctx,
    cx,
    cy,
    gender,
    stage,
    'none',
    withSwordAndShield ? 'iron' : 'none',
    {
      facing,
      scale,
      time: animClock,
      skin,
      // Explicitly NO comb helmet on our hero in the main menu background!
      combArmor: 'none',
      isBlocking,
      isAttacking,
      isMoving,
      isJumping,
      isBlinking: Boolean(opts?.isBlinking),
      walkAnimTimer: opts?.walkAnimTimer ?? animClock * 4.5,
    }
  );

  // Layer the game's real pixel golden body armor ONLY (skipCombHelmet = true!)
  if (withArmor && stage === 'adult') {
    const walkBounce = isMoving ? Math.sin((opts?.walkAnimTimer ?? animClock * 4.5) * 2) * 1.1 : 0;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(facing === 'left' ? -scale : scale, scale);
    renderer.drawPixelArmor(ctx, gender, 'adult', 'gold', walkBounce, 21, 22, skin, animClock, true);
    ctx.restore();
  }
}

function randRange(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function moveToward(x: number, y: number, tx: number, ty: number, speed: number, dt: number) {
  const dx = tx - x;
  const dy = ty - y;
  const dist = Math.hypot(dx, dy);
  if (dist <= speed * dt || dist < 0.6) {
    return { x: tx, y: ty, arrived: true, dx };
  }
  const step = speed * dt;
  return { x: x + (dx / dist) * step, y: y + (dy / dist) * step, arrived: false, dx };
}

/**
 * Clean, spacious, super-detailed living pixel-art panoramic ecosystem for the PC Main Menu.
 *
 * Every creature has its own autonomous multi-step natural storybook behaviors —
 * never randomly flipping left/right in place! Watch the baby chick walk home to
 * sleep in the coop with floating zZz bubbles, seagulls launch off the raft and
 * dive with a splash to carry a fish back in their beaks, the snowshoe hare dig up
 * hidden grass under the snow and eat it, the lamb stroll over to cuddle mom sheep,
 * the desert falcon soar around the Great Pyramids and perch back on its rock,
 * the sand cat sunbathe and stalk along the bluff, the crab tap the treasure chest,
 * and our armored hero chicken practice sword flourishes!
 */
export const MenuFullBackground: React.FC<MenuFullBackgroundProps> = ({
  gender = 'rooster',
  skin = 'classic',
  isIntroActive = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new GameRenderer(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let animId: number | null = null;
    const startTime = performance.now();
    let lastFrameTime = startTime;

    const fx: FxParticle[] = [];
    const spawnFx = (p: Omit<FxParticle, 'age'>) => {
      if (fx.length > 70) fx.shift();
      fx.push({ ...p, age: 0 });
    };

    // =========================================================================
    // LIVING STORYBOOK CREATURE CONTROLLERS (Rich multi-stage natural behaviors!)
    // =========================================================================

    // 1. BABY CHICK: trots to coop & sleeps with zZz, visits hero & hops with heart, pecks seeds, naps in sun!
    const chick = {
      xNorm: 0.205, // fraction of W (coop door is at ~0.068, hero stands around ~0.27)
      targetXNorm: 0.205,
      facing: 'right' as 'left' | 'right',
      state: 'idle' as 'idle' | 'walk_to_coop' | 'sleep_at_coop' | 'walk_to_meadow' | 'peck' | 'hop_happy' | 'nap_meadow',
      timer: 4.5,
      walkClock: 0,
      jumpY: 0,
      fxTimer: 0,
    };

    // 2. ARMORED HERO CHICKEN: proud guard stance, heroic sword flourish, triumphant jump, meadow patrol!
    const hero = {
      xNorm: 0.27,
      targetXNorm: 0.27,
      facing: 'right' as 'left' | 'right',
      state: 'guard' as 'guard' | 'patrol' | 'sword_flourish' | 'hero_hop' | 'rest_proud',
      timer: 6.2,
      walkClock: 0,
      jumpY: 0,
    };

    // 3. SNOWSHOE HARE: sits resting, digs snow hole with snow puffs, eats grass from hole, hops along snow ridge!
    const hare = {
      xNorm: 0.095,
      targetXNorm: 0.095,
      facingLeft: false,
      state: 'rest' as 'rest' | 'dig' | 'eat' | 'hop',
      timer: 5.0,
      fxTimer: 0,
    };

    // 4. PASTURE SHEEP & BABY LAMB (on the green hillside!): rest, graze grass, stroll hillside, cuddle with heart!
    const sheep = {
      xNorm: 0.215,
      targetXNorm: 0.215,
      facing: 'right' as 'left' | 'right',
      state: 'graze' as 'rest' | 'graze' | 'walk',
      timer: 6.5,
    };
    const lamb = {
      xNorm: 0.258,
      targetXNorm: 0.258,
      facing: 'left' as 'left' | 'right',
      state: 'rest' as 'rest' | 'graze' | 'walk_to_mom' | 'cuddle' | 'stroll',
      timer: 5.2,
      fxTimer: 0,
    };

    // 5. BUTTERFLY & HONEYBEE (on the green hillside flowers!): perch & sip nectar, arc gracefully flower-to-flower!
    const butterfly = {
      spotIndex: 0, // 0..3 hillside flower perches
      x: 0,
      y: 0,
      startX: 0,
      startY: 0,
      destX: 0,
      destY: 0,
      initialized: false,
      state: 'perch' as 'perch' | 'fly',
      progress: 0,
      duration: 2.4,
      timer: 4.8,
      facingLeft: false,
    };
    const bee = {
      spotIndex: 2,
      x: 0,
      y: 0,
      startX: 0,
      startY: 0,
      destX: 0,
      destY: 0,
      initialized: false,
      state: 'perch' as 'perch' | 'fly',
      progress: 0,
      duration: 2.0,
      timer: 6.8,
      facingLeft: true,
    };

    // 6. DESERT SAND CAT: sunbathes sleeping (zZz), stalks along sandstone bluff, eats desert treat, playfully pounces!
    const sandCat = {
      xNorm: 0.678,
      targetXNorm: 0.678,
      facingLeft: false,
      state: 'rest' as 'rest' | 'walk' | 'eat' | 'pounce',
      timer: 6.0,
      pounceY: 0,
      fxTimer: 0,
    };

    // 7. DESERT FALCON: perched upright on sandstone rock, launches for grand pyramid soar or desert ridge swoop, lands cleanly!
    const falcon = {
      x: 0,
      y: 0,
      homeX: 0,
      homeY: 0,
      initialized: false,
      facingLeft: true,
      state: 'perched' as 'perched' | 'soar_pyramids' | 'swoop_dunes',
      timer: 7.2,
      flightT: 0,
      flightDur: 5.4,
    };

    // 8. COASTAL SEAGULLS (FULL LIVE FISH-CATCHING ROUTINE!!):
    // rest on raft/chest -> take off -> fly over ocean -> dive into waves with SPLASH -> carry fish in beak -> land & eat!
    type GullState = 'resting' | 'takeoff' | 'search' | 'dive' | 'carry_home' | 'celebrate';
    interface MenuGull {
      home: 'raft' | 'chest';
      x: number;
      y: number;
      startX: number;
      startY: number;
      diveX: number;
      initialized: boolean;
      facingLeft: boolean;
      state: GullState;
      timer: number;
      phaseT: number;
      hasFish: boolean;
      fishSpecies: SeaFishSpecies;
      variant: number;
    }
    const gulls: MenuGull[] = [
      {
        home: 'raft',
        x: 0,
        y: 0,
        startX: 0,
        startY: 0,
        diveX: 0,
        initialized: false,
        facingLeft: false,
        state: 'resting',
        timer: 3.6, // First seagull goes fishing pretty soon so the player sees it right away!
        phaseT: 0,
        hasFish: false,
        fishSpecies: 'silver_mackerel',
        variant: 0,
      },
      {
        home: 'chest',
        x: 0,
        y: 0,
        startX: 0,
        startY: 0,
        diveX: 0,
        initialized: false,
        facingLeft: true,
        state: 'resting',
        timer: 9.8,
        phaseT: 0,
        hasFish: false,
        fishSpecies: 'clownfish',
        variant: 1,
      },
    ];

    // 9. COASTAL SHARK: calm underwater patrol -> occasional dramatic surface lunge splash -> calm glide!
    const shark = {
      xNorm: 0.865,
      targetXNorm: 0.865,
      yOffset: 0,
      facingLeft: true,
      state: 'cruise' as 'cruise' | 'lunge_up' | 'lunge_down' | 'pause',
      timer: 7.4,
      splashed: false,
    };

    // 10. TROPICAL FISH (Clownfish & Blue Tang): swim naturally through kelp & coral, release rising air bubbles!
    const fish = [
      { xNorm: 0.76, targetXNorm: 0.76, yOff: 0, targetYOff: 0, facingLeft: false, state: 'drift' as 'drift' | 'swim', timer: 3.4, bubbleTimer: 2.2, species: 'clownfish' as SeaFishSpecies },
      { xNorm: 0.88, targetXNorm: 0.88, yOff: 0, targetYOff: 0, facingLeft: true, state: 'drift' as 'drift' | 'swim', timer: 5.1, bubbleTimer: 3.5, species: 'blue_tang' as SeaFishSpecies },
    ];

    // 11. SCARLET ROCK CRAB: sits calmly -> scuttles over to tap the treasure chest (spawns gold sparkles!) -> scuttles back!
    const crab = {
      xOff: 0,
      targetXOff: 0,
      state: 'rest' as 'rest' | 'walk_to_chest' | 'tap_chest' | 'walk_home',
      timer: 6.4,
      fxTimer: 0,
    };

    // 12. ANCIENT COCKATRICE: majestic volcanic hover -> sweeping volcanic arc -> fiery jaw roar with ember puffs!
    const cockatrice = {
      xOff: 0,
      yOff: 0,
      state: 'soar' as 'soar' | 'circle' | 'roar',
      timer: 5.8,
      phaseT: 0,
      fxTimer: 0,
    };

    const syncCanvasSize = () => {
      const vw = Math.max(1024, window.innerWidth || 1440);
      const vh = Math.max(540, window.innerHeight || 900);
      const targetW = 960;
      const targetH = Math.max(460, Math.min(640, Math.round((targetW * vh) / vw)));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.imageSmoothingEnabled = false;
    };

    syncCanvasSize();
    window.addEventListener('resize', syncCanvasSize);

    const drawScene = (now: number) => {
      const dt = prefersReducedMotion ? 0 : Math.min(0.05, Math.max(0, (now - lastFrameTime) / 1000));
      lastFrameTime = now;
      const time = prefersReducedMotion ? 1.2 : (now - startTime) / 1000;

      const W = canvas.width;
      const H = canvas.height;
      const horizonY = Math.round(H * 0.54);
      const meadowGroundY = Math.round(H * 0.81);
      const waterSurfaceY = Math.round(H * 0.72);
      const seaFloorY = Math.round(H * 0.93);
      const snowLedgeY = Math.round(H * 0.56);
      const hillY = Math.round(meadowGroundY - 52);
      const bluffTopY = Math.round(H * 0.63);
      const raftX = Math.round(W * 0.775);
      const raftY = waterSurfaceY - 2;
      const rockX = Math.round(W * 0.945);
      const rockTopY = waterSurfaceY - 20;
      const chestX = rockX - 2;
      const chestY = rockTopY - 14;
      const falconPerchX = Math.round(W * 0.752);
      const falconPerchY = bluffTopY - 20;

      // Flower perch coordinates on the green hillside near the Snowshoe Hare
      const flowerSpots = [
        { x: Math.round(W * 0.175) + 4, y: hillY - 40 },
        { x: Math.round(W * 0.145), y: hillY - 22 },
        { x: Math.round(W * 0.285) - 3, y: hillY - 28 },
        { x: Math.round(W * 0.315), y: hillY - 10 },
      ];

      // Initialize pixel-coordinate actors cleanly on first frame
      if (!butterfly.initialized) {
        butterfly.x = flowerSpots[0].x;
        butterfly.y = flowerSpots[0].y;
        butterfly.initialized = true;
      }
      if (!bee.initialized) {
        bee.x = flowerSpots[2].x;
        bee.y = flowerSpots[2].y;
        bee.initialized = true;
      }
      if (!falcon.initialized) {
        falcon.homeX = falconPerchX;
        falcon.homeY = falconPerchY;
        falcon.x = falconPerchX;
        falcon.y = falconPerchY;
        falcon.initialized = true;
      }
      gulls.forEach((g) => {
        const hx = g.home === 'raft' ? raftX - 14 : chestX + 11;
        const hy = g.home === 'raft' ? raftY - 11 : chestY - 11;
        if (!g.initialized) {
          g.x = hx;
          g.y = hy;
          g.initialized = true;
        }
      });

      // =====================================================================
      // UPDATE ALL LIVING STORYBOOK CREATURES (Natural multi-stage animations!)
      // =====================================================================
      if (!prefersReducedMotion) {
        // Update micro-effect particles
        for (let i = fx.length - 1; i >= 0; i--) {
          const p = fx[i];
          p.age += dt;
          if (p.age >= p.life) {
            fx.splice(i, 1);
            continue;
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.kind === 'splash' || p.kind === 'snow') {
            p.vy += 120 * dt;
          }
        }

        // ── 1. BABY CHICK STORYBOOK BEHAVIORS ──
        chick.timer -= dt;
        chick.fxTimer -= dt;
        if (chick.state === 'idle') {
          chick.jumpY = 0;
          if (chick.timer <= 0) {
            const roll = Math.random();
            if (roll < 0.34) {
              // Walk all the way over to the cozy wooden Coop and go to sleep!
              chick.state = 'walk_to_coop';
              chick.targetXNorm = 0.088;
              chick.facing = chick.targetXNorm < chick.xNorm ? 'left' : 'right';
            } else if (roll < 0.62) {
              // Walk out into the sunny meadow to peck seeds
              chick.state = 'walk_to_meadow';
              chick.targetXNorm = randRange(0.145, 0.225);
              chick.facing = chick.targetXNorm < chick.xNorm ? 'left' : 'right';
            } else if (roll < 0.84) {
              // Walk close to our Hero Chicken and do happy little hops with a heart!
              chick.state = 'walk_to_meadow';
              chick.targetXNorm = Math.max(0.14, hero.xNorm - 0.048);
              chick.facing = chick.targetXNorm < chick.xNorm ? 'left' : 'right';
              chick.timer = -99; // flag to trigger hop_happy upon arrival
            } else {
              // Curl up right in the warm meadow grass for a quick sun nap!
              chick.state = 'nap_meadow';
              chick.timer = randRange(5.5, 8.5);
              chick.fxTimer = 0.4;
            }
          }
        } else if (chick.state === 'walk_to_coop') {
          chick.walkClock += dt * 5.2;
          const step = moveToward(chick.xNorm * W, 0, chick.targetXNorm * W, 0, 26, dt);
          chick.xNorm = step.x / W;
          if (step.arrived) {
            chick.state = 'sleep_at_coop';
            chick.facing = 'right'; // snug facing out of coop porch
            chick.timer = randRange(6.5, 10.5);
            chick.fxTimer = 0.35;
          }
        } else if (chick.state === 'sleep_at_coop' || chick.state === 'nap_meadow') {
          if (chick.fxTimer <= 0) {
            chick.fxTimer = 1.15;
            spawnFx({
              kind: 'zzz',
              x: chick.xNorm * W + 6,
              y: meadowGroundY - 24,
              vx: 5,
              vy: -13,
              life: 2.0,
              color: '#e0f2fe',
              size: 2,
            });
          }
          if (chick.timer <= 0) {
            // Wake up refreshed and trot happily back out into the meadow!
            chick.state = 'walk_to_meadow';
            chick.targetXNorm = randRange(0.175, 0.225);
            chick.facing = chick.targetXNorm < chick.xNorm ? 'left' : 'right';
            chick.timer = 0;
          }
        } else if (chick.state === 'walk_to_meadow') {
          chick.walkClock += dt * 5.2;
          const wantHappyHop = chick.timer < -50;
          const step = moveToward(chick.xNorm * W, 0, chick.targetXNorm * W, 0, 28, dt);
          chick.xNorm = step.x / W;
          if (step.arrived) {
            if (wantHappyHop) {
              chick.state = 'hop_happy';
              chick.facing = 'right';
              chick.timer = 2.2;
              spawnFx({
                kind: 'heart',
                x: chick.xNorm * W + 3,
                y: meadowGroundY - 28,
                vx: 2,
                vy: -16,
                life: 1.5,
                color: '#fb7185',
                size: 2,
              });
            } else {
              chick.state = 'peck';
              chick.timer = randRange(2.4, 3.8);
            }
          }
        } else if (chick.state === 'hop_happy') {
          chick.jumpY = Math.abs(Math.sin(chick.timer * 5.5)) * 9;
          if (chick.timer <= 0) {
            chick.jumpY = 0;
            chick.state = 'idle';
            chick.timer = randRange(4.0, 7.0);
          }
        } else if (chick.state === 'peck') {
          chick.walkClock += dt * 2.5;
          if (chick.timer <= 0) {
            chick.state = 'idle';
            chick.timer = randRange(3.5, 6.5);
          }
        }

        // ── 2. ARMORED HERO CHICKEN BEHAVIORS ──
        hero.timer -= dt;
        if (hero.state === 'guard' || hero.state === 'rest_proud') {
          hero.jumpY = 0;
          if (hero.timer <= 0) {
            const roll = Math.random();
            if (roll < 0.34) {
              hero.state = 'sword_flourish';
              hero.facing = 'right';
              hero.timer = 1.15;
              spawnFx({
                kind: 'sparkle',
                x: hero.xNorm * W + 24,
                y: meadowGroundY - 28,
                vx: 8,
                vy: -10,
                life: 0.75,
                color: '#fef08a',
                size: 2,
              });
            } else if (roll < 0.6) {
              hero.state = 'hero_hop';
              hero.facing = 'right';
              hero.timer = 1.0;
            } else if (roll < 0.85) {
              hero.state = 'patrol';
              hero.targetXNorm = hero.xNorm > 0.275 ? randRange(0.245, 0.265) : randRange(0.28, 0.305);
              hero.facing = hero.targetXNorm < hero.xNorm ? 'left' : 'right';
            } else {
              hero.state = hero.state === 'guard' ? 'rest_proud' : 'guard';
              hero.facing = 'right';
              hero.timer = randRange(5.0, 8.5);
            }
          }
        } else if (hero.state === 'sword_flourish') {
          if (hero.timer <= 0) {
            hero.state = 'guard';
            hero.timer = randRange(5.5, 9.5);
          }
        } else if (hero.state === 'hero_hop') {
          const p = 1 - Math.max(0, hero.timer) / 1.0;
          hero.jumpY = Math.sin(p * Math.PI) * 14;
          if (hero.timer <= 0) {
            hero.jumpY = 0;
            hero.state = 'guard';
            hero.timer = randRange(5.5, 9.0);
          }
        } else if (hero.state === 'patrol') {
          hero.walkClock += dt * 4.6;
          const step = moveToward(hero.xNorm * W, 0, hero.targetXNorm * W, 0, 22, dt);
          hero.xNorm = step.x / W;
          if (step.arrived) {
            hero.facing = 'right'; // Always face proudly out toward the adventure when stopping!
            hero.state = 'guard';
            hero.timer = randRange(5.5, 9.5);
          }
        }

        // ── 3. SNOWSHOE HARE (Rest -> Dig snow hole -> Eat grass -> Hop along snow!) ──
        hare.timer -= dt;
        hare.fxTimer -= dt;
        if (hare.state === 'rest') {
          if (hare.fxTimer <= 0 && Math.random() < 0.02) {
            hare.fxTimer = 2.6;
            spawnFx({
              kind: 'zzz',
              x: hare.xNorm * W + 6,
              y: snowLedgeY - 22,
              vx: 4,
              vy: -10,
              life: 1.8,
              color: '#f8fafc',
              size: 1.5,
            });
          }
          if (hare.timer <= 0) {
            const roll = Math.random();
            if (roll < 0.48) {
              hare.state = 'dig';
              hare.timer = randRange(2.4, 3.6);
              hare.fxTimer = 0.25;
            } else {
              hare.state = 'hop';
              hare.targetXNorm = hare.xNorm > 0.095 ? randRange(0.062, 0.088) : randRange(0.105, 0.128);
              hare.facingLeft = hare.targetXNorm < hare.xNorm;
            }
          }
        } else if (hare.state === 'dig') {
          if (hare.fxTimer <= 0) {
            hare.fxTimer = 0.42;
            spawnFx({
              kind: 'snow',
              x: hare.xNorm * W + (hare.facingLeft ? -8 : 8),
              y: snowLedgeY - 3,
              vx: (hare.facingLeft ? 1 : -1) * randRange(12, 24),
              vy: randRange(-38, -22),
              life: 0.6,
              color: '#f8fafc',
              size: 2,
            });
          }
          if (hare.timer <= 0) {
            // Eat the fresh hidden alpine grass it just dug up!
            hare.state = 'eat';
            hare.timer = randRange(3.2, 5.0);
          }
        } else if (hare.state === 'eat') {
          if (hare.timer <= 0) {
            hare.state = 'rest';
            hare.timer = randRange(5.0, 9.0);
          }
        } else if (hare.state === 'hop') {
          const step = moveToward(hare.xNorm * W, 0, hare.targetXNorm * W, 0, 24, dt);
          hare.xNorm = step.x / W;
          if (step.arrived) {
            hare.state = Math.random() < 0.5 ? 'rest' : 'dig';
            hare.timer = hare.state === 'dig' ? randRange(2.2, 3.2) : randRange(5.0, 8.5);
          }
        }

        // ── 4. PASTURE SHEEP & BABY LAMB (On the green hillside!) ──
        sheep.timer -= dt;
        if (sheep.state === 'rest' || sheep.state === 'graze') {
          if (sheep.timer <= 0) {
            const roll = Math.random();
            if (roll < 0.42) {
              sheep.state = 'walk';
              sheep.targetXNorm = sheep.xNorm > 0.22 ? randRange(0.188, 0.212) : randRange(0.225, 0.25);
              sheep.facing = sheep.targetXNorm < sheep.xNorm ? 'left' : 'right';
            } else {
              sheep.state = sheep.state === 'rest' ? 'graze' : 'rest';
              sheep.timer = randRange(5.0, 9.0);
            }
          }
        } else if (sheep.state === 'walk') {
          const step = moveToward(sheep.xNorm * W, 0, sheep.targetXNorm * W, 0, 14, dt);
          sheep.xNorm = step.x / W;
          if (step.arrived) {
            sheep.state = Math.random() < 0.65 ? 'graze' : 'rest';
            sheep.timer = randRange(5.5, 9.5);
          }
        }

        lamb.timer -= dt;
        if (lamb.state === 'rest' || lamb.state === 'graze' || lamb.state === 'cuddle') {
          if (lamb.timer <= 0) {
            const roll = Math.random();
            if (roll < 0.42) {
              // Trot right over to cuddle beside Mom Sheep with a little heart!
              lamb.state = 'walk_to_mom';
              lamb.targetXNorm = Math.min(0.285, Math.max(0.18, sheep.xNorm + (sheep.facing === 'right' ? 0.036 : -0.036)));
              lamb.facing = lamb.targetXNorm < lamb.xNorm ? 'left' : 'right';
            } else if (roll < 0.72) {
              lamb.state = 'stroll';
              lamb.targetXNorm = randRange(0.23, 0.285);
              lamb.facing = lamb.targetXNorm < lamb.xNorm ? 'left' : 'right';
            } else {
              lamb.state = lamb.state === 'rest' ? 'graze' : 'rest';
              lamb.timer = randRange(4.8, 8.5);
            }
          }
        } else if (lamb.state === 'walk_to_mom' || lamb.state === 'stroll') {
          const step = moveToward(lamb.xNorm * W, 0, lamb.targetXNorm * W, 0, 18, dt);
          lamb.xNorm = step.x / W;
          if (step.arrived) {
            if (lamb.state === 'walk_to_mom') {
              lamb.state = 'cuddle';
              lamb.timer = randRange(4.5, 7.5);
              spawnFx({
                kind: 'heart',
                x: ((lamb.xNorm + sheep.xNorm) * 0.5) * W,
                y: hillY - 14,
                vx: 0,
                vy: -14,
                life: 1.6,
                color: '#f472b6',
                size: 2,
              });
            } else {
              lamb.state = Math.random() < 0.6 ? 'graze' : 'rest';
              lamb.timer = randRange(4.5, 8.0);
            }
          }
        }

        // ── 5. BUTTERFLY & HONEYBEE (Curved graceful flights between hillside flowers!) ──
        const updatePollinator = (bug: typeof butterfly, arcH: number, minWait: number, maxWait: number) => {
          if (bug.state === 'perch') {
            const home = flowerSpots[bug.spotIndex];
            bug.x = home.x;
            bug.y = home.y;
            bug.timer -= dt;
            if (bug.timer <= 0) {
              const nextSpot = (bug.spotIndex + 1 + Math.floor(Math.random() * (flowerSpots.length - 1))) % flowerSpots.length;
              bug.spotIndex = nextSpot;
              bug.startX = bug.x;
              bug.startY = bug.y;
              bug.destX = flowerSpots[nextSpot].x;
              bug.destY = flowerSpots[nextSpot].y;
              bug.facingLeft = bug.destX < bug.startX;
              bug.progress = 0;
              bug.duration = randRange(1.8, 2.8);
              bug.state = 'fly';
            }
          } else {
            bug.progress += dt / bug.duration;
            const t = Math.min(1, bug.progress);
            const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
            bug.x = bug.startX + (bug.destX - bug.startX) * ease;
            bug.y = bug.startY + (bug.destY - bug.startY) * ease - Math.sin(t * Math.PI) * arcH;
            if (t >= 1) {
              bug.state = 'perch';
              bug.timer = randRange(minWait, maxWait);
              spawnFx({
                kind: 'sparkle',
                x: bug.x,
                y: bug.y + 4,
                vx: 0,
                vy: -8,
                life: 0.7,
                color: '#fef08a',
                size: 2,
              });
            }
          }
        };
        updatePollinator(butterfly, 26, 4.5, 8.5);
        updatePollinator(bee, 20, 5.2, 9.0);

        // ── 6. DESERT SAND CAT (Sunbathe sleep -> Stalk bluff -> Playful pounce -> Eat!) ──
        sandCat.timer -= dt;
        sandCat.fxTimer -= dt;
        if (sandCat.state === 'rest') {
          sandCat.pounceY = 0;
          if (sandCat.fxTimer <= 0) {
            sandCat.fxTimer = 1.6;
            spawnFx({
              kind: 'zzz',
              x: sandCat.xNorm * W + (sandCat.facingLeft ? -8 : 8),
              y: bluffTopY - 14,
              vx: 4,
              vy: -11,
              life: 1.9,
              color: '#fef3c7',
              size: 1.6,
            });
          }
          if (sandCat.timer <= 0) {
            const roll = Math.random();
            if (roll < 0.55) {
              sandCat.state = 'walk';
              sandCat.targetXNorm = sandCat.xNorm > 0.675 ? randRange(0.642, 0.665) : randRange(0.682, 0.702);
              sandCat.facingLeft = sandCat.targetXNorm < sandCat.xNorm;
            } else {
              sandCat.state = 'eat';
              sandCat.timer = randRange(3.0, 4.8);
            }
          }
        } else if (sandCat.state === 'walk') {
          const step = moveToward(sandCat.xNorm * W, 0, sandCat.targetXNorm * W, 0, 18, dt);
          sandCat.xNorm = step.x / W;
          if (step.arrived) {
            if (Math.random() < 0.45) {
              sandCat.state = 'pounce';
              sandCat.timer = 0.7;
            } else {
              sandCat.state = Math.random() < 0.45 ? 'eat' : 'rest';
              sandCat.timer = sandCat.state === 'eat' ? randRange(2.8, 4.4) : randRange(6.5, 11.0);
              sandCat.fxTimer = 0.9;
            }
          }
        } else if (sandCat.state === 'pounce') {
          const p = 1 - Math.max(0, sandCat.timer) / 0.7;
          sandCat.pounceY = Math.sin(p * Math.PI) * 11;
          if (sandCat.timer <= 0) {
            sandCat.pounceY = 0;
            sandCat.state = 'eat';
            sandCat.timer = randRange(2.8, 4.2);
          }
        } else if (sandCat.state === 'eat') {
          if (sandCat.timer <= 0) {
            sandCat.state = 'rest';
            sandCat.timer = randRange(6.5, 11.5);
            sandCat.fxTimer = 1.0;
          }
        }

        // ── 7. DESERT FALCON (Perches upright -> Grand Pyramid Soar or Dune Swoop -> Lands cleanly!) ──
        falcon.homeX = falconPerchX;
        falcon.homeY = falconPerchY;
        if (falcon.state === 'perched') {
          falcon.x = falcon.homeX;
          falcon.y = falcon.homeY;
          falcon.timer -= dt;
          if (falcon.timer <= 0) {
            falcon.state = Math.random() < 0.58 ? 'soar_pyramids' : 'swoop_dunes';
            falcon.flightT = 0;
            falcon.flightDur = falcon.state === 'soar_pyramids' ? 5.6 : 4.4;
          }
        } else {
          falcon.flightT += dt / falcon.flightDur;
          const t = Math.min(1, falcon.flightT);
          const prevX = falcon.x;
          if (falcon.state === 'soar_pyramids') {
            // Sweeping grand oval soar out over the Great Pyramids and smoothly back to perch!
            const angle = t * Math.PI * 2;
            falcon.x = falcon.homeX - Math.sin(angle * 0.5) * 84 + Math.sin(angle) * 18;
            falcon.y = falcon.homeY - Math.sin(t * Math.PI) * 76 - Math.sin(angle) * 10;
          } else {
            // Graceful low swoop past the sandstone ridge & back up to perch
            falcon.x = falcon.homeX - Math.sin(t * Math.PI) * 68;
            falcon.y = falcon.homeY - Math.sin(t * Math.PI) * 34 + Math.sin(t * Math.PI * 2) * 12;
          }
          if (Math.abs(falcon.x - prevX) > 0.12) {
            falcon.facingLeft = falcon.x < prevX;
          }
          if (t >= 1) {
            falcon.x = falcon.homeX;
            falcon.y = falcon.homeY;
            falcon.facingLeft = true; // Regal lookout facing across the pyramids
            falcon.state = 'perched';
            falcon.timer = randRange(6.5, 11.5);
          }
        }

        // ── 8. COASTAL SEAGULLS (LIVE OCEAN FISHING WITH SPLASH + CARRYING FISH IN BEAK!!) ──
        gulls.forEach((g) => {
          const homeX = g.home === 'raft' ? raftX - 14 : chestX + 11;
          const homeY = g.home === 'raft' ? raftY - 11 : chestY - 11;

          if (g.state === 'resting') {
            g.x = homeX;
            g.y = homeY;
            g.hasFish = false;
            g.timer -= dt;
            if (g.timer <= 0) {
              if (Math.random() < 0.25) {
                // Cheerful coastal squawk note while resting!
                spawnFx({
                  kind: 'note',
                  x: g.x + (g.facingLeft ? -8 : 8),
                  y: g.y - 14,
                  vx: (g.facingLeft ? -6 : 6),
                  vy: -14,
                  life: 1.3,
                  color: '#fef08a',
                  size: 2,
                });
                g.timer = randRange(3.2, 5.5);
              } else {
                // Launch off into the sky to go catch a fish!
                g.state = 'takeoff';
                g.startX = g.x;
                g.startY = g.y;
                g.diveX = Math.round(W * randRange(0.81, 0.90));
                g.facingLeft = g.diveX < g.x;
                g.phaseT = 0;
              }
            }
          } else if (g.state === 'takeoff') {
            g.phaseT += dt / 1.1;
            const t = Math.min(1, g.phaseT);
            const apexX = (g.startX + g.diveX) * 0.5;
            const apexY = waterSurfaceY - 78;
            g.x = g.startX + (apexX - g.startX) * t;
            g.y = g.startY + (apexY - g.startY) * Math.sin(t * Math.PI * 0.5);
            if (t >= 1) {
              g.state = 'search';
              g.startX = g.x;
              g.startY = g.y;
              g.phaseT = 0;
            }
          } else if (g.state === 'search') {
            g.phaseT += dt / 1.25;
            const t = Math.min(1, g.phaseT);
            const targetX = g.diveX + (g.facingLeft ? 22 : -22);
            const targetY = waterSurfaceY - 68;
            const prevX = g.x;
            g.x = g.startX + (targetX - g.startX) * t;
            g.y = g.startY + (targetY - g.startY) * t - Math.sin(t * Math.PI) * 10;
            if (Math.abs(g.x - prevX) > 0.1) g.facingLeft = g.x < prevX;
            if (t >= 1) {
              g.state = 'dive';
              g.startX = g.x;
              g.startY = g.y;
              g.facingLeft = g.diveX < g.x;
              g.phaseT = 0;
            }
          } else if (g.state === 'dive') {
            // Fast dramatic plunge into the ocean waves!
            g.phaseT += dt / 0.72;
            const t = Math.min(1, g.phaseT);
            const ease = t * t;
            g.x = g.startX + (g.diveX - g.startX) * ease;
            g.y = g.startY + (waterSurfaceY + 2 - g.startY) * ease;
            if (t >= 1) {
              // SPLASH!! Caught a gleaming fish right out of the sea!
              g.hasFish = true;
              const speciesList: SeaFishSpecies[] = ['silver_mackerel', 'clownfish', 'blue_tang', 'golden_angelfish'];
              g.fishSpecies = speciesList[Math.floor(Math.random() * speciesList.length)];
              for (let s = 0; s < 8; s++) {
                spawnFx({
                  kind: 'splash',
                  x: g.x + randRange(-5, 5),
                  y: waterSurfaceY,
                  vx: randRange(-38, 38),
                  vy: randRange(-62, -26),
                  life: randRange(0.45, 0.75),
                  color: s % 2 === 0 ? '#ffffff' : '#7dd3fc',
                  size: 2,
                });
              }
              g.state = 'carry_home';
              g.startX = g.x;
              g.startY = g.y;
              g.facingLeft = homeX < g.x;
              g.phaseT = 0;
            }
          } else if (g.state === 'carry_home') {
            // Rise triumphantly from the waves carrying the caught fish back to the raft/chest!
            g.phaseT += dt / 2.2;
            const t = Math.min(1, g.phaseT);
            const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
            const prevX = g.x;
            g.x = g.startX + (homeX - g.startX) * ease;
            g.y = g.startY + (homeY - g.startY) * ease - Math.sin(t * Math.PI) * 58;
            if (Math.abs(g.x - prevX) > 0.1) g.facingLeft = g.x < prevX;
            if (t >= 1) {
              g.x = homeX;
              g.y = homeY;
              g.state = 'celebrate';
              g.timer = 1.6;
              spawnFx({
                kind: 'sparkle',
                x: g.x,
                y: g.y - 12,
                vx: 0,
                vy: -12,
                life: 0.9,
                color: '#fef08a',
                size: 2,
              });
            }
          } else if (g.state === 'celebrate') {
            g.x = homeX;
            g.y = homeY;
            g.timer -= dt;
            if (g.timer <= 0) {
              g.hasFish = false;
              g.state = 'resting';
              g.facingLeft = g.home === 'chest';
              g.timer = randRange(7.0, 12.5);
            }
          }
        });

        // ── 9. COASTAL SHARK (Calm swim patrol + occasional jaw lunge splash!) ──
        shark.timer -= dt;
        if (shark.state === 'pause') {
          if (shark.timer <= 0) {
            if (Math.random() < 0.36) {
              shark.state = 'lunge_up';
              shark.splashed = false;
              shark.timer = 0.62;
            } else {
              shark.state = 'cruise';
              shark.targetXNorm = shark.xNorm > 0.855 ? randRange(0.815, 0.845) : randRange(0.865, 0.895);
              shark.facingLeft = shark.targetXNorm < shark.xNorm;
            }
          }
        } else if (shark.state === 'cruise') {
          const step = moveToward(shark.xNorm * W, 0, shark.targetXNorm * W, 0, 22, dt);
          shark.xNorm = step.x / W;
          if (step.arrived) {
            shark.state = 'pause';
            shark.timer = randRange(4.0, 7.5);
          }
        } else if (shark.state === 'lunge_up') {
          const p = 1 - Math.max(0, shark.timer) / 0.62;
          shark.yOffset = -Math.sin(p * Math.PI * 0.5) * 16;
          if (!shark.splashed && p > 0.45) {
            shark.splashed = true;
            for (let s = 0; s < 6; s++) {
              spawnFx({
                kind: 'splash',
                x: shark.xNorm * W + randRange(-8, 8),
                y: waterSurfaceY + 1,
                vx: randRange(-30, 30),
                vy: randRange(-48, -20),
                life: 0.55,
                color: '#e0f2fe',
                size: 2,
              });
            }
          }
          if (shark.timer <= 0) {
            shark.state = 'lunge_down';
            shark.timer = 0.72;
          }
        } else if (shark.state === 'lunge_down') {
          const p = Math.max(0, shark.timer) / 0.72;
          shark.yOffset = -Math.sin(p * Math.PI * 0.5) * 16;
          if (shark.timer <= 0) {
            shark.yOffset = 0;
            shark.state = 'pause';
            shark.timer = randRange(5.5, 9.5);
          }
        }

        // ── 10. TROPICAL FISH (Swim through coral & release rising underwater air bubbles!) ──
        fish.forEach((f, idx) => {
          f.timer -= dt;
          f.bubbleTimer -= dt;
          if (f.bubbleTimer <= 0) {
            f.bubbleTimer = randRange(2.4, 4.8);
            spawnFx({
              kind: 'bubble',
              x: f.xNorm * W + (f.facingLeft ? -8 : 8),
              y: waterSurfaceY + (idx === 0 ? 54 : 72) + f.yOff - 3,
              vx: randRange(-3, 3),
              vy: -16,
              life: 1.5,
              color: '#e0f2fe',
              size: 2,
            });
          }
          if (f.state === 'drift') {
            if (f.timer <= 0) {
              f.state = 'swim';
              f.targetXNorm = randRange(0.73, 0.91);
              f.targetYOff = randRange(-7, 7);
              f.facingLeft = f.targetXNorm < f.xNorm;
            }
          } else {
            const step = moveToward(f.xNorm * W, f.yOff, f.targetXNorm * W, f.targetYOff, 24, dt);
            f.xNorm = step.x / W;
            f.yOff = step.y;
            if (step.arrived) {
              f.state = 'drift';
              f.timer = randRange(3.2, 6.5);
            }
          }
        });

        // ── 11. SCARLET ROCK CRAB (Scuttles to tap the golden Treasure Chest for glints!) ──
        crab.timer -= dt;
        crab.fxTimer -= dt;
        if (crab.state === 'rest') {
          if (crab.timer <= 0) {
            crab.state = 'walk_to_chest';
            crab.targetXOff = 11; // right beside treasure chest!
          }
        } else if (crab.state === 'walk_to_chest') {
          const step = moveToward(crab.xOff, 0, crab.targetXOff, 0, 12, dt);
          crab.xOff = step.x;
          if (step.arrived) {
            crab.state = 'tap_chest';
            crab.timer = 1.8;
            crab.fxTimer = 0.1;
          }
        } else if (crab.state === 'tap_chest') {
          if (crab.fxTimer <= 0) {
            crab.fxTimer = 0.65;
            spawnFx({
              kind: 'sparkle',
              x: chestX + randRange(3, 18),
              y: chestY - 2,
              vx: randRange(-8, 8),
              vy: -14,
              life: 0.75,
              color: '#facc15',
              size: 2,
            });
          }
          if (crab.timer <= 0) {
            crab.state = 'walk_home';
            crab.targetXOff = -2;
          }
        } else if (crab.state === 'walk_home') {
          const step = moveToward(crab.xOff, 0, crab.targetXOff, 0, 11, dt);
          crab.xOff = step.x;
          if (step.arrived) {
            crab.state = 'rest';
            crab.timer = randRange(6.5, 11.5);
          }
        }

        // ── 12. ANCIENT COCKATRICE (Regal soaring -> Volcanic circle -> Fiery ember roar!) ──
        cockatrice.timer -= dt;
        cockatrice.fxTimer -= dt;
        if (cockatrice.state === 'soar') {
          cockatrice.xOff += (0 - cockatrice.xOff) * Math.min(1, dt * 1.5);
          cockatrice.yOff = Math.sin(time * 2.0) * 4;
          if (cockatrice.timer <= 0) {
            cockatrice.state = Math.random() < 0.52 ? 'roar' : 'circle';
            cockatrice.phaseT = 0;
            cockatrice.timer = cockatrice.state === 'roar' ? 2.4 : 4.8;
            cockatrice.fxTimer = 0.15;
          }
        } else if (cockatrice.state === 'roar') {
          cockatrice.phaseT += dt;
          cockatrice.yOff = Math.sin(time * 3.8) * 3 - 4;
          if (cockatrice.fxTimer <= 0) {
            cockatrice.fxTimer = 0.16;
            spawnFx({
              kind: 'ember',
              x: Math.round(W * 0.74 + cockatrice.xOff + 14),
              y: Math.round(H * 0.13 + cockatrice.yOff + 48),
              vx: randRange(-58, -28),
              vy: randRange(-14, 16),
              life: randRange(0.55, 0.9),
              color: Math.random() < 0.5 ? '#fbbf24' : '#f97316',
              size: 3,
            });
          }
          if (cockatrice.timer <= 0) {
            cockatrice.state = 'soar';
            cockatrice.timer = randRange(6.0, 10.5);
          }
        } else if (cockatrice.state === 'circle') {
          cockatrice.phaseT += dt / 4.8;
          const t = Math.min(1, cockatrice.phaseT);
          cockatrice.xOff = Math.sin(t * Math.PI * 2) * 26;
          cockatrice.yOff = -Math.sin(t * Math.PI) * 14;
          if (t >= 1) {
            cockatrice.state = 'soar';
            cockatrice.timer = randRange(6.5, 11.0);
          }
        }
      }

      // =====================================================================
      // RENDER THE SUPER-DETAILED PIXEL-ART PANORAMIC WORLD
      // =====================================================================
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, W, H);

      const zeroCamera: Camera = {
        x: 0,
        y: 0,
        viewportWidth: W,
        viewportHeight: H,
        worldWidth: W,
        worldHeight: H,
      };

      // 1. ATMOSPHERIC SKY
      const skyVert = ctx.createLinearGradient(0, 0, 0, horizonY + 40);
      skyVert.addColorStop(0, '#0c4a6e');
      skyVert.addColorStop(0.38, '#0284c7');
      skyVert.addColorStop(0.75, '#7dd3fc');
      skyVert.addColorStop(1, '#fef3c7');
      ctx.fillStyle = skyVert;
      ctx.fillRect(0, 0, W, H);

      const duskOverlay = ctx.createLinearGradient(W * 0.42, 0, W, horizonY + 30);
      duskOverlay.addColorStop(0, 'rgba(30, 27, 75, 0)');
      duskOverlay.addColorStop(0.45, 'rgba(154, 52, 18, 0.36)');
      duskOverlay.addColorStop(0.8, 'rgba(127, 29, 29, 0.68)');
      duskOverlay.addColorStop(1, 'rgba(28, 10, 18, 0.85)');
      ctx.fillStyle = duskOverlay;
      ctx.fillRect(0, 0, W, horizonY + 60);

      const horizonGlow = ctx.createLinearGradient(0, horizonY - 95, 0, horizonY + 25);
      horizonGlow.addColorStop(0, 'rgba(251, 191, 36, 0)');
      horizonGlow.addColorStop(0.65, 'rgba(251, 146, 60, 0.24)');
      horizonGlow.addColorStop(1, 'rgba(253, 224, 71, 0.44)');
      ctx.fillStyle = horizonGlow;
      ctx.fillRect(W * 0.28, horizonY - 95, W * 0.72, 120);

      // Golden sunrise rays behind center
      ctx.save();
      const sunCx = Math.round(W * 0.5);
      const sunCy = Math.round(horizonY - 12);
      for (let i = 0; i < 9; i++) {
        const angle = -Math.PI + 0.22 + i * ((Math.PI - 0.44) / 8);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.055)' : 'rgba(254, 249, 195, 0.035)';
        ctx.beginPath();
        ctx.moveTo(sunCx, sunCy);
        ctx.lineTo(sunCx + Math.cos(angle - 0.045) * 420, sunCy + Math.sin(angle - 0.045) * 420);
        ctx.lineTo(sunCx + Math.cos(angle + 0.045) * 420, sunCy + Math.sin(angle + 0.045) * 420);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Twinkling stars
      for (let i = 0; i < 28; i++) {
        const isLeftCluster = i < 12;
        const sx = isLeftCluster
          ? Math.round((i * 23 + 14) % (W * 0.26))
          : Math.round(W * 0.72 + ((i * 37 + 19) % (W * 0.27)));
        const sy = Math.round((i * 19 + 10) % (H * 0.22));
        const tw = 0.45 + 0.45 * Math.sin(time * 1.4 + i * 1.4);
        ctx.fillStyle = `rgba(248, 250, 252, ${(tw * 0.72).toFixed(2)})`;
        ctx.fillRect(sx, sy, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
      }

      // Arctic Aurora ribbon
      for (let x = 0; x < Math.round(W * 0.26); x += 4) {
        const fadeOut = Math.max(0, 1 - x / (W * 0.26));
        const wave = Math.sin(x * 0.022 + time * 0.5) * 7 + Math.cos(x * 0.045 - time * 0.3) * 3;
        const ay = Math.round(H * 0.1 + wave);
        ctx.fillStyle = `rgba(52, 211, 153, ${(0.22 * fadeOut).toFixed(2)})`;
        ctx.fillRect(x, ay, 4, 14);
        ctx.fillStyle = `rgba(56, 189, 248, ${(0.16 * fadeOut).toFixed(2)})`;
        ctx.fillRect(x, ay - 6, 4, 8);
      }

      // Gentle drifting cumulus clouds
      const c1x = ((68 + time * 1.6) % (W * 0.44)) - 48;
      const c2x = ((210 + time * 1.1) % (W * 0.48)) - 48;
      drawDetailedCloud(ctx, c1x, Math.round(H * 0.17), 1.15, 'day');
      drawDetailedCloud(ctx, c2x, Math.round(H * 0.27), 0.9, 'day');
      drawDetailedCloud(ctx, Math.round(W * 0.64), Math.round(H * 0.16), 1.0, 'golden');
      drawDetailedCloud(ctx, Math.round(W * 0.85), Math.round(H * 0.11), 0.85, 'dusk');

      // 2. FAR BACKGROUND HORIZON LANDMARKS
      drawDetailedMountain(ctx, W * 0.05, horizonY + 12, 92, 138, '#64748b', '#334155', '#f8fafc', '#cbd5e1');
      drawDetailedMountain(ctx, W * 0.16, horizonY + 14, 110, 162, '#475569', '#1e293b', '#f8fafc', '#cbd5e1');
      drawDetailedMountain(ctx, W * 0.26, horizonY + 18, 86, 114, '#64748b', '#334155', '#e2e8f0', '#94a3b8');

      // Distant Emerald Jungle Canopy Silhouette
      ctx.fillStyle = '#065f46';
      for (let x = Math.round(W * 0.22); x < Math.round(W * 0.44); x += 26) {
        const bump = 16 + ((x * 13) % 14);
        ctx.beginPath();
        ctx.arc(x, horizonY + 18, bump, Math.PI, 0);
        ctx.fill();
      }

      // Distant Golden Desert Dunes & Great Pyramids
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.moveTo(Math.round(W * 0.56), horizonY + 24);
      ctx.quadraticCurveTo(Math.round(W * 0.68), horizonY - 22, Math.round(W * 0.82), horizonY + 18);
      ctx.lineTo(Math.round(W * 0.82), horizonY + 70);
      ctx.lineTo(Math.round(W * 0.56), horizonY + 70);
      ctx.closePath();
      ctx.fill();

      const drawGreatPyramid = (px: number, py: number, halfW: number, h: number) => {
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.moveTo(px - halfW, py);
        ctx.lineTo(px, py - h);
        ctx.lineTo(px + halfW, py);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(px - halfW, py);
        ctx.lineTo(px, py - h);
        ctx.lineTo(px + Math.round(halfW * 0.1), py);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(120, 53, 15, 0.28)';
        for (let row = 8; row < h - 4; row += 8) {
          const frac = row / h;
          const rw = Math.round(halfW * (1 - frac));
          ctx.fillRect(px - rw, py - row, rw * 2, 1);
        }
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(px - 2, py - h, 4, 4);
      };
      drawGreatPyramid(Math.round(W * 0.72), horizonY + 16, 48, 62);
      drawGreatPyramid(Math.round(W * 0.79), horizonY + 20, 34, 44);

      // Far-Right Smoking Obsidian Volcano Peak
      const volcX = Math.round(W * 0.93);
      const volcBaseY = horizonY + 34;
      const volcH = 148;
      for (let i = 0; i < 6; i++) {
        const p = (time * 0.25 + i * 0.17) % 1;
        const sx = Math.round(volcX + Math.sin(time * 0.6 + i) * 6 + p * 14);
        const sy = Math.round(volcBaseY - volcH - 8 - p * 52);
        const rad = Math.round(10 + p * 14);
        ctx.fillStyle = `rgba(41, 37, 36, ${(0.48 * (1 - p)).toFixed(2)})`;
        ctx.fillRect(sx - rad, sy - Math.round(rad * 0.55), rad * 2, Math.round(rad * 1.1));
      }
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.moveTo(volcX - 102, volcBaseY);
      ctx.lineTo(volcX - 18, volcBaseY - volcH);
      ctx.lineTo(volcX + 18, volcBaseY - volcH);
      ctx.lineTo(volcX + 102, volcBaseY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#44403c';
      ctx.beginPath();
      ctx.moveTo(volcX - 102, volcBaseY);
      ctx.lineTo(volcX - 18, volcBaseY - volcH);
      ctx.lineTo(volcX - 4, volcBaseY - volcH);
      ctx.lineTo(volcX - 42, volcBaseY);
      ctx.closePath();
      ctx.fill();
      const lavaPulse = 0.78 + 0.22 * Math.sin(time * 2.4);
      ctx.fillStyle = `rgba(249, 115, 22, ${lavaPulse.toFixed(2)})`;
      ctx.fillRect(volcX - 16, volcBaseY - volcH, 32, 5);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(volcX - 10, volcBaseY - volcH, 20, 2);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(volcX - 6, volcBaseY - volcH + 5, 4, 16);
      ctx.fillRect(volcX - 8, volcBaseY - volcH + 21, 4, 14);
      ctx.fillRect(volcX - 11, volcBaseY - volcH + 35, 3, 18);

      // 3. ANCIENT COCKATRICE (Regal soaring, volcanic circle & fiery roar!)
      const cockatriceBoss: CockatriceBoss = {
        id: 'menu_cockatrice',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        width: 240,
        height: 190,
        health: 200,
        maxHealth: 200,
        phase: 1,
        rageMode: 'sky rage',
        state: 'flying_idle',
        stateTimer: time,
        dialogueIndex: 0,
        dialogueCharIndex: 0,
        dialogueTimer: 0,
        stunHitsNeeded: 3,
        stunTimer: 0,
        maxStunTime: 11,
        facing: 'left',
        targetX: 0,
        targetY: 0,
        fireProjectiles: [],
        biteTargetX: 0,
        biteTargetY: 0,
        animTimer: time,
        invulnerableTimer: 0,
        wingAngle: Math.sin(time * (cockatrice.state === 'roar' ? 7.8 : 4.2)) * 0.4,
        jawOpen: cockatrice.state === 'roar' ? 0.55 + Math.sin(time * 8) * 0.15 : 0.05,
        bittenLandCraters: [],
      };
      ctx.save();
      ctx.translate(
        Math.round(W * 0.74 + cockatrice.xOff),
        Math.round(H * 0.13 + cockatrice.yOff)
      );
      ctx.scale(0.54, 0.54);
      renderer.renderCockatrice(cockatriceBoss, zeroCamera, time);
      ctx.restore();

      // 4. MIDGROUND TERRAIN: SNOWY OVERLOOK + GREEN HILLSIDE WITH FLOWERS, SHEEP, LAMB & BUGS
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(0, snowLedgeY - 6);
      ctx.quadraticCurveTo(W * 0.11, snowLedgeY - 14, W * 0.21, snowLedgeY + 18);
      ctx.lineTo(W * 0.21, snowLedgeY + 60);
      ctx.lineTo(0, snowLedgeY + 60);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(0, snowLedgeY - 6);
      ctx.quadraticCurveTo(W * 0.11, snowLedgeY - 14, W * 0.21, snowLedgeY + 18);
      ctx.lineTo(W * 0.21, snowLedgeY + 26);
      ctx.quadraticCurveTo(W * 0.11, snowLedgeY - 4, 0, snowLedgeY + 4);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.translate(Math.round(W * 0.04), snowLedgeY - 2);
      renderer.drawPlantSprite(ctx, 'pine_evergreen', time * 0.35, 0.82, 0);
      ctx.restore();

      ctx.save();
      ctx.translate(Math.round(W * 0.145), snowLedgeY + 4);
      renderer.drawPlantSprite(ctx, 'pine_evergreen', time * 0.35 + 1.1, 0.72, 1);
      ctx.restore();

      // Snowshoe Hare (Natural rest, dig snow hole, eat uncovered grass, hop!)
      ctx.save();
      ctx.translate(Math.round(hare.xNorm * W), snowLedgeY - 7);
      if (hare.facingLeft) ctx.scale(-1, 1);
      renderer.drawSnowshoeHareSprite(ctx, time, 0.68, false, 0, false, hare.state);
      ctx.restore();

      // Sunlit Rolling Emerald Pasture Hills
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.moveTo(0, horizonY + 48);
      ctx.quadraticCurveTo(W * 0.15, horizonY + 14, W * 0.34, horizonY + 46);
      ctx.quadraticCurveTo(W * 0.5, horizonY + 72, W * 0.65, horizonY + 48);
      ctx.lineTo(W * 0.65, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.moveTo(0, meadowGroundY - 58);
      ctx.quadraticCurveTo(W * 0.15, meadowGroundY - 88, W * 0.34, meadowGroundY - 46);
      ctx.quadraticCurveTo(W * 0.49, meadowGroundY - 12, W * 0.62, meadowGroundY - 30);
      ctx.lineTo(W * 0.62, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.moveTo(0, meadowGroundY - 58);
      ctx.quadraticCurveTo(W * 0.15, meadowGroundY - 88, W * 0.34, meadowGroundY - 46);
      ctx.lineTo(W * 0.34, meadowGroundY - 40);
      ctx.quadraticCurveTo(W * 0.15, meadowGroundY - 80, 0, meadowGroundY - 52);
      ctx.closePath();
      ctx.fill();

      // Sunflowers & Wildflowers on the actual green hillside near the Snowshoe Hare
      ctx.save();
      ctx.translate(Math.round(W * 0.175), hillY - 6);
      renderer.drawPlantSprite(ctx, 'meadow_sunflower', time * 0.45, 0.78, 0);
      ctx.restore();

      ctx.save();
      ctx.translate(Math.round(W * 0.285), hillY + 4);
      renderer.drawPlantSprite(ctx, 'meadow_sunflower', time * 0.45 + 0.9, 0.74, 2);
      ctx.restore();

      for (const [wx, wy, v] of [
        [Math.round(W * 0.145), hillY - 4, 0],
        [Math.round(W * 0.225), hillY - 2, 1],
        [Math.round(W * 0.315), hillY + 9, 2],
      ]) {
        ctx.save();
        ctx.translate(wx, wy);
        renderer.drawPlantSprite(ctx, 'grass_wildflower', time * 0.45, 0.72, v);
        ctx.restore();
      }

      // Pasture Sheep & Baby Lamb on the green hillside (graze, rest, stroll, cuddle!)
      renderer.renderGrazingSheep(Math.round(sheep.xNorm * W), hillY + 6, time, {
        facing: sheep.facing,
        scale: 0.78,
        isLamb: false,
        animOffset: 0.4,
        variantIndex: 0,
        activity: sheep.state,
      });

      const lambActivity: 'rest' | 'graze' | 'walk' =
        lamb.state === 'walk_to_mom' || lamb.state === 'stroll'
          ? 'walk'
          : lamb.state === 'cuddle'
          ? 'rest'
          : lamb.state;
      renderer.renderGrazingSheep(Math.round(lamb.xNorm * W), hillY + 10, time, {
        facing: lamb.facing,
        scale: 0.68,
        isLamb: true,
        animOffset: 1.2,
        variantIndex: 1,
        activity: lambActivity,
      });

      // Monarch Butterfly & Honeybee fluttering flower-to-flower & sipping nectar
      ctx.save();
      ctx.translate(Math.round(butterfly.x), Math.round(butterfly.y));
      if (butterfly.facingLeft) ctx.scale(-1, 1);
      renderer.drawButterflySprite(ctx, butterfly.state === 'fly' ? time * 1.4 : 0.0, 0.64, 0);
      ctx.restore();

      ctx.save();
      ctx.translate(Math.round(bee.x), Math.round(bee.y));
      if (bee.facingLeft) ctx.scale(-1, 1);
      renderer.drawHoneybeeSprite(ctx, bee.state === 'fly' ? time * 1.6 : 0.0, 0.56, 0);
      ctx.restore();

      // 4C. GOLDEN DESERT SANDSTONE BLUFF (Sand Cat + Desert Falcon!)
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.moveTo(Math.round(W * 0.58), bluffTopY + 12);
      ctx.lineTo(Math.round(W * 0.755), bluffTopY);
      ctx.lineTo(Math.round(W * 0.8), waterSurfaceY + 14);
      ctx.lineTo(Math.round(W * 0.58), waterSurfaceY + 48);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(Math.round(W * 0.58), bluffTopY + 12);
      ctx.lineTo(Math.round(W * 0.755), bluffTopY);
      ctx.lineTo(Math.round(W * 0.765), bluffTopY + 9);
      ctx.lineTo(Math.round(W * 0.58), bluffTopY + 21);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(Math.round(W * 0.63), bluffTopY + 3, Math.round(W * 0.12), 3);

      ctx.save();
      ctx.translate(Math.round(W * 0.72), bluffTopY + 2);
      renderer.drawCactusSprite(ctx, time * 0.2, 0.78, 0, true);
      ctx.restore();

      // Desert Sand Cat (sunbathe sleep, stalk, playful pounce, eat!)
      const catActivity: 'walk' | 'rest' | 'eat' =
        sandCat.state === 'walk' || sandCat.state === 'pounce' ? 'walk' : sandCat.state;
      ctx.save();
      ctx.translate(Math.round(sandCat.xNorm * W), Math.round(bluffTopY + 1 - sandCat.pounceY));
      renderer.drawSandCatSprite(ctx, time, 0.74, sandCat.facingLeft, 0, false, catActivity);
      ctx.restore();

      // Sandstone rock perch for the Desert Falcon
      ctx.fillStyle = '#78350f';
      ctx.fillRect(falconPerchX - 11, bluffTopY - 4, 22, 8);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(falconPerchX - 9, bluffTopY - 5, 18, 4);

      // Desert Falcon (perched upright OR soaring majestically over pyramids!)
      ctx.save();
      ctx.translate(Math.round(falcon.x), Math.round(falcon.y));
      renderer.drawFalconSprite(
        ctx,
        48,
        30,
        falcon.facingLeft,
        time,
        0.76,
        0,
        false,
        false,
        falcon.state === 'perched'
      );
      ctx.restore();

      // 5. RIGHT FOREGROUND: PECKERIN COAST OCEAN
      const oceanStartX = Math.round(W * 0.56);
      const oceanGrad = ctx.createLinearGradient(0, waterSurfaceY, 0, H);
      oceanGrad.addColorStop(0, '#0ea5e9');
      oceanGrad.addColorStop(0.28, '#0284c7');
      oceanGrad.addColorStop(0.68, '#0369a1');
      oceanGrad.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(oceanStartX, waterSurfaceY, W - oceanStartX, H - waterSurfaceY);

      for (let row = 0; row < 5; row++) {
        const ry = waterSurfaceY + 8 + row * 9;
        const drift = Math.sin(time * 1.1 + row * 1.3) * 5;
        const rw = Math.max(18, 66 - row * 10);
        ctx.fillStyle = `rgba(253, 224, 71, ${(0.28 - row * 0.045).toFixed(2)})`;
        ctx.fillRect(Math.round(W * 0.82 - rw / 2 + drift), ry, rw, 2);
      }

      ctx.fillStyle = '#92400e';
      ctx.fillRect(oceanStartX, seaFloorY, W - oceanStartX, H - seaFloorY);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(oceanStartX, seaFloorY, W - oceanStartX, 5);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(oceanStartX, seaFloorY, W - oceanStartX, 2);

      for (const kx of [Math.round(W * 0.72), Math.round(W * 0.84), Math.round(W * 0.94)]) {
        ctx.save();
        ctx.translate(kx, seaFloorY + 2);
        renderer.drawPlantSprite(ctx, 'sea_kelp_coral', time * 0.45, 0.84, kx % 3);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(Math.round(W * 0.78), seaFloorY - 5);
      renderer.drawStarfishSprite(ctx, time * 0.3, 0.72, 0);
      ctx.restore();

      // Tropical Fish swimming calmly through kelp & coral
      fish.forEach((f, idx) => {
        ctx.save();
        ctx.translate(
          Math.round(f.xNorm * W),
          Math.round(waterSurfaceY + (idx === 0 ? 56 : 74) + f.yOff)
        );
        renderer.drawSeaFishSprite(ctx, f.species, time, idx === 0 ? 0.72 : 0.68, f.facingLeft);
        ctx.restore();
      });

      // Gentle waves
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(oceanStartX, waterSurfaceY, W - oceanStartX, 3);
      ctx.fillStyle = '#e0f2fe';
      for (let x = oceanStartX; x < W; x += 12) {
        const wy = Math.round(waterSurfaceY + Math.sin(x * 0.05 + time * 1.4) * 1.4);
        ctx.fillRect(x, wy, 7, 2);
      }

      // Coastal Shark (calm underwater patrol & occasional dramatic surface lunge!)
      const isSharkLunging = shark.state === 'lunge_up' || shark.state === 'lunge_down';
      ctx.save();
      ctx.translate(Math.round(shark.xNorm * W), Math.round(waterSurfaceY + 14 + shark.yOffset));
      renderer.drawSharkSprite(ctx, time, 0.74, shark.facingLeft, 0, isSharkLunging);
      ctx.restore();

      // Wooden Adventure Raft
      ctx.fillStyle = '#451a03';
      ctx.fillRect(raftX - 34, raftY - 1, 68, 12);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(raftX - 32, raftY, 64, 10);
      ctx.fillStyle = '#b45309';
      for (let lx = raftX - 28; lx <= raftX + 22; lx += 12) {
        ctx.fillRect(lx, raftY + 1, 9, 6);
      }
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(raftX - 26, raftY + 3, 52, 2);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(raftX + 10, raftY - 30, 3, 30);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(raftX + 13, raftY - 29, 14, 7);
      ctx.fillRect(raftX + 25, raftY - 28 + Math.round(Math.sin(time * 3) * 1), 5, 5);

      // Basalt Sea Rock, Treasure Chest & Scarlet Rock Crab
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(rockX - 38, rockTopY + 10, 76, 32);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(rockX - 34, rockTopY + 2, 68, 28);
      ctx.fillStyle = '#334155';
      ctx.fillRect(rockX - 28, rockTopY, 56, 14);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(rockX - 24, rockTopY, 32, 4);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(rockX - 40, waterSurfaceY + 1, 80, 2);

      ctx.fillStyle = '#290f03';
      ctx.fillRect(chestX - 1, chestY - 1, 24, 16);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(chestX, chestY, 22, 14);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(chestX + 2, chestY + 1, 18, 4);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(chestX, chestY + 5, 22, 2);
      ctx.fillRect(chestX + 8, chestY + 3, 6, 6);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(chestX + 10, chestY + 5, 2, 2);

      // Scarlet Rock Crab (rests, scuttles over to tap chest for gold sparkles, scuttles back!)
      const crabActive = crab.state !== 'rest';
      ctx.save();
      ctx.translate(Math.round(rockX - 18 + crab.xOff), rockTopY - 5);
      renderer.drawRockCrabSprite(ctx, crabActive ? time * 1.4 : 0.1, 0.74, 0);
      ctx.restore();

      // Coastal Seagulls (Resting, Taking Off, Diving for Fish with Splash, Carrying Fish Home!)
      gulls.forEach((g) => {
        const spriteActivity: CoastalSeagull['state'] =
          g.state === 'resting' || g.state === 'celebrate'
            ? 'resting_on_raft'
            : g.state === 'takeoff'
            ? 'taking_off'
            : g.state === 'dive'
            ? 'diving_fish'
            : g.state === 'carry_home'
            ? 'carrying_fish'
            : 'flying';
        ctx.save();
        ctx.translate(Math.round(g.x), Math.round(g.y));
        renderer.drawSeagullSprite(
          ctx,
          time,
          g.home === 'raft' ? 0.72 : 0.66,
          g.facingLeft,
          g.variant,
          spriteActivity,
          g.hasFish,
          g.fishSpecies
        );
        ctx.restore();
      });

      // 6. LEFT FOREGROUND: CLEAN FARM MEADOW, STARTING COOP, BABY CHICK & ARMORED HERO!
      const meadowEndX = Math.round(W * 0.64);
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.moveTo(0, meadowGroundY);
      ctx.lineTo(Math.round(W * 0.56), meadowGroundY);
      ctx.quadraticCurveTo(Math.round(W * 0.63), meadowGroundY, Math.round(W * 0.68), H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#78350f';
      ctx.fillRect(0, meadowGroundY - 18, Math.round(W * 0.36), 3);
      ctx.fillRect(0, meadowGroundY - 9, Math.round(W * 0.36), 3);
      for (let fxPos = 10; fxPos < Math.round(W * 0.36); fxPos += 24) {
        ctx.fillStyle = '#92400e';
        ctx.fillRect(fxPos, meadowGroundY - 24, 5, 24);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(fxPos, meadowGroundY - 24, 2, 24);
      }

      ctx.save();
      ctx.translate(Math.round(W * 0.088), meadowGroundY + 2);
      renderer.drawPlantSprite(ctx, 'meadow_oak_tree', time * 0.25, 0.96, 1);
      ctx.restore();

      // Starting Wooden Chicken Coop
      ctx.save();
      ctx.translate(Math.round(W * 0.048), meadowGroundY + 2);
      ctx.scale(1.05, 1.05);
      renderer.renderStartingCoop(
        { x: 14, y: 0 },
        zeroCamera,
        time * 0.4,
        [{ id: 'menu_coop_ground', x: -60, y: 0, width: 220, height: 24, type: 'grass' }]
      );
      ctx.restore();

      // Layered Pixel Meadow Soil & Turf
      ctx.fillStyle = '#5c2808';
      ctx.fillRect(0, meadowGroundY + 12, meadowEndX, H - (meadowGroundY + 12));
      ctx.fillStyle = '#78350f';
      ctx.fillRect(0, meadowGroundY + 6, meadowEndX, 10);
      for (let px = 8; px < meadowEndX - 18; px += 22) {
        ctx.fillStyle = px % 44 === 8 ? '#92400e' : '#451a03';
        ctx.fillRect(px, meadowGroundY + 16 + ((px * 7) % 14), 8, 5);
        ctx.fillStyle = '#a16207';
        ctx.fillRect(px + 1, meadowGroundY + 16 + ((px * 7) % 14), 4, 2);
      }
      ctx.fillStyle = '#15803d';
      ctx.fillRect(0, meadowGroundY + 3, meadowEndX, 6);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(0, meadowGroundY, meadowEndX, 5);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(0, meadowGroundY, meadowEndX, 2);
      for (let gx = 4; gx < meadowEndX - 12; gx += 12) {
        ctx.fillStyle = gx % 24 === 4 ? '#4ade80' : '#22c55e';
        ctx.fillRect(gx, meadowGroundY - 3, 2, 3);
      }

      // Baby Chick (Walks to Coop to sleep with zZz, pecks seeds, hops beside Hero!)
      const chickSleeping = chick.state === 'sleep_at_coop' || chick.state === 'nap_meadow';
      const chickWalking = chick.state === 'walk_to_coop' || chick.state === 'walk_to_meadow';
      const chickPeckDip = chick.state === 'peck' ? Math.max(0, Math.sin(time * 8.5)) * 3.5 : 0;
      const chickSleepDrop = chickSleeping ? 3.5 + Math.sin(time * 2.2) * 0.5 : 0;
      ctx.save();
      if (chick.state === 'peck' && chickPeckDip > 0.5) {
        ctx.translate(Math.round(chick.xNorm * W), Math.round(meadowGroundY - 12 + chickPeckDip));
        ctx.rotate(chick.facing === 'right' ? 0.22 : -0.22);
        drawMenuHeroChicken(renderer, ctx, 0, 0, gender, 'baby', skin, time, 0.96, false, false, chick.facing, {
          isMoving: false,
          isBlinking: false,
        });
      } else {
        drawMenuHeroChicken(
          renderer,
          ctx,
          Math.round(chick.xNorm * W),
          Math.round(meadowGroundY - 12 - chick.jumpY + chickSleepDrop),
          gender,
          'baby',
          skin,
          time,
          0.96,
          false,
          false,
          chick.facing,
          {
            isMoving: chickWalking,
            isJumping: chick.state === 'hop_happy',
            isBlinking: chickSleeping,
            walkAnimTimer: chick.walkClock,
          }
        );
      }
      ctx.restore();

      // OUR EXACT IN-GAME ARMORED NORMAL FARM CHICKEN (Gold Armor + Sword & Shield, ZERO COMB HELMET!)
      drawMenuHeroChicken(
        renderer,
        ctx,
        Math.round(hero.xNorm * W),
        Math.round(meadowGroundY - 24 - hero.jumpY),
        gender,
        'adult',
        skin,
        time,
        1.14,
        true,
        true,
        hero.facing,
        {
          isMoving: hero.state === 'patrol',
          isJumping: hero.state === 'hero_hop',
          isAttacking: hero.state === 'sword_flourish',
          isBlocking: hero.state === 'guard',
          walkAnimTimer: hero.walkClock,
        }
      );

      // 7. STORYBOOK MICRO-EFFECTS (zZz sleep bubbles, fish-catch water splashes, hearts, snow puffs, sparkles!)
      drawFxParticles(ctx, fx);

      // Soft ambient volcano embers
      for (let i = 0; i < 8; i++) {
        const ex = Math.round(W * 0.79 + ((i * 29 + Math.sin(time * 0.8 + i) * 6) % (W * 0.2)));
        const ey = Math.round(H * 0.45 - ((i * 23 + time * 10) % (H * 0.43)));
        ctx.fillStyle = i % 2 === 0 ? 'rgba(251, 191, 36, 0.72)' : 'rgba(249, 115, 22, 0.72)';
        ctx.fillRect(ex, ey, 2, 2);
      }

      // Subtle center scrim so the Main Menu stays razor-legible
      const centerSoftScrim = ctx.createRadialGradient(
        W * 0.5,
        H * 0.52,
        W * 0.08,
        W * 0.5,
        H * 0.52,
        W * 0.36
      );
      centerSoftScrim.addColorStop(0, 'rgba(2, 6, 23, 0.28)');
      centerSoftScrim.addColorStop(1, 'rgba(2, 6, 23, 0)');
      ctx.fillStyle = centerSoftScrim;
      ctx.fillRect(0, 0, W, H);

      if (!prefersReducedMotion) {
        animId = window.requestAnimationFrame(drawScene);
      }
    };

    animId = window.requestAnimationFrame(drawScene);

    return () => {
      if (animId !== null) window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', syncCanvasSize);
    };
  }, [gender, skin]);

  return (
    <div
      className="hidden lg:block fixed inset-0 pointer-events-none select-none overflow-hidden z-0 bg-slate-950"
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        className={`w-full h-full object-cover transition-transform duration-[1800ms] ease-out ${
          isIntroActive ? 'scale-[1.06]' : 'scale-100'
        }`}
        style={{ imageRendering: 'pixelated' }}
      />
    </div>
  );
};
