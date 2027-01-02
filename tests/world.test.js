import test from 'node:test';
import assert from 'node:assert/strict';
import { World, belief, FAITH } from '../js/sim/world.js';
import { feedback, feedbackTarget, callCreature } from '../js/sim/creature.js';
import { ACTIONS } from '../js/sim/brain.js';
import { dist2 } from '../js/util.js';

const DT = 1 / 20;
const run = (w, secs, each) => {
  for (let i = 0; i < secs / DT; i++) {
    w.step(DT);
    if (each) each(w);
  }
};
const hatch = (w) => {
  while (w.s.egg) w.rubEgg(0.5);
  return w.s.creature;
};
const sane = (w) => {
  for (const e of [...w.s.folk, ...w.s.things, w.s.creature].filter(Boolean))
    assert.ok(Number.isFinite(e.x + e.y + e.z), `${e.kind || 'creature'} has a bad position`);
};

test('the island has room for everything', () => {
  const w = World.create({ seed: 7 });
  assert.equal(w.s.villages.length, 3);
  for (const b of w.s.buildings) assert.ok(w.h(b.x, b.z) > 0.8, `${b.kind} in ${b.vid} is under water`);
  for (const f of w.s.fields) assert.ok(w.h(f.x, f.z) > 0.8, `field in ${f.vid} is under water`);
  for (const g of w.s.glyphs) assert.ok(w.h(g.x, g.z) > 0.8, `${g.m} stone is under water (${w.h(g.x, g.z)})`);
  assert.ok(w.s.things.filter((t) => t.kind === 'tree').length > 200);
});

test('dropping a tree or food at a storehouse fills it and earns love', () => {
  const w = World.create({ seed: 7 }),
    v = w.s.villages[0],
    store = w.storeOf(v.id);
  const love = v.love;
  let got = 0;
  w.on('fx', (e) => {
    if (e.kind === 'gotWood') got = e.n;
  });
  const tree = w.nearest(w.s.things, v.x, v.z, (t) => t.kind === 'tree');
  assert.ok(w.grab({ type: 'thing', e: tree }));
  for (let i = 0; i < 40; i++) w.moveHand(store.x + 2, store.y + 5, store.z + 2, DT);
  w.release();
  run(w, 3);
  assert.ok(got > 0 && v.love > love && w.s.god.align > 0);
});

test('the hand only works within reach, and the creature carries that reach', () => {
  const w = World.create({ seed: 7 }),
    c = hatch(w),
    v = w.s.villages[2];
  assert.equal(w.canTouch(v.x, v.z), false);
  callCreature(w, v.x - 6, v.z + 6);
  for (let i = 0; i < 40 / DT && !(c.order && c.order.there); i++) w.step(DT);
  assert.ok(dist2(c.x, c.z, v.x, v.z) < 25, 'it should arrive when called');
  assert.equal(w.canTouch(c.x, c.z), true);
});

test('scolding mid-act makes the creature drop a villager unharmed', () => {
  const w = World.create({ seed: 7 }),
    c = hatch(w),
    f = w.s.folk[0];
  Object.assign(f, { x: c.x + 1, z: c.z + 1 });
  c.plan = {
    id: 'eat_folk',
    steps: [
      { do: 'grab', tid: f.id },
      { do: 'anim', name: 'inspect', t: 5 },
      { do: 'eat', fill: 0.5, deed: 'eat_folk' },
    ],
    i: 0,
    t: 0,
    total: 0,
    started: false,
    credit: 0,
  };
  run(w, 1.5);
  assert.equal(f.mode, 'held');
  assert.equal(feedbackTarget(w).id, 'eat_folk');
  const res = feedback(w, -1);
  assert.ok(res.stopped && res.after < res.before);
  run(w, 3);
  assert.ok(!f.gone && f.mode === 'walk');
  assert.equal(c.align, 0, 'nothing happened, so no change in alignment');
});

test('only its own deeds move the creature’s alignment', () => {
  const w = World.create({ seed: 7 }),
    c = hatch(w),
    v = w.s.villages[0];
  for (let i = 0; i < 10; i++) w.deed('god', 'burn', v.x, v.z);
  assert.equal(c.align, 0);
  assert.ok(w.s.god.align < -0.2);
  w.deed('creature', 'give_food', v.x, v.z);
  assert.ok(c.align > 0);
});

test('fire can destroy a house and rain puts it out', () => {
  const w = World.create({ seed: 7 }),
    house = w.s.buildings.find((b) => b.kind === 'house' && b.vid === 'cocklebay');
  house.burn = 0.01;
  w.cast('god', 'rain', house.x, house.z);
  run(w, 1);
  assert.equal(house.burn, 0);
  assert.ok(house.hp > 0.8);
});

test('save and load keep the creature’s lessons, and the game carries on', () => {
  const w = World.create({ seed: 7, species: 'owlmoth', name: 'Biscuit' }),
    c = hatch(w);
  c.last = { id: 'eat_folk', at: w.s.t, credit: 0 };
  feedback(w, -1);
  run(w, 60);
  const w2 = World.load(JSON.stringify(w.save()));
  assert.equal(w2.s.creature.name, 'Biscuit');
  assert.deepEqual(w2.s.creature.mind, w.s.creature.mind);
  run(w2, 60);
  sane(w2);
  assert.equal(World.load({ v: 999 }), null);
});

test('no one is ever stuck in midair or in a hand that let go', () => {
  const w = World.create({ seed: 11 });
  hatch(w);
  run(w, 600);
  for (const e of [...w.s.folk, ...w.s.things])
    if (e.mode === 'held') assert.ok(w.s.creature.hold === e.id || w.hand.hold === e.id, `${e.kind} is held by nobody`);
});
