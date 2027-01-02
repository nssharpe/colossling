// The woolly ball and the old door. The rules are in sim/play.js.
import * as THREE from 'three';
import { merge } from './models.js';
import { at, ball, lathe, lump, flat } from './scenery.js';
import { paintPicture } from '../pictures.js';
import { damp, clamp } from '../util.js';

const WANT_PIC = {
  tree: 'tree',
  rock: 'rock',
  woollop: 'woollop',
  food: 'food',
  ball: 'ball',
  creature: 'foot',
  hand: 'hand',
  thump: 'thump',
  fire: 'fire',
  rain: 'rain',
  ward: 'ward',
  gust: 'gust',
  lantern: 'lantern',
  frost: 'frost',
  bubble: 'bubble',
  bounty: 'bounty',
  flock: 'flock',
  dawn: 'dawn',
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  ring = (r, t, n = 26) => new THREE.TorusGeometry(r, t, 8, n);

// Wound from fat strands of wool, with one loose end.
export function ballGeometry() {
  const cols = ['#f25f4c', '#ffb92e', '#22a890', '#fff1d6'],
    out = [[at(ball(18, 12), 0, 0, 0, 0.7), '#d94a3d', '#f0705c']];
  for (let i = 0; i < 12; i++)
    out.push([at(ring(0.695 - (i % 3) * 0.012, 0.062, 24), 0, 0, 0, 1, 1, 1, i * 0.83, i * 1.7, i * 0.4), cols[i % 4]]);
  out.push([at(ring(0.2, 0.045, 12), 0.1, 0.78, 0.1, 1, 1, 1, 0.8), cols[1]]);
  return merge(out);
}
// Two leaning posts, a lintel and a slab with a spiral on it.
function frameGeometry() {
  const S = (g, x, y, z, seed, a = '#9aa59f', b = '#d6dfd0', rz = 0) => [
      flat(at(lump(g, 0.07, seed), x, y, z, 1, 1, 1, 0, 0, rz)),
      a,
      b,
    ],
    out = [
      S(box(1.3, 5, 1.5), -2.25, 2.4, 0, 3, undefined, undefined, 0.045),
      S(box(1.3, 5, 1.5), 2.25, 2.4, 0, 5, undefined, undefined, -0.045),
      S(box(6.6, 1.15, 1.8), 0, 5.35, 0, 7, '#a7b1a9', '#dde5d5'),
      S(box(5.6, 0.5, 3), 0, 0.1, 0.5, 11, '#8e9a94', '#c2ccbf'),
    ];
  for (const [x, y, z, r] of [
    [-1.9, 5.95, 0.3, 0.55],
    [-0.6, 6.05, -0.2, 0.42],
    [1.7, 6, 0.1, 0.62],
    [2.7, 0.4, 0.9, 0.5],
    [-2.8, 0.4, 0.8, 0.42],
  ])
    out.push([at(lump(ball(9, 6), 0.2, x * 9 + 40), x, y, z, r, r * 0.45, r * 0.9), '#4f8a4a', '#8cc26a']);
  return merge(out);
}
const slabGeometry = () => merge([[flat(lump(box(3.3, 4.7, 0.7), 0.05, 9)), '#84908b', '#b4bfb5']]);
const stoneGeometry = () =>
  merge([
    [
      lump(
        lathe(
          [
            [1.75, -0.8],
            [1.62, 0.16],
            [1.42, 0.34],
            [0.001, 0.36],
          ],
          13,
        ),
        0.05,
        21,
      ),
      '#8f9a94',
      '#dfe5d6',
    ],
  ]);
// `willReadFrequently` keeps the drawing off the graphics card. Some cards tear small curves into blocks.
function face(fn, px = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const x = c.getContext('2d', { willReadFrequently: true });
  fn(x, px);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const spiral = () =>
  face((x, n) => {
    x.strokeStyle = '#fff';
    x.lineWidth = n * 0.055;
    x.lineCap = 'round';
    x.beginPath();
    for (let i = 0; i <= 120; i++) {
      const a = i * 0.13,
        r = n * (0.04 + 0.0031 * i);
      x[i ? 'lineTo' : 'moveTo'](n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r);
    }
    x.stroke();
  });

// What a village statue stands on: two worn steps and a block, with a few flowers left at its feet.
export function plinthGeometry() {
  const S = (g, y, seed, a, b) => [flat(at(lump(g, 0.05, seed), 0, y, 0)), a, b],
    out = [
      S(box(2.5, 0.4, 2.5), 0.05, 4, '#8b958f', '#bcc6ba'),
      S(box(1.95, 0.4, 1.95), 0.38, 6, '#97a19a', '#c9d2c5'),
      S(box(1.5, 0.75, 1.5), 0.9, 8, '#a3aca4', '#d8dfd1'),
    ];
  for (const [x, z, c] of [
    [-0.8, 1.05, '#ff8fb0'],
    [-0.55, 1.15, '#ffd35c'],
    [0.7, 1.1, '#fff1d6'],
    [0.95, 0.95, '#ff8fb0'],
  ])
    out.push([at(ball(7, 5), x, 0.36, z, 0.13, 0.1, 0.13), c]);
  return merge(out);
}
export const PLINTH = 1.26;
export class DoorView {
  constructor(w, mat) {
    const D = (this.D = w.s.spots.door),
      g = (this.group = new THREE.Group());
    this.w = w;
    const y = w.h(D.x, D.z) - 0.25;
    g.position.set(D.x, y, D.z);
    g.rotation.y = D.ry;
    this.up = D.open ? 1 : 0;
    this.lit = D.spots.map((p) => (p.lit ? 1 : 0));
    const add = (geo, m, p, r = 0) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(...p);
      if (r) o.rotation.x = r;
      o.castShadow = o.receiveShadow = true;
      g.add(o);
      return o;
    };
    add(frameGeometry(), mat, [0, 0, 0]);
    this.slab = add(slabGeometry(), mat, [0, 2.5, 0]);
    const glow = (map, color) =>
      new THREE.MeshBasicMaterial({
        map,
        color,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
    this.mark = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), glow(spiral(), '#3e4a49'));
    this.mark.position.set(0, 0.3, 0.49);
    this.slab.add(this.mark);
    this.light = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 4.6),
      new THREE.MeshBasicMaterial({
        color: '#ffe3a0',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.light.position.set(0, 2.5, -0.1);
    g.add(this.light);
    const base = stoneGeometry();
    this.stones = D.spots.map((p) => {
      const s = new THREE.Group(),
        b = new THREE.Mesh(base, mat),
        f = new THREE.Mesh(
          new THREE.PlaneGeometry(1.9, 1.9),
          glow(
            face((x, n) => {
              x.translate(n * 0.08, n * 0.08);
              paintPicture(x, WANT_PIC[p.want], n * 0.84, '#fff');
            }),
            '#33403f',
          ),
        );
      b.castShadow = b.receiveShadow = true;
      f.rotation.set(-Math.PI / 2, 0, 0);
      f.position.y = 0.42;
      s.add(b, f);
      const sx = w.h(p.x + 0.8, p.z) - w.h(p.x - 0.8, p.z),
        sz = w.h(p.x, p.z + 0.8) - w.h(p.x, p.z - 0.8);
      s.position.set(p.x, w.h(p.x, p.z) + 0.12, p.z);
      s.rotation.set(Math.atan(sz / 1.6), 0, -Math.atan(sx / 1.6));
      f.rotation.z = D.ry;
      return { s, f };
    });
    this.holder = new THREE.Group();
    this.holder.add(g, ...this.stones.map((o) => o.s));
  }
  update(dt, t, fx) {
    const D = this.D;
    this.up = damp(this.up, D.open ? 1 : 0, 0.9, dt);
    this.slab.position.y = 2.5 - this.up * 4.9;
    this.slab.visible = this.up < 0.985;
    if (D.open && this.up < 0.9) {
      this.slab.position.x = Math.sin(t * 40) * 0.03;
      if (Math.random() < 0.5)
        fx.play({
          kind: 'dust',
          x: D.x + (Math.random() - 0.5) * 3,
          y: this.group.position.y + 0.4,
          z: D.z + (Math.random() - 0.5) * 2,
        });
    }
    this.light.material.opacity = this.up * (0.5 + 0.08 * Math.sin(t * 1.7));
    const all = D.spots.filter((p) => p.lit).length / D.spots.length;
    this.mark.material.color.set('#3e4a49').lerp(HOT, all * (0.85 + 0.15 * Math.sin(t * 3)));
    this.stones.forEach(({ f }, i) => {
      const p = D.spots[i],
        k = (this.lit[i] = damp(this.lit[i], p.lit ? 1 : 0, 3, dt));
      f.material.color.set('#33403f').lerp(AMBER, clamp(k * (0.88 + 0.12 * Math.sin(t * 2.2 + i))));
      if (p.lit && !D.open && Math.random() < 0.05)
        fx.play({ kind: 'spark', x: p.x, y: this.w.h(p.x, p.z) + 0.7, z: p.z });
    });
  }
  dispose() {
    this.holder.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        if (o.material.map || o === this.light) {
          o.material.map?.dispose();
          o.material.dispose();
        }
      }
    });
    this.holder.removeFromParent();
  }
}
const AMBER = new THREE.Color('#e8720c').multiplyScalar(1.25),
  HOT = new THREE.Color('#ffe07a').multiplyScalar(1.5);
