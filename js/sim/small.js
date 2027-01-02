// You, shrunk until you're as tall as a villager, walking about on two fingers. Where you are is never saved: w.small lives on the
// World, and only what you've found is kept, in s.tiny. Being small counts as being there: you can keep a lonely hand company, stand on a
// door's stone, or lead lost woollops home, and it's as good as doing it from up above.
import { awake } from './titans.js';
import { clamp, dist2, angleTo, dampAngle, makeRng, hopNow } from '../util.js';
import { SPECIES } from './brain.js';
import { bulk, dropHeld, goTo } from './creature.js';
import { has } from './growth.js';
import { HANDWEAR, wears } from './handwear.js';
import { footOf } from './unmade.js';

export const GAIT = { walk: 4.6, run: 8.6, hop: 7.6, fall: 20, r: 0.34, step: 0.6 };
export const newTiny = () => ({
  been: 0,
  beads: {},
  hide: {},
  won: 0,
  photos: 0,
  asks: {},
  hand: {},
  winks: {},
  woke: {},
  slept: 0,
  dreamt: null,
  book: null,
});
export const canShrink = (w) =>
  !!w.s.creature &&
  !w.s.tussle &&
  !w.s.trial &&
  (w.s.wishes.lesson >= 7 || !!w.s.won || Object.keys(w.s.atlas).length > 0);

// ---- what you can bump into: [x, z, radius, height, domed, entity]
const TOWN_R = 2,
  SHAPES = {
    tree: (e) => [0.3 * e.size + 0.05, 9],
    rock: (e) => [0.85 * e.size, 0.8 * e.size, true],
    boulder: (e) => [1.45 * e.size, 1.35 * e.size, true],
    store: () => [2.5, 3.2],
    house: () => [1.95, 3.4],
  };
// What you've built on the Unmade Isle: round pieces of [x, z, radius, top, underside], before it's turned. The rest you can walk through.
const BUILT = {
    hut: [[0, 0, 1.6, 2.8]],
    mittenhouse: [[0, 0, 1.4, 3]],
    fountain: [[0, 0, 1.75, 0.6]],
    lamp: [[0, 0, 0.3, 2.9]],
    windmill: [[0, 0, 1.1, 4]],
    snowfriend: [[0, 0, 0.55, 1.65]],
    nestbox: [[0, 0, 0.14, 1.8]],
    telescope: [[0, 0, 0.5, 1.3]],
    beehive: [[0, 0, 0.6, 1.45]],
    weathercock: [[0, 0, 0.25, 0.3]],
    likeness: [[0, 0, 1, 0.84]],
    knotgarden: [[0, 0, 0.36, 1.6]],
    well: [[0, 0, 1.1, 1]],
    merrygoround: [
      [0, 0, 2.3, 0.3],
      [0, 0, 0.32, 3],
    ],
    skyrope: [[0, 0, 0.95, 0.5]],
    bench: [
      [-0.6, 0.1, 0.45, 0.62],
      [0, 0.1, 0.45, 0.62],
      [0.6, 0.1, 0.45, 0.62],
    ],
    fence: [-0.9, -0.45, 0, 0.45, 0.9].map((a) => [a, 0, 0.14, 0.95]),
    campfire: [[0, 0, 0.85, 0.3]],
    drum: [[0, 0, 0.95, 1.46]],
    toadstool: [
      [0, 0, 0.3, 2.2],
      [0, 0, 1.25, 3.05, 2.1],
    ],
    awning: [
      [-1.35, -0.9, 0.1, 2.4],
      [1.35, -0.9, 0.1, 2.4],
      [-1.35, 0.9, 0.1, 2],
      [1.35, 0.9, 0.1, 2],
    ],
    archway: [
      [-1.2, 0, 0.42, 2.5],
      [1.2, 0, 0.42, 2.5],
    ],
    swing: [
      [-1.1, 0, 0.3, 2.4],
      [1.1, 0, 0.3, 2.4],
    ],
    rowboat: [
      [0, -0.7, 0.55, 0.3],
      [0, 0, 0.6, 0.3],
      [0, 0.7, 0.55, 0.3],
    ],
    jetty: [-0.8, -0.1, 0.6, 1.3, 2, 2.6].map((a) => [0, a, 0.72, 0.68]),
    steps: [0, 1, 2, 3, 4].map((i) => [(((i * 5) % 3) - 1) * 0.28, -1.9 + i * 0.95, 0.46, 0.14]),
    lilies: [
      [0, 0, 0.5, 0.08],
      [0.72, 0.3, 0.36, 0.08],
      [-0.5, 0.62, 0.4, 0.08],
      [-0.66, -0.4, 0.34, 0.08],
      [0.3, -0.72, 0.42, 0.08],
    ],
  },
  BOUNCY = { drum: 11, toadstool: 13.5 };
// How wide the giants are at your height: once they're up, and while they're still pretending to be a hill, a boat or a bush.
const SQUAT = { grumble: 4.6, nan: 4.2, lampeater: 4.6 },
  LUMP = { grumble: 7, drumlin: 5.5, nan: 6.4, skitter: 4.4, lampeater: 5, hush: 9 },
  girth = (T) => (T.st === 'sleep' ? LUMP : SQUAT)[T.id] || 0,
  petBulk = (w, R) => bulk(w.s.creature) * (0.92 + 0.06 * (R.skill || 1));
export function solids(w, x, z, far = 36) {
  const out = [];
  for (const e of w.s.things) {
    const f = SHAPES[e.kind];
    if (!f || e.gone || e.mode !== 'rest' || dist2(e.x, e.z, x, z) > far) continue;
    const [r, h, dome] = f(e);
    out.push({ x: e.x, z: e.z, y: e.y, r, h, dome: !!dome, e });
  }
  for (const e of w.s.buildings) {
    if (e.gone || e.hp <= 0 || dist2(e.x, e.z, x, z) > far) continue;
    const [r, h] = (SHAPES[e.kind] || (() => [TOWN_R, 3.2]))(e);
    out.push({ x: e.x, z: e.z, y: e.y, r, h, e });
  }
  for (const v of w.s.villages)
    if (v.statue && dist2(v.statue.x, v.statue.z, x, z) < far)
      out.push({ x: v.statue.x, z: v.statue.z, y: w.h(v.statue.x, v.statue.z), r: 1.2, h: 3.4, e: v.statue });
  if (w.s.isle === 'own')
    for (const o of w.s.own.deco) {
      if (!BUILT[o.k] || dist2(o.x, o.z, x, z) > far) continue;
      const c = Math.cos(o.ry),
        s = Math.sin(o.ry),
        y = footOf(w, o);
      for (const [a, b, r, h, under] of BUILT[o.k])
        out.push({ x: o.x + a * c + b * s, z: o.z - a * s + b * c, y, r, h, under, e: o });
    }
  const S = w.isle.spire;
  if (S && dist2(S.x, S.z, x, z) < far)
    out.push({ x: S.x, z: S.z, y: w.h(S.x, S.z), r: 4.35, h: 15, cone: true, e: S });
  for (const g of w.s.glyphs || [])
    if (dist2(g.x, g.z, x, z) < far) out.push({ x: g.x, z: g.z, y: w.h(g.x, g.z), r: 0.95, h: 3.3, e: g });
  // Giants that sit on the ground are in the way. The ones on legs, and the bell, you can walk about underneath.
  const T = w.s.titan,
    R = w.s.rival;
  if (T && girth(T) && dist2(T.x, T.z, x, z) < far) out.push({ x: T.x, z: T.z, y: T.y, r: girth(T), h: 6, e: T });
  if (R?.st === 'here' && !w.s.tussle && dist2(R.c.x, R.c.z, x, z) < far) {
    const b = petBulk(w, R);
    out.push({ x: R.c.x, z: R.c.z, y: w.h(R.c.x, R.c.z), r: b * 0.9, h: b * 2.8, e: R });
  }
  const D = w.s.spots.door;
  if (D && dist2(D.x, D.z, x, z) < far) out.push({ x: D.x, z: D.z, y: w.h(D.x, D.z), r: 1.3, h: 4, e: D });
  return out;
}
const topOf = (o, d) => o.y + (o.dome ? o.h * Math.sqrt(Math.max(0, 1 - (d / (o.r + 0.12)) ** 2)) : o.h);
// The highest thing to stand on here that you could reach from y.
export function floorAt(w, list, x, z, y) {
  let f = w.h(x, z);
  for (const o of list) {
    const d = dist2(o.x, o.z, x, z);
    if (d < o.r + 0.12) {
      const t = topOf(o, d);
      if (t > f && t <= y + GAIT.step) f = t;
    }
  }
  return f;
}
// Push a round thing out of whatever it has walked into.
export function unstick(list, p, r = GAIT.r) {
  for (const o of list) {
    const d = dist2(o.x, o.z, p.x, p.z) || 0.01,
      need = o.r + r;
    if (d >= need || (o.under && p.y + 1.7 < o.y + o.under)) continue;
    const top = o.dome ? topOf(o, Math.min(d, o.r)) : o.y + o.h;
    if (p.y >= top - GAIT.step) continue;
    if (o.dome && topOf(o, Math.max(0, d - r)) <= p.y + GAIT.step) continue;
    p.x = o.x + ((p.x - o.x) / d) * need;
    p.z = o.z + ((p.z - o.z) / d) * need;
  }
  return p;
}
// Dry ground near here with room to stand.
export function roomAt(w, x, z) {
  for (let i = 0; i < 90; i++) {
    const a = i * 2.4,
      r = Math.sqrt(i) * 1.1,
      p = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r },
      h = w.h(p.x, p.z);
    if (h < 0.35) continue;
    if (!solids(w, p.x, p.z, 8).some((o) => dist2(o.x, o.z, p.x, p.z) < o.r + 0.6)) return { ...p, y: h };
  }
  const q = w.ashore(x, z);
  return { x: q.x, z: q.z, y: Math.max(0, w.h(q.x, q.z)) };
}

// ---- getting small, and big again
export function shrink(w, x, z) {
  if (!canShrink(w)) return null;
  const c = w.s.creature,
    far = c.anim === 'sleep' ? 1 + bulk(c) : 4 + bulk(c) * 2.6,
    /* asleep, it can't tread on you */ d = dist2(c.x, c.z, x, z); // never right under its feet, where all you'd see is leg
  if (d < far) {
    const a = d > 0.5 ? angleTo(c.x, c.z, x, z) : c.ry;
    x = c.x + Math.sin(a) * far;
    z = c.z + Math.cos(a) * far;
  }
  const p = roomAt(w, x, z);
  w.small = {
    x: p.x,
    z: p.z,
    y: p.y,
    vy: 0,
    ry: angleTo(p.x, p.z, c.x, c.z),
    up: false,
    wet: false,
    move: 0,
    go: { x: 0, z: 0, run: false },
    hop: false,
    ride: false,
    t: 0,
    near: null,
    game: null,
    solids: solids(w, p.x, p.z),
    look: 0,
    trail: [],
  };
  w.s.tiny.been++;
  w.hand.charge = w.hand.whelk = null;
  w.emit('small', { st: 'in' });
  return w.small;
}
export function growBack(w) {
  const m = w.small;
  if (!m) return;
  if (m.ride) getOff(w);
  w.small = null;
  w.emit('small', { st: 'out', x: m.x, z: m.z });
}

// ---- one step
export function stepSmall(w, dt) {
  const m = w.small;
  if (!m) return;
  m.t += dt;
  if (w.s.tussle || w.s.trial || !w.s.creature) return growBack(w);
  if ((m.look -= dt) < 0) {
    m.look = 0.4;
    m.solids = solids(w, m.x, m.z);
  }
  for (const o of m.solids) {
    const p = o.e === w.s.titan ? o.e : o.e === w.s.rival ? o.e.c : null;
    if (p) {
      o.x = p.x;
      o.z = p.z;
    }
  } // these two walk about
  const g = m.go,
    n = Math.hypot(g.x, g.z),
    k = n > 1 ? 1 / n : 1;
  if (!m.ride) {
    const deep = w.h(m.x, m.z);
    m.wet = deep < -0.75 && m.y < 0.1;
    const on = (id) => wears(w.s, id),
      speed =
        (m.wet
          ? on('flippers')
            ? 9.5
            : 3
          : (g.run ? GAIT.run : GAIT.walk) * (on('boots') ? 1.45 : on('flippers') ? 0.8 : 1)) * Math.min(1, n);
    if (n > 0.05) {
      const a = Math.atan2(g.x, g.z),
        nx = m.x + g.x * k * (speed / Math.max(1e-6, Math.min(1, n))) * Math.min(1, n) * dt,
        nz = m.z + g.z * k * (speed / Math.max(1e-6, Math.min(1, n))) * Math.min(1, n) * dt;
      m.ry = dampAngle(m.ry, a, 12, dt);
      if (w.h(nx, nz) > -7 || w.h(nx, nz) > w.h(m.x, m.z)) {
        m.x = clamp(nx, -116, 116);
        m.z = clamp(nz, -116, 116);
        m.edge = Math.abs(nx) > 116 || Math.abs(nz) > 116 ? (m.edge || 0) + dt : 0;
      } else m.edge = (m.edge || 0) + dt;
      m.move = speed;
    } else m.move = 0;
    if (m.edge > 0.7 && !(m.toldEdge > m.t)) {
      m.toldEdge = m.t + 20;
      m.edge = 0;
      w.emit('small', { st: 'edge' });
    }
    unstick(m.solids, m);
    const floor = Math.max(m.wet ? -0.42 : -99, floorAt(w, m.solids, m.x, m.z, m.y));
    if (hopNow(m, dt)) {
      m.vy = m.wet ? 5 : on('springs') ? 13.2 : GAIT.hop;
      m.up = true;
      m.wet = false;
      w.emit('sfx', { name: 'hop', x: m.x, z: m.z });
    }
    if (m.up || m.y > floor + 0.45) {
      if (!m.up) {
        m.up = m.slip = true;
        m.off = 0;
      }
      m.vy -= GAIT.fall * dt;
      m.glide = !!g.hold && m.vy < 0 && on('feathers');
      if (m.glide) m.vy = Math.max(m.vy, -1.9);
      m.y += m.vy * dt;
      if (m.y <= Math.max(floor, -0.42)) {
        const hard = m.vy < -6;
        m.y = Math.max(floor, -0.42);
        m.up = false;
        m.vy = 0;
        const b = m.solids.find(
          (o) => BOUNCY[o.e.k] && dist2(o.x, o.z, m.x, m.z) < o.r + 0.12 && Math.abs(o.y + o.h - m.y) < 0.1,
        );
        if (b) {
          m.vy = BOUNCY[b.e.k];
          m.up = true;
          w.emit('sfx', { name: b.e.k === 'drum' ? 'boom' : 'boing', x: b.x, z: b.z, v: 0.6 });
        } else if (w.h(m.x, m.z) < -0.75 && m.y < 0) {
          w.fx('splash', m.x, m.z, { y: 0 });
          w.emit('sfx', { name: 'plop', x: m.x, z: m.z });
        } else if (hard) w.emit('small', { st: 'land' });
      }
    } else m.y += (floor - m.y) * Math.min(1, dt * 16);
    if (!m.up) m.glide = false;
    m.hop = false;
    const T = m.trail,
      l = T[0];
    if (!l || dist2(l.x, l.z, m.x, m.z) > 0.5) {
      T.unshift({ x: m.x, z: m.z, y: m.y });
      if (T.length > 60) T.pop();
    }
  }
  Object.assign(w.hand, { x: m.x, y: m.y + 1, z: m.z, vx: 0, vy: 0, vz: 0 });
  m.near = m.ride ? null : whatsNear(w, m);
  stepWoolly(w, m, dt);
  stepBeads(w, m, dt);
  stepHide(w, m, dt);
}

// Woollops follow anybody in woolly slippers.
function stepWoolly(w, m, dt) {
  if (m.ride || !wears(w.s, 'slippers')) return;
  let i = 0;
  for (const t of w.s.things)
    if (t.kind === 'woollop' && t.mode === 'rest' && !t.gone && !t.trial && !t.pen) {
      const d = dist2(t.x, t.z, m.x, m.z);
      if (d > 15) continue;
      t.think = 1;
      t.go = false;
      const near = 1.7 + (i++ % 4) * 0.8;
      if (d < near) continue;
      const a = angleTo(t.x, t.z, m.x, m.z),
        v = Math.min(5.2, 1 + (d - near) * 1.6) * dt,
        x = t.x + Math.sin(a) * v,
        z = t.z + Math.cos(a) * v;
      t.ry = dampAngle(t.ry, a, 8, dt);
      if (w.h(x, z) > 0.2) {
        t.x = x;
        t.z = z;
        t.y = w.h(x, z);
      }
    }
}

// What E would do here.
// Near enough to climb on it or hum to it, whoever else is standing about.
export const beside = (w, m) => dist2(w.s.creature.x, w.s.creature.z, m.x, m.z) < 1.6 + bulk(w.s.creature) * 1.15;
export function whatsNear(w, m) {
  const c = w.s.creature,
    b = bulk(c),
    d = dist2(c.x, c.z, m.x, m.z);
  let best = beside(w, m)
    ? { k: c.anim === 'sleep' && !m.game ? 'dream' : 'ride', d: Math.max(0.2, d - b), x: c.x, z: c.z }
    : null;
  if (best?.k === 'dream') return best;
  for (const f of w.s.folk) {
    if (f.mode !== 'walk' || f.trial) continue;
    const q = dist2(f.x, f.z, m.x, m.z);
    if (q < 2.3 && Math.abs(f.y - m.y) < 2 && (!best || q < best.d)) best = { k: 'talk', d: q, f, x: f.x, z: f.z };
  }
  if (best || m.game) return best;
  const T = w.s.titan,
    R = w.s.rival;
  if (R?.st === 'here' && !w.s.tussle) {
    const h = dist2(R.x, R.z, m.x, m.z),
      q = dist2(R.c.x, R.c.z, m.x, m.z);
    if (q < petBulk(w, R) + 2 && q < h + 1) return { k: 'pet', id: R.id, d: q, x: R.c.x, z: R.c.z };
    if (h < 4.5) return { k: 'rival', id: R.id, d: h, x: R.x, z: R.z };
  }
  if (T && dist2(T.x, T.z, m.x, m.z) < Math.max(8.5, girth(T) + 2.5))
    return { k: 'giant', id: T.id, d: 9, x: T.x, z: T.z, asleep: T.st === 'sleep' };
  return best;
}

// ---- riding
export function getOn(w) {
  const m = w.small,
    c = w.s.creature;
  if (!m || m.ride || !beside(w, m)) return false;
  if (c.hold) dropHeld(w, c);
  Object.assign(c, { plan: null, order: null, ask: 0, sad: 0, anim: 'idle', animT: 0 });
  m.ride = true;
  m.weary = null;
  m.up = false;
  m.leap = { y: 0, vy: 0 };
  c.glad = 1.4;
  w.emit('small', { st: 'on' });
  w.emit('sfx', { name: 'hello' });
  return true;
}
export function getOff(w) {
  const m = w.small,
    c = w.s.creature;
  if (!m?.ride) return;
  m.ride = false;
  const b = bulk(c),
    p = roomAt(w, c.x + Math.cos(c.ry) * (b * 1.3 + 0.9), c.z - Math.sin(c.ry) * (b * 1.3 + 0.9));
  Object.assign(m, { x: p.x, z: p.z, y: p.y + 0.6, vy: 2, up: true, ry: c.ry, trail: [] });
  m.look = 0;
  w.emit('small', { st: 'off' });
}
// The creature's own step, while you're steering it. It still gets hungry and tired.
export function ridden(w, c, dt) {
  const m = w.small,
    g = m.go,
    n = Math.hypot(g.x, g.z),
    b = bulk(c),
    L = (m.leap ||= { y: 0, vy: 0 });
  const weary = c.hunger > 0.95 ? 'hungry' : c.energy < 0.05 ? 'sleepy' : null;
  if (weary && !m.weary) w.emit('small', { st: 'weary', why: weary });
  m.weary = weary; // it'll still carry you, but it won't rush
  if (n > 0.05) {
    const a = Math.atan2(g.x, g.z),
      v =
        (3.6 + b * 1.35) *
        SPECIES[c.species].speed *
        (has(c, 'longlegs') ? 1.25 : 1) *
        (weary ? 0.75 : g.run ? 1.9 : 1.3) *
        Math.min(1, n);
    c.ry = dampAngle(c.ry, a, 4.5, dt);
    const x = clamp(c.x + Math.sin(c.ry) * v * dt, -112, 112),
      z = clamp(c.z + Math.cos(c.ry) * v * dt, -112, 112),
      h = w.h(x, z);
    if (h > -1.1 * b || h > w.h(c.x, c.z)) {
      c.x = x;
      c.z = z;
      m.edge = 0;
    } else if ((m.edge = (m.edge || 0) + dt) > 0.7 && !(m.toldEdge > m.t)) {
      m.toldEdge = m.t + 20;
      w.emit('small', { st: 'edge', ride: true });
    }
    c.move = v;
    if (c.anim !== 'walk') {
      c.anim = 'walk';
      c.animT = 0;
    }
  } else if (c.anim !== 'idle' && !(c.anim === 'roar' && c.animT < 1.5)) {
    c.anim = 'idle';
    c.animT = 0;
  }
  if (m.hop && L.y <= 0) {
    L.vy = 7.5 + b * 1.6;
    L.y = 0.01;
    w.emit('sfx', { name: 'grunt', x: c.x, z: c.z });
  }
  m.hop = false;
  if (L.y > 0) {
    L.vy -= 20 * dt;
    L.y += L.vy * dt;
    if (L.y <= 0) {
      L.y = 0;
      w.fx('dust', c.x, c.z);
      w.emit('sfx', { name: 'thud', x: c.x, z: c.z });
      m.thumped = w.s.t + 0.6;
      w.emit('small', { st: 'thump', x: c.x, z: c.z, b });
    }
  }
  c.y += L.y;
  Object.assign(m, { x: c.x, z: c.z, y: c.y + b * 2.9, ry: c.ry, move: 0 });
}
// Hum to it and it nods off, so you don't have to wait for bedtime to see what it dreams about. Returns why not, if it won't.
export function humTo(w) {
  const c = w.s.creature,
    m = w.small;
  if (!m || m.ride || m.game || c.anim === 'sleep' || !beside(w, m)) return 'far';
  if (c.hunger > 0.9) return 'hungry';
  if (c.anger > 0.6) return 'cross';
  if (awake(w.s.titan)) return 'busy';
  if (c.hold) dropHeld(w, c);
  c.order = null;
  c.plan = null;
  c.energy = Math.min(c.energy, 0.45);
  c.napNow = true;
  w.emit('small', { st: 'lull' });
  return '';
}
export function bellow(w) {
  const c = w.s.creature;
  if (!w.small?.ride || c.anim === 'roar') return;
  c.anim = 'roar';
  c.animT = 0;
  w.emit('sfx', { name: 'roar', x: c.x, z: c.z });
}

// ---- beads: seven on every island, too small to see from up there. They hum, so you can find them by ear.
export const BEADS = 7,
  HEARD = 24;
export function beadsOf(w) {
  if (w.s.isle === 'own') return [];
  if (w.beadsAt?.isle === w.s.isle) return w.beadsAt;
  const r = makeRng(`bead${w.s.isle}`.split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)),
    out = [];
  out.isle = w.s.isle;
  for (let tries = 0; out.length < BEADS && tries < 6000; tries++) {
    const x = (r() - 0.5) * 170,
      z = (r() - 0.5) * 170,
      h = w.h(x, z),
      i = out.length,
      loose = tries > 3000;
    if (h < 0.5 || h > 30) continue;
    const beach = h < 1.5,
      near = Math.min(...w.s.villages.map((v) => dist2(v.x, v.z, x, z)));
    if (
      !loose &&
      ((i < 2 && !beach) || (i >= 2 && i < 4 && (near < 9 || near > 21)) || (i >= 4 && (near < 26 || beach)))
    )
      continue;
    if (
      out.some((o) => dist2(o.x, o.z, x, z) < (loose ? 10 : 20)) ||
      dist2(w.isle.spire.x, w.isle.spire.z, x, z) < 6 ||
      Math.abs(w.h(x + 1, z) - h) > 1.1 ||
      Math.abs(w.h(x, z + 1) - h) > 1.1
    )
      continue;
    out.push({ i, x, z, y: h });
  }
  w.beadsAt = out;
  return out;
}
export const hasBead = (s, isle, i) => !!(((s.tiny?.beads?.[isle] || 0) >> i) & 1);
export const beadCount = (s, isle) => {
  let n = 0;
  for (const [k, v] of Object.entries(s.tiny?.beads || {}))
    if (!isle || k === isle) for (let i = 0; i < BEADS; i++) n += (v >> i) & 1;
  return n;
};
function stepBeads(w, m, dt) {
  m.hum = (m.hum ?? 1) - dt;
  if (m.ride) return;
  let best = null;
  for (const b of beadsOf(w)) {
    if (hasBead(w.s, w.s.isle, b.i)) continue;
    const d = dist2(b.x, b.z, m.x, m.z);
    if (d < 1.3 && Math.abs(m.y - b.y) < 2) {
      const T = w.s.tiny;
      T.beads[w.s.isle] = (T.beads[w.s.isle] || 0) | (1 << b.i);
      w.fx('party', b.x, b.z, { y: b.y + 1 });
      w.emit('small', { st: 'bead', n: beadCount(w.s, w.s.isle), all: beadCount(w.s) });
      return;
    }
    if (!best || d < best.d) best = { d, b };
  }
  if (best && best.d < HEARD && m.hum <= 0 && !m.game) {
    m.hum = 0.7 + best.d * 0.09;
    w.emit('small', { st: 'hum', x: best.b.x, z: best.b.z, near: 1 - best.d / HEARD });
  }
}

// ---- hide and seek. The children hide behind whatever is there, so it's a different game every time.
export const COUNT = 4.2;
export function startHide(w, vid) {
  const m = w.small,
    v = w.s.villages.find((o) => o.id === vid);
  if (!m || m.game || !v || m.ride) return null;
  const spots = hidingPlaces(w, v, m, 5);
  if (spots.length < 3) {
    w.emit('small', { st: 'nowhere' });
    return null;
  }
  const c = w.s.creature,
    keen = c.anim !== 'sleep' && !c.order && !awake(w.s.titan) && dist2(c.x, c.z, v.x, v.z) < 70 && c.hunger < 0.85,
    pet = keen ? petSpot(w, v, c) : null;
  m.game = {
    vid,
    v: v.name,
    kids: spots.map((p, i) => ({
      ...p,
      kind: 'folk',
      child: true,
      mode: 'walk',
      st: 'hide',
      move: 0,
      vid,
      id: -1 - i,
      look: Math.floor(w.rand() * 600),
      found: false,
      t: w.rand() * 4,
    })),
    t: -COUNT,
    pet,
    pals: spots.length + (pet ? 1 : 0),
    got: 0,
    done: false,
    giggle: 2.5,
  };
  w.emit('small', { st: 'count', n: m.game.pals, pet: !!pet });
  return m.game;
}
export function hidingPlaces(w, v, from, n) {
  const all = solids(w, v.x, v.z, 34).filter(
      (o) =>
        o.e.kind === 'house' ||
        o.e.kind === 'store' ||
        o.e.kind === 'boulder' ||
        (o.e.kind === 'rock' && o.r > 0.75) ||
        (o.e.kind === 'tree' && o.e.size > 0.9) ||
        (o.r >= 1.2 && o.r < 2.6),
    ),
    near = solids(w, v.x, v.z, 40),
    out = [];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(w.rand() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  for (const o of all) {
    if (out.length >= n) break;
    if (dist2(o.x, o.z, from.x, from.z) < 7) continue;
    const a = angleTo(from.x, from.z, o.x, o.z) + (w.rand() - 0.5) * 0.9,
      x = o.x + Math.sin(a) * (o.r + 0.5),
      z = o.z + Math.cos(a) * (o.r + 0.5),
      h = w.h(x, z);
    if (
      h < 0.3 ||
      Math.abs(h - w.h(o.x, o.z)) > 2 ||
      out.some((p) => dist2(p.x, p.z, x, z) < 6) ||
      near.some((q) => q !== o && dist2(q.x, q.z, x, z) < q.r + 0.35)
    )
      continue;
    out.push({ x, z, y: h, ry: a + Math.PI, behind: o.e.kind || 'statue' });
  }
  return out;
}
// The creature hides too. It's very sure that nobody can see it.
function petSpot(w, v, c) {
  const t = solids(w, v.x, v.z, 40)
    .filter((o) => o.e.kind === 'tree' && dist2(o.x, o.z, v.x, v.z) > 14)
    .sort((a, b) => dist2(a.x, a.z, c.x, c.z) - dist2(b.x, b.z, c.x, c.z))[0];
  if (!t) return null;
  const a = angleTo(v.x, v.z, t.x, t.z),
    b = bulk(c),
    x = t.x + Math.sin(a) * (0.9 + b * 0.8),
    z = t.z + Math.cos(a) * (0.9 + b * 0.8);
  return w.h(x, z) < 0 ? null : { x, z, tx: t.x, tz: t.z, found: false, there: false };
}
export function hideSelf(w, c, dt) {
  const p = w.small.game.pet;
  if (!p.there) {
    if (c.plan || c.order) {
      if (c.hold) dropHeld(w, c);
      c.plan = c.order = null;
    }
    if (goTo(w, c, p.x, p.z, 0.7, dt)) {
      p.there = true;
      c.anim = 'cower';
      c.animT = 0;
    }
    return;
  }
  c.ry = dampAngle(c.ry, angleTo(c.x, c.z, p.tx, p.tz), 5, dt);
  if (c.anim !== 'cower') {
    c.anim = 'cower';
    c.animT = 0;
  }
}
function stepHide(w, m, dt) {
  const G = m.game;
  if (!G) return;
  const was = G.t;
  G.t += dt;
  if (was < 0 && G.t >= 0) w.emit('small', { st: 'seek' });
  if (G.t < 0) return;
  // Anybody you've found comes along behind you.
  let n = 0;
  for (const k of G.kids.filter((o) => o.found).sort((a, b) => a.at - b.at)) {
    const T = m.trail[Math.min(m.trail.length - 1, 2 + n++ * 2)] || m,
      d = dist2(k.x, k.z, T.x, T.z);
    k.move = d > 0.25 ? Math.min(9.5, d * 3) : 0;
    if (k.move) {
      k.ry = dampAngle(k.ry, angleTo(k.x, k.z, T.x, T.z), 9, dt);
      k.x += ((T.x - k.x) / d) * k.move * dt;
      k.z += ((T.z - k.z) / d) * k.move * dt;
    }
    k.y = Math.max(0, w.h(k.x, k.z));
    k.st = G.done ? 'gawk' : 'loiter';
  }
  if (G.done) {
    if (G.t > G.end + 4.5) {
      m.game = null;
      w.emit('small', { st: 'over' });
    }
    return;
  }
  const v = w.s.villages.find((o) => o.id === G.vid);
  if (!v || dist2(m.x, m.z, v.x, v.z) > 78) {
    m.game = null;
    w.emit('small', { st: 'left' });
    return;
  }
  for (const k of G.kids) {
    k.t += dt;
    if (!k.found && dist2(k.x, k.z, m.x, m.z) < 1.75 && Math.abs(k.y - m.y) < 2.5) found(w, G, k);
  }
  const c = w.s.creature,
    p = G.pet;
  if (p && !p.found && dist2(c.x, c.z, m.x, m.z) < 2.2 + bulk(c)) {
    p.found = true;
    c.glad = 3;
    c.anim = 'dance';
    c.animT = 0;
    c.plan = null;
    w.fx('hearts', c.x, c.z, { y: c.y + 2.6 * bulk(c) });
    found(w, G, null);
  }
  if ((G.giggle -= dt) < 0) {
    const left = G.kids.filter((k) => !k.found);
    G.giggle = 2.4 + w.rand() * 1.8;
    const k = left[Math.floor(w.rand() * left.length)];
    if (k) {
      k.t = 0;
      w.emit('small', { st: 'giggle', x: k.x, y: k.y, z: k.z, stuck: G.t - (G.last || 0) > 18 });
    }
  }
}
function found(w, G, k) {
  G.last = G.t;
  if (k) {
    k.found = true;
    k.at = G.t;
    w.fx('spark', k.x, k.z, { y: k.y + 1 });
  }
  G.got++;
  w.emit('small', { st: 'found', n: G.got, of: G.pals, pet: !k });
  if (G.got < G.pals) return;
  G.done = true;
  G.end = G.t;
  const T = w.s.tiny,
    old = T.hide[w.s.isle],
    first = !old,
    best = first || G.t < old;
  if (best) T.hide[w.s.isle] = Math.round(G.t * 10) / 10;
  T.won++;
  w.emit('small', { st: 'won', t: G.t, best, first, isle: w.s.isle });
}
export const hiding = (w) => {
  const p = w.small?.game?.pet;
  return !!p && !p.found && !w.small.game.done && w.small.game.t > -COUNT;
};

// ---- keeping it
export function tidyTiny(s) {
  const o = s.tiny && typeof s.tiny === 'object' ? s.tiny : {},
    T = newTiny(),
    num = (v, a, b) => (Number.isFinite(v) ? clamp(v, a, b) : a),
    ok = (k) => /^[a-z]{3,8}$/.test(k);
  for (const [k, v] of Object.entries(o.beads || {}))
    if (ok(k) && Number.isInteger(v) && v > 0) T.beads[k] = v & ((1 << BEADS) - 1);
  for (const [k, v] of Object.entries(o.hide || {}))
    if (ok(k) && Number.isFinite(v) && v > 0) T.hide[k] = num(v, 0.1, 99999);
  T.been = Math.floor(num(o.been, 0, 1e6));
  T.won = Math.floor(num(o.won, 0, 1e6));
  T.photos = Math.floor(num(o.photos, 0, 1e6));
  for (const [k, v] of Object.entries(o.asks || {})) if (/^[a-z_]{2,24}$/.test(k) && v) T.asks[k] = 1;
  for (const [k, v] of Object.entries(o.winks || {})) if (ok(k) && Number.isInteger(v) && v > 0) T.winks[k] = v & 255;
  for (const [k, v] of Object.entries(o.woke || {}))
    if (ok(k) && Number.isFinite(v) && v > 0) T.woke[k] = num(v, 0.1, 99999);
  T.slept = Math.floor(num(o.slept, 0, 1e6));
  T.dreamt = typeof o.dreamt === 'string' && ok(o.dreamt) ? o.dreamt : null;
  T.book = typeof o.book === 'string' && /^[a-z0-9]{10}$/.test(o.book) ? o.book : null;
  for (const [k, v] of Object.entries(o.hand || {}))
    if (typeof v === 'string' && Object.hasOwn(HANDWEAR, v) && HANDWEAR[v].slot === k) T.hand[k] = v;
  s.tiny = T;
}

// The tune you made up on the thumb piano: [which tongue, how many eighth notes], or null for a rest.
export const TUNE_MOST = 48,
  TONGUES = 10,
  STEPS = 24;
// Which note of the scale each tongue is. They're picked so that any two of them get along.
export const DEGREE = [-3, -2, 0, 1, 2, 4, 5, 7, 8, 9];
// To and from the grid on the thumb piano: one tongue, or nothing, for every step. A note rings for up to half a bar.
export function gridOf(tune) {
  const g = Array(STEPS).fill(null);
  let t = 0;
  for (const [i, d] of tune) {
    if (i !== null && t < STEPS) g[t] = i;
    t += d;
  }
  return g;
}
export function tuneOf(grid) {
  const out = [];
  let rest = 0;
  for (let t = 0; t < STEPS;) {
    if (grid[t] === null) {
      rest++;
      t++;
      continue;
    }
    if (rest) {
      out.push([null, rest]);
      rest = 0;
    }
    let d = 1;
    while (d < 4 && t + d < STEPS && grid[t + d] === null) d++;
    out.push([grid[t], d]);
    t += d;
  }
  if (!out.length) return [];
  if (rest) out.push([null, rest]);
  return out.flatMap(([i, d]) =>
    d > 12
      ? [
          [i, 12],
          [i, d - 12],
        ]
      : [[i, d]],
  );
}
export function tidyTune(s) {
  s.tune = (Array.isArray(s.tune) ? s.tune : [])
    .filter(
      (n) =>
        Array.isArray(n) &&
        (n[0] === null || (Number.isInteger(n[0]) && n[0] >= 0 && n[0] < TONGUES)) &&
        Number.isInteger(n[1]) &&
        n[1] >= 1 &&
        n[1] <= 12,
    )
    .slice(0, TUNE_MOST)
    .map((n) => [n[0], n[1]]);
}
