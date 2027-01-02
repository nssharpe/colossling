// Raises a creature with only praise and scolding (sign 1 = kindly, -1 = cruelly, 0 = no feedback).
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../../js/sim/world.js';
import { feedback, feedbackTarget } from '../../js/sim/creature.js';
import { ACTIONS, opinion } from '../../js/sim/brain.js';

export function raise(seed, species, sign, secs = 1200) {
  const w = World.create({ seed, species });
  while (w.s.egg) w.rubEgg(0.5);
  let handled = null;
  const count = {};
  w.on('did', ({ id }) => {
    count[id] = (count[id] || 0) + 1;
  });
  for (let i = 0; i < secs * 12; i++) {
    w.step(1 / 12);
    const f = feedbackTarget(w);
    if (f && f.holder !== handled && !f.now) {
      handled = f.holder;
      const m = ACTIONS[f.id].moral * sign;
      if (m) feedback(w, m > 0 ? 1 : -1);
    }
  }
  return { w, count, align: w.s.creature.align };
}
export function upbringing(species) {
  test(`${species}: kind and cruel upbringing give opposite creatures`, () => {
    const kind = raise(7, species, 1),
      cruel = raise(7, species, -1);
    assert.ok(kind.align > 0.45, `kind ended at ${kind.align}`);
    assert.ok(cruel.align < -0.45, `cruel ended at ${cruel.align}`);
    assert.ok(opinion(kind.w.s.creature.mind, 'eat_folk') <= opinion(cruel.w.s.creature.mind, 'eat_folk'));
    for (const v of kind.w.s.villages) assert.ok(v.pop >= 4, `${v.name} has ${v.pop}`);
  });
}
