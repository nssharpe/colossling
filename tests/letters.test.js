// Letters from finished islands: each can be settled every way it says it can, whichever way the story before it went,
// something stays behind, and nobody's save or percentage minds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { World } from '../js/sim/world.js';
import { ISLES, VILLAGE } from '../js/sim/isles.js';
import { TALES, KINDS, place } from '../js/sim/tales.js';
import { startAt } from '../tools/pace.mjs';
import { WISHES } from '../js/sim/wishes.js';
import { tally, extras } from '../js/sim/tally.js';
import { clean } from '../js/store.js';
import { keepsakes } from '../js/view/keepsakes.js';
import {
  LETTERS,
  LETTER_IDS,
  KEEPSAKES,
  FIRST,
  AFTER,
  answered,
  downHere,
  ended,
  homecoming,
  letterGoal,
  openLetter,
  pile,
  putBack,
  readLetter,
} from '../js/sim/letters.js';
import { callCreature } from '../js/sim/creature.js';
import { takeTo, wayTo } from '../js/ways.js';
import { answer, clone, finished, run, withLetter, ISLANDS } from './lib/answer.js';

const PASTS = ['kind', 'wicked'],
  raw = (f) => JSON.parse(readFileSync(new URL(`./saves/${f}.json`, import.meta.url), 'utf8'));
// Everything a version of a letter says.
const said = (T) => [
  T.title,
  T.letter,
  ...(T.steps || [T]).flatMap((S) => [S.text, ...S.ways.map((w) => w.end || '')]),
];

test('there are letters for every island, each after a story that can end both ways, and both versions are finished', () => {
  assert.ok(LETTER_IDS.length >= 16);
  for (const isle of ISLANDS) assert.ok(LETTER_IDS.filter((id) => LETTERS[id].isle === isle).length >= 2, isle);
  assert.equal(new Set(LETTER_IDS.map((id) => LETTERS[id].after)).size, LETTER_IDS.length, 'one letter to a story');
  let unlike = 0;
  const kinds = new Set();
  for (const id of LETTER_IDS) {
    const L = LETTERS[id];
    assert.ok(ISLES[L.isle].tales.includes(L.after), `${id} follows a story from somewhere else`);
    assert.ok(ISLES[L.isle].villages.some((v) => v.id === L.vid) && VILLAGE[L.vid], id);
    const old = TALES[L.after];
    if (old)
      assert.ok(
        (old.steps || [old]).flatMap((S) => S.ways).some((w) => w.good === -1),
        `${L.after} only ends well`,
      );
    else assert.ok(WISHES[L.after].spoiled || WISHES[L.after].failed, L.after);
    const tasks = PASTS.map((v) => {
      const T = L[v],
        steps = T.steps || [T];
      assert.ok(T.title && T.letter && L.from && L.hand, `${id} ${v}`);
      assert.ok(T.letter.length < 460, `${id} ${v} goes on a bit: ${T.letter.length}`);
      const ends = steps.at(-1).ways;
      assert.ok(ends.some((w) => w.good === 1) && ends.some((w) => w.good === -1), `${id} ${v} has only one way to go`);
      for (const S of steps) {
        assert.ok(S.text && S.text.length < 300, `${id} ${v}: ${S.text.length}`);
        for (const w of S.ways) {
          kinds.add(w.do);
          assert.ok(KINDS[w.do], `${id}: ${w.do}`);
          if (w.end !== undefined) assert.ok(KEEPSAKES[w.keeps], `${id} ${v}: ${w.keeps} isn’t a keepsake`);
        }
      }
      return JSON.stringify(
        steps.map((S) => S.ways.find((w) => w.good !== -1)).map((w) => [w.do, w.m, w.what, w.ride]),
      );
    });
    if (tasks[0] !== tasks[1]) unlike++;
    assert.notEqual(L.kind.letter, L.wicked.letter);
  }
  assert.ok(unlike >= LETTER_IDS.length / 2, `${unlike} ask for something different`);
  for (const k of [
    'small',
    'hum',
    'hide',
    'ball',
    'bout',
    'whelk',
    'build',
    'wears',
    'unseen',
    'dark',
    'still',
    'tune',
  ])
    assert.ok(kinds.has(k), `nothing uses ${k}`);
});
test('the words are in order: curly quotes, no island’s name typed out, nothing said twice, every keepsake used', () => {
  const ends = new Map(),
    used = new Set();
  for (const id of LETTER_IDS)
    for (const v of PASTS) {
      for (const t of said(LETTERS[id][v])) {
        assert.ok(!/['"]|--|\.\.\./.test(t), `${id}: ${t}`);
        for (const isle of Object.values(ISLES)) assert.ok(!t.includes(isle.name), `${id} names ${isle.name}`);
        assert.ok(!/\{(?!n\}|isle\})/.test(t), t);
      }
      for (const S of LETTERS[id][v].steps || [LETTERS[id][v]])
        for (const w of S.ways)
          if (w.end) {
            assert.ok(w.end.length < 170, `${id}: ${w.end.length} ${w.end}`);
            assert.ok(!ends.has(w.end) || ends.get(w.end) === `${id}${v}`, `said twice: ${w.end}`);
            ends.set(w.end, `${id}${v}`);
            used.add(w.keeps);
          }
    }
  assert.deepEqual(
    Object.keys(KEEPSAKES).filter((k) => !used.has(k)),
    [],
  );
});

// ---- when they come, and what happens to them on the way
test('the first comes about a minute after there’s something to write about, the next about four minutes after that', () => {
  const w = World.load(JSON.parse(finished));
  Object.assign(w.s.wishes, { open: {}, gap: 1e6 }); // and nobody's about to settle one here
  run(w, 90);
  assert.equal(w.s.post, undefined, 'nothing has been settled, so nobody writes');
  w.s.atlas.home.tales.done.pie = { good: -1, t: 5 };
  w.s.atlas.sand.tales.done.buried = { good: 1, t: 6 };
  const news = [];
  w.on('letter', (e) => news.push(e));
  run(w, FIRST - 8);
  assert.equal(news.length, 0);
  run(w, 14);
  assert.equal(news[0]?.st, 'new');
  const first = w.s.post.open.id;
  assert.ok(['shop', 'overdue'].includes(first));
  run(w, AFTER + 60);
  assert.equal(news.length, 1, 'one at a time, and no hurry');
  const other = first === 'shop' ? 'overdue' : 'shop';
  assert.deepEqual(pile(w.s), [other]);
  putBack(w);
  assert.ok(!w.s.post.open);
  assert.deepEqual(pile(w.s), [other, first], 'not now: it goes to the back of the pile');
  run(w, AFTER - 10);
  assert.ok(!w.s.post.open);
  run(w, 15);
  assert.equal(w.s.post.open.id, other);
});
test('islands that aren’t won yet don’t write, and nor do stories that haven’t ended', () => {
  const s = JSON.parse(finished);
  s.atlas.home.tales.done.pie = { good: 1, t: 5 };
  s.atlas.home.won = null;
  assert.deepEqual(pile(s), []);
  s.atlas.home.won = { t: 1 };
  assert.deepEqual(pile(s), ['shop']);
  delete s.god.skills.slumber;
  s.atlas.snow.tales.done.frozenbell = { good: 1, t: 5 };
  assert.deepEqual(pile(s), ['shop'], 'no use asking for a miracle you haven’t found');
});
test('how a story ended is read from every kind of save there has been', () => {
  const s = {
    isle: 'home',
    wishes: { done: { child: { res: 'failed' }, festival: { res: 'spoiled' }, strays: { res: 'won' } } },
  };
  s.atlas = { tide: { tales: { done: { ferry: { good: 0 }, whale: { good: -1 }, eelsong: 1 } } }, snow: {} };
  assert.deepEqual(
    [
      ['home', 'child'],
      ['home', 'festival'],
      ['home', 'strays'],
      ['home', 'pie'],
      ['tide', 'ferry'],
      ['tide', 'whale'],
      ['tide', 'eelsong'],
      ['snow', 'soup'],
      ['sand', 'thirst'],
    ].map((a) => ended(s, ...a)),
    ['wicked', 'wicked', 'kind', null, 'kind', 'wicked', 'kind', null, null],
  );
});
test('sailing off halfway through clears up, and coming back sets it out again where you’d got to', () => {
  let w = withLetter('moths', 'kind');
  w.s.creature.paint = { p: 'spots', c: 1 };
  const v = w.s.villages.find((o) => o.id === 'mothhollow');
  w.s.post.open.read = true;
  callCreature(w, v.x, v.z);
  run(
    w,
    5,
    () => w.s.post.open.d.step === 1,
    () => Object.assign(w.s.creature, { x: v.x, z: v.z, plan: null }),
  );
  assert.equal(w.s.post.open.d.step, 1);
  w = w.sail('home');
  assert.deepEqual(w.s.post.open.d, { step: 1 });
  assert.equal(letterGoal(w).away, 'gloam');
  run(w, 3);
  w = World.load(clone(w.save()));
  w = w.sail('gloam');
  w.step(0.05);
  assert.equal(w.s.post.open.d.step, 1);
  assert.ok(letterGoal(w).at);

  w = withLetter('sticks', 'wicked'); // somebody's mother is waiting
  const mum = () => w.s.things.filter((t) => t.look === 'sixlegs').length;
  assert.equal(mum(), 1);
  w = World.load(clone(w.save()));
  w.step(0.05);
  assert.equal(mum(), 1, 'saved and opened again, there’s still only one of her');
  w = w.sail('home').sail('ember');
  assert.equal(mum(), 0);
  w.step(0.05);
  assert.equal(mum(), 1);
  putBack(w);
  run(w, 0.2);
  assert.equal(mum(), 0, 'not now: she goes home');
  w = withLetter('ladder', 'wicked');
  const brack = () => w.s.folk.filter((f) => f.name === 'Uncle Brack').length;
  assert.equal(brack(), 1);
  putBack(w);
  run(w, 0.2);
  assert.equal(brack(), 0);
});
test('a letter for somewhere else says so, and doesn’t touch the island you’re on', () => {
  const s = JSON.parse(finished);
  s.atlas.home.tales.done.pie = { good: 1, t: 5 };
  const w = World.load(s),
    n = w.s.things.length;
  openLetter(w, 'shop');
  w.step(0.05);
  const g = letterGoal(w);
  assert.equal(g.away, 'home');
  assert.ok(!g.at && /Cocklebay/.test(g.text));
  assert.equal(w.s.things.filter((t) => t.look === 'hugepie').length, 0);
  assert.ok(Math.abs(w.s.things.length - n) < 3);
  const L = readLetter(w, 'shop');
  assert.equal(L.state, 'open');
  assert.ok(L.lines.length > 3 && !L.lines.some((l) => l.includes('{')));
  assert.equal(readLetter(w, 'overdue'), null);
});
test('the main number never moves, and letters have a line of their own', () => {
  const w = withLetter('wordless' in LETTERS ? 'wordless' : 'again', 'kind'),
    was = tally(w.s);
  assert.equal(extras(w.s).find((e) => e.id === 'letters').n, 0);
  w.s.post.done.again = { v: 'kind', s: 0, w: 0 };
  delete w.s.post.open;
  const now = tally(w.s);
  assert.deepEqual([now.n, now.of, now.pct], [was.n, was.of, was.pct]);
  assert.ok(!now.parts.some((p) => p.id === 'letters'));
  const e = extras(w.s).find((o) => o.id === 'letters');
  assert.deepEqual([e.n, e.of], [1, LETTER_IDS.length]);
  assert.equal(answered(w.s), 1);
});
test('an old finished save gets a letter within two minutes of being opened', () => {
  for (const f of ['v1-won', 'v1-won-unseen', 'v5-tide']) {
    const w = World.load(raw(f)),
      at = tally(w.s).pct;
    assert.ok(w && w.s.post === undefined, f);
    assert.ok(
      run(w, 120, () => w.s.post?.open),
      `${f}: nobody wrote`,
    );
    assert.ok(tally(w.s).pct >= at);
  }
});
test('a save with nonsense in its letters opens anyway', () => {
  const load = (post) => {
    const s = JSON.parse(finished);
    s.atlas.home.tales.done.pie = { good: 1, t: 5 };
    s.post = post;
    const w = World.load(clean(clone(s)));
    assert.ok(w, JSON.stringify(post));
    run(w, 2);
    letterGoal(w);
    clone(w.save());
    return w.s.post;
  };
  for (const p of [7, 'hello', [], null]) assert.deepEqual(load(p).done, {});
  const odd = load({ wait: 'x', done: [], open: 9, later: {} });
  assert.ok(odd.wait > 50 && odd.wait <= FIRST && !odd.open && !odd.later);
  assert.deepEqual(
    load({
      done: {
        shop: { v: 'kind', s: 0, w: 0 },
        nobody: { v: 'kind' },
        patrol: { v: 'cross' },
        moths: { v: 'kind', s: 0, w: 0 },
      },
    }).done,
    {
      shop: { v: 'kind', s: 0, w: 0 },
    },
  );
  assert.equal(load({ done: {}, open: { id: 'constructor', v: 'kind' } }).open, undefined);
  assert.deepEqual(load({ done: {}, open: { id: 'shop', v: 'kind', d: { step: 99, st: [1] }, prop: 3 } }).open, {
    id: 'shop',
    v: 'kind',
    d: { step: 0 },
  });
  assert.deepEqual(load({ done: {}, later: ['shop', 'shop', 3, 'nope'] }).later, ['shop']);
});
test('if the thing it left behind is ever lost, it’s back the next time the island wakes up', () => {
  const w = withLetter('shop', 'kind');
  answer(w, 'shop', 'kind', [0, 0]);
  w.s.things = w.s.things.filter((t) => t.post !== 'shop');
  const a = World.load(clone(w.save()));
  a.step(0.05);
  assert.equal(a.s.things.filter((t) => t.look === 'shopsign').length, 1);
  const b = a.sail('ember').sail('home');
  b.step(0.05);
  assert.equal(b.s.things.filter((t) => t.look === 'shopsign').length, 1);
});
test('coming back to a finished island, there are two true things to hear about it', () => {
  let w = withLetter('shop', 'wicked');
  answer(w, 'shop', 'wicked', [0, 1]);
  const kid = w.s.folk.find((f) => f.vid === 'reedmere');
  Object.assign(kid, { child: true, age: 100, name: 'Tansy' });
  for (const f of w.s.folk) if (f !== kid) f.child = false;
  w = w.sail('ember');
  w.s.t += 400;
  w = w.sail('home');
  assert.equal(w.news.length, 2);
  assert.match(w.news[0], /Tansy/);
  assert.match(w.news[1], /bigger lock/);
  assert.equal(w.s.folk.find((f) => f.name === 'Tansy').child, false, 'and it’s so');
  for (const isle of ISLANDS.filter((i) => i !== 'home')) {
    w = w.sail(isle);
    assert.equal(w.news.length, 2, isle);
    assert.ok(
      w.news.every((t) => t.length > 20 && !/undefined|\{/.test(t)),
      w.news.join(),
    );
  }
  w = w.sail('own');
  assert.deepEqual(w.news, []);
  const fresh = World.load(raw('v1-won'));
  assert.deepEqual(fresh.sail('ember').news, [], 'nothing to say about somewhere new');
  const n = homecoming(fresh, 0).length;
  assert.equal(n, 2);
});

test('everything a letter leaves behind, or is about, has been drawn and has a name', () => {
  const tool = () => 0,
    K = keepsakes({
      ...Object.fromEntries(['at', 'ball', 'box', 'cyl', 'ring', 'cone', 'lathe'].map((k) => [k, tool])),
      round: (n, fn) => [...Array(n)].map((_, i) => fn((i / n) * 6.283, i)),
    }),
    read = (f) => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8'),
    items = read('view/items.js'),
    names = read('ui.js').match(/const ITEM_NAMES = \{[^}]*\}/)[0],
    looks = new Set(Object.keys(KEEPSAKES));
  for (const id of LETTER_IDS)
    for (const v of PASTS) {
      const T = LETTERS[id][v];
      for (const o of [T.prop, ...(T.steps || [T]).flatMap((S) => S.ways)])
        for (const look of [o?.look, o?.what]) if (typeof look === 'string') looks.add(look);
    }
  for (const look of looks) {
    if (['whelk', 'food', 'folk', 'woollop', 'tree'].includes(look)) continue; // there already
    assert.ok(K[look] || items.includes(`\n  ${look}: (`), `nobody has drawn ${look}`);
    for (const part of K[look]?.() || []) {
      assert.ok(part.length >= 2 && part.length <= 3, look);
      for (const c of part.slice(1)) assert.match(c, /^#[0-9a-f]{6}$/, look);
    }
    assert.ok(
      KEEPSAKES[look] || names.includes(`${look}:`) || look === 'hugepie' || look === 'mumblefish',
      `${look} has no name`,
    );
  }
});

test('the progress list leads to the letter that’s waiting, and a thing in your hand knows where the letter wants it', () => {
  const w = withLetter('pemble', 'kind');
  assert.deepEqual(wayTo(w, 'letters'), { letter: 'pemble' });
  const st = w.s.post.open.d.st.find((o) => o.ids && o.to),
    e = w.get(st.ids[0]);
  w.hand.hold = e.id;
  const to = takeTo(w);
  assert.ok(Math.hypot(to.x - st.to.x, to.z - st.to.z) < 0.1);
  assert.ok(to.name);
});

test('whatever a letter wants carried can be picked up where it stands, from wherever you look', () => {
  const hidden = [];
  for (const id of LETTER_IDS)
    for (const past of PASTS) {
      const w = withLetter(id, past);
      for (const st of w.s.post.open.d.st)
        for (const e of (st.ids || []).map((i) => w.get(i)).filter((e) => e && !e.fixture))
          for (const turn of [0, 1.6, 3.1, 4.7]) {
            const up = e.kind ? 0.5 * (e.item ? e.size : 1) : 0.7,
              from = [Math.sin(turn) * 20, 18, Math.cos(turn) * 20],
              far = Math.hypot(...from),
              o = [e.x + from[0], e.y + up + from[1], e.z + from[2]];
            const { hit } = w.pick(...o, ...from.map((n) => -n / far));
            if (hit?.id !== e.id && !['tree', 'rock'].includes(hit?.e.kind))
              hidden.push(`${id} ${past}: ${e.look || e.name || e.kind} is behind ${hit?.type} ${hit?.e.look || ''}`);
          }
    }
  assert.deepEqual([...new Set(hidden)], []);
});

test('once you’re small, nothing tells you to go small', () => {
  let n = 0;
  for (const id of LETTER_IDS)
    for (const past of PASTS) {
      const T = LETTERS[id][past];
      for (const { text } of [T, ...(T.steps || [])].filter((o) => o.text)) {
        const t = downHere(text);
        n += t !== text;
        assert.doesNotMatch(t, /go small/i);
        assert.match(t, /^“?[A-Z{]/);
        assert.doesNotMatch(t, /[.!?:] [a-z]*  |\. [a-z]/);
      }
    }
  assert.ok(n > 8);
});
test('a very small lake is put down on ground that’s level all the way across, and stays where it was put', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const w = startAt('sand', 'puddlefin', seed),
      v = w.s.villages.find((v) => v.id === 'dunmarrow'),
      p = place(w, 'level', v);
    for (let a = 0; a < 6.28; a += 0.5)
      for (const r of [2, 4])
        assert.ok(
          Math.abs(w.h(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r) - w.h(p.x, p.z)) < 0.7,
          `seed ${seed}, ${a}`,
        );
    w.addThing('item', p.x, p.z, { look: 'smalllake', item: true, fixture: true, size: 3.2 });
    const again = World.load(JSON.stringify(w.save()));
    assert.deepEqual(
      place(
        again,
        'level',
        again.s.villages.find((v) => v.id === 'dunmarrow'),
      ),
      p,
    );
  }
});

test('no letter is answered by your creature wandering about before you’ve read it', () => {
  for (const [id, past] of [
    ['shop', 'wicked'],
    ['pemble', 'wicked'],
    ['colors', 'kind'],
    ['moths', 'kind'],
    ['patrol', 'wicked'],
    ['overdue', 'wicked'],
  ]) {
    const w = withLetter(id, past),
      c = w.s.creature,
      st = w.s.post.open.d.st;
    c.paint = 'dots';
    // standing right in the middle of it, doing every kind of thing, with nobody having asked
    for (let i = 0; i < 90; i++) {
      const p = st.find((o) => Number.isFinite(o.x)) || c;
      Object.assign(c, { x: p.x, z: p.z, plan: null });
      if (i % 9 === 0) for (const t of ['dance', 'scare', 'burn']) w.deed('creature', t, p.x, p.z);
      w.step(0.5);
      assert.ok(w.s.post.open && !w.s.post.open.d.step, `${id}, ${past}, after ${i / 2} s`);
    }
  }
});
test('once you’ve read it and called your creature over, where it stands counts', () => {
  const w = withLetter('shop', 'wicked'),
    c = w.s.creature,
    p = { ...w.s.post.open.d.st[0] };
  w.s.post.open.read = true;
  Object.assign(c, { x: p.x + 3, z: p.z, hunger: 0 });
  for (let i = 0; i < 50; i++) {
    Object.assign(c, { x: p.x + 3, z: p.z, plan: null });
    w.step(0.5);
  }
  assert.ok(w.s.post.open, 'it only happened to be there');
  callCreature(w, p.x + 3, p.z);
  for (let i = 0; i < 60 && w.s.post.open; i++) {
    Object.assign(c, { x: p.x + 3, z: p.z, hunger: 0 });
    w.step(0.5);
  }
  assert.equal(w.s.post.done.shop?.w, 0);
});
test('a letter in a damaged save starts again or goes back on the pile, and never stops the game', () => {
  for (const id of LETTER_IDS)
    for (const past of ['kind', 'wicked']) {
      const s = JSON.parse(JSON.stringify(withLetter(id, past).save()));
      s.post.open.read = true;
      s.post.open.d.st = s.post.open.d.st.map(() => ({}));
      const w = World.load(s);
      for (let i = 0; i < 30; i++) w.step(0.2);
      assert.ok(w.s.post, id);
    }
});
