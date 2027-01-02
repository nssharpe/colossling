// The six sleeping giants of the far islands. Each is one jointed sculpture plus carved parts, all in a
// single mesh: one material paints hide, moss or snow cover, glowing cracks, and the flowers or spikes
// that grow out as its mood changes. Extra layers (glass, a glowing throat, fog) are only used where needed.
// Built at about 2.6 units tall, then drawn BIG times larger.
import * as THREE from 'three';
import { clamp, lerp, damp, smoothstep, makeRng } from '../util.js';
import { at, ball, lathe, lump, flat, warp, tube, spike, hex, stand, sheet } from './scenery.js';

const BIG = 5,
  TAU = Math.PI * 2,
  C = (c) => new THREE.Color(c),
  ease = (x) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };
const both = (fn) => {
  fn('L', 1);
  fn('R', -1);
};

// ---- the material ------------------------------------------------------------------------------
const NOISE = `
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
// Things that sprout shrink into their own root until the mood calls for them. Cloth and fur sway.
const MOVE = `
{ float w = aRoot.w, grow = w == 0. ? 1. : w > 2. ? uMound : w > 0. ? smoothstep(w - .22, w + .22, uGood) : smoothstep(-w - .22, -w + .22, uEvil);
  transformed = mix(aRoot.xyz, transformed, grow);
  float s = aSway * uSway; transformed += s * vec3(sin(uTime * 1.3 + position.y * 3.1 + position.z * 2.), .35 * sin(uTime * 1.7 + position.x * 4.), cos(uTime * 1.1 + position.y * 2.6 + position.x * 2.)); }`;
const MOVE_PARS = 'attribute vec4 aRoot; attribute float aSway; uniform float uGood, uEvil, uTime, uSway, uMound;';
const PAL = ['main', 'belly', 'accent', 'glow', 'cover', 'cover2'];

function hide(u, kind, opts) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, ...opts });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${MOVE_PARS} attribute vec3 aTone; attribute vec4 aFx; varying vec3 vTone, vBind; varying vec4 vFx;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvTone = aTone; vBind = position; vFx = aFx;${MOVE}`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vTone, vBind; varying vec4 vFx; uniform vec3 uMain, uBelly, uAccent, uGlow, uCoverA, uCoverB, uGrain, uFlashC; uniform float uGood, uEvil, uTime, uFlash, uCover, uBury, uHeat, uLamp, uFlood, uFray, uStone;${NOISE}`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .16, vFx.y);')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
vec3 upv = (viewMatrix * vec4(0., 1., 0., 0.)).xyz; float own = min(1., vTone.x + vTone.y + vTone.z), mottle = n3(vBind * 4.3 + 2.), grain = n3(vBind * uGrain);
diffuseColor.rgb *= mix(vec3(1.), uMain * vTone.x + uBelly * vTone.y + uAccent * vTone.z, own); diffuseColor.rgb *= mix(1., .74 + .3 * mottle + .24 * grain, max(own, .45));
float cover = smoothstep(.0, .3, dot(normal, upv) * .8 + (mottle - .5) * .7 + uCover * 1.5 - 1.05) * mix(vFx.w, vFx.w > .005 && vFx.w < .02 ? 1. : own, uBury) * ${(KINDS[kind]?.cover ?? 1).toFixed(2)};
diffuseColor.rgb = mix(diffuseColor.rgb, mix(uCoverA, uCoverB, n3(vBind * 7. + 5.)) * (.86 + .28 * grain), cover);
${KINDS[kind]?.paint || ''}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
{ vec3 vd = normalize(vViewPosition); float rim = pow(1. - saturate(dot(vd, normal)), 2.6), anger = clamp(uEvil + uHeat * .5, 0., 1.4);
  float crack = 0.; ${KINDS[kind]?.bare ? 'if (false && ' : 'if ('}vFx.z > .01 && anger > .01) { float v = 1. - abs(n3(vBind * 2.9 + 9.) * 2. - 1.), v2 = 1. - abs(n3(vBind * 5.1 + 21.) * 2. - 1.); crack = max(smoothstep(.925, .985, v), smoothstep(.945, .99, v2) * .7) * vFx.z * (1. - cover * .7) * smoothstep(.02, .5, anger); }
  diffuseColor.rgb *= 1. - .5 * min(1., crack);
  totalEmissiveRadiance += uGlow * crack * (1.5 + .6 * sin(uTime * 2.2 + vBind.y * 5.) + uHeat * 2.);
  totalEmissiveRadiance += vFx.x > 0. ? diffuseColor.rgb * vFx.x * uLamp : uGlow * -vFx.x * anger;
  totalEmissiveRadiance += diffuseColor.rgb * rim * (.18 + .4 * uGood) + uGlow * rim * anger * .3 + uFlashC * uFlash * (.14 + rim);
  ${KINDS[kind]?.glow || ''} }`,
      )
      .replace('#include <opaque_fragment>', `${KINDS[kind]?.end || ''}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'titan:' + kind;
  return m;
}
// Shadows have to know what has sprouted, too.
function shade(u) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + MOVE_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + MOVE);
  };
  m.customProgramCacheKey = () => 'titan-shade';
  return m;
}
const KINDS = {
  // Ice and amber: hard facets lit from inside, with no extra render pass.
  glass: {
    cover: 0.12,
    mat: { transparent: true, roughness: 0.2 },
    order: 2,
    glow: `{ float fr = pow(1. - abs(dot(vd, normal)), 1.8); vec3 rr = reflect(-vd, normal); float f = n3(rr * 3.1 + vBind * 2.2), g = n3(rr * 7. - vBind * 3.); vec3 bow = .55 + .45 * cos(6.283 * (f * 1.6 + g * .3 + vec3(0., .33, .67)));
  diffuseColor.rgb *= 1. - .55 * uEvil; vec3 body = mix(diffuseColor.rgb, bow, uGood * .45 * vFx.w); totalEmissiveRadiance += body * (.16 + .4 * fr + 1.5 * pow(f, 5.) + .5 * step(.68, g)) + uGlow * anger * (.18 + .75 * fr) + uGlow * uHeat * .4; diffuseColor.a = mix(.8, .98, fr); }`,
  },
  // The Lampeater's throat: thin skin with a lamp behind it.
  throat: {
    cover: 0,
    noShadow: true,
    mat: { transparent: true, roughness: 0.4 },
    order: 2,
    glow: `{ float fc = abs(dot(vd, normal)), vein = 1. - abs(n3(vBind * 5.5) * 2. - 1.), pulse = .85 + .15 * sin(uTime * 2.4 - vBind.y * 7.); totalEmissiveRadiance += uAccent * uLamp * pulse * (.35 + .95 * fc * fc) * (1. - .5 * smoothstep(.8, .97, vein)); diffuseColor.a = mix(.95, .5, fc * fc); }`,
  },
  // The Hush: layers of fog that fray at the hem, fill with color from the ground up, or set to stone.
  veil: {
    cover: 0,
    bare: true,
    mat: { transparent: true, side: THREE.DoubleSide, roughness: 0.95 },
    order: 2,
    paint: `
float tide, edge, thin; vec3 hue; { float drift = n3(vec3(vBind.x * 1.5 + uTime * .12, vBind.y * 5.5 - uTime * .1, vBind.z * 1.5)), fine = n3(vec3(vBind.x * 7., vBind.y * 6. - uTime * .3, vBind.z * 7.)); edge = vFx.z + ((drift - .5) * .7 + (fine - .5) * .55) * uFray * smoothstep(.0, .35, vFx.z); if (edge > .96) discard; thin = smoothstep(.12, .6, drift);
  tide = smoothstep(0., .08, uFlood) * smoothstep(0., .22, uFlood * 1.5 - vBind.y / 2.7 - (drift - .35) * .3); float h = clamp(vBind.y / 2.5, 0., 1.); hue = mix(mix(vec3(1., .6, .16), vec3(1., .26, .4), smoothstep(0., .35, h)), mix(vec3(.42, .26, .92), vec3(.16, .7, .85), smoothstep(.6, 1., h)), smoothstep(.25, .7, h));
  diffuseColor.rgb *= mix(.72 + .56 * drift, 1., uStone); diffuseColor.rgb = mix(diffuseColor.rgb, hue * (.55 + .6 * drift), tide); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.4, .39, .42) * (.5 + .6 * mottle + .4 * grain), uStone); if (!gl_FrontFacing) diffuseColor.rgb *= mix(.24, .8, tide); }`,
    glow: 'diffuseColor.a = mix(smoothstep(.96, .62, edge) * mix(.25, .96, smoothstep(.04, .55, abs(dot(vd, normal)))) * mix(1., thin, .55), 1., uStone); totalEmissiveRadiance += hue * tide * .2;',
  },
};

// ---- clay --------------------------------------------------------------------------------------
// The same melting blobs as sculpt.js ({ a, r } or { a, b, r, r2 }), but only the blocks the surface passes
// through are ever measured, which makes something this big about three times quicker to build.
function carve(blobs, { cell = 0.07, melt = 0.13, boneSharp = 11, toneSharp = 26 } = {}) {
  const Q = blobs.map((q) => {
    const e = Array.isArray(q.r),
      b = q.b || q.a,
      d = b.map((v, i) => v - q.a[i]);
    return {
      bone: q.bone || 0,
      tone: q.tone || 0,
      paint: q.paint ?? 1,
      k: q.melt ?? melt,
      e,
      x: q.a[0],
      y: q.a[1],
      z: q.a[2],
      dx: d[0],
      dy: d[1],
      dz: d[2],
      dd: d[0] ** 2 + d[1] ** 2 + d[2] ** 2,
      r: e ? Math.max(...q.r) : q.r,
      r2: q.r2 ?? q.r,
      rx: e ? q.r[0] : 0,
      ry: e ? q.r[1] : 0,
      rz: e ? q.r[2] : 0,
      lo: e ? Math.min(...q.r) : 0,
    };
  });
  const far = (q, x, y, z) => {
    // distance to one blob; eggs are approximate
    const px = x - q.x,
      py = y - q.y,
      pz = z - q.z;
    if (q.e) {
      const ax = px / q.rx,
        ay = py / q.ry,
        az = pz / q.rz,
        k0 = Math.sqrt(ax * ax + ay * ay + az * az);
      if (k0 < 1e-4) return -q.lo;
      const bx = ax / q.rx,
        by = ay / q.ry,
        bz = az / q.rz;
      return (k0 * (k0 - 1)) / Math.sqrt(bx * bx + by * by + bz * bz);
    }
    if (!q.dd) return Math.sqrt(px * px + py * py + pz * pz) - q.r;
    let h = (px * q.dx + py * q.dy + pz * q.dz) / q.dd;
    h = h < 0 ? 0 : h > 1 ? 1 : h;
    const ex = px - q.dx * h,
      ey = py - q.dy * h,
      ez = pz - q.dz * h;
    return Math.sqrt(ex * ex + ey * ey + ez * ez) - q.r - (q.r2 - q.r) * h;
  };
  const melted = (list, x, y, z) => {
    let d = 1e9;
    for (let i = 0; i < list.length; i++) {
      const q = list[i],
        e = far(q, x, y, z),
        k = q.k,
        gap = d > e ? d - e : e - d;
      if (e < d) d = e;
      if (gap < k) {
        const h = (k - gap) / k;
        d -= h * h * k * 0.25;
      }
    }
    return d;
  };
  const lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  for (const q of blobs)
    for (const p of q.b ? [q.a, q.b] : [q.a])
      for (let i = 0; i < 3; i++) {
        const r = (Array.isArray(q.r) ? q.r[i] : Math.max(q.r, q.r2 ?? 0)) + cell * 2 + 0.04;
        lo[i] = Math.min(lo[i], p[i] - r);
        hi[i] = Math.max(hi[i], p[i] + r);
      }
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1),
    v = new Float32Array(nx * ny * nz),
    B = 4,
    half = (B * cell * Math.sqrt(3)) / 2,
    bx = Math.ceil(nx / B),
    by = Math.ceil(ny / B),
    bz = Math.ceil(nz / B),
    near = new Array(bx * by * bz),
    soft = Math.max(...Q.map((q) => q.k)),
    at = (i, j, k) => i + nx * (j + ny * k);
  for (let c = 0, n = 0; c < bz; c++)
    for (let b = 0; b < by; b++)
      for (let a = 0; a < bx; a++, n++) {
        const x = lo[0] + (a + 0.5) * B * cell,
          y = lo[1] + (b + 0.5) * B * cell,
          z = lo[2] + (c + 0.5) * B * cell;
        let min = 1e9;
        const ds = Q.map((q) => {
          const d = q.e ? Math.hypot(x - q.x, y - q.y, z - q.z) - q.r : far(q, x, y, z);
          if (d < min) min = d;
          return d;
        });
        const list = (near[n] = Q.filter((_, i) => ds[i] < Math.max(min, -half) + half * 2 + soft)),
          mid = melted(list, x, y, z),
          skip = Math.abs(mid) > half * 1.5 + 0.05,
          i1 = Math.min(nx, (a + 1) * B),
          j1 = Math.min(ny, (b + 1) * B),
          k1 = Math.min(nz, (c + 1) * B);
        for (let k = c * B; k < k1; k++)
          for (let j = b * B; j < j1; j++)
            for (let i = a * B, m = at(i, j, k); i < i1; i++, m++)
              v[m] = skip ? mid : melted(list, lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
      }
  const listAt = (x, y, z) =>
    near[
      clamp(Math.floor((x - lo[0]) / (B * cell)), 0, bx - 1) +
        bx *
          (clamp(Math.floor((y - lo[1]) / (B * cell)), 0, by - 1) +
            by * clamp(Math.floor((z - lo[2]) / (B * cell)), 0, bz - 1))
    ];
  // One corner per cell the surface crosses, joined into quads.
  const corner = new Int32Array(v.length).fill(-1),
    P = [],
    c = new Float64Array(8),
    index = [],
    ED = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const o = at(i, j, k);
        let inside = 0;
        for (let n = 0; n < 8; n++)
          if ((c[n] = v[o + (n & 1) + ((n >> 1) & 1) * nx + (n >> 2) * nx * ny]) < 0) inside++;
        if (!inside || inside === 8) continue;
        let sx = 0,
          sy = 0,
          sz = 0,
          m = 0;
        for (let n = 0; n < 24; n += 2) {
          const a = ED[n],
            b = ED[n + 1];
          if (c[a] < 0 === c[b] < 0) continue;
          const t = c[a] / (c[a] - c[b]);
          sx += (a & 1) + ((b & 1) - (a & 1)) * t;
          sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
          m++;
        }
        corner[o] = P.length / 3;
        P.push(lo[0] + (i + sx / m) * cell, lo[1] + (j + sy / m) * cell, lo[2] + (k + sz / m) * cell);
      }
  const quad = (a, b, d, e, flip) => {
      if (a < 0 || b < 0 || d < 0 || e < 0) return;
      if (flip) index.push(a, d, b, a, e, d);
      else index.push(a, b, d, a, d, e);
    },
    X = 1,
    Y = nx,
    Z = nx * ny;
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = at(i, j, k),
          s = v[o] < 0;
        if (s !== v[o + X] < 0) quad(corner[o - Y - Z], corner[o - Z], corner[o], corner[o - Y], !s);
        if (s !== v[o + Y] < 0) quad(corner[o - X - Z], corner[o - X], corner[o], corner[o - Z], !s);
        if (s !== v[o + Z] < 0) quad(corner[o - X - Y], corner[o - Y], corner[o], corner[o - X], !s);
      }
  // Slide onto the true surface, then tie each point to its nearest bones and paint.
  const verts = [],
    bw = new Float64Array(1 + Math.max(...Q.map((q) => q.bone))),
    e = cell * 0.6;
  for (let n = 0; n < P.length; n += 3) {
    let x = P[n],
      y = P[n + 1],
      z = P[n + 2];
    const L = listAt(x, y, z);
    let gx = melted(L, x + e, y, z) - melted(L, x - e, y, z),
      gy = melted(L, x, y + e, z) - melted(L, x, y - e, z),
      gz = melted(L, x, y, z + e) - melted(L, x, y, z - e);
    const gl = Math.hypot(gx, gy, gz) || 1;
    gx /= gl;
    gy /= gl;
    gz /= gl;
    const d = melted(L, x, y, z);
    x -= gx * d;
    y -= gy * d;
    z -= gz * d;
    let min = 1e9;
    const ds = L.map((q) => {
        const t = far(q, x, y, z);
        if (t < min) min = t;
        return t;
      }),
      tone = [0, 0, 0],
      si = [0, 0, 0, 0],
      sw = [0, 0, 0, 0],
      used = [];
    for (let i = 0; i < L.length; i++) {
      const q = L[i],
        w = Math.exp((min - ds[i]) * boneSharp);
      if (!bw[q.bone]) used.push(q.bone);
      if (w > bw[q.bone]) bw[q.bone] = w;
      tone[q.tone] += Math.exp((min - ds[i]) * toneSharp) * q.paint;
    }
    used.sort((a, b) => bw[b] - bw[a]);
    let sum = 0;
    for (let i = 0; i < 4 && i < used.length; i++) {
      si[i] = used[i];
      sum += sw[i] = bw[used[i]];
    }
    for (let i = 0; i < 4; i++) sw[i] /= sum;
    for (const b of used) bw[b] = 0;
    const ts = tone[0] + tone[1] + tone[2];
    verts.push({ p: [x, y, z], n: [gx, gy, gz], tone: tone.map((t) => t / ts), si, sw });
  }
  return { verts, index };
}

// ---- the building kit --------------------------------------------------------------------------
// Corners go straight into typed arrays that double when full; plain arrays took longer than the sculpting.
const FIELDS = { position: 3, normal: 3, color: 3, aTone: 3, aFx: 4, aRoot: 4, aSway: 1, skinIndex: 4, skinWeight: 4 };
class Layer {
  constructor() {
    this.n = this.m = 0;
    this.cap = 6000;
    this.idx = new Uint32Array(36000);
    for (const [k, s] of Object.entries(FIELDS))
      this[k] = new (k === 'skinIndex' ? Uint16Array : Float32Array)(this.cap * s);
  }
  room(verts, corners) {
    while (this.n + verts > this.cap) {
      this.cap *= 2;
      for (const k in FIELDS) {
        const a = new this[k].constructor(this.cap * FIELDS[k]);
        a.set(this[k]);
        this[k] = a;
      }
    }
    while (this.m + corners > this.idx.length) {
      const a = new Uint32Array(this.idx.length * 2);
      a.set(this.idx);
      this.idx = a;
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    for (const k in FIELDS)
      g.setAttribute(k, new THREE.BufferAttribute(this[k].slice(0, this.n * FIELDS[k]), FIELDS[k]));
    g.setIndex(new THREE.BufferAttribute(this.idx.slice(0, this.m), 1));
    return g;
  }
}
const NONE = {},
  val = (v, x, y, z) => (typeof v === 'function' ? v(x, y, z) : v) || 0,
  put3 = (a, i, x, y, z) => {
    a[i] = x;
    a[i + 1] = y;
    a[i + 2] = z;
  },
  put4 = (a, i, x, y, z, w) => {
    a[i] = x;
    a[i + 1] = y;
    a[i + 2] = z;
    a[i + 3] = w;
  };
class Kit {
  constructor() {
    this.joints = [];
    this.ix = {};
    this.where = {};
    this.layers = {};
    this.eyes = [];
    this.joint('base', null, [0, 0, 0]);
    this.joint('root', 'base', [0, 0, 0]);
  }
  joint(name, parent, p, rot = null, order = 'YXZ') {
    this.ix[name] = this.joints.length;
    this.where[name] = p;
    this.joints.push([name, parent, p, rot, order]);
    return name;
  }
  layer(n) {
    return (this.layers[n] ||= new Layer());
  }
  // Blobs name their bone. paint(v) gets { p, n, tone } and may return { c, crack, cover, sway }.
  body(blobs, opt = {}, paint = null) {
    const t0 = performance.now(),
      { verts, index } = carve(
        blobs.map((q) => ({ ...q, bone: this.ix[q.bone] })),
        opt,
      ),
      L = this.layer('main'),
      base = L.n;
    this.sculptMs = performance.now() - t0;
    this.surf = verts;
    this.bodyTris = index.length / 3;
    L.room(verts.length, index.length);
    for (const s of verts) {
      const o = paint?.(s) || NONE,
        c = o.c ?? 1,
        i = L.n++,
        { p, n, tone: t, si, sw } = s;
      put3(L.position, i * 3, p[0], p[1], p[2]);
      put3(L.normal, i * 3, n[0], n[1], n[2]);
      put3(L.color, i * 3, c, c, c);
      put3(L.aTone, i * 3, t[0], t[1], t[2]);
      put4(L.aFx, i * 4, o.glow || 0, o.gloss || 0, o.crack ?? 1, o.cover ?? 1);
      L.aSway[i] = o.sway || 0;
      put4(L.skinIndex, i * 4, si[0], si[1], si[2], si[3]);
      put4(L.skinWeight, i * 4, sw[0], sw[1], sw[2], sw[3]);
    }
    for (let i = 0; i < index.length; i++) L.idx[L.m++] = base + index[i];
  }
  // bone: a name, a spot on the skin, or fn(x, y, z) => [[name, weight], ...].
  // o: top color, tone (0..2 follows the mood palette), glow (<0 only in anger), gloss, crack, cover (0.01: only when asleep), root + when (>0 kind, <0 cruel), sway, layer
  add(bone, g, color, o = {}) {
    const L = this.layer(o.layer || 'main'),
      P = g.attributes.position.array,
      N = g.attributes.normal.array,
      count = P.length / 3,
      ix = g.index?.array,
      base = L.n,
      c = C(color),
      c2 = o.top ? C(o.top) : c,
      root = o.root || [0, 0, 0],
      tone = o.tone,
      when = o.when || 0,
      gloss = o.gloss || 0;
    L.room(count, ix ? ix.length : count);
    let si = [0, 0, 0, 0],
      sw = [1, 0, 0, 0];
    if (typeof bone === 'string') {
      if (!(bone in this.ix)) throw new Error('no bone ' + bone);
      si = [this.ix[bone], 0, 0, 0];
    } else if (bone.si) ({ si, sw } = bone);
    let lo = 1e9,
      hi = -1e9;
    for (let i = 1; i < P.length; i += 3) {
      if (P[i] < lo) lo = P[i];
      if (P[i] > hi) hi = P[i];
    }
    for (let j = 0; j < count; j++) {
      const x = P[j * 3],
        y = P[j * 3 + 1],
        z = P[j * 3 + 2],
        t = (y - lo) / (hi - lo || 1),
        i = L.n++;
      put3(L.position, i * 3, x, y, z);
      put3(L.normal, i * 3, N[j * 3], N[j * 3 + 1], N[j * 3 + 2]);
      put3(L.color, i * 3, lerp(c.r, c2.r, t), lerp(c.g, c2.g, t), lerp(c.b, c2.b, t));
      put3(L.aTone, i * 3, tone === 0 ? 1 : 0, tone === 1 ? 1 : 0, tone === 2 ? 1 : 0);
      put4(L.aFx, i * 4, val(o.glow, x, y, z), gloss, val(o.crack, x, y, z), val(o.cover, x, y, z));
      put4(L.aRoot, i * 4, root[0], root[1], root[2], when);
      L.aSway[i] = val(o.sway, x, y, z);
      if (typeof bone === 'function') {
        const w = bone(x, y, z),
          s = w.reduce((a, b) => a + b[1], 0) || 1;
        for (let k = 0; k < w.length; k++) {
          L.skinIndex[i * 4 + k] = this.ix[w[k][0]];
          L.skinWeight[i * 4 + k] = w[k][1] / s;
        }
      } else {
        put4(L.skinIndex, i * 4, si[0], si[1], si[2], si[3]);
        put4(L.skinWeight, i * 4, sw[0], sw[1], sw[2], sw[3]);
      }
    }
    if (ix) for (let i = 0; i < ix.length; i++) L.idx[L.m++] = base + ix[i];
    else for (let i = 0; i < count; i++) L.idx[L.m++] = base + i;
  }
  // Grow a small plant or spike (a list of [shape, color, options], built along +y) out of a place.
  plant(spot, parts, { when = 0, k = 1, spin = 0, lean = 0, sink = 0 } = {}) {
    const d = spot.n.map((v, i) => lerp(v, i === 1 ? 1 : 0, lean)),
      p = spot.p.map((v, i) => v - spot.n[i] * sink);
    for (const [g, color, o = {}] of parts)
      this.add(spot.bone || spot, stand(g, p, d, k, spin), color, { ...o, root: p, when });
  }
  // Drifted ground around a sleeper. It sinks away as the giant gets up.
  mound(rx, ry, rz, x = 0, z = 0, seed = 3) {
    this.add(
      'base',
      at(lump(new THREE.SphereGeometry(1, 26, 6, 0, TAU, 0, Math.PI / 2), 0.16, seed), x, -0.03, z, rx, ry, rz),
      '#ffffff',
      { tone: 0, cover: 1, root: [x, -0.1, z], when: 3 },
    );
  }
  // The skin point that scores lowest.
  near(score, list = this.surf) {
    let best = null,
      m = 1e9;
    for (const s of list) {
      const v = score(s.p, s.n, s);
      if (v < m) {
        m = v;
        best = s;
      }
    }
    return best;
  }
  // Places on the skin that pass a test, spread apart.
  spots(n, seed, test, gap = 0.12) {
    const r = makeRng(seed),
      list = this.surf.filter(test),
      out = [];
    for (let i = 0; i < n * 40 && out.length < n && list.length; i++) {
      const s = list[Math.floor(r() * list.length)];
      if (out.every((o) => Math.hypot(o.p[0] - s.p[0], o.p[1] - s.p[1], o.p[2] - s.p[2]) > gap)) out.push(s);
    }
    return out;
  }
  // An eye with two lids, a wandering gaze and a pupil that narrows. It lights up in anger.
  eye(
    n,
    parent,
    p,
    r,
    {
      yaw = 0,
      pitch = 0,
      iris = '#7a4b22',
      pupil = 0.5,
      white = '#fff8ea',
      tone = 0,
      lid = '#ffffff',
      glow = 0,
      ring = 0.86,
    } = {},
  ) {
    const e = 'eye' + n;
    this.joint(e, parent, p, [-pitch, yaw, 0]);
    this.joint('gaze' + n, e, p);
    this.joint('pup' + n, 'gaze' + n, p);
    for (const l of ['lid', 'low']) this.joint(l + n, e, p, null, 'ZXY');
    const put = (g) => {
        g.rotateX(-pitch);
        g.rotateY(yaw);
        g.translate(...p);
        return g;
      },
      cap = (k, a) => new THREE.SphereGeometry(r * k, 14, 5, 0, TAU, 0, a).rotateX(Math.PI / 2),
      half = () => new THREE.SphereGeometry(r * 1.17, 14, 6, 0, TAU, 0, Math.PI / 2);
    this.add(e, put(new THREE.SphereGeometry(r, 16, 11)), white, { gloss: 0.8, glow: glow || -0.8 });
    this.add('gaze' + n, put(cap(1.02, ring)), iris, { gloss: 0.8, glow: glow ? glow * 0.6 : -1.2 });
    this.add('pup' + n, put(cap(1.05, pupil)), '#17101a', { gloss: 1 });
    this.add(e, put(new THREE.SphereGeometry(r * 0.19, 7, 5).translate(r * 0.32, r * 0.4, r * 0.83)), '#ffffff', {
      glow: 1.2,
    });
    this.add('lid' + n, put(half()), lid, { tone });
    this.add('low' + n, put(half().rotateX(Math.PI)), lid, { tone });
    this.eyes.push({ n, k: Math.sign(p[0]) || 1 });
  }
  finish() {
    const out = {};
    let tris = 0;
    for (const [n, L] of Object.entries(this.layers)) {
      out[n] = L.geometry();
      tris += L.m / 3;
    }
    this.layers = null;
    this.surf = null;
    this.geo = out;
    this.tris = tris;
    return this;
  }
}
// Smooth rings with crisp edges between them; bend(v) shapes every ring alike.
function rings(pts, seg, bend) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const g = warp(lathe([pts[i], pts[i + 1]], seg), bend),
      n = g.attributes.normal;
    for (let j = 0; j < 2; j++) {
      const b = seg * 2 + j,
        v = new THREE.Vector3(n.getX(j) + n.getX(b), n.getY(j) + n.getY(b), n.getZ(j) + n.getZ(b)).normalize();
      n.setXYZ(j, v.x, v.y, v.z);
      n.setXYZ(b, v.x, v.y, v.z);
    }
    out.push(g);
  }
  return out;
}
const blossom = (color, k = 0.1, mid = '#ffd65a') => [
  [
    tube(
      [
        [0, 0, 0],
        [0, k * 1.1, 0],
      ],
      k * 0.09,
      1,
      4,
    ),
    '#5f9a4a',
  ],
  ...[0, 1, 2, 3, 4].map((i) => [
    at(ball(5, 3), Math.cos(i * 1.257) * k * 0.5, k * 1.15, Math.sin(i * 1.257) * k * 0.5, k * 0.46, k * 0.2, k * 0.46),
    color,
    { glow: 0.12 },
  ]),
  [at(ball(6, 4), 0, k * 1.24, 0, k * 0.28), mid, { glow: 0.2 }],
];
const tuft = (k = 0.1, a = '#5f9a4a', b = '#a9d873') =>
  [0, 1, 2, 3].map((i) => [
    at(
      new THREE.ConeGeometry(0.16 * k, k, 4),
      Math.cos(i * 1.6) * k * 0.2,
      k * 0.45,
      Math.sin(i * 1.6) * k * 0.2,
      1,
      1,
      1,
      Math.sin(i * 1.6) * 0.4,
      0,
      -Math.cos(i * 1.6) * 0.4,
    ),
    a,
    { top: b },
  ]);

// ---- poses -------------------------------------------------------------------------------------
class Pose {
  constructor(ix) {
    this.ix = ix;
    this.v = new Float32Array(Object.keys(ix).length * 9);
    this.clear();
  }
  clear() {
    const v = this.v;
    for (let i = 0; i < v.length; i++) v[i] = i % 9 > 5 ? 1 : 0;
    return this;
  }
  r(n, x = 0, y = 0, z = 0) {
    const i = this.ix[n] * 9,
      v = this.v;
    v[i] += x;
    v[i + 1] += y;
    v[i + 2] += z;
  }
  p(n, x = 0, y = 0, z = 0) {
    const i = this.ix[n] * 9 + 3,
      v = this.v;
    v[i] += x;
    v[i + 1] += y;
    v[i + 2] += z;
  }
  s(n, x = 1, y = x, z = x) {
    const i = this.ix[n] * 9 + 6,
      v = this.v;
    v[i] *= x;
    v[i + 1] *= y;
    v[i + 2] *= z;
  }
  toward(o, k) {
    const v = this.v,
      w = o.v;
    for (let i = 0; i < v.length; i++) v[i] += (w[i] - v[i]) * k;
    return this;
  }
}

// Steam, smoke, dust and little lights: one draw call of soft round cards, placed in the world.
class Motes {
  constructor(max = 56) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.max = max;
    this.list = [];
    this.n = 0;
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.c = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    for (const x of [this.a, this.b, this.c]) x.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iAt', this.a);
    g.setAttribute('iCol', this.b);
    g.setAttribute('iAdd', this.c);
    g.instanceCount = 0;
    this.u = { uLight: { value: 1 } };
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
      uniforms: this.u,
      vertexShader:
        'attribute vec4 iAt, iCol; attribute float iAdd; varying vec2 vU; varying vec4 vC; varying float vA; void main(){ vU=position.xy; vC=iCol; vA=iAdd; vec4 v=viewMatrix*vec4(iAt.xyz,1.); vC.a*=smoothstep(420.,120.,-v.z); v.xy+=position.xy*iAt.w; gl_Position=projectionMatrix*v; }',
      fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vA; uniform float uLight; void main(){ float d=length(vU); if(d>1.) discard; float puff=smoothstep(1.,.25,d), dot=pow(1.-d,2.2); float a=vC.a*mix(puff,dot,vA); vec3 c=vC.rgb*mix((.72+.3*vU.y+.12*(1.-d))*uLight,1.4,vA); gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-vA)); }`,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.onBeforeRender = (_, scene) => {
      const h = (this.hemi ||= scene.children.find((o) => o.isHemisphereLight));
      this.u.uLight.value = h ? clamp(h.intensity / 1.45, 0.3, 1.1) * (h.intensity < 1.1 ? 0.6 : 1) : 1;
    };
  }
  // o: x y z, vx vy vz, size, grow, life, c (color), a (opacity), add (1 = a light)
  add(o) {
    if (this.list.length >= this.max) this.list.shift();
    const c = C(o.c);
    this.list.push({ vx: 0, vy: 0, vz: 0, grow: 0, a: 1, add: 0, t: 0, drag: 0.6, ...o, r: c.r, g: c.g, b: c.b });
  }
  update(dt) {
    let n = 0;
    this.list = this.list.filter((p) => (p.t += dt) < p.life);
    for (const p of this.list) {
      const k = p.t / p.life,
        d = Math.exp(-p.drag * dt);
      p.vx *= d;
      p.vz *= d;
      if (!p.add) p.vy *= d;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      this.a.setXYZW(n, p.x, p.y, p.z, Math.max(0.01, p.size + p.grow * p.t));
      this.b.setXYZW(n, p.r, p.g, p.b, p.a * Math.min(1, k * 7) * (1 - k) ** (p.add ? 0.6 : 0.9));
      this.c.setX(n, p.add);
      n++;
    }
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

// A four-legged walk: w is the gait angle. Legs are arm/fore/paw in front, leg/foot behind.
function quad(P, w, { swing = 0.42, lift = 0.06, roll = 0.055, bob = 0.035 } = {}) {
  P.p('root', Math.sin(w) * roll, Math.abs(Math.sin(w)) * bob, 0);
  P.r('root', 0, 0, Math.sin(w) * roll);
  P.r('chest', 0, Math.sin(w) * roll, 0);
  P.r('head', 0.05 + Math.cos(w * 2) * 0.04, -Math.sin(w) * 0.1);
  both((s, q) => {
    const a = Math.sin(w) * q,
      l = Math.max(0, Math.cos(w) * q),
      b = Math.max(0, -Math.cos(w) * q);
    P.r('arm' + s, -a * swing - l * 0.12, 0, q * l * 0.12);
    P.r('fore' + s, -l * 0.4);
    P.r('paw' + s, a * 0.35 + l * 0.6);
    P.p('arm' + s, 0, l * lift, 0);
    P.r('leg' + s, a * swing);
    P.p('leg' + s, 0, b * (lift + 0.01), 0);
    P.r('foot' + s, -a * swing);
  });
}

// ---- Old Grumble: a grouchy grandfather of a volcano, with basalt eyebrows and a kettle's temper -----
const HILL = [
  [0.86, 0.66],
  [0.78, 0.9],
  [0.62, 0.95],
  [0.58, 1.15],
  [0.45, 1.2],
  [0.41, 1.39],
  [0.3, 1.43],
  [0.25, 1.63],
  [0.19, 1.67],
  [0.13, 1.6],
  [0.1, 1.5],
  [0.005, 1.47],
];
const hillBend = (v) => {
  const a = Math.atan2(v.z, v.x),
    k = 1 + 0.07 * Math.sin(a * 3 + v.y * 2) + 0.05 * Math.sin(a * 5 + 1.7),
    h = clamp((v.y - 0.66) / 1);
  v.x = v.x * k + 0.05 + h * 0.1;
  v.z = v.z * k * 1.08 - 0.14 - h * h * 0.1;
  v.y += (0.035 * Math.sin(a * 2 + 0.6) + 0.02 * Math.sin(a * 7)) * (1 - h * 0.6);
};
const grumble = {
  grain: [9, 22, 9],
  lampBase: 1,
  pal: {
    evil: {
      main: '#3b2a2b',
      belly: '#5a382f',
      accent: '#332a30',
      glow: '#ff5210',
      cover: '#2c2528',
      cover2: '#4a3c3c',
    },
    mid: { main: '#8a6b5c', belly: '#c7a184', accent: '#857a7c', glow: '#ff8a3c', cover: '#6d6560', cover2: '#8f8a72' },
    good: {
      main: '#b98563',
      belly: '#f3d6ae',
      accent: '#b8a392',
      glow: '#ffd98a',
      cover: '#5fa848',
      cover2: '#a5d364',
    },
  },
  build(K) {
    K.joint('hips', 'root', [0, 0.52, -0.6]);
    K.joint('core', 'hips', [0, 0.52, -0.6]);
    K.joint('spine', 'core', [0, 0.62, 0]);
    K.joint('chest', 'spine', [0, 0.64, 0.5]);
    K.joint('neck', 'chest', [0, 0.56, 0.86]);
    K.joint('head', 'neck', [0, 0.54, 1.12]);
    K.joint('jaw', 'head', [0, 0.36, 1.12]);
    K.joint('tongue', 'jaw', [0, 0.24, 1.3]);
    K.joint('hill', 'spine', [0, 0.8, -0.12]);
    K.joint('vent', 'hill', [0.13, 1.4, -0.22]);
    K.joint('tail', 'hips', [0, 0.6, -1]);
    both((s, k) => {
      K.joint('arm' + s, 'chest', [0.56 * k, 0.62, 0.56]);
      K.joint('fore' + s, 'arm' + s, [0.76 * k, 0.35, 0.64]);
      K.joint('paw' + s, 'fore' + s, [0.8 * k, 0.13, 0.72]);
      K.joint('leg' + s, 'hips', [0.48 * k, 0.5, -0.64]);
      K.joint('foot' + s, 'leg' + s, [0.62 * k, 0.15, -0.64]);
      K.joint('ear' + s, 'head', [0.4 * k, 0.8, 1.12]);
      K.joint('brow' + s, 'head', [0.24 * k, 0.84, 1.46]);
      K.joint('must' + s, 'head', [0.07 * k, 0.45, 1.74]);
    });
    const q = [],
      add = (bone, tone, a, r, more = {}) => q.push({ bone, tone, a, r, ...more });
    add('hips', 0, [0, 0.55, -0.62], [0.62, 0.44, 0.46]);
    add('spine', 0, [0, 0.63, -0.05], [0.78, 0.48, 0.66]);
    add('spine', 1, [0, 0.42, 0.05], [0.6, 0.32, 0.72], { paint: 1.4 });
    add('chest', 0, [0, 0.66, 0.54], [0.68, 0.48, 0.44]);
    add('tail', 0, [0, 0.6, -0.96], 0.18, { b: [0, 0.72, -1.24], r2: 0.11 });
    add('neck', 0, [0, 0.6, 0.86], 0.4, { b: [0, 0.6, 1.1], r2: 0.36 });
    add('head', 0, [0, 0.63, 1.26], [0.47, 0.35, 0.35]);
    add('head', 1, [0, 0.52, 1.54], [0.37, 0.2, 0.25], { paint: 1.3 });
    add('jaw', 1, [0, 0.23, 1.2], 0.17, { b: [0, 0.14, 1.36], r2: 0.17, melt: 0.05 });
    add('jaw', 1, [0, 0.14, 1.42], [0.31, 0.1, 0.27], { melt: 0.09 });
    both((s, k) => {
      add('chest', 0, [0.48 * k, 0.76, 0.54], [0.33, 0.33, 0.36]);
      add('head', 0, [0.23 * k, 0.83, 1.4], [0.22, 0.1, 0.17], { melt: 0.09 });
      add('ear' + s, 0, [0.5 * k, 0.9, 1.1], [0.17, 0.17, 0.08], { melt: 0.06 });
      add('ear' + s, 1, [0.5 * k, 0.9, 1.16], [0.1, 0.1, 0.06], { melt: 0.04, paint: 1.5 });
      add('arm' + s, 0, [0.58 * k, 0.62, 0.56], 0.28, { b: [0.76 * k, 0.36, 0.64], r2: 0.23 });
      add('fore' + s, 0, [0.76 * k, 0.35, 0.64], 0.23, { b: [0.8 * k, 0.15, 0.72], r2: 0.22 });
      add('paw' + s, 2, [0.82 * k, 0.12, 0.84], [0.28, 0.14, 0.3], { melt: 0.08 });
      add('leg' + s, 0, [0.48 * k, 0.5, -0.64], 0.28, { b: [0.62 * k, 0.2, -0.64], r2: 0.2 });
      add('foot' + s, 2, [0.64 * k, 0.1, -0.55], [0.23, 0.12, 0.27], { melt: 0.08 });
    });
    K.body(q, {}, ({ p, n, tone }) => ({
      c: 0.78 + 0.22 * clamp(p[1] / 0.9 + n[1] * 0.3),
      crack: tone[1] > 0.5 ? 0.35 : 1,
      cover: tone[1] > 0.4 || p[2] > 1 ? 0.12 : tone[2] > 0.4 ? 0.3 : smoothstep(0.35, 0.95, p[1]),
    }));
    // The hill: uneven garden steps, a vent, and a crooked spout like a kettle's.
    rings(HILL, 26, hillBend).forEach((g, i) =>
      K.add(i > 6 ? 'vent' : 'hill', g, i > 8 ? '#2a1c1c' : i % 2 ? '#e6dcd2' : '#a89a94', {
        tone: i > 8 ? undefined : 2,
        crack: i > 8 ? 0 : i % 2 ? 0.5 : 1,
        cover: i > 8 ? 0 : i % 2 ? 1 : 0.35,
        glow: i > 8 ? -1.6 : 0,
      }),
    );
    K.add(
      'vent',
      tube(
        [
          [-0.1, 1.24, 0.02],
          [-0.28, 1.34, 0.1],
          [-0.36, 1.5, 0.13],
          [-0.45, 1.58, 0.17],
        ],
        (t) => lerp(0.1, 0.052, t),
        8,
        8,
      ),
      '#8d8086',
      { top: '#c9bcb6', tone: 2, crack: 0.8 },
    );
    K.add('vent', at(ball(7, 5), -0.455, 1.585, 0.172, 0.045), '#1a1214', { glow: -1.5 });
    // Basalt: wild eyebrows, a drooping mustache, toenails, a few columns along the back.
    const stone = { top: '#a39aa3', crack: 0.9 };
    both((s, k) => {
      [
        [0.05, 0.16, 0.05, -0.1],
        [0.13, 0.25, 0.058, 0.18],
        [0.22, 0.31, 0.06, 0.45],
        [0.31, 0.26, 0.055, 0.75],
        [0.38, 0.17, 0.045, 1.05],
      ].forEach(([x, h, r, a]) =>
        K.add(
          'brow' + s,
          stand(hex(r, h, r * 0.92), [x * k, 0.83, 1.5 - x * 0.22], [Math.sin(a) * k, Math.cos(a), 0.35]),
          '#55505c',
          stone,
        ),
      );
      [
        [0.05, 0.27, 0.05, -1.25],
        [0.09, 0.36, 0.056, -0.85],
        [0.13, 0.4, 0.056, -0.5],
        [0.17, 0.33, 0.048, -0.16],
      ].forEach(([x, h, r, a]) =>
        K.add(
          'must' + s,
          stand(hex(r * 0.9, h, r), [x * k, 0.47 + x * 0.12, 1.76 - x * 0.3], [Math.cos(a) * k, Math.sin(a), 0.12]),
          '#4d4854',
          { ...stone, top: '#8f8792' },
        ),
      );
      for (const [bone, x, z, r] of [
        ['paw' + s, 0.82, 1.08, 0.075],
        ['foot' + s, 0.64, -0.34, 0.06],
      ])
        for (const d of [-1, 0, 1])
          K.add(
            bone,
            stand(
              hex(r, 0.17, r * 0.72),
              [(x + d * r * 2.1) * k, 0.09, z - Math.abs(d) * 0.05],
              [d * 0.25 * k, 0.12, 1],
            ),
            '#4d4854',
            { top: '#8f8792', gloss: 0.3 },
          );
      K.eye(s, 'head', [0.235 * k, 0.685, 1.5], 0.12, { yaw: 0.32 * k, pitch: 0.05, iris: '#b5702a' });
      K.add('jaw', stand(hex(0.05, 0.17, 0.034), [0.18 * k, 0.19, 1.63], [0.12 * k, 1, 0.1]), '#efe2c4', {
        gloss: 0.4,
      });
      for (let i = 0; i < 3; i++)
        K.add(
          'chest',
          stand(
            hex(0.075 - i * 0.012, 0.3 - i * 0.05, 0.06 - i * 0.01),
            [(0.52 + i * 0.1) * k, 0.92 - i * 0.07, 0.4 - i * 0.12],
            [0.6 * k, 1, -0.35],
          ),
          '#55505c',
          stone,
        );
    });
    K.add('head', at(ball(12, 9), 0, 0.62, 1.76, 0.155, 0.115, 0.11), '#4a3336', { gloss: 0.6, cover: 0.01 });
    for (const k of [1, -1])
      K.add('head', at(ball(6, 4), 0.07 * k, 0.6, 1.85, 0.036, 0.026, 0.03), '#1c1114', { glow: -1.2 });
    K.add('head', at(ball(12, 8), 0, 0.34, 1.42, 0.3, 0.13, 0.26), '#3a1518', { glow: -0.7 });
    K.add('tongue', at(ball(9, 6), 0, 0.25, 1.45, 0.14, 0.045, 0.2), '#d9746c', { gloss: 0.4 });
    // Kind: a garden on every step. Cruel: black glass.
    const r = makeRng(7),
      on = (i, a, f = 0.5) => {
        const v = new THREE.Vector3(
          Math.cos(a) * lerp(HILL[i][0], HILL[i + 1][0], f),
          lerp(HILL[i][1], HILL[i + 1][1], f),
          Math.sin(a) * lerp(HILL[i][0], HILL[i + 1][0], f),
        );
        hillBend(v);
        return { p: v.toArray(), n: [0, 1, 0], bone: i > 5 ? 'vent' : 'hill' };
      };
    const cols = ['#ff8fae', '#fff3f0', '#ffcf5a', '#c79bff'];
    for (let i = 0; i < 26; i++) {
      const st = [1, 1, 3, 1, 3, 5][i % 6],
        sp = on(st, i * 2.399 + 0.3, 0.3 + r() * 0.4);
      K.plant(sp, i % 3 === 2 ? tuft(0.13) : blossom(cols[i % 4], 0.1 + r() * 0.05), {
        when: 0.35 + (i % 5) * 0.08,
        spin: r() * 6,
      });
    }
    for (const [st, a, h] of [
      [1, 0.9, 0.32],
      [1, 2.6, 0.26],
      [3, 4.4, 0.28],
      [1, 5.3, 0.3],
    ])
      K.plant(
        on(st, a),
        [
          [
            tube(
              [
                [0, 0, 0],
                [0.01, h * 0.5, 0],
              ],
              [0.026, 0.018],
              2,
              5,
            ),
            '#7a5a44',
          ],
          [at(lump(ball(8, 6), 0.2, st + 3), 0, h * 0.72, 0, h * 0.34), '#4f9a4c', { top: '#b4e07a' }],
          [at(ball(6, 4), h * 0.2, h * 0.62, h * 0.2, h * 0.1), '#ff7a5e'],
        ],
        { when: 0.5, spin: a },
      );
    for (let i = 0; i < 11; i++) {
      const st = [0, 2, 4, 6][i % 4],
        a = i * 2.399 + 1.1,
        sp = on(st, a, 0.7);
      sp.n = [Math.cos(a) * 0.75, 0.75, Math.sin(a) * 0.75];
      K.plant(sp, [[flat(spike(0.055, 0.3 + r() * 0.16, 0.1, 5, 1)), '#17121a', { gloss: 0.9, glow: -0.12 }]], {
        when: -0.4 - (i % 3) * 0.12,
        spin: r() * 6,
      });
    }
  },
  cover: (c) => (c.st === 'sleep' ? 1.2 : c.st === 'beaten' ? 0.95 : lerp(0.52, 0.86, c.good) - c.evil * 0.5),
  pose(P, c) {
    const { t, k, st, good: g, evil: e } = c,
      br = Math.sin(t * 1.35),
      jaw = (x) => P.r('jaw', x);
    jaw(-0.3);
    P.s('hill', 1 + br * 0.006, 1 + br * 0.014);
    P.r('tail', 0.1, Math.sin(t * 1.4) * 0.2, 0);
    P.r('chest', br * 0.012);
    P.r('head', -br * 0.02);
    P.r('neck', e * 0.16 - g * 0.1);
    P.p('root', 0, g * 0.03 - e * 0.05, 0);
    both((s, q) => {
      P.r('ear' + s, 0, 0, q * (g * 0.15 - e * 0.5 + Math.sin(t * 0.8 + q) * 0.05));
      P.r('brow' + s, 0, 0, q * (e * 0.38 - g * 0.12));
      P.p('brow' + s, 0, g * 0.05 - e * 0.05, 0);
      P.r('must' + s, 0, 0, q * (g * 0.42 - e * 0.25 - 0.05 + Math.sin(t * 1.35 + 0.5) * 0.03));
    });
    const aim = (w) => {
      P.r('head', c.ax * 0.6 * w, c.ay * 0.6 * w);
      P.r('neck', 0, c.ay * 0.35 * w);
    };
    if (st === 'sleep') {
      P.p('root', 0, -0.68 + br * 0.008, 0);
      P.r('neck', 0.34);
      P.r('head', 0.2);
      P.s('hill', 1.03, 1.06);
      both((s, q) => P.r('ear' + s, 0.5, 0, -q * 0.9));
      return;
    }
    if (st === 'beaten') {
      P.p('root', 0, -0.4 + br * 0.008, 0);
      P.r('neck', 0.02, 0.2);
      P.r('head', -0.06, 0.25, 0.12);
      both((s, q) => {
        P.r('arm' + s, -0.5, 0, q * 0.3);
        P.r('leg' + s, 0, 0, q * 0.4);
        P.r('must' + s, 0, 0, q * 0.3);
      });
      return;
    }
    if (st === 'walk') {
      quad(P, c.gait);
      P.r('hill', 0, 0, -Math.sin(c.gait - 0.6) * 0.05);
      aim(0.7);
      return;
    }
    if (st === 'wind') {
      const u = ease(k / 1.05),
        sh = Math.sin(t * 46) * 0.012 * smoothstep(0.9, 1.6, k);
      P.p('root', sh, 0.02, -0.1 * u);
      P.r('core', -0.78 * u + sh);
      P.r('neck', -0.05 * u);
      P.r('head', 0.42 * u);
      jaw(0.34 * u);
      P.s('hill', 1 + 0.05 * u, 1 + 0.12 * u);
      P.s('vent', 1 + 0.16 * u);
      both((s, q) => {
        P.r('arm' + s, -1.25 * u, 0, q * 0.75 * u);
        P.r('fore' + s, -0.45 * u);
        P.r('paw' + s, -0.5 * u);
        P.r('must' + s, 0, 0, q * 0.3 * u);
        P.r('leg' + s, 0.1 * u, 0, q * 0.12 * u);
        P.r('ear' + s, 0, 0, -q * 0.3 * u);
      });
      return;
    }
    if (st === 'slam') {
      const u = ease(k / 0.13),
        back = ease((k - 0.3) / 0.4);
      P.r('core', lerp(-0.78, lerp(0.16, 0, back), u));
      P.p('root', 0, lerp(0.02, lerp(-0.13, 0, back), u), 0.12 * (1 - back));
      P.r('head', lerp(0.42, lerp(-0.25, 0, back), u));
      jaw(0.3 * (1 - back));
      P.s('hill', 1 + 0.06 * u * (1 - back), 1 - 0.12 * u * (1 - back));
      both((s, q) => {
        P.r('arm' + s, lerp(-1.25, -0.2 * (1 - back), u), 0, q * lerp(0.75, 0.3 * (1 - back), u));
        P.r('fore' + s, -0.45 * (1 - u));
      });
      return;
    }
    if (st === 'hurt') {
      const u = Math.sin(clamp(k / 0.5) * Math.PI);
      P.p('root', 0.03 * u, 0.02 * u, -0.14 * u);
      P.r('core', -0.12 * u, 0, 0.1 * u);
      P.r('head', -0.25 * u, 0.3 * u, 0.12 * u);
      jaw(0.3 * u);
      P.s('hill', 1 + 0.05 * u, 1 - 0.1 * u);
      return;
    }
    if (st === 'rest') {
      const h = Math.sin(t * 3.4);
      P.p('root', 0, -0.27 + h * 0.012, 0);
      P.r('neck', 0.1);
      P.r('head', -0.06 + h * 0.03, 0, 0.14);
      jaw(0.22 + h * 0.08);
      P.s('tongue', 1.1, 1, 2);
      P.r('tongue', 0.22);
      P.s('hill', 1 + h * 0.012, 1 + h * 0.03);
      both((s, q) => {
        P.r('arm' + s, -0.55, 0, q * 0.5);
        P.r('fore' + s, 0.2, 0, -q * 0.2);
        P.r('leg' + s, 0.3, 0, q * 0.55);
        P.r('ear' + s, 0, 0, -q * 0.5);
        P.r('brow' + s, 0, 0, -q * 0.3);
      });
      return;
    }
    if (st === 'happy') {
      const w = t * 4.2,
        m = Math.sin(w);
      P.p('root', m * 0.05, Math.abs(m) * 0.09, 0);
      P.r('root', 0, 0, m * 0.075);
      P.r('hill', 0, 0, -Math.sin(w - 0.7) * 0.08);
      P.s('hill', 1 - Math.abs(m) * 0.02, 1 + Math.abs(m) * 0.05);
      P.r('head', -0.12, 0, -m * 0.2);
      jaw(0.12 + Math.abs(m) * 0.1);
      P.r('tail', 0.1, Math.sin(t * 12) * 0.5);
      both((s, q) => {
        const l = Math.max(0, m * q);
        P.r('arm' + s, -l * 0.5, 0, q * l * 0.3);
        P.r('fore' + s, -l * 0.5);
        P.p('leg' + s, 0, -l * 0.04, 0);
        P.r('must' + s, 0, 0, q * 0.12 * m * q);
      });
      aim(0.4);
      return;
    }
    aim(1);
    P.r('head', 0, Math.sin(t * 0.43) * 0.1, Math.sin(t * 0.6) * 0.03);
    both((s, q) => P.r('must' + s, 0, 0, q * Math.max(0, Math.sin(t * 0.9)) ** 8 * Math.sin(t * 22) * 0.08));
  },
  fx(v, c, dt) {
    const { st, good: g, evil: e } = c,
      hot = st === 'wind' || st === 'slam',
      rate = st === 'sleep' ? 0.7 : st === 'beaten' ? 0.5 : hot ? 16 : st === 'happy' ? 3.4 : 1.4 + e * 3;
    v.every('vent', rate, dt, () => {
      const p = v.tip('vent', [0.14, 1.62, -0.24]),
        dark = clamp(e + (hot ? 0.3 : 0));
      v.puff(p, {
        vy: hot ? 7 : 2 + e,
        spread: hot ? 2.4 : 0.5,
        size: 0.7 + e * 0.4,
        grow: hot ? 1.5 : 0.75,
        life: 3 + e,
        c: C('#ffffff').lerp(C('#4a3f44'), dark),
        a: st === 'sleep' ? 0.4 : 0.75,
      });
    });
    if (e > 0.25 || hot)
      v.every('ember', hot ? 26 : e * 7, dt, () =>
        v.puff(v.tip('vent', [0.14, 1.6, -0.24]), {
          vy: hot ? 12 : 5,
          spread: hot ? 5 : 1.8,
          size: hot ? 0.7 : 0.42,
          life: 1.3,
          c: '#ff6a1c',
          add: 0.55,
        }),
      );
    if (g > 0.3 && st !== 'sleep')
      v.every('kettle', st === 'happy' ? 5 : 1.6, dt, () => {
        const p = v.tip('vent', [-0.47, 1.6, 0.18]);
        v.puff(p, { vx: -1.6, vy: 2.6, spread: 0.3, size: 0.28, grow: 0.8, life: 1.3, c: '#ffffff', a: 0.9 });
      });
    if (st === 'rest')
      v.every('huff', 2.2, dt, () =>
        v.puff(v.tip('head', [0, 0.5, 1.95]), {
          vz: 1.6,
          vy: 0.5,
          spread: 0.6,
          size: 0.3,
          grow: 0.9,
          life: 1.1,
          c: '#ffffff',
          a: 0.6,
        }),
      );
  },
};

// ---- Drumlin: a walking mountainside in a shaggy coat, with a frozen beard and scrolls of ice for horns -----
// One lock of hair, built along +y, flat and a little curled.
const lock = (len, w, curl = 0.16) =>
  warp(new THREE.ConeGeometry(1, 1, 5, 3).translate(0, 0.5, 0), (v) => {
    const y = v.y,
      k = w * (0.75 + 1.1 * y - 0.9 * y * y);
    v.x *= k;
    v.z = v.z * k * 0.45 + y * y * len * curl;
    v.y = y * len;
  });
const drumlin = {
  grain: [26, 6, 26],
  stride: 0.75,
  gazeY: 1,
  dust: '#ffffff',
  pal: {
    evil: {
      main: '#39425f',
      belly: '#5b6685',
      accent: '#262c45',
      glow: '#58d8ff',
      cover: '#7f93b8',
      cover2: '#a9bcd8',
    },
    mid: { main: '#7b7396', belly: '#cdc3cf', accent: '#524c66', glow: '#a8ecff', cover: '#dfe9f4', cover2: '#ffffff' },
    good: {
      main: '#b790ac',
      belly: '#fff0e4',
      accent: '#7b6484',
      glow: '#ffd2ee',
      cover: '#fff6fa',
      cover2: '#ffffff',
    },
  },
  build(K) {
    K.joint('hips', 'root', [0, 0.62, -0.72]);
    K.joint('core', 'hips', [0, 0.62, -0.72]);
    K.joint('spine', 'core', [0, 0.85, -0.25]);
    K.joint('chest', 'spine', [0, 0.95, 0.3]);
    K.joint('neck', 'chest', [0, 1.0, 0.72]);
    K.joint('head', 'neck', [0, 0.98, 1.08]);
    K.joint('jaw', 'head', [0, 0.78, 1.26]);
    K.joint('beard', 'jaw', [0, 0.56, 1.42]);
    K.joint('tail', 'hips', [0, 0.78, -1.12]);
    both((s, k) => {
      K.joint('arm' + s, 'chest', [0.42 * k, 0.72, 0.46]);
      K.joint('fore' + s, 'arm' + s, [0.45 * k, 0.4, 0.5]);
      K.joint('paw' + s, 'fore' + s, [0.46 * k, 0.14, 0.52]);
      K.joint('leg' + s, 'hips', [0.36 * k, 0.55, -0.74]);
      K.joint('foot' + s, 'leg' + s, [0.38 * k, 0.15, -0.74]);
      K.joint('ear' + s, 'head', [0.27 * k, 1.05, 1.08]);
    });
    const q = [],
      add = (bone, tone, a, r, more = {}) => q.push({ bone, tone, a, r, ...more });
    add('hips', 0, [0, 0.68, -0.78], [0.5, 0.42, 0.46]);
    add('spine', 0, [0, 0.88, -0.3], [0.58, 0.52, 0.56]);
    add('chest', 0, [0, 1.06, 0.24], [0.7, 0.66, 0.6]);
    add('chest', 0, [0, 1.5, 0.14], [0.42, 0.4, 0.44]);
    add('chest', 0, [0, 1.8, 0.06], [0.22, 0.24, 0.26]);
    add('neck', 0, [0, 1.05, 0.7], 0.42, { b: [0, 1.0, 1.02], r2: 0.33 });
    add('head', 0, [0, 1.03, 1.16], [0.31, 0.29, 0.3]);
    add('head', 1, [0, 0.94, 1.34], 0.21, { b: [0, 0.76, 1.66], r2: 0.19, paint: 1.2 });
    add('head', 1, [0, 0.74, 1.7], [0.24, 0.15, 0.16], { melt: 0.08 });
    add('jaw', 1, [0, 0.62, 1.32], 0.14, { b: [0, 0.54, 1.6], r2: 0.13, melt: 0.05 });
    both((s, k) => {
      add('chest', 0, [0.44 * k, 1.0, 0.36], [0.32, 0.44, 0.36]);
      add('arm' + s, 0, [0.42 * k, 0.72, 0.46], 0.25, { b: [0.45 * k, 0.42, 0.5], r2: 0.2 });
      add('fore' + s, 0, [0.45 * k, 0.4, 0.5], 0.2, { b: [0.46 * k, 0.2, 0.52], r2: 0.18 });
      add('leg' + s, 0, [0.36 * k, 0.55, -0.74], 0.25, { b: [0.38 * k, 0.2, -0.74], r2: 0.17 });
      add('ear' + s, 0, [0.3 * k, 1.04, 1.06], 0.09, { b: [0.5 * k, 0.8, 1.06], r2: 0.075, melt: 0.05 });
      add('head', 0, [0.2 * k, 1.1, 1.36], [0.13, 0.07, 0.12], { melt: 0.07 });
    });
    K.body(q, {}, ({ p, n, tone }) => ({
      c: 0.72 + 0.28 * clamp(p[1] * 0.7 + n[1] * 0.2),
      crack: 0.75,
      cover: tone[1] > 0.45 ? 0 : p[2] > 0.95 ? 0.12 : smoothstep(1.3, 1.8, p[1]),
    }));
    // Snowshoe hooves, split down the middle.
    both((s, k) => {
      for (const [bone, x, z, w] of [
        ['paw' + s, 0.46, 0.56, 1],
        ['foot' + s, 0.38, -0.7, 0.9],
      ])
        for (const d of [-1, 1])
          K.add(
            bone,
            at(ball(9, 6), (x + d * 0.105 * w) * k, 0.07, z + 0.05, 0.12 * w, 0.085, 0.2 * w, 0, d * 0.16 * k),
            '#6b6478',
            { top: '#a79fb4', tone: 2, gloss: 0.35 },
          );
    });
    // The coat: rows of locks, longest at the hem, so the whole hillside sways.
    const r = makeRng(5),
      hang = (y, z0, n, len, w, out, from = 0) => {
        const band = K.surf.filter(
            (v) => Math.abs(v.p[1] - y) < 0.09 && v.si[0] !== K.ix.head && v.tone[1] < 0.5 && v.p[2] < 0.98,
          ),
          turn = new Map(band.map((v) => [v, Math.atan2(v.p[0] * 1.5, v.p[2] - z0)]));
        for (let i = 0; i < n; i++) {
          const a = from + ((i + 0.5 * r()) / n) * TAU,
            yy = y + 0.04 * Math.sin(i * 2.1),
            s = K.near((p, m, q) => {
              let d = Math.abs(turn.get(q) - a) % TAU;
              if (d > Math.PI) d = TAU - d;
              return d * d + Math.abs(p[1] - yy) * 3;
            }, band);
          const l = len * (0.8 + r() * 0.45),
            d = s.n.map((v, j) => v * (s.n[1] + out) - (j === 1 ? 1 : 0)),
            g = lock(l, w * (0.85 + r() * 0.35), 0.1);
          K.add(
            s,
            stand(
              g,
              s.p.map((v, j) => v + s.n[j] * 0.015),
              d,
              1,
              Math.atan2(s.n[0], s.n[2]),
            ),
            r() < 0.35 ? '#ffffff' : '#ddd5e6',
            {
              top: '#857c98',
              tone: 0,
              cover: (x, yy) => clamp((yy - 1.35) * 1.6),
              sway: (x, yy) => Math.max(0, s.p[1] - yy) * 0.09,
            },
          );
        }
      };
    hang(0.56, -0.1, 30, 0.4, 0.13, 0.1);
    hang(0.8, -0.1, 30, 0.42, 0.14, 0.16, 0.1);
    hang(1.04, 0.0, 26, 0.42, 0.14, 0.2);
    hang(1.28, 0.08, 20, 0.4, 0.14, 0.22, 0.2);
    hang(1.5, 0.12, 15, 0.38, 0.13, 0.22);
    hang(1.74, 0.06, 10, 0.34, 0.12, 0.22, 0.2);
    for (let i = 0; i < 9; i++) {
      const x = (i / 8 - 0.5) * 0.5;
      K.add(
        'head',
        stand(
          lock(0.36 + 0.1 * Math.cos(x * 5) + r() * 0.06, 0.085, 0.55),
          [x, 1.32 - x * x * 0.8, 1.12],
          [x * 1.5, 0.12, 1],
          1,
        ),
        i % 2 ? '#ffffff' : '#ddd5e6',
        { top: '#a79cb6', tone: 0, sway: (a, y) => Math.max(0, 1.25 - y) * 0.05 },
      );
    }
    for (let i = 0; i < 4; i++)
      K.add(
        'tail',
        stand(lock(0.42, 0.09), [0, 0.86, -1.16], [Math.sin(i * 1.6) * 0.3, -1, -0.4 + Math.cos(i * 1.6) * 0.3]),
        '#e6e0ea',
        { top: '#a7a0b4', tone: 0, sway: 0.02 },
      );
    // Face, beard and horns.
    K.add('head', at(ball(12, 8), 0, 0.78, 1.83, 0.17, 0.115, 0.08, -0.3), '#5b4a66', { gloss: 0.7 });
    for (const k of [1, -1])
      K.add('head', at(ball(7, 5), 0.075 * k, 0.77, 1.9, 0.034, 0.045, 0.024), '#2a1f33', { glow: -1 });
    K.add('head', at(ball(10, 6), 0, 0.64, 1.5, 0.17, 0.07, 0.2), '#4b2438', { glow: -0.5 });
    both((s, k) => {
      K.eye(s, 'head', [0.215 * k, 1.0, 1.4], 0.098, { yaw: 0.52 * k, pitch: -0.05, iris: '#3f7f9a' });
      for (let i = 0; i < 3; i++)
        K.add(
          'lid' + s,
          stand(
            new THREE.ConeGeometry(0.014, 0.1, 4).translate(0, 0.05, 0),
            [(0.25 + i * 0.03) * k, 1.0, 1.5 - i * 0.03],
            [(0.5 + i * 0.4) * k, 0.1, 1],
          ),
          '#ffffff',
        );
    });
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.055,
        l = 0.46 - Math.abs(i - 4) * 0.06 + (i % 2) * 0.06;
      K.add(
        'beard',
        stand(
          flat(new THREE.ConeGeometry(0.042, l, 5, 1).translate(0, l / 2, 0)),
          [x, 0.52, 1.6 - Math.abs(x) * 0.6 - (i % 2) * 0.09],
          [x * 0.7, -1, -0.12],
        ),
        '#eaf8ff',
        { top: '#a9dcf2', layer: 'glass', cover: 0.5 },
      );
    }
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.06;
      K.add(
        'beard',
        stand(lock(0.42 - Math.abs(x) * 0.7, 0.085), [x, 0.55, 1.46 - Math.abs(x) * 0.3], [x * 0.8, -1, 0]),
        '#ffffff',
        { top: '#d8cfdc', tone: 1, sway: (a, y) => Math.max(0, 0.55 - y) * 0.06 },
      );
    }
    both((s, k) => {
      const boss = '#e6e0ea',
        pts = [...Array(17)].map((_, i) => {
          const t = i / 16,
            a = Math.PI * (0.86 - 2.35 * t),
            R = 0.47 * (1 - t) ** 0.72 + 0.1;
          return [(0.66 + Math.cos(a) * R) * k, 1.2 + Math.sin(a) * R * 0.95, 1.08 + t * 0.5];
        });
      K.add(
        'head',
        flat(tube(pts, (t) => (0.15 * (1 - t) ** 0.8 + 0.022) * (1 + 0.13 * Math.sin(t * 60)), 34, 7)),
        '#4fa9dc',
        { top: '#bfeaff', layer: 'glass', cover: 0.6 },
      );
      for (let i = 0; i < 6; i++)
        K.add(
          'head',
          stand(
            lock(0.2, 0.075, 0.2),
            [0.27 * k, 1.2, 1.08],
            [(0.9 + Math.cos(i) * 0.3) * k, 0.35 + Math.sin(i * 1.05) * 0.9, Math.cos(i * 1.05) * 0.9],
          ),
          boss,
          { top: '#c9bfd2', tone: 0 },
        );
      for (let i = 0; i < 5; i++) {
        const p = pts[2 + i * 2],
          a = 0.4 + i * 0.5;
        K.plant(
          { p: [p[0], p[1] + 0.09 - i * 0.015, p[2]], n: [Math.cos(a) * k * 0.4, 1, 0.3], bone: 'head' },
          blossom(['#ffd34f', '#ffffff', '#ff9fc4'][i % 3], 0.1),
          { when: 0.4 + i * 0.07, spin: i },
        );
      }
      for (let i = 0; i < 4; i++) {
        const p = pts[3 + i * 2],
          a = 1.9 - i * 0.7;
        K.plant(
          { p, n: [Math.cos(a) * k, Math.sin(a), 0.2], bone: 'head' },
          [[flat(spike(0.05, 0.34, 0.1, 5, 1)), '#c4f1ff', { layer: 'glass' }]],
          { when: -0.4 - i * 0.08 },
        );
      }
    });
    // Kind: crocuses push up through the snow. Cruel: a ridge of ice blades.
    for (const [i, sp] of K.spots(34, 9, (v) => v.n[1] > 0.35 && v.p[1] > 0.95 && v.p[2] < 0.85, 0.14).entries()) {
      const c = ['#a56bff', '#ffc93f', '#ffffff', '#d58bff'][i % 4];
      K.plant(
        sp,
        [
          [
            tube(
              [
                [0, 0, 0],
                [0, 0.07, 0],
              ],
              0.014,
              1,
              4,
            ),
            '#6fae5a',
          ],
          [
            lathe(
              [
                [0.005, 0.06],
                [0.05, 0.1],
                [0.055, 0.15],
                [0.03, 0.2],
              ],
              6,
            ),
            c,
            { top: '#ffffff', glow: 0.25 },
          ],
          [at(ball(5, 3), 0, 0.15, 0, 0.022, 0.05, 0.022), '#ff9a2e', { glow: 0.5 }],
        ],
        { when: 0.32 + (i % 6) * 0.07, k: 0.62 + (i % 3) * 0.2, lean: 0.5, spin: i },
      );
    }
    for (let i = 0; i < 9; i++) {
      const z = 0.62 - i * 0.2,
        s = K.near(
          (p, n) => Math.abs(p[0] - (i % 2 ? 0.07 : -0.07)) + Math.abs(p[2] - z) + (n[1] < 0.2 ? 9 : 0) - p[1] * 0.3,
        );
      K.plant(
        s,
        [
          [
            flat(new THREE.ConeGeometry(0.1, 0.62 - Math.abs(i - 3) * 0.06, 5, 1).translate(0, 0.27, 0)),
            '#bfeeff',
            { layer: 'glass' },
          ],
        ],
        { when: -0.32 - (i % 3) * 0.1, lean: 0.4, spin: i, sink: 0.05 },
      );
    }
    K.mound(1.5, 0.52, 1.75, 0, 0.12);
    K.mound(0.8, 0.34, 0.75, 0.7, 1.1, 8);
  },
  cover: (c) => (c.st === 'sleep' ? 1.3 : c.st === 'beaten' ? 1.0 : 0.68 - c.evil * 0.32 - c.good * 0.1),
  sad: (c) => 0.25 * (1 - c.evil),
  pose(P, c) {
    const { t, k, st, good: g, evil: e } = c,
      br = Math.sin(t * 1.1),
      jaw = (x) => P.r('jaw', x);
    P.s('chest', 1 + br * 0.008, 1 + br * 0.012);
    jaw(-0.12 + Math.max(0, Math.sin(t * 2.6)) * 0.07 * (1 - e));
    P.r('jaw', 0, Math.sin(t * 2.6) * 0.06 * (1 - e));
    P.r('neck', e * 0.12 - g * 0.16 + br * 0.015);
    P.r('head', e * 0.1);
    P.r('tail', 0, Math.sin(t * 1.9) * 0.3, 0);
    P.r('beard', Math.sin(t * 1.2) * 0.05, 0, Math.sin(t * 0.9) * 0.05);
    P.p('root', 0, g * 0.03 - e * 0.05, 0);
    both((s, q) =>
      P.r(
        'ear' + s,
        0,
        0,
        q * (g * 0.35 - e * 0.3 + Math.sin(t * 0.9 + q) * 0.06 + (Math.sin(t * 0.61 + q * 2) > 0.95 ? 0.25 : 0)),
      ),
    );
    const aim = (w) => {
      P.r('head', c.ax * 0.5 * w, c.ay * 0.55 * w);
      P.r('neck', 0, c.ay * 0.4 * w);
    };
    if (st === 'sleep') {
      P.p('root', 0, -0.78 + br * 0.01, 0);
      P.r('neck', 0.3, 0.3);
      P.r('head', 0.15, 0.35, 0);
      return;
    }
    if (st === 'beaten') {
      P.p('root', 0, -0.42 + br * 0.01, 0);
      P.r('neck', 0.2, 0.25);
      P.r('head', -0.12, 0.3, 0.14);
      both((s, q) => {
        P.r('arm' + s, -0.6, 0, q * 0.4);
        P.r('leg' + s, -0.3, 0, q * 0.4);
      });
      return;
    }
    if (st === 'walk') {
      quad(P, c.gait, { swing: 0.36, lift: 0.06, roll: 0.05, bob: 0.03 });
      P.r('neck', Math.cos(c.gait * 2) * 0.05);
      P.r('beard', Math.cos(c.gait * 2) * 0.12);
      aim(0.7);
      return;
    }
    if (st === 'wind') {
      const u = ease(k / 1.1),
        sh = Math.sin(t * 44) * 0.012 * smoothstep(0.9, 1.6, k);
      P.p('root', sh, 0.03, -0.08 * u);
      P.r('core', -0.7 * u + sh);
      P.r('neck', -0.25 * u, 0, 0.3 * u);
      P.r('head', 0.2 * u, 0.2 * u, 0.5 * u + sh);
      jaw(0.45 * u);
      both((s, q) => {
        P.r('arm' + s, -0.95 * u - (q > 0 ? 0.35 * u : 0), 0, q * 0.35 * u);
        P.r('fore' + s, 0.9 * u);
        P.r('ear' + s, 0, 0, q * 0.5 * u);
      });
      P.r('beard', 0.4 * u);
      return;
    }
    if (st === 'slam') {
      const u = ease(k / 0.14),
        b = 1 - ease((k - 0.32) / 0.38);
      P.r('core', lerp(-0.7, 0.14 * b, u));
      P.p('root', 0, lerp(0.03, -0.12 * b, u), 0.16 * u * b);
      P.r('neck', lerp(-0.25, 0.3 * b, u), 0, 0.3 * (1 - u));
      P.r('head', lerp(0.2, 0.25 * b, u), -0.25 * u * b, lerp(0.5, -0.15 * b, u));
      both((s, q) => {
        P.r('arm' + s, lerp(-1.1, -0.15 * b, u), 0, q * 0.25 * b);
        P.r('fore' + s, 0.9 * (1 - u));
      });
      return;
    }
    if (st === 'hurt') {
      const u = Math.sin(clamp(k / 0.5) * Math.PI);
      P.p('root', -0.03 * u, 0.02 * u, -0.13 * u);
      P.r('core', -0.1 * u, 0, -0.08 * u);
      P.r('head', -0.3 * u, -0.4 * u, -0.2 * u);
      jaw(0.4 * u);
      return;
    }
    if (st === 'rest') {
      const h = Math.sin(t * 3.1);
      P.p('root', 0, -0.36 + h * 0.012, 0);
      P.s('chest', 1 + h * 0.012, 1 + h * 0.022);
      P.r('neck', 0.2);
      P.r('head', -0.22 + h * 0.03, 0, -0.16);
      jaw(0.25 + h * 0.08);
      both((s, q) => {
        P.r('arm' + s, -0.75, 0, q * 0.45);
        P.r('fore' + s, 0.3);
        P.r('leg' + s, 0.35, 0, q * 0.5);
        P.r('ear' + s, 0, 0, -q * 0.3);
      });
      return;
    }
    if (st === 'happy') {
      const w = t * 3.6,
        m = Math.sin(w);
      P.p('root', m * 0.04, Math.abs(m) * 0.08, 0);
      P.r('root', 0, 0, m * 0.06);
      P.r('neck', -0.18, m * 0.12);
      P.r('head', -0.05, 0, m * 0.32);
      jaw(Math.abs(m) * 0.1);
      P.r('tail', 0, Math.sin(t * 11) * 0.7);
      P.r('beard', 0, 0, -m * 0.3);
      both((s, q) => {
        const l = Math.max(0, m * q);
        P.r('arm' + s, -l * 0.7, 0, q * l * 0.15);
        P.r('fore' + s, l * 0.9);
        P.r('ear' + s, 0, 0, q * (0.4 + Math.abs(m) * 0.4));
      });
      aim(0.4);
      return;
    }
    aim(1);
    P.r('head', 0, Math.sin(t * 0.37) * 0.14, Math.sin(t * 0.5) * 0.04);
  },
  fx(v, c, dt) {
    const { st, good: g, evil: e } = c,
      hot = st === 'wind',
      calm = st === 'sleep' || st === 'beaten';
    v.every('breath', calm ? 0.8 : st === 'rest' ? 4 : hot ? 9 : 1.5 + e * 2, dt, () =>
      v.puff(v.tip('head', [0, 0.72, 1.95]), {
        vz: calm ? 0.4 : 1.8 + e * 2,
        vy: calm ? 0.9 : 0.4,
        spread: 0.5,
        size: 0.35,
        grow: 0.95,
        life: 1.4,
        c: '#ffffff',
        a: calm ? 0.45 : 0.6,
      }),
    );
    if (!calm)
      v.every('flake', hot ? 20 : 3 + e * 4, dt, () => {
        const a = v.rng() * TAU;
        v.puff(v.tip('chest', [Math.cos(a) * 0.75, 1.0 + v.rng() * 0.9, Math.sin(a) * 0.8]), {
          vy: hot ? 5 : -1.1,
          spread: 2,
          size: hot ? 0.34 : 0.17,
          life: 1.8,
          c: hot ? '#9deaff' : '#ffffff',
          add: hot ? 0.6 : 0,
        });
      });
    if (g > 0.35)
      v.every('light', 4 * g, dt, () => {
        const a = v.rng() * TAU;
        v.puff(v.tip('head', [Math.cos(a) * 1.1, 1.2 + Math.sin(a) * 0.5, 1.2]), {
          vy: 0.8,
          spread: 0.8,
          size: 0.34,
          life: 2.2,
          c: ['#ffc4f0', '#a8f2ff', '#fff0a8'][Math.floor(v.rng() * 3)],
          add: 0.8,
        });
      });
  },
};

// ---- Barnacle Nan: a crab grandmother with somebody's fishing boat for a hat, house and front porch ------------
const HULL = { L: 1.12, B: 0.56, D: 0.62 };
// A point on the upturned hull: s runs stern to bow (-0.86..1), f from the gunwale (0) to the keel (1).
const hullAt = (s, f, side, out = 0) => {
  const b = HULL.B * (s > 0 ? (1 - s ** 1.9) ** 0.8 : (1 - Math.abs(s) ** 2.8) ** 0.72),
    g = -0.2 * s * s - (s > 0 ? 0.08 * s * s * s : 0),
    top = HULL.D * (1 - 0.14 * s * s - (s > 0.3 ? 0.75 * (s - 0.3) ** 2 : 0)),
    a = f * Math.PI * 0.5;
  return [
    s * HULL.L + (s > 0.6 ? (1 - f) * (s - 0.6) * 0.3 : 0),
    g + (top - g) * Math.sin(a) ** 0.92 + out * Math.sin(a) * 0.6,
    side * (b + out) * Math.max(0, Math.cos(a)) ** 0.72,
  ];
};
const barnacle = (k) => [
  [
    lathe(
      [
        [k, 0],
        [k * 0.72, k * 0.7],
        [k * 0.45, k * 1.1],
        [k * 0.36, k * 1.08],
        [k * 0.3, k * 0.7],
      ],
      7,
    ),
    '#b9b2a6',
    { top: '#f4efe4' },
  ],
  [at(ball(6, 3), 0, k * 0.72, 0, k * 0.33, k * 0.1, k * 0.33), '#3b3038'],
];
const nan = {
  grain: [14, 14, 14],
  stride: 1.5,
  gazeY: 1.1,
  dust: '#e9d8ab',
  pal: {
    evil: {
      main: '#3a2145',
      belly: '#6d3a4a',
      accent: '#7a1f2b',
      glow: '#ff3d5a',
      cover: '#5a5a4c',
      cover2: '#454a42',
    },
    mid: { main: '#4f8f98', belly: '#e8c9a8', accent: '#c4604e', glow: '#ffd08a', cover: '#dcc894', cover2: '#c9bf8e' },
    good: {
      main: '#58c2bd',
      belly: '#ffe9cf',
      accent: '#ff7a5c',
      glow: '#ffe2a0',
      cover: '#a8cf86',
      cover2: '#ecd9a0',
    },
  },
  build(K) {
    K.joint('core', 'root', [0, 0.55, 0]);
    K.joint('boat', 'core', [0, 0.95, -0.1]);
    K.joint('mouthL', 'core', [0.09, 0.62, 0.56]);
    K.joint('mouthR', 'core', [-0.09, 0.62, 0.56]);
    K.joint('armR', 'core', [-0.55, 0.62, 0.3]);
    K.joint('elbR', 'armR', [-0.95, 0.6, 0.5]);
    K.joint('claw', 'elbR', [-1.02, 0.72, 0.78]);
    K.joint('pinch', 'claw', [-1.02, 0.94, 1.05]);
    K.joint('armL', 'core', [0.5, 0.58, 0.36]);
    K.joint('elbL', 'armL', [0.78, 0.5, 0.6]);
    K.joint('cup', 'elbL', [0.62, 0.66, 0.86]);
    both((s, k) => {
      K.joint('stalk' + s, 'core', [0.2 * k, 0.86, 0.46]);
      K.joint('stalk2' + s, 'stalk' + s, [0.25 * k, 1.06, 0.66]);
      for (let i = 0; i < 3; i++) {
        const z = 0.16 - i * 0.26;
        K.joint(`leg${s}${i}`, 'root', [0.5 * k, 0.55, z]);
        K.joint(`shin${s}${i}`, `leg${s}${i}`, [(1.02 - i * 0.05) * k, 0.8, z * 1.7 - 0.04]);
      }
    });
    const q = [],
      add = (bone, tone, a, r, more = {}) => q.push({ bone, tone, a, r, ...more });
    add('core', 0, [0, 0.72, 0], [0.78, 0.32, 0.54]);
    add('core', 1, [0, 0.58, 0.1], [0.62, 0.26, 0.5], { paint: 1.3 });
    add('core', 0, [0, 0.84, 0.38], [0.5, 0.12, 0.2], { melt: 0.1 });
    add('armR', 0, [-0.55, 0.62, 0.3], 0.14, { b: [-0.94, 0.58, 0.48], r2: 0.15 });
    add('elbR', 0, [-0.95, 0.6, 0.5], 0.15, { b: [-1.02, 0.7, 0.72], r2: 0.17 });
    add('claw', 2, [-1.02, 0.82, 1.0], [0.27, 0.34, 0.36], { melt: 0.09 });
    add('claw', 2, [-1.02, 0.68, 1.2], 0.2, { b: [-0.98, 0.56, 1.54], r2: 0.13 });
    add('claw', 2, [-0.98, 0.56, 1.54], 0.13, { b: [-0.9, 0.68, 1.82], r2: 0.045 });
    add('pinch', 2, [-1.02, 1.04, 1.12], 0.17, { b: [-0.98, 1.17, 1.46], r2: 0.13, melt: 0.06 });
    add('pinch', 2, [-0.98, 1.17, 1.46], 0.13, { b: [-0.9, 0.95, 1.78], r2: 0.045, melt: 0.06 });
    add('armL', 0, [0.5, 0.58, 0.36], 0.1, { b: [0.77, 0.5, 0.58], r2: 0.09 });
    add('elbL', 0, [0.78, 0.5, 0.6], 0.09, { b: [0.67, 0.6, 0.8], r2: 0.08 });
    add('elbL', 2, [0.64, 0.64, 0.86], [0.12, 0.11, 0.12], { melt: 0.05 });
    add('elbL', 2, [0.68, 0.68, 0.92], 0.05, { b: [0.58, 0.66, 1.04], r2: 0.03, melt: 0.04 });
    both((s, k) => {
      add('stalk' + s, 0, [0.2 * k, 0.8, 0.44], 0.085, { b: [0.25 * k, 1.04, 0.65], r2: 0.065, melt: 0.06 });
      add('stalk2' + s, 0, [0.25 * k, 1.04, 0.65], 0.065, { b: [0.29 * k, 1.2, 0.72], r2: 0.09, melt: 0.05 });
      add('core', 2, [0.42 * k, 0.66, 0.42], [0.13, 0.09, 0.09], { melt: 0.09, paint: 0.8 });
    });
    K.body(q, { cell: 0.064 }, ({ p, n, tone }) => ({
      c: 0.76 + 0.24 * clamp(p[1] * 0.8 + n[1] * 0.3),
      crack: 0.9,
      gloss: 0.28,
      cover: tone[1] > 0.5 || tone[2] > 0.5 ? 0.1 : 0.5,
    }));
    // Legs: two hard tapering pieces each, banded, on dark points.
    both((s, k) => {
      for (let i = 0; i < 3; i++) {
        const z = 0.16 - i * 0.26,
          kn = [(1.02 - i * 0.05) * k, 0.8, z * 1.7 - 0.04],
          ft = [(1.3 - i * 0.06) * k, 0.0, z * 2.3 - 0.06];
        K.add(
          `leg${s}${i}`,
          tube([[0.42 * k, 0.56, z], [0.72 * k, 0.72, z * 1.35], kn], (t) => 0.115 - 0.03 * t, 6, 8),
          '#e8eef0',
          { tone: 0, gloss: 0.3, crack: 0.6 },
        );
        K.add(`shin${s}${i}`, at(ball(8, 6), ...kn, 0.105), '#ffffff', { tone: 2, gloss: 0.3 });
        K.add(
          `shin${s}${i}`,
          tube(
            [kn, [lerp(kn[0], ft[0], 0.55) + 0.05 * k, 0.42, lerp(kn[2], ft[2], 0.5)], ft],
            (t) => 0.095 * (1 - t) ** 0.7 + 0.014,
            7,
            7,
          ),
          '#5b4a55',
          { top: '#f0f4f4', tone: 0, gloss: 0.3 },
        );
      }
    });
    // The hat. Planks lap over each other; a few are gone, and lamplight shows through.
    const tilt = new THREE.Matrix4()
        .makeTranslation(0.02, 0.9, -0.08)
        .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.1, 0.2, 0.07))),
      on = (g) => g.applyMatrix4(tilt),
      spot = (s, f, side) => {
        const p = new THREE.Vector3(...hullAt(s, f, side, 0.02)),
          a = new THREE.Vector3(...hullAt(s, f + 0.03, side)).sub(new THREE.Vector3(...hullAt(s, f - 0.03, side))),
          b = new THREE.Vector3(...hullAt(s + 0.03, f, side)).sub(new THREE.Vector3(...hullAt(s - 0.03, f, side))),
          n = b.cross(a).multiplyScalar(-side).normalize();
        const m = new THREE.Matrix3().setFromMatrix4(tilt);
        return { p: p.applyMatrix4(tilt).toArray(), n: n.applyMatrix3(m).toArray(), bone: 'boat' };
      };
    const woods = ['#9c8468', '#8b745c', '#ab9376', '#7f6a56'],
      r = makeRng(3),
      gone = [
        [3, 1, 0.36, 0.62],
        [2, -1, -0.5, -0.1],
        [4, -1, 0.3, 0.55],
      ];
    for (const side of [1, -1]) {
      K.add('boat', on(sheet(12, 6, (u, v) => hullAt(-0.86 + u * 1.86, v, side, -0.03), side < 0)), '#3a2a2a', {
        glow: 0.35,
      });
      K.add(
        'boat',
        on(
          sheet(
            12,
            1,
            (u, v) => {
              const p = hullAt(-0.86 + u * 1.86, 0, side, 0.03 - v * 0.09);
              p[1] -= 0.02;
              return p;
            },
            side > 0,
          ),
        ),
        '#6b5844',
      );
      for (let i = 0; i < 7; i++) {
        const cut = gone.find((g) => g[0] === i && g[1] === side),
          runs = cut
            ? [
                [-0.86, cut[2]],
                [cut[3], 1],
              ]
            : [[-0.86, 1]];
        for (const [a, b] of runs)
          K.add(
            'boat',
            on(
              sheet(
                Math.max(3, Math.round((b - a) * 8)),
                1,
                (u, v) => hullAt(lerp(a, b, u), (i + v * 1.04) / 7, side, v ? 0.002 : 0.034),
                side < 0,
              ),
            ),
            i < 2 ? (i ? '#fff4ea' : '#e9ded4') : woods[Math.floor(r() * 4)],
            { tone: i < 2 ? 2 : undefined, cover: 0.55 },
          );
      }
    }
    {
      const a = [...Array(9)].map((_, i) => hullAt(-0.86, i < 5 ? i / 4 : (8 - i) / 4, i < 5 ? 1 : -1, 0.02)),
        P = [],
        I = [];
      P.push(-0.86 * HULL.L, 0.2, 0);
      for (const p of a) P.push(...p);
      for (let i = 1; i < 9; i++) I.push(0, i + 1, i);
      I.push(0, 1, 9);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setIndex(I);
      K.add('boat', on(flat(g)), '#8b745c');
      K.add(
        'boat',
        on(
          warp(new THREE.BoxGeometry(0.3, 0.62, 0.05, 3, 4, 1), (v) => {
            const y = v.y + 0.31;
            v.x = (v.x + 0.15) * (0.45 + 0.75 * Math.sin(clamp(y / 0.62) * 2.6)) * -1 - 0.95;
            v.y = y + 0.16;
          }).applyMatrix4(new THREE.Matrix4()),
        ),
        '#8d4b3c',
        { top: '#b56a50', cover: 0.3 },
      );
      for (const y of [0.28, 0.56])
        K.add('boat', on(new THREE.BoxGeometry(0.22, 0.04, 0.075).translate(-0.98, y, 0)), '#4a4552');
    }
    K.add(
      'boat',
      on(
        tube(
          [-0.9, -0.5, 0, 0.5, 0.92, 1.02].map((s) => {
            const p = hullAt(Math.min(s, 0.999), 1, 1, 0.02);
            p[2] = 0;
            if (s > 1) {
              p[1] -= 0.26;
              p[0] += 0.1;
            }
            return p;
          }),
          0.035,
          12,
          5,
        ),
      ),
      '#5f4c3c',
      { cover: 0.6 },
    );
    K.add(
      'boat',
      on(
        tube(
          [
            [1.05, -0.02, 0],
            [1.5, 0.12, 0],
          ],
          [0.035, 0.018],
          2,
          5,
        ),
      ),
      '#6b5844',
    );
    // Door, windows, chimney, glass floats on strings.
    for (const [s, f, side, w] of [
      [0.32, 0.42, 1, 0.115],
      [-0.48, 0.4, 1, 0.1],
      [0, 0.45, -1, 0.11],
    ]) {
      const sp = spot(s, f, side);
      K.add('boat', stand(new THREE.TorusGeometry(w, 0.028, 6, 14).rotateX(Math.PI / 2), sp.p, sp.n), '#c9a15a', {
        gloss: 0.6,
      });
      K.add('boat', stand(new THREE.CylinderGeometry(w, w, 0.02, 14), sp.p, sp.n), '#ffd27a', {
        glow: 1.1,
        gloss: 0.5,
      });
      K.add('boat', stand(new THREE.BoxGeometry(w * 2, 0.034, 0.02), sp.p, sp.n), '#8f6d3c');
    }
    {
      const sp = spot(-0.08, 0.3, 1);
      K.add(
        'boat',
        at(
          new THREE.CylinderGeometry(0.15, 0.15, 0.07, 12, 1, false, -Math.PI / 2, Math.PI),
          sp.p[0],
          sp.p[1] + 0.07,
          sp.p[2] + 0.02,
          1,
          1,
          1.15,
          Math.PI / 2 - 0.25,
        ),
        '#54735f',
      );
      K.add(
        'boat',
        at(new THREE.BoxGeometry(0.3, 0.2, 0.07), sp.p[0], sp.p[1] - 0.03, sp.p[2] + 0.045, 1, 1, 1, -0.25),
        '#54735f',
        { top: '#6b8f76' },
      );
      K.add('boat', at(ball(6, 4), sp.p[0] + 0.08, sp.p[1] + 0.02, sp.p[2] + 0.1, 0.022), '#ffd27a', { gloss: 0.8 });
    }
    K.add(
      'boat',
      on(
        tube(
          [
            [-0.55, 0.5, 0.02],
            [-0.56, 0.78, 0.02],
            [-0.66, 0.92, 0.03],
            [-0.64, 1.1, 0.03],
          ],
          0.065,
          9,
          8,
        ),
      ),
      '#5a5560',
      { top: '#8d8794', cover: 0.3 },
    );
    K.add('boat', on(at(new THREE.ConeGeometry(0.13, 0.1, 9), -0.64, 1.2, 0.03)), '#7a4a3c');
    for (const [i, [s, side]] of [
      [0.62, 1],
      [0.86, 1],
      [-0.66, 1],
      [0.4, -1],
      [-0.4, -1],
    ].entries()) {
      const sp = spot(s, 0.01, side),
        l = 0.16 + (i % 2) * 0.1,
        p = sp.p;
      K.add('boat', tube([p, [p[0], p[1] - l, p[2] + 0.02 * side]], 0.008, 1, 4), '#6b5844');
      K.add(
        'boat',
        at(ball(9, 7), p[0], p[1] - l - 0.07, p[2] + 0.02 * side, 0.078),
        ['#5fd0b0', '#7fb8ff', '#ffb45f'][i % 3],
        { gloss: 0.95, glow: (x, y) => 0.25 },
      );
    }
    for (let i = 0; i < 17; i++) {
      const sp = spot(-0.75 + r() * 1.5, 0.12 + r() * 0.75, i % 3 ? 1 : -1);
      K.plant(sp, barnacle(0.045 + r() * 0.045), { spin: i });
    }
    for (const [i, sp] of K.spots(9, 4, (v) => v.tone[2] > 0.6 && v.p[0] < -0.8 && v.n[1] > 0.1, 0.12).entries())
      K.plant(sp, barnacle(0.035 + (i % 3) * 0.012), { spin: i });
    // Face: big sleepy eyes on stalks and a pair of whiskery lips. A shell of tea in the small claw.
    both((s, k) => {
      K.eye(s, 'stalk2' + s, [0.3 * k, 1.3, 0.76], 0.15, { yaw: 0.1 * k, iris: '#8a4f9a', pupil: 0.5, ring: 0.9 });
      K.add(
        'mouth' + s,
        tube(
          [
            [0.0, 0.62, 0.6],
            [0.1 * k, 0.6, 0.625],
            [0.2 * k, 0.64, 0.58],
          ],
          (t) => 0.05 * (1 - t * 0.6),
          5,
          7,
        ),
        '#fff6ea',
        { tone: 1 },
      );
      for (let i = 0; i < 3; i++)
        K.add(
          'mouth' + s,
          stand(
            new THREE.ConeGeometry(0.012, 0.13, 4).translate(0, 0.06, 0),
            [(0.06 + i * 0.055) * k, 0.6, 0.63],
            [(0.3 + i * 0.3) * k, -0.8, 0.6],
          ),
          '#ffffff',
          { tone: 1 },
        );
    });
    K.add('core', at(ball(9, 5), 0, 0.57, 0.585, 0.12, 0.03, 0.03), '#4a1a26');
    K.add(
      'cup',
      at(
        lathe(
          [
            [0.01, 0],
            [0.07, 0.02],
            [0.12, 0.09],
            [0.13, 0.13],
            [0.11, 0.12],
            [0.08, 0.07],
          ],
          11,
        ),
        0.56,
        0.72,
        1.0,
      ),
      '#ffd9c4',
      { top: '#ffffff', gloss: 0.5 },
    );
    K.add('cup', at(new THREE.CylinderGeometry(0.105, 0.105, 0.01, 11), 0.56, 0.82, 1.0), '#9a5a2e', { gloss: 0.9 });
    for (let i = 0; i < 5; i++) {
      K.add(
        'pinch',
        stand(
          hex(0.04 - i * 0.004, 0.07, 0.02, 5),
          [-0.97 + i * 0.012, 1.02 + Math.sin(i * 0.9) * 0.035 - i * 0.012, 1.22 + i * 0.1],
          [0, -1, 0],
        ),
        '#fff0e2',
      );
    }
    // Kind: bunting, window boxes, sea flowers. Cruel: urchin spines.
    const rope = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      rope.push([
        lerp(-0.62, 1.5, t),
        lerp(1.06, 0.13, t) - Math.sin(t * Math.PI) * 0.0 + 0.12 * Math.sin(t * Math.PI),
        0.03,
      ]);
    }
    K.add('boat', on(tube(rope, 0.009, 14, 4)), '#6b5844', { when: 0.3, root: rope[0] });
    rope.slice(1, 12).forEach((p, i) => {
      const g = on(sheet(1, 1, (u, v) => [p[0] + (u - 0.5) * 0.13 * (1 - v), p[1] - v * 0.17, p[2]])),
        h = g.clone();
      h.setIndex([...g.index.array].reverse());
      h.computeVertexNormals();
      const root = new THREE.Vector3(...p).applyMatrix4(tilt).toArray();
      for (const f of [g, h])
        K.add('boat', f, ['#ff6f61', '#ffd257', '#5fc9c1', '#ffffff', '#b48cff'][i % 5], {
          when: 0.4 + i * 0.03,
          root,
          sway: 0.035,
          glow: 0.1,
        });
    });
    for (const [s, f, side] of [
      [0.32, 0.26, 1],
      [-0.48, 0.24, 1],
      [0, 0.27, -1],
    ]) {
      const sp = spot(s, f, side);
      K.plant(
        { ...sp, n: [0, 1, 0] },
        [
          [at(new THREE.BoxGeometry(0.3, 0.07, 0.1), 0, 0, 0.03 * side), '#8a5a3c'],
          ...[-0.1, 0, 0.1].flatMap((x, i) =>
            blossom(['#ff8fae', '#ffffff', '#ffcf5a'][i], 0.1).map(([g, c, o]) => [
              g.translate(x, 0.02, 0.05 * side),
              c,
              o,
            ]),
          ),
        ],
        { when: 0.35 },
      );
    }
    for (let i = 0; i < 12; i++) {
      const sp = spot(-0.7 + (i / 11) * 1.5, 0.55 + (i % 3) * 0.13, i % 2 ? 1 : -1),
        c = ['#ff7fa8', '#ffb14a', '#b98cff'][i % 3];
      K.plant(
        sp,
        [
          [
            tube(
              [
                [0, 0, 0],
                [0, 0.06, 0],
              ],
              0.03,
              1,
              6,
            ),
            c,
          ],
          ...[...Array(7)].map((_, j) => [
            tube(
              [
                [Math.cos(j * 0.9) * 0.02, 0.05, Math.sin(j * 0.9) * 0.02],
                [Math.cos(j * 0.9) * 0.07, 0.1, Math.sin(j * 0.9) * 0.07],
                [Math.cos(j * 0.9) * 0.075, 0.15, Math.sin(j * 0.9) * 0.075],
              ],
              [0.014, 0.008],
              2,
              4,
            ),
            c,
            { top: '#ffffff', glow: 0.2, sway: 0.03 },
          ]),
        ],
        { when: 0.45 + (i % 4) * 0.08, k: 1.1 },
      );
    }
    for (let i = 0; i < 16; i++) {
      const sp = spot(-0.78 + r() * 1.6, 0.2 + r() * 0.75, i % 2 ? 1 : -1);
      K.plant(
        sp,
        [[spike(0.035, 0.36 + r() * 0.16, 0.05, 5, 2), '#2a1626', { top: '#7a1f3a', gloss: 0.7, glow: -0.2 }]],
        { when: -0.36 - (i % 4) * 0.1 },
      );
    }
    for (const [i, sp] of K.spots(8, 6, (v) => v.p[0] < -0.85 && v.n[1] > 0.2, 0.13).entries())
      K.plant(sp, [[spike(0.035, 0.26, 0.1, 5, 2), '#2a1626', { top: '#a02a45', gloss: 0.7 }]], {
        when: -0.4 - (i % 3) * 0.1,
      });
    K.mound(1.75, 0.2, 1.35, 0.05, 0.05);
    K.mound(0.7, 0.24, 0.6, -1.0, 0.7, 6);
  },
  cover: (c) => (c.st === 'sleep' ? 0.95 : 0.42 + c.good * 0.06 - c.evil * 0.1),
  lamp: (c) => (c.st === 'sleep' ? 0.12 : 0.55 + c.good * 0.7 + c.evil * 0.3),
  pose(P, c) {
    const { t, k, st, good: g, evil: e } = c,
      br = Math.sin(t * 1.5);
    const low = (d) => {
        P.p('root', 0, -d, 0);
        both((s, q) => {
          for (let i = 0; i < 3; i++) P.r(`leg${s}${i}`, 0, 0, (q * d) / 0.78);
        });
      },
      snap = (x) => P.r('pinch', -x),
      up = (a, b = 0) => {
        P.r('armR', 0, 0, -a);
        P.r('elbR', -b);
      };
    P.p('core', 0, br * 0.012, 0);
    P.r('boat', br * 0.01, 0, Math.sin(t * 0.8) * 0.012);
    snap(0.12 + Math.max(0, Math.sin(t * 0.9)) ** 6 * 0.3 + e * 0.25);
    both((s, q) => {
      P.r(
        'stalk' + s,
        Math.sin(t * 0.8 + q) * 0.06 + e * 0.35 - g * 0.05,
        0,
        q * (Math.sin(t * 0.6 + q * 2) * 0.05 - g * 0.05 - 0.06),
      );
      P.r('stalk2' + s, -e * 0.1, c.ay * 0.3);
      P.r('mouth' + s, 0, 0, q * (g * 0.5 - e * 0.45 + Math.sin(t * 5 + q) * 0.03));
    });
    P.r('core', c.ax * 0.15, c.ay * 0.25);
    if (e > 0) low(e * 0.08);
    if (st === 'sleep') {
      P.p('root', 0, -0.98 + br * 0.006, 0);
      P.r('boat', 0.12, 0, 0.1);
      P.p('boat', 0, -0.02, 0);
      up(-0.5);
      both((s) => {
        P.r('stalk' + s, 0.9);
        P.r('stalk2' + s, 0.6);
      });
      return;
    }
    if (st === 'beaten') {
      low(0.42);
      P.p('core', 0, br * 0.008 - 0.02, 0);
      P.r('boat', 0.03, 0, -0.03);
      up(-0.28);
      P.r('claw', 0.2, 0.7);
      snap(-0.1);
      both((s, q) => {
        P.r('stalk' + s, 0.3, 0, -q * 0.12);
        P.r('stalk2' + s, 0.25);
        P.r('mouth' + s, 0, 0, q * 0.35);
      });
      return;
    }
    if (st === 'walk') {
      const w = c.gait * 1.3;
      P.r('core', 0, 0, Math.sin(w) * 0.07);
      P.p('core', Math.sin(w) * 0.05, Math.abs(Math.cos(w)) * 0.04, 0);
      P.r('boat', 0, 0, -Math.sin(w - 0.7) * 0.07);
      both((s, q) => {
        for (let i = 0; i < 3; i++) {
          const f = w + (i % 2 ? Math.PI : 0) + (q > 0 ? 0 : Math.PI),
            l = Math.max(0, Math.cos(f));
          P.r(`leg${s}${i}`, 0, -Math.sin(f) * 0.3 * q, q * l * 0.3);
          P.r(`shin${s}${i}`, 0, 0, -q * l * 0.18);
        }
        P.r('stalk' + s, 0, 0, Math.sin(w - 0.9) * 0.12);
      });
      up(0.12 + Math.sin(w) * 0.06);
      return;
    }
    if (st === 'wind') {
      const u = ease(k / 1.05),
        sh = Math.sin(t * 46) * 0.016 * smoothstep(0.9, 1.6, k);
      low(-0.13 * u);
      P.r('core', -0.26 * u, -0.15 * u, -0.2 * u + sh);
      up(1.2 * u);
      P.r('armR', 0, -0.4 * u, 0);
      P.p('elbR', -0.05 * u, 0.3 * u, -0.1 * u);
      P.r('claw', -1.2 * u, 0, 1.3 * u + sh);
      snap(0.7 * u);
      P.s('claw', 1 + 0.28 * u);
      P.r('boat', -0.12 * u, 0, sh);
      P.r('armL', 0, 0, 0.5 * u);
      both((s, q) => {
        P.r('stalk' + s, -0.25 * u, 0, -q * 0.25 * u);
        for (let i = 0; i < 3; i++) P.r(`leg${s}${i}`, 0, 0, -q * 0.1 * u);
      });
      return;
    }
    if (st === 'slam') {
      const u = ease(k / 0.12),
        b = 1 - ease((k - 0.32) / 0.36);
      low(lerp(-0.13, 0.2 * b, u));
      P.r('core', lerp(-0.26, 0.24 * b, u), lerp(-0.15, 0.35 * b, u), lerp(-0.2, 0.08 * b, u));
      up(lerp(1.2, -0.1 * b, u), -0.1 * b * u);
      P.r('armR', 0, -0.4 * (1 - u), 0);
      P.p('elbR', 0, lerp(0.3, 0, u), 0.12 * u * b);
      P.r('claw', lerp(-1.2, 0.35 * b, u), 0.35 * u * b, 1.3 * (1 - u));
      snap(lerp(0.7, -0.1, u) * b);
      P.s('claw', 1 + 0.28 * b);
      P.r('boat', 0.3 * u * b);
      P.p('boat', 0, 0.12 * u * b, 0.12 * u * b);
      both((s) => P.r('stalk' + s, 0.35 * u * b));
      return;
    }
    if (st === 'hurt') {
      const u = Math.sin(clamp(k / 0.5) * Math.PI);
      low(0.1 * u);
      P.p('root', 0.02 * u, 0, -0.12 * u);
      P.r('core', -0.14 * u, 0, 0.1 * u);
      P.p('boat', 0, 0.16 * u, 0);
      P.r('boat', -0.12 * u, 0, -0.12 * u);
      up(-0.2 * u);
      both((s, q) => {
        P.r('stalk' + s, 0.7 * u, 0, -q * 0.2 * u);
        P.p('stalk' + s, 0, -0.08 * u, -0.05 * u);
      });
      return;
    }
    if (st === 'rest') {
      const h = Math.sin(t * 3.3);
      low(0.4 + h * 0.012);
      P.r('core', 0.06, 0, 0.04);
      P.r('boat', 0.14, 0.1, 0.12);
      up(-0.36);
      P.r('claw', 0.12);
      snap(0.25 + h * 0.06);
      P.r('armL', 0, 0, -0.35);
      both((s, q) => {
        P.r('stalk' + s, 0.35 + h * 0.03, 0, -q * 0.75);
        P.r('stalk2' + s, 0.1, 0, -q * 0.5);
      });
      return;
    }
    if (st === 'happy') {
      const w = t * 4.4,
        m = Math.sin(w);
      P.p('core', m * 0.07, Math.abs(m) * 0.08, 0);
      P.r('core', 0, 0, m * 0.1);
      P.p('boat', 0, Math.max(0, Math.sin(w * 2 - 0.6)) * 0.05, 0);
      P.r('boat', 0, 0, -m * 0.09);
      up(0.7 + m * 0.2, 0.1);
      P.r('armR', 0, -0.6, 0);
      P.p('elbR', -0.05, 0.1, 0);
      P.r('claw', -0.75, -0.2, 0.85 + m * 0.25);
      snap(0.25 + 0.3 * Math.sin(w * 2));
      P.r('armL', 0, 0, 0.55 - m * 0.2);
      both((s, q) => {
        P.r('stalk' + s, -0.1, 0, -q * 0.1 - m * 0.25);
        P.r('mouth' + s, 0, 0, q * 0.25);
        for (let i = 0; i < 3; i++) P.r(`leg${s}${i}`, 0, 0, q * Math.max(0, Math.sin(w + i * 2 + q)) * 0.2);
      });
      return;
    }
    const sip = smoothstep(0.86, 1, Math.sin(t * 0.55)) * (1 - e);
    P.r('armL', -0.25 * sip, -0.5 * sip, 0.25 * sip);
    P.r('elbL', -0.3 * sip);
    up(0.04 + br * 0.02);
  },
  fx(v, c, dt) {
    const { st, good: g, evil: e } = c,
      calm = st === 'sleep' || st === 'beaten';
    if (st !== 'sleep')
      v.every('chimney', 1.2 + e * 2.5 + (st === 'happy' ? 2 : 0), dt, () =>
        v.puff(v.tip('boat', [-0.62, 2.12, -0.02]), {
          vx: 0.3,
          vy: 1.7,
          spread: 0.3,
          size: 0.35,
          grow: 0.6,
          life: 2.4,
          c: C('#ffffff').lerp(C('#4a3a48'), e),
          a: 0.7,
        }),
      );
    v.every('drip', st === 'rise' ? 22 : calm ? 0.8 : 2, dt, () => {
      const a = v.rng() * TAU;
      v.puff(v.tip('boat', [Math.cos(a) * 0.95, 0.85, Math.sin(a) * 0.5]), {
        vy: -2.2,
        size: 0.1,
        life: 0.8,
        c: '#c8f4f6',
        add: 0.3,
      });
    });
    if (g > 0.35 && st !== 'sleep')
      v.every('bubble', 3 * g, dt, () => {
        const a = v.rng() * TAU;
        v.puff(v.tip('boat', [Math.cos(a) * 1.0, 1.2 + v.rng() * 0.6, Math.sin(a) * 0.6]), {
          vy: 1,
          spread: 0.7,
          size: 0.3,
          life: 2.2,
          c: ['#ffe6a8', '#a8f7ee', '#ffb8d8'][Math.floor(v.rng() * 3)],
          add: 0.8,
        });
      });
    if (st === 'wind')
      v.every('spark', 16, dt, () =>
        v.puff(v.tip('claw', [-1, 0.9, 1.3]), { spread: 6, vy: 1, size: 0.4, life: 0.7, c: '#ff5a6a', add: 0.6 }),
      );
  },
};

// ---- Skitterglass: a long shy scuttler that carries the desert's glass on its back -------------------------
const crystal = (r, h, n = 5) =>
  flat(
    lathe(
      [
        [0.001, 0],
        [r * 0.8, 0],
        [r, h * 0.55],
        [r * 0.62, h * 0.86],
        [0.001, h],
      ],
      n,
    ),
  );
// A wing case: one big cut gem, domed, tapering to a point behind.
function wingCase(k, seed) {
  const r = makeRng(seed),
    J = {},
    j = (a, b) => (J[a + ',' + b] ||= [r() - 0.5, r() - 0.5, r() - 0.5]),
    at0 = (u, v, under) => {
      const a = Math.round(u * 8),
        b = Math.round(v * 4),
        e = b === 0 || b === 4 || a === 0 || a === 8 ? 0.35 : 1,
        q = j(a, b),
        w = 0.5 * Math.sin(Math.PI * Math.min(0.97, 0.2 + u * 0.8)) ** 0.75 + 0.02;
      return [
        k * (0.02 + v * w + q[0] * 0.05 * e),
        0.86 +
          0.17 * Math.sin(Math.PI * (0.12 + u * 0.75)) -
          v * v * 0.36 * (1 - u * 0.3) +
          q[1] * 0.07 * e -
          (under ? 0.07 * (b % 4 ? 1 : 0.2) : 0),
        0.62 - 2.0 * u + q[2] * 0.09 * e,
      ];
    };
  return [flat(sheet(8, 4, (u, v) => at0(u, v, false), k < 0)), flat(sheet(8, 4, (u, v) => at0(u, v, true), k > 0))];
}
const SEG = [0.82, 0.42, 0, -0.42, -0.84];
const skitter = {
  grain: [16, 16, 16],
  stride: 2.0,
  gazeY: 0.8,
  dust: '#ecd09a',
  pal: {
    evil: {
      main: '#2f1d33',
      belly: '#6a3030',
      accent: '#c92c12',
      glow: '#ff4a12',
      cover: '#a8835a',
      cover2: '#8f6d4c',
    },
    mid: { main: '#64496f', belly: '#dfae86', accent: '#ff9f2a', glow: '#ffc65a', cover: '#dfba7e', cover2: '#ecd09a' },
    good: {
      main: '#4d97a5',
      belly: '#ffe9c9',
      accent: '#ffc246',
      glow: '#fff0a8',
      cover: '#ecca8a',
      cover2: '#f6e2b2',
    },
  },
  build(K) {
    K.joint('seg2', 'root', [0, 0.55, 0]);
    K.joint('seg1', 'seg2', [0, 0.57, 0.24]);
    K.joint('seg0', 'seg1', [0, 0.58, 0.64]);
    K.joint('head', 'seg0', [0, 0.68, 1.06]);
    K.joint('seg3', 'seg2', [0, 0.54, -0.22]);
    K.joint('seg4', 'seg3', [0, 0.52, -0.64]);
    K.joint('tail', 'seg4', [0, 0.48, -1.04]);
    both((s, k) => {
      K.joint('ely' + s, 'seg1', [0.08 * k, 0.86, 0.5]);
      K.joint('wing' + s, 'seg1', [0.12 * k, 0.84, 0.3]);
      K.joint('ant' + s, 'head', [0.1 * k, 0.9, 1.3]);
      K.joint('mit' + s, 'head', [0.12 * k, 0.6, 1.42]);
      SEG.forEach((z, i) => {
        K.joint(`leg${s}${i}`, 'seg' + i, [0.24 * k, 0.5, z]);
        K.joint(`shin${s}${i}`, `leg${s}${i}`, [0.66 * k, 0.84, z + (2 - i) * 0.1]);
      });
    });
    const q = [],
      add = (bone, tone, a, r, more = {}) => q.push({ bone, tone, a, r, ...more });
    SEG.forEach((z, i) => {
      const w = [0.36, 0.4, 0.4, 0.36, 0.29][i];
      add('seg' + i, 0, [0, 0.58 - i * 0.012, z], [w, 0.27 - Math.abs(i - 1.5) * 0.012, 0.29], { melt: 0.07 });
      add('seg' + i, 1, [0, 0.46, z], [w * 0.8, 0.2, 0.26], { melt: 0.07, paint: 1.3 });
    });
    add('tail', 0, [0, 0.5, -1.06], 0.19, { b: [0, 0.48, -1.34], r2: 0.08 });
    add('head', 0, [0, 0.72, 1.24], [0.3, 0.26, 0.25]);
    add('head', 1, [0, 0.62, 1.42], [0.18, 0.12, 0.13], { melt: 0.09 });
    both((s, k) => {
      add('head', 0, [0.16 * k, 0.86, 1.28], [0.13, 0.1, 0.13], { melt: 0.08 });
    });
    K.body(q, { cell: 0.062, melt: 0.1 }, ({ p, n, tone }) => ({
      c: 0.72 + 0.28 * clamp(p[1] + n[1] * 0.3),
      crack: tone[1] > 0.5 ? 0.3 : 1,
      gloss: 0.3,
      cover: tone[1] > 0.45 || p[2] > 1.05 ? 0 : 0.35,
    }));
    both((s, k) => {
      SEG.forEach((z, i) => {
        const fan = (2 - i) * 0.1,
          kn = [0.66 * k, 0.84, z + fan],
          ft = [(1.0 - Math.abs(i - 2) * 0.03) * k, 0, z + fan * 2.2];
        K.add(
          `leg${s}${i}`,
          tube([[0.2 * k, 0.5, z], [0.42 * k, 0.74, z + fan * 0.6], kn], (t) => 0.085 - 0.025 * t, 5, 7),
          '#e8e4f0',
          { tone: 0, gloss: 0.4, crack: 0.5 },
        );
        K.add(`shin${s}${i}`, at(ball(7, 5), ...kn, 0.075), '#ffffff', { tone: 2, gloss: 0.6 });
        K.add(
          `shin${s}${i}`,
          tube(
            [kn, [lerp(kn[0], ft[0], 0.65) + 0.04 * k, 0.45, lerp(kn[2], ft[2], 0.5)], ft],
            (t) => 0.062 * (1 - t) ** 0.6 + 0.012,
            6,
            6,
          ),
          '#4a3a50',
          { top: '#ffffff', tone: 0, gloss: 0.4 },
        );
      });
      K.add(
        'mit' + s,
        tube(
          [
            [0.1 * k, 0.6, 1.42],
            [0.19 * k, 0.55, 1.54],
            [0.17 * k, 0.52, 1.66],
            [0.07 * k, 0.51, 1.71],
          ],
          (t) => 0.05 * (1 - t) ** 0.6 + 0.008,
          8,
          7,
        ),
        '#ffffff',
        { tone: 2, gloss: 0.6 },
      );
      // Glass: a pair of wing cases, and a stained-glass fan folded away beneath them.
      wingCase(k, k > 0 ? 3 : 9).forEach((g, i) =>
        K.add('ely' + s, g, i ? '#c98f5a' : '#ffffff', {
          top: i ? '#e0b070' : '#fff0d0',
          tone: 2,
          layer: 'glass',
          gloss: 0.7,
          cover: 1,
        }),
      );
      for (let i = 0; i < 6; i++) {
        const a = -0.25 + i * 0.36,
          l = 1.05 + 0.42 * Math.sin(0.5 + i * 0.5),
          w = 0.15,
          o = [0.12 * k, 0.84, 0.3],
          dx = Math.sin(a) * k,
          dy = Math.cos(a),
          P = (t, side) => {
            const ww = w * Math.sin(Math.PI * Math.min(0.96, 0.08 + t * 0.92)) ** 0.8;
            return [
              o[0] + dx * t * l + dy * ww * side * k,
              o[1] + dy * t * l - Math.abs(dx) * ww * side,
              o[2] - 0.12 - t * t * 0.25 + (side ? 0 : 0.035),
            ];
          };
        const g = sheet(4, 2, (u, v) => P(u, v * 2 - 1)),
          h = g.clone();
        h.setIndex([...g.index.array].reverse());
        for (const f of [g, h])
          K.add('wing' + s, flat(f), ['#ffffff', '#ffd9b0', '#ffc0a0'][i % 3], {
            top: '#fff6e0',
            tone: 2,
            layer: 'glass',
            gloss: 0.6,
            cover: 1.6,
          });
      }
      K.eye(s, 'head', [0.17 * k, 0.79, 1.39], 0.135, {
        yaw: 0.42 * k,
        pitch: 0.08,
        iris: '#d98a1a',
        pupil: 0.62,
        ring: 0.95,
        lid: '#e8e0ee',
      });
      const an = [
        [0.1 * k, 0.92, 1.28],
        [0.2 * k, 1.28, 1.42],
        [0.46 * k, 1.52, 1.28],
        [0.74 * k, 1.5, 0.98],
      ];
      K.add('ant' + s, tube(an, [0.026, 0.01], 10, 5), '#ffffff', {
        tone: 0,
        sway: (x, y) => Math.max(0, y - 1) * 0.06,
      });
      const cv = new THREE.CatmullRomCurve3(an.map((p) => new THREE.Vector3(...p)));
      for (let i = 0; i < 9; i++) {
        const p = cv.getPoint(0.3 + i * 0.075);
        for (const d of [1, -1])
          K.add(
            'ant' + s,
            stand(lock(0.15 - Math.abs(i - 4) * 0.012, 0.022, 0.1), [p.x, p.y, p.z], [0.5 * k, 0.7 * d, 0.5 * d], 1),
            '#ffffff',
            { tone: 2, sway: 0.03 },
          );
      }
      K.add('ant' + s, at(new THREE.IcosahedronGeometry(1, 0), 0.76 * k, 1.5, 0.95, 0.065), '#ffffff', {
        tone: 2,
        layer: 'glass',
        cover: 1,
      });
    });
    // A crest of small crystals toward the tail, and the outcrop it becomes when it sleeps.
    const r = makeRng(12);
    [
      ['seg3', -0.5, 0.2],
      ['seg4', -0.72, 0.26],
      ['seg4', -0.92, 0.3],
      ['tail', -1.12, 0.24],
      ['tail', -1.28, 0.17],
      ['seg0', 0.95, 0.15],
    ].forEach(([b, z, h]) => {
      for (const x of [0, 1, -1])
        K.add(
          b,
          stand(
            crystal(0.045 + h * 0.12, h * (x ? 0.66 : 1)),
            [x * 0.13, 0.76 - Math.abs(x) * 0.05 - Math.max(0, -z - 0.8) * 0.3, z],
            [x * 0.55, 1, -0.45],
          ),
          '#ffffff',
          { tone: 2, layer: 'glass', gloss: 0.7, cover: 1 },
        );
    });
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4,
        d = 0.35 + r() * 0.75,
        h = 0.95 - d * 0.55 + r() * 0.25,
        x = Math.sin(a) * d,
        z = Math.cos(a) * d * 1.3 - 0.2;
      K.add(
        'base',
        stand(
          crystal(0.1 + r() * 0.08, h, 5 + (i % 2)),
          [x, -0.05, z],
          [Math.sin(a) * 0.5 * d, 1, Math.cos(a) * 0.4 * d],
        ),
        i % 3 ? '#ffffff' : '#ffd9a0',
        { tone: 2, layer: 'glass', gloss: 0.7, cover: 1, root: [x, -0.1, z], when: 3 },
      );
    }
    // Kind: desert flowers. Cruel: hooked thorns.
    for (const [i, sp] of K.spots(
      26,
      5,
      (v) => v.n[1] > 0.05 && Math.abs(v.p[0]) > 0.2 && v.p[2] < 1.0,
      0.13,
    ).entries())
      K.plant(
        sp,
        i % 4 === 3
          ? [[at(ball(7, 5), 0, 0.03, 0, 0.05), '#5fae6a', { top: '#a5dd8a' }]]
          : blossom(['#ff6f9f', '#ffffff', '#ff9a3f', '#ffe05a'][i % 4], 0.085 + (i % 3) * 0.02),
        { when: 0.33 + (i % 6) * 0.07, spin: i },
      );
    for (const [i, sp] of K.spots(20, 8, (v) => Math.abs(v.n[0]) > 0.4 && v.p[1] > 0.5 && v.p[2] < 1.1, 0.15).entries())
      K.plant(sp, [[spike(0.035, 0.3, 0.5, 5, 3), '#1c1220', { top: '#a83018', gloss: 0.7 }]], {
        when: -0.35 - (i % 4) * 0.1,
      });
    both((s, k) =>
      K.add('head', stand(spike(0.05, 0.34, -0.5, 5, 3), [0.12 * k, 0.94, 1.3], [0.4 * k, 1, 0.6]), '#1c1220', {
        top: '#ff5a1a',
        gloss: 0.7,
        root: [0.12 * k, 0.92, 1.3],
        when: -0.4,
      }),
    );
    K.mound(1.35, 0.2, 1.7, 0, -0.1);
    K.mound(0.6, 0.18, 0.5, 0.9, 0.9, 5);
  },
  cover: (c) => (c.st === 'sleep' ? 1.2 : c.st === 'beaten' ? 0.7 : 0.45),
  pose(P, c) {
    const { t, k, st, good: g, evil: e } = c,
      br = Math.sin(t * 1.9),
      segs = (fn) => {
        for (let i = 0; i < 5; i++) fn('seg' + i, i);
      },
      ely = (lift, out, roll = 0) => both((s, q) => P.r('ely' + s, lift, -q * out, q * roll)),
      wing = (x) => both((s) => P.s('wing' + s, Math.max(0.01, x))),
      low = (d) => {
        P.p('root', 0, -d, 0);
        both((s, q) => {
          for (let i = 0; i < 5; i++) P.r(`leg${s}${i}`, 0, 0, (q * d) / 0.62);
        });
      };
    ely(0.03 + br * 0.015 + g * 0.06, 0.03 + g * 0.05);
    wing(0);
    segs((n, i) => P.r(n, 0, Math.sin(t * 0.8 - i * 0.7) * 0.035, 0));
    P.p('seg2', 0, br * 0.01, 0);
    if (e) {
      low(e * 0.07);
      P.r('head', e * 0.1);
    }
    both((s, q) => {
      P.r('ant' + s, Math.sin(t * 1.3 + q) * 0.12 + e * 0.45 - g * 0.1, 0, q * (Math.sin(t * 0.9 + q * 2) * 0.1));
      P.r('mit' + s, 0, q * (Math.max(0, Math.sin(t * 1.1)) ** 4 * Math.sin(t * 14) * 0.25 + 0.1 - e * 0.15));
    });
    const aim = (w) => {
      P.r('head', c.ax * 0.6 * w, c.ay * 0.6 * w);
      P.r('seg0', 0, c.ay * 0.3 * w);
    };
    if (st === 'sleep') {
      P.p('root', 0, -0.66 + br * 0.006, 0);
      P.r('seg0', 0.3);
      P.r('head', 0.5);
      ely(0.72 + br * 0.01, 0.34, 0.25);
      both((s) => P.r('ant' + s, 1.4));
      return;
    }
    if (st === 'beaten') {
      low(0.34);
      segs((n, i) => {
        if (i !== 2) P.r(n, 0, i < 2 ? 0.42 : -0.42, 0);
      });
      P.r('head', 0.2, 0.5, 0.15);
      ely(0.5 + br * 0.012, 0.3, 0.2);
      wing(0.55);
      both((s, q) => P.r('ant' + s, 0.5, 0, -q * 0.3));
      return;
    }
    const run = (w, amp) =>
      both((s, q) => {
        for (let i = 0; i < 5; i++) {
          const f = w - i * 1.25 + (q > 0 ? 0 : Math.PI),
            l = Math.max(0, Math.cos(f));
          P.r(`leg${s}${i}`, 0, -Math.sin(f) * 0.34 * q * amp, q * l * 0.3 * amp);
          P.r(`shin${s}${i}`, 0, 0, -q * l * 0.15 * amp);
        }
      });
    if (st === 'walk') {
      const w = c.gait * 1.2;
      run(w, 1);
      segs((n, i) => P.r(n, 0, Math.sin(w * 0.5 - i * 0.8) * 0.09, Math.sin(w - i * 0.8) * 0.03));
      P.p('seg2', 0, Math.abs(Math.sin(w)) * 0.025, 0);
      both((s, q) => P.r('ant' + s, Math.sin(w + q) * 0.15 + 0.25));
      aim(0.7);
      return;
    }
    if (st === 'wind') {
      const u = ease(k / 1.05),
        sh = Math.sin(t * 50) * 0.014 * smoothstep(0.9, 1.6, k);
      P.p('root', sh, 0.05 * u, -0.18 * u);
      P.r('seg2', -0.3 * u);
      P.r('seg1', -0.42 * u + sh);
      P.r('seg0', -0.36 * u);
      P.r('head', 0.78 * u);
      P.r('seg3', 0.32 * u);
      P.r('seg4', -0.12 * u);
      ely(0.75 * u, 1.05 * u, 0.6 * u);
      wing(u * 1.15);
      both((s, q) => {
        P.r('wing' + s, 0.8 * u, 0, -q * 0.12 * u);
        P.r('ant' + s, -0.4 * u, 0, -q * 0.3 * u);
        P.r('mit' + s, 0, q * 0.6 * u);
        for (let i = 0; i < 2; i++) {
          P.r(`leg${s}${i}`, 0, q * -0.5 * u, q * (0.55 + 0.15 * Math.sin(t * 9 + i * 2 + q)) * u);
          P.r(`shin${s}${i}`, 0, 0, q * 0.5 * u);
        }
        for (let i = 3; i < 5; i++) P.r(`leg${s}${i}`, -0.2 * u, 0, 0);
      });
      return;
    }
    if (st === 'slam') {
      const u = ease(k / 0.12),
        b = 1 - ease((k - 0.32) / 0.36);
      P.p('root', 0, lerp(0.05, -0.12 * b, u), lerp(-0.18, 0.22 * b, u));
      P.r('seg2', lerp(-0.3, 0.05 * b, u));
      P.r('seg1', lerp(-0.42, 0.12 * b, u));
      P.r('seg0', lerp(-0.36, 0.1 * b, u));
      P.r('head', lerp(0.78, 0.1 * b, u));
      P.r('seg3', 0.32 * (1 - u));
      ely(lerp(0.75, 0.25 * b, u), lerp(1.05, 0.4 * b, u));
      wing((1 - u) * 1.12);
      both((s, q) => {
        for (let i = 0; i < 5; i++) P.r(`leg${s}${i}`, 0, 0, q * lerp(i < 2 ? 0.55 : 0, 0.2 * b, u));
      });
      return;
    }
    if (st === 'hurt') {
      const u = Math.sin(clamp(k / 0.5) * Math.PI);
      P.p('root', 0.02 * u, 0.03 * u, -0.12 * u);
      segs((n, i) => P.r(n, 0, (i % 2 ? 0.16 : -0.16) * u, 0.05 * u));
      P.r('head', 0.45 * u);
      ely(0.35 * u, 0.3 * u);
      run(t * 20, 0.5 * u);
      both((s) => P.r('ant' + s, 0.8 * u));
      return;
    }
    if (st === 'rest') {
      const h = Math.sin(t * 3.6);
      low(0.36 + h * 0.01);
      P.r('seg0', 0.12);
      P.r('head', 0.05 + h * 0.03, 0, 0.16);
      ely(0.12 + h * 0.03, 0.55, 0.28);
      wing(0.28);
      both((s, q) => {
        P.r('ant' + s, 0.9, 0, -q * 0.5);
      });
      return;
    }
    if (st === 'happy') {
      const w = t * 4.4,
        m = Math.sin(w);
      P.r('seg1', -0.16);
      P.r('seg0', -0.2 + Math.abs(m) * 0.06);
      P.r('head', 0.3, 0, m * 0.25);
      P.p('root', 0, Math.abs(m) * 0.06, 0);
      segs((n, i) => P.r(n, 0, Math.sin(w - i * 0.9) * 0.11, 0));
      ely(0.42 + Math.sin(t * 16) * 0.05, 0.6, 0.3);
      wing(0.8 + 0.08 * m);
      both((s) => P.r('wing' + s, 0.3));
      run(w * 1.1, 0.7);
      both((s, q) => P.r('ant' + s, -0.1, 0, -q * m * 0.3));
      return;
    }
    aim(1);
    P.r('head', 0, Math.sin(t * 0.5) * 0.12, Math.sin(t * 0.7) * 0.08);
  },
  fx(v, c, dt) {
    const { st, good: g, evil: e } = c,
      hot = st === 'wind',
      col =
        e > 0.4
          ? ['#ff5a24', '#ff8a3a']
          : g > 0.4
            ? ['#ffe28a', '#8ff0e0', '#ffa8e0', '#b0c8ff']
            : ['#ffcf6a', '#ffe9b8'];
    v.every('glint', st === 'sleep' ? 2.5 : hot ? 28 : 4 + g * 8 + e * 4, dt, () => {
      const a = v.rng() * TAU,
        d = hot ? 1.5 * v.rng() : 0.7;
      v.puff(
        st === 'sleep'
          ? v.tip('base', [Math.sin(a) * 0.8, 0.5 + v.rng() * 0.6, Math.cos(a) * 1.0])
          : v.tip('seg1', [Math.sin(a) * d, 1.0 + v.rng() * (hot ? 1.2 : 0.4), Math.cos(a) * 0.9 - 0.3]),
        {
          vy: hot ? 2 : 0.7,
          spread: hot ? 5 : 1.6,
          size: 0.24 + v.rng() * 0.3,
          life: hot ? 0.8 : 1.5,
          c: col[Math.floor(v.rng() * col.length)],
          add: 0.75,
        },
      );
    });
    if (st === 'walk')
      v.every('trail', 5, dt, () =>
        v.puff(v.tip('seg4', [(v.rng() - 0.5) * 1.6, 0.05, -0.8]), {
          vy: 0.7,
          spread: 0.8,
          size: 0.4,
          grow: 0.8,
          life: 1,
          c: '#ecd09a',
          a: 0.4,
        }),
      );
  },
};

// ---- The Lampeater: soft as a cushion, shy as a moth, and very fond of lanterns --------------------------------
const shroom = (k, c, top) => [
  [
    tube(
      [
        [0, 0, 0],
        [0.02 * k, 0.1 * k, 0],
        [0, 0.2 * k, 0],
      ],
      [0.035 * k, 0.025 * k],
      3,
      6,
    ),
    '#e9e0d2',
  ],
  [
    lathe(
      [
        [0.005, 0.17 * k],
        [0.13 * k, 0.16 * k],
        [0.14 * k, 0.19 * k],
        [0.1 * k, 0.26 * k],
        [0.05 * k, 0.295 * k],
        [0.001, 0.305 * k],
      ],
      9,
    ),
    c,
    { top, glow: 0.32 },
  ],
];
const lampShapes = [
  [
    [
      lathe(
        [
          [0.03, 0.02],
          [0.085, 0.06],
          [0.1, 0.12],
          [0.085, 0.18],
          [0.03, 0.22],
        ],
        9,
      ),
      '#ffd98a',
      { glow: 1.5 },
    ],
    [new THREE.CylinderGeometry(0.045, 0.045, 0.03, 8), '#6b4636'],
    [new THREE.CylinderGeometry(0.045, 0.035, 0.03, 8).translate(0, 0.235, 0), '#6b4636'],
  ],
  [
    [
      lathe(
        [
          [0.06, 0.01],
          [0.075, 0.1],
          [0.05, 0.19],
        ],
        6,
      ),
      '#ffbf6a',
      { glow: 1.5 },
    ],
    [new THREE.ConeGeometry(0.085, 0.08, 6).translate(0, 0.23, 0), '#4f6f6a'],
    [new THREE.CylinderGeometry(0.075, 0.075, 0.025, 6), '#4f6f6a'],
  ],
  [
    [at(ball(9, 7), 0, 0.09, 0, 0.09), '#fff0b8', { glow: 1.6 }],
    [new THREE.CylinderGeometry(0.02, 0.04, 0.05, 7).translate(0, 0.19, 0), '#7a5a8a'],
  ],
];
const lampParts = (i) => lampShapes[i].map(([g, c, o]) => [g.clone(), c, o]);
const lampeater = {
  grain: [22, 12, 22],
  stride: 0.85,
  gazeY: 1.2,
  dust: '#6b8f6a',
  pal: {
    evil: {
      main: '#2a2340',
      belly: '#4a2c4e',
      accent: '#7cff3a',
      glow: '#a8ff4a',
      cover: '#2c3a34',
      cover2: '#3d4a38',
    },
    mid: { main: '#5a5078', belly: '#9d86a8', accent: '#ffa23c', glow: '#ffc470', cover: '#4a6b4e', cover2: '#7a9a58' },
    good: {
      main: '#8f8fd6',
      belly: '#ffe2d2',
      accent: '#ffc04a',
      glow: '#ffe2a0',
      cover: '#6fae72',
      cover2: '#a9d47e',
    },
  },
  build(K) {
    K.joint('core', 'root', [0, 0.35, -0.1]);
    K.joint('chest', 'core', [0, 0.78, -0.05]);
    K.joint('head', 'chest', [0, 1.05, 0.05]);
    K.joint('jaw', 'head', [0, 0.98, 0.12]);
    K.joint('pouch', 'jaw', [0, 0.84, 0.5]);
    for (let i = 0; i < 3; i++)
      K.joint(
        'lan' + i,
        'pouch',
        [
          [-0.2, 0.62, 0.72],
          [0.19, 0.56, 0.74],
          [0.0, 0.42, 0.78],
        ][i],
      );
    both((s, k) => {
      K.joint('lip' + s, 'jaw', [0.44 * k, 0.94, 0.36]);
      K.joint('arm' + s, 'chest', [0.7 * k, 0.76, 0.24]);
      K.joint('hand' + s, 'arm' + s, [0.86 * k, 0.46, 0.46]);
      K.joint('foot' + s, 'root', [0.5 * k, 0.12, 0.3]);
      K.joint('fan' + s, 'head', [0.36 * k, 1.38, -0.02]);
      K.joint('fanb' + s, 'fan' + s, [0.62 * k, 1.8, -0.06]);
      K.joint('ruff' + s, 'chest', [0.66 * k, 1.0, -0.2]);
      K.joint('brow' + s, 'head', [0.3 * k, 1.42, 0.46]);
    });
    const q = [],
      add = (bone, tone, a, r, more = {}) => q.push({ bone, tone, a, r, ...more });
    add('core', 0, [0, 0.44, -0.12], [0.96, 0.45, 0.72]);
    add('chest', 0, [0, 0.84, -0.08], [0.82, 0.48, 0.6]);
    add('core', 1, [0, 0.4, 0.2], [0.7, 0.34, 0.4], { paint: 1.4 });
    add('head', 0, [0, 1.2, 0.02], [0.64, 0.37, 0.48]);
    add('head', 0, [0, 1.42, -0.02], [0.36, 0.22, 0.32]);
    add('head', 0, [0, 1.12, 0.36], [0.56, 0.14, 0.26], { melt: 0.1 });
    add('jaw', 1, [-0.2, 0.8, 0.58], 0.085, { b: [0.2, 0.8, 0.58], r2: 0.085, melt: 0.06 });
    both((s, k) => {
      add('lip' + s, 1, [0.2 * k, 0.8, 0.58], 0.085, { b: [0.47 * k, 0.93, 0.34], r2: 0.075, melt: 0.06 });
      add('head', 0, [0.25 * k, 1.24, 0.34], [0.22, 0.2, 0.18], { melt: 0.1 });
      add('arm' + s, 0, [0.68 * k, 0.78, 0.22], 0.17, { b: [0.86 * k, 0.48, 0.44], r2: 0.13 });
      add('hand' + s, 0, [0.86 * k, 0.42, 0.52], [0.14, 0.13, 0.15], { melt: 0.07 });
      for (const d of [-1, 0, 1])
        add('hand' + s, 1, [(0.86 + d * 0.09) * k, 0.38, 0.6], 0.066, {
          b: [(0.86 + d * 0.12) * k, 0.31, 0.68],
          r2: 0.06,
          melt: 0.04,
        });
      add('foot' + s, 0, [0.5 * k, 0.12, 0.38], [0.27, 0.13, 0.32], { melt: 0.09 });
      for (const d of [-1, 0, 1])
        add('foot' + s, 1, [(0.5 + d * 0.15) * k, 0.08, 0.66 - Math.abs(d) * 0.05], 0.085, { melt: 0.05 });
    });
    K.body(q, { cell: 0.068 }, ({ p, n, tone }) => ({
      c: 0.7 + 0.3 * clamp(p[1] * 0.75 + n[1] * 0.25),
      crack: tone[1] > 0.5 ? 0.3 : 0.8,
      cover: tone[1] > 0.45 ? 0 : p[2] > 0.25 ? 0.15 : smoothstep(0.5, 1.0, p[1]),
    }));
    // Inside the mouth and throat: supper, still lit.
    K.add('head', at(ball(16, 9), 0, 0.96, 0.28, 0.47, 0.13, 0.3), '#6b2a1e', { glow: 0.5, cover: 0.01 });
    K.add('head', at(ball(9, 6), 0, 1.13, 0.6, 0.055, 0.038, 0.035), '#3a2440', { gloss: 0.6, cover: 0.01 });
    K.add(
      'pouch',
      at(
        warp(new THREE.SphereGeometry(1, 26, 18), (v) => {
          const y = v.y;
          v.x *= 1 - 0.18 * y;
          v.z *= 1 + 0.12 * (1 - y * y);
        }),
        0,
        0.55,
        0.5,
        0.48,
        0.35,
        0.44,
      ),
      '#ffffff',
      { tone: 2, layer: 'throat', gloss: 0.4 },
    );
    for (let i = 0; i < 3; i++)
      for (const [g, c, o = {}] of lampParts(i)) {
        const w = K.where['lan' + i];
        g.rotateZ((i - 1) * 0.35);
        g.translate(w[0], w[1] - 0.1, w[2]);
        K.add('lan' + i, g, c, o);
      }
    both((s, k) => {
      K.eye(s, 'head', [0.235 * k, 1.245, 0.43], 0.16, {
        yaw: 0.2 * k,
        pitch: 0.0,
        iris: '#e0a030',
        pupil: 0.72,
        ring: 1.02,
      });
      K.add('head', at(ball(9, 6), 0.43 * k, 1.08, 0.46, 0.085, 0.045, 0.05, 0, 0.5 * k), '#ff8f9a', {
        glow: 0.1,
        cover: 0.01,
      });
      for (let i = 0; i < 5; i++)
        K.add(
          'head',
          stand(
            lock(0.17 - i * 0.015, 0.045, 0.3),
            [(0.015 + i * 0.03) * k, 1.1 + i * 0.004, 0.6 - i * 0.012],
            [(0.35 + i * 0.35) * k, -0.55 + i * 0.1, 0.55],
          ),
          '#ffffff',
          { tone: 1, sway: 0.006 },
        );
      for (let i = 0; i < 4; i++)
        K.add(
          'brow' + s,
          stand(
            lock(0.19 - Math.abs(i - 1.5) * 0.03, 0.04, 0.4),
            [(0.13 + i * 0.075) * k, 1.43 - Math.abs(i - 1.5) * 0.02, 0.4 - i * 0.02],
            [(0.1 + i * 0.35) * k, 1, 0.1],
          ),
          '#ffffff',
          { tone: 1, sway: 0.01 },
        );
      // Feathery fans, two tall and two low, each a curved rib with soft barbs down both sides.
      const fan = (bone, bend, pts, n, len, wide) => {
        const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0] * k, p[1], p[2]))),
          on = bend
            ? (x, y) => {
                const w = smoothstep(1.55, 2.0, y);
                return [
                  [bone, 1 - w],
                  [bend, w],
                ];
              }
            : bone;
        K.add(
          on,
          tube(
            pts.map((p) => [p[0] * k, p[1], p[2]]),
            [0.034, 0.012],
            10,
            6,
          ),
          '#ffffff',
          { tone: 0 },
        );
        for (let i = 0; i < n; i++) {
          const t = 0.12 + (i / (n - 1)) * 0.88,
            p = cv.getPoint(t),
            d = cv.getTangent(t),
            l = len * Math.sin(Math.PI * (0.16 + t * 0.72)) ** 0.8;
          for (const e of t > 0.98 ? [0] : [1, -1]) {
            const side = new THREE.Vector3(-d.y * k, d.x * k, 0)
              .multiplyScalar(e * k)
              .addScaledVector(d, e ? 0.75 : 5)
              .add(new THREE.Vector3(0, 0, -0.18));
            const y0 = p.y;
            K.add(
              on,
              stand(lock(l, wide, 0.12), [p.x, p.y, p.z], side.toArray(), 1, 0),
              t > 0.72 ? '#fff0dc' : '#ffffff',
              {
                tone: t > 0.72 ? 2 : t > 0.36 ? 1 : 0,
                glow: -0.12,
                sway: (x, y) => Math.min(0.06, Math.hypot(x - p.x, y - y0) * 0.1),
              },
            );
          }
        }
        return cv;
      };
      const cv = fan(
        'fan' + s,
        'fanb' + s,
        [
          [0.36, 1.36, 0],
          [0.5, 1.68, -0.06],
          [0.8, 1.98, -0.1],
          [1.16, 2.1, -0.06],
        ],
        24,
        0.44,
        0.045,
      );
      fan(
        'ruff' + s,
        null,
        [
          [0.6, 0.98, -0.16],
          [0.9, 1.12, -0.26],
          [1.2, 1.1, -0.34],
          [1.42, 0.96, -0.38],
        ],
        16,
        0.34,
        0.042,
      );
      for (const [i, t] of [0.45, 0.66, 0.87].entries()) {
        const p = cv.getPoint(t);
        for (const z of [0.05, -0.05]) {
          const root = [p.x, p.y, p.z + z];
          K.add('fanb' + s, at(ball(10, 5), ...root, 0.085 - i * 0.012, 0.085 - i * 0.012, 0.02), '#fff2c0', {
            glow: 0.7,
            root,
            when: 0.42 + i * 0.1,
          });
          K.add('fanb' + s, at(ball(8, 5), root[0], root[1], root[2] + z * 0.4, 0.045, 0.045, 0.018), '#ff7a5a', {
            glow: 0.4,
            root,
            when: 0.45 + i * 0.1,
          });
        }
      }
      const tip = cv.getPoint(0.99);
      K.add(
        'fanb' + s,
        tube(
          [
            [tip.x, tip.y, tip.z],
            [tip.x, tip.y - 0.28, tip.z],
          ],
          0.007,
          1,
          4,
        ),
        '#4a3a5a',
        { root: tip.toArray(), when: 0.5 },
      );
      for (const [g, c, o = {}] of lampParts(k > 0 ? 0 : 1)) {
        g.translate(tip.x, tip.y - 0.5, tip.z);
        K.add('fanb' + s, g, c, { ...o, root: tip.toArray(), when: 0.55 });
      }
    });
    // A deep collar of fluff, like a moth's.
    {
      const r = makeRng(4),
        nape = K.surf.filter(
          (v) => v.p[1] > 0.78 && v.p[1] < 1.12 && v.tone[1] < 0.4 && (v.p[2] < 0.3 || Math.abs(v.p[0]) > 0.52),
        );
      for (let row = 0; row < 2; row++)
        for (let i = 0; i < 26; i++) {
          const a = 0.75 + ((i + 0.5 * r()) / 26) * (TAU - 1.5),
            y = 1.03 - row * 0.12,
            v = K.near((p) => {
              let d = Math.abs(Math.atan2(p[0], p[2] + 0.05) - a) % TAU;
              if (d > Math.PI) d = TAU - d;
              return d * d + Math.abs(p[1] - y) * 2;
            }, nape);
          K.add(
            v,
            stand(
              lock(0.3 + r() * 0.12, 0.085, 0.25),
              v.p,
              v.n.map((n, j) => n * 0.8 - (j === 1 ? 0.55 : 0)),
              1,
              Math.atan2(v.n[0], v.n[2]),
            ),
            r() < 0.4 ? '#ffffff' : '#efe2ee',
            { top: '#c9b2cc', tone: 1, sway: 0.012 },
          );
        }
    }
    // Mushrooms ride along always. Kind: a whole glowing ring of them. Cruel: thorny brambles.
    const back = K.spots(
        20,
        6,
        (v) => v.n[1] > 0.3 && v.p[2] < 0.05 && v.p[1] > 0.5 && (v.p[1] < 0.95 || v.p[1] > 1.25),
        0.16,
      ),
      cap = [
        ['#3fb8a8', '#a8fff0'],
        ['#c86aa8', '#ffc8e8'],
        ['#e89a4a', '#ffe6a8'],
      ];
    back.forEach((sp, i) =>
      K.plant(sp, shroom(0.7 + (i % 3) * 0.3, ...cap[i % 3]), {
        when: i < 8 ? 0 : 0.32 + (i % 5) * 0.08,
        lean: 0.55,
        spin: i,
      }),
    );
    for (const [i, sp] of K.spots(14, 3, (v) => v.n[1] > 0.2 && v.p[2] < 0.2 && v.p[1] > 0.6, 0.15).entries())
      K.plant(
        sp,
        [
          [
            tube(
              [
                [0, 0, 0],
                [0.05, 0.16, 0],
                [0.16, 0.26, 0.03],
                [0.26, 0.2, 0.02],
              ],
              [0.028, 0.008],
              6,
              5,
            ),
            '#1d1828',
          ],
          [spike(0.025, 0.12, 0, 4, 1).rotateZ(0.9).translate(0.04, 0.15, 0), '#1d1828', { top: '#8dff4a' }],
          [spike(0.022, 0.12, 0, 4, 1).rotateZ(-0.5).translate(0.15, 0.25, 0), '#1d1828', { top: '#8dff4a' }],
        ],
        { when: -0.34 - (i % 4) * 0.1, k: 1.3, spin: i * 2 },
      );
    K.mound(1.5, 0.3, 1.25, 0, 0.05);
    K.mound(0.6, 0.26, 0.5, -0.8, 0.8, 9);
  },
  cover: (c) => (c.st === 'sleep' ? 1.25 : c.st === 'beaten' ? 0.8 : 0.55 - c.evil * 0.1),
  sad: (c) => 0.3 * (1 - c.evil) * (1 - c.good),
  lamp: (c) =>
    c.st === 'sleep'
      ? 0.28
      : c.st === 'rise'
        ? 0.28 + 0.4 * c.up
        : c.st === 'wind'
          ? 0.7 + 1.5 * ease(c.k / 1.3)
          : c.st === 'rest'
            ? 0.4
            : c.st === 'happy'
              ? 1.1
              : 0.7 + c.good * 0.3 + c.evil * 0.2,
  pose(P, c) {
    const { t, k, st, good: g, evil: e } = c,
      br = Math.sin(t * 1.25),
      jaw = (x) => P.r('jaw', x),
      pouch = (x, y = x) => {
        P.s('pouch', x, y, x);
      },
      fans = (out, back = 0, droop = 0) =>
        both((s, q) => {
          P.r('fan' + s, back, 0, -q * out);
          P.r('fanb' + s, back * 0.5, 0, -q * droop);
        });
    jaw(-0.2 + e * 0.05);
    P.s('chest', 1 + br * 0.01, 1 + br * 0.012);
    pouch(1 + br * 0.03);
    for (let i = 0; i < 3; i++) P.r('lan' + i, Math.sin(t * 1.4 + i) * 0.12, 0, Math.sin(t * 1.1 + i * 2) * 0.16);
    both((s, q) => {
      P.r(
        'fan' + s,
        Math.sin(t * 0.8 + q) * 0.04 + e * 0.35 - g * 0.05,
        0,
        q * (Math.sin(t * 1.0 + q) * 0.03 + g * 0.12 - e * 0.35),
      );
      P.r('ruff' + s, 0, 0, q * (Math.sin(t * 0.9) * 0.05 + g * 0.2 - e * 0.25));
      P.p('lip' + s, 0, g * 0.07 - e * 0.05, -g * 0.02);
      P.r('brow' + s, 0, 0, q * (e * 0.5 - g * 0.1));
    });
    P.r('head', e * 0.14, 0, 0);
    const aim = (w) => {
      P.r('head', c.ax * 0.45 * w, c.ay * 0.5 * w);
      P.r('chest', 0, c.ay * 0.25 * w);
    };
    if (st === 'sleep') {
      P.p('root', 0, -0.5 + br * 0.012, 0);
      P.r('chest', 0.16);
      P.r('head', 0.24, 0, 0.05);
      fans(1.5, -0.3, 0.6);
      both((s, q) => P.r('ruff' + s, 0, 0, -q * 0.7));
      return;
    }
    if (st === 'beaten') {
      P.p('root', 0, -0.14 + br * 0.01, 0);
      P.r('head', 0.12, 0, -0.1);
      P.r('chest', 0.05);
      fans(0.55, -0.15, 0.35);
      pouch(1.05 + br * 0.03);
      both((s, q) => {
        P.r('arm' + s, -0.35, 0, -q * 0.35);
        P.p('lip' + s, 0, 0.06, 0);
      });
      return;
    }
    if (st === 'walk') {
      const w = c.gait * 1.2;
      P.r('root', 0, Math.sin(w) * 0.1, Math.sin(w) * 0.09);
      P.p('root', 0, Math.abs(Math.cos(w)) * 0.05, 0);
      P.r('head', 0, 0, -Math.sin(w - 0.5) * 0.09);
      P.r('pouch', Math.cos(w * 2) * 0.05, 0, -Math.sin(w - 0.8) * 0.16);
      both((s, q) => {
        const l = Math.max(0, Math.sin(w) * -q);
        P.p('foot' + s, 0, l * 0.13, Math.cos(w) * -q * 0.14);
        P.r('foot' + s, -l * 0.35);
        P.r('arm' + s, Math.sin(w) * q * 0.35);
        P.r('fan' + s, 0, 0, -Math.sin(w - 1) * 0.08);
      });
      aim(0.7);
      return;
    }
    if (st === 'wind') {
      const u = ease(k / 1.1),
        sh = Math.sin(t * 44) * 0.012 * smoothstep(0.9, 1.6, k);
      P.p('root', sh, 0.03 * u, -0.08 * u);
      P.s('core', 1 + 0.04 * u, 1 + 0.1 * u, 1 + 0.04 * u);
      P.r('chest', -0.2 * u);
      P.r('head', -0.42 * u + sh);
      jaw(0.72 * u);
      P.r('pouch', 0.1 * u);
      pouch(1 + 0.42 * u, 1 + 0.36 * u);
      fans(-0.42 * u, -0.1 * u, -0.35 * u);
      both((s, q) => {
        P.s('fan' + s, 1 + 0.22 * u);
        P.r('ruff' + s, 0, 0, q * 0.55 * u);
        P.s('ruff' + s, 1 + 0.3 * u);
        P.r('arm' + s, -0.5 * u, 0, q * 0.95 * u);
      });
      return;
    }
    if (st === 'slam') {
      const u = ease(k / 0.12),
        b = 1 - ease((k - 0.3) / 0.38);
      P.p('root', 0, -0.06 * u * b, 0.26 * u * b);
      P.r('core', 0.18 * u * b);
      P.s('core', 1 + 0.1 * u * b, 1 - 0.14 * u * b, 1 + 0.08 * u * b);
      P.r('chest', lerp(-0.2, 0.22 * b, u));
      P.r('head', lerp(-0.42, 0.3 * b, u));
      jaw(lerp(0.72, 0, u));
      pouch(lerp(1.42, 1 + 0.12 * b, u), lerp(1.36, 1 - 0.2 * b, u));
      fans(lerp(-0.42, 0.5 * b, u), 0.5 * u * b);
      both((s, q) => P.r('arm' + s, lerp(-0.5, -1.0 * b, u), 0, q * lerp(0.95, 0.2 * b, u)));
      return;
    }
    if (st === 'hurt') {
      const u = Math.sin(clamp(k / 0.5) * Math.PI);
      P.p('root', 0, 0, -0.13 * u);
      P.s('core', 1 + 0.07 * u, 1 - 0.12 * u, 1 + 0.05 * u);
      P.r('head', -0.2 * u, 0.25 * u, 0.15 * u);
      jaw(0.35 * u);
      fans(0.9 * u, 0.3 * u);
      both((s, q) => P.r('arm' + s, -0.9 * u, 0, -q * 0.2 * u));
      return;
    }
    if (st === 'rest') {
      const h = Math.sin(t * 3.2);
      P.s('core', 1.07 + h * 0.012, 0.84 + h * 0.02, 1.05);
      P.r('chest', 0.1);
      P.r('head', 0.16 + h * 0.03, 0, 0.1);
      jaw(0.32 + h * 0.08);
      pouch(0.9 + h * 0.04, 0.86);
      fans(1.35, 0.1, 0.7);
      both((s, q) => {
        P.r('ruff' + s, 0, 0, -q * 0.6);
        P.r('arm' + s, 0.1, 0, q * 0.15);
      });
      return;
    }
    if (st === 'happy') {
      const w = t * 4.6,
        m = Math.sin(w),
        a = Math.abs(m);
      P.p('root', 0, a * 0.13, 0);
      P.s('core', 1.03 - a * 0.05, 0.96 + a * 0.08, 1.03 - a * 0.05);
      P.r('root', 0, 0, m * 0.06);
      P.r('head', -0.08, 0, m * 0.14);
      jaw(0.1 + a * 0.1);
      pouch(1.08 + Math.sin(w * 2 - 0.8) * 0.05);
      fans(-0.15 + Math.sin(t * 9) * 0.14, 0, Math.sin(t * 9 - 0.8) * 0.2);
      both((s, q) => {
        P.r('ruff' + s, 0, 0, q * (0.25 + Math.sin(t * 9) * 0.2));
        P.r('arm' + s, -0.7, 0, q * (0.9 + m * q * 0.3));
        P.p('lip' + s, 0, 0.05, 0);
      });
      return;
    }
    aim(1);
    P.r('head', 0, 0, Math.sin(t * 0.55) * 0.05);
    both((s, q) => P.r('arm' + s, -0.1, 0, -q * 0.05 + Math.sin(t * 0.9) * 0.03));
  },
  fx(v, c, dt) {
    const { st, good: g, evil: e } = c,
      hot = st === 'wind',
      calm = st === 'sleep',
      col = e > 0.4 ? ['#a8ff4a', '#5fd83a'] : ['#ffd27a', '#fff0b0', g > 0.4 ? '#9ff5e0' : '#ffb85a'];
    v.every('mote', calm ? 1.6 : hot ? 24 : 3 + g * 4, dt, () => {
      const a = v.rng() * TAU,
        p = hot
          ? v.tip('jaw', [Math.sin(a) * 1.6, 0.9 + Math.cos(a) * 1.0, 1.6])
          : v.tip('head', [Math.sin(a) * 1.15, 0.7 + v.rng() * 1.1, Math.cos(a) * 0.9]);
      v.puff(
        p,
        hot
          ? {
              vx: -Math.sin(a) * 9,
              vy: -Math.cos(a) * 5,
              vz: -4.5,
              size: 0.36,
              life: 0.85,
              c: col[Math.floor(v.rng() * 3) % col.length],
              add: 0.75,
            }
          : { vy: 0.5, spread: 0.9, size: 0.26, life: 2.6, c: col[Math.floor(v.rng() * 3) % col.length], add: 0.8 },
      );
    });
    if (st === 'happy' || (st === 'slam' && c.k < 0.3))
      v.every('burp', st === 'slam' ? 40 : 3, dt, () =>
        v.puff(v.tip('jaw', [0, 0.95, 0.75]), {
          vz: st === 'slam' ? 9 : 1.5,
          vy: 2,
          spread: 2.5,
          size: 0.42,
          life: 1.3,
          c: col[0],
          add: 0.7,
        }),
      );
  },
};

// ---- The Hush: a great bell made of fog. It has lost its voice, and wants everything else to be quiet too -----------
// Hem height, top height, radius by height (0..1), half-width of the parting in front by height, folds, bone weights.
function curtain(
  K,
  bone,
  {
    y0,
    y1,
    r,
    gap,
    folds = 9,
    depth = 0.06,
    seed = 0,
    color = '#ffffff',
    top,
    tone,
    nu = 54,
    nv = 9,
    fray = 0.45,
    sway = 0.05,
  },
) {
  const g = sheet(nu, nv, (u, v) => {
    const o = gap(v, lerp(y0, y1, v)),
      a = lerp(o, TAU - o, u),
      R =
        r(v) *
        (1 + depth * (1.15 - v) * (Math.sin(a * folds + seed) + 0.5 * Math.sin(a * ((folds * 1.7) | 0) + seed * 2)));
    return [Math.sin(a) * R, lerp(y0, y1, v) + 0.03 * (1 - v) * Math.sin(a * 5 + seed), Math.cos(a) * R];
  });
  K.add(bone, g, color, {
    top,
    tone,
    layer: 'veil',
    crack: (x, y) => 1 - clamp((y - y0) / (y1 - y0) / fray),
    sway: (x, y) => sway * (1 - clamp((y - y0) / (y1 - y0))),
  });
  return g;
}
const hush = {
  grain: [18, 5, 18],
  gazeY: 1.6,
  dust: '#c9c7d0',
  pop: 0,
  pal: {
    evil: {
      main: '#464656',
      belly: '#5c5c70',
      accent: '#23232e',
      glow: '#9fd0ff',
      cover: '#77757f',
      cover2: '#8d8b96',
    },
    mid: { main: '#85859a', belly: '#a9a8ba', accent: '#6b6b78', glow: '#d3e6ff', cover: '#9a98a2', cover2: '#b3b1ba' },
    good: {
      main: '#b9b2c9',
      belly: '#e6dcea',
      accent: '#8d84a0',
      glow: '#ffe2a6',
      cover: '#9ab58a',
      cover2: '#c6d6a0',
    },
  },
  build(K) {
    K.joint('low', 'root', [0, 0.15, 0]);
    K.joint('waist', 'low', [0, 0.85, 0]);
    K.joint('chest', 'waist', [0, 1.4, 0]);
    K.joint('head', 'chest', [0, 1.95, 0]);
    K.joint('yoke', 'head', [0, 2.4, 0]);
    K.joint('clap', 'chest', [0, 1.9, 0]);
    K.joint('drop', 'clap', [0, 0.85, 0]);
    K.joint('ring', 'waist', [0, 1.35, 0]);
    both((s, k) => {
      K.joint('eye' + s, 'head', [0.25 * k, 1.8, 0.56]);
      K.joint('slv' + s, 'yoke', [0.86 * k, 2.36, 0]);
      K.joint('slvb' + s, 'slv' + s, [1.04 * k, 1.72, 0.06]);
      K.joint('slvc' + s, 'slvb' + s, [1.16 * k, 1.08, 0.08]);
      K.joint('slvd' + s, 'slvc' + s, [1.24 * k, 0.5, -0.02]);
    });
    const chain = (list) => (x, y) => {
        for (let i = 0; i < list.length - 1; i++) {
          const [a, ya] = list[i],
            [b, yb] = list[i + 1];
          if (y < yb) {
            const w = smoothstep(ya, yb, y);
            return [
              [a, 1 - w],
              [b, w],
            ];
          }
        }
        return [[list[list.length - 1][0], 1]];
      },
      spine = chain([
        ['low', 0.2],
        ['waist', 0.85],
        ['chest', 1.4],
        ['head', 1.95],
      ]);
    // The outline of a bell, by height: a wide lip, a waist, a round shoulder.
    const B = [
        [0, 1.24],
        [0.14, 1.08],
        [0.4, 0.92],
        [0.8, 0.8],
        [1.3, 0.72],
        [1.7, 0.65],
        [2.0, 0.53],
        [2.2, 0.38],
        [2.34, 0.2],
        [2.4, 0.1],
      ],
      R = (y) => {
        let i = 0;
        while (i < B.length - 2 && B[i + 1][0] < y) i++;
        const t = clamp((y - B[i][0]) / (B[i + 1][0] - B[i][0]));
        return lerp(B[i][1], B[i + 1][1], t);
      };
    const band = (y0, y1, out, flare, more) =>
        curtain(K, spine, { y0, y1, r: (v) => R(lerp(y0, y1, v)) * out + flare * (1 - v) ** 3, depth: 0.025, ...more }),
      arch = (wide, top) => (v, y) => 0.02 + wide * Math.sqrt(Math.max(0, 1 - (y / top) ** 2));
    // Three drifts of fog, each longer than the one above it, parted in front so you can see there's nobody in there.
    band(0.0, 1.0, 0.98, 0, {
      gap: arch(0.6, 1.24),
      folds: 11,
      seed: 1,
      color: '#c9c9d6',
      top: '#8d8d9c',
      tone: 0,
      nv: 12,
      fray: 0.3,
    });
    band(0.55, 1.62, 0.98, 0.07, {
      gap: arch(0.6, 1.24),
      folds: 9,
      seed: 3,
      color: '#e6e6f0',
      top: '#a5a5b4',
      tone: 0,
      nv: 11,
      fray: 0.3,
    });
    band(1.22, 2.4, 1.02, 0.09, {
      gap: () => 0,
      folds: 7,
      seed: 5,
      color: '#ffffff',
      top: '#ffffff',
      tone: 1,
      nv: 14,
      fray: 0.3,
      sway: 0.03,
    });
    // Stone it can't let go of: the yoke it hangs from and two broken hoops.
    const st = { tone: 1, crack: 0.8, cover: 0.5 },
      arc = [
        [-0.98, 2.26, 0],
        [-0.84, 2.42, 0],
        [-0.45, 2.6, 0],
        [0, 2.66, 0],
        [0.45, 2.6, 0],
        [0.84, 2.42, 0],
        [0.98, 2.26, 0],
      ];
    K.add(
      'yoke',
      tube(arc, (t) => 0.055 + 0.055 * Math.sin(t * Math.PI), 22, 9),
      '#c9c7d2',
      { top: '#ffffff', ...st },
    );
    K.add(
      'yoke',
      lathe(
        [
          [0.2, 2.3],
          [0.17, 2.42],
          [0.09, 2.46],
          [0.1, 2.6],
        ],
        14,
      ),
      '#d6d4de',
      st,
    );
    for (const x of [-0.3, 0.3])
      K.add(
        'yoke',
        at(new THREE.TorusGeometry(0.1, 0.03, 6, 12), x * 0.8, 2.47, 0, 1, 1.5, 1, 0, Math.PI / 2, 0),
        '#b9b7c4',
        st,
      );
    both((s, k) =>
      K.add(
        'yoke',
        at(lump(new THREE.IcosahedronGeometry(1, 1), 0.2, 4), 1.0 * k, 2.24, 0, 0.1, 0.12, 0.1),
        '#d6d4de',
        st,
      ),
    );
    const hoop = (y, r, from, to, bone, lift = 0) =>
      K.add(
        bone,
        tube(
          [...Array(13)].map((_, i) => {
            const a = lerp(from, to, i / 12);
            return [
              Math.sin(a) * r,
              y + Math.sin(a * 3) * 0.012 + lift * Math.exp(-2.6 * Math.min(a, TAU - a) ** 2),
              Math.cos(a) * r,
            ];
          }),
          0.036,
          26,
          6,
        ),
        '#d6d4de',
        st,
      );
    hoop(1.96, 0.59, 0.09, 2.9, 'head', 0.13);
    hoop(1.96, 0.59, 3.15, TAU - 0.13, 'head', 0.13);
    hoop(1.34, 0.79, 0.7, 2.6, 'chest');
    hoop(1.34, 0.79, 2.85, TAU - 0.62, 'chest');
    hoop(0.3, 1.02, 0.95, 3.4, 'low');
    hoop(0.3, 1.02, 3.7, TAU - 0.8, 'low');
    // Eyes: two crescents cut through the shoulder, with light behind. They turn over when it's glad.
    both((s, k) => {
      const pts = (out, wide) =>
        [...Array(9)].map((_, i) => {
          const x = (i / 4 - 1) * wide,
            a = 0.42 * k + x * 0.27 * k,
            r = (R(1.8) * 1.02 + 0.02) * out;
          return [Math.sin(a) * r, 1.81 + (x * x - 0.5) * 0.09 - x * 0.05, Math.cos(a) * r];
        });
      K.add(
        'eye' + s,
        tube(pts(0.985, 1.12), (t) => 0.016 + 0.06 * Math.sin(t * Math.PI), 10, 7),
        '#1b1a26',
      );
      K.add(
        'eye' + s,
        tube(pts(1.045, 0.95), (t) => 0.012 + 0.044 * Math.sin(t * Math.PI), 10, 7),
        '#eaf4ff',
        { glow: 1.6 },
      );
    });
    // The clapper: one small light on a long cord, about where a heart would be. It hasn't rung in years.
    K.add(
      'clap',
      tube(
        [
          [0, 2.2, 0],
          [0, 1.6, 0],
          [0, 0.95, 0],
        ],
        0.016,
        4,
        5,
      ),
      '#4a4a58',
    );
    K.add(
      'drop',
      at(
        lathe(
          [
            [0.001, -0.2],
            [0.1, -0.15],
            [0.14, -0.04],
            [0.09, 0.08],
            [0.03, 0.18],
            [0.001, 0.2],
          ],
          14,
        ),
        0,
        0.8,
        0,
      ),
      '#dfeaff',
      { glow: 1.3, gloss: 0.6 },
    );
    // Long empty sleeves, hung from the ends of the yoke.
    both((s, k) => {
      const pts = [
          [0.86, 2.36, 0],
          [0.98, 1.98, 0.03],
          [1.08, 1.5, 0.08],
          [1.18, 0.98, 0.08],
          [1.26, 0.45, -0.05],
          [1.36, 0.02, -0.3],
        ].map((p) => [p[0] * k, p[1], p[2]]),
        w = [
          ['slv', 2.05],
          ['slvb', 1.6],
          ['slvc', 1.0],
          ['slvd', 0.45],
        ],
        sk = (x, y) => {
          if (y >= 2.05) return [['slv' + s, 1]];
          for (let i = 0; i < 3; i++)
            if (y >= w[i + 1][1]) {
              const m = (w[i][1] - y) / (w[i][1] - w[i + 1][1]);
              return [
                [w[i][0] + s, 1 - m],
                [w[i + 1][0] + s, m],
              ];
            }
          return [['slvd' + s, 1]];
        };
      const g = tube(pts, (t) => 0.07 + 0.2 * t ** 1.3 + 0.012 * Math.sin(t * 40), 20, 12);
      g.setIndex([...g.index.array].slice(0, g.index.count - 12 * 3));
      K.add(sk, g, '#c9c9d6', {
        top: '#ffffff',
        tone: 0,
        layer: 'veil',
        crack: (x, y) => 1 - clamp((y + 0.05) / 1.1),
        sway: (x, y) => 0.08 * clamp((2.1 - y) / 1.6),
      });
    });
    // Kind: flowers on the hoops and a few along the yoke. Cruel: shards of older bells circle it.
    const garland = (y, r, n, bone, k, from = 0.75) => {
      for (let i = 0; i < n; i++) {
        const a = lerp(from, TAU - from, i / (n - 1)),
          p = [Math.sin(a) * r, y, Math.cos(a) * r];
        K.plant(
          { p, n: [Math.sin(a), 0.35, Math.cos(a)], bone },
          i % 4 === 3 ? tuft(k * 1.1) : blossom(['#ffd34f', '#ff8fb0', '#ffffff', '#9fd8ff'][(i * 3) % 4], k),
          { when: 0.4 + (i % 6) * 0.07, spin: i },
        );
      }
    };
    garland(1.36, 0.8, 15, 'chest', 0.12);
    garland(0.32, 1.04, 14, 'low', 0.11, 0.95);
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.19;
      K.plant(
        { p: [x, 2.74 - x * x * 0.4, 0], n: [x * 0.6, 1, i % 2 ? 0.5 : -0.5], bone: 'yoke' },
        i % 3 === 1 ? tuft(0.13) : blossom(['#ffd34f', '#ffffff', '#ff8fb0'][i % 3], 0.11),
        { when: 0.5 + (i % 4) * 0.08, spin: i },
      );
    }
    const r = makeRng(6);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.698,
        d = 1.25 + (i % 3) * 0.14,
        p = [Math.sin(a) * d, 1.3 + (r() - 0.5) * 0.9, Math.cos(a) * d],
        g = flat(lump(new THREE.IcosahedronGeometry(1, 0), 0.5, i));
      g.scale(0.055 + r() * 0.05, 0.16 + r() * 0.12, 0.04);
      g.rotateZ(r() - 0.5);
      g.rotateY(a);
      g.translate(...p);
      K.add('ring', g, '#4a4a58', { root: p, when: -0.32 - (i % 4) * 0.08, glow: -0.2 });
    }
    K.mound(1.5, 0.22, 1.4, 0, 0);
    K.mound(0.9, 0.4, 0.8, 0.2, -0.1, 9);
  },
  cover: (c) => (c.st === 'sleep' ? 0.7 : c.st === 'beaten' ? 0.66 : 0.1),
  lamp: (c) =>
    c.st === 'sleep' || c.st === 'beaten'
      ? 0
      : (c.st === 'rise' ? c.up : 1) * (0.75 + c.good * 0.5 + c.heat * 0.9 + 0.12 * Math.sin(c.t * 1.6)),
  each(v, c, dt, first) {
    const u = v.u,
      still = c.st === 'beaten';
    v.stone = first ? Number(still) : damp(v.stone, Number(still), 1.1, dt);
    v.tide = first ? (still ? 0 : c.good) : damp(v.tide, still ? 0 : c.good, 0.9, dt);
    u.uStone.value = v.stone;
    u.uFray.value = 1 - v.stone;
    u.uSway.value = (1 - v.stone) * (1 + c.heat);
    u.uFlood.value = v.tide;
  },
  pose(P, c) {
    const { t, k, st, good: g, evil: e } = c,
      br = Math.sin(t * 0.9),
      arms = (up, fwd = 0, bend = 0) =>
        both((s, q) => {
          P.r('slv' + s, -fwd, 0, q * up);
          P.r('slvb' + s, -fwd * 0.4, 0, q * bend);
          P.r('slvc' + s, 0, 0, q * bend * 0.8);
          P.r('slvd' + s, 0, 0, q * bend * 0.5);
        }),
      eye = (open, turn) => both((s) => P.s('eye' + s, 1, open * turn, 1)),
      swing = (z, x = 0) => {
        P.r('low', x * 0.3, 0, z * 0.3);
        P.r('waist', x * 0.4, 0, z * 0.4);
        P.r('chest', x * 0.3, 0, z * 0.3);
      };
    const blink = Math.sin(t * 0.53) > 0.985 ? 0.15 : 1;
    P.p('root', 0, 0.03 + br * 0.03, 0);
    swing(Math.sin(t * 0.55) * 0.05, Math.sin(t * 0.43) * 0.03);
    P.r('clap', Math.sin(t * 0.7) * 0.06, 0, Math.sin(t * 0.6) * 0.09);
    P.r('head', 0.1 * (1 - g) + e * 0.12, 0, Math.sin(t * 0.4) * 0.04);
    P.r('ring', 0, t * 0.5, 0);
    P.p('ring', 0, br * 0.05, 0);
    both((s, q) => {
      for (const [i, n] of ['slv', 'slvb', 'slvc', 'slvd'].entries())
        P.r(
          n + s,
          Math.sin(t * 0.8 - i * 0.7 + q) * 0.05 * (i + 1) * 0.6,
          0,
          q * Math.sin(t * 0.7 - i * 0.6) * 0.04 * (i + 1) * 0.6,
        );
    });
    P.r('chest', c.ax * 0.15, c.ay * 0.35);
    if (st === 'sleep') {
      P.p('root', 0, -0.12, 0);
      P.s('low', 1.28, 0.36 + br * 0.008, 1.24);
      P.r('head', 0.3, 0, 0.2);
      P.r('clap', 0, 0, 0.4);
      arms(-0.5, 0.3, -0.35);
      P.r('yoke', 0.1, 0.2, 0.22);
      eye(0.05, 1);
      return;
    }
    if (st === 'beaten') {
      P.clear();
      both((s) => P.s('slv' + s, 0.01));
      eye(0.22, 1);
      return;
    }
    if (st === 'walk') {
      const w = c.gait * 0.9;
      P.p('root', 0, 0.06 + Math.sin(w) * 0.05, 0);
      swing(Math.sin(w) * 0.12, 0.16);
      P.r('clap', -0.2, 0, -Math.sin(w - 0.7) * 0.3);
      arms(0.05, -0.35, 0.08);
      eye(blink, 1);
      return;
    }
    if (st === 'wind') {
      const u = ease(k / 1.2),
        sh = Math.sin(t * 38) * 0.01 * smoothstep(0.9, 1.6, k);
      P.p('root', sh, 0.16 * u, -0.1 * u);
      P.s('low', 1 - 0.05 * u, 1 + 0.14 * u, 1 - 0.05 * u);
      swing(sh, -0.42 * u);
      P.r('head', -0.1 * u);
      arms(1.95 * u, 0.15 * u, 0.42 * u);
      P.r('yoke', -0.12 * u, 0, sh * 2);
      P.r('clap', 0.75 * u);
      P.s('drop', 1 + 0.6 * u);
      eye(1 + 1.1 * u, 1);
      P.r('ring', 0, k * k * 2.2, 0);
      P.s('ring', 1 + 0.2 * u);
      return;
    }
    if (st === 'slam') {
      const u = ease(k / 0.16),
        b = 1 - ease((k - 0.34) / 0.36);
      P.p('root', 0, lerp(0.16, -0.05 * b, u), lerp(-0.1, 0.2 * b, u));
      P.s('low', 1 + 0.12 * u * b, lerp(1.14, 1 - 0.08 * b, u), 1 + 0.12 * u * b);
      swing(0, lerp(-0.42, 0.5 * b, u));
      P.r('head', 0.2 * u * b);
      arms(lerp(1.95, 0.15 * b, u), lerp(0.15, 1.25 * b, u), lerp(0.42, 0.05, u));
      P.r('yoke', 0.2 * u * b);
      P.r('clap', lerp(0.75, -0.7 * b, u));
      eye(1 + b, 1);
      return;
    }
    if (st === 'hurt') {
      const u = Math.sin(clamp(k / 0.5) * Math.PI);
      P.p('root', 0, 0.02 * u, -0.14 * u);
      swing(0.16 * u, -0.2 * u);
      P.s('low', 1 + 0.08 * u, 1 - 0.07 * u, 1 + 0.08 * u);
      P.r('clap', 0.5 * u, 0, 0.5 * u);
      arms(0.6 * u, 0.3 * u, -0.2 * u);
      eye(0.15, 1);
      return;
    }
    if (st === 'rest') {
      P.p('root', 0, -0.03, 0);
      P.s('low', 1.13, 0.8 + br * 0.02, 1.13);
      swing(0.1 + Math.sin(t * 1.4) * 0.03, 0.26);
      P.r('head', 0.3, 0, 0.16);
      arms(-0.12, 0.35, -0.12);
      eye(0.45, 1);
      P.r('clap', 0.15, 0, Math.sin(t * 1.4) * 0.06);
      return;
    }
    const glad = st === 'happy' ? 1 : smoothstep(0.35, 0.65, g);
    if (st === 'happy') {
      const w = t * 2.7,
        m = Math.sin(w);
      swing(m * 0.42, 0);
      P.p('root', 0, 0.06 + Math.abs(m) * 0.07, 0);
      P.r('clap', 0, 0, -Math.sin(w - 0.6) * 0.75);
      P.r('head', -0.06, 0, m * 0.12);
      arms(1.0 + m * 0.2, 0.15, 0.3 + Math.sin(w * 2) * 0.12);
      P.r('yoke', 0, 0, -m * 0.22);
      eye(1.25, -1);
      both((s, q) => P.r('eye' + s, 0, 0, -q * 0.95));
      return;
    }
    arms(g * 0.3 - e * 0.05, e * 0.2, g * 0.1);
    eye(blink * (1 + e * 0.35), lerp(1, -1.2, glad));
    both((s, q) => P.r('eye' + s, 0, 0, q * (e * 0.25 - glad * 0.95)));
    P.r('head', -g * 0.08);
  },
  fx(v, c, dt) {
    const { st, good: g, evil: e } = c;
    if (st === 'beaten') return;
    const hot = st === 'wind',
      calm = st === 'sleep';
    v.every('mist', calm ? 1.2 : 5 + e * 3, dt, () => {
      const a = v.rng() * TAU;
      v.puff(v.tip('low', [Math.sin(a) * 1.15, 0.3, Math.cos(a) * 1.15]), {
        vx: Math.sin(a) * 0.7,
        vz: Math.cos(a) * 0.7,
        vy: 0.2,
        size: 1.5,
        grow: 0.5,
        life: 3.2,
        c: C('#c9c8d4')
          .lerp(C('#4a4a58'), e)
          .lerp(C('#ffe6c0'), g * 0.6),
        a: 0.3,
      });
    });
    if (g > 0.25 && !calm)
      v.every('light', 11 * g, dt, () => {
        const a = v.rng() * TAU,
          d = v.rng() * 0.5;
        v.puff(v.tip('waist', [Math.sin(a) * d, 0.3 + v.rng() * 0.8, Math.cos(a) * d + 0.15]), {
          vy: 1.0,
          vz: st === 'happy' ? 1.6 : 0.5,
          spread: 0.6,
          size: 0.3 + v.rng() * 0.22,
          life: 2.8,
          c: ['#ffd98a', '#ff9fb8', '#a8e8ff', '#c8a8ff'][Math.floor(v.rng() * 4)],
          add: 0.75,
        });
      });
    if (hot)
      v.every('pull', 22, dt, () => {
        const a = v.rng() * TAU;
        v.puff(v.tip('waist', [Math.sin(a) * 1.9, 0.6 + v.rng() * 1.6, Math.cos(a) * 1.9]), {
          vx: -Math.sin(a) * 9,
          vz: -Math.cos(a) * 9,
          size: 0.42,
          life: 0.85,
          c: '#cfe4ff',
          add: 0.6,
        });
      });
    if (e > 0.2 && !calm)
      v.every('tear', 2 * e, dt, () =>
        v.puff(v.tip('head', [(v.rng() < 0.5 ? 1 : -1) * 0.27, 1.75, 0.62]), {
          vy: -1.5,
          size: 0.2,
          life: 1.3,
          c: '#cfe4ff',
          add: 0.7,
        }),
      );
  },
};

const TITANS = { grumble, drumlin, nan, skitter, lampeater, hush };
export const TITAN_IDS = Object.keys(TITANS);
const built = {};
export function buildTitan(id) {
  const k = new Kit();
  TITANS[id].build(k);
  return k.finish();
}
// Build a giant's shape ahead of time (on the loading card, say), so nothing stalls when it first appears.
export function warmTitan(id) {
  return (built[id] ||= buildTitan(id));
}
const RATE = { wind: 10, slam: 60, hurt: 28, rise: 60, walk: 12, happy: 12 };

export class TitanView {
  constructor(id) {
    const d = (this.def = TITANS[id]),
      K = (this.kit = warmTitan(id));
    this.id = id;
    this.group = new THREE.Group();
    this.inner = new THREE.Group();
    this.group.add(this.inner);
    this.rng = makeRng(11);
    this.t = 3;
    this.m = 0;
    this.gait = 0;
    this.blink = 2;
    this.ax = this.ay = 0;
    this.shut = 0;
    this.flash = 0;
    this.hot = 0;
    this.clock = {};
    this.v3 = new THREE.Vector3();
    this.bones = {};
    const list = K.joints.map(([name, parent, p, rot, order]) => {
      const b = new THREE.Bone(),
        q = parent ? K.where[parent] : [0, 0, 0];
      b.name = name;
      b.rotation.order = order;
      b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      if (rot) b.rotation.set(...rot);
      b.userData = { p: b.position.clone(), r: rot || [0, 0, 0] };
      (parent ? this.bones[parent] : this.inner).add(b);
      this.bones[name] = b;
      return b;
    });
    this.list = list;
    list[0].updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(list);
    const id4 = new THREE.Matrix4(),
      V = (v) => ({ value: v });
    this.u = {
      uMain: V(C('#999')),
      uBelly: V(C('#ddd')),
      uAccent: V(C('#777')),
      uGlow: V(C('#fff')),
      uCoverA: V(C('#777')),
      uCoverB: V(C('#999')),
      uGrain: V(new THREE.Vector3(...(d.grain || [12, 12, 12]))),
      uFlashC: V(C('#fff')),
      uGood: V(0),
      uEvil: V(0),
      uTime: V(0),
      uFlash: V(0),
      uCover: V(0),
      uBury: V(0),
      uMound: V(0),
      uHeat: V(0),
      uLamp: V(1),
      uFlood: V(0),
      uFray: V(1),
      uStone: V(0),
      uSway: V(1),
    };
    this.layers = {};
    for (const [n, g] of Object.entries(K.geo)) {
      const L = KINDS[n] || {},
        o = new THREE.SkinnedMesh(g, hide(this.u, n, L.mat || {}));
      o.bind(this.skeleton, id4);
      o.frustumCulled = false;
      o.castShadow = !L.noShadow;
      o.receiveShadow = !L.noShadow;
      o.renderOrder = L.order || 0;
      if (o.castShadow) o.customDepthMaterial = shade(this.u);
      this.layers[n] = o;
      this.inner.add(o);
    }
    this.motes = new Motes(d.motes);
    this.group.add(this.motes.mesh);
    this.cur = new Pose(K.ix);
    this.want = new Pose(K.ix);
    this.from = new Pose(K.ix);
    d.setup?.(this);
  }
  // Where a point given in body space is in the world right now.
  tip(bone, p) {
    const w = this.kit.where[bone],
      b = this.bones[bone];
    b.updateWorldMatrix(true, false);
    return b.localToWorld(this.v3.set(p[0] - w[0], p[1] - w[1], p[2] - w[2]));
  }
  every(key, rate, dt, fn) {
    this.clock[key] = (this.clock[key] || 0) + rate * dt;
    for (let i = 0; this.clock[key] >= 1 && i < 4; i++) {
      this.clock[key]--;
      fn();
    }
    if (this.clock[key] > 1) this.clock[key] = 0;
  }
  // Speeds are in the giant's own frame, sizes in world units at size 1.
  puff(p, { vx = 0, vy = 0, vz = 0, spread = 0, size = 0.5, grow = 0, ...o }) {
    const r = this.rng,
      a = this.group.rotation.y,
      k = this.size,
      x = vx + (r() - 0.5) * spread,
      z = vz + (r() - 0.5) * spread;
    this.motes.add({
      x: p.x,
      y: p.y,
      z: p.z,
      vx: (Math.cos(a) * x + Math.sin(a) * z) * k,
      vy: vy * (0.8 + r() * 0.4) * k,
      vz: (Math.cos(a) * z - Math.sin(a) * x) * k,
      size: size * (0.75 + r() * 0.5) * k,
      grow: grow * k,
      ...o,
    });
  }

  update(t, dt, look = null) {
    const d = this.def,
      first = !this.born,
      u = this.u,
      st = t.st,
      k = t.animT || 0,
      up = st === 'rise' ? ease(k / 2.8) : 1;
    dt = clamp(dt, 0, 0.1);
    this.born = true;
    this.t += dt;
    this.size = t.size || 1;
    this.inner.scale.setScalar(BIG * this.size);
    // Whatever happened before, sleep and the last rest look peaceful.
    let mood = clamp(t.mood || 0, -1, 1);
    mood =
      st === 'sleep' ? 0 : st === 'beaten' ? Math.max(0.6, mood) : st === 'happy' ? Math.max(0.55, mood) : mood * up;
    this.m = first ? mood : damp(this.m, mood, st === 'happy' ? 3 : 1.7, dt);
    const g = clamp(this.m),
      e = clamp(-this.m),
      heat =
        Math.max(clamp(t.heat || 0) * 0.6, st === 'wind' ? ease(k / 1.4) : st === 'slam' ? 1 - ease(k / 0.7) : 0) *
        (st === 'sleep' || st === 'beaten' ? 0 : 1);
    this.hot = first ? heat : damp(this.hot, heat, 9, dt);
    PAL.forEach((n) =>
      tint(
        (n === 'cover' ? u.uCoverA : n === 'cover2' ? u.uCoverB : u['u' + n[0].toUpperCase() + n.slice(1)]).value,
        d.pal,
        n,
        this.m,
      ),
    );
    u.uGood.value = g;
    u.uEvil.value = e;
    u.uTime.value = this.t;
    u.uHeat.value = this.hot;
    u.uSway.value = d.sway ?? 1;
    this.flash = st === 'hurt' && k < 0.12 ? 1 : Math.max(0, this.flash - dt * 4);
    u.uFlash.value = Math.max(
      this.flash,
      st === 'wind' ? 0.35 * ease(k / 1.4) * (0.6 + 0.4 * Math.sin(this.t * 18)) : 0,
    );
    u.uFlashC.value.copy(st === 'wind' || st === 'slam' ? u.uGlow.value : WHITE);
    // Head and eyes follow whatever it's watching.
    let ax = 0,
      ay = 0;
    if (look && !['sleep', 'beaten', 'rise', 'rest'].includes(st)) {
      const v = this.v3.copy(look);
      this.group.updateWorldMatrix(true, false);
      this.group.worldToLocal(v);
      v.divideScalar(BIG * this.size);
      const y = v.y - (d.gazeY ?? 0.7);
      if (v.z > -0.6) {
        ay = clamp(Math.atan2(v.x, Math.max(0.4, v.z)), -1, 1);
        ax = clamp(-Math.atan2(y, Math.hypot(v.x, v.z)), -0.6, 0.5);
      }
    }
    this.ax = damp(this.ax, ax, 4, dt);
    this.ay = damp(this.ay, ay, 4, dt);
    if (st === 'walk' || t.move > 0.1) this.gait += ((dt * (t.move || 2)) / this.size) * (d.stride ?? 0.9);
    const c = (this.c = {
      t: this.t,
      k,
      st,
      good: g,
      evil: e,
      gait: this.gait,
      ax: this.ax,
      ay: this.ay,
      move: t.move || 0,
      up,
      heat: this.hot,
    });

    const P = this.want.clear();
    if (st === 'rise') {
      d.pose(this.from.clear(), { ...c, st: 'sleep' });
      d.pose(P, { ...c, st: 'idle' });
      this.from.toward(P, up + (d.pop ?? 0.06) * Math.sin(up * Math.PI) * up);
      P.v.set(this.from.v);
      const sh = Math.sin(this.t * 40) * 0.014 * Math.sin(clamp(k / 2.2) * Math.PI);
      P.p('root', sh, 0, sh * 0.6);
      P.r('root', 0, 0, Math.sin(k * 5) * 0.05 * (1 - up));
      d.rise?.(P, c);
    } else d.pose(P, c);
    this.face(P, c, dt, first);
    this.cur.toward(P, first ? 1 : 1 - Math.exp(-(RATE[st] ?? 7) * dt));
    const v = this.cur.v;
    this.list.forEach((b, i) => {
      const { p, r } = b.userData,
        n = i * 9;
      b.rotation.set(r[0] + v[n], r[1] + v[n + 1], r[2] + v[n + 2]);
      b.position.set(p.x + v[n + 3], p.y + v[n + 4], p.z + v[n + 5]);
      b.scale.set(v[n + 6], v[n + 7], v[n + 8]);
    });
    const cover = st === 'rise' ? lerp(d.cover({ ...c, st: 'sleep' }), d.cover({ ...c, st: 'idle' }), up) : d.cover(c);
    this.cv = first ? cover : damp(this.cv, cover, 1.6, dt);
    u.uCover.value = this.cv;
    const bury = st === 'sleep' ? 1 : st === 'rise' ? 1 - ease(k / 1.6) : 0;
    this.bury = first ? bury : damp(this.bury, bury, 2.5, dt);
    u.uBury.value = this.bury;
    u.uMound.value =
      st === 'rise'
        ? 1 - ease(k / 2.4)
        : first || st === 'sleep'
          ? Number(st === 'sleep')
          : damp(u.uMound.value, 0, 3, dt);
    u.uLamp.value = d.lamp ? d.lamp(c) : 1;
    d.each?.(this, c, dt, first);
    if (dt > 0) {
      d.fx?.(this, c, dt);
      this.dust(c, dt);
    }
    this.motes.update(dt);
  }
  // Ground shaken loose as it gets up, and when it lands a blow.
  dust(c, dt) {
    const col = C(this.def.dust || '#b8a894'),
      ring = (r0, o) => {
        const a = this.rng() * TAU,
          p = this.v3.set(Math.cos(a) * r0, 0.12, Math.sin(a) * r0 * 1.2);
        this.inner.updateWorldMatrix(true, false);
        this.inner.localToWorld(p);
        const s = Math.cos(a) * o.out,
          q = Math.sin(a) * o.out;
        this.puff(p, { vx: s, vz: q, c: col, ...o });
      };
    if (c.st === 'rise' && c.up < 0.95)
      this.every('dust', 11, dt, () => ring(1.0, { out: 2.5, vy: 1.6, size: 0.8, grow: 1.2, life: 1.5, a: 0.55 }));
    if (c.st === 'slam' && c.k > 0.08 && c.k < 0.35)
      this.every('dust', 75, dt, () => ring(1.0, { out: 11, vy: 1.4, size: 0.8, grow: 1.8, life: 1.1, a: 0.6 }));
  }

  face(P, c, dt, first) {
    const { st, good: g, evil: e } = c,
      d = this.def;
    this.blink -= dt;
    if (this.blink < -0.14) this.blink = 1.8 + this.rng() * 4;
    const shut =
        st === 'sleep' || st === 'beaten'
          ? 1
          : st === 'rise'
            ? 1 - smoothstep(0.35, 0.7, c.up)
            : st === 'hurt'
              ? 0.95
              : st === 'rest'
                ? 0.55
                : st === 'happy'
                  ? 0.05
                  : this.blink < 0
                    ? 1
                    : 0,
      joy = st === 'happy' ? 0.85 : g * 0.3,
      sad = st === 'rest' ? 0.7 : d.sad ? d.sad(c) : 0;
    this.shut = first ? shut : damp(this.shut, shut, 20, dt);
    this.joy = first ? joy : damp(this.joy, joy, 6, dt);
    for (const { n, k } of this.kit.eyes) {
      P.r(
        'lid' + n,
        lerp(-1.3 + e * 0.78 + g * 0.05, 0.62, this.shut),
        0,
        k * (e * 0.5 * (1 - this.shut) - sad * 0.35),
      );
      P.r('low' + n, lerp(1.05 - e * 0.25, 0.3, Math.max(this.joy * 0.8, this.shut)));
      P.r('gaze' + n, c.ax * 0.5 + Math.sin(this.t * 0.7) * 0.05, c.ay * 0.35 + Math.sin(this.t * 0.37) * 0.12);
      P.s('pup' + n, 1.05 + g * 0.2 - e * 0.5, 1.05 + g * 0.2 - e * 0.1, 1);
      const big = 1 + g * 0.14;
      P.s('eye' + n, big, big, 1);
    }
  }
  dispose() {
    this.group.removeFromParent();
    this.skeleton.dispose();
    for (const o of Object.values(this.layers)) {
      o.material.dispose();
      o.customDepthMaterial?.dispose();
    }
    this.motes.dispose();
    this.def.done?.(this);
  }
}
const WHITE = C('#ffffff'),
  cB = C('#000');
function tint(out, pal, key, a) {
  return out.set(pal.mid[key]).lerp(cB.set((a < 0 ? pal.evil : pal.good)[key]), Math.pow(Math.abs(a), 0.8));
}
