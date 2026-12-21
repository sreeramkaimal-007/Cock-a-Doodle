import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  X,
  Pencil,
  Eraser,
  PaintBucket,
  Pipette,
  Undo2,
  Redo2,
  Trash2,
  FlipHorizontal2,
  Grid,
  Check,
  Sparkles,
  Shuffle,
  Type,
  Save,
  User as UserIcon,
  Square,
} from 'lucide-react';
import { getBadgesWithStatus } from '../game/quests';
import {
  PROFILE_PIXEL_SIZE,
  PROFILE_PIXEL_COUNT,
  PROFILE_PIXEL_PALETTE,
  PROFILE_PALETTE_BY_INDEX,
  PROFILE_NAME_STYLES,
  PROFILE_FRAME_STYLES,
  PROFILE_BANNER_THEMES,
  PROFILE_TITLES,
  PIXEL_STARTER_TEMPLATES,
  PROFILE_USERNAME_MAX_LENGTH,
  PROFILE_BIO_MAX_LENGTH,
  UserProfileCustomization,
  ProfileNameStyle,
  ProfileFrameStyle,
  ProfileBannerTheme,
  createEmptyPixelGrid,
  encodePixelGrid,
  decodePixelGrid,
  hasDrawnPixels,
  validateProfileUsername,
  generateFunUsername,
  getNameStyleMeta,
  getFrameStyleMeta,
  getBannerThemeMeta,
  stampPixelTextOnGrid,
} from '../game/profile';
import { SaveData } from '../game/types';
import { PixelChick } from './PixelIcons';
import { audio } from '../game/audio';

type DrawTool = 'pencil' | 'brush' | 'eraser' | 'fill' | 'eyedropper';

interface PixelAvatarDisplayProps {
  encodedPixels?: string;
  frameStyle?: ProfileFrameStyle;
  size?: number;
  className?: string;
  fallbackClassName?: string;
}

/**
 * Renders a crisp pixelated 16x16 custom-drawn avatar (or PixelChick fallback)
 * inside the player's selected avatar frame style.
 */
export const PixelAvatarDisplay: React.FC<PixelAvatarDisplayProps> = ({
  encodedPixels,
  frameStyle = 'gold',
  size = 32,
  className = '',
  fallbackClassName = 'w-4 h-4',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hasPixels = useMemo(() => hasDrawnPixels(encodedPixels), [encodedPixels]);
  const frameMeta = getFrameStyleMeta(frameStyle);

  useEffect(() => {
    if (!hasPixels) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, PROFILE_PIXEL_SIZE, PROFILE_PIXEL_SIZE);
    const grid = decodePixelGrid(encodedPixels);
    for (let i = 0; i < PROFILE_PIXEL_COUNT; i++) {
      const colorIdx = grid[i];
      if (colorIdx > 0) {
        const hex = PROFILE_PALETTE_BY_INDEX[colorIdx];
        if (hex) {
          ctx.fillStyle = hex;
          ctx.fillRect(i % PROFILE_PIXEL_SIZE, Math.floor(i / PROFILE_PIXEL_SIZE), 1, 1);
        }
      }
    }
  }, [encodedPixels, hasPixels]);

  return (
    <div
      style={{ width: size, height: size }}
      className={`border-2 flex items-center justify-center shrink-0 overflow-hidden ${frameMeta.frameClass} ${className}`}
    >
      {hasPixels ? (
        <canvas
          ref={canvasRef}
          width={PROFILE_PIXEL_SIZE}
          height={PROFILE_PIXEL_SIZE}
          className="w-full h-full block"
          style={{ imageRendering: 'pixelated' }}
        />
      ) : (
        <PixelChick className={fallbackClassName} />
      )}
    </div>
  );
};

interface ProfileCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  saveData: SaveData;
  currentUser: { email?: string | null; displayName?: string | null; uid?: string; emailVerified?: boolean };
  onSaveProfile: (profile: UserProfileCustomization) => Promise<void> | void;
}

export const ProfileCustomizerModal: React.FC<ProfileCustomizerModalProps> = ({
  isOpen,
  onClose,
  saveData,
  currentUser,
  onSaveProfile,
}) => {
  const initialUsername = saveData.displayName || currentUser.displayName || '';

  const [grid, setGrid] = useState<number[]>(() => decodePixelGrid(saveData.profileAvatarPixels));
  const [history, setHistory] = useState<number[][]>([]);
  const [redoStack, setRedoStack] = useState<number[][]>([]);
  const [selectedColor, setSelectedColor] = useState<number>(37); // Chick Yellow
  const [tool, setTool] = useState<DrawTool>('pencil');
  const [mirrorX, setMirrorX] = useState<boolean>(false);
  const [showDots, setShowDots] = useState<boolean>(true);
  const [stampText, setStampText] = useState<string>('');
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const strokeStartedRef = useRef<boolean>(false);
  const activeButtonRef = useRef<number>(0);

  const [username, setUsername] = useState<string>(initialUsername);
  const [nameStyle, setNameStyle] = useState<ProfileNameStyle>(saveData.profileNameStyle || 'classic');
  const [frameStyle, setFrameStyle] = useState<ProfileFrameStyle>(saveData.profileFrameStyle || 'gold');
  const [bannerTheme, setBannerTheme] = useState<ProfileBannerTheme>(saveData.profileBannerTheme || 'meadow');
  const [profileTitle, setProfileTitle] = useState<string>(saveData.profileTitle || 'Farmhouse Scout');
  const [profileBio, setProfileBio] = useState<string>(saveData.profileBio || '');
  const [saving, setSaving] = useState<boolean>(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [validationAlert, setValidationAlert] = useState<string | null>(null);

  // Sync fresh draft state whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setGrid(decodePixelGrid(saveData.profileAvatarPixels));
    setHistory([]);
    setRedoStack([]);
    setUsername(saveData.displayName || currentUser.displayName || '');
    setNameStyle(saveData.profileNameStyle || 'classic');
    setFrameStyle(saveData.profileFrameStyle || 'gold');
    setBannerTheme(saveData.profileBannerTheme || 'meadow');
    setProfileTitle(saveData.profileTitle || 'Farmhouse Scout');
    setProfileBio(saveData.profileBio || '');
    setValidationAlert(null);
    setSaveFeedback(null);
    setStampText('');
  }, [isOpen, saveData, currentUser.displayName]);

  // Close cleanly on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const usernameCheck = useMemo(() => validateProfileUsername(username), [username]);
  const encodedPreview = useMemo(() => encodePixelGrid(grid), [grid]);
  const activeColorMeta = useMemo(
    () => PROFILE_PIXEL_PALETTE.find(c => c.index === selectedColor) || PROFILE_PIXEL_PALETTE[0],
    [selectedColor]
  );
  const bannerMeta = getBannerThemeMeta(bannerTheme);
  const nameStyleMeta = getNameStyleMeta(nameStyle);

  const pushHistory = useCallback((snapshot: number[]) => {
    setHistory(prev => [...prev.slice(-29), [...snapshot]]);
    setRedoStack([]);
  }, []);

  const floodFill = useCallback((source: number[], startX: number, startY: number, fillVal: number): number[] => {
    const targetVal = source[startY * PROFILE_PIXEL_SIZE + startX];
    if (targetVal === fillVal) return source;
    const next = [...source];
    const queue: Array<[number, number]> = [[startX, startY]];
    const visited = new Uint8Array(PROFILE_PIXEL_COUNT);

    while (queue.length > 0) {
      const [x, y] = queue.shift()!;
      const idx = y * PROFILE_PIXEL_SIZE + x;
      if (visited[idx] || next[idx] !== targetVal) continue;
      visited[idx] = 1;
      next[idx] = fillVal;
      if (x > 0) queue.push([x - 1, y]);
      if (x < PROFILE_PIXEL_SIZE - 1) queue.push([x + 1, y]);
      if (y > 0) queue.push([x, y - 1]);
      if (y < PROFILE_PIXEL_SIZE - 1) queue.push([x, y + 1]);
    }
    return next;
  }, []);

  const applyToolAt = useCallback(
    (x: number, y: number, forceErase: boolean, isFirstPoint: boolean) => {
      if (x < 0 || x >= PROFILE_PIXEL_SIZE || y < 0 || y >= PROFILE_PIXEL_SIZE) return;

      if (!forceErase && tool === 'eyedropper') {
        const picked = grid[y * PROFILE_PIXEL_SIZE + x];
        if (picked > 0) {
          setSelectedColor(picked);
          setTool('pencil');
        }
        return;
      }

      if (!forceErase && tool === 'fill') {
        if (!isFirstPoint) return;
        setGrid(prev => {
          const filled = floodFill(prev, x, y, selectedColor);
          if (filled !== prev) pushHistory(prev);
          return filled;
        });
        return;
      }

      const paintVal = forceErase || tool === 'eraser' ? 0 : selectedColor;
      const isBrush = !forceErase && tool === 'brush';

      setGrid(prev => {
        const next = [...prev];
        let changed = false;

        const paintPixel = (px: number, py: number) => {
          if (px < 0 || px >= PROFILE_PIXEL_SIZE || py < 0 || py >= PROFILE_PIXEL_SIZE) return;
          const idx = py * PROFILE_PIXEL_SIZE + px;
          if (next[idx] !== paintVal) {
            next[idx] = paintVal;
            changed = true;
          }
          if (mirrorX) {
            const mx = PROFILE_PIXEL_SIZE - 1 - px;
            const mIdx = py * PROFILE_PIXEL_SIZE + mx;
            if (next[mIdx] !== paintVal) {
              next[mIdx] = paintVal;
              changed = true;
            }
          }
        };

        paintPixel(x, y);
        if (isBrush) {
          paintPixel(x + 1, y);
          paintPixel(x, y + 1);
          paintPixel(x + 1, y + 1);
        }

        if (!changed) return prev;
        if (!strokeStartedRef.current) {
          strokeStartedRef.current = true;
          pushHistory(prev);
        }
        return next;
      });
    },
    [tool, grid, selectedColor, mirrorX, floodFill, pushHistory]
  );

  const getCellFromPointer = (e: React.PointerEvent<HTMLDivElement>): [number, number] | null => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    if (relX < 0 || relY < 0 || relX >= rect.width || relY >= rect.height) return null;
    const x = Math.floor((relX / rect.width) * PROFILE_PIXEL_SIZE);
    const y = Math.floor((relY / rect.height) * PROFILE_PIXEL_SIZE);
    return [
      Math.max(0, Math.min(PROFILE_PIXEL_SIZE - 1, x)),
      Math.max(0, Math.min(PROFILE_PIXEL_SIZE - 1, y)),
    ];
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const cell = getCellFromPointer(e);
    if (!cell) return;
    activeButtonRef.current = e.button;
    strokeStartedRef.current = false;
    setIsDrawing(true);
    applyToolAt(cell[0], cell[1], e.button === 2, true);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDrawing) return;
    e.preventDefault();
    const cell = getCellFromPointer(e);
    if (!cell) return;
    applyToolAt(cell[0], cell[1], activeButtonRef.current === 2, false);
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDrawing) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }
    }
    setIsDrawing(false);
    strokeStartedRef.current = false;
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setRedoStack(r => [...r.slice(-29), [...grid]]);
    setHistory(h => h.slice(0, -1));
    setGrid(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setHistory(h => [...h.slice(-29), [...grid]]);
    setRedoStack(r => r.slice(0, -1));
    setGrid(next);
  };

  const handleClear = () => {
    if (!grid.some(v => v > 0)) return;
    pushHistory(grid);
    setGrid(createEmptyPixelGrid());
  };

  const handleLoadTemplate = (templateGrid: number[]) => {
    pushHistory(grid);
    setGrid([...templateGrid]);
  };

  const handleStampPixelText = () => {
    if (!stampText.trim()) return;
    pushHistory(grid);
    setGrid(prev => stampPixelTextOnGrid(prev, stampText, selectedColor, 5));
    setStampText('');
  };

  const handleRandomUsername = () => {
    setUsername(generateFunUsername());
    setValidationAlert(null);
  };

  const handleSave = async () => {
    setValidationAlert(null);
    const trimmedName = username.trim();
    const isChangingOrSettingUsername = trimmedName.length > 0;

    if (isChangingOrSettingUsername && !usernameCheck.valid) {
      setValidationAlert(usernameCheck.errors[0] || 'Username must have at least 10 letters and 3–7 numbers.');
      return;
    }

    setSaving(true);
    try {
      await onSaveProfile({
        displayName: trimmedName.length > 0 ? usernameCheck.trimmed : '',
        profileAvatarPixels: encodedPreview,
        profileNameStyle: nameStyle,
        profileFrameStyle: frameStyle,
        profileTitle: profileTitle.trim().slice(0, 40) || 'Farmhouse Scout',
        profileBio: profileBio.trim().slice(0, PROFILE_BIO_MAX_LENGTH),
        profileBannerTheme: bannerTheme,
      });
      audio.playCoin();
      setSaveFeedback('Profile saved!');
      window.setTimeout(() => {
        setSaving(false);
        onClose();
      }, 450);
    } catch (err) {
      console.error('Failed to save profile:', err);
      setValidationAlert('Could not save profile right now. Please try again.');
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const previewName = username.trim() || currentUser.email?.split('@')[0] || 'Adventurer';

  return (
    <div
      className="fixed inset-0 z-[75] bg-slate-950/94 flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Customize Adventurer Profile"
    >
      <div className="w-full max-w-5xl my-auto bg-slate-900 border-[3px] border-amber-400 shadow-[0_8px_0_#000,0_0_45px_rgba(0,0,0,0.8)] flex flex-col max-h-[94vh] overflow-hidden">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-slate-950 border-b-2 border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <UserIcon className="w-5 h-5 text-yellow-400 shrink-0" />
            <h2 className="font-pixel-arcade text-xs sm:text-sm text-yellow-300 font-bold tracking-wide truncate">
              ADVENTURER PROFILE STUDIO
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-yellow-300 border-2 border-black shadow-[2px_2px_0_#000] active:translate-x-[1px] active:translate-y-[1px] cursor-pointer shrink-0"
            aria-label="Close Profile Studio"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Studio Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-5">
          {/* Live Adventurer Passport Preview Banner */}
          <div className={`p-3.5 sm:p-4 border-2 ${bannerMeta.borderClass} ${bannerMeta.bgClass} shadow-[3px_3px_0_#000]`}>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3.5">
              <PixelAvatarDisplay
                encodedPixels={encodedPreview}
                frameStyle={frameStyle}
                size={68}
                fallbackClassName="w-9 h-9"
              />
              <div className="min-w-0 flex-1 text-left space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-amber-300/90 font-semibold">
                  <span>{profileTitle || 'Farmhouse Scout'}</span>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className={currentUser.emailVerified ? 'text-emerald-300' : 'text-amber-300'}>
                    {currentUser.emailVerified ? 'Verified Cloud Profile' : 'Local Profile'}
                  </span>
                </div>
                <div className={`font-pixel-arcade text-xs sm:text-sm font-bold break-words leading-snug ${nameStyleMeta.previewClass}`}>
                  {previewName}
                </div>
                {profileBio.trim() ? (
                  <p className="text-xs text-slate-200/90 leading-snug break-words">
                    “{profileBio.trim()}”
                  </p>
                ) : (
                  <p className="text-xs text-slate-400">
                    Add a custom motto below to personalize your adventurer card.
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 pt-0.5 text-[11px] text-slate-300 font-mono tabular-nums">
                  <span>Stage {saveData.unlockedLevel}/45</span>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span>{saveData.totalCoins} Coins</span>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span>{getBadgesWithStatus(saveData).filter(b => b.unlocked).length} Badges</span>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="truncate max-w-[200px] text-slate-400">{currentUser.email}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Main 2-Column Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.12fr_1fr] gap-5 items-start">
            {/* LEFT COLUMN: Big Dotted Pixel Drawing & Writing Canvas + 90-Color Palette */}
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-pixel-arcade text-[10px] sm:text-xs text-yellow-300 font-bold">
                    PIXEL AVATAR CANVAS (16×16)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Draw or write pixel art on the dotted spots below. Right-click erases.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={history.length === 0}
                    className="p-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-35 border-2 border-black text-slate-200 cursor-pointer disabled:cursor-not-allowed"
                    title="Undo"
                    aria-label="Undo stroke"
                  >
                    <Undo2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={redoStack.length === 0}
                    className="p-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-35 border-2 border-black text-slate-200 cursor-pointer disabled:cursor-not-allowed"
                    title="Redo"
                    aria-label="Redo stroke"
                  >
                    <Redo2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleClear}
                    className="p-2 bg-red-950/90 hover:bg-red-900 border-2 border-black text-red-200 cursor-pointer"
                    title="Clear canvas"
                    aria-label="Clear pixel canvas"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Drawing Tool Strip */}
              <div className="flex flex-wrap items-center gap-1.5">
                {([
                  { id: 'pencil', label: '1px', icon: Pencil, title: 'Pixel Pencil (1×1)' },
                  { id: 'brush', label: '2px', icon: Square, title: 'Chunky Pixel Brush (2×2)' },
                  { id: 'fill', label: 'Fill', icon: PaintBucket, title: 'Flood Fill Bucket' },
                  { id: 'eraser', label: 'Erase', icon: Eraser, title: 'Eraser' },
                  { id: 'eyedropper', label: 'Pick', icon: Pipette, title: 'Eyedropper Color Picker' },
                ] as const).map(item => {
                  const Icon = item.icon;
                  const active = tool === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTool(item.id)}
                      title={item.title}
                      className={`px-2.5 py-2 border-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'bg-amber-400 text-slate-950 border-black shadow-[2px_2px_0_#000]'
                          : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setMirrorX(m => !m)}
                  title="Mirror horizontal drawing"
                  className={`px-2.5 py-2 border-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    mirrorX
                      ? 'bg-sky-400 text-slate-950 border-black shadow-[2px_2px_0_#000]'
                      : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  <span>Mirror</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowDots(d => !d)}
                  title="Toggle guide dots on empty spots"
                  className={`px-2.5 py-2 border-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    showDots
                      ? 'bg-emerald-400 text-slate-950 border-black shadow-[2px_2px_0_#000]'
                      : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" />
                  <span>Dots</span>
                </button>
              </div>

              {/* BIG DRAWING BOX WITH GUIDE DOTS */}
              <div className="flex justify-center bg-slate-950 border-[3px] border-amber-500/80 p-3 sm:p-4 shadow-[4px_4px_0_#000]">
                <div
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerCancel={handleCanvasPointerUp}
                  onContextMenu={e => e.preventDefault()}
                  className="w-[272px] h-[272px] sm:w-[336px] sm:h-[336px] grid grid-cols-16 grid-rows-16 bg-slate-900 border-2 border-slate-600 touch-none select-none cursor-crosshair"
                  style={{
                    gridTemplateColumns: `repeat(${PROFILE_PIXEL_SIZE}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${PROFILE_PIXEL_SIZE}, minmax(0, 1fr))`,
                  }}
                >
                  {grid.map((colorIndex, idx) => {
                    const hex = colorIndex > 0 ? PROFILE_PALETTE_BY_INDEX[colorIndex] : undefined;
                    return (
                      <div
                        key={idx}
                        className="relative flex items-center justify-center border-[0.5px] border-slate-800/70 hover:outline hover:outline-1 hover:outline-yellow-300/90 hover:z-10"
                        style={hex ? { backgroundColor: hex } : undefined}
                      >
                        {!hex && showDots && (
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-500/70 pointer-events-none" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Pixel Writing Stamp + Quick Starter Art */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <Type className="w-3.5 h-3.5 text-amber-400" />
                    <span>Pixel Writing Stamp (1–4 chars)</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={4}
                      value={stampText}
                      onChange={e => setStampText(e.target.value)}
                      placeholder="e.g. HI!"
                      className="flex-1 min-w-0 px-2.5 py-2 bg-slate-950 border-2 border-slate-700 focus:border-amber-400 focus:outline-none text-xs font-mono text-white uppercase"
                    />
                    <button
                      type="button"
                      onClick={handleStampPixelText}
                      disabled={!stampText.trim()}
                      className="px-3 py-2 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-semibold text-xs border-2 border-black shadow-[2px_2px_0_#000] whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                    >
                      Stamp
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-slate-200 block">
                    Quick Starters (Editable)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {PIXEL_STARTER_TEMPLATES.map(tpl => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleLoadTemplate(tpl.grid)}
                        className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 text-xs font-medium cursor-pointer whitespace-nowrap"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 90-COLOR PALETTE GRID (9 rows x 10 columns = 90 distinct colors) */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-pixel-arcade text-[9.5px] text-yellow-300 font-bold">
                    90 PIXEL COLORS
                  </span>
                  <div className="flex items-center gap-2 text-xs text-slate-300">
                    <span
                      className="w-4 h-4 border border-white inline-block shrink-0"
                      style={{ backgroundColor: activeColorMeta.hex }}
                    />
                    <span className="font-medium text-slate-100">{activeColorMeta.name}</span>
                    <span className="text-slate-400 font-mono tabular-nums">#{activeColorMeta.index}/90</span>
                  </div>
                </div>

                <div className="bg-slate-950 border-2 border-slate-700 p-2">
                  <div className="grid grid-cols-10 gap-1">
                    {PROFILE_PIXEL_PALETTE.map(color => {
                      const isSelected = selectedColor === color.index && tool !== 'eraser';
                      return (
                        <button
                          key={color.index}
                          type="button"
                          onClick={() => {
                            setSelectedColor(color.index);
                            if (tool === 'eraser' || tool === 'eyedropper') {
                              setTool('pencil');
                            }
                          }}
                          title={`${color.name} (${color.row})`}
                          aria-label={`Color ${color.index}: ${color.name}`}
                          className={`no-pixel-btn h-6 sm:h-7 w-full cursor-pointer transition-transform ${
                            isSelected
                              ? 'border-2 border-white outline outline-2 outline-black scale-110 z-10 relative shadow-[0_0_0_1px_#000,inset_0_0_0_1px_#000]'
                              : 'border border-black/75 hover:scale-110 hover:z-10 hover:border-white shadow-[inset_1px_1px_0_rgba(255,255,255,0.28),inset_-1px_-1px_0_rgba(0,0,0,0.35)]'
                          }`}
                          style={{ backgroundColor: color.hex }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Username, Validation, Extra Details & Profile Styles */}
            <div className="space-y-5 lg:border-l lg:border-slate-800 lg:pl-5">
              {/* 1. Custom Username */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="profile-username-input" className="font-pixel-arcade text-[10px] text-yellow-300 font-bold">
                    ADVENTURER USERNAME
                  </label>
                  <button
                    type="button"
                    onClick={handleRandomUsername}
                    className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-600 text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>Random Idea</span>
                  </button>
                </div>

                <input
                  id="profile-username-input"
                  type="text"
                  maxLength={PROFILE_USERNAME_MAX_LENGTH}
                  value={username}
                  onChange={e => {
                    setUsername(e.target.value);
                    setValidationAlert(null);
                  }}
                  placeholder="e.g. GoldenRoosterHero2026"
                  className="w-full px-3 py-2.5 bg-slate-950 border-2 border-amber-500/70 focus:border-yellow-300 focus:outline-none text-sm text-white font-semibold"
                />

                {/* Clear non-pill validation checklist */}
                <div className="space-y-1 text-xs pt-0.5">
                  <div className={`flex items-center gap-1.5 tabular-nums ${usernameCheck.letterCount >= 10 ? 'text-emerald-300' : 'text-amber-300'}`}>
                    <Check className={`w-3.5 h-3.5 shrink-0 ${usernameCheck.letterCount >= 10 ? 'opacity-100' : 'opacity-35'}`} />
                    <span>
                      At least 10 letters ({usernameCheck.letterCount} / 10+
                      {usernameCheck.wordCount > 1 ? ` · ${usernameCheck.wordCount} words` : ''})
                    </span>
                  </div>
                  <div className={`flex items-center gap-1.5 tabular-nums ${usernameCheck.digitCount >= 3 && usernameCheck.digitCount <= 7 ? 'text-emerald-300' : 'text-amber-300'}`}>
                    <Check className={`w-3.5 h-3.5 shrink-0 ${usernameCheck.digitCount >= 3 && usernameCheck.digitCount <= 7 ? 'opacity-100' : 'opacity-35'}`} />
                    <span>
                      3 to 7 numbers ({usernameCheck.digitCount} / 3–7)
                    </span>
                  </div>
                  {usernameCheck.hasInvalidChars && (
                    <p className="text-rose-400">
                      Only letters, numbers, spaces, and _ . - &apos; ! are allowed.
                    </p>
                  )}
                </div>
              </div>

              {/* 2. Username Text Style */}
              <div className="space-y-2 pt-3 border-t border-slate-800">
                <span className="font-pixel-arcade text-[10px] text-yellow-300 font-bold block">
                  USERNAME STYLE
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PROFILE_NAME_STYLES.map(style => {
                    const active = nameStyle === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => setNameStyle(style.id)}
                        className={`px-2.5 py-2 border-2 text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-slate-800 border-yellow-400 shadow-[2px_2px_0_#000]'
                            : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <span className={`font-pixel-arcade text-[9px] font-bold block truncate ${style.previewClass}`}>
                          {style.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Avatar Frame Style */}
              <div className="space-y-2 pt-3 border-t border-slate-800">
                <span className="font-pixel-arcade text-[10px] text-yellow-300 font-bold block">
                  AVATAR FRAME
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PROFILE_FRAME_STYLES.map(frame => {
                    const active = frameStyle === frame.id;
                    return (
                      <button
                        key={frame.id}
                        type="button"
                        onClick={() => setFrameStyle(frame.id)}
                        className={`px-2.5 py-2 border-2 flex items-center gap-2 cursor-pointer transition-colors ${
                          active
                            ? 'bg-slate-800 border-yellow-400 text-white shadow-[2px_2px_0_#000]'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 border border-black shrink-0"
                          style={{ backgroundColor: frame.accentHex }}
                        />
                        <span className="text-xs font-medium truncate">{frame.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Profile Banner Theme */}
              <div className="space-y-2 pt-3 border-t border-slate-800">
                <span className="font-pixel-arcade text-[10px] text-yellow-300 font-bold block">
                  BIOME BANNER THEME
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {PROFILE_BANNER_THEMES.map(theme => {
                    const active = bannerTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setBannerTheme(theme.id)}
                        className={`px-2.5 py-2 border-2 text-xs font-semibold text-left cursor-pointer ${theme.bgClass} ${
                          active
                            ? 'border-yellow-300 text-white shadow-[2px_2px_0_#000]'
                            : 'border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <span className="truncate block">{theme.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. Adventurer Title */}
              <div className="space-y-2 pt-3 border-t border-slate-800">
                <span className="font-pixel-arcade text-[10px] text-yellow-300 font-bold block">
                  ADVENTURER TITLE
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PROFILE_TITLES.map(t => {
                    const active = profileTitle === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setProfileTitle(t)}
                        className={`px-2.5 py-1.5 border text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-amber-400 text-slate-950 border-black font-bold'
                            : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 6. Extra Profile Detail / Motto */}
              <div className="space-y-1.5 pt-3 border-t border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="profile-bio-input" className="font-pixel-arcade text-[10px] text-yellow-300 font-bold">
                    PROFILE MOTTO / BIO
                  </label>
                  <span className="text-slate-400 font-mono tabular-nums">
                    {profileBio.length}/{PROFILE_BIO_MAX_LENGTH}
                  </span>
                </div>
                <input
                  id="profile-bio-input"
                  type="text"
                  maxLength={PROFILE_BIO_MAX_LENGTH}
                  value={profileBio}
                  onChange={e => setProfileBio(e.target.value)}
                  placeholder="e.g. Dodging Falcons & jumping cactuses since Stage 1!"
                  className="w-full px-3 py-2 bg-slate-950 border-2 border-slate-700 focus:border-amber-400 focus:outline-none text-xs text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Feedback / Validation Notice */}
          {validationAlert && (
            <div className="p-3 bg-rose-950/80 border-2 border-rose-500 text-rose-200 text-xs font-medium">
              {validationAlert}
            </div>
          )}
          {saveFeedback && (
            <div className="p-3 bg-emerald-950/80 border-2 border-emerald-400 text-emerald-200 text-xs font-semibold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-300" />
              <span>{saveFeedback}</span>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-4 sm:px-5 py-3 bg-slate-950 border-t-2 border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border-2 border-black font-pixel-arcade text-[9.5px] shadow-[2px_2px_0_#000] active:translate-x-[1px] active:translate-y-[1px] cursor-pointer whitespace-nowrap"
          >
            CANCEL
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 border-2 border-black font-pixel-arcade text-[10px] font-bold shadow-[3px_3px_0_#000] active:translate-x-[1px] active:translate-y-[1px] cursor-pointer flex items-center gap-2 whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'SAVING...' : 'SAVE PROFILE'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
