import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../js/sim/world.js';
import { LESSONS, WISHES, epilogue } from '../js/sim/wishes.js';
import { callCreature, creatureThought } from '../js/sim/creature.js';
import { teach } from '../js/sim/brain.js';

const run = (w, secs, until) => {
  for (let i = 0; i < secs * 20; i++) {
    w.step(1 / 20);
    if (until && until()) return true;
  }
  return false;
};
function opened(id) {
  // a world where one particular wish has just come in
  const w = World.create({ seed: 7 });
  while (w.s.egg) w.rubEgg(0.5);
  const q = w.s.wishes;
  q.lesson = LESSONS.length;
  q.gap = 0;
  w.s.god.skills.fireball = true;
  for (const k of Object.keys(WISHES)) if (k !== id) q.done[k] = { res: 'won' };
  run(w, 2);
  assert.ok(q.open[id], `${id} never opened`);
  return w;
}
test('the lost child can be carried home', () => {
  const w = opened('child'),
    pim = w.get(w.s.wishes.open.child.fid),
    v = w.s.villages[0];
  assert.equal(pim.name, 'Pim');
  assert.ok(w.h(pim.x, pim.z) > 0.2, 'Pim is standing in the sea');
  w.moveHand(pim.x, 4, pim.z, 0);
  pim.mode = 'held';
  w.hand.hold = pim.id;
  for (let i = 0; i <= 40; i++) {
    w.moveHand(pim.x + ((v.x + 6 - pim.x) * i) / 40, 5, pim.z + ((v.z + 6 - pim.z) * i) / 40, 1 / 20);
    w.step(1 / 20);
  }
  w.hand.vx = w.hand.vz = 0;
  w.release();
  assert.ok(
    run(w, 12, () => w.s.wishes.done.child),
    'never came home',
  );
  assert.equal(w.s.wishes.done.child.res, 'won');
});
test('the boulder breaks under a fireball', () => {
  const w = opened('boulder'),
    b = w.get(w.s.wishes.open.boulder.bid);
  w.moveHand(b.x, 9, b.z, 0);
  w.cast('god', 'fireball', b.x, b.z);
  assert.ok(run(w, 8, () => w.s.wishes.done.boulder));
  assert.equal(w.s.wishes.done.boulder.res, 'won');
});
test('the beacon lights when fire lands on it', () => {
  const w = opened('beacon'),
    d = w.s.wishes.open.beacon;
  w.moveHand(d.x, 9, d.z, 0);
  w.cast('god', 'fireball', d.x, d.z);
  assert.ok(run(w, 8, () => w.s.wishes.done.beacon));
  assert.equal(w.s.wishes.done.beacon.res, 'won');
});
test('three strays carried home settle the escape, and stay put', () => {
  const w = opened('strays'),
    d = w.s.wishes.open.strays,
    v = w.s.villages[0];
  for (const id of d.ids.slice(0, 3)) {
    const t = w.get(id);
    assert.ok(w.canTouch(t.x, t.z), 'a stray is out of reach');
    assert.match(WISHES.strays.text(w, d), /of 3 home/);
    w.moveHand(t.x, 4, t.z, 0);
    assert.ok(w.grab({ type: 'thing', e: t }), 'could not pick up a woollop');
    for (let i = 1; i <= 30; i++) {
      w.moveHand(t.x + ((v.x + 9 - t.x) * i) / 30, 5, t.z + ((v.z + 9 - t.z) * i) / 30, 1 / 20);
      w.step(1 / 20);
    }
    w.hand.vx = w.hand.vy = w.hand.vz = 0;
    w.release();
    run(w, 3);
  }
  assert.equal(w.s.wishes.done.strays?.res, 'won');
  run(w, 60);
  for (const id of d.ids.slice(0, 3)) {
    const t = w.get(id);
    if (t) assert.ok(Math.hypot(t.x - v.x, t.z - v.z) < 24, 'wandered off again');
  }
});
test('losing the strays ends the story instead of leaving it stuck', () => {
  const w = opened('strays'),
    d = w.s.wishes.open.strays;
  for (const id of d.ids.slice(0, 2)) w.remove(w.get(id));
  run(w, 1);
  assert.equal(w.s.wishes.done.strays.res, 'failed');
});
test('a creature called to the festival soon dances, or a roar ends it', () => {
  const w = opened('festival'),
    v = w.s.villages[1],
    c = w.s.creature;
  c.x = v.x + 8;
  c.z = v.z + 8;
  c.think = 0;
  c.energy = 1;
  c.hunger = 0.2;
  assert.ok(
    run(w, 90, () => {
      if (!c.plan && Math.hypot(c.x - v.x, c.z - v.z) > 20) callCreature(w, v.x + 6, v.z + 6);
      return w.s.wishes.done.festival;
    }),
    'never put on a show',
  );
  const g = opened('festival'),
    u = g.s.villages[1];
  g.deed('creature', 'scare', u.x, u.z);
  run(g, 1);
  assert.equal(g.s.wishes.done.festival.res, 'spoiled');
  for (const o of Object.values(WISHES))
    for (const k of ['won', 'failed', 'spoiled']) if (k in o) assert.equal(typeof o[k], 'string');
});
test('changes in the creature’s looks are announced once, and can be undone', () => {
  const w = World.create({ seed: 7, name: 'Moss' });
  while (w.s.egg) w.rubEgg(0.5);
  const c = w.s.creature,
    said = [];
  w.on('changed', (e) => said.push(e.text));
  run(w, 2);
  const drift = (a) => {
    c.align = a;
    run(w, 2);
    c.align = a;
  };
  assert.equal(said.length, 0);
  drift(0.3);
  drift(0.22);
  drift(0.3);
  assert.equal(said.length, 1);
  assert.match(said[0], /^Flower buds.*Moss/);
  drift(0);
  assert.match(said[1], /wilted/);
  drift(-0.9);
  assert.match(said[2], /monstrous/);
  assert.equal(said.length, 3);
  const again = World.load(JSON.parse(JSON.stringify(w.save())));
  let n = 0;
  again.on('changed', () => n++);
  again.s.creature.align = -0.9;
  run(again, 2);
  assert.equal(n, 0, 'announced again after loading');
});
test('it dreams about its lessons', () => {
  const w = World.create({ seed: 7 });
  while (w.s.egg) w.rubEgg(0.5);
  const c = w.s.creature;
  c.sad = 0;
  c.anim = 'sleep';
  c.animT = 0;
  assert.equal(creatureThought(c), 'is fast asleep');
  for (let i = 0; i < 4; i++) {
    teach(c.mind, 'dance', 1);
    teach(c.mind, 'eat_folk', -1);
  }
  assert.match(creatureThought(c), /dreaming about dancing/);
  c.animT = 10;
  assert.match(creatureThought(c), /bad dream about eating villagers/);
});
test('the ending reflects how both of you turned out', () => {
  const w = World.create({ seed: 7, name: 'Moss' });
  while (w.s.egg) w.rubEgg(0.5);
  const tell = (g, c) => {
      w.s.god.align = g;
      w.s.creature.align = c;
      return epilogue(w).join(' ');
    },
    all = new Set([tell(0.9, 0.9), tell(0.9, -0.9), tell(-0.9, 0.9), tell(-0.9, -0.9), tell(0, 0)]);
  assert.equal(all.size, 5);
  for (const t of all) assert.match(t, /Moss/);
});
