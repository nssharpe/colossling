// The giants asleep on the far islands. Each wakes cross, stomps between the villages, and is settled
// either way: soothe it until it's a friend, or fight it until it gives up. `calm` and `hurt` both run
// from 0 to 100, and whichever fills first decides.
import { clamp, dist2, angleTo, dampAngle } from '../util.js';
import { has, offerKnack } from './growth.js';
import { dropHeld } from './creature.js';
import { giveWhelk } from './whelks.js';

const HUGE = { species: 'kettleback', size: 9 }; // for the ears: a giant doesn't roar in your creature's voice
export const TITANS = {
  grumble: {
    name: 'Old Grumble',
    at: [-34, -58],
    aspect: 'ember',
    title: 'Woken too early, every time',
    wake: 'That hill just stood up. Old Grumble has a headache the size of a mountain.',
    hint: 'Its head is boiling: Rain and Frost feel lovely, and it likes a garden on its back. Fire hardly tickles.',
    likes: { rain: 17, frost: 13, grove: 13, slumber: 12, food: 9, mend: 8 },
    weak: { fireball: 0.4, skyfall: 0.5, rock: 1.4 },
    happy: 'Old Grumble sighs out a cloud shaped like a teapot and sits down. Its headache is gone.',
    beaten: 'Old Grumble lies down with a thump and decides to be a hill again. Quietly.',
    verse: 'Low is the note that the mountain keeps',
    slam(w, T, v) {
      const b = w.nearest(w.s.buildings, T.hx, T.hz, (o) => o.kind === 'house' && !w.warded(o.x, o.z), 14);
      if (b) b.burn = 0.01;
    },
  },
  drumlin: {
    name: 'Drumlin',
    at: [16, -34],
    aspect: 'frost',
    title: 'Winter, with legs',
    wake: 'The biggest snowdrift on the island shakes itself and stands up. Drumlin is freezing, and furious about it.',
    hint: 'It has been cold for a hundred years. Lanterns, Dawn and a hot meal would help. Fire hurts it badly.',
    likes: { lantern: 17, dawn: 16, food: 13, bounty: 13, slumber: 11, mend: 8 },
    weak: { fireball: 1.5, skyfall: 1.4, frost: 0 },
    happy: 'The ice cracks off Drumlin’s beard, and underneath is a smile. It smells of warm hay.',
    beaten: 'Drumlin folds its legs and lets the snow cover it. Only the horns show.',
    verse: 'White is the breath that the mountain sleeps',
    slam(w, T, v) {
      for (const f of w.s.fields) if (f.vid === v.id && !w.warded(f.x, f.z)) f.growth = Math.max(0.02, f.growth - 0.25);
    },
  },
  nan: {
    name: 'Barnacle Nan',
    at: [2, 4],
    aspect: 'tide',
    title: 'Lives in the boat. Is not sharing the boat',
    wake: 'The wreck on the sandbank has grown legs. Barnacle Nan wants to know who has been knocking.',
    hint: 'Her roof leaks: Mend it. She has never seen a Bubble before, and she’s going to love them. Lightning and salt water don’t mix.',
    likes: { mend: 16, bubble: 16, food: 10, bounty: 10, lantern: 9, slumber: 10 },
    weak: { lightning: 1.6, rain: 0 },
    happy: 'Nan’s roof is watertight for the first time in sixty years. She clacks her big claw politely. It’s a wave.',
    beaten: 'Nan pulls her boat down over her eyes and refuses to discuss it.',
    verse: 'Round is the song that the seashell learns',
    slam(w, T, v) {
      if (!w.warded(v.x, v.z)) v.food = Math.min(v.food, Math.max(4, v.food - 6));
    },
  },
  skitter: {
    name: 'Skitterglass',
    at: [-8, -38],
    aspect: 'glass',
    title: 'Forty feet, all of them loud',
    wake: 'The glass rocks unfold, and unfold, and keep unfolding. Skitterglass hates noise and has just heard some.',
    hint: 'Everything is too bright and too loud. Slumber, a cool Ward or a soft Rain would settle it. Glass doesn’t like a Quake.',
    likes: { slumber: 18, ward: 15, rain: 12, frost: 10, food: 8, mend: 8 },
    weak: { quake: 1.7, rock: 1.6, lightning: 0.6 },
    happy: 'Skitterglass folds up all forty feet, one at a time, and hums a rainbow.',
    beaten: 'Skitterglass tucks itself away until it’s only glass again. You can still see it sulking.',
    verse: 'Gold is the hour when the tide returns',
    slam(w, T, v) {
      w.fx('shards', T.hx, T.hz);
    },
  },
  lampeater: {
    name: 'The Lampeater',
    at: [2, -30],
    aspect: 'gloam',
    title: 'Has eaten every light but one',
    wake: 'The mossy mound yawns, and its throat is full of lanterns. The Lampeater is hungry, and it can see your candles.',
    hint: 'It isn’t wicked, it’s starving. Feed it Lanterns, or a whole Dawn. Lightning hardly tickles it.',
    likes: { lantern: 19, dawn: 18, slumber: 10, bounty: 8, food: 8, flock: 8 },
    weak: { lightning: 0.4, frost: 1.2, rock: 1.3, quake: 1.3 },
    happy: 'The Lampeater burps, and a thousand stolen lights float home. It looks lighter. It IS lighter.',
    beaten: 'The Lampeater shuts its mouth on the last light and curls up around it.',
    verse: 'Soft is the dark that a lantern knows',
    slam(w, T, v) {
      if (!w.warded(v.x, v.z)) w.s.god.wonder = Math.max(0, w.s.god.wonder - 12);
    },
  },
  hush: {
    name: 'The Unsung',
    at: [0, 0],
    aspect: 'dawn',
    title: 'What’s left when everyone stops listening',
    wake: 'The stone bell at the top of the island has nobody inside it. It gets up anyway.',
    hint: 'It has been quiet so long it forgot how to be anything else. A dance, an Echo, birdsong, a Dawn: fill it with noise. Or break the bell.',
    likes: { dance: 17, echo: 17, flock: 15, dawn: 15, lantern: 9, mend: 8, bounty: 7, grove: 9 },
    weak: { fireball: 0.8, lightning: 0.8, rock: 0.8 },
    happy: 'Color runs up The Unsung like water up a paper towel. It rings, once, and every bird on the sea answers.',
    beaten: 'The bell cracks from lip to crown. The quiet has nowhere to live now, so it moves in with you.',
    verse: 'Loud is the heart that the quiet chose',
    slam(w, T, v) {
      if (!w.warded(v.x, v.z)) {
        v.love = Math.max(0, v.love - 3);
        v.fear = Math.max(0, v.fear - 3);
      }
    },
  },
};
const HURTS = { fireball: 9, lightning: 12, rock: 7, quake: 15, skyfall: 8, frost: 3 };

export function makeTitan(w) {
  const id = w.isle.titan;
  if (!id) return null;
  const [x, z] = TITANS[id].at,
    a = Object.values(w.s.atlas).map((i) => i.titan?.done);
  // At the very end, every giant you've settled helps in its own way.
  const friends = id === 'hush' ? a.filter((d) => d === 'happy').length : 0,
    foes = id === 'hush' ? a.filter((d) => d === 'beaten').length : 0;
  return {
    id,
    x,
    z,
    hx: x,
    hz: z,
    y: Math.max(-1.2, w.h(x, z)),
    ry: 0.4,
    size: id === 'hush' ? 1.25 : 1,
    st: 'sleep',
    animT: 0,
    move: 0,
    mood: -0.3,
    heat: 0,
    calm: friends * 7,
    hurt: foes * 7,
    strikes: 0,
    goal: null,
    age: 0,
    had: {},
    done: null,
  };
}
const set = (T, st) => {
  if (T.st !== st) {
    T.st = st;
    T.animT = 0;
  }
};
export const awake = (T) => T && !T.done && T.st !== 'sleep';

export function wakeTitan(w) {
  const T = w.s.titan;
  if (!T || T.done || T.st !== 'sleep') return;
  set(T, 'rise');
  T.age = w.s.t;
  w.fx('dust', T.x, T.z, { big: true });
  w.emit('sfx', { name: 'roar', x: T.x, z: T.z, as: HUGE });
  w.emit('titan', { id: T.id, st: 'wake' });
}

function walkTo(w, T, x, z, near, dt, speed = 5.2) {
  const d = dist2(T.x, T.z, x, z);
  if (d <= near) {
    T.move = 0;
    return true;
  }
  T.ry = dampAngle(T.ry, angleTo(T.x, T.z, x, z), 1.6, dt);
  const s = Math.min(d, speed * dt);
  T.x = clamp(T.x + Math.sin(T.ry) * s, -108, 108);
  T.z = clamp(T.z + Math.cos(T.ry) * s, -108, 108);
  T.move = speed;
  return false;
}

export function stepTitan(w, dt) {
  const T = w.s.titan,
    s = w.s;
  if (!T) return;
  T.animT += dt;
  T.move = 0;
  T.y = Math.max(-1.2, w.h(T.x, T.z));
  T.heat = Math.max(0, T.heat - dt * 0.5);
  for (const k in T.had) {
    T.had[k] -= dt / 26;
    if (T.had[k] <= 0) delete T.had[k];
  }
  const mood = T.done === 'happy' ? 1 : T.done ? 0.2 : clamp((T.calm - T.hurt * 0.7) / 60 - 0.6, -1, 0.7);
  T.mood += (mood - T.mood) * Math.min(1, dt * 1.5);
  if (T.done === 'beaten') return set(T, 'beaten');
  if (T.done === 'happy') return stepFriend(w, T, dt);
  switch (T.st) {
    case 'sleep': {
      T.age += dt;
      if (T.age > 200 && (s.villages.some((v) => v.faithful) || T.age > 560)) wakeTitan(w);
      return;
    }
    case 'rise':
      if (T.animT > 3) set(T, 'idle');
      return;
    case 'hurt':
      if (T.animT > 0.5) set(T, T.back || 'idle');
      return;
    case 'rest':
      if (T.animT > (T.long || 4)) {
        T.long = 0;
        set(T, 'idle');
      }
      return;
    case 'idle': {
      const c = s.creature;
      if (c && dist2(c.x, c.z, T.x, T.z) < 24) T.ry = dampAngle(T.ry, angleTo(T.x, T.z, c.x, c.z), 1.5, dt);
      if (T.animT < (T.nap || 2.2)) return;
      T.nap = 0;
      const list = s.villages.filter((v) => v.pop > 0);
      if (!list.length) return;
      T.goal = T.strikes >= 3 ? 'home' : list[(T.round = (T.round || 0) + 1) % list.length].id;
      set(T, 'walk');
      return;
    }
    case 'walk': {
      if (T.goal === 'home') {
        if (walkTo(w, T, T.hx0 ?? TITANS[T.id].at[0], T.hz0 ?? TITANS[T.id].at[1], 3, dt) || T.animT > 60) {
          T.strikes = 0;
          T.nap = 34;
          set(T, 'idle');
        }
        return;
      }
      const v = s.villages.find((o) => o.id === T.goal);
      if (!v) return set(T, 'idle');
      if (walkTo(w, T, v.x, v.z, 15, dt) || T.animT > 60) {
        T.hx = T.x + Math.sin(T.ry) * 9;
        T.hz = T.z + Math.cos(T.ry) * 9;
        set(T, 'wind');
        w.emit('sfx', { name: 'roar', x: T.x, z: T.z, as: HUGE });
        w.dangerZone = { x: T.hx, z: T.hz, r: 11, t: s.t + 2.5 };
      }
      return;
    }
    case 'wind':
      if (T.animT > 1.8) slam(w, T);
      return;
    case 'slam':
      if (T.animT > 0.7) set(T, 'rest');
      return;
  }
}

function slam(w, T) {
  set(T, 'slam');
  T.strikes++;
  T.heat = 1;
  const v = w.nearest(w.s.villages, T.hx, T.hz),
    c = w.s.creature;
  w.fx('slam', T.hx, T.hz);
  w.emit('sfx', { name: 'boom', x: T.hx, z: T.hz });
  if (w.warded(T.hx, T.hz)) {
    T.long = 8;
    T.calm = Math.min(99, T.calm + 3);
    w.fx('ward', T.hx, T.hz);
    w.toast(`The Ward holds! ${TITANS[T.id].name} is seeing stars.`, 'good');
    return;
  }
  for (const b of w.s.buildings) if (dist2(b.x, b.z, T.hx, T.hz) < 7.5) w.damage(b, 0.3);
  for (const f of w.s.folk)
    if (f.mode === 'walk' && dist2(f.x, f.z, T.hx, T.hz) < 8) {
      f.mode = 'fly';
      f.by = null;
      f.vx = (f.x - T.hx) * 1.6;
      f.vz = (f.z - T.hz) * 1.6;
      f.vy = 8;
      w.hurt(f, 0.15);
    }
  if (c && dist2(c.x, c.z, T.hx, T.hz) < 8 && !(c.mighty > 0) && !has(c, 'thickhide')) {
    c.energy = Math.max(0.05, c.energy - 0.15);
    c.sad = 1;
    if (c.hold) dropHeld(w, c);
    c.plan = null;
    c.anger = Math.min(1, c.anger + 0.3);
  }
  TITANS[T.id].slam(w, T, v);
}

// A befriended giant ambles from village to village, being helpful.
function stepFriend(w, T, dt) {
  if (T.st === 'walk') {
    const v = w.s.villages.find((o) => o.id === T.goal);
    if (!v || walkTo(w, T, v.x, v.z, 19, dt, 3.4) || T.animT > 70) {
      set(T, 'happy');
      if (v) {
        v.food += 6;
        v.wood += 4;
        w.fx('hearts', v.x, v.z, { y: w.h(v.x, v.z) + 3 });
      }
    }
    return;
  }
  if (T.st !== 'happy') set(T, 'happy');
  if (T.animT > 55) {
    T.goal = w.rand.pick(w.s.villages).id;
    set(T, 'walk');
  }
}

export function sootheTitan(w, kind, amount, who = 'god') {
  const T = w.s.titan;
  if (!awake(T)) return 0;
  const had = T.had[kind] || 0,
    got = amount / (1 + had * 1.2);
  T.had[kind] = had + 1;
  T.calm = Math.min(100, T.calm + got);
  T.hurt = Math.max(0, T.hurt - got * 0.15);
  T.lead = { good: 1, t: w.s.t };
  w.fx('hearts', T.x, T.z, { y: T.y + 9, big: true });
  w.emit('titan', { id: T.id, st: 'calmer', tired: had > 1.4, kind });
  if (T.st === 'wind' && got > 7) set(T, 'rest');
  if (T.calm >= 100) settle(w, T, 'happy', who);
  return got;
}
export function hitTitan(w, kind, amount, who = 'god') {
  const T = w.s.titan;
  if (!T || T.done) return 0;
  if (T.st === 'sleep') {
    T.age = 999;
    wakeTitan(w);
  }
  const got = amount * (TITANS[T.id].weak[kind] ?? 1) * (T.st === 'rest' ? 1.5 : 1);
  if (got <= 0) return 0;
  T.hurt = Math.min(100, T.hurt + got);
  T.calm = Math.max(0, T.calm - got * 0.35);
  T.heat = 1;
  T.lead = { good: -1, t: w.s.t };
  if (['idle', 'walk', 'rest'].includes(T.st)) {
    T.back = T.st === 'rest' ? 'rest' : 'idle';
    set(T, 'hurt');
  }
  w.fx('titanHit', T.x, T.z, { y: T.y + 6 });
  w.emit('titan', { id: T.id, st: 'hit' });
  if (T.hurt >= 100) settle(w, T, 'beaten', who);
  return got;
}
function settle(w, T, how, who) {
  T.done = how;
  set(T, how);
  const c = w.s.creature,
    D = TITANS[T.id];
  for (const v of w.s.villages) w.deed('god', how === 'happy' ? 'befriend' : 'conquer', v.x, v.z, 1);
  if (c) ((c.aspects = [...new Set([...(c.aspects || []), D.aspect])]), (c.aspect = D.aspect));
  w.s.verses = [...new Set([...(w.s.verses || []), T.id])];
  w.fx(how === 'happy' ? 'mend' : 'dust', T.x, T.z, { big: true });
  w.emit('titan', { id: T.id, st: how, who });
  if (c) offerKnack(w);
  giveWhelk(w);
}

export function titanFeels(w, who, m, x, z) {
  const T = w.s.titan;
  if (!T || T.done) return;
  const far = dist2(x, z, T.x, T.z),
    D = TITANS[T.id];
  if (HURTS[m] && !D.likes[m] && far < (m === 'quake' ? 16 : 9.5))
    return hitTitan(w, m, HURTS[m] * (who === 'creature' ? 0.8 : 1), who);
  if (T.st === 'sleep') return;
  if (D.likes[m] && far < (m === 'dawn' ? 60 : 15)) sootheTitan(w, m, D.likes[m], who);
  else if ((m === 'slumber' || m === 'bubble') && far < 12) {
    T.long = 7;
    set(T, 'rest');
  }
}
// Something thrown or set down nearby.
export function titanGets(w, e, speed) {
  const T = w.s.titan;
  if (!awake(T) || dist2(e.x, e.z, T.x, T.z) > 9 + (e.kind === 'food' ? 4 : 0)) return false;
  if ((e.kind === 'rock' || e.kind === 'tree' || e.kind === 'boulder' || e.kind === 'cinder') && speed > 10) {
    hitTitan(w, 'rock', HURTS.rock * (0.6 + e.size * 0.6), e.by || 'god');
    return false;
  }
  if (e.kind === 'food' && !e.item) {
    sootheTitan(w, 'food', TITANS[T.id].likes.food || 5, e.by === 'creature' ? 'creature' : 'god');
    w.fx('crumbs', e.x, e.z);
    w.remove(e);
    return true;
  }
  return false;
}
// Which way would the creature go about it? It follows your lead, then its own heart.
export function titanMood(w) {
  const T = w.s.titan,
    c = w.s.creature,
    lead = T.lead && w.s.t - T.lead.t < 40 ? T.lead.good * 0.7 : 0;
  return lead + c.align * 0.6 + ((c.mind.act.soothe || 0) - (c.mind.act.wrestle || 0)) * 0.9 + 0.05;
}
