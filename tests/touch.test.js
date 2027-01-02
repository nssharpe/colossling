// Playing with fingers, and on a small screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './lib/page.js';
import * as THREE from '../vendor/three.module.js';
import { World } from '../js/sim/world.js';

// A game with a camera and a hand, and fingers to play it with. `at(x, z)` is where on the glass a place on the ground is.
function touchscreen() {
  const w = World.create({ seed: 5, species: 'brambuck' });
  while (w.s.egg) w.rubEgg(0.5);
  w.s.god.skills.fireball = true;
  w.s.god.wonder = 100;
  const { g, c, ui } = play(w),
    camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.1, 900);
  Object.assign(g, {
    view: { camera, own: null, aim() {} },
    hand: { group: new THREE.Group(), update() {}, palm: (v) => v.set(0, 0, 0) },
  });
  const run = (secs) => {
      for (let t = 0; t < secs; t += 1 / 60) {
        c.update(1 / 60);
        w.step(1 / 60);
        camera.updateMatrixWorld();
      }
    },
    at = (x, z, up = 0) => {
      const p = new THREE.Vector3(x, w.h(x, z) + up, z).project(camera);
      return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight];
    },
    touch = (kind, [x, y], id = 1) =>
      c[kind]({ pointerType: 'touch', pointerId: id, clientX: x, clientY: y, button: 0, type: `pointer${kind}` });
  document.elementFromPoint = () => null;
  run(1);
  return { w, c, ui, g, run, at, touch };
}

test('a quick tap drops a Fireball where you tapped, and a flick still throws it', () => {
  for (const [secs, drag] of [
    [0.02, 0],
    [0.05, 0],
    [0.1, 0],
    [0.12, 260],
  ]) {
    const { w, c, run, at, touch } = touchscreen(),
      spot = { x: c.want.x + 5, z: c.want.z - 4 };
    let went = null;
    w.cast = (who, m, x, z, vel) => (went = { x, z, vel });
    w.hand.charge = 'fireball';
    touch('down', [60, innerHeight - 60]); // somewhere else first, so the next one is a long jump
    c.mode = null;
    touch('up', [60, innerHeight - 60]);
    run(0.3);
    w.hand.charge = 'fireball';
    const [x, y] = at(spot.x, spot.z);
    touch('down', [x, y]);
    for (let t = 0; t < secs; t += 1 / 60) {
      if (drag) touch('move', [x + (drag * (t + 1 / 60)) / secs, y]);
      run(1 / 60);
    }
    touch('up', [x + drag, y]);
    assert.ok(went, 'it was cast');
    if (drag) assert.ok(went.vel, 'a flick throws');
    else {
      assert.equal(went.vel, null, `a tap of ${secs} s drops it`);
      assert.ok(Math.hypot(went.x - spot.x, went.z - spot.z) < 1.5, 'where the finger was');
    }
  }
});

test('a second finger zooms and turns without dropping what the first is carrying', () => {
  const { w, c, run, at, touch } = touchscreen(),
    t = w.addThing('woollop', c.want.x, c.want.z, { size: 1 });
  run(0.2);
  const p = at(t.x, t.z, 0.6);
  touch('down', p);
  assert.equal(w.hand.hold, t.id, 'picked up');
  run(0.5);
  const was = { dist: c.want.dist, yaw: c.want.yaw };
  touch('down', [p[0] + 200, p[1]], 2);
  assert.equal(w.hand.hold, t.id, 'still holding it');
  for (let i = 1; i <= 10; i++) {
    touch('move', [p[0] + 200 - i * 9, p[1] + i * 6], 2);
    run(1 / 60);
  }
  assert.ok(c.want.dist > was.dist * 1.2, 'the view moved out');
  assert.notEqual(c.want.yaw, was.yaw);
  assert.equal(c.mouse.x, p[0], 'the hand stays with the first finger');
  touch('up', [p[0] + 110, p[1] + 60], 2);
  assert.equal(w.hand.hold, t.id, 'and lifting the second finger doesn’t let go');
  touch('up', p);
  assert.equal(w.hand.hold, null);
  assert.ok(!t.thrown, 'set down, not thrown');
});

test('two fingers landing almost together zoom, whatever is under them', () => {
  const { w, c, run, at, touch } = touchscreen(),
    t = w.addThing('woollop', c.want.x, c.want.z, { size: 1 });
  run(0.2);
  const p = at(t.x, t.z, 0.6);
  touch('down', p);
  run(0.05);
  touch('down', [p[0] + 200, p[1]], 2);
  assert.equal(c.mode, 'pinch');
  assert.equal(w.hand.hold, null);
});

test('when the phone takes the finger away, things are put down gently', () => {
  const { w, c, run, at, touch } = touchscreen(),
    t = w.addThing('woollop', c.want.x, c.want.z, { size: 1 });
  run(0.2);
  const p = at(t.x, t.z, 0.6);
  touch('down', p);
  for (let i = 1; i <= 12; i++) {
    touch('move', [p[0] + i * 25, p[1]]);
    run(1 / 60);
  }
  c.up({ pointerType: 'touch', pointerId: 1, clientX: 0, clientY: 0, button: 0, type: 'pointercancel' });
  assert.equal(w.hand.hold, null);
  assert.ok(!t.thrown);
});

test('a thing flicked by finger still flies', () => {
  const { w, run, c, at, touch } = touchscreen(),
    t = w.addThing('woollop', c.want.x, c.want.z, { size: 1 });
  run(0.2);
  const p = at(t.x, t.z, 0.6);
  touch('down', p);
  run(0.4);
  for (let i = 1; i <= 7; i++) {
    touch('move', [p[0] + i * 35, p[1] - i * 5]);
    run(1 / 60);
  }
  touch('up', [p[0] + 245, p[1] - 35]);
  assert.ok(t.thrown);
});
