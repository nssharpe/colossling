// Villagers' faces. From up in the air two dots for eyes are plenty. Down among them you see brows, a mouth, blinking, and who they're
// looking at: that's only worked out for the few who are close, and nothing of it is drawn when nobody is.
import * as THREE from 'three';
import { clamp, damp, smoothstep } from '../util.js';
import { merge } from './models.js';
import { mood } from './mood.js';

const NEAR = 15, // from here in they have a whole face
  FAR = 70, // from here on, none at all: an eye would be smaller than a dot on your screen
  MOST = 26,
  EYE = 1.18; // how high up the eyes are
const ball = (x, y, z, sx, sy = sx, sz = sx, w = 7, h = 5) =>
  new THREE.SphereGeometry(1, w, h).scale(sx, sy, sz).translate(x, y, z);
const both = (f) => [f(1), f(-1)];

export class Faces {
  // inst: how the island makes a mesh that is drawn many times over.
  constructor(inst) {
    const dark = new THREE.MeshLambertMaterial({ color: '#221a20' }),
      arc = new THREE.TorusGeometry(0.058, 0.0105, 5, 10, 2.3);
    arc.rotateZ(-Math.PI / 2 - 1.15).translate(0, 0.041, 0); // a smile, its middle at nought
    this.eyes = inst(merge(both((s) => [ball(0.08 * s, 0, 0.195, 0.028), '#fff'])), 320, dark, false);
    this.glint = inst(
      merge(both((s) => [ball(0.08 * s + 0.008, 0.011, 0.222, 0.0075, 0.0075, 0.004, 5, 4), '#fff'])),
      MOST,
      (this.spark = new THREE.MeshBasicMaterial({ color: '#ffffff' })),
      false,
    );
    this.brow = inst(
      merge([[ball(0, 0, 0, 0.034, 0.0085, 0.011), '#fff']]),
      MOST * 2,
      new THREE.MeshLambertMaterial(),
      false,
    );
    this.lips = inst(merge([[arc, '#fff']]), MOST, new THREE.MeshLambertMaterial({ color: '#7a3038' }), false);
    this.gape = inst(
      merge([[ball(0, 0, 0, 0.034, 0.034, 0.012, 10, 7), '#fff']]),
      MOST,
      new THREE.MeshLambertMaterial({ color: '#6a2430' }),
      false,
    );
    // A laugh: flat on top, round underneath, which is what makes it a smile and not a shout.
    this.laugh = inst(
      merge([
        [new THREE.SphereGeometry(1, 12, 5, 0, 6.2832, Math.PI / 2, Math.PI / 2).scale(0.055, 0.058, 0.014), '#fff'],
      ]),
      MOST,
      new THREE.MeshLambertMaterial({ color: '#6a2430', side: THREE.DoubleSide }),
      false,
    );
    this.all = [this.eyes, this.glint, this.brow, this.lips, this.gape, this.laugh];
    this.seen = new Map();
    this.M = new THREE.Matrix4();
    this.L = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler();
    this.p = new THREE.Vector3();
    this.s = new THREE.Vector3();
  }
  begin(eye, dt, t, day = 1) {
    this.spark.color.setScalar(0.45 + 0.55 * day);
    Object.assign(this, { eye, dt, t, n: 0, k: 0, b: 0, l: 0, g: 0, h: 0 });
    if (this.seen.size > 60) this.seen.clear();
  }
  // How far somebody has their head turned, to look at `who` if they're close by.
  turn(f, still, who) {
    if (Math.hypot(f.x - this.eye.x, f.y - this.eye.y, f.z - this.eye.z) > NEAR) return 0;
    let o = this.seen.get(f.id);
    if (!o) this.seen.set(f.id, (o = { turn: 0, smile: 0, open: 0, brow: 0, lift: 0, lid: 1, look: 0, fresh: true }));
    let to = 0;
    if (still && who && Math.hypot(who.x - f.x, who.z - f.z) < 7) {
      const a = Math.atan2(who.x - f.x, who.z - f.z) - f.ry,
        q = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(q) < 2.1) to = clamp(q, -1.05, 1.05);
      o.look = damp(o.look, clamp(q - o.turn, -0.5, 0.5), 9, this.dt);
    } else o.look = damp(o.look, Math.sin(this.t * 0.5 + f.id) > 0.75 ? 0.35 : 0, 6, this.dt);
    return (o.turn = damp(o.turn, to, 6, this.dt));
  }
  part(mesh, n, x, y, z, rx, rz, sx, sy) {
    this.L.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx, 0, rz)), this.s.set(sx, sy, 1));
    mesh.setMatrixAt(n, this.L.premultiply(this.M));
  }
  // at: the matrix their head was drawn with.
  add(f, v, at, hair) {
    const d = Math.hypot(f.x - this.eye.x, f.y - this.eye.y, f.z - this.eye.z);
    if (d > FAR) return;
    this.M.copy(at);
    const o = d < NEAR && this.k < MOST && this.seen.get(f.id),
      blink = (this.t * 0.23 + f.id * 0.618) % 1 < 0.035 ? 0.1 : 1;
    if (!o) return this.part(this.eyes, this.n++, 0, EYE, 0, 0, 0, 1, blink);
    const m = mood(f, v);
    for (const q of ['smile', 'open', 'brow', 'lift', 'lid']) o[q] = o.fresh ? m[q] : damp(o[q], m[q], 8, this.dt);
    o.fresh = false;
    // The rest of the face comes in between NEAR and a little closer, so nobody's changes while you look.
    const k = smoothstep(NEAR, NEAR - 4, d),
      lid = Math.max(0.1, o.lid * blink),
      gx = o.look * 0.05;
    this.part(this.eyes, this.n++, gx, EYE, 0, 0, 0, 1 + 0.16 * k, (1 + 0.4 * k) * lid);
    const i = this.k++;
    this.part(this.glint, i, gx, EYE, 0, 0, 0, k, lid > 0.4 ? k : 0.001);
    for (const s of [1, -1]) {
      this.part(this.brow, this.b, 0.083 * s, EYE + 0.05 + 0.014 * o.lift, 0.199, 0, -s * o.brow * 0.5, k, k);
      this.brow.setColorAt(this.b++, hair);
    }
    const y = 1.083,
      shut = 1 - smoothstep(0.15, 0.4, o.open);
    if (shut > 0.01) {
      const c = Math.abs(o.smile);
      this.part(
        this.lips,
        this.l++,
        0,
        y,
        0.2,
        0.35,
        o.smile < 0 ? Math.PI : 0,
        k * shut,
        Math.max(0.18, c) * k * shut,
      );
    }
    if (o.open > 0.15 && o.smile > 0) this.part(this.laugh, this.h++, 0, y + 0.022, 0.196, 0.3, 0, k, k * o.open);
    else if (o.open > 0.15) this.part(this.gape, this.g++, 0, y - 0.006, 0.197, 0.35, 0, 0.7 * k, k * o.open);
  }
  end() {
    [this.n, this.k, this.b, this.l, this.g, this.h].forEach((n, i) => {
      const m = this.all[i];
      m.count = n;
      m.visible = n > 0;
      if (n) m.instanceMatrix.needsUpdate = true;
      if (n && m.instanceColor) m.instanceColor.needsUpdate = true;
    });
  }
}
