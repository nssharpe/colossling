// Things to put down on your own island: 30 pieces, each one mesh standing on y = 0 and facing +z. `spin` is a second mesh that
// turns or swings, with the place it hangs from. `glow` is where a light goes after dark.
import * as THREE from 'three';
import { merge, houseGeometry } from './models.js';
import { at, ball, lathe, lump, tube, spike, flat, warp, hot, hex, sheet } from './scenery.js';

const TAU = Math.PI * 2,
  box = (w, h, d, x = 0, y = 0, z = 0, ry = 0) => new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y + h / 2, z),
  cyl = (a, b, h, x = 0, y = 0, z = 0, n = 10) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y + h / 2, z),
  ring = (R, r, a = 6, b = 18, arc = TAU) => new THREE.TorusGeometry(R, r, a, b, arc);
const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)),
  both = (fn) => [1, -1].flatMap(fn),
  W = '#7a4f30',
  W2 = '#c48f58',
  S = '#7d7888',
  S2 = '#cdc6d4',
  G = '#c98f2a',
  G2 = '#ffdf85';
const stones = (n, R, r, seed, a = S, b = S2, y = 0.1) =>
  times(n, (i) => [
    at(
      flat(lump(new THREE.IcosahedronGeometry(1, 0), 0.35, seed + i)),
      Math.cos((i / n) * TAU) * R,
      y,
      Math.sin((i / n) * TAU) * R,
      r,
      r * 0.75,
      r,
    ),
    a,
    b,
  ]);
const blossom = (x, y, z, c, r = 0.13) => [
  [at(ball(6, 4), x, y, z, r, r * 0.6, r), c],
  [at(ball(5, 3), x, y + r * 0.55, z, r * 0.42), G2],
];
const water = (r, y, c = '#3f9fc4', c2 = '#a9ecec') => [
  new THREE.CircleGeometry(r, 26).rotateX(-Math.PI / 2).translate(0, y, 0),
  c2 === c ? c : new THREE.Color(c).lerp(new THREE.Color(c2), 0.5),
];
const cloth = (fn, a, b) => [
  [sheet(4, 4, fn), a],
  [sheet(4, 4, fn, true), b],
];

export const DECOS = {
  hut: {
    s: 0.82,
    parts: () => {
      const g = houseGeometry().clone(),
        c = g.attributes.color,
        p = g.attributes.position;
      return { whole: g, c, p };
    },
    glow: [0, 1.6, 1.5],
  },
  bench: {
    parts: () => [
      [at(box(1.9, 0.12, 0.28, 0, 0.5, -0.02), 0, 0, 0), W, W2],
      [box(1.9, 0.12, 0.28, 0, 0.5, 0.3), W, W2],
      ...times(2, (i) => [at(box(1.9, 0.2, 0.09), 0, 0.78 + i * 0.27, -0.24 - i * 0.05, 1, 1, 1, -0.16), W, W2]),
      ...both((k) => [
        [flat(lump(box(0.24, 0.5, 0.62, 0.72 * k, 0, 0.12), 0.06, 2)), S, S2],
        [at(box(0.1, 0.72, 0.1), 0.72 * k, 0.56, -0.26, 1, 1, 1, -0.16), W, W2],
      ]),
    ],
  },
  flowerbed: {
    parts: () => [
      [at(lump(ball(16, 8), 0.08, 3), 0, 0.02, 0, 1.05, 0.24, 1.05), '#4f3626', '#7a563a'],
      ...stones(13, 1.1, 0.19, 30, '#a07a68', '#f0d2b8'),
      ...times(15, (i) => {
        const a = i * 2.4,
          r = 0.9 * Math.sqrt(i / 15),
          h = 0.5 + (i % 4) * 0.11,
          x = Math.cos(a) * r,
          z = Math.sin(a) * r,
          c = ['#ff7f9c', '#ffcf4a', '#ffffff', '#a98cf0', '#ff8f5c'][i % 5];
        return [
          [
            tube(
              [
                [x, 0.1, z],
                [x * 1.05, h * 0.6, z],
                [x * 1.1, h, z * 1.1],
              ],
              0.025,
              3,
              3,
            ),
            '#4f8a3c',
            '#8fc85a',
          ],
          ...blossom(x * 1.1, h, z * 1.1, c),
          [at(ball(5, 4), x + 0.08, 0.26, z, 0.12, 0.05, 0.07), '#4f8a3c', '#8fc85a'],
        ];
      }).flat(),
    ],
  },
  fence: {
    parts: () =>
      [
        ...times(5, (i) => [
          at(box(0.24, 0.95 + (i % 2) * 0.1, 0.08), (i - 2) * 0.44, 0, 0, 1, 1, 1, 0, 0, (((i * 7) % 3) - 1) * 0.03),
          '#c9b08a',
          '#fff0d4',
        ]),
        ...times(2, (i) => [box(2.24, 0.1, 0.07, 0, 0.3 + i * 0.36, -0.07), '#a88a60', '#e6cfa4']),
      ].map(([g, ...c]) => [g, ...c]),
  },
  fountain: {
    parts: () => [
      [
        lathe(
          [
            [0.001, 0.02],
            [1.7, 0.02],
            [1.8, 0.16],
            [1.72, 0.58],
            [1.52, 0.6],
            [1.46, 0.3],
            [0.3, 0.26],
            [0.001, 0.26],
          ],
          28,
        ),
        S,
        '#e6dfe8',
      ],
      water(1.48, 0.46),
      [
        lathe(
          [
            [0.3, 0.2],
            [0.2, 0.5],
            [0.16, 1.1],
            [0.3, 1.26],
            [0.78, 1.42],
            [0.84, 1.54],
            [0.7, 1.52],
            [0.001, 1.42],
          ],
          20,
        ),
        S,
        '#f6eff6',
      ],
      water(0.7, 1.52),
      [
        lathe(
          [
            [0.12, 1.4],
            [0.08, 1.9],
            [0.2, 2.02],
            [0.34, 2.1],
            [0.36, 2.16],
            [0.001, 2.1],
          ],
          14,
        ),
        S,
        '#f6eff6',
      ],
      ...times(8, (i) => {
        const a = (i / 8) * TAU;
        return [
          tube(
            [
              [Math.cos(a) * 0.1, 2.14, Math.sin(a) * 0.1],
              [Math.cos(a) * 0.5, 2.5, Math.sin(a) * 0.5],
              [Math.cos(a) * 0.95, 1.9, Math.sin(a) * 0.95],
              [Math.cos(a) * 1.1, 0.48, Math.sin(a) * 1.1],
            ],
            [0.045, 0.02],
            10,
            5,
          ),
          '#bff2f4',
          '#ffffff',
        ];
      }),
    ],
    splash: 2.2,
  },
  lamp: {
    parts: () => [
      [hex(0.34, 0.24, 0.28), S, S2],
      [cyl(0.08, 0.12, 2.5, 0, 0.2), '#3a3444', '#6a6078'],
      [
        tube(
          [
            [0, 2.6, 0],
            [0.06, 2.95, 0],
            [0.36, 3.05, 0],
            [0.56, 2.86, 0],
          ],
          0.05,
          9,
          6,
        ),
        '#3a3444',
        '#6a6078',
      ],
      [at(ball(12, 9), 0.56, 2.5, 0, 0.27, 0.32, 0.27), hot('#ffdf8a', 1.25)],
      [at(new THREE.ConeGeometry(0.34, 0.22, 10), 0.56, 2.84, 0), '#3a3444', '#8a7e9a'],
    ],
    glow: [0.56, 2.5, 0],
  },
  chimes: {
    parts: () => [
      ...both((k) => [
        [
          tube(
            [
              [0.85 * k, 0, 0],
              [0.8 * k, 1.2, 0],
              [0.6 * k, 2.3, 0],
            ],
            [0.1, 0.07],
            7,
            6,
          ),
          W,
          W2,
        ],
      ]),
      [
        tube(
          [
            [-0.95, 2.2, 0],
            [0, 2.42, 0],
            [0.95, 2.2, 0],
          ],
          0.08,
          9,
          6,
        ),
        W,
        W2,
      ],
      [cyl(0.34, 0.34, 0.05, 0, 1.96, 0, 16), W, W2],
      ...both((k) => [[cyl(0.012, 0.012, 0.4, 0.2 * k, 2, 0, 4), '#fff0d4']]),
    ],
    spin: {
      at: [0, 1.96, 0],
      how: 'sway',
      parts: () => [
        ...times(7, (i) => {
          const a = (i / 7) * TAU,
            l = 0.7 + ((i * 3) % 7) * 0.09;
          return [at(cyl(0.045, 0.045, l), Math.cos(a) * 0.28, -l - 0.12, Math.sin(a) * 0.28), '#8fa8ba', '#f4fbff'];
        }),
        [at(ball(10, 7), 0, -0.55, 0, 0.1), '#e07a5a', '#ffc09a'],
        [at(cyl(0.01, 0.01, 1.2, 0, 0, 0, 4), 0, -1.25, 0), '#fff0d4'],
        [at(ball(8, 4), 0, -1.3, 0, 0.13, 0.2, 0.02), '#e07a5a', '#ffc09a'],
      ],
    },
  },
  campfire: {
    parts: () => [
      ...stones(9, 0.82, 0.24, 50, '#5a525e', '#a59cab'),
      [at(cyl(0.7, 0.7, 0.06, 0, 0.02, 0, 16), 0, 0, 0), '#2a2226'],
      ...times(5, (i) => {
        const a = (i / 5) * TAU;
        return [
          tube(
            [
              [Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55],
              [Math.cos(a) * 0.06, 0.66, Math.sin(a) * 0.06],
            ],
            0.09,
            3,
            6,
          ),
          '#3a2a22',
          '#8a5a38',
        ];
      }),
      ...times(5, (i) => [
        at(spike(0.14, 0.55 + (i % 3) * 0.12, 0.1), Math.cos(i * 1.26) * 0.14, 0.14, Math.sin(i * 1.26) * 0.14),
        hot('#ff7a2a', 1.5),
        hot('#ffe27a', 1.5),
      ]),
    ],
    fire: 0.7,
    glow: [0, 0.8, 0],
  },
  hotspring: {
    parts: () => [
      ...stones(15, 1.78, 0.42, 60, '#8a6a5a', '#e6c4a0', 0.12),
      ...stones(7, 2.1, 0.26, 80, '#8a6a5a', '#d9b48e', 0.05),
      water(1.72, 0.22, '#2fa59e', '#b9f4e0'),
      [at(ring(1.1, 0.03, 4, 30), 0.1, 0.235, 0, 1, 1, 1, Math.PI / 2), '#e6fff6'],
      [at(ring(0.5, 0.025, 4, 24), -0.3, 0.235, 0.2, 1, 1, 1, Math.PI / 2), '#e6fff6'],
      [at(cyl(0.3, 0.26, 0.28, 0, 0, 0, 12), 1.55, 0.36, 1.15), W, W2],
      [at(box(0.5, 0.06, 0.34), -1.5, 0.46, 1.1, 1, 1, 1, 0, 0.6), '#f6e0e6', '#ffffff'],
    ],
    steam: 1.2,
  },
  snowfriend: {
    parts: () => [
      [at(lump(ball(14, 10), 0.05, 5), 0, 0.5, 0, 0.62, 0.56, 0.6), '#c6dcec', '#ffffff'],
      [at(lump(ball(14, 10), 0.05, 6), 0.03, 1.22, 0, 0.42, 0.4, 0.42), '#d3e6f2', '#ffffff'],
      ...both((k) => [
        [at(ball(7, 5), 0.14 * k, 1.32, 0.37, 0.05), '#2a2230'],
        [
          tube(
            [
              [0.34 * k, 1.16, 0],
              [0.72 * k, 1.34, 0.1],
              [0.98 * k, 1.62, 0.08],
            ],
            [0.045, 0.025],
            6,
            5,
          ),
          W,
          W2,
        ],
        [
          tube(
            [
              [0.8 * k, 1.42, 0.1],
              [0.96 * k, 1.4, 0.2],
            ],
            0.022,
            3,
            4,
          ),
          W,
        ],
      ]),
      [at(ball(8, 6), 0, 1.2, 0.42, 0.09, 0.07, 0.07), '#c95a8a', '#ff9fc0'],
      [at(ring(0.36, 0.09, 7, 20), 0.01, 0.94, 0, 1, 1, 1, Math.PI / 2), '#2f8a86', '#7fd6c4'],
      [at(box(0.18, 0.5, 0.07), 0.2, 0.68, 0.36, 1, 1, 1, 0.2, 0, 0.2), '#2f8a86', '#7fd6c4'],
      [
        at(
          lathe(
            [
              [0.44, 0],
              [0.36, 0.02],
              [0.24, 0.3],
              [0.08, 0.46],
              [0.001, 0.5],
            ],
            14,
          ),
          0.03,
          1.5,
          0,
        ),
        '#8a4a9a',
        '#d09ae0',
      ],
      ...times(3, (i) => [at(ball(6, 5), 0.02, 0.38 + i * 0.16, 0.57 + (i === 1 ? 0.02 : 0), 0.045), '#2a2230']),
    ],
  },
  mittenhouse: {
    parts: () => [
      [
        at(
          lathe(
            [
              [1.3, 0],
              [1.4, 0.6],
              [1.42, 1.6],
              [1.15, 2.4],
              [0.6, 2.82],
              [0.001, 2.9],
            ],
            24,
          ),
          0,
          0.3,
          0,
          1,
          1,
          0.78,
        ),
        '#c94a5a',
        '#ff9a8a',
      ],
      [
        tube(
          [
            [1.05, 0.9, 0],
            [1.75, 1.3, 0.02],
            [1.95, 1.95, 0],
          ],
          (t) => 0.52 - t * 0.14,
          9,
          12,
        ),
        '#c94a5a',
        '#ff8f84',
      ],
      [at(ring(1.3, 0.24, 9, 28), 0, 0.26, 0, 1, 0.8, 1, Math.PI / 2), '#f6ead2', '#ffffff'],
      ...times(14, (i) => {
        const a = (i / 14) * TAU;
        return [at(box(0.1, 0.36, 0.1), Math.cos(a) * 1.5, 0.08, Math.sin(a) * 1.2), '#e0cfae', '#fff6e4'];
      }),
      [at(cyl(0.46, 0.46, 0.14, 0, 0, 0, 20), 0, 0.98, 1.06, 1, 1, 1, Math.PI / 2), W, W2],
      [box(0.92, 0.62, 0.14, 0, 0.3, 1.06), W, W2],
      [at(ball(6, 5), 0.26, 0.8, 1.2, 0.06), G2],
      ...both((k) => [[at(ball(10, 7), 0.72 * k, 1.75, 0.94, 0.2, 0.24, 0.08, 0, 0.5 * k), hot('#ffe2a0', 1.1)]]),
      ...times(5, (i) => [
        at(ball(6, 4), (i - 2) * 0.34, 2.1 + (i % 2) * 0.16, 0.86 - Math.abs(i - 2) * 0.14, 0.08, 0.1, 0.04),
        '#fff6e4',
      ]),
    ],
    glow: [0, 1.6, 1.2],
  },
  jetty: {
    parts: () => [
      ...times(8, (i) => [
        at(
          box(1.5, 0.11, 0.44),
          (((i * 5) % 3) - 1) * 0.03,
          0.62,
          -0.9 + i * 0.5,
          1,
          1,
          1,
          0,
          (((i * 7) % 3) - 1) * 0.02,
        ),
        W,
        '#d6a56e',
      ]),
      ...both((k) => times(3, (i) => [cyl(0.1, 0.12, 2.6, 0.72 * k, -1.7, -0.7 + i * 1.6, 7), '#5f4030', '#a87850'])),
      [at(ring(0.16, 0.05), 0.72, 1.0, 2.5, 1, 1, 1, Math.PI / 2), '#e6d0a0'],
    ],
    floor: 0,
  },
  rowboat: {
    parts: () => {
      const hull = warp(new THREE.SphereGeometry(1, 20, 10, 0, TAU, Math.PI / 2, Math.PI / 2), (v) => {
        v.x *= 0.62 * (1 - Math.abs(v.z) ** 3 * 0.35);
        v.y = v.y * 0.5 + Math.abs(v.z) ** 2 * 0.2;
        v.z *= 1.5;
      });
      const inside = hull.clone().scale(0.92, 0.86, 0.95);
      inside.index && inside.setIndex([...inside.index.array].reverse());
      inside.computeVertexNormals();
      return [
        [hull.translate(0, 0.42, 0), '#2f7f8a', '#f0f4e4'],
        [inside.translate(0, 0.44, 0), '#8a5a38', '#d9a870'],
        ...times(2, (i) => [box(1.0, 0.07, 0.26, 0, 0.32, -0.45 + i * 0.95), W, W2]),
        ...both((k) => [
          [at(cyl(0.035, 0.035, 2.0, 0, 0, 0, 6), 0.3 * k, 0.5, 0.1, 1, 1, 1, 0.25, 0, -1.15 * k), '#c9a070'],
          [at(ball(8, 5), 1.98 * k, 1.28, 0.56, 0.16, 0.05, 0.28, 0.2, 0, 0.4 * k), '#c9a070', '#f0d8ac'],
        ]),
      ];
    },
    bob: true,
  },
  windmill: {
    parts: () => [
      [
        lathe(
          [
            [1.15, 0],
            [0.98, 0.9],
            [0.78, 2.2],
            [0.66, 3.2],
            [0.001, 3.2],
          ],
          10,
        ),
        '#e6cfa8',
        '#fff6e0',
      ],
      [
        lathe(
          [
            [0.86, 3.15],
            [0.74, 3.5],
            [0.4, 3.95],
            [0.001, 4.1],
          ],
          10,
        ),
        '#b8553f',
        '#f09a6a',
      ],
      [box(0.6, 1, 0.1, 0, 0.05, 1.02), W, W2],
      [at(cyl(0.3, 0.3, 0.1, 0, 0, 0, 14), 0, 1.05, 1.0, 1, 1, 1, Math.PI / 2), W, W2],
      [at(ball(9, 6), 0, 2.1, 0.78, 0.2, 0.24, 0.06), hot('#ffe2a0', 1.1)],
      [at(cyl(0.09, 0.09, 0.6, 0, 0, 0, 8), 0, 3.3, 0.6, 1, 1, 1, Math.PI / 2), W],
    ],
    spin: {
      at: [0, 3.3, 1.14],
      how: 'turn',
      parts: () => [
        [at(ball(9, 7), 0, 0, 0.06, 0.18), G, G2],
        ...times(4, (i) => [
          [at(box(0.07, 1.9, 0.06, 0, 0.1), 0, 0, 0, 1, 1, 1, 0, 0, (i * Math.PI) / 2), W, W2],
          ...cloth((u, v) => [0.06 + u * 0.44, 0.45 + v * 1.45, 0.03 + u * 0.14], '#ff9a7a', '#fff0d8').map(
            ([g, ...c]) => [g.rotateZ((i * Math.PI) / 2), ...c],
          ),
        ]).flat(),
      ],
    },
  },
  awning: {
    parts: () => [
      ...both((k) => [-0.9, 0.9].map((z) => [cyl(0.06, 0.07, z < 0 ? 2.5 : 2.0, 1.35 * k, 0, z, 6), W, W2])),
      ...times(8, (i) =>
        cloth(
          (u, v) => [-1.55 + (i + u) * 0.3875, 2.62 - v * 0.62 - Math.sin(u * Math.PI) * 0.05, -1.05 + v * 2.15],
          i % 2 ? '#fff4dc' : '#2f9a8c',
          i % 2 ? '#f0dcb4' : '#57c4ac',
        ),
      ).flat(),
      ...times(8, (i) => [
        at(ball(9, 5), -1.36 + i * 0.3875, 1.94, 1.1, 0.19, 0.13, 0.03),
        i % 2 ? '#fff4dc' : '#2f9a8c',
      ]),
      [box(2.4, 0.7, 0.7, 0, 0, 0.2), W, W2],
      ...times(9, (i) => [
        at(ball(8, 5), -0.95 + (i % 5) * 0.46, 0.8, 0.06 + Math.floor(i / 5) * 0.28, 0.15),
        ['#e0503c', '#ffb03a', '#8fbf4a', '#b46ad0'][i % 4],
      ]),
    ],
  },
  toadstool: {
    parts: () => [
      [
        tube(
          [
            [0, 0, 0],
            [0.16, 1.1, 0],
            [-0.04, 2.3, 0.05],
          ],
          (t) => 0.36 - t * 0.16,
          10,
          11,
        ),
        '#cbb8d0',
        '#fff6ee',
      ],
      [
        at(
          lathe(
            [
              [0.2, 0.1],
              [1.2, -0.04],
              [1.34, 0.02],
              [1.05, 0.5],
              [0.5, 0.86],
              [0.001, 0.95],
            ],
            24,
          ),
          -0.04,
          2.15,
          0.05,
        ),
        '#6a3a8c',
        '#d77ac0',
      ],
      ...times(9, (i) => {
        const a = i * 2.4,
          r = 0.35 + 0.28 * Math.sqrt(i);
        return [
          at(ball(8, 5), -0.04 + Math.cos(a) * r, 2.15 + 0.97 - r * r * 0.5, 0.05 + Math.sin(a) * r, 0.14, 0.05, 0.14),
          '#ffe9f6',
        ];
      }),
      ...[
        [0.55, 0.7, 0.5],
        [-0.6, 0.5, 0.2],
      ].map(([x, h, z]) => [
        lathe(
          [
            [0.09, 0],
            [0.07, h],
            [0.32, h],
            [0.26, h + 0.1],
            [0.001, h + 0.24],
          ],
          12,
        ).translate(x, 0, z),
        '#7f4f9c',
        '#f0a0d0',
      ]),
    ],
    glow: [0, 2.0, 0],
    glowColor: '#e08aff',
  },
  moonpool: {
    parts: () => [
      ...stones(17, 1.85, 0.3, 90, '#4a5078', '#c6ccf0', 0.1),
      water(1.82, 0.16, '#1f2f66', '#5f7ad0'),
      [at(ring(0.62, 0.17, 4, 26, 4.1), 0.15, 0.175, 0, 1, 1, 0.1, -Math.PI / 2, 0.9), hot('#fff6d0', 1.3)],
      ...times(7, (i) => [
        at(
          ball(5, 4),
          Math.cos(i * 2.4) * (0.6 + i * 0.14),
          0.18,
          Math.sin(i * 2.4) * (0.6 + i * 0.14),
          0.05,
          0.02,
          0.05,
        ),
        hot('#ffffff', 1.4),
      ]),
    ],
    glow: [0, 0.6, 0],
    glowColor: '#a9bcff',
  },
  archway: {
    parts: () => [
      ...both((k) =>
        times(4, (i) => [flat(lump(box(0.66, 0.62, 0.7, 1.2 * k, i * 0.62, 0), 0.06, i + 3)), '#c98f4a', '#ffe9b8']),
      ),
      ...times(7, (i) => {
        const a = (i / 6) * Math.PI;
        return [
          at(
            flat(lump(box(0.7, 0.62, 0.7), 0.06, i + 20)),
            Math.cos(a) * 1.2,
            2.3 + Math.sin(a) * 1.16,
            0,
            1,
            1,
            1,
            0,
            0,
            a,
          ),
          '#c98f4a',
          '#fff0c8',
        ];
      }),
      ...times(9, (i) => {
        const a = (i / 8) * Math.PI;
        return [
          at(
            new THREE.ConeGeometry(0.1, 0.5, 5),
            Math.cos(a) * 1.78,
            2.55 + Math.sin(a) * 1.72,
            0,
            1,
            1,
            1,
            0,
            0,
            a - Math.PI / 2,
          ),
          G,
          hot('#ffe59a', 1.2),
        ];
      }),
    ],
  },
  likeness: {
    parts: () => [
      [flat(lump(box(2.1, 0.36, 2.1), 0.04, 4)), S, S2],
      [flat(lump(box(1.6, 0.5, 1.6, 0, 0.34), 0.04, 6)), S, '#e6dfe8'],
    ],
    statue: 0.84,
  },
  nestbox: {
    parts: () => [
      [cyl(0.07, 0.1, 1.9, 0, 0, 0, 7), W, W2],
      [box(0.62, 0.66, 0.56, 0, 1.8), '#5f9ac0', '#c4e6f2'],
      [at(new THREE.ConeGeometry(0.6, 0.44, 4), 0, 2.67, 0, 1, 1, 1, 0, Math.PI / 4), '#b8553f', '#f09a6a'],
      [at(cyl(0.14, 0.14, 0.04, 0, 0, 0, 14), 0, 2.14, 0.28, 1, 1, 1, Math.PI / 2), '#1f2a3a'],
      [at(cyl(0.025, 0.025, 0.24, 0, 0, 0, 5), 0, 1.94, 0.28, 1, 1, 1, Math.PI / 2), W2],
      [at(ring(0.17, 0.04, 5, 14), 0, 2.16, 0.29), '#fff3dc'],
    ],
  },
  lilies: {
    parts: () => [
      ...[
        [0, 0, 0.5],
        [0.72, 0.3, 0.36],
        [-0.5, 0.62, 0.4],
        [-0.66, -0.4, 0.34],
        [0.3, -0.72, 0.42],
      ].map(([x, z, r], i) => [
        at(new THREE.CylinderGeometry(r, r * 0.94, 0.05, 20, 1, false, i, 5.7), x, 0.05, z),
        '#2f7a4a',
        '#86cc6a',
      ]),
      ...[
        [0.06, 0, 1],
        [-0.52, 0.6, 0.72],
      ].flatMap(([x, z, k]) => [
        ...times(10, (i) => [
          at(
            spike(0.1 * k, 0.34 * k, -0.3),
            x + Math.cos(i * 0.628) * 0.07 * k,
            0.08,
            z + Math.sin(i * 0.628) * 0.07 * k,
            1,
            1,
            1,
            Math.sin(i * 0.628) * (i % 2 ? 0.95 : 0.45),
            0,
            -Math.cos(i * 0.628) * (i % 2 ? 0.95 : 0.45),
          ),
          '#ff9fc4',
          '#fff0f6',
        ]),
        [at(ball(7, 5), x, 0.2 * k, z, 0.08 * k), G2],
      ]),
    ],
    bob: true,
  },
  swing: {
    parts: () => [
      ...both((k) => [
        [
          tube(
            [
              [1.2 * k, 0, 0.55],
              [1.05 * k, 2.4, 0],
            ],
            0.08,
            4,
            6,
          ),
          W,
          W2,
        ],
        [
          tube(
            [
              [1.2 * k, 0, -0.55],
              [1.05 * k, 2.4, 0],
            ],
            0.08,
            4,
            6,
          ),
          W,
          W2,
        ],
      ]),
      [at(cyl(0.09, 0.09, 2.6, 0, -1.3, 0, 8), 0, 2.4, 0, 1, 1, 1, 0, 0, Math.PI / 2), W, W2],
      ...times(5, (i) => blossom(-1 + i * 0.5, 2.5, 0.05, ['#ff9fb8', '#ffe07a', '#ffffff'][i % 3])).flat(),
    ],
    spin: {
      at: [0, 2.4, 0],
      how: 'swing',
      parts: () => [
        ...both((k) => [[at(cyl(0.02, 0.02, 1.75, 0, 0, 0, 5), 0.36 * k, -1.75, 0), '#e6d0a0']]),
        [box(0.92, 0.08, 0.36, 0, -1.8), '#e07a5a', '#ffc09a'],
      ],
    },
  },
  telescope: {
    parts: () => [
      ...times(3, (i) => {
        const a = (i / 3) * TAU + 0.5;
        return [
          tube(
            [
              [Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62],
              [0, 1.35, 0],
            ],
            0.05,
            3,
            6,
          ),
          W,
          W2,
        ];
      }),
      [at(ball(9, 7), 0, 1.38, 0, 0.12), G, G2],
      [at(cyl(0.16, 0.2, 0.75, 0, 0, 0, 14), 0, 1.5, 0.05, 1, 1, 1, 0.95), '#2f5f7a', '#6fb0c4'],
      [at(cyl(0.12, 0.12, 0.6, 0, 0, 0, 14), 0, 1.22, -0.36, 1, 1, 1, 0.95), G, G2],
      [at(ring(0.19, 0.04, 6, 18), 0, 1.94, 0.66, 1, 1, 1, 0.95 - Math.PI / 2), G, G2],
      [at(cyl(0.16, 0.16, 0.03, 0, 0, 0, 16), 0, 1.92, 0.64, 1, 1, 1, 0.95), '#dff6ff'],
    ],
  },
  beehive: {
    parts: () => [
      [cyl(0.62, 0.66, 0.1, 0, 0.42, 0, 16), W, W2],
      ...times(3, (i) => [cyl(0.05, 0.07, 0.44, Math.cos(i * 2.1) * 0.45, 0, Math.sin(i * 2.1) * 0.45, 6), W]),
      ...times(7, (i) => [
        at(ring([0.5, 0.54, 0.52, 0.46, 0.36, 0.23, 0.09][i], 0.1, 5, 16), 0, 0.6 + i * 0.145, 0, 1, 1, 1, Math.PI / 2),
        i % 2 ? '#c98a30' : '#a86a24',
        i % 2 ? '#ffd873' : '#f0b850',
      ]),
      [at(ball(9, 6), 0, 0.72, 0.56, 0.13, 0.12, 0.08), '#3a2418'],
    ],
  },
  drum: {
    parts: () => [
      [
        lathe(
          [
            [0.001, 0.12],
            [0.72, 0.12],
            [0.98, 0.6],
            [0.98, 0.9],
            [0.82, 1.42],
            [0.001, 1.42],
          ],
          24,
        ),
        '#a83a3a',
        '#e8795a',
      ],
      [cyl(0.84, 0.84, 0.06, 0, 1.4, 0, 24), '#f0dcb4', '#fff6e0'],
      [at(ring(0.84, 0.07, 7, 28), 0, 1.4, 0, 1, 1, 1, Math.PI / 2), G, G2],
      [at(ring(0.74, 0.06, 7, 28), 0, 0.16, 0, 1, 1, 1, Math.PI / 2), G, G2],
      ...times(12, (i) => {
        const a = (i / 12) * TAU,
          b = a + (i % 2 ? 0.26 : -0.26);
        return [
          tube(
            [
              [Math.cos(a) * 0.86, 1.36, Math.sin(a) * 0.86],
              [Math.cos((a + b) / 2) * 1.0, 0.78, Math.sin((a + b) / 2) * 1.0],
              [Math.cos(b) * 0.76, 0.2, Math.sin(b) * 0.76],
            ],
            0.025,
            5,
            4,
          ),
          '#fff0d4',
        ];
      }),
      ...both((k) => [
        [at(cyl(0.035, 0.035, 0.9, 0, 0, 0, 6), 0.2 * k, 1.5, 0.1, 1, 1, 1, 1.35, 0.5 * k), W2],
        [at(ball(8, 6), 0.55 * k, 1.58, 0.78, 0.11), '#fff0d4'],
      ]),
    ],
  },
  steps: {
    parts: () =>
      times(5, (i) => [
        at(
          flat(lump(cyl(0.44 - (i % 2) * 0.07, 0.56 - (i % 2) * 0.07, 2.2, 0, -2.06, 0, 8), 0.1, i + 3)),
          (((i * 5) % 3) - 1) * 0.28,
          0.14,
          -1.9 + i * 0.95,
        ),
        '#5f6a70',
        '#c9d3c8',
      ]),
    floor: 0,
  },
  weathercock: {
    parts: () => [
      [flat(lump(box(0.5, 0.3, 0.5), 0.08, 3)), S, S2],
      [cyl(0.05, 0.07, 2.7, 0, 0.2, 0, 7), '#3a3444', '#7a6f88'],
      ...[0, 1].map((i) => [
        at(cyl(0.03, 0.03, 1, 0, -0.5, 0, 5), 0, 2.2, 0, 1, 1, 1, Math.PI / 2, i * 1.57),
        '#3a3444',
      ]),
      ...times(4, (i) => [at(ball(7, 5), Math.sin(i * 1.57) * 0.5, 2.2, Math.cos(i * 1.57) * 0.5, 0.07), G2]),
    ],
    spin: {
      at: [0, 2.9, 0],
      how: 'veer',
      parts: () => [
        [at(ball(14, 10), 0, 0.12, 0.05, 0.09, 0.28, 0.56), '#e0703a', '#ffcf7a'],
        [at(spike(0.28, 0.5, 0), 0, 0.12, -0.42, 0.25, 1, 1, -Math.PI / 2), '#c9503a', '#ff9a5a'],
        [at(spike(0.2, 0.34, 0.6), 0, 0.36, 0.05, 0.25, 1, 1), '#c9503a', '#ff9a5a'],
        ...both((k) => [
          [at(ball(7, 5), 0.07 * k, 0.2, 0.4, 0.04, 0.07, 0.07), '#1d1522'],
          ...times(3, (i) => [at(ball(6, 4), 0.085 * k, 0.1, 0.18 - i * 0.17, 0.02, 0.09, 0.06), '#fff0c8']),
        ]),
      ],
    },
  },
  // From the landings of the Ravel. A hedge clipped so that it goes over and under itself, three times round before it meets.
  knotgarden: {
    parts: () => {
      const path = times(97, (i) => {
        const t = (i / 96) * TAU * 3,
          r = 1.32 + 0.56 * Math.cos((t * 4) / 3);
        return [Math.cos(t) * r, 0.34 + 0.17 * Math.sin((t * 4) / 3), Math.sin(t) * r];
      });
      return [
        [cyl(2.16, 2.2, 0.07, 0, 0, 0, 36), '#b99a72', '#ecd6ae'],
        ...stones(26, 2.16, 0.15, 90, '#8f8a98', '#dcd6e2', 0.06),
        [lump(tube(path, 0.2, 150, 7), 0.05, 9), '#2f6a38', '#8cc456'],
        ...times(24, (i) => {
          const [x, y, z] = path[i * 4 + 1];
          return blossom(x, y + 0.2, z, ['#ffffff', '#ffb3c8', '#ffe07a'][i % 3], 0.085);
        }).flat(),
        [cyl(0.34, 0.24, 0.34, 0, 0.06, 0, 10), '#a8583a', '#e09a6a'],
        [
          tube(
            [
              [0, 0.4, 0],
              [0, 0.8, 0],
            ],
            0.06,
            2,
            6,
          ),
          W,
          W2,
        ],
        [at(lump(ball(14, 10), 0.05, 4), 0, 0.98, 0, 0.36, 0.36, 0.36), '#2f6a38', '#9ad062'],
        [at(lump(ball(10, 8), 0.05, 5), 0, 1.46, 0, 0.19, 0.19, 0.19), '#2f6a38', '#a6da6c'],
      ];
    },
  },
  // There's nothing wrong with it except that it hasn't got a bottom.
  well: {
    parts: () => [
      ...[0, 1, 2].flatMap((j) =>
        times(13, (i) => {
          const a = ((i + (j % 2) / 2) / 13) * TAU;
          return [
            at(
              flat(lump(box(0.5, 0.3, 0.34), 0.05, i + j * 13)),
              Math.cos(a) * 1.0,
              j * 0.29,
              Math.sin(a) * 1.0,
              1,
              1,
              1,
              0,
              Math.PI / 2 - a,
            ),
            S,
            S2,
          ];
        }),
      ),
      [at(ring(1.0, 0.11, 7, 30), 0, 0.92, 0, 1, 1, 1, Math.PI / 2), '#a59fb0', '#efe9f4'],
      [at(cyl(0.86, 0.86, 0.02, 0, 0, 0, 24), 0, 0.1, 0), '#0a1018'],
      [at(ring(0.62, 0.02, 4, 24), 0, 0.14, 0, 1, 1, 1, Math.PI / 2), hot('#2a8fa0', 1.1)],
      [at(ring(0.38, 0.025, 4, 20), 0, 0.16, 0, 1, 1, 1, Math.PI / 2), hot('#4fc8cc', 1.3)],
      [at(ball(8, 6), 0, 0.17, 0, 0.14, 0.04, 0.14), hot('#a8fff0', 1.6)],
      ...both((k) => [[cyl(0.07, 0.09, 2.3, 1.02 * k, 0.5, 0, 7), W, W2]]),
      [at(cyl(0.09, 0.09, 2.2, 0, -1.1, 0, 9), 0, 2.0, 0, 1, 1, 1, 0, 0, Math.PI / 2), W, W2],
      [at(ring(0.13, 0.05, 6, 14), 0, 2.0, 0, 2.2, 1, 1, 0, Math.PI / 2), '#d8c08a', '#fff0c8'],
      [
        tube(
          [
            [1.14, 2.0, 0],
            [1.36, 2.0, 0],
            [1.36, 1.7, 0],
            [1.56, 1.7, 0],
          ],
          0.035,
          8,
          5,
        ),
        '#3a3444',
        '#7a6f88',
      ],
      ...both((k) => [
        [at(box(2.7, 0.09, 1.08), 0, 2.62, 0.42 * k, 1, 1, 1, 0.74 * k), '#3d5f86', '#7fa8cc'],
        ...times(6, (i) => [
          at(box(0.07, 0.05, 1.08), -1.1 + i * 0.44, 2.7, 0.44 * k, 1, 1, 1, 0.74 * k),
          '#31507a',
          '#9cc0de',
        ]),
      ]),
    ],
    spin: {
      at: [0, 1.95, 0],
      how: 'sway',
      parts: () => [
        [cyl(0.02, 0.02, 0.72, 0, -0.72, 0, 5), '#e6d0a0'],
        [at(ring(0.16, 0.014, 4, 14, Math.PI), 0, -0.86, 0), '#3a3444'],
        [cyl(0.2, 0.15, 0.32, 0, -1.18, 0, 12), W, W2],
        [at(ring(0.19, 0.02, 4, 16), 0, -0.92, 0, 1, 1, 1, Math.PI / 2), '#5a5468', '#9a94a8'],
      ],
    },
    glow: [0, 0.7, 0],
  },
  // Six little beasts that have never met, going round and round. None of them is anybody in particular.
  merrygoround: {
    parts: () => [
      [cyl(2.3, 2.42, 0.2, 0, 0, 0, 32), '#8a3f5a', '#d97a8a'],
      [at(ring(2.34, 0.07, 6, 40), 0, 0.2, 0, 1, 1, 1, Math.PI / 2), G, G2],
      ...times(16, (i) => {
        const a = (i / 16) * TAU;
        return [
          at(ball(7, 5), Math.cos(a) * 2.42, 0.1, Math.sin(a) * 2.42, 0.07),
          i % 2 ? hot('#ffe59a', 1.2) : hot('#ff9fb8', 1.1),
        ];
      }),
    ],
    spin: {
      at: [0, 0.24, 0],
      how: 'round',
      parts: () => [
        [cyl(2.12, 2.12, 0.08, 0, 0, 0, 30), '#c9a070', '#ffe8c0'],
        [cyl(0.26, 0.3, 2.7, 0, 0.05, 0, 12), '#f0e0c8', '#ffffff'],
        ...times(3, (j) => [at(ring(0.3, 0.05, 6, 18), 0, 0.5 + j * 0.9, 0, 1, 1, 1, Math.PI / 2), G, G2]),
        ...times(12, (i) =>
          cloth(
            (u, v) => {
              const a = ((i + u) / 12) * TAU,
                r = 2.36 * v;
              return [Math.cos(a) * r, 3.75 - 1.05 * v ** 0.8, Math.sin(a) * r];
            },
            i % 2 ? '#fff4dc' : '#d84f6a',
            i % 2 ? '#fff4dc' : '#f07a86',
          ),
        ).flat(),
        ...times(24, (i) => {
          const a = ((i + 0.5) / 24) * TAU;
          return [
            at(ball(8, 5), Math.cos(a) * 2.34, 2.62, Math.sin(a) * 2.34, 0.17, 0.2, 0.17),
            i % 2 ? '#ffcf5c' : '#3f9fa8',
          ];
        }),
        [at(ball(10, 8), 0, 3.84, 0, 0.17), G, G2],
        [at(spike(0.1, 0.5, 0), 0, 3.95, 0), G, G2],
        ...times(6, (i) => {
          const a = (i / 6) * TAU,
            x = Math.cos(a) * 1.62,
            z = Math.sin(a) * 1.62,
            y = 0.78 + (i % 2) * 0.28,
            [c, c2] = [
              ['#4f9fd0', '#bfe6ff'],
              ['#e0703a', '#ffd08a'],
              ['#6fae4a', '#d8f0a0'],
              ['#a46ad0', '#e6c8ff'],
              ['#e8b53a', '#fff0b0'],
              ['#d8587a', '#ffc0cc'],
            ][i],
            on = (g) => g.rotateY(-a).translate(x, y, z);
          return [
            [cyl(0.035, 0.035, 2.6, x, 0.05, z, 6), G, G2],
            [on(at(ball(12, 8), 0, 0, 0, 0.24, 0.25, 0.46)), c, c2],
            [on(at(ball(10, 8), 0, 0.3, 0.44, 0.17, 0.18, 0.21)), c, c2],
            ...both((k) => [
              [
                on(
                  at(
                    spike(0.06, [0.3, 0.16, 0.4, 0.2, 0.26, 0.34][i], 0.1),
                    0.09 * k,
                    0.42,
                    0.4,
                    1,
                    1,
                    1,
                    -0.3,
                    0,
                    -0.3 * k,
                  ),
                ),
                c2,
              ],
              [on(at(ball(6, 5), 0.11 * k, 0.34, 0.57, 0.032)), '#1d1522'],
              ...both((q) => [
                [
                  on(
                    tube(
                      [
                        [0.13 * k, -0.12, 0.24 * q],
                        [0.15 * k, -0.34, 0.34 * q],
                        [0.15 * k, -0.48, 0.28 * q],
                      ],
                      [0.07, 0.05],
                      4,
                      5,
                    ),
                  ),
                  c,
                  c2,
                ],
              ]),
            ]),
            [
              on(
                tube(
                  [
                    [0, 0.06, -0.42],
                    [0, 0.22, -0.62],
                    [0, 0.08, -0.74],
                  ],
                  [0.07, 0.03],
                  5,
                  5,
                ),
              ),
              c2,
            ],
            [on(at(ball(9, 5), 0, 0.22, -0.02, 0.19, 0.07, 0.2)), '#fff0d4', '#ffffff'],
          ];
        }).flat(),
      ],
    },
    glow: [0, 2.3, 0],
  },
  // The other end of the rope. It goes up instead.
  skyrope: {
    parts: () => [
      ...times(4, (j) => [
        tube(
          times(25, (i) => {
            const a = (i / 24) * TAU;
            return [Math.cos(a) * (0.95 - j * 0.17), 0.13 + j * 0.2, Math.sin(a) * (0.95 - j * 0.17)];
          }),
          0.135,
          40,
          7,
        ),
        '#a8763e',
        '#f0d29a',
      ]),
      [
        tube(
          times(23, (i) => [
            Math.sin(i * 0.55) * 0.12 * Math.max(0, 1 - i / 26),
            0.75 + i * 0.36,
            Math.cos(i * 0.45) * 0.12 * Math.max(0, 1 - i / 26),
          ]),
          0.115,
          90,
          7,
        ),
        '#b9824a',
        '#f6dca8',
      ],
      ...[2.3, 4.4, 6.5].flatMap((y) => [
        [at(new THREE.TorusKnotGeometry(0.17, 0.085, 48, 7, 2, 3), 0.02, y, 0.02), '#a8763e', '#ffe6b4'],
      ]),
      ...times(5, (i) => {
        const y = 1.6 + i * 1.5;
        return [at(ball(6, 5), 0.16 * (i % 2 ? 1 : -1), y, 0.1, 0.055), hot('#fff0b0', 1.5)];
      }),
    ],
    spin: {
      at: [0, 8.5, 0],
      how: 'sway',
      parts: () => [
        [at(lump(ball(14, 9), 0.06, 2), 0, 0, 0, 1.15, 0.5, 0.9), '#e4edf6', '#ffffff'],
        [at(lump(ball(12, 8), 0.06, 3), 0.95, -0.08, 0.1, 0.72, 0.38, 0.62), '#e0eaf4', '#ffffff'],
        [at(lump(ball(12, 8), 0.06, 4), -0.98, -0.06, -0.1, 0.78, 0.4, 0.6), '#e0eaf4', '#ffffff'],
        [at(lump(ball(12, 8), 0.06, 5), 0.25, 0.36, -0.1, 0.72, 0.46, 0.6), '#eef4fa', '#ffffff'],
        [at(lump(ball(10, 7), 0.06, 6), -0.4, 0.28, 0.3, 0.55, 0.36, 0.5), '#eef4fa', '#ffffff'],
      ],
    },
    glow: [0, 1.6, 0],
  },
};
const made = {},
  finish = (parts, k = 1) => (parts.whole ? parts.whole : merge(parts)).scale(k, k, k);
export const decoGeometry = (k) => (made[k] ||= finish(DECOS[k].parts(), DECOS[k].s));
export const spinGeometry = (k) => (DECOS[k].spin ? (made[k + '*'] ||= merge(DECOS[k].spin.parts())) : null);
