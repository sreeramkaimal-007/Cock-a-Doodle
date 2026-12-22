import { SaveData } from './types';

export type SampleRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'mythic';

export type SampleShape =
  | 'crystal'
  | 'orb'
  | 'shard'
  | 'spore'
  | 'core'
  | 'geode'
  | 'vial'
  | 'fossil'
  | 'prisma'
  | 'relic';

export interface SpaceSampleDef {
  id: string;
  code: string;
  name: string;
  rarity: SampleRarity;
  value: number;
  color: string;
  accent: string;
  shape: SampleShape;
  zone: string;
  description: string;
  weight: number;
}

export const RARITY_META: Record<
  SampleRarity,
  { label: string; textClass: string; borderClass: string; bgClass: string; glowHex: string; order: number }
> = {
  common: {
    label: 'COMMON',
    textClass: 'text-slate-200',
    borderClass: 'border-slate-500',
    bgClass: 'bg-slate-800/80',
    glowHex: '#94a3b8',
    order: 0,
  },
  uncommon: {
    label: 'UNCOMMON',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-500',
    bgClass: 'bg-emerald-950/70',
    glowHex: '#34d399',
    order: 1,
  },
  rare: {
    label: 'RARE',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400',
    bgClass: 'bg-sky-950/70',
    glowHex: '#38bdf8',
    order: 2,
  },
  epic: {
    label: 'EPIC',
    textClass: 'text-purple-300',
    borderClass: 'border-purple-400',
    bgClass: 'bg-purple-950/70',
    glowHex: '#c084fc',
    order: 3,
  },
  mythic: {
    label: 'MYTHIC',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-400',
    bgClass: 'bg-amber-950/70',
    glowHex: '#fbbf24',
    order: 4,
  },
};

type SampleSeed = [
  string, // name
  SampleRarity,
  number, // sell value in pellet coins
  string, // color
  string, // accent
  SampleShape,
  string, // zone
  string  // description
];

const SAMPLE_SEEDS: SampleSeed[] = [
  // ── COMMON (20) ──
  ['Roostrian Dust', 'common', 18, '#94a3b8', '#e2e8f0', 'orb', 'Wasteland Flats', 'Fine lavender-grey mineral dust swept across the empty craters of Roostria.'],
  ['Crater Basalt Chip', 'common', 20, '#64748b', '#94a3b8', 'shard', 'Wasteland Flats', 'Jagged fragment of volcanic alien stone veined with faint cyan grit.'],
  ['Cyan Silt Vial', 'common', 22, '#06b6d4', '#67e8f9', 'vial', 'Dust Basins', 'Silky teal silt that settles softly inside glass sampler tubes.'],
  ['Spiral Bark Flake', 'common', 20, '#4c1d95', '#a855f7', 'fossil', 'Spore Groves', 'Peeled outer rind from a twisted Spiral Bulb tree.'],
  ['Dull Nebula Pebble', 'common', 16, '#6366f1', '#c7d2fe', 'orb', 'Wasteland Flats', 'Smooth cosmic pebble tumbled flat by dry Roostrian winds.'],
  ['Pale Spore Puff', 'common', 24, '#a7f3d0', '#ecfdf5', 'spore', 'Spore Groves', 'Light buoyant spore that floats upward when warmed by a flashlight.'],
  ['Slate Circuit Scrap', 'common', 25, '#475569', '#38bdf8', 'relic', 'Relay Ruins', 'Weathered metallic shard dropped off an ancient sci-fi pylon.'],
  ['Faint Quartz Sliver', 'common', 22, '#38bdf8', '#e0f2fe', 'crystal', 'Crystal Fields', 'Thin translucent prism sliver humming very quietly.'],
  ['Acid Moss Clump', 'common', 24, '#65a30d', '#bef264', 'spore', 'Geyser Vents', 'Hardy neon moss clinging to rocks just outside toxic fume range.'],
  ['Ash-Glass Bead', 'common', 20, '#71717a', '#d4d4d8', 'orb', 'Geyser Vents', 'Tiny glossy sphere melted inside the mouth of a dormant fissure.'],
  ['Umbrella Tendril Tip', 'common', 23, '#0e7490', '#22d3ee', 'fossil', 'Canopy Wastes', 'Dangling cyan filament shed by an Umbrella Tendril tree.'],
  ['Rusty Bolt Core', 'common', 18, '#78716c', '#f59e0b', 'core', 'Relay Ruins', 'Old fastener bolt crafted from an unfamiliar lightweight alloy.'],
  ['Misty Sulfur Grain', 'common', 26, '#ca8a04', '#fef08a', 'shard', 'Geyser Vents', 'Pale yellow grain that smells faintly of rotten eggs and static.'],
  ['Indigo Chalk Lump', 'common', 19, '#4338ca', '#818cf8', 'geode', 'Wasteland Flats', 'Powdery violet stone used to trace safe paths between craters.'],
  ['Hollow Pod Husk', 'common', 21, '#0d9488', '#5eead4', 'fossil', 'Spore Groves', 'Empty bell-shaped shell left behind by a drifting sky spore.'],
  ['Static Wire Coil', 'common', 25, '#64748b', '#fde047', 'relic', 'Relay Ruins', 'Tightly wound alien filament that still tingles slightly on touch.'],
  ['Frosted Basalt Dew', 'common', 24, '#7dd3fc', '#f0f9ff', 'vial', 'Moonlit Ridge', 'Chilly condensation gathered beneath twin alien moons.'],
  ['Pebble-Scale Shell', 'common', 22, '#3b82f6', '#93c5fd', 'fossil', 'Zlorp Marsh', 'Shed outer slime-scale washed up where blue Zlorps roam.'],
  ['Bitter Salt Shard', 'common', 20, '#cbd5e1', '#f8fafc', 'crystal', 'Salt Flats', 'Brittle pale salt crystal left by ancient vanished seas.'],
  ['Dim Signal Lens', 'common', 26, '#1e40af', '#60a5fa', 'prisma', 'Relay Ruins', 'Tiny cracked lens from an abandoned wasteland beacon.'],

  // ── UNCOMMON (18) ──
  ['Blue Zlorp Gel', 'uncommon', 42, '#0284c7', '#7dd3fc', 'vial', 'Zlorp Marsh', 'Wobbly sapphire slime sample collected from a passing blue Zlorp.'],
  ['Green Zlorp Gel', 'uncommon', 45, '#16a34a', '#86efac', 'vial', 'Zlorp Marsh', 'Bouncy emerald gel that quivers when you tap the glass tube.'],
  ['Glowing Bulb Seed', 'uncommon', 48, '#22d3ee', '#c084fc', 'spore', 'Spore Groves', 'Bioluminescent seed pulsing softly in alternating cyan and violet.'],
  ['Geyser Fume Ampoule', 'uncommon', 52, '#84cc16', '#ecfccb', 'vial', 'Geyser Vents', 'Sealed vial of swirling toxic steam—handle with sturdy talons!'],
  ['Crystal Bark Tooth', 'uncommon', 50, '#9333ea', '#e879f9', 'crystal', 'Crystal Fields', 'Sharp faceted shard chipped cleanly off a Crystal Bark trunk.'],
  ['Lunar Glass Shard', 'uncommon', 44, '#818cf8', '#e0e7ff', 'shard', 'Moonlit Ridge', 'Mirror-smooth obsidian glass cooled by an ancient meteor blast.'],
  ['Conduit Glow Rod', 'uncommon', 55, '#0891b2', '#67e8f9', 'core', 'Relay Ruins', 'Miniature glowing power rod humming with stored moonlight.'],
  ['Acid Lichen Rosette', 'uncommon', 46, '#4d7c0f', '#a3e635', 'spore', 'Geyser Vents', 'Radiating bright green lichen ring thriving on warm toxic vents.'],
  ['Violet Geode Half', 'uncommon', 54, '#6d28d9', '#ddd6fe', 'geode', 'Crystal Fields', 'Cracked hollow stone bursting with tiny needle-sharp purple teeth.'],
  ['Tentacle Suction Pad', 'uncommon', 50, '#0369a1', '#38bdf8', 'fossil', 'Zlorp Marsh', 'Rubber-like alien ring that clings stubbornly to anything smooth.'],
  ['Sat-Dish Mirror Tile', 'uncommon', 56, '#94a3b8', '#f8fafc', 'prisma', 'Relay Ruins', 'Reflective ceramic tile still aligned toward distant star clusters.'],
  ['Moonbeam Amber', 'uncommon', 58, '#d97706', '#fde68a', 'orb', 'Moonlit Ridge', 'Golden alien resin trapping sparkling specks of silver dust.'],
  ['Singing Sand Vial', 'uncommon', 48, '#a855f7', '#f5d0fe', 'vial', 'Dust Basins', 'Fine violet dunes sand that whistles when shaken gently.'],
  ['Spore-Cap Umbrella', 'uncommon', 46, '#0f766e', '#5eead4', 'spore', 'Canopy Wastes', 'Miniature translucent cap glowing pale aqua from underneath.'],
  ['Ion Capacitor Cube', 'uncommon', 60, '#2563eb', '#93c5fd', 'core', 'Relay Ruins', 'Compact alien battery still carrying a faint blue spark.'],
  ['Toxic Slag Nugget', 'uncommon', 52, '#65a30d', '#fef08a', 'geode', 'Geyser Vents', 'Bubbled mineral lump crusted with dried green geyser residue.'],
  ['Rift-Glass Prism', 'uncommon', 58, '#06b6d4', '#f0abfc', 'prisma', 'Crystal Fields', 'Splits ordinary daylight into eerie teal and magenta stripes.'],
  ['Crater Star-Shell', 'uncommon', 50, '#4f46e5', '#a5b4fc', 'fossil', 'Salt Flats', 'Five-pointed fossilized crust left by an ancient Roostrian organism.'],

  // ── RARE (15) ──
  ['Evolved Venom Pearl', 'rare', 95, '#84cc16', '#facc15', 'orb', 'Toxic Basin', 'Crystallized slime pearl formed inside an evolved Spitter Zlorp.'],
  ['Twin-Moon Opal', 'rare', 105, '#38bdf8', '#e879f9', 'geode', 'Moonlit Ridge', 'Shimmers cyan on the left face and magenta on the right under moonlight.'],
  ['Archway Energy Chip', 'rare', 110, '#a855f7', '#67e8f9', 'relic', 'Alien Arches', 'Floating sliver carved from the glowing core inside a wasteland arch.'],
  ['Plasma Bloom Spore', 'rare', 100, '#06b6d4', '#fde047', 'spore', 'Spore Groves', 'Rare drifting bloom that pops with harmless electric sparks.'],
  ['Obsidian Fume Crown', 'rare', 115, '#1e293b', '#84cc16', 'crystal', 'Geyser Vents', 'Towering cluster of black needles rimmed with glowing toxic lime.'],
  ['Star-Map Tablet', 'rare', 125, '#334155', '#38bdf8', 'relic', 'Relay Ruins', 'Etched alloy plate charting twelve unknown stars past Roostria.'],
  ['Prism Feather Shard', 'rare', 118, '#f472b6', '#67e8f9', 'prisma', 'Crystal Fields', 'Strange feather-shaped crystal hinting ancient birds once flew here!'],
  ['Deep Crater Magnet', 'rare', 108, '#4f46e5', '#c4b5fd', 'core', 'Dust Basins', 'Dense orbital iron lump that makes compass needles spin wildly.'],
  ['Biolume Heart Bulb', 'rare', 112, '#0ea5e9', '#a855f7', 'orb', 'Canopy Wastes', 'Throbbing translucent bulb gathered from a giant Spiral Bulb crown.'],
  ['Neon Sulfur Geode', 'rare', 120, '#eab308', '#84cc16', 'geode', 'Geyser Vents', 'Hollow vent stone filled with radiant golden-green crystal spikes.'],
  ['Alien Compass Ring', 'rare', 128, '#0284c7', '#fde047', 'relic', 'Alien Arches', 'Floating brass-teal gyroscope that always tilts toward the ringed planet.'],
  ['Zero-G Droplet', 'rare', 115, '#67e8f9', '#f8fafc', 'vial', 'Moonlit Ridge', 'Liquid silver-blue bead suspended impossibly in the center of its vial.'],
  ['Rift-Bark Heartwood', 'rare', 106, '#7e22ce', '#f0abfc', 'fossil', 'Crystal Fields', 'Petrified spiral core glowing with crisscrossing violet energy veins.'],
  ['Zlorp Acid Crown', 'rare', 130, '#22c55e', '#38bdf8', 'shard', 'Toxic Basin', 'Shed crest ridge from a rare alpha Spitter Zlorp.'],
  ['Quantum Relay Diode', 'rare', 122, '#2563eb', '#22d3ee', 'core', 'Relay Ruins', 'Synchronized glass switch that ticks at exactly one cosmic heartbeat.'],

  // ── EPIC (10) ──
  ['Ringed Planet Ember', 'epic', 195, '#9333ea', '#fde047', 'core', 'Outer Ridge', 'Warm violet ember fragment pulled down from the giant ringed planet sky.'],
  ['Aether Geode Matrix', 'epic', 210, '#06b6d4', '#f472b6', 'geode', 'Crystal Fields', 'Massive multi-layered crystal cave inside a single pocket-sized stone.'],
  ['Starlight Vial', 'epic', 225, '#fde047', '#38bdf8', 'vial', 'Moonlit Ridge', 'Bottled shimmer of pure alien starlight that never dims in darkness.'],
  ['Singularity Bead', 'epic', 240, '#312e81', '#a855f7', 'orb', 'Void Trench', 'Pitch-black hovering sphere ringed with a razor-thin lavender halo.'],
  ['Apex Zlorp Nucleus', 'epic', 230, '#10b981', '#a3e635', 'core', 'Toxic Basin', 'Iridescent glowing core suspended inside the toughest toxic Zlorps.'],
  ['Kronos Beacon Relic', 'epic', 250, '#475569', '#facc15', 'relic', 'Alien Arches', 'Ancient sci-fi astrolabe whispering faint harmonic tones into the wind.'],
  ['Nebula Lotus Spore', 'epic', 215, '#ec4899', '#67e8f9', 'spore', 'Spore Groves', 'Unfolds glowing pastel petals every time a comet passes overhead.'],
  ['Prism Spire Shard', 'epic', 220, '#0ea5e9', '#fef08a', 'prisma', 'Crystal Fields', 'Perfectly symmetrical alien shard refracting five separate rainbows.'],
  ['Hyper-Geyser Core', 'epic', 235, '#84cc16', '#f97316', 'crystal', 'Geyser Vents', 'Incandescent lime-gold crystal forged deep beneath the loudest geysers.'],
  ['Celestial Egg Fossil', 'epic', 260, '#f8fafc', '#c084fc', 'fossil', 'Ancient Citadel', 'Smooth pearlescent fossil resembling a tiny cosmic chicken egg!'],

  // ── MYTHIC (7) ──
  ['Heart of Roostria', 'mythic', 380, '#facc15', '#ec4899', 'core', 'Core of Roostria', 'Legendary golden-rose energy heart pulsing at the soul of the planet.'],
  ['Astral Phoenix Tear', 'mythic', 350, '#38bdf8', '#fde047', 'vial', 'Core of Roostria', 'A single luminous drop of starfire cooled inside a mythic sapphire flask.'],
  ['Void-Crown Relic', 'mythic', 410, '#c084fc', '#fde047', 'relic', 'Alien Citadel', 'Tiny levitating crown forged by the vanished builders of the wasteland arches.'],
  ['Cosmic Egg of Dawn', 'mythic', 450, '#fde047', '#67e8f9', 'orb', 'Core of Roostria', 'Hums with ancient warmth—Silkie Sam swears it belongs in a royal museum!'],
  ['Eternal Prism Shard', 'mythic', 365, '#f472b6', '#22d3ee', 'prisma', 'Crystal Zenith', 'Bends light across every color imaginable and hums a cheerful lullaby.'],
  ['Genesis Spore Bloom', 'mythic', 340, '#4ade80', '#fde047', 'spore', 'Elder Grove', 'The first seed that sprouted life across the silent alien wasteland.'],
  ['Omega Beacon Crystal', 'mythic', 420, '#06b6d4', '#facc15', 'crystal', 'Core of Roostria', 'Towers with twin rings of gold and cyan light—pure cosmic perfection!'],
];

const RARITY_WEIGHT: Record<SampleRarity, number> = {
  common: 100,
  uncommon: 58,
  rare: 28,
  epic: 11,
  mythic: 4,
};

export const SPACE_SAMPLES: SpaceSampleDef[] = SAMPLE_SEEDS.map((seed, idx) => {
  const [name, rarity, value, color, accent, shape, zone, description] = seed;
  return {
    id: `sample_${String(idx + 1).padStart(2, '0')}`,
    code: `SP-${String(idx + 1).padStart(2, '0')}`,
    name,
    rarity,
    value,
    color,
    accent,
    shape,
    zone,
    description,
    weight: RARITY_WEIGHT[rarity],
  };
});

const SAMPLE_BY_ID = new Map<string, SpaceSampleDef>(SPACE_SAMPLES.map(s => [s.id, s]));

export function getSampleById(id: string): SpaceSampleDef | undefined {
  return SAMPLE_BY_ID.get(id);
}

export function isValidSampleId(id: string): boolean {
  return SAMPLE_BY_ID.has(id);
}

export function pickRandomSampleForStage(levelId: number): SpaceSampleDef {
  // Higher wasteland stages (47..60) gradually increase chance of Rare/Epic/Mythic samples
  const stageTier = Math.max(0, Math.min(13, levelId - 47));
  const weighted = SPACE_SAMPLES.map(sample => {
    let w = sample.weight;
    if (sample.rarity === 'uncommon') w *= 1 + stageTier * 0.08;
    if (sample.rarity === 'rare') w *= 1 + stageTier * 0.16;
    if (sample.rarity === 'epic') w *= 1 + stageTier * 0.25;
    if (sample.rarity === 'mythic') w *= 1 + stageTier * 0.35;
    return { sample, w };
  });
  const totalW = weighted.reduce((acc, item) => acc + item.w, 0);
  let roll = Math.random() * totalW;
  for (const item of weighted) {
    roll -= item.w;
    if (roll <= 0) return item.sample;
  }
  return weighted[0].sample;
}

/**
 * Randomly decides which candidate sample spots actually materialize on this visit.
 * "Sometimes they appear and sometimes they don't!"
 */
export function rollStageSampleSpawns(
  levelId: number,
  spots: { id: string; x: number; y: number }[],
  appearChance = 0.62
): {
  id: string;
  sampleId: string;
  x: number;
  y: number;
  present: boolean;
  collected: boolean;
  bobOffset: number;
  scanProgress: number;
}[] {
  const result = spots.map((spot, idx) => {
    const picked = pickRandomSampleForStage(levelId);
    const present = Math.random() < appearChance;
    return {
      id: spot.id,
      sampleId: picked.id,
      x: spot.x,
      y: spot.y,
      present,
      collected: false,
      bobOffset: idx * 1.15,
      scanProgress: 0,
    };
  });
  return result;
}

export function getSampleProgress(saveData: SaveData): { discovered: number; total: number } {
  const set = new Set<string>(
    Array.isArray(saveData.discoveredSamples)
      ? saveData.discoveredSamples.filter(id => SAMPLE_BY_ID.has(id))
      : []
  );
  return { discovered: set.size, total: SPACE_SAMPLES.length };
}

export function getSampleInventoryEntries(
  saveData: SaveData
): { sample: SpaceSampleDef; count: number; totalValue: number }[] {
  const inv = saveData.sampleInventory || {};
  const entries: { sample: SpaceSampleDef; count: number; totalValue: number }[] = [];
  for (const sample of SPACE_SAMPLES) {
    const count = Math.max(0, Math.floor(Number(inv[sample.id]) || 0));
    if (count > 0) {
      entries.push({ sample, count, totalValue: count * sample.value });
    }
  }
  return entries.sort((a, b) => RARITY_META[b.sample.rarity].order - RARITY_META[a.sample.rarity].order || b.sample.value - a.sample.value);
}

export function getTotalOwnedSampleCount(saveData: SaveData): number {
  const inv = saveData.sampleInventory || {};
  let total = 0;
  for (const key of Object.keys(inv)) {
    if (!SAMPLE_BY_ID.has(key)) continue;
    total += Math.max(0, Math.floor(Number(inv[key]) || 0));
  }
  return total;
}

export function getTotalOwnedSampleValue(saveData: SaveData): number {
  return getSampleInventoryEntries(saveData).reduce((sum, e) => sum + e.totalValue, 0);
}
