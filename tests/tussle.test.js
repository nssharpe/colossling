// Two creatures nose to nose, and you calling the moves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../js/sim/world.js';
import {
  startTussle,
  stopTussle,
  stepTussle,
  call,
  whyNoTussle,
  strawFoe,
  TELLS,
  BIG,
  bigMove,
} from '../js/sim/tussle.js';
import { SPECIES, ACTIONS } from '../js/sim/brain.js';
import { DEEDS } from '../js/sim/miracles.js';
import { feedback, feedbackTarget, stepCreature } from '../js/sim/creature.js';

// One island, opened afresh from the same save each time: building a new one for every fight takes far longer than the fight.
const base = (() => {
  const w = World.create({ seed: 7 });
  while (w.s.egg) w.rubEgg(0.5);
  w.s.wishes.lesson = 7;
  Object.assign(w.s.creature, { energy: 1, hunger: 0.1, size: 2 });
  return JSON.stringify(w.save());
})();
function grown(seed = 7) {
  const w = World.load(JSON.parse(base));
  w.s.luck = seed * 7919 + 101;
  return w;
}
const rival = (w, skill = 1) => ({
  name: 'Somebody',
  species: 'puddlefin',
  size: 2,
  align: 0,
  skill,
  x: w.s.creature.x + 9,
  z: w.s.creature.z,
});
// Only the two of them matter here, so the island around them stands still. That keeps these tests quick.
const tick = (w, dt = 0.05) => {
  w.s.t += dt;
  stepCreature(w, dt);
  stepTussle(w, dt);
};
// Plays it out. `pick` says what to call, or nothing to leave it alone. `late` is how long you take to react.
function fight(w, foe, pick, late = 0.5) {
  let out = null,
    n = 0;
  w.on('tussle', (e) => {
    if (e.st === 'over') out = e;
  });
  assert.ok(startTussle(w, foe, 'test'));
  for (let i = 0; i < 20 * 240 && !out; i++) {
    const T = w.s.tussle;
    if (T?.st === 'tell' && !T.call && T.t > late && pick) {
      const id = pick(T);
      if (id) call(w, id);
    }
    tick(w);
    if (T) n = T.n;
  }
  return { ...out, n };
}
const watchful = (T) => (T.me.nerve >= 100 ? 'special' : TELLS[T.fake || T.tell].best);

test('watching and answering wins, against anybody', () => {
  for (const skill of [0, 1, 2, 3]) {
    let won = 0;
    for (let s = 0; s < 12; s++) {
      const w = grown(10 + s),
        r = fight(w, rival(w, skill), watchful);
      if (r.won) won++;
      assert.ok(r.n >= 3 && r.n < 30, `${r.n} rounds`);
    }
    assert.ok(won >= 10, `skill ${skill}: ${won} of 12`);
  }
});

test('mashing one button does not', () => {
  for (const id of ['shove', 'brace', 'dodge']) {
    let won = 0;
    for (let s = 0; s < 12; s++) {
      const w = grown(10 + s);
      if (fight(w, rival(w, 2), () => id, 0.2).won) won++;
    }
    assert.ok(won <= 6, `${id}: ${won} of 12`);
  }
});

test('left alone it manages by itself, and wins some', () => {
  let won = 0;
  for (let s = 0; s < 24; s++) {
    const w = grown(10 + s);
    if (fight(w, rival(w, 1)).won) won++;
  }
  assert.ok(won >= 3 && won <= 20, `${won} of 24`);
});

test('losing costs nothing but breath, and there can be a rematch', () => {
  const w = grown(),
    c = w.s.creature,
    before = { size: c.size, align: c.align };
  let r = null;
  for (let s = 0; s < 6 && r?.won !== false; s++) r = fight(w, rival(w, 3), () => 'shove', 0.1);
  assert.equal(r.won, false);
  assert.ok(c.size >= before.size);
  assert.ok(Math.abs(c.align - before.align) < 0.2);
  assert.equal(w.s.tussle, null);
  c.energy = 1;
  assert.equal(whyNoTussle(w), null);
});

test('what it does after winning is its own deed: it shows how it was raised, and can be praised or scolded', () => {
  const after = (align, taught) => {
    const w = grown(12),
      c = w.s.creature;
    c.align = align;
    if (taught) c.mind.act[taught] = 0.9;
    const did = [],
      at = [];
    w.on('did', (e) => {
      did.push(e.id);
      at.push(c.align);
      feedback(w, 1);
    });
    const r = fight(w, rival(w, 0), watchful);
    assert.ok(r.won);
    return { did, w, c };
  };
  const kind = after(0.6),
    cruel = after(-0.6);
  assert.ok(kind.did.includes('help_up'));
  assert.ok(kind.c.align > 0.6);
  assert.ok(cruel.did.includes('gloat'));
  assert.ok(cruel.c.align < -0.6);
  assert.ok(after(-0.2, 'help_up').did.includes('help_up'));
  assert.ok((kind.c.mind.act.help_up || 0) > 0.2); // the praise landed
  for (const id of ['help_up', 'gloat']) {
    assert.ok(ACTIONS[id]);
    assert.ok(DEEDS[id]);
  }
  assert.equal(typeof feedbackTarget, 'function');
});

test('it never helps up or gloats at any other time', () => {
  const w = grown();
  w.s.creature.mind.act.gloat = 1;
  w.s.creature.mind.act.help_up = 1;
  const did = [];
  w.on('did', (e) => did.push(e.id));
  for (let i = 0; i < 20 * 200; i++) w.step(0.05);
  assert.ok(!did.includes('gloat') && !did.includes('help_up'));
});

test('a big move needs full nerve, and every creature has a kind one and a wicked one', () => {
  const w = grown();
  startTussle(w, rival(w), 'test');
  while (w.s.tussle.st !== 'tell') w.step(0.05);
  assert.equal(call(w, 'special'), false);
  w.s.tussle.me.nerve = 100;
  const had = w.s.tussle.it.puff;
  assert.ok(call(w, 'special'));
  assert.ok(w.s.tussle.it.puff < had - 35);
  assert.equal(w.s.tussle.me.nerve, 0);
  assert.equal(call(w, 'shove'), false);
  for (const id of Object.keys(SPECIES)) {
    assert.equal(BIG[id].length, 2);
    assert.notEqual(bigMove({ species: id, align: 1 }), bigMove({ species: id, align: -1 }));
  }
});

test('the good ones play tricks, but there is always time to see it', () => {
  let tricks = 0;
  for (let s = 0; s < 20; s++) {
    const w = grown(40 + s);
    let since = 9;
    w.on('tussle', (e) => {
      if (e.trick) {
        tricks++;
        assert.ok(w.s.tussle.look >= 1.3);
      }
      since = e.st === 'tell' ? 0 : since;
    });
    fight(w, rival(w, 3), (T) => (T.fake ? null : watchful(T)));
  }
  assert.ok(tricks > 3);
});

test('straw does not count, stopping is allowed, and nothing half-finished is saved', () => {
  const w = grown(),
    foe = strawFoe(w),
    did = [];
  w.on('did', (e) => did.push(e.id));
  const r = fight(w, foe, watchful);
  assert.ok(r.won);
  assert.deepEqual(
    did.filter((d) => ['help_up', 'gloat'].includes(d)),
    [],
  );
  assert.equal(w.s.bouts.won, 0);
  w.s.creature.energy = 1;
  startTussle(w, rival(w), 'test');
  for (let i = 0; i < 60; i++) w.step(0.05);
  const s = w.save();
  assert.equal(s.tussle, null);
  const back = World.load(s);
  for (let i = 0; i < 60; i++) back.step(0.05);
  assert.equal(back.s.tussle ?? null, null);
  stopTussle(w);
  assert.equal(w.s.tussle, null);
  w.step(0.05);
  w.s.creature.energy = 1;
  startTussle(w, rival(w), 'test');
  assert.equal(w.sail('ember').s.tussle, null);
});

test('it starts somewhere dry and clear, wherever they are', () => {
  for (const [x, z] of [
    [0, 0],
    [6, 38],
    [-64, -4],
    [62, -36],
    [90, 20],
    [-20, 70],
  ]) {
    const w = grown();
    Object.assign(w.s.creature, { x, z });
    const T = startTussle(w, rival(w), 'test');
    assert.ok(w.h(T.x, T.z) > 0.9);
    assert.ok(!w.nearest(w.s.buildings, T.x, T.z, undefined, 9));
    for (let i = 0; i < 20 * 20; i++) w.step(0.05);
    assert.ok(w.s.tussle ? w.s.tussle.st !== 'meet' : true);
    assert.ok(w.h(w.s.creature.x, w.s.creature.z) > -0.3);
  }
});
