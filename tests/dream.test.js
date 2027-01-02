// Dreams: every one of them can be got through, every wink can be reached, and nothing in there can trap you.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { World } from '../js/sim/world.js';
import { bulk } from '../js/sim/creature.js';
import { getOn, humTo, shrink, whatsNear } from '../js/sim/small.js';
import {
  AIR,
  DREAMS,
  DREAM_IDS,
  WINKS,
  dreamOf,
  makeDream,
  stepDream,
  wake,
  winksAll,
  winksIn,
} from '../js/sim/dream.js';

const open = () => World.load(JSON.parse(readFileSync(new URL('./saves/v4-snow.json', import.meta.url), 'utf8')));
// Somebody who plays fairly well: runs at the next thing, hops at the edge, holds on to float, and waits for what moves.
function player(D, s, goal, { dt = 1 / 30, limit = 40 } = {}) {
  const m = D.me,
    P = D.pieces;
  let heard = 0;
  const spot = () =>
    goal.piece !== undefined
      ? {
          x: P[goal.piece].x + P[goal.piece].dx,
          y: P[goal.piece].y,
          z: P[goal.piece].z + P[goal.piece].dz,
          r: P[goal.piece].r,
        }
      : goal;
  for (let t = 0; t < limit; t += dt) {
    const g = spot();
    if (goal.done?.()) return true;
    const d = Math.hypot(g.x - m.x, g.z - m.z),
      a = Math.atan2(g.x - m.x, g.z - m.z),
      on = !m.up && m.on !== null ? P[m.on] : null;
    if (goal.piece !== undefined && (on?.i === goal.piece || (m.on === goal.piece && P[goal.piece].kind === 'spring')))
      return true;
    let gx = Math.sin(a),
      gz = Math.cos(a),
      slow = d < 0.5;
    const draft = D.drafts.find(
      (w) => goal.piece !== undefined && g.y - m.y > 3 && Math.hypot(w.x - m.x, w.z - m.z) < 9,
    );
    if (draft) {
      const q = Math.hypot(draft.x - m.x, draft.z - m.z);
      gx = (draft.x - m.x) / (q || 1);
      gz = (draft.z - m.z) / (q || 1);
      slow = q < 0.5;
    }
    if (m.in || (on?.kind === 'palm' && g.y - m.y > 1.6)) {
      m.go = { x: 0, z: 0, run: false, hold: false };
      stepDream(D, s, dt, () => heard++);
      continue;
    } // being carried
    // Keep away from the arm, and off a slide that's too far away.
    if (on) {
      const ox = on.x + on.dx,
        oz = on.z + on.dz,
        edge = on.r - Math.hypot(m.x - ox, m.z - oz);
      const out = gx * (m.x - ox) + gz * (m.z - oz) > 0;
      const tg = goal.piece !== undefined ? P[goal.piece] : null;
      const far = tg?.kind === 'slide' ? Math.hypot(tg.dx, tg.dz) > 1.9 : false;
      if (on.kind === 'sweep') {
        const arm = D.t * on.w + on.ph,
          me = Math.atan2(m.x - ox, m.z - oz),
          off = Math.atan2(Math.sin(arm - me), Math.cos(arm - me)) * -Math.sign(on.w);
        if (off > 0 && off < 0.9 && Math.hypot(m.x - ox, m.z - oz) > 0.3) m.hop = true;
      }
      if (edge < 0.35 && out && !slow) {
        if (far && on.kind !== 'crumb') {
          gx = gz = 0;
        } else m.hop = true;
      }
      for (const q of D.worries) if (!q.gone && q.on === on.i && Math.hypot(q.x - m.x, q.z - m.z) < 1.7) m.hop = true;
    }
    m.go = { x: slow ? 0 : gx, z: slow ? 0 : gz, run: d > 1.2, hold: m.vy < 0 && m.y > g.y + 0.1 && d > (g.r || 0.4) };
    stepDream(D, s, dt, () => heard++);
    assert.ok([m.x, m.y, m.z, m.vy].every(Number.isFinite));
  }
  return false;
}
const route = (D) => D.pieces.filter((p) => p.main).map((p) => p.i);

test('there are forty winks', () => {
  assert.equal(DREAM_IDS.length * WINKS, 40);
  for (const k of DREAM_IDS) assert.ok(DREAMS[k].name && DREAMS[k].text);
});

test('every dream, kind or wicked, can be got through on foot', () => {
  const w = open(),
    s = w.s;
  let falls = 0,
    runs = 0,
    long = 0;
  for (const align of [0.9, 0, -0.95])
    for (const id of DREAM_IDS)
      for (let seed = 1; seed <= 12; seed++) {
        s.creature.align = align;
        const D = makeDream(s, id, seed * 7919 + 3);
        assert.equal(D.winks.length, WINKS, `${id} ${seed}`);
        for (const i of route(D).slice(1))
          assert.ok(
            player(D, s, { piece: i }),
            `${id} ${seed} at ${align}: stuck going to ${i} (${D.pieces[i].kind}) after ${D.falls} falls, from ${D.me.on}`,
          );
        falls += D.falls;
        runs++;
        long = Math.max(long, D.t);
      }
  assert.ok(falls / runs < 4, `${falls} falls in ${runs}`);
  assert.ok(long < 240, `${long}`);
});

test('every wink can be reached', () => {
  const w = open(),
    s = w.s,
    miss = [];
  for (const id of DREAM_IDS)
    for (let seed = 1; seed <= 20; seed++) {
      s.tiny.woke = seed > 8 ? { [id]: 50 } : {};
      /* later visits may get the second course */ s.creature.align = seed % 2 ? 0.7 : -0.8;
      const D = makeDream(s, id, seed * 104729);
      s.tiny.winks = {};
      for (const i of route(D)) {
        if (i) player(D, s, { piece: i });
        for (const k of D.winks.filter((q) => !q.got)) {
          const p = D.pieces.find((q) => Math.hypot(q.x - k.x, q.z - k.z) < 0.2);
          if (!p || (p.i !== i && p.from !== i)) continue;
          if (p.from === i) player(D, s, { piece: p.i }, { limit: 20 });
          player(
            D,
            s,
            {
              x: 0,
              z: 0,
              get y() {
                return k.y;
              },
              ...{},
              r: 0.5,
              done: () => k.got,
              ...(k.on !== undefined ? {} : { x: k.x, z: k.z }),
            },
            { limit: 12 },
          );
          if (D.me.on !== i) player(D, s, { piece: i }, { limit: 25 });
        }
      }
      if (D.got < WINKS) miss.push(`${id} ${seed}: ${D.winks.filter((k) => !k.got).map((k) => k.i)}`);
    }
  assert.deepEqual(miss, []);
});

test('falling puts you back somewhere safe, and it goes on working however long you take', () => {
  const w = open(),
    s = w.s,
    D = makeDream(s, 'lunch', 5),
    heard = [];
  for (let i = 0; i < 9000; i++) {
    const m = D.me;
    m.go = { x: Math.sin(i * 0.013), z: Math.cos(i * 0.017), run: i % 90 < 45, hold: i % 70 < 20 };
    if (i % 37 === 0) m.hop = true;
    stepDream(D, s, 1 / 30, (k) => heard.push(k));
    assert.ok(m.y > D.low - 3);
  }
  assert.ok(heard.includes('fall') && heard.includes('land'));
});

test('finding your creature wakes it, rested, and the next dream is a different one', () => {
  const w = open(),
    s = w.s;
  s.creature.energy = 0.1;
  const id = dreamOf(s),
    D = makeDream(s, id),
    a = s.creature.align;
  for (const i of route(D).slice(1)) player(D, s, { piece: i });
  player(D, s, { x: D.pet.x, y: D.pet.y, z: D.pet.z, r: 1, done: () => D.near });
  assert.ok(D.near, 'close enough to stroke it');
  assert.ok(wake(D, w));
  assert.ok(!wake(D, w), 'only once');
  assert.equal(s.creature.energy, 1);
  assert.equal(s.creature.align, a);
  assert.ok(s.tiny.woke[id] > 0);
  assert.notEqual(dreamOf(s), id);
  s.tiny.winks = {};
  for (const k of DREAM_IDS) if (k !== 'bath') s.tiny.winks[k] = 255;
  s.tiny.dreamt = 'sky';
  assert.equal(dreamOf(s), 'bath');
  assert.equal(winksAll(s), 32);
  assert.equal(winksIn(s, 'bath'), 0);
  void AIR;
});

test('a hop pressed a moment too early or a moment too late still counts, but never in mid-air', async () => {
  const w = open(),
    s = w.s,
    still = { x: 0, z: 0, run: false, hold: false },
    set = () => {
      const D = makeDream(s, 'lunch', 5),
        m = D.me;
      Object.assign(m, { x: 0, z: 0, y: D.pieces[0].y, up: false, vy: 0, go: { ...still } });
      return [D, m];
    };
  {
    const [D, m] = set();
    Object.assign(m, { up: true, y: D.pieces[0].y + 0.5, vy: -5 });
    m.hop = true;
    for (let i = 0; i < 12; i++) stepDream(D, s, 1 / 60);
    assert.ok(m.up && m.vy > 4, 'early');
  }
  {
    const [D, m] = set();
    m.x = D.pieces[0].r + 0.05;
    m.go = { x: 1, z: 0, run: true };
    let n = 0;
    while (!m.up && n++ < 60) stepDream(D, s, 1 / 60);
    assert.ok(m.up);
    stepDream(D, s, 1 / 60);
    m.hop = true;
    stepDream(D, s, 1 / 60);
    assert.ok(m.vy > 7, `late ${m.vy}`);
    for (let i = 0; i < 5; i++) stepDream(D, s, 1 / 60);
    const v = m.vy;
    m.hop = true;
    stepDream(D, s, 1 / 60);
    assert.ok(m.vy < v, 'twice');
  }
  {
    const [D, m] = set();
    m.hop = true;
    stepDream(D, s, 1 / 60);
    for (let i = 0; i < 3; i++) stepDream(D, s, 1 / 60);
    const v = m.vy;
    m.hop = true;
    stepDream(D, s, 1 / 60);
    assert.ok(m.vy < v, 'no second hop');
  }
});

test('the wind carries you up even if all you do is hold forward', () => {
  const w = open(),
    s = w.s;
  for (const align of [0.8, -0.8])
    for (const id of ['sky'])
      for (let seed = 1; seed <= 10; seed++)
        for (const run of [false, true])
          for (const hold of [false, true]) {
            s.creature.align = align;
            const D = makeDream(s, id, seed * 7919),
              m = D.me,
              W = D.drafts[0],
              M = D.pieces.filter((p) => p.main),
              to = M.find((p) => Math.abs(p.y - W.ledge) < 1e-6),
              from = M[M.indexOf(to) - 1];
            D.worries = [];
            Object.assign(m, { x: from.x, z: from.z, y: from.y, up: false, vy: 0, on: from.i, safe: from.i });
            let ok = false;
            for (let t = 0; t < 14 && !ok; t += 1 / 60) {
              const dx = to.x - m.x,
                dz = to.z - m.z,
                d = Math.hypot(dx, dz);
              m.go = { x: dx / d, z: dz / d, run, hold };
              if (!m.up && m.on === from.i && from.r - Math.hypot(m.x - from.x, m.z - from.z) < 0.5) m.hop = true;
              stepDream(D, s, 1 / 60);
              ok = !m.up && m.on === to.i;
            }
            assert.ok(ok, `${id} ${seed} ${align} ${run ? 'running' : 'walking'} ${hold}`);
          }
});

test('whatever it was carrying is put down when it’s hummed to sleep, and when it wakes', () => {
  const w = open(),
    s = w.s,
    c = s.creature,
    grab = () => {
      const t = s.things.find((e) => e.kind === 'tree' && e.mode === 'rest' && !e.gone);
      t.mode = 'held';
      c.hold = t.id;
      return t;
    };
  c.hunger = 0.1;
  c.anger = 0;
  c.anim = 'idle';
  shrink(w, { x: c.x + 3, z: c.z });
  Object.assign(w.small, { x: c.x + 1.2 * bulk(c), z: c.z });
  const a = grab();
  assert.equal(humTo(w), '');
  assert.ok(!c.hold);
  assert.notEqual(a.mode, 'held');
  const D = makeDream(s),
    b = grab();
  D.near = true;
  assert.ok(wake(D, w));
  assert.ok(!c.hold);
  assert.notEqual(b.mode, 'held');
});
test('a villager standing closer than its feet doesn’t stop you humming, riding or climbing in', () => {
  const w = open(),
    s = w.s,
    c = s.creature,
    f = s.folk[0];
  c.hunger = 0.1;
  c.anger = 0;
  c.anim = 'idle';
  c.size = 6.9;
  c.big = 1;
  shrink(w, { x: c.x + 9, z: c.z });
  const m = w.small;
  Object.assign(m, { x: c.x + 8, z: c.z, y: w.h(c.x + 8, c.z) });
  Object.assign(f, { mode: 'walk', trial: false, x: m.x + 0.5, z: m.z, y: m.y });
  assert.equal(whatsNear(w, m).k, 'talk');
  assert.equal(humTo(w), '');
  c.anim = 'sleep';
  assert.equal(whatsNear(w, m).k, 'dream');
  c.anim = 'idle';
  assert.ok(getOn(w));
});

test('missing a jump is over quickly from anywhere, even with Space held down', () => {
  const w = open(),
    slow = [];
  for (const id of DREAM_IDS)
    for (const hat of [false, true]) {
      w.s.tiny.hand = hat ? { cuff: 'feathers' } : {};
      const n = route(makeDream(w.s, id, 77)).length;
      for (let i = 0; i < n; i++) {
        const D = makeDream(w.s, id, 77),
          m = D.me,
          P = D.pieces[route(D)[i]];
        D.worries = [];
        m.safe = Math.max(0, ...D.pieces.filter((p) => p.main && p.kind === 'rest' && p.i < P.i).map((p) => p.i));
        Object.assign(m, { x: P.x, z: P.z, y: P.y + 0.05, up: true, vy: 0 });
        for (let k = 0; k < 20; k++) stepDream(D, w.s, 1 / 60);
        Object.assign(m, { x: P.x + 90, z: P.z + 90, up: true, in: null });
        m.go = { x: 0, z: 0, run: false, hold: true };
        let t = 0;
        while (!D.falls && t < 20) {
          stepDream(D, w.s, 1 / 60);
          t += 1 / 60;
        }
        if (t > 3.6) slow.push(`${id} ${i} ${P.kind} ${t.toFixed(1)}`);
      }
    }
  assert.deepEqual(slow, []);
});
test('the first time through a dream sets a time, and after that only a faster one beats it', () => {
  const w = open(),
    T = w.s.tiny;
  const go = (t) => {
    const D = makeDream(w.s, 'bath', 5);
    D.t = t;
    w.s.creature.anim = 'sleep';
    wake(D, w);
    return D.best;
  };
  delete T.woke.bath;
  assert.equal(go(50), null);
  assert.equal(go(70), false);
  assert.equal(T.woke.bath, 50);
  assert.equal(go(40), true);
  assert.equal(T.woke.bath, 40);
});

test('each dream has something you only meet there', () => {
  const w = open(),
    has = {};
  for (const id of DREAM_IDS)
    for (let seed = 1; seed <= 6; seed++) {
      const D = makeDream(w.s, id, seed * 31),
        k = new Set(D.pieces.map((p) => p.kind));
      if (D.drafts.length) k.add('draft');
      if (D.bubbles.length) k.add('bubble');
      has[id] ||= new Set();
      for (const q of k) has[id].add(q);
    }
  for (const [id, own] of Object.entries({
    lunch: 'spring',
    sky: 'draft',
    hands: 'palm',
    bath: 'bubble',
    indoors: 'sweep',
  }))
    for (const k of DREAM_IDS) assert.equal(has[k].has(own), k === id, `${own} in ${k}`);
});
test('a hand lifts you without dropping you, and comes back down when you have gone', () => {
  const w = open(),
    D = makeDream(w.s, 'hands', 9),
    m = D.me,
    P = D.pieces.find((p) => p.kind === 'palm');
  Object.assign(m, { x: P.x, z: P.z, y: P.y + 0.1, up: true, vy: 0 });
  m.go = { x: 1, z: 0.3, run: true, hold: false };
  for (let t = 0; t < 2.2; t += 1 / 60) {
    if (t > 0.5) m.hop = true;
    stepDream(D, w.s, 1 / 60);
    assert.ok(D.falls === 0 && m.y > P.y - 0.5);
  }
  assert.ok(P.dy > 4, `${P.dy}`);
  m.go = { x: 0, z: 0, run: false, hold: false };
  Object.assign(m, { x: D.pieces[0].x, z: D.pieces[0].z, y: 1, up: true, vy: 0 });
  for (let t = 0; t < 6; t += 1 / 60) stepDream(D, w.s, 1 / 60);
  assert.ok(P.dy < 0.2, `${P.dy}`);
});
test('a bubble carries you over, lets you out early if you hop, and there is always another', () => {
  const w = open(),
    D = makeDream(w.s, 'bath', 9),
    m = D.me,
    b = D.bubbles[0],
    get = () => {
      for (let t = 0; t < 4 && b.st !== 'wait'; t += 1 / 60) stepDream(D, w.s, 1 / 60);
      Object.assign(m, { x: b.x, z: b.z, y: b.y - 0.4, up: true, vy: 0, in: null });
      stepDream(D, w.s, 1 / 60);
      assert.equal(m.in, b);
    };
  get();
  let t = 0;
  for (; t < 9 && (m.in || m.up); t += 1 / 60) stepDream(D, w.s, 1 / 60);
  assert.equal(D.pieces[m.on].i, D.pieces.find((p) => p.main && p.i > b.from).i);
  assert.equal(D.falls, 0);
  get();
  for (let i = 0; i < 90; i++) stepDream(D, w.s, 1 / 60);
  m.hop = true;
  stepDream(D, w.s, 1 / 60);
  assert.equal(m.in, null);
  assert.ok(m.vy > 3);
  for (let i = 0; i < 400; i++) stepDream(D, w.s, 1 / 60);
  assert.equal(D.falls, 1);
  get();
});
test('nobody can stand where the clock arm would pass through them', () => {
  const w = open(),
    D = makeDream(w.s, 'indoors', 4),
    m = D.me,
    P = D.pieces.find((p) => p.kind === 'sweep');
  Object.assign(m, { x: P.x, z: P.z, y: P.y + 0.05, up: true, vy: 0 });
  let hit = 0;
  for (let i = 0; i < 600; i++) {
    stepDream(D, w.s, 1 / 60, (k) => {
      if (k === 'bump') hit++;
    });
    if (!m.up && m.on === P.i) assert.ok(Math.hypot(m.x - P.x, m.z - P.z) > 0.7);
  }
  assert.ok(hit > 0);
});

test('a popped bubble never drags you back to where it started', () => {
  const w = open();
  for (let seed = 1; seed <= 12; seed++) {
    const D = makeDream(w.s, 'bath', seed * 17),
      m = D.me,
      b = D.bubbles[0];
    D.worries = [];
    Object.assign(m, { x: b.x, z: b.z, y: b.y - 0.4, up: true, vy: 0 });
    for (let i = 0; i < 110; i++) stepDream(D, w.s, 1 / 60);
    assert.equal(m.in, b);
    m.hop = true;
    m.go = { x: 0, z: 0, run: false, hold: true };
    let x = m.x,
      z = m.z;
    for (let i = 0; i < 400 && !D.falls; i++) {
      stepDream(D, w.s, 1 / 60);
      assert.ok(Math.hypot(m.x - x, m.z - z) < 1.5 || D.falls, `jumped ${Math.hypot(m.x - x, m.z - z).toFixed(1)}`);
      x = m.x;
      z = m.z;
    }
  }
});
test('dreams you have never finished come first', () => {
  const w = open(),
    T = w.s.tiny,
    seen = new Set();
  T.woke = {};
  T.winks = {};
  for (let i = 0; i < 5; i++) {
    const id = dreamOf(w.s);
    assert.ok(!seen.has(id), `${id} again`);
    seen.add(id);
    T.woke[id] = 50;
    T.dreamt = id;
    T.slept = (T.slept || 0) + 1;
    w.s.t += 700;
  }
  assert.equal(seen.size, 5);
});
test('the second course of every dream can be got through too, winks and all', () => {
  const w = open(),
    s = w.s,
    miss = [];
  for (const id of DREAM_IDS) s.tiny.woke[id] = 50;
  for (const align of [0.8, -0.8])
    for (const id of DREAM_IDS)
      for (let seed = 1; seed <= 8; seed++) {
        s.creature.align = align;
        const D = makeDream(s, id, seed * 7919 + 3);
        assert.equal(D.winks.length, WINKS);
        for (const i of route(D).slice(1))
          if (!player(D, s, { piece: i })) {
            miss.push(`${id} ${seed} at ${i} ${D.pieces[i].kind}`);
            break;
          }
      }
  assert.deepEqual(miss, []);
});
test('once you have been put back after a fall, holding forward does not run you straight off again', () => {
  const w = open();
  for (const id of DREAM_IDS) {
    const D = makeDream(w.s, id, 21),
      m = D.me;
    Object.assign(m, { x: 90, z: 90, y: 1, up: true, vy: 0 });
    m.go = { x: 1, z: 0, run: true, hold: true };
    for (let i = 0; i < 600 && !(D.falls && !m.up); i++) stepDream(D, w.s, 1 / 60);
    assert.equal(D.falls, 1, id);
    assert.ok(!m.up && m.on !== null, id);
  }
});

test('a bubble sets you down on the other side even if you never stop pushing forward', () => {
  const w = open();
  for (const again of [false, true])
    for (const hold of [false, true])
      for (let seed = 1; seed <= 15; seed++) {
        w.s.tiny.woke = again ? { bath: 50 } : {};
        for (let k = 0; k < 3; k++) {
          const D = makeDream(w.s, 'bath', seed * 7919),
            m = D.me,
            b = D.bubbles[k],
            to = D.pieces.find((p) => p.main && p.i > b.from);
          D.worries = [];
          m.safe = b.from;
          Object.assign(m, { x: b.x, z: b.z, y: b.y - 0.4, up: true, vy: 0 });
          m.go = { x: Math.sin(b.way), z: Math.cos(b.way), run: true, hold };
          let ok = false;
          for (let i = 0; i < 700 && !ok && !D.falls; i++) {
            stepDream(D, w.s, 1 / 60);
            ok = !m.in && !m.up && m.on === to.i;
          }
          assert.ok(ok, `${seed} bubble ${k}`);
        }
      }
});
