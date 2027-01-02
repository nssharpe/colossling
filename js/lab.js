// lab.html?s=brambuck&anim=idle : the same creature at five alignments, side by side.
// a=-1,0,1 picks the columns. s, anim, turn, wear and aspect take several choices split by | and make a row for
// each mix: lab.html?s=drowsel|gloamhare&turn=0|1.57&a=-1,0,1&anim=dance&wear=head:sunhat,neck:scarf&aspect=ember
// cols=3 lays rows out side by side; secs=0.85 stops the clock there; ink=1 shows flat outlines; z, y and aim move the camera;
// rings=tttthh gives it rings, one letter each (t w b h s), and rings=t30 is thirty of one kind; give several split by | for a row each.
// portrait=1 shows what portrait.js makes; hand=1 shows the hand.
import * as THREE from 'three';
import { CreatureView } from './view/creatureView.js';
const q = new URLSearchParams(location.search),
  many = (k, d) => (q.get(k) ?? d).split('|'),
  num = (k, d) => Number(q.get(k) || d);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
document.body.append(r.domElement);
r.shadowMap.enabled = true;
r.toneMapping = THREE.ACESFilmicToneMapping;
r.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#cfe3e0');
scene.add(new THREE.HemisphereLight('#dff1ff', '#8a7a5a', 1.6));
const sun = new THREE.DirectionalLight('#fff0d0', 2.6);
sun.position.set(4, 8, 7);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 6, bottom: -4 });
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshStandardMaterial({ color: '#a8bf8a' }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
if (q.get('night')) {
  scene.background.set('#1b2440');
  scene.children[0].intensity = 0.5;
  sun.intensity = 0.35;
  sun.color.set('#9fb4ff');
}
const aligns = q.get('a') ? q.get('a').split(',').map(Number) : [-1, -0.5, 0, 0.5, 1];
const dress = (t) => (t ? Object.fromEntries(t.split(',').map((x) => x.split(':'))) : undefined);
const ringed = (t) => t.replace(/([a-z])(\d+)/g, (_, k, n) => k.repeat(n));
const rows = many('s', 'brambuck').flatMap((s) =>
  many('rings', '').flatMap((rings) =>
    many('anim', 'idle').flatMap((anim) =>
      many('wear', '').flatMap((wear) =>
        many('aspect', '').flatMap((aspect) =>
          many('turn', '0.35').map((turn) => ({
            s,
            anim,
            wear: dress(wear),
            aspect: aspect || undefined,
            turn: Number(turn),
            rings: ringed(rings),
          })),
        ),
      ),
    ),
  ),
);
const build = {},
  ink = q.get('ink') && new THREE.MeshBasicMaterial({ color: '#111' });
const t0 = performance.now();
for (const row of rows)
  row.views = aligns.map((a, i) => {
    const t = performance.now(),
      v = new CreatureView(row.s);
    build[row.s] ??= Math.round(performance.now() - t);
    v.group.position.x = (i - (aligns.length - 1) / 2) * num('gap', 2.9);
    v.group.rotation.y = row.turn;
    v.a = a;
    scene.add(v.group);
    return v;
  });
window.buildMs = performance.now() - t0;
window.rows = rows;
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100),
  z = num('z', 0),
  cols = num('cols', 1);
const pose = (row, j, i) => ({
  size: num('size', 1),
  fat: num('fat', 0.25),
  str: num('str', 0.2),
  align: aligns[j],
  anim: row.anim,
  animT: (i / 30) % 3,
  move: row.anim === 'walk' ? 4 : 0,
  sad: row.anim === 'cower' || q.get('sad') ? 1 : 0,
  glad: q.get('glad') ? 1 : 0,
  energy: 1,
  hunger: 0.3,
  wear: row.wear,
  aspect: row.aspect,
  rings: row.rings,
});
const only = (row) =>
  rows.forEach((o) =>
    o.views.forEach((v) => {
      v.group.visible = o === row;
    }),
  );
function paint() {
  r.setSize(innerWidth, innerHeight, false);
  r.domElement.style.width = '100vw';
  r.domElement.style.height = '100vh';
  const down = Math.ceil(rows.length / cols),
    w = innerWidth / cols,
    h = innerHeight / down;
  cam.aspect = w / h;
  const far = z || Math.max(8, (aligns.length * 2.9) / (2 * Math.tan(Math.PI / 12) * cam.aspect) + 1);
  cam.position.set(0, num('y', 2.3), far);
  cam.lookAt(0, num('aim', q.get('y') || 1.45), 0);
  cam.updateProjectionMatrix();
  scene.overrideMaterial = ink || null;
  if (ink) {
    floor.visible = false;
    scene.traverse((o) => {
      if (o.isMesh && o.material.transparent) o.visible = false;
    });
  }
  r.setScissorTest(rows.length > 1);
  rows.forEach((row, i) => {
    only(row);
    if (rows.length > 1) {
      const x = (i % cols) * w,
        y = innerHeight - (Math.floor(i / cols) + 1) * h;
      r.setViewport(x, y, w - 2, h - 2);
      r.setScissor(x, y, w - 2, h - 2);
    }
    r.render(scene, cam);
  });
}
window.draw = (secs) => {
  for (const row of rows)
    for (let i = 0; i < secs * 30; i++) row.views.forEach((v, j) => v.update(pose(row, j, i), 1 / 30));
  paint();
};
// Draw calls and triangles for each row's creatures on their own, shadows included.
window.stats = () => {
  const count = () => {
    r.info.autoReset = false;
    r.info.reset();
    r.render(scene, cam);
    r.info.autoReset = true;
    return [r.info.render.calls, r.info.render.triangles];
  };
  scene.overrideMaterial = null;
  only(null);
  const [c0, t] = count();
  return {
    build,
    rows: rows.map(
      (row) =>
        `${row.s} ` +
        row.views
          .map((v, j) => {
            only(null);
            v.group.visible = true;
            const [c, n] = count();
            return `${aligns[j]}:${c - c0}/${n - t}`;
          })
          .join(' '),
    ),
  };
};
if (q.get('hand')) {
  const { HandView } = await import('./view/handView.js');
  rows.forEach((row) =>
    row.views.forEach((v) => {
      v.group.visible = false;
    }),
  );
  const modes = ['open', 'ready', 'grip', 'stroke', 'point'],
    hands = modes.flatMap((mode, i) =>
      [0, -1, 1].map((a, j) => {
        const h = new HandView();
        h.group.position.set((i - 2) * 1.9, 3.4 - j * 1.6, 0);
        h.group.rotation.y = Math.PI;
        h.group.rotation.order = 'YXZ';
        h.a = a;
        scene.add(h.group);
        return { h, mode, a };
      }),
    );
  window.draw = (s) => {
    for (let i = 0; i < s * 30; i++)
      hands.forEach(({ h, mode, a }) => h.update(1 / 30, { align: a, mode, charge: null }));
    r.setSize(innerWidth, innerHeight, false);
    r.domElement.style.width = '100vw';
    r.domElement.style.height = '100vh';
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
    cam.position.set(0, 7.5, 7.5);
    cam.lookAt(0, 1.7, 0);
    r.render(scene, cam);
  };
}
if (q.get('portrait')) {
  const { portrait } = await import('./view/portrait.js');
  r.setSize(innerWidth, innerHeight, false);
  r.domElement.style.position = 'fixed';
  r.domElement.style.left = '-9999px';
  for (const row of rows)
    for (const close of [true, false])
      for (const align of aligns) {
        const im = new Image(200, 200);
        im.src = portrait(
          r,
          { species: row.s, align, size: 2, fat: 0.25, str: 0.1, wear: row.wear, aspect: row.aspect, rings: row.rings },
          { px: 200, close },
        );
        im.style.margin = '2px';
        document.body.append(im);
        await im.decode();
      }
  window.stats = null;
} else window.draw(num('secs', 2));
window.ready = true;
