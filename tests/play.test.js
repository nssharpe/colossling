// The ball, skipping stones, the old doors, paint and the scrapbook.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { World, MIRACLES } from '../js/sim/world.js';
import { ISLES } from '../js/sim/isles.js';
import { DOORS, WANTS, PAINTS, paint, theBall, record } from '../js/sim/play.js';
import { feedback, makePlan } from '../js/sim/creature.js';
import { WISHES, wishInfo, homeOf } from '../js/sim/wishes.js';

const run = (w, sec, each) => {
  for (let i = 0; i < sec * 20; i++) {
    w.step(0.05);
    each?.(i);
  }
};
function grown(species = 'brambuck') {
  const w = World.create({ seed: 7, species });
  while (w.s.egg) w.rubEgg(0.5);
  w.s.wishes.lesson = 7;
  Object.assign(w.s.creature, { energy: 1, hunger: 0.1, playful: 1 });
  return w;
}

test('a ball turns up once the lessons are over, and only one', () => {
  const w = World.create({ seed: 7 });
  while (w.s.egg) w.rubEgg(0.5);
  run(w, 5);
  assert.equal(theBall(w), undefined);
  w.s.wishes.lesson = 7;
  run(w, 5);
  assert.ok(theBall(w));
  run(w, 20);
  assert.equal(w.s.things.filter((t) => t.kind === 'ball').length, 1);
});

test('throw the ball and the creature brings it back', () => {
  const w = grown();
  run(w, 4);
  const e = theBall(w),
    c = w.s.creature;
  let back = 0;
  w.on('ball', (d) => {
    if (d.st === 'back') back++;
  });
  c.plan = null;
  assert.ok(w.grab({ type: 'thing', e }));
  Object.assign(w.hand, { x: c.x + 6, z: c.z + 4, y: 5 });
  Object.assign(e, { x: w.hand.x, y: 5, z: w.hand.z });
  Object.assign(w.hand, { vx: 24, vz: 6 });
  w.release();
  assert.equal(c.plan?.id, 'play_ball');
  run(w, 25);
  assert.ok(back >= 1);
  assert.ok(record(w).best >= 1);
  assert.equal(w.s.creature.align, w.s.creature.align);
});

test('the ball never gets lost: it floats back from the sea and always comes to rest on land', () => {
  const w = grown();
  run(w, 4);
  const e = theBall(w);
  w.s.creature.energy = 0;
  for (const [x, z] of [
    [118, 0],
    [0, 118],
    [-118, 20],
    [60, -110],
  ]) {
    Object.assign(e, { x, z, y: 6, vx: 5, vz: 5, vy: 0, mode: 'fly', by: null });
    let t = 0;
    while (e.mode === 'fly' && t < 200) {
      w.step(0.05);
      t += 0.05;
    }
    assert.ok(w.h(e.x, e.z) > -0.2, `${x},${z} ended at height ${w.h(e.x, e.z)} after ${t}s`);
  }
});

test('a fast flat stone skips on the sea, a dropped one does not', () => {
  const w = grown();
  let got = null;
  w.on('skips', (d) => {
    got = d;
  });
  const far = (vx, vy) => {
    const e = w.addThing('rock', 100, 0, { mode: 'fly', by: 'god', thrown: true, y: 1.5, vx, vy, vz: 0 });
    let x = 60;
    while (w.h(x, 0) > -0.5) x++;
    e.x = x;
    run(w, 8);
    return e;
  };
  far(33, 3);
  assert.ok(got?.n >= 3, `skipped ${got?.n}`);
  got = null;
  far(3, 0);
  assert.equal(got, null);
});

test('every door can be opened with what that island offers, and gives its paint', () => {
  let w = grown();
  const known = new Set(['bounty', 'rain']);
  for (const id of Object.keys(ISLES)) {
    if (id !== w.s.isle) w = w.sail(id);
    for (const g of ISLES[id].glyphs) known.add(g.m);
    const D = w.s.spots.door;
    assert.ok(D, id);
    assert.ok(w.h(D.x, D.z) > 0.5);
    assert.ok(
      D.spots.every((p) => w.h(p.x, p.z) > 0.2 && w.canTouch(p.x, p.z)),
      `${id}: a picture is out of reach`,
    );
    for (const p of D.spots) {
      const W = WANTS[p.want];
      if (W.by) {
        assert.ok(
          W.by.some((m) => known.has(m)),
          `${id} asks for ${p.want} before anybody could know it`,
        );
        const m = W.by.find((x) => known.has(x));
        w.cast('god', m, p.x, p.z);
        run(w, 6);
      } else if (p.want === 'creature') {
        w.s.creature.x = p.x;
        w.s.creature.z = p.z;
        run(w, 0.5);
      } else if (p.want === 'hand') {
        Object.assign(w.hand, { x: p.x, z: p.z, hold: null });
        run(w, 4);
      } else if (p.want === 'thump') {
        w.addThing('rock', p.x - 12, p.z, {
          mode: 'fly',
          by: 'god',
          thrown: true,
          y: w.h(p.x, p.z) + 6,
          vx: 20,
          vy: 0,
        });
        run(w, 4);
        if (!p.lit) {
          w.addThing('rock', p.x, p.z, { mode: 'fly', by: 'god', thrown: true, y: w.h(p.x, p.z) + 3 });
          run(w, 3);
        }
      } else if (p.want === 'ball') {
        w.s.creature.energy = 0;
        Object.assign(theBall(w) || w.addThing('ball', p.x, p.z), {
          x: p.x,
          z: p.z,
          y: w.h(p.x, p.z),
          mode: 'rest',
          vx: 0,
          vz: 0,
          vy: 0,
        });
        run(w, 0.5);
      } else {
        w.addThing(p.want, p.x, p.z, { amount: 6 });
        run(w, 0.5);
      }
      assert.ok(p.lit, `${id}: ${p.want} stayed dark`);
    }
    run(w, 1);
    assert.ok(D.open, id);
    assert.ok(w.s.paints.includes(DOORS[id].paint));
    assert.ok(PAINTS[DOORS[id].paint]);
  }
});

test('paint only comes from what you own, and the scrapbook remembers the first time', () => {
  const w = grown();
  assert.equal(paint(w, 'flames', 1), false);
  assert.ok(paint(w, 'spots', 99));
  assert.deepEqual(w.s.creature.paint, { p: 'spots', c: 7 });
  assert.ok(w.s.album.some((m) => m.key === 'paint' && m.look.paint.p === 'spots'));
  paint(w, null);
  assert.equal(w.s.creature.paint, null);
});

test('old saves get a door, a ball and an empty scrapbook, and still save and load', () => {
  for (const f of readdirSync(new URL('./saves/', import.meta.url))) {
    const w = World.load(JSON.parse(readFileSync(new URL(`./saves/${f}`, import.meta.url), 'utf8')));
    if (!w) continue;
    run(w, 5);
    assert.ok(w.s.spots.door, f);
    const again = World.load(JSON.parse(JSON.stringify(w.save())));
    assert.ok(again.s.spots.door, f);
    run(again, 3);
  }
  assert.ok(MIRACLES.rain);
});

test('an odd save file can’t bring in paint, pictures or doors the game doesn’t have', () => {
  const w = grown();
  run(w, 3);
  const s = JSON.parse(JSON.stringify(w.save()));
  Object.assign(s, {
    paints: ['swirl', 'nonsense', 'swirl'],
    album: [
      {
        key: 'a',
        text: 'ok',
        day: 'x',
        isle: 'home',
        look: {
          species: 'brambuck',
          align: 9,
          size: 1e9,
          wear: { head: 'nope', neck: 'scarf' },
          paint: { p: 'zz', c: 1 },
        },
      },
      { key: 'b', text: 'bad', look: { species: 'dragon' } },
      null,
    ],
    play: { best: 'lots' },
  });
  s.creature.paint = { p: 'swirl', c: 99 };
  s.spots.door.spots[0].want = 'toString';
  const o = World.load(s).s;
  assert.deepEqual(o.paints, ['swirl']);
  assert.deepEqual(o.creature.paint, { p: 'swirl', c: 7 });
  assert.equal(o.album.length, 1);
  assert.deepEqual(o.album[0].look, {
    species: 'brambuck',
    align: 1,
    size: 12,
    fat: 0,
    wear: { neck: 'scarf' },
    paint: null,
  });
  assert.equal(o.album[0].day, 1);
  assert.equal(o.play.best, 0);
  assert.ok(o.spots.door.spots.every((p) => WANTS[p.want]));
});
test('a village that believes carves the creature as it was that day, and pulls it down if it stops', () => {
  const w = World.create({ seed: 7 });
  while (w.s.egg) w.rubEgg(0.5);
  const c = w.s.creature,
    [cock, reed, high] = w.s.villages,
    said = [];
  w.on('statue', (e) => said.push(e.st + e.v));
  w.s.wishes.lesson = 9;
  c.align = 0.7;
  reed.faithful = high.faithful = true;
  reed.love = high.love = 90;
  for (let i = 0; i < 60; i++) w.step(1 / 20);
  assert.ok(cock.statue && reed.statue);
  assert.equal(high.statue, undefined, 'Highcairn has a story about its statue');
  assert.ok(Math.abs(reed.statue.look.align - 0.7) < 0.05);
  for (const v of [cock, reed])
    for (const b of [...w.s.buildings, ...w.s.fields]) assert.ok(Math.hypot(b.x - v.statue.x, b.z - v.statue.z) > 3.5);
  c.align = -0.8;
  for (let i = 0; i < 60; i++) w.step(1 / 20);
  assert.ok(reed.statue.look.align > 0.6, 'stone does not change');
  const again = World.load(JSON.parse(JSON.stringify(w.save())));
  assert.deepEqual(again.s.villages[1].statue, reed.statue);
  reed.faithful = false;
  reed.love = 10;
  for (let i = 0; i < 60; i++) w.step(1 / 20);
  assert.equal(reed.statue, null);
  reed.faithful = true;
  reed.love = 90;
  for (let i = 0; i < 60; i++) w.step(1 / 20);
  assert.ok(reed.statue.look.align < -0.5);
  assert.equal(said.filter((x) => x.endsWith('Reedmere')).length, 3);
  high.faithful = true;
  high.love = 90;
  w.s.wishes.done.statue = { good: 1, t: 1 };
  for (let i = 0; i < 60; i++) w.step(1 / 20);
  assert.ok(high.statue);
});

// ---- what the first-time player ran into ---------------------------------------------------------
test('a pat while the creature sleeps teaches it nothing', () => {
  const w = grown(),
    c = w.s.creature;
  c.last = { id: 'scare', at: w.s.t };
  c.anim = 'sleep';
  c.plan = null;
  const before = JSON.stringify(c.mind),
    got = [];
  w.on('learn', (e) => got.push(e));
  feedback(w, 0.55);
  assert.equal(JSON.stringify(c.mind), before);
  assert.ok(got[0]?.asleep);
});
test('a thrown ball stays close enough for a game of catch, and the creature waits for another go', () => {
  const w = grown();
  run(w, 5);
  const c = w.s.creature,
    e = theBall(w);
  Object.assign(c, { energy: 1, hunger: 0.1 });
  c.plan = null;
  w.grab({ type: 'thing', e });
  Object.assign(w.hand, { x: c.x + 4, z: c.z, y: 5 });
  Object.assign(e, { x: w.hand.x, y: 5, z: w.hand.z });
  Object.assign(w.hand, { vx: 60, vz: 0 });
  w.release();
  assert.ok(Math.hypot(e.vx, e.vz) <= 17.01);
  assert.equal(c.plan?.steps.at(-1).do, 'again');
});
test('throwing the ball says why nobody is chasing it', () => {
  const w = grown();
  run(w, 5);
  const c = w.s.creature,
    e = theBall(w),
    why = [];
  c.plan = null;
  c.hold = null;
  w.on('noball', (d) => why.push(d.st));
  c.anim = 'sleep';
  w.grab({ type: 'thing', e });
  Object.assign(w.hand, { vx: 30, vz: 0 });
  w.release();
  assert.deepEqual(why, ['asleep']);
});
test('a skipping stone flies on past the edge of the island', () => {
  const w = grown();
  let x = 60;
  while (w.h(x, 0) > -0.5) x++;
  let far = 0;
  const e = w.addThing('rock', x + 20, 0, { mode: 'fly', by: 'god', thrown: true, y: 1.5, vx: 34, vy: 3, vz: 0 });
  for (let i = 0; i < 160; i++) {
    w.step(0.05);
    far = Math.max(far, e.x);
  }
  assert.ok(far > 128, `reached ${far}`);
});
test('old doors face the way the game is usually seen from', () => {
  let w = grown();
  for (const id of Object.keys(ISLES)) {
    if (id !== w.s.isle) w = w.sail(id);
    const d = w.s.spots.door.ry - 0.5;
    assert.ok(Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) <= 0.71, id);
  }
});
test('a creature that loves growing trees keeps them off villages, old doors and thick woods', () => {
  const w = grown(),
    c = w.s.creature,
    D = w.s.spots.door,
    v = w.s.villages[0];
  for (const [x, z] of [
    [v.x, v.z],
    [D.x, D.z],
  ]) {
    c.x = x;
    c.z = z;
    for (let i = 0; i < 40; i++) {
      const p = makePlan(w, c, 'cast_grove', v)?.steps.at(-1);
      if (p) {
        assert.ok(w.s.villages.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > 15));
        assert.ok(Math.hypot(D.x - p.x, D.z - p.z) > 12);
      }
    }
  }
});
test('the lost child knows where home is', () => {
  const w = grown();
  w.s.wishes.open.child = { since: 0, ...WISHES.child.start(w) };
  const d = w.s.wishes.open.child,
    f = w.get(d.fid);
  assert.equal(wishInfo(w, 'child').at, f);
  assert.equal(homeOf(w, f).id, 'cocklebay');
  w.hand.hold = f.id;
  assert.equal(wishInfo(w, 'child').at.id, 'cocklebay');
  assert.match(wishInfo(w, 'child').text, /You have Pim/);
});
test('people cut back woods that have closed in on their village, but leave a few trees', () => {
  const w = grown(),
    v = w.s.villages[1],
    near = () => w.s.things.filter((t) => t.kind === 'tree' && !t.gone && Math.hypot(t.x - v.x, t.z - v.z) < 17).length;
  for (let i = 0; i < 30; i++)
    w.addThing('tree', v.x + Math.cos(i) * (5 + (i % 11)), v.z + Math.sin(i) * (5 + (i % 11)), {
      size: 1,
      type: 0,
      hp: 1,
    });
  const before = near();
  run(w, 130);
  assert.ok(before > 25);
  assert.ok(near() <= 9 && near() >= 5, `${near()} left of ${before}`);
});
test('the ball can be picked up again wherever it was thrown, though nothing else out there can', () => {
  const w = grown();
  run(w, 5);
  const e = theBall(w);
  let x = 0;
  while (w.canTouch(x, 0) && x < 110) x++;
  w.s.creature.plan = null;
  Object.assign(e, { x: x + 3, z: 0, mode: 'rest' });
  const rock = w.addThing('rock', x + 3, 1, {});
  assert.ok(!w.canTouch(x + 3, 0));
  w.grab({ type: 'thing', e: rock });
  assert.equal(w.hand.hold, null);
  w.grab({ type: 'thing', e });
  assert.equal(w.hand.hold, e.id);
});
