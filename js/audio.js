// Plays everything you hear. The sounds themselves are worked out in js/sound/: band.js has the instruments, score.js the tunes,
// effects.js everything else. There are no recordings. This file asks a worker for sounds before they're needed and puts them in place.
import { clamp } from './util.js';
import { SR, HELD, HANDS, pick } from './sound/band.js';
import { FX, TUNELETS, CREATURE } from './sound/effects.js';
import { bar, fresh, kindOf, keyOf, LEVEL, SIDE } from './sound/score.js';
import { make } from './sound/maker.js';

// What's going on, filled in by the game. place: '', 'title', 'room', 'knots' or 'dream'. sea, high: how near the shore and how far up you are. folk: villagers close by.
export const mood = {
  align: 0,
  creature: 0,
  size: 1,
  species: '',
  night: false,
  on: true,
  music: true,
  isle: 'home',
  place: 'title',
  storm: 0,
  giant: 0,
  quiet: 0,
  fight: 0,
  heat: 0,
  undone: 0,
  tune: null,
  sea: 0,
  high: 0,
  folk: 0,
};
let ctx = null,
  out = null,
  fxBus = null,
  musicBus = null,
  duckBus = null,
  echo = null,
  echoFx = null,
  surf = null,
  wind = null,
  spot = null;
const sides = new Map(),
  LOUD = 0.9,
  TUNE = 0.44;
// The player's own sliders, 0 to 1, for everything and for the music. Squared, because ears count loudness that way.
let vol = 1,
  mvol = 1;
const loudest = () => (mood.on ? LOUD * vol * vol : 0),
  tunes = () => (mood.music ? TUNE * mvol * mvol : 0);

// ---- asking for sounds
const kept = new Map(),
  asked = new Map();
let worker = null,
  busy = 0,
  broken = false,
  idle = 0;
const key = (j) => j.join(',');
/* global __SOUNDS__ */
function start() {
  // the packed game carries the worker inside itself; otherwise it's a file like any other
  if (worker || broken || typeof Worker === 'undefined') return;
  const sad = () => {
    broken = true;
    worker?.terminate?.();
    worker = null;
    busy = 0;
    for (const a of asked.values()) a.sent = false;
    next();
  };
  try {
    worker =
      typeof __SOUNDS__ === 'string'
        ? new Worker(URL.createObjectURL(new Blob([__SOUNDS__], { type: 'text/javascript' })))
        : new Worker(new URL('./sound/worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      idle = 0;
      busy--;
      got(data.key, data.parts);
    };
    worker.onerror = worker.giveUp = sad;
  } catch {
    sad();
  }
}
function got(k, parts) {
  if (!parts) return next();
  /* that one can't be made, and it stays marked as asked, so nobody asks again */ const b = ctx.createBuffer(
    parts.length,
    parts[0].length,
    SR,
  );
  parts.forEach((p, i) => b.copyToChannel(p, i));
  kept.set(k, b);
  const a = asked.get(k);
  asked.delete(k);
  a?.then.forEach((f) => f(b));
  next();
}
// hurry: how many seconds until it's needed. then: what to do once it's here.
function want(job, hurry = 99, then) {
  const k = key(job),
    b = kept.get(k);
  if (b) {
    then?.(b);
    return b;
  }
  let a = asked.get(k);
  if (!a) asked.set(k, (a = { job, by: Infinity, then: [], sent: false }));
  a.by = Math.min(a.by, now() + hurry);
  if (then) a.then.push(then);
  next();
  return null;
}
function next() {
  if (!ctx || busy >= (worker ? 2 : 1)) return;
  let best = null;
  for (const [k, a] of asked) if (!a.sent && (!best || a.by < best[1].by)) best = [k, a];
  if (!best) return;
  best[1].sent = true;
  if (!busy) idle = 0;
  busy++;
  if (worker) {
    worker.postMessage({ key: best[0], job: best[1].job });
    next();
  } else
    setTimeout(() => {
      let parts = null;
      try {
        parts = make(best[1].job);
      } catch {
        /* one sound less */
      }
      busy--;
      got(best[0], parts);
    }, 25); // no worker here: one at a time, between frames
}
const now = () => (ctx ? ctx.currentTime : 0),
  ready = () => ctx && mood.on && ctx.state === 'running';

export function wake() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC({ latencyHint: 'interactive' });
  start();
  const g = (v, ...to) => {
    const n = ctx.createGain();
    n.gain.value = v;
    to.forEach((t) => n.connect(t));
    return n;
  };
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -10;
  limit.knee.value = 8;
  limit.ratio.value = 8;
  limit.attack.value = 0.003;
  limit.release.value = 0.18;
  limit.connect(ctx.destination);
  out = g(loudest(), limit);
  const hall = ctx.createConvolver();
  hall.normalize = false;
  hall.connect(g(0.34, out));
  want(['room'], 0, (b) => {
    const r = ctx.createBuffer(2, b.length, ctx.sampleRate === SR ? SR : ctx.sampleRate);
    stretch(b, r);
    hall.buffer = r;
  });
  echo = g(0.85, hall);
  echoFx = g(0.16, hall);
  duckBus = g(1, out, echo);
  musicBus = g(tunes(), duckBus);
  fxBus = g(1, out, echoFx);
  for (const n of ORDER) want(['f', n, 0, 0], 20 + ORDER.indexOf(n) * 0.1);
  for (const [n, f] of Object.entries(FX))
    for (let i = ORDER.includes(n) ? 1 : 0; i < f[1]; i++)
      want(['f', n, i, 0], 40 + i * 20 + (f[2] === FX.rain[2] ? 9 : 0));
  want(['surf'], 6, (b) => {
    const go = (rate, pan, at) => {
      const s = ctx.createBufferSource(),
        p = ctx.createStereoPanner();
      s.buffer = b;
      s.loop = true;
      s.playbackRate.value = rate;
      p.pan.value = pan;
      s.connect(p);
      p.connect(surf);
      s.start(0, at);
    };
    surf = g(0, out);
    go(1, -0.6, 0);
    go(0.87, 0.6, 5);
  });
  setInterval(conduct, 110);
}
// The room was worked out at the band's own rate, and a convolver wants the speaker's.
function stretch(a, b) {
  const k = a.sampleRate / b.sampleRate,
    e = Math.sqrt(k);
  const n = Math.min(b.length, Math.floor(a.length / k));
  for (let c = 0; c < 2; c++) {
    const x = a.getChannelData(c),
      y = b.getChannelData(c);
    for (let i = 0; i < n; i++) {
      const p = i * k,
        j = p | 0;
      y[i] = (x[j] + ((x[j + 1] ?? 0) - x[j]) * (p - j)) * e;
    }
  }
}
const ORDER = [
  'tick',
  'press',
  'grab',
  'whoosh',
  'thud',
  'yelp',
  'hello',
  'step',
  'page',
  'posset',
  'urk',
  'crash',
  'timber',
  'splash',
  'purr',
  'whimper',
  'giggle',
  'murmur',
  'gulp',
  'bird',
  'cheer',
  'roar',
];
export function setSound(on) {
  mood.on = on;
  if (out) out.gain.setTargetAtTime(loudest(), ctx.currentTime, 0.05);
}
export function setVolume(all, music) {
  vol = all;
  mvol = music;
  if (out) out.gain.setTargetAtTime(loudest(), ctx.currentTime, 0.05);
  if (musicBus) musicBus.gain.setTargetAtTime(tunes(), ctx.currentTime, 0.1);
}
export function setMusic(on) {
  mood.music = on;
  if (musicBus) musicBus.gain.setTargetAtTime(tunes(), ctx.currentTime, 0.2);
  if (!on) plan.length = 0;
}
export function hush(quiet) {
  if (ctx) quiet ? ctx.suspend() : ctx.resume();
}
// Where a spot in the world is from here: (x, z) => { pan, d }. The game sets it, because the game has the camera.
export function setEar(f) {
  spot = f;
}
function side(p) {
  const k = Math.round(clamp(p, -0.9, 0.9) * 5);
  if (!sides.has(k)) {
    const a = ctx.createStereoPanner(),
      b = ctx.createStereoPanner();
    a.pan.value = b.pan.value = k / 5;
    a.connect(musicBus);
    b.connect(fxBus);
    sides.set(k, [a, b]);
  }
  return sides.get(k);
}
// The music steps back while somebody is talking, or something big is happening.
let dip = { to: 1, end: 0 };
function duck(to, sec) {
  const t = now(),
    p = duckBus.gain,
    on = t < dip.end;
  dip = { to: on ? Math.min(dip.to, to) : to, end: Math.max(on ? dip.end : 0, t + sec) };
  p.cancelScheduledValues(t);
  p.setTargetAtTime(dip.to, t, 0.08);
  p.setTargetAtTime(1, dip.end, 0.5);
} // a short one never cuts a long one off

// ---- notes
const jobOf = (n) => {
  const q = pick(n.i, n.m, n.d);
  return ['n', n.i, q.m0, q.d0];
};
function sound(n, t, tune) {
  const q = pick(n.i, n.m, n.d);
  let b = kept.get(key(['n', n.i, q.m0, q.d0])),
    rate = q.rate;
  if (!b) {
    want(['n', n.i, q.m0, q.d0], Math.max(0, t - now()));
    let far = 6;
    for (const [k, v] of kept) {
      const [a, i, m, d] = k.split(',');
      if (a === 'n' && i === n.i && +d >= q.d0 && Math.abs(m - n.m) < far && !HANDS.has(i)) {
        far = Math.abs(m - n.m);
        b = v;
        rate = 2 ** ((n.m - m) / 12);
      }
    }
    if (!b) return null;
  }
  const s = ctx.createBufferSource(),
    g = ctx.createGain();
  s.buffer = b;
  s.playbackRate.value = rate;
  g.gain.value = n.v;
  if (HELD.has(n.i)) {
    g.gain.setValueAtTime(n.v, t + n.d);
    g.gain.setTargetAtTime(0, t + n.d, 0.12);
  }
  s.connect(g);
  g.connect(side(n.p)[tune ? 0 : 1]);
  s.start(t);
  if (HELD.has(n.i)) s.stop(t + n.d + 0.9);
  return g;
}
const plan = [];
let st = fresh(),
  at = 0,
  held = 0,
  was = '',
  live = [],
  beat = 0;
const scaleNow = () => keyOf(mood);
function conduct() {
  const real = performance.now();
  if (worker && busy) {
    idle += Math.min(250, real - beat);
    if (idle > 10000) worker.giveUp();
  }
  beat = real; // the worker has gone quiet, so do without it
  if (!ready()) return;
  air();
  if (!mood.music) return;
  const t = now(),
    kind = kindOf(mood) + (kindOf(mood) === 'isle' ? mood.isle : '');
  if (kind !== was) {
    was = kind;
    st.was = '';
    plan.length = 0;
    for (const g of live) {
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(0, t, 0.15);
    }
    live = [];
    at = t + 0.25;
    held = 0;
  }
  while (plan.length < 2) {
    const b = bar(st, mood);
    plan.push(b);
    for (const n of b.notes) want(jobOf(n), Math.max(0, at - t) + (plan.length - 1) * b.beats * b.pace + n.t * b.pace);
  }
  if (t < at - 0.3) return;
  const b = plan[0];
  if (at < t) at = t + 0.06;
  if (held < 30 && b.notes.some((n) => !kept.has(key(jobOf(n))))) {
    held++;
    if (held < 30) {
      at = t + 0.2;
      return;
    }
  } // the first bar waits for its notes, but not for long
  held = 99;
  plan.shift();
  live = [];
  for (const n of b.notes) {
    const g = sound(n, at + n.t * b.pace, true);
    if (g) live.push(g);
  }
  at += b.beats * b.pace;
}

// ---- effects
const THROAT = { brambuck: 0.9, puddlefin: 1.16, owlmoth: 1.3, kettleback: 0.78, drowsel: 0.84, gloamhare: 1.42 },
  last = {};
let going = 0;
// Big creatures have deep voices.
const throat = (c) => clamp(((THROAT[c.species] || 1) * 1.35) / (c.size || 1) ** 0.45, 0.42, 1.8);
// o: { x, z } somewhere in the world, v louder or softer, rate higher or lower, when to start. as: whose voice it is, if it isn't your creature's.
const falloff = (d) => Math.min(1, (34 / Math.max(1, d)) ** 0.9);
export function play(name, o = {}) {
  if (!ready()) return;
  const t = now(),
    here = o.x !== undefined && spot ? spot(o.x, o.z) : null,
    loud = (o.v ?? 1) * (here ? falloff(here.d) : 1),
    L = last[name];
  if (!o.when && L && t - L.t < 0.07 && loud < L.loud * 1.6) return;
  last[name] = { t, loud }; // one at a time, unless this one is a good deal closer
  if (TUNELETS[name]) return reward(name, o, loud, here ? clamp(here.pan, -0.85, 0.85) * 0.7 : 0);
  const F = FX[name];
  if (!F || going > 26) return;
  const who = CREATURE.has(name) ? o.as || mood : null,
    bad = who?.creature < -0.35 ? 1 : 0,
    set = [];
  for (let i = 0; i < F[1]; i++) {
    const b = kept.get(key(['f', name, i, bad]));
    if (b) set.push(b);
  }
  const go = (b) => {
    const s = ctx.createBufferSource(),
      g = ctx.createGain();
    s.buffer = b;
    s.playbackRate.value = (o.rate || 1) * (who ? throat(who) : 1) * (0.95 + Math.random() * 0.1);
    let v = F[0] * loud * (0.9 + Math.random() * 0.2),
      end = g;
    s.connect(g);
    if (here) {
      const { pan, d } = here,
        p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -0.85, 0.85);
      if (d > 45) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = clamp(16000 * (45 / d) ** 2, 700, 16000);
        g.connect(f);
        end = f;
      }
      end.connect(p);
      end = p;
    }
    if (v < 0.004) return;
    g.gain.value = v;
    end.connect(fxBus);
    going++;
    s.onended = () => {
      going--;
      end.disconnect();
    };
    s.start(Math.max(now(), o.when || 0));
  };
  for (let i = 0; i < F[1]; i++) if (bad) want(['f', name, i, 1], 5 + i);
  if (set.length) go(set[Math.floor(Math.random() * set.length)]);
  else
    want(['f', name, 0, bad], 0, (b) => {
      if (now() - t < 0.3) go(b);
    });
}
const BIG = { faithful: 2.6, medal: 1.8, solved: 2.4, learned: 1 };
function reward(name, o, loud, pan) {
  const H = scaleNow(),
    t = Math.max(now() + 0.01, o.when || 0),
    any = [7, 9, 11, 12, 14, 16];
  if (BIG[name]) duck(0.35, BIG[name]);
  for (const [dt, i, s, d, v] of TUNELETS[name]) {
    const k = s === 'any' ? any[Math.floor(Math.random() * 6)] + 7 * (Math.random() < 0.4) : s;
    note(i, k, t + dt, d, v * loud * (name.startsWith('note') ? 1.3 : 0.95), H, pan);
  }
}
function note(i, step, t, d, v, H = scaleNow(), pan = 0) {
  const m =
      step === null ? Math.floor(Math.random() * 4) : H.key + H.scale[((step % 7) + 7) % 7] + 12 * Math.floor(step / 7),
    n = { i, m, d, v: LEVEL[i] * v * 1.25, p: SIDE[i] * 0.6 + pan };
  if (kept.has(key(jobOf(n)))) return sound(n, t);
  const late = now();
  want(jobOf(n), 0, () => {
    const q = now();
    if (q < t + 0.12 || q - late < 0.25) sound(n, Math.max(q, t));
  });
  return null;
}
// A finger on the thumb piano, or a friend joining in. step: which note of the island's scale.
export function pluck(step, { i = 'thumb', d = 1, v = 1, when = 0 } = {}) {
  if (ready()) note(i, step, Math.max(now(), when), d, v);
}
export const clock = () => now();

// What a giant has to say for itself: six phrases, hummed very low, with the tongues of the thumb piano picking out the tune.
const SONG = [
  [0, 2, 4, 7, 4],
  [7, 5, 4, 2, 4],
  [4, 7, 9, 7, 5],
  [5, 4, 2, 1, 2],
  [0, 4, 7, 9, 11],
  [11, 9, 7, 4, 7],
];
export function sing(lines) {
  if (!ready()) return;
  const H = scaleNow();
  duck(0.2, Math.min(lines, 6) * 2.3 + 0.5);
  let t = now() + 0.15;
  for (let i = 0; i < Math.min(lines, 6); i++) {
    SONG[i].forEach((s, k) => {
      const d = k === 4 ? 1.1 : 0.42;
      note('oo', s, t + k * 0.38, d, 1.5, H);
      note('hum', s - 7, t + k * 0.38, d, 1.6, H);
      note('thumb', s + 7, t + k * 0.38, 1, 0.5, H);
    });
    t += 2.3;
  }
}
// Posset burbles in quick, high glides. Urk grumbles low. The longer the line, the more of it.
export function babble(who, length) {
  if (!ready()) return;
  const n = clamp(Math.round(length / 13), 2, 7);
  let t = now() + 0.02;
  duck(0.5, n * 0.14 + 0.5);
  for (let i = 0; i < n; i++) {
    play(who === 'p' ? 'posset' : 'urk', {
      when: t,
      rate: i === n - 1 ? (who === 'p' ? 1.22 : 0.84) : 0.92 + Math.random() * 0.22,
      v: 0.8 + Math.random() * 0.3,
    });
    t += who === 'p' ? 0.1 + Math.random() * 0.05 : 0.14 + Math.random() * 0.06;
  }
}

// ---- the island when nothing is happening: how many of each a minute, by day and by night
const AIR = {
  home: [
    { bird: 17, gull: 2 },
    { cricket: 26, frog: 4 },
  ],
  ember: [
    { crackle: 20, caw: 2 },
    { crackle: 24, cricket: 5 },
  ],
  snow: [{ drip: 5, caw: 2, bird: 3 }, { drip: 4 }],
  tide: [
    { gull: 9, bird: 3, drip: 4 },
    { frog: 14, cricket: 8 },
  ],
  sand: [{ cricket: 10, caw: 2 }, { cricket: 22 }],
  gloam: [
    { drip: 15, frog: 7, cricket: 6, bird: 3 },
    { drip: 15, frog: 11, cricket: 16 },
  ],
  crown: [{ bird: 7, caw: 1 }, { cricket: 8 }],
  own: [
    { bird: 12, gull: 3, frog: 2 },
    { cricket: 20, frog: 8 },
  ],
};
let lastAir = 0;
function air() {
  const t = now(),
    dt = Math.min(0.5, t - lastAir),
    inside = mood.place === 'room' || mood.place === 'knots' || mood.place === 'dream',
    still = mood.quiet > 0.5 ? 0 : 1;
  lastAir = t;
  surf?.gain.setTargetAtTime(inside ? 0 : still * (0.03 + 0.13 * mood.sea), t, 0.5);
  echoFx.gain.setTargetAtTime(mood.place === 'knots' || mood.place === 'dream' ? 0.7 : inside ? 0.35 : 0.14, t, 0.3);
  if (inside) {
    if (mood.place === 'knots' && Math.random() < dt * 0.12) play('drip', { v: 0.8 });
    return;
  }
  if (!still) return;
  const near = 1 - 0.7 * mood.high,
    chance = (perMin) => Math.random() < (dt * perMin) / 60;
  for (const [n, k] of Object.entries((AIR[mood.isle] || AIR.home)[mood.night ? 1 : 0]))
    if (chance(k * (mood.storm ? 0.2 : 1))) breeze(n, near);
  if (mood.high > 0.45 && chance(7)) breeze('wind', 0.35 * mood.high);
  if (['snow', 'sand', 'crown'].includes(mood.isle) && chance(6)) breeze('wind', 0.28);
  if (mood.folk && mood.place !== 'title' && !mood.night && chance(Math.min(26, 4 + mood.folk * 3)))
    breeze('murmur', near);
}
function breeze(name, v) {
  const p = spot;
  spot = () => ({ pan: Math.random() * 1.6 - 0.8, d: 30 });
  play(name, { x: 0, z: 0, v: v * (0.5 + Math.random() * 0.5), rate: 0.9 + Math.random() * 0.25 });
  spot = p;
}
export const _state = () => ({
  kept: kept.size,
  asked: asked.size,
  broken,
  worker: !!worker,
  going,
  plan: plan.length,
  was,
  mb: [...kept.values()].reduce((a, b) => a + b.length * b.numberOfChannels * 4, 0) / 1e6,
  t: now(),
  run: ctx?.state,
});
