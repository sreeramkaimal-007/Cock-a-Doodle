import React, { useEffect, useRef, useState, useCallback } from 'react';
import { X, Clock, Coins, Sparkles, ArrowDownToLine } from 'lucide-react';
import { BobbyEarningsState, BobbyPelletType, SaveData } from '../game/types';
import {
  BOBBY_PELLET_LIST,
  BOBBY_PELLET_MAP,
  BOBBY_LINES,
  formatRestockCountdown,
  pickBobbyLine,
  refreshBobbyRestock,
  rollPelletReward,
} from '../game/bobby';
import { audio } from '../game/audio';

interface BobbyEarningsModalProps {
  saveData: SaveData;
  onReturnToMenu: () => void;
  onBuyPellet: (type: BobbyPelletType, mode: 'one' | 'all') => { bought: number; reason?: 'no_stock' | 'no_coins' };
  onConsumeOwnedPellet: (type: BobbyPelletType) => boolean;
  onAwardBobbyCoins: (type: BobbyPelletType, coins: number) => void;
  onCheckRestock: () => boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'pellet' | 'crumb' | 'coin' | 'sparkle' | 'dust';
}

interface FloatingLabel {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface DragState {
  type: BobbyPelletType;
  x: number;
  y: number;
  overBowl: boolean;
}

interface ActiveFeed {
  type: BobbyPelletType;
  startedAt: number;
  pourMs: number;
  eatMs: number;
  reward: number;
  rewarded: boolean;
  lastChompAt: number;
}

type BobbyChairPhase = 'seated' | 'leaving' | 'away' | 'returning';

interface ChairAnimState {
  phase: BobbyChairPhase;
  startedAt: number;
  pendingLeaveAt: number | null;
  lastDustAt: number;
}

const LEAVE_ANIM_MS = 1850;
const RETURN_ANIM_MS = 1900;

function getBobbyTotals(state: BobbyEarningsState): { totalStock: number; totalOwned: number; isSoldOutEmpty: boolean } {
  const totalStock = (state.stock.regular || 0) + (state.stock.exotic || 0) + (state.stock.enchanting || 0);
  const totalOwned = (state.owned.regular || 0) + (state.owned.exotic || 0) + (state.owned.enchanting || 0);
  return { totalStock, totalOwned, isSoldOutEmpty: totalStock === 0 && totalOwned === 0 };
}

const PelletBagIcon: React.FC<{ type: BobbyPelletType; className?: string }> = ({ type, className = 'w-12 h-12' }) => {
  const spec = BOBBY_PELLET_MAP[type];
  return (
    <svg viewBox="0 0 48 48" className={className} style={{ imageRendering: 'pixelated' }} aria-hidden="true">
      {/* Crimp top of bag */}
      <path d="M13 6 L35 6 L33 12 L15 12 Z" fill={spec.bagSecondary} stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="16" y="7.5" width="16" height="2.2" fill={spec.bagLabel} opacity="0.6" />
      {/* Main puffed bag body */}
      <path
        d="M14 12 L34 12 L39 40 C39 42.5 36.5 44 33 44 L15 44 C11.5 44 9 42.5 9 40 Z"
        fill={spec.bagPrimary}
        stroke="#0f172a"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Side shade */}
      <path d="M31 13 L33.5 13 L37.5 39.5 C37.5 41.2 35.8 42.4 33 42.4 L30 42.4 Z" fill={spec.bagSecondary} opacity="0.6" />
      {/* Label band */}
      <rect x="12.5" y="19" width="23" height="15" rx="2" fill={spec.bagLabel} stroke="#0f172a" strokeWidth="2" />
      {/* Pellet dots emblem inside label */}
      <circle cx="20" cy="26.5" r="3" fill={spec.pelletColors[0]} stroke="#0f172a" strokeWidth="1.2" />
      <circle cx="27.5" cy="24.5" r="2.7" fill={spec.pelletColors[1] || spec.pelletColors[0]} stroke="#0f172a" strokeWidth="1.2" />
      <circle cx="24.5" cy="29.5" r="2.7" fill={spec.pelletColors[2] || spec.pelletColors[0]} stroke="#0f172a" strokeWidth="1.2" />
      {/* Highlight strip */}
      <path d="M14 14 L17 14 L13.5 38 L11.5 38 Z" fill="#ffffff" opacity="0.28" />
      {/* Enchanting star glint */}
      {type === 'enchanting' && (
        <path d="M34 13 L35.5 16 L38.5 17.5 L35.5 19 L34 22 L32.5 19 L29.5 17.5 L32.5 16 Z" fill="#fde047" stroke="#0f172a" strokeWidth="1" />
      )}
    </svg>
  );
};

export const BobbyEarningsModal: React.FC<BobbyEarningsModalProps> = ({
  saveData,
  onReturnToMenu,
  onBuyPellet,
  onConsumeOwnedPellet,
  onAwardBobbyCoins,
  onCheckRestock,
}) => {
  const bobbyState: BobbyEarningsState = saveData.bobbyState || {
    stock: { regular: 5, exotic: 3, enchanting: 0 },
    owned: { regular: 0, exotic: 0, enchanting: 0 },
    nextRestockAt: Date.now() + 2 * 60 * 60 * 1000,
    totalFed: 0,
    totalEarned: 0,
  };

  const initialNormalized = refreshBobbyRestock(bobbyState, Date.now()).state;
  const initialSoldOutEmpty = getBobbyTotals(initialNormalized).isSoldOutEmpty;

  const [nowTs, setNowTs] = useState<number>(() => Date.now());
  const [chairPhase, setChairPhase] = useState<BobbyChairPhase>(() => (initialSoldOutEmpty ? 'away' : 'seated'));
  const [speechText, setSpeechText] = useState<string>(() =>
    initialSoldOutEmpty ? pickBobbyLine(BOBBY_LINES.leaving) : pickBobbyLine(BOBBY_LINES.welcome)
  );
  const [speechMood, setSpeechMood] = useState<'normal' | 'happy' | 'rare' | 'warn'>(() =>
    initialSoldOutEmpty ? 'warn' : 'normal'
  );
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [feedProgress, setFeedProgress] = useState<number>(0);
  const [activeFeedType, setActiveFeedType] = useState<BobbyPelletType | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneWrapRef = useRef<HTMLDivElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const labelsRef = useRef<FloatingLabel[]>([]);
  const activeFeedRef = useRef<ActiveFeed | null>(null);
  const activeFeedTypeRef = useRef<BobbyPelletType | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const happyUntilRef = useRef<number>(0);
  const lastIdleLineAtRef = useRef<number>(Date.now());
  const bobbyStateRef = useRef<BobbyEarningsState>(bobbyState);
  bobbyStateRef.current = bobbyState;
  const chairAnimRef = useRef<ChairAnimState>({
    phase: initialSoldOutEmpty ? 'away' : 'seated',
    startedAt: 0,
    pendingLeaveAt: null,
    lastDustAt: 0,
  });
  const onAwardRef = useRef(onAwardBobbyCoins);
  onAwardRef.current = onAwardBobbyCoins;
  const onCheckRestockRef = useRef(onCheckRestock);
  onCheckRestockRef.current = onCheckRestock;

  const triggerBobbyLeave = useCallback((nowPerf: number) => {
    chairAnimRef.current = {
      phase: 'leaving',
      startedAt: nowPerf,
      pendingLeaveAt: null,
      lastDustAt: nowPerf,
    };
    setChairPhase('leaving');
    setSpeechMood('warn');
    setSpeechText(pickBobbyLine(BOBBY_LINES.leaving));
    lastIdleLineAtRef.current = Date.now();
    // Little cushion puff burst as Bobby hops up
    for (let i = 0; i < 8; i++) {
      particlesRef.current.push({
        x: 320 + (Math.random() - 0.5) * 90,
        y: 196 + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 85,
        vy: -30 - Math.random() * 45,
        size: 5 + Math.random() * 4,
        color: i % 2 === 0 ? '#fef3c7' : '#e2e8f0',
        life: 0.55,
        maxLife: 0.55,
        kind: 'dust',
      });
    }
  }, []);

  const triggerBobbyReturn = useCallback((nowPerf: number) => {
    chairAnimRef.current = {
      phase: 'returning',
      startedAt: nowPerf,
      pendingLeaveAt: null,
      lastDustAt: nowPerf,
    };
    setChairPhase('returning');
    setSpeechMood('happy');
    setSpeechText(pickBobbyLine(BOBBY_LINES.returning));
    lastIdleLineAtRef.current = Date.now();
    audio.playPowerUp();
  }, []);

  // Keep dragRef mirrored for zero-lag canvas rendering
  useEffect(() => {
    dragRef.current = dragState;
  }, [dragState]);

  // Pay out any in-progress bowl immediately if player closes the modal mid-bite
  useEffect(() => {
    return () => {
      const f = activeFeedRef.current;
      if (f && !f.rewarded) {
        f.rewarded = true;
        onAwardRef.current(f.type, f.reward);
      }
    };
  }, []);

  // Check if restock just arrived while mounting
  useEffect(() => {
    if (onCheckRestockRef.current()) {
      const totals = getBobbyTotals(bobbyStateRef.current);
      if (chairAnimRef.current.phase === 'away' || chairAnimRef.current.phase === 'leaving' || totals.isSoldOutEmpty) {
        triggerBobbyReturn(performance.now());
      } else {
        setSpeechText(pickBobbyLine(BOBBY_LINES.restocked));
        setSpeechMood('rare');
        audio.playCoin();
      }
    }
  }, [triggerBobbyReturn]);

  // 1-second restock countdown + auto-restock trigger
  useEffect(() => {
    const id = window.setInterval(() => {
      const t = Date.now();
      setNowTs(t);
      if (onCheckRestockRef.current()) {
        if (chairAnimRef.current.phase === 'away' || chairAnimRef.current.phase === 'leaving') {
          triggerBobbyReturn(performance.now());
        } else {
          chairAnimRef.current.pendingLeaveAt = null;
          setSpeechText(pickBobbyLine(BOBBY_LINES.restocked));
          setSpeechMood('rare');
          audio.playCoin();
        }
      } else if (
        chairAnimRef.current.phase === 'seated' &&
        !chairAnimRef.current.pendingLeaveAt &&
        !activeFeedRef.current &&
        !dragRef.current &&
        t - lastIdleLineAtRef.current > 9500
      ) {
        lastIdleLineAtRef.current = t;
        setSpeechText(pickBobbyLine(BOBBY_LINES.idle));
        setSpeechMood('normal');
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [triggerBobbyReturn]);

  // Normalized bowl geometry inside logical 640×310 scene
  const SCENE_W = 640;
  const SCENE_H = 310;
  const BOWL_CX = 320;
  const BOWL_CY = 228;

  const isPointOverBowl = useCallback((clientX: number, clientY: number): boolean => {
    const wrap = sceneWrapRef.current;
    if (!wrap) return false;
    const rect = wrap.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const lx = ((clientX - rect.left) / rect.width) * SCENE_W;
    const ly = ((clientY - rect.top) / rect.height) * SCENE_H;
    // Generous forgiving drop zone over the bowl and surrounding table center
    return lx >= BOWL_CX - 125 && lx <= BOWL_CX + 125 && ly >= 115 && ly <= 295;
  }, []);

  const spawnPourParticles = useCallback((type: BobbyPelletType, count: number) => {
    const spec = BOBBY_PELLET_MAP[type];
    for (let i = 0; i < count; i++) {
      particlesRef.current.push({
        x: BOWL_CX + (Math.random() - 0.5) * 34,
        y: BOWL_CY - 82 - Math.random() * 26,
        vx: (Math.random() - 0.5) * 48,
        vy: 60 + Math.random() * 75,
        size: type === 'enchanting' ? 4.5 : 3.8,
        color: spec.pelletColors[i % spec.pelletColors.length],
        life: 0.65,
        maxLife: 0.65,
        kind: 'pellet',
      });
    }
  }, []);

  const spawnChompCrumbs = useCallback((type: BobbyPelletType) => {
    const spec = BOBBY_PELLET_MAP[type];
    for (let i = 0; i < 6; i++) {
      particlesRef.current.push({
        x: BOWL_CX + (Math.random() - 0.5) * 38,
        y: BOWL_CY - 12,
        vx: (Math.random() - 0.5) * 120,
        vy: -55 - Math.random() * 75,
        size: 3 + Math.random() * 2.2,
        color: spec.pelletColors[i % spec.pelletColors.length],
        life: 0.52,
        maxLife: 0.52,
        kind: type === 'enchanting' && i % 2 === 0 ? 'sparkle' : 'crumb',
      });
    }
  }, []);

  const spawnPayoutCelebration = useCallback((type: BobbyPelletType, coins: number) => {
    const count = type === 'enchanting' ? 28 : type === 'exotic' ? 16 : 10;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI + Math.random() * Math.PI;
      const spd = 75 + Math.random() * 145;
      particlesRef.current.push({
        x: 320 + (Math.random() - 0.5) * 60,
        y: 162,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 45,
        size: 5 + Math.random() * 2.5,
        color: type === 'enchanting' && i % 3 === 0 ? '#c084fc' : i % 2 === 0 ? '#fde047' : '#f59e0b',
        life: 0.95 + Math.random() * 0.35,
        maxLife: 1.3,
        kind: 'coin',
      });
    }
    labelsRef.current.push({
      x: 320,
      y: 132,
      vy: -54,
      text: `+${coins} COINS!`,
      color: type === 'enchanting' ? '#fef08a' : type === 'exotic' ? '#67e8f9' : '#fde047',
      life: 1.55,
      maxLife: 1.55,
    });
  }, []);

  const startFeedingBobby = useCallback((type: BobbyPelletType) => {
    if (chairAnimRef.current.phase !== 'seated') {
      setSpeechText(pickBobbyLine(BOBBY_LINES.leaving));
      setSpeechMood('warn');
      audio.playHurt();
      return;
    }
    if (activeFeedRef.current) {
      setSpeechText(pickBobbyLine(BOBBY_LINES.busy));
      setSpeechMood('warn');
      audio.playHurt();
      return;
    }
    const ok = onConsumeOwnedPellet(type);
    if (!ok) return;

    chairAnimRef.current.pendingLeaveAt = null;
    const spec = BOBBY_PELLET_MAP[type];
    const reward = rollPelletReward(type);
    const now = performance.now();
    activeFeedRef.current = {
      type,
      startedAt: now,
      pourMs: 520,
      eatMs: spec.eatDurationMs,
      reward,
      rewarded: false,
      lastChompAt: now + 450,
    };
    activeFeedTypeRef.current = type;
    setActiveFeedType(type);
    setFeedProgress(0);
    lastIdleLineAtRef.current = Date.now();
    setSpeechMood(type === 'enchanting' ? 'rare' : 'normal');
    setSpeechText(
      pickBobbyLine(
        type === 'enchanting'
          ? BOBBY_LINES.eatingEnchanting
          : type === 'exotic'
            ? BOBBY_LINES.eatingExotic
            : BOBBY_LINES.eatingRegular
      )
    );
    audio.playCoin();
    spawnPourParticles(type, type === 'enchanting' ? 20 : 14);
  }, [onConsumeOwnedPellet, spawnPourParticles]);

  // Pointer drag lifecycle (works cleanly on mouse + touch + tablet!)
  const handleStartDrag = (e: React.PointerEvent, type: BobbyPelletType) => {
    if ((bobbyState.owned[type] || 0) <= 0) return;
    if (chairAnimRef.current.phase !== 'seated') {
      setSpeechText(pickBobbyLine(BOBBY_LINES.leaving));
      setSpeechMood('warn');
      return;
    }
    if (activeFeedRef.current) {
      setSpeechText(pickBobbyLine(BOBBY_LINES.busy));
      setSpeechMood('warn');
      return;
    }
    e.preventDefault();
    const overBowl = isPointOverBowl(e.clientX, e.clientY);
    const nextDrag: DragState = { type, x: e.clientX, y: e.clientY, overBowl };
    setDragState(nextDrag);
    dragRef.current = nextDrag;
    lastIdleLineAtRef.current = Date.now();
    setSpeechMood(type === 'enchanting' ? 'rare' : 'normal');
    setSpeechText(
      pickBobbyLine(
        type === 'enchanting'
          ? BOBBY_LINES.hoverEnchanting
          : type === 'exotic'
            ? BOBBY_LINES.hoverExotic
            : BOBBY_LINES.hoverRegular
      )
    );
  };

  useEffect(() => {
    if (!dragState) return;
    const handleMove = (e: PointerEvent) => {
      const overBowl = isPointOverBowl(e.clientX, e.clientY);
      const next: DragState = { type: dragRef.current?.type || dragState.type, x: e.clientX, y: e.clientY, overBowl };
      dragRef.current = next;
      setDragState(next);
    };
    const handleUp = (e: PointerEvent) => {
      const cur = dragRef.current;
      dragRef.current = null;
      setDragState(null);
      if (cur && isPointOverBowl(e.clientX, e.clientY)) {
        startFeedingBobby(cur.type);
      }
    };
    const handleCancel = () => {
      dragRef.current = null;
      setDragState(null);
    };
    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleCancel);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleCancel);
    };
  }, [Boolean(dragState), isPointOverBowl, startFeedingBobby]);

  // 60fps Canvas scene of Bobby sitting on a chair at his wooden table with his bowl!
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = SCENE_W * dpr;
    canvas.height = SCENE_H * dpr;

    let rafId = 0;
    let lastTs = performance.now();

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const t = now * 0.001;

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Cozy Warm Honey Diner Wall & Wainscoting
      const wallGrad = ctx.createLinearGradient(0, 0, 0, 210);
      wallGrad.addColorStop(0, '#fef3c7');
      wallGrad.addColorStop(1, '#fde68a');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, SCENE_W, 210);

      // Subtle vertical wallpaper stripes
      ctx.fillStyle = 'rgba(217, 119, 6, 0.09)';
      for (let x = 0; x < SCENE_W; x += 36) {
        ctx.fillRect(x, 0, 14, 210);
      }

      // Warm wood wainscoting & trim
      ctx.fillStyle = '#92400e';
      ctx.fillRect(0, 184, SCENE_W, 6);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(0, 190, SCENE_W, 38);
      ctx.fillStyle = '#78350f';
      for (let x = 0; x < SCENE_W; x += 48) {
        ctx.fillRect(x, 190, 3, 38);
      }

      // Cozy diner checkerboard floor below
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 18; col++) {
          ctx.fillStyle = (row + col) % 2 === 0 ? '#7c2d12' : '#451a03';
          ctx.fillRect(col * 38, 228 + row * 22, 38, 22);
        }
      }

      // Cute framed golden egg picture on the left wall
      ctx.fillStyle = '#78350f';
      ctx.fillRect(72, 46, 68, 56);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(78, 52, 56, 44);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(81, 55, 50, 38);
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(106, 75, 11, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Cute little hanging menu sign on the right wall
      ctx.fillStyle = '#78350f';
      ctx.fillRect(496, 48, 84, 52);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(502, 54, 72, 40);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 9px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PELLET', 538, 70);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('DINER', 538, 84);

      // Sunbeam glow from top window
      const sunGrad = ctx.createRadialGradient(320, 40, 20, 320, 150, 240);
      sunGrad.addColorStop(0, 'rgba(255, 251, 235, 0.45)');
      sunGrad.addColorStop(1, 'rgba(255, 251, 235, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, SCENE_W, 240);

      // Determine Bobby's live animation state
      const feed = activeFeedRef.current;
      let isPouring = false;
      let isEating = false;
      let bowlFill = 0;
      if (feed) {
        const elapsed = now - feed.startedAt;
        if (elapsed < feed.pourMs) {
          isPouring = true;
          bowlFill = Math.min(1, elapsed / feed.pourMs);
          if (Math.random() < 0.45) {
            const spec = BOBBY_PELLET_MAP[feed.type];
            particlesRef.current.push({
              x: BOWL_CX + (Math.random() - 0.5) * 18,
              y: BOWL_CY - 82,
              vx: (Math.random() - 0.5) * 26,
              vy: 120 + Math.random() * 55,
              size: 4,
              color: spec.pelletColors[Math.floor(Math.random() * spec.pelletColors.length)],
              life: 0.48,
              maxLife: 0.48,
              kind: 'pellet',
            });
          }
        } else if (elapsed < feed.pourMs + feed.eatMs) {
          isEating = true;
          const eatFrac = (elapsed - feed.pourMs) / feed.eatMs;
          bowlFill = Math.max(0, 1 - eatFrac);
          setFeedProgress(Math.min(100, Math.round(eatFrac * 100)));
          if (now - feed.lastChompAt > 340) {
            feed.lastChompAt = now;
            spawnChompCrumbs(feed.type);
            audio.playCoin();
          }
        } else if (!feed.rewarded) {
          feed.rewarded = true;
          const payout = feed.reward;
          const fType = feed.type;
          activeFeedRef.current = null;
          setActiveFeedType(null);
          setFeedProgress(0);
          happyUntilRef.current = now + 1500;
          lastIdleLineAtRef.current = Date.now();
          onAwardRef.current(fType, payout);
          spawnPayoutCelebration(fType, payout);
          audio.playPowerUp();
          setSpeechMood(fType === 'enchanting' ? 'rare' : 'happy');
          setSpeechText(
            pickBobbyLine(
              fType === 'enchanting'
                ? BOBBY_LINES.paidEnchanting(payout)
                : fType === 'exotic'
                  ? BOBBY_LINES.paidExotic(payout)
                  : BOBBY_LINES.paidRegular(payout)
            )
          );
          // If the entire shelf is sold out and player has no owned bags left, Bobby leaves shortly after his payout pop!
          const curTotals = getBobbyTotals(refreshBobbyRestock(bobbyStateRef.current, Date.now()).state);
          if (curTotals.isSoldOutEmpty) {
            chairAnimRef.current.pendingLeaveAt = now + 1350;
          }
        }
      }

      // Advance Bobby's leave/return chair state machine
      const chairAnim = chairAnimRef.current;
      if (chairAnim.phase === 'seated' && chairAnim.pendingLeaveAt && now >= chairAnim.pendingLeaveAt) {
        const curTotals = getBobbyTotals(refreshBobbyRestock(bobbyStateRef.current, Date.now()).state);
        if (curTotals.isSoldOutEmpty && !activeFeedRef.current) {
          triggerBobbyLeave(now);
        } else {
          chairAnim.pendingLeaveAt = null;
        }
      }

      let bx = 320;
      let by = 148;
      let bTilt = 0;
      let squashX = 1;
      let squashY = 1;
      let cushionSquish = 1;
      let showBobby = true;
      let drawBobbyInFrontOfTable = false;
      let walkEyeDir = 0;
      let walkWingFlap = 0;

      const isHappy = now < happyUntilRef.current;
      const isDraggingOver = Boolean(dragRef.current?.overBowl);
      const isDraggingAny = Boolean(dragRef.current);

      if (chairAnim.phase === 'seated') {
        const breath = Math.sin(t * 2.6) * 2.6;
        const eatBobY = isEating ? Math.abs(Math.sin(t * 14)) * 18 : 0;
        const happyBounce = isHappy ? Math.abs(Math.sin(t * 10)) * 10 : 0;
        bx = 320;
        by = 148 + breath * 0.5 + eatBobY - happyBounce;
        squashX = isEating ? 1 + Math.sin(t * 14) * 0.05 : isHappy ? 1 + Math.sin(t * 10) * 0.04 : 1 + Math.sin(t * 2.6) * 0.015;
        squashY = isEating ? 1 - Math.sin(t * 14) * 0.05 : isHappy ? 1 - Math.sin(t * 10) * 0.04 : 1 - Math.sin(t * 2.6) * 0.015;
        cushionSquish = isHappy ? 0.94 : 1;
      } else if (chairAnim.phase === 'leaving') {
        const p = Math.min(1, (now - chairAnim.startedAt) / LEAVE_ANIM_MS);
        walkEyeDir = 1;
        if (p < 0.28) {
          // Hop up off the chair cushion!
          const hop = p / 0.28;
          const arc = Math.sin(hop * Math.PI);
          bx = 320 + hop * 28;
          by = 148 - arc * 42 + hop * 16;
          squashX = 1 - arc * 0.08;
          squashY = 1 + arc * 0.1;
          bTilt = hop * 0.12;
          walkWingFlap = Math.sin(t * 24) * 0.35;
          cushionSquish = 1 - (1 - hop) * 0.16;
        } else {
          // Waddle briskly off the right side of the diner!
          const wp = (p - 0.28) / 0.72;
          const eased = wp * wp * (1.2 - 0.2 * wp);
          const hopCycle = Math.abs(Math.sin(wp * Math.PI * 6.5));
          bx = 348 + eased * 410;
          by = 166 + wp * 44 - hopCycle * 18;
          bTilt = 0.09 + Math.sin(wp * Math.PI * 13) * 0.07;
          squashX = 1 + hopCycle * 0.05;
          squashY = 1 - hopCycle * 0.05;
          walkWingFlap = Math.sin(t * 26) * 0.42;
          drawBobbyInFrontOfTable = true;
          cushionSquish = 0.9;
          if (now - chairAnim.lastDustAt > 120 && bx < 650) {
            chairAnim.lastDustAt = now;
            particlesRef.current.push({
              x: bx - 36,
              y: by + 56,
              vx: -28 - Math.random() * 25,
              vy: -14 - Math.random() * 24,
              size: 5 + Math.random() * 4,
              color: '#fef3c7',
              life: 0.45,
              maxLife: 0.45,
              kind: 'dust',
            });
          }
        }
        if (p >= 1) {
          chairAnim.phase = 'away';
          setChairPhase('away');
          showBobby = false;
        }
      } else if (chairAnim.phase === 'away') {
        showBobby = false;
        cushionSquish = 0.86;
      } else if (chairAnim.phase === 'returning') {
        const p = Math.min(1, (now - chairAnim.startedAt) / RETURN_ANIM_MS);
        walkEyeDir = -1;
        if (p < 0.72) {
          // Eagerly waddle back in from the right!
          const wp = p / 0.72;
          const eased = 1 - Math.pow(1 - wp, 2);
          const hopCycle = Math.abs(Math.sin(wp * Math.PI * 6.5));
          bx = 758 - eased * 410;
          by = 210 - wp * 42 - hopCycle * 18;
          bTilt = -0.09 + Math.sin(wp * Math.PI * 13) * 0.07;
          squashX = 1 + hopCycle * 0.05;
          squashY = 1 - hopCycle * 0.05;
          walkWingFlap = Math.sin(t * 26) * 0.42;
          drawBobbyInFrontOfTable = true;
          cushionSquish = 0.86;
          if (now - chairAnim.lastDustAt > 120 && bx < 650 && bx > 330) {
            chairAnim.lastDustAt = now;
            particlesRef.current.push({
              x: bx + 36,
              y: by + 56,
              vx: 28 + Math.random() * 25,
              vy: -14 - Math.random() * 24,
              size: 5 + Math.random() * 4,
              color: '#fef3c7',
              life: 0.45,
              maxLife: 0.45,
              kind: 'dust',
            });
          }
        } else {
          // Joyful hop & plop right back into his cozy chair!
          const lp = (p - 0.72) / 0.28;
          if (lp < 0.65) {
            const hop = lp / 0.65;
            const arc = Math.sin(hop * Math.PI);
            bx = 348 - hop * 28;
            by = 168 - hop * 20 - arc * 46;
            bTilt = (1 - hop) * -0.09;
            squashX = 1 - arc * 0.08;
            squashY = 1 + arc * 0.1;
            walkWingFlap = Math.sin(t * 28) * 0.48;
            cushionSquish = 0.86;
          } else {
            // Landing squash & bounce!
            const sp = (lp - 0.65) / 0.35;
            const bounce = Math.sin(sp * Math.PI);
            bx = 320;
            by = 148 + bounce * 10;
            squashX = 1 + bounce * 0.14;
            squashY = 1 - bounce * 0.12;
            cushionSquish = 1 + bounce * 0.24;
            walkWingFlap = Math.sin(t * 20) * 0.3;
          }
        }
        if (p >= 1) {
          chairAnim.phase = 'seated';
          setChairPhase('seated');
          happyUntilRef.current = now + 1800;
          for (let i = 0; i < 10; i++) {
            particlesRef.current.push({
              x: 320 + (Math.random() - 0.5) * 95,
              y: 198,
              vx: (Math.random() - 0.5) * 110,
              vy: -35 - Math.random() * 55,
              size: 4.5 + Math.random() * 3.5,
              color: i % 2 === 0 ? '#fde047' : '#fef3c7',
              life: 0.6,
              maxLife: 0.6,
              kind: i % 3 === 0 ? 'sparkle' : 'dust',
            });
          }
        }
      }

      // 2. Cozy Wooden Chair Behind Bobby
      ctx.save();
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#291003';
      ctx.lineWidth = 3;
      // Chair backrest posts
      ctx.fillRect(228, 72, 16, 152);
      ctx.strokeRect(228, 72, 16, 152);
      ctx.fillRect(396, 72, 16, 152);
      ctx.strokeRect(396, 72, 16, 152);
      // Rounded chair crest finials
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(236, 70, 10, 0, Math.PI * 2);
      ctx.arc(404, 70, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Horizontal chair backrest slats
      ctx.fillStyle = '#92400e';
      ctx.fillRect(244, 86, 152, 22);
      ctx.strokeRect(244, 86, 152, 22);
      ctx.fillRect(244, 122, 152, 18);
      ctx.strokeRect(244, 122, 152, 18);
      // Soft crimson cushion peeking at seat level (squishes slightly when Bobby lands/leaves!)
      const cushH = 26 * cushionSquish;
      const cushY = 220 - cushH;
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.roundRect(220, cushY, 200, cushH, 8);
      ctx.fill();
      ctx.stroke();

      // Hanging wooden "BACK IN MM:SS" sign on the chair when Bobby is away!
      if (chairAnim.phase === 'away') {
        const sway = Math.sin(t * 2.1) * 0.045;
        const cdText = formatRestockCountdown(bobbyStateRef.current.nextRestockAt, Date.now());
        ctx.save();
        ctx.translate(320, 108);
        ctx.rotate(sway);
        // String hanging from chair slat
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-26, -18);
        ctx.lineTo(0, -3);
        ctx.lineTo(26, -18);
        ctx.stroke();
        // Hanging wooden placard
        ctx.fillStyle = '#451a03';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-64, 0, 128, 50, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fb7185';
        ctx.font = 'bold 10px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('OUT TO REST', 0, 20);
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 13px "Silkscreen", monospace';
        ctx.fillText(`BACK ${cdText}`, 0, 39);
        ctx.restore();
      }
      ctx.restore();

      // Reusable Bobby drawing closure so he can waddle IN FRONT of the table when leaving/returning!
      const drawBobbySprite = () => {
        if (!showBobby) return;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(bTilt);
        ctx.scale(squashX, squashY);

        // Subtle enchanted rainbow glow when eating enchanting pellets
        if (feed?.type === 'enchanting' || (isHappy && activeFeedTypeRef.current === 'enchanting')) {
          const g = ctx.createRadialGradient(0, -10, 18, 0, -10, 112);
          g.addColorStop(0, 'rgba(192, 132, 252, 0.35)');
          g.addColorStop(0.5, 'rgba(56, 189, 248, 0.2)');
          g.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, -10, 112, 0, Math.PI * 2);
          ctx.fill();
        }

        // Bright RED 3-bump crest on top of head with crisp highlight & outline
        const crestGrad = ctx.createLinearGradient(0, -90, 0, -68);
        crestGrad.addColorStop(0, '#f87171');
        crestGrad.addColorStop(0.55, '#ef4444');
        crestGrad.addColorStop(1, '#b91c1c');
        ctx.fillStyle = crestGrad;
        ctx.strokeStyle = '#450a0a';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-18, -68);
        ctx.quadraticCurveTo(-11, -88, -4, -74);
        ctx.quadraticCurveTo(0, -92, 6, -74);
        ctx.quadraticCurveTo(13, -86, 18, -68);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(254, 226, 226, 0.55)';
        ctx.beginPath();
        ctx.ellipse(-6, -80, 2.4, 3.8, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(2, -82, 2.2, 3.2, 0.15, 0, Math.PI * 2);
        ctx.fill();

        // Stubby rounded golden-yellow side wings with layered feather curves
        const wingGrad = ctx.createLinearGradient(0, -10, 0, 36);
        wingGrad.addColorStop(0, '#fef08a');
        wingGrad.addColorStop(0.55, '#facc15');
        wingGrad.addColorStop(1, '#ca8a04');
        ctx.fillStyle = wingGrad;
        ctx.strokeStyle = '#713f12';
        ctx.lineWidth = 3;
        const wingFlap = walkWingFlap !== 0 ? walkWingFlap : isHappy ? Math.sin(t * 18) * 0.24 : isEating ? Math.sin(t * 14) * 0.08 : 0;
        // Left wing
        ctx.save();
        ctx.translate(-74, 14);
        ctx.rotate(-0.18 + wingFlap);
        ctx.beginPath();
        ctx.ellipse(-8, 12, 14.5, 24.5, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(133, 77, 14, 0.5)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(-8, 18, 9, 0.3, Math.PI - 0.3);
        ctx.stroke();
        ctx.restore();
      // Right wing
      ctx.save();
      ctx.translate(74, 14);
      ctx.rotate(0.18 - wingFlap);
      ctx.fillStyle = wingGrad;
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(8, 12, 14.5, 24.5, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(133, 77, 14, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(8, 18, 9, 0.3, Math.PI - 0.3);
      ctx.stroke();
      ctx.restore();

      // Big ultra-round chubby golden body with deep warm shading!
      const bodyGrad = ctx.createRadialGradient(-22, -34, 14, 0, 0, 98);
      bodyGrad.addColorStop(0, '#fefce8');
      bodyGrad.addColorStop(0.28, '#fef08a');
      bodyGrad.addColorStop(0.58, '#facc15');
      bodyGrad.addColorStop(0.88, '#eab308');
      bodyGrad.addColorStop(1, '#b45309');
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(-72, 12);
      ctx.bezierCurveTo(-76, -42, -52, -74, 0, -74);
      ctx.bezierCurveTo(52, -74, 76, -42, 72, 12);
      ctx.bezierCurveTo(84, 34, 76, 62, 0, 64);
      ctx.bezierCurveTo(-76, 62, -84, 34, -72, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle warm rim sheen along upper body curve
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -14, 58, Math.PI * 1.15, Math.PI * 1.62);
      ctx.stroke();

      // Soft lower belly fold line + cute cream tummy patch
      ctx.fillStyle = 'rgba(254, 249, 195, 0.38)';
      ctx.beginPath();
      ctx.ellipse(0, 32, 46, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.32)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-64, 14);
      ctx.quadraticCurveTo(0, 26, 64, 14);
      ctx.stroke();

      // Stylish crimson merchant bandana / collar with gleaming gold coin pendant!
      ctx.fillStyle = '#b91c1c';
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-58, 13);
      ctx.quadraticCurveTo(0, 28, 58, 13);
      ctx.quadraticCurveTo(0, 44, -58, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(-46, 17);
      ctx.quadraticCurveTo(0, 29, 46, 17);
      ctx.quadraticCurveTo(0, 36, -46, 17);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(0, 28, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, 28, 6.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fefce8';
      ctx.fillRect(-2.5, 24.5, 2.5, 4);

      // Glossy plush top highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.beginPath();
      ctx.ellipse(-20, -48, 26, 12, -0.25, 0, Math.PI * 2);
      ctx.fill();

      // Two adorable little brown webbed feet sitting on front of his belly
      const drawFoot = (fx: number, fy: number, rot: number) => {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(rot);
        ctx.fillStyle = '#92400e';
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, 10);
        ctx.quadraticCurveTo(-16, 4, -12, -5);
        ctx.quadraticCurveTo(-6, -2, -4, -9);
        ctx.quadraticCurveTo(1, -4, 4, -10);
        ctx.quadraticCurveTo(8, -2, 13, -5);
        ctx.quadraticCurveTo(15, 5, 0, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };
      drawFoot(-38, 46, -0.2);
      drawFoot(38, 46, 0.2);

      // Iconic SLEEPY HALF-LIDDED SIDEWAYS BLUE EYES with crisp highlights
      const blink = Math.sin(t * 0.9) > 0.985 && !isEating && !isDraggingOver && walkEyeDir === 0;
      let eyeShiftX = walkEyeDir !== 0 ? walkEyeDir * 8.5 : 4.5 + Math.sin(t * 0.7) * 1.5;
      if (dragRef.current && walkEyeDir === 0) {
        eyeShiftX = dragRef.current.overBowl ? 0 : 7;
      }
      const eyeY = -28;
      const drawSleepyEye = (ex: number, slant: number) => {
        ctx.save();
        ctx.translate(ex, eyeY);
        if (isHappy) {
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 3.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-16, 3);
          ctx.quadraticCurveTo(0, -10, 16, 3);
          ctx.stroke();
        } else if (blink) {
          ctx.strokeStyle = '#451a03';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-16, 0);
          ctx.lineTo(16, 0);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(-19, -2 + slant);
          ctx.lineTo(19, -2 - slant);
          ctx.quadraticCurveTo(17, isDraggingOver ? 11 : 7.5, 0, isDraggingOver ? 10 : 7);
          ctx.quadraticCurveTo(-17, isDraggingOver ? 10 : 7, -19, -2 + slant);
          ctx.closePath();
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.save();
          ctx.clip();
          const irisGrad = ctx.createRadialGradient(eyeShiftX + 1, 0, 1, eyeShiftX + 2, 1, 8);
          irisGrad.addColorStop(0, '#60a5fa');
          irisGrad.addColorStop(0.55, '#2563eb');
          irisGrad.addColorStop(1, '#1e3a8a');
          ctx.fillStyle = irisGrad;
          ctx.beginPath();
          ctx.ellipse(eyeShiftX + 2, isDraggingOver ? 2 : 0.5, 7.4, isDraggingOver ? 8 : 6.4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.ellipse(eyeShiftX + 2, isDraggingOver ? 2 : 0.5, 3.6, 3.6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(eyeShiftX - 1, -1.6, 2.0, 0, Math.PI * 2);
          ctx.arc(eyeShiftX + 4.1, 2.2, 1.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(-20, -2.5 + slant);
          ctx.lineTo(20, -2.5 - slant);
          ctx.stroke();
        }
        ctx.restore();
      };
      drawSleepyEye(-30, -1.5);
      drawSleepyEye(30, 1.5);

      // Cute small round plump RED beak/nose right in center with glossy highlight
      ctx.save();
      ctx.translate(0, -8);
      if (isEating && Math.sin(t * 14) > 0) {
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.ellipse(0, 2, 9.5, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#450a0a';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      } else {
        const beakGrad = ctx.createRadialGradient(-2.8, -3, 1, 0, 0, 10.5);
        beakGrad.addColorStop(0, '#fca5a5');
        beakGrad.addColorStop(0.45, '#ef4444');
        beakGrad.addColorStop(1, '#991b1b');
        ctx.fillStyle = beakGrad;
        ctx.strokeStyle = '#450a0a';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 9, 10.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.ellipse(-2.8, -4.2, 2.6, 1.5, -0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Tiny rosy cheeks when happy
      if (isHappy) {
        ctx.fillStyle = 'rgba(244, 114, 182, 0.48)';
        ctx.beginPath();
        ctx.ellipse(-48, -10, 9.5, 5.5, 0, 0, Math.PI * 2);
        ctx.ellipse(48, -10, 9.5, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

        ctx.restore(); // end Bobby sprite
      };

      // Draw Bobby behind the table while seated or hopping up/down onto the chair
      if (!drawBobbyInFrontOfTable) {
        drawBobbySprite();
      }

      // 4. Cozy Wooden Table in Front of Bobby with warm grain & brass corner studs
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.fillRect(108, 250, 424, 16);
      const tableGrad = ctx.createLinearGradient(0, 210, 0, 256);
      tableGrad.addColorStop(0, '#f59e0b');
      tableGrad.addColorStop(0.28, '#d97706');
      tableGrad.addColorStop(0.68, '#b45309');
      tableGrad.addColorStop(1, '#78350f');
      ctx.fillStyle = tableGrad;
      ctx.strokeStyle = '#291003';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(126, 210);
      ctx.lineTo(514, 210);
      ctx.lineTo(558, 252);
      ctx.lineTo(82, 252);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Subtle top wood rim highlight
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(129, 213);
      ctx.lineTo(511, 213);
      ctx.stroke();
      // Table front edge
      ctx.fillStyle = '#78350f';
      ctx.fillRect(82, 252, 476, 18);
      ctx.strokeStyle = '#291003';
      ctx.lineWidth = 3;
      ctx.strokeRect(82, 252, 476, 18);
      // Table plank line + brass corner rivets
      ctx.strokeStyle = 'rgba(41, 16, 3, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(106, 230);
      ctx.lineTo(534, 230);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      [96, 538].forEach((rx) => {
        ctx.fillRect(rx, 258, 6, 6);
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1;
        ctx.strokeRect(rx, 258, 6, 6);
      });
      ctx.restore();

      // 5. Gleaming Ceramic Feeding Bowl on the Table!
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(BOWL_CX, BOWL_CY + 16, 56, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Drop target glowing ring when dragging a pellet bag!
      if (isDraggingAny) {
        const pulse = 0.65 + Math.sin(t * 10) * 0.35;
        ctx.save();
        ctx.strokeStyle = isDraggingOver ? '#4ade80' : '#fde047';
        ctx.lineWidth = isDraggingOver ? 4.5 : 3;
        ctx.setLineDash([8, 6]);
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.ellipse(BOWL_CX, BOWL_CY - 4, isDraggingOver ? 74 : 66, isDraggingOver ? 28 : 24, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Outer bowl base with ceramic sheen
      const bowlGrad = ctx.createLinearGradient(BOWL_CX - 50, BOWL_CY, BOWL_CX + 50, BOWL_CY);
      bowlGrad.addColorStop(0, '#cbd5e1');
      bowlGrad.addColorStop(0.28, '#ffffff');
      bowlGrad.addColorStop(0.65, '#f1f5f9');
      bowlGrad.addColorStop(1, '#64748b');
      ctx.fillStyle = bowlGrad;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(BOWL_CX - 50, BOWL_CY - 12);
      ctx.quadraticCurveTo(BOWL_CX - 46, BOWL_CY + 20, BOWL_CX, BOWL_CY + 20);
      ctx.quadraticCurveTo(BOWL_CX + 46, BOWL_CY + 20, BOWL_CX + 50, BOWL_CY - 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Colored stripe around Bobby's bowl + gold trim dots
      ctx.fillStyle = feed ? BOBBY_PELLET_MAP[feed.type].accentHex : '#ef4444';
      ctx.fillRect(BOWL_CX - 39, BOWL_CY + 2, 78, 6);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(BOWL_CX - 39, BOWL_CY + 2, 78, 6);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(BOWL_CX - 28, BOWL_CY + 3.5, 5, 3);
      ctx.fillRect(BOWL_CX - 2.5, BOWL_CY + 3.5, 5, 3);
      ctx.fillRect(BOWL_CX + 23, BOWL_CY + 3.5, 5, 3);

      // Bowl dark inside rim
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(BOWL_CX, BOWL_CY - 12, 50, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pellet mound piled inside bowl when pouring/eating!
      if (feed && bowlFill > 0.02) {
        const spec = BOBBY_PELLET_MAP[feed.type];
        const moundH = 4 + bowlFill * 18;
        ctx.fillStyle = spec.pelletColors[0];
        ctx.beginPath();
        ctx.ellipse(BOWL_CX, BOWL_CY - 11 - moundH * 0.25, 42 * Math.max(0.45, Math.sqrt(bowlFill)), moundH * 0.65, 0, Math.PI, 0, false);
        ctx.fill();
        ctx.fillStyle = spec.pelletColors[0];
        ctx.beginPath();
        ctx.ellipse(BOWL_CX, BOWL_CY - 11, 42 * Math.max(0.45, Math.sqrt(bowlFill)), 9, 0, 0, Math.PI * 2);
        ctx.fill();
        // Individual textured pellet dots
        const dotCount = Math.max(4, Math.round(16 * bowlFill));
        for (let i = 0; i < dotCount; i++) {
          const ang = (i * 2.3999) + (isEating ? Math.sin(t * 8) * 0.08 : 0);
          const r = 6 + ((i * 7) % 28) * Math.sqrt(bowlFill);
          const px = BOWL_CX + Math.cos(ang) * r;
          const py = BOWL_CY - 12 - moundH * 0.22 + Math.sin(ang) * (r * 0.19);
          ctx.fillStyle = spec.pelletColors[i % spec.pelletColors.length];
          ctx.beginPath();
          ctx.arc(px, py, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // Label engraved subtly on front table
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 9px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        chairAnim.phase === 'away'
          ? 'SOLD OUT — BRB!'
          : chairAnim.phase === 'leaving'
            ? 'SEE YA IN 5!'
            : chairAnim.phase === 'returning'
              ? 'BOBBY IS BACK!'
              : isPouring
                ? 'POURING...'
                : isEating
                  ? 'CHOMPING!'
                  : isDraggingOver
                    ? 'DROP HERE!'
                    : "BOBBY'S BOWL",
        BOWL_CX,
        265
      );
      ctx.restore();

      // Draw Bobby in front of the table while waddling away or back so his webbed feet shine!
      if (drawBobbyInFrontOfTable) {
        drawBobbySprite();
      }

      // 6. Update & draw live particles
      const aliveP: Particle[] = [];
      for (const p of particlesRef.current) {
        p.life -= dt;
        if (p.life <= 0) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.kind === 'pellet' ? 280 : p.kind === 'coin' ? 220 : p.kind === 'dust' ? -25 : 250) * dt;
        const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
        ctx.save();
        ctx.globalAlpha = p.kind === 'dust' ? alpha * 0.65 : alpha;
        ctx.fillStyle = p.color;
        if (p.kind === 'coin') {
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (p.kind === 'sparkle') {
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.kind === 'dust' ? p.size * (1.25 - alpha * 0.4) : p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        aliveP.push(p);
      }
      particlesRef.current = aliveP;

      // 7. Update & draw floating payout labels
      const aliveL: FloatingLabel[] = [];
      for (const l of labelsRef.current) {
        l.life -= dt;
        if (l.life <= 0) continue;
        l.y += l.vy * dt;
        l.vy *= 0.96;
        const alpha = Math.max(0, Math.min(1, l.life / l.maxLife));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = 'bold 16px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 4;
        ctx.strokeText(l.text, l.x, l.y);
        ctx.fillStyle = l.color;
        ctx.fillText(l.text, l.x, l.y);
        ctx.restore();
        aliveL.push(l);
      }
      labelsRef.current = aliveL;

      ctx.restore();
      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [spawnChompCrumbs, spawnPayoutCelebration, triggerBobbyLeave]);

  const handleBuy = (type: BobbyPelletType, mode: 'one' | 'all') => {
    const res = onBuyPellet(type, mode);
    lastIdleLineAtRef.current = Date.now();
    if (res.bought > 0) {
      audio.playCoin();
      setSpeechMood(type === 'enchanting' ? 'rare' : 'happy');
      setSpeechText(
        mode === 'all' && res.bought > 1
          ? `${pickBobbyLine(BOBBY_LINES.buyAll)} (+${res.bought})`
          : pickBobbyLine(BOBBY_LINES.buy)
      );
    } else if (res.reason === 'no_stock') {
      audio.playHurt();
      setSpeechMood('warn');
      setSpeechText(pickBobbyLine(BOBBY_LINES.noStock));
    } else {
      audio.playHurt();
      setSpeechMood('warn');
      setSpeechText(pickBobbyLine(BOBBY_LINES.noCoins));
    }
  };

  const normalized = refreshBobbyRestock(bobbyState, nowTs).state;
  const countdownText = formatRestockCountdown(normalized.nextRestockAt, nowTs);
  const bubbleAccent =
    speechMood === 'rare'
      ? 'border-purple-400 bg-purple-950/95 text-yellow-200'
      : speechMood === 'happy'
        ? 'border-emerald-400 bg-emerald-950/95 text-emerald-100'
        : speechMood === 'warn'
          ? 'border-rose-400 bg-rose-950/95 text-rose-100'
          : 'border-amber-400 bg-white text-slate-900';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/92 select-none">
      <div className="w-full max-w-3xl max-h-[96vh] overflow-y-auto bg-gradient-to-b from-amber-950 via-slate-900 to-slate-950 border-[3px] border-amber-400 shadow-[0_8px_0_#000000,0_0_40px_rgba(245,158,11,0.28)] flex flex-col">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-amber-900/90 via-orange-900/80 to-amber-900/90 border-b-2 border-amber-500/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 bg-yellow-400 border-2 border-amber-950 flex items-center justify-center shadow-[0_2px_0_#000] shrink-0">
              <Coins className="w-5 h-5 text-amber-950 stroke-[2.5]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-pixel-arcade text-xs sm:text-sm text-yellow-300 font-bold tracking-wide truncate">
                BOBBY&apos;S EARNINGS
              </h2>
              <p className="text-[9px] font-pixel text-amber-200/90 truncate">
                Buy pellets &amp; drag a bag onto Bobby&apos;s bowl to earn coins!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="px-2.5 py-1.5 bg-slate-950/90 border-2 border-cyan-500/70 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-cyan-300" />
              <span className="font-pixel-arcade text-[9px] text-cyan-200 tabular-nums">
                {countdownText}
              </span>
            </div>
            <div className="px-2.5 py-1.5 bg-slate-950/90 border-2 border-yellow-400 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-yellow-400" />
              <span className="font-pixel-arcade text-[10px] text-yellow-300 font-bold tabular-nums">
                {saveData.totalCoins.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={onReturnToMenu}
              aria-label="Close Earnings"
              className="w-9 h-9 bg-rose-900 hover:bg-rose-800 border-2 border-rose-400 text-rose-100 flex items-center justify-center shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[2.8]" />
            </button>
          </div>
        </div>

        {/* Bobby Diner Scene */}
        <div className="relative px-3 pt-3 pb-2 bg-slate-950/70">
          {/* Speech Bubble floating above Bobby */}
          <div className="flex justify-center mb-1.5">
            <div className={`relative max-w-[92%] px-3.5 py-2 border-[3px] shadow-[0_3px_0_#000] text-center transition-colors ${bubbleAccent}`}>
              <span className="font-pixel-arcade text-[9.5px] sm:text-[10.5px] font-bold leading-snug block">
                {speechText}
              </span>
              <span
                aria-hidden="true"
                className={`absolute left-1/2 -translate-x-1/2 -bottom-2.5 w-0 h-0 border-l-[7px] border-l-transparent border-r-[7px] border-r-transparent border-t-[9px] ${
                  speechMood === 'rare'
                    ? 'border-t-purple-400'
                    : speechMood === 'happy'
                      ? 'border-t-emerald-400'
                      : speechMood === 'warn'
                        ? 'border-t-rose-400'
                        : 'border-t-amber-400'
                }`}
              />
            </div>
          </div>

          <div
            ref={sceneWrapRef}
            className={`relative w-full aspect-[640/310] border-[3px] overflow-hidden shadow-[0_4px_0_#000] ${
              dragState?.overBowl ? 'border-emerald-400' : 'border-amber-600'
            }`}
          >
            <canvas ref={canvasRef} className="w-full h-full block" />
            {activeFeedType && (
              <div className="absolute top-2.5 left-1/2 -translate-x-1/2 px-3 py-1 bg-slate-950/88 border-2 border-yellow-400 flex items-center gap-2 pointer-events-none">
                <span className="font-pixel-arcade text-[8px] text-yellow-300 whitespace-nowrap">
                  EATING {BOBBY_PELLET_MAP[activeFeedType].shortName}
                </span>
                <div className="w-20 h-2 bg-slate-800 border border-slate-600 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-[width] duration-75"
                    style={{ width: `${feedProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Mini stats strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 mt-1.5 text-[8.5px] font-pixel text-slate-300">
            <span className="flex items-center gap-1">
              <ArrowDownToLine className="w-3 h-3 text-amber-400" />
              {chairPhase === 'away'
                ? `Bobby is taking a break — back in ${countdownText}`
                : chairPhase === 'leaving'
                  ? 'All sold out! Bobby is heading out for 2 hours...'
                  : chairPhase === 'returning'
                    ? 'Fresh pellets arrived — Bobby is waddling back!'
                    : "Drag any owned bag onto Bobby's bowl to feed him"}
            </span>
            <span className="tabular-nums text-amber-300">
              FED: {normalized.totalFed || 0} · EARNED: {(normalized.totalEarned || 0).toLocaleString()}
            </span>
          </div>
        </div>

        {/* 3 Pellet Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 pt-1">
          {BOBBY_PELLET_LIST.map(spec => {
            const stock = normalized.stock[spec.id] || 0;
            const owned = normalized.owned[spec.id] || 0;
            const canAffordOne = saveData.totalCoins >= spec.cost && stock > 0;
            const buyAllQty = stock > 0 ? Math.min(stock, Math.floor(saveData.totalCoins / spec.cost)) : 0;

            const themeClasses =
              spec.id === 'enchanting'
                ? 'border-purple-400 bg-gradient-to-b from-purple-950/90 via-indigo-950/90 to-slate-950/95'
                : spec.id === 'exotic'
                  ? 'border-cyan-400 bg-gradient-to-b from-cyan-950/85 via-fuchsia-950/55 to-slate-950/95'
                  : 'border-amber-500 bg-gradient-to-b from-amber-950/85 via-orange-950/55 to-slate-950/95';

            const nameColor =
              spec.id === 'enchanting'
                ? 'text-purple-200'
                : spec.id === 'exotic'
                  ? 'text-cyan-200'
                  : 'text-amber-200';

            const buyBtnColor =
              spec.id === 'enchanting'
                ? 'bg-purple-600 hover:bg-purple-500 border-purple-300 text-white'
                : spec.id === 'exotic'
                  ? 'bg-cyan-600 hover:bg-cyan-500 border-cyan-300 text-slate-950'
                  : 'bg-amber-500 hover:bg-amber-400 border-yellow-200 text-slate-950';

            return (
              <div
                key={spec.id}
                className={`border-[2.5px] p-2.5 flex flex-col justify-between gap-2 shadow-[0_3px_0_#000] ${themeClasses}`}
              >
                {/* Title & Stock */}
                <div className="flex items-start justify-between gap-1">
                  <div className="min-w-0">
                    <div className={`font-pixel-arcade text-[9.5px] font-bold leading-tight ${nameColor}`}>
                      {spec.name}
                    </div>
                    <div className="text-[8.5px] font-pixel text-emerald-300 mt-0.5 tabular-nums">
                      Earns {spec.minReward}–{spec.maxReward} coins
                    </div>
                  </div>
                  <span
                    className={`text-[7.5px] font-pixel-arcade px-1.5 py-0.5 border shrink-0 tabular-nums ${
                      stock > 0
                        ? 'bg-slate-950/90 border-emerald-400 text-emerald-300'
                        : 'bg-slate-950/90 border-rose-500 text-rose-400'
                    }`}
                  >
                    {stock > 0 ? `STOCK ${stock}` : 'OUT'}
                  </span>
                </div>

                {/* Draggable Pellet Bag */}
                <div
                  onPointerDown={(e) => handleStartDrag(e, spec.id)}
                  className={`relative flex items-center gap-2.5 p-2 bg-slate-950/75 border-2 transition-all touch-none ${
                    owned > 0
                      ? 'border-yellow-400/90 hover:border-yellow-300 cursor-grab active:cursor-grabbing'
                      : 'border-slate-800 opacity-75 cursor-default'
                  }`}
                >
                  <PelletBagIcon
                    type={spec.id}
                    className={`w-11 h-11 shrink-0 ${owned > 0 ? 'drop-shadow-[0_0_8px_rgba(250,204,21,0.45)]' : ''}`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-pixel-arcade text-[9px] text-yellow-300 font-bold tabular-nums">
                      BAG: {owned}
                    </div>
                    <div className="text-[8px] font-pixel text-slate-300 leading-tight mt-0.5">
                      {owned > 0 ? 'Drag bag to bowl!' : `Cost: ${spec.cost} coins`}
                    </div>
                  </div>
                  {spec.id === 'enchanting' && (
                    <Sparkles className="w-4 h-4 text-yellow-300 shrink-0" />
                  )}
                </div>

                {/* Buy 1 / Buy All Buttons */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={!canAffordOne}
                    onClick={() => handleBuy(spec.id, 'one')}
                    className={`py-1.5 px-1 border-2 font-pixel-arcade text-[8px] font-bold shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed tabular-nums ${buyBtnColor}`}
                  >
                    BUY 1 ({spec.cost})
                  </button>
                  <button
                    type="button"
                    disabled={buyAllQty <= 0}
                    onClick={() => handleBuy(spec.id, 'all')}
                    className="py-1.5 px-1 bg-slate-800 hover:bg-slate-700 border-2 border-yellow-400/80 text-yellow-300 font-pixel-arcade text-[8px] font-bold shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed tabular-nums"
                  >
                    BUY ALL{buyAllQty > 0 ? ` (${buyAllQty})` : ''}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Return */}
        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={onReturnToMenu}
            className="w-full py-2.5 px-4 bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 hover:from-yellow-300 hover:to-amber-400 text-slate-950 font-pixel-arcade font-bold text-[10px] tracking-wider border-2 border-amber-700 shadow-[0_3px_0_#78350f] active:translate-y-0.5 cursor-pointer"
          >
            ← RETURN TO MAIN MENU
          </button>
        </div>
      </div>

      {/* Live Dragged Pellet Bag Floating Under Pointer */}
      {dragState && (
        <div
          className="fixed z-[70] pointer-events-none"
          style={{
            left: dragState.x,
            top: dragState.y,
            transform: `translate(-50%, -50%) rotate(${dragState.overBowl ? '-38deg' : '-10deg'}) scale(${dragState.overBowl ? 1.18 : 1.05})`,
          }}
        >
          <PelletBagIcon type={dragState.type} className="w-16 h-16 drop-shadow-[0_6px_12px_rgba(0,0,0,0.75)]" />
        </div>
      )}
    </div>
  );
};
