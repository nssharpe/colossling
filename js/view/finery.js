// Things the creature can wear. FINERY_MODELS[id](species) gives one piece or several:
//   { bone, at: [x, y, z], obj }   obj hangs from that bone, `at` is in body space with the creature at rest
// and optionally: to + share (hangs partly from a second bone), clear (glass), lamp (a color: glows from here) with drop (how far it moves when the hat sinks),
// sink ([down, scale]: how it settles as the creature turns wicked), cling (moves with the skin under it, so it swells with a full belly), seat ([x, y, z]: where a passenger sits). creatureView.js bakes a whole outfit into one mesh.
import * as THREE from 'three';
import { clamp, lerp, makeRng } from '../util.js';
import { SPEC, dye, flower, fuse, limb, spike, twig } from './creatureView.js';

// hat: where its band sits. r: how wide the band is. tip: how far it tilts back. skull: head half-widths and middle, for straps.
// neck: middle of a collar, then its half-widths. fall: how far things hang from it. slope: how far it leans forward.
// back: a cape's shoulder line [y, z at the spine, half-width, z at the shoulders], hem [y, z, half-width]. basket: its middle. rib: girth of the chest. kite: where it floats.
// thick: how far fur stands off the limbs. sink: how a hat settles as wicked fur flattens.
export const FIT = {
  brambuck: {
    hat: [0, 2.43, 0.03],
    r: 0.29,
    tip: 0.1,
    skull: [0.36, 0.37, 0.04],
    neck: [0, 1.77, 0.03],
    ring: [0.32, 0.31],
    back: [1.74, -0.47, 0.44, 0.0],
    hem: [0.56, -0.92, 0.62],
    basket: [0, 1.62, -0.66],
    rib: [0.42, 0.46, 1.5, 0.01],
    kite: [-1.0, 3.3, -0.5],
  },
  puddlefin: {
    hat: [0, 2.47, -0.03],
    r: 0.255,
    tip: 0.22,
    skull: [0.5, 0.42, 0.06],
    neck: [0, 1.76, 0.03],
    ring: [0.31, 0.3],
    back: [1.79, -0.55, 0.41, 0.02],
    hem: [0.62, -0.82, 0.56],
    basket: [0, 1.62, -0.66],
    rib: [0.4, 0.425, 1.5, 0.04],
    kite: [-1.0, 3.2, -0.5],
  },
  owlmoth: {
    hat: [0, 2.55, 0],
    r: 0.3,
    tip: 0.12,
    skull: [0.46, 0.41, 0.02],
    neck: [0, 1.74, 0.04],
    ring: [0.44, 0.39],
    back: [1.76, -0.46, 0.17, -0.38],
    hem: [0.6, -0.9, 0.4],
    basket: [0, 1.7, -0.7],
    rib: [0.42, 0.42, 1.5, 0.045],
    kite: [-1.05, 3.4, -0.5],
  },
  kettleback: {
    hat: [0, 1.79, 0.32],
    r: 0.3,
    tip: 0.06,
    skull: [0.4, 0.33, 0.42],
    neck: [0, 1.25, 0.2],
    ring: [0.5, 0.46],
    slope: 0.42,
    back: [1.86, -0.52, 0.66, 0.02],
    hem: [0.4, -1.06, 0.8],
    basket: [0, 1.74, -0.66],
    rib: [0.72, 0.66, 0.98, -0.02],
    kite: [-1.15, 2.75, -0.6],
  },
  drowsel: {
    hat: [0, 2.27, 0.01],
    r: 0.415,
    sink: [-0.08, 0.98],
    tip: 0.14,
    skull: [0.42, 0.4, 0.03],
    neck: [0, 1.6, 0.06],
    ring: [0.44, 0.42],
    back: [1.62, -0.52, 0.52, 0.02],
    hem: [0.4, -0.95, 0.68],
    basket: [0, 1.5, -0.8],
    rib: [0.53, 0.5, 1.2, 0],
    kite: [-1.1, 3.1, -0.5],
    thick: 0.07,
  },
  gloamhare: {
    hat: [0, 2.45, 0.04],
    r: 0.255,
    tip: 0.1,
    skull: [0.29, 0.31, 0.05],
    neck: [0, 1.9, 0.02],
    ring: [0.2, 0.2],
    fall: 0.3,
    back: [1.84, -0.28, 0.3, 0.0],
    hem: [0.66, -0.84, 0.48],
    basket: [0, 1.6, -0.52],
    rib: [0.315, 0.29, 1.5, 0],
    kite: [-1.1, 3.6, -0.5],
  },
};
const TAU = Math.PI * 2,
  hue = new THREE.Color();
const mesh = (g, color = '#fff', fx) => {
  const m = new THREE.Mesh(g, dye(color));
  if (fx) m.userData.fx = fx;
  return m;
};
const put = (m, at, rot, scale) => {
  m.position.set(...at);
  if (rot) m.rotation.set(...rot);
  if (scale) m.scale.set(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
  return m;
};
const group = (...parts) => {
  const g = new THREE.Group();
  for (const p of parts.flat(9)) g.add(p);
  return g;
};
// A surface from a grid: at(u, v) => [x, y, z], closed around u unless told otherwise. color and fx may be functions of (u, v).
export function loft(nu, nv, at, color, { open = false, loop = false, fx } = {}) {
  const pos = [],
    col = [],
    ex = [],
    idx = [],
    w = open ? nu + 1 : nu,
    h = loop ? nv : nv + 1;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const u = i / nu,
        v = j / nv;
      pos.push(...at(u, v));
      hue.set(typeof color === 'function' ? color(u, v, i, j) : color);
      col.push(hue.r, hue.g, hue.b);
      ex.push(...(typeof fx === 'function' ? fx(u, v) : fx || [0, 0, 0]));
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * w + i,
        b = j * w + ((i + 1) % w),
        c = ((j + 1) % h) * w + i,
        d = ((j + 1) % h) * w + ((i + 1) % w);
      idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('fx', new THREE.Float32BufferAttribute(ex, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return mesh(g);
}
// A band around a head, neck or chest. rows of [out, up] make its cross-section.
const band = (rx, rz, rows, color, { n = 24, fx, y = () => 0, rough = () => 0 } = {}) =>
  loft(
    n,
    rows.length,
    (u, v) => {
      const [o, up] = rows[Math.round(v * rows.length) % rows.length],
        a = u * TAU,
        d = o + rough(u);
      return [Math.sin(a) * (rx + d), up + y(u), Math.cos(a) * (rz + d)];
    },
    color,
    { loop: true, fx },
  );
const cord = (t) => [0, 1, 2, 3, 4, 5].map((i) => [Math.cos((i * TAU) / 6) * t, Math.sin((i * TAU) / 6) * t]);
export const spun = (rows, n, color, { fx, wob } = {}) =>
  loft(
    n,
    rows.length - 1,
    (u, v) => {
      const [r, y] = rows[Math.round(v * (rows.length - 1))],
        a = u * TAU,
        [k, dy] = wob ? wob(u, v) : [1, 0];
      return [Math.sin(a) * r * k, y + dy, Math.cos(a) * r * k];
    },
    color,
    { fx },
  );

// ---- head ----
const hat = (s, parts, more = {}) => {
  const f = FIT[s],
    g = group(parts);
  g.rotation.x = -f.tip;
  g.scale.setScalar(f.r);
  return { bone: 'head', at: f.hat, obj: fuse(group(g), true), sink: f.sink, ...more };
};
// Sizes below are for a head whose hat band is 1 wide.
const HATS = {
  shellcrown() {
    const parts = [band(1, 1, cord(0.13), (u, v, i) => (i % 2 ? '#f7dcc0' : '#e9b795'), { n: 26, fx: [0, 0, 0.5] })];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU,
        big = [1.45, 0.75, 1.05][i % 3],
        [c1, c2] = [
          ['#ffb59c', '#fff3e4'],
          ['#fff3e4', '#f4a9b8'],
          ['#f3c776', '#fff6e2'],
        ][i % 3];
      // Each shell is a cone with one ridge winding up it.
      const shell = loft(
        9,
        12,
        (u, v) => {
          const t = u * TAU,
            r = 0.25 * (1 - v ** 1.25) * (1 + 0.24 * Math.sin(t + v * 21));
          return [Math.cos(t) * r, v * 0.92, Math.sin(t) * r];
        },
        (u, v) => (Math.sin(u * TAU + v * 21) > 0.1 ? c1 : c2),
        { fx: [0.04, 0, 0.8] },
      );
      const g = group(shell);
      g.position.set(Math.sin(a) * 1.02, 0.08, Math.cos(a) * 1.02);
      g.rotation.set(0.3 * Math.cos(a), a, -0.3 * Math.sin(a));
      g.scale.setScalar(big);
      parts.push(g);
      const b = a + TAU / 18;
      parts.push(
        put(mesh(new THREE.SphereGeometry(0.12, 8, 6), '#fffaf0', [0.1, 0, 1]), [
          Math.sin(b) * 1.12,
          0.02,
          Math.cos(b) * 1.12,
        ]),
      );
    }
    return parts;
  },
  sunhat(s) {
    const w = s === 'drowsel' ? 0.72 : 1; // its mane makes the band wide already
    const straw = (u, v, i, j) => ((i + j) % 2 ? '#f0d08a' : '#d6ab5c'),
      wave = (u, v) => [1, v > 0.3 ? 0.07 * Math.sin(u * TAU * 3 + 1) * (v - 0.3) : 0];
    const f = flower('#ffffff', 0.62);
    f.position.set(0.72, 0.3, 0.76);
    f.lookAt(3, 1.9, 3.2);
    f.rotateX(Math.PI / 2);
    return [
      spun(
        [
          [0, 0.98],
          [0.42, 0.95],
          [0.78, 0.8],
          [0.98, 0.5],
          [1.03, 0.12],
        ],
        22,
        straw,
      ),
      spun(
        [
          [1.0, 0.08],
          [1.35, 0.06],
          [1.72, 0],
          [2.08, -0.1],
          [2.34, -0.24],
          [2.36, -0.3],
          [2.05, -0.17],
          [1.35, -0.02],
        ].map(([r, y]) => [1 + (r - 1) * w, y]),
        30,
        straw,
        { wob: wave },
      ),
      band(
        1.03,
        1.03,
        [
          [-0.02, 0.1],
          [0.06, 0.1],
          [0.05, 0.36],
          [-0.05, 0.38],
        ],
        '#e2614e',
        { n: 22 },
      ),
      f,
    ];
  },
  bobble() {
    const rib = (u) => Math.abs(Math.sin(u * TAU * 7)) * 0.075,
      rows = [
        [1.02, 0.1],
        [1.06, 0.42],
        [0.98, 0.76],
        [0.78, 1.06],
        [0.48, 1.26],
        [0.16, 1.34],
      ];
    const cap = loft(
      28,
      5,
      (u, v) => {
        const [r, y] = rows[Math.round(v * 5)],
          a = u * TAU,
          k = r + rib(u) * (1 - v * 0.6);
        return [Math.sin(a) * k, y, Math.cos(a) * k - v * v * 0.2];
      },
      (u, v, i, j) => ['#2f8f8b', '#2f8f8b', '#f4e6c6', '#e8a13c', '#2f8f8b', '#2f8f8b'][j],
    );
    const cuff = band(
      1.04,
      1.04,
      [
        [-0.04, -0.12],
        [0.12, -0.12],
        [0.17, 0.04],
        [0.14, 0.24],
        [-0.02, 0.26],
      ],
      (u, v, i) => (i % 4 < 2 ? '#f7ead0' : '#e6d2ac'),
      { n: 56, rough: (u) => Math.abs(Math.sin(u * TAU * 14)) * 0.05 },
    );
    const pom = new THREE.Group(),
      rnd = makeRng(3);
    for (let i = 0; i < 20; i++) {
      const y = 1 - (i / 19) * 2,
        r = Math.sqrt(1 - y * y),
        a = i * 2.4;
      pom.add(
        put(mesh(new THREE.SphereGeometry(0.17 + rnd() * 0.05, 6, 5), i % 3 ? '#fbf1da' : '#f0a85a'), [
          Math.cos(a) * r * 0.25,
          1.6 + y * 0.25,
          Math.sin(a) * r * 0.25 - 0.22,
        ]),
      );
    }
    return [cap, cuff, pom];
  },
  toadcap() {
    const rows = [
        [0, 0.02],
        [0.95, 0],
        [1.2, -0.05],
        [1.62, -0.2],
        [1.72, -0.16],
        [1.66, 0.12],
        [1.42, 0.52],
        [1.02, 0.88],
        [0.56, 1.14],
        [0.22, 1.32],
        [0, 1.38],
      ],
      cols = [
        '#c9ffe9',
        '#c9ffe9',
        '#a8f3dc',
        '#8fe6d6',
        '#e7a7d6',
        '#a562b4',
        '#86489f',
        '#6f3d92',
        '#5c3a8c',
        '#533a8c',
        '#533a8c',
      ],
      rnd = makeRng(9),
      spots = [];
    const cap = spun(rows, 26, (u, v, i, j) => (j < 4 && i % 2 ? '#7fd2c4' : cols[j]), {
      fx: (u, v) => [v < 0.35 ? 0.75 : 0.06, 0, v < 0.35 ? 0 : 0.7],
      wob: (u, v) => [1 + (v > 0.2 && v < 0.6 ? 0.05 * Math.sin(u * TAU * 3 + 0.7) : 0), 0],
    });
    for (let i = 0; i < 15; i++) {
      const h = 0.12 + (i / 15) * 0.8,
        a = i * 2.4,
        r = 1.62 * Math.sqrt(1 - h ** 1.7) + 0.1,
        y = 0.1 + h * 1.2,
        s = 0.09 + rnd() * 0.12;
      const m = mesh(new THREE.SphereGeometry(s, 8, 6), '#d9fff2', [0.9, 0, 0.3]);
      m.position.set(Math.sin(a) * r * 0.97, y, Math.cos(a) * r * 0.97);
      m.lookAt(Math.sin(a) * r * 3, y + 1.6 + h * 4, Math.cos(a) * r * 3);
      m.scale.z = 0.4;
      spots.push(m);
    }
    return [cap, spots];
  },
  lamphat() {
    const felt = (u, v, i) => (Math.floor(i / 4) % 2 ? '#35506e' : '#476a8c'),
      stalk = [
        [0, 0.85, -0.1],
        [0.03, 1.55, -0.28],
        [0, 2.05, 0.12],
        [0, 2.02, 0.95],
        [0, 1.72, 1.35],
      ];
    const L = [0, 1.18, 1.38],
      sway = [0, 0.12, 0.5],
      posts = [0, 1, 2, 3].map((i) =>
        put(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.46, 5), '#6b4a2a', sway), [
          L[0] + Math.cos((i * TAU) / 4 + 0.78) * 0.2,
          L[1],
          L[2] + Math.sin((i * TAU) / 4 + 0.78) * 0.2,
        ]),
      );
    return [
      spun(
        [
          [1.05, 0],
          [1.08, 0.26],
          [0.96, 0.58],
          [0.66, 0.84],
          [0.3, 0.95],
          [0, 0.98],
        ],
        24,
        felt,
      ),
      band(
        1.05,
        1.05,
        [
          [-0.02, -0.06],
          [0.09, -0.04],
          [0.09, 0.14],
          [-0.02, 0.16],
        ],
        '#e0b04e',
        { n: 24, fx: [0, 0, 0.6] },
      ),
      loft(
        12,
        3,
        (u, v) => {
          const a = lerp(-1.05, 1.05, u),
            r = lerp(1.02, 1.02 + 0.62 * Math.cos(a * 1.35), v);
          return [Math.sin(a) * r, 0.02 - v * v * 0.2, Math.cos(a) * r];
        },
        '#2b4059',
        { open: true },
      ),
      mesh(twig(stalk, 0.075, 0.05), '#7a5734'),
      mesh(new THREE.SphereGeometry(0.17, 10, 8).translate(...L), '#ffe08a', [1.7, 0.12, 0]),
      posts,
      put(mesh(new THREE.ConeGeometry(0.33, 0.24, 8), '#c98a3a', [0, 0.12, 0.8]), [L[0], L[1] + 0.35, L[2]]),
      put(mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.08, 8), '#c98a3a', [0, 0.12, 0.8]), [L[0], L[1] - 0.25, L[2]]),
      put(mesh(new THREE.TorusGeometry(0.08, 0.025, 5, 9), '#6b4a2a'), [L[0], L[1] + 0.51, L[2]]),
    ];
  },
};

// ---- the rest ----
const onNeck = (s, parts, more = {}) => {
  const f = FIT[s],
    g = group(parts);
  g.rotation.x = f.slope || 0;
  return { bone: 'neck', at: f.neck, obj: fuse(group(g), true), to: 'ribs', share: 0.4, ...more };
};
// A ribbon with some thickness. path(v) => [middle, sideways half-width]
const ribbon = (n, path, color, fx, thick = 0.02) =>
  loft(
    6,
    n,
    (u, v) => {
      const [c, w] = path(v),
        a = u * TAU;
      return [
        c[0] + Math.cos(a) * w[0] + Math.sin(a) * thick * 0.4,
        c[1] + Math.cos(a) * w[1],
        c[2] + Math.cos(a) * w[2] + Math.sin(a) * thick,
      ];
    },
    color,
    { fx },
  );
const paired = (fn) => [fn('L', 1), fn('R', -1)];
// Wraps `rows` of [along 0..1, outward] around a forearm or shin.
function cuff(s, bone, rows, n, color, { fx, wob = () => 0 } = {}) {
  const q = limb(s, bone + 'L'),
    a = new THREE.Vector3(...q.a),
    d = new THREE.Vector3(...q.b).sub(a),
    len = d.length(),
    ax = d.clone().normalize(),
    e1 = new THREE.Vector3(0, 0, 1).cross(ax).normalize(),
    e2 = ax.clone().cross(e1),
    fat = FIT[s].thick || 0;
  const point = (t, ang, out) => {
    const r = lerp(q.r, q.r2, t) + fat + out;
    return [
      a.x + ax.x * len * t + (e1.x * Math.cos(ang) + e2.x * Math.sin(ang)) * r,
      a.y + ax.y * len * t + (e1.y * Math.cos(ang) + e2.y * Math.sin(ang)) * r,
      a.z + ax.z * len * t + (e1.z * Math.cos(ang) + e2.z * Math.sin(ang)) * r,
    ];
  };
  return {
    point,
    tube:
      rows &&
      loft(
        n,
        rows.length - 1,
        (u, v) => {
          const [t, o] = rows[Math.round(v * (rows.length - 1))];
          return point(t, u * TAU, o + wob(u, v));
        },
        color,
        { fx },
      ),
  };
}
const mirrored = (k, parts) => {
  const g = group(parts);
  g.scale.x = k;
  return g;
};

export const FINERY_MODELS = {
  ...Object.fromEntries(['shellcrown', 'sunhat', 'bobble', 'toadcap'].map((id) => [id, (s) => hat(s, HATS[id](s))])),
  lamphat(s) {
    const f = FIT[s],
      [d, k] = f.sink || [0, 1],
      L = new THREE.Vector3(0, 1.18, 1.38).multiplyScalar(f.r).applyAxisAngle(new THREE.Vector3(1, 0, 0), -f.tip);
    return [
      hat(s, HATS.lamphat()),
      {
        bone: 'head',
        at: [f.hat[0] + L.x, f.hat[1] + L.y, f.hat[2] + L.z],
        lamp: '#ffc25a',
        drop: f.sink && [L.x * (k - 1), L.y * (k - 1) + d, L.z * (k - 1)],
      },
    ];
  },
  goggles(s) {
    const sp = SPEC[s],
      f = FIT[s],
      [ex, ey, ez] = sp.eye,
      R = sp.eyeR * 1.44,
      yaw = sp.yaw ?? 0.22,
      frame = [],
      glass = [];
    for (const k of [1, -1]) {
      const turn = (parts) => put(group(parts), [ex * k, ey, ez], [0, yaw * k, 0]),
        z = sp.eyeR * 0.95;
      const cup = [
        [R * 1.1, -sp.eyeR * 0.35],
        [R * 1.04, z * 0.7],
        [R * 1.14, z * 0.8],
        [R * 1.16, z * 1.02],
        [R * 0.98, z * 1.08],
        [R * 0.93, z * 0.9],
      ];
      frame.push(
        turn(
          loft(
            20,
            cup.length - 1,
            (u, v) => {
              const [r, d] = cup[Math.round(v * (cup.length - 1))],
                a = u * TAU;
              return [Math.cos(a) * r, Math.sin(a) * r, d];
            },
            (u, v, i, j) => (j < 2 ? '#6b4430' : '#d99a43'),
            { fx: (u, v) => [0, 0, v > 0.35 ? 0.9 : 0] },
          ),
        ),
      );
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6 + 0.5;
        frame.push(
          turn(
            put(mesh(new THREE.SphereGeometry(R * 0.075, 5, 4), '#fbe0a4', [0, 0, 1]), [
              Math.cos(a) * R * 1.08,
              Math.sin(a) * R * 1.08,
              z * 1.06,
            ]),
          ),
        );
      }
      const lens = new THREE.SphereGeometry(R * 1.5, 16, 5, 0, TAU, 0, 0.7);
      lens.rotateX(Math.PI / 2);
      lens.translate(0, 0, z * 1.0 - R * 1.5 * Math.cos(0.7));
      glass.push(turn(mesh(lens, '#ffb03a', [0.1, 0, 1])));
      // Leather strap from the outer rim round the back of the head.
      const from = Math.atan2(ex + R * 0.7, ez - f.skull[2] + 0.02);
      frame.push(
        loft(
          4,
          9,
          (u, v) => {
            const a = lerp(from, Math.PI, v),
              up = [-0.045, 0.045, 0.045, -0.045][Math.round(u * 4) % 4],
              o = [0, 0, 0.022, 0.022][Math.round(u * 4) % 4] + 0.012;
            return [Math.sin(a) * (f.skull[0] + o) * k, ey + up, f.skull[2] + Math.cos(a) * (f.skull[1] + o)];
          },
          '#6b4430',
        ),
      );
    }
    const bridge = mesh(
      twig(
        [
          [-ex * 0.45, ey, ez + sp.eyeR * 0.8],
          [0, ey + sp.eyeR * 0.3, ez + sp.eyeR * 1.05],
          [ex * 0.45, ey, ez + sp.eyeR * 0.8],
        ],
        0.022,
        0.022,
      ),
      '#d99a43',
      [0, 0, 0.9],
    );
    return [
      { bone: 'head', at: [0, 0, 0], obj: fuse(group(frame, bridge), true) },
      { bone: 'head', at: [0, 0, 0], obj: fuse(group(glass), true), clear: true },
    ];
  },
  scarf(s) {
    const [rx, rz] = FIT[s].ring,
      drop = FIT[s].fall || 0.42,
      stripes = ['#d8584a', '#f6e3bd', '#2f8f8b', '#f6e3bd'],
      row = (n) => stripes[Math.floor(n) % 4];
    const wrap = band(
      rx,
      rz,
      [
        [-0.02, -0.09],
        [0.075, -0.075],
        [0.105, 0],
        [0.08, 0.075],
        [-0.02, 0.09],
      ],
      (u, v, i) => row(i / 2),
      { n: 32, y: (u) => 0.025 * Math.sin(u * TAU * 2), rough: (u) => 0.012 * Math.sin(u * TAU * 5) },
    );
    const a = 0.75,
      kx = Math.sin(a) * (rx + 0.08),
      kz = Math.cos(a) * (rz + 0.08),
      knot = put(mesh(new THREE.SphereGeometry(0.095, 9, 7), '#d8584a'), [kx, -0.01, kz], null, [1, 0.9, 0.8]);
    const front = ribbon(
      9,
      (v) => [
        [kx + v * 0.05, -0.03 - v * drop, kz + 0.02 + Math.sin(v * 1.6) * 0.1],
        [0.075 + v * 0.025, 0.02, -0.05],
      ],
      (u, v, i, j) => row(j / 1.3),
      (u, v) => [0, v * v * 0.6, 0],
    );
    const b = 2.5,
      bx = Math.sin(b) * (rx + 0.07),
      bz = Math.cos(b) * (rz + 0.07),
      long = ribbon(
        12,
        (v) => [
          [bx + v * 0.1, 0.02 - v * drop * 1.75 + v * 0.05, bz - 0.03 - Math.sin(v * 2) * 0.3],
          [0.08 + v * 0.03, 0.01, 0.03],
        ],
        (u, v, i, j) => row(j / 1.3),
        (u, v) => [0, v * v * 1.3, 0],
      );
    return onNeck(s, [wrap, knot, front, long]);
  },
  bell(s) {
    const [rx, rz] = FIT[s].ring,
      z = rz + 0.13,
      r = 0.135,
      fx = [0.06, 0.12, 1];
    const ball = loft(
      18,
      10,
      (u, v) => {
        const t = v * Math.PI,
          k = r * (1 + (Math.abs(v - 0.5) < 0.06 ? 0.1 : 0));
        return [Math.sin(t) * Math.cos(u * TAU) * k, Math.cos(t) * k - 0.17, z + Math.sin(t) * Math.sin(u * TAU) * k];
      },
      (u, v) => (Math.abs(v - 0.5) < 0.06 ? '#c98a2c' : '#f7c64a'),
      { fx },
    );
    const slit = [0, 1].map((i) =>
        put(mesh(new THREE.SphereGeometry(0.034, 6, 5), '#4a2c12', [0, 0.12, 0]), [
          (i ? 1 : -1) * 0.055,
          -0.255,
          z + 0.07,
        ]),
      ),
      bar = put(
        mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.11, 5), '#4a2c12', [0, 0.12, 0]),
        [0, -0.255, z + 0.075],
        [0, 0, Math.PI / 2],
      );
    return onNeck(s, [
      band(
        rx,
        rz,
        [
          [0, -0.05],
          [0.05, -0.05],
          [0.06, 0],
          [0.05, 0.05],
          [0, 0.05],
        ],
        (u, v, i, j) => (j === 2 ? '#c65a45' : '#a8412f'),
        { n: 28 },
      ),
      put(mesh(new THREE.TorusGeometry(0.045, 0.014, 5, 10), '#c98a2c', [0, 0, 1]), [0, -0.035, z - 0.02]),
      ball,
      slit,
      bar,
    ]);
  },
  beads(s) {
    const [rx, rz] = FIT[s].ring,
      parts = [],
      n = 15,
      cols = ['#fff6ea', '#ffe0e0', '#e4f4ef'];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU,
        front = Math.max(0, Math.cos(a)) ** 1.5,
        r = 0.058 + front * 0.036;
      parts.push(
        put(mesh(new THREE.SphereGeometry(r, 10, 8), cols[i % 3], [0.07, 0, 1]), [
          Math.sin(a) * (rx + 0.05),
          0.01 - front * 0.17,
          Math.cos(a) * (rz + 0.05 + front * 0.05),
        ]),
      );
    }
    return onNeck(s, parts);
  },
  // Seven little lanterns off the landings, still lit. They hang lowest in front, and swing.
  deeplamps(s) {
    const f = FIT[s],
      [rx, rz] = f.ring,
      parts = [],
      n = 9,
      glows = ['#8ff5dc', '#ffdf8a', '#c9b0ff'],
      sit = (a) => {
        const front = Math.max(0, Math.cos(a)) ** 1.4;
        return [Math.sin(a) * (rx + 0.07), 0.02 - front * 0.13, Math.cos(a) * (rz + 0.07 + front * 0.05)];
      };
    parts.push(
      loft(
        30,
        6,
        (u, v) => {
          const a = u * TAU,
            [x, y, z] = sit(a),
            q = v * TAU;
          return [
            x + Math.sin(a) * Math.cos(q) * 0.018,
            y + Math.sin(q) * 0.018,
            z + Math.cos(a) * Math.cos(q) * 0.018,
          ];
        },
        (u, v, i) => (i % 2 ? '#caa068' : '#8a6238'),
        { loop: true },
      ),
    );
    for (let i = 0; i < n; i++) {
      const a = ((i - (n - 1) / 2) / n) * TAU,
        [x, y, z] = sit(a),
        k = 1.15 + Math.max(0, Math.cos(a)) * 0.6,
        sw = [0, 0.16, 0.8],
        lit = group(
          put(
            mesh(new THREE.SphereGeometry(0.062, 10, 8), glows[i % 3], [0.5, 0.16, 0]),
            [0, -0.115, 0],
            null,
            [1, 1.25, 1],
          ),
          put(mesh(new THREE.ConeGeometry(0.075, 0.055, 8), '#d9a24a', sw), [0, -0.022, 0]),
          put(mesh(new THREE.CylinderGeometry(0.05, 0.036, 0.03, 8), '#b57f34', sw), [0, -0.2, 0]),
          [0, 1, 2, 3].map((j) =>
            put(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 4), '#8a5f2a', sw), [
              Math.cos(j * 1.571 + 0.78) * 0.066,
              -0.115,
              Math.sin(j * 1.571 + 0.78) * 0.066,
            ]),
          ),
        );
      lit.position.set(x + Math.sin(a) * 0.03, y, z + Math.cos(a) * 0.03);
      lit.rotation.y = a;
      lit.scale.setScalar(k);
      parts.push(lit);
    }
    return onNeck(s, parts);
  },
  // The first one anybody tied: a shoelace, in a double bow, on something a good deal bigger than a shoe.
  firstknot(s) {
    const f = FIT[s],
      [bx, bz, by, bm] = f.rib,
      c = [0, f.basket[1] + 0.16, f.basket[2] + 0.14],
      fleck = (u, v, i, j) => ((i + j * 2) % 7 === 0 ? '#fff0d0' : j % 4 === 0 ? '#c23a2c' : '#ee5a44'),
      sash = (k) =>
        ribbon(
          18,
          (v) => {
            const a = v * Math.PI;
            return [
              [
                k * (0.06 + Math.sin(a) * 0.86),
                0.02 + Math.sin(a) * 0.52 + Math.sin(v * TAU) * 0.3,
                -0.05 - Math.sin(a) * 0.12,
              ],
              [0.03, 0.07 + Math.sin(a) * 0.08, 0.06],
            ];
          },
          fleck,
          (u, v) => [0.1, Math.sin(v * Math.PI) * 0.5, 0.5],
          0.045,
        );
    const tail = (k, l) =>
        ribbon(
          14,
          (v) => [
            [k * (0.05 + v * 0.42 + Math.sin(v * 3) * 0.05), -0.04 - v * l, -0.06 - Math.sin(v * 2.4) * 0.16],
            [0.06 + v * 0.015, 0.02, 0.02],
          ],
          (u, v, i, j) => (v > 0.9 ? '#ffd873' : fleck(u, v, i, j)),
          (u, v) => [v > 0.9 ? 0.35 : 0.08, v * v * 1.1, v > 0.9 ? 1 : 0.4],
          0.04,
        ),
      short = (k) =>
        ribbon(
          14,
          (v) => {
            const a = v * Math.PI;
            return [
              [
                k * (0.05 + Math.sin(a) * 0.4),
                -0.02 - Math.sin(a) * 0.06 + Math.sin(v * TAU) * 0.12,
                -0.13 - Math.sin(a) * 0.12,
              ],
              [0.02, 0.045 + Math.sin(a) * 0.035, 0.03],
            ];
          },
          (u, v, i, j) => ((i + j * 2) % 7 === 0 ? '#ffffff' : '#ffcf5c'),
          (u, v) => [0.16, Math.sin(v * Math.PI) * 0.4, 0.7],
          0.04,
        );
    const knot = put(
        mesh(new THREE.SphereGeometry(0.15, 14, 10), '#ee5a44', [0.12, 0, 0.6]),
        [0, 0, -0.1],
        null,
        [1.05, 0.95, 0.8],
      ),
      wraps = [-0.06, 0.03].map((y) =>
        put(
          mesh(new THREE.TorusGeometry(0.135, 0.026, 6, 18), '#ffcf5c', [0.3, 0, 1]),
          [0, y, -0.1],
          [Math.PI / 2, 0, 0.3],
        ),
      );
    const long = Math.min(1.0, c[1] - 0.45),
      belt = band(
        bx,
        bz,
        [
          [0, -0.05],
          [0.032, -0.05],
          [0.04, 0],
          [0.032, 0.05],
          [0, 0.05],
        ],
        (u, v, i) => (i % 5 === 0 ? '#fff0d0' : '#e8503c'),
        { n: 30 },
      ),
      ties = paired((_, k) =>
        mesh(
          twig(
            [
              [k * 0.1, by - c[1], bm - bz * 0.95 - c[2]],
              [k * 0.07, -0.04, -0.02],
            ],
            0.03,
            0.03,
          ),
          '#e8503c',
        ),
      );
    return [
      {
        bone: 'chest',
        at: c,
        obj: fuse(
          group(sash(1), sash(-1), short(1), short(-1), tail(1, long), tail(-1, long * 0.86), knot, wraps, ties),
          true,
        ),
      },
      { bone: 'ribs', at: [0, by, bm], obj: fuse(group(belt), true), cling: true },
    ];
  },
  cape(s) {
    const f = FIT[s],
      [y0, z0, w0, e0] = f.back,
      [y1, z1, w1] = f.hem,
      len = y0 - y1,
      top = (x) => y0 - (1 - Math.cos(x * 1.3)) * 0.1,
      cloth = loft(
        16,
        12,
        (u, v) => {
          const x = u * 2 - 1,
            w = lerp(w0, w1, v ** 0.8),
            fold = Math.sin(x * 9) * 0.04 * v,
            out = Math.sin((Math.min(1, v * 1.3) * Math.PI) / 2);
          return [
            x * w,
            lerp(top(x), y1, v) + (v > 0.95 ? Math.abs(Math.sin(x * 7)) * 0.04 : 0),
            lerp(z0, z1, out) + x * x * lerp(e0 - z0, 0.2, v ** 0.7) + fold,
          ];
        },
        (u, v, i, j) =>
          j >= 11
            ? '#ffd873'
            : j === 10
              ? '#7d2850'
              : (i + 2 * j) % 8 === 0
                ? '#e88a7a'
                : v > 0.6
                  ? '#a33a5f'
                  : '#bb4763',
        { open: true, fx: (u, v) => [0, v * v * 1.1, 0] },
      );
    const roll = ribbon(
      12,
      (v) => {
        const x = v * 2 - 1;
        return [
          [x * (w0 + 0.02), top(x) + 0.01, z0 + x * x * (e0 - z0) - 0.01],
          [0, 0.06, 0.02],
        ];
      },
      '#ffd873',
      [0, 0, 0.3],
      0.05,
    );
    // A cord across the front holds it on. Kettleback has no neck to speak of, so its cape just clasps to the shoulders.
    const [nx, ny, nz] = f.neck,
      front = nz + f.ring[1] + 0.07,
      clasp = paired((_, k) =>
        put(mesh(new THREE.SphereGeometry(0.065, 9, 7), '#fff0c0', [0.1, 0, 1]), [k * w0, top(1), e0 + 0.03]),
      ),
      tie = mesh(
        twig(
          [
            [w0, top(1), e0],
            [w0 * 0.72, top(1) - 0.05, lerp(e0, front, 0.72)],
            [nx, Math.min(ny, top(1)) - 0.1, front],
            [-w0 * 0.72, top(1) - 0.05, lerp(e0, front, 0.72)],
            [-w0, top(1), e0],
          ],
          0.022,
          0.022,
        ),
        '#ffd873',
        [0, 0, 0.4],
      );
    return [
      {
        bone: 'chest',
        at: [0, 0, 0],
        obj: fuse(group(cloth, roll), true),
        to: 'hips',
        share: (x, y) => ((y0 - y) / len - 0.25) * 1.1,
      },
      {
        bone: 'chest',
        at: [0, 0, 0],
        obj: fuse(group(clasp, s === 'kettleback' ? [] : tie), true),
        to: 'ribs',
        share: 0.6,
      },
    ];
  },
  basket(s) {
    const f = FIT[s],
      c = f.basket,
      [bx, bz, by, bm] = f.rib,
      wick = (u, v, i, j) => ((i + j) % 2 ? '#d9a763' : '#a87439'),
      rim = (u) => 0.17 * Math.max(0, Math.cos(u * TAU)) ** 2; // tall on the side by its back
    const rows = [
      [0.02, -0.2],
      [0.24, -0.2],
      [0.28, -0.16],
      [0.31, -0.06],
      [0.33, 0.04],
      [0.345, 0.14],
      [0.35, 0.2],
      [0.31, 0.2],
      [0.29, 0.06],
      [0.26, -0.08],
    ];
    const tub = loft(
      24,
      rows.length - 1,
      (u, v) => {
        const [r, y] = rows[Math.round(v * (rows.length - 1))],
          a = u * TAU;
        return [Math.sin(a) * r * 1.05, y + (y > 0 ? rim(u) * (y / 0.2) : 0), Math.cos(a) * r * 0.82];
      },
      wick,
    );
    const edge = band(0.35, 0.27, cord(0.03), (u, v, i) => (i % 2 ? '#8a5a2a' : '#c08a48'), {
        n: 26,
        y: (u) => 0.21 + rim(u),
      }),
      pad = put(mesh(new THREE.SphereGeometry(0.25, 14, 8), '#d8584a'), [0, -0.04, 0], null, [1.05, 0.32, 0.84]),
      dot = put(mesh(new THREE.SphereGeometry(0.03, 6, 5), '#ffd873'), [0, 0.04, 0]);
    const belt = band(
        bx,
        bz,
        [
          [0, -0.045],
          [0.035, -0.045],
          [0.035, 0.045],
          [0, 0.045],
        ],
        '#7a4b2c',
        { n: 26 },
      ),
      buckle = put(
        mesh(new THREE.TorusGeometry(0.06, 0.018, 5, 4), '#f0c04e', [0, 0, 1]),
        [0, 0, bz + 0.045],
        [0, 0, 0.785],
      );
    const ties = paired((_, k) =>
      mesh(
        twig(
          [
            [k * 0.2, by - c[1], bm - bz * 0.86 - c[2]],
            [k * 0.22, -0.02, 0.16],
            [k * 0.2, 0.26, 0.18],
          ],
          0.028,
          0.028,
        ),
        '#7a4b2c',
      ),
    );
    return [
      { bone: 'chest', at: c, obj: fuse(group(tub, edge, pad, dot, ties), true), seat: [c[0], c[1] + 0.04, c[2]] },
      { bone: 'ribs', at: [0, by, bm], obj: fuse(group(belt, buckle), true), cling: true },
    ];
  },
  kite(s) {
    const f = FIT[s],
      [kx, ky, kz] = f.kite,
      tie = [0, f.basket[1] - 0.05, f.basket[2] + 0.22],
      fly = (q) => [0, q, 0],
      parts = [];
    const line = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(...tie),
      new THREE.Vector3(kx * 0.35, lerp(tie[1], ky, 0.3), kz * 1.4),
      new THREE.Vector3(kx, ky, kz),
    );
    parts.push(
      loft(
        4,
        14,
        (u, v) => {
          const p = line.getPoint(v),
            a = u * TAU;
          return [p.x + Math.cos(a) * 0.009, p.y, p.z + Math.sin(a) * 0.009];
        },
        '#fff6df',
        { fx: (u, v) => fly(v * v * 1.5) },
      ),
    );
    const sail = group(),
      tri = (a, b, col) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.07, ...a, ...b], 3));
        g.setIndex([0, 1, 2]);
        g.computeVertexNormals();
        sail.add(mesh(g, col, [0.18, 1.5, 0]));
      };
    const T = [0, 0.36, 0],
      R = [0.3, 0.06, -0.05],
      B = [0, -0.5, 0],
      L = [-0.3, 0.06, -0.05];
    tri(R, T, '#ffcf4d');
    tri(T, L, '#f2694f');
    tri(L, B, '#2fa39b');
    tri(B, R, '#ff9fb2');
    sail.add(
      mesh(twig([T, [0, 0, 0.075], B], 0.013, 0.013), '#8a5a2a', fly(1.5)),
      mesh(twig([L, [0, 0.05, 0.07], R], 0.013, 0.013), '#8a5a2a', fly(1.5)),
    );
    for (let i = 1; i <= 5; i++) {
      const x = Math.sin(i * 1.3) * 0.08,
        y = -0.5 - i * 0.13;
      sail.add(
        put(
          mesh(new THREE.ConeGeometry(0.05, 0.09, 5), ['#ffcf4d', '#f2694f', '#2fa39b'][i % 3], fly(1.5 + i * 0.2)),
          [x - 0.045, y, 0],
          [0, 0, 1.57],
        ),
        put(
          mesh(new THREE.ConeGeometry(0.05, 0.09, 5), ['#ffcf4d', '#f2694f', '#2fa39b'][i % 3], fly(1.5 + i * 0.2)),
          [x + 0.045, y, 0],
          [0, 0, -1.57],
        ),
      );
    }
    sail.position.set(kx, ky, kz);
    sail.rotation.set(-0.35, 0.25, 0.3);
    parts.push(sail);
    // Tied to the chest, but the kite itself rides with the ground so it stays up when the creature bends.
    return {
      bone: 'chest',
      at: [0, 0, 0],
      obj: fuse(group(parts), true),
      to: 'root',
      share: (x, y) => (y - tie[1]) / 0.8,
    };
  },
  bracers: (s) =>
    paired((side, k) => {
      const dent = makeRng(6),
        jag = [...Array(200)].map(() => (dent() - 0.5) * 0.014),
        rows = [
          [0.3, 0.028],
          [0.3, 0.05],
          [0.37, 0.05],
          [0.38, 0.03],
          [0.5, 0.03],
          [0.62, 0.03],
          [0.74, 0.032],
          [0.75, 0.056],
          [0.83, 0.056],
          [0.83, 0.03],
        ];
      const { tube, point } = cuff(
        s,
        'foreF',
        rows,
        14,
        (u, v, i, j) =>
          j === 1 || j === 2 || j === 7 || j === 8 ? '#f2bf62' : (i * 7 + j * 3) % 5 < 2 ? '#b27a3e' : '#cf9650',
        { fx: [0.03, 0, 1], wob: (u, v) => jag[(Math.round(u * 14) % 14) + 14 * Math.round(v * 9)] },
      );
      const studs = [0, 1, 2, 3, 4].map((i) =>
        put(mesh(new THREE.SphereGeometry(0.026, 6, 5), '#fff0c4', [0.05, 0, 1]), point(0.56, (i * TAU) / 5, 0.04)),
      );
      return { bone: 'foreF' + side, at: [0, 0, 0], obj: fuse(mirrored(k, [tube, studs]), true) };
    }),
  anklets: (s) =>
    paired((side, k) => {
      const { point } = cuff(s, 'shin'),
        parts = [],
        t = 0.66;
      parts.push(
        loft(
          14,
          6,
          (u, v) => point(t + Math.sin(v * TAU) * 0.05, u * TAU, 0.02 + Math.cos(v * TAU) * 0.02),
          '#6f9a3f',
          { loop: true },
        ),
      );
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * TAU,
          p = new THREE.Vector3(...point(t, a, 0.015)),
          o = new THREE.Vector3(...point(t + (i % 2 ? 0.34 : -0.3), a + 0.25, 0.13)),
          leaf = mesh(new THREE.SphereGeometry(0.5, 7, 5), ['#7fb84a', '#5f9c3f', '#a3cf62'][i % 3], [0, 0, 0.2]),
          len = p.distanceTo(o) * 1.15;
        leaf.position.copy(p).lerp(o, 0.5);
        leaf.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), o.clone().sub(p).normalize());
        leaf.scale.set(len * 0.5, len, len * 0.22);
        parts.push(leaf);
        if (i % 4 === 1)
          parts.push(
            put(mesh(new THREE.SphereGeometry(0.034, 7, 5), '#f2694f', [0.05, 0, 0.8]), point(t, a + 0.3, 0.06)),
          );
      }
      return { bone: 'shin' + side, at: [0, 0, 0], obj: fuse(mirrored(k, parts), true) };
    }),
};
