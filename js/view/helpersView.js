// Posset and Urk, drawn over the finished picture in a flat space measured in screen pixels, so they can sit in a corner,
// be picked up, and be flung clean off the screen.
import * as THREE from 'three';
import { clamp, damp, lerp } from '../util.js';
import { sculptSlowly, makeSkeleton, coatMaterial } from './sculpt.js';
import { glowTexture } from './creatureView.js';

const std = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...more }),
  mesh = (g, m, p, s) => {
    const o = new THREE.Mesh(g, m);
    if (p) o.position.set(...p);
    if (s) o.scale.set(...([s].flat().length === 3 ? s : [s, s, s]));
    return o;
  };
const ball = new THREE.SphereGeometry(1, 28, 20);
const skin = (joints, g, coat) => {
  const sk = makeSkeleton(joints),
    m = new THREE.SkinnedMesh(g, coat);
  m.add(sk.list[0]);
  m.bind(new THREE.Skeleton(sk.list));
  m.frustumCulled = false;
  return { m, b: sk.bones };
};

// The moon-snail's soft body, and its shell, which winds in on itself, each turn smaller and a little further out to the side.
const SNAIL = {
  blobs: (ix) => [
    { bone: ix.foot, tone: 1, a: [0, 0.07, 0.5], b: [0, 0.05, -0.85], r: 0.2, r2: 0.05 },
    { bone: ix.foot, tone: 0, a: [0, 0.2, 0.3], b: [0, 0.14, -0.6], r: 0.22, r2: 0.08 },
    { bone: ix.neck, tone: 0, a: [0, 0.2, 0.42], b: [0, 0.62, 0.62], r: 0.2, r2: 0.18 },
    { bone: ix.head, tone: 0, a: [0, 0.78, 0.68], r: [0.27, 0.23, 0.24] },
    { bone: ix.head, tone: 1, a: [0, 0.7, 0.8], r: [0.19, 0.13, 0.15] },
    ...[-1, 1].flatMap((s) => [
      {
        bone: ix[s < 0 ? 'l' : 'r'],
        tone: 0,
        a: [s * 0.12, 0.92, 0.66],
        b: [s * 0.2, 1.3, 0.72],
        r: 0.065,
        r2: 0.05,
        melt: 0.06,
      },
      { bone: ix.head, tone: 2, a: [s * 0.13, 0.62, 0.88], b: [s * 0.17, 0.55, 1.0], r: 0.045, r2: 0.03, melt: 0.04 },
    ]),
  ],
  joints: [
    ['foot', null, [0, 0, 0]],
    ['neck', 'foot', [0, 0.22, 0.42]],
    ['head', 'neck', [0, 0.68, 0.64]],
    ['l', 'head', [-0.12, 0.92, 0.66]],
    ['r', 'head', [0.12, 0.92, 0.66]],
  ],
  turns() {
    const turns = [];
    for (let i = 0; i < 64; i++) {
      const a = 0.2 - i * 0.29,
        k = 1.95 ** ((-i * 0.29) / 6.283),
        R = 0.4 * k;
      turns.push({
        tone: i % 9 < 5 ? 0 : 1,
        a: [-(1 - k) * 0.4, Math.sin(a) * R, Math.cos(a) * R],
        r: [0.3 * k + 0.03, 0.2 * k + 0.012, 0.2 * k + 0.012],
        melt: 0.012,
      });
    }
    return turns;
  },
};
// Nearly all the work of making the pair is this shell, so it's done a little at a time. Then `new HelpersView(parts)`.
export const sculptPair = async () => ({
  body: await sculptSlowly(SNAIL.blobs(makeSkeleton(SNAIL.joints).index), { cell: 0.035, melt: 0.11 }),
  shell: await sculptSlowly(SNAIL.turns(), { cell: 0.026, melt: 0.012, toneSharp: 26 }),
});

// A round moon-snail: soft teal body, two eyes on stalks, and a coiled shell that glows like a paper lamp.
function snail(parts) {
  const root = new THREE.Group(),
    coat = coatMaterial({ roughness: 0.42, scale: 2.2 }),
    u = coat.userData.u;
  u.uMain.value.set('#5fb7ae');
  u.uBelly.value.set('#cdeedd');
  u.uAccent.value.set('#2f7f86');
  const { m, b } = skin(SNAIL.joints, parts.body, coat);
  root.add(m);
  const shellCoat = coatMaterial({ roughness: 0.35, scale: 1.2 }),
    su = shellCoat.userData.u;
  su.uMain.value.set('#ffd9a0');
  su.uBelly.value.set('#f29c6b');
  su.uGlow.value.set('#ff9a3c');
  const shell = new THREE.Group();
  shell.add(new THREE.Mesh(parts.shell, shellCoat));
  shell.position.set(-0.05, 0.66, -0.24);
  shell.rotation.set(-0.15, 0.12, 0.1);
  shell.scale.setScalar(1.12);
  root.add(shell);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      color: '#ffb55c',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.3,
    }),
  );
  const eyes = [b.l, b.r].map((o, i) => {
    const e = new THREE.Group();
    e.position.set(i ? 0.09 : -0.09, 0.42, 0.07);
    e.add(
      mesh(ball, std('#fffaf0', { roughness: 0.2 }), null, 0.12),
      mesh(ball, std('#2a1c2c', { roughness: 0.1 }), [0, 0, 0.065], 0.072),
      mesh(ball, std('#ffffff', { emissive: '#ffffff' }), [0.03, 0.035, 0.128], 0.017),
    );
    o.add(e);
    return e;
  });
  const lidMat = coat,
    lids = eyes.map((e) => {
      const l = mesh(new THREE.SphereGeometry(0.13, 20, 12, 0, 6.3, 0, 1.6), std('#4aa39b'));
      l.rotation.x = -0.9;
      e.add(l);
      return l;
    });
  void lidMat;
  const mouth = mesh(new THREE.TorusGeometry(0.075, 0.017, 8, 18, Math.PI), std('#1f5159'), [0, 0.0, 0.235]);
  mouth.rotation.z = Math.PI;
  b.head.add(mouth);
  return { root, b, coat, shellCoat, shell, glow, eyes, lids, mouth, foot: 0.5 };
}
// A sea urchin: a plum-colored ball bristling with spines, one big sleepy eye and a crooked grin.
function urchin() {
  const root = new THREE.Group(),
    body = new THREE.Group();
  body.position.y = 0.62;
  root.add(body);
  const skinMat = std('#6b3f74', { roughness: 0.6 });
  body.add(mesh(ball, skinMat, null, [0.5, 0.46, 0.5]));
  // Spines everywhere but the face. Drawn as one batch and shaken a little in the shader.
  const g = new THREE.ConeGeometry(0.055, 0.62, 6, 3);
  g.translate(0, 0.31, 0);
  const mat = std('#ffffff', { roughness: 0.45 }),
    t = { value: 0 },
    jolt = { value: 0 };
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = t;
    s.uniforms.uJ = jolt;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uT, uJ; varying float vUp;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vUp = position.y / .62; float id = float(gl_InstanceID); transformed.x += sin(uT * 2.1 + id * 1.7) * .035 * vUp * vUp + sin(uT * 34. + id) * .05 * uJ * vUp; transformed.y *= 1. + .3 * uJ + .06 * sin(uT * 1.3 + id * 2.3);`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vUp;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(.36, .16, .4), vec3(1., .56, .46), smoothstep(.25, 1., vUp));',
      );
  };
  const dirs = [];
  for (let i = 0; i < 118; i++) {
    const y = 1 - (i + 0.5) / 59,
      r = Math.sqrt(1 - y * y),
      a = i * 2.39996,
      d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    if (d.y > -0.72 && !(d.z > 0.5 && Math.abs(d.x) < 0.66 && d.y < 0.62)) dirs.push(d);
  }
  const spines = new THREE.InstancedMesh(g, mat, dirs.length),
    M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0);
  spines.frustumCulled = false;
  dirs.forEach((d, i) => {
    Q.setFromUnitVectors(up, d);
    const k = 0.8 + ((i * 37) % 11) / 26;
    M.compose(d.clone().multiplyScalar(0.4), Q, new THREE.Vector3(1, k, 1));
    spines.setMatrixAt(i, M);
  });
  body.add(spines);
  const eye = new THREE.Group();
  eye.position.set(0, 0.1, 0.36);
  body.add(eye);
  eye.add(mesh(ball, std('#fff4dc', { roughness: 0.18 }), null, 0.245));
  const look = new THREE.Group();
  eye.add(look);
  look.add(
    mesh(ball, std('#e8a93a', { roughness: 0.2 }), [0, 0, 0.13], [0.135, 0.135, 0.12]),
    mesh(ball, std('#1c1018', { roughness: 0.08 }), [0, 0, 0.195], [0.075, 0.085, 0.06]),
    mesh(ball, std('#ffffff', { emissive: '#ffffff' }), [0.05, 0.06, 0.235], 0.022),
  );
  const lidTop = mesh(new THREE.SphereGeometry(0.262, 26, 14, 0, 6.3, 0, 1.55), std('#7d4b86', { roughness: 0.6 })),
    lidLow = lidTop.clone();
  eye.add(lidTop, lidLow);
  const grin = new THREE.Group();
  grin.position.set(0.02, -0.235, 0.405);
  body.add(grin);
  const lip = mesh(new THREE.TorusGeometry(0.15, 0.021, 8, 22, 2.3), std('#2c1430'));
  lip.rotation.z = Math.PI + 0.62;
  grin.add(lip, mesh(new THREE.ConeGeometry(0.036, 0.085, 5), std('#fff4dc'), [0.075, -0.085, 0.015]));
  for (const s of [-1, 1]) body.add(mesh(ball, skinMat, [s * 0.2, -0.47, 0.14], [0.12, 0.09, 0.16])); // stubby feet
  return { root, body, spines, t, jolt, eye, look, lidTop, lidLow, grin, foot: 0.12 };
}

export class HelpersView {
  constructor(parts) {
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(0, 1, 1, 0, -500, 500);
    const sun = new THREE.DirectionalLight('#fff1d6', 2.6),
      rim = new THREE.DirectionalLight('#a9dcff', 1.5);
    sun.position.set(2, 5, 7);
    rim.position.set(-4, 3, -4);
    this.scene.add(new THREE.HemisphereLight('#eaf6ff', '#8f7c66', 1.7), sun, rim);
    const S = snail(parts),
      U = urchin();
    this.p = { ...S, x: 60, y: 40, px: 60, face: 0.95, blink: 2, talk: 0, hop: 0, spin: 0, look: [0, 0] };
    this.u = { ...U, x: 150, y: 40, px: 150, face: -0.35, blink: 3, talk: 0, hop: 0, spin: 0, look: [0, 0] };
    for (const k of ['p', 'u']) this.scene.add(this[k].root);
    this.p.glow.renderOrder = -1;
    this.scene.add(this.p.glow);
    this.time = 0;
  }
  // at: { p: {x, y, size, talk, spin, held, mood}, u: {...} } in pixels from the bottom left. look: where the pointer is.
  render(renderer, dt, at, look, { align = 0, night = 0 } = {}) {
    this.time += dt;
    night = this.dark = damp(this.dark || 0, night ? 1 : 0, 1.5, dt);
    const t = this.time,
      W = innerWidth,
      H = innerHeight;
    if (this.W !== W || this.H !== H) {
      Object.assign(this, { W, H });
      Object.assign(this.cam, { left: 0, right: W, top: H, bottom: 0 });
      this.cam.updateProjectionMatrix();
    }
    for (const k of ['p', 'u']) {
      const h = this[k],
        a = at[k],
        s = a.size;
      h.root.visible = a.x > -s * 2 && a.x < W + s * 2 && a.y > -s * 3 && a.y < H + s * 3;
      if (h.glow) h.glow.visible = h.root.visible;
      if (!h.root.visible) continue;
      h.talk = damp(h.talk, a.talk ? 1 : 0, 9, dt);
      h.blink -= dt;
      if (h.blink < -0.13) h.blink = 1.6 + ((t * 7.3) % 3);
      const shut = h.blink < 0 || a.spin ? 1 : 0,
        beat = Math.abs(Math.sin(t * 9 + (k === 'u' ? 1 : 0))) * h.talk,
        lx = clamp((look.x - a.x) / 420, -1, 1),
        ly = clamp((H - look.y - a.y) / 420, -1, 1);
      h.look[0] = damp(h.look[0], lx, 6, dt);
      h.look[1] = damp(h.look[1], ly, 6, dt);
      h.root.position.set(a.x, a.y + beat * 3, 0);
      h.root.scale.set(s, s * (1 + beat * 0.05 + Math.sin(t * 2.2) * 0.008), s);
      h.root.rotation.set(0.2, h.face + h.look[0] * 0.35, a.roll || 0);
      if (k === 'p') {
        const { b } = h;
        b.neck.rotation.x = -0.06 + Math.sin(t * 1.5) * 0.035 - h.look[1] * 0.16;
        b.head.rotation.set(
          Math.sin(t * 9) * 0.06 * h.talk - h.look[1] * 0.12,
          h.look[0] * 0.3 - h.face * 0.55,
          Math.sin(t * 1.1) * 0.05,
        );
        [b.l, b.r].forEach((o, i) => {
          o.rotation.set(
            Math.sin(t * 2.3 + i) * 0.06 + (a.mood === 'sad' ? 0.55 : 0),
            0,
            (i ? -1 : 1) * (0.02 + Math.sin(t * 1.9 + i * 2) * 0.07),
          );
        });
        h.lids.forEach((l) => {
          l.rotation.x = lerp(-1.15, 0.55, shut);
        });
        h.mouth.scale.setScalar(1 + beat * 0.7);
        h.coat.userData.u.uTime.value = t;
        const lamp = 0.18 + 0.05 * Math.sin(t * 2.6) + 0.3 * night + 0.25 * h.talk;
        h.shellCoat.userData.u.uFlash.value = lamp;
        h.glow.material.opacity = 0.1 + lamp * 0.6;
        h.shell.getWorldPosition(h.glow.position);
        h.glow.position.z = -200;
        h.glow.scale.setScalar(s * 2.5);
      } else {
        h.t.value = t;
        h.jolt.value = damp(h.jolt.value, a.held || a.spin ? 1 : h.talk * 0.35, 8, dt);
        h.body.rotation.z = Math.sin(t * 1.4) * 0.05 + Math.sin(t * 9) * 0.05 * h.talk;
        h.body.rotation.y = 0.2;
        h.look;
        h.eye.children[1].rotation.set(-h.look[1] * 0.45, h.look[0] * 0.5, 0);
        const wide = a.held || a.spin ? 1 : 0,
          open = shut && !wide ? 0 : 0.55 + 0.25 * h.talk + 0.45 * wide;
        h.lidTop.rotation.x = lerp(0.75, -1.75, open);
        h.lidLow.rotation.x = lerp(2.7, 4.9, open);
        h.grin.scale.set(1, 1 + beat * 0.8, 1);
        h.grin.rotation.z = -0.12 + align * 0.1;
      }
    }
    const was = renderer.autoClear,
      sh = renderer.shadowMap.autoUpdate;
    renderer.autoClear = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.cam);
    renderer.autoClear = was;
    renderer.shadowMap.autoUpdate = sh;
  }
}
