// Knots: old contraptions in the rooms behind the stone doors, each one tied shut by whoever held the islands before you.
// Seven kinds, all plain data. Every kind can say what moves do, whether it's undone, and how to undo it from wherever you
// are, which is where hints come from and how the tests know that none of them is impossible. No drawing in here.
// Levels 0 to 4 are made on the spot. Levels 5 to 9 have a few more rules in them, take too long to make while somebody waits,
// and come ready made from raveldata.js (tools/knotgen.mjs makes them, tools/ravel.mjs picks them).
import { makeRng } from '../util.js';
import { POOL } from './raveldata.js';

export const TOP = 9;
const DX = [1, 0, -1, 0],
  DY = [0, 1, 0, -1]; // east, south, west, north
const inside = (d, x, y) => x >= 0 && y >= 0 && x < d.w && y < d.h;
const shuffle = (r, a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const sum = (a) => a.reduce((n, v) => n + v, 0);
const bitCount = (n) => {
  let c = 0;
  while (n) {
    n &= n - 1;
    c++;
  }
  return c;
};
// The board as one string, and where things are on it, worked out once for each board.
const CHARS = new WeakMap(),
  flat = (d) => {
    let c = CHARS.get(d.rows);
    if (!c) CHARS.set(d.rows, (c = d.rows.join('')));
    return c;
  };
const FOUND = new WeakMap(),
  spots = (d, k) => {
    let m = FOUND.get(d.rows);
    if (!m) FOUND.set(d.rows, (m = {}));
    return (m[k] ||= [...flat(d)].map((c, i) => (k.includes(c) ? i : -1)).filter((i) => i >= 0));
  };

// ---- Glimmer: a lamp, turning mirrors, and buds that open in the light ----------------------------------------------
// / and \ are mirrors. a b turn, A B are stuck, s t turn and let half the light straight through. * is a bud, # a post.
// From level 5: z is a sleeper, which the light mustn't touch. From 6: pairs, mirrors roped together, so both turn. From 7: 1 2 3 4 is
// a moon lamp (east, south, west, north), and m is a moonflower, which only opens in moonlight. A bud only opens in lamplight.
const TURN = { '/': [3, 2, 1, 0], '\\': [1, 0, 3, 2] },
  GL = { a: ['/', 1, 0], b: ['\\', 1, 0], A: ['/', 0, 0], B: ['\\', 0, 0], s: ['/', 1, 1], t: ['\\', 1, 1] };
const LAMPS = '>v<^1234',
  mates = (d, i) => {
    const p = d.pairs?.find((q) => q.includes(i));
    return p || [i];
  };
const glimmer = {
  name: 'Glimmer',
  rule: 'Turn the mirrors so the lamp’s light reaches every bud.',
  start(d) {
    return { t: [...flat(d)].map((k) => (k in GL && GL[k][0] === '\\' ? 1 : 0)) };
  },
  // Where the light goes: a list of short runs (and whose light it is, 0 the lamp's, 1 the moon's), the buds it opens, and the
  // sleepers it wakes. `sure` is for the solver: the light stops at the first turning mirror that isn't in there, and says so.
  trace(d, s, sure) {
    const c = flat(d),
      lit = new Set(),
      woke = new Set(),
      runs = [],
      seen = new Set(),
      go = spots(d, LAMPS).map((i) => {
        const n = LAMPS.indexOf(c[i]);
        return [i % d.w, Math.floor(i / d.w), n % 4, n >> 2];
      });
    while (go.length) {
      let [x, y, dir, hue] = go.pop();
      let x0 = x,
        y0 = y;
      for (;;) {
        const nx = x + DX[dir],
          ny = y + DY[dir];
        if (!inside(d, nx, ny)) {
          runs.push([x0, y0, x + DX[dir] * 0.5, y + DY[dir] * 0.5, hue]);
          break;
        }
        const i = ny * d.w + nx,
          k = c[i],
          key = (i * 4 + dir) * 2 + hue;
        x = nx;
        y = ny;
        if (k === '.') continue;
        if (k === '#' || LAMPS.includes(k)) {
          runs.push([x0, y0, x - DX[dir] * 0.5, y - DY[dir] * 0.5, hue]);
          break;
        }
        if (k === (hue ? 'm' : '*')) lit.add(i);
        if (k === 'z') woke.add(i);
        if (!(k in GL)) continue;
        if (sure && GL[k][1] && !sure.has(i)) return { lit, woke, runs, ask: i };
        runs.push([x0, y0, x, y, hue]);
        x0 = x;
        y0 = y;
        if (seen.has(key)) break;
        seen.add(key);
        if (GL[k][2]) go.push([x, y, dir, hue]);
        dir = TURN[s.t[i] ? '\\' : '/'][dir];
      }
    }
    return { lit, woke, runs };
  },
  can: (d, s, i) => GL[flat(d)[i]]?.[1] === 1,
  play(d, s, i) {
    if (!this.can(d, s, i)) return false;
    for (const j of mates(d, i)) s.t[j] ^= 1;
    return true;
  },
  done(d, s) {
    const t = this.trace(d, s);
    return !t.woke.size && t.lit.size === spots(d, '*m').length;
  },
  // Follows the light, and only wonders about a mirror when the light gets to it. Calls `found` with each set of turns that works.
  search(d, s, found, least = () => 99) {
    const q = { t: [...s.t] },
      sure = new Set(),
      want = spots(d, '*m').length;
    const go = (turns) => {
      if (turns.length >= least()) return;
      const b = this.trace(d, q, sure);
      if (b.woke.size) return;
      if (b.ask === undefined) {
        if (b.lit.size === want) found(turns);
        return;
      }
      const g = mates(d, b.ask);
      for (const i of g) sure.add(i);
      go(turns);
      for (const i of g) q.t[i] ^= 1;
      go([...turns, b.ask]);
      for (const i of g) {
        q.t[i] ^= 1;
        sure.delete(i);
      }
    };
    go([]);
  },
  solve(d, s) {
    let best = null,
      n = 99;
    this.search(
      d,
      s,
      (t) => {
        best = t;
        n = t.length;
      },
      () => n,
    );
    return best;
  },
  ways(d) {
    let n = 0;
    this.search(d, this.start(d), () => {
      n++;
    });
    return n;
  },
  // Lights a path first and then hangs buds along it, so there's always an answer. How many answers decides how hard it is.
  gen(r, lv) {
    const w = [5, 6, 7, 7, 8][lv],
      h = [4, 5, 5, 6, 6][lv],
      mirrors = [4, 6, 8, 9, 10][lv],
      split = [0, 0, 1, 1, 2][lv],
      buds = [2, 3, 3, 4, 4][lv],
      g = [...Array(w * h)].map(() => '.'),
      spot = () => {
        for (;;) {
          const i = Math.floor(r() * w * h);
          if (g[i] === '.') return i;
        }
      };
    g[Math.floor(r() * h) * w] = '>';
    for (let k = 0; k < mirrors; k++) g[spot()] = k < split ? 's' : r() < 0.12 && lv > 1 ? 'A' : 'a';
    for (let k = 0; k < lv; k++) g[spot()] = '#';
    const d = { f: 'glimmer', w, h, rows: [] },
      rows = () => {
        d.rows = [...Array(h)].map((_, y) => g.slice(y * w, y * w + w).join(''));
      };
    rows();
    const s = this.start(d);
    s.t = s.t.map((_, i) => (g[i] in GL ? (r() < 0.5 ? 1 : 0) : 0));
    g.forEach((k, i) => {
      if (k === 'A') {
        g[i] = s.t[i] ? 'B' : 'A';
      }
    });
    const free = [];
    for (const [a, b, x, y] of this.trace(d, s).runs) {
      const n = Math.round(Math.hypot(x - a, y - b));
      for (let k = 1; k <= n; k++) {
        const i = Math.round(b + ((y - b) * k) / n) * w + Math.round(a + ((x - a) * k) / n);
        if (g[i] === '.' && !free.includes(i)) free.push(i);
      }
    }
    if (free.length < buds) return null;
    for (const i of shuffle(r, free.slice(-Math.max(buds, Math.ceil(free.length * 0.7)))).slice(0, buds)) g[i] = '*';
    g.forEach((k, i) => {
      if (k === 'a') g[i] = r() < 0.5 ? 'a' : 'b';
      if (k === 's') g[i] = r() < 0.5 ? 's' : 't';
    });
    rows();
    const a = this.solve(d, this.start(d));
    return a && a.length >= [2, 3, 4, 5, 5][lv] ? d : null;
  },
};

// ---- Runnel: channel stones to turn, so the water reaches every pool and spills nowhere -----------------------------
// t: each stone's openings the right way round (1 east, 2 south, 4 west, 8 north, 0 no stone). r: how far round it starts.
// src: where the springs are. want: which water a pool needs (1, 2 or 4). From level 5, x: stones with two channels that never meet,
// { which stone: 0 or 1, for which corners they join when it's the right way round }. They fit their neighbors either way, so only following the water tells.
const spin = (m, k) => ((m << k) | (m >> (4 - k))) & 15,
  PURE = (w) => w === 1 || w === 2 || w === 4;
const runnel = {
  name: 'Runnel',
  rule: 'Turn the stones so water runs through every one of them, fills every pool, and never spills.',
  rule2:
    'Two springs, one fresh and one salt. Fill every pool with its own, leave no stone dry, and never let them mix.',
  start: (d) => ({ r: [...d.r] }),
  now: (d, s, i) => spin(d.t[i], s.r[i]),
  // Which of a stone's channels an opening belongs to: always 0, except on the stones that have two.
  part: (d, s, i, k) => (d.x?.[i] === undefined ? 0 : ((k + 4 - ((s.r[i] + d.x[i]) % 2)) % 4) >> 1),
  // Which water has got where (0 none, then 1, 2 and 4, added up where they've mixed), and where it's spilling. half: the same for each channel.
  flow(d, s) {
    const half = d.t.map(() => [0, 0]),
      leaks = [];
    d.src.forEach((i0, c) => {
      const b = 1 << c,
        go = [[i0, 0]];
      half[i0][0] |= b;
      while (go.length) {
        const [i, p] = go.pop(),
          x = i % d.w,
          y = Math.floor(i / d.w),
          m = this.now(d, s, i);
        for (let k = 0; k < 4; k++)
          if (m & (1 << k) && this.part(d, s, i, k) === p) {
            const nx = x + DX[k],
              ny = y + DY[k],
              j = ny * d.w + nx,
              o = (k + 2) % 4;
            if (!inside(d, nx, ny) || !(this.now(d, s, j) & (1 << o))) {
              leaks.push([i, k]);
              continue;
            }
            const q = this.part(d, s, j, o);
            if (!(half[j][q] & b)) {
              half[j][q] |= b;
              go.push([j, q]);
            }
          }
      }
    });
    return { wet: half.map(([a, b]) => a | b), half, leaks };
  },
  // Stones with no water in them yet. Every one has to carry some.
  dry(d, s) {
    const { half } = this.flow(d, s);
    return d.t.map((m, i) => i).filter((i) => d.t[i] && (!half[i][0] || (d.x?.[i] !== undefined && !half[i][1])));
  },
  can: (d, s, i) => d.t[i] > 0 && (d.t[i] < 15 || d.x?.[i] !== undefined) && !d.fix?.includes(i),
  play(d, s, i) {
    if (!this.can(d, s, i)) return false;
    s.r[i] = (s.r[i] + 1) % 4;
    return true;
  },
  done(d, s) {
    const { half, leaks } = this.flow(d, s);
    return (
      !leaks.length &&
      d.t.every(
        (m, i) =>
          !m ||
          (PURE(half[i][0]) &&
            (d.x?.[i] === undefined || PURE(half[i][1])) &&
            (!d.want?.[i] || d.want[i] === half[i][0])),
      )
    );
  },
  solve(d, s) {
    const out = [];
    d.t.forEach((m, i) => {
      for (let k = 0; k < 4; k++)
        if (spin(m, (s.r[i] + k) % 4) === m && (d.x?.[i] === undefined || (s.r[i] + k) % 2 === 0)) {
          for (let n = 0; n < k; n++) out.push(i);
          break;
        }
    });
    return out;
  },
  gen(r, lv) {
    const w = [4, 5, 6, 6, 7][lv],
      h = [3, 4, 4, 5, 6][lv],
      two = lv === 2 || lv > 3,
      t = Array(w * h).fill(0),
      own = Array(w * h).fill(-1),
      holes = new Set();
    while (holes.size < lv) holes.add(Math.floor(r() * w * h));
    const src = two ? [0, w * h - 1] : [Math.floor(r() * h) * w];
    if (src.some((i) => holes.has(i))) return null;
    src.forEach((i, c) => {
      own[i] = c;
    });
    const edge = [...src];
    while (edge.length) {
      const e = r() < 0.65 ? edge.length - 1 : Math.floor(r() * edge.length),
        i = edge[e],
        x = i % w,
        y = Math.floor(i / w),
        ways = [0, 1, 2, 3].filter((k) => {
          const nx = x + DX[k],
            ny = y + DY[k],
            j = ny * w + nx;
          return nx >= 0 && ny >= 0 && nx < w && ny < h && own[j] < 0 && !holes.has(j);
        });
      if (!ways.length || bitCount(t[i]) > 2) {
        edge.splice(e, 1);
        continue;
      }
      const k = ways[Math.floor(r() * ways.length)],
        j = (y + DY[k]) * w + x + DX[k];
      t[i] |= 1 << k;
      t[j] |= 1 << ((k + 2) % 4);
      own[j] = own[i];
      edge.push(j);
    }
    if (t.some((m, i) => !m && !holes.has(i)) || src.some((i) => bitCount(t[i]) > 2)) return null;
    const d = { f: 'runnel', w, h, t, r: t.map((m) => (m ? Math.floor(r() * 4) : 0)), src };
    if (two) {
      d.want = t.map((m, i) => (bitCount(m) === 1 && !src.includes(i) ? own[i] + 1 : 0));
      if (Math.min(...[0, 1].map((c) => own.filter((o) => o === c).length)) < w * 1.5) return null;
    }
    return this.solve(d, this.start(d)).length > w * h * 0.8 ? d : null;
  },
};

// ---- Mobile: stones hung from arms that hang from arms. Every arm has to hang level -----------------------------------
// An arm is a list of [how far from the middle, what hangs there]: a hook's number, or another arm. w: the stones.
// From level 5, hide: a parcel, which stone it is that doesn't say what it weighs. From 6 a stone below 0 is a balloon, and pulls up.
// From 7 there's a stone more than there are hooks.
const HOOKS = new WeakMap();
const mobile = {
  name: 'Mobile',
  rule: 'Hang every stone so that all the arms are level. Further out pulls harder.',
  hooks(d) {
    let n = HOOKS.get(d.arm);
    if (!n) {
      const count = (a) => sum(a.map(([, c]) => (Array.isArray(c) ? count(c) : 1)));
      HOOKS.set(d.arm, (n = count(d.arm)));
    }
    return n;
  },
  start(d) {
    return { at: Array(this.hooks(d)).fill(-1) };
  },
  arms(d) {
    const out = [],
      walk = (a, up) => {
        out.push({ a, up });
        for (const [, c] of a) if (Array.isArray(c)) walk(c, a);
      };
    walk(d.arm, null);
    return out;
  },
  heavy(d, s, c) {
    return Array.isArray(c) ? sum(c.map(([, o]) => this.heavy(d, s, o))) : s.at[c] >= 0 ? d.w[s.at[c]] : 0;
  },
  // How hard an arm is pulled round: below 0 to the left, above 0 to the right.
  pull(d, s, a) {
    return sum(a.map(([x, c]) => x * this.heavy(d, s, c)));
  },
  can(d, s, m) {
    return Array.isArray(m) && m[0] >= 0 && m[0] < d.w.length && m[1] >= -1 && m[1] < this.hooks(d);
  },
  // Move a stone to a hook (or off, with -1). Whatever was there swaps places with it.
  play(d, s, m) {
    if (!this.can(d, s, m)) return false;
    const [st, to] = m,
      from = s.at.indexOf(st);
    if (from === to) return false;
    const was = to >= 0 ? s.at[to] : -1;
    if (from >= 0) s.at[from] = was;
    if (to >= 0) s.at[to] = st;
    return true;
  },
  done(d, s) {
    return s.at.every((v) => v >= 0) && this.arms(d).every(({ a }) => this.pull(d, s, a) === 0);
  },
  // Every answer there is, trying the lowest arms first so that wrong ones are dropped early.
  all(d, most = 50) {
    const order = this.arms(d)
        .map(({ a }) => a)
        .reverse(),
      hooks = (a) => a.flatMap(([, c]) => (Array.isArray(c) ? hooks(c) : [c])),
      need = order.map(hooks),
      slots = [...new Set(need.flat())],
      check = slots.map((_, i) =>
        order.filter(
          (_, k) => need[k].every((h) => slots.indexOf(h) <= i) && need[k].some((h) => slots.indexOf(h) === i),
        ),
      ),
      s = this.start(d),
      used = d.w.map(() => false),
      out = [];
    const go = (i) => {
      if (out.length >= most) return;
      if (i === slots.length) {
        out.push([...s.at]);
        return;
      }
      const tried = new Set();
      for (let k = 0; k < d.w.length; k++)
        if (!used[k] && !tried.has(d.w[k])) {
          tried.add(d.w[k]);
          used[k] = true;
          s.at[slots[i]] = k;
          if (check[i].every((a) => this.pull(d, s, a) === 0)) go(i + 1);
          used[k] = false;
          s.at[slots[i]] = -1;
        }
    };
    go(0);
    return out;
  },
  solve(d, s) {
    const near = this.all(d)
      .map((a) => [a.filter((k, i) => s.at[i] < 0 || d.w[s.at[i]] !== d.w[k]).length, a])
      .sort((p, q) => p[0] - q[0])[0];
    if (!near) return null;
    const q = { at: [...s.at] },
      out = [];
    near[1].forEach((k, hook) => {
      if (q.at[hook] >= 0 && d.w[q.at[hook]] === d.w[k]) return;
      const free = d.w.findIndex((v, i) => v === d.w[k] && !q.at.some((o, h) => o === i && d.w[near[1][h]] === v));
      const m = [free, hook];
      out.push(m);
      this.play(d, q, m);
    });
    return out;
  },
  gen(r, lv) {
    let n = 0;
    const far = () => 1 + Math.floor(r() * 4),
      leaf = () => n++,
      arm = (l, rt) => {
        const a = new Set(),
          pick = (sg) => {
            let x;
            do x = sg * far();
            while (a.has(x));
            a.add(x);
            return x;
          };
        return [...l.map((c) => [pick(-1), c]), ...rt.map((c) => [pick(1), c])].sort((p, q) => p[0] - q[0]);
      };
    const two = () => arm([leaf()], [leaf()]),
      three = () => (r() < 0.5 ? arm([leaf(), leaf()], [leaf()]) : arm([leaf()], [leaf(), leaf()])),
      a = [
        () => arm([leaf(), leaf()], [leaf(), leaf()]),
        () => arm([two()], [leaf(), leaf()]),
        () => arm([two()], [three()]),
        () => arm([two()], [three(), leaf()]),
        () => arm([three(), leaf()], [arm([two()], [leaf()])]),
      ][lv]();
    const w = [];
    while (w.length < n) {
      const v = 1 + Math.floor(r() * (5 + lv * 1.5));
      if (w.filter((o) => o === v).length < 2) w.push(v);
    }
    const d = { f: 'mobile', arm: a, w: w.sort((p, q) => p - q) };
    return this.all(d, 2).length === 1 && new Set(w).size > 2 ? d : null;
  },
};

// ---- Slide: your creature on ice. Once it's off it doesn't stop until something stops it -------------------------------
// # rock, o a berry, D the den (it only goes in once it has every berry), ~ thin ice, which turns to slush and stops it next time.
// From level 5, O is a snowball: run into it and you stop, and it rolls off the same way until something stops that. It won't go in the den.
const slide = {
  name: 'Slide',
  rule: 'Send {n} sliding. Pick up every berry, then get to the den.',
  rule2:
    'Pick up every berry, then get to the den. Thin ice turns to slush once it’s been crossed, and slush stops {n}.',
  start(d) {
    const b = spots(d, 'O');
    return { at: flat(d).indexOf('S'), got: 0, slush: 0, ...(b.length ? { balls: [...b] } : {}) };
  },
  marks: (d, k) => spots(d, k),
  // Where it would go: every square on the way. roll: which snowball it sends off, and that one's way.
  path(d, s, dir) {
    const c = flat(d),
      fruit = spots(d, 'o'),
      thin = spots(d, '~'),
      all = (1 << fruit.length) - 1,
      B = s.balls;
    let { at, got, slush } = s,
      roll = null,
      balls = B;
    const way = [at],
      crossed = [];
    const on = (i) => {
      const x = (i % d.w) + DX[dir],
        y = Math.floor(i / d.w) + DY[dir];
      if (!inside(d, x, y)) return -1;
      const j = y * d.w + x;
      return c[j] === '#' ? -1 : j;
    };
    for (;;) {
      const i = on(at);
      if (i < 0) break;
      const b = B ? B.indexOf(i) : -1;
      if (b >= 0) {
        const go = [i];
        let j = i;
        for (;;) {
          const k = on(j);
          if (k < 0 || c[k] === 'D' || B.includes(k)) break;
          j = k;
          go.push(j);
          const t = thin.indexOf(j);
          if (t >= 0 && slush & (1 << t)) break;
        }
        if (go.length > 1) {
          roll = [b, go];
          balls = B.map((v, n) => (n === b ? j : v));
        }
        break;
      }
      at = i;
      way.push(i);
      const f = fruit.indexOf(i),
        t = thin.indexOf(i);
      if (f >= 0) got |= 1 << f;
      if (c[i] === 'D' && got === all) break;
      if (t >= 0) {
        if (slush & (1 << t)) break;
        crossed.push(t);
      }
    }
    for (const t of crossed) slush |= 1 << t;
    return { way, at, got, slush, balls, roll };
  },
  can: (d, s, dir) => dir >= 0 && dir < 4,
  // Gives back the way it went, with `roll` on it if a snowball went anywhere.
  play(d, s, dir) {
    if (!this.can(d, s, dir) || this.done(d, s)) return false;
    const p = this.path(d, s, dir);
    if (p.way.length < 2 && !p.roll) return false;
    Object.assign(s, { at: p.at, got: p.got, slush: p.slush });
    if (p.balls) s.balls = p.balls;
    p.way.roll = p.roll;
    return p.way;
  },
  done: (d, s) => flat(d)[s.at] === 'D' && s.got === (1 << spots(d, 'o').length) - 1,
  // null when there's no way from here, and false when it gave up looking, which isn't the same thing.
  solve(d, s, most = 300000) {
    const N = d.w * d.h,
      key = (q) => {
        let k = q.at + N * (q.got + 32 * q.slush);
        if (q.balls) {
          k *= N * N;
          const [a, b = 0] = q.balls;
          k += a < b ? a * N + b : b * N + a;
        }
        return k;
      };
    if (this.done(d, s)) return [];
    const from = new Map([[key(s), -1]]),
      go = [s],
      back = [-1],
      by = [0];
    for (let n = 0; n < go.length; n++) {
      if (n >= most) return false;
      for (let dir = 0; dir < 4; dir++) {
        const p = this.path(d, go[n], dir);
        if (p.way.length < 2 && !p.roll) continue;
        const k = key(p);
        if (from.has(k)) continue;
        from.set(k, n);
        if (this.done(d, p)) {
          const out = [dir];
          for (let m = n; back[m] >= 0; m = back[m]) out.unshift(by[m]);
          return out;
        }
        go.push({ at: p.at, got: p.got, slush: p.slush, balls: p.balls });
        back.push(n);
        by.push(dir);
      }
    }
    return null;
  },
  gen(r, lv) {
    const w = [7, 8, 9, 10, 11][lv],
      h = [6, 7, 7, 8, 8][lv],
      g = Array(w * h).fill('.'),
      spot = () => {
        for (;;) {
          const i = Math.floor(r() * w * h);
          if (g[i] === '.') return i;
        }
      };
    for (let k = 0; k < Math.round(w * h * (0.13 + r() * 0.06)); k++) g[spot()] = '#';
    g[spot()] = 'S';
    g[spot()] = 'D';
    for (let k = 0; k < [0, 1, 2, 2, 3][lv]; k++) g[spot()] = 'o';
    for (let k = 0; k < [0, 0, 0, 3, 4][lv]; k++) g[spot()] = '~';
    const d = { f: 'slide', w, h, rows: [...Array(h)].map((_, y) => g.slice(y * w, y * w + w).join('')) },
      a = this.solve(d, this.start(d), 9000);
    return a && a.length >= [5, 8, 10, 12, 13][lv] && a.length <= [8, 12, 15, 18, 22][lv] ? d : null;
  },
};

// ---- Bells: each one is roped to some others, and ringing it moves them all on a step -------------------------------
// ropes pull both ways. From level 5, one: ropes that only pull one way, [from, to]. From 6, mute: bells nobody can ring by hand.
// From 7, back: one-way ropes that set the far bell back a mood instead of on.
const bells = {
  name: 'Bells',
  rule: 'Ring a bell, and every bell roped to it changes too. Get them all glowing.',
  rule2: 'These bells have three moods: asleep, humming and glowing, and then asleep again. Get them all glowing.',
  start: (d) => ({ s: [...d.s] }),
  can: (d, s, i) => Number.isInteger(i) && i >= 0 && i < d.s.length && !d.mute?.includes(i),
  // What ringing one does: [which bell, how many moods on].
  acts: (d, i) => [
    [i, 1],
    ...d.ropes.filter((p) => p.includes(i)).map(([a, b]) => [a === i ? b : a, 1]),
    ...(d.one || []).filter(([a]) => a === i).map(([, b]) => [b, 1]),
    ...(d.back || []).filter(([a]) => a === i).map(([, b]) => [b, d.k - 1]),
  ],
  hits(d, i) {
    return this.acts(d, i).map(([j]) => j);
  },
  play(d, s, i) {
    if (!this.can(d, s, i)) return false;
    for (const [j, by] of this.acts(d, i)) s.s[j] = (s.s[j] + by) % d.k;
    return true;
  },
  done: (d, s) => s.s.every((v) => v === d.k - 1),
  // The order never matters, only how often each is rung, so this is sums: one for each bell, all at once, counting round in k. (k is 2 or 3.)
  sums(d, s) {
    const n = d.s.length,
      k = d.k,
      M = s.s.map((v) => [...Array(n).fill(0), (k - 1 - v + k) % k]),
      lead = [];
    for (let i = 0; i < n; i++)
      if (this.can(d, s, i)) for (const [j, by] of this.acts(d, i)) M[j][i] = (M[j][i] + by) % k;
    let row = 0;
    for (let c = 0; c < n; c++) {
      const p = M.findIndex((m, i) => i >= row && m[c]);
      if (p < 0) continue;
      [M[row], M[p]] = [M[p], M[row]];
      const f = M[row][c];
      M[row] = M[row].map((v) => (v * f) % k);
      M.forEach((m, i) => {
        if (i !== row && m[c]) {
          const g = k - m[c];
          for (let x = 0; x <= n; x++) m[x] = (m[x] + g * M[row][x]) % k;
        }
      });
      lead.push(c);
      row++;
    }
    if (M.some((m, i) => i >= row && m[n])) return null;
    const free = [];
    for (let i = 0; i < n; i++) if (this.can(d, s, i) && !lead.includes(i)) free.push(i);
    return { M, lead, free, n, k };
  },
  solve(d, s) {
    const S = this.sums(d, s);
    if (!S) return null;
    const { M, lead, free, n, k } = S;
    let best = null,
      least = 1e9;
    for (let t = 0; t < k ** Math.min(8, free.length); t++) {
      const c = Array(n).fill(0);
      let q = t;
      for (const i of free) {
        c[i] = q % k;
        q = Math.floor(q / k);
      }
      lead.forEach((l, r) => {
        let v = M[r][n];
        for (const i of free) v += (k - M[r][i]) * c[i];
        c[l] = v % k;
      });
      const z = sum(c);
      if (z < least) {
        least = z;
        best = c;
      }
    }
    return best.flatMap((c, i) => Array(c).fill(i));
  },
  gen(r, lv) {
    const n = [5, 7, 8, 7, 8][lv],
      k = lv > 2 ? 3 : 2,
      ropes = [],
      deg = Array(n).fill(0),
      want = Math.round(n * (0.9 + r() * 0.5));
    for (let t = 0; t < 90 && ropes.length < want; t++) {
      const a = Math.floor(r() * n),
        b = Math.floor(r() * n);
      if (a === b || deg[a] > 2 || deg[b] > 2 || ropes.some((p) => p.includes(a) && p.includes(b))) continue;
      ropes.push([Math.min(a, b), Math.max(a, b)]);
      deg[a]++;
      deg[b]++;
    }
    if (deg.some((v) => !v)) return null;
    const d = { f: 'bells', k, ropes, s: Array(n).fill(k - 1) },
      s = this.start(d);
    for (let i = 0; i < n; i++) for (let t = Math.floor(r() * k); t > 0; t--) this.play(d, s, i);
    d.s = s.s;
    const a = this.solve(d, s);
    return a && a.length >= [2, 4, 5, 6, 7][lv] && d.s.filter((v) => v === k - 1).length < n / 2 ? d : null;
  },
};

// ---- Shade: stack blocks so that both shadows fit the walls, using every block and no more ------------------------------
// back: how tall the shadow is along the back wall. side: along the side wall. no: squares where nothing can stand.
// From level 5, apart: no two towers side by side. From 7, posts: [square, how tall], towers that are there already and stay put.
const shade = {
  name: 'Shade',
  rule: 'Stack the blocks so both shadows fill the shapes on the walls. Use every block.',
  start(d) {
    const h = Array(d.n * d.n).fill(0);
    for (const [i, v] of d.posts || []) h[i] = v;
    return { h };
  },
  used: (d, s) => sum(s.h) - sum((d.posts || []).map(([, v]) => v)),
  cast(d, s) {
    return {
      back: d.back.map((_, x) => Math.max(...d.side.map((_, z) => s.h[z * d.n + x]))),
      side: d.side.map((_, z) => Math.max(...d.back.map((_, x) => s.h[z * d.n + x]))),
      used: this.used(d, s),
    };
  },
  beside: (d, i) =>
    [i % d.n < d.n - 1 ? i + 1 : -1, i % d.n ? i - 1 : -1, i + d.n < d.n * d.n ? i + d.n : -1, i - d.n].filter(
      (j) => j >= 0,
    ),
  // Towers that are too close to another one.
  touching(d, s) {
    return d.apart ? s.h.flatMap((v, i) => (v && this.beside(d, i).some((j) => s.h[j]) ? [i] : [])) : [];
  },
  // [square, 1] puts one on, [square, -1] takes one off.
  can(d, s, m) {
    if (!Array.isArray(m)) return false;
    const [i, by] = m;
    return (
      Math.abs(by) === 1 &&
      i >= 0 &&
      i < d.n * d.n &&
      !d.no.includes(i) &&
      !d.posts?.some(([p]) => p === i) &&
      (by > 0 ? s.h[i] < 5 && this.used(d, s) < d.blocks : s.h[i] > 0)
    );
  },
  play(d, s, m) {
    if (!this.can(d, s, m)) return false;
    s.h[m[0]] += Math.sign(m[1]);
    return true;
  },
  done(d, s) {
    const c = this.cast(d, s);
    return (
      c.used === d.blocks &&
      c.back.every((v, i) => v === d.back[i]) &&
      c.side.every((v, i) => v === d.side[i]) &&
      !this.touching(d, s).length
    );
  },
  // Every answer. There are never more blocks than it takes, so each tower is exactly as tall as the lower of its two shadows (any other
  // could be left out, and a block saved). So: take the shadow with the fewest places left that could make it, and try each.
  all(d, most = 400, budget = Infinity) {
    let steps = 0;
    const n = d.n,
      h = this.start(d).h,
      top = h.map((_, i) => Math.min(d.back[i % n], d.side[Math.floor(i / n)])),
      shut = h.map((v, i) => v > 0 || d.no.includes(i) || (d.apart && this.beside(d, i).some((j) => h[j]))),
      out = [];
    const needs = [
      ...d.back.map((v, x) => [v, d.side.map((_, z) => z * n + x)]),
      ...d.side.map((v, z) => [v, d.back.map((_, x) => z * n + x)]),
    ];
    const go = (left) => {
      if (out.length >= most || ++steps > budget) return;
      let pick = null,
        few = 99,
        a = 0,
        b = 0;
      for (let k = 0; k < needs.length; k++) {
        const [v, I] = needs[k];
        if (I.some((i) => h[i] === v)) continue;
        if (k < n) a += v;
        else b += v;
        const can = I.filter((i) => !shut[i] && top[i] === v);
        if (can.length < few) {
          few = can.length;
          pick = can;
        }
      }
      if (Math.max(a, b) > left) return;
      if (!pick) {
        if (!left) out.push([...h]);
        return;
      }
      const off = [];
      for (const i of pick) {
        if (top[i] <= left) {
          h[i] = top[i];
          const near = [i, ...(d.apart ? this.beside(d, i) : [])].filter((j) => !shut[j]);
          for (const j of near) shut[j] = true;
          go(left - top[i]);
          for (const j of near) shut[j] = false;
          h[i] = 0;
        }
        shut[i] = true;
        off.push(i);
      }
      for (const i of off) shut[i] = false;
    };
    go(d.blocks);
    return steps > budget ? null : out;
  },
  solve(d, s) {
    const near = this.all(d)
      .map((a) => [sum(a.map((v, i) => Math.abs(v - s.h[i]))), a])
      .sort((p, q) => p[0] - q[0])[0];
    if (!near) return null;
    const less = [],
      more = [];
    near[1].forEach((v, i) => {
      for (let k = s.h[i]; k > v; k--) less.push([i, -1]);
      for (let k = s.h[i]; k < v; k++) more.push([i, 1]);
    });
    return [...less, ...more];
  },
  gen(r, lv) {
    const n = [3, 3, 4, 4, 5][lv],
      tall = [3, 3, 4, 4, 4][lv],
      no = [];
    while (no.length < [1, 2, 4, 6, 9][lv]) {
      const i = Math.floor(r() * n * n);
      if (!no.includes(i)) no.push(i);
    }
    const h = Array(n * n)
        .fill(0)
        .map((_, i) => (no.includes(i) || r() < 0.45 ? 0 : 1 + Math.floor(r() * tall))),
      d = { f: 'shade', n, no, back: Array(n).fill(0), side: Array(n).fill(0), blocks: 0 },
      c = this.cast(d, { h });
    Object.assign(d, { back: c.back, side: c.side });
    if ([...c.back, ...c.side].includes(0) || new Set(c.back).size < 2) return null;
    // As few blocks as will do it, so a tower has to earn its place in both shadows.
    for (let b = Math.max(sum(c.back), sum(c.side)); b <= c.used; b++) {
      d.blocks = b;
      const a = this.all(d, 9);
      if (a.length)
        return a.length <= [3, 2, 2, 2, 2][lv] && b > Math.max(sum(c.back), sum(c.side)) - (lv < 1 ? 1 : 0) ? d : null;
    }
    return null;
  },
};

// ---- Stitch: one thread, from the needle to the knot, round every peg once --------------------------------------------
// S where it starts, E where it ends, . a peg, # no peg. cuts: pairs of pegs the thread can't go between.
// From level 5, a pair of 1s (or 2s) is a pair of buttonholes: in at one is out at the other. From 7, + is a stiff peg: straight past, no turning.
// way: the answer, on the ones that only have one.
const stitch = {
  name: 'Stitch',
  rule: 'Run one thread around every peg, once each, and finish at the gold one.',
  start(d) {
    return { p: [flat(d).indexOf('S')] };
  },
  pegs: (d) => [...flat(d)].filter((c) => c !== '#').length,
  twin(d, i) {
    const c = flat(d)[i];
    return c === '1' || c === '2' ? spots(d, c).find((j) => j !== i) : -1;
  },
  // The pegs beside one that nothing's been cut between.
  near(d, i) {
    const x = i % d.w,
      y = Math.floor(i / d.w),
      c = flat(d);
    return [0, 1, 2, 3]
      .filter((k) => inside(d, x + DX[k], y + DY[k]))
      .map((k) => (y + DY[k]) * d.w + x + DX[k])
      .filter((j) => c[j] !== '#' && !d.cuts?.some(([a, b]) => (a === i && b === j) || (a === j && b === i)));
  },
  // Where the thread can go from a peg, if it came from `was`.
  next(d, i, was = -1) {
    const c = flat(d)[i],
      t = this.twin(d, i);
    if (c === 'E') return [];
    if (t >= 0 && was !== t) return [t];
    const on = this.near(d, i).filter((j) => j !== was);
    return c === '+' && was >= 0 ? on.filter((j) => j === 2 * i - was) : on;
  },
  can(d, s, i) {
    const n = s.p.indexOf(i),
      e = s.p.length - 1;
    return n >= 0
      ? n < e && !(n === e - 1 && this.twin(d, i) === s.p[e])
      : this.next(d, s.p[e], s.p[e - 1]).includes(i);
  },
  // To a new peg, or back to one the thread has already been round, which unpicks everything after it. Both buttonholes go together.
  play(d, s, i) {
    if (!this.can(d, s, i)) return false;
    const n = s.p.indexOf(i),
      t = this.twin(d, i);
    if (n >= 0) s.p.length = n + (t >= 0 && s.p[n + 1] === t ? 2 : 1);
    else {
      s.p.push(i);
      if (t >= 0) s.p.push(t);
    }
    return true;
  },
  done(d, s) {
    return s.p.length === this.pegs(d) && flat(d)[s.p[s.p.length - 1]] === 'E';
  },
  solve(d, s) {
    if (d.way) {
      let n = 0;
      while (n < s.p.length && s.p[n] === d.way[n]) n++;
      return [
        ...(n < s.p.length ? [d.way[n - 1]] : []),
        ...d.way.slice(n).filter((i, k) => !(this.twin(d, i) >= 0 && this.twin(d, i) === d.way[n + k - 1])),
      ];
    }
    const c = d.rows.join(''),
      all = this.pegs(d),
      end = c.indexOf('E'),
      nx = [...c].map((k, i) => (k === '#' ? [] : this.near(d, i)));
    const from = (p) => {
      const on = new Uint8Array(c.length);
      for (const i of p) on[i] = 1;
      const path = [...p];
      let steps = 0;
      const go = () => {
        const at = path[path.length - 1];
        if (path.length === all) return at === end;
        if (at === end || steps++ > 60000) return false;
        // Cut off, or a peg with only one way left that isn't the end: no good.
        const seen = new Uint8Array(c.length),
          q = [end];
        seen[end] = 1;
        let n = 1;
        while (q.length)
          for (const j of nx[q.pop()])
            if (!on[j] && !seen[j]) {
              seen[j] = 1;
              n++;
              q.push(j);
            }
        if (n !== all - path.length) return false;
        let tight = 0;
        for (let i = 0; i < c.length; i++)
          if (c[i] !== '#' && !on[i] && i !== end) {
            let w = 0;
            for (const j of nx[i]) if (!on[j] || j === at) w++;
            if (w < 2) return false;
          }
        void tight;
        for (const j of nx[at]
          .filter((j) => !on[j])
          .sort((a, b) => nx[a].filter((k) => !on[k]).length - nx[b].filter((k) => !on[k]).length)) {
          on[j] = 1;
          path.push(j);
          if (go()) return true;
          path.pop();
          on[j] = 0;
        }
        return false;
      };
      return go() ? path : null;
    };
    for (let n = s.p.length; n > 0; n--) {
      const a = from(s.p.slice(0, n));
      if (a) return [...(n < s.p.length ? [s.p[n - 1]] : []), ...a.slice(n)];
    }
    return null;
  },
  gen(r, lv) {
    const w = [4, 5, 6, 6, 7][lv],
      h = [4, 5, 5, 6, 6][lv],
      c = Array(w * h).fill('.');
    for (let k = 0; k < [1, 3, 3, 4, 4][lv]; k++) c[Math.floor(r() * w * h)] = '#';
    const pegs = c.map((k, i) => (k === '.' ? i : -1)).filter((i) => i >= 0),
      [a, b] = shuffle(r, [...pegs]);
    c[a] = 'S';
    c[b] = 'E';
    const d = { f: 'stitch', w, h, rows: [...Array(h)].map((_, y) => c.slice(y * w, y * w + w).join('')), cuts: [] },
      way = this.solve(d, this.start(d));
    if (!way) return null;
    const line = [a, ...way],
      used = (i, j) => Math.abs(line.indexOf(i) - line.indexOf(j)) === 1;
    for (let k = 0; k < [2, 4, 5, 7, 8][lv]; k++) {
      const i = pegs[Math.floor(r() * pegs.length)],
        j = this.near(d, i).find((o) => !used(i, o));
      if (j !== undefined) d.cuts.push([i, j]);
    }
    return d;
  },
};

export const KINDS = { glimmer, runnel, mobile, slide, bells, shade, stitch };
// The same puzzle another way up: k is which way. Everything endless is made of these, so that two of the same are hard to spot.
export function turned(d, k) {
  const c = JSON.parse(JSON.stringify(d)),
    fx = k & 1,
    fy = (k >> 1) & 1,
    w = d.w,
    h = d.h,
    at = (i) => (fy ? h - 1 - Math.floor(i / w) : Math.floor(i / w)) * w + (fx ? w - 1 - (i % w) : i % w),
    put = (a) => {
      const o = [];
      a.forEach((v, i) => {
        o[at(i)] = v;
      });
      return o;
    };
  const sides = (m) =>
      [0, 1, 2, 3].reduce((n, b) => (m & (1 << b) ? n | (1 << (b % 2 ? (fy ? 4 - b : b) : fx ? 2 - b : b)) : n), 0),
    swap = (str, a, b) =>
      str.replace(/./g, (ch) => (a.includes(ch) ? b[a.indexOf(ch)] : b.includes(ch) ? a[b.indexOf(ch)] : ch));
  if (d.f === 'glimmer') {
    let s = put([...flat(d)]).join('');
    if (fx) s = swap(s, '>1', '<3');
    if (fy) s = swap(s, 'v2', '^4');
    if (fx !== fy) s = swap(s, 'aAs', 'bBt');
    c.rows = d.rows.map((_, y) => s.slice(y * w, y * w + w));
    if (d.pairs) c.pairs = d.pairs.map((p) => p.map(at));
  }
  if (d.f === 'slide' || d.f === 'stitch') {
    const s = put([...flat(d)]).join('');
    c.rows = d.rows.map((_, y) => s.slice(y * w, y * w + w));
    if (d.cuts) c.cuts = d.cuts.map((p) => p.map(at));
    if (d.way) c.way = d.way.map(at);
  }
  if (d.f === 'stitch' && k & 4) {
    c.rows = c.rows.map((q) => swap(q, 'S', 'E'));
    if (c.way) c.way.reverse();
  }
  if (d.f === 'runnel') {
    c.t = put(d.t).map(sides);
    c.r = put(d.t.map((m, i) => (fx !== fy && m ? (4 - d.r[i]) % 4 : d.r[i])));
    c.src = d.src.map(at);
    if (d.want) c.want = put(d.want);
    if (d.fix) c.fix = d.fix.map(at);
    if (d.x) c.x = Object.fromEntries(Object.entries(d.x).map(([i, o]) => [at(+i), fx !== fy ? 1 - o : o]));
  }
  if (d.f === 'mobile' && fx) {
    const flip = (a) => a.map(([x, o]) => [-x, Array.isArray(o) ? flip(o) : o]).reverse();
    c.arm = flip(d.arm);
  }
  if (d.f === 'bells') {
    const n = d.s.length,
      to = (i) => ((fx ? n - 1 - i : i) + (k >> 1)) % n,
      all = (a) => a.map((p) => p.map(to));
    c.s = [];
    d.s.forEach((v, i) => {
      c.s[to(i)] = v;
    });
    c.ropes = all(d.ropes);
    if (d.one) c.one = all(d.one);
    if (d.back) c.back = all(d.back);
    if (d.mute) c.mute = d.mute.map(to);
  }
  if (d.f === 'shade') {
    const n = d.n,
      to = (i) => {
        let x = i % n,
          z = Math.floor(i / n);
        if (fx) x = n - 1 - x;
        if (fy) z = n - 1 - z;
        return k & 4 ? x * n + z : z * n + x;
      };
    c.no = d.no.map(to);
    if (d.posts) c.posts = d.posts.map(([i, v]) => [to(i), v]);
    const b = fx ? [...d.back].reverse() : [...d.back],
      s = fy ? [...d.side].reverse() : [...d.side];
    c.back = k & 4 ? s : b;
    c.side = k & 4 ? b : s;
  }
  return c;
}
// A new one, never seen before. The same seed always gives the same knot. Above level 4 it's one of the ready-made ones, some way up.
export function newKnot(kind, level, seed) {
  if (level > 4) {
    const P = POOL[kind]?.[level] || [];
    return P.length ? turned(P[seed % P.length], Math.floor(seed / P.length) % 8) : null;
  }
  for (let again = 0; again < 30; again++) {
    const r = makeRng((seed + again * 7001) * 7919 + level * 31 + Object.keys(KINDS).indexOf(kind));
    for (let i = 0; i < 1500; i++) {
      const d = KINDS[kind].gen(r, level);
      if (d) return d;
    }
  }
  return null; // a few seeds never come to anything
}
export { BAKED as KNOTS } from './knotdata.js';
