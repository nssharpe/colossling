// What ties the picture together: one small tiling noise picture shared by the sea, the wind, the clouds and the ground,
// soft patches of shade and lamplight on the ground, and shadows that fade out instead of stopping at a line.
import * as THREE from 'three';
import { makeRng } from '../util.js';

const chunk = THREE.ShaderChunk.shadowmap_pars_fragment,
  at = chunk.indexOf('return mix( 1.0, shadow, shadowIntensity );');
if (at > 0 && !chunk.includes('edgeFade'))
  THREE.ShaderChunk.shadowmap_pars_fragment = chunk.replace(
    'return mix( 1.0, shadow, shadowIntensity );',
    'vec2 edgeFade = min( shadowCoord.xy, 1.0 - shadowCoord.xy ); return mix( 1.0, shadow, shadowIntensity * smoothstep( 0.0, 0.09, min( edgeFade.x, edgeFade.y ) ) );',
  );

// red: ripples. green and blue: which way they slope. alpha: broad, soft shapes for clouds and gusts.
let noise = null;
export function noiseTexture() {
  if (noise) return noise;
  const N = 256,
    d = new Uint8Array(N * N * 4),
    a = new Float32Array(N * N);
  const hash = (x, y, p, s) => {
    x = ((x % p) + p) % p;
    y = ((y % p) + p) % p;
    const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
    return h - Math.floor(h);
  };
  const val = (u, v, p, s) => {
    const x = u * p,
      y = v * p,
      i = Math.floor(x),
      j = Math.floor(y),
      f = x - i,
      g = y - j,
      fx = f * f * f * (f * (f * 6 - 15) + 10),
      fy = g * g * g * (g * (g * 6 - 15) + 10),
      l = (m, n, t) => m + (n - m) * t;
    return l(l(hash(i, j, p, s), hash(i + 1, j, p, s), fx), l(hash(i, j + 1, p, s), hash(i + 1, j + 1, p, s), fx), fy);
  };
  const fbm = (u, v, p, s) =>
    (val(u, v, p, s) +
      val(u, v, p * 2, s + 1) * 0.5 +
      val(u, v, p * 4, s + 2) * 0.25 +
      val(u, v, p * 8, s + 3) * 0.125) /
    1.875;
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      a[j * N + i] = fbm(i / N, j / N, 9, 3);
      d[(j * N + i) * 4 + 3] = fbm(i / N, j / N, 3, 11) * 255;
    }
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const g = (x, y) => a[((y + N) % N) * N + ((x + N) % N)],
        n = (j * N + i) * 4;
      d[n] = Math.max(0, Math.min(255, ((g(i, j) - 0.5) * 1.7 + 0.5) * 255));
      d[n + 1] = Math.max(0, Math.min(255, 127.5 + (g(i + 1, j) - g(i - 1, j)) * 1300));
      d[n + 2] = Math.max(0, Math.min(255, 127.5 + (g(i, j + 1) - g(i, j - 1)) * 1300));
    }
  noise = new THREE.DataTexture(d, N, N);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.magFilter = THREE.LinearFilter;
  noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps = true;
  noise.anisotropy = 4;
  noise.needsUpdate = true;
  return noise;
}

// A cloud, painted: a heap of soft puffs with a flat bottom, bright on top and bluish underneath.
export function cloudTexture(seed) {
  const W = 512,
    H = 256,
    cv = document.createElement('canvas'),
    r = makeRng(seed);
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d'),
    puffs = [];
  for (let i = 0; i < 46; i++) {
    const u = r() * 2 - 1,
      top = (1 - u * u) * (0.55 + 0.45 * Math.sin(u * 5 + seed)),
      v = r() * Math.max(0.12, top);
    puffs.push([W / 2 + u * 190, H * 0.74 - v * 118, (18 + r() * 34) * (1.15 - Math.abs(u) * 0.55), v]);
  }
  puffs
    .sort((a, b) => b[3] - a[3])
    .forEach(([x, y, R, v]) => {
      const q = g.createRadialGradient(x - R * 0.25, y - R * 0.35, R * 0.1, x, y, R),
        k = Math.round(214 + 41 * Math.min(1, v * 1.5)),
        c = `${k},${Math.min(255, k + 5)},255`;
      q.addColorStop(0, 'rgba(255,255,255,0.95)');
      q.addColorStop(0.55, `rgba(${c},0.72)`);
      q.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = q;
      g.beginPath();
      g.arc(x, y, R, 0, 7);
      g.fill();
    });
  g.globalCompositeOperation = 'source-atop';
  const s = g.createLinearGradient(0, H * 0.45, 0, H * 0.85);
  s.addColorStop(0, 'rgba(160,186,220,0)');
  s.addColorStop(1, 'rgba(150,176,214,0.75)');
  g.fillStyle = s;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-in';
  const f = g.createLinearGradient(0, H * 0.7, 0, H * 0.92);
  f.addColorStop(0, '#000');
  f.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = f;
  g.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Soft round patches lying on the ground, all drawn at once: shade where things stand and footprints, or lamplight.
export class Patches {
  constructor(parent, max, { light = false, color = '#ffffff', order = 0.5 } = {}) {
    const g = new THREE.CircleGeometry(1, 14);
    g.rotateX(-Math.PI / 2);
    this.max = max;
    this.n = 0;
    this.k = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    this.k.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aK', this.k);
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      uniforms: { uC: { value: new THREE.Color(color) } },
      ...(light
        ? { blending: THREE.AdditiveBlending }
        : {
            blending: THREE.CustomBlending,
            blendEquation: THREE.AddEquation,
            blendSrc: THREE.ZeroFactor,
            blendDst: THREE.SrcColorFactor,
          }),
      vertexShader:
        'attribute float aK; varying float vK; varying vec2 vP; void main(){ vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.); vP=position.xz; vK=aK*smoothstep(190.,70.,-m.z); gl_Position=projectionMatrix*m; }',
      fragmentShader: `varying float vK; varying vec2 vP; uniform vec3 uC; void main(){ float d=1.-min(1.,length(vP)); float a=d*d*(3.-2.*d)*vK; ${light ? 'gl_FragColor=vec4(uC*a,1.);' : 'gl_FragColor=vec4(mix(vec3(1.),uC,a),1.);'} }`,
    });
    this.m = new THREE.InstancedMesh(g, m, max);
    this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.m.frustumCulled = false;
    this.m.renderOrder = order;
    this.m.count = 0;
    parent.add(this.m);
    this.e = new THREE.Euler(0, 0, 0, 'YXZ');
    this.q = new THREE.Quaternion();
    this.p = new THREE.Vector3();
    this.s = new THREE.Vector3();
    this.M = new THREE.Matrix4();
    this.lie = new Map();
  }
  begin() {
    this.n = 0;
  }
  // Lies along the slope. Things that stay put (they have an id) only have their slope looked up once.
  add(w, x, z, r, k, { id, ry = 0, rz = r, lift = 0.07 } = {}) {
    if (this.n >= this.max || k <= 0.01) return;
    let l = id === undefined ? null : this.lie.get(id);
    if (!l || l.x !== x || l.z !== z) {
      const h = w.h(x, z);
      l = {
        x,
        z,
        y: h,
        a: Math.atan(w.h(x + 0.6, z) - w.h(x - 0.6, z)) * 0.83,
        b: -Math.atan(w.h(x, z + 0.6) - w.h(x, z - 0.6)) * 0.83,
      };
      if (id !== undefined) this.lie.set(id, l);
    }
    if (l.y < -0.4) return;
    this.e.set(l.b, 0, l.a);
    this.q.setFromEuler(this.e);
    if (ry) this.q.multiply(turn.setFromAxisAngle(UP, ry));
    this.M.compose(this.p.set(x, l.y + lift, z), this.q, this.s.set(r, 1, rz));
    this.m.setMatrixAt(this.n, this.M);
    this.k.setX(this.n++, k);
  }
  end() {
    this.m.count = this.n;
    this.m.visible = this.n > 0;
    this.m.instanceMatrix.needsUpdate = this.k.needsUpdate = true;
    if (this.lie.size > this.max * 3) this.lie.clear();
  }
}
const UP = new THREE.Vector3(0, 1, 0),
  turn = new THREE.Quaternion();
