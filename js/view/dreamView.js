// What a dream looks like. The rules are in sim/dream.js; this draws whatever they say. Kind creatures dream in soft morning
// colors, wicked ones in red and plum, and the same five dreams are made out of different things.
import * as THREE from 'three';
import { merge, lump, houseGeometry, treeGeometries } from './models.js';
import { at, ball, lathe, tube, flat } from './scenery.js';
import { CreatureView, glowTexture } from './creatureView.js';
import { HandView } from './handView.js';
import { WalkerView } from './walkerView.js';
import { paintPicture, pictured } from '../pictures.js';
import { clamp, damp, lerp, makeRng } from '../util.js';
import { floorIn } from '../sim/dream.js';

const C = (c) => new THREE.Color(c),
  cyl = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n),
  box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  ring = (r, t, n = 30) => new THREE.TorusGeometry(r, t, 8, n).rotateX(Math.PI / 2),
  TAU = Math.PI * 2,
  UP = new THREE.Vector3(0, 1, 0);
const round = (n, f) => [...Array(n)].map((_, i) => f((i / n) * TAU, i)).flat();

// ---- things to stand on. One unit across from the middle to the edge, flat on top, and the top is at 0.
const SHAPES = {
  lunch: [
    () => [
      [
        at(
          lathe(
            [
              [0.001, -0.62],
              [0.66, -0.62],
              [0.98, -0.1],
              [0.94, -0.03],
              [0.001, -0.02],
            ],
            30,
          ),
          0,
          0,
          0,
        ),
        '#b8743a',
        '#f0c27a',
      ],
      ...round(22, (a) => [
        [at(ball(7, 5), Math.cos(a) * 0.94, -0.08, Math.sin(a) * 0.94, 0.13, 0.09, 0.13), '#c98442', '#f7d79a'],
      ]),
      ...round(5, (a) => [
        [at(ball(8, 4), Math.cos(a) * 0.42, -0.012, Math.sin(a) * 0.42, 0.16, 0.012, 0.05, 0, -a), '#8a3a4a'],
      ]),
      [at(ball(10, 4), 0, -0.012, 0, 0.1, 0.014, 0.1), '#8a3a4a'],
    ],
    () =>
      [0, 1, 2].flatMap((i) => [
        [
          at(
            lathe(
              [
                [0.001, -0.2],
                [0.9, -0.2],
                [0.99, -0.1],
                [0.9, 0],
                [0.001, 0],
              ],
              28,
            ),
            (i % 2) * 0.05,
            -0.21 * i,
            i * 0.03,
          ),
          '#c98a3e',
          '#f6d28c',
        ],
        [at(cyl(0.86, 0.86, 0.03), 0, -0.21 * i - 0.205, 0), '#e8647a'],
      ]),
  ],
  sky: [
    () => [
      [at(flat(lump(cyl(1, 0.3, 1.1, 14), 0.1, 4)), 0, -0.57, 0), '#6b4a38', '#9a6f4e'],
      [at(cyl(1, 0.96, 0.14), 0, -0.07, 0), '#6fa84e', '#a8d870'],
      ...round(6, (a, i) => [
        [
          tube(
            [
              [Math.cos(a) * 0.5, -0.7, Math.sin(a) * 0.5],
              [Math.cos(a) * 0.55, -1.1, Math.sin(a) * 0.5],
              [Math.cos(a + 0.4) * 0.5, -1.4 - (i % 3) * 0.2, Math.sin(a + 0.4) * 0.5],
            ],
            [0.05, 0.015],
            8,
            5,
          ),
          '#7a5640',
        ],
      ]),
      ...round(7, (a, i) => [
        [
          at(ball(6, 4), Math.cos(a) * 0.82, 0.02, Math.sin(a) * 0.82, 0.05, 0.035, 0.05),
          i % 2 ? '#fff3c9' : '#ff9fb4',
        ],
      ]),
    ],
    () => [
      [
        at(
          lathe(
            [
              [0.001, -0.9],
              [0.52, -0.9],
              [0.56, -0.5],
              [1, -0.42],
              [0.82, -0.02],
              [0.001, 0],
            ],
            20,
          ),
          0,
          0,
          0,
        ),
        '#b07a3a',
        '#f0cd7a',
      ],
      ...round(16, (a) => [
        [
          at(box(0.035, 0.03, 0.6), Math.cos(a) * 0.86, -0.24, Math.sin(a) * 0.86, 1, 1, 0.7, 0, -a + Math.PI / 2, 0),
          '#c48d48',
        ],
      ]),
      ...round(3, (a) => [
        [
          at(box(0.24, 0.26, 0.04), Math.cos(a) * 0.55, -0.68, Math.sin(a) * 0.55, 1, 1, 1, 0, -a + Math.PI / 2),
          '#ffe9a0',
        ],
      ]),
    ],
  ],
  hands: [
    () => [
      [
        at(
          lathe(
            [
              [0.001, -3],
              [0.9, -3],
              [0.94, -1.3],
              [1, -0.6],
              [0.93, -0.16],
              [0.72, -0.02],
              [0.001, 0],
            ],
            26,
          ),
          0,
          0,
          0,
        ),
        '#b97f62',
        '#f4c6a4',
      ],
      [at(ball(16, 10), 0, -0.72, 0.62, 0.56, 0.62, 0.42), '#ffe0cf', '#fff6ee'],
      ...[0.3, 0.5, 0.7].map((r) => [at(ring(r, 0.012), 0, -0.002, 0), '#dca586']),
      ...[-1.5, -1.72].map((y) => [at(ring(0.945, 0.03), 0, y, 0), '#a86f54']),
    ],
    () => [
      [
        at(
          lathe(
            [
              [0.001, -1.5],
              [0.99, -1.5],
              [1, -1.36],
              [0.93, -1.3],
              [0.9, -0.06],
              [0.8, 0],
              [0.001, 0],
            ],
            28,
          ),
          0,
          0,
          0,
        ),
        '#8f98a8',
        '#e6ebf2',
      ],
      ...round(14, (a, i) =>
        [0, 1, 2].map((k) => [
          at(ball(6, 4), Math.cos(a + k * 0.22) * 0.92, -0.25 - k * 0.3, Math.sin(a + k * 0.22) * 0.92, 0.05),
          i % 2 ? '#7f8899' : '#8b94a5',
        ]),
      ),
      [at(ring(0.99, 0.05), 0, -1.43, 0), '#d9a441', '#ffe08a'],
    ],
  ],
  bath: [
    () => [
      [at(lump(cyl(0.98, 0.96, 0.7, 20), 0.06, 8), 0, -0.36, 0), '#d99a2c', '#ffd965'],
      ...[...Array(30)].map((_, i) => {
        const a = i * 2.4,
          side = i > 13;
        return [
          at(
            ball(6, 4),
            side ? Math.cos(a) * 0.97 : Math.cos(a) * 0.8 * Math.sqrt(i / 14),
            side ? -0.14 - (i % 4) * 0.14 : 0,
            side ? Math.sin(a) * 0.97 : Math.sin(a) * 0.8 * Math.sqrt(i / 14),
            0.07,
            side ? 0.06 : 0.012,
            0.07,
          ),
          '#b87a1c',
        ];
      }),
    ],
    () => [
      [
        at(
          lathe(
            [
              [0.001, -0.5],
              [0.8, -0.5],
              [1, -0.34],
              [1, -0.14],
              [0.86, -0.01],
              [0.001, 0],
            ],
            30,
          ),
          0,
          0,
          0,
        ),
        '#e07f9c',
        '#ffd0dc',
      ],
      [at(ring(0.62, 0.035), 0, -0.006, 0), '#f3a3ba'],
      [at(ball(10, 4), 0, -0.006, 0, 0.3, 0.02, 0.18), '#f3a3ba'],
      ...round(6, (a, i) => [
        [at(ball(10, 7), Math.cos(a) * 0.9, -0.5, Math.sin(a) * 0.9, 0.16 + (i % 3) * 0.05), '#e4f6ff', '#ffffff'],
      ]),
    ],
  ],
  indoors: [
    () => [
      [
        at(
          lathe(
            [
              [0.001, -0.52],
              [0.75, -0.5],
              [1, -0.27],
              [0.8, -0.03],
              [0.1, 0],
              [0.001, -0.03],
            ],
            30,
          ),
          0,
          0,
          0,
        ),
        '#7a3f6a',
        '#d986b0',
      ],
      [at(ring(0.995, 0.035), 0, -0.27, 0), '#ffd27a'],
      [at(ball(9, 6), 0, -0.02, 0, 0.09, 0.04, 0.09), '#ffd27a'],
      ...round(4, (a) => [[at(ball(8, 6), Math.cos(a) * 1.04, -0.27, Math.sin(a) * 1.04, 0.09), '#ffd27a']]),
    ],
    () =>
      ['#3f7f86', '#c9563f', '#d9a441'].flatMap((c, i) => [
        [at(cyl(0.98 - i * 0.02, 0.98 - i * 0.02, 0.06), 0, -0.03 - i * 0.3, 0), c],
        [at(cyl(0.9, 0.9, 0.2), i * 0.02, -0.155 - i * 0.3, 0), '#f3e3c4', '#fff6e0'],
        [at(cyl(0.98 - i * 0.02, 0.98 - i * 0.02, 0.05), 0, -0.275 - i * 0.3, 0), c],
      ]),
  ],
};
const SPRING = () => [
  [at(ball(26, 14), 0, -0.42, 0, 0.98, 0.42, 0.98), '#c92f6e', '#ff8fb5'],
  ...[0.3, 0.56, 0.8].map((r, i) => [
    at(ring(r, 0.045), 0, -0.42 + 0.43 * Math.sqrt(1 - (r / 0.98) ** 2), 0),
    i % 2 ? '#ffd1e0' : '#fff2f6',
  ]),
  [
    at(
      tube(
        [...Array(37)].map((_, i) => [Math.cos(i * 0.6) * 0.5, -0.5 - i * 0.02, Math.sin(i * 0.6) * 0.5]),
        0.07,
        80,
        7,
      ),
      0,
      0,
      0,
    ),
    '#f3e6ff',
    '#ffffff',
  ],
  [at(cyl(0.72, 0.8, 0.12), 0, -1.28, 0), '#8a2a55'],
];
const CRUMB = () =>
  round(7, (a, i) => [
    [
      at(
        new THREE.CylinderGeometry(0.98, 0.84, 0.3 + (i % 3) * 0.08, 5, 1, false, a + 0.05, TAU / 7 - 0.1),
        0,
        -0.15 - (i % 3) * 0.04,
        0,
      ),
      '#a58f86',
      '#efe2d2',
    ],
  ]);
const SWEEP = () => [
  [
    at(
      lathe(
        [
          [0.001, -0.5],
          [0.5, -0.5],
          [0.98, -0.16],
          [1, -0.03],
          [0.96, 0],
          [0.001, 0],
        ],
        44,
      ),
      0,
      0,
      0,
    ),
    '#3c5f8c',
    '#dbe7f7',
  ],
  [at(ring(0.9, 0.012, 50), 0, 0, 0), '#4f86c6'],
  [at(ring(0.86, 0.006, 50), 0, 0, 0), '#4f86c6'],
  ...round(18, (a, i) => [
    [
      at(ball(6, 4), Math.cos(a) * 0.79, 0, Math.sin(a) * 0.79, i % 2 ? 0.03 : 0.045, 0.006, i % 2 ? 0.03 : 0.045),
      '#4f86c6',
    ],
  ]),
];
// An open hand, palm up, with the fingers made separately so they can close round you.
const PALM = () => [
  [
    at(
      lathe(
        [
          [0.001, -2.6],
          [0.5, -2.6],
          [0.52, -1.5],
          [0.8, -0.75],
          [1, -0.34],
          [0.97, -0.1],
          [0.86, -0.01],
          [0.001, 0],
        ],
        30,
      ),
      0,
      0,
      0,
    ),
    '#a9745a',
    '#f6cdae',
  ],
  [at(ball(14, 6), 0.34, -0.03, -0.3, 0.42, 0.05, 0.34), '#f9d8be'],
  [at(ball(14, 6), -0.4, -0.03, 0.1, 0.3, 0.045, 0.5), '#f9d8be'],
  ...[
    [
      [-0.6, -0.012, 0.35],
      [0, 0, 0.12],
      [0.62, -0.012, 0.3],
    ],
    [
      [-0.5, -0.008, -0.5],
      [-0.1, 0, -0.1],
      [0.05, -0.004, 0.6],
    ],
  ].map((q) => [tube(q, 0.016, 18, 5), '#dba88a']),
  [at(ring(0.53, 0.07), 0, -1.7, 0), '#e0b040', '#ffe9a0'],
];
const FINGER = () => [
  [
    tube(
      [
        [0, -0.2, -0.12],
        [0, -0.13, 0.3],
        [0, -0.1, 0.66],
        [0, -0.02, 0.94],
      ],
      [0.2, 0.14],
      16,
      10,
    ),
    '#c98f70',
    '#f6cdae',
  ],
  [at(ball(10, 8), 0, -0.015, 0.95, 0.145, 0.14, 0.16), '#f6cdae'],
  [at(ball(9, 6), 0, -0.1, 1.02, 0.09, 0.06, 0.09), '#fff0e6'],
];
const FINGERS = [
  [-0.62, 0.92],
  [-0.21, 1.04],
  [0.21, 1],
  [0.62, 0.84],
  [1.75, 0.72],
]; // which way each one points, and how long it is
const END = () => [
  [
    at(
      lathe(
        [
          [0.001, -0.5],
          [0.86, -0.5],
          [1, -0.28],
          [0.95, -0.06],
          [0.8, 0],
          [0.001, 0],
        ],
        44,
      ),
      0,
      0,
      0,
    ),
    '#5a4a8a',
    '#cdbcf2',
  ],
  ...round(28, (a, i) => [
    [
      at(ball(8, 6), Math.cos(a) * 0.97, -0.15, Math.sin(a) * 0.97, 0.11, 0.1, 0.11),
      i % 2 ? '#fff0c8' : '#ffd98a',
      '#fff9e8',
    ],
  ]),
  ...round(5, (a) => [[at(ball(8, 4), Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5, 0.06, 0.004, 0.06), '#fff0c8']]),
];
const WORRY = () => [
  [
    tube(
      [...Array(70)].map((_, i) => {
        const a = i * 0.9,
          b = i * 0.37;
        return [Math.cos(a) * Math.sin(b) * 0.42, 0.5 + Math.cos(b) * 0.36, Math.sin(a) * Math.sin(b) * 0.42];
      }),
      0.055,
      260,
      5,
    ),
    '#241a33',
    '#4a3a66',
  ],
  [at(ball(12, 8), 0, 0.5, 0, 0.33), '#1a1226'],
  ...[-1, 1].flatMap((k) => [
    [at(ball(10, 8), k * 0.15, 0.58, 0.36, 0.13, 0.16, 0.08), '#ffffff'],
    [at(ball(7, 5), k * 0.13, 0.55, 0.43, 0.05), '#1a1226'],
    [at(box(0.2, 0.04, 0.04), k * 0.16, 0.77, 0.38, 1, 1, 1, 0, 0, k * 0.5), '#1a1226'],
  ]),
];

// ---- what hangs about in the distance
const spoon = () =>
    merge([
      [at(ball(18, 10), 0, 3, 0, 0.9, 1.25, 0.25), '#9aa6b4', '#eef3f8'],
      [
        tube(
          [
            [0, 1.9, 0],
            [0, 0, 0.2],
            [0, -2.6, 0],
          ],
          [0.16, 0.26],
          12,
          8,
        ),
        '#9aa6b4',
        '#eef3f8',
      ],
    ]),
  root = () =>
    merge([
      [
        at(
          lathe(
            [
              [0.001, -2.6],
              [0.5, -1],
              [0.9, 0.6],
              [0.5, 1.1],
              [0.001, 1.1],
            ],
            18,
          ),
          0,
          0,
          0,
        ),
        '#e8722c',
        '#ffa552',
      ],
      ...[-0.4, 0, 0.4].map((a) => [at(ball(8, 6), a * 1.4, 2, 0, 0.18, 1, 0.18, 0, 0, -a), '#4f8f3a', '#9fd86a']),
    ]);
const pear = () =>
    merge([
      [
        at(
          lathe(
            [
              [0.001, -1.2],
              [0.8, -1],
              [1.05, -0.2],
              [0.6, 0.8],
              [0.34, 1.4],
              [0.001, 1.55],
            ],
            20,
          ),
          0,
          0,
          0,
        ),
        '#7fa83a',
        '#e4e07a',
      ],
      [at(cyl(0.05, 0.07, 0.6, 6), 0.06, 1.75, 0), '#6a4a2c'],
    ]),
  tap = () =>
    merge([
      [
        tube(
          [
            [0, -1, 0],
            [0, 1.6, 0],
            [0.5, 2.4, 0],
            [1.6, 2.4, 0],
            [1.9, 1.7, 0],
          ],
          [0.34, 0.3],
          24,
          10,
        ),
        '#c98f3a',
        '#ffe09a',
      ],
      [at(box(1.7, 0.2, 0.26), 0, 2.9, 0), '#c98f3a', '#ffe09a'],
      [at(box(0.26, 0.2, 1.7), 0, 2.9, 0), '#c98f3a', '#ffe09a'],
      [at(cyl(0.12, 0.12, 0.7, 8), 0, 2.5, 0), '#c98f3a'],
    ]);
const door = () =>
    merge([
      [at(box(2, 3.4, 0.2), 0, 0, 0), '#6a4630', '#a8703f'],
      [at(box(2.5, 0.3, 0.4), 0, 1.85, 0), '#3f7f86'],
      ...[-1, 1].map((k) => [at(box(0.28, 3.7, 0.4), k * 1.13, 0, 0), '#3f7f86']),
      [at(ball(9, 7), 0.7, 0, 0.18, 0.13), '#ffd27a'],
      ...[0.75, -0.75].map((y) => [at(box(1.3, 1.1, 0.06), 0, y, 0.1), '#8a5a36']),
    ]),
  pane = () =>
    merge([
      [at(box(2.2, 2.8, 0.1), 0, 0, 0), '#ffe9a0', '#fff8dc'],
      ...[-1, 0, 1].map((k) => [at(box(0.16, 3, 0.22), k * 1.1, 0, 0), '#5a4a6a']),
      ...[-1, 0, 1].map((k) => [at(box(2.36, 0.16, 0.22), 0, k * 1.42, 0), '#5a4a6a']),
    ]),
  clock = () =>
    merge([
      [at(cyl(1.4, 1.4, 0.3, 36), 0, 0, 0, 1, 1, 1, Math.PI / 2), '#c98f3a', '#ffe09a'],
      [at(cyl(1.2, 1.2, 0.32, 36), 0, 0, 0.02, 1, 1, 1, Math.PI / 2), '#fff6e0'],
      [at(box(0.1, 0.95, 0.05), 0, 0.4, 0.22), '#2c2438'],
      [at(box(0.1, 0.7, 0.05), 0.28, -0.16, 0.22, 1, 1, 1, 0, 0, 2.1), '#2c2438'],
    ]);
// A whole hand in one piece, held still. The dream is full of them.
function still(mode, align) {
  const H = new HandView();
  for (let i = 0; i < 40; i++) H.update(0.1, { align, mode });
  H.group.updateMatrixWorld(true);
  const g = H.mesh.geometry,
    p = g.attributes.position,
    v = new THREE.Vector3(),
    out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    H.mesh.getVertexPosition(i, v);
    out.set([v.x, v.y, v.z], i * 3);
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.BufferAttribute(out, 3));
  if (g.index) o.setIndex(g.index);
  o.computeVertexNormals();
  return merge([[o.rotateX(-1.3).scale(1.8, 1.8, 1.8), '#b97f62', '#f6cdae']]);
}
const AFAR = {
  lunch: () => [spoon(), root(), pear()],
  sky: () => [houseGeometry(), treeGeometries()[0], houseGeometry()],
  hands: () => [still('open', 0), still('point', 0), still('grip', 0)],
  bath: () => [tap(), null, null],
  indoors: () => [door(), pane(), clock()],
};

// top, middle, bottom of the sky, for a kind creature, a middling one and a wicked one
const SKY = {
  lunch: [
    ['#ffc9a8', '#ffe9c4', '#fff6e0'],
    ['#8f7fc0', '#f2b6a0', '#ffe2b0'],
    ['#2a1030', '#7a2438', '#c9603a'],
  ],
  sky: [
    ['#7fc4f2', '#cdeafc', '#fff4dc'],
    ['#4f7fc0', '#a9c8ee', '#f3dcc8'],
    ['#141a3a', '#4a3a6a', '#a85a5a'],
  ],
  hands: [
    ['#f2a8b8', '#ffdcc8', '#fff0dc'],
    ['#6a5a9a', '#c99ab8', '#f2cdb0'],
    ['#1c0f24', '#5a2040', '#a04838'],
  ],
  bath: [
    ['#8fe0e0', '#d4f6f0', '#ffffff'],
    ['#4a9ab8', '#a4dce4', '#eaf6ee'],
    ['#0c2438', '#2a5a6a', '#6a8a7a'],
  ],
  indoors: [
    ['#c0a8f0', '#f0d4f4', '#fff0d8'],
    ['#54488a', '#a084b8', '#eec49a'],
    ['#160f2a', '#442a5a', '#8a4a50'],
  ],
};
const skyMat = () =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uA: { value: C('#fff') },
      uB: { value: C('#fff') },
      uC: { value: C('#fff') },
      uT: { value: 0 },
      uDark: { value: 0 },
    },
    vertexShader:
      'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uA, uB, uC; uniform float uT, uDark; varying vec3 vP;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
void main(){ vec3 p = normalize(vP); float a = atan(p.z, p.x), y = p.y, w = sin(a * 3. + y * 7. + uT * .05) * .5 + sin(a * 5. - y * 11. - uT * .07) * .3 + sin(y * 24. + sin(a * 2. + uT * .04) * 3.) * .2;
  float k = clamp(y * .9 + .42 + w * .07, 0., 1.); vec3 c = mix(uC, uB, smoothstep(.0, .5, k)); c = mix(c, uA, smoothstep(.42, 1., k));
  float band = smoothstep(.02, .0, abs(fract(k * 7. + w * .12) - .5) - .46); c = mix(c, c * 1.07 + .012, band * .6);
  vec2 g = vec2(a * 22., y * 30.), i = floor(g), f = fract(g) - .5; float s = h(i), st = step(.93, s) * smoothstep(.16, .0, length(f - (vec2(h(i + 3.), h(i + 7.)) - .5) * .6)) * (.6 + .4 * sin(uT * (1. + s * 3.) + s * 40.)); c += st * smoothstep(-.1, .4, y) * mix(.25, .9, uDark);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`,
  });

// A closed eye, lashes down. Forty of them, one wink at a time.
function winkTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0, '#fffbe6');
  g.addColorStop(0.62, '#ffe59a');
  g.addColorStop(0.72, 'rgba(255,214,110,.55)');
  g.addColorStop(1, 'rgba(255,200,87,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  x.strokeStyle = '#5a3a6a';
  x.lineWidth = 7;
  x.lineCap = 'round';
  x.beginPath();
  x.arc(64, 48, 26, 0.35, Math.PI - 0.35);
  x.stroke();
  for (const a of [0.55, 1.05, 1.57, 2.09, 2.59]) {
    x.beginPath();
    x.moveTo(64 + Math.cos(a) * 27, 48 + Math.sin(a) * 27);
    x.lineTo(64 + Math.cos(a) * 38, 48 + Math.sin(a) * 38);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// Something it has on its mind, in a cloud.
function thoughtTexture(id, bad) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 224;
  const x = c.getContext('2d');
  x.fillStyle = bad ? '#3a2a4a' : '#fffaf0';
  for (const [a, b, r] of [
    [70, 110, 52],
    [128, 84, 62],
    [186, 108, 54],
    [128, 126, 62],
    [60, 190, 15],
    [36, 212, 8],
  ]) {
    x.beginPath();
    x.arc(a, b, r, 0, 7);
    x.fill();
  }
  const [p, q] = pictured(id),
    ink = bad ? '#ffb49a' : '#3a2a4a';
  x.save();
  x.translate(q ? 62 : 84, 56);
  paintPicture(x, p, q ? 84 : 92, ink);
  x.restore();
  if (q) {
    x.save();
    x.translate(152, 84);
    paintPicture(x, q, 54, ink);
    x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let shared = null;
// Light standing in a column: thickest in the middle, nothing at the edges or the top. It tints what's behind it, because adding
// light to a pale sky only makes it white.
const beam = (color, k) =>
  new THREE.ShaderMaterial({
    uniforms: { uC: { value: C(color) }, uK: { value: k } },
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    vertexShader:
      'varying vec3 vN, vP; varying float vY; void main() { vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vP = -p.xyz; vY = uv.y; gl_Position = projectionMatrix * p; }',
    fragmentShader:
      'uniform vec3 uC; uniform float uK; varying vec3 vN, vP; varying float vY; void main() { vec3 n = normalize(vN), v = normalize(vP); float f = abs(dot(normalize(n.xz), normalize(v.xz))); gl_FragColor = vec4(uC, uK * f * f * (1.0 - smoothstep(0.35, 1.0, vY)) * smoothstep(0.0, 0.05, vY));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  });
// Soap: nearly nothing in the middle, and a rim that runs through the colors.
const sudsMat = () =>
  new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader:
      'varying vec3 vN, vP; void main() { vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vP = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader:
      'uniform float uT; varying vec3 vN, vP; void main() { vec3 n = normalize(vN), v = normalize(vP); float f = 1.0 - abs(dot(n, v)), g = pow(f, 2.2); vec3 c = 0.55 + 0.45 * cos(6.283 * (f * 1.3 + n.y * 0.35 + uT * 0.06) + vec3(0.0, 2.1, 4.2)); float s = smoothstep(0.965, 0.99, dot(n, normalize(vec3(-0.45, 0.6, 0.65)))); c = mix(mix(vec3(0.75, 0.92, 1.0), c, 0.75), vec3(1.0), s); gl_FragColor = vec4(c, clamp(0.1 + g * 0.95 + s, 0.0, 0.96));\n#include <colorspace_fragment>\n}',
  });
export class DreamView {
  constructor() {
    const S = (this.scene = new THREE.Scene());
    this.camera = new THREE.PerspectiveCamera(56, 1, 0.1, 400);
    this.t = 0;
    this.hemi = new THREE.HemisphereLight('#fff4e6', '#7a6a9a', 1.5);
    this.sun = new THREE.DirectionalLight('#fff0d8', 2.3);
    this.sun.castShadow = true;
    Object.assign(this.sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 60 });
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    S.add(this.hemi, this.sun, this.sun.target);
    S.fog = new THREE.Fog('#fff', 45, 150);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 24), skyMat());
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -5;
    S.add(this.sky);
    shared ||= {
      mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
      crumb: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
      wink: winkTexture(),
      geo: {},
    };
    this.walker = new WalkerView(S);
    this.room = new THREE.Group();
    S.add(this.room);
    const soft = document.createElement('canvas');
    soft.width = soft.height = 64;
    {
      const x = soft.getContext('2d'),
        g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
      g.addColorStop(0, 'rgba(20,10,40,.62)');
      g.addColorStop(0.6, 'rgba(20,10,40,.34)');
      g.addColorStop(1, 'rgba(20,10,40,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
    }
    this.under = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(soft),
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    );
    this.under.renderOrder = 3;
    S.add(this.under); // where you'd come down
    this.trail = [...Array(7)].map(() => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture(),
          color: '#fff2c0',
          transparent: true,
          depthWrite: false,
          opacity: 0,
        }),
      );
      s.scale.setScalar(0.5);
      S.add(s);
      return s;
    });
    this.sparks = [...Array(70)].map(() => ({ life: 0 }));
    this.dust = new THREE.InstancedMesh(ball(6, 4), new THREE.MeshBasicMaterial({ color: '#fff' }), 70);
    this.dust.setColorAt(0, C('#fff'));
    this.dust.frustumCulled = false;
    this.dust.count = 0;
    S.add(this.dust);
    this.M = new THREE.Matrix4();
    this.Q = new THREE.Quaternion();
    this.v = new THREE.Vector3();
    this.v2 = new THREE.Vector3();
  }
  geo(k, f) {
    return (shared.geo[k] ||= merge(f()));
  }
  resize(W, H) {
    if (this.W === W && this.H === H) return;
    this.W = W;
    this.H = H;
    this.camera.aspect = W / H;
    this.camera.updateProjectionMatrix();
  }

  // D: a dream from sim/dream.js. thoughts: a few deeds it has on its mind, [id, bad].
  show(D, c, thoughts = []) {
    this.clear();
    this.D = D;
    const R = this.room,
      r = makeRng(D.seed + 5),
      a = D.align,
      cast = (g, m = shared.mat) => {
        const o = new THREE.Mesh(g, m);
        o.castShadow = o.receiveShadow = true;
        R.add(o);
        return o;
      },
      pick = (i) => {
        const [good, mid, bad] = SKY[D.id];
        return C(mid[i]).lerp(C(a < 0 ? bad[i] : good[i]), Math.min(1, Math.abs(a) * 1.15));
      };
    const U = this.sky.material.uniforms;
    U.uA.value.copy(pick(0));
    U.uB.value.copy(pick(1));
    U.uC.value.copy(pick(2));
    U.uDark.value = clamp(0.25 - a);
    this.scene.fog.color.copy(pick(1));
    this.hemi.color.copy(pick(0)).lerp(C('#ffffff'), 0.65);
    this.hemi.groundColor.copy(pick(2)).lerp(C('#6a5a8a'), 0.5);
    this.hemi.intensity = lerp(1.1, 1.65, clamp(0.5 + a * 0.5));
    this.sun.color.copy(C('#fff0d8')).lerp(C('#ff9a7a'), clamp(-a) * 0.6);
    this.bits = D.pieces.map((p) => {
      const G =
          p.kind === 'spring'
            ? this.geo('spring', SPRING)
            : p.kind === 'crumb'
              ? this.geo('crumb', CRUMB)
              : p.kind === 'sweep'
                ? this.geo('sweep', SWEEP)
                : p.kind === 'palm'
                  ? this.geo('palm', PALM)
                  : p.kind === 'end'
                    ? this.geo('end', END)
                    : this.geo(D.id + p.look, SHAPES[D.id][p.look]),
        o = cast(G),
        deep = p.kind === 'palm' ? p.r : Math.min(p.r, 1 + p.r * 0.35);
      o.scale.set(p.r, deep, p.r);
      o.rotation.y = p.kind === 'palm' ? p.way || 0 : p.ry;
      o.userData = { deep };
      if (p.kind === 'palm')
        o.userData.fingers = FINGERS.map(([a, k]) => {
          const f = cast(this.geo('finger', FINGER));
          f.userData = { a: a + (p.way || 0), k: k * p.r };
          f.scale.setScalar(k * p.r);
          return f;
        });
      if (p.kind === 'sweep') {
        const arm = cast(
          this.geo('arm', () => [
            [
              tube(
                [
                  [0, 0.5, 0],
                  [0, 0.5, 1.4],
                  [0, 0.46, 3.6],
                ],
                [0.15, 0.2],
                14,
                9,
              ),
              '#c9563f',
              '#ff9a7a',
            ],
            [at(ball(12, 9), 0, 0.46, 3.55, 0.3), '#ffd27a', '#fff0c8'],
            [at(cyl(0.3, 0.42, 0.75, 14), 0, 0.3, 0), '#3c5f8c', '#7fa8d8'],
          ]),
        );
        o.userData.arm = arm;
      }
      if (p.kind === 'slide') {
        o.userData.fins = [-1, 1].map((k) => {
          const f = cast(this.geo('fin', () => [[at(ball(10, 6), 0, 0, 0.55, 0.28, 0.05, 0.6), '#5fa8c8', '#d8f4ff']]));
          f.userData.k = k;
          return f;
        });
      }
      return o;
    });
    for (const w of D.winks) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: shared.wink, transparent: true, depthWrite: false, fog: false }),
      );
      s.scale.setScalar(1.15);
      R.add(s);
      w.view = undefined;
      (this.winks ||= []).push(s);
    }
    this.worries = D.worries.map(() => cast(this.geo('worry', WORRY)));
    const air = new THREE.CylinderGeometry(1, 1, 1, 32, 6, true);
    this.air = air;
    this.drafts = D.drafts.map((d) => {
      const m = new THREE.Mesh(air, beam('#fffbe8', 0.5));
      m.scale.set(d.r, d.y1 - d.y0, d.r);
      m.position.set(d.x, (d.y0 + d.y1) / 2, d.z);
      R.add(m);
      const fl = new THREE.InstancedMesh(
        ball(6, 4),
        new THREE.MeshBasicMaterial({ color: a < -0.35 ? '#ffb08a' : '#ffffff', fog: false }),
        26,
      );
      fl.frustumCulled = false;
      R.add(fl);
      return { d, fl };
    });
    this.rides = D.bubbles.map(() => {
      const m = new THREE.Mesh((this.round ||= ball(20, 14)), (this.suds ||= sudsMat()));
      m.renderOrder = 2;
      R.add(m);
      return m;
    });
    // Far-off things, slowly turning.
    const E = D.pieces[D.end],
      far = AFAR[D.id]();
    this.far = [];
    for (let i = 0; i < 22; i++) {
      const q = far[i % 3],
        u = i / 21,
        w = r() * TAU,
        d = 24 + r() * 46,
        k = 1.6 + r() * 3,
        m = q ? new THREE.Mesh(q, shared.mat) : this.bubble(r);
      m.scale.setScalar(k);
      m.position.set(E.x * u + Math.cos(w) * d, E.y * u - 14 + r() * 42, E.z * u + Math.sin(w) * d);
      for (let n = 0; n < 12; n++) {
        const p = D.pieces.find((o) => Math.hypot(o.x - m.position.x, o.z - m.position.z) < o.r + k * 2.4 + 9);
        if (!p) break;
        m.position.x += Math.cos(w) * 7;
        m.position.z += Math.sin(w) * 7;
      }
      m.rotation.set((r() - 0.5) * 1.2, r() * TAU, (r() - 0.5) * 1.2);
      m.userData = { s: (r() - 0.5) * 0.16, y: m.position.y, p: r() * 9 };
      R.add(m);
      this.far.push(m);
    }
    this.farGeo = [...new Set(far.filter(Boolean))];
    if (D.id === 'bath') {
      const sea = new THREE.Mesh(
        new THREE.CircleGeometry(260, 48).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({
          color: pick(0).multiplyScalar(0.9),
          roughness: 0.2,
          transparent: true,
          opacity: 0.85,
        }),
      );
      sea.renderOrder = -4;
      /* or it's drawn over the winks */ sea.position.set(E.x / 2, D.low + 1, E.z / 2);
      R.add(sea);
    }
    this.mindful = thoughts.slice(0, 3);
    this.minds = this.mindful.map(([id, bad], i) => {
      const p = D.pieces.filter((q) => q.main)[[2, 6, 11][i]],
        k = i % 2 ? 1 : -1,
        s = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: thoughtTexture(id, bad), transparent: true, depthWrite: false, fog: false }),
        );
      s.scale.set(5.4, 4.7, 1);
      s.position.set(p.x + Math.cos(p.way || 0) * 9 * k, p.y + 5, p.z - Math.sin(p.way || 0) * 9 * k);
      s.userData.y = s.position.y;
      R.add(s);
      return s;
    });
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.6, 46, 32, 8, true), beam('#ffe9a0', 0.5));
    glow.position.set(D.pet.x, E.y + 23, D.pet.z);
    R.add(glow);
    this.glow = glow;
    // As little as the day it hatched, but with the looks it has now.
    if (this.pet?.species !== c.species) {
      this.pet?.dispose();
      this.pet = new CreatureView(c.species);
      this.scene.add(this.pet.group);
    }
    this.pet.a = c.align;
    this.c = { ...c, size: 0.62, big: 1, move: 0, hold: null, plan: null, glad: 0, sad: 0, anger: 0, wear: {}, y: 0 };
    this.pet.group.position.set(D.pet.x, D.pet.y, D.pet.z);
    this.woke = 0;
    this.k = 0;
  }
  bubble(r) {
    const m = new THREE.Mesh(
      (this.round ||= ball(20, 14)),
      (this.film ||= new THREE.MeshStandardMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.24,
        roughness: 0.05,
        metalness: 0.1,
        depthWrite: false,
        emissive: '#bfe8ff',
        emissiveIntensity: 0.25,
      })),
    );
    void r;
    return m;
  }
  burst(x, y, z, n = 14, hue = ['#ffe59a', '#fffbe6', '#ffc857'], v = 4) {
    for (const s of this.sparks) {
      if (s.life > 0) continue;
      if (n-- <= 0) return;
      Object.assign(s, {
        life: 0.5 + Math.random() * 0.7,
        x,
        y,
        z,
        vx: (Math.random() - 0.5) * v * 2,
        vy: Math.random() * v * 1.4,
        vz: (Math.random() - 0.5) * v * 2,
        c: hue[Math.floor(Math.random() * hue.length)],
      });
    }
  }

  // had: which winks you'd found before tonight, as bits.
  update(dt, { align, worn, had = 0, plain, calm }) {
    const D = this.D,
      m = D.me,
      t = (this.t += dt),
      M = this.M,
      v = this.v;
    this.k = Math.min(1, this.k + dt * 1.4);
    this.sky.material.uniforms.uT.value = calm ? 0 : t;
    this.sky.position.copy(this.camera.position);
    this.sun.shadow.intensity = plain ? 0 : 1;
    this.sun.target.position.set(m.x, m.y, m.z);
    this.sun.position.set(m.x + 5, m.y + 26, m.z + 7);
    D.pieces.forEach((p, i) => {
      const o = this.bits[i],
        U = o.userData,
        shake = p.kind === 'crumb' && p.give ? Math.sin(t * 46) * 0.045 * Math.min(1, p.give) : 0;
      let y = p.y + p.dy - (p.sag || 0),
        k = 1,
        squash = 1;
      if (p.gone > 0) {
        const u = 2.6 - p.gone;
        y -= u * u * 7;
        k = p.gone < 0.35 ? 1 - p.gone / 0.35 : Math.max(0.001, 1 - u * 0.75);
        if (p.gone < 0.35) y = p.y;
      }
      if (p.kind === 'spring' && p.hit !== undefined) {
        const u = D.t - p.hit;
        squash = u < 1 ? 1 - Math.cos(u * 22) * 0.35 * Math.exp(-u * 4.5) : 1;
      }
      const bob = p.kind === 'rest' && !p.main ? 0 : 0;
      o.visible = k > 0.01;
      o.position.set(p.x + p.dx + shake, y + bob, p.z + p.dz);
      o.scale.set(p.r * k, U.deep * k * squash, p.r * k);
      if (U.arm) {
        U.arm.position.set(p.x, y, p.z);
        U.arm.rotation.y = D.t * p.w + p.ph;
      }
      if (U.fins)
        for (const f of U.fins) {
          const w = (p.way || 0) + (f.userData.k * Math.PI) / 2;
          f.position.set(o.position.x + Math.sin(w) * p.r * 0.9, y - 0.3, o.position.z + Math.cos(w) * p.r * 0.9);
          f.rotation.set(Math.sin(t * 7) * 0.5, w, 0, 'YXZ');
        }
    });
    D.pieces.forEach((p, i) => {
      const F = this.bits[i].userData.fingers;
      if (!F) return;
      const c = p.hold || 0,
        y = p.y + p.dy;
      for (const f of F) {
        const a = f.userData.a;
        f.position.set(p.x + Math.sin(a) * p.r * 0.9, y - 0.04, p.z + Math.cos(a) * p.r * 0.9);
        f.rotation.set(-0.12 - c * 1.05 - Math.sin(t * 1.3 + a * 3) * 0.05, a, 0, 'YXZ');
      }
    });
    D.bubbles.forEach((q, i) => {
      const o = this.rides[i],
        w = calm ? 0 : Math.sin(t * 3 + i) * 0.035;
      if (q.st === 'gone') {
        o.visible = q.t > 1.1;
        o.scale.setScalar(Math.max(0.01, (q.t - 1.1) * 2) * 1.45);
        return;
      }
      o.visible = true;
      o.position.set(q.x, q.y, q.z);
      o.scale.set(1.45 * (1 + w), 1.45 * (1 - w), 1.45 * (1 + w));
    });
    if (this.suds) this.suds.uniforms.uT.value = calm ? 0 : t;
    D.winks.forEach((w, i) => {
      const s = this.winks[i],
        o = w.on !== undefined ? D.pieces[w.on] : null;
      if (w.got) {
        w.out = (w.out || 0) + dt * 3;
        s.visible = w.out < 1;
        s.material.opacity = 1 - w.out;
        s.position.y += dt * 3;
        return;
      }
      const old = (had >> w.i) & 1;
      s.position.set(w.x + (o?.dx || 0), w.y + Math.sin(t * 2 + i) * 0.14, w.z + (o?.dz || 0));
      s.material.opacity = old ? 0.75 : 1;
      s.material.color.set(old ? '#b49cc8' : '#ffffff');
      s.scale.setScalar((old ? 0.9 : 1.15) * (1 + Math.sin(t * 3 + i) * 0.05));
    });
    D.worries.forEach((q, i) => {
      const o = this.worries[i];
      if (q.gone) {
        o.visible = q.gone < 0.35;
        o.scale.set(1 + q.gone * 3, Math.max(0.05, 1 - q.gone * 3), 1 + q.gone * 3);
        return;
      }
      o.position.set(q.x, q.y + Math.abs(Math.sin(t * 5 + i)) * 0.1, q.z);
      o.rotation.y = Math.atan2(m.x - q.x, m.z - q.z) + Math.sin(t * 3 + i) * 0.2;
      o.scale.setScalar(1 + Math.sin(t * 9 + i) * 0.04);
    });
    for (const { d, fl } of this.drafts) {
      for (let i = 0; i < 26; i++) {
        const u = (i / 26 + t * 0.24) % 1,
          a = i * 2.4 + t * 1.3,
          q = d.r * (0.25 + (0.65 * ((i * 7) % 10)) / 10),
          k = 0.08 * Math.sin(u * Math.PI) + 0.005;
        M.makeScale(k, k * 2.6, k).setPosition(d.x + Math.cos(a) * q, d.y0 + u * (d.y1 - d.y0), d.z + Math.sin(a) * q);
        fl.setMatrixAt(i, M);
      }
      fl.instanceMatrix.needsUpdate = true;
    }
    if (!calm)
      for (const o of this.far) {
        const U = o.userData;
        o.rotation.y += U.s * dt;
        o.rotation.z += U.s * 0.5 * dt;
        o.position.y = U.y + Math.sin(t * 0.3 + U.p) * 1.4;
      }
    for (const [i, s] of this.minds.entries()) s.position.y = s.userData.y + Math.sin(t * 0.8 + i * 2) * 0.3;
    this.glow.material.uniforms.uK.value = 0.5 + Math.sin(t * 1.6) * 0.08;
    // Motes drift from where you last stood to the next thing along, so there's always a way to look.
    const from = D.pieces[D.pieces[m.on]?.main ? Math.max(m.safe, m.on) : m.safe],
      next = D.pieces.find((p) => p.main && p.i > from.i),
      lift = next && D.drafts.find((d) => Math.hypot(d.x - from.x, d.z - from.z) < from.r + 6 && next.y - from.y > 6);
    this.trail.forEach((s, i) => {
      if (!next || D.done) {
        s.material.opacity = 0;
        return;
      }
      const u = (i / 7 + t * 0.2) % 1,
        e = u * u * (3 - 2 * u);
      v.set(
        lerp(from.x, next.x + next.dx, e),
        lerp(from.y, next.y, e) + 0.5 + Math.sin(u * Math.PI) * (lift ? 0 : 1.5),
        lerp(from.z, next.z + next.dz, e),
      );
      if (lift) {
        const a = Math.min(1, u * 3),
          b = clamp((u - 0.33) / 0.67);
        v.set(lerp(from.x, lift.x, a), lerp(from.y + 0.5, lift.y1, b), lerp(from.z, lift.z, a));
      }
      s.position.copy(v);
      s.material.opacity = Math.sin(u * Math.PI) * 0.8;
    });
    const [f] = floorIn(D, m.x, m.z, m.y);
    this.under.visible = f > -1e5;
    if (this.under.visible) {
      const h = clamp((m.y - f) / 9);
      this.under.position.set(m.x, f + 0.035, m.z);
      this.under.scale.setScalar(lerp(0.85, 1.25, h));
    }
    this.walker.update(dt, m, { align, seat: null, k: 1, t, worn });
    {
      const c = this.c;
      this.woke = D.done ? this.woke + dt : 0;
      c.anim = D.done ? (this.woke > 1.5 ? 'dance' : 'idle') : 'sleep';
      c.animT = D.done ? this.woke : t % 60;
      c.glad = D.done ? 2 : 0;
      this.pet.update(c, dt, D.done ? v.set(m.x, m.y + 1, m.z) : null);
      this.pet.group.position.set(D.pet.x, D.pet.y, D.pet.z);
      this.pet.group.rotation.y =
        Math.atan2(m.x - D.pet.x, m.z - D.pet.z) * (D.done ? 1 : 0) +
        (D.done ? 0 : (D.pieces[D.end].way || 0) + Math.PI);
    }
    let n = 0;
    for (const s of this.sparks)
      if (s.life > 0) {
        s.life -= dt;
        s.vy -= 7 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        const k = Math.min(1, s.life * 2) * 0.09;
        M.makeScale(k, k, k).setPosition(s.x, s.y, s.z);
        this.dust.setMatrixAt(n, M);
        this.dust.setColorAt(n++, C(s.c));
      }
    this.dust.count = n;
    if (n) this.dust.instanceMatrix.needsUpdate = this.dust.instanceColor.needsUpdate = true;
  }
  clear() {
    for (const o of this.farGeo || []) o.dispose();
    this.farGeo = null;
    this.air?.dispose();
    this.air = null;
    for (const o of [...this.room.children]) {
      o.removeFromParent();
      if (o.isSprite) {
        if (o.material.map && o.material.map !== shared.wink) o.material.map.dispose();
        o.material.dispose();
      } else if (o.isInstancedMesh) {
        o.geometry.dispose();
        o.material.dispose();
        o.dispose();
      } else if (o.material !== shared.mat && o.material !== this.film && o.material !== this.suds) {
        o.geometry.dispose();
        o.material.dispose();
      }
    }
    this.winks = [];
    this.far = [];
    this.minds = [];
    this.rides = [];
    for (const s of this.sparks) s.life = 0;
  }
}
