// The little one, its egg, the nest your creature builds for it, a grown one that lives here, and everything its tricks leave about.
// It borrows the shapes the game already has for your creature, throws no shadow of its own beyond a soft patch on the ground,
// and isn't drawn at all when it's off the screen or too far away to see.
import * as THREE from 'three';
import { merge } from './models.js';
import { at, ball, lathe, lump, tube } from './scenery.js';
import { CreatureView } from './creatureView.js';
import { KinView } from './kinView.js';
import { reveal } from './rivalView.js';
import { eggColors } from './island.js';
import { clamp, damp, makeRng, smoothstep } from '../util.js';
import { kid, nest, inside, soon, pockets, STICKS } from '../sim/little.js';
import { TINTS } from '../sim/play.js';
import { visiting } from '../sim/kin.js';

const C = (c) => new THREE.Color(c),
  PER = 7, // twigs to a stick, once it's been sat on
  kept = {},
  keep = (k, make) => (kept[k] ||= make());

// ---- shapes -----------------------------------------------------------------------------------------
// A good one: a bit bent, with a side branch and two leaves that haven't noticed yet.
const wood = () => [
    [
      tube(
        [
          [-1, 0, 0],
          [-0.45, 0.07, 0.04],
          [0.2, -0.03, -0.03],
          [1, 0.06, 0.05],
        ],
        0.062,
        9,
        6,
      ),
      '#8a6242',
    ],
    [
      tube(
        [
          [0.2, 0, 0],
          [0.44, 0.2, 0.1],
          [0.6, 0.42, 0.13],
        ],
        0.036,
        5,
        5,
      ),
      '#9b7250',
    ],
    [at(ball(6, 4), 0.69, 0.5, 0.15, 0.17, 0.05, 0.1, 0, 0, 0.7), '#7fae48'],
    [at(ball(6, 4), 0.5, 0.55, 0.14, 0.14, 0.045, 0.09, 0, 0, 2), '#98c25a'],
  ],
  stick = () => merge(wood());
const twig = () =>
  merge([
    [
      tube(
        [
          [-0.62, 0, 0],
          [-0.1, 0.05, 0.05],
          [0.62, 0, 0],
        ],
        0.055,
        6,
        5,
      ),
      '#ffffff',
    ],
  ]);
const lining = () => {
  const r = makeRng(5),
    p = [
      [
        lump(
          lathe(
            [
              [0.01, 0.16],
              [0.55, 0.2],
              [0.95, 0.42],
              [1.06, 0.36],
              [1, 0],
            ],
            16,
          ),
          0.1,
          3,
        ),
        '#7d8f4a',
        '#c3cf86',
      ],
    ];
  for (let i = 0; i < 12; i++) {
    const a = r() * 6.28,
      d = 0.5 + r() * 0.45;
    p.push([
      at(ball(5, 3), Math.cos(a) * d, 0.28 + d * 0.16, Math.sin(a) * d, 0.2, 0.03, 0.07, 0, r() * 6.28, 0.2),
      r() < 0.5 ? '#fff6e2' : '#f1ddba',
    ]);
  }
  return merge(p);
};
const SHELL = [...Array(13)].map((_, i) => {
  const a = (i / 12) * Math.PI;
  return [Math.max(0.001, Math.sin(a) * 0.66 * (1 + 0.15 * Math.cos(a))), 0.86 - Math.cos(a) * 0.86];
});
// A shell in its own kind's colors, with its parent's color dabbed on.
const egg = (base, spot, dab) => {
  const r = makeRng(11),
    p = [[lathe(SHELL, 20), base]];
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4,
      u = 0.12 + (i / 15) * 0.78,
      y = 0.86 - Math.cos(u * Math.PI) * 0.86,
      q = Math.sin(u * Math.PI) * 0.66 * (1 + 0.15 * Math.cos(u * Math.PI)),
      k = 0.08 + r() * 0.1,
      s = at(ball(7, 4), 0, 0, 0, k, k, 0.025);
    s.rotateX((u - 0.5) * 2.2);
    s.rotateY(Math.PI / 2 - a);
    p.push([s.translate(Math.cos(a) * q, y, Math.sin(a) * q), i % 3 ? spot : dab]);
  }
  return merge(p);
};
const crack = () => {
  const pts = [...Array(17)].map((_, i) => {
    const a = (i / 16) * 4.4,
      y = 1.02 + (i % 2 ? 0.12 : -0.08),
      q = Math.sin(Math.acos(clamp(1 - y / 0.86, -1, 1))) * 0.665 * (1 + 0.15 * (1 - y / 0.86));
    return [Math.cos(a) * q, y, Math.sin(a) * q];
  });
  return merge([[tube(pts, 0.022, 48, 4), '#3a2620']]);
};
const puff = () =>
  merge([
    [at(ball(9, 6), 0, 0, 0, 0.62, 0.34, 0.5), '#8fa9c0', '#dbe8f2'],
    [at(ball(8, 6), 0.42, 0.08, 0.06, 0.36, 0.26, 0.33), '#8fa9c0', '#dbe8f2'],
    [at(ball(8, 6), -0.4, 0.04, -0.04, 0.38, 0.24, 0.34), '#8fa9c0', '#dbe8f2'],
    [at(ball(8, 6), 0.06, 0.24, 0, 0.36, 0.28, 0.34), '#a9bfd2', '#f2f8fc'],
  ]);
const puddle = () => merge([[lump(at(ball(14, 6), 0, 0.02, 0, 1, 0.035, 0.8), 0.07, 4), '#4f9fd0', '#9ad6f2']]);
const scorch = () => merge([[lump(at(ball(12, 5), 0, 0.015, 0, 1, 0.03, 0.9), 0.1, 8), '#2a2220', '#453834']]);
// It has been stood on.
const flower = () => {
  const p = [
    [
      tube(
        [
          [0, 0, 0],
          [0.02, 0.2, 0.02],
          [0.16, 0.36, 0.05],
          [0.34, 0.33, 0.08],
        ],
        0.03,
        7,
        5,
      ),
      '#5f8f4a',
    ],
    [at(ball(7, 5), 0.42, 0.28, 0.09, 0.1, 0.1, 0.1), '#ffd24a'],
    [at(ball(6, 3), -0.08, 0.06, 0.06, 0.2, 0.03, 0.09, 0, 0.6, 0.3), '#7fae48'],
  ];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047;
    p.push([
      at(
        ball(6, 4),
        0.44 + Math.cos(a) * 0.05,
        0.28 + Math.cos(a) * 0.18 - (i === 3 ? 0.06 : 0),
        0.09 + Math.sin(a) * 0.18,
        0.04,
        0.11,
        0.08,
        a,
      ),
      '#ff9ec4',
      '#ffe0ec',
    ]);
  }
  return merge(p);
};
const pebble = () => merge([[lump(at(ball(7, 5), 0, 0, 0, 0.5, 0.4, 0.45), 0.12, 2), '#8d8a94', '#cfc9cb']]);
const berry = () =>
  merge([
    [at(ball(8, 6), 0, 0, 0, 0.3), '#c93f4a', '#f58a7c'],
    [at(ball(8, 6), 0.34, 0.06, 0.05, 0.27), '#b9333f', '#f07a70'],
    [at(ball(5, 3), 0.16, 0.32, 0, 0.2, 0.04, 0.12, 0, 0.5, 0.2), '#6fa043'],
  ]);
const basket = () =>
  merge([
    [
      lathe(
        [
          [0.62, 0],
          [0.7, 0.02],
          [0.66, 0.34],
          [0.56, 0.72],
          [0.3, 0.84],
          [0.01, 0.86],
        ],
        14,
      ),
      '#a9773f',
      '#d9ab6c',
    ],
    ...[0.1, 0.4, 0.66].map((y, i) => [
      at(new THREE.TorusGeometry(0.69 - i * 0.045, 0.045, 5, 16), 0, y, 0, 1, 1, 1, Math.PI / 2),
      '#8a5c2e',
    ]),
  ]);
const swirl = () =>
  merge([
    [at(ball(8, 5), 0, 0.14, 0, 0.44, 0.19, 0.44), '#5b4030', '#7a5842'],
    [at(ball(8, 5), 0, 0.36, 0, 0.27, 0.17, 0.27), '#64472f', '#8a6749'],
  ]);

// Six sticks in a coat, three a side, poking up past the shoulders. One shape, and only as much of it is drawn as there are sticks.
export const coatSticks = (v) => {
  const o = v.where.chest,
    up = new THREE.Vector3(1, 0, 0),
    to = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    m = new THREE.Matrix4(),
    size = new THREE.Vector3(),
    all = [];
  for (let i = 0; i < STICKS; i++) {
    const k = i % 2 ? -1 : 1,
      row = i >> 1,
      { p, n } = v.near(k * (0.34 + row * 0.1), o[1] + 0.12 - row * 0.13, o[2] + 0.5 - row * 0.3);
    to.set(k * (0.42 + row * 0.16), 1, 0.12 - row * 0.22 + n[2] * 0.2).normalize();
    m.compose(
      new THREE.Vector3(...p.map((c, j) => c - o[j])).addScaledVector(to, 0.2),
      q.setFromUnitVectors(up, to),
      size.set(0.44 + row * 0.03, 0.5, 0.5),
    );
    for (const [g, color] of wood()) all.push([g.applyMatrix4(m), color]);
  }
  return merge(all);
};

// Where the egg goes: in front, high up, clear of its belly. [x, y, z] from its ribs.
export const eggSeat = (v) => {
  const o = v.where.ribs,
    { p } = v.near(0, (v.where.belly[1] + o[1]) / 2 + 0.05, o[2] + 0.5);
  return p.map((c, i) => c - o[i]);
};
export { egg as eggShape, lining };

const ONE = { who: null };
const from = new THREE.Vector3(),
  sphere = new THREE.Sphere(),
  lens = new THREE.Matrix4();

export class LittleView {
  constructor(x, w) {
    this.x = x; // the Extras this belongs to: it lends its bunches and materials
    this.v = x.v;
    this.w = w;
    this.root = new THREE.Group();
    x.group.add(this.root);
    this.seen = new THREE.Frustum();
    this.bodies = {};
    // Not the Extras' own: one material shared between single things and bunches gets looked up again at every draw.
    this.matte = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.eggMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.45,
      emissive: '#ffb45e',
      emissiveIntensity: 0,
    });
    this.cupMat = new THREE.MeshLambertMaterial({ vertexColors: true }); // fades with your creature, so it isn't the nest's
    this.twigs = this.bed = this.shell = null;
    this.n = 0;
    this.makeBubble();
    this.home = new KinView(x, w);
    this.ready();
  }
  // Whatever this game is going to need, built before it's wanted.
  ready() {
    const L = this.w.s.little,
      home = L?.kin?.find((k) => k.isle === this.w.s.isle);
    if (L?.species) this.body('me', L.species);
    else if (soon(this.w.s)) this.body('me', inside(this.w));
    if (home) this.body('kin', home.species);
    if (visiting(this.w.s)) this.body('guest', visiting(this.w.s).species);
    if (L && ['sticks', 'nest', 'egg'].includes(L.st)) this.makeNest();
    if (L?.st === 'egg') this.makeEgg(L);
  }
  body(k, species) {
    const was = this.bodies[k];
    if (was?.species === species) return was;
    was?.dispose();
    const v = (this.bodies[k] = new CreatureView(species));
    v.group.visible = false;
    v.group.traverse((o) => {
      if (o.isMesh) o.castShadow = false;
    });
    this.root.add(v.group);
    return v;
  }
  // Drawn once behind the loading card, like everybody else who might turn up.
  warm(on) {
    for (const [k, v] of Object.entries(this.bodies)) {
      if (on) this.pose(v, { ...ONE, x: 0, z: 0, y: 0, ry: 0, size: 0.4, anim: 'idle' }, { align: 0 }, 0.016, k);
      reveal(v.group, on);
      v.group.visible = on;
    }
    this.bubble.visible = on;
    // An egg can turn up at any time, so its shell is made ready even when there isn't one.
    if (on && !this.shell) {
      this.makeEgg({ species: this.v.world?.s.creature?.species || 'brambuck' });
      this.spare = true;
    }
    if (this.shell) this.shell.visible = on;
    if (!on && this.spare) {
      this.spare = false;
      this.dropEgg();
    }
  }
  makeBubble() {
    this.bubble = new THREE.Mesh(
      keep('bubble', () => new THREE.SphereGeometry(1, 22, 14)),
      new THREE.MeshStandardMaterial({
        color: '#d9f4ff',
        emissive: '#8fd8ff',
        emissiveIntensity: 0.25,
        roughness: 0.08,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
    );
    this.bubble.renderOrder = 4;
    this.bubble.visible = false;
    this.root.add(this.bubble);
  }
  // Somebody is on the way. Their body is built while they're still in the egg, and every paint mixed, so hatching doesn't stall.
  expect(L, k = 'me') {
    if (this.bodies[k]?.species === L.species) return;
    const v = this.body(k, L.species);
    this.v.r.compileAsync(v.group, this.v.camera, this.v.scene).catch(() => {});
  }
  makeNest() {
    if (this.twigs) return;
    const r = makeRng(21),
      max = STICKS * PER,
      m = (this.twigs = new THREE.InstancedMesh(keep('twig', twig), this.x.plain, max)),
      o = new THREE.Object3D(),
      c = new THREE.Color();
    for (let i = 0; i < max; i++) {
      const a = i * 2.39996 + r() * 0.3,
        up = i / max,
        q = 1.02 + 0.2 * Math.sin(i * 1.7) + up * 0.12;
      o.position.set(Math.cos(a) * q, 0.06 + up * 0.42 + r() * 0.06, Math.sin(a) * q);
      o.rotation.set((r() - 0.5) * 0.5, -a + Math.PI / 2 + (r() - 0.5) * 0.7, (r() - 0.5) * 0.5);
      o.scale.set(0.8 + r() * 0.6, 0.9 + r() * 0.5, 0.9 + r() * 0.5);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(['#7d5638', '#9b7250', '#b98e62', '#6c4d38', '#8f7a50'][Math.floor(r() * 5)]));
    }
    m.receiveShadow = true;
    m.frustumCulled = false;
    this.bed = new THREE.Mesh(keep('lining', lining), this.matte);
    this.bed.receiveShadow = true;
    this.nest = new THREE.Group();
    this.nest.add(m, this.bed);
    this.nest.visible = false;
    this.root.add(this.nest);
  }
  makeEgg(L) {
    if (this.shell?.userData.species === L.species) return;
    this.dropEgg();
    const [base, spot] = eggColors(L.species),
      g = (this.shell = new THREE.Group());
    g.userData.species = L.species;
    g.add(new THREE.Mesh(egg(base, spot, TINTS[L.paint?.c] || spot), this.eggMat));
    this.crack = new THREE.Mesh(keep('crack', crack), this.cupMat);
    this.crack.visible = false;
    // A handful of nest to sit in, for when it's being carried.
    this.cup = new THREE.Mesh(keep('lining', lining), this.cupMat);
    this.cup.scale.set(0.74, 1.1, 0.74);
    this.cup.position.y = -0.09;
    this.cup.visible = false;
    g.add(this.crack, this.cup);
    g.visible = false;
    this.root.add(g);
  }
  dropEgg() {
    if (!this.shell) return;
    this.shell.removeFromParent();
    this.shell.children[0].geometry.dispose();
    this.shell = null;
  }
  // On the screen, and big enough to make out?
  inView(x, y, z, r) {
    const p = this.v.camera.position,
      far = Math.hypot(x - p.x, y - p.y, z - p.z);
    sphere.center.set(x, y, z);
    sphere.radius = r * 1.6;
    return far < 60 + r * 90 && this.seen.intersectsSphere(sphere);
  }

  update(dt, t) {
    const w = this.w,
      R = w.little,
      L = w.s.little,
      cam = this.v.camera;
    if (!R) return;
    this.seen.setFromProjectionMatrix(lens.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    this.carried(R);
    this.coat(dt, t, L);
    this.nesting(dt, t, L);
    const me = kid(w) && R.me;
    this.one('me', me, dt, t);
    this.one('kin', R.kin, dt, t);
    // Somebody's been asked over. Their body is built while they're still on their way.
    const G = visiting(w.s);
    if (G && this.bodies.guest?.species !== G.species) this.expect(G, 'guest');
    this.one('guest', R.guest, dt, t);
    this.home.update(dt, t);
    this.props(R, dt, t);
  }
  // The stick in your creature's mouth.
  carried(R) {
    const v = this.v.creature,
      c = this.w.s.creature;
    if (!R.stick || !v || !c) return;
    const k = 0.5 + c.size * (c.big || 1) * 0.42,
      f = 0.1 * k;
    v.mouth.getWorldPosition(from);
    this.x.put(
      this.x.bunch('lkStick', stick, 4, this.x.plain, true),
      from.x + Math.sin(c.ry) * f,
      from.y - 0.05 * k,
      from.z + Math.cos(c.ry) * f,
      c.ry,
      k,
      k,
      k,
      0,
      0.06,
    );
  }
  // What it has in its coat: sticks at the shoulders, and the egg in front. They're its own, so they fade when it does.
  coat(dt, t, L) {
    const v = this.v.creature,
      c = this.w.s.creature,
      has = pockets(this.w.s);
    if (!v || !c) return;
    if (has.sticks && !this.sticks) {
      this.sticks = new THREE.Mesh(coatSticks(v), new THREE.MeshLambertMaterial({ vertexColors: true }));
      this.sticks.castShadow = true;
      v.b.chest.add(this.sticks);
    }
    if (this.sticks) {
      const g = this.sticks.geometry;
      this.sticks.visible = has.sticks > 0;
      g.setDrawRange(0, (g.index.count / STICKS) * has.sticks);
    }
    if (!has.egg) return;
    this.makeEgg(L);
    const e = this.shell,
      k = L.warm || 0;
    if (e.parent !== v.b.ribs) {
      v.b.ribs.add(e);
      e.userData.at = eggSeat(v);
      e.userData.in = 0;
      e.castShadow = false;
    }
    const s = clamp(1.15 / (c.size * (c.big || 1)), 0.2, 0.36),
      [x, y, z] = e.userData.at,
      go = Math.max(0, Math.sin(t * 1.1)) ** 6;
    e.userData.in += dt * 1.6;
    this.warmth(dt, t, k);
    e.visible = this.cup.visible = true;
    e.position.set(x, y - 0.86 * s, z + 0.16 * s);
    e.scale.setScalar(s * smoothstep(0, 1, clamp(e.userData.in)));
    e.rotation.set(-0.12, 0, Math.sin(t * (9 + k * 9)) * (0.015 + 0.1 * k) * Math.max(go, this.rub));
    if (L.t > 6) this.expect(L);
  }
  // It glows as it warms up, and while you're rubbing it.
  warmth(dt, t, k) {
    this.rub = damp(this.rub || 0, k > (this.was ?? k) + dt * 0.02 ? 1 : 0, 6, dt);
    this.was = k;
    this.eggMat.emissiveIntensity = k * 0.5 + 0.05 + 0.05 * Math.sin(t * 2.6) + this.rub * 0.15;
    this.crack.visible = k > 0.55;
  }
  nesting(dt, t, L) {
    const w = this.w,
      N = nest(w);
    if (L && ['sticks', 'nest', 'egg'].includes(L.st)) this.makeNest();
    if (this.nest) this.nest.visible = !!N;
    if (!N) return L?.tuck ? undefined : this.dropEgg();
    const y = w.h(N.x, N.z);
    this.n = damp(this.n, N.n, 5, dt);
    this.nest.position.set(N.x, y, N.z);
    this.nest.scale.setScalar(1.15);
    this.twigs.count = Math.min(STICKS * PER, Math.round(this.n * PER));
    this.bed.visible = this.n > STICKS - 1;
    this.bed.scale.setScalar(clamp(this.n - STICKS + 1, 0.01, 1));
    this.v.shade.add(w, N.x, N.z, 1.9, 0.35, { id: 'nest' });
    if (L.st !== 'egg' || L.tuck) return;
    this.makeEgg(L);
    if (this.shell.parent !== this.root) this.root.add(this.shell);
    this.cup.visible = false;
    if (L.t > 6) this.expect(L);
    // It rocks when it's nearly ready, and rocks harder while you're rubbing it.
    const e = this.shell,
      k = L.warm || 0,
      go = Math.max(0, Math.sin(t * 1.1)) ** 6;
    this.warmth(dt, t, k);
    e.visible = true;
    e.position.set(N.x, y + 0.26, N.z);
    e.scale.setScalar(1.15 * smoothstep(0, 1, clamp((e.userData.in = (e.userData.in || 0) + dt * 1.6))));
    e.rotation.z = Math.sin(t * (9 + k * 9)) * (0.015 + 0.1 * k) * Math.max(go, this.rub);
    e.rotation.x = Math.cos(t * 7) * 0.05 * k * Math.max(go, this.rub);
  }
  pose(v, b, L, dt, key) {
    const w = this.w,
      c = w.s.creature,
      h = w.hand,
      near = Math.hypot(h.x - b.x, h.z - b.z) < 20;
    this.eye ||= new THREE.Vector3();
    if (near || !c || key !== 'me') this.eye.set(h.x, h.y, h.z);
    else this.eye.set(c.x, c.y + c.size * (c.big || 1) * 2, c.z);
    v.update(
      {
        species: v.species,
        size: b.size * (this.grew?.[key] ?? 1),
        fat: 0.35,
        str: 0,
        align: L.align,
        paint: L.paint,
        anim: b.anim,
        animT: b.animT || 0,
        move: b.move || 0,
        glad: b.glad || 0,
        sad: b.sad || 0,
        energy: 1,
        hunger: 0,
        hold: b.item === 'berry' && b.trick?.st !== 'flop' ? 1 : null,
      },
      dt,
      near || key === 'me' ? this.eye : null,
    );
    // All head, at that age.
    const young = clamp((1.5 - b.size) / 1.2);
    v.b.head.scale.multiplyScalar(1 + young * 0.16);
  }
  one(key, who, dt, t) {
    const had = this.bodies[key];
    if (!who) {
      if (had) had.group.visible = false;
      return;
    }
    const { b, L } = who,
      w = this.w,
      v = this.body(key, L.species),
      g = v.group,
      lift = b.lift || 0;
    if (!b.swim) this.v.shade.add(w, b.x, b.z, b.size * (1.05 + lift * 0.2), 0.5 / (1 + lift));
    g.visible = this.inView(b.x, b.y + b.size, b.z, b.size * 2);
    if (!g.visible) return;
    // Trots with a bounce, and goes over sideways.
    const run = b.anim === 'walk' && !b.swim ? Math.abs(Math.sin(t * 11)) * 0.13 * b.size : 0,
      tip = smoothstep(0, 1, b.tip || 0);
    g.position.set(b.x, b.y + lift + run + tip * 0.35 * b.size, b.z);
    g.rotation.set(b.roll || 0, b.ry, tip * 1.45, 'YXZ');
    this.pose(v, b, L, dt, key);
    if (b.item) this.item(v, b);
  }
  item(v, b) {
    const X = this.x,
      k = b.size;
    v.mouth.getWorldPosition(from);
    if (b.item === 'basket')
      X.put(X.bunch('lkBasket', basket, 2, X.plain, false), from.x, from.y - 0.25 * k, from.z, b.ry, k * 1.05);
    else if (b.item === 'stick')
      X.put(
        X.bunch('lkStick', stick, 4, X.plain, true),
        from.x,
        from.y,
        from.z,
        b.ry + Math.sin(b.animT * 9) * 0.12,
        k * 1.35,
        k * 1.2,
        k * 1.2,
        0,
        0.1,
      );
    else
      X.put(
        X.bunch('lkBerry', berry, 2, X.shiny, false),
        from.x + Math.sin(b.ry) * 0.12 * k,
        from.y - 0.04 * k,
        from.z + Math.cos(b.ry) * 0.12 * k,
        b.ry,
        k * 0.85,
      );
  }
  props(R, dt, t) {
    const X = this.x,
      fx = this.v.fx,
      w = this.w;
    let bubble = null;
    for (const p of R.props) {
      const s = p.s || 1,
        k = smoothstep(0, 1, clamp(p.t * 4)) * smoothstep(0, 1, clamp((p.life - p.t) * 1.6)),
        b = p.who;
      if (k <= 0.01) continue;
      if (p.k === 'drizzle') {
        // Its very own cloud, and it's underneath.
        const y = b.y + b.size * 3.1 + 0.5,
          q = 0.5 + b.size * 0.75;
        X.put(X.bunch('lkPuff', puff, 2, X.shiny, false), b.x, y, b.z, t * 0.3, q * k);
        if (p.t > 0.3 && p.t < p.life - 0.4)
          for (let i = 0; i < 2; i++) {
            const a = Math.random() * 6.28,
              d = Math.sqrt(Math.random()) * q * 0.7;
            fx.solid.add({
              x: b.x + Math.cos(a) * d,
              y: y - 0.1,
              z: b.z + Math.sin(a) * d,
              vy: -7,
              size: 0.16 + b.size * 0.14,
              life: 1,
              streak: 1,
              c: RAIN,
              a: 0.85,
              floor: b.y + b.size * (d < b.size * 0.5 ? 1.9 : 0),
            });
          }
      } else if (p.k === 'puddle') X.put(X.bunch('lkPuddle', puddle, 6, X.shiny, false), p.x, p.y, p.z, p.ry, s * k);
      else if (p.k === 'stick') X.put(X.bunch('lkStick', stick, 4, X.plain, true), p.x, p.y + 0.08, p.z, p.ry, s * k);
      else if (p.k === 'pebble') {
        // Up, and then down again, and there it is underneath.
        const top = b.y + b.size * 2.3,
          u = clamp(p.t / 1.05),
          y = top + Math.sin(u * 3.1416) * (1.6 + b.size),
          off = p.t > 1.05 ? (p.t - 1.05) * 2.2 : 0;
        if (p.t > 1.05 && !p.bonk) {
          p.bonk = true;
          fx.play({ kind: 'spark', x: b.x, y: top, z: b.z, color: '#ffe27a' });
        }
        X.put(
          X.bunch('lkPebble', pebble, 3, X.plain, false),
          b.x + off,
          y - off * off * 1.4,
          b.z,
          t * 5,
          (0.14 + b.size * 0.16) * k,
        );
      } else if (p.k === 'scorch') {
        X.put(X.bunch('lkScorch', scorch, 6, X.plain, false), p.x, p.y, p.z, p.ry, s * k);
        if (!p.out && p.t < p.flame && Math.random() < dt * 22) fx.flame(p.x, p.y + 0.15, p.z, 0.3 + s * 0.35);
      } else if (p.k === 'flower')
        X.put(
          X.bunch('lkFlower', flower, 10, X.shiny, false),
          p.x,
          p.y,
          p.z,
          p.ry,
          1.5 * smoothstep(0, 1, p.t / 2) * k,
        );
      else if (p.k === 'plop') X.put(X.bunch('lkPlop', swirl, 8, X.plain, false), p.x, p.y, p.z, p.ry, s * 1.6 * k);
      else if (p.k === 'light') {
        const a = b.ry - 1.1,
          r = 0.7 + b.size,
          y = b.y + b.size * 2 + Math.sin(t * 5) * 0.2;
        if (Math.random() < dt * 20)
          fx.glow.add({
            x: b.x + Math.sin(a) * r,
            y,
            z: b.z + Math.cos(a) * r,
            vx: (Math.random() - 0.5) * 0.6,
            vy: 0.3 + Math.random() * 0.4,
            vz: (Math.random() - 0.5) * 0.6,
            size: (0.26 + b.size * 0.3) * k,
            life: 0.4,
            c: GLOW,
          });
      } else if (p.k === 'bubble') bubble = { b, k };
    }
    if (bubble) {
      const { b, k } = bubble,
        r = b.size * 1.5 + 0.1;
      this.bubble.position.set(b.x, b.y + (b.lift || 0) + b.size * 1.05, b.z);
      this.bubble.scale.set(r * k * (1 + Math.sin(t * 6) * 0.03), r * k * (1 - Math.sin(t * 6) * 0.03), r * k);
      this.popped = { x: b.x, y: b.y + (b.lift || 0) + b.size, z: b.z };
    } else if (this.popped) {
      fx.play({ kind: 'pop', ...this.popped });
      w.emit('sfx', { name: 'plop', x: this.popped.x, z: this.popped.z, v: 0.4, rate: 1.8 });
      this.popped = null;
    }
    this.bubble.visible = !!bubble;
  }
  dispose() {
    this.home.dispose();
    for (const v of Object.values(this.bodies)) v.dispose();
    this.bodies = {};
    this.dropEgg();
    if (this.sticks) {
      this.sticks.removeFromParent();
      this.sticks.geometry.dispose();
      this.sticks.material.dispose();
    }
    this.twigs?.dispose();
    this.bubble.material.dispose();
    this.matte.dispose();
    this.cupMat.dispose();
    this.eggMat.dispose();
    this.root.removeFromParent();
  }
}
const RAIN = C('#a9dcff'),
  GLOW = C('#ffe08a');
