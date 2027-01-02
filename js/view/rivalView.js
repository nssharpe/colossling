// The other hands over the sea and the creatures they brought, the straw one to practice on, and corked shells.
// Each hand is its own thing: loose change and buttons, lace and thistledown, and a mitten with nobody in it.
import * as THREE from 'three';
import { merge } from './models.js';
import { at, ball, lathe, lump, tube, sheet } from './scenery.js';
import { sculpt, makeSkeleton, coatMaterial } from './sculpt.js';
import { CreatureView } from './creatureView.js';
import { clamp, damp, lerp, dist2, makeRng } from '../util.js';
import { RIVALS, claimed } from '../sim/rivals.js';

// Colors and clothes of their own, so nobody mistakes one of these for the player's.
export const PETS = {
  groat: {
    pal: {
      main: '#5c9c86',
      belly: '#ecdcaa',
      accent: '#c58a3c',
      horn: '#b98232',
      glow: '#ffe9a0',
      eye: '#fff8e6',
      lit: '#ffd257',
    },
    paint: { p: 'spots', c: 1 },
    wear: { neck: 'bell' },
  },
  thistle: {
    pal: {
      main: '#c393b2',
      belly: '#fdeef3',
      accent: '#7c4f8c',
      horn: '#f0dcc0',
      glow: '#ffe0f2',
      eye: '#fffafc',
      lit: '#ffd0ea',
    },
    paint: { p: 'swirl', c: 5 },
    wear: { neck: 'beads', head: 'shellcrown' },
  },
  nobody: {
    pal: {
      main: '#90a5b0',
      belly: '#eef2f0',
      accent: '#566f84',
      horn: '#6c7f8c',
      glow: '#dff2ff',
      eye: '#f7fbff',
      lit: '#bfe6ff',
    },
    paint: { p: 'bands', c: 2 },
    wear: { neck: 'scarf' },
  },
  straw: {
    pal: {
      main: '#dcb95c',
      belly: '#f3e0a0',
      accent: '#b07f2e',
      horn: '#8a6a3a',
      glow: '#fff0bf',
      eye: '#f7edd2',
      lit: '#ffe08a',
    },
    wear: { head: 'sunhat', neck: 'scarf' },
  },
};
export const HUES = { groat: '#e0a030', thistle: '#a45cc8', nobody: '#5f8fb8' };

// ---- skinned from loose pieces: [bone, geometry, color, top color] --------------------------------
function rigged(list, sk) {
  const g = merge(list.map(([, ...p]) => p)),
    n = g.attributes.position.count,
    ix = new Uint16Array(n * 4),
    wt = new Float32Array(n * 4);
  let i = 0;
  for (const [bone, geo] of list)
    for (let k = 0; k < geo.attributes.position.count; k++, i++) {
      ix[i * 4] = sk.index[bone];
      wt[i * 4] = 1;
    }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(ix, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(wt, 4));
  return g;
}
const skinned = (geo, mat, sk, root = true) => {
  const m = new THREE.SkinnedMesh(geo, mat);
  if (root) m.add(sk.list[0]);
  m.bind(new THREE.Skeleton(sk.list));
  m.frustumCulled = false;
  m.castShadow = true;
  return m;
};

// Hands stand up on their wrists, palm forward, fingers in the air.
const FINGERS = [
  ['f0', 0.36, 0.46, 0.34, 0.3, 0.26],
  ['f1', 0.13, 0.52, 0.4, 0.34, 0.28],
  ['f2', -0.12, 0.5, 0.37, 0.32, 0.27],
  ['f3', -0.35, 0.42, 0.28, 0.25, 0.22],
];
const joints = () => {
  const J = [
    ['wrist', null, [0, 0, 0]],
    ['palm', 'wrist', [0, 0.25, 0]],
  ];
  for (const [n, x, y, a, b] of FINGERS)
    J.push(
      [n + 'a', 'palm', [x, y + 0.42, 0]],
      [n + 'b', n + 'a', [x * 1.1, y + 0.42 + a, 0]],
      [n + 'c', n + 'b', [x * 1.15, y + 0.42 + a + b, 0]],
    );
  J.push(['ta', 'palm', [0.4, 0.42, 0.06]], ['tb', 'ta', [0.68, 0.7, 0.1]], ['tc', 'tb', [0.82, 0.98, 0.12]]);
  return J;
};
// Curl and spread for the four fingers and thumb. `beat` ripples along them.
function pose(b, t, curl, spread, beat = 0) {
  FINGERS.forEach(([n, x], i) => {
    const c = curl + Math.sin(t * 2.1 + i * 0.7) * 0.05 + Math.max(0, Math.sin(t * 5 - i * 0.8)) * beat;
    b[n + 'a'].rotation.set(c * 0.8, 0, -x * spread);
    b[n + 'b'].rotation.x = c;
    b[n + 'c'].rotation.x = c * 0.8;
  });
  b.ta.rotation.set(curl * 0.5, 0, 0.1 - spread * 0.2);
  b.tb.rotation.set(curl * 0.5, -curl * 0.3, curl * 0.2);
  b.tc.rotation.x = curl * 0.4;
}

// ---- Groat: whatever fell down the back of the world ----------------------------------------------
const COINS = [
    ['#c9922f', '#f3cf6e'],
    ['#a65c34', '#dd9a63'],
    ['#9aa2a2', '#e2e7e2'],
    ['#d6a13a', '#ffe08c'],
  ],
  BUTTONS = [
    ['#b8392f', '#ef7363'],
    ['#1f7a72', '#5cc0b2'],
    ['#e8dcc0', '#fffaf0'],
    ['#3a4f8f', '#7f99e0'],
  ];
const coin = (r, h) =>
  lathe(
    [
      [0.001, 0.62 * h],
      [r * 0.7, 0.62 * h],
      [r * 0.78, h],
      [r, h],
      [r, -h],
      [r * 0.78, -h],
      [r * 0.7, -0.62 * h],
      [0.001, -0.62 * h],
    ],
    16,
  );
function groat() {
  const sk = makeSkeleton(joints()),
    list = [],
    R = makeRng(5);
  let n = 0;
  const put = (bone, x, y, z, r, rx, ry = 0, rz = 0, h = 0.045, kind = null) => {
    const btn = kind === 'b' || (kind === null && R() < 0.24),
      [a, b] = (btn ? BUTTONS : COINS)[n++ % 4];
    list.push([bone, at(coin(r, h), x, y, z, 1, 1, 1, rx, ry, rz), a, b]);
    if (btn)
      for (const [u, v] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        const g = new THREE.CylinderGeometry(r * 0.13, r * 0.13, h * 2.1, 6);
        g.translate(u * r * 0.27, 0, v * r * 0.27);
        list.push([bone, at(g, x, y, z, 1, 1, 1, rx, ry, rz), '#241a22']);
      }
  };
  // Each finger is a short stack, threaded end to end.
  for (const [f, x, y, a, b, r] of FINGERS) {
    const y0 = y + 0.42;
    [
      ['a', 0, a, 1],
      ['b', a, b, 1.1],
      ['c', a + b, b * 0.85, 1.15],
    ].forEach(([s, from, len, kx], j) => {
      const m = Math.max(2, Math.round(len / 0.098));
      for (let i = 0; i < m; i++)
        put(
          f + s,
          x * kx + (R() - 0.5) * 0.02,
          y0 + from + ((i + 0.5) / m) * len,
          (R() - 0.5) * 0.025,
          r * 0.56 * (1 - j * 0.09),
          (R() - 0.5) * 0.14,
          0,
          (R() - 0.5) * 0.14,
          0.041,
        );
    });
  }
  for (const [s, p, q, m] of [
    ['ta', [0.4, 0.42, 0.06], [0.68, 0.7, 0.1], 4],
    ['tb', [0.68, 0.7, 0.1], [0.82, 0.98, 0.12], 4],
    ['tc', [0.82, 0.98, 0.12], [0.9, 1.2, 0.13], 3],
  ])
    for (let i = 0; i < m; i++) {
      const u = (i + 0.5) / m;
      put(
        s,
        lerp(p[0], q[0], u),
        lerp(p[1], q[1], u),
        lerp(p[2], q[2], u),
        0.16 - (s === 'tc' ? 0.03 : 0),
        0,
        0,
        -0.6,
        0.041,
      );
    }
  // Overlapping like scales, front and back, over a lumpy purse of a palm.
  list.push(['palm', at(lump(ball(16, 12), 0.08, 3), 0, 0.52, 0, 0.44, 0.44, 0.15), '#5a3c26', '#7d5836']);
  for (const side of [1, -1])
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 4 + (j % 2); i++) {
        const x = (i - (3 + (j % 2)) / 2) * 0.235,
          y = 0.16 + j * 0.19,
          d = 1 - (x / 0.56) ** 2 - ((y - 0.52) / 0.62) ** 2;
        if (d > 0.08)
          put(
            'palm',
            x,
            y,
            side * (0.1 + 0.11 * Math.sqrt(d)),
            0.145 + R() * 0.03,
            side * (Math.PI / 2 - 0.3),
            0,
            x * 0.5,
            0.03,
          );
      }
  for (let i = 0; i < 6; i++)
    put(
      'wrist',
      (R() - 0.5) * 0.05,
      0.08 - i * 0.1,
      (R() - 0.5) * 0.05,
      0.3 - i * 0.028,
      (R() - 0.5) * 0.12,
      0,
      (R() - 0.5) * 0.12,
      0.045,
    );
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.22 }),
    group = new THREE.Group();
  group.add(skinned(rigged(list, sk), mat, sk));
  // One coin that never stops being flipped.
  const spare = new THREE.Mesh(merge([[coin(0.19, 0.035), ...COINS[3]]]), mat);
  spare.castShadow = true;
  group.add(spare);
  return {
    group,
    update(t, s) {
      pose(sk.bones, t, 0.32 + s.act * 0.5, 0.35, 0.35);
      sk.bones.wrist.rotation.set(0, Math.sin(t * 0.8) * 0.3, Math.sin(t * 1.1) * 0.08);
      const u = (t * 0.55) % 1;
      spare.position.set(0.72 - Math.sin(u * 3.14) * 0.15, 1.35 + Math.sin(u * 3.14) * 0.95, 0.25);
      spare.rotation.set(t * 11, 0, 0.3);
    },
  };
}

// ---- Madam Thistledrift: a lace glove that has seen better theaters ----------------------------------
function laceTexture() {
  const n = 256,
    c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff';
  x.fillRect(0, 0, n, n);
  x.globalCompositeOperation = 'destination-out';
  const hole = (u, v, r) => {
    x.beginPath();
    x.arc(u * n, v * n, r * n, 0, 6.3);
    x.fill();
  };
  for (let i = 0; i < 4; i++) {
    const u = (i + 0.5) / 4;
    for (let k = 0; k < 7; k++) hole(u + Math.cos(k * 0.9) * 0.07, 0.42 + Math.sin(k * 0.9) * 0.075, 0.021);
    hole(u, 0.42, 0.016);
    hole(u + 0.125, 0.2, 0.034);
    hole(u + 0.125, 0.68, 0.03);
    for (const d of [-0.045, 0, 0.045]) hole(u + d, 0.85, 0.012);
    x.beginPath();
    x.moveTo((u - 0.125) * n, n);
    x.quadraticCurveTo((u - 0.125) * n, 0.9 * n, (u - 0.09) * n, 0.96 * n);
    x.lineTo((u - 0.125) * n, n);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
function ruffle(r0, r1, y0, y1, waves, deep, reps) {
  const nu = 96,
    nv = 6,
    P = [],
    U = [],
    I = [];
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const a = (i / nu) * Math.PI * 2,
        v = j / nv,
        r = lerp(r0, r1, v ** 0.8) + Math.sin(a * waves) * deep * v;
      P.push(Math.cos(a) * r, lerp(y0, y1, v) + Math.cos(a * waves) * deep * 0.35 * v, Math.sin(a) * r);
      U.push((i / nu) * reps, 1 - v);
    }
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j;
      I.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
const tuft = () => {
  const p = [[at(ball(6, 5), 0, -0.2, 0, 0.022, 0.05, 0.022), '#7a5a3a']];
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4,
      k = 0.35 + (i % 4) * 0.2,
      d = [Math.cos(a) * k, 0.55, Math.sin(a) * k],
      l = Math.hypot(...d);
    p.push([
      tube(
        [
          [0, -0.16, 0],
          [(d[0] / l) * 0.12, 0.02, (d[2] / l) * 0.12],
          [(d[0] / l) * 0.26, 0.16, (d[2] / l) * 0.26],
        ],
        [0.007, 0.004],
        3,
        4,
      ),
      '#ffffff',
    ]);
  }
  return merge(p);
};
function thistle() {
  const sk = makeSkeleton(joints()),
    ix = sk.index,
    slim = 0.72,
    coat = coatMaterial({ roughness: 0.7, scale: 2.4 }),
    u = coat.userData.u;
  u.uMain.value.set('#e9dcee');
  u.uBelly.value.set('#fff8fb');
  u.uAccent.value.set('#9a62b4');
  const q = [
    { bone: ix.palm, tone: 0, a: [0, 0.52, 0], r: [0.38, 0.42, 0.13] },
    { bone: ix.wrist, tone: 0, a: [0, 0.15, 0], b: [0, -0.4, 0], r: 0.19, r2: 0.15 },
    { bone: ix.ta, tone: 0, a: [0.3, 0.36, 0.05], b: [0.68, 0.7, 0.1], r: 0.12, r2: 0.09 },
    { bone: ix.tb, tone: 0, a: [0.68, 0.7, 0.1], b: [0.82, 0.98, 0.12], r: 0.088, r2: 0.075 },
    { bone: ix.tc, tone: 2, a: [0.82, 0.98, 0.12], b: [0.92, 1.24, 0.14], r: 0.072, r2: 0.03 },
  ];
  for (const [n, x, y, a, b, r] of FINGERS) {
    const y0 = y + 0.42,
      w = r * 0.5 * slim;
    q.push(
      { bone: ix[n + 'a'], tone: 0, a: [x, y0 - 0.08, 0], b: [x * 1.1, y0 + a, 0], r: w * 1.1, r2: w, melt: 0.05 },
      {
        bone: ix[n + 'b'],
        tone: 0,
        a: [x * 1.1, y0 + a, 0],
        b: [x * 1.15, y0 + a + b, 0],
        r: w,
        r2: w * 0.88,
        melt: 0.05,
      },
      {
        bone: ix[n + 'c'],
        tone: 2,
        a: [x * 1.15, y0 + a + b, 0],
        b: [x * 1.18, y0 + a + b * 1.95, 0],
        r: w * 0.86,
        r2: w * 0.3,
        melt: 0.05,
      },
    );
  }
  const group = new THREE.Group();
  group.add(skinned(sculpt(q, { cell: 0.036, melt: 0.08, boneSharp: 24, toneSharp: 30 }), coat, sk));
  const map = laceTexture(),
    lace = (color) =>
      new THREE.MeshStandardMaterial({ map, color, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 }),
    hang = (bone, o) => {
      o.castShadow = true;
      sk.bones[bone].add(o);
      return o;
    };
  hang('wrist', new THREE.Mesh(ruffle(0.2, 0.62, 0.12, -0.12, 11, 0.07, 6), lace('#fffaf4')));
  hang('wrist', new THREE.Mesh(ruffle(0.18, 0.74, -0.06, -0.42, 9, 0.09, 7), lace('#d9b8e6')));
  hang('wrist', new THREE.Mesh(ruffle(0.17, 0.56, -0.26, -0.78, 8, 0.08, 6), lace('#fffaf4')));
  const gem = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.085, 0),
    new THREE.MeshStandardMaterial({
      color: '#b03a8c',
      emissive: '#7a1f63',
      emissiveIntensity: 0.5,
      roughness: 0.15,
      flatShading: true,
    }),
  );
  gem.position.set(0, 0.2, 0.085);
  hang('f1a', gem);
  // The fan, pleated, held between finger and thumb.
  const pleats = 26,
    wide = 2.1,
    P = [],
    U = [],
    I = [];
  for (let i = 0; i <= pleats; i++)
    for (const v of [0.16, 1]) {
      const a = (i / pleats - 0.5) * wide;
      P.push(Math.sin(a) * v * 1.15, Math.cos(a) * v * 1.15, (i % 2 ? 0.035 : -0.035) * v);
      U.push((i / pleats) * 5, 1 - v);
    }
  for (let i = 0; i < pleats; i++) {
    const a = i * 2;
    I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  fg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  fg.setIndex(I);
  fg.computeVertexNormals();
  const fan = new THREE.Group();
  fan.add(new THREE.Mesh(fg, lace('#ec9ccb')));
  fan.children[0].castShadow = true;
  const ribs = [];
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6 - 0.5) * wide;
    ribs.push([at(new THREE.CylinderGeometry(0.012, 0.016, 1.12, 5), 0, 0.56, 0), '#5c3550']);
    const g = ribs[i][0];
    g.rotateZ(-a);
  }
  fan.add(new THREE.Mesh(merge(ribs), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 })));
  fan.position.set(0.1, 0.2, 0.05);
  fan.rotation.set(0.2, -0.3, -0.7);
  sk.bones.tb.add(fan);
  const N = 16,
    seeds = new THREE.InstancedMesh(
      tuft(),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#6a5870', emissiveIntensity: 0.5 }),
      N,
    ),
    M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    E = new THREE.Euler(),
    V = new THREE.Vector3(),
    S = new THREE.Vector3();
  seeds.frustumCulled = false;
  group.add(seeds);
  return {
    group,
    update(t, s) {
      pose(sk.bones, t, 0.18 + 0.12 * Math.sin(t * 0.9), 0.75);
      sk.bones.wrist.rotation.set(
        0.12 * Math.sin(t * 0.7),
        Math.sin(t * 0.5) * 0.5,
        Math.sin(t * 1.2) * 0.16 + s.act * 0.4 * Math.sin(t * 6),
      );
      fan.rotation.y = -0.3 + Math.sin(t * (5 + s.act * 6)) * 0.4;
      fan.scale.x = 0.75 + 0.25 * Math.sin(t * 0.6);
      for (let i = 0; i < N; i++) {
        const o = i * 1.7,
          r = 1.1 + 0.7 * Math.sin(t * 0.21 + o * 2),
          a = t * (0.25 + (i % 3) * 0.08) + o,
          y = 0.7 + 1.1 * Math.sin(t * 0.33 + o);
        M.compose(
          V.set(Math.cos(a) * r, y, Math.sin(a) * r),
          Q.setFromEuler(E.set(Math.sin(t + o) * 0.4, a, Math.cos(t * 0.8 + o) * 0.4)),
          S.setScalar(0.8 + 0.35 * Math.sin(o)),
        );
        seeds.setMatrixAt(i, M);
      }
      seeds.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---- Old Nobody: a mitten, and that's all -----------------------------------------------------------
function nobody() {
  const sk = makeSkeleton([
      ['m0', null, [0, 0, 0]],
      ['m1', 'm0', [0, 0.35, 0]],
      ['m2', 'm1', [0, 0.85, 0]],
      ['m3', 'm2', [0, 1.3, 0]],
      ['t1', 'm1', [0.34, 0.5, 0.02]],
      ['t2', 't1', [0.62, 0.78, 0.04]],
    ]),
    ix = sk.index;
  // Knitted, so the outline has rows in it. Stripes are made of tones.
  const q = [];
  for (let i = 0; i < 17; i++) {
    const y = 0.02 + i * 0.1,
      w = 0.36 + 0.12 * Math.sin(clamp(i / 13) * 2.3) - (i > 13 ? (i - 13) ** 1.6 * 0.045 : 0),
      bone = i < 4 ? ix.m0 : i < 9 ? ix.m1 : i < 13 ? ix.m2 : ix.m3;
    q.push({
      bone,
      tone: [5, 6, 10].includes(i) ? 1 : i === 8 ? 2 : 0,
      a: [0, y, 0],
      r: [Math.max(0.12, w), 0.088, Math.max(0.09, w * 0.46)],
      melt: 0.075,
    });
  }
  for (let i = 0; i < 6; i++) {
    const u = i / 5;
    q.push({
      bone: u < 0.5 ? ix.t1 : ix.t2,
      tone: 0,
      a: [lerp(0.32, 0.78, u), lerp(0.46, 1.0, u), 0.03],
      r: [0.14 - u * 0.025, 0.1, 0.12 - u * 0.02],
      melt: 0.05,
    });
  }
  const coat = coatMaterial({ roughness: 0.95, scale: 5 }),
    u = coat.userData.u;
  u.uMain.value.set('#7c97b4');
  u.uBelly.value.set('#f3ecda');
  u.uAccent.value.set('#d9a441');
  const group = new THREE.Group();
  group.add(skinned(sculpt(q, { cell: 0.034, melt: 0.075, boneSharp: 12, toneSharp: 40 }), coat, sk));
  const wool = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }),
    dark = new THREE.MeshBasicMaterial({ color: '#141a26' });
  // A ribbed cuff, open at the bottom, with nothing inside.
  const cuff = lathe(
    [
      [0.3, 0.12],
      [0.41, 0.06],
      [0.43, -0.12],
      [0.4, -0.38],
      [0.36, -0.4],
      [0.35, -0.1],
    ],
    48,
  );
  {
    const p = cuff.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)),
        k = 1 + 0.035 * Math.sign(Math.sin(a * 16));
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k * 0.62);
    }
    cuff.computeVertexNormals();
  }
  const c = new THREE.Mesh(merge([[cuff, '#e8dfc8', '#fff9ea']]), wool),
    hollow = new THREE.Mesh(new THREE.CircleGeometry(0.35, 24).rotateX(Math.PI / 2).scale(1, 1, 0.62), dark);
  hollow.position.y = -0.24;
  c.castShadow = true;
  sk.bones.m0.add(c, hollow);
  // A patch, neatly sewn by somebody a long time ago, and one loose end.
  const patch = [[at(new THREE.BoxGeometry(0.26, 0.26, 0.03), 0, 0, 0, 1, 1, 1, 0, 0, 0.18), '#c2563f', '#dd7a58']];
  for (let i = 0; i < 12; i++) {
    const s = Math.floor(i / 3),
      k = ((i % 3) - 1) * 0.085,
      [x, y] = [
        [k, 0.13],
        [0.13, k],
        [k, -0.13],
        [-0.13, k],
      ][s];
    patch.push([at(new THREE.BoxGeometry(0.018, 0.075, 0.02), x, y, 0.02, 1, 1, 1, 0, 0, s % 2 ? 1.57 : 0), '#fff2d0']);
  }
  const pm = new THREE.Mesh(merge(patch), wool);
  pm.position.set(-0.12, 0.12, 0.215);
  pm.rotation.set(-0.06, -0.1, 0.12);
  sk.bones.m1.add(pm);
  const yarn = new THREE.Mesh(
    merge([
      [
        tube(
          [
            [0.3, -0.36, 0.1],
            [0.36, -0.62, 0.16],
            [0.26, -0.86, 0.06],
            [0.36, -1.08, 0.12],
            [0.3, -1.3, 0.02],
          ],
          0.018,
          20,
          5,
        ),
        '#e8dfc8',
      ],
    ]),
    wool,
  );
  sk.bones.m0.add(yarn);
  return {
    group,
    update(t, s) {
      const b = sk.bones,
        wave = Math.sin(t * 3.2) * (0.12 + s.act * 0.3 + s.near * 0.14);
      b.m0.rotation.set(0.05 * Math.sin(t * 0.7), Math.sin(t * 0.37) * 0.35, wave * 0.5);
      b.m1.rotation.set(0.06, 0, wave * 0.5);
      b.m2.rotation.set(0.22 + 0.06 * Math.sin(t * 0.9) - s.near * 0.15, 0, wave * 0.8);
      b.m3.rotation.set(0.6 - s.near * 0.45 + 0.08 * Math.sin(t * 1.3), 0, wave);
      b.t1.rotation.z = 0.15 * Math.sin(t * 1.1);
      b.t2.rotation.z = 0.12 + s.act * 0.3 * Math.sin(t * 7);
      yarn.rotation.z = Math.sin(t * 0.8) * 0.12;
    },
  };
}
const HANDS = { groat, thistle, nobody };
export const rivalHand = (id) => HANDS[id]();

// ---- a corked shell -------------------------------------------------------------------------------
export function whelkGeometry() {
  // A tube wound round a leaning axis, wider with every turn, with a cork where the last turn opens.
  const turns = 4.3,
    seg = 150,
    ring = 14,
    P = [],
    I = [],
    K = [],
    spot = (t) => {
      const k = Math.exp(3.1 * (t - 1)),
        a = t * turns * 6.283;
      return { k, a, R: 0.24 * k, r: 0.31 * k, y: 0.98 * (1 - k) };
    };
  for (let i = 0; i <= seg; i++) {
    const { k, a, R, r, y } = spot(i / seg),
      knob = 1 + 0.07 * Math.max(0, Math.sin(a * 5));
    for (let j = 0; j <= ring; j++) {
      const b = (j / ring) * 6.283,
        d = R + Math.cos(b) * r * knob;
      P.push(Math.cos(a) * d, y + Math.sin(b) * r * 1.12, Math.sin(a) * d);
      const m = 0.5 + 0.5 * Math.sin(b * 3 + 0.8),
        v = 1 - 0.3 * m ** 3;
      K.push(v, v * (1 - 0.05 * m), v * (1 - 0.1 * m));
      void k;
    }
    if (i < seg)
      for (let j = 0; j < ring; j++) {
        const n = i * (ring + 1) + j;
        I.push(n, n + 1, n + ring + 1, n + 1, n + ring + 2, n + ring + 1);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const e = spot(1),
    dir = e.a + Math.PI / 2,
    x = Math.cos(e.a) * e.R,
    z = Math.sin(e.a) * e.R,
    put = (o, f) => {
      o.rotateX(Math.PI / 2);
      o.rotateY(-dir + Math.PI / 2);
      o.translate(x + Math.cos(dir) * f, e.y, z + Math.sin(dir) * f);
      return o;
    },
    cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n);
  const tail = lathe(
      [
        [0.012, -0.46],
        [0.06, -0.3],
        [0.15, -0.12],
        [0.3, 0.06],
      ],
      14,
    ),
    all = merge([
      [g, '#ffffff'],
      [tail, '#d9cfc0', '#ffffff'],
      [put(new THREE.TorusGeometry(0.31, 0.06, 8, 20).rotateX(Math.PI / 2), 0.02), '#fff4dc'],
      [put(cyl(0.29, 0.26, 0.2, 14), 0.08), '#b57d48'],
      [put(cyl(0.3, 0.29, 0.07, 14), 0.2), '#e2b27a'],
    ]);
  const c = all.attributes.color.array;
  for (let i = 0; i < K.length; i++) c[i] = K[i];
  all.rotateY(-dir + 0.5);
  all.rotateZ(-1.02);
  all.rotateY(0.35);
  all.computeBoundingBox();
  all.translate(-0.3, -all.boundingBox.min.y, 0);
  return all;
}
export const CORK = {
  bounty: '#ffc24d',
  rain: '#6fc4ff',
  mend: '#8dffa8',
  grove: '#a6e05c',
  fireball: '#ff7a3a',
  lightning: '#c3b3ff',
  ward: '#8fe3ff',
  gust: '#dff0e4',
  lantern: '#ffd98a',
  frost: '#cdf0ff',
  bubble: '#ffc6f0',
  slumber: '#b9a8ff',
  mighty: '#ffb03a',
  quake: '#d9ab7c',
  flock: '#fff2dc',
  dawn: '#ff9d6a',
  skyfall: '#dfe8ff',
};

// A pole in the middle of a village, saying whose it is for now.
function bannerFace(id) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 192;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = HUES[id];
  x.fillRect(0, 0, 128, 192);
  x.fillStyle = 'rgba(255,255,255,.22)';
  x.fillRect(0, 0, 128, 16);
  x.fillRect(0, 176, 128, 16);
  x.fillStyle = x.strokeStyle = '#fff6df';
  x.lineWidth = 9;
  x.lineCap = 'round';
  if (id === 'groat') {
    x.beginPath();
    x.arc(64, 96, 38, 0, 6.3);
    x.stroke();
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      x.beginPath();
      x.arc(64 + a * 12, 96 + b * 12, 6, 0, 6.3);
      x.fill();
    }
  } else if (id === 'thistle') {
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * 0.3;
      x.lineWidth = 5;
      x.beginPath();
      x.moveTo(64, 112);
      x.lineTo(64 + Math.cos(a) * 56, 112 + Math.sin(a) * 56);
      x.stroke();
    }
    x.beginPath();
    x.ellipse(64, 124, 17, 21, 0, 0, 6.3);
    x.fill();
  } else {
    x.beginPath();
    x.ellipse(58, 88, 28, 40, 0, 0, 6.3);
    x.fill();
    x.beginPath();
    x.ellipse(92, 102, 11, 23, 0.6, 0, 6.3);
    x.fill();
    x.fillRect(32, 132, 54, 16);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
class Banner {
  constructor(id) {
    this.group = new THREE.Group();
    this.group.add(
      new THREE.Mesh(
        merge([
          [at(new THREE.CylinderGeometry(0.1, 0.13, 6.4, 8), 0, 3.2, 0), '#6d5138', '#9a7650'],
          [at(ball(10, 8), 0, 6.5, 0, 0.22), HUES[id]],
          [at(new THREE.CylinderGeometry(0.06, 0.06, 2.1, 6), 0.85, 6.1, 0, 1, 1, 1, 0, 0, Math.PI / 2), '#9a7650'],
        ]),
        new THREE.MeshLambertMaterial({ vertexColors: true }),
      ),
    );
    this.g = new THREE.PlaneGeometry(1.6, 2.4, 8, 8).translate(0.95, 4.85, 0);
    this.flat = this.g.attributes.position.array.slice();
    const m = new THREE.Mesh(this.g, new THREE.MeshLambertMaterial({ map: bannerFace(id), side: THREE.DoubleSide }));
    this.group.add(m);
    this.group.traverse((o) => {
      o.castShadow = true;
    });
    this.up = 0;
  }
  update(dt, t, on) {
    this.up = damp(this.up, on ? 1 : 0, 3, dt);
    this.group.visible = this.up > 0.02;
    this.group.scale.set(1, Math.max(0.01, this.up), 1);
    if (!this.group.visible) return;
    const p = this.g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = this.flat[i * 3],
        y = this.flat[i * 3 + 1],
        k = (6.05 - y) / 2.4;
      p.setZ(i, Math.sin(t * 2.4 + x * 2 - y * 1.3) * 0.2 * k);
    }
    p.needsUpdate = true;
    this.g.computeVertexNormals();
  }
}

// ---- all of it on the island ------------------------------------------------------------------------
const calm = { anim: 'idle', animT: 0, move: 0, sad: 0, glad: 0, energy: 1, hunger: 0.2, fat: 0.35, str: 0.3 },
  V = new THREE.Vector3();
// Every part of something, hidden ones too, shown for one frame so that its shaders (and its shadow's) are ready. Then back as it was.
export function reveal(g, on) {
  g.traverse((m) => {
    const u = m.userData;
    if (on) {
      u.was = [m.visible, m.frustumCulled];
      m.visible = true;
      m.frustumCulled = false;
    } else if (u.was) {
      [m.visible, m.frustumCulled] = u.was;
      delete u.was;
    }
  });
}
export class RivalView {
  constructor(w, group, fx) {
    this.w = w;
    this.fx = fx;
    this.root = new THREE.Group();
    group.add(this.root);
    const R = w.s.rival;
    this.pop = 0;
    this.act = this.near = 0;
    this.t = 0;
    if (R && R.st !== 'gone') {
      this.id = R.id;
      this.hand = HANDS[R.id]();
      this.hand.group.visible = false;
      this.root.add(this.hand.group);
      this.pet = this.make(R.id, RIVALS[R.id].species);
      this.banner = new Banner(R.id);
      this.banner.group.visible = false;
      this.root.add(this.banner.group);
    }
  }
  make(id, species) {
    const v = new CreatureView(species, PETS[id].pal);
    v.group.visible = false;
    v.id = id;
    this.root.add(v.group);
    return v;
  }
  // Everything is drawn once behind the loading card, so nothing stalls when somebody arrives.
  // In what they wear, and wherever the camera happens to be looking.
  warm(on) {
    if (on && this.pet)
      this.show(this.pet, { ...calm, x: 0, y: 0, z: 0, ry: 0, size: 1, align: RIVALS[this.id].align }, 0.016);
    for (const o of [this.hand?.group, this.pet?.group, this.banner?.group])
      if (o) {
        reveal(o, on);
        o.visible = on;
      }
  }
  size() {
    const c = this.w.s.creature;
    return c ? c.size * (c.big || 1) : 1;
  }
  update(dt, t) {
    const w = this.w,
      s = w.s,
      R = s.rival,
      T = s.tussle;
    this.t += dt;
    if (this.hand && R) {
      const here = R.st === 'here' || R.st === 'leave',
        want = R.st === 'leave' ? clamp(R.t / 2) : here ? 1 : 0;
      this.pop = damp(this.pop, want, 2.5, dt);
      const g = this.hand.group;
      g.visible = here && this.pop > 0.02;
      if (R.st === 'gone') this.pet.group.visible = false;
      if (g.visible) {
        const h = Math.max(0, w.h(R.x, R.z)),
          k = 2.5 + 0.28 * Math.min(6, this.size()),
          hx = w.hand.x,
          hz = w.hand.z;
        this.act = damp(this.act, s.t - (R.act ?? -99) < 3 ? 1 : 0, 4, dt);
        this.near = damp(this.near, dist2(hx, hz, R.x, R.z) < 14 ? 1 : 0, 3, dt);
        this.side = damp(this.side ?? 0, Math.atan2(hx - R.x, hz - R.z), 0.8, dt);
        this.y = h + 3.4 + k * 0.4 + Math.sin(t * 1.3) * 0.5 + (1 - this.pop) * 26;
        g.position.set(R.x, this.y, R.z);
        g.rotation.y = this.near > 0.4 ? this.side : R.ry * 0.3;
        g.scale.setScalar(k);
        this.hand.update(t, this);
        if (R.done === 'friend' && Math.random() < 0.03)
          this.fx.play({ kind: 'spark', x: R.x + (Math.random() - 0.5) * 4, y: this.y + 3, z: R.z, color: '#ffd9e6' });
        if (R.id === 'thistle' && Math.random() < 0.02)
          this.fx.play({
            kind: 'spark',
            x: R.x + (Math.random() - 0.5) * 8,
            y: this.y + 2,
            z: R.z + (Math.random() - 0.5) * 8,
            color: '#ffe9ff',
          });
      }
      const v = claimed(w);
      if (v) {
        this.banner.group.position.set(v.x + 2.6, w.h(v.x + 2.6, v.z + 2.2) - 0.1, v.z + 2.2);
        this.banner.group.rotation.y = 0.5;
      }
      this.banner.update(dt, t, !!v && here);
      const p = this.pet,
        F = T?.by === 'rival' ? T.foe : null;
      if (here || F) {
        const c = R.c,
          size = this.size() * (0.92 + 0.06 * R.skill) * (F ? 1 : Math.min(1, this.pop * 1.05));
        this.show(
          p,
          F
            ? { ...F }
            : {
                ...calm,
                ...c,
                align: RIVALS[R.id].align,
                y: Math.max(0, w.h(c.x, c.z)),
                size,
                glad: R.done === 'friend' && c.anim === 'idle' && t % 9 < 1.7 ? 0.5 : 0, // now and then it’s just pleased
              },
          dt,
        );
      } else p.group.visible = false;
    }
    const F = T && T.by !== 'rival' && !T.foe.kin ? T.foe : null; // one of the family is drawn as itself (littleView.js)
    if (F) {
      this.straw ||= this.make('straw', F.species);
      this.show(this.straw, F, dt);
    } else if (this.straw) this.straw.group.visible = false;
  }
  show(v, c, dt) {
    const P = PETS[v.id],
      o = this.w.s.creature,
      g = v.group;
    g.visible = true;
    g.position.set(c.x, c.y, c.z);
    g.rotation.y = c.ry;
    const near = o && dist2(o.x, o.z, c.x, c.z) < 30 + 4 * c.size;
    v.update(
      { ...calm, ...c, species: v.species, paint: P.paint, wear: P.wear, big: 1 },
      dt,
      near ? V.set(o.x, o.y + 1.8 * o.size * (o.big || 1), o.z) : null,
    );
  }
  dispose() {
    this.pet?.dispose();
    this.straw?.dispose();
    this.root.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      if (o.isSkinnedMesh) o.skeleton.dispose();
      o.geometry?.dispose();
      if (o.material) {
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
    this.root.removeFromParent();
  }
}
