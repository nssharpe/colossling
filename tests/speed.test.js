// The parts that keep the game quick: sculpting, drawing less, and looking sharp on a slow computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';

const root = `${import.meta.dirname}/../`.replaceAll('\\', '/'),
  // The drawing code finds three.js by an address only the page knows, so it's packed first.
  packed = await build({
    entryPoints: [`${root}js/view/sculpt.js`],
    bundle: true,
    format: 'esm',
    write: false,
    alias: { three: `${root}vendor/three.module.js` },
  }),
  { sculpt, sculptSlowly } = await import(
    `data:text/javascript;base64,${Buffer.from(packed.outputFiles[0].contents).toString('base64')}`
  );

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
