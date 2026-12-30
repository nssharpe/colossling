// How long does a game last, and what does the creature look like by then? Plays a busy, sensible
// player without graphics: node tools/pace.mjs kind brambuck
import { World } from '../js/sim/world.js';
import { feedback, feedbackTarget, callCreature } from '../js/sim/creature.js';
import { ACTIONS } from '../js/sim/brain.js';
import { dist2 } from '../js/util.js';

const [style = 'kind', species = 'brambuck', every = '14'] = process.argv.slice(2);
const SETS = { kind: ['bounty', 'rain', 'grove', 'mend'], cruel: ['lightning', 'fireball'], mixed: ['bounty', 'lightning', 'rain', 'fireball'] }[style];
const w = World.create({ seed: 7, species }), DT = 1 / 12; while (w.s.egg) w.rubEgg(0.5);
let next = 60, i = 0, handled = null, ours = 1; const out = [];
const mark = (t) => { const c = w.s.creature; out.push(`${t} at ${(w.s.t / 60).toFixed(1)} min: creature ${c.align.toFixed(2)} size ${c.size.toFixed(1)}, you ${w.s.god.align.toFixed(2)}, ${w.s.villages.map((v) => `${v.love.toFixed(0)}/${v.fear.toFixed(0)} pop ${v.pop}`).join(', ')}`); };
while (w.s.t < 75 * 60 && !w.s.won) {
  w.step(DT);
  const f = feedbackTarget(w), c = w.s.creature;
  if (f && f.holder !== handled && !f.now) { handled = f.holder; const m = ACTIONS[f.id].moral * (style === 'cruel' ? -1 : 1); if (m && w.rand() < 0.6) feedback(w, m > 0 ? 1 : -1); }
  if (w.s.t < next) continue; next = w.s.t + +every;
  const v = w.s.villages.find((o) => !o.faithful); if (!v) continue;
  const stone = w.s.glyphs.find((g) => !g.found && SETS.includes(g.m));
  if (stone) { if (w.canTouch(stone.x, stone.z)) w.findGlyph(stone); else callCreature(w, stone.x + 3, stone.z + 3); continue; }
  if (dist2(c.x, c.z, v.x, v.z) > 18) { callCreature(w, v.x + 7, v.z + 7); continue; }
  const m = SETS[i % SETS.length], a = i * 2.4; if (w.charge(m)) { w.hand.charge = m; w.moveHand(v.x, 8, v.z, DT); w.castCharged(v.x + Math.cos(a) * 9, v.z + Math.sin(a) * 9); i++; }
  const n = w.s.villages.filter((o) => o.faithful).length; if (n !== ours) { ours = n; mark(`${n} villages`); }
}
mark(w.s.won ? 'WON' : 'NOT WON'); console.log(`${style} ${species}, ${i} miracles\n  ${out.join('\n  ')}`);
