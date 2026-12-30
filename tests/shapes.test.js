import test from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, readShape } from '../js/shapes.js';
import { makeRng } from '../js/util.js';

// A wobbly hand: dense points, noise, stretching, tilt, either direction, unfinished ends.
function draw(shape, r) {
  const src = SHAPES[shape], pts = [], tilt = r.range(-0.2, 0.2), sx = r.range(0.8, 1.25), size = r.range(80, 500), rev = r() < 0.5;
  for (let i = 1; i < src.length; i++) for (let k = 0; k < 8; k++) { const t = k / 8; pts.push([src[i - 1][0] + (src[i][0] - src[i - 1][0]) * t, src[i - 1][1] + (src[i][1] - src[i - 1][1]) * t]); }
  const cut = pts.slice(0, Math.floor(pts.length * r.range(0.94, 1)));
  if (rev) cut.reverse();
  let nx = 0, ny = 0;
  return cut.map(([x, y]) => { nx = nx * 0.8 + r.range(-0.012, 0.012); ny = ny * 0.8 + r.range(-0.012, 0.012); const a = (x + nx) * sx * size, b = (y + ny) * size; return [a * Math.cos(tilt) - b * Math.sin(tilt), a * Math.sin(tilt) + b * Math.cos(tilt)]; });
}
for (const shape of Object.keys(SHAPES)) test(`reads a wobbly ${shape}`, () => {
  const r = makeRng(3), got = {}; for (let i = 0; i < 80; i++) { const s = readShape(draw(shape, r)); got[s ? s.name : 'none'] = (got[s ? s.name : 'none'] || 0) + 1; }
  assert.ok((got[shape] || 0) >= 74, JSON.stringify(got));
});
test('a scribble or a straight line is not a miracle', () => {
  assert.equal(readShape([...Array(30)].map((_, i) => [i * 5, i * 0.4])), null);
  assert.equal(readShape([[1, 1], [2, 2]]), null);
});
