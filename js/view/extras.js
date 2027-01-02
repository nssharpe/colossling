// Everything the later islands brought with them: giants, storms, wards and lanterns, murks, story
// items, singing shells, village buildings and the challenges. Reads World.s, never changes it.
import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep, dist2 } from '../util.js';
import { MIRACLES } from '../sim/world.js';
import { VILLAGE } from '../sim/isles.js';
import { TOWN } from '../sim/town.js';
import { TITANS } from '../sim/titans.js';
import { PERILS } from '../sim/perils.js';
import { kindsOf } from '../sim/rings.js';
import * as S from './scenery.js';
import * as M from './models.js';
import { TitanView } from './titanView.js';
import { glowTexture } from './creatureView.js';
import { itemGeometry } from './items.js';
import { ballGeometry, DoorView, plinthGeometry, PLINTH } from './toys.js';
import { RivalView, whelkGeometry, CORK } from './rivalView.js';
import { LittleView } from './littleView.js';

const C = (c) => new THREE.Color(c),
  tmpC = C('#fff');
const MEDAL = ['#c98a5a', '#d5dde4', '#ffc83d'],
  NOTE = ['#ff7a8a', '#ffc04d', '#9be06a', '#5ec8ff', '#c08aff'];
const birdGeometry = () => {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [0, 0, 0.5, 0, 0, -0.4, 1.1, 0.35, -0.15, 0, 0, 0.5, -1.1, 0.35, -0.15, 0, 0, -0.4],
      3,
    ),
  );
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array(18).fill(1), 3));
  g.setIndex([0, 1, 2, 3, 4, 5]);
  return g;
};
// A gull: a body with a tail, and wings that bend in the middle and are dark at the tips. Height is how far the wings are through a beat.
const gullGeometry = () => {
  const pos = [],
    col = [],
    face = (c, ...p) => {
      pos.push(...p.flat());
      for (let i = 0; i < 3; i++) col.push(...(Array.isArray(c[0]) ? c[i] : c));
    },
    W = [1, 1, 1],
    G = [0.72, 0.76, 0.82],
    K = [0.2, 0.21, 0.26];
  face(W, [0, 0, 0.62], [0.13, 0, 0.12], [-0.13, 0, 0.12]);
  face(W, [0.13, 0, 0.12], [0, 0, -0.5], [-0.13, 0, 0.12]);
  face(W, [0, 0, -0.34], [0.15, 0, -0.72], [-0.15, 0, -0.72]);
  face(W, [0, -0.14, 0.15], [0, 0.07, 0.5], [0, 0, -0.5]);
  for (const s of [1, -1]) {
    const a = [0.08 * s, 0.02, 0.26],
      b = [0.08 * s, 0.02, -0.12],
      c = [0.62 * s, 0.4, 0.34],
      d = [0.62 * s, 0.38, -0.02],
      e = [1.34 * s, 0.26, -0.16];
    face(W, a, b, c);
    face([W, G, W], b, d, c);
    face([W, G, K], c, d, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      pos.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
};

// The wave that comes with high water: a ring around the island that closes on the shore, curls over and runs up the beach. It follows
// the coast, so it arrives everywhere at once. Nothing is drawn or worked out while there isn't one.
const RIM = 132,
  CUT = [
    [9, 0],
    [5.2, 0.4],
    [2.4, 0.84],
    [0.7, 1],
    [-0.7, 0.94],
    [-1.5, 0.62],
    [-1, 0.26],
    [-1.9, 0],
  ]; // the wave cut across, from its back to its foot: how far out, how high
class Surge {
  constructor(w, group) {
    const coast = (high) => {
        const r = [...Array(RIM)].map((_, i) => {
          const a = (i / RIM) * 6.2832,
            s = Math.sin(a),
            c = Math.cos(a);
          let d = 125;
          while (d > 8 && w.h(s * d, c * d) < high) d -= 1;
          return d;
        });
        return r.map((_, i) => [-2, -1, 0, 1, 2].reduce((q, k) => q + r[(i + k + RIM) % RIM], 0) / 5);
      },
      n = RIM * CUT.length,
      idx = [],
      [shallow, deep] = w.isle.look.water.map(C),
      foam = C('#f6fffd'),
      col = new Float32Array(n * 3);
    this.low = coast(-0.6);
    this.high = coast(1.6);
    for (let i = 0; i < RIM; i++)
      CUT.forEach((_, j) => {
        const a = i * CUT.length + j,
          b = ((i + 1) % RIM) * CUT.length + j,
          k = [deep, deep, shallow, foam, foam, shallow, shallow, foam][j];
        tmpC.copy(k).lerp(foam, j === 2 || j === 5 ? 0.25 + 0.25 * Math.sin(i * 2.7 + j) : 0);
        col.set([tmpC.r, tmpC.g, tmpC.b], a * 3);
        if (j < CUT.length - 1) idx.push(a, a + 1, b, b, a + 1, b + 1);
      });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    this.m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    this.m.frustumCulled = false;
    this.m.visible = false;
    this.m.renderOrder = 3;
    group.add(this.m);
    this.tall = this.out = this.ice = this.lift = 0;
    this.edge = this.low;
  }
  // since: seconds since the water turned. left: seconds of high water to go. sea: how high the sea stands now.
  update(dt, t, on, since, left, sea, fx, cam) {
    let tall = 0;
    if (on) {
      this.ice = 0;
      const first = since < 6.5,
        u = first ? since / 3.9 : ((since - 6.5) % 6) / 3.9;
      if (first || left > 4) {
        this.edge = first ? this.low : this.high;
        this.out = u < 1 ? lerp(first ? 50 : 24, 0, u ** 0.85) : -(u - 1) * 17;
        tall = (first ? 4.4 : 1.2) * smoothstep(0, 0.3, u) * (1 - smoothstep(1.02, 1.55, u));
        this.lift = smoothstep(0.7, 1.05, u); // up the beach it goes
      }
      this.tall = tall;
    } else {
      this.ice = Math.min(1, this.ice + dt * 2);
      this.tall = Math.max(0, this.tall - dt * (0.25 + this.ice)); // stopped halfway, it stands there frozen and then thinks better of it
    }
    const m = this.m;
    m.visible = this.tall > 0.04;
    if (!m.visible) return;
    sea = lerp(sea, Math.max(sea, 1.5), this.lift);
    m.material.color.set('#ffffff').lerp(tmpC.set('#dff6ff'), this.ice);
    m.material.emissive.set('#9fdcf0').multiplyScalar(0.5 * this.ice);
    const P = m.geometry.attributes.position;
    for (let i = 0, n = 0; i < RIM; i++) {
      const a = (i / RIM) * 6.2832,
        s = Math.sin(a),
        c = Math.cos(a),
        k = this.tall * (0.86 + 0.14 * Math.sin(i * 0.9 + t * 1.3 * (1 - this.ice)) * Math.cos(i * 0.37)),
        r = this.edge[i] + this.out;
      for (const [d, h] of CUT) {
        const q = r + d * (0.55 + 0.25 * k);
        P.setXYZ(n++, s * q, sea - 0.25 + h * (k + 0.25), c * q);
      }
    }
    P.needsUpdate = true;
    m.geometry.computeVertexNormals();
    if (!on || dt < 0.001) return;
    // Spray off the top, on the shores nearest to you and straight ahead.
    for (let j = 0; j < 6; j++) {
      const way = j % 2 ? 1 : -1,
        face = Math.atan2(way * (cam.x - cam.focus.x), way * (cam.z - cam.focus.z));
      const i = Math.floor((((face / 6.2832 + (Math.random() - 0.5) * 0.7) % 1) + 1) * RIM) % RIM,
        a = (i / RIM) * 6.2832,
        r = this.edge[i] + this.out + 0.5;
      fx.solid.add({
        x: Math.sin(a) * r,
        y: sea + this.tall,
        z: Math.cos(a) * r,
        vx: -Math.sin(a) * 5 + Math.random() - 0.5,
        vy: 1.5 + Math.random() * 3,
        vz: -Math.cos(a) * 5 + Math.random() - 0.5,
        g: -9,
        size: 0.4 + Math.random() * (0.4 + this.tall * 0.3),
        grow: 0.8,
        life: 0.8 + Math.random() * 0.5,
        c: C('#ffffff'),
        a: 0.75,
      });
    }
  }
}

export class Extras {
  constructor(view) {
    this.v = view;
  }

  setWorld(w) {
    this.w = w;
    const v = this.v,
      s = w.s;
    this.titan?.dispose();
    this.titan = null;
    this.group = new THREE.Group();
    v.dyn.add(this.group);
    this.plain = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.shiny = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.22 });
    this.many = {};
    this.singles = new Map();
    this.town = new Map();
    this.carved = new Map();
    this.domes = [];
    this.suns = [];
    this.game = null;
    this.gameId = null;
    this.level = 0;
    this.storm = 0;
    this.kind = w.isle.hazard;
    this.grey = w.isle.look.grey && s.titan?.done !== 'happy' ? 1 : 0;
    this.crater = 0;
    this.surge = this.kind === 'tide' ? new Surge(w, this.group) : null;
    this.glare = null;
    if (w.isle.crater) {
      // The glow over the mountain's mouth, which is most of what you see of an eruption from the shore.
      const at = w.isle.crater;
      this.glare = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture(),
          color: '#ff7a2a',
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      );
      this.glare.position.set(at.x, w.h(at.x, at.z) + 6, at.z);
      this.group.add(this.glare);
    }
    if (s.titan) {
      this.titan = new TitanView(s.titan.id);
      this.group.add(this.titan.group);
    }
    this.shells = s.shells.map((g) => {
      const m = this.mesh(S.prop('shell'), this.shiny);
      m.position.set(g.x, w.h(g.x, g.z), g.z);
      m.rotation.y = g.ry;
      return { g, m };
    });
    this.rivals = new RivalView(w, this.group, v.fx);
    this.little = new LittleView(this, w);
    this.door?.dispose();
    this.door = s.spots.door ? new DoorView(w, this.plain) : null;
    if (this.door) this.group.add(this.door.holder);
    this.stones = (s.spots.trials || []).map((t) => {
      const m = this.mesh(S.prop('trial'), this.plain);
      m.position.set(t.x, w.h(t.x, t.z), t.z);
      return { t, m };
    });
    for (const v of s.villages) if (v.statue) this.statues(0); // carved now, while the island is still loading
  }
  mesh(geo, mat, tint = null) {
    const m = new THREE.InstancedMesh(geo.clone(), mat, 1);
    m.setMatrixAt(0, new THREE.Matrix4());
    m.setColorAt(0, C(tint || '#fff'));
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    this.group.add(m);
    return m;
  }
  // A bunch of the same thing, moved about every frame.
  bunch(name, geo, max, mat = this.plain, shadow = true) {
    if (!this.many[name]) {
      const m = new THREE.InstancedMesh(geo().clone(), mat, max);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, C('#fff'));
      m.frustumCulled = false;
      m.castShadow = shadow;
      m.receiveShadow = true;
      m.count = 0;
      this.group.add(m);
      this.many[name] = { m, n: 0, max };
    }
    return this.many[name];
  }
  put(b, x, y, z, ry, sx, sy = sx, sz = sx, rx = 0, rz = 0, tint = null) {
    if (b.n >= b.max) return;
    if (tint) b.m.setColorAt(b.n, tmpC.set(tint));
    this.v.put(b.m, b.n++, x, y, z, ry, sx, sy, sz, rx, rz);
  }

  update(dt) {
    const w = this.w,
      s = w.s,
      t = this.v.t,
      fx = this.v.fx;
    for (const b of Object.values(this.many)) b.n = 0;
    this.things(dt, t, fx);
    this.charms(dt, t, fx);
    this.buildings(dt, t);
    this.weather(dt, t, fx);
    this.life(dt, t, fx);
    this.trial(dt, t, fx);
    this.door?.update(dt, t, fx);
    this.rivals.update(dt, t);
    this.little.update(dt, t);
    const T = s.titan,
      V = this.titan;
    if (V && T) {
      V.group.position.set(T.x, T.y, T.z);
      V.group.rotation.y = T.ry;
      const c = s.creature,
        h = w.hand;
      V.update(
        T,
        dt,
        c && dist2(c.x, c.z, T.x, T.z) < 40
          ? tmpV.set(c.x, c.y + 1.5 * c.size, c.z)
          : dist2(h.x, h.z, T.x, T.z) < 40
            ? tmpV.set(h.x, h.y, h.z)
            : null,
      );
    }
    // A red patch shows where the fist is about to land.
    const mark = this.v.landU.uMark.value;
    if (T && T.st === 'wind')
      mark.set(T.hx, T.hz, 7.6, 0.35 + 0.45 * smoothstep(0, 1.6, T.animT) + 0.15 * Math.sin(t * 16));
    else mark.w = damp(mark.w, 0, 6, dt);
    this.grey = damp(this.grey, w.isle.look.grey && T?.done !== 'happy' ? 1 : 0, 0.5, dt);
    this.v.landU.uGrey.value = this.grey * 0.75;
    for (const g of this.shells) {
      g.m.visible = !g.g.found;
      if (g.m.visible) {
        const near = g.g.shown > s.t;
        if (Math.random() < (near ? 0.4 : 0.05))
          fx.play({
            kind: 'spark',
            x: g.g.x,
            y: g.m.position.y + 0.8 + (near ? Math.random() * 5 : 0),
            z: g.g.z,
            color: '#ffb8d0',
          });
      }
    }
    for (const { t: st, m } of this.stones) {
      const b = s.medals?.[st.id]?.medal ?? -1;
      if (m.userData.b !== b) {
        m.userData.b = b;
        m.setColorAt(0, C(b < 0 ? '#ffffff' : MEDAL[b]));
        m.instanceColor.needsUpdate = true;
      }
      m.visible = !s.trial;
      if (b < 0 && !s.trial && Math.random() < 0.08)
        fx.play({
          kind: 'spark',
          x: st.x + (Math.random() - 0.5) * 3,
          y: m.position.y + 2 + Math.random() * 2,
          z: st.z + (Math.random() - 0.5) * 3,
        });
    }
    for (const b of Object.values(this.many)) {
      b.m.count = b.n;
      b.m.visible = b.n > 0;
      if (b.n) {
        b.m.instanceMatrix.needsUpdate = true;
        b.m.instanceColor.needsUpdate = true;
      }
    }
  }

  things(dt, t, fx) {
    const w = this.w,
      seen = new Set();
    for (const e of w.s.things) {
      const spin = e.mode === 'fly' ? t * 6 : 0,
        bob = e.mode === 'float' ? Math.sin(t * 2 + e.id) * 0.2 : 0;
      if (e.kind === 'ball')
        this.put(
          this.bunch('ball', ballGeometry, 2),
          e.x,
          e.y + 0.75,
          e.z,
          Math.atan2(e.vx, e.vz) || e.ry,
          1,
          1,
          1,
          e.roll || 0,
        );
      else if (e.kind === 'whelk') {
        this.put(
          this.bunch('whelk', whelkGeometry, 12, this.shiny),
          e.x,
          e.y + bob,
          e.z,
          e.ry,
          1.15,
          1.15,
          1.15,
          spin,
          0,
          CORK[e.m],
        );
        if (e.mode === 'rest' && Math.random() < 0.09)
          fx.play({
            kind: 'spark',
            x: e.x + (Math.random() - 0.5),
            y: e.y + 1 + Math.random(),
            z: e.z,
            color: CORK[e.m],
          });
      } else if (e.kind === 'murk') {
        const hop = e.mode === 'rest' && !(e.dazed > 0) ? Math.abs(Math.sin(e.hop * 7)) * 0.35 : 0;
        this.put(
          this.bunch('murk', () => S.prop('murk'), 60),
          e.x,
          e.y + hop,
          e.z,
          e.ry,
          e.size,
          e.size * (1 - hop * 0.3),
          e.size,
          spin,
          e.dazed > 0 ? Math.sin(t * 4 + e.id) * 0.2 : 0,
        );
        if (e.loot) this.put(this.bunch('loot', M.foodGeometry, 60), e.x, e.y + hop + 1.1 * e.size, e.z, e.ry, 0.5);
      } else if (e.kind === 'glim') {
        this.put(
          this.bunch('glim', () => S.prop('glim'), 80, this.shiny, false),
          e.x,
          e.y + Math.sin(t * 3 + e.id) * 0.2,
          e.z,
          t + e.id,
          1,
        );
        if (Math.random() < 0.12) fx.play({ kind: 'spark', x: e.x, y: e.y, z: e.z });
      } else if (e.kind === 'cinder') {
        this.put(
          this.bunch('cinder', () => S.prop('cinder'), 50, this.shiny),
          e.x,
          e.y,
          e.z,
          e.ry,
          e.size * (e.mode === 'fly' ? 1.7 : 1.15),
          e.size * (e.mode === 'fly' ? 1.7 : 1.15),
          e.size * (e.mode === 'fly' ? 1.7 : 1.15),
          spin,
        );
        if (e.mode === 'fly' || Math.random() < 0.06) fx.flame(e.x, e.y + 0.4, e.z, e.mode === 'fly' ? 1 : 0.5);
      } else if (e.kind === 'snowball')
        this.put(
          this.bunch('snowball', () => itemGeometry('snowball'), 20),
          e.x,
          e.y,
          e.z,
          e.ry,
          1.2,
          1.2,
          1.2,
          spin,
        );
      else if (e.kind === 'item' && e.look === 'pearl') {
        this.put(
          this.bunch('pearl', () => itemGeometry('pearl'), 16, this.shiny),
          e.x,
          e.y + bob,
          e.z,
          e.ry,
          e.size,
        );
      } else if (e.kind === 'item' || (e.kind === 'boulder' && e.look)) {
        seen.add(e.id);
        let m = this.singles.get(e.id);
        if (m && m.look !== e.look) {
          this.group.remove(m);
          m.geometry.dispose();
          m = null;
        }
        if (!m) {
          m = new THREE.Mesh(itemGeometry(e.look).clone(), this.plain);
          m.castShadow = m.receiveShadow = true;
          m.look = e.look;
          this.group.add(m);
          this.singles.set(e.id, m);
        }
        if (e.look === 'springfull' && Math.random() < 0.012) fx.play({ kind: 'steam', x: e.x, y: e.y - 0.4, z: e.z });
        const k = e.kind === 'boulder' ? 2.2 : e.size,
          breath = e.look === 'mumblefish' ? 1 + Math.sin(t * 1.4) * 0.03 : 1;
        m.position.set(e.x, e.y + bob + (e.look === 'shadow' ? 0.1 + Math.sin(t * 2) * 0.1 : 0), e.z);
        m.rotation.set(spin, e.ry, e.rung ? Math.sin(t * 9) * 0.06 : 0);
        m.scale.set(k, k * breath, k);
        if (e.kind === 'item' && !e.fixture && e.mode === 'rest' && Math.random() < 0.05)
          fx.play({ kind: 'spark', x: e.x, y: e.y + 1.2, z: e.z });
      }
      if (e.mode === 'float') this.bubble(e, t);
    }
    for (const f of w.s.folk)
      if (f.mode === 'float') this.bubble(f, t);
      else if (f.st === 'frozen' && f.dizzy > 0) {
        const b = this.bunch(
          'ice',
          () => new THREE.IcosahedronGeometry(1, 0),
          40,
          (this.ice ||= new THREE.MeshPhongMaterial({
            color: '#bfe8ff',
            specular: '#ffffff',
            shininess: 80,
            transparent: true,
            opacity: 0.5,
            flatShading: true,
            depthWrite: false,
          })),
          false,
        );
        this.put(b, f.x, f.y + 0.7, f.z, f.id, 0.62, 0.95, 0.62);
      }
    for (const [id, m] of this.singles)
      if (!seen.has(id)) {
        m.removeFromParent();
        m.geometry.dispose();
        this.singles.delete(id);
      }
  }
  bubble(e, t) {
    this.film ||= new THREE.MeshPhongMaterial({
      color: '#d8f6ff',
      specular: '#ffffff',
      shininess: 90,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const k = e.kind === 'boulder' ? 2.6 : 1.15 * (e.size || 1);
    this.put(
      this.bunch('bubble', () => new THREE.SphereGeometry(1, 18, 12), 60, this.film, false),
      e.x,
      e.y + 0.6 * (e.kind === 'boulder' ? 2 : 1),
      e.z,
      0,
      k * (1 + Math.sin(t * 3 + e.id) * 0.04),
      k * (1 - Math.sin(t * 3 + e.id) * 0.04),
      k,
    );
  }

  charms(dt, t, fx) {
    const w = this.w,
      warm = this.v.landU.uWarm.value;
    let d = 0,
      l = 0;
    for (const c of w.s.charms) {
      const y = Math.max(0, w.h(c.x, c.z)),
        k = smoothstep(0, 0.6, c.t0 - c.t) * smoothstep(0, 1.2, c.t);
      if (c.m === 'ward') {
        let m = this.domes[d];
        if (!m) {
          m = this.domes[d] = new THREE.Mesh(S.domeGeometry(), S.domeMaterial());
          m.renderOrder = 3;
          this.group.add(m);
        }
        m.visible = true;
        m.position.set(c.x, y - 0.6, c.z);
        m.scale.setScalar(Math.max(0.01, c.r * k));
        m.material.uniforms.uTime.value = t;
        d++;
      } else if (c.m === 'lantern') {
        let o = this.suns[l];
        if (!o) {
          o = this.suns[l] = new THREE.Group();
          o.add(new THREE.Mesh(S.prop('skylamp').clone(), this.shiny));
          const g = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: glowTexture(),
              color: '#ffcf7a',
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          );
          g.scale.setScalar(13);
          g.renderOrder = 3;
          o.add(g);
          this.group.add(o);
        }
        o.visible = true;
        o.position.set(c.x, y + 9 + Math.sin(t * 1.2 + c.id) * 0.4, c.z);
        o.rotation.y = t * 0.5;
        o.scale.setScalar(Math.max(0.01, k));
        const white = this.w.s.isle === 'snow' ? 0.45 : 1;
        o.children[1].material.opacity = 1 - this.v.day * (1 - 0.35 * white);
        if (l < 3) warm[l].set(c.x, c.z, c.r, k * (1 - this.v.day * 0.6) * (1 - this.v.day * (1 - white)));
        l++;
      } else if (c.m === 'frost' && Math.random() < 0.6 * k) {
        const a = Math.random() * 6.28,
          r = Math.random() * c.r;
        fx.play({ kind: 'spark', x: c.x + Math.cos(a) * r, y: y + 0.4, z: c.z + Math.sin(a) * r, color: '#d6f4ff' });
      } else if (c.m === 'flock') {
        const b = this.bunch(
          'bird',
          birdGeometry,
          40,
          (this.feathers ||= new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true })),
          false,
        );
        for (let i = 0; i < 13; i++) {
          const a = t * 1.5 + i * 0.483,
            r = 6 + (i % 4) * 2.2,
            up = 7 + (i % 5) * 1.1 + Math.max(0, c.t - 5.5) * 12 + Math.max(0, 1.4 - c.t) * 9;
          this.put(
            b,
            c.x + Math.cos(a) * r,
            y + up,
            c.z + Math.sin(a) * r,
            -a,
            0.75,
            0.75 * Math.sin(t * 13 + i * 2) * 1.6,
            0.75,
            0,
            0.25,
            ['#ffffff', '#ffd9b0', '#bfe0ff'][i % 3],
          );
        }
      } else if (c.m === 'echo' && Math.random() < 0.6)
        fx.play({
          kind: 'spark',
          x: c.x + (Math.random() - 0.5) * 16,
          y: y + 1 + Math.random() * 4,
          z: c.z + (Math.random() - 0.5) * 16,
          color: '#c9b6ff',
        });
    }
    for (; d < this.domes.length; d++) this.domes[d].visible = false;
    for (; l < Math.max(3, this.suns.length); l++) {
      if (this.suns[l]) this.suns[l].visible = false;
      if (l < 3) warm[l].w = 0;
    }
    const c = w.s.creature;
    if (c?.mighty > 0 && Math.random() < 0.5)
      fx.play({
        kind: 'spark',
        x: c.x + (Math.random() - 0.5) * c.size * 3,
        y: c.y + Math.random() * c.size * 4,
        z: c.z + (Math.random() - 0.5) * c.size * 3,
        color: '#ffc857',
      });
  }

  // Village statues. They rise out of the ground, and sink back if the village stops believing. One is carved each frame at most, because it takes a moment.
  statues(dt) {
    const w = this.w,
      fx = this.v.fx;
    let busy = false;
    for (const v of w.s.villages) {
      const s = v.statue;
      let o = this.carved.get(v.id);
      if (o && s !== o.s) {
        o.up -= dt / 1.4;
        o.g.position.y = o.y - (1 - Math.max(0, o.up)) * 4.4;
        if (o.up <= 0) {
          o.g.removeFromParent();
          o.g.traverse((m) => {
            if (m.isMesh) {
              m.geometry.dispose();
            }
          });
          this.carved.delete(v.id);
        }
        continue;
      }
      if (!s) continue;
      if (!o) {
        if (busy) continue;
        busy = true;
        const g = new THREE.Group(),
          base = new THREE.Mesh(plinthGeometry(), this.plain),
          body = this.v.statue(s.look);
        base.castShadow = base.receiveShadow = true;
        g.add(base);
        if (body) {
          body.position.y = PLINTH;
          body.scale.setScalar(0.92);
          body.receiveShadow = true;
          g.add(body);
        }
        this.group.add(g);
        o = { g, s, y: w.h(s.x, s.z) - 0.05, up: w.s.t - s.at > 4 ? 1 : 0 };
        g.position.set(s.x, o.y, s.z);
        g.rotation.y = s.ry;
        this.carved.set(v.id, o);
      }
      if (o.up < 1) {
        o.up = Math.min(1, o.up + dt / 3);
        if (Math.random() < 0.5)
          fx.play({
            kind: 'dust',
            x: s.x + (Math.random() - 0.5) * 2.4,
            y: o.y + 0.3,
            z: s.z + (Math.random() - 0.5) * 2.4,
          });
      }
      const k = 1 - o.up;
      o.g.position.y = o.y - k * k * 4.4;
    }
  }
  buildings(dt, t) {
    this.statues(dt || 0.02);
    const seen = new Set(),
      night = this.w.night || this.w.isle.dusk;
    for (const b of this.w.s.buildings) {
      if (!TOWN[b.kind]) continue;
      seen.add(b.id);
      let o = this.town.get(b.id);
      if (!o) {
        o = { g: new THREE.Group() };
        this.group.add(o.g);
        const hue = VILLAGE[b.vid].hue,
          tint = (geo, mat = this.plain) => {
            const m = this.mesh(geo, mat, hue[2]);
            m.removeFromParent();
            o.g.add(m);
            return m;
          };
        tint(S.townGeometry(b.kind));
        if (b.kind === 'mill') o.sails = tint(S.millSails());
        if (b.kind === 'lamp') {
          o.lamp = new THREE.Mesh(
            S.lampGlow().clone(),
            (o.lampMat = new THREE.MeshStandardMaterial({
              color: '#ffe2a0',
              emissive: '#ffc864',
              emissiveIntensity: 0.3,
            })),
          );
          o.g.add(o.lamp);
        }
        if (b.kind === 'shrine') {
          const c = this.v.world.s.creature,
            r = kindsOf(c?.rings),
            st = this.v.statue(r ? { species: c.species, rings: r } : undefined);
          if (st) {
            st.position.y = S.SHRINE_TOP;
            o.g.add(st);
          }
        }
        this.town.set(b.id, o);
      }
      o.g.position.set(b.x, b.y - 0.06, b.z);
      o.g.rotation.y = b.ry;
      o.g.scale.set(1, 0.2 + 0.8 * b.progress, 1);
      o.g.rotation.z = b.hp < 0.6 ? (0.6 - b.hp) * 0.25 : 0;
      if (o.sails) {
        const p = S.MILL_HUB || [0, 4.4, 1.6];
        o.sails.position.set(...p);
        o.sails.rotation.z = t * (b.progress >= 1 ? 0.7 : 0);
      }
      if (o.lampMat) o.lampMat.emissiveIntensity = damp(o.lampMat.emissiveIntensity, night ? 2.2 : 0.25, 2, dt || 0.02);
      if (b.burn > 0 && Math.random() < 0.7)
        this.v.fx.flame(b.x + Math.random() * 2 - 1, b.y + 1.5 + Math.random() * 2, b.z + Math.random() * 2 - 1, 1.2);
    }
    for (const [id, o] of this.town)
      if (!seen.has(id)) {
        o.g.removeFromParent();
        this.town.delete(id);
      }
  }

  // Small living things that come and go: gulls over the sea and butterflies among the flowers by day, fireflies after dark.
  life(dt, t, fx) {
    const w = this.w,
      day = this.v.day,
      cam = this.cam,
      L = w.isle.look;
    if (!cam || this.v.lean) return;
    const calm = 1 - this.storm,
      green = !L.snowy && !L.grey && w.s.isle !== 'sand',
      kind = w.s.god.align;
    this.feathers ||= new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true });
    if (day > 0.25 && calm > 0.4 && !w.isle.dusk) {
      // Lit evenly: a bird this thin would be white from one side and brown from the other.
      this.plumes ||= new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true });
      this.plumes.color.set('#ffffff').multiplyScalar(0.45 + 0.5 * day);
      const b = this.bunch('gull', gullGeometry, 16, this.plumes, false),
        crow = kind < -0.4,
        n = 11;
      for (let i = 0; i < n; i++) {
        const flock = i % 2 ? 1 : -1,
          a = t * 0.05 * flock + (flock > 0 ? 0 : 2.6) + (i >> 1) * 0.075,
          r = 92 + Math.sin(t * 0.11 + flock) * 16 + (i % 3) * 4,
          y = 21 + Math.sin(t * 0.3 + i) * 2.5 + (i % 4) * 1.3,
          glide = Math.sin(t * 0.5 + i) > 0.2 ? 0.55 : 1;
        this.put(
          b,
          Math.cos(a) * r,
          y,
          Math.sin(a) * r,
          flock > 0 ? -a : Math.PI - a,
          1.15,
          1.15 * Math.sin(t * 7 + i * 2.1) * glide + 0.25,
          1.15,
          0,
          -0.18 * flock,
          crow ? '#2b2530' : '#ffffff',
        );
      }
    }
    if (green && day > 0.3 && calm > 0.6 && kind > -0.35 && cam.dist < 80) {
      const b = this.bunch('butterfly', birdGeometry, 14, this.feathers, false),
        n = Math.round(6 + 7 * clamp(kind));
      for (let i = 0; i < n; i++) {
        const cx = Math.round(cam.focus.x / 24) * 24 + Math.sin(i * 5.1) * 15,
          cz = Math.round(cam.focus.z / 24) * 24 + Math.cos(i * 3.7) * 15,
          x = cx + Math.sin(t * 0.55 + i * 2) * 3.4 + Math.sin(t * 1.7 + i) * 0.7,
          z = cz + Math.cos(t * 0.47 + i * 1.3) * 3.4,
          h = w.h(x, z);
        if (h > 0.8)
          this.put(
            b,
            x,
            h + 0.9 + Math.sin(t * 1.9 + i * 2.2) * 0.45,
            z,
            t * 0.6 + i,
            0.24,
            0.24 * Math.sin(t * 17 + i * 3) * 2.4,
            0.3,
            0,
            0,
            NOTE[i % 5],
          );
      }
    }
    if (green && day < 0.35 && calm > 0.6 && dt > 0.001 && cam.dist < 90)
      fx.drift('fireflies', cam.focus, Math.min(cam.dist, 45), 0.42 * (1 - day), 1);
  }

  // Storms: how thick they are (0 to 1), and what they do to sea and air.
  weather(dt, t, fx) {
    const w = this.w,
      p = w.s.peril,
      look = w.isle.look,
      cam = this.cam,
      K = this.kind;
    if (!cam) return;
    const on = p?.on ? 1 : p?.warned ? 0.25 : 0;
    this.storm = damp(this.storm, on, on > this.storm ? 0.9 : 0.6, dt);
    const k = this.storm,
      quality = this.v.lean ? 0.4 : 1,
      far = clamp(1.5 - cam.dist / 140, 0.25, 1);
    // High water: the sea goes out, a long way, and then comes back all at once behind the wave.
    const since = p?.on ? PERILS[K].secs - p.t : 0;
    this.level =
      K === 'tide'
        ? damp(
            this.level,
            p?.on ? lerp(-2.5, 2.15, smoothstep(2.9, 5.2, since)) * smoothstep(0, 3, p.t) : p?.warned ? -2.5 : 0,
            p?.on ? 1.6 : 0.7,
            dt,
          )
        : 0;
    this.surge?.update(dt, t, !!p?.on, since, p?.t || 0, this.level, fx, cam);
    if (dt > 0.001) {
      const calm = { ash: 0.5, snow: 1.3, spray: 0.4, dust: 0.45, spores: 0.7, motes: 0.35 }[look.drift] || 0;
      if (look.drift) fx.drift(look.drift, cam.focus, cam.dist, calm * quality * far, 1);
      if (k > 0.05) {
        if (K === 'blizzard') fx.drift('blizzard', cam.focus, cam.dist, 16 * k * quality * Math.max(far, 0.6), 1);
        else if (K === 'sandstorm')
          fx.drift('sandstorm', cam.focus, cam.dist, 14 * k * quality * Math.max(far, 0.6), 1);
        else if (K === 'eruption') fx.drift('ash', cam.focus, cam.dist, 4 * k * quality, 1.5);
        else if (K === 'tide') fx.drift('spray', cam.focus, cam.dist, 4 * k * quality, 3);
      }
      const cr = w.isle.crater;
      if (cr) {
        const y = w.h(cr.x, cr.z) + 1;
        const now = (n) => Math.random() < n * dt * 60,
          any = (n) => (Math.random() - 0.5) * n;
        if (now(0.35 + k)) fx.flame(cr.x + any(5), y, cr.z + any(5), 1.6 + k * 2.2);
        // Smoke, lit from underneath while it's close to the fire.
        if (now(0.1 + k * 0.22))
          fx.solid.add({
            x: cr.x + any(3 + 4 * k),
            y: y + 4,
            z: cr.z + any(3 + 4 * k),
            vy: 3.5 + k * (5 + Math.random() * 4),
            vx: 1.4 + k * 1.2,
            vz: any(1 + 2 * k),
            drag: 0.12 * k,
            size: 2.2 + Math.random() * (1 + 3 * k),
            grow: 1.5 + k * 1.3,
            life: 5 + k * 2 + Math.random() * 2,
            c: k > 0.3 ? C('#ff9a4a') : C('#5a4e52'),
            to: k > 0.3 ? C(Math.random() < 0.5 ? '#4a3c42' : '#6a5a5c') : null,
            turn: 4.5,
            a: 0.35 + k * 0.42,
          });
        if (k > 0.45) {
          // Gobs of lava, up and over and down the slopes.
          for (let i = 0; i < 3; i++)
            if (now(0.75 * k)) {
              const a = Math.random() * 6.2832,
                s = 2 + Math.random() * 7;
              fx.solid.add({
                x: cr.x + any(2),
                y: y + 2,
                z: cr.z + any(2),
                vx: Math.cos(a) * s,
                vz: Math.sin(a) * s,
                vy: 13 + Math.random() * 13,
                g: -17,
                size: 0.5 + Math.random() * 1.1,
                grow: -0.12,
                life: 1.9 + Math.random() * 0.9,
                c: C(Math.random() < 0.4 ? '#fff0a0' : '#ffb03a'),
                to: C('#ff3d14'),
                a: 1,
              });
            }
        }
        const blaze = 0.1 + 0.9 * k * (0.82 + 0.18 * Math.sin(t * 9) * Math.sin(t * 5.3));
        this.glare.scale.setScalar(13 + 34 * k);
        this.glare.material.opacity = blaze;
      }
    }
  }

  // ---- challenges ----------------------------------------------------------------------------
  trial(dt, t, fx) {
    const w = this.w,
      T = w.s.trial;
    if (!T) {
      if (this.game) {
        this.game.traverse((o) => {
          o.geometry?.dispose();
          if (o.material && o.userData.own) {
            o.material.map?.dispose();
            o.material.dispose();
          }
        });
        this.game.removeFromParent();
        this.game = null;
        this.signs = null;
      }
      return;
    }
    if (!this.game) {
      this.game = new THREE.Group();
      this.group.add(this.game);
      this.signs = new Map();
    }
    const gold = '#ffc83d';
    if (T.gates) {
      const b = this.bunch('gate', () => S.prop('gate'), 14, this.shiny);
      T.gates.forEach((g, i) => {
        if (i < T.i) return;
        const now = i === T.i,
          k = now ? 1.12 + Math.sin(t * 5) * 0.05 : 0.9;
        this.put(
          b,
          g.x,
          w.h(g.x, g.z),
          g.z,
          g.ry || 0,
          k,
          k,
          k,
          0,
          0,
          now ? gold : i === T.i + 1 ? '#fff2cf' : '#9fb4bd',
        );
        if (g.shut && now) this.sign('gate' + i, MIRACLES[g.shut].shape, g.x, w.h(g.x, g.z) + 4.4, g.z, 3.2);
      });
    }
    if (T.pen || T.bed) {
      const p = T.pen || T.bed;
      this.v.landU.uMark.value.set(p.x, p.z, T.pen ? 5 : 8, -0.55);
      if (T.bed)
        this.put(
          this.bunch('hay', () => S.prop('hay'), 2),
          p.x,
          w.h(p.x, p.z),
          p.z,
          0,
          1.5,
        );
    }
    if (T.fires)
      for (const f of T.fires)
        if (f.hp > 0) {
          this.put(this.bunch('fire', M.woodGeometry, 12), f.x, w.h(f.x, f.z), f.z, 0.5, 1.2);
          for (let i = 0; i < 2; i++)
            if (Math.random() < 0.7) fx.flame(f.x, w.h(f.x, f.z) + 0.7, f.z, 0.7 + f.hp * 0.8);
        }
    if (T.targets)
      for (const g of T.targets) {
        const hit = g.hit > w.s.t;
        this.put(
          this.bunch('target', () => S.prop('target'), 8),
          g.x,
          g.y,
          g.z,
          Math.atan2(T.x - g.x, T.z - g.z),
          1.5,
          1.5,
          1.5,
          hit ? -1.3 : 0,
          0,
          hit ? '#8a8f98' : '#ffffff',
        );
      }
    if (T.pins)
      for (const p of T.pins) {
        const k = p.down ? clamp((w.s.t - p.down) * 5) : 0;
        this.put(
          this.bunch('pin', () => S.prop('pin'), 12),
          p.x,
          w.h(p.x, p.z),
          p.z,
          p.down ? p.a : 0,
          1.25,
          1.25,
          1.25,
          k * 1.45,
        );
      }
    for (const h of [T.heap, ...(T.heaps || [])].filter(Boolean)) {
      const y = w.h(h.x, h.z),
        [name, geo] = {
          snowball: ['snowball', () => itemGeometry('snowball')],
          rock: ['heaprock', M.rockGeometry],
          food: ['heapfood', M.foodGeometry],
          wood: ['heapwood', M.woodGeometry],
          woollop: ['heapwool', M.woollopGeometry],
        }[h.kind],
        b = this.bunch(name, geo, 20);
      const spots = [
        [0, 0, 0],
        [0.8, 0, 0.3],
        [-0.7, 0, 0.5],
        [0.1, 0, -0.9],
        [0.1, 0.62, 0],
      ];
      spots.forEach(([x, u, z], i) => this.put(b, h.x + x, y + u, h.z + z, i * 1.3, name === 'snowball' ? 1.5 : 0.95));
      if (Math.random() < 0.1) fx.play({ kind: 'spark', x: h.x, y: y + 2, z: h.z });
    }
    if (T.tables)
      T.tables.forEach((q, i) => {
        const y = w.h(q.x, q.z);
        this.put(
          this.bunch('table', () => itemGeometry('chest'), 6),
          q.x,
          y,
          q.z,
          i,
          1.4,
          1,
          1.4,
        );
        if (q.want) {
          const [name, geo] = {
            food: ['wantfood', M.foodGeometry],
            wood: ['wantwood', M.woodGeometry],
            woollop: ['wantwool', M.woollopGeometry],
          }[q.want];
          this.put(this.bunch(name, geo, 6, this.shiny), q.x, y + 3 + Math.sin(t * 3 + i) * 0.25, q.z, t * 1.5, 1.35);
        }
      });
    if (T.holes)
      for (const h of T.holes) {
        this.put(
          this.bunch(
            'hole',
            () => new THREE.CylinderGeometry(1.5, 1.7, 0.16, 16),
            10,
            (this.dark ||= new THREE.MeshLambertMaterial({ color: '#241c34' })),
            false,
          ),
          h.x,
          h.y + 0.06,
          h.z,
          0,
          1,
        );
        const k = h.up > w.s.t ? Math.min(clamp((w.s.t - h.from) * 7), clamp((h.up - w.s.t) * 7)) : 0;
        if (k > 0)
          this.put(
            this.bunch('murk', () => S.prop('murk'), 60),
            h.x,
            h.y - 1.2 + 1.4 * k,
            h.z,
            Math.atan2(this.cam.x - h.x, this.cam.z - h.z),
            1.9,
          );
      }
    if (T.shells)
      for (const h of T.shells) {
        const lit = h.lit > w.s.t,
          k = lit ? 2.7 : 2.2;
        this.put(
          this.bunch('song', () => S.prop('shell'), 6, this.shiny),
          h.x,
          h.y + (lit ? 0.4 : 0),
          h.z,
          Math.atan2(this.cam.x - h.x, this.cam.z - h.z),
          k,
          k,
          k,
          0,
          0,
          lit ? '#ffffff' : NOTE[h.i],
        );
        if (lit && Math.random() < 0.6)
          fx.play({
            kind: 'spark',
            x: h.x + Math.random() - 0.5,
            y: h.y + 2 + Math.random() * 2,
            z: h.z,
            color: NOTE[h.i],
          });
      }
    for (const [k, m] of this.signs) {
      m.visible = m.userData.t === this.v.t;
      void k;
    }
  }
  // A miracle's shape hanging in the air.
  sign(key, shape, x, y, z, size) {
    let m = this.signs.get(key);
    if (!m) {
      m = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: M.glyphTexture(shape), color: '#fff0b0', depthWrite: false }),
      );
      m.userData.own = true;
      m.renderOrder = 5;
      this.game.add(m);
      this.signs.set(key, m);
    }
    m.position.set(x, y, z);
    m.scale.setScalar(size);
    m.userData.t = this.v.t;
    m.visible = true;
  }

  get titanName() {
    const T = this.w.s.titan;
    return T ? TITANS[T.id].name : '';
  }
  dispose() {
    this.titan?.dispose();
    this.titan = null;
    this.rivals?.dispose();
    this.rivals = null;
    this.little?.dispose();
    this.little = null;
  }
}
const tmpV = new THREE.Vector3();
