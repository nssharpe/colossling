// All sound is made on the spot: no recordings. The music wanders through a bright scale when you
// are kind and a darker one when you aren't.
import { clamp } from './util.js';

let ctx = null, out = null, musicBus = null, noise = null, timer = null, beat = 0, nextT = 0, note = 4;
const tune = []; // the last two bars of melody, so they can come back
export const mood = { align: 0, night: false, on: true, music: true };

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
    const scale = mood.align > 0.15 ? BRIGHT : mood.align < -0.15 ? DARK : EVEN, slow = mood.night ? 1.35 : 1, step = beat % 16;
    if (step === 0 || step === 10) { const root = [0, -5, -3, -7][Math.floor(beat / 16) % 4]; for (const [s, v] of [[root - 12, 0.2], [root, 0.1], [root + 7, 0.07]]) tone(hz(s), nextT, { type: 'triangle', a: 1.1, d: 3.6, v, bus: musicBus, detune: (Math.random() - 0.5) * 8 }); }
    // Two bars made up as it goes, the same two again, then two bars of rest.
    const bar = Math.floor(beat / 16) % 6, at = beat % 32;
    if (bar < 2) { const on = Math.random() < (step % 4 === 0 ? 0.8 : step % 2 === 0 ? 0.45 : 0.14); if (on) note = clamp(note + Math.round((Math.random() - 0.5) * 4.4), 0, scale.length - 1); tune[at] = on ? note : null; }
    if (bar < 4 && tune[at] != null) {
      const f = hz(scale[tune[at]] + 12);
      tone(f, nextT, { d: 1.5, v: 0.22, bus: musicBus }); tone(f * 3.01, nextT, { d: 0.25, v: 0.045, bus: musicBus }); // like a thumb piano
    }
    beat++; nextT += 0.34 * slow;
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
  tick: (t) => tone(660, t, { d: 0.05, v: 0.07 }),
};
const last = {};
export function play(name) {
  if (!ctx || !mood.on || ctx.state !== 'running' || !SOUNDS[name]) return;
  const t = ctx.currentTime; if (t - (last[name] ?? -1) < 0.08) return; last[name] = t; SOUNDS[name](t + 0.005);
}
void timer;
