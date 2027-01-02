// Made tests/saves/*.json with the first published version (commit 65807b6), so later versions can prove
// they still open real old saves. Not meant to be run again: the point is that these files never change.
import { writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { World } from '../js/sim/world.js';
import { callCreature, feedback, feedbackTarget } from '../js/sim/creature.js';
import { ACTIONS } from '../js/sim/brain.js';
import { dist2 } from '../js/util.js';

const out = new URL('../tests/saves/', import.meta.url);
mkdirSync(out, { recursive: true });
const put = (name, w) => {
  const t = JSON.stringify(w.save());
  writeFileSync(new URL(`${name}.json`, out), t);
  console.log(
    name,
    (t.length / 1024).toFixed(0),
    'KB',
    `t=${w.s.t.toFixed(0)}`,
    `lesson ${w.s.wishes.lesson}`,
    Object.keys(w.s.wishes.open).join() || '-',
    w.s.won ? `won, seen ${!!w.s.won.seen}` : 'not won',
  );
};
const DT = 1 / 12,
  run = (w, secs) => {
    for (let i = 0; i < secs * 12; i++) w.step(DT);
  };

const egg = World.create({ seed: 7, species: 'owlmoth', name: 'Pip' });
run(egg, 5);
put('v1-egg', egg);
const mid = World.create({ seed: 7, species: 'puddlefin', name: 'Dot' });
while (mid.s.egg) mid.rubEgg(0.5);
mid.s.wishes.lesson = 3;
run(mid, 40);
put('v1-lesson', mid);
const pim = World.create({ seed: 7, species: 'brambuck', name: 'Moss' });
while (pim.s.egg) pim.rubEgg(0.5);
pim.s.wishes.lesson = 7;
run(pim, 30);
put('v1-pim', pim);

const w = World.create({ seed: 7, species: 'brambuck', name: 'Bracken' });
while (w.s.egg) w.rubEgg(0.5);
w.s.wishes.lesson = 7;
let next = 60,
  i = 0,
  handled = null;
const SETS = ['bounty', 'rain', 'grove', 'mend'];
while (!w.s.won && w.s.t < 4500) {
  w.step(DT);
  const f = feedbackTarget(w),
    c = w.s.creature;
  if (f && f.holder !== handled && !f.now) {
    handled = f.holder;
    const m = ACTIONS[f.id].moral;
    if (m && w.rand() < 0.6) feedback(w, m > 0 ? 1 : -1);
  }
  if (w.s.t < next) continue;
  next = w.s.t + 14;
  const v = w.s.villages.find((o) => !o.faithful);
  if (!v) continue;
  const stone = w.s.glyphs.find((g) => !g.found && SETS.includes(g.m));
  if (stone) {
    if (w.canTouch(stone.x, stone.z)) w.findGlyph(stone);
    else callCreature(w, stone.x + 3, stone.z + 3);
    continue;
  }
  if (dist2(c.x, c.z, v.x, v.z) > 18) {
    callCreature(w, v.x + 7, v.z + 7);
    continue;
  }
  const m = SETS[i % 4],
    a = i * 2.4;
  if (w.charge(m)) {
    w.moveHand(v.x, 8, v.z, DT);
    w.castCharged(v.x + Math.cos(a) * 9, v.z + Math.sin(a) * 9);
    i++;
  }
}
put('v1-won-unseen', w);
w.s.won.seen = true;
run(w, 60);
put('v1-won', w);
const g = World.create({ seed: 7 }).terrain.grid;
console.log('land grid sha', createHash('sha256').update(Buffer.from(g.buffer)).digest('hex').slice(0, 24));
