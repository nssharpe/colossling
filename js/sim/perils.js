// Each island's weather, and what stops it. Quiet for a while, then a warning, then trouble.
import { clamp, dist2 } from '../util.js';
import { villageOf } from './village.js';

const nearVillage = (w, x, z, r = 34) => w.s.villages.some((v) => dist2(v.x, v.z, x, z) < r);
// A storm bell halves the harm: people had time to get things indoors.
const rung = (w, o) => {
  const v = villageOf(w, o.vid);
  return v && w.town(v, 'bell') ? 0.5 : 1;
};
const hurt = (w) => {
  if (w.s.peril) w.s.peril.harm = (w.s.peril.harm || 0) + 1;
};
const fieldsHit = (w, growth, dry) => {
  for (const f of w.s.fields)
    if (!w.warded(f.x, f.z)) {
      const k = rung(w, f);
      hurt(w);
      f.growth = Math.max(Math.min(f.growth, 0.02), f.growth - growth * k);
      if (dry) f.wet = Math.max(0, f.wet - 0.05 * k);
    }
};
export const WARN = 18; // seconds to get there after the warning
export const PERILS = {
  eruption: {
    over: 'over the crater',
    at: (w) => w.isle.crater,
    cost: 'There are scorch marks where some of it landed.',
    name: 'The mountain is coughing',
    warn: 'The mountain is clearing its throat. Rain or Frost over the crater would settle it.',
    secs: 24,
    gap: 150,
    stops: ['rain', 'frost'],
    where: (w, x, z) => dist2(x, z, w.isle.crater.x, w.isle.crater.z) < 24,
    won: 'The mountain hiccups, and goes quiet.',
    tick(w, p) {
      if (p.k % 2) return;
      const c = w.isle.crater,
        v = w.rand.pick(w.s.villages),
        aim = w.rand() < 0.5,
        a = w.rand() * 6.28,
        r = aim ? w.rand() * 15 : 25 + w.rand() * 45;
      const x = (aim ? v.x : c.x) + Math.cos(a) * r,
        z = (aim ? v.z : c.z) + Math.sin(a) * r,
        T = 2.4;
      w.addThing('cinder', c.x, c.z, {
        y: w.h(c.x, c.z) + 14,
        vx: (x - c.x) / T,
        vz: (z - c.z) / T,
        vy: (Math.max(0, w.h(x, z)) - w.h(c.x, c.z) - 14) / T + 11 * T,
        mode: 'fly',
        size: 0.7 + w.rand() * 0.5,
      });
      w.emit('sfx', { name: 'thud', x: c.x, z: c.z });
    },
  },
  blizzard: {
    over: 'near a village',
    cost: 'Half the crops are frozen, and so are half the farmers.',
    name: 'Blizzard',
    warn: 'The sky has gone the color of milk. A Gust could turn the storm, and a Lantern would keep people warm.',
    secs: 38,
    gap: 160,
    stops: ['gust', 'dawn'],
    where: nearVillage,
    won: 'The storm blows itself out over the sea.',
    slow: 0.5,
    tick(w) {
      fieldsHit(w, 0.012);
      for (const f of w.s.folk)
        if (f.mode === 'walk' && f.hp > 0.35 && !w.warm(f.x, f.z)) {
          const k = rung(w, f);
          f.hp -= 0.014 * k;
          f.hunger = Math.min(1.1, f.hunger + 0.006 * k);
        }
    },
  },
  tide: {
    over: 'near the shore',
    cost: 'The sea helped itself to some of the food.',
    name: 'High water',
    warn: 'The sea is drawing back, a long way back. Frost would freeze the wave. A Ward keeps a village dry.',
    secs: 34,
    gap: 150,
    stops: ['frost'],
    where: (w, x, z) => w.h(x, z) < 2 || nearVillage(w, x, z),
    won: 'The wave freezes solid, looks embarrassed, and melts away.',
    slow: 0.6,
    tick(w) {
      for (const f of w.s.fields)
        if (f.y < 3.4 && !w.warded(f.x, f.z))
          f.growth = Math.max(Math.min(f.growth, 0.02), f.growth - 0.022 * rung(w, f));
      for (const v of w.s.villages)
        if (!w.warded(v.x, v.z) && v.food > 4)
          (hurt(w), (v.food = Math.min(v.food, Math.max(4, v.food * (w.town(v, 'bell') ? 0.9925 : 0.985)))));
      if ((w.s.peril?.t ?? 0) > this.secs - 4) return; // the wave is still on its way in (extras.js, Surge)
      for (const t of w.s.things)
        if (t.kind === 'food' && t.mode === 'rest' && t.y < 2 && !t.item && !w.warded(t.x, t.z)) {
          w.fx('splash', t.x, t.z, { y: 1.6 });
          w.remove(t);
        }
    },
  },
  sandstorm: {
    over: 'near a village',
    cost: 'The fields are full of sand, and so are the beds.',
    name: 'Sandstorm',
    warn: 'The dunes are humming. A Gust or a good Rain would lay the sand to rest.',
    secs: 34,
    gap: 160,
    stops: ['gust', 'rain'],
    where: nearVillage,
    won: 'The sand settles. Everyone empties their shoes.',
    slow: 0.55,
    tick(w) {
      fieldsHit(w, 0.014, true);
      for (const b of w.s.buildings) if (b.hp > 0.5 && !w.warded(b.x, b.z)) b.hp -= 0.004 * rung(w, b);
    },
  },
  murks: {
    cost: 'The murks made off with some of the food.',
    name: 'Murks!',
    warn: 'Something is giggling between the trees. Murks steal food in the dark. Lantern light turns them into glims.',
    secs: 46,
    gap: 130,
    stops: ['dawn'],
    where: () => true,
    won: 'Sunrise! The murks blink, sneeze, and turn into glims.',
    start(w, p) {
      p.left = 0;
      p.got = 0;
      for (const v of w.s.villages)
        for (let i = 0; i < 3 + Math.min(3, p.n); i++) {
          const a = w.rand() * 6.28,
            r = 25 + w.rand() * 8,
            x = v.x + Math.cos(a) * r,
            z = v.z + Math.sin(a) * r;
          if (w.h(x, z) > 0.6) {
            w.addThing('murk', x, z, { vid: v.id, size: 0.8 + w.rand() * 0.4, hop: i });
            p.left++;
          }
        }
    },
    early: (w) => !w.s.things.some((t) => t.kind === 'murk' && !t.gone),
    end(w, stopped) {
      for (const t of w.s.things)
        if (t.kind === 'murk' && !t.gone) {
          if (stopped) w.toGlim(t);
          else {
            w.fx('poof', t.x, t.z);
            w.remove(t);
          }
        }
    },
  },
  silence: {
    cost: 'People are a little less sure of you than they were.',
    name: 'A silence falls',
    warn: 'The birds have stopped. Make some noise: Lightning, an Echo, or a creature that roars or dances.',
    secs: 36,
    gap: 140,
    stops: ['lightning', 'echo', 'dawn', 'quake', 'skyfall'],
    where: () => true,
    won: 'The silence cracks down the middle, and all the sound falls back in.',
    slow: 0.15,
    tick(w) {
      for (const v of w.s.villages) {
        if (v.love + v.fear > 0) hurt(w);
        v.love = Math.max(0, v.love - 0.12);
        v.fear = Math.max(0, v.fear - 0.12);
      }
    },
  },
};

export function stepPeril(w, dt) {
  const kind = w.isle.hazard,
    s = w.s;
  if (!kind || !s.creature) return;
  const P = PERILS[kind],
    p = (s.peril ||= { t: 120, n: 0, stopped: 0, passed: 0 });
  w.stormy = !!p.on;
  p.t -= dt;
  if (p.on) {
    p.tk = (p.tk || 0) + dt;
    if (p.tk >= 1) {
      p.tk -= 1;
      p.k++;
      P.tick?.(w, p);
    }
    if (p.t <= 0 || (p.k > 4 && P.early?.(w))) finish(w, p, P, p.t > 0 && (p.got || 0) * 2 < p.left);
  } else if (p.warned) {
    if (p.t <= 0) {
      p.on = true;
      p.harm = 0;
      p.k = 0;
      p.tk = 0;
      p.t = P.secs;
      p.n++;
      P.start?.(w, p);
      w.emit('peril', { kind, st: 'on' });
    }
  } else if (p.t <= 0) {
    p.warned = true;
    p.t = WARN;
    w.emit('peril', { kind, st: 'warn' });
    for (const v of s.villages) if (w.town(v, 'bell')) w.emit('sfx', { name: 'bell', x: v.x, z: v.z });
  }
}
function finish(w, p, P, stopped, who) {
  P.end?.(w, stopped);
  // A settled giant keeps the worst of it away.
  const calm = w.s.titan?.done ? 1.8 : 1;
  Object.assign(p, { on: false, warned: false, t: P.gap * calm * (0.85 + w.rand() * 0.4), passed: p.passed + 1 });
  if (stopped) {
    p.stopped++;
    const v = [...w.s.villages].sort((a, b) => a.love + a.fear - b.love - b.fear)[0];
    w.deed(who || 'god', 'shelter', v.x, v.z);
  } else for (const v of w.s.villages) if (v.fear > v.love && !w.warded(v.x, v.z)) v.fear = Math.min(100, v.fear + 4); // they think it was you
  w.emit('peril', { kind: w.isle.hazard, st: stopped ? 'stopped' : 'over', harm: p.harm || 0 });
}
// A miracle landed. Does the weather mind?
export function perilFeels(w, who, m, x, z) {
  const p = w.s.peril,
    P = PERILS[w.isle.hazard];
  if (p && (p.on || p.warned) && P.stops.includes(m) && P.where(w, x, z)) finish(w, p, P, true, who);
}
// Noise breaks a silence, whoever makes it.
export function perilHears(w, who, type) {
  const p = w.s.peril;
  if (p?.on && w.isle.hazard === 'silence' && (type === 'dance' || type === 'scare' || type === 'wrestle'))
    finish(w, p, PERILS.silence, true, who);
}

const gotAway = (w, t) => {
  w.fx('poof', t.x, t.z);
  w.remove(t);
  if (w.s.peril) w.s.peril.got = (w.s.peril.got || 0) + 1;
};
// Little shadows with sticky fingers.
export function stepMurk(w, t, dt) {
  t.hop += dt;
  if (t.dazed > 0) {
    t.dazed -= dt;
    return;
  }
  const v = villageOf(w, t.vid),
    store = w.storeOf(t.vid),
    c = w.s.creature;
  let tx = store.x,
    tz = store.z,
    speed = 2.6;
  if (t.loot) {
    const a = Math.atan2(t.z - v.z, t.x - v.x);
    tx = v.x + Math.cos(a) * 45;
    tz = v.z + Math.sin(a) * 45;
    speed = 3.6;
  }
  const scared =
    c && c.anim !== 'sleep' && dist2(c.x, c.z, t.x, t.z) < 5 + c.size * 1.5
      ? c
      : w.s.charms.find((o) => o.m === 'ward' && dist2(o.x, o.z, t.x, t.z) < o.r + 1) ||
        (!t.loot && w.s.buildings.find((b) => b.kind === 'lamp' && b.progress >= 1 && dist2(b.x, b.z, t.x, t.z) < 17));
  if (scared) {
    tx = t.x + (t.x - scared.x) * 5;
    tz = t.z + (t.z - scared.z) * 5;
    speed = 4.2;
  }
  const d = dist2(t.x, t.z, tx, tz),
    a = Math.atan2(tx - t.x, tz - t.z);
  if (d < 2.4 && !scared) {
    if (t.loot) {
      gotAway(w, t);
      return;
    }
    const n = Math.min(6, v.food);
    if (n < 0.5) {
      w.fx('poof', t.x, t.z);
      w.remove(t);
      return;
    }
    v.food -= n;
    t.loot = n;
    hurt(w);
    w.fx('nibble', t.x, t.z);
    w.emit('sfx', { name: 'giggle', x: t.x, z: t.z });
    return;
  }
  t.ry = a;
  const nx = t.x + Math.sin(a) * speed * dt,
    nz = t.z + Math.cos(a) * speed * dt;
  if (w.h(nx, nz) > 0.3) {
    t.x = clamp(nx, -110, 110);
    t.z = clamp(nz, -110, 110);
  } else if (t.loot) return gotAway(w, t);
  t.y = w.h(t.x, t.z);
}
