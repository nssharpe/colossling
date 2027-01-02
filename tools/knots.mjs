// Picks the 21 Knots behind the doors and writes js/sim/knotdata.js. Each is the best of a few dozen whose toil (how long somebody who never
// thinks ahead takes: see knotplayers.mjs) falls where the plan wants it, and none of them turn up again in the Ravel.
//   node tools/knots.mjs make home ember     look for those islands' three (what it finds goes in dist/knots/doors.json)
//   node tools/knots.mjs                     write the file
// Changing the picks changes what people have half worked out, and their best counts with it, so it needs a new SAVE_VERSION.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { newKnot } from '../js/sim/knots.js';
import { measure } from './knotplayers.mjs';
import { hard } from './knotgen.mjs';
import { confirm } from './ravel.mjs';

const has = (d, k) => d.rows.join('').includes(k);
// island: [kind, level, its name, what it gives back for the island you make, toil from, to, and anything else its name promises]
const PLAN = {
  home: [
    ['runnel', 3, 'The Kitchen Drain', 'fountain', 60, 110, (d) => d.src.length === 1],
    ['glimmer', 4, 'Somebody Left a Light On', 'lamp', 14, 24],
    ['bells', 3, 'The Breakfast Bells', 'chimes', 200, 340],
  ],
  ember: [
    ['glimmer', 5, 'Embers in a Jar', 'ash', 26, 45],
    ['mobile', 5, 'Two Kettles and a Stone', 'campfire', 36, 70],
    ['runnel', 6, 'The Bathhouse Pipes', 'hotspring', 95, 130],
  ],
  snow: [
    ['slide', 4, 'The Soup Run', 'snow', 100, 180],
    ['stitch', 5, 'A Hole in the Mitten', 'snowfriend', 950, 1500],
    ['bells', 6, 'Bells Under Snow', 'mittenhouse', 1000, 1250],
  ],
  tide: [
    ['runnel', 6, 'Fresh and Salt', 'shell', 130, 180, (d) => d.src.length === 2],
    ['slide', 6, 'Wet Floor', 'jetty', 400, 720],
    ['shade', 5, 'Two Shadows at Noon', 'rowboat', 1500, 2700],
  ],
  sand: [
    ['shade', 5, 'The Sandcastle Inspector', 'amber', 1900, 2700],
    ['mobile', 8, 'The Merchant’s Scales', 'windmill', 320, 480],
    ['stitch', 7, 'The Long Hem', 'awning', 2700, 4200],
  ],
  gloam: [
    ['bells', 6, 'The Three-Mood Bells', 'moss', 900, 1250, (d) => d.k === 3],
    ['glimmer', 8, 'One Lamp for Everybody', 'toadstool', 190, 300, (d) => !/[1234]/.test(d.rows.join(''))],
    ['slide', 7, 'Thin Ice', 'moonpool', 720, 1400, (d) => has(d, '~')],
  ],
  crown: [
    ['mobile', 8, 'Everything in Its Place', 'gold', 420, 640],
    ['shade', 7, 'The Last Two Shadows', 'archway', 5200, 8600],
    ['stitch', 8, 'The Whole Cloth', 'likeness', 5200, 10000],
  ],
};
const at = new URL('../dist/knots/', import.meta.url),
  file = (isle) => new URL(`door-${isle}.json`, at),
  args = process.argv.slice(2);
if (args[0] === 'make') {
  mkdirSync(at, { recursive: true });
  for (const isle of args.slice(1)) {
    const F = existsSync(file(isle)) ? JSON.parse(readFileSync(file(isle), 'utf8')) : {};
    PLAN[isle].forEach(([kind, lv, name, , lo, hi, ok], n) => {
      const id = `${isle}${n + 1}`;
      if (F[id]?.lv === lv && F[id].sure && F[id].toil >= lo && F[id].toil < hi) return;
      const end = Date.now() + 100000;
      let best = null;
      for (let seed = 1; Date.now() < end && (best?.got || 0) < 3; seed++) {
        const d =
          lv < 5
            ? newKnot(kind, lv, 90000 + seed + n * 7000 + isle.length * 100)
            : hard(kind, lv, 90000 + seed + n * 7000 + isle.length * 100, 3000, id === 'gloam2');
        if (!d || (ok && !ok(d))) continue;
        const most = Math.round(hi * 1.3),
          quick = measure(d, { goes: 5, most, seed });
        if (quick.toil < lo * 0.7 || quick.toil >= most) continue;
        const m = measure(d, { goes: 15, most, seed: seed + 1 });
        if (m.toil < lo || m.toil >= hi) continue;
        m.toil = confirm(d, lo, hi, seed);
        if (!m.toil) continue;
        best = {
          sure: true,
          got: (best?.got || 0) + 1,
          ...(best && best.toil > m.toil
            ? { d: best.d, toil: best.toil, best: best.best }
            : { d, toil: m.toil, best: m.best }),
          lv,
        };
        F[id] = best;
        writeFileSync(file(isle), JSON.stringify(F));
      }
      console.log(
        id.padEnd(7),
        kind.padEnd(8),
        'level',
        lv,
        best ? `moves ${best.best} toil ${best.toil}` : 'NOTHING FOUND',
        name,
      );
    });
  }
} else {
  const out = {};
  for (const isle in PLAN) {
    const F = existsSync(file(isle)) ? JSON.parse(readFileSync(file(isle), 'utf8')) : {};
    PLAN[isle].forEach(([, lv, name, gift], n) => {
      const id = `${isle}${n + 1}`;
      if (!F[id]) throw Error(`${id} hasn't been found yet: node tools/knots.mjs make ${isle}`);
      out[id] = { isle, n, name, gift, lv, def: F[id].d };
    });
  }
  writeFileSync(
    new URL('../js/sim/knotdata.js', import.meta.url),
    `// Made by tools/knots.mjs: the three Knots behind each island's door. name and gift are words, def is the puzzle.\nexport const BAKED = {\n${Object.entries(
      out,
    )
      .map(([id, k]) => `  ${id}: ${JSON.stringify(k)},`)
      .join('\n')}\n};\n`,
  );
  console.log('written');
}
