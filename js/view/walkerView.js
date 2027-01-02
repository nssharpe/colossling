// You, small: the same hand, standing on two of its fingers. The other fingers tuck in, and the thumb swings like an arm.
import * as THREE from 'three';
import { clamp, damp, lerp } from '../util.js';
import { HandView } from './handView.js';
import { glowTexture } from './creatureView.js';
import { FIT } from './finery.js';
import { Handwear } from './handwearView.js';

const SIZE = 0.74,
  v = new THREE.Vector3();
export class WalkerView {
  constructor(scene) {
    this.hand = new HandView();
    this.scene = scene;
    const g = (this.g = new THREE.Group());
    g.rotation.order = 'YXZ';
    this.hand.group.position.set(0, 0, 0);
    g.add(this.hand.group);
    this.hand.group.scale.setScalar(SIZE);
    this.hand.halo.visible = false;
    // Up there the hand is drawn over everything, since it's the pointer. Down here it's one more thing in the world, and can go behind a tree.
    g.traverse((o) => {
      if (o.isMesh) {
        o.renderOrder = 0;
        o.material.transparent = false;
        o.castShadow = true;
        o.receiveShadow = false;
      }
    });
    this.hand.mesh.onBeforeRender = () => {};
    this.wear = new Handwear(this.hand, false);
    this.air = 0;
    this.ph = 0;
    this.up = 0;
    this.wet = 0;
    this.sit = 0;
    this.run = 0;
    this.turn = 0;
    this.wave = 0;
    this.nod = 0;
    g.visible = false;
    scene.add(g);
    this.beads = [];
    const ball = new THREE.SphereGeometry(0.16, 12, 9),
      hue = ['#ff8a66', '#ffc857', '#9fd88a', '#5fd0e0', '#8fa8ff', '#d79bff', '#ff9fc4'];
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Group(),
        m = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: hue[i] })),
        s = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: glowTexture(),
            color: hue[i],
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        );
      s.scale.setScalar(1.5);
      b.add(m, s);
      b.visible = false;
      scene.add(b);
      this.beads.push(b);
    }
  }
  hello() {
    this.wave = 1.2;
  }
  // m: w.small. seat: where to sit when riding. k: 0 to 1, how far into being small you are.
  update(dt, m, { align, seat, k = 1, t, worn }) {
    const H = this.hand,
      b = H.b,
      g = this.g;
    g.visible = true;
    H.update(dt, { align, mode: 'open' });
    this.wear.set(worn);
    this.air = damp(this.air, m.glide || (m.up && m.vy < 0) ? 1 : m.up ? 0.6 : 0, 10, dt);
    this.wear.update(t, this.air);
    const go = m.move > 0.1 && !m.ride ? 1 : 0;
    this.up = damp(this.up, m.up && !m.ride ? 1 : 0, 14, dt);
    this.wet = damp(this.wet, m.wet ? 1 : 0, 6, dt);
    this.sit = damp(this.sit, m.ride ? 1 : 0, 9, dt);
    this.run = damp(this.run, go ? clamp((m.move - 3) / 5.5, 0.12, 1) : 0, 9, dt);
    this.wave = Math.max(0, this.wave - dt);
    this.nod = Math.max(0, this.nod - dt * 2);
    this.ph += dt * (m.wet ? 5 : 3.2 + m.move * 1.55) * (go || this.wet);
    const walk = clamp(this.run * 3),
      A = lerp(0.42, 0.78, this.run) * walk * (1 - this.up) * (1 - this.sit);
    const idle = Math.sin(t * 1.7) * 0.04,
      tapping = !go && !m.ride && Math.sin(t * 0.43) > 0.86 ? Math.max(0, Math.sin(t * 9)) * 0.35 : 0;
    ['f0', 'f1'].forEach((f, i) => {
      const s = Math.sin(this.ph + i * Math.PI),
        c = Math.cos(this.ph + i * Math.PI),
        lift = Math.max(0, c) * walk,
        long = i ? 0.22 : 0.05; // the middle finger is longer, so it stands a little bent
      let a = -s * A - 0.1 + idle * (i ? 1 : -1) - long * 0.9 - (i ? 0 : tapping),
        bend = 0.1 + long * 1.7 + lift * 0.95 * (1 - this.sit) + (i ? 0 : tapping * 1.6);
      a = lerp(a, i ? -0.75 : -0.35, this.up);
      bend = lerp(bend, i ? 1.35 : 1, this.up);
      a = lerp(a, -1.25 + i * 0.1, this.sit);
      bend = lerp(bend, 1.25 + Math.sin(t * 2.2 + i * 2) * 0.14, this.sit);
      a = lerp(a, s * 0.45, this.wet);
      bend = lerp(bend, 0.3, this.wet);
      b[f + 'a'].rotation.set(a, i ? -0.03 : 0.06, 0);
      b[f + 'b'].rotation.x = bend;
      b[f + 'c'].rotation.x = bend * 0.42;
    });
    for (const [f, k2] of [
      ['f2', 1],
      ['f3', 0.94],
    ]) {
      b[f + 'a'].rotation.set(1.42 * k2, 0, 0);
      b[f + 'b'].rotation.x = 1.6 * k2;
      b[f + 'c'].rotation.x = 1.1;
    }
    const arm = Math.sin(this.ph) * 0.35 * walk,
      hi = clamp(this.wave * 3);
    b.ta.rotation.set(lerp(0.1 - arm, -0.9, hi), lerp(-0.25, 0.5, hi), lerp(-0.5, 0.3 + Math.sin(t * 14) * 0.45, hi));
    b.tb.rotation.set(0.25, -0.35 * (1 - hi), 0);
    b.tc.rotation.y = -0.2;
    const lean = lerp(1.38 + this.run * 0.36, 0.34, this.wet) + this.nod * 0.5 - this.up * 0.12 - this.sit * 0.1;
    H.mesh.rotation.set(lean, 0, Math.sin(this.ph) * 0.06 * walk);
    const s = SIZE * lerp(3.2, 1, 1 - (1 - k) ** 3);
    H.group.scale.setScalar(s);
    this.turn = m.ry;
    g.rotation.set(0, m.ry, 0);
    g.position.set(m.x, m.y, m.z);
    H.group.position.set(0, 0, 0);
    // Stand on whichever fingertip is lowest. In the air, in the sea or on somebody's back, hang from the middle instead.
    g.updateMatrixWorld(true);
    let low = Infinity;
    for (const f of ['f0c', 'f1c'])
      low = Math.min(low, b[f].localToWorld(v.set(0, -0.03, 0.17 + this.wear.sole)).y - g.position.y);
    const stand = -low,
      sitting = 0.16,
      float = 0.52;
    H.group.position.y =
      lerp(lerp(stand, (sitting * s) / SIZE, this.sit), float, this.wet) -
      0.02 +
      (m.wet ? Math.sin(t * 2.4) * 0.07 : 0);
    g.scale.setScalar(m.ride && seat ? seat.k : 1);
    if (m.ride && seat) {
      g.position.copy(seat.p);
      g.quaternion.copy(seat.q);
    }
  }
  // Light doesn't show up against snow, but color does.
  showBeads(list, has, t, m, snowy) {
    this.beads.forEach((b, i) => {
      const o = list[i];
      b.visible = !!o && !has(i);
      if (!b.visible) return;
      const d = Math.hypot(o.x - m.x, o.z - m.z),
        s = clamp(1.25 - d / 34);
      b.visible = s > 0.03;
      b.position.set(o.x, o.y + 0.86 + Math.sin(t * 2.1 + i) * 0.1, o.z);
      b.scale.setScalar(s);
      b.children[1].material.blending = snowy ? THREE.NormalBlending : THREE.AdditiveBlending;
    });
  }
  hide() {
    this.g.visible = false;
    for (const b of this.beads) b.visible = false;
  }
}
// The top of a creature's head, wherever its head has got to.
const TALL = { shellcrown: 0.5, sunhat: 0.75, bobble: 1.5, toadcap: 1.15, lamphat: 1.15 }; // how far up a hat lifts you, next to how wide it is
export function crown(cv, out, hat) {
  const k = cv.mesh.skeleton.bones.indexOf(cv.b.head),
    F = FIT[cv.species];
  out.set(...F.hat);
  out.y += F.r * (TALL[hat] || 0);
  return out.applyMatrix4(cv.mesh.skeleton.boneInverses[k]).applyMatrix4(cv.b.head.matrixWorld);
}
