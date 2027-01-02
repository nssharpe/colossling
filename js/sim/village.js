// Villages and the people in them: jobs, food, homes, sleep, fright and wonder.
import { clamp, dist2, angleTo, dampAngle } from '../util.js';
import { VILLAGE } from './isles.js';
import { belief, FAITH } from './world.js';
import { PERILS } from './perils.js';
import { has } from './growth.js';
import { nearDoor } from './play.js';

const NAMES = (
  'Anouk Bram Calla Dov Esme Fenn Greta Hollis Ines Juno Kit Lark Mirek Nola Otis Pia Quill Rosa Soren Tamsin Umar Vesna Wren Ximena Yusuf Zola ' +
  'Ada Bao Cleo Dimitri Elio Farah Gideon Hana Ivo Jae Kofi Leni Mateo Nadia Oona Paz Ravi Sunniva Tariq Uma Vikram Willa Yara Zeke Amara Bodhi Celeste Dario'
).split(' ');
const HOME_SIZE = 4;

export const villageOf = (w, vid) => w.s.villages.find((v) => v.id === vid);

export function makeVillage(w, id, pop, { love = 0, fear = 0, faithful = false } = {}) {
  const site = VILLAGE[id],
    r = w.rand;
  const v = {
    id,
    name: site.name,
    x: site.x,
    z: site.z,
    love,
    fear,
    faithful,
    seen: {},
    food: pop * 3.2,
    wood: 14,
    pop,
    births: 40,
    want: null,
    stir: null,
  };
  w.s.villages.push(v);
  const put = (kind, x, z, extra = {}) =>
    w.add(w.s.buildings, {
      kind,
      vid: id,
      x,
      z,
      y: w.h(x, z),
      ry: angleTo(x, z, v.x, v.z),
      hp: 1,
      progress: 1,
      burn: 0,
      ...extra,
    });
  put('store', v.x, v.z - 1);
  const homes = Math.ceil(pop / HOME_SIZE);
  for (let i = 0; i < homes; i++) {
    const p = houseSlot(v, i);
    put('house', p.x, p.z, { slot: i });
  }
  for (let i = 0; i < 3; i++) {
    const a = 0.6 + i * 0.62;
    const x = v.x + Math.cos(a) * 15.5,
      z = v.z + Math.sin(a) * 13.5;
    w.add(w.s.fields, { vid: id, x, z, y: w.h(x, z), ry: -a, growth: 0.25 + r() * 0.6, wet: 0.4 });
  }
  for (let i = 0; i < pop; i++) newFolk(w, v, i > pop - 3);
}
function houseSlot(v, i) {
  const a = 2.35 + (i % 9) * 0.5,
    r = 9 + Math.floor(i / 9) * 5.2 + (i % 2) * 2.4;
  return { x: v.x + Math.cos(a) * r, z: v.z + Math.sin(a) * r };
}

export function newFolk(w, v, child = false) {
  const r = w.rand,
    a = r() * 6.28,
    d = 3 + r() * 6;
  const x = v.x + Math.cos(a) * d,
    z = v.z + Math.sin(a) * d;
  return w.add(w.s.folk, {
    kind: 'folk',
    vid: v.id,
    name: r.pick(NAMES),
    look: Math.floor(r() * 1000),
    child,
    age: 0,
    x,
    z,
    y: w.h(x, z),
    ry: a,
    vx: 0,
    vy: 0,
    vz: 0,
    mode: 'walk',
    st: null,
    tt: 0,
    job: null,
    carry: null,
    hunger: r() * 0.5,
    hp: 1,
    move: 0,
  });
}

export function stepVillages(w, dt) {
  const s = w.s;
  w.slow = s.peril?.on ? (PERILS[w.isle.hazard].slow ?? 1) : 1;
  if (s.t > (w.wellT || 0)) {
    w.wellT = s.t + 3;
    w.wells = new Set(s.villages.filter((v) => w.town(v, 'well')).map((v) => v.id));
  }
  for (const f of s.fields) {
    f.wet = Math.max(w.wells.has(f.vid) ? 0.45 : 0, f.wet - dt / 260);
    if (!w.night) f.growth = Math.min(1, f.growth + dt * (0.0014 + f.wet * 0.0014));
  }
  for (const v of s.villages) stepVillage(w, v, dt);
  for (const f of s.folk)
    if (!f.gone && f.mode !== 'fly' && f.mode !== 'held' && f.mode !== 'float') stepFolk(w, f, dt);
}

// A village that believes in you, with plenty put by, won't watch your creature starve: somebody walks out with a basket.
function feedCreature(w, v, folk) {
  const c = w.s.creature;
  if (!c || c.hunger < 0.85 || c.align < -0.6 || !v.faithful || v.food < 60 || w.night || w.s.tussle) return;
  if (w.s.t < (v.basket || 0) || dist2(v.x, v.z, c.x, c.z) > 80 || folk.some((f) => f.st === 'basket')) return;
  if (w.nearest(w.s.things, c.x, c.z, (t) => t.kind === 'food' && t.mode === 'rest', 20)) return;
  const f = w.nearest(
    folk,
    c.x,
    c.z,
    (f) => f.mode === 'walk' && !f.child && !f.lost && !f.swim && !(f.dizzy > 0) && f.st !== 'flee',
  );
  if (!f) return;
  v.basket = w.s.t + 45;
  v.food -= 14;
  setState(f, 'basket', { carry: { k: 'food', n: 14 } });
}
function stepVillage(w, v, dt) {
  const s = w.s;
  v.tick = (v.tick || 0) - dt;
  if (v.stir) {
    v.stir.t -= dt;
    if (v.stir.t <= 0) v.stir = null;
  }
  if (v.tick > 0) return;
  v.tick = 1;
  const folk = s.folk.filter((f) => f.vid === v.id && !f.gone && !f.trial);
  const homes = s.buildings.filter((b) => b.vid === v.id && b.kind === 'house');
  const built = homes.filter((b) => b.progress >= 1).length * HOME_SIZE;
  v.pop = folk.length;
  feedCreature(w, v, folk);
  v.room = built;
  // When woods close in on the houses, people cut them back, one tree at a time, so a village never disappears under them.
  if (v.pop && s.t > (v.axe || 0)) {
    v.axe = s.t + 3;
    const thick = s.things
      .filter(
        (t) =>
          t.kind === 'tree' &&
          t.mode === 'rest' &&
          !t.gone &&
          !t.trial &&
          !(t.burn > 0) &&
          dist2(t.x, t.z, v.x, v.z) < 17,
      )
      .sort((a, b) => dist2(a.x, a.z, v.x, v.z) - dist2(b.x, b.z, v.x, v.z));
    if (thick.length > 8) {
      const t = thick[0];
      w.fx('dust', t.x, t.z);
      w.emit('sfx', { name: 'store', x: t.x, z: t.z });
      v.wood += t.size > 0.5 ? 1 : 0;
      w.remove(t);
    }
  }
  for (const k in v.seen) v.seen[k] = Math.max(0, v.seen[k] - 1 / 130);

  // Belief fades a little when nothing happens.
  const floor = v.faithful ? (has(s.creature, 'sweetheart') ? 60 : 45) : 8;
  if (belief(v) > floor) {
    const k = v.faithful ? 0.006 : 0.012;
    const b = belief(v);
    v.love -= k * (v.love / b);
    v.fear -= k * (v.fear / b);
  }
  if (!v.faithful && v.pop > 0 && belief(v) >= FAITH && belief(v) > (v.rival || 0)) {
    v.faithful = true;
    v.stir = { t: 12, x: v.x, z: v.z, scared: v.fear > v.love };
    w.emit('faithful', v);
  }
  if (v.faithful && belief(v) < 25 && v.id !== 'cocklebay') {
    v.faithful = false;
    w.emit('lostFaith', v);
  }

  // What the village would ask for.
  const hungry = v.food < v.pop * 1.6;
  const needHomes = v.pop + 1 > homes.length * HOME_SIZE;
  v.want = hungry
    ? 'food'
    : (needHomes || homes.some((b) => b.progress < 1)) && v.wood < 16
      ? 'wood'
      : s.buildings.some((b) => b.vid === v.id && b.burn > 0)
        ? 'rain'
        : v.faithful || s.t < (v.wowed ?? -99) + 45
          ? null
          : 'wonder';

  if (needHomes && v.wood >= 16 && homes.every((b) => b.progress >= 1) && homes.length < 18) {
    const used = new Set(homes.map((b) => b.slot));
    let i = 0,
      p = houseSlot(v, 0);
    while (used.has(i) || (i < 30 && nearDoor(w, p.x, p.z, 4.5))) p = houseSlot(v, ++i);
    if (w.h(p.x, p.z) > 0.8) {
      v.wood -= 16;
      w.add(w.s.buildings, {
        kind: 'house',
        vid: v.id,
        x: p.x,
        z: p.z,
        y: w.h(p.x, p.z),
        ry: angleTo(p.x, p.z, v.x, v.z),
        hp: 1,
        progress: 0.04,
        burn: 0,
        slot: i,
      });
    }
  }
  if (v.pop > 0 && v.food > v.pop * 2 && v.pop < built && s.folk.length < 300) {
    v.births -= 1;
    if (v.births <= 0) {
      v.births = w.town(v, 'play') ? 45 : 75;
      const c = newFolk(w, v, true);
      s.stats.born++;
      w.emit('born', { v, c });
    }
  }
  if (w.town(v, 'workshop'))
    for (const b of s.buildings)
      if (b.vid === v.id && b.progress >= 1 && b.hp < 1 && !(b.burn > 0)) b.hp = Math.min(1, b.hp + 0.012);
  if (v.pop === 0) {
    v.empty = (v.empty || 0) + 1;
    if (v.empty > 45) {
      v.empty = 0;
      for (let i = 0; i < 4; i++) newFolk(w, v);
      v.food = Math.max(v.food, 16);
      w.toast(`A boat of newcomers has landed at ${v.name}.`);
    }
  }
}

function pickJob(w, f, v) {
  if (f.job && f.fixed) return f.job;
  const mates = w.s.folk.filter((o) => o.vid === f.vid && o !== f && !o.child);
  const count = (j) => mates.filter((o) => o.job === j).length;
  if (w.s.buildings.some((b) => b.vid === f.vid && b.progress < 1) && count('build') < 2) return 'build';
  const wantFarm = Math.max(2, Math.ceil(v.pop * (v.food < v.pop * 2 ? 0.55 : 0.32)));
  if (count('farm') < wantFarm) return 'farm';
  if (v.wood < 40 && count('wood') < Math.ceil(v.pop * 0.22)) return 'wood';
  return 'rest';
}

const WALK = 2.5;
function walk(w, f, tx, tz, dt, speed = WALK) {
  const d = dist2(f.x, f.z, tx, tz);
  f.move = speed;
  if (d < 0.35) return true;
  let a = angleTo(f.x, f.z, tx, tz);
  const step = Math.min(
    d,
    speed * (w.slow < 1 && !w.warm(f.x, f.z) ? w.slow : 1) * (f.child ? 0.85 : 1) * (f.hp < 0.5 ? 0.6 : 1) * dt,
  );
  const ok = (ang) => {
    const h = w.h(f.x + Math.sin(ang) * 1.2, f.z + Math.cos(ang) * 1.2);
    return h > 0.25 && Math.abs(h - w.h(f.x, f.z)) < 2.2;
  };
  if (!f.swim && !ok(a)) {
    for (const o of [0.7, -0.7, 1.4, -1.4, 2.2, -2.2])
      if (ok(a + o)) {
        a += o;
        break;
      }
  }
  // Step around houses instead of through them.
  for (const b of w.nearBuildings(f)) {
    const bd = dist2(f.x, f.z, b.x, b.z);
    if (bd < 2.5 && dist2(tx, tz, b.x, b.z) > 2.4) {
      a = angleTo(b.x, b.z, f.x, f.z) + 1.15;
      break;
    }
  }
  f.x += Math.sin(a) * step;
  f.z += Math.cos(a) * step;
  f.ry = dampAngle(f.ry, a, 9, dt);
  return false;
}

function setState(f, st, extra = {}) {
  f.st = st;
  f.tt = 0;
  Object.assign(f, extra);
}

function stepFolk(w, f, dt) {
  const s = w.s,
    v = villageOf(w, f.vid),
    store = w.storeOf(f.vid);
  f.move = 0;
  f.tt += dt;
  f.age += dt;
  f.hunger = Math.min(1.2, f.hunger + dt / 210);
  if (f.child && f.age > 420) f.child = false;
  if (f.hunger >= 1.15 && !f.lost) {
    f.hp -= dt / 170;
    if (f.hp <= 0) {
      w.fx('ghost', f.x, f.z);
      s.stats.lost++;
      w.remove(f);
      return;
    }
  } else if (f.hp < 1) f.hp = Math.min(1, f.hp + dt / 260);
  if (f.mode === 'hidden') {
    if (!w.night || !w.get(f.home)) {
      f.mode = 'walk';
      setState(f, null);
    } else return;
  }
  if (w.slow < 0.2 && !f.lost) {
    f.st = null;
    return;
  } // held still by the silence
  f.y = f.swim ? Math.max(-0.45, w.h(f.x, f.z)) : w.h(f.x, f.z);
  if (f.swim && w.h(f.x, f.z) > 0.3) f.swim = false;
  if (f.dizzy > 0) {
    f.dizzy -= dt;
    return;
  }
  if (f.lost) {
    // waits where it is, or splashes to the nearest beach
    f.st = 'lost';
    if (f.swim) {
      f.beach ||= w.ashore(f.x, f.z);
      walk(w, f, f.beach.x, f.beach.z, dt, 3);
    } else f.beach = null;
    return;
  }
  if (f.swim) {
    walk(w, f, v.x, v.z, dt, 2);
    f.st = 'swim';
    return;
  }

  // Fright and wonder come before work.
  const danger = w.dangerNear(f.x, f.z);
  if (danger && f.st !== 'flee')
    setState(f, 'flee', {
      tx: f.x + (f.x - danger.x) * 4 + (w.rand() - 0.5) * 6,
      tz: f.z + (f.z - danger.z) * 4 + (w.rand() - 0.5) * 6,
      carry: null,
    });
  if (f.st === 'flee') {
    if (walk(w, f, clampWorld(f.tx), clampWorld(f.tz), dt, 5) || f.tt > 3) setState(f, null);
    return;
  }
  if (
    v.stir &&
    f.st !== 'gawk' &&
    f.st !== 'sleep' &&
    dist2(f.x, f.z, v.stir.x, v.stir.z) < 24 &&
    (f.look + Math.floor(s.t)) % 3 === 0
  )
    setState(f, 'gawk', { scared: v.stir.scared, gx: v.stir.x, gz: v.stir.z });
  if (f.st === 'gawk') {
    f.ry = dampAngle(f.ry, angleTo(f.x, f.z, f.gx, f.gz), 8, dt);
    if (f.tt > 3) setState(f, null);
    return;
  }

  if (!f.st) chooseTask(w, f, v);
  switch (f.st) {
    case 'eat':
      if (walk(w, f, store.x + 1.8, store.z + 2.2, dt)) {
        if (v.food >= 1) {
          const n = Math.min(2, v.food);
          v.food -= n;
          f.hunger = Math.max(0, f.hunger - n * 0.32);
          w.fx('nibble', f.x, f.z);
        }
        setState(f, null, { sulk: v.food < 1 ? 14 : 0 });
      }
      break;
    case 'sleep': {
      const h = w.get(f.home);
      if (!h) {
        setState(f, 'loiter', { tx: v.x, tz: v.z + 4 });
        break;
      }
      if (walk(w, f, h.x + Math.sin(h.ry) * 1.6, h.z + Math.cos(h.ry) * 1.6, dt)) f.mode = 'hidden';
      break;
    }
    case 'tend': {
      const fd = w.get(f.tid);
      if (!walk(w, f, f.tx, f.tz, dt)) break;
      f.act = 'dig';
      fd.growth = Math.min(1, fd.growth + dt * 0.0052);
      if (fd.growth >= 1) {
        fd.growth = 0.02;
        f.carry = { k: 'food', n: w.town(v, 'mill') ? 21 : 15 };
        setState(f, 'haul');
        w.fx('nibble', f.x, f.z);
      } else if (f.tt > 16) setState(f, null);
      break;
    }
    case 'chop': {
      const t = w.get(f.tid);
      if (!t || t.mode !== 'rest' || t.burn > 0) {
        setState(f, null);
        break;
      }
      if (!walk(w, f, f.tx, f.tz, dt)) {
        f.chop = 0;
        if (f.tt > 40) setState(f, null);
        break;
      }
      f.act = 'chop';
      f.chop = (f.chop || 0) + dt;
      f.ry = angleTo(f.x, f.z, t.x, t.z);
      if (f.chop > 7) {
        const n = Math.max(2, Math.round(7 * t.size));
        // The stump grows back, so the woods never run out.
        t.size = 0.08;
        t.grow = 0;
        f.carry = { k: 'wood', n };
        f.chop = 0;
        w.emit('sfx', { name: 'timber', x: t.x, z: t.z });
        setState(f, 'haul');
      }
      break;
    }
    case 'haul':
      if (walk(w, f, store.x + 1.6, store.z - 1.9, dt, WALK * 0.85) || f.tt > 60) {
        if (f.carry) v[f.carry.k] += f.carry.n;
        f.carry = null;
        setState(f, null);
      }
      break;
    case 'fetch': {
      const t = w.get(f.tid);
      if (!t || t.mode !== 'rest') {
        setState(f, null);
        break;
      }
      if (walk(w, f, t.x, t.z, dt)) {
        f.carry = { k: t.kind === 'food' ? 'food' : 'wood', n: t.amount };
        w.remove(t);
        setState(f, 'haul');
      }
      break;
    }
    case 'build': {
      const b = w.get(f.tid);
      if (!b || b.progress >= 1) {
        setState(f, null);
        break;
      }
      if (!walk(w, f, f.tx, f.tz, dt)) break;
      f.act = 'chop';
      b.progress = Math.min(1, b.progress + dt / (w.town(v, 'workshop') ? 22 : 45));
      f.ry = angleTo(f.x, f.z, b.x, b.z);
      if (b.progress >= 1) {
        w.fx('built', b.x, b.z);
        setState(f, null);
      }
      break;
    }
    case 'basket': {
      // Dinner for somebody a great deal bigger.
      const c = w.s.creature;
      if (!c || (!walk(w, f, c.x, c.z, dt, 3.6) && dist2(f.x, f.z, c.x, c.z) > 2.4 + c.size * 1.1 && f.tt < 70)) break;
      w.addThing('food', f.x + Math.sin(f.ry) * 1.2, f.z + Math.cos(f.ry) * 1.2, { amount: f.carry?.n || 10 });
      f.carry = null;
      w.emit('sfx', { name: 'store', x: f.x, z: f.z });
      w.emit('basket', { e: f, v });
      setState(f, 'gawk', { tt: 0 });
      break;
    }
    case 'loiter':
      if (walk(w, f, f.tx, f.tz, dt, f.child ? 3.4 : 1.5)) {
        if (f.tt > 5 + (f.look % 6)) setState(f, null);
      } else if (f.tt > 14) setState(f, null);
      break;
    case 'fan': {
      // Pim goes wherever the creature goes
      const c = w.s.creature,
        d = dist2(f.x, f.z, c.x, c.z);
      if (d > 2.6 + c.size * 1.3) walk(w, f, c.x, c.z, dt, 4.6);
      else f.ry = dampAngle(f.ry, angleTo(f.x, f.z, c.x, c.z), 8, dt);
      if (f.tt > 15) setState(f, null);
      break;
    }
    default:
      setState(f, null);
  }
}
const clampWorld = (n) => clamp(n, -110, 110);

function chooseTask(w, f, v) {
  const r = w.rand;
  f.act = null;
  f.sulk = Math.max(0, (f.sulk || 0) - f.tt);
  if (f.hunger > 0.62 && (v.food >= 1 || f.sulk <= 0)) return setState(f, 'eat');
  if (w.night) {
    if (!w.get(f.home)) {
      const homes = w.s.buildings.filter((b) => b.vid === f.vid && b.kind === 'house' && b.progress >= 1);
      f.home = homes.length ? homes[f.id % homes.length].id : null;
    }
    if (f.home) return setState(f, 'sleep');
  }
  const c = w.s.creature;
  if (f.fan && c && c.align > -0.35 && c.anim !== 'sleep' && dist2(f.x, f.z, c.x, c.z) < 45) return setState(f, 'fan');
  const loiter = (spread) => setState(f, 'loiter', { tx: v.x + (r() - 0.5) * spread, tz: v.z + (r() - 0.5) * spread });
  if (f.child) return loiter(22);
  const pile = w.nearest(
    w.s.things,
    f.x,
    f.z,
    (t) =>
      (t.kind === 'food' || t.kind === 'wood') && t.mode === 'rest' && !t.fromStore && dist2(t.x, t.z, v.x, v.z) < 30,
    16,
  );
  if (pile && r() < 0.5) return setState(f, 'fetch', { tid: pile.id });
  f.job = pickJob(w, f, v);
  if (f.job === 'farm') {
    const fields = w.s.fields.filter((fd) => fd.vid === f.vid);
    const fd = fields.sort((a, b) => b.growth - a.growth)[f.id % 2 === 0 ? 0 : Math.floor(r() * fields.length)];
    return setState(f, 'tend', { tid: fd.id, tx: fd.x + (r() - 0.5) * 5, tz: fd.z + (r() - 0.5) * 4 });
  }
  if (f.job === 'wood') {
    const t = w.nearest(
      w.s.things,
      f.x,
      f.z,
      (o) => o.kind === 'tree' && o.mode === 'rest' && o.size > 0.5 && o.burn <= 0 && dist2(o.x, o.z, v.x, v.z) < 48,
    );
    if (t) {
      const a = r() * 6.28;
      return setState(f, 'chop', { tid: t.id, tx: t.x + Math.cos(a) * 0.9, tz: t.z + Math.sin(a) * 0.9, chop: 0 });
    }
  }
  if (f.job === 'build') {
    const b = w.s.buildings.find((o) => o.vid === f.vid && o.progress < 1);
    if (b) {
      const a = r() * 6.28;
      return setState(f, 'build', { tid: b.id, tx: b.x + Math.cos(a) * 2.3, tz: b.z + Math.sin(a) * 2.3 });
    }
  }
  return loiter(16);
}

// Set someone down next to work and that becomes their calling.
export function assignJob(w, f) {
  const field = w.nearest(w.s.fields, f.x, f.z, undefined, 5);
  const site = w.nearest(w.s.buildings, f.x, f.z, (b) => b.progress < 1, 4.5);
  const tree = w.nearest(w.s.things, f.x, f.z, (t) => t.kind === 'tree' && t.mode === 'rest', 4);
  const near = w.s.villages.find((v) => dist2(v.x, v.z, f.x, f.z) < 22);
  if (near && near.id !== f.vid) {
    const old = villageOf(w, f.vid);
    f.vid = near.id;
    f.home = null;
    w.toast(`${f.name} has moved from ${old.name} to ${near.name}.`);
  }
  if (f.child) return null;
  const job = site ? 'build' : field ? 'farm' : tree ? 'wood' : null;
  f.job = job;
  f.fixed = !!job && job !== 'build';
  return job;
}

// What people say about the creature's latest performance.
const GOSSIP = {
  dance: ['I’ll be humming that dance all week.', '{n} danced with me!'],
  pat_folk: ['{n} patted me. With one finger!'],
  give_food: ['{n} brought us dinner!'],
  give_wood: ['{n} brought the firewood. I’ve retired.'],
  bounty: ['{n} does miracles now. Of course it does.'],
  rain: ['{n} made it rain. On purpose!'],
  mend: ['My knee hasn’t felt this good in years.'],
  grove: ['There’s a forest where my chair was.'],
  ward: ['Nothing got through. Nothing!'],
  gust: ['There goes my hat. Worth it.'],
  lantern: ['{n} hung a sun over my house.'],
  frost: ['Free ice!'],
  bubble: ['I was in a BUBBLE.'],
  slumber: ['Best nap of my life.'],
  flock: ['A goose handed me a turnip.'],
  chase: ['{n} sat on a murk!'],
  soothe: ['{n} hugged that giant until it stopped crying.'],
  wrestle: ['Did you see {n} fight that thing?'],
  quake: ['My cellar is upstairs now.'],
  skyfall: ['The sky fell on my shed.'],
  poop_field: ['{n} pooped on my turnips. They’ve never looked better.'],
  poop_village: ['Who is going to clean that up?'],
  raid_store: ['{n} ate all the soup. And the spoons.'],
  eat_woollop: ['We’re a woollop short again.'],
  scare: ['I’m not scared of {n}. Much.'],
  throw_folk: ['I could see my house from up there.'],
  smash_house: ['I used to have a roof.'],
  burn: ['Is something burning?'],
  zap: ['My hair won’t lie down.'],
  eat_folk: ['Has anyone seen the baker?'],
};
const TITAN_TALK = {
  angry: ['It stepped on my shed.', 'Is it looking at us?', 'It wasn’t always like this, my gran says.'],
  happy: ['It waved at me!', 'It’s rather sweet, once you get used to the shadow.'],
  beaten: ['Shh. Don’t wake it.', 'I had a picnic on its foot.'],
};
const PERIL_TALK = {
  eruption: 'Mind your head!',
  blizzard: 'I can’t feel my hat.',
  tide: 'My socks have gone out to sea.',
  sandstorm: 'There’s sand in my sand.',
  murks: 'Something took my sandwich.',
  silence: '…',
};
export function folkThought(w, f) {
  if (f.diver) return 'Aim for the middle!';
  if (f.lost) return 'I want to go home!';
  if (f.dizzy > 0) return f.st === 'nap' ? 'Zzz…' : f.st === 'frozen' ? 'B-b-brrr!' : 'Everything is spinning…';
  if (f.st === 'flee') return 'Run!';
  if (f.st === 'basket') return `Coming, ${w.s.creature.name}! Mind your feet!`;
  if (f.st === 'gawk') return f.scared ? 'Please, not me…' : 'Did you see that?!';
  if (f.hp < 0.5) return "I'm hurt.";
  if (f.hunger > 0.85) return "I'm starving.";
  const T = w.s.titan,
    big = f.look % 4 === 0 && T && T.st !== 'sleep' && TITAN_TALK[T.done || 'angry'];
  if (big) return big[f.look % big.length];
  if (w.s.peril?.on && f.look % 2) return PERIL_TALK[w.isle.hazard];
  if (f.st === 'fan') return w.s.creature.anim === 'dance' ? 'I can do it too!' : `Wait for me, ${w.s.creature.name}!`;
  const news = villageOf(w, f.vid).gossip,
    lines = news && w.s.t - news.t < 100 && f.look % 5 < 3 && GOSSIP[news.type];
  if (lines) return lines[f.look % lines.length].replace('{n}', w.s.creature.name);
  return (
    {
      eat: 'Time for lunch.',
      sleep: 'Off to bed.',
      tend: 'The crops need me.',
      chop: 'Down it comes.',
      haul: `Carrying ${f.carry ? (f.carry.k === 'food' ? 'food' : 'wood') : 'this'} home.`,
      fetch: 'Free food!',
      build: 'Building a new home.',
      swim: 'Brr! Wet!',
      loiter: f.child ? 'Tag, you’re it!' : 'Lovely day.',
    }[f.st] || 'Hmm.'
  );
}
