// A grown one's yard: its home, what it does for a living, the three things it has left behind, and the shelf of things it has
// brought back. All of that is one mesh, put together again only when something about it changes, and lying along the ground it's on.
// The woollops in it aren't the island's own, and nothing that happens to them counts.
import * as THREE from 'three';
import { merge, woollopGeometry } from './models.js';
import { HOME, FLOCK, trade, leftThing, shelfOf } from './kinThings.js';
import { PLOT, ROOM, inYard, jobOf, moodOf, sizeOf, stageOf } from '../sim/kin.js';
import { clamp, damp, dist2, makeRng, smoothstep } from '../util.js';

const C = (c) => new THREE.Color(c),
  TURF = {
    1: ['#7da85c', '#97ba6c'],
    0: ['#9a8a5c', '#a9a468'],
    '-1': ['#5b4a48', '#77625a'],
  },
  RAIN = C('#a9dcff');

const tools = (size) => clamp(0.9 + 0.13 * size, 1, 1.4),
  roomy = (size) => 0.95 + 0.34 * size,
  porch = (k) => [PLOT.home[0], PLOT.home[1] - (k - 1) * 1.4];
// Everything in one list, each thing on its own spot. Spots are from the middle of the yard, front toward +z.
export function yardParts(K, stage, grownTo) {
  const mood = moodOf(K),
    job = jobOf(K),
    parts = [],
    set = (list, [x, z], ry = 0, k = 1) => {
      for (const [g, ...c] of list) {
        if (k !== 1) g.scale(k, k, k);
        if (ry) g.rotateY(ry);
        parts.push([g.translate(x, 0, z), ...c]);
      }
    };
  // It has to be able to get at least most of itself indoors.
  const k = roomy(grownTo);
  set(HOME(stage, mood), porch(k), 0, k);
  // The tools of its trade get bigger with it, about the spot where it stands.
  const [wx, wz] = PLOT.work,
    q = tools(grownTo);
  for (const p of trade(job, mood, stage))
    parts.push(p.edge ? p : [p[0].translate(-wx, 0, -wz).scale(q, q, q).translate(wx, 0, wz), ...p.slice(1)]);
  (K.done || []).forEach(([id, side], i) => set(leftThing(id, side), PLOT.left[i], -0.35 * (1 - i), 1.25));
  set(shelfOf(K.got || []), PLOT.shelf, -0.2, 1.3);
  return parts;
}
export const yardKey = (s, K) =>
  JSON.stringify([K.yard, stageOf(s, K), moodOf(K), jobOf(K), K.done || [], K.got || [], Math.round(sizeOf(s, K) * 2)]);

export class KinView {
  constructor(x, w) {
    this.x = x;
    this.v = x.v;
    this.w = w;
    this.group = new THREE.Group();
    x.group.add(this.group);
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.turfMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.key = null;
    this.look = 0;
    this.flock = [];
    const K = this.who;
    if (K) this.build(K);
  }
  // The body that lives here is made by the sim a moment after the island opens, and its yard is chosen then.
  get who() {
    const K = this.w.s.little?.kin?.find((k) => k.isle === this.w.s.isle);
    return K?.yard ? K : null;
  }
  clear() {
    for (const m of [this.yard, this.turf])
      if (m) {
        m.removeFromParent();
        m.geometry.dispose();
      }
    this.yard = this.turf = null;
  }
  build(K) {
    const w = this.w,
      s = w.s,
      [X, Z] = K.yard,
      base = w.h(X, Z),
      c = Math.cos(K.yard[2]),
      n = Math.sin(K.yard[2]),
      ground = (x, z) => Math.max(-0.2, w.h(X + x * c + z * n, Z - x * n + z * c)) - base;
    this.clear();
    this.key = yardKey(s, K);
    const g = merge(yardParts(K, stageOf(s, K), sizeOf(s, K))),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + ground(p.getX(i), p.getZ(i)));
    g.computeBoundingSphere();
    this.yard = new THREE.Mesh(g, this.mat);
    this.yard.castShadow = this.yard.receiveShadow = true;
    this.turf = new THREE.Mesh(this.turfOf(K, ground), this.turfMat);
    this.turf.receiveShadow = true;
    this.turf.renderOrder = 0.4;
    for (const m of [this.yard, this.turf]) {
      m.position.set(X, base, Z);
      m.rotation.y = K.yard[2];
      this.group.add(m);
    }
    const [mood, spots] = FLOCK[jobOf(K) + moodOf(K)] || [0, []];
    this.feel = mood;
    const q = tools(sizeOf(s, K)),
      [wx, wz] = PLOT.work;
    this.flock = spots.slice(0, 1 + stageOf(s, K)).map(([x, z], i) => ({
      ...inYard(K, [wx + (x - wx) * q, wz + (z - wz) * q]),
      ry: i * 1.9,
      y: 0,
      v: 0,
      t: i * 0.7,
    }));
    const k = roomy(sizeOf(s, K)),
      [hx, hz] = porch(k),
      top = { 1: [1, 3.6, -0.7], 0: [-1.1, 4.2, -0.3] }[moodOf(K)];
    this.chimney =
      stageOf(s, K) === 3 && top
        ? {
            ...inYard(K, [hx + top[0] * k, hz + top[2] * k]),
            y: base + ground(hx + top[0] * k, hz + top[2] * k) + top[1] * k,
          }
        : null;
    const cloud = (K.done || []).findIndex(([id, side]) => id === 'cloud' && side > 0);
    this.cloud = cloud < 0 ? null : inYard(K, PLOT.left[cloud]);
    const lamp = (K.done || []).findIndex(([id, side]) => id === 'sun' && side > 0);
    this.lamp = lamp < 0 ? null : inYard(K, PLOT.left[lamp]);
  }
  // Ground that's been walked on, or looked after, fading out at the edges.
  turfOf(K, ground) {
    const R = 9,
      A = 40,
      P = [],
      col = [],
      I = [],
      r = makeRng(Math.round(K.yard[0] * 10) + 7),
      [a, b] = TURF[jobOf(K) === 'garden' && moodOf(K) >= 0 ? 1 : moodOf(K) < 0 ? -1 : 0].map(C),
      wob = [...Array(A)].map(() => 0.9 + r() * 0.16);
    for (let i = 0; i <= R; i++)
      for (let j = 0; j < A; j++) {
        const u = i / R,
          q = u * (ROOM + 0.8) * (1 + (wob[j] - 1) * u),
          x = Math.cos((j / A) * 6.2832) * q,
          z = Math.sin((j / A) * 6.2832) * q,
          t = r();
        P.push(x, ground(x, z) + 0.05, z);
        col.push(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t, 0.86 * smoothstep(1, 0.72, u));
        if (i < R) {
          const n = i * A + j,
            m = i * A + ((j + 1) % A);
          I.push(n, m, n + A, m, m + A, n + A);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    g.setIndex(I);
    g.computeVertexNormals();
    return g;
  }
  update(dt, t) {
    const w = this.w,
      K = this.who,
      fx = this.v.fx;
    if (!K) return this.key && ((this.key = null), this.clear());
    if ((this.look -= dt) < 0) {
      this.look = 0.5;
      if (yardKey(w.s, K) !== this.key) this.build(K);
    }
    const b = w.little?.kin?.b,
      X = this.x,
      p = this.v.camera.position,
      far = Math.hypot(K.yard[0] - p.x, K.yard[1] - p.z);
    if (far > 150) return;
    const B = this.flock.length && X.bunch('kinWool', woollopGeometry, 6, X.plain, true);
    for (const o of this.flock) {
      // Worried ones shuffle about, and go very small when it comes near. Happy ones hop.
      const near = b ? dist2(b.x, b.z, o.x, o.z) < 3 + b.size * 2 : false,
        loud = near && (b.anim === 'roar' || b.anim === 'smash' || b.anim === 'strut');
      o.t -= dt;
      if (o.t < 0) {
        o.t = this.feel < 0 ? 0.6 + Math.random() * 1.2 : 1.4 + Math.random() * 3;
        o.turn =
          b && (near || Math.random() < 0.5) ? Math.atan2(b.x - o.x, b.z - o.z) : o.ry + (Math.random() - 0.5) * 2;
        if (this.feel > 0 ? Math.random() < 0.6 : loud) o.v = 3.4;
      }
      o.v -= 12 * dt;
      o.y = Math.max(0, o.y + o.v * dt);
      if (o.y <= 0) o.v = Math.max(0, o.v);
      o.ry += Math.atan2(Math.sin((o.turn ?? 0) - o.ry), Math.cos((o.turn ?? 0) - o.ry)) * Math.min(1, dt * 4);
      o.low = damp(o.low || 0, this.feel < 0 && near ? 1 : 0, 7, dt);
      const shake = o.low * Math.sin(t * 38 + o.x) * 0.04;
      X.put(
        B,
        o.x + shake,
        Math.max(0, w.h(o.x, o.z)) + o.y,
        o.z,
        o.ry,
        1.15 * (1 + 0.12 * o.low),
        1.15 * (1 - 0.3 * o.low),
        1.15,
      );
      this.v.shade.add(w, o.x, o.z, 0.9, 0.4);
    }
    if (far > 70) return;
    if (this.cloud && Math.random() < dt * 26) {
      const a = Math.random() * 6.28,
        d = Math.sqrt(Math.random()) * 0.75,
        y = w.h(this.cloud.x, this.cloud.z);
      fx.solid.add({
        x: this.cloud.x + Math.cos(a) * d,
        y: y + 3.2,
        z: this.cloud.z + Math.sin(a) * d,
        vy: -5,
        size: 0.14,
        life: 1,
        streak: 1,
        c: RAIN,
        a: 0.8,
        floor: y,
      });
    }
    if (this.lamp)
      this.v.glows.add(w, this.lamp.x, this.lamp.z, 5, (w.night ? 0.5 : 0.12) * (0.94 + 0.06 * Math.sin(t * 5)), {
        id: 'kinlamp',
      });
    if (this.chimney && Math.random() < dt * 2.4)
      fx.solid.add({
        x: this.chimney.x,
        y: this.chimney.y,
        z: this.chimney.z,
        vx: 0.3,
        vy: 1.1,
        vz: 0.1,
        size: 0.5,
        grow: 0.6,
        life: 2.6,
        c: SMOKE,
        a: 0.4,
      });
  }
  dispose() {
    this.clear();
    this.mat.dispose();
    this.turfMat.dispose();
    this.group.removeFromParent();
  }
}
const SMOKE = C('#e6dfe4');
