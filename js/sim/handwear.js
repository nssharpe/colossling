// Things for your own hand. What you've earned is worked out from what you've done, so only what's on is saved.
// slot: nail, ring and cuff show on the big hand too. Shoes and hats are only for when you're small.
import { BEADS, beadCount } from './small.js';
import { ISLES } from './isles.js';
import { winksAll } from './winks.js';
import { goldCount } from './ravel.js';

const isle = (id) => ({
  got: (s) => beadCount(s, id) >= BEADS,
  how: (s) => `All seven beads on ${s.isle === id || s.atlas?.[id] ? ISLES[id].name : 'an island you haven’t been to'}`,
});
const beads = (n) => ({ got: (s) => beadCount(s) >= n, how: () => `${n} beads, from anywhere` });
const won = (n) => ({
  got: (s) => Object.keys(s.tiny?.hide || {}).length >= n,
  how: () => (n === 1 ? 'Win a game of hide and seek' : `Win hide and seek on ${n} islands`),
});
const snaps = (n) => ({
  got: (s) => Object.keys(s.tiny?.asks || {}).length >= n,
  how: () => `Take ${n} of the pictures on your list`,
});
const winks = (n) => ({ got: (s) => winksAll(s) >= n, how: () => `${n} winks, out of your creature’s dreams` });
const gold = (n) => ({
  got: (s) => goldCount(s) >= n,
  how: () => `${n} gold threads, from Knots undone without a hint`,
});
export const HANDWEAR = {
  coral: { slot: 'nail', name: 'Coral nails', text: 'Very smart.', ...beads(3) },
  boots: { slot: 'shoe', name: 'Red boots', text: 'You run faster.', ...isle('home') },
  springs: { slot: 'shoe', name: 'Springs', text: 'You hop right up onto a roof.', ...isle('ember') },
  slippers: {
    slot: 'shoe',
    name: 'Woolly slippers',
    text: 'Woollops think you’re one of them, and come along.',
    ...isle('snow'),
  },
  flippers: { slot: 'shoe', name: 'Flippers', text: 'You swim very fast, and walk very silly.', ...isle('tide') },
  feathers: { slot: 'cuff', name: 'Feather cuff', text: 'Hold Space in the air to glide.', ...isle('sand') },
  lamp: { slot: 'ring', name: 'Lamp ring', text: 'Lights your way after dark.', ...isle('gloam') },
  crown: { slot: 'hat', name: 'A very small crown', text: 'In case anybody forgets.', ...isle('crown') },
  daisy: { slot: 'ring', name: 'Daisy ring', text: 'One of the children made it.', ...won(1) },
  bell: { slot: 'ring', name: 'Bell ring', text: 'Jingles when you walk.', ...won(3) },
  party: { slot: 'hat', name: 'Party hat', text: 'Paper, and proud of it.', ...won(5) },
  sky: { slot: 'nail', name: 'Sky nails', text: 'The color of a good day for washing.', ...beads(12) },
  moss: { slot: 'nail', name: 'Moss nails', text: 'Softer than they look.', ...beads(24) },
  plum: { slot: 'nail', name: 'Plum nails', text: 'Urk’s favorite, not that Urk would say so.', ...beads(36) },
  acorn: { slot: 'hat', name: 'Acorn cap', text: 'Snug.', ...snaps(4) },
  straw: { slot: 'hat', name: 'Straw hat', text: 'Strawbert had a spare.', ...snaps(8) },
  pearl: { slot: 'ring', name: 'Pearl ring', text: 'A whole moon, very small.', ...snaps(14) },
  nightcap: { slot: 'hat', name: 'Nightcap', text: 'Still warm.', ...winks(8) },
  wink: { slot: 'ring', name: 'Wink ring', text: 'It shuts its eye when you’re not looking.', ...winks(20) },
  midnight: {
    slot: 'nail',
    name: 'Midnight nails',
    text: 'All forty winks, and you look very well for it.',
    ...winks(40),
  },
  gold: { slot: 'nail', name: 'Gold nails', text: 'Every bead there is.', ...beads(49) },
  thimble: {
    slot: 'hat',
    name: 'Thimble',
    text: 'Nothing can prick you now. Nothing was going to, but still.',
    ...gold(5),
  },
  reminder: {
    slot: 'ring',
    name: 'String around your finger',
    text: 'To help you remember something. You’ll think of it.',
    ...gold(12),
  },
  embers: { slot: 'nail', name: 'Lamplight nails', text: 'The color of the last lamp on the stairs.', ...gold(24) },
  candle: {
    slot: 'hat',
    name: 'Candle hat',
    text: 'For going further down than there are stairs.',
    got: (s) => (s.ravel?.n || 0) >= 40,
    how: () => 'Forty floors down the Ravel',
  },
};
export const SLOTS = { shoe: 'Shoes', hat: 'Hats', cuff: 'Cuffs', ring: 'Rings', nail: 'Nails' };
export const wears = (s, id) => s.tiny?.hand?.[HANDWEAR[id].slot] === id;
export function putOn(s, id) {
  const H = HANDWEAR[id];
  if (!H || !H.got(s)) return false;
  const T = s.tiny.hand;
  if (T[H.slot] === id) delete T[H.slot];
  else T[H.slot] = id;
  return true;
}
export const earned = (s) => Object.keys(HANDWEAR).filter((id) => HANDWEAR[id].got(s));
