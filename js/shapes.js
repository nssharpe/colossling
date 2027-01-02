// Glyph outlines, shared by the stones, the buttons and the recognizer. 0..1, y down.
// Every one has to be a single line that never goes back over itself: people draw those in any order, and then they can't be read.
const ring = (n, f) => [...Array(n)].map((_, i) => f(i / (n - 1)));
const arc = (cx, cy, rx, ry, a0, a1, n) =>
  ring(n, (t) => {
    const a = a0 + (a1 - a0) * t;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
export const SHAPES = {
  circle: ring(33, (t) => [0.5 + 0.42 * Math.sin(t * 6.283), 0.5 - 0.42 * Math.cos(t * 6.283)]),
  wave: ring(33, (t) => [0.06 + 0.88 * t, 0.5 - 0.26 * Math.sin(t * 12.566)]),
  heart: ring(41, (t) => {
    const a = t * 6.283;
    return [
      0.5 + 0.026 * 16 * Math.sin(a) ** 3,
      0.46 - 0.027 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)),
    ];
  }),
  triangle: [
    [0.5, 0.1],
    [0.92, 0.86],
    [0.08, 0.86],
    [0.5, 0.1],
  ],
  spiral: ring(61, (t) => {
    const a = t * 6.283 * 2.4,
      r = 0.03 + 0.41 * t;
    return [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)];
  }),
  zigzag: [
    [0.14, 0.12],
    [0.86, 0.12],
    [0.14, 0.88],
    [0.86, 0.88],
  ],
  arch: [[0.12, 0.92], ...arc(0.5, 0.5, 0.38, 0.42, Math.PI, 6.2832, 21), [0.88, 0.92]],
  eight: ring(41, (t) => {
    const a = t * 6.2832;
    return [0.5 + 0.47 * Math.sin(a), 0.5 + 0.25 * Math.sin(2 * a)];
  }),
  star: ring(6, (t) => {
    const a = -Math.PI / 2 + t * 12.5664;
    return [0.5 + 0.48 * Math.cos(a), 0.52 + 0.48 * Math.sin(a)];
  }),
  icicles: [
    [0.05, 0.1],
    [0.28, 0.9],
    [0.5, 0.1],
    [0.72, 0.9],
    [0.95, 0.1],
  ],
  flower: ring(61, (t) => {
    const a = t * 6.2832,
      r = 0.48 * Math.abs(Math.sin(2 * a)) ** 0.8;
    return [0.5 + r * Math.cos(a + 0.7854), 0.5 + r * Math.sin(a + 0.7854)];
  }),
  crescent: [
    ...arc(0.52, 0.5, 0.44, 0.44, -0.9, -5.3832, 30),
    ...arc(0.78, 0.5, 0.4, 0.36, 1.9, 4.3832, 18),
    [0.79, 0.155],
  ],
  arrow: [
    [0.5, 0.97],
    [0.5, 0.45],
    [0.1, 0.45],
    [0.5, 0.04],
    [0.9, 0.45],
    [0.5, 0.45],
  ],
  hat: [
    [0.02, 0.85],
    [0.3, 0.85],
    [0.3, 0.15],
    [0.7, 0.15],
    [0.7, 0.85],
    [0.98, 0.85],
  ],
  vee: [
    [0.06, 0.12],
    [0.5, 0.88],
    [0.94, 0.12],
  ],
  hourglass: [
    [0.12, 0.1],
    [0.88, 0.1],
    [0.12, 0.9],
    [0.88, 0.9],
    [0.12, 0.1],
  ],
  crown: [
    [0.06, 0.9],
    [0.06, 0.12],
    [0.3, 0.55],
    [0.5, 0.08],
    [0.7, 0.55],
    [0.94, 0.12],
    [0.94, 0.9],
    [0.06, 0.9],
  ],
  steps: [
    [0.04, 0.1],
    [0.35, 0.1],
    [0.35, 0.5],
    [0.65, 0.5],
    [0.65, 0.9],
    [0.96, 0.9],
  ],
};

// ---- reading a drawn shape ---------------------------------------------------------------------
const PTS = 48;
// Frost was a snowflake and Mighty an open arrow until the end of 2026. Anybody used to those can still draw them, in any order.
const HUB = [0.5, 0.5],
  UP = [0.5, 0.03],
  LOW = [0.08, 0.8],
  FAR = [0.92, 0.8],
  TIP = [0.5, 0.04],
  LEFT = [0.14, 0.42],
  RIGHT = [0.86, 0.42],
  FOOT = [0.5, 0.97];
export const OLD = {
  icicles: [
    [HUB, UP, HUB, FAR, HUB, LOW],
    [UP, HUB, FAR, HUB, LOW],
    [LOW, HUB, UP, HUB, FAR],
  ],
  arrow: [
    [FOOT, TIP, LEFT, TIP, RIGHT],
    [LEFT, TIP, RIGHT, TIP, FOOT],
    [LEFT, TIP, FOOT, TIP, RIGHT],
  ],
};
function resample(pts, n = PTS) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  if (!len) return null;
  const step = len / (n - 1),
    out = [pts[0]];
  let acc = 0,
    prev = pts[0];
  for (let i = 1; i < pts.length && out.length < n;) {
    const d = Math.hypot(pts[i][0] - prev[0], pts[i][1] - prev[1]);
    if (acc + d >= step && d > 0) {
      const t = (step - acc) / d;
      prev = [prev[0] + (pts[i][0] - prev[0]) * t, prev[1] + (pts[i][1] - prev[1]) * t];
      out.push(prev);
      acc = 0;
    } else {
      acc += d;
      prev = pts[i];
      i++;
    }
  }
  while (out.length < n) out.push(pts[pts.length - 1]);
  return out;
}
function normalize(pts, turn = 0) {
  const n = pts.length,
    c = Math.cos(turn),
    s = Math.sin(turn);
  let mx = 0,
    my = 0;
  for (const p of pts) {
    mx += p[0] / n;
    my += p[1] / n;
  }
  const q = pts.map(([x, y]) => [(x - mx) * c - (y - my) * s, (x - mx) * s + (y - my) * c]);
  const xs = q.map((p) => p[0]),
    ys = q.map((p) => p[1]),
    k = 1 / (Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1);
  return q.map(([x, y]) => [x * k, y * k]);
}
const mirror = (p) => p.map(([x, y]) => [1 - x, y]);
const waveOf = (humps, tall) => ring(41, (t) => [t, 0.5 - tall * Math.sin(t * 6.283 * humps)]);
const FORMS = [],
  CLOSED = new Set(['eight', 'star', 'flower', 'crescent', 'hourglass', 'crown']);
for (const [name, list, closed] of [
  ...[
    'arch',
    'eight',
    'star',
    'icicles',
    'flower',
    'crescent',
    'arrow',
    'hat',
    'vee',
    'hourglass',
    'crown',
    'steps',
  ].map((n) => [n, [SHAPES[n], ...(OLD[n] || [])], CLOSED.has(n)]),
  ['circle', [SHAPES.circle], true],
  ['heart', [SHAPES.heart], true],
  ['triangle', [SHAPES.triangle], true],
  [
    'wave',
    [
      SHAPES.wave,
      waveOf(2, 0.12),
      waveOf(1.5, 0.2),
      waveOf(1.5, 0.12),
      waveOf(2.5, 0.14),
      waveOf(3, 0.12),
      waveOf(1, 0.2),
      waveOf(1, 0.12),
    ],
    false,
  ],
  [
    'spiral',
    [1.6, 2, 2.4, 2.8, 3.3].flatMap((turns) =>
      [...Array(12)]
        .map((_, i) => i * 0.5236)
        .map((start) =>
          ring(61, (t) => {
            const a = start + t * 6.283 * turns,
              r = 0.03 + 0.41 * t;
            return [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)];
          }),
        ),
    ),
    false,
  ],
  [
    'zigzag',
    [
      SHAPES.zigzag,
      [
        [0.2, 0.05],
        [0.8, 0.05],
        [0.2, 0.95],
        [0.8, 0.95],
      ],
      [
        [0.7, 0],
        [0.25, 0.5],
        [0.75, 0.5],
        [0.3, 1],
      ],
      [
        [0.12, 0.9],
        [0.12, 0.1],
        [0.88, 0.9],
        [0.88, 0.1],
      ],
    ],
    false,
  ],
])
  for (const base of list)
    for (const v of [base, mirror(base)])
      for (const w of [v, [...v].reverse()]) {
        const r = resample(w);
        if (closed)
          for (let k = 0; k < PTS - 1; k += 3) {
            const loop = r.slice(0, -1);
            FORMS.push({ name, p: normalize([...loop.slice(k), ...loop.slice(0, k + 1)]) });
          }
        else FORMS.push({ name, p: normalize(r) });
      }
// Returns { name, score } (score 0..1), or null when it isn't close to anything. With `known`, a set of
// names, only those are considered, so a beginner's wobbly circle is never mistaken for a miracle they haven't met.
export function readShape(points, known = null) {
  if (points.length < 6) return null;
  const r = resample(points);
  if (!r) return null;
  // Too flat to be any shape, however it's tilted.
  let mx = 0,
    my = 0;
  for (const p of r) {
    mx += p[0] / PTS;
    my += p[1] / PTS;
  }
  let xx = 0,
    yy = 0,
    xy = 0;
  for (const p of r) {
    xx += (p[0] - mx) ** 2;
    yy += (p[1] - my) ** 2;
    xy += (p[0] - mx) * (p[1] - my);
  }
  const mid = (xx + yy) / 2,
    off = Math.hypot((xx - yy) / 2, xy);
  if ((mid - off) / (mid + off) < 0.012) return null;
  const best = {};
  for (const turn of [-0.3, -0.15, 0, 0.15, 0.3]) {
    const p = normalize(r, turn);
    for (const f of FORMS) {
      if (known && !known.has(f.name)) continue;
      let d = 0;
      const stop = Math.min(best[f.name] ?? 9, 0.3) * PTS;
      for (let i = 0; i < PTS && d < stop; i++) d += Math.hypot(p[i][0] - f.p[i][0], p[i][1] - f.p[i][1]);
      d /= PTS;
      if (!(best[f.name] <= d)) best[f.name] = d;
    }
  }
  const [name, d] = Object.entries(best).sort((a, b) => a[1] - b[1])[0] || [null, 1];
  return d < 0.17 ? { name, score: 1 - d / 0.17 } : null;
}
