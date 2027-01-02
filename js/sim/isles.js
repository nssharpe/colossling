// Every island in the sea: its shape, its villages, and what is waiting there. Only one island is
// awake at a time. The others are packed away in the save until you walk back.
import { smoothstep, fbm, noise2, clamp } from '../util.js';

const PEAK = { x: 8, z: -72 };
const site = (x, z, h, r0, r1) => ({ x, z, h, r0, r1 });
// Land rising out of the sea to about 3, with a wobbly coast; then rolling ground on top.
const shoal = (x, z, seed, size, wobble = 30) => {
  const r = Math.hypot(x, z),
    coast = size + wobble * (fbm(x * 0.017 + 3, z * 0.017 + 8, seed, 3) - 0.4);
  return smoothstep(coast + 8, coast - 22, r);
};
const rolling = (x, z, seed, high, fine = 0.03) => (fbm(x * fine, z * fine, seed + 40, 4) - 0.42) * high;
const hump = (x, z, cx, cz, r) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * r * r));
// Everything the later islands share, so each one below only lists what makes it different.
const isle = (o) => ({
  roam: { x: 0, z: 0, r: 92 },
  ...o,
  scatter: { trees: 260, rocks: 50, woollops: 12, ...o.scatter },
});

export const ISLES = {
  home: {
    name: 'Hearthshell',
    blurb: 'Green hills, gourd houses, and the Spire where you began.',
    spire: site(-4, -4, 9, 7, 24),
    roam: { x: -4, z: -4, r: 88 },
    peak: PEAK,
    villages: [
      {
        id: 'cocklebay',
        name: 'Cocklebay',
        ...site(6, 38, 2.8, 19, 32),
        wonder: 1,
        pop: 12,
        love: 42,
        faithful: true,
        hue: ['#e8694a', '#ffb98a', '#ffcf9e'],
      },
      {
        id: 'reedmere',
        name: 'Reedmere',
        ...site(-64, -4, 2.2, 17, 29),
        wonder: 0.24,
        pop: 9,
        love: 6,
        hue: ['#2f8f86', '#8fdcc4', '#bfe8d2'],
      },
      {
        id: 'highcairn',
        name: 'Highcairn',
        ...site(62, -36, 10.5, 17, 30),
        wonder: 0.17,
        pop: 10,
        fear: 6,
        hue: ['#8a4f86', '#d9a4cf', '#f0cfe0'],
      },
    ],
    glyphs: [
      { m: 'mend', x: 34, z: 18 },
      { m: 'grove', x: -44, z: 30 },
      { m: 'fireball', x: 46, z: 6 },
      { m: 'lightning', x: PEAK.x, z: PEAK.z + 15 },
    ],
    scatter: { trees: 330, rocks: 46, woollops: 16 },
    // Changing this would lift or bury everything in people's saved games.
    height(x, z, seed) {
      const r = Math.hypot(x * 0.96, z * 1.04),
        coast = 92 + 34 * (fbm(x * 0.016 + 5, z * 0.016 + 9, seed, 3) - 0.35),
        land = smoothstep(coast + 8, coast - 26, r);
      let h = -9 + land * 12;
      h += land * (fbm(x * 0.028, z * 0.028, seed + 40, 4) - 0.42) * 11;
      const dp = Math.hypot(x - PEAK.x, (z - PEAK.z) * 1.15),
        ridge = 1 - Math.abs(noise2(x * 0.06, z * 0.06, seed + 77) * 2 - 1);
      return h + 25 * Math.exp(-(dp * dp) / (2 * 15 * 15)) * (0.75 + 0.45 * ridge);
    },
    trials: ['rings', 'roundup'],
    look: {
      land: ['#f1dcae', '#8dba62', '#5f9c62', '#c6c069', '#a8968f', '#fbf3ea', '#3d7f84', '#dcc191'],
      water: ['#7fdccb', '#1f7f96'],
    },
    tales: ['child', 'strays', 'boulder', 'festival', 'beacon', 'pie', 'nightlight', 'statue', 'postbag', 'heights'],
  },

  ember: isle({
    name: 'Cinderwick',
    blurb: 'Black sand, warm stones, and a mountain that coughs.',
    needs: 1,
    titan: 'grumble',
    hazard: 'eruption',
    spire: site(-6, 66, 6, 7, 20),
    crater: { x: 0, z: -28, r: 9.5 },
    villages: [
      {
        id: 'sootholm',
        name: 'Sootholm',
        ...site(-58, 18, 4, 17, 29),
        wonder: 0.2,
        pop: 9,
        love: 8,
        hue: ['#d8552f', '#ffb27a', '#f3cfb4'],
      },
      {
        id: 'kettlerock',
        name: 'Kettlerock',
        ...site(58, 26, 5.5, 17, 29),
        wonder: 0.16,
        pop: 9,
        fear: 8,
        hue: ['#7b3f5c', '#e39bb0', '#eccfd6'],
      },
    ],
    glyphs: [
      { m: 'ward', x: -28, z: 44 },
      { m: 'gust', x: 34, z: -6 },
    ],
    height(x, z, seed) {
      const land = shoal(x, z, seed + 1, 90),
        d = Math.hypot(x - 0, z + 28),
        a = Math.atan2(z + 28, x),
        rib = 0.5 + 0.5 * Math.sin(a * 9 + fbm(x * 0.05, z * 0.05, seed, 2) * 5);
      return (
        -9 +
        land * 12 +
        land * rolling(x, z, seed + 5, 8) +
        27 * smoothstep(50, 9, d) ** 1.25 * (0.86 + 0.14 * rib) -
        13 * smoothstep(12, 6, d)
      );
    },
    scatter: { trees: 210, rocks: 70 },
    trials: ['shapes', 'brigade'],
    look: {
      moon: 1.7,
      land: ['#4b444c', '#8a8a5c', '#6c6a4a', '#a88a5a', '#584c50', '#7a5a50', '#2c4650', '#8c7460'],
      water: ['#6fc4b4', '#1d5f78'],
      sky: ['#f0a374', 0.3],
      drift: 'ash',
      grass: 0.55,
      lushness: 0.5,
    },
    tales: ['kettle', 'hotstones', 'ashfall', 'cinderbaby', 'glassblower', 'smokesignal', 'warmbaths'],
  }),

  snow: isle({
    name: 'Mittenfell',
    blurb: 'Snow up to the windowsills, and very good soup.',
    needs: 1,
    titan: 'drumlin',
    hazard: 'blizzard',
    spire: site(2, 68, 5, 7, 20),
    lake: { x: -4, z: 4, r: 21 },
    villages: [
      {
        id: 'woolstead',
        name: 'Woolstead',
        ...site(-60, -8, 6, 17, 29),
        wonder: 0.2,
        pop: 9,
        love: 8,
        hue: ['#3d6fa8', '#a9cdf0', '#dbe8f6'],
      },
      {
        id: 'iciclerow',
        name: 'Icicle Row',
        ...site(56, -22, 9, 17, 29),
        wonder: 0.16,
        pop: 10,
        fear: 6,
        hue: ['#a83f5a', '#f0a9b8', '#f8dbe2'],
      },
    ],
    glyphs: [
      { m: 'lantern', x: 30, z: 44 },
      { m: 'frost', x: -28, z: -34 },
    ],
    height(x, z, seed) {
      const land = shoal(x, z, seed + 2, 92),
        n = noise2(x * 0.055, z * 0.055, seed + 7),
        ridge = 1 - Math.abs(n * 2 - 1);
      let h =
        -9 +
        land * 13 +
        land * rolling(x, z, seed + 9, 12) +
        land * 19 * Math.exp(-(((z + 62) / 13) ** 2)) * (0.45 + 0.75 * ridge) * smoothstep(74, 40, Math.abs(x));
      const d = Math.hypot((x + 4) * 0.92, z - 4);
      h += (1.1 - h) * smoothstep(27, 20, d);
      return h;
    },
    scatter: { trees: 270, rocks: 40, woollops: 18 },
    trials: ['dash', 'snowballs'],
    look: {
      land: ['#dfe6ea', '#f3f6f8', '#dbe7ee', '#c6d6e2', '#8f97a8', '#ffffff', '#4a86a0', '#b9a994'],
      water: ['#a5dfe8', '#2c6d94'],
      sky: ['#a9d4f7', 0.3],
      drift: 'snow',
      grass: 0.18,
      lushness: 0.15,
      snowy: true,
    },
    tales: ['soup', 'mittens', 'frozenbell', 'snowbound', 'sledrun', 'longnight', 'icefisher'],
  }),

  tide: isle({
    name: 'Lowwater',
    blurb: 'A ring of sand around a lagoon. Twice a day the sea comes to visit.',
    needs: 2,
    titan: 'nan',
    hazard: 'tide',
    spire: site(-2, -66, 4.5, 7, 18),
    roam: { x: 0, z: 0, r: 88 },
    villages: [
      {
        id: 'stiltsby',
        name: 'Stiltsby',
        ...site(-62, 14, 2.5, 15, 26),
        wonder: 0.19,
        pop: 9,
        love: 8,
        hue: ['#d99a2b', '#ffe09a', '#f9ecc6'],
      },
      {
        id: 'eelmarket',
        name: 'Eelmarket',
        ...site(56, 28, 2.7, 15, 26),
        wonder: 0.15,
        pop: 10,
        fear: 6,
        hue: ['#2c8c9a', '#96e0dc', '#cdeeea'],
      },
    ],
    glyphs: [
      { m: 'bubble', x: -36, z: -50 },
      { m: 'slumber', x: 6, z: 64 },
    ],
    height(x, z, seed) {
      const r = Math.hypot(x, z) + 10 * (fbm(x * 0.03, z * 0.03, seed + 3, 3) - 0.5),
        ring = smoothstep(29, 9, Math.abs(r - 64)),
        low = -9 + ring * 11.6 + ring * rolling(x, z, seed + 13, 4.5);
      const lagoon = -1.0 + 1.1 * (fbm(x * 0.05, z * 0.05, seed + 21, 2) - 0.5) + 4.4 * hump(x, z, 2, 4, 9);
      return r < 64 ? Math.max(low, lagoon) : low;
    },
    scatter: { trees: 170, rocks: 34, woollops: 10 },
    trials: ['haybed', 'pearls'],
    look: {
      land: ['#f6e6bd', '#b8cf82', '#8bbf86', '#e0d493', '#b7a99a', '#fff7e4', '#4fa9a4', '#e8d3a4'],
      water: ['#58dccb', '#1584a6'],
      sky: ['#bfeae6', 0.2],
      drift: 'spray',
      grass: 0.5,
      lushness: 0.9,
    },
    tales: ['ferry', 'driftchest', 'eelsong', 'lowtide', 'whale', 'floodwatch', 'outoftune'],
  }),

  sand: isle({
    name: 'Amberglass',
    blurb: 'Singing dunes, a single deep pool, and sunsets you can keep in a jar.',
    needs: 2,
    titan: 'skitter',
    hazard: 'sandstorm',
    spire: site(-2, 68, 6, 7, 20),
    villages: [
      {
        id: 'dunmarrow',
        name: 'Dunmarrow',
        ...site(-60, -14, 6, 17, 29),
        wonder: 0.17,
        pop: 9,
        love: 8,
        hue: ['#c4682c', '#ffc88a', '#f7dfc0'],
      },
      {
        id: 'wellspring',
        name: 'Wellspring',
        ...site(46, -14, 4, 17, 28),
        wonder: 0.14,
        pop: 10,
        fear: 6,
        hue: ['#4a7d3c', '#bfe08f', '#e2efc9'],
      },
    ],
    glyphs: [
      { m: 'mighty', x: -30, z: 34 },
      { m: 'quake', x: 6, z: -66 },
    ],
    height(x, z, seed) {
      const land = shoal(x, z, seed + 4, 94),
        wav = fbm(x * 0.02, z * 0.02, seed + 31, 2) * 7,
        dune = Math.abs(Math.sin((x * 0.35 + z) * 0.085 + wav));
      let h = -9 + land * 13.5 + land * (1 - dune) * 6.5;
      h += land * 13 * clamp((hump(x, z, 72, -62, 13) + hump(x, z, -72, 44, 11) + hump(x, z, 20, -76, 10) - 0.45) * 4);
      return h - 9.5 * hump(x, z, 8, 4, 7.5);
    },
    scatter: { trees: 130, rocks: 70, woollops: 12 },
    trials: ['bowls', 'dinner'],
    look: {
      land: ['#efd29a', '#ecc884', '#e0b46c', '#f3d9a4', '#c08a62', '#d9a878', '#4aa096', '#d6ab74'],
      water: ['#84e2cc', '#1c8a92'],
      sky: ['#ffd9a0', 0.32],
      drift: 'dust',
      grass: 0.14,
      lushness: 0.12,
    },
    tales: ['thirst', 'songdune', 'glassheart', 'caravan', 'buried', 'mirage', 'kitefolk'],
  }),

  gloam: isle({
    name: 'Dusktangle',
    blurb: 'The sun never quite gets here. The mushrooms make up for it.',
    needs: 4,
    titan: 'lampeater',
    hazard: 'murks',
    dusk: true,
    spire: site(0, 68, 6, 7, 20),
    villages: [
      {
        id: 'candlewick',
        name: 'Candlewick',
        ...site(-54, 4, 5, 17, 29),
        wonder: 0.17,
        pop: 10,
        love: 8,
        hue: ['#7d5bd0', '#cdb6ff', '#e6dcff'],
      },
      {
        id: 'mothhollow',
        name: 'Moth Hollow',
        ...site(52, -26, 6, 17, 29),
        wonder: 0.13,
        pop: 10,
        fear: 8,
        hue: ['#2f8f7a', '#8fe8c8', '#cff3e4'],
      },
    ],
    glyphs: [
      { m: 'flock', x: -26, z: 46 },
      { m: 'echo', x: 4, z: -52 },
    ],
    height(x, z, seed) {
      const land = shoal(x, z, seed + 6, 92);
      return -9 + land * 13 + land * rolling(x, z, seed + 15, 15, 0.035) - 3 * hump(x, z, 0, -8, 14);
    },
    scatter: { trees: 300, rocks: 40, woollops: 12 },
    trials: ['swat', 'shellsong'],
    look: {
      land: ['#6f6a86', '#4f7a72', '#3d5f72', '#7a7296', '#57506a', '#8a80a8', '#1d3f58', '#8c7f94'],
      water: ['#5fc0c8', '#1a2f5c'],
      sky: ['#4a4580', 0.6],
      drift: 'spores',
      grass: 0.9,
      lushness: 0.8,
    },
    tales: ['firstlamp', 'whispers', 'mushroomking', 'glimparade', 'lostshadow', 'bedtime', 'mothball'],
  }),

  crown: isle({
    name: 'The Quiet Isle',
    blurb: 'No birds. No wind. Something is holding its breath.',
    needs: 6,
    titan: 'hush',
    hazard: 'silence',
    spire: site(0, 76, 4, 6, 15),
    roam: { x: 0, z: 0, r: 90 },
    villages: [
      {
        id: 'stillwater',
        name: 'Stillwater',
        ...site(-54, 20, 5, 15, 25),
        wonder: 0.15,
        pop: 9,
        love: 4,
        hue: ['#7f8ea8', '#c9d3e4', '#e4e9f2'],
      },
      {
        id: 'lastlight',
        name: 'Lastlight',
        ...site(54, 16, 5, 15, 25),
        wonder: 0.12,
        pop: 9,
        fear: 4,
        hue: ['#a88a8f', '#e4d0d3', '#f2e6e8'],
      },
    ],
    glyphs: [
      { m: 'dawn', x: -34, z: -46 },
      { m: 'skyfall', x: 36, z: -48 },
    ],
    // Wide steps climbing to a flat top, like a bell set down on the sea.
    height(x, z, seed) {
      const land = shoal(x, z, seed + 8, 92, 16),
        r = Math.hypot(x, z) + 5 * (fbm(x * 0.04, z * 0.04, seed + 2, 2) - 0.5);
      let h = -9 + land * 12.5;
      for (const [at, up] of [
        [72, 1.2],
        [54, 2],
        [37, 2.6],
        [22, 3.2],
      ])
        h += land * up * smoothstep(at + 2.5, at - 2.5, r);
      return h;
    },
    scatter: { trees: 190, rocks: 40, woollops: 6 },
    trials: ['finale'],
    look: {
      land: ['#c9c7cc', '#a9adb2', '#969ba4', '#bdbabf', '#8b8a94', '#dcdce2', '#5a6f7e', '#b6b0b2'],
      water: ['#b4c6cc', '#4a5f74'],
      sky: ['#c4c8d2', 0.62],
      drift: 'motes',
      grass: 0.5,
      lushness: 0,
      grey: true,
    },
    tales: ['firstword', 'stonechoir', 'namesake', 'lullaby', 'colorthief', 'lastlamp', 'friends'],
  }),
};
// The island you make yourself. It's left out of every list and count of the seven (Object.keys doesn't see it), because it has
// no villages, stories or giant, and its ground is in the save instead of here. See unmade.js.
Object.defineProperty(ISLES, 'own', {
  enumerable: false,
  value: {
    name: 'The Unmade Isle',
    blurb: 'A sandbank with nothing on it. Yet.',
    spire: site(0, 0, 3.4, 7, 12),
    roam: { x: 0, z: 0, r: 104 },
    villages: [],
    glyphs: [],
    trials: [],
    tales: [],
    scatter: { trees: 0, rocks: 0, woollops: 0 },
    height: () => -7,
    look: ISLES.home.look,
  },
});
export const VILLAGE = Object.fromEntries(
  Object.values(ISLES)
    .flatMap((i) => i.villages)
    .map((v) => [v.id, v]),
);
