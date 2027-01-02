// Inside the Spire: one round room, wound like the shell it's in. It takes after you, not your creature. A kind god gets
// pearl, brass and flowers. A wicked one gets dark stone, thorns and embers. Everything you've won is on show.
import * as THREE from 'three';
import { merge } from './models.js';
import { at, ball, lathe, lump, tube, spike } from './scenery.js';
import { CreatureView, glowTexture } from './creatureView.js';
import { whelkGeometry, CORK } from './rivalView.js';
import { HandView } from './handView.js';
import { clamp, damp, lerp, makeRng } from '../util.js';
import { TRIALS } from '../sim/trials.js';
import { FLOORS, LANDING } from '../sim/ravel.js';
import { pile } from '../sim/letters.js';

const C = (c) => new THREE.Color(c),
  box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
const TONES = {
  // [wicked, in between, kind]
  wall: ['#6a5470', '#f0d9bb', '#fff6ea'],
  floor: ['#5c4a52', '#d8bd94', '#f7e3bd'],
  wood: ['#4a3230', '#a87848', '#d9a868'],
  rug: ['#8e2430', '#2f8a86', '#f29a84'],
  metal: ['#8a3a2a', '#c9a24c', '#ffcf5c'],
  cushion: ['#5a2440', '#4f7fb0', '#ffb3a0'],
  sky: ['#9a6f8c', '#dfe9e6', '#fff0d2'],
  lamp: ['#ff7a3c', '#ffc878', '#ffe2a0'],
};
const mix = (out, [e, m, g], a) => {
    const k = Math.abs(a) ** 0.8;
    return out.set(m).lerp(tmp.set(a < 0 ? e : g), k);
  },
  tmp = new THREE.Color();
function canvas(px, fn) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  fn(c.getContext('2d', { willReadFrequently: true }), px);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const mosaic = () =>
  canvas(1024, (x, n) => {
    const r = makeRng(8);
    x.fillStyle = '#8f7d6c';
    x.fillRect(0, 0, n, n);
    x.translate(n / 2, n / 2);
    for (let j = 0; j < 17; j++) {
      const r0 = 14 + j * 29.5,
        k = Math.max(5, Math.round((r0 + 15) * 0.17)),
        o = j * 0.6;
      for (let i = 0; i < k; i++) {
        const a = o + (i / k) * 6.283,
          b = o + ((i + 1) / k) * 6.283,
          g = 2.6 / (r0 + 14),
          v = 205 + r() * 50;
        x.fillStyle = `rgb(${v},${v * (0.95 + r() * 0.04)},${v * (0.88 + r() * 0.06)})`;
        x.beginPath();
        x.arc(0, 0, r0 + 2.5, a + g, b - g);
        x.arc(0, 0, r0 + 27, b - g, a + g, true);
        x.fill();
      }
    }
  });
const spiralRug = () =>
  canvas(512, (x, n) => {
    x.fillStyle = '#fff';
    x.beginPath();
    x.arc(n / 2, n / 2, n / 2, 0, 6.3);
    x.fill();
    x.strokeStyle = 'rgba(40,24,34,.32)';
    x.lineWidth = n * 0.035;
    x.beginPath();
    for (let i = 0; i < 300; i++) {
      const a = i * 0.08,
        r = i * n * 0.00155;
      x.lineTo(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r);
    }
    x.stroke();
    x.lineWidth = n * 0.02;
    x.beginPath();
    x.arc(n / 2, n / 2, n * 0.475, 0, 6.3);
    x.stroke();
  });

const LAMPS = [
  [-2.5, 5.9, -2.6],
  [2.5, 5.9, -2.6],
  [-4.9, 4.9, 0.4],
  [4.9, 4.9, 0.4],
  [0, 6.6, 0],
];

// Little things to remember people by.
export const KEEPSAKES = {
  grumble: () => [
    [at(lump(new THREE.IcosahedronGeometry(0.34, 1), 0.3, 4), 0, 0.26, 0), '#4b4046', '#8a7a78'],
    [at(ball(8, 6), 0, 0.5, 0, 0.13, 0.09, 0.13), '#ff7a2a'],
  ],
  drumlin: () =>
    [0, 1, 2].map((i) => [
      at(spike(0.13, 0.7 - i * 0.14, 0.2), (i - 1) * 0.2, 0, (i % 2) * 0.1, 1, 1, 1, 0, 0, (1 - i) * 0.2),
      '#7fc4e0',
      '#eefaff',
    ]),
  nan: () => [
    [
      at(
        lathe(
          [
            [0.02, 0.05],
            [0.24, 0.1],
            [0.36, 0.32],
            [0.33, 0.34],
            [0.2, 0.16],
            [0.02, 0.12],
          ],
          16,
        ),
        0,
        0,
        0,
        1.15,
        1,
        0.7,
      ),
      '#7a4a2c',
      '#b9793f',
    ],
    [at(cyl(0.02, 0.02, 0.6, 6), 0, 0.42, 0), '#8a6238'],
    [at(new THREE.ConeGeometry(0.24, 0.4, 3), 0.1, 0.55, 0, 1, 1, 0.15), '#fff1d6'],
  ],
  skitter: () => [
    [at(new THREE.OctahedronGeometry(0.3), 0, 0.4, 0, 0.7, 1.35, 0.5), '#ffb35a', '#fff0c0'],
    [at(new THREE.OctahedronGeometry(0.18), 0.22, 0.2, 0.08, 0.8, 1.2, 0.6, 0, 0, -0.5), '#ff9340', '#ffe09a'],
  ],
  lampeater: () => [
    [at(cyl(0.2, 0.26, 0.1), 0, 0.05, 0), '#4d4a5e'],
    [at(ball(12, 9), 0, 0.33, 0, 0.21, 0.25, 0.21), '#ffe27a', '#fff8d0'],
    [at(new THREE.ConeGeometry(0.27, 0.2, 10), 0, 0.64, 0), '#4d4a5e', '#7a7690'],
  ],
  hush: () => [
    [
      lathe(
        [
          [0.36, 0.06],
          [0.31, 0.14],
          [0.22, 0.42],
          [0.17, 0.58],
          [0.02, 0.66],
        ],
        18,
      ),
      '#8f86a0',
      '#d5cde4',
    ],
    [at(ball(7, 5), 0, 0.08, 0, 0.08), '#5c5468'],
    [at(new THREE.TorusGeometry(0.08, 0.025, 6, 12), 0, 0.72, 0), '#b9b0ca'],
  ],
  groat: () => [
    [
      at(
        lathe(
          [
            [0.001, 0.03],
            [0.24, 0.03],
            [0.27, 0.055],
            [0.34, 0.055],
            [0.34, -0.055],
            [0.27, -0.055],
            [0.24, -0.03],
            [0.001, -0.03],
          ],
          20,
        ),
        0,
        0.36,
        0,
        1,
        1,
        1,
        Math.PI / 2 - 0.15,
      ),
      '#c9922f',
      '#ffd97a',
    ],
    ...[
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].map(([a, b]) => [at(ball(6, 5), a * 0.09, 0.36 + b * 0.09, 0.03, 0.045), '#3a2418']),
  ],
  thistle: () =>
    [...Array(9)].map((_, i) => [
      at(box(0.1, 0.62, 0.02), 0, 0.31, 0, 1, 1, 1)
        .rotateZ(-(i - 4) * 0.2)
        .translate(0, 0.04, (i % 2) * 0.02),
      i % 2 ? '#c56aa0' : '#e79cc8',
      i % 2 ? '#e79cc8' : '#ffd9ee',
    ]),
  nobody: () => [
    [at(ball(14, 10), 0, 0.42, 0, 0.22, 0.3, 0.13), '#6f8fb0', '#93b2cf'],
    [at(ball(10, 8), 0.24, 0.38, 0, 0.09, 0.17, 0.09, 0, 0, -0.5), '#6f8fb0', '#93b2cf'],
    [at(cyl(0.2, 0.22, 0.16, 16), 0, 0.09, 0, 1, 1, 0.7), '#f3ecda'],
  ],
};
const GIANTS = ['grumble', 'drumlin', 'nan', 'skitter', 'lampeater', 'hush'],
  HANDS = ['groat', 'thistle', 'nobody'],
  MEDAL = ['#c0703a', '#cfd8df', '#ffc93c'];

// What you can click, as plain boxes: middle, size, turn.
const PICK = {
  whelks: [[-4.35, 2.45, -3.95], [4, 4.9, 1.1], 0.78],
  prizes: [[4.35, 2.5, -3.95], [4.2, 5, 1.1], -0.78],
  clothes: [[-5.1, 1, -0.75], [2.1, 2, 1.5], 1.05],
  album: [[4.75, 1.05, 0.3], [1.9, 2.1, 1.5], -0.85],
  chart: [[3.05, 0.6, 2.35], [2.1, 1.2, 2.1], 0],
  straw: [[-2.75, 1.1, 2.75], [0.95, 2.2, 0.6], 0.5],
  pet: [[0, 1.8, -0.75], [2.5, 3.3, 2.2], 0],
  tangle: [[1.25, 0.45, 2.75], [1.3, 0.95, 1], 0],
  thumb: [[-0.85, 0.6, 2.95], [1.15, 1.2, 0.9], 0],
  post: [[4.95, 0.75, 1.65], [1.15, 1.6, 0.9], -0.5],
};
const REACH = 6; // how far in front of you your hand hovers

export class HomeView {
  constructor() {
    const S = (this.scene = new THREE.Scene());
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.t = 0;
    this.a = 0;
    this.tint = [];
    this.pet = null;
    this.look = new THREE.Vector3();
    this.lean = new THREE.Vector2();
    const mat = (name, more = {}) => {
        const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, ...more });
        this.tint.push([m, TONES[name]]);
        return m;
      },
      own = (more = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, ...more });
    const add = (geo, m, x = 0, y = 0, z = 0, ry = 0, parent = S) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.rotation.y = ry;
      o.castShadow = o.receiveShadow = true;
      parent.add(o);
      return o;
    };
    this.sky = new THREE.HemisphereLight('#fff', '#8a6a5a', 1.5);
    this.sun = new THREE.DirectionalLight('#fff0d6', 2.1);
    this.sun.position.set(-3, 9, 7);
    this.sun.castShadow = true;
    Object.assign(this.sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -4, near: 1, far: 24 });
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.lamp = new THREE.Color();
    S.add(this.sky, this.sun);
    S.fog = new THREE.Fog('#000', 900, 1000); // never seen: with the same lights and fog as outdoors, the two share their shaders and nothing has to be made ready twice

    // The walls wind up and in, with ribs that follow the coil.
    {
      const fine = new THREE.BufferGeometry();
      const nu = 260,
        nv = 60,
        P = [],
        K = [],
        I = [],
        prof = new THREE.CatmullRomCurve3(
          [
            [7.1, 0],
            [7.35, 1.2],
            [7.3, 2.8],
            [6.9, 4.4],
            [6, 6],
            [4.6, 7.4],
            [2.8, 8.5],
            [0.9, 9.2],
            [0.02, 9.4],
          ].map(([x, y]) => new THREE.Vector3(x, y, 0)),
        ),
        p = new THREE.Vector3(),
        a = C('#ffffff'),
        b = C('#d9a48e'),
        k = C();
      for (let i = 0; i <= nu; i++)
        for (let j = 0; j <= nv; j++) {
          prof.getPoint(j / nv, p);
          const th = -Math.PI * 1.26 + (i / nu) * Math.PI * 1.52,
            w = th * 11 + p.y * 2.1,
            rib = Math.abs(Math.sin(w)),
            r = p.x + rib * 0.2;
          P.push(Math.cos(th) * r, p.y, Math.sin(th) * r);
          k.copy(a).lerp(b, (1 - rib) ** 2 * 0.75 + 0.12 * (0.5 + 0.5 * Math.sin(p.y * 5 + th * 2)));
          const lit =
            0.74 +
            LAMPS.reduce(
              (n, [x, y, z]) =>
                n + 0.62 / (1 + ((x - P.at(-3)) ** 2 + (y - P.at(-2)) ** 2 + (z - P.at(-1)) ** 2) * 0.55),
              0,
            );
          K.push(k.r * lit, k.g * lit, k.b * lit);
        }
      for (let i = 0; i < nu; i++)
        for (let j = 0; j < nv; j++) {
          const n = i * (nv + 1) + j;
          I.push(n, n + 1, n + nv + 1, n + 1, n + nv + 2, n + nv + 1);
        }
      fine.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      fine.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
      fine.setIndex(I);
      fine.computeVertexNormals();
      add(fine, mat('wall', { side: THREE.DoubleSide, roughness: 0.45 })).castShadow = false;
    }
    {
      const m = new THREE.MeshStandardMaterial({ map: mosaic(), roughness: 0.55 });
      this.tint.push([m, TONES.floor]);
      add(new THREE.CircleGeometry(9, 64).rotateX(-Math.PI / 2), m, 0, 0, 0).castShadow = false;
      const r = new THREE.MeshStandardMaterial({ map: spiralRug(), roughness: 0.95, transparent: true });
      this.tint.push([r, TONES.rug]);
      add(new THREE.CircleGeometry(3.1, 48).rotateX(-Math.PI / 2), r, 0, 0.012, 0.5).castShadow = false;
    }

    // A round window, straight ahead, looking out over whichever island you're on.
    this.view = new THREE.MeshBasicMaterial({ map: null, toneMapped: false });
    add(new THREE.CircleGeometry(1.75, 48), this.view, 0, 4.15, -6.75).castShadow = false;
    const metal = mat('metal', { roughness: 0.35, metalness: 0.2 });
    add(
      merge([
        [new THREE.TorusGeometry(1.78, 0.17, 12, 56), '#fff'],
        [box(0.08, 3.5, 0.08), '#fff'],
        [box(3.5, 0.08, 0.08), '#fff'],
        ...[...Array(8)].map((_, i) => [
          at(ball(8, 6), Math.cos(i * 0.785 + 0.39) * 1.78, Math.sin(i * 0.785 + 0.39) * 1.78, 0.12, 0.13),
          '#fff',
        ]),
      ]),
      metal,
      0,
      4.15,
      -6.7,
    );

    const wood = mat('wood'),
      plank = (w, x, y, z) => [at(lump(box(w, 0.16, 0.78), 0.02, w * 7 + y), x, y, z), '#e8dccb', '#ffffff'];
    // Left: the whelk shelf. Right: trophies.
    this.shelf = new THREE.Group();
    this.shelf.position.set(-4.35, 0, -3.95);
    this.shelf.rotation.y = 0.78;
    S.add(this.shelf);
    add(
      merge([
        plank(3.6, 0, 1.45, 0),
        plank(3.6, 0, 2.95, 0),
        plank(3.6, 0, 4.35, 0),
        ...[-1.78, 1.78].map((x) => [at(cyl(0.11, 0.14, 4.6, 8), x, 2.3, 0), '#d8c6b0', '#ffffff']),
      ]),
      wood,
      0,
      0,
      0,
      0,
      this.shelf,
    );
    this.whelks = new THREE.InstancedMesh(whelkGeometry(), own({ roughness: 0.4 }), 6);
    this.whelks.castShadow = true;
    this.whelks.setColorAt(0, C('#fff'));
    this.shelf.add(this.whelks);
    this.nests = add(
      merge(
        [...Array(6)].map((_, i) => [
          at(
            new THREE.TorusGeometry(0.33, 0.07, 6, 18),
            ((i % 3) - 1) * 1.12,
            (i < 3 ? 3.03 : 1.53) + 0.05,
            0.05,
            1,
            1,
            1,
            Math.PI / 2,
          ),
          '#cbb79a',
          '#fff',
        ]),
      ),
      wood,
      0,
      0,
      0,
      0,
      this.shelf,
    );
    this.wall = new THREE.Group();
    this.wall.position.set(4.35, 0, -3.95);
    this.wall.rotation.y = -0.78;
    S.add(this.wall);
    add(
      merge([
        plank(3.9, 0, 1.45, 0),
        plank(2.6, 0, 2.75, 0),
        ...[-1.93, 1.93].map((x) => [at(cyl(0.1, 0.13, 4.7, 8), x, 2.35, -0.1), '#d8c6b0', '#ffffff']),
        [
          tube(
            [
              [-1.93, 4.6, 0],
              [0, 4.22, 0.1],
              [1.93, 4.6, 0],
            ],
            0.03,
            24,
            5,
          ),
          '#fff',
        ],
      ]),
      wood,
      0,
      0,
      0,
      0,
      this.wall,
    );
    this.prizes = {};
    const dim = own({ transparent: true, opacity: 0.28, color: '#b9a99a' }),
      lit = own({ roughness: 0.35 });
    this.dim = dim;
    this.lit = lit;
    [
      ...GIANTS.map((k, i) => [k, (i - 2.5) * 0.62, 1.53, 0.95]),
      ...HANDS.map((k, i) => [k, (i - 1) * 0.82, 2.83, 1.15]),
    ].forEach(([k, x, y, z]) => {
      const o = add(merge(KEEPSAKES[k]()), dim, x, y, 0.05, 0, this.wall);
      o.scale.setScalar(z);
      this.prizes[k] = o;
    });
    this.medals = Object.keys(TRIALS).map((id, i) => {
      const u = (i / 12) * 2 - 1,
        o = add(
          merge([
            [at(cyl(0.16, 0.16, 0.05, 18), 0, -0.34, 0, 1, 1, 1, Math.PI / 2), '#fff'],
            [at(box(0.09, 0.24, 0.02), 0, -0.1, 0), '#d9503f'],
          ]),
          new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.15 }),
          u * 1.8,
          4.24 + 0.34 * u * u,
          0.12,
          0,
          this.wall,
        );
      return { id, o };
    });

    // Its cushion, and lamps over it.
    const cushion = mat('cushion', { roughness: 0.95 });
    add(
      merge([
        [
          lathe(
            [
              [0.001, 0.02],
              [1.8, 0.04],
              [1.95, 0.24],
              [1.72, 0.42],
              [1.1, 0.4],
              [0.001, 0.41],
            ],
            44,
          ),
          '#d8ccc0',
          '#ffffff',
        ],
      ]),
      cushion,
      0,
      0,
      -0.9,
    );
    add(
      merge(
        [...Array(10)].map((_, i) => [
          at(ball(7, 5), Math.cos(i * 0.628) * 1.93, 0.25, Math.sin(i * 0.628) * 1.93, 0.13),
          '#fff',
        ]),
      ),
      metal,
      0,
      0,
      -0.9,
    );
    this.glows = [];
    const bulbs = [];
    for (const [x, y, z] of LAMPS) {
      bulbs.push([at(ball(12, 9), x, y, z, 0.26, 0.32, 0.26), '#fff']);
      add(
        merge([
          [at(cyl(0.012, 0.012, 3, 4), x, y + 1.85, z), '#8a7a6a'],
          [at(new THREE.ConeGeometry(0.2, 0.16, 10), x, y + 0.36, z), '#fff'],
        ]),
        metal,
      );
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture(),
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: 0.5,
        }),
      );
      s.position.set(x, y, z);
      s.scale.setScalar(2.2);
      S.add(s);
      this.glows.push(s);
    }
    this.bulb = new THREE.MeshBasicMaterial({ color: '#ffe2a0', toneMapped: false });
    add(merge(bulbs), this.bulb).castShadow = false;

    // The trunk of clothes.
    add(
      merge([
        [at(lump(box(1.9, 0.95, 1.15), 0.02, 3), 0, 0.5, 0), '#cdb99f', '#fff'],
        [at(cyl(0.6, 0.6, 1.94, 18), 0, 0.98, 0, 1, 1, 1, 0, 0, Math.PI / 2), '#e8dac4', '#fff'],
      ]),
      wood,
      -5.1,
      0,
      -0.75,
      1.05,
    );
    add(
      merge([
        [at(box(0.14, 1.65, 1.28), -0.62, 0.8, 0), '#fff'],
        [at(box(0.14, 1.65, 1.28), 0.62, 0.8, 0), '#fff'],
        [at(box(0.34, 0.4, 0.12), 0, 0.86, 0.62), '#fff'],
      ]),
      metal,
      -5.1,
      0,
      -0.75,
      1.05,
    );
    add(
      merge([
        [
          tube(
            [
              [-0.7, 1.45, 0.5],
              [-0.5, 1.2, 0.72],
              [-0.52, 0.7, 0.72],
              [-0.42, 0.3, 0.76],
            ],
            [0.13, 0.17],
            12,
            8,
          ),
          '#d9503f',
          '#ff8f74',
        ],
        [at(ball(10, 7), 0.25, 1.62, 0.1, 0.34, 0.2, 0.34), '#3f8f8a', '#7fd0c4'],
      ]),
      own(),
      -5.1,
      0,
      -0.75,
      1.05,
    );
    // The scrapbook on its stand.
    add(
      merge([
        [at(cyl(0.1, 0.16, 1.5, 10), 0, 0.75, 0), '#d8c6b0', '#fff'],
        [at(cyl(0.55, 0.6, 0.12, 14), 0, 0.06, 0), '#d8c6b0'],
        [at(box(1.7, 0.1, 1.15), 0, 1.56, 0, 1, 1, 1, 0.42), '#fff'],
      ]),
      wood,
      4.75,
      0,
      0.3,
      -0.85,
    );
    add(
      merge([
        [at(box(0.72, 0.09, 0.95), -0.37, 1.67, 0.02, 1, 1, 1, 0.42, 0, 0.09), '#f3e6cc', '#fffdf4'],
        [at(box(0.72, 0.09, 0.95), 0.37, 1.67, 0.02, 1, 1, 1, 0.42, 0, -0.09), '#f3e6cc', '#fffdf4'],
        [at(box(0.34, 0.02, 0.38), -0.37, 1.75, 0, 1, 1, 1, 0.42, 0.1, 0.09), '#6fb0a8'],
        [at(box(0.34, 0.02, 0.38), 0.33, 1.75, -0.12, 1, 1, 1, 0.42, -0.14, -0.09), '#e39a6a'],
        [at(box(0.34, 0.02, 0.3), 0.42, 1.6, 0.27, 1, 1, 1, 0.42, 0.08, -0.09), '#a88ad0'],
      ]),
      own({ roughness: 0.85 }),
      4.75,
      0,
      0.3,
      -0.85,
    );
    // The sea chart, on a low round table.
    add(
      merge([
        [at(cyl(1.02, 1.02, 0.13, 28), 0, 0.9, 0), '#e8dccb', '#fff'],
        [at(cyl(0.16, 0.32, 0.86, 10), 0, 0.44, 0), '#d8c6b0'],
      ]),
      wood,
      3.05,
      0,
      2.35,
    );
    const chart = new THREE.MeshStandardMaterial({
      roughness: 0.9,
      map: canvas(512, (x, n) => {
        x.fillStyle = '#2f6f7c';
        x.fillRect(0, 0, n, n);
        x.strokeStyle = 'rgba(255,255,255,.25)';
        x.lineWidth = 3;
        for (let i = 0; i < 26; i++) {
          const u = (i * 97) % n,
            v = (i * 61) % n;
          x.beginPath();
          x.arc(u, v, 13, 3.5, 5.9);
          x.stroke();
        }
        const pts = [
          [90, 320, '#7fb069'],
          [190, 150, '#c98a5a'],
          [215, 400, '#eef6fa'],
          [310, 270, '#5fb7a8'],
          [345, 90, '#e8c06a'],
          [385, 420, '#6a5a9a'],
          [450, 250, '#c9c2d6'],
        ];
        x.setLineDash([9, 9]);
        x.strokeStyle = '#ffd98a';
        x.lineWidth = 4;
        x.beginPath();
        for (const [u, v] of pts) x.lineTo(u, v);
        x.stroke();
        x.setLineDash([]);
        for (const [u, v, c] of pts) {
          x.fillStyle = '#f0deb0';
          x.beginPath();
          x.ellipse(u, v, 37, 28, u, 0, 6.3);
          x.fill();
          x.fillStyle = c;
          x.beginPath();
          x.ellipse(u, v, 27, 19, u, 0, 6.3);
          x.fill();
        }
      }),
    });
    add(new THREE.BoxGeometry(1.5, 0.03, 1.15), chart, 3.05, 0.985, 2.35, -0.25);
    // Strawbert, between bouts.
    this.straw = add(
      merge([
        [at(cyl(0.07, 0.09, 1.2, 8), 0, 0.6, 0), '#7a5434'],
        [at(lump(ball(16, 12), 0.09, 12), 0, 1.15, 0, 0.52, 0.66, 0.42), '#d9b04e', '#f3d98a'],
        [at(lump(ball(14, 10), 0.09, 13), 0, 2.02, 0.02, 0.38, 0.36, 0.34), '#e2bd62', '#f7e2a0'],
        [at(cyl(0.72, 0.76, 0.05, 22), 0, 2.26, 0, 1, 1, 1, 0.1), '#c99a3e', '#ecc974'],
        [at(ball(12, 8), 0, 2.32, 0, 0.36, 0.24, 0.36), '#d8ab4c', '#f3d98a'],
        [at(new THREE.TorusGeometry(0.35, 0.05, 6, 20), 0, 2.31, 0, 1, 1, 1, Math.PI / 2 + 0.1), '#c9483a'],
        ...[-1, 1].flatMap((s) => [
          [
            tube(
              [
                [s * 0.4, 1.4, 0],
                [s * 0.85, 1.55, 0.1],
                [s * 1.12, 1.35, 0.25],
              ],
              [0.13, 0.09],
              8,
              7,
            ),
            '#d9b04e',
            '#f3d98a',
          ],
          [at(cyl(0.07, 0.07, 0.04, 12), s * 0.14, 2.06, 0.35, 1, 1, 1, Math.PI / 2), '#3a2a2a'],
          [
            tube(
              [
                [s * 0.16, 2.45, 0],
                [s * 0.34, 2.75, 0],
                [s * 0.28, 3.02, 0.05],
              ],
              [0.04, 0.02],
              6,
              5,
            ),
            '#7a5434',
          ],
        ]),
        [at(new THREE.TorusGeometry(0.13, 0.02, 5, 12, Math.PI), 0, 1.95, 0.35, 1, 1, 1, 0, 0, Math.PI), '#3a2a2a'],
        [at(box(0.34, 0.3, 0.03), 0.12, 1.12, 0.42, 1, 1, 1, 0, 0.2, 0.2), '#c9483a', '#f08a6a'],
      ]),
      own({ roughness: 0.95 }),
      -2.75,
      0,
      2.75,
      0.5,
    );
    this.straw.scale.setScalar(0.72);

    // Signs of what kind of god lives here.
    const R = makeRng(31),
      kind = [],
      cruel = [];
    for (let k = 0; k < 5; k++) {
      const a0 = -2.95 + k * 0.52,
        a1 = a0 + 0.5,
        P = [0, 0.5, 1].map((u) => {
          const a = lerp(a0, a1, u);
          return [Math.cos(a) * 6.75, 5.15 - Math.sin(u * Math.PI) * 0.55, Math.sin(a) * 6.75];
        });
      kind.push([tube(P, 0.05, 14, 5), '#5f9a52']);
      for (let i = 0; i < 15; i++) {
        const u = i / 14,
          a = lerp(a0, a1, u),
          y = 5.15 - Math.sin(u * Math.PI) * 0.55,
          s = 0.13 + R() * 0.1,
          c = ['#ff9fb6', '#fff3d6', '#ffcf5c', '#ff8a6a', '#c9a0f0'][i % 5];
        for (let q = 0; q < 5; q++)
          kind.push([
            at(
              ball(6, 5),
              Math.cos(a) * 6.62 + Math.cos(q * 1.257) * s * 0.75,
              y + Math.sin(q * 1.257) * s * 0.75,
              Math.sin(a) * 6.62 + 0.08,
              s * 0.55,
            ),
            c,
          ]);
        kind.push([at(ball(6, 5), Math.cos(a) * 6.55, y, Math.sin(a) * 6.55 + 0.14, s * 0.4), '#ffd35c']);
      }
    }
    for (let k = 0; k < 9; k++) {
      const a = -2.95 + k * 0.33,
        h = 2.6 + R() * 2.6,
        P = [...Array(6)].map((_, i) => {
          const b = a + Math.sin(i * 1.3 + k) * 0.09;
          return [Math.cos(b) * (7.0 - i * 0.12), (i / 5) * h, Math.sin(b) * (7.0 - i * 0.12)];
        });
      cruel.push([tube(P, [0.15, 0.03], 18, 6), '#2a1a22', '#4a2a34']);
      for (let i = 1; i < 9; i++) {
        const u = i / 9,
          b = a + Math.sin(u * 6.5 + k) * 0.09,
          g = spike(0.055, 0.42, 0.2);
        g.rotateX(0.9);
        g.rotateY(i * 2.1);
        g.translate(Math.cos(b) * (6.95 - u * 0.6), u * h, Math.sin(b) * (6.95 - u * 0.6));
        cruel.push([g, '#1c1016', '#7a2a30']);
      }
    }
    this.kind = add(merge(kind), own());
    this.cruel = add(merge(cruel), own({ emissive: '#5a1408', emissiveIntensity: 0.25 }));
    this.kind.castShadow = this.cruel.castShadow = false;
    this.embers = new THREE.Points(
      new THREE.BufferGeometry(),
      new THREE.PointsMaterial({
        size: 0.09,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        map: glowTexture(),
      }),
    );
    this.dust = [...Array(46)].map(() => [(R() - 0.5) * 11, R() * 6.5, (R() - 0.7) * 8, R() * 9]);
    this.embers.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(46 * 3), 3));
    this.embers.frustumCulled = false;
    S.add(this.embers);
    this.furnish();
  }

  // Your hand comes in with you. The things you can use lift a little when it's over them.
  furnish() {
    this.hand = new HandView();
    this.hand.group.scale.setScalar(0.46);
    this.hand.group.traverse((o) => {
      o.castShadow = false;
    });
    this.scene.add(this.hand.group);
    // A soft patch behind it, dark for a pale hand and glowing for a dark one, so it stands out against anything in here.
    this.shade = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        transparent: true,
        depthTest: false,
        depthWrite: false,
        opacity: 0.8,
      }),
    );
    this.shade.renderOrder = 45;
    this.shade.scale.set(1.15, 1.35, 1);
    this.scene.add(this.shade);
    this.palm = new THREE.Vector3();
    this.press = 0;
    this.over = null;
    const near = (x, z) =>
      this.scene.children.filter((o) => o.isMesh && Math.hypot(o.position.x - x, o.position.z - z) < 0.05 && (x || z));
    this.things = { whelks: this.shelf, prizes: this.wall };
    // A crate of rope: spare Knots, once you've undone a real one.
    {
      const P = [[at(box(1.2, 0.12, 0.86), 0, 0.06, 0), '#5a3b26', '#8a5f3c']];
      for (const k of [-1, 1]) {
        P.push(
          [at(box(1.24, 0.5, 0.08), 0, 0.32, k * 0.42), '#6a4630', '#b07d4c'],
          [at(box(0.08, 0.5, 0.84), k * 0.6, 0.32, 0), '#6a4630', '#b07d4c'],
        );
      }
      for (let i = 0; i < 6; i++) {
        const a = i * 2.4,
          r = 0.2 + (i % 2) * 0.1,
          pts = [];
        for (let j = 0; j <= 20; j++) {
          const b = (j / 20) * 6.283;
          pts.push([
            Math.cos(a) * 0.24 + Math.cos(b) * r * 1.2,
            0.48 + Math.sin(b * 2 + i) * 0.1 + i * 0.03,
            Math.sin(a) * 0.14 + Math.sin(b) * r,
          ]);
        }
        P.push([
          tube(pts, 0.055, 40, 7),
          ['#b9855a', '#c9584a', '#3f8f8a'][i % 3],
          ['#e8c490', '#ff8f7a', '#7fd0c4'][i % 3],
        ]);
      }
      const o = new THREE.Mesh(merge(P), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
      o.position.set(PICK.tangle[0][0], 0, PICK.tangle[0][2]);
      o.castShadow = o.receiveShadow = true;
      this.scene.add(o);
    }
    // The thumb piano: a fat gourd box with ten tongues, on a little stool.
    {
      const P = [
        [at(cyl(0.5, 0.56, 0.1, 20), 0, 0.5, 0), '#8a5f3c', '#c08a56'],
        ...[0, 1, 2].map((i) => [
          at(cyl(0.05, 0.07, 0.5, 8), Math.cos(i * 2.094 + 0.5) * 0.36, 0.25, Math.sin(i * 2.094 + 0.5) * 0.36),
          '#6a4630',
        ]),
        [at(lump(box(0.92, 0.2, 0.7), 0.012, 5), 0, 0.68, 0, 1, 1, 1, 0.16), '#a8683a', '#e0a060'],
        [at(box(0.8, 0.05, 0.05), 0, 0.84, -0.17, 1, 1, 1, 0.16), '#5a3a24'],
        [at(cyl(0.11, 0.11, 0.02, 18), 0, 0.755, 0.2, 1, 1, 1, 0.16), '#3a2418'],
      ];
      for (let i = 0; i < 10; i++) {
        const d = Math.abs(i - 4.5) / 4.5,
          l = 0.5 - d * 0.16;
        P.push([
          at(box(0.05, 0.02, l), (i - 4.5) * 0.078, 0.86 - l * 0.06, -0.24 + l / 2, 1, 1, 1, 0.24),
          '#b8c4cc',
          '#f4fbff',
        ]);
      }
      const o = new THREE.Mesh(merge(P), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }));
      o.position.set(PICK.thumb[0][0], 0, PICK.thumb[0][2]);
      o.castShadow = o.receiveShadow = true;
      this.scene.add(o);
    }
    this.letters();
    // How far down the Ravel you've been: a rope from the roof with a fat knot for every landing, and at the end of it all, the first one, under glass.
    {
      const P = [
        [
          tube(
            [...Array(24)].map((_, i) => [Math.sin(i * 0.8) * 0.03, i * 0.28, Math.cos(i * 0.7) * 0.03]),
            0.065,
            70,
            7,
          ),
          '#a8763e',
          '#f0d29a',
        ],
      ];
      this.rope = new THREE.Group();
      this.rope.position.set(2.15, 0.75, -5.35);
      this.scene.add(this.rope);
      const put = (parts, y) => {
        const m = new THREE.Mesh(merge(parts), this.lit);
        m.position.y = y;
        this.rope.add(m);
        return m;
      };
      put(P, 0);
      put([[at(spike(0.09, 0.4, 0), 0, 0, 0, 1, -1, 1), '#a8763e', '#f0d29a']], 0.03);
      this.turns = ['#c9a06a', '#7fb07a', '#5fa8b8', '#5f7fd0', '#8f6fd0', '#c05f98', '#d8604a', '#ffcf5c'].map(
        (c, i) => put([[new THREE.TorusKnotGeometry(0.15, 0.07, 56, 8, 2, 3), c, '#fff6e4']], 4.3 - i * 0.56),
      );
    }
    {
      const P = [
        [at(cyl(0.34, 0.42, 1.1, 14), 0, 0.55, 0), '#8a5f3c', '#d9a870'],
        [at(cyl(0.5, 0.5, 0.08, 20), 0, 1.14, 0), '#6a4630', '#c08a56'],
        [at(ball(16, 8), 0, 1.2, 0, 0.36, 0.1, 0.3), '#3a2f6a', '#7a6ac0'],
        [at(ball(10, 8), 0, 1.42, 0, 0.075, 0.07, 0.07), '#c23a2c', '#ff7a5e'],
      ];
      for (const k of [-1, 1])
        P.push(
          [
            tube(
              [
                [0, 1.42, 0],
                [k * 0.14, 1.58, 0],
                [k * 0.3, 1.56, 0],
                [k * 0.24, 1.42, 0.02],
                [0, 1.41, 0],
              ],
              0.036,
              24,
              7,
            ),
            '#d8483a',
            '#ff8a72',
          ],
          [
            tube(
              [
                [0, 1.42, 0],
                [k * 0.09, 1.38, 0.1],
                [k * 0.2, 1.3, 0.2],
              ],
              0.03,
              10,
              7,
            ),
            '#d8483a',
            '#ff8a72',
          ],
          [at(cyl(0.032, 0.032, 0.07, 7), k * 0.215, 1.29, 0.215, 1, 1, 1, 0.9, 0, -k * 0.6), '#d9a02c', '#ffe9a8'],
        );
      this.first = new THREE.Group();
      this.first.position.set(-2.15, 0, -5.2);
      this.first.add(new THREE.Mesh(merge(P), this.lit));
      const glass = new THREE.Mesh(
        lathe(
          [
            [0.45, 1.18],
            [0.45, 1.6],
            [0.36, 1.86],
            [0.2, 1.98],
            [0.001, 2.02],
          ],
          24,
        ),
        new THREE.MeshStandardMaterial({
          color: '#dff6ff',
          transparent: true,
          opacity: 0.16,
          roughness: 0.1,
          depthWrite: false,
        }),
      );
      this.first.add(glass);
      this.scene.add(this.first);
    }
    for (const k of ['clothes', 'album', 'chart', 'straw', 'tangle', 'thumb', 'post']) {
      const [x, , z] = PICK[k][0],
        g = (this.things[k] = new THREE.Group()),
        set = near(x, z);
      g.position.set(x, 0, z);
      this.scene.add(g);
      for (const o of set) g.attach(o);
    }
    this.boxes = Object.entries(PICK).map(([k, [p, size, turn]]) => {
      const o = new THREE.Mesh(box(...size));
      o.position.set(...p);
      o.rotation.y = turn;
      o.name = k;
      o.updateMatrixWorld();
      return o;
    });
    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
  }
  // The letter rack: a stand with three slots, filled with whatever has come. The one that wants answering stands up and glows.
  letters() {
    const [x, , z] = PICK.post[0],
      turn = PICK.post[2],
      P = [
        [at(box(1.05, 0.1, 0.7), 0, 0.05, 0), '#5a3b26', '#8a5f3c'],
        ...[-1, 1].map((k) => [at(lump(box(0.1, 1.15, 0.5), 0.012, k + 3), k * 0.5, 0.6, 0), '#6a4630', '#b07d4c']),
        ...[0, 1, 2].flatMap((i) => [
          [at(box(0.98, 0.3 - i * 0.02, 0.05), 0, 0.3 + i * 0.3, 0.24 - i * 0.16), '#8a5f3c', '#c08a56'],
          [at(box(0.98, 0.05, 0.16), 0, 0.17 + i * 0.3, 0.16 - i * 0.16), '#6a4630'],
        ]),
      ],
      o = new THREE.Mesh(merge(P), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })),
      paper = merge([
        [box(0.4, 0.28, 0.02), '#f8edcf', '#fffaf0'],
        [at(cyl(0.035, 0.035, 0.02, 10), 0, 0.02, 0.012, 1, 1, 1, 1.571), '#d94f45'],
      ]);
    this.mail = new THREE.InstancedMesh(
      paper,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
      9,
    );
    this.mail.frustumCulled = false;
    this.urgent = new THREE.Mesh(
      paper,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.9,
        emissive: '#ffb040',
        emissiveIntensity: 0.45,
      }),
    );
    this.urgent.scale.setScalar(1.5);
    o.position.set(x, 0, z);
    o.rotation.y = turn;
    this.mail.position.set(x, 0, z);
    this.mail.rotation.y = turn;
    this.urgent.position.set(x, 1.32, z);
    this.urgent.rotation.set(-0.12, turn, 0.1);
    o.castShadow = o.receiveShadow = this.mail.castShadow = true;
    this.scene.add(o, this.mail, this.urgent);
  }
  post(s) {
    const n = Math.min(9, (s.post ? pile(s).length : 0) + Object.keys(s.post?.done || {}).length),
      M = new THREE.Matrix4();
    this.things.post.visible = n > 0 || !!s.post?.open;
    this.urgent.visible = !!s.post?.open;
    this.mail.count = n;
    for (let i = 0; i < n; i++) {
      const row = i % 3;
      M.makeRotationZ((((i * 7) % 5) - 2) * 0.06);
      M.setPosition(
        ((Math.floor(i / 3) + (row % 2) * 0.35) % 3) * 0.28 - 0.3,
        0.42 + row * 0.3,
        0.17 - row * 0.16 - Math.floor(i / 3) * 0.02,
      );
      this.mail.setMatrixAt(i, M);
    }
    this.mail.instanceMatrix.needsUpdate = true;
  }
  aim(x, y) {
    this.ray.setFromCamera(this.ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.camera);
    return this.ray;
  }
  // What's under a spot on the page, if it's something you can use.
  pick(x, y) {
    return (
      this.aim(x, y).intersectObjects(
        this.boxes.filter((o) => this.things[o.name]?.visible !== false),
        false,
      )[0]?.object.name || null
    );
  }

  // Set out what this game has won so far.
  enter(w) {
    const s = w.s,
      c = s.creature,
      M = new THREE.Matrix4();
    this.w = w;
    if (this.pet?.species !== c.species) {
      this.pet?.dispose();
      this.pet = new CreatureView(c.species);
      this.pet.group.position.set(0, 0.4, -0.75);
      this.scene.add(this.pet.group);
    }
    this.pet.a = c.align;
    this.a = s.god.align;
    this.glad = 0;
    this.things.tangle.visible = Object.keys(s.knots || {}).length > 0;
    this.post(s);
    const list = s.shelf || [];
    for (let i = 0; i < 6; i++) {
      const on = i < list.length;
      M.makeRotationY(((i * 0.37) % 0.6) - 0.3).scale(tmpV.setScalar(on ? 0.8 : 0.0001));
      M.setPosition(((i % 3) - 1) * 1.12, i < 3 ? 3.08 : 1.58, 0.05);
      this.whelks.setMatrixAt(i, M);
      this.whelks.setColorAt(i, C(CORK[list[i]] || '#fff'));
    }
    this.whelks.instanceMatrix.needsUpdate = this.whelks.instanceColor.needsUpdate = true;
    const deep = s.ravel?.n || 0;
    this.rope.visible = deep > 0;
    this.turns.forEach((m, i) => {
      m.visible = deep >= (i + 1) * LANDING;
    });
    this.first.visible = deep >= FLOORS;
    const done = settled(s);
    for (const [k, o] of Object.entries(this.prizes)) o.material = done.has(k) ? this.lit : this.dim;
    for (const { id, o } of this.medals) {
      const m = s.medals?.[id]?.medal;
      o.visible = m >= 0;
      if (m >= 0) o.material.color.set(MEDAL[m]);
    }
    // The view: today's sky over this island's own hills.
    const L = w.isle.look,
      day = 1 - w.night,
      hill = L.land[1],
      sea = '#2f8a9a';
    this.view.map?.dispose();
    this.view.map = canvas(256, (x, n) => {
      const g = x.createLinearGradient(0, 0, 0, n * 0.7),
        k = (d, v) => `#${C(v).lerp(C(d), day).getHexString()}`;
      g.addColorStop(0, k('#6fb8d8', '#141a3a'));
      g.addColorStop(1, k('#fff0cf', '#4a4a7a'));
      x.fillStyle = g;
      x.fillRect(0, 0, n, n);
      if (day < 0.5) {
        x.fillStyle = '#fff';
        for (let i = 0; i < 40; i++) x.fillRect((i * 83) % n, (i * 37) % (n * 0.55), 2, 2);
      }
      x.fillStyle = k('#fff6da', '#e6ebff');
      x.beginPath();
      x.arc(n * 0.7, n * 0.26, n * 0.07, 0, 6.3);
      x.fill();
      x.fillStyle = k(sea, '#16304a');
      x.fillRect(0, n * 0.66, n, n);
      x.fillStyle = k(hill, '#22303a');
      x.beginPath();
      x.moveTo(0, n * 0.72);
      x.quadraticCurveTo(n * 0.2, n * 0.42, n * 0.42, n * 0.66);
      x.quadraticCurveTo(n * 0.62, n * 0.5, n * 0.86, n * 0.7);
      x.lineTo(n, n);
      x.lineTo(0, n);
      x.fill();
    });
    this.view.needsUpdate = true;
  }
  resize(W, H, side = 0) {
    this.camera.aspect = W / H;
    this.back = Math.max(11.2, 17.2 / (W / H));
    if (side) this.camera.setViewOffset(W, H, side, 0, W, H);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }
  // Where a thing in the room is on the page.
  onScreen(p) {
    tmpV.set(...p).project(this.camera);
    return { x: ((tmpV.x + 1) / 2) * innerWidth, y: ((1 - tmpV.y) / 2) * innerHeight };
  }
  update(dt, mouse) {
    const w = this.w,
      c = w.s.creature,
      t = (this.t += dt);
    this.sun.shadow.intensity = this.plain ? 0 : 1;
    this.a = damp(this.a, w.s.god.align, 2, dt);
    const a = this.a,
      g = clamp(a),
      e = clamp(-a);
    this.glad = Math.max(0, (this.glad || 0) - dt);
    for (const [m, tones] of this.tint) mix(m.color, tones, a);
    mix(this.sky.color, TONES.sky, a);
    this.sky.intensity = 2.1 - e * 0.5 + Math.sin(t * 9) * e * 0.12;
    this.sun.intensity = 2.1 - e * 1.1;
    mix(this.lamp, TONES.lamp, a);
    this.sky.color.lerp(this.lamp, 0.32);
    mix(this.bulb.color, TONES.lamp, a);
    for (const s of this.glows) {
      s.material.color.copy(this.lamp);
      s.material.opacity =
        0.36 + 0.05 * Math.sin(t * 2 + s.position.x) + e * 0.12 * Math.sin(t * 13 + s.position.x * 3);
    }
    this.scene.background = mix((this.bg ||= new THREE.Color()), ['#2a1a26', '#b08a68', '#d9b48c'], a);
    for (const [o, k] of [
      [this.kind, clamp((g - 0.08) / 0.4)],
      [this.cruel, clamp((e - 0.08) / 0.4)],
    ]) {
      o.visible = k > 0.02;
      o.scale.set(1, Math.max(0.01, o === this.cruel ? k : 1), 1);
      o.position.y = o === this.kind ? (1 - k) * 3 : 0;
    }
    const p = this.embers.geometry.attributes.position;
    this.dust.forEach(([x, y, z, o], i) => {
      const up = (y + t * (0.12 + e * 0.5) + o) % 6.5;
      p.setXYZ(i, x + Math.sin(t * 0.4 + o) * 0.4, up, z + Math.cos(t * 0.3 + o) * 0.3);
    });
    p.needsUpdate = true;
    mix(this.embers.material.color, TONES.lamp, a);
    this.embers.material.opacity = 0.35 + e * 0.5;
    this.embers.material.size = 0.09 + e * 0.05;
    this.straw.rotation.z = Math.sin(t * 1.1) * 0.03;
    // Leaning about a little with the pointer makes it feel like a place.
    this.lean.x = damp(this.lean.x, (mouse.x / innerWidth - 0.5) * 1.5, 3, dt);
    this.lean.y = damp(this.lean.y, (mouse.y / innerHeight - 0.5) * 0.7, 3, dt);
    this.camera.position.set(this.lean.x, 3.6 - this.lean.y, this.back);
    this.camera.lookAt(this.lean.x * 0.2, 2.55, -1.2);
    this.camera.updateMatrixWorld();
    this.look.set((mouse.x / innerWidth - 0.5) * 9, 4.6 - (mouse.y / innerHeight) * 5, 6);
    const tired = c.energy < 0.25,
      anim = this.glad > 0 ? 'dance' : tired ? 'sleep' : 'idle';
    for (const [k, o] of Object.entries(this.things)) {
      const up = (o.userData.up = damp(o.userData.up || 0, this.over === k ? 1 : 0, 14, dt));
      o.scale.setScalar(1 + up * 0.05);
      o.position.y = up * 0.09;
    }
    // The middle of the palm sits on the pointer, as it does outdoors.
    {
      const H = this.hand,
        r = this.aim(mouse.x, mouse.y).ray,
        dx = (mouse.x - (this.wasX ?? mouse.x)) / Math.max(dt, 1e-3);
      this.wasX = mouse.x;
      this.press = Math.max(0, this.press - dt);
      this.swing = damp(this.swing || 0, -dx * 0.0005, 10, dt);
      H.group.visible = !this.busy;
      H.group.rotation.set(-0.8, Math.PI, 0);
      H.update(dt, {
        align: w.s.god.align,
        mode: this.press > 0 ? 'grip' : this.over === 'pet' ? 'stroke' : this.over ? 'ready' : 'open',
        swing: this.swing,
      });
      H.palm(this.palm);
      H.group.position.copy(r.origin).addScaledVector(r.direction, REACH).sub(this.palm);
      this.shade.visible = H.group.visible;
      this.shade.position.copy(r.origin).addScaledVector(r.direction, REACH);
      mix(this.shade.material.color, ['#ffa566', '#2a141c', '#2a141c'], a);
    }
    this.pet.update(
      {
        ...c,
        size: ({ owlmoth: 1.08, kettleback: 1.04 }[c.species] || 1) * 0.98,
        big: 1,
        anim,
        animT: t % 60,
        move: 0,
        hold: null,
        glad: this.glad,
        sad: 0,
        plan: null,
      },
      dt,
      this.look,
    );
    this.pet.group.rotation.y = 0;
  }
  pat() {
    this.glad = 2.2;
  }
  dispose() {
    this.pet?.dispose();
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      if (o.material) {
        if (o.material.map && o.material.map !== glowTexture()) o.material.map.dispose();
        o.material.dispose();
      }
      if (o.isInstancedMesh) o.dispose();
    });
    this.sun.shadow.map?.dispose();
  }
}
const tmpV = new THREE.Vector3();
// Everybody big who has been settled, one way or the other, on any island.
export function settled(s) {
  const out = new Set(Object.keys(s.rivals || {}));
  for (const p of [s, ...Object.values(s.atlas || {})]) if (p?.titan?.done) out.add(p.titan.id);
  return out;
}
