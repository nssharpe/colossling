// The creature's body. One jointed sculpture per species; alignment, age, food and exercise all
// reshape it continuously, so you can watch a sweet thing turn wicked (or the other way around).
import * as THREE from 'three';
import { clamp, lerp, damp, dampAngle, makeRng } from '../util.js';
import { sculpt, makeSkeleton, coatMaterial } from './sculpt.js';

const PALETTES = {
  brambuck: {
    evil: { main: '#2b2130', belly: '#4d3338', accent: '#5d1720', glow: '#ff5a1f', horn: '#17121a', eye: '#ffb02e' },
    mid: { main: '#8f6a47', belly: '#dcc59c', accent: '#6b8a48', glow: '#ffe2a8', horn: '#6d5138', eye: '#fdf6e8' },
    good: { main: '#e8b86f', belly: '#fff2d8', accent: '#8ccf6b', glow: '#ffe9a6', horn: '#c79a62', eye: '#ffffff' },
  },
  puddlefin: {
    evil: { main: '#152a33', belly: '#3c4a45', accent: '#6b1f63', glow: '#8dff3f', horn: '#0d1719', eye: '#c8ff4a' },
    mid: { main: '#4a9a9d', belly: '#cfeadd', accent: '#e07d8c', glow: '#c9fff4', horn: '#d98391', eye: '#fdf9ee' },
    good: { main: '#8fe3d6', belly: '#ffffff', accent: '#ff9fb6', glow: '#d6fff6', horn: '#ffb5c5', eye: '#ffffff' },
  },
  owlmoth: {
    evil: { main: '#231b36', belly: '#443349', accent: '#7c1836', glow: '#cf4dff', horn: '#130e1c', eye: '#ff5470' },
    mid: { main: '#7d6fae', belly: '#e7dded', accent: '#d8a44c', glow: '#f0e0ff', horn: '#c6924a', eye: '#fff9ec' },
    good: { main: '#c9bbf4', belly: '#fffaf0', accent: '#ffd166', glow: '#fff0bf', horn: '#f3c96b', eye: '#ffffff' },
  },
};
const cA = new THREE.Color(), cB = new THREE.Color();
function tint(out, pal, key, a) { cA.set(pal.mid[key]); cB.set(a < 0 ? pal.evil[key] : pal.good[key]); return out.copy(cA).lerp(cB, Math.pow(Math.abs(a), 0.8)); }

const JOINTS = [
  ['root', null, [0, 0, 0]], ['hips', 'root', [0, 0.95, 0]], ['spine', 'hips', [0, 1.15, 0]], ['belly', 'spine', [0, 1.14, 0.06]],
  ['chest', 'spine', [0, 1.45, 0]], ['ribs', 'chest', [0, 1.5, 0]], ['neck', 'chest', [0, 1.8, 0.02]], ['head', 'neck', [0, 2.0, 0.04]],
  ['tail1', 'hips', [0, 0.95, -0.3]], ['tail2', 'tail1', [0, 0.7, -0.72]],
];
for (const [s, k] of [['L', 1], ['R', -1]]) JOINTS.push(
  ['arm' + s, 'chest', [0.36 * k, 1.62, 0]], ['armF' + s, 'arm' + s, [0.52 * k, 1.48, 0.01]], ['fore' + s, 'arm' + s, [0.72 * k, 1.3, 0.03]],
  ['foreF' + s, 'fore' + s, [0.86 * k, 1.17, 0.06]], ['hand' + s, 'fore' + s, [1.0 * k, 1.04, 0.1]],
  ['leg' + s, 'hips', [0.22 * k, 0.88, 0]], ['shin' + s, 'leg' + s, [0.27 * k, 0.5, 0.04]], ['foot' + s, 'shin' + s, [0.28 * k, 0.14, 0]],
  ['ear' + s, 'head', [0.3 * k, 2.32, -0.02]]);

const SPEC = {
  brambuck: { eye: [0.19, 2.28, 0.3], eyeR: 0.118, mouth: [0, 2.0, 0.71], mouthW: 0.13, crown: [0, 2.46, 0] },
  puddlefin: { eye: [0.36, 2.32, 0.27], eyeR: 0.125, mouth: [0, 2.06, 0.56], mouthW: 0.24, crown: [0, 2.44, 0.02] },
  owlmoth: { eye: [0.18, 2.25, 0.335], eyeR: 0.15, mouth: [0, 2.02, 0.43], mouthW: 0.08, crown: [0, 2.58, 0] },
};

function blobsFor(species, ix) {
  const q = [];
  const add = (bone, tone, a, r, more = {}) => q.push({ bone: ix[bone], tone, a, r, ...more });
  const both = (fn) => { fn('L', 1); fn('R', -1); };
  const slim = species === 'puddlefin' ? 0.92 : 1;
  add('hips', 0, [0, 0.97, -0.02], [0.4 * slim, 0.33, 0.36]);
  add('belly', 0, [0, 1.16, 0.06], [0.45 * slim, 0.42, 0.41]);
  add('belly', 1, [0, 1.13, 0.19], [0.35 * slim, 0.4, 0.33], { paint: 1.6 });
  add('ribs', 0, [0, 1.52, 0], [0.42 * slim, 0.32, 0.35]);
  add('ribs', 1, [0, 1.46, 0.14], [0.28, 0.28, 0.255], { paint: 1.4 });
  add('neck', 0, [0, 1.7, 0], 0.23, { b: [0, 1.98, 0.04], r2: 0.22 });
  both((s, k) => {
    add('arm' + s, 0, [0.34 * k, 1.61, 0], 0.17);
    add('armF' + s, 0, [0.42 * k, 1.56, 0], 0.165, { b: [0.7 * k, 1.32, 0.03], r2: 0.135 });
    add('foreF' + s, 0, [0.72 * k, 1.3, 0.03], 0.135, { b: [0.98 * k, 1.07, 0.09], r2: 0.15 });
    add('hand' + s, 2, [1.07 * k, 0.98, 0.12], [0.16, 0.14, 0.16], { melt: 0.07 });
    for (const [dx, dy, dz] of [[0.13, -0.11, 0.08], [0.15, -0.13, -0.02], [0.02, -0.12, 0.16]]) add('hand' + s, 2, [1.07 * k, 0.96, 0.12], 0.07, { b: [(1.07 + dx) * k, 0.96 + dy, 0.12 + dz], r2: 0.052, melt: 0.05 });
    add('leg' + s, 0, [0.22 * k, 0.86, 0], 0.24, { b: [0.27 * k, 0.52, 0.04], r2: 0.17 });
    add('shin' + s, 0, [0.27 * k, 0.5, 0.04], 0.165, { b: [0.28 * k, 0.17, 0], r2: 0.14 });
    add('foot' + s, 2, [0.28 * k, 0.11, -0.03], 0.12, { b: [0.31 * k, 0.1, 0.24], r2: 0.125, melt: 0.08 });
  });
  if (species === 'brambuck') {
    add('head', 0, [0, 2.22, 0.04], [0.35, 0.33, 0.36]);
    add('head', 1, [0, 2.1, 0.3], 0.2, { b: [0, 2.06, 0.6], r2: 0.145 });
    add('ribs', 2, [0, 1.72, -0.12], [0.46, 0.2, 0.31], { paint: 1.5 });
    add('spine', 2, [0, 1.38, -0.3], [0.24, 0.32, 0.13], { paint: 1.4 });
    add('tail1', 1, [0, 1.0, -0.32], 0.15, { b: [0, 1.16, -0.6], r2: 0.1 });
    both((s, k) => { add('head', 0, [0.2 * k, 2.12, 0.18], 0.17); add('ear' + s, 0, [0.52 * k, 2.36, -0.03], [0.25, 0.085, 0.13], { melt: 0.06 }); add('ear' + s, 1, [0.53 * k, 2.35, 0.03], [0.18, 0.05, 0.09], { melt: 0.04, paint: 1.6 }); });
  } else if (species === 'puddlefin') {
    add('head', 0, [0, 2.17, 0.08], [0.53, 0.31, 0.4]);
    add('head', 1, [0, 2.05, 0.28], [0.4, 0.2, 0.28], { paint: 1.4 });
    both((s, k) => { add('head', 0, [0.35 * k, 2.32, 0.2], 0.14); });
    add('tail1', 0, [0, 0.93, -0.26], 0.23, { b: [0, 0.66, -0.78], r2: 0.15 });
    add('tail2', 0, [0, 0.66, -0.78], 0.15, { b: [0, 0.64, -1.3], r2: 0.09 });
    add('tail2', 2, [0, 0.72, -1.24], [0.045, 0.3, 0.38], { melt: 0.07 });
    add('ribs', 2, [0, 1.6, -0.4], [0.045, 0.34, 0.2], { melt: 0.07 });
  } else {
    add('head', 0, [0, 2.22, 0.02], [0.46, 0.42, 0.4]);
    both((s, k) => { add('head', 1, [0.18 * k, 2.23, 0.22], [0.22, 0.24, 0.18], { paint: 1.7, melt: 0.06 }); add('ear' + s, 0, [0.34 * k, 2.55, -0.02], 0.13, { b: [0.46 * k, 2.76, -0.06], r2: 0.045, melt: 0.09 }); });
    add('neck', 1, [0, 1.82, 0.03], [0.45, 0.17, 0.38], { paint: 1.4 });
    add('tail1', 2, [0, 0.86, -0.46], [0.23, 0.075, 0.3], { melt: 0.09 });
  }
  return q;
}

const bodyCache = {};
function bodyGeometry(species, ix) { return (bodyCache[species] ||= sculpt(blobsFor(species, ix), { cell: 0.046, melt: 0.13 })); }

// ---- parts that hang off the body --------------------------------------------------------------
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
function spike(r, h, bend = 0.25) {
  const g = new THREE.ConeGeometry(r, h, 7, 5); g.translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h; p.setZ(i, p.getZ(i) - bend * h * y * y); }
  g.computeVertexNormals(); return g;
}
function twig(points, r0, r1) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, 14, 1, 7);
  const p = g.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 8) / 14; curve.getPointAt(Math.min(1, t), c); const r = lerp(r0, r1, t); p.setXYZ(i, c.x + (p.getX(i) - c.x) * r, c.y + (p.getY(i) - c.y) * r, c.z + (p.getZ(i) - c.z) * r); }
  g.computeVertexNormals(); return g;
}
// Bake a group's meshes into one mesh per material, so small details don't each cost a draw call.
// With `paint`, colors move into the vertices and everything shares one material.
let paintMat = null;
export function fuse(group, paint = false) {
  group.updateMatrixWorld(true); const back = group.matrixWorld.clone().invert(), sets = new Map(), m4 = new THREE.Matrix4();
  group.traverse((o) => { if (!o.isMesh) return; const key = paint ? (paintMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })) : o.material; if (!sets.has(key)) sets.set(key, []); sets.get(key).push({ g: o.geometry.clone().applyMatrix4(m4.multiplyMatrices(back, o.matrixWorld)), c: o.material.color }); });
  group.clear();
  for (const [material, list] of sets) {
    const pos = [], nor = [], col = [], idx = [];
    for (const { g, c } of list) { const base = pos.length / 3; for (const v of g.attributes.position.array) pos.push(v); for (const v of g.attributes.normal.array) nor.push(v); for (let i = 0; i < g.attributes.position.count; i++) { const k = g.attributes.color; if (k) col.push(k.getX(i), k.getY(i), k.getZ(i)); else col.push(c.r, c.g, c.b); } for (const i of g.index.array) idx.push(base + i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); if (paint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    group.add(new THREE.Mesh(g, material));
  }
  return group;
}
function flower(color, size) {
  const g = new THREE.Group(), petal = new THREE.SphereGeometry(size * 0.5, 8, 6), m = mat(color);
  for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(petal, m), a = i * 1.257; p.scale.set(1, 0.55, 1); p.position.set(Math.cos(a) * size * 0.5, 0, Math.sin(a) * size * 0.5); g.add(p); }
  const mid = new THREE.Mesh(new THREE.SphereGeometry(size * 0.3, 8, 6), mat('#ffd65a')); mid.position.y = size * 0.1; g.add(mid);
  return fuse(g, true);
}

export class CreatureView {
  constructor(species) {
    this.species = species;
    this.group = new THREE.Group();
    const sk = makeSkeleton(JOINTS); this.b = sk.bones; this.where = sk.where;
    this.coat = coatMaterial();
    this.mesh = new THREE.SkinnedMesh(bodyGeometry(species, sk.index), this.coat);
    this.mesh.add(sk.bones.root); this.mesh.bind(new THREE.Skeleton(sk.list));
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    this.horn = mat('#6d5138'); this.accent = mat('#888', { side: THREE.DoubleSide }); this.fang = mat('#f6ecd6', { roughness: 0.4 });
    this.grow = []; // { obj, side: 'good' | 'evil', s }
    this.pose = {}; this.t = Math.random() * 10; this.a = 0; this.blink = 2; this.gait = 0; this.look = new THREE.Vector3();
    this.buildFace(); this.buildParts(); this.buildCommonParts();
  }
  // Attach to a bone using body-space coordinates.
  hang(bone, obj, at) { const w = this.where[bone]; obj.position.set(at[0] - w[0], at[1] - w[1], at[2] - w[2]); this.b[bone].add(obj); obj.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingSphere(); o.castShadow = o.geometry.boundingSphere.radius > 0.2; } }); return obj; }
  sprout(side, bone, obj, at) { this.hang(bone, obj, at); this.grow.push({ obj, side, s: obj.scale.x }); return obj; }

  buildFace() {
    const sp = SPEC[this.species], r = sp.eyeR;
    this.eyes = [];
    this.eyeWhite = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.25 }); this.pupilMat = new THREE.MeshStandardMaterial({ color: '#191320', roughness: 0.15 });
    this.irisMat = new THREE.MeshStandardMaterial({ color: '#7a4b22', roughness: 0.3 }); this.lidMat = mat('#888');
    for (const k of [1, -1]) {
      const g = new THREE.Group();
      g.rotation.y = k * (this.species === 'puddlefin' ? 0.45 : 0.22);
      const cap = (rad, ang) => { const c = new THREE.SphereGeometry(rad, 20, 10, 0, 6.2832, 0, ang); c.rotateX(Math.PI / 2); return c; };
      g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), this.eyeWhite));
      const gaze = new THREE.Group(); g.add(gaze);
      const iris = new THREE.Mesh(cap(r * 1.02, 0.78), this.irisMat), pupil = new THREE.Mesh(cap(r * 1.09, 0.46), this.pupilMat);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(r * 0.2, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff' }));
      glint.position.set(r * 0.32, r * 0.42, r * 0.9); gaze.add(iris, pupil); g.add(glint);
      const half = new THREE.SphereGeometry(r * 1.22, 20, 10, 0, 6.2832, 0, Math.PI / 2);
      const lid = new THREE.Mesh(half, this.lidMat), low = new THREE.Mesh(half, this.lidMat);
      const brow = new THREE.Group(); brow.add(lid); g.add(brow, low); low.rotation.x = Math.PI + 0.75;
      this.hang('head', g, [sp.eye[0] * k, sp.eye[1], sp.eye[2]]);
      this.eyes.push({ g, gaze, pupil, iris, glint, lid, low, brow, k });
    }
    const m = new THREE.Group(), w = sp.mouthW;
    this.mouthIn = new THREE.Mesh(new THREE.SphereGeometry(w, 18, 12), new THREE.MeshStandardMaterial({ color: '#4a1420', roughness: 0.6 }));
    const arc = [...Array(9)].map((_, i) => { const x = (i / 8) * 2 - 1; return [x * w * 1.25, x * x * w * 0.55, -Math.abs(x) * w * 0.35]; });
    this.smile = new THREE.Mesh(twig(arc, w * 0.1, w * 0.1), new THREE.MeshStandardMaterial({ color: '#3a1c1f', roughness: 0.7 }));
    this.teeth = new THREE.Group();
    for (let i = 0; i < 6; i++) { const x = (i / 5) * 2 - 1, t = new THREE.Mesh(new THREE.ConeGeometry(w * 0.15, w * 0.55, 5), this.fang); t.position.set(x * w * 0.95, x * x * w * 0.3 + w * 0.05, w * 0.12 - Math.abs(x) * w * 0.3); t.rotation.x = Math.PI; this.teeth.add(t); }
    fuse(this.teeth);
    m.add(this.mouthIn, this.smile, this.teeth); this.mouth = m; this.hang('head', m, sp.mouth);
  }

  buildParts() {
    const rnd = makeRng(4);
    if (this.species === 'brambuck') {
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 9), this.pupilMat); nose.scale.set(1.25, 0.85, 0.8); this.hang('head', nose, [0, 2.14, 0.72]);
      this.antlers = [];
      for (const k of [1, -1]) {
        const g = new THREE.Group();
        const main = [[0, 0, 0], [0.13 * k, 0.24, -0.06], [0.34 * k, 0.4, -0.08], [0.42 * k, 0.68, 0.02]];
        g.add(new THREE.Mesh(twig(main, 0.052, 0.018), this.horn));
        for (const br of [[[0.12 * k, 0.22, -0.05], [0.06 * k, 0.4, 0.06], [0.1 * k, 0.56, 0.1]], [[0.3 * k, 0.38, -0.08], [0.48 * k, 0.4, -0.02], [0.6 * k, 0.52, 0.04]], [[0.38 * k, 0.55, -0.04], [0.3 * k, 0.7, -0.12], [0.3 * k, 0.82, -0.12]]]) g.add(new THREE.Mesh(twig(br, 0.032, 0.012), this.horn));
        fuse(g);
        this.hang('head', g, [0.15 * k, 2.48, -0.02]); this.antlers.push(g);
        const tips = [[0.42, 0.68, 0.02], [0.1, 0.56, 0.1], [0.6, 0.52, 0.04], [0.3, 0.82, -0.12], [0.3, 0.42, -0.05], [0.18, 0.3, -0.05]];
        tips.forEach(([x, y, z], i) => {
          const f = i % 2 ? new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), mat('#8ccf6b')) : flower(['#ffb7c9', '#fff3f6', '#ffd7a8'][i % 3], 0.13);
          if (i % 2) f.geometry.scale(1, 0.5, 1); f.position.set(x * k, y, z); f.rotation.set(0.9 + rnd() * 0.5, 0, -0.5 * k * rnd()); g.add(f); this.grow.push({ obj: f, side: 'good', s: 1.35 });
          const t = new THREE.Mesh(spike(0.035, 0.24, 0.1), this.horn); t.position.set(x * k, y, z); t.rotation.set(rnd() - 0.5, 0, -k * rnd()); g.add(t); this.grow.push({ obj: t, side: 'evil', s: 1.2 });
        });
        const tusk = new THREE.Mesh(spike(0.045, 0.3, 0.35), this.fang); tusk.rotation.set(0.25, 0, -0.35 * k); this.sprout('evil', 'head', tusk, [0.13 * k, 1.99, 0.52]);
      }
    } else if (this.species === 'puddlefin') {
      this.gills = [];
      for (const k of [1, -1]) for (let i = 0; i < 3; i++) {
        const g = new THREE.Group(), y = 0.12 * (1 - i);
        g.add(new THREE.Mesh(twig([[0, 0, 0], [0.18 * k, 0.07 + y, -0.05], [0.4 * k, 0.08 + y * 2.2, -0.12]], 0.05, 0.02), this.horn));
        const soft = new THREE.Group();
        for (let j = 0; j < 9; j++) { const t = 0.25 + j * 0.085, f = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), this.accent); f.scale.set(0.5, 1.7, 0.6); f.position.set(0.4 * k * t, (0.07 + y * 2) * t + (j % 2 ? 0.06 : -0.06), -0.12 * t); f.rotation.z = (j % 2 ? 0.5 : -0.5) * k; soft.add(f); }
        fuse(soft);
        g.add(soft); this.hang('head', g, [0.45 * k, 2.2 + y * 0.8, -0.05]); g.userData.k = k; g.userData.i = i; this.gills.push(g); g.userData.soft = soft;
        const sp = new THREE.Mesh(spike(0.055, 0.62, 0.2), this.horn); sp.rotation.set(-0.4, 0, -k * (1.3 - (1 - i) * 0.45)); this.sprout('evil', 'head', sp, [0.42 * k, 2.2 + y, -0.06]);
      }
      const lure = new THREE.Group(); lure.add(new THREE.Mesh(twig([[0, 0, 0], [0, 0.32, 0.06], [0, 0.42, 0.36], [0, 0.26, 0.5]], 0.03, 0.012), this.horn));
      this.bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 9), new THREE.MeshStandardMaterial({ color: '#111', emissive: '#8dff3f', emissiveIntensity: 1.6 })); this.bulb.position.set(0, 0.22, 0.52); lure.add(this.bulb);
      this.sprout('evil', 'head', lure, [0, 2.44, 0.12]);
      const lily = new THREE.Group(); lily.add(flower('#fff', 0.2)); const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.03, 18, 1, false, 0.3, 5.7), mat('#6cc07a')); pad.position.y = -0.03; lily.add(pad); fuse(lily, true); lily.rotation.set(0.1, 0, -0.18); this.sprout('good', 'head', lily, [0.14, 2.49, -0.02]);
    } else {
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 8), this.horn); beak.rotation.x = Math.PI - 0.35; beak.scale.z = 1.3; this.hang('head', beak, [0, 2.13, 0.44]);
      this.feelers = []; this.wings = [];
      for (const k of [1, -1]) {
        const g = new THREE.Group(); g.add(new THREE.Mesh(twig([[0, 0, 0], [0.1 * k, 0.26, 0.06], [0.3 * k, 0.42, 0.12], [0.5 * k, 0.4, 0.16]], 0.022, 0.01), this.horn));
        for (let j = 0; j < 9; j++) { const t = 0.2 + j * 0.09, f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), this.accent); f.scale.set(0.35, 1.4 * (1.2 - t * 0.7), 0.35); f.position.set(0.5 * k * t * t + 0.06 * k * t, 0.62 * t - 0.22 * t * t, 0.16 * t); g.add(f); }
        fuse(g); this.hang('head', g, [0.13 * k, 2.6, 0.08]); this.feelers.push(g);
        const horn = new THREE.Mesh(spike(0.085, 0.72, 0.55), this.horn); horn.rotation.set(0.15, 0.5 * k, -0.75 * k); this.sprout('evil', 'head', horn, [0.24 * k, 2.5, -0.02]);
        const w = this.makeWing(k); this.hang('chest', w, [0.2 * k, 1.68, -0.3]); this.wings.push(w); w.userData.k = k;
      }
    }
  }
  // Two outlines of the same wing, soft and torn, blended by alignment.
  makeWing(k) {
    const rows = 26, pos = [], torn = [], col = [], idx = [];
    for (let i = 0; i <= rows; i++) {
      const t = i / rows, a = lerp(1.15, -1.5, t);
      const soft = 1.0 + 0.34 * Math.sin(t * Math.PI) - 0.42 * Math.exp(-(((t - 0.56) / 0.08) ** 2));
      const rag = (i % 4 === 0 ? 1.34 : i % 4 === 2 ? 0.52 : 0.86) * (1.0 - 0.25 * t);
      for (let j = 0; j <= 4; j++) { const u = j / 4; pos.push(Math.cos(a) * soft * u * k, Math.sin(a) * soft * u, -0.22 * u * u); torn.push(Math.cos(a) * rag * u * k, Math.sin(a) * rag * u, -0.3 * u * u); const spot = Math.exp(-(((t - 0.28) / 0.07) ** 2) - (((u - 0.7) / 0.2) ** 2)); col.push(lerp(0.62, 1.0, u) + spot, lerp(0.62, 1.0, u) + spot * 0.8, lerp(0.7, 1.0, u) + spot * 0.3); }
      if (i < rows) for (let j = 0; j < 4; j++) { const n = i * 5 + j; idx.push(n, n + 5, n + 1, n + 1, n + 5, n + 6); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.morphAttributes.position = [new THREE.Float32BufferAttribute(torn, 3)]; g.computeVertexNormals();
    this.wingMat ||= new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 0.75, emissive: '#fff', emissiveIntensity: 0.0 });
    const m = new THREE.Mesh(g, this.wingMat); m.updateMorphTargets(); m.castShadow = true; m.frustumCulled = false;
    const wrap = new THREE.Group(); wrap.add(m); wrap.userData.mesh = m; return wrap;
  }

  buildCommonParts() {
    // Wicked: a ridge of spines, clawed hands. Kind: a garland, and little lights that keep it company.
    [['neck', [0, 1.92, -0.2], 0.24], ['chest', [0, 1.74, -0.33], 0.36], ['chest', [0, 1.52, -0.36], 0.42], ['spine', [0, 1.26, -0.36], 0.36], ['hips', [0, 1.04, -0.36], 0.26]].forEach(([bone, at, h]) => {
      const s = new THREE.Mesh(spike(h * 0.24, h, 0.4), this.horn); s.rotation.x = -1.05; this.sprout('evil', bone, s, at);
    });
    for (const [s, k] of [['L', 1], ['R', -1]]) {
      [[0.15, -0.14, 0.1], [0.17, -0.16, -0.03], [0.03, -0.15, 0.19]].forEach(([dx, dy, dz]) => { const c = new THREE.Mesh(spike(0.045, 0.24, 0.2), this.fang); c.rotation.set(Math.PI - 0.35, 0, 0.6 * k); this.sprout('evil', 'hand' + s, c, [(1.07 + dx) * k, 0.99 + dy, 0.12 + dz]); });
      const sh = new THREE.Mesh(spike(0.09, 0.36, 0.3), this.horn); sh.rotation.set(-0.3, 0, -0.85 * k); this.sprout('evil', 'chest', sh, [0.36 * k, 1.72, -0.04]);
    }
    const colors = { brambuck: ['#ff9db5', '#fff1c9', '#b9e08c'], puddlefin: ['#ffffff', '#bdf3ea', '#ffd0dc'], owlmoth: ['#ffe39a', '#ffffff', '#d9c8ff'] }[this.species];
    const garland = new THREE.Group();
    for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.283, f = i % 2 ? flower(colors[i % 3], 0.15) : new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), mat(colors[i % 3])); f.lookAt(Math.sin(a), 0.4, Math.cos(a)); f.rotateX(Math.PI / 2); f.position.set(Math.sin(a) * 0.45, -Math.cos(a) * 0.1, Math.cos(a) * 0.38); garland.add(f); }
    this.sprout('good', 'neck', fuse(garland, true), [0, 1.68, 0]);
    const tex = glowTexture();
    this.lights = [...Array(7)].map((_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#ffe9a0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); s.userData.o = i * 0.9; this.group.add(s); return s; });
  }

  // c: { size, fat, str, align, anim, animT, move, sad, glad, energy, hunger, hold }, look: world point or null
  update(c, dt, look = null) {
    this.t += dt; const t = this.t, b = this.b;
    this.a = damp(this.a, c.align, 1.5, dt);
    const a = this.a, g = clamp(a), e = clamp(-a), pal = PALETTES[this.species], sp = SPEC[this.species];
    const u = this.coat.userData.u;
    tint(u.uMain.value, pal, 'main', a); tint(u.uBelly.value, pal, 'belly', a); tint(u.uAccent.value, pal, 'accent', a); u.uGlow.value.set(a < 0 ? pal.evil.glow : pal.good.glow);
    u.uGood.value = g; u.uEvil.value = e; u.uTime.value = t;
    tint(this.horn.color, pal, 'horn', a); tint(this.accent.color, pal, 'accent', a); this.lidMat.color.copy(u.uMain.value).multiplyScalar(0.92);
    tint(this.eyeWhite.color, pal, 'eye', a); this.eyeWhite.emissive.set(pal.evil.eye); this.eyeWhite.emissiveIntensity = Math.pow(e, 1.5) * 0.9;
    if (this.wingMat) { this.wingMat.color.copy(u.uAccent.value).lerp(u.uMain.value, 0.35 + 0.4 * e); this.wingMat.emissive.copy(u.uGlow.value); this.wingMat.emissiveIntensity = 0.12 * g + 0.05 * e; }
    for (const p of this.grow) { const k = p.side === 'good' ? clamp((g - 0.1) / 0.65) ** 0.7 : clamp((e - 0.12) / 0.75); p.obj.visible = k > 0.01; if (k > 0.01) p.obj.scale.setScalar(p.s * k); }

    // Build: food makes it round, work makes it strong, and wickedness makes it hulking.
    const { fat, str } = c;
    b.belly.scale.set(1 + fat * 0.34 - e * 0.1, 1 + fat * 0.14, 1 + fat * 0.42 - e * 0.12);
    b.ribs.scale.set(1 + str * 0.18 + e * 0.34, 1 + str * 0.1 + e * 0.14, 1 + str * 0.14 + e * 0.2);
    for (const s of 'LR') {
      b['armF' + s].scale.setScalar(1 + str * 0.25 + e * 0.32); b['foreF' + s].scale.setScalar(1 + str * 0.3 + e * 0.42);
      b['hand' + s].scale.setScalar(1 + e * 0.42 + g * 0.04); b['ear' + s].scale.setScalar(1 + g * 0.22 - e * 0.12);
    }
    b.head.scale.setScalar(1.32 + g * 0.16 - e * 0.2); b.tail1.scale.setScalar(1 + g * 0.2);
    if (this.antlers) this.antlers.forEach((o) => o.scale.setScalar(0.9 + g * 0.18 + e * 0.5));
    if (this.gills) for (const o of this.gills) { o.userData.soft.scale.setScalar(Math.max(0.01, 1 + g * 0.45 - e * 1.1)); o.scale.setScalar(1 + g * 0.35); o.rotation.z = Math.sin(t * 1.8 + o.userData.i) * 0.09 * o.userData.k; }
    if (this.feelers) this.feelers.forEach((o, i) => { o.rotation.set(-0.1 + Math.sin(t * 1.7 + i) * 0.07 + e * 0.5, 0, (i ? 1 : -1) * e * 0.4); o.scale.setScalar(1 + g * 0.3 - e * 0.3); });

    this.setPose(c, dt, g, e, look);

    // Face.
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.5 + Math.random() * 4;
    const sleepy = c.anim === 'sleep' ? 1 : c.energy < 0.2 ? 0.45 : 0, joy = c.glad > 0 ? 0.16 : 0; // happy eyes squint from below, sleepy ones droop from above
    const shut = Math.max(sleepy, this.blink < 0 ? 1 : 0, c.sad > 0 ? 0.35 : 0, joy);
    this.shut = damp(this.shut || 0, shut, 22, dt);
    for (const y of this.eyes) {
      y.lid.rotation.x = lerp(-1.36 + e * 0.85 + g * 0.05, 0.62, this.shut); y.brow.rotation.z = y.k * (e * 0.55) - (c.sad > 0 ? y.k * 0.4 : 0);
      y.low.rotation.x = Math.PI + lerp(0.95, 0.35, Math.max(joy * 5, this.shut * 0.6)) - e * 0.2;
      const big = 1 + g * 0.2 - e * 0.1; y.g.scale.set(big, big, big);
      y.pupil.scale.set(lerp(1.05 + g * 0.18, 0.34, e), 1.05 + g * 0.18, 1); y.iris.scale.setScalar(1.03); y.glint.visible = e < 0.55 && this.shut < 0.6;
      y.gaze.rotation.set(-this.headAim.x * 0.4, this.headAim.y * 0.35, 0);
    }
    this.irisMat.color.set({ brambuck: '#7a4b22', puddlefin: '#1c5a6b', owlmoth: '#c07a16' }[this.species]).lerp(cB.set(pal.evil.glow), e); this.irisMat.emissive.set(pal.evil.glow); this.irisMat.emissiveIntensity = e * 0.7;
    const chew = c.anim === 'eat' ? 0.35 + 0.35 * Math.sin(t * 16) : c.anim === 'roar' ? 1.25 : c.anim === 'smash' ? 0.8 : c.glad > 0 ? (this.species === 'owlmoth' ? 0.5 : 0.2) : e * 0.18;
    this.open = damp(this.open || 0, chew, 16, dt);
    this.mouthIn.scale.set(1 + this.open * 0.15, Math.max(0.02, this.open * 0.95), 0.4); this.mouthIn.visible = this.open > 0.05;
    this.smile.scale.y = damp(this.smile.scale.y, c.sad > 0 ? -0.9 : c.glad > 0 ? 1.5 : lerp(0.75, 1.25, g) - e * 1.0, 8, dt) || 0.01; this.smile.visible = this.open < 0.3;
    const tooth = clamp(e * 1.25 - 0.1 + (this.open > 0.3 ? 0.15 : 0)); this.teeth.visible = tooth > 0.12; this.teeth.scale.setScalar(Math.max(0.01, tooth));
    if (this.species === 'owlmoth') { this.smile.visible = false; this.teeth.scale.multiplyScalar(0.8); }

    this.group.scale.setScalar(c.size);
    this.lights.forEach((s, i) => { const o = s.userData.o, r = 0.75 + 0.25 * Math.sin(t * 0.7 + o * 3); s.position.set(Math.cos(t * 0.6 + o) * r, 1.5 + Math.sin(t * 0.9 + o * 2) * 0.9, Math.sin(t * 0.6 + o) * r); s.material.opacity = clamp((g - 0.4) * 1.7) * (0.6 + 0.4 * Math.sin(t * 3 + i)); s.scale.setScalar(0.2); s.visible = g > 0.4; });
  }

  setPose(c, dt, g, e, look) {
    const b = this.b, t = this.t, P = {};
    const set = (n, x = 0, y = 0, z = 0) => { P[n] = [x, y, z]; };
    const n = c.anim, k = c.animT, breathe = Math.sin(t * (1.6 + e * 0.5));
    // Rest: the kind stand tall and open, the wicked stoop with heavy, hanging arms.
    let y = breathe * 0.008 - e * 0.05, lean = 0, roll = 0, spin = 0;
    set('spine', e * 0.42 - g * 0.05 + breathe * 0.012); set('chest', e * 0.34 - g * 0.04 + breathe * 0.02); set('neck', -e * 0.42); set('head', -e * 0.22);
    for (const [s, q] of [['L', 1], ['R', -1]]) {
      set('arm' + s, -e * 0.5 + breathe * 0.02, 0, q * (-0.52 + e * 0.42 - g * 0.04)); set('fore' + s, -0.25 - e * 0.5, 0, q * (-0.15)); set('hand' + s, e * 0.3);
      set('leg' + s, -e * 0.3, q * e * 0.2, q * e * 0.1); set('shin' + s, e * 0.45); set('foot' + s, -e * 0.16); set('ear' + s, 0, 0, q * (g * 0.22 - e * 0.55 + Math.sin(t * 0.9 + q) * 0.04 - (c.sad > 0 ? 0.6 : 0)));
    }
    set('tail1', Math.sin(t * 1.1) * 0.05 - g * 0.15 + e * 0.3, Math.sin(t * (c.glad > 0 ? 11 : 1.7)) * (c.glad > 0 ? 0.55 : 0.18)); set('tail2', 0.05, Math.sin(t * 1.7 - 0.9) * 0.25);
    const arms = (x, z, fx = 0) => { for (const [s, q] of [['L', 1], ['R', -1]]) { set('arm' + s, x, 0, q * z); set('fore' + s, fx, 0, 0); } };
    const wave = (f, amp) => Math.sin(t * f) * amp;

    if (n === 'walk' || c.move > 0.1) {
      // Kind ones bounce, wicked ones prowl.
      this.gait += dt * (c.move / Math.max(0.6, c.size)) * lerp(2.5, 2.0, e); const w = this.gait, sw = 0.62 + g * 0.1;
      y += Math.abs(Math.cos(w)) * (0.05 + g * 0.09) - e * 0.05; roll = Math.sin(w) * (0.04 + e * 0.11); lean = 0.06 + e * 0.1;
      for (const [s, q] of [['L', 1], ['R', -1]]) {
        const m = Math.sin(w) * q; P['leg' + s][0] += -m * sw; P['shin' + s][0] += Math.max(0, Math.cos(w) * q) * 0.95; P['foot' + s][0] += m * 0.2;
        if (!c.hold) { P['arm' + s][0] += m * (0.5 + g * 0.2 + e * 0.15); P['fore' + s][0] -= 0.25 + g * 0.2; }
      }
      P.chest[1] = Math.sin(w) * 0.12; P.head[1] = -Math.sin(w) * 0.1;
    }
    if (c.hold) arms(-1.25, -0.25, -0.5);
    switch (n) {
      case 'grab': arms(-1.0 - Math.sin(Math.min(1, k * 2) * 3.14) * 0.3, -0.35, -0.3); P.spine[0] += 0.75; y -= 0.12; break;
      case 'eat': { const m = Math.sin(t * 9) * 0.12; arms(-1.7 + m, -0.1, -1.35); P.head[0] += 0.12 + m * 0.5; break; }
      case 'inspect': arms(-1.45, -0.2, -0.75); P.head = [0.18, Math.sin(k * 2.4) * 0.3, Math.sin(k * 2.4) * 0.22]; break;
      case 'give': arms(-1.2, -0.3, -0.2); P.spine[0] += 0.5; break;
      case 'throw': { const m = clamp(k / 0.55); arms(m < 0.75 ? -2.6 * m : -1.2, -0.3, m < 0.75 ? -1.0 : 0); P.spine[0] += m < 0.75 ? -0.35 : 0.45; break; }
      case 'pat': set('armR', -1.15 + wave(7, 0.14), 0, 0.25); set('foreR', -0.2); P.spine[0] += 0.45; P.head[0] += 0.15; y -= 0.05; break;
      case 'dance': { const m = Math.sin(t * 6); y += Math.abs(m) * 0.2; roll = m * 0.18; spin = Math.sin(t * 1.5) * 0.9; set('armL', -0.4, 0, 1.1 + m * 0.7); set('armR', -0.4, 0, -1.1 + m * 0.7); P.legL[0] = -Math.max(0, m) * 0.8; P.legR[0] = -Math.max(0, -m) * 0.8; P.shinL[0] = Math.max(0, m) * 1.1; P.shinR[0] = Math.max(0, -m) * 1.1; P.head[2] = -m * 0.2; break; }
      case 'roar': { const m = Math.sin(clamp(k / 1.7) * 3.14); arms(-0.7, 0.75 * m, -0.5); P.spine[0] -= 0.35 * m; P.head[0] -= 0.45 * m; P.head[2] = wave(30, 0.03); break; }
      case 'smash': { const m = (k % 1.0); const up = m < 0.55 ? m / 0.55 : 1 - (m - 0.55) / 0.2; arms(-2.9 * clamp(up), -0.35, -0.2); P.spine[0] += lerp(0.8, -0.4, clamp(up)); break; }
      case 'cast': { const m = clamp(k / 0.5); arms(-2.5 * m, 0.35 * m + wave(5, 0.1), -0.2); P.head[0] -= 0.3 * m; y += 0.05 * m; this.coat.userData.u.uFlash.value = m * (0.5 + 0.3 * Math.sin(t * 9)); break; }
      case 'squat': y -= 0.3; for (const s of 'LR') { P['leg' + s][0] = -1.15; P['shin' + s][0] = 1.75; P['foot' + s][0] = -0.55; } P.spine[0] = 0.35; P.head = [-0.2 + wave(14, 0.02), 0, 0]; arms(-0.9, -0.3, -1.1); break;
      case 'cower': y -= 0.2; for (const s of 'LR') { P['leg' + s][0] = -0.8; P['shin' + s][0] = 1.3; P['foot' + s][0] = -0.4; } P.spine[0] = 0.55; P.head = [0.35, wave(12, 0.04), 0]; arms(-1.7, -0.1, -1.6); break;
      case 'sleep': y -= 0.52; for (const [s, q] of [['L', 1], ['R', -1]]) { set('leg' + s, -1.5, 0, q * 0.35); set('shin' + s, 0.35); set('foot' + s, 0); } P.spine[0] = 0.5 + breathe * 0.04; P.chest[0] = 0.35 + breathe * 0.04; P.head = [0.5, 0, 0.18]; arms(-0.55, -0.45, -0.6); break;
      case 'look': P.head[2] = Math.sin(t * 1.1) * 0.12; break;
      default: this.coat.userData.u.uFlash.value *= 0.9;
    }
    if (n !== 'cast') this.coat.userData.u.uFlash.value *= Math.exp(-dt * 5);
    if (c.glad > 0 && (n === 'idle' || n === 'look')) { y += Math.abs(Math.sin(t * 7)) * 0.07; P.head[2] = Math.sin(t * 7) * 0.12; }

    // Eyes and head follow whatever has its attention.
    this.headAim ||= new THREE.Vector2(); let ax = 0, ay = 0;
    if (look && !['sleep', 'cower', 'eat', 'dance'].includes(n)) {
      this.look.copy(look); this.group.worldToLocal(this.look); this.look.y -= 2.1;
      if (this.look.z > -0.5) { ay = clamp(Math.atan2(this.look.x, Math.max(0.3, this.look.z)), -0.9, 0.9); ax = clamp(-Math.atan2(this.look.y, Math.hypot(this.look.x, this.look.z)), -0.7, 0.5); }
    }
    this.headAim.set(damp(this.headAim.x, ax, 6, dt), damp(this.headAim.y, ay, 6, dt));
    P.head[0] += this.headAim.x * 0.7; P.head[1] += this.headAim.y * 0.75; P.neck[1] = (P.neck[1] || 0) + this.headAim.y * 0.25;

    const rate = n === 'smash' || n === 'throw' ? 24 : 13;
    for (const name in P) { const o = b[name].rotation, p = P[name]; o.x = dampAngle(o.x, p[0], rate, dt); o.y = dampAngle(o.y, p[1], rate, dt); o.z = dampAngle(o.z, p[2], rate, dt); }
    b.root.position.y = damp(b.root.position.y, y, 14, dt); b.root.rotation.set(damp(b.root.rotation.x, lean, 9, dt), damp(b.root.rotation.y, spin, 9, dt), damp(b.root.rotation.z, roll, 12, dt));
    if (this.wings) for (const w of this.wings) {
      const q = w.userData.k, flap = n === 'dance' || n === 'cast' || c.glad > 0 ? Math.sin(t * 12) * 0.5 : n === 'walk' ? Math.sin(t * 5) * 0.12 : Math.sin(t * 1.3) * 0.06;
      w.rotation.set(0.05 + e * 0.15, q * (0.95 - g * 0.55 - e * 0.25 + flap), q * (0.1 * g - 0.35)); w.scale.setScalar(0.72 + g * 0.42 + e * 0.32); w.userData.mesh.morphTargetInfluences[0] = clamp(e * 1.2);
    }
  }
  dispose() {
    this.group.removeFromParent(); this.mesh.skeleton.dispose();
    this.group.traverse((o) => { if (o.geometry && o.geometry !== bodyCache[this.species]) o.geometry.dispose(); if (o.material && o.material !== paintMat) o.material.dispose(); });
  }
}

let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = r; x.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c); return glowTex;
}
