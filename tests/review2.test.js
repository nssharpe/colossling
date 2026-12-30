// One test for each mistake found reviewing the wider sea.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../js/sim/world.js';
import { startAt } from '../tools/pace.mjs';
import { startTrial, endTrial } from '../js/sim/trials.js';
import { TALES, startTale, checkTale, doable } from '../js/sim/tales.js';
import { PERILS, stepMurk } from '../js/sim/perils.js';
import { TITANS } from '../js/sim/titans.js';
import { offerKnack, chooseKnack } from '../js/sim/growth.js';

const run = (w, secs) => { for (let i = 0; i < secs * 20; i++) w.step(1 / 20); };
const tale = (w, id) => { const d = startTale(w, id); w.s.wishes.open = { [id]: d }; return d; };
const building = (w, v, kind) => w.add(w.s.buildings, { kind, vid: v.id, x: v.x + 4, z: v.z + 4, y: w.h(v.x + 4, v.z + 4), ry: 0, hp: 1, progress: 1, burn: 0 });

test('a forgotten second window never saves over newer play', async () => {
  const box = {}; globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; } };
  const A = await import('../js/store.js?a'), B = await import('../js/store.js?b'), at = (t) => ({ t, creature: { name: 'Moss', species: 'owlmoth', align: 0, size: 1 } });
  A.openSlot(0); assert.equal(A.writeSlot(0, at(1)), true);
  B.openSlot(0); assert.equal(A.writeSlot(0, at(600)), true); assert.equal(A.writeSlot(0, at(660)), true);
  assert.equal(B.writeSlot(0, at(5)), 'elsewhere'); assert.equal(JSON.parse(box['colossling:v1']).slots[0].state.t, 660);
  assert.equal(B.openSlot(0).t, 660, 'opening it again picks up the newer play'); assert.equal(B.writeSlot(0, at(700)), true);
  assert.equal(A.writeSlot(0, at(661)), 'elsewhere'); delete globalThis.localStorage;
});

test('what happens on one island never settles a story on another', () => {
  let w = startAt('sand', 'puddlefin'); const v = w.s.villages[0]; tale(w, 'thirst'); w.s.wishes.open.caravan = startTale(w, 'caravan');
  w = w.sail('snow'); w.s.wishes.cast = { rain: { x: v.x, z: v.z, t: w.s.t + 5, who: 'god' }, fireball: { x: v.x, z: v.z, t: w.s.t + 5, who: 'god' } }; w.s.t += 10;
  (w.s.creature.did ||= {}).throw_folk = (w.s.creature.did.throw_folk || 0) + 3;
  w = w.sail('sand'); for (const id of ['thirst', 'caravan']) assert.equal(checkTale(w, id, w.s.wishes.open[id], 0.1), null, id); assert.equal(w.s.wishes.open.thirst.st[0].n, 0);
  w.s.creature.did.throw_folk++; assert.equal(checkTale(w, 'caravan', w.s.wishes.open.caravan, 0.1)?.good, -1, 'but doing it here still counts');
});

test('nobody is left hanging in the air', () => {
  const w = startAt('snow', 'brambuck'), c = w.s.creature, f = w.s.folk[0]; f.mode = 'held'; f.y = 9; c.hold = f.id;
  startTrial(w, 'snowballs'); assert.notEqual(f.mode, 'held'); assert.equal(c.hold, null); endTrial(w, false);
  f.mode = 'held'; c.hold = null; const again = World.load(JSON.stringify(w.save())); assert.equal(again.get(f.id).mode, 'walk');
  const old = w.save(); const g = old.folk.find((o) => o.id === f.id); g.mode = 'held'; g.y = 9; assert.equal(World.load(JSON.stringify(old)).get(f.id).mode, 'walk', 'and an old save with someone up there is put right');
});

test('a lamp tower keeps murks from the food, and a storm bell halves the harm', () => {
  const w = startAt('gloam', 'puddlefin'), v = w.s.villages[0]; w.s.creature.x = 100; building(w, v, 'lamp'); v.food = 40;
  for (let i = 0; i < 5; i++) w.addThing('murk', v.x + 24 + i, v.z + 6, { vid: v.id, size: 1, hop: i });
  const ms = w.s.things.filter((t) => t.kind === 'murk'); for (let i = 0; i < 800; i++) for (const m of ms) if (!m.gone) stepMurk(w, m, 0.05); assert.equal(v.food, 40);
  const lost = (bell) => { const q = startAt('snow', 'puddlefin'), u = q.s.villages[0]; if (bell) building(q, u, 'bell'); const f = q.s.fields.find((o) => o.vid === u.id); f.growth = 0.9; for (let i = 0; i < 20; i++) PERILS.blizzard.tick(q, { k: i }); return 0.9 - f.growth; };
  assert.ok(Math.abs(lost(true) - lost(false) / 2) < 0.01, `${lost(true)} against ${lost(false)}`);
});

test('murks give up on an empty storehouse, and floods never feed anyone', () => {
  const w = startAt('gloam', 'puddlefin'), v = w.s.villages[0], store = w.storeOf(v.id); w.s.creature.x = 100; v.food = 0; const m = w.addThing('murk', store.x + 1, store.z, { vid: v.id, size: 1, hop: 0 }); stepMurk(w, m, 0.05); assert.ok(m.gone);
  const q = startAt('tide', 'puddlefin'), u = q.s.villages[0]; u.food = 0; for (let i = 0; i < 9; i++) PERILS.tide.tick(q, { k: i }); TITANS.nan.slam(q, {}, u); assert.equal(u.food, 0);
});

test('the sea chest works at both villages even after it has been lost once', () => {
  const w = startAt('tide', 'puddlefin'), d = tale(w, 'driftchest'); w.remove(w.get(d.st[0].ids[0])); for (let i = 0; i < 100; i++) assert.equal(checkTale(w, 'driftchest', d, 0.1), null);
  const chest = w.get(d.st[0].ids[0]), to = d.st[1].to; assert.ok(chest); Object.assign(chest, { x: to.x, z: to.z, mode: 'rest' }); assert.equal(checkTale(w, 'driftchest', d, 0.1)?.good, -1);
});

test('stories wait for the miracle they need, and the fish is there from the start', () => {
  const w = startAt('gloam', 'puddlefin'); w.s.god.skills = { bounty: true, rain: true }; assert.ok(!doable(w, TALES.glimparade)); w.s.god.skills.lantern = true; assert.ok(doable(w, TALES.glimparade));
  const q = startAt('tide', 'puddlefin'); tale(q, 'whale'); assert.ok(q.s.things.some((t) => t.look === 'mumblefish'));
});

test('hay divers have to be thrown', () => {
  const w = startAt('tide', 'puddlefin'); startTrial(w, 'haybed'); const T = w.s.trial; T.count = 0; const f = w.get(T.ids[0]);
  Object.assign(f, { x: T.bed.x, z: T.bed.z, mode: 'walk', thrown: false }); w.step(0.05); assert.equal(T.n, 0); assert.equal(T.left, 6);
  Object.assign(f, { x: T.bed.x, z: T.bed.z, mode: 'walk', thrown: true }); w.step(0.05); assert.equal(T.n, 10); assert.equal(T.left, 5);
});

test('growth spurts left unpicked are all still there later', () => {
  const w = startAt('snow', 'puddlefin'), c = w.s.creature; c.knacks = []; c.choices = []; c.owed = 0; for (let i = 0; i < 8; i++) offerKnack(w);
  let n = 0; while (c.choices.length && n < 20) { chooseKnack(w, c.choices[0][0]); n++; } assert.equal(n, 8);
});

test('rain cools a cinder', () => {
  const w = startAt('ember', 'puddlefin'), v = w.s.villages[0]; const e = w.addThing('cinder', v.x + 5, v.z, { mode: 'rest', size: 1 }); w.s.clouds.push({ x: v.x + 5, z: v.z, t: 9, who: 'god' }); run(w, 1); assert.ok(e.gone);
});
