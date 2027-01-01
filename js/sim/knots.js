// Knots: old contraptions in the rooms behind the stone doors, each one tied shut by whoever held the islands before you.
// Seven kinds, all plain data. Every kind can say what moves do, whether it's undone, and how to undo it from wherever you
// are, which is where hints come from and how the tests know that none of them is impossible. No drawing in here.
import { makeRng } from '../util.js';

const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1]; // east, south, west, north
const inside = (d, x, y) => x >= 0 && y >= 0 && x < d.w && y < d.h;
const shuffle = (r, a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sum = (a) => a.reduce((n, v) => n + v, 0);
const bitCount = (n) => { let c = 0; while (n) { n &= n - 1; c++; } return c; };

// ---- Glimmer: a lamp, turning mirrors, and buds that open in the light ----------------------------------------------
// / and \ are mirrors. a b turn, A B are stuck, s t turn and let half the light straight through. * is a bud, # a post.
const TURN = { '/': [3, 2, 1, 0], '\\': [1, 0, 3, 2] }, GL = { a: ['/', 1, 0], b: ['\\', 1, 0], A: ['/', 0, 0], B: ['\\', 0, 0], s: ['/', 1, 1], t: ['\\', 1, 1] };
const glimmer = {
  name: 'Glimmer', rule: 'Turn the mirrors so the lamp’s light reaches every bud.',
  start(d) { const c = d.rows.join(''); return { t: [...c].map((k) => (k in GL && GL[k][0] === '\\' ? 1 : 0)) }; },
  // Where the light goes: a list of short runs, and the buds it meets.
  trace(d, s) {
    const c = d.rows.join(''), lit = new Set(), runs = [], seen = new Set(), go = []; [...c].forEach((k, i) => { const dir = '>v<^'.indexOf(k); if (dir >= 0) go.push([i % d.w, Math.floor(i / d.w), dir]); });
    while (go.length) {
      let [x, y, dir] = go.pop(); let x0 = x, y0 = y;
      for (;;) {
        const nx = x + DX[dir], ny = y + DY[dir]; if (!inside(d, nx, ny)) { runs.push([x0, y0, x + DX[dir] * 0.5, y + DY[dir] * 0.5]); break; }
        const i = ny * d.w + nx, k = c[i], key = i * 4 + dir; x = nx; y = ny; if (k === '#' || '>v<^'.includes(k)) { runs.push([x0, y0, x - DX[dir] * 0.5, y - DY[dir] * 0.5]); break; }
        if (k === '*') lit.add(i); if (!(k in GL)) continue;
        runs.push([x0, y0, x, y]); x0 = x; y0 = y; if (seen.has(key)) break; seen.add(key); if (GL[k][2]) go.push([x, y, dir]); dir = TURN[s.t[i] ? '\\' : '/'][dir];
      }
    }
    return { lit, runs };
  },
  can: (d, s, i) => GL[d.rows.join('')[i]]?.[1] === 1,
  play(d, s, i) { if (!this.can(d, s, i)) return false; s.t[i] ^= 1; return true; },
  done(d, s) { return this.trace(d, s).lit.size === [...d.rows.join('')].filter((k) => k === '*').length; },
  solve(d, s) {
    const at = [...d.rows.join('')].map((k, i) => (GL[k]?.[1] ? i : -1)).filter((i) => i >= 0), q = { t: [...s.t] }; let best = null, n = 99;
    for (let m = 0; m < 1 << at.length; m++) { const c = bitCount(m); if (c >= n) continue; at.forEach((i, j) => { q.t[i] = s.t[i] ^ ((m >> j) & 1); }); if (this.done(d, q)) { n = c; best = at.filter((_, j) => (m >> j) & 1); } }
    return best;
  },
  // Lights a path first and then hangs buds along it, so there's always an answer. How many answers decides how hard it is.
  gen(r, lv) {
    const w = [5, 6, 7, 7, 8][lv], h = [4, 5, 5, 6, 6][lv], mirrors = [4, 6, 8, 9, 10][lv], split = [0, 0, 1, 1, 2][lv], buds = [2, 3, 3, 4, 4][lv], g = [...Array(w * h)].map(() => '.'), spot = () => { for (;;) { const i = Math.floor(r() * w * h); if (g[i] === '.') return i; } };
    g[Math.floor(r() * h) * w] = '>'; for (let k = 0; k < mirrors; k++) g[spot()] = k < split ? 's' : r() < 0.12 && lv > 1 ? 'A' : 'a'; for (let k = 0; k < lv; k++) g[spot()] = '#';
    const d = { f: 'glimmer', w, h, rows: [] }, rows = () => { d.rows = [...Array(h)].map((_, y) => g.slice(y * w, y * w + w).join('')); }; rows(); const s = this.start(d); s.t = s.t.map((_, i) => (g[i] in GL ? (r() < 0.5 ? 1 : 0) : 0)); g.forEach((k, i) => { if (k === 'A') { g[i] = s.t[i] ? 'B' : 'A'; } });
    const free = []; for (const [a, b, x, y] of this.trace(d, s).runs) { const n = Math.round(Math.hypot(x - a, y - b)); for (let k = 1; k <= n; k++) { const i = Math.round(b + ((y - b) * k) / n) * w + Math.round(a + ((x - a) * k) / n); if (g[i] === '.' && !free.includes(i)) free.push(i); } }
    if (free.length < buds) return null; for (const i of shuffle(r, free.slice(-Math.max(buds, Math.ceil(free.length * 0.7)))).slice(0, buds)) g[i] = '*';
    g.forEach((k, i) => { if (k === 'a') g[i] = r() < 0.5 ? 'a' : 'b'; if (k === 's') g[i] = r() < 0.5 ? 's' : 't'; }); rows(); const a = this.solve(d, this.start(d)); return a && a.length >= [2, 3, 4, 5, 5][lv] ? d : null;
  },
};

// ---- Runnel: channel stones to turn, so the water reaches every pool and spills nowhere -----------------------------
// t: each stone's openings the right way round (1 east, 2 south, 4 west, 8 north, 0 no stone). r: how far round it starts.
const spin = (m, k) => ((m << k) | (m >> (4 - k))) & 15;
const runnel = {
  name: 'Runnel', rule: 'Turn the stones so water fills every pool, and nothing spills.', rule2: 'Two springs, one fresh and one salt. Fill every pool with its own, and never let them mix.',
  start: (d) => ({ r: [...d.r] }),
  now: (d, s, i) => spin(d.t[i], s.r[i]),
  // Which water has got where (0 none, 1 or 2, 3 both), and where it's spilling.
  flow(d, s) {
    const wet = d.t.map(() => 0), leaks = []; d.src.forEach((i0, c) => { const go = [i0]; wet[i0] |= 1 << c; while (go.length) { const i = go.pop(), x = i % d.w, y = Math.floor(i / d.w), m = this.now(d, s, i); for (let k = 0; k < 4; k++) if (m & (1 << k)) { const nx = x + DX[k], ny = y + DY[k], j = ny * d.w + nx; if (!inside(d, nx, ny) || !(this.now(d, s, j) & (1 << ((k + 2) % 4)))) leaks.push([i, k]); else if (!(wet[j] & (1 << c))) { wet[j] |= 1 << c; go.push(j); } } } });
    return { wet, leaks };
  },
  can: (d, s, i) => d.t[i] > 0 && d.t[i] < 15 && !d.fix?.includes(i),
  play(d, s, i) { if (!this.can(d, s, i)) return false; s.r[i] = (s.r[i] + 1) % 4; return true; },
  done(d, s) { const { wet, leaks } = this.flow(d, s); return !leaks.length && d.t.every((m, i) => !m || (wet[i] && wet[i] < 3 && (!d.want?.[i] || d.want[i] === wet[i]))); },
  solve(d, s) { const out = []; d.t.forEach((m, i) => { for (let k = 0; k < 4; k++) if (spin(m, (s.r[i] + k) % 4) === m) { for (let n = 0; n < k; n++) out.push(i); break; } }); return out; },
  gen(r, lv) {
    const w = [4, 5, 6, 6, 7][lv], h = [3, 4, 4, 5, 6][lv], two = lv === 2 || lv > 3, t = Array(w * h).fill(0), own = Array(w * h).fill(-1), holes = new Set(); while (holes.size < lv) holes.add(Math.floor(r() * w * h));
    const src = two ? [0, w * h - 1] : [Math.floor(r() * h) * w]; if (src.some((i) => holes.has(i))) return null; src.forEach((i, c) => { own[i] = c; }); const edge = [...src];
    while (edge.length) { const e = r() < 0.65 ? edge.length - 1 : Math.floor(r() * edge.length), i = edge[e], x = i % w, y = Math.floor(i / w), ways = [0, 1, 2, 3].filter((k) => { const nx = x + DX[k], ny = y + DY[k], j = ny * w + nx; return nx >= 0 && ny >= 0 && nx < w && ny < h && own[j] < 0 && !holes.has(j); }); if (!ways.length || bitCount(t[i]) > 2) { edge.splice(e, 1); continue; } const k = ways[Math.floor(r() * ways.length)], j = (y + DY[k]) * w + x + DX[k]; t[i] |= 1 << k; t[j] |= 1 << ((k + 2) % 4); own[j] = own[i]; edge.push(j); }
    if (t.some((m, i) => !m && !holes.has(i)) || src.some((i) => bitCount(t[i]) > 2)) return null; const d = { f: 'runnel', w, h, t, r: t.map((m) => (m ? Math.floor(r() * 4) : 0)), src }; if (two) { d.want = t.map((m, i) => (bitCount(m) === 1 && !src.includes(i) ? own[i] + 1 : 0)); if (Math.min(...[0, 1].map((c) => own.filter((o) => o === c).length)) < w * 1.5) return null; }
    return this.solve(d, this.start(d)).length > w * h * 0.8 ? d : null;
  },
};

// ---- Mobile: stones hung from arms that hang from arms. Every arm has to hang level -----------------------------------
// An arm is a list of [how far from the middle, what hangs there]: a hook's number, or another arm. w: the stones.
const mobile = {
  name: 'Mobile', rule: 'Hang every stone so that all the arms are level. Further out pulls harder.',
  start: (d) => ({ at: d.w.map(() => -1) }),
  arms(d) { const out = [], walk = (a, up) => { out.push({ a, up }); for (const [, c] of a) if (Array.isArray(c)) walk(c, a); }; walk(d.arm, null); return out; },
  heavy(d, s, c) { return Array.isArray(c) ? sum(c.map(([, o]) => this.heavy(d, s, o))) : s.at[c] >= 0 ? d.w[s.at[c]] : 0; },
  // How hard an arm is pulled round: below 0 to the left, above 0 to the right.
  pull(d, s, a) { return sum(a.map(([x, c]) => x * this.heavy(d, s, c))); },
  can: (d, s, m) => Array.isArray(m) && m[0] >= 0 && m[0] < d.w.length && m[1] >= -1 && m[1] < d.w.length,
  // Move a stone to a hook (or off, with -1). Whatever was there swaps places with it.
  play(d, s, m) { if (!this.can(d, s, m)) return false; const [st, to] = m, from = s.at.indexOf(st); if (from === to) return false; const was = to >= 0 ? s.at[to] : -1; if (from >= 0) s.at[from] = was; if (to >= 0) s.at[to] = st; return true; },
  done(d, s) { return s.at.every((v) => v >= 0) && this.arms(d).every(({ a }) => this.pull(d, s, a) === 0); },
  // Every answer there is, trying the lowest arms first so that wrong ones are dropped early.
  all(d, most = 50) {
    const order = this.arms(d).map(({ a }) => a).reverse(), hooks = (a) => a.flatMap(([, c]) => (Array.isArray(c) ? hooks(c) : [c])), need = order.map(hooks), slots = [...new Set(need.flat())], check = slots.map((_, i) => order.filter((_, k) => need[k].every((h) => slots.indexOf(h) <= i) && need[k].some((h) => slots.indexOf(h) === i))), s = { at: d.w.map(() => -1) }, used = d.w.map(() => false), out = [];
    const go = (i) => { if (out.length >= most) return; if (i === slots.length) { out.push([...s.at]); return; } const tried = new Set(); for (let k = 0; k < d.w.length; k++) if (!used[k] && !tried.has(d.w[k])) { tried.add(d.w[k]); used[k] = true; s.at[slots[i]] = k; if (check[i].every((a) => this.pull(d, s, a) === 0)) go(i + 1); used[k] = false; s.at[slots[i]] = -1; } }; go(0); return out;
  },
  solve(d, s) {
    const near = this.all(d).map((a) => [a.filter((k, i) => s.at[i] < 0 || d.w[s.at[i]] !== d.w[k]).length, a]).sort((p, q) => p[0] - q[0])[0]; if (!near) return null; const q = { at: [...s.at] }, out = [];
    near[1].forEach((k, hook) => { if (q.at[hook] >= 0 && d.w[q.at[hook]] === d.w[k]) return; const free = d.w.findIndex((v, i) => v === d.w[k] && !q.at.some((o, h) => o === i && d.w[near[1][h]] === v)); const m = [free, hook]; out.push(m); this.play(d, q, m); }); return out;
  },
  gen(r, lv) {
    let n = 0; const far = () => 1 + Math.floor(r() * 4), leaf = () => n++, arm = (l, rt) => { const a = new Set(), pick = (sg) => { let x; do x = sg * far(); while (a.has(x)); a.add(x); return x; }; return [...l.map((c) => [pick(-1), c]), ...rt.map((c) => [pick(1), c])].sort((p, q) => p[0] - q[0]); };
    const two = () => arm([leaf()], [leaf()]), three = () => (r() < 0.5 ? arm([leaf(), leaf()], [leaf()]) : arm([leaf()], [leaf(), leaf()])), a = [() => arm([leaf(), leaf()], [leaf(), leaf()]), () => arm([two()], [leaf(), leaf()]), () => arm([two()], [three()]), () => arm([two()], [three(), leaf()]), () => arm([three(), leaf()], [arm([two()], [leaf()])])][lv]();
    const w = []; while (w.length < n) { const v = 1 + Math.floor(r() * (5 + lv * 1.5)); if (w.filter((o) => o === v).length < 2) w.push(v); } const d = { f: 'mobile', arm: a, w: w.sort((p, q) => p - q) }; return this.all(d, 2).length === 1 && new Set(w).size > 2 ? d : null;
  },
};

// ---- Slide: your creature on ice. Once it's off it doesn't stop until something stops it -------------------------------
// # rock, o a berry, D the den (it only goes in once it has every berry), ~ thin ice, which turns to slush and stops it next time.
const slide = {
  name: 'Slide', rule: 'Send {n} sliding. Pick up every berry, then get to the den.', rule2: 'Pick up every berry, then get to the den. Thin ice turns to slush once it’s been crossed, and slush stops {n}.',
  start(d) { return { at: d.rows.join('').indexOf('S'), got: 0, slush: 0 }; },
  marks(d, k) { const out = []; [...d.rows.join('')].forEach((c, i) => { if (c === k) out.push(i); }); return out; },
  // Where it would go: every square on the way.
  path(d, s, dir) {
    const c = d.rows.join(''), fruit = (d._o ||= this.marks(d, 'o')), thin = (d._t ||= this.marks(d, '~')); let { at, got, slush } = s; const way = [at], crossed = [];
    for (;;) { const x = (at % d.w) + DX[dir], y = Math.floor(at / d.w) + DY[dir]; if (!inside(d, x, y)) break; const i = y * d.w + x; if (c[i] === '#') break; at = i; way.push(i); const f = fruit.indexOf(i), t = thin.indexOf(i); if (f >= 0) got |= 1 << f; if (c[i] === 'D' && got === (1 << fruit.length) - 1) break; if (t >= 0) { if (slush & (1 << t)) break; crossed.push(t); } }
    for (const t of crossed) slush |= 1 << t; return { way, at, got, slush };
  },
  can: (d, s, dir) => dir >= 0 && dir < 4,
  play(d, s, dir) { if (!this.can(d, s, dir) || this.done(d, s)) return false; const p = this.path(d, s, dir); if (p.way.length < 2) return false; Object.assign(s, { at: p.at, got: p.got, slush: p.slush }); return p.way; },
  done(d, s) { return d.rows.join('')[s.at] === 'D' && s.got === (1 << this.marks(d, 'o').length) - 1; },
  solve(d, s, most = 60000) {
    const key = (q) => `${q.at}.${q.got}.${q.slush}`, from = new Map([[key(s), null]]), go = [{ at: s.at, got: s.got, slush: s.slush }]; if (this.done(d, s)) return [];
    for (let n = 0; n < go.length && n < most; n++) { const q = go[n]; for (let dir = 0; dir < 4; dir++) { const p = this.path(d, q, dir); if (p.way.length < 2) continue; const t = { at: p.at, got: p.got, slush: p.slush }, k = key(t); if (from.has(k)) continue; from.set(k, [key(q), dir]); if (this.done(d, t)) { const out = []; let at = k; while (from.get(at)) { out.unshift(from.get(at)[1]); at = from.get(at)[0]; } return out; } go.push(t); } }
    return null;
  },
  gen(r, lv) {
    const w = [7, 8, 9, 10, 11][lv], h = [6, 7, 7, 8, 8][lv], g = Array(w * h).fill('.'), spot = () => { for (;;) { const i = Math.floor(r() * w * h); if (g[i] === '.') return i; } }; for (let k = 0; k < Math.round(w * h * (0.13 + r() * 0.06)); k++) g[spot()] = '#'; g[spot()] = 'S'; g[spot()] = 'D'; for (let k = 0; k < [0, 1, 2, 2, 3][lv]; k++) g[spot()] = 'o'; for (let k = 0; k < [0, 0, 0, 3, 4][lv]; k++) g[spot()] = '~';
    const d = { f: 'slide', w, h, rows: [...Array(h)].map((_, y) => g.slice(y * w, y * w + w).join('')) }, a = this.solve(d, this.start(d), 9000); delete d._o; delete d._t; return a && a.length >= [5, 8, 10, 12, 13][lv] && a.length <= [8, 12, 15, 18, 22][lv] ? d : null;
  },
};

// ---- Bells: each one is roped to some others, and ringing it moves them all on a step -------------------------------
const bells = {
  name: 'Bells', rule: 'Ring a bell, and every bell roped to it changes too. Get them all glowing.', rule2: 'These bells have three moods: asleep, humming and glowing, and then asleep again. Get them all glowing.',
  start: (d) => ({ s: [...d.s] }),
  can: (d, s, i) => i >= 0 && i < d.s.length,
  hits: (d, i) => [i, ...d.ropes.filter((p) => p.includes(i)).map(([a, b]) => (a === i ? b : a))],
  play(d, s, i) { if (!this.can(d, s, i)) return false; for (const j of this.hits(d, i)) s.s[j] = (s.s[j] + 1) % d.k; return true; },
  done: (d, s) => s.s.every((v) => v === d.k - 1),
  solve(d, s) {
    const n = d.s.length, hit = d.s.map((_, i) => this.hits(d, i)); let best = null, least = 99; const c = Array(n).fill(0), q = [...s.s], go = (i, used) => { if (used >= least) return; if (i === n) { if (q.every((v) => v === d.k - 1)) { least = used; best = [...c]; } return; } for (let k = 0; k < d.k; k++) { c[i] = k; go(i + 1, used + k); for (const j of hit[i]) q[j] = (q[j] + 1) % d.k; } c[i] = 0; }; go(0, 0);
    return best && best.flatMap((k, i) => Array(k).fill(i));
  },
  gen(r, lv) {
    const n = [5, 7, 8, 7, 8][lv], k = lv > 2 ? 3 : 2, ropes = [], deg = Array(n).fill(0), want = Math.round(n * (0.9 + r() * 0.5)); for (let t = 0; t < 90 && ropes.length < want; t++) { const a = Math.floor(r() * n), b = Math.floor(r() * n); if (a === b || deg[a] > 2 || deg[b] > 2 || ropes.some((p) => p.includes(a) && p.includes(b))) continue; ropes.push([Math.min(a, b), Math.max(a, b)]); deg[a]++; deg[b]++; } if (deg.some((v) => !v)) return null;
    const d = { f: 'bells', k, ropes, s: Array(n).fill(k - 1) }, s = this.start(d); for (let i = 0; i < n; i++) for (let t = Math.floor(r() * k); t > 0; t--) this.play(d, s, i); d.s = s.s; const a = this.solve(d, s); return a && a.length >= [2, 4, 5, 6, 7][lv] && d.s.filter((v) => v === k - 1).length < n / 2 ? d : null;
  },
};

// ---- Shade: stack blocks so that both shadows fit the walls, using every block and no more ------------------------------
// back: how tall the shadow is along the back wall. side: along the side wall. no: squares where nothing can stand.
const shade = {
  name: 'Shade', rule: 'Stack the blocks so both shadows fill the shapes on the walls. Use every block.',
  start: (d) => ({ h: Array(d.n * d.n).fill(0) }),
  cast: (d, s) => ({ back: d.back.map((_, x) => Math.max(...d.side.map((_, z) => s.h[z * d.n + x]))), side: d.side.map((_, z) => Math.max(...d.back.map((_, x) => s.h[z * d.n + x]))), used: sum(s.h) }),
  // [square, 1] puts one on, [square, -1] takes one off.
  can(d, s, m) { if (!Array.isArray(m)) return false; const [i, by] = m; return Math.abs(by) === 1 && i >= 0 && i < d.n * d.n && !d.no.includes(i) && (by > 0 ? s.h[i] < 5 && sum(s.h) < d.blocks : s.h[i] > 0); },
  play(d, s, m) { if (!this.can(d, s, m)) return false; s.h[m[0]] += Math.sign(m[1]); return true; },
  done(d, s) { const c = this.cast(d, s); return c.used === d.blocks && c.back.every((v, i) => v === d.back[i]) && c.side.every((v, i) => v === d.side[i]); },
  all(d, most = 400) {
    const n = d.n, h = Array(n * n).fill(0), out = []; let steps = 0;
    const go = (i, left) => {
      if (out.length >= most || steps++ > 250000 || left < 0) return; if (i === n * n) { if (!left) out.push([...h]); return; } const x = i % n, z = Math.floor(i / n), top = d.no.includes(i) ? 0 : Math.min(d.back[x], d.side[z]);
      const okRow = () => x < n - 1 || Math.max(...h.slice(z * n, z * n + n)) === d.side[z], okCol = () => z < n - 1 || Math.max(...d.side.map((_, k) => h[k * n + x])) === d.back[x];
      for (let v = 0; v <= Math.min(top, left); v++) { h[i] = v; if (okRow() && okCol()) go(i + 1, left - v); } h[i] = 0;
    }; go(0, d.blocks); return out;
  },
  solve(d, s) { const near = this.all(d).map((a) => [sum(a.map((v, i) => Math.abs(v - s.h[i]))), a]).sort((p, q) => p[0] - q[0])[0]; if (!near) return null; const less = [], more = []; near[1].forEach((v, i) => { for (let k = s.h[i]; k > v; k--) less.push([i, -1]); for (let k = s.h[i]; k < v; k++) more.push([i, 1]); }); return [...less, ...more]; },
  gen(r, lv) {
    const n = [3, 3, 4, 4, 5][lv], tall = [3, 3, 4, 4, 4][lv], no = []; while (no.length < [1, 2, 4, 6, 9][lv]) { const i = Math.floor(r() * n * n); if (!no.includes(i)) no.push(i); } const h = Array(n * n).fill(0).map((_, i) => (no.includes(i) || r() < 0.45 ? 0 : 1 + Math.floor(r() * tall))), d = { f: 'shade', n, no, back: Array(n).fill(0), side: Array(n).fill(0), blocks: 0 }, c = this.cast(d, { h }); Object.assign(d, { back: c.back, side: c.side }); if ([...c.back, ...c.side].includes(0) || new Set(c.back).size < 2) return null;
    // As few blocks as will do it, so a tower has to earn its place in both shadows.
    for (let b = Math.max(sum(c.back), sum(c.side)); b <= c.used; b++) { d.blocks = b; const a = this.all(d, 9); if (a.length) return a.length <= [3, 2, 2, 2, 2][lv] && b > Math.max(sum(c.back), sum(c.side)) - (lv < 1 ? 1 : 0) ? d : null; } return null;
  },
};

// ---- Stitch: one thread, from the needle to the knot, round every peg once --------------------------------------------
// S where it starts, E where it ends, . a peg, # no peg. cuts: pairs of pegs the thread can't go between.
const stitch = {
  name: 'Stitch', rule: 'Run one thread round every peg, once each, and finish at the gold one.',
  start(d) { return { p: [d.rows.join('').indexOf('S')] }; },
  pegs: (d) => [...d.rows.join('')].filter((c) => c !== '#').length,
  next(d, i) { const x = i % d.w, y = Math.floor(i / d.w), c = d.rows.join(''); return [0, 1, 2, 3].filter((k) => inside(d, x + DX[k], y + DY[k])).map((k) => (y + DY[k]) * d.w + x + DX[k]).filter((j) => c[j] !== '#' && !d.cuts?.some(([a, b]) => (a === i && b === j) || (a === j && b === i))); },
  can(d, s, i) { const n = s.p.indexOf(i); return n >= 0 ? n < s.p.length - 1 : this.next(d, s.p[s.p.length - 1]).includes(i) && d.rows.join('')[s.p[s.p.length - 1]] !== 'E'; },
  // To a new peg, or back to one the thread has already been round, which unpicks everything after it.
  play(d, s, i) { if (!this.can(d, s, i)) return false; const n = s.p.indexOf(i); if (n >= 0) s.p.length = n + 1; else s.p.push(i); return true; },
  done(d, s) { return s.p.length === this.pegs(d) && d.rows.join('')[s.p[s.p.length - 1]] === 'E'; },
  solve(d, s) {
    const c = d.rows.join(''), all = this.pegs(d), end = c.indexOf('E'), nx = [...c].map((k, i) => (k === '#' ? [] : this.next(d, i)));
    const from = (p) => {
      const on = new Uint8Array(c.length); for (const i of p) on[i] = 1; const path = [...p]; let steps = 0;
      const go = () => {
        const at = path[path.length - 1]; if (path.length === all) return at === end; if (at === end || steps++ > 60000) return false;
        // Cut off, or a peg with only one way left that isn't the end: no good.
        const seen = new Uint8Array(c.length), q = [end]; seen[end] = 1; let n = 1; while (q.length) for (const j of nx[q.pop()]) if (!on[j] && !seen[j]) { seen[j] = 1; n++; q.push(j); } if (n !== all - path.length) return false;
        let tight = 0; for (let i = 0; i < c.length; i++) if (c[i] !== '#' && !on[i] && i !== end) { let w = 0; for (const j of nx[i]) if (!on[j] || j === at) w++; if (w < 2) return false; } void tight;
        for (const j of nx[at].filter((j) => !on[j]).sort((a, b) => nx[a].filter((k) => !on[k]).length - nx[b].filter((k) => !on[k]).length)) { on[j] = 1; path.push(j); if (go()) return true; path.pop(); on[j] = 0; } return false;
      }; return go() ? path : null;
    };
    for (let n = s.p.length; n > 0; n--) { const a = from(s.p.slice(0, n)); if (a) return [...(n < s.p.length ? [s.p[n - 1]] : []), ...a.slice(n)]; } return null;
  },
  gen(r, lv) {
    const w = [4, 5, 6, 6, 7][lv], h = [4, 5, 5, 6, 6][lv], c = Array(w * h).fill('.'); for (let k = 0; k < [1, 3, 3, 4, 4][lv]; k++) c[Math.floor(r() * w * h)] = '#'; const pegs = c.map((k, i) => (k === '.' ? i : -1)).filter((i) => i >= 0), [a, b] = shuffle(r, [...pegs]); c[a] = 'S'; c[b] = 'E';
    const d = { f: 'stitch', w, h, rows: [...Array(h)].map((_, y) => c.slice(y * w, y * w + w).join('')), cuts: [] }, way = this.solve(d, this.start(d)); if (!way) return null; const line = [a, ...way], used = (i, j) => Math.abs(line.indexOf(i) - line.indexOf(j)) === 1;
    for (let k = 0; k < [2, 4, 5, 7, 8][lv]; k++) { const i = pegs[Math.floor(r() * pegs.length)], j = this.next(d, i).find((o) => !used(i, o)); if (j !== undefined) d.cuts.push([i, j]); } return d;
  },
};

export const KINDS = { glimmer, runnel, mobile, slide, bells, shade, stitch };
// A new one, never seen before. `level` is 0 to 4. The same seed always gives the same knot.
export function newKnot(kind, level, seed) { const r = makeRng(seed * 7919 + level * 31 + Object.keys(KINDS).indexOf(kind)); for (let i = 0; i < 4000; i++) { const d = KINDS[kind].gen(r, level); if (d) return d; } return null; }
export { BAKED as KNOTS } from './knotdata.js';
