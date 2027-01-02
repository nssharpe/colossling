// Sparks, smoke, rain and splashes. Two pools: glowing (added light) and solid (smoke, dust, drops).
import * as THREE from 'three';

class Pool {
  constructor(max, additive) {
    this.max = max;
    this.n = 0;
    this.p = [];
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(max * 3), 3);
    this.col = new THREE.BufferAttribute(new Float32Array(max * 4), 4);
    this.siz = new THREE.BufferAttribute(new Float32Array(max * 2), 2);
    g.setAttribute('position', this.pos);
    g.setAttribute('aColor', this.col);
    g.setAttribute('aSize', this.siz);
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uPx: { value: 600 } },
      vertexShader:
        'attribute vec4 aColor; attribute vec2 aSize; varying vec4 vC; varying float vK; uniform float uPx; void main(){ vC=aColor; vK=aSize.y; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(aSize.x*uPx/-m.z,1.,220.); }',
      fragmentShader: `varying vec4 vC; varying float vK; void main(){ vec2 p=gl_PointCoord*2.-1.; if(vK>.5) p.x*=9.; float d=length(p); float a=smoothstep(1.,${additive ? '0.' : '.55'},d)*vC.a; if(a<.01) discard; gl_FragColor=vec4(vC.rgb,a);\n#include <colorspace_fragment>\n}`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 4; // after the sea
  }
  add(o) {
    if (!this.frozen && this.p.length < this.max)
      this.p.push({ vx: 0, vy: 0, vz: 0, g: 0, drag: 0, size: 0.5, grow: 0, life: 1, a: 1, streak: 0, ...o, t: 0 });
  }
  update(dt) {
    let n = 0;
    for (const q of this.p) {
      q.t += dt;
      if (q.t >= q.life || (q.floor !== undefined && q.y < q.floor)) continue;
      const d = Math.exp(-q.drag * dt);
      q.vx *= d;
      q.vz *= d;
      q.vy = q.vy * d + q.g * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      q.size += q.grow * dt;
      const k = q.t / q.life,
        fade = Math.min(1, k * 8) * (1 - k * k);
      this.pos.setXYZ(n, q.x, q.y, q.z);
      if (q.to) {
        // to: the color it turns into. turn: how soon; 1 is over its whole life
        const m = Math.min(1, k * (q.turn || 2.2));
        this.col.setXYZW(
          n,
          q.c.r + (q.to.r - q.c.r) * m,
          q.c.g + (q.to.g - q.c.g) * m,
          q.c.b + (q.to.b - q.c.b) * m,
          q.a * fade,
        );
      } else this.col.setXYZW(n, q.c.r, q.c.g, q.c.b, q.a * fade);
      this.siz.setXY(n, q.size, q.streak);
      this.p[n++] = q;
    }
    this.p.length = n;
    this.points.geometry.setDrawRange(0, n);
    this.pos.needsUpdate = this.col.needsUpdate = this.siz.needsUpdate = true;
  }
}
const cols = {};
const C = (c) => (cols[c] ||= new THREE.Color(c));
const R = (a, b) => a + Math.random() * (b - a);
const DRIFT = {
  ash: { c: ['#5a4e52', '#8d7f7c', '#3d3438'], vx: 1.2, vy: -1.1, size: [0.12, 0.26], life: 5, a: 0.75 },
  snow: { c: ['#ffffff', '#eaf4ff'], vx: 1.6, vz: 0.6, vy: -2.4, size: [0.14, 0.3], life: 4.5, a: 0.9 },
  blizzard: { c: ['#ffffff', '#eef6ff'], vx: 19, vz: 5, vy: -4, size: [0.22, 0.5], life: 1.6, a: 0.9 },
  sandstorm: {
    c: ['#f0c88a', '#d9a260', '#ffe2b0'],
    vx: 23,
    vz: 4,
    vy: -0.6,
    size: [0.25, 0.8],
    life: 1.4,
    a: 0.55,
    low: 0.2,
  },
  spray: { c: ['#ffffff', '#d9fbff'], vx: 1.4, vy: 0.3, size: [0.08, 0.16], life: 3, a: 0.5 },
  dust: { c: ['#f6dcae', '#e0b87a'], vx: 3, vy: 0.1, size: [0.12, 0.3], life: 3, a: 0.45, low: 0.3 },
  spores: {
    c: ['#8ff0d8', '#c9a8ff', '#ffe27a'],
    vx: 0.4,
    vy: 0.35,
    size: [0.16, 0.38],
    life: 5,
    a: 0.75,
    glow: true,
    low: 0.4,
  },
  motes: { c: ['#ffffff', '#d4d8e4'], vx: 0.1, vy: 0.08, size: [0.12, 0.26], life: 6, a: 0.5 },
  fireflies: {
    c: ['#e6ff7a', '#fff08a', '#b8ff8a'],
    vx: 0.25,
    vz: 0.12,
    vy: 0.14,
    size: [0.16, 0.3],
    life: 5,
    a: 0.95,
    glow: true,
    low: 0.3,
  },
  leaves: { c: ['#ffd873', '#8fc069'], vx: 1.5, vy: -0.8, size: [0.14, 0.24], life: 5, a: 0.8 },
};

export class Particles {
  constructor(scene) {
    this.glow = new Pool(1400, true);
    this.solid = new Pool(1600, false);
    scene.add(this.solid.points, this.glow.points);
  }
  // While the game is paused nothing new appears, or it would all go off at once afterwards.
  frozen(on) {
    this.glow.frozen = this.solid.frozen = on;
  }
  clear() {
    this.glow.p.length = this.solid.p.length = 0;
  }
  update(dt, px) {
    this.glow.mat.uniforms.uPx.value = this.solid.mat.uniforms.uPx.value = px;
    this.glow.update(dt);
    this.solid.update(dt);
  }
  burst(pool, n, x, y, z, colors, o = {}) {
    const { speed = 4, up = 3, spread = 0.4, size = [0.3, 0.7], life = [0.5, 1.1], ...rest } = o;
    for (let i = 0; i < n; i++) {
      const a = R(0, 6.283),
        s = R(0.2, 1) * speed;
      this[pool].add({
        x: x + R(-spread, spread),
        y: y + R(0, spread),
        z: z + R(-spread, spread),
        vx: Math.cos(a) * s,
        vz: Math.sin(a) * s,
        vy: R(0.3, 1) * up,
        size: R(...size),
        life: R(...life),
        c: C(colors[i % colors.length]),
        ...rest,
      });
    }
  }
  // A ring on the ground, spreading outward.
  circle(x, y, z, r, n, colors, { out = 0, pool = 'glow', size = 0.6, life = 1, ...o } = {}) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283,
        k = R(0.8, 1.2);
      this[pool].add({
        x: x + Math.cos(a) * r,
        y,
        z: z + Math.sin(a) * r,
        vx: Math.cos(a) * out * k,
        vz: Math.sin(a) * out * k,
        size: size * k,
        life: life * k,
        c: C(colors[i % colors.length]),
        ...o,
      });
    }
  }
  // What hangs in the air on each island. `n` a frame, around wherever you're looking.
  drift(kind, f, dist, n, wind = 1) {
    const D = DRIFT[kind];
    if (!D) return;
    const r = Math.min(70, 16 + dist * 0.75);
    n = Math.floor(n + Math.random());
    for (let i = 0; i < n; i++)
      this[D.glow ? 'glow' : 'solid'].add({
        x: f.x + R(-r, r) - D.vx * wind * 0.8,
        y: f.y + R(D.low ?? 2, Math.min(30, 8 + dist * 0.4)),
        z: f.z + R(-r, r),
        vx: D.vx * wind * R(0.6, 1.3),
        vz: (D.vz || 0) * wind * R(0.6, 1.3),
        vy: D.vy * R(0.6, 1.4),
        size: R(...D.size) * (1 + dist * 0.012),
        life: D.life,
        c: C(D.c[Math.floor(R(0, D.c.length))]),
        a: D.a,
      });
  }
  flame(x, y, z, s = 1) {
    this.glow.add({
      x: x + R(-0.4, 0.4) * s,
      y,
      z: z + R(-0.4, 0.4) * s,
      vy: R(1.5, 3.2) * s,
      vx: R(-0.3, 0.3),
      size: R(0.5, 1.0) * s,
      grow: -0.6 * s,
      life: R(0.35, 0.8),
      c: C(['#ff7a1f', '#ffb13d', '#ff4a12'][Math.floor(R(0, 3))]),
      a: 0.8,
    });
    if (Math.random() < 0.25)
      this.solid.add({
        x,
        y: y + s,
        z,
        vy: 2.4,
        vx: R(-0.4, 0.8),
        size: 0.7 * s,
        grow: 1.1,
        life: 1.9,
        c: C('#4a4348'),
        a: 0.35,
      });
  }
  rain(x, z, r, top, ground) {
    for (let i = 0; i < 5; i++) {
      const a = R(0, 6.283),
        d = Math.sqrt(Math.random()) * r,
        px = x + Math.cos(a) * d,
        pz = z + Math.sin(a) * d;
      this.solid.add({
        x: px,
        y: top - R(0, 1),
        z: pz,
        vy: -19,
        size: 0.55,
        life: 1.6,
        streak: 1,
        c: C('#a9dcff'),
        a: 0.75,
        floor: ground(px, pz),
      });
    }
  }
  play(e) {
    const { kind, x, y, z } = e;
    switch (kind) {
      case 'splash':
        this.burst('solid', 26, x, 0.2, z, ['#e9fbff', '#a7dfe8'], { up: 8, g: -18, size: [0.2, 0.5] });
        break;
      case 'dust': {
        const k = Math.min(1, (e.hit || 0) / 45), // the harder it lands, the farther it flies
          put = e.hit < 5; // only put down
        this.burst('solid', e.big ? 40 : put ? 6 : 14 + Math.round(22 * k), x, y + 0.3, z, ['#d8c7a6', '#b8a68a'], {
          speed: e.big ? 8 : put ? 2 : 3.5 + 6 * k,
          up: e.big ? 5 : put ? 0.8 : 2 + 3.5 * k,
          drag: 2,
          grow: 1.4,
          size: [0.4, 1.1],
          life: [0.6, 1.5],
          a: 0.6,
        });
        if (k > 0.35)
          this.burst('solid', Math.round(16 * k), x, y + 0.3, z, ['#7a6a5a', '#a08d78'], {
            speed: 7,
            up: 10,
            g: -24,
            size: [0.14, 0.36],
            life: [0.5, 1],
          });
        break;
      }
      // Two big creatures meeting, as a star between them.
      case 'clash': {
        const s = 0.8 + 0.7 * e.k;
        for (const [size, c, life] of [
          [3.2 * s, '#ffe9a8', 0.18],
          [1.8 * s, '#ffffff', 0.14],
        ])
          this.solid.add({ x, y, z, size, grow: 7, life, c: C(c), a: 0.92 });
        this.burst('solid', 12 + Math.round(14 * e.k), x, y, z, ['#ffffff', '#ffe27a', '#ffb13d'], {
          speed: 15 * s,
          up: 9,
          drag: 3.2,
          size: [0.25, 0.6],
          life: [0.22, 0.5],
        });
        this.circle(x, y, z, 0.6, 20, ['#fff3c8'], { out: 15 * s, drag: 3, size: 0.5, life: 0.35, pool: 'solid' });
        break;
      }
      case 'crumbs':
        this.burst('solid', 12, x, y, z, ['#e9b13c', '#8fb34a', '#f3e4cf'], { up: 3, g: -14, size: [0.12, 0.24] });
        break;
      case 'nibble':
        this.burst('solid', 5, x, y + 1.2, z, ['#ffd97a', '#c3dc7c'], { speed: 1, up: 2, g: -7, size: [0.1, 0.2] });
        break;
      case 'gotFood':
      case 'gotWood':
      case 'built':
        this.burst('glow', 26, x, y + 1.5, z, kind === 'gotWood' ? ['#ffcf8a', '#c98f52'] : ['#ffe27a', '#b9ff8a'], {
          speed: 3,
          up: 5,
          g: -4,
          size: [0.3, 0.7],
        });
        break;
      case 'mend':
        this.burst('glow', 90, x, y + 0.2, z, ['#8dffa8', '#d5ffd0', '#fff3b0'], {
          speed: e.big ? 15 : 9,
          up: 5,
          drag: 1.6,
          size: [0.4, 1],
          life: [0.9, 2],
        });
        break;
      case 'grove':
        this.burst('glow', 60, x, y + 0.2, z, ['#c7f075', '#ffd873', '#ff9d7a'], {
          speed: 7,
          up: 6,
          drag: 1.4,
          g: -3,
          size: [0.3, 0.8],
          life: [0.8, 1.7],
        });
        break;
      case 'explode':
        this.burst('glow', 70, x, y + 0.4, z, ['#ff7a1f', '#ffd25e', '#ff3b10'], {
          speed: 13,
          up: 10,
          drag: 2.2,
          size: [0.8, 2.2],
          life: [0.35, 0.9],
        });
        this.burst('solid', 26, x, y + 0.6, z, ['#4a4348', '#6b5f60'], {
          speed: 6,
          up: 6,
          drag: 1.5,
          grow: 2.2,
          size: [0.9, 1.8],
          life: [1, 2.2],
          a: 0.55,
        });
        break;
      case 'bolt':
        this.burst('glow', 60, x, y + 0.3, z, ['#ffffff', '#c3b3ff', '#8fb8ff'], {
          speed: 14,
          up: 8,
          drag: 2.4,
          size: [0.4, 1.3],
          life: [0.25, 0.8],
        });
        break;
      case 'ghost':
        this.burst('glow', 16, x, y + 0.8, z, ['#cfe8ff', '#ffffff'], {
          speed: 0.8,
          up: 3.2,
          size: [0.4, 0.9],
          life: [1.2, 2.2],
        });
        break;
      case 'hatch':
        this.burst('glow', 120, x, y + 1.5, z, ['#ffe27a', '#ffffff', '#ff9d7a', '#8fe3d6'], {
          speed: 9,
          up: 10,
          g: -5,
          drag: 0.8,
          size: [0.4, 1.2],
          life: [0.9, 2.2],
        });
        this.burst('solid', 24, x, y + 1.2, z, ['#fff6e4', '#e8d8be'], {
          speed: 7,
          up: 8,
          g: -16,
          size: [0.25, 0.5],
          life: [0.8, 1.5],
        });
        break;
      case 'party':
        this.burst(
          'solid',
          70,
          x,
          y,
          z,
          e.dark
            ? ['#8e1f2f', '#ff6a2b', '#3a2330', '#ffb13d']
            : ['#ff5d73', '#ffb92e', '#2fb894', '#4d86f7', '#a45cf0'],
          { speed: 9, up: 7, g: -5, drag: 1.1, size: [0.28, 0.6], life: [1.4, 3] },
        );
        this.burst('glow', 24, x, y, z, ['#ffe27a', '#ffffff'], {
          speed: 7,
          up: 6,
          g: -4,
          drag: 1,
          size: [0.3, 0.8],
          life: [0.5, 1.2],
        });
        break;
      case 'hearts':
        this.burst('glow', e.big ? 26 : 5, x, y, z, ['#ff8fb0', '#ffc6d6'], {
          spread: e.big ? 3 : 0.4,
          speed: 1.2,
          up: 2.4,
          size: [0.35, 0.6],
          life: [0.8, 1.4],
        });
        break;
      case 'cross':
        this.burst('solid', 6, x, y, z, ['#6a5d8c', '#3f3757'], {
          speed: 1.6,
          up: 2,
          size: [0.25, 0.45],
          life: [0.5, 0.9],
        });
        break;
      case 'ward':
        this.circle(x, y + 0.4, z, 11.5, 60, ['#8fe3ff', '#ffffff'], { vy: 3, size: 0.7, life: 1.2 });
        break;
      case 'gust': {
        const a = e.a || 0;
        for (let i = 0; i < 46; i++) {
          const o = R(-7, 7),
            b = R(-9, 2);
          this.solid.add({
            x: x + Math.cos(a) * o + Math.sin(a) * b,
            y: y + R(0.5, 5),
            z: z - Math.sin(a) * o + Math.cos(a) * b,
            vx: Math.sin(a) * R(14, 24),
            vz: Math.cos(a) * R(14, 24),
            vy: R(0, 2),
            size: R(0.25, 0.6),
            life: R(0.5, 1.1),
            c: C(i % 3 ? '#eef6f2' : '#cfe0b0'),
            a: 0.6,
          });
        }
        break;
      }
      case 'lantern':
        this.burst('glow', 50, x, y + 8, z, ['#ffe27a', '#fff6d0', '#ffb45e'], {
          speed: 6,
          up: 3,
          drag: 1.4,
          size: [0.4, 1.1],
          life: [0.8, 1.8],
        });
        break;
      case 'frost':
        this.circle(x, y + 0.5, z, 4, 40, ['#d6f4ff', '#ffffff'], { out: 7, vy: 2, drag: 2, size: 0.6, life: 1.4 });
        this.burst('solid', 30, x, y + 1, z, ['#ffffff', '#cfeaf6'], {
          speed: 7,
          up: 5,
          g: -6,
          drag: 1,
          size: [0.15, 0.4],
          life: [0.8, 1.6],
        });
        break;
      case 'bubble':
      case 'pop':
        this.burst('glow', kind === 'pop' ? 8 : 34, x, y + 0.6, z, ['#bff4ff', '#ffd6f4', '#ffffff'], {
          speed: kind === 'pop' ? 2.4 : 5,
          up: 4,
          drag: 1.4,
          size: [0.2, 0.7],
          life: [0.5, 1.5],
        });
        break;
      case 'slumber':
        this.circle(x, y + 1, z, 5, 34, ['#b9a8ff', '#dfe4ff'], { out: 1.5, vy: 1.4, drag: 0.6, size: 0.7, life: 2.4 });
        break;
      case 'mighty':
        this.circle(x, y + 0.4, z, 3, 50, ['#ffc857', '#ff8a4a', '#fff2b8'], {
          out: 3,
          vy: 12,
          drag: 1.2,
          size: 0.9,
          life: 1.4,
        });
        break;
      case 'quake':
      case 'slam': {
        const s = kind === 'slam';
        this.circle(x, y + 0.3, z, 2, 54, ['#b8a68a', '#8d8274'], {
          pool: 'solid',
          out: s ? 13 : 16,
          vy: 3,
          drag: 1.6,
          grow: 2,
          size: 0.9,
          life: 1.2,
          a: 0.6,
        });
        this.burst('solid', 26, x, y + 0.4, z, ['#7a6a5a', '#a08d78'], {
          speed: 8,
          up: 12,
          g: -22,
          size: [0.2, 0.55],
          life: [0.8, 1.5],
        });
        break;
      }
      case 'flock':
        this.burst('solid', 22, x, y + 9, z, ['#ffffff', '#ffe3c4', '#bfe0ff'], {
          speed: 5,
          up: 2,
          g: -1.6,
          drag: 1,
          size: [0.2, 0.4],
          life: [1.6, 3],
        });
        break;
      case 'echo':
        for (const r of [2, 5, 8])
          this.circle(x, y + 0.6, z, r, 18 + r * 3, ['#c9b6ff', '#8ff0ff'], {
            out: 2,
            vy: 1,
            size: 0.6,
            life: 1 + r * 0.14,
          });
        break;
      case 'dawn':
        this.circle(x, y + 0.5, z, 6, 80, ['#ffd27a', '#ff9d7a', '#fff6d0'], {
          out: 12,
          vy: 7,
          drag: 0.8,
          size: 1.3,
          life: 2.4,
        });
        break;
      case 'skyfall':
        this.circle(x, y + 20, z, 9, 40, ['#ffffff', '#bfe0ff', '#ffe9a0'], { vy: -3, size: 0.8, life: 1.6 });
        this.circle(x, y + 0.5, z, 10, 54, ['#ffffff', '#bfe0ff', '#ffe9a0'], {
          out: -2,
          vy: 1.6,
          size: 0.7,
          life: 2.2,
        });
        break; // the ring shows where they'll land, seconds before they do
      case 'steam':
        this.burst('solid', 16, x, y + 0.6, z, ['#ffffff', '#e4eef0'], {
          speed: 1.6,
          up: 5,
          drag: 1,
          grow: 1.6,
          size: [0.5, 1],
          life: [0.9, 1.8],
          a: 0.5,
        });
        break;
      case 'poof':
        this.burst('solid', 14, x, y + 0.7, z, ['#ffffff', '#d9d0ea'], {
          speed: 3,
          up: 2.4,
          drag: 2.6,
          grow: 1.2,
          size: [0.4, 0.8],
          life: [0.4, 0.9],
          a: 0.7,
        });
        break;
      case 'ring':
        this.circle(x, y, z, 1.4, 22, ['#ffe27a', '#ffffff'], { out: 4, vy: 1.4, drag: 1.8, size: 0.6, life: 0.9 });
        break;
      case 'ringed': // one more ring for the creature, k times as big as a new one, in color c
        for (let i = 0; i < 3; i++)
          this.circle(x, y + i * 0.85 * e.k, z, (e.big ? 0.8 : 1.15) * e.k, 22, [e.c, '#ffffff'], {
            out: (e.big ? 3.6 : 1.8) * e.k,
            vy: 1.2,
            drag: 1.8,
            size: 0.3 + 0.13 * e.k,
            life: 1.1,
          });
        if (e.big)
          this.burst('glow', 60, x, y + 1.2 * e.k, z, [e.c, '#ffffff', e.c], {
            speed: 3 + 1.6 * e.k,
            up: 4,
            drag: 1.5,
            size: [0.3, 0.5 + 0.12 * e.k],
            life: [0.9, 2.2],
          });
        break;
      case 'shell':
        this.burst('glow', 60, x, y + 0.6, z, ['#ffb8d0', '#fff2b8', '#8ff0ff'], {
          speed: 4,
          up: 8,
          g: -4,
          drag: 0.8,
          size: [0.3, 0.9],
          life: [1, 2.4],
        });
        break;
      case 'titanHit':
        this.burst('glow', 34, x, y, z, ['#ffffff', '#ffb13d', '#ff6a4a'], {
          speed: 13,
          up: 7,
          drag: 2.4,
          spread: 1.6,
          size: [0.5, 1.4],
          life: [0.25, 0.7],
        });
        break;
      case 'shards':
        this.burst('glow', 40, x, y + 1, z, ['#ffe0a0', '#ffc3e0', '#b8f0ff'], {
          speed: 10,
          up: 9,
          g: -16,
          size: [0.2, 0.6],
          life: [0.7, 1.4],
        });
        break;
      case 'spark':
        this.burst('glow', 2, x, y, z, [e.color || '#ffe9a0'], {
          speed: 0.6,
          up: 0.8,
          spread: 0.25,
          size: [0.2, 0.45],
          life: [0.4, 0.9],
        });
        break;
    }
  }
}
