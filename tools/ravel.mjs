// Chooses the Knots for the Ravel (js/sim/ravel.js) and for levels 5 to 9 everywhere else, and writes js/sim/raveldata.js.
//   node tools/ravel.mjs make stitch 50    look for more of one kind for 50 seconds (run it again to carry on; it knows when it has enough)
//   node tools/ravel.mjs rank stitch       put its top level in order, once it has enough
//   node tools/ravel.mjs                   write the file from what's been found
//   node tools/ravel.mjs table             how hard each level came out
// What it finds goes in dist/knots/, which isn't kept in git.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { KINDS, newKnot, TOP } from '../js/sim/knots.js';
import { measure, middle } from './knotplayers.mjs';
import { hard } from './knotgen.mjs';

// How long somebody who never thinks ahead should take (see knotplayers.mjs), at least, by level. It goes up by about two a level, and up
// to where the next one starts. Levels 3 and 4 are as they always were, and only here because the first floors use them.
export const TOIL = {
    glimmer: [5, 12, 24, 45, 85, 160, 300],
    runnel: [30, 44, 56, 95, 180, 360, 720],
    mobile: [9, 16, 34, 70, 150, 320, 650],
    slide: [50, 90, 180, 360, 720, 1400, 2800],
    bells: [200, 340, 560, 850, 1250, 1800, 2250],
    shade: [350, 800, 1500, 2700, 4800, 8600, 15000],
    stitch: [100, 400, 750, 1400, 2700, 5200, 10000],
  },
  LOW = 3,
  WANT = [3, 3, 6, 6, 7, 10, 14];
// A second look at one that measured right the first time, with fresh dice and a lot more goes. Keeping whatever measures hard picks out the
// lucky measurements as well as the hard Knots, so nothing gets in on the first number alone. Its toil, or 0 if it doesn't belong there.
export function confirm(d, lo, hi, seed, top = false) {
  const most = Math.round((top ? lo * 2.5 : hi) * 1.3),
    m = measure(d, { goes: 41, most, seed: 500000 + seed * 7 });
  return m.toil >= lo && (top || m.toil < hi) ? m.toil : 0;
}
const at = (kind) => new URL(`../dist/knots/${kind}.json`, import.meta.url),
  found = (kind) => (existsSync(at(kind)) ? JSON.parse(readFileSync(at(kind), 'utf8')) : {});

const [what, kind, secs = 50] = process.argv[1]?.endsWith('ravel.mjs') ? process.argv.slice(2) : ['-'];
if (what === 'make') {
  mkdirSync(new URL('../dist/knots/', import.meta.url), { recursive: true });
  const F = found(kind),
    T = TOIL[kind],
    end = Date.now() + secs * 1000;
  F.seed ||= 0;
  for (let lv = LOW; lv <= TOP; lv++) {
    const keep = [];
    for (const [i, o] of (F[lv] || []).entries()) {
      if (!o.sure) {
        const v = confirm(o.d, T[lv - LOW], T[lv - LOW + 1], i * 31 + lv, lv === TOP);
        if (!v) continue;
        o.toil = v;
        o.sure = true;
      }
      keep.push(o);
    }
    F[lv] = keep;
    writeFileSync(at(kind), JSON.stringify(F));
  }
  while (Date.now() < end) {
    const need = WANT.map((n, i) => (n > (F[i + LOW]?.length || 0) ? i + LOW : 0)).filter(Boolean);
    if (!need.length) break;
    const seed = ++F.seed,
      lv = need[seed % need.length],
      d = lv < 5 ? newKnot(kind, lv, 4000 + seed) : hard(kind, lv, seed, 3000);
    if (!d) continue;
    const top = lv === TOP,
      lo = T[lv - LOW],
      hi = top ? lo * 3 : T[lv - LOW + 1],
      most = Math.round(hi * 1.3),
      quick = measure(d, { goes: 5, most, seed });
    if (quick.toil < lo * 0.7 || (!top && quick.toil >= most)) continue;
    const m = measure(d, { goes: 15, most, seed: seed + 1 });
    if (m.toil < lo || (!top && m.toil >= hi)) continue;
    const sure = confirm(d, lo, hi, seed, top);
    if (!sure) continue;
    (F[lv] ||= []).push({ d, toil: sure, best: m.best, sure: true });
    writeFileSync(at(kind), JSON.stringify(F));
  }
  writeFileSync(at(kind), JSON.stringify(F));
  console.log(kind, WANT.map((n, i) => `${i + LOW}: ${F[i + LOW]?.length || 0}/${n}`).join('  '), 'tried', F.seed);
} else if (what === 'rank') {
  // The top level has no ceiling, so its own list needs a much longer look to be put in order.
  const F = found(kind),
    slow = ['shade', 'stitch'].includes(kind);
  for (const [i, o] of (F[TOP] || []).entries())
    if (!o.rank) {
      o.rank = measure(o.d, { goes: slow ? 9 : 25, most: 60000, seed: 31000 + i * 7 }).toil;
      writeFileSync(at(kind), JSON.stringify(F));
    }
  console.log(
    kind,
    (F[TOP] || [])
      .map((o) => o.rank)
      .sort((a, b) => a - b)
      .join(' '),
  );
} else if (what === 'table') {
  for (const k in KINDS) {
    const F = found(k);
    for (let lv = LOW; lv <= TOP; lv++)
      console.log(
        k.padEnd(8),
        lv,
        'moves',
        middle((F[lv] || []).map((o) => o.best)),
        'toil',
        (F[lv] || [])
          .map((o) => o.toil)
          .sort((a, b) => a - b)
          .join(' '),
      );
  }
} else if (what === undefined) {
  // Easiest first within each level, so that going further along a level is going up.
  const POOL = {};
  for (const k in KINDS) {
    const F = found(k);
    POOL[k] = {};
    for (let lv = LOW; lv <= TOP; lv++)
      POOL[k][lv] = (F[lv] || []).sort((a, b) => (a.rank || a.toil) - (b.rank || b.toil)).map((o) => o.d);
  }
  writeFileSync(
    new URL('../js/sim/raveldata.js', import.meta.url),
    `// Written by tools/ravel.mjs: Knots too hard to make while somebody waits, by kind and level, easiest first.\nexport const POOL = {\n${Object.entries(
      POOL,
    )
      .map(
        ([k, v]) =>
          `  ${k}: {\n${Object.entries(v)
            .map(
              ([lv, a]) =>
                `    ${lv}: [\n${a.map((d) => `      ${JSON.stringify(d).replace(/"(\w+)":/g, (_, q) => (/^\d/.test(q) ? `${q}:` : `${q}:`))},`).join('\n')}\n    ],`,
            )
            .join('\n')}\n  },`,
      )
      .join('\n')}\n};\n`,
  );
}
