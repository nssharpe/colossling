// The puzzle screen itself: what it opens at, what it says you won, and what the keys do. One test for each mistake the review found.
import test from 'node:test';
import assert from 'node:assert/strict';
import { game, room } from './lib/knotpage.js';
import { World } from '../js/sim/world.js';
import { KINDS, KNOTS, TOP } from '../js/sim/knots.js';
import { floorKnots, floorDone, goldCount, keepPlace, PRIZES, FLOORS } from '../js/sim/ravel.js';
import { clean } from '../js/store.js';

const again = (w) => World.load(clean(JSON.parse(JSON.stringify(w.save())))),
  at = (n) => {
    const w = game();
    w.s.ravel.n = n;
    w.s.ravel.at = Math.max(1, n);
    return w;
  };

test('the way down goes to the floor it says, not the one you just finished', () => {
  const w = game(),
    { k, solve, text } = room(w);
  k.enter('door');
  assert.match(text(), /Down the Long Ravel, floor 1/);
  k.act('down');
  assert.equal(k.at.f, 1);
  solve();
  assert.equal(w.s.ravel.n, 1);
  k.act('up');
  if (k.run.done) k.act('again');
  assert.match(text(), /Down the Long Ravel, floor 2/);
  k.act('down');
  assert.equal(k.at.f, 2);
  k.leave();
  const b = again(w),
    r = room(b);
  r.k.enter('ravel');
  assert.equal(r.k.at.f, 2, 'and the same after a reload');
  const c = at(6),
    q = room(c);
  q.k.enter('ravel');
  q.k.act('floor', '3');
  q.step();
  q.rest();
  q.k.leave();
  const d = room(again(c));
  d.k.enter('door');
  if (!d.k.run.done) assert.match(d.text(), /Down the Long Ravel, floor 3/, 'half way through an old one, it says so');
  d.k.act('down');
  assert.equal(d.k.at.f, 3);
  assert.equal(d.k.run.n, 1);
});
test('the box of tangles never gets easier as you go down', () => {
  let was = 0;
  for (let n = 0; n <= FLOORS + 3; n++) {
    const { k } = room(at(n));
    k.enter('box');
    const m = k.most();
    assert.ok(m >= was, `after ${n} floors it drops from ${was} to ${m}`);
    was = m;
  }
  assert.equal(was, TOP);
});
test('a landing always says what it gave you, even if you tried to go somewhere else first', () => {
  let tried = 0;
  for (const f of Object.keys(PRIZES).map(Number)) {
    const [x] = floorKnots(f).filter((q) => q.kind === 'slide');
    if (!x) continue;
    tried++;
    const other = floorKnots(f).find((q) => q !== x).key;
    for (const how of ['rope', 'out']) {
      const w = at(f - 1),
        { k, step, rest, text } = room(w);
      k.enter('ravel');
      k.act('rope', x.key);
      while (!k.run.done) {
        step();
        if (!k.run.done) rest();
      }
      assert.ok(k.view.stage.busy, 'still sliding');
      if (how === 'rope') {
        k.act('rope', other);
        assert.equal(k.id, x.key);
        rest();
      } else {
        k.leave();
        k.enter('ravel');
      }
      assert.ok(text().includes(PRIZES[f].name) && /come undone/.test(text()), `${f} ${how}: ${text().slice(0, 200)}`);
    }
  }
  assert.ok(tried, 'there’s a slide on a landing');
});
test('going back to a floor says how that one went, not the last one', () => {
  const w = game(),
    { k, solve, text } = room(w);
  k.enter('ravel');
  k.hint();
  solve();
  assert.match(text(), /with a little help/);
  k.act('floor', '2');
  solve();
  assert.match(text(), /gold thread\s*\. That’s 1/);
  k.act('floor', '1');
  assert.match(text(), /with a little help/);
  assert.doesNotMatch(text(), /so it left you/);
  k.act('floor', '2');
  assert.match(text(), /so it left you/);
});
test('a hint on one rope isn’t forgotten when the other comes undone', () => {
  const w = game(),
    { k, solve, step, rest } = room(w);
  k.enter('ravel');
  k.hint();
  step();
  rest();
  k.act('rope', '1b');
  k.hint();
  solve();
  assert.equal(goldCount(w.s), 0);
  k.act('rope', '1a');
  solve();
  assert.equal(goldCount(w.s), 0, 'no gold for that');
  k.act('again');
  solve();
  assert.equal(goldCount(w.s), 1, 'but a clean go earns it');
});
test('a door Knot you were half way through is the one the door opens at', () => {
  const w = game(),
    { k, step, rest } = room(w),
    third = Object.keys(KNOTS).filter((id) => KNOTS[id].isle === w.s.isle)[2];
  k.enter('door');
  k.act('pick', third);
  for (let i = 0; i < 3; i++) {
    step();
    rest();
  }
  const was = JSON.stringify(k.s);
  k.leave();
  const r = room(again(w));
  r.k.enter('door');
  assert.equal(r.k.id, third);
  assert.equal(JSON.stringify(r.k.s), was);
});
test('a very long go keeps its place instead of losing it', () => {
  const w = game(),
    s = w.s,
    m = Array(801).fill(0);
  keepPlace(s, '1a', m.slice(0, 800));
  keepPlace(s, '1a', m);
  assert.equal(s.ravel.left.m.length, 800);
  keepPlace(s, '1b', m);
  assert.deepEqual([s.ravel.left.key, s.ravel.left.m.length], ['1b', 800]);
  keepPlace(s, '1b', []);
  assert.ok(!s.ravel.left);
});
test('arrow keys on the stitching never jump round the edge, or unpick more than one peg', () => {
  let edges = 0,
    backs = 0;
  for (let f = 1; f <= 20; f++)
    for (const x of floorKnots(f)) {
      if (x.kind !== 'stitch') continue;
      const { k, sounds } = room(at(f)),
        F = KINDS.stitch;
      k.enter('ravel');
      k.act('rope', x.key);
      const press = (code) => k.key({ code, preventDefault() {} });
      for (const m of F.solve(k.def, k.s)) {
        k.move(m);
        if (k.run.done) break;
        const p = k.s.p,
          w = k.def.w,
          here = p.at(-1),
          was = p.length;
        for (const [code, by, edge] of [
          ['ArrowRight', 1, here % w === w - 1],
          ['ArrowLeft', -1, here % w === 0],
          ['ArrowDown', w, false],
          ['ArrowUp', -w, false],
        ]) {
          const n = p.indexOf(here + by);
          if (!edge && (n < 0 || n === was - 2)) continue;
          edge ? edges++ : backs++;
          press(code);
          assert.equal(k.s.p.length, was, `${x.key} ${code} at ${here}`);
          assert.equal(sounds.at(-1), 'nope');
        }
      }
    }
  assert.ok(edges > 20 && backs > 20);
});
test('opening an old door never takes Wonder away', () => {
  const w = game(),
    D = w.s.spots.door;
  for (let f = 1; f <= 32; f++) floorDone(w, f, false);
  Object.assign(D, { open: false });
  D.spots.forEach((p) => {
    p.lit = true;
  });
  w.s.god.wonder = w.s.god.max = 520;
  for (let i = 0; i < 40 && !D.open; i++) w.step(1 / 20);
  assert.ok(D.open);
  assert.ok(w.s.god.wonder > 300, `${w.s.god.wonder}`);
});
