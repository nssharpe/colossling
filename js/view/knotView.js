// The cellar behind an old stone door, and the seven kinds of contraption that stand in it. The rules are in sim/knots.js.
// Each stage builds itself from a Knot, shows whatever state it's given, and says what a click on it would mean.
import * as THREE from 'three';
import { merge } from './models.js';
import { at, ball, lathe, lump, tube, flat } from './scenery.js';
import { CreatureView, glowTexture } from './creatureView.js';
import { HandView } from './handView.js';
import { clamp, damp, lerp, makeRng } from '../util.js';
import { KINDS } from '../sim/knots.js';
import { ISLES } from '../sim/isles.js';

const C = (c) => new THREE.Color(c),
  box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n),
  TAU = Math.PI * 2,
  V = new THREE.Vector3();
const tile = (w, h, d, seed) => flat(lump(box(w, h, d), 0.03, seed));
const solid = (more = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, ...more }),
  plain = (color, more = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...more });
const glowing = (color, opacity = 0.5) =>
  new THREE.SpriteMaterial({
    map: glowTexture(),
    color,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity,
  });
const GOLD = '#ffc857',
  STONE = '#8f8a9a',
  STONE2 = '#c6bfca',
  DARK = '#3d3a4c',
  FRESH = '#3fb0ee',
  SALT = '#ffa94d',
  BERRY = '#e566d2',
  MUD = '#8a6a78',
  WATER = { 1: FRESH, 2: SALT, 4: BERRY },
  RIMS = { 1: ['#2a7fb8', '#7fd0ff'], 2: ['#c9742a', '#ffb869'], 4: ['#a03a92', '#ff9ff0'] };
const CORDS = ['#e08a4a', '#4fb8a0', '#c77fd6', '#a9bf4a']; // things that are roped together share a color
function label(text, color = '#fff6e4', bg = null) {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const x = c.getContext('2d');
  if (bg) {
    x.fillStyle = bg;
    x.beginPath();
    x.arc(48, 48, 44, 0, 7);
    x.fill();
  }
  x.fillStyle = color;
  x.font = '700 62px "Colossling Text", sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, 48, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// What every stage shares: a group to build in, places that can be clicked, and a way to clear up after itself.
class Stage {
  constructor(d) {
    this.d = d;
    this.g = new THREE.Group();
    this.spots = [];
    this.own = [];
    this.solid = this.keep(solid());
    this.hover = null;
    this.t = 0;
  }
  keep(m) {
    this.own.push(m);
    return m;
  }
  add(geo, m = this.solid, x = 0, y = 0, z = 0, ry = 0, parent = this.g) {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.rotation.y = ry;
    o.castShadow = o.receiveShadow = !m.isMeshBasicMaterial;
    parent.add(o);
    return o;
  }
  spot(k, x, y, z, w = 0.96, h = 0.4, d = 0.96, m = [[x, y + 0.14, z]]) {
    const o = new THREE.Mesh(box(w, h, d));
    o.position.set(x, y, z);
    o.updateMatrixWorld();
    o.userData = { k, m };
    this.spots.push(o);
    return o;
  }
  // Where the rings go when the pointer is on a spot.
  rings(u) {
    return u.m;
  }
  // What clicking a spot does: a move for the rules, or null when it's only part of one.
  tap(k) {
    return k;
  }
  grid() {
    const { w, h } = this.d;
    this.at = (i) => [(i % w) - (w - 1) / 2, Math.floor(i / w) - (h - 1) / 2];
    this.frame = { w: w + 0.6, d: h + 0.4, h: 1, pitch: 1.02 };
  }
  board(skip = () => false) {
    const { w, h } = this.d,
      P = [];
    for (let i = 0; i < w * h; i++)
      if (!skip(i)) {
        const [x, z] = this.at(i);
        P.push([
          at(tile(0.95, 0.24, 0.95, i), x, -0.12, z),
          (i + Math.floor(i / w)) % 2 ? '#7d7488' : '#70687c',
          (i + Math.floor(i / w)) % 2 ? '#a69db0' : '#978ea3',
        ]);
      }
    this.add(merge(P));
  }
  sync() {}
  update() {}
  dispose() {
    this.g.traverse((o) => {
      o.geometry?.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    for (const o of this.spots) o.geometry.dispose();
    for (const m of this.own) {
      if (m.map && m.map !== glowTexture()) m.map.dispose();
      m.dispose();
    }
    this.g.removeFromParent();
  }
}

const beam = () => new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateZ(Math.PI / 2);
class Glimmer extends Stage {
  constructor(d, s) {
    super(d);
    this.grid();
    this.board();
    const c = d.rows.join('');
    this.turning = {};
    this.buds = {};
    const glass = this.keep(solid({ roughness: 0.15, metalness: 0.25 })),
      clear = this.keep(
        new THREE.MeshStandardMaterial({ color: '#bfeaff', transparent: true, opacity: 0.55, roughness: 0.1 }),
      );
    [...c].forEach((k, i) => {
      const [x, z] = this.at(i),
        lamp = '>v<^1234'.indexOf(k),
        dir = lamp < 0 ? -1 : lamp % 4,
        moon = lamp > 3;
      if (dir >= 0) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        g.rotation.y = (-dir * Math.PI) / 2;
        this.g.add(g);
        const A = moon ? ['#3a4468', '#7f8fc0'] : ['#6b4a2e', '#a8743f'],
          B = moon ? ['#9fb4e8', '#eef4ff'] : ['#c98f3a', '#ffd98a'];
        this.add(
          merge([
            [at(cyl(0.3, 0.38, 0.16), 0, 0.08, 0), ...A],
            [at(cyl(0.22, 0.26, 0.5, 10), 0, 0.42, 0), ...B],
            moon
              ? [at(new THREE.TorusGeometry(0.2, 0.075, 8, 18, 4.2), 0, 0.92, 0, 1, 1, 1, 0, 0, 1.1), ...B]
              : [at(new THREE.ConeGeometry(0.34, 0.3, 10), 0, 0.82, 0), ...A],
            [at(new THREE.ConeGeometry(0.2, 0.34, 10), 0.36, 0.42, 0, 1, 1, 1, 0, 0, -Math.PI / 2), ...B],
          ]),
          this.solid,
          0,
          0,
          0,
          0,
          g,
        );
        const s2 = new THREE.Sprite(this.keep(glowing(moon ? '#a9c6ff' : '#ffd98a', 0.9)));
        s2.scale.setScalar(1.3);
        s2.position.set(0.1, 0.45, 0);
        g.add(s2);
      } else if (k === '#')
        this.add(
          merge([[at(flat(lump(cyl(0.32, 0.4, 0.95, 7), 0.06, i)), 0, 0.47, 0), '#5d5768', '#a69db0']]),
          this.solid,
          x,
          0,
          z,
        );
      else if (k === 'z') this.sleeper(i, x, z);
      else if (k === '*' || k === 'm') {
        const pale = k === 'm',
          N = pale ? 5 : 7,
          g = new THREE.Group();
        g.position.set(x, 0, z);
        this.g.add(g);
        this.add(
          merge([
            [
              tube(
                [
                  [0, 0, 0],
                  [0.04, 0.16, 0],
                  [0, 0.3, 0],
                ],
                0.045,
                6,
                6,
              ),
              '#4f8a4a',
              '#8fc46a',
            ],
            [at(ball(8, 6), 0.16, 0.06, 0.05, 0.16, 0.04, 0.09, 0, 0.5), '#5f9a52', '#9fd88a'],
            [at(ball(8, 6), -0.15, 0.06, -0.04, 0.16, 0.04, 0.09, 0, 0.5), '#5f9a52', '#9fd88a'],
          ]),
          this.solid,
          0,
          0,
          0,
          0,
          g,
        );
        const m = this.keep(
            new THREE.MeshStandardMaterial({
              color: '#7f86a8',
              roughness: 0.6,
              emissive: pale ? '#6f9cff' : '#ffb347',
              emissiveIntensity: 0,
            }),
          ),
          ps = [];
        if (pale)
          this.add(
            merge([
              [
                at(new THREE.TorusGeometry(0.3, 0.05, 6, 20, 4), 0, 0.03, 0, 1, 1, 1, Math.PI / 2, 0, 0.6),
                '#9fb4e8',
                '#eef4ff',
              ],
            ]),
            this.solid,
            0,
            0,
            0,
            0,
            g,
          );
        for (let j = 0; j < N; j++) {
          const p = new THREE.Group();
          p.position.y = 0.32;
          p.rotation.y = (j / N) * TAU;
          const o = this.add(
            pale
              ? at(new THREE.ConeGeometry(0.11, 0.5, 5), 0, 0.24, 0, 1, 1, 0.5)
              : at(ball(8, 6), 0, 0.18, 0, 0.1, 0.2, 0.05),
            m,
            0,
            0,
            0.03,
            0,
            p,
          );
          o.castShadow = false;
          g.add(p);
          ps.push(p);
        }
        const hb = new THREE.Sprite(this.keep(glowing(pale ? '#8fb4ff' : '#ffc66a', 0)));
        hb.scale.setScalar(1.5);
        hb.position.y = 0.45;
        g.add(hb);
        this.buds[i] = { ps, m, hb, k: 0, open: pale ? '#dfe9ff' : '#ff9f6a' };
      } else if ('abAB'.includes(k) || 'st'.includes(k)) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        this.g.add(g);
        const stuck = 'AB'.includes(k),
          half = 'st'.includes(k);
        this.add(
          merge([
            [
              at(cyl(0.34, 0.38, 0.1, stuck ? 4 : 16), 0, 0.05, 0),
              stuck ? '#3a3444' : '#8a6a3a',
              stuck ? '#5a5266' : '#e0b45c',
            ],
            [at(cyl(0.05, 0.05, 0.2, 6), 0, 0.15, 0), '#4a4356'],
          ]),
          this.solid,
          0,
          0,
          0,
          0,
          g,
        );
        if (half) {
          const o = this.add(at(box(1.02, 0.56, 0.07), 0, 0.5, 0), clear, 0, 0, 0, 0, g);
          o.castShadow = false;
          this.add(
            merge([
              [at(box(1.08, 0.05, 0.1), 0, 0.8, 0), '#7fc4de', '#d6f4ff'],
              [at(box(1.08, 0.05, 0.1), 0, 0.21, 0), '#7fc4de', '#d6f4ff'],
            ]),
            glass,
            0,
            0,
            0,
            0,
            g,
          );
        } else
          this.add(
            merge([
              [at(box(1.02, 0.56, 0.08), 0, 0.5, 0), stuck ? '#8d93a6' : '#dfe9ff', '#ffffff'],
              [at(box(1.1, 0.07, 0.13), 0, 0.81, 0), stuck ? '#3a3444' : '#a87a3a', stuck ? '#5a5266' : '#ffd27a'],
              [at(box(1.1, 0.07, 0.13), 0, 0.2, 0), stuck ? '#3a3444' : '#a87a3a', stuck ? '#5a5266' : '#ffd27a'],
            ]),
            glass,
            0,
            0,
            0,
            0,
            g,
          );
        this.turning[i] = g;
        if (!stuck) this.spot(i, x, 0.4, z, 0.96, 0.9, 0.96, [[x, 0.06, z]]);
      }
    });
    this.rays = this.keep(plain('#ffe59a', { transparent: true, opacity: 0.95 }));
    this.haze = this.keep(
      plain('#ffb84a', { transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.rays2 = this.keep(plain('#cfe0ff', { transparent: true, opacity: 0.95 }));
    this.haze2 = this.keep(
      plain('#6f9cff', { transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.cords();
    this.lines = [...Array(110)].map(() => {
      const g = new THREE.Group(),
        a = new THREE.Mesh(beam(), this.rays),
        b = new THREE.Mesh(beam(), this.haze);
      a.scale.set(1, 0.035, 0.035);
      b.scale.set(1, 0.12, 0.12);
      g.add(a, b);
      g.visible = false;
      this.g.add(g);
      return g;
    });
    this.sync(s, true);
  }
  // Somebody small, asleep under a cap. Light on it wakes it up, and it isn't pleased.
  sleeper(i, x, z) {
    const g = new THREE.Group(),
      body = new THREE.Group();
    g.position.set(x, 0, z);
    this.g.add(g);
    g.add(body);
    this.add(merge([[at(cyl(0.4, 0.43, 0.07, 18), 0, 0.035, 0), '#3f5f8a', '#7fa6d6']]), this.solid, 0, 0, 0, 0, g);
    this.add(
      merge([
        [at(ball(12, 9), 0, 0.27, 0, 0.3, 0.25, 0.27), '#7a5a8a', '#c9a3d6'],
        [at(ball(8, 6), 0.17, 0.1, 0.2, 0.09, 0.06, 0.1), '#7a5a8a', '#c9a3d6'],
        [at(ball(8, 6), -0.17, 0.1, 0.2, 0.09, 0.06, 0.1), '#7a5a8a', '#c9a3d6'],
        [at(new THREE.ConeGeometry(0.2, 0.36, 9), 0.07, 0.6, -0.04, 1, 1, 1, 0, 0, -0.5), '#3a5fb0', '#8fb4ff'],
        [at(ball(7, 5), 0.21, 0.76, -0.04, 0.065), '#ffffff'],
        [
          at(new THREE.TorusGeometry(0.19, 0.05, 6, 16), 0, 0.47, -0.02, 1, 1, 1, Math.PI / 2 - 0.1, 0.3),
          '#ffffff',
          '#dfe9ff',
        ],
      ]),
      this.solid,
      0,
      0,
      0,
      0,
      body,
    );
    const shut = this.add(
        merge(
          [-1, 1].map((k) => [
            at(new THREE.TorusGeometry(0.055, 0.016, 5, 10, Math.PI), k * 0.11, 0.3, 0.265, 1, 1, 1, -0.2, 0, Math.PI),
            '#2a2034',
          ]),
        ),
        this.solid,
        0,
        0,
        0,
        0,
        body,
      ),
      wide = this.add(
        merge(
          [-1, 1].flatMap((k) => [
            [at(ball(8, 6), k * 0.11, 0.31, 0.25, 0.075, 0.085, 0.04), '#ffffff'],
            [at(ball(6, 5), k * 0.11, 0.31, 0.288, 0.03, 0.04, 0.02), '#2a2034'],
          ]),
        ),
        this.solid,
        0,
        0,
        0,
        0,
        body,
      ),
      cross = this.add(
        merge([
          [at(box(0.09, 0.3, 0.09), 0, 1.2, 0), '#ff5d4a', '#ff8a6a'],
          [at(ball(7, 5), 0, 0.96, 0, 0.065), '#ff5d4a'],
        ]),
        this.keep(solid({ emissive: '#ff3a2a', emissiveIntensity: 0.5 })),
        0,
        0,
        0,
        0,
        g,
      );
    (this.dozing ||= {})[i] = { body, shut, wide, cross };
  }
  // The ropes between mirrors that turn together, and a ring in the same color round each.
  cords() {
    this.tied = (this.d.pairs || []).map(([a, b], n) => {
      const [x, z] = this.at(a),
        [u, v] = this.at(b),
        m = this.keep(solid({ color: CORDS[n % 4], roughness: 0.85 })),
        k = Math.hypot(u - x, v - z) || 1,
        ox = ((v - z) / k) * 0.3,
        oz = (-(u - x) / k) * 0.3,
        P = [
          [x, 0.05, z],
          [x + (u - x) * 0.3 + ox, 0.04, z + (v - z) * 0.3 + oz],
          [x + (u - x) * 0.7 + ox, 0.04, z + (v - z) * 0.7 + oz],
          [u, 0.05, v],
        ],
        ring = (p, q) => at(new THREE.TorusGeometry(0.43, 0.055, 7, 26), p, 0.05, q, 1, 1, 1, Math.PI / 2);
      this.add(
        merge([
          [tube(P, 0.05, Math.ceil(k * 8), 6), '#fff'],
          [ring(x, z), '#fff'],
          [ring(u, v), '#fff'],
        ]),
        m,
      );
      return { m, n: [a, b], c: C(CORDS[n % 4]) };
    });
  }
  rings(u) {
    return (this.d.pairs?.find((p) => p.includes(u.k)) || [u.k]).map((i) => {
      const [x, z] = this.at(i);
      return [x, 0.06, z];
    });
  }
  sync(s, now) {
    this.s = s;
    for (const [i, g] of Object.entries(this.turning)) {
      g.userData.to = s.t[i] ? -Math.PI / 4 : Math.PI / 4;
      if (now) g.rotation.y = g.userData.to;
    }
    const { lit, woke, runs } = KINDS.glimmer.trace(this.d, s),
      { w, h } = this.d;
    this.lit = lit;
    this.woke = woke;
    this.lines.forEach((l, n) => {
      const r = runs[n];
      l.visible = !!r;
      if (!r) return;
      l.children[0].material = r[4] ? this.rays2 : this.rays;
      l.children[1].material = r[4] ? this.haze2 : this.haze;
      const ax = r[0] - (w - 1) / 2,
        az = r[1] - (h - 1) / 2,
        bx = r[2] - (w - 1) / 2,
        bz = r[3] - (h - 1) / 2;
      l.position.set((ax + bx) / 2, 0.48, (az + bz) / 2);
      l.rotation.y = Math.atan2(-(bz - az), bx - ax);
      l.scale.set(Math.hypot(bx - ax, bz - az) || 0.001, 1, 1);
    });
    this.grow = now ? 1 : 0;
  }
  update(dt) {
    this.t += dt;
    this.grow = Math.min(1, this.grow + dt * 5);
    this.rays.opacity = this.rays2.opacity = 0.35 + 0.6 * this.grow;
    this.haze.opacity = 0.24 + 0.07 * Math.sin(this.t * 3);
    this.haze2.opacity = 0.34 + 0.07 * Math.sin(this.t * 3);
    for (const o of this.tied) o.m.color.lerp(o.n.includes(this.hover) ? C('#fff3c0') : o.c, Math.min(1, dt * 12));
    for (const [i, o] of Object.entries(this.dozing || {})) {
      const up = this.woke.has(+i);
      o.shut.visible = !up;
      o.wide.visible = o.cross.visible = up;
      o.body.scale.set(1, 1 + (up ? 0.1 * Math.abs(Math.sin(this.t * 9)) : 0.035 * Math.sin(this.t * 1.6 + +i)), 1);
      o.body.position.y = up ? Math.abs(Math.sin(this.t * 9)) * 0.08 : 0;
    }
    for (const g of Object.values(this.turning)) g.rotation.y = damp(g.rotation.y, g.userData.to, 14, dt);
    for (const [i, b] of Object.entries(this.buds)) {
      b.k = damp(b.k, this.lit.has(+i) ? 1 : 0, 5, dt);
      b.m.color.set('#7f86a8').lerp(C(b.open), b.k);
      b.m.emissiveIntensity = b.k * 0.5;
      b.hb.material.opacity = b.k * 0.75;
      b.ps.forEach((p) => {
        p.children[0].rotation.x = 0.12 + b.k * 1.0;
      });
    }
  }
}

class Runnel extends Stage {
  constructor(d, s) {
    super(d);
    this.grid();
    this.board();
    this.turning = {};
    this.water = [];
    const bits = (m) => [0, 1, 2, 3].filter((k) => m & (1 << k));
    d.t.forEach((m, i) => {
      if (!m) return;
      if (d.x?.[i] !== undefined) return this.double(i, d.x[i]);
      const [x, z] = this.at(i),
        g = new THREE.Group();
      g.position.set(x, 0, z);
      this.g.add(g);
      const want = d.want?.[i] || 0,
        own = d.src.indexOf(i) >= 0 ? 1 << d.src.indexOf(i) : 0,
        P = [[at(tile(0.9, 0.16, 0.9, i + 40), 0, 0.07, 0), '#5a5468', '#a198ad']],
        W = [],
        n = bits(m).length,
        src = d.src.indexOf(i),
        pool = n === 1 && src < 0;
      for (const k of bits(m)) {
        P.push([
          at(box(0.5, 0.03, 0.34).translate(0.25, 0, 0), 0, 0.155, 0, 1, 1, 1, 0, (-k * Math.PI) / 2),
          '#1f2433',
        ]);
        for (const sd of [-1, 1])
          P.push([
            at(box(0.3, 0.09, 0.07).translate(0.325, 0, sd * 0.2), 0, 0.17, 0, 1, 1, 1, 0, (-k * Math.PI) / 2),
            '#8f879c',
            '#ece5ef',
          ]);
        W.push([at(box(0.5, 0.03, 0.3).translate(0.25, 0, 0), 0, 0.185, 0, 1, 1, 1, 0, (-k * Math.PI) / 2), '#fff']);
      }
      P.push([at(box(0.35, 0.03, 0.35), 0, 0.155, 0), '#1f2433']);
      if (n > 1 && src < 0)
        for (let k = 0; k < 4; k++)
          if (!(m & (1 << k)))
            P.push([
              at(box(0.07, 0.09, 0.47), 0.2, 0.17, 0, 1, 1, 1, 0, 0).rotateY((-k * Math.PI) / 2),
              '#8f879c',
              '#ece5ef',
            ]);
      if (pool || src >= 0) {
        P.push([
          at(new THREE.TorusGeometry(0.3, 0.07, 8, 24), 0, 0.18, 0, 1, 1, 1, Math.PI / 2),
          ...(RIMS[want] || ['#8f879c', '#ddd6e2']),
        ]);
        W.push([at(cyl(0.29, 0.29, 0.04, 22), 0, 0.19, 0), '#fff']);
      } else W.push([at(cyl(0.16, 0.16, 0.032, 12), 0, 0.185, 0), '#fff']);
      if (src >= 0) {
        P.push([
          lathe(
            [
              [0.001, 0.5],
              [0.16, 0.48],
              [0.1, 0.38],
              [0.07, 0.2],
              [0.14, 0.16],
            ],
            14,
          ),
          ...RIMS[own],
        ]);
      } // the spring
      if (want === 4)
        for (let a = 0; a < 3; a++)
          P.push([at(ball(8, 6), Math.cos(a * 2.1) * 0.1, 0.25, Math.sin(a * 2.1) * 0.1, 0.085), '#7a2a6e', '#ff9ff0']); // berries
      if (want === 2)
        for (let a = 0; a < 3; a++)
          P.push([
            at(box(0.09, 0.13, 0.09), Math.cos(a * 2.1) * 0.1, 0.22, Math.sin(a * 2.1) * 0.1, 1, 1, 1, 0.3, a, 0.2),
            '#ffffff',
            '#fff3e0',
          ]); // salt crystals, so it isn't only a color
      this.add(merge(P), this.solid, 0, 0, 0, 0, g);
      const wm = this.keep(
          new THREE.MeshStandardMaterial({
            color: FRESH,
            roughness: 0.12,
            metalness: 0.1,
            transparent: true,
            opacity: 0,
            emissive: FRESH,
            emissiveIntensity: 0.25,
          }),
        ),
        o = this.add(merge(W), wm, 0, 0, 0, 0, g);
      o.castShadow = false;
      this.water.push({ i, m: wm, k: 0, o });
      this.turning[i] = { g, to: 0, r: 0 };
      if (KINDS.runnel.can(d, s, i)) this.spot(i, x, 0.1, z, 0.98, 0.3, 0.98, [[x, 0.24, z]]);
    });
    this.drops = new THREE.InstancedMesh(
      ball(8, 6),
      this.keep(new THREE.MeshStandardMaterial({ roughness: 0.15, emissive: '#3a7fb0', emissiveIntensity: 0.25 })),
      60,
    );
    this.drops.setColorAt(0, C('#fff'));
    this.drops.frustumCulled = false;
    this.g.add(this.drops);
    this.sync(s, true);
  }
  // A stone with two channels that never meet, each round its own corner.
  double(i, turn) {
    const [x, z] = this.at(i),
      g = new THREE.Group();
    g.position.set(x, 0, z);
    this.g.add(g);
    const P = [[at(tile(0.9, 0.16, 0.9, i + 40), 0, 0.07, 0), '#4a4a72', '#8f92c4']],
      arc = (cx, cz, a0, r, w, h, y) =>
        [...Array(7)].map((_, j) => {
          const a = a0 + (((j + 0.5) / 7) * Math.PI) / 2;
          return at(
            box((r * Math.PI) / 14 + 0.035, h, w),
            cx + Math.cos(a) * r,
            y,
            cz + Math.sin(a) * r,
            1,
            1,
            1,
            0,
            -a - Math.PI / 2,
          );
        });
    [0, 1].forEach((n) => {
      const k = (turn + n * 2) % 4,
        c = [
          [0.5, 0.5],
          [-0.5, 0.5],
          [-0.5, -0.5],
          [0.5, -0.5],
        ][k],
        a0 = Math.PI + (k * Math.PI) / 2,
        W = [];
      for (const q of arc(c[0], c[1], a0, 0.5, 0.3, 0.03, 0.157)) P.push([q, '#1f2433']);
      for (const sd of [0.3, 0.7])
        for (const q of arc(c[0], c[1], a0, sd, 0.07, 0.1, 0.175)) P.push([q, '#8f879c', '#ece5ef']);
      for (const q of arc(c[0], c[1], a0, 0.5, 0.28, 0.03, 0.187)) W.push([q, '#fff']);
      const m = this.keep(
          new THREE.MeshStandardMaterial({
            color: FRESH,
            roughness: 0.12,
            metalness: 0.1,
            transparent: true,
            opacity: 0,
            emissive: FRESH,
            emissiveIntensity: 0.25,
          }),
        ),
        o = this.add(merge(W), m, 0, 0, 0, 0, g);
      o.castShadow = false;
      this.water.push({ i, m, k: 0, o, side: k });
    });
    this.add(merge(P), this.solid, 0, 0, 0, 0, g);
    this.turning[i] = { g, to: 0, r: 0 };
    this.spot(i, x, 0.1, z, 0.98, 0.3, 0.98, [[x, 0.24, z]]);
  }
  sync(s, now) {
    for (const [i, o] of Object.entries(this.turning)) {
      const want = s.r[i];
      while (((o.r % 4) + 4) % 4 !== want) o.r++;
      o.to = (-o.r * Math.PI) / 2;
      if (now) o.g.rotation.y = o.to;
    }
    const f = KINDS.runnel.flow(this.d, s);
    this.wet = f.wet;
    this.leaks = f.leaks;
    for (const w of this.water) {
      w.has = f.half[w.i][w.side === undefined ? 0 : KINDS.runnel.part(this.d, s, w.i, (w.side + s.r[w.i]) % 4)];
      if (w.has) {
        const c = WATER[w.has] || MUD;
        w.m.color.set(c);
        w.m.emissive.set(c);
      }
    }
  }
  update(dt) {
    const t = (this.t += dt),
      M = new THREE.Matrix4();
    for (const o of Object.values(this.turning)) o.g.rotation.y = damp(o.g.rotation.y, o.to, 15, dt);
    this.water.forEach((w, i) => {
      w.k = damp(w.k, w.has ? 1 : 0, 7, dt);
      w.m.opacity = w.k * 0.95;
      w.o.visible = w.k > 0.02;
      w.m.emissiveIntensity = 0.28 + 0.1 * Math.sin(t * 3 + i);
    });
    let n = 0;
    for (const [i, k] of this.leaks) {
      const [x, z] = this.at(i),
        dx = [1, 0, -1, 0][k],
        dz = [0, 1, 0, -1][k];
      for (let j = 0; j < 3 && n < 60; j++, n++) {
        const u = (t * 1.4 + j / 3 + i * 0.13) % 1;
        M.makeScale(0.07, 0.09, 0.07).setPosition(
          x + dx * (0.48 + u * 0.28),
          0.24 + 0.5 * u * (1 - u) * 2 - u * 0.22,
          z + dz * (0.48 + u * 0.28),
        );
        this.drops.setMatrixAt(n, M);
        this.drops.setColorAt(n, C(WATER[this.wet[i]] || MUD));
      }
    }
    this.drops.count = n;
    this.drops.instanceMatrix.needsUpdate = true;
    if (this.drops.instanceColor) this.drops.instanceColor.needsUpdate = true;
  }
}

const big = (w, parcel) => (parcel ? 0.42 : 0.29 + Math.cbrt(Math.abs(w)) * 0.1); // a parcel's size gives nothing away
const TONE = ['#e8694a', '#4f9fd0', '#7fb84e', '#b06ad0', '#e6a93a', '#4fb8a0', '#e07aa0', '#8a8fe0', '#c98a5a'];
class Mobile extends Stage {
  constructor(d, s) {
    super(d);
    this.arms = [];
    this.hooks = [];
    this.held = -1;
    this.cord = this.keep(solid({ color: '#cbb089' }));
    const U = [1.22, 0.58, 0.4];
    // Arms hang from arms, each in its own group, so that a tilt carries everything below it round.
    const build = (a, parent, depth, x, drop) => {
      const g = new THREE.Group();
      g.position.set(x, -drop, 0);
      parent.add(g);
      const u = U[depth],
        far = Math.max(...a.map(([o]) => Math.abs(o))),
        P = [
          [at(box(far * 2 * u + 0.3, 0.13, 0.17), 0, 0, 0), '#8a5a34', '#d9a063'],
          [at(ball(10, 7), 0, 0.02, 0, 0.15), '#c98f3a', '#ffd98a'],
        ];
      for (let k = 1; k <= far; k++)
        for (const sd of [-1, 1]) P.push([at(ball(7, 5), sd * k * u, 0.09, 0, 0.055), '#fff6e4']); // one bead for every step from the middle
      const top = this.add(merge([[at(cyl(0.03, 0.03, drop, 6), 0, drop / 2, 0), '#fff']]), this.cord, 0, 0, 0, 0, g),
        rod = new THREE.Group();
      g.add(rod);
      this.add(merge(P), this.solid, 0, 0, 0, 0, rod);
      this.arms.push({ a, g, rod, kids: [], k: 0, far: far * u + 0.5 });
      const me = this.arms.at(-1);
      void top;
      for (const [o, c] of a) {
        const deep = Array.isArray(c);
        if (deep) {
          const h = new THREE.Group();
          h.position.set(o * u, 0, 0);
          rod.add(h);
          me.kids.push(h);
          build(c, h, depth + 1, 0, depth ? 1.5 : 2.15);
        } else {
          const h = new THREE.Group(),
            L = depth ? 0.5 : 0.55;
          h.position.set(o * u, 0, 0);
          rod.add(h);
          me.kids.push(h);
          this.add(
            merge([
              [at(cyl(0.025, 0.025, L, 5), 0, -L / 2, 0), '#cbb089'],
              [
                at(new THREE.TorusGeometry(0.1, 0.03, 6, 14, 4.4), 0, -L - 0.08, 0, 1, 1, 1, 0, 0, 2.5),
                '#c98f3a',
                '#ffd98a',
              ],
            ]),
            this.solid,
            0,
            0,
            0,
            0,
            h,
          );
          this.hooks[c] = { h, L: L + 0.16 };
        }
      }
    };
    build(d.arm, this.g, 0, 0, 0.9);
    this.g.updateMatrixWorld(true);
    let x0 = 0,
      x1 = 0,
      low = 0;
    for (const A of this.arms) {
      const p = A.g.getWorldPosition(new THREE.Vector3()),
        far = A.far;
      x0 = Math.min(x0, p.x - far);
      x1 = Math.max(x1, p.x + far);
      low = Math.min(low, p.y);
    }
    const n = d.w.length,
      sh = low - 2.9,
      half = (n * 1.12 + 0.6) / 2,
      mid = (x0 + x1) / 2;
    const up = (this.up = -2.3 - sh);
    this.g.position.set(-mid, up, 0);
    this.frame = {
      w: Math.max(x1 - x0, half * 2) + 1.6,
      d: 1,
      h: 1 - sh,
      pitch: 0.05,
      y: up + sh / 2 + 0.15,
      top: up,
      hang: -mid,
    };
    this.stones = d.w.map((w, i) => {
      const up = w < 0,
        parcel = i === d.hide,
        r = big(w, parcel),
        o = this.add(
          parcel
            ? merge([
                [at(tile(r * 1.9, r * 1.7, r * 1.6, i), 0, -r, 0), '#9a6a3a', '#e0b070'],
                [at(box(r * 0.3, r * 1.76, r * 1.66), 0, -r, 0), '#c0392b', '#ff7a5a'],
                [at(box(r * 1.96, r * 0.28, r * 1.66), 0, -r, 0), '#c0392b', '#ff7a5a'],
                [at(new THREE.TorusGeometry(0.12, 0.035, 6, 12), 0.1, -0.02, 0, 1, 0.7, 1, 0, 0.5), '#ff7a5a'],
                [at(new THREE.TorusGeometry(0.12, 0.035, 6, 12), -0.1, -0.02, 0, 1, 0.7, 1, 0, -0.5), '#ff7a5a'],
              ])
            : merge([
                [
                  at(flat(lump(new THREE.IcosahedronGeometry(1, 1), 0.16, i + 3)), 0, -r, 0, r, r * 0.95, r * 0.85),
                  '#fff',
                  '#fff',
                ],
                [at(new THREE.TorusGeometry(0.07, 0.025, 6, 12), 0, 0.03, 0), '#fff'],
                ...(up
                  ? [-1, 1].flatMap((k) =>
                      [0, 1, 2].map((j) => [
                        at(
                          ball(8, 5),
                          k * (r + 0.08 + j * 0.07),
                          -r + 0.2 - j * 0.12,
                          -0.02 * j,
                          0.2 - j * 0.03,
                          0.07,
                          0.11,
                          0,
                          0,
                          k * (0.75 - j * 0.3),
                        ),
                        '#dfefff',
                        '#ffffff',
                      ]),
                    )
                  : []),
              ]),
          this.keep(solid({ color: parcel ? '#ffffff' : up ? '#bfe3ff' : TONE[w % TONE.length], roughness: 0.8 })),
        ),
        num = new THREE.Sprite(
          this.keep(
            new THREE.SpriteMaterial({
              map: label(parcel ? '?' : up ? `\u2191${-w}` : String(w), '#fff6e4', '#16323a'),
              depthTest: false,
              transparent: true,
            }),
          ),
        );
      num.scale.setScalar(0.46);
      num.position.set(0, -r, 0);
      num.renderOrder = 6;
      o.add(num);
      o.userData.r = r;
      return o;
    });
    this.add(
      merge([[at(tile(d.w.length * 1.12 + 0.5, 0.2, 1, 4), 0, 0, 0), '#6a4a30', '#c08a55']]),
      this.solid,
      mid,
      sh - 0.1,
      0,
    );
    this.g.updateMatrixWorld(true);
    this.home = d.w.map((w, i) => [mid + (i - (n - 1) / 2) * 1.12, sh + 0.06 + big(w, i === d.hide) * 1.9, 0.1]);
    for (let i = 0; i < d.w.length; i++) this.spot(`s${i}`, 0, 0, 0, 0.95, 1.05, 0.9);
    for (let i = 0; i < this.hooks.length; i++) this.spot(`h${i}`, 0, 0, 0, 0.72, 0.86, 0.7);
    this.spot('shelf', 0, up + sh + 0.4, -0.3, n * 1.12 + 1, 1.7, 0.4, []);
    this.sync(s, true);
  }
  tap(k) {
    if (k[0] === 's' && k !== 'shelf') {
      const st = +k.slice(1),
        hook = this.s.at.indexOf(st);
      if (this.held >= 0 && this.held !== st && hook >= 0) {
        const m = [this.held, hook];
        this.held = -1;
        return m;
      }
      this.held = this.held === st ? -1 : st;
      return null;
    }
    if (this.held < 0) {
      if (k[0] === 'h' && this.s.at[+k.slice(1)] >= 0) this.held = this.s.at[+k.slice(1)];
      return null;
    }
    const m = [this.held, k === 'shelf' ? -1 : +k.slice(1)];
    this.held = -1;
    return m;
  }
  hintSpots(m) {
    return [`s${m[0]}`, `h${m[1]}`];
  }
  sync(s) {
    this.s = s;
    for (const A of this.arms) {
      const p = KINDS.mobile.pull(this.d, s, A.a),
        w = KINDS.mobile.heavy(this.d, s, A.a);
      A.to = p ? -Math.sign(p) * Math.min(0.34, 0.07 + Math.abs(p) / (Math.abs(w) * 9 + 4)) : 0;
      A.level = p === 0;
    }
  }
  update(dt, aim) {
    const t = (this.t += dt);
    for (const A of this.arms) {
      A.k = damp(A.k, A.to + Math.sin(t * 1.1 + A.a.length) * 0.008, 3.2, dt);
      A.rod.rotation.z = A.k;
      for (const h of A.kids) h.rotation.z = -A.k;
    }
    this.g.updateMatrixWorld(true); // what hangs, hangs straight
    this.stones.forEach((o, i) => {
      const on = this.s.at.indexOf(i),
        T = V;
      if (i === this.held && aim)
        T.copy(aim)
          .sub(this.g.position)
          .add(tmp.set(0, 0.3, 0.9));
      else if (on >= 0) this.hooks[on].h.localToWorld(T.set(0, -this.hooks[on].L, 0)).sub(this.g.position);
      else T.set(...this.home[i]);
      const q = i === this.held ? 22 : 11;
      o.position.set(damp(o.position.x, T.x, q, dt), damp(o.position.y, T.y, q, dt), damp(o.position.z, T.z, q, dt));
    });
    for (const o of this.spots) {
      const k = o.userData.k;
      if (k === 'shelf') continue;
      const n = +k.slice(1);
      if (k[0] === 's') {
        o.position.copy(this.stones[n].position).add(this.g.position);
        o.position.y -= this.stones[n].userData.r;
        if (n === this.held) o.position.y = -99;
      } else {
        this.hooks[n].h.localToWorld(o.position.set(0, -this.hooks[n].L - 0.2, 0));
      }
      o.updateMatrixWorld();
      o.userData.m = [[o.position.x, o.position.y, o.position.z + 0.3]];
    }
  }
}

class Slide extends Stage {
  constructor(d, s, pet) {
    super(d);
    this.grid();
    const c = d.rows.join(''),
      P = [],
      ice = this.keep(solid({ roughness: 0.16, metalness: 0.05 }));
    this.fruit = {};
    this.thin = {};
    let n = 0,
      m = 0;
    [...c].forEach((k, i) => {
      const [x, z] = this.at(i);
      P.push([
        at(box(0.985, 0.2, 0.985), x, -0.1, z),
        '#8fc6de',
        (i + Math.floor(i / d.w)) % 2 ? '#d9f2fb' : '#c8e9f6',
      ]);
      if (k === '#')
        this.add(
          merge([
            [
              at(flat(lump(new THREE.IcosahedronGeometry(1, 1), 0.3, i)), 0, 0.3, 0, 0.47, 0.5, 0.47),
              '#5d6478',
              '#a9b0c0',
            ],
            [at(ball(9, 6), 0, 0.64, 0, 0.34, 0.16, 0.34), '#ffffff'],
          ]),
          this.solid,
          x,
          0,
          z,
          i,
        );
      else if (k === 'O')
        (this.balls ||= []).push(
          this.add(
            merge([
              [
                at(flat(lump(new THREE.IcosahedronGeometry(1, 2), 0.09, i)), 0, 0, 0, 0.4, 0.4, 0.4),
                '#b9d6ea',
                '#ffffff',
              ],
              ...[0, 1, 2].map((j) => [
                at(ball(6, 4), Math.cos(j * 2.3) * 0.3, Math.sin(j * 1.9) * 0.24, 0.22 - j * 0.2, 0.07),
                '#8fb0cc',
              ]),
            ]),
            this.solid,
            x,
            0.38,
            z,
          ),
        );
      else if (k === 'D') {
        this.add(
          merge([
            [at(new THREE.TorusGeometry(0.36, 0.13, 8, 22), 0, 0.08, 0, 1, 1, 1, Math.PI / 2), '#8a4a30', '#e39a6a'],
            [at(cyl(0.36, 0.36, 0.06, 20), 0, 0.03, 0), '#ffd9a8', '#fff3dc'],
          ]),
          this.solid,
          x,
          0,
          z,
        );
        const h = new THREE.Sprite(this.keep(glowing(GOLD, 0.15)));
        h.scale.setScalar(1.9);
        h.position.set(x, 0.3, z);
        this.g.add(h);
        this.den = h;
      } else if (k === 'o')
        this.fruit[n++] = this.add(
          merge([
            [at(ball(12, 9), 0, 0.25, 0, 0.21), '#c02a4a', '#ff6a7a'],
            [at(ball(6, 4), 0.06, 0.47, 0, 0.12, 0.04, 0.07, 0, 0, 0.4), '#4f8a4a', '#9fd88a'],
          ]),
          this.solid,
          x,
          0,
          z,
        );
      else if (k === '~') {
        const g = this.add(
            merge(
              [0, 1, 2, 3].map((j) => [
                at(
                  box(0.05, 0.014, 0.5 - j * 0.06),
                  Math.cos(j * 1.5) * 0.14,
                  0.012,
                  Math.sin(j * 1.5) * 0.14,
                  1,
                  1,
                  1,
                  0,
                  j * 0.85,
                ),
                '#4f86a8',
              ]),
            ),
            this.solid,
            x,
            0,
            z,
          ),
          sl = this.add(
            merge(
              [0, 1, 2, 3, 4].map((j) => [
                at(
                  flat(lump(ball(7, 5), 0.2, j + i)),
                  Math.cos(j * 1.26) * 0.24,
                  0.04,
                  Math.sin(j * 1.26) * 0.24,
                  0.24,
                  0.13,
                  0.22,
                ),
                '#a9c4d4',
                '#ffffff',
              ]),
            ),
            this.solid,
            x,
            0,
            z,
          );
        this.thin[m++] = { crack: g, slush: sl };
      }
      // A click anywhere in line with it sends it that way.
      this.spot(i, x, 0, z, 1, 0.3, 1, [[x, 0.06, z]]);
    });
    this.add(merge(P), ice);
    const E = [];
    for (let i = -1; i <= d.w; i++)
      for (const z of [-1, d.h])
        E.push([
          at(
            flat(lump(ball(8, 6), 0.2, i + z + 9)),
            i - (d.w - 1) / 2,
            0.02,
            z - (d.h - 1) / 2 + (z < 0 ? 0.3 : -0.3),
            0.62,
            0.34,
            0.4,
          ),
          '#cfe3ee',
          '#ffffff',
        ]);
    for (let j = 0; j < d.h; j++)
      for (const x of [-1, d.w])
        E.push([
          at(
            flat(lump(ball(8, 6), 0.2, j + x + 30)),
            x - (d.w - 1) / 2 + (x < 0 ? 0.3 : -0.3),
            0.02,
            j - (d.h - 1) / 2,
            0.4,
            0.34,
            0.62,
          ),
          '#cfe3ee',
          '#ffffff',
        ]);
    this.add(merge(E));
    this.pet = pet;
    this.g.add(pet.group);
    this.way = [];
    this.sync(s, true);
    this.face = 0;
  }
  get busy() {
    return this.way.length > 0 || !!this.roll;
  }
  // Which way a click on this square means, from where it's sitting.
  toward(k) {
    const w = this.d.w,
      a = this.s.at,
      dx = (k % w) - (a % w),
      dz = Math.floor(k / w) - Math.floor(a / w);
    return !dx && !dz ? null : Math.abs(dx) >= Math.abs(dz) ? (dx > 0 ? 0 : 2) : dz > 0 ? 1 : 3;
  }
  tap(k) {
    return this.busy ? null : this.toward(k);
  }
  rings(u) {
    if (this.busy) return [];
    const dir = this.toward(u.k);
    if (dir === null) return [];
    const p = KINDS.slide.path(this.d, this.s, dir);
    this.stops = p.way.length - 2;
    return [...p.way.slice(1), ...(p.roll ? p.roll[1].slice(1) : [])].map((i, n) => {
      const [x, z] = this.at(i);
      return [
        x,
        0.05,
        z,
        n === this.stops ? 1 : p.roll && n === p.way.length + p.roll[1].length - 3 ? 0.9 : 0.35,
        n > this.stops,
      ];
    });
  }
  hintSpots(dir) {
    const p = KINDS.slide.path(this.d, this.s, dir),
      i = p.way[1] ?? p.roll?.[1][0];
    return i === undefined ? [] : [i];
  }
  sync(s, now, way) {
    this.s = { ...s };
    const c = s.at;
    if (now || !way) {
      const [x, z] = this.at(c);
      this.px = x;
      this.pz = z;
      this.way = [];
      this.roll = null;
      this.shown = s;
    } else {
      this.way = way.slice(1);
      this.roll = way.roll ? { b: way.roll[0], go: way.roll[1].slice(1) } : null;
      this.next = s;
    }
    this.settle(now || !way ? s : null);
  }
  settle(s) {
    if (s) this.shown = { ...s };
    const S = this.shown;
    for (const [k, o] of Object.entries(this.fruit)) o.visible = !(S.got & (1 << k));
    for (const [k, o] of Object.entries(this.thin)) {
      const on = !!(S.slush & (1 << k));
      o.slush.visible = on;
      o.crack.visible = !on;
    }
    (this.balls || []).forEach((o, b) => {
      if (this.roll?.b === b) return;
      const [x, z] = this.at(S.balls[b]);
      o.position.set(x, 0.38, z);
    });
    this.ready = Object.values(this.fruit).every((o) => !o.visible);
  }
  update(dt, aim, creature) {
    const t = (this.t += dt);
    let moving = false;
    if (this.way.length) {
      let go = dt * 9.5;
      moving = true;
      while (go > 0 && this.way.length) {
        const [x, z] = this.at(this.way[0]),
          d = Math.hypot(x - this.px, z - this.pz);
        this.face = Math.atan2(x - this.px || Math.sin(this.face) * 1e-6, z - this.pz || Math.cos(this.face) * 1e-6);
        if (d <= go) {
          const fr = KINDS.slide.marks(this.d, 'o').indexOf(this.way[0]);
          if (fr >= 0 && this.fruit[fr].visible) {
            this.fruit[fr].visible = false;
            this.onBerry?.();
          }
          this.px = x;
          this.pz = z;
          go -= d;
          this.way.shift();
        } else {
          this.px += ((x - this.px) / d) * go;
          this.pz += ((z - this.pz) / d) * go;
          go = 0;
        }
      }
      if (!this.way.length) {
        const roll = this.roll;
        this.settle(this.next);
        if (!roll) this.onStop?.();
        else this.onBump?.();
      }
    } else if (this.roll) {
      const o = this.balls[this.roll.b];
      let go = dt * 9.5;
      while (go > 0 && this.roll.go.length) {
        const [x, z] = this.at(this.roll.go[0]),
          dx = x - o.position.x,
          dz = z - o.position.z,
          d = Math.hypot(dx, dz),
          m = Math.min(d, go);
        if (d > 1e-6) {
          o.position.x += (dx / d) * m;
          o.position.z += (dz / d) * m;
          o.rotateOnWorldAxis(tmp.set(dz / d, 0, -dx / d), m / 0.4);
        }
        go -= m;
        if (d - m < 1e-4) this.roll.go.shift();
      }
      if (!this.roll.go.length) {
        this.roll = null;
        this.settle(this.next);
        this.onStop?.();
      }
    }
    this.den.material.opacity = damp(
      this.den.material.opacity,
      this.ready ? 0.75 + 0.15 * Math.sin(t * 4) : 0.12,
      5,
      dt,
    );
    for (const o of Object.values(this.fruit)) {
      o.position.y = 0.04 + Math.sin(t * 2.2 + o.position.x) * 0.04;
      o.rotation.y = t;
    }
    const P = this.pet.group;
    P.position.set(this.px, 0.02, this.pz);
    this.turn =
      this.turn === undefined
        ? 0
        : this.turn +
          Math.atan2(Math.sin(this.face - this.turn), Math.cos(this.face - this.turn)) * Math.min(1, dt * 14);
    this.pet.update(
      {
        ...creature,
        size: 0.38,
        big: 1,
        anim: this.glad ? 'dance' : 'idle',
        animT: t % 60,
        move: moving ? 3.5 : 0,
        hold: null,
        glad: 0,
        sad: 0,
        plan: null,
        order: null,
        buried: 0,
      },
      dt,
      aim || V.set(0, 1, 3),
    );
    P.rotation.y = this.turn;
    P.rotation.x = moving ? -0.16 : 0;
  }
  dispose() {
    this.pet.group.removeFromParent();
    this.pet.dispose();
    this.pet = { group: new THREE.Group() };
    super.dispose();
  }
}

const MOOD = ['#5a6078', '#35b7ad', GOLD],
  ROPE = ['#a8845c', '#e0a050', '#5f9be8'],
  DIM = ['#6a5a50', '#7a6248', '#44587a']; // while one bell is pointed at, the ropes that aren't its own step back
class Bells extends Stage {
  constructor(d, s) {
    super(d);
    const n = d.s.length,
      r = 1.55 + n * 0.2;
    this.bells = [];
    this.frame = { w: r * 2 + 1.7, d: r * 2 + 1.4, h: 1, pitch: 0.95 };
    this.pos = d.s.map((_, i) => {
      const a = -Math.PI / 2 + (i / n) * TAU;
      return [Math.cos(a) * r * 1.16, Math.sin(a) * r];
    });
    this.add(
      merge([
        [at(cyl(r + 1.3, r + 1.4, 0.24, 48), 0, -0.12, 0, 1.1, 1, 1), '#6f6880', '#b9b0c2'],
        [at(new THREE.TorusGeometry(r + 1.1, 0.07, 6, 64), 0, 0, 0, 1.1, 1, 1, Math.PI / 2), '#a89fb2', '#e0d8e6'],
      ]),
    );
    const many = [
      ...d.ropes.map((p) => [...p, 0]),
      ...(d.one || []).map((p) => [...p, 1]),
      ...(d.back || []).map((p) => [...p, 2]),
    ];
    this.ends = many;
    this.ropes = many.map(([a, b, how]) => {
      const [x, z] = this.pos[a],
        [u, v] = this.pos[b],
        mx = (x + u) / 2,
        mz = (z + v) / 2,
        k = Math.hypot(u - x, v - z),
        m = this.keep(solid({ color: ROPE[how], roughness: 0.9 })),
        P = [
          [x, 0.08, z],
          [mx * 0.9 + (v - z) * 0.05, 0.05, mz * 0.9 - (u - x) * 0.05],
          [u, 0.08, v],
        ];
      if (!how) return { m, c: ROPE[0], o: this.add(tube(P, 0.07, Math.ceil(k * 7), 7), m) };
      // One that only pulls one way has arrowheads on it, and a thinner cord. A blue one sets the far bell back.
      const curve = new THREE.CatmullRomCurve3(P.map((q) => new THREE.Vector3(...q))),
        G = [[tube(P, 0.045, Math.ceil(k * 7), 6), '#fff']];
      for (const e of [0.42, 1 - 0.82 / k]) {
        const q = curve.getPointAt(e),
          t = curve.getTangentAt(e);
        G.push([
          at(
            new THREE.ConeGeometry(0.17, 0.36, 5).rotateX(Math.PI / 2),
            q.x,
            0.13,
            q.z,
            1,
            1,
            1,
            0,
            Math.atan2(t.x, t.z),
          ),
          '#fff',
        ]);
      }
      return { m, c: ROPE[how], o: this.add(merge(G), m) };
    });
    this.ropes.forEach(({ o }) => {
      const p = o.geometry;
      if (!p.attributes.color)
        p.setAttribute(
          'color',
          new THREE.Float32BufferAttribute(new Float32Array(p.attributes.position.count * 3).fill(1), 3),
        );
    });
    const shape = lathe(
      [
        [0.44, 0.02],
        [0.46, 0.08],
        [0.33, 0.24],
        [0.27, 0.48],
        [0.2, 0.66],
        [0.001, 0.72],
      ],
      24,
    );
    shape.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(new Float32Array(shape.attributes.position.count * 3).fill(1), 3),
    );
    d.s.forEach((_, i) => {
      const [x, z] = this.pos[i],
        g = new THREE.Group();
      g.position.set(x, 0, z);
      this.g.add(g);
      this.add(merge([[at(cyl(0.46, 0.55, 0.3, 9), 0, 0.15, 0), '#5d5768', '#a89fb2']]), this.solid, 0, 0, 0, 0, g);
      const m = this.keep(
          new THREE.MeshStandardMaterial({
            vertexColors: true,
            color: MOOD[0],
            roughness: 0.32,
            metalness: 0.35,
            emissive: '#000',
          }),
        ),
        b = this.add(i ? shape.clone() : shape, m, 0, 0.34, 0, 0, g),
        glow = new THREE.Sprite(this.keep(glowing('#ffc66a', 0)));
      glow.scale.setScalar(2.1);
      glow.position.y = 0.7;
      g.add(glow);
      const pips = [...Array(d.k - 1)].map((_, j) =>
        this.add(
          ball(8, 6).scale(0.065, 0.05, 0.065),
          this.keep(plain('#2a2636')),
          (j - (d.k - 2) / 2) * 0.22,
          0.27,
          0.52,
          0,
          g,
        ),
      );
      if (d.mute?.includes(i))
        this.add(
          merge([
            [
              at(
                lathe(
                  [
                    [0.5, 0.1],
                    [0.53, 0.2],
                    [0.4, 0.36],
                    [0.33, 0.58],
                    [0.24, 0.76],
                    [0.001, 0.84],
                  ],
                  18,
                ),
                0,
                0,
                0,
              ),
              '#7a3f5a',
              '#c9779a',
            ],
            ...[0.16, 0.36, 0.58].map((y, j) => [
              at(new THREE.TorusGeometry(0.53 - j * 0.1, 0.035, 6, 22), 0, y, 0, 1, 1, 1, Math.PI / 2),
              '#f3e6cc',
              '#fff6e4',
            ]),
            [at(ball(8, 6), 0, 0.9, 0, 0.11), '#fff6e4'],
          ]),
          this.solid,
          0,
          0,
          0,
          0,
          b,
        );
      this.bells.push({ g, b, m, glow, pips, k: 0, ring: 0 });
      this.spot(i, x, 0.6, z, 1.1, 1.2, 1.1);
    });
    this.sync(s, true);
  }
  rings(u) {
    const quiet = this.d.mute?.includes(u.k);
    return (quiet ? [[u.k, 1]] : KINDS.bells.acts(this.d, u.k)).map(([i, by]) => [
      this.pos[i][0],
      0.34,
      this.pos[i][1],
      quiet ? 0.7 : 1,
      by > 1,
    ]);
  }
  sync(s, now) {
    this.s = s;
    this.bells.forEach((b, i) => {
      if (!now && b.v !== s.s[i]) b.ring = 1;
      b.v = s.s[i];
      const full = b.v === this.d.k - 1,
        col = full ? MOOD[2] : b.v ? MOOD[1] : MOOD[0];
      b.col = C(col);
      b.full = full;
      b.pips.forEach((p, j) => p.material.color.set(j < b.v ? '#fff3c0' : '#2a2636'));
    });
  }
  update(dt) {
    const t = (this.t += dt);
    for (const b of this.bells) {
      b.m.color.lerp(b.col, Math.min(1, dt * 9));
      b.ring = Math.max(0, b.ring - dt * 0.9);
      b.b.rotation.z = Math.sin(t * 17) * b.ring * 0.3;
      b.k = damp(b.k, b.full ? 1 : 0, 6, dt);
      b.glow.material.opacity = b.k * (0.55 + 0.08 * Math.sin(t * 2 + b.g.position.x));
      b.m.emissive.set('#ff9a2a').multiplyScalar(b.k * 0.3);
    }
    this.ropes.forEach(({ m }, i) => {
      const [a, b, how] = this.ends[i],
        over = this.hover !== null && this.hover !== undefined,
        on = over && !this.d.mute?.includes(this.hover) && (a === this.hover || (!how && b === this.hover));
      m.color.lerp(C(on ? (how === 2 ? '#9fd0ff' : '#ffd98a') : over ? DIM[how] : ROPE[how]), Math.min(1, dt * 12));
    });
  }
}

class Shade extends Stage {
  constructor(d, s) {
    super(d);
    const n = d.n,
      half = n / 2,
      tall = Math.max(...d.back, ...d.side) + 1;
    this.tall = tall;
    this.frame = { w: n + 4.4, d: n + 2, h: tall + 0.6, pitch: 0.62, yaw: 0.62, y: tall * 0.34 };
    this.xz = (i) => [(i % n) - half + 0.5, Math.floor(i / n) - half + 0.5];
    const P = [];
    for (let i = 0; i < n * n; i++) {
      const [x, z] = this.xz(i),
        no = d.no.includes(i);
      P.push([at(tile(0.94, 0.2, 0.94, i), x, -0.1, z), no ? '#2b2836' : '#a79fb0', no ? '#3c384a' : '#dcd5de']);
      if (no)
        for (const a of [0.785, -0.785])
          P.push([at(box(0.8, 0.05, 0.1), x, 0.03, z, 1, 1, 1, 0, a), '#8a3a3a', '#c9584a']);
    }
    this.back = -half - 0.5;
    this.add(
      merge([
        ...P,
        [at(tile(n + 0.5, tall + 0.4, 0.3, 3), 0, tall / 2, this.back - 0.18), '#5a5468', '#8d8598'],
        [at(tile(0.3, tall + 0.4, n + 0.5, 4), this.back - 0.18, tall / 2, 0), '#5a5468', '#8d8598'],
      ]),
    );
    const cell = new THREE.PlaneGeometry(0.9, 0.9);
    this.cells = new THREE.InstancedMesh(cell, this.keep(plain('#fff')), n * tall * 2);
    const M = new THREE.Matrix4();
    let k = 0;
    this.cellAt = [];
    for (const side of [0, 1])
      for (let a = 0; a < n; a++)
        for (let y = 0; y < tall; y++) {
          M.identity();
          if (side) M.makeRotationY(Math.PI / 2);
          M.setPosition(side ? this.back + 0.02 : a - half + 0.5, y + 0.5, side ? a - half + 0.5 : this.back + 0.02);
          this.cells.setMatrixAt(k++, M);
          this.cellAt.push([side, a, y]);
        }
    this.cells.setColorAt(0, C('#fff'));
    this.g.add(this.cells);
    // A cross over every square that has a shadow and shouldn't, so nobody has to tell red from yellow.
    const [l, h] = [0.48, 0.065],
      plus = [
        [-l, -h],
        [-h, -h],
        [-h, -l],
        [h, -l],
        [h, -h],
        [l, -h],
        [l, h],
        [h, h],
        [h, l],
        [-h, l],
        [-h, h],
        [-l, h],
      ],
      cross = new THREE.ShapeGeometry(new THREE.Shape(plus.map((p) => new THREE.Vector2(...p))));
    this.wrong = new THREE.InstancedMesh(
      cross.rotateZ(Math.PI / 4).translate(0, 0, 0.012),
      this.keep(plain('#2a0f0c')),
      n * tall * 2,
    );
    this.wrong.frustumCulled = false;
    this.g.add(this.wrong);
    this.cubes = new THREE.InstancedMesh(
      flat(box(0.9, 0.9, 0.9)),
      this.keep(new THREE.MeshStandardMaterial({ roughness: 0.65 })),
      d.blocks,
    );
    this.cubes.castShadow = this.cubes.receiveShadow = true;
    this.cubes.setColorAt(0, C('#fff'));
    this.cubes.frustumCulled = false;
    this.g.add(this.cubes);
    this.at = [...Array(d.blocks)].map((_, i) => ({
      x: half + 1.3 + (i % 3) * 0.55,
      y: 0.25 + Math.floor(i / 9) * 0.5,
      z: -half + 0.6 + (Math.floor(i / 3) % 3) * 0.55,
      s: 0.5,
    }));
    for (const [i, v] of d.posts || []) {
      const [x, z] = this.xz(i);
      this.add(
        merge([...Array(v)].map((_, y) => [at(tile(0.86, 0.96, 0.86, y + i), 0, y + 0.48, 0), '#4f5a78', '#aab6d6'])),
        this.solid,
        x,
        0,
        z,
      );
    }
    const fixed = new Set((d.posts || []).map(([i]) => i));
    this.fixed = fixed;
    for (let i = 0; i < n * n; i++) {
      const [x, z] = this.xz(i);
      if (!d.no.includes(i) && !fixed.has(i)) this.spot(i, x, 0, z, 0.98, 0.2, 0.98, [[x, 0.05, z]]);
    }
    this.take = false;
    this.sync(s, true);
  }
  tap(k, right) {
    return [k, right || this.take ? -1 : 1];
  }
  hintSpots(m) {
    return [m[0]];
  }
  sync(s, now) {
    this.s = s;
    const d = this.d,
      n = d.n,
      c = KINDS.shade.cast(d, s),
      M = new THREE.Matrix4(),
      want = [];
    let crossed = 0;
    this.cellAt.forEach(([side, a, y], k) => {
      const goal = (side ? d.side : d.back)[a] > y,
        has = (side ? c.side : c.back)[a] > y;
      this.cells.setColorAt(k, C(goal ? (has ? GOLD : '#1f2c3c') : has ? '#e0503c' : '#9b93a6'));
      if (!goal && has) {
        this.cells.getMatrixAt(k, M);
        this.wrong.setMatrixAt(crossed++, M);
      }
    });
    this.wrong.count = crossed;
    this.wrong.instanceMatrix.needsUpdate = true;
    this.cells.instanceColor.needsUpdate = true;
    const close = new Set(KINDS.shade.touching(d, s));
    s.h.forEach((h, i) => {
      if (this.fixed.has(i)) return;
      const [x, z] = this.xz(i);
      for (let y = 0; y < h; y++) want.push({ x, y: y + 0.46, z, s: 1, red: close.has(i) });
    });
    const half = n / 2;
    for (let i = want.length; i < d.blocks; i++) {
      const q = d.blocks - 1 - i;
      want.push({
        x: half + 1.25 + (q % 3) * 0.58,
        y: 0.25 + Math.floor(q / 9) * 0.5,
        z: -half + 0.7 + (Math.floor(q / 3) % 3) * 0.58,
        s: 0.52,
      });
    }
    // Each block goes to the nearest place that needs one, so stacking looks like moving blocks and not like magic.
    const left = [...want];
    this.to = this.at.map((p) => {
      let b = 0,
        bd = 1e9;
      left.forEach((q, j) => {
        const e = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2;
        if (e < bd) {
          bd = e;
          b = j;
        }
      });
      return left.splice(b, 1)[0];
    });
    if (now) this.to.forEach((q, i) => Object.assign(this.at[i], q));
    for (const o of this.spots) {
      const h = s.h[o.userData.k];
      o.scale.y = Math.max(1, h * 5);
      o.position.y = h / 2;
      o.updateMatrixWorld();
      const [x, z] = this.xz(o.userData.k);
      o.userData.m = [[x, h + 0.04, z]];
    }
  }
  update(dt) {
    const M = new THREE.Matrix4();
    this.at.forEach((p, i) => {
      const q = this.to[i],
        far = Math.hypot(q.x - p.x, q.z - p.z);
      for (const k of ['x', 'z', 's']) p[k] = damp(p[k], q[k], 11, dt);
      p.y = damp(p.y, q.y + Math.min(1.4, far * 0.5), 11, dt);
      M.makeScale(p.s, p.s, p.s).setPosition(p.x, p.y, p.z);
      this.cubes.setMatrixAt(i, M);
      this.cubes.setColorAt(
        i,
        C(q.red ? ['#d8402f', '#c23626', '#e8543f'][i % 3] : ['#e8a05a', '#d98a4a', '#f0b878'][i % 3]),
      );
    });
    this.cubes.instanceMatrix.needsUpdate = this.cubes.instanceColor.needsUpdate = true;
  }
}

class Stitch extends Stage {
  constructor(d, s) {
    super(d);
    this.grid();
    const c = d.rows.join(''),
      { w, h } = d;
    this.add(
      merge([
        [at(tile(w + 0.5, 0.26, h + 0.5, 5), 0, -0.13, 0), '#3f6f78', '#7fb8b4'],
        ...[...Array(Math.floor(w * 2.2))].map((_, i) => [
          at(box(0.24, 0.02, 0.05), -w / 2 + 0.25 + i * 0.455, 0.012, -h / 2 - 0.1),
          '#f3e6cc',
        ]),
        ...[...Array(Math.floor(w * 2.2))].map((_, i) => [
          at(box(0.24, 0.02, 0.05), -w / 2 + 0.25 + i * 0.455, 0.012, h / 2 + 0.1),
          '#f3e6cc',
        ]),
      ]),
    );
    this.pegs = {};
    [...c].forEach((k, i) => {
      const [x, z] = this.at(i);
      if (k === '#') {
        this.add(
          merge([
            [at(cyl(0.3, 0.3, 0.03, 18), 0, 0.012, 0), '#1d3a42'],
            [at(new THREE.TorusGeometry(0.31, 0.04, 6, 20), 0, 0.02, 0, 1, 1, 1, Math.PI / 2), '#f3e6cc'],
          ]),
          this.solid,
          x,
          0,
          z,
        );
        return;
      }
      const end = k === 'E',
        hole = '12'.indexOf(k),
        stiff = k === '+',
        tint = end ? '#ffc23a' : hole >= 0 ? ['#3fc0b0', '#b98af0'][hole] : stiff ? '#b9c6e0' : '#f3ead8',
        m = this.keep(solid({ color: tint, roughness: 0.45 }));
      this.pegs[i] = {
        m,
        tint,
        o: this.add(
          hole >= 0
            ? merge([
                [at(cyl(0.3, 0.3, 0.02, 20), 0, 0.012, 0), '#10242b'],
                [at(new THREE.TorusGeometry(0.32, 0.09, 8, 26), 0, 0.06, 0, 1, 1, 1, Math.PI / 2), '#fff'],
                ...[...Array(hole + 1)].map((_, j) => [at(ball(8, 6), (j - hole / 2) * 0.2, 0.06, 0, 0.075), '#fff']),
              ])
            : stiff
              ? merge([
                  [at(tile(0.44, 0.3, 0.44, i), 0, 0.15, 0), '#8a96b4', '#fff'],
                  [at(box(0.74, 0.1, 0.15), 0, 0.07, 0), '#8a96b4', '#fff'],
                  [at(box(0.15, 0.1, 0.74), 0, 0.07, 0), '#8a96b4', '#fff'],
                ])
              : merge([
                  [at(cyl(end ? 0.24 : 0.15, end ? 0.28 : 0.19, 0.3, 14), 0, 0.15, 0), '#d8cdb8', '#fff'],
                  [at(ball(12, 8), 0, 0.31, 0, end ? 0.25 : 0.17, 0.1, end ? 0.25 : 0.17), '#fff'],
                ]),
          m,
          x,
          0,
          z,
        ),
        end,
        k: 0,
      };
      this.spot(i, x, 0.15, z, 0.92, 0.5, 0.92, [[x, 0.04, z]]);
    });
    if (d.cuts?.length)
      this.add(
        merge(
          d.cuts.map(([a, b]) => {
            const [x, z] = this.at(a),
              [u, v] = this.at(b);
            return [
              at(
                flat(lump(box(z === v ? 0.13 : 0.86, 0.34, z === v ? 0.86 : 0.13), 0.02, a)),
                (x + u) / 2,
                0.15,
                (z + v) / 2,
              ),
              '#7a3a34',
              '#d9705a',
            ];
          }),
        ),
      );
    this.yarn = this.keep(new THREE.MeshStandardMaterial({ color: '#ff5d73', roughness: 0.9 }));
    this.bitsOf = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.085, 0.085, 1, 8).rotateZ(Math.PI / 2),
      this.yarn,
      Object.keys(this.pegs).length,
    );
    this.knobs = new THREE.InstancedMesh(ball(10, 7), this.yarn, Object.keys(this.pegs).length);
    for (const m of [this.bitsOf, this.knobs]) {
      m.castShadow = true;
      m.frustumCulled = false;
      this.g.add(m);
    }
    this.needle = this.add(
      merge([
        [at(cyl(0.045, 0.012, 0.9, 8), 0.3, 0.52, 0, 1, 1, 1, 0, 0, -0.9), '#dfe9ff', '#fff'],
        [at(new THREE.TorusGeometry(0.09, 0.025, 6, 14), 0.7, 0.84, 0), '#dfe9ff', '#fff'],
      ]),
      this.keep(solid({ metalness: 0.5, roughness: 0.25 })),
    );
    this.sync(s, true);
  }
  sync(s, now) {
    this.s = s;
    const M = new THREE.Matrix4(),
      Q = new THREE.Quaternion(),
      on = new Set(s.p);
    s.p.forEach((i, n) => {
      const [x, z] = this.at(i);
      M.makeScale(0.14, 0.12, 0.14).setPosition(x, 0.27, z);
      this.knobs.setMatrixAt(n, M);
      if (n) {
        const [u, v] = this.at(s.p[n - 1]);
        Q.setFromAxisAngle(UP, Math.atan2(-(z - v), x - u));
        M.compose(
          tmp.set((x + u) / 2, 0.27, (z + v) / 2),
          Q,
          tmp2.setScalar(KINDS.stitch.twin(this.d, i) === s.p[n - 1] ? 0 : 1),
        );
        this.bitsOf.setMatrixAt(n - 1, M);
      }
    });
    this.knobs.count = s.p.length;
    this.bitsOf.count = s.p.length - 1;
    this.knobs.instanceMatrix.needsUpdate = this.bitsOf.instanceMatrix.needsUpdate = true;
    for (const [i, p] of Object.entries(this.pegs)) p.on = on.has(+i);
    const [x, z] = this.at(s.p.at(-1));
    this.needle.userData = { x, z };
    if (now) this.needle.position.set(x, 0.1, z);
  }
  update(dt) {
    const t = (this.t += dt),
      N = this.needle;
    N.position.set(
      damp(N.position.x, N.userData.x, 16, dt),
      0.12 + Math.sin(t * 2) * 0.04,
      damp(N.position.z, N.userData.z, 16, dt),
    );
    for (const p of Object.values(this.pegs)) {
      p.k = damp(p.k, p.on ? 1 : 0, 9, dt);
      p.m.color.set(p.tint).lerp(C('#ff9fae'), p.tint === '#f3ead8' ? p.k : p.k * 0.3);
      if (p.end) p.o.scale.setScalar(1 + 0.05 * Math.sin(t * 3));
    }
  }
}
const STAGES = {
    glimmer: Glimmer,
    runnel: Runnel,
    mobile: Mobile,
    slide: Slide,
    bells: Bells,
    shade: Shade,
    stitch: Stitch,
  },
  tmp = new THREE.Vector3(),
  tmp2 = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0);

// A tabletop of planks.
function planks(w, d) {
  const n = Math.max(4, Math.round(d / 0.95)),
    R = makeRng(n * 7),
    out = [[at(box(w * 0.96, 0.2, d * 0.96), 0, -0.68, 0), '#22161a']];
  for (let i = 0; i < n; i++) {
    const k = R();
    out.push([
      at(tile(w + (k - 0.5) * 0.18, 0.34, d / n - 0.035, i + 3), 0, -0.43 - k * 0.02, (i + 0.5) * (d / n) - d / 2),
      C('#3c2821').lerp(C('#4a3226'), k),
      C('#5c4132').lerp(C('#785640'), k),
    ]);
  }
  return out;
}

// What color the walls are on each stretch of four floors, and then below that.
const DEPTHS = ['#c9a06a', '#7fb07a', '#5fa8b8', '#5f7fd0', '#8f6fd0', '#c05f98', '#c8604a', '#8a8fa0', '#3f4a78'];

// ---- the room ------------------------------------------------------------------------------------------------------------
export class KnotView {
  constructor() {
    const S = (this.scene = new THREE.Scene());
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
    this.t = 0;
    this.lean = new THREE.Vector2();
    this.look = new THREE.Vector3(0, 1, 6);
    this.sky = new THREE.HemisphereLight('#ffeed8', '#4a4062', 1.25);
    this.sun = new THREE.DirectionalLight('#ffe6c0', 2.5);
    this.sun.position.set(-5, 13, 7);
    this.sun.castShadow = true;
    Object.assign(this.sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 34 });
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    S.add(this.sky, this.sun);
    S.fog = new THREE.Fog('#000', 900, 1000); // the same lights and fog as outdoors, so they share their shaders
    this.wallM = solid({ roughness: 0.9 });
    this.floorM = solid({ roughness: 0.95 });
    this.walls = new THREE.Group();
    S.add(this.walls);
    this.build();
    this.hand = new HandView();
    this.hand.group.traverse((o) => {
      o.castShadow = false;
    });
    S.add(this.hand.group);
    this.shade = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        transparent: true,
        depthTest: false,
        depthWrite: false,
        opacity: 0.5,
      }),
    );
    this.shade.renderOrder = 45;
    S.add(this.shade);
    this.palm = new THREE.Vector3();
    this.press = 0;
    this.aimAt = new THREE.Vector3();
    const ring = new THREE.TorusGeometry(0.44, 0.045, 8, 36).rotateX(Math.PI / 2);
    this.marks = new THREE.InstancedMesh(
      ring,
      plain('#ffffff', { transparent: true, opacity: 0.95, depthTest: false }),
      40,
    );
    this.marks.setColorAt(0, C('#fff'));
    this.marks.renderOrder = 30;
    this.marks.frustumCulled = false;
    S.add(this.marks);
    this.hints = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.2, 0.42, 4).rotateX(Math.PI),
      plain('#ff5d73', { depthTest: false, transparent: true }),
      4,
    );
    this.hints.renderOrder = 31;
    this.hints.frustumCulled = false;
    this.hints.count = 0;
    S.add(this.hints);
    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.sparks = [...Array(60)].map(() => ({ life: 0 }));
    this.dust = new THREE.InstancedMesh(ball(6, 4), plain('#fff'), 60);
    this.dust.setColorAt(0, C('#fff'));
    this.dust.frustumCulled = false;
    S.add(this.dust);
  }
  // Round and low, with a big coil of old rope round the bottom and roots coming through the top.
  build() {
    const P = [],
      R = makeRng(12),
      F = [];
    for (let row = 0; row < 7; row++)
      for (let i = 0; i < 30; i++) {
        const a = ((i + (row % 2) * 0.5) / 30) * TAU,
          r = 13 + row * 0.1;
        if (Math.sin(a) > 0.55) continue;
        const k = R();
        P.push([
          at(
            flat(lump(box(2.72, 1.5, 0.9), 0.07, row * 31 + i)),
            Math.cos(a) * r,
            row * 1.56 - 2.4,
            Math.sin(a) * r,
            1,
            1,
            1,
            0,
            -a + Math.PI / 2,
          ),
          C('#5c5a68').lerp(C('#454252'), k),
          C('#8d8896').lerp(C('#6b6676'), k),
        ]);
      }
    F.push([at(cyl(13.6, 13.6, 0.2, 40), 0, -2.86, 0), '#241f2c']);
    for (let i = 0; i < 250; i++) {
      const r = Math.sqrt(i / 250) * 13.2,
        a = i * 2.39996,
        k = R();
      F.push([
        at(
          flat(lump(cyl(0.72 + k * 0.1, 0.78 + k * 0.1, 0.3, 7), 0.06, i)),
          Math.cos(a) * r,
          -2.78 + k * 0.08,
          Math.sin(a) * r,
          1,
          1,
          1,
          0,
          k * 6,
        ),
        C('#3e3a48').lerp(C('#4c4656'), k),
        C('#57515f').lerp(C('#6c6474'), k),
      ]);
    }
    const coil = [];
    for (let i = 0; i <= 220; i++) {
      const u = (i / 220) * 3,
        a = Math.PI * (1.5 + (Math.abs((u % 2) - 1) - 0.5) * 1.06);
      coil.push([
        Math.cos(a) * (11.2 - u * 0.14),
        -2.35 + u * 0.42 + Math.sin(u * 9) * 0.04,
        Math.sin(a) * (11.2 - u * 0.14),
      ]);
    }
    const roots = [...Array(9)].map((_, i) => {
      const a = Math.PI + 0.25 + i * 0.34,
        r = 12;
      return [
        tube(
          [...Array(5)].map((_, j) => [
            Math.cos(a + Math.sin(j + i) * 0.07) * (r - j * 0.1),
            8.2 - j * (0.7 + (i % 3) * 0.35),
            Math.sin(a + Math.sin(j + i) * 0.07) * (r - j * 0.1),
          ]),
          [0.22, 0.05],
          16,
          6,
        ),
        '#5a4434',
        '#8a6a4c',
      ];
    });
    const mk = (g, m) => {
      const o = new THREE.Mesh(g, m);
      o.receiveShadow = true;
      this.walls.add(o);
      return o;
    };
    mk(merge(P), this.wallM);
    mk(merge(F), this.floorM);
    mk(merge([[tube(coil, 0.2, 320, 8), '#8a6238', '#c99a5e'], ...roots]), solid({ roughness: 0.95 }));
    this.lamps = [];
    for (const a of [-2.55, -2.05, -1.1, -0.6]) {
      const x = Math.cos(a) * 11.9,
        z = Math.sin(a) * 11.9;
      mk(
        merge([
          [at(cyl(0.09, 0.09, 1, 6), x, 1.1, z), '#4a3a30'],
          [at(cyl(0.34, 0.2, 0.3, 9), x, 1.65, z), '#6b4a2e', '#c98f3a'],
          [at(ball(9, 7), x, 1.98, z, 0.2, 0.32, 0.2), '#ffe7a8', '#fff6d8'],
        ]),
        solid({ emissive: '#ff9a3a', emissiveIntensity: 0.25 }),
      );
      const s = new THREE.Sprite(glowing('#ffb45e', 0.6));
      s.position.set(x * 0.98, 2.1, z * 0.98);
      s.scale.setScalar(4.2);
      this.scene.add(s);
      this.lamps.push(s);
    }
    this.plinth = null;
    this.plinthM = solid({ roughness: 0.85 });
  }
  // depth: how many floors down, for the Ravel. The stone changes color on the way.
  show(isle, def, s, creature, depth = 0) {
    this.stage?.dispose();
    this.creature = creature;
    if (def.f === 'slide') ((this.pet = new CreatureView(creature.species)), (this.pet.a = creature.align));
    this.stage = new STAGES[def.f](def, s, this.pet);
    this.pet = null;
    this.scene.add(this.stage.g);
    this.def = def;
    this.hints.count = 0;
    this.hint(null);
    const F = this.stage.frame,
      L = ISLES[isle]?.look.land || ISLES.home.look.land;
    const D = depth && DEPTHS[Math.min(DEPTHS.length - 1, Math.floor((depth - 1) / 4))];
    this.wallM.color.set('#ffffff').lerp(C(D || L[1]), D ? 0.62 : 0.42);
    this.floorM.color.set('#ffffff').lerp(C(D || L[4]), D ? 0.6 : 0.5);
    this.scene.background = C('#1a1622');
    if (this.plinth) {
      this.plinth.geometry.dispose();
      this.plinth.removeFromParent();
    }
    const flatTop = F.h < 2 || def.f === 'shade';
    this.plinth = flatTop
      ? new THREE.Mesh(
          merge([
            ...planks(F.w + 0.7, F.d + 0.7),
            [at(flat(lump(box(F.w * 0.7, 2.2, F.d * 0.7), 0.1, 6)), 0, -1.8, 0), '#2e2230', '#4a3a4a'],
          ]),
          this.plinthM,
        )
      : new THREE.Mesh(
          merge([
            ...[-1, 1].map((k) => [
              at(cyl(0.16, 0.22, F.top + 3.1, 10), k * (F.w / 2 - 0.1), (F.top - 2.7) / 2, -0.55),
              '#4a3226',
              '#8a5f3a',
            ]),
            [at(box(F.w + 0.5, 0.3, 0.34), 0, F.top + 0.2, -0.55), '#6a4630', '#b07d4c'],
            [at(box(0.2, 0.2, 0.8), F.hang, F.top + 0.1, -0.2), '#6a4630', '#b07d4c'],
          ]),
          this.plinthM,
        );
    this.plinth.castShadow = this.plinth.receiveShadow = true;
    this.scene.add(this.plinth);
    if (this.W) this.resize(this.W, this.H, this.side, this.top);
    this.pop = 0;
  }
  sync(s, now, way) {
    this.stage.sync(s, now, way);
    this.hint(null);
  }
  // Which move to show somebody who has asked for help.
  hint(m) {
    this.tip = m === null || m === undefined ? null : this.stage.hintSpots ? this.stage.hintSpots(m) : [m];
  }
  resize(W, H, side = 0, top = 0) {
    Object.assign(this, { W, H, side, top });
    const cw = W - side,
      ch = H - top,
      F = this.stage?.frame || { w: 8, d: 6, h: 1, pitch: 1 },
      half = Math.tan((this.camera.fov * Math.PI) / 360),
      tall = F.d * Math.sin(F.pitch) + F.h * Math.cos(F.pitch) + 0.5;
    this.camera.aspect = W / H;
    this.back =
      Math.max((tall / 2 / half) * (H / ch), (F.w / 2 / half / (W / H)) * (W / cw)) * 1.1 +
      F.d * 0.5 * Math.cos(F.pitch);
    this.camera.setViewOffset(W, H, -side / 2, -top / 2, W, H);
    this.camera.updateProjectionMatrix();
  }
  aim(x, y) {
    this.ray.setFromCamera(this.ndc.set((x / this.W) * 2 - 1, 1 - (y / this.H) * 2), this.camera);
    return this.ray;
  }
  pick(x, y) {
    const hit = this.stage && this.aim(x, y).intersectObjects(this.stage.spots, false)[0];
    return hit ? hit.object.userData : null;
  }
  tap(k, right) {
    this.press = 0.16;
    return this.stage.tap(k, right);
  }
  party() {
    this.stage.glad = true;
    for (const s of this.sparks)
      Object.assign(s, {
        life: 1.5 + Math.random() * 1.4,
        x: (Math.random() - 0.5) * 4,
        y: 0.5,
        z: (Math.random() - 0.5) * 3,
        vx: (Math.random() - 0.5) * 7,
        vy: 5 + Math.random() * 6,
        vz: (Math.random() - 0.5) * 6,
        c: ['#ffc857', '#ff5d73', '#2fb894', '#4d86f7', '#fff6e4'][Math.floor(Math.random() * 5)],
      });
  }
  update(dt, mouse, over, align) {
    const t = (this.t += dt),
      F = this.stage.frame,
      M = new THREE.Matrix4();
    this.sun.shadow.intensity = this.plain ? 0 : 1;
    this.pop = Math.min(1, (this.pop || 0) + dt * 2.6);
    this.lean.x = damp(this.lean.x, (mouse.x / this.W - 0.5) * 0.9, 3, dt);
    this.lean.y = damp(this.lean.y, (mouse.y / this.H - 0.5) * 0.5, 3, dt);
    const yaw = (F.yaw || 0) + this.lean.x * 0.06,
      pitch = F.pitch - this.lean.y * 0.05,
      y0 = F.y || 0;
    this.camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * this.back,
      y0 + Math.sin(pitch) * this.back,
      Math.cos(yaw) * Math.cos(pitch) * this.back,
    );
    this.camera.lookAt(0, y0, 0);
    this.camera.updateMatrixWorld();
    const r = this.aim(mouse.x, mouse.y).ray;
    if (this.def.f === 'mobile') r.at(-r.origin.z / r.direction.z, this.aimAt);
    else r.at(-(r.origin.y - 0.6) / r.direction.y, this.aimAt);
    this.stage.hover = over ? over.k : null;
    this.stage.update(dt, this.aimAt, this.creature);
    // Rings on whatever a click would change, and an arrow over the next thing to do if they've asked.
    const face = this.def.f === 'mobile',
      on = over ? this.stage.rings(over) : [];
    this.marks.count = Math.min(40, on.length);
    on.slice(0, 40).forEach(([x, y, z, z0 = 1, other], i) => {
      const k = z0 * (1 + 0.05 * Math.sin(t * 6)) * (this.def.f === 'bells' ? 1.35 : 1);
      M.makeScale(k, k, k);
      if (face) M.premultiply(tmpM.makeRotationX(Math.PI / 2));
      M.setPosition(x, y, z);
      this.marks.setMatrixAt(i, M);
      this.marks.setColorAt(i, C(other ? '#8fc4ff' : '#fff3c0'));
    });
    this.marks.instanceMatrix.needsUpdate = this.marks.instanceColor.needsUpdate = true;
    const tips = this.tip ? this.tip.map((k) => this.stage.spots.find((o) => o.userData.k === k)).filter(Boolean) : [];
    this.hints.count = tips.length;
    tips.forEach((o, i) => {
      const [x, y, z] = o.userData.m[0] || [o.position.x, o.position.y, o.position.z];
      M.makeRotationY(t * 2).setPosition(
        x,
        y + (face ? 0.75 : 1) + Math.abs(Math.sin(t * 4)) * 0.25,
        z + (face ? 0.4 : 0),
      );
      this.hints.setMatrixAt(i, M);
    });
    this.hints.instanceMatrix.needsUpdate = true;
    this.lamps.forEach((s, i) => {
      s.material.opacity = 0.5 + 0.08 * Math.sin(t * 7 + i * 2) + 0.05 * Math.sin(t * 13 + i);
    });
    {
      const H = this.hand,
        s = this.back * 0.034,
        dx = (mouse.x - (this.wasX ?? mouse.x)) / Math.max(dt, 1e-3);
      this.wasX = mouse.x;
      this.press = Math.max(0, this.press - dt);
      this.swing = damp(this.swing || 0, -dx * 0.0005, 10, dt);
      const reach = this.back * (0.5 + this.press * 0.12);
      H.group.visible = !this.busy;
      H.group.scale.setScalar(s);
      H.group.rotation.set(-0.95, Math.PI + yaw + 0.42, 0, 'YXZ');
      H.update(dt, { align, mode: 'point', swing: this.swing });
      H.tip(this.palm);
      H.group.position.copy(r.origin).addScaledVector(r.direction, reach).sub(this.palm);
      this.shade.visible = H.group.visible;
      H.group.getWorldPosition(this.shade.position);
      this.shade.scale.set(s * 1.9, s * 2.2, 1);
      this.shade.material.color.set(align < -0.3 ? '#ffa566' : '#2a141c');
    }
    let n = 0;
    for (const s of this.sparks)
      if (s.life > 0) {
        s.life -= dt;
        s.vy -= 12 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        const k = Math.min(1, s.life) * 0.075;
        M.makeScale(k, k, k).setPosition(s.x, s.y, s.z);
        this.dust.setMatrixAt(n, M);
        this.dust.setColorAt(n++, C(s.c));
      }
    this.dust.count = n;
    this.dust.instanceMatrix.needsUpdate = this.dust.instanceColor.needsUpdate = true;
  }
}
const tmpM = new THREE.Matrix4();
