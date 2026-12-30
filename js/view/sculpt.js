// Sculpts one smooth, jointed body out of simple blobs. Blobs melt together like clay, get turned
// into a mesh (surface nets), and every point is tied to the nearest bones so the body bends.
import * as THREE from 'three';
import { clamp, lerp } from '../util.js';

// A blob is { a, r } (ball or, with r: [x,y,z], an egg) or { a, b, r, r2 } (a tapered sausage).
function blobDistance(q, x, y, z) {
  const px = x - q.a[0], py = y - q.a[1], pz = z - q.a[2];
  if (q.b) {
    const bx = q.b[0] - q.a[0], by = q.b[1] - q.a[1], bz = q.b[2] - q.a[2];
    const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
    return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - lerp(q.r, q.r2 ?? q.r, h);
  }
  if (typeof q.r === 'number') return Math.hypot(px, py, pz) - q.r;
  const [rx, ry, rz] = q.r;
  const k0 = Math.hypot(px / rx, py / ry, pz / rz);
  if (k0 < 1e-5) return -Math.min(rx, ry, rz);
  return (k0 * (k0 - 1)) / Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
}

// A safe underestimate, used only to skip blobs that are nowhere near.
function roughDistance(q, c) {
  if (q.b) return blobDistance(q, ...c);
  const r = typeof q.r === 'number' ? q.r : Math.max(...q.r);
  return Math.hypot(c[0] - q.a[0], c[1] - q.a[1], c[2] - q.a[2]) - r;
}

export function sculpt(blobs, { cell = 0.05, melt = 0.12, boneSharp = 11, toneSharp = 26 } = {}) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const q of blobs) {
    for (const p of [q.a, q.b].filter(Boolean)) {
      for (let i = 0; i < 3; i++) {
        const r = (Array.isArray(q.r) ? q.r[i] : Math.max(q.r, q.r2 ?? 0)) + 0.14;
        lo[i] = Math.min(lo[i], p[i] - r); hi[i] = Math.max(hi[i], p[i] + r);
      }
    }
  }
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1);
  const fieldOf = (list, x, y, z) => {
    let d = 1e9;
    for (let i = 0; i < list.length; i++) {
      const q = list[i], e = blobDistance(q, x, y, z), k = q.melt ?? melt, gap = d > e ? d - e : e - d;
      if (e < d) d = e;
      if (gap < k) { const h = (k - gap) / k; d -= h * h * k * 0.25; }
    }
    return d;
  };
  // Blobs that can matter inside each coarse block, so far-away ones are never measured.
  const B = 8, span = cell * B, bx = Math.ceil(nx / B), by = Math.ceil(ny / B), blocks = [];
  const blockOf = (x, y, z) => {
    const i = clamp(Math.floor((x - lo[0]) / span), 0, bx - 1), j = clamp(Math.floor((y - lo[1]) / span), 0, by - 1), k = Math.max(0, Math.floor((z - lo[2]) / span)), n = i + bx * (j + by * k);
    if (!blocks[n]) {
      const c = [lo[0] + (i + 0.5) * span, lo[1] + (j + 0.5) * span, lo[2] + (k + 0.5) * span], far = span * 0.87 + 0.3;
      const ds = blobs.map((q) => roughDistance(q, c)), near = Math.min(...ds);
      blocks[n] = blobs.filter((_, m) => ds[m] < Math.max(far, near + far));
    }
    return blocks[n];
  };
  const field = (x, y, z) => fieldOf(blockOf(x, y, z), x, y, z);
  const v = new Float32Array(nx * ny * nz);
  for (let k = 0, n = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, n++) v[n] = field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);

  const at = (i, j, k) => i + nx * (j + ny * k);
  const cellVert = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [];
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = [];
    let inside = 0;
    for (let n = 0; n < 8; n++) { c[n] = v[at(i + (n & 1), j + ((n >> 1) & 1), k + (n >> 2))]; if (c[n] < 0) inside++; }
    if (inside === 0 || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (const [a, b] of EDGES) {
      if ((c[a] < 0) === (c[b] < 0)) continue;
      const t = c[a] / (c[a] - c[b]);
      sx += lerp(a & 1, b & 1, t); sy += lerp((a >> 1) & 1, (b >> 1) & 1, t); sz += lerp(a >> 2, b >> 2, t); m++;
    }
    cellVert[at(i, j, k)] = pos.length / 3;
    pos.push(lo[0] + (i + sx / m) * cell, lo[1] + (j + sy / m) * cell, lo[2] + (k + sz / m) * cell);
  }
  const index = [];
  const quad = (a, b, c, d, flip) => { if (Math.min(a, b, c, d) < 0) return; if (flip) index.push(a, c, b, a, d, c); else index.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[at(i, j, k)] < 0;
    if (s !== v[at(i + 1, j, k)] < 0) quad(cellVert[at(i, j - 1, k - 1)], cellVert[at(i, j, k - 1)], cellVert[at(i, j, k)], cellVert[at(i, j - 1, k)], !s);
    if (s !== v[at(i, j + 1, k)] < 0) quad(cellVert[at(i - 1, j, k - 1)], cellVert[at(i - 1, j, k)], cellVert[at(i, j, k)], cellVert[at(i, j, k - 1)], !s);
    if (s !== v[at(i, j, k + 1)] < 0) quad(cellVert[at(i - 1, j - 1, k)], cellVert[at(i, j - 1, k)], cellVert[at(i, j, k)], cellVert[at(i - 1, j, k)], !s);
  }

  const count = pos.length / 3;
  const normal = new Float32Array(count * 3), tone = new Float32Array(count * 3);
  const skinIndex = new Uint16Array(count * 4), skinWeight = new Float32Array(count * 4);
  const bones = 1 + Math.max(...blobs.map((q) => q.bone || 0));
  const bw = new Float32Array(bones);
  for (let n = 0; n < count; n++) {
    let x = pos[n * 3], y = pos[n * 3 + 1], z = pos[n * 3 + 2];
    const e = cell * 0.6;
    let gx = field(x + e, y, z) - field(x - e, y, z), gy = field(x, y + e, z) - field(x, y - e, z), gz = field(x, y, z + e) - field(x, y, z - e);
    const gl = Math.hypot(gx, gy, gz) || 1; gx /= gl; gy /= gl; gz /= gl;
    const d = field(x, y, z); // slide onto the true surface
    x -= gx * d; y -= gy * d; z -= gz * d;
    pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z;
    normal.set([gx, gy, gz], n * 3);
    bw.fill(0);
    const local = blockOf(x, y, z), ds = local.map((q) => blobDistance(q, x, y, z));
    const near = Math.min(...ds), t = [0, 0, 0];
    local.forEach((q, i) => {
      bw[q.bone || 0] = Math.max(bw[q.bone || 0], Math.exp(-(ds[i] - near) * boneSharp));
      t[q.tone || 0] += Math.exp(-(ds[i] - near) * toneSharp) * (q.paint ?? 1);
    });
    const ts = t[0] + t[1] + t[2];
    tone.set([t[0] / ts, t[1] / ts, t[2] / ts], n * 3);
    const top = [...bw.keys()].sort((a, b) => bw[b] - bw[a]).slice(0, 4);
    const sum = top.reduce((a, b) => a + bw[b], 0);
    top.forEach((b, i) => { skinIndex[n * 4 + i] = b; skinWeight[n * 4 + i] = bw[b] / sum; });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('aTone', new THREE.BufferAttribute(tone, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  g.setIndex(index);
  return g;
}

// joints: [name, parentName | null, [x, y, z] in body space]
export function makeSkeleton(joints) {
  const bones = {}, list = [], where = {};
  for (const [name, parent, p] of joints) {
    const b = new THREE.Bone();
    b.name = name; where[name] = p;
    const q = parent ? where[parent] : [0, 0, 0];
    b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    b.userData.rest = b.position.clone();
    if (parent) bones[parent].add(b);
    bones[name] = b; list.push(b);
  }
  return { bones, list, index: Object.fromEntries(list.map((b, i) => [b.name, i])), where };
}

const NOISE = `
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

// The living skin used by the creature and the hand. uGood and uEvil run 0..1 and bring out soft
// dapples and a warm rim, or dark hide split by glowing cracks.
export function coatMaterial(opts = {}) {
  const u = {
    uMain: { value: new THREE.Color('#999') }, uBelly: { value: new THREE.Color('#ddd') }, uAccent: { value: new THREE.Color('#777') },
    uGlow: { value: new THREE.Color('#fff') }, uGood: { value: 0 }, uEvil: { value: 0 }, uTime: { value: 0 }, uFlash: { value: 0 },
    uScale: { value: opts.scale ?? 1 },
  };
  const m = new THREE.MeshStandardMaterial({ roughness: opts.roughness ?? 0.82, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aTone; varying vec3 vTone; varying vec3 vBind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTone = aTone; vBind = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vTone; varying vec3 vBind; uniform vec3 uMain, uBelly, uAccent, uGlow; uniform float uGood, uEvil, uTime, uFlash, uScale;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 bp = vBind * uScale;
vec3 coat = uMain * vTone.x + uBelly * vTone.y + uAccent * vTone.z;
float fur = n3(bp * vec3(16., 7., 16.)), mottle = n3(bp * 4.3 + 2.);
coat *= .8 + .26 * mottle + .16 * fur;
float dapple = smoothstep(.6, .7, n3(bp * 6.5 + 11.)) * vTone.x * uGood;
coat = mix(coat, uBelly * 1.06, dapple * .7);
float veil = 1. - abs(n3(bp * 2.6 + 9.) * 2. - 1.); veil = min(veil, 1. - abs(n3(bp * 3.7 + 21.) * 1.2 - .6) * .6);
float crack = smoothstep(.94, .99, veil) * uEvil;
coat *= 1. - .35 * uEvil * smoothstep(.75, .95, veil);
diffuseColor.rgb = coat;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float rim = pow(1. - saturate(dot(normalize(vViewPosition), normal)), 2.6);
totalEmissiveRadiance += uGlow * crack * (1.5 + .5 * sin(uTime * 2.2 + vBind.y * 5.));
totalEmissiveRadiance += coat * rim * (.22 + .5 * uGood) + uGlow * rim * uEvil * .22 + uGlow * uFlash * .5;`);
  };
  m.userData.u = u;
  return m;
}
