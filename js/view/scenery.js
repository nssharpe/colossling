// Plants, homes, village buildings and small finds for the six far islands. Same idea as models.js:
// each is one merged mesh with painted corners. The land material only draws
// front faces and has no glow of its own, so thin leaves get two sides and lights use colors above 1.
import * as THREE from 'three';
import { merge, lump } from './models.js';
import { makeRng, lerp, clamp } from '../util.js';

// ---- small shape kit, also used by titanView.js ------------------------------------------------
export const at = (g, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => {
  g.scale(sx, sy, sz);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
};
export const ball = (w = 10, h = 7) => new THREE.SphereGeometry(1, w, h);
export const lathe = (pts, seg = 14, a0 = 0, a1 = Math.PI * 2) =>
  new THREE.LatheGeometry(
    pts.map(([x, y]) => new THREE.Vector2(x, y)),
    seg,
    a0,
    a1,
  );
// Fresh normals, with no crease where a round shape's two edges meet.
function smooth(g) {
  g.computeVertexNormals();
  const L = g.type === 'LatheGeometry',
    B = g.type === 'SphereGeometry';
  if (!L && !B) return g;
  const { segments, points, widthSegments: w, heightSegments: h, phiLength } = g.parameters;
  if (phiLength < 6.28) return g;
  const n = g.attributes.normal,
    a = new THREE.Vector3(),
    join = (list) => {
      a.set(0, 0, 0);
      for (const i of list) {
        a.x += n.getX(i);
        a.y += n.getY(i);
        a.z += n.getZ(i);
      }
      a.normalize();
      for (const i of list) n.setXYZ(i, a.x, a.y, a.z);
    };
  if (L) for (let j = 0; j < points.length; j++) join([j, segments * points.length + j]);
  else {
    for (let j = 0; j <= h; j++) join([j * (w + 1), j * (w + 1) + w]);
    for (const j of [0, h]) join(Array.from({ length: w }, (_, i) => j * (w + 1) + i));
  }
  return g;
}
export { lump };
// Hard edges: every face gets its own corners.
export const flat = (g) => {
  const f = g.index ? g.toNonIndexed() : g;
  f.computeVertexNormals();
  return f;
};
// Move each point: fn(vector, i) changes it in place.
export function warp(g, fn, renormal = true) {
  const p = g.attributes.position,
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    fn(v, i);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return renormal ? smooth(g) : g;
}
// A tapered tube through points; r is a number, [r0, r1] or a function of 0..1. Capped at both ends.
export function tube(points, r, seg = 10, ring = 7) {
  const cv = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
    rad = typeof r === 'function' ? r : (t) => (Array.isArray(r) ? lerp(r[0], r[1], t) : r),
    g = new THREE.TubeGeometry(cv, seg, 1, ring),
    p = g.attributes.position,
    c = new THREE.Vector3(),
    P = [],
    I = [...g.index.array];
  for (let i = 0; i <= seg; i++) {
    cv.getPointAt(i / seg, c);
    const k = rad(i / seg);
    for (let j = 0; j <= ring; j++) {
      const n = i * (ring + 1) + j;
      P.push(c.x + (p.getX(n) - c.x) * k, c.y + (p.getY(n) - c.y) * k, c.z + (p.getZ(n) - c.z) * k);
    }
  }
  for (const e of [0, 1]) {
    cv.getPointAt(e, c);
    const m = P.length / 3,
      o = e * seg * (ring + 1);
    P.push(c.x, c.y, c.z);
    for (let j = 0; j < ring; j++) I.push(m, o + j + (e ? 0 : 1), o + j + (e ? 1 : 0));
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  o.setIndex(I);
  o.computeVertexNormals();
  return o;
}
// A cone that curls back as it rises.
export function spike(r, h, bend = 0.25, ring = 6, rows = 4) {
  const g = new THREE.ConeGeometry(r, h, ring, rows);
  g.translate(0, h / 2, 0);
  return warp(g, (v) => {
    const y = v.y / h;
    v.z -= bend * h * y * y;
  });
}
export const hex = (r, h, r2 = r, n = 6) => flat(new THREE.CylinderGeometry(r2, r, h, n).translate(0, h / 2, 0));
// Stand a shape (built along +y) on a point, facing along a direction.
const UP = new THREE.Vector3(0, 1, 0),
  qa = new THREE.Quaternion(),
  va = new THREE.Vector3();
export function stand(g, p, dir = [0, 1, 0], k = 1, spin = 0) {
  g.scale(k, k, k);
  if (spin) g.rotateY(spin);
  g.applyQuaternion(qa.setFromUnitVectors(UP, va.set(...dir).normalize()));
  g.translate(...p);
  return g;
}
// Bright enough to look lit under the plain land material, even at night.
export const hot = (c, k = 2.2) => new THREE.Color(c).multiplyScalar(k);
// A curved sheet from fn(u, v) => [x, y, z], one side only; flip turns it over.
export function sheet(nu, nv, fn, flip = false) {
  const P = [],
    I = [];
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      P.push(...fn(i / nu, j / nv));
      if (i < nu && j < nv) {
        const n = i * (nv + 1) + j;
        if (flip) I.push(n, n + 1, n + nv + 1, n + 1, n + nv + 2, n + nv + 1);
        else I.push(n, n + nv + 1, n + 1, n + 1, n + nv + 1, n + nv + 2);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

const TAU = Math.PI * 2,
  times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)),
  around = (n, fn, a0 = 0) =>
    times(n, (i) => {
      const a = a0 + (i / n) * TAU;
      return fn(Math.sin(a), Math.cos(a), i, a);
    }),
  both = (fn) => [1, -1].flatMap(fn);
const box = (w, h, d, x = 0, y = 0, z = 0, ry = 0) =>
    new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y + h / 2, z),
  rod = (r, h, n = 6, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n, 1).translate(0, h / 2, 0),
  gem = (r = 1) => new THREE.IcosahedronGeometry(r, 0),
  torus = (R, r, a = 5, b = 14, arc = TAU) => new THREE.TorusGeometry(R, r, a, b, arc);
const cone = (r, h, n = 4) => new THREE.ConeGeometry(r, h, n, 1, true).translate(0, h / 2, 0),
  crystal = (r, h, n = 5) =>
    flat(
      lathe(
        [
          [0.001, 0],
          [r * 0.85, 0],
          [r, h * 0.5],
          [r * 0.6, h * 0.86],
          [0.001, h],
        ],
        n,
      ),
    );
// Both sides of a sheet, the back in its own color.
const leaf = (nu, nv, fn, a, b, back = a, back2 = b) => [
  [sheet(nu, nv, fn), a, b],
  [sheet(nu, nv, fn, true), back, back2],
];
// A door shape, round at the top, d deep, standing on y with its back at z.
function archway(w, h, d, x = 0, y = 0, z = 0) {
  const s = new THREE.Shape(),
    r = w / 2;
  s.moveTo(-r, 0);
  s.lineTo(r, 0);
  s.lineTo(r, h - r);
  s.absarc(0, h - r, r, 0, Math.PI, false);
  s.lineTo(-r, 0);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 6 }).translate(x, y, z);
}
const door = (w, h, y, z, wood = '#6b4630', frame = '#9a7350', x = 0) => [
  [archway(w * 1.32, h * 1.16, 0.1, x, y, z), frame],
  [archway(w, h, 0.18, x, y, z), wood],
  [at(ball(6, 4), x + w * 0.28, y + h * 0.45, z + 0.2, 0.05), '#ffd873'],
];
const pane = (x, y, z, ry = 0, r = 0.2, sy = r) => [at(ball(9, 5), x, y, z, r, sy, 0.08, 0, ry), '#fff'];
// A fan-shaped shell standing on its hinge, ribs outward, a little dished.
const scallop = (r, a, b, n = 10) =>
  leaf(
    n,
    3,
    (u, v) => {
      const t = (u - 0.5) * 2.5,
        k = r * v * (1 + 0.07 * Math.cos(t * 12) * v);
      return [
        Math.sin(t) * k,
        Math.cos(t) * k + r * 0.02,
        r * 0.3 * Math.sin(v * 2.6) + 0.04 * r * v * Math.cos(t * 12),
      ];
    },
    a,
    b,
  );
const move = (parts, fn) =>
  parts.map(([g, ...c]) => {
    fn(g);
    return [g, ...c];
  });
const memo = {},
  keep = (k, make) => (memo[k] ||= make());

// ---- plants: three to an island, under 420 triangles each -----------------------------------------
const GROW = {
  ember: () => [
    // Cinderwood: burnt black, still smoldering at every twig
    [
      [
        tube(
          [
            [0, 0, 0],
            [0.14, 0.9, 0.05],
            [-0.08, 1.8, 0],
            [0.1, 2.75, 0.05],
          ],
          [0.27, 0.09],
          5,
          6,
        ),
        '#1e191d',
        '#54433f',
      ],
      ...[
        [0.4, 1.2, 1.0],
        [2.2, 1.5, 1.15],
        [3.9, 1.9, 0.85],
        [5.3, 1.35, 1.1],
        [1.3, 2.2, 0.7],
      ].flatMap(([a, y, l]) => {
        const s = Math.sin(a),
          c = Math.cos(a);
        return [
          [
            tube(
              [
                [0, y, 0],
                [s * l * 0.6, y + 0.25, c * l * 0.6],
                [s * l, y + 0.85, c * l],
              ],
              [0.09, 0.035],
              3,
              4,
            ),
            '#2a2226',
            '#6a4a3e',
          ],
          [at(gem(), s * l, y + 1.0, c * l, 0.24, 0.34, 0.24), hot('#ff4a14', 2.2), hot('#ffc04a', 2.5)],
        ];
      }),
      [at(gem(), 0.1, 2.95, 0.05, 0.26, 0.42, 0.26), hot('#ff4a14', 2.2), hot('#ffc04a', 2.5)],
    ],
    // Flarefern: stiff dark blades that go red, then gold
    [
      [at(lump(ball(7, 4), 0.3, 4), 0, 0.12, 0, 0.55, 0.3, 0.55), '#2a2226', '#4a3a3a'],
      ...times(14, (i) => {
        const a = i * 2.4,
          k = i / 14,
          l = 3.3 - k * 1.9;
        return [
          stand(
            spike(0.17, l, 0.32, 4, 3),
            [Math.sin(a) * 0.2, 0.1, Math.cos(a) * 0.2],
            [Math.sin(a) * (0.16 + k * 0.7), 1, Math.cos(a) * (0.16 + k * 0.7)],
            1,
            a + Math.PI,
          ),
          i % 3 ? '#33242a' : '#4a2a28',
          hot(i % 3 ? '#ff5a1e' : '#ffb03a', 1.45),
        ];
      }),
    ],
    // Nightglass: a shrub of black volcanic glass
    [
      [at(lump(ball(7, 4), 0.3, 8), 0, 0.06, 0, 0.75, 0.22, 0.7), hot('#ff5a1e', 1.7), hot('#ff8a2a', 1.9)],
      ...[
        [0, 0, 3.1, 0.42],
        [0.45, 0.2, 2.2, 0.34],
        [-0.42, 0.25, 2.45, 0.32],
        [0.1, -0.45, 2.0, 0.34],
        [-0.15, 0.55, 1.5, 0.3],
        [0.65, -0.3, 1.35, 0.27],
        [-0.7, -0.25, 1.4, 0.27],
        [0.5, 0.65, 0.95, 0.22],
      ].map(([x, z, h, r], i) => [
        stand(crystal(r, h), [x, -0.05, z], [x * 0.55, 1, z * 0.55], 1, i),
        '#17131f',
        i % 2 ? '#8f7cc4' : '#6a5a94',
      ]),
    ],
  ],
  snow: () => [
    // Curlfir: skirts of needles turned up at the edge, each holding a shelf of snow
    [
      [rod(0.2, 0.7, 6, 0.15), '#5a4a52', '#7a6668'],
      ...[
        [0.35, 1.35],
        [1.1, 1.08],
        [1.82, 0.8],
        [2.5, 0.52],
      ].flatMap(([y, R], i) => {
        const wave = (g) =>
          warp(g, (v) => {
            const a = Math.atan2(v.z, v.x),
              d = Math.hypot(v.x, v.z),
              k = 1 + 0.1 * Math.sin(a * 5 + i * 2) * (d / R);
            v.x = v.x * k + (v.y - 0.5) * 0.06;
            v.z *= k;
          });
        return [
          [
            wave(
              lathe(
                [
                  [0.02, y + 0.2],
                  [R, y],
                  [R * 0.55, y + 0.38],
                  [0.02, y + 0.86],
                ],
                9,
              ),
            ),
            '#2d6673',
            '#5f9d9f',
          ],
          [
            wave(
              lathe(
                [
                  [R * 0.98, y + 0.05],
                  [R * 0.6, y + 0.43],
                  [0.03, y + 1.06],
                ],
                9,
              ),
            ),
            '#e6f0fa',
            '#ffffff',
          ],
        ];
      }),
    ],
    // Frostpuff: soft balls of rime on bending stalks
    [
      [
        tube(
          [
            [0, 0, 0],
            [0.1, 0.9, 0],
            [-0.1, 1.9, 0],
            [0.05, 2.6, 0],
          ],
          [0.17, 0.08],
          4,
          5,
        ),
        '#8a86a8',
        '#c4c4de',
      ],
      [
        tube(
          [
            [0.05, 0.9, 0],
            [0.5, 1.2, 0.2],
            [0.85, 1.65, 0.3],
          ],
          [0.08, 0.05],
          3,
          4,
        ),
        '#9a96b6',
        '#c4c4de',
      ],
      [
        tube(
          [
            [-0.05, 1.2, 0],
            [-0.5, 1.4, -0.2],
            [-0.8, 1.95, -0.3],
          ],
          [0.08, 0.05],
          3,
          4,
        ),
        '#9a96b6',
        '#c4c4de',
      ],
      ...[
        [0.05, 3.05, 0, 0.82, 1],
        [0.92, 1.98, 0.32, 0.56, 2],
        [-0.86, 2.3, -0.32, 0.62, 3],
      ].map(([x, y, z, r, n]) => [
        at(lump(ball(8, 6), 0.26, n), x, y, z, r, r * 0.9, r),
        '#b9c8f2',
        hot('#ffffff', 1.12),
      ]),
    ],
    // Droopglass: a bowed trunk with a fringe of icicles
    [
      [
        tube(
          [
            [0, 0, 0],
            [-0.3, 1.2, 0],
            [0.05, 2.5, 0.05],
            [0.9, 3.0, 0.1],
            [1.7, 2.6, 0.1],
          ],
          [0.24, 0.07],
          8,
          5,
        ),
        '#6a6480',
        '#a3a0bd',
      ],
      ...[
        [-0.12, 2.3, 0.35],
        [0.5, 3.0, 0.42],
        [1.3, 2.95, 0.34],
      ].map(([x, y, r], i) => [
        at(lump(ball(7, 4), 0.2, i + 3), x, y, 0.05, r * 1.3, r * 0.7, r),
        '#d4e4f4',
        '#ffffff',
      ]),
      ...times(17, (i) => {
        const t = i / 16,
          x = -0.35 + t * 2.1,
          z = ((i % 3) - 1) * 0.22,
          y = 2.35 + Math.sin(t * 2.7) * 0.62;
        return [at(cone(0.085, 0.7 + ((i * 7) % 5) * 0.2, 4), x, y, z, 1, 1, 1, Math.PI), '#7cc6ee', '#f2fbff'];
      }),
    ],
  ],
  tide: () => [
    // Wadewood: walks on its roots at low tide
    [
      ...around(
        6,
        (s, c, i) => [
          tube(
            [
              [s * 0.1, 1.45, c * 0.1],
              [s * 0.6, 1.1, c * 0.6],
              [s * 0.85, 0, c * 0.85],
            ],
            [0.1, 0.065],
            3,
            4,
          ),
          '#6f5244',
          '#a37f62',
        ],
        0.3,
      ),
      [
        tube(
          [
            [0, 1.3, 0],
            [0.12, 2.0, 0],
            [0, 2.7, 0],
          ],
          [0.18, 0.11],
          3,
          5,
        ),
        '#8a6a54',
        '#b08c6c',
      ],
      [at(lump(ball(9, 5), 0.24, 3), 0.1, 2.75, 0, 1.35, 0.5, 1.2), '#23907f', '#83dba2'],
      [at(lump(ball(8, 5), 0.24, 6), -0.15, 3.3, 0.1, 0.85, 0.45, 0.8), '#2fa58a', '#b8eea6'],
    ],
    // Sailbush: leaves like small lateen sails, all set for the same wind
    [
      [
        tube(
          [
            [0, 0, 0],
            [0.08, 1.3, 0],
            [-0.05, 2.6, 0],
            [0.05, 3.9, 0],
          ],
          [0.12, 0.05],
          5,
          5,
        ),
        '#8a6a4e',
        '#d2ab7c',
      ],
      ...[
        [0.35, 0.1, 1.45],
        [0.95, 2.3, 1.35],
        [1.5, 4.1, 1.25],
        [2.1, 0.9, 1.05],
        [2.65, 3.1, 0.9],
      ].flatMap(([y, a, l], i) =>
        move(
          leaf(
            3,
            3,
            (u, v) => {
              const w = (1 - u) ** 0.8,
                x = u * l,
                b = Math.sin(u * 2.6) * Math.sin(v * 3.14) * 0.28 * l;
              return [x, y + v * w * 1.15 + u * 0.5, b];
            },
            i % 2 ? '#ff7650' : '#159a94',
            i % 2 ? '#ffd9a8' : '#9deccb',
          ),
          (g) => g.rotateY(a),
        ),
      ),
    ],
    // Pipereed: a clump with fat seed heads
    [
      ...times(15, (i) => {
        const a = i * 2.4,
          d = 0.1 + (i / 15) * 0.5,
          h = 3.1 - ((i * 5) % 7) * 0.26;
        return [
          stand(
            spike(0.075, h, 0.16, 3, 3),
            [Math.sin(a) * d, 0, Math.cos(a) * d],
            [Math.sin(a) * d * 0.5, 1, Math.cos(a) * d * 0.5],
            1,
            a + Math.PI,
          ),
          '#3f8a5c',
          '#cfe78e',
        ];
      }),
      ...[
        [0.15, 2.75, 0.1],
        [-0.3, 2.35, 0.15],
        [0.2, 2.1, -0.35],
        [-0.1, 3.05, -0.15],
      ].map(([x, y, z]) => [at(ball(5, 4), x, y, z, 0.13, 0.34, 0.13), '#a8523f', '#ff9f6e']),
    ],
  ],
  sand: () => [
    // Tierbloom: rosettes of fat leaves stacked like cake stands
    [
      [rod(0.2, 1.9, 5, 0.13), '#7a9a78', '#a8c08a'],
      ...[
        [0.12, 6, 1.35, 0],
        [0.95, 5, 1.05, 0.5],
        [1.7, 4, 0.75, 0.2],
      ].flatMap(([y, n, l, a0]) =>
        around(
          n,
          (s, c, i, a) => {
            const g = spike(0.36, l, -0.42, 4, 3);
            g.scale(1, 1, 0.5);
            return [stand(g, [s * 0.1, y, c * 0.1], [s, 0.42, c], 1, a), '#3f8f7c', i % 2 ? '#ff9e8c' : '#f7c79a'];
          },
          a0,
        ),
      ),
      [at(gem(), 0, 2.25, 0, 0.3, 0.38, 0.3), '#ff5f8a', '#ffd873'],
    ],
    // Jugtree: keeps its own water in its belly
    [
      [
        lathe(
          [
            [0.42, 0],
            [0.72, 0.4],
            [0.82, 0.95],
            [0.62, 1.55],
            [0.3, 1.95],
            [0.24, 2.3],
            [0.32, 2.45],
            [0.02, 2.5],
          ],
          9,
        ),
        '#b87a58',
        '#f2d2a4',
      ],
      [at(torus(0.79, 0.05, 3, 9), 0, 1.0, 0, 1, 1, 1, Math.PI / 2), '#8a4f3c'],
      ...[
        [0.3, 1.0, 3.25],
        [2.4, 0.95, 3.0],
        [4.4, 1.05, 3.45],
      ].flatMap(([a, l, y], i) => {
        const s = Math.sin(a),
          c = Math.cos(a);
        return [
          [
            tube(
              [
                [s * 0.1, 2.3, c * 0.1],
                [s * l * 0.6, 2.7, c * l * 0.6],
                [s * l, y, c * l],
              ],
              [0.1, 0.05],
              2,
              4,
            ),
            '#c99468',
          ],
          [at(lump(ball(7, 4), 0.2, i), s * l, y + 0.1, c * l, 0.62, 0.32, 0.62), '#5d9f63', '#dbe88a'],
        ];
      }),
    ],
    // Briarhoop: arches of thorn you could lose a sheep in
    [
      [
        tube(
          [
            [-1.35, 0, 0],
            [-1.2, 1.6, 0.1],
            [0, 3.1, 0.15],
            [1.15, 1.7, 0],
            [1.4, 0, -0.1],
          ],
          (t) => 0.1 + 0.1 * Math.abs(t - 0.5),
          12,
          5,
        ),
        '#6e5a4a',
        '#a98d5e',
      ],
      [
        tube(
          [
            [-0.2, 0, -0.75],
            [0.1, 1.3, -0.3],
            [0.35, 1.75, 0.3],
            [0.5, 0, 1.0],
          ],
          0.09,
          7,
          4,
        ),
        '#6e5a4a',
        '#a98d5e',
      ],
      ...times(15, (i) => {
        const a = (i / 14) * Math.PI,
          x = -Math.cos(a) * 1.32,
          y = 0.3 + Math.sin(a) * 2.72,
          d = (i % 3) - 1;
        return [
          stand(cone(0.06, 0.42, 4), [x, y, 0.08], [-Math.cos(a) * 0.8, Math.sin(a) * 0.8, d * 1.1]),
          '#c9a874',
          '#fff0cf',
        ];
      }),
      ...[
        [-0.75, 2.62, 0.25],
        [0.55, 2.85, 0.2],
        [1.25, 1.35, 0.15],
        [0.3, 1.85, 0.3],
      ].map(([x, y, z], i) => [at(gem(), x, y, z, 0.2), i % 2 ? '#ff6f4f' : '#ff4f8f', '#ffd1a0']),
    ],
  ],
  gloam: () => [
    // Parasol: a broad cap with lights along the rim
    [
      [
        tube(
          [
            [0, 0, 0],
            [0.22, 1.4, 0],
            [-0.05, 2.8, 0],
            [0.05, 4.05, 0],
          ],
          [0.36, 0.19],
          5,
          6,
        ),
        '#7f8fb0',
        '#d6e6ee',
      ],
      [
        warp(
          lathe(
            [
              [0.1, 4.05],
              [1.9, 3.78],
              [2.0, 4.0],
              [1.5, 4.55],
              [0.75, 4.9],
              [0.02, 5.0],
            ],
            11,
          ),
          (v) => {
            v.y += 0.14 * v.x;
          },
        ),
        '#155f78',
        hot('#5fd9cf', 1.5),
      ],
      [
        lathe(
          [
            [0.2, 3.15],
            [0.55, 3.0],
            [0.24, 3.35],
          ],
          8,
        ),
        '#a8d8d8',
        '#e8ffff',
      ],
      ...around(6, (s, c, i) => [
        at(ball(5, 3), s * 1.72, 4.2 + 0.14 * s * 1.72, c * 1.72, 0.2, 0.15, 0.2),
        hot('#7fffe6', 4.1),
      ]),
      ...[
        [0.4, 0.5],
        [-0.6, 0.1],
        [0.1, -0.7],
      ].map(([x, z]) => [at(ball(5, 3), x, 4.8 + 0.14 * x, z, 0.24, 0.13, 0.24), hot('#b8fff0', 4.1)]),
    ],
    // Nodlamp: hoods that hang from crooked necks, lit from inside
    [
      ...[
        [0, 5.0, 1.25, 1, 0.3],
        [2.3, 3.2, 0.9, 0.68, 0],
        [4.3, 2.3, 0.75, 0.5, 0.2],
      ].flatMap(([a, h, l, k], i) => {
        const s = Math.sin(a),
          c = Math.cos(a),
          x = s * l,
          z = c * l,
          y = h - 1.45 * k;
        return [
          [
            tube(
              [
                [s * 0.1, 0, c * 0.1],
                [-s * 0.2, h * 0.5, -c * 0.2],
                [s * l * 0.35, h, c * l * 0.35],
                [x, h - 0.3 * k, z],
              ],
              [0.2 * k + 0.05, 0.07],
              i ? 5 : 7,
              4,
            ),
            '#5f4f8a',
            '#b89ae0',
          ],
          [
            at(
              lathe(
                [
                  [0.72, 0],
                  [0.8, 0.14],
                  [0.55, 0.62],
                  [0.3, 1.0],
                  [0.03, 1.25],
                ],
                i ? 7 : 9,
              ),
              x,
              y,
              z,
              k,
            ),
            hot('#ff8fd8', 3.6),
            '#6a3fae',
          ],
          [at(gem(), x, y + 0.02, z, 0.46 * k, 0.42 * k, 0.46 * k), hot('#ffd6f4', 4.3)],
        ];
      }),
    ],
    // Hornbloom: open trumpets with a pool of light in each
    [
      ...[
        [0, 0, 4.6, 1.5, 10],
        [0.95, 0.55, 2.9, 0.95, 9],
        [-0.75, 0.75, 2.0, 0.72, 7],
      ].flatMap(([x, z, h, r, n], i) => {
        const bend = (g) =>
          warp(g, (v) => {
            const a = Math.atan2(v.z, v.x),
              d = Math.hypot(v.x, v.z),
              f = (v.y / h) ** 2;
            v.y += 0.16 * r * Math.sin(a * 4 + i) * clamp(d / r - 0.35);
            v.x += x * (0.35 + f * 0.65) + 0.16 * h * f * (i ? 0 : -0.5);
            v.z += z * (0.35 + f * 0.65);
          });
        return [
          [
            bend(
              lathe(
                [
                  [r * 0.24, 0],
                  [r * 0.15, h * 0.45],
                  [r * 0.36, h * 0.78],
                  [r, h],
                ],
                n,
              ),
            ),
            '#5a3f6e',
            '#ff9a5a',
          ],
          [
            bend(
              lathe(
                [
                  [r, h],
                  [r * 0.45, h * 0.86],
                  [0.02, h * 0.74],
                ],
                n,
              ),
            ),
            hot('#ffe08a', 4.6),
            hot('#ff8a4a', 3.2),
          ],
        ];
      }),
      ...[
        [0.6, -0.7],
        [-0.9, -0.3],
        [0.1, 1.2],
      ].map(([x, z]) => [at(ball(5, 4), x, 0.18, z, 0.2, 0.26, 0.2), '#ff8a4a', hot('#ffe08a', 4.1)]),
    ],
  ],
  crown: () => [
    // Tollstem: empty bells that no wind rings
    [
      [
        tube(
          [
            [0, 0, 0],
            [-0.25, 1.5, 0],
            [0.1, 3.2, 0],
            [0.85, 3.75, 0.1],
            [1.25, 3.4, 0.2],
          ],
          [0.17, 0.05],
          8,
          5,
        ),
        '#8e8b99',
        '#c9c6d2',
      ],
      [
        tube(
          [
            [-0.15, 1.5, 0],
            [-0.7, 2.2, 0.1],
            [-1.1, 2.0, 0.3],
          ],
          [0.07, 0.04],
          3,
          4,
        ),
        '#9c99a8',
        '#c9c6d2',
      ],
      ...[
        [1.3, 2.5, 0.25, 1, 9],
        [-1.15, 1.35, 0.35, 0.66, 7],
      ].flatMap(([x, y, z, k, n]) =>
        move(
          [
            [
              lathe(
                [
                  [0.68, 0],
                  [0.6, 0.12],
                  [0.42, 0.55],
                  [0.3, 0.85],
                  [0.02, 1.0],
                ],
                n,
              ),
              '#cfccd9',
              '#f3f1f8',
            ],
            [
              lathe(
                [
                  [0.02, 0.8],
                  [0.32, 0.5],
                  [0.67, 0.0],
                ],
                n,
              ),
              '#6d6a7a',
              '#57546a',
            ],
            [at(gem(), 0, 0.2, 0, 0.13), '#e8e2ee'],
          ],
          (g) => {
            g.rotateX(-0.45);
            g.rotateZ(-0.2 * Math.sign(x));
            g.scale(k, k, k);
            g.translate(x, y, z);
          },
        ),
      ),
    ],
    // Flutereed: open pipes, tallest in the middle
    [
      [at(lump(ball(7, 4), 0.25, 2), 0, 0.05, 0, 0.75, 0.2, 0.7), '#8a8794', '#aeabb8'],
      ...[
        [0, 0, 3.7, 0.36],
        [0.52, 0.2, 2.8, 0.3],
        [-0.46, 0.3, 2.35, 0.3],
        [0.05, -0.52, 3.0, 0.3],
      ].flatMap(([x, z, h, r], i) =>
        move(
          [
            [
              lathe(
                [
                  [r * 0.8, 0],
                  [r * 0.62, h * 0.55],
                  [r * 0.75, h * 0.9],
                  [r * 1.35, h],
                ],
                7,
              ),
              '#a5a2b0',
              i % 2 ? '#efe6ec' : '#e6ebf2',
            ],
            [
              lathe(
                [
                  [r * 1.35, h],
                  [r * 0.6, h * 0.9],
                  [0.02, h * 0.82],
                ],
                7,
              ),
              '#4f4c5c',
              '#8f8c9c',
            ],
          ],
          (g) => {
            g.rotateZ(-x * 0.25);
            g.rotateX(z * 0.25);
            g.translate(x * 0.8, 0, z * 0.8);
          },
        ),
      ),
    ],
    // Ribpod: a round cage with nothing in it, yet
    [
      [
        tube(
          [
            [0, 0, 0],
            [0.15, 0.8, 0],
            [0, 1.6, 0],
          ],
          [0.16, 0.1],
          4,
          5,
        ),
        '#8e8b99',
        '#b9b6c4',
      ],
      ...around(8, (s, c, i, a) => [
        tube(
          times(5, (j) => {
            const t = j / 4,
              r = 0.12 + 0.98 * Math.sin(t * Math.PI) ** 0.8,
              b = a + t * 0.9;
            return [Math.sin(b) * r, 1.5 + t * 2.3, Math.cos(b) * r];
          }),
          (t) => 0.035 + 0.045 * Math.sin(t * Math.PI),
          5,
          3,
        ),
        '#a9a6b5',
        '#efedf5',
      ]),
      [at(gem(), 0, 3.88, 0, 0.15, 0.24, 0.15), '#dcd9e6'],
    ],
  ],
};
export const treesFor = (isle) => keep('tree' + isle, () => GROW[isle]().map(merge));

// ---- homes: near-white where the village color should show ---------------------------------------
const HOMES = {
  // Beehive kilns of black brick, plastered at the waist, always warm inside.
  ember() {
    const r = (y) => 1.62 * Math.sqrt(Math.max(0, 1 - (y / 3.35) ** 2.3)),
      course = (y, h, k) => [
        lathe(
          [
            [r(y) + 0.09, y],
            [r(y + h) + 0.09, y + h - 0.03],
            [r(y + h) - 0.02, y + h],
          ],
          12,
        ),
        k % 2 ? '#302d38' : '#25232d',
        k % 2 ? '#575263' : '#433f4e',
      ];
    return [
      [
        [
          lathe(
            [0.4, 0.9, 1.45, 2, 2.5, 2.9].map((y) => [r(y), y]),
            12,
          ),
          '#ffffff',
          '#ffeedd',
        ],
        course(0, 0.24, 0),
        course(0.24, 0.22, 1),
        ...[1.42, 1.72, 2.0, 2.26, 2.5, 2.72].map((y, i) => course(y, 0.2, i)),
        [
          lathe(
            [
              [0.72, 2.92],
              [0.78, 3.0],
              [0.62, 3.3],
              [0.5, 3.32],
              [0.46, 3.0],
            ],
            9,
          ),
          '#4a3c42',
          '#6e5a58',
        ],
        [at(ball(7, 3), 0, 3.05, 0, 0.5, 0.14, 0.5), hot('#ff8a2a', 1.6)],
        ...door(0.86, 1.16, 0, 1.55, '#7a3524', '#2e262c'),
        ...times(7, (i) => [
          new THREE.BoxGeometry(0.2, 0.26, 0.16)
            .translate(0, 0.72, 0)
            .rotateZ(1.35 - i * 0.45)
            .translate(0, 0.72, 1.62),
          i % 2 ? '#575263' : '#302d38',
        ]),
        [at(rod(0.1, 1.0, 5, 0.14), 1.2, 1.3, -0.6, 1), '#4a3c42'],
      ],
      [
        pane(1.36, 1.0, 0.72, 1.1),
        pane(-1.36, 1.0, 0.72, -1.1),
        pane(1.2, 1.0, -0.96, 2.25),
        pane(-1.2, 1.0, -0.96, -2.25),
      ],
    ];
  },
  // Every home wears a knitted hat: ribbed brim, snow on the crown, pompom at the tip. Peaked porches shed the drifts.
  snow() {
    const curl = (g) =>
      warp(g, (v) => {
        const k = clamp((v.y - 1.2) / 1.9);
        v.x += 0.62 * k * k;
        v.z -= 0.12 * k;
      });
    return [
      [
        [
          lathe(
            [
              [1.55, 0],
              [1.62, 0.5],
              [1.5, 1.15],
            ],
            16,
          ),
          '#fff6ea',
          '#ffffff',
        ],
        ...times(16, (i) => {
          const a = (i / 16) * TAU;
          return [
            at(ball(5, 4), Math.sin(a) * 1.68, 1.16, Math.cos(a) * 1.68, 0.36, 0.36, 0.36),
            i % 2 ? '#b8434f' : '#f2dcc0',
          ];
        }),
        [
          curl(
            lathe(
              [
                [1.7, 1.3],
                [1.56, 1.66],
                [1.36, 1.95],
              ],
              16,
            ),
          ),
          '#b8434f',
          '#d8626a',
        ],
        [
          curl(
            lathe(
              [
                [1.42, 1.86],
                [1.2, 2.18],
                [0.86, 2.5],
                [0.42, 2.9],
                [0.1, 3.22],
                [0.01, 3.25],
              ],
              14,
            ),
          ),
          '#dfeaf4',
          '#ffffff',
        ],
        [at(lump(ball(8, 6), 0.16, 3), 0.62, 3.36, -0.12, 0.36), '#f2dcc0', '#fff6ea'],
        [
          new THREE.CylinderGeometry(1.12, 1.12, 1.2, 3, 1, true)
            .rotateX(Math.PI / 2)
            .rotateZ(Math.PI)
            .translate(0, 0.56, 1.45),
          '#f4e9da',
          '#ffffff',
        ],
        [new THREE.CircleGeometry(1.1, 3).rotateZ(Math.PI / 2).translate(0, 0.56, 1.98), '#8a6146', '#a87a56'],
        ...both((k) => [
          [
            new THREE.BoxGeometry(0.16, 1.95, 1.4).rotateZ((k * Math.PI) / 6).translate(k * 0.55, 0.92, 1.5),
            '#e6f0fa',
            '#ffffff',
          ],
        ]),
        ...door(0.62, 0.86, 0, 1.99, '#e0a23c', '#5f4335'),
        [box(1.0, 0.1, 0.5, 0, 0, 2.2), '#b9a994'],
        [at(rod(0.17, 1.0, 7, 0.14), -0.95, 1.75, -0.5), '#7f7a8c', '#a5a0b0'],
        [at(ball(7, 4), -0.95, 2.78, -0.5, 0.24, 0.12, 0.24), '#ffffff'],
      ],
      [
        pane(1.42, 0.62, 0.78, 1.07),
        pane(-1.42, 0.62, 0.78, -1.07),
        pane(1.05, 0.62, -1.22, 2.45),
        pane(-1.05, 0.62, -1.22, -2.45),
        pane(0, 1.2, 2.0, 0, 0.13),
      ],
    ];
  },
  // Boats turned over on short stilts, clear of the tide.
  tide() {
    const W = (s) => 1.42 * (s < 0 ? Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 2.4)) : 1 - 0.13 * s * s),
      top = (s) => 1.95 + 0.28 * s * s,
      F = 0.86,
      hull = (out) => (u, v) => {
        const s = 1 - u * 1.98,
          a = (v - 0.5) * Math.PI,
          w = W(s) + out;
        return [Math.sin(a) * w * (1 - 0.06 * Math.cos(a)), F + Math.cos(a) ** 0.7 * (top(s) + out), s * 1.85];
      };
    const rail = (k) =>
        tube(
          times(8, (i) => {
            const s = 1 - (i / 7) * 1.97;
            return [k * (W(s) + 0.04), F + 0.05, s * 1.85];
          }),
          0.075,
          7,
          4,
        ),
      stripe = (k) => sheet(9, 1, (u, v) => hull(0.025)(u, 0.5 + k * (0.29 + v * 0.1)), k > 0);
    return [
      [
        [sheet(9, 10, hull(0), true), '#fff4e2', '#ffffff'],
        [stripe(1), '#e8735a'],
        [stripe(-1), '#e8735a'],
        [
          sheet(
            1,
            10,
            (u, v) => {
              const p = hull(0)(0, v);
              return u ? p : [p[0] * 0.02, F, p[2]];
            },
            true,
          ),
          '#ffe9cc',
          '#ffffff',
        ],
        [rail(1), '#7a5a40'],
        [rail(-1), '#7a5a40'],
        [
          tube(
            times(6, (i) => {
              const s = 1.06 - (i / 5) * 2.06;
              return [0, F + top(s) + 0.03, s * 1.85];
            }),
            0.085,
            6,
            4,
          ),
          '#7a5a40',
        ],
        [
          tube(
            [
              [0, F + 0.1, -1.8],
              [0, F + 1.2, -1.98],
              [0, F + 2.3, -1.9],
            ],
            0.075,
            3,
            4,
          ),
          '#7a5a40',
        ],
        [box(2.7, 0.12, 3.5, 0, 0.72, 0), '#b08a62'],
        [box(1.7, 0.1, 0.8, 0, 0.7, 2.1), '#c9a274'],
        ...both((k) =>
          [1.4, 0.1, -1.1].map((z) => [
            at(rod(0.09, 0.8, 4, 0.075), (z < -1 ? 0.7 : 1.05) * k, 0, z),
            '#6f5244',
            '#a37f62',
          ]),
        ),
        ...times(3, (i) => [box(0.8, 0.07, 0.24, 0, 0.12 + i * 0.2, 2.95 - i * 0.2), '#c9a274']),
        ...both((k) => [
          [
            tube(
              [
                [0.45 * k, 0, 3.05],
                [0.45 * k, 0.72, 2.4],
              ],
              0.045,
              1,
              4,
            ),
            '#8a6a4e',
          ],
        ]),
        ...door(0.78, 1.25, 0.8, 1.84, '#2c7f86', '#7a5a40'),
        [at(torus(0.24, 0.05, 3, 10), 0, 2.4, 1.88), '#ffd873'],
        [at(rod(0.09, 0.55, 6), -0.5, 2.5, -0.7), '#5f5a62'],
      ],
      [
        pane(0, 2.4, 1.88, 0, 0.2),
        pane(1.36, 1.45, 0.7, 1.5),
        pane(-1.36, 1.45, 0.7, -1.5),
        pane(1.3, 1.45, -0.5, 1.7),
        pane(-1.3, 1.45, -0.5, -1.7),
      ],
    ];
  },
  // Clay below, blown glass above, with the glassblower's neck left on for a chimney.
  sand() {
    const swirl = (g, k) =>
      warp(g, (v) => {
        const a = Math.atan2(v.z, v.x),
          d = 1 + 0.045 * Math.sin(a * 6 + v.y * k);
        v.x *= d;
        v.z *= d;
      });
    return [
      [
        [
          lathe(
            [
              [1.66, 0],
              [1.7, 0.18],
              [1.52, 0.3],
              [1.48, 1.15],
              [1.58, 1.3],
              [1.3, 1.36],
            ],
            14,
          ),
          '#fff0dc',
          '#ffffff',
        ],
        [at(torus(1.56, 0.07, 3, 14), 0, 1.3, 0, 1, 1, 1, Math.PI / 2), '#b5623c'],
        [
          swirl(
            lathe(
              [
                [1.36, 1.3],
                [1.4, 1.62],
                [1.22, 2.15],
                [0.8, 2.58],
                [0.3, 2.8],
                [0.16, 2.98],
                [0.34, 3.32],
                [0.2, 3.28],
              ],
              14,
            ),
            3,
          ),
          '#3fb0a8',
          '#e2fff6',
        ],
        [at(ball(6, 4), -0.62, 2.18, 0.86, 0.26, 0.3, 0.12, -0.6, -0.6), hot('#f4fffc', 1.3)],
        [at(ball(6, 4), -0.24, 2.5, 0.78, 0.1, 0.08, 0.05, -0.8), hot('#f4fffc', 1.3)],
        [
          lathe(
            [
              [0.72, 0],
              [0.74, 0.12],
              [0.62, 0.2],
              [0.6, 0.55],
            ],
            9,
          ).translate(1.55, 0, -0.75),
          '#fff0dc',
          '#ffffff',
        ],
        [at(ball(9, 6), 1.55, 0.95, -0.75, 0.66), '#e0803f', '#ffe2a0'],
        ...door(0.86, 1.05, 0, 1.46, '#2f7f8a', '#b5623c'),
        ...times(3, (i) => [at(gem(), -0.34 + i * 0.34, 1.27, 1.6, 0.075), ['#ffd873', '#3fb0a8', '#ff7a5c'][i % 3]]),
        [
          lathe(
            [
              [0.26, 0],
              [0.34, 0.3],
              [0.18, 0.55],
              [0.24, 0.66],
            ],
            6,
          ).translate(-1.35, 0, 1.25),
          '#b5623c',
          '#e8a878',
        ],
      ],
      [
        pane(1.36, 0.8, 0.62, 1.14, 0.18, 0.24),
        pane(-1.36, 0.8, 0.62, -1.14, 0.18, 0.24),
        pane(-1.1, 0.8, -1.05, -2.3, 0.18, 0.24),
        pane(0.3, 0.8, -1.48, 2.95, 0.18, 0.24),
      ],
    ];
  },
  // A stout stalk under a drooping cap, lamps along the brim.
  gloam() {
    const sag = (g) =>
      warp(g, (v) => {
        const a = Math.atan2(v.z, v.x),
          d = Math.hypot(v.x, v.z),
          k = clamp((v.y - 2.4) / 1);
        v.y -= 0.12 * d * Math.sin(a * 2 + 0.6) * clamp(d - 0.6) + 0.07 * d * Math.cos(a - 2.6);
        v.x -= 0.34 * k * k;
      });
    return [
      [
        [
          lathe(
            [
              [1.22, 0],
              [1.3, 0.4],
              [1.12, 1.1],
              [0.98, 1.75],
              [1.1, 1.95],
            ],
            14,
          ),
          '#ffffff',
          '#fff2e2',
        ],
        [
          sag(
            lathe(
              [
                [1.0, 1.86],
                [1.92, 1.66],
              ],
              16,
            ),
          ),
          hot('#ffb45a', 3.6),
          hot('#ffd890', 4.1),
        ],
        [
          sag(
            lathe(
              [
                [1.92, 1.66],
                [2.04, 1.84],
                [1.82, 2.3],
                [1.3, 2.72],
                [0.7, 2.98],
              ],
              16,
            ),
          ),
          '#3f2f72',
          '#b48ae6',
        ],
        [
          sag(
            lathe(
              [
                [0.72, 2.92],
                [0.8, 3.06],
                [0.62, 3.12],
              ],
              12,
            ),
          ),
          hot('#7fe8e0', 3.5),
          hot('#d0fff4', 3.8),
        ],
        [
          sag(
            lathe(
              [
                [0.6, 3.05],
                [1.06, 3.0],
                [1.1, 3.12],
                [0.72, 3.42],
                [0.3, 3.72],
                [0.01, 4.0],
              ],
              12,
            ),
          ),
          '#2f5f86',
          '#8fd8e0',
        ],
        ...[
          [-0.95, 1.5],
          [0.95, 1.5],
          [1.72, 0.3],
        ].flatMap(([x, z]) => [
          [at(rod(0.015, 0.4, 3), x, 1.3, z), '#3a2f4a'],
          [at(ball(5, 4), x, 1.22, z, 0.13, 0.17, 0.13), hot('#ffc86a', 4.3)],
        ]),
        ...door(0.86, 1.36, 0, 1.2, '#3f6f6a', '#6a5a4a'),
        [
          lathe(
            [
              [0.16, 0],
              [0.12, 0.45],
              [0.42, 0.42],
              [0.4, 0.56],
              [0.18, 0.74],
              [0.01, 0.78],
            ],
            7,
          ).translate(-1.45, 0, 0.75),
          '#d8ccd8',
          '#5fb8b0',
        ],
        [box(0.9, 0.1, 0.45, 0, 0, 1.5), '#8f8698'],
        [at(rod(0.12, 0.7, 6), 0.75, 2.6, -0.6), '#7a6a72'],
      ],
      [
        pane(1.02, 1.05, 0.48, 1.15),
        pane(-1.02, 1.05, 0.48, -1.15),
        pane(0.8, 1.05, -0.8, 2.35),
        pane(-0.8, 1.05, -0.8, -2.35),
      ],
    ];
  },
  // Shells inside shells: each generation built its room in front of the last.
  crown() {
    const shell = (r, h, z, n) => {
      const g = lathe(
        [
          [r * 0.96, 0],
          [r * 1.02, h * 0.25],
          [r * 0.93, h * 0.52],
          [r * 0.7, h * 0.77],
          [r * 0.36, h * 0.94],
          [0.01, h],
        ],
        n,
      );
      warp(g, (v) => {
        const a = Math.atan2(v.x, -v.z),
          k = 1 + 0.05 * Math.cos(a * 9) * (1 - v.y / h);
        v.x *= k;
        v.z = v.z * k - 0.3 * (v.y / h) ** 2;
      });
      g.translate(0, 0, z);
      return g;
    };
    const lip = (r, h, z, t) =>
      tube(
        times(9, (i) => {
          const a = (i / 8 - 0.5) * Math.PI,
            c = Math.cos(a),
            s = Math.sin(a);
          return [s * r * (1 + 0.05 * c), h * c ** 0.8, z - 0.25 * c];
        }),
        t,
        10,
        4,
      );
    return [
      [
        [shell(1.5, 3.35, -0.5, 17), '#c9c5d8', '#efecf6'],
        [shell(1.24, 2.45, 0.22, 14), '#e2dfea', '#ffffff'],
        [shell(0.98, 1.72, 0.82, 13), '#ffffff', '#ffffff'],
        [lip(1.5, 2.98, 0.12, 0.13), '#a5a2b8', '#d9d4e8'],
        [lip(1.2, 2.06, 0.84, 0.11), '#a5a2b8', '#d9d4e8'],
        ...door(0.7, 1.12, 0, 1.66, '#6a6878', '#a5a2b2'),
        ...both((k) => [[at(lump(gem(), 0.3, 3), 1.25 * k, 0.16, 1.35, 0.3, 0.24, 0.26), '#8f8c9c', '#b9b6c4']]),
      ],
      [
        pane(1.2, 0.95, 0.46, 1.35, 0.17, 0.22),
        pane(-1.2, 0.95, 0.46, -1.35, 0.17, 0.22),
        pane(1.42, 1.15, -0.85, 1.8, 0.17, 0.22),
        pane(-1.42, 1.15, -0.85, -1.8, 0.17, 0.22),
        pane(0, 2.55, 0.52, 0, 0.16, 0.16),
      ],
    ];
  },
};
export const houseFor = (isle) =>
  keep('house' + isle, () => {
    const [h, w] = HOMES[isle](),
      k = isle === 'gloam' ? 0.83 : 1;
    return { house: merge(h).scale(k, k, k), windows: merge(w).scale(k, k, k) };
  });

// ---- village buildings, tinted like the homes ------------------------------------------------------
export const SHRINE_TOP = 1.6,
  MILL_HUB = [0, 4.4, 1.6];
const WOOD = '#8a6146',
  WOOD2 = '#b98d62',
  STONE = '#8f8a98',
  STONE2 = '#c9c3cc',
  GOLD = '#ffc94f',
  INK = '#38465f';
const bellShape = (k, a = '#b9792c', b = '#ffd36b', n = k < 0.5 ? 11 : 18) =>
  [
    [
      lathe(
        [
          [0.98, 0],
          [1.0, 0.1],
          [0.78, 0.36],
          [0.62, 0.9],
          [0.5, 1.3],
          [0.22, 1.5],
          [0.01, 1.54],
        ],
        n,
      ),
      a,
      b,
    ],
    [
      lathe(
        [
          [0.01, 1.25],
          [0.5, 0.9],
          [0.68, 0.36],
          [0.96, 0],
        ],
        n,
      ),
      '#5a3a1e',
      '#6e4a26',
    ],
    [
      torus(0.79, 0.045, 3, n)
        .rotateX(Math.PI / 2)
        .translate(0, 0.38, 0),
      '#ffe39a',
    ],
    [torus(0.14, 0.05, 5, 10).translate(0, 1.62, 0), '#8a5a22'],
    [at(ball(9, 6), 0, 0.02, 0, 0.17), '#6b4a2a'],
    [rod(0.035, 1.2, 5), '#6b4a2a'],
  ].map(([g, ...c]) => [g.scale(k, k, k), ...c]);
const TOWNS = {
  well() {
    return [
      [
        lathe(
          [
            [1.3, 0],
            [1.34, 0.14],
            [1.1, 0.22],
            [1.06, 0.84],
            [1.22, 0.9],
            [1.22, 1.06],
            [0.86, 1.06],
            [0.86, 0.4],
          ],
          20,
        ),
        '#d8d2da',
        '#ffffff',
      ],
      ...around(12, (s, c, i, a) => [
        new THREE.BoxGeometry(0.34, 0.2, 0.08).rotateY(a).translate(s * 1.08, 0.38 + (i % 2) * 0.24, c * 1.08),
        i % 3 ? '#b3adb9' : '#a39daa',
      ]),
      [new THREE.CircleGeometry(0.88, 20).rotateX(-Math.PI / 2).translate(0, 0.8, 0), hot('#4fc3d9', 1.2)],
      [
        torus(0.45, 0.02, 3, 16)
          .rotateX(Math.PI / 2)
          .translate(0.1, 0.81, 0.1),
        hot('#c8f6ff', 1.2),
      ],
      ...both((k) => [
        [
          tube(
            [
              [1.05 * k, 0.9, 0],
              [1.24 * k, 1.7, 0],
              [0.98 * k, 2.6, 0],
            ],
            [0.11, 0.08],
            6,
            6,
          ),
          WOOD,
          WOOD2,
        ],
      ]),
      [new THREE.CylinderGeometry(0.1, 0.1, 2.3, 8).rotateZ(Math.PI / 2).translate(0, 1.95, 0), WOOD2],
      [new THREE.CylinderGeometry(0.17, 0.17, 0.5, 10).rotateZ(Math.PI / 2).translate(0, 1.95, 0), '#e8d5a8'],
      [
        tube(
          [
            [1.2, 1.95, 0],
            [1.42, 1.95, 0],
            [1.42, 2.2, 0.05],
            [1.62, 2.2, 0.05],
          ],
          0.035,
          8,
          5,
        ),
        '#5f5a66',
      ],
      [rod(0.022, 0.75, 4).translate(0, 1.2, 0.16), '#e8d5a8'],
      [
        lathe(
          [
            [0.17, 0.98],
            [0.24, 1.26],
            [0.2, 1.26],
            [0.14, 1.04],
          ],
          10,
        ).translate(0, 0, 0.16),
        WOOD,
        WOOD2,
      ],
      // A roof like a limpet shell
      [
        warp(
          lathe(
            [
              [1.62, 2.42],
              [1.2, 2.72],
              [0.62, 3.12],
              [0.2, 3.5],
              [0.01, 3.56],
            ],
            28,
          ),
          (v) => {
            const a = Math.atan2(v.z, v.x),
              k = 1 + 0.07 * Math.cos(a * 14) * Math.min(1, Math.hypot(v.x, v.z));
            v.x *= k;
            v.z *= k;
          },
        ),
        '#ffffff',
        '#ffe9d2',
      ],
      [
        lathe(
          [
            [0.02, 2.7],
            [1.56, 2.4],
          ],
          20,
        ),
        '#7a6652',
      ],
      [at(ball(8, 6), 0, 3.6, 0, 0.14), GOLD],
    ];
  },
  mill() {
    return [
      [
        lathe(
          [
            [1.85, 0],
            [1.9, 0.25],
            [1.66, 0.42],
            [1.62, 0.95],
            [1.7, 1.0],
            [1.4, 1.06],
          ],
          20,
        ),
        STONE,
        STONE2,
      ],
      [
        warp(
          lathe(
            [
              [1.56, 0.95],
              [1.36, 2.0],
              [1.2, 3.0],
              [1.1, 3.8],
              [1.26, 3.92],
            ],
            20,
          ),
          (v) => {
            const a = Math.atan2(v.z, v.x),
              k = 1 + 0.025 * Math.cos(a * 10);
            v.x *= k;
            v.z *= k;
          },
        ),
        '#ffffff',
        '#fff1dc',
      ],
      [
        lathe(
          [
            [1.42, 3.86],
            [1.4, 4.1],
            [1.24, 4.7],
            [0.8, 5.25],
            [0.3, 5.52],
            [0.01, 5.56],
          ],
          18,
        ),
        '#a84f3c',
        '#ef9a72',
      ],
      [at(ball(8, 6), 0, 5.66, 0, 0.15), GOLD],
      [new THREE.CylinderGeometry(0.2, 0.26, 0.95, 10).rotateX(Math.PI / 2).translate(0, 4.4, 1.2), WOOD],
      [
        torus(1.44, 0.07, 5, 22)
          .rotateX(Math.PI / 2)
          .translate(0, 2.25, 0),
        WOOD,
      ],
      ...around(12, (s, c) => [rod(0.035, 0.45, 4).translate(s * 1.72, 2.25, c * 1.72), WOOD2]),
      [
        torus(1.72, 0.045, 4, 24)
          .rotateX(Math.PI / 2)
          .translate(0, 2.7, 0),
        WOOD2,
      ],
      [
        lathe(
          [
            [1.3, 2.18],
            [1.8, 2.18],
            [1.8, 2.28],
            [1.3, 2.28],
          ],
          20,
        ),
        WOOD2,
      ],
      ...door(0.95, 1.5, 0, 1.62),
      ...[
        [0, 3.25, 1.12, 0],
        [1.24, 1.65, 0.6, 1.1],
        [-1.24, 1.65, 0.6, -1.1],
      ].flatMap(([x, y, z, ry]) =>
        move(
          [
            [archway(0.62, 0.72, 0.08), WOOD2],
            [archway(0.44, 0.52, 0.13, 0, 0.08), INK],
          ],
          (g) => {
            g.rotateY(ry);
            g.translate(x, y - 0.35, z);
          },
        ),
      ),
      ...[
        [1.75, 1.35, 0.34],
        [2.05, 0.85, 0.3],
        [1.55, 1.85, 0.28],
      ].map(([x, z, r], i) => [at(lump(ball(9, 7), 0.12, i), x, r * 0.85, z, r, r, r), '#d9c296', '#fff0cf']),
    ];
  },
  school() {
    // The roof is a big book left open, face down.
    const page = (lift, out) => (k) => (u, v) => {
        const t = u;
        return [
          k * (0.02 + t * (2.55 + out)),
          3.95 + lift - 1.45 * t ** 1.5 + 0.34 * Math.sin(t * Math.PI),
          2.35 + out - v * (4.7 + out * 2),
        ];
      },
      roof = page(0.16, 0.12),
      leafs = page(0, 0);
    const gable = (z, back) => {
      const s = new THREE.Shape();
      s.moveTo(-2.05, 0);
      s.lineTo(2.05, 0);
      s.lineTo(2.05, 2.62);
      times(9, (i) => {
        const x = 2.05 - i * 0.51;
        const t = Math.abs(x) / 2.55;
        s.lineTo(x, 3.9 - 1.45 * t ** 1.5 + 0.34 * Math.sin(t * Math.PI));
      });
      s.lineTo(-2.05, 2.62);
      return new THREE.ShapeGeometry(s).rotateY(back ? Math.PI : 0).translate(0, 0, z);
    };
    return [
      [box(4.5, 0.3, 4.5), STONE, STONE2],
      [box(4.1, 2.75, 3.9), '#ffffff', '#fff3e2'],
      [gable(1.96, false), '#ffffff', '#fff3e2'],
      [gable(-1.96, true), '#ffffff', '#fff3e2'],
      ...both((k) => [
        [sheet(8, 1, roof(k), k < 0), '#256e86', '#5fb3c4'],
        [sheet(8, 1, leafs(k), k > 0), '#d8cba8', '#fff6de'],
        ...times(3, (i) => [
          tube(
            times(6, (j) => {
              const p = leafs(k)(j / 5, 0);
              return [p[0], p[1] + 0.02 + i * 0.05, p[2] + 0.02];
            }),
            0.022,
            8,
            3,
          ),
          i % 2 ? '#e8dcb8' : '#fff6de',
        ]),
        [
          tube(
            times(6, (j) => {
              const p = roof(k)(j / 5, 0);
              return [p[0], p[1], p[2]];
            }),
            0.05,
            8,
            5,
          ),
          '#1d566b',
        ],
        [
          tube(
            times(6, (j) => {
              const p = roof(k)(j / 5, 1);
              return [p[0], p[1], p[2]];
            }),
            0.05,
            8,
            5,
          ),
          '#1d566b',
        ],
      ]),
      [new THREE.CylinderGeometry(0.13, 0.13, 4.95, 8).rotateX(Math.PI / 2).translate(0, 4.12, 0), '#1d566b'],
      // A little bell over the door
      ...both((k) => [
        [
          tube(
            [
              [0.42 * k, 4.05, 1.3],
              [0.46 * k, 4.6, 1.3],
              [0.02 * k, 5.25, 1.3],
            ],
            0.06,
            6,
            5,
          ),
          WOOD,
          WOOD2,
        ],
      ]),
      ...move(bellShape(0.34), (g) => g.translate(0, 4.46, 1.3)),
      [at(ball(7, 5), 0, 5.3, 1.3, 0.1), GOLD],
      [
        tube(
          [
            [2.0, 3.0, -2.4],
            [2.0, 2.7, -2.5],
            [1.8, 1.9, -2.42],
          ],
          0.03,
          3,
          4,
        ),
        '#ff6f5f',
      ],
      ...door(1.1, 1.75, 0.28, 1.95, '#b5523f', '#ffe0a0'),
      [box(1.6, 0.16, 0.5, 0, 0, 2.45), STONE2],
      ...[-1.35, 1.35].flatMap((x) => [
        [archway(0.86, 1.16, 0.09, x, 0.98, 1.94), '#ffe0a0'],
        [archway(0.66, 0.94, 0.13, x, 1.06, 1.94), INK],
        [box(0.66, 0.05, 0.1, x, 1.45, 2.04), '#ffe0a0'],
        [box(0.05, 0.9, 0.1, x, 1.08, 2.04), '#ffe0a0'],
      ]),
      ...both((k) =>
        [-0.95, 0.75].flatMap((z) =>
          move(
            [
              [archway(0.8, 1.05, 0.09), '#ffe0a0'],
              [archway(0.6, 0.84, 0.13, 0, 0.09), INK],
            ],
            (g) => {
              g.rotateY((k * Math.PI) / 2);
              g.translate(2.04 * k, 1.05, z);
            },
          ),
        ),
      ),
      [at(ball(12, 6), 0, 3.15, 1.97, 0.32, 0.32, 0.06), GOLD],
      ...around(8, (s, c) => [at(ball(5, 3), s * 0.46, 3.15 + c * 0.46, 1.98, 0.07, 0.07, 0.04), GOLD]),
    ];
  },
  workshop() {
    const gear = (R, n, c) => [
      [torus(R * 0.8, R * 0.15, 5, 20), c],
      [new THREE.CylinderGeometry(R * 0.22, R * 0.22, 0.24, 10).rotateX(Math.PI / 2), '#5f5a66'],
      ...times(3, (i) => [new THREE.BoxGeometry(R * 1.6, R * 0.14, 0.1).rotateZ(i * 1.047), c]),
      ...around(n, (s, k, i, a) => [
        new THREE.BoxGeometry(R * 0.22, R * 0.24, R * 0.26).rotateZ(-a).translate(s * R, k * R, 0),
        c,
      ]),
    ];
    return [
      [box(4.6, 0.2, 3.6), STONE, STONE2],
      [box(4.1, 1.75, 3.1, 0, 0.15), '#ffffff'],
      [
        new THREE.CylinderGeometry(1.55, 1.55, 4.1, 20, 1, false, 0, Math.PI)
          .rotateZ(Math.PI / 2)
          .translate(0, 1.88, 0),
        '#ffffff',
        '#fff3e2',
      ],
      ...[-1.7, -0.85, 0, 0.85, 1.7].map((x) => [
        torus(1.66, 0.1, 5, 14, Math.PI)
          .rotateY(Math.PI / 2)
          .translate(x, 1.86, 0),
        WOOD,
        WOOD2,
      ]),
      ...times(4, (i) => [
        new THREE.CylinderGeometry(1.64, 1.64, 0.76, 16, 1, true, 0, Math.PI)
          .rotateZ(Math.PI / 2)
          .translate(-1.275 + i * 0.85, 1.88, 0),
        '#a0603f',
        '#e0a06e',
      ]),
      ...both((k) => [-1.9, 1.9].map((x) => [box(0.18, 1.9, 0.18, x, 0, 1.6 * k), WOOD])),
      ...move(gear(0.78, 10, '#d9a24a'), (g) => g.translate(-1.02, 1.5, 1.72)),
      ...move(gear(0.46, 7, '#7f97a8'), (g) => g.translate(0.12, 2.05, 1.74)),
      [archway(1.35, 1.5, 0.1, 1.1, 0.18, 1.52), WOOD2],
      [archway(1.12, 1.32, 0.14, 1.1, 0.18, 1.52), '#3a2c30'],
      [
        tube(
          [
            [1.45, 2.8, -0.9],
            [1.5, 3.7, -0.9],
            [1.35, 4.3, -0.9],
          ],
          [0.3, 0.22],
          5,
          9,
        ),
        '#7f7a8c',
        '#b3adb9',
      ],
      [
        torus(0.24, 0.07, 5, 10)
          .rotateX(Math.PI / 2)
          .translate(1.35, 4.32, -0.9),
        '#5f5a66',
      ],
      [box(1.5, 0.12, 0.6, -1.1, 0.7, 2.45), WOOD2],
      ...[-1.75, -0.45].flatMap((x) => [2.22, 2.68].map((z) => [box(0.1, 0.72, 0.1, x, 0, z), WOOD])),
      [at(ball(8, 5), -0.75, 0.93, 2.45, 0.16, 0.12, 0.16), '#ff7a5c'],
      [new THREE.BoxGeometry(0.62, 0.05, 0.2).rotateY(0.4).translate(-1.4, 0.86, 2.45), '#c4d3dc'],
      [box(0.16, 0.12, 0.12, -1.12, 0.82, 2.33, 0.4), WOOD],
      ...[
        [1.95, 0.17, 2.2],
        [2.3, 0.17, 2.2],
        [2.12, 0.46, 2.2],
      ].map(([x, y, z]) => [
        new THREE.CylinderGeometry(0.17, 0.17, 1.2, 9).rotateX(Math.PI / 2).translate(x, y, z),
        WOOD2,
      ]),
    ];
  },
  lamp() {
    const twist = (g) =>
      warp(g, (v) => {
        const a = Math.atan2(v.z, v.x) + v.y * 0.32,
          d = Math.hypot(v.x, v.z),
          k = 1 + 0.12 * Math.cos(a * 5 - v.y * 1.6) * clamp(v.y - 0.5);
        v.x = Math.cos(a) * d * k;
        v.z = Math.sin(a) * d * k;
      });
    return [
      [
        lathe(
          [
            [1.4, 0],
            [1.42, 0.2],
            [1.1, 0.3],
            [1.08, 0.5],
            [0.86, 0.6],
          ],
          18,
        ),
        STONE,
        STONE2,
      ],
      [
        twist(
          lathe(
            [
              [0.84, 0.55],
              [0.6, 1.3],
              [0.48, 2.2],
              [0.44, 3.2],
              [0.56, 3.9],
              [0.86, 4.15],
            ],
            20,
          ),
        ),
        '#ffffff',
        '#fff1dc',
      ],
      ...times(15, (i) => {
        const a = 0.5 + i * 0.52,
          r = 0.86 - i * 0.018,
          y = 0.62 + i * 0.22;
        return [
          new THREE.BoxGeometry(0.34, 0.09, 0.44).rotateY(a).translate(Math.sin(a) * r, y, Math.cos(a) * r),
          WOOD2,
        ];
      }),
      [
        lathe(
          [
            [0.86, 4.12],
            [0.98, 4.18],
            [0.96, 4.3],
            [0.02, 4.3],
          ],
          18,
        ),
        WOOD,
        WOOD2,
      ],
      ...around(6, (s, c) => [
        tube(
          [
            [s * 0.76, 4.28, c * 0.76],
            [s * 0.92, 4.75, c * 0.92],
            [s * 0.6, 5.35, c * 0.6],
          ],
          0.045,
          5,
          4,
        ),
        WOOD,
      ]),
      [
        warp(
          lathe(
            [
              [1.12, 5.22],
              [0.86, 5.42],
              [0.42, 5.74],
              [0.1, 6.2],
              [0.01, 6.24],
            ],
            20,
          ),
          (v) => {
            const a = Math.atan2(v.z, v.x),
              k = 1 + 0.08 * Math.cos(a * 10) * Math.min(1, Math.hypot(v.x, v.z));
            v.x *= k;
            v.z *= k;
          },
        ),
        '#2f7f86',
        '#9fe0cf',
      ],
      [
        lathe(
          [
            [0.02, 5.36],
            [1.08, 5.2],
          ],
          16,
        ),
        '#5a4a42',
      ],
      ...door(0.56, 0.86, 0.3, 0.92),
    ];
  },
  play() {
    const chute = (u, v) => {
      const t = u,
        a = (v - 0.5) * 2.5;
      return [
        -1.55 + Math.sin(a) * 0.46 + 0.55 * Math.sin(t * 3.1),
        2.02 - 1.8 * t ** 0.85 * (1.12 - 0.12 * t) + 0.36 * (1 - Math.cos(a)),
        0.55 + t * 2.75,
      ];
    };
    return [
      [
        lathe(
          [
            [1.0, 0],
            [0.92, 0.5],
            [0.72, 1.4],
            [0.82, 1.85],
            [1.02, 1.98],
            [0.01, 2.02],
          ],
          16,
        ).translate(-1.55, 0, -0.35),
        '#ffffff',
        '#ffffff',
      ],
      ...around(
        4,
        (s, c) => [
          tube(
            [
              [s * 0.8 - 1.55, 1.95, c * 0.8 - 0.35],
              [s * 0.86 - 1.55, 2.6, c * 0.86 - 0.35],
              [s * 0.6 - 1.55, 3.2, c * 0.6 - 0.35],
            ],
            0.05,
            4,
            5,
          ),
          WOOD,
        ],
        0.78,
      ),
      [
        warp(
          lathe(
            [
              [1.2, 3.02],
              [0.95, 3.35],
              [0.5, 3.66],
              [0.02, 3.8],
            ],
            20,
          ),
          (v) => {
            const a = Math.atan2(v.z, v.x);
            v.y -= 0.09 * Math.cos(a * 8) * Math.hypot(v.x, v.z);
          },
        ).translate(-1.55, 0, -0.35),
        '#ff7a5c',
        '#ffd873',
      ],
      [at(ball(7, 5), -1.55, 3.86, -0.35, 0.12), GOLD],
      ...leaf(12, 6, chute, '#2fa39a', '#7fe0cf', '#1f6f73', '#2f8f88'),
      ...[0, 1].map((e) => [
        tube(
          times(8, (i) => chute(i / 7, e)),
          0.05,
          12,
          5,
        ),
        '#ffe0a0',
      ]),
      [archway(0.62, 0.95, 0.14, -1.55, 0, 0.46), '#4a3a44'],
      ...times(6, (i) => [box(0.6, 0.06, 0.12, -1.55, 0.25 + i * 0.29, -1.36 + i * 0.03), WOOD2]),
      ...both((k) => [
        [
          tube(
            [
              [-1.55 + 0.3 * k, 0, -1.42],
              [-1.55 + 0.3 * k, 2.3, -1.12],
            ],
            0.045,
            2,
            5,
          ),
          WOOD,
        ],
      ]),
      // Swings on a bowed branch
      ...both((k) => [
        [
          tube(
            [
              [1.7 + 1.32 * k, 0, 0.62],
              [1.7 + 1.18 * k, 1.5, 0.2],
              [1.7 + 1.1 * k, 2.72, 0],
            ],
            [0.09, 0.07],
            5,
            6,
          ),
          WOOD,
          WOOD2,
        ],
        [
          tube(
            [
              [1.7 + 1.32 * k, 0, -0.62],
              [1.7 + 1.18 * k, 1.5, -0.2],
              [1.7 + 1.1 * k, 2.72, 0],
            ],
            [0.09, 0.07],
            5,
            6,
          ),
          WOOD,
          WOOD2,
        ],
      ]),
      [
        tube(
          [
            [0.42, 2.62, 0],
            [1.1, 2.86, 0],
            [1.7, 2.92, 0],
            [2.3, 2.86, 0],
            [2.98, 2.62, 0],
          ],
          0.09,
          10,
          6,
        ),
        WOOD2,
      ],
      ...[
        [1.2, 0.35],
        [2.2, -0.28],
      ].flatMap(([x, sw], i) => [
        ...both((k) => [
          [
            tube(
              [
                [x + 0.24 * k, 2.86, 0],
                [x + 0.24 * k, 0.72 + sw * sw, sw * 1.7],
              ],
              0.02,
              1,
              4,
            ),
            '#e8d5a8',
          ],
        ]),
        [at(ball(9, 5), x, 0.7 + sw * sw, sw * 1.7, 0.34, 0.07, 0.2), i ? '#ffc04d' : '#ff7a8a'],
      ]),
    ];
  },
  shrine() {
    return [
      [
        lathe(
          [
            [2.05, 0],
            [2.08, 0.22],
            [1.95, 0.32],
            [1.5, 0.32],
            [1.48, 0.5],
            [1.4, 0.56],
            [1.02, 0.6],
          ],
          24,
        ),
        '#cfc8d2',
        '#ffffff',
      ],
      [
        warp(
          lathe(
            [
              [1.02, 0.56],
              [0.9, 0.8],
              [0.88, 1.15],
              [1.02, 1.32],
            ],
            24,
          ),
          (v) => {
            const a = Math.atan2(v.z, v.x),
              k = 1 + 0.035 * Math.cos(a * 12);
            v.x *= k;
            v.z *= k;
          },
        ),
        '#fff3e2',
        '#ffffff',
      ],
      [
        lathe(
          [
            [1.02, 1.3],
            [1.26, 1.36],
            [1.26, 1.54],
            [1.2, 1.6],
            [0.01, 1.6],
          ],
          24,
        ),
        '#ffffff',
        '#ffffff',
      ],
      [
        torus(1.265, 0.035, 4, 28)
          .rotateX(Math.PI / 2)
          .translate(0, 1.45, 0),
        GOLD,
      ],
      [
        torus(0.93, 0.04, 4, 24)
          .rotateX(Math.PI / 2)
          .translate(0, 0.98, 0),
        GOLD,
      ],
      ...around(9, (s, c, i, a) =>
        move(scallop(0.78, ['#ff8a76', '#ffc06a', '#e88fb6'][i % 3], '#fff6ea', 12), (g) => {
          g.rotateX(-0.5);
          g.rotateY(a);
          g.translate(s * 1.78, 0.26, c * 1.78);
        }),
      ).flat(),
      ...around(9, (s, c) => [at(ball(7, 5), s * 1.88, 0.38, c * 1.88, 0.1), hot('#ffd98a', 2)], TAU / 18),
    ];
  },
  bell() {
    return [
      [
        lathe(
          [
            [2.0, 0],
            [2.02, 0.18],
            [1.7, 0.3],
            [0.01, 0.34],
          ],
          20,
        ),
        STONE,
        STONE2,
      ],
      ...both((k) => [
        [
          tube(
            [
              [1.5 * k, 0.2, 0],
              [1.72 * k, 1.7, 0],
              [1.42 * k, 3.4, 0],
              [0.8 * k, 4.5, 0],
              [0.02 * k, 4.95, 0],
            ],
            [0.2, 0.12],
            12,
            8,
          ),
          '#fff3e2',
          '#ffffff',
        ],
        [
          tube(
            [
              [0.9 * k, 0.25, 0.95],
              [1.3 * k, 1.5, 0.45],
              [1.6 * k, 2.6, 0.02],
            ],
            [0.11, 0.07],
            6,
            6,
          ),
          WOOD,
          WOOD2,
        ],
        [
          tube(
            [
              [0.9 * k, 0.25, -0.95],
              [1.3 * k, 1.5, -0.45],
              [1.6 * k, 2.6, -0.02],
            ],
            [0.11, 0.07],
            6,
            6,
          ),
          WOOD,
          WOOD2,
        ],
        [
          torus(0.2, 0.06, 4, 10)
            .rotateX(Math.PI / 2)
            .translate(1.68 * k, 2.1, 0),
          GOLD,
        ],
        [
          torus(0.19, 0.05, 4, 10)
            .rotateX(Math.PI / 2)
            .translate(1.36 * k, 3.6, 0),
          GOLD,
        ],
      ]),
      [new THREE.CylinderGeometry(0.14, 0.14, 2.9, 8).rotateZ(Math.PI / 2).translate(0, 3.6, 0), WOOD, WOOD2],
      ...move(bellShape(1.08), (g) => g.translate(0, 1.72, 0)),
      [
        tube(
          [
            [0, 1.7, 0],
            [0.12, 1.2, 0.2],
            [0.05, 0.75, 0.3],
          ],
          0.035,
          5,
          5,
        ),
        '#e8d5a8',
      ],
      [at(ball(7, 5), 0.05, 0.7, 0.3, 0.1), '#ff6f5f'],
      // A gull-shaped vane that shows where the storm comes from
      [rod(0.04, 0.62, 5).translate(0, 4.9, 0), '#5f5a66'],
      ...both((k) =>
        move(
          leaf(
            3,
            1,
            (u, v) => [u * 0.8 * k, 5.45 + 0.28 * Math.sin(u * 2.4), (v - 0.5) * 0.5 * (1 - u * 0.75)],
            '#ffffff',
            '#ffffff',
          ),
          () => {},
        ),
      ),
      [at(ball(8, 5), 0, 5.46, 0, 0.12, 0.1, 0.3), '#ffffff'],
      [at(cone(0.05, 0.16), 0, 5.46, 0.28, 1, 1, 1, Math.PI / 2), '#ff9a3f'],
    ];
  },
};
export const townGeometry = (kind) => keep('town' + kind, () => merge(TOWNS[kind]()));
// Six sails cut like shell fans. Turns about z.
export const millSails = () =>
  keep('sails', () =>
    merge([
      [new THREE.CylinderGeometry(0.3, 0.36, 0.34, 12).rotateX(Math.PI / 2), WOOD, WOOD2],
      [at(ball(9, 6), 0, 0, 0.2, 0.2), GOLD],
      ...times(6, (i) => {
        const fan = (u, v) => {
          const w = 0.1 + 0.62 * Math.sin(0.25 + u * 1.75),
            y = 0.62 + u * 2.2 + 0.07 * Math.cos((v - 0.1) * 14) * u;
          return [0.05 + v * w, y, 0.05 + 0.24 * Math.sin(v * 2.6) * (0.4 + u * 0.6)];
        };
        return move(
          [
            [rod(0.055, 2.9, 5, 0.035), WOOD],
            ...leaf(5, 4, fan, '#ffffff', '#ffffff', '#efe2cc'),
            ...[0.35, 0.68].map((u) => [
              tube(
                times(4, (j) => {
                  const p = fan(u, j / 3);
                  return [p[0], p[1], p[2] + 0.02];
                }),
                0.018,
                4,
                3,
              ),
              WOOD2,
            ]),
          ],
          (g) => g.rotateZ((i * TAU) / 6),
        );
      }).flat(),
    ]),
  );
export const lampGlow = () =>
  keep('lampGlow', () => merge([[at(lump(ball(12, 9), 0.06, 2), 0, 4.8, 0, 0.5, 0.46, 0.5), '#fff']]));

// ---- small finds ---------------------------------------------------------------------------------
const paper = (y, k = 1) =>
  [
    [
      warp(
        lathe(
          [
            [0.16, 0],
            [0.42, 0.16],
            [0.52, 0.42],
            [0.42, 0.7],
            [0.16, 0.86],
          ],
          16,
        ),
        (v) => {
          const a = Math.atan2(v.z, v.x),
            m = 1 + 0.07 * Math.cos(a * 8);
          v.x *= m;
          v.z *= m;
        },
      ),
      hot('#ffa63a', 2.3),
      hot('#ffd98a', 2.6),
    ],
    [torus(0.17, 0.035, 4, 12).rotateX(Math.PI / 2), WOOD],
    [
      torus(0.17, 0.035, 4, 12)
        .rotateX(Math.PI / 2)
        .translate(0, 0.86, 0),
      WOOD,
    ],
    [rod(0.02, 0.24, 4).translate(0, -0.26, 0), '#ffd873'],
    [at(ball(6, 4), 0, -0.28, 0, 0.06), '#ff7a5c'],
    [
      warp(
        lathe(
          [
            [0.02, 0.98],
            [0.66, 0.84],
            [0.7, 0.9],
            [0.42, 1.08],
            [0.14, 1.3],
            [0.01, 1.34],
          ],
          20,
        ),
        (v) => {
          const a = Math.atan2(v.z, v.x),
            m = 1 + 0.08 * Math.cos(a * 10) * Math.min(1, Math.hypot(v.x, v.z) * 1.4);
          v.x *= m;
          v.z *= m;
        },
      ),
      '#ff8a76',
      '#fff2e0',
    ],
  ].map(([g, ...c]) => [g.scale(k, k, k).translate(0, y, 0), ...c]);
const PROPS = {
  // Lies on its side with its mouth to the front, wound from pearl and sunrise.
  shell() {
    const seg = 104,
      ring = 10,
      turns = 4.6,
      P = [],
      I = [],
      K = [],
      c = new THREE.Color(),
      dusk = hot('#b81f52', 1),
      pearl = hot('#ffe2bd', 1.05),
      sea = hot('#12b3bd', 1.1),
      rose = hot('#ff4f5f', 1.1);
    for (let i = 0; i <= seg; i++) {
      const t = i / seg,
        a = t * turns * TAU,
        s = (1 - t) ** 1.05 + 0.012,
        lip = clamp(1 - t * 22),
        R = 0.27 * s + lip * 0.07,
        w = 0.2 * s * (1 + lip * 0.55 + 0.1 * Math.max(0, Math.sin(a * 5)) ** 4),
        y = 0.92 * (1 - (1 - t) ** 1.25) + w * 0.6;
      for (let j = 0; j <= ring; j++) {
        const b = (j / ring) * TAU,
          out = Math.cos(b),
          d = R + out * w;
        P.push(Math.cos(a) * d, y + Math.sin(b) * w, Math.sin(a) * d);
        c.copy(dusk).lerp(pearl, clamp(out * 1.3 + 0.55));
        const band = Math.sin(b + 0.5);
        if (out > 0.2)
          c.lerp(band > 0 ? rose : sea, 0.95 * Math.exp(-(((band - (band > 0 ? 0.62 : -0.1)) / 0.2) ** 2)));
        K.push(c.r, c.g, c.b);
        if (i < seg && j < ring) {
          const n = i * (ring + 1) + j;
          I.push(n, n + 1, n + ring + 1, n + 1, n + ring + 2, n + ring + 1);
        }
      }
    }
    const mid = [0, 1, 2].map((k) => {
        let m = 0;
        for (let j = 0; j < ring; j++) m += P[j * 3 + k];
        return m / ring;
      }),
      o = P.length / 3;
    for (const [k, col, deep] of [
      [1, pearl, 0],
      [0.72, hot('#ff9a8a', 1.3), 0.03],
      [0, hot('#c22f5a', 1), 0.12],
    ])
      for (let j = 0; j <= ring; j++) {
        P.push(
          mid[0] + (P[j * 3] - mid[0]) * k,
          mid[1] + (P[j * 3 + 1] - mid[1]) * k,
          mid[2] + (P[j * 3 + 2] - mid[2]) * k + deep,
        );
        K.push(col.r, col.g, col.b);
      }
    for (const e of [0, 1])
      for (let j = 0; j < ring; j++) {
        const n = o + e * (ring + 1) + j;
        I.push(n, n + ring + 1, n + 1, n + 1, n + ring + 1, n + ring + 2);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
    g.rotateY(0.35);
    g.rotateZ(0.95);
    g.rotateX(0.2);
    g.rotateY(0.6);
    g.computeBoundingBox();
    const b = g.boundingBox,
      k = 1.2 / (b.max.x - b.min.x);
    g.translate(-(b.min.x + b.max.x) / 2, -b.min.y - 0.05, -(b.min.z + b.max.z) / 2);
    g.scale(k, k, k);
    return g;
  },
  // Leaning stones around a spiral floor, open at the front, lit where they're carved.
  trial() {
    return merge([
      [
        lathe(
          [
            [2.75, 0],
            [2.7, 0.12],
            [2.3, 0.16],
            [0.01, 0.17],
          ],
          24,
        ),
        '#77717f',
        '#b5afba',
      ],
      ...times(26, (i) => {
        const t = i / 25,
          a = t * 9,
          d = 0.2 + t * 1.75;
        return [
          at(ball(5, 3), Math.sin(a) * d, 0.17, Math.cos(a) * d, 0.08 + t * 0.05, 0.05, 0.08 + t * 0.05),
          hot(i % 3 ? '#ff9a7a' : '#ffe3b0', 1.25),
        ];
      }),
      ...times(7, (i) => {
        const a = Math.PI + (i - 3) * 0.72,
          h = 3.5 - Math.abs(i - 3) * 0.52 + (i % 2) * 0.15,
          w = 0.56 - Math.abs(i - 3) * 0.035;
        return move(
          [
            [
              warp(
                flat(
                  lump(
                    new THREE.CylinderGeometry(w * 0.72, w, h, 6, 3).rotateY(Math.PI / 6).scale(1, 1, 0.6),
                    0.09,
                    i + 2,
                  ),
                ),
                (v) => {
                  v.y += h / 2;
                },
                true,
              ),
              '#6d6776',
              '#bdb6c4',
            ],
            [at(torus(0.2, 0.04, 4, 12), 0, h * 0.66, 0.43 * w, 1), hot('#ff8f70', 1.4)],
            [at(ball(6, 4), 0, h * 0.66, 0.43 * w, 0.07), hot('#fff0d0', 1.5)],
            [at(new THREE.BoxGeometry(0.05, h * 0.26, 0.05), 0, h * 0.42, 0.45 * w), hot('#ff8f70', 1.4)],
          ],
          (g) => {
            g.rotateX(0.1);
            g.rotateY(a + Math.PI);
            g.translate(Math.sin(a) * 2.3, 0.05, Math.cos(a) * 2.3);
          },
        );
      }).flat(),
    ]);
  },
  // Near-white so it takes the color it's given. Run through it along z.
  gate() {
    const R = 4.3,
      cy = 4.45,
      p = (a, r) => [Math.sin(a) * r, cy - Math.cos(a) * r, 0];
    return merge([
      ...[0, 1, 2].map((k) => [
        tube(
          times(49, (i) => {
            const a = (i / 48) * TAU,
              b = a * 9 + (k * TAU) / 3,
              d = R + Math.cos(b) * 0.13;
            return [Math.sin(a) * d, cy - Math.cos(a) * d, Math.sin(b) * 0.13];
          }),
          0.13,
          60,
          4,
        ),
        k ? '#ffffff' : '#ffd0c0',
      ]),
      ...times(11, (i) => {
        const a = Math.PI + (i - 5) * 0.4,
          q = p(a, R + 0.22);
        return move(scallop(i === 5 ? 0.95 : 0.6, '#ffd9c8', '#ffffff', 6), (g) => {
          g.rotateZ(Math.PI + a);
          g.translate(...q);
        });
      }).flat(),
      ...both((k) => [
        [at(lump(gem(), 0.25, 5), 1.0 * k, 0.3, 0, 0.75, 0.55, 0.6), '#8f8a98', '#c9c3cc'],
        [at(lump(gem(), 0.25, 7), 1.75 * k, 0.22, 0.2, 0.5, 0.42, 0.5), '#8f8a98', '#c9c3cc'],
        ...[0.95, 1.25]
          .map((h, i) => {
            const q = p(Math.PI + h * k * 1.75, R - 0.1);
            return leaf(
              3,
              1,
              (u, v) => [
                q[0] + (v - 0.5) * 0.34 * (1 - u * 0.4) + 0.1 * Math.sin(u * 5),
                q[1] - u * 1.2,
                0.1 * Math.sin(u * 6),
              ],
              '#ffb09a',
              '#ffffff',
            );
          })
          .flat(),
      ]),
    ]);
  },
  // Faces +z and hangs in the air, so its middle is at 0, 0, 0.
  target() {
    const ringOf = (r0, r1, z, c) => [
      lathe(
        [
          [r0, -z],
          [r1, -z],
          [r1 + 0.04, 0],
          [r1, z],
          [r0, z],
          [r0 - 0.03, 0],
          [r0, -z],
        ],
        28,
      ).rotateX(Math.PI / 2),
      c,
    ];
    return merge([
      ringOf(1.18, 1.46, 0.09, '#ff5f4f'),
      ringOf(0.66, 0.96, 0.08, '#ffffff'),
      [at(ball(16, 8), 0, 0, 0, 0.42, 0.42, 0.17), GOLD],
      ...around(6, (s, c, i, a) => [
        new THREE.CylinderGeometry(0.035, 0.035, 1.15, 5).translate(0, 0.72, 0).rotateZ(-a),
        WOOD2,
      ]),
      ...both((k) =>
        leaf(
          4,
          2,
          (u, v) => [k * (1.44 + u * 0.75), 0.25 + 0.5 * Math.sin(u * 2) + (v - 0.5) * 0.6 * (1 - u * 0.75), -0.12 * u],
          '#ffd9a0',
          '#ffffff',
        ),
      ),
      [torus(0.1, 0.03, 4, 10).translate(0, 1.58, 0), WOOD],
    ]);
  },
  // A stout little fellow with its eyes shut, waiting for the ball.
  pin() {
    return merge([
      [
        lathe(
          [
            [0.01, 0],
            [0.42, 0.01],
            [0.5, 0.1],
            [0.56, 0.45],
            [0.46, 0.85],
            [0.27, 1.12],
            [0.25, 1.22],
            [0.36, 1.42],
            [0.33, 1.64],
            [0.17, 1.78],
            [0.01, 1.8],
          ],
          18,
        ),
        '#fff0dc',
        '#ffffff',
      ],
      [
        lathe(
          [
            [0.575, 0.36],
            [0.6, 0.46],
            [0.555, 0.66],
          ],
          18,
        ),
        '#ff6f5f',
      ],
      [
        lathe(
          [
            [0.515, 0.74],
            [0.49, 0.86],
          ],
          18,
        ),
        '#ffc04d',
      ],
      [
        lathe(
          [
            [0.275, 1.1],
            [0.3, 1.16],
            [0.265, 1.25],
          ],
          14,
        ),
        '#2fa39a',
      ],
      ...both((k) => [
        [
          torus(0.07, 0.018, 4, 7, Math.PI)
            .rotateZ(Math.PI)
            .rotateY(0.36 * k)
            .translate(0.13 * k, 1.5, 0.335),
          '#4a3040',
        ],
        [at(ball(6, 4), 0.21 * k, 1.38, 0.28, 0.05, 0.035, 0.03), '#ffa08f'],
      ]),
    ]);
  },
  hay() {
    const r = makeRng(4);
    return merge([
      [
        lump(
          lathe(
            [
              [2.42, 0],
              [2.52, 0.16],
              [2.4, 0.42],
              [2.1, 0.5],
              [0.01, 0.5],
            ],
            26,
          ),
          0.05,
          3,
        ),
        '#c4933f',
        '#ffe08f',
      ],
      ...[
        [2.02, 0.52, '#ff6f5f'],
        [1.5, 0.54, '#fff6ea'],
        [0.98, 0.56, '#ff6f5f'],
        [0.46, 0.58, GOLD],
      ].map(([R, y, c]) => [
        lathe(
          [
            [R, y - 0.05],
            [R - 0.05, y],
            [0.01, y + 0.015],
          ],
          24,
        ),
        c,
      ]),
      [
        torus(2.5, 0.05, 4, 28)
          .rotateX(Math.PI / 2)
          .translate(0, 0.27, 0),
        '#8a6146',
      ],
      ...times(34, (i) => {
        const a = i * 2.4 + r(),
          y = 0.05 + r() * 0.4;
        return [
          stand(
            cone(0.03, 0.34 + r() * 0.2, 3),
            [Math.sin(a) * 2.35, y, Math.cos(a) * 2.35],
            [Math.sin(a), r() - 0.3, Math.cos(a)],
          ),
          '#d9a94f',
          '#fff0b0',
        ];
      }),
    ]);
  },
  // A scrap of dark that got up and walked. More shy than fierce.
  murk() {
    const skin = '#2a2150',
      top = '#6a55a8';
    return merge([
      [
        warp(ball(11, 7), (v) => {
          const z = v.z,
            k = 1 - 0.32 * clamp(-z);
          v.x *= 0.34 * k;
          v.y = Math.max(-0.5, v.y) * (0.3 + 0.06 * z) * k + 0.24 + 0.05 * z;
          v.z = z * 0.46;
        }),
        skin,
        top,
      ],
      [
        warp(ball(10, 7), (v) => {
          v.x *= 0.29;
          v.z = v.z * 0.25 + 0.3;
          v.y = v.y * 0.25 + 0.5 + (v.y > 0.6 ? 0.1 * (v.y - 0.6) : 0);
        }),
        '#3a2d6b',
        '#7f68bf',
      ],
      [
        tube(
          [
            [0, 0.24, -0.34],
            [0, 0.2, -0.62],
            [0, 0.42, -0.82],
            [0, 0.66, -0.7],
            [0, 0.6, -0.56],
          ],
          (t) => 0.13 * (1 - t) ** 0.8 + 0.02,
          8,
          5,
        ),
        skin,
        top,
      ],
      ...both((k) => [
        [
          tube(
            [
              [0.17 * k, 0.68, 0.24],
              [0.25 * k, 0.84, 0.16],
              [0.36 * k, 0.8, 0.04],
            ],
            [0.075, 0.02],
            3,
            4,
          ),
          '#3a2d6b',
          '#7f68bf',
        ],
        [at(ball(7, 5), 0.115 * k, 0.53, 0.515, 0.07, 0.092, 0.045, 0, 0.3 * k), hot('#e6ffd9', 1.35)],
        [at(ball(5, 4), 0.1 * k, 0.515, 0.562, 0.026, 0.036, 0.012, 0, 0.3 * k), '#2a2150'],
        ...[0.26, -0.18].map((z) => [at(ball(5, 4), 0.2 * k, 0.07, z, 0.1, 0.075, 0.14), '#1d163c']),
      ]),
      [at(ball(7, 4), 0, 0.2, 0.26, 0.2, 0.15, 0.2), '#7f68bf'],
    ]);
  },
  // What a murk was all along: the same curled ears and tail, lit from inside.
  glim() {
    return merge([
      [
        warp(ball(11, 8), (v) => {
          const y = v.y,
            k = 1 - 0.22 * clamp(y);
          v.x *= 0.2 * k;
          v.z *= 0.18 * k;
          v.y = y * 0.18 + 0.2;
        }),
        hot('#ffc04a', 1.5),
        hot('#fff2b8', 1.6),
      ],
      [
        tube(
          [
            [0, 0.13, -0.12],
            [0, 0.1, -0.29],
            [0, 0.23, -0.4],
            [0, 0.35, -0.34],
            [0, 0.32, -0.26],
          ],
          (t) => 0.075 * (1 - t) ** 0.8 + 0.012,
          8,
          5,
        ),
        hot('#ffb347', 1.5),
        hot('#ffe9a0', 1.6),
      ],
      ...both((k) => [
        [
          tube(
            [
              [0.09 * k, 0.33, 0],
              [0.14 * k, 0.45, -0.04],
              [0.22 * k, 0.43, -0.1],
            ],
            [0.05, 0.012],
            4,
            5,
          ),
          hot('#ffd070', 1.5),
          hot('#fffbe0', 1.6),
        ],
        [
          torus(0.035, 0.011, 4, 7, Math.PI)
            .rotateY(0.35 * k)
            .translate(0.075 * k, 0.215, 0.172),
          '#7a4a2a',
        ],
        [at(ball(5, 4), 0.125 * k, 0.17, 0.14, 0.025, 0.018, 0.015), '#ff8f7a'],
      ]),
      [torus(0.03, 0.01, 4, 7, Math.PI).rotateZ(Math.PI).translate(0, 0.18, 0.18), '#7a4a2a'],
    ]);
  },
  cinder() {
    // Dark crust in loose plates over a bright middle
    const core = () => lump(new THREE.IcosahedronGeometry(1, 1), 0.62, 6),
      p = core().attributes.position,
      v = new THREE.Vector3(),
      m = new THREE.Vector3(),
      P = [];
    for (let i = 0; i < p.count; i += 3) {
      if ((i / 3) % 6 === 4) continue;
      m.set(0, 0, 0);
      for (let j = 0; j < 3; j++) m.add(v.fromBufferAttribute(p, i + j));
      m.divideScalar(3);
      const up = 1.05 + ((i * 7) % 11) * 0.014;
      for (let j = 0; j < 3; j++) {
        v.fromBufferAttribute(p, i + j)
          .lerp(m, 0.06 + ((i * 5) % 7) * 0.025)
          .multiplyScalar(up);
        P.push(v.x, v.y, v.z);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.computeVertexNormals();
    return merge([
      [at(core(), 0, 0.46, 0, 0.5, 0.43, 0.47), hot('#ff3c08', 2.4), hot('#ffb02a', 2.4)],
      [at(g, 0, 0.46, 0, 0.5, 0.43, 0.47), '#1d181f', '#54434a'],
    ]);
  },
  lantern: () =>
    merge([
      [at(lump(ball(8, 4), 0.2, 3), 0.35, 0.03, 0, 0.42, 0.16, 0.42), STONE, STONE2],
      [
        tube(
          [
            [0, 0, 0],
            [-0.12, 1.4, 0],
            [0.02, 2.9, 0],
            [-0.05, 3.75, 0],
            [-0.42, 4.0, 0],
            [-0.68, 3.72, 0],
          ].map(([x, y, z]) => [x + 0.35, y, z]),
          [0.1, 0.04],
          16,
          7,
        ),
        WOOD,
        WOOD2,
      ],
      ...move(paper(2.55, 0.86), (g) => g.translate(-0.33, 0, 0)),
      [rod(0.018, 0.3, 4).translate(-0.33, 3.42, 0), '#e8d5a8'],
    ]),
  // The same lamp without its pole, middle at 0, 0, 0, for hanging in the sky.
  skylamp: () => merge(paper(-0.75, 1.8)),
  bellstone: () =>
    merge([
      [box(1.7, 0.3, 1.7), '#8b8794', '#a9a5b2'],
      [box(1.35, 0.45, 1.35, 0, 0.3), '#9a96a3', '#bdb9c6'],
      [
        lathe(
          [
            [0.78, 0.75],
            [0.8, 0.86],
            [0.6, 1.15],
            [0.5, 1.75],
            [0.42, 2.15],
            [0.2, 2.38],
            [0.01, 2.42],
          ],
          18,
        ),
        '#8f8b98',
        '#d3cfdb',
      ],
      [
        torus(0.62, 0.05, 4, 18)
          .rotateX(Math.PI / 2)
          .translate(0, 1.18, 0),
        '#b9b5c2',
      ],
      [
        torus(0.46, 0.04, 4, 18)
          .rotateX(Math.PI / 2)
          .translate(0, 2.02, 0),
        '#b9b5c2',
      ],
      [torus(0.2, 0.08, 6, 14).translate(0, 2.68, 0), '#b9b5c2', '#dcd9e6'],
      ...times(5, (i) => [
        at(
          torus(0.075, 0.022, 3, 8),
          Math.sin((i - 2) * 0.42) * 0.565,
          1.52,
          Math.cos((i - 2) * 0.42) * 0.565,
          1,
          1,
          1,
          0,
          (i - 2) * 0.42,
        ),
        hot('#cfe4ff', 1.2),
      ]),
      ...[
        [0.7, 0.32, 0.8],
        [-0.75, 0.32, 0.55],
        [-0.6, 0.77, -0.5],
      ].map(([x, y, z], i) => [at(ball(7, 4), x, y, z, 0.2, 0.07, 0.16), '#7f9a72', '#a9c48a']),
    ]),
  chest() {
    const lid = (r, w, x, c, c2) => [
      new THREE.CylinderGeometry(r, r, w, 12, 1, false, 0, Math.PI)
        .rotateZ(Math.PI / 2)
        .scale(1, 0.78, 1)
        .translate(x, 0.56, 0),
      c,
      c2,
    ];
    return merge([
      [box(1.32, 0.56, 0.86), '#6a4634', '#a5714a'],
      lid(0.43, 1.32, 0, '#8a5a3c', '#c98f5a'),
      ...[-0.5, 0.5].flatMap((x) => [[box(0.14, 0.58, 0.92, x), '#3f8f8a'], lid(0.465, 0.14, x, '#3f8f8a', '#7fd0c0')]),
      [box(1.38, 0.09, 0.92, 0, 0.51), '#3f8f8a'],
      [archway(0.27, 0.34, 0.07, 0, 0.36, 0.44), GOLD, '#fff0b0'],
      [box(0.045, 0.12, 0.02, 0, 0.44, 0.515), '#4a3040'],
      ...[
        [0.42, 0.8, 0.22, 0.12],
        [0.28, 0.86, 0.1, 0.08],
        [-0.66, 0.2, 0.3, 0.1],
        [-0.3, 0.14, 0.45, 0.09],
        [0.67, 0.3, -0.1, 0.11],
        [-0.2, 0.89, -0.05, 0.08],
      ].map(([x, y, z, r]) => [
        stand(
          lathe(
            [
              [r, 0],
              [r * 0.7, r * 0.8],
              [r * 0.42, r * 1.15],
              [r * 0.3, r * 0.7],
            ],
            7,
          ),
          [x, y, z],
          [Math.abs(x) > 0.6 ? x : x * 0.2, y > 0.6 ? 1 : 0.1, y > 0.6 ? z : Math.abs(x) > 0.6 ? 0 : 1],
        ),
        '#b9b2a6',
        '#f4efe4',
      ]),
      [
        tube(
          [
            [-0.68, 0.5, 0.1],
            [-0.4, 0.86, 0.3],
            [0.1, 0.8, 0.42],
            [0.2, 0.3, 0.47],
          ],
          0.03,
          10,
          4,
        ),
        '#4f8f5a',
      ],
    ]);
  },
};
export const prop = (kind) => keep('prop' + kind, PROPS[kind]);

// ---- the ward: half a sphere, brightest at its edge and foot, with a slow shell spiral ---------------
export const domeGeometry = () => keep('dome', () => new THREE.SphereGeometry(1, 56, 18, 0, TAU, 0, Math.PI / 2));
export function domeMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color('#9fe6ff') }, uFade: { value: 1 } },
    vertexShader:
      'varying vec3 vP, vN, vV; void main(){ vP = position; vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }',
    fragmentShader: `uniform vec3 uColor; uniform float uTime, uFade; varying vec3 vP, vN, vV;
void main(){ float f = 1. - abs(dot(normalize(vN), normalize(vV))), edge = f * f * f, y = clamp(vP.y, 0., 1.), a = atan(vP.z, vP.x), w = log(max(.02, length(vP.xz)) / (1.02 + y));
  float s = a * 1.2732 + w * 9. - uTime * .35, rib = pow(.5 + .5 * cos(s * 6.2832 * .5), 14.), fine = pow(.5 + .5 * cos(a * 24. - w * 16. + uTime * .3), 6.) * .25, foot = pow(1. - y, 9.), top = smoothstep(.0, .25, length(vP.xz));
  float k = .035 + edge * .5 + (rib * .3 + fine * .3) * (.3 + .7 * f) * top + foot * .5; k *= .9 + .1 * sin(uTime * 1.7 + a * 3.);
  gl_FragColor = vec4(mix(uColor, vec3(1.), clamp(edge * .5 + rib * .35 + foot * .3, 0., .8)), clamp(k, 0., .8) * uFade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
}
