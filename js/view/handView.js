// You. A jointed hand made of pale sea-stone that turns golden or clawed with your own alignment.
import * as THREE from 'three';
import { clamp, damp, lerp } from '../util.js';
import { sculpt, makeSkeleton, coatMaterial } from './sculpt.js';
import { glowTexture, fuse } from './creatureView.js';

const LOOK = {
  evil: { main: '#2c2029', belly: '#4a2a2c', accent: '#1a1218', glow: '#ff4a1c' },
  mid: { main: '#e8b88c', belly: '#f6dcb8', accent: '#d2926a', glow: '#fff0c4' },
  good: { main: '#ffe9bf', belly: '#ffd2ae', accent: '#ffc24d', glow: '#fff0b0' },
};
const FINGERS = [
  ['f0', 0.31, 0.3, 0.27, 0.24, 0.098],
  ['f1', 0.105, 0.36, 0.33, 0.29, 0.105],
  ['f2', -0.1, 0.35, 0.31, 0.27, 0.102],
  ['f3', -0.29, 0.27, 0.24, 0.2, 0.088],
];
const joints = [
  ['wrist', null, [0, 0, -0.4]],
  ['palm', 'wrist', [0, 0, -0.1]],
];
for (const [n, x, z, l1, l2] of FINGERS)
  joints.push(
    [n + 'a', 'palm', [x, 0.02, z]],
    [n + 'b', n + 'a', [x * 1.12, 0.02, z + l1]],
    [n + 'c', n + 'b', [x * 1.18, 0.02, z + l1 + l2]],
  );
joints.push(['ta', 'palm', [0.32, -0.02, -0.14]], ['tb', 'ta', [0.56, -0.04, 0.1]], ['tc', 'tb', [0.68, -0.05, 0.32]]);
let geo = null;

export class HandView {
  constructor() {
    this.group = new THREE.Group();
    this.group.rotation.order = 'YXZ';
    const sk = makeSkeleton(joints);
    this.b = sk.bones;
    const ix = sk.index;
    if (!geo) {
      const q = [
        { bone: ix.palm, tone: 0, a: [0, 0.03, 0.05], r: [0.42, 0.16, 0.4] },
        { bone: ix.palm, tone: 1, a: [0, -0.07, 0.06], r: [0.34, 0.11, 0.33] },
        { bone: ix.wrist, tone: 0, a: [0, 0.03, -0.25], b: [0, 0.05, -0.85], r: 0.25, r2: 0.19 },
        { bone: ix.ta, tone: 0, a: [0.24, -0.02, -0.12], b: [0.55, -0.04, 0.1], r: 0.17, r2: 0.115 },
        { bone: ix.tb, tone: 0, a: [0.56, -0.04, 0.1], b: [0.67, -0.05, 0.3], r: 0.11, r2: 0.1 },
        { bone: ix.tc, tone: 2, a: [0.68, -0.05, 0.32], b: [0.72, -0.06, 0.42], r: 0.1, r2: 0.075 },
      ];
      for (const [n, x, z, l1, l2, r] of FINGERS)
        q.push(
          {
            bone: ix[n + 'a'],
            tone: 0,
            a: [x, 0.02, z - 0.06],
            b: [x * 1.12, 0.02, z + l1],
            r: r * 1.12,
            r2: r,
            melt: 0.05,
          },
          {
            bone: ix[n + 'b'],
            tone: 0,
            a: [x * 1.12, 0.02, z + l1],
            b: [x * 1.18, 0.02, z + l1 + l2 * 0.95],
            r,
            r2: r * 0.9,
            melt: 0.05,
          },
          {
            bone: ix[n + 'c'],
            tone: 2,
            a: [x * 1.18, 0.02, z + l1 + l2],
            b: [x * 1.2, 0.01, z + l1 + l2 + 0.13],
            r: r * 0.9,
            r2: r * 0.7,
            melt: 0.05,
          },
        );
      geo = sculpt(q, { cell: 0.034, melt: 0.09, boneSharp: 24, toneSharp: 34 });
    }
    this.coat = coatMaterial({ roughness: 0.55, scale: 1.7 });
    this.mesh = new THREE.SkinnedMesh(geo, this.coat);
    this.mesh.add(sk.bones.wrist);
    this.mesh.bind(new THREE.Skeleton(sk.list));
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.group.add(this.mesh);
    const gold = new THREE.MeshStandardMaterial({ color: '#e8b64c', metalness: 0.55, roughness: 0.35 });
    this.gold = gold;
    // A cord of little shells at the wrist hides where the hand ends.
    const cuff = new THREE.Group();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283,
        s = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.17, 7), gold);
      s.position.set(Math.cos(a) * 0.23, 0.05 + Math.sin(a) * 0.23, -0.44);
      s.rotation.set(-Math.PI / 2 + 0.3, 0, 0);
      cuff.add(s);
    }
    this.b.wrist.add(fuse(cuff));
    this.claws = [];
    for (const [n, x, z, l1, l2, r] of [...FINGERS, null].map((f) => f || ['t'])) {
      const g = new THREE.ConeGeometry(0.07, 0.3, 7);
      g.rotateX(Math.PI / 2);
      g.translate(0, 0.02, 0.2);
      const c = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#0f0b0f', roughness: 0.3 }));
      this.b[n === 't' ? 'tc' : n + 'c'].add(c);
      if (n === 't') c.rotation.y = 0.4;
      this.claws.push(c);
      void x;
      void z;
      void l1;
      void l2;
      void r;
    }
    this.halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0,
      }),
    );
    this.halo.position.set(0, -0.25, 0.35);
    this.halo.scale.setScalar(1.7);
    this.group.add(this.halo);
    // The hand is the pointer, so nothing may hide it: it's drawn last, over a clean slate.
    this.group.traverse((o) => {
      if (!o.isMesh) return;
      o.renderOrder = 60;
      o.material.transparent = true;
    });
    this.halo.renderOrder = 70;
    this.mesh.renderOrder = 50;
    this.mesh.onBeforeRender = (r) => r.clearDepth();
    this.curl = 0.2;
    this.point = 0;
    this.spread = 0;
    this.a = 0;
    this.t = 0;
  }
  // Where the middle of the palm is, measured from the hand's own position. Call after update().
  palm(v) {
    return v
      .set(0.03, -0.04, 0.17)
      .applyEuler(this.mesh.rotation)
      .multiplyScalar(this.group.scale.x)
      .applyEuler(this.group.rotation);
  }
  // And where the tip of the pointing finger is, for small work.
  tip(v) {
    this.group.updateMatrixWorld(true);
    return this.b.f0c.localToWorld(v.set(0, -0.02, 0.15)).sub(this.group.position);
  }
  // mode: 'open' | 'ready' | 'grip' | 'stroke' | 'point' | 'cast'
  update(dt, { align, mode, charge, tilt = 0, swing = 0 }) {
    this.t += dt;
    this.a = damp(this.a, align, 1.5, dt);
    const a = this.a,
      e = clamp(-a),
      g = clamp(a),
      u = this.coat.userData.u,
      side = a < 0 ? LOOK.evil : LOOK.good,
      k = Math.abs(a) ** 0.8;
    for (const [name, key] of [
      ['uMain', 'main'],
      ['uBelly', 'belly'],
      ['uAccent', 'accent'],
    ])
      u[name].value.set(LOOK.mid[key]).lerp(tmp.set(side[key]), k);
    u.uGlow.value.set(side.glow);
    u.uGood.value = g;
    u.uEvil.value = e;
    u.uTime.value = this.t;
    u.uFlash.value = damp(u.uFlash.value, charge ? 0.35 : 0, 6, dt);
    this.gold.color.set('#e8b64c').lerp(tmp.set('#51202a'), e);
    this.claws.forEach((c) => {
      const s = clamp((e - 0.1) / 0.7);
      c.visible = s > 0.02;
      c.scale.setScalar(Math.max(0.01, s));
    });
    const want = { open: 0.16, ready: 0.42, grip: 1.12, stroke: 0.07, point: 1.25, cast: 0.3 }[mode];
    this.curl = damp(this.curl, want + e * 0.14, 16, dt);
    this.point = damp(this.point, mode === 'point' ? 1 : 0, 14, dt);
    this.spread = damp(this.spread, mode === 'cast' || mode === 'open' ? 1 : 0.3, 10, dt);
    FINGERS.forEach(([n, x], i) => {
      const c = lerp(this.curl, 0.05, i === 0 ? this.point : 0) + Math.sin(this.t * 1.3 + i * 0.7) * 0.035;
      this.b[n + 'a'].rotation.set(c * 0.9, x * 0.5 * this.spread, 0);
      this.b[n + 'b'].rotation.x = c * 1.15;
      this.b[n + 'c'].rotation.x = c * 0.8;
    });
    this.b.ta.rotation.set(this.curl * 0.55, -this.curl * 0.35, -this.curl * 0.3);
    this.b.tb.rotation.set(this.curl * 0.4, -this.curl * 0.6, 0);
    this.b.tc.rotation.y = -this.curl * 0.3;
    this.mesh.rotation.set(
      damp(this.mesh.rotation.x, 0.22 + tilt, 12, dt),
      0,
      damp(this.mesh.rotation.z, clamp(swing, -0.5, 0.5), 9, dt),
    );
    this.halo.material.color.set(
      {
        bounty: '#ffc24d',
        rain: '#6fc4ff',
        mend: '#8dffa8',
        grove: '#a6e05c',
        fireball: '#ff6a2a',
        lightning: '#c3b3ff',
        ward: '#8fe3ff',
        gust: '#e4f2ea',
        lantern: '#ffd27a',
        frost: '#bfeaff',
        bubble: '#ffc6f0',
        slumber: '#a99aff',
        mighty: '#ffb03a',
        quake: '#d0a070',
        flock: '#fff2dc',
        echo: '#b79aff',
        dawn: '#ff9d6a',
        skyfall: '#dfe8ff',
      }[charge] || '#fff',
    );
    this.halo.material.opacity = damp(
      this.halo.material.opacity,
      charge ? 0.75 + 0.2 * Math.sin(this.t * 7) : 0,
      9,
      dt,
    );
  }
}
const tmp = new THREE.Color();
