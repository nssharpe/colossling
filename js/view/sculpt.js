// Sculpts one smooth, jointed body out of simple blobs. Blobs melt together like clay, get turned
// into a mesh (surface nets), and every point is tied to the nearest bones so the body bends.
import * as THREE from 'three';
import { clamp, lerp } from '../util.js';

// Math.hypot is many times slower, and this is asked millions of times for one creature.
const far = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

// A blob is { a, r } (ball or, with r: [x,y,z], an egg) or { a, b, r, r2 } (a tapered sausage).
function blobDistance(q, x, y, z) {
  const px = x - q.a[0],
    py = y - q.a[1],
    pz = z - q.a[2];
  if (q.b) {
    const bx = q.b[0] - q.a[0],
      by = q.b[1] - q.a[1],
      bz = q.b[2] - q.a[2];
    const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
    return far(px - bx * h, py - by * h, pz - bz * h) - lerp(q.r, q.r2 ?? q.r, h);
  }
  if (typeof q.r === 'number') return far(px, py, pz) - q.r;
  const [rx, ry, rz] = q.r;
  const k0 = far(px / rx, py / ry, pz / rz);
  if (k0 < 1e-5) return -Math.min(rx, ry, rz);
  return (k0 * (k0 - 1)) / far(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
}

// A safe underestimate, used only to skip blobs that are nowhere near.
function roughDistance(q, c) {
  if (q.b) return blobDistance(q, ...c);
  const r = typeof q.r === 'number' ? q.r : Math.max(...q.r);
  return Math.hypot(c[0] - q.a[0], c[1] - q.a[1], c[2] - q.a[2]) - r;
}

function* sculpting(blobs, { cell = 0.05, melt = 0.12, boneSharp = 11, toneSharp = 26 } = {}) {
  const lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  for (const q of blobs) {
    for (const p of [q.a, q.b].filter(Boolean)) {
      for (let i = 0; i < 3; i++) {
        const r = (Array.isArray(q.r) ? q.r[i] : Math.max(q.r, q.r2 ?? 0)) + 0.14;
        lo[i] = Math.min(lo[i], p[i] - r);
        hi[i] = Math.max(hi[i], p[i] + r);
      }
    }
  }
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1);
  const fieldOf = (list, x, y, z) => {
    let d = 1e9;
    for (let i = 0; i < list.length; i++) {
      const q = list[i],
        e = blobDistance(q, x, y, z),
        k = q.melt ?? melt,
        gap = d > e ? d - e : e - d;
      if (e < d) d = e;
      if (gap < k) {
        const h = (k - gap) / k;
        d -= h * h * k * 0.25;
      }
    }
    return d;
  };
  // Blobs that can matter inside each coarse block, so far-away ones are never measured.
  const B = 8,
    span = cell * B,
    bx = Math.ceil(nx / B),
    by = Math.ceil(ny / B),
    blocks = [];
  const blockOf = (x, y, z) => {
    const i = clamp(Math.floor((x - lo[0]) / span), 0, bx - 1),
      j = clamp(Math.floor((y - lo[1]) / span), 0, by - 1),
      k = Math.max(0, Math.floor((z - lo[2]) / span)),
      n = i + bx * (j + by * k);
    if (!blocks[n]) {
      const c = [lo[0] + (i + 0.5) * span, lo[1] + (j + 0.5) * span, lo[2] + (k + 0.5) * span],
        reach = span * 0.87 + 0.3;
      const ds = blobs.map((q) => roughDistance(q, c)),
        near = Math.min(...ds);
      blocks[n] = blobs.filter((_, m) => ds[m] < Math.max(reach, near + reach));
    }
    return blocks[n];
  };
  const field = (x, y, z) => fieldOf(blockOf(x, y, z), x, y, z);
  const v = new Float32Array(nx * ny * nz),
    STEEP = 2.5; // the distance never changes faster than this, even beside a very flat egg
  for (let k = 0, n = 0; k < nz; k++)
    for (let j = 0; j < ny; j++) {
      yield;
      for (let i = 0; i < nx; i++, n++) {
        const d = (v[n] = field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell));
        // Well away from the surface only the sign counts, and it can't change for a while, so the next few needn't be measured.
        for (let skip = Math.abs(d) / (cell * STEEP) - 2; skip >= 1 && i < nx - 1; skip--) v[++n] = ((i += 1), d);
      }
    }

  const at = (i, j, k) => i + nx * (j + ny * k);
  const cellVert = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [];
  const EDGES = [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
    [0, 2],
    [1, 3],
    [4, 6],
    [5, 7],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const c = [];
        let inside = 0;
        for (let n = 0; n < 8; n++) {
          c[n] = v[at(i + (n & 1), j + ((n >> 1) & 1), k + (n >> 2))];
          if (c[n] < 0) inside++;
        }
        if (inside === 0 || inside === 8) continue;
        let sx = 0,
          sy = 0,
          sz = 0,
          m = 0;
        for (const [a, b] of EDGES) {
          if (c[a] < 0 === c[b] < 0) continue;
          const t = c[a] / (c[a] - c[b]);
          sx += lerp(a & 1, b & 1, t);
          sy += lerp((a >> 1) & 1, (b >> 1) & 1, t);
          sz += lerp(a >> 2, b >> 2, t);
          m++;
        }
        cellVert[at(i, j, k)] = pos.length / 3;
        pos.push(lo[0] + (i + sx / m) * cell, lo[1] + (j + sy / m) * cell, lo[2] + (k + sz / m) * cell);
      }
  const index = [];
  const quad = (a, b, c, d, flip) => {
    if (Math.min(a, b, c, d) < 0) return;
    if (flip) index.push(a, c, b, a, d, c);
    else index.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const s = v[at(i, j, k)] < 0;
        if (s !== v[at(i + 1, j, k)] < 0)
          quad(
            cellVert[at(i, j - 1, k - 1)],
            cellVert[at(i, j, k - 1)],
            cellVert[at(i, j, k)],
            cellVert[at(i, j - 1, k)],
            !s,
          );
        if (s !== v[at(i, j + 1, k)] < 0)
          quad(
            cellVert[at(i - 1, j, k - 1)],
            cellVert[at(i - 1, j, k)],
            cellVert[at(i, j, k)],
            cellVert[at(i, j, k - 1)],
            !s,
          );
        if (s !== v[at(i, j, k + 1)] < 0)
          quad(
            cellVert[at(i - 1, j - 1, k)],
            cellVert[at(i, j - 1, k)],
            cellVert[at(i, j, k)],
            cellVert[at(i - 1, j, k)],
            !s,
          );
      }

  const count = pos.length / 3;
  const normal = new Float32Array(count * 3),
    tone = new Float32Array(count * 3);
  const skinIndex = new Uint16Array(count * 4),
    skinWeight = new Float32Array(count * 4);
  const bones = 1 + Math.max(...blobs.map((q) => q.bone || 0));
  const bw = new Float32Array(bones);
  for (let n = 0; n < count; n++) {
    if (n % 32 === 0) yield;
    let x = pos[n * 3],
      y = pos[n * 3 + 1],
      z = pos[n * 3 + 2];
    const e = cell * 0.6;
    let gx = field(x + e, y, z) - field(x - e, y, z),
      gy = field(x, y + e, z) - field(x, y - e, z),
      gz = field(x, y, z + e) - field(x, y, z - e);
    const gl = Math.hypot(gx, gy, gz) || 1;
    gx /= gl;
    gy /= gl;
    gz /= gl;
    const d = field(x, y, z); // slide onto the true surface
    x -= gx * d;
    y -= gy * d;
    z -= gz * d;
    pos[n * 3] = x;
    pos[n * 3 + 1] = y;
    pos[n * 3 + 2] = z;
    normal.set([gx, gy, gz], n * 3);
    bw.fill(0);
    const local = blockOf(x, y, z),
      ds = local.map((q) => blobDistance(q, x, y, z));
    const near = Math.min(...ds),
      t = [0, 0, 0, 0]; // tone 3 is horn
    local.forEach((q, i) => {
      bw[q.bone || 0] = Math.max(bw[q.bone || 0], Math.exp(-(ds[i] - near) * boneSharp));
      t[q.tone || 0] += Math.exp(-(ds[i] - near) * toneSharp) * (q.paint ?? 1);
    });
    const ts = t[0] + t[1] + t[2] + t[3];
    tone.set([t[0] / ts, t[1] / ts, t[2] / ts], n * 3);
    const top = [...bw.keys()].sort((a, b) => bw[b] - bw[a]).slice(0, 4);
    const sum = top.reduce((a, b) => a + bw[b], 0);
    top.forEach((b, i) => {
      skinIndex[n * 4 + i] = b;
      skinWeight[n * 4 + i] = bw[b] / sum;
    });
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

export function sculpt(blobs, opts) {
  const work = sculpting(blobs, opts);
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}
// The same thing a few thousandths of a second at a time, so whatever is on the screen keeps moving meanwhile.
export async function sculptSlowly(blobs, opts, ms = 5) {
  const work = sculpting(blobs, opts);
  for (;;) {
    const end = performance.now() + ms;
    while (performance.now() < end) {
      const { done, value } = work.next();
      if (done) return value;
    }
    await new Promise((r) => setTimeout(r, 8));
  }
}

// Grafts loose pieces (plates, tufts, ears) onto a sculpted body, so they bend, cast shadows and wear the coat
// like the rest of it and cost no extra drawing. A piece is a tube-like grid { nu, nv, at(u, v, m) } wrapped
// around u, where m is 0 neutral, 1 kind, 2 wicked; the in-between shapes come from morphing. It rides on `bone`
// or on `like`, a body point's own bones. `tone` is [main, belly, accent] and whatever is missing from 1 is horn.
// `fx` is [always lit, lit when wicked, turns to horn when wicked]. Both can be functions of (u, v).
export function graft(g, pieces, { fx = null, warp = null } = {}) {
  const n0 = g.attributes.position.count,
    n = n0 + pieces.reduce((k, q) => k + q.nu * (q.nv + 1), 0),
    src = g.attributes;
  const P = [0, 1, 2].map(() => new Float32Array(n * 3)),
    tone = new Float32Array(n * 3),
    aFx = new Float32Array(n * 3),
    si = new Uint16Array(n * 4),
    sw = new Float32Array(n * 4),
    idx = [...g.index.array],
    soft = new Float32Array(n * 4);
  for (const p of P) p.set(src.position.array);
  tone.set(src.aTone.array);
  si.set(src.skinIndex.array);
  sw.set(src.skinWeight.array);
  for (let i = 0; i < n0; i++) {
    const x = src.position.getX(i),
      y = src.position.getY(i),
      z = src.position.getZ(i),
      no = [src.normal.getX(i), src.normal.getY(i), src.normal.getZ(i)];
    if (fx) aFx.set(fx(x, y, z, no), i * 3);
    if (warp) for (const m of [1, 2]) P[m].set(warp(x, y, z, m, no), i * 3);
  }
  let base = n0;
  for (const q of pieces) {
    for (let j = 0; j <= q.nv; j++)
      for (let i = 0; i < q.nu; i++) {
        const k = base + j * q.nu + i,
          u = i / q.nu,
          v = j / q.nv;
        for (let m = 0; m < 3; m++) P[m].set(q.at(u, v, m), k * 3);
        tone.set(typeof q.tone === 'function' ? q.tone(u, v) : q.tone, k * 3);
        if (q.fx) aFx.set(typeof q.fx === 'function' ? q.fx(u, v) : q.fx, k * 3);
        if (q.like !== undefined)
          for (let b = 0; b < 4; b++) {
            si[k * 4 + b] = src.skinIndex.array[q.like * 4 + b];
            sw[k * 4 + b] = src.skinWeight.array[q.like * 4 + b];
          }
        else {
          si[k * 4] = q.bone;
          sw[k * 4] = 1;
        }
        if (q.soft) soft.set([...q.out, q.soft], k * 4);
        if (j < q.nv) {
          const r = base + j * q.nu + ((i + 1) % q.nu),
            up = q.nu;
          idx.push(k, r, k + up, r, r + up, k + up);
        }
      }
    base += q.nu * (q.nv + 1);
  }
  const N = P.map((p) => {
    const o = new Float32Array(n * 3);
    for (let f = 0; f < idx.length; f += 3) {
      const a = idx[f] * 3,
        b = idx[f + 1] * 3,
        c = idx[f + 2] * 3,
        ux = p[b] - p[a],
        uy = p[b + 1] - p[a + 1],
        uz = p[b + 2] - p[a + 2],
        vx = p[c] - p[a],
        vy = p[c + 1] - p[a + 1],
        vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy,
        y = uz * vx - ux * vz,
        z = ux * vy - uy * vx;
      for (const i of [a, b, c]) {
        o[i] += x;
        o[i + 1] += y;
        o[i + 2] += z;
      }
    }
    for (let i = 0; i < n; i++) {
      let l = Math.hypot(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]) || 1;
      const w = soft[i * 4 + 3];
      for (let k = 0; k < 3; k++) o[i * 3 + k] = o[i * 3 + k] / l + soft[i * 4 + k] * w;
      if (w) {
        l = Math.hypot(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]) || 1;
        for (let k = 0; k < 3; k++) o[i * 3 + k] /= l;
      }
    }
    return o;
  });
  for (const m of [1, 2])
    for (let i = 0; i < n * 3; i++) {
      P[m][i] -= P[0][i];
      N[m][i] -= N[0][i];
    }
  N[0].set(src.normal.array);
  const out = new THREE.BufferGeometry(),
    put = (k, a, w) => out.setAttribute(k, new THREE.BufferAttribute(a, w));
  put('position', P[0], 3);
  put('normal', N[0], 3);
  put('aTone', tone, 3);
  put('aFx', aFx, 3);
  put('skinIndex', si, 4);
  put('skinWeight', sw, 4);
  out.setIndex(idx);
  out.userData.skin = n0; // points before this are the sculpted body
  out.morphTargetsRelative = true;
  out.morphAttributes.position = [1, 2].map((m) => new THREE.BufferAttribute(P[m], 3));
  out.morphAttributes.normal = [1, 2].map((m) => new THREE.BufferAttribute(N[m], 3));
  return out;
}

// Body points at least `gap` apart that pass `keep`, for scattering tufts over a body.
export function scatter(g, gap, keep) {
  const { position: p, normal: n } = g.attributes,
    out = [],
    g2 = gap * gap;
  for (let s = 0, i = 0; s < p.count; s++, i = (i + 1597) % p.count) {
    // a big stride, so they don't start in rows
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      no = [n.getX(i), n.getY(i), n.getZ(i)];
    if (keep(x, y, z, no) && !out.some((q) => (q.p[0] - x) ** 2 + (q.p[1] - y) ** 2 + (q.p[2] - z) ** 2 < g2))
      out.push({ i, p: [x, y, z], n: no });
  }
  return out;
}

// joints: [name, parentName | null, [x, y, z] in body space]
export function makeSkeleton(joints) {
  const bones = {},
    list = [],
    where = {};
  for (const [name, parent, p] of joints) {
    const b = new THREE.Bone();
    b.name = name;
    where[name] = p;
    const q = parent ? where[parent] : [0, 0, 0];
    b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    b.userData.rest = b.position.clone();
    if (parent) bones[parent].add(b);
    bones[name] = b;
    list.push(b);
  }
  return { bones, list, index: Object.fromEntries(list.map((b, i) => [b.name, i])), where };
}

const NOISE = `
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

// Island markings, one weight each so they can fade into one another. All of it sits behind `if`s, so a plain
// creature pays nothing for them.
const PAINT = `
float gWorm = 0.; vec3 dye = uTint;
if (uPaint.x > .5) { // painted patterns, laid out in the body's own space so they stay put when it moves
  float an = atan(vBind.x, vBind.z), hh = vBind.y / uTall, m = 0.; vec3 q = vBind * uScale; vec2 g2 = vec2(an * 2.546, vBind.y * 3.2), c2 = floor(g2), f2 = fract(g2) - .5;
  float wob = (n3(q * 5.) - .5) * .12;
  if (uPaint.x < 1.5) { vec3 k = q * 3.1, c = floor(k); m = 1. - smoothstep(.24, .3, length(fract(k) - .5) + wob); }
  else if (uPaint.x < 2.5) m = smoothstep(.02, .1, sin(vBind.y * 13. + wob * 8.) - .15);
  else if (uPaint.x < 3.5) m = smoothstep(.0, .12, sin(an * 2. + vBind.y * 9. + wob * 6.) - .25);
  else if (uPaint.x < 4.5) m = 1. - smoothstep(.0, .05, hh - .26 - .13 * abs(sin(an * 4.)) - .08 * sin(an * 9.) * .5 - wob * .4);
  else if (uPaint.x < 5.5) { float a = atan(f2.y, f2.x), r = length(f2) / (.62 + .38 * cos(a * 5. + 1.57)); m = 1. - smoothstep(.27, .32, r); }
  else if (uPaint.x < 6.5) { vec2 s = vec2(an * 3.82, vBind.y * 5.4); s.x += mod(floor(s.y), 2.) * .5; vec2 f = fract(s) - vec2(.5, 1.); float r = length(f); m = smoothstep(.34, .4, r) * (1. - smoothstep(.5, .56, r)); }
  else if (uPaint.x < 7.5) m = smoothstep(.46, .54, fract((floor(an * 2.546 + wob) + floor(vBind.y * 4.4 + wob)) * .5) + .25);
  else if (uPaint.x < 8.5) m = (1. - smoothstep(.3, .34, length(f2))) * smoothstep(.24, .28, length(f2 - vec2(.14, .08)));
  else if (uPaint.x < 9.5) m = smoothstep(.1, .2, sin(atan(vBind.x, vBind.y - uTall * .5) * 12. + wob * 5.)) * smoothstep(.12, .18, length(vec2(vBind.x, vBind.y - uTall * .5)));
  else if (uPaint.x < 10.5) { // plaits: three ropes to a band, and whichever is nearest you is the one on top
    float y = (fract(vBind.y * 1.9) - .5) / 1.9, top = -9.; for (int i = 0; i < 3; i++) { float p = an * 5. + float(i) * 2.0944, d = abs(y - .125 * sin(p)), z = cos(p * 2.) ; if (d < .062 && z > top) { top = z; m = 1. - smoothstep(.05, .062, d); float ply = .8 + .28 * smoothstep(-.2, .5, sin(p * 7. + d * 60.)); dye = (i == 0 ? uTint : i == 1 ? mix(uTint, vec3(1., .96, .86), .68) : uTint * .42) * ply * (1. - smoothstep(.03, .062, d) * .45); } }
  }
  else { // glowworms: strings of little lights that wander off around the body and wander home again
    float r0 = floor(vBind.y * 2.7), u = an * .4775 + h31(vec3(r0, 3., 1.)) * 5. + .42 * sin(uTime * .22 + r0 * 2.1), c = floor(u), x = (fract(u) - .5) * .9, y = (fract(vBind.y * 2.7) - .5) / 2.7 - .035 * sin(x * 22. - uTime * 2.4 + r0), k = clamp(floor(x / .088 + .5), -3., 3.);
    float d = length(vec2(x - k * .088, y)), one = .55 + .45 * sin(uTime * 1.9 + k * .8 + r0 * 1.7); m = 1. - smoothstep(.07, .1, d); gWorm = (1. - smoothstep(.03, .044, d)) * (.5 + .9 * one) * step(.35, vTone.x + vTone.y); dye = uTint * mix(.95, .2, smoothstep(.03, .05, d));
  }
  m *= .9 * step(.35, vTone.x + vTone.y); coat = mix(coat, dye * (.82 + .2 * fur + .12 * mottle), m);
}
`;
const MARKS = `
vec3 shine = mix(uTint, vec3(1.), .2) * gWorm; float hy = vBind.y / uTall;
if (uMark1.x > .003) { // ember: a fine net of lit seams, each with a scorched edge
  float w = abs(n3(bp * vec3(3.3, 2.5, 3.3) + 40.) - .5), run = .5 + .5 * sin(uTime * 1.7 - vBind.y * 5. + n3(bp * 2.) * 7.);
  coat = mix(coat, coat * vec3(.36, .2, .15), smoothstep(.08, .014, w) * .85 * uMark1.x);
  shine += mix(vec3(1., .24, .02), vec3(1., .6, .14), run) * smoothstep(.021, .007, w) * (.5 + .9 * run * run) * uMark1.x;
}
if (uMark1.y > .003) { // frost: rime settled on whatever faces up, and a pale sparkle
  float rime = smoothstep(.36, .74, vBindN.y * .62 + (n3(bp * 9. + 3.) - .5) * 1.15 + smoothstep(.45, .92, hy) * .34);
  vec3 k = bp * 24., c = floor(k); float tw = step(.86, h31(c)) * smoothstep(.42, .1, length(fract(k) - .5)) * pow(max(0., sin(uTime * 1.8 + h31(c + 7.) * 44.)), 4.);
  coat = mix(coat, coat * vec3(.8, .95, 1.12), .55 * uMark1.y); coat = mix(coat, vec3(.84, .94, 1.) * (.84 + .22 * n3(bp * 22.)), rime * .86 * uMark1.y);
  shine += vec3(.6, .85, 1.) * (tw * (.5 + rime) + rime * .07) * uMark1.y;
}
if (uMark1.z > .003) { // tide: darker and wet, with a thin web of light rippling over it
  vec3 k = bp * 3.4 + vec3(uTime * .15, -uTime * .28, 0.); k += (n3(bp * 2.2 + uTime * .2) - .5) * 1.1; float a1 = 1. - abs(n3(k) * 2. - 1.), a2 = 1. - abs(n3(k.zxy * 1.2 + vec3(0., uTime * .2, 9.)) * 2. - 1.);
  coat = mix(coat, coat * vec3(.5, .78, .86), uMark1.z * .8);
  shine += vec3(.32, .92, .88) * (smoothstep(.8, 1., a1) * .34 + smoothstep(.82, 1., a2) * .22) * (.35 + .65 * a1 * a2) * uMark1.z;
}
if (uMark2.x > .003) { // glass: amber facets over the crown and shoulders, each catching the light in its own turn
  vec3 k = bp * 5.2, b = floor(k - .5), id = b; float d1 = 9., d2 = 9.;
  for (int i = 0; i < 8; i++) { vec3 c = b + vec3(i & 1, (i >> 1) & 1, i >> 2), q = k - c - .5 - (vec3(h31(c), h31(c + 3.1), h31(c + 7.7)) - .5) * .8; float d = dot(q, q); if (d < d1) { d2 = d1; d1 = d; id = c; } else if (d < d2) d2 = d; }
  float f = h31(id + 1.3), on = smoothstep(.56, .84, hy + (f - .5) * .3 + vBindN.y * .08), seam2 = smoothstep(.1, .02, sqrt(d2) - sqrt(d1));
  float turn = pow(max(0., dot(normalize(normal + (vec3(f, h31(id + 4.), h31(id + 9.)) - .5) * 1.1), normalize(vec3(.25, .5, .83)))), 18.);
  coat = mix(coat, mix(coat * vec3(1.05, .8, .5), vec3(1., .43, .05), .6) * (.62 + .6 * f) * (1. - .55 * seam2), on * .88 * uMark2.x);
  shine += (vec3(1., .72, .3) + .45 * cos(6.283 * (f + normal.x * .6 + vec3(0., .33, .67)))) * turn * (.12 + .8 * on) * .75 * uMark2.x;
}
if (uMark2.y > .003) { // gloam: a dusk sky with bigger and smaller stars, each in a soft ring of light
  vec3 k = bp * 5.6, c = floor(k), o = (vec3(h31(c), h31(c + 3.1), h31(c + 7.7)) - .5) * .4; float d = length(fract(k) - .5 - o), rad = .14 + .17 * h31(c + 5.), on = step(.3, h31(c + 11.));
  coat = mix(coat, coat * vec3(.42, .42, .78) + vec3(.012, .008, .05), .72 * uMark2.y);
  shine += mix(vec3(.3, 1., .78), vec3(.72, .56, 1.), step(.55, h31(c + 13.))) * on * (smoothstep(rad, rad * .5, d) * (.95 + .35 * sin(uTime * 1.3 + h31(c) * 30.)) + smoothstep(rad * 2.1, rad * .6, d) * .28) * uMark2.y;
}
if (uMark2.z > .003) { // dawn: sunrise down its back and over whatever faces up
  float back = smoothstep(.86, -.3, vBindN.z - vBindN.y * .55 + (n3(bp * 3.) - .5) * .35) * (1. - vTone.y * .6), lum = dot(coat, vec3(.3, .55, .15));
  vec3 sky = mix(vec3(.5, .3, .82), vec3(1., .3, .46), smoothstep(.12, .42, hy)); sky = mix(sky, vec3(1., .5, .2), smoothstep(.42, .7, hy)); sky = mix(sky, vec3(1., .8, .32), smoothstep(.7, .98, hy));
  coat = mix(coat, sky * (.16 + lum * 1.15), back * .9 * uMark2.z); shine += sky * back * .1 * uMark2.z;
}
diffuseColor.rgb = coat;`;

// The living skin used by the creature and the hand. uGood and uEvil run 0..1 and bring out soft
// dapples and a warm rim, or dark hide split by glowing cracks. `marks` adds the island markings; `grafted` is for
// bodies that went through graft(): horn color, lit places, dapples that glow and a lit seam down the belly.
export function coatMaterial(opts = {}) {
  const u = {
    uMain: { value: new THREE.Color('#999') },
    uBelly: { value: new THREE.Color('#ddd') },
    uAccent: { value: new THREE.Color('#777') },
    uGlow: { value: new THREE.Color('#fff') },
    uGood: { value: 0 },
    uEvil: { value: 0 },
    uTime: { value: 0 },
    uFlash: { value: 0 },
    uScale: { value: opts.scale ?? 1 },
  };
  if (opts.marks)
    Object.assign(u, {
      uPaint: { value: new THREE.Vector2() },
      uTint: { value: new THREE.Color('#fff') },
      uMark1: { value: new THREE.Vector3() },
      uMark2: { value: new THREE.Vector3() },
      uTall: { value: opts.tall ?? 2.5 },
    });
  if (opts.grafted)
    Object.assign(u, {
      uHorn: { value: new THREE.Color('#777') },
      uLit: { value: new THREE.Color('#fff') },
      uSeam: { value: opts.seam ?? 0 },
      uSpots: { value: opts.spots ?? 0 },
    });
  const m = new THREE.MeshStandardMaterial({ roughness: opts.roughness ?? 0.82, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aTone; varying vec3 vTone; varying vec3 vBind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTone = aTone; vBind = position;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vTone; varying vec3 vBind; uniform vec3 uMain, uBelly, uAccent, uGlow; uniform float uGood, uEvil, uTime, uFlash, uScale;${NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec3 bp = vBind * uScale;
vec3 coat = uMain * vTone.x + uBelly * vTone.y + uAccent * vTone.z;
float fur = n3(bp * vec3(16., 7., 16.)), mottle = n3(bp * 4.3 + 2.);
coat *= .8 + .26 * mottle + .16 * fur;
float dapple = smoothstep(.6, .7, n3(bp * 6.5 + 11.)) * vTone.x * uGood;
coat = mix(coat, uBelly * 1.06, dapple * .7);
float veil = 1. - abs(n3(bp * 2.6 + 9.) * 2. - 1.); veil = min(veil, 1. - abs(n3(bp * 3.7 + 21.) * 1.2 - .6) * .6);
float crack = smoothstep(.94, .99, veil) * uEvil;
coat *= 1. - .35 * uEvil * smoothstep(.75, .95, veil);
diffuseColor.rgb = coat;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
float rim = pow(1. - saturate(dot(normalize(vViewPosition), normal)), 2.6);
totalEmissiveRadiance += uGlow * crack * (1.5 + .5 * sin(uTime * 2.2 + vBind.y * 5.));
totalEmissiveRadiance += coat * rim * (.22 + .5 * uGood) + uGlow * rim * uEvil * .22 + uGlow * uFlash * .5;`,
      );
    if (opts.grafted) {
      s.vertexShader = s.vertexShader
        .replace('attribute vec3 aTone;', 'attribute vec3 aTone; attribute vec3 aFx; varying vec3 vFx;')
        .replace('vTone = aTone;', 'vTone = aTone; vFx = aFx;');
      s.fragmentShader = s.fragmentShader
        .replace(
          'varying vec3 vTone;',
          'varying vec3 vTone; varying vec3 vFx; uniform vec3 uHorn, uLit; uniform float uSeam, uSpots;',
        )
        .replace(
          '+ uAccent * vTone.z;',
          '+ uAccent * vTone.z + uHorn * max(0., 1. - vTone.x - vTone.y - vTone.z); coat = mix(coat, uHorn, vFx.z * uEvil);',
        )
        .replace(
          'coat = mix(coat, uBelly * 1.06, dapple * .7);',
          `if (uSpots > 0.) { // round lit spots instead of soft patches
  vec3 k = bp * 5.4, c = floor(k), o = (vec3(h31(c), h31(c + 3.1), h31(c + 7.7)) - .5) * .42; float r = .13 + .2 * h31(c + 5.);
  dapple = smoothstep(r, r * .62, length(fract(k) - .5 - o)) * step(.36, h31(c + 11.)) * smoothstep(.3, .8, vTone.x) * max(uGood, .34 * (1. - uEvil * 2.));
}
coat = mix(coat, uBelly * 1.06, dapple * .7);`,
        )
        .replace(
          'totalEmissiveRadiance += coat * rim',
          `float seam = smoothstep(.05, .012, abs(vBind.x + (n3(bp * 9.) - .5) * .05)) * smoothstep(.45, .9, vTone.y) * smoothstep(uSeam, uSeam - .14, vBind.y);
totalEmissiveRadiance += uLit * (vFx.x + seam * (1.1 + .3 * sin(uTime * 1.4))) + uGlow * (vFx.y * uEvil * (.12 + 1.5 * smoothstep(.42, .74, n3(bp * vec3(7., 5., 7.) + vec3(0., uTime * .12, 0.)))) + dapple * uSpots);
totalEmissiveRadiance += coat * rim`,
        );
    }
    if (opts.marks) {
      s.vertexShader = s.vertexShader
        .replace('varying vec3 vBind;', 'varying vec3 vBind; varying vec3 vBindN;')
        .replace('vBind = position;', 'vBind = position; vBindN = normal;');
      s.fragmentShader = s.fragmentShader
        .replace(
          'varying vec3 vBind;',
          'varying vec3 vBind; varying vec3 vBindN; uniform vec3 uMark1, uMark2, uTint; uniform vec2 uPaint; uniform float uTall;',
        )
        .replace(/float crack = smoothstep/, `${PAINT}\nfloat crack = smoothstep`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${MARKS}`)
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .24, uMark1.z);',
        )
        .replace('float rim = pow', 'totalEmissiveRadiance += shine;\nfloat rim = pow');
    }
  };
  m.customProgramCacheKey = () => `coat${opts.marks ? 'M' : ''}${opts.grafted ? 'G' : ''}`; // three would otherwise mix the kinds up
  m.userData.u = u;
  return m;
}
