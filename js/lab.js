// lab.html?s=brambuck&anim=idle : the same creature at five alignments, side by side.
import * as THREE from 'three';
import { CreatureView } from './view/creatureView.js';
const q = new URLSearchParams(location.search), species = q.get('s') || 'brambuck', anim = q.get('anim') || 'idle';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); document.body.append(r.domElement);
r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#cfe3e0');
scene.add(new THREE.HemisphereLight('#dff1ff', '#8a7a5a', 1.6));
const sun = new THREE.DirectionalLight('#fff0d0', 2.6); sun.position.set(4, 8, 7); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 6, bottom: -4 }); sun.shadow.mapSize.set(2048, 2048); scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshStandardMaterial({ color: '#a8bf8a' })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const t0 = performance.now();
const aligns = q.get('a') ? q.get('a').split(',').map(Number) : [-1, -0.5, 0, 0.5, 1];
const views = aligns.map((a, i) => { const v = new CreatureView(species); v.group.position.x = (i - (aligns.length - 1) / 2) * 2.9; v.group.rotation.y = Number(q.get('turn') ?? 0.35); v.a = a; scene.add(v.group); return v; });
window.buildMs = performance.now() - t0;
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100), z = Number(q.get('z') || 0);
window.draw = (secs) => { for (let i = 0; i < secs * 30; i++) views.forEach((v, j) => v.update({ size: 1, fat: Number(q.get('fat') || 0.25), str: 0.2, align: aligns[j], anim, animT: (i / 30) % 3, move: anim === 'walk' ? 4 : 0, sad: anim === 'cower' ? 1 : 0, glad: 0, energy: 1, hunger: 0.3 }, 1 / 30)); size(); r.render(scene, cam); };
function size() { r.setSize(innerWidth, innerHeight, false); r.domElement.style.width = '100vw'; r.domElement.style.height = '100vh'; cam.aspect = innerWidth / innerHeight; const far = z || Math.max(8, aligns.length * 2.9 / (2 * Math.tan(Math.PI / 12) * cam.aspect) + 1); cam.position.set(0, 2.3, far); cam.lookAt(0, 1.45, 0); cam.updateProjectionMatrix(); }
if (q.get('hand')) {
  const { HandView } = await import('./view/handView.js');
  views.forEach((v) => { v.group.visible = false; });
  const modes = ['open', 'ready', 'grip', 'stroke', 'point'], hands = modes.flatMap((mode, i) => [0, -1, 1].map((a, j) => { const h = new HandView(); h.group.position.set((i - 2) * 1.9, 3.4 - j * 1.6, 0); h.group.rotation.y = Math.PI; h.group.rotation.order = 'YXZ'; h.a = a; scene.add(h.group); return { h, mode, a }; }));
  window.draw = (s) => { for (let i = 0; i < s * 30; i++) hands.forEach(({ h, mode, a }) => h.update(1 / 30, { align: a, mode, charge: null })); size(); cam.position.set(0, 7.5, 7.5); cam.lookAt(0, 1.7, 0); r.render(scene, cam); };
}
window.draw(2); window.ready = true;
