import test from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, OLD, readShape } from '../js/shapes.js';
import { makeRng } from '../js/util.js';

// A wobbly hand: dense points, noise, stretching, tilt, either direction, unfinished ends.
function draw(shape, r) {
  const src = SHAPES[shape],
    pts = [],
    tilt = r.range(-0.2, 0.2),
    sx = r.range(0.8, 1.25),
    size = r.range(80, 500),
    rev = r() < 0.5;
  for (let i = 1; i < src.length; i++)
    for (let k = 0; k < 8; k++) {
      const t = k / 8;
      pts.push([src[i - 1][0] + (src[i][0] - src[i - 1][0]) * t, src[i - 1][1] + (src[i][1] - src[i - 1][1]) * t]);
    }
  const cut = pts.slice(0, Math.floor(pts.length * r.range(0.94, 1)));
  if (rev) cut.reverse();
  let nx = 0,
    ny = 0;
  return cut.map(([x, y]) => {
    nx = nx * 0.8 + r.range(-0.012, 0.012);
    ny = ny * 0.8 + r.range(-0.012, 0.012);
    const a = (x + nx) * sx * size,
      b = (y + ny) * size;
    return [a * Math.cos(tilt) - b * Math.sin(tilt), a * Math.sin(tilt) + b * Math.cos(tilt)];
  });
}
for (const shape of Object.keys(SHAPES))
  test(`reads a wobbly ${shape}`, () => {
    const r = makeRng(3),
      got = {};
    for (let i = 0; i < 80; i++) {
      const s = readShape(draw(shape, r));
      got[s ? s.name : 'none'] = (got[s ? s.name : 'none'] || 0) + 1;
    }
    assert.ok((got[shape] || 0) >= 74, JSON.stringify(got));
  });
// A child's hand: corners in slightly the wrong place and rounded off, squashed or stretched, and not quite finished.
function sloppy(src, r) {
  const at = src.length < 12 ? src.map(([x, y]) => [x + r.range(-0.07, 0.07), y + r.range(-0.07, 0.07)]) : src,
    out = [],
    a = r.range(0, 6),
    b = r.range(0, 6),
    wob = r.range(0.01, 0.03);
  for (let i = 1; i < at.length; i++) {
    const n = Math.max(1, Math.round(Math.hypot(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1]) * 40));
    for (let k = 0; k < n; k++) {
      const x = at[i - 1][0] + ((at[i][0] - at[i - 1][0]) * k) / n,
        y = at[i - 1][1] + ((at[i][1] - at[i - 1][1]) * k) / n;
      out.push([x + wob * Math.sin(y * 9 + a), y + wob * Math.sin(x * 9 + b)]);
    }
  }
  const w = Math.round(r.range(0, 3)),
    soft = out.map((_, i) => {
      const near = out.slice(Math.max(0, i - w), i + w + 1);
      return [0, 1].map((k) => near.reduce((n, p) => n + p[k], 0) / near.length);
    }),
    cut = soft.slice(Math.floor(soft.length * r.range(0, 0.03)), Math.ceil(soft.length * r.range(0.93, 1)));
  if (r() < 0.3) cut.reverse();
  const sx = r.range(0.72, 1.38),
    t = r.range(-0.22, 0.22),
    size = r.range(120, 420);
  return cut.map(([x, y]) => [
    (x * sx * Math.cos(t) - y * Math.sin(t)) * size,
    (x * sx * Math.sin(t) + y * Math.cos(t)) * size,
  ]);
}
test('every shape is read from a sloppy hand, and never taken for another miracle', () => {
  for (const shape of Object.keys(SHAPES)) {
    const r = makeRng(5),
      got = {};
    for (let i = 0; i < 50; i++) {
      const s = readShape(sloppy(SHAPES[shape], r));
      got[s?.name || 'none'] = (got[s?.name || 'none'] || 0) + 1;
    }
    assert.ok((got[shape] || 0) >= 46, `${shape} ${JSON.stringify(got)}`);
  }
});
// Frost was a snowflake: three spokes, each drawn out and back. It was read one time in three, because people draw the spokes in any order.
test('no shape makes you go back over your own line', () => {
  for (const [name, p] of Object.entries(SHAPES))
    for (let i = 1; i < p.length - 1; i++) {
      const [ax, ay] = [p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]],
        [bx, by] = [p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]],
        cos = (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1);
      assert.ok(cos > -0.99, `${name} doubles back at ${i}`);
    }
});
test('the snowflake and the open arrow still work for anybody used to them', () => {
  for (const [shape, ways] of Object.entries(OLD))
    for (const way of ways) {
      const r = makeRng(9);
      let n = 0;
      for (let i = 0; i < 20; i++) if (readShape(sloppy(way, r))?.name === shape) n++;
      assert.ok(n >= 17, `${shape} ${n}`);
    }
});
test('a scribble or a straight line is not a miracle', () => {
  assert.equal(readShape([...Array(30)].map((_, i) => [i * 5, i * 0.4])), null);
  assert.equal(
    readShape([
      [1, 1],
      [2, 2],
    ]),
    null,
  );
});
