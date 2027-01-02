// Takes a picture of a creature: for the save slots, and for the ending's "then and now".
// It draws them where nobody can see, so nothing flashes up in the game.
import * as THREE from 'three';
import { CreatureView, SPEC } from './creatureView.js';
import { clamp } from '../util.js';
import { kindsOf, stagesOf } from '../sim/rings.js';
import { treeGeometries } from './models.js';
import { treesFor } from './scenery.js';
import { DECOS, decoGeometry, spinGeometry } from './decos.js';
import { wildGeometry } from './wildlings.js';

const kept = new Map(),
  face = new THREE.Vector3();
const OWN = { kettleback: [5.6, 9.4, 1.45], drowsel: [5.7, 9.4, 1.55, 1.9], gloamhare: [5.7, 11.2, 1.85] }; // [close distance, whole distance, height, room for a hat] for shapes unlike the first three
let set = null;
function studio() {
  if (set) return set;
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(24, 1, 0.1, 200),
    sun = new THREE.DirectionalLight('#fff0d0', 2.7),
    rim = new THREE.DirectionalLight('#bfe4ff', 1.4);
  sun.position.set(4, 7, 8);
  rim.position.set(-5, 4, -6);
  scene.add(new THREE.HemisphereLight('#e4f3ff', '#a08c6c', 1.6), sun, rim);
  scene.background = new THREE.Color();
  return (set = { scene, cam });
}

// One model is kept between pictures. Making it, and getting the graphics card ready for it, is nearly all of the work.
let sitter = null;
function sit(species) {
  if (sitter?.species !== species) {
    if (sitter) {
      sitter.group.removeFromParent();
      sitter.dispose();
    }
    sitter = new CreatureView(species);
    sitter.still = true; // nothing grows while you look at it
  }
  studio().scene.add(sitter.group);
  return sitter;
}
// Gets that work out of the way quietly, so the first picture doesn't stop the game.
export function warmPortrait(renderer, species) {
  if (sitter?.species === species) return;
  const { scene, cam } = studio(),
    v = sit(species);
  v.update(
    {
      size: 1,
      fat: 0.2,
      str: 0.1,
      align: 0.5,
      anim: 'idle',
      animT: 0,
      move: 0,
      sad: 0,
      glad: 0,
      energy: 1,
      hunger: 0.2,
      wear: { head: 'sunhat', face: 'goggles' },
    },
    1 / 20,
  );
  scene.background.set('#a9d5cf');
  return renderer.compileAsync?.(scene, cam).catch(() => {});
}

let sheet = null;
function take(renderer, scene, cam, side) {
  const n = Math.round(side * renderer.getPixelRatio());
  if (sheet?.width !== n) {
    sheet?.dispose();
    sheet = new THREE.WebGLRenderTarget(n, n, {
      samples: 4,
      colorSpace: THREE.SRGBColorSpace,
      internalFormat: 'RGBA8',
    });
    // three.js gives pictures drawn off screen plainer colors, and would make every shader again to do it (seconds of frozen game).
    // This is how it marks the ones that should look just like the screen.
    sheet.isXRRenderTarget = true;
  }
  const bytes = new Uint8Array(n * n * 4),
    out = document.createElement('canvas'),
    x = out.getContext('2d');
  renderer.setRenderTarget(sheet);
  renderer.render(scene, cam);
  renderer.readRenderTargetPixels(sheet, 0, 0, n, n, bytes);
  renderer.setRenderTarget(null);
  out.width = out.height = n;
  const im = x.createImageData(n, n);
  for (let y = 0; y < n; y++) im.data.set(bytes.subarray((n - 1 - y) * n * 4, (n - y) * n * 4), y * n * 4); // it comes upside down
  x.putImageData(im, 0, 0);
  return out.toDataURL('image/jpeg', 0.9);
}

// c: { species, align, size, fat, str, wear, aspect }. close: head and shoulders. room: the size the picture must fit,
// so that two pictures can share one scale.
export function portrait(renderer, c, { px = 160, close = false, room = c.size, turn = 0.35 } = {}) {
  const key = [
    c.species,
    c.align.toFixed(1),
    (c.size / room).toFixed(1),
    (c.fat || 0).toFixed(1),
    px,
    close,
    turn,
    c.aspect || '',
    ...['head', 'face', 'neck', 'back', 'arms', 'legs'].map((s) => c.wear?.[s] || ''),
    c.paint ? c.paint.p + c.paint.c : '',
    kindsOf(c.rings),
  ].join();
  if (kept.has(key)) return kept.get(key);
  const { scene, cam } = studio(),
    v = sit(c.species),
    side = Math.min(px, innerWidth, innerHeight);
  v.a = c.align;
  v.group.rotation.y = turn;
  const pose = {
    size: c.size / room,
    fat: c.fat ?? 0.25,
    str: c.str ?? 0.1,
    align: c.align,
    anim: 'idle',
    animT: 0,
    move: 0,
    sad: 0,
    glad: 0,
    energy: 1,
    hunger: 0.2,
    wear: c.wear,
    aspect: c.aspect,
    paint: c.paint,
    rings: kindsOf(c.rings),
  };
  for (let i = 0; i < 24; i++) v.update(pose, 1 / 20);
  v.blink = 2;
  for (let i = 0; i < 8; i++) v.update(pose, 1 / 20);
  scene.background.set('#a9d5cf').lerp(new THREE.Color(c.align > 0 ? '#ffe2ae' : '#4a3150'), clamp(Math.abs(c.align)));
  if (close) {
    cam.position.set(0, 2.25, 5.1);
    cam.lookAt(0, 2.12, 0);
  } else {
    cam.position.set(0, 2.1, 9.4);
    cam.lookAt(0, 1.62, 0);
  }
  const own = OWN[c.species],
    R = stagesOf(c.rings),
    over = close
      ? 0
      : Math.max(
          c.wear?.back === 'kite' ? 1 : 0,
          R.b > 3 ? 2.6 : 0,
          R.all ? 1.4 : 0,
          R.w > 3 || R.t > 1 || R.h ? 0.7 : 0,
        ),
    tall = (c.wear?.head ? (close && own?.[3]) || 1 : 0) + over; // room for hats, kites and weather
  if (close && own) {
    const e = SPEC[c.species].eye,
      w = v.where.head;
    v.group.updateMatrixWorld(true);
    v.b.head.localToWorld(face.set(0, e[1] - w[1] - 0.1, e[2] - w[2]));
    cam.position.set(face.x * 0.7, face.y + 0.14, own[0]);
    cam.lookAt(face.x * 0.7, face.y, 0);
  } else if (own) {
    cam.position.set(0, own[2] + 0.48, own[1]);
    cam.lookAt(0, own[2], 0);
  }
  if (tall) {
    cam.position.y += 0.16 * tall;
    cam.position.z *= 1 + 0.12 * tall;
  }
  cam.updateMatrixWorld();
  const url = take(renderer, scene, cam, side);
  v.group.removeFromParent();
  kept.set(key, url);
  return url;
}

// A little picture of something from the Unmade Isle: { wild, deco or tree: which one, dark: only its outline }.
const stuff = new THREE.MeshLambertMaterial({ vertexColors: true }),
  shadowy = new THREE.MeshBasicMaterial({ color: '#16323a' }),
  sphere = new THREE.Sphere();
const shape = (o) =>
  o.wild
    ? wildGeometry(o.wild)
    : o.deco
      ? decoGeometry(o.deco)
      : (o.tree === 'home' ? treeGeometries() : treesFor(o.tree))[1];
export function snapshot(renderer, o, { px = 64 } = {}) {
  const key = ['thing', o.wild || o.deco || o.tree, o.dark ? 'dark' : '', px].join();
  if (kept.has(key)) return kept.get(key);
  const { scene, cam } = studio(),
    group = new THREE.Group(),
    g = shape(o),
    m = new THREE.Mesh(g, o.dark ? shadowy : stuff);
  group.add(m);
  const spin = o.deco && spinGeometry(o.deco);
  if (spin) {
    const q = new THREE.Mesh(spin, m.material);
    q.position.set(...DECOS[o.deco].spin.at);
    group.add(q);
  }
  group.rotation.y = 0.5;
  scene.add(group);
  new THREE.Box3().setFromObject(group).getBoundingSphere(sphere);
  scene.background.set(o.dark ? '#4f8592' : '#a9d5cf');
  const far = (sphere.radius / Math.sin((12 * Math.PI) / 180)) * (o.tree || o.deco ? 0.92 : 0.86);
  cam.position.set(sphere.center.x, sphere.center.y + far * 0.3, sphere.center.z + far * 0.95);
  cam.lookAt(sphere.center);
  cam.updateMatrixWorld();
  const url = take(renderer, scene, cam, Math.min(px, innerWidth, innerHeight));
  group.removeFromParent();
  kept.set(key, url);
  return url;
}
