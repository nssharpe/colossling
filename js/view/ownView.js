// Draws the Unmade Isle, where the land changes under your hand. Only the part that was touched is worked out again, so
// pushing a hill up stays smooth. Also draws what you've put down and the wild things that live there.
import * as THREE from 'three';
import { HALF, N, CELL } from '../sim/terrain.js';
import { GROUNDS, GROUND_IDS, TREE_LOOKS, DECO, SIDE, STEP, hutHue, footOf } from '../sim/unmade.js';
import { ISLES } from '../sim/isles.js';
import { clamp, smoothstep, fbm, noise2, makeRng, damp, dampAngle, dist2 } from '../util.js';
import { glowTexture } from './creatureView.js';
import * as M from './models.js';
import * as S from './scenery.js';
import { DECOS, decoGeometry, spinGeometry } from './decos.js';
import { WILDLINGS, wildGeometry } from './wildlings.js';

const C = (c) => new THREE.Color(c),
  W = N + 1,
  TAU = Math.PI * 2;
// What each ground looks like. look.land is sand, grass, other grass, dry, rock, snow, deep, path. [grass, flowers] is how thickly it grows.
const FROM = (k) => ISLES[GROUNDS[k].look].look.land;
const own = (k, o = {}) => {
  const [sand, grass, grass2, dry, rock, , deep, path] = FROM(k);
  return { a: grass, b: grass2, dry, rock, shore: sand, deep, path, grow: [1, 1], ...o };
};
const SOIL = () => ({
  meadow: own('meadow', { peak: 1, hues: ['#ff9fb8', '#ffe07a', '#ffffff', '#b9a4f4', '#ff8f6b'] }),
  beach: own('beach', { a: '#f2dcae', b: '#ead09a', dry: '#f8e8c4', grow: [0.02, 0] }),
  ash: own('ash', { grow: [0.4, 0.15], hues: ['#ff9a5c', '#ffd98a'] }),
  snow: own('snow', { grow: [0.14, 0.06], hues: ['#bfe3ff', '#ffffff'] }),
  shell: own('shell', {
    a: '#f7e9c8',
    b: '#f3d8c4',
    dry: '#fff6e6',
    rock: '#d9b8a8',
    grow: [0.16, 0.45],
    hues: ['#ff9fb8', '#8fe0d0', '#ffffff'],
  }),
  amber: own('amber', { grow: [0.08, 0.1], hues: ['#ff8f6b', '#ffe07a'] }),
  moss: own('moss', { grow: [0.95, 0.9], hues: ['#8ff0d8', '#c9a8ff', '#ffb0e0', '#fff1b8'] }),
  gold: own('gold', {
    a: '#dcb64e',
    b: '#c8993a',
    dry: '#f0d684',
    rock: '#b48c62',
    shore: '#f4e2b0',
    path: '#e6cc94',
    grow: [1, 0.55],
    peak: 1,
    hues: ['#ffffff', '#ff9f6b', '#ffe9a8'],
  }),
});
const HUTS = ['#ffc39a', '#ffe09a', '#bfe6c8', '#c6d6f6', '#f6c2d6', '#e6d2b0'];

export class OwnView {
  constructor(view, kit) {
    this.v = view;
    this.kit = kit;
    this.w = view.world;
    this.t = 0;
    this.dirty = new Set();
    this.regrow = 0;
    this.stale = true;
    this.wild = new Map();
    this.sets = {};
    this.spins = {};
    this.statues = new Map();
    this.soil = Object.fromEntries(
      Object.entries(SOIL()).map(([k, s]) => [
        k,
        {
          ...s,
          ...Object.fromEntries(['a', 'b', 'dry', 'rock', 'shore', 'deep', 'path'].map((c) => [c, C(s[c])])),
          hues: (s.hues || ['#ffffff']).map(C),
        },
      ]),
    );
    this.w.on('visit', (e) => this.joy(e.id));
    this.w.on('land', (e) => this.land(e));
    this.w.on('deco', (e) => {
      this.stale = true;
      this.growAll();
      if (e?.k) {
        const o = this.w.s.own.deco.at(-1);
        this.fresh = { o, t: 0 };
      }
    });
    this.stuff = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.skin = new THREE.MeshLambertMaterial({ vertexColors: true });
  }

  // ---- the ground ----------------------------------------------------------------------------------------------------
  makeTerrain() {
    const n = W * W,
      v = this.v;
    this.pos = new Float32Array(n * 3);
    this.nor = new Float32Array(n * 3);
    this.base = new Float32Array(n * 3);
    this.col = v.groundC = new Float32Array(n * 3);
    this.nn = new Float32Array(n);
    this.fine = new Float32Array(n);
    this.deep = new Uint8Array(n).fill(2);
    for (let j = 0; j < W; j++)
      for (let i = 0; i < W; i++) {
        const k = j * W + i,
          x = -HALF + i * CELL,
          z = -HALF + j * CELL;
        this.nn[k] = fbm(x * 0.05, z * 0.05, 90, 3);
        this.fine[k] = noise2(x * 0.6, z * 0.6, 4);
        this.pos[k * 3] = x;
        this.pos[k * 3 + 2] = z;
      }
    const all = new Uint32Array(N * N * 6);
    let c = 0;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const a = j * W + i;
        for (const q of (i + j) & 1
          ? [a, a + W, a + 1, a + 1, a + W, a + W + 1]
          : [a, a + W, a + W + 1, a, a + W + 1, a + 1])
          all[c++] = q;
      }
    this.all = all;
    const g = (this.geo = new THREE.BufferGeometry()),
      at = (a) => new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', at(this.pos));
    g.setAttribute('normal', at(this.nor));
    g.setAttribute('color', at(this.col));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(all.length), 1).setUsage(THREE.DynamicDrawUsage));
    this.lay([0, 0, N, N], true);
    const m = new THREE.Mesh(g, this.kit.landMaterial({ ring: true }));
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.renderOrder = 2;
    v.dyn.add(m);
  }
  // Works out a box of the land again: [first column, first row, last column, last row].
  lay([i0, j0, i1, j1], whole) {
    const G = this.w.terrain.grid,
      { pos, nor, base, col, deep } = this;
    let sunk = false;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const n = j * W + i,
          d = G[n] > -4 ? 1 : 0;
        pos[n * 3 + 1] = G[n];
        if (deep[n] !== d) {
          deep[n] = d;
          sunk = true;
        }
      }
    const a0 = Math.max(0, i0 - 1),
      b0 = Math.max(0, j0 - 1),
      a1 = Math.min(N, i1 + 1),
      b1 = Math.min(N, j1 + 1);
    for (let j = b0; j <= b1; j++)
      for (let i = a0; i <= a1; i++) {
        const n = j * W + i,
          l = G[i ? n - 1 : n],
          r = G[i < N ? n + 1 : n],
          u = G[j ? n - W : n],
          d = G[j < N ? n + W : n],
          x = (l - r) / (2 * CELL),
          z = (u - d) / (2 * CELL),
          q = 1 / Math.hypot(x, 1, z);
        nor[n * 3] = x * q;
        nor[n * 3 + 1] = q;
        nor[n * 3 + 2] = z * q;
        this.tint(n, i, j, Math.hypot(x, z));
      }
    // Hollows gather shade and ridges catch light.
    const c0 = Math.max(0, i0 - 7),
      d0 = Math.max(0, j0 - 7),
      c1 = Math.min(N, i1 + 7),
      d1 = Math.min(N, j1 + 7);
    for (let j = d0; j <= d1; j++)
      for (let i = c0; i <= c1; i++) {
        const n = j * W + i;
        let sum = 0,
          cnt = 0;
        for (let k = 0; k < NEAR.length; k += 2) {
          const x = i + NEAR[k],
            y = j + NEAR[k + 1];
          if (x >= 0 && y >= 0 && x < W && y < W) {
            sum += Math.max(G[y * W + x], -1);
            cnt++;
          }
        }
        const k = 1 - clamp((sum / cnt - Math.max(G[n], -1)) * 0.16, -0.12, 0.34);
        col[n * 3] = base[n * 3] * k;
        col[n * 3 + 1] = base[n * 3 + 1] * (k * 0.4 + 0.6 * Math.min(1.05, k * 1.05));
        col[n * 3 + 2] = base[n * 3 + 2] * (k * 0.5 + 0.5);
      }
    if (sunk || whole) {
      const ix = this.geo.index,
        out = ix.array,
        all = this.all;
      let c = 0;
      for (let i = 0; i < all.length; i += 3)
        if (deep[all[i]] || deep[all[i + 1]] || deep[all[i + 2]]) {
          out[c++] = all[i];
          out[c++] = all[i + 1];
          out[c++] = all[i + 2];
        }
      this.geo.setDrawRange(0, c);
      ix.needsUpdate = true;
    }
    for (const k of ['position', 'normal', 'color']) {
      const a = this.geo.attributes[k];
      if (!whole) a.addUpdateRange(d0 * W * 3, (d1 - d0 + 1) * W * 3);
      a.needsUpdate = true;
    }
  }
  tint(n, i, j, slope) {
    const L = this.w.terrain.land,
      x = -HALF + i * CELL,
      z = -HALF + j * CELL,
      h = this.w.terrain.grid[n],
      nn = this.nn[n],
      f = this.fine[n],
      c = tmp.setRGB(0, 0, 0);
    // The four nearest squares share the color, pulled about a little so the edge between two grounds wanders.
    const u = clamp((x + HALF) / STEP + (nn - 0.5) * 2.2, 0, SIDE - 1.001),
      v = clamp((z + HALF) / STEP + (f - 0.5) * 1.5, 0, SIDE - 1.001),
      a = Math.floor(u),
      b = Math.floor(v),
      fx = u - a,
      fz = v - b,
      k = b * SIDE + a,
      g0 = L.G[k],
      g1 = L.G[k + 1],
      g2 = L.G[k + SIDE],
      g3 = L.G[k + SIDE + 1];
    if (g0 === g1 && g0 === g2 && g0 === g3) this.shade(c, g0, 1, h, slope, nn, f);
    else {
      this.shade(c, g0, (1 - fx) * (1 - fz), h, slope, nn, f);
      this.shade(c, g1, fx * (1 - fz), h, slope, nn, f);
      this.shade(c, g2, (1 - fx) * fz, h, slope, nn, f);
      this.shade(c, g3, fx * fz, h, slope, nn, f);
    }
    const r = Math.hypot(x, z);
    if (r < 9) c.lerp(this.soil.meadow.path, smoothstep(9, 5, r) * 0.6);
    const q = 0.92 + f * 0.14;
    this.base[n * 3] = c.r * q;
    this.base[n * 3 + 1] = c.g * q;
    this.base[n * 3 + 2] = c.b * q;
  }
  shade(out, g, k, h, slope, nn, f) {
    if (k <= 0) return;
    const s = this.soil[GROUND_IDS[g]],
      c = tmp2
        .copy(s.a)
        .lerp(s.b, smoothstep(0.42, 0.62, nn))
        .lerp(s.dry, smoothstep(0.52, 0.32, nn) * 0.55);
    c.lerp(s.shore, smoothstep(1.6, 0.8, h + (nn - 0.5) * 1.2));
    if (h < 0) c.lerp(s.deep, smoothstep(0, -4, h));
    c.lerp(s.rock, smoothstep(0.66, 1.1, slope + (f - 0.5) * 0.25));
    if (s.peak) c.lerp(white, smoothstep(19, 23, h + f * 3));
    out.r += c.r * k;
    out.g += c.g * k;
    out.b += c.b * k;
  }
  // Something changed the land: put that part right at once, and let the grass catch up in a moment.
  land(e) {
    if (!this.geo) return;
    this.lay(e.box, e.all);
    this.v.shade.lie.clear();
    this.v.glows.lie.clear();
    this.stale = true;
    if (!e.paint) {
      const T = this.v.waterU.uDepth.value,
        d = T.image.data,
        G = this.w.terrain.grid,
        [i0, j0, i1, j1] = e.box;
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const n = j * W + i;
          d[n * 4] = clamp((G[n] + 8) / 10) * 255;
        }
      T.needsUpdate = true;
    }
    for (const c of this.cells || [])
      if (e.all || (Math.abs(c.x - e.x) < c.size / 2 + e.r + 3 && Math.abs(c.z - e.z) < c.size / 2 + e.r + 3))
        this.dirty.add(c);
    if (Math.hypot(e.x, e.z) < 14 + e.r) this.ringed = false;
  }
  growAll() {
    for (const c of this.cells || []) this.dirty.add(c);
  }

  // Grass, flowers and thorns have places everywhere, sea and all. Which of them show depends on what the ground is like now.
  makeGrass() {
    const r = makeRng(21),
      v = this.v,
      spots = [[], [], []];
    v.meadow = [];
    this.cells = [];
    for (let i = 0; i < 90000 && spots[0].length < 17000; i++) {
      const x = r.range(-106, 106),
        z = r.range(-106, 106);
      if (x * x + z * z > 11236) continue;
      const lush = noise2(x * 0.09, z * 0.09, 6);
      if (lush < 0.34 + r() * 0.2) continue;
      spots[0].push({
        x,
        z,
        a: r() * TAU,
        s: r.range(0.75, 1.15) * (0.75 + lush * 0.6),
        t: r.range(0.8, 1.35),
        p: r(),
        c: 1.02 + r() * 0.14,
      });
    }
    for (let i = 0; i < 520; i++) {
      const x = r.range(-100, 100),
        z = r.range(-100, 100),
        hue = Math.floor(r() * 60);
      for (let k = 0; k < 8; k++) {
        const a = r() * TAU,
          d = Math.sqrt(r()) * 4.5;
        spots[1].push({
          x: x + Math.cos(a) * d,
          z: z + Math.sin(a) * d,
          a: r() * TAU,
          s: r.range(1, 1.75),
          t: 1,
          p: r(),
          hue: r() < 0.8 ? hue : Math.floor(r() * 60),
        });
      }
    }
    for (let i = 0; i < 900; i++)
      spots[2].push({
        x: r.range(-102, 102),
        z: r.range(-102, 102),
        a: r() * TAU,
        s: r.range(0.7, 1.7),
        t: 1,
        p: r(),
        dark: r() < 0.25,
      });
    const L = this.kit.landMaterial,
      kinds = [
        [M.bladesGeometry(), L({ sway: 0.34, blade: true, side: THREE.DoubleSide }), 30, 130],
        [M.flowerGeometry(), L({ sway: 0.2, blade: true, bloom: 1, side: THREE.DoubleSide }), 50, 130],
        [M.thornGeometry(), L({ bloom: -1 }), 70, 220],
      ];
    kinds.forEach(([geo, mat, size, far], kind) => {
      const by = new Map();
      for (const q of spots[kind]) {
        const a = Math.floor(q.x / size),
          b = Math.floor(q.z / size),
          k = a + ':' + b;
        if (!by.has(k)) by.set(k, { kind, size, x: (a + 0.5) * size, z: (b + 0.5) * size, list: [] });
        by.get(k).list.push(q);
      }
      for (const c of by.values()) {
        const m = (c.m = new THREE.InstancedMesh(geo, mat, c.list.length));
        m.setColorAt(0, tmp);
        m.count = 0;
        m.receiveShadow = true;
        m.renderOrder = 1;
        m.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, 8, c.z), size * 0.75 + 6);
        m.userData.far = far;
        v.meadow.push(m);
        v.dyn.add(m);
        this.cells.push(c);
        this.fill(c);
      }
    });
  }
  fill(c) {
    const T = this.w.terrain,
      L = T.land,
      col = this.col,
      o = obj,
      m = c.m,
      near = this.w.s.own.deco.filter(
        (d) => Math.abs(d.x - c.x) < c.size / 2 + 3 && Math.abs(d.z - c.z) < c.size / 2 + 3,
      );
    let n = 0;
    for (const q of c.list) {
      const h = T.heightAt(q.x, q.z);
      if (h < 1.1 || h > 24 || q.x * q.x + q.z * q.z < 30) continue;
      const s =
        this.soil[
          GROUND_IDS[
            L.G[
              clamp(Math.round((q.z + HALF) / STEP), 0, SIDE - 1) * SIDE +
                clamp(Math.round((q.x + HALF) / STEP), 0, SIDE - 1)
            ]
          ]
        ];
      if (
        q.p > (c.kind === 2 ? 0.8 : s.grow[c.kind]) ||
        T.slopeAt(q.x, q.z) > 0.7 ||
        near.some((d) => dist2(d.x, d.z, q.x, q.z) < DECO[d.k].r * 0.95)
      )
        continue;
      o.position.set(q.x, h - 0.04, q.z);
      o.rotation.set(0, q.a, 0);
      o.scale.set(q.s, q.s * q.t, q.s);
      o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
      if (c.kind === 0) {
        const k = (clamp(Math.round((q.z + HALF) / CELL), 0, N) * W + clamp(Math.round((q.x + HALF) / CELL), 0, N)) * 3;
        tmp.setRGB(col[k] * q.c, col[k + 1] * q.c, col[k + 2] * q.c);
      } else if (c.kind === 1) tmp.copy(s.hues[q.hue % s.hues.length]);
      else tmp.set(q.dark ? '#a04a52' : '#8a7484');
      m.setColorAt(n++, tmp);
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }

  // Any of the seven islands' trees can grow here. Each kind is made when the first one is planted.
  tree(type) {
    const look = TREE_LOOKS[Math.floor(type / 3)] || 'home',
      g = (look === 'home' ? M.treeGeometries() : S.treesFor(look))[type % 3];
    return this.kit.inst(g.clone(), 420, this.kit.landMaterial({ sway: 0.008, leaf: true }));
  }

  // ---- things that have been put down -----------------------------------------------------------------------------------
  height(o) {
    return footOf(this.w, o);
  }
  set(store, k, geo, n) {
    let m = store[k];
    if (m && m.instanceMatrix.count >= n) return m;
    if (m) {
      m.removeFromParent();
      m.dispose();
    }
    m = store[k] = new THREE.InstancedMesh(geo, k === 'hut*' ? this.v.windowMat : this.stuff, Math.max(8, n * 2));
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, tmp.set('#fff'));
    m.castShadow = k !== 'hut*';
    m.receiveShadow = true;
    m.frustumCulled = false;
    this.v.dyn.add(m);
    return m;
  }
  sync() {
    this.stale = false;
    const by = (this.by = {});
    this.w.s.own.deco.forEach((o) => {
      (by[o.k] ||= []).push(o);
    });
    this.y = new Map(this.w.s.own.deco.map((o) => [o, this.height(o)]));
    for (const k of new Set([...Object.keys(this.sets), ...Object.keys(by)])) {
      if (k === 'hut*') continue;
      const list = by[k] || [],
        m = this.set(this.sets, k, decoGeometry(k), list.length);
      this.put(m, k, list);
      if (k === 'hut') {
        const q = this.set(this.sets, 'hut*', M.windowGeometry(), list.length);
        this.put(q, k, list);
      }
      if (DECOS[k].spin) this.set(this.spins, k, spinGeometry(k), list.length).count = list.length;
    }
    // Statues are carved from the creature itself, so each is its own shape.
    const keep = new Set();
    for (const o of by.likeness || []) {
      const key = [o.x, o.z, o.look?.species, o.look?.align, o.look?.rings].join();
      keep.add(key);
      let m = this.statues.get(key);
      if (!m) {
        m = this.v.statue(o.look);
        if (!m) continue;
        this.statues.set(key, m);
        this.v.dyn.add(m);
      }
      m.position.set(o.x, this.y.get(o) + DECOS.likeness.statue, o.z);
      m.rotation.y = o.ry;
    }
    for (const [key, m] of this.statues)
      if (!keep.has(key)) {
        m.removeFromParent();
        m.geometry.dispose();
        this.statues.delete(key);
      }
  }
  put(m, k, list) {
    const bob = DECOS[k].bob,
      t = this.t,
      hut = k === 'hut' && m.material === this.stuff;
    list.forEach((o, i) => {
      const f = this.fresh?.o === o ? this.fresh.t : 1,
        g = f < 1 ? 1 - Math.cos(f * 9) * (1 - f) ** 2 * 0.9 : 1,
        y = this.y.get(o) + (bob ? Math.sin(t * 1.3 + o.x) * 0.05 + 0.02 : 0);
      this.v.put(
        m,
        i,
        o.x,
        y,
        o.z,
        o.ry,
        Math.max(0.01, 2 - g),
        Math.max(0.01, g),
        Math.max(0.01, 2 - g),
        bob ? Math.sin(t * 0.9 + o.z) * 0.04 : 0,
        bob ? Math.cos(t * 1.1 + o.x) * 0.05 : 0,
      );
      m.setColorAt(i, hut ? tmp.set(HUTS[hutHue(o) % HUTS.length]) : tmp.set('#fff'));
    });
    m.count = list.length;
    m.visible = list.length > 0;
    m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }
  // A see-through copy of whatever is about to be put down. ok: whether it may stand there.
  ghost(k, x, z, ry, ok) {
    if (!k) {
      if (this.shape) this.shape.visible = false;
      return;
    }
    if (!this.shape) {
      this.shape = new THREE.Mesh(
        decoGeometry(k),
        new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false }),
      );
      this.shape.renderOrder = 3;
      this.v.dyn.add(this.shape);
    }
    const m = this.shape;
    m.visible = true;
    m.geometry = decoGeometry(k);
    m.position.set(x, this.height({ k, x, z }) + 0.03, z);
    m.rotation.y = ry;
    m.material.color.set(ok ? '#ffffff' : '#ff7a6a');
  }

  // ---- the wild things ----------------------------------------------------------------------------------------------------
  // Where one of them really spends its time: swimmers in the pond, waders at its edge, everybody else where they moved in.
  haunt(e) {
    const w = this.w,
      go = WILDLINGS[e.id].go,
      want = go === 'float' ? [-9, -0.7] : e.id === 'reedwink' ? [-0.55, -0.12] : null;
    if (!want) return { x: e.x, z: e.z };
    let best = null,
      bd = 99;
    for (let r = 1; r < 15; r += 1)
      for (let a = 0; a < 14; a++) {
        const x = e.x + Math.cos(a * 0.449 + r) * r,
          z = e.z + Math.sin(a * 0.449 + r) * r,
          h = w.h(x, z),
          d = r + (go === 'float' ? Math.max(0, h + 1.6) * 4 : 0);
        if (h > want[0] && h < want[1] && d < bd) {
          bd = d;
          best = { x, z };
        }
      }
    return best || { x: e.x, z: e.z };
  }
  ok(go, x, z) {
    const w = this.w,
      h = w.h(x, z);
    if (go === 'float') return h < -0.5;
    if (go === 'fly') return true;
    return (
      h > 0.3 && w.terrain.slopeAt(x, z) < 1.2 && !w.s.own.deco.some((o) => dist2(o.x, o.z, x, z) < DECO[o.k].r * 0.75)
    );
  }
  creatures(dt) {
    const w = this.w,
      live = w.s.own.live,
      seen = new Set(),
      hand = w.hand,
      t = this.t;
    for (const e of live) {
      seen.add(e.id);
      let b = this.wild.get(e.id);
      const K = WILDLINGS[e.id],
        go = K.go;
      if (b && (b.ex !== e.x || b.ez !== e.z)) {
        this.drop(b);
        b = null;
      }
      if (!b) {
        const m = new THREE.Mesh(wildGeometry(e.id), this.skin);
        m.castShadow = m.receiveShadow = true;
        this.v.dyn.add(m);
        const h = this.haunt(e);
        b = {
          m,
          ex: e.x,
          ez: e.z,
          home: h,
          x: h.x,
          z: h.z,
          tx: h.x,
          tz: h.z,
          ry: (e.x * 7) % TAU,
          t: 1 + (Math.abs(e.z) % 3),
          ph: Math.abs(e.x * 3 + e.z),
          pop: 0,
          joy: 0,
          roll: 0,
          go: 0,
        };
        this.wild.set(e.id, b);
      }
      b.pop = Math.min(1, b.pop + dt * 1.6);
      b.joy = Math.max(0, b.joy - dt);
      b.t -= dt;
      const far = Math.hypot(b.tx - b.x, b.tz - b.z),
        by = dist2(hand.x, hand.z, b.x, b.z) < 5 && go !== 'fly';
      if (b.t <= 0 && go !== 'stay') {
        b.t = 2.5 + Math.random() * 5;
        const a = Math.random() * TAU,
          r = 1 + Math.random() * (go === 'float' ? 2.5 : 3.4),
          x = b.home.x + Math.cos(a) * r,
          z = b.home.z + Math.sin(a) * r;
        if (this.ok(go, x, z)) {
          b.tx = x;
          b.tz = z;
        }
      }
      let y =
          go === 'float'
            ? -0.12 + Math.sin(t * 1.4 + b.ph) * 0.06
            : e.id === 'reedwink'
              ? w.h(b.x, b.z)
              : Math.max(0, w.h(b.x, b.z)),
        sy = 1 + Math.sin(t * 2.2 + b.ph) * 0.018,
        sx = 1,
        rx = 0,
        rz = 0,
        turn = null;
      if (go === 'fly') {
        const a = t * 0.9 + b.ph,
          R = 2.2;
        b.x = b.home.x + Math.cos(a) * R + Math.sin(a * 2.3) * 0.8;
        b.z = b.home.z + Math.sin(a * 1.1) * R;
        y = Math.max(0, w.h(b.x, b.z)) + 1.5 + Math.sin(t * 1.9 + b.ph) * 0.45;
        turn = Math.atan2(-Math.sin(a) * R, Math.cos(a * 1.1) * R);
        sx = 1 + Math.sin(t * 34) * 0.16;
        rz = Math.sin(t * 1.9) * 0.14;
      } else if (far > 0.12 && !by && b.joy <= 0) {
        const sp = { hop: 1.5, walk: 0.75, sidle: 1.1, float: 0.35, roll: 2.2 }[go] * (e.id === 'overmorrow' ? 1.3 : 1),
          d = Math.min(far, sp * dt),
          nx = b.x + ((b.tx - b.x) / far) * d,
          nz = b.z + ((b.tz - b.z) / far) * d;
        turn = Math.atan2(b.tx - b.x, b.tz - b.z) + (go === 'sidle' ? Math.PI / 2 : 0);
        if (this.ok(go, nx, nz)) {
          b.x = nx;
          b.z = nz;
          b.go += dt;
        } else {
          b.tx = b.x;
          b.tz = b.z;
        }
        if (go === 'hop') {
          const u = (b.go * 2.4) % 1;
          y += Math.sin(u * Math.PI) * 0.42;
          sy *= u < 0.15 || u > 0.85 ? 0.84 : 1.07;
        } else if (go === 'roll') b.roll += d / 0.6;
        else if (go !== 'float') {
          const big = e.id === 'overmorrow',
            q = b.go * (big ? 2.6 : 9);
          y += Math.abs(Math.sin(q)) * (big ? 0.12 : 0.05);
          rz = Math.sin(q) * (big ? 0.03 : 0.055);
        }
      } else {
        if (go === 'roll') {
          const up = Math.round(b.roll / TAU) * TAU;
          b.roll = damp(b.roll, up, 6, dt);
        }
        if (by) turn = Math.atan2(hand.x - b.x, hand.z - b.z);
      }
      if (b.joy > 0) {
        const u = (1 - b.joy) * 2;
        y += Math.abs(Math.sin(u * Math.PI)) * 0.8 * K.s ** 0.5;
        b.ry += dt * 7 * (b.joy > 0.5 ? 1 : 0);
        sy *= 1 + Math.sin(u * Math.PI * 2) * 0.1;
      }
      if (e.sad > 0) {
        sy *= 0.9;
        rx = 0.12;
        if (Math.random() < dt * 1.5)
          this.v.fx.solid.add({
            x: b.x,
            y: y + 1.7 * K.s,
            z: b.z,
            vy: 0.3,
            size: 0.5,
            grow: 0.5,
            life: 1.4,
            c: gray,
            a: 0.5,
          });
      }
      if (turn !== null) b.ry = dampAngle(b.ry, turn, 5, dt);
      const k = b.pop < 1 ? Math.max(0.01, 1 - Math.cos(b.pop * 9) * (1 - b.pop) ** 2) : 1;
      b.y = y;
      b.m.position.set(b.x, y, b.z);
      b.m.rotation.set(rx + b.roll, b.ry, rz, 'YXZ');
      b.m.scale.set(sx * k, sy * k, k);
      if (go !== 'float') this.v.shade.add(w, b.x, b.z, K.s * (go === 'fly' ? 0.4 : 0.62), go === 'fly' ? 0.25 : 0.42);
    }
    for (const [id, b] of this.wild)
      if (!seen.has(id)) {
        this.drop(b);
        this.wild.delete(id);
      }
  }
  drop(b) {
    b.m.removeFromParent();
  }
  joy(id) {
    const b = this.wild.get(id);
    if (b && b.joy <= 0) {
      b.joy = 1;
      b.tx = b.x;
      b.tz = b.z;
    }
    return b;
  }
  // The nearest wild thing or piece a ray passes through.
  pick(o, d, limit) {
    let best = null,
      bt = limit + 2.5;
    const test = (type, e, x, y, z, r, bias) => {
      const t = (x - o.x) * d.x + (y - o.y) * d.y + (z - o.z) * d.z;
      if (t < 1 || t - r > limit + 2) return;
      const px = o.x + d.x * t - x,
        py = o.y + d.y * t - y,
        pz = o.z + d.z * t - z,
        R = r + t * 0.006;
      if (px * px + py * py + pz * pz < R * R && t - bias < bt) {
        bt = t - bias;
        best = { type, e, id: type + (e.id || e.k), t };
      }
    };
    for (const e of this.w.s.own.live) {
      const b = this.wild.get(e.id);
      if (b)
        test(
          'wild',
          { id: e.id, x: b.x, y: b.y || 0, z: b.z, sad: e.sad },
          b.x,
          (b.y || 0) + 0.6 * WILDLINGS[e.id].s,
          b.z,
          0.75 * WILDLINGS[e.id].s,
          2,
        );
    }
    for (const e of this.w.s.own.deco) {
      const y = this.y?.get(e) ?? 0,
        r = DECO[e.k].r;
      test('deco', e, e.x, y + Math.min(1.1, r * 0.6), e.z, r * 0.85, 0);
    }
    return best;
  }

  update(dt) {
    const v = this.v,
      w = this.w,
      t = (this.t += dt),
      night = clamp(1 - v.day * 1.6);
    if (this.fresh) {
      this.fresh.t += dt * 1.5;
      if (this.fresh.t >= 1) {
        this.fresh = null;
        this.stale = true;
      } else this.stale = true;
    }
    if (this.stale) this.sync();
    this.regrow -= dt;
    if (this.dirty.size && this.regrow <= 0) {
      this.regrow = 0.12;
      let n = 0;
      for (const c of this.dirty) {
        this.fill(c);
        this.dirty.delete(c);
        if (++n > 14) break;
      }
    }
    if (!this.ringed && v.bloomAt) {
      this.ringed = true;
      const S0 = w.isle.spire,
        y = v.bloom.position.y;
      for (const p of v.bloomAt) p[1] = w.h(S0.x + p[0], S0.z + p[2]) - y + 0.25;
      v.bloomed = -1;
    }
    for (const k of ['rowboat', 'lilies']) if (this.by[k]) this.put(this.sets[k], k, this.by[k]);
    for (const k in this.spins) {
      const m = this.spins[k],
        D = DECOS[k].spin,
        list = this.by[k] || [];
      m.visible = list.length > 0;
      if (!list.length) {
        m.count = 0;
        continue;
      }
      list.forEach((o, i) => {
        const [ax, ay, az] = D.at,
          c = Math.cos(o.ry),
          s = Math.sin(o.ry),
          ph = o.x + o.z,
          f = this.fresh?.o === o ? this.fresh.t : 1,
          g = f < 1 ? Math.max(0.01, f) : 1,
          gust = 0.6 + 0.4 * Math.sin(t * 0.4 + ph * 0.1);
        this.v.put(
          m,
          i,
          o.x + ax * c + az * s,
          this.y.get(o) + ay,
          o.z - ax * s + az * c,
          o.ry +
            (D.how === 'veer'
              ? Math.sin(t * 0.35 + ph * 0.2) * 1.4 + Math.sin(t * 2.1) * 0.12
              : D.how === 'sway'
                ? Math.sin(t * 0.7 + ph) * 0.3
                : D.how === 'round'
                  ? t * 0.35 + ph
                  : 0),
          g,
          g,
          g,
          D.how === 'swing'
            ? Math.sin(t * 1.9 + ph) * 0.34 * gust
            : D.how === 'sway'
              ? Math.sin(t * 1.6 + ph) * 0.06
              : 0,
          D.how === 'turn' ? t * 0.8 + ph : 0,
        );
      });
      m.count = list.length;
      m.instanceMatrix.needsUpdate = true;
    }
    // Lights after dark, fire, and steam.
    let n = 0;
    const S1 = (this.sprites ||= []);
    w.s.own.deco.forEach((o, i) => {
      const D = DECOS[o.k],
        y = this.y.get(o) ?? 0;
      if (D.fire) {
        if (Math.random() < 0.6)
          v.fx.flame(o.x + (Math.random() - 0.5) * 0.3, y + 0.5, o.z + (Math.random() - 0.5) * 0.3, D.fire);
      }
      if (D.steam && Math.random() < dt * 9)
        v.fx.solid.add({
          x: o.x + (Math.random() - 0.5) * 2.4,
          y: y + 0.3,
          z: o.z + (Math.random() - 0.5) * 2.4,
          vy: 0.55,
          vx: 0.15,
          size: 0.5,
          grow: 0.7,
          life: 2,
          c: pale,
          a: 0.28,
        });
      if (D.splash && Math.random() < dt * 14) {
        const a = Math.random() * TAU;
        v.fx.solid.add({
          x: o.x + Math.cos(a) * 1.1,
          y: y + 0.5,
          z: o.z + Math.sin(a) * 1.1,
          vy: 1.1,
          g: 5,
          vx: Math.cos(a) * 0.5,
          vz: Math.sin(a) * 0.5,
          size: 0.14,
          life: 0.5,
          c: pale,
          a: 0.9,
        });
      }
      if (D.glow && night > 0.02) {
        v.glows.add(w, o.x, o.z, 4.6, night * 0.6, { id: 'own' + i, lift: 0.12 });
        if (n < 30) {
          const s = (S1[n] ||= this.sprite());
          const c = Math.cos(o.ry),
            q = Math.sin(o.ry);
          s.visible = true;
          s.material.color.set(D.glowColor || '#ffc864');
          s.material.opacity = night * (0.75 + Math.sin(t * 6 + i) * 0.05);
          s.position.set(o.x + D.glow[0] * c + D.glow[2] * q, y + D.glow[1], o.z - D.glow[0] * q + D.glow[2] * c);
          n++;
        }
      }
      if (!D.bob && o.k !== 'jetty' && o.k !== 'steps') v.shade.add(w, o.x, o.z, DECO[o.k].r * 1.15, 0.4);
    });
    for (; n < S1.length; n++) S1[n].visible = false;
    this.creatures(dt);
  }
  sprite() {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    s.scale.setScalar(3.4);
    this.v.dyn.add(s);
    return s;
  }
}
const NEAR = [3, 0, -3, 0, 0, 3, 0, -3, 2, 2, -2, 2, 2, -2, -2, -2, 7, 0, -7, 0, 0, 7, 0, -7],
  tmp = new THREE.Color(),
  tmp2 = new THREE.Color(),
  white = C('#ffffff'),
  pale = C('#f2fbff'),
  gray = C('#8f97a8'),
  obj = new THREE.Object3D();
