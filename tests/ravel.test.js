// The Long Ravel: every floor can be undone, each one is harder than the last few, prizes come once, hints come back, and no save file breaks it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { KNOTS, KINDS, TOP, newKnot, turned } from '../js/sim/knots.js';
import { POOL } from '../js/sim/raveldata.js';
import {
  FLOORS,
  LANDING,
  HINTS,
  REST,
  PRIZES,
  PRIZE_AT,
  floorKnots,
  theKnot,
  stretch,
  isLanding,
  payOf,
  roomFor,
  newRavel,
  ravelOpen,
  canVisit,
  goldCount,
  useHint,
  wasHelped,
  restHints,
  floorDone,
  doorDone,
  keepPlace,
  replay,
  tidyRavel,
  prizeDeco,
} from '../js/sim/ravel.js';
import { World, SAVE_VERSION } from '../js/sim/world.js';
import { ISLES } from '../js/sim/isles.js';
import { hasDeco, undoKnot, giftFrom, DECO } from '../js/sim/unmade.js';
import { FINERY } from '../js/sim/growth.js';
import { PAINTS, paints, paint } from '../js/sim/play.js';
import { HANDWEAR, earned } from '../js/sim/handwear.js';
import { MIRACLES } from '../js/sim/miracles.js';
import { tally, extras, stepEver } from '../js/sim/tally.js';
import { clean } from '../js/store.js';
import { RAVEL_NOTES, DEEP_NOTES } from '../js/talk.js';
import { measure, middle } from '../tools/knotplayers.mjs';

const clone = (o) => JSON.parse(JSON.stringify(o)),
  file = (f) => JSON.parse(readFileSync(new URL(`./saves/${f}`, import.meta.url), 'utf8')),
  raw = (f) => {
    const o = file(f);
    return o.slot?.state || o.state || o;
  };
const open = () => {
  const w = World.load(raw('v5-tide.json'));
  w.s.ravel = newRavel();
  for (const k of ['home1', 'home2', 'home3']) w.s.knots[k] = { n: 0 };
  return w;
};
const undoes = (d, name) => {
  const F = KINDS[d.f],
    s = F.start(d);
  assert.ok(!F.done(d, s), `${name} starts undone`);
  const a = F.solve(d, s);
  assert.ok(a?.length, `${name} has no answer`);
  for (const m of a) assert.ok(F.play(d, s, m), `${name}: a hint that can't be done`);
  assert.ok(F.done(d, s), `${name} isn't undone by its own hints`);
  return a;
};

test('every level of every kind can be made, and undone by its own hints', () => {
  for (const kind in KINDS)
    for (let lv = 0; lv <= TOP; lv++) {
      const d = newKnot(kind, lv, 31 + lv);
      assert.ok(d, `${kind} ${lv}`);
      assert.equal(d.f, kind);
      undoes(clone(d), `${kind} ${lv}`);
      assert.deepEqual(clone(d), clone(newKnot(kind, lv, 31 + lv)));
    }
});
test('every Knot in the Ravel can be undone, whichever way round it’s turned', () => {
  for (const kind in POOL)
    for (const lv in POOL[kind])
      POOL[kind][lv].forEach((d, i) => {
        const was = JSON.stringify(d);
        undoes(d, `${kind} ${lv} #${i}`);
        undoes(turned(d, 1 + (i % 7)), `${kind} ${lv} #${i} turned`);
        assert.equal(JSON.stringify(d), was, 'playing it changed the puzzle itself');
      });
});
test('each level is harder than the one before, for somebody who doesn’t think ahead', () => {
  // Bells flatten out toward the bottom: there are only so many ways eleven of them can stand.
  for (const kind in KINDS) {
    const most = 6000,
      all = [];
    for (let lv = 3; lv <= TOP; lv++) {
      const some = POOL[kind][lv].filter((_, i, P) => i % Math.ceil(P.length / 6) === 0),
        goes = Math.round((kind === 'shade' ? (lv < 7 ? 160 : 20) : kind === 'bells' ? 150 : 40) / some.length);
      all.push(
        middle(
          some.flatMap((d, i) =>
            [...Array(goes).keys()].map((g) => measure(d, { goes: 1, most, seed: lv * 1000 + i * 50 + g }).toil),
          ),
        ),
      );
    }
    all.forEach((t, i) => {
      if (i)
        assert.ok(
          t > all[i - 1] || t === most,
          `${kind}: level ${i + 3} isn't harder than the one before (${all.join(', ')})`,
        );
      if (i > 1)
        assert.ok(
          t > all[i - 2] * 1.25 || t === most,
          `${kind}: level ${i + 3} doesn't climb much (${all.join(', ')})`,
        );
    });
    assert.ok(all[6] > all[0] * 6, `${kind} doesn't climb far: ${all.join(', ')}`);
  }
});
test('hints come quickly, even from the middle of a mess', () => {
  let x = 9;
  const r = (n) => {
      x = (x * 1103515245 + 12345) & 0x7fffffff;
      return (x >> 16) % n;
    },
    any = {
      glimmer: (d) => r(d.w * d.h),
      runnel: (d) => r(d.w * d.h),
      bells: (d) => r(d.s.length),
      slide: () => r(4),
      stitch: (d) => r(d.w * d.h),
      shade: (d) => [r(d.n * d.n), r(3) ? 1 : -1],
      mobile: (d) => [r(d.w.length), r(d.w.length + 1) - 1],
    };
  for (const kind in POOL)
    for (const lv of [7, 8, 9])
      POOL[kind][lv].slice(-3).forEach((d, i) => {
        const F = KINDS[kind],
          s = F.start(d);
        for (let n = 0; n < 60 && !F.done(d, s); n++) {
          const was = clone(s);
          F.play(d, s, any[kind](d));
          if (F.done(d, s)) Object.assign(s, was);
        }
        const t = performance.now(),
          a = F.solve(d, s),
          ms = performance.now() - t;
        assert.ok(ms < 2500, `${kind} ${lv} took ${ms} ms`);
        if (a) {
          for (const m of a) assert.ok(F.play(d, s, m), `${kind} ${lv}: bad hint`);
          assert.ok(F.done(d, s), `${kind} ${lv} #${i}`);
        }
      });
});
test('thirty-two floors, two different Knots on each, none of them twice, and never an easier level than the floor above', () => {
  const seen = new Set(Object.values(KNOTS).map((k) => JSON.stringify(k.def)));
  assert.equal(seen.size, 21);
  const was = {};
  let lv = 0;
  for (let f = 1; f <= FLOORS; f++) {
    const two = floorKnots(f);
    assert.equal(two.length, 2);
    assert.notEqual(two[0].kind, two[1].kind, `floor ${f}`);
    for (const K of two) {
      assert.ok(K.def, K.key);
      assert.equal(K.def.f, K.kind);
      assert.ok(K.lv >= (was[K.kind] || 3), `floor ${f}`);
      lv = was[K.kind] = K.lv;
      const j = JSON.stringify(K.def);
      assert.ok(!seen.has(j), `${K.key} turns up twice`);
      seen.add(j);
      assert.equal(theKnot(K.key).def, K.def);
    }
    assert.ok(stretch(f));
    assert.ok(RAVEL_NOTES[f - 1].length > 10);
  }
  assert.equal(RAVEL_NOTES.length, FLOORS);
  assert.equal(lv, TOP);
  for (let f = 1; f < FLOORS - 3; f += LANDING)
    assert.equal(
      new Set([0, 1, 2, 3].flatMap((i) => floorKnots(f + i).map((k) => k.kind))).size,
      7,
      `every kind by the landing on ${f + 3}`,
    );
});
test('it goes on for ever after that, and every floor can still be undone', () => {
  for (const f of [33, 34, 35, 36, 50, 77, 100, 333, 1000, 9998]) for (const K of floorKnots(f)) undoes(K.def, K.key);
  for (const bad of ['0a', '12c', '', 'constructor', '__proto__', '99999a', '-1a', '1.5a'])
    assert.equal(theKnot(bad), null, bad);
  assert.ok(DEEP_NOTES.every((t) => t.length > 5));
  assert.equal(stretch(33), 'Below the End');
  let same = 0;
  for (let f = 33; f < 60; f++)
    if (JSON.stringify(floorKnots(f)[0].def) === JSON.stringify(floorKnots(f + 1)[0].def)) same++;
  assert.equal(same, 0);
});

test('the rope shows once all three on any one island are undone, and not before', () => {
  for (const isle in ISLES) {
    const s = { knots: {}, ravel: newRavel() };
    assert.ok(!ravelOpen(s));
    s.knots = Object.fromEntries(
      Object.keys(KNOTS)
        .filter((k) => KNOTS[k].isle === isle)
        .slice(0, 2)
        .map((k) => [k, { n: 1 }]),
    );
    assert.ok(!ravelOpen(s));
    s.knots[`${isle}3`] = { n: 1 };
    assert.ok(ravelOpen(s), isle);
  }
});
test('going all the way down: every prize is given, once, on its own floor, and nothing touches the creature’s alignment', () => {
  const w = open(),
    s = w.s,
    a = s.creature.align,
    g = s.god.align,
    got = [];
  s.paints = [];
  s.bag = [];
  s.shelf = [];
  let most = 0;
  w.on('ravel', (e) => {
    if (e.prize) got.push(e.f);
  });
  for (let f = 1; f <= FLOORS; f++) {
    assert.deepEqual(floorDone(w, f + 1, true), { fresh: false, gold: false }, 'no skipping');
    assert.ok(canVisit(s, f) && !canVisit(s, f + 1));
    const P = PRIZES[f],
      have = JSON.stringify([s.paints, s.bag, prizeDeco(s)]),
      r = floorDone(w, f, f % 2 === 1);
    assert.ok(r.fresh);
    assert.equal(s.ravel.n, f);
    assert.equal(!!P, isLanding(f), 'a prize on every landing and nowhere else');
    assert.equal(r.prize, P || null);
    assert.equal(r.room, payOf(f).room);
    assert.ok(r.room > 0);
    if (P) {
      assert.notEqual(JSON.stringify([s.paints, s.bag, prizeDeco(s)]), have);
      if (P.paint) assert.ok(PAINTS[P.paint] && paints(s).includes(P.paint) && paint(w, P.paint, 2));
      if (P.finery) assert.ok(FINERY[P.finery] && s.bag.includes(P.finery));
      if (P.deco) assert.ok(DECO[P.deco] && hasDeco(s, P.deco) && giftFrom(P.deco).floor === f);
      assert.ok(r.room > most, 'each landing pays better than the last');
      most = r.room;
      assert.ok(r.shells.length);
    }
    const after = clone([s.paints, s.bag, s.ravel.n, s.ravel.hints]),
      again = floorDone(w, f, f % 2 === 1);
    assert.ok(!again.fresh && !again.gold && !again.room && !again.prize);
    assert.deepEqual(clone([s.paints, s.bag, s.ravel.n, s.ravel.hints]), after);
  }
  assert.deepEqual(got, PRIZE_AT);
  assert.equal(PRIZE_AT.at(-1), FLOORS);
  assert.equal(s.ravel.gold.length, FLOORS / 2);
  assert.equal(s.creature.align, a);
  assert.equal(s.god.align, g);
  for (let f = 33; f <= 45; f++) {
    const r = floorDone(w, f, true);
    assert.ok(r.fresh && r.room > 0 && !r.prize);
  }
  assert.ok(HANDWEAR.candle.got(s));
});
test('every floor pays what it says it does, and keeps paying it, even to somebody who’s full of Wonder and never spends any', () => {
  for (const f of ['v5-tide.json', 'v1-won.json', 'v4-snow.json']) {
    const w = World.load(raw(f)),
      s = w.s;
    for (const k of ['home1', 'home2', 'home3']) s.knots[k] = { n: 0 };
    const on = () => {
      for (let i = 0; i < 20; i++) w.step(1 / 20);
    };
    s.god.wonder = 1e6;
    on();
    const base = s.god.max;
    assert.equal(Math.round(s.god.wonder), base, 'full to begin with');
    for (let n = 1; n <= 44; n++) {
      const was = s.god.max,
        r = floorDone(w, n, false);
      assert.equal(s.god.max, was + r.room);
      on();
      assert.equal(s.god.max, was + r.room, `floor ${n} took it back`);
      assert.ok(s.god.wonder > was, `floor ${n} left nothing behind`);
      assert.equal(s.god.max, base + roomFor(s));
    }
    assert.ok(s.things.filter((t) => t.kind === 'whelk').length <= 14, 'the Spire isn’t buried in shells');
    const b = World.load(clone(clean(w.save())));
    for (let i = 0; i < 20; i++) b.step(1 / 20);
    assert.equal(b.s.god.max, s.god.max);
    assert.equal(roomFor({}), 0);
  }
});
test('gold thread is for doing it without a hint, once each, and a second try counts', () => {
  const w = open(),
    s = w.s;
  assert.equal(goldCount(s), 0);
  assert.ok(useHint(s, '1a'));
  assert.ok(wasHelped(s, '1a') && !wasHelped(s, '1b'));
  assert.ok(!floorDone(w, 1, !wasHelped(s, '1a'), '1a').gold);
  assert.ok(!wasHelped(s, '1a'), 'finishing it wipes the slate');
  assert.ok(floorDone(w, 1, true).gold);
  assert.ok(!floorDone(w, 1, true).gold);
  assert.equal(goldCount(s), 1);
  useHint(s, 'home1');
  assert.ok(!doorDone(s, 'home1', false, false));
  assert.ok(doorDone(s, 'home1', true, false));
  assert.ok(!doorDone(s, 'home1', true, false));
  assert.equal(goldCount(s), 2);
  undoKnot(w, 'home1', 12);
  assert.ok(s.knots.home1.gold, 'undoing it again keeps the thread');
  const b = World.load(clone(clean(w.save())));
  assert.equal(goldCount(b.s), 2);
  const list = ['thimble', 'reminder', 'embers'],
    need = [5, 12, 24];
  s.ravel.n = 30;
  for (let i = 0; i < 3; i++) {
    s.ravel.gold = Array.from({ length: need[i] - 2 }, (_, j) => j + 1);
    assert.ok(!earned(s).includes(list[i]));
    s.ravel.gold.push(need[i] - 1);
    assert.ok(earned(s).includes(list[i]), list[i]);
  }
});
test('hints run out, and come back: by trying, by undoing one, and all of them on a landing', () => {
  const w = open(),
    s = w.s,
    R = s.ravel;
  for (let i = 0; i < HINTS; i++) assert.ok(useHint(s, '1a'));
  assert.ok(!useHint(s, '1a'));
  assert.equal(R.hints, 0);
  assert.ok(!restHints(s, REST - 1));
  assert.ok(restHints(s, 2));
  assert.equal(R.hints, 1);
  floorDone(w, 1, false);
  assert.equal(R.hints, 2);
  floorDone(w, 2, false);
  floorDone(w, 3, false);
  assert.equal(R.hints, 4);
  useHint(s, '4a');
  useHint(s, '4a');
  floorDone(w, 4, false);
  assert.equal(R.hints, HINTS);
  for (let i = 0; i < 9; i++) restHints(s, REST);
  assert.equal(R.hints, HINTS, 'never more than five');
});
test('the Knot you were in the middle of is waiting where you left it', () => {
  const w = open(),
    s = w.s;
  for (const f of [1, 2, 3, 4, 5, 6, 7, 21, 27, 28, 29])
    for (const K of floorKnots(f)) {
      s.ravel.n = f;
      const F = KINDS[K.kind],
        q = F.start(K.def),
        all = F.solve(K.def, q),
        some = all.slice(0, all.length >> 1);
      for (const m of some) F.play(K.def, q, m);
      keepPlace(s, K.key, some);
      const b = World.load(clone(clean(w.save()))),
        L = b.s.ravel.left;
      if (!some.length) {
        assert.ok(!L);
        continue;
      }
      assert.equal(L.key, K.key);
      const r = replay(theKnot(L.key).def, L.m);
      assert.deepEqual(clone(r.s), clone(q), K.key);
      assert.equal(r.moves.length, some.length);
    }
  keepPlace(s, '29a', []);
  assert.ok(!s.ravel.left || s.ravel.left.key !== '29a');
  const K = floorKnots(1)[0];
  assert.equal(
    replay(K.def, KINDS[K.kind].solve(K.def, KINDS[K.kind].start(K.def))),
    null,
    'a finished one starts afresh',
  );
  assert.deepEqual(replay(K.def, ['x', null, {}, [1, 2, 3], -5, 1e9]).moves, []);
});

test('nonsense in a save file can’t get anybody further down, or break anything', () => {
  for (const bad of [
    null,
    7,
    'x',
    [],
    {},
    { n: NaN, at: -4, gold: 'all', hints: 1e9, wait: -Infinity, helped: { 0: 'a' }, left: 'home1' },
    {
      n: -5,
      at: 99,
      gold: [1, 2, -1, 1e9, 'x', null],
      hints: -3,
      wait: 'x',
      helped: ['<img>', '__proto__', 7, 'constructor'],
      left: { key: '__proto__', m: [1] },
    },
  ]) {
    const s = { ravel: bad, paints: bad, bag: bad };
    tidyRavel(s);
    const R = s.ravel;
    assert.equal(R.n, 0);
    assert.equal(R.at, 1);
    assert.deepEqual(R.gold, []);
    assert.ok(R.hints >= 0 && R.hints <= HINTS);
    assert.ok(R.wait >= 0 && R.wait <= REST);
    assert.deepEqual(R.helped, []);
    assert.ok(!R.left);
  }
  for (const bad of [null, 7, 'x', {}, [null, '<b>', 'firstknot']]) {
    const s = { ravel: { n: 32, at: 3 }, paints: bad, bag: bad };
    tidyRavel(s);
    assert.ok(
      s.paints.includes('plaits') &&
        s.paints.includes('glowworms') &&
        s.bag.includes('firstknot') &&
        s.bag.includes('deeplamps'),
      'what the landings gave is never lost',
    );
    assert.equal(s.bag.filter((k) => k === 'firstknot').length, 1);
  }
  const s = {
    ravel: {
      n: 1e99,
      at: 1e99,
      gold: Array(20000)
        .fill(0)
        .map((_, i) => i),
      helped: Array(900)
        .fill(0)
        .map((_, i) => `${i + 1}a`),
      left: {
        key: '3a',
        m: Array(5000)
          .fill([1, 2])
          .concat(['<script>', { a: 1 }, [1, 'x']]),
      },
      extra: '<b>',
    },
  };
  tidyRavel(s);
  assert.ok(s.ravel.n < 10000 && s.ravel.at <= s.ravel.n + 1);
  assert.ok(s.ravel.gold.length <= 4000 && s.ravel.helped.length <= 60 && s.ravel.left.m.length <= 800);
  assert.ok(!('extra' in s.ravel));
  assert.ok(floorKnots(s.ravel.n + 1)[0].def);
  assert.ok(JSON.stringify(s.ravel).length < 40000);
  const w = open(),
    o = w.save();
  o.ravel = { n: 3, at: 2, gold: [1, 9], hints: 2, wait: 10, helped: ['4a', '9b'], left: { key: '9a', m: [1] } };
  o.knots.home1 = { n: 1e308, gold: 'yes' };
  const b = World.load(clone(clean(o)));
  assert.deepEqual(b.s.ravel, { n: 3, at: 2, gold: [1], hints: 2, wait: 10, helped: ['4a'] });
  assert.ok(Number.isFinite(b.s.knots.home1.n));
  assert.ok(!b.s.knots.home1.gold || b.s.knots.home1.gold === true);
  for (let i = 0; i < 30; i++) b.step(1 / 30);
});
test('a save from before the Ravel keeps every Knot it had undone, forgets how many moves they took, and starts at the top', () => {
  const was = raw('v5-tide.json'),
    w = World.load(clone(was));
  assert.equal(was.v, 5);
  assert.equal(w.s.v, SAVE_VERSION);
  assert.deepEqual(Object.keys(w.s.knots).sort(), Object.keys(was.knots).sort());
  assert.ok(Object.values(w.s.knots).every((k) => k.n === 0 && !k.gold));
  assert.deepEqual(w.s.ravel, newRavel());
  assert.ok(ravelOpen(w.s), 'all three at home were done');
  assert.deepEqual(
    w.s.own.deco.map((d) => d.k),
    was.own.deco.map((d) => d.k),
  );
  w.s.knots.home1.n = 21;
  const again = World.load(clone(w.save()));
  assert.equal(again.s.knots.home1.n, 21, 'only the once');
});
test('nobody’s percentage has moved, and going down the Ravel never moves it', () => {
  const WAS = {
    'v1-egg.json': [3, 242, 1],
    'v1-lesson.json': [3, 242, 1],
    'v1-pim.json': [3, 242, 1],
    'v1-won-unseen.json': [9, 242, 3],
    'v1-won.json': [9, 242, 3],
    'v2-ember.json': [11, 242, 4],
    'v4-snow.json': [15, 242, 6],
    'v5-tide.json': [22, 242, 9],
    'v6-tide.json': [22, 242, 9],
  };
  for (const f of readdirSync(new URL('./saves/', import.meta.url))) {
    const t = tally(World.load(raw(f)).s);
    if (WAS[f]) assert.deepEqual([t.n, t.of, t.pct], WAS[f], f);
    assert.equal(t.of, 242, f);
  }
  let w = World.load(raw('v5-tide.json'));
  for (const id of Object.keys(ISLES)) {
    if (w.s.isle !== id) w = w.sail(id);
    const q = w.s;
    for (const v of q.villages) Object.assign(v, { faithful: true, love: 90 });
    for (const t of ISLES[id].tales.slice(0, 2)) q.wishes.done[t] = 1;
    for (const g of q.shells) g.found = true;
    for (const g of q.glyphs) g.found = true;
    q.spots.door.open = true;
    stepEver(w, 9);
  }
  for (const m in MIRACLES) w.s.god.skills[m] = true;
  for (const k in KNOTS) w.s.knots[k] = { n: 9 };
  w.s.bag = Object.keys(FINERY)
    .filter((k) => !FINERY[k].deep)
    .slice(0, 7);
  const t = tally(w.s);
  assert.deepEqual([t.n, t.of, t.pct], [120, 242, 49], 'a game well on its way, as the last version counted it');
  const E = () => Object.fromEntries(extras(w.s).map((e) => [e.id, e.n]));
  assert.equal(E().ravel, 0);
  for (let f = 1; f <= 40; f++) floorDone(w, f, true);
  const u = tally(w.s);
  assert.deepEqual([u.n, u.of, u.pct], [120, 242, 49]);
  assert.equal(E().ravel, 32);
  assert.equal(E().gold, 40);
});
