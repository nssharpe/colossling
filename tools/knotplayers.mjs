// Somebody who plays Knots without ever thinking ahead: they do whatever looks best on the screen just now, now and then
// something else, and start over when they're stuck. How long that takes them is how hard a Knot is measured to be here.
// tools/knots.mjs chooses with it, tests/ravel.test.js checks the levels climb with it, and `node tools/knotplayers.mjs` prints a table.
import { KINDS as NOW, newKnot as make } from '../js/sim/knots.js';

export const dice = (seed) => {
  let x = (seed * 2654435761) >>> 0 || 1;
  return (n) => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x % n;
  };
};
const copy = (s) => {
    const o = {};
    for (const k in s) o[k] = Array.isArray(s[k]) ? [...s[k]] : s[k];
    return o;
  },
  rowsOf = (d) => d.rows.join('');
// Kinds where every move can be tried in the head: what could be done, and how good the result looks.
const LOOK = {
  glimmer: {
    moves: (F, d, s) => {
      const seen = new Set();
      for (const [, , x, y] of F.trace(d, s).runs) {
        const i = y * d.w + x;
        if (Number.isInteger(x) && Number.isInteger(y) && F.can(d, s, i)) seen.add(i);
      }
      return [...seen];
    },
    good: (F, d, s) => {
      const t = F.trace(d, s);
      return t.lit.size - (t.woke?.size || 0);
    },
  },
  mobile: {
    moves: (F, d, s) => s.at.flatMap((v, h) => d.w.map((_, k) => [k, h]).filter(([k]) => k !== v)),
    good: (F, d, s) => {
      let n = 0,
        off = 0;
      for (const { a } of F.arms(d)) {
        const p = Math.abs(F.pull(d, s, a));
        if (!p) n++;
        off += p;
      }
      return s.at.filter((v) => v >= 0).length * 100 + n * 4 - off * 0.25;
    },
  },
  bells: {
    full: (d) => d.s.length,
    moves: (F, d, s) => d.s.map((_, i) => i).filter((i) => F.can(d, s, i)),
    good: (F, d, s) => s.s.filter((v) => v === d.k - 1).length + s.s.reduce((a, v) => a + v, 0) * 0.1,
  },
  shade: {
    full: (d) => d.back.reduce((n, v) => n + v, 0) + d.side.reduce((n, v) => n + v, 0),
    moves: (F, d, s) => {
      const fixed = new Set([...d.no, ...(d.posts || []).map(([i]) => i)]),
        more = F.used(d, s) < d.blocks,
        M = [];
      s.h.forEach((v, i) => {
        if (fixed.has(i)) return;
        if (more && v < 5) M.push([i, 1]);
        if (v) M.push([i, -1]);
      });
      return M;
    },
    good: (F, d, s) => {
      let n = 0;
      const N = d.n,
        h = s.h;
      for (let a = 0; a < N; a++) {
        let x = 0,
          z = 0;
        for (let b = 0; b < N; b++) {
          if (h[b * N + a] > x) x = h[b * N + a];
          if (h[a * N + b] > z) z = h[a * N + b];
          if (d.apart && h[a * N + b]) {
            if (b < N - 1 && h[a * N + b + 1]) n -= 2;
            if (a < N - 1 && h[(a + 1) * N + b]) n -= 2;
          }
        }
        n +=
          Math.min(x, d.back[a]) -
          Math.max(0, x - d.back[a]) * 2 +
          Math.min(z, d.side[a]) -
          Math.max(0, z - d.side[a]) * 2;
      }
      return n;
    },
  },
};
// Runnel, worked out from the edges in: which ways round are left for each stone once every neighbor has had its say.
export const looks = (d, i, r) =>
  d.x?.[i] === undefined
    ? [0, 1, 2, 3].reduce((m, k) => (d.t[i] & (1 << k) ? m | (1 << ((k + r) % 4)) : m), 0)
    : 16 + ((r + d.x[i]) % 2);
export function fits(d) {
  const open = (i, r, k) => (d.t[i] === 15 ? 1 : (looks(d, i, r) >> k) & 1),
    D = d.t.map((m, i) => {
      if (!m) return null;
      const seen = new Set();
      return [0, 1, 2, 3].filter((r) => {
        const l = looks(d, i, r);
        if (seen.has(l)) return false;
        seen.add(l);
        return true;
      });
    });
  for (let again = true; again;) {
    again = false;
    D.forEach((R, i) => {
      if (!R) return;
      const keep = R.filter((r) =>
        [0, 1, 2, 3].every((k) => {
          const x = (i % d.w) + [1, 0, -1, 0][k],
            y = Math.floor(i / d.w) + [0, 1, 0, -1][k],
            on = open(i, r, k),
            j = y * d.w + x;
          if (x < 0 || y < 0 || x >= d.w || y >= d.h || !D[j]) return !on;
          return D[j].some((q) => open(j, q, (k + 2) % 4) === on);
        }),
      );
      if (keep.length < R.length) {
        D[i] = keep;
        again = true;
      }
    });
  }
  return D;
}
// A go at one: how many moves it took, or `most` if they never got there.
export function goAt(F, d, seed, most = 2000) {
  const r = dice(seed),
    pick = (a) => a[r(a.length)];
  let s = F.start(d),
    n = 0;
  if (LOOK[d.f]) {
    const L = LOOK[d.f];
    let since = 0,
      top = -1e9,
      last = null;
    const same = (a, b) => (Array.isArray(a) ? a[0] === b?.[0] && a[1] === b?.[1] : a === b);
    while (n < most) {
      let M = L.moves(F, d, s);
      if (!M.length) {
        s = F.start(d);
        n++;
        continue;
      }
      let m;
      if (M.length > 16) {
        for (let i = 0; i < 16; i++) {
          const j = i + r(M.length - i);
          [M[i], M[j]] = [M[j], M[i]];
        }
        M.length = 16;
      } // nobody weighs up fifty things at once
      if (r(5) === 0) m = pick(M);
      else {
        let best = -1e9,
          ties = [];
        for (const k of M) {
          if (last !== null && M.length > 1 && same(k, last)) continue;
          const q = copy(s);
          if (!F.play(d, q, k)) continue;
          const v = L.good(F, d, q);
          if ((!L.full || v >= L.full(d)) && F.done(d, q)) {
            ties = [k];
            break;
          }
          if (v > best) {
            best = v;
            ties = [k];
          } else if (v === best) ties.push(k);
        }
        m = ties.length ? pick(ties) : pick(M);
      }
      F.play(d, s, m);
      last = m;
      n++;
      if (F.done(d, s)) return n;
      const v = L.good(F, d, s);
      if (v > top) {
        top = v;
        since = 0;
      } else if (++since > 60) {
        s = F.start(d);
        since = 0;
        top = -1e9;
      }
    }
    return most;
  }
  if (d.f === 'runnel') {
    // works out every stone it can from its neighbors, as everybody does, then tries things with what's left
    const D = fits(d),
      set = (i, v) => {
        const was = s.r[i];
        s.r[i] = v;
        return (v - was + 4) % 4;
      };
    d.t.forEach((m, i) => {
      if (D[i]?.length === 1) {
        const o = D[i][0],
          k = [0, 1, 2, 3].find((t) => looks(d, i, (s.r[i] + t) % 4) === looks(d, i, o));
        n += set(i, (s.r[i] + k) % 4);
      }
    });
    if (F.done(d, s)) return n;
    const loose = d.t.map((m, i) => i).filter((i) => D[i]?.length > 1),
      good = () => {
        const { half, leaks } = F.flow(d, s);
        let g = 0;
        d.t.forEach((m, i) => {
          if (!m) return;
          for (const w of d.x?.[i] === undefined ? [half[i][0]] : half[i])
            g += w === 1 || w === 2 || w === 4 ? 1 : w ? -2 : 0;
          if (d.want?.[i] && half[i][0] && half[i][0] !== d.want[i]) g -= 2;
        });
        return g - leaks.length * 2;
      };
    let since = 0,
      top = -1e9;
    while (n < most) {
      if (since > 60) {
        for (const i of loose) n += set(i, pick(D[i]));
        since = 0;
        top = -1e9;
      }
      const cut = new Set(
          F.flow(d, s).leaks.flatMap(([i, k]) => {
            const x = (i % d.w) + [1, 0, -1, 0][k],
              y = Math.floor(i / d.w) + [0, 1, 0, -1][k];
            return x < 0 || y < 0 || x >= d.w || y >= d.h ? [i] : [i, y * d.w + x];
          }),
        ),
        near = loose.filter((i) => cut.has(i)),
        from = near.length && r(4) ? near : loose;
      let best = -1e9,
        ties = [];
      if (r(5) === 0) {
        const i = pick(loose);
        ties = [[i, pick(D[i])]];
      } else
        for (const i of from) {
          const was = s.r[i];
          for (const v of D[i])
            if (looks(d, i, v) !== looks(d, i, was)) {
              s.r[i] = v;
              const g = good() + (F.done(d, s) ? 1000 : 0);
              if (g > best) {
                best = g;
                ties = [[i, v]];
              } else if (g === best) ties.push([i, v]);
            }
          s.r[i] = was;
        }
      const [i, v] = pick(ties);
      n += set(i, v) || 1;
      if (F.done(d, s)) return n;
      const g = good();
      if (g > top) {
        top = g;
        since = 0;
      } else since++;
    }
    return most;
  }
  if (d.f === 'slide') {
    let since = 0,
      back = -1;
    while (n < most) {
      const M = [0, 1, 2, 3]
        .map((m) => {
          const q = copy(s);
          return [m, F.play(d, q, m) ? q : null];
        })
        .filter(([, q]) => q);
      if (!M.length || since > 45) {
        s = F.start(d);
        since = 0;
        back = -1;
        n++;
        if (!M.length) continue;
      }
      const win = M.find(([, q]) => F.done(d, q)),
        fruit = M.filter(([, q]) => q.got !== s.got),
        on = M.filter(([m]) => m !== back),
        [m] = win || (fruit.length && r(4) ? pick(fruit) : pick(on.length ? on : M));
      const was = s.got;
      if (!F.play(d, s, m)) continue;
      n++;
      if (F.done(d, s)) return n;
      back = (m + 2) % 4;
      since = s.got !== was ? 0 : since + 1;
    }
    return most;
  }
  // Stitch: goes for the peg with the fewest ways on, which is the one trick everybody finds.
  const c = rowsOf(d),
    all = F.pegs(d);
  while (n < most) {
    const e = s.p.length - 1,
      to = F.next(d, s.p[e], s.p[e - 1]).filter(
        (i) => !s.p.includes(i) && F.can(d, s, i) && (c[i] !== 'E' || s.p.length === all - 1),
      );
    if (!to.length) {
      s = F.start(d);
      n++;
      continue;
    }
    const left = (i) => (F.near ? F.near(d, i) : F.next(d, i)).filter((j) => !s.p.includes(j)).length,
      low = Math.min(...to.map(left)),
      m = r(4) ? pick(to.filter((i) => left(i) === low)) : pick(to);
    F.play(d, s, m);
    n++;
    if (F.done(d, s)) return n;
  }
  return most;
}
// { best: fewest moves, toil: how long a few players took (the middle one), lost: how many of them weren't done after 300 moves }
export function measure(d, { KINDS = NOW, goes = 9, most = 4000, seed = 1 } = {}) {
  const F = KINDS[d.f],
    T = [];
  for (let k = 0; k < goes; k++) T.push(goAt(F, d, seed * 977 + k * 31 + 5, most));
  T.sort((a, b) => a - b);
  return {
    best: F.solve(d, F.start(d))?.length ?? 0,
    toil: T[goes >> 1],
    lost: T.filter((n) => n > 300).length / goes,
  };
}
export const middle = (a) => {
  const b = [...a].sort((x, y) => x - y);
  return b[b.length >> 1];
};
if (process.argv[1]?.endsWith('knotplayers.mjs')) {
  const [kinds = 'all', lo = 0, hi = 4, many = 7, from] = process.argv.slice(2),
    lib = from ? await import(from) : { KINDS: NOW, newKnot: make };
  for (const kind of kinds === 'all' ? Object.keys(lib.KINDS) : kinds.split(','))
    for (let lv = +lo; lv <= +hi; lv++) {
      const R = [];
      for (let k = 0; k < many; k++) {
        const d = lib.newKnot(kind, lv, 500 + k * 13);
        if (d) R.push(measure(d, { KINDS: lib.KINDS }));
      }
      console.log(
        `${kind.padEnd(8)} ${lv}  moves ${String(middle(R.map((o) => o.best))).padStart(3)}  toil ${String(middle(R.map((o) => o.toil))).padStart(5)}  not done in 300 ${String(Math.round((R.reduce((a, o) => a + o.lost, 0) / R.length) * 100)).padStart(3)}%`,
      );
    }
}
