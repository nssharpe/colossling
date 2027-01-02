// Every sound that isn't music, worked out the same way as the band: no recordings. Each has a few versions, picked at random, so
// nothing sounds exactly the same twice. Tunes the game plays as rewards are at the bottom, written as steps of the island's scale.
import { SR, TAU, dice, buf, ring, breath, soft, finish, mouth, BAND } from './band.js';
// Somebody making a noise: their pitch moves through `path` ([time, hertz]...), their mouth from one shape to another.
function say(
  path,
  { from = 'oo', to = 'ah', v = 1, air = 0.06, rough = 0, wob = 0, a = 0.03, rel = 0.08, r, size = 1 },
) {
  const T = path.at(-1)[0],
    out = buf(T + 0.05),
    mid = Math.sqrt(path[0][1] * path.at(-1)[1]),
    A = mouth(mid / size, from),
    B = mouth(mid / size, to);
  let ph = 0,
    k = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    while (k < path.length - 2 && t > path[k + 1][0]) k++;
    const [t0, f0] = path[k],
      [t1, f1] = path[k + 1],
      u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0))),
      f = f0 * (f1 / f0) ** (u * u * (3 - 2 * u)) * (1 + wob * Math.sin(TAU * 6.3 * t)) * (1 + rough * (r() - 0.5));
    ph = (ph + (f * 2048) / SR) % 2048;
    const j = ph | 0,
      g = ph - j,
      m = Math.min(1, (t / T) * 1.5),
      e = Math.min(1, t / a) * Math.min(1, Math.max(0, (T - t) / rel));
    out[i] = ((A[j] + (A[j + 1] - A[j]) * g) * (1 - m) + (B[j] + (B[j + 1] - B[j]) * g) * m) * e * v;
  }
  if (air) breath(out, r, { a, d: T, f: Math.min(3200, mid * 4), q: 0.7, v: air * 4 });
  return out;
}
const mix = (out, b, at = 0, v = 1) => {
  const i0 = Math.floor(at * SR);
  for (let i = 0; i < b.length && i0 + i < out.length; i++) out[i0 + i] += b[i] * v;
  return out;
};
// edge: how much of the 3rd, 5th and 7th harmonics to add. A laptop can't play 50 Hz, but hearing those, you hear the 50 as well.
const drop = (out, { at = 0, f = 120, to = 45, d = 0.3, v = 1, edge = 0 }) => {
  let p = 0;
  for (let i = Math.floor(at * SR), n = i; i < out.length; i++) {
    const t = (i - n) / SR;
    p += (TAU * (to + (f - to) * Math.exp(-t * 18))) / SR;
    const env = Math.exp((-t * 5) / d) * v;
    out[i] += Math.sin(p) * env;
    if (edge) out[i] += (Math.sin(3 * p) * 0.6 + Math.sin(5 * p) + Math.sin(7 * p) * 0.8) * edge * env;
  }
};
// The crack at the front of something heavy, in the middle of the range, where small speakers are strong.
const knock = (out, r, { at = 0, f = 620, d = 0.07, v = 1 }) => {
  breath(out, r, { at, d, f, to: f * 0.6, q: 0.9, v: v * 1.5 });
  ring(out, f * (0.5 + r() * 0.1), v * 0.6, d * 1.6, at);
  ring(out, f * (0.84 + r() * 0.1), v * 0.4, d, at);
};
const chips = (out, r, n, span, o) => {
  for (let i = 0; i < n; i++) {
    const u = r(),
      at = (o.at || 0) + span * u * u;
    breath(out, r, {
      d: 0.02 + r() * 0.05,
      q: 2 + r() * 3,
      ...o,
      at,
      f: o.f * (0.5 + r()),
      v: o.v * (1 - u * 0.7) * (0.4 + r() * 0.6),
    });
  }
};

// name: [how loud, how many versions, recipe]
export const FX = {
  grab: [
    0.38,
    3,
    (r) => {
      const o = buf(0.2);
      breath(o, r, { a: 0.02, d: 0.07, f: 700, to: 320, q: 0.8, v: 1 });
      ring(o, 190 + r() * 30, 0.5, 0.06, 0.03);
      return o;
    },
  ],
  whoosh: [
    0.219,
    3,
    (r) => {
      const o = buf(0.55);
      breath(o, r, { a: 0.13, d: 0.3, f: 420, to: 1900 + r() * 500, q: 1.1, v: 1 });
      breath(o, r, { a: 0.16, d: 0.2, f: 2600, to: 5200, q: 0.8, v: 0.25 });
      return o;
    },
  ],
  thud: [
    0.37,
    4,
    (r) => {
      const o = buf(0.5);
      drop(o, { f: 150, to: 52 + r() * 8, d: 0.26, edge: 0.3 });
      breath(o, r, { d: 0.06, f: 380, q: 0.7, v: 1.1 });
      breath(o, r, { d: 0.2, f: 520, to: 300, q: 0.9, v: 1.5 });
      knock(o, r, { f: 560, d: 0.1, v: 1.1 });
      chips(o, r, 5, 0.16, { f: 1400, v: 0.3, at: 0.02 });
      return soft(o, 1.5);
    },
  ],
  splash: [
    0.299,
    3,
    (r) => {
      const o = buf(1.3);
      breath(o, r, { a: 0.012, d: 0.5, f: 900, to: 2200, q: 0.5, v: 1 });
      breath(o, r, { at: 0.06, a: 0.05, d: 0.8, f: 3600, to: 1900, q: 0.6, v: 0.45 });
      for (let i = 0; i < 9; i++) {
        const f = 500 + r() * 1100,
          at = 0.16 + r() * 0.8,
          b = buf(0.07);
        let p = 0;
        for (let j = 0; j < b.length; j++) {
          const t = j / SR;
          p += (TAU * f * (1 + t * 9)) / SR;
          b[j] = Math.sin(p) * Math.exp(-t * 60);
        }
        mix(o, b, at, 0.4 * r());
      }
      return o;
    },
  ],
  crash: [
    0.49,
    3,
    (r) => {
      const o = buf(1.1);
      drop(o, { f: 130, to: 44, d: 0.35, v: 0.8, edge: 0.15 });
      chips(o, r, 26, 0.7, { f: 1100, v: 1 });
      for (let i = 0; i < 9; i++) ring(o, 260 + r() * 900, 0.4 * r(), 0.08 + r() * 0.1, r() * 0.45);
      breath(o, r, { d: 0.5, f: 520, q: 0.6, v: 1.3 });
      return soft(o, 1.2);
    },
  ],
  crack: [
    0.34,
    2,
    (r) => {
      const o = buf(1.2);
      breath(o, r, { d: 0.05, f: 2600, to: 900, q: 0.5, v: 1.3 });
      drop(o, { f: 110, to: 32, d: 0.7, v: 0.9, edge: 0.25 });
      knock(o, r, { f: 700, d: 0.16, v: 1 });
      breath(o, r, { d: 0.6, f: 620, to: 330, q: 0.8, v: 1.1 });
      chips(o, r, 18, 0.9, { f: 900, v: 1.2, at: 0.03 });
      return soft(o, 1.4);
    },
  ],
  boom: [
    0.5,
    2,
    (r) => {
      const o = buf(1.8);
      drop(o, { f: 120, to: 30, d: 1, v: 1, edge: 0.22 });
      breath(o, r, { d: 1.1, f: 620, to: 90, q: 0.5, v: 1.5 });
      breath(o, r, { d: 0.05, f: 1700, q: 0.5, v: 0.9 });
      breath(o, r, { d: 1, f: 900, to: 340, q: 0.7, v: 1.9 });
      knock(o, r, { f: 520, d: 0.18, v: 1.2 });
      chips(o, r, 14, 1, { f: 600, v: 0.5, at: 0.15 });
      return soft(o, 1.6);
    },
  ],
  thunder: [
    0.55,
    2,
    (r) => {
      const o = buf(3.6);
      for (let i = 0; i < 5; i++)
        breath(o, r, { at: i * 0.05 * r(), d: 0.09, f: 3200 - i * 500, to: 500, q: 0.4, v: 1.1 });
      for (let i = 0; i < 9; i++)
        breath(o, r, {
          at: 0.1 + r() * 1.7,
          a: 0.05,
          d: 0.9 + r(),
          f: 190 + r() * 110,
          to: 60,
          q: 0.6,
          v: 1.2 * (1 - i / 14),
        });
      return soft(o, 1.4);
    },
  ],
  rain: [
    0.13,
    1,
    (r) => {
      const o = buf(9),
        N = o.length;
      let l = 0;
      for (let i = 0; i < N; i++) {
        const t = i / SR,
          e = Math.min(1, t / 1.2) * Math.min(1, (9 - t) / 2.5),
          x = r() * 2 - 1;
        l += (x - l) * 0.35;
        o[i] = (x - l) * 0.3 * e;
      }
      for (let i = 0; i < 1100; i++) {
        const t = 0.5 + r() * 7.6,
          f = 1400 + r() * 3400;
        ring(o, f, 0.35 * r() * r(), 0.012 + r() * 0.02, t);
      }
      return o;
    },
  ],
  yelp: [
    0.216,
    5,
    (r) => {
      const f = 430 + r() * 260;
      return say(
        [
          [0, f],
          [0.07, f * 1.5],
          [0.22, f * 1.25],
        ],
        { from: 'oo', to: 'ah', r, size: 1.5 },
      );
    },
  ],
  gulp: [
    0.237,
    2,
    (r) => {
      const o = buf(0.5);
      for (const [at, f, to] of [
        [0, 330, 120],
        [0.17, 140, 420],
      ]) {
        const b = buf(0.16);
        let p = 0;
        for (let i = 0; i < b.length; i++) {
          const t = i / b.length;
          p += (TAU * f * (to / f) ** t) / SR;
          b[i] = Math.sin(p) * Math.sin(Math.PI * t) ** 0.7;
        }
        mix(o, b, at);
      }
      breath(o, r, { at: 0.02, d: 0.06, f: 700, q: 1, v: 0.3 });
      return o;
    },
  ],
  timber: [
    0.4,
    3,
    (r) => {
      const o = buf(1.2);
      for (let i = 0; i < 11; i++) ring(o, 300 + r() * 500 + i * 14, 0.28, 0.03, i * 0.03 * (1 + r()));
      breath(o, r, { at: 0.2, a: 0.25, d: 0.25, f: 800, to: 1700, q: 0.6, v: 0.5 });
      drop(o, { at: 0.62, f: 130, to: 50, d: 0.26, v: 0.9, edge: 0.3 });
      knock(o, r, { at: 0.62, f: 480, d: 0.1, v: 0.9 });
      breath(o, r, { at: 0.62, d: 0.2, f: 540, to: 320, q: 0.9, v: 1.1 });
      chips(o, r, 16, 0.4, { at: 0.62, f: 2200, v: 0.5 });
      return soft(o, 1.3);
    },
  ],
  plop: [
    0.288,
    3,
    (r) => {
      const o = buf(0.3),
        f = 210 + r() * 70;
      let p = 0;
      for (let i = 0; i < o.length; i++) {
        const t = i / SR;
        p += (TAU * f * (1 + 2.6 * Math.exp(-Math.abs(t - 0.05) * 30))) / SR;
        o[i] = Math.sin(p) * Math.exp(-t * 19) * Math.min(1, t * 300);
      }
      return o;
    },
  ],
  // The creature. Played slower and deeper the bigger it is, and with a rougher throat once it's wicked (see throat below).
  purr: [
    0.305,
    2,
    (r, bad) => {
      const o = say(
        [
          [0, 150],
          [0.5, 190],
          [1.25, 150],
        ],
        { from: 'mm', to: bad ? 'growl' : 'mm', r, rough: 0.03 + bad * 0.2, a: 0.12, rel: 0.3, air: 0.16 },
      );
      for (let i = 0; i < o.length; i++) {
        const t = i / SR;
        o[i] *= 0.5 + 0.5 * Math.max(0, Math.sin(TAU * 24 * t)) ** 0.6;
      }
      return o;
    },
  ],
  whimper: [
    0.204,
    2,
    (r, bad) => {
      const o = buf(1),
        q = { from: 'mm', to: 'oo', r, wob: 0.03, rough: bad * 0.1 };
      mix(
        o,
        say(
          [
            [0, 430],
            [0.1, 480],
            [0.32, 300],
          ],
          q,
        ),
      );
      return mix(
        o,
        say(
          [
            [0, 400],
            [0.1, 430],
            [0.48, 240],
          ],
          q,
        ),
        0.4,
        0.8,
      );
    },
  ],
  roar: [
    0.282,
    2,
    (r, bad) => {
      const o = say(
        [
          [0, 120],
          [0.18, 235],
          [0.9, 190],
          [1.55, 84],
        ],
        { from: 'oo', to: bad ? 'growl' : 'ah', r, rough: 0.16 + bad * 0.3, wob: 0.03, a: 0.09, rel: 0.5, air: 0.35 },
      );
      return soft(o, 2.6 + bad * 2.5);
    },
  ],
  hello: [
    0.251,
    3,
    (r, bad) =>
      say(
        [
          [0, 230],
          [0.14, 260],
          [0.3, 410 + r() * 60],
          [0.46, 350],
        ],
        { from: 'mm', to: bad ? 'growl' : 'ah', r, rough: 0.02 + bad * 0.16, rel: 0.14 },
      ),
  ],
  grunt: [
    0.186,
    3,
    (r, bad) => {
      const o = say(
        [
          [0, 190],
          [0.06, 210],
          [0.3, 110],
        ],
        { from: 'ah', to: 'growl', r, rough: 0.1 + bad * 0.2, rel: 0.12, air: 0.3 },
      );
      return soft(o, 2);
    },
  ],
  hum: [
    0.135,
    3,
    (r, bad) =>
      say(
        [
          [0, 200],
          [0.2, 250],
          [0.5, 225],
          [0.8, 200],
        ],
        { from: 'mm', to: bad ? 'growl' : 'mm', r, wob: 0.015, rough: bad * 0.1, a: 0.08, rel: 0.2 },
      ),
  ],
  // Villagers, one or many.
  giggle: [
    0.285,
    4,
    (r) => {
      const o = buf(0.55);
      let f = 560 + r() * 240;
      for (let i = 0; i < 4; i++) {
        mix(
          o,
          say(
            [
              [0, f],
              [0.035, f * 1.16],
              [0.075, f * 0.9],
            ],
            { from: 'ah', to: 'ah', r, size: 1.6, a: 0.008, rel: 0.03, air: 0.2 },
          ),
          i * (0.1 + r() * 0.015),
          1 - i * 0.13,
        );
        f *= 0.97 + r() * 0.1;
      }
      return o;
    },
  ],
  cheer: [
    0.394,
    3,
    (r) => {
      const o = buf(1.7);
      for (let i = 0; i < 9; i++) {
        const f = 220 + r() * 330;
        mix(
          o,
          say(
            [
              [0, f],
              [0.2, f * 1.45],
              [0.75 + r() * 0.4, f * 1.25],
            ],
            { from: 'oo', to: 'ah', r, size: 1.2, a: 0.07, rel: 0.3 },
          ),
          r() * 0.25,
          0.5,
        );
      }
      for (let i = 0; i < 16; i++) mix(o, BAND.clap(i), 0.25 + r() * 1.05, 0.25 + r() * 0.3);
      return o;
    },
  ],
  sigh: [
    0.309,
    2,
    (r) => {
      const o = buf(1.9);
      for (let i = 0; i < 4; i++) {
        const f = 190 + i * 62 + r() * 20;
        mix(
          o,
          say(
            [
              [0, f * 1.12],
              [0.5, f * 1.08],
              [1.7, f * 0.74],
            ],
            { from: 'ah', to: 'mm', r, a: 0.3, rel: 0.8, air: 0.2 },
          ),
          i * 0.05,
          0.5,
        );
      }
      return o;
    },
  ],
  murmur: [
    0.0813,
    5,
    (r) => {
      const o = buf(1.5);
      let t = 0;
      const f0 = 180 + r() * 190;
      while (t < 1.1) {
        const d = 0.09 + r() * 0.12,
          f = f0 * (0.86 + r() * 0.36);
        mix(
          o,
          say(
            [
              [0, f],
              [d, f * (0.85 + r() * 0.3)],
            ],
            {
              from: ['mm', 'oo', 'ah'][Math.floor(r() * 3)],
              to: ['oo', 'ah'][Math.floor(r() * 2)],
              r,
              size: 1.25,
              a: 0.02,
              rel: 0.04,
            },
          ),
          t,
          0.7 + r() * 0.3,
        );
        t += d + r() * 0.06;
      }
      return o;
    },
  ],
  posset: [
    0.229,
    6,
    (r) => {
      const f = 470 + r() * 210;
      return say(
        [
          [0, f],
          [0.05, f * (1 + r() * 0.3)],
          [0.11, f * (0.9 + r() * 0.3)],
        ],
        { from: 'mm', to: ['oo', 'ah'][Math.floor(r() * 2)], r, size: 1.7, a: 0.012, rel: 0.04, air: 0.05 },
      );
    },
  ],
  urk: [
    0.155,
    6,
    (r) => {
      const f = 105 + r() * 40,
        o = say(
          [
            [0, f * 1.15],
            [0.13, f * (0.8 + r() * 0.25)],
          ],
          { from: 'growl', to: ['ah', 'oo'][Math.floor(r() * 2)], r, rough: 0.22, a: 0.008, rel: 0.05, air: 0.25 },
        );
      breath(o, r, { d: 0.012, f: 1500, q: 2, v: 1 });
      return soft(o, 2.4);
    },
  ],
  giant: [
    0.309,
    2,
    (r) => {
      const o = buf(2.6);
      for (let i = 0; i < 3; i++)
        mix(
          o,
          say(
            [
              [0, 52 + i * 27],
              [0.6, 62 + i * 30],
              [2.3, 38 + i * 19],
            ],
            { from: 'growl', to: 'oo', r, rough: 0.14, a: 0.35, rel: 0.9, air: 0.4 },
          ),
          i * 0.06,
        );
      breath(o, r, { a: 0.4, d: 1.8, f: 150, to: 70, q: 0.6, v: 1.3 });
      return soft(o, 1.8);
    },
  ],
  bell: [
    0.299,
    1,
    () => {
      const o = buf(3.4);
      for (const [k, v, d] of [
        [0.5, 0.3, 3],
        [1, 1, 3],
        [1.19, 0.5, 2.2],
        [1.5, 0.3, 1.8],
        [2, 0.5, 1.5],
        [2.74, 0.25, 1],
        [3.76, 0.13, 0.6],
        [5.1, 0.07, 0.3],
      ]) {
        ring(o, 294 * k, v, d);
        ring(o, 294 * k * 1.003, v * 0.4, d);
      }
      return o;
    },
  ],
  wind: [
    0.191,
    2,
    (r) => {
      const o = buf(4.6);
      breath(o, r, { a: 1.3, d: 2.9, f: 260, to: 760, q: 1.3, v: 1, curve: 1.4 });
      breath(o, r, { at: 0.9, a: 1, d: 2.4, f: 1000, to: 420, q: 2.2, v: 0.5, curve: 1.3 });
      return o;
    },
  ],
  boing: [
    0.219,
    3,
    (r) => {
      const o = buf(0.7),
        f = 190 + r() * 30;
      let p = 0;
      for (let i = 0; i < o.length; i++) {
        const t = i / SR;
        p += (TAU * f * (1 + 0.5 * Math.exp(-t * 6) * Math.sin(TAU * 13 * t)) * (1 + t * 0.5)) / SR;
        o[i] = (Math.sin(p) + 0.3 * Math.sin(2 * p)) * Math.exp(-t * 7);
      }
      return o;
    },
  ],
  plink: [
    0.309,
    4,
    (r) => {
      const o = buf(0.5),
        f = 900 + r() * 500;
      ring(o, f, 1, 0.1);
      ring(o, f * 2.7, 0.3, 0.05);
      let p = 0;
      for (let i = 0; i < o.length; i++) {
        const t = i / SR - 0.05;
        if (t < 0) continue;
        p += (TAU * (500 + 2600 * t)) / SR;
        o[i] += Math.sin(p) * Math.exp(-t * 26) * 0.5;
      }
      breath(o, r, { at: 0.02, d: 0.14, f: 2600, q: 0.7, v: 0.4 });
      return o;
    },
  ],
  door: [
    0.355,
    1,
    (r) => {
      const o = buf(4);
      breath(o, r, { a: 0.3, d: 3, f: 130, to: 85, q: 0.8, v: 1.3, curve: 2 });
      for (let i = 0; i < 26; i++) ring(o, 90 + r() * 260, 0.35 * r(), 0.1, 0.1 + r() * 2.5);
      drop(o, { at: 2.75, f: 120, to: 40, d: 0.5, v: 1 });
      chips(o, r, 20, 0.7, { at: 2.75, f: 900, v: 0.5 });
      return soft(o, 1.4);
    },
  ],
  cork: [
    0.543,
    2,
    (r) => {
      const o = buf(0.5);
      ring(o, 560 + r() * 60, 1, 0.045);
      ring(o, 1180, 0.4, 0.03);
      breath(o, r, { d: 0.02, f: 1400, q: 1.2, v: 0.9 });
      breath(o, r, { at: 0.04, a: 0.03, d: 0.3, f: 3800, to: 6000, q: 0.7, v: 0.3 });
      return o;
    },
  ],
  heap: [
    0.229,
    4,
    (r) => {
      const o = buf(0.5);
      breath(o, r, { a: 0.07, d: 0.25, f: 330, to: 190, q: 0.7, v: 1 });
      chips(o, r, 14, 0.35, { f: 1500, v: 0.35, at: 0.02 });
      return o;
    },
  ],
  brush: [
    0.123,
    4,
    (r) => {
      const o = buf(0.36);
      breath(o, r, { a: 0.07, d: 0.2, f: 1700 + r() * 500, to: 1000, q: 0.6, v: 1 });
      return o;
    },
  ],
  tick: [
    0.285,
    3,
    (r) => {
      const o = buf(0.07);
      ring(o, 1150 + r() * 120, 1, 0.022);
      breath(o, r, { d: 0.006, f: 2600, v: 0.5 });
      return o;
    },
  ],
  press: [0.305, 3, (r) => BAND.tap(Math.floor(r() * 99))], // a fingertip on a button
  step: [
    0.32,
    5,
    (r) => {
      const o = buf(0.45);
      drop(o, { f: 105, to: 42, d: 0.2, edge: 0.3 });
      breath(o, r, { a: 0.008, d: 0.1, f: 270, q: 0.6, v: 1 });
      breath(o, r, { a: 0.006, d: 0.17, f: 430, to: 260, q: 0.9, v: 1.3 });
      knock(o, r, { f: 440, d: 0.08, v: 0.8 });
      chips(o, r, 7, 0.14, { f: 1700, v: 0.22, at: 0.015 });
      return soft(o, 1.4);
    },
  ], // the creature's foot
  patter: [
    0.442,
    6,
    (r) => {
      const o = buf(0.1);
      ring(o, 300 + r() * 90, 0.6, 0.03);
      breath(o, r, { d: 0.022, f: 900 + r() * 300, q: 0.9, v: 0.8 });
      return o;
    },
  ], // fingertips walking
  hop: [
    0.302,
    3,
    (r) => {
      const o = buf(0.3);
      breath(o, r, { a: 0.03, d: 0.12, f: 700, to: 1700, q: 1, v: 0.7 });
      ring(o, 250, 0.4, 0.05);
      return o;
    },
  ],
  shutter: [
    0.556,
    2,
    (r) => {
      const o = buf(0.34);
      mix(o, BAND.snap(Math.floor(r() * 9)), 0, 0.9);
      mix(o, BAND.snap(Math.floor(r() * 9) + 20), 0.11, 0.55);
      return o;
    },
  ], // two snaps of the fingers
  page: [
    0.0977,
    3,
    (r) => {
      const o = buf(0.5);
      breath(o, r, { a: 0.1, d: 0.16, f: 1900, to: 4200, q: 0.6, v: 1 });
      breath(o, r, { at: 0.24, d: 0.05, f: 900, q: 0.8, v: 0.5 });
      return o;
    },
  ],
  // What the islands sound like when nothing is happening.
  bird: [
    0.0569,
    7,
    (r) => {
      const o = buf(0.9),
        n = 2 + Math.floor(r() * 4),
        f = 2100 + r() * 1700,
        way = r() < 0.5;
      let at = 0;
      for (let i = 0; i < n; i++) {
        const d = 0.05 + r() * 0.1,
          b = buf(d),
          g = f * (0.85 + r() * 0.3),
          to = g * (way ? 1.35 : 0.72);
        let p = 0;
        for (let j = 0; j < b.length; j++) {
          const u = j / b.length;
          p += (TAU * g * (to / g) ** (way ? u : Math.sin(u * 3))) / SR;
          b[j] = Math.sin(p) * Math.sin(Math.PI * u);
        }
        mix(o, b, at, 0.6 + r() * 0.4);
        at += d + 0.03 + r() * 0.08;
      }
      return o;
    },
  ],
  gull: [
    0.07,
    3,
    (r) => {
      const o = buf(1.5);
      for (let i = 0; i < 3; i++) {
        const f = 820 + r() * 120;
        mix(
          o,
          say(
            [
              [0, f * 0.8],
              [0.07, f * 1.3],
              [0.36, f * 0.85],
            ],
            { from: 'ah', to: 'oo', r, rough: 0.06, size: 2, a: 0.03, rel: 0.14, air: 0.1 },
          ),
          i * 0.44,
          1 - i * 0.24,
        );
      }
      return o;
    },
  ],
  cricket: [
    0.0582,
    4,
    (r) => {
      const o = buf(1.2),
        f = 4000 + r() * 700,
        n = 3 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) for (let c = 0; c < 4; c++) ring(o, f, 0.7, 0.03, k * 0.28 + c * 0.03);
      return o;
    },
  ],
  frog: [
    0.0989,
    4,
    (r) => {
      const f = 120 + r() * 90,
        o = say(
          [
            [0, f],
            [0.1, f * 1.5],
            [0.24, f * 1.2],
          ],
          { from: 'growl', to: 'oo', r, rough: 0.1, a: 0.01, rel: 0.05 },
        );
      for (let i = 0; i < o.length; i++) o[i] *= 0.4 + 0.6 * Math.max(0, Math.sin((TAU * 41 * i) / SR));
      return o;
    },
  ],
  caw: [
    0.0447,
    4,
    (r) => {
      const o = buf(1),
        f = 420 + r() * 70;
      for (let i = 0; i < 2; i++)
        mix(
          o,
          say(
            [
              [0, f],
              [0.07, f * 1.14],
              [0.3, f * 0.8],
            ],
            { from: 'ah', to: 'growl', r, rough: 0.34, size: 1.5, rel: 0.1, air: 0.5 },
          ),
          i * 0.42,
          1 - i * 0.3,
        );
      return soft(o, 2);
    },
  ],
  crackle: [
    0.101,
    5,
    (r) => {
      const o = buf(1);
      chips(o, r, 12, 0.95, { f: 2100, v: 1, q: 3 });
      return o;
    },
  ],
  drip: [
    0.107,
    5,
    (r) => {
      const o = buf(0.5),
        f = 700 + r() * 900;
      let p = 0;
      for (let i = 0; i < o.length; i++) {
        const t = i / SR;
        p += (TAU * f * (1 + t * 7)) / SR;
        o[i] = Math.sin(p) * Math.exp(-t * 34);
      }
      return o;
    },
  ],
  // New ones go at the end: each sound's dice come from its place in the list.
  set: [
    0.42,
    4,
    (r) => {
      const o = buf(0.3);
      drop(o, { f: 170, to: 84, d: 0.1, v: 0.8, edge: 0.2 });
      knock(o, r, { f: 420, d: 0.045, v: 0.6 });
      breath(o, r, { at: 0.01, a: 0.02, d: 0.13, f: 1500, to: 800, q: 0.6, v: 0.5 });
      return o;
    },
  ], // something put down gently
  root: [
    0.4,
    3,
    (r) => {
      const o = buf(0.75);
      breath(o, r, { a: 0.16, d: 0.2, f: 380, to: 900, q: 0.8, v: 0.8 });
      for (let i = 0; i < 12; i++)
        ring(o, 240 + r() * 420 + i * 16, 0.3 + r() * 0.25, 0.025, 0.02 + i * 0.018 * (0.7 + r()));
      knock(o, r, { at: 0.26, f: 640, d: 0.06, v: 1 });
      drop(o, { at: 0.26, f: 150, to: 70, d: 0.14, v: 0.7, edge: 0.2 });
      chips(o, r, 12, 0.35, { at: 0.28, f: 2000, v: 0.4 });
      return o;
    },
  ], // a tree coming out of the ground
  ice: [
    0.3,
    3,
    (r) => {
      const o = buf(1.5);
      breath(o, r, { a: 0.1, d: 0.5, f: 5200, to: 2400, q: 0.7, v: 0.5 });
      for (let i = 0; i < 22; i++) {
        const u = r();
        ring(o, 1500 + r() * 3200, 0.26 * (1 - u * 0.6), 0.05 + r() * 0.16, 0.05 + 0.8 * u * u);
      }
      chips(o, r, 14, 0.7, { at: 0.06, f: 3200, v: 0.35, q: 4 });
      return o;
    },
  ], // water deciding to be solid
  bloop: [
    0.3,
    3,
    (r) => {
      const o = buf(0.9);
      for (let i = 0; i < 4; i++) {
        const f = 190 + i * 70 + r() * 50,
          at = i * 0.13 + r() * 0.03;
        let p = 0;
        for (let j = Math.floor(at * SR), n = j; j < o.length; j++) {
          const t = (j - n) / SR,
            e = Math.min(1, t * 60) * Math.exp(-t * 13);
          if (e < 0.001 && t > 0.1) break;
          p += (TAU * f * (1 + t * 4.5)) / SR;
          o[j] += (Math.sin(p) + 0.25 * Math.sin(2 * p)) * e * (i === 3 ? 1 : 0.55);
        }
      }
      return o;
    },
  ], // a bubble the size of a house
};
export const CREATURE = new Set(['purr', 'whimper', 'roar', 'hello', 'grunt', 'hum']);
let salt = 0;
for (const k of Object.keys(FX)) FX[k].push((salt += 131));
// One version of one sound, ready to play. bad: 1 for a wicked creature's throat.
export const effect = (name, n = 0, bad = 0) => finish(FX[name][2](dice(FX[name][3] + n * 17 + bad * 7), bad), 0.85);

// Tunes as rewards: [when, who plays, which step of the scale, how long, how loud]. They're always in the island's own key.
const up = (who, steps, gap, d, v, at = 0) => steps.map((s, i) => [at + i * gap, who, s, d, v]);
export const TUNELETS = {
  learned: [
    ...up('thumb', [7, 8, 9, 11, 12], 0.085, 1, 0.8),
    [0.43, 'glass', 14, 0.9, 0.5],
    [0.43, 'snap', null, 0.2, 0.7],
  ], // five fingers, and a snap
  faithful: [
    ...up('string', [7, 8, 9, 11], 0.15, 1.2, 0.9),
    [0.6, 'string', 14, 1.6, 1],
    [0.6, 'thumb', 16, 1.6, 0.7],
    [0.6, 'ah', 7, 1.6, 0.8],
    [0.6, 'ah', 9, 1.6, 0.7],
    [0.6, 'ah', 11, 1.6, 0.7],
    [0.6, 'clap', null, 0.3, 0.9],
    [0.9, 'clap', null, 0.3, 0.7],
    [1.05, 'clap', null, 0.3, 0.9],
  ],
  medal: [
    ...up('thumb', [7, 8, 9, 11, 12, 14, 16], 0.07, 1, 0.8),
    [0.56, 'string', 14, 1.5, 0.9],
    [0.56, 'string', 18, 1.5, 0.7],
    ...up('clap', [null, null, null, null], 0.09, 0.2, 0.8, 0.56),
    [1.1, 'stomp', null, 0.3, 0.8],
  ],
  chime: [...up('glass', [7, 11, 14, 16, 18], 0.13, 0.9, 0.55), ...up('thumb', [14, 18, 21], 0.17, 1, 0.35, 0.2)],
  miracle: [
    ...up('thumb', [7, 9, 11, 12, 14, 16, 18, 19, 21], 0.045, 1, 0.5),
    [0.2, 'oo', 7, 1.2, 0.5],
    [0.2, 'oo', 11, 1.2, 0.45],
  ],
  // Each miracle that has no noise of its own gets its own little tune.
  bounty: [...up('wood', [7, 9, 11, 14, 16, 18], 0.06, 0.5, 0.7), ...up('thumb', [18, 16, 14], 0.1, 0.8, 0.5, 0.42)],
  grove: [
    [0, 'rub', null, 0.3, 0.8],
    ...up('thumb', [0, 4, 7, 9, 11, 14, 16], 0.075, 0.9, 0.55, 0.05),
    [0.5, 'flute', 14, 0.7, 0.45],
  ],
  mending: [
    [0, 'hum', 7, 0.9, 0.6],
    [0.3, 'hum', 9, 0.5, 0.55],
    [0.62, 'hum', 11, 1.3, 0.65],
    ...up('glass', [14, 18, 21], 0.12, 1, 0.35, 0.62),
  ],
  shield: [
    [0, 'bass', 0, 1.2, 0.7],
    [0.04, 'ah', 7, 1.5, 0.45],
    [0.12, 'ah', 11, 1.4, 0.4],
    ...up('glass', [14, 18, 21], 0.05, 1.6, 0.5, 0.2),
  ],
  lamp: [
    [0, 'glass', 14, 1.6, 0.6],
    [0.22, 'glass', 18, 1.6, 0.5],
    [0.1, 'oo', 11, 1.8, 0.5],
    [0.5, 'thumb', 21, 1, 0.4],
  ],
  lost: [
    [0, 'flute', 9, 0.35, 0.6],
    [0.36, 'flute', 8, 0.35, 0.55],
    [0.74, 'oo', 4, 1.3, 0.55],
  ], // somebody has stopped believing
  calm: [
    [0, 'string', 7, 1, 0.5],
    [0.2, 'string', 4, 1, 0.45],
    [0.42, 'hum', 0, 1.4, 0.55],
  ], // the bad weather has gone
  charge: up('glass', [7, 9, 11, 14], 0.06, 0.5, 0.4),
  store: [
    [0, 'wood', 7, 0.5, 0.6],
    [0.08, 'wood', 11, 0.5, 0.7],
  ],
  born: [...up('thumb', [14, 16, 21], 0.12, 1, 0.6), [0.36, 'oo', 14, 0.8, 0.5]],
  ding: [
    [0, 'thumb', 14, 1, 0.7],
    [0.07, 'thumb', 18, 1, 0.6],
  ],
  call: [
    [0, 'flute', 7, 0.18, 0.9],
    [0.2, 'flute', 11, 0.5, 1],
  ], // through cupped hands
  lullaby: [
    [0, 'hum', 11, 0.7, 0.75],
    [0.62, 'hum', 9, 0.7, 0.7],
    [1.24, 'hum', 8, 0.7, 0.66],
    [1.86, 'hum', 7, 1.5, 0.7],
  ], // the tune, coming down
  no: [[0, 'knock', null, 0.2, 0.7]],
  nope: [
    [0, 'wood', 3, 0.3, 0.7],
    [0.13, 'wood', 0, 0.4, 0.8],
  ],
  sprout: [[0, 'thumb', 'any', 0.6, 0.35]],
  ring: [
    [0, 'wood', 4, 0.5, 0.6],
    [0.1, 'wood', 9, 0.5, 0.6],
    [0.24, 'glass', 14, 1.1, 0.4],
  ], // the creature has one more ring
  grown: [
    ...up('wood', [0, 2, 4, 7, 9, 11, 14], 0.075, 0.6, 0.6),
    ...up('glass', [14, 16, 18], 0.13, 1.1, 0.4, 0.5),
    [0.5, 'string', 7, 1.5, 0.6],
    [0.5, 'string', 11, 1.5, 0.5],
  ], // and something has come up because of it
  solved: [
    ...up('string', [0, 2, 4, 7, 9, 11], 0.09, 1.4, 0.7),
    ...up('thumb', [14, 16, 18, 21], 0.1, 1.2, 0.6, 0.5),
    [0.9, 'ah', 7, 1.4, 0.7],
    [0.9, 'ah', 11, 1.4, 0.6],
    [0.9, 'clap', null, 0.3, 0.8],
  ],
  ...Object.fromEntries([0, 2, 4, 7, 9].map((s, i) => [`note${i}`, [[0, 'thumb', s + 7, 1, 1]]])),
};
// The sea, as a loop: two swells that overlap where the ends meet.
export function surf() {
  const r = dice(7),
    N = 12 * SR,
    X = 2 * SR,
    o = new Float32Array(N + X);
  let l = 0,
    l2 = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR,
      u = (t % 6) / 6,
      e = 0.22 + 0.78 * (u < 0.35 ? (u / 0.35) ** 2 : (1 - (u - 0.35) / 0.65) ** 1.6),
      x = r() * 2 - 1;
    l += (x - l) * (0.03 + 0.16 * e);
    l2 += (l - l2) * 0.5;
    o[i] = (l2 * 1.2 + (x - l) * 0.035 * e) * e;
  }
  const out = new Float32Array(N);
  for (let i = 0; i < N; i++) out[i] = i < X ? o[i] * Math.sqrt(i / X) + o[N + i] * Math.sqrt(1 - i / X) : o[i];
  let m = 0;
  for (const v of out) m = Math.max(m, Math.abs(v));
  return out.map((v) => (v / m) * 0.8);
}
