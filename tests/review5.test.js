// One test for each mistake a second reader found in the rings and the family before they went out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { play } from './lib/page.js';
import { World } from '../js/sim/world.js';
import { errand } from '../js/sim/little.js';
import { WANTS } from '../js/sim/wants.js';
import { LESSONS } from '../js/sim/wishes.js';
import { nextRing, stepRings } from '../js/sim/rings.js';
import { theBall } from '../js/sim/play.js';
import * as kin from '../js/sim/kin.js';
import { startAt } from '../tools/pace.mjs';
import * as THREE from '../vendor/three.module.js';

const { Extras } = await import('../js/view/extras.js'),
  { IslandView } = await import('../js/view/island.js');

const Zub = {
  name: 'Zub',
  species: 'owlmoth',
  align: 0.5,
  size: 1.6,
  day: 1,
  from: 1,
  paint: null,
  like: { water: 0.8 },
};
function home(isle = 'sand', K = {}) {
  const s = startAt(isle, 'brambuck', 7).save();
  s.wishes.lesson = 99;
  s.whelkIn = 1e9;
  s.won = { t: 1, seen: true };
  s.little = { st: 'rest', t: 1e6, n: 0, kin: [].concat(K).map((k) => ({ ...Zub, isle, ...k })) };
  const w = World.load(JSON.parse(JSON.stringify(s)));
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
    if (until?.()) return true;
  }
  return !until;
};
function settled(w) {
  run(w, 2);
  const who = kin.kinHere(w);
  Object.assign(who.b, { greet: 0, act: null });
  return who;
}
// Picks something up, carries it over, and lets go of it. `push`: which way it's thrown, and how fast.
function drop(w, kind, x, z, push) {
  const h = w.hand,
    e = typeof kind === 'string' ? w.addThing(kind, x, z, { size: 1, amount: 5, type: 1 }) : kind;
  e.mode = 'held';
  Object.assign(h, { hold: e.id, far: 9, x, z, y: Math.max(0, w.h(x, z)) + 3, vx: push?.[0] || 0, vz: push?.[1] || 0 });
  Object.assign(e, { x, z, y: h.y - 1 });
  w.release();
  Object.assign(h, { vx: 0, vz: 0 });
  run(w, 12, () => e.mode !== 'fly' || !w.get(e.id));
  return e;
}
const noon = (w) => (w.s.sun = (0.5 - 0.32) * 360 - w.s.t);

test('a village with a shrine opens, whether or not your creature has any rings yet', () => {
  for (const rings of [undefined, [], ['t pat_folk']]) {
    const w = home(),
      v = w.s.villages[0];
    w.s.creature.rings = rings;
    w.s.buildings.push({
      id: 99999,
      kind: 'shrine',
      vid: v.id,
      x: v.x + 5,
      z: v.z + 5,
      y: w.h(v.x + 5, v.z + 5),
      ry: 0,
      hp: 1,
      burn: 0,
      progress: 0.1,
    });
    const x = Object.create(Extras.prototype);
    Object.assign(x, {
      w,
      town: new Map(),
      carved: new Map(),
      group: new THREE.Group(),
      plain: new THREE.MeshLambertMaterial(),
      v: { world: w, statue: IslandView.prototype.statue, fx: { flame() {} } },
      statues() {},
      mesh: (g, m) => new THREE.Mesh(g, m),
    });
    x.buildings(0.02, 0);
    assert.ok(x.town.has(99999), `${rings?.length} rings`);
  }
});

test('your creature, standing in front of a grown one’s house, is what you touch', () => {
  const w = home('sand', {}),
    c = w.s.creature,
    K = settled(w).L,
    h = kin.inYard(K, kin.PLOT.home);
  for (const gap of [3, 5, 7, 9])
    for (let a = 0; a < 6.28; a += 0.8) {
      Object.assign(c, { x: h.x + Math.sin(a) * gap, z: h.z + Math.cos(a) * gap });
      c.y = Math.max(0, w.h(c.x, c.z));
      const at = [Math.sin(a) * Math.cos(0.5), Math.sin(0.5), Math.cos(a) * Math.cos(0.5)],
        { hit } = w.pick(c.x + at[0] * 30, c.y + 2 * c.size + at[1] * 30, c.z + at[2] * 30, -at[0], -at[1], -at[2]);
      assert.ok(!hit?.e.home, `${gap} away, from ${a.toFixed(1)}`);
    }
});

test('a visitor sent home in the middle of catch leaves the ball behind, on the ground', () => {
  const w = home('sand', [
    {
      done: [
        ['fly', 1],
        ['pet', 1],
        ['nap', 1],
      ],
    },
    { name: 'Pip', isle: 'ember', like: { kick: 0.9 } },
  ]);
  run(w, 2);
  assert.ok(kin.invite(w, 'ember'));
  assert.ok(run(w, 90, () => w.little.guest && !w.little.guest.b.wade && w.little.guest.b.greet <= 0));
  noon(w);
  const g = w.little.guest;
  Object.assign(w.hand, { x: g.b.x + 8, z: g.b.z });
  kin.startCatch(w, g);
  assert.ok(run(w, 60, () => g.b.game?.st === 'hold'));
  kin.sendHome(w);
  assert.ok(run(w, 120, () => !w.s.little.guest));
  assert.notEqual(theBall(w)?.mode, 'held');
});

test('wood set down at a storehouse is for the village, even with your creature beside it', () => {
  const w = home('sand'),
    c = w.s.creature,
    S = w.s.buildings.find((b) => b.kind === 'store'),
    v = w.s.villages.find((o) => o.id === S.vid);
  w.s.little = { st: 'sticks', t: 1e4, n: 0, coat: 1, kin: [] };
  Object.assign(c, { x: S.x + 9, z: S.z, plan: null, order: null });
  const was = v.wood;
  drop(w, 'tree', S.x + 4, S.z);
  assert.ok(v.wood > was);
  assert.equal(w.s.little.coat, 1);
});

test('somebody who won without finishing the lessons gets rings too, and nobody is told one’s coming when it isn’t', () => {
  const load = (change) => {
    const s = JSON.parse(readFileSync(new URL('./saves/v1-won.json', import.meta.url), 'utf8')),
      o = s.slot ? (typeof s.slot === 'string' ? JSON.parse(s.slot) : s.slot) : s;
    change(o);
    return hush(World.load(o));
  };
  const won = load((s) => (s.wishes.lesson = 5));
  assert.ok(won.s.wishes.lesson < LESSONS.length);
  run(won, 120);
  assert.ok(won.s.creature.rings?.length, 'rings came');
  const early = hush(startAt('home', 'brambuck', 7));
  early.s.wishes.lesson = 3;
  for (let i = 0; i < 1200; i++) {
    early.s.wishes.lesson = Math.min(early.s.wishes.lesson, 4);
    early.step(0.05);
  }
  assert.equal(early.s.creature.rings?.length || 0, 0);
  assert.match(nextRing(early.s).text, /lessons/);
});

test('running an errand for the little one isn’t exploring', () => {
  const w = home(),
    c = w.s.creature;
  run(w, 30);
  const was = c.ring.quiet.explore || 0;
  errand(w, 'stick', 'looking for a stick', [{ do: 'wait', t: 1 }]);
  w.ringJob = null;
  stepRings(w, 0.05);
  assert.equal(c.ring.quiet.explore || 0, was);
});

test('a favor that gets interrupted can be asked for again', () => {
  const w = home('sand', {}),
    who = settled(w);
  noon(w);
  assert.ok(kin.favor(w, who, 'whelk'));
  who.b.act = null; // something has come up
  assert.equal(who.L.fav, undefined);
  Object.assign(w.hand, { x: who.b.x, z: who.b.z });
  assert.ok(kin.favor(w, who, 'whelk'));
  assert.ok(run(w, 90, () => who.L.fav));
  assert.match(kin.whyNoFavor(w, who) || '', /one today|busy/);
});

test('a creature’s name can’t put anything on the page but its name', () => {
  const w = home('sand', { want: ['king', 0, 0] });
  w.s.creature.name = '<b id=x>';
  const who = settled(w),
    { ui } = play(w);
  let card = '';
  const was = ui.panels.card;
  ui.panels.card = (html, o) => ((card += html), was.call(ui.panels, html, o));
  ui.little.kin.open(who);
  assert.ok(card.length > 100);
  assert.ok(!card.includes('<b id=x>'));
});

test('a rock thrown into a village is still a rock thrown into a village', () => {
  const w = home('home', { want: ['pet', 1, 0] }),
    who = settled(w),
    v = w.s.villages[0],
    did = [],
    deed = w.deed.bind(w);
  w.deed = (...a) => (a[0] === 'god' && did.push(a[1]), deed(...a));
  Object.assign(who.b, { x: v.x + 30, z: v.z });
  drop(w, 'rock', v.x + 14, v.z, [-26, 0]);
  assert.ok(did.includes('throw_rock'));
});

test('a tree for the front door gets used, even if it was brought while the grown one was busy', () => {
  const w = home('sand', { want: ['door', 0, 0] }),
    who = settled(w);
  noon(w);
  Object.assign(w.hand, { x: who.b.x, z: who.b.z });
  who.b.w = { t: 0, since: w.s.t };
  who.b.act = { list: [['do', 'look', 3]], i: 0, t: 0 };
  const tree = drop(w, 'tree', who.b.x + 3, who.b.z);
  assert.ok(who.b.w.late && w.get(tree.id));
  assert.ok(run(w, 30, () => who.L.want[1] === 1 || who.b.act?.list === WANTS.door.steps[0].act || !w.get(tree.id)));
  run(w, 1);
  assert.ok(!w.get(tree.id));
});

test('the ball can go in the soup', () => {
  const w = home('sand', { want: ['soup', 0, 0] }),
    who = settled(w);
  noon(w);
  Object.assign(who.b, kin.inYard(who.L, kin.PLOT.yard)); // it has walked home
  const ball = theBall(w) || w.addThing('ball', who.b.x, who.b.z, {});
  Object.assign(w.hand, { x: who.b.x, z: who.b.z });
  who.b.w = { t: 0, since: w.s.t };
  Object.assign(w.s.creature, { x: who.b.x + 60, z: who.b.z, anim: 'sleep', energy: 0 });
  drop(w, ball, who.b.x + 3, who.b.z);
  assert.ok(
    run(w, 20, () => who.L.want?.[2] >= 1),
    JSON.stringify(who.L.want),
  );
});

test('a bronze medal is a medal: a grown one doesn’t call it something you’ve missed', () => {
  const w = home('sand', {}),
    who = settled(w),
    s = w.s;
  for (const g of [...s.glyphs, ...s.shells]) g.found = true;
  if (s.spots.door) s.spots.door.open = true;
  s.medals = {};
  assert.ok(s.spots.trials.length && kin.favors(w, who).includes('show'));
  for (const o of s.spots.trials) s.medals[o.id] = { medal: 0, best: 1 };
  assert.ok(!kin.favors(w, who).includes('show'));
});
