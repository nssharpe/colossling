// Small challenges marked by rings of standing stones. Play as often as you like; your best counts.
import { clamp, dist2, angleTo } from '../util.js';
import { newFolk } from './village.js';
import { giveFinery } from './growth.js';
import { dry } from './tales.js';
import { dropHeld, gait } from './creature.js';
import { giveWhelk } from './whelks.js';

// A looping path of gates around a point, kept to places a creature can run.
function gates(w, cx, cz, n, r0, r1, turns = 1) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = 0.7 + (i / n) * 6.283 * turns,
      r = r0 + (r1 - r0) * (0.5 + 0.5 * Math.sin(i * 2.3)),
      p = dry(w, cx + Math.cos(a) * r, cz + Math.sin(a) * r);
    out.push(p);
  }
  out.forEach((p, i) => {
    const q = out[i - 1] || { x: cx, z: cz };
    p.ry = angleTo(q.x, q.z, p.x, p.z);
  });
  return out;
}
const course = (n, r0, r1, turns) => ({
  start(w, T) {
    T.gates = gates(w, T.x, T.z, n, r0, r1, turns);
    T.i = 0;
    T.of = n;
  },
  step(w, T) {
    const g = T.gates[T.i],
      c = w.s.creature;
    if (g && dist2(c.x, c.z, g.x, g.z) < 5 + c.size * 0.6) {
      T.i++;
      T.n = T.i;
      ding(w, g);
    }
    return T.i >= T.gates.length;
  },
});
const ding = (w, p, name = 'ding') => {
  w.fx('ring', p.x, p.z, { y: (p.y ?? w.h(p.x, p.z)) + 2 });
  w.emit('sfx', { name, x: p.x, z: p.z });
};
const mine = (w, T, kind, x, z, extra) => {
  const e = w.addThing(kind, x, z, { trial: true, ...extra });
  (T.ids ||= []).push(e.id);
  return e;
};

// timed: finish as fast as you can. Otherwise: score as much as you can before the clock runs out.
// medals: bronze, silver, gold (seconds or points).
export const TRIALS = {
  rings: {
    name: 'Hoop run',
    timed: true,
    secs: 150,
    medals: [120, 85, 60],
    prize: 'anklets',
    text: 'Your creature has to run through seven hoops, in order. Point at each one and press C (or use the Call button).',
    pace: 6.5, // how fast a creature walks by the time it usually gets here
    ...course(7, 14, 30),
  },
  roundup: {
    name: 'Woollop roundup',
    timed: true,
    secs: 120,
    medals: [100, 70, 45],
    prize: 'basket',
    text: 'Six woollops, one pen. Pick them up and set them down inside the ring.',
    start(w, T) {
      T.pen = { x: T.x, z: T.z, r: 5 };
      T.of = 6;
      for (let i = 0; i < 6; i++) {
        const p = dry(w, T.x + Math.cos(i * 1.05) * (13 + (i % 3) * 3), T.z + Math.sin(i * 1.05) * (13 + (i % 3) * 3));
        mine(w, T, 'woollop', p.x, p.z, { hop: i, size: 1 });
      }
    },
    step(w, T) {
      let n = 0;
      for (const id of T.ids) {
        const e = w.get(id);
        if (!e) {
          n++;
          continue;
        }
        if (!e.pen && e.mode === 'rest' && dist2(e.x, e.z, T.x, T.z) < 5.2) {
          e.pen = { x: T.x, z: T.z, r: 2.5 };
          ding(w, e);
        }
        if (e.pen) n++;
      }
      T.n = n;
      return n >= 6;
    },
  },
  shapes: {
    name: 'Quick on the draw',
    secs: 60,
    medals: [6, 11, 16],
    text: 'Draw the shape you see. Then the next one. Then the next one. No Wonder needed.',
    start(w, T) {
      T.free = true;
      T.deck = Object.keys(w.s.god.skills);
      T.ask = T.deck[0];
    },
    draw(w, T, m) {
      if (m === T.ask) {
        T.n++;
        let k;
        do k = w.rand.pick(T.deck);
        while (k === T.ask && T.deck.length > 1);
        T.ask = k;
        w.emit('sfx', { name: 'ding' });
        return true;
      }
      T.slip = w.s.t;
      w.emit('sfx', { name: 'nope' });
      return true;
    },
  },
  brigade: {
    name: 'Bucket brigade',
    timed: true,
    secs: 100,
    medals: [80, 50, 30],
    prize: 'bell',
    text: 'Eight bonfires need putting out. Rain costs nothing until you’re done. If you know Frost, so does that.',
    start(w, T) {
      T.gift = ['rain', 'frost'];
      T.of = 8;
      T.fires = [...Array(8)].map((_, i) => ({
        ...dry(w, T.x + Math.cos(i * 0.785) * (9 + (i % 3) * 7), T.z + Math.sin(i * 0.785) * (9 + (i % 3) * 7)),
        hp: 1,
      }));
    },
    step(w, T, dt) {
      for (const f of T.fires)
        if (f.hp > 0) {
          if (w.s.clouds.some((c) => dist2(c.x, c.z, f.x, f.z) < 9)) f.hp -= dt * 0.7;
          if (w.s.charms.some((c) => c.m === 'frost' && dist2(c.x, c.z, f.x, f.z) < 8)) f.hp -= dt * 2;
          if (f.hp <= 0) {
            ding(w, f);
            w.fx('steam', f.x, f.z);
          }
        }
      T.n = T.fires.filter((f) => f.hp <= 0).length;
      return T.n >= 8;
    },
  },
  dash: {
    name: 'Snow dash',
    timed: true,
    secs: 170,
    medals: [120, 80, 48],
    pace: 8,
    prize: 'scarf',
    text: 'Ten hoops, the long way around. A well-rested creature with long legs has an advantage.',
    ...course(10, 18, 42),
  },
  snowballs: {
    name: 'Snowball gallery',
    secs: 60,
    medals: [5, 10, 16],
    text: 'Take a snowball from the heap and flick it at the targets. Hold, sweep, let go while your hand is still moving.',
    start(w, T) {
      T.heap = { x: T.x, z: T.z + 4, kind: 'snowball' };
      T.targets = [...Array(5)].map((_, i) => ({ i, up: 1, hit: 0 }));
      this.move(w, T);
    },
    move(w, T) {
      for (const g of T.targets) {
        const a = 3.6 + g.i * 0.42,
          r = 15 + (g.i % 2) * 5,
          k = Math.sin(T.t * 0.8 + g.i * 1.7) * 3;
        g.x = T.x + Math.cos(a) * r + k;
        g.z = T.z + Math.sin(a) * r;
        g.y = w.h(g.x, g.z) + 3 + (g.i % 3) * 1.2;
      }
    },
    step(w, T) {
      this.move(w, T);
      for (const g of T.targets) if (g.hit > 0 && w.s.t > g.hit) g.hit = 0;
      for (const id of T.ids || []) {
        const e = w.get(id);
        if (e?.mode === 'fly')
          for (const g of T.targets)
            if (!g.hit && Math.hypot(e.x - g.x, e.y - g.y, e.z - g.z) < 2.5) {
              g.hit = w.s.t + 1.6;
              T.n++;
              ding(w, g);
              w.fx('poof', e.x, e.z, { y: e.y });
              w.remove(e);
              break;
            }
      }
    },
  },
  haybed: {
    name: 'Hay diving',
    secs: 90,
    medals: [12, 25, 38],
    text: 'Six volunteers have asked to be thrown at the hay. The nearer the middle, the more points. They’ve signed a form.',
    start(w, T) {
      T.bed = dry(w, T.x + 26, T.z - 6);
      T.left = 6;
      for (let i = 0; i < 6; i++) {
        const v = w.nearest(w.s.villages, T.x, T.z),
          f = newFolk(w, v);
        Object.assign(f, {
          x: T.x + Math.cos(i) * 3,
          z: T.z + Math.sin(i) * 3,
          trial: true,
          diver: true,
          lost: true,
          name: 'A volunteer',
        });
        f.y = w.h(f.x, f.z);
        (T.ids ||= []).push(f.id);
      }
    },
    step(w, T) {
      for (const id of T.ids) {
        const f = w.get(id);
        if (!f || f.scored || f.mode !== 'walk' || dist2(f.x, f.z, T.x, T.z) < 9) continue;
        if (!f.thrown) {
          const a = w.rand() * 6.28;
          f.x = T.x + Math.cos(a) * 3;
          f.z = T.z + Math.sin(a) * 3;
          f.y = w.h(f.x, f.z);
          T.said = 'Thrown, please. It’s in the form.';
          continue;
        }
        f.scored = true;
        f.hp = 1;
        T.left--;
        const d = dist2(f.x, f.z, T.bed.x, T.bed.z),
          p = d < 1.6 ? 10 : d < 3 ? 7 : d < 5 ? 4 : d < 8 ? 2 : 0;
        T.n += p;
        T.said = p ? `${p} points!` : 'Missed. They’d like another go.';
        if (p) {
          ding(w, f);
          w.fx('hearts', f.x, f.z, { y: f.y + 1.5 });
        }
      }
      return T.left <= 0;
    },
  },
  pearls: {
    name: 'Pearl scramble',
    secs: 45,
    medals: [8, 14, 20],
    text: 'Pearls, everywhere, for forty-five seconds. Click them.',
    start(w, T) {
      for (let i = 0; i < 9; i++) this.drop(w, T);
    },
    drop(w, T) {
      const a = w.rand() * 6.28,
        p = dry(w, T.x + Math.cos(a) * (4 + w.rand() * 17), T.z + Math.sin(a) * (4 + w.rand() * 17));
      mine(w, T, 'item', p.x, p.z, { look: 'pearl', find: true, item: true, size: 1.3 });
    },
    step(w, T) {
      let out = 0;
      for (const id of T.ids) if (w.get(id)) out++;
      while (out++ < 9) this.drop(w, T);
    },
  },
  bowls: {
    name: 'Dune bowls',
    secs: 80,
    medals: [6, 12, 18],
    prize: 'goggles',
    text: 'Ten pins, all the boulders you like. Flick one down the dune. Knock over the lot and they stand up again.',
    start(w, T) {
      T.heap = { x: T.x, z: T.z + 3, kind: 'rock' };
      T.pins = [];
      const a = -1.9,
        o = dry(w, T.x + Math.cos(a) * 17, T.z + Math.sin(a) * 17);
      for (let r = 0, n = 0; r < 4; r++)
        for (let i = 0; i <= r; i++, n++)
          T.pins.push({
            x: o.x + Math.cos(a) * r * 1.7 + Math.cos(a + 1.57) * (i - r / 2) * 1.8,
            z: o.z + Math.sin(a) * r * 1.7 + Math.sin(a + 1.57) * (i - r / 2) * 1.8,
            down: 0,
          });
    },
    step(w, T) {
      for (const id of T.ids || []) {
        const e = w.get(id);
        if (!e || Math.hypot(e.vx, e.vz) < 3) continue;
        for (const p of T.pins)
          if (!p.down && dist2(p.x, p.z, e.x, e.z) < 1.5 && e.y < w.h(p.x, p.z) + 2.6)
            this.fall(w, T, p, Math.atan2(e.vx, e.vz));
      }
      for (const p of T.pins)
        if (p.down && !p.gone && w.s.t - p.down > 0.12 && w.s.t - p.down < 0.3)
          for (const q of T.pins)
            if (!q.down && dist2(p.x + Math.sin(p.a) * 1.4, p.z + Math.cos(p.a) * 1.4, q.x, q.z) < 1.25)
              this.fall(w, T, q, p.a + (w.rand() - 0.5));
      if (T.pins.every((p) => p.down && w.s.t - p.down > 1.4)) for (const p of T.pins) p.down = 0;
    },
    fall(w, T, p, a) {
      p.down = w.s.t;
      p.a = a;
      T.n++;
      ding(w, p, 'thud');
    },
  },
  dinner: {
    name: 'Dinner rush',
    secs: 90,
    medals: [4, 7, 11],
    prize: 'kite',
    text: 'Five tables, all shouting. Take each one what it’s asking for: food, wood for the fire, or a woollop to cuddle.',
    start(w, T) {
      T.heaps = [
        ['food', -5],
        ['wood', 0],
        ['woollop', 5],
      ].map(([kind, o]) => ({ kind, x: T.x + o, z: T.z + 3 }));
      T.tables = [...Array(5)].map((_, i) => ({
        ...dry(w, T.x + Math.cos(3.4 + i * 0.62) * 14, T.z + Math.sin(3.4 + i * 0.62) * 14),
        want: null,
        at: 0,
      }));
      this.ask(w, T);
    },
    ask(w, T) {
      for (const t of T.tables)
        if (!t.want && w.s.t > t.at) {
          t.want = w.rand.pick(['food', 'wood', 'woollop']);
          t.since = w.s.t;
        }
    },
    step(w, T) {
      this.ask(w, T);
      for (const id of T.ids || []) {
        const e = w.get(id);
        if (!e || e.mode !== 'rest') continue;
        const t = T.tables.find((o) => dist2(o.x, o.z, e.x, e.z) < 4);
        if (!t) continue;
        if (t.want === e.kind) {
          T.n++;
          t.want = null;
          t.at = w.s.t + 2;
          ding(w, t);
          w.fx('hearts', t.x, t.z, { y: w.h(t.x, t.z) + 2 });
        } else if (t.want) w.emit('sfx', { name: 'nope' });
        w.remove(e);
      }
    },
  },
  swat: {
    name: 'Murk swat',
    secs: 45,
    medals: [12, 20, 30],
    prize: 'lamphat',
    text: 'Murks are popping up all over the place. Click them before they duck.',
    start(w, T) {
      T.holes = [...Array(9)].map((_, i) => ({
        x: T.x + ((i % 3) - 1) * 6,
        z: T.z - 4 + (Math.floor(i / 3) - 1) * 6,
        up: 0,
        i,
      }));
      for (const h of T.holes) h.y = w.h(h.x, h.z);
    },
    step(w, T) {
      const pace = Math.max(0.42, 0.95 - T.t * 0.012);
      if (w.s.t > (T.next || 0)) {
        T.next = w.s.t + pace;
        const free = T.holes.filter((h) => !(h.up > w.s.t));
        if (free.length) {
          const h = w.rand.pick(free);
          h.up = w.s.t + pace * 2.1;
          h.from = w.s.t;
        }
      }
    },
    tap(w, T, h) {
      if (h.up > w.s.t) {
        h.up = 0;
        T.n++;
        w.fx('poof', h.x, h.z, { y: h.y + 1 });
        w.emit('sfx', { name: 'giggle', x: h.x, z: h.z });
      }
    },
  },
  shellsong: {
    name: 'Shell song',
    secs: 150,
    medals: [3, 6, 9],
    text: 'The shells sing a tune. Click them in the same order. It gets longer.',
    start(w, T) {
      T.shells = [...Array(5)].map((_, i) => ({
        i,
        x: T.x + Math.cos(3.5 + i * 0.6) * 8,
        z: T.z + Math.sin(3.5 + i * 0.6) * 8,
        lit: 0,
      }));
      for (const h of T.shells) h.y = w.h(h.x, h.z);
      T.song = [];
      this.more(w, T);
    },
    more(w, T) {
      let k;
      do k = Math.floor(w.rand() * 5);
      while (k === T.song[T.song.length - 1]);
      T.song.push(k);
      T.play = 0;
      T.at = w.s.t + 0.9;
      T.pos = 0;
    },
    step(w, T) {
      if (T.play < T.song.length && w.s.t > T.at) {
        const h = T.shells[T.song[T.play++]];
        h.lit = w.s.t + 0.5;
        w.emit('sfx', { name: `note${h.i}` });
        T.at = w.s.t + Math.max(0.36, 0.72 - T.song.length * 0.03);
      }
      return T.over;
    },
    tap(w, T, h) {
      if (T.play < T.song.length || w.s.t < T.at - 0.2) return;
      h.lit = w.s.t + 0.35;
      w.emit('sfx', { name: `note${h.i}` });
      if (T.song[T.pos] !== h.i) {
        w.emit('sfx', { name: 'nope' });
        T.said = 'Not quite. That’s the end of the song.';
        T.over = true;
        return;
      }
      if (++T.pos >= T.song.length) {
        T.n++;
        this.more(w, T);
      }
    },
  },
  finale: {
    name: 'The long way up',
    timed: true,
    secs: 260,
    medals: [220, 160, 115],
    text: 'Nine hoops to the top. Each one opens only when you draw the shape floating in it. Then send your creature through.',
    start(w, T) {
      T.free = true;
      T.gates = gates(w, 0, 0, 9, 62, 20, 1.6);
      T.gates.forEach((g, i) => {
        const k = 1 - i / 10,
          a = 1.57 + i * 0.9;
        Object.assign(g, dry(w, Math.cos(a) * 58 * k, Math.sin(a) * 58 * k));
        g.shut = w.rand.pick(Object.keys(w.s.god.skills));
      });
      T.i = 0;
      T.of = 9;
      T.ask = T.gates[0].shut;
    },
    draw(w, T, m) {
      const g = T.gates[T.i];
      if (!g?.shut) return true;
      if (m === g.shut) {
        g.shut = null;
        T.ask = null;
        ding(w, g);
      } else w.emit('sfx', { name: 'nope' });
      return true;
    },
    step(w, T) {
      const g = T.gates[T.i],
        c = w.s.creature;
      if (g && !g.shut && dist2(c.x, c.z, g.x, g.z) < 5 + c.size * 0.6) {
        T.i++;
        T.n = T.i;
        T.ask = T.gates[T.i]?.shut || null;
        ding(w, g);
      }
      return T.i >= 9;
    },
  },
};
const MEDAL = ['bronze', 'silver', 'gold'];

// Where the standing stones are: near the landing place, and beside the first village.
export function placeTrials(w) {
  const S = w.isle.spire,
    v = w.isle.villages[0],
    near = [
      [S.x - 16 * Math.sign(S.x || 1), S.z * 0.72],
      [v.x * 0.62, v.z * 0.62 + 8],
    ];
  if (w.s.isle === 'home') ((near[0] = [-24, -14]), (near[1] = [-14, 44]));
  w.s.spots.trials = w.isle.trials.map((id, i) => ({ id, ...dry(w, near[i][0], near[i][1]) }));
  // Room to play in.
  for (const e of [...w.s.things])
    if (
      (e.kind === 'tree' || e.kind === 'rock') &&
      e.mode === 'rest' &&
      !e.item &&
      w.s.spots.trials.some((s) => dist2(s.x, s.z, e.x, e.z) < 11)
    )
      w.remove(e);
}
// What each medal takes. A race is measured against how fast your creature is, so a colossus can't stroll to gold.
export function marks(w, id) {
  const D = TRIALS[id],
    c = w.s.creature;
  if (!D.pace || !c) return D.medals;
  const k = clamp(D.pace / gait(c), 0.2, 1);
  return D.medals.map((m) => Math.round(m * k));
}
export function startTrial(w, id) {
  const at = w.s.spots.trials.find((t) => t.id === id),
    c = w.s.creature;
  if (!at || !c || w.s.trial) return false;
  const T = (w.s.trial = { id, x: at.x, z: at.z, t: 0, n: 0, of: 0, count: 3 });
  TRIALS[id].start(w, T);
  // Somebody has to be near enough for your hand to work there.
  if (!w.canTouch(at.x, at.z) || TRIALS[id].timed) {
    if (dist2(c.x, c.z, at.x, at.z) > 40) {
      c.x = at.x + 5;
      c.z = at.z + 5;
    }
  }
  if (c.hold) dropHeld(w, c);
  c.plan = null;
  if (c.anim === 'sleep') {
    c.anim = 'idle';
    c.energy = Math.max(c.energy, 0.5);
  }
  const seat = T.gates ? { x: at.x + 5, z: at.z + 5 } : dry(w, at.x + 11, at.z - 4);
  c.order = { ...seat, t: 0, there: false }; // off to one side, out of the way
  w.emit('trial', { id, st: 'start' });
  return true;
}
export function stepTrial(w, dt) {
  const T = w.s.trial;
  if (!T) return;
  const D = TRIALS[T.id];
  if (T.count > 0) {
    const was = Math.ceil(T.count);
    T.count -= dt;
    if (Math.ceil(T.count) !== was) w.emit('sfx', { name: T.count > 0 ? 'tick' : 'ding' });
    return;
  }
  T.t += dt;
  const over = D.step?.(w, T, dt);
  if (over || T.t >= D.secs) endTrial(w, over || !D.timed);
}
export function endTrial(w, finished) {
  const T = w.s.trial;
  if (!T) return;
  const D = TRIALS[T.id],
    s = w.s;
  s.trial = null;
  for (const id of T.ids || []) {
    const e = w.get(id);
    if (e) {
      if (e.pen) e.pen = null;
      w.remove(e);
    }
  }
  let prize = null;
  const score = D.timed ? T.t : T.n,
    medal = !finished ? -1 : marks(w, T.id).reduce((m, at, i) => ((D.timed ? score <= at : score >= at) ? i : m), -1);
  const all = (s.medals ||= {}),
    was = all[T.id] || { medal: -1 },
    better = finished && (was.best === undefined || (D.timed ? score < was.best : score > was.best));
  if (better) all[T.id] = { best: Math.round(score * 10) / 10, medal: Math.max(medal, was.medal) };
  if (medal > was.medal) {
    s.god.wonder = Math.min(s.god.max, s.god.wonder + 30 * (medal + 1));
    const v = w.nearest(s.villages, T.x, T.z);
    w.deed('god', 'trial', v.x, v.z, 1 + medal * 0.25);
    if (medal >= 1 && D.prize && giveFinery(w, D.prize, true)) prize = D.prize;
  }
  if (medal === 2 && was.medal < 2) giveWhelk(w); // the first gold in each
  w.emit('trial', {
    id: T.id,
    st: 'end',
    score,
    medal: MEDAL[medal] || null,
    better,
    best: all[T.id]?.best,
    finished,
    prize,
  });
}
// The hand clicked near something the trial put out. Returns true if the trial used it.
export function trialTap(w, x, z) {
  const T = w.s.trial;
  if (!T || T.count > 0) return false;
  const D = TRIALS[T.id];
  const spots = D.tap && (T.holes || T.shells);
  if (spots) {
    const h = spots.reduce((a, b) => (dist2(b.x, b.z, x, z) < dist2(a.x, a.z, x, z) ? b : a));
    if (dist2(h.x, h.z, x, z) < 3.4) D.tap(w, T, h);
    return true;
  }
  return false;
}
// Taking something from a heap makes a new one, for as long as the trial lasts.
export function trialTake(w, x, z) {
  const T = w.s.trial;
  if (!T || T.count > 0 || w.hand.hold) return null;
  const h = [T.heap, ...(T.heaps || [])].filter(Boolean).find((o) => dist2(o.x, o.z, x, z) < 2.8);
  if (!h) return null;
  return mine(w, T, h.kind, h.x, h.z, {
    size: h.kind === 'snowball' ? 1 : h.kind === 'rock' ? 0.9 : 1,
    amount: 6,
    hop: 0,
    fromStore: true,
  });
}
export function trialDraw(w, m) {
  const T = w.s.trial;
  return !!(T && T.count <= 0 && TRIALS[T.id].draw && TRIALS[T.id].draw(w, T, m));
}
export const trialFree = (w, m) => !!w.s.trial && (w.s.trial.gift?.includes(m) || false);
export const trialClock = (w) => {
  const T = w.s.trial;
  return T ? clamp(TRIALS[T.id].secs - T.t, 0, 999) : 0;
};
