// One test for each mistake found in the January 2 review of the rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../js/sim/world.js';
import { startTale } from '../js/sim/tales.js';
import { startTrial, marks } from '../js/sim/trials.js';
import { KNOTS, KINDS } from '../js/sim/knots.js';
import { TOWN, whyNot, build } from '../js/sim/town.js';
import { appeal, newMind } from '../js/sim/brain.js';
import { dist2 } from '../js/util.js';

const run = (w, secs, each) => {
  for (let t = 0; t < secs; t += 0.05) {
    w.step(0.05);
    each?.(t);
  }
};
const start = (isle = 'home', species = 'brambuck') => {
  let w = World.create({ seed: 7, species });
  while (w.s.egg) {
    w.rubEgg(0.5);
    w.step(0.05);
  }
  w.s.wishes.lesson = 7;
  return isle === 'home' ? w : w.sail(isle);
};
const still = (w) => {
  w.s.creature.plan = null;
  w.s.creature.think = 1e9;
};

test('a starving, exhausted creature can still get some sleep', () => {
  const w = start(),
    c = w.s.creature;
  Object.assign(c, { hunger: 1, energy: 0, x: 0, z: 90 });
  c.napNow = true;
  run(w, 12, () => (c.hunger = 1));
  assert.ok(c.energy > 0.25, `energy only reached ${c.energy}`);
});
test('hunger comes before what it was taught to do, but not before what it was told never to do', () => {
  const ctx = (hunger) => ({
      hunger,
      energy: 1,
      tummy: 0,
      playful: 0,
      anger: 0,
      affection: 0,
      align: 0,
      age: 1,
      need: {},
      recent: {},
    }),
    mind = newMind();
  mind.act.dance = 1;
  assert.ok(appeal(mind, 'dance', ctx(1)).parts.lesson < 0.5 * appeal(mind, 'dance', ctx(0.5)).parts.lesson);
  mind.act.dance = -1;
  assert.equal(appeal(mind, 'dance', ctx(1)).parts.lesson, appeal(mind, 'dance', ctx(0.5)).parts.lesson);
});
test('a village with plenty carries dinner out to a hungry creature', () => {
  const w = start(),
    c = w.s.creature,
    v = w.s.villages[0];
  Object.assign(v, { faithful: true, love: 80, food: 200 });
  Object.assign(c, { x: v.x + 26, z: v.z, hunger: 0.9 });
  w.s.things = w.s.things.filter((t) => t.kind !== 'food');
  w.reindex();
  let came = false;
  w.on('basket', () => (came = true));
  run(w, 50, () => {
    if (!came) still(w);
  });
  assert.ok(came);
  assert.ok(v.food < 200);
});
test('rocks and woollops never run out for good', () => {
  const w = start('snow');
  w.s.things = w.s.things.filter((t) => t.kind !== 'rock' && t.kind !== 'woollop');
  w.reindex();
  run(w, 20, () => still(w));
  for (const [kind, n] of [
    ['rock', 3],
    ['woollop', 2],
  ]) {
    const got = w.s.things.filter((t) => t.kind === kind);
    assert.ok(got.length >= n, `${got.length} ${kind}`);
    for (const t of got) assert.ok(w.h(t.x, t.z) > 0, `${kind} on dry land`);
  }
});
test('the hopping woollops’ story only ends wickedly when it is their woollops that get eaten', () => {
  const w = start('ember');
  const d = (w.s.wishes.open.hotstones = startTale(w, 'hotstones'));
  w.s.creature.did = { eat_woollop: 5 };
  w.s.wishes.victim = { id: 999999, t: 1 };
  still(w);
  w.step(0.05);
  assert.ok(w.s.wishes.open.hotstones);
  for (const id of d.st.find((o) => o?.ids).ids.slice(0, 2)) {
    w.s.wishes.victim = { id, t: 2 };
    w.step(0.05);
  }
  assert.ok(!w.s.wishes.open.hotstones);
});
test('carrying the same trader twice isn’t carrying both', () => {
  const w = start('sand');
  const d = (w.s.wishes.open.caravan = startTale(w, 'caravan')),
    st = d.st.find((o) => o?.ids),
    e = w.get(st.ids[0]);
  for (let i = 0; i < 3; i++) {
    Object.assign(e, { x: st.to.x, z: st.to.z, mode: 'walk', home: null });
    w.step(0.05);
  }
  assert.equal(st.home, 1);
});
test('a bang doesn’t count as helping the mumblefish', () => {
  const w = start('tide'),
    b = w.addThing('boulder', 10, 10, { size: 2.2, look: 'mumblefish' });
  w.crack(b, 'god');
  assert.ok(w.get(b.id) && !b.gone);
});
test('a story’s thing held over the sea is on the beach when the game is opened again', () => {
  const w = start('tide'),
    e = w.addThing('item', 105, 105, { look: 'ferry', item: true });
  e.mode = 'held';
  w.hand.hold = e.id;
  const again = World.load(w.save()),
    o = again.s.things.find((t) => t.look === 'ferry');
  assert.ok(again.h(o.x, o.z) > 0);
});
test('a timed challenge starts with the creature beside it', () => {
  const w = start('snow'),
    at = w.s.spots.trials.find((t) => t.id === 'dash'),
    c = w.s.creature;
  Object.assign(c, { x: at.x > 0 ? at.x - 95 : at.x + 95, z: at.z > 0 ? at.z - 60 : at.z + 60 });
  startTrial(w, 'dash');
  assert.ok(dist2(c.x, c.z, at.x, at.z) < 41);
});
test('every village has room for everything it can build', () => {
  for (const isle of ['home', 'ember', 'snow', 'tide', 'sand', 'gloam', 'crown']) {
    const w = start(isle);
    for (const v of w.s.villages) {
      for (const kind in TOWN) {
        Object.assign(v, { faithful: true, wood: 999, pop: 99 });
        assert.equal(whyNot(w, v, kind), null, `${v.name}: ${kind}`);
        build(w, v.id, kind);
        for (const b of w.s.buildings) b.progress = 1;
      }
    }
  }
});
test('stones and prizes added to the game reach islands that were visited before', () => {
  const w = start(),
    gone = w.s.glyphs.pop().m;
  delete w.s.god.skills[gone];
  const there = (o) => o.s.glyphs.some((g) => g.m === gone);
  assert.ok(!there(w));
  assert.ok(there(World.load(w.save())) || there(World.load(w.save()).sail('ember').sail('home')));
});
test('a race asks more of a faster creature, and never more than it could do before it grew', () => {
  const w = start('snow'),
    c = w.s.creature;
  c.size = 1.2;
  const small = marks(w, 'dash');
  c.size = 7;
  const big = marks(w, 'dash');
  assert.ok(big[2] < small[2] * 0.75, `${small} then ${big}`);
  assert.deepEqual(marks(w, 'snowballs'), [5, 10, 16]);
});
test('the pipe puzzle can say which stones are still dry, and none are once it is done', () => {
  for (const k of Object.values(KNOTS)) {
    if (k.def.f !== 'runnel') continue;
    const K = KINDS.runnel,
      s = K.start(k.def);
    assert.equal(K.done(k.def, s), false);
    for (let i = 0; i < 400 && !K.done(k.def, s); i++) {
      const [m] = K.solve(k.def, s);
      if (m === undefined) break;
      K.play(k.def, s, ...[m].flat());
    }
    assert.ok(K.done(k.def, s));
    assert.deepEqual(K.dry(k.def, s), []);
  }
});
