// Small hand-built shapes for the island: trees, houses, people, animals. Each is one merged mesh
// with painted corners, so hundreds can be drawn at once.
import * as THREE from 'three';
import { makeRng, lerp } from '../util.js';
import { SHAPES } from '../shapes.js';

const C = (c) => new THREE.Color(c);
// parts: [geometry, color, optional topColor]
export function merge(parts) {
  const pos = [],
    nor = [],
    col = [],
    idx = [];
  for (const [g, color, top] of parts) {
    const p = g.attributes.position,
      n = g.attributes.normal,
      base = pos.length / 3,
      c = C(color),
      c2 = top && C(top);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      const t = c2 ? (p.getY(i) - min.y) / (max.y - min.y || 1) : 0;
      col.push(c2 ? lerp(c.r, c2.r, t) : c.r, c2 ? lerp(c.g, c2.g, t) : c.g, c2 ? lerp(c.b, c2.b, t) : c.b);
    }
    const ix = g.index;
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(base + ix.getX(i));
    else for (let i = 0; i < p.count; i++) idx.push(base + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
const at = (g, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => {
  g.scale(sx, sy, sz);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
};
const ball = (w = 10, h = 7) => new THREE.SphereGeometry(1, w, h);
// Points that sit in the same place move together and share one normal, so a round shape has no seam and no hole at its top.
const spot = (p, i) => `${Math.round(p.getX(i) * 1e3)},${Math.round(p.getY(i) * 1e3)},${Math.round(p.getZ(i) * 1e3)}`;
export function weld(g) {
  g.computeVertexNormals();
  const p = g.attributes.position,
    n = g.attributes.normal,
    sum = {};
  for (let i = 0; i < p.count; i++) {
    const a = (sum[spot(p, i)] ||= [0, 0, 0]);
    a[0] += n.getX(i);
    a[1] += n.getY(i);
    a[2] += n.getZ(i);
  }
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = sum[spot(p, i)],
      l = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / l, y / l, z / l);
  }
  return g;
}
export function lump(g, amount, seed) {
  const r = makeRng(seed),
    p = g.attributes.position,
    seen = {},
    m = [];
  for (let i = 0; i < p.count; i++) m.push((seen[spot(p, i)] ||= 1 + (r() - 0.5) * amount));
  m.forEach((k, i) => p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k));
  return weld(g);
}
const lathe = (pts, seg = 14) =>
  new THREE.LatheGeometry(
    pts.map(([x, y]) => new THREE.Vector2(x, y)),
    seg,
  );

const flame = (g) => {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      k = 1 + 0.13 * Math.sin(Math.atan2(z, x) * 5 + y * 1.9);
    p.setXYZ(i, x * k + 0.07 * Math.sin(y * 1.7), y, z * k);
  }
  return weld(g);
};
export const treeGeometries = () => [
  // Cloudberry: round coral puffs, darker where they hang in each other's shade
  merge([
    [at(new THREE.CylinderGeometry(0.12, 0.25, 1.8, 7), 0, 0.9, 0), '#6b4d42', '#9b7560'],
    [at(new THREE.CylinderGeometry(0.06, 0.1, 1.1, 5), 0.34, 1.5, 0.1, 1, 1, 1, 0, 0, -0.75), '#7a5a4c', '#9b7560'],
    ...[
      [0, 2.5, 0, 1.02, 0.9, 1, '#d9634e', '#ffab85'],
      [0.78, 2.05, 0.22, 0.68, 0.56, 2, '#c04c3a', '#f98f6c'],
      [-0.66, 2.12, -0.3, 0.72, 0.6, 3, '#c6503d', '#fb9672'],
      [-0.3, 2.2, 0.72, 0.6, 0.5, 4, '#c9543f', '#ff9d7a'],
      [0.28, 2.3, -0.74, 0.62, 0.54, 5, '#bd4a39', '#f58a68'],
      [0.36, 3.05, 0.2, 0.55, 0.46, 6, '#e8765c', '#ffbd96'],
    ].map(([x, y, z, r, h, n, c, c2]) => [at(lump(ball(8, 5), 0.2, n), x, y, z, r, h, r), c, c2]),
  ]),
  // Candlewood: tall gold flames, with a twist in them
  merge([
    [at(new THREE.CylinderGeometry(0.1, 0.18, 1.2, 7), 0, 0.6, 0), '#6d5a4e', '#8d7462'],
    [
      flame(
        lathe(
          [
            [0.02, 0.72],
            [0.5, 1.0],
            [0.74, 1.5],
            [0.78, 2.0],
            [0.62, 2.75],
            [0.36, 3.4],
            [0.13, 3.9],
            [0.01, 4.2],
          ],
          15,
        ),
      ),
      '#b9731f',
      '#ffe08a',
    ],
  ]),
  // Tablewood: stacked blue-green plates
  merge([
    [at(new THREE.CylinderGeometry(0.1, 0.2, 2.6, 7), 0, 1.3, 0, 1, 1, 1, 0, 0, 0.05), '#5f5148', '#87705e'],
    [at(lump(ball(11, 5), 0.1, 5), 0.1, 1.75, 0, 1.2, 0.25, 1.2), '#2f8576', '#58bfa2'],
    [at(lump(ball(11, 5), 0.1, 6), -0.12, 2.35, 0.1, 0.95, 0.23, 0.95), '#38917f', '#6bcfb0'],
    [at(lump(ball(11, 5), 0.1, 7), 0.02, 2.9, 0, 0.62, 0.21, 0.62), '#43a08b', '#8ae0c2'],
  ]),
];
// Grass: a tuft of curved blades, dark at the root and pale at the tip. Colors multiply the ground's own.
function blades(list) {
  const pos = [],
    nor = [],
    col = [],
    idx = [];
  for (const [a, out, h, w, shade] of list) {
    const c = Math.cos(a),
      s = Math.sin(a),
      n = pos.length / 3;
    const row = (r, y, hw, k) => {
      for (const q of hw ? [-1, 1] : [0]) {
        pos.push(c * r - s * hw * q, y, s * r + c * hw * q);
        nor.push(c * 0.25, 1, s * 0.25);
        col.push(k * shade, k * shade, k * shade * 0.94);
      }
    };
    row(0.05, 0, w, 0.72);
    row(0.05 + out * 0.35, h * 0.55, w * 0.8, 0.98);
    row(0.05 + out, h, 0, 1.3);
    idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
export const bladesGeometry = () =>
  blades([
    [0, 0.3, 0.62, 0.05, 1],
    [1.1, 0.42, 0.44, 0.045, 0.94],
    [2.1, 0.24, 0.72, 0.05, 1.05],
    [3.3, 0.44, 0.5, 0.045, 0.96],
    [4.2, 0.3, 0.64, 0.05, 1.02],
    [5.3, 0.46, 0.4, 0.045, 0.92],
  ]);
export const flowerGeometry = () => {
  const p = [
    [new THREE.CylinderGeometry(0.018, 0.026, 0.5, 3).translate(0, 0.25, 0), '#5f8f4a'],
    [new THREE.OctahedronGeometry(0.07).translate(0, 0.53, 0), '#ffd24a'],
  ];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.CircleGeometry(0.1, 5);
    g.scale(1, 0.72, 1);
    g.translate(0.13, 0, 0);
    g.rotateX(-Math.PI / 2);
    g.rotateZ(0.32);
    g.rotateY(i * 1.2566);
    g.translate(0, 0.5, 0);
    p.push([g, '#ffffff']);
  }
  return merge(p);
};
// What grows where you've been cruel.
export const thornGeometry = () => {
  const p = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.65 + 0.3,
      h = 0.75 + (i % 3) * 0.3,
      c = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, -0.05, 0),
        new THREE.Vector3(Math.cos(a) * 0.15, h, Math.sin(a) * 0.15),
        new THREE.Vector3(Math.cos(a) * 0.75, h * 0.72, Math.sin(a) * 0.75),
      ),
      g = new THREE.TubeGeometry(c, 5, 0.055, 4),
      q = g.attributes.position;
    for (let k = 0; k < q.count; k++) {
      const u = Math.floor(k / 5) / 5,
        m = c.getPoint(u),
        f = 1 - u * 0.9;
      q.setXYZ(k, m.x + (q.getX(k) - m.x) * f, m.y + (q.getY(k) - m.y) * f, m.z + (q.getZ(k) - m.z) * f);
    }
    g.computeVertexNormals();
    p.push([g, '#4a3440', '#8a4a50']);
    for (const u of [0.35, 0.65]) {
      const m = c.getPoint(u),
        t = new THREE.ConeGeometry(0.035, 0.2, 3);
      t.rotateZ(u > 0.5 ? 0.9 : -0.9);
      t.rotateY(a);
      t.translate(m.x, m.y + 0.07, m.z);
      p.push([t, '#c0605a']);
    }
  }
  return merge(p);
};
// A clump of stalks with drooping leaves and a fat head.
export const cropGeometry = () => {
  const p = [
    [
      blades([
        [0.4, 0.34, 0.6, 0.05, 0.9],
        [2.5, 0.36, 0.5, 0.05, 0.85],
        [4.6, 0.34, 0.66, 0.05, 0.95],
      ]),
      '#d8d8d8',
      '#ffffff',
    ],
  ];
  for (const [x, z, h, l] of [
    [0, 0, 1, 0.1],
    [0.17, 0.1, 0.84, -0.2],
    [-0.14, 0.13, 0.9, 0.25],
  ])
    p.push(
      [new THREE.CylinderGeometry(0.018, 0.028, h, 3).translate(x, h / 2, z), '#c4c4b4'],
      [
        new THREE.SphereGeometry(1, 6, 5)
          .scale(0.075, 0.19, 0.075)
          .rotateZ(l)
          .translate(x, h + 0.1, z),
        '#e6dcc4',
        '#ffffff',
      ],
    );
  return merge(p);
};
export const rockGeometry = () =>
  merge([[at(lump(new THREE.IcosahedronGeometry(1, 1), 0.35, 9), 0, 0.42, 0, 0.75, 0.6, 0.65), '#8d8a94', '#c3bdc0']]);
export const foodGeometry = () => {
  const r = makeRng(3),
    parts = [
      [
        at(
          lathe(
            [
              [0.01, 0],
              [0.5, 0],
              [0.62, 0.3],
              [0.56, 0.32],
              [0.01, 0.2],
            ],
            12,
          ),
          0,
          0,
          0,
        ),
        '#a9773f',
        '#d2a262',
      ],
    ];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      d = i ? 0.3 : 0;
    parts.push([
      at(ball(7, 5), Math.cos(a) * d, 0.38 + (i ? 0 : 0.16) + r() * 0.05, Math.sin(a) * d, 0.19),
      ['#e9b13c', '#d9583f', '#8fb34a'][i % 3],
      ['#ffd97a', '#f58a68', '#c3dc7c'][i % 3],
    ]);
  }
  return merge(parts);
};
export const woodGeometry = () =>
  merge(
    [0, 1, 2].map((i) => [
      at(
        new THREE.CylinderGeometry(0.17, 0.17, 1.5, 8),
        i === 2 ? 0 : i * 0.36 - 0.18,
        i === 2 ? 0.47 : 0.17,
        0,
        1,
        1,
        1,
        Math.PI / 2,
      ),
      '#9b7250',
    ]),
  );
export const poopGeometry = () =>
  merge([
    [at(ball(10, 6), 0, 0.14, 0, 0.42, 0.18, 0.42), '#5b4030', '#6d4e3a'],
    [at(ball(10, 6), 0, 0.36, 0, 0.3, 0.16, 0.3), '#64472f', '#785840'],
    [at(new THREE.ConeGeometry(0.17, 0.32, 9), 0.02, 0.6, 0), '#6d4e3a', '#8a6749'],
  ]);
export const woollopGeometry = () => {
  const parts = [],
    r = makeRng(8);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      y = 0.52 + Math.sin(i * 1.7) * 0.13;
    parts.push([at(ball(8, 6), Math.cos(a) * 0.24, y, Math.sin(a) * 0.3, 0.29 + r() * 0.05), '#f3e4cf', '#fffaf0']);
  }
  parts.push([at(ball(9, 7), 0, 0.6, 0.55, 0.2, 0.19, 0.22), '#5b4a63', '#77618a']);
  for (const k of [1, -1]) {
    parts.push([at(ball(6, 5), 0.24 * k, 0.72, 0.5, 0.15, 0.06, 0.08, 0, 0, 0.5 * k), '#5b4a63']);
    parts.push([at(ball(6, 5), 0.09 * k, 0.65, 0.73, 0.038), '#fff']);
    for (const z of [0.2, -0.2])
      parts.push([at(new THREE.CylinderGeometry(0.055, 0.05, 0.34, 6), 0.17 * k, 0.17, z), '#5b4a63']);
  }
  return merge(parts);
};
// Homes grow from giant dried gourds.
export const houseGeometry = () => {
  const g = lathe(
    [
      [0.01, 0],
      [1.35, 0.02],
      [1.62, 0.55],
      [1.58, 1.15],
      [1.12, 1.75],
      [0.62, 2.1],
      [0.55, 2.35],
      [0.66, 2.7],
      [0.5, 3.05],
      [0.18, 3.25],
      [0.01, 3.28],
    ],
    18,
  );
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)),
      k = 1 + 0.035 * Math.cos(a * 9);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return merge([
    [g, '#ffffff', '#ffe8c8'],
    [at(new THREE.CylinderGeometry(0.05, 0.11, 0.55, 6), 0.05, 3.45, 0, 1, 1, 1, 0, 0, -0.3), '#7a5b3c'],
    [
      at(
        new THREE.CylinderGeometry(0.44, 0.44, 0.2, 14, 1, false, 0, Math.PI * 2),
        0,
        0.62,
        1.5,
        1,
        1,
        1.35,
        Math.PI / 2,
      ),
      '#6b4630',
    ],
    [at(new THREE.BoxGeometry(0.88, 0.62, 0.2), 0, 0.31, 1.52), '#6b4630'],
    [at(ball(6, 5), 0.24, 0.62, 1.64, 0.05), '#ffd873'],
  ]);
};
export const windowGeometry = () => {
  const parts = [];
  for (const [a, y, r] of [
    [0.95, 1.05, 1.56],
    [-0.95, 1.05, 1.56],
    [2.4, 1.0, 1.57],
    [-2.4, 1.0, 1.57],
    [0, 2.68, 0.66],
  ]) {
    const g = new THREE.SphereGeometry(0.21, 9, 7);
    g.scale(1, 1, 0.35);
    g.rotateY(a);
    g.translate(Math.sin(a) * r, y, Math.cos(a) * r);
    parts.push([g, '#fff']);
  }
  return merge(parts);
};

export function storeModel(hue) {
  const g = new THREE.Group(),
    m = new THREE.MeshLambertMaterial({ vertexColors: true }),
    parts = [[at(new THREE.CylinderGeometry(2.7, 2.85, 0.35, 20), 0, 0.17, 0), '#cdb692', '#e2cfae']];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + 0.52;
    parts.push([
      at(new THREE.CylinderGeometry(0.11, 0.14, 2.5, 7), Math.cos(a) * 2.25, 1.55, Math.sin(a) * 2.25),
      '#7d5d43',
    ]);
  }
  parts.push(
    [
      lathe(
        [
          [2.95, 2.62],
          [2.85, 2.8],
          [1.9, 3.35],
          [0.8, 4.25],
          [0.22, 5.0],
          [0.01, 5.2],
        ],
        12,
      ),
      hue[0],
      hue[1],
    ],
    [at(ball(8, 6), 0, 5.25, 0, 0.2), '#ffd873'],
  );
  const body = new THREE.Mesh(merge(parts), m);
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  const food = new THREE.Mesh(foodGeometry(), m),
    wood = new THREE.Mesh(woodGeometry(), m);
  food.position.set(0.85, 0.35, 0.5);
  wood.position.set(-0.9, 0.35, -0.2);
  food.castShadow = wood.castShadow = true;
  g.add(food, wood);
  return { group: g, food, wood };
}

// People: a robe, a head, a cap of hair and two arms, each drawn in bulk.
export const folkParts = () => ({
  robe: merge([
    [
      lathe(
        [
          [0.01, 0],
          [0.33, 0.02],
          [0.36, 0.1],
          [0.25, 0.55],
          [0.17, 0.85],
          [0.1, 0.95],
          [0.01, 0.96],
        ],
        11,
      ),
      '#fff',
    ],
    [at(new THREE.TorusGeometry(0.262, 0.035, 5, 12), 0, 0.52, 0, 1, 1, 1, Math.PI / 2), '#d8c8a8'],
  ]),
  head: merge([
    [at(ball(11, 8), 0, 1.16, 0, 0.215, 0.225, 0.21), '#fff'],
    [at(ball(5, 4), 0.08, 1.18, 0.195, 0.028), '#221a20'],
    [at(ball(5, 4), -0.08, 1.18, 0.195, 0.028), '#221a20'],
  ]),
  hair: merge([
    [at(new THREE.SphereGeometry(1, 11, 6, 0, 6.2832, 0, 1.75), 0, 1.2, -0.025, 0.24, 0.235, 0.235, -0.35), '#fff'],
    [at(ball(7, 5), 0, 1.41, -0.06, 0.09), '#fff'],
  ]),
  arm: merge([[at(new THREE.CapsuleGeometry(0.065, 0.3, 3, 7), 0, -0.2, 0), '#fff']]),
});

// Points along +z.
export function boatModel() {
  const hull = new THREE.CylinderGeometry(1.5, 0.9, 6.4, 12, 1, false, 0, Math.PI);
  hull.rotateX(Math.PI / 2);
  hull.rotateZ(-Math.PI / 2);
  hull.scale(1, 1.1, 1);
  hull.translate(0, 0.9, 0);
  const sail = (w, h, z, lean) => {
    const g = new THREE.BufferGeometry();
    const p = [0, 1.6, z, 0, 1.6 + h, z + lean, w * 0.35, 1.8, z - w];
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    return g;
  };
  return merge([
    [hull, '#7a4a2e', '#c98a4b'],
    [new THREE.BoxGeometry(2.6, 0.12, 5.8).translate(0, 0.92, 0), '#e0b98a'],
    [new THREE.CylinderGeometry(0.09, 0.12, 7, 7).translate(0, 4.2, 0.4), '#7a4a2e'],
    [sail(3.4, 5.6, 0.2, 0), '#fff6e4', '#ffd9a0'],
    [sail(-2.3, 4.6, 0.7, -0.2), '#ff8a66', '#ffc857'],
  ]);
}

export function spireModel() {
  // A tall seashell: a tube coiled up into a point.
  const turns = 6.5,
    seg = 300,
    ring = 14,
    pos = [],
    idx = [],
    uvT = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg,
      a = t * turns * 6.283,
      s = (1 - t) ** 1.15 + 0.015,
      R = 2.5 * s,
      r = 1.95 * s,
      y = 16.5 * (1 - (1 - t) ** 1.35) + r * 0.7;
    for (let j = 0; j <= ring; j++) {
      const b = (j / ring) * 6.283,
        d = R + Math.cos(b) * r;
      pos.push(Math.cos(a) * d, y + Math.sin(b) * r * 1.1, Math.sin(a) * d);
      uvT.push(t, j / ring);
    }
    if (i < seg)
      for (let j = 0; j < ring; j++) {
        const n = i * (ring + 1) + j;
        idx.push(n, n + 1, n + ring + 1, n + 1, n + ring + 2, n + ring + 1);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvT, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const col = [],
    a = C('#fff'),
    b = C('#e9b9a6');
  for (let i = 0; i < uvT.length / 2; i++) {
    const m = 0.5 + 0.5 * Math.sin(uvT[i * 2] * 420 * (1 - uvT[i * 2] * 0.5)),
      k = m * m * 0.55;
    col.push(lerp(a.r, b.r, k), lerp(a.g, b.g, k), lerp(a.b, b.b, k));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function glyphTexture(shape) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.lineWidth = 11;
  x.lineCap = x.lineJoin = 'round';
  x.strokeStyle = '#fff';
  x.beginPath();
  SHAPES[shape].forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](14 + a * 100, 14 + b * 100));
  x.stroke();
  return new THREE.CanvasTexture(c);
}

// Brightest at the foot, gone by the top (for additive light beams).
export function fadeUp(g) {
  const p = g.attributes.position,
    c = [];
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  for (let i = 0; i < p.count; i++) {
    const k = 1 - (p.getY(i) - min.y) / (max.y - min.y);
    c.push(k * k, k * k, k * k);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}
