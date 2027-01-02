// Plays the music outside the browser and writes it to sound files, so it can be measured, and listened to without playing.
// node tools/listen.mjs <folder> [island[:good|bad|night|fight]] ... [--seconds 60]
import { writeFileSync, mkdirSync } from 'node:fs';
import { BAND, SR, HELD, pick, room } from '../js/sound/band.js';
import { bar, fresh, TUNES } from '../js/sound/score.js';
const args = process.argv.slice(2),
  dir = args.shift() || 'dist/listen',
  k = args.indexOf('--seconds'),
  sec = k >= 0 ? +args.splice(k, 2)[1] : 60,
  list = args.length ? args : Object.keys(TUNES);
mkdirSync(dir, { recursive: true });
const MOODS = {
  good: { align: 0.8 },
  bad: { align: -0.8 },
  night: { align: 0.5, night: true },
  fight: { fight: 1, heat: 0.7 },
  room: { place: 'room', align: 0.5 },
  knots: { place: 'knots', undone: 3 },
  dream: { place: 'dream', align: 0.5 },
  baddream: { place: 'dream', align: -0.8 },
  title: { place: 'title', align: 0.3 },
};
const kept = new Map(),
  sound = (n) => {
    // the same stand-ins and the same cut-offs as the game
    const q = pick(n.i, n.m, n.d),
      id = `${n.i},${n.m},${q.d0},${n.d.toFixed(2)}`;
    if (kept.has(id)) return kept.get(id);
    const src = `${n.i},${q.m0},${q.d0}`;
    if (!kept.has(src)) kept.set(src, BAND[n.i](q.m0, q.d0 || 1, 0.7));
    const b = kept.get(src),
      o = new Float32Array(Math.floor(b.length / q.rate) - 1);
    for (let i = 0; i < o.length; i++) {
      const p = i * q.rate,
        j = p | 0,
        t = i / SR;
      o[i] = (b[j] + ((b[j + 1] ?? 0) - b[j]) * (p - j)) * (HELD.has(n.i) && t > n.d ? Math.exp(-(t - n.d) / 0.12) : 1);
    }
    kept.set(id, o);
    return o;
  };
let seed = 5;
const r = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (const what of list) {
  const [isle, m = 'good'] = what.split(':'),
    mood = { isle, size: 2, ...MOODS[m] },
    N = Math.ceil(sec * SR),
    L = new Float32Array(N),
    R = new Float32Array(N),
    st = fresh();
  let t = 0.1,
    notes = 0;
  const used = {};
  while (t < sec - 4) {
    const b = bar(st, mood, r);
    for (const n of b.notes) {
      const s = sound(n),
        at = Math.floor((t + n.t * b.pace) * SR),
        a = ((n.p + 1) * Math.PI) / 4,
        l = Math.cos(a) * n.v,
        q = Math.sin(a) * n.v;
      for (let i = 0; i < s.length && at + i < N; i++) {
        L[at + i] += s[i] * l;
        R[at + i] += s[i] * q;
      }
      notes++;
      used[n.i] = (used[n.i] || 0) + 1;
    }
    t += b.beats * b.pace;
  }
  writeFileSync(
    `${dir}/${isle}-${m}.f32`,
    Buffer.from(Float32Array.from({ length: N * 2 }, (_, i) => (i & 1 ? R : L)[i >> 1]).buffer),
  );
  console.log(what, notes, 'notes', JSON.stringify(used));
}
const [a, b] = room();
writeFileSync(
  `${dir}/room.f32`,
  Buffer.from(Float32Array.from({ length: a.length * 2 }, (_, i) => (i & 1 ? b : a)[i >> 1]).buffer),
);
