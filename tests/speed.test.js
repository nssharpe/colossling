// The parts that keep the game quick: sculpting, drawing less, and looking sharp on a slow computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { Sharp, STEPS } from '../js/sharp.js';

const root = `${import.meta.dirname}/../`.replaceAll('\\', '/'),
  // The drawing code finds three.js by an address only the page knows, so it's packed first.
  pack = async (contents) => {
    const { outputFiles } = await build({
      stdin: { contents, resolveDir: root },
      bundle: true,
      format: 'esm',
      write: false,
      alias: { three: `${root}vendor/three.module.js` },
    });
    return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
  },
  { sculpt, sculptSlowly } = await pack(`export * from './js/view/sculpt.js'`);

const BLOBS = [
    { bone: 0, tone: 0, a: [0, 0, 0], r: [0.5, 0.3, 0.2] },
    { bone: 1, tone: 1, a: [0.3, 0.2, 0], b: [0.9, 0.5, 0.1], r: 0.2, r2: 0.05, melt: 0.05 },
    { bone: 2, tone: 2, a: [-0.4, 0.3, 0.1], r: 0.25 },
  ],
  sum = (g) => {
    const h = createHash('sha1');
    for (const k of ['position', 'normal', 'aTone', 'skinWeight'])
      h.update(Float32Array.from(g.attributes[k].array, (x) => Math.round(x * 1e4)));
    return h.update(Uint32Array.from(g.index.array)).digest('hex');
  };
test('a body made a little at a time is the same as one made at once, and the page gets a turn in between', async () => {
  let turns = 0;
  const t = setInterval(() => turns++, 1),
    slow = await sculptSlowly(BLOBS, { cell: 0.03 }, 1);
  clearInterval(t);
  assert.equal(sum(slow), sum(sculpt(BLOBS, { cell: 0.03 })));
  assert.ok(turns > 2, `${turns}`);
});
// What the picture goes through: `parts` are [seconds, step => time for one picture]. Gives the steps it was at.
function looks(...parts) {
  const S = new Sharp(),
    out = [];
  let log = [[0, 0]];
  for (const [secs, f] of parts) {
    for (let t = 0; t < secs;) {
      const dt = f(S.q);
      t += dt;
      const q = S.frame(dt);
      if (q !== null) log.push([t, q]);
    }
    out.push({ end: S.q, steps: log.map((x) => x[1]), last: log.at(-1)?.[0] ?? 0 });
    log = [];
  }
  return out;
}
test('a picture held at 30, 50, 60 or 120 a second by the screen or the browser stays sharp', () => {
  for (const hz of [50, 60, 120]) assert.deepEqual(looks([600, () => 1 / hz])[0].steps, [0], `${hz}`);
  const [low, after] = looks([600, () => 1 / 30], [60, () => 1 / 60]);
  assert.equal(low.end, 0);
  assert.ok(low.last < 30 && low.steps.length < 8, `it tries once and gives up: ${low.steps} by ${low.last}`);
  assert.deepEqual(after.steps, []);
});
test('it comes back after a busy spell, on a 50 a second screen too', () => {
  for (const hz of [50, 60]) {
    const [, busy, later] = looks([20, () => 1 / hz], [8, () => 1 / 22], [90, () => 1 / hz]);
    assert.ok(busy.end > 0);
    assert.equal(later.end, 0, `${hz}`);
    assert.ok(later.last < 60, `${later.last}`);
  }
});
test('a slow processor keeps a sharp picture, and only the shadows go if that helps', () => {
  const [plain] = looks([300, () => 1 / 40]);
  assert.equal(plain.end, 0);
  assert.ok(plain.last < 30);
  const [shady] = looks([300, (q) => (q > 3 ? 1 / 47 : 1 / 38)]);
  assert.equal(STEPS[shady.end].size, 1);
  assert.equal(STEPS[shady.end].shadows, false);
});
test('a slow graphics chip finds the sharpest step it can manage, and doesn’t keep changing', () => {
  for (const enough of [1, 2, 3]) {
    const [found, later] = looks(
      [60, (q) => (q >= enough && q < 5 ? 1 / 60 : 1 / 33)],
      [900, (q) => (q >= enough && q < 5 ? 1 / 60 : 1 / 33)],
    );
    assert.equal(later.end, enough);
    assert.ok(found.steps.length < 8 && later.steps.length < 14, `${enough}: ${found.steps} then ${later.steps}`);
  }
  // One that can't manage 60 at any step, but does better the less there is to draw.
  assert.equal(looks([200, (q) => [0.06, 0.05, 0.042, 0.035, 0.029, 0.058][q]])[0].end, 4);
});
test('it draws every time while you play, thirty times a second on the title, and ten behind a card', async () => {
  const main = readFileSync(`${root}js/main.js`, 'utf8'),
    body = (name) => new RegExp(`\\n  ${name} \\{\\n([\\s\\S]*?)\\n  \\}\\n`).exec(main)[1],
    G = {
      ui: { home: {}, knots: {}, dream: {} },
      last: 0,
      stood: 0,
      drawn: 0,
      tune() {},
      tick: () => G.drawn++,
      gap: new Function(body('gap\\(\\)')),
      frame: new Function('performance', body('frame\\(\\)')),
    };
  Object.defineProperty(G, 'inside', { get: new Function(body('get inside\\(\\)')) });
  let now = 0;
  const seconds = (n, hz) => {
    G.drawn = 0;
    for (let i = 0; i < n * hz; i++) G.frame({ now: () => (now += 1000 / hz) });
    return G.drawn / n;
  };
  for (const hz of [60, 120]) {
    Object.assign(G, { playing: false, paused: false });
    assert.ok(Math.abs(seconds(10, hz) - 30) <= 1, 'the title');
    G.playing = true;
    assert.ok(seconds(10, hz) >= hz - 1, 'playing');
    G.paused = true;
    assert.ok(seconds(1, hz) >= hz - 1, 'while the view settles');
    seconds(1, hz);
    assert.ok(Math.abs(seconds(10, hz) - 10) <= 1, 'behind a card');
    G.ui.dream.on = true;
    assert.ok(seconds(10, hz) >= hz - 1, 'a dream holds the island still, but moves itself');
    G.ui.dream.on = false;
    G.paused = false;
    assert.ok(seconds(1, hz) >= hz - 1, 'playing again');
  }
});
test('colors remembered from the last time are the same colors, and each sort of shadow has a material of its own', async () => {
  const plain = await pack(`export * from 'three'`),
    quick = await pack(`export * from 'three'; import './js/view/quick.js'`),
    views = ['island', 'creatureView', 'titanView', 'handView']
      .map((f) => readFileSync(`${root}js/view/${f}.js`, 'utf8'))
      .join()
      .match(/#[0-9a-f]{3,6}\b/g);
  assert.ok(views.length > 200);
  for (const c of new Set([...views, 'tomato', 'rgb(10, 200, 30)', 'hsl(120, 50%, 40%)']))
    for (let i = 0; i < 2; i++)
      assert.deepEqual(new quick.Color('#123456').set(c).toArray(), new plain.Color(c).toArray(), c);
  const { InstancedMesh, SkinnedMesh, Mesh, Color, MeshDepthMaterial } = quick,
    a = new InstancedMesh(undefined, undefined, 2),
    b = new InstancedMesh(undefined, undefined, 2);
  b.setColorAt(0, new Color('red'));
  const kinds = [a, b, new SkinnedMesh()].map((m) => m.customDepthMaterial);
  assert.equal(new Set(kinds).size, 3);
  assert.ok(kinds.every((m) => m.isMeshDepthMaterial));
  assert.equal(new Mesh().customDepthMaterial, undefined);
  const mine = new MeshDepthMaterial();
  a.customDepthMaterial = mine;
  assert.equal(a.customDepthMaterial, mine, 'a giant still brings its own');
});
test('shaders that can be used again are kept once, and those that never could be are let go', async () => {
  const { keepShaders } = await pack(`export * from './js/view/quick.js'`),
    ours = { cacheKey: '12,13,highp', usedTimes: 1 },
    theirs = { cacheKey: 'physical,STANDARD,,highp', usedTimes: 1 },
    r = { info: { programs: [ours, theirs] } };
  for (let i = 0; i < 3; i++) keepShaders(r);
  assert.deepEqual([ours.usedTimes, theirs.usedTimes], [1, 2]);
});
