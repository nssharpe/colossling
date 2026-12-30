// Takes a picture of a creature: for the save slots, and for the ending's "then and now".
// It borrows a corner of the game's own canvas for a moment; the next frame paints over it.
import * as THREE from 'three';
import { CreatureView } from './creatureView.js';
import { clamp } from '../util.js';

const kept = new Map(), port = new THREE.Vector4();
let set = null;
function studio() {
  if (set) return set;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 200), sun = new THREE.DirectionalLight('#fff0d0', 2.7), rim = new THREE.DirectionalLight('#bfe4ff', 1.4);
  sun.position.set(4, 7, 8); rim.position.set(-5, 4, -6); scene.add(new THREE.HemisphereLight('#e4f3ff', '#a08c6c', 1.6), sun, rim); scene.background = new THREE.Color();
  return (set = { scene, cam });
}

// c: { species, align, size, fat, str }. close: head and shoulders. room: the size the picture must fit,
// so that two pictures can share one scale.
export function portrait(renderer, c, { px = 160, close = false, room = c.size } = {}) {
  const key = [c.species, c.align.toFixed(1), (c.size / room).toFixed(1), (c.fat || 0).toFixed(1), px, close].join();
  if (kept.has(key)) return kept.get(key);
  const { scene, cam } = studio(), v = new CreatureView(c.species), side = Math.min(px, innerWidth, innerHeight);
  v.a = c.align; v.group.rotation.y = 0.35; scene.add(v.group);
  const pose = { size: c.size / room, fat: c.fat ?? 0.25, str: c.str ?? 0.1, align: c.align, anim: 'idle', animT: 0, move: 0, sad: 0, glad: 0, energy: 1, hunger: 0.2 };
  for (let i = 0; i < 24; i++) v.update(pose, 1 / 20); v.blink = 2; for (let i = 0; i < 8; i++) v.update(pose, 1 / 20);
  scene.background.set('#a9d5cf').lerp(new THREE.Color(c.align > 0 ? '#ffe2ae' : '#4a3150'), clamp(Math.abs(c.align)));
  if (close) { cam.position.set(0, 2.25, 5.1); cam.lookAt(0, 2.12, 0); } else { cam.position.set(0, 2.1, 9.4); cam.lookAt(0, 1.62, 0); }
  cam.updateMatrixWorld();
  const pr = renderer.getPixelRatio(), el = renderer.domElement, out = document.createElement('canvas'); out.width = out.height = Math.round(side * pr);
  renderer.getViewport(port); renderer.setViewport(0, 0, side, side); renderer.setScissor(0, 0, side, side); renderer.setScissorTest(true);
  renderer.render(scene, cam);
  out.getContext('2d').drawImage(el, 0, el.height - out.height, out.width, out.height, 0, 0, out.width, out.height);
  renderer.setScissorTest(false); renderer.setViewport(port); v.dispose();
  const url = out.toDataURL('image/jpeg', 0.9); kept.set(key, url); return url;
}
