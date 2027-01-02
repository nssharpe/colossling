// Makes Knots for levels 5 to 9, where each kind has a few more rules and the easy way of doing it stops working. Too slow for the
// page, so tools/ravel.mjs runs this ahead of time and keeps the good ones. Everything made here has one answer and no other (Slide
// has one shortest length instead), so that somebody who can see why a thing must be so is always right.
import { KINDS } from '../js/sim/knots.js';
import { makeRng } from '../js/util.js';
import { fits } from './knotplayers.mjs';

const DX = [1, 0, -1, 0],
  DY = [0, 1, 0, -1],
  sum = (a) => a.reduce((n, v) => n + v, 0),
  L = (lv, a) => a[lv - 5];
const shuffle = (r, a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const bits = (n) => {
    let c = 0;
    while (n) {
      n &= n - 1;
      c++;
    }
    return c;
  },
  rowsOf = (g, w, h) => [...Array(h)].map((_, y) => g.slice(y * w, y * w + w).join(''));

// plain: one lamp only, however hard it gets. There's a door whose name promises that.
function glimmer(r, lv, plain) {
  const F = KINDS.glimmer,
    w = L(lv, [8, 8, 9, 10, 10]),
    h = L(lv, [6, 6, 7, 7, 8]),
    turning = L(lv, [10, 12, 15, 17, 19]),
    halves = L(lv, [1, 2, 1, 2, 3]),
    stuck = L(lv, [1, 1, 2, 2, 2]),
    buds = plain ? 4 : L(lv, [3, 3, 2, 3, 3]),
    moons = plain ? 0 : L(lv, [0, 0, 2, 2, 2]),
    sleepers = L(lv, [2, 2, 3, 4, 5]),
    roped = L(lv, [0, 2, 2, 3, 4]),
    posts = L(lv, [3, 3, 4, 4, 4]);
  const g = Array(w * h).fill('.'),
    free = () => {
      for (;;) {
        const i = Math.floor(r() * w * h);
        if (g[i] === '.') return i;
      }
    };
  g[Math.floor(r() * h) * w] = '>';
  if (moons) g[Math.floor(r() * h) * w + w - 1] = '3';
  for (let k = 0; k < turning; k++) g[free()] = k < halves ? 's' : 'a';
  for (let k = 0; k < stuck; k++) g[free()] = 'A';
  for (let k = 0; k < posts; k++) g[free()] = '#';
  let d = { f: 'glimmer', w, h, rows: rowsOf(g, w, h) };
  const s = F.start(d),
    reach = (t) => new Set(F.trace(d, { t }).runs.map(([, , x, y]) => y * w + x)).size;
  let far = -1;
  for (let k = 0; k < 150; k++) {
    const t = s.t.map((_, i) => ('asA'.includes(g[i]) && r() < 0.5 ? 1 : 0)),
      n = reach(t);
    if (n > far) {
      far = n;
      s.t = t;
    }
  }
  g.forEach((k, i) => {
    if (k === 'A' && s.t[i]) g[i] = 'B';
  });
  d = { ...d, rows: rowsOf(g, w, h) };
  const over = (runs, hue) => {
    const o = [];
    for (const [a, b, x, y, c] of runs)
      if (c === hue) {
        const n = Math.round(Math.hypot(x - a, y - b));
        for (let k = 1; k <= n; k++) {
          const i = Math.round(b + ((y - b) * k) / n) * w + Math.round(a + ((x - a) * k) / n);
          if (g[i] === '.' && !o.includes(i)) o.push(i);
        }
      }
    return o;
  };
  const { runs } = F.trace(d, s),
    sun = over(runs, 0),
    moon = over(runs, 1),
    lit = (a, other, n) =>
      shuffle(
        r,
        a
          .slice(-Math.max(n + 1, Math.ceil(a.length * L(lv, [0.5, 0.42, 0.36, 0.3, 0.26]))))
          .filter((i) => !other.includes(i)),
      ).slice(0, n);
  const A = lit(sun, moon, buds),
    B = lit(moon, sun, moons);
  if (A.length < buds || B.length < moons) return null;
  for (const i of A) g[i] = '*';
  for (const i of B) g[i] = 'm';
  // Ropes join two mirrors the light uses, so that fixing one spoils the other.
  const used = [];
  for (const [, , x, y] of runs)
    if (Number.isInteger(x) && Number.isInteger(y)) {
      const i = y * w + x;
      if ('as'.includes(g[i]) && !used.includes(i)) used.push(i);
    }
  if (used.length < Math.max(6, roped * 2)) return null;
  const p = shuffle(r, [...used]).slice(0, roped * 2),
    pairs = [];
  while (p.length) pairs.push([p.pop(), p.pop()]);
  const want = [...s.t];
  for (let i = 0; i < want.length; i++)
    if ('as'.includes(g[i])) {
      const q = pairs.find((o) => o.includes(i));
      if (q) {
        if (q[0] !== i) continue;
        const f = r() < 0.5 ? 1 : 0;
        for (const j of q) want[j] = s.t[j] ^ f;
      } else want[i] = r() < 0.5 ? 1 : 0;
    }
  g.forEach((k, i) => {
    if (k === 'a') g[i] = want[i] ? 'b' : 'a';
    if (k === 's') g[i] = want[i] ? 't' : 's';
  });
  const make = () => ({ f: 'glimmer', w, h, rows: rowsOf(g, w, h), ...(pairs.length ? { pairs } : {}) }),
    others = () => {
      const o = [],
        e = make(),
        st = F.start(e),
        dark = new Set([...sun, ...moon]);
      let n = 0;
      F.search(
        e,
        st,
        (t) => {
          n++;
          const q = { t: [...st.t] };
          for (const i of t) F.play(e, q, i);
          if (n < 40)
            o.push(
              over(F.trace(e, q).runs, 0)
                .concat(over(F.trace(e, q).runs, 1))
                .filter((i) => !dark.has(i) && g[i] === '.'),
            );
        },
        () => (n > 400 ? 0 : 99),
      );
      return [n, o];
    };
  // Sleepers go where the other answers would put the light, until there aren't any.
  let n = 99;
  for (let k = 0; k <= sleepers; k++) {
    const [m, o] = others();
    n = m;
    if (k === sleepers || !n) break;
    const c = {};
    for (const a of o) for (const i of new Set(a)) c[i] = (c[i] || 0) + 1;
    const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
    if (!best) {
      if (n === 1) {
        const q = g.map((v, i) => (v === '.' && !sun.includes(i) && !moon.includes(i) ? i : -1)).filter((i) => i >= 0);
        g[q[Math.floor(r() * q.length)]] = 'z';
        continue;
      }
      return null;
    }
    g[best[0]] = 'z';
  }
  d = make();
  if (n !== 1) return null;
  const a = F.solve(d, F.start(d));
  return a && a.length >= L(lv, [5, 5, 6, 7, 8]) ? d : null;
}

// How many ways round the stones can go that work, up to `most`: settles what it can, then tries each way for the stone with fewest left.
export function runnelWays(d, most = 2, budget = 20000) {
  const F = KINDS.runnel;
  let n = 0,
    steps = 0;
  const open = (i, r, k) => (d.t[i] === 15 ? 1 : ((((d.t[i] << r) | (d.t[i] >> (4 - r))) & 15) >> k) & 1);
  const settle = (D, todo) => {
    while (todo.length) {
      const i = todo.pop(),
        x = i % d.w,
        y = Math.floor(i / d.w);
      for (let k = 0; k < 4; k++) {
        const nx = x + DX[k],
          ny = y + DY[k],
          j = ny * d.w + nx;
        if (nx < 0 || ny < 0 || nx >= d.w || ny >= d.h || !D[j]) continue;
        const keep = D[j].filter((q) => D[i].some((o) => open(i, o, k) === open(j, q, (k + 2) % 4)));
        if (!keep.length) return false;
        if (keep.length < D[j].length) {
          D[j] = keep;
          todo.push(j);
        }
      }
    }
    return true;
  };
  const go = (D) => {
    if (n >= most || steps++ > budget) return;
    let at = -1;
    D.forEach((R, i) => {
      if (R && R.length > 1 && (at < 0 || (d.t[i] === 15) < (d.t[at] === 15))) at = i;
    });
    if (at < 0) {
      if (F.done(d, { r: D.map((R) => (R ? R[0] : 0)) })) n++;
      return;
    }
    // Anything already joined up wrong can't be put right by turning what's left. Only worth looking once the plain stones are settled.
    if (d.t[at] === 15 && !sound(d, D)) return;
    for (const v of D[at]) {
      const E = [...D];
      E[at] = [v];
      if (settle(E, [at])) go(E);
    }
  };
  const D = fits(d);
  if (D.some((R) => R && !R.length)) return 0;
  go(D);
  return steps > budget ? 99 : n;
}
// With only two-channel stones left to settle: does any stretch already hold two waters, or go round in a ring with no spring on it?
function sound(d, D) {
  const F = KINDS.runnel,
    id = d.t.map((_, i) => [i * 2, i * 2 + 1]).flat(),
    find = (a) => {
      while (id[a] !== a) a = id[a] = id[id[a]];
      return a;
    },
    s = { r: D.map((R) => (R ? R[0] : 0)) },
    ends = {},
    set = (i) => D[i] && D[i].length === 1;
  for (let i = 0; i < d.t.length; i++) {
    if (!set(i)) continue;
    for (let k = 0; k < 2; k++) {
      const x = (i % d.w) + DX[k],
        y = Math.floor(i / d.w) + DY[k],
        j = y * d.w + x;
      if (x >= d.w || y >= d.h || !set(j) || !(F.now(d, s, i) & (1 << k))) continue;
      const a = find(i * 2 + F.part(d, s, i, k)),
        b = find(j * 2 + F.part(d, s, j, k + 2));
      if (a === b) {
        ends[a] = ends[a] || 0;
      }
      id[a] = b;
    }
  }
  const water = {},
    loose = {};
  for (let i = 0; i < d.t.length; i++) {
    if (!set(i)) continue;
    for (let p = 0; p < (d.x?.[i] === undefined ? 1 : 2); p++) {
      const a = find(i * 2 + p);
      const c = d.src.indexOf(i),
        w = c >= 0 ? 1 << c : d.want?.[i] || 0;
      water[a] = (water[a] || 0) | w;
      for (let k = 0; k < 4; k++)
        if (F.now(d, s, i) & (1 << k) && F.part(d, s, i, k) === p) {
          const x = (i % d.w) + DX[k],
            y = Math.floor(i / d.w) + DY[k],
            j = y * d.w + x;
          if (x >= 0 && y >= 0 && x < d.w && y < d.h && !set(j)) loose[a] = true;
        }
      if (c >= 0) loose['s' + a] = true;
    }
  }
  return Object.entries(water).every(([a, w]) => bits(w) < 2 && (loose[a] || loose['s' + a]));
}
function runnel(r, lv) {
  const F = KINDS.runnel,
    w = L(lv, [6, 7, 7, 8, 9]),
    h = L(lv, [6, 5, 6, 7, 7]),
    waters = L(lv, [1, 2, 2, 3, 3]),
    doubles = L(lv, [6, 6, 8, 11, 14]),
    N = w * h,
    src = [[Math.floor(r() * h) * w], [0, N - 1], [0, N - 1, w - 1]][waters - 1];
  const inner = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) inner.push(y * w + x);
  const X = {};
  for (const i of shuffle(r, inner)) {
    if (Object.keys(X).length >= doubles) break;
    if (src.includes(i)) continue;
    X[i] = r() < 0.5 ? 1 : 0;
  }
  const d = { f: 'runnel', w, h, t: Array(N).fill(0), r: Array(N).fill(0), src, x: X },
    id = [...Array(N * 2).keys()],
    find = (a) => {
      while (id[a] !== a) a = id[a] = id[id[a]];
      return a;
    },
    well = {};
  src.forEach((i, c) => {
    well[i * 2] = c;
  });
  for (const i in X) d.t[i] = 15;
  const node = (i, k) => i * 2 + F.part(d, d, i, k),
    join = (i, k) => {
      const j = i + DX[k] + DY[k] * w,
        a = find(node(i, k)),
        b = find(node(j, (k + 2) % 4));
      if (a === b || (well[a] !== undefined && well[b] !== undefined)) return false;
      id[a] = b;
      if (well[a] !== undefined) well[b] = well[a];
      if (X[i] === undefined) d.t[i] |= 1 << k;
      if (X[j] === undefined) d.t[j] |= 1 << ((k + 2) % 4);
      return true;
    };
  const E = [];
  for (let i = 0; i < N; i++)
    for (const k of [0, 1])
      if (k ? Math.floor(i / w) < h - 1 : i % w < w - 1) {
        const j = i + DX[k] + DY[k] * w;
        if (X[i] !== undefined || X[j] !== undefined) {
          if (!join(i, k)) return null;
        } else E.push([i, k]);
      }
  const deg = (i) => bits(d.t[i]);
  for (let pass = 0; pass < 2; pass++)
    for (const [i, k] of shuffle(r, E)) {
      const j = i + DX[k] + DY[k] * w,
        cap = (q) => deg(q) < (src.includes(q) ? 2 : pass || deg(q) < 2 ? 3 : 2);
      if (!(d.t[i] & (1 << k)) && cap(i) && cap(j)) join(i, k);
    }
  const roots = new Set();
  for (let i = 0; i < N; i++) {
    if (X[i] !== undefined) {
      roots.add(find(i * 2));
      roots.add(find(i * 2 + 1));
    } else if (d.t[i]) roots.add(find(i * 2));
    else return null;
  }
  if (roots.size !== waters || d.t.some((m, i) => m === 15 && X[i] === undefined)) return null;
  const size = Array(waters).fill(0);
  for (let i = 0; i < N; i++) size[well[find(i * 2)]]++;
  if (Math.min(...size) < N / waters / 2.2) return null;
  if (waters > 1) d.want = d.t.map((m, i) => (bits(m) === 1 && !src.includes(i) ? 1 << well[find(i * 2)] : 0));
  d.r = d.t.map(() => Math.floor(r() * 4));
  if (runnelWays(d) !== 1) return null;
  return d;
}

function mobile(r, lv) {
  const F = KINDS.mobile,
    U = [1.22, 0.58, 0.4];
  let n = 0;
  const leaf = () => n++,
    far = () => 1 + Math.floor(r() * 4),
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
    deep = () => (r() < 0.5 ? arm([two()], [leaf()]) : arm([leaf()], [two()])),
    deep3 = () => (r() < 0.5 ? arm([two()], [leaf(), leaf()]) : arm([leaf(), leaf()], [two()]));
  const A = L(lv, [
    () => (r() < 0.5 ? arm([deep3()], [three(), leaf()]) : arm([three(), leaf()], [deep3()])),
    () => (r() < 0.5 ? arm([deep(), leaf()], [deep3()]) : arm([deep3()], [deep(), leaf()])),
    () => arm([deep3(), leaf()], [deep3()]),
    () => arm([deep3(), leaf()], [deep3()]),
    () => arm([deep3(), leaf()], [deep3(), leaf()]),
  ])();
  // Nothing may hang in front of anything else.
  const wide = (a, x0, k, out) => {
      out.push([k, x0 + a[0][0] * U[k] - 0.3, x0 + a[a.length - 1][0] * U[k] + 0.3]);
      for (const [x, c] of a)
        if (Array.isArray(c)) wide(c, x0 + x * U[k], k + 1, out);
        else out.push([k + 1, x0 + x * U[k] - 0.34, x0 + x * U[k] + 0.34]);
      return out;
    },
    W = wide(A, 0, 0, []);
  if (
    W.some(([k, a, b], i) =>
      W.some(
        ([q, c, e], j) => j > i && k === q && a < e && c < b && !(b - a < 0.7 && e - c < 0.7 && Math.abs(a - c) > 0.55),
      ),
    )
  )
    return null;
  // Weights from the bottom up: all but one on each arm are anything, and the last is whatever makes it level.
  const extra = lv > 6 ? 1 : 0,
    air = L(lv, [0, 1, 1, 2, 2]),
    high = L(lv, [11, 12, 13, 14, 15]),
    on = Array(n).fill(0),
    any = () => (r() < air / n ? -1 - Math.floor(r() * 5) : 1 + Math.floor(r() * high));
  const level = (a) => {
      let t = 0;
      for (const [x, c] of a)
        if (Array.isArray(c)) {
          const v = level(c);
          if (v === null) return null;
          t += x * v;
        }
      const hooks = a.filter(([, c]) => !Array.isArray(c));
      for (let k = 0; k < 12; k++) {
        let m = t;
        hooks.slice(1).forEach(([x, c]) => {
          on[c] = any();
          m += x * on[c];
        });
        if (!hooks.length) return t ? null : sum(a.map(([, c]) => mass(c)));
        const [x, c] = hooks[0],
          v = -m / x;
        if (Number.isInteger(v) && v && v >= -6 && v <= high) {
          on[c] = v;
          return sum(a.map(([, q]) => mass(q)));
        }
      }
      return null;
    },
    mass = (c) => (Array.isArray(c) ? sum(c.map(([, q]) => mass(q))) : on[c]);
  if (level(A) === null || on.filter((v) => v < 0).length !== air) return null;
  const w = [...on];
  for (let k = 0; k < extra; k++) w.push(1 + Math.floor(r() * high));
  w.sort((p, q) => p - q);
  if (new Set(w).size < w.length - (lv > 7 ? 1 : 2)) return null;
  const d = { f: 'mobile', arm: A, w },
    all = F.all(d, 2);
  if (all.length !== 1) return null;
  if (sum(w) < 8) return null;
  const big = [...all[0]].filter((k) => w[k] > 2).sort((p, q) => w[p] - w[q]);
  d.hide = big[Math.floor(r() * big.length)];
  return d;
}

function slide(r, lv) {
  const F = KINDS.slide,
    w = L(lv, [9, 10, 11, 11, 12]),
    h = L(lv, [7, 8, 8, 8, 9]),
    g = Array(w * h).fill('.'),
    spot = (ok = () => true) => {
      for (let t = 0; t < 400; t++) {
        const i = Math.floor(r() * w * h);
        if (g[i] === '.' && ok(i)) return i;
      }
      return g.indexOf('.');
    };
  for (let k = 0; k < Math.round(w * h * (0.1 + r() * 0.07)); k++) g[spot()] = '#';
  g[spot()] = 'S';
  g[spot()] = 'D';
  for (let k = 0; k < L(lv, [2, 2, 3, 3, 4]); k++) g[spot()] = 'o';
  for (let k = 0; k < L(lv, [0, 3, 3, 4, 5]); k++) g[spot()] = '~';
  for (let k = 0; k < L(lv, [1, 1, 2, 2, 2]); k++)
    g[spot((i) => i % w > 0 && i % w < w - 1 && i >= w && i < w * h - w)] = 'O';
  const d = { f: 'slide', w, h, rows: rowsOf(g, w, h) },
    a = F.solve(d, F.start(d), 60000),
    [lo, hi] = L(lv, [
      [13, 17],
      [15, 20],
      [18, 24],
      [21, 29],
      [24, 36],
    ]);
  if (!a || a.length < lo || a.length > hi) return null;
  // The snowballs have to matter: with them gone there's no doing it, or it takes a different number of moves.
  const s = F.start(d);
  let shoves = 0;
  for (const m of a) if (F.play(d, s, m).roll) shoves++;
  return shoves >= L(lv, [1, 2, 2, 3, 3]) ? d : null;
}

function bells(r, lv) {
  const F = KINDS.bells,
    n = L(lv, [8, 9, 9, 10, 11]),
    k = 3,
    deg = Array(n).fill(0),
    P = [],
    pair = (most) => {
      for (let t = 0; t < 80; t++) {
        const a = Math.floor(r() * n),
          b = Math.floor(r() * n);
        if (a === b || deg[a] > most || deg[b] > most || P.some((p) => p.includes(a) && p.includes(b))) continue;
        P.push([a, b]);
        deg[a]++;
        deg[b]++;
        return [a, b];
      }
      return null;
    },
    many = (c) => [...Array(c)].map(() => pair(4)).filter(Boolean);
  const d = {
      f: 'bells',
      k,
      ropes: many(L(lv, [7, 9, 9, 11, 13])).map(([a, b]) => [Math.min(a, b), Math.max(a, b)]),
      one: many(L(lv, [5, 5, 4, 5, 5])),
    },
    back = many(L(lv, [0, 0, 3, 3, 4]));
  if (back.length) d.back = back;
  const pulls = (i) => F.acts(d, i).length - 1;
  const mute = L(lv, [0, 1, 1, 1, 2]),
    all = shuffle(r, [...Array(n).keys()]);
  if (mute) {
    const quiet = all.filter((i) => pulls(i) < 2);
    if (quiet.length > mute) return null;
    d.mute = [...quiet, ...all.filter((i) => !quiet.includes(i))].slice(0, mute).sort((a, b) => a - b);
  } else if (all.some((i) => pulls(i) < 2)) return null;
  if (!all.every((i) => all.some((j) => !d.mute?.includes(j) && j !== i && F.hits(d, j).includes(i)))) return null;
  d.s = Array(n).fill(k - 1);
  const s = F.start(d);
  for (let i = 0; i < n; i++) for (let t = Math.floor(r() * k); t > 0; t--) F.play(d, s, i);
  d.s = s.s;
  if (d.s.filter((v) => v === k - 1).length > n / 3) return null;
  const S = F.sums(d, F.start(d));
  if (!S || S.free.length) return null;
  const a = F.solve(d, F.start(d));
  return a.length >= L(lv, [8, 9, 9, 10, 11]) ? d : null;
}

function shade(r, lv) {
  const F = KINDS.shade,
    n = L(lv, [4, 5, 5, 6, 6]),
    tall = L(lv, [4, 4, 5, 5, 5]),
    no = shuffle(r, [...Array(n * n).keys()]).slice(0, L(lv, [1, 3, 2, 4, 3])),
    d = { f: 'shade', n, no, back: [], side: [], blocks: 0, apart: true },
    h = Array(n * n).fill(0);
  for (const i of shuffle(r, [...Array(n * n).keys()]))
    if (!no.includes(i) && !F.beside(d, i).some((j) => h[j]) && r() < 0.8) h[i] = 1 + Math.floor(r() * tall);
  const up = h.map((v, i) => i).filter((i) => h[i]),
    posts = shuffle(r, up)
      .slice(0, L(lv, [0, 0, 1, 1, 2]))
      .map((i) => [i, h[i]]);
  if (posts.length) d.posts = posts;
  const row = (z) => Math.max(...h.slice(z * n, z * n + n)),
    col = (x) => Math.max(...[...Array(n).keys()].map((z) => h[z * n + x]));
  d.back = [...Array(n).keys()].map(col);
  d.side = [...Array(n).keys()].map(row);
  if ([...d.back, ...d.side].includes(0) || new Set(d.back).size < 3 || new Set(d.side).size < 3) return null;
  const most = sum(h) - sum(posts.map(([, v]) => v)),
    got = (v, I) => posts.some(([i, p]) => p === v && I(i)),
    low = Math.max(
      sum(d.back.map((v, x) => (got(v, (i) => i % n === x) ? 0 : v))),
      sum(d.side.map((v, z) => (got(v, (i) => Math.floor(i / n) === z) ? 0 : v))),
    );
  let a = null;
  for (let b = low; b <= most; b++) {
    d.blocks = b;
    a = F.all(d, 2, 40000);
    if (!a || a.length) break;
  }
  if (!a?.length || d.blocks < low + L(lv, [1, 2, 2, 3, 3])) return null;
  // One answer is kept. Ground that only another answer builds on is made too rough to build on, until the first is all there is.
  const keep = a[Math.floor(r() * a.length)],
    spare = L(lv, [6, 9, 8, 12, 11]);
  while (a.length > 1) {
    const o = a.find((q) => q.some((v, i) => v !== keep[i])),
      I = o.map((v, i) => i).filter((i) => o[i] && !keep[i]);
    if (!I.length || no.length >= spare) return null;
    no.push(I[Math.floor(r() * I.length)]);
    a = F.all(d, 2, 40000);
    if (!a) return null;
  }
  no.sort((p, q) => p - q);
  return d;
}

// Every thread that works, up to `most`, or null if it ran out of steps.
export function threads(d, most = 2, budget = 60000) {
  const F = KINDS.stitch,
    c = d.rows.join(''),
    all = F.pegs(d),
    end = c.indexOf('E'),
    nx = [...c].map((k, i) => (k === '#' ? [] : F.near(d, i))),
    twin = [...c].map((_, i) => F.twin(d, i)),
    on = new Uint8Array(c.length),
    path = [c.indexOf('S')],
    out = [];
  on[path[0]] = 1;
  let steps = 0;
  const ways = (i) => {
    const o = [];
    for (const j of nx[i]) if (!on[j]) o.push(j);
    if (twin[i] >= 0 && !on[twin[i]]) o.push(twin[i]);
    return o;
  };
  const go = () => {
    const e = path.length - 1,
      at = path[e];
    if (path.length === all) {
      if (at === end) out.push([...path]);
      return;
    }
    if (at === end || steps++ > budget || out.length >= most) return;
    const seen = new Uint8Array(c.length),
      q = [end];
    seen[end] = 1;
    let n = 1;
    while (q.length)
      for (const j of ways(q.pop()))
        if (!seen[j]) {
          seen[j] = 1;
          n++;
          q.push(j);
        }
    if (n !== all - path.length) return;
    for (let i = 0; i < c.length; i++)
      if (c[i] !== '#' && !on[i] && i !== end) {
        let w = 0;
        for (const j of nx[i]) if (!on[j] || j === at) w++;
        if (twin[i] >= 0) {
          if (!w) return;
        } else if (w < 2) return;
        else if (c[i] === '+') {
          const free = (j) => nx[i].includes(j) && (!on[j] || j === at);
          if (!(free(i - 1) && free(i + 1)) && !(free(i - d.w) && free(i + d.w))) return;
        }
      }
    for (const j of F.next(d, at, path[e - 1])
      .filter((o) => !on[o])
      .sort((a, b) => ways(a).length - ways(b).length)) {
      on[j] = 1;
      path.push(j);
      go();
      path.pop();
      on[j] = 0;
    }
  };
  go();
  return steps > budget ? null : out;
}
function stitch(r, lv) {
  const F = KINDS.stitch,
    w = L(lv, [6, 7, 7, 8, 8]),
    h = L(lv, [6, 6, 7, 7, 8]),
    holes = L(lv, [1, 1, 2, 2, 2]),
    stiff = L(lv, [0, 0, 2, 4, 5]),
    c = Array(w * h).fill('.'),
    pick = (ok) => {
      const o = c.map((k, i) => (k === '.' && ok(i) ? i : -1)).filter((i) => i >= 0);
      return o[Math.floor(r() * o.length)];
    },
    apart = (a, b) => Math.abs((a % w) - (b % w)) + Math.abs(Math.floor(a / w) - Math.floor(b / w));
  for (let k = 0; k < L(lv, [2, 3, 3, 4, 4]); k++) c[Math.floor(r() * w * h)] = '#';
  for (let k = 1; k <= holes; k++) {
    const a = pick(() => true),
      b = pick((i) => i !== a && apart(a, i) > 2);
    if (b === undefined) return null;
    c[a] = c[b] = String(k);
  }
  c[pick(() => true)] = 'S';
  c[pick(() => true)] = 'E';
  // Any thread at all to begin with. Then whatever lets a second one work is cut, or made stiff, until only the first is left.
  let d = { f: 'stitch', w, h, rows: rowsOf(c, w, h), cuts: [] };
  const first = someThread(d, r);
  if (!first) return null;
  const at = (i) => first.indexOf(i),
    straight = first.filter(
      (i, k) => k && k < first.length - 1 && c[i] === '.' && first[k + 1] - i === i - first[k - 1],
    );
  for (const i of shuffle(r, straight).slice(0, stiff)) c[i] = '+';
  d = { ...d, rows: rowsOf(c, w, h) };
  const most = L(lv, [9, 11, 11, 12, 13]);
  for (let t = 0; t <= most; t++) {
    const o = threads(d, 2, 9000);
    if (!o) return null;
    const other = o.find((p) => p.some((i, k) => i !== first[k]));
    if (!other) {
      if (o.length !== 1) return null;
      d.way = first;
      return d;
    }
    if (t === most) return null;
    const E = other
      .slice(1)
      .map((i, k) => [other[k], i])
      .filter(([a, b]) => Math.abs(at(a) - at(b)) !== 1 && F.twin(d, a) !== b);
    if (!E.length) return null;
    d.cuts.push(E[Math.floor(r() * E.length)]);
  }
  return null;
}
function someThread(d, r) {
  const F = KINDS.stitch,
    turn = F.near;
  const mix = { ...d };
  void turn;
  const o = threads(mix, 1 + Math.floor(r() * 3), 4000);
  return o && o.length ? o[o.length - 1] : null;
}

export const HARD = { glimmer, runnel, mobile, slide, bells, shade, stitch };
// Keeps going until it has one, or `ms` is up.
export function hard(kind, lv, seed, ms = 20000, plain = false) {
  const r = makeRng(seed * 6007 + lv * 101 + Object.keys(HARD).indexOf(kind) * 13),
    end = Date.now() + ms;
  while (Date.now() < end)
    for (let i = 0; i < 20 && Date.now() < end; i++) {
      const d = HARD[kind](r, lv, plain);
      if (d) return d;
    }
  return null;
}
