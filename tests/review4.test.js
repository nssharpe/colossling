// One test for each thing a fresh player found wanting about the family. The first of them, the egg that took forever while you
// were busy, has its measurements in tests/family.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './lib/page.js';
import { World } from '../js/sim/world.js';
import { startAt } from '../tools/pace.mjs';
import { TRICKS, TRICK_IDS } from '../js/sim/little.js';
import { WANTS, WANT_IDS } from '../js/sim/wants.js';
import { JOB_IDS, kinHere } from '../js/sim/kin.js';
import { openLetter, LETTERS, LETTER_IDS } from '../js/sim/letters.js';

const { yardParts } = await import('../js/view/kinView.js'),
  { HOME, TRADES, trade, leftThing, LEFTS, FLOCK, shelfOf } = await import('../js/view/kinThings.js');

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
function visit(kin, isle = 'sand') {
  const w = World.load(JSON.parse(JSON.stringify(startAt(isle, 'brambuck', 7).save())));
  w.s.wishes.lesson = 7;
  w.s.won = { t: 1, seen: true };
  w.s.peril = { t: 1e6, n: 0, stopped: 0, passed: 0 };
  if (w.s.titan) Object.assign(w.s.titan, { age: -1e6, st: 'sleep' });
  w.s.creature.name = 'Bram';
  w.s.creature.did = { dance: 5 };
  w.s.little = { st: 'rest', t: 1e6, n: 0, kin };
  w.s.sun = 0.2 * 360 - w.s.t;
  w.step(0.1);
  return { w, ...play(w) };
}

test('once the young one is grown there is plenty to do with it, and something to see for it', () => {
  const { w, g, ui } = visit([{ ...Zub, isle: 'sand', want: ['king', 0, 0] }]),
    who = kinHere(w);
  who.b.greet = 0;
  Object.assign(w.s.creature, { x: who.b.x + 8, z: who.b.z });
  let card = '';
  const was = ui.panels.card;
  ui.panels.card = (html, o) => ((card = html), was.call(ui.panels, html, o));
  ui.little.kin.open(who);
  for (const k of ['call', 'catch', 'bout', 'teach', 'favor'])
    assert.match(card, new RegExp(`data-k="${k}"><b>`), `${k} can be done right now`);
  assert.match(card, /What it wants, 1 of 3/);
  assert.match(card, /king of something/);
  assert.ok(g.paused);
  ui.panels.close();
  // Everybody has three things they want, each with a kind way and a wicked way, and each leaves something in the yard.
  assert.ok(WANT_IDS.length >= 9);
  for (const id of WANT_IDS) {
    assert.ok(WANTS[id].kind.end && WANTS[id].wicked.end, id);
    for (const side of [1, -1]) assert.ok(leftThing(id, side).length, `${id} ${side}`);
  }
  assert.equal(LEFTS.length, WANT_IDS.length * 2);
});
test('every yard there can be can be drawn, looks different from the others, and is one mesh of a sensible size', () => {
  const looks = new Set();
  let most = 0;
  assert.equal(TRADES.length, JOB_IDS.length * 3);
  for (const job of JOB_IDS)
    for (const mood of [1, 0, -1])
      for (const stage of [0, 1, 2, 3]) {
        const K = { ...Zub, job, mood, done: [], got: [] },
          done = WANT_IDS.slice(0, stage).map((id) => [id, mood || 1]);
        let n = 0,
          sum = 0;
        for (const [q] of yardParts({ ...K, done, got: stage > 2 ? ['home', 'snow', 'own'] : [] }, stage, 3)) {
          const p = q.attributes.position;
          n += (q.index ? q.index.count : p.count) / 3;
          for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${job} ${mood} ${stage}`);
          sum += p.count;
        }
        most = Math.max(most, n);
        looks.add(`${stage} ${n} ${sum}`);
        assert.ok(trade(job, mood, stage).length, `${job} ${mood}`);
        assert.ok(HOME(stage, mood).length);
      }
  assert.ok(looks.size > 50, `${looks.size} of 60 are different`);
  assert.ok(most < 20000, `${most} triangles`);
  assert.ok(FLOCK && shelfOf(['home']).length);
});
test('the family has a page of its own, second along, and not one line at the bottom of the scrapbook', () => {
  const { w, ui } = visit([
      { ...Zub, isle: 'sand' },
      { ...Zub, name: 'P<b>p', isle: 'ember', align: -0.5, like: { kick: 1 } },
    ]),
    mind = document.querySelector('#mind');
  mind.hidden = true;
  ui.panels.tab = 'learned';
  ui.toggleMind();
  const tabs = [...mind.innerHTML.matchAll(/data-tab="(\w+)"[^>]*>([^<]+)/g)].map((m) => m[2]);
  assert.equal(tabs[1], 'Family', 'even with nobody little about');
  ui.panels.tab = 'little';
  ui.mind();
  assert.match(mind.innerHTML, /Zub/);
  assert.match(mind.innerHTML, /P&#60;b&#62;p/, 'whatever it’s called');
  assert.match(mind.innerHTML, /Do something together/);
  assert.match(mind.innerHTML, /data-kin="ask" data-isle="ember">Ask it to visit/);
  ui.panels.tab = 'album';
  ui.mind();
  assert.match(mind.innerHTML, /data-tab="little">See the family/);
  assert.ok(w.s.little.kin.length === 2);
});
test('the letter card says what each of its buttons does with the letter', () => {
  const { w, ui } = visit([]);
  w.s.post = { wait: 1e6, done: {} };
  let card = '';
  const was = ui.panels.card;
  ui.panels.card = (html, o) => ((card = html), was.call(ui.panels, html, o));
  const id = LETTER_IDS.find((q) => LETTERS[q].isle === 'sand');
  w.s.wishes.done[LETTERS[id].after] = { good: 1, res: 'done' };
  assert.ok(openLetter(w, id));
  ui.post.read(id);
  assert.match(card, /data-p="later">Put it back</);
  assert.match(card, /Close only folds it up/);
  assert.match(card, /Put it back and it waits in the rack/);
  assert.doesNotMatch(card, /Not now/);
});
test('everything it can be taught has a name you’d know it by', () => {
  for (const k of TRICK_IDS) assert.ok(TRICKS[k].say && TRICKS[k].doing && TRICKS[k].from.length, k);
});

test('G and B with the pointer on a grown one are for that one, and yours learns nothing from them', () => {
  const { w, c, key } = visit([{ ...Zub, isle: 'sand' }]),
    { b } = kinHere(w),
    C = w.s.creature;
  b.greet = 0;
  C.last = { id: 'dance', at: w.s.t };
  const was = JSON.stringify([C.mind, C.affection, C.align]);
  assert.ok(c.active);
  c.hit = { type: 'kin', e: b };
  b.glad = 0;
  key('KeyG');
  assert.ok(b.glad > 0, 'a stroke');
  key('KeyB');
  assert.ok(b.fly, 'a push');
  assert.equal(JSON.stringify([C.mind, C.affection, C.align]), was);
  c.hit = null;
  key('KeyG');
  assert.notEqual(JSON.stringify([C.mind, C.affection, C.align]), was, 'anywhere else they’re still about yours');
});
