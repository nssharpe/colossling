// titanlab.html?t=grumble                         : one giant, live. Drag to turn, wheel to zoom.
// titanlab.html?t=grumble&st=wind&mood=-1&at=1.4&view=far : one still. Views: front side quarter back far low.
// titanlab.html?t=grumble&cells=sleep:0:far,wind:-1:front:1.4&cols=4 : a sheet, each state:mood:view:seconds.
// titanlab.html?scene=ember|snow|tide|sand|gloam|crown|town|props     : scenery beside a villager and a house.
// Add night=1 for night, tilt=0.2 for a sloping floor, sea=1 to stand by the water.
import * as THREE from 'three';
import { TitanView, TITAN_IDS } from './view/titanView.js';
import * as S from './view/scenery.js';
import * as M from './view/models.js';

const q = new URLSearchParams(location.search),
  num = (k, d) => Number(q.get(k) ?? d),
  night = q.get('night') === '1',
  C = (c) => new THREE.Color(c);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
document.body.prepend(r.domElement);
r.shadowMap.enabled = true;
r.shadowMap.type = THREE.PCFShadowMap;
r.toneMapping = THREE.ACESFilmicToneMapping;
r.toneMappingExposure = 1.12;
r.setScissorTest(true);
const scene = new THREE.Scene(),
  sky = C(night ? '#33406b' : '#cfe6e6');
scene.background = sky;
scene.fog = new THREE.Fog(sky, 120, 420);
// The same light as island.js at mid-morning, or at midnight.
scene.add(
  new THREE.HemisphereLight(C(night ? '#16224a' : '#4fa9d2').lerp(C('#fff'), 0.45), '#8a7a5a', night ? 0.85 : 1.45),
);
const sun = new THREE.DirectionalLight(night ? '#8fa3e6' : '#fff0cf', night ? 0.85 : 2.7);
sun.position.set(0.55, 0.85, 0.45).normalize().multiplyScalar(90);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.05;
Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 10, far: 200 });
scene.add(sun);
const GROUND = {
  grumble: '#5d5454',
  drumlin: '#e9eef4',
  nan: '#e6d3a4',
  skitter: '#e8c587',
  lampeater: '#4d6b57',
  hush: '#a9a7ad',
  ember: '#5d5454',
  snow: '#e9eef4',
  tide: '#e6d3a4',
  sand: '#e8c587',
  gloam: '#4d6b57',
  crown: '#a9a7ad',
};
const floor = new THREE.Mesh(
  new THREE.CylinderGeometry(34, 38, 6, 60).translate(0, -3, 0),
  new THREE.MeshLambertMaterial({ color: GROUND[q.get('t') || q.get('scene')] || '#8dba62' }),
);
floor.receiveShadow = true;
floor.rotation.x = num('tilt', 0);
scene.add(floor);
const sea = new THREE.Mesh(
  new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: night ? '#16384a' : '#5fc4c0', transparent: true, opacity: 0.93 }),
);
sea.position.y = -1;
sea.renderOrder = 1;
scene.add(sea);
const plain = new THREE.MeshLambertMaterial({ vertexColors: true }),
  put = (g, x, z = 0, tint = '#fff', y = 0, ry = 0) => {
    const m = new THREE.InstancedMesh(g, plain, 1);
    m.setMatrixAt(0, new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
    m.setColorAt(0, C(tint));
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    scene.add(m);
    return m;
  };
const person = (x, z, hue = '#e8694a') => {
  const f = M.folkParts();
  put(f.robe, x, z, hue);
  put(f.head, x, z, '#d9a67c');
  put(f.hair, x, z, '#5a3825');
};
const cam = new THREE.PerspectiveCamera(46, 1, 0.5, 900),
  TALL = q.get('t') === 'hush',
  K = num('zoom', TALL ? 0.72 : 1);
const VIEWS = {
  front: [0, 0.16, 23],
  side: [Math.PI / 2, 0.16, 24],
  quarter: [0.7, 0.3, 23],
  left: [-0.7, 0.3, 23],
  back: [Math.PI + 0.6, 0.35, 23],
  far: [0.5, 0.62, 45],
  farside: [1.5, 0.62, 45],
  low: [0.35, 0.03, 15],
  face: [0.25, 0.12, 9],
};
function aim(yaw, pitch, dist, y = 3.4, x = 0, z = 0) {
  cam.position.set(
    x + Math.sin(yaw) * Math.cos(pitch) * dist,
    y + Math.sin(pitch) * dist,
    z + Math.cos(yaw) * Math.cos(pitch) * dist,
  );
  cam.lookAt(x, y, z);
}
const errs = [];
addEventListener('error', (e) => errs.push(e.message));

const state = (id, st, mood, extra = {}) => ({
  id,
  x: 0,
  y: 0,
  z: 0,
  ry: 0,
  size: num('size', 1),
  st,
  animT: 0,
  move: st === 'walk' ? 3 : 0,
  mood,
  heat: st === 'wind' ? 0.8 : 0,
  ...extra,
});
const LEN = { rise: 1.5, wind: 1.5, slam: 0.22, hurt: 0.18 };
function count(v) {
  let draws = 0,
    shadows = 0,
    tris = 0;
  v.group.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    draws++;
    if (o.castShadow) shadows++;
    tris +=
      ((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3) *
      (o.geometry.instanceCount && isFinite(o.geometry.instanceCount) ? o.geometry.instanceCount : 1);
  });
  return { draws, shadows, tris, sculptMs: Math.round(v.kit?.sculptMs || 0), body: v.kit?.bodyTris };
}
function draw(x, y, w, h) {
  r.setViewport(x, y, w, h);
  r.setScissor(x, y, w, h);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  r.render(scene, cam);
}
function tag(text, x, y) {
  const d = document.createElement('div');
  d.className = 'tag';
  d.textContent = text;
  d.style.left = x + 'px';
  d.style.top = y + 'px';
  document.body.append(d);
}
r.setPixelRatio(1);
r.setSize(innerWidth, innerHeight, false);

const id = q.get('t');
if (id) {
  person(8.2, 3);
  put(M.houseGeometry(), -9.5, -4, '#ffcf9e');
  person(-7.4, 1.5, '#2f8f86');
  const t0 = performance.now(),
    first = new TitanView(id),
    buildMs = Math.round(performance.now() - t0);
  first.group.visible = false;
  scene.add(first.group);
  const cells =
    q.get('cells') ||
    (q.get('st') ? [q.get('st'), q.get('mood') ?? 0, q.get('view') || 'far', q.get('at') ?? ''].join(':') : '');
  if (cells) {
    const list = cells.split(',').map((c) => {
        const [st, mood, view, secs] = c.split(':');
        return { st, mood: Number(mood || 0), view: view || 'far', secs: Number(secs || LEN[st] || 3) };
      }),
      cols = num('cols', Math.ceil(Math.sqrt(list.length))),
      rows = Math.ceil(list.length / cols),
      w = Math.floor(innerWidth / cols),
      h = Math.floor(innerHeight / rows);
    let n = {};
    list.forEach((c, i) => {
      const v = new TitanView(id);
      scene.add(v.group);
      const t = state(id, c.st, c.mood);
      if (LEN[c.st] && c.st !== 'rise') {
        const pre = state(id, c.st === 'slam' ? 'wind' : 'idle', c.mood);
        for (let k = 0; k < 54; k++) {
          pre.animT = k / 30;
          v.update(pre, 1 / 30);
        }
      }
      const step = 1 / 60;
      for (let k = 0; k <= c.secs / step; k++) {
        t.animT = k * step;
        v.update(t, step, q.get('look') ? new THREE.Vector3(...q.get('look').split('|').map(Number)) : null);
      }
      const [yaw, pitch, dist] = VIEWS[c.view];
      aim(
        yaw,
        pitch,
        dist / K,
        num('y', c.view === 'face' ? (TALL ? 9 : 2.6) : TALL ? 6.4 : 3.6),
        0,
        c.view === 'face' ? 4 : 0,
      );
      const x = (i % cols) * w,
        y = Math.floor(i / cols) * h;
      draw(x, innerHeight - y - h, w - 2, h - 2);
      tag(`${c.st} ${c.mood} ${c.view} ${c.secs}s`, x, y);
      n = count(v);
      v.group.removeFromParent();
      v.dispose();
    });
    window.stats = () => ({ buildMs, ...n, errs });
  } else {
    const v = first;
    v.group.visible = true;
    const S0 = { st: 'idle', mood: 0, yaw: 0.6, pitch: 0.4, dist: 28 },
      NEXT = { rise: [3, 'idle'], wind: [1.8, 'slam'], slam: [0.7, 'idle'], hurt: [0.5, 'idle'], rest: [4, 'idle'] };
    let t = state(id, 'idle', 0),
      last = performance.now();
    const bar = document.createElement('div');
    bar.id = 'bar';
    document.body.append(bar);
    const show = () => {
      bar.replaceChildren(
        ...TITAN_IDS.map((k) => ['t', k])
          .concat(
            ['sleep', 'rise', 'idle', 'walk', 'wind', 'hurt', 'rest', 'happy', 'beaten'].map((k) => ['st', k]),
            [-1, -0.5, 0, 0.5, 1].map((k) => ['mood', k]),
          )
          .map(([k, val]) => {
            const b = document.createElement('button');
            b.textContent = k === 'mood' ? `mood ${val}` : val;
            if ((k === 't' ? id : S0[k]) === val) b.className = 'on';
            b.onclick = () => {
              if (k === 't') location.search = `?t=${val}`;
              else {
                S0[k] = val;
                if (k === 'st') t = state(id, val, S0.mood);
                show();
              }
            };
            return b;
          }),
      );
    };
    show();
    r.domElement.onpointermove = (e) => {
      if (e.buttons) {
        S0.yaw -= e.movementX * 0.008;
        S0.pitch = Math.min(1.4, Math.max(0.03, S0.pitch + e.movementY * 0.006));
      }
    };
    r.domElement.onwheel = (e) => {
      S0.dist = Math.min(90, Math.max(8, S0.dist * (1 + e.deltaY * 0.001)));
    };
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t.animT += dt;
      t.mood = S0.mood;
      const nx = NEXT[t.st];
      if (nx && t.animT > nx[0]) {
        t = state(id, nx[1], S0.mood);
        S0.st = nx[1];
        show();
      }
      v.update(t, dt, null);
      r.setSize(innerWidth, innerHeight, false);
      aim(S0.yaw, S0.pitch, S0.dist, TALL ? 6 : 3.4);
      draw(0, 0, innerWidth, innerHeight);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    window.stats = () => ({ buildMs, ...count(v), errs });
  }
} else {
  const kind = q.get('scene') || 'ember',
    glow = new THREE.MeshStandardMaterial({
      color: '#5a4a52',
      emissive: '#ffc864',
      emissiveIntensity: night ? 1.7 : 0.05,
    }),
    HUE = {
      ember: '#f3cfb4',
      snow: '#dbe8f6',
      tide: '#f9ecc6',
      sand: '#f7dfc0',
      gloam: '#e6d6f2',
      crown: '#e4e0ea',
      town: '#ffcf9e',
      props: '#ffffff',
    },
    info = {},
    tri = (n, g) => {
      g.computeBoundingBox();
      const b = g.boundingBox;
      info[n] = [
        (g.index ? g.index.count : g.attributes.position.count) / 3,
        ...[b.min.x, b.max.x, b.min.y, b.max.y, b.min.z, b.max.z].map((v) => +v.toFixed(2)),
      ];
      return g;
    };
  let list = [];
  if (kind === 'town')
    list = [
      ['well', 4],
      ['mill', 7],
      ['school', 7],
      ['workshop', 6.5],
      ['lamp', 4],
      ['play', 7],
      ['shrine', 5],
      ['bell', 5],
    ];
  else if (kind === 'props')
    list = [
      ['shell', 2],
      ['trial', 6],
      ['gate', 10],
      ['target', 4],
      ['pin', 2.4],
      ['hay', 6],
      ['murk', 2.2],
      ['glim', 1.8],
      ['cinder', 2],
      ['lantern', 2.6],
      ['bellstone', 3.4],
      ['chest', 2.6],
    ];
  if (list.length) {
    const only = q.get('only')?.split(','),
      use = only ? list.filter(([n]) => only.includes(n)) : list,
      half = only ? 99 : Math.ceil(use.length / 2),
      rows = [use.slice(0, half), use.slice(half)];
    rows.forEach((row, j) => {
      const wide = row.reduce((a, [, w]) => a + w, 0);
      let x = -wide / 2;
      for (const [n, w] of row) {
        x += w / 2;
        const z = only ? 0 : j * 9 - 6,
          g = tri(n, kind === 'town' ? S.townGeometry(n) : S.prop(n));
        put(g, x, z, HUE[kind], n === 'target' ? 2 : n === 'glim' ? 0.6 : 0, num('turn', 0));
        if (n === 'mill') {
          const m = S.MILL_HUB;
          put(tri('sails', S.millSails()), x + m[0], z + m[2], '#fff', m[1]);
        }
        if (n === 'lamp') {
          const m = new THREE.Mesh(tri('lampGlow', S.lampGlow()), new THREE.MeshBasicMaterial({ color: '#ffd98a' }));
          m.position.set(x, 0, z);
          scene.add(m);
        }
        if (q.get('folk') !== '0') person(x + w / 2 - 0.4, z + 1.5);
        x += w / 2;
      }
    });
  } else {
    S.treesFor(kind).forEach((g, i) => {
      tri('tree' + i, g);
      put(g, -9 + i * 3.6, 0);
      for (let k = 0; k < 7; k++)
        put(g, -17 + ((k * 7 + i * 5) % 34), -9 - ((k * 5 + i * 3) % 13), '#fff', 0, k * 2 + i);
    });
    const h = S.houseFor(kind);
    tri('house', h.house);
    tri('windows', h.windows);
    for (const [x, z, ry] of [
      [3, 0, 0],
      [8, -1, 0.6],
      [6, -7, -0.5],
    ]) {
      put(h.house, x, z, HUE[kind], 0, ry);
      const w = new THREE.Mesh(h.windows, glow);
      w.position.set(x, 0, z);
      w.rotation.y = ry;
      scene.add(w);
    }
    put(M.houseGeometry(), 13, 0, '#ffcf9e');
    person(5.2, 2.4);
    person(-6.9, 1.6, '#2f8f86');
  }
  if (q.get('dome')) {
    const d = new THREE.Mesh(S.domeGeometry(), S.domeMaterial());
    d.scale.setScalar(16);
    d.renderOrder = 3;
    d.material.uniforms.uTime.value = 3;
    scene.add(d);
  }
  const yaw = num('yaw', 0.12),
    pitch = num('pitch', 0.27),
    dist = num('dist', list.length ? 27 : 21);
  aim(yaw, pitch, dist, num('y', 2.2), num('x', 0), num('z', 0));
  draw(0, 0, innerWidth, innerHeight);
  window.stats = () => ({ ...info, errs });
}
window.ready = true;
