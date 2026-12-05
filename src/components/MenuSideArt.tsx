import React, { useEffect, useRef, useState } from 'react';
import { GameRenderer } from '../game/renderer';
import {
  Camera,
  ChickenGender,
  CockatriceBoss,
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

  // Shaded right half
  ctx.fillStyle = shadowColor;
  ctx.beginPath();
  ctx.moveTo(px - hw, by);
  ctx.lineTo(px, by - h);
  ctx.lineTo(px + hw, by);
  ctx.closePath();
  ctx.fill();

  // Sunlit left facet
  ctx.fillStyle = litColor;
  ctx.beginPath();
  ctx.moveTo(px - hw, by);
  ctx.lineTo(px, by - h);
  ctx.lineTo(px + Math.round(hw * 0.14), by);
  ctx.closePath();
  ctx.fill();

  // Multi-step crisp snow cap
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

  const topCol =
    tint === 'day' ? '#ffffff' : tint === 'golden' ? '#fef3c7' : '#fdba74';
  const midCol =
    tint === 'day' ? '#e2e8f0' : tint === 'golden' ? '#fde68a' : '#f97316';
  const shadeCol =
    tint === 'day' ? '#94a3b8' : tint === 'golden' ? '#f59e0b' : '#9a3412';

  // Soft shaded bottom rim
  ctx.fillStyle = shadeCol;
  ctx.fillRect(rx + Math.round(3 * s), ry + Math.round(6 * s), Math.round(42 * s), Math.round(3 * s));

  // Main cloud body
  ctx.fillStyle = midCol;
  ctx.fillRect(rx, ry + Math.round(1 * s), Math.round(48 * s), Math.round(6 * s));
  ctx.fillRect(rx + Math.round(6 * s), ry - Math.round(5 * s), Math.round(28 * s), Math.round(7 * s));
  ctx.fillRect(rx + Math.round(14 * s), ry - Math.round(10 * s), Math.round(16 * s), Math.round(6 * s));
  ctx.fillRect(rx + Math.round(30 * s), ry - Math.round(3 * s), Math.round(12 * s), Math.round(5 * s));

  // Sunlit top highlights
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
  time: number,
  scale: number,
  withArmor: boolean,
  withSwordAndShield: boolean,
  facing: 'left' | 'right' = 'right'
) {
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
      time,
      skin,
      // Explicitly NO comb helmet on our hero in the main menu background!
      combArmor: 'none',
      isBlocking: withSwordAndShield,
      isMoving: false,
    }
  );

  // Layer the game's real pixel golden body armor ONLY (skipCombHelmet = true!)
  if (withArmor && stage === 'adult') {
    const walkBounce = Math.sin(time * 3.5) * 0.75;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(facing === 'left' ? -scale : scale, scale);
    renderer.drawPixelArmor(ctx, gender, 'adult', 'gold', walkBounce, 21, 22, skin, time, true);
    ctx.restore();
  }
}

/**
 * Clean, spacious, super-detailed single-world pixel-art panoramic background
 * for the PC Main Menu (shown after login on desktop PCs).
 *
 * Designed specifically around the centered menu card so all key landmarks &
 * creatures breathe cleanly in the open left (0%–33%) and right (67%–100%)
 * flanks with zero box clutter, zero overlap, and zero comb helmet on the hero!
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

    const syncCanvasSize = () => {
      const vw = Math.max(1024, window.innerWidth || 1440);
      const vh = Math.max(540, window.innerHeight || 900);
      // Crisp high-detail retro pixel-art virtual resolution (960px wide, pixel-perfect scaling)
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
      const time = prefersReducedMotion ? 1.2 : (now - startTime) / 1000;
      const W = canvas.width;
      const H = canvas.height;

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

      const horizonY = Math.round(H * 0.54);
      const meadowGroundY = Math.round(H * 0.81);
      const waterSurfaceY = Math.round(H * 0.72);
      const seaFloorY = Math.round(H * 0.93);

      // =====================================================================
      // 1. SPACIOUS ATMOSPHERIC SKY (Dawn Blue Left -> Golden Center -> Volcanic Dusk Right)
      // =====================================================================
      // Base vertical daytime-to-horizon sky gradient
      const skyVert = ctx.createLinearGradient(0, 0, 0, horizonY + 40);
      skyVert.addColorStop(0, '#0c4a6e');
      skyVert.addColorStop(0.38, '#0284c7');
      skyVert.addColorStop(0.75, '#7dd3fc');
      skyVert.addColorStop(1, '#fef3c7');
      ctx.fillStyle = skyVert;
      ctx.fillRect(0, 0, W, H);

      // Smooth right-side twilight/volcanic sunset atmosphere wash (blends seamlessly across center)
      const duskOverlay = ctx.createLinearGradient(W * 0.42, 0, W, horizonY + 30);
      duskOverlay.addColorStop(0, 'rgba(30, 27, 75, 0)');
      duskOverlay.addColorStop(0.45, 'rgba(154, 52, 18, 0.36)');
      duskOverlay.addColorStop(0.8, 'rgba(127, 29, 29, 0.68)');
      duskOverlay.addColorStop(1, 'rgba(28, 10, 18, 0.85)');
      ctx.fillStyle = duskOverlay;
      ctx.fillRect(0, 0, W, horizonY + 60);

      // Warm golden sunset horizon glow on center & right
      const horizonGlow = ctx.createLinearGradient(0, horizonY - 95, 0, horizonY + 25);
      horizonGlow.addColorStop(0, 'rgba(251, 191, 36, 0)');
      horizonGlow.addColorStop(0.65, 'rgba(251, 146, 60, 0.24)');
      horizonGlow.addColorStop(1, 'rgba(253, 224, 71, 0.44)');
      ctx.fillStyle = horizonGlow;
      ctx.fillRect(W * 0.28, horizonY - 95, W * 0.72, 120);

      // Subtle golden sunrise sunbeams radiating cleanly behind the center logo & sky
      ctx.save();
      const sunCx = Math.round(W * 0.5);
      const sunCy = Math.round(horizonY - 12);
      for (let i = 0; i < 9; i++) {
        const angle = -Math.PI + 0.22 + i * ((Math.PI - 0.44) / 8) + Math.sin(time * 0.25 + i) * 0.015;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.055)' : 'rgba(254, 249, 195, 0.035)';
        ctx.beginPath();
        ctx.moveTo(sunCx, sunCy);
        ctx.lineTo(sunCx + Math.cos(angle - 0.045) * 420, sunCy + Math.sin(angle - 0.045) * 420);
        ctx.lineTo(sunCx + Math.cos(angle + 0.045) * 420, sunCy + Math.sin(angle + 0.045) * 420);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Delicate twinkling stars in the upper-left alpine sky & upper-right volcanic dusk
      for (let i = 0; i < 28; i++) {
        const isLeftCluster = i < 12;
        const sx = isLeftCluster
          ? Math.round((i * 23 + 14) % (W * 0.26))
          : Math.round(W * 0.72 + ((i * 37 + 19) % (W * 0.27)));
        const sy = Math.round((i * 19 + 10) % (H * 0.22));
        const tw = 0.35 + 0.65 * Math.sin(time * 2.1 + i * 1.4);
        ctx.fillStyle = `rgba(248, 250, 252, ${(tw * 0.75).toFixed(2)})`;
        ctx.fillRect(sx, sy, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
      }

      // Subtle high-altitude Arctic Aurora ribbon in upper-left corner (clean, airy, non-intrusive)
      for (let x = 0; x < Math.round(W * 0.26); x += 4) {
        const fadeOut = Math.max(0, 1 - x / (W * 0.26));
        const wave = Math.sin(x * 0.022 + time * 0.9) * 8 + Math.cos(x * 0.045 - time * 0.5) * 4;
        const ay = Math.round(H * 0.1 + wave);
        ctx.fillStyle = `rgba(52, 211, 153, ${(0.22 * fadeOut).toFixed(2)})`;
        ctx.fillRect(x, ay, 4, 14);
        ctx.fillStyle = `rgba(56, 189, 248, ${(0.16 * fadeOut).toFixed(2)})`;
        ctx.fillRect(x, ay - 6, 4, 8);
      }

      // Crisp drifting pixel cumulus clouds (generously spaced across open sky)
      const c1x = ((68 + time * 4.2) % (W * 0.44)) - 48;
      const c2x = ((210 + time * 3.1) % (W * 0.48)) - 48;
      drawDetailedCloud(ctx, c1x, Math.round(H * 0.17), 1.15, 'day');
      drawDetailedCloud(ctx, c2x, Math.round(H * 0.27), 0.9, 'day');
      drawDetailedCloud(ctx, Math.round(W * 0.64 + Math.sin(time * 0.18) * 14), Math.round(H * 0.16), 1.0, 'golden');
      drawDetailedCloud(ctx, Math.round(W * 0.85 + Math.cos(time * 0.15) * 10), Math.round(H * 0.11), 0.85, 'dusk');

      // =====================================================================
      // 2. FAR BACKGROUND HORIZON LANDMARKS (Arctic Peaks, Pyramids, Volcano)
      // =====================================================================

      // 2A. Far-Left Snow-Capped Arctic Alpine Peaks (World 5 silhouette)
      drawDetailedMountain(ctx, W * 0.05, horizonY + 12, 92, 138, '#64748b', '#334155', '#f8fafc', '#cbd5e1');
      drawDetailedMountain(ctx, W * 0.16, horizonY + 14, 110, 162, '#475569', '#1e293b', '#f8fafc', '#cbd5e1');
      drawDetailedMountain(ctx, W * 0.26, horizonY + 18, 86, 114, '#64748b', '#334155', '#e2e8f0', '#94a3b8');

      // 2B. Distant Emerald Jungle Canopy Silhouette (World 4, softly tucked behind meadow hills)
      ctx.fillStyle = '#065f46';
      for (let x = Math.round(W * 0.22); x < Math.round(W * 0.44); x += 26) {
        const bump = 16 + ((x * 13) % 14);
        ctx.beginPath();
        ctx.arc(x, horizonY + 18, bump, Math.PI, 0);
        ctx.fill();
      }

      // 2C. Distant Golden Desert Dunes & Great Pyramids (World 7, cleanly framed on right horizon)
      // Soft amber desert mountain ridge
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.moveTo(Math.round(W * 0.56), horizonY + 24);
      ctx.quadraticCurveTo(Math.round(W * 0.68), horizonY - 22, Math.round(W * 0.82), horizonY + 18);
      ctx.lineTo(Math.round(W * 0.82), horizonY + 70);
      ctx.lineTo(Math.round(W * 0.56), horizonY + 70);
      ctx.closePath();
      ctx.fill();

      // Two crisp faceted Great Pyramids on the desert ridge
      const drawGreatPyramid = (px: number, py: number, halfW: number, h: number) => {
        // Shaded right facet
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.moveTo(px - halfW, py);
        ctx.lineTo(px, py - h);
        ctx.lineTo(px + halfW, py);
        ctx.closePath();
        ctx.fill();
        // Sunlit golden left facet
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(px - halfW, py);
        ctx.lineTo(px, py - h);
        ctx.lineTo(px + Math.round(halfW * 0.1), py);
        ctx.closePath();
        ctx.fill();
        // Crisp sandstone horizontal course lines
        ctx.fillStyle = 'rgba(120, 53, 15, 0.28)';
        for (let row = 8; row < h - 4; row += 8) {
          const frac = row / h;
          const rw = Math.round(halfW * (1 - frac));
          ctx.fillRect(px - rw, py - row, rw * 2, 1);
        }
        // Golden capstone shimmer
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(px - 2, py - h, 4, 4);
      };
      drawGreatPyramid(Math.round(W * 0.72), horizonY + 16, 48, 62);
      drawGreatPyramid(Math.round(W * 0.79), horizonY + 20, 34, 44);

      // 2D. Far-Right Smoking Obsidian Volcano Peak (World 6 Boss Lair Landmark)
      const volcX = Math.round(W * 0.93);
      const volcBaseY = horizonY + 34;
      const volcH = 148;
      // Rising pixel ash & ember smoke plume above crater
      for (let i = 0; i < 6; i++) {
        const p = (time * 0.35 + i * 0.17) % 1;
        const sx = Math.round(volcX + Math.sin(time + i) * 8 + p * 16);
        const sy = Math.round(volcBaseY - volcH - 8 - p * 54);
        const rad = Math.round(10 + p * 14);
        ctx.fillStyle = `rgba(41, 37, 36, ${(0.52 * (1 - p)).toFixed(2)})`;
        ctx.fillRect(sx - rad, sy - Math.round(rad * 0.55), rad * 2, Math.round(rad * 1.1));
      }
      // Volcano basalt cone with crater flat top
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.moveTo(volcX - 102, volcBaseY);
      ctx.lineTo(volcX - 18, volcBaseY - volcH);
      ctx.lineTo(volcX + 18, volcBaseY - volcH);
      ctx.lineTo(volcX + 102, volcBaseY);
      ctx.closePath();
      ctx.fill();
      // Left sunset rim light on volcano slope
      ctx.fillStyle = '#44403c';
      ctx.beginPath();
      ctx.moveTo(volcX - 102, volcBaseY);
      ctx.lineTo(volcX - 18, volcBaseY - volcH);
      ctx.lineTo(volcX - 4, volcBaseY - volcH);
      ctx.lineTo(volcX - 42, volcBaseY);
      ctx.closePath();
      ctx.fill();
      // Glowing molten lava rim & flowing lava vein
      const lavaPulse = 0.72 + 0.28 * Math.sin(time * 4.0);
      ctx.fillStyle = `rgba(249, 115, 22, ${lavaPulse.toFixed(2)})`;
      ctx.fillRect(volcX - 16, volcBaseY - volcH, 32, 5);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(volcX - 10, volcBaseY - volcH, 20, 2);
      // Thin glowing fissure trickling down slope
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(volcX - 6, volcBaseY - volcH + 5, 4, 16);
      ctx.fillRect(volcX - 8, volcBaseY - volcH + 21, 4, 14);
      ctx.fillRect(volcX - 11, volcBaseY - volcH + 35, 3, 18);

      // =====================================================================
      // 3. OPEN-SKY HEROIC CREATURES (Uncluttered, Plenty of Breathing Room!)
      // =====================================================================

      // 3A. THE EXACT IN-GAME ANCIENT COCKATRICE BOSS soaring in open upper-right twilight sky!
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
        wingAngle: Math.sin(time * 6.5) * 0.44,
        jawOpen: Math.max(0, Math.sin(time * 2.1) * 0.3),
        bittenLandCraters: [],
      };
      const bossBob = Math.sin(time * 2.4) * 5;
      ctx.save();
      ctx.translate(Math.round(W * 0.74), Math.round(H * 0.13 + bossBob));
      ctx.scale(0.54, 0.54);
      renderer.renderCockatrice(cockatriceBoss, zeroCamera, time);
      ctx.restore();

      // 3B. Graceful Desert Falcon gliding cleanly below the Cockatrice over the Pyramids
      ctx.save();
      ctx.translate(
        Math.round(W * 0.69 + Math.sin(time * 1.1) * 14),
        Math.round(H * 0.43 + Math.cos(time * 1.9) * 4)
      );
      renderer.drawFalconSprite(ctx, 48, 30, true, time, 0.76, 0, false, false);
      ctx.restore();

      // =====================================================================
      // 4. MIDGROUND TERRAIN (Rolling Meadow Hills Left + Snow Overlook + Desert Bluff Right)
      // =====================================================================

      // 4A. Upper-Left Snowy Foothill Ledge (Clean home for Pine Trees & Snowshoe Hare!)
      const snowLedgeY = Math.round(H * 0.56);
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

      // Crisp Alpine Pines & Snowshoe Hare resting cleanly on the snowy overlook!
      ctx.save();
      ctx.translate(Math.round(W * 0.04), snowLedgeY - 2);
      renderer.drawPlantSprite(ctx, 'pine_evergreen', time, 0.82, 0);
      ctx.restore();

      ctx.save();
      ctx.translate(Math.round(W * 0.145), snowLedgeY + 4);
      renderer.drawPlantSprite(ctx, 'pine_evergreen', time, 0.72, 1);
      ctx.restore();

      ctx.save();
      ctx.translate(Math.round(W * 0.095), snowLedgeY - 8);
      renderer.drawSnowshoeHareSprite(ctx, time, 0.68, false, 0, false, 'hop');
      ctx.restore();

      // 4B. Sunlit Rolling Emerald Pasture Hills (Left & Center Midground)
      // Back hill layer
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.moveTo(0, horizonY + 48);
      ctx.quadraticCurveTo(W * 0.15, horizonY + 14, W * 0.34, horizonY + 46);
      ctx.quadraticCurveTo(W * 0.5, horizonY + 72, W * 0.65, horizonY + 48);
      ctx.lineTo(W * 0.65, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      // Front sunlit meadow hill
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.moveTo(0, meadowGroundY - 52);
      ctx.quadraticCurveTo(W * 0.14, meadowGroundY - 76, W * 0.32, meadowGroundY - 38);
      ctx.quadraticCurveTo(W * 0.48, meadowGroundY - 8, W * 0.62, meadowGroundY - 28);
      ctx.lineTo(W * 0.62, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      // Subtle sunlit grass highlight ribbon along the rolling hill crest
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.moveTo(0, meadowGroundY - 52);
      ctx.quadraticCurveTo(W * 0.14, meadowGroundY - 76, W * 0.32, meadowGroundY - 38);
      ctx.lineTo(W * 0.32, meadowGroundY - 32);
      ctx.quadraticCurveTo(W * 0.14, meadowGroundY - 68, 0, meadowGroundY - 46);
      ctx.closePath();
      ctx.fill();

      // 4C. Golden Desert Sandstone Cliff Bluff (Mid-Right, cleanly bridging Pyramids & Peckerin Coast)
      const bluffTopY = Math.round(H * 0.63);
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.moveTo(Math.round(W * 0.58), bluffTopY + 12);
      ctx.lineTo(Math.round(W * 0.74), bluffTopY);
      ctx.lineTo(Math.round(W * 0.79), waterSurfaceY + 14);
      ctx.lineTo(Math.round(W * 0.58), waterSurfaceY + 48);
      ctx.closePath();
      ctx.fill();

      // Sunlit golden sand cap on bluff
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(Math.round(W * 0.58), bluffTopY + 12);
      ctx.lineTo(Math.round(W * 0.74), bluffTopY);
      ctx.lineTo(Math.round(W * 0.75), bluffTopY + 9);
      ctx.lineTo(Math.round(W * 0.58), bluffTopY + 21);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(Math.round(W * 0.63), bluffTopY + 3, Math.round(W * 0.11), 3);

      // Single crisp Saguaro Cactus & peaceful Desert Sand Cat on the warm Sandstone Bluff!
      ctx.save();
      ctx.translate(Math.round(W * 0.73), bluffTopY + 2);
      renderer.drawCactusSprite(ctx, time, 0.78, 0, true);
      ctx.restore();

      ctx.save();
      ctx.translate(Math.round(W * 0.69), bluffTopY + 2);
      renderer.drawSandCatSprite(ctx, time, 0.74, false, 0, false, 'walk');
      ctx.restore();

      // =====================================================================
      // 5. RIGHT FOREGROUND: SPARKLING PECKERIN COAST OCEAN (World 8)
      // =====================================================================
      const oceanStartX = Math.round(W * 0.56);
      const oceanGrad = ctx.createLinearGradient(0, waterSurfaceY, 0, H);
      oceanGrad.addColorStop(0, '#0ea5e9');
      oceanGrad.addColorStop(0.28, '#0284c7');
      oceanGrad.addColorStop(0.68, '#0369a1');
      oceanGrad.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(oceanStartX, waterSurfaceY, W - oceanStartX, H - waterSurfaceY);

      // Warm sunset golden shimmer reflections gently rippling across the top water
      for (let row = 0; row < 5; row++) {
        const ry = waterSurfaceY + 8 + row * 9;
        const drift = Math.sin(time * 2.1 + row * 1.3) * 8;
        const rw = Math.max(18, 66 - row * 10);
        ctx.fillStyle = `rgba(253, 224, 71, ${(0.28 - row * 0.045).toFixed(2)})`;
        ctx.fillRect(Math.round(W * 0.82 - rw / 2 + drift), ry, rw, 2);
      }

      // Detailed pixel sandy ocean floor at bottom right
      ctx.fillStyle = '#92400e';
      ctx.fillRect(oceanStartX, seaFloorY, W - oceanStartX, H - seaFloorY);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(oceanStartX, seaFloorY, W - oceanStartX, 5);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(oceanStartX, seaFloorY, W - oceanStartX, 2);

      // Underwater Coastal Kelp & Reef Coral rooted cleanly on the seabed
      for (const kx of [Math.round(W * 0.72), Math.round(W * 0.84), Math.round(W * 0.94)]) {
        ctx.save();
        ctx.translate(kx, seaFloorY + 2);
        renderer.drawPlantSprite(ctx, 'sea_kelp_coral', time, 0.84, kx % 3);
        ctx.restore();
      }

      // Bright Reef Starfish clinging cleanly to the seabed
      ctx.save();
      ctx.translate(Math.round(W * 0.78), seaFloorY - 5);
      renderer.drawStarfishSprite(ctx, time, 0.72, 0);
      ctx.restore();

      // Two colorful tropical coastal fish swimming calmly deep underwater (plenty of blue water!)
      const fishDrift = Math.sin(time * 0.85) * 28;
      ctx.save();
      ctx.translate(Math.round(W * 0.76 + fishDrift), waterSurfaceY + 56 + Math.sin(time * 2.6) * 3);
      renderer.drawSeaFishSprite(ctx, 'clownfish', time, 0.72, fishDrift < 0);
      ctx.restore();

      ctx.save();
      ctx.translate(Math.round(W * 0.88 - fishDrift * 0.8), waterSurfaceY + 74 + Math.cos(time * 2.2) * 3);
      renderer.drawSeaFishSprite(ctx, 'blue_tang', time, 0.68, fishDrift >= 0);
      ctx.restore();

      // Animated pixel turquoise & white sea-foam wave crest across the surface
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(oceanStartX, waterSurfaceY, W - oceanStartX, 3);
      ctx.fillStyle = '#e0f2fe';
      for (let x = oceanStartX; x < W; x += 10) {
        const wy = Math.round(waterSurfaceY + Math.sin(x * 0.055 + time * 2.8) * 2);
        ctx.fillRect(x, wy, 7, 2);
      }

      // Coastal Shark cruising cleanly in the open mid-water gap
      ctx.save();
      ctx.translate(
        Math.round(W * 0.865 + Math.sin(time * 1.1) * 12),
        waterSurfaceY + 14
      );
      renderer.drawSharkSprite(ctx, time, 0.74, true, 0, false);
      ctx.restore();

      // Wooden Adventure Raft bobbing gently on the surface with a resting Coastal Seagull
      const raftX = Math.round(W * 0.775);
      const raftBob = Math.sin(time * 2.6) * 2.5;
      const raftY = Math.round(waterSurfaceY - 2 + raftBob);

      // Raft pixel logs & rope bindings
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
      // Small wooden mast & white-gold pennant flag on raft
      ctx.fillStyle = '#78350f';
      ctx.fillRect(raftX + 10, raftY - 30, 3, 30);
      ctx.fillStyle = '#facc15';
      const flagWave = Math.round(Math.sin(time * 5) * 2);
      ctx.fillRect(raftX + 13, raftY - 29, 14, 7);
      ctx.fillRect(raftX + 25, raftY - 28 + flagWave, 5, 5);

      // Coastal Seagull resting peacefully on the raft bow
      ctx.save();
      ctx.translate(raftX - 14, raftY - 11);
      renderer.drawSeagullSprite(ctx, time, 0.72, false, 0, 'resting_on_raft', false, 'silver_mackerel');
      ctx.restore();

      // Second Coastal Seagull soaring cleanly in the open coastal breeze above
      ctx.save();
      ctx.translate(
        Math.round(W * 0.85 + Math.cos(time * 0.9) * 18),
        Math.round(waterSurfaceY - 68 + Math.sin(time * 2.0) * 4)
      );
      renderer.drawSeagullSprite(ctx, time, 0.68, true, 1, 'flying', false, 'clownfish');
      ctx.restore();

      // Far-Right Faceted Basalt Sea Rock with Golden Treasure Chest & Scarlet Rock Crab!
      const rockX = Math.round(W * 0.945);
      const rockTopY = waterSurfaceY - 20;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(rockX - 38, rockTopY + 10, 76, 32);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(rockX - 34, rockTopY + 2, 68, 28);
      ctx.fillStyle = '#334155';
      ctx.fillRect(rockX - 28, rockTopY, 56, 14);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(rockX - 24, rockTopY, 32, 4);
      // Crisp white sea-foam splashing around rock base
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(rockX - 40, waterSurfaceY + 1, 80, 2);

      // Golden Pixel Treasure Chest on right side of rock
      const chestX = rockX - 2;
      const chestY = rockTopY - 14;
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

      // Scarlet Rock Crab perched cleanly beside the Treasure Chest
      ctx.save();
      ctx.translate(rockX - 18, rockTopY - 5);
      renderer.drawRockCrabSprite(ctx, time, 0.74, 0);
      ctx.restore();

      // =====================================================================
      // 6. LEFT FOREGROUND: SUPER-DETAILED SUNLIT FARM MEADOW & OUR HERO!
      // =====================================================================
      const meadowEndX = Math.round(W * 0.64);

      // Soft sloping green shoreline connecting Meadow smoothly down toward the Coast
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.moveTo(0, meadowGroundY);
      ctx.lineTo(Math.round(W * 0.56), meadowGroundY);
      ctx.quadraticCurveTo(Math.round(W * 0.63), meadowGroundY, Math.round(W * 0.68), H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      // Warm rustic split-rail wooden farm fence behind the meadow
      ctx.fillStyle = '#78350f';
      ctx.fillRect(0, meadowGroundY - 18, Math.round(W * 0.36), 3);
      ctx.fillRect(0, meadowGroundY - 9, Math.round(W * 0.36), 3);
      for (let fx = 10; fx < Math.round(W * 0.36); fx += 24) {
        ctx.fillStyle = '#92400e';
        ctx.fillRect(fx, meadowGroundY - 24, 5, 24);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(fx, meadowGroundY - 24, 2, 24);
      }

      // Lush Meadow Oak Tree framing the far-left edge behind the Coop
      ctx.save();
      ctx.translate(Math.round(W * 0.085), meadowGroundY + 2);
      renderer.drawPlantSprite(ctx, 'meadow_oak_tree', time, 0.96, 1);
      ctx.restore();

      // Sunflowers & Meadow Wildflowers thoughtfully spaced (never blocking the Coop or Hero)
      for (const sx of [Math.round(W * 0.135), Math.round(W * 0.22)]) {
        ctx.save();
        ctx.translate(sx, meadowGroundY + 2);
        renderer.drawPlantSprite(ctx, 'meadow_sunflower', time, 0.84, sx % 3);
        ctx.restore();
      }
      for (const fx of [Math.round(W * 0.115), Math.round(W * 0.195), Math.round(W * 0.315)]) {
        ctx.save();
        ctx.translate(fx, meadowGroundY + 2);
        renderer.drawPlantSprite(ctx, 'grass_wildflower', time, 0.78, fx % 4);
        ctx.restore();
      }

      // Starting Wooden Chicken Coop firmly grounded on far-left meadow!
      ctx.save();
      ctx.translate(Math.round(W * 0.048), meadowGroundY + 2);
      ctx.scale(1.05, 1.05);
      renderer.renderStartingCoop(
        { x: 14, y: 0 },
        zeroCamera,
        time,
        [{ id: 'menu_coop_ground', x: -60, y: 0, width: 220, height: 24, type: 'grass' }]
      );
      ctx.restore();

      // Rich Layered Pixel Farm Soil & Triple-Tone Grass Turf Foreground
      ctx.fillStyle = '#5c2808';
      ctx.fillRect(0, meadowGroundY + 12, meadowEndX, H - (meadowGroundY + 12));
      ctx.fillStyle = '#78350f';
      ctx.fillRect(0, meadowGroundY + 6, meadowEndX, 10);
      // Detailed pixel soil stones & roots
      for (let px = 8; px < meadowEndX - 18; px += 22) {
        ctx.fillStyle = px % 44 === 8 ? '#92400e' : '#451a03';
        ctx.fillRect(px, meadowGroundY + 16 + ((px * 7) % 14), 8, 5);
        ctx.fillStyle = '#a16207';
        ctx.fillRect(px + 1, meadowGroundY + 16 + ((px * 7) % 14), 4, 2);
      }
      // Crisp 3-tone grass edge & pixel tufts
      ctx.fillStyle = '#15803d';
      ctx.fillRect(0, meadowGroundY + 3, meadowEndX, 6);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(0, meadowGroundY, meadowEndX, 5);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(0, meadowGroundY, meadowEndX, 2);
      for (let gx = 4; gx < meadowEndX - 12; gx += 12) {
        const sway = Math.round(Math.sin(time * 2.5 + gx * 0.1) * 1);
        ctx.fillStyle = gx % 24 === 4 ? '#4ade80' : '#22c55e';
        ctx.fillRect(gx + sway, meadowGroundY - 3, 2, 3);
      }

      // Grazing Pasture Sheep & Baby Lamb cleanly spaced in the sunny pasture
      renderer.renderGrazingSheep(Math.round(W * 0.155), meadowGroundY + 1, time, {
        facing: 'right',
        scale: 0.88,
        isLamb: false,
        animOffset: 0.4,
        variantIndex: 0,
      });
      renderer.renderGrazingSheep(Math.round(W * 0.195), meadowGroundY + 1, time + 0.5, {
        facing: 'left',
        scale: 0.78,
        isLamb: true,
        animOffset: 1.2,
        variantIndex: 1,
      });

      // Delicate Butterfly & Honeybee hovering cleanly in open air above the sunflowers
      ctx.save();
      ctx.translate(
        Math.round(W * 0.135 + Math.sin(time * 2.0) * 10),
        Math.round(meadowGroundY - 58 + Math.cos(time * 2.8) * 5)
      );
      renderer.drawButterflySprite(ctx, time, 0.68, 0);
      ctx.restore();

      ctx.save();
      ctx.translate(
        Math.round(W * 0.22 + Math.cos(time * 2.5) * 8),
        Math.round(meadowGroundY - 48 + Math.sin(time * 3.1) * 4)
      );
      renderer.drawHoneybeeSprite(ctx, time, 0.58, 0);
      ctx.restore();

      // Cute Baby Chick walking cheerfully beside our Armored Hero!
      drawMenuHeroChicken(
        renderer,
        ctx,
        Math.round(W * 0.245),
        meadowGroundY - 12,
        gender,
        'baby',
        skin,
        time + 0.4,
        0.96,
        false,
        false,
        'right'
      );

      // OUR EXACT IN-GAME ARMORED NORMAL FARM CHICKEN (Gold Armor + Sword & Shield, ZERO COMB HELMET!)
      drawMenuHeroChicken(
        renderer,
        ctx,
        Math.round(W * 0.285),
        meadowGroundY - 24,
        gender,
        'adult',
        skin,
        time,
        1.14,
        true,
        true,
        'right'
      );

      // =====================================================================
      // 7. AMBIENT ATMOSPHERE PARTICLES (Floating Sun Motes Left & Volcanic Embers Right)
      // =====================================================================
      for (let i = 0; i < 14; i++) {
        // Warm golden pollen motes over sunlit left meadow
        const mx = Math.round(((i * 41 + time * 10 + Math.sin(time + i) * 8) % (W * 0.34)));
        const my = Math.round(H * 0.44 + ((i * 29 + Math.cos(time * 1.1 + i) * 10) % (H * 0.36)));
        ctx.fillStyle = 'rgba(254, 240, 138, 0.68)';
        ctx.fillRect(mx, my, 2, 2);
      }

      for (let i = 0; i < 14; i++) {
        // Glowing volcanic embers rising cleanly over far-right volcano sky
        const ex = Math.round(W * 0.76 + ((i * 29 + Math.sin(time * 1.4 + i) * 10) % (W * 0.23)));
        const ey = Math.round(H * 0.48 - ((i * 23 + time * 20) % (H * 0.46)));
        ctx.fillStyle = i % 2 === 0 ? 'rgba(251, 191, 36, 0.85)' : 'rgba(249, 115, 22, 0.85)';
        ctx.fillRect(ex, ey, 2, 2);
      }

      // Soft warm subtle edge vignette so center UI remains ultra-legible without dimming the art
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
