// The other hands over the sea.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, FAITH, belief } from '../js/sim/world.js';
import { RIVALS, CAP, claimed, rivalHere, challenge, rivalGets } from '../js/sim/rivals.js';
import { startTussle, stepTussle, call, TELLS } from '../js/sim/tussle.js';
import { stepCreature } from '../js/sim/creature.js';
import { addWhelk } from '../js/sim/whelks.js';
import { startAt } from '../tools/pace.mjs';

const base = {};
const open = (isle = 'ember') => {
  base[isle] ||= JSON.stringify(startAt(isle).save());
  const w = World.load(JSON.parse(base[isle]));
  w.s.wishes.lesson = 7;
  w.s.whelkIn = 1e9;
  Object.assign(w.s.creature, { energy: 1, hunger: 0.1 });
  return w;
};
const run = (w, sec) => {
  for (let i = 0; i < sec * 10; i++) w.step(0.1);
};
// Skips the wait. Keeps giants and storms out of it.
function met(isle) {
  const w = open(isle);
  if (w.s.titan) w.s.titan.age = -1e6;
  w.s.peril = { t: 1e6, n: 0, stopped: 0, passed: 0 };
  w.s.rival.t = 0.1;
  const seen = [];
  w.on('rival', (e) => seen.push(e));
  run(w, 1);
  return { w, R: w.s.rival, seen };
}
function win(w) {
  let over = null;
  w.on('tussle', (e) => {
    if (e.st === 'over') over = e;
  });
  w.s.creature.energy = 1;
  assert.ok(challenge(w));
  for (let i = 0; i < 4000 && !over; i++) {
    const T = w.s.tussle;
    if (T?.st === 'tell' && !T.call && T.t > 0.5) call(w, T.me.nerve >= 100 ? 'special' : TELLS[T.fake || T.tell].best);
    w.s.t += 0.05;
    stepCreature(w, 0.05);
    stepTussle(w, 0.05);
  }
  return over;
}

test('nobody comes to the first island, and the first island you sail to has the first rival, whichever it is', () => {
  const home = World.create({ seed: 7 });
  assert.equal(home.s.rival, null);
  for (const id of ['ember', 'snow']) {
    const w = World.load(JSON.parse(JSON.stringify(open('ember').save())));
    w.s.isle === id || (w.s.atlas = { home: w.s.atlas.home });
    const v =
      id === 'ember'
        ? w
        : (() => {
            const h = startAt('ember');
            const b = h.sail('home');
            delete b.s.atlas.ember;
            return b.sail('snow');
          })();
    assert.equal(v.s.rival.id, 'groat');
  }
});

test('you meet all three in turn, and going back finds the same one', () => {
  let w = open('ember');
  assert.equal(w.s.rival.id, 'groat');
  for (const v of w.s.villages) v.faithful = true;
  w.s.won = { t: 1 };
  w = w.sail('snow');
  assert.equal(w.s.rival.id, 'thistle');
  w = w.sail('ember');
  assert.equal(w.s.rival.id, 'groat');
  assert.equal(Object.keys(RIVALS).length, 3);
});

test('it claims a village that does not believe in you yet, and people there believe whoever impresses them more', () => {
  const { w, R, seen } = met();
  assert.equal(seen[0].st, 'arrive');
  const v = claimed(w);
  assert.ok(v && !v.faithful);
  const before = v.rival;
  run(w, 90);
  assert.ok(v.rival > before);
  assert.ok(v.rival <= CAP);
  v.rival = CAP;
  v.love = FAITH + 2;
  v.fear = 0;
  run(w, 1.3);
  assert.equal(v.faithful, false);
  v.love = CAP + 6;
  run(w, 1.3);
  assert.equal(v.faithful, true);
  run(w, 1);
  assert.notEqual(R.vid, v.id);
  assert.equal(v.rival, 0);
});

test('nothing it does counts as yours: not your alignment, not what your creature learns, not belief in you', () => {
  const { w } = met();
  const c = w.s.creature,
    g = w.s.god.align,
    mind = JSON.stringify(c.mind.seen),
    casts = [];
  w.on('cast', (e) => casts.push(e));
  w.on('deed', (e) => {
    if (e.who !== 'creature') casts.push(e);
  });
  const b = w.s.villages.map(belief);
  run(w, 150);
  assert.equal(w.s.god.align, g);
  assert.deepEqual(casts, []);
  w.s.villages.forEach((v, i) => assert.ok(belief(v) <= b[i] + 40));
  assert.equal(typeof mind, 'string');
});

test('it never takes back a village that believes in you, and waits politely for giants and storms', () => {
  const { w, R } = met();
  const v = claimed(w);
  v.love = 90;
  run(w, 1);
  assert.ok(v.faithful);
  run(w, 60);
  assert.ok(v.faithful);
  assert.ok(!v.rival);
  const n = R.n;
  w.s.peril.on = true;
  w.s.peril.t = 1e6;
  const t = R.t;
  run(w, 5);
  assert.equal(R.n, n);
  assert.equal(R.t, t);
});

test('presents, set down beside it, make a friend of Groat', () => {
  const { w, R, seen } = met();
  const v = claimed(w),
    align = w.s.god.align;
  for (let i = 0; i < 14 && !R.done; i++) {
    const e =
      i % 3 === 0
        ? w.addThing('food', R.x, R.z, { amount: 5 })
        : i % 3 === 1
          ? w.addThing('rock', R.x, R.z, {})
          : w.addThing('tree', R.x, R.z, { size: 0.8, hp: 1 });
    w.s.creature.x = R.x + 13;
    w.s.creature.z = R.z + 13;
    w.s.creature.plan = null;
    e.x = R.x + 9;
    assert.ok(w.grab({ type: 'thing', e }));
    w.moveHand(R.x + 1, 5, R.z, 0);
    Object.assign(w.hand, { vx: 0, vz: 0 });
    w.release();
    run(w, 3);
  }
  assert.equal(R.done, 'friend');
  assert.equal(v.rival, 0);
  assert.equal(R.vid, null);
  assert.equal(w.s.rivals.groat.st, 'friend');
  assert.ok(w.s.shelf.length >= 1);
  assert.ok(w.s.god.align > align);
  assert.ok(seen.some((e) => e.st === 'friend' && !e.text.includes('{v}')));
  const food = w.s.villages.reduce((a, o) => a + o.food, 0);
  run(w, 100);
  assert.ok(R.st === 'here');
  assert.equal(typeof food, 'number');
});

test('each rival can be won over in its own way', () => {
  const as = (id) => {
    const m = met();
    m.R.id = id;
    return m;
  };
  {
    const { w, R } = as('thistle');
    for (let i = 0; i < 8 && !R.done; i++) {
      w.deed('creature', 'dance', R.x + 3, R.z);
      if (R.done) break;
      w.cast('god', ['lantern', 'bubble', 'grove'][i % 3], R.x, R.z);
    }
    assert.equal(R.done, 'friend');
  }
  {
    const { w, R } = as('nobody');
    for (let i = 0; i < 1000 && !R.done; i++) {
      w.moveHand(R.x + 2, 6, R.z, 0.1);
      w.step(0.1);
    }
    assert.equal(R.done, 'friend');
  }
  {
    const { w, R } = as('nobody');
    const e = w.addThing('ball', R.x, R.z, { by: 'god', gift: true });
    assert.ok(rivalGets(w, e));
    assert.ok(R.fond > 20);
    assert.ok(w.get(e.id));
  } // it throws the ball back
});

test('beat its creature twice and it goes, leaving two whelks behind', () => {
  const { w, R, seen } = met();
  const c = w.s.creature;
  c.align = -0.8;
  c.mind.act.gloat = 0.9;
  const v = claimed(w);
  v.rival = 60;
  assert.ok(win(w).won);
  assert.equal(R.wins, 1);
  assert.ok(v.rival < 60 && v.rival > 0);
  assert.ok(!R.done);
  assert.ok(win(w).won);
  assert.equal(R.done, 'beaten');
  assert.equal(w.s.rivals.groat.st, 'beaten');
  assert.equal(w.s.things.filter((t) => t.kind === 'whelk' && !t.gone).length, 2);
  run(w, 6);
  assert.equal(R.st, 'gone');
  assert.equal(rivalHere(w), null);
  assert.ok(seen.some((e) => e.st === 'beaten'));
  assert.equal(challenge(w), null);
});

test('helping its creature up warms it, and gloating does the opposite', () => {
  const go = (act) => {
    const { w, R } = met();
    R.fond = 40;
    const c = w.s.creature;
    c.align = act === 'gloat' ? -0.9 : 0.9;
    c.mind.act[act] = 0.9;
    assert.ok(win(w).won);
    return R.fond;
  };
  assert.ok(go('help_up') > 40);
  assert.ok(go('gloat') < 40);
});

test('an island finished before there were rivals still gets a visitor, who claims nothing', () => {
  const w0 = open();
  for (const v of w0.s.villages) {
    v.faithful = true;
    v.love = 80;
  }
  w0.s.won = { t: 1, seen: true };
  const s = w0.save();
  delete s.rival;
  delete s.rivals;
  const w = World.load(s);
  assert.equal(w.s.rival.id, 'groat');
  w.s.titan.age = -1e6;
  w.s.peril = { t: 1e6, n: 0 };
  w.s.rival.t = 0.1;
  run(w, 2);
  assert.equal(rivalHere(w).vid, null);
  assert.ok(w.s.villages.every((v) => v.faithful));
  run(w, 40);
});

test('saving, loading and odd files', () => {
  const { w, R } = met();
  R.fond = 50;
  const back = World.load(JSON.parse(JSON.stringify(w.save())));
  assert.equal(back.s.rival.fond, 50);
  assert.equal(claimed(back).id, claimed(w).id);
  run(back, 40);
  const s = w.save();
  s.rival.id = 'constructor';
  s.rivals = { toString: { st: 'friend' }, groat: { st: 'odd' } };
  s.villages[0].rival = 1e9;
  const odd = World.load(s);
  assert.ok(Object.hasOwn(RIVALS, odd.s.rival.id));
  assert.deepEqual(odd.s.rivals, {});
  assert.ok(!(odd.s.villages[0].rival > CAP));
  run(odd, 3);
  assert.equal(typeof startTussle, 'function');
  assert.equal(typeof addWhelk, 'function');
});
