// What you ought to see and hear when something happens. The picture itself needs eyes, but whether anybody is told about it doesn't.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../js/sim/world.js';
import { startTussle, stepTussle, call } from '../js/sim/tussle.js';
import { stepCreature } from '../js/sim/creature.js';
import { Jolt } from '../js/jolt.js';

const base = (() => {
  const w = World.create({ seed: 7 });
  while (w.s.egg) w.rubEgg(0.5);
  w.s.wishes.lesson = 7;
  Object.assign(w.s.creature, { energy: 1, hunger: 0.1, size: 2 });
  return JSON.stringify(w.save());
})();
const grown = () => World.load(JSON.parse(base));
// Writes down everything of one sort that the world tells the game about.
const heard = (w, what) => {
  const out = [];
  w.on(what, (e) => out.push(e));
  return out;
};

test('a blow in a tussle lands between the two of them, a moment after it starts', () => {
  const w = grown(),
    c = w.s.creature,
    seen = heard(w, 'fx');
  startTussle(
    w,
    { name: 'Somebody', species: 'puddlefin', size: 2, align: 0, skill: 1, x: c.x + 9, z: c.z, ry: 0 },
    'test',
  );
  const T = w.s.tussle,
    tick = () => {
      w.s.t += 0.02;
      stepCreature(w, 0.02);
      stepTussle(w, 0.02);
    };
  for (let i = 0; i < 2000 && !(T.st === 'tell' && T.t > 0.5); i++) tick();
  call(w, 'shove');
  for (let i = 0; i < 400 && !seen.some((e) => e.kind === 'clash'); i++) {
    tick();
    if (T.st === 'tell' && T.t > 0.5 && !T.call) call(w, 'shove');
  }
  const hit = seen.find((e) => e.kind === 'clash');
  assert.ok(hit, 'nothing to see when they meet');
  assert.ok(T.t > 0.1, 'it landed before the arms got there');
  assert.ok(hit.y > w.h(hit.x, hit.z) + 1 && hit.k >= 0 && hit.k <= 1);
  const gap = Math.hypot(c.x - T.foe.x, c.z - T.foe.z);
  assert.ok(Math.hypot(hit.x - c.x, hit.z - c.z) < gap && Math.hypot(hit.x - T.foe.x, hit.z - T.foe.z) < gap);
});
test('the camera feels a bang, less from far away, never too much, and not at all when asked to keep still', () => {
  const eye = { x: 0, y: 0, z: 0 },
    most = (j, at, n = 1) => {
      for (let i = 0; i < n; i++) j.fx({ kind: 'explode', ...at }, eye);
      let m = 0;
      for (let i = 0; i < 60; i++) {
        j.update(1 / 60);
        m = Math.max(m, ...j.a.map(Math.abs));
      }
      assert.ok(Math.max(...j.a.map(Math.abs)) < Math.max(m * 0.02, 1e-9), 'it goes on shaking');
      return m;
    };
  const near = most(new Jolt({ calm: false }), { x: 20, y: 0, z: 0 }),
    far = most(new Jolt({ calm: false }), { x: 120, y: 0, z: 0 }),
    lots = most(new Jolt({ calm: false }), { x: 5, y: 0, z: 0 }, 12);
  assert.ok(near > 0.004 && far < near / 2, `${near} ${far}`);
  assert.ok(lots < 0.02, `a dozen at once turn it by ${lots}`);
  assert.equal(most(new Jolt({ calm: true }), { x: 5, y: 0, z: 0 }), 0);
});
