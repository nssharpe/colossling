// All sound is made on the spot: no recordings. The music wanders through a bright scale when you
// are kind and a darker one when you aren't.
import { clamp } from './util.js';

let ctx = null, out = null, musicBus = null, noise = null, timer = null, beat = 0, nextT = 0, note = 4;
const tune = []; // the last two bars of melody, so they can come back
export const mood = { align: 0, night: false, on: true, music: true, isle: 'home', storm: 0, giant: 0, quiet: 0 };

export function wake() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); out = ctx.createGain(); out.gain.value = mood.on ? 0.7 : 0;
  const squash = ctx.createDynamicsCompressor(); out.connect(squash); squash.connect(ctx.destination);
  // A short made-up room for the music.
  const len = ctx.sampleRate * 2.4, ir = ctx.createBuffer(2, len, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
  const room = ctx.createConvolver(); room.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.35;
  musicBus = ctx.createGain(); musicBus.gain.value = mood.music ? 0.34 : 0; musicBus.connect(out); musicBus.connect(room); room.connect(wet); wet.connect(out);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const n = noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  nextT = ctx.currentTime + 0.3; timer = setInterval(compose, 200);
}
export function setSound(on) { mood.on = on; if (out) out.gain.setTargetAtTime(on ? 0.7 : 0, ctx.currentTime, 0.05); }
export function setMusic(on) { mood.music = on; if (musicBus) musicBus.gain.setTargetAtTime(on ? 0.34 : 0, ctx.currentTime, 0.2); }
export function hush(quiet) { if (ctx) quiet ? ctx.suspend() : ctx.resume(); }

const hz = (semi) => 146.83 * 2 ** (semi / 12);
const BRIGHT = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21], DARK = [0, 1, 5, 7, 8, 12, 13, 17, 19, 20], EVEN = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
// Each island has its own notes, pace and instrument. `scale` stands in when you're neither kind nor cruel.
const PLACES = {
  home: { roots: [0, -5, -3, -7], pace: 0.34 },
  ember: { roots: [-2, -7, -5, -2], pace: 0.38, scale: [0, 2, 3, 7, 8, 12, 14, 15, 19, 20], drum: 0.5, voice: 'wood' },
  snow: { roots: [5, 0, 2, -2], pace: 0.4, scale: [0, 2, 5, 7, 9, 12, 14, 17, 19, 21], voice: 'glass' },
  tide: { roots: [3, -2, 0, -4], pace: 0.29, scale: [0, 2, 4, 6, 9, 12, 14, 16, 18, 21], voice: 'reed', three: true },
  sand: { roots: [2, 2, -3, 2], pace: 0.31, scale: [0, 1, 4, 5, 7, 8, 12, 13, 16, 17], drum: 0.3, voice: 'pluck' },
  gloam: { roots: [-3, -4, 1, -4], pace: 0.42, scale: [0, 2, 3, 6, 7, 11, 12, 14, 15, 18], voice: 'glass' },
  own: { roots: [0, 2, -5, -3], pace: 0.37, scale: [0, 2, 4, 7, 11, 12, 14, 16, 19, 23], voice: 'pluck', three: true },
  crown: { roots: [0, 5, -4, -2], pace: 0.46, scale: [0, 4, 7, 11, 12, 14, 16, 19, 23, 24], voice: 'reed' },
};
function pluck(f, t, kind, v) {
  if (kind === 'glass') { tone(f * 2, t, { d: 2.2, v: v * 0.55, bus: musicBus }); tone(f * 5.4, t, { d: 0.7, v: v * 0.12, bus: musicBus }); }
  else if (kind === 'reed') { tone(f, t, { type: 'triangle', a: 0.07, d: 0.9, v: v * 0.8, bus: musicBus }); tone(f * 2, t, { a: 0.09, d: 0.7, v: v * 0.16, bus: musicBus, detune: 6 }); }
  else if (kind === 'wood') { tone(f, t, { d: 0.55, v: v * 1.1, bus: musicBus }); tone(f * 4, t, { d: 0.09, v: v * 0.3, bus: musicBus }); }
  else if (kind === 'pluck') { tone(f, t, { type: 'triangle', a: 0.004, d: 0.8, v, bus: musicBus }); tone(f * 2.005, t, { type: 'sawtooth', a: 0.004, d: 0.16, v: v * 0.12, bus: musicBus }); }
  else { tone(f, t, { d: 1.5, v, bus: musicBus }); tone(f * 3.01, t, { d: 0.25, v: v * 0.2, bus: musicBus }); } // like a thumb piano
}
function tone(f, t, { type = 'sine', a = 0.01, d = 0.4, v = 0.2, to = null, bus = out, detune = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune; if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); o.connect(g); g.connect(bus); o.start(t); o.stop(t + a + d + 0.05);
}
function hiss(t, { f = 1000, to = f, q = 1, d = 0.4, v = 0.3, a = 0.005, type = 'bandpass' } = {}) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + a + d + 0.05);
}
function compose() {
  if (!ctx || ctx.state !== 'running') return;
  while (nextT < ctx.currentTime + 0.6) {
    const P = PLACES[mood.isle] || PLACES.home, scale = mood.align > 0.45 ? BRIGHT : mood.align < -0.45 ? DARK : P.scale || (mood.align > 0.15 ? BRIGHT : mood.align < -0.15 ? DARK : EVEN), slow = mood.night ? 1.35 : 1, step = beat % 16;
    // Trouble brings a drum; a silence takes the music away.
    if (mood.quiet > 0.5) { nextT += P.pace; beat++; continue; }
    const thump = mood.giant ? (step % 4 === 0 ? 0.5 : step % 8 === 6 ? 0.3 : 0) : mood.storm > 0.5 ? (step % 8 === 0 ? 0.34 : 0) : P.drum && (step === 0 || step === 6 || step === 10) ? P.drum * 0.4 : 0;
    if (thump) tone(mood.giant ? 62 : 92, nextT, { d: 0.3, v: thump, to: 38, bus: musicBus });
    if (step === 0 || step === 10) { const root = P.roots[Math.floor(beat / 16) % 4]; for (const [s, v] of [[root - 12, 0.2], [root, 0.1], [root + 7, 0.07]]) tone(hz(s), nextT, { type: 'triangle', a: 1.1, d: 3.6, v, bus: musicBus, detune: (Math.random() - 0.5) * 8 }); }
    // Two bars made up as it goes, the same two again, then two bars of rest.
    const bar = Math.floor(beat / 16) % 6, at = beat % 32;
    if (bar < 2) { const on = Math.random() < (step % (P.three ? 3 : 4) === 0 ? 0.8 : step % 2 === 0 ? 0.45 : 0.14); if (on) note = clamp(note + Math.round((Math.random() - 0.5) * 4.4), 0, scale.length - 1); tune[at] = on ? note : null; }
    if (bar < 4 && tune[at] != null) {
      const f = hz(scale[tune[at]] + 12);
      pluck(f, nextT, P.voice, 0.22);
    }
    beat++; nextT += P.pace * slow * (mood.giant ? 0.8 : 1);
  }
}

// A little creature voice: a buzzy tone gliding between two pitches, deeper as it grows.
function voice(t, from, to, d, v = 0.22) {
  const size = mood.size || 1, k = 1 / Math.sqrt(size), wicked = clamp(-(mood.creature || 0));
  const o = ctx.createOscillator(), w = ctx.createOscillator(), wg = ctx.createGain(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(from * k, t); o.frequency.exponentialRampToValueAtTime(to * k, t + d); w.frequency.value = 7 + wicked * 26; wg.gain.value = (10 + wicked * 45) * k; w.connect(wg); wg.connect(o.frequency);
  f.type = 'lowpass'; f.Q.value = 5; f.frequency.setValueAtTime(900 * k, t); f.frequency.linearRampToValueAtTime(1700 * k, t + d * 0.4); f.frequency.linearRampToValueAtTime(700 * k, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(f); f.connect(g); g.connect(out); o.start(t); w.start(t); o.stop(t + d); w.stop(t + d);
}

const SOUNDS = {
  grab: (t) => { hiss(t, { f: 500, to: 240, d: 0.12, v: 0.25 }); tone(220, t, { d: 0.1, v: 0.12, to: 170 }); },
  whoosh: (t) => hiss(t, { f: 400, to: 1800, d: 0.35, v: 0.3, q: 1.6, a: 0.08 }),
  thud: (t) => { tone(95, t, { d: 0.22, v: 0.45, to: 45 }); hiss(t, { f: 260, d: 0.1, v: 0.25 }); },
  splash: (t) => { hiss(t, { f: 1600, to: 500, d: 0.6, v: 0.3, q: 0.6 }); hiss(t + 0.1, { f: 3200, to: 1500, d: 0.5, v: 0.12 }); },
  crash: (t) => { for (let i = 0; i < 6; i++) hiss(t + i * 0.05 * Math.random() * 3, { f: 300 + Math.random() * 1300, d: 0.16, v: 0.3, q: 2 }); tone(75, t, { d: 0.35, v: 0.4, to: 40 }); },
  crack: (t) => { hiss(t, { f: 2200, to: 200, d: 0.5, v: 0.5, q: 0.7 }); tone(60, t, { d: 0.6, v: 0.5, to: 30 }); },
  boom: (t) => { tone(85, t, { d: 0.8, v: 0.6, to: 28 }); hiss(t, { f: 700, to: 80, d: 0.9, v: 0.5, q: 0.5, type: 'lowpass' }); },
  thunder: (t) => { hiss(t, { f: 4500, to: 300, d: 0.28, v: 0.6, q: 0.4 }); hiss(t + 0.12, { f: 260, to: 50, d: 2.4, v: 0.7, q: 0.5, type: 'lowpass' }); },
  rain: (t) => hiss(t, { f: 2600, to: 2100, d: 9, v: 0.13, q: 0.4, a: 1.2 }),
  store: (t) => [0, 4, 7].forEach((s, i) => tone(hz(s + 12), t + i * 0.07, { d: 0.3, v: 0.13, type: 'triangle' })),
  charge: (t) => { for (let i = 0; i < 5; i++) tone(hz([0, 4, 7, 12, 16][i] + 12), t + i * 0.05, { d: 0.5, v: 0.08 }); },
  miracle: (t) => { for (let i = 0; i < 9; i++) tone(hz(BRIGHT[i] + 12), t + i * 0.045, { d: 0.9, v: 0.07 }); },
  yelp: (t) => { const p = 620 + Math.random() * 260; tone(p, t, { type: 'triangle', d: 0.26, v: 0.16, to: p * 1.5 }); },
  gulp: (t) => { tone(210, t, { d: 0.13, v: 0.35, to: 120 }); tone(140, t + 0.14, { d: 0.18, v: 0.35, to: 330 }); },
  timber: (t) => { hiss(t, { f: 900, to: 300, d: 0.3, v: 0.12 }); tone(110, t + 0.25, { d: 0.15, v: 0.15, to: 60 }); },
  plop: (t) => tone(300, t, { d: 0.16, v: 0.3, to: 90 }),
  purr: (t) => { voice(t, 190, 260, 0.35, 0.16); voice(t + 0.3, 240, 200, 0.45, 0.14); },
  whimper: (t) => { voice(t, 420, 300, 0.25, 0.16); voice(t + 0.28, 380, 230, 0.4, 0.14); },
  roar: (t) => { voice(t, 210, 85, 1.4, 0.5); hiss(t, { f: 500, to: 180, d: 1.2, v: 0.25, a: 0.1 }); },
  hello: (t) => voice(t, 260, 380, 0.4, 0.2),
  call: (t) => { tone(hz(12), t, { d: 0.25, v: 0.14 }); tone(hz(19), t + 0.16, { d: 0.4, v: 0.14 }); },
  learned: (t) => [0, 7, 12, 16, 19].forEach((s, i) => tone(hz(s + 12), t + i * 0.09, { d: 0.7, v: 0.12, type: 'triangle' })),
  faithful: (t) => [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => tone(hz(s + 12), t + i * 0.13, { d: 0.9, v: 0.15, type: 'triangle' })),
  born: (t) => [12, 16, 24].forEach((s, i) => tone(hz(s + 12), t + i * 0.1, { d: 0.5, v: 0.09, type: 'triangle' })),
  no: (t) => tone(180, t, { d: 0.18, v: 0.14, to: 130, type: 'triangle' }),
  bell: (t) => { for (const [k, v, d] of [[1, 0.2, 2.6], [2.01, 0.12, 1.8], [2.98, 0.08, 1.2], [4.2, 0.04, 0.7]]) tone(294 * k, t, { d, v }); },
  giggle: (t) => { for (let i = 0; i < 4; i++) tone(760 + Math.random() * 380, t + i * 0.075, { type: 'triangle', d: 0.07, v: 0.09, to: 980 + Math.random() * 300 }); },
  ding: (t) => { tone(hz(24), t, { d: 0.5, v: 0.13 }); tone(hz(31), t + 0.05, { d: 0.7, v: 0.09 }); },
  nope: (t) => { tone(210, t, { d: 0.14, v: 0.14, type: 'triangle' }); tone(160, t + 0.13, { d: 0.22, v: 0.14, type: 'triangle' }); },
  cheer: (t) => { for (let i = 0; i < 7; i++) { const p = 380 + Math.random() * 420; tone(p, t + Math.random() * 0.22, { type: 'triangle', a: 0.05, d: 0.4, v: 0.05, to: p * 1.35 }); } hiss(t, { f: 1500, to: 2300, d: 0.6, v: 0.06, a: 0.1 }); },
  giant: (t) => { tone(74, t, { type: 'sawtooth', a: 0.2, d: 1.9, v: 0.2, to: 44 }); tone(111, t + 0.1, { type: 'triangle', a: 0.25, d: 1.7, v: 0.26, to: 62 }); hiss(t, { f: 240, to: 90, d: 1.8, v: 0.3, a: 0.2, type: 'lowpass' }); },
  sigh: (t) => { tone(196, t, { a: 0.5, d: 1.7, v: 0.16, to: 131 }); tone(294, t + 0.2, { a: 0.4, d: 1.6, v: 0.09, to: 196 }); },
  wind: (t) => { hiss(t, { f: 300, to: 900, d: 2.6, v: 0.26, a: 0.9, q: 0.8 }); hiss(t + 0.8, { f: 700, to: 260, d: 2.4, v: 0.16, a: 0.6, q: 1.4 }); },
  chime: (t) => [0, 7, 14, 16, 21, 26].forEach((s, i) => tone(hz(s + 12), t + i * 0.11, { d: 1.3, v: 0.08 })),
  medal: (t) => [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => { tone(hz(s + 12), t + i * 0.08, { d: 0.8, v: 0.12, type: 'triangle' }); }),
  ...Object.fromEntries([0, 4, 7, 12, 16].map((s, i) => [`note${i}`, (t) => { tone(hz(s + 12), t, { d: 0.7, v: 0.2, type: 'triangle' }); tone(hz(s + 24), t, { d: 0.4, v: 0.05 }); }])),
  boing: (t) => { tone(170, t, { d: 0.2, v: 0.2, to: 330, type: 'triangle' }); tone(330, t + 0.09, { d: 0.12, v: 0.07, to: 240 }); },
  plink: (t) => { tone(880 + Math.random() * 240, t, { d: 0.14, v: 0.12, to: 1500 }); hiss(t, { f: 2600, to: 1400, d: 0.16, v: 0.1 }); },
  door: (t) => { hiss(t, { f: 160, to: 70, d: 3.2, v: 0.4, a: 0.3, q: 0.6, type: 'lowpass' }); for (let i = 0; i < 7; i++) tone(58 + (i % 3) * 7, t + i * 0.4, { d: 0.3, v: 0.16, to: 44 }); [0, 7, 12, 16, 19].forEach((s, i) => tone(hz(s + 12), t + 2.6 + i * 0.12, { d: 1.2, v: 0.09 })); },
  cork: (t) => { tone(260, t, { d: 0.09, v: 0.34, to: 780 }); hiss(t + 0.03, { f: 1900, to: 700, d: 0.22, v: 0.13 }); [7, 12, 19].forEach((s, i) => tone(hz(s + 12), t + 0.12 + i * 0.06, { d: 0.35, v: 0.08, type: 'triangle' })); },
  grunt: (t) => { voice(t, 150, 105, 0.32, 0.22); hiss(t + 0.12, { f: 420, to: 200, d: 0.2, v: 0.1 }); },
  heap: (t) => { hiss(t, { f: 320 + Math.random() * 120, to: 170, d: 0.3, v: 0.13, a: 0.06, type: 'lowpass' }); hiss(t + 0.04, { f: 1500, to: 900, d: 0.16, v: 0.035 }); },
  brush: (t) => hiss(t, { f: 1100 + Math.random() * 500, to: 700, d: 0.22, v: 0.055, a: 0.05, q: 0.7 }),
  sprout: (t) => { const s = [0, 4, 7, 9, 12, 16][Math.floor(Math.random() * 6)]; tone(hz(s + 12), t, { d: 0.18, v: 0.07, type: 'triangle', to: hz(s + 12) * 1.06 }); },
  tick: (t) => tone(660, t, { d: 0.05, v: 0.07 }),
};
// The song the giants know, a line at a time: one phrase for each that has been settled.
const SONG = [[0, 4, 7, 9, 7], [5, 9, 12, 9, 7], [4, 7, 12, 14, 12], [2, 5, 9, 7, 5], [7, 12, 16, 14, 12], [9, 7, 4, 2, 0]];
export function sing(lines) { if (!ctx || !mood.on || ctx.state !== 'running') return; let t = ctx.currentTime + 0.1; for (let i = 0; i < Math.min(lines, 6); i++) { SONG[i].forEach((s, k) => { for (const [o, v] of [[0, 0.17], [12, 0.07], [-12, 0.1]]) tone(hz(s + o + 7), t + k * 0.36, { type: 'triangle', a: 0.05, d: k === 4 ? 1.4 : 0.55, v }); }); t += 2.3; } }
// Posset burbles in quick, high glides. Urk grumbles low, with a click in it. The longer the line, the more of it.
export function babble(who, length) {
  if (!ctx || !mood.on || ctx.state !== 'running') return; const n = clamp(Math.round(length / 13), 2, 7); let t = ctx.currentTime + 0.02;
  for (let i = 0; i < n; i++) {
    const up = i === n - 1 ? 1.25 : 0.86 + Math.random() * 0.3;
    if (who === 'p') { const f = 560 + Math.random() * 240; tone(f, t, { type: 'triangle', a: 0.015, d: 0.1, v: 0.075, to: f * up }); tone(f * 2.01, t, { a: 0.02, d: 0.08, v: 0.022, to: f * 2 * up }); t += 0.085 + Math.random() * 0.05; }
    else { const f = 118 + Math.random() * 46; tone(f, t, { type: 'square', a: 0.012, d: 0.12, v: 0.05, to: f * (2 - up) }); hiss(t, { f: 900 + Math.random() * 500, d: 0.035, v: 0.05, q: 3 }); t += 0.12 + Math.random() * 0.06; }
  }
}
const last = {};
export function play(name) {
  if (!ctx || !mood.on || ctx.state !== 'running' || !SOUNDS[name]) return;
  const t = ctx.currentTime; if (t - (last[name] ?? -1) < 0.08) return; last[name] = t; SOUNDS[name](t + 0.005);
}
void timer;
