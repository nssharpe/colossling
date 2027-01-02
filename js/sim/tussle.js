// Tussles: two creatures nose to nose, and you calling the moves. Nobody gets hurt. Each has some puff, and whoever runs
// out first sits down with a bump. The other one always shows what it's about to do, so watching is worth more than
// strength. Say nothing and your creature does what it thinks best, which depends on how it was raised.
import { clamp, dist2, angleTo, dampAngle } from '../util.js';
import { has } from './growth.js';
import { opinion, SPECIES } from './brain.js';
import { awake } from './titans.js';
import { bulk, goTo, makePlan, dropHeld } from './creature.js';
import { luck, lucky } from './whelks.js';
import { rivalTussle } from './rivals.js';

export const CALLS = {
  shove: { name: 'Shove', text: 'When it’s showing off' },
  brace: { name: 'Brace', text: 'When it swings' },
  dodge: { name: 'Sidestep', text: 'When it charges' },
  special: { name: 'Big move', text: 'Works on anything' },
};
export const TELLS = {
  rush: { say: 'lowers its head and scrapes the ground', best: 'dodge' },
  swing: { say: 'swings one arm right back', best: 'brace' },
  strut: { say: 'puffs out its chest and shows off', best: 'shove' },
  special: { say: 'is glowing. Something big is coming, so get clear', best: 'dodge' },
};
// A big move for each kind of creature, and which one it is depends on what it has become: kind, or wicked.
export const BIG = {
  brambuck: ['Hedge Hug', 'Bramble Bash'],
  puddlefin: ['Belly Splash', 'Undertow'],
  owlmoth: ['Moon Glide', 'Dust Cloud'],
  kettleback: ['Warm Front', 'Boil Over'],
  drowsel: ['Enormous Yawn', 'Heavy Nap'],
  gloamhare: ['Tickle Dash', 'Cold Shiver'],
};
export const bigMove = (c) => BIG[c.species]?.[c.align < -0.1 ? 1 : 0] || 'Big move';

// [puff the other one loses, puff yours loses, nerve yours gains, nerve the other gains]
// Let it show off in peace and it gets its breath back, so hiding never wins.
const PLAY = {
  rush: { dodge: [21, 0, 30, 0], brace: [3, 14, 8, 10], shove: [7, 24, 4, 18] },
  swing: { brace: [15, 0, 36, 0], dodge: [0, 17, 4, 14], shove: [6, 22, 4, 18] },
  strut: { shove: [26, 0, 24, 0], brace: [-20, 0, 0, 30], dodge: [-20, 0, 0, 30] },
  special: { dodge: [5, 0, 22, 0], brace: [0, 20, 8, 0], shove: [4, 40, 2, 0] },
};
const LOOK = [2.6, 2.1, 1.7, 1.4]; // how long it shows its hand, by how good it is

// Why not now? Null if they can.
export function whyNoTussle(w) {
  const s = w.s,
    c = s.creature;
  if (!c || !(s.wishes.lesson >= 7 || s.won)) return 'Your creature isn’t ready for that yet.';
  if (s.tussle) return 'One at a time.';
  if (s.trial) return 'Finish the challenge first.';
  if (awake(s.titan)) return 'Not with a giant about.';
  if (s.peril && (s.peril.on || s.peril.warned)) return 'Not in this weather.';
  if (c.energy < 0.2) return `${c.name} is worn out. Let it sleep first.`;
  if (c.hunger > 0.9) return `${c.name} is too hungry. Feed it first.`;
  return null;
}

// Somewhere flat, dry and clear of houses.
export function ringSpot(w, x, z, room = 8) {
  const D = w.s.spots.door,
    stones = [
      ...w.s.glyphs,
      ...(w.s.spots.trials || []),
      ...(D ? [D, ...D.spots] : []),
      ...w.s.villages.map((v) => v.statue).filter(Boolean),
    ];
  let best = null,
    score = 1e9;
  for (let i = 0; i < 260; i++) {
    const a = i * 2.39996,
      r = Math.sqrt(i) * 3,
      px = x + Math.cos(a) * r,
      pz = z + Math.sin(a) * r;
    if (Math.hypot(px, pz) > 100 || w.h(px, pz) < 1 || w.terrain.slopeAt(px, pz) > 0.45) continue;
    if (w.nearest(w.s.buildings, px, pz, undefined, room + 3)) continue;
    const S = w.isle.spire;
    if (dist2(px, pz, S.x, S.z) < room + 5 || stones.some((o) => dist2(px, pz, o.x, o.z) < room + 1)) continue;
    let q = r;
    for (const t of w.s.things)
      if ((t.kind === 'tree' || t.kind === 'boulder') && dist2(t.x, t.z, px, pz) < room) q += 6;
    for (const o of [
      [room, 0],
      [-room, 0],
      [0, room],
      [0, -room],
    ])
      if (w.h(px + o[0], pz + o[1]) < 0.4) q += 40;
    if (q < score) {
      score = q;
      best = { x: px, z: pz };
    }
  }
  return best || { x, z };
}

// foe: { name, species, size, align, skill (0 to 3), x, z, straw }. `by` says who set it up, so they can hear how it went.
export function startTussle(w, foe, by = 'straw') {
  if (whyNoTussle(w)) return null;
  const c = w.s.creature,
    at = ringSpot(w, (c.x + foe.x) / 2, (c.z + foe.z) / 2),
    a = angleTo(foe.x, foe.z, c.x, c.z) || 0;
  dropHeld(w, c);
  Object.assign(c, { plan: null, order: null, sad: 0, ask: 0 });
  const T = (w.s.tussle = {
    by,
    x: at.x,
    z: at.z,
    a,
    st: 'meet',
    t: 0,
    n: 0,
    tell: null,
    fake: null,
    call: null,
    last: null,
    won: null,
    foe: {
      anim: 'idle',
      animT: 0,
      move: 0,
      ry: a,
      y: w.h(foe.x, foe.z),
      glad: 0,
      sad: 0,
      energy: 1,
      hunger: 0.2,
      fat: 0.3,
      str: 0.3,
      ...foe,
    },
    me: { puff: 65 + 35 * c.energy, nerve: 0, push: 0, side: 0 },
    it: { puff: 115 + 15 * foe.skill, nerve: 0, push: 0, side: 0 },
  });
  T.me.full = T.me.puff;
  T.it.full = T.it.puff;
  w.emit('tussle', { st: 'start', by, foe: T.foe });
  return T;
}
export const gap = (w, T) => 1 + 0.8 * (bulk(w.s.creature) + T.foe.size);
const go = (T, st) => {
  T.st = st;
  T.t = 0;
};
const pose = (o, name) => {
  o.anim = name;
  o.animT = 0;
};

// Your call. It counts from the moment the other one shows what it's doing.
export function call(w, id) {
  const T = w.s.tussle;
  if (!T || T.st !== 'tell' || T.call || !CALLS[id]) return false;
  if (id === 'special' && T.me.nerve < 100) return false;
  T.call = id;
  resolve(w, T, false);
  return true;
}

// Left to itself it gets fewer than half of them right, and otherwise falls back on its nature.
function ownIdea(w, T) {
  const c = w.s.creature,
    wise = 0.05 + (has(c, 'cleverclogs') ? 0.12 : 0) + Math.min(0.14, (w.s.bouts?.won || 0) * 0.02);
  if (T.me.nerve >= 100 && luck(w) < 0.7) return 'special';
  if (luck(w) < wise) return TELLS[T.tell].best;
  return c.align > 0.25 ? 'brace' : c.align < -0.25 ? 'shove' : lucky(w, ['shove', 'brace', 'dodge']);
}

function resolve(w, T, own) {
  const c = w.s.creature,
    id = T.call,
    tell = T.tell,
    quick = !own && T.t < T.look * 0.5,
    tricked = !!T.fake && !own;
  const mine = 1 + 0.35 * c.str + (has(c, 'wrestler') ? 0.25 : 0) + (c.mighty > 0 ? 0.4 : 0),
    theirs = (0.85 + 0.2 * T.foe.skill) * (has(c, 'thickhide') ? 0.8 : 1);
  let [hit, hurt, nerve, cheek] = id === 'special' ? [44, tell === 'special' ? 14 : 0, 0, 0] : PLAY[tell][id];
  if (quick && !hurt) nerve += 8;
  if (hit > 0) hit *= mine;
  hurt *= theirs;
  T.it.puff = clamp(T.it.puff - hit, 0, T.it.full);
  T.me.puff = Math.max(0, T.me.puff - hurt);
  T.me.nerve = id === 'special' ? 0 : clamp(T.me.nerve + nerve, 0, 100);
  T.it.nerve = tell === 'special' ? 0 : clamp(T.it.nerve + cheek + 6 * T.foe.skill, 0, 100);
  const best = id === 'special' || TELLS[tell].best === id;
  T.last = { call: id, tell, own, best, hit: Math.round(hit), hurt: Math.round(hurt), tricked, t: w.s.t };
  pose(c, { shove: 'shove', brace: 'brace', dodge: 'dodge', special: 'special' }[id]);
  pose(T.foe, hit > 12 ? 'reel' : { rush: 'rush', swing: 'swing', strut: 'strut', special: 'special' }[tell]);
  T.me.push = hurt > 12 ? -1.5 : id === 'shove' || id === 'special' ? 1.5 : 0;
  T.me.side = id === 'dodge' ? 1 : 0;
  T.it.push = hit > 12 ? -1.6 : tell === 'strut' ? 0 : 1.2;
  T.fake = null;
  go(T, 'act');
  T.blow = hit > 12 || hurt > 12 ? Math.max(hit, hurt) : 0; // lands a moment from now, when the arms get there
  w.emit('sfx', { name: 'whoosh', x: T.x, z: T.z });
  for (const v of w.s.villages) if (dist2(v.x, v.z, T.x, T.z) < 45) v.stir = { t: 3.5, x: T.x, z: T.z, scared: false };
  w.emit('tussle', { st: 'hit', ...T.last });
}

function nextTell(w, T) {
  T.n++;
  T.call = null;
  const k = T.foe.skill;
  T.look = LOOK[clamp(k, 0, 3)];
  T.tell = T.it.nerve >= 100 ? 'special' : lucky(w, T.n === 1 ? ['strut', 'rush'] : ['rush', 'swing', 'strut']);
  // The good ones sometimes start one thing and do another.
  T.fake =
    k >= 2 && T.tell !== 'special' && luck(w) < 0.12 * k
      ? lucky(
          w,
          ['rush', 'swing', 'strut'].filter((o) => o !== T.tell),
        )
      : null;
  if (T.fake) T.look += 0.7;
  go(T, 'tell');
  pose(T.foe, `tell_${T.fake || T.tell}`);
  w.emit('tussle', { st: 'tell', tell: T.fake || T.tell });
}

// The blow lands: between the two of them, at chest height. k: how hard, 0 to 1.
function lands(w, T) {
  const c = w.s.creature,
    F = T.foe,
    k = clamp((T.blow - 10) / 34),
    x = (c.x + F.x) / 2,
    z = (c.z + F.z) / 2;
  const r = Math.min(c.size * (c.big || 1), F.size || c.size);
  w.fx('clash', x, z, { y: Math.max(c.y, F.y) + 1.35 * r, k, r, ouch: T.last.hurt > 12 });
  w.fx('dust', x, z, { big: k > 0.55 });
  w.emit('sfx', { name: 'thud', x, z, v: 0.75 + 0.25 * k });
  T.blow = 0;
}

// True while the creature is taken up with the fight and shouldn't be doing anything else.
export const tussling = (w) => !!w.s.tussle && w.s.tussle.st !== 'after';

export function stepTussle(w, dt) {
  const T = w.s.tussle,
    c = w.s.creature;
  if (!T) return;
  if (!c) {
    w.s.tussle = null;
    return;
  }
  const F = T.foe;
  T.t += dt;
  F.animT += dt;
  F.move = 0;
  const g = gap(w, T),
    sx = Math.sin(T.a),
    sz = Math.cos(T.a);
  if (T.st === 'meet') {
    const mx = T.x + (sx * g) / 2,
      mz = T.z + (sz * g) / 2,
      fx = T.x - (sx * g) / 2,
      fz = T.z - (sz * g) / 2,
      there = goTo(w, c, mx, mz, 0.5, dt);
    if (there) c.anim = 'idle';
    const d = dist2(F.x, F.z, fx, fz),
      sp = Math.min(d, Math.max(7, d * 0.9) * dt);
    if (d > 0.4) {
      const a = angleTo(F.x, F.z, fx, fz);
      F.ry = dampAngle(F.ry, a, 6, dt);
      F.x += Math.sin(a) * sp;
      F.z += Math.cos(a) * sp;
      F.move = 5;
      F.anim = 'walk';
    } else F.anim = 'idle';
    F.y = Math.max(0, w.h(F.x, F.z));
    if ((there && d <= 0.4) || T.t > 8) {
      go(T, 'ready');
      w.emit('tussle', { st: 'ready' });
    }
    return;
  }
  if (T.st === 'after') {
    if (!c.plan || T.t > 12) finish(w, T);
    return;
  }
  // Lunges and stumbles, always settling back to where they stood.
  for (const o of [T.me, T.it]) {
    o.px = (o.px || 0) + (o.push - (o.px || 0)) * Math.min(1, dt * 12);
    o.sx = (o.sx || 0) + (o.side - (o.sx || 0)) * Math.min(1, dt * 12);
    if (T.st !== 'act' || T.t > 0.45) {
      o.push *= Math.exp(-6 * dt);
      o.side *= Math.exp(-6 * dt);
    }
  }
  const put = (o, q, dir) => {
    const r = g / 2 - q.px;
    o.x = T.x + dir * sx * r + sz * q.sx * g * 0.4;
    o.z = T.z + dir * sz * r - sx * q.sx * g * 0.4;
    o.y = Math.max(0, w.h(o.x, o.z));
  };
  put(c, T.me, 1);
  put(F, T.it, -1);
  if (T.blow && T.st === 'act' && T.t > 0.12) lands(w, T);
  c.move = 0;
  c.ry = dampAngle(c.ry, angleTo(c.x, c.z, F.x, F.z), 9, dt);
  F.ry = dampAngle(F.ry, angleTo(F.x, F.z, c.x, c.z), 9, dt);
  if (T.st === 'ready' && T.t > 1.4) nextTell(w, T);
  else if (T.st === 'tell') {
    if (T.fake && T.t > 0.7) {
      T.fake = null;
      T.look -= 0.7;
      T.t = 0;
      pose(F, `tell_${T.tell}`);
      w.emit('tussle', { st: 'tell', tell: T.tell, trick: true });
    } else if (T.t > T.look) {
      T.call = ownIdea(w, T);
      resolve(w, T, true);
    }
  } else if (T.st === 'act' && T.t > 1.05) {
    if (T.it.puff > 0 && T.me.puff > 0) {
      pose(c, 'idle');
      pose(F, 'idle');
      go(T, 'rest');
    } else {
      T.won = T.it.puff <= 0;
      if (T.by === 'rival' && w.s.rival) w.s.rival.owed = T.won;
      pose(T.won ? F : c, 'sit');
      pose(T.won ? c : F, 'happy');
      if (T.won) c.glad = 3;
      go(T, 'down');
      w.fx('dust', T.x, T.z, { big: true });
      w.emit('sfx', { name: 'boom', x: T.x, z: T.z });
      w.emit('tussle', { st: 'down', won: T.won, by: T.by, foe: F });
    }
  } else if (T.st === 'rest' && T.t > 0.7 - 0.1 * F.skill) nextTell(w, T);
  else if (T.st === 'down' && T.t > 2) {
    if (T.won && !F.straw) manners(w, T);
    else finish(w, T);
  }
}

// It has won. What it does next is its own idea, and yours to praise or scold.
function manners(w, T) {
  const c = w.s.creature,
    m = c.mind,
    lean = opinion(m, 'help_up') - opinion(m, 'gloat') + c.align * 0.8 + 0.12 + (luck(w) - 0.5) * 0.5;
  go(T, 'after');
  c.plan = makePlan(w, c, lean >= 0 ? 'help_up' : 'gloat', w.s.villages[0]);
  if (c.plan) c.plan.why = lean >= 0 ? 'it felt sorry for the other one' : 'it’s very pleased with itself';
}

function finish(w, T) {
  const c = w.s.creature,
    b = (w.s.bouts ||= { won: 0, lost: 0 });
  w.s.tussle = null;
  c.anim = 'idle';
  c.think = 1.5;
  if (T.by === 'rival') rivalTussle(w, T.won, T.foe);
  if (T.won === null) return w.emit('tussle', { st: 'over', won: null, by: T.by, foe: T.foe });
  c.energy = clamp(c.energy - 0.1);
  c.str = clamp(c.str + (T.won ? 0.05 : 0.03));
  if (!T.foe.straw) b[T.won ? 'won' : 'lost']++;
  w.emit('tussle', { st: 'over', won: T.won, by: T.by, foe: T.foe });
}
// Called off, with no hard feelings.
export function stopTussle(w) {
  const T = w.s.tussle;
  if (T && ['down', 'after'].includes(T.st)) {
    w.s.creature.plan = null;
    return finish(w, T);
  }
  if (T) {
    T.won = null;
    w.s.creature.plan = null;
    finish(w, T);
  }
}

// Something to practice on: somebody's idea of your own creature, made of straw, about its size and none too bright.
export function strawFoe(w) {
  const c = w.s.creature,
    S = w.isle.spire,
    a = angleTo(S.x, S.z, c.x, c.z);
  return {
    name: 'Strawbert',
    species: c.species,
    straw: true,
    size: bulk(c) * 0.92,
    align: 0,
    skill: 0,
    x: S.x + Math.sin(a) * 16,
    z: S.z + Math.cos(a) * 16,
  };
}
export function tidyBouts(s) {
  s.tussle = null;
  const n = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  if (s.bouts) s.bouts = { won: n(s.bouts.won), lost: n(s.bouts.lost) };
}
export const knownSpecies = (id) => Object.hasOwn(SPECIES, id);
