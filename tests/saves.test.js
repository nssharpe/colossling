// Real saves made by earlier published versions must always open and play on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { World } from '../js/sim/world.js';

const dir = new URL('./saves/', import.meta.url),
  names = readdirSync(dir);
export const old = (name) => World.load(readFileSync(new URL(name, dir), 'utf8'));
test('the first island keeps its exact shape, or old saves would float or sink', () => {
  const g = World.create({ seed: 7 }).terrain.grid;
  assert.equal(
    createHash('sha256').update(Buffer.from(g.buffer)).digest('hex').slice(0, 24),
    'eaf9f0f3a8ed3c1beee17639',
  );
});
for (const name of names)
  test(`old save ${name} opens, plays on, saves and opens again`, () => {
    const raw = JSON.parse(readFileSync(new URL(name, dir), 'utf8')),
      w = old(name);
    assert.ok(w);
    assert.equal(w.s.folk.length, raw.folk.length);
    assert.deepEqual(Object.keys(w.s.wishes.open), Object.keys(raw.wishes.open));
    if (raw.creature) {
      assert.equal(w.s.creature.name, raw.creature.name);
      assert.equal(w.s.creature.size, raw.creature.size);
      // Everything it had learned is exactly as it was. Kinds of lesson that came later start empty. `told` is worked out from the rest.
      for (const [k, v] of Object.entries(raw.creature.mind)) assert.deepEqual(w.s.creature.mind[k], v, k);
      for (const [k, v] of Object.entries(w.s.creature.mind))
        if (!(k in raw.creature.mind) && k !== 'told') assert.equal(Object.keys(v).length, 0, k);
      for (const id of Object.keys(w.s.creature.mind.told)) assert.ok(id in raw.creature.mind.act, id);
    }
    for (let i = 0; i < 60 * 20; i++) w.step(1 / 20);
    for (const v of w.s.villages) assert.ok(Number.isFinite(v.love + v.fear + v.food + v.wood), v.name);
    const again = World.load(JSON.stringify(w.save()));
    assert.ok(again);
    again.step(1 / 60);
    assert.equal(again.s.folk.length, w.s.folk.length);
  });
test('a save file from a stranger can’t carry markup in, or names of its own', async () => {
  const { clean } = await import('../js/store.js'),
    w = World.create({ seed: 7, name: 'Moss' }),
    bad = '<img src=x onerror=alert(1)>';
  const s = JSON.parse(JSON.stringify(w.save()));
  s.villages[0].name = bad;
  s.folk[0].name = bad;
  s.stats.born = bad;
  s.medals.rings = { best: bad, medal: 2 };
  s[bad] = 1;
  const safe = clean(s);
  assert.ok(
    !/[<>"`]/.test(JSON.stringify(Object.values(safe)).replace(/"/g, '')) &&
      !Object.keys(safe).some((k) => /[<>]/.test(k)),
  );
  const back = World.load(safe);
  assert.ok(back);
  assert.equal(back.s.villages[0].name, 'Cocklebay');
  back.step(1 / 60);
  assert.equal(clean(JSON.parse('{"__proto__":{"x":1},"a":1e999}')).x, undefined);
  for (const wrong of [{ isle: 'constructor' }, { isle: 'nowhere' }, { atlas: { nowhere: {} } }])
    assert.equal(World.load({ ...structuredClone(safe), ...wrong }), null);
});
