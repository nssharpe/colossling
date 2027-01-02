// A player who can finish any letter, using only what a player can do: lifting, throwing, casting, calling, going small.
import { World } from '../../js/sim/world.js';
import { ISLES } from '../../js/sim/isles.js';
import { MIRACLES } from '../../js/sim/miracles.js';
import { LETTERS, openLetter } from '../../js/sim/letters.js';
import { callCreature, makePlan } from '../../js/sim/creature.js';
import { paint, paints, placeBall, theBall } from '../../js/sim/play.js';
import { shrink, growBack, getOn, humTo, startHide, bellow } from '../../js/sim/small.js';
import { TOWN, whyNot, build } from '../../js/sim/town.js';
import { TELLS, call } from '../../js/sim/tussle.js';

export const clone = (o) => JSON.parse(JSON.stringify(o)),
  ISLANDS = Object.keys(ISLES);
export const run = (w, secs, until, each) => {
  for (let i = 0; i < secs * 20; i++) {
    each?.();
    w.step(1 / 20);
    if (until?.()) return true;
  }
  return !until;
};
function win(w) {
  const s = w.s;
  for (const v of s.villages) Object.assign(v, { faithful: true, love: 80, pop: Math.max(v.pop, 14) });
  if (s.titan) s.titan.done = 'happy';
  s.won = { t: s.t, god: 0, creature: 0, seen: true };
}
// Every island won, no story told, and a creature that's been about a bit.
export const finished = (() => {
  let w = World.create({ seed: 11, species: 'brambuck', name: 'Moss' });
  while (w.s.egg) w.rubEgg(0.5);
  w.s.wishes.lesson = 7;
  for (const m in MIRACLES) w.s.god.skills[m] = true;
  Object.assign(w.s.creature, { size: 4, energy: 1, hunger: 0.1 });
  win(w);
  for (const id of ISLANDS.slice(1)) {
    w = w.sail(id);
    win(w);
  }
  w.s.god.align = 0;
  return JSON.stringify(w.save());
})();
// That game, with one story told and its letter open, on the island it came from.
const there = {};
export function withLetter(id, past) {
  const L = LETTERS[id];
  there[L.isle] ||= JSON.stringify(
    (L.isle === 'home' ? World.load(JSON.parse(finished)).sail('ember') : World.load(JSON.parse(finished)))
      .sail(L.isle)
      .save(),
  );
  const s = JSON.parse(there[L.isle]);
  s.wishes.done[L.after] = { good: past === 'kind' ? 1 : -1, t: 9 };
  s.post = { wait: 99, done: {} };
  const w = World.load(s);
  w.heard = [];
  w.on('letter', (e) => w.heard.push(e));
  openLetter(w, id);
  calm(w);
  w.step(0.05);
  return w;
}
// Nothing else going on: this is about the letter.
function calm(w) {
  Object.assign(w.s.creature, { hunger: 0.05, energy: 1, anger: 0 });
  w.s.wishes.gap = 1e6;
  if (w.s.peril) w.s.peril.next = 1e6;
}
const hand = (w, x, z, dt = 0) => w.moveHand(x, Math.max(0, w.h(x, z)) + 5, z, dt);
export function lift(w, e, x, z, { fling = 0 } = {}) {
  hand(w, e.x, e.z);
  w.hand.vx = w.hand.vy = w.hand.vz = 0;
  e.mode = 'held';
  Object.assign(w.hand, { hold: e.id, far: 0, fromX: e.x, fromZ: e.z });
  const a = { x: e.x, z: e.z };
  for (let i = 1; i <= 20; i++) {
    hand(w, a.x + ((x - a.x) * i) / 20, a.z + ((z - a.z) * i) / 20);
    w.step(1 / 20);
  }
  w.hand.far = 40;
  Object.assign(w.hand, { vx: fling, vy: 0, vz: 0 });
  w.release();
  w.hand.vx = 0;
  run(w, 2.5);
}
const go = (w, x, z) => Object.assign(w.s.creature, { x, z, y: w.h(x, z), plan: null, order: null });
// Gets the creature to do one thing, as if it had thought of it.
function act(w, id, v, at) {
  const c = w.s.creature;
  for (let k = 0; k < 8; k++) {
    go(w, at.x + 6 + k, at.z + 4);
    c.hunger = 0.05;
    c.energy = 1;
    c.plan = makePlan(w, c, id, v);
    if (c.plan && run(w, 25, () => !w.s.post.open || !c.plan)) return;
    w.step(0.05);
  }
}
const TO_DO = { dance: 'dance', scare: 'scare' };

// Does what one way asks for. `st` is that way's own record.
const DO = {
  heavy(w, way, st) {
    const b = w.get(st.id);
    hand(w, b.x, b.z);
    w.cast('god', 'fireball', b.x, b.z);
    run(w, 5);
  },
  carry(w, way, st, v, d) {
    for (let k = 0; k < 9 && w.s.post.open?.d === d; k++) {
      const e = st.ids.map((id) => w.get(id)).find((o) => o && !o.brought);
      if (!e) return;
      const a = k * 2.1;
      lift(w, e, st.to.x + Math.cos(a) * 3, st.to.z + Math.sin(a) * 3);
    }
  },
  deed(w, way, st, v) {
    const own = way.by !== 'god' && way.act.find((a) => TO_DO[a]);
    if (own) return act(w, TO_DO[own], v, st);
    const f = w.s.folk.find((o) => o.vid === v.id && o.mode === 'walk');
    hand(w, f.x, f.z);
    f.mode = 'held';
    w.hand.hold = f.id;
    w.hand.vx = 30;
    w.release();
    w.hand.vx = 0;
    run(w, 1);
  },
  cast(w, way, st) {
    for (let k = 0; k < (way.n || 1); k++) {
      const m = way.m[0];
      hand(w, st.x, st.z);
      w.cast('god', m, st.x, st.z);
      run(w, 5, () => !w.s.post.open);
    }
  },
  dark(w, way, st) {
    DO.cast(w, way, st);
    if (!w.s.post.open) throw Error('it worked in daylight');
    dusk(w);
    DO.cast(w, way, st);
  },
  go(w, way, st) {
    if (way.night) dusk(w);
    run(
      w,
      way.wait + 3,
      () => !w.s.post.open,
      () => go(w, st.x, st.z),
    );
  },
  wears(w, way, st) {
    run(w, way.wait + 3, null, () => go(w, st.x, st.z));
    if (st.n > 0) throw Error('it had nothing on');
    paint(w, paints(w.s)[0], 2);
    const d = w.s.post.open.d,
      step = d.step;
    run(
      w,
      way.wait + 3,
      () => !w.s.post.open || d.step !== step,
      () => go(w, st.x, st.z),
    );
  },
  tempt(w, way, st) {
    run(
      w,
      way.wait + 3,
      () => !w.s.post.open,
      () => {
        go(w, st.x + 6, st.z);
        w.s.creature.hunger = 0.05;
      },
    );
  },
  ate(w, way, st, v, d) {
    const e = w.s.things.find((t) => t.look === way.look),
      c = w.s.creature;
    for (let k = 0; k < 4 && w.s.post.open; k++) {
      go(w, e.x + 5, e.z);
      c.hunger = 0.8;
      c.plan = makePlan(w, c, 'eat_food', v);
      run(w, 20, () => !w.s.post.open || !c.plan);
    }
  },
  sunk(w, way, st, v) {
    toSea(
      w,
      w.s.things.find((t) => t.look === way.look),
    );
  },
  toss(w, way, st) {
    lift(w, w.get(st.ids[0]), st.to.x, st.to.z);
  },
  small(w, way, st) {
    const c = w.s.creature;
    for (const p of st.spots) {
      if (!way.ride) {
        go(w, p.x + 40, p.z + 20);
        if (!w.small) shrink(w, p.x + 2, p.z);
        Object.assign(w.small, { x: p.x + 2, z: p.z, y: w.h(p.x + 2, p.z) });
      } else if (!w.small) {
        go(w, p.x - 30 * Math.sign(p.x || 1), p.z);
        c.anim = 'idle';
        shrink(w, c.x + 5, c.z);
        Object.assign(w.small, { x: c.x + 5, z: c.z });
        if (!getOn(w)) throw Error('couldn’t climb on');
      }
      const n = st.i;
      run(
        w,
        60,
        () => !w.s.post.open || st.i > n,
        () => {
          const m = w.small,
            dx = p.x - m.x,
            dz = p.z - m.z,
            k = Math.hypot(dx, dz);
          m.go = k > (way.ride ? 3 : 0.7) ? { x: dx / k, z: dz / k, run: k > 8 } : { x: 0, z: 0 };
          c.hunger = 0.05;
          c.energy = 1;
        },
      );
    }
    growBack(w);
  },
  hide(w, way, st, v) {
    shrink(w, v.x, v.z);
    const G = startHide(w, v.id);
    if (!G) throw Error(`nowhere to hide in ${v.id}`);
    run(w, 5);
    for (let k = 0; k < 400 && !G.done; k++) {
      const o = G.kids.find((q) => !q.found) || w.s.creature;
      Object.assign(w.small, { x: o.x + 1, z: o.z, y: o.y });
      run(w, 0.3);
    }
    run(w, 0.5);
  },
  roar(w, way, st) {
    go(w, st.x, st.z);
    w.s.creature.anim = 'idle';
    shrink(w, st.x + 5, st.z);
    Object.assign(w.small, { x: st.x + 5, z: st.z });
    getOn(w);
    bellow(w);
    run(w, 1, () => !w.s.post.open);
  },
  hum(w, way, st) {
    go(w, st.x + 8, st.z);
    w.s.creature.anim = 'idle';
    shrink(w, st.x, st.z);
    Object.assign(w.small, { x: w.s.creature.x + 5, z: w.s.creature.z });
    if (humTo(w)) throw Error(humTo(w));
    run(w, 30, () => !w.s.post.open);
  },
  ball(w, way, st) {
    placeBall(w);
    for (let k = 0; k < 12 && w.s.post.open; k++) {
      const b = theBall(w);
      w.s.creature.hold = null;
      lift(w, b, st.x - 9, st.z, { fling: 20 });
    }
  },
  whelk(w, way, st, v, d) {
    const first = d.st.find((o) => o.ids);
    lift(w, w.get(first.ids[0]), st.x, st.z);
    run(w, 1);
  },
  build(w, way, st, v) {
    Object.assign(v, { wood: 200, pop: 30 });
    const k = Object.keys(TOWN).find((q) => !whyNot(w, v, q));
    if (!k || !build(w, v.id, k)) throw Error('nothing to build');
    run(w, 200, () => !w.s.post.open);
  },
  give(w, way, st, v) {
    const s = w.storeOf(v.id);
    for (let k = 0; k < 30 && w.s.post.open; k++) {
      const t = w.addThing('tree', s.x + 30, s.z, { size: 1, type: 0, hp: 1 });
      lift(w, t, s.x + 3, s.z + 2);
    }
  },
  haul(w, way, st) {
    for (let k = 0; k < 3 && w.s.post.open; k++) {
      hand(w, st.x, st.z);
      w.cast('god', 'bounty', st.x, st.z);
      run(w, 5, () => !w.s.post.open);
    }
  },
  unseen(w, way, st, v) {
    hand(w, st.x, st.z);
    act(w, 'dance', v, st);
    if (!w.s.post.open) throw Error('it counted while you were watching');
    hand(w, -st.x, -st.z);
    act(w, 'dance', v, st);
  },
  still(w, way, st) {
    hand(w, st.x, st.z);
    run(w, 30);
    w.cast('god', 'gust', st.x + 3, st.z);
    run(w, way.wait - 5);
    if (!w.s.post.open) throw Error('it doesn’t mind being fidgeted at');
    run(w, 10, () => !w.s.post.open);
  },
  sorts(w, way, st, v) {
    for (const m of way.moral > 0 ? ['mend', 'mend', 'rain', 'ward'] : ['lightning', 'quake', 'gust']) {
      const f = w.s.folk.find((o) => o.vid === v.id && o.mode === 'walk') || v,
        at = m === 'gust' ? f : way.moral > 0 ? v : f;
      hand(w, at.x, at.z);
      w.cast('god', m, at.x, at.z);
      run(w, 6, () => !w.s.post.open);
      if (!w.s.post.open) return;
    }
    act(w, way.moral > 0 ? 'dance' : 'scare', v, v);
  },
  gather(w, way, st) {
    for (let k = 0; k < 12 && w.s.post.open; k++) {
      const t = w.nearest(
        w.s.things,
        st.x,
        st.z,
        (o) => o.kind === 'tree' && o.mode === 'rest' && Math.hypot(o.x - st.x, o.z - st.z) > way.r + 2,
      );
      lift(w, t, st.x + Math.cos(k * 1.3) * 5, st.z + Math.sin(k * 1.3) * 5);
    }
  },
  bout(w, way, st, v, d) {
    const o = d.st[way.of || 0];
    go(w, o.x + 5, o.z);
    for (let k = 0; k < 5 && w.s.post.open; k++)
      run(
        w,
        120,
        () => !w.s.post.open,
        () => {
          const T = w.s.tussle;
          if (!T) return go(w, o.x + 5, o.z);
          if (T.st !== 'tell' || T.fake || T.call) return;
          const best = TELLS[T.tell].best;
          call(w, way.won ? best : ['dodge', 'brace', 'shove'].find((q) => q !== best));
        },
      );
  },
  tune(w) {
    w.s.tune = [0, 2, 4, 1, 3].map((n) => [n, 2]);
    run(w, 0.2);
  },
};
function toSea(w, e) {
  const a = Math.atan2(e.z, e.x);
  for (let r = 30; r < 140; r += 3) {
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (Math.hypot(x - e.x, z - e.z) > 4 && w.h(x, z) < -1.5) return lift(w, e, x, z);
  }
}
function dusk(w) {
  for (let i = 0; i < 400 && !w.night; i++) w.s.sun = (w.s.sun || 0) + 2;
}
// Every way this version of a letter can end, as [step, way].
export const endings = (id, past) => {
  const T = LETTERS[id][past];
  return (T.steps || [T]).flatMap((S, s) => S.ways.flatMap((way, i) => (way.end === undefined ? [] : [[s, i]])));
};
// Plays it through to one of those endings.
export function answer(w, id, past, [step, i]) {
  const T = LETTERS[id][past],
    steps = T.steps || [T];
  for (let guard = 0; guard < 4 && w.s.post.open; guard++) {
    w.s.post.open.read = true; // nobody can answer a letter they haven't read
    const d = w.s.post.open.d,
      at = d.step,
      k = at === step ? i : steps[at].ways.findIndex((o) => o.end === undefined),
      way = steps[at].ways[k];
    calm(w);
    // It doesn't count as answering if your creature just happens to be there, so it's called over, as the letter says.
    if (['go', 'wears', 'tempt', 'bout', 'ate'].includes(way.do)) {
      const to = d.st.find((o) => Number.isFinite(o.x)) || w.s.creature;
      callCreature(w, to.x, to.z);
      w.step(0.05);
      w.s.creature.order = null;
    }
    DO[way.do](
      w,
      way,
      d.st[k],
      w.s.villages.find((v) => v.id === LETTERS[id].vid),
      d,
    );
    if (w.s.post.open) w.step(0.05);
  }
}
