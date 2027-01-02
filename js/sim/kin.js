// The grown ones: little ones that have gone to live on an island you've won. What each is worth saving sits in s.little.kin, and
// all of it is optional. How big it is, how far along its home is and what it does for a living are worked out from that, since an
// island that's folded up never ticks. What it's doing this minute is in w.little (kin: who lives here, guest: who's visiting).
// The rule at the top of little.js holds here too: nothing in this file touches what you or your creature are like, what villages
// believe, stories, challenges, rivals or giants, and it rolls little.js's own dice. What's in its yard is only for looking at.
import { clamp, dist2, angleTo, damp, dampAngle, smoothstep } from '../util.js';
import { ISLES } from './isles.js';
import { bulk } from './creature.js';
import { awake } from './titans.js';
import { startTussle, whyNoTussle } from './tussle.js';
import { nearDoor, theBall, placeBall } from './play.js';
import { SHELF, corked } from './whelks.js';
import { place as storyPlace } from './tales.js';
import { WANTS, WANT_IDS } from './wants.js';
import {
  TRICKS,
  TRICK_IDS,
  favorite,
  die,
  setAnim,
  noise,
  tell,
  body,
  calm,
  spare,
  scamper,
  faceTo,
  pass,
  fright,
  begin,
  doTrick,
  prop,
  errand,
  near,
  STICKS,
} from './little.js';

// ---- what it does for a living ------------------------------------------------------------------------
// Five kinds of work, from what it likes doing most, and three ways of going about each: kind, wicked, or neither.
const LINE = {
  water: 'garden',
  sprout: 'garden',
  stick: 'larder',
  berry: 'larder',
  pinch: 'larder',
  munch: 'larder',
  hug: 'friend',
  lull: 'friend',
  toe: 'friend',
  shoo: 'friend',
  jig: 'show',
  glow: 'show',
  bubble: 'show',
  tail: 'show',
};
export const JOBS = {
  garden: {
    1: ['Head gardener', 'Everything on its patch is green, and most of it is flowers.'],
    0: ['Grower of one enormous turnip', 'It has been told about small ones. It isn’t interested.'],
    '-1': ['Keeper of plants that bite', 'It waters them from as far away as it can reach.'],
  },
  larder: {
    1: ['Runs a stall', 'Everything’s free. It hasn’t understood shops, and nobody has told it.'],
    0: ['Swaps things for other things', 'You bring a boot, and you get a different boot.'],
    '-1': ['Collector of other people’s things', 'It’s all labeled MINE. Some of it’s labeled twice.'],
  },
  friend: {
    1: ['Looks after anybody who’s tired', 'People who aren’t tired have started coming.'],
    0: ['Runs a hotel for woollops', 'It has a list of rules. The woollops can’t read.'],
    '-1': ['In charge of hugs', 'They aren’t optional.'],
  },
  show: {
    1: ['Puts on a show every day', 'It’s the same show. It says it gets better.'],
    0: ['Rehearsing', 'It has been nearly ready for weeks.'],
    '-1': ['Puts on a show with the gate locked', 'There’s been a full house every night.'],
  },
  ruler: {
    1: ['Guards the island from things that aren’t there', 'Not one of them has got past it yet.'],
    0: ['Knocks things down, by appointment', 'It’s booked up until Thursday.'],
    '-1': ['King of a very small kingdom', 'The woollops are worried. That’s how it knows they’re loyal.'],
  },
};
export const JOB_IDS = Object.keys(JOBS);
// Kind, wicked or neither. It has to go a little further than the line before it turns, so a yard doesn't keep changing its mind.
const leaning = (a, was) => {
  const k = was === undefined ? 0.15 : 0.08;
  if (was === 1 && a > k) return 1;
  if (was === -1 && a < -k) return -1;
  return a > 0.15 ? 1 : a < -0.15 ? -1 : 0;
};
export const moodOf = (K) => K.mood ?? leaning(K.align || 0);
export const jobOf = (K) => K.job || LINE[favorite(K)] || 'ruler';
export const workOf = (K) => {
  const [title, text] = JOBS[jobOf(K)][moodOf(K)];
  return { id: jobOf(K), mood: moodOf(K), title, text };
};
// It only ever thinks about changing what it does when something has happened to it.
const rethink = (K) => {
  K.mood = leaning(K.align, K.mood);
  K.job = LINE[favorite(K)] || 'ruler';
};

// ---- settling in, and growing ------------------------------------------------------------------------
// A point for every day it has lived there, wherever you were, up to a dozen. More for the things it has wanted, and for company.
const DAYS = 12,
  FULL = 16;
export const HOMES = [0, 3, 8, FULL]; // points to a lean-to, a hut, and a place that's really its own
export const points = (s, K) => clamp(s.t / 360 + 1 - (K.day || 1), 0, DAYS) + (K.plus || 0);
export const stageOf = (s, K) => HOMES.findLastIndex((n) => points(s, K) >= n);
export const homeOf = (s, K) =>
  [
    'a nest',
    'a lean-to',
    'a hut',
    { 1: 'a house with a garden on the roof', 0: 'a house with two chimneys', '-1': 'a small fort' }[moodOf(K)],
  ][stageOf(s, K)];
export const SHARE = 0.62; // how much of the big one it grows to
export const sizeOf = (s, K) => {
  const full = Math.max(K.size, SHARE * (s.creature?.size || 0));
  return K.size + (full - K.size) * smoothstep(0, 1, clamp(points(s, K) / FULL));
};
// For anybody who needs the grown ones and not their business: who they are, and where. align runs from -1, wicked, to 1, kind.
// size is the same scale as your creature's. favorite is one of TRICKS.
export const family = (s) =>
  (s.little?.kin || []).map((K) => ({
    name: K.name,
    species: K.species,
    align: K.align,
    size: sizeOf(s, K),
    favorite: favorite(K),
    isle: K.isle,
  }));

// ---- its yard ----------------------------------------------------------------------------------------
// Where things are, from the middle of the yard, with +z toward whoever's coming up the path.
export const PLOT = {
  home: [0, -4.2],
  work: [-5.6, 1.2],
  yard: [0.8, 3.4],
  left: [
    [6, -2.8],
    [7.2, 1.6],
    [4.9, 5.6],
  ],
  shelf: [3.3, 8.7],
};
export const ROOM = 9.5;
export const inYard = (K, [dx, dz]) => {
  const [X, Z, a] = K.yard,
    c = Math.cos(a),
    n = Math.sin(a);
  return { x: X + dx * c + dz * n, z: Z - dx * n + dz * c };
};
// Flat enough, dry, and clear of everybody, not too far from the Spire. It's chosen once and kept.
function findYard(w) {
  const s = w.s,
    S = w.isle.spire,
    T = s.titan,
    keep = [...s.glyphs, ...(s.spots.trials || []), ...s.shells.filter((g) => !g.found)],
    pit = [w.isle.lake, w.isle.crater].filter(Boolean),
    // where stories and letters put things out
    tales = s.villages.flatMap((v) => ['edge', 'wild', 'level'].map((at) => storyPlace(w, at, v)));
  let best = null,
    score = 1e9;
  for (let i = 0; i < 420; i++) {
    const a = i * 2.39996,
      r = 17 + Math.sqrt(i / 420) * 62,
      x = S.x + Math.sin(a) * r,
      z = S.z + Math.cos(a) * r,
      h = w.h(x, z);
    if (Math.hypot(x, z) > 104 || h < 1.1 || nearDoor(w, x, z, 12)) continue;
    let q = (r - 17) * 0.16 + w.terrain.slopeAt(x, z) * 16;
    for (const d of [5, ROOM])
      for (let j = 0; j < 8; j++) {
        const o = w.h(x + Math.cos(j * 0.785) * d, z + Math.sin(j * 0.785) * d);
        if (o < 0.7) q += 30;
        q += Math.max(0, Math.abs(o - h) - 0.5) * 1.6;
      }
    for (const g of keep) if (dist2(g.x, g.z, x, z) < ROOM + 2) q += 60;
    for (const p of pit) if (dist2(p.x, p.z, x, z) < ROOM + p.r) q += 200;
    for (const p of tales) if (dist2(p.x, p.z, x, z) < ROOM) q += 20;
    for (const b of s.buildings) q += dist2(b.x, b.z, x, z) < ROOM + 5 ? 60 : 0;
    for (const v of s.villages) q += dist2(v.x, v.z, x, z) < 27 ? 25 : 0; // leave them room to build
    for (const f of s.fields) if (dist2(f.x, f.z, x, z) < ROOM + 3) q += 40;
    if (T && dist2(T.x, T.z, x, z) < 24) q += 60;
    if (q > score) continue;
    for (const t of s.things)
      if (t.mode === 'rest' && dist2(t.x, t.z, x, z) < ROOM)
        q += { tree: 3, boulder: 14, rock: 0.6 }[t.kind] || (t.item ? 25 : 0);
    if (q < score) {
      score = q;
      best = { x, z };
    }
  }
  best ||= w.ashore(S.x + 20, S.z + 14);
  const n = (v) => Math.round(v * 10) / 10;
  return [n(best.x), n(best.z), Math.round(angleTo(best.x, best.z, S.x, S.z) * 100) / 100];
}

// ---- turning up -------------------------------------------------------------------------------------
export function newKin(w, K, from = null) {
  // Somebody may have built a house on it since. Then it finds somewhere else.
  const [X, Z] = K.yard || [];
  if (!K.yard || w.s.buildings.some((b) => dist2(b.x, b.z, X, Z) < ROOM)) K.yard = findYard(w);
  if (K.mood === undefined || !K.job) rethink(K);
  const at = from || inYard(K, PLOT.yard),
    size = sizeOf(w.s, K);
  return {
    L: K,
    kin: true,
    home: inYard(K, [0, -1.4]),
    b: Object.assign(body(at.x, at.z, size), { idle: 12 + (from ? 8 : 0), greet: from ? 0 : 30 }),
  };
}
const kinOf = (s, isle) => (s.little?.kin || []).find((k) => k.isle === isle);
export const visiting = (s) => (s.little?.guest ? kinOf(s, s.little.guest.isle) || null : null);
// Asks one over from its own island. It comes in by the nearest beach.
export const STAY = 300;
export function whyNoVisit(w, isle) {
  const s = w.s,
    K = kinOf(s, isle);
  if (!K) return 'Nobody lives there.';
  if (isle === s.isle) return `${K.name} lives here already.`;
  if (s.little.guest)
    return s.little.guest.isle === isle ? `${K.name} is on its way, or here.` : 'One visitor at a time.';
  if (s.little.st === 'leave') return 'There’s a goodbye going on.';
  if (!calm(w)) return 'Not just now. It’s too busy here.';
  return null;
}
export function invite(w, isle) {
  if (whyNoVisit(w, isle)) return false;
  w.s.little.guest = { isle, t: -14 };
  tell(w, 'invited', { name: kinOf(w.s, isle).name });
  return true;
}
// Time it was getting back.
export function sendHome(w) {
  const G = w.s.little?.guest;
  if (G) G.t = Math.max(G.t, STAY + 0.01);
}
function beachFor(w) {
  const c = w.s.creature,
    p = w.shore(c.x, c.z),
    a = Math.atan2(p.x, p.z);
  return { x: p.x + Math.sin(a) * 16, z: p.z + Math.cos(a) * 16, a };
}
function stepGuest(w, R, dt) {
  const G = w.s.little?.guest,
    K = G && visiting(w.s);
  // You've sailed on, so it has gone home by itself.
  if (!K || G.at !== w.s.isle) {
    R.guest = null;
    goneHome(w, K);
    return;
  }
  G.t += dt;
  if (!R.guest) {
    if (G.t < 0 || !calm(w)) return;
    // Already here when the game was saved: it's beside your creature. Otherwise it has the sea to get across.
    const c = w.s.creature,
      p = G.t > 5 ? { x: c.x + bulk(c) + 2, z: c.z } : beachFor(w),
      size = sizeOf(w.s, K);
    R.guest = {
      L: K,
      kin: true,
      guest: true,
      home: null,
      b: Object.assign(body(p.x, p.z, size), { ry: (p.a || 0) + Math.PI, greet: 40, idle: 16, wade: G.t <= 5 }),
    };
    R.guest.b.size = size;
    return;
  }
  if (G.t > STAY && !R.guest.b.leave && !R.guest.b.act && calm(w)) {
    R.guest.b.leave = 1;
    endGame(w, R, R.guest); // it can't take the ball with it
    R.guest.b.trick = R.guest.b.come = null;
    tell(w, 'guestbye', { name: K.name });
  }
}
// It goes home with something from the island it's been to, and puts it out on its shelf.
export const SOUVENIR = {
  home: 'a turnip with a face',
  ember: 'a rock that’s still warm',
  snow: 'most of a snowball',
  tide: 'a crab that won’t leave',
  sand: 'a bucket of desert',
  gloam: 'some dark, in a jar',
  crown: 'a bit of the quiet, wrapped up',
  own: 'a lump of somewhere new',
};
function goneHome(w, K) {
  const G = w.s.little.guest;
  delete w.s.little.guest;
  const isle = G.at || w.s.isle;
  if (!K || G.t < 20 || K.isle === isle) return;
  K.plus = Math.min(60, (K.plus || 0) + 1);
  if (!K.got?.includes(isle)) (K.got ||= []).push(isle);
  tell(w, 'guestgone', { name: K.name, isle: K.isle, got: SOUVENIR[isle] });
}

// ---- every step --------------------------------------------------------------------------------------
export function stepKinfolk(w, R, dt) {
  const c = w.s.creature;
  if (c.order) R.called = w.s.t;
  if (w.s.little?.guest) {
    w.s.little.guest.at ||= w.s.isle;
    stepGuest(w, R, dt);
  } else R.guest = null;
  for (const who of [R.kin, R.guest]) if (who) stepKin(w, R, who, dt);
}
const reach = (w, b) => dist2(w.hand.x, w.hand.z, b.x, b.z);
// What it's being asked to do right now, for the card on the screen.
export const busy = (who) => who?.b.game || who?.b.lesson || null;

function stepKin(w, R, who, dt) {
  const { b, L: K } = who,
    s = w.s,
    c = s.creature,
    big = bulk(c),
    size = b.size;
  pass(w, b, K, dt);
  b.size = damp(size, sizeOf(s, K), 0.5, dt);
  b.roll = 0;
  // In the ring with the big one: the tussle moves it about.
  const T = s.tussle;
  if (T?.by === 'kin' && T.foe.isle === K.isle) {
    const { x, z, y, ry, anim, animT, move, glad, sad } = T.foe;
    Object.assign(b, { x, z, y, ry, anim, animT, move, glad, sad, act: null, come: 0, greet: 0, trick: null });
    who.ring = true;
    return;
  }
  if (who.ring) {
    who.ring = false;
    b.glad = 2;
    b.idle = 20;
  }
  if (b.fly) return soar(w, R, who, dt);
  const from = fright(w, b);
  if (from && !b.trick) b.scare = 2.5;
  if (b.scare > 0) {
    b.trick = b.act = b.lesson = null;
    endGame(w, R, who);
    return setAnim(b, 'cower');
  }
  if (b.fall > 0) {
    b.fall -= dt;
    return setAnim(b, 'sit');
  }
  const quiet = calm(w);
  if (!quiet) {
    b.trick = b.lesson = b.act = null;
    endGame(w, R, who);
    // It gets out of everybody's way: behind the big one if it's visiting, and home if it lives here.
    const at = who.home || {
      x: c.x - Math.sin(c.ry) * (big + b.size + 3),
      z: c.z - Math.cos(c.ry) * (big + b.size + 3),
    };
    if (scamper(w, b, at.x, at.z, 1.5, dt, 0.8)) {
      faceTo(b, c.x, c.z, dt);
      setAnim(b, 'look');
    }
    return;
  }
  if (b.leave) return leaving(w, R, who, dt);
  if (b.wade) return wade(w, b, dt);
  if (b.act) {
    if (b.act.work && K.want && b.w) stepWant(w, R, who, dt, true);
    return b.act && perform(w, R, who, dt);
  }
  if (b.game) return stepCatch(w, R, who, dt);
  if (b.lesson) return stepLesson(w, R, who, dt);
  if (b.greet > 0) return greet(w, R, who, dt);
  if (b.trick) return doTrick(w, R, who, dt);
  if (b.come > 0) {
    b.come -= dt;
    const h = w.hand;
    if (reach(w, b) < 90 && !scamper(w, b, h.x, h.z, 3 + b.size * 1.6, dt)) return;
    faceTo(b, h.x, h.z, dt);
    return setAnim(b, 'idle');
  }
  if (who.guest) return helping(w, R, who, dt);
  if (stepWant(w, R, who, dt)) return;
  if (w.night && s.isle !== 'gloam') {
    if (scamper(w, b, who.home.x, who.home.z, 0.8, dt, 0.5)) setAnim(b, 'sleep');
    return;
  }
  working(w, R, who, dt);
}
function greet(w, R, who, dt) {
  const { b, L: K } = who,
    c = w.s.creature,
    big = bulk(c),
    d = dist2(b.x, b.z, c.x, c.z);
  b.greet -= dt;
  if (!b.met) {
    if (!scamper(w, b, c.x, c.z, big * 0.8 + b.size + 0.6, dt, 0.8) && b.greet > 1) return;
    b.met = true;
    b.greet = 7;
    b.glad = 6;
    w.fx('hearts', b.x, b.z, { y: b.y + b.size * 2.6 });
    noise(w, who, 'hello', { v: 1 });
    tell(w, 'greet', { name: K.name, k: favorite(K), guest: !!who.guest });
  }
  if (d > big * 1.4 + 3) scamper(w, b, c.x, c.z, big + b.size + 0.8, dt);
  else {
    faceTo(b, c.x, c.z, dt);
    setAnim(b, 'idle');
  }
}

// ---- putting on a performance -----------------------------------------------------------------------
// A list of small things to do one after another. ACTS: go somewhere, do a pose, hop, dig, face, perch on the big one's head,
// fx, prop, tell.
function play(who, list, then = null, at = null) {
  const b = who.b;
  b.trick = b.go = null;
  b.come = 0;
  b.act = { list, i: 0, t: 0, then, at };
}
const place = (w, who, to, A) => {
  const { b, L: K } = who,
    c = w.s.creature,
    S = w.isle.spire;
  if (Array.isArray(to)) return { ...inYard(K, to), r: 0.7 };
  if (to === 'yard') return K.isle === w.s.isle ? { ...inYard(K, PLOT.yard), r: 0.8 } : { x: b.x, z: b.z, r: 1 };
  if (to === 'spire') return { ...S, r: 5 + b.size * 0.6 };
  if (to === 'big') return { ...c, r: bulk(c) * 0.9 + b.size + 0.8 };
  if (to === 'hand') return { ...w.hand, r: 2 + b.size };
  if (to === 'sea') {
    const p = w.shore(b.x, b.z);
    return { ...p, r: 1 };
  }
  return { ...(A.at || b), r: 0.8 + b.size * 0.8 }; // whatever was just put down
};
const says = (w, who, text, o = {}) =>
  tell(w, 'says', {
    text: fill(w, who.L, text),
    name: who.L.name,
    ...o,
  });
export const fill = (w, K, text) =>
  text.replaceAll('{k}', K.name).replaceAll('{big}', w.s.creature?.name || 'your creature');

function perform(w, R, who, dt) {
  const { b } = who,
    A = b.act,
    c = w.s.creature,
    step = A.list[A.i];
  if (!step) {
    b.act = null;
    b.idle = Math.max(b.idle, 8);
    A.then?.();
    return;
  }
  const [verb, p, q] = step,
    next = () => {
      A.i++;
      A.t = 0;
      A.to = null;
    };
  A.t += dt;
  if (verb === 'go') {
    A.to ||= place(w, who, p, A);
    if (p === 'big') Object.assign(A.to, { x: c.x, z: c.z });
    if (scamper(w, b, A.to.x, A.to.z, A.to.r, dt, 0.9) || A.t > 16) {
      if (p === 'sea') b.ry = Math.atan2(b.x, b.z);
      else if (p === 'yard') faceTo(b, w.hand.x, w.hand.z, 0.3);
      else faceTo(b, p === 'spire' ? w.isle.spire.x : A.to.x, p === 'spire' ? w.isle.spire.z : A.to.z, 1);
      next();
    }
  } else if (verb === 'do') {
    if (A.t <= dt * 1.5) {
      b.anim = '';
      if (p === 'roar') noise(w, who, 'roar', { v: 0.45, rate: 1.3 });
      if (p === 'dance') noise(w, who, 'giggle', { rate: 1.2 });
    }
    setAnim(b, p);
    if (A.t > q) next();
  } else if (verb === 'hop') {
    b.lift = Math.abs(Math.sin(A.t * 7)) * 0.5 * b.size;
    b.glad = 0.3;
    setAnim(b, 'idle');
    if (A.t > p) next();
  } else if (verb === 'dig') {
    setAnim(b, 'squat');
    b.ry += Math.sin(A.t * 9) * dt * 2;
    if ((A.puff = (A.puff || 0) - dt) < 0) {
      A.puff = 0.45;
      w.fx('dust', b.x - Math.sin(b.ry) * b.size, b.z - Math.cos(b.ry) * b.size);
    }
    if (A.t > p) next();
  } else if (verb === 'face') {
    faceTo(b, c.x, c.z, dt * 2);
    setAnim(b, 'idle');
    if (A.t > 0.7) next();
  } else if (verb === 'perch') {
    // Up on the big one's head, holding on by the ears.
    if (A.t <= dt * 1.5) {
      noise(w, who, 'giggle', { rate: 1.2 });
      tell(w, 'perch', { name: who.L.name, secs: p });
    }
    const up = smoothstep(0, 1, clamp(A.t / 0.8));
    b.x = damp(b.x, c.x, 9, dt);
    b.z = damp(b.z, c.z, 9, dt);
    b.y = w.h(c.x, c.z) * (1 - up) + (c.y + bulk(c) * 2.62) * up;
    b.ry = dampAngle(b.ry, c.ry, 6, dt);
    setAnim(b, Math.floor(A.t / 2) % 2 ? 'look' : 'dance');
    b.glad = 0.3;
    if (A.t > p) {
      const r = bulk(c) + b.size + 1,
        o = w.ashore(c.x + Math.sin(c.ry) * r, c.z + Math.cos(c.ry) * r);
      Object.assign(b, { x: o.x, z: o.z });
      w.fx('dust', b.x, b.z);
      next();
    }
  } else {
    if (verb === 'fx') {
      if (p === 'hearts') w.fx('hearts', b.x, b.z, { y: b.y + b.size * 2.5 });
      else if (p === 'splash') {
        const a = Math.atan2(b.x, b.z);
        w.fx('splash', b.x + Math.sin(a) * 5, b.z + Math.cos(a) * 5, { y: 0 });
        w.emit('sfx', { name: 'splash', x: b.x, z: b.z });
      } else if (p === 'party') w.fx('party', b.x, b.z, { y: b.y + b.size * 2.4 });
      else {
        w.fx('dust', b.x, b.z, { big: p === 'crash' });
        w.emit('sfx', { name: 'thud', x: b.x, z: b.z, v: 0.6 });
      }
    } else if (verb === 'tell') says(w, who, p.replaceAll('{n}', String(b.flew || 0)));
    else if (verb === 'prop') prop(w, R, p, b.x, b.z, q, { who: b, s: 0.5 + b.size * 0.6 });
    next();
  }
}

// ---- an ordinary day --------------------------------------------------------------------------------
const WORK = {
  garden: [
    ['go', PLOT.work],
    ['do', 'cast', 2.4],
  ],
  larder: [
    ['go', PLOT.work],
    ['do', 'inspect', 2.4],
    ['do', 'give', 1],
  ],
  friend: [
    ['go', PLOT.work],
    ['do', 'pat', 3],
  ],
  show: [
    ['go', PLOT.work],
    ['do', 'dance', 5],
    ['do', 'give', 0.8],
  ],
  ruler: [
    ['go', PLOT.work],
    ['do', 'strut', 2.4],
    ['do', 'sit', 4],
  ],
};
const TWIST = {
  // How a wicked one goes about the same thing, and the ones who can't decide.
  'garden-1': [
    ['go', PLOT.work],
    ['do', 'cast', 1.4],
    ['do', 'dodge', 0.8],
  ],
  'larder-1': [
    ['go', PLOT.work],
    ['do', 'grab', 1],
    ['do', 'inspect', 3],
  ],
  'friend-1': [
    ['go', PLOT.work],
    ['do', 'pat', 2],
    ['do', 'strut', 1.6],
  ],
  'ruler-1': [
    ['go', PLOT.work],
    ['do', 'sit', 6],
    ['do', 'roar', 1.5],
  ],
  ruler0: [
    ['go', PLOT.work],
    ['do', 'smash', 1.1],
    ['do', 'look', 1.5],
  ],
  ruler1: [
    ['go', PLOT.work],
    ['do', 'look', 4],
    ['do', 'brace', 1.2],
  ],
};
function working(w, R, who, dt) {
  const { b, L: K } = who,
    h = w.hand;
  b.idle -= dt;
  if (b.go) {
    if (scamper(w, b, b.go.x, b.go.z, 0.5, dt, 0.45) || (b.go.t -= dt) < 0) b.go = null;
    return;
  }
  setAnim(b, 'idle');
  if (reach(w, b) < 18) faceTo(b, h.x, h.z, dt);
  if (b.idle > 0) {
    if (die(R) < dt / 9) {
      const p = inYard(K, [(die(R) - 0.5) * 9, 1 + die(R) * 6]);
      if (w.h(p.x, p.z) > 0.6) b.go = { ...p, t: 14 };
    }
    return;
  }
  b.idle = 14 + die(R) * 16;
  const due = !!w.s.won && w.s.t - (K.at ?? -1e9) > 360, // what it likes best comes first, once a day
    roll = due ? 0.6 : die(R),
    { id, mood } = workOf(K);
  if (roll < 0.55) {
    const list = TWIST[id + mood] || WORK[id];
    play(who, id === 'garden' ? [...list, ['prop', 'puddle', 12]] : list);
    b.act.work = true;
  } else begin(w, R, who, roll < 0.85 ? favorite(K) : another(R, K), false);
}
// Something else it knows how to do.
const another = (R, K) => {
  const list = TRICK_IDS.filter((k) => k !== 'toe' && (K.like?.[k] || 0) > 0.25);
  return list.length ? list[Math.floor(die(R) * list.length)] : favorite(K);
};

// ---- visiting ---------------------------------------------------------------------------------------
function wade(w, b, dt) {
  const c = w.s.creature,
    dry = w.h(b.x, b.z) > 0.2;
  b.swim = clamp((b.swim ?? 1) + (dry ? -2 : 0) * dt);
  scamper(w, b, c.x, c.z, 2, dt, dry ? 0.8 : 0.45);
  b.y = Math.max(w.h(b.x, b.z), -0.95 * b.size * b.swim);
  if (!dry && (b.stroke = (b.stroke || 0) - dt) < 0) {
    b.stroke = 0.8;
    w.fx('splash', b.x, b.z, { y: 0 });
  }
  if (dry && b.swim <= 0) b.wade = false;
}
function leaving(w, R, who, dt) {
  const { b, L: K } = who,
    c = w.s.creature;
  b.leave += dt;
  if (b.leave < 5) {
    if (scamper(w, b, c.x, c.z, bulk(c) * 0.7 + b.size * 0.7, dt)) {
      faceTo(b, c.x, c.z, dt);
      if (b.anim !== 'pat') w.fx('hearts', b.x, b.z, { y: b.y + b.size * 2.4 });
      setAnim(b, 'pat');
    }
    return;
  }
  b.shore ||= w.shore(b.x, b.z);
  const wet = w.h(b.x, b.z) < -0.2;
  if (!wet && !b.off && b.leave < 40 && !scamper(w, b, b.shore.x, b.shore.z, 1, dt, 0.8)) return;
  if (!b.off) {
    b.off = b.leave;
    noise(w, who, 'hello', { v: 1 });
  }
  const a = Math.atan2(b.x, b.z);
  scamper(w, b, b.x + Math.sin(a) * 8, b.z + Math.cos(a) * 8, 0.5, dt, 0.35);
  b.swim = Math.min(1, (b.swim || 0) + dt);
  b.y = Math.max(w.h(b.x, b.z), -0.95 * b.size * b.swim);
  if ((b.stroke = (b.stroke || 0) - dt) < 0) {
    b.stroke = 0.8;
    w.fx('splash', b.x, b.z, { y: 0 });
  }
  if (b.leave - b.off > 7) {
    R.guest = null;
    goneHome(w, K);
  }
}
// It keeps near the two of you and does what it does best. Twice in a visit that's really some use.
function helping(w, R, who, dt) {
  const { b, L: K } = who,
    s = w.s,
    c = s.creature,
    G = s.little.guest,
    L = s.little,
    far = dist2(b.x, b.z, c.x, c.z);
  if (far > 16 + bulk(c) * 2) return void scamper(w, b, c.x, c.z, bulk(c) + b.size + 4, dt, 0.8);
  setAnim(b, 'idle');
  faceTo(b, c.x, c.z, dt);
  if ((b.idle -= dt) > 0) return;
  b.idle = 20 + die(R) * 14;
  if (!G.gave && L.st === 'sticks' && L.n + (L.coat || 0) < STICKS) {
    G.gave = true;
    L.coat = (L.coat || 0) + 1;
    play(who, [
      ['go', 'big'],
      ['do', 'give', 1],
      ['fx', 'hearts'],
      ['tell', '{k} has brought a stick from home for the nest. It’s a very good stick.'],
    ]);
    return;
  }
  if (!G.found && G.t > 90) {
    G.found = true;
    return void findWhelk(w, R, who);
  }
  begin(w, R, who, die(R) < 0.7 ? favorite(K) : another(R, K), false);
}
// Down to the tideline, and back with a shell with a miracle in it. It goes straight on the shelf, so nothing else about what
// washes up changes.
function findWhelk(w, R, who, done) {
  const list = corked().filter((m) => m !== 'mighty'),
    good = {
      garden: ['rain', 'grove'],
      larder: ['bounty'],
      friend: ['mend', 'slumber'],
      show: ['lantern', 'bubble'],
      ruler: ['ward', 'gust'],
    },
    bad = {
      garden: ['grove'],
      larder: ['bounty'],
      friend: ['slumber'],
      show: ['lantern'],
      ruler: ['fireball', 'lightning'],
    },
    { id, mood } = workOf(who.L),
    suits = (mood < 0 ? bad : good)[id].filter((m) => list.includes(m)),
    m =
      suits.length && die(R) < 0.6 ? suits[Math.floor(die(R) * suits.length)] : list[Math.floor(die(R) * list.length)];
  play(
    who,
    [
      ['go', 'sea'],
      ['do', 'grab', 1.2],
      ['go', 'hand'],
      ['do', 'give', 1],
    ],
    () => {
      done?.();
      const shelf = (w.s.shelf ||= []);
      if (shelf.length >= SHELF)
        return says(
          w,
          who,
          '{k} found you a whelk, saw that your shelf is full, and threw it back to wash up again later.',
        );
      shelf.push(m);
      w.fx('hearts', who.b.x, who.b.z, { y: who.b.y + who.b.size * 2.4 });
      tell(w, 'whelk', { name: who.L.name, m });
    },
  );
}

// ---- things to do together ---------------------------------------------------------------------------
// Anybody who's here: the one that lives here, and the one that's visiting.
export const kinHere = (w) => w.little?.kin || null;
export const guestHere = (w) => w.little?.guest || null;
export const kinBy = (w, e) => [kinHere(w), guestHere(w)].find((o) => o && o.b === e) || null;
const ready = (w, who) => {
  const b = who?.b;
  if (!b) return 'Nobody’s here.';
  if (!calm(w)) return 'Not just now. There’s something else going on.';
  if (b.wade || b.leave || b.fly || b.scare > 0) return `${who.L.name} is busy.`;
  return null;
};
const dusty = (w, who) => {
  const b = who.b;
  b.trick = b.act = b.lesson = b.go = null;
  b.greet = b.come = 0;
  endGame(w, w.little, who);
};
export function callOver(w, who) {
  if (ready(w, who)) return false;
  dusty(w, who);
  who.b.come = 50;
  noise(w, who, 'hello');
  return true;
}
// A little company does it good. Once a day each, and never as much as getting something it wants.
function company(w, K, k, n) {
  const day = Math.floor(w.s.t / 360);
  if ((K.met ||= {})[k] === day) return;
  K.met[k] = day;
  K.plus = Math.min(60, (K.plus || 0) + n);
}

// Catch. It fetches the ball, throws it to you, and runs for it when you throw it back. Your creature's own game with the ball has
// its own records, and this isn't counted in those.
export const whyNoCatch = (w, who) => {
  const e = theBall(w);
  return ready(w, who) || (e && e.mode === 'held' && w.hand.hold !== e.id ? 'Somebody has the ball.' : null);
};
export function startCatch(w, who) {
  if (whyNoCatch(w, who)) return false;
  const e = theBall(w) || placeBall(w);
  if (!e) return false;
  dusty(w, who);
  who.b.game = { st: w.hand.hold === e.id ? 'wait' : 'fetch', id: e.id, n: 0, t: 0 };
  return true;
}
export function endGame(w, R, who) {
  const G = who?.b.game;
  if (!G) return;
  who.b.game = null;
  const e = w.get(G.id);
  if (e && e.mode === 'held' && w.hand.hold !== e.id && w.s.creature.hold !== e.id)
    Object.assign(e, { mode: 'rest', y: Math.max(0, w.h(e.x, e.z)) });
  if (G.n) tell(w, 'catchover', { name: who.L.name, n: G.n });
}
// You've let go of the ball. Is this a throw for one of them? Then your creature leaves it alone.
export function forKin(w, e) {
  const who = [kinHere(w), guestHere(w)].find((o) => o?.b.game?.id === e.id);
  if (!who) return false;
  Object.assign(e, { touched: false, out: 0 });
  Object.assign(who.b.game, { st: 'run', t: 0, mine: e.thrown });
  return true;
}
function stepCatch(w, R, who, dt) {
  const { b, L: K } = who,
    G = b.game,
    e = w.get(G.id),
    h = w.hand;
  G.t += dt;
  if (!e || e.gone) return endGame(w, R, who);
  const held = h.hold === e.id,
    top = b.y + b.size * 2.7 + 0.9;
  if (held) {
    G.st = 'wait';
    G.yours = false;
  }
  // It comes down by your hand and stops there, so you don't spend the game chasing it downhill.
  if (G.yours && e.mode === 'fly' && e.touched) {
    Object.assign(e, { mode: 'rest', y: Math.max(0, w.h(e.x, e.z)), vx: 0, vy: 0, vz: 0 });
    G.yours = false;
  }
  if (G.st === 'hold') {
    // Got it. A look at you, and back it goes.
    e.mode = 'held';
    Object.assign(e, {
      x: b.x + Math.sin(b.ry) * b.size * 0.9,
      z: b.z + Math.cos(b.ry) * b.size * 0.9,
      y: b.y + b.size * 1.5,
    });
    // From a long way off, it brings it closer first.
    const off = reach(w, b);
    if (off > (G.carry ? 14 : 24) && off < 120 && (G.carry = (G.carry || 0) + dt) < 12) {
      scamper(w, b, h.x, h.z, 12, dt, 1.3);
      G.t = 0;
      return;
    }
    faceTo(b, h.x, h.z, dt * 1.6);
    setAnim(b, G.t > 0.7 ? 'throw' : 'idle');
    if (G.t < 1.1) return;
    const far = reach(w, b),
      tx = far < 60 ? h.x : b.x + Math.sin(b.ry) * 12,
      tz = far < 60 ? h.z : b.z + Math.cos(b.ry) * 12,
      T = clamp(0.8 + Math.max(4, Math.min(60, far)) / 26, 0.8, 2.2);
    Object.assign(e, {
      mode: 'fly',
      vx: (tx - e.x) / T,
      vz: (tz - e.z) / T,
      vy: 10 * T - ((e.y - Math.max(0, w.h(tx, tz))) / T) * 0.6,
      by: null,
      touched: false,
      out: 0,
    });
    noise(w, who, 'whoosh', { v: 0.3, rate: 1.3 });
    Object.assign(G, { st: 'wait', t: 0, yours: true, carry: 0 });
    return;
  }
  if (G.st === 'wait') {
    const d = reach(w, b);
    if (!held && e.mode === 'rest' && dist2(e.x, e.z, h.x, h.z) > 22 && G.t > 6)
      Object.assign(G, { st: 'fetch', t: 0 });
    if (G.t > 45) return endGame(w, R, who);
    // Far enough off to be worth throwing to.
    if (held && (d < 8 || d > 20)) {
      const a = angleTo(h.x, h.z, b.x, b.z),
        p = w.ashore(h.x + Math.sin(a) * 12, h.z + Math.cos(a) * 12);
      if (!scamper(w, b, p.x, p.z, 2, dt)) return;
    }
    faceTo(b, h.x, h.z, dt);
    setAnim(b, held && Math.floor(w.s.t * 0.7) % 3 === 0 ? 'look' : 'idle');
    return;
  }
  // Going for it. Where it's going to come down, if it's still up.
  const air =
      e.mode === 'fly'
        ? Math.max(0, (e.vy + Math.sqrt(Math.max(0, e.vy * e.vy + 40 * Math.max(0, e.y - b.y)))) / 20)
        : 0,
    tx = e.x + (e.vx || 0) * air,
    tz = e.z + (e.vz || 0) * air;
  if (w.s.creature.hold === e.id) return void (G.t > 20 && endGame(w, R, who)); // the big one wanted a go as well
  const close = dist2(b.x, b.z, e.x, e.z) < 1.1 + b.size * 0.9;
  if (close && e.y < top) {
    const clean = G.st === 'run' && G.mine && !e.touched;
    w.emit('sfx', { name: 'boing', x: b.x, z: b.z });
    if (clean) {
      G.n++;
      const best = Math.max(K.best || 0, G.n);
      tell(w, 'caught', { name: K.name, n: G.n, best: best > (K.best || 0) && G.n > 2, face: G.n % 4 === 2 });
      K.best = Math.min(999, best);
      if (G.n === 3) company(w, K, 'c', 0.7);
      w.fx('spark', b.x, b.z, { y: b.y + b.size * 2 });
      b.glad = 1;
    } else if (G.st === 'run') {
      if (G.n > 2) tell(w, 'dropped', { name: K.name, n: G.n });
      G.n = 0;
    }
    Object.assign(G, { st: 'hold', t: 0 });
    return;
  }
  if (!scamper(w, b, tx, tz, 0.5, dt, 1.5)) {
    if (G.t > 16) endGame(w, R, who);
    return;
  }
  setAnim(b, 'look');
  if (G.t > 16) endGame(w, R, who);
}

// A practice tussle with the big one. Nobody's counting, except it.
export const whyNoBout = (w, who) => ready(w, who) || whyNoTussle(w);
export const skillOf = (K) => clamp(Math.floor((K.bouts?.[0] || 0) * 0.5 + (K.bouts?.[1] || 0) * 0.25), 0, 3);
export function startBout(w, who) {
  if (whyNoBout(w, who)) return false;
  dusty(w, who);
  const { b, L: K } = who;
  return !!startTussle(
    w,
    {
      name: K.name,
      isle: K.isle,
      species: K.species,
      paint: K.paint,
      size: b.size,
      align: K.align,
      skill: skillOf(K),
      x: b.x,
      z: b.z,
      straw: true,
      kin: true,
    },
    'kin',
  );
}
export function boutOver(w, e) {
  if (e.by !== 'kin' || e.st !== 'over' || e.won === null) return;
  const K = (w.s.little?.kin || []).find((k) => k.isle === e.foe.isle);
  if (!K) return;
  const n = (K.bouts ||= [0, 0]);
  n[e.won ? 1 : 0] = Math.min(999, n[e.won ? 1 : 0] + 1);
  company(w, K, 'b', 0.7);
}

// Teaching it something the big one does and it doesn't. The big one shows it how, and then it has a go, and another go. Telling
// it that it's doing well is what makes the difference.
export function lessons(s, K) {
  const did = s.creature?.did || {};
  return TRICK_IDS.filter((k) => k !== 'toe' && !((K.like?.[k] || 0) > 0.3))
    .map((k) => ({ k, n: TRICKS[k].from.reduce((a, id) => a + (did[id] || 0), 0) }))
    .filter((o) => o.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((o) => o.k);
}
export const whyNoLesson = (w, who) => {
  const n = w.s.creature?.name;
  return (
    ready(w, who) ||
    (!lessons(w.s, who.L).length ? `${who.L.name} can do everything ${n} can. Ask it.` : null) ||
    (dist2(w.s.creature.x, w.s.creature.z, who.b.x, who.b.z) > 70 ? `Call ${n} over first.` : null) ||
    (w.s.creature.anim === 'sleep' ? `${n} is asleep.` : null)
  );
};
export function teach(w, who, k) {
  if (whyNoLesson(w, who) || !lessons(w.s, who.L).includes(k)) return false;
  dusty(w, who);
  who.b.lesson = { k, n: 0, cheer: 0, st: 'come', t: 0 };
  return true;
}
function stepLesson(w, R, who, dt) {
  const { b, L: K } = who,
    q = b.lesson,
    c = w.s.creature,
    T = TRICKS[q.k],
    go = (st) => Object.assign(q, { st, t: 0 });
  q.t += dt;
  if (q.st === 'come') {
    faceTo(b, c.x, c.z, dt);
    setAnim(b, 'idle');
    if (!spare(w)) return void (q.t > 12 && (b.lesson = null));
    errand(w, 'show', `showing ${K.name} how it’s done`, [
      { do: 'goto', x: b.x, z: b.z, near: near(c, b.size + 1.5) },
      { do: 'anim', name: T.anim, t: Math.max(2, T.t) },
      { do: 'anim', name: 'look', t: 1 },
    ]);
    go('watch');
  } else if (q.st === 'watch') {
    faceTo(b, c.x, c.z, dt);
    setAnim(b, 'idle');
    if (c.plan?.kid === 'show' && q.t < 30) return;
    // Called away in the middle. It gives it a go anyway.
    go('try');
    b.trick = null;
  } else if (q.st === 'try') {
    if (b.trick) {
      doTrick(w, R, who, dt);
      if (!b.trick) {
        q.n++;
        go('after');
        says(
          w,
          who,
          [
            `That was nearly it. Stroke {k}, and it’ll try again.`,
            '{k} has done something. It wasn’t that, but it was something.',
            'So close! {k} is going to get this if it takes all day.',
            '{k} is thinking about it with its whole face.',
          ][(q.n - 1) % 4],
        );
      }
    } else if (!begin(w, R, who, q.k, true)) b.lesson = null;
  } else if (q.st === 'after') {
    faceTo(b, w.hand.x, w.hand.z, dt);
    setAnim(b, 'look');
    if (q.cheered || q.t > 9) {
      if (q.cheered) q.cheer++;
      q.cheered = 0;
      if (q.cheer >= 2 || q.n >= 4) {
        K.like = { ...K.like, [q.k]: Math.max(0.5, K.like?.[q.k] || 0) };
        company(w, K, 't', 1);
        b.lesson = null;
        play(
          who,
          [
            ['do', T.anim, Math.max(1.6, T.t)],
            ['fx', 'party'],
            ['do', 'dance', 2],
          ],
          () => tell(w, 'taught', { name: K.name, k: q.k }),
        );
      } else go('try');
    }
  }
}

// A favor, once a day: it shows you something you've missed here, or finds you a whelk.
const DAYLONG = 360;
function missed(w, b) {
  const s = w.s,
    D = s.spots.door,
    list = [
      ...s.glyphs.filter((g) => !g.found),
      ...s.shells.filter((g) => !g.found),
      ...(s.spots.trials || []).filter((o) => !(s.medals?.[o.id]?.medal >= 0)),
      ...(D && !D.open ? [D] : []),
    ].filter((o) => w.h(o.x, o.z) > 0);
  return list.sort((p, q) => dist2(p.x, p.z, b.x, b.z) - dist2(q.x, q.z, b.x, b.z))[0] || null;
}
export const favors = (w, who) => [...(missed(w, who.b) ? ['show'] : []), 'whelk'];
export const whyNoFavor = (w, who) =>
  ready(w, who) ||
  (w.s.t - (who.L.fav ?? -1e9) < DAYLONG ? `${who.L.name} has done you one today. Ask again tomorrow.` : null);
export function favor(w, who, what) {
  if (whyNoFavor(w, who) || !favors(w, who).includes(what)) return null;
  const o = what === 'show' ? missed(w, who.b) : null;
  dusty(w, who);
  // It only counts once it's done: if something happens on the way, you can ask again.
  const done = () => {
    who.L.fav = w.s.t;
    company(w, who.L, 'f', 0.5);
  };
  if (!o) {
    findWhelk(w, w.little, who, done);
    return { what };
  }
  const a = angleTo(o.x, o.z, who.b.x, who.b.z),
    p = { x: o.x + Math.sin(a) * 3, z: o.z + Math.cos(a) * 3 };
  play(
    who,
    [
      ['go', 'thing'],
      ['do', 'look', 2],
      ['hop', 2],
      ['do', 'look', 3],
    ],
    done,
    p,
  );
  return { what, x: o.x, z: o.z };
}

// ---- flicking, stroking, clicking ------------------------------------------------------------------
// A flick sends it head over heels. It loves it. dx, dz: which way. k: how hard, 0 to 1.
export function flick(w, who, dx, dz, k) {
  const { b } = who,
    n = Math.hypot(dx, dz) || 1,
    spec = wanting(w, who);
  if (b.fly || b.wade || b.leave || !calm(w)) return false;
  const serious = spec?.flies && !taken(b),
    c = w.s.creature;
  let far = serious ? 9 + 30 * clamp(k) : 3 + 6 * clamp(k),
    to = { x: b.x + (dx / n) * far, z: b.z + (dz / n) * far };
  let caught = false;
  if (serious) {
    const a = Math.atan2(dx, dz),
      d = dist2(b.x, b.z, c.x, c.z),
      off = Math.abs(Math.atan2(Math.sin(a - angleTo(b.x, b.z, c.x, c.z)), Math.cos(a - angleTo(b.x, b.z, c.x, c.z))));
    if (spec.side && d < 60 && off < 0.6 && c.anim !== 'sleep') {
      caught = true;
      const r = bulk(c) * 0.9 + b.size * 0.6;
      to = { x: c.x - Math.sin(angleTo(b.x, b.z, c.x, c.z)) * r, z: c.z - Math.cos(angleTo(b.x, b.z, c.x, c.z)) * r };
      far = dist2(b.x, b.z, to.x, to.z);
    }
  }
  if (Math.hypot(to.x, to.z) > 108) to = w.ashore(to.x, to.z);
  if (!caught && w.h(to.x, to.z) < 0.3) to = w.ashore(to.x, to.z);
  const T = clamp(0.5 + far / 26, 0.6, 1.9);
  dusty(w, who);
  b.act = null;
  b.flew = Math.round(dist2(b.x, b.z, to.x, to.z) * 1.4);
  b.fly = { t: 0, T, x: b.x, z: b.z, y: b.y, to, up: serious ? 5 + far * 0.35 : 1.2 + far * 0.2, caught, serious };
  noise(w, who, serious ? 'yelp' : 'giggle', { rate: 1.2 });
  w.emit('sfx', { name: 'whoosh', x: b.x, z: b.z, v: 0.5 });
  return true;
}
function soar(w, R, who, dt) {
  const { b } = who,
    F = b.fly;
  F.t += dt;
  const u = clamp(F.t / F.T),
    g = Math.max(0, w.h(F.to.x, F.to.z));
  b.x = F.x + (F.to.x - F.x) * u;
  b.z = F.z + (F.to.z - F.z) * u;
  b.y = Math.max(F.y + (g - F.y) * u + Math.sin(u * Math.PI) * F.up, w.h(b.x, b.z));
  b.ry = angleTo(F.x, F.z, F.to.x, F.to.z);
  b.roll = u * 6.283 * (F.serious ? 2 : 1);
  setAnim(b, 'dodge');
  if (u < 1) return;
  b.fly = null;
  b.roll = 0;
  w.fx('dust', b.x, b.z, { big: F.serious && !F.caught });
  w.emit('sfx', { name: 'thud', x: b.x, z: b.z, v: F.serious ? 0.7 : 0.4 });
  if (!F.caught) b.fall = F.serious ? 1.1 : 0.7;
  b.glad = 2;
  b.idle = Math.max(b.idle, 10);
  if (!F.serious) noise(w, who, 'giggle', { rate: 1.3 });
  notice(w, R, who, 'flick', { to: F.caught ? 'big' : 'away' });
}
export function strokeKin(w, who, dt) {
  const b = who.b,
    q = b.lesson;
  b.glad = Math.max(b.glad, 0.6);
  if (q?.st === 'after') {
    q.rub = (q.rub || 0) + dt;
    if (q.rub > 0.7) {
      q.rub = 0;
      q.cheered = 1;
      w.fx('hearts', b.x, b.z, { y: b.y + b.size * 2.4 });
    }
    return;
  }
  if (!b.w || taken(b)) return;
  b.w.rub = (b.w.rub || 0) + dt;
  notice(w, w.little, who, 'stroke', { t: b.w.rub });
}
// You're stroking the big one.
export function strokeBig(w, dt) {
  const who = kinHere(w);
  if (!who?.b.w || taken(who.b)) return;
  who.b.w.pat = (who.b.w.pat || 0) + dt;
  notice(w, w.little, who, 'rub', { t: who.b.w.pat });
}
// A click. True if it was waiting for one; if it wasn't, there's a card to read.
export function tapKin(w, who) {
  return !taken(who.b) && notice(w, w.little, who, 'tap', {});
}
const landing = (w, who, e, sea) => {
  const S = w.isle.spire,
    p = inYard(who.L, PLOT.yard);
  return {
    x: e.x,
    z: e.z,
    kind: e.kind,
    hard: !!e.thrown,
    by: sea ? 'sea' : e.thrown && dist2(e.x, e.z, S.x, S.z) < 15 ? 'spire' : 'here',
    d: Math.min(dist2(e.x, e.z, who.b.x, who.b.z), dist2(e.x, e.z, p.x, p.z)),
  };
};
// Is that the kind of thing, and the kind of landing, it asked for? `over`: how far out it may be.
const suits = (on, at, b, over = 0) =>
  on.land.includes(at.kind) &&
  !(on.soft && at.hard) &&
  !(on.hard && !at.hard) &&
  (on.by ? at.by === on.by : at.by !== 'sea' && at.d <= (on.far || 8 + b.size * 1.5) + over);
// You've let go of something. Is it on its way to where one of them asked for it? Then it's only a favor to somebody small:
// the villages make nothing of it, and it isn't for your creature.
export function wantedByKin(w, e) {
  const who = kinHere(w);
  if (!who?.L.want || !calm(w)) return false;
  let { x, y, z, vy } = e; // where it's going to come down
  for (let i = 0; i < 80 && y > Math.max(0, w.h(x, z)); i++) {
    vy -= 22 * 0.05;
    x += e.vx * 0.05;
    y += vy * 0.05;
    z += e.vz * 0.05;
  }
  // A rock that comes down in a village is a rock in a village, whoever it was for.
  if (e.thrown && w.s.villages.some((v) => dist2(v.x, v.z, x, z) < 27)) return false;
  const at = landing(w, who, { ...e, x, z }, w.h(x, z) < -0.4);
  return current(w, who.L).some((o) => o.on.land && suits(o.on, at, who.b, e.thrown ? 3 : 0));
}
// Something you had in your hand has come down. True if it has been used up.
export function kinLand(w, e, sea) {
  const who = kinHere(w);
  if (!who || e.trial || e.item || e.by !== 'god' || !calm(w)) return false;
  const b = who.b,
    at = landing(w, who, e, sea);
  // At the Spire or the sea you can be a long way off when you do it, before you've been near it since you landed.
  if (who.L.want && at.by !== 'here') b.w ||= { t: 0, since: w.s.t };
  const spec = b.w && !taken(b) && current(w, who.L).find((o) => o.uses);
  if (taken(b) && b.w) {
    b.w.late = { ...at, id: e.id };
    return false;
  }
  const took = notice(w, w.little, who, 'land', at);
  if (took && spec?.uses) {
    w.remove(e);
    return true;
  }
  return false;
}
export function kinHears(w, e) {
  const who = kinHere(w);
  if (e.who !== 'god' || !who?.b.w || taken(who.b)) return;
  const p = inYard(who.L, PLOT.yard);
  notice(w, w.little, who, 'cast', {
    m: e.m,
    d: Math.min(dist2(e.x, e.z, who.b.x, who.b.z), dist2(e.x, e.z, p.x, p.z)),
  });
}

// ---- what it wants ----------------------------------------------------------------------------------
// K.want is [which, how many steps are behind it, how many times this one has been done]. K.done is a list of [which, 1 or -1].
export const THREE = 3;
export function current(w, K) {
  if (!K.want) return [];
  const D = WANTS[K.want[0]],
    st = D.steps[K.want[1]];
  return st
    ? [st]
    : [
        { ...D.kind, side: 1 },
        { ...D.wicked, side: -1 },
      ];
}
// Taken up with something, other than an ordinary day's work.
const taken = (b) => !!b.act && !b.act.work;
// The step it's on, for things that are the same about both ways it could end.
const wanting = (w, who) => {
  const K = who.L;
  if (!K.want || !who.b.w || who.guest) return null;
  const D = WANTS[K.want[0]],
    st = D.steps[K.want[1]];
  return st
    ? { flies: st.flies }
    : { flies: D.flies, pose: D.pose, roars: D.roars, sleeps: D.sleeps, faces: D.faces, side: true };
};
export const wantText = (w, K) => {
  if (!K.want) return null;
  const D = WANTS[K.want[0]],
    f = (t) => fill(w, K, t);
  return {
    want: f(`{k} wants ${D.want}.`),
    short: f(`Wants ${D.want}.`),
    why: f(D.why),
    hints: current(w, K).map((o) => ({
      side: o.side || 0,
      text: f(o.hint),
      n: o.n || 1,
      done: (o.n || 1) > 1 ? K.want[2] : 0,
    })),
    left: THREE - (K.done?.length || 0),
  };
};
// What it left behind, for the yard, the pointer and the family page.
export const leftBehind = (w, K) =>
  (K.done || []).map(([id, side], i) => {
    const [name, text] = WANTS[id][side > 0 ? 'kind' : 'wicked'].left;
    return { id, side, i, name: fill(w, K, name), text: fill(w, K, text) };
  });

// The next thing it wants: nothing it has had, and if it can be helped, nothing a brother or sister has had either.
function dream(w, R, K) {
  const mine = new Set((K.done || []).map((d) => d[0])),
    used = (id) =>
      (w.s.little.kin || []).reduce(
        (n, k) => n + (k !== K && (k.want?.[0] === id || (k.done || []).some((d) => d[0] === id)) ? 1 : 0),
        0,
      ),
    list = WANT_IDS.filter((id) => !mine.has(id) && (!WANTS[id].fits || WANTS[id].fits(w)));
  if (!list.length) return null;
  const least = Math.min(...list.map(used)),
    from = list.filter((id) => used(id) === least);
  return from[Math.floor(die(R) * from.length)];
}
// `only`: it's in the middle of something at work, so it's just keeping an ear open.
function stepWant(w, R, who, dt, only = false) {
  const { b, L: K } = who,
    s = w.s;
  if (!K.want) {
    b.w = null;
    if ((K.done?.length || 0) >= THREE || s.t < (K.next || 0) || reach(w, b) > 60 || (w.night && s.isle !== 'gloam'))
      return false;
    const id = dream(w, R, K);
    if (!id) return false;
    K.want = [id, 0, 0];
    play(
      who,
      [
        ['go', 'hand'],
        ['hop', 1],
      ],
      () => tell(w, 'wants', { name: K.name, ...wantText(w, K) }),
    );
    return true;
  }
  const D = WANTS[K.want[0]];
  if (b.w?.late) {
    const at = b.w.late,
      e = w.get(at.id),
      spec = current(w, K).find((o) => o.uses);
    b.w.late = null;
    // If it needs the thing itself, the thing has to be there still.
    if (spec && !(e && !e.gone && e.mode === 'rest' && dist2(e.x, e.z, at.x, at.z) < 2)) return true;
    if (notice(w, R, who, 'land', at) && spec) w.remove(e);
    return true;
  }
  // Nobody to show it to: it gets on with its day, and it'll still want it later.
  if (reach(w, b) > 46 && !D.sleeps) return false;
  if (!b.w) {
    b.w = { t: 0, since: s.t };
    if (D.open && K.want[1] === 0 && K.want[2] === 0) {
      play(who, D.open, () => b.w && (b.w.since = s.t));
      return true;
    }
  }
  const W = b.w,
    h = w.hand,
    c = s.creature,
    spec = wanting(w, who),
    d = reach(w, b),
    v = Math.hypot(h.vx || 0, h.vz || 0);
  W.t += dt;
  W.lull = v > 0.5 || W.still ? 0 : (W.lull || 0) + dt;
  // The big one, if you've called it since this began.
  const bd = dist2(c.x, c.z, b.x, b.z) - bulk(c) * 1.1 - b.size;
  if ((R.called ?? -1e9) > W.since && bd < 5 && c.anim !== 'sleep') {
    W.met = true;
    if ((W.big = (W.big || 0) + dt) > 0.8 && notice(w, R, who, 'big', {})) return true;
  } else W.big = 0;
  if (w.night && notice(w, R, who, 'night', {})) return true;
  // Your hand: still beside it, a long way off, or pulled away in a hurry.
  if (d < 6 + b.size * 2.4 && v < 4 && !h.hold) W.still = (W.still || 0) + dt;
  else if (W.still > 0) {
    const was = W.still;
    W.still = d < 20 && v < 9 ? Math.max(0, W.still - dt * 1.5) : 0;
    if (v > 11 || d > 11 + b.size * 2.4) {
      W.still = 0;
      if (!spec.roars && notice(w, R, who, 'snatch', { t: was })) return true;
    }
  }
  if (W.still > 0 && notice(w, R, who, 'still', { t: W.still })) return true;
  if (only) return false;
  // With nobody near and nothing happening, it gets on with its day. It hasn't forgotten.
  if (!spec.sleeps && !(W.met && spec.faces) && W.t > 20 && (d > 12 + b.size * 2.5 || W.lull > 20)) return false;
  // Where it waits: at home, or down by the sea, or with the big one if they're staring at each other.
  const spot =
    D.at === 'sea'
      ? (W.sea ||= w.shore(...Object.values(inYard(K, PLOT.yard))))
      : spec.sleeps
        ? who.home
        : inYard(K, PLOT.yard);
  if (!(spec.faces && W.met)) {
    if (!scamper(w, b, spot.x, spot.z, 1.6, dt, 0.8)) return true;
  }
  if (spec.sleeps) {
    setAnim(b, 'sleep');
    W.gone = d > 13 + b.size * 2 ? (W.gone || 0) + dt : Math.max(0, (W.gone || 0) - dt * 3);
    W.slept = (W.slept || 0) + dt;
    notice(w, R, who, 'gone', { t: W.gone });
    return true;
  }
  if (spec.roars) {
    // Every few seconds, if your hand's near enough to be worth roaring at.
    W.roar = (W.roar ?? 2) - dt;
    if (W.boo > 0) {
      W.boo -= dt;
      setAnim(b, 'roar');
      faceTo(b, W.from.x, W.from.z, dt);
      if (dist2(h.x, h.z, W.from.x, W.from.z) > 6 || v > 16) {
        W.boo = 0;
        W.roar = 3;
        return notice(w, R, who, 'snatch', { t: 9 });
      }
      return true;
    }
    if (W.roar < 0 && d < 7 + b.size * 2.6 && v < 12) {
      W.roar = 4.5;
      W.boo = 2;
      W.from = { x: h.x, z: h.z };
      b.anim = '';
      noise(w, who, 'roar', { v: 0.5, rate: 1.35 });
      return true;
    }
  }
  if (spec.pose) {
    const k = Math.floor(W.t / 2.6) % 2 ? -1 : 1;
    if (k !== W.pose) {
      W.pose = k;
      b.anim = '';
    }
    faceTo(b, h.x, h.z, dt);
    setAnim(b, k > 0 ? 'dance' : 'roar');
    return true;
  }
  const look = spec.faces && W.met ? c : D.at === 'sea' ? { x: b.x * 2, z: b.z * 2 } : h;
  faceTo(b, look.x, look.z, dt);
  setAnim(b, spec.faces && W.met ? 'look' : 'idle');
  return true;
}
// Something happened near it. Is that what it was waiting for?
function notice(w, R, who, type, e) {
  const { b, L: K } = who;
  if (who.guest || !K.want || !b.w || taken(b)) return false;
  for (const o of current(w, K)) {
    const on = o.on;
    if (!(type in on)) continue;
    const need = on[type];
    if (['stroke', 'still', 'gone', 'rub'].includes(type) && e.t < need) continue;
    if (type === 'tap' && on.pose && on.pose !== b.w.pose) continue;
    if (type === 'flick' && on.to && on.to !== e.to) continue;
    if (type === 'flick' && wanting(w, who).sleeps && !((b.w.slept || 0) > 5)) continue;
    if (type === 'snatch' && on.after && e.t < on.after) continue;
    if (type === 'cast' && !(need.includes(e.m) && e.d < 12 + b.size * 2)) continue;
    if (type === 'land') {
      if (!suits(on, e, b)) continue;
      if (o.differ && b.w.had?.includes(e.kind)) {
        says(w, who, 'It’s had one of those. {k} wants something different.');
        return false;
      }
    }
    counted(w, R, who, o, type, e);
    return true;
  }
  return false;
}
function counted(w, R, who, o, type, e) {
  const { b, L: K } = who,
    W = b.w,
    n = o.n || 1;
  W.rub = W.pat = W.still = W.gone = W.boo = W.t = 0;
  if (o.differ) (W.had ||= []).push(e.kind);
  const k = ++K.want[2],
    line = o.tastes?.[e.kind] || o.say?.[k - 1],
    each = [...(o.each || []), ...(line ? [['tell', line]] : [])];
  noise(w, who, 'hello', { v: 0.5 });
  if (k < n) return play(who, each, null, e);
  play(who, [...each, ...(o.act || [])], () => (o.side ? gotIt(w, R, who, o) : onward(w, who)), e);
  K.want[2] = n; // in case the game's saved in the middle: what's done is done
}
function onward(w, who) {
  const K = who.L;
  if (!K.want) return;
  K.want = [K.want[0], K.want[1] + 1, 0];
  who.b.w = { t: 0, since: w.s.t, met: who.b.w?.met };
  tell(w, 'wantstep', { name: K.name, ...wantText(w, K) });
}
function gotIt(w, R, who, o) {
  const { b, L: K } = who,
    id = K.want[0];
  (K.done ||= []).push([id, o.side]);
  K.want = null;
  b.w = null;
  K.next = w.s.t + 150;
  K.align = clamp(K.align + o.side * 0.12, -1, 1);
  K.plus = Math.min(60, (K.plus || 0) + 3);
  rethink(K);
  const p = inYard(K, PLOT.left[K.done.length - 1]);
  w.fx('dust', p.x, p.z, { big: true });
  w.fx('party', p.x, p.z, { y: w.h(p.x, p.z) + 2.5 });
  const last = leftBehind(w, K).at(-1);
  tell(w, 'got', {
    name: K.name,
    text: fill(w, K, o.end),
    good: o.side > 0,
    left: last.name,
    n: K.done.length,
    x: p.x,
    z: p.z,
  });
}

// ---- what there is to point at ----------------------------------------------------------------------
export function kinPicks(w) {
  const out = [],
    who = kinHere(w);
  for (const o of [who, guestHere(w)])
    if (o && !(w.s.tussle?.by === 'kin' && o.ring)) {
      const b = o.b;
      out.push(['kin', b, b.x, b.y + (b.lift || 0) + 1.35 * b.size, b.z, 0.45 + b.size * 1.1, 1]);
    }
  if (who) {
    const K = who.L;
    leftBehind(w, K).forEach((o) => {
      const p = inYard(K, PLOT.left[o.i]);
      out.push(['left', { ...o, ...p }, p.x, w.h(p.x, p.z) + 1.1, p.z, 1.3, -1]);
    });
    const p = inYard(K, PLOT.home);
    out.push(['left', { home: true, ...p }, p.x, w.h(p.x, p.z) + 1.4, p.z, 2, -3]);
  }
  return out;
}

// ---- what a saved file is allowed to say ------------------------------------------------------------
export function tidyKin(s, k, num) {
  const out = {},
    whole = (v, d, a, b) => Math.round(num(v, d, a, b)),
    pick = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
  if (Array.isArray(k.yard) && k.yard.length === 3 && k.yard.every(Number.isFinite))
    out.yard = [num(k.yard[0], 0, -112, 112), num(k.yard[1], 0, -112, 112), num(k.yard[2], 0, -7, 7)];
  if ([1, 0, -1].includes(k.mood)) out.mood = k.mood;
  if (typeof k.job === 'string' && Object.hasOwn(JOBS, k.job)) out.job = k.job;
  if (k.plus !== undefined) out.plus = num(k.plus, 0, 0, 60);
  const known = (id) => typeof id === 'string' && Object.hasOwn(WANTS, id),
    done = [];
  for (const d of pick(k.done, 9))
    if (
      done.length < THREE &&
      Array.isArray(d) &&
      known(d[0]) &&
      Math.abs(d[1]) === 1 &&
      !done.some((o) => o[0] === d[0])
    )
      done.push([d[0], d[1]]);
  if (done.length) out.done = done;
  if (Array.isArray(k.want) && known(k.want[0]) && done.length < THREE && !done.some((o) => o[0] === k.want[0])) {
    const D = WANTS[k.want[0]],
      st = whole(k.want[1], 0, 0, D.steps.length),
      n = D.steps[st]?.n || D.kind.n || D.wicked.n || 1;
    // Saved in the middle of what came after the last of them: the last one's there to do again.
    out.want = [k.want[0], st, whole(k.want[2], 0, 0, n - 1)];
  }
  const got = [
    ...new Set(pick(k.got, 9).filter((id) => typeof id === 'string' && Object.hasOwn(SOUVENIR, id) && id !== k.isle)),
  ];
  if (got.length) out.got = got;
  if (Array.isArray(k.bouts)) out.bouts = [whole(k.bouts[0], 0, 0, 999), whole(k.bouts[1], 0, 0, 999)];
  if (k.best) out.best = whole(k.best, 0, 0, 999);
  // Times in the future would mean waiting for them.
  const now = num(s.t, 0);
  if (Number.isFinite(k.fav)) out.fav = Math.min(k.fav, now);
  if (Number.isFinite(k.next)) out.next = Math.min(k.next, now + 200);
  if (k.met && typeof k.met === 'object') {
    out.met = {};
    for (const q of ['c', 'b', 't', 'f'])
      if (Number.isFinite(k.met[q])) out.met[q] = Math.min(Math.floor(k.met[q]), Math.floor(now / 360));
  }
  return out;
}
export function tidyGuest(g, kin, num) {
  if (!g || typeof g !== 'object' || !kin.some((k) => k.isle === g.isle)) return null;
  const known = (id) => typeof id === 'string' && (Object.hasOwn(ISLES, id) || id === 'own');
  return {
    isle: g.isle,
    t: num(g.t, 0, -20, STAY + 1),
    ...(known(g.at) ? { at: g.at } : {}),
    ...(g.gave === true ? { gave: true } : {}),
    ...(g.found === true ? { found: true } : {}),
  };
}
