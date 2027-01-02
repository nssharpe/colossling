// How the creature goes on growing: knacks it picks up, things it wears, and the shells that sing.
import { clamp } from '../util.js';
import { ISLES } from './isles.js';
import { ringGrowth } from './rings.js';

export const KNACKS = {
  longlegs: { name: 'Long legs', text: 'Walks a quarter faster.' },
  bigvoice: { name: 'Big voice', text: 'Dances and roars impress people much more.' },
  bearhug: { name: 'Bear hug', text: 'Much better at soothing giants.' },
  wrestler: { name: 'Wrestler', text: 'Hits giants much harder.' },
  cleverclogs: { name: 'Clever clogs', text: 'Learns faster from praise and scolding.' },
  sharpeyes: { name: 'Sharp eyes', text: 'Learns faster by watching you.' },
  greenpaws: { name: 'Green paws', text: 'Saplings spring up where it naps, and its manure is magnificent.' },
  ironbelly: { name: 'Iron belly', text: 'Gets hungry much more slowly.' },
  nightowl: { name: 'Night owl', text: 'Hardly ever needs a nap.' },
  thickhide: { name: 'Thick hide', text: 'Giants can’t knock it around.' },
  deeppockets: { name: 'Deep pockets', text: 'Brings villages half as much again.' },
  spark: { name: 'Spark', text: 'Miracles don’t tire it, and it casts them more often.' },
  beachcomber: { name: 'Beachcomber', text: 'Sniffs out singing shells and picks them up itself.' },
  sweetheart: { name: 'Sweetheart', text: 'People who’ve met it never quite stop believing.' },
};
export const has = (c, k) => !!c?.knacks?.includes(k);
const SIZES = [1.6, 2.3, 3.1, 4, 5, 6, 7];

// Offers a choice of three knacks at each growth spurt and after each giant.
export function offerKnack(w) {
  const c = w.s.creature,
    left = Object.keys(KNACKS).filter((k) => !has(c, k) && !(c.choices || []).some((o) => o.includes(k)));
  if (!left.length) {
    if (c.choices?.length) c.owed = (c.owed || 0) + 1;
    return;
  } // everything's on the table already: offer again after the next pick
  const pick = [];
  while (pick.length < 3 && left.length) pick.push(left.splice(Math.floor(w.rand() * left.length), 1)[0]);
  (c.choices ||= []).push(pick);
  w.emit('knack', { pick });
}
export function chooseKnack(w, k) {
  const c = w.s.creature,
    list = c.choices?.[0];
  if (!list?.includes(k)) return false;
  c.choices.shift();
  (c.knacks ||= []).push(k);
  c.glad = 3;
  w.fx('hearts', c.x, c.z, { y: c.y + 2.6 * c.size });
  w.emit('knackChosen', { k });
  if (c.owed > 0) {
    c.owed--;
    offerKnack(w);
  }
  return true;
}
export function stepGrowth(w) {
  const c = w.s.creature,
    n = SIZES.filter((s) => c.size >= s).length;
  if (c.spurts === undefined) c.spurts = Math.min(n, 1); // from before there were knacks: let it catch up
  if (n > c.spurts) {
    c.spurts++;
    offerKnack(w);
  }
}
// It can go on growing for as long as there are islands to outgrow, and a very little more for every ring.
export const maxSize = (done, grow, rings = 0) => (4.6 + 0.5 * done) * grow * ringGrowth(rings);
const AGES = [
  [7, 'Living legend'],
  [5.5, 'Colossus'],
  [4, 'Giant'],
  [2.8, 'Towering'],
  [1.9, 'Grown'],
  [1.35, 'Youngster'],
  [0, 'Hatchling'],
];
export const ageName = (c) => AGES.find(([s]) => c.size >= s)[1];

export const FINERY = {
  shellcrown: { slot: 'head', name: 'Shell crown', from: 'All five singing shells on Hearthshell' },
  sunhat: { slot: 'head', name: 'Straw sunhat', from: 'All five singing shells on Amberglass' },
  bobble: { slot: 'head', name: 'Bobble hat', from: 'All five singing shells on Mittenfell' },
  toadcap: { slot: 'head', name: 'Glowing toadcap', from: 'All five singing shells in Dusktangle' },
  lamphat: { slot: 'head', name: 'Lamp hat', from: 'Silver or better at Murk swat' },
  goggles: { slot: 'face', name: 'Sand goggles', from: 'Silver or better at Dune bowls' },
  scarf: { slot: 'neck', name: 'Trailing scarf', from: 'Silver or better at Snow dash' },
  bell: { slot: 'neck', name: 'Big round bell', from: 'Silver or better at Bucket brigade' },
  beads: { slot: 'neck', name: 'String of pearls', from: 'All five singing shells on Lowwater' },
  cape: { slot: 'back', name: 'Hero’s cape', from: 'All five singing shells on The Quiet Isle' },
  basket: { slot: 'back', name: 'Passenger basket', from: 'Silver or better at Woollop roundup' },
  kite: { slot: 'back', name: 'Pet kite', from: 'Silver or better at Dinner rush' },
  bracers: { slot: 'arms', name: 'Hammered bracers', from: 'All five singing shells on Cinderwick' },
  anklets: { slot: 'legs', name: 'Leafy anklets', from: 'Silver or better at Hoop run' },
  // From the Ravel (ravel.js). deep: they're extras, and don't count toward how much of everything has been done.
  deeplamps: {
    slot: 'neck',
    name: 'String of deep lanterns',
    from: 'A landing a long way down, under the doors',
    deep: true,
  },
  firstknot: { slot: 'back', name: 'The First Knot', from: 'The bottom of something, under the doors', deep: true },
};
const SHELL_PRIZE = {
  home: 'shellcrown',
  ember: 'bracers',
  snow: 'bobble',
  tide: 'beads',
  sand: 'sunhat',
  gloam: 'toadcap',
  crown: 'cape',
};
export function giveFinery(w, id, quiet) {
  const bag = (w.s.bag ||= []);
  if (bag.includes(id)) return false;
  bag.push(id);
  const c = w.s.creature;
  if (c && !c.wear?.[FINERY[id].slot]) (c.wear ||= {})[FINERY[id].slot] = id;
  if (!quiet) w.emit('finery', { id });
  return true;
}
export function wear(w, id) {
  const c = w.s.creature,
    slot = FINERY[id].slot;
  c.wear ||= {};
  if (c.wear[slot] === id) delete c.wear[slot];
  else if (w.s.bag?.includes(id)) c.wear[slot] = id;
}

// What each shell sings when you pick it up.
export const LORE = {
  home: [
    'Before there were villages, there was one long song, and everybody knew it.',
    'The islands were stones on a string, and the song was the string.',
    'Six giants held the low notes. They were very good at it.',
    'Every egg that ever hatched, hatched to that song.',
    'Nobody remembers who stopped singing first. They all say it was the others.',
  ],
  ember: [
    'Old Grumble used to snore in tune.',
    'Kiln bricks remember every fire. Ask one. Bring a cushion.',
    'Kettlerock’s kettle was once a giant’s thimble.',
    'A mountain is only a hill that didn’t know when to stop.',
    'If the ground is warm, somebody down there is thinking.',
  ],
  snow: [
    'Drumlin carried the first villagers here on its back. They were complaining even then.',
    'Every mitten has a twin somewhere. That’s what snow is for: hiding them.',
    'It’s never silent in the snow. It’s just listening back.',
    'An icicle is a waterfall being careful.',
    'The soup recipe has eleven steps. Nobody will tell you the ninth.',
  ],
  tide: [
    'Barnacle Nan’s boat was called the Maybe.',
    'The sea goes out to fetch something. It always forgets what.',
    'A pearl is an oyster’s way of making the best of it.',
    'Eels know all the words, but they mumble.',
    'Twice a day, everything here is an island.',
  ],
  sand: [
    'Skitterglass has forty feet and a favorite one.',
    'Lightning wrote its name in the sand here. The sand kept it.',
    'The dunes move one step a year. They’re in no hurry to arrive.',
    'Every well is a very long hello.',
    'If you hear singing at noon, that’s the dune. If you hear applause, sit in the shade.',
  ],
  gloam: [
    'The Lampeater ate its first light by accident, and it was delicious.',
    'Murks are only the giggles that got left behind when the lamps went out.',
    'Mushrooms are the forest’s way of putting its feet up.',
    'A moth is a question the dark asks the light.',
    'It isn’t night here. It’s only later than you think.',
  ],
  crown: [
    'When the song stopped, the quiet had to live somewhere.',
    'The Unsung was the one who kept the rests between the notes.',
    'A bell isn’t empty. It’s ready.',
    'Nobody sang for it, so it stopped waiting.',
    'The first god made the islands. The second one is reading this.',
  ],
};
export function hideShells(w) {
  const r = w.rand,
    out = w.s.shells;
  for (let i = 0; i < 4000 && out.length < 5; i++) {
    const x = r.range(-98, 98),
      z = r.range(-98, 98),
      h = w.h(x, z);
    if (
      h < 0.5 ||
      h > 16 ||
      w.terrain.slopeAt(x, z) > 0.7 ||
      w.s.villages.some((v) => Math.hypot(v.x - x, v.z - z) < 21) ||
      Math.hypot(w.isle.spire.x - x, w.isle.spire.z - z) < 16 ||
      out.some((o) => Math.hypot(o.x - x, o.z - z) < 38)
    )
      continue;
    out.push({ x, z, n: out.length, ry: r() * 6.28, found: false });
  }
}
export function findShell(w, g, who = 'god') {
  if (g.found) return false;
  if (who === 'god' && !w.canTouch(g.x, g.z)) {
    w.emit('outOfReach', g);
    return false;
  }
  g.found = true;
  const n = w.s.shells.filter((s) => s.found).length;
  w.s.god.wonder = Math.min(w.s.god.max || 100, w.s.god.wonder + 40);
  w.s.stats.shells = (w.s.stats.shells || 0) + 1;
  w.fx('shell', g.x, g.z);
  w.emit('shell', { n, of: w.s.shells.length, line: LORE[w.s.isle][g.n % 5], who });
  if (n === w.s.shells.length) giveFinery(w, SHELL_PRIZE[w.s.isle]);
  return true;
}
export const shellPrize = (isle) => SHELL_PRIZE[isle];
export const mood01 = (v) => clamp(v / 100);
export const isleName = (id) => ISLES[id].name;
