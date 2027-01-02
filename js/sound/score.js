import { HELD } from './band.js';
// The music, written down. Tunes are steps of a scale, so the same tune turns sunny or grim when the scale under it changes with
// how kind you are. bar() hands out one bar at a time as a list of notes; it knows nothing about browsers.
export const MODES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixo: [0, 2, 4, 5, 7, 9, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  minor: [0, 2, 3, 5, 7, 8, 10],
  phryg: [0, 1, 3, 5, 7, 8, 10],
  dune: [0, 1, 4, 5, 7, 8, 10],
  dusk: [0, 2, 3, 5, 7, 8, 11],
};
// "step:length" in eighth notes, r for a rest, one bar between each pair of |
const read = (s) =>
  s.split('|').map((b) =>
    b
      .trim()
      .split(/\s+/)
      .map((n) => {
        const [d, l] = n.split(':');
        return [d === 'r' ? null : +d, +l];
      }),
  );
// Five notes going up, one for each finger. It opens the game, and turns up everywhere.
export const FIVE = [0, 1, 2, 4, 5];
const THEME = {
  a: read(
    '0:1 1:1 2:1 4:3 5:2 | 4:2 2:4 r:2 | 2:1 4:1 5:1 7:3 6:2 | 4:6 r:2 | 5:2 7:1 5:1 4:2 2:2 | 3:2 4:1 2:1 1:4 | 0:1 1:1 2:1 4:3 1:2 | 0:6 r:2',
  ),
  ca: [0, 0, 5, 4, 3, 1, [0, 4], 0],
  b: read(
    '7:3 6:1 5:4 | 5:1 6:1 5:1 4:1 2:4 | 3:3 4:1 5:4 | 4:6 r:2 | 7:3 8:1 9:4 | 8:1 7:1 5:2 7:4 | 5:2 4:2 2:2 1:2 | 0:6 r:2',
  ),
  cb: [3, 0, 1, 4, 0, 3, [1, 4], 0],
};
// key: the lowest home note. pace: seconds for an eighth note. arp: which notes of the chord the accompaniment picks, step by step.
// hands: what the clappers and tappers do, quiet to loud, 1 to 9 for how hard.
export const TUNES = {
  home: {
    key: 50,
    mode: 'major',
    bad: 'minor',
    pace: 0.29,
    beats: 8,
    ...THEME,
    lead: ['thumb', 'flute', 'string'],
    comp: 'string',
    arp: [0, 2, 3, 2, 4, 2, 3, 2],
    bass: [
      [0, 0],
      [3, 0],
      [4, 2],
      [7, 2],
    ],
    hands: [
      { tap: '3.2.3.2.' },
      { palm: '6...4.2.', snap: '..4...4.' },
      { palm: '7..35...', clap: '..6...6.', snap: '.....3..', tap: '2.2.2.22' },
    ],
  },
  ember: {
    key: 47,
    mode: 'dorian',
    bad: 'phryg',
    pace: 0.34,
    beats: 8,
    lead: ['wood', 'string', 'hum'],
    comp: 'wood',
    arp: [0, 3, 2, 3, 0, 3, 2, 4],
    bass: [
      [0, 0],
      [2, 0],
      [4, 0],
      [6, 2],
    ],
    a: read(
      '0:2 0:1 2:1 4:3 r:1 | 3:2 2:1 1:1 0:4 | 0:2 2:1 4:1 6:3 r:1 | 5:2 4:1 3:1 4:4 | 7:2 6:1 5:1 4:2 2:2 | 3:2 4:1 3:1 2:4 | 2:1 1:1 0:2 -1:2 1:2 | 0:6 r:2',
    ),
    ca: [0, 6, 0, 4, 0, 3, 6, 0],
    hands: [
      { knock: '4...3...' },
      { stomp: '6...5...', knock: '..3..23.' },
      { stomp: '8...7...', clap: '..5...5.', knock: '3.33.33.' },
    ],
  },
  snow: {
    key: 53,
    mode: 'lydian',
    bad: 'minor',
    pace: 0.3,
    beats: 6,
    lead: ['glass', 'thumb', 'flute'],
    comp: 'thumb',
    arp: [0, 2, 3, 4, 3, 2],
    bass: [[0, 0]],
    a: read('4:4 5:1 4:1 | 2:6 | 3:4 4:1 3:1 | 1:6 | 2:2 4:2 7:2 | 6:4 5:2 | 4:2 3:2 1:2 | 0:6'),
    ca: [0, 0, 1, 4, 5, 2, 4, 0],
    hands: [{ tap: '2.....' }, { tap: '3.2.2.', rub: '..3.3.' }, { palm: '5.....', snap: '..3.3.', rub: '.2.2.2' }],
  },
  tide: {
    key: 55,
    mode: 'mixo',
    bad: 'minor',
    pace: 0.2,
    beats: 6,
    lead: ['flute', 'string', 'hum'],
    comp: 'string',
    arp: [0, 2, 3, 2, 3, 4],
    bass: [
      [0, 0],
      [3, 2],
    ],
    a: read(
      '4:2 4:1 5:2 4:1 | 2:2 0:1 0:3 | 1:2 1:1 2:2 3:1 | 1:3 -1:3 | 4:2 4:1 5:2 6:1 | 7:2 6:1 5:3 | 4:2 2:1 3:2 1:1 | 0:5 r:1',
    ),
    ca: [0, 0, 6, 6, 0, 3, 6, 0],
    hands: [
      { tap: '3.23.2' },
      { stomp: '5.....', tap: '..23.2', snap: '...4..' },
      { stomp: '7.....', clap: '...6..', tap: '3.33.3' },
    ],
  },
  sand: {
    key: 52,
    mode: 'dune',
    bad: 'phryg',
    pace: 0.215,
    beats: 7,
    lead: ['string', 'flute', 'thumb'],
    comp: 'string',
    arp: [0, 2, 3, 2, 3, 0, 3],
    bass: [
      [0, 0],
      [3, 2],
      [5, 0],
    ],
    a: read(
      '0:3 2:2 1:2 | 0:5 r:2 | 2:3 3:2 4:2 | 4:5 r:2 | 5:1 4:1 3:1 4:2 3:2 | 2:3 3:1 2:1 1:2 | 1:2 2:1 1:2 -1:2 | 0:5 r:2',
    ),
    ca: [0, 0, 3, 0, 1, 1, 6, 0],
    hands: [
      { palm: '5......', tap: '...3.3.' },
      { palm: '6..4.4.', tap: '.23.3.3' },
      { palm: '8..5.5.', clap: '...5.5.', tap: '.33.3.3' },
    ],
  },
  gloam: {
    key: 49,
    mode: 'dusk',
    bad: 'phryg',
    pace: 0.31,
    beats: 10,
    lead: ['glass', 'hum', 'thumb'],
    comp: 'thumb',
    arp: [0, 2, 3, null, 4, null, 3, 2, 3, null],
    bass: [
      [0, 0],
      [6, 2],
    ],
    a: read(
      '4:4 5:1 4:1 2:4 | 3:4 2:2 1:4 | 2:4 4:2 7:4 | 6:6 r:4 | 7:4 5:2 3:4 | 4:4 2:2 0:4 | 1:2 2:2 1:2 -1:4 | 0:8 r:2',
    ),
    ca: [0, [3, 4], 0, 4, 3, 0, 4, 0],
    hands: [
      { tap: '2.....2...' },
      { knock: '3.....2...', tap: '...2....2.' },
      { palm: '5.....4...', snap: '....3...3.', tap: '..2..2..22' },
    ],
  },
  crown: {
    key: 45,
    mode: 'lydian',
    bad: 'phryg',
    pace: 0.35,
    beats: 8,
    ...THEME,
    lead: ['flute', 'oo', 'glass'],
    comp: 'glass',
    arp: [0, null, 2, null, 3, null, 4, null],
    bass: [
      [0, 0],
      [4, 2],
    ],
    hands: [
      { palm: '4.......' },
      { palm: '6...3...', tap: '..2...2.' },
      { stomp: '7.......', palm: '....5.3.', clap: '....4...' },
    ],
  },
  own: {
    key: 50,
    mode: 'major',
    bad: 'minor',
    pace: 0.25,
    beats: 8,
    lead: ['thumb', 'wood', 'flute'],
    comp: 'wood',
    arp: [0, null, 3, 2, null, 3, 2, null],
    bass: [
      [0, 0],
      [5, 2],
    ],
    a: read(
      '0:1 r:1 0:1 1:1 2:2 r:2 | 2:1 r:1 2:1 4:1 5:2 r:2 | 4:1 5:1 4:1 2:1 1:2 2:2 | 1:4 r:4 | 0:1 r:1 0:1 1:1 2:2 4:2 | 5:2 7:2 5:2 r:2 | 4:1 2:1 1:1 2:1 1:2 -1:2 | 0:4 r:4',
    ),
    ca: [0, 5, 1, 4, 0, 3, 4, 0],
    hands: [
      { snap: '..3...3.' },
      { snap: '..4...4.', tap: '3.2.3.2.' },
      { palm: '6..4..4.', clap: '..5...5.', tap: '2.2.2.2.' },
    ],
  },
};
// Two more that belong to no island. fight: no tune, all hands. deep: the cellar with the Knots in it, patient and a little sly.
const FIGHT = {
  key: 45,
  mode: 'phryg',
  bad: 'phryg',
  pace: 0.165,
  beats: 8,
  arp: [0, 0, 3, 0, 0, 3, 0, 2],
  ca: [0, 0, 1, 0, 0, 0, 1, 6],
  hands: [
    { stomp: '5..4..4.', palm: '4.64.646', clap: '....9...' },
    { stomp: '6..4..5.', palm: '5.65.657', clap: '....9..7', knock: '..7...7.' },
  ],
};
const DEEP = {
  key: 50,
  mode: 'dorian',
  bad: 'phryg',
  pace: 0.27,
  beats: 8,
  arp: [0, null, 3, null, 2, null, 3, 4],
  ca: [0, 0, 3, 3, 0, 0, 4, 3],
  a: read(
    '4:3 r:5 | 2:1 3:1 2:2 r:4 | 5:3 r:5 | 4:1 3:1 1:2 r:4 | 4:3 6:3 r:2 | 7:2 4:2 r:4 | 3:1 2:1 1:2 r:4 | 0:4 r:4',
  ),
};

// Asleep, inside its head. The five notes again, only coming down instead of going up.
const DREAM = {
  key: 50,
  mode: 'lydian',
  bad: 'dusk',
  pace: 0.37,
  beats: 6,
  arp: [0, null, 3, null, 2, 4],
  ca: [0, 1, 5, 0, 3, 4, 1, 0],
  a: read('5:2 4:2 2:2 | 1:4 r:2 | 0:2 1:2 4:2 | 2:6 | 5:2 4:2 7:2 | 6:4 r:2 | 4:2 2:2 1:2 | 0:6'),
};

export const LEVEL = {
  thumb: 0.5,
  string: 0.42,
  bass: 0.5,
  wood: 0.42,
  glass: 0.2,
  flute: 0.3,
  hum: 0.2,
  oo: 0.2,
  ah: 0.2,
  growl: 0.26,
  mine: 0.3,
  minebad: 0.26,
  clap: 0.42,
  snap: 0.3,
  palm: 0.55,
  tap: 0.26,
  knock: 0.34,
  rub: 0.16,
  stomp: 0.6,
};
export const SIDE = {
  thumb: -0.12,
  string: 0.28,
  bass: 0,
  wood: -0.34,
  glass: 0.36,
  flute: 0.14,
  hum: -0.24,
  oo: 0.22,
  ah: 0,
  growl: 0,
  mine: 0.05,
  minebad: 0.05,
  clap: 0.42,
  snap: -0.46,
  palm: -0.08,
  tap: 0.5,
  knock: -0.4,
  rub: 0.55,
  stomp: 0,
};
// Evens the islands out, so sailing somewhere new never makes anybody reach for the volume.
const TRIM = {
  home: 0.84,
  ember: 1.17,
  snow: 0.8,
  tide: 1.03,
  sand: 0.82,
  gloam: 1.3,
  crown: 0.94,
  own: 0.88,
  deep: 1.28,
  dream: 1.2,
  fight: 1,
  room: 1.3,
  title: 1.5,
};
export const fresh = () => ({ n: 0, part: 0, bar: 0, round: 0, was: '', note: 0 });

// What kind of music this moment wants. mood is filled in by the game, every frame.
// Indoors comes first: the island is paused while you're in there, so a giant or a silence outside would never end.
export const kindOf = (m) =>
  m.compose
    ? 'hush'
    : m.place === 'knots'
      ? 'deep'
      : m.place === 'dream'
        ? 'dream'
        : m.place === 'room' || m.place === 'title'
          ? 'box'
          : m.quiet > 0.5
            ? 'hush'
            : m.fight || m.giant
              ? 'fight'
              : 'isle';
// The key and scale you're hearing, for anything that plays along with it.
export const keyOf = (m) => {
  const T =
    m.place === 'knots' ? DEEP : m.place === 'dream' ? DREAM : m.place ? TUNES.home : TUNES[m.isle] || TUNES.home;
  return { key: T.key, scale: MODES[m.align < -0.35 ? T.bad : T.mode] };
};
// How one visit goes: a quiet opening, the tune, the tune with company, everybody, and then a good long rest so it never nags.
const PARTS = [
  { n: 4, play: 'open', hands: 0 },
  { n: 8, play: 'a', hands: 1, lead: 0 },
  { n: 8, play: 'b', hands: 2, lead: 1, pair: true },
  { n: 8, play: 'a', hands: 3, lead: 2, pad: true, all: true },
  { n: 4, play: 'open', hands: 1, pad: true },
  { n: 6, play: 'rest' },
];

export function bar(st, mood = {}, r = Math.random) {
  const kind = kindOf(mood);
  if (kind !== st.was) {
    st.was = kind;
    st.part = kind === 'isle' ? 1 : 0;
    st.bar = 0;
  } // a new place starts its own music at once
  if (mood.premiere && kind === 'isle') {
    mood.premiere = false;
    st.round = 2;
    st.part = 2;
    st.bar = 0;
  } // you've just made up a tune, so that comes first
  const T =
      kind === 'fight'
        ? FIGHT
        : kind === 'deep'
          ? DEEP
          : kind === 'dream'
            ? DREAM
            : kind === 'box'
              ? TUNES.home
              : TUNES[mood.isle] || TUNES.home,
    align = mood.align || 0,
    grim = align < -0.35,
    sunny = align > 0.35,
    night = mood.night && kind === 'isle',
    out = [];
  const scale = MODES[grim ? T.bad : T.mode],
    key = T.key,
    L = T.beats,
    pace =
      T.pace *
      (night ? 1.22 : 1) *
      (kind === 'box' ? 1.12 : 1) *
      (kind === 'fight' ? 1.1 - 0.18 * Math.min(1, mood.heat || 0) : 1);
  const trim = TRIM[kind === 'box' ? mood.place : kind === 'isle' ? mood.isle : kind] || 1,
    at = (d) => key + scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7),
    P = kind === 'isle' ? PARTS[st.part] : null,
    b = st.bar;
  const add = (t, i, m, len, v, o = {}) =>
    out.push({
      t: Math.max(0, t + (r() - 0.5) * 0.045),
      i,
      m,
      d: Math.max(0.15, len * pace * (o.hold ?? 0.94)),
      v: LEVEL[i] * v * trim * (0.9 + r() * 0.2),
      p: SIDE[i] + (o.p || 0),
    });
  const mineT = st.round % 3 === 2 && mood.tune?.length > 2,
    tuneOf = () => (mineT && P?.play === 'b' ? null : P?.play === 'b' && T.b ? [T.b, T.cb] : [T.a, T.ca]),
    line = tuneOf() || [T.a, T.ca],
    chords = [line[1][b % 8]].flat(),
    chordAt = (s) => chords[s * 2 >= L && chords[1] !== undefined ? 1 : 0];
  const tones = (c) => [c, c + 2, c + 4, c + 7, c + 9];
  const comp = (i, v, up = 7) =>
    T.arp.forEach((a, s) => {
      if (a !== null && r() < 0.94)
        add(s, i, at(tones(chordAt(s))[a] + up), 1.6, v * (s === 0 ? 1.1 : s % 2 ? 0.74 : 0.9));
    });
  const low = (v) =>
    T.bass?.forEach(([s, a], n) => {
      const c = chordAt(s);
      let m = at(a === 2 ? c + 4 : c);
      while (m > 50) m -= 12;
      while (m < 36) m += 12;
      add(s, 'bass', m, (T.bass[n + 1]?.[0] ?? L) - s, v * (s ? 0.75 : 1));
    });
  const pad = (i, v) => {
    const c = chordAt(0);
    for (const [k, q] of [0, 2, 4].entries()) {
      let m = at(c + q);
      while (m > 67) m -= 12;
      while (m < 55) m += 12;
      add(0, i, m, L, v * (k ? 0.85 : 1), { p: (k - 1) * 0.3, hold: 0.98 });
    }
  };
  const clap = (set, v) => {
    if (set)
      for (const [i, s] of Object.entries(set))
        for (let n = 0; n < L; n++) {
          const h = +s[n];
          if (h && r() < 0.97) add(n, i, Math.floor(r() * 4), 0.4, (v * h) / 9);
        }
  };
  // The tune itself. pair: a second player a third below, on a note that fits the chord.
  const sing = (i, notes, v, { up = 7, pair, mine } = {}) => {
    let s = 0;
    for (const [d, len] of notes) {
      if (d !== null) {
        const long = HELD.has(i);
        add(s, i, at(d + up), long ? len : Math.max(len, 1.5), v * (s === 0 ? 1.08 : s % 2 ? 0.88 : 0.97));
        if (pair) {
          const c = chordAt(s),
            q = [d - 2, d - 3, d - 4].find((x) => [0, 2, 4].includes((((x - c) % 7) + 7) % 7)) ?? d - 2;
          add(s + 0.03, pair, at(q + up), long ? len : 1.5, v * 0.5, { p: 0.3 });
        }
        if (mine && len >= 3)
          add(s + 0.1, mood.creature < -0.35 ? 'minebad' : 'mine', at(d + up) - (mood.size > 2.2 ? 12 : 0), len, 0.9);
      }
      s += len;
    }
  };

  if (kind === 'hush') {
    /* somebody has taken the sound away */
  } else if (kind === 'fight') {
    const big = mood.heat > 0.5 || mood.giant;
    clap(T.hands[big ? 1 : 0], 0.9);
    T.arp.forEach((a, s) => {
      let m = at(tones(chordAt(s))[a]);
      while (m > 50) m -= 12;
      add(s, 'bass', m, 1, s % 3 === 0 ? 0.6 : 0.4);
      add(s, 'string', m + 12, 1, s % 3 === 0 ? 0.7 : 0.45);
    });
    if (b % 4 === 3) [0, 1, 2, 4, 5].forEach((d, n) => add(n * 0.5 + 4, sunny ? 'string' : 'wood', at(d + 14), 1, 0.8));
    if (b % 2 === 0) add(0, 'growl', at(chordAt(0)) + 12, L, grim || mood.giant ? 0.8 : 0.45);
  } else if (kind === 'deep') {
    const more = Math.min(4, mood.undone || 0);
    comp('string', 0.5);
    if (b % 2 === 0) add(0, 'bass', at(chordAt(0)) - 12, L, 0.7);
    clap({ tap: '2...2.2.' }, 0.8);
    if (b % 16 < 8 || more > 1) sing(b % 16 < 8 ? 'thumb' : 'glass', T.a[b % 8], 0.72);
    if (more > 0) clap({ snap: '....3...' }, 0.9);
    if (more > 2) pad('hum', 0.5);
  } else if (kind === 'dream') {
    const B = b % 24;
    comp('glass', 0.5, 7);
    if (b % 2 === 0) add(0, 'bass', at(chordAt(0)) - 12, L * 2, 0.5);
    pad(grim ? 'growl' : B < 12 ? 'hum' : 'oo', 0.5);
    if (B >= 2 && B < 18) sing(B < 10 ? 'thumb' : 'flute', T.a[(B - 2) % 8], 0.72, { up: 7 });
    if (B % 8 === 7) [5, 4, 2, 1, 0].forEach((d, n) => add(n * 0.5 + 3, 'glass', at(d + 21), 1, 0.34));
  } else if (kind === 'box') {
    const B = b % 24;
    comp('thumb', 0.34);
    if (B < 16) sing('thumb', (B < 8 ? T.a : T.b)[B % 8], 0.8, { up: 14 });
    if (B >= 8) pad(grim ? 'growl' : 'hum', 0.5);
    if (mood.place === 'title' && B < 8) low(0.5);
  } else if (P.play === 'rest') {
    if (r() < 0.3)
      add(Math.floor(r() * L), night ? 'glass' : T.lead[0], at([0, 2, 4, 7][Math.floor(r() * 4)] + 7), 3, 0.35);
  } else {
    const lead = T.lead[((P.lead ?? 0) + st.round) % 3],
      loud = night ? 0.72 : 1,
      hands = night ? Math.min(1, P.hands) : Math.max(0, P.hands + (sunny ? 0 : -0) - (grim ? 1 : 0)),
      voiceOf = grim && lead === 'hum' ? 'growl' : night && lead === 'string' ? 'thumb' : lead;
    comp(
      night && T.comp === 'string' ? 'thumb' : T.comp,
      (P.play === 'open' ? 0.62 : 0.36) * loud,
      lead === T.comp ? 0 : 7,
    );
    if (!(night && P.play === 'open')) low((grim ? 0.95 : 0.8) * loud);
    if (hands) clap(T.hands[hands - 1], (sunny ? 0.95 : 0.8) * loud);
    if (grim) clap({ knock: L === 7 ? '5...4..' : '5.....4...'.slice(0, L) }, 0.8);
    if (P.pad) pad(grim ? 'growl' : P.all && sunny && !night ? 'ah' : 'hum', 0.42 * loud);
    if (mood.storm > 0.5) {
      clap({ stomp: '6.........'.slice(0, L), palm: '...3.3....'.slice(0, L) }, 0.9);
      if (b % 2 === 0) add(0, 'growl', at(0), L * 2, 0.5);
    }
    if (P.play !== 'open') {
      const notes = mineT && P.play === 'b' ? yours(mood.tune, b % 8, L) : line[0][b % 8];
      sing(voiceOf, notes, 1.25 * loud, {
        pair: P.pair || P.all ? (voiceOf === 'glass' ? 'thumb' : voiceOf === 'hum' ? 'oo' : voiceOf) : null,
        mine: (P.all || (mineT && P.play === 'b')) && mood.size > 0,
      });
    }
  }
  const more = { notes: out, beats: L, pace, kind, key, scale };
  st.bar++;
  st.n++;
  if (P && st.bar >= P.n) {
    st.bar = 0;
    st.part++;
    if (st.part >= PARTS.length) {
      st.part = 0;
      st.round++;
    }
  }
  return more;
}
// A tune somebody made up on the thumb piano, [[step, length], ...], cut into bars.
export function yours(tune, b, L) {
  const out = [];
  let t = 0;
  const from = b * L,
    to = from + L;
  let total = tune.reduce((a, n) => a + n[1], 0);
  total = Math.max(L, Math.ceil(total / L) * L);
  const a0 = from % total;
  for (const [d, l] of tune) {
    const s = Math.max(t, a0),
      e = Math.min(t + l, a0 + L);
    if (e > s) {
      if (out.length === 0 && s > a0) out.push([null, s - a0]);
      out.push([t >= a0 ? d : null, e - s]);
    }
    t += l;
  }
  const got = out.reduce((a, n) => a + n[1], 0);
  void to;
  if (got < L) out.push([null, L - got]);
  return out;
}
// For checking: every tune fills its bars.
export const allLines = () =>
  [...Object.entries(TUNES), ['deep', DEEP]].flatMap(([k, T]) =>
    [['a', T.a, T.beats, T.ca], ...(T.b ? [['b', T.b, T.beats, T.cb]] : [])].map(([n, l, L, c]) => ({
      name: `${k} ${n}`,
      line: l,
      beats: L,
      chords: c,
      hands: T.hands || [],
      arp: T.arp,
    })),
  );
