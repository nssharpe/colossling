// The egg on the move, and what the grown ones get up to on their own islands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../js/sim/world.js';
import { callCreature } from '../js/sim/creature.js';
import { dist2 } from '../js/util.js';
import { STICKS, kid, kidBody, nest, pockets, rubNest } from '../js/sim/little.js';
import { startAt } from '../tools/pace.mjs';
import { busyPlayer } from '../tools/egg.mjs';

const copy = (o) => JSON.parse(JSON.stringify(o)),
  kept = {};
function open(isle = 'sand', { seed = 7, species = 'brambuck' } = {}) {
  const key = isle + seed + species;
  kept[key] ||= JSON.stringify(startAt(isle, species, seed).save());
  const w = World.load(JSON.parse(kept[key]));
  w.s.wishes.lesson = 7;
  w.s.whelkIn = 1e9;
  Object.assign(w.s.creature, { energy: 1, hunger: 0.1 });
  return hush(w);
}
// No giants, no storms, no visitors.
function hush(w) {
  if (w.s.titan) w.s.titan.age = -1e6;
  w.s.peril = { t: 1e6, n: 0, stopped: 0, passed: 0 };
  if (w.s.rival) w.s.rival.t = 1e6;
  return w;
}
const run = (w, sec, until) => {
  for (let i = 0; i < sec * 10; i++) {
    w.step(0.1);
    if (until?.()) return (i + 1) / 10;
  }
  return until ? Infinity : sec;
};
// Somewhere a long way from the Spire, with the two of you busy at it.
function away(w, little) {
  const s = w.s,
    S = w.isle.spire,
    v = [...s.villages].sort((a, b) => dist2(b.x, b.z, S.x, S.z) - dist2(a.x, a.z, S.x, S.z))[0];
  Object.assign(s.creature, { x: v.x + 7, z: v.z + 7, plan: null, order: null });
  s.little = { st: 'sticks', t: 1, n: 0, kin: [], ...little };
  w.step(0.1);
  const busy = () => w.emit('cast', { who: 'god', m: 'none', x: v.x + 4, z: v.z + 4 });
  busy();
  return { v, busy };
}
// A creature with nothing on its mind, standing wherever it is.
const still = (w) => {
  w.s.creature.plan = {
    id: 'watch',
    steps: [{ do: 'anim', name: 'idle', t: 1e6 }],
    i: 0,
    t: 0,
    total: -1e6,
    started: true,
    credit: 0,
  };
};
const tree = (w, x, z) => {
  const e = w.addThing('tree', x, z, { size: 1 });
  Object.assign(e, { by: 'god', mode: 'rest' });
  return e;
};

// ---- "The egg comes slowly if you're busy on an unfinished island" --------------------------------
test('however busy you are, a long way from the Spire, there’s an egg in about ten minutes', () => {
  for (const [isle, seed, every] of [
    ['tide', 7, 45],
    ['sand', 11, 20],
    ['gloam', 7, 45],
    ['crown', 7, 20],
  ]) {
    const { at, left, orders } = busyPlayer(startAt(isle, 'brambuck', seed), { every, mins: 25 }),
      what = `${isle} ${seed}, an order every ${every} s`;
    assert.ok(at.stick1 < 2, `${what}: first stick at ${at.stick1} min`);
    assert.ok(at.egg > 5 && at.egg < 14, `${what}: egg at ${at.egg} min`);
    assert.ok(at.hatch - at.egg < 6, `${what}: hatched ${at.hatch - at.egg} min after the egg`);
    assert.equal(left, 0, `${what}: dropped ${left} of ${orders} orders for a stick`);
  }
});
test('nothing it does about an egg takes it away from where you’re both working', () => {
  const w = open('sand'),
    { v, busy } = away(w),
    c = w.s.creature;
  let far = 0;
  const took = run(w, 1500, () => {
    if (w.s.t % 9 < 0.1) busy();
    // It has just been told to come here, over and over.
    if (w.s.t % 40 < 0.1) callCreature(w, v.x + 6, v.z + 6);
    if (c.plan?.kid) far = Math.max(far, dist2(c.x, c.z, v.x + 4, v.z + 4));
    return kid(w);
  });
  assert.ok(took < 1100, `${took} s`);
  assert.ok(far < 15 + c.size * 2.5, `${far.toFixed(1)} away, and your reach goes ${15 + c.size * 2.5}`);
});
test('an order always wins, and a stick it has picked up is never lost', () => {
  const w = open('sand');
  away(w);
  const c = w.s.creature;
  run(w, 60, () => w.s.little.coat === 1);
  assert.equal(c.plan?.kid, 'gather');
  callCreature(w, c.x + 9, c.z);
  assert.ok(c.order && !c.plan);
  for (let i = 0; i < 100 && c.order; i++) {
    w.step(0.1);
    assert.ok(!c.plan?.kid, 'it’s on its way to you');
  }
  assert.equal(pockets(w.s).sticks, 1);
});
test('it builds where you are, and carries the egg off when you go', () => {
  const w = open('sand'),
    { v, busy } = away(w, { coat: STICKS }),
    L = w.s.little,
    c = w.s.creature;
  assert.ok(
    run(w, 200, () => {
      if (w.s.t % 9 < 0.1) busy();
      return L.st === 'egg';
    }) < 200,
  );
  assert.ok(dist2(L.x, L.z, v.x, v.z) < 24, 'a nest by the village');
  assert.ok(nest(w));
  const S = w.isle.spire;
  callCreature(w, S.x + 6, S.z + 6);
  w.step(0.1);
  assert.ok(pockets(w.s).egg, 'it takes the egg with it');
  const warm = L.warm;
  run(w, 15);
  assert.ok(L.warm > warm, 'and it goes on warming');
  // A stroke is for your creature now, not for an empty nest.
  const { hit } = w.pick(c.x, c.y + 60, c.z, 0, -1, 0);
  assert.equal(hit?.type, 'creature');
  rubNest(w, 1);
  assert.ok(L.warm > warm + 0.3, 'and that warms both of them');
});
test('a tree you bring is as good as three sticks, and nobody counts it', () => {
  const w = open('sand');
  const { v } = away(w, { coat: 0 });
  Object.assign(w.s.little, { n: 2, isle: 'sand', x: v.x + 20, z: v.z + 20, t: 1e5 });
  still(w);
  const s = w.s,
    look = () => copy([s.stats, s.god.align, s.wishes.tally, s.wishes.deeds, s.villages.map((o) => [o.wood, o.love])]),
    before = look();
  const e = tree(w, v.x + 20, v.z + 20);
  w.land(e, false, 1);
  assert.equal(s.little.n, 5);
  assert.ok(!w.get(e.id));
  // Or hand it over.
  const c = s.creature;
  Object.assign(s.little, { n: 2 });
  const f = tree(w, c.x + 1, c.z);
  f.mode = 'held';
  w.hand.hold = f.id;
  w.hand.vx = w.hand.vz = 0;
  w.release();
  assert.ok(!w.get(f.id));
  assert.equal(pockets(s).sticks, 3);
  assert.deepEqual(look(), before);
});
test('no egg is laid, and nobody is born, while there’s a giant up or a storm about', () => {
  for (const how of ['giant', 'storm', 'tussle']) {
    const w = open('sand'),
      { busy } = away(w, { coat: STICKS });
    w.on('little', (e) => assert.ok(!(w.trouble && ['stick', 'egg', 'hatch'].includes(e.st)), `${e.st} in a ${how}`));
    const on = () => {
      w.trouble = true;
      if (how === 'giant') w.s.titan.st = 'walk';
      if (how === 'storm') w.s.peril = { ...w.s.peril, on: { k: 'rain', t: 1e6 }, warned: true };
      if (how === 'tussle') w.s.tussle = { st: 'fight' };
    };
    const off = () => {
      w.trouble = false;
      w.s.titan.st = 'sleep';
      w.s.tussle = null;
      hush(w);
    };
    run(w, 300, () => {
      if (w.s.t % 9 < 0.1) busy();
      return w.s.little.st === 'egg' && w.s.little.tuck;
    });
    assert.ok(pockets(w.s).egg, how);
    on();
    for (let i = 0; i < 40; i++) rubNest(w, 0.5);
    assert.equal(w.s.little.st, 'egg', how);
    off();
    assert.ok(run(w, 90, () => kid(w)) < 90, `${how}: and as soon as it’s quiet`);
    assert.ok(dist2(kidBody(w).x, kidBody(w).z, w.s.creature.x, w.s.creature.z) < 14);
  }
});
test('what’s in its coat is still there after a save, and on the next island', () => {
  for (const little of [
    { coat: 4, n: 0 },
    { st: 'egg', n: 6, tuck: true, warm: 0.4, species: 'owlmoth', name: 'Scrap', isle: 'sand', x: 0, z: 0, sat: true },
  ]) {
    let w = open('sand');
    away(w, little);
    const was = pockets(w.s);
    w = hush(World.load(copy(w.save())));
    assert.deepEqual(pockets(w.s), was);
    w = hush(w.sail('tide'));
    run(w, 3);
    assert.deepEqual(pockets(w.s), was);
    if (was.egg) {
      assert.equal(nest(w), null, 'the nest stayed behind');
      assert.ok(run(w, 300, () => kid(w)) < 300);
    }
  }
  const w = open('sand');
  w.s.little = { st: 'sticks', n: 1e9, coat: '<b>', tuck: 'yes', kin: 7 };
  const L = World.load(copy(w.save())).s.little;
  assert.ok(L.n <= STICKS && !L.coat && !L.tuck);
});
