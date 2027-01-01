// Your creature's dreams. While it's asleep you can climb in by its ear, small, and hop across whatever it's thinking about until
// you find it: curled up at the far end, as little as the day it hatched. The dream is made from the life it has had. Nothing in
// here is saved except which winks you've found, and nothing in here moves anybody's alignment.
import { clamp, dampAngle, hopNow, makeRng } from '../util.js';
import { wears } from './handwear.js';
import { dropHeld } from './creature.js';
import { DREAMS, DREAM_IDS, WINKS, winksIn, winksAll } from './winks.js';

export { DREAMS, DREAM_IDS, WINKS, winksIn, winksAll };
export const AIR = { walk: 5, run: 8.6, hop: 8.8, fall: 13, drift: -2.4, r: 0.34, step: 0.55 };

// ---- which dream it's having. Never the one you've just been in, and sooner or later the one you still need something from.
export function dreamOf(s) {
  const last = s.tiny?.dreamt, list = DREAM_IDS.filter((k) => k !== last), need = list.filter((k) => winksIn(s, k) < WINKS), from = need.length ? need : list;
  return from[Math.floor(makeRng((s.seed || 1) * 31 + Math.floor(s.t / 360) * 7 + (s.tiny?.slept || 0) * 13)() * from.length)];
}

// ---- making one
// Pieces: { x, y, z, r } is a round thing whose top is at y. kind: 'rest' (holds still), 'slide' (goes to and fro), 'spring' (throws
// you up), 'crumb' (gives way), 'sweep' (wide, with an arm going round), 'end'. look: which shape to draw, 0 or 1.
export function makeDream(s, id = dreamOf(s), seed = (s.seed || 1) * 97 + Math.floor(s.t / 360) * 11 + (s.tiny?.slept || 0) * 17 + DREAM_IDS.indexOf(id) * 1009) {
  const r = makeRng(seed), c = s.creature, a = c?.align || 0, span = (lo, hi) => lo + r() * (hi - lo), bad = clamp(-a, 0, 1), P = [], W = [], D = { id, seed, align: a, pieces: P, winks: W, drafts: [], worries: [], t: 0, got: 0, falls: 0, done: false, low: 0 };
  let x = 0, y = 0, z = 0, way = r() * 6.283; const add = (o) => { P.push({ i: P.length, kind: 'rest', look: r() < 0.5 ? 0 : 1, ry: r() * 6.283, dx: 0, dy: 0, dz: 0, ...o }); return P[P.length - 1]; }, wink = (px, py, pz, on) => W.push({ i: W.length, x: px, y: py, z: pz, on });
  add({ x, y, z, r: 3.4, main: true }); let prev = P[0];
  // The way through: fourteen hops, each of them one you can make. What kind of thing you land on comes in an order that teaches it.
  const plan = ['rest', 'rest', 'slide', 'rest', 'spring', 'rest', 'crumb', 'sweep', 'draft', 'rest', 'slide', r() < 0.5 ? 'crumb' : 'spring', 'rest', 'end'], side = new Set([1, 5, 9]), winkOn = new Set([0, 2, 4, 7, 10]);
  plan.forEach((kind, n) => {
    way += span(-0.75, 0.75); const big = { rest: span(1.5, 2.3), slide: 1.7, spring: 1.5, crumb: 1.45, sweep: 4.1, draft: 1.9, end: 4.6 }[kind], sprung = prev.kind === 'spring', gap = span(2.1, 3.3 + bad * 0.5), reach = prev.r + big + gap, rise = sprung ? span(4.2, 5) : kind === 'draft' ? 9 : span(0.2, 1.25);
    if (kind === 'draft') { // a warm wind going up, and somewhere to step off at the top
      const gx = prev.x + Math.sin(way) * (prev.r + 2.4), gz = prev.z + Math.cos(way) * (prev.r + 2.4); D.drafts.push({ x: gx, z: gz, r: 2, y0: prev.y - 3, y1: prev.y + rise + 2.2, ledge: prev.y + rise }); x = gx + Math.sin(way) * (big + 2.3); z = gz + Math.cos(way) * (big + 2.3);
    } else { x = prev.x + Math.sin(way) * reach; z = prev.z + Math.cos(way) * reach; }
    y = prev.y + rise; const o = add({ x, y, z, r: big, kind: kind === 'draft' ? 'rest' : kind, main: true, way });
    if (kind === 'slide') { const w = way + Math.PI / 2, m = span(1.6, 2.6); Object.assign(o, { mx: Math.sin(w) * m, mz: Math.cos(w) * m, my: 0, w: span(0.7, 1) * (1 + bad * 0.3), ph: r() * 6.28 }); }
    if (kind === 'sweep') Object.assign(o, { arm: 3.7, w: (r() < 0.5 ? 1 : -1) * (0.95 + bad * 0.5), ph: r() * 6.28 });
    if (winkOn.has(n)) { const q = prev.kind === 'spring' ? 0 : 1; wink(o.x, o.y + (kind === 'spring' ? 3.6 : 1.1), o.z, kind === 'slide' ? o.i : undefined); void q; }
    // Off to one side: a longer jump, and a wink for trying it.
    if (side.has(n)) { const w = way + (r() < 0.5 ? 1 : -1) * span(1.3, 1.7), d = o.r + 1.3 + span(3.4, 4.2), p = add({ x: o.x + Math.sin(w) * d, y: o.y + span(0.7, 1.35), z: o.z + Math.cos(w) * d, r: 1.3, kind: n === 9 ? 'crumb' : 'rest', from: o.i }); wink(p.x, p.y + 1.1, p.z); }
    prev = o;
  });
  // Things in the way, or under it. Nobody lands on two pieces at once, so move the side ones up if they're crowding the path.
  for (const p of P) if (p.from !== undefined) for (const q of P) if (q !== p && q.i !== p.from && Math.hypot(p.x - q.x, p.z - q.z) < p.r + q.r + 0.6 && Math.abs(p.y - q.y) < 3.2) { const o = P[p.from], w = W.find((k) => Math.hypot(k.x - p.x, k.z - p.z) < 0.1), dx = o.x - (p.x - o.x), dz = o.z - (p.z - o.z); p.x = dx; p.z = dz; if (w) { w.x = dx; w.z = dz; } break; }
  // What it was told off for comes back as worries. One hop on top of a worry and it's gone.
  const scolds = s.stats?.scold || 0, n = clamp(Math.round(1 + Math.sqrt(scolds) * 0.35 + bad * 2), 1, 5), homes = P.filter((p) => p.main && p.kind === 'rest' && p.i > 2 && p.r > 1.7); for (let i = 0; i < n && homes.length; i++) { const h = homes.splice(Math.floor(r() * homes.length), 1)[0]; D.worries.push({ i, on: h.i, a: r() * 6.28, x: h.x, y: h.y, z: h.z, gone: 0, dir: r() < 0.5 ? 1 : -1 }); }
  D.low = Math.min(...P.map((p) => p.y)) - 15; D.end = P.find((p) => p.kind === 'end').i; const E = P[D.end]; D.pet = { x: E.x + Math.sin(E.way) * 1.3, y: E.y, z: E.z + Math.cos(E.way) * 1.3 };
  const first = P[1]; D.me = { x: 0, y: 2.5, z: 0, vy: 0, ry: Math.atan2(first.x, first.z), up: true, move: 0, go: { x: 0, z: 0, run: false, hold: false }, hop: false, on: 0, safe: 0, kick: null, glide: false, wet: false, ride: false }; return D;
}

// ---- one step
const ease = (o, t) => { if (o.kind !== 'slide') return; const u = Math.sin(t * o.w + o.ph); o.dx = o.mx * u; o.dy = (o.my || 0) * u; o.dz = o.mz * u; };
export const topAt = (o, x, z) => (Math.hypot(x - o.x - o.dx, z - o.z - o.dz) < o.r + 0.12 && !(o.gone > 0) ? o.y + o.dy - (o.sag || 0) : -Infinity);
export function floorIn(D, x, z, y) { let best = null, f = -Infinity; for (const o of D.pieces) { const t = topAt(o, x, z); if (t > f && t <= y + AIR.step) { f = t; best = o; } } return [f, best]; }
// say(what, data): 'hop', 'land', 'boing', 'wink', 'fall', 'crumb', 'worry', 'bump', 'end'
export function stepDream(D, s, dt, say = () => {}) {
  const m = D.me; D.t += dt; if (D.done) { m.move = 0; return; } const stood = !m.up && m.on !== null ? D.pieces[m.on] : null, bx = stood?.dx, by = stood?.dy, bz = stood?.dz; for (const o of D.pieces) { ease(o, D.t); if (o.kind === 'crumb') crumble(D, o, m, dt, say); }
  if (stood) { m.x += stood.dx - bx; m.y += stood.dy - by; m.z += stood.dz - bz; }
  const g = m.go, n = Math.hypot(g.x, g.z), k = n > 1 ? 1 / n : 1, on = (id) => wears(s, id), v = (g.run ? AIR.run : AIR.walk) * (on('boots') ? 1.2 : 1) * Math.min(1, n) * (m.wind ? 0.25 : 1);
  if (n > 0.05) { m.ry = dampAngle(m.ry, Math.atan2(g.x, g.z), 12, dt); m.x += g.x * k / Math.min(1, n) * v * dt * Math.min(1, n); m.z += g.z * k / Math.min(1, n) * v * dt * Math.min(1, n); m.move = v; } else m.move = 0;
  if (m.kick) { m.x += m.kick.x * dt; m.z += m.kick.z * dt; m.kick.t -= dt; m.kick.x *= Math.exp(-3 * dt); m.kick.z *= Math.exp(-3 * dt); if (m.kick.t < 0) m.kick = null; }
  // The wind holds you in the middle until you're above the ledge. Without that, anybody running ran straight through and out under it.
  if (m.wind) { const q = Math.min(1, dt * 3.5); m.x += (m.wind.x - m.x) * q; m.z += (m.wind.z - m.z) * q; }
  for (const o of D.pieces) if (o.kind === 'sweep' && !m.kick && !m.up && m.on === o.i) { const a = D.t * o.w + o.ph, x = m.x - o.x, z = m.z - o.z, along = x * Math.sin(a) + z * Math.cos(a), off = x * Math.cos(a) - z * Math.sin(a); if (along > -0.35 && along < o.arm && Math.abs(off) < 0.5) { const d = Math.sign(o.w); m.kick = { x: Math.cos(a) * 9 * d, z: -Math.sin(a) * 9 * d, t: 0.5 }; m.vy = 4; m.up = true; say('bump'); } }
  if (hopNow(m, dt)) { m.vy = on('springs') ? AIR.hop * 1.16 : AIR.hop; m.up = true; say('hop'); }
  const [floor, under] = floorIn(D, m.x, m.z, m.y); if (!m.up && m.y > floor + 0.3) { m.up = m.slip = true; m.off = 0; m.vy = Math.min(m.vy, 0); }
  if (m.up) {
    const lift = D.drafts.find((d) => Math.hypot(d.x - m.x, d.z - m.z) < d.r && m.y > d.y0 && m.y < d.y1); m.lift = !!lift; m.wind = lift && m.y < lift.ledge + 0.4 ? lift : null;
    if (lift) m.vy = Math.min(7.5, m.vy + 34 * dt); else m.vy -= AIR.fall * dt; const lost = floor === -Infinity && m.y < D.pieces[m.safe].y - 4; m.glide = !!g.hold && m.vy < 0 && !lift && !lost; /* nothing under you and nothing to float to: get it over with */ if (m.glide) m.vy = Math.max(m.vy, on('feathers') ? -1.5 : AIR.drift); // everybody can float a little, asleep
    m.y += m.vy * dt; if (m.vy <= 0 && m.y <= floor) { m.y = floor; m.up = false; m.glide = false; m.vy = 0; m.on = under.i; if (under.kind === 'spring') { m.vy = 13.4; m.up = true; under.hit = D.t; say('boing', under); } else { say('land', under); if (under.main && under.kind === 'rest') m.safe = under.i; } }
  } else { m.y += (floor - m.y) * Math.min(1, dt * 18); m.on = under?.i ?? null; m.glide = false; m.lift = false; m.wind = null; if (under?.main && (under.kind === 'rest' || under.kind === 'sweep')) m.safe = under.i; }
  for (const w of D.winks) { if (w.got) continue; const o = w.on !== undefined ? D.pieces[w.on] : null, x = w.x + (o?.dx || 0), z = w.z + (o?.dz || 0); if (Math.hypot(x - m.x, z - m.z) < 1.15 && Math.abs(w.y - m.y - 0.8) < 1.7) { w.got = true; D.got++; const T = s.tiny, was = T.winks[D.id] || 0, fresh = !((was >> w.i) & 1); T.winks[D.id] = was | (1 << w.i); say('wink', { w, fresh }); } }
  for (const q of D.worries) worry(D, q, m, dt, say);
  if (m.y < D.low || (m.y < D.pieces[m.safe].y - (floor === -Infinity ? 8 : 16))) { const p = D.pieces[m.safe]; D.falls++; Object.assign(m, { x: p.x, y: p.y + 5, z: p.z, vy: 0, up: true, kick: null, on: p.i }); say('fall'); }
  if (!m.up && m.on === D.end && Math.hypot(D.pet.x - m.x, D.pet.z - m.z) < 2.7) { D.near = true; } else D.near = false;
}
function crumble(D, o, m, dt, say) { const on = !m.up && m.on === o.i; if (o.gone > 0) { o.gone -= dt; if (o.gone <= 0) { o.gone = 0; o.give = 0; o.sag = 0; } return; } if (on || o.give > 0) { if (!o.give) say('crumb', o); o.give = (o.give || 0) + dt; o.sag = o.give * 0.12; if (o.give > 1.25) { o.gone = 2.6; if (on) { m.up = true; m.vy = 0; } } } }
function worry(D, q, m, dt, say) {
  if (q.gone) { q.gone += dt; return; } const h = D.pieces[q.on]; q.a += q.dir * dt * 0.75; const R = h.r * 0.62; q.x = h.x + Math.cos(q.a) * R; q.z = h.z + Math.sin(q.a) * R; q.y = h.y; const d = Math.hypot(q.x - m.x, q.z - m.z); if (d > 0.85 || Math.abs(m.y - q.y) > 1.3) return;
  if (m.up && m.vy < 0 && m.y > q.y + 0.35) { q.gone = 0.001; m.vy = 9.5; say('worry', q); } else if (!m.kick && m.y < q.y + 0.9) { const dx = (m.x - q.x) / (d || 1), dz = (m.z - q.z) / (d || 1); m.kick = { x: dx * 6, z: dz * 6, t: 0.4 }; m.vy = 3.5; m.up = true; say('bump'); }
}
// You've found it. It wakes up rested and in a good mood, and remembers somebody small being there.
export function wake(D, w) { if (D.done) return false; D.done = true; const s = w.s, T = s.tiny, c = s.creature; T.dreamt = D.id; T.slept = (T.slept || 0) + 1; D.best = T.woke[D.id] ? D.t < T.woke[D.id] : null; /* null the first time */ T.woke[D.id] = Math.min(T.woke[D.id] || 1e6, Math.round(D.t * 10) / 10); c.energy = 1; c.glad = 4; c.sad = 0; if (c.hold) dropHeld(w, c); /* put to sleep with its hands full */ if (c.plan?.id === 'sleep') c.plan = null; c.anim = 'idle'; c.animT = 0; return true; }
export const asleep = (w) => w.s.creature?.anim === 'sleep';
