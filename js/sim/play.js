// Playing, as opposed to ruling: the woolly ball, skipping stones, the old door on each island, paint, and the scrapbook.
import { ISLES } from './isles.js';
import { clamp, dist2 } from '../util.js';
import { TRIALS } from './trials.js';
import { TITANS } from './titans.js';
import { FINERY } from './growth.js';
import { SPECIES } from './brain.js';
import { onHomes } from './town.js';
import { rivalGets } from './rivals.js';
import { kindsOf } from './rings.js';
import { kinLand } from './kin.js';

// ---- the ball ----------------------------------------------------------------------------------
export const canPlay = (w) => !!w.s.creature && (w.s.wishes.lesson >= 7 || !!w.s.won);
export const record = (w) => (w.s.play ||= { rally: 0, best: 0, caught: 0, thrown: 0, skips: 0 });
export const theBall = (w) => w.s.things.find((t) => t.kind === 'ball' && !t.gone);
export function placeBall(w) {
  if (theBall(w) || !canPlay(w)) return null;
  const S = w.isle.spire;
  let at = { x: S.x + 8, z: S.z + 6 };
  for (let i = 0; i < 16; i++) {
    const a = i * 0.9 + 0.6,
      r = 8 + (i % 4) * 2,
      x = S.x + Math.cos(a) * r,
      z = S.z + Math.sin(a) * r;
    if (
      w.h(x, z) > 0.8 &&
      w.terrain.slopeAt(x, z) < 0.35 &&
      !w.s.things.some((t) => t.mode === 'rest' && dist2(t.x, t.z, x, z) < 2.5)
    ) {
      at = { x, z };
      break;
    }
  }
  const b = w.addThing('ball', at.x, at.z);
  b.touched = true;
  return b;
}
// It bounces, rolls downhill, floats, and comes back by itself if it goes out to sea.
export function stepBall(w, e, dt) {
  if (e.mode !== 'fly') return;
  e.out = (e.out || 0) + dt;
  if (e.out > 45) return w.remove(e); // lost or stuck: a new one turns up by the spire
  const R = 0.75;
  e.vy -= 20 * dt;
  e.x = clamp(e.x + e.vx * dt, -126, 126);
  e.y += e.vy * dt;
  e.z = clamp(e.z + e.vz * dt, -126, 126);
  e.roll = (e.roll || 0) + (Math.hypot(e.vx, e.vz) * dt) / R;
  const g = w.h(e.x, e.z),
    sea = g < -0.2 && e.y <= 0.05,
    floor = Math.max(g, sea ? 0 : g),
    sp = Math.hypot(e.vx, e.vz);
  const wall = w.nearest(w.s.buildings, e.x, e.z, (b) => e.y < b.y + 3, 2.1);
  if (wall) {
    const d = dist2(e.x, e.z, wall.x, wall.z) || 1,
      nx = (e.x - wall.x) / d,
      nz = (e.z - wall.z) / d,
      into = e.vx * nx + e.vz * nz;
    if (into < 0) {
      e.vx -= 1.7 * into * nx;
      e.vz -= 1.7 * into * nz;
      if (into < -6) w.emit('sfx', { name: 'boing', x: e.x, z: e.z });
    }
  }
  if (e.y > floor) return;
  e.touched = true;
  e.y = floor;
  if (e.by === 'god' && rivalGets(w, e)) return;
  if (sea) {
    if (e.vy < -6) {
      w.fx('splash', e.x, e.z, { y: 0 });
      w.emit('sfx', { name: 'splash', x: e.x, z: e.z });
    }
    e.vy = 0;
    const S = w.isle.spire,
      d = dist2(e.x, e.z, S.x, S.z) || 1;
    e.vx += (((S.x - e.x) / d) * 7 - e.vx) * dt * 1.5;
    e.vz += (((S.z - e.z) / d) * 7 - e.vz) * dt * 1.5;
    return;
  }
  if (g < 0.7 && e.vy > -4.5) {
    const S = w.isle.spire,
      d = dist2(e.x, e.z, S.x, S.z) || 1;
    e.vy = 0;
    e.vx += (((S.x - e.x) / d) * 5 - e.vx) * dt * 2;
    e.vz += (((S.z - e.z) / d) * 5 - e.vz) * dt * 2;
    return;
  } // the last wave carries it up the beach
  const sx = w.h(e.x + 0.6, e.z) - w.h(e.x - 0.6, e.z),
    sz = w.h(e.x, e.z + 0.6) - w.h(e.x, e.z - 0.6);
  if (e.vy < -4.5) {
    if (e.vy < -9) {
      w.fx('dust', e.x, e.z);
      w.emit('sfx', { name: 'boing', x: e.x, z: e.z });
    }
    e.vx = e.vx * 0.7 - sx * Math.abs(e.vy) * 0.35;
    e.vz = e.vz * 0.7 - sz * Math.abs(e.vy) * 0.35;
    e.vy = Math.abs(e.vy) * 0.6;
    return;
  }
  e.vy = 0;
  const slow = Math.exp(-1.7 * dt);
  e.vx = e.vx * slow - sx * 7 * dt;
  e.vz = e.vz * slow - sz * 7 * dt;
  // Anybody it rolls up to gives it a kick.
  if (sp < 7 && e.out < 15) {
    const f = w.nearest(w.s.folk, e.x, e.z, (o) => o.mode === 'walk' && !o.lost && !o.trial, 1.3);
    if (f && !(e.kicked > w.s.t)) {
      const a = w.rand() * 6.28;
      Object.assign(e, { vx: Math.cos(a) * 8, vz: Math.sin(a) * 8, vy: 6, kicked: w.s.t + 5 });
      w.emit('sfx', { name: 'cheer', x: e.x, z: e.z });
      return;
    }
  }
  // Grass stops it soon enough, even on a slope.
  e.still = sp < 1.3 ? (e.still || 0) + dt : 0;
  if ((sp < 0.5 && Math.hypot(sx, sz) < 0.45) || e.still > 1 || e.out > 20) {
    e.mode = 'rest';
    e.vx = e.vz = e.still = e.out = 0;
    kinLand(w, e, false); // it might have been asked for
    e.by = null;
  }
}
// You threw it. `s.play.rally` counts how many times it has gone back and forth.
export function ballThrown(w, e) {
  const P = record(w);
  P.thrown++;
  P.at = w.s.t;
  e.touched = false;
  e.out = 0;
  w.emit('ball', { st: 'thrown' });
}
export function ballCaught(w, e) {
  const P = record(w);
  if (!e.touched) {
    P.caught++;
    w.emit('ball', { st: 'caught' });
  }
}
export function ballBack(w, e) {
  const P = record(w),
    h = w.hand,
    c = w.s.creature,
    d = dist2(h.x, h.z, c.x, c.z),
    near = d < 55,
    tx = near ? h.x : c.x + Math.sin(c.ry) * 14,
    tz = near ? h.z : c.z + Math.cos(c.ry) * 14,
    far = Math.max(4, dist2(tx, tz, e.x, e.z)),
    T = clamp(0.75 + far / 26, 0.8, 2.2);
  Object.assign(e, {
    mode: 'fly',
    vx: (tx - e.x) / T,
    vz: (tz - e.z) / T,
    vy: 10 * T - ((e.y - Math.max(0, w.h(tx, tz))) / T) * 0.6,
    by: 'creature',
    touched: false,
    out: 0,
  });
  if (P.at && w.s.t - P.at < 45) {
    P.rally = w.s.t - (P.last || -99) < 75 ? P.rally + 1 : 1;
    P.last = w.s.t;
    const record_ = P.rally > P.best;
    if (record_) P.best = P.rally;
    P.at = 0;
    w.emit('ball', { st: 'back', n: P.rally, best: record_ });
  }
}

// ---- skipping stones ---------------------------------------------------------------------------
// A rock that comes in fast and flat bounces off the sea. Returns true if it did.
export function skip(w, e) {
  const flat = Math.hypot(e.vx, e.vz);
  if (e.kind !== 'rock' || !e.by || !e.thrown || flat < 11 || Math.abs(e.vy) > flat * 0.85) {
    skipped(w, e);
    return false;
  }
  e.skips = (e.skips || 0) + 1;
  e.y = 0.02;
  e.vy = Math.min(8.5, Math.abs(e.vy) * 0.52 + 1.6);
  e.vx *= 0.86;
  e.vz *= 0.86;
  w.fx('splash', e.x, e.z, { y: 0 });
  w.fx('ring', e.x, e.z, { y: 0.15 });
  w.emit('sfx', { name: 'plink', x: e.x, z: e.z, n: e.skips });
  if (e.skips === 1) w.emit('skipping', e);
  return true;
}
export function skipped(w, e) {
  const n = e.skips || 0;
  e.skips = 0;
  if (n < 2) return;
  const P = record(w),
    best = n > P.skips;
  if (best) P.skips = n;
  w.emit('skips', { n, best });
  if (best && n >= 4) remember(w, 'skips', `You skipped a stone ${n} times`);
}

// ---- the old doors -----------------------------------------------------------------------------
// A stone door stands on every island with a few pictures in front of it. Each picture wants something. Whatever has been
// given stays given, and when all of them glow the door opens. The pictures and the rhyme are the only clues.
export const WANTS = {
  tree: { say: 'something tall that grew here' },
  rock: { say: 'something heavy and still' },
  woollop: { say: 'something woolly' },
  food: { say: 'something to eat' },
  ball: { say: 'something that bounces' },
  creature: { say: 'very large feet' },
  hand: { say: 'an open hand, held still' },
  thump: { say: 'a rock thrown from far away' },
  fire: { say: 'fire', by: ['fireball', 'lightning'] },
  rain: { say: 'rain', by: ['rain'] },
  ward: { say: 'a shield', by: ['ward'] },
  gust: { say: 'wind', by: ['gust'] },
  lantern: { say: 'a light', by: ['lantern'] },
  frost: { say: 'frost', by: ['frost'] },
  bubble: { say: 'a bubble', by: ['bubble'] },
  bounty: { say: 'a feast from nowhere', by: ['bounty'] },
  flock: { say: 'birds', by: ['flock'] },
  dawn: { say: 'the morning', by: ['dawn'] },
};
export const DOORS = {
  home: {
    wants: ['tree', 'rock', 'hand'],
    paint: 'swirl',
    rhyme: 'One that grew, one that stayed, and one that waits and isn’t afraid.',
  },
  ember: {
    wants: ['fire', 'creature', 'rain'],
    paint: 'flames',
    rhyme: 'Warm my left, stand in my middle, and put me out again.',
  },
  snow: {
    wants: ['woollop', 'lantern', 'ball', 'frost'],
    paint: 'stars',
    rhyme: 'I’m cold. No, colder. Now leave a light on, and somebody to play with.',
  },
  tide: {
    wants: ['bubble', 'food', 'hand', 'thump'],
    paint: 'scales',
    rhyme: 'Knock from far off. Bring supper. Mind the bubbles.',
  },
  sand: {
    wants: ['rain', 'tree', 'gust', 'creature'],
    paint: 'checks',
    rhyme: 'I was a garden before I was a desert. Remind me.',
  },
  gloam: {
    wants: ['lantern', 'woollop', 'hand', 'thump'],
    paint: 'moons',
    rhyme: 'Everything is loud in the dark. Be quiet, then be loud.',
  },
  crown: {
    wants: ['tree', 'food', 'creature', 'bounty'],
    paint: 'rays',
    rhyme: 'Tell me what a day was like, back when we had them.',
  },
};
// Ground where nothing may be built: the old door, its stones, and statues.
export const nearDoor = (w, x, z, r) => {
  const D = w.s.spots.door;
  return [...(D ? [D, ...D.spots] : []), ...w.s.villages.map((v) => v.statue).filter(Boolean)].some(
    (p) => dist2(p.x, p.z, x, z) < r,
  );
};
export function placeDoor(w) {
  const S = w.isle.spire,
    s = w.s,
    avoid = [
      ...s.villages.map((v) => [v.x, v.z, 17]),
      ...(s.spots.trials || []).map((t) => [t.x, t.z, 15]),
      ...s.glyphs.map((g) => [g.x, g.z, 11]),
      ...s.fields.map((f) => [f.x, f.z, 12]),
      ...(s.titan ? [[s.titan.x, s.titan.z, 16]] : []),
      ...s.buildings.map((b) => [b.x, b.z, 11]),
      [S.x, S.z, 14],
    ];
  let best = null,
    top = -1e9;
  for (let i = 0; i < 220; i++) {
    const a = i * 2.39996,
      r = 14 + (i / 220) * 24,
      x = S.x + Math.cos(a) * r,
      z = S.z + Math.sin(a) * r,
      hs = [0, 1, 2, 3, 4, 5].map((k) => w.h(x + Math.cos(k * 1.05) * 6, z + Math.sin(k * 1.05) * 6)),
      h = w.h(x, z),
      low = Math.min(h, ...hs),
      high = Math.max(h, ...hs);
    if (low < 0.7) continue;
    const crowd = Math.min(0, ...avoid.map(([ax, az, ar]) => dist2(x, z, ax, az) - ar)),
      score = crowd * 3 - (high - low) * 4 - r * 0.1;
    if (score > top) {
      top = score;
      best = { x, z };
    }
  }
  best ||= { x: S.x + 18, z: S.z };
  const D = DOORS[s.isle],
    toMid = Math.atan2(-best.x, -best.z),
    ry = 0.5 + clamp(Math.atan2(Math.sin(toMid - 0.5), Math.cos(toMid - 0.5)), -0.7, 0.7),
    n = D.wants.length; // it faces the way the game is usually seen from
  s.spots.door = {
    x: best.x,
    z: best.z,
    ry,
    open: false,
    spots: D.wants.map((want, i) => {
      const a = ry + (i - (n - 1) / 2) * 0.72;
      return { want, x: best.x + Math.sin(a) * 6.4, z: best.z + Math.cos(a) * 6.4, lit: false };
    }),
  };
  // Nothing may stand on the stones, or tall between them and somebody looking at the door.
  const fx = best.x + Math.sin(ry) * 11,
    fz = best.z + Math.cos(ry) * 11;
  for (const e of [...s.things])
    if (
      (e.kind === 'tree' || e.kind === 'rock') &&
      e.mode === 'rest' &&
      !e.item &&
      (dist2(best.x, best.z, e.x, e.z) < 9.5 || (e.kind === 'tree' && dist2(fx, fz, e.x, e.z) < 6.5))
    )
      w.remove(e);
}
function light(w, D, p) {
  if (p.lit) return;
  p.lit = true;
  w.fx('ring', p.x, p.z, { y: w.h(p.x, p.z) + 1 });
  w.emit('sfx', { name: 'chime', x: p.x, z: p.z, n: D.spots.filter((o) => o.lit).length });
  w.emit('door', { st: 'lit', n: D.spots.filter((o) => o.lit).length, of: D.spots.length });
}
export function doorFeels(w, who, m, x, z) {
  const D = w.s.spots.door;
  if (!D || D.open) return;
  for (const p of D.spots)
    if (!p.lit && WANTS[p.want].by?.includes(m) && dist2(p.x, p.z, x, z) < 6) return light(w, D, p);
}
export function doorHit(w, e) {
  const D = w.s.spots.door;
  if (!D || D.open || e.kind !== 'rock' || !e.thrown) return;
  for (const p of D.spots) if (!p.lit && p.want === 'thump' && dist2(p.x, p.z, e.x, e.z) < 3) light(w, D, p);
}
// Rocks get thrown into the sea and woollops get eaten, and doors and stories need both. So they're never quite gone:
// with hardly any left another turns up straight away, and otherwise about one a day until there are enough.
const ENOUGH = { rock: [3, 12], woollop: [2, 6] };
function restock(w) {
  const s = w.s;
  if (s.isle === 'own' || !w.isle.scatter) return;
  for (const kind in ENOUGH) {
    const have = s.things.filter((t) => t.kind === kind && !t.gone && !t.trial && !t.stray).length,
      [few, some] = ENOUGH[kind];
    if (have >= some || (have >= few && w.rand() > 1 / 180)) continue;
    const a = w.rand() * 6.28,
      p = w.ashore(Math.cos(a) * 75, Math.sin(a) * 75);
    w.addThing(kind, p.x, p.z, { size: 0.7 + w.rand() * 0.4, hop: a });
    w.fx('splash', p.x, p.z);
    if (have < few)
      w.toast(
        kind === 'rock'
          ? 'The tide has rolled a rock up the beach.'
          : 'A woollop has washed up on the beach. It’s very wet and very cross.',
      );
  }
}

export function stepPlay(w, dt) {
  const s = w.s,
    D = s.spots.door;
  for (const e of s.things) if (e.kind === 'ball') stepBall(w, e, dt);
  if (s.t % 0.25 >= dt) return;
  if (s.t % 2 < dt) {
    const b = theBall(w);
    if (!b && canPlay(w) && placeBall(w)) w.emit('ball', { st: 'new' });
    if (b?.mode === 'rest' && w.h(b.x, b.z) < 0.4) Object.assign(b, { mode: 'fly', vx: 0, vy: 0, vz: 0, out: 0 });
  } // put down in the sea: let it float home
  if (s.t % 2 < dt) {
    stepStatues(w);
    restock(w);
  }
  if (!D || !s.creature) return;
  if (!D.open) {
    const h = w.hand,
      still = Math.hypot(h.x - (D.hx ?? 1e9), h.z - (D.hz ?? 1e9)) < 0.7 && !h.hold;
    D.hx = h.x;
    D.hz = h.z;
    D.wait = still ? (D.wait || 0) + 0.25 : 0;
    for (const p of D.spots) {
      if (p.lit) continue;
      const c = s.creature,
        W = p.want;
      if (WANTS[W].by || W === 'thump') continue;
      if (
        W === 'creature'
          ? dist2(c.x, c.z, p.x, p.z) < 2.4 + c.size * 0.4
          : W === 'hand'
            ? D.wait > 3 && dist2(h.x, h.z, p.x, p.z) < 2.2
            : s.things.some((t) => t.kind === W && t.mode === 'rest' && !t.trial && dist2(t.x, t.z, p.x, p.z) < 2.2)
      )
        light(w, D, p);
    }
    if (D.spots.every((p) => p.lit)) {
      D.open = true;
      D.at = s.t;
      delete D.hx;
      delete D.hz;
      delete D.wait;
      const id = DOORS[s.isle].paint;
      givePaint(w, id);
      s.god.wonder = Math.max(s.god.wonder, Math.min(Math.max(300, s.god.max || 0), s.god.wonder + 40));
      w.fx('dawn', D.x, D.z);
      w.emit('sfx', { name: 'door', x: D.x, z: D.z });
      w.emit('door', { st: 'open', paint: id });
      remember(w, `door_${s.isle}`, `The old door on ${ISLES[s.isle].name} opened`);
    }
  }
}

// ---- paint -------------------------------------------------------------------------------------
export const PAINTS = {
  spots: 'Spots',
  bands: 'Bands',
  swirl: 'Swirl',
  flames: 'Flames',
  stars: 'Stars',
  scales: 'Scales',
  checks: 'Checks',
  moons: 'Moons',
  rays: 'Sunrays',
  plaits: 'Plaits',
  glowworms: 'Glowworms',
};
export const TINTS = ['#f25f4c', '#ffb92e', '#fff6e4', '#22a890', '#3f77e8', '#a45cf0', '#2b2230', '#ff8fb0'];
export const paints = (s) => [
  ...new Set(['spots', 'bands', ...(s.paints || []).filter((p) => Object.hasOwn(PAINTS, p))]),
];
export function givePaint(w, id) {
  const list = (w.s.paints ||= []);
  if (!list.includes(id)) list.push(id);
}
export function paint(w, p, tint) {
  const c = w.s.creature;
  if (!c) return false;
  if (!p) {
    c.paint = null;
    return true;
  }
  if (!paints(w.s).includes(p)) return false;
  const first = !c.paint;
  c.paint = { p, c: clamp(Math.round(tint ?? c.paint?.c ?? 0), 0, TINTS.length - 1) };
  c.glad = 1.6;
  if (!(c.fresh > w.s.t)) {
    c.affection = clamp(c.affection + 0.04);
    c.fresh = w.s.t + 120;
  }
  if (first) {
    w.emit('marked');
    remember(w, 'paint', `${c.name} wore paint for the first time`);
  }
  return true;
}

// ---- statues -----------------------------------------------------------------------------------
// A village that believes in you carves your creature in stone, just as it looked that day, and it stays that way however
// the creature changes. If they stop believing, it comes down, and the next one shows what the creature has become.
function statueSpot(w, v) {
  for (const r of [6, 7, 5, 8])
    for (let i = 0; i < 20; i++) {
      const a = 1.2 + i * 2.39996,
        x = v.x + Math.cos(a) * r,
        z = v.z + Math.sin(a) * r;
      if (
        w.h(x, z) < 0.8 ||
        w.terrain.slopeAt(x, z) > 0.4 ||
        nearDoor(w, x, z, 6) ||
        onHomes(v, x, z, 3.3) ||
        w.s.buildings.some((b) => dist2(b.x, b.z, x, z) < (b.kind === 'store' ? 4.2 : 3.6)) ||
        w.s.fields.some((f) => dist2(f.x, f.z, x, z) < 6)
      )
        continue;
      return { x, z, ry: Math.atan2(x - v.x, z - v.z) };
    }
  return null;
}
export function stepStatues(w) {
  const s = w.s;
  for (const v of s.villages) {
    if (v.statue && !v.faithful) {
      w.fx('dust', v.statue.x, v.statue.z);
      w.emit('sfx', { name: 'crash', x: v.statue.x, z: v.statue.z });
      w.emit('statue', { st: 'down', v: v.name });
      v.statue = null;
      v.fell = true;
    }
    if (v.statue || !v.faithful || !canPlay(w) || (v.id === 'highcairn' && !v.fell && s.wishes.done.statue?.good !== 1))
      continue; // Highcairn has a story about its statue
    const at = statueSpot(w, v);
    if (!at) continue;
    const then = !v.fell && v.id !== 'highcairn' && s.album?.find((m) => m.key === `faith_${v.id}`),
      look = then?.look || lookOf(s.creature);
    v.statue = { ...at, at: s.t, day: then?.day || dayOf(s), look: { ...look, wear: { ...look.wear } } };
    w.emit('statue', { st: 'up', v: v.name, vid: v.id });
  }
}

// ---- the scrapbook -----------------------------------------------------------------------------
// Each moment is kept once, with what the creature looked like just then, so flicking through shows how it has changed.
export const lookOf = (c) => ({
  species: c.species,
  align: Math.round(c.align * 100) / 100,
  size: Math.round(c.size * 100) / 100,
  fat: Math.round((c.fat || 0) * 100) / 100,
  wear: { ...(c.wear || {}) },
  paint: c.paint ? { ...c.paint } : null,
  ...(c.rings?.length ? { rings: kindsOf(c.rings) } : {}),
});
export const dayOf = (s) => 1 + Math.floor(s.t / 360);
export function remember(w, key, text) {
  const s = w.s,
    list = (s.album ||= []);
  if (!s.creature || list.some((m) => m.key === key && key !== 'skips' && key !== 'rally')) return;
  const old = list.findIndex((m) => m.key === key);
  if (old >= 0) list.splice(old, 1);
  list.push({ key, text, day: dayOf(s), isle: s.isle, look: lookOf(s.creature) });
  if (list.length > 40) list.splice(1, 1);
  w.emit('album', { key });
}
// Whatever an old or odd file says, only things this game knows about get through.
const num = (v, d = 0) => (Number.isFinite(v) ? v : d),
  okPaint = (p) =>
    p && Object.hasOwn(PAINTS, p.p) ? { p: p.p, c: clamp(Math.round(num(p.c)), 0, TINTS.length - 1) } : null,
  list = (v) => (Array.isArray(v) ? v : []);
export const okLook = (l) => ({
  species: l.species,
  align: clamp(num(l.align), -1, 1),
  size: clamp(num(l.size, 1), 0.5, 12),
  fat: clamp(num(l.fat)),
  wear: Object.fromEntries(
    Object.entries(l.wear || {}).filter(([slot, id]) => Object.hasOwn(FINERY, id) && FINERY[id].slot === slot),
  ),
  paint: okPaint(l.paint),
  ...(kindsOf(l.rings) ? { rings: kindsOf(l.rings) } : {}),
});
export function tidyPlay(s) {
  if (s.paints) s.paints = [...new Set(list(s.paints).filter((p) => Object.hasOwn(PAINTS, p)))];
  if (s.creature?.paint) s.creature.paint = okPaint(s.creature.paint);
  for (const part of [s, ...Object.values(s.atlas || {})])
    for (const v of list(part.villages))
      if (v.statue) {
        const o = v.statue;
        v.statue =
          [o.x, o.z, o.ry].every(Number.isFinite) && o.look && Object.hasOwn(SPECIES, o.look.species)
            ? { x: o.x, z: o.z, ry: o.ry, at: num(o.at), day: num(o.day, 1), look: okLook(o.look) }
            : null;
      }
  if (s.album)
    s.album = list(s.album)
      .filter((m) => m && typeof m.text === 'string' && m.look && Object.hasOwn(SPECIES, m.look.species))
      .slice(-40)
      .map((m) => ({
        key: String(m.key),
        text: m.text,
        day: num(m.day, 1),
        isle: String(m.isle),
        look: okLook(m.look),
      }));
  if (s.play) {
    const p = s.play;
    s.play = Object.fromEntries(['rally', 'best', 'caught', 'thrown', 'skips'].map((k) => [k, num(p?.[k])]));
  }
  for (const [id, part] of [[s.isle, s], ...Object.entries(s.atlas || {})]) {
    const D = part.spots?.door;
    if (D && !DOORS[id]) delete part.spots.door;
    else if (
      D &&
      !(
        Array.isArray(D.spots) &&
        D.spots.length === DOORS[id].wants.length &&
        D.spots.every((p, i) => p?.want === DOORS[id].wants[i] && Number.isFinite(p.x) && Number.isFinite(p.z)) &&
        [D.x, D.z, D.ry].every(Number.isFinite)
      )
    )
      delete part.spots.door;
  }
}

// Which happenings are worth a page. World.emit asks here first.
const N = (w) => w.s.creature?.name || 'Your creature';
export const MOMENTS = {
  hatched: (w) => remember(w, 'hatched', `${N(w)} hatched`),
  changed: (w, { text }) => remember(w, `look_${text}`, text),
  // Only the last thing of each kind gets a page, or there'd be no room for anything else.
  ringstage: (w, { kind, stage, text }) => stage > 3 && remember(w, `ring_${kind}`, text),
  faithful: (w, v) => remember(w, `faith_${v.id}`, `${v.name} began to believe`),
  won: (w) => remember(w, `won_${w.s.isle}`, `All of ${w.isle.name} believed`),
  titan: (w, { id, st }) => {
    if (st === 'happy' || st === 'beaten')
      remember(w, `titan_${id}`, st === 'happy' ? `Made friends with ${TITANS[id].name}` : `Beat ${TITANS[id].name}`);
  },
  finery: (w, { id }) => remember(w, `wear_${id}`, `${N(w)} got something new to wear`),
  trial: (w, e) => {
    if (e.st === 'end' && e.medal === 'gold') remember(w, `gold_${e.id}`, `Gold at ${TRIALS[e.id].name}`);
  },
  ball: (w, e) => {
    if (e.st === 'back' && e.best && e.n >= 5) remember(w, 'rally', `Threw the ball back and forth ${e.n} times`);
  },
};
