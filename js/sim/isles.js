// Every island in the sea: its shape, its villages, and what is waiting there. Only one island is
// awake at a time. The others are packed away in the save until you walk back.
import { smoothstep, fbm, noise2 } from '../util.js';

const PEAK = { x: 8, z: -72 };
const site = (x, z, h, r0, r1) => ({ x, z, h, r0, r1 });

export const ISLES = {
  home: {
    name: 'Hearthshell', blurb: 'Green hills, gourd houses, and the Spire where you began.',
    spire: site(-4, -4, 9, 7, 24), roam: { x: -4, z: -4, r: 88 }, peak: PEAK,
    villages: [
      { id: 'cocklebay', name: 'Cocklebay', ...site(6, 38, 2.8, 19, 32), wonder: 1, pop: 12, love: 42, faithful: true, hue: ['#e8694a', '#ffb98a', '#ffcf9e'] },
      { id: 'reedmere', name: 'Reedmere', ...site(-64, -4, 2.2, 17, 29), wonder: 0.24, pop: 9, love: 6, hue: ['#2f8f86', '#8fdcc4', '#bfe8d2'] },
      { id: 'highcairn', name: 'Highcairn', ...site(62, -36, 10.5, 17, 30), wonder: 0.17, pop: 10, fear: 6, hue: ['#8a4f86', '#d9a4cf', '#f0cfe0'] },
    ],
    glyphs: [{ m: 'mend', x: 34, z: 18 }, { m: 'grove', x: -44, z: 30 }, { m: 'fireball', x: 46, z: 6 }, { m: 'lightning', x: PEAK.x, z: PEAK.z + 15 }],
    scatter: { trees: 330, rocks: 46, woollops: 16 },
    // Changing this would lift or bury everything in people's saved games.
    height(x, z, seed) {
      const r = Math.hypot(x * 0.96, z * 1.04), coast = 92 + 34 * (fbm(x * 0.016 + 5, z * 0.016 + 9, seed, 3) - 0.35), land = smoothstep(coast + 8, coast - 26, r);
      let h = -9 + land * 12; h += land * (fbm(x * 0.028, z * 0.028, seed + 40, 4) - 0.42) * 11;
      const dp = Math.hypot(x - PEAK.x, (z - PEAK.z) * 1.15), ridge = 1 - Math.abs(noise2(x * 0.06, z * 0.06, seed + 77) * 2 - 1);
      return h + 25 * Math.exp(-(dp * dp) / (2 * 15 * 15)) * (0.75 + 0.45 * ridge);
    },
  },
};
export const VILLAGE = Object.fromEntries(Object.values(ISLES).flatMap((i) => i.villages).map((v) => [v.id, v]));
