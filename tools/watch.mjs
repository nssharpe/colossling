// What does a creature spend its time on when it keeps being called to a village? node tools/watch.mjs owlmoth -1
import { World } from '../js/sim/world.js';
import { feedback, feedbackTarget, callCreature } from '../js/sim/creature.js';
import { ACTIONS } from '../js/sim/brain.js';
const [species = 'owlmoth', sign = '-1', vid = '1'] = process.argv.slice(2);
const w = World.create({ seed: 7, species });
while (w.s.egg) w.rubEgg(0.5);
const c = w.s.creature;
let h = null;
const spent = {},
  did = {};
w.on('did', ({ id }) => {
  did[id] = (did[id] || 0) + 1;
});
for (let i = 0; i < 840 * 20; i++) {
  w.step(1 / 20);
  const k = c.order ? (c.order.there ? 'order:waiting' : 'order:walking') : c.plan ? c.plan.id : 'nothing';
  spent[k] = (spent[k] || 0) + 1 / 20;
  if (i % 20) continue;
  const f = feedbackTarget(w);
  if (f && f.holder !== h && !f.now) {
    h = f.holder;
    const m = ACTIONS[f.id].moral * sign;
    if (m) feedback(w, m > 0 ? 1 : -1);
  }
  const v = w.s.villages[+vid];
  if (!c.order && Math.hypot(c.x - v.x, c.z - v.z) > 22) callCreature(w, v.x + 7, v.z + 7);
  if (i % 2400 === 0)
    console.log(
      `${i / 20}s ${c.plan?.id || '-'} hunger ${c.hunger.toFixed(2)} energy ${c.energy.toFixed(2)} align ${c.align.toFixed(2)} at ${c.x.toFixed(0)},${c.z.toFixed(0)} food ${w.s.villages.map((o) => o.food.toFixed(0))}`,
    );
}
console.log(
  Object.entries(spent)
    .sort((a, b) => b[1] - a[1])
    .map(([k, t]) => `${k} ${t.toFixed(0)}s`)
    .join(', '),
);
console.log(did);
