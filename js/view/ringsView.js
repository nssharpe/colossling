// What a creature's rings do to its body: five kinds of growth in four stages each, and one last thing at ring 40. Everything it
// has is baked into one mesh that rides on its own bones and a few more, so a fully ringed creature costs one mesh, its shadow,
// and one handful of lights. js/sim/rings.js says who has earned what. Everything has three forms: kind, undecided and wicked.
import * as THREE from 'three';
import { clamp, lerp, damp, makeRng, smoothstep } from '../util.js';
import { stagesOf, KIND_IDS, STAGES } from '../sim/rings.js';
import { SPEC, dye, flower, limb, spike, twig, tint } from './creatureView.js';
import { FIT, loft } from './finery.js';

// ---- paint --------------------------------------------------------------------------------------
// Each point knows the part it belongs to, and the spot that part grows out of. So one number a part makes it come up, go in under
// a hat or swap with its wicked form, without a single extra shape to keep. `fx` is the same as on clothes: [glow, sway, shine].
// A glow below 0 only lights up with a miracle, and one above 1 flickers.
const PARTS = 144, // with all five at their last stage there are 135
  TONES = ['', 'main', 'belly', 'accent', 'horn', 'glow', 'magic'];
const GROW = `attribute vec4 root; attribute vec2 more; uniform vec4 uGrow[${PARTS / 4}]; uniform vec3 uHinge; uniform float uFan;
float ringGrow() { int i = int(root.w + .5); return uGrow[i / 4][i % 4]; }
mat2 ringFold() { float a = (more.x > 10. ? more.x - 20. : more.x) * (1. - uFan), c = cos(a), s = sin(a); return mat2(c, s, -s, c); }`,
  PLACE = `#include <begin_vertex>
if (more.x > 10.) transformed = mix(root.xyz, transformed, smoothstep(.25, 1., uFan));
if (more.x != 0.) { transformed -= uHinge; transformed.xy = ringFold() * transformed.xy; transformed = uHinge + transformed * ringGrow() * mix(.56, 1., uFan); }
else transformed = root.xyz + (transformed - root.xyz) * ringGrow();`;
function ringPaint(u) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec3 fx; varying vec3 vFx; uniform float uTime, uStride, uCast, uFlash; uniform vec3 uTone[${TONES.length}];
${GROW}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\nif (more.x != 0.) objectNormal.xy = ringFold() * objectNormal.xy;',
      )
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= uTone[int(more.y + .5)];')
      .replace(
        '#include <begin_vertex>',
        `${PLACE}
vFx = fx; vFx.x = fx.x < 0. ? .12 - fx.x * uCast : fx.x > 1. ? (fx.x - 1.) * uFlash : fx.x;
transformed += fx.y * vec3(.05 * sin(uTime * 1.3 + position.y * 2.) + .05 * uStride * sin(uTime * 7. + position.y * 3.), .02 * sin(uTime * 1.9 + position.x * 4.) + .08 * uStride, -.02 + .035 * sin(uTime * 1.7 + position.x * 5. + position.y * 2.) - uStride * (.16 + .05 * sin(uTime * 8. + position.x * 6.)));`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFx;')
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .2, min(1., vFx.z));',
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vFx.x;',
      );
  };
  m.customProgramCacheKey = () => 'rings';
  return m;
}
function ringShade(u) {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${GROW}`)
      .replace('#include <begin_vertex>', PLACE);
  };
  m.customProgramCacheKey = () => 'rings';
  return m;
}

// Soft lights, mist and rain, in one go: each has its own color, and is added to what's behind it or laid over it.
class Glows {
  constructor(n) {
    const g = new THREE.InstancedBufferGeometry(),
      q = new THREE.PlaneGeometry(1, 1);
    g.setIndex(q.index);
    g.setAttribute('position', q.attributes.position);
    g.instanceCount = 0;
    this.n = n;
    this.at = new Float32Array(n * 4);
    this.ink = new Float32Array(n * 4);
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(this.at, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aInk', new THREE.InstancedBufferAttribute(this.ink, 4).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'attribute vec4 aAt, aInk; varying vec2 vQ; varying vec4 vInk; void main() { vQ = position.xy * 2.; vInk = aInk; vec4 p = modelViewMatrix * vec4(aAt.xyz, 1.); p.xy += position.xy * aAt.w * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * p; }',
        fragmentShader:
          'varying vec2 vQ; varying vec4 vInk; void main() { float d = length(vQ), a = (smoothstep(1., .1, d) * .55 + smoothstep(.4, .05, d) * .45) * vInk.a; if (a < .004) discard; gl_FragColor = vec4(vInk.rgb, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
      }),
    );
    this.mesh.frustumCulled = false;
  }
  begin() {
    this.i = 0;
  }
  put(x, y, z, size, color, see) {
    if (this.i >= this.n || see <= 0.01) return;
    const k = this.i++ * 4;
    this.at.set([x, y, z, size], k);
    this.ink.set([color.r, color.g, color.b, see], k);
  }
  show() {
    const g = this.mesh.geometry;
    g.instanceCount = this.i;
    this.mesh.visible = this.i > 0;
    g.attributes.aAt.needsUpdate = g.attributes.aInk.needsUpdate = true;
  }
}

// ---- making things -------------------------------------------------------------------------------
const TAU = Math.PI * 2,
  V = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0);
const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};
const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mixed = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
// A color is '#rrggbb', or one of its own, which follow its mood: 'accent', or 'accent*#aaaaaa' for a darker one.
function ink(m, color, fx) {
  const [tone, shade] = color[0] === '#' ? ['', color] : color.split('*');
  m.material = dye(shade || '#ffffff');
  m.userData.tone = TONES.indexOf(tone);
  if (fx) m.userData.fx = fx;
  return m;
}
const bit = (g, color, fx) => ink(new THREE.Mesh(g), color, fx);
const group = (...a) => {
  const g = new THREE.Group();
  for (const o of a.flat(9)) if (o) g.add(o);
  return g;
};
const set = (o, [x, y, z], s = 1, turn) => {
  o.position.set(x, y, z);
  if (Array.isArray(s)) o.scale.set(...s);
  else o.scale.setScalar(s);
  if (turn) o.rotation.set(...turn);
  return o;
};
// Stands something on its own up along n, then turns it about itself.
const along = (o, n, spin = 0, s = 1) => {
  o.quaternion.setFromUnitVectors(UP, V.set(...n).normalize());
  o.rotateY(spin);
  if (Array.isArray(s)) o.scale.set(...s);
  else o.scale.multiplyScalar(s);
  return o;
};
// A soft lump that isn't quite round.
function lump(r, seed = 0, rough = 0.1, nu = 8, nv = 6) {
  const g = new THREE.SphereGeometry(r, nu, nv),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    V.fromBufferAttribute(p, i).divideScalar(r);
    const k =
      1 + rough * (Math.sin(V.x * 4.1 + seed * 3.7) + Math.sin(V.y * 3.7 + seed * 1.3) * Math.sin(V.z * 4.3 + seed));
    p.setXYZ(i, V.x * r * k, V.y * r * k, V.z * r * k);
  }
  g.computeVertexNormals();
  return g;
}
// The same with flat sides, for stone.
function rock(r, seed = 0, rough = 0.16) {
  const g = new THREE.IcosahedronGeometry(r, 1),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    V.fromBufferAttribute(p, i).divideScalar(r);
    const k = 1 + rough * Math.sin(V.x * 5.1 + seed * 2.7) * Math.cos(V.y * 4.3 + V.z * 3.1 + seed);
    p.setXYZ(i, V.x * r * k, V.y * r * k, V.z * r * k);
  }
  g.computeVertexNormals();
  g.setIndex([...Array(p.count).keys()]);
  return g;
}
// A feather, leaf or plate, standing on its root. shape(v): how wide it is along its length. cup folds it down the middle.
function blade(
  len,
  w,
  {
    shape = (v) => Math.sin(Math.PI * v ** 0.75) ** 0.7,
    bend = 0,
    side = 0,
    cup = 0.25,
    nu = 4,
    nv = 7,
    color,
    tone,
    fx,
  } = {},
) {
  const m = loft(
    nu,
    nv,
    (u, v) => {
      const x = u * 2 - 1,
        q = w * shape(v);
      return [x * q + side * v * v, len * v - Math.abs(bend) * v * v * 0.35, -bend * v * v + Math.abs(x) * q * cup];
    },
    color || '#ffffff',
    { open: true, fx },
  );
  m.userData.tone = TONES.indexOf(tone || '');
  return m;
}
// A solid one, thick in the middle, for horn, stone and bark.
function plate(
  len,
  w,
  thick,
  { shape = (v) => (1 - v ** 2.4) * (0.72 + 0.5 * v), bend = 0, notch = 0, color, tone, fx } = {},
) {
  const m = loft(
    10,
    6,
    (u, v) => {
      const a = u * TAU,
        q = v >= 1 ? 0 : shape(v),
        nick = notch && Math.round(v * 6) % 2 ? 1 - notch : 1;
      return [Math.cos(a) * w * q * nick, len * v, Math.sin(a) * thick * q - bend * v * v];
    },
    color || '#ffffff',
    { fx },
  );
  m.userData.tone = TONES.indexOf(tone || '');
  return m;
}
// A lock of hair or a vine: round, as fat along its length as rad(v) says, and pulled flat a little. It swings more toward the tip.
function strand(points, rad, rows, c0, c1, sway = 0, flat = 0.7) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
    at = [],
    F = curve.computeFrenetFrames(rows, false);
  for (let j = 0; j <= rows; j++) at.push(curve.getPointAt(j / rows));
  return loft(
    6,
    rows,
    (u, v) => {
      const j = Math.round(v * rows),
        r = j === rows ? 0.001 : rad(v),
        a = u * TAU,
        c = at[j],
        n = F.normals[j],
        b = F.binormals[j];
      return [
        c.x + (n.x * Math.cos(a) * flat + b.x * Math.sin(a)) * r,
        c.y + (n.y * Math.cos(a) * flat + b.y * Math.sin(a)) * r,
        c.z + (n.z * Math.cos(a) * flat + b.z * Math.sin(a)) * r,
      ];
    },
    shade(c0, c1, 1.5),
    { fx: (u, v) => [0, sway * v * v, 0] },
  );
}
// A feather or a ribbon along a path, w(v) wide to each side of it. `side` says which way is sideways.
function strip(points, w, side, rows, color, { cup = 0, fx, tone, over = 2 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const m = loft(
    over,
    rows,
    (u, v) => {
      const c = curve.getPointAt(v),
        x = u * 2 - 1,
        d = typeof side === 'function' ? side(v) : side,
        q = x * w(v);
      return [c.x + d[0] * q, c.y + d[1] * q + cup * Math.abs(q), c.z + d[2] * q];
    },
    color,
    { open: true, fx },
  );
  m.userData.tone = TONES.indexOf(tone || '');
  return m;
}
// Takes the jitter out of points found one by one on a bumpy body.
const smooth = (p) => p.map((q, i) => (i && i < p.length - 1 ? mixed(q, mixed(p[i - 1], p[i + 1], 0.5), 0.5) : q));
const lightUp = (m, fx) => {
  const a = m.geometry.attributes.fx;
  for (let i = 0; i < a.count; i++) a.setXYZ(i, ...fx);
  return m;
};
// A tube through points, as thick at each end as you like.
const rope = (points, r0, r1, color, fx) => bit(twig(points, r0, r1), color, fx);
const shade =
  (a, b, pow = 1) =>
  (u, v) => {
    const c = new THREE.Color(a).lerp(new THREE.Color(b), v ** pow);
    return `#${c.getHexString()}`;
  };

// ---- where things go ----------------------------------------------------------------------------
// tree: where on its back one takes root (x, y), and which way it leans. s: how big things are on it. head: the middle of its head.
// tail: the end of it, and which way that points. orbit: how far out things circle. wide: how far apart its shoulders are.
const SITE = {
  brambuck: {
    horn: [0.78, 0.55, 0.62],
    mane: 1,
    sky: [-0.5, 1.15, -0.45],
    fan: 1.55,
    plume: 1.0,
    magic: ['#2f8fe0', '#4aa8f0'],
    tree: [0.1, 1.72],
    lean: 0.3,
    s: 1,
    head: [0, 2.2, 0.04],
    tail: ['tail1', [0, 1.14, -0.6], [0, 0.55, -1]],
    orbit: 1.02,
    span: [1.05, 1.7],
    half: 0.3,
  },
  puddlefin: {
    horn: [0.5, 0.95, -0.1],
    mane: 1,
    sky: [-0.3, 0.85, -0.3],
    fan: 1.55,
    plume: 0.9,
    magic: ['#f0a52a', '#ffb83a'],
    tree: [0.16, 1.74],
    lean: 0.34,
    s: 0.96,
    head: [0, 2.17, 0.08],
    tail: ['tail2', [0, 0.66, -1.24], [0, 0.35, -1]],
    orbit: 1.02,
    span: [1.12, 1.7],
    half: 0.28,
  },
  owlmoth: {
    horn: [0.95, 0.42, 0.3],
    mane: 1.02,
    sky: [-0.35, 1.0, -0.35],
    fan: 1.6,
    plume: 1.0,
    magic: ['#f2b01e', '#ffbf2e'],
    tree: [0.0, 1.76],
    lean: 0.12,
    s: 0.94,
    head: [0, 2.22, 0.02],
    tail: ['tail1', [0, 0.87, -0.7], [0, 0.4, -1]],
    orbit: 1.05,
    span: [1.05, 1.66],
    half: 0.17,
  },
  kettleback: {
    horn: [0.7, 0.72, 0.1],
    mane: 1.16,
    sky: [-0.3, 0.9, -0.3],
    fan: 1.75,
    plume: 1.0,
    magic: ['#1fb5cf', '#35c6dc'],
    tree: [0.16, 1.55],
    lean: 0.24,
    s: 1.02,
    head: [0, 1.5, 0.45],
    tail: ['tail2', [0, 0.46, -0.86], [0, 0.6, -1]],
    orbit: 1.16,
    span: [0.8, 1.5],
    half: 0.42,
  },
  drowsel: {
    horn: [0.72, 0.75, 0.2],
    mane: 1.16,
    sky: [-0.3, 0.85, -0.3],
    fan: 1.75,
    plume: 1.05,
    magic: ['#6a55e8', '#5b9dff'],
    tree: [0.14, 1.6],
    lean: 0.3,
    s: 1.02,
    head: [0, 1.98, 0.03],
    tail: ['tail1', [0, 0.78, -0.5], [0, 0.6, -1]],
    orbit: 1.14,
    span: [0.9, 1.5],
    half: 0.34,
  },
  gloamhare: {
    horn: [0.85, 0.5, 0.1],
    mane: 0.95,
    sky: [-0.85, 0.75, -0.25],
    fan: 1.5,
    plume: 0.9,
    magic: ['#1fc79a', '#2fd0a6'],
    tree: [0.07, 1.82],
    lean: 0.3,
    s: 0.84,
    head: [0, 2.26, 0.06],
    tail: ['tail1', [0, 1.14, -0.42], [0, 0.6, -1]],
    orbit: 0.9,
    span: [1.25, 1.76],
    half: 0.22,
  },
};
// Everything a part needs to know about the body it's for.
function survey(view) {
  const sp = view.species,
    A = view.mesh.geometry.attributes,
    n = A.position.count,
    at = A.position.array,
    nor = A.normal.array;
  // The outermost bit of the whole body (fur, plates and all) that a line from `o` along `d` comes out by.
  const cast = (o, d, lift = 0, reach = 0.085, max = 9) => {
    d = unit(d);
    let far = -9,
      best = 0;
    for (let i = 0; i < n; i++) {
      const x = at[i * 3] - o[0],
        y = at[i * 3 + 1] - o[1],
        z = at[i * 3 + 2] - o[2],
        t = x * d[0] + y * d[1] + z * d[2];
      if (t <= far || t < 0 || t > max) continue;
      if (x * x + y * y + z * z - t * t < reach * reach) {
        far = t;
        best = i;
      }
    }
    if (far < 0) return reach < 0.5 ? cast(o, d, lift, reach * 1.5, max) : { p: o, n: d, i: 0 };
    return {
      p: plus(plus(o, d, far), d, lift),
      n: [nor[best * 3], nor[best * 3 + 1], nor[best * 3 + 2]],
      i: best,
    };
  };
  const W = view.where,
    S = SITE[sp],
    mid = (y) => (y > W.chest[1] - 0.12 ? 'ribs' : y > W.spine[1] - 0.05 ? 'spine' : 'hips');
  return {
    ...S,
    sp,
    W,
    cast,
    bone: mid,
    fit: FIT[sp],
    eye: SPEC[sp].eye,
    eyeR: SPEC[sp].eyeR,
    crown: SPEC[sp].crown,
    limb: (b) => limb(sp, b),
    // A spot on its back, and which way is out.
    back: (x, y, lift = 0) => cast([x, y, W.chest[2]], [x * 0.35, y > S.span[1] ? 0.35 : 0.08, -1], lift),
    top: 2 * 0 + (SPEC[sp].crown[1] - W.head[1]) * 1.34 + W.head[1], // how high its head comes, as big as it's drawn
    thick: sp === 'drowsel' ? 0.07 : sp === 'kettleback' ? 0.02 : 0,
  };
}
const both = (fn) => {
  fn('L', 1);
  fn('R', -1);
};

// ---- the five kinds -----------------------------------------------------------------------------
// put(stage, { bone, at, side, under, like, to, share }, object). side: 'good', 'mid' or 'evil', or nothing for all three.
// under: what it makes way for ('head', 'neck', 'back', 'arms' or 'legs' when something's worn there, 'garden' when there's a tree).
const GREENS = ['#7fae52', '#94c463', '#6a9c48', '#a5cf72'],
  MURK = ['#4a5136', '#5b5f38', '#3b4230', '#6a5f3e'];
const WAYS = {
  // TENDER. Moss, then a tree, then a garden with a nest in it, then somebody moves in.
  t(put, S) {
    const s = S.s,
      rnd = makeRng(41),
      [lo, hi] = S.span,
      base = S.back(S.tree[0], S.tree[1], -0.05);
    // A blanket of moss, thrown over its back and hanging in tongues.
    const nu = 14,
      nv = 8,
      spots = [];
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const u = (i / nu) * 2 - 1,
          v = j / nv,
          tongue = (0.72 + 0.28 * Math.abs(Math.sin(u * 5.2 + 0.6))) * (1 - 0.4 * u ** 4), // no corners
          x = u * S.half * 1.35 * (1 - 0.3 * v * v),
          y = lerp(hi + 0.1, lerp(hi, lo, 0.62), v * tongue);
        spots.push(S.cast([x * 0.5, y - 0.05, S.W.chest[2]], [x, 0.24 * (1 - v), -0.62], 0, 0.1).p);
      }
    // A fin or a spine comes up through it, and doesn't lift it off like a tent.
    for (let j = 0; j <= nv; j++) {
      const row = spots.slice(j * (nu + 1), (j + 1) * (nu + 1)),
        deep = row.map((p) => -p[2]),
        most = deep.slice().sort((a, b) => a - b)[Math.floor(nu * 0.62)] + 0.025;
      row.forEach((p, i) => (spots[j * (nu + 1) + i] = [p[0], p[1], -Math.min(deep[i], most)]));
    }
    const skin = spots.slice();
    for (let k = 0; k < 2; k++)
      for (let j = 0; j <= nv; j++)
        for (let i = 0; i <= nu; i++) {
          const q = j * (nu + 1) + i,
            near = [i ? q - 1 : q, i < nu ? q + 1 : q, j ? q - nu - 1 : q, j < nv ? q + nu + 1 : q];
          spots[q] = mixed(
            spots[q],
            near.reduce((a, o) => plus(a, spots[o], 0.25), [0, 0, 0]),
            0.6,
          );
        }
    const sheet = (cols) =>
      loft(
        nu,
        nv,
        (u, v) => {
          const i = Math.round(u * nu),
            j = Math.round(v * nv),
            p = spots[j * (nu + 1) + i],
            out = unit([p[0], 0.15, p[2] - S.W.chest[2] + 0.1]),
            off = plus(p, skin[j * (nu + 1) + i], -1), // it lies on the hide, and doesn't hang off it
            far = Math.hypot(...off),
            inside = smoothstep(0, 0.3, Math.min(u, 1 - u, v, 1 - v));
          return plus(
            plus(skin[j * (nu + 1) + i], off, Math.min(1, 0.035 / (far || 1))),
            out,
            lerp(-0.05, 0.05 + 0.025 * Math.sin(i * 2.3 + j * 1.7), inside),
          );
        },
        (u, v, i, j) => cols[(i * 2 + j * 3 + ((i * j) % 3)) % cols.length],
        { open: true },
      );
    const moss = { bone: 'ribs', at: [0, hi, base.p[2]], under: 'back' };
    const sink = (m) => {
      m.position.set(...moss.at.map((v) => -v));
      return group(m);
    };
    put(1, { ...moss, side: 'evil' }, sink(sheet(MURK)));
    put(1, { ...moss, side: 'mid' }, sink(sheet(GREENS)));
    put(1, { ...moss, side: 'good' }, sink(sheet(GREENS.map((c, i) => (i % 2 ? '#b5dd83' : c)))));
    for (let i = 0; i < 11; i++) {
      const u = ((i * 0.382) % 1) * 2 - 1,
        y = lerp(hi + 0.02, lerp(hi, lo, 0.42), (i * 0.618) % 1),
        q = S.back(u * S.half * 1.1, y, 0.03),
        out = unit(plus(q.n, [0, 0.5, -0.4])),
        spec = { bone: 'ribs', at: q.p, under: 'back', step: i < 6 ? 0 : 1 };
      const cushion = (c) => along(set(bit(lump(0.085 * s, i, 0.1, 7, 5), c), [0, 0, 0], [1, 0.6, 1]), out);
      put(1, { ...spec, side: 'mid' }, group(cushion(GREENS[i % 4]), i % 3 ? null : fern(0.2 * s, '#8fc25e', i, out)));
      put(
        1,
        { ...spec, side: 'good' },
        group(
          cushion(GREENS[(i + 1) % 4]),
          i % 2
            ? fern(0.19 * s, '#a7d977', i, out)
            : along(set(flower(['#ffffff', '#ffd9e4', '#fff0b8'][i % 3], 0.13 * s), plus([0, 0, 0], out, 0.06)), out),
        ),
      );
      put(
        1,
        { ...spec, side: 'evil' },
        group(
          cushion(MURK[i % 4]),
          i % 2
            ? along(
                bit(spike(0.025 * s, 0.22 * s, 0.5), '#2a2118', [0, 0, 0.4]),
                plus(out, [Math.sin(i * 2) * 0.5, 0.2, 0]),
              )
            : toadstool(0.075 * s, i % 4 ? '#8c2f3a' : '#b9a46a', out),
        ),
      );
    }

    // The tree. It leans out past its head, so it can be seen from in front.
    const b = base.p,
      tall = S.top - b[1],
      P = (x, y, z) => [x * s, y, z * s],
      fork = P(S.lean * 0.62, tall * 0.62, -0.2),
      crown = P(S.lean * 1.35, tall + 0.1 * s, -0.24),
      second = P(S.lean * 0.1 - 0.16, tall * 0.94, -0.36),
      T = { bone: 'chest', at: b, under: 'tree' };
    const trunk = (c) => [
      rope(
        [[0, -0.06, 0.04], P(0.03, tall * 0.2, -0.14), P(S.lean * 0.3, tall * 0.42, -0.2), fork],
        0.085 * s,
        0.055 * s,
        c,
      ),
      rope([fork, mixed(fork, crown, 0.5), crown], 0.055 * s, 0.028 * s, c),
      rope([mixed([0, 0, 0], fork, 0.72), P(S.lean * 0.1, tall * 0.68, -0.32), second], 0.045 * s, 0.022 * s, c),
      // It holds on.
      ...[-1, 0, 1].map((k) =>
        rope(
          [
            [k * 0.02, 0.07 * s, -0.02],
            [k * 0.09 * s, 0.0, -0.05],
            [k * 0.16 * s, -0.13 * s, 0.0],
          ],
          0.038 * s,
          0.014 * s,
          c,
        ),
      ),
    ];
    const canopy = (at, r, cols, seed) =>
      [
        [0, 0, 0, 1],
        [0.72, -0.2, 0.12, 0.68],
        [-0.7, -0.14, 0.05, 0.7],
        [0.1, 0.5, -0.1, 0.72],
        [-0.15, -0.1, 0.62, 0.62],
        [0.2, -0.16, -0.66, 0.66],
      ].map(([x, y, z, k], i) =>
        set(
          bit(lump(r * k, seed + i, 0.07, 11, 8), cols[i % cols.length]),
          plus(at, [x * r, y * r, z * r]),
          [1, 0.86, 1],
        ),
      );
    const SPRING = ['#ffd3de', '#fff1ee', '#ffc1d2'];
    put(
      2,
      { ...T, side: 'mid' },
      group(trunk('#7a5a3c'), canopy(crown, 0.26 * s, ['#7cab50', '#90c05f', '#6b9a46'], 3)),
    );
    put(
      2,
      { ...T, side: 'good' },
      group(
        trunk('#9a7450'),
        canopy(crown, 0.28 * s, SPRING, 5),
        [0, 1, 2, 3, 4].map((i) => {
          const a = i * 1.257 + 0.3,
            d = [Math.sin(a) * 0.8, 0.35 + 0.3 * (i % 2), Math.cos(a) * 0.8];
          return along(set(flower('#ffffff', 0.15 * s), plus(crown, d, 0.3 * s)), d);
        }),
      ),
    );
    put(
      2,
      { ...T, side: 'evil' },
      group(
        trunk('#2b2420'),
        [
          [0.3, 0.3, 0.1],
          [-0.24, 0.34, 0.12],
          [0.1, 0.42, -0.2],
          [0.36, 0.08, -0.16],
          [-0.3, 0.1, -0.1],
        ].map((d, i) =>
          rope(
            [
              crown,
              plus(crown, [d[0] * 0.6, d[1] * 0.3, d[2]], s),
              plus(crown, d, s),
              plus(crown, [d[0] * 0.7, d[1] * 1.3, d[2] * 1.2], s),
            ],
            0.03 * s,
            0.006,
            i % 2 ? '#2b2420' : '#3a2f28',
          ),
        ),
        [0, 1, 2, 3].map((i) => {
          const d = [Math.sin(i * 1.7) * 0.28, 0.12 + 0.07 * i, Math.cos(i * 1.7) * 0.16];
          return set(
            blade(0.13 * s, 0.045 * s, { bend: 0.05, color: i % 2 ? '#8c2a2f' : '#b2453a' }),
            plus(crown, d, s),
            1,
            [2.4, i, 0.3],
          );
        }),
      ),
    );

    // Another head of leaves on it, and then some fruit.
    put(2, { ...T, side: 'mid', step: 1 }, group(canopy(second, 0.2 * s, ['#8cbb5a', '#74a34b'], 9)));
    put(2, { ...T, side: 'mid', step: 2 }, group(fruit(crown, 0.27 * s, '#d9703f', 6)));
    put(2, { ...T, side: 'good', step: 1 }, group(canopy(second, 0.22 * s, ['#fff1ee', '#ffd3de'], 12)));
    put(2, { ...T, side: 'good', step: 2 }, group(fruit(crown, 0.3 * s, '#ffb23f', 6)));
    put(
      2,
      { ...T, side: 'evil', step: 1 },
      group(
        [
          [0.2, 0.22, 0.1],
          [-0.26, 0.2, -0.02],
          [0.02, 0.32, -0.16],
        ].map((d) =>
          rope([second, plus(second, [d[0], d[1] * 0.3, d[2]], s), plus(second, d, s)], 0.022 * s, 0.005, '#2b2420'),
        ),
      ),
    );
    put(2, { ...T, side: 'evil', step: 2 }, group(thorns(crown, 0.3 * s)));

    // The garden: things growing all around the tree, and a nest in it.
    const nest = plus(crown, [0.02 * s, 0.21 * s, 0.02]); // on the very top, where everybody can see it
    for (const side of ['good', 'mid', 'evil'])
      put(3, { ...T, side }, group(set(nested(side, s), side === 'evil' ? plus(nest, [0, -0.1 * s, 0]) : nest, 1.3)));
    for (let i = 0; i < 8; i++) {
      const u = i / 7 - 0.5,
        x = u * S.half * 2.5,
        q = S.back(x, lerp(hi, lo, 0.02 + 0.26 * Math.abs(Math.sin(i * 2.1))), 0.05),
        out = unit(plus(q.n, [u * 0.6, 0.8, -0.3])),
        spec = { bone: 'ribs', at: q.p, under: 'back', step: i % 4 === 1 ? 1 : 0 },
        big = (0.1 + 0.03 * (i % 3)) * s;
      put(
        3,
        { ...spec, side: 'mid' },
        group(
          bush(big, ['#6f9f4a', '#87b558'], i),
          i % 2 ? fern(0.26 * s, '#97c866', i, out) : fruit([0, 0.03, 0], big, '#c9483f', 4),
        ),
      );
      put(
        3,
        { ...spec, side: 'good' },
        group(
          bush(big, ['#9bd06b', '#84bf5b'], i),
          i % 2
            ? tulip(0.26 * s, ['#ff9db5', '#ffd873', '#c9b2ff', '#ffffff'][i >> 1], out)
            : blooms(big, ['#ffffff', '#ffd9a0', '#ffc2d1'][i % 3], i),
        ),
      );
      put(
        3,
        { ...spec, side: 'evil' },
        group(bramble(0.24 * s, i, out), i % 2 ? null : toadstool(0.1 * s, '#7d2f46', out)),
      );
    }

    // Somebody has moved in. Each house has a ledge of its own, and somebody's home.
    const plots = [
      [-0.78, 0.2, 1.05, 0.25],
      [0.72, 0.36, 0.95, -0.3],
      [-0.4, 0.64, 1, 0.1],
      [0.42, 0.88, 0.85, -0.12],
    ];
    plots.forEach(([u, v, k, tilt], i) => {
      const q = S.back(u * S.half, lerp(hi, lo, v), 0.04),
        out = unit([q.n[0] * 0.8, 0, Math.min(-0.5, q.n[2])]),
        turn = Math.atan2(out[0], out[2]),
        at = plus(q.p, out, 0.05 * s),
        spec = { bone: 'ribs', at, under: 'back' };
      for (const side of ['good', 'mid', 'evil']) {
        const h = house(side, i, s * k);
        h.rotation.set(0, turn, side === 'evil' ? tilt : 0, 'YXZ');
        put(4, { ...spec, side, light: [side === 'evil' ? '#ff6a3a' : '#ffc46a', plus(at, out, 0.09 * s), 0.8] }, h);
      }
    });
    // A string of lanterns, from the tree to the lowest house.
    const end = S.back(0.42 * S.half, lerp(hi, lo, 0.8), 0.2).p,
      start = plus(b, plus(second, [0, -0.06, -0.1])),
      line = (t) => plus(mixed(start, end, t), [0, -0.2 * Math.sin(t * Math.PI) * s, -0.16 * Math.sin(t * Math.PI)]);
    put(
      4,
      { bone: 'chest', at: start, under: 'back' },
      group(
        rope(
          [0, 0.33, 0.66, 1].map((t) => plus(line(t), start, -1)),
          0.007,
          0.007,
          '#4a3a2c',
        ),
        [0.2, 0.4, 0.6, 0.8].map((t, i) =>
          set(
            bit(
              new THREE.SphereGeometry(0.034 * s, 6, 5),
              ['#ffd873', '#ff9f6a', '#ffe9a6', '#ff9f6a'][i],
              [0.9, 0, 0],
            ),
            plus(plus(line(t), start, -1), [0, -0.035, 0]),
            [1, 1.25, 1],
          ),
        ),
      ),
    );
  },

  // WILD. Brows and scars, then fists and horns, then a ridge of plates, then a mane like a storm.
  w(put, S) {
    const s = S.s,
      [ex, ey, ez] = S.eye,
      R = S.eyeR;
    // Each brow is one thick sweep of hair, lying along the bone and sticking out past the end of it.
    both((q, k) => {
      for (let i = 0; i < 7; i++) {
        const t = i / 6,
          at = [
            (ex + (t - 0.5) * R * 2.1) * k,
            ey + R * (0.95 + 0.3 * Math.sin(0.35 + t * 2.3)),
            ez + R * (0.78 - 0.62 * t),
          ],
          len = R * (1.15 + 0.75 * t);
        for (const [side, c, lift, drop, fat] of [
          ['good', i % 2 ? 'belly' : 'belly*#ece2d4', 0.62, 0, 0.42],
          ['mid', i % 2 ? 'main*#6e645e' : 'main*#857a72', 0.42, 0, 0.42],
          ['evil', i % 2 ? 'horn' : 'horn*#c8b8b8', 0.3, 0.42 * (1 - t), 0.46],
        ]) {
          const [tone, col] = c.split('*'),
            m = plate(len, R * fat, R * 0.3, {
              bend: -0.3 * len,
              shape: (v) => (1 - v ** 2.2) * (0.8 + 0.4 * v),
              tone,
              color: col || '#ffffff',
              fx: [0, 0, side === 'evil' ? 0.4 : 0],
            });
          put(
            1,
            { bone: 'head', at: plus(at, [0, -drop * R, drop * R * 0.5]), side },
            along(group(m), [(0.55 + 0.6 * t) * k, lift + (i === 0 ? 0.3 : 0), 0.34 - 0.5 * t]),
          );
        }
      }
    });
    // Old scars, lying flat in its hide: three of them, raked across its front.
    const scar = (from, to, aim, w, bone, max, step) => {
      const rows = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8,
          c = mixed(from, to, t),
          a = unit([to[1] - from[1], from[0] - to[0], 0]),
          half = w * Math.sin(Math.PI * (0.06 + 0.88 * t)) ** 0.7;
        rows.push([-1, 0, 1].map((j) => S.cast(plus(c, a, j * half), aim, j ? -0.004 : 0.008, 0.045, max).p));
      }
      const at = rows[4][1];
      put(
        1,
        { bone, at, step },
        group(
          ink(
            loft(
              2,
              8,
              (u, v) => plus(rows[Math.round(v * 8)][Math.round(u * 2)], at, -1),
              (u) => (u === 0.5 ? '#ffffff' : '#e0a898'),
              { open: true },
            ),
            'belly*#ffd9cc',
          ),
        ),
      );
    };
    const fur = S.sp === 'drowsel';
    if (!fur)
      for (let i = 0; i < 3; i++) {
        const y = S.W.chest[1] - 0.02 - i * 0.075,
          x = S.fit.rib[0];
        scar(
          [-x * 0.28, y + 0.11, S.W.chest[2]],
          [-x * 0.78, y - 0.06, S.W.chest[2]],
          [0, 0, 1],
          0.026,
          'ribs',
          2,
          i > 1 ? 1 : 0,
        );
      }

    // Knuckles like boulders, shag around the wrists, and the beginnings of horns.
    both((q, k) => {
      const F = S.limb('foreF' + q),
        dir = unit(plus(F.b, F.a, -1)),
        r = F.r2 ?? F.r,
        hand = S.W['hand' + q],
        top = unit([0.62 * k, 0.78, 0.06]),
        out = unit(plus(top, dir, -(top[0] * dir[0] + top[1] * dir[1] + top[2] * dir[2]))),
        fore = unit([
          dir[1] * out[2] - dir[2] * out[1],
          dir[2] * out[0] - dir[0] * out[2],
          dir[0] * out[1] - dir[1] * out[0],
        ]),
        bump = (along1, across, size, flat, seed) => {
          const d = unit(plus(plus(out, fore, across), dir, along1 * 0.5)),
            p = S.cast(plus(hand, dir, along1 * r), d, -size * 0.35, 0.07, 0.5);
          put(
            2,
            { bone: 'hand' + q, at: p.p },
            along(set(bit(lump(size, seed, 0.07, 9, 7), 'horn*#f4ece2', [0, 0, 0.35]), [0, 0, 0], [1, flat, 1]), d),
          );
        };
      bump(0.1, 0, r * 0.74, 0.62, 2); // one great plate over the back of the hand
      for (const a of [-0.8, 0, 0.8]) bump(1.05, a, r * 0.42, 0.9, 5 + a);
      const e1 = unit([-dir[1] * k, dir[0] * k, 0]),
        e2 = unit([dir[1] * e1[2] - dir[2] * e1[1], dir[2] * e1[0] - dir[0] * e1[2], dir[0] * e1[1] - dir[1] * e1[0]]);
      for (let row = 0; row < 2; row++)
        for (let i = 0; i < 11; i++) {
          const a = ((i + row * 0.5) / 11) * TAU,
            d = plus(
              e1.map((v) => v * Math.cos(a)),
              e2,
              Math.sin(a),
            ),
            at = plus(plus(F.b, dir, -0.03 - row * 0.1), d, r * 0.8 + S.thick);
          for (const [side, c] of [
            ['good', (i + row) % 2 ? 'belly' : 'main*#f4ece0'],
            ['mid', (i + row) % 2 ? 'main*#a2968b' : 'main*#857a70'],
            ['evil', (i + row) % 2 ? 'horn' : 'accent*#8a7a80'],
          ]) {
            const [tone, col] = c.split('*');
            put(
              2,
              { bone: 'foreF' + q, at, side, under: 'arms', step: row },
              along(
                group(
                  plate((0.2 + 0.03 * (i % 3)) * s, 0.068 * s, 0.045 * s, {
                    bend: -0.03,
                    shape: (v) => (1 - v ** 2) * (0.85 + 0.35 * v),
                    tone,
                    color: col || '#ffffff',
                  }),
                ),
                plus(d, dir, -1.9),
              ),
            );
          }
        }
      const h = S.cast(
        S.head,
        S.horn.map((v, i) => (i ? v : v * k)),
        -0.05,
        0.07,
        0.75,
      );
      put(
        2,
        { bone: 'head', at: h.p, side: 'mid' },
        along(bit(spike(0.066, 0.21, 0.22), 'horn*#fff6ea', [0, 0, 0.4]), [0.8 * k, 1, 0.1]),
      );
      put(
        2,
        { bone: 'head', at: h.p, side: 'good' },
        along(
          group(
            bit(spike(0.07, 0.2, 0.1), 'horn*#fff8ea', [0, 0, 0.5]),
            set(bit(new THREE.TorusGeometry(0.052, 0.016, 5, 12), 'glow', [0.25, 0, 0.5]), [0, 0.07, 0], 1, [
              Math.PI / 2,
              0,
              0,
            ]),
          ),
          [0.8 * k, 1, 0.1],
        ),
      );
      put(
        2,
        { bone: 'head', at: h.p, side: 'evil' },
        along(bit(spike(0.075, 0.32, 0.55), 'horn*#ffffff', [0, 0, 0.6]), [1 * k, 0.8, 0.3]),
      );
    });

    // The ridge: broad plates on edge, one after another, down its neck, its back and its tail. It parts around a garden, if there is one.
    const row = [],
      nape = S.cast([0, S.W.neck[1] + 0.05, S.W.neck[2]], [0, 0.35, -1], -0.06, 0.085, 0.8),
      [lo, hi] = S.span;
    row.push(['neck', nape.p, [0, 1, -0.95], 0.27]);
    for (let i = 0; i < 5; i++) {
      const t = i / 4,
        q = S.back(0, lerp(hi, lo - 0.1, t), -0.07);
      row.push(['ribs', q.p, [0, 1 - 0.55 * t, -1], [0.4, 0.5, 0.48, 0.38, 0.29][i]]);
    }
    const [tb, tp, td] = S.tail,
      root = S.W.tail1;
    for (let i = 0; i < 3; i++) {
      const t = 0.3 + i * 0.3,
        q = S.cast(mixed(root, tp, t), [0, 1, -0.1], -0.05, 0.06, 0.4);
      row.push([t < 0.6 ? 'tail1' : tb, q.p, [0, 1, td[2] * 0.7], 0.24 - i * 0.045]);
    }
    row.forEach(([bone, p, d, h], i) => {
      const k = i % 2 ? 1 : -1,
        spec = {
          bone,
          at: plus(p, [k * 0.045 * s, 0, 0]),
          under: bone === 'ribs' ? 'garden' : 'back',
          step: i > 5 ? 1 : 0,
        },
        way = plus(d, [k * 0.16, 0, 0]),
        fin = (len, w, thick, o) =>
          along(
            group(
              plate(len, w, thick, {
                shape: (v) => (0.72 + 0.9 * v - 1.5 * v * v) * (v > 0.96 ? 0.6 : 1) + 0.06,
                ...o,
              }),
            ),
            way,
            Math.PI / 2,
          );
      put(3, { ...spec, side: 'mid' }, fin(h, h * 0.44, 0.045, { tone: 'horn', color: shade('#e6ded4', '#ffffff') }));
      put(
        3,
        { ...spec, side: 'good' },
        group(
          fin(h * 0.96, h * 0.46, 0.045, { tone: 'accent', color: shade('#e4ece0', '#ffffff') }),
          fin(h * 0.7, h * 0.26, 0.056, { tone: 'glow', color: '#fff4d8' }),
        ),
      );
      put(
        3,
        { ...spec, side: 'evil' },
        group(
          fin(h * 1.14, h * 0.46, 0.04, {
            tone: 'horn',
            notch: 0.3,
            shape: (v) => (1 - v ** 1.5) * (0.85 + 0.35 * v),
            bend: 0.07,
            fx: [0, 0, 0.5],
          }),
          fin(h * 0.72, h * 0.16, 0.05, { tone: 'glow', shape: (v) => 1 - v, fx: [0.55, 0, 0] }),
        ),
      );
    });
    both((q, k) => {
      const F = S.limb('foreF' + q),
        d = unit(plus(F.b, F.a, -1)),
        out = unit([0.7 * k, 0.7, -0.45]);
      for (let i = 0; i < 2; i++) {
        const p = plus(mixed(F.a, F.b, 0.02 + i * 0.3), out, F.r * 0.6 + S.thick),
          m = (o) =>
            along(
              group(
                plate((0.32 - i * 0.07) * s, 0.13 * s, 0.035, { shape: (v) => (1 - v ** 1.7) * (0.9 + 0.3 * v), ...o }),
              ),
              plus(out, d, -0.7),
              k > 0 ? 0.6 : -0.6,
            ),
          spec = { bone: 'foreF' + q, at: p, under: 'arms', step: 2 };
        put(2, { ...spec, side: 'mid' }, m({ tone: 'horn' }));
        put(2, { ...spec, side: 'good' }, m({ tone: 'accent' }));
        put(2, { ...spec, side: 'evil' }, m({ tone: 'horn', notch: 0.3, bend: 0.05, fx: [0, 0, 0.5] }));
      }
    });

    // The mane: three thick layers of it around its neck, blown outward and back, darkest underneath, with the weather still in it.
    const N = S.W.neck,
      rnd = makeRng(17);
    for (let ring = 0; ring < 3; ring++)
      for (let i = 0; i < 16; i++) {
        const t = (i + (ring % 2) * 0.5) / 16,
          a = lerp(0.66, TAU - 0.66, t),
          bk = (1 - Math.cos(a)) / 2, // 0 in front, 1 behind
          d = [Math.sin(a), 0, Math.cos(a)],
          q = S.cast(
            [0, N[1] + [0.03, -0.08, -0.18][ring] + 0.1 * bk, N[2] - 0.02],
            [d[0], 0.12, d[2]],
            -0.08,
            0.1,
            0.9,
          ),
          len = (0.5 + 0.2 * bk + rnd() * 0.16) * [1.08, 1, 0.86][ring] * s * S.mane,
          up = [0.95, 0.42, -0.1][ring] + 0.25 * bk,
          wave = (rnd() - 0.5) * 0.5,
          // A wicked one stoops, so what's blown back from it stands up already. The others need it lifted.
          path = (k, lift, curl) => {
            const c = Math.cos(lift * bk),
              n = Math.sin(lift * bk);
            return [
              [0, 0, 0],
              [d[0] * 0.42 + wave * d[2] * 0.2, up * 0.24 + 0.03, d[2] * 0.42 - 0.03],
              [d[0] * 0.8 - wave * d[2] * 0.3, up * 0.42 + 0.04, d[2] * 0.68 - 0.2],
              [
                d[0] * (0.98 + curl * 0.2) + wave * d[2] * 0.5,
                up * 0.42 + 0.14 - curl * 0.1,
                d[2] * 0.72 - 0.52 + curl * 0.3,
              ],
            ].map(([x, y, z]) => [x * len * k, (y * c - z * n) * len * k, (z * c + y * n) * len * k]);
          },
          spec = { bone: ring ? 'ribs' : 'chest', at: q.p, under: 'mane' };
        for (const [side, c0, c1, k, fat, lift, curl] of [
          ['mid', ['#4a586c', '#61718a', '#53627a'][(i + ring) % 3], '#dbe4ec', 0.95, 0.118, 1.05, 0.35],
          ['good', ['#dc9440', '#f0b85e', '#e6a84e'][(i + ring) % 3], '#fff6de', 0.9, 0.132, 1.1, 1],
          ['evil', ['#15131f', '#26213a', '#1c1930'][(i + ring) % 3], '#7468b0', 1.12, 0.1, 0, 0],
        ])
          put(
            4,
            { ...spec, side },
            strand(
              path(k, lift, curl),
              (v) =>
                fat *
                s *
                S.mane ** 0.5 *
                Math.sin(Math.PI * Math.min(1, 0.24 + 0.76 * v)) ** 0.75 *
                (side === 'evil' ? 1 - 0.22 * Math.sin(v * 22) : 1),
              7,
              c0,
              c1,
              0.6,
              0.5,
            ),
          );
        if (i % 5 === 1 && ring < 2)
          for (const [side, c] of [['evil', '#cdb6ff']])
            put(
              4,
              { ...spec, at: plus(q.p, d, 0.16), side },
              along(bolt(len * 0.9, 0.036 * s, c, i), [d[0], up * 0.5 + 0.5, d[2] - 0.3], i),
            );
      }
  },

  // SPELLBOUND. Markings, then stones that circle it, then a ring of light, then weather of its own.
  b(put, S) {
    const s = S.s,
      W0 = S.fit.rib[0],
      MARK = [-1.5, 0, 0.3];
    both((q, k) => {
      for (const [bone, t0, t1, under] of [
        ['foreF', 0.1, 0.78, 'arms'],
        ['shin', 0.14, 0.72, 'legs'],
      ]) {
        const F = S.limb(bone + q);
        if (!F?.b || (S.sp === 'drowsel' && bone === 'shin')) continue; // its shins are lost in the fur
        const d = unit(plus(F.b, F.a, -1)),
          e1 = unit([d[1], -d[0], 0]),
          e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]],
          way = (a) =>
            plus(
              e1.map((v) => v * Math.cos(a)),
              e2,
              Math.sin(a),
            ),
          // How far out its skin is, evened out so that a line on it neither sinks in nor wobbles.
          T = 6,
          A = 12;
        let far = Array.from({ length: T * A }, (_, n) => {
          const c = mixed(F.a, F.b, lerp(t0, t1, Math.floor(n / A) / (T - 1))),
            w = way(((n % A) / A) * TAU),
            p = S.cast(c, w, 0, 0.05, lerp(F.r, F.r2 ?? F.r, 0.5) * 1.3 + S.thick * 2).p;
          return Math.min(
            Math.hypot(...plus(p, c, -1)),
            lerp(F.r, F.r2 ?? F.r, 0.5) * (S.sp === 'kettleback' && bone === 'shin' ? 1 : 1.3) + 0.03,
          ); // short legs, and a lot of belly
        });
        for (let n = 0; n < 2; n++)
          far = far.map((v, i) => {
            const j = Math.floor(i / A),
              a = i % A,
              of = (jj, aa) => far[Math.max(0, Math.min(T - 1, jj)) * A + ((aa + A) % A)];
            return Math.max(v, (of(j, a - 1) + of(j, a + 1) + of(j - 1, a) + of(j + 1, a) + v * 2) / 6);
          });
        const on = (v, a) => {
            const x = Math.max(0, Math.min(T - 1.001, v * (T - 1))),
              y = ((((a / TAU) * A) % A) + A) % A,
              j = Math.floor(x),
              i = Math.floor(y),
              of = (jj, ii) => far[jj * A + (ii % A)],
              r = lerp(lerp(of(j, i), of(j, i + 1), y - i), lerp(of(j + 1, i), of(j + 1, i + 1), y - i), x - j);
            return plus(mixed(F.a, F.b, lerp(t0, t1, v)), way(a), r + 0.006);
          },
          at = mixed(F.a, F.b, (t0 + t1) / 2),
          spec = { bone: bone + q, at, under },
          lit = (m) => ((m.userData.tone = TONES.indexOf('magic')), lightUp(m, MARK)),
          line = (fn, n, w0, w1 = w0) =>
            lit(
              strand(
                Array.from({ length: n + 1 }, (_, i) => plus(fn(i / n), at, -1)),
                (v) => lerp(w0, w1, v),
                n * 2,
                '#ffffff',
                '#ffffff',
                0,
                0.9,
              ),
            ),
          hoop = (v, w, jag = 0) => line((t) => on(v + (jag && Math.round(t * 12) % 2 ? jag : 0), t * TAU), 12, w),
          dot = (v, a, r) => set(bit(new THREE.SphereGeometry(r, 8, 6), 'magic', MARK), plus(on(v, a), at, -1));
        // Kind ones wind up and end in a curl. Wicked ones jag. The rest are two neat bands with beads between.
        put(
          1,
          { ...spec, side: 'good' },
          group(
            line((t) => on(1 - t * 0.55, (0.5 + t * 6.6) * k), 14, 0.024, 0.017),
            line(
              (t) =>
                on(
                  0.3 - Math.sin(t * 5) * 0.3 * (1 - t * 0.6),
                  (7.5 + (1 - Math.cos(t * 5)) * 0.5 * (1 - t * 0.5)) * k,
                ),
              9,
              0.019,
              0.012,
            ),
          ),
        );
        put(
          1,
          { ...spec, side: 'mid' },
          group(
            hoop(1, 0.022),
            hoop(0.2, 0.022),
            [0, 1, 2, 3, 4, 5].map((i) => dot(0.6, (i / 6) * TAU, i % 2 ? 0.026 : 0.04)),
          ),
        );
        put(1, { ...spec, side: 'evil' }, group(hoop(0.7, 0.026, 0.3), hoop(0.1, 0.02), hoop(0.3, 0.014, 0.2)));
      }
    });
    // And one on its chest: a curl, a sun or an eye.
    const c0 = [0, lerp(S.W.belly[1], S.W.chest[1], 0.55), S.W.chest[2]],
      size = 0.18 * Math.min(1.15, W0 / 0.42) * s,
      onto = (x, y) => S.cast([x * 0.6, c0[1] + y, c0[2]], [x * 0.9, 0, 1], 0.004, 0.06, 1.2).p,
      heart = onto(0, 0),
      draw = (fn, n, w) => {
        const m = strand(
          smooth(Array.from({ length: n }, (_, i) => plus(onto(...fn(i / (n - 1))), heart, -1))),
          () => w,
          n * 2,
          '#ffffff',
          '#ffffff',
          0,
          0.8,
        );
        m.userData.tone = TONES.indexOf('magic');
        return lightUp(m, MARK);
      },
      chest = { bone: 'ribs', at: heart, cling: true, step: 1 };
    put(
      1,
      { ...chest, side: 'good' },
      group(
        draw((t) => [Math.cos(t * 11) * size * (1 - t * 0.85), Math.sin(t * 11) * size * (1 - t * 0.85)], 22, 0.017),
      ),
    );
    put(
      1,
      { ...chest, side: 'mid' },
      group(
        draw((t) => [Math.cos(t * TAU) * size * 0.6, Math.sin(t * TAU) * size * 0.6], 13, 0.017),
        [0, 1, 2, 3, 4, 5].map((i) =>
          draw(
            (t) => [
              Math.cos(i * 1.047 + 0.52) * size * lerp(0.85, 1.2, t),
              Math.sin(i * 1.047 + 0.52) * size * lerp(0.85, 1.2, t),
            ],
            3,
            0.017,
          ),
        ),
      ),
    );
    put(
      1,
      { ...chest, side: 'evil' },
      group(
        [1, -1].map((j) =>
          draw((t) => [lerp(-1.15, 1.15, t) * size, j * Math.sin(t * Math.PI) * size * 0.62], 9, 0.018),
        ),
        draw((t) => [0, lerp(-0.45, 0.45, t) * size], 4, 0.032),
      ),
    );

    // Stones. They keep to their places, more or less.
    const R = S.orbit;
    [0, 1, 2, 3, 4].forEach((i) => {
      const a = (i / 5) * TAU,
        at = [
          Math.sin(a) * R * (1 + 0.06 * (i % 2)),
          [0.1, -0.16, 0.24, -0.04, 0.16][i],
          Math.cos(a) * R * (1 + 0.06 * (i % 2)),
        ],
        r = [0.15, 0.115, 0.13, 0.16, 0.105][i] * s,
        vein = () =>
          set(
            bit(new THREE.TorusGeometry(r, r * 0.13, 4, 12), 'magic', [-1.2, 0, 0.4]),
            [0, 0, 0],
            [1, 1.1, 1],
            [i, i * 2, i * 0.7],
          ),
        spec = { bone: 'orbit', at, step: Math.max(0, i - 2) }; // three to begin with
      put(
        2,
        { ...spec, side: 'mid' },
        group(set(bit(rock(r, i), ['#8d9097', '#a19c94', '#7c828c'][i % 3]), [0, 0, 0], [1, 1.15, 0.95]), vein()),
      );
      put(
        2,
        { ...spec, side: 'good' },
        group(
          set(bit(lump(r, i, 0.07, 10, 7), ['#efe9da', '#d9e6e0', '#f3dfd2'][i % 3]), [0, 0, 0], [1, 0.95, 1]),
          vein(),
          i % 2 ? null : set(bit(lump(r * 0.72, i, 0.1, 8, 5), '#8fc25e'), [0, r * 0.52, 0], [1.1, 0.62, 1.1]),
          i % 2 ? null : along(set(flower('#ffffff', r * 0.7), [0, r * 0.98, 0]), [0.2, 1, 0.3]),
        ),
      );
      put(
        2,
        { ...spec, side: 'evil' },
        group(
          along(bit(rock(r, i, 0.3), '#2a2630', [0, 0, 0.3]), [Math.sin(i), 1, Math.cos(i)], 0, [0.8, 1.7, 0.7]),
          vein(),
        ),
      );
    });

    // The ring of light.
    const big = R * 1.26,
      hoop = (r, w, fx, color = 'magic') => bit(new THREE.TorusGeometry(r, w, 5, 56).rotateX(Math.PI / 2), color, fx),
      round = (n, r, fn) =>
        Array.from({ length: n }, (_, i) =>
          set(fn(i), [Math.sin((i / n) * TAU) * r, 0, Math.cos((i / n) * TAU) * r], 1, [0, (i / n) * TAU, 0]),
        ),
      ring = { bone: 'hoop', at: [0, 0, 0] },
      LIT = [0.62, 0, 0];
    put(
      3,
      { ...ring, side: 'mid' },
      group(
        hoop(big, 0.028, LIT),
        hoop(big * 0.91, 0.011, LIT),
        round(12, big * 0.955, (i) =>
          bit(new THREE.SphereGeometry(i % 3 ? 0.026 : 0.055, 7, 5), i % 3 ? 'magic' : '#ffffff', LIT),
        ),
      ),
    );
    put(
      3,
      { ...ring, side: 'good' },
      group(
        hoop(big, 0.03, LIT),
        round(20, big, () => blade(0.2, 0.06, { bend: 0.05, tone: 'magic', fx: LIT })).map(
          (o, i) => (o.rotateX(i % 2 ? 1.05 : 2.1), o.rotateZ(0.9), o),
        ),
        round(5, big, () => bit(new THREE.SphereGeometry(0.06, 8, 6), '#ffffff', LIT)),
      ),
    );
    put(
      3,
      { ...ring, side: 'evil' },
      group(
        hoop(big, 0.03, LIT),
        hoop(big * 0.92, 0.014, [0.4, 0, 0]),
        round(20, big, () => bit(spike(0.036, 0.2, 0.3), 'magic', LIT)).map(
          (o, i) => (o.rotateX(i % 2 ? Math.PI / 2 : -Math.PI / 2), o.rotateZ(0.35), o),
        ),
      ),
    );

    // Weather. The cloud keeps up with it, and the rest comes out of the cloud.
    const cloud = (cols, k = 1) =>
      [
        [0, 0, 0, 0.27],
        [0.29, -0.03, 0.03, 0.2],
        [-0.29, -0.02, -0.02, 0.21],
        [0.11, 0.15, -0.04, 0.2],
        [-0.14, 0.13, 0.04, 0.18],
        [0.5, -0.07, 0, 0.13],
        [-0.5, -0.07, 0.02, 0.14],
      ].map(([x, y, z, r], i) =>
        set(
          bit(lump(r * k, i * 1.7, 0.06, 10, 7), cols[i % cols.length], [0.05, 0, 0]),
          [x * k, y * k, z * k],
          [1, 0.8, 0.85],
        ),
      );
    const sky = { bone: 'sky', at: [0, 0, 0] };
    put(4, { ...sky, side: 'mid' }, group(cloud(['#dfe6ec', '#c6d2dc', '#d3dce4'])));
    const bow = ['#ff7f7a', '#ffb44c', '#ffe96a', '#86d873', '#6ab4ff', '#b48cff'].map((c, i) =>
      bit(new THREE.TorusGeometry(0.72 - i * 0.05, 0.027, 4, 26, Math.PI), c, [0.22, 0, 0]),
    );
    put(
      4,
      { ...sky, side: 'good' },
      group(
        cloud(['#ffffff', '#f4f8fb']),
        set(group(bow), [0.56, -0.12, -0.05], 1, [0, 0.12, 0]),
        set(group(cloud(['#ffffff'], 0.55)), [1.2, -0.12, -0.05]),
      ),
    );
    put(
      4,
      { ...sky, side: 'evil' },
      group(
        cloud(['#4a4654', '#37333f', '#423d4b'], 1.12),
        [
          [-0.24, -0.14, 0.52, 0],
          [0.14, -0.16, 0.66, 2],
          [0.4, -0.1, 0.4, 4],
        ].map(([x, y, l, i]) => set(bolt(l, 0.032, '#ffe26a', i), [x, y, 0.02], 1, [Math.PI, i, 0])),
      ),
    );
  },

  // SHOWY. A crest, a plume on its tail, ribbons down its sides, and a fan for best.
  h(put, S) {
    const s = S.s,
      H = S.head;
    for (let i = 0; i < 8; i++) {
      const t = i / 7,
        a = lerp(0.56, -0.85, t),
        q = S.cast(H, [0, Math.cos(a), Math.sin(a)], -0.05, 0.07, 0.7),
        len = [0.24, 0.36, 0.45, 0.5, 0.48, 0.42, 0.34, 0.24][i],
        k = i % 2 ? 1 : -1,
        up = [Math.sin(k * 0.2) * (t > 0.1 ? 1 : 0), Math.cos(a * 0.85), Math.sin(a * 0.85)],
        spec = { bone: 'head', at: q.p, under: 'head', step: i > 0 && i < 6 ? 0 : 1 };
      for (const side of ['mid', 'good', 'evil']) {
        const bad = side === 'evil',
          l = len * (bad ? 1.1 : 1),
          path = [
            [0, 0, 0],
            plus([0, 0, 0], up, l * 0.45),
            plus(plus([0, 0, 0], up, l * 0.85), [0, 0, bad ? 0.02 : -0.05]),
            plus(plus([0, 0, 0], up, l), [0, bad ? 0.05 : 0, bad ? 0.02 : -0.17]),
          ];
        put(
          1,
          { ...spec, side },
          group(
            strip(
              path,
              bad
                ? (v) => 0.07 * (1 - v ** 1.6) * (Math.round(v * 8) % 2 ? 1 : 0.7)
                : (v) => (side === 'good' ? 0.088 : 0.078) * Math.sin(Math.PI * (0.1 + 0.84 * v ** 1.15)) ** 0.55,
              [0.35, 0, k * 0.94],
              8,
              bad ? shade('#8c8088', '#ffffff') : shade('#d8d0d0', '#ffffff'),
              { tone: 'accent', cup: 0.2, fx: (u, v) => [0, 0.25 * v, 0] },
            ),
            bad
              ? null
              : set(
                  bit(new THREE.SphereGeometry(0.042, 8, 6), side === 'good' ? '#fff3c8' : 'belly', [0.12, 0, 0]),
                  plus(path[2], [0, 0.02, -0.03]),
                ),
          ),
        );
      }
    }

    // The plume: long feathers that leap up off the end of its tail and fall over backward.
    const [tb, tp, td] = S.tail;
    for (let i = 0; i < 9; i++) {
      const t = (i - 4) / 4,
        long = (1.12 - 0.3 * Math.abs(t)) * (i % 2 ? 0.86 : 1) * S.plume,
        at = plus(tp, [t * 0.04, 0.01 * (i % 2), 0]),
        x = (v) => t * long * 0.9 * v ** 1.1,
        path = [
          [0, 0, 0],
          [x(0.35), long * (0.42 + td[1] * 0.1), -long * 0.14],
          [x(0.75), long * (0.68 + td[1] * 0.12 - 0.2 * Math.abs(t)), -long * 0.42],
          [x(1), long * (0.52 - 0.3 * Math.abs(t)), -long * 0.84],
        ],
        across = unit([1, -0.45 * t, 0.2 * t]);
      for (const side of ['mid', 'good', 'evil']) {
        const bad = side === 'evil';
        put(
          2,
          { bone: tb, at, side, step: Math.max(0, Math.abs(i - 4) - 2) },
          group(
            strip(
              path,
              bad
                ? (v) =>
                    0.1 *
                    s *
                    (0.3 + 0.9 * Math.sin(Math.PI * v) ** 0.8) *
                    (Math.round(v * 12) % 2 ? 1 : 0.55) *
                    (1 - v ** 6)
                : (v) =>
                    0.098 *
                    s *
                    (0.14 + 0.86 * smoothstep(0.1, 0.72, v)) *
                    Math.sqrt(Math.max(0, 1 - (Math.max(0, v - 0.78) / 0.22) ** 2)),
              across,
              12,
              bad
                ? shade('#8a8088', '#ffffff')
                : (u, v) => (v > 0.72 && u > 0.1 && u < 0.9 ? '#fff6e6' : shade('#9a928c', '#ffffff')(u, v)),
              { tone: i % 2 && !bad ? 'belly' : 'accent', cup: -0.25, fx: (u, v) => [0, 0.45 * v * v, 0.1], over: 4 },
            ),
            bad
              ? lid(0.072 * s, ['#1a1420', 'glow', '#1a1420'], mixed(path[2], path[3], 0.42), [0, 0.62, -0.78])
              : null,
          ),
        );
      }
    }

    // Ribbons, three a side, that leave its ribs and stream away behind.
    both((q, k) => {
      for (let i = 0; i < 3; i++) {
        const y = S.W.chest[1] + [0.15, -0.03, -0.2][i],
          p = S.cast([0, y, S.W.chest[2] - 0.02], [k, 0, -0.5 - i * 0.12], -0.01, 0.085, 1.1),
          len = [1.5, 1.3, 1.1][i] * s,
          path = [
            [0, 0, 0],
            [k * 0.2 * len, 0.05 * len, -0.16 * len],
            [k * (0.24 - i * 0.02) * len, -0.1 * len, -0.42 * len],
            [k * (0.1 + i * 0.03) * len, -0.2 * len, -0.62 * len],
            [k * (0.2 + i * 0.02) * len, -0.42 * len, -0.82 * len],
          ],
          ribbon = (c0, c1, edge, rag) =>
            strip(
              path,
              (v) =>
                0.085 *
                s *
                (0.45 + 0.55 * Math.min(1, v * 4)) *
                (rag ? (Math.round(v * 18) % 2 ? 1 : 0.72) * (1 - v ** 5) : 1 - 0.3 * v ** 3),
              (v) => unit([0.25 * k, 1, 0.35 * Math.sin(v * 5 + i)]),
              18,
              (u, v) => (u === 0 || u === 1 ? edge : shade(c0, c1)(u, v)),
              { over: 4, fx: (u, v) => [0, 0.95 * v, 0.25] },
            ),
          spec = { bone: 'ribs', at: p.p, under: 'cape', step: i > 1 ? 1 : 0 };
        put(
          3,
          { ...spec, side: 'mid' },
          group(
            ribbon(
              ...[
                ['#d9583a', '#f2c75e', '#f7e2b0'],
                ['#2f7f96', '#8fd0c4', '#e4f1ea'],
                ['#b8476a', '#f0a9a0', '#f8dcc8'],
              ][i],
            ),
          ),
        );
        put(
          3,
          { ...spec, side: 'good' },
          group(
            ribbon(
              ...[
                ['#ff7f9f', '#ffd0a8', '#fff6e0'],
                ['#43b6c6', '#b9f0dc', '#ffffff'],
                ['#ffad33', '#ffe59a', '#fffbe8'],
              ][i],
            ),
          ),
        );
        put(
          3,
          { ...spec, side: 'evil' },
          group(
            ribbon(
              ...[
                ['#8f1d3a', '#2a1020', '#d84a3a'],
                ['#4a2078', '#170f26', '#a35ae0'],
                ['#a33a14', '#24100e', '#f0862a'],
              ][i],
              true,
            ),
          ),
        );
      }
    });

    // The fan. Ten great feathers that hang down behind it like a train, and sweep up and open when there's dancing to be done.
    const y = S.W.hips[1] + 0.16,
      z = S.cast([0, y, S.W.hips[2]], [0, 0, -1], 0.02, 0.12, 1.2).p[2];
    S.hinge(0, y, z);
    for (let i = 0; i < 10; i++) {
      const open = ((i - 4.5) * 20.5 * Math.PI) / 180, // from straight up, toward its left
        side1 = Math.sign(open),
        rank = Math.abs(i - 4.5) - 0.5, // 0 in the middle
        shut = side1 * Math.PI * (0.96 - 0.03 * rank),
        len = S.fan * (1 - rank * 0.015);
      for (const side of ['mid', 'good', 'evil']) {
        const bad = side === 'evil',
          g = group(
            blade(len, 0.215 * S.fan * 0.72, {
              bend: 0.5,
              nv: 10,
              cup: 0.1,
              shape: bad
                ? (v) =>
                    (0.12 + 0.88 * smoothstep(0.25, 0.7, v) * (1 - smoothstep(0.84, 1, v) * 0.9)) *
                    (Math.round(v * 10) % 2 ? 1 : 0.74)
                : (v) =>
                    0.12 +
                    0.88 *
                      smoothstep(0.2, 0.78, v) *
                      Math.sqrt(Math.max(0, 1 - ((v - 0.8) / 0.2) ** 2 * (v > 0.8 ? 1 : 0))),
              tone: i % 2 ? 'accent' : 'main',
              color: shade('#8f8a88', '#ffffff'),
              fx: (u, v) => [0, 0.12 * v, 0.15],
            }),
          ),
          back = 0.008 * (i % 2) + rank * 0.005,
          fold = open - shut || 0.001,
          eye = lid(
            0.115 * S.fan * 0.72,
            bad
              ? ['glow', '#1a1420', 'glow']
              : side === 'good'
                ? ['#fff3c8', '#ffab3d', '#3fb0c6', '#1f5f86']
                : ['belly', '#d98d4a', '#3c6f86', '#22384a'],
            [0, 0, 0],
            [0, 0.6, -0.8],
          ),
          up = len * 0.81 - 0.115;
        for (const o of g.children) o.position.z -= back;
        g.rotation.z = -open;
        put(4, { bone: 'hips', at: [0, y, z], side, fold }, g);
        // The eye on each one only opens when the fan does. 20 more than its turn is how the shader knows.
        const e = group(eye);
        e.rotation.z = -open;
        put(
          4,
          { bone: 'hips', at: [Math.sin(open) * up, y + Math.cos(open) * up, z - 0.335 - back], side, fold: fold + 20 },
          e,
        );
      }
    }
  },

  // STEADY. Shoulders with bark on, more bark, then lichen and roots, then a cairn with a lantern in it.
  s(put, S) {
    const s = S.s;
    both((q, k) => {
      const F = S.limb('armF' + q),
        joint = S.W['arm' + q],
        d = unit(plus(F.b, F.a, -1)),
        r = Math.max(F.r + S.thick, 0.15), // somebody thin gets a good coat of it all the same
        up = unit([0.62 * k, 1, -0.05]),
        out = unit(plus(up, d, -(up[0] * d[0] + up[1] * d[1] + up[2] * d[2]))), // straight off the top of the arm
        fore = unit([d[1] * out[2] - d[2] * out[1], d[2] * out[0] - d[0] * out[2], d[0] * out[1] - d[1] * out[0]]),
        MAX = 0.75,
        LOOK = {
          mid: ['#6b4f38', '#8d6d4e', '#4a3526', '#b08c64'],
          good: ['#e9dcc6', '#f8efdf', '#a8927a', '#8f7a63'],
          evil: ['#3a3740', '#4d4955', '#1d1b21', '#6d6778'],
        };
      // Bark grows in bands, like a beetle's back: a cap over the joint, and then each one comes out from under the last.
      const band = (side, t0, len, r0, r1, seed, cap) => {
        const [c0, c1, lip, fleck] = LOOK[side],
          bad = side === 'evil',
          nu = 18,
          nv = 7;
        return loft(
          nu,
          nv,
          (u, v) => {
            const a = u * TAU + Math.PI, // the seam is underneath
              way = plus(
                out.map((x) => x * Math.cos(a)),
                fore,
                Math.sin(a),
              ),
              w = Math.min(1, v / 0.86),
              tuck = v > 0.86 ? (v - 0.86) / 0.14 : 0, // the edge is rolled under
              above = 0.5 + 0.5 * Math.cos(a),
              ragged = bad
                ? 0.09 * Math.abs(Math.sin(a * 3.5 + seed))
                : 0.03 * Math.sin(a * 5 + seed) + 0.02 * Math.sin(a * 11),
              R =
                (cap ? r1 * Math.sin((0.06 + 0.94 * w) * Math.PI * 0.5) : lerp(r0, r1, w ** 0.8)) *
                (1 - 0.13 * tuck) *
                (0.86 + 0.14 * above),
              along1 = cap ? -r1 * 0.8 * Math.cos(w * Math.PI * 0.5) + len * w * w : lerp(0, len, w);
            return plus(
              way.map((x) => x * R * r),
              d,
              (t0 + along1 * (0.62 + 0.38 * above) + (ragged * w - 0.05 * tuck) * (cap ? 1 : 1)) * r,
            );
          },
          (u, v, i) => {
            if (v > 0.8) return lip;
            const grain = Math.sin(i * 2.4 + seed * 3);
            if (bad) return grain > 0.5 ? c1 : c0;
            if (side === 'good') return grain > 0.86 && Math.round(v * 7) % 3 === 1 ? fleck : grain > 0 ? c1 : c0;
            return grain > 0.55 ? c1 : v > 0.55 && grain < -0.7 ? fleck : c0;
          },
          { fx: [0, 0, bad ? 0.35 : 0.1] },
        );
      };
      const ORDER = [
        // stage, rings past it, from, how long, how wide at the top and at the edge, is it the cap
        [1, 0, 0.02, 0.5, 0, 1.7, true],
        [1, 1, 0.34, 0.66, 1.15, 1.6, false],
        [2, 0, 0.84, 0.66, 1.05, 1.5, false],
        [2, 1, 1.34, 0.6, 1, 1.36, false],
      ];
      ORDER.forEach(([stage, step, t0, len, r0, r1, cap], i) => {
        for (const side of ['mid', 'good', 'evil']) {
          const g = group(band(side, t0, len, r0, r1, i * 1.3 + 1, cap));
          if (side === 'evil')
            for (const a of cap ? [-0.75, 0, 0.75] : [-0.45, 0.45]) {
              const way = unit(
                plus(
                  plus(
                    out.map((x) => x * Math.cos(a)),
                    fore,
                    Math.sin(a),
                  ),
                  d,
                  cap ? -0.25 : 0.1,
                ),
              );
              g.add(
                along(
                  set(
                    bit(spike(0.062 * s, (cap ? 0.24 : 0.17) * s, 0.25), '#cfc4ae', [0, 0, 0.4]),
                    plus(
                      way.map((x) => x * r * (cap ? 1.42 : r1 * 0.9)),
                      d,
                      (t0 + (cap ? 0 : len * 0.5)) * r,
                    ),
                  ),
                  plus(way, d, 0.25),
                ),
              );
            }
          put(
            stage,
            {
              bone: i < 2 ? 'arm' + q : 'armF' + q,
              to: i < 2 ? 'chest' : 'arm' + q,
              share: i < 2 ? 0.3 : 0.2,
              at: joint,
              side,
              step,
            },
            g,
          );
        }
      });
      const peak = plus(plus(joint, d, -1.28 * r), up, 0.14 * r),
        pad = { bone: 'arm' + q, to: 'chest', share: 0.3, at: peak };
      put(
        1,
        { ...pad, side: 'good' },
        group(
          along(set(bit(lump(0.115 * s, 3, 0.1, 9, 6), '#9bd06b'), [0, 0, 0], [1.3, 0.42, 1.2]), up),
          [-1, 1].map((j) =>
            along(blade(0.18 * s, 0.058 * s, { bend: 0.05, color: '#a8dc74' }), plus(up, [0.55 * j, 0, 0.3])),
          ),
        ),
      );
      put(
        1,
        { ...pad, side: 'mid' },
        along(set(bit(lump(0.1 * s, 3, 0.1, 9, 6), '#7fae52'), [0.03, 0, 0.02], [1.25, 0.36, 1.05]), up),
      );
      // And slabs of it stand up around the back of its neck, like a fence.
      for (let i = 0; i < 3; i++) {
        const a = [0.2, 0.6, 1.05][i],
          h = [0.42, 0.52, 0.56][i] * s,
          at = S.cast(
            [joint[0] * (0.84 - i * 0.33), joint[1] - 0.06, joint[2] - 0.02],
            [0.12 * k * (2 - i), 0.5, -1],
            -0.07,
            0.08,
            MAX,
          ).p,
          way = unit([0.3 * k * (2 - i), 1, -0.55]);
        for (const side of ['mid', 'good', 'evil']) {
          const [c0, c1, lip] = LOOK[side],
            bad = side === 'evil';
          put(
            2,
            { bone: 'chest', at, side, under: 'mane', step: i > 1 ? 2 : 0 },
            along(
              group(
                plate(h * (bad ? 1.25 : 1), h * (bad ? 0.34 : 0.36), 0.05 * s, {
                  shape: bad
                    ? (v) => (1 - v ** 1.8) * (0.9 + 0.3 * v)
                    : (v) => Math.sqrt(Math.max(0, 1 - v ** 3.2)) * (0.78 + 0.26 * v),
                  bend: -0.1 * s,
                  color: (u, v) => (v > 0.78 ? lip : Math.sin(u * 31) > 0.3 ? c1 : c0),
                  fx: [0, 0, bad ? 0.35 : 0.1],
                }),
              ),
              way,
              k * (0.28 - a * 0.12),
            ),
          );
        }
      }

      // Roots, winding down from under the bark, and lichen in shelves.
      const wind = (bone, a0, turns, t0, t1, w, under) => {
        const L = S.limb(bone);
        if (!L?.b) return;
        const dir = unit(plus(L.b, L.a, -1)),
          e1 = unit([dir[1], -dir[0], 0]),
          e2 = [dir[1] * e1[2] - dir[2] * e1[1], dir[2] * e1[0] - dir[0] * e1[2], dir[0] * e1[1] - dir[1] * e1[0]],
          pts = smooth(
            Array.from({ length: 10 }, (_, i) => {
              const t = lerp(t0, t1, i / 9),
                a = a0 + (i / 9) * turns * TAU * k + 0.16 * Math.sin(i * 1.9);
              return S.cast(
                mixed(L.a, L.b, t),
                plus(
                  e1.map((v) => v * Math.cos(a)),
                  e2,
                  Math.sin(a),
                ),
                w * 0.25,
                0.055,
                lerp(L.r, L.r2 ?? L.r, t) * 1.3 + S.thick * 2,
              ).p;
            }),
          ),
          line = pts.map((p) => plus(p, pts[0], -1));
        for (const [side, c, c2] of [
          ['good', '#b8976c', '#e0c9a4'],
          ['mid', '#5d432d', '#8a6a4a'],
          ['evil', '#211d1e', '#4a4246'],
        ])
          put(
            3,
            { bone, at: pts[0], side, under, step: bone.startsWith('leg') || bone.startsWith('shin') ? 1 : 0 },
            group(
              strand(line, (v) => w * (1 - 0.6 * v) * (1 + 0.12 * Math.sin(v * 25)), 16, c, c2, 0, 0.9),
              side === 'good'
                ? [3, 5, 8].map((j) =>
                    along(
                      set(blade(0.12 * s, 0.042 * s, { bend: 0.04, color: '#9bd06b' }), line[j]),
                      plus(out, [0, 0.3, Math.sin(j)]),
                      j,
                    ),
                  )
                : null,
              side === 'evil'
                ? [2, 4, 6, 8].map((j) =>
                    along(
                      set(bit(spike(0.022, 0.11, 0.3), '#2c2726'), line[j]),
                      plus(pts[j], mixed(L.a, L.b, lerp(t0, t1, j / 9)), -1),
                    ),
                  )
                : null,
            ),
          );
      };
      wind('armF' + q, 0.3, 0.9, 0.2, 1, 0.05);
      wind('armF' + q, 2.6, 0.7, 0.25, 0.95, 0.04);
      wind('foreF' + q, 1.2, 1.1, 0.0, 0.86, 0.044, 'arms');
      wind('foreF' + q, 3.6, 0.8, 0.0, 0.72, 0.034, 'arms');
      wind('leg' + q, 0.5, 0.7, 0.1, 1, 0.054);
      wind('leg' + q, 3.4, 0.5, 0.2, 1, 0.042);
      wind('shin' + q, 2.4, 0.9, 0.0, 0.95, 0.044, 'legs');
      for (let i = 0; i < 6; i++) {
        const back = i > 2,
          t = [0.05, 0.12, 0.2, 0.02, 0.1, 0.19][i],
          a = back ? -1.15 : 1.05,
          dd = unit(
            plus(
              out.map((v) => v * Math.cos(a)),
              [0, -0.05, 1],
              Math.sin(a),
            ),
          ),
          at = S.cast(plus(joint, d, t), dd, 0.045 * s, 0.08, MAX).p,
          size = [0.13, 0.105, 0.08][i % 3] * s;
        for (const [side, c1, c2] of [
          ['mid', '#b9752f', '#f2dba6'],
          ['good', '#ff9f58', '#fff1cf'],
          ['evil', '#56632f', '#c3d070'],
        ])
          put(3, { bone: 'arm' + q, to: 'armF' + q, share: 0.5, at, side }, shelf(size, c1, c2, dd));
      }
    });

    // The cairn, on its right shoulder. It has never fallen off. Nobody knows why.
    const sh = S.W.armR,
      arm = S.limb('armFR'),
      q = { p: plus(sh, [-0.07 * s, Math.max(arm.r + S.thick, 0.15) * 1.2, -0.1 * s]) },
      spec = { bone: 'chest', to: 'armR', share: 0.3, at: q.p };
    const stones = (cols, lean, jag) => {
      let y = 0;
      return [0.21, 0.175, 0.15, 0.115].map((r, i) => {
        const h = r * 0.56 * s,
          m = set(
            bit(jag ? rock(r * s, i + 5, 0.14) : lump(r * s, i * 2 + 1, 0.06, 11, 7), cols[i % cols.length]),
            [lean * y + Math.sin(i * 2.4) * 0.018, y + h * 0.6, Math.cos(i * 1.9) * 0.014],
            [1, 0.52, 0.92],
            [0, i * 1.3, lean * 0.5],
          );
        y += h * 1.22;
        if (i === 1) y += 0.2 * s; // room for the lantern
        return m;
      });
    };
    const posts = (c) =>
      [0, 1, 2].map((i) =>
        set(
          bit(lump(0.045 * s, i, 0.1, 6, 5), c),
          [Math.sin(i * 2.1 + 1.6) * 0.115 * s, 0.33 * s, Math.cos(i * 2.1 + 1.6) * 0.115 * s],
          [0.8, 2.5, 0.8],
        ),
      );
    const lamp = (c) =>
      set(bit(new THREE.SphereGeometry(0.075 * s, 9, 7), c, [1, 0, 0]), [0, 0.325 * s, 0], [0.95, 1.15, 0.95]);
    const mid = [0, 0.33 * s, 0];
    put(
      4,
      { ...spec, side: 'mid', light: ['#ffb44a', plus(q.p, mid), 1.9] },
      group(stones(['#8e8f94', '#a5a29b', '#7c7e86'], 0), posts('#85868c'), lamp('#ffb84f')),
    );
    put(
      4,
      { ...spec, side: 'good', light: ['#ffcf70', plus(q.p, mid), 2.1] },
      group(
        stones(['#ded5c4', '#c9d3cb', '#efe6d6'], 0),
        posts('#d3cbbb'),
        lamp('#ffcf6a'),
        set(bit(lump(0.11 * s, 1, 0.1, 8, 5), '#9bd06b'), [0, 0.585 * s, 0], [1.1, 0.42, 1]),
        along(set(flower('#ffffff', 0.12 * s), [0.02, 0.63 * s, 0]), [0.1, 1, 0.3]),
      ),
    );
    put(
      4,
      { ...spec, side: 'evil', light: ['#9dff5a', plus(q.p, mid), 1.9] },
      group(
        stones(['#3b3840', '#4b4750', '#2d2b32'], -0.14, true),
        posts('#3a3740'),
        lamp('#a8ff52'),
        [-1, 1].map((j) =>
          set(bit(spike(0.034 * s, 0.2 * s, 0.3), '#d9d0ba'), [-0.09 * s + 0.06 * j, 0.57 * s, 0], 1, [
            0.1,
            j * 1.5,
            -0.5 * j,
          ]),
        ),
      ),
    );
  },

  // And when it has them all, a star.
  all(put, S) {
    const puffy = (r, deep) => {
      const g = new THREE.SphereGeometry(r, 20, 10),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        V.fromBufferAttribute(p, i).divideScalar(r);
        const a = Math.atan2(V.y, V.x),
          q = Math.hypot(V.x, V.y),
          k = 1 - deep * (0.5 - 0.5 * Math.cos(a * 5 - Math.PI / 2)) ** 0.8 * q;
        p.setXYZ(i, V.x * r * k, V.y * r * k, V.z * r * 0.52);
      }
      g.computeVertexNormals();
      return g;
    };
    const at = [0, 0, 0],
      face = (mad) =>
        [-1, 1].flatMap((j) => [
          set(bit(new THREE.SphereGeometry(0.021, 6, 5), '#4a3320'), [0.055 * j, 0.01, 0.098], [1, 1.35, 0.6]),
          mad
            ? set(bit(new THREE.CapsuleGeometry(0.008, 0.05, 2, 5), '#4a3320'), [0.055 * j, 0.052, 0.1], 1, [
                0,
                0,
                Math.PI / 2 + 0.45 * j,
              ])
            : null,
        ]);
    const body = (c, lit) => bit(puffy(0.25, 0.5), c, [lit, 0, 0.2]);
    put(1, { bone: 'star', at, side: 'good' }, group(body('#ffcf4f', 0.34), face()));
    put(1, { bone: 'star', at, side: 'mid' }, group(body('#f6c445', 0.3), face()));
    put(1, { bone: 'star', at, side: 'evil' }, group(body('#ffb640', 0.5), face(true)));
    // The chain runs from the star to a cuff on its left wrist, and stretches between them.
    put(1, { chain: true, side: 'evil' }, null);
  },
};

// ---- small things that grow on it ---------------------------------------------------------------
const fern = (len, color, seed, out) =>
  group(
    [-1, 0, 1].map((k) => {
      const m = blade(len * (k ? 0.85 : 1), len * 0.15, {
        bend: 0.5 * len,
        color,
        shape: (v) => (0.35 + 0.65 * Math.sin(Math.PI * v ** 0.7)) * (Math.round(v * 7) % 2 ? 1 : 0.55) * (1 - v ** 3),
      });
      return along(
        m,
        plus(out, [Math.sin(seed * 2.4 + k * 1.5) * 0.75, 0.3, Math.cos(seed * 2.4 + k * 1.5) * 0.3]),
        seed + k * 2,
      );
    }),
  );
const toadstool = (r, color, out) =>
  along(
    group(
      bit(new THREE.CylinderGeometry(r * 0.28, r * 0.36, r * 1.6, 7).translate(0, r * 0.8, 0), '#d9cfb4'),
      set(
        bit(new THREE.SphereGeometry(r, 9, 5, 0, TAU, 0, Math.PI * 0.55), color, [0, 0, 0.3]),
        [0, r * 1.35, 0],
        [1, 0.8, 1],
      ),
      [0, 1, 2].map((i) =>
        set(
          bit(new THREE.SphereGeometry(r * 0.17, 5, 4), '#f0e3c0'),
          [Math.sin(i * 2.1) * r * 0.55, r * 1.98, Math.cos(i * 2.1) * r * 0.55],
          [1, 0.5, 1],
        ),
      ),
    ),
    plus(out, [0, 0.6, 0]),
  );
const scatter = (at, r, n, fn) =>
  Array.from({ length: n }, (_, i) => {
    const y = 1 - ((i + 0.5) / n) * 1.5,
      q = Math.sqrt(Math.max(0, 1 - y * y)),
      a = i * 2.4 + 0.7;
    return fn(plus(at, [Math.sin(a) * q, y * 0.86, Math.cos(a) * q], r), [Math.sin(a) * q, y, Math.cos(a) * q], i);
  });
const fruit = (at, r, color, n) =>
  scatter(at, r, n, (p) => set(bit(new THREE.SphereGeometry(r * 0.17, 7, 5), color, [0.08, 0, 0.5]), p));
const thorns = (at, r) => scatter(at, r * 0.4, 7, (p, d) => along(set(bit(spike(0.016, 0.1, 0.4), '#3a2f28'), p), d));
const bush = (r, cols, seed) =>
  [0, 1, 2].map((i) =>
    set(bit(lump(r * (1 - i * 0.16), seed + i, 0.1, 8, 6), cols[i % 2]), [
      Math.sin(seed + i * 2.1) * r * 0.75 * (i ? 1 : 0),
      i * r * 0.3,
      Math.cos(seed + i * 2.1) * r * 0.75 * (i ? 1 : 0),
    ]),
  );
const blooms = (r, color, seed) =>
  scatter([0, r * 0.25, 0], r * 1.02, 4, (p, d) => along(set(flower(color, r * 0.85), p), plus(d, [0, 0.4, 0]), seed));
const tulip = (h, color, out) =>
  group(
    [-1, 1].map((k) =>
      along(
        group(
          rope(
            [
              [0, 0, 0],
              [0.01, h * 0.5, 0],
              [0, h * 0.92, 0],
            ],
            0.013,
            0.01,
            '#7fb352',
          ),
          set(bit(new THREE.SphereGeometry(h * 0.2, 7, 6), color), [0, h, 0], [0.85, 1.25, 0.85]),
          set(blade(h * 0.62, h * 0.1, { bend: 0.05, color: '#8fc25e' }), [0, 0, 0], 1, [0.5, k, 0]),
        ),
        plus(out, [k * 0.35, 0.7, 0]),
      ),
    ),
  );
const bramble = (h, seed, out) => {
  const a = seed * 1.9,
    p = [Math.sin(a), 0, Math.cos(a)],
    pts = [
      [0, -0.02, 0],
      plus(plus([0, 0, 0], out, h * 0.9), p, h * 0.3),
      plus(plus([0, 0, 0], out, h * 0.95), p, h * 1.1),
      plus(plus([0, 0, 0], out, h * 0.1), p, h * 1.5),
    ];
  return group(
    rope(pts, 0.024, 0.014, '#33291f'),
    [1, 2].map((i) =>
      along(
        set(bit(spike(0.018, 0.09, 0.3), '#33291f'), plus(mixed(pts[i], pts[i + 1], 0.3), out, 0.01)),
        plus(out, p, i - 1.5),
      ),
    ),
  );
};
// A shelf of lichen, flat side up, growing out along d.
const shelf = (r, edge, mid, d) =>
  along(
    loft(
      12,
      3,
      (u, v) => {
        const a = u * TAU,
          q = r * [0.08, 0.7, 1, 0.5][Math.round(v * 3)] * (1 + 0.1 * Math.sin(a * 3 + r * 40));
        return [Math.cos(a) * q, [0.34, 0.3, 0.12, 0][Math.round(v * 3)] * r, Math.sin(a) * q];
      },
      (u, v) => (v > 0.5 ? edge : mid),
      {},
    ),
    plus([d[0] * 0.55, 0, d[2] * 0.55], [0, 1, 0]),
  );
// Rings of color, one on top of another, as on a feather, seen from both sides. n is the way it faces.
const lid = (r, cols, at, n) => {
  const g = group(
    cols.map((c, i) => {
      const k = 1 - i * (0.86 / cols.length);
      return set(
        bit(new THREE.SphereGeometry(r * k, 10, 5), c, c === 'glow' ? [0.7, 0, 0] : [0.06, 0, 0.3]),
        [0, 0, r * i * 0.1],
        [1, [0.22, 0.34, 0.44, 0.52][i] / k, 1.25], // each one stands clear of the last, or it would never be seen
      );
    }),
  );
  return set(along(g, n), at);
};
// Lightning, standing on its end. It comes and goes.
function bolt(len, w, color, seed = 0) {
  const pts = Array.from({ length: 6 }, (_, i) => [
      (i % 2 ? 1 : -1) * len * 0.11 * (i && i < 5 ? 1 : 0.2),
      (len * i) / 5,
      Math.sin(seed * 3 + i) * len * 0.05,
    ]),
    g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = pts[i],
      b = pts[i + 1],
      l = Math.hypot(...plus(b, a, -1)),
      r = w * (1 - i * 0.17);
    g.add(
      set(
        along(bit(new THREE.CylinderGeometry(r * 0.75, r, l * 1.14, 4), color, [2.2, 0, 0]), plus(b, a, -1)),
        mixed(a, b, 0.5),
      ),
    );
  }
  return g;
}
function nested(side, s) {
  const twigs = { good: '#b08a5c', mid: '#8a6a46', evil: '#3a2f28' }[side],
    bowl = loft(
      12,
      4,
      (u, v) => {
        const a = u * TAU,
          i = Math.round(v * 4),
          r = [0.02, 0.1, 0.145, 0.15, 0.1][i] * s * (1 + 0.07 * Math.sin(a * 5 + i * 2));
        return [Math.cos(a) * r, [-0.05, -0.045, 0, 0.045, 0.02][i] * s, Math.sin(a) * r];
      },
      (u, v, i, j) => ((i + j) % 2 ? twigs : { good: '#c9a676', mid: '#a3825a', evil: '#4d4037' }[side]),
      {},
    );
  const C = {
      good: ['#5bb7d6', '#fff0d2', '#ffb23f'],
      mid: ['#b5653c', '#f0d9b5', '#e0a040'],
      evil: ['#26222c', '#3a3442', '#c9b26a'],
    }[side],
    r = 0.105 * s;
  const bird = group(
    bit(lump(r, 1, 0.03, 10, 7), C[0]),
    set(bit(new THREE.SphereGeometry(r * 0.72, 9, 6), C[1]), [0, -r * 0.12, r * 0.38]),
    set(bit(new THREE.SphereGeometry(r * 0.68, 10, 7), C[0]), [0, r * 1.05, r * 0.3]),
    along(
      set(bit(new THREE.ConeGeometry(r * 0.2, r * (side === 'evil' ? 1.05 : 0.55), 6), C[2]), [
        0,
        r * (side === 'evil' ? 0.9 : 1.02),
        r * (side === 'evil' ? 1.3 : 1.1),
      ]),
      [0, side === 'evil' ? -0.3 : 0, 1],
    ),
    [-1, 1].map((k) => [
      set(
        bit(
          new THREE.SphereGeometry(r * 0.13, 6, 5),
          side === 'evil' ? '#ffcf3a' : '#1e1a1c',
          side === 'evil' ? [1, 0, 0] : [0, 0, 1],
        ),
        [r * 0.34 * k, r * 1.2, r * 0.84],
      ),
      set(
        bit(lump(r * 0.62, 4, 0.03, 8, 5), side === 'mid' ? '#8c4a2c' : side === 'good' ? '#3d96b8' : '#1b1820'),
        [r * 0.88 * k, r * 0.1, -r * 0.14],
        [0.32, 0.72, 1.15],
        [0.5, 0, 0],
      ),
    ]),
    set(blade(r * 1.5, r * 0.34, { color: C[0], bend: -0.02 }), [0, r * 0.05, -r * 0.7], 1, [
      side === 'evil' ? -1.9 : -1.15,
      0,
      0,
    ]),
    side === 'evil'
      ? [-1, 0, 1].map((k) =>
          along(set(bit(spike(r * 0.1, r * 0.55, 0.2), C[0]), [k * r * 0.22, r * 1.62, 0]), [k * 0.4, 1, -0.5]),
        )
      : null,
  );
  return group(bowl, set(bird, [0, 0.085 * s, 0]));
}
// A house for somebody very small, facing +z, standing on its own ledge.
function house(side, i, s) {
  const walls = {
      good: ['#fff4de', '#fde6e0', '#eaf3e6', '#fff0c9'],
      mid: ['#e6d6b8', '#d9c4a0', '#e0d2bd', '#cfbd9c'],
      evil: ['#4b4450', '#57494f', '#403c49', '#4b4450'],
    }[side][i],
    roofs = {
      good: ['#e0705a', '#6fa9c9', '#e59a4f', '#8f79c4'],
      mid: ['#b0593f', '#7a6b4a', '#a3713d', '#5f7357'],
      evil: ['#211c28', '#3a1f2c', '#211c28', '#2c2634'],
    }[side][i],
    lit = side === 'evil' ? '#ff7a4a' : '#ffd88a',
    w = 0.2 * s,
    h = (side === 'evil' ? 0.2 : 0.155) * s,
    dd = 0.15 * s,
    high = (side === 'evil' ? 0.26 : 0.16) * s;
  const win = (x, y, z, k = 1) =>
    set(bit(new THREE.BoxGeometry(0.046 * s * k, 0.054 * s * k, 0.012), lit, [1, 0, 0]), [x, y, z]);
  const roof = new THREE.ConeGeometry(0.72, 1, side === 'evil' ? 4 : 10, 3).rotateY(Math.PI / 4),
    p = roof.attributes.position;
  for (let n = 0; n < p.count; n++) {
    const y = p.getY(n) + 0.5; // a little sag under the eaves, and a tip that has given up
    const k = 1 + 0.16 * Math.sin(y * Math.PI) * (side === 'evil' ? -1.3 : 1);
    p.setXYZ(n, p.getX(n) * k + (side === 'evil' ? 0.35 * y * y : 0), p.getY(n), p.getZ(n) * k);
  }
  roof.computeVertexNormals();
  return group(
    set(
      bit(lump(0.17 * s, i, 0.09, 10, 6), side === 'evil' ? '#3b4230' : side === 'good' ? '#9bd06b' : '#7fae52'),
      [0, -0.045 * s, -0.01],
      [1.15, 0.42, 1.05],
    ),
    set(
      bit(lump(0.13 * s, i + 2, 0.12, 8, 5), side === 'evil' ? '#2b2420' : '#8a6a4a'),
      [0, -0.1 * s, -0.04 * s],
      [1.05, 0.7, 0.9],
    ),
    set(bit(new THREE.CylinderGeometry(0.5, 0.46, 1, 10), walls), [0, h / 2, 0], [w, h, dd]),
    set(bit(roof, roofs), [0, h + high * 0.46, 0], [w * 1.02, high, dd * 1.2]),
    win(-0.048 * s, h * 0.62, dd * 0.5),
    win(0.05 * s, h * 0.66, dd * 0.49),
    set(
      bit(new THREE.CapsuleGeometry(0.022 * s, 0.035 * s, 2, 7), side === 'evil' ? '#1a161c' : '#8c5a3a'),
      [0.004, 0.035 * s, dd * 0.5],
      [1, 1, 0.4],
    ),
    set(
      bit(new THREE.CylinderGeometry(0.018 * s, 0.022 * s, 0.1 * s, 6), side === 'evil' ? '#2c2730' : '#a08a78'),
      [-0.06 * s, h + high * 0.55, -0.01],
      1,
      [0, 0, side === 'evil' ? 0.25 : 0.05],
    ),
  );
}

// ---- putting it together ------------------------------------------------------------------------
const EXTRA = ['orbit', 'hoop', 'sky', 'star', 'sag'];
function weave(view, now) {
  const S = survey(view),
    W = S.W,
    hand = W.handL,
    bones = view.mesh.skeleton.bones.length,
    index = { ...view.index, ...Object.fromEntries(EXTRA.map((n, i) => [n, bones + i])) },
    hinge = [0, 1, -0.4],
    pieces = [];
  S.hinge = (...p) => p.forEach((v, i) => (hinge[i] = v));
  for (const kind in WAYS) {
    const upTo = kind === 'all' ? (now.all ? 1 : 0) : now[kind];
    if (upTo)
      WAYS[kind]((stage, spec, obj) => {
        if (stage <= upTo) pieces.push({ kind, stage, side: '', ...spec, obj });
      }, S);
  }
  const B = view.mesh.geometry.attributes,
    skin = view.mesh.geometry.userData.skin ?? B.position.count,
    torso = new Set(['hips', 'spine', 'belly', 'chest', 'ribs'].map((n) => index[n]));
  // The bit of body under a spot, so that what grows there swells and bends along with it.
  const under = (x, y, z) => {
    let i = 0,
      d = 1e9;
    for (let j = 0; j < skin; j++) {
      const e = (B.position.getX(j) - x) ** 2 + (B.position.getY(j) - y) ** 2 + (B.position.getZ(j) - z) ** 2;
      if (e < d && torso.has(B.skinIndex.getX(j))) {
        d = e;
        i = j;
      }
    }
    return i * 4;
  };
  const pos = [],
    nor = [],
    col = [],
    fx = [],
    root = [],
    more = [],
    si = [],
    sw = [],
    order = { evil: [], mid: [], '': [], good: [] },
    parts = [],
    lights = [],
    v = new THREE.Vector3(),
    nm = new THREE.Matrix3();
  const partOf = (p) => {
    let i = parts.findIndex((o) => samePart(o, p));
    if (i < 0) i = parts.push({ kind: p.kind, stage: p.stage, step: p.step || 0, side: p.side, under: p.under }) - 1;
    return i;
  };
  const add = (p, obj, at, weigh) => {
    const part = partOf(p);
    obj.position.set(...at);
    obj.updateMatrixWorld(true);
    obj.traverse((o) => {
      if (!o.isMesh) return;
      const a = o.geometry.attributes,
        c = o.material.color,
        f = o.userData.fx || [0, 0, 0],
        tone = o.userData.tone || 0,
        base = pos.length / 3,
        flip = o.matrixWorld.determinant() < 0;
      nm.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < a.position.count; i++) {
        v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld);
        pos.push(v.x, v.y, v.z);
        root.push(...at, part);
        more.push(p.fold || 0, tone);
        weigh(v);
        v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize();
        nor.push(v.x, v.y, v.z);
        if (a.color) col.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i));
        else col.push(c.r, c.g, c.b);
        if (a.fx) fx.push(a.fx.getX(i), a.fx.getY(i), a.fx.getZ(i));
        else fx.push(...f);
      }
      const t = o.geometry.index?.array || [...Array(a.position.count).keys()];
      for (let i = 0; i < t.length; i += 3)
        order[p.side].push(base + t[i], base + t[i + (flip ? 2 : 1)], base + t[i + (flip ? 1 : 2)]);
      o.geometry.dispose();
    });
  };
  for (const p of pieces) {
    if (p.chain) {
      // Every link starts at the wrist, and the bones pull them out along a sagging line to the star.
      const links = 15;
      for (let n = 0; n < links; n++) {
        const t = n / (links - 1),
          w = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
        add(
          p,
          group(
            set(
              bit(new THREE.TorusGeometry(0.034, 0.011, 4, 8), '#8d8794', [0, 0, 0.8]),
              [0, 0, 0],
              [0.75, 1.15, 1],
              [n % 2 ? 0.5 : 1.3, n % 2 ? 1.57 : 0, 0.4],
            ),
          ),
          hand,
          () => {
            si.push(index.star, index.sag, index.handL, 0);
            sw.push(...w, 0);
          },
        );
      }
      const F = S.limb('foreFL');
      add(
        p,
        group(
          along(
            bit(
              new THREE.TorusGeometry((F.r2 ?? F.r) + 0.03 + S.thick, 0.03, 6, 16).rotateX(Math.PI / 2),
              '#6f6a78',
              [0, 0, 0.8],
            ),
            plus(F.b, F.a, -1),
          ),
        ),
        mixed(F.a, F.b, 0.94),
        () => {
          si.push(index.foreFL, 0, 0, 0);
          sw.push(1, 0, 0, 0);
        },
      );
    } else {
      const at = p.bone === 'star' ? plus(p.at, hand) : p.at,
        j = p.bone === 'ribs' && !p.to && !p.cling ? under(...at) : -1;
      if (p.light)
        lights.push({
          part: partOf(p),
          bone: p.bone,
          color: new THREE.Color(p.light[0]),
          at: plus(p.light[1], W[p.bone], -1),
          size: p.light[2] || 1,
        });
      add(p, p.obj, at, (q) => {
        const i = p.cling ? under(q.x, q.y, q.z) : j;
        if (i >= 0)
          for (let b = 0; b < 4; b++) {
            si.push(B.skinIndex.array[i + b]);
            sw.push(B.skinWeight.array[i + b]);
          }
        else {
          si.push(index[p.bone], p.to ? index[p.to] : 0, 0, 0);
          sw.push(1 - (p.share || 0), p.share || 0, 0, 0);
        }
      });
    }
  }
  if (parts.length > PARTS) throw new Error(`${parts.length} ring parts, and room for ${PARTS}`);
  const g = new THREE.BufferGeometry(),
    store = (k, d, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(d, n));
  store('position', pos, 3);
  store('normal', nor, 3);
  store('color', col, 3);
  store('fx', fx, 3);
  store('root', root, 4);
  store('more', more, 2);
  store('skinWeight', sw, 4);
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  // What every mood has is listed twice, so that whatever one mood needs, or two next to each other, is all in one run.
  const runs = [order.evil, order[''], order.mid, order[''], order.good],
    ends = [0];
  for (const r of runs) ends.push(ends[ends.length - 1] + r.length);
  g.setIndex(runs.flat());
  g.userData = { parts, lights, hinge, ends };
  return g;
}

// Made once for each creature and set of stages, and shared: its statues and pictures want the same one.
const woven = new Map();
// A piece with a step waits for that many rings of its kind past the ones its stage wanted, so there's something new in between.
const samePart = (o, p) =>
    o.kind === p.kind && o.stage === p.stage && o.step === (p.step || 0) && o.side === p.side && o.under === p.under,
  past = (now, p) => now.count[p.kind] - STAGES[p.stage - 1];
function geometryFor(view, now) {
  const key = [view.species, ...KIND_IDS.map((k) => now[k]), now.all].join();
  let g = woven.get(key);
  if (!g) {
    g = weave(view, now);
    woven.set(key, g);
    if (woven.size > 8) {
      const [old, was] = woven.entries().next().value;
      woven.delete(old);
      was.dispose(); // if somebody is still wearing it, it's only sent to the graphics card again
    }
  }
  return g;
}

const OVER = 1.9,
  COMING = 2.8; // seconds for a new part to come up
const rise = (t) => {
  const x = clamp(t / COMING) - 1;
  return 1 + (OVER + 1) * x ** 3 + OVER * x * x;
};
const X = new THREE.Vector3(),
  C1 = new THREE.Color(),
  MIST = new THREE.Color('#cfe4f2'),
  STAR = new THREE.Color('#ffd873');
export class RingsView {
  constructor(view) {
    this.v = view;
    this.now = stagesOf('');
    this.born = {}; // when each stage came in, for those that have only just
    this.size = new Float32Array(PARTS);
    this.t = 0;
    const u = (this.u = {
      uGrow: { value: Array.from({ length: PARTS / 4 }, () => new THREE.Vector4()) },
      uTone: { value: TONES.map(() => new THREE.Color('#ffffff')) },
      uHinge: { value: new THREE.Vector3() },
      uFan: { value: 0 },
      uCast: { value: 0 },
      uFlash: { value: 0 },
      uTime: { value: 0 },
      uStride: { value: 0 },
    });
    // A few bones of its own, for what goes around it.
    const from = view.mesh.skeleton,
      hand = view.where.handL;
    this.b = {};
    const inverses = from.boneInverses.map((m) => m.clone());
    for (const n of EXTRA) {
      const b = (this.b[n] = new THREE.Bone()),
        held = n === 'star' || n === 'sag';
      view.group.add(b);
      inverses.push(new THREE.Matrix4().makeTranslation(...(held ? hand.map((q) => -q) : [0, 0, 0])));
    }
    this.skeleton = new THREE.Skeleton([...from.bones, ...EXTRA.map((n) => this.b[n])], inverses);
    const m = (this.mesh = new THREE.SkinnedMesh(blank(), ringPaint(u)));
    m.customDepthMaterial = ringShade(u);
    m.frustumCulled = false;
    m.castShadow = true;
    m.visible = false;
    m.bind(this.skeleton, view.mesh.bindMatrix);
    this.range = [0, 3];
    // Others may be sharing its shape.
    m.onBeforeShadow = () => m.geometry.setDrawRange(...this.range);
    m.onBeforeRender = (r, scene, cam) => {
      m.geometry.setDrawRange(...this.range);
      (this.eye ||= new THREE.Vector3()).setFromMatrixPosition(cam.matrixWorld);
    };
    // For statues, which are cast from every point where it is.
    m.getVertexPosition = (i, p) => {
      const a = m.geometry.attributes,
        k = this.grown(a.root.getW(i)),
        eye = a.more.getX(i) > 10,
        f = (a.more.getX(i) - (eye ? 20 : 0)) * (1 - u.uFan.value);
      p.fromBufferAttribute(a.position, i);
      X.set(a.root.getX(i), a.root.getY(i), a.root.getZ(i));
      if (eye) p.lerp(X, 1 - smoothstep(0.25, 1, u.uFan.value));
      if (f) {
        const c = Math.cos(f),
          s = Math.sin(f);
        p.sub(u.uHinge.value);
        p.set(c * p.x - s * p.y, s * p.x + c * p.y, p.z)
          .multiplyScalar(k * lerp(0.56, 1, u.uFan.value))
          .add(u.uHinge.value);
      } else {
        p.sub(X).multiplyScalar(k).add(X);
      }
      return m.applyBoneTransform(i, p);
    };
    view.group.add(m);
    // How much of what's already there it leaves room for, and how big its fists have gotten.
    this.room = { head: 1, neck: 1, back: 1 };
    this.fists = 0;
    this.glows = new Glows(26);
    this.glows.mesh.visible = false;
    view.group.add(this.glows.mesh);
  }
  grown(i) {
    return this.u.uGrow.value[i >> 2].getComponent(i & 3);
  }
  // Somebody new to draw: nothing should be seen to grow.
  settle() {
    this.set = false;
  }
  update(c, dt, g, e, still) {
    const now = stagesOf(c.rings),
      u = this.u,
      view = this.v,
      first = still || !this.set,
      t = (this.t += dt);
    this.set = true;
    let changed = now.all !== this.now.all;
    for (const k of KIND_IDS)
      if (now[k] !== this.now[k]) {
        changed = true;
        for (let n = this.now[k] + 1; n <= now[k] && !first; n++) this.born[k + n] = t;
      }
    for (const k of KIND_IDS)
      for (let n = this.now.count[k] + 1; n <= now.count[k] && !first; n++) this.born[`${k}#${n}`] = t;
    if (now.all && !this.now.all && !first) this.born.all1 = t;
    if (first) this.born = {};
    this.now = now;
    if (changed) {
      const some = KIND_IDS.some((k) => now[k]) || now.all,
        was = this.parts,
        sizes = this.size.slice();
      this.mesh.geometry = some ? geometryFor(view, now) : blank();
      this.parts = this.mesh.geometry.userData.parts || [];
      this.parts.forEach((p, i) => {
        const j = was ? was.findIndex((o) => samePart(o, p)) : -1;
        this.size[i] = j < 0 ? -1 : sizes[j];
      });
      u.uHinge.value.set(...(this.mesh.geometry.userData.hinge || [0, 0, 0]));
      this.any = some;
    }
    this.mesh.visible = !!this.any;
    const ease = (at, to) => (first ? to : damp(at, to, 1.5, dt));
    this.fists = ease(this.fists, now.w > 1 ? 1 : 0);
    this.room.back = ease(this.room.back, now.t > 1 ? 0.25 : now.w > 2 ? 0.5 : 1);
    this.room.neck = ease(this.room.neck, now.w > 3 ? 0 : 1);
    if (!this.any) return void (this.glows.mesh.visible = false);

    const good = smoothstep(0.1, 0.62, g),
      evil = smoothstep(0.12, 0.66, e),
      side = { good, evil, mid: 1 - smoothstep(0.3, 0.85, Math.max(good, evil)), '': 1 },
      wear = c.wear || {},
      cover = {
        head: wear.head ? 0 : 1,
        arms: wear.arms ? 0 : 1,
        legs: wear.legs ? 0 : 1,
        back: wear.back ? 0 : 1,
        tree: wear.back === 'basket' ? 0 : { sunhat: 0.45, toadcap: 0.6 }[wear.head] || (wear.head ? 0.9 : 1), // not through the brim
        cape: wear.back === 'cape' ? 0 : 1,
        mane: wear.neck ? 0.86 : 1,
        garden: now.t > 1 || wear.back ? 0 : 1,
      };
    this.parts.forEach((p, i) => {
      const over = p.kind === 'all' ? 0 : past(now, p);
      if (p.step > over) {
        u.uGrow.value[i >> 2].setComponent(i & 3, 0);
        return void (this.size[i] = -1);
      }
      const more = p.kind === 'w' && p.stage === 2 ? 0.2 : 0.06,
        grown = p.kind === 'all' ? 1 : 1 + more * (now[p.kind] - p.stage) + 0.012 * Math.min(6, over - p.step), // and a bit for every ring
        to = side[p.side] * (p.under ? cover[p.under] : 1) * grown,
        at = (this.size[i] = first || this.size[i] < 0 ? to : damp(this.size[i], to, 2.6, dt)),
        born = this.born[p.step ? `${p.kind}#${STAGES[p.stage - 1] + p.step}` : p.kind + p.stage];
      u.uGrow.value[i >> 2].setComponent(
        i & 3,
        at < 0.004 ? 0 : at * (born === undefined ? 1 : Math.max(0, rise(t - born))),
      );
    });
    // Only what this mood needs is drawn at all.
    const ends = this.mesh.geometry.userData.ends,
      some = side.mid > 0.001,
      [i0, i1] = evil > 0 ? [0, some ? 3 : 2] : good > 0 ? [some ? 2 : 3, 5] : [1, 3],
      from = ends[i0],
      to = ends[i1];
    this.range = [from, to - from];

    const T = u.uTone.value;
    TONES.forEach((k, i) => k && k !== 'magic' && tint(T[i], view.pal, k, view.a));
    const M = SITE[view.species].magic;
    T[6].set(M[0]).lerp(C1.set(M[1]), good).lerp(C1.set(view.pal.evil.glow), evil);
    u.uTime.value = t;
    u.uStride.value = view.paint.userData.u.uStride.value;
    const casting = Math.max(c.anim === 'cast' ? 0.8 : 0, view.coat.userData.u.uFlash.value * 1.4);
    u.uCast.value = first ? casting : damp(u.uCast.value, casting, casting ? 7 : 1.6, dt);
    const q = (t * 0.37) % 1;
    u.uFlash.value = q < 0.05 || (q > 0.09 && q < 0.13) ? 1.5 : q < 0.3 ? 0.5 - q : 0.18;
    // The fan is for best: dancing, being pleased with itself, and having its picture taken.
    const open =
      c.anim === 'dance' || c.anim === 'happy' || (c.glad > 0 && !(c.sad > 0))
        ? 1
        : c.anim === 'roar'
          ? 0.8
          : still
            ? 0.72
            : 0;
    u.uFan.value = first ? open : damp(u.uFan.value, open, open ? 3.4 : 2, dt);
    this.turn(c, dt, g, e, first);
  }
  // What goes around it, and the lights.
  turn(c, dt, g, e, first) {
    const { b, v: view, glows, now, t } = this;
    if (first) view.group.updateMatrixWorld(true);
    const place = (bone, at) => view.group.worldToLocal(view.b[bone].localToWorld(X.set(...at))),
      here = place('chest', [0, 0, 0]).clone(),
      top = place('head', [0, 0.45, 0]).clone();
    // When it lies down the stones keep their distance, and the ring comes down to lie around it.
    const z = (this.down = first
      ? c.anim === 'sleep'
        ? 1
        : 0
      : damp(this.down || 0, c.anim === 'sleep' ? 1 : 0, 1.4, dt));
    b.orbit.position.set(here.x, lerp(here.y, here.y * 0.55, z) + 0.06 * Math.sin(t * 0.8), here.z + 0.25 * z);
    b.orbit.rotation.set(0.09 * Math.sin(t * 0.5), t * 0.42, 0.09 * Math.cos(t * 0.4));
    b.orbit.scale.setScalar(1 + 0.5 * z);
    b.hoop.position.set(here.x, lerp(here.y - 0.12, 0.1, z), here.z + 0.25 * z);
    b.hoop.rotation.set((0.2 + 0.05 * Math.sin(t * 0.6)) * (1 - z), 0, (0.14 + 0.05 * Math.cos(t * 0.5)) * (1 - z));
    b.hoop.scale.setScalar(1 + 0.3 * z);
    b.hoop.rotateY(-t * 0.22);
    const sky = SITE[view.species].sky,
      aside = c.wear?.back === 'kite' ? -1 : 1; // it makes room for a kite
    b.sky.position.set(
      top.x + sky[0] * aside + 0.05 * Math.sin(t * 0.33),
      top.y + sky[1] + 0.04 * Math.sin(t * 0.7),
      top.z + sky[2],
    );
    b.sky.rotation.y = 0.1 * Math.sin(t * 0.4);
    // Free, it wanders around its head. On a chain, it doesn't get far.
    const held = smoothstep(0.1, 0.5, e),
      o = t * 0.35,
      free = [top.x + Math.cos(o) * 1.02, top.y + 0.1 + 0.2 * Math.sin(t * 0.9), top.z + Math.sin(o) * 0.9],
      tied = [
        top.x + 0.84 + 0.05 * Math.sin(t * 1.7),
        top.y + 0.16 + 0.05 * Math.sin(t * 2.3),
        top.z + 0.18 + 0.05 * Math.cos(t * 1.3),
      ];
    b.star.position.set(...mixed(free, tied, held));
    // It has a good side, and it keeps that toward whoever's looking.
    const look = this.eye && !first ? view.group.worldToLocal(X.copy(this.eye)).sub(b.star.position) : X.set(0, 0, 1);
    b.star.rotation.set(
      0,
      Math.atan2(look.x, look.z) + 0.35 * Math.sin(t * 0.6) * (1 - held),
      (0.16 + 0.1 * held) * Math.sin(t * (1.1 + held)),
    );
    const w = place('handL', [0, 0, 0]);
    b.sag.position.copy(b.star.position).lerp(w, 0.5);
    b.sag.position.y -= 0.3;

    glows.begin();
    for (const l of this.mesh.geometry.userData.lights) {
      const k = this.grown(l.part);
      if (k < 0.05) continue;
      const p = place(l.bone, l.at);
      glows.put(
        p.x,
        p.y,
        p.z,
        (0.32 + 0.02 * Math.sin(t * 5 + l.at[1] * 9)) * l.size * k,
        l.color,
        0.5 * Math.min(1, k),
      );
    }
    const pop = (k, n) => (now[k] >= n ? Math.max(0, rise(t - (this.born[k + n] ?? -9))) : 0);
    if (now.all) {
      const p = b.star.position,
        k = this.born.all1 === undefined ? 1 : clamp(rise(t - this.born.all1));
      glows.put(p.x, p.y, p.z, 0.85 * k, STAR, 0.34 * k);
      for (let i = 1; i < 5; i++) {
        const o1 = o - i * 0.13;
        glows.put(
          top.x + Math.cos(o1) * 1.02,
          top.y + 0.1 + 0.2 * Math.sin((t - i * 0.37) * 0.9),
          top.z + Math.sin(o1) * 0.9,
          0.2 - i * 0.03,
          STAR,
          (0.5 - i * 0.1) * (1 - held) * k,
        );
      }
    }
    const rain = pop('b', 4) * (1 - smoothstep(0.1, 0.5, g));
    if (rain > 0.1)
      for (let i = 0; i < 9; i++) {
        const f = (t * 0.75 + i * 0.381) % 1,
          p = b.sky.position;
        glows.put(
          p.x + Math.sin(i * 2.4) * 0.42,
          p.y - 0.14 - f * 0.75,
          p.z + Math.cos(i * 1.7) * 0.16,
          0.085,
          MIST,
          rain * 0.75 * Math.min(1, f * 6, (1 - f) * 3),
        );
      }
    if (now.b >= 2) {
      const k = this.u.uCast.value;
      if (k > 0.05) glows.put(here.x, here.y, here.z + 0.35, 1.5, this.u.uTone.value[5], 0.3 * k);
    }
    glows.show();
  }
  dispose() {
    this.skeleton.dispose();
    this.mesh.material.dispose();
    this.mesh.customDepthMaterial.dispose();
  }
}
let empty = null;
function blank() {
  if (empty) return empty;
  empty = new THREE.BufferGeometry();
  for (const [k, n] of [
    ['position', 3],
    ['normal', 3],
    ['color', 3],
    ['fx', 3],
    ['root', 4],
    ['more', 2],
    ['skinWeight', 4],
  ])
    empty.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(3 * n), n));
  empty.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(12), 4));
  empty.setIndex([0, 1, 2]);
  return empty;
}
