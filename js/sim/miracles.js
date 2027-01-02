// Every miracle: what it costs, what it does, and how the world judges it.
import { clamp, dist2 } from '../util.js';
import { villageOf } from './village.js';
import { titanFeels } from './titans.js';
import { perilFeels } from './perils.js';
import { doorFeels, nearDoor } from './play.js';
import { rivalFeels } from './rivals.js';
import { dropHeld } from './creature.js';

// The order is the order of the number keys, so new ones only ever go at the end. `spread` is how wide the ring on
// the ground is while you aim.
export const MIRACLES = {
  bounty: { name: 'Bounty', cost: 25, spread: 3, shape: 'circle', text: 'Food rains from the sky' },
  rain: { name: 'Rain', cost: 30, spread: 11, shape: 'wave', text: 'Grows crops and puts out fires' },
  mend: { name: 'Mend', cost: 20, spread: 10, shape: 'heart', text: 'Heals people, houses and your creature' },
  grove: { name: 'Grove', cost: 25, spread: 7.5, shape: 'triangle', text: 'A stand of trees springs up' },
  fireball: { name: 'Fireball', cost: 20, spread: 4, shape: 'spiral', text: 'A ball of fire to throw' },
  lightning: { name: 'Lightning', cost: 35, spread: 3.4, shape: 'zigzag', text: 'A bolt from above' },
  ward: { name: 'Ward', cost: 35, spread: 12, shape: 'arch', text: 'A shell of light that nothing can break' },
  gust: { name: 'Gust', cost: 20, spread: 9, shape: 'eight', text: 'A wind that can move the weather itself' },
  lantern: { name: 'Lantern', cost: 30, spread: 17, shape: 'star', text: 'A small warm sun that hangs in the air' },
  frost: { name: 'Frost', cost: 25, spread: 9, shape: 'icicles', text: 'Freezes fire, floods and the odd giant' },
  bubble: { name: 'Bubble', cost: 25, spread: 6.5, shape: 'flower', text: 'Floats anything. Even boulders' },
  slumber: { name: 'Slumber', cost: 30, spread: 9, shape: 'crescent', text: 'Everyone nearby drops off to sleep' },
  mighty: { name: 'Mighty', cost: 45, spread: 2, shape: 'arrow', text: 'Your creature grows gigantic for a while' },
  quake: { name: 'Quake', cost: 50, spread: 13, shape: 'hat', text: 'The ground jumps' },
  flock: { name: 'Flock', cost: 35, spread: 5, shape: 'vee', text: 'Birds bring supplies, and news of singing shells' },
  echo: { name: 'Echo', cost: 40, spread: 8, shape: 'hourglass', text: 'Your last miracle happens again, three times' },
  dawn: { name: 'Dawn', cost: 60, spread: 5, shape: 'crown', text: 'Morning comes when you say so' },
  skyfall: { name: 'Comets', cost: 80, spread: 11, shape: 'steps', text: 'The stars come down. Quite fast' },
};
// Too big for a creature to copy.
export const SOLO = new Set(['mighty', 'echo', 'dawn']);

// moral: how good or bad. awe: how impressive.
export const DEEDS = {
  give_food: { moral: 0.35, awe: 5, sees: 'give_food' },
  give_wood: { moral: 0.3, awe: 5, sees: 'give_wood' },
  bounty: { moral: 0.3, awe: 9, sees: 'cast_bounty' },
  rain: { moral: 0.35, awe: 9, sees: 'cast_rain' },
  mend: { moral: 0.5, awe: 9, sees: 'cast_mend' },
  grove: { moral: 0.25, awe: 7, sees: 'cast_grove' },
  rescue: { moral: 0.6, awe: 12, sees: 'pat_folk' },
  wish: { moral: 0.5, awe: 22 },
  dance: { moral: 0.3, awe: 8 },
  visit_wild: { moral: 0.15, awe: 0 },
  pat_folk: { moral: 0.35, awe: 5 },
  throw_rock: { moral: 0, awe: 4, sees: 'throw_rock' },
  light_show: { moral: 0, awe: 7 },
  eat_woollop: { moral: -0.2, awe: 3 },
  raid_store: { moral: -0.35, awe: 5 },
  scare: { moral: -0.4, awe: 8 },
  throw_folk: { moral: -0.55, awe: 9, sees: 'throw_folk' },
  smash_house: { moral: -0.9, awe: 14, sees: 'smash_house' },
  burn: { moral: -0.7, awe: 15, sees: 'cast_fire' },
  zap: { moral: -0.7, awe: 16, sees: 'cast_bolt' },
  eat_folk: { moral: -1, awe: 15 },
  poop_field: { moral: 0.15, awe: 2 },
  poop_village: { moral: -0.15, awe: 2 },
  ward: { moral: 0.35, awe: 9, sees: 'cast_ward' },
  gust: { moral: 0.1, awe: 7, sees: 'cast_gust' },
  bluster: { moral: -0.3, awe: 9, sees: 'cast_gust' },
  lantern: { moral: 0.35, awe: 9, sees: 'cast_lantern' },
  frost: { moral: 0.2, awe: 8, sees: 'cast_frost' },
  freeze: { moral: -0.45, awe: 12, sees: 'cast_frost' },
  bubble: { moral: 0.1, awe: 9, sees: 'cast_bubble' },
  slumber: { moral: 0.15, awe: 8, sees: 'cast_slumber' },
  mighty: { moral: 0, awe: 9 },
  quake: { moral: -0.8, awe: 17, sees: 'cast_quake' },
  rumble: { moral: 0, awe: 9 },
  flock: { moral: 0.35, awe: 10, sees: 'cast_flock' },
  dawn: { moral: 0.45, awe: 16 },
  skyfall: { moral: -0.8, awe: 20, sees: 'cast_skyfall' },
  menace: { moral: -0.5, awe: 22 },
  shelter: { moral: 0.45, awe: 15 },
  soothe: { moral: 0.4, awe: 8, sees: 'soothe' },
  wrestle: { moral: -0.05, awe: 10, sees: 'wrestle' },
  befriend: { moral: 0.8, awe: 34 },
  conquer: { moral: -0.45, awe: 34 },
  build: { moral: 0.25, awe: 7 },
  trial: { moral: 0, awe: 10 },
  chase: { moral: 0.3, awe: 7 },
  help_up: { moral: 0.5, awe: 12 },
  gloat: { moral: -0.45, awe: 12 },
  make_friend: { moral: 0.6, awe: 18 },
  see_off: { moral: -0.1, awe: 18 },
};

const folkNear = (w, x, z, r) => w.s.folk.filter((f) => !f.gone && f.mode === 'walk' && dist2(f.x, f.z, x, z) < r);
const charm = (w, m, x, z, t, extra = {}) => {
  const c = { m, x, z, t, t0: t, id: w.newId(), ...extra };
  w.s.charms.push(c);
  return c;
};
export const CASTS = {
  bounty(w, who, x, z, y) {
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + w.rand();
      w.addThing('food', x + Math.cos(a) * 1.8, z + Math.sin(a) * 1.8, {
        amount: 7,
        mode: 'fly',
        y: y + 13 + i * 2,
        by: 'miracle',
      });
    }
    w.deed(who, 'bounty', x, z);
  },
  rain(w, who, x, z) {
    w.s.clouds.push({ x, z, t: 13, who, helped: false });
    w.fx('cloud', x, z);
  },
  mend(w, who, x, z) {
    let helped = 0;
    for (const f of w.s.folk)
      if (dist2(f.x, f.z, x, z) < 10) {
        if (f.hp < 0.95) helped++;
        f.hp = 1;
        f.hunger = Math.min(f.hunger, 0.4);
      }
    for (const b of w.s.buildings)
      if (dist2(b.x, b.z, x, z) < 10 && b.hp < 1) {
        b.hp = 1;
        b.burn = 0;
        helped++;
      }
    const c = w.s.creature;
    if (c && who === 'god' && dist2(c.x, c.z, x, z) < 10) {
      c.energy = Math.min(1, c.energy + 0.35);
      c.anger *= 0.4;
    }
    w.fx('mend', x, z);
    w.deed(who, 'mend', x, z, helped ? 1.2 : 0.5);
  },
  grove(w, who, x, z) {
    for (let i = 0; i < 8; i++) {
      const a = w.rand() * 6.28,
        r = 1.5 + w.rand() * 6,
        tx = x + Math.cos(a) * r,
        tz = z + Math.sin(a) * r;
      if (w.h(tx, tz) < 0.6 || w.nearest(w.s.buildings, tx, tz, undefined, 3) || nearDoor(w, tx, tz, 5)) continue;
      w.addThing('tree', tx, tz, { size: 0.06, grow: 0.7 + w.rand() * 0.35, type: Math.floor(w.rand() * 3), hp: 1 });
    }
    w.fx('grove', x, z);
    w.deed(who, 'grove', x, z);
  },
  fireball(w, who, x, z, y, vel) {
    const from = who === 'creature' ? w.s.creature : w.hand,
      fy = who === 'creature' ? from.y + 2.2 * from.size : from.y;
    const e = w.addThing('fireball', from.x, from.z, { y: fy, mode: 'fly', by: who, size: 1 });
    if (vel) {
      const sp = Math.hypot(vel.vx, vel.vz),
        k = Math.min(1, 40 / sp);
      e.vx = vel.vx * k;
      e.vz = vel.vz * k;
      e.vy = 5;
    } else {
      const d = Math.max(1, dist2(from.x, from.z, x, z)),
        T = clamp(d / 24, 0.35, 1.5);
      e.vx = (x - from.x) / T;
      e.vz = (z - from.z) / T;
      e.vy = (y - fy) / T + 11 * T;
    }
    w.emit('sfx', { name: 'whoosh' });
  },
  lightning(w, who, x, z) {
    w.fx('bolt', x, z);
    const hits = w.blast(x, z, 3.4, 0.75, who);
    w.deed(who, hits ? 'zap' : 'light_show', x, z);
  },
  ward(w, who, x, z) {
    charm(w, 'ward', x, z, 45, { r: 12 });
    w.fx('ward', x, z);
    w.deed(who, 'ward', x, z);
  },
  gust(w, who, x, z, y, vel) {
    const a = vel ? Math.atan2(vel.vx, vel.vz) : w.rand() * 6.28,
      dx = Math.sin(a),
      dz = Math.cos(a);
    let helped = 0,
      blown = 0;
    for (const b of w.s.buildings)
      if (b.burn > 0 && dist2(b.x, b.z, x, z) < 10) {
        b.burn = 0;
        helped++;
      }
    for (const t of w.s.things)
      if (
        !t.gone &&
        t.mode === 'rest' &&
        ['food', 'woollop', 'murk', 'cinder', 'poop'].includes(t.kind) &&
        dist2(t.x, t.z, x, z) < 9
      )
        Object.assign(t, { mode: 'fly', vx: dx * 13, vz: dz * 13, vy: 8, by: who, thrown: true });
    if (!helped && !w.stormy)
      for (const f of folkNear(w, x, z, 7)) {
        f.mode = 'fly';
        f.vx = dx * 8;
        f.vz = dz * 8;
        f.vy = 7;
        f.by = null;
        blown++;
      }
    for (const c of w.s.clouds) {
      c.x += dx * 8;
      c.z += dz * 8;
    }
    w.fx('gust', x, z, { a });
    w.deed(who, blown > 1 ? 'bluster' : 'gust', x, z, helped ? 1.4 : 1);
  },
  lantern(w, who, x, z) {
    charm(w, 'lantern', x, z, 60, { r: 17 });
    w.fx('lantern', x, z);
    w.deed(who, 'lantern', x, z, w.night || w.isle.dusk ? 1.3 : 0.8);
  },
  frost(w, who, x, z) {
    let helped = 0,
      hit = 0;
    for (const b of w.s.buildings)
      if (b.burn > 0 && dist2(b.x, b.z, x, z) < 10) {
        b.burn = 0;
        helped++;
      }
    for (const t of w.s.things)
      if (!t.gone && dist2(t.x, t.z, x, z) < 9) {
        if (t.burn > 0) {
          t.burn = 0;
          helped++;
        }
        if (t.kind === 'cinder') {
          w.fx('steam', t.x, t.z);
          w.remove(t);
          helped++;
        }
        if (t.kind === 'murk') t.dazed = 9;
      }
    if (!helped && !w.s.peril?.on)
      for (const f of folkNear(w, x, z, 5.5)) {
        f.dizzy = 7;
        f.st = 'frozen';
        w.hurt(f, 0.12);
        hit++;
      }
    charm(w, 'frost', x, z, 14, { r: 9 });
    w.fx('frost', x, z);
    w.deed(who, hit ? 'freeze' : 'frost', x, z, helped ? 1.4 : 1);
  },
  bubble(w, who, x, z) {
    let n = 0;
    for (const e of [...w.s.things, ...w.s.folk]) {
      if (
        e.gone ||
        (e.mode !== 'rest' && e.mode !== 'walk') ||
        (e.kind === 'tree' && e.size > 0.4) ||
        e.fixture ||
        dist2(e.x, e.z, x, z) > 6.5
      )
        continue;
      e.mode = 'float';
      e.ft = 5 + w.rand() * 2.5;
      e.fy = w.h(e.x, e.z) + 4 + w.rand() * 3;
      e.vx = (w.rand() - 0.5) * 1.6;
      e.vz = (w.rand() - 0.5) * 1.6;
      n++;
    }
    w.fx('bubble', x, z);
    w.deed(who, 'bubble', x, z, n ? 1.2 : 0.6);
  },
  slumber(w, who, x, z) {
    for (const f of folkNear(w, x, z, 9)) {
      f.dizzy = 14;
      f.st = 'nap';
    }
    const c = w.s.creature;
    if (c && who === 'god' && dist2(c.x, c.z, x, z) < 9) {
      c.anger = 0;
      if (c.energy < 0.7) {
        if (c.hold) dropHeld(w, c); // it doesn't nod off with somebody still in its hand
        c.order = null;
        c.plan = null;
        c.napNow = true;
      }
    }
    for (const t of w.s.things) if (t.kind === 'murk' && dist2(t.x, t.z, x, z) < 10) t.dazed = 14;
    w.fx('slumber', x, z);
    w.deed(who, 'slumber', x, z);
  },
  mighty(w, who, x, z) {
    const c = w.s.creature;
    if (!c) return;
    if (!(c.mighty > 0)) w.toast(`${c.name} shoots up! It’s half as big again, for a little while.`, 'good');
    c.mighty = 45;
    c.energy = Math.min(1, c.energy + 0.3);
    w.fx('mighty', c.x, c.z);
    w.deed(who, 'mighty', c.x, c.z);
    w.emit('sfx', { name: 'roar', x: c.x, z: c.z });
  },
  quake(w, who, x, z) {
    let hits = 0;
    for (const b of w.s.buildings) {
      const d = dist2(b.x, b.z, x, z);
      if (d < 13 && !w.warded(b.x, b.z)) {
        w.damage(b, 0.45 * (1 - d / 20));
        hits++;
      }
    }
    for (const f of folkNear(w, x, z, 13)) {
      f.mode = 'fly';
      f.vy = 7 + w.rand() * 3;
      f.vx = f.vz = 0;
      f.by = null;
    }
    for (const t of w.s.things)
      if (!t.gone && t.mode === 'rest' && dist2(t.x, t.z, x, z) < 13) {
        if (t.kind === 'boulder') w.crack(t, who);
        else if (t.kind !== 'tree' && !t.fixture) {
          t.mode = 'fly';
          t.vy = 8;
        }
      }
    w.fx('quake', x, z);
    w.emit('sfx', { name: 'crash', x, z });
    w.deed(who, hits ? 'quake' : 'rumble', x, z);
  },
  flock(w, who, x, z) {
    const v = w.nearest(w.s.villages, x, z) || { x, z },
      shell = w.nearest(w.s.shells, x, z, (s) => !s.found);
    charm(w, 'flock', x, z, 7, { vid: v.id });
    if (shell) shell.shown = w.s.t + 90;
    w.fx('flock', x, z);
    w.deed(who, 'flock', v.x, v.z, dist2(v.x, v.z, x, z) < 45 ? 1 : 0.4);
  },
  echo(w, who, x, z) {
    const m = w.s.god.last;
    if (!m) {
      w.toast('The echo comes back empty. Cast something else first.');
      w.s.god.wonder += 40;
      return;
    }
    charm(w, 'echo', x, z, 2.1, { of: m, n: 3 });
    w.fx('echo', x, z);
  },
  dawn(w, who, x, z) {
    const to = (0.27 - w.dayTime + 1) % 1;
    w.s.sunGo = to * 360;
    w.s.dawned = w.s.t;
    for (const v of w.s.villages) {
      v.stir = { t: 4, x: v.x, z: v.z, scared: false };
      if (dist2(v.x, v.z, x, z) > 30) w.deed(who, 'dawn', v.x, v.z, 0.7);
    }
    w.fx('dawn', x, z);
    w.deed(who, 'dawn', x, z);
  },
  skyfall(w, who, x, z) {
    charm(w, 'skyfall', x, z, 3.4, { n: 8, who });
    w.fx('skyfall', x, z);
    w.emit('sfx', { name: 'whoosh' });
  },
};

export function castMiracle(w, who, m, x, z, vel = null) {
  CASTS[m](w, who, x, z, Math.max(0, w.h(x, z)), vel);
  if (who === 'god' && m !== 'echo' && m !== 'mighty') w.s.god.last = m;
  if (m === 'fireball' || m === 'skyfall') return; // these count where they land
  arrived(w, who, m, x, z);
}
// A miracle has reached the ground: tell the giants, the weather and whoever asked for it.
export function arrived(w, who, m, x, z) {
  (w.s.wishes.cast ||= {})[m] = { x, z, t: w.s.t, who };
  titanFeels(w, who, m, x, z);
  perilFeels(w, who, m, x, z);
  doorFeels(w, who, m, x, z);
  rivalFeels(w, who, m, x, z);
}

// Miracles that hang around: wards, lanterns, falling stars and so on.
export function stepCharms(w, dt) {
  const s = w.s;
  for (const c of s.charms) {
    c.t -= dt;
    if (c.m === 'lantern')
      for (const f of s.things) {
        if (f.kind === 'murk' && !f.gone && dist2(f.x, f.z, c.x, c.z) < c.r * 0.7) w.toGlim(f);
      }
    else if (c.m === 'flock' && c.t <= 0) {
      const v = villageOf(w, c.vid);
      if (v) {
        v.food += 14;
        v.wood += 10;
        w.fx('gotFood', v.x, v.z - 1, { n: 14 });
        w.emit('sfx', { name: 'store', x: v.x, z: v.z });
      }
    } else if (c.m === 'echo' && c.n > 0 && c.t < c.n * 0.6) {
      const a = c.n * 2.09,
        r = 8;
      c.n--;
      const x = c.x + Math.cos(a) * r,
        z = c.z + Math.sin(a) * r;
      w.emit('cast', { who: 'god', m: c.of, x, z });
      castMiracle(w, 'god', c.of, x, z);
    } else if (c.m === 'skyfall' && c.n > 0 && c.t < c.n * 0.4) {
      c.n--;
      const a = w.rand() * 6.28,
        r = Math.sqrt(w.rand()) * 11,
        x = c.x + Math.cos(a) * r,
        z = c.z + Math.sin(a) * r;
      w.addThing('fireball', x - 9, z - 6, {
        y: Math.max(0, w.h(x, z)) + 34,
        vx: 7,
        vz: 4.6,
        vy: -14,
        mode: 'fly',
        by: c.who,
        size: 0.8,
        star: true,
      });
    }
  }
  if (s.charms.some((c) => c.t <= 0)) s.charms = s.charms.filter((c) => c.t > 0);
  if (s.sunGo > 0) {
    const d = Math.min(s.sunGo, dt * 70);
    s.sun = (s.sun || 0) + d;
    s.sunGo -= d;
  }
}
