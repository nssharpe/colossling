// Every letter, played through: each can be settled every way it says it can, whichever way the story before it went, and
// something stays behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../js/sim/world.js';
import { LETTERS, LETTER_IDS, ending, keepsake, letterGoal } from '../js/sim/letters.js';
import { answer, clone, endings, run, withLetter, ISLANDS } from './lib/answer.js';

const PASTS = ['kind', 'wicked'];
for (const isle of ISLANDS)
  test(`every letter from ${isle} can be settled every way it offers, and leaves something behind`, () => {
    const wrong = [];
    for (const id of LETTER_IDS.filter((o) => LETTERS[o].isle === isle))
      for (const past of PASTS)
        for (const end of endings(id, past))
          try {
            settles(id, past, end);
          } catch (e) {
            wrong.push(`${id}, after a ${past} ending, way ${end}: ${e.message}`);
          }
    assert.deepEqual(wrong, []);
  });
function settles(id, past, end) {
  const w = withLetter(id, past),
    T = LETTERS[id][past],
    way = (T.steps || [T])[end[0]].ways[end[1]];
  assert.equal(w.s.post.open?.v, past);
  const before = new Set([...w.s.things, ...w.s.folk].map((e) => e.id));
  answer(w, id, past, end);
  const D = w.s.post.done[id];
  assert.ok(D, `never settled. ${letterGoal(w)?.text}`);
  const e = w.heard.find((o) => o.st === 'done');
  assert.equal(e.good, way.good, `went the other way: ${e.text}`);
  assert.ok(!/\{/.test(e.text), e.text);
  run(w, 1);
  const k = w.s.things.filter((t) => t.post === id);
  assert.equal(k.length, 1, 'left nothing');
  assert.equal(k[0].look, keepsake(id, D));
  assert.ok(k[0].fixture && w.h(k[0].x, k[0].z) > 0.5, 'left it in the sea');
  const litter = w.s.things.filter((t) => t.item && !before.has(t.id) && !t.post && t.look !== 'sixlegs');
  assert.deepEqual(
    litter.map((t) => t.look),
    [],
    'left litter',
  );
  assert.equal(ending(w, id).good, way.good);
  assert.ok(!w.s.post.open);
  if (end[1]) return;
  const again = World.load(clone(w.save()));
  again.step(0.1);
  assert.deepEqual(again.s.post, w.s.post);
  assert.equal(again.s.things.filter((t) => t.post === id).length, 1, 'still there, and still only one');
}
