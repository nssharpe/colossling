// One-use miracles corked up in seashells.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, MIRACLES } from '../js/sim/world.js';
import { endTrial, TRIALS } from '../js/sim/trials.js';
import { sootheTitan } from '../js/sim/titans.js';
import { corked, SHELF, addWhelk, fromShelf, usingWhelk, giveWhelk, looseWhelks, shelve } from '../js/sim/whelks.js';

const run = (w, sec) => {
  for (let i = 0; i < sec * 20; i++) w.step(0.05);
};
function grown() {
  const w = World.create({ seed: 7 });
  while (w.s.egg) w.rubEgg(0.5);
  w.s.wishes.lesson = 7;
  Object.assign(w.s.creature, { energy: 1, hunger: 0.1 });
  w.s.whelkIn = 1e9;
  return w;
}
// Picks it up, carries it to x, z and lets go there at the given speed.
function carry(w, e, x, z, { vx = 0, vz = 0, offer = true } = {}) {
  assert.ok(w.grab({ type: 'thing', e }));
  w.moveHand(x, w.h(x, z) + 3, z, 0);
  Object.assign(w.hand, { vx, vz });
  w.release(offer);
}
const heard = (w) => {
  const out = [];
  w.on('cast', (c) => out.push(c));
  return out;
};

test('whelks wash ashore after the lessons, two at most, always somewhere dry', () => {
  const w = World.create({ seed: 7 });
  while (w.s.egg) w.rubEgg(0.5);
  w.s.whelkIn = 1;
  run(w, 5);
  assert.equal(looseWhelks(w).length, 0);
  w.s.wishes.lesson = 7;
  for (let i = 0; i < 5; i++) {
    w.s.whelkIn = 0.1;
    run(w, 1);
  }
  const list = looseWhelks(w);
  assert.equal(list.length, 2);
  for (const e of list) {
    assert.ok(w.h(e.x, e.z) > 0.4);
    assert.ok(corked().includes(e.m));
  }
});

test('setting one down pops it: free, out of reach, and never learned', () => {
  const w = grown(),
    e = addWhelk(w, 'ward', 100, 0),
    casts = heard(w);
  let x = 0;
  while (w.canTouch(x, 0)) x++;
  x += 4;
  assert.ok(!w.s.god.skills.ward);
  w.s.god.wonder = 0;
  carry(w, e, x, 0);
  run(w, 1);
  assert.deepEqual(
    casts.map((c) => c.m),
    ['ward'],
  );
  assert.equal(looseWhelks(w).length, 0);
  assert.ok(w.s.charms.some((c) => c.m === 'ward'));
  assert.ok(!w.s.god.skills.ward);
});

test('a thrown one goes off where it lands, on land or at sea', () => {
  for (const [x, z] of [
    [20, 10],
    [112, 0],
  ]) {
    const w = grown(),
      e = addWhelk(w, 'rain', 4, 10),
      casts = heard(w);
    carry(w, e, x, z, { vx: 30 });
    run(w, 4);
    assert.equal(casts.length, 1);
    assert.equal(looseWhelks(w).length, 0);
    assert.ok(casts[0].x > x);
  }
});

test('a fireball in a shell explodes where the shell lands, not where the hand is', () => {
  const w = grown(),
    e = addWhelk(w, 'fireball', 0, 14);
  let at = null;
  w.on('fx', (f) => {
    if (f.kind === 'explode') at = f;
  });
  carry(w, e, 30, 30);
  Object.assign(w.hand, { x: -60, z: -60 });
  run(w, 2);
  assert.ok(at);
  assert.ok(Math.hypot(at.x - 30, at.z - 30) < 2);
});

test('the cork stays in when you only click it, or when letting go was not your idea', () => {
  const w = grown(),
    e = addWhelk(w, 'skyfall', 6, 20),
    casts = heard(w);
  assert.ok(w.grab({ type: 'thing', e }));
  w.moveHand(e.x + 0.5, 4, e.z, 0);
  Object.assign(w.hand, { vx: 0, vz: 0 });
  w.release();
  run(w, 2);
  assert.equal(e.mode, 'rest');
  carry(w, e, 20, 20, { offer: false });
  run(w, 2);
  assert.equal(e.mode, 'rest'); // Esc, a panel, or the window losing focus
  carry(w, e, 118, 0, { offer: false });
  run(w, 2);
  assert.equal(e.mode, 'rest');
  assert.ok(w.h(e.x, e.z) > 0.3); // even over the sea
  w.cast('god', 'quake', e.x, e.z);
  casts.length = 0;
  run(w, 4);
  assert.equal(casts.length, 0);
  assert.ok(w.get(e.id));
});

test('set down by the Spire it goes on the shelf, up to six', () => {
  const w = grown(),
    S = w.isle.spire,
    casts = heard(w);
  for (let i = 0; i < SHELF; i++) {
    carry(w, addWhelk(w, 'mend', 20, 20), S.x + 4, S.z);
    run(w, 1);
  }
  assert.equal(w.s.shelf.length, SHELF);
  const last = addWhelk(w, 'mend', 20, 20);
  carry(w, last, S.x + 4, S.z);
  run(w, 2);
  assert.equal(w.s.shelf.length, SHELF);
  assert.equal(last.mode, 'rest');
  assert.equal(casts.length, 0);
});

test('one from the shelf is only used up once it has been cast', () => {
  const w = grown();
  w.s.shelf = ['mend', 'dawn', 'rain'];
  w.s.god.wonder = 7;
  assert.ok(fromShelf(w, 1));
  assert.ok(usingWhelk(w));
  w.hand.charge = null;
  assert.equal(w.s.shelf.length, 3); // changed your mind
  fromShelf(w, 1);
  w.s.god.wonder = 90;
  assert.ok(w.charge('rain'));
  assert.ok(!usingWhelk(w));
  assert.ok(w.castCharged(6, 30));
  assert.equal(w.s.shelf.length, 3);
  assert.ok(w.s.god.wonder < 90); // your own Rain, not the corked one
  fromShelf(w, 1);
  const had = w.s.god.wonder;
  assert.ok(w.castCharged(118, 118));
  assert.deepEqual(w.s.shelf, ['mend', 'rain']);
  assert.equal(w.s.god.wonder, had);
  assert.ok(!usingWhelk(w));
  assert.ok(!w.castCharged(0, 0));
});

test('every corked miracle can be popped, and echo is never corked', () => {
  assert.ok(!corked().includes('echo'));
  assert.equal(corked().length, Object.keys(MIRACLES).length - 1);
  for (const m of corked()) {
    const w = grown(),
      casts = heard(w);
    carry(w, addWhelk(w, m, 10, 20), 24, 24);
    run(w, 5);
    assert.equal(casts[0]?.m, m);
    assert.equal(looseWhelks(w).length, 0);
  }
});

test('the shelf travels, prizes always arrive, and odd files are cleaned', () => {
  let w = grown();
  for (let i = 0; i < SHELF + 1; i++) giveWhelk(w);
  assert.equal(w.s.shelf.length, SHELF);
  assert.equal(looseWhelks(w).length, 1);
  const had = [...w.s.shelf];
  w = w.sail('ember');
  assert.deepEqual(w.s.shelf, had);
  const s = w.save();
  s.shelf = ['mend', 'echo', 'constructor', 7, null, 'rain'];
  s.luck = 'x';
  s.things.push({ id: 99999, kind: 'whelk', m: 'toString', x: 0, z: 0, mode: 'rest' });
  const back = World.load(s);
  assert.deepEqual(back.s.shelf, ['mend', 'rain']);
  assert.equal(looseWhelks(back).length, 0);
  back.s.whelkIn = 0;
  run(back, 2);
  const old = grown().save();
  delete old.shelf;
  delete old.luck;
  assert.deepEqual(World.load(old).s.shelf, []);
});

test('whelks draw on their own luck, so nothing else on the island changes', () => {
  const a = grown(),
    b = grown();
  b.s.whelkIn = 1;
  run(a, 20);
  run(b, 20);
  assert.ok(looseWhelks(b).length);
  assert.equal(a.rand.getState(), b.rand.getState());
  assert.equal(typeof shelve, 'function');
});
test('the first gold in a challenge and a settled giant each come with a whelk, once', () => {
  const w = grown(),
    gold = (n) => {
      w.s.trial = { id: 'shapes', n, t: 1, x: 0, z: 0, ids: [] };
      endTrial(w, true);
    },
    top = TRIALS.shapes.medals[2];
  gold(top - 1);
  assert.equal((w.s.shelf || []).length, 0);
  gold(top);
  assert.equal(w.s.shelf.length, 1);
  gold(top + 5);
  assert.equal(w.s.shelf.length, 1);
  const e = grown().sail('ember');
  e.s.titan.st = 'awake';
  for (let i = 0; i < 60 && !e.s.titan.done; i++) sootheTitan(e, `x${i}`, 30, 'god');
  assert.equal(e.s.titan.done, 'happy');
  assert.equal(e.s.shelf.length, 1);
});
