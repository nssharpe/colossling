// What your hand can wear (js/sim/handwear.js says what each one does). Each piece hangs from one of the hand's own joints.
import * as THREE from 'three';
import { merge } from './models.js';
import { at, ball, lathe, tube } from './scenery.js';
import { glowTexture } from './creatureView.js';
import { HANDWEAR } from '../sim/handwear.js';

const cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n),
  ring = (r, t, n = 26) => new THREE.TorusGeometry(r, t, 8, n),
  box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  PI = Math.PI;
export const NAILS = {
  coral: '#ff6f5e',
  sky: '#4aa8e8',
  moss: '#6aa83e',
  plum: '#8a3f9e',
  midnight: '#2c2f7a',
  gold: '#ffbe2e',
  embers: '#ff7a2e',
};
// Shoes are made standing on the floor with the toes toward +z, and hats sitting on it. This turns them to fit a fingertip or the wrist.
const fit = (parts) => merge(parts).rotateX(-PI / 2);
const shoe = {
  // [parts, how thick the sole is]
  boots: [
    [
      [at(cyl(0.135, 0.125, 0.3), 0, 0.27, 0), '#c93a2e', '#f0664f'],
      [at(ball(14, 10), 0, 0.1, 0.07, 0.14, 0.1, 0.2), '#c93a2e', '#f0664f'],
      [at(box(0.25, 0.04, 0.38), 0, 0.02, 0.05), '#5a2420'],
      [at(ring(0.135, 0.022), 0, 0.42, 0, 1, 1, 1, PI / 2), '#ffe2c0'],
    ],
    0.03,
  ],
  springs: [
    [
      [
        tube(
          [...Array(41)].map((_, i) => {
            const a = (i / 40) * PI * 7;
            return [Math.cos(a) * 0.1, 0.05 + (i / 40) * 0.2, Math.sin(a) * 0.1];
          }),
          0.02,
          90,
          6,
        ),
        '#b9c6d2',
        '#f4fbff',
      ],
      [at(cyl(0.15, 0.15, 0.04), 0, 0.02, 0), '#d9573f', '#ff8a5e'],
      [at(cyl(0.14, 0.13, 0.07), 0, 0.29, 0), '#d9573f', '#ff8a5e'],
    ],
    0.18,
  ],
  slippers: [
    [
      [at(ball(14, 10), 0, 0.12, 0.05, 0.19, 0.14, 0.25), '#e9e2ea', '#ffffff'],
      [at(ball(10, 8), 0, 0.14, 0.27, 0.09), '#4a3a5c', '#6a567e'],
      [at(ring(0.13, 0.055), 0, 0.24, 0, 1, 1, 1, PI / 2), '#f6c3d2', '#ffe3ea'],
      ...[-1, 1].map((k) => [at(ball(8, 6), k * 0.12, 0.2, 0.2, 0.055, 0.03, 0.09, 0, k * 0.5), '#4a3a5c', '#6a567e']),
    ],
    0.03,
  ],
  flippers: [
    [
      [
        at(new THREE.CylinderGeometry(0.36, 0.36, 0.035, 18, 1, false, -0.55, 1.1), 0, 0.03, -0.02, 1, 1, 1.35),
        '#2f8fb0',
        '#6fd0e0',
      ],
      [at(ball(12, 8), 0, 0.08, 0.02, 0.14, 0.09, 0.17), '#2f8fb0', '#6fd0e0'],
      [at(ring(0.115, 0.03), 0, 0.17, 0, 1, 1, 1, PI / 2), '#ffc94a'],
      ...[-0.3, 0, 0.3].map((a) => [
        at(box(0.022, 0.03, 0.34), Math.sin(a) * 0.3, 0.05, Math.cos(a) * 0.3, 1, 1, 1, 0, a),
        '#ffc94a',
      ]),
    ],
    0.03,
  ],
};
const hat = {
  crown: [
    [at(cyl(0.2, 0.19, 0.11, 20), 0, 0.06, 0), '#e0a32c', '#ffe07a'],
    ...[...Array(6)].map((_, i) => [
      at(new THREE.ConeGeometry(0.055, 0.17, 6), Math.cos((i * PI) / 3) * 0.17, 0.18, Math.sin((i * PI) / 3) * 0.17),
      '#e0a32c',
      '#fff0a8',
    ]),
    ...[...Array(6)].map((_, i) => [
      at(ball(7, 5), Math.cos((i * PI) / 3) * 0.17, 0.28, Math.sin((i * PI) / 3) * 0.17, 0.03),
      i % 2 ? '#e2543f' : '#4aa8d8',
    ]),
  ],
  party: [
    [at(new THREE.ConeGeometry(0.19, 0.46, 20), 0, 0.23, 0), '#e0567e', '#ffd15c'],
    ...[0.1, 0.2, 0.3].flatMap((y, j) =>
      [...Array(5 - j)].map((_, i) => [
        at(
          ball(6, 5),
          Math.cos(i * 2.4 + j) * 0.19 * (1 - y / 0.46),
          y,
          Math.sin(i * 2.4 + j) * 0.19 * (1 - y / 0.46),
          0.026,
        ),
        i % 2 ? '#5fd0e0' : '#fff4d8',
      ]),
    ),
    [at(ball(9, 7), 0, 0.48, 0, 0.07), '#5fd0e0', '#e6fbff'],
  ],
  acorn: [
    [at(ball(18, 10), 0, 0.02, 0, 0.27, 0.17, 0.27), '#7a4f2c', '#b98549'],
    ...[...Array(26)].map((_, i) => {
      const a = i * 2.4,
        u = Math.sqrt(i / 26) * 0.95;
      return [
        at(
          ball(6, 4),
          Math.cos(a) * 0.27 * u,
          0.02 + 0.165 * Math.sqrt(1 - u * u),
          Math.sin(a) * 0.27 * u,
          0.042,
          0.022,
          0.042,
        ),
        '#8f5f35',
        '#cf9c5a',
      ];
    }),
    [at(cyl(0.02, 0.03, 0.14, 7), 0, 0.23, 0, 1, 1, 1, 0, 0, 0.25), '#5a3a20'],
  ],
  nightcap: [
    [
      at(
        lathe(
          [
            [0.001, 0.0],
            [0.22, 0.0],
            [0.215, 0.08],
            [0.13, 0.26],
            [0.06, 0.4],
            [0.001, 0.44],
          ],
          20,
        ),
        0,
        0,
        0,
      ),
      '#4a5aa8',
      '#8fa4e8',
    ],
    [at(ring(0.215, 0.045), 0, 0.02, 0, 1, 1, 1, PI / 2), '#fff6e4', '#ffffff'],
    [
      tube(
        [
          [0, 0.4, 0],
          [0.08, 0.46, 0.02],
          [0.2, 0.36, 0.03],
          [0.25, 0.2, 0.03],
        ],
        [0.055, 0.03],
        12,
        7,
      ),
      '#8fa4e8',
    ],
    [at(ball(9, 7), 0.255, 0.15, 0.03, 0.065), '#fff6e4', '#ffffff'],
    ...[0.12, 0.22].map((y) => [at(ring(0.19 - y * 0.35, 0.014), 0, y, 0, 1, 1, 1, PI / 2), '#ffd98a']),
  ],
  straw: [
    [at(cyl(0.42, 0.45, 0.03, 26), 0, 0.02, 0), '#d8ab4a', '#f6dc8e'],
    [at(ball(16, 10), 0, 0.07, 0, 0.21, 0.19, 0.21), '#d8ab4a', '#f6dc8e'],
    [at(cyl(0.215, 0.215, 0.06, 20), 0, 0.07, 0), '#d8584a', '#f07a62'],
  ],
  thimble: [
    [
      at(
        lathe(
          [
            [0.235, 0],
            [0.245, 0.02],
            [0.235, 0.05],
            [0.21, 0.07],
            [0.19, 0.26],
            [0.16, 0.33],
            [0.08, 0.37],
            [0.001, 0.38],
          ],
          24,
        ),
        0,
        0,
        0,
      ),
      '#8f9aa8',
      '#f2f7fb',
    ],
    [at(ring(0.238, 0.02), 0, 0.025, 0, 1, 1, 1, PI / 2), '#a8b4c0', '#ffffff'],
    ...[0.11, 0.17, 0.23, 0.29].flatMap((y, j) =>
      [...Array(12)].map((_, i) => {
        const a = ((i + j / 2) * PI) / 6,
          r = [0.204, 0.198, 0.193, 0.182][j];
        return [at(ball(5, 4), Math.cos(a) * r, y, Math.sin(a) * r, 0.016), '#4f5a68'];
      }),
    ),
  ],
  candle: [
    [
      at(
        lathe(
          [
            [0.001, 0.0],
            [0.28, 0.0],
            [0.34, 0.05],
            [0.31, 0.06],
            [0.26, 0.03],
            [0.001, 0.03],
          ],
          24,
        ),
        0,
        0,
        0,
      ),
      '#b57f2c',
      '#ffdf85',
    ],
    [at(ring(0.07, 0.018), 0.36, 0.05, 0), '#b57f2c', '#ffdf85'],
    [at(cyl(0.085, 0.095, 0.34), 0, 0.2, 0), '#e9dcc0', '#fffaf0'],
    ...[0, 1, 2, 3, 4].map((i) => [
      at(ball(7, 5), Math.cos(i * 1.3) * 0.088, 0.33 - (i % 3) * 0.06, Math.sin(i * 1.3) * 0.088, 0.026, 0.06, 0.026),
      '#fff6e0',
      '#ffffff',
    ]),
    [at(cyl(0.01, 0.01, 0.06, 5), 0, 0.39, 0), '#3a2a22'],
    [at(ball(9, 8), 0, 0.475, 0, 0.045, 0.085, 0.045), '#ff9a2e', '#fff3b0'],
  ],
};
const gem = (parts) => [[ring(0.122, 0.021), '#d9a02c', '#ffe38a'], ...parts]; // round the finger, with the stone on the back of the hand (+y)
const rings = {
  daisy: gem([
    ...[...Array(8)].map((_, i) => [
      at(ball(7, 5), Math.cos((i * PI) / 4) * 0.07, 0.15, Math.sin((i * PI) / 4) * 0.07, 0.042, 0.018, 0.042),
      '#ffffff',
    ]),
    [at(ball(8, 6), 0, 0.16, 0, 0.04), '#ffc42e'],
  ]),
  bell: gem([
    [
      at(
        lathe(
          [
            [0.001, 0.13],
            [0.05, 0.12],
            [0.07, 0.05],
            [0.1, 0.0],
            [0.085, 0.0],
            [0.001, 0.03],
          ],
          16,
        ),
        0,
        0.13,
        0,
      ),
      '#e0a32c',
      '#fff0a8',
    ],
    [at(ball(7, 5), 0, 0.13, 0, 0.03), '#6a4a20'],
  ]),
  lamp: gem([
    [at(cyl(0.05, 0.065, 0.04, 10), 0, 0.14, 0), '#5a4a6a'],
    [at(ball(10, 8), 0, 0.22, 0, 0.065, 0.08, 0.065), '#fff3b0'],
    [at(new THREE.ConeGeometry(0.08, 0.06, 10), 0, 0.32, 0), '#5a4a6a'],
  ]),
  wink: gem([
    [at(ball(14, 9), 0, 0.15, 0, 0.1, 0.05, 0.1), '#ffe59a', '#fffbe6'],
    [
      tube(
        [
          [-0.06, 0.2, -0.02],
          [0, 0.205, 0.035],
          [0.06, 0.2, -0.02],
        ],
        0.011,
        10,
        5,
      ),
      '#5a3a6a',
    ],
    ...[-0.045, 0, 0.045].map((x) => [
      at(box(0.012, 0.012, 0.035), x, 0.198, 0.045 - Math.abs(x) * 0.6, 1, 1, 1, 0, x * 8),
      '#5a3a6a',
    ]),
  ]),
  pearl: gem([
    [at(cyl(0.05, 0.07, 0.04, 12), 0, 0.135, 0), '#d9a02c', '#ffe38a'],
    [at(ball(14, 10), 0, 0.21, 0, 0.085), '#f4e6ee', '#ffffff'],
  ]),
  reminder: [
    [ring(0.118, 0.026), '#d8483a', '#ff8a72'],
    [at(ball(9, 7), 0, 0.14, 0, 0.042), '#d8483a', '#ff8a72'],
    ...[-1, 1].flatMap((k) => [
      [
        tube(
          [
            [0, 0.14, 0],
            [k * 0.09, 0.2, -0.03],
            [k * 0.17, 0.19, 0],
            [k * 0.12, 0.14, 0.03],
            [0, 0.14, 0],
          ],
          0.019,
          18,
          6,
        ),
        '#d8483a',
        '#ff8a72',
      ],
      [
        tube(
          [
            [0, 0.14, 0],
            [k * 0.05, 0.14, 0.08],
            [k * 0.07, 0.12, 0.17],
          ],
          0.017,
          8,
          6,
        ),
        '#d8483a',
        '#ff8a72',
      ],
    ]),
  ],
};
const wing = (k) =>
  [...Array(6)].map((_, i) => {
    const len = 0.34 + i * 0.075;
    return [
      at(ball(8, 5), 0, -len * 0.9, 0, 0.06, len, 0.016)
        .rotateZ(k * (0.5 + i * 0.25))
        .translate(k * 0.16, 0, i * 0.02),
      i % 2 ? '#8fd0dc' : '#fff3de',
      i % 2 ? '#d8f6f8' : '#ffffff',
    ];
  });
let geo = {};
const keep = (k, f) => (geo[k] ||= f()),
  mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide });

// One per hand. big: the hand that is the pointer, which is drawn over everything and goes barefoot and bareheaded.
export class Handwear {
  constructor(hand, big) {
    this.hand = hand;
    this.big = big;
    this.on = {};
    this.was = '';
    this.sole = 0;
    this.nail = null;
    this.mat = big ? Object.assign(mat.clone(), { transparent: true }) : mat;
  }
  set(worn = {}) {
    const key = Object.values(worn).join();
    if (key === this.was) return;
    this.was = key;
    for (const a of Object.values(this.on)) for (const o of a) o.removeFromParent();
    this.on = {};
    this.sole = 0;
    this.nail = NAILS[worn.nail] ? new THREE.Color(NAILS[worn.nail]) : null;
    const b = this.hand.b;
    const hang = (slot, bone, g, x, y, z) => {
      const o = new THREE.Mesh(g, this.mat);
      o.position.set(x, y, z);
      if (this.big) o.renderOrder = 60;
      else o.castShadow = true;
      b[bone].add(o);
      (this.on[slot] ||= []).push(o);
      return o;
    };
    for (const [slot, id] of Object.entries(worn)) {
      if (!HANDWEAR[id] || (this.big && (slot === 'shoe' || slot === 'hat'))) continue;
      if (slot === 'shoe') {
        this.sole = shoe[id][1];
        for (const f of ['f0c', 'f1c'])
          hang(
            slot,
            f,
            keep(id, () => fit(shoe[id][0])),
            0.005,
            0,
            0.19 + this.sole,
          );
      } else if (slot === 'hat') {
        hang(
          slot,
          'wrist',
          keep(id, () => fit(hat[id])),
          0,
          0.05,
          -0.63,
        );
        if (id === 'candle') {
          const s = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: glowTexture(),
              color: '#6a3c12',
              transparent: true,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
            }),
          );
          s.position.set(0, 0.05, -1.11);
          s.scale.setScalar(0.85);
          b.wrist.add(s);
          this.on.hat.push(s);
        }
      } else if (slot === 'ring') {
        hang(
          slot,
          'f2a',
          keep(id, () => merge(rings[id])),
          0,
          0,
          0.19,
        );
        if (id === 'lamp') {
          const s = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: glowTexture(),
              color: '#ffdf8a',
              transparent: true,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
            }),
          );
          s.position.set(0, 0.22, 0.19);
          s.scale.setScalar(0.9);
          if (this.big) s.renderOrder = 61;
          b.f2a.add(s);
          this.on.ring.push(s);
        }
      } else if (slot === 'cuff')
        for (const k of [-1, 1])
          hang(
            slot,
            'wrist',
            keep(id + k, () => merge(wing(k)).rotateX(-PI / 2)),
            k * 0.14,
            0.04,
            -0.3,
          ).userData.k = k;
    }
  }
  // up: 0 to 1, how spread the feathers are. t: for the flutter.
  update(t, up = 0) {
    if (this.on.cuff)
      for (const o of this.on.cuff) {
        o.scale.set(0.3 + up * 0.75, 1, 1 - up * 0.12);
        o.rotation.y = o.userData.k * up * (0.3 + Math.sin(t * 20) * 0.14);
      }
    if (this.nail) this.hand.coat.userData.u.uAccent.value.copy(this.nail);
  }
}
