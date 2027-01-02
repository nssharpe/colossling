// How much of the game is done: nothing at the start, all of it at the end, and never less than it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { World } from '../js/sim/world.js';
import { tally, share, PART_IDS, stepEver } from '../js/sim/tally.js';
import { ISLES } from '../js/sim/isles.js';
import { MIRACLES } from '../js/sim/miracles.js';
import { TRIALS } from '../js/sim/trials.js';
import { TITANS } from '../js/sim/titans.js';
import { RIVALS } from '../js/sim/rivals.js';
import { TOWN, whyNot, build } from '../js/sim/town.js';
import { FINERY, shellPrize } from '../js/sim/growth.js';
import { KNOTS } from '../js/sim/knots.js';
import { WILD_IDS } from '../js/sim/unmade.js';

const clone = (o) => JSON.parse(JSON.stringify(o)),
  IDS = Object.keys(ISLES),
  get = (t, id) => t.parts.find((p) => p.id === id),
  state = (o) => o.slot?.state || o.state || o;
const saves = () =>
  readdirSync(new URL('./saves/', import.meta.url)).map((f) => [
    f,
    state(JSON.parse(readFileSync(new URL(`./saves/${f}`, import.meta.url), 'utf8'))),
  ]);
// Everything there is to do, done, on top of a real game.
function finish(s) {
  let w = World.load(clone(s));
  for (const id of IDS) {
    if (w.s.isle !== id) w = w.sail(id);
    const q = w.s;
    for (const v of q.villages) Object.assign(v, { faithful: true, love: 90 });
    for (const t of ISLES[id].tales) q.wishes.done[t] = 1;
    for (const g of q.shells) g.found = true;
    for (const g of q.glyphs) g.found = true;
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

test('a new game has done next to nothing, and a finished one has done everything', () => {
  const a = tally(World.create({ seed: 3, species: 'owlmoth' }).s);
  assert.ok(a.pct <= 1 && a.n === 3, 'only the first village and the first two miracles');
  assert.equal(a.parts.length, PART_IDS.length);
  const w = finish(saves()[0][1]),
    t = tally(w.s);
  assert.deepEqual(
    t.parts.filter((p) => p.n !== p.of).map((p) => `${p.id} ${p.n}/${p.of}`),
    [],
  );
  assert.equal(t.pct, 100);
  for (const id of IDS) assert.equal(t.isles[id].pct, 100, id);
  assert.ok(t.parts.every((p) => !p.left && !p.hidden));
  assert.equal(tally(clone(w.save())).pct, 100, 'folded up in a save file');
  assert.equal(tally(World.load(clone(w.save())).s).pct, 100);
  w.s.medals.rings.medal = 1;
  assert.equal(tally(w.s).pct, 99, 'one thing short is not all of it');
});
test('it can read every old save, before and after it has been brought up to date', () => {
  for (const [f, s] of saves()) {
    const raw = tally(s),
      now = tally(World.load(clone(s)).s);
    assert.ok(raw.pct >= 0 && raw.pct < 100, f);
    assert.ok(now.n >= raw.n && now.n <= raw.n + 1, f);
    assert.ok(
      raw.parts.every((p) => p.n <= p.of && Number.isFinite(p.n)),
      f,
    );
  }
  assert.equal(tally({}).n, 0, 'even a file with nothing in it');
});
test('losing a village or a building afterwards takes nothing away', () => {
  const w = World.load(clone(saves()[0][1])),
    v = w.s.villages[0];
  Object.assign(v, { faithful: true });
  w.s.buildings.push({ id: 9999, kind: 'well', vid: v.id, x: v.x, z: v.z, y: 0, ry: 0, hp: 1, progress: 1, burn: 0 });
  stepEver(w, 9);
  const was = tally(w.s);
  w.s.won = null;
  for (const o of w.s.villages) o.faithful = false;
  w.s.buildings = [];
  assert.equal(tally(w.s).n, was.n);
  assert.equal(tally(World.load(clone(w.save())).s).n, was.n);
});
test('everything counted can be had in one game', () => {
  const prizes = new Set([
    ...IDS.map(shellPrize),
    ...Object.values(TRIALS)
      .map((T) => T.prize)
      .filter(Boolean),
  ]);
  assert.deepEqual(
    Object.keys(FINERY).filter((f) => !prizes.has(f) && !FINERY[f].deep),
    [],
  );
  const stones = new Set([...IDS.flatMap((id) => ISLES[id].glyphs.map((g) => g.m)), 'bounty', 'rain']);
  assert.deepEqual(
    Object.keys(MIRACLES).filter((m) => !stones.has(m)),
    [],
  );
  assert.deepEqual(Object.keys(TRIALS).sort(), IDS.flatMap((id) => ISLES[id].trials).sort());
  const w = finish(saves()[0][1]).sail('home'),
    up = new Set();
  for (const v of w.s.villages) {
    Object.assign(v, { faithful: true, love: 90 });
    for (const k in TOWN) {
      v.pop = Math.max(v.pop, 22);
      v.wood = 99;
      if (whyNot(w, v, k) === null && build(w, v.id, k)) {
        w.s.buildings.at(-1).progress = 1;
        up.add(k);
      }
    }
  }
  assert.equal(up.size, Object.keys(TOWN).length);
});
test('the names of islands nobody has been to stay secret', () => {
  const t = tally(World.create({ seed: 5, species: 'puddlefin' }).s),
    text = t.parts.map((p) => p.left).join(' ');
  for (const id of IDS) if (id !== 'home') assert.ok(!text.includes(ISLES[id].name), id);
  assert.ok(get(t, 'wild').hidden && get(t, 'rivals').hidden && get(t, 'knots').hidden);
  assert.equal(share(0, 5), 0);
  assert.equal(share(199, 200), 99);
});
