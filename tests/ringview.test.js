// What the rings grow into, as it's drawn: that there is some of it for everybody, that it fits, and that it comes in gently.
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { KIND_IDS } from '../js/sim/rings.js';

const root = `${import.meta.dirname}/../`.replaceAll('\\', '/');
// Just enough of a page for the glow's little picture.
globalThis.document ||= {
  createElement: () => ({
    getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true }),
  }),
};
const { outputFiles } = await build({
    stdin: { contents: `export { CreatureView, SPEC } from './js/view/creatureView.js'`, resolveDir: root },
    bundle: true,
    format: 'esm',
    write: false,
    alias: { three: `${root}vendor/three.module.js` },
  }),
  { CreatureView, SPEC } = await import(
    `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
  ),
  SPECIES = Object.keys(SPEC),
  creature = (align, rings, more) => ({
    ...{
      size: 6,
      fat: 0.25,
      wear: null,
      str: 0.2,
      anim: 'idle',
      animT: 0,
      move: 0,
      sad: 0,
      glad: 0,
      energy: 1,
      hunger: 0.2,
    },
    ...{ align, rings: [...rings] },
    ...more,
  }),
  everything = 'twbhs'.repeat(8),
  // How big each piece is, by what it belongs to: 't2' or 't2+1' for one that waited for another ring.
  showing = (v) => {
    const out = {};
    v.rings.parts.forEach((p, i) => {
      const k = p.kind + p.stage + (p.step ? `+${p.step}` : '');
      out[k] = Math.max(out[k] || 0, v.rings.grown(i));
    });
    return out;
  };

test('every kind grows four things on everybody, kind, wicked or in between, and nothing is out of place', () => {
  for (const sp of SPECIES) {
    const v = new CreatureView(sp);
    for (const align of [-1, 0, 1]) {
      v.a = align;
      for (const k of KIND_IDS) {
        v.still = true;
        v.update(creature(align, k.repeat(40)), 1 / 20);
        const got = showing(v);
        for (let stage = 1; stage <= 4; stage++) assert.ok(got[k + stage] > 0.5, `${sp} ${align} ${k}${stage}`);
        assert.ok(got.all1 > 0.5, `${sp} ${align} has its star`);
      }
    }
    const g = v.rings.mesh.geometry;
    for (const at of ['position', 'normal', 'skinWeight'])
      assert.ok(g.attributes[at].array.every(Number.isFinite), `${sp} ${at}`);
    const box = (g.computeBoundingBox(), g.boundingBox);
    assert.ok(box.max.y < 4.5 && box.min.y > -0.6 && box.max.x < 2.6 && box.min.x > -2.6, `${sp} keeps it all nearby`);
    v.dispose();
  }
});
test('there is room for every piece at once, and only three more things to draw', () => {
  for (const sp of SPECIES) {
    const v = new CreatureView(sp),
      count = () => {
        let n = 0;
        v.group.traverseVisible((o) => o.isMesh && (n += o.castShadow ? 2 : 1));
        return n;
      };
    v.still = true;
    v.a = 1;
    for (let i = 0; i < 3; i++) v.update(creature(1, ''), 1 / 20);
    const bare = count();
    v.update(creature(1, everything), 1 / 20);
    assert.ok(count() - bare <= 3, `${sp}: ${count() - bare}`);
    v.dispose();
  }
});
test('a new piece comes up from nothing, goes a little too far, and settles; a picture shows it all at once', () => {
  const v = new CreatureView('brambuck');
  v.a = 0;
  v.update(creature(0, 't'), 1 / 30);
  v.update(creature(0, 't'), 1 / 30);
  assert.ok(!v.rings.any);
  const sizes = [];
  for (let i = 0; i < 180; i++) {
    v.update(creature(0, 'tt'), 1 / 30);
    sizes.push(showing(v).t1);
  }
  assert.ok(sizes[0] < 0.2, `${sizes[0]}`);
  assert.ok(Math.max(...sizes) > sizes.at(-1) * 1.04);
  assert.ok(Math.abs(sizes.at(-1) - 1) < 0.05);
  // Coming back to a game, or sitting for a portrait, nothing is seen to grow.
  const w = new CreatureView('brambuck');
  w.a = 0;
  w.update(creature(0, 'tttt'), 1 / 30);
  assert.ok(showing(w).t2 > 0.95);
  v.dispose();
  w.dispose();
});
test('nearly every ring of a kind brings something that wasn’t there before', () => {
  const v = new CreatureView('owlmoth');
  v.a = 0;
  v.still = true;
  for (const k of KIND_IDS) {
    let was = 0,
      dull = 0;
    for (let n = 2; n <= 7; n++) {
      v.update(creature(0, k.repeat(n)), 1 / 20);
      const now = Object.values(showing(v)).filter((x) => x > 0.01).length;
      if (now <= was) dull++;
      was = now;
    }
    assert.ok(dull <= 2, `${k}: ${dull}`);
  }
  v.dispose();
});
test('a hat, a basket or a cape is never grown through', () => {
  const v = new CreatureView('brambuck');
  v.a = 1;
  v.still = true;
  const on = (wear) => (v.update(creature(1, everything, { wear }), 1 / 20), showing(v));
  assert.ok(on(null).h1 > 0.9);
  assert.equal(on({ head: 'sunhat' }).h1, 0);
  assert.ok(on({ head: 'sunhat' }).t2 < 0.7, 'the tree ducks under the brim');
  assert.equal(on({ back: 'basket' }).t2, 0);
  assert.equal(on({ back: 'cape' }).h3 || 0, 0);
  v.dispose();
});
