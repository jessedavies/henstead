// Henstead content: breeds, eggs, traits, finds, neighbours, levels. Pure data, no three.js.
// See docs/GAME_DESIGN.md for why each of these exists.

export type EggKind = 'cream' | 'brown' | 'blue' | 'olive' | 'speckled' | 'golden';
export const EGG_KINDS: EggKind[] = ['cream', 'brown', 'blue', 'olive', 'speckled', 'golden'];
export const EGGS: Record<EggKind, { name: string; color: number; speckle: number; blurb: string }> = {
  cream: { name: 'Cream egg', color: 0xf6ead2, speckle: 0, blurb: 'The everyday egg. Leghorns and Orpingtons lay these.' },
  brown: { name: 'Brown egg', color: 0xc98b5a, speckle: 0, blurb: 'Warm and solid. Rhode Island Reds and Australorps.' },
  blue: { name: 'Sky blue egg', color: 0xa9d8dc, speckle: 0, blurb: 'Araucanas lay eggs the colour of a clear morning.' },
  olive: { name: 'Olive egg', color: 0x9fa86a, speckle: 0, blurb: 'Only an Olive Egger lays these. They come from a lucky cross.' },
  speckled: { name: 'Speckled egg', color: 0xe8cfa6, speckle: 14, blurb: 'Marans eggs, dark and freckled.' },
  golden: { name: 'Golden egg', color: 0xf7c34f, speckle: 0, blurb: 'Laid only by a hen with five hearts, and not often.' },
};

export type BreedId = 'leghorn' | 'rir' | 'australorp' | 'orpington' | 'marans' | 'araucana' | 'olive';
/** look: the colour key kitmodels uses for the plush tint. level: farm level that unlocks buying. cost 0: can't be bought. */
export const BREEDS: Record<BreedId, { name: string; look: number; egg: EggKind; level: number; cost: number; blurb: string }> = {
  leghorn: { name: 'Leghorn', look: 0xf1ece0, egg: 'cream', level: 1, cost: 5, blurb: 'Bright, busy and a reliable layer.' },
  rir: { name: 'Rhode Island Red', look: 0xb9783f, egg: 'brown', level: 1, cost: 5, blurb: 'Hardy and friendly. The classic farm hen.' },
  orpington: { name: 'Buff Orpington', look: 0xe0b877, egg: 'cream', level: 1, cost: 5, blurb: 'Fluffy, calm, loves a cuddle.' },
  australorp: { name: 'Australorp', look: 0x4a4a52, egg: 'brown', level: 4, cost: 6, blurb: 'Glossy black with a green sheen in the sun.' },
  araucana: { name: 'Araucana', look: 0x9fb3c8, egg: 'blue', level: 3, cost: 8, blurb: 'Tufted cheeks and sky blue eggs.' },
  marans: { name: 'Marans', look: 0x8c4f2e, egg: 'speckled', level: 5, cost: 9, blurb: 'Copper-necked, lays dark speckled eggs.' },
  olive: { name: 'Olive Egger', look: 0xa9b27c, egg: 'olive', level: 99, cost: 0, blurb: 'Hatched from an Araucana and a brown-egg hen. Sometimes.' },
};
export const BREED_IDS = Object.keys(BREEDS) as BreedId[];
/** The old saves stored a hen's colour only. */
export function breedOfColor(c: number): BreedId {
  for (const id of BREED_IDS) if (BREEDS[id].look === c) return id;
  return 'leghorn';
}

export type TraitId = 'nosy' | 'bossy' | 'shy' | 'brave' | 'sleepy' | 'greedy' | 'sunny';
export const TRAITS: Record<TraitId, { name: string; blurb: string }> = {
  nosy: { name: 'Nosy', blurb: 'Follows the dog about.' },
  bossy: { name: 'Bossy', blurb: 'Eats first and fills up faster.' },
  shy: { name: 'Shy', blurb: 'Stays close to home and startles easily.' },
  brave: { name: 'Brave', blurb: 'Hawks and foxes don\'t bother her.' },
  sleepy: { name: 'Sleepy', blurb: 'First to bed at dusk.' },
  greedy: { name: 'Greedy', blurb: 'Always hungry. Lays more double eggs.' },
  sunny: { name: 'Sunny', blurb: 'Hearts come a little easier.' },
};
export const TRAIT_IDS = Object.keys(TRAITS) as TraitId[];

export type Rarity = 'common' | 'uncommon' | 'rare';
/** Finds that turn up under bushes, rocks and trees. id is the KayKit model name. */
export const FINDS: { id: string; name: string; rarity: Rarity; blurb: string; under?: 'rock' | 'bush' | 'tree' }[] = [
  { id: 'Gold_Nugget_Small', name: 'Shiny pebble', rarity: 'common', blurb: 'Probably not gold. Probably.', under: 'rock' },
  { id: 'Copper_Nugget_Small', name: 'Copper lump', rarity: 'common', blurb: 'Warm-coloured and heavier than it looks.', under: 'rock' },
  { id: 'coin_copper', name: 'Old penny', rarity: 'common', blurb: 'Worn smooth. Someone lost this a long time ago.' },
  { id: 'bell', name: 'Bell (no cow)', rarity: 'common', blurb: 'Where is the cow?' },
  { id: 'jar_A_small', name: 'Empty jar', rarity: 'common', blurb: 'Good for keeping things in. Like other things you find.' },
  { id: 'food_ingredient_carrot', name: 'Wild carrot', rarity: 'common', blurb: 'The dog is very interested.', under: 'bush' },
  { id: 'compass_base', name: 'Lost compass', rarity: 'uncommon', blurb: 'Points at the coop. Always the coop.' },
  { id: 'rollerskate_A', name: 'One roller skate', rarity: 'uncommon', blurb: 'Where is the other one?' },
  { id: 'pickle_jar', name: 'Mystery pickles', rarity: 'uncommon', blurb: 'Sealed. Undated. Do not open.' },
  { id: 'D6_A', name: 'A single die', rarity: 'uncommon', blurb: 'It always lands on four.' },
  { id: 'umbrella_pink', name: 'Pink umbrella', rarity: 'uncommon', blurb: 'For a hen who hates rain.', under: 'bush' },
  { id: 'Silver_Nugget_Small', name: 'Moon pebble', rarity: 'uncommon', blurb: 'Pale and cool, even in the sun.', under: 'rock' },
  { id: 'cat_headphones_A', name: 'Tiny headphones', rarity: 'uncommon', blurb: 'Hen-sized. Suspiciously hen-sized.' },
  { id: 'magnifying_glass', name: 'Magnifying glass', rarity: 'uncommon', blurb: 'Everything looks like a clue now.' },
  { id: 'map_rolled', name: 'Map scrap', rarity: 'uncommon', blurb: 'An X, half a river and the word "eggs".', under: 'tree' },
  { id: 'idol_A', name: 'Little stone idol', rarity: 'rare', blurb: 'The hens bow to it. Or they\'re pecking. Hard to say.', under: 'rock' },
  { id: 'idol_B', name: 'Another idol', rarity: 'rare', blurb: 'It has a friend now.', under: 'rock' },
  { id: 'coin_gold', name: 'Gold coin', rarity: 'rare', blurb: 'Actual gold. The neighbours must never know.' },
  { id: 'puzzlecube_complete', name: 'Puzzle cube', rarity: 'rare', blurb: 'Already solved. By whom?' },
  { id: 'mining_helmet', name: "Miner's helmet", rarity: 'rare', blurb: 'The lamp still works.', under: 'tree' },
  { id: 'book_mimic', name: 'Book with teeth', rarity: 'rare', blurb: 'It purrs when you read it.', under: 'tree' },
  { id: 'hourglass', name: 'Hourglass', rarity: 'rare', blurb: 'The sand runs up.' },
  { id: 'instantcamera', name: 'Instant camera', rarity: 'rare', blurb: 'One shot left. Save it for something good.' },
];
export const RARITY_WEIGHT: Record<Rarity, number> = { common: 60, uncommon: 30, rare: 10 };
/** Chance an obstacle hides something, before the pity timer. */
export const FIND_CHANCE = 0.25;
/** Never more than this many clears in a row without a find. */
export const FIND_PITY = 5;

/** Visitors the journal records when first seen. */
export const VISITORS: { id: string; name: string; blurb: string }[] = [
  { id: 'hawk', name: 'Hawk', blurb: 'Circles, dives, scares. Stand near the hen or whistle Away.' },
  { id: 'fox', name: 'Fox', blurb: 'Comes at dusk for hens left out and eggs left in.' },
  { id: 'snake', name: 'Grass snake', blurb: 'Slides in for eggs nobody collected.' },
  { id: 'fairy', name: 'Fairy ring', blurb: 'Appears overnight near the trees. Something is always hidden in the middle.' },
  { id: 'mushroom', name: 'Rain mushrooms', blurb: 'Pop up on cleared ground after rain.' },
  { id: 'stray', name: 'A stray hen', blurb: 'Wandered in from somewhere. Stayed.' },
  { id: 'butterfly', name: 'Butterflies', blurb: 'They come for the flowers.' },
];

/** Neighbours who post orders on the noticeboard. */
export const NEIGHBOURS: { name: string; line: string }[] = [
  { name: 'Mrs Pottle', line: 'for her famous sponge' },
  { name: 'Old Tom', line: 'for his breakfast, as usual' },
  { name: 'The baker', line: 'before the morning rush' },
  { name: 'Little Ivy', line: 'to paint for the fair' },
  { name: 'Vicar Hobb', line: 'for the church tea' },
  { name: 'Farmer Joan', line: 'to swap for a favour' },
  { name: 'The schoolteacher', line: 'for a science lesson' },
  { name: 'Mr Finch', line: 'he won\'t say why' },
];

/** Gifts: build-menu items that orders and parcels put in your bag, free to place. */
export const GIFTS = ['flowers', 'flowers', 'lantern', 'bench', 'pumpkins', 'barrel', 'crate', 'haybale', 'flowers', 'lantern'];

/** Rosettes needed to reach each level (index = level). */
export const LEVEL_XP = [0, 0, 30, 80, 150, 250, 380, 550, 760, 1000, 1300, 1650, 2050, 2500];
export const levelFor = (xp: number) => { let l = 1; while (l + 1 < LEVEL_XP.length && xp >= LEVEL_XP[l + 1]) l++; if (l === LEVEL_XP.length - 1) l += Math.floor((xp - LEVEL_XP[l]) / 500); return l; };
export const xpFor = (level: number) => (level < LEVEL_XP.length ? LEVEL_XP[level] : LEVEL_XP[LEVEL_XP.length - 1] + (level - LEVEL_XP.length + 1) * 500);
/** What each level unlocks: build-menu ids, breeds, or features. Shown on the level-up card. */
export const UNLOCKS: Record<number, { items?: string[]; breeds?: BreedId[]; note?: string }> = {
  2: { items: ['nestbox', 'run'], note: 'Nest boxes give a coop more room. A covered run keeps hawks off, and with the gate shut, the fox out.' },
  3: { items: ['haybale', 'feeder'], breeds: ['araucana'], note: 'A feeder keeps hungry hens topped up. Hay bales stack.' },
  4: { items: ['pond'], breeds: ['australorp'], note: 'Coops can have an upstairs now: place a coop on top of one.' },
  5: { items: ['dustbath'], breeds: ['marans'], note: 'A dust bath calms spooked hens. The noticeboard takes a third order.' },
  6: { items: ['windmill'], note: 'A windmill sows the feed patches near it every morning.' },
  7: { items: ['tent'], note: 'A picnic tent. The hens like the shade.' },
  8: { items: ['market'], note: 'A market stall: every order pays an extra gift.' },
  9: { items: ['sunflowers'], note: 'Sunflowers: the butterflies love them.' },
  10: { items: ['birdbath'], note: 'A bird bath for the garden.' },
  11: { items: ['beehive'], note: 'Bees make the feed patches near them grow faster.' },
};

export const XP = { egg: 1, bush: 2, rock: 3, tree: 4, find: 5, newFind: 15, orderEgg: 6, hatch: 8, heart: 3, build: 2, fairy: 10, mushroom: 3 };
