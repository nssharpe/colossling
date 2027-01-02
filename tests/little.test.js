// The little one: sticks, an egg, and then somebody small who copies your creature.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { World } from '../js/sim/world.js';
import { clean } from '../js/store.js';
import { ACTIONS } from '../js/sim/brain.js';
import { feedback, callCreature, creatureThought } from '../js/sim/creature.js';
import { tally, share, extras } from '../js/sim/tally.js';
import { ISLES } from '../js/sim/isles.js';
import { dist2 } from '../js/util.js';
import { startTrial } from '../js/sim/trials.js';
import {
  TRICKS,
  TRICK_IDS,
  STICKS,
  TINY,
  YOUTH,
  MOST,
  copyOf,
  nest,
  kid,
  kidBody,
  rubNest,
  begin,
  judgeKid,
  kidTarget,
  nameKid,
  grown,
  letGo,
  notYet,
  homesLeft,
  favorite,
  watched,
  stepLittle,
} from '../js/sim/little.js';
import { startAt } from '../tools/pace.mjs';

const base = {},
  copy = (o) => JSON.parse(JSON.stringify(o));
// The islands before this one, really visited and really won, so it's possible to sail back to them.
function lived(w) {
  const here = w.s.isle;
  for (const id of Object.keys(w.s.atlas).filter((k) => !w.s.atlas[k].things?.length)) {
    delete w.s.atlas[id];
    w = w.sail(id);
    for (const v of w.s.villages) Object.assign(v, { love: 60, faithful: true });
    w.s.won = { t: 1 };
    w.s.titan.done = 'happy';
  }
  return w.s.isle === here ? w : w.sail(here);
}
function open(isle = 'sand', { seed = 7, species = 'brambuck', back = false } = {}) {
  const key = isle + seed + species + back;
  base[key] ||= JSON.stringify(
    (back ? lived : (o) => o)(startAt(isle === 'own' ? 'crown' : isle, species, seed)).save(),
  );
  let w = World.load(JSON.parse(base[key]));
  w.s.wishes.lesson = 7;
  if (isle === 'own') {
    w.s.atlas.own = undefined;
    delete w.s.atlas.own;
    w = w.sail('own');
  }
  w.s.whelkIn = 1e9;
  Object.assign(w.s.creature, { energy: 1, hunger: 0.1 });
  hush(w);
  return w;
}
// No giants, no storms, no visitors.
function hush(w) {
  if (w.s.titan) w.s.titan.age = -1e6;
  w.s.peril = { t: 1e6, n: 0, stopped: 0, passed: 0 };
  if (w.s.rival) w.s.rival.t = 1e6;
}
const run = (w, sec, until) => {
  for (let i = 0; i < sec * 10; i++) {
    w.step(0.1);
    if (until?.()) return (i + 1) / 10;
  }
  return until ? Infinity : sec;
};
const listen = (w, got = []) => {
  w.on('little', (e) => got.push(e));
  return got;
};
// Somebody who hatched a while ago.
const born = (o = {}) => ({
  st: 'up',
  t: 0,
  n: 0,
  kin: [],
  name: 'Scrap',
  species: 'owlmoth',
  paint: { p: 'spots', c: 2 },
  align: 0,
  size: 0.45,
  age: 300,
  like: {},
  seen: {},
  did: {},
  day: 1,
  book: [],
  mark: 0,
  ...o,
});
function raised(isle, o, opt) {
  const w = open(isle, opt);
  w.s.little = born(o);
  w.step(0.1);
  assert.ok(kidBody(w));
  return w;
}
const calmCreature = (w) => {
  // Standing about with nothing to do, for as long as the test likes.
  const c = w.s.creature;
  c.plan = {
    id: 'watch',
    steps: [{ do: 'anim', name: 'idle', t: 1e6 }],
    i: 0,
    t: 0,
    total: -1e6,
    started: true,
    credit: 0,
  };
};
const tryOut = (w, k) => {
  const R = w.little;
  Object.assign(R.me.b, { trick: null, next: null, fall: 0, scare: 0, sad: 0, held: 0 });
  return begin(w, R, R.me, k, true);
};

test('everything your creature can do has somebody small to copy it', () => {
  const missing = Object.keys(ACTIONS).filter((id) => !ACTIONS[id].quiet && !copyOf(id));
  assert.deepEqual(missing, []);
  for (const k of TRICK_IDS)
    for (const id of TRICKS[k].from) assert.ok(ACTIONS[id], `${k} copies ${id}, which isn’t a thing`);
});

test('no sticks until three islands are won and it has grown', () => {
  for (const w of [open('home'), open('snow')]) {
    run(w, 60);
    assert.equal(w.s.little, undefined);
  }
  const small = open('sand');
  small.s.creature.size = 2;
  run(small, 60);
  assert.equal(small.s.little, undefined);
});

test('the first stick turns up within two minutes, whatever it was doing', () => {
  for (const isle of ['tide', 'sand', 'gloam', 'crown', 'own'])
    for (const how of ['rested', 'tired', 'hungry', 'night']) {
      const w = open(isle),
        c = w.s.creature;
      if (how === 'tired') c.energy = 0.3;
      if (how === 'hungry') c.hunger = 0.8;
      if (how === 'night') w.s.t = Math.ceil(w.s.t / 360) * 360 + 250;
      const took = run(w, 130, () => w.s.little?.n > 0);
      assert.ok(took <= 120, `${isle}, ${how}: ${took}s`);
      assert.ok(nest(w));
      assert.ok(dist2(w.s.little.x, w.s.little.z, w.isle.spire.x, w.isle.spire.z) < 30, `${isle}: too far from home`);
      assert.ok(w.h(w.s.little.x, w.s.little.z) > 0.3);
    }
});

test('left alone it gets all the way from sticks to somebody small', () => {
  for (const seed of [7, 11]) {
    const w = open('sand', { seed }),
      got = listen(w),
      said = new Set();
    const took = run(w, 1500, () => {
      if (w.s.creature.plan?.kid) said.add(creatureThought(w.s.creature));
      return kid(w);
    });
    assert.ok(took < 1200, `took ${took}s`);
    assert.equal(got.filter((e) => e.st === 'stick').length, STICKS);
    assert.equal(got.filter((e) => e.st === 'egg').length, 1);
    assert.equal(got.at(-1).by, 'it');
    assert.ok([...said].some((t) => t.includes('stick')) && said.has('is curled round its egg'));
    const L = kid(w);
    assert.ok(Math.abs(L.size - TINY) < 0.01);
    assert.equal(L.book.length, 1);
    assert.ok(L.name);
  }
});

test('rubbing the egg opens it, and only an egg', () => {
  const w = open();
  run(w, 130, () => w.s.little?.n > 0);
  rubNest(w, 30);
  assert.equal(w.s.little.st, 'sticks');
  run(w, 1500, () => w.s.little.st === 'egg');
  run(w, 2);
  const got = listen(w);
  for (let i = 0; i < 40 && !kid(w); i++) rubNest(w, 0.1);
  assert.ok(kid(w), 'four seconds of rubbing');
  assert.equal(got[0].by, 'you');
  run(w, 1);
});

test('you can always call it away from its errands, and it tries again later', () => {
  const w = open();
  run(w, 130, () => w.s.creature.plan?.kid === 'stick');
  const c = w.s.creature;
  callCreature(w, c.x + 6, c.z);
  assert.ok(c.order && !c.plan);
  assert.ok(run(w, 200, () => w.s.little.n > 0) < 200);
});

test('an errand teaches it nothing, and can’t be praised or scolded', () => {
  const w = open();
  run(w, 130, () => w.s.creature.plan?.kid === 'stick');
  const c = w.s.creature;
  c.last = null;
  assert.equal(feedback(w, 1)?.id, undefined);
});

// A little one that has watched its parent at work for a while, with nobody saying anything to it.
function raisedBy(kind, seed, praise) {
  const w = raised('sand', {}, { seed }),
    c = w.s.creature,
    L = kid(w),
    deeds = kind
      ? ['give_food', 'pat_folk', 'cast_rain', 'give_wood', 'dance', 'eat_tree', 'cast_mend']
      : ['eat_folk', 'smash_house', 'cast_fire', 'scare', 'raid_store', 'eat_tree', 'throw_rock'];
  c.align = kind ? 0.8 : -0.8;
  if (praise)
    w.on('little', (e) => {
      const m = e.st === 'tried' && TRICKS[e.k].moral;
      if (m) for (let n = 0; n < 2; n++) judgeKid(w, m * praise > 0 ? 1 : -1);
    });
  for (let i = 0; i < 40; i++) {
    calmCreature(w);
    w.emit('did', { id: deeds[i % deeds.length] });
    // Only the little one, and the clock.
    for (let j = 0; j < 240; j++) {
      w.s.t += 0.1;
      stepLittle(w, 0.1);
    }
  }
  return L;
}
test('a kind parent’s little one turns out kinder than a wicked parent’s', () => {
  for (const seed of [1, 2, 3, 4]) {
    const kind = raisedBy(true, seed),
      bad = raisedBy(false, seed);
    assert.ok(kind.align > 0.25, `kind, ${seed}: ${kind.align}`);
    assert.ok(bad.align < -0.25, `wicked, ${seed}: ${bad.align}`);
  }
});
test('what you tell it can turn it the other way', () => {
  for (const seed of [1, 2, 3]) {
    const spoiled = raisedBy(true, seed, -1),
      saved = raisedBy(false, seed, 1);
    assert.ok(spoiled.align < 0.15, `kind parent, praised for the wrong things, ${seed}: ${spoiled.align}`);
    assert.ok(saved.align > -0.15, `wicked parent, talked out of it, ${seed}: ${saved.align}`);
    // It has stopped wanting to, which is what you asked for.
    assert.ok((spoiled.like.hug || 0) < 0 && (saved.like.sneeze || 0) < 0);
  }
});

test('praise goes to the little one and nobody else', () => {
  const w = raised('sand');
  run(w, 5);
  calmCreature(w);
  assert.ok(tryOut(w, 'pebble'));
  run(w, 20, () => w.little.me.b.trick?.st === 'do');
  const s = w.s,
    before = copy([
      s.creature.mind,
      s.creature.align,
      s.creature.last,
      s.god,
      s.stats,
      s.villages.map((v) => [v.love, v.fear]),
    ]);
  assert.equal(kidTarget(w).k, 'pebble');
  const up = judgeKid(w, 1);
  assert.ok(up.after > up.before + 0.3);
  const down = judgeKid(w, -1);
  assert.ok(down.after < up.after);
  const after = copy([
    s.creature.mind,
    s.creature.align,
    s.creature.last,
    s.god,
    s.stats,
    s.villages.map((v) => [v.love, v.fear]),
  ]);
  assert.deepEqual(after, before);
  // Going on and on about one deed doesn't help.
  for (let i = 0; i < 12; i++) judgeKid(w, 1);
  const end = kid(w).like.pebble;
  judgeKid(w, 1);
  assert.equal(kid(w).like.pebble, end);
});

test('once you’ve told it off for something, it mostly won’t copy it', () => {
  const w = raised('sand', { like: { kick: -0.7 } });
  let n = 0;
  w.on('little', (e) => e.st === 'tried' && e.copy && n++);
  for (let i = 0; i < 20; i++) {
    calmCreature(w);
    w.emit('did', { id: 'smash_house' });
    run(w, 14);
  }
  assert.ok(n < 9, `${n} of 20`);
});

test('nothing it gets up to touches anything that matters', () => {
  for (const isle of ['sand', 'own'])
    for (const k of TRICK_IDS) {
      const w = raised(isle, { age: YOUTH });
      calmCreature(w);
      // Somewhere with people, houses and fields within reach of it, when there is such a place.
      const v = w.s.villages[0];
      if (v) {
        const at = w.s.folk.find((f) => f.mode === 'walk' && f.vid === v.id) || v;
        Object.assign(w.s.creature, { x: at.x + 3, z: at.z });
        Object.assign(w.little.me.b, { x: at.x + 1, z: at.z });
      }
      const s = w.s,
        look = () =>
          copy({
            mind: [s.creature.mind, s.creature.align, s.creature.did, s.creature.last, s.creature.size],
            god: [s.god.align, s.god.skills],
            tally: s.wishes.tally,
            deeds: s.wishes.deeds,
            open: s.wishes.open,
            things: s.things.filter((t) => t.kind !== 'woollop').length,
            clouds: s.clouds.length,
            charms: s.charms.length,
            houses: s.buildings.map((b) => [b.kind, b.hp]),
            burn: s.things.some((t) => t.burn > 0) || s.buildings.some((b) => b.burn > 0),
          }),
        before = look(),
        pop = s.villages.map((o) => o.pop),
        stores = s.villages.map((o) => [o.food, o.wood]),
        love = s.villages.map((o) => o.love + o.fear),
        rng = w.rand.getState();
      assert.ok(tryOut(w, k), `${k} on ${isle}`);
      assert.equal(w.rand.getState(), rng, 'it has dice of its own');
      let done = false;
      w.on('little', (e) => (done ||= e.st === 'tried' && e.k === k));
      // Only the little one moves, so nothing else can be to blame.
      const mine = w.s.t;
      for (let i = 0; i < 700 && !done; i++) {
        s.t += 0.05;
        stepOnly(w, 0.05);
      }
      assert.ok(done, `${k} on ${isle} never finished (${w.s.t - mine}s)`);
      assert.deepEqual(look(), before, `${k} on ${isle}`);
      assert.deepEqual(
        s.villages.map((o) => o.pop),
        pop,
      );
      // It never takes anything, and what it gives is one of something.
      s.villages.forEach((o, i) => {
        const gave = [o.food - stores[i][0], o.wood - stores[i][1]];
        assert.ok(gave[0] === 0 || (gave[0] === 1 && k === 'berry'), `${k}: food ${gave[0]}`);
        assert.ok(gave[1] === 0 || (gave[1] === 1 && k === 'stick'), `${k}: wood ${gave[1]}`);
      });
      s.villages.forEach((o, i) => assert.ok(Math.abs(o.love + o.fear - love[i]) <= 0.26, `${k}: belief`));
      assert.equal(w.rand.getState(), rng);
      assert.equal(w.dangers.length, 0);
    }
});
const stepOnly = (w, dt) => stepLittle(w, dt);

test('woollops in a story or a challenge aren’t scared off', () => {
  const w = raised('sand');
  calmCreature(w);
  const b = w.little.me.b,
    ones = ['stray', 'trial', 'pen', null].map((flag, i) =>
      w.addThing('woollop', b.x + 2 + i * 0.3, b.z + 2, { hop: 0, size: 1, ...(flag ? { [flag]: true } : {}) }),
    );
  assert.ok(tryOut(w, 'boo'));
  assert.equal(b.trick.e, ones[3]);
  for (const o of ones) o.go = false;
  for (let i = 0; i < 200 && b.trick; i++) {
    w.s.t += 0.05;
    stepOnly(w, 0.05);
  }
  assert.deepEqual(
    ones.map((o) => o.go),
    [false, false, false, true],
  );
});

test('you can point at it past the big one, but not through anybody else', () => {
  const w = raised('sand'),
    c = w.s.creature,
    b = w.little.me.b,
    look = (x, z) => {
      // From out in front of the big one, a little above, straight at the little one.
      const y = w.h(b.x, b.z) + 1.35 * b.size,
        o = [x, y + 8, z],
        d = [b.x - x, -8, b.z - z],
        n = Math.hypot(...d);
      return w.pick(...o, ...d.map((v) => v / n)).hit;
    };
  const flat = w.ashore(w.isle.spire.x + 12, w.isle.spire.z + 12);
  w.s.things = w.s.things.filter((t) => dist2(t.x, t.z, flat.x, flat.z) > 30);
  for (const f of w.s.folk) Object.assign(f, { x: -90, z: -90 });
  Object.assign(b, { x: flat.x, z: flat.z, y: w.h(flat.x, flat.z) });
  Object.assign(c, { x: flat.x + 2, z: flat.z, y: b.y });
  assert.equal(look(flat.x + 30, flat.z)?.type, 'little', 'behind the big one’s leg');
  Object.assign(c, { x: flat.x - 20, z: flat.z });
  const f = w.s.folk.find((o) => o.mode === 'walk');
  Object.assign(f, { x: flat.x + 3, z: flat.z, y: w.h(flat.x + 3, flat.z) });
  assert.equal(look(flat.x + 30, flat.z)?.type, 'folk', 'somebody is standing in front');
});

test('a village never thinks more than a point better or worse of you for it in a day', () => {
  for (const k of ['hug', 'kick']) {
    const w = raised('sand'),
      v = w.s.villages[0],
      b = w.little.me.b;
    calmCreature(w);
    const was = [v.love, v.fear];
    for (let i = 0; i < 30; i++) {
      Object.assign(w.s.creature, { x: v.x + 5, z: v.z });
      Object.assign(b, { x: v.x, z: v.z });
      tryOut(w, k);
      for (let j = 0; j < 200 && b.trick; j++) {
        w.s.t += 0.05;
        stepOnly(w, 0.05);
      }
    }
    const moved = Math.abs(v.love - was[0]) + Math.abs(v.fear - was[1]);
    assert.ok(moved > 0.2 && moved < 1.9, `${k}: ${moved} in ${(w.s.t / 360).toFixed(1)} days`);
  }
});

test('it stays close, hides from giants and bangs, and sleeps when the big one does', () => {
  const w = raised('sand'),
    c = w.s.creature,
    b = kidBody(w);
  let far = 0,
    free = 0;
  for (let i = 0; i < 1200; i++) {
    w.step(0.1);
    free = b.trick || b.sea > 0 ? 0 : free + 1;
    if (free > 40) far = Math.max(far, dist2(b.x, b.z, c.x, c.z));
    assert.ok(Number.isFinite(b.x + b.z + b.y + b.ry));
  }
  assert.ok(far < 34, `it got ${far.toFixed(0)} away`);
  calmCreature(w);
  w.s.wishes.lastFire = { x: c.x + 10, z: c.z, t: w.s.t, who: 'god' };
  run(w, 2.5);
  assert.equal(b.anim, 'cower');
  // Behind a leg: further from the trouble than the big one is.
  assert.ok(dist2(b.x, b.z, c.x + 10, c.z) > 10);
  run(w, 8);
  c.energy = 0.02;
  c.plan = null;
  run(w, 90, () => c.anim === 'sleep' && b.anim === 'sleep');
  assert.equal(b.anim, 'sleep');
  assert.ok(dist2(b.x, b.z, c.x, c.z) < 2 + c.size * 2);
});

test('it grows to about a third of the big one in an hour together, and never shrinks', () => {
  const w = raised('sand', { age: 0, size: TINY });
  const L = kid(w),
    c = w.s.creature;
  c.size = 6;
  let was = L.size;
  for (let i = 0; i < YOUTH * 2; i++) {
    w.s.t += 0.5;
    stepOnly(w, 0.5);
    assert.ok(L.size >= was);
    was = L.size;
  }
  assert.ok(Math.abs(L.size - 2) < 0.1, `${L.size}`);
  c.size = 3;
  stepOnly(w, 0.5);
  assert.ok(L.size >= was);
  assert.ok(L.book.length >= 3, 'and there are pictures of it');
});

test('challenges, tussles and hide and seek: it keeps out of the way', () => {
  const w = raised('sand');
  calmCreature(w);
  w.s.trial = { id: 'x', t: 0 };
  for (const k of ['smash_house', 'scare', 'dance']) w.emit('did', { id: k });
  for (let i = 0; i < 600; i++) {
    w.s.t += 0.05;
    stepOnly(w, 0.05);
    assert.ok(!w.little.me.b.trick);
  }
  assert.ok(!w.pick(0, 200, 0, 0, -1, 0).hit || w.pick(0, 200, 0, 0, -1, 0).hit.type !== 'little');
  w.s.trial = null;
  const c = w.s.creature;
  w.s.tussle = { st: 'tell', foe: { x: c.x + 8, z: c.z } };
  c.anim = 'swing';
  for (let i = 0; i < 200; i++) {
    w.s.t += 0.05;
    stepOnly(w, 0.05);
  }
  assert.equal(w.little.me.b.anim, 'swing', 'it does the moves');
  w.s.tussle = null;
  w.small = { game: {} };
  stepOnly(w, 0.05);
  assert.equal(w.little.me.b.anim, 'cower', 'it covers its eyes');
});

test('a real challenge goes exactly the same with it there', () => {
  for (const isle of ['sand', 'tide'])
    for (const n of [0, 1]) {
      const [without, withIt] = [false, true].map((has) => {
        const w = open(isle);
        w.step(0.1);
        delete w.s.little;
        if (has) w.s.little = born();
        assert.ok(startTrial(w, w.s.spots.trials[n].id));
        run(w, 25);
        const { trial, creature, things, folk } = copy(w.s);
        return { trial, creature, things, folk, rng: w.rand.getState() };
      });
      assert.deepEqual(withIt, without, `${isle} ${n}`);
    }
});

test('it comes with you, wherever you’ve got to with it', () => {
  // Sticks, then an egg, then somebody.
  let w = open('sand', { back: true });
  run(w, 130, () => w.s.little?.n > 1);
  run(w, 400, () => w.s.little.n > 1);
  const n = w.s.little.n;
  w = w.sail('snow');
  hush(w);
  const got = listen(w);
  run(w, 5);
  assert.equal(w.s.little.n, n, 'the sticks came along');
  assert.ok(nest(w) && dist2(w.s.little.x, w.s.little.z, w.isle.spire.x, w.isle.spire.z) < 30);
  assert.equal(got[0].st, 'moved');
  run(w, 1500, () => w.s.little.st === 'egg');
  const species = w.s.little.species;
  w = w.sail('tide');
  hush(w);
  run(w, 5);
  assert.equal(w.s.little.st, 'egg');
  assert.equal(w.s.little.species, species);
  assert.ok(run(w, 600, () => kid(w)) < 600);
  const name = kid(w).name;
  for (const isle of ['home', 'gloam', 'own']) {
    w = w.sail(isle);
    hush(w);
    run(w, 3);
    assert.equal(kid(w).name, name);
    assert.ok(dist2(kidBody(w).x, kidBody(w).z, w.s.creature.x, w.s.creature.z) < 20);
  }
});

test('saved and loaded, it’s the same little one', () => {
  const w = raised('sand');
  run(w, 60);
  nameKid(w, '  Bip <b>"& ');
  assert.equal(kid(w).name, 'Bip b');
  const t = JSON.parse(JSON.stringify(clean(JSON.parse(JSON.stringify(w.save()))))),
    again = World.load(t);
  const { last, ...was } = copy(w.s.little);
  void last;
  for (const k of ['name', 'species', 'paint', 'align', 'like', 'seen', 'did', 'age', 'size', 'book', 'kin'])
    assert.deepEqual(again.s.little[k], was[k] ?? again.s.little[k], k);
  run(again, 5);
  assert.ok(kidBody(again));
  assert.ok(JSON.stringify(again.s.little).length < 4000);
});

test('a save file can’t smuggle anything in', () => {
  const bad = [
    5,
    'x',
    [],
    {},
    { st: 'up' },
    { st: 'up', species: 'constructor' },
    { st: 'egg', species: '__proto__' },
    { st: 'up', species: 'owlmoth' },
    {
      st: 'up',
      species: 'owlmoth',
      size: 1e9,
      align: 'x',
      age: -5,
      like: { hug: 99, constructor: 3, zzz: 1 },
      book: 'no',
    },
    {
      st: 'up',
      species: 'owlmoth',
      name: { a: 1 },
      paint: { p: 'constructor', c: 99 },
      book: [null, 3, { text: 5 }, { text: 'hi', size: -9 }],
    },
    { st: 'up', species: 'owlmoth', name: '<img src=x onerror=alert(1)>', did: [], seen: 7, kin: { length: 3 } },
    { st: 'leave', species: 'owlmoth', to: 'atlantis' },
    { st: 'leave', species: 'owlmoth', to: 'own' },
    { st: 'sticks', n: 1e9, x: 1e9, z: null, isle: 'toString' },
    { st: 'nest', n: 0, isle: 'sand' },
    {
      st: 'rest',
      t: 'soon',
      kin: [
        1,
        null,
        { species: 'owlmoth', isle: 'sand' },
        { species: 'owlmoth', isle: 'sand' },
        { species: 'owlmoth', isle: 'hasOwnProperty' },
        { species: 'owlmoth', isle: 'home', size: 50, like: { hug: 'x' } },
      ],
    },
    { st: 'zzz', kin: 4 },
  ];
  for (const L of bad) {
    const s = open('sand').save();
    s.little = L;
    const w = World.load(clean(JSON.parse(JSON.stringify(s))));
    assert.ok(w, JSON.stringify(L));
    hush(w);
    run(w, 12);
    const now = w.s.little;
    if (!now) continue;
    assert.ok(now.kin.length <= MOST);
    if (kid(w)) {
      assert.ok(now.size >= TINY && now.size <= 4 && Math.abs(now.align) <= 1 && now.age >= 0);
      assert.ok(typeof now.name === 'string' && !/[<>"&]/.test(now.name) && now.name.length <= 16);
      for (const [k, v] of Object.entries(now.like)) assert.ok(TRICKS[k] && Math.abs(v) <= 1);
    }
    JSON.stringify(now);
  }
});

test('old saves open as they always did, and nobody’s total moves', () => {
  for (const f of ['v1-won', 'v2-ember', 'v4-snow', 'v5-tide']) {
    const d = JSON.parse(readFileSync(new URL(`./saves/${f}.json`, import.meta.url), 'utf8')),
      w = World.load(d.slot?.state || d.state || d);
    assert.ok(w);
    assert.equal(w.s.little, undefined, f);
    const before = [share(w.s), tally(w.s).of ?? tally(w.s).parts.length];
    w.s.little = born({
      kin: [{ name: 'A', species: 'owlmoth', isle: 'home', align: 1, size: 1, like: {}, day: 1, from: 1 }],
    });
    assert.deepEqual([share(w.s), tally(w.s).of ?? tally(w.s).parts.length], before, f);
    assert.equal(extras(w.s).find((e) => e.id === 'little').n, 1);
  }
});

test('an hour on, it can go and live on an island you’ve won, and is there when you visit', () => {
  let w = raised(
    'sand',
    {
      age: YOUTH - 5,
      align: 0.6,
      like: { berry: 0.8, hug: 0.3 },
      seen: { berry: 9, hug: 2 },
      size: 1.4,
    },
    { back: true },
  );
  assert.equal(letGo(w, 'home'), false, 'not before it’s ready');
  run(w, 10);
  assert.ok(grown(w));
  notYet(w);
  run(w, 60);
  assert.equal(kid(w).st, 'up', 'not yet means not yet');
  assert.equal(letGo(w, 'sand'), false, 'only to an island you’ve won');
  assert.ok(homesLeft(w.s).includes('ember'));
  const got = listen(w);
  assert.ok(letGo(w, 'ember'));
  const took = run(w, 120, () => w.s.little.st === 'rest');
  assert.ok(took < 60, `${took}s`);
  assert.deepEqual(
    got.map((e) => e.st).filter((t) => t !== 'parent' && t !== 'tried'),
    ['bye', 'settled'],
  );
  assert.equal(w.s.little.kin.length, 1);
  assert.equal(favorite(w.s.little.kin[0]), 'berry');
  w = World.load(copy(w.save())).sail('ember');
  hush(w);
  const met = listen(w);
  assert.ok(run(w, 60, () => met.some((e) => e.st === 'greet')) < 45, 'it comes to meet you');
  // It gets on with its day, and there's something to show for it.
  const at = () => w.s.little.kin[0].at;
  run(w, 300, () => at());
  assert.ok(at(), 'it has done its good deed');
  assert.equal(World.load(copy(w.save())).s.little.kin[0].at, at());
  // Not on any other island, and nobody else can move in there.
  assert.ok(!homesLeft(w.s).includes('ember'));
  w = w.sail('snow');
  run(w, 2);
  assert.equal(w.little.kin, null);
});

test('leaving half said still gets there, if you close the game or sail away', () => {
  const w = raised('sand', { age: YOUTH + 5, size: 1.4 }, { back: true });
  run(w, 2);
  assert.ok(letGo(w, 'snow'));
  run(w, 3);
  const again = World.load(copy(w.save()));
  hush(again);
  assert.ok(run(again, 90, () => again.s.little.st === 'rest') < 90);
  const off = w.sail('snow');
  hush(off);
  const met = listen(off);
  assert.ok(run(off, 90, () => off.s.little.st === 'rest') < 90);
  assert.equal(off.s.little.kin[0].isle, 'snow');
  assert.ok(off.little.kin, 'and there it is');
  assert.ok(met.some((e) => e.st === 'settled'));
});

test('one to an island, seven at the most, with a rest in between', () => {
  const w = open('crown'),
    won = homesLeft(w.s),
    one = (isle) => ({
      name: 'A',
      species: 'owlmoth',
      isle,
      align: 0,
      size: 1,
      like: {},
      day: 1,
      from: 1,
      paint: null,
    });
  assert.equal(won.length, 6);
  w.s.little = { st: 'rest', t: 30, n: 0, kin: [one('home')] };
  run(w, 20);
  assert.equal(w.s.little.st, 'rest');
  assert.ok(run(w, 300, () => w.s.little.n > 0) < 200, 'and then there are sticks again');
  w.s.little = { st: 'rest', t: 1, n: 0, kin: won.map(one) };
  run(w, 60);
  assert.equal(w.s.little.st, 'rest', 'nowhere left to send anybody');
  assert.equal(Object.keys(ISLES).filter((i) => i !== 'own').length, MOST);
});

test('seeing a thing done again and again only gets you so far', () => {
  const L = born();
  for (let i = 0; i < 200; i++) watched(L, 'hug');
  assert.ok(L.like.hug > 0.6 && L.like.hug <= 0.8);
  L.like.hug = -1;
  for (let i = 0; i < 20; i++) watched(L, 'hug');
  assert.ok(L.like.hug < -0.35, 'twenty looks don’t undo a good telling-off');
});
