// One test for each mistake a review once turned up, so it can't come back unnoticed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../js/sim/world.js';
import { newMind, teach, observe } from '../js/sim/brain.js';
import { feedback, feedbackTarget, callCreature } from '../js/sim/creature.js';
import { folkThought } from '../js/sim/village.js';
import { LESSONS, WISHES, epilogue } from '../js/sim/wishes.js';
import { CASTS } from '../js/sim/miracles.js';
import { TOWN, build } from '../js/sim/town.js';
import { theBall, skip, skipped, paint } from '../js/sim/play.js';
import { newRavel, useHint, HINTS } from '../js/sim/ravel.js';

const hatched = () => {
  const w = World.create({ seed: 7 });
  while (w.s.egg) w.rubEgg(0.5);
  return w;
};
const run = (w, secs, until) => {
  for (let i = 0; i < secs * 20; i++) {
    w.step(1 / 20);
    if (until && until()) return true;
  }
  return false;
};
const carry = (w, e, x, z, speed) => {
  // to a spot, still moving at `speed` when let go
  const h = w.hand;
  assert.ok(w.grab({ type: e.kind === 'folk' ? 'folk' : 'thing', e }), 'could not pick it up');
  for (let i = 1; i <= 20; i++) {
    w.moveHand(e.x + ((x - e.x) * i) / 20, 5, e.z + ((z - e.z) * i) / 20, 0);
  }
  h.vx = speed;
  h.vy = h.vz = 0;
  w.release();
  run(w, 4);
};

test('two windows do not erase each other’s islands', async () => {
  const kept = {};
  globalThis.localStorage = {
    getItem: (k) => kept[k] ?? null,
    setItem: (k, v) => {
      kept[k] = String(v);
    },
  };
  const a = await import('../js/store.js?a'),
    b = await import('../js/store.js?b'),
    state = (name, mins) => ({ t: mins * 60, creature: { name, species: 'owlmoth', align: 0, size: 1 } });
  a.openSlot(0); // as the game always does first
  a.writeSlot(0, state('Ada', 5));
  b.openSlot(1);
  b.writeSlot(1, state('Bea', 60));
  a.writeSlot(0, state('Ada', 6));
  assert.deepEqual(
    (await import('../js/store.js?c')).loadAll().slots.map((s) => s && s.name),
    ['Ada', 'Bea', null],
  );
  a.clearSlot(0);
  assert.deepEqual(
    b.sync().slots.map((s) => s && s.name),
    [null, 'Bea', null],
  );
  delete globalThis.localStorage;
});
test('clicking a villager beside the creature doesn’t feed them to it, but carrying one over does', () => {
  for (const far of [false, true]) {
    const w = hatched(),
      c = w.s.creature,
      f = w.s.folk.find((o) => o.vid === 'cocklebay');
    Object.assign(c, { hunger: 0.6, x: f.x + (far ? 12 : 1.5), z: f.z, think: 99 });
    w.moveHand(f.x, 4, f.z, 0);
    assert.ok(w.grab({ type: 'folk', e: f }));
    if (far) w.moveHand(c.x + 1.5, 4, c.z, 0);
    w.hand.vx = w.hand.vy = w.hand.vz = 0;
    w.release();
    assert.equal(c.plan?.id === 'eat_folk', far);
  }
});
test('a tree set down with the hand still drifting is a gift, and a real fling still flies', () => {
  const w = hatched(),
    st = w.storeOf('cocklebay'),
    t = w.addThing('tree', st.x + 14, st.z, { size: 1, hp: 1 });
  carry(w, t, st.x + 1, st.z + 1, 13);
  assert.equal(w.s.stats.given, 1);
  assert.equal(w.s.stats.thrown, 0);
  assert.ok(w.s.god.align > 0);
  const r = w.addThing('rock', st.x + 14, st.z);
  w.grab({ type: 'thing', e: r });
  w.hand.vx = 40;
  w.release();
  assert.ok(r.thrown && r.vx > 20);
});
test('Pim waits to be found, however long it takes', () => {
  const w = hatched(),
    q = w.s.wishes;
  q.lesson = LESSONS.length;
  q.gap = 0;
  run(w, 1);
  const pim = w.get(q.open.child.fid);
  w.s.creature.think = 1e9;
  run(w, 900);
  assert.ok(!pim.gone && w.s.wishes.open.child, WISHES.child.failed);
});
test('poop in the sea sinks instead of splashing forever', () => {
  const w = hatched();
  let n = 0;
  w.on('fx', (e) => {
    if (e.kind === 'splash') n++;
  });
  w.addThing('poop', 118, 118, { mode: 'fly', y: 4, by: 'god' });
  run(w, 10);
  assert.equal(n, 1);
});
test('a scolding can stop it on the way, and only once its last deed is old news', () => {
  const w = hatched(),
    c = w.s.creature;
  c.sad = 0;
  c.last = { id: 'dance', at: w.s.t - 2, credit: 0 };
  c.plan = {
    id: 'eat_folk',
    steps: [{ do: 'goto', x: 0, z: 0, near: 1 }],
    i: 0,
    t: 0,
    total: 0,
    started: false,
    credit: 0,
  };
  assert.equal(feedbackTarget(w, -1).id, 'dance');
  c.last.at = w.s.t - 6;
  assert.equal(feedbackTarget(w, 1).id, 'dance');
  assert.equal(feedbackTarget(w, -1).id, 'eat_folk');
  feedback(w, -1);
  assert.equal(c.plan, null);
  assert.ok(c.mind.act.eat_folk < 0);
  assert.ok(!c.mind.act.dance);
});
test('repeating praise stops counting, but changing your mind still works', () => {
  const w = hatched(),
    c = w.s.creature,
    said = [];
  w.on('learn', (e) => said.push(e));
  c.plan = null;
  c.last = { id: 'dance', at: w.s.t, credit: 0 };
  for (let i = 0; i < 12; i++) feedback(w, 1);
  const you = w.s.god.align,
    now = c.mind.act.dance;
  assert.ok(said.at(-1).same);
  feedback(w, 1);
  assert.equal(w.s.god.align, you);
  feedback(w, -1);
  assert.ok(c.mind.act.dance < now - 0.2);
  assert.ok(!said.at(-1).same);
});
test('watching never weakens something it already loves, and a refused lesson isn’t announced', () => {
  const m = newMind();
  for (let i = 0; i < 6; i++) teach(m, 'dance', 1);
  const love = m.act.dance;
  assert.ok(love > 0.75);
  observe(m, 'dance');
  assert.equal(m.act.dance, love);
  for (let i = 0; i < 3; i++) teach(m, 'eat_folk', -1);
  assert.equal(observe(m, 'eat_folk'), false);
  assert.equal(observe(m, 'give_wood'), true);
});
test('rain that saves a burning home counts, even far from the fields', () => {
  const w = hatched(),
    far = w.s.buildings
      .filter((b) => b.kind === 'house')
      .find((b) => w.s.fields.every((f) => Math.hypot(f.x - b.x, f.z - b.z) > 11));
  assert.ok(far);
  far.burn = 0.5;
  let rain = 0;
  w.on('deed', (e) => {
    if (e.type === 'rain') rain++;
  });
  w.cast('god', 'rain', far.x, far.z);
  run(w, 14);
  assert.equal(rain, 1);
  assert.equal(far.burn, 0);
});
test('a village down to its last person grows again', () => {
  const w = hatched(),
    v = w.s.villages[1];
  w.s.creature.think = 1e9;
  for (const f of w.s.folk.filter((o) => o.vid === v.id).slice(1)) w.remove(f);
  v.food = 80;
  run(w, 400, () => w.s.folk.filter((o) => o.vid === v.id && !o.gone).length > 1);
  assert.ok(v.pop > 1 || w.s.folk.filter((o) => o.vid === v.id).length > 1);
});
test('letting go because the game paused never feeds the creature', () => {
  const w = hatched(),
    c = w.s.creature;
  c.hunger = 0.9;
  c.think = 99;
  const f = w.s.folk[0];
  w.grab({ type: 'folk', e: f });
  w.moveHand(c.x + 1, 4, c.z, 0);
  w.hand.far = 20;
  w.hand.vx = w.hand.vz = 0;
  w.release(false);
  assert.equal(c.plan, null);
  assert.equal(w.hand.hold, null);
});

test('Pim swims ashore when dropped in the sea', () => {
  const w = hatched(),
    q = w.s.wishes;
  q.lesson = LESSONS.length;
  q.gap = 0;
  run(w, 1);
  const pim = w.get(q.open.child.fid);
  w.s.creature.think = 1e9;
  Object.assign(pim, { x: -40, z: -112, y: 3, mode: 'fly', by: 'god' });
  run(w, 1);
  assert.ok(pim.swim);
  run(w, 60, () => !pim.swim);
  assert.ok(w.h(pim.x, pim.z) > 0.25 && pim.lost && q.open.child);
});
test('a creature called out to sea waits on the beach, and one that ends up there wades back', () => {
  for (const species of ['brambuck', 'puddlefin', 'owlmoth'])
    for (const [x, z] of [
      [110, 0],
      [-110, 30],
      [0, 112],
      [20, -112],
      [80, 85],
    ]) {
      const w = World.create({ seed: 7, species });
      while (w.s.egg) w.rubEgg(0.5);
      const c = w.s.creature;
      callCreature(w, x, z);
      assert.ok(w.h(c.order.x, c.order.z) > 0.2);
      Object.assign(c, { order: null, plan: null, x: x * 0.98, z: z * 0.98, hunger: 0.95 });
      run(w, 60, () => w.h(c.x, c.z) > 0);
      assert.ok(w.h(c.x, c.z) > -0.2, `${species} stuck at ${x}, ${z}`);
    }
});
test('it stays where you called it while your hands are full', () => {
  const w = hatched(),
    c = w.s.creature,
    t = w.s.things.find((o) => o.kind === 'tree');
  c.hunger = 0;
  callCreature(w, c.x + 2, c.z);
  run(w, 5, () => c.order?.there);
  t.x = c.x + 3;
  t.z = c.z;
  w.moveHand(c.x + 3, 5, c.z, 0);
  w.grab({ type: 'thing', e: t });
  run(w, 25);
  assert.ok(c.order);
  w.release();
  run(w, 14);
  assert.equal(c.order, null);
});
test('Pim follows the creature around afterward and is never on the menu', () => {
  const w = hatched(),
    q = w.s.wishes,
    c = w.s.creature,
    v = w.s.villages[0];
  q.lesson = LESSONS.length;
  q.gap = 0;
  run(w, 1);
  const pim = w.get(q.open.child.fid);
  Object.assign(pim, { x: v.x + 4, z: v.z, hunger: 0 });
  run(w, 1);
  assert.ok(pim.fan && q.done.child.res === 'won');
  Object.assign(c, { x: v.x + 20, z: v.z + 6, think: 1e9, order: { x: v.x + 20, z: v.z + 6, t: -1e9, there: false } });
  assert.ok(run(w, 40, () => pim.st === 'fan' && Math.hypot(pim.x - c.x, pim.z - c.z) < 5));
  assert.match(folkThought(w, pim), /Wait for me/);
});
test('giving a village what it asks for is noticed once, not every time', () => {
  const w = hatched(),
    v = w.s.villages[1];
  let n = 0;
  w.on('answered', () => n++);
  v.want = 'rain';
  w.deed('god', 'rain', v.x, v.z);
  w.deed('god', 'rain', v.x, v.z);
  assert.equal(n, 1);
  w.deed('god', 'grove', v.x, v.z);
  assert.equal(n, 1);
});
test('the boulder waits until something can be done about it, and the beacon points to the stone first', () => {
  const w = hatched(),
    q = w.s.wishes;
  q.lesson = LESSONS.length;
  Object.assign(q.done, { child: {}, strays: {} });
  q.gap = 0;
  run(w, 1);
  assert.ok(!q.open.boulder && q.open.festival);
  q.gap = 0;
  run(w, 1);
  assert.ok(q.open.beacon);
  assert.equal(WISHES.beacon.at(w, q.open.beacon).m, 'fireball');
  w.s.god.skills.fireball = true;
  assert.equal(WISHES.beacon.at(w, q.open.beacon), q.open.beacon);
  q.gap = 0;
  run(w, 1);
  assert.ok(q.open.boulder);
});
test('the ending names a favorite pastime, and the first lesson ticks off its parts', () => {
  const w = hatched();
  w.s.creature.did = { eat_food: 40, dance: 9, scare: 2 };
  assert.match(epilogue(w).at(-1), /dancing for villagers. It did that 9 times/);
  w.s.wishes.tried = { move: 1, turn: 0.1 };
  assert.deepEqual(
    LESSONS[0]
      .text(w)
      .split('\n')
      .map((l) => l[0]),
    ['✓', '○', '○'],
  );
  w.s.wishes.wait = 5;
  assert.ok(!LESSONS[0].done(w));
  w.s.wishes.wait = 60;
  assert.ok(LESSONS[0].done(w));
});
test('in the feeding lesson a villager in front of the storehouse is never picked up by mistake', () => {
  const w = hatched(),
    st = w.storeOf('cocklebay'),
    f = w.s.folk[0];
  Object.assign(f, { x: st.x, z: st.z + 2.6, y: st.y, mode: 'walk' });
  const o = [st.x, st.y + 3, st.z + 20],
    d = [0, -2.3, -17.4],
    n = Math.hypot(...d),
    aim = () => w.pick(...o, ...d.map((v) => v / n)).hit.type;
  w.s.wishes.lesson = 2;
  assert.equal(aim(), 'store');
  w.s.wishes.lesson = 3;
  assert.equal(aim(), 'folk');
  const c = w.s.creature;
  c.hunger = 0.9;
  Object.assign(f, { x: c.x + 12, z: c.z });
  w.grab({ type: 'folk', e: f });
  w.moveHand(c.x + 1, 5, c.z, 0);
  w.hand.vx = w.hand.vz = 0;
  w.release();
  assert.ok(!w.s.wishes.fed);
});
test('the creature waits for food you are bringing, and comes over if you set it down nearby', () => {
  const w = hatched(),
    c = w.s.creature,
    f = w.addThing('food', c.x + 9, c.z, { amount: 12 });
  c.hunger = 0.6;
  c.plan = {
    id: 'explore',
    steps: [{ do: 'goto', x: c.x - 40, z: c.z, near: 1 }],
    i: 0,
    t: 0,
    total: 0,
    started: false,
    credit: 0,
  };
  w.moveHand(f.x, 5, f.z, 0);
  assert.ok(w.grab({ type: 'thing', e: f }));
  const x = c.x;
  run(w, 6);
  assert.ok(Math.abs(c.x - x) < 0.5, 'wandered off');
  w.moveHand(c.x + 7, 5, c.z, 0);
  w.hand.vx = w.hand.vz = 0;
  w.release();
  assert.ok(run(w, 12, () => w.s.wishes.fed));
  assert.ok(c.hunger < 0.4);
});
test('a ball caught in a bubble comes down again, and one left at sea floats home', () => {
  const w = hatched();
  w.s.wishes.lesson = 9;
  for (let i = 0; i < 80; i++) w.step(1 / 20);
  const b = theBall(w);
  assert.ok(b);
  CASTS.bubble(w, 'god', b.x, b.z);
  assert.equal(b.mode, 'float');
  for (let i = 0; i < 20 * 60 && b.mode !== 'rest'; i++) w.step(1 / 20);
  assert.equal(b.mode, 'rest');
  Object.assign(b, { x: 120, z: 0, y: w.h(120, 0), mode: 'rest' });
  assert.ok(w.h(120, 0) < 0);
  for (let i = 0; i < 20 * 70; i++) w.step(1 / 20);
  const now = theBall(w);
  assert.ok(now && w.h(now.x, now.z) > 0.4);
});
test('a stone that skips ashore counts then, not when it is dropped in the sea later', () => {
  const w = hatched(),
    said = [];
  w.on('skips', (e) => said.push(e.n));
  const e = { kind: 'rock', skips: 3, by: 'god', vx: 0, vy: 0, vz: 0 };
  skipped(w, e);
  assert.deepEqual(said, [3]);
  assert.equal(e.skips, 0);
  skip(w, e);
  assert.deepEqual(said, [3]);
});
test('clicking paint over and over does not buy love', () => {
  const w = hatched(),
    c = w.s.creature;
  c.affection = 0.2;
  for (let i = 0; i < 25; i++) paint(w, 'spots', i % 8);
  assert.ok(c.affection < 0.25);
});
test('nothing is ever built on an old door or its stones', () => {
  const w = hatched();
  for (const v of w.s.villages) {
    v.faithful = true;
    v.love = 90;
    v.pop = 30;
  }
  for (const v of w.s.villages)
    for (const kind of Object.keys(TOWN)) {
      v.wood = 200;
      if (build(w, v.id, kind)) w.s.buildings.at(-1).progress = 1;
    }
  const D = w.s.spots.door;
  for (const b of w.s.buildings)
    for (const p of [D, ...D.spots]) assert.ok(Math.hypot(b.x - p.x, b.z - p.z) > 4.4, `${b.kind} at ${b.vid}`);
});

test('no tree stands on the frozen lake, in a new game or an old one', () => {
  const w = World.create({ seed: 4, species: 'owlmoth' });
  w.s.won = { t: 1, seen: true };
  const s = w.sail('snow'),
    L = s.isle.lake,
    out = (x) => x.s.things.every((e) => e.kind !== 'tree' || Math.hypot(e.x - L.x, e.z - L.z) > L.r);
  assert.ok(out(s));
  const e = s.s.things.find((q) => q.kind === 'tree');
  Object.assign(e, { x: L.x + 3, z: L.z - 2 });
  assert.ok(out(World.load(JSON.parse(JSON.stringify(s.save())))));
  assert.ok(out(s.sail('home').sail('snow')));
});

test('asking for a hint twice without moving is one hint, not two', () => {
  const s = { ravel: newRavel() },
    go = {};
  for (let i = 0; i < 4; i++) assert.ok(useHint(s, '5a', go, 'here'));
  assert.equal(s.ravel.hints, HINTS - 1);
  assert.ok(useHint(s, '5a', go, 'there'));
  assert.equal(s.ravel.hints, HINTS - 2);
  s.ravel.hints = 0;
  assert.ok(useHint(s, '5a', go, 'there'), 'the last one can be looked at again');
  assert.ok(!useHint(s, '5a', go, 'here'));
  assert.ok(!useHint(s, '5a', {}, 'there'));
});
test('the floor you’re on can be read when it’s one with a gold thread: dark on yellow, never yellow on yellow', async () => {
  const { readFileSync } = await import('node:fs'),
    css = readFileSync(new URL('../css/game.css', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, ''),
    rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .map((m) => [m[1].trim(), m[2]])
      .filter(([s]) => s.startsWith('#knot'));
  for (const [sel, body] of rules)
    if (/color:\s*var\(--sun\)/.test(body.replace(/background[^;]*;?/g, '')))
      for (const one of sel.split(','))
        assert.ok(!/\.au\b/.test(one) || /b\.au|\.au i/.test(one), `${one} turns the whole button yellow`);
  const ink = rules.findIndex(
      ([s, b]) => /\.steps \[aria-pressed='?true'?\] i/.test(s) && /color:\s*var\(--ink\)/.test(b),
    ),
    sun = rules.findIndex(([s]) => s.includes('.steps .au i'));
  assert.ok(ink > sun && sun >= 0, 'the floor you’re on wins');
});
test('everything the two friends have to say gets said somewhere', async () => {
  const { readFileSync, readdirSync } = await import('node:fs'),
    { TALK } = await import('../js/talk.js'),
    at = new URL('../js/', import.meta.url),
    all = readdirSync(at)
      .filter((f) => f.endsWith('.js') && f !== 'talk.js')
      .map((f) => readFileSync(new URL(f, at), 'utf8'))
      .join('\n');
  for (const k of Object.keys(TALK))
    if (!/^(stuck|rival|act)_/.test(k)) assert.match(all, new RegExp(`['"\`]${k}['"\`]`), `nobody ever says “${k}”`);
});
