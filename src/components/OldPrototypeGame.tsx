import React, { useEffect, useRef, useState, useCallback } from 'react';

interface OldPrototypeGameProps {
  soundEnabled: boolean;
  onExit: () => void;
}

interface ProtoRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ProtoCoin {
  x: number;
  y: number;
  taken: boolean;
}

interface ProtoEnemy {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  minX: number;
  maxX: number;
  alive: boolean;
}

interface ProtoSpike {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ProtoLevel {
  name: string;
  note: string;
  worldWidth: number;
  spawnX: number;
  spawnY: number;
  platforms: ProtoRect[];
  coins: Omit<ProtoCoin, 'taken'>[];
  enemies: Omit<ProtoEnemy, 'alive'>[];
  spikes: ProtoSpike[];
  goalX: number;
  goalY: number;
}

const WORLD_H = 420;
const GROUND_Y = 340;
const VIEW_W = 760;
const VIEW_H = 420;

const PROTO_LEVELS: ProtoLevel[] = [
  {
    name: 'TEST_ROOM_01',
    note: 'TODO: draw real chicken art + add sound effects later',
    worldWidth: 1400,
    spawnX: 60,
    spawnY: 280,
    platforms: [
      { x: 0, y: GROUND_Y, w: 540, h: 80 },
      { x: 610, y: GROUND_Y, w: 420, h: 80 },
      { x: 1090, y: GROUND_Y, w: 310, h: 80 },
      { x: 250, y: 265, w: 120, h: 20 },
      { x: 430, y: 220, w: 110, h: 20 },
      { x: 760, y: 255, w: 130, h: 20 },
    ],
    coins: [
      { x: 295, y: 230 },
      { x: 330, y: 230 },
      { x: 475, y: 185 },
      { x: 685, y: 300 },
      { x: 815, y: 220 },
      { x: 930, y: 300 },
    ],
    enemies: [
      { x: 660, y: GROUND_Y - 26, w: 28, h: 26, vx: 65, minX: 625, maxX: 960 },
    ],
    spikes: [
      { x: 390, y: GROUND_Y - 22, w: 26, h: 22 },
      { x: 416, y: GROUND_Y - 22, w: 26, h: 22 },
    ],
    goalX: 1290,
    goalY: GROUND_Y - 84,
  },
  {
    name: 'HOP_TEST_02',
    note: 'TODO: replace red squares with wolf/fox sprites',
    worldWidth: 1620,
    spawnX: 50,
    spawnY: 280,
    platforms: [
      { x: 0, y: GROUND_Y, w: 300, h: 80 },
      { x: 370, y: 290, w: 110, h: 20 },
      { x: 540, y: 245, w: 120, h: 20 },
      { x: 720, y: 280, w: 260, h: 140 },
      { x: 1050, y: 235, w: 110, h: 20 },
      { x: 1220, y: 195, w: 110, h: 20 },
      { x: 1380, y: GROUND_Y, w: 240, h: 80 },
    ],
    coins: [
      { x: 415, y: 255 },
      { x: 590, y: 210 },
      { x: 800, y: 240 },
      { x: 860, y: 240 },
      { x: 1095, y: 200 },
      { x: 1265, y: 160 },
    ],
    enemies: [
      { x: 760, y: 280 - 26, w: 28, h: 26, vx: 80, minX: 730, maxX: 945 },
    ],
    spikes: [
      { x: 190, y: GROUND_Y - 22, w: 26, h: 22 },
      { x: 216, y: GROUND_Y - 22, w: 26, h: 22 },
    ],
    goalX: 1520,
    goalY: GROUND_Y - 84,
  },
  {
    name: 'GOAL_TEST_03',
    note: 'TODO: build levels 4 to 60 + shop + bosses + skins',
    worldWidth: 1760,
    spawnX: 50,
    spawnY: 280,
    platforms: [
      { x: 0, y: GROUND_Y, w: 320, h: 80 },
      { x: 390, y: GROUND_Y, w: 270, h: 80 },
      { x: 720, y: 270, w: 120, h: 20 },
      { x: 900, y: 220, w: 130, h: 20 },
      { x: 1090, y: 270, w: 120, h: 20 },
      { x: 1270, y: GROUND_Y, w: 490, h: 80 },
    ],
    coins: [
      { x: 455, y: 300 },
      { x: 525, y: 300 },
      { x: 770, y: 230 },
      { x: 955, y: 180 },
      { x: 1140, y: 230 },
      { x: 1380, y: 300 },
      { x: 1460, y: 300 },
    ],
    enemies: [
      { x: 410, y: GROUND_Y - 26, w: 28, h: 26, vx: 75, minX: 400, maxX: 625 },
      { x: 1310, y: GROUND_Y - 26, w: 28, h: 26, vx: 95, minX: 1280, maxX: 1580 },
    ],
    spikes: [
      { x: 175, y: GROUND_Y - 22, w: 26, h: 22 },
      { x: 1480, y: GROUND_Y - 22, w: 26, h: 22 },
    ],
    goalX: 1660,
    goalY: GROUND_Y - 84,
  },
];

function playBeep(enabled: boolean, freq: number, duration: number, endFreq?: number, vol = 0.08) {
  if (!enabled) return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (endFreq !== undefined) {
      osc.frequency.linearRampToValueAtTime(endFreq, ctx.currentTime + duration);
    }
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, Math.ceil(duration * 1000) + 60);
  } catch {
    // Ignore audio errors on restricted devices
  }
}

export const OldPrototypeGame: React.FC<OldPrototypeGameProps> = ({ soundEnabled, onExit }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [levelIdx, setLevelIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [deaths, setDeaths] = useState(0);
  const [status, setStatus] = useState<'playing' | 'won'>('playing');

  const keysRef = useRef({ left: false, right: false, jump: false });
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const stateRef = useRef<{
    levelIdx: number;
    score: number;
    deaths: number;
    status: 'playing' | 'won';
    px: number;
    py: number;
    vx: number;
    vy: number;
    pw: number;
    ph: number;
    grounded: boolean;
    facing: 1 | -1;
    camX: number;
    t: number;
    coins: ProtoCoin[];
    enemies: ProtoEnemy[];
    flashTimer: number;
    bannerText: string;
    bannerTimer: number;
  }>({
    levelIdx: 0,
    score: 0,
    deaths: 0,
    status: 'playing',
    px: PROTO_LEVELS[0].spawnX,
    py: PROTO_LEVELS[0].spawnY,
    vx: 0,
    vy: 0,
    pw: 28,
    ph: 28,
    grounded: false,
    facing: 1,
    camX: 0,
    t: 0,
    coins: PROTO_LEVELS[0].coins.map(c => ({ ...c, taken: false })),
    enemies: PROTO_LEVELS[0].enemies.map(e => ({ ...e, alive: true })),
    flashTimer: 0,
    bannerText: 'BUILD v0.1.0-alpha',
    bannerTimer: 2.2,
  });

  const loadProtoLevel = useCallback((idx: number, resetScore = false) => {
    const lvl = PROTO_LEVELS[idx];
    const s = stateRef.current;
    s.levelIdx = idx;
    s.px = lvl.spawnX;
    s.py = lvl.spawnY;
    s.vx = 0;
    s.vy = 0;
    s.grounded = false;
    s.facing = 1;
    s.camX = 0;
    s.coins = lvl.coins.map(c => ({ ...c, taken: false }));
    s.enemies = lvl.enemies.map(e => ({ ...e, alive: true }));
    s.status = 'playing';
    s.bannerText = lvl.name;
    s.bannerTimer = 1.6;
    if (resetScore) {
      s.score = 0;
      s.deaths = 0;
      setScore(0);
      setDeaths(0);
    }
    setLevelIdx(idx);
    setStatus('playing');
  }, []);

  const triggerDeath = useCallback(() => {
    const s = stateRef.current;
    const lvl = PROTO_LEVELS[s.levelIdx];
    playBeep(soundEnabledRef.current, 240, 0.22, 95, 0.09);
    s.deaths += 1;
    setDeaths(s.deaths);
    s.px = lvl.spawnX;
    s.py = lvl.spawnY;
    s.vx = 0;
    s.vy = 0;
    s.camX = 0;
    s.flashTimer = 0.22;
    s.bannerText = 'OOPS! RESPAWN';
    s.bannerTimer = 1.0;
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keysRef.current.left = true;
      if (k === 'arrowright' || k === 'd') keysRef.current.right = true;
      if (k === 'arrowup' || k === 'w' || k === ' ') {
        e.preventDefault();
        keysRef.current.jump = true;
      }
      if (k === 'r') {
        loadProtoLevel(stateRef.current.levelIdx);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keysRef.current.left = false;
      if (k === 'arrowright' || k === 'd') keysRef.current.right = false;
      if (k === 'arrowup' || k === 'w' || k === ' ') keysRef.current.jump = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [loadProtoLevel]);

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;
      const lvl = PROTO_LEVELS[s.levelIdx];
      s.t += dt;
      if (s.flashTimer > 0) s.flashTimer = Math.max(0, s.flashTimer - dt);
      if (s.bannerTimer > 0) s.bannerTimer = Math.max(0, s.bannerTimer - dt);

      if (s.status === 'playing') {
        // Basic horizontal movement
        const moveSpeed = 220;
        if (keysRef.current.left && !keysRef.current.right) {
          s.vx = -moveSpeed;
          s.facing = -1;
        } else if (keysRef.current.right && !keysRef.current.left) {
          s.vx = moveSpeed;
          s.facing = 1;
        } else {
          s.vx *= 0.72;
          if (Math.abs(s.vx) < 4) s.vx = 0;
        }

        // Basic jump
        if (keysRef.current.jump && s.grounded) {
          s.vy = -440;
          s.grounded = false;
          playBeep(soundEnabledRef.current, 290, 0.11, 520, 0.06);
        }

        // Gravity
        s.vy = Math.min(620, s.vy + 1080 * dt);

        // Move X & resolve platform sides
        s.px += s.vx * dt;
        if (s.px < 0) s.px = 0;
        if (s.px + s.pw > lvl.worldWidth) s.px = lvl.worldWidth - s.pw;
        for (const p of lvl.platforms) {
          if (s.px < p.x + p.w && s.px + s.pw > p.x && s.py < p.y + p.h && s.py + s.ph > p.y) {
            if (s.vx > 0) s.px = p.x - s.pw;
            else if (s.vx < 0) s.px = p.x + p.w;
          }
        }

        // Move Y & resolve top/bottom
        const prevBottom = s.py + s.ph;
        s.py += s.vy * dt;
        s.grounded = false;
        for (const p of lvl.platforms) {
          if (s.px < p.x + p.w && s.px + s.pw > p.x && s.py < p.y + p.h && s.py + s.ph > p.y) {
            if (s.vy >= 0 && prevBottom <= p.y + 12) {
              s.py = p.y - s.ph;
              s.vy = 0;
              s.grounded = true;
            } else if (s.vy < 0) {
              s.py = p.y + p.h;
              s.vy = 0;
            }
          }
        }

        // Fall out of world
        if (s.py > WORLD_H + 50) {
          triggerDeath();
        }

        // Coins
        for (const c of s.coins) {
          if (c.taken) continue;
          if (s.px < c.x + 18 && s.px + s.pw > c.x && s.py < c.y + 18 && s.py + s.ph > c.y) {
            c.taken = true;
            s.score += 10;
            setScore(s.score);
            playBeep(soundEnabledRef.current, 660, 0.09, 980, 0.06);
          }
        }

        // Spikes
        for (const sp of lvl.spikes) {
          if (
            s.px + 4 < sp.x + sp.w - 4 &&
            s.px + s.pw - 4 > sp.x + 4 &&
            s.py + 4 < sp.y + sp.h &&
            s.py + s.ph > sp.y + 6
          ) {
            triggerDeath();
          }
        }

        // Enemies (stomp from above or respawn)
        for (const e of s.enemies) {
          if (!e.alive) continue;
          e.x += e.vx * dt;
          if (e.x < e.minX) {
            e.x = e.minX;
            e.vx = Math.abs(e.vx);
          } else if (e.x + e.w > e.maxX) {
            e.x = e.maxX - e.w;
            e.vx = -Math.abs(e.vx);
          }
          if (s.px < e.x + e.w && s.px + s.pw > e.x && s.py < e.y + e.h && s.py + s.ph > e.y) {
            if (s.vy > 0 && s.py + s.ph - s.vy * dt <= e.y + 12) {
              e.alive = false;
              s.vy = -300;
              s.score += 25;
              setScore(s.score);
              playBeep(soundEnabledRef.current, 420, 0.1, 180, 0.08);
            } else {
              triggerDeath();
            }
          }
        }

        // Goal flag
        if (
          s.px + s.pw > lvl.goalX - 8 &&
          s.px < lvl.goalX + 34 &&
          s.py + s.ph > lvl.goalY
        ) {
          playBeep(soundEnabledRef.current, 523, 0.12, 784, 0.08);
          if (s.levelIdx + 1 < PROTO_LEVELS.length) {
            loadProtoLevel(s.levelIdx + 1);
          } else {
            s.status = 'won';
            setStatus('won');
          }
        }

        // Camera follow (simple instant lerp)
        const targetCam = Math.max(0, Math.min(lvl.worldWidth - VIEW_W, s.px - VIEW_W * 0.35));
        s.camX += (targetCam - s.camX) * Math.min(1, dt * 8);
      }

      // Render raw early-prototype visuals!
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Flat plain sky blue
          ctx.fillStyle = s.flashTimer > 0 ? '#fecaca' : '#87ceeb';
          ctx.fillRect(0, 0, VIEW_W, VIEW_H);

          // Crude white box clouds (no shading!)
          ctx.fillStyle = '#ffffff';
          for (let i = 0; i < 6; i++) {
            const cx = ((i * 220 - s.camX * 0.25) % (VIEW_W + 240) + (VIEW_W + 240)) % (VIEW_W + 240) - 120;
            const cy = 42 + (i % 2) * 34;
            ctx.fillRect(Math.round(cx), cy, 68, 22);
            ctx.fillRect(Math.round(cx) + 14, cy - 12, 40, 14);
          }

          ctx.save();
          ctx.translate(-Math.round(s.camX), 0);

          // Crude flat platforms (solid brown + solid green top strip)
          for (const p of lvl.platforms) {
            ctx.fillStyle = '#7c4a1e';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.fillStyle = '#38a138';
            ctx.fillRect(p.x, p.y, p.w, Math.min(12, p.h));
            ctx.strokeStyle = '#1f2937';
            ctx.lineWidth = 2;
            ctx.strokeRect(p.x, p.y, p.w, p.h);
          }

          // Flat gray triangle spikes
          for (const sp of lvl.spikes) {
            ctx.fillStyle = '#9ca3af';
            ctx.strokeStyle = '#111827';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(sp.x, sp.y + sp.h);
            ctx.lineTo(sp.x + sp.w / 2, sp.y);
            ctx.lineTo(sp.x + sp.w, sp.y + sp.h);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }

          // Simple yellow square coins
          for (const c of s.coins) {
            if (c.taken) continue;
            const bob = Math.sin(s.t * 5 + c.x * 0.05) * 4;
            ctx.fillStyle = '#facc15';
            ctx.fillRect(c.x, c.y + bob, 16, 16);
            ctx.strokeStyle = '#854d0e';
            ctx.lineWidth = 2;
            ctx.strokeRect(c.x, c.y + bob, 16, 16);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(c.x + 5, c.y + bob + 4, 6, 8);
          }

          // Simple red box patrol enemies ("enemy_box")
          for (const e of s.enemies) {
            if (!e.alive) continue;
            ctx.fillStyle = '#dc2626';
            ctx.fillRect(e.x, e.y, e.w, e.h);
            ctx.strokeStyle = '#450a0a';
            ctx.lineWidth = 2;
            ctx.strokeRect(e.x, e.y, e.w, e.h);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(e.x + 5, e.y + 7, 6, 6);
            ctx.fillRect(e.x + 17, e.y + 7, 6, 6);
            ctx.fillStyle = '#000000';
            ctx.fillRect(e.x + (e.vx > 0 ? 8 : 5), e.y + 9, 3, 3);
            ctx.fillRect(e.x + (e.vx > 0 ? 20 : 17), e.y + 9, 3, 3);
          }

          // Basic green striped GOAL flag
          ctx.fillStyle = '#4b5563';
          ctx.fillRect(lvl.goalX, lvl.goalY, 6, 84);
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(lvl.goalX + 6, lvl.goalY + 4, 34, 24);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(lvl.goalX + 6, lvl.goalY + 12, 34, 8);
          ctx.strokeStyle = '#14532d';
          ctx.lineWidth = 2;
          ctx.strokeRect(lvl.goalX + 6, lvl.goalY + 4, 34, 24);
          ctx.fillStyle = '#111827';
          ctx.font = 'bold 9px monospace';
          ctx.fillText('GOAL', lvl.goalX + 10, lvl.goalY + 19);

          // The iconic v0.1 blocky square yellow chicken!
          const px = Math.round(s.px);
          const py = Math.round(s.py);
          // Little stick legs
          const legOffset = s.grounded && Math.abs(s.vx) > 20 ? Math.sin(s.t * 18) * 4 : 0;
          ctx.fillStyle = '#f97316';
          ctx.fillRect(px + 6 + legOffset, py + s.ph - 2, 4, 6);
          ctx.fillRect(px + 18 - legOffset, py + s.ph - 2, 4, 6);
          // Square yellow body
          ctx.fillStyle = '#fde047';
          ctx.fillRect(px, py, s.pw, s.ph - 2);
          ctx.strokeStyle = '#713f12';
          ctx.lineWidth = 2;
          ctx.strokeRect(px, py, s.pw, s.ph - 2);
          // Tiny red rectangle comb
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(px + 8, py - 6, 12, 6);
          // Simple wing rectangle
          ctx.fillStyle = '#eab308';
          ctx.fillRect(s.facing === 1 ? px + 3 : px + 15, py + 11, 10, 8);
          // Black pixel eyes
          ctx.fillStyle = '#000000';
          ctx.fillRect(s.facing === 1 ? px + 17 : px + 6, py + 7, 4, 4);
          // Simple orange triangle beak
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          if (s.facing === 1) {
            ctx.moveTo(px + s.pw, py + 10);
            ctx.lineTo(px + s.pw + 9, py + 14);
            ctx.lineTo(px + s.pw, py + 18);
          } else {
            ctx.moveTo(px, py + 10);
            ctx.lineTo(px - 9, py + 14);
            ctx.lineTo(px, py + 18);
          }
          ctx.closePath();
          ctx.fill();

          ctx.restore();

          // Crude top-left developer note
          ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
          ctx.fillRect(10, 10, 390, 22);
          ctx.fillStyle = '#fef08a';
          ctx.font = 'bold 11px monospace';
          ctx.fillText(`// ${lvl.note}`, 16, 25);

          // Level / respawn banner
          if (s.bannerTimer > 0) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
            ctx.fillRect(VIEW_W / 2 - 120, 56, 240, 30);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 14px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(s.bannerText, VIEW_W / 2, 76);
            ctx.textAlign = 'left';
          }
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [loadProtoLevel, triggerDeath]);

  return (
    <div className="fixed inset-0 z-[70] bg-neutral-900 flex flex-col items-center justify-center pt-14 px-2 pb-2 sm:px-4 sm:pb-4 select-none font-mono">
      {/* Pinned Top Bar to leave the old version and return to the current game */}
      <div className="fixed top-0 inset-x-0 z-[75] flex items-center justify-between gap-2 bg-neutral-950/95 border-b-2 border-amber-400 px-3 py-2 shadow-[0_2px_12px_rgba(0,0,0,0.6)]">
        <span className="text-[11px] sm:text-xs font-bold text-neutral-300 truncate">
          OLD VERSION · <span className="text-yellow-300">CHICK JUMPERS v0.1</span>
        </span>
        <button
          type="button"
          onClick={onExit}
          className="px-3 py-1.5 bg-gradient-to-r from-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 border-2 border-amber-700 text-neutral-950 text-[11px] sm:text-xs font-bold shadow-[0_2px_0_#78350f] active:translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          ← BACK TO CURRENT GAME
        </button>
      </div>

      {/* Raw v0.1 Stats Bar */}
      <div className="w-full max-w-[780px] flex flex-wrap items-center justify-between gap-2 bg-neutral-800 border-2 border-neutral-500 px-3 py-2 mb-2 text-xs text-white">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-bold text-yellow-300">CHICK JUMPERS v0.1</span>
          <span className="text-neutral-300">ROOM: {levelIdx + 1}/{PROTO_LEVELS.length}</span>
          <span className="text-lime-300">SCORE: {score}</span>
          <span className="text-rose-300">RESPAWNS: {deaths}</span>
        </div>
        <button
          type="button"
          onClick={() => loadProtoLevel(levelIdx)}
          className="px-2.5 py-1 bg-neutral-700 hover:bg-neutral-600 border border-neutral-400 text-white text-[11px] font-bold cursor-pointer"
        >
          RESET
        </button>
      </div>

      {/* Prototype Canvas */}
      <div className="relative w-full max-w-[780px] border-4 border-neutral-400 bg-black overflow-hidden">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          className="w-full h-auto block"
          style={{ imageRendering: 'pixelated' }}
        />

        {status === 'won' && (
          <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center text-center p-6">
            <p className="text-yellow-300 font-bold text-lg sm:text-xl mb-2">
              PROTOTYPE COMPLETE!
            </p>
            <p className="text-neutral-200 text-xs sm:text-sm mb-1">
              Final Score: {score} · Respawns: {deaths}
            </p>
            <p className="text-neutral-400 text-[11px] mb-5">
              (Level 4, bosses, shop, skins, biomes &amp; emotes were not built yet!)
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => loadProtoLevel(0, true)}
                className="px-4 py-2 bg-neutral-200 hover:bg-white text-neutral-950 font-bold text-xs border-2 border-neutral-500 cursor-pointer"
              >
                REPLAY v0.1
              </button>
              <button
                type="button"
                onClick={onExit}
                className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-xs border-2 border-amber-700 cursor-pointer"
              >
                RETURN TO PRESENT DAY
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Simple old-school controls hint + touch buttons */}
      <div className="w-full max-w-[780px] mt-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={() => { keysRef.current.left = true; }}
            onPointerUp={() => { keysRef.current.left = false; }}
            onPointerLeave={() => { keysRef.current.left = false; }}
            className="w-12 h-10 bg-neutral-700 active:bg-neutral-500 border-2 border-neutral-400 text-white font-bold text-sm cursor-pointer"
          >
            ◀
          </button>
          <button
            type="button"
            onPointerDown={() => { keysRef.current.right = true; }}
            onPointerUp={() => { keysRef.current.right = false; }}
            onPointerLeave={() => { keysRef.current.right = false; }}
            className="w-12 h-10 bg-neutral-700 active:bg-neutral-500 border-2 border-neutral-400 text-white font-bold text-sm cursor-pointer"
          >
            ▶
          </button>
        </div>
        <span className="hidden sm:inline text-[11px] text-neutral-400">
          Move: A/D or Arrows · Jump: W / Up / Space · Reset: R
        </span>
        <button
          type="button"
          onPointerDown={() => { keysRef.current.jump = true; }}
          onPointerUp={() => { keysRef.current.jump = false; }}
          onPointerLeave={() => { keysRef.current.jump = false; }}
          className="px-5 h-10 bg-neutral-700 active:bg-neutral-500 border-2 border-neutral-400 text-yellow-200 font-bold text-xs cursor-pointer"
        >
          JUMP
        </button>
      </div>
    </div>
  );
};
