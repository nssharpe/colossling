// The islands beyond the first: getting there, coming back, and everything on them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { World } from '../js/sim/world.js';
import { ISLES } from '../js/sim/isles.js';
import { MIRACLES, CASTS, DEEDS, SOLO } from '../js/sim/miracles.js';
import { ACTIONS, castMood } from '../js/sim/brain.js';
import { SHAPES } from '../js/shapes.js';
import { TITANS, wakeTitan, sootheTitan, hitTitan } from '../js/sim/titans.js';
import { PERILS, WARN } from '../js/sim/perils.js';
import { TRIALS, startTrial, endTrial } from '../js/sim/trials.js';
import { TALES, startTale, taleAt, taleText } from '../js/sim/tales.js';
import { WISHES } from '../js/sim/wishes.js';
import { canSail, progress, finished } from '../js/sim/voyage.js';
import { LORE, FINERY, shellPrize, findShell, KNACKS } from '../js/sim/growth.js';
import { TOWN, whyNot, build } from '../js/sim/town.js';
import { callCreature } from '../js/sim/creature.js';
import { startAt } from '../tools/pace.mjs';

const run = (w, secs, until) => {
  for (let i = 0; i < secs * 20; i++) {
    w.step(1 / 20);
    if (until && until()) return true;
  }
  return false;
};
const wonSave = () => readFileSync(new URL('./saves/v1-won.json', import.meta.url), 'utf8');

test('every miracle is in every table', () => {
  const shapes = new Set();
  for (const [m, M] of Object.entries(MIRACLES)) {
    assert.ok(CASTS[m], `${m} does nothing`);
    assert.ok(SHAPES[M.shape], `${m} has no shape`);
    assert.ok(!shapes.has(M.shape), `${M.shape} twice`);
    shapes.add(M.shape);
    const act = Object.entries(ACTIONS).find(([, a]) => a.skill === m);
    assert.equal(!!act, !SOLO.has(m), `${m} and the creature`);
    if (act) assert.ok(castMood(act[0]));
  }
  assert.equal(
    Object.keys(MIRACLES).slice(0, 6).join(),
    'bounty,rain,mend,grove,fireball,lightning',
    'the first six number keys must not move',
  );
  for (const d of Object.values(DEEDS)) if (d.sees) assert.ok(ACTIONS[d.sees], d.sees);
  const taught = Object.values(ISLES).flatMap((i) => i.glyphs.map((g) => g.m));
  assert.deepEqual([...taught, 'bounty', 'rain'].sort(), Object.keys(MIRACLES).sort());
});
test('every island is complete, and nothing on it is under the sea', () => {
  const tales = new Set();
  for (const id of Object.keys(ISLES)) {
    const w = startAt(id),
      I = w.isle;
    assert.equal(w.s.isle, id);
    for (const v of w.s.villages) {
      assert.ok(w.h(v.x, v.z) > 1, `${v.name}`);
      assert.ok(w.s.folk.filter((f) => f.vid === v.id).length >= 9);
    }
    assert.ok(w.h(I.spire.x, I.spire.z) > 1);
    assert.equal(w.s.shells.length, 5);
    assert.equal(LORE[id].length, 5);
    assert.ok(FINERY[shellPrize(id)]);
    for (const g of w.s.glyphs) assert.ok(w.h(g.x, g.z) > 0.8, `${g.m} stone at ${w.h(g.x, g.z)}`);
    for (const t of w.s.spots.trials) {
      assert.ok(w.h(t.x, t.z) > 0.6, `${t.id} at ${w.h(t.x, t.z)}`);
      assert.ok(TRIALS[t.id]);
    }
    if (I.titan) {
      assert.ok(TITANS[I.titan] && w.s.titan.id === I.titan);
      assert.ok(w.h(w.s.titan.x, w.s.titan.z) > 0.5, id);
      assert.ok(PERILS[I.hazard]);
      for (const v of w.s.villages)
        assert.ok(Math.hypot(v.x - w.s.titan.x, v.z - w.s.titan.z) > 26, `${v.name} is under a giant`);
    }
    for (const t of I.tales) {
      assert.ok(TALES[t] || WISHES[t], t);
      assert.ok(!tales.has(t), t);
      tales.add(t);
      assert.ok(
        I.villages.some((v) => v.id === (TALES[t] || WISHES[t]).vid),
        `${t} belongs to another island`,
      );
    }
  }
  assert.equal(tales.size, Object.keys(TALES).length + Object.keys(WISHES).length);
});
test('an old, finished game can sail on, and comes home to the same island', () => {
  let w = World.load(wonSave());
  const folk = w.s.folk.length,
    trees = w.s.things.filter((t) => t.kind === 'tree').length,
    size = w.s.creature.size,
    mind = JSON.stringify(w.s.creature.mind),
    open = Object.keys(w.s.wishes.open).join();
  assert.equal(finished(w.s), 1);
  assert.ok(canSail(w.s, 'ember') && canSail(w.s, 'snow') && !canSail(w.s, 'tide') && !canSail(w.s, 'home'));
  w = w.sail('ember');
  assert.ok(w.arrived);
  run(w, 90);
  assert.equal(w.s.villages.length, 2);
  assert.ok(progress(w.s, 'home').done);
  w = World.load(JSON.stringify(w.save()));
  w = w.sail('snow');
  run(w, 20);
  w = w.sail('ember');
  assert.ok(!w.arrived);
  run(w, 5);
  assert.ok(w.s.titan);
  w = World.load(JSON.stringify(w.save())).sail('home');
  run(w, 5);
  assert.equal(w.s.folk.length, folk);
  assert.ok(
    Math.abs(w.s.things.filter((t) => t.kind === 'tree').length - trees) <= 12,
    'people may have cut back a few trees',
  );
  assert.equal(Object.keys(w.s.wishes.open).join(), open);
  assert.ok(w.s.creature.size >= size);
  assert.equal(
    JSON.stringify(Object.keys(JSON.parse(mind).act)),
    JSON.stringify(Object.keys(w.s.creature.mind.act).slice(0, Object.keys(JSON.parse(mind).act).length)),
  );
  for (const v of w.s.villages) assert.ok(v.faithful && Number.isFinite(v.love));
});
test('a whole save stays small enough for three of them to share the browser', () => {
  let w = World.load(wonSave());
  for (const id of ['ember', 'snow', 'tide', 'sand', 'gloam', 'crown']) {
    w = w.sail(id);
    run(w, 3);
    w.s.won = { t: 1 };
  }
  const kb = JSON.stringify(w.save()).length / 1024;
  assert.ok(kb < 520, `${kb.toFixed(0)} KB`);
});
test('every story can be opened, points somewhere sensible, and can be finished', () => {
  for (const [isle, I] of Object.entries(ISLES))
    for (const id of I.tales) {
      if (!TALES[id]) continue;
      const w = startAt(isle);
      for (const m of Object.keys(MIRACLES)) w.s.god.skills[m] = true;
      w.s.wishes.gap = 1e9;
      const got = [];
      w.on('wishDone', (e) => got.push(e));
      w.s.wishes.open[id] = startTale(w, id);
      for (let step = 0; step < 3 && !got.length; step++) {
        const T = TALES[id],
          d = w.s.wishes.open[id],
          S = (T.steps || [T])[d.step],
          text = taleText(w, id, d);
        assert.ok(text && !/undefined|NaN|\{n\}/.test(text), text);
        const at = taleAt(w, id, d);
        if (at) assert.ok(Number.isFinite(at.x + at.z), id);
        const k = S.ways.findIndex((o) => o.good !== -1),
          way = S.ways[k],
          st = d.st[k],
          v = w.s.villages.find((o) => o.id === T.vid),
          c = w.s.creature;
        run(w, 0.2);
        if (way.do === 'carry')
          for (const eid of st.ids) {
            const e = w.get(eid);
            assert.ok(e, id);
            assert.ok(e.kind === 'folk' || w.h(e.x, e.z) > -0.5, `${id} starts under water`);
            Object.assign(e, { x: st.to.x, z: st.to.z });
          }
        else if (way.do === 'find')
          for (const eid of [...st.ids]) {
            const e = w.get(eid);
            assert.ok(w.h(e.x, e.z) > 0.2, id);
            w.foundItem(e);
          }
        else if (way.do === 'cast')
          for (let i = 0; i < (way.n || 1); i++) {
            const m = way.m[0],
              p = { x: st.x, z: st.z };
            if (m === 'fireball') {
              w.moveHand(p.x, 8, p.z, 0);
            }
            if (m === 'echo') w.s.god.last = 'rain';
            w.cast('god', m, p.x, p.z);
            run(w, 1.5);
          }
        else if (way.do === 'deed') w.deed('creature', way.act[0], st.x, st.z);
        else if (way.do === 'go') {
          if (way.night) w.s.sun = (0.95 - w.dayTime) * 360;
          for (let i = 0; i < 20 * 20 && w.s.wishes.open[id]?.step === d.step && !got.length; i++) {
            c.x = st.x;
            c.z = st.z;
            c.plan = null;
            w.step(1 / 20);
            if (w.s.wishes.open[id] && w.s.wishes.open[id].st[k] !== st) break;
          }
        } else if (way.do === 'give') w.tally(v.id, way.k, way.n);
        else if (way.do === 'did') c.did = { ...c.did, [way.id[0]]: ((c.did || {})[way.id[0]] || 0) + 3 };
        else if (way.do === 'heavy') w.remove(w.get(st.id));
        else if (way.do === 'haul') for (let i = 0; i < way.n; i++) w.addThing(way.kind, st.x, st.z);
        else if (way.do === 'weather') {
          w.s.peril = { t: 50, n: 1, passed: 1, stopped: 1 };
        } else if (way.do === 'shells')
          w.s.shells.slice(0, way.n).forEach((g) => {
            g.found = true;
          });
        else if (way.do === 'tally') w.s.stats[way.k] = (w.s.stats[way.k] || 0) + way.n;
        else if (way.do === 'titan') w.s.titan.done = way.how;
        run(w, 0.3);
      }
      assert.equal(got.length, 1, `${id} never ended`);
      assert.ok(got[0].good !== -1 && got[0].text && !/undefined|\{n\}/.test(got[0].text), id);
      const ways = (TALES[id].steps || [TALES[id]]).flatMap((q) => q.ways),
        meant = (t) => t.fixture && ways.some((o) => o.keep || o.leaves === t.look);
      assert.ok(!w.s.things.some((t) => t.item && !t.gone && !meant(t)), `${id} left something lying about`);
    }
});
test('a giant can be befriended or beaten, and either finishes the island', () => {
  for (const how of ['happy', 'beaten']) {
    const w = startAt('ember');
    for (const v of w.s.villages) {
      v.love = 80;
      v.faithful = true;
    }
    run(w, 1);
    assert.ok(!w.s.won);
    wakeTitan(w);
    run(w, 4);
    for (let i = 0; i < 60 && !w.s.titan.done; i++) {
      if (how === 'happy') sootheTitan(w, ['rain', 'frost', 'grove'][i % 3], 15);
      else hitTitan(w, 'lightning', 12);
      run(w, 2);
    }
    assert.equal(w.s.titan.done, how);
    run(w, 2);
    assert.ok(w.s.won);
    assert.equal(w.s.creature.aspect, 'ember');
    assert.ok(w.s.creature.choices.length >= 1);
  }
});
test('calling the creature at a giant sends it to help, following your lead', () => {
  const w = startAt('snow');
  wakeTitan(w);
  run(w, 4);
  const T = w.s.titan,
    c = w.s.creature;
  c.x = T.x + 12;
  c.z = T.z;
  c.energy = 1;
  T.lead = { good: -1, t: w.s.t };
  c.align = -0.5;
  callCreature(w, T.x, T.z);
  assert.ok(
    run(w, 25, () => T.hurt > 4),
    'it never landed a punch',
  );
  T.lead = { good: 1, t: w.s.t };
  c.align = 0.8;
  c.plan = null;
  const calm = T.calm;
  callCreature(w, T.x, T.z);
  assert.ok(
    run(w, 25, () => T.calm > calm + 4),
    'it never soothed it',
  );
});
test('a Ward keeps a giant’s fist, fire and cinders off a village', () => {
  const w = startAt('ember'),
    v = w.s.villages[0];
  w.cast('god', 'ward', v.x, v.z);
  const hp = () =>
      w.s.buildings
        .filter((b) => b.vid === v.id && Math.hypot(b.x - v.x, b.z - v.z) < 11)
        .reduce((n, b) => n + b.hp, 0),
    was = hp();
  assert.ok(was > 1);
  w.blast(v.x + 4, v.z, 6, 0.8, 'god');
  w.cast('god', 'quake', v.x, v.z);
  for (let i = 0; i < 6; i++) w.cinderLands(w.addThing('cinder', v.x + i, v.z), 3);
  assert.equal(hp(), was);
});
test('every danger comes, can be stopped, and never empties an island', () => {
  for (const id of ['ember', 'snow', 'tide', 'sand', 'gloam', 'crown']) {
    const w = startAt(id),
      P = PERILS[w.isle.hazard],
      seen = [];
    w.on('peril', (e) => seen.push(e.st));
    w.s.titan.done = 'happy';
    const pop = w.s.folk.length;
    w.s.peril = { t: 0.1, n: 0, stopped: 0, passed: 0 };
    run(w, WARN + P.secs + 8);
    assert.deepEqual(seen.slice(0, 2), ['warn', 'on'], id);
    assert.equal(seen.length, 3, id);
    assert.ok(seen[2] === 'over' || (seen[2] === 'stopped' && w.isle.hazard === 'silence'), `${id} ${seen[2]}`); // a dancing creature breaks a silence all by itself
    assert.ok(w.s.folk.length >= pop - 3, `${id} went from ${pop} to ${w.s.folk.length}`);
    w.s.peril.t = 0.1;
    run(w, WARN + 2);
    assert.equal(seen.at(-1), 'on');
    const v = w.s.villages[0],
      at = w.isle.crater || (w.isle.hazard === 'tide' ? w.shore(v.x, v.z) : v);
    w.cast('god', P.stops[0], at.x, at.z);
    assert.equal(seen.at(-1), 'stopped', id);
  }
});
test('every challenge starts, runs and cleans up after itself', () => {
  for (const id of Object.keys(ISLES))
    for (const t of ISLES[id].trials) {
      const w = startAt(id),
        ends = [];
      w.on('trial', (e) => ends.push(e));
      const n = w.s.things.length,
        folk = w.s.folk.length;
      assert.ok(startTrial(w, t), t);
      run(w, TRIALS[t].secs + 6);
      assert.equal(ends.at(-1).st, 'end', t);
      assert.equal(w.s.trial, null);
      assert.equal(w.s.things.filter((e) => e.trial).length + w.s.folk.filter((f) => f.trial).length, 0, t);
      void n;
      void folk;
      assert.ok(!endTrial(w, true));
      for (let i = 1; i < 3; i++)
        assert.ok(
          TRIALS[t].timed
            ? TRIALS[t].medals[i] < TRIALS[t].medals[i - 1]
            : TRIALS[t].medals[i] > TRIALS[t].medals[i - 1],
        );
      if (TRIALS[t].prize) assert.ok(FINERY[TRIALS[t].prize]);
    }
});
test('shells, finery, knacks and buildings', () => {
  const w = startAt('sand'),
    c = w.s.creature;
  for (const g of w.s.shells) {
    c.x = g.x;
    c.z = g.z;
    assert.ok(findShell(w, g));
  }
  assert.ok(w.s.bag.includes('sunhat'));
  assert.equal(c.wear.head, 'sunhat');
  const from = new Set([
    ...Object.keys(ISLES).map(shellPrize),
    ...Object.values(TRIALS)
      .map((t) => t.prize)
      .filter(Boolean),
  ]);
  assert.deepEqual(
    [...from].sort(),
    Object.keys(FINERY)
      .filter((k) => !FINERY[k].deep)
      .sort(),
  );
  assert.ok(Object.keys(KNACKS).length >= 14);
  const v = w.s.villages[0];
  assert.match(whyNot(w, v, 'well'), /believe/);
  v.faithful = true;
  v.love = 90;
  v.wood = 500;
  v.pop = 30;
  for (const kind of Object.keys(TOWN)) {
    v.pop = 30;
    assert.equal(whyNot(w, v, kind), null, kind);
    assert.ok(build(w, v.id, kind));
    assert.ok(
      run(w, 200, () => {
        v.food = 200;
        w.s.sun = (0.5 - ((w.s.t / 360 + 0.32) % 1)) * 360;
        return w.town(v, kind);
      }),
      `${kind} was never built`,
    );
  }
});

test('everything a challenge uses can be reached, wherever the creature is standing', () => {
  for (const isle of Object.keys(ISLES))
    for (const id of ISLES[isle].trials) {
      const w = startAt(isle, 'puddlefin');
      assert.ok(startTrial(w, id), `${id} did not start`);
      const T = w.s.trial;
      if (T.gates) continue;
      const c = w.s.creature;
      c.x = T.x + 90;
      c.z = T.z;
      for (const p of [
        T.heap,
        ...(T.heaps || []),
        ...(T.ids || []).map((i) => w.get(i)),
        ...(T.tables || []),
        ...(T.fires || []),
        ...(T.holes || []),
        ...(T.shells || []),
      ].filter(Boolean))
        assert.ok(w.canTouch(p.x, p.z), `${id} has something out of reach`);
    }
});
