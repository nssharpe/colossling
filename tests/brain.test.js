import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, newMind, teach, observe, watchMiracle, opinion, decide, shiftAlign } from '../js/sim/brain.js';
import { makeRng } from '../js/util.js';

const calm = (over = {}) => ({
  hunger: 0.5,
  energy: 0.9,
  tummy: 0.2,
  playful: 0.6,
  anger: 0,
  affection: 0.5,
  night: false,
  align: 0,
  age: 0.5,
  recent: {},
  handNear: false,
  need: { food: 0.4, wood: 0.4, field: 0.4, hurt: 0, trees: 0.1 },
  ...over,
});
const share = (mind, id, ctx, n = 3000) => {
  const r = makeRng(5);
  let k = 0;
  for (let i = 0; i < n; i++) if (decide(mind, ctx, Object.keys(ACTIONS), r).id === id) k++;
  return k / n;
};

test('repeated scolding stops a behavior, repeated praise makes it common', () => {
  const ctx = calm({ hunger: 0.85, age: 0.1 });
  const base = share(newMind(), 'eat_folk', ctx);
  assert.ok(base > 0.004, `an untaught young creature should sometimes try it (${base})`);
  const scolded = newMind();
  for (let i = 0; i < 4; i++) teach(scolded, 'eat_folk', -1);
  assert.equal(share(scolded, 'eat_folk', ctx), 0);
  const praised = newMind();
  for (let i = 0; i < 4; i++) teach(praised, 'eat_folk', 1);
  assert.ok(share(praised, 'eat_folk', ctx) > 0.4);
});

test('a lesson is mostly about the exact deed', () => {
  const m = newMind();
  for (let i = 0; i < 4; i++) teach(m, 'eat_folk', -1);
  assert.ok(opinion(m, 'eat_folk') < -0.8);
  assert.ok(opinion(m, 'eat_food') > -0.25, 'it should still be willing to eat food');
  assert.ok(opinion(m, 'give_food') > -0.1);
});

test('habits can be unlearned', () => {
  const m = newMind();
  for (let i = 0; i < 6; i++) teach(m, 'dance', 1);
  assert.ok(opinion(m, 'dance') > 0.8);
  for (let i = 0; i < 6; i++) teach(m, 'dance', -1);
  assert.ok(opinion(m, 'dance') < -0.5);
});

test('watching you nudges it, more weakly than praise', () => {
  const a = newMind(),
    b = newMind();
  observe(a, 'give_food');
  teach(b, 'give_food', 1);
  assert.ok(opinion(a, 'give_food') > 0 && opinion(a, 'give_food') < opinion(b, 'give_food'));
});

test('miracles are learned by watching, about three times', () => {
  const m = newMind();
  assert.ok(
    !Object.keys(ACTIONS)
      .filter((id) => ACTIONS[id].skill)
      .some((id) => share(m, id, calm(), 300) > 0),
  );
  assert.equal(watchMiracle(m, 'rain'), false);
  assert.equal(watchMiracle(m, 'rain'), false);
  assert.equal(watchMiracle(m, 'rain'), true);
  assert.ok(share(m, 'cast_rain', calm({ need: { food: 0, wood: 0, field: 1, hurt: 0, trees: 0 } })) > 0.1);
});

test('alignment stays in range and slows near the ends', () => {
  let a = 0;
  const first = shiftAlign(0, -1, 0.085);
  for (let i = 0; i < 200; i++) a = shiftAlign(a, -1, 0.085);
  assert.ok(a >= -1 && a < -0.98);
  assert.ok(Math.abs(shiftAlign(0.9, 1, 0.085) - 0.9) < Math.abs(first));
  assert.ok(shiftAlign(0.9, -1, 0.085) < 0.82, 'falling from grace is quick');
});
