// The real js/audio.js, playing to a pretend loudspeaker (tests/lib/earlab.js). One test per mistake found in review.
import test from 'node:test';
import assert from 'node:assert/strict';
import { earlab } from './lib/earlab.js';
import { kindOf, keyOf, TUNES } from '../js/sound/score.js';

const L = earlab(),
  audio = await import('../js/audio.js'),
  M = audio.mood;
Object.assign(M, { place: '', isle: 'home' });
audio.setEar((x) => ({ pan: 0, d: Math.abs(x) }));
audio.wake();
await L.run(4);
const heard = async (f) => {
  const back = { ...M };
  Object.assign(M, { music: false, quiet: 1 });
  await L.run(6);
  const k = L.starts.length;
  f();
  await L.run(0.5);
  const out = L.starts.slice(k);
  Object.assign(M, back);
  return out;
};
const duckOf = () => L.params.find((n) => n.kind === 'Gain' && n.gain.ev.some((e) => e[2] === 0.08)).gain;

test('indoors and on the title, the music is theirs, whatever is going on outside', () => {
  for (const o of [{ giant: 1 }, { quiet: 1 }, { fight: 1 }]) {
    assert.equal(kindOf({ ...o, place: 'knots' }), 'deep');
    assert.equal(kindOf({ ...o, place: 'room' }), 'box');
    assert.equal(kindOf({ ...o, place: 'dream' }), 'dream');
    assert.equal(kindOf({ ...o, place: 'title' }), 'box');
  }
  assert.equal(kindOf({ giant: 1, place: '' }), 'fight');
  assert.equal(kindOf({ giant: 1, quiet: 1, place: '' }), 'hush');
});
test('jingles are in the key of the music around them', () => {
  assert.notDeepEqual(
    keyOf({ place: 'knots', isle: 'gloam', align: 0 }),
    keyOf({ place: '', isle: 'gloam', align: 0 }),
  );
  assert.equal(
    keyOf({ place: 'knots', isle: 'gloam', align: 0 }).key,
    keyOf({ place: 'knots', isle: 'home', align: 0 }).key,
  );
  assert.equal(keyOf({ place: 'room', isle: 'sand', align: 0 }).key, TUNES.home.key);
});
test('a new island starts its tune at the beginning, wherever the last one had got to', async () => {
  for (const wait of [30, 75, 118]) {
    M.isle = 'home';
    await L.run(wait);
    M.isle = 'snow';
    await L.run(0.5);
    const n = L.starts.length;
    await L.run(6);
    assert.ok(L.starts.length - n > 20, `only ${L.starts.length - n} notes after ${wait} s`);
  }
  M.isle = 'home';
});
test('somebody speaking doesn’t bring the music back in the middle of a giant’s song', async () => {
  await L.run(20);
  audio.sing(6);
  const t = L.t;
  await L.run(2);
  audio.babble('p', 40);
  await L.run(0.5);
  for (let s = 3; s < 13; s++) assert.ok(duckOf().at(t + s) < 0.35, `back up at ${s} s`);
  await L.run(20);
  assert.ok(duckOf().at(L.t) > 0.95);
});
test('giants and rivals have voices of their own', async () => {
  Object.assign(M, { species: 'gloamhare', size: 1 });
  const [mine] = await heard(() => audio.play('roar')),
    [giant] = await heard(() => audio.play('roar', { as: { species: 'kettleback', size: 9 } }));
  assert.ok(giant.playbackRate.v < mine.playbackRate.v * 0.5);
});
test('a jingle a long way off is quieter than one close by', async () => {
  const near = await heard(() => audio.play('store', { x: 10, z: 0 })),
    far = await heard(() => audio.play('store', { x: 120, z: 0 }));
  assert.ok(near.length && L.loud(far[0]) < L.loud(near[0]) * 0.5);
});
test('a far-off sound doesn’t swallow a near one of the same name', async () => {
  assert.equal(
    (
      await heard(() => {
        audio.play('thud', { x: 200, z: 0 });
        audio.play('thud', { x: 5, z: 0 });
      })
    ).length,
    2,
  );
  assert.equal(
    (
      await heard(() => {
        audio.play('thud', { x: 5, z: 0 });
        audio.play('thud', { x: 5, z: 0 });
      })
    ).length,
    1,
  );
});
test('if the worker goes quiet, the game makes its own sounds', async () => {
  L.sulk = true;
  M.isle = 'gloam';
  M.align = -1;
  await L.run(14);
  assert.equal(audio._state().worker, false);
  assert.ok(L.workers[0].dead);
  const n = audio._state().kept;
  await new Promise((r) => setTimeout(r, 900));
  assert.ok(audio._state().kept > n, 'nothing more arrived');
});
