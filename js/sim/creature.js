// The creature in the world: needs, errands, and taking praise or scolding. The choosing and
// learning themselves are in brain.js.
import { clamp, dist2, angleTo, dampAngle } from '../util.js';
import { SOLO } from './miracles.js';
import {
  ACTIONS,
  SPECIES,
  TAUGHT,
  newMind,
  decide,
  appeal,
  teach,
  observe,
  watchMiracle,
  shiftAlign,
  opinion,
} from './brain.js';
import { villageOf } from './village.js';
import { TITANS, awake, sootheTitan, hitTitan, titanMood } from './titans.js';
import { has, maxSize, findShell } from './growth.js';
import { finished } from './voyage.js';
import { TALES, stepOf } from './tales.js';
import { ballCaught, ballBack, nearDoor } from './play.js';
import { tussling } from './tussle.js';
import { tagsFor, tagsNow, because, teachWhen, wonder, keeps, only, tagWords } from './when.js';
import { ridden, hiding, hideSelf } from './small.js';

// How big it is right now, counting the Mighty miracle.
export const bulk = (c) => c.size * (c.big || 1);

export function newCreature(species, name, x, z) {
  return {
    species,
    name,
    x,
    z,
    y: 0,
    ry: 0,
    size: 1,
    age: 0,
    fat: 0.25,
    str: 0.1,
    align: 0,
    hunger: 0.35,
    energy: 0.95,
    tummy: 0.1,
    playful: 0.6,
    anger: 0,
    affection: 0.5,
    mind: newMind(),
    recent: {},
    plan: null,
    hold: null,
    order: null,
    last: null,
    anim: 'idle',
    animT: 0,
    think: 14,
    move: 0,
    sad: 0,
    glad: 5,
    stroke: 0,
  };
}

const options = Object.keys(ACTIONS);

export function stepCreature(w, dt) {
  const c = w.s.creature,
    sp = SPECIES[c.species];
  c.age += dt;
  c.animT += dt;
  c.move = 0;
  const asleep = c.anim === 'sleep';
  c.hunger = clamp(c.hunger + (dt / 230) * sp.hunger * (asleep ? 0.4 : 1) * (has(c, 'ironbelly') ? 0.6 : 1));
  c.energy = clamp(c.energy + (asleep ? dt / 38 : -dt / (has(c, 'nightowl') ? 800 : 420)));
  c.mighty = Math.max(0, (c.mighty || 0) - dt);
  c.big = (c.big || 1) + ((c.mighty > 0 ? 1.6 : 1) - (c.big || 1)) * Math.min(1, dt * 2.5);
  if (c.napNow) {
    c.napNow = false;
    c.plan = plan('sleep', [{ do: 'sleep' }], { why: 'you sang it to sleep' });
  }
  c.playful = clamp(c.playful + (dt / 120) * sp.play);
  c.anger = clamp(c.anger - dt / 75);
  c.affection = clamp(c.affection - dt / 700);
  c.sad = Math.max(0, c.sad - dt);
  c.glad = Math.max(0, c.glad - dt);
  c.fat = clamp(c.fat - (dt / 900) * (c.anim === 'walk' ? 2.5 : 1));
  for (const k in c.recent) {
    c.recent[k] -= dt / 70;
    if (c.recent[k] <= 0) delete c.recent[k];
  }
  // A well-fed creature grows; a starving one doesn't.
  if (!(w.capT > w.s.t)) {
    w.capT = w.s.t + 5;
    w.cap = maxSize(finished(w.s), sp.grow, c.rings?.length);
  }
  if (c.size < w.cap) c.size += (dt / (720 + 200 * Math.max(0, c.size - 3))) * sp.grow * (c.hunger < 0.75 ? 1 : 0.15);
  const big = bulk(c);
  c.y = Math.max(-0.35 * big, w.h(c.x, c.z));

  const held = c.hold && w.get(c.hold);
  if (held) {
    const a = c.ry;
    held.x = c.x + Math.sin(a) * 0.75 * big;
    held.z = c.z + Math.cos(a) * 0.75 * big;
    held.y = c.y + 1.25 * big;
  }
  if (tussling(w)) return; // tussle.js has it
  if (w.small?.ride) return ridden(w, c, dt); // and now you have
  if (w.small?.game && hiding(w)) return hideSelf(w, c, dt);
  if (c.sad > 0 && !c.plan) {
    setAnim(c, 'cower');
    return;
  }
  c.plan ||= null; // a deed that turned out to be impossible comes back as false
  if (stays(w, c, dt, asleep)) return;
  // Food on its way over? It stops what it was about to do and waits for it.
  const treat = !asleep && c.hunger > 0.2 && !c.hold && !c.plan?.started && w.hand.hold && w.get(w.hand.hold);
  if (treat && treat.kind === 'food' && dist2(w.hand.x, w.hand.z, c.x, c.z) < 15 + c.size) {
    c.plan = null;
    setAnim(c, 'look');
    c.ry = dampAngle(c.ry, angleTo(c.x, c.z, w.hand.x, w.hand.z), 6, dt);
    return;
  }
  // You're shaping the ground it's standing on, so it gets out from under your hand.
  const B = w.busy;
  if (B && !asleep && !c.hold && w.s.t - B.t < 1.5 && dist2(B.x, B.z, c.x, c.z) < B.r + 2 + big * 1.5) {
    c.plan = null;
    const a = Math.atan2(c.x - B.x, c.z - B.z) || 0.1,
      far = B.r + 5 + big * 2,
      p = w.ashore(B.x + Math.sin(a) * far, B.z + Math.cos(a) * far);
    goTo(w, c, p.x, p.z, 0.5, dt);
    return;
  }
  if (c.order) return followOrder(w, c, dt);
  if (c.plan) return runPlan(w, c, dt);
  // It has just done something that matters. It turns round to see what you make of it.
  if (c.ask - 1.2 > w.s.t && w.h(c.x, c.z) > -0.2) {
    setAnim(c, 'idle');
    c.ry = dampAngle(c.ry, angleTo(c.x, c.z, w.hand.x, w.hand.z), 5, dt);
    return;
  }
  // Nothing to do out at sea, so wade back.
  if (w.h(c.x, c.z) < -0.2) {
    c.beach ||= w.ashore(c.x, c.z);
    if (goTo(w, c, c.beach.x, c.beach.z, 0.3, dt)) {
      c.x += (w.isle.spire.x - c.x) * dt * 0.05;
      c.z += (w.isle.spire.z - c.z) * dt * 0.05;
    }
    return;
  }
  c.beach = null;
  c.think -= dt;
  if (c.anim !== 'idle' && c.anim !== 'happy') setAnim(c, 'idle');
  if (c.think <= 0) {
    c.think = 0.6 + w.rand() * 1.2;
    choose(w, c);
  }
}

// Under your hand it stands still and turns to you, whatever it was off to do, and goes on with that once it has finished beaming at
// you. An open hand held over it does the same, for a while, if it isn't busy with anything yet. hand.touch: until when you're touching it. hand.over: until when your
// open hand is right above it. (controls.js sets both.)
function stays(w, c, dt, asleep) {
  const h = w.hand,
    t = w.s.t,
    step = c.plan?.steps?.[c.plan.i]?.do,
    off = c.order || !c.plan || step === 'goto' || step === 'catch';
  if (h.over > t) h.waited = Math.min(9, (h.waited || 0) + dt);
  else if (h.waited) h.waited = Math.max(0, h.waited - dt * 2);
  if (asleep || !off) return false;
  const near = h.over > t && h.waited < 7 && !c.order && !c.plan?.started && !c.hold,
    touch = h.touch > t;
  if (touch) h.petted = t + 1.8;
  const beam = h.petted > t && c.glad > 0;
  if (!touch && !near && !beam) return false;
  // The hand hovers on the side you're looking from, so turning to it shows you its face.
  if ((touch || near) && dist2(h.x, h.z, c.x, c.z) > 0.3) h.from = angleTo(c.x, c.z, h.x, h.z);
  if (h.from !== undefined) c.ry = dampAngle(c.ry, h.from, near ? 2.5 : 4.5, dt);
  setAnim(c, 'idle');
  c.think = Math.max(c.think, 0.8);
  return true;
}

function setAnim(c, name) {
  if (c.anim !== name) {
    c.anim = name;
    c.animT = 0;
  }
}

// How fast it walks.
export const gait = (c) => (3.4 + bulk(c) * 1.25) * SPECIES[c.species].speed * (has(c, 'longlegs') ? 1.25 : 1);
export function goTo(w, c, x, z, near, dt) {
  const d = dist2(c.x, c.z, x, z);
  if (d <= near) return true;
  const speed = gait(c) * (c.hold ? 0.85 : 1);
  let a = angleTo(c.x, c.z, x, z);
  const deep = (ang) => w.h(c.x + Math.sin(ang) * 3, c.z + Math.cos(ang) * 3) < -0.3 * c.size;
  if (deep(a))
    for (const o of [0.6, -0.6, 1.2, -1.2, 1.9, -1.9])
      if (!deep(a + o)) {
        a += o;
        break;
      }
  c.ry = dampAngle(c.ry, a, 5, dt);
  const step = Math.min(d, speed * dt);
  c.x = clamp(c.x + Math.sin(c.ry) * step, -112, 112);
  c.z = clamp(c.z + Math.cos(c.ry) * step, -112, 112);
  c.move = speed;
  setAnim(c, 'walk');
  return false;
}

function followOrder(w, c, dt) {
  const o = c.order;
  if (o.titan) {
    // it goes about giants its own way, but takes its lead from you
    c.order = null;
    if (!awake(w.s.titan)) return;
    const id = titanMood(w) >= 0 ? 'soothe' : 'wrestle';
    c.plan = makePlan(w, c, id, w.s.villages[0]);
    if (c.plan) {
      c.plan.why = 'you called it';
      w.emit('intends', { id, why: c.plan.why });
    }
    return;
  }
  // Your reach goes where it goes, so it stays put while your hands are full.
  const busy =
    o.there &&
    (w.hand.hold || w.hand.charge) &&
    dist2(w.hand.x, w.hand.z, c.x, c.z) < 45 &&
    (o.held = (o.held || 0) + dt) < 40;
  if (!busy) o.t += dt;
  if (!o.there) {
    if (goTo(w, c, o.x, o.z, 1.2 + c.size * 0.5, dt) || o.t > 45) {
      o.there = true;
      o.t = 0;
      setAnim(c, 'idle');
      const b = w.nearest(w.s.things, c.x, c.z, (t) => t.kind === 'boulder', 7 + c.size);
      if (b) {
        if (bulk(c) >= 1.7) {
          c.order = null;
          c.plan = plan('throw_rock', [
            { do: 'goto', tid: b.id, near: 1.6 + c.size * 0.4 },
            { do: 'grab', tid: b.id },
            { do: 'anim', name: 'throw', t: 0.8 },
            { do: 'heave' },
          ]);
          w.toast(`${c.name} heaves the boulder!`, 'good');
          return;
        }
        w.toast(`${c.name} pushes and pushes, but isn’t big enough yet.`);
      }
    }
    return;
  }
  // It waits a while, watching the hand, then gets on with its own ideas.
  c.ry = dampAngle(c.ry, angleTo(c.x, c.z, w.hand.x, w.hand.z), 4, dt);
  if (o.t > (c.hunger > 0.8 ? 5 : 12)) c.order = null;
}

// A giant up and about, or a storm on the way: no time for a nap.
const trouble = (w) => awake(w.s.titan) || !!(w.s.peril && (w.s.peril.on || w.s.peril.warned));
export function callCreature(w, x, z) {
  const c = w.s.creature;
  if (!c || w.s.tussle) return;
  if (c.anim === 'sleep' && c.energy < (trouble(w) ? 0.12 : 0.35)) {
    w.toast(
      `${c.name} is too sleepy to come. ${w.s.god.skills.mend ? 'Mend would perk it right up.' : 'Give it a minute.'}`,
    );
    return;
  }
  const T = w.s.titan,
    giant = awake(T) && dist2(x, z, T.x, T.z) < 11;
  if (!giant && w.h(x, z) < 0) {
    const p = w.ashore(x, z);
    x = p.x;
    z = p.z;
    w.toast(`${c.name} will wait at the water’s edge.`);
  }
  dropHeld(w, c);
  c.plan = null;
  c.order = { x, z, t: 0, there: false, titan: giant };
  w.s.wishes.called = true;
  w.emit('sfx', { name: 'call' });
}

export function dropHeld(w, c) {
  const e = c.hold && w.get(c.hold);
  c.hold = null;
  if (e) {
    e.mode = 'fly';
    e.vx = e.vz = 0;
    e.vy = 0;
    e.by = null;
  }
}

const plan = (id, steps, extra = {}) => ({ id, steps, i: 0, t: 0, total: 0, started: false, credit: 0, ...extra });

const ballPlan = (c, e, extra) =>
  plan(
    'play_ball',
    [
      { do: 'goto', tid: e.id, near: 0.9 + bulk(c) * 0.6 },
      { do: 'catch', tid: e.id },
      { do: 'anim', name: 'happy', t: 0.7 },
      { do: 'face' },
      { do: 'anim', name: 'throw', t: 0.5 },
      { do: 'toss' },
      ...(extra ? [{ do: 'again', t: 13 }] : []),
    ],
    extra,
  ); // it only waits for another go if somebody is playing with it
// You threw the ball, or put it down by its feet. It drops anything that isn't important and goes after it.
export function playBall(w, e, why) {
  const c = w.s.creature,
    no = (st) => {
      if (why === 'you threw it') w.emit('noball', { st });
      return false;
    };
  if (!c || c.hold || c.sad > 0) return false;
  if (c.anim === 'sleep') return no('asleep');
  if (c.energy < 0.08) return no('tired');
  if (dist2(c.x, c.z, e.x, e.z) > 70) return no('far');
  if (opinion(c.mind, 'play_ball') < -0.45) return no('told'); // it has been scolded for playing
  c.order = null;
  c.plan = ballPlan(c, e, { why });
  c.think = 0.4;
  return true;
}

function context(w, c) {
  const near = [...w.s.villages].sort((a, b) => dist2(a.x, a.z, c.x, c.z) - dist2(b.x, b.z, c.x, c.z))[0] || {
    id: null,
    x: w.isle.spire.x,
    z: w.isle.spire.z,
    food: 0,
    wood: 99,
    pop: 0,
    want: null,
  }; // nobody lives on the Unmade Isle
  const fields = w.s.fields.filter((f) => f.vid === near.id);
  const folk = w.s.folk.filter((f) => f.vid === near.id),
    p = w.s.peril,
    T = w.s.titan,
    wanted = [];
  // Anything a story here is hoping it will do.
  for (const id of Object.keys(w.s.wishes.open)) {
    const S = TALES[id] && stepOf(TALES[id], w.s.wishes.open[id]);
    if (S && TALES[id].vid === near.id)
      for (const way of S.ways)
        if (way.good !== -1) wanted.push(...(way.do === 'deed' ? way.act : way.do === 'did' ? way.id : []));
  }
  if (w.wants?.vid === near.id) wanted.push(...w.wants.acts); // and anything a letter is
  return {
    v: near,
    hunger: c.hunger,
    energy: c.energy,
    tummy: c.tummy,
    playful: c.playful,
    anger: c.anger,
    affection: c.affection,
    night: w.night,
    align: c.align,
    age: c.age / 1500,
    recent: c.recent,
    handNear: dist2(w.hand.x, w.hand.z, c.x, c.z) < 26,
    trouble: trouble(w),
    wanted,
    party: !!w.s.wishes.open.festival && near.id === 'reedmere' && dist2(near.x, near.z, c.x, c.z) < 34,
    need: {
      food: near.id ? clamp(1.25 - near.food / (near.pop * 3 + 1)) : 0,
      wood: near.want === 'wood' ? 1 : clamp(0.5 - near.wood / 80),
      field: clamp(0.9 - fields.reduce((a, f) => a + f.wet, 0) / Math.max(1, fields.length)),
      hurt: clamp(folk.filter((f) => f.hp < 0.7).length / 2),
      trees: 0.15,
      shelter: p?.on || (awake(T) && T.goal === near.id) ? 0.9 : 0,
      storm: p?.on ? 0.9 : 0,
      dark: (w.night || w.isle.dusk ? 0.35 : 0) + (p?.on ? 0.5 : 0),
      fire: w.s.buildings.some((b) => b.burn > 0) || (p?.on && ['tide', 'eruption'].includes(w.isle.hazard)) ? 0.9 : 0,
    },
  };
}

function choose(w, c) {
  const ctx = context(w, c),
    plans = {};
  const possible = options.filter((id) => {
    const p = makePlan(w, c, id, ctx.v);
    if (p) plans[id] = p;
    return !!p;
  });
  ctx.tags = Object.fromEntries(possible.map((id) => [id, tagsFor(w, c, id, ctx.v)]));
  const best = decide(c.mind, ctx, possible, w.rand);
  if (!best) return;
  c.plan = plans[best.id];
  c.plan.vid = ctx.v.id;
  const yes = because(c.mind, best.id, ctx.tags[best.id], 1);
  c.plan.why = yes && best.why === TAUGHT ? `you said ${tagWords(yes, (v) => villageOf(w, v)?.name)}` : best.why;
  // Something it would have done, if this weren't exactly when you said not to.
  const wish = possible.find((id) => {
    const no = because(c.mind, id, ctx.tags[id], -1);
    return (
      no &&
      appeal(c.mind, id, ctx).total - only(c.mind, id, ctx.tags[id]) * 1.35 > appeal(c.mind, best.id, ctx).total + 0.15
    );
  });
  if (wish) keeps(w, c, wish, because(c.mind, wish, ctx.tags[wish], -1), true);
  c.recent[best.id] = Math.min(1.4, (c.recent[best.id] || 0) + 0.8);
  if (!ACTIONS[best.id].quiet) w.emit('intends', { id: best.id, why: best.why });
}

// Turns an idea into steps, or null if it can't be done from here.
export function makePlan(w, c, id, v) {
  const s = w.s,
    r = w.rand,
    near = 0.7 + bulk(c) * 0.55,
    T = s.titan;
  const find = (list, ok, max = 60) => w.nearest(list, c.x, c.z, ok, max);
  const folk = () => find(s.folk, (f) => f.mode === 'walk' && !f.swim && !f.fan && !f.trial, 45);
  const store = w.storeOf(v.id),
    close = !!store && dist2(c.x, c.z, v.x, v.z) < 62;
  const spot = (x, z, spread) => {
    const a = r() * 6.28;
    return { x: x + Math.cos(a) * spread, z: z + Math.sin(a) * spread };
  };
  const anim = (name, t) => ({ do: 'anim', name, t });
  if (s.isle === 'own' && ['eat_tree', 'throw_rock', 'cast_grove'].includes(id)) return null; // somebody has put those where they want them
  switch (id) {
    case 'visit_wild': {
      const L = s.isle === 'own' ? s.own.live.filter((e) => w.h(e.x, e.z) > 0.3) : [];
      if (!L.length) return null;
      const e = L[Math.floor(r() * L.length)];
      return plan(id, [{ do: 'goto', x: e.x, z: e.z, near: near + 1.6 }, anim('pat', 2), { do: 'visit', id: e.id }]);
    }
    case 'eat_food': {
      const t = find(
        s.things,
        (o) => (o.kind === 'food' || (o.edible && dist2(o.x, o.z, c.x, c.z) < 16)) && o.mode === 'rest' && !o.trial,
      );
      return (
        t &&
        plan(id, [
          { do: 'goto', tid: t.id, near },
          { do: 'grab', tid: t.id },
          anim('eat', 1.6),
          { do: 'eat', fill: 0.5 },
        ])
      );
    }
    case 'eat_tree': {
      const t = find(s.things, (o) => o.kind === 'tree' && o.mode === 'rest' && o.size > 0.5, 45);
      return (
        t &&
        plan(id, [
          { do: 'goto', tid: t.id, near },
          { do: 'grab', tid: t.id },
          anim('eat', 2.2),
          { do: 'eat', fill: 0.3 },
        ])
      );
    }
    case 'eat_woollop': {
      const t = find(s.things, (o) => o.kind === 'woollop' && o.mode === 'rest' && !o.trial, 45);
      return (
        t &&
        plan(id, [
          { do: 'goto', tid: t.id, near },
          { do: 'grab', tid: t.id },
          anim('inspect', 1.6),
          anim('eat', 1.4),
          { do: 'eat', fill: 0.45, deed: 'eat_woollop' },
        ])
      );
    }
    case 'eat_folk': {
      const t = folk();
      return (
        t &&
        plan(id, [
          { do: 'goto', tid: t.id, near },
          { do: 'grab', tid: t.id },
          anim('inspect', 2.4),
          anim('eat', 1.2),
          { do: 'eat', fill: 0.5, deed: 'eat_folk' },
        ])
      );
    }
    case 'raid_store':
      return (
        close &&
        v.food > 6 &&
        plan(id, [{ do: 'goto', x: store.x, z: store.z, near: near + 2 }, anim('eat', 2), { do: 'raid', vid: v.id }])
      );
    case 'give_food': {
      if (!close) return null;
      const t = find(s.things, (o) => o.kind === 'food' && o.mode === 'rest' && !o.fromStore);
      const f = !t && find(s.fields, (o) => o.growth > 0.8);
      if (!t && !f) return null;
      return plan(id, [
        t ? { do: 'goto', tid: t.id, near } : { do: 'goto', x: f.x, z: f.z, near },
        t ? { do: 'grab', tid: t.id } : { do: 'reap', tid: f.id },
        { do: 'goto', x: store.x, z: store.z + 2, near: near + 1.5 },
        anim('give', 0.8),
        { do: 'give', vid: v.id },
      ]);
    }
    case 'give_wood': {
      const t =
        close &&
        find(
          s.things,
          (o) => o.kind === 'tree' && o.mode === 'rest' && o.size > 0.5 && !(dist2(o.x, o.z, v.x, v.z) < 9),
          50,
        );
      return (
        t &&
        plan(id, [
          { do: 'goto', tid: t.id, near },
          { do: 'grab', tid: t.id },
          { do: 'goto', x: store.x, z: store.z + 2, near: near + 1.5 },
          anim('give', 0.8),
          { do: 'give', vid: v.id },
        ])
      );
    }
    case 'pat_folk': {
      const t = folk();
      return (
        t && plan(id, [{ do: 'goto', tid: t.id, near: near + 0.4 }, anim('pat', 2.2), { do: 'deed', type: 'pat_folk' }])
      );
    }
    case 'dance': {
      if (!close && v.id) return null;
      const p = close ? spot(v.x, v.z, 6) : spot(c.x, c.z, 4);
      return plan(id, [{ do: 'goto', ...p, near: 1.5 }, anim('dance', 5), { do: 'deed', type: 'dance' }]);
    }
    case 'scare': {
      const t = folk();
      return (
        t && plan(id, [{ do: 'goto', tid: t.id, near: near + 1.4 }, anim('roar', 1.7), { do: 'deed', type: 'scare' }])
      );
    }
    case 'throw_rock': {
      const t = find(s.things, (o) => o.kind === 'rock' && o.mode === 'rest', 40);
      return (
        t &&
        plan(id, [
          { do: 'goto', tid: t.id, near },
          { do: 'grab', tid: t.id },
          anim('throw', 0.8),
          { do: 'throw', deed: 'throw_rock' },
        ])
      );
    }
    case 'throw_folk': {
      const t = folk();
      return (
        t &&
        plan(id, [
          { do: 'goto', tid: t.id, near },
          { do: 'grab', tid: t.id },
          anim('inspect', 1.6),
          anim('throw', 0.8),
          { do: 'throw', deed: 'throw_folk' },
        ])
      );
    }
    case 'smash_house': {
      const t = find(s.buildings, (b) => b.kind === 'house');
      return (
        t &&
        plan(id, [
          { do: 'goto', tid: t.id, near: near + 1.4 },
          anim('smash', 1.1),
          { do: 'smash', tid: t.id },
          anim('smash', 0.9),
          { do: 'smash', tid: t.id, deed: 'smash_house' },
        ])
      );
    }
    case 'cast_bounty':
      return (
        close &&
        plan(id, [
          { do: 'goto', x: store.x + 3, z: store.z + 5, near: near + 3 },
          anim('cast', 1.6),
          { do: 'cast', m: 'bounty', x: store.x + 2, z: store.z + 3 },
        ])
      );
    case 'cast_rain': {
      const f = close && [...s.fields].filter((o) => o.vid === v.id).sort((a, b) => a.wet - b.wet)[0];
      return (
        f &&
        plan(id, [
          { do: 'goto', x: f.x, z: f.z, near: near + 5 },
          anim('cast', 1.6),
          { do: 'cast', m: 'rain', x: f.x, z: f.z },
        ])
      );
    }
    case 'cast_mend': {
      const f = find(s.folk, (o) => o.mode === 'walk' && o.hp < 0.75) || folk();
      return (
        f &&
        plan(id, [{ do: 'goto', tid: f.id, near: near + 3 }, anim('cast', 1.6), { do: 'cast', m: 'mend', tid: f.id }])
      );
    }
    case 'cast_grove': {
      // never where trees are thick already, in a village, or over an old door
      if (s.things.filter((t) => t.kind === 'tree').length > 420) return null;
      let p = null;
      for (let i = 0; i < 8 && !p; i++) {
        const q = spot(c.x, c.z, 7 + i * 1.5);
        if (
          w.h(q.x, q.z) > 1 &&
          !nearDoor(w, q.x, q.z, 12) &&
          s.villages.every((o) => dist2(o.x, o.z, q.x, q.z) > 15) &&
          s.things.filter((t) => t.kind === 'tree' && dist2(t.x, t.z, q.x, q.z) < 9).length < 9
        )
          p = q;
      }
      return p && plan(id, [anim('cast', 1.6), { do: 'cast', m: 'grove', ...p }]);
    }
    case 'cast_fire': {
      const b = find(s.buildings, (o) => o.kind === 'house');
      return (
        b &&
        plan(id, [
          { do: 'goto', tid: b.id, near: 11 + c.size },
          anim('cast', 1.6),
          { do: 'cast', m: 'fireball', tid: b.id },
        ])
      );
    }
    case 'cast_bolt': {
      const f = folk();
      return (
        f &&
        plan(id, [
          { do: 'goto', tid: f.id, near: 10 + c.size },
          anim('cast', 1.6),
          { do: 'cast', m: 'lightning', tid: f.id },
        ])
      );
    }
    case 'cast_ward':
      return (
        close &&
        plan(id, [
          { do: 'goto', x: v.x, z: v.z, near: near + 6 },
          anim('cast', 1.6),
          { do: 'cast', m: 'ward', x: v.x, z: v.z },
        ])
      );
    case 'cast_lantern':
      return (
        close &&
        !s.charms.some((o) => o.m === 'lantern' && dist2(o.x, o.z, v.x, v.z) < 14) &&
        plan(id, [
          { do: 'goto', x: v.x, z: v.z, near: near + 6 },
          anim('cast', 1.6),
          { do: 'cast', m: 'lantern', x: v.x, z: v.z },
        ])
      );
    case 'cast_gust':
      return close && s.peril?.on && plan(id, [anim('cast', 1.6), { do: 'cast', m: 'gust', x: v.x + 12, z: v.z + 12 }]);
    case 'cast_frost': {
      const b =
        find(s.buildings, (o) => o.burn > 0) ||
        (s.peril?.on && w.isle.hazard === 'tide' && w.shore(v.x, v.z)) ||
        (s.peril?.on && w.isle.crater);
      return (
        b &&
        plan(id, [
          { do: 'goto', x: b.x, z: b.z, near: near + 9 },
          anim('cast', 1.6),
          { do: 'cast', m: 'frost', x: b.x, z: b.z },
        ])
      );
    }
    case 'cast_bubble': {
      const f = folk();
      return (
        f &&
        plan(id, [{ do: 'goto', tid: f.id, near: near + 4 }, anim('cast', 1.6), { do: 'cast', m: 'bubble', tid: f.id }])
      );
    }
    case 'cast_slumber':
      return (
        close &&
        plan(id, [
          { do: 'goto', x: v.x, z: v.z, near: near + 6 },
          anim('cast', 1.6),
          { do: 'cast', m: 'slumber', x: v.x, z: v.z },
        ])
      );
    case 'cast_flock':
      return close && plan(id, [anim('cast', 1.6), { do: 'cast', m: 'flock', x: v.x, z: v.z }]);
    case 'cast_quake': {
      const b = find(s.buildings, (o) => o.kind === 'house');
      return (
        b &&
        plan(id, [{ do: 'goto', tid: b.id, near: 8 + c.size }, anim('smash', 1), { do: 'cast', m: 'quake', tid: b.id }])
      );
    }
    case 'cast_skyfall':
      return (
        close &&
        plan(id, [
          { do: 'goto', x: v.x, z: v.z, near: 16 + c.size },
          anim('cast', 2),
          { do: 'cast', m: 'skyfall', x: v.x, z: v.z },
        ])
      );
    case 'hug_woollop': {
      const t = find(s.things, (o) => o.kind === 'woollop' && o.mode === 'rest' && !o.trial, 40);
      return t && plan(id, [{ do: 'goto', tid: t.id, near }, anim('pat', 2), { do: 'hug', tid: t.id }]);
    }
    case 'chase_murk': {
      const t = find(s.things, (o) => o.kind === 'murk' && o.mode === 'rest', 50);
      return (
        t && plan(id, [{ do: 'goto', tid: t.id, near: near + 1 }, anim('smash', 0.7), { do: 'squash', tid: t.id }])
      );
    }
    case 'soothe':
      return (
        awake(T) &&
        dist2(c.x, c.z, T.x, T.z) < 75 &&
        plan(id, [{ do: 'giant' }, anim(r() < 0.5 ? 'pat' : 'dance', 2.6), { do: 'soothe' }])
      );
    case 'wrestle':
      return (
        awake(T) &&
        dist2(c.x, c.z, T.x, T.z) < 75 &&
        c.energy > 0.15 &&
        plan(id, [
          { do: 'giant' },
          anim('smash', 0.8),
          { do: 'punch' },
          anim('smash', 0.8),
          { do: 'punch' },
          anim('roar', 1),
          { do: 'punch', last: true },
        ])
      );
    case 'poop_field': {
      if (c.tummy < 0.45 || !close) return null;
      const f = find(s.fields);
      return (
        f &&
        plan(id, [
          { do: 'goto', x: f.x, z: f.z, near: 1.5 },
          anim('squat', 1.9),
          { do: 'poop', field: f.id, deed: 'poop_field' },
        ])
      );
    }
    case 'poop_village': {
      if (c.tummy < 0.45 || !close) return null;
      const p = spot(v.x, v.z, 5);
      return plan(id, [{ do: 'goto', ...p, near: 1.5 }, anim('squat', 1.9), { do: 'poop', deed: 'poop_village' }]);
    }
    case 'poop_wild': {
      if (c.tummy < 0.45) return null;
      const p = spot(c.x, c.z, 14);
      return w.h(p.x, p.z) > 0.5 && plan(id, [{ do: 'goto', ...p, near: 1.5 }, anim('squat', 1.9), { do: 'poop' }]);
    }
    case 'help_up':
      return (
        s.tussle?.st === 'after' && plan(id, [anim('give', 1.7), { do: 'deed', type: 'help_up' }, anim('happy', 1.6)])
      );
    case 'gloat':
      return (
        s.tussle?.st === 'after' && plan(id, [anim('roar', 1.7), { do: 'deed', type: 'gloat' }, anim('dance', 1.8)])
      );
    case 'play_ball': {
      const t = c.energy > 0.2 && find(s.things, (o) => o.kind === 'ball' && o.mode === 'rest', 45);
      return t && ballPlan(c, t);
    }
    case 'watch':
      return plan(id, [{ do: 'follow', t: 6 + r() * 4 }]);
    case 'explore': {
      const p = spot(c.x, c.z, 12 + r() * 16);
      return (
        w.h(p.x, p.z) > 0.6 &&
        dist2(p.x, p.z, w.isle.roam.x, w.isle.roam.z) < w.isle.roam.r &&
        plan(id, [{ do: 'goto', ...p, near: 1.5 }, anim('look', 2)])
      );
    }
    case 'sleep':
      return c.energy < 0.8 && plan(id, [{ do: 'sleep' }]);
  }
  return null;
}

function runPlan(w, c, dt) {
  const p = c.plan,
    st = p.steps[p.i];
  p.t += dt;
  p.total += dt;
  if (!st || p.total > 70) return endPlan(w, c);
  const next = () => {
    p.i++;
    p.t = 0;
    if (p.i >= p.steps.length) endPlan(w, c);
  };
  const fail = () => {
    dropHeld(w, c);
    endPlan(w, c);
  };
  const target = st.tid && w.get(st.tid);
  if (st.tid && !target) return fail();
  switch (st.do) {
    case 'goto': {
      const o = target || st;
      if (
        target &&
        target.mode &&
        target.mode !== 'rest' &&
        target.mode !== 'walk' &&
        !(target.kind === 'ball' && target.mode === 'fly')
      )
        return fail(); // it will chase a ball that's still going
      const g = has(c, 'beachcomber') && w.s.shells.find((q) => !q.found && dist2(q.x, q.z, c.x, c.z) < 7 + bulk(c));
      if (g) findShell(w, g, 'creature');
      if (goTo(w, c, o.x, o.z, st.near, dt)) next();
      else if (p.t > 32) fail();
      return;
    }
    case 'grab':
      setAnim(c, 'grab');
      if (p.t > 0.55) {
        if (target.mode === 'held' || target.mode === 'hidden') return fail();
        target.mode = 'held';
        c.hold = target.id;
        p.started = true;
        if (target.kind === 'folk') w.emit('sfx', { name: 'yelp', x: c.x, z: c.z });
        next();
      }
      return;
    case 'reap':
      setAnim(c, 'grab');
      if (p.t > 0.8) {
        if (target.growth < 0.6) return fail();
        target.growth = 0.02;
        const e = w.addThing('food', c.x, c.z, { amount: 14, mode: 'held' });
        c.hold = e.id;
        p.started = true;
        next();
      }
      return;
    case 'anim':
      setAnim(c, st.name);
      p.started = true;
      if (p.t >= st.t) next();
      return;
    case 'catch': {
      // wait under it, and jump if it's just out of reach
      const e = w.get(st.tid);
      if (!e || e.kind !== 'ball' || e.mode === 'held') return fail();
      if (dist2(c.x, c.z, e.x, e.z) > 1.4 + bulk(c) * 1.1) {
        if (p.t > 6) return fail();
        goTo(w, c, e.x, e.z, 0.6 + bulk(c) * 0.4, dt);
        return;
      }
      if (e.y > c.y + 2.6 * bulk(c)) {
        setAnim(c, 'look');
        return p.t > 6 ? fail() : undefined;
      }
      ballCaught(w, e);
      e.mode = 'held';
      e.vx = e.vy = e.vz = 0;
      c.hold = e.id;
      p.started = true;
      w.emit('sfx', { name: 'boing', x: c.x, z: c.z });
      return next();
    }
    case 'face':
      c.ry = dampAngle(c.ry, angleTo(c.x, c.z, w.hand.x, w.hand.z), 8, dt);
      setAnim(c, 'idle');
      if (p.t > 0.45) next();
      return;
    case 'toss': {
      const e = w.get(c.hold);
      if (!e) return fail();
      c.hold = null;
      ballBack(w, e);
      c.playful = clamp(c.playful - 0.12);
      c.affection = clamp(c.affection + 0.05);
      c.energy = clamp(c.energy - 0.02);
      c.glad = 1.4;
      c.str = clamp(c.str + 0.01);
      done(w, c);
      return next();
    }
    case 'again': {
      // hoping for another go
      setAnim(c, 'idle');
      c.ry = dampAngle(c.ry, angleTo(c.x, c.z, w.hand.x, w.hand.z), 5, dt);
      if (p.t > st.t || c.hunger > 0.9 || c.energy < 0.1) next();
      return;
    }
    case 'eat': {
      const e = w.get(c.hold);
      if (!e) return fail();
      if (e.kind === 'food') w.s.wishes.fed = true;
      if (e.item) w.s.wishes.ate = { look: e.look, t: w.s.t };
      w.s.wishes.victim = { id: e.id, t: w.s.t };
      if (e.kind === 'folk') {
        w.s.stats.eaten++;
        w.emit('sfx', { name: 'gulp' });
      }
      w.fx('crumbs', c.x + Math.sin(c.ry) * c.size * 0.6, c.z + Math.cos(c.ry) * c.size * 0.6, {
        y: c.y + 1.9 * c.size,
      });
      const fill = st.fill * (e.kind === 'food' ? clamp(e.amount / 8, 0.4, 1.3) : 1);
      if (c.hunger < fill * 0.6) c.fat = clamp(c.fat + 0.09);
      c.hunger = clamp(c.hunger - fill);
      c.tummy = clamp(c.tummy + 0.24);
      c.size = Math.min(Math.max(c.size, w.cap || 0), c.size + 0.012);
      w.remove(e);
      done(w, c, st.deed);
      return next();
    }
    case 'raid': {
      const v = villageOf(w, st.vid);
      const n = Math.min(7, v.food);
      v.food -= n;
      c.hunger = clamp(c.hunger - 0.5);
      c.tummy = clamp(c.tummy + 0.25);
      done(w, c, 'raid_store');
      return next();
    }
    case 'give': {
      const e = w.get(c.hold),
        v = villageOf(w, st.vid);
      if (!e) return fail();
      const food = e.kind === 'food',
        n = Math.round((food ? e.amount : Math.max(2, Math.round(11 * e.size))) * (has(c, 'deeppockets') ? 1.5 : 1));
      w.tally(v.id, food ? 'food' : 'wood', n);
      if (food) v.food += n;
      else v.wood += n;
      w.fx(food ? 'gotFood' : 'gotWood', c.x, c.z, { n });
      w.emit('sfx', { name: 'store', x: c.x, z: c.z });
      c.str = clamp(c.str + 0.02);
      w.remove(e);
      done(w, c, food ? 'give_food' : 'give_wood');
      return next();
    }
    case 'throw':
    case 'heave': {
      const e = w.get(c.hold);
      if (!e) return fail();
      c.hold = null;
      c.str = clamp(c.str + 0.035);
      c.playful *= 0.6;
      const pow = st.do === 'heave' ? 16 : 15 + c.size * 3;
      e.mode = 'fly';
      e.vx = Math.sin(c.ry) * pow;
      e.vz = Math.cos(c.ry) * pow;
      e.vy = 9;
      e.by = 'creature';
      if (st.do === 'heave') {
        w.s.wishes.boulderBy = 'creature';
        w.fx('dust', c.x, c.z, { big: true });
        e.kind = 'rock';
        e.size = 1.8;
        note(w, c);
      } else {
        if (e.kind === 'folk') w.s.stats.thrown++;
        w.s.wishes.victim = { id: e.id, t: w.s.t };
        done(w, c, st.deed);
      }
      w.emit('sfx', { name: 'whoosh' });
      return next();
    }
    case 'smash':
      w.damage(target, 0.32 + c.size * 0.1);
      w.emit('sfx', { name: 'crash', x: target.x, z: target.z });
      c.str = clamp(c.str + 0.02);
      c.anger *= 0.6;
      if (st.deed || !w.get(st.tid)) {
        done(w, c, 'smash_house');
        return endPlan(w, c);
      }
      return next();
    case 'hug':
      w.fx('hearts', target.x, target.z, { y: target.y + 1.5 });
      c.playful *= 0.5;
      w.emit('sfx', { name: 'purr' });
      done(w, c, 'pat_folk');
      return next();
    case 'squash':
      w.fx('poof', target.x, target.z);
      w.emit('sfx', { name: 'giggle', x: target.x, z: target.z });
      w.remove(target);
      done(w, c, 'chase');
      return next();
    case 'giant': {
      const T = w.s.titan;
      if (!awake(T) || p.t > 32) return fail();
      p.started = false;
      if (goTo(w, c, T.x, T.z, 5.5 + bulk(c) * 0.7, dt)) next();
      return;
    }
    case 'soothe': {
      const T = w.s.titan;
      if (!awake(T)) return fail();
      c.energy = clamp(c.energy - 0.05);
      sootheTitan(
        w,
        'dance',
        ((TITANS[T.id].likes.dance || 7) + bulk(c) * 1.3) * (has(c, 'bearhug') ? 1.5 : 1),
        'creature',
      );
      done(w, c, 'soothe');
      return next();
    }
    case 'punch': {
      const T = w.s.titan;
      if (!awake(T)) return fail();
      c.energy = clamp(c.energy - 0.045);
      c.str = clamp(c.str + 0.01);
      hitTitan(w, 'punch', (1.8 + bulk(c) * 1.1 + c.str * 2) * (has(c, 'wrestler') ? 1.5 : 1), 'creature');
      w.emit('sfx', { name: 'thud', x: T.x, z: T.z });
      if (st.last) done(w, c, 'wrestle');
      return next();
    }
    case 'cast': {
      const o = target || st;
      c.energy = clamp(c.energy - (has(c, 'spark') ? 0.02 : 0.12));
      if (has(c, 'spark')) c.recent[p.id] = (c.recent[p.id] || 0) * 0.5;
      note(w, c);
      w.cast('creature', st.m, o.x, o.z);
      return next();
    }
    case 'poop': {
      c.tummy = 0;
      w.addThing('poop', c.x - Math.sin(c.ry) * 0.6 * c.size, c.z - Math.cos(c.ry) * 0.6 * c.size, {
        size: 0.5 + c.size * 0.3,
      });
      w.emit('sfx', { name: 'plop' });
      const f = st.field && w.get(st.field);
      if (f) {
        f.growth = Math.min(1, f.growth + 0.45);
        f.wet = 1;
        if (has(c, 'greenpaws'))
          for (const o of w.s.fields) if (o.vid === f.vid) o.growth = Math.min(1, o.growth + 0.3);
      }
      done(w, c, st.deed);
      return next();
    }
    case 'visit':
      w.emit('visit', { id: st.id });
      c.playful *= 0.6;
      done(w, c, 'visit_wild');
      return next();
    case 'deed':
      c.playful *= 0.45;
      if (st.type === 'scare') c.anger *= 0.5;
      done(w, c, st.type);
      return next();
    case 'follow': {
      const h = w.hand,
        d = dist2(c.x, c.z, h.x, h.z);
      if (d > 9 + c.size * 2 && d < 45 && w.h(h.x, h.z) > 0.5) goTo(w, c, h.x, h.z, 7 + c.size * 2, dt);
      else {
        setAnim(c, 'look');
        c.ry = dampAngle(c.ry, angleTo(c.x, c.z, h.x, h.z), 4, dt);
      }
      if (p.t > st.t) next();
      return;
    }
    case 'sleep':
      setAnim(c, 'sleep');
      if (has(c, 'greenpaws') && w.rand() < dt * 0.12) {
        const a = w.rand() * 6.28,
          q = 2 + bulk(c) + w.rand() * 3,
          x = c.x + Math.cos(a) * q,
          z = c.z + Math.sin(a) * q;
        if (
          w.h(x, z) > 0.8 &&
          !w.nearest(w.s.buildings, x, z, undefined, 9) &&
          !(w.s.spots.trials || []).some((g) => dist2(g.x, g.z, x, z) < 8) &&
          w.s.things.length < 640
        )
          w.addThing('tree', x, z, { size: 0.06, grow: 0.6 + w.rand() * 0.3, type: Math.floor(w.rand() * 3), hp: 1 });
      }
      if (c.energy >= 0.99 || (c.energy > 0.7 && !w.night && p.t > 25) || (c.hunger > 0.97 && c.energy > 0.5))
        endPlan(w, c);
      // (an empty stomach only wakes it once it has had some rest, or it would never sleep at all)
      else p.total = 0;
      return;
  }
}
function endPlan(w, c) {
  if (c.hold) dropHeld(w, c);
  c.plan = null;
  c.think = 0.8 + w.rand() * 1.6;
  setAnim(c, 'idle');
}

// Remember this as the thing you'd be praising or scolding, and let the world react.
function note(w, c) {
  const id = c.plan.id;
  const tags = tagsNow(w, c, id, c.plan),
    yes = because(c.mind, id, tags, 1);
  c.last = { id, at: w.s.t, credit: c.plan.credit, tags };
  if (yes) keeps(w, c, id, yes, false);
  c.did ||= {};
  c.did[id] = (c.did[id] || 0) + 1;
  if (ACTIONS[id].moral && !c.sad) c.ask = w.s.t + 3.2;
  if (!ACTIONS[id].quiet) w.emit('did', { id });
}
function done(w, c, deed) {
  note(w, c);
  if (deed) w.deed('creature', deed, c.x, c.z);
}

// Which deed would praise (sign 1) or a scolding (sign -1) apply to right now?
export function feedbackTarget(w, sign = 1) {
  const c = w.s.creature;
  if (!c || c.anim === 'sleep') return null; // a pat while it's asleep is only a pat
  if (c.plan && c.plan.started && !ACTIONS[c.plan.id].quiet) return { id: c.plan.id, now: true, holder: c.plan };
  // Scolding can also stop it on the way to something, once the last deed is old news.
  if (sign < 0 && c.plan && !ACTIONS[c.plan.id].quiet && (!c.last || w.s.t - c.last.at > 4))
    return { id: c.plan.id, now: true, soon: true, holder: c.plan };
  if (c.last && w.s.t - c.last.at < 16) return { id: c.last.id, now: false, holder: c.last };
  return null;
}

export function feedback(w, amount) {
  const c = w.s.creature;
  if (!c) return null;
  const good = amount > 0,
    f = feedbackTarget(w, Math.sign(amount));
  if (good && c.anim === 'sleep') {
    c.affection = clamp(c.affection + 0.04);
    w.emit('sfx', { name: 'purr' });
    w.emit('learn', { id: null, good, asleep: true });
    return null;
  }
  if (good) {
    c.affection = clamp(c.affection + 0.12);
    c.glad = 1.6;
    c.anger *= 0.7;
    w.s.stats.praise++;
    w.emit('sfx', { name: 'purr' });
  } else {
    c.sad = 1.5;
    c.affection = clamp(c.affection - 0.06);
    w.s.stats.scold++;
    w.emit('sfx', { name: 'whimper' });
  }
  if (c.anim === 'sleep' && !good) c.plan = null;
  if (!f) {
    if (!good) c.anger = clamp(c.anger + 0.25); // scolded for nothing
    w.emit('learn', { id: null, good });
    return null;
  }
  // Repeating yourself about one deed soon stops helping. Changing your mind always works.
  const said = f.holder.credit || 0,
    used = said * amount > 0 ? said : 0,
    room = clamp(1.6 - Math.abs(used), 0, 1);
  f.holder.credit = used + amount * room;
  const school = w.s.villages.some((v) => dist2(v.x, v.z, c.x, c.z) < 45 && w.town(v, 'school'));
  const rate = SPECIES[c.species].learn * (has(c, 'cleverclogs') ? 1.35 : 1) * (school ? 1.3 : 1),
    tags = (!f.now && f.holder.tags) || tagsNow(w, c, f.id, c.plan);
  let res = teachWhen(c.mind, f.id, tags, amount * room, rate);
  if (!res) {
    res = teach(c.mind, f.id, amount * room, rate);
    if (room > 0.3) wonder(w, c, f.id, tags, amount * room * rate, res.from);
  }
  // Caught in the act: it stops.
  if (!good && f.now) {
    c.last = { id: f.id, at: w.s.t, credit: f.holder.credit, tags };
    dropHeld(w, c);
    c.plan = null;
    c.think = 2;
    res.stopped = true;
  }
  // What you encourage says something about you too.
  const m = ACTIONS[f.id].moral;
  if (m && room > 0) w.s.god.align = shiftAlign(w.s.god.align, good ? m * 0.4 : -m * 0.3, 0.05);
  res.rate = rate * room;
  w.emit('learn', { ...res, good, same: Math.abs(res.after - res.before) < 0.004 });
  return res;
}

// It was watching when you did something.
export function creatureSees(w, actionId, x, z, miracle) {
  const c = w.s.creature;
  if (!c || c.anim === 'sleep' || dist2(c.x, c.z, x, z) > 48) return;
  const keen = SPECIES[c.species].watch * (has(c, 'sharpeyes') ? 1.5 : 1);
  if (miracle) {
    if (!SOLO.has(miracle) && watchMiracle(c.mind, miracle, keen)) w.emit('creatureLearned', { m: miracle });
    return;
  }
  if (actionId && observe(c.mind, actionId, keen)) w.emit('noticed', { id: actionId });
}

// Food (or worse) placed right in front of it.
export function feedCreature(w, e) {
  const c = w.s.creature;
  if (!c || c.anim === 'sleep') return false;
  const d = dist2(c.x, c.z, e.x, e.z),
    arm = 2.2 + bulk(c) * 1.1;
  if (d > arm) {
    // set down a little way off: it comes over for food
    if (e.kind !== 'food' || d > arm + 8 || c.hold || c.hunger < 0.2) return false;
    c.order = null;
    c.plan = plan(
      'eat_food',
      [
        { do: 'anim', name: 'look', t: 0.9 },
        { do: 'goto', tid: e.id, near: 0.7 + c.size * 0.55 },
        { do: 'grab', tid: e.id },
        { do: 'anim', name: 'eat', t: 1.6 },
        { do: 'eat', fill: 0.5 },
      ],
      { why: 'you offered it' },
    );
    return true;
  }
  const id = e.edible
    ? 'eat_food'
    : { food: 'eat_food', tree: 'eat_tree', woollop: 'eat_woollop', folk: 'eat_folk' }[e.kind];
  if (!id || (id !== 'eat_food' && c.hunger < 0.3)) return false;
  if (id === 'eat_folk' && (c.mind.act.eat_folk || 0) + only(c.mind, id, tagsNow(w, c, id)) < -0.4) {
    w.toast(`${c.name} looks at ${e.name} and shakes its head. You taught it better.`, 'good');
    return false;
  }
  dropHeld(w, c);
  c.order = null;
  if (id === 'eat_food') w.s.wishes.fed = true;
  w.emit('fed', { id });
  if (id !== 'eat_food') observe(c.mind, id, 1.6);
  c.affection = clamp(c.affection + 0.08);
  e.mode = 'held';
  c.hold = e.id;
  const tail = [
    { do: 'anim', name: 'eat', t: 1.5 },
    { do: 'eat', fill: 0.5, deed: id === 'eat_food' || id === 'eat_tree' ? undefined : id },
  ];
  c.plan = plan(id, id === 'eat_folk' ? [{ do: 'anim', name: 'inspect', t: 1.8 }, ...tail] : tail, {
    started: true,
    why: 'you offered it',
  });
  return true;
}

// Asleep, it goes over what it has been taught.
function dream(c) {
  const known = Object.keys(ACTIONS)
    .filter((id) => !ACTIONS[id].quiet)
    .map((id) => [id, opinion(c.mind, id)])
    .sort((a, b) => b[1] - a[1]);
  const list = known
      .filter(([, o]) => o > 0.25)
      .slice(0, 3)
      .map(([id]) => `is dreaming about ${ACTIONS[id].say}`),
    [worst, o] = known[known.length - 1];
  if (o < -0.25) list.push(`is having a bad dream about ${ACTIONS[worst].say}`);
  return list.length ? list[Math.floor(c.animT / 9) % list.length] : 'is fast asleep';
}

export function creatureThought(c) {
  if (c.sad > 0) return 'is sorry';
  if (c.anim === 'sleep') return dream(c);
  if (c.order) return c.order.there ? 'is waiting for you' : 'is coming when called';
  if (c.plan) return `is ${c.plan.say || ACTIONS[c.plan.id].doing}`;
  if (c.hunger > 0.8) return 'is very hungry';
  return 'is thinking';
}
