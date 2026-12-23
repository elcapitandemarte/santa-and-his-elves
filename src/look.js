// Your elf: name, outfit, and the Elf Shop catalog. Stars earned in the
// stations are spent here. A new elf starts with only the red hat.
import { progress, persist } from './ui.js';
import { restyleElf } from './characters.js';
import { palette as P } from './clay.js';

export const SLOTS = [
  { id: 'hat', name: 'Hats' },
  { id: 'suit', name: 'Suits' },
  { id: 'cheeks', name: 'Makeup' },
  { id: 'paint', name: 'Face paint' },
  { id: 'nose', name: 'Noses' },
  { id: 'extra', name: 'Extras' }
];

// price 0 = you own it from the start.
export const ITEMS = [
  { id: 'hat-red', slot: 'hat', name: 'Red hat', price: 0, set: { hatStyle: 'cone', hat: P.red } },
  { id: 'hat-green', slot: 'hat', name: 'Green hat', price: 3, set: { hatStyle: 'cone', hat: '#2fae6a' } },
  { id: 'hat-blue', slot: 'hat', name: 'Blue hat', price: 3, set: { hatStyle: 'cone', hat: P.blue } },
  { id: 'hat-purple', slot: 'hat', name: 'Purple hat', price: 4, set: { hatStyle: 'cone', hat: '#8a4ad8' } },
  { id: 'hat-candy', slot: 'hat', name: 'Candy cane hat', price: 6, set: { hatStyle: 'candy', hat: P.red } },
  { id: 'hat-beanie', slot: 'hat', name: 'Snowflake beanie', price: 6, set: { hatStyle: 'beanie', hat: '#3aa0e0' } },
  { id: 'hat-bow', slot: 'hat', name: 'Big bow', price: 5, set: { hatStyle: 'bow', hat: '#ff5fa8' } },
  { id: 'hat-santa', slot: 'hat', name: 'Santa hat', price: 8, set: { hatStyle: 'santa', hat: P.deepRed } },
  { id: 'hat-antlers', slot: 'hat', name: 'Reindeer antlers', price: 8, set: { hatStyle: 'antlers', hat: P.tan } },
  { id: 'hat-tophat', slot: 'hat', name: 'Top hat', price: 10, set: { hatStyle: 'tophat', hat: P.red } },
  { id: 'hat-crown', slot: 'hat', name: 'Golden crown', price: 15, set: { hatStyle: 'crown', hat: P.gold } },

  { id: 'suit-green', slot: 'suit', name: 'Green suit', price: 0, set: { suit: P.green, suitStyle: 'plain' } },
  { id: 'suit-red', slot: 'suit', name: 'Red suit', price: 4, set: { suit: P.red, suitStyle: 'plain' } },
  { id: 'suit-blue', slot: 'suit', name: 'Blue suit', price: 4, set: { suit: P.blue, suitStyle: 'plain' } },
  { id: 'suit-purple', slot: 'suit', name: 'Purple suit', price: 5, set: { suit: '#8a4ad8', suitStyle: 'plain' } },
  { id: 'suit-pink', slot: 'suit', name: 'Pink suit', price: 5, set: { suit: '#f07ab0', suitStyle: 'plain' } },
  { id: 'suit-gold', slot: 'suit', name: 'Gold suit', price: 9, set: { suit: '#e0a830', suitStyle: 'plain' } },
  { id: 'suit-stripes', slot: 'suit', name: 'Candy stripes', price: 10, set: { suit: P.red, suitStyle: 'stripes' } },

  { id: 'cheeks-rosy', slot: 'cheeks', name: 'Rosy cheeks', price: 0, set: { cheeks: 'rosy' } },
  { id: 'cheeks-none', slot: 'cheeks', name: 'No blush', price: 0, set: { cheeks: 'none' } },
  { id: 'cheeks-pink', slot: 'cheeks', name: 'Bright pink blush', price: 2, set: { cheeks: 'pink' } },
  { id: 'cheeks-glitter', slot: 'cheeks', name: 'Glitter blush', price: 4, set: { cheeks: 'glitter' } },

  { id: 'paint-none', slot: 'paint', name: 'No face paint', price: 0, set: { paint: 'none' } },
  { id: 'paint-freckles', slot: 'paint', name: 'Freckles', price: 2, set: { paint: 'freckles' } },
  { id: 'paint-heart', slot: 'paint', name: 'Heart stickers', price: 3, set: { paint: 'heart' } },
  { id: 'paint-star', slot: 'paint', name: 'Gold star', price: 3, set: { paint: 'star' } },
  { id: 'paint-snowflake', slot: 'paint', name: 'Snowflake paint', price: 4, set: { paint: 'snowflake' } },
  { id: 'paint-candycane', slot: 'paint', name: 'Candy cane stripes', price: 4, set: { paint: 'candycane' } },
  { id: 'paint-sparkles', slot: 'paint', name: 'Sparkle stars', price: 6, set: { paint: 'sparkles' } },

  { id: 'nose-none', slot: 'nose', name: 'Elf nose', price: 0, set: { nose: 'none' } },
  { id: 'nose-red', slot: 'nose', name: 'Glowing red nose', price: 6, set: { nose: 'red' } },
  { id: 'nose-gold', slot: 'nose', name: 'Golden nose', price: 8, set: { nose: 'gold' } },

  { id: 'extra-none', slot: 'extra', name: 'Nothing extra', price: 0, set: { extra: 'none' } },
  { id: 'extra-glasses', slot: 'extra', name: 'Gold glasses', price: 4, set: { extra: 'glasses' } },
  { id: 'extra-scarf', slot: 'extra', name: 'Cozy scarf', price: 5, set: { extra: 'scarf' } },
  { id: 'extra-bell', slot: 'extra', name: 'Jingle bell', price: 5, set: { extra: 'bell' } },
  { id: 'extra-cape', slot: 'extra', name: 'Magic cape', price: 10, set: { extra: 'cape' } },
  { id: 'extra-wings', slot: 'extra', name: 'Snow fairy wings', price: 12, set: { extra: 'wings' } }
];
export const byItem = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

const START = { hat: 'hat-red', suit: 'suit-green', cheeks: 'cheeks-rosy', paint: 'paint-none', nose: 'nose-none', extra: 'extra-none' };
if (!progress.wear) progress.wear = { ...START };
for (const k in START) if (!byItem[progress.wear[k]]) progress.wear[k] = START[k];
if (!Array.isArray(progress.owned)) progress.owned = [];
if (!progress.elfName) progress.elfName = 'Pip';

export const owns = (id) => byItem[id]?.price === 0 || progress.owned.includes(id);
export const elfName = () => progress.elfName || 'Pip';

/** The makeElf options for a set of worn items. */
export function lookOf(wear = progress.wear) {
  const o = {};
  for (const s of SLOTS) Object.assign(o, byItem[wear[s.id]]?.set);
  return o;
}

// Every copy of your elf in the game, so a new outfit shows up everywhere.
const mine = new Set();
export function myElf(g) { mine.add(g); restyleElf(g, lookOf()); return g; }
export function refreshMyElves() { for (const g of mine) restyleElf(g, lookOf()); }

export function buy(id) {
  const it = byItem[id];
  if (!it || owns(id) || progress.stars < it.price) return false;
  progress.stars -= it.price;
  progress.owned.push(id);
  persist();
  return true;
}
export function wear(id) {
  const it = byItem[id];
  if (!it || !owns(id)) return false;
  progress.wear[it.slot] = id;
  persist();
  refreshMyElves();
  return true;
}

/** Letters, spaces, hyphens and apostrophes only, up to 12 characters. */
export function setName(raw) {
  const n = String(raw).replace(/[^\p{L} '-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
  if (!n) return false;
  progress.elfName = n[0].toUpperCase() + n.slice(1);
  persist();
  return true;
}
