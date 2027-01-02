// Being small: walking about, riding, beads, hide and seek, things to wear, pictures and the thumb piano.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DREAM_IDS } from '../js/sim/winks.js';
import { asleep } from '../js/sim/dream.js';
import { readFileSync } from 'node:fs';
import { World, SAVE_VERSION } from '../js/sim/world.js';
import { dist2 } from '../js/util.js';
import { bulk } from '../js/sim/creature.js';
import {
  BEADS,
  GAIT,
  STEPS,
  TONGUES,
  beadCount,
  beadsOf,
  canShrink,
  floorAt,
  getOff,
  getOn,
  gridOf,
  growBack,
  hasBead,
  hiding,
  shrink,
  solids,
  startHide,
  tidyTiny,
  tidyTune,
  tuneOf,
  newTiny,
} from '../js/sim/small.js';
import { humTo, stepSmall, whatsNear } from '../js/sim/small.js';
import { TITANS } from '../js/sim/titans.js';
import { RIVALS } from '../js/sim/rivals.js';
import { SMALL_TALK, smallTalk } from '../js/smalltalk.js';
import { HANDWEAR, SLOTS, earned, putOn, wears } from '../js/sim/handwear.js';
import { ASKS, ASK_IDS, snap } from '../js/sim/snaps.js';
import { ISLES } from '../js/sim/isles.js';
import { tally, extras } from '../js/sim/tally.js';
import { LETTER_IDS } from '../js/sim/letters.js';
import { DECO, SIDE, STEP, layLand } from '../js/sim/unmade.js';
import { HALF } from '../js/sim/terrain.js';
import { clean } from '../js/store.js';
import { startTrial } from '../js/sim/trials.js';
const NAILS = readFileSync(new URL('../js/view/handwearView.js', import.meta.url), 'utf8').match(
  /NAILS = \{([^]*?)\}/,
)[1];

const clone = (o) => JSON.parse(JSON.stringify(o)),
  raw = () => JSON.parse(readFileSync(new URL('./saves/v4-snow.json', import.meta.url), 'utf8'));
// An Unmade Isle with one of everything on it.
const ownIsle = () => {
  let w = World.load(raw());
  w = w.sail('own');
  const L = w.terrain.land;
  for (let i = 0; i < L.H.length; i++) {
    const x = (i % SIDE) * STEP - HALF,
      z = Math.floor(i / SIDE) * STEP - HALF;
    if (Math.hypot(x, z) < 70) L.H[i] = Math.max(L.H[i], 2);
  }
  layLand(w.terrain.grid, L);
  Object.keys(DECO).forEach((k, i) => {
    const a = i * 1.25,
      r = 15 + i * 0.95;
    w.s.own.deco.push({
      k,
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      ry: i * 0.7,
      ...(k === 'likeness' ? { look: { species: 'owlmoth', align: 0, size: 1 } } : {}),
    });
  });
  return w;
};
const open = (isle = 'snow') => {
    let w = World.load(raw());
    if (w.s.isle !== isle) w = w.sail(isle);
    w.s.titan = null;
    w.s.peril = null;
    return w;
  },
  IDS = Object.keys(ISLES);
const walk = (w, x, z, s = 40, near = 0.6) => {
  for (let t = 0; t < s; t += 0.05) {
    const m = w.small;
    if (!m || dist2(m.x, m.z, x, z) < near) return true;
    const d = dist2(m.x, m.z, x, z);
    m.go = { x: (x - m.x) / d, z: (z - m.z) / d, run: true };
    w.step(0.05);
  }
  return false;
};
const idle = (w, s) => {
  if (w.small) w.small.go = { x: 0, z: 0 };
  for (let t = 0; t < s; t += 0.05) w.step(0.05);
};

test('a game from before all this opens, and nothing is lost', () => {
  const w = open();
  assert.equal(w.s.v, SAVE_VERSION);
  assert.deepEqual(w.s.tiny, newTiny());
  assert.deepEqual(w.s.tune, []);
  const again = World.load(clone(w.save()));
  assert.deepEqual(again.s.tiny, newTiny());
});

test('you can’t go small in the first lessons, and a fight or a challenge makes you big again', () => {
  const fresh = World.create({ seed: 4, species: 'owlmoth' });
  assert.ok(!canShrink(fresh));
  assert.equal(shrink(fresh, 0, 0), null);
  const w = open();
  assert.ok(shrink(w, 0, 0));
  assert.equal(w.s.tiny.been, 1);
  assert.ok(!JSON.stringify(w.save()).includes('"solids"'), 'where you’re standing isn’t saved');
  startTrial(w, w.isle.trials[0]);
  assert.ok(w.s.trial && !canShrink(w));
  w.step(0.05);
  assert.equal(w.small, null);
});

test('an hour of wandering on every island never leaves you inside something, under the ground or nowhere', () => {
  for (const id of [...IDS, 'own']) {
    const w = id === 'own' ? ownIsle() : open(id),
      at = w.s.villages[0] || { x: 16, z: 6 };
    assert.ok(shrink(w, at.x, at.z), id);
    let a = 1;
    for (let i = 0; i < 1500; i++) {
      const m = w.small;
      if (i % 30 === 0) a = w.rand() * 6.28;
      if (i % 50 === 0) m.hop = true;
      m.go = { x: Math.sin(a), z: Math.cos(a), run: i % 200 < 100 };
      w.step(0.05);
      assert.ok([m.x, m.y, m.z].every(Number.isFinite), id);
      assert.ok(m.y > -1.2 && m.y >= Math.min(w.h(m.x, m.z), -0.42) - 0.7, `${id}: under the ground at ${m.y}`);
      for (const o of m.solids)
        if (!o.dome && !o.under && m.y < o.y + o.h - GAIT.step - 0.05 && o.e.mode !== 'fly')
          assert.ok(dist2(o.x, o.z, m.x, m.z) > o.r - 0.3, `${id}: inside a ${o.e.kind || o.e.k}`);
    }
  }
});

test('a house stops you, and springs get you onto its roof', () => {
  const w = open('home'),
    h = w.s.buildings.find((b) => b.kind === 'house' && b.progress >= 1 && !b.gone);
  shrink(w, h.x + 6, h.z);
  const m = w.small;
  m.x = h.x + 4;
  m.z = h.z;
  m.y = w.h(m.x, m.z);
  m.look = 0;
  w.step(0.05);
  walk(w, h.x, h.z, 2);
  assert.ok(dist2(m.x, m.z, h.x, h.z) > 1.9, 'outside');
  assert.ok(m.y < h.y + 1);
  w.s.tiny.hand.shoe = 'springs';
  m.hop = true;
  walk(w, h.x, h.z, 2.5, 0.3);
  idle(w, 1.5);
  assert.ok(m.y > h.y + 2.8, `on the roof, at ${m.y - h.y}`);
  assert.ok(ASKS.above.ok(w, () => true, m));
});

test('every island has seven beads, always in the same dry places, and each can be walked to', () => {
  for (const id of IDS) {
    const w = open(id),
      B = beadsOf(w);
    assert.equal(B.length, BEADS, id);
    const again = beadsOf(open(id));
    assert.deepEqual(
      [...again].map((b) => [b.x, b.z]),
      [...B].map((b) => [b.x, b.z]),
      id,
    );
    for (const b of B) {
      assert.ok(b.y > 0.4);
      shrink(w, b.x + 3, b.z + 2);
      idle(w, 0.1);
      const ok = walk(w, b.x, b.z, 12, 0.9);
      idle(w, 0.2);
      assert.ok(ok && hasBead(w.s, id, b.i), `${id} bead ${b.i} at ${b.x.toFixed(1)}, ${b.z.toFixed(1)}`);
      growBack(w);
    }
    assert.equal(beadCount(w.s, id), BEADS);
    const back = World.load(clone(clean(w.save())));
    assert.equal(beadCount(back.s), BEADS);
  }
});

test('on the Unmade Isle you bump into what you’ve built, bounce on drums and toadstools, and can take pictures and go home', () => {
  const w = ownIsle(),
    at = (k) => w.s.own.deco.find((o) => o.k === k),
    hut = at('hut'),
    drum = at('drum'),
    cap = at('toadstool');
  assert.deepEqual(beadsOf(w), []);
  shrink(w, hut.x + 6, hut.z);
  const m = w.small;
  w.step(0.05);
  walk(w, hut.x, hut.z, 4);
  assert.ok(dist2(m.x, m.z, hut.x, hut.z) > 1.7, 'the cottage stops you');
  for (const o of [drum, cap]) {
    m.x = o.x;
    m.z = o.z;
    m.y = w.h(o.x, o.z) + 6;
    m.vy = 0;
    m.up = true;
    m.look = 0;
    let high = 0,
      hit = false;
    for (let i = 0; i < 80; i++) {
      m.go = { x: 0, z: 0 };
      w.step(0.05);
      if (m.vy > 5) hit = true;
      if (hit) high = Math.max(high, m.y - w.h(o.x, o.z));
    }
    assert.ok(high > 3.2, `${o.k} threw you ${high}`);
  }
  m.x = cap.x + 0.9;
  m.z = cap.z;
  m.y = w.h(m.x, m.z);
  m.up = false;
  m.vy = 0;
  idle(w, 0.3);
  assert.ok(m.y < w.h(m.x, m.z) + 0.3, 'you can walk under a toadstool');
  assert.ok(Array.isArray(snap(w, () => true)));
  assert.equal(startHide(w, 0), null);
  growBack(w);
  w.step(0.05);
  assert.equal(w.small, null);
});

test('hide and seek can be won in some village on every island, and the creature is let go afterward', () => {
  for (const id of IDS) {
    const w = open(id);
    w.s.creature.hunger = 0.2;
    w.s.creature.energy = 0.9;
    let G = null;
    for (const v of w.s.villages) {
      shrink(w, v.x, v.z);
      G = startHide(w, v.id);
      if (G) break;
      growBack(w);
    }
    assert.ok(G, `${id}: nowhere to hide`);
    const won = [];
    w.on('small', (e) => {
      if (e.st === 'won') won.push(e);
    });
    idle(w, 5);
    assert.ok(G.t > 0);
    for (let guard = 0; guard < 12 && !G.done; guard++) {
      const k = G.kids.find((o) => !o.found);
      if (k) {
        const m = w.small;
        m.x = k.x + 1;
        m.z = k.z;
        m.y = k.y;
        idle(w, 0.2);
      } else {
        const c = w.s.creature,
          m = w.small;
        for (let i = 0; i < 1200 && !G.done; i++) {
          m.x = c.x + 1;
          m.z = c.z;
          m.y = w.h(m.x, m.z);
          idle(w, 0.05);
        }
      }
    }
    assert.ok(G.done && won.length === 1, `${id}: ${G.got} of ${G.pals}`);
    assert.ok(w.s.tiny.hide[id] > 0);
    assert.ok(!hiding(w));
    idle(w, 6);
    assert.equal(w.small.game, null);
  }
});

test('walking off in the middle of hide and seek ends it, and so does growing back', () => {
  const w = open('home'),
    v = w.s.villages[0];
  shrink(w, v.x, v.z);
  assert.ok(startHide(w, v.id));
  idle(w, 5);
  assert.equal(startHide(w, v.id), null, 'one game at a time');
  w.small.x = v.x > 0 ? v.x - 90 : v.x + 90;
  w.small.z = 0;
  idle(w, 0.1);
  assert.equal(w.small.game, null);
  assert.ok(!hiding(w));
  growBack(w);
  idle(w, 3);
  assert.ok(!hiding(w));
});

test('riding: on, off, over the ground, and never any business of its alignment', () => {
  const w = open('home'),
    c = w.s.creature;
  c.hunger = 0.2;
  c.energy = 0.9;
  const a = c.align;
  shrink(w, c.x + bulk(c) + 1, c.z);
  w.small.x = c.x + bulk(c) + 0.5;
  w.small.z = c.z;
  w.step(0.05);
  assert.ok(getOn(w));
  const x = c.x,
    z = c.z;
  for (let i = 0; i < 80; i++) {
    w.small.go = { x: -Math.sign(c.x || 1), z: 0, run: true };
    if (i === 20) w.small.hop = true;
    w.step(0.05);
  }
  assert.ok(dist2(c.x, c.z, x, z) > 5);
  assert.ok(Math.abs(c.align - a) < 0.02, `from ${a} to ${c.align}`);
  const told = [];
  w.on('small', (e) => told.push(e.st));
  c.hunger = 1;
  c.energy = 0.01;
  const at = [c.x, c.z];
  for (let i = 0; i < 40; i++) {
    w.small.go = { x: Math.sign(at[0]) * -1 || 1, z: 0, run: true };
    w.step(0.05);
  }
  assert.ok(w.small.ride, 'hungry and tired, it still carries you');
  assert.ok(dist2(c.x, c.z, ...at) > 1.5);
  assert.equal(told.filter((t) => t === 'weary').length, 1);
  getOff(w);
  idle(w, 2);
  assert.ok(w.small.y < w.h(w.small.x, w.small.z) + 3.5);
  getOff(w);
});

test('everything for your hand can be earned, only then put on, and is taken off by putting it on again', () => {
  const w = open(),
    s = w.s;
  assert.deepEqual(earned(s), []);
  assert.ok(!putOn(s, 'boots'));
  for (const id of Object.keys(HANDWEAR)) {
    assert.ok(SLOTS[HANDWEAR[id].slot], id);
    assert.ok(HANDWEAR[id].how(s).length > 5);
    if (HANDWEAR[id].slot === 'nail') assert.ok(NAILS.includes(`${id}: '#`), `${id} has no color`);
  }
  for (const id of IDS) {
    s.tiny.beads[id] = 127;
    s.tiny.hide[id] = 30;
  }
  for (const k of ASK_IDS) s.tiny.asks[k] = 1;
  for (const k of DREAM_IDS) s.tiny.winks[k] = 255;
  Object.assign(s.ravel, { n: 40, gold: Array.from({ length: 40 }, (_, i) => i + 1) });
  assert.equal(earned(s).length, Object.keys(HANDWEAR).length);
  assert.ok(putOn(s, 'boots') && wears(s, 'boots'));
  putOn(s, 'springs');
  assert.ok(!wears(s, 'boots') && wears(s, 'springs'));
  putOn(s, 'springs');
  assert.ok(!wears(s, 'springs'));
  putOn(s, 'pearl');
  assert.ok(wears(World.load(clone(clean(w.save()))).s, 'pearl'));
});

test('boots run faster, feathers fall slower, and woollops follow slippers', () => {
  const far = (shoe) => {
    const w = open('home'),
      v = w.s.villages[0];
    if (shoe) w.s.tiny.hand.shoe = shoe;
    shrink(w, v.x, v.z);
    const m = w.small;
    m.solids = [];
    let d = 0;
    for (let i = 0; i < 40; i++) {
      m.look = 9;
      m.solids = [];
      const x = m.x,
        z = m.z;
      m.go = { x: 0.6, z: 0.8, run: true };
      w.step(0.05);
      d += dist2(x, z, m.x, m.z);
    }
    return d;
  };
  assert.ok(far('boots') > far() * 1.3);
  const fall = (cuff) => {
    const w = open('home'),
      v = w.s.villages[0];
    if (cuff) w.s.tiny.hand.cuff = cuff;
    shrink(w, v.x, v.z);
    w.small.y += 8;
    w.small.up = true;
    let t = 0;
    while (w.small.up && t < 20) {
      w.small.go = { x: 0, z: 0, hold: true };
      w.step(0.05);
      t += 0.05;
    }
    return t;
  };
  assert.ok(fall('feathers') > fall() * 2.5);
  const w = open('home'),
    t = w.s.things.find((o) => o.kind === 'woollop' && o.mode === 'rest' && !o.gone);
  w.s.tiny.hand.shoe = 'slippers';
  shrink(w, t.x + 9, t.z);
  w.small.x = t.x + 9;
  const was = dist2(t.x, t.z, w.small.x, w.small.z);
  idle(w, 5);
  assert.ok(dist2(t.x, t.z, w.small.x, w.small.z) < Math.min(was, 5.2), 'it came along');
});

test('the list of pictures never trips over itself, and remembers what you’ve taken', () => {
  for (const id of IDS) {
    const w = open(id);
    shrink(w, w.s.villages[0].x, w.s.villages[0].z);
    idle(w, 1);
    const all = snap(w, () => true);
    assert.ok(all.includes('spire'));
    assert.deepEqual(
      snap(w, () => true).filter((k) => all.includes(k)),
      [],
    );
    assert.deepEqual(
      snap(w, () => false).filter((k) => !['paddle', 'above', 'flying'].includes(k)),
      [],
    );
    assert.ok(World.load(clone(clean(w.save()))).s.tiny.asks.spire);
    growBack(w);
    assert.deepEqual(
      snap(w, () => true),
      [],
    );
  }
});

test('a tune goes into the grid and back without changing', () => {
  let r = 5;
  const rnd = (n) => (r = (r * 16807) % 2147483647) % n;
  for (let i = 0; i < 400; i++) {
    const g = Array.from({ length: STEPS }, () => (rnd(3) ? null : rnd(TONGUES))),
      t = tuneOf(g);
    assert.deepEqual(gridOf(t), t.length ? g : Array(STEPS).fill(null));
    const s = { tune: clone(t) };
    tidyTune(s);
    assert.deepEqual(s.tune, t);
    if (t.length)
      assert.equal(
        t.reduce((a, n) => a + n[1], 0),
        STEPS,
      );
  }
  const w = open();
  w.s.tune = [
    [3, 2],
    [null, 4],
    [9, 1],
  ];
  assert.deepEqual(World.load(clone(clean(w.save()))).s.tune, w.s.tune);
});

test('nonsense in a save file is thrown out', () => {
  const s = {
    tiny: {
      beads: { home: 999, '<b>': 3, ember: 'x' },
      hide: { home: -4, snow: Infinity, tide: 12 },
      won: NaN,
      photos: 'many',
      asks: { spire: 1, '<img>': 1 },
      hand: { hat: 'boots', shoe: 'constructor', ring: 'pearl' },
      winks: { sky: 513, '<b>': 2, bath: -1 },
      woke: { sky: 40, bath: 'x' },
      slept: -3,
      dreamt: '<i>',
      book: '__proto__',
    },
    tune: [[0, 2], [99, 1], [null, 400], 'x', [1, 1.5], ...Array(90).fill([1, 1])],
  };
  tidyTiny(s);
  tidyTune(s);
  assert.deepEqual(s.tiny, {
    been: 0,
    beads: { home: 999 & 127 },
    hide: { tide: 12 },
    won: 0,
    photos: 0,
    asks: { spire: 1 },
    hand: { ring: 'pearl' },
    winks: { sky: 1 },
    woke: { sky: 40 },
    slept: 0,
    dreamt: null,
    book: null,
  });
  assert.equal(s.tune.length, 48);
  assert.deepEqual(s.tune[0], [0, 2]);
  for (const bad of [null, 7, 'x', []]) {
    const q = { tiny: bad, tune: bad };
    tidyTiny(q);
    tidyTune(q);
    assert.deepEqual(q.tiny, newTiny());
    assert.deepEqual(q.tune, []);
  }
});

test('the fun extras are counted apart, so the number at the top stays where it was', () => {
  const w = open(),
    before = tally(w.s),
    E = extras(w.s);
  assert.ok(E.every((e) => e.n === 0 && e.of > 0));
  for (const id of IDS) {
    w.s.tiny.beads[id] = 127;
    w.s.tiny.hide[id] = 9;
  }
  for (const k of ASK_IDS) w.s.tiny.asks[k] = 1;
  w.s.post = { wait: 9, done: Object.fromEntries(LETTER_IDS.map((id) => [id, { v: 'kind', s: 0, w: 0 }])) };
  for (const k of DREAM_IDS) w.s.tiny.winks[k] = 255;
  Object.assign(w.s.ravel, { n: 40, gold: Array.from({ length: 60 }, (_, i) => i + 1) });
  w.s.little = { st: 'rest', t: 0, n: 0, kin: IDS.slice(0, 7).map((isle) => ({ name: 'A', isle })) };
  assert.ok(extras(w.s).every((e) => e.n === e.of));
  assert.equal(tally(w.s).pct, before.pct);
  assert.equal(tally(w.s).of, before.of);
});
void floorAt;
void solids;

// ---- found in review and playtesting
test('when nobody has been found for a while, the giggles say so', () => {
  const w = open('home'),
    v = w.s.villages[0],
    heard = [];
  shrink(w, v.x + 6, v.z + 6);
  w.on('small', (e) => heard.push(e));
  const G = startHide(w, v.id);
  assert.ok(G);
  for (const k of G.kids) k.x += 0;
  const m = w.small;
  for (let i = 0; i < 30 * 30; i++) {
    m.x = v.x + 30;
    m.z = v.z;
    w.step(1 / 30);
  }
  const g = heard.filter((e) => e.st === 'giggle');
  assert.ok(g.some((e) => !e.stuck) && g.some((e) => e.stuck));
  assert.ok(g.every((e) => Number.isFinite(e.y)));
});
test('swimming out to sea ends in words, not in a wall you can’t see', () => {
  const w = open('home'),
    heard = [];
  shrink(w, 0, 0);
  w.on('small', (e) => heard.push(e.st));
  const m = w.small;
  for (let i = 0; i < 30 * 60; i++) {
    m.go = { x: 1, z: 0, run: true };
    w.step(1 / 30);
  }
  assert.ok(heard.includes('edge'));
  assert.ok(heard.filter((s) => s === 'edge').length <= 4);
});

test('humming sends it to sleep if you’re beside it, and it says so when it won’t go', () => {
  const w = open(),
    c = w.s.creature;
  c.hunger = 0.2;
  c.energy = 1;
  c.anger = 0;
  shrink(w, c.x + 9, c.z);
  const m = w.small;
  m.x = c.x + 40;
  assert.equal(humTo(w), 'far');
  const by = () => {
    m.x = c.x + 2 + c.size * 0.9;
    m.z = c.z;
  };
  by();
  c.hunger = 0.95;
  assert.equal(humTo(w), 'hungry');
  c.hunger = 0.2;
  by();
  assert.equal(humTo(w), '');
  for (let i = 0; i < 30; i++) w.step(1 / 30);
  assert.ok(asleep(w));
  let t = 0;
  while (asleep(w) && t < 90) {
    w.step(1 / 30);
    t += 1 / 30;
  }
  assert.ok(t > 15, `long enough to climb in: ${t}`);
  assert.ok(t < 89, 'and not for ever');
});

test('giants and rivals are solid, and every one of them has something to say', () => {
  for (const id of Object.keys(TITANS))
    for (const st of ['asleep', 'awake', 'happy', 'beaten'])
      assert.ok(SMALL_TALK.giant[id]?.[st]?.length, `${id} ${st}`);
  for (const id of Object.keys(RIVALS)) {
    assert.ok(SMALL_TALK.rival[id].here.length && SMALL_TALK.rival[id].friend.length && SMALL_TALK.pet[id].length, id);
  }
  const w = World.load(raw()),
    s = w.s,
    c = s.creature,
    T = s.titan;
  s.peril = null;
  s.rival = null;
  assert.ok(T, 'there’s a giant here');
  T.st = 'sleep';
  T.done = null;
  shrink(w, { x: c.x + 3, z: c.z });
  const m = w.small;
  Object.assign(m, { x: T.x + 8, z: T.z, y: w.h(T.x + 8, T.z) });
  let n = whatsNear(w, m);
  assert.equal(n.k, 'giant');
  const [who] = smallTalk(n, T, s.rival);
  assert.notEqual(who, TITANS[T.id].name, 'its name would give it away before it wakes');
  T.st = 'walk';
  n = whatsNear(w, m);
  assert.equal(smallTalk(n, T, s.rival)[0], TITANS[T.id].name);
  // Nobody can end up standing inside one, even when it walks at you.
  T.id = 'grumble';
  T.st = 'sleep';
  m.look = 0;
  const from = { x: T.x + 12, z: T.z };
  Object.assign(m, from, { y: w.h(from.x, from.z) });
  for (let t = 0; t < 4; t += 1 / 60) {
    m.go = { x: -1, z: 0, run: true };
    stepSmall(w, 1 / 60);
  }
  assert.ok(dist2(m.x, m.z, T.x, T.z) > 6.9, `${dist2(m.x, m.z, T.x, T.z)}`);
});
test('no lost bead is stuck inside anything that can’t be moved', () => {
  let w = World.load(raw());
  for (const id of Object.keys(ISLES)) {
    if (id === 'own') continue;
    if (w.s.isle !== id) w = w.sail(id);
    for (const b of beadsOf(w))
      for (const o of solids(w, b.x, b.z, 30))
        if (o.e.kind !== 'rock')
          assert.ok(dist2(o.x, o.z, b.x, b.z) > o.r, `${id}: a bead inside ${o.e.kind || o.e.id || 'something'}`);
  }
});
