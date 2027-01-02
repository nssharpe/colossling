// Grown ones at home: how they settle in, what they want out of life, what you can do together, and visits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../js/sim/world.js';
import { callCreature } from '../js/sim/creature.js';
import { dist2 } from '../js/util.js';
import { TRICKS, TRICK_IDS, family, favorite } from '../js/sim/little.js';
import { WANTS, WANT_IDS } from '../js/sim/wants.js';
import * as kin from '../js/sim/kin.js';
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
const drop = (w, kind, x, z, hard, sea = false) => {
  const e =
    kind === 'folk'
      ? w.s.folk.find((f) => f.mode === 'walk')
      : w.s.things.find((t) => t.kind === kind && t.mode === 'rest' && kind === 'woollop' && !t.pen) ||
        w.addThing(kind, x, z, { size: 1, amount: 5 });
  Object.assign(e, { x, z, by: 'god', thrown: hard });
  w.land(e, sea, hard ? 20 : 1);
  return e;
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
    const at =
      on.by === 'spire' ? { x: S.x + 6, z: S.z } : on.by === 'sea' ? { x: 124, z: 0 } : { x: b.x + 3, z: b.z + 2 };
    drop(w, kind, at.x, at.z, !!on.hard || on.by === 'spire' || (!on.soft && !!on.by), on.by === 'sea');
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
