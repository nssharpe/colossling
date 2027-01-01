// Picks the 21 Knots: makes a lot of each kind, keeps the one that takes the most undoing, and writes js/sim/knotdata.js.
// node tools/knots.mjs     Changing the picks changes what people have half worked out, so only run it for a new kind.
import { writeFileSync } from 'node:fs';
import { KINDS, newKnot } from '../js/sim/knots.js';

// island: [kind, level, its name, what it gives back for the island you make]
const PLAN = {
  home: [['runnel', 1, 'The Kitchen Drain', 'fountain'], ['glimmer', 1, 'Somebody Left a Light On', 'lamp'], ['bells', 1, 'The Breakfast Bells', 'chimes']],
  ember: [['glimmer', 2, 'Embers in a Jar', 'ash'], ['mobile', 1, 'Two Kettles and a Stone', 'campfire'], ['runnel', 2, 'The Bathhouse Pipes', 'hotspring']],
  snow: [['slide', 1, 'The Soup Run', 'snow'], ['stitch', 1, 'A Hole in the Mitten', 'snowfriend'], ['bells', 2, 'Bells Under Snow', 'mittenhouse']],
  tide: [['runnel', 4, 'Fresh and Salt', 'shell'], ['slide', 2, 'Wet Floor', 'jetty'], ['shade', 1, 'Two Shadows at Noon', 'rowboat']],
  sand: [['shade', 2, 'The Sandcastle Inspector', 'amber'], ['mobile', 3, 'The Merchant’s Scales', 'windmill'], ['stitch', 3, 'The Long Hem', 'awning']],
  gloam: [['bells', 3, 'The Three-Mood Bells', 'moss'], ['glimmer', 3, 'One Lamp for Everybody', 'toadstool'], ['slide', 3, 'Thin Ice', 'moonpool']],
  crown: [['mobile', 4, 'Everything in Its Place', 'gold'], ['shade', 4, 'The Last Two Shadows', 'archway'], ['stitch', 4, 'The Whole Cloth', 'likeness']],
};
// How tangled a puzzle is, for choosing between two of the same kind.
const hard = {
  glimmer(F, d) { const at = [...d.rows.join('')].map((k, i) => ('abst'.includes(k) ? i : -1)).filter((i) => i >= 0), s = F.start(d); let n = 0; for (let m = 0; m < 1 << at.length; m++) { at.forEach((i, j) => { s.t[i] = (m >> j) & 1; }); if (F.done(d, s)) n++; } return F.solve(d, F.start(d)).length * 3 - Math.log2(n) * 2; },
  runnel: (F, d) => d.t.filter((m) => m && m !== 15).length + d.t.filter((m) => [7, 11, 13, 14].includes(m)).length * 0.5 - d.t.filter((m) => m === 15).length * 2,
  mobile: (F, d) => new Set(d.w).size * 2 + d.w.length,
  // Blundering about should rarely work: how often does a random player get there?
  slide(F, d) { let won = 0, x = 7; for (let k = 0; k < 120; k++) { const s = F.start(d); for (let n = 0; n < 40; n++) { x = (x * 1103515245 + 12345) & 0x7fffffff; F.play(d, s, (x >> 16) % 4); if (F.done(d, s)) { won++; break; } } } return F.solve(d, F.start(d)).length - won * 0.25; },
  bells: (F, d) => F.solve(d, F.start(d)).length + d.ropes.length * 0.3,
  shade: (F, d) => d.blocks * 0.4 + new Set([...d.back, ...d.side]).size * 2 - F.all(d, 9).length * 3,
  stitch(F, d) { let won = 0, x = 11; for (let k = 0; k < 400; k++) { const s = F.start(d); for (;;) { const to = F.next(d, s.p[s.p.length - 1]).filter((i) => !s.p.includes(i) && (d.rows.join('')[i] !== 'E' || s.p.length === F.pegs(d) - 1)); if (!to.length) break; x = (x * 1103515245 + 12345) & 0x7fffffff; to.sort((a, b) => F.next(d, a).length - F.next(d, b).length); F.play(d, s, to[(x >> 16) % 3 ? 0 : (x >> 18) % to.length]); } if (F.done(d, s)) won++; } return 20 - won; },
};
const out = {};
for (const [isle, list] of Object.entries(PLAN)) list.forEach(([kind, lv, name, gift], n) => {
  const F = KINDS[kind], slow = kind === 'shade' && lv > 2 ? 14 : kind === 'glimmer' && lv > 2 ? 30 : 70; let best = null, top = -1e9;
  for (let seed = 1; seed <= slow; seed++) { const d = newKnot(kind, lv, seed + n * 1000 + isle.length * 100); if (!d) continue; const v = hard[kind](F, d); if (v > top) { top = v; best = d; } }
  out[`${isle}${n + 1}`] = { isle, n, name, gift, lv, def: best }; console.log(`${isle}${n + 1}`, kind, lv, 'score', top.toFixed(1), 'moves', F.solve(best, F.start(best)).length);
});
writeFileSync(new URL('../js/sim/knotdata.js', import.meta.url), `// Made by tools/knots.mjs: the three Knots behind each island's door. name and gift are words, def is the puzzle.\nexport const BAKED = {\n${Object.entries(out).map(([id, k]) => `  ${id}: ${JSON.stringify(k)},`).join('\n')}\n};\n`);
