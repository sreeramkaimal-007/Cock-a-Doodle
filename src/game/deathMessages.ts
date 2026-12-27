export type DeathCause =
  | 'wolf'
  | 'fox'
  | 'bear'
  | 'snake'
  | 'poison'
  | 'falcon'
  | 'shark'
  | 'crocodile'
  | 'alligator'
  | 'farmer'
  | 'cockatrice_boss'
  | 'cockatrice_fire'
  | 'thunder'
  | 'cactus'
  | 'spikes'
  | 'volcano'
  | 'boulder'
  | 'ocean_rock'
  | 'raft_drown'
  | 'raft_crash'
  | 'pit'
  | 'roostria_void'
  | 'zlorp'
  | 'toxic_waste'
  | 'geyser'
  | 'the_reptilian'
  | 'reptilian_venom'
  | 'space_lizard'
  | 'generic';

export type PlayerHurtEffect =
  | 'electrocuted'
  | 'pricked'
  | 'spiked'
  | 'burned'
  | 'squashed'
  | 'poisoned'
  | 'mauled'
  | 'falling';

export type DeathIconType =
  | 'lightning'
  | 'cactus'
  | 'fire'
  | 'boulder'
  | 'spikes'
  | 'poison'
  | 'claw'
  | 'fall'
  | 'crown'
  | 'shark'
  | 'alligator'
  | 'drown'
  | 'farmer';

export interface DeathMessage {
  cause: DeathCause;
  badge: string;
  loadingTitle: string;
  headline: string;
  subtitle: string;
  tip: string;
  accentColor: string;
  borderColor: string;
  iconType: DeathIconType;
}

interface DeathMessageVariant {
  loadingTitle: string;
  headline: string;
  subtitle: string;
}

interface DeathCauseCatalogEntry {
  badge: string;
  tip: string;
  accentColor: string;
  borderColor: string;
  iconType: DeathIconType;
  variants: DeathMessageVariant[];
}

const DEATH_CATALOG: Record<DeathCause, DeathCauseCatalogEntry> = {
  thunder: {
    badge: 'THUNDER CLOUD STRIKE',
    tip: 'Watch for dark rumbling clouds and sprint clear when lightning flashes!',
    accentColor: '#38bdf8',
    borderColor: '#0ea5e9',
    iconType: 'lightning',
    variants: [
      {
        loadingTitle: 'ZAP! EXTRA CRISPY CHICKEN!',
        headline: 'ELECTROCUTED!',
        subtitle: 'A thunder cloud turned your feathers into static fuzz!',
      },
      {
        loadingTitle: 'SHOCKINGLY FRIED!',
        headline: 'STRUCK BY LIGHTNING!',
        subtitle: 'One million volts straight from an angry storm cloud!',
      },
      {
        loadingTitle: 'BZZZT! FEATHERS ON END!',
        headline: 'THUNDER-ZAPPED!',
        subtitle: 'Even your chicken bones lit up like an X-ray!',
      },
    ],
  },
  cactus: {
    badge: 'DESERT CACTUS PRICK',
    tip: 'Jump high over desert cactuses — their sharp needles poke past the edges!',
    accentColor: '#a3e635',
    borderColor: '#65a30d',
    iconType: 'cactus',
    variants: [
      {
        loadingTitle: 'OUCH! PRICKED TO PIECES!',
        headline: 'CACTUS PIN-CUSHION!',
        subtitle: 'You got way too cozy with a spiky desert cactus!',
      },
      {
        loadingTitle: 'CACTUS 1, FEATHERS 0!',
        headline: 'NEEDLED BY A CACTUS!',
        subtitle: 'Desert cactuses do NOT appreciate chicken hugs!',
      },
      {
        loadingTitle: 'TOO CLOSE TO THE SPINES!',
        headline: 'PRICKED OUT!',
        subtitle: 'Sharp desert needles sent your plumage flying!',
      },
    ],
  },
  spikes: {
    badge: 'RAZOR SPIKE HAZARD',
    tip: 'Time your jump cleanly to clear every row of spikes!',
    accentColor: '#e2e8f0',
    borderColor: '#94a3b8',
    iconType: 'spikes',
    variants: [
      {
        loadingTitle: 'YOWCH! POINTY LANDING!',
        headline: 'IMPALED ON SPIKES!',
        subtitle: 'Those floor spikes were sharper than a rooster spur!',
      },
      {
        loadingTitle: 'WATCH YOUR CLAWS!',
        headline: 'SPIKED OUT!',
        subtitle: 'You landed right on a bed of gleaming spikes!',
      },
    ],
  },
  volcano: {
    badge: 'VOLCANIC ERUPTION',
    tip: 'Wait for the volcano rumble and flying magma blobs to cool before crossing!',
    accentColor: '#fb923c',
    borderColor: '#ea580c',
    iconType: 'fire',
    variants: [
      {
        loadingTitle: 'SIZZLE! HOT WING ALERT!',
        headline: 'ROASTED BY LAVA!',
        subtitle: 'An erupting volcano served up extra-spicy drumsticks!',
      },
      {
        loadingTitle: 'TOO HOT TO TROT!',
        headline: 'VOLCANO BARBECUED!',
        subtitle: 'Molten magma singed every last tail feather!',
      },
    ],
  },
  boulder: {
    badge: 'ROLLING BOULDER',
    tip: 'Listen for the stone drop and hop cleanly over rolling temple boulders!',
    accentColor: '#cbd5e1',
    borderColor: '#64748b',
    iconType: 'boulder',
    variants: [
      {
        loadingTitle: 'SQUISH! CHICKEN PANCAKE!',
        headline: 'FLATTENED BY A BOULDER!',
        subtitle: 'A giant rolling boulder pressed you flat as a tortilla!',
      },
      {
        loadingTitle: 'ROCKED SOLID!',
        headline: 'SQUASHED FLAT!',
        subtitle: 'A runaway stone boulder rolled right over your coop dreams!',
      },
    ],
  },
  ocean_rock: {
    badge: 'COASTAL SEA ROCKS',
    tip: 'Steer your raft up and down with W/S or Up/Down arrows to dodge jagged rocks!',
    accentColor: '#38bdf8',
    borderColor: '#0284c7',
    iconType: 'boulder',
    variants: [
      {
        loadingTitle: 'CRUNCH! RAFT SPLINTERED!',
        headline: 'SHIPWRECKED!',
        subtitle: 'Jagged coastal rocks smashed your wooden raft apart!',
      },
      {
        loadingTitle: 'ABANDON RAFT!',
        headline: 'ROCKED AT SEA!',
        subtitle: 'Rough waves drove your raft straight into coastal boulders!',
      },
    ],
  },
  raft_drown: {
    badge: 'RAFT SHATTERED · DROWNED',
    tip: 'Protect your wooden raft from rocks and predators — once it breaks, you sink and drown!',
    accentColor: '#38bdf8',
    borderColor: '#0284c7',
    iconType: 'drown',
    variants: [
      {
        loadingTitle: 'BLUB... BLUB... BLUB...',
        headline: 'DROWNED AT SEA!',
        subtitle: 'Your raft splintered apart and the deep waves pulled you under!',
      },
      {
        loadingTitle: 'RAFT SUNK! NO LIFEJACKET!',
        headline: 'SLEPT WITH THE FISHES!',
        subtitle: 'Without a working raft, soggy feathers sink like a stone!',
      },
      {
        loadingTitle: 'GLUG! GLUG! SPLASH!',
        headline: 'SUNK TO THE BOTTOM!',
        subtitle: 'Your broken raft left you stranded in the swirling waves!',
      },
    ],
  },
  raft_crash: {
    badge: 'MANGROVE BANK CRASH',
    tip: 'Keep your raft inside the wide bayou channel — crashing into the mangrove land destroys your raft instantly, even with the Phoenix Feather!',
    accentColor: '#84cc16',
    borderColor: '#4d7c0f',
    iconType: 'drown',
    variants: [
      {
        loadingTitle: 'CRUNCH! MANGROVE WRECK!',
        headline: 'CRASHED INTO THE BANK!',
        subtitle: 'Your raft slammed straight into the tangled mangrove mudbank and shattered!',
      },
      {
        loadingTitle: 'TIMBER! SWAMP WIPEOUT!',
        headline: 'SMASHED ON THE MUDBANK!',
        subtitle: 'Roots, mud, and splinters ended your swamp voyage on the spot!',
      },
      {
        loadingTitle: 'BAYOU SPLINTERS!',
        headline: 'WRECKED ON THE SHORE!',
        subtitle: 'Even the Phoenix Feather could not save a raft smashed against the mangroves!',
      },
    ],
  },
  wolf: {
    badge: 'PACK WOLF ATTACK',
    tip: 'Wolves take 4 Hearts to beat — bounce from above or peck/slash cleanly between lunges!',
    accentColor: '#f87171',
    borderColor: '#dc2626',
    iconType: 'claw',
    variants: [
      {
        loadingTitle: 'CHOMPED BY A WOLF!',
        headline: 'WOLF DINNER!',
        subtitle: 'A snarling pack wolf beat you to the punch!',
      },
      {
        loadingTitle: 'OUT-HOWLED IN THE WILDS!',
        headline: 'MAULED BY A WOLF!',
        subtitle: 'Sharp wolf fangs caught you off guard!',
      },
    ],
  },
  fox: {
    badge: 'SLY FOX AMBUSH',
    tip: 'Foxes take 4 Hearts to beat (same as Wolves) — jump-stomp or raise your shield as they dart in!',
    accentColor: '#fb923c',
    borderColor: '#ea580c',
    iconType: 'claw',
    variants: [
      {
        loadingTitle: 'OUTFOXED!',
        headline: 'SNATCHED BY A FOX!',
        subtitle: 'A sly red fox raided your adventure like a henhouse!',
      },
      {
        loadingTitle: 'TOO SLY TO FLY BY!',
        headline: 'CAUGHT BY A FOX!',
        subtitle: 'Quick paws and sneaky teeth got the best of you!',
      },
    ],
  },
  bear: {
    badge: 'GRIZZLY BEAR SLAM',
    tip: 'Bears take 6 Hearts to beat and hit hard — stomp from above or step back after every strike!',
    accentColor: '#f59e0b',
    borderColor: '#b45309',
    iconType: 'claw',
    variants: [
      {
        loadingTitle: 'WHAM! BEAR PAW KO!',
        headline: 'MAULED BY A BEAR!',
        subtitle: 'One giant grizzly swipe sent feathers flying!',
      },
      {
        loadingTitle: 'UNBEARABLE DEFEAT!',
        headline: 'CRUSHED BY A BEAR!',
        subtitle: 'You wrestled a forest grizzly and the bear won!',
      },
    ],
  },
  snake: {
    badge: 'VENOMOUS SNAKE FANGS',
    tip: 'Snakes take 3 Hearts to beat — leap over striking fangs or block venom with your shield!',
    accentColor: '#4ade80',
    borderColor: '#16a34a',
    iconType: 'poison',
    variants: [
      {
        loadingTitle: 'HISSS! FANG STRIKE!',
        headline: 'BITTEN BY A SNAKE!',
        subtitle: 'A sneaky venomous serpent struck from the grass!',
      },
      {
        loadingTitle: 'SERPENT AMBUSH!',
        headline: 'STRUCK BY A SNAKE!',
        subtitle: 'Twin toxic fangs put an end to your strut!',
      },
    ],
  },
  poison: {
    badge: 'TOXIC SNAKE VENOM',
    tip: 'Dodge snake bites carefully — venom drains half your hearts over time!',
    accentColor: '#4ade80',
    borderColor: '#15803d',
    iconType: 'poison',
    variants: [
      {
        loadingTitle: 'WOOZY... VENOM TOOK OVER!',
        headline: 'POISONED!',
        subtitle: 'Deadly serpent venom drained your very last heart!',
      },
      {
        loadingTitle: 'TOXIC KNOCKOUT!',
        headline: 'SUCCUMBED TO VENOM!',
        subtitle: 'Green poison bubbles overwhelmed your brave plumage!',
      },
    ],
  },
  falcon: {
    badge: 'DESERT FALCON SWOOP',
    tip: 'Falcons take 5 Hearts to beat — hold S or Down Arrow to CROUCH under swooping talons!',
    accentColor: '#fbbf24',
    borderColor: '#d97706',
    iconType: 'claw',
    variants: [
      {
        loadingTitle: 'SWOOPED FROM THE SKIES!',
        headline: 'SNATCHED BY A FALCON!',
        subtitle: 'A diving desert falcon clocked you with razor talons!',
      },
      {
        loadingTitle: 'FORGOT TO DUCK!',
        headline: 'TALONED BY A FALCON!',
        subtitle: 'Next time crouch low when you hear that desert screech!',
      },
    ],
  },
  shark: {
    badge: 'GREAT SEA SHARK',
    tip: 'Sharks take 7 Hearts to beat — watch for boiling bubbles and steer clear or counter-slash!',
    accentColor: '#38bdf8',
    borderColor: '#0369a1',
    iconType: 'shark',
    variants: [
      {
        loadingTitle: 'CHOMP! SHARK BAIT!',
        headline: 'BITTEN BY A SHARK!',
        subtitle: 'A lunging sea shark mistook your chicken raft for lunch!',
      },
      {
        loadingTitle: 'JAWS OF THE COAST!',
        headline: 'CHOMPED AT SEA!',
        subtitle: 'A hungry ocean shark leaped right out of the waves!',
      },
    ],
  },
  farmer: {
    badge: 'OLD FARMER JED',
    tip: 'Hop over Farmer Jed’s pitchfork lunges and peck his boots with X / K!',
    accentColor: '#facc15',
    borderColor: '#ca8a04',
    iconType: 'farmer',
    variants: [
      {
        loadingTitle: 'BACK TO THE COOP!',
        headline: 'CAUGHT BY FARMER JED!',
        subtitle: 'Old Farmer Jed chased you down with his trusty pitchfork!',
      },
      {
        loadingTitle: 'BONK! FLYING HAY BALE!',
        headline: 'OUT-FARMED BY JED!',
        subtitle: 'Farmer Jed proved he still runs the barnyard!',
      },
    ],
  },
  cockatrice_fire: {
    badge: 'COCKATRICE INFERNO FLAME',
    tip: 'Hold S / Down Arrow with your shield to block the Cockatrice’s Inferno Flame!',
    accentColor: '#f97316',
    borderColor: '#c2410c',
    iconType: 'fire',
    variants: [
      {
        loadingTitle: 'SCORCHED BY DRAGON FIRE!',
        headline: 'COCKATRICE INFERNO!',
        subtitle: 'The Cockatrice King’s blazing flame breath broiled you!',
      },
      {
        loadingTitle: 'UP IN SMOKE!',
        headline: 'INCINERATED!',
        subtitle: 'Raise your shield next time the Cockatrice inhales fire!',
      },
    ],
  },
  cockatrice_boss: {
    badge: 'THE COCKATRICE KING',
    tip: 'Hit his Gold Crown ONLY when he slashes his claws or bites with his fangs — dodge Stomp, 360 Tail Whip, and Fire Beam!',
    accentColor: '#facc15',
    borderColor: '#e11d48',
    iconType: 'crown',
    variants: [
      {
        loadingTitle: 'BESTED BY THE COCKATRICE!',
        headline: 'CRUSHED BY THE BOSS!',
        subtitle: 'The mighty Cockatrice King overpowered you in battle!',
      },
      {
        loadingTitle: 'CLAWED BY ROYAL TALONS!',
        headline: 'SLASHED BY THE KING!',
        subtitle: 'Time your jumps to break his Gold Crown when he bites or slashes!',
      },
    ],
  },
  pit: {
    badge: 'FELL TO YOUR DOOM',
    tip: 'Hold Jump longer for extra lift, and use the Fluffy Glider across wide gaps!',
    accentColor: '#c084fc',
    borderColor: '#9333ea',
    iconType: 'fall',
    variants: [
      {
        loadingTitle: 'AAAAAH! LONG WAY DOWN!',
        headline: 'FELL INTO THE ABYSS!',
        subtitle: 'Your wings flapped furiously, but gravity won this round!',
      },
      {
        loadingTitle: 'WATCH THAT LAST STEP!',
        headline: 'PLUNGED OFF THE EDGE!',
        subtitle: 'Turns out chickens really don’t fly forever!',
      },
      {
        loadingTitle: 'SQUAAAWK! GRAVITY WINS!',
        headline: 'TUMBLED TO YOUR DOOM!',
        subtitle: 'One missed platform sent you spiraling into the void!',
      },
    ],
  },
  roostria_void: {
    badge: 'FELL INTO THE VOID',
    tip: 'Time your jumps carefully across The Roostria Planet’s ledges and use the Fluffy Glider across wide gaps!',
    accentColor: '#818cf8',
    borderColor: '#4f46e5',
    iconType: 'fall',
    variants: [
      {
        loadingTitle: 'LOST IN THE COSMIC VOID...',
        headline: 'FELL INTO THE VOID!',
        subtitle: 'You slipped past the edge of The Roostria Planet into endless dark space!',
      },
      {
        loadingTitle: 'FLOATING AWAY FOREVER...',
        headline: 'SWALLOWED BY THE VOID!',
        subtitle: 'No ground below, no stars to catch you — just the quiet Roostria void!',
      },
      {
        loadingTitle: 'NO GROUND BELOW...',
        headline: 'VANISHED INTO THE VOID!',
        subtitle: 'Your feathers drifted downward into the bottomless Roostria abyss!',
      },
    ],
  },
  crocodile: {
    badge: 'SWAMP CROCODILE CHOMP',
    tip: 'Crocodiles haul up onto mudbanks to rest, then slide back in to ambush—steer ▲ / ▼ or slash them!',
    accentColor: '#84cc16',
    borderColor: '#4d7c0f',
    iconType: 'shark',
    variants: [
      {
        loadingTitle: 'SNAP! BAYOU AMBUSH!',
        headline: 'CHOMPED BY A CROCODILE!',
        subtitle: 'A grinning Swamp Crocodile turned your raft voyage into a snack break!',
      },
      {
        loadingTitle: 'DEATH ROLL IN THE BAYOU!',
        headline: 'SNACKED BY A CROC!',
        subtitle: 'Should have steered around those glowing amber eyes in the marsh!',
      },
    ],
  },
  alligator: {
    badge: 'ALLIGATOR JAW SNAP',
    tip: 'Alligators bask on muddy banks before sliding in to lunge or tail-sweep—watch for their ! telegraph and steer clear!',
    accentColor: '#4ade80',
    borderColor: '#15803d',
    iconType: 'alligator',
    variants: [
      {
        loadingTitle: 'SEE YA LATER, CHICKEN!',
        headline: 'GATOR-BITTEN!',
        subtitle: 'A broad-snouted Swamp Alligator snapped straight out of the murky water and turned you into bayou lunch!',
      },
      {
        loadingTitle: 'CRUNCH IN THE CYPRESS MARSH!',
        headline: 'SNAPPED BY AN ALLIGATOR!',
        subtitle: 'Those armored green jaws chomped right through your raft voyage!',
      },
      {
        loadingTitle: 'TAIL-WHIPPED BY A GATOR!',
        headline: 'ALLIGATOR AMBUSH!',
        subtitle: 'You drifted too close to a hungry Alligator—dodge the swirl or slash before it snaps!',
      },
    ],
  },
  zlorp: {
    badge: 'ALIEN ZLORP AMBUSH',
    tip: 'Zlorps open their mouths when you get close — dodge evolved spitters or slash them cleanly!',
    accentColor: '#38bdf8',
    borderColor: '#0284c7',
    iconType: 'poison',
    variants: [
      {
        loadingTitle: 'SLURPED BY A ZLORP!',
        headline: 'TENTACLE-TANGLED!',
        subtitle: 'A squishy alien Zlorp snapped its jaws and tentacles right around you!',
      },
      {
        loadingTitle: 'OUT-SLIMED ON ROOSTRIA!',
        headline: 'ZLORPED!',
        subtitle: 'Those wiggling alien tentacles move faster than they look!',
      },
    ],
  },
  toxic_waste: {
    badge: 'ALIEN TOXIC WASTE',
    tip: 'Toxic slime balls & geyser fumes burn just like poison — dodge green blobs or block with your shield!',
    accentColor: '#a3e635',
    borderColor: '#65a30d',
    iconType: 'poison',
    variants: [
      {
        loadingTitle: 'MELTED BY TOXIC WASTE!',
        headline: 'TOXIC OVERLOAD!',
        subtitle: 'Radioactive alien slime drained your very last heart!',
      },
      {
        loadingTitle: 'BIOHAZARD KNOCKOUT!',
        headline: 'SOAKED IN TOXIC WASTE!',
        subtitle: 'Bubbling green Roostrian ooze overwhelmed your feathers!',
      },
    ],
  },
  the_reptilian: {
    badge: 'THE REPTILIAN · BOSS',
    tip: 'Only your BEAK hurts The Reptilian (3 damage per peck)! Clear his summoned Zlorps & space lizards before his charge finishes!',
    accentColor: '#38bdf8',
    borderColor: '#10b981',
    iconType: 'claw',
    variants: [
      {
        loadingTitle: 'SLASHED BY THE REPTILIAN!',
        headline: 'TORN BY ALIEN CLAWS!',
        subtitle: 'The giant green-and-blue Reptilian struck you down inside his realm!',
      },
      {
        loadingTitle: 'OUTMATCHED IN THE REALM!',
        headline: 'THE REPTILIAN WINS!',
        subtitle: 'Peck with your beak (3 DMG) and clear his minions before he unleashes his blast!',
      },
    ],
  },
  reptilian_venom: {
    badge: 'REPTILIAN VENOM',
    tip: 'Dodge The Reptilian’s glowing venom globs or block with your shield before VENOM drains your hearts!',
    accentColor: '#34d399',
    borderColor: '#7c3aed',
    iconType: 'poison',
    variants: [
      {
        loadingTitle: 'DRAINED BY ALIEN VENOM!',
        headline: 'VENOM OVERLOAD!',
        subtitle: 'The Reptilian’s searing green-blue venom took your very last heart!',
      },
      {
        loadingTitle: 'VENOMOUS KNOCKOUT!',
        headline: 'POISONED BY THE REPTILIAN!',
        subtitle: 'That corrosive space-reptile venom burned right through your feathers!',
      },
    ],
  },
  space_lizard: {
    badge: 'TINY SPACE LIZARD',
    tip: 'Defeat the summoned space lizards quickly with your beak or a stomp before The Reptilian finishes charging!',
    accentColor: '#22d3ee',
    borderColor: '#059669',
    iconType: 'claw',
    variants: [
      {
        loadingTitle: 'CHOMPED BY A SPACE LIZARD!',
        headline: 'NIPPED BY MINIONS!',
        subtitle: 'One of The Reptilian’s tiny green-and-blue lizards snapped you up!',
      },
      {
        loadingTitle: 'SWARMED IN THE REALM!',
        headline: 'TINY TEETH, BIG BITE!',
        subtitle: 'Stomp or peck those biting space lizards before the boss blast hits!',
      },
    ],
  },
  geyser: {
    badge: 'TOXIC FUME GEYSER',
    tip: 'Watch for bubbling lime glow inside the crater — sprint past before the toxic fumes erupt!',
    accentColor: '#bef264',
    borderColor: '#84cc16',
    iconType: 'poison',
    variants: [
      {
        loadingTitle: 'BLASTED BY TOXIC FUMES!',
        headline: 'GEYSER-ROASTED!',
        subtitle: 'A boiling Roostrian geyser launched you straight into a cloud of toxic gas!',
      },
      {
        loadingTitle: 'PUFF! UP IN TOXIC SMOKE!',
        headline: 'GASSING OUT!',
        subtitle: 'You stepped right over an erupting crater of glowing toxic fumes!',
      },
    ],
  },
  generic: {
    badge: 'DEFEATED IN BATTLE',
    tip: 'A brave chicken never retreats — dust off your feathers and try again!',
    accentColor: '#fb7185',
    borderColor: '#e11d48',
    iconType: 'claw',
    variants: [
      {
        loadingTitle: 'YOU FELL IN BATTLE...',
        headline: 'GAME OVER',
        subtitle: 'Your feathers scattered, but your courage lives on!',
      },
    ],
  },
};

export function getDeathCauseMeta(cause: DeathCause) {
  const entry = DEATH_CATALOG[cause] || DEATH_CATALOG.generic;
  return {
    cause,
    badge: entry.badge,
    tip: entry.tip,
    accentColor: entry.accentColor,
    borderColor: entry.borderColor,
    iconType: entry.iconType,
  };
}

export function pickDeathMessage(cause: DeathCause = 'generic'): DeathMessage {
  const entry = DEATH_CATALOG[cause] || DEATH_CATALOG.generic;
  const variant = entry.variants[Math.floor(Math.random() * entry.variants.length)] || entry.variants[0];
  return {
    cause,
    badge: entry.badge,
    loadingTitle: variant.loadingTitle,
    headline: variant.headline,
    subtitle: variant.subtitle,
    tip: entry.tip,
    accentColor: entry.accentColor,
    borderColor: entry.borderColor,
    iconType: entry.iconType,
  };
}

