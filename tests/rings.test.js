// Rings: there's always another, the last one wants the whole story, and nobody gets there by dancing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { World } from '../js/sim/world.js';
import { tally, extras, stepEver } from '../js/sim/tally.js';
import {
  SOURCES,
  RINGS,
  WHOLE,
  LAST,
  STAGES,
  KIND_IDS,
  costOf,
  ringsFor,
  pointsOf,
  stepRings,
  ringsCanCome,
  stagesOf,
  kindsOf,
  kindOfDeed,
  ringGrowth,
  ringInfo,
  nextRing,
} from '../js/sim/rings.js';
import { Rings } from '../js/rings.js';
import { noticeChanges } from '../js/sim/changes.js';
import { maxSize } from '../js/sim/growth.js';
import { ACTIONS, SPECIES } from '../js/sim/brain.js';
import { ISLES } from '../js/sim/isles.js';
import { TRIALS } from '../js/sim/trials.js';
import { MIRACLES } from '../js/sim/miracles.js';
import { TITANS } from '../js/sim/titans.js';
import { RIVALS } from '../js/sim/rivals.js';
import { TOWN } from '../js/sim/town.js';
import { FINERY } from '../js/sim/growth.js';
import { KNOTS } from '../js/sim/knots.js';
import { WILD_IDS } from '../js/sim/unmade.js';
import { lookOf, okLook } from '../js/sim/play.js';

const clone = (o) => JSON.parse(JSON.stringify(o)),
  IDS = Object.keys(ISLES);
const saves = () =>
  readdirSync(new URL('./saves/', import.meta.url)).map((f) => {
    const o = JSON.parse(readFileSync(new URL(`./saves/${f}`, import.meta.url), 'utf8'));
    return [f, o.slot?.state || o.state || o];
  });
function hatched(species = 'owlmoth') {
  const w = World.create({ seed: 5, species });
  while (w.s.egg) w.rubEgg(0.5);
  w.s.wishes.lesson = 99;
  return w;
}
// Everything there is to do on the islands, done, in a made-up game.
function finished() {
  let w = hatched();
  for (const id of IDS) {
    if (w.s.isle !== id) w = w.sail(id);
    const q = w.s;
    for (const v of q.villages) Object.assign(v, { faithful: true, love: 90 });
    for (const t of ISLES[id].tales) q.wishes.done[t] = 1;
    for (const g of [...q.shells, ...q.glyphs]) g.found = true;
    if (q.titan) q.titan.done = 'happy';
    q.spots.door.open = true;
    stepEver(w, 9);
  }
  const q = w.s;
  for (const m in MIRACLES) q.god.skills[m] = true;
  for (const t in TRIALS) q.medals[t] = { best: 1, medal: 2 };
  q.bag = Object.keys(FINERY);
  q.verses = Object.keys(TITANS);
  q.rivals = Object.fromEntries(Object.keys(RIVALS).map((r) => [r, { st: 'friend', isle: 'ember', day: 1 }]));
  for (const k in KNOTS) q.knots[k] = { n: 9 };
  q.ever.b = Object.keys(TOWN);
  w = w.sail('own');
  for (const k of WILD_IDS) w.s.own.met[k] = 1;
  return w;
}
// The same, short of some gold medals and wild things, until just so much of it is done.
function doneTo(n) {
  const w = finished(),
    s = w.s,
    over = () => tally(s).n > n;
  for (const k of WILD_IDS) if (over()) delete s.own.met[k];
  for (const t in TRIALS) for (let m = 0; m < 3 && over(); m++) s.medals[t].medal--;
  for (const k in KNOTS) if (over()) delete s.knots[k];
  for (const part of Object.values(s.atlas)) for (const g of part.shells || []) if (over()) g.found = false;
  for (const part of Object.values(s.atlas))
    for (const t of Object.keys(part.tales?.done || {})) if (over()) delete part.tales.done[t];
  assert.equal(tally(s).n, n);
  return w;
}
// A share of each of the things counted on the side.
function aside(s, f) {
  s.ravel = {
    n: Math.round(32 * f),
    at: 1,
    gold: Array.from({ length: Math.round(32 * f * 0.5) }, (_, i) => i + 1),
    hints: 3,
    wait: 0,
    helped: [],
  };
  const beads = Math.round(49 * f);
  s.tiny ||= {};
  s.tiny.beads = Object.fromEntries(
    IDS.slice(0, 7).map((id, i) => [id, (1 << Math.max(0, Math.min(7, beads - i * 7))) - 1]),
  );
  s.tiny.hide = Object.fromEntries(IDS.slice(0, Math.round(7 * f)).map((id) => [id, 1]));
  s.post = { ...s.post, done: Object.fromEntries(Array.from({ length: Math.round(21 * f) }, (_, i) => [`l${i}`, 1])) };
}
const live = (w, secs) => {
  for (let i = 0; i < secs * 2; i++) {
    w.s.t += 0.5;
    stepRings(w, 0.5);
  }
};

test('the whole comes to 770, each ring costs a tenth more than the last, and the last wants all of it', () => {
  assert.equal(WHOLE, 770);
  assert.equal(SOURCES.find((o) => o.id === 'isles').most, tally({}).of, 'a point for each thing on the list');
  assert.deepEqual(
    SOURCES.map((o) => o.id)
      .filter((id) => !['isles', 'broad', 'rest'].includes(id))
      .sort(),
    extras({})
      .map((x) => x.id)
      .sort(),
    'everything counted on the side is worth something',
  );
  for (let n = 1; n < RINGS; n++) {
    const a = costOf(n) - costOf(n - 1),
      b = costOf(n + 1) - costOf(n);
    assert.ok(Math.abs(b / a - 1.1) < 1e-9);
  }
  assert.equal(ringsFor(WHOLE), 40);
  assert.equal(ringsFor(WHOLE - 1), 39);
  assert.equal(ringsFor(0), 0);
  assert.equal(LAST, 32, 'all that the islands can give');
});
test('somebody with four fifths of the islands has about 28, and the biggest changes still to come', () => {
  const w = doneTo(191);
  assert.equal(tally(w.s).pct, 78 + (191 / 242 >= 0.79 ? 1 : 0));
  aside(w.s, 0.5);
  const n = ringsFor(pointsOf(w.s));
  assert.ok(n >= 27 && n <= 29, `${n} rings`);
  aside(w.s, 0.3);
  assert.ok(ringsFor(pointsOf(w.s)) >= 26);
  // However its rings fell, none of its fourth stages can be in yet.
  for (const k of KIND_IDS) assert.ok(stagesOf(k.repeat(n))[k] === 3);
  const all = finished();
  aside(all.s, 1);
  assert.ok(ringsFor(pointsOf(all.s)) <= 32, 'not even with every last thing done');
});
test('somebody a twentieth of the way has 5 or 6', () => {
  const w = hatched();
  for (const t of ISLES.home.tales.slice(0, 5)) w.s.wishes.done[t] = 1;
  for (const g of w.s.shells.slice(0, 2)) g.found = true;
  w.s.medals[ISLES.home.trials[0]] = { best: 1, medal: 0 };
  w.s.ever = { v: w.s.villages.map((v) => v.id).slice(0, 2), b: [] };
  assert.equal(tally(w.s).n, 12);
  assert.equal(tally(w.s).pct, 4 + (12 / 242 >= 0.05 ? 1 : 0));
  const n = ringsFor(pointsOf(w.s));
  assert.ok(n === 5 || n === 6, `${n} rings`);
  aside(w.s, 0.05);
  assert.ok(ringsFor(pointsOf(w.s)) <= 7);
});
test('doing the same things forever earns nothing', () => {
  const w = hatched(),
    c = w.s.creature;
  live(w, 120);
  const n = c.rings.length,
    p = pointsOf(w.s);
  assert.ok(n >= 1 && n <= 2);
  for (let round = 0; round < 40; round++) {
    c.did = Object.fromEntries(Object.keys(ACTIONS).map((id) => [id, (c.did?.[id] || 0) + 5000]));
    w.s.stats.casts += 5000;
    w.s.stats.saved += 5000;
    w.s.bouts = { won: round * 100, lost: round * 50 };
    w.s.god.wonder = w.s.god.max;
    live(w, 30);
  }
  assert.equal(pointsOf(w.s), p);
  assert.equal(c.rings.length, n);
});
test('rings owed to an old game come one at a time, over several minutes, and nobody pretends to know when they were from', () => {
  const w = doneTo(191);
  aside(w.s, 0.5);
  const c = w.s.creature,
    heard = [];
  w.s.t = 40 * 3600;
  c.did = {
    dance: 900,
    pat_folk: 700,
    give_food: 300,
    eat_tree: 500,
    cast_rain: 900,
    cast_mend: 500,
    throw_rock: 200,
    poop_field: 60,
  };
  const due = ringsFor(pointsOf(w.s));
  w.on('ring', (e) => heard.push({ ...e, t: w.s.t }));
  const from = w.s.t;
  live(w, 15);
  assert.equal(heard.length, 0, 'time to look around first');
  live(w, 1200);
  assert.equal(c.rings.length, due);
  assert.deepEqual(
    heard.map((e) => e.n),
    Array.from({ length: due }, (_, i) => i + 1),
  );
  const gaps = heard.slice(1).map((e, i) => e.t - heard[i].t),
    all = heard.at(-1).t - from;
  assert.ok(all > 240 && all < 720, `${all} seconds in all`);
  assert.ok(Math.min(...gaps) >= 6);
  assert.ok(gaps[0] < gaps.at(-2), 'the early ones are quicker');
  assert.ok(c.rings.every((r) => r.split(' ').length === 2));
  assert.match(ringInfo(c, 3).when, /before/);
  assert.ok(new Set(c.rings).size > 8, 'and they don’t all say the same thing');
  // From here on it's written down.
  w.s.medals.pies = { best: 1, medal: 2 };
  w.s.ever.b = Object.keys(TOWN);
  for (const k of WILD_IDS) w.s.own.met[k] = 1;
  c.did.dance += 30;
  live(w, 120);
  assert.ok(c.rings.length > due);
  assert.match(ringInfo(c, due).when, /^Day \d+, on .+, when .+\.$/);
});
test('never in a fight, a challenge, a lesson, a game or its sleep', () => {
  const busy = {
    tussle: (w) => (w.s.tussle = { st: 'ready' }),
    trial: (w) => (w.s.trial = { id: 'pies' }),
    lesson: (w) => (w.s.wishes.lesson = 2),
    storm: (w) => (w.s.peril = { on: true }),
    warning: (w) => (w.s.peril = { warned: true }),
    giant: (w) => (w.s.titan = { st: 'walk' }),
    riding: (w) => (w.small = { ride: {} }),
    asleep: (w) => (w.s.creature.anim = 'sleep'),
    title: (w) => (w.title = true),
  };
  for (const [what, go] of Object.entries(busy)) {
    const w = hatched();
    go(w);
    assert.equal(ringsCanCome(w), false, what);
    live(w, 200);
    assert.equal(w.s.creature.rings?.length || 0, 0, what);
  }
  const w = hatched();
  live(w, 60);
  assert.ok(w.s.creature.rings.length);
});
test('what it does decides the kind, and one thing it does a lot of doesn’t paint every ring', () => {
  const grow = (each) => {
    const w = doneTo(191);
    aside(w.s, 0.5);
    w.s.t = 3600 * 10;
    w.s.creature.did = Object.fromEntries(Object.entries(each).map(([k, v]) => [k, v * 10]));
    live(w, 1500);
    return stagesAndCounts(w.s.creature);
  };
  const stagesAndCounts = (c) => Object.fromEntries(KIND_IDS.map((k) => [k, kindsOf(c.rings).split(k).length - 1]));
  // An hour each, as the game really plays: one left to itself, one praised for every kindness, one for every cruelty, one only for dancing.
  const plain = grow({
      dance: 44,
      raid_store: 5,
      pat_folk: 31,
      give_food: 26,
      throw_rock: 27,
      hug_woollop: 21,
      play_ball: 6,
      eat_woollop: 17,
      poop_wild: 15,
      give_wood: 24,
      eat_tree: 23,
    }),
    kind = grow({
      dance: 63,
      give_wood: 49,
      pat_folk: 46,
      eat_tree: 26,
      poop_field: 7,
      cast_rain: 76,
      eat_food: 15,
      cast_bounty: 56,
      cast_mend: 51,
      cast_grove: 22,
    }),
    cruel = grow({
      throw_rock: 15,
      raid_store: 58,
      cast_fire: 71,
      poop_village: 31,
      cast_bolt: 85,
      eat_woollop: 16,
      eat_folk: 20,
    }),
    dancer = grow({ dance: 209, raid_store: 8, eat_woollop: 12, eat_tree: 11, give_food: 5 });
  assert.ok(Object.values(plain).filter((n) => n >= 4).length >= 4, JSON.stringify(plain));
  assert.ok(kind.t > kind.w * 2 && kind.b >= 4 && kind.t >= 8, JSON.stringify(kind));
  assert.ok(cruel.w > cruel.t * 3 && cruel.w >= 10 && cruel.b >= 4, JSON.stringify(cruel));
  assert.ok(dancer.h >= 9 && dancer.h <= 18 && dancer.w >= 4, JSON.stringify(dancer));
});
test('each ring goes by what has been done since the one before', () => {
  const w = hatched(),
    c = w.s.creature;
  live(w, 120);
  let n = c.rings.length;
  const next = (did) => {
    for (const [k, v] of Object.entries(did)) c.did[k] = (c.did[k] || 0) + v;
    for (const m in MIRACLES)
      if (!w.s.god.skills[m]) {
        w.s.god.skills[m] = true;
        if (ringsFor(pointsOf(w.s)) > n) break;
      }
    live(w, 60);
    assert.ok(c.rings.length > n);
    n = c.rings.length;
    return ringInfo(c, n - 1);
  };
  c.did ||= {};
  assert.equal(next({ dance: 400 }).kind, 'h');
  const r = next({ cast_rain: 30, cast_bounty: 400 });
  assert.equal(r.kind, 'b');
  assert.match(r.text, /^Mostly making food by miracle\.$/);
  assert.match(r.when, /when you learned a miracle/);
  assert.equal(next({ wrestle: 50 }).kind, 'w');
});
test('every deed has a kind, and the quiet ones are noticed too', () => {
  for (const id in ACTIONS) assert.ok(KIND_IDS.includes(kindOfDeed(id)), id);
  assert.deepEqual(
    Object.keys(ACTIONS).filter((id) => ACTIONS[id].verb === 'cast' && kindOfDeed(id) !== 'b'),
    ['cast_mend'],
  );
  const w = hatched(),
    c = w.s.creature;
  live(w, 60);
  c.plan = { id: 'explore', steps: [], i: 0, t: 0, total: 0 };
  live(w, 2);
  c.plan = { id: 'watch', steps: [], i: 0, t: 0, total: 0 };
  live(w, 2);
  assert.equal(c.ring.quiet.explore, 1);
  assert.equal(c.ring.quiet.watch, 1);
});
test('the stages are spread out, and the fourth wants more than the islands have', () => {
  assert.deepEqual(
    STAGES,
    [...STAGES].sort((a, b) => a - b),
  );
  assert.deepEqual(stagesOf('tt'), {
    ...{ t: 1, w: 0, b: 0, h: 0, s: 0, n: 2, all: false },
    count: { t: 2, w: 0, b: 0, h: 0, s: 0 },
  });
  assert.equal(stagesOf('t'.repeat(32)).t, 3);
  assert.equal(stagesOf('t'.repeat(33)).t, 3);
  assert.equal(stagesOf('t'.repeat(34)).t, 4);
  // A creature that does a bit of everything still gets some of them.
  const even = stagesOf('twbhs'.repeat(8));
  assert.ok(even.all && KIND_IDS.filter((k) => even[k] === 4).length >= 2);
  for (let n = 1; n <= 40; n++)
    for (const k of KIND_IDS)
      assert.ok(stagesOf('twbhs'.repeat(8).slice(0, n))[k] >= stagesOf('twbhs'.repeat(8).slice(0, n - 1))[k]);
});
test('a little bigger with every ring, never more than an eighth, and nobody shrinks', () => {
  for (const sp of Object.values(SPECIES))
    for (let isles = 0; isles <= 7; isles++) {
      let was = (4.6 + 0.5 * isles) * sp.grow;
      assert.equal(maxSize(isles, sp.grow), was);
      for (let n = 1; n <= 40; n++) {
        const now = maxSize(isles, sp.grow, n);
        assert.ok(now > was);
        was = now;
      }
    }
  assert.ok(Math.abs(ringGrowth(40) - 1.12) < 1e-9 && ringGrowth(999) === ringGrowth(40) && ringGrowth() === 1);
  const w = World.load(clone(saves().find(([f]) => f === 'v6-tide.json')[1])),
    c = w.s.creature,
    was = c.size;
  for (let i = 0; i < 20 * 60; i++) {
    w.step(1 / 20);
    assert.ok(w.s.creature.size >= was - 1e-9);
  }
});
test('rings never touch its alignment or yours', () => {
  const w = doneTo(191),
    c = w.s.creature;
  w.s.t = 9999;
  c.align = -0.4;
  w.s.god.align = 0.3;
  live(w, 900);
  assert.ok(c.rings.length > 20);
  assert.equal(c.align, -0.4);
  assert.equal(w.s.god.align, 0.3);
});
test('every old save loads, is given its rings in real play, and keeps them', () => {
  for (const [f, s] of saves()) {
    const w = World.load(clone(s));
    assert.ok(w, f);
    if (!w.s.creature) continue;
    w.s.wishes.lesson = 99;
    for (let i = 0; i < 20 * 40; i++) w.step(1 / 20);
    const back = World.load(clone(w.save()));
    assert.deepEqual(back.s.creature.rings, w.s.creature.rings, f);
    assert.deepEqual(back.s.creature.ring, w.s.creature.ring, f);
    // Even if everything it had them for were to vanish.
    const c = back.s.creature;
    c.rings = Array.from({ length: 12 }, () => 't pat_folk 3 home villages');
    live(back, 100);
    assert.equal(c.rings.length >= 12, true, f);
  }
});
test('a save file can say what it likes about rings', () => {
  const s = clone(saves().find(([f]) => f === 'v6-tide.json')[1]),
    load = (c) => {
      const q = clone(s);
      Object.assign(q.creature, c);
      const w = World.load(q);
      assert.ok(w);
      live(w, 90);
      nextRing(w.s);
      for (let i = 0; i < 41; i++) ringInfo(w.s.creature, i);
      return w.s.creature;
    };
  assert.deepEqual(
    load({
      rings: [
        't pat_folk 12 snow giants',
        '<b>',
        7,
        null,
        'w <img> 3 home',
        'h dance -4 home',
        'h dance 4 nowhere',
        'toString x',
        'b constructor 5 home <i>',
      ],
    }).rings.slice(0, 5),
    ['t pat_folk 12 snow giants', 'w wait 3 home', 'h dance', 'h dance', 'b wait 5 home'],
  );
  assert.equal(load({ rings: Array(900).fill('t pat_folk') }).rings.length, 40);
  for (const rings of [{}, 'tttt', 5, null, [[]]]) assert.ok(Array.isArray(load({ rings }).rings));
  for (const ring of [
    [],
    'x',
    9,
    null,
    {
      owed: { t: 1e99, w: 'x' },
      did: { dance: NaN, __proto__: 3 },
      at: [],
      quiet: { sleep: -5, hop: 3 },
      old: 1e9,
      due: -3,
    },
  ])
    assert.ok(load({ rings: [], ring }).ring);
  assert.deepEqual(stagesOf({ length: 4 }), stagesOf(''));
  assert.deepEqual(stagesOf([['t'], null, 4]), stagesOf(''));
});
test('a picture or a statue remembers the rings it had then, and older ones have none', () => {
  const w = hatched(),
    c = w.s.creature;
  assert.equal('rings' in lookOf(c), false);
  c.rings = ['t pat_folk', 'h dance 3 home', 't give_food 4 home stories'];
  assert.equal(lookOf(c).rings, 'tht');
  assert.equal(okLook({ ...lookOf(c), rings: 'th<t>'.repeat(99) }).rings.length, 40);
  assert.equal('rings' in okLook({ ...lookOf(c), rings: 12 }), false);
});
test('the next ring says what it’s waiting for, in words', () => {
  const w = hatched();
  assert.match(nextRing(w.s).text, /on (its|their) way/);
  live(w, 120);
  const a = nextRing(w.s);
  assert.match(
    a.text,
    /^Ring \d+ wants about .+ you’ve never done before, like .+ or .+\. Doing something again doesn’t count\.$/,
  );
  assert.ok(a.of >= 0 && a.of < 1);
  const all = finished();
  aside(all.s, 1);
  live(all, 1500);
  assert.match(nextRing(all.s).text, /nothing new left on these islands|never done before/);
  all.s.creature.rings = Array(40).fill('t pat_folk');
  assert.equal(nextRing(all.s), null);
});
test('nobody is promised a ring for things there aren’t enough of', () => {
  const w = finished();
  aside(w.s, 1);
  w.s.creature.rings = Array(LAST).fill('t pat_folk');
  w.s.medals = {}; // plenty still to do, but never enough for the next one
  const t = nextRing(w.s).text;
  assert.ok(tally(w.s).n < tally(w.s).of);
  assert.match(t, /^Ring 33 wants more than these islands have left\./);
  // The day there’s somewhere else to go, it says what it used to.
  const broad = SOURCES.find((o) => o.id === 'broad');
  delete broad.later;
  try {
    assert.match(nextRing(w.s).text, /wants about \d+ more things/);
  } finally {
    broad.later = true;
  }
});
test('what changes about its looks is told the way it looks, with a mane or a garden in the way', () => {
  const w = hatched(),
    c = w.s.creature,
    said = [];
  c.species = 'brambuck';
  w.on('changed', (e) => said.push(e.text));
  const turn = (rings, align) => {
    said.length = 0;
    c.rings = [...rings].map((k) => `${k} dance`);
    c.align = 0;
    c.marks = { good: 0, evil: 0, size: 3 };
    c.align = align;
    noticeChanges(w);
    return said[0];
  };
  assert.match(turn('', 0.3), /around .* neck/);
  assert.match(turn('w'.repeat(40), 0.3), /mane/);
  assert.match(turn('', -0.3), /Something sharp/);
  assert.match(turn('tttt', -0.3), /thorns coming up in the moss/);
});
test('a ring never claims a deed of another kind, whatever the save says', () => {
  const c = { rings: ['t wait', 'w wait 4 tide', 's wait', 'h dance', 't hop'] };
  assert.equal(ringInfo(c, 0).text, 'Left over from earlier.');
  assert.equal(ringInfo(c, 1).text, 'Left over from earlier.');
  assert.equal(ringInfo(c, 2).text, 'Mostly waiting for you.');
  assert.equal(ringInfo(c, 3).text, 'Mostly dancing for villagers.');
  assert.equal(ringInfo(c, 4).text, 'Left over from earlier.');
});
test('the page about its rings says what each was, and prints nothing a save file made up', () => {
  const s = clone(saves().find(([f]) => f === 'v6-tide.json')[1]);
  s.creature.rings = ['h dance 4 tide medals', 't <img> 9 tide <b>', 's wait'];
  const w = World.load(s),
    page = new Rings().page(w.s);
  assert.match(page, /3 of 40/);
  for (const k of ['Showy', 'Tender', 'Steady']) assert.match(page, new RegExp(`<b>${k}</b><span>1</span>`));
  assert.doesNotMatch(page, /Wild|<img|undefined|NaN/);
  assert.equal(new Rings().page({ creature: { rings: undefined } }), '');
  assert.match(new Rings().page({ ...w.s, creature: { ...w.s.creature, rings: [] } }), /No rings yet/);
});
