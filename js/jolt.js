// The weight of things. Whatever lands hard gives the camera a small knock, smaller the farther off it is. The knock is there only
// while the picture is drawn, so the hand stays exactly on what it points at. controls.calm turns it all off: it follows the computer's
// own “reduce motion” setting, and a switch in the game could set it too.
import { clamp } from './util.js';

// How hard each of these knocks, close by. A whole one turns the camera by less than a degree.
const HEFT = { explode: 0.85, bolt: 0.5, slam: 0.9, titanHit: 0.45, quake: 1 };
const SWING = 56, // how fast it springs back
  TURN = 0.016;

export class Jolt {
  constructor(controls) {
    this.controls = controls;
    this.a = [0, 0, 0];
    this.v = [0, 0, 0];
    this.shake = { t: 0, k: 0 };
    this.was = null;
    const less = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    controls.calm ??= !!less?.matches;
    less?.addEventListener?.('change', () => (controls.calm = less.matches));
  }
  // k: how hard, 0 to 1. far: how many steps away. Knocks don't pile up into something bigger than one whole one.
  hit(k, far = 0) {
    k /= 1 + (far / 58) ** 2;
    if (this.controls.calm || k < 0.02) return 0;
    const s = Math.random() < 0.5 ? -1 : 1,
      push = Math.min(1, k) * TURN * SWING;
    this.v[0] = clamp(this.v[0] - push, -TURN * SWING, TURN * SWING);
    this.v[1] = clamp(this.v[1] + s * push * 0.35, -push, push);
    this.v[2] = clamp(this.v[2] + s * push * 0.55, -push, push);
    return k;
  }
  // The ground goes on trembling for a while.
  rumble(k, secs, far = 0) {
    k /= 1 + (far / 70) ** 2;
    if (!this.controls.calm && k * secs > this.shake.k * this.shake.t) this.shake = { t: secs, k, of: secs };
  }
  // Something happened in the world (see World.fx). eye: where the camera is.
  fx(e, eye) {
    const far = Math.hypot(e.x - eye.x, e.y - eye.y, e.z - eye.z),
      heavy = e.hit ? clamp((e.hit - 9) / 38) * 0.6 : 0,
      k = e.kind === 'clash' ? 0.25 + 0.5 * e.k : HEFT[e.kind] || heavy;
    if (k) this.hit(k, far);
    if (e.kind === 'quake') this.rumble(0.55, 1.7, far);
  }
  update(dt) {
    const S = this.shake;
    if (S.t > 0 && dt > 0) {
      S.t -= dt;
      if (Math.random() < dt * 22) this.hit(S.k * clamp((S.t / S.of) * 1.5) * (0.5 + Math.random() * 0.5));
    }
    const n = Math.max(1, Math.ceil(dt / 0.006)),
      h = Math.min(dt, 0.1) / n;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < 3; i++) {
        this.v[i] += (-SWING * SWING * this.a[i] - 15 * this.v[i]) * h;
        this.a[i] += this.v[i] * h;
      }
  }
  // Around drawing the picture: first this, and afterward back to where the camera really is.
  on(camera) {
    const [x, y, z] = this.a;
    if (Math.abs(x) + Math.abs(y) + Math.abs(z) < 0.00012) return;
    this.was = (this.keep ||= camera.quaternion.clone()).copy(camera.quaternion);
    camera.rotateX(x);
    camera.rotateY(y);
    camera.rotateZ(z);
  }
  off(camera) {
    if (!this.was) return;
    camera.quaternion.copy(this.was);
    camera.updateMatrixWorld();
    this.was = null;
  }
}
