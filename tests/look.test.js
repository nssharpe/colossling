// What you ought to see and hear when something happens. The picture itself needs eyes, but whether anybody is told about it doesn't.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { World } from '../js/sim/world.js';
import { startTussle, stepTussle, call } from '../js/sim/tussle.js';
import { stepCreature, feedbackTarget } from '../js/sim/creature.js';
import { Jolt } from '../js/jolt.js';
import { MIRACLES } from '../js/sim/miracles.js';
import { mood } from '../js/view/mood.js';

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

// Off to the far side of the village, with a deed it has just done still fresh in its mind.
function walking() {
  const w = grown(),
    c = w.s.creature;
  c.last = { id: 'dance', at: w.s.t, credit: 0 };
  c.plan = { id: 'dance', steps: [{ do: 'goto', x: c.x + 40, z: c.z, near: 1 }], i: 0, t: 0, total: 0, why: '' };
  return [w, c];
}
const go = (w, secs, each) => {
  for (let i = 0; i < secs * 20; i++) {
    each?.();
    w.s.t += 0.05;
    stepCreature(w, 0.05);
  }
};
test('stroking your creature holds it still, and changes neither its plans nor what you’re praising', () => {
  const [w, c] = walking();
  go(w, 1);
  const { x, z } = c,
    plan = c.plan,
    was = feedbackTarget(w).id;
  Object.assign(w.hand, { x: x - 2, z });
  go(w, 2, () => (w.hand.touch = w.s.t + 0.35));
  assert.ok(Math.hypot(c.x - x, c.z - z) < 0.3, 'it walked off under your hand');
  assert.ok(Math.sin(c.ry) < -0.95, 'it has its back to you');
  assert.equal(c.plan, plan);
  assert.equal(feedbackTarget(w).id, was);
  go(w, 5);
  assert.ok(Math.hypot(c.x - x, c.z - z) > 2, 'it never went on');
});
test('it waits for an open hand held over it, but not for ever', () => {
  const [w, c] = walking();
  go(w, 1);
  const { x, z } = c,
    hold = () => (w.hand.over = w.s.t + 0.35);
  go(w, 4, hold);
  assert.ok(Math.hypot(c.x - x, c.z - z) < 0.3, 'it walked off before you could stroke it');
  go(w, 8, hold);
  assert.ok(Math.hypot(c.x - x, c.z - z) > 2, 'a mouse left lying on it would stop it for good');
});
test('putting something down makes a small sound, and throwing it makes a big one', () => {
  const w = grown(),
    v = w.s.villages[0],
    sounds = heard(w, 'sfx'),
    lets = (kind, vx) => {
      const e = w.addThing(kind, v.x + 14, v.z + 3, { size: 1 });
      assert.ok(w.grab({ type: 'thing', e }), `couldn’t pick up a ${kind}`);
      e.y = w.h(e.x, e.z) + 0.6;
      Object.assign(w.hand, { vx, vz: 0, x: e.x, z: e.z });
      sounds.length = 0;
      w.release(false);
      for (let i = 0; i < 90; i++) w.step(1 / 30);
      return sounds.map((s) => s.name);
    };
  for (const kind of ['rock', 'tree']) assert.ok(lets(kind, 0).includes('set'), `a ${kind} comes down in silence`);
  const far = lets('rock', 24);
  assert.ok(far.includes('thud') && !far.includes('set'), far.join());
});
test('the big news is heard as well as read', () => {
  const code = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'),
    part = (from) => code.slice(code.indexOf(from)).split(/\n {4}w\.on\(/)[0];
  for (const e of ['lostFaith', 'answered', 'faithful', 'won']) assert.match(part(`on('${e}'`), /this\.sound\(/, e);
  assert.match(
    part("on('peril'").split("'stopped'")[1].split('else')[1],
    /this\.sound\(/,
    'bad weather ends without a sound',
  );
  // Every miracle has a sound of its own, or shares the usual one on purpose.
  const own = part("on('cast'");
  for (const m of Object.keys(MIRACLES)) assert.ok(own.includes(`${m}: '`), `${m} sounds like any other miracle`);
});
test('a villager’s face says how they feel', () => {
  const w = grown(),
    v = { love: 60, fear: 0 },
    f = { ...w.s.folk.find((o) => !o.child), mode: 'walk', st: 'idle', dizzy: 0, hunger: 0.1, hp: 1, lost: false };
  assert.ok(mood(f, v).smile > 0.5, 'they love you and don’t smile');
  assert.ok(mood(f, { love: 5, fear: 60 }).smile < -0.3, 'they fear you and smile');
  for (const o of [{ st: 'flee' }, { mode: 'fly' }, { st: 'gawk', scared: true }, { hunger: 0.95 }])
    assert.ok(mood({ ...f, ...o }, v).smile < 0, JSON.stringify(o));
  assert.ok(mood({ ...f, st: 'sleep' }, v).lid < 0.2, 'asleep with their eyes open');
});

test('a deed that turns out to be impossible doesn’t stop the world', () => {
  const w = World.create({ seed: 5, species: 'brambuck' });
  while (w.s.egg) w.rubEgg(0.5);
  w.s.wishes.lesson = 7;
  const c = w.s.creature;
  for (const none of [false, undefined, null]) {
    c.plan = none;
    c.order = null;
    c.ask = 0;
    for (let i = 0; i < 24; i++) w.step(1 / 12);
  }
  assert.ok(c.plan === null || c.plan.steps);
});
