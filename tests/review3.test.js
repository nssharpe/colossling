// One test for each mistake found reviewing the rivals, tussles and whelks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, SAVE_VERSION, FAITH, needed } from '../js/sim/world.js';
import { RIVALS, CAP, claimed, challenge, rivalTussle } from '../js/sim/rivals.js';
import { startTussle, stepTussle, stopTussle, strawFoe, call, TELLS } from '../js/sim/tussle.js';
import { stepCreature } from '../js/sim/creature.js';
import { addWhelk, looseWhelks } from '../js/sim/whelks.js';
import { startAt } from '../tools/pace.mjs';

const run = (w, sec) => {
  for (let i = 0; i < sec * 20; i++) w.step(0.05);
};
let base;
function met(id) {
  base ||= JSON.stringify(startAt('ember', 'puddlefin').save());
  const w = World.load(JSON.parse(base));
  w.s.wishes.lesson = 7;
  w.s.whelkIn = 1e9;
  w.s.titan.age = -1e6;
  w.s.peril = { t: 1e6, n: 0, stopped: 0, passed: 0 };
  if (id) w.s.rival.id = id;
  w.s.rival.t = 0.05;
  run(w, 1);
  const R = w.s.rival,
    c = w.s.creature;
  Object.assign(c, { energy: 1, hunger: 0.1, x: R.x + 13, z: R.z + 13, plan: null });
  return { w, R, c };
}
// Picks something up `from` meters away from the rival and lets go beside it.
function bring(w, R, kind, from, extra = {}) {
  const e = w.addThing(kind, R.x + from, R.z, extra);
  assert.ok(w.grab({ type: 'thing', e }), `${kind} is in reach`);
  w.moveHand(e.x, e.y + 1, e.z, 0);
  w.moveHand(R.x + 2, w.h(R.x + 2, R.z) + 3, R.z, 0);
  Object.assign(w.hand, { vx: 0, vz: 0 });
  w.release();
  run(w, 2.5);
  return e;
}
// Fights until the last blow lands, and no further.
function untilDown(w) {
  w.s.creature.energy = 1;
  assert.ok(challenge(w));
  for (let i = 0; i < 6000 && w.s.tussle && w.s.tussle.st !== 'down'; i++) {
    const T = w.s.tussle;
    if (T.st === 'tell' && !T.call && T.t > 0.5) call(w, T.me.nerve >= 100 ? 'special' : TELLS[T.fake || T.tell].best);
    w.s.t += 0.05;
    stepCreature(w, 0.05);
    stepTussle(w, 0.05);
  }
  return w.s.tussle;
}

test('the ball can be shared with a rival, by really letting go of it there', () => {
  const { w, R } = met('nobody'),
    e = bring(w, R, 'ball', 12);
  assert.ok(R.fond >= 30, `friendship ${R.fond}`);
  assert.ok(w.get(e.id), 'and it comes back');
});

test('a plain click beside a rival gives nothing away', () => {
  for (const [kind, extra] of [
    ['rock', {}],
    ['tree', { size: 0.8, hp: 1 }],
    ['food', { amount: 5 }],
  ]) {
    const { w, R } = met();
    bring(w, R, kind, 2.5, extra);
    assert.equal(R.fond, 0, `${kind} clicked`);
    bring(w, R, kind, 11, extra);
    assert.ok(R.fond > 0, `${kind} carried over`);
  }
  const { w, R } = met(),
    e = addWhelk(w, 'rain', R.x + 2, R.z);
  assert.ok(w.grab({ type: 'thing', e }));
  w.release(false);
  run(w, 2);
  assert.equal(R.fond, 0);
  assert.ok(w.get(e.id), 'still there, still corked');
});

test('an old page never opens a save that has rivals in it, and older saves come up to date', () => {
  assert.ok(SAVE_VERSION >= 3);
  const { w } = met(),
    s = w.save();
  assert.equal(s.v, SAVE_VERSION);
  s.v = 2;
  for (const k of ['rival', 'rivals', 'shelf', 'bouts', 'luck', 'whelkIn']) delete s[k];
  const back = World.load(s);
  assert.ok(back);
  assert.equal(back.save().v, SAVE_VERSION);
  assert.ok(back.s.rival);
});

test('a win still counts if the game is closed, or called off, before the handshake', () => {
  {
    const { w } = met(),
      T = untilDown(w);
    assert.ok(T.won);
    const back = World.load(JSON.parse(JSON.stringify(w.save())));
    assert.equal(back.s.rival.wins, 0);
    run(back, 1);
    assert.equal(back.s.rival.wins, 1);
    run(back, 1);
    assert.equal(back.s.rival.wins, 1);
  }
  {
    const { w, R } = met(),
      T = untilDown(w);
    assert.ok(T.won);
    stopTussle(w);
    assert.equal(R.wins, 1);
    run(w, 1);
    assert.equal(R.wins, 1);
  }
});

test('a friend never leaves more whelks lying about than the sea does', () => {
  const { w, R } = met();
  R.done = 'friend';
  R.vid = null;
  for (let i = 0; i < 40; i++) {
    R.t = 0;
    w.s.peril.t = 1e6;
    w.step(0.05);
  }
  assert.ok(R.n >= 27);
  assert.ok(looseWhelks(w).length <= 2);
});

test('how much belief a village needs takes the rival into account everywhere', () => {
  assert.equal(needed({ rival: 0 }), FAITH);
  assert.equal(needed({}), FAITH);
  assert.equal(needed({ rival: CAP }), CAP + 1);
});

test('a second win always settles it: seen off, or a friend if it already likes you', () => {
  for (const [fond, how] of [
    [70, 'friend'],
    [10, 'beaten'],
  ]) {
    const { w, R } = met();
    R.fond = fond;
    R.wins = 1;
    rivalTussle(w, true, { ...R.c });
    assert.equal(R.done, how);
    assert.equal(w.s.rivals.groat.st, how);
  }
});

test('losing a tussle really does cost nothing', () => {
  const { w, R } = met(),
    v = claimed(w),
    was = v.rival;
  rivalTussle(w, false, { ...R.c });
  assert.equal(v.rival, was);
  assert.equal(R.wins, 0);
});

test('winning over every village it wants settles things too, with a whelk, and it stays to be made friends with', () => {
  const { w, R } = met(),
    said = [];
  w.on('rival', (e) => said.push(e.st));
  for (let i = 0; i < 4 && claimed(w); i++) {
    claimed(w).love = 95;
    run(w, 2.5);
  }
  assert.ok(said.includes('bested'));
  assert.equal(said.filter((x) => x === 'bested').length, 1);
  assert.equal(w.s.rivals.groat.st, 'bested');
  assert.ok(w.s.shelf.length >= 1);
  assert.equal(R.st, 'here');
  assert.equal(R.done, null);
  const back = World.load(JSON.parse(JSON.stringify(w.save())));
  assert.equal(back.s.rivals.groat.st, 'bested');
  bring(w, R, 'rock', 11);
  assert.ok(R.fond > 0);
});

test('whelks wash up on the nearer side of the island', () => {
  let far = 0,
    n = 0;
  for (let k = 0; k < 12; k++) {
    const { w, c } = met();
    w.s.luck = k * 7919 + 3;
    w.s.whelkIn = 0;
    w.step(0.05);
    for (const e of looseWhelks(w)) {
      n++;
      far += Math.hypot(e.x - c.x, e.z - c.z);
    }
  }
  assert.ok(n >= 10);
  assert.ok(far / n < 80, `on average ${(far / n).toFixed(0)} away`);
});

test('a damaged file cannot put a rival over the horizon', () => {
  const { w } = met(),
    s = w.save();
  Object.assign(s.rival, { x: 1e9, gx: -1e9 });
  s.rival.c.x = 1e9;
  const R = World.load(s).s.rival;
  for (const x of [R.x, R.gx, R.c.x]) assert.ok(Math.abs(x) <= 126);
});

test('Strawbert has the body of your own creature, which is already built', () => {
  const { w, c } = met();
  assert.equal(strawFoe(w).species, c.species);
  assert.ok(startTussle(w, strawFoe(w), 'straw'));
  assert.equal(claimed(w).id, w.s.rival.vid);
  assert.ok(RIVALS[w.s.rival.id]);
});

test('a Comets whelk thrown far out to sea still puts on a show', () => {
  const { w } = met(),
    seen = [];
  w.on('fx', (e) => seen.push(e.kind));
  let x = 0;
  while (w.h(x, 0) > -1 && x < 140) x += 2;
  const e = addWhelk(w, 'skyfall', x + 4, 0, { y: 1, vy: -4, mode: 'fly', pop: true, thrown: true });
  run(w, 7);
  assert.ok(e.gone || !w.s.things.includes(e));
  assert.ok(seen.includes('skyfall'));
  assert.ok(seen.filter((k) => k === 'explode').length >= 5);
  assert.ok(seen.includes('splash'));
});

// Inside the Spire there was no pointer at all: the page's own was hidden, and nobody had drawn the hand.
test('wherever the pointer is hidden, there is a hand in its place', async () => {
  const { readFileSync } = await import('node:fs'),
    read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'),
    css = read('css/game.css').replace(/\/\*[^]*?\*\//g, '');
  const hidden = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter((m) => /cursor:\s*none/.test(m[2]))
      .map((m) => m[1].trim()),
    drawn = { '#scene': 'js/main.js', '#home': 'js/view/homeView.js', '#knot': 'js/view/knotView.js' };
  assert.deepEqual(hidden.sort(), Object.keys(drawn).sort());
  for (const f of Object.values(drawn)) assert.match(read(f), /new HandView\(/);
  assert.match(
    css,
    /#home \{[^}]*pointer-events: auto/,
    'the room itself has to feel the mouse, not the island behind it',
  );
});
