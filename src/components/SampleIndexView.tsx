import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, Eye, FlaskConical, Lock, Store, Sparkles } from 'lucide-react';
import {
  SPACE_SAMPLES,
  RARITY_META,
  SampleRarity,
  SpaceSampleDef,
  getSampleProgress,
  getTotalOwnedSampleCount,
  getTotalOwnedSampleValue,
} from '../game/samples';
import { GameRenderer } from '../game/renderer';
import { SaveData } from '../game/types';

interface SampleIndexViewProps {
  saveData: SaveData;
  onReturnToMenu: () => void;
  onOpenShop: () => void;
}

type RarityFilter = 'all' | SampleRarity;

const SampleSpriteCanvas: React.FC<{
  sample: SpaceSampleDef;
  discovered: boolean;
  size: number;
  scale: number;
}> = ({ sample, discovered, size, scale }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let renderer: GameRenderer;
    try {
      renderer = new GameRenderer(canvas);
    } catch {
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const drawFrame = (now: number) => {
      const t = (now - startTime) / 1000;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.imageSmoothingEnabled = false;
      ctx.translate(size / 2, size / 2 + Math.sin(t * 2.6 + sample.value) * (size > 60 ? 4 : 1.5));
      renderer.drawSampleIconSprite(ctx, sample.shape, sample.color, sample.accent, t, scale);
      if (!discovered) {
        ctx.globalCompositeOperation = 'source-in';
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-size, -size, size * 2, size * 2);
      }
      ctx.restore();
      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [sample, discovered, size, scale]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className="block select-none"
      style={{ imageRendering: 'pixelated' }}
      aria-hidden="true"
    />
  );
};

export const SampleIndexView: React.FC<SampleIndexViewProps> = ({
  saveData,
  onReturnToMenu,
  onOpenShop,
}) => {
  const discoveredSet = useMemo(() => {
    return new Set<string>(Array.isArray(saveData.discoveredSamples) ? saveData.discoveredSamples : []);
  }, [saveData.discoveredSamples]);

  const inventory = saveData.sampleInventory || {};
  const progress = useMemo(() => getSampleProgress(saveData), [saveData]);
  const ownedCount = useMemo(() => getTotalOwnedSampleCount(saveData), [saveData]);
  const ownedValue = useMemo(() => getTotalOwnedSampleValue(saveData), [saveData]);

  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('all');
  const [foundOnly, setFoundOnly] = useState<boolean>(false);
  const [selectedId, setSelectedId] = useState<string>(() => {
    const firstFound = SPACE_SAMPLES.find(s => discoveredSet.has(s.id));
    return firstFound ? firstFound.id : SPACE_SAMPLES[0].id;
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onReturnToMenu();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onReturnToMenu]);

  const filteredSamples = useMemo(() => {
    return SPACE_SAMPLES.filter(s => {
      if (rarityFilter !== 'all' && s.rarity !== rarityFilter) return false;
      if (foundOnly && !discoveredSet.has(s.id)) return false;
      return true;
    });
  }, [rarityFilter, foundOnly, discoveredSet]);

  const selectedSample = useMemo(() => {
    return (
      filteredSamples.find(s => s.id === selectedId) ||
      SPACE_SAMPLES.find(s => s.id === selectedId) ||
      SPACE_SAMPLES[0]
    );
  }, [filteredSamples, selectedId]);

  const isSelectedFound = discoveredSet.has(selectedSample.id);
  const selectedOwned = Math.max(0, Math.floor(Number(inventory[selectedSample.id]) || 0));
  const selectedMeta = RARITY_META[selectedSample.rarity];
  const progressPct = Math.round((progress.discovered / Math.max(1, progress.total)) * 100);

  const rarityTabs: { id: RarityFilter; label: string; count: number }[] = [
    { id: 'all', label: 'ALL', count: SPACE_SAMPLES.length },
    { id: 'common', label: 'COMMON', count: SPACE_SAMPLES.filter(s => s.rarity === 'common').length },
    { id: 'uncommon', label: 'UNCOMMON', count: SPACE_SAMPLES.filter(s => s.rarity === 'uncommon').length },
    { id: 'rare', label: 'RARE', count: SPACE_SAMPLES.filter(s => s.rarity === 'rare').length },
    { id: 'epic', label: 'EPIC', count: SPACE_SAMPLES.filter(s => s.rarity === 'epic').length },
    { id: 'mythic', label: 'MYTHIC', count: SPACE_SAMPLES.filter(s => s.rarity === 'mythic').length },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 p-2.5 sm:p-4 overflow-hidden">
      <div className="w-full max-w-5xl max-h-[92vh] bg-slate-950 border-2 border-cyan-400 shadow-[0_0_45px_rgba(34,211,238,0.22)] flex flex-col overflow-hidden">
        {/* Header */}
        <header className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-slate-900 via-indigo-950/80 to-emerald-950/50 border-b-2 border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 bg-gradient-to-b from-cyan-300 to-teal-500 border-2 border-cyan-800 shadow-[0_2px_0_#083344] flex items-center justify-center shrink-0">
              <FlaskConical className="w-5 h-5 text-slate-950 stroke-[2.5]" />
            </div>
            <div className="min-w-0 flex-1 max-w-md">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-pixel-arcade text-sm sm:text-base text-cyan-300 tracking-wider truncate">
                  ROOSTRIA SAMPLE INDEX
                </h2>
                <span className="font-pixel-arcade text-[9px] text-lime-300 tabular-nums shrink-0">
                  {progress.discovered}/{progress.total} ({progressPct}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-950 border border-slate-700 mt-1.5 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-500 via-cyan-400 to-lime-300 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenShop}
              className="min-h-[38px] px-3 bg-amber-500/20 hover:bg-amber-500/35 text-yellow-300 border-2 border-amber-400 font-pixel-arcade text-[8.5px] sm:text-[9px] flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Sell collected samples to Silkie Sam"
            >
              <Store className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">SELL ({ownedCount})</span>
            </button>
            <button
              type="button"
              onClick={onReturnToMenu}
              className="min-h-[38px] px-3 bg-slate-800 hover:bg-slate-700 text-cyan-200 border-2 border-slate-600 font-pixel-arcade text-[9px] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>MENU</span>
            </button>
          </div>
        </header>

        {/* Rarity Tabs + Found Only Toggle */}
        <div className="px-4 sm:px-5 py-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2 overflow-x-auto shrink-0">
          <div className="flex items-center gap-1.5">
            {rarityTabs.map(tab => {
              const active = rarityFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRarityFilter(tab.id)}
                  className={`min-h-[32px] px-2.5 py-1 font-pixel-arcade text-[8px] sm:text-[9px] border-2 whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-cyan-400 text-slate-950 border-cyan-700 font-bold'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setFoundOnly(prev => !prev)}
            className={`min-h-[32px] px-2.5 py-1 font-pixel-arcade text-[8px] border-2 whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${
              foundOnly
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-600'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{foundOnly ? 'FOUND ONLY' : 'SHOW ALL'}</span>
          </button>
        </div>

        {/* Two-Pane Grid + Detail Inspector */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[1fr_300px] overflow-hidden">
          {/* Sample Catalog Grid */}
          <div className="overflow-y-auto p-3 sm:p-4 bg-slate-950/90 touch-pan-y">
            {filteredSamples.length === 0 ? (
              <div className="h-44 flex flex-col items-center justify-center text-center text-slate-400 border-2 border-dashed border-slate-800 p-6">
                <FlaskConical className="w-8 h-8 text-slate-600 mb-2" />
                <p className="font-pixel-arcade text-[10px] text-slate-300 mb-1">NO SAMPLES MATCH</p>
                <p className="text-xs font-body">Explore World 10 stages (47–60) with your Sampler tool [F] to collect rare samples!</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {filteredSamples.map(sample => {
                  const found = discoveredSet.has(sample.id);
                  const owned = Math.max(0, Math.floor(Number(inventory[sample.id]) || 0));
                  const meta = RARITY_META[sample.rarity];
                  const active = selectedSample.id === sample.id;

                  return (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => setSelectedId(sample.id)}
                      className={`text-left p-2 border-2 transition-all cursor-pointer flex flex-col gap-1.5 relative ${
                        active
                          ? 'bg-cyan-500/15 border-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.2)]'
                          : 'bg-slate-900/75 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-pixel-arcade text-[7px] text-slate-400 tabular-nums">{sample.code}</span>
                        {owned > 0 && (
                          <span className="font-pixel-arcade text-[7px] text-lime-300 tabular-nums">
                            x{owned}
                          </span>
                        )}
                      </div>
                      <div className="w-full h-12 bg-slate-950 border border-slate-800 flex items-center justify-center relative overflow-hidden">
                        <SampleSpriteCanvas sample={sample} discovered={found} size={46} scale={1.15} />
                        {!found && (
                          <span className="absolute inset-0 flex items-center justify-center font-pixel-arcade text-xs text-slate-500">
                            ?
                          </span>
                        )}
                      </div>
                      <div className={`font-pixel-arcade text-[8px] truncate ${found ? meta.textClass : 'text-slate-500'}`}>
                        {found ? sample.name : 'UNDISCOVERED'}
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <span className={`font-pixel-arcade text-[6.5px] ${meta.textClass}`}>
                          {meta.label}
                        </span>
                        <span className="font-pixel-arcade text-[7px] text-amber-300 tabular-nums">
                          {found ? `${sample.value}c` : '—'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected Sample Inspector */}
          <aside className="border-t md:border-t-0 md:border-l border-slate-800 bg-slate-900/60 p-4 flex flex-col justify-between gap-4 overflow-y-auto">
            <div className="space-y-3">
              <div
                className={`w-full h-36 border-2 flex flex-col items-center justify-center relative overflow-hidden ${selectedMeta.borderClass}`}
                style={{
                  background: isSelectedFound
                    ? `radial-gradient(circle at 50% 45%, ${selectedMeta.glowHex}33 0%, #0f172a 70%)`
                    : 'linear-gradient(180deg, #020617 0%, #0f172a 100%)',
                }}
              >
                <span className="absolute top-2 left-2.5 font-pixel-arcade text-[8px] text-slate-300 tabular-nums">
                  {selectedSample.code}
                </span>
                <span className={`absolute top-2 right-2.5 font-pixel-arcade text-[8px] ${selectedMeta.textClass}`}>
                  {selectedMeta.label}
                </span>
                <SampleSpriteCanvas sample={selectedSample} discovered={isSelectedFound} size={96} scale={2.4} />
                {!isSelectedFound && (
                  <Lock className="w-6 h-6 text-slate-500 absolute bottom-3" />
                )}
              </div>

              <div>
                <h3 className={`font-pixel-arcade text-xs sm:text-sm ${isSelectedFound ? 'text-yellow-300' : 'text-slate-400'}`}>
                  {isSelectedFound ? selectedSample.name : 'UNDISCOVERED SAMPLE'}
                </h3>
                <p className="text-[11px] text-cyan-300/85 font-body mt-0.5">
                  Zone: {selectedSample.zone}
                </p>
              </div>

              <p className="text-xs text-slate-200 font-body leading-relaxed bg-slate-950/75 border border-slate-800 p-2.5">
                {isSelectedFound
                  ? selectedSample.description
                  : 'Appears randomly across World 10 alien wasteland stages (47–60). Press [F] or swing near sparkling nodes with the Sampler tool to record it!'}
              </p>

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="bg-slate-950 border border-slate-800 p-2">
                  <span className="font-pixel-arcade text-[7px] text-slate-400 block mb-1">SELL VALUE</span>
                  <span className="font-pixel-arcade text-[10px] text-amber-300 tabular-nums">
                    {isSelectedFound ? `${selectedSample.value} COINS` : '???'}
                  </span>
                </div>
                <div className="bg-slate-950 border border-slate-800 p-2">
                  <span className="font-pixel-arcade text-[7px] text-slate-400 block mb-1">IN PACK</span>
                  <span className="font-pixel-arcade text-[10px] text-lime-300 tabular-nums">
                    {selectedOwned}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-800 pt-3">
              <div className="flex items-center justify-between text-[10px] font-pixel-arcade">
                <span className="text-slate-400">BAG TOTAL</span>
                <span className="text-amber-300 tabular-nums">{ownedCount} ({ownedValue}c)</span>
              </div>
              <div className="flex items-center justify-between text-[10px] font-pixel-arcade">
                <span className="text-slate-400">TOTAL SOLD</span>
                <span className="text-emerald-300 tabular-nums">{saveData.samplesSoldCount || 0}</span>
              </div>
              <button
                type="button"
                onClick={onOpenShop}
                className="w-full py-2.5 px-3 bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 font-pixel-arcade font-bold text-[10px] border-2 border-amber-700 shadow-[0_3px_0_#78350f] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>SELL AT SILKIE SAM&apos;S SHOP</span>
              </button>
              <p className="text-[10px] text-slate-400 font-body text-center leading-snug">
                Selling keeps every entry logged permanently here — replay Roostria anytime to farm more pellet coins!
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
