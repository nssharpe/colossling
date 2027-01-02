// The little one: your creature brings sticks to a spot by the Spire, and after that there's an egg. If the two of you are busy a
// long way from there, it picks them up where it's working, keeps them in its coat, and builds where you are. The egg goes in there
// too, and is carried about until it opens. What hatches trots behind it and has a go at whatever it does, badly. What it sees often it comes to like, and what you tell it matters too, so it can
// turn out nothing like the big one.
// What's worth keeping is in s.little, which is optional and travels with you. Where it is and what it's up to this minute is in
// w.little, and is never saved. Everything here is deliberately shut off from the rest of the rules: it never goes through
// w.deed or w.cast, never makes a real rock, fire or cloud, and has dice of its own, so no story, door, challenge, rival or giant
// can tell it's there.
import { clamp, dist2, angleTo, dampAngle, makeRng } from '../util.js';
import { ISLES } from './isles.js';
import { SPECIES, ACTIONS, shiftAlign } from './brain.js';
import { bulk } from './creature.js';
import { awake } from './titans.js';
import { finished, progress } from './voyage.js';
import { dayOf, okLook, nearDoor } from './play.js';

export const GROWN = 3.2, // how big yours has to be before it gets ideas
  STICKS = 6,
  TINY = 0.34, // a hatchling is 1
  YOUTH = 3600, // seconds together before it starts looking out to sea
  MOST = 7; // one for every island
const NAMES = ['Smidgen', 'Thimble', 'Nubbin', 'Oddment', 'Fidget', 'Scrap', 'Wobble', 'Tiddle', 'Morsel', 'Speckle'];

// Everything it can have a go at. from: what it's copying. moral: how its own nature leans when it's done it. at: what it goes
// up to, if there's one about (nothing here ever needs one). anim, t: what it looks like. flop: what it ends up doing afterward.
// say: the habit. doing: right now. oops: what went wrong. {k} is its name.
export const TRICKS = {
  water: {
    from: ['cast_rain', 'cast_frost', 'cast_gust'],
    moral: 0.3,
    at: 'field',
    anim: 'cast',
    t: 2.6,
    flop: 'sit',
    pic: 'rain',
    say: 'watering things',
    doing: 'making it rain on itself',
    oops: '{k} made it rain. Mostly on {k}.',
  },
  stick: {
    from: ['give_wood'],
    moral: 0.3,
    at: 'store',
    bring: 'stick',
    anim: 'give',
    t: 1,
    flop: 'fall',
    pic: 'tree',
    say: 'bringing people sticks',
    doing: 'dragging a stick around',
    oops: '{k} brought the village a stick. Then it fell over the stick.',
  },
  berry: {
    from: ['give_food', 'cast_bounty', 'cast_flock'],
    moral: 0.3,
    at: 'store',
    bring: 'berry',
    anim: 'give',
    t: 1,
    flop: 'eat',
    pic: 'food',
    say: 'bringing people berries',
    doing: 'carrying berries very carefully',
    oops: '{k} set off with two berries and arrived with one.',
  },
  hug: {
    from: ['pat_folk', 'cast_mend', 'hug_woollop', 'help_up', 'visit_wild'],
    moral: 0.3,
    at: 'folk',
    cling: true,
    anim: 'pat',
    t: 4.2,
    flop: 'sit',
    pic: 'heart',
    say: 'hugging ankles',
    doing: 'hugging an ankle',
    oops: '{k} hugged somebody’s ankle and forgot to let go.',
  },
  jig: {
    from: ['dance'],
    moral: 0.25,
    at: 'village',
    anim: 'dance',
    t: 3.6,
    flop: 'fall',
    pic: 'note',
    say: 'dancing',
    doing: 'doing a very small dance',
    oops: '{k} danced right to the end, and then fell over.',
  },
  boo: {
    from: ['scare', 'gloat'],
    moral: -0.3,
    at: 'woollop',
    anim: 'roar',
    t: 1.5,
    flop: 'cower',
    pic: 'roar',
    say: 'scaring woollops',
    doing: 'being terrifying',
    oops: '{k} roared. A woollop looked up. {k} ran away.',
  },
  pebble: {
    from: ['throw_rock'],
    moral: 0,
    at: 'rock',
    anim: 'throw',
    t: 0.9,
    flop: 'sit',
    pic: 'rock',
    say: 'throwing pebbles',
    doing: 'throwing a pebble',
    oops: '{k} threw a pebble straight up. It came straight down.',
  },
  kick: {
    from: ['smash_house', 'wrestle', 'cast_quake'],
    moral: -0.5,
    at: 'house',
    anim: 'smash',
    t: 1.1,
    flop: 'hop',
    pic: 'house',
    say: 'kicking houses',
    doing: 'kicking a house',
    oops: '{k} kicked a house. The house is fine. {k} has a sore foot.',
  },
  sneeze: {
    from: ['cast_fire', 'cast_bolt', 'cast_skyfall'],
    moral: -0.55,
    at: 'here',
    anim: 'cast',
    t: 1.4,
    flop: 'hop',
    pic: 'fire',
    say: 'sneezing sparks',
    doing: 'setting fire to a daisy',
    oops: '{k} sneezed, and set light to one daisy.',
  },
  munch: {
    from: ['eat_tree', 'eat_food'],
    moral: 0,
    at: 'tree',
    anim: 'eat',
    t: 1.8,
    flop: 'sit',
    pic: 'tree',
    say: 'biting trees',
    doing: 'biting a tree',
    oops: '{k} bit a tree. It had expected something nicer.',
  },
  gum: {
    from: ['eat_folk', 'eat_woollop', 'throw_folk'],
    moral: -0.5,
    at: 'folk',
    cling: true,
    anim: 'eat',
    t: 3.4,
    flop: 'sit',
    pic: 'foot',
    say: 'chewing people’s boots',
    doing: 'chewing on a boot',
    oops: '{k} tried to eat somebody, starting with a boot. That’s as far as it got.',
  },
  pinch: {
    from: ['raid_store'],
    moral: -0.35,
    at: 'store',
    anim: 'grab',
    t: 1,
    flop: 'basket',
    pic: 'bite',
    say: 'stealing turnips',
    doing: 'stealing one turnip',
    oops: '{k} stole a turnip, and has its head stuck in the basket.',
  },
  sprout: {
    from: ['cast_grove'],
    moral: 0.25,
    at: 'here',
    anim: 'squat',
    t: 2.4,
    flop: 'hop',
    pic: 'tree',
    say: 'planting flowers',
    doing: 'planting a seed upside down',
    oops: '{k} planted a flower while standing on it.',
  },
  lull: {
    from: ['cast_slumber'],
    moral: 0.1,
    at: 'folk',
    anim: 'cast',
    t: 2.6,
    flop: 'sleep',
    pic: 'sleep',
    say: 'singing lullabies',
    doing: 'singing everybody to sleep',
    oops: '{k} sang a lullaby. It only worked on {k}.',
  },
  bubble: {
    from: ['cast_bubble', 'cast_ward'],
    moral: 0.1,
    at: 'here',
    anim: 'cast',
    t: 1.2,
    flop: 'float',
    pic: 'bubble',
    say: 'blowing bubbles',
    doing: 'blowing a bubble',
    oops: '{k} blew a bubble, and is now in it.',
  },
  glow: {
    from: ['cast_lantern'],
    moral: 0.25,
    at: 'village',
    anim: 'cast',
    t: 1.2,
    flop: 'spin',
    pic: 'lantern',
    say: 'lighting things up',
    doing: 'making a light',
    oops: '{k} made a light, and can’t catch it.',
  },
  shoo: {
    from: ['chase_murk'],
    moral: 0.2,
    at: 'here',
    anim: 'smash',
    t: 1,
    flop: 'fall',
    pic: 'murk',
    say: 'chasing things off',
    doing: 'chasing off something that’s gone',
    oops: '{k} chased it off. It had already left.',
  },
  toe: {
    from: ['soothe'],
    moral: 0.3,
    at: 'giant',
    anim: 'pat',
    t: 2,
    flop: 'hop',
    pic: 'giant',
    say: 'being nice to giants',
    doing: 'patting a giant’s toe',
    oops: '{k} patted the giant’s toe. The giant hasn’t noticed yet.',
  },
  plop: {
    from: ['poop_field', 'poop_village', 'poop_wild'],
    moral: 0,
    at: 'here',
    anim: 'squat',
    t: 1.8,
    flop: 'hop',
    pic: 'swirl',
    say: 'leaving small surprises',
    doing: 'leaving a small surprise',
    oops: '{k} left something very small, and is very proud of it.',
  },
  tail: {
    from: ['play_ball'],
    moral: 0,
    at: 'here',
    anim: 'look',
    t: 0.5,
    flop: 'spin',
    pic: 'ball',
    say: 'chasing its own tail',
    doing: 'chasing its own tail',
    oops: '{k} went after the ball, and caught its own tail.',
  },
};
export const TRICK_IDS = Object.keys(TRICKS);
const COPIES = Object.fromEntries(TRICK_IDS.flatMap((k) => TRICKS[k].from.map((id) => [id, k])));
export const copyOf = (id) => COPIES[id] || null;

// ---- small helpers ---------------------------------------------------------------------------------
// Its own dice, started from how this game stands, so it never changes how anything else turns out.
const die = (R) => R.rng();
const setAnim = (b, name) => {
  if (b.anim !== name) {
    b.anim = name;
    b.animT = 0;
  }
};
const voice = (L) => ({ species: L.species, size: Math.max(0.5, L.size * 1.3), creature: L.align });
const noise = (w, who, name, o = {}) =>
  w.emit('sfx', { name, x: who.b.x, z: who.b.z, as: voice(who.L), v: 0.6, rate: 1.15, ...o });
const tell = (w, st, o = {}) => w.emit('little', { st, ...o });
const body = (x, z, size) => ({
  x,
  z,
  y: 0,
  ry: 0,
  size,
  anim: 'idle',
  animT: 0,
  move: 0,
  glad: 0,
  sad: 0,
  run: 0,
  trip: 6,
  idle: 20,
});
export const kid = (w) => (w.s.little && (w.s.little.st === 'up' || w.s.little.st === 'leave') ? w.s.little : null);
export const kidBody = (w) => (kid(w) && w.little?.me?.b) || null;
export const kinHere = (w) => w.little?.kin || null;
export const nest = (w) => {
  const L = w.s.little;
  return L && ['sticks', 'nest', 'egg'].includes(L.st) && L.isle === w.s.isle && L.n > 0 ? L : null;
};
// What your creature has in its coat: how many sticks, and whether the egg's in there.
export const pockets = (s) => ({ sticks: (s.little?.st === 'sticks' && s.little.coat) || 0, egg: !!s.little?.tuck });

// What there is to point at: what the egg, the little one or a grown one is called by the hand, where, and how big.
export function littlePicks(w) {
  const out = [],
    L = nest(w),
    R = w.little,
    c = w.s.creature;
  if (!c || w.s.trial || w.hand.hold || w.hand.charge) return out;
  // While the egg's in your creature's coat there's only an empty nest, so a stroke is for your creature.
  if (L && !L.tuck) out.push(['nest', L, L.x, w.h(L.x, L.z) + 0.8, L.z, L.st === 'egg' ? 1.25 : 1, 1]);
  for (const [type, who] of [
    ['little', kid(w) && R?.me],
    ['kin', R?.kin],
  ])
    if (who) {
      const b = who.b;
      out.push([type, b, b.x, b.y + (b.lift || 0) + 1.35 * b.size, b.z, 0.45 + b.size * 1.1, 1]);
    }
  return out;
}

// ---- starting ---------------------------------------------------------------------------------------
// Kinds of egg this game has come across: the first three, its own kind, and any from an island that's been won.
export const kinds = (s) =>
  Object.keys(SPECIES).filter(
    (k) => !SPECIES[k].from || k === s.creature?.species || progress(s, SPECIES[k].from).done,
  );
const wonIsles = (s) => Object.keys(ISLES).filter((id) => progress(s, id).done);
export const homesLeft = (s) => wonIsles(s).filter((id) => !(s.little?.kin || []).some((k) => k.isle === id));
const ready = (s) => !!s.creature && s.creature.size >= GROWN && finished(s) >= 3;

// Somewhere flat by the Spire, out of everybody's way. Or the same within `far` of somewhere else, if that's where you both are.
function nestSpot(w, S = w.isle.spire, far = 0) {
  const s = w.s,
    T = s.titan;
  let best = null,
    score = 1e9;
  for (let i = 0; i < 160; i++) {
    const a = 2.2 + i * 2.39996,
      r = far ? 1 + ((i % 20) / 19) * (far - 1) : 9 + (i % 20) * 0.8,
      x = S.x + Math.cos(a) * r,
      z = S.z + Math.sin(a) * r;
    if (w.h(x, z) < 0.9 || w.terrain.slopeAt(x, z) > 0.4 || nearDoor(w, x, z, 7)) continue;
    if ([...(s.spots.trials || []), ...s.glyphs].some((g) => dist2(g.x, g.z, x, z) < 7)) continue;
    // Not so near a storehouse that wood you bring the nest ends up in there.
    if (s.buildings.some((b) => dist2(b.x, b.z, x, z) < (far && b.kind === 'store' ? 12 : 6))) continue;
    if (s.fields.some((f) => dist2(f.x, f.z, x, z) < 6)) continue;
    if (T && dist2(T.x, T.z, x, z) < 14) continue;
    if (s.isle === 'own' && s.own.deco.some((o) => dist2(o.x, o.z, x, z) < 4.5)) continue;
    let q = r + w.terrain.slopeAt(x, z) * 20;
    for (const t of s.things)
      if ((t.kind === 'tree' || t.kind === 'boulder' || t.kind === 'rock') && dist2(t.x, t.z, x, z) < 3.4) q += 5;
    if (q < score) {
      score = q;
      best = { x, z };
    }
  }
  return best || (far ? null : w.ashore(S.x + 10, S.z + 10));
}

function start(w) {
  const s = w.s,
    R = {
      rng: makeRng((Math.floor(s.t * 60) + s.seed * 977 + 31) >>> 0),
      me: null,
      kin: null,
      props: [],
      gave: {},
      look: 0,
      calm: 0,
      minded: 0,
      told: {},
      // Wherever your creature was when the game was opened is where you're both busy, for the first minute.
      work: s.creature && { x: s.creature.x, z: s.creature.z, t: s.t },
    };
  w.on('did', ({ id }) => saw(w, id));
  w.on('cast', (e) => e.who === 'god' && work(w, R, e.x, e.z));
  // You've reached for something and couldn't. It drops what it's doing about sticks and lets you get on.
  w.on('outOfReach', () => {
    if (s.creature?.plan?.kid && s.little?.st !== 'up') s.creature.plan = null;
  });
  const here = (s.little?.kin || []).find((k) => k.isle === s.isle);
  if (here) {
    // It heard you coming, and is on its way down to meet you.
    const at = homeSpot(w);
    R.kin = {
      L: here,
      home: at,
      kin: true,
      b: Object.assign(body(at.x, at.z, here.size), { greet: 30, idle: 30 + die(R) * 30 }),
    };
  }
  return R;
}
// Where a grown one has made itself at home: a quiet spot between the Spire and the first village.
function homeSpot(w) {
  const S = w.isle.spire,
    v = w.s.villages[0] || S,
    a = angleTo(S.x, S.z, v.x, v.z) + 0.9;
  for (let i = 0; i < 60; i++) {
    const r = 20 + (i % 6) * 3,
      q = a + Math.ceil(i / 2) * 0.35 * (i % 2 ? 1 : -1),
      x = S.x + Math.sin(q) * r,
      z = S.z + Math.cos(q) * r;
    if (w.h(x, z) > 1 && w.terrain.slopeAt(x, z) < 0.5 && !w.nearest(w.s.buildings, x, z, undefined, 5))
      return { x, z };
  }
  return w.ashore(S.x + 14, S.z);
}

// ---- every step -------------------------------------------------------------------------------------
export function stepLittle(w, dt) {
  const s = w.s,
    c = s.creature;
  if (!c) return;
  const R = (w.little ||= start(w));
  R.minded = Math.max(0, R.minded - dt);
  for (const p of R.props) p.t += dt;
  if (R.props.length && R.props.some((p) => p.t > p.life)) R.props = R.props.filter((p) => p.t <= p.life);
  if ((R.look -= dt) < 0) {
    R.look = 2;
    lookAround(w, R);
  }
  const L = s.little;
  if (R.kin) stepKin(w, R, dt);
  if (!L) return;
  errands(w, R, L, dt);
  if (L.st === 'up') stepKid(w, R, L, dt);
  else if (L.st === 'leave') stepLeaving(w, R, L, dt);
}

// Every couple of seconds: is it time for any of this, and is the nest still where it was?
function lookAround(w, R) {
  const s = w.s,
    L = s.little;
  if (!L) {
    if (ready(s) && calm(w)) s.little = { st: 'sticks', t: 8 + die(R) * 14, n: 0, kin: [] };
    return;
  }
  if (L.st === 'rest' && L.kin.length < MOST && homesLeft(s).length && L.t <= 0 && ready(s))
    Object.assign(L, { st: 'sticks', t: 10, n: 0, isle: null });
  if (['sticks', 'nest', 'egg'].includes(L.st) && L.n > 0) {
    // You've sailed, or the ground has gone from under it. It brings everything along, a stick at a time.
    const moved = L.isle !== s.isle;
    if (L.tuck) {
      // The egg's in its coat already. The nest stays where it was.
      if (moved) Object.assign(L, { isle: s.isle, n: 0 });
    } else if (moved || w.h(L.x, L.z) < 0.3 || s.buildings.some((b) => dist2(b.x, b.z, L.x, L.z) < 3.4)) {
      Object.assign(L, (!moved && nestSpot(w, { x: L.x, z: L.z }, 14)) || nestSpot(w), { isle: s.isle });
      tell(w, 'moved', { egg: L.st === 'egg', isle: moved, n: L.n });
    }
  }
}
// Nothing going on that matters more.
const calm = (w) => {
  const s = w.s;
  return !(
    s.tussle ||
    s.trial ||
    awake(s.titan) ||
    (s.peril && (s.peril.on || s.peril.warned)) ||
    w.small?.ride ||
    w.small?.game
  );
};
// Nobody left to win over here, so there's no hurry about anything.
const settled = (w) => !!w.s.won || w.s.isle === 'own';
// Could the big one spare a moment? Never instead of something you've asked for, or something it's in the middle of.
function spare(w) {
  const c = w.s.creature,
    p = c.plan;
  return (
    calm(w) &&
    (!c.order || (settled(w) && c.order.there && c.order.t > 6)) &&
    !c.hold &&
    !(c.sad > 0) &&
    c.anim !== 'sleep' &&
    !(c.ask > w.s.t) &&
    !(c.hunger > 0.85) &&
    !(p && (p.kid || p.id === 'sleep' || !ACTIONS[p.id].quiet)) &&
    !(w.hand.hold && dist2(w.hand.x, w.hand.z, c.x, c.z) < 18) &&
    w.h(c.x, c.z) > 0
  );
}
// Your reach goes where it goes, so it never drags you home for a stick. Where the two of you are busy: the last place you sent it,
// worked a miracle or had something in your hand, for a minute afterward. Just watching it, a long way from home, counts too.
function busyAt(w, R) {
  const s = w.s,
    c = s.creature,
    h = w.hand,
    S = w.isle.spire;
  if (c.order && c.order !== R.order) work(w, R, c.order.x, c.order.z);
  else if (h.hold && dist2(h.x, h.z, c.x, c.z) < reachOf(c) && !(s.t - R.work?.t < 1)) work(w, R, h.x, h.z);
  R.order = c.order;
  if (R.work && s.t - R.work.t < 60) return R.work;
  return !settled(w) && dist2(h.x, h.z, c.x, c.z) < 30 && dist2(c.x, c.z, S.x, S.z) > 40 ? c : null;
}
// The middle of it: you don't work all round a village without it knowing where the village is.
function work(w, R, x, z) {
  const o = R.work,
    k = o && dist2(o.x, o.z, x, z) < 24 ? 0.35 : 1;
  R.work = { x: k < 1 ? o.x + (x - o.x) * k : x, z: k < 1 ? o.z + (z - o.z) * k : z, t: w.s.t };
}
const reachOf = (c) => 15 + c.size * 2.5;
// How far from that it'll go for any of this. Well inside your reach, so nothing you're doing is ever out of it.
const tether = (c) => clamp(reachOf(c) * 0.45, 8, 13);
const NEARBY = 26; // a nest this close to your work is as good as there
// An errand for the big one. To the rest of the rules it's only out for a wander: nothing you could praise it for, and it teaches it
// nothing. `say` is what its card says.
const errand = (w, kid, say, steps) => {
  w.s.creature.order = null;
  return (w.s.creature.plan = {
    id: 'explore',
    steps,
    i: 0,
    t: 0,
    total: 0,
    started: false,
    credit: 0,
    kid,
    say,
  });
};
const near = (c, extra = 0) => 0.7 + bulk(c) * 0.55 + extra;

const NOTHING = { do: 'anim', name: 'idle', t: 0.05 };
// A good moment for somebody to be born: nobody's hands are full, and it isn't on its way anywhere.
const lull = (w) => {
  const c = w.s.creature;
  return (
    (!c.order || c.order.there) && !w.hand.hold && !w.hand.charge && !c.hold && !(c.move > 0.5) && c.anim !== 'sleep'
  );
};
// The egg goes in its coat, in front, where you can see it.
function tuck(w, L) {
  L.tuck = true;
  const c = w.s.creature;
  w.emit('sfx', { name: 'tick', x: c.x, z: c.z });
  tell(w, 'tuck');
}
const inCoat = (L) => L.coat || 0;
// All six, or as many as it has: out of its coat and into the nest.
function putDown(w, R, L, n, st = 'down') {
  const c = w.s.creature;
  L.n = Math.min(STICKS, L.n + n);
  L.coat = Math.max(0, inCoat(L) - n);
  L.t = 14 + die(R) * 14;
  w.fx('dust', L.x, L.z);
  w.emit('sfx', { name: 'tick', x: L.x, z: L.z });
  tell(w, st, { n: L.n + inCoat(L), at: 'nest' });
  if (L.n >= STICKS) {
    delete L.coat;
    Object.assign(L, { st: 'nest', t: dist2(c.x, c.z, L.x, L.z) < 12 ? 2 : 9 });
  }
}
// Something you've brought it yourself: a tree is a lot of sticks. Set down on the nest, or handed to your creature once it has
// started on this and isn't hungry. It's between the three of you, so no story or storehouse counts it. Says whether it was wanted.
const STICKY = { tree: 3, wood: 2 };
const wood = (w, e) =>
  w.s.little?.st === 'sticks' && Object.hasOwn(STICKY, e.kind) && !e.item && !e.trial && !(e.burn > 0) && calm(w);
export function woodToNest(w, e) {
  const L = nest(w);
  if (!L || e.by !== 'god' || !wood(w, e) || dist2(e.x, e.z, L.x, L.z) > 3.2) return false;
  w.remove(e);
  const R = (w.little ||= start(w));
  putDown(w, R, Object.assign(L, { coat: inCoat(L) + STICKY[e.kind] }), STICKY[e.kind], 'stick');
  w.fx('hearts', L.x, L.z, { y: w.h(L.x, L.z) + 1.4 });
  tell(w, 'helped');
  return true;
}
export function woodToCoat(w, e) {
  const L = w.s.little,
    c = w.s.creature;
  if (!wood(w, e) || !(L.n + inCoat(L)) || (e.kind === 'tree' && c.hunger >= 0.3) || c.anim === 'sleep') return false;
  if (dist2(c.x, c.z, e.x, e.z) > 2.2 + bulk(c) * 1.1) return false;
  w.remove(e);
  L.coat = Math.min(STICKS, inCoat(L) + STICKY[e.kind]);
  L.t = Math.max(L.t, 12);
  c.glad = Math.max(c.glad || 0, 2);
  w.fx('hearts', c.x, c.z, { y: c.y + bulk(c) * 2.6 });
  tell(w, 'helped');
  tell(w, 'stick', { n: Math.min(STICKS, L.n + L.coat), at: 'coat' });
  return true;
}

function errands(w, R, L, dt) {
  const c = w.s.creature,
    p = c.plan?.kid ? c.plan : null,
    here = busyAt(w, R);
  if (p && !calm(w))
    c.plan = null; // sticks can wait
  else if (p) mindPlan(w, R, L, p, dt);
  // Called away with a stick in its mouth, it brings the stick.
  if (p?.kid === 'stick' && p.i >= 2) R.got = !p.put;
  R.stick = !!R.got && (!!p || !!c.order || !c.plan) && !['sleep', 'eat'].includes(c.anim);
  if (p?.put && p.i === 4) p.say = 'on its way back to you';
  if (L.st === 'rest') {
    L.t -= dt;
    return;
  }
  if (R.meet > w.s.t && L.st === 'up' && !p && !c.order && spare(w)) meet(w, R);
  if (L.st === 'up' || L.st === 'leave') return;
  const gap = L.n ? dist2(c.x, c.z, L.x, L.z) : 0,
    S = w.isle.spire;
  // Called away from a nest it was making out here, it brings the sticks.
  if (L.n && L.st !== 'egg' && c.order && gap < 5 + bulk(c) * 1.5 && dist2(L.x, L.z, S.x, S.z) > 30)
    if (dist2(c.order.x, c.order.z, L.x, L.z) > NEARBY)
      Object.assign(L, { st: 'sticks', coat: Math.min(STICKS, inCoat(L) + L.n), n: 0, t: 20 });
  if (L.st === 'egg') {
    L.t += dt;
    // Off somewhere, or you are? The egg comes too.
    if (!L.tuck && (c.order || (L.sat && !p)) && gap < 5 + bulk(c) * 1.5 && calm(w)) {
      const to = c.order || here;
      if (to && dist2(to.x, to.z, L.x, L.z) > 16) tuck(w, L);
    }
    // It's warm enough in there, or under there, without any help. Rubbing it is only quicker.
    if (L.warm >= 1) R.due = (R.due || 0) + dt;
    if (L.tuck || L.t > 50) warm(w, R, L, dt / 190, 'it');
    if (L.st !== 'egg') return;
  } else if (calm(w)) L.t -= dt;
  if (p || !spare(w)) return;
  if (L.st === 'sticks' && L.t <= 0) sticks(w, R, L, here);
  else if (L.st === 'nest' && L.t <= 0) {
    // Called away before there was an egg: if you're both somewhere else for long, it starts again there.
    if (here && gap > NEARBY) {
      if ((R.lost = (R.lost || 0) + dt) > 40) Object.assign(L, { st: 'sticks', n: 0, t: 0, isle: w.s.isle, coat: 3 });
      return;
    }
    R.lost = 0;
    L.t = 20;
    errand(w, 'sit', 'busy. Please look away', [
      { do: 'goto', x: L.x, z: L.z, near: 0.5 + bulk(c) * 0.12 },
      { do: 'anim', name: 'sit', t: 5 },
      { do: 'goto', ...beside(w, L), near: 0.6 + bulk(c) * 0.12 },
    ]);
  } else if (L.st === 'egg' && (!L.sat || (R.calm -= dt) < 0)) {
    // First it won't leave. After that it lets you have a go at warming it, and if you don't, it gets on with it.
    const first = !L.sat;
    if (!L.tuck && here && gap > NEARBY) return;
    R.calm = 24;
    L.sat = true;
    errand(
      w,
      first ? 'brood' : 'rub',
      first ? 'curled around its egg' : 'warming its egg',
      L.tuck
        ? [NOTHING, { do: 'anim', name: 'pat', t: 4 }]
        : [
            { do: 'goto', ...beside(w, L), near: 0.7 + bulk(c) * 0.12 },
            { do: 'anim', name: first ? 'sit' : 'pat', t: first ? (here ? 12 : 45) : 5 },
          ],
    );
  }
}
// The next stick, or what to do with the ones it has.
function sticks(w, R, L, busy) {
  const c = w.s.creature,
    // If it's off on business of its own, then right where it is will do.
    here = busy && dist2(c.x, c.z, busy.x, busy.z) > tether(c) ? c : busy,
    S = w.isle.spire,
    has = inCoat(L),
    base = L.n ? L : S,
    by = here && dist2(here.x, here.z, base.x, base.z) > NEARBY ? null : base;
  L.t = 15; // and if you call it away, it'll try again soon
  if (!here || (by && has >= Math.min(2, STICKS - L.n)) || has >= STICKS) {
    // A quiet moment, or as many as it can carry. They all go down in one trip.
    if (!by && here) {
      const at = nestSpot(w, here, tether(c));
      if (!at) return;
      if (L.n) tell(w, 'moved', { closer: true, n: L.n });
      Object.assign(L, at, { n: 0, isle: w.s.isle });
    } else if (!L.n) Object.assign(L, nestSpot(w), { isle: w.s.isle });
    if (has)
      return void errand(w, 'build', 'very busy with some sticks', [
        { do: 'goto', x: L.x, z: L.z, near: near(c, 0.5) },
        ...[...Array(Math.ceil(Math.min(has, STICKS - L.n) / 2))].map(() => ({ do: 'anim', name: 'give', t: 0.9 })),
      ]);
    L.t = R.got ? 8 : L.n ? 40 : 15;
    const tree = w.nearest(w.s.things, c.x, c.z, (o) => o.kind === 'tree' && o.mode === 'rest' && o.size > 0.4, 70),
      a = die(R) * 6.28,
      from = tree || w.ashore(L.x + Math.cos(a) * 14, L.z + Math.sin(a) * 14);
    return void errand(w, 'stick', 'looking for something', [
      ...(R.got
        ? [NOTHING, NOTHING]
        : [
            { do: 'goto', x: from.x, z: from.z, near: near(c, 0.3) },
            { do: 'anim', name: 'grab', t: 0.9 },
          ]),
      { do: 'goto', x: L.x, z: L.z, near: near(c, 0.5) },
      { do: 'anim', name: 'give', t: 1.1 },
    ]);
  }
  // One from right here, for its coat: under a tree, if there's one within a step or two.
  const inside = (o) => dist2(o.x, o.z, here.x, here.z) < tether(c),
    tree = w.nearest(w.s.things, c.x, c.z, (o) => o.kind === 'tree' && o.mode === 'rest' && inside(o), 8),
    a = die(R) * 6.28,
    r = 1.2 + bulk(c) * 0.5,
    at = tree || { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r };
  if (!inside(at) || w.h(at.x, at.z) < 0.2) return void (L.t = 1);
  if (!tree) prop(w, R, 'stick', at.x, at.z, 20, { s: 0.5 + bulk(c) * 0.3 });
  errand(w, 'gather', has ? 'after another stick' : 'picking up a stick, for no reason', [
    { do: 'goto', x: at.x, z: at.z, near: near(c, 0.1) },
    { do: 'anim', name: 'grab', t: 0.9 },
    { do: 'anim', name: 'pat', t: 0.9 },
  ]);
}
const beside = (w, L) => {
  const r = bulk(w.s.creature) * 0.95 + 0.5,
    S = w.isle.spire,
    a = angleTo(S.x, S.z, L.x, L.z); // on the far side from the Spire, so it never stands between the two
  return { x: L.x + Math.sin(a) * r, z: L.z + Math.cos(a) * r };
};

// What happens as it works through one of those errands.
function mindPlan(w, R, L, p, dt) {
  const c = w.s.creature,
    me = R.me?.b;
  const face = (x, z) => {
    c.ry = dampAngle(c.ry, angleTo(c.x, c.z, x, z), 5, dt);
  };
  if (p.kid === 'stick') {
    if (p.i === 1 && !p.got) p.got = true;
    if (p.i === 2) p.say = L.n ? 'carrying a stick. Another one' : 'carrying a stick';
    if (p.i === 3) {
      face(L.x, L.z);
      if (p.t > 0.55 && !p.put) {
        p.put = true;
        L.coat = inCoat(L) + 1;
        putDown(w, R, L, 1, 'stick');
      }
    }
  } else if (p.kid === 'gather') {
    // Counted the moment it's off the ground, so calling it away never loses one.
    if (p.i === 1 && p.t > 0.5 && !p.put) {
      p.put = true;
      L.coat = Math.min(STICKS, inCoat(L) + 1);
      L.t = 44 + die(R) * 16;
      const o = R.props.findLast((q) => q.k === 'stick');
      if (o) o.life = Math.min(o.life, o.t + 0.1);
      w.emit('sfx', { name: 'tick', x: c.x, z: c.z });
      tell(w, 'stick', { n: Math.min(STICKS, L.n + L.coat), at: 'coat' });
    }
  } else if (p.kid === 'build') {
    if (p.i >= 1) face(L.x, L.z);
    if (p.i >= 1 && p.t > 0.45 && p.put !== p.i) {
      p.put = p.i;
      putDown(w, R, L, Math.min(2, inCoat(L)));
    }
    if (L.st === 'nest') L.t = Math.min(L.t, 1); // and while it's there
  } else if (p.kid === 'sit') {
    if (p.i >= 2 && L.st === 'nest') layEgg(w, R, L);
  } else if (p.kid === 'brood' || p.kid === 'rub') {
    if (L.st !== 'egg') {
      c.plan = null;
      return;
    }
    if (p.i === 1) {
      if (!L.tuck) face(L.x, L.z);
      if (p.kid === 'rub') {
        p.lit = (p.lit || 0) + dt;
        if (p.lit > 1) {
          p.lit = 0;
          if (L.tuck)
            w.fx('spark', c.x + Math.sin(c.ry) * bulk(c) * 0.6, c.z + Math.cos(c.ry) * bulk(c) * 0.6, {
              y: c.y + bulk(c) * 1.2,
            });
          else w.fx('spark', L.x, L.z, { y: w.h(L.x, L.z) + 0.7 });
        }
        warm(w, R, L, dt * 0.045, 'it');
      }
    }
    // Nowhere near home, it doesn't leave its egg lying about.
    if (p.kid === 'brood' && p.i === 1 && p.t > 11 && !L.tuck && busyAt(w, R)) tuck(w, L);
  } else if (!me) c.plan = null;
  else if (p.kid === 'scruff') {
    if (p.i === 0) Object.assign(p.steps[0], { x: me.x, z: me.z });
    if (p.i >= 1) face(me.x, me.z);
    if (p.i === 2) me.held = 0.25; // it's in the air, and not enjoying it
  } else if (p.kid === 'douse') {
    if (p.i === 1 && p.t > 0.7 && !p.put) {
      p.put = true;
      for (const o of R.props)
        if (o.k === 'scorch' && dist2(o.x, o.z, c.x, c.z) < 6 + bulk(c)) {
          o.out = true;
          w.fx('steam', o.x, o.z);
        }
    }
  } else if (p.i === 0 && p.kid === 'pat') Object.assign(p.steps[0], { x: me.x, z: me.z });
  else if (p.i >= 1 && p.kid !== 'join') face(me.x, me.z);
}

// Who's in the next egg: about half the time the same kind as its parent. It's settled when an island is opened, long before
// there's an egg, so that the body can be built behind the loading card and hatching doesn't stop the game.
export function inside(w) {
  const s = w.s,
    roll = makeRng((s.seed || 1) * 31 + (s.little?.kin?.length || 0) * 977 + 5),
    others = kinds(s).filter((k) => k !== s.creature.species);
  return (w.egg ||= roll() < 0.45 || !others.length ? s.creature.species : others[Math.floor(roll() * others.length)]);
}
// Could there be one before the next loading card?
export const soon = (s) =>
  !!s.creature &&
  finished(s) >= 2 &&
  (s.little?.kin?.length || 0) < MOST &&
  !['egg', 'up', 'leave'].includes(s.little?.st);
function layEgg(w, R, L) {
  const s = w.s,
    c = s.creature;
  Object.assign(L, {
    st: 'egg',
    t: 0,
    warm: 0,
    species: inside(w),
    // Its parent's paint if it has any on. Otherwise a few spots in a color of their own.
    paint: c.paint ? { ...c.paint } : { p: 'spots', c: [1, 0, 2, 5, 7, 3][Object.keys(SPECIES).indexOf(c.species)] },
    name: NAMES.filter((n) => !L.kin.some((k) => k.name === n))[Math.floor(die(R) * (NAMES.length - L.kin.length))],
  });
  w.fx('hearts', L.x, L.z, { y: w.h(L.x, L.z) + 1.4 });
  tell(w, 'egg');
}
function warm(w, R, L, n, by) {
  if (L.st !== 'egg') return;
  L.warm = Math.min(1, (L.warm || 0) + n);
  if (L.warm < 1 || !calm(w)) return;
  const s = w.s,
    c = s.creature;
  if (L.tuck) {
    // It's about to have its hands full, so it waits for a good moment. But not for ever.
    if (w.h(c.x, c.z) < 0.3 || (by !== 'you' && !lull(w) && !(R.due > 60))) return;
    const r = bulk(c) * 0.95 + 0.6,
      at = [0, 0.7, -0.7, 1.4, -1.4, 3.14]
        .map((a) => ({ x: c.x + Math.sin(c.ry + a) * r, z: c.z + Math.cos(c.ry + a) * r }))
        .find((o) => w.h(o.x, o.z) > 0.3);
    Object.assign(L, at || { x: c.x, z: c.z }, { isle: s.isle });
  }
  R.due = 0;
  delete L.tuck;
  delete L.coat;
  Object.assign(L, {
    st: 'up',
    t: 0,
    size: TINY,
    age: 0,
    align: 0,
    like: {},
    seen: {},
    did: {},
    day: dayOf(s),
    book: [],
    mark: 0,
  });
  delete L.warm;
  R.me = {
    L,
    b: Object.assign(body(L.x, L.z, TINY), { glad: 4, ry: angleTo(L.x, L.z, w.hand.x, w.hand.z), fresh: 7.5 }),
  };
  // A moment for the two of them, before there's anything to copy. If you've just sent it somewhere, that comes first.
  R.meet = s.t + 20;
  if (!c.order && !c.hold && !(c.plan && !c.plan.kid)) meet(w, R);
  c.glad = 4;
  page(s, L, `${L.name}, one minute old`);
  w.fx('hatch', L.x, L.z);
  tell(w, 'hatch', { by });
  noise(w, R.me, 'hello', { v: 1 });
}
function meet(w, R) {
  const c = w.s.creature,
    b = R.me?.b;
  R.meet = 0;
  if (!b || dist2(c.x, c.z, b.x, b.z) > 14 + bulk(c)) return;
  // It steps back first, so that its nose comes down in front of the little one and not on top of it.
  const to = angleTo(b.x, b.z, c.x, c.z),
    r = 1.4 + bulk(c) * 1.65,
    x = b.x + Math.sin(to) * r,
    z = b.z + Math.cos(to) * r;
  b.fresh = Math.max(b.fresh || 0, 6);
  errand(w, 'meet', 'saying hello to somebody new', [
    // Near enough will do. Something that size can circle a spot for a long time if it has to be exactly on it.
    w.h(x, z) > 0.3
      ? { do: 'goto', x, z, near: 0.6 + bulk(c) * 0.25 }
      : { do: 'goto', x: b.x, z: b.z, near: near(c, 0.9) },
    { do: 'anim', name: 'look', t: 1.2 },
    { do: 'anim', name: 'grab', t: 4 }, // all the way down, for a proper look
    { do: 'anim', name: 'look', t: 1.5 },
  ]);
}
// Your hand, on the egg, or on your creature while the egg's in its coat.
export function rubNest(w, dt) {
  const L = w.s.little;
  if (L?.st === 'egg' && (L.tuck || nest(w))) warm(w, w.little || (w.little = start(w)), L, dt * 0.36, 'you');
}

// ---- its days ---------------------------------------------------------------------------------------
// Scampers, faster the further behind it has fallen.
function scamper(w, b, x, z, stop, dt, k = 1) {
  const d = dist2(b.x, b.z, x, z);
  if (d <= stop) {
    b.move = 0;
    return true;
  }
  const v = Math.min(27, (1.5 + b.size * 2.2 + (d - stop) * 1.5) * k),
    step = Math.min(d, v * dt);
  b.ry = dampAngle(b.ry, angleTo(b.x, b.z, x, z), 9, dt);
  const a = angleTo(b.x, b.z, x, z);
  b.x = clamp(b.x + Math.sin(a) * step, -114, 114);
  b.z = clamp(b.z + Math.cos(a) * step, -114, 114);
  b.move = Math.min(6, v);
  b.run += dt;
  setAnim(b, 'walk');
  return false;
}
const faceTo = (b, x, z, dt) => {
  b.ry = dampAngle(b.ry, angleTo(b.x, b.z, x, z), 6, dt);
};
function pass(w, b, L, dt) {
  b.size = L.size;
  b.animT += dt;
  b.move = 0;
  b.glad = Math.max(0, b.glad - dt);
  b.sad = Math.max(0, b.sad - dt);
  b.scare = Math.max(0, (b.scare || 0) - dt);
  b.lift = Math.max(0, (b.lift || 0) - dt * 1.5);
  b.y = Math.max(-0.3 * b.size, w.h(b.x, b.z));
}
// Something loud or enormous? Returns where from.
function fright(w, b) {
  const s = w.s,
    F = s.wishes.lastFire,
    Z = w.dangerZone,
    T = s.titan;
  if (F && s.t - F.t < 0.4 && dist2(F.x, F.z, b.x, b.z) < 42) return F;
  if (Z && Z.t > s.t && dist2(Z.x, Z.z, b.x, b.z) < 34) return Z;
  if (awake(T) && dist2(T.x, T.z, b.x, b.z) < 34) return T;
  return null;
}

function stepKid(w, R, L, dt) {
  const s = w.s,
    c = s.creature,
    big = bulk(c);
  if (!R.me) {
    // Just opened, or just landed: it's right beside you.
    R.me = { L, b: body(c.x - Math.sin(c.ry) * (big + 1.5), c.z - Math.cos(c.ry) * (big + 1.5), L.size) };
    R.me.b.ry = c.ry;
  }
  const me = R.me,
    b = me.b,
    d = dist2(b.x, b.z, c.x, c.z);
  pass(w, b, L, dt);
  if (d < 45) {
    L.age += dt;
    // Small, then a bit less small, and after about an hour a third as big as the big one.
    L.size = Math.max(L.size, TINY + Math.max(0, c.size / 3 - TINY) * clamp(L.age / YOUTH) ** 0.9);
  }
  if ((b.check = (b.check || 0) - dt) < 0) {
    b.check = 1;
    grows(w, me);
  }
  if (b.held > 0) {
    // Up by the scruff.
    b.held -= dt;
    b.trick = null;
    b.x = c.x + Math.sin(c.ry) * 0.85 * big;
    b.z = c.z + Math.cos(c.ry) * 0.85 * big;
    b.y = c.y + 1.15 * big;
    b.ry = c.ry + Math.PI;
    setAnim(b, 'reel');
    b.animT = 0.2;
    if (b.held <= 0) {
      b.x = c.x + Math.sin(c.ry) * (big * 0.9 + 0.7);
      b.z = c.z + Math.cos(c.ry) * (big * 0.9 + 0.7);
      b.sad = 1.2;
    }
    return;
  }
  if (s.tussle && s.tussle.st !== 'after') return ringside(w, me, dt);
  if (w.small?.game) {
    // It can't see you, so as far as it knows, that's that.
    b.trick = null;
    b.move = 0;
    return setAnim(b, 'cower');
  }
  const from = fright(w, b);
  if (from) {
    if (!(b.scare > 0)) noise(w, me, 'whimper', { v: 0.45 });
    b.scare = 3.5;
    b.from = { x: from.x, z: from.z };
    b.trick = null;
  }
  if (b.scare > 0) {
    // Behind a leg, on the side where the trouble isn't.
    const a = angleTo(b.from.x, b.from.z, c.x, c.z),
      r = big * 0.62 + b.size * 0.5;
    if (scamper(w, b, c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, 0.35, dt, 1.6)) {
      faceTo(b, b.from.x, b.from.z, dt);
      setAnim(b, 'cower');
    }
    return;
  }
  if (b.fall > 0) {
    b.fall -= dt;
    setAnim(b, 'sit');
    return;
  }
  if (b.fresh > 0) {
    // Its first look at anything: the big one, then you. Then its first step, which doesn't go well.
    b.fresh -= dt;
    const to = b.fresh > 3 ? c : w.hand;
    faceTo(b, to.x, to.z, dt);
    if (b.fresh <= 0) b.fall = 1.5;
    return setAnim(b, 'idle');
  }
  if (w.hand.kid > s.t && b.trick?.st !== 'flop') {
    // Under your hand it stays put, the way the big one does.
    b.run = 0;
    faceTo(b, w.hand.x, w.hand.z, dt);
    return setAnim(b, 'idle');
  }
  if (c.anim === 'sleep' && !b.trick) {
    const a = c.ry + 1.25,
      r = big * 0.72 + b.size * 0.55;
    if (scamper(w, b, c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, 0.25, dt)) {
      b.ry = dampAngle(b.ry, c.ry + 0.5, 3, dt);
      setAnim(b, 'sleep');
    }
    return;
  }
  if (b.sad > 0 && !b.trick) return setAnim(b, 'cower');
  if (b.trick) {
    if (s.trial || (b.trick.st === 'go' && d > 36 + big)) b.trick = b.item = null;
    else return doTrick(w, R, me, dt);
  }
  // Waiting its turn to have a go.
  if (b.next && (b.next.in -= dt) < 0) {
    const n = b.next;
    b.next = null;
    if (d < 30 + big * 2 && begin(w, R, me, n.k, true)) return;
  }
  if (b.sea > 0) return gaze(w, me, dt);
  // Behind the big one, a bit to one side.
  const a = c.ry + Math.PI + 0.5,
    r = big * 0.95 + 1 + b.size,
    far = d > r + 1.6 + b.size;
  if (far || b.going) {
    b.going = !scamper(w, b, c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, 0.5, dt);
    if (b.run > b.trip) {
      b.run = 0;
      b.trip = 7 + die(R) * 15;
      b.fall = 1.5;
      b.going = false;
      w.fx('dust', b.x, b.z);
      if (die(R) < 0.4) noise(w, me, 'whimper', { v: 0.3 });
    }
    return;
  }
  // Nothing to copy, so it has an idea of its own.
  const h = w.hand,
    close = dist2(h.x, h.z, b.x, b.z) < 20;
  faceTo(b, close ? h.x : c.x, close ? h.z : c.z, dt);
  setAnim(b, 'idle');
  b.idle -= dt;
  if (b.idle > 0 || s.trial || b.next) return;
  b.idle = 24 + die(R) * 26;
  const k = ownIdea(R, L);
  if (L.age >= YOUTH && !L.still && homesLeft(s).length && die(R) < 0.45) b.sea = 14;
  else if (k) begin(w, R, me, k, false);
  else b.glad = 1.5;
}
// What does it feel like doing? Mostly what it likes, a bit what it's like.
export function ownIdea(R, L) {
  // Now and then it comes up with something nobody has shown it at all.
  const fresh = die(R) < 0.3 ? 0 : 9;
  let best = null,
    top = 0.12;
  for (const k of TRICK_IDS) {
    if (k === 'toe') continue;
    const q =
      (L.like[k] || 0) * 1.2 +
      TRICKS[k].moral * L.align * 0.6 +
      (die(R) - 0.5) * 0.5 -
      (L.last?.k === k ? 0.25 : 0) -
      (L.seen[k] > 0 ? 0 : fresh);
    if (q > top) {
      top = q;
      best = k;
    }
  }
  return best;
}
// Ringside, doing all the moves a moment late.
function ringside(w, me, dt) {
  const T = w.s.tussle,
    c = w.s.creature,
    b = me.b,
    x = (c.x + T.foe.x) / 2,
    z = (c.z + T.foe.z) / 2,
    a = angleTo(c.x, c.z, T.foe.x, T.foe.z) + Math.PI / 2,
    r = 4 + bulk(c) * 1.7;
  b.trick = b.next = null;
  if (!scamper(w, b, x + Math.sin(a) * r, z + Math.cos(a) * r, 1, dt)) return;
  faceTo(b, x, z, dt);
  const q = (b.moves ||= []);
  if (q.at(-1)?.n !== c.anim) q.push({ n: c.anim, in: 0.45 });
  for (const m of q) m.in -= dt;
  while (q.length && q[0].in <= 0) b.copy = q.shift().n;
  while (q.length > 6) q.shift();
  const n = b.copy || 'idle';
  setAnim(b, n === 'reel' ? 'sit' : n === 'walk' ? 'idle' : n);
}
// Down at the edge of the water, looking at where the sky starts.
function gaze(w, me, dt) {
  const b = me.b,
    c = w.s.creature;
  b.shore ||= w.shore(b.x, b.z);
  if (dist2(b.shore.x, b.shore.z, c.x, c.z) > 55) {
    b.sea = 0;
    b.shore = null;
    return;
  }
  if (!scamper(w, b, b.shore.x, b.shore.z, 0.6, dt, 0.7)) return;
  const a = Math.atan2(b.x, b.z);
  b.ry = dampAngle(b.ry, a, 3, dt);
  setAnim(b, 'look');
  if ((b.sea -= dt) <= 0) b.shore = null;
  if (!me.L.told) {
    me.L.told = true;
    tell(w, 'seaward');
  }
}

// ---- having a go ------------------------------------------------------------------------------------
// The big one did something. Was it watching?
function saw(w, id) {
  const R = w.little,
    L = kid(w),
    b = R?.me?.b,
    k = COPIES[id];
  if (!L || !b || !k || L.st !== 'up') return;
  const c = w.s.creature;
  if (dist2(b.x, b.z, c.x, c.z) > 20 + bulk(c) * 2 || b.anim === 'sleep' || b.scare > 0) return;
  watched(L, k);
  if (w.s.trial || w.s.tussle || w.small?.game) return;
  // It has been told not to, or it's gone off the idea. It turns its back.
  if ((L.like[k] || 0) < -0.35 && die(R) < 0.85) {
    b.idle = Math.min(b.idle, 6);
    return;
  }
  b.next = { k, in: 0.9 + die(R) * 1.2 };
}
// Seeing a thing done makes it seem like the thing to do. Less so if you've told it otherwise.
export function watched(L, k) {
  L.seen[k] = Math.min(999, (L.seen[k] || 0) + 1);
  const now = L.like[k] || 0;
  L.like[k] = clamp(now + (now < -0.35 ? 0.02 : 0.15 * clamp(0.8 - now, 0, 1)), -1, Math.max(now, 0.8));
}

// Somebody needs this one for something: a challenge, or a story.
const spoken = (o) => o.trial || o.pen || o.stray;
const FIND = {
  field: (w, b) => w.nearest(w.s.fields, b.x, b.z, undefined, 24),
  folk: (w, b) =>
    w.nearest(w.s.folk, b.x, b.z, (f) => f.mode === 'walk' && !f.swim && !f.fan && !f.trial && !f.lost && !f.diver, 22),
  store: (w, b) => w.nearest(w.s.buildings, b.x, b.z, (o) => o.kind === 'store', 28),
  house: (w, b) => w.nearest(w.s.buildings, b.x, b.z, (o) => o.kind === 'house', 26),
  village: () => null,
  woollop: (w, b) =>
    w.nearest(w.s.things, b.x, b.z, (o) => o.kind === 'woollop' && o.mode === 'rest' && !spoken(o), 20),
  rock: (w, b) => w.nearest(w.s.things, b.x, b.z, (o) => o.kind === 'rock' && o.mode === 'rest' && !o.trial, 12),
  tree: (w, b) => w.nearest(w.s.things, b.x, b.z, (o) => o.kind === 'tree' && o.mode === 'rest' && !o.trial, 20),
  giant: (w, b) => {
    const T = w.s.titan;
    return T && !awake(T) && dist2(T.x, T.z, b.x, b.z) < 40 ? T : null;
  },
  here: () => null,
};
const ROOM = { field: 2.4, folk: 0.5, store: 3.4, house: 2.7, woollop: 1.6, rock: 1, tree: 0.7, giant: 5.5 };
export function begin(w, R, who, k, copy) {
  const b = who.b,
    T = TRICKS[k],
    e = FIND[T.at](w, b),
    a = die(R) * 6.28,
    r = 1.2 + die(R) * 1.6;
  const to = e || { x: b.x + Math.cos(a) * r, z: b.z + Math.sin(a) * r };
  if (w.h(to.x, to.z) < 0.2) return false;
  b.trick = { k, copy, e, x: to.x, z: to.z, st: 'go', t: 0, n: 0 };
  b.item = T.bring || null;
  b.going = false;
  b.sea = 0;
  return true;
}
function prop(w, R, k, x, z, life, extra = {}) {
  if (R.props.length > 24) R.props.shift();
  const p = { k, x, z, y: Math.max(0, w.h(x, z)), t: 0, life, ry: die(R) * 6.28, ...extra };
  R.props.push(p);
  return p;
}
const alive = (e) => !e.gone && (!e.mode || e.mode === 'walk' || e.mode === 'rest');

function doTrick(w, R, who, dt) {
  const { b } = who,
    q = b.trick,
    T = TRICKS[q.k],
    e = q.e;
  q.t += dt;
  if (e && !alive(e)) {
    q.e = null;
    if (T.cling && q.st === 'do') return over(w, R, who);
  }
  if (q.st === 'go') {
    if (q.e) {
      q.x = q.e.x;
      q.z = q.e.z;
    }
    const stop = (q.e ? ROOM[T.at] : 0.3) + b.size * 0.4;
    if (!scamper(w, b, q.x, q.z, stop, dt, T.at === 'here' ? 0.6 : 1) && q.t < 14) return;
    faceTo(b, q.x, q.z, 1);
    q.st = 'do';
    q.t = 0;
    return;
  }
  if (q.st === 'do') {
    b.move = 0;
    setAnim(b, T.anim);
    if (T.cling && q.e) {
      // Attached. If they walk off, so does it.
      const f = q.e,
        a = angleTo(f.x, f.z, b.x, b.z);
      b.x = f.x + Math.sin(a) * (0.35 + b.size * 0.3);
      b.z = f.z + Math.cos(a) * (0.35 + b.size * 0.3);
      faceTo(b, f.x, f.z, dt);
    } else if (q.e) faceTo(b, q.e.x, q.e.z, dt);
    if (!q.hit && q.t > T.t * 0.55) {
      q.hit = true;
      effect(w, R, who, q);
    }
    if (q.t < T.t) return;
    q.st = 'flop';
    q.t = 0;
    b.item = T.flop === 'basket' ? 'basket' : null;
    return;
  }
  // And then it goes wrong.
  const t = q.t;
  let long = 1.9;
  if (T.flop === 'fall') {
    long = 1.7;
    setAnim(b, 'sit');
    b.tip = Math.max(0, 1 - t / 0.9);
  } else if (T.flop === 'hop') {
    b.lift = Math.abs(Math.sin(t * 9)) * 0.35 * b.size;
    setAnim(b, 'idle');
    b.glad = 0.2;
    b.ry += dt * 3;
  } else if (T.flop === 'spin' || T.flop === 'basket') {
    long = T.flop === 'spin' ? 3 : 3.4;
    const r = 0.5 + b.size * 0.5;
    b.ry += dt * (T.flop === 'spin' ? 8 : 4);
    b.x += Math.sin(b.ry) * r * dt * 4;
    b.z += Math.cos(b.ry) * r * dt * 4;
    b.move = 4;
    setAnim(b, 'walk');
  } else if (T.flop === 'float') {
    long = 3.8;
    b.lift = Math.sin(clamp(t / long) * 3.1416) * (1.1 + b.size);
    setAnim(b, 'look');
  } else if (T.flop === 'sleep') {
    long = 5;
    setAnim(b, 'sleep');
  } else if (T.flop === 'eat') {
    setAnim(b, 'eat');
    b.item = 'berry';
  } else setAnim(b, T.flop);
  if (t < long) return;
  b.item = null;
  b.tip = 0;
  over(w, R, who);
}

// People think a very little more, or less, of you. A quarter of a point at a time, and never more than a point in a day.
function impress(w, R, x, z, moral) {
  const v = [...w.s.villages].sort((a, b) => dist2(a.x, a.z, x, z) - dist2(b.x, b.z, x, z))[0];
  if (!v || dist2(v.x, v.z, x, z) > 40 || !moral) return v && dist2(v.x, v.z, x, z) < 40 ? v : null;
  const g = (R.gave[v.id] ||= { left: 1, t: w.s.t });
  g.left = Math.min(1, g.left + (w.s.t - g.t) / 360);
  g.t = w.s.t;
  const n = Math.min(0.25, g.left, 100 - v.love - v.fear);
  if (n <= 0) return v;
  g.left -= n;
  if (moral > 0) v.love += n;
  else v.fear += n;
  return v;
}
// What comes of it. While it's growing up, that's only ever something to look at: nothing it does is counted anywhere, so your
// creature, the villages and every story go exactly as they would without it. A grown one's favorite deed is worth a little,
// once a day, on an island that's already yours. No story looks at any of it.
function effect(w, R, who, q) {
  const { b, L } = who,
    T = TRICKS[q.k],
    x = b.x + Math.sin(b.ry) * (0.5 + b.size * 0.4),
    z = b.z + Math.cos(b.ry) * (0.5 + b.size * 0.4),
    daily = who.kin && !!w.s.won && w.s.t - (L.at ?? -1e9) > 360,
    many = 4,
    v = daily ? impress(w, R, b.x, b.z, T.moral) : null;
  if (daily) L.at = w.s.t;
  switch (q.k) {
    case 'water':
      prop(w, R, 'drizzle', b.x, b.z, 3.2, { who: b });
      prop(w, R, 'puddle', b.x, b.z, 14, { s: 0.5 + b.size * 0.7 });
      if (v) for (const f of w.s.fields) if (f.vid === v.id) f.wet = Math.min(1, f.wet + 0.36);
      noise(w, who, 'plop', { rate: 1.5 });
      break;
    case 'stick':
      if (v) {
        v.wood += many;
        w.fx('gotWood', x, z, { n: many, small: true });
      }
      b.item = null;
      prop(w, R, 'stick', x, z, 8, { s: 0.5 + b.size * 0.5 });
      break;
    case 'berry':
      if (v) {
        v.food += many;
        w.fx('gotFood', x, z, { n: many, small: true });
      } else w.fx('crumbs', x, z, { y: b.y + b.size * 0.5 });
      break;
    case 'hug':
      if (daily && q.e) q.e.hp = Math.min(1, q.e.hp + 0.24);
      w.fx('hearts', b.x, b.z, { y: b.y + b.size * 2 + 0.4 });
      noise(w, who, 'purr');
      break;
    case 'jig':
      w.fx('spark', b.x, b.z, { y: b.y + b.size * 2 });
      noise(w, who, 'giggle', { rate: 1.3 });
      break;
    case 'boo':
      noise(w, who, 'roar', { v: 0.35, rate: 1.5 });
      break;
    case 'pebble':
      prop(w, R, 'pebble', b.x, b.z, 1.5, { up: 1, who: b });
      noise(w, who, 'whoosh', { v: 0.3, rate: 1.5 });
      break;
    case 'kick':
      w.fx('dust', x, z);
      noise(w, who, 'thud', { v: 0.35, rate: 1.6 });
      noise(w, who, 'whimper', { v: 0.5 });
      break;
    case 'sneeze':
      prop(w, R, 'scorch', x, z, 26, { s: 0.45 + b.size * 0.35, flame: 7 });
      noise(w, who, 'whoosh', { v: 0.4, rate: 1.7 });
      break;
    case 'munch':
      w.fx('crumbs', x, z, { y: b.y + b.size });
      break;
    case 'gum':
      w.fx('crumbs', x, z, { y: b.y + b.size * 0.6 });
      noise(w, who, 'grunt', { v: 0.4, rate: 1.4 });
      break;
    case 'pinch':
      // It puts it back later. Nobody has missed one.
      noise(w, who, 'giggle', { rate: 1.3 });
      break;
    case 'sprout':
      prop(
        w,
        R,
        'flower',
        b.x - Math.sin(b.ry) * (0.3 + b.size * 0.3),
        b.z - Math.cos(b.ry) * (0.3 + b.size * 0.3),
        220,
      );
      noise(w, who, 'sprout', { v: 0.6 });
      break;
    case 'lull':
      noise(w, who, 'hum', { v: 0.5 });
      break;
    case 'bubble':
      prop(w, R, 'bubble', b.x, b.z, 4.3, { who: b });
      noise(w, who, 'boing', { v: 0.4, rate: 1.4 });
      break;
    case 'glow':
      prop(w, R, 'light', b.x, b.z, 4, { who: b });
      break;
    case 'toe':
      w.fx('hearts', b.x, b.z, { y: b.y + 1 });
      break;
    case 'plop':
      prop(w, R, 'plop', b.x - Math.sin(b.ry) * (0.3 + b.size * 0.4), b.z - Math.cos(b.ry) * (0.3 + b.size * 0.4), 60, {
        s: 0.16 + b.size * 0.2,
      });
      noise(w, who, 'plop', { rate: 1.6 });
      break;
    default:
  }
}
// Done. It looks round to see what you thought, and so does the big one.
function over(w, R, who) {
  const { b, L } = who,
    q = b.trick,
    T = TRICKS[q.k],
    first = !L.did?.[q.k];
  b.trick = null;
  b.tip = b.lift = 0;
  b.item = null;
  b.idle = 20 + die(R) * 24;
  if (who.kin) return;
  L.did[q.k] = Math.min(9999, (L.did[q.k] || 0) + 1);
  L.last = { k: q.k, at: w.s.t, credit: 0 };
  // Only its own deeds change what it is, and habits count for more than whims.
  if (T.moral) L.align = shiftAlign(L.align, T.moral, 0.015 + 0.06 * clamp((L.like[q.k] || 0) / 0.5));
  tell(w, 'tried', { k: q.k, first, copy: q.copy });
  parentSees(w, R, who, q.k);
}
// What the big one makes of it depends on what the big one is.
function parentSees(w, R, me, k) {
  const c = w.s.creature,
    b = me.b,
    L = me.L,
    bad = TRICKS[k].moral < -0.2,
    fire = k === 'sneeze' && R.props.some((p) => p.k === 'scorch' && !p.out && p.t < p.flame);
  if (R.minded > 0 || !spare(w) || dist2(b.x, b.z, c.x, c.z) > 24 + bulk(c)) return;
  if (!bad && !(TRICKS[k].moral > 0.2 && die(R) < 0.3)) return;
  R.minded = bad ? 45 : 90;
  const to = { do: 'goto', x: b.x, z: b.z, near: near(c, 0.4) },
    anim = (name, t) => ({ do: 'anim', name, t }),
    nudge = (n) => {
      L.like[k] = clamp((L.like[k] || 0) + n, -1, 1);
    };
  if (!bad) {
    errand(w, 'pat', `telling ${L.name} that was good`, [to, anim('pat', 2)]);
    nudge(0.04);
  } else if (c.align > 0.12 && fire) {
    const p = R.props.find((o) => o.k === 'scorch' && !o.out);
    errand(w, 'douse', `putting out ${L.name}’s fire`, [{ ...to, x: p.x, z: p.z }, anim('pat', 1.6)]);
    nudge(-0.05);
  } else if (c.align > 0.12) {
    errand(w, 'scruff', `having a word with ${L.name}`, [
      to,
      anim('grab', 0.5),
      anim('inspect', 2.6),
      anim('give', 0.7),
    ]);
    nudge(-0.05);
  } else if (c.align < -0.12) {
    errand(w, 'join', `very proud of ${L.name}`, [to, anim('roar', 1.5), anim('dance', 2)]);
    nudge(0.05);
  } else errand(w, 'wonder', `wondering where ${L.name} gets it from`, [to, anim('look', 2.4)]);
  tell(w, 'parent', { how: c.plan.kid, k });
}

// ---- you --------------------------------------------------------------------------------------------
// Which of its deeds praise or a scolding would be about.
export function kidTarget(w) {
  const L = kid(w),
    b = kidBody(w);
  if (!L || !b || b.anim === 'sleep') return null;
  if (b.trick && b.trick.st !== 'go') return { k: b.trick.k, now: true, holder: b.trick };
  if (L.last && w.s.t - L.last.at < 15) return { k: L.last.k, holder: L.last };
  return b.trick ? { k: b.trick.k, now: true, soon: true, holder: b.trick } : null;
}
// Good! or Bad!, said to the little one. It's about the little one and nobody else: not the big one's mind, and not what you are.
export function judgeKid(w, amount) {
  const L = kid(w),
    R = w.little,
    b = kidBody(w);
  if (!L || !b) return null;
  const good = amount > 0,
    f = kidTarget(w);
  if (good) {
    b.glad = 1.8;
    b.sad = 0;
    noise(w, R.me, 'purr');
  } else {
    b.sad = 1.6;
    noise(w, R.me, 'whimper');
  }
  const top = b.y + b.size * 2.4 + 0.3;
  w.fx(good ? 'hearts' : 'cross', b.x, b.z, { y: top });
  if (!f) {
    tell(w, 'judged', { good, k: null, asleep: b.anim === 'sleep' });
    return null;
  }
  // Going on about one deed soon stops helping. Changing your mind always works.
  const said = f.holder.credit || 0,
    used = said * amount > 0 ? said : 0,
    room = clamp(1.6 - Math.abs(used), 0, 1),
    before = L.like[f.k] || 0,
    left = good ? 1 - before : 1 + before;
  f.holder.credit = used + amount * room;
  L.like[f.k] = clamp(before + amount * room * 0.5 * clamp(left, 0, 1.3), -1, 1);
  if (!good && b.trick) {
    L.last = { k: f.k, at: w.s.t, credit: f.holder.credit };
    b.trick = b.next = null;
    b.item = null;
    b.tip = b.lift = 0;
  }
  const res = { k: f.k, good, before, after: L.like[f.k], same: Math.abs(L.like[f.k] - before) < 0.005 };
  tell(w, 'judged', res);
  return res;
}
// Said hello to, by somebody about its own size.
export function greetKid(w) {
  const b = kidBody(w);
  if (!b) return;
  b.glad = 2.4;
  b.trick = b.next = null;
  noise(w, w.little.me, 'hello');
}
const plainName = (v) =>
  String(v ?? '')
    .replace(/[<>"`&\u0000-\u001f]/g, '')
    .trim()
    .slice(0, 16);
export function nameKid(w, name) {
  const L = w.s.little,
    n = plainName(name);
  if (!L?.name) return false;
  L.named = true;
  if (!n) return false;
  for (const p of L.book || []) p.text = p.text.replaceAll(L.name, n);
  L.name = n;
  return true;
}

// ---- growing up -------------------------------------------------------------------------------------
const page = (s, L, text) => {
  L.book.push({
    text,
    day: dayOf(s),
    align: Math.round(L.align * 100) / 100,
    size: Math.round(L.size * 100) / 100,
  });
  if (L.book.length > 8) L.book.splice(1, 1);
};
const STAGES = [
  [
    0.25,
    'There are flowers coming up on {k}. It did that by itself.',
    '{k} is growing something spiky, and is delighted.',
  ],
  [
    0.5,
    '{k} has started to glow. It keeps turning around to look.',
    '{k} has claws now. Small ones. It has shown everybody.',
  ],
  [0.8, '{k} couldn’t be any kinder if it tried. It tries.', '{k} is as wicked as anything that size has ever been.'],
];
function grows(w, me) {
  const L = me.L,
    s = w.s;
  const side = Math.sign(L.align) || 1,
    n = STAGES.filter(([at]) => Math.abs(L.align) >= at).length * side;
  const was = L.mark || 0;
  if (n && (Math.sign(n) !== Math.sign(was) || Math.abs(n) > Math.abs(was))) {
    L.mark = n;
    const text = STAGES[Math.abs(n) - 1][side > 0 ? 1 : 2].replaceAll('{k}', L.name);
    page(s, L, text);
    tell(w, 'changed', { text, good: side > 0 });
  } else if (was && Math.abs(L.align) < 0.12) L.mark = 0;
  const third = Math.floor((L.age / YOUTH) * 3);
  if (third > (L.third || 0) && third <= 3) {
    L.third = third;
    page(
      s,
      L,
      [
        '',
        `${L.name} can nearly see over a woollop`,
        `${L.name} is taller than a door`,
        `${L.name}, looking out to sea`,
      ][third],
    );
  }
}
export const grown = (w) => {
  const L = kid(w);
  return !!L && L.st === 'up' && L.age >= YOUTH && homesLeft(w.s).length > 0;
};
// You've said yes. It hugs a leg, and then off it goes, to one of the islands you've won.
export function letGo(w, isle) {
  const L = kid(w);
  if (!grown(w) || !homesLeft(w.s).includes(isle) || w.s.tussle || w.s.trial) return false;
  Object.assign(L, { st: 'leave', to: isle, t: 0 });
  const b = kidBody(w);
  if (b) Object.assign(b, { trick: null, next: null, item: null, sea: 0, shore: null, lift: 0, tip: 0 });
  tell(w, 'bye', { isle });
  return true;
}
// "Not yet." You can say it as often as you like, and it's always all right.
export function notYet(w) {
  const L = kid(w);
  if (L) L.still = true;
}
function stepLeaving(w, R, L, dt) {
  const s = w.s,
    c = s.creature;
  L.t += dt;
  if (!R.me) R.me = { L, b: body(c.x + bulk(c) + 1, c.z, L.size) };
  const b = R.me.b,
    a = angleTo(c.x, c.z, b.x, b.z),
    r = bulk(c) * 0.55 + b.size * 0.35;
  pass(w, b, L, dt);
  if (L.t < 5) {
    if (scamper(w, b, c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, 0.3, dt)) {
      faceTo(b, c.x, c.z, dt);
      if (b.anim !== 'pat') w.fx('hearts', b.x, b.z, { y: b.y + b.size * 2.4 });
      setAnim(b, 'pat');
    }
    return;
  }
  if (L.to !== s.isle) {
    b.shore ||= w.shore(b.x, b.z);
    const out = dist2(b.x, b.z, b.shore.x, b.shore.z) < 1.2 || b.off;
    if (!out && L.t < 24) return void scamper(w, b, b.shore.x, b.shore.z, 1, dt, 0.8);
    if (!b.off) {
      // One last look back, and into the water.
      b.off = L.t;
      noise(w, R.me, 'hello', { v: 1 });
      w.fx('splash', b.x, b.z, { y: 0 });
      tell(w, 'wave');
    }
    if (L.t - b.off < 1.6) {
      faceTo(b, c.x, c.z, dt);
      return setAnim(b, 'dance');
    }
    const q = Math.atan2(b.x, b.z);
    scamper(w, b, b.x + Math.sin(q) * 8, b.z + Math.cos(q) * 8, 0.5, dt, 0.22);
    // Swimming, head and shoulders out, until it's only a dot with ears.
    b.swim = Math.min(1, (b.swim || 0) + dt * 0.8);
    b.y = Math.max(w.h(b.x, b.z), -0.95 * b.size * b.swim);
    if ((b.stroke = (b.stroke || 0) - dt) < 0) {
      b.stroke = 0.9;
      w.fx('splash', b.x, b.z, { y: 0 });
    }
    if (L.t - b.off < 12) return;
  }
  const here = L.to === s.isle,
    K = {
      name: L.name,
      species: L.species,
      paint: L.paint,
      align: L.align,
      size: L.size,
      like: L.like,
      isle: L.to,
      day: dayOf(s),
      from: L.day,
    },
    at = { x: b.x, z: b.z };
  s.little = { st: 'rest', t: 1200, n: 0, kin: [...L.kin, K] };
  R.me = null;
  if (here) R.kin = { L: K, home: homeSpot(w), kin: true, b: Object.assign(body(at.x, at.z, K.size), { idle: 20 }) };
  tell(w, 'settled', { name: K.name, isle: K.isle, n: s.little.kin.length });
}
// What it does most: the thing it likes best. A tie goes to whatever suits it.
export const favorite = (K) =>
  TRICK_IDS.filter((k) => k !== 'toe').sort(
    (a, b) => score(K, b) - score(K, a) || TRICK_IDS.indexOf(a) - TRICK_IDS.indexOf(b),
  )[0];
const score = (K, k) => (K.like?.[k] || 0) + TRICKS[k].moral * (K.align || 0) * 0.3;
function stepKin(w, R, dt) {
  const K = R.kin,
    { b, L } = K,
    c = w.s.creature,
    big = bulk(c);
  pass(w, b, L, dt);
  const from = fright(w, b);
  if (from && !b.trick) b.scare = 2.5;
  if (b.scare > 0) {
    b.trick = null;
    return setAnim(b, 'cower');
  }
  if (b.fall > 0) {
    b.fall -= dt;
    return setAnim(b, 'sit');
  }
  if (b.greet > 0) {
    b.greet -= dt;
    const d = dist2(b.x, b.z, c.x, c.z);
    if (!b.met) {
      if (!scamper(w, b, c.x, c.z, big * 0.8 + b.size + 0.6, dt, 0.8) && b.greet > 1) return;
      b.met = true;
      b.greet = 9;
      b.glad = 6;
      w.fx('hearts', b.x, b.z, { y: b.y + b.size * 2.6 });
      noise(w, K, 'hello', { v: 1 });
      tell(w, 'greet', { name: L.name, k: favorite(L) });
    }
    if (d > big * 1.4 + 3) scamper(w, b, c.x, c.z, big + b.size + 0.8, dt);
    else {
      faceTo(b, c.x, c.z, dt);
      setAnim(b, 'idle');
    }
    return;
  }
  if (b.trick) {
    if (w.s.trial || w.s.tussle) b.trick = null;
    else return doTrick(w, R, K, dt);
  }
  if (w.night && !(w.s.isle === 'gloam')) {
    if (scamper(w, b, K.home.x, K.home.z, 0.6, dt, 0.5)) setAnim(b, 'sleep');
    return;
  }
  const far = dist2(b.x, b.z, K.home.x, K.home.z);
  b.idle -= dt;
  if (b.go) {
    if (scamper(w, b, b.go.x, b.go.z, 0.5, dt, 0.45) || (b.go.t -= dt) < 0) b.go = null;
    return;
  }
  setAnim(b, 'idle');
  const h = w.hand;
  if (dist2(h.x, h.z, b.x, b.z) < 16) faceTo(b, h.x, h.z, dt);
  if (b.idle > 0) {
    if (die(R) < dt / 9) {
      const a = die(R) * 6.28,
        r = far > 16 ? 0 : 3 + die(R) * 7,
        x = K.home.x + Math.cos(a) * r,
        z = K.home.z + Math.sin(a) * r;
      if (w.h(x, z) > 0.6) b.go = { x, z, t: 14 };
    }
    return;
  }
  if (w.s.trial || w.s.tussle) return;
  b.idle = 45 + die(R) * 40;
  begin(w, R, K, favorite(L), false);
}

// ---- what a saved file is allowed to say ----------------------------------------------------------
export function tidyLittle(s) {
  const L = s.little;
  if (!L || typeof L !== 'object' || Array.isArray(L) || !s.creature) {
    delete s.little;
    return;
  }
  const num = (v, d = 0, a = -1e9, b = 1e9) => clamp(Number.isFinite(v) ? v : d, a, b),
    list = (v) => (Array.isArray(v) ? v : []),
    table = (o, a, b) =>
      Object.fromEntries(
        Object.entries(o && typeof o === 'object' ? o : {})
          .filter(([k, v]) => Object.hasOwn(TRICKS, k) && Number.isFinite(v))
          .map(([k, v]) => [k, clamp(v, a, b)]),
      ),
    known = (id) => typeof id === 'string' && Object.hasOwn(SPECIES, id),
    isle = (id) => typeof id === 'string' && Object.hasOwn(ISLES, id),
    who = (o) => ({
      name: (typeof o.name === 'string' && plainName(o.name)) || NAMES[0],
      species: o.species,
      paint: okLook({ species: o.species, paint: o.paint }).paint,
      align: num(o.align, 0, -1, 1),
      size: num(o.size, TINY, TINY, 4),
      like: table(o.like, -1, 1),
      day: num(o.day, 1, 1),
    });
  const homes = new Set(),
    kin = list(L.kin)
      .filter(
        (k) => k && known(k.species) && isle(k.isle) && k.isle !== 'own' && !homes.has(k.isle) && homes.add(k.isle),
      )
      .slice(0, MOST)
      .map((k) => ({ ...who(k), isle: k.isle, from: num(k.from, 1, 1), ...(k.at ? { at: num(k.at) } : {}) }));
  const st = ['sticks', 'nest', 'egg', 'up', 'leave', 'rest'].includes(L.st) ? L.st : 'rest',
    born = st === 'up' || st === 'leave',
    out = { st, t: num(L.t, 0, -1e6, 1e6), n: num(L.n, 0, 0, STICKS), kin };
  if (['egg', 'up', 'leave'].includes(st) && !known(L.species)) {
    s.little = { st: 'rest', t: 60, n: 0, kin };
    return;
  }
  if (!born && st !== 'rest') {
    Object.assign(out, { isle: isle(L.isle) ? L.isle : null, x: num(L.x, 0, -115, 115), z: num(L.z, 0, -115, 115) });
    out.n = Math.round(out.n);
    const tuck = st === 'egg' && L.tuck === true,
      coat = st === 'sticks' ? Math.round(num(L.coat, 0, 0, STICKS)) : 0;
    if (tuck) out.tuck = true;
    else if (st !== 'sticks' || out.n >= STICKS) out.n = STICKS;
    if (coat) out.coat = coat;
  }
  if (st === 'egg') {
    const { name, species, paint } = who(L);
    Object.assign(out, { name, species, paint, warm: num(L.warm, 0, 0, 0.98) });
    if (L.sat === true) out.sat = true;
  }
  if (born)
    Object.assign(out, who(L), {
      named: L.named === true,
      age: num(L.age, 0, 0),
      seen: table(L.seen, 0, 999),
      did: table(L.did, 0, 9999),
      mark: num(L.mark, 0, -3, 3),
      third: num(L.third, 0, 0, 3),
      ...(L.still === true ? { still: true } : {}),
      ...(L.told === true ? { told: true } : {}),
      book: list(L.book)
        .filter((p) => p && typeof p.text === 'string')
        .slice(-8)
        .map((p) => ({
          text: p.text.slice(0, 120),
          day: num(p.day, 1, 1),
          align: num(p.align, 0, -1, 1),
          size: num(p.size, TINY, TINY, 4),
        })),
    });
  if (st === 'leave') {
    if (!isle(L.to) || L.to === 'own' || homes.has(L.to)) out.st = 'up';
    else out.to = L.to;
  }
  s.little = out;
}
// A line for the list of everything there is to do. It isn't counted in anybody's total.
export const littleExtra = (s) => ({
  id: 'little',
  name:
    s.little?.name || s.little?.kin?.length
      ? 'Little ones, grown up and living on your islands'
      : 'Something to do with sticks',
  n: Math.min(MOST, s.little?.kin?.length || 0),
  of: MOST,
});
