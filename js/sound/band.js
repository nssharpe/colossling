// The instruments. Everything in the band is something a pair of hands can do: thumb piano, plucked string, cupped hands blown like
// a flute, a wet finger on glass, knuckles on wood, humming, claps, snaps and slaps. No recordings and no browser needed here:
// each one is worked out as plain numbers, so the same band plays in the game, in the tests and in tools/listen.mjs.
export const SR = 32000;
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export const TAU = Math.PI * 2,
  dice = (s) => () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
export const buf = (sec) => new Float32Array(Math.ceil(sec * SR));
// A ringing mode: starts at once and dies away. d is how long it takes to fall by 60 dB.
export function ring(out, f, v, d, at = 0, phase = 0) {
  if (f > SR * 0.45) return;
  const w = (TAU * f) / SR,
    k = Math.exp(-6.9 / (d * SR)),
    c = 2 * Math.cos(w) * k,
    k2 = k * k;
  let y1 = (Math.sin(phase - w) * v) / k,
    y2 = (Math.sin(phase - 2 * w) * v) / k2;
  for (let i = Math.floor(at * SR), n = Math.min(out.length, i + Math.ceil(d * 1.2 * SR)); i < n; i++) {
    const y = c * y1 - k2 * y2;
    y2 = y1;
    y1 = y;
    out[i] += y;
  }
}
// Filtered noise that fades. lo and hi are where the sound sits.
export function breath(out, r, { at = 0, d = 0.1, a = 0.001, f = 1000, q = 1, v = 1, to = f, curve = 1 }) {
  let l = 0,
    b = 0;
  const n = Math.ceil((a + d) * SR),
    i0 = Math.floor(at * SR),
    most = 0.95 * (Math.sqrt(1 / (q * q) + 4) - 1 / q); // past this the filter runs away // a state-variable filter, band output
  for (let i = 0; i < n && i0 + i < out.length; i++) {
    const t = i / SR,
      e = t < a ? t / a : Math.exp(-5 * ((t - a) / d) ** curve),
      g = Math.min(most, 2 * Math.sin(Math.PI * Math.min(0.24, (f * (to / f) ** (t / (a + d))) / SR))),
      x = r() * 2 - 1,
      h = x - l - b / q;
    b += g * h;
    l += g * b;
    if (i0 + i >= 0) out[i0 + i] += (b * e * v) / Math.sqrt(q);
  }
}
export const soft = (out, k) => {
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * k) / k;
  return out;
};
// Takes the click off the end, and sets how loud it is.
export function finish(out, peak = 0.8) {
  let m = 1e-9;
  for (const x of out) m = Math.max(m, Math.abs(x));
  const k = peak / m,
    n = Math.min(out.length, 400);
  for (let i = 0; i < out.length; i++) out[i] *= k;
  for (let i = 0; i < n; i++) out[out.length - 1 - i] *= i / n;
  return out;
}
// One cycle of a voice: harmonics shaped by the mouth.
const mouths = new Map();
export function mouth(f, shape) {
  const key = `${Math.round(Math.log2(f) * 6)}${shape}`;
  if (mouths.has(key)) return mouths.get(key);
  const F = {
    mm: [
      [260, 90, 1],
      [1100, 260, 0.07],
    ],
    oo: [
      [330, 110, 1],
      [820, 160, 0.3],
      [2400, 300, 0.03],
    ],
    ah: [
      [680, 150, 1],
      [1150, 180, 0.6],
      [2700, 320, 0.13],
    ],
    growl: [
      [190, 120, 1],
      [640, 200, 0.55],
      [1500, 420, 0.3],
    ],
  }[shape];
  const T = new Float32Array(2049),
    n = Math.min(40, Math.floor(7000 / f));
  for (let h = 1; h <= n; h++) {
    const q = h * f;
    let a = 0;
    for (const [c, w, v] of F) a += v / (1 + ((q - c) / w) ** 2);
    a = (a + 0.03) / h ** 0.9;
    for (let i = 0; i <= 2048; i++) T[i] += a * Math.sin((TAU * h * i) / 2048 + h * h * 0.7);
  }
  let m = 0;
  for (const x of T) m = Math.max(m, Math.abs(x));
  for (let i = 0; i <= 2048; i++) T[i] /= m;
  mouths.set(key, T);
  return T;
}
// Several people on one note, none of them quite together.
function voices(
  m,
  d,
  { shape = 'oo', people = 4, a = 0.22, rel = 0.45, air = 0.05, wob = 11, seed = 1, scoop = 40, loose = 9 } = {},
) {
  const r = dice(seed + m * 31),
    f = hz(m),
    T = mouth(f, shape),
    out = buf(d + rel),
    n = out.length;
  for (let p = 0; p < people; p++) {
    const off = (p - (people - 1) / 2) * loose + (r() - 0.5) * 5,
      sp = 4.6 + r() * 1.3,
      ph0 = r() * 6,
      late = r() * 0.05;
    let ph = r() * 2048;
    const lean = 0.85 + r() * 0.3;
    for (let i = 0; i < n; i++) {
      const t = i / SR - late;
      if (t < 0) continue;
      const e = Math.min(1, t / a) * (t > d ? Math.max(0, 1 - (t - d) / (rel - 0.05)) ** 2 : 1),
        cents = off - scoop * Math.exp(-t * 14) + wob * Math.min(1, t * 1.4) * Math.sin(TAU * sp * t + ph0);
      ph += (f * (1 + cents * 0.000578) * 2048) / SR;
      if (ph >= 2048) ph -= 2048;
      const j = ph | 0;
      out[i] += (T[j] + (T[j + 1] - T[j]) * (ph - j)) * e * lean;
    }
  }
  if (air) breath(out, r, { a, d: d * 1.6, f: Math.min(f * 3, 2600), q: 0.8, v: air * people });
  return finish(out, 0.7);
}
// A plucked string: a burst of noise going round and round a loop, a little duller each time.
function string(
  m,
  {
    d = 2.2,
    bright = 0.5,
    pick = 0.18,
    seed = 1,
    body = [
      [112, 0.22],
      [214, 0.16],
      [410, 0.07],
    ],
  } = {},
) {
  const r = dice(seed + m * 17),
    f = hz(m),
    out = buf(d),
    per = SR / f - (0.5 - bright * 0.4),
    L = Math.floor(per),
    fr = per - L,
    loop = new Float32Array(L + 2),
    c = (1 - fr) / (1 + fr);
  let lp = 0,
    hold = 0;
  for (let i = 0; i < L; i++) {
    lp += (r() * 2 - 1 - lp) * (0.25 + bright * 0.6);
    loop[i] = lp;
  }
  const k = Math.floor(L * pick),
    src = loop.slice();
  for (let i = 0; i < L; i++) loop[i] = src[i] - src[(i + L - k) % L] * 0.85;
  const lose = Math.exp(-6.9 / (d * 0.8 * f));
  let p = 0,
    prev = 0,
    ap = 0,
    x1 = 0;
  for (let i = 0; i < out.length; i++) {
    const x = loop[p],
      y = (x * (0.5 + bright * 0.4) + prev * (0.5 - bright * 0.4)) * lose;
    prev = x;
    ap = c * (y - ap) + x1;
    x1 = y;
    loop[p] = ap;
    out[i] = x;
    if (++p >= L) p = 0;
    hold = x;
  }
  void hold;
  const thump = buf(Math.min(d, 0.3));
  for (const [q, v] of body) ring(thump, q, v, 0.16);
  for (let i = 0; i < thump.length; i++) out[i] += thump[i] * 0.5;
  return finish(out, 0.8);
}

export const BAND = {
  // Metal tongues on a wooden box. The box knocks a little, and the lowest tongues buzz.
  thumb: (m, d, v) => {
    const f = hz(m),
      out = buf(Math.min(2.8, 0.7 + 2.2 * Math.sqrt(300 / f))),
      T = out.length / SR,
      r = dice(m);
    ring(out, f, 1, T * 0.95);
    ring(out, f * 2.003, 0.07, T * 0.5);
    ring(out, f * 5.42, 0.2 * (0.6 + v * 0.7), 0.2);
    ring(out, f * 9.1, 0.07 * v, 0.07);
    ring(out, 176, 0.3, 0.07);
    ring(out, 395, 0.12, 0.05);
    breath(out, r, { d: 0.018, f: 2300, v: 0.5 * v });
    if (f < 330) {
      for (let i = 0; i < out.length; i++) {
        const e = Math.exp(-i / (SR * 0.25));
        out[i] += Math.max(0, out[i] - 0.45) * 0.5 * e;
      }
    }
    return finish(out, 0.8);
  },
  string: (m) => string(m), // nylon, played with a fingertip
  bass: (m) => {
    const out = string(m, { d: 1.7, bright: 0.12, pick: 0.3, body: [[70, 0.3]] }),
      f = hz(m);
    ring(out, f, 0.55, 1.3);
    return finish(soft(out, 1.5), 0.85);
  },
  wood: (m, d, v) => {
    const f = hz(m),
      out = buf(0.9);
    ring(out, f, 1, 0.75);
    ring(out, f * 3.93, 0.24, 0.2);
    ring(out, f * 9.2, 0.1 * v, 0.06);
    breath(out, dice(m), { d: 0.012, f: 1500, v: 0.5 });
    return finish(out, 0.8);
  },
  glass: (m, d) => {
    const f = hz(m),
      rel = 1.2,
      out = buf(d + rel),
      r = dice(m),
      ph = [0, 0, 0, 0],
      P = [
        [1, 1],
        [1.0022, 0.6],
        [2.32, 0.1],
        [4.25, 0.035],
      ].map(([k, v]) => [(TAU * f * k) / SR, v]),
      at = Math.min(0.5, d * 0.5);
    for (let i = 0; i < out.length; i++) {
      const t = i / SR,
        e =
          Math.min(1, t / at) ** 1.5 *
          (t > d ? Math.max(0, 1 - (t - d) / rel) ** 2.2 : 1) *
          (1 + 0.16 * Math.sin(TAU * 5.1 * t) * Math.min(1, t));
      let y = 0;
      for (let j = 0; j < 4; j++) {
        ph[j] += P[j][0];
        y += Math.sin(ph[j]) * P[j][1];
      }
      out[i] = y * e;
    }
    breath(out, r, { a: at, d, f: f * 2, q: 6, v: 0.16 });
    return finish(out, 0.6);
  },
  flute: (m, d) => {
    const f = hz(m),
      rel = 0.16,
      out = buf(d + rel),
      r = dice(m * 7);
    let p = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / SR,
        e = Math.min(1, t / 0.07) * (t > d ? Math.max(0, 1 - (t - d) / rel) : 1),
        c = -55 * Math.exp(-t * 22) + 17 * Math.min(1, Math.max(0, t - 0.18) * 3) * Math.sin(TAU * 5.3 * t);
      p += (TAU * f * (1 + c * 0.000578)) / SR;
      out[i] = (Math.sin(p) + 0.14 * Math.sin(2 * p + 0.6) + 0.05 * Math.sin(3 * p)) * e;
    }
    breath(out, r, { a: 0.05, d: d * 1.5, f, q: 2.2, v: 0.5 });
    breath(out, r, { a: 0.02, d: 0.09, f: f * 2.3, q: 0.8, v: 0.35 });
    return finish(out, 0.72);
  },
  hum: (m, d) => voices(m, d, { shape: 'mm' }),
  oo: (m, d) => voices(m, d),
  ah: (m, d) => voices(m, d, { shape: 'ah', a: 0.14 }),
  growl: (m, d) => soft(voices(m, d, { shape: 'growl', people: 3, loose: 26, wob: 24, air: 0.12 }), 2.2),
  // The creature, humming along. mine is its own voice; minebad is what that voice turns into.
  mine: (m, d) => voices(m, d, { shape: 'mm', people: 1, scoop: 130, wob: 20, air: 0.09, a: 0.12 }),
  minebad: (m, d) => soft(voices(m, d, { shape: 'growl', people: 1, scoop: 160, wob: 28, air: 0.2, a: 0.1 }), 2.4),
  // Hands. Each has a few versions so it's never the same clap twice: m picks which.
  clap: (m) => {
    const out = buf(0.28),
      r = dice(m * 13 + 5),
      f = 1050 + r() * 500;
    for (let i = 0; i < 4; i++)
      breath(out, r, { at: i * (0.007 + r() * 0.006), d: 0.016, f: f * (0.9 + r() * 0.25), q: 1.3, v: 0.8 });
    breath(out, r, { at: 0.03, d: 0.13, f, q: 0.9, v: 0.55 });
    ring(out, 420 + r() * 80, 0.18, 0.05);
    return finish(out);
  },
  snap: (m) => {
    const out = buf(0.16),
      r = dice(m * 29 + 3),
      f = 1900 + r() * 500;
    breath(out, r, { d: 0.02, a: 0.012, f: 3600, q: 1.5, v: 0.16 });
    breath(out, r, { at: 0.016, d: 0.045, f, q: 3.5, v: 1.3 });
    ring(out, f * 0.98, 0.45, 0.045, 0.016);
    ring(out, 760, 0.22, 0.04, 0.016);
    return finish(out);
  },
  palm: (m) => {
    const out = buf(0.4),
      r = dice(m * 41),
      f0 = 104 + r() * 10;
    let p = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / SR;
      p += (TAU * (f0 + 95 * Math.exp(-t * 48))) / SR;
      out[i] = Math.sin(p) * Math.exp(-t * 13);
    }
    breath(out, r, { d: 0.035, f: 520, q: 0.8, v: 0.8 });
    return finish(out, 0.85);
  },
  tap: (m) => {
    const out = buf(0.14),
      r = dice(m * 53);
    ring(out, 690 + r() * 120, 0.6, 0.06);
    ring(out, 1480, 0.2, 0.03);
    breath(out, r, { d: 0.014, f: 2200, v: 0.6 });
    return finish(out, 0.7);
  },
  knock: (m) => {
    const out = buf(0.3),
      r = dice(m * 61),
      k = 0.94 + r() * 0.12;
    for (const [f, v, d] of [
      [310, 1, 0.12],
      [545, 0.5, 0.09],
      [980, 0.24, 0.05],
    ])
      ring(out, f * k, v, d);
    breath(out, r, { d: 0.01, f: 1300, v: 0.9 });
    return finish(out);
  },
  rub: (m) => {
    const out = buf(0.3),
      r = dice(m * 71);
    breath(out, r, { a: 0.09, d: 0.14, f: 2900 + r() * 500, to: 4300, q: 0.7, v: 1 });
    return finish(out, 0.5);
  },
  stomp: (m) => {
    const out = buf(0.6),
      r = dice(m * 83);
    let p = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / SR;
      p += (TAU * (48 + 70 * Math.exp(-t * 30))) / SR;
      out[i] = Math.sin(p) * Math.exp(-t * 8);
    }
    breath(out, r, { d: 0.09, f: 210, q: 0.6, v: 1.1 });
    return finish(soft(out, 1.4), 0.9);
  },
};
// Which ones ring for as long as the note is held. The rest ring as long as they ring.
export const HELD = new Set(['glass', 'flute', 'hum', 'oo', 'ah', 'growl', 'mine', 'minebad']);
export const HANDS = new Set(['clap', 'snap', 'palm', 'tap', 'knock', 'rub', 'stomp']);

// Nobody needs every note of every instrument at every length. Which recording-of-nothing stands in for this one, and how much to
// speed it up: never more than a semitone away, and never shorter than asked for.
const LONG = [0.3, 0.6, 1, 1.7, 2.8, 4.5, 7];
export function pick(i, m, d = 1) {
  if (HANDS.has(i)) return { m0: Math.round(m), d0: 0, rate: 1 };
  const m0 = Math.round(m / 3) * 3;
  return { m0, d0: HELD.has(i) ? (LONG.find((x) => x >= d) ?? 7) : 0, rate: 2 ** ((m - m0) / 12) };
}

// The room the band plays in: a few early echoes off the walls, then a tail that gets duller as it fades. Two sides, slightly different.
export function room(sec = 2.1, dark = 0.5) {
  return [1, 2].map((side) => {
    const r = dice(side * 97),
      out = buf(sec);
    let lp = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / SR,
        k = Math.max(0.05, 0.75 * Math.exp(-t * (1 + dark * 3)));
      lp += (r() * 2 - 1 - lp) * k;
      out[i] = t < 0.012 ? 0 : lp * Math.exp((-t * 6.9) / sec) * (0.5 + 0.5 * Math.min(1, t * 12));
    }
    for (const [t, v] of [
      [0.013, 0.7],
      [0.021, 0.5],
      [0.034, 0.42],
      [0.047, 0.3],
    ])
      out[Math.floor((t + side * 0.0017) * SR)] += v;
    let e = 0;
    for (const x of out) e += x * x;
    const k = 1 / Math.sqrt(e);
    for (let i = 0; i < out.length; i++) out[i] *= k;
    return out;
  });
}
