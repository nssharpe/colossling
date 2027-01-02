// Knots and the Unmade Isle: every puzzle can be undone, every wild thing can be tempted in, and the save keeps all of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { KNOTS, KINDS, newKnot } from '../js/sim/knots.js';
import { World, SAVE_VERSION } from '../js/sim/world.js';
import { ISLES } from '../js/sim/isles.js';
import { canSail } from '../js/sim/voyage.js';
import {
  WILD,
  WILD_IDS,
  DECO,
  GROUNDS,
  beginStroke,
  work,
  undo,
  put,
  cleanName,
  giftFrom,
  hasDeco,
  ownOpen,
  groundAt,
  moveIn,
  GROUND_IDS,
  askAbout,
  told,
  lacks,
  hutHue,
} from '../js/sim/unmade.js';
import { MIRACLES, castMiracle } from '../js/sim/miracles.js';
import { makePlan } from '../js/sim/creature.js';
import { buildFor, missing } from './lib/builder.js';

const clone = (o) => JSON.parse(JSON.stringify(o)),
  run = (w, secs) => {
    for (let t = 0; t < secs; t += 1 / 30) w.step(1 / 30);
  };
const old = () => JSON.parse(readFileSync(new URL('./saves/v2-ember.json', import.meta.url), 'utf8')),
  state = (o) => o.slot?.state || o.state || o;
const own = (all = true) => {
  let w = World.load(state(old()));
  for (const id of all ? Object.keys(KNOTS) : ['home1']) w.s.knots[id] = { n: 1 };
  w = w.sail('own');
  w.s.god.skills.bounty = true;
  return w;
};

test('there are three Knots on each of the seven islands, and every kind is used', () => {
  for (const isle of Object.keys(ISLES))
    assert.equal(Object.values(KNOTS).filter((k) => k.isle === isle).length, 3, isle);
  assert.deepEqual([...new Set(Object.values(KNOTS).map((k) => k.def.f))].sort(), Object.keys(KINDS).sort());
});
test('every Knot starts tied, and the hints undo it from the start', () => {
  for (const [id, k] of Object.entries(KNOTS)) {
    const F = KINDS[k.def.f],
      d = clone(k.def),
      s = F.start(d);
    assert.ok(!F.done(d, s), `${id} starts undone`);
    for (const m of F.solve(d, s)) assert.ok(F.play(d, s, m), `${id}: a hint that can't be done`);
    assert.ok(F.done(d, s), `${id} isn't undone by its own hints`);
  }
});
test('wherever somebody has got to, the hints still lead out or say to start over', () => {
  let x = 5;
  const r = (n) => {
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    return (x >> 16) % n;
  };
  const any = {
    glimmer: (d) => r(d.w * d.h),
    runnel: (d) => r(d.w * d.h),
    bells: (d) => r(d.s.length),
    slide: () => r(4),
    stitch: (d) => r(d.w * d.h),
    shade: (d) => [r(d.n * d.n), r(3) ? 1 : -1],
    mobile: (d) => [r(d.w.length), r(d.w.length + 1) - 1],
  };
  for (const [id, k] of Object.entries(KNOTS)) {
    const F = KINDS[k.def.f],
      d = clone(k.def),
      s = F.start(d);
    for (let i = 0; i < 25 && !F.done(d, s); i++) F.play(d, s, any[k.def.f](d));
    if (F.done(d, s)) continue;
    const a = F.solve(d, s);
    if (!a) {
      assert.equal(k.def.f, 'slide', `${id} got stuck`);
      continue;
    }
    for (const m of a) assert.ok(F.play(d, s, m), `${id}: bad hint`);
    assert.ok(F.done(d, s), id);
  }
});
test('silly moves are refused and change nothing', () => {
  for (const [id, k] of Object.entries(KNOTS)) {
    const F = KINDS[k.def.f],
      d = clone(k.def),
      s = F.start(d),
      was = JSON.stringify(s);
    for (const m of [-1, 9999, null, undefined, [-1, 1], [0, 99], [99, 0], 'x']) F.play(d, s, m);
    assert.equal(JSON.stringify(s), was, id);
  }
});
test('an endless supply of new Knots can all be undone, and the same seed gives the same one', () => {
  for (const kind of Object.keys(KINDS))
    for (let lv = 0; lv < 3; lv++) {
      const d = newKnot(kind, lv, 77),
        F = KINDS[kind];
      assert.ok(d, `${kind} ${lv}`);
      assert.deepEqual(clone(d), clone(newKnot(kind, lv, 77)));
      const s = F.start(d);
      for (const m of F.solve(d, s)) F.play(d, s, m);
      assert.ok(F.done(d, s));
    }
});
test('each thing to build with comes from exactly one place', () => {
  const gifts = [...Object.values(KNOTS).map((k) => k.gift), ...WILD_IDS.map((id) => WILD[id].gift).filter(Boolean)];
  assert.equal(new Set(gifts).size, gifts.length);
  for (const g of gifts) {
    assert.ok(DECO[g] || GROUNDS[g], g);
    const f = giftFrom(g);
    assert.ok(f.knot || f.wild, g);
  }
  const s = { knots: {}, own: null };
  for (const k of Object.keys(DECO))
    assert.ok(hasDeco(s, k) || gifts.includes(k) || giftFrom(k).floor, `${k} can never be had`);
  for (const k of Object.keys(GROUNDS)) assert.ok(['meadow', 'beach'].includes(k) || gifts.includes(k), k);
});
test('old saves of every age open, gain an empty set of Knots, and lose nothing', () => {
  for (const f of readdirSync(new URL('./saves/', import.meta.url))) {
    const raw = state(JSON.parse(readFileSync(new URL(`./saves/${f}`, import.meta.url), 'utf8'))),
      w = World.load(clone(raw));
    assert.ok(w, f);
    assert.equal(w.s.v, SAVE_VERSION);
    if (raw.v >= 4) {
      assert.deepEqual(
        w.s.knots,
        raw.v < 6 ? Object.fromEntries(Object.keys(raw.knots).map((k) => [k, { n: 0 }])) : raw.knots,
      );
      assert.ok(w.s.own || w.s.atlas.own);
    } else {
      assert.deepEqual(w.s.knots, {});
      assert.equal(w.s.own, null);
      assert.ok(!ownOpen(w.s) && !canSail(w.s, 'own'));
    }
    const again = World.load(w.save());
    assert.ok(again, f);
  }
});
test('the first Knot opens the way, and the island is still there after going home and back', () => {
  let w = own(false);
  assert.equal(w.s.isle, 'own');
  assert.ok(w.arrived);
  assert.equal(w.s.things.length, 0);
  beginStroke(w, 'raise', 40, 0);
  for (let i = 0; i < 44; i++) work(w, 'raise', 40, 0, 12, 0.05);
  const high = w.h(40, 0);
  assert.ok(high > 3, `${high}`);
  assert.equal(put(w, 'hut', 40, 0), true);
  assert.equal(put(w, 'windmill', 50, 0), 'locked');
  run(w, 30);
  const json = JSON.stringify(w.save());
  assert.ok(json.length < 600000);
  w = World.load(json);
  assert.ok(Math.abs(w.h(40, 0) - high) < 0.3);
  w = w.sail('home');
  assert.equal(w.s.isle, 'home');
  assert.ok(w.s.villages.length === 3 && w.s.own.deco.length === 1);
  w = w.sail('own');
  assert.ok(!w.arrived && Math.abs(w.h(40, 0) - high) < 0.3 && w.s.own.deco[0].k === 'hut');
});
test('the Unmade Isle is never counted as one of the seven, and can’t be won', () => {
  const w = own(false);
  run(w, 40);
  assert.equal(Object.keys(ISLES).length, 7);
  assert.ok(!w.s.won && !w.s.rival && !w.s.titan && !w.s.spots.door && !w.s.shells.length);
});
test('undo puts back the ground, the trees and whatever stood there', () => {
  const w = own(),
    at = () => [w.h(30, 10), w.s.things.filter((e) => !e.gone).length, w.s.own.deco.length];
  beginStroke(w, 'raise', 30, 10);
  for (let i = 0; i < 20; i++) work(w, 'raise', 30, 10, 12, 0.05);
  beginStroke(w, 'plant', 30, 10);
  for (let i = 0; i < 60; i++) work(w, 'plant', 30, 10, 12, 0.05, 'home');
  beginStroke(w, 'put', 30, 10);
  put(w, 'bench', 30, 10);
  const was = at();
  assert.ok(was[1] > 3 && was[2] === 1);
  beginStroke(w, 'dig', 30, 10);
  for (let i = 0; i < 60; i++) work(w, 'dig', 30, 10, 14, 0.05);
  w.step(1 / 30);
  const sunk = at();
  assert.ok(sunk[0] < -1 && sunk[1] < was[1] && sunk[2] === 0, `${sunk}`);
  assert.ok(undo(w));
  const now = at();
  assert.ok(Math.abs(now[0] - was[0]) < 1e-3);
  assert.equal(now[1], was[1]);
  assert.equal(now[2], 1);
});
test('a pond can’t swallow the Spire, and nothing is built off the edge of the chart', () => {
  const w = own();
  beginStroke(w, 'dig', 0, 0);
  for (let i = 0; i < 200; i++) work(w, 'dig', 0, 0, 16, 0.05);
  assert.ok(w.h(0, 0) > 3);
  beginStroke(w, 'raise', 111, 0);
  for (let i = 0; i < 200; i++) work(w, 'raise', 111, 0, 16, 0.05);
  assert.ok(w.h(118, 0) < 0);
});
test('all twenty-four wild things can be tempted in, in an order the gifts allow', () => {
  const w = own();
  let n = 0;
  for (let round = 0; round < 4 && Object.keys(w.s.own.met).length < 24; round++) {
    for (const id of WILD_IDS) {
      if (w.s.own.met[id] || missing(w, id).length) continue;
      const k = n++ % 24,
        a = k * 2.39996,
        r = 24 + Math.sqrt((k + 0.5) / 24) * 68;
      buildFor(w, id, Math.cos(a) * r, Math.sin(a) * r);
    }
    run(w, 380);
  }
  assert.deepEqual(
    WILD_IDS.filter((id) => !w.s.own.met[id]),
    [],
  );
  assert.ok(JSON.stringify(w.save().own).length < 90000);
});
test('a name typed for the island can’t carry anything into the page', () => {
  assert.equal(cleanName('<img src=x onerror=alert(1)>'), 'img src=x onerror=alert(');
  assert.equal(cleanName("  Bo's   Rock "), 'Bo’s Rock');
  assert.equal(cleanName('   '), 'The Unmade Isle');
  assert.equal(cleanName(7), 'The Unmade Isle');
  const w = own(false),
    s = w.save();
  s.own.name = '<b>"hi"</b>';
  s.own.deco = [
    { k: 'hut', x: 1e9, z: 0 },
    { k: 'nope', x: 1, z: 1 },
    { k: 'likeness', x: 20, z: 20, look: { species: '__proto__' } },
    null,
  ];
  s.own.met = { nope: 1, mump: 'x' };
  s.own.live = [
    { id: 'mump', x: 20, z: 0 },
    { id: 'mump', x: 22, z: 0 },
  ];
  s.own.h = 'garbage!!';
  s.knots = { home1: {}, nope: { n: 2 }, __proto__: null };
  const b = World.load(s);
  assert.ok(b);
  assert.equal(b.isle.name, 'bhi/b');
  assert.equal(b.s.own.deco.length, 1);
  assert.equal(b.s.own.live.length, 1);
  assert.deepEqual(Object.keys(b.s.knots), ['home1']);
  assert.ok(b.h(0, 0) > 3);
  run(b, 5);
});

test('the Unmade Isle starts as sand, and trees bring their ground with them', () => {
  const w = own(),
    L = w.terrain.land,
    sandy = L.G.filter((g) => GROUND_IDS[g] === 'beach').length / L.G.length;
  assert.ok(sandy > 0.95);
  beginStroke(w, 'plant', 18, 0);
  for (let t = 0; t < 1; t += 0.05) work(w, 'plant', 18, 0, 8, 0.05, 'home');
  const tree = w.s.things.find((e) => e.kind === 'tree');
  assert.ok(tree);
  assert.equal(groundAt(w, tree.x, tree.z), 'meadow');
  while (undo(w));
  assert.equal(groundAt(w, tree.x, tree.z), 'beach');
});
test('a creature leaves what has been built alone, and calls on the neighbors', () => {
  const w = own(),
    c = w.s.creature;
  moveIn(w, 'mump', 15, 6);
  w.addThing('rock', c.x + 4, c.z);
  w.addThing('tree', c.x - 4, c.z, { size: 1, type: 0, hp: 1 });
  const v = { id: null, x: 0, z: 0, food: 0 };
  for (const id of ['eat_tree', 'throw_rock', 'cast_grove']) assert.equal(makePlan(w, c, id, v), null, id);
  const p = makePlan(w, c, 'visit_wild', v);
  assert.ok(p);
  c.plan = p;
  let seen = 0;
  w.on('visit', () => seen++);
  for (let t = 0; t < 40 && !seen; t += 1 / 30) w.step(1 / 30);
  assert.equal(seen, 1);
});
test('a save file keeps the whole island you shaped, and nothing but ground gets to be that long', async () => {
  const { clean } = await import('../js/store.js'),
    w = own();
  let n = 0;
  for (let i = 0; i < w.terrain.land.H.length; i++) {
    w.terrain.land.H[i] = 3 + 9 * Math.sin(i * 1.7) ** 2;
    w.terrain.land.G[i] = i % GROUND_IDS.length;
  }
  put(w, 'hut', 30, 0);
  const s = clone(w.save()),
    back = World.load(clean(clone(s)));
  assert.ok(s.own.h.length > 5000);
  for (let i = 0; i < w.terrain.land.H.length; i++) {
    n = Math.max(n, Math.abs(back.terrain.land.H[i] - w.terrain.land.H[i]));
    assert.equal(back.terrain.land.G[i], w.terrain.land.G[i]);
  }
  assert.ok(n < 0.3, `${n}`);
  const home = clean(clone(back.sail('home').save()));
  assert.ok(
    World.load(home)
      .sail('own')
      .terrain.land.H.every((h, i) => Math.abs(h - w.terrain.land.H[i]) < 0.5),
  );
  assert.ok(clean({ h: 'a'.repeat(900), name: 'b'.repeat(900) }).name.length <= 400);
  assert.ok(!clean({ h: '<b>'.repeat(300) }).h.includes('<'));
});
test('every miracle can be cast on the Unmade Isle, where there are no villages', () => {
  for (const m of Object.keys(MIRACLES)) {
    const w = own();
    w.s.god.skills[m] = true;
    w.s.god.wonder = 300;
    castMiracle(w, 'god', m, 12, 8);
    run(w, 12);
    w.s.god.skills.echo = true;
    castMiracle(w, 'god', 'echo', 14, 4);
    run(w, 12);
    castMiracle(w, 'creature', m, 6, 9);
    run(w, 3);
    assert.ok(World.load(clone(w.save())), m);
  }
});
test('shaping is gentle: a tap makes a small hill, and rubbing out bumps never sinks dry land', () => {
  const w = own(),
    hold = (tool, x, z, secs, r = 8) => {
      beginStroke(w, tool, x, z);
      for (let t = 0; t < secs; t += 1 / 30) {
        w.step(1 / 30);
        work(w, tool, x, z, r, 1 / 30);
      }
    };
  const a = w.h(34, 0);
  hold('raise', 34, 0, 0.25);
  assert.ok(w.h(34, 0) - a < 1.2, `${w.h(34, 0) - a}`);
  hold('raise', 34, 0, 2.5);
  assert.ok(w.h(34, 0) - a > 6);
  hold('raise', 80, 60, 3, 5);
  const top = w.h(80, 60);
  assert.ok(top > 1);
  hold('smooth', 80, 60, 12, 15);
  assert.ok(w.h(80, 60) > 0.3, `${w.h(80, 60)}`);
});
test('your creature gets out from under your hand while you shape', () => {
  const w = own(),
    c = w.s.creature;
  Object.assign(c, { x: 30, z: 10, plan: null, order: null, anim: 'idle', hold: null });
  beginStroke(w, 'raise', 30, 10);
  for (let t = 0; t < 5; t += 1 / 30) {
    work(w, 'raise', 30, 10, 8, 1 / 60);
    w.step(1 / 30);
  }
  assert.ok(Math.hypot(c.x - 30, c.z - 10) > 8 + c.size, `${Math.hypot(c.x - 30, c.z - 10)}`);
});
test('Posset’s hints start with what is still missing, and the save remembers which were given', () => {
  const w = own();
  w.best = { doorling: { n: 1, ok: [true, false], x: 0, z: 0 } };
  assert.equal(askAbout(w, 'doorling'), WILD.doorling.like[1]);
  assert.deepEqual(told(World.load(clone(w.save())).s.own, 'doorling'), [1]);
  assert.equal(askAbout(w, 'doorling'), WILD.doorling.like[0]);
  assert.equal(askAbout(w, 'doorling'), null);
});
test('an open door can be clicked through a creature standing in front of it', () => {
  const w = World.load(state(old())),
    D = w.s.spots.door,
    c = w.s.creature,
    y = w.h(D.x, D.z) + 2.4,
    a = D.ry,
    o = { x: D.x + Math.sin(a) * 30, y: y + 6, z: D.z + Math.cos(a) * 30 },
    L = Math.hypot(30, 6),
    d = [(D.x - o.x) / L, -6 / L, (D.z - o.z) / L];
  Object.assign(c, { x: D.x + Math.sin(a) * 4, z: D.z + Math.cos(a) * 4 });
  c.y = w.h(c.x, c.z);
  D.open = true;
  assert.equal(w.pick(o.x, o.y, o.z, ...d).hit.type, 'door');
  D.open = false;
  assert.equal(w.pick(o.x, o.y, o.z, ...d).hit.type, 'creature');
});
test('a cottage keeps its color when it is moved, saved and opened', () => {
  const w = own();
  w.s.own.deco = [
    { k: 'hut', x: 30, z: 4, ry: 0, hue: 17 },
    { k: 'hut', x: 40, z: 4, ry: 0, hue: 'x' },
  ];
  const d = World.load(clone(w.save())).s.own.deco;
  assert.equal(hutHue(d[0]), 17);
  assert.equal(d[1].hue, undefined);
});
