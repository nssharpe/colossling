// Three other hands over the sea. The first turns up on the first island you sail to, whichever that is. Each brings a
// creature of its own and lays claim to a village. Impress that village more than they do, beat their creature twice in
// a tussle, or work out what they really want and make a friend. What they do is only ever theirs: it never touches your
// alignment, never teaches your creature anything, and never takes a village that already believes in you.
import { clamp, dist2, angleTo, dampAngle } from '../util.js';
import { awake } from './titans.js';
import { bulk } from './creature.js';
import { luck, lucky, addWhelk, anyMiracle, giveWhelk, looseWhelks } from './whelks.js';
import { ringSpot, startTussle, whyNoTussle } from './tussle.js';

export const CAP = 72; // the most any village can believe in somebody else
export const RIVALS = {
  groat: {
    name: 'Groat',
    pet: 'Dumpling',
    species: 'kettleback',
    align: -0.15,
    title: 'Everything has a price',
    arrive: 'A hand made of old buttons has clattered down over {v}. Groat is buying believers.',
    hint: 'Groat has paid for everything it ever owned. Nobody has ever just given it something.',
    acts: [
      'Groat pays {v} to cheer.',
      'Groat hands out buttons in {v}. Everybody takes two.',
      'Groat puts up a sign in {v}: BELIEVE NOW, PAY LATER.',
    ],
    friend:
      'Groat turns your presents over and over, looking for the price. There isn’t one. It gives {v} back for nothing, and has to sit down.',
    bested:
      'Groat has run out of villages to buy. “Fair’s fair,” it says, and slides you a whelk. It’s staying on a while, to see how you do it for nothing.',
    beaten: 'Groat counts its losses twice, picks up its buttons and leaves. It has dropped a few things.',
    things: { food: 30, tree: 24, rock: 20, wood: 24, whelk: 50, ball: 16 },
    likes: { bounty: 24, flock: 20 },
    company: 0,
  },
  thistle: {
    name: 'Madam Thistledrift',
    pet: 'Perpetua',
    species: 'drowsel',
    align: 0.2,
    title: 'Please hold your applause. No, don’t',
    arrive:
      'Lace, thistledown and a great deal of sighing. Madam Thistledrift is performing in {v}, whether they like it or not.',
    hint: 'Madam Thistledrift has never once been clapped. A dance, or anything pretty in the air, would mean the world to her.',
    acts: [
      'Madam Thistledrift fills {v} with thistledown. Several people sneeze.',
      'Madam Thistledrift bows to {v}. It takes some time.',
      'Madam Thistledrift is doing her second encore in {v}. Nobody asked for the first.',
    ],
    friend: 'Madam Thistledrift has dropped her fan. “For me?” she says, very quietly, and takes her name off {v}.',
    bested:
      'Madam Thistledrift gives you the smallest bow she has, and a whelk. She’ll be staying on, purely to criticize.',
    beaten:
      'Madam Thistledrift has never been so insulted, and she has kept a list. She sweeps out, leaving most of her props behind.',
    things: { whelk: 26 },
    likes: { lantern: 22, bubble: 22, grove: 18, dawn: 28, frost: 12, flock: 18, mend: 12, rain: 10 },
    dance: 34,
    company: 0,
  },
  nobody: {
    name: 'Old Nobody',
    pet: 'Hark',
    species: 'gloamhare',
    align: -0.05,
    title: 'Don’t mind me',
    arrive:
      'An empty mitten has been hanging over {v} since before anybody looked up. It says it’s nobody. Old Nobody.',
    hint: 'Old Nobody doesn’t want a village so much as somebody to sit with. Keep your hand close by, or throw it the ball.',
    acts: [
      'Old Nobody waves at {v}. After a while, {v} waves back.',
      'Old Nobody has tucked in everyone in {v}, including the ones who were up.',
      'Old Nobody hums to {v}. It’s hard to say when it began.',
    ],
    friend: 'Old Nobody says it had better be going, and then doesn’t. {v} can be yours. It only wanted to stay a bit.',
    bested:
      'Old Nobody says you’re better at this than it ever was, and gives you a whelk. It would like to stay a bit, if that’s all right.',
    beaten: 'Old Nobody says that’s all right, and goes, so quietly that people keep checking whether it has.',
    things: { ball: 34, whelk: 22, food: 14 },
    likes: { slumber: 22, lantern: 22, ward: 16 },
    dance: 20,
    company: 1.5,
  },
};
const ORDER = Object.keys(RIVALS);
const say = (w, text, v) => text.replaceAll('{v}', v?.name || 'the island');
const quiet = (w) => !!(w.s.tussle || w.s.trial || awake(w.s.titan) || w.s.peril?.on);

// Who's next, by how many you have met already. After all three they come round again: friends to help, the others better at it.
export function makeRival(w) {
  if (w.s.isle === 'home') return null;
  const n = Object.values(w.s.atlas).filter((p) => p?.rival).length,
    id = ORDER[n % ORDER.length],
    past = w.s.rivals?.[id]?.st;
  return {
    id,
    st: 'away',
    t: 75,
    n: 0,
    skill: clamp(1 + (n >= 2 ? 1 : 0) + Math.floor(n / 3), 1, 3),
    fond: 0,
    wins: 0,
    vid: null,
    had: {},
    x: 0,
    z: 0,
    ry: 0,
    done: past === 'friend' ? 'friend' : null,
    again: !!past,
    c: { x: 0, z: 0, ry: 0, anim: 'idle', animT: 0, move: 0 },
  };
}
export const rivalHere = (w) => {
  const R = w.s.rival;
  return R && R.st !== 'away' && R.st !== 'gone' ? R : null;
};
export const claimed = (w) => {
  const R = w.s.rival;
  return (R && R.vid && w.s.villages.find((v) => v.id === R.vid)) || null;
};

function claim(w, R) {
  const old = claimed(w);
  if (old) old.rival = 0;
  R.vid = null;
  if (R.done) return null;
  const v = w.s.villages.filter((o) => !o.faithful && o.pop > 0).sort((a, b) => a.love + a.fear - b.love - b.fear)[0];
  if (!v) return null;
  R.vid = v.id;
  v.rival = 24;
  return v;
}
// Its hand hangs beside the village it's after, or by the Spire if it's only visiting.
function perch(w, R) {
  const v = claimed(w) || (R.done === 'friend' ? w.s.villages[R.n % w.s.villages.length] : null),
    S = w.isle.spire,
    at = v || S,
    a = angleTo(at.x, at.z, v ? S.x : w.s.villages[0].x, v ? S.z : w.s.villages[0].z) + 0.7,
    r = v ? 15 : 16;
  const p = ringSpot(w, at.x + Math.sin(a) * r, at.z + Math.cos(a) * r, 5);
  R.gx = p.x;
  R.gz = p.z;
}

export function stepRival(w, dt) {
  const s = w.s,
    R = s.rival;
  if (!R || !s.creature || R.st === 'gone') return;
  const D = RIVALS[R.id],
    c = R.c;
  if (R.st === 'away') {
    if (quiet(w)) return;
    R.t -= dt;
    if (R.t > 0) return;
    const v = claim(w, R);
    perch(w, R);
    R.x = R.gx;
    R.z = R.gz;
    const p = ringSpot(w, R.x + 5, R.z + 5, 4);
    Object.assign(c, { x: p.x, z: p.z });
    R.st = 'here';
    R.t = 20;
    R.came = s.t;
    w.fx('dust', c.x, c.z, { big: true });
    w.emit('sfx', { name: 'call', x: R.x, z: R.z });
    w.emit('rival', { st: 'arrive', id: R.id, again: R.again, done: R.done, text: v ? say(w, D.arrive, v) : null });
    return;
  }
  if (R.st === 'leave') {
    R.t -= dt;
    if (R.t <= 0) R.st = 'gone';
    return;
  }
  for (const k in R.had) {
    R.had[k] -= dt / 40;
    if (R.had[k] <= 0) delete R.had[k];
  }
  c.animT += dt;
  c.move = 0;
  R.ry += dt * 0.2;
  if (s.tussle) return; // tussle.js has its creature for now
  if (R.owed !== undefined) rivalTussle(w, R.owed, { ...c }); // the game was closed between the last blow and the handshake
  const v = claimed(w);
  if (R.vid && (!v || v.faithful)) {
    if (v) v.rival = 0;
    const next = claim(w, R);
    perch(w, R);
    if (next) w.emit('rival', { st: 'lost', id: R.id, v: v?.name, next: next.name });
    else best(w, R);
  }
  R.x += (R.gx - R.x) * Math.min(1, dt * 0.9);
  R.z += (R.gz - R.z) * Math.min(1, dt * 0.9);
  stepPet(w, R, dt);
  if (!R.done && D.company && dist2(w.hand.x, w.hand.z, R.x, R.z) < 11 && !w.hand.hold && !w.hand.charge)
    warm(w, R, D.company * dt, 'company');
  if (quiet(w)) return;
  R.t -= dt;
  if (R.t > 0) return;
  R.t = 27 + luck(w) * 8;
  R.n++;
  if (R.done === 'friend') return help(w, R);
  if (!v) return;
  // It has its own small powers. They only ever move what people think of it.
  v.rival = Math.min(CAP, (v.rival || 0) + 5 + R.skill);
  R.act = s.t;
  v.stir = { t: 3.5, x: R.x, z: R.z, scared: false };
  if (R.id === 'groat') v.food += 2;
  c.anim = 'dance';
  c.animT = 0;
  w.emit('sfx', { name: 'miracle', x: R.x, z: R.z });
  w.emit('rival', { st: 'act', id: R.id, x: v.x, z: v.z, text: say(w, D.acts[R.n % D.acts.length], v), n: R.n });
  if (R.n === 3 && !whyNoTussle(w)) w.emit('rival', { st: 'dare', id: R.id });
}
function stepPet(w, R, dt) {
  const c = R.c;
  if (c.anim === 'dance' && c.animT < 4) return;
  const d = dist2(c.x, c.z, R.x, R.z);
  if (!(c.tx !== undefined) || c.wait <= 0) {
    const a = luck(w) * 6.28,
      r = 4 + luck(w) * 5,
      x = R.gx + Math.cos(a) * r,
      z = R.gz + Math.sin(a) * r;
    c.wait = 5 + luck(w) * 7;
    if (w.h(x, z) > 0.8 && !w.nearest(w.s.buildings, x, z, undefined, 4)) {
      c.tx = x;
      c.tz = z;
    } else {
      c.tx = c.x;
      c.tz = c.z;
    }
  }
  const go = dist2(c.x, c.z, c.tx, c.tz);
  if (go > 0.6) {
    const a = angleTo(c.x, c.z, c.tx, c.tz),
      sp = Math.min(go, (d > 25 ? 7 : 3.4) * dt);
    c.ry = dampAngle(c.ry, a, 4, dt);
    c.x += Math.sin(a) * sp;
    c.z += Math.cos(a) * sp;
    c.move = 3.4;
    if (c.anim !== 'walk') {
      c.anim = 'walk';
      c.animT = 0;
    }
  } else {
    c.wait -= dt;
    if (c.anim !== 'idle') {
      c.anim = 'idle';
      c.animT = 0;
    }
    const o = w.s.creature;
    if (dist2(o.x, o.z, c.x, c.z) < 16) c.ry = dampAngle(c.ry, angleTo(c.x, c.z, o.x, o.z), 3, dt);
  }
}

// ---- making friends ------------------------------------------------------------------------------
// The same kindness twice in a row counts for less.
function warm(w, R, n, how) {
  if (R.done || R.st !== 'here') return false;
  if (how !== 'company') {
    n /= 1 + (R.had[how] || 0);
    R.had[how] = (R.had[how] || 0) + 1;
  }
  R.fond = clamp(R.fond + n, 0, 100);
  if (how !== 'company') {
    const y = w.h(R.x, R.z) + 5;
    w.fx(n > 0 ? 'hearts' : 'cross', R.x, R.z, { y });
    w.emit('rival', { st: n > 0 ? 'warmer' : 'colder', id: R.id, how, fond: R.fond });
  }
  if (R.fond >= 100) settle(w, R, 'friend');
  return true;
}
// Something was let go right beside it. Presents have to be put there on purpose.
export function rivalGets(w, e) {
  const R = rivalHere(w),
    D = R && RIVALS[R.id];
  if (
    !R ||
    R.done ||
    (e.by === 'god' ? !e.gift : !e.was) ||
    e.item ||
    e.trial ||
    e.fixture ||
    !D.things[e.kind] ||
    dist2(e.x, e.z, R.x, R.z) > 6.5
  )
    return false;
  if (e.kind === 'ball') {
    warm(w, R, D.things.ball, 'ball');
    Object.assign(e, { mode: 'fly', vx: (w.hand.x - e.x) * 0.7, vz: (w.hand.z - e.z) * 0.7, vy: 9, by: null });
    return true;
  } // it throws it back
  w.remove(e);
  warm(w, R, D.things[e.kind], e.kind);
  return true;
}
export function rivalFeels(w, who, m, x, z) {
  const R = rivalHere(w);
  if (!R || R.done || dist2(x, z, R.x, R.z) > 15) return;
  const n = RIVALS[R.id].likes[m];
  if (n) warm(w, R, n, m);
  else if (['fireball', 'lightning', 'quake', 'skyfall'].includes(m)) warm(w, R, -12, m);
}
export function rivalHears(w, who, type, x, z) {
  const R = rivalHere(w);
  if (!R || R.done || who !== 'creature') return;
  const D = RIVALS[R.id];
  if (type === 'dance' && D.dance && dist2(x, z, R.x, R.z) < 32) warm(w, R, D.dance, 'dance');
  if (type === 'help_up' && w.s.tussle?.by === 'rival') warm(w, R, 34, 'help_up');
  if (type === 'gloat' && w.s.tussle?.by === 'rival') warm(w, R, -15, 'gloat');
}

function settle(w, R, how) {
  const v = claimed(w),
    D = RIVALS[R.id];
  if (v) {
    if (how === 'friend') v.love = Math.min(100 - v.fear, v.love + 12);
    v.rival = 0;
  }
  R.vid = null;
  R.done = how;
  (w.s.rivals ||= {})[R.id] = { st: how, isle: w.s.isle, day: 1 + Math.floor(w.s.t / 360) };
  if (how === 'friend') {
    R.t = 30;
    w.deed('god', 'make_friend', R.x, R.z);
    giveWhelk(w);
  } else {
    R.st = 'leave';
    R.t = 4;
    for (let i = 0; i < 2; i++) {
      const a = i * 3 + 0.5;
      addWhelk(w, anyMiracle(w), R.x + Math.cos(a) * 3, R.z + Math.sin(a) * 3);
    }
    w.deed('creature', 'see_off', R.x, R.z);
  }
  w.emit('rival', { st: how, id: R.id, text: say(w, D[how], v) });
}
// It has lost every village it wanted, fairly. That settles it, but it stays: you can still make a friend of it, or tussle.
function best(w, R) {
  const all = (w.s.rivals ||= {});
  if (!all[R.id]) {
    all[R.id] = { st: 'bested', isle: w.s.isle, day: 1 + Math.floor(w.s.t / 360) };
    giveWhelk(w);
  }
  w.emit('rival', { st: 'bested', id: R.id, text: say(w, RIVALS[R.id].bested, null) });
}
function help(w, R) {
  const v = w.s.villages[R.n % w.s.villages.length];
  perch(w, R);
  v.food += 5;
  v.wood += 3;
  w.fx('gotFood', v.x, v.z, { n: 5 });
  if (R.n % 9 === 8 && looseWhelks(w).length < 2) {
    const e = addWhelk(w, anyMiracle(w), R.x + 2, R.z + 2);
    w.emit('whelk', { st: 'present', m: e.m, from: RIVALS[R.id].name });
  }
}

// ---- tussles -------------------------------------------------------------------------------------
export function challenge(w) {
  const R = rivalHere(w);
  if (!R || R.st !== 'here') return null;
  const D = RIVALS[R.id],
    c = w.s.creature;
  return startTussle(
    w,
    {
      name: D.pet,
      species: D.species,
      size: bulk(c) * (0.92 + 0.06 * R.skill),
      align: D.align,
      skill: R.skill,
      x: R.c.x,
      z: R.c.z,
      ry: R.c.ry,
    },
    'rival',
  );
}
export function rivalTussle(w, won, foe) {
  const R = rivalHere(w);
  if (!R) return;
  delete R.owed;
  Object.assign(R.c, { x: foe.x, z: foe.z, ry: foe.ry, anim: 'idle', animT: 0, tx: undefined, wait: 0 });
  if (won === null || R.done) return;
  const v = claimed(w);
  if (won) {
    R.wins++;
    if (v) v.rival = Math.max(0, v.rival - 30);
  } // losing costs nothing
  if (won && R.wins >= 2) settle(w, R, R.fond >= 60 ? 'friend' : 'beaten');
  else w.emit('rival', { st: won ? 'outdone' : 'smug', id: R.id, wins: R.wins }); // if it already likes you, that's a friend made
}

export function tidyRivals(s) {
  const num = (v, d = 0) => (Number.isFinite(v) ? v : d),
    here = [s, ...Object.values(s.atlas || {})];
  s.rivals = Object.fromEntries(
    Object.entries(s.rivals && typeof s.rivals === 'object' ? s.rivals : {})
      .filter(([id, r]) => Object.hasOwn(RIVALS, id) && ['friend', 'beaten', 'bested'].includes(r?.st))
      .map(([id, r]) => [id, { st: r.st, isle: String(r.isle), day: num(r.day, 1) }]),
  );
  for (const p of here) {
    const R = p.rival;
    if (
      R &&
      !(
        Object.hasOwn(RIVALS, R.id) &&
        ['away', 'here', 'leave', 'gone'].includes(R.st) &&
        [R.x, R.z, R.t, R.c?.x, R.c?.z].every(Number.isFinite) &&
        (R.st === 'away' || (Number.isFinite(R.gx) && Number.isFinite(R.gz)))
      )
    )
      p.rival = null;
    else if (R) {
      R.fond = clamp(num(R.fond), 0, 100);
      R.skill = clamp(Math.round(num(R.skill, 1)), 1, 3);
      R.wins = num(R.wins);
      if (typeof R.owed !== 'boolean') delete R.owed;
      for (const k of ['x', 'z', 'gx', 'gz']) if (R[k] !== undefined) R[k] = clamp(num(R[k]), -120, 120);
      for (const k of ['x', 'z']) R.c[k] = clamp(R.c[k], -120, 120);
      R.n = Math.max(0, Math.floor(num(R.n)));
      R.ry = num(R.ry);
      R.had = {};
      R.done = ['friend', 'beaten'].includes(R.done) ? R.done : null;
      R.vid = (p.villages || []).some((v) => v.id === R.vid) ? R.vid : null;
      R.c = { x: R.c.x, z: R.c.z, ry: num(R.c.ry), anim: 'idle', animT: 0, move: 0 };
    }
    for (const v of Array.isArray(p.villages) ? p.villages : [])
      if (v.rival !== undefined) v.rival = p.rival?.vid === v.id ? clamp(num(v.rival), 0, CAP) : 0;
  }
}
export { lucky };
