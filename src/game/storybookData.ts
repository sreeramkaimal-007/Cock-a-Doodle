export type StorySceneId =
  | 'jed_sunny_farm'
  | 'farm_animals_market'
  | 'barn_horses'
  | 'jed_bottles'
  | 'jed_mistake'
  | 'tiny_egg_coop'
  | 'chick_hatches'
  | 'jed_rake_jab'
  | 'chick_pecks_jed'
  | 'chick_enters_world'
  | 'mount_cluckmore_village'
  | 'ruined_coop_egg'
  | 'strange_egg_cracks'
  | 'baby_cockatrice_reveal'
  | 'cockatrice_red_eyes'
  | 'gc_banishment'
  | 'cockatrice_grows_angry'
  | 'buried_ancient_crown'
  | 'cockatrice_destroys_village'
  | 'cockatrice_evil_guards'
  | 'biome_predators'
  | 'guards_steal_pellets'
  | 'wildlife_except_insects'
  | 'roostria_alien_plants'
  | 'roostria_ring_cyris'
  | 'roostria_dark_atmosphere'
  | 'zlorp_creature'
  | 'slorp_toxic_spit'
  | 'toxic_geysers'
  | 'tiny_space_lizards'
  | 'mystery_bomb_crate'
  | 'reptilian_conquers_roostria';

export interface StoryChapter {
  number: 1 | 2 | 3;
  title: string;
  accent: string;
  badgeBg: string;
  startPage: number; // 1-indexed
}

export interface StoryPage {
  page: number; // 1..32
  chapter: 1 | 2 | 3;
  chapterTitle: string;
  scene: StorySceneId;
  caption: string;
  text: string;
}

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    number: 1,
    title: 'How It Started',
    accent: '#f59e0b',
    badgeBg: '#78350f',
    startPage: 1,
  },
  {
    number: 2,
    title: 'A Scaly Tale',
    accent: '#ef4444',
    badgeBg: '#7f1d1d',
    startPage: 11,
  },
  {
    number: 3,
    title: 'The Others',
    accent: '#a855f7',
    badgeBg: '#4c1d95',
    startPage: 21,
  },
];

export const STORY_PAGES: StoryPage[] = [
  // ── CHAPTER 1: HOW IT STARTED (Pages 1–10) ──
  {
    page: 1,
    chapter: 1,
    chapterTitle: 'How It Started',
    scene: 'jed_sunny_farm',
    caption: 'A Sunny Day at the Farm',
    text: 'On a sunny day, there was a drunk farmer named Jed.',
  },
  {
    page: 2,
    chapter: 1,
    chapterTitle: 'How It Started',
    scene: 'farm_animals_market',
    caption: 'Cows, Pigs, Sheep & Chickens',
    text: 'He wanted to sell some of his cows, pigs, sheep and also the main subject, chickens.',
  },
  {
    page: 3,
    chapter: 1,
    chapterTitle: 'How It Started',
    scene: 'barn_horses',
    caption: 'Every Animal Except Horses',
    text: 'He kept some of the barn animals for meat, milk and eggs, except horses.',
  },
  {
    page: 4,
    chapter: 1,
    chapterTitle: 'How It Started',
    scene: 'jed_bottles',
    caption: 'Three Empty Bottles',
    text: 'But after when he drank 3 vodka bottles, he started to feel drunk.',
  },
  {
    page: 5,
    chapter: 1,
    chapterTitle: 'How It Started',
    scene: 'jed_mistake',
    caption: 'A Big Mistake',
    text: 'And started to eat, milk and grab eggs from farm animals, and he made a big mistake.',
  },
  {
    page: 6,
    chapter: 1,
    chapterTitle: 'How It Started',
    scene: 'tiny_egg_coop',
    caption: 'The Last Tiny Egg',
    text: 'Now all of his supplies are gone, except a tiny egg in a small coop.',
  },
  {
    page: 7,
    chapter: 1,
    chapterTitle: 'How It Started',
    scene: 'chick_hatches',
    caption: 'Crack! There It Was—Us!',
    text: "It was us and he was planning to eat it, but then it suddenly cracked out of it's shell and there it was, us.",
  },
  {
    page: 8,
    chapter: 1,
    chapterTitle: 'How It Started',
    scene: 'jed_rake_jab',
    caption: 'The Farmer Grabs His Rake',
    text: 'He was still hungry, so, he grabbed his rake like someone took his wife, and started to jab us.',
  },
  {
    page: 9,
    chapter: 1,
    chapterTitle: 'How It Started',
    scene: 'chick_pecks_jed',
    caption: 'Four Fierce Pecks!',
    text: "But he didn't know that we can also peck and hurt his shin, so we did that 4 times and then he was down.",
  },
  {
    page: 10,
    chapter: 1,
    chapterTitle: 'How It Started',
    scene: 'chick_enters_world',
    caption: 'Into the Wide World',
    text: 'Now we were allowed to go to the outside finally and explore many biomes and discoveries but face on bosses and enemies.',
  },

  // ── CHAPTER 2: A SCALY TALE (Pages 11–20) ──
  {
    page: 11,
    chapter: 2,
    chapterTitle: 'A Scaly Tale',
    scene: 'mount_cluckmore_village',
    caption: 'Mount Cluckmore Village',
    text: 'In Mount Cluckmore, there was a secret village filled with birds, swans, ducks, cranes and also chickens.',
  },
  {
    page: 12,
    chapter: 2,
    chapterTitle: 'A Scaly Tale',
    scene: 'ruined_coop_egg',
    caption: 'The Ruined Coop',
    text: 'They lived there happy, but in a small ruined coop, there was a strange egg.',
  },
  {
    page: 13,
    chapter: 2,
    chapterTitle: 'A Scaly Tale',
    scene: 'strange_egg_cracks',
    caption: 'A Frightening Hatch',
    text: 'It looked nothing like the others and was so different, and what hatched inside made everyone scared.',
  },
  {
    page: 14,
    chapter: 2,
    chapterTitle: 'A Scaly Tale',
    scene: 'baby_cockatrice_reveal',
    caption: 'Dragon Wings & Reptile Tail',
    text: "The children and parents saw a scaly chicken with a tail of some reptiles and it's wings looked like the ones from a dragon.",
  },
  {
    page: 15,
    chapter: 2,
    chapterTitle: 'A Scaly Tale',
    scene: 'cockatrice_red_eyes',
    caption: 'The Last Cockatrice',
    text: "It's eyes were glowing red. It was a cockatrice, the last one.",
  },
  {
    page: 16,
    chapter: 2,
    chapterTitle: 'A Scaly Tale',
    scene: 'gc_banishment',
    caption: 'Cast Out of Cluckmore',
    text: "In the GC, there were fairies, giants, and even this creature, the town didn't like him, so he was tossed outside of Cluckmore.",
  },
  {
    page: 17,
    chapter: 2,
    chapterTitle: 'A Scaly Tale',
    scene: 'cockatrice_grows_angry',
    caption: 'Plotting Revenge',
    text: 'But he got revenge, so once he grew up more and more, he wanted to find a weapon that could kill chickens and other birds.',
  },
  {
    page: 18,
    chapter: 2,
    chapterTitle: 'A Scaly Tale',
    scene: 'buried_ancient_crown',
    caption: 'The Buried Ancient Crown',
    text: 'Then he found a crown that was inside a buried chest from 1,000,000,000,00 years ago in the GC.',
  },
  {
    page: 19,
    chapter: 2,
    chapterTitle: 'A Scaly Tale',
    scene: 'cockatrice_destroys_village',
    caption: 'Fall of the Villages',
    text: 'And so, he wore it and gained power and destroyed all villages in Mount Cluckmore.',
  },
  {
    page: 20,
    chapter: 2,
    chapterTitle: 'A Scaly Tale',
    scene: 'cockatrice_evil_guards',
    caption: 'An Evil Scaly Beast',
    text: 'And made predators as guards for him, and soon he became an evil scaly beast.',
  },

  // ── CHAPTER 3: THE OTHERS (Pages 21–32) ──
  {
    page: 21,
    chapter: 3,
    chapterTitle: 'The Others',
    scene: 'biome_predators',
    caption: 'Predators in Every Biome',
    text: 'There were predators everywhere in different biomes, the predators there are wolves, foxes, bears and more that fly and swim.',
  },
  {
    page: 22,
    chapter: 3,
    chapterTitle: 'The Others',
    scene: 'guards_steal_pellets',
    caption: 'Stolen Pellet Coins',
    text: 'But then the evil cockatrice made them guards to kill, and steal pellet coins from secret bird villages.',
  },
  {
    page: 23,
    chapter: 3,
    chapterTitle: 'The Others',
    scene: 'wildlife_except_insects',
    caption: 'Only the Insects Were Safe',
    text: 'The wildlife was also not safe, except insects. They all were chased, eaten and in the stomachs of every enemy they have seen.',
  },
  {
    page: 24,
    chapter: 3,
    chapterTitle: 'The Others',
    scene: 'roostria_alien_plants',
    caption: 'An Unexplored Planet',
    text: 'There was another planet that has been not explored yet, it had strange and bizarre plants.',
  },
  {
    page: 25,
    chapter: 3,
    chapterTitle: 'The Others',
    scene: 'roostria_ring_cyris',
    caption: 'The Ring & Moon Cyris',
    text: 'And had a ring just like Neptune and Saturn and also somehow had a moon named "Cyris".',
  },
  {
    page: 26,
    chapter: 3,
    chapterTitle: 'The Others',
    scene: 'roostria_dark_atmosphere',
    caption: 'Air Without Sunlight',
    text: 'And also had oxygen and atmosphere, but no sunlight at all. The creatures there were adapted to no sunlight at all.',
  },
  {
    page: 27,
    chapter: 3,
    chapterTitle: 'The Others',
    scene: 'zlorp_creature',
    caption: 'The Zlorps',
    text: 'There were creatures called "Zlorps" and they had tentacles like an octopus but can move on land and had sharp teeth.',
  },
  {
    page: 28,
    chapter: 3,
    chapterTitle: 'The Others',
    scene: 'slorp_toxic_spit',
    caption: 'The Slorps',
    text: 'There were also other species there like the "Slorp", which can spit toxic waste from their mouths.',
  },
  {
    page: 29,
    chapter: 3,
    chapterTitle: 'The Others',
    scene: 'toxic_geysers',
    caption: 'Toxic Fume Geysers',
    text: 'There were also toxic fume geysers that shoot up to down.',
  },
  {
    page: 30,
    chapter: 3,
    chapterTitle: 'The Others',
    scene: 'tiny_space_lizards',
    caption: 'Tiny Space Lizards',
    text: 'And also there were "Tiny space lizards", which can stand on two legs and can also spit venom and throw bombs.',
  },
  {
    page: 31,
    chapter: 3,
    chapterTitle: 'The Others',
    scene: 'mystery_bomb_crate',
    caption: 'The Mystery Bomb Crate',
    text: 'They got bombs because they found a random crate full of bombs, we may never know where the crate came from.',
  },
  {
    page: 32,
    chapter: 3,
    chapterTitle: 'The Others',
    scene: 'reptilian_conquers_roostria',
    caption: 'Roostria Conquered',
    text: 'And a reptilian was also there, he came from another planet "Reptilia", and wanted to conquer also like the cockatrice too, and so it worked. Now Roostria was conquered in every part and piece.',
  },
];
