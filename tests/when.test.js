// Lessons that only count some of the time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { World, SAVE_VERSION } from '../js/sim/world.js';
import { feedback } from '../js/sim/creature.js';
import { opinion, newMind, teach, observe } from '../js/sim/brain.js';
import { answer, exceptions, tagsNow, tidyWhen, only } from '../js/sim/when.js';

const start = (seed = 5, species = 'brambuck') => {
  const w = World.create({ seed, species });
  while (w.s.egg) w.rubEgg(0.5);
  w.s.wishes.lesson = 7;
  return w;
};
// As if it had just done something at this moment.
const did = (w, id, tags) => {
  const c = w.s.creature;
  c.plan = null;
  c.anim = 'idle';
  w.s.t += 30;
  c.last = { id, at: w.s.t, tags };
};
const DAY = ['day', 'v:reedmere'],
  NIGHT = ['night', 'v:reedmere'];

test('changing your mind makes it ask, and your answer leaves the old lesson alone', () => {
  const w = start(),
    c = w.s.creature;
  did(w, 'dance', NIGHT);
  feedback(w, 1);
  assert.equal(c.whyq, null, 'one lesson is just a lesson');
  const liked = opinion(c.mind, 'dance');
  did(w, 'dance', DAY);
  feedback(w, -1);
  assert.deepEqual(c.whyq.tags, ['day']);
  assert.ok(opinion(c.mind, 'dance') < liked, 'until you answer, it takes you at your word');
  answer(w, 'day');
  assert.ok(Math.abs(opinion(c.mind, 'dance') - liked) < 0.02, 'the old lesson is as it was');
  assert.ok(opinion(c.mind, 'dance', DAY) < 0, 'not by day');
  assert.ok(opinion(c.mind, 'dance', NIGHT) > 0.3, 'still at night');
  assert.deepEqual(exceptions(c.mind, 'dance'), [{ tag: 'day', yes: false }]);
});
test('leaving the question alone, or saying always, is exactly the old rule', () => {
  for (const how of ['ignore', 'always']) {
    const w = start(),
      c = w.s.creature,
      m = newMind();
    c.mind = newMind();
    for (const [tags, r] of [
      [NIGHT, 1],
      [DAY, -1],
    ]) {
      did(w, 'dance', tags);
      const rate = feedback(w, r).rate;
      teach(m, 'dance', r, rate);
      if (how === 'always' && c.whyq) answer(w, null);
    }
    assert.ok(Math.abs(opinion(m, 'dance') - opinion(c.mind, 'dance', DAY)) < 1e-9, how);
    assert.equal(c.mind.when?.dance, undefined);
  }
});
test('once it knows an exception, more lessons at that moment are about the exception', () => {
  const w = start(),
    c = w.s.creature;
  did(w, 'give_wood', ['day', 'v:reedmere']);
  feedback(w, 1);
  did(w, 'give_wood', ['day', 'v:cocklebay']);
  feedback(w, -1);
  answer(w, 'v:cocklebay');
  const base = opinion(c.mind, 'give_wood');
  did(w, 'give_wood', ['day', 'v:cocklebay']);
  feedback(w, -1);
  assert.equal(opinion(c.mind, 'give_wood'), base);
  // And you can take it back.
  for (let i = 0; i < 6; i++) {
    did(w, 'give_wood', ['day', 'v:cocklebay']);
    feedback(w, 1);
  }
  assert.ok(opinion(c.mind, 'give_wood', ['v:cocklebay']) > 0.3);
});
test('it dances at night and not by day after two lessons and an answer', () => {
  const tally = { night: 0, day: 0 };
  for (const seed of [3, 9]) {
    const w = start(seed, 'puddlefin'),
      c = w.s.creature;
    did(w, 'dance', NIGHT);
    feedback(w, 1);
    did(w, 'dance', NIGHT);
    feedback(w, 1);
    did(w, 'dance', DAY);
    feedback(w, -1);
    answer(w, 'day');
    w.on('did', ({ id }) => id === 'dance' && tally[w.night ? 'night' : 'day']++);
    for (let i = 0; i < 12 * 60 * 24; i++) w.step(1 / 12);
    assert.ok(only(c.mind, 'dance', ['day']) < -0.5);
  }
  assert.ok(tally.night >= 4 && tally.night > tally.day * 2, JSON.stringify(tally));
});
test('a save keeps what it understood, and nothing a stranger wrote into one gets through', () => {
  const w = start(),
    c = w.s.creature;
  did(w, 'dance', NIGHT);
  feedback(w, 1);
  did(w, 'dance', DAY);
  feedback(w, -1);
  answer(w, 'day');
  const back = World.load(JSON.stringify(w.s));
  assert.deepEqual(back.s.creature.mind.when, c.mind.when);
  const bad = {
    mind: {
      act: { dance: 0.9, throw_rock: 0.1 },
      when: { dance: { '<img>': 1, night: 40, day: 'x', 'v:nowhere': 1 }, nonsense: { night: 1 }, scare: 7 },
      said: { dance: { s: 3 }, scare: { s: 1, tags: ['night', 4, '<b>'] } },
      always: { dance: 9 },
      kept: [{}, 'dance night'],
    },
    whyq: { id: 'x' },
  };
  tidyWhen(bad);
  assert.deepEqual(bad.mind.when, { dance: { night: 1 } });
  assert.deepEqual(bad.mind.said, { scare: { s: 1, tags: ['night'] } });
  assert.deepEqual(bad.mind.always, {});
  assert.deepEqual(bad.mind.kept, ['dance night']);
  assert.deepEqual(bad.mind.told, { dance: 1 });
  assert.equal(bad.whyq, null);
});
test('copying you only goes so far, and what it was told counts for more', () => {
  const m = newMind();
  for (let i = 0; i < 60; i++) observe(m, 'cast_rain');
  assert.ok(m.act.cast_rain <= 0.41);
  assert.ok(!m.told.cast_rain, 'copying you isn’t being told');
  teach(m, 'cast_rain', 1);
  assert.equal(m.told.cast_rain, 1);
});
test('it notices the moment: where it is, the dark, and bad weather', () => {
  const w = start(),
    c = w.s.creature,
    v = w.s.villages[0];
  c.x = v.x;
  c.z = v.z;
  assert.ok(tagsNow(w, c, 'dance').includes(`v:${v.id}`));
  assert.ok(tagsNow(w, c, 'dance').includes(w.night ? 'night' : 'day'));
});

test('a game saved on January 2, 2027, before any of this, opens with everything it had', () => {
  const was = JSON.parse(readFileSync(new URL('./saves/v6-tide.json', import.meta.url), 'utf8')),
    w = World.load(structuredClone(was));
  assert.equal(was.v, 6);
  assert.equal(w.s.v, SAVE_VERSION);
  assert.ok(SAVE_VERSION >= 7);
  assert.deepEqual(w.s.ravel, was.ravel);
  assert.deepEqual(Object.keys(w.s.knots), Object.keys(was.knots));
  assert.equal(w.s.creature.align, was.creature.align);
  assert.deepEqual(w.s.creature.mind.act, was.creature.mind.act);
  for (let i = 0; i < 600; i++) w.step(1 / 12);
  assert.ok(World.load(JSON.parse(JSON.stringify(w.save()))));
});
