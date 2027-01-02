// Grown ones at home: how they settle in, what they want out of life, what you can do together, and visits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../js/sim/world.js';
import { callCreature } from '../js/sim/creature.js';
import { dist2 } from '../js/util.js';
import { TRICKS, TRICK_IDS, family, favorite } from '../js/sim/little.js';
import { WANTS, WANT_IDS } from '../js/sim/wants.js';
import * as kin from '../js/sim/kin.js';
import { startTrial } from '../js/sim/trials.js';
import { startAt } from '../tools/pace.mjs';

const copy = (o) => JSON.parse(JSON.stringify(o)),
  kept = {};
const KIN = {
  name: 'Zub',
  species: 'owlmoth',
  align: 0.5,
  size: 1.6,
  day: 2,
  from: 1,
  paint: null,
  like: { water: 0.8 },
};
// An island that's been won, with somebody grown up living on it.
function home(isle = 'sand', K = {}, seed = 7) {
  const key = isle + seed;
  kept[key] ||= JSON.stringify(startAt(isle, 'brambuck', seed).save());
  const s = JSON.parse(kept[key]);
  s.wishes.lesson = 7;
  s.whelkIn = 1e9;
  s.won = { t: 1, seen: true };
  s.little = { st: 'rest', t: 1e6, n: 0, kin: [{ ...KIN, isle, ...K }] };
  Object.assign(s.god.skills, { rain: true, lantern: true });
  const w = World.load(s);
  Object.assign(w.s.creature, { energy: 1, hunger: 0.1, size: 5, name: 'Bram' });
  return hush(w);
}
function hush(w) {
  if (w.s.titan) Object.assign(w.s.titan, { age: -1e6, st: 'sleep' });
  w.s.peril = { t: 1e6, n: 0, stopped: 0, passed: 0 };
  if (w.s.rival) w.s.rival.t = 1e6;
  return w;
}
const run = (w, sec, until) => {
  for (let i = 0; i < sec * 20; i++) {
    w.step(0.05);
    if (until?.()) return (i + 1) / 20;
  }
  return until ? Infinity : sec;
};
const listen = (w) => {
  const got = [];
  w.on('little', (e) => got.push(e));
  return got;
};
// Your hand, held still over a spot, or moved to one in a hurry.
const hover = (w, x, z) => Object.assign(w.hand, { x, z, y: w.h(x, z) + 2, vx: 0, vz: 0 });
const noon = (w) => (w.s.sun = (0.5 - 0.32) * 360 - w.s.t);
// Picks something up, carries it over, and lets go of it with the real hand. `push`: which way it's thrown, and how fast.
const drop = (w, kind, x, z, push) => {
  const h = w.hand,
    e =
      kind === 'folk'
        ? w.s.folk.find((f) => f.mode === 'walk')
        : w.s.things.find((t) => t.kind === kind && t.mode === 'rest' && kind === 'woollop' && !t.pen) ||
          w.addThing(kind, x, z, { size: 1, amount: 5, type: 1 });
  e.mode = 'held';
  Object.assign(h, { hold: e.id, far: 9, x, z, y: Math.max(0, w.h(x, z)) + 3, vx: push?.[0] || 0, vz: push?.[1] || 0 });
  Object.assign(e, { x, z, y: h.y - 1 });
  w.release();
  Object.assign(h, { vx: 0, vz: 0 });
  run(w, 12, () => e.mode !== 'fly' || !w.get(e.id));
  return e;
};
// Everything the small ones must leave alone.
const rest = (w) => {
  const s = w.s,
    c = s.creature;
  return copy([
    s.god.align,
    c.align,
    c.mind,
    s.villages.map((v) => [v.love, v.fear, v.seen]),
    s.wishes.deeds || [],
    s.wishes.tally || null,
  ]);
};
// Does whatever it's waiting for, once, going the way it's told to.
function help(w, side) {
  const who = w.little.kin,
    { b, L: K } = who,
    o = kin.current(w, K).find((p) => !p.side || p.side === side),
    on = o.on,
    c = w.s.creature,
    S = w.isle.spire;
  const what = Object.keys(on)[0];
  if (what === 'land') {
    const kinds = on.land,
      kind = kinds[o.differ ? K.want[2] : 0];
    // From a good way off at the Spire or down on the beach, and your hand stays there.
    const beach = w.ashore(b.x * 9, b.z * 9),
      out = Math.hypot(beach.x, beach.z),
      far = { x: b.x + 26, z: b.z + 3 };
    const before = rest(w);
    if (on.by === 'spire') drop(w, kind, S.x + 20, S.z, [-24, 0]);
    else if (on.by === 'sea') drop(w, kind, beach.x, beach.z, [(beach.x / out) * 40, (beach.z / out) * 40]);
    else if (on.hard) drop(w, kind, far.x, far.z, [-22, 0]);
    else drop(w, kind, b.x + 3, b.z + 2);
    if (kind !== 'folk') assert.deepEqual(rest(w), before, `${K.name}’s ${kind} is nobody else’s business`);
  } else if (what === 'cast') w.cast('god', on.cast[0], b.x, b.z);
  else if (what === 'night') w.s.sun = (0.85 - 0.32) * 360 - w.s.t;
  else if (what === 'big') callCreature(w, b.x + 1, b.z + 1);
  else if (what === 'stroke') for (let i = 0; i < 40; i++) kin.strokeKin(w, who, 0.05);
  else if (what === 'rub') for (let i = 0; i < 40; i++) kin.strokeBig(w, 0.05);
  else if (what === 'tap') run(w, 8, () => (!on.pose || b.w?.pose === on.pose) && kin.tapKin(w, who));
  else if (what === 'flick') {
    if (on.to === 'big') {
      callCreature(w, b.x + 14, b.z);
      run(w, 60, () => dist2(c.x, c.z, b.x, b.z) < 30);
      kin.flick(w, who, c.x - b.x, c.z - b.z, 0.5);
    } else if (on.to === 'away') kin.flick(w, who, b.x - c.x, b.z - c.z, 1);
    else {
      if (WANTS[K.want[0]].sleeps) run(w, 8);
      kin.flick(w, who, 1, 0.3, 0.4);
    }
  } else if (what === 'still') hover(w, b.x + 2, b.z);
  else if (what === 'gone') hover(w, b.x + 40, b.z);
  else if (what === 'snatch') {
    hover(w, b.x + 4, b.z + 2);
    if (WANTS[K.want[0]].roars) run(w, 9, () => b.w?.boo > 0);
    else run(w, 4);
    Object.assign(w.hand, { x: b.x + 22, vx: 40 });
    w.step(0.05);
    hover(w, b.x + 12, b.z);
  }
}
// Sees one of them right through. Says how long it took, and what was said.
function settle(w, side, most = 30) {
  const got = listen(w),
    who = w.little.kin;
  let t = 0;
  for (let i = 0; i < most && !got.some((e) => e.st === 'got'); i++) {
    if (!who.L.want || !who.b.w) t += run(w, 40, () => who.L.want && who.b.w && !who.b.act);
    else {
      help(w, side);
      t += run(w, 1);
      t += run(
        w,
        55,
        () =>
          got.some((e) => e.st === 'got') ||
          (who.b.w &&
            !who.b.act &&
            !who.b.fly &&
            !(who.b.w.still > 0) &&
            !(who.b.w.gone > 0) &&
            !w.s.creature.order?.t &&
            w.s.creature.anim !== 'walk'),
      );
    }
    hover(w, who.b.x + 8, who.b.z + 8);
  }
  return { got, t, end: got.find((e) => e.st === 'got') };
}

test('everything a grown one can want can be settled kindly and wickedly, and leaves something behind', () => {
  for (const id of WANT_IDS)
    for (const side of [1, -1]) {
      const w = home('sand', { align: 0, day: 9 });
      noon(w);
      run(w, 1);
      const K = w.s.little.kin[0],
        b = w.little.kin.b;
      b.greet = 0;
      K.want = [id, 0, 0];
      hover(w, b.x + 6, b.z + 6);
      const align = w.s.god.align,
        { end, t, got } = settle(w, side);
      assert.ok(
        end,
        `${id} ${side}: ${JSON.stringify(K.want)} ${got.map((e) => e.st + (e.text ? ` ${e.text}` : '')).join(' | ')}`,
      );
      assert.equal(end.good, side > 0, id);
      assert.deepEqual(K.done, [[id, side]], id);
      assert.ok(Math.abs(K.align - 0.12 * side) < 1e-9, `${id}: only what it is changes`);
      assert.ok(t < 200, `${id} took ${t} s`);
      assert.ok(!got.some((e) => /\{|undefined/.test(e.text || '')), id);
      if (!['rain', 'lantern'].some((m) => JSON.stringify(WANTS[id]).includes(`"${m}"`)))
        assert.equal(w.s.god.align, align, id);
      assert.equal(kin.leftBehind(w, K).length, 1);
    }
});

// ---- settling in ----
test('somebody who moved out before there was any of this has a yard, a job and something it wants', () => {
  for (const isle of ['home', 'ember', 'snow', 'tide', 'sand', 'gloam', 'crown']) {
    const w = home(isle, { day: 1 }),
      got = listen(w),
      K = w.s.little.kin[0];
    assert.equal(K.yard, undefined, 'nothing but what an old save has');
    w.s.t += 1500;
    noon(w);
    run(w, 1);
    const [x, z] = K.yard;
    assert.ok(w.h(x, z) > 0.7, `${isle}: on dry land`);
    for (const b of w.s.buildings) assert.ok(dist2(b.x, b.z, x, z) > kin.ROOM, `${isle}: clear of the houses`);
    for (const g of w.s.glyphs) assert.ok(dist2(g.x, g.z, x, z) > kin.ROOM, `${isle}: clear of the symbols`);
    for (const p of [w.isle.lake, w.isle.crater])
      if (p) assert.ok(dist2(p.x, p.z, x, z) > p.r + kin.ROOM - 1, `${isle}: not on the ice, or in the crater`);
    assert.equal(kin.workOf(K).id, 'garden');
    assert.ok(kin.stageOf(w.s, K) > 0, 'it has been there a while, so it isn’t living in a nest');
    callCreature(w, w.little.kin.b.x + 3, w.little.kin.b.z + 3);
    hover(w, w.little.kin.b.x + 4, w.little.kin.b.z + 4);
    run(w, 90, () => K.want);
    assert.ok(WANTS[K.want?.[0]], `${isle}: ${got.map((e) => e.st)}`);
  }
});
test('what it is and what it likes decide what it does all day, and its yard looks like it', () => {
  const seen = new Set();
  for (const like of ['water', 'berry', 'hug', 'jig', 'kick'])
    for (const align of [0.6, 0, -0.6]) {
      const w = home('sand', { align, like: { [like]: 0.9 } });
      w.step(0.1);
      const J = kin.workOf(w.s.little.kin[0]);
      assert.equal(J.mood, Math.sign(align));
      seen.add(J.title);
      assert.ok(J.text.length > 10);
    }
  assert.equal(seen.size, 15, 'fifteen lines of work');
  // It takes more than a wobble to change a whole yard around.
  const w = home('sand', { align: 0.2 }),
    K = w.s.little.kin[0];
  w.step(0.1);
  K.align = 0.1;
  kin.newKin(w, K);
  assert.equal(kin.workOf(K).mood, 1);
});
test('it goes on growing, up to a good bit over half the big one, and its home grows with it', () => {
  const w = home('sand', { day: 1, size: 1.2 }),
    s = w.s,
    K = s.little.kin[0],
    stages = [],
    sizes = [];
  for (let d = 0; d <= 12; d++) {
    s.t = d * 360;
    stages.push(kin.stageOf(s, K));
    sizes.push(kin.sizeOf(s, K));
  }
  assert.equal(stages[0], 0);
  assert.equal(stages.at(-1), 2, 'time alone gets it a hut');
  for (let i = 1; i < 13; i++) assert.ok(sizes[i] >= sizes[i - 1] && stages[i] >= stages[i - 1]);
  K.plus = 6; // three things it wanted
  assert.equal(kin.stageOf(s, K), 3);
  const share = kin.sizeOf(s, K) / s.creature.size;
  assert.ok(share > 0.55 && share < 0.7, `${share}`);
  s.creature.size = 2; // and it never shrinks, however small the big one is
  assert.ok(kin.sizeOf(s, K) >= 1.2);
  assert.equal(new Set([1, 0, -1].map((m) => kin.homeOf(s, { ...K, mood: m }))).size, 3, 'three different houses');
});
test('a house built on its yard while you were away means it finds somewhere else', () => {
  const w = home('sand');
  w.step(0.1);
  const K = w.s.little.kin[0],
    was = K.yard.slice(),
    b = w.s.buildings.find((o) => o.kind !== 'store');
  Object.assign(b, { x: was[0] + 2, z: was[1] });
  const back = World.load(copy(w.save()));
  back.step(0.1);
  const now = back.s.little.kin[0].yard;
  assert.ok(dist2(now[0], now[1], was[0], was[1]) > kin.ROOM);
  const again = World.load(copy(back.save()));
  again.step(0.1);
  assert.deepEqual(again.s.little.kin[0].yard, now, 'and then it stays put');
});
test('it wants three things, one at a time, with a rest in between, and remembers how each one went', () => {
  const w = home('sand', { align: 0, day: 5 }),
    K = w.s.little.kin[0],
    asked = [];
  for (const side of [1, -1, 1]) {
    noon(w);
    w.step(0.1);
    w.little.kin.b.greet = 0;
    assert.ok(!K.want);
    hover(w, w.little.kin.b.x + 6, w.little.kin.b.z + 6);
    K.next = 0;
    run(w, 60, () => K.want);
    assert.ok(K.want, 'it thinks of something');
    assert.ok(!asked.includes(K.want[0]), 'and never the same thing twice');
    asked.push(K.want[0]);
    const { end } = settle(w, side);
    assert.ok(end, `${asked.at(-1)} ${side}`);
    run(w, 20, () => !w.little.kin.b.act);
    assert.ok(K.done.length === 3 || K.next > w.s.t, 'then it has a rest');
  }
  assert.deepEqual(
    K.done.map((d) => d[1]),
    [1, -1, 1],
  );
  assert.equal(kin.leftBehind(w, K).length, 3);
  K.next = 0;
  run(w, 60);
  assert.ok(!K.want, 'three is all');
});

// ---- together ----
// One that's done saying hello and is standing about.
function free(K = {}, isle = 'sand', seed = 7) {
  const w = home(isle, { next: 1e9, ...K }, seed);
  noon(w);
  w.step(0.1);
  const who = w.little.kin,
    c = w.s.creature;
  who.b.greet = 0;
  who.b.idle = 1e9;
  Object.assign(c, { x: who.b.x + 9, z: who.b.z + 2 });
  c.y = w.h(c.x, c.z);
  hover(w, who.b.x + 5, who.b.z + 5);
  w.step(0.1);
  return { w, who, K: who.L, c };
}
test('call it over, and it comes and stays by your hand', () => {
  const { w, who } = free();
  const p = w.ashore(who.b.x + 30, who.b.z + 10);
  hover(w, p.x, p.z);
  assert.ok(kin.callOver(w, who));
  assert.ok(run(w, 20, () => dist2(who.b.x, who.b.z, w.hand.x, w.hand.z) < 7) < 20);
  run(w, 10);
  assert.ok(dist2(who.b.x, who.b.z, w.hand.x, w.hand.z) < 7);
});
// Picks the ball up and throws it back, the way a hand does.
function pitch(w, who, e) {
  w.grab({ type: 'thing', e });
  w.step(0.05);
  const d = { x: who.b.x - e.x, z: who.b.z - e.z },
    n = Math.hypot(d.x, d.z) || 1;
  Object.assign(w.hand, { vx: (d.x / n) * 30, vz: (d.z / n) * 30 });
  w.release(false);
  Object.assign(e, { vx: d.x * 0.85, vz: d.z * 0.85, vy: 9 });
  hover(w, w.hand.x, w.hand.z);
}
test('catch: it throws the ball to your hand, and it counts the ones it gets', () => {
  const { w, who, K, c } = free();
  const got = listen(w),
    play = copy(w.s.play || {});
  assert.equal(kin.whyNoCatch(w, who), null);
  assert.ok(kin.startCatch(w, who));
  const G = who.b.game;
  let turns = 0;
  for (let i = 0; i < 4000 && turns < 4; i++) {
    w.step(0.05);
    c.plan = null;
    c.think = 5;
    const e = w.get(G.id);
    if (G.st !== 'wait' || e.mode !== 'rest') continue;
    assert.ok(dist2(e.x, e.z, w.hand.x, w.hand.z) < 6, 'it lands beside your hand');
    hover(w, e.x, e.z);
    pitch(w, who, e);
    turns++;
  }
  assert.equal(turns, 4);
  run(w, 5);
  assert.ok(got.filter((e) => e.st === 'caught').length >= 3, `${got.map((e) => e.st)}`);
  assert.ok(K.best >= 3);
  kin.endGame(w, w.little, who);
  assert.equal(who.b.game, null);
  assert.deepEqual(copy(w.s.play || {}).best ?? 0, play.best ?? 0, 'the big one’s own record isn’t touched');
});
test('a practice tussle with it is only practice: nobody counts it but the small one', () => {
  const { w, who, K, c } = free();
  w.s.bouts = { won: 2, lost: 1 };
  const align = [c.align, w.s.god.align, copy(c.mind)];
  assert.equal(kin.whyNoBout(w, who), null);
  assert.ok(kin.startBout(w, who));
  assert.equal(w.s.tussle.foe.name, 'Zub');
  let over = null;
  w.on('tussle', (e) => e.st === 'over' && (over = e));
  run(w, 240, () => over);
  assert.ok(over, 'it ends');
  run(w, 3);
  assert.deepEqual(w.s.bouts, { won: 2, lost: 1 });
  assert.equal(K.bouts[0] + K.bouts[1], over.won === null ? 0 : 1);
  assert.deepEqual([c.align, w.s.god.align, copy(c.mind)], align);
  assert.ok(!who.ring && dist2(who.b.x, who.b.z, c.x, c.z) < 20, 'and there it still is');
});
test('teach it something the big one does, and stroking it is what makes the difference', () => {
  const { w, who, K, c } = free();
  c.did = { dance: 6 };
  assert.ok(kin.lessons(w.s, K).includes('jig'));
  assert.ok(!kin.teach(w, who, 'kick'), 'only what the big one really does');
  const mind = copy([c.mind, c.align, c.did]);
  assert.ok(kin.teach(w, who, 'jig'));
  const got = listen(w);
  run(w, 200, () => {
    if (who.b.lesson?.st === 'after') kin.strokeKin(w, who, 0.05);
    return got.some((e) => e.st === 'taught');
  });
  assert.ok(
    got.some((e) => e.st === 'taught' && e.k === 'jig'),
    `${got.map((e) => e.st)}`,
  );
  assert.ok(K.like.jig > 0.3);
  assert.ok(!kin.lessons(w.s, K).includes('jig'));
  assert.deepEqual(copy([c.mind, c.align, c.did]), mind, 'and the big one learned nothing by showing it');
});
test('a favor a day: something you’ve missed, or a whelk', () => {
  const { w, who } = free();
  assert.deepEqual(kin.favors(w, who), ['show', 'whelk']);
  const got = listen(w),
    had = (w.s.shelf || []).length;
  assert.ok(kin.favor(w, who, 'whelk'));
  assert.ok(run(w, 90, () => got.some((e) => e.st === 'whelk')) < 90);
  assert.equal(w.s.shelf.length, had + 1);
  assert.match(kin.whyNoFavor(w, who), /today/);
  assert.equal(kin.favor(w, who, 'show'), null);
  w.s.t += 361;
  noon(w);
  const o = kin.favor(w, who, 'show');
  assert.ok(o.x !== undefined);
  assert.ok(run(w, 90, () => dist2(who.b.x, who.b.z, o.x, o.z) < 6) < 90, 'it runs over and stands by it');
});
test('nothing starts, and nothing gets any further, in the middle of a fight, a challenge, a storm or a giant', () => {
  const fuss = {
    giant: (w) => (w.s.titan.st = 'walk'),
    storm: (w) => (w.s.peril = { ...w.s.peril, on: { k: 'rain', t: 1e6 }, warned: true }),
    tussle: (w) => (w.s.tussle = { st: 'fight' }),
    challenge: (w) => assert.ok(startTrial(w, w.s.spots.trials[0].id)),
  };
  for (const [name, f] of Object.entries(fuss)) {
    const { w, who, K } = free();
    K.want = ['king', 0, 0];
    run(w, 0.5);
    f(w);
    assert.ok(kin.whyNoCatch(w, who), name);
    for (const no of [
      kin.startCatch(w, who),
      kin.startBout(w, who),
      kin.teach(w, who, 'jig'),
      kin.favor(w, who, 'whelk'),
      kin.callOver(w, who),
      kin.invite(w, 'ember'),
      kin.flick(w, who, 1, 0, 1),
    ])
      assert.ok(!no, name);
    // Just what it was waiting for, either way round.
    for (const kind of ['woollop', 'rock']) {
      const e = w.addThing(kind, who.b.x + 2, who.b.z, { size: 1, type: 1 });
      e.by = 'god';
      assert.equal(kin.kinLand(w, e, false), false, `${name}: a ${kind}`);
    }
    assert.deepEqual(K.want, ['king', 0, 0], name);
    assert.ok(!K.done?.length, name);
  }
});
test('a wish about the Spire or the sea counts from a long way off, with your hand nowhere near', () => {
  for (const [id, side] of [
    ['tall', -1],
    ['sea', 1],
    ['sea', -1],
  ]) {
    const { w, who, K } = free({ align: 0 }, 'sand', 3),
      S = w.isle.spire;
    K.want = [id, 0, 0];
    who.b.w = null;
    const away = w.ashore(-who.b.x * 9, -who.b.z * 9),
      out = Math.hypot(away.x, away.z),
      got = listen(w);
    for (let i = 0; i < 9 && !got.some((e) => e.st === 'got'); i++) {
      if (id === 'tall') drop(w, 'rock', S.x + 20, S.z, [-24, 0]);
      else drop(w, side > 0 ? 'food' : 'rock', away.x, away.z, [(away.x / out) * 40, (away.z / out) * 40]);
      if (!i) assert.ok(dist2(w.hand.x, w.hand.z, who.b.x, who.b.z) > 46, `${id}: too near to prove anything`);
      run(w, 20, () => got.some((e) => e.st === 'got'));
    }
    assert.deepEqual(K.done, [[id, side]], id);
  }
});

// ---- visits ----
const two = (isle = 'sand') => {
  const w = home(isle, { next: 1e9 });
  w.s.little.kin.push({ ...KIN, name: 'Pip', isle: 'ember', align: -0.6, like: { kick: 0.9 } });
  noon(w);
  w.step(0.1);
  return w;
};
test('ask one over: it comes in by the beach, makes itself useful, and goes home with something', () => {
  const w = two(),
    got = listen(w),
    L = w.s.little,
    K = L.kin[1],
    plus = K.plus || 0;
  assert.ok(kin.whyNoVisit(w, 'sand'), 'not the one who lives here');
  assert.ok(kin.whyNoVisit(w, 'tide'), 'nobody lives there');
  assert.ok(kin.invite(w, 'ember'));
  assert.ok(!kin.invite(w, 'ember'), 'once is enough');
  run(w, 30, () => w.little.guest);
  const b = w.little.guest.b;
  assert.ok(b.wade && w.h(b.x, b.z) < 0.5, 'out of the sea');
  assert.ok(run(w, 60, () => !b.wade) < 60);
  assert.ok(run(w, 60, () => got.some((e) => e.st === 'greet' && e.guest)) < 60);
  noon(w);
  run(w, 420, () => !L.guest);
  assert.ok(!L.guest && !w.little.guest, 'gone again');
  assert.ok(got.some((e) => e.st === 'whelk') || got.some((e) => /shelf is full/.test(e.text || '')), 'it helped');
  assert.deepEqual(K.got, ['sand']);
  assert.ok((K.plus || 0) > plus);
});
test('saved in the middle of a visit, it’s still there. Sail off, and it has gone home by itself', () => {
  let w = two();
  kin.invite(w, 'ember');
  run(w, 60);
  const t = w.s.little.guest.t;
  assert.ok(t > 20);
  w = World.load(copy(w.save()));
  hush(w);
  run(w, 1);
  assert.equal(w.little.guest.L.name, 'Pip');
  assert.ok(Math.abs(w.s.little.guest.t - t) < 2);
  // And on to the island it lives on, while it's supposed to be out.
  const on = w.sail('ember');
  hush(on);
  run(on, 2);
  assert.ok(!on.s.little.guest && !on.little.guest);
  assert.equal(on.little.kin.L.name, 'Pip', 'it’s in, when you get there');
  assert.equal(on.s.little.kin.length, 2, 'and there’s only one of it');
  assert.deepEqual(on.s.little.kin[1].got, ['sand']);
});

// ---- saves ----
const LOADED = (isle, i) => ({
  ...KIN,
  name: 'Wilhelmina Snod',
  isle,
  paint: { p: 'spots', c: 2 },
  like: Object.fromEntries(TRICK_IDS.map((k) => [k, 0.5])),
  yard: [10.2, -20.4, 1.57],
  mood: -1,
  job: 'ruler',
  plus: 12.5,
  done: [
    [WANT_IDS[i], 1],
    [WANT_IDS[i + 1], -1],
  ],
  want: [WANT_IDS[i + 2], 0, 0],
  got: ['home', 'ember', 'snow', 'tide', 'sand', 'gloam', 'crown', 'own'].filter((k) => k !== isle),
  bouts: [12, 9],
  best: 31,
  fav: 100,
  next: 200,
  met: { c: 1, b: 1, t: 1, f: 1 },
});
const ISLANDS = ['home', 'ember', 'snow', 'tide', 'sand', 'gloam', 'crown'];
test('seven grown ones with everything they can have are all still there after a save, and don’t weigh much', () => {
  const w = home('sand');
  w.s.t = 4000;
  w.s.little.kin = ISLANDS.map(LOADED);
  const was = copy(w.s.little.kin),
    now = World.load(copy(w.save())).s.little.kin;
  assert.equal(now.length, 7);
  for (let i = 0; i < 7; i++) assert.deepEqual(now[i], was[i]);
  const size = JSON.stringify(now).length;
  assert.ok(size < 7000, `${size} characters`);
});
test('a save file can’t smuggle anything in with a grown one or a visitor', () => {
  const junk = [
    { yard: 'here', mood: 7, job: '__proto__', plus: 1e9, done: 'all', want: 4, got: 'x', bouts: {}, best: 'many' },
    { yard: [1, NaN, 0], job: 'constructor', done: [['constructor', 1], ['fly', 3], null, ['fly', 1], ['fly', -1]] },
    { yard: [1e9, -1e9, 99], want: ['toString', 0, 0], got: ['constructor', '<b>', 'sand', 'ember'], met: 5 },
    { want: ['fly', 99, 99], done: [['statue', -1]], fav: 1e12, next: 1e12, met: { c: 1e9, z: 4, constructor: 1 } },
    { want: ['fly', -3, 'x'], bouts: [-4, 1e9], best: -2, plus: -50, mood: null },
  ];
  const guests = [5, 'x', {}, { isle: 'constructor' }, { isle: 'sand', t: 1e9, at: '__proto__', gave: 'yes' }];
  junk.forEach((q, i) => {
    const s = copy(home('sand').save());
    Object.assign(s.little.kin[0], q);
    s.little.guest = guests[i];
    const w = World.load(s);
    assert.ok(w);
    hush(w);
    run(w, 15);
    const K = w.s.little.kin[0];
    assert.ok(K.yard.every(Number.isFinite) && Math.abs(K.yard[0]) < 113);
    assert.ok([1, 0, -1].includes(K.mood) && kin.JOB_IDS.includes(K.job));
    assert.ok((K.plus || 0) >= 0 && (K.plus || 0) <= 60);
    for (const [id, side] of K.done || []) assert.ok(Object.hasOwn(WANTS, id) && Math.abs(side) === 1);
    assert.ok(new Set((K.done || []).map((d) => d[0])).size === (K.done || []).length);
    if (K.want) assert.ok(Object.hasOwn(WANTS, K.want[0]) && kin.wantText(w, K).want);
    for (const id of K.got || []) assert.ok(Object.hasOwn(kin.SOUVENIR, id));
    assert.ok(!(K.next > w.s.t + 201) && !(K.fav > w.s.t));
    assert.ok(Number.isFinite(kin.sizeOf(w.s, K)) && kin.stageOf(w.s, K) <= 3);
    kin.leftBehind(w, K);
  });
});
test('family() is a plain list anybody can ask for', () => {
  const w = two(),
    list = family(w.s);
  assert.equal(list.length, 2);
  assert.deepEqual(Object.keys(list[0]).sort(), ['align', 'favorite', 'isle', 'name', 'size', 'species']);
  assert.deepEqual(
    list.map((o) => [o.name, o.isle, o.favorite]),
    [
      ['Zub', 'sand', 'water'],
      ['Pip', 'ember', 'kick'],
    ],
  );
  for (const o of list) assert.ok(TRICKS[o.favorite] && o.size > 1 && Math.abs(o.align) <= 1);
  assert.deepEqual(JSON.parse(JSON.stringify(list)), list);
  assert.deepEqual(family(World.create({ seed: 3, species: 'owlmoth' }).s), []);
  assert.equal(favorite(w.s.little.kin[0]), 'water');
});
