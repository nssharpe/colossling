import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../js/sim/world.js';

const run = (w, secs) => {
  for (let i = 0; i < secs * 20; i++) w.step(1 / 20);
};

test('left alone for 30 minutes, villages neither die out nor win the game', () => {
  const w = World.create({ seed: 7 });
  run(w, 1800);
  for (const e of [...w.s.folk, ...w.s.things])
    assert.ok(Number.isFinite(e.x + e.y + e.z), `${e.kind} has a bad position`);
  for (const v of w.s.villages) assert.ok(v.pop >= 6, `${v.name} fell to ${v.pop}`);
  assert.equal(w.s.won, null);
  assert.ok(!w.s.villages[1].faithful && !w.s.villages[2].faithful);
});
