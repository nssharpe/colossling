// Playing with fingers, and on a small screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './lib/page.js';
import * as THREE from '../vendor/three.module.js';
import { World } from '../js/sim/world.js';
import { readFileSync, readdirSync } from 'node:fs';
import { used } from '../js/screen.js';
import { forFingers } from '../js/words.js';
import { LESSONS } from '../js/sim/wishes.js';

const { controlsHtml } = await import('../js/ui.js'); // after the pretend page is there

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

test('a tap, a flick and a stroke with a finger are three different things to a grown one', () => {
  for (const how of ['tap', 'flick', 'slow', 'stroke']) {
    const { w, c, g, ui, run, touch } = touchscreen();
    w.s.won = { t: 1, seen: true };
    w.s.wishes.lesson = 99;
    w.little = null; // as if you’d just landed
    w.s.little = {
      st: 'rest',
      t: 1e6,
      n: 0,
      kin: [
        { name: 'Zub', species: 'owlmoth', align: 0, size: 1.6, day: 1, from: 1, paint: null, like: {}, isle: 'home' },
      ],
    };
    run(0.2);
    const b = w.little.kin.b;
    b.greet = 0;
    b.idle = 1e9;
    b.y = w.h(b.x, b.z);
    Object.assign(w.s.creature, { x: b.x + 30, z: b.z });
    Object.assign(c.want, { x: b.x, z: b.z, dist: 26 });
    c.follow = null;
    run(1.5);
    const p = new THREE.Vector3(b.x, b.y + 1.3 * b.size, b.z).project(g.view.camera),
      at = [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight],
      secs = { tap: 0.05, flick: 0.15, slow: 0.6, stroke: 1.5 }[how];
    let q = at;
    touch('down', at);
    assert.equal(c.mode, 'little', how);
    for (let t = 0; t < secs; t += 1 / 60) {
      if (how === 'stroke') q = [at[0] + Math.sin(t * 14) * 35, at[1]];
      else if (how !== 'tap') q = [at[0] + (170 * (t + 1 / 60)) / secs, at[1] - 10];
      if (how !== 'tap') touch('move', q);
      run(1 / 60);
    }
    touch('up', q);
    assert.equal(!!g.paused, how === 'tap', `${how}: a tap opens its card`);
    assert.equal(!!b.fly, how === 'flick', `${how}: a flick sends it flying`);
    if (how === 'stroke') assert.ok(b.glad > 0);
    ui.panels.close();
  }
});

// A key to press, a mouse button, or a click.
const KEYBOARD =
  /\b[Cc]lick|\bmouse\b|W A S D|arrow keys|\b[Pp]ress\b(?! “)|\([A-Z]\)|(?<!\.)\b[Kk]eys\b|\bhover|\bwheel\b|[Hh]old Space|the button\b|\b[A-Z] and [A-Z]\b/;

test('on a touchscreen no line in the game asks for a key, a mouse or a click', () => {
  const home = new URL('../js/', import.meta.url),
    left = [];
  for (const d of ['', 'sim/'])
    for (const f of readdirSync(new URL(d, home))) {
      if (!f.endsWith('.js') || /^(playtest|lab|titanlab|words)\.js$/.test(f)) continue;
      const code = readFileSync(new URL(d + f, home), 'utf8')
        .replace(/const KEYS = \[[^]*?\n\];|const SHAPING = \[[^]*?\n\];/g, '') // the list of keys has a list of its own for fingers
        .replace(/byFinger\(\)\s*\?[^]*?:\s*('(?:[^'\\]|\\.)*')/g, ''); // and these say both already
      for (const line of code.split('\n'))
        for (const [, a, b] of /^\s*\/\//.test(line) ? [] : line.matchAll(/'((?:[^'\\]|\\.)*)'|`([^`]*)/g)) {
          const text = forFingers(a ?? b).replace(/<kbd.*?<\/kbd>|<[^>]*>|\$\{[^}]*\}/g, ' ');
          // Words, and not code: a capital, a space, and no signs that only code has.
          if (/^[“A-Za-z ].* .*[a-z]/.test(text) && !/=>|===|\[data|#\w/.test(text) && KEYBOARD.test(text))
            left.push(`${d}${f}: ${text}`);
        }
    }
  assert.deepEqual(left, []);
});

test('the first lesson names the gestures on a touchscreen, and the keys on a laptop', () => {
  const w = World.create({ seed: 5, species: 'brambuck' }),
    { ui } = play(w);
  try {
    used('mouse');
    ui.hud(true);
    assert.match(document.querySelector('#goal p').textContent, /W A S D/);
    assert.match(controlsHtml(w.s), /<kbd>/);
    used('touch');
    ui.hud(true);
    assert.match(document.querySelector('#goal p').textContent, /one finger[^]*twist[^]*pinch/);
    assert.doesNotMatch(controlsHtml(w.s), /<kbd>/);
    for (const l of LESSONS) {
      const t = forFingers(typeof l.text === 'function' ? l.text(w) : l.text);
      assert.doesNotMatch(t, KEYBOARD, l.id);
    }
  } finally {
    used('mouse');
  }
});

test('after a stroke by finger, the hand gets out of the way of the creature', () => {
  const { w, c, g, run, at, touch } = touchscreen(),
    cr = w.s.creature;
  try {
    used('touch');
    c.closeUp(cr, 16);
    c.follow = true;
    run(1.5);
    const face = at(cr.x, cr.z, 1.6 * cr.size);
    touch('down', face);
    for (let i = 0; i < 40; i++) {
      touch('move', [face[0] + Math.sin(i / 3) * 20, face[1]]);
      run(1 / 60);
    }
    assert.equal(c.mode, 'stroke');
    touch('up', face);
    run(0.8);
    const p = g.hand.group.position.clone().project(g.view.camera),
      feet = at(cr.x, cr.z)[1];
    assert.ok(((1 - p.y) / 2) * innerHeight > feet, 'it waits below the creature’s feet');
  } finally {
    used('mouse');
  }
});

test('“Show me” for the creature goes to where it is, and stays with it when it walks on', () => {
  const { w, c, ui, run } = touchscreen(),
    cr = w.s.creature;
  w.s.wishes.lesson = LESSONS.findIndex((l) => l.id === 'teach');
  ui.goal = null;
  ui.hud(true);
  document.querySelector('#showme').onclick();
  run(0.5);
  cr.x += 9;
  c.update(1 / 60);
  assert.ok(Math.hypot(c.want.x - cr.x, c.want.z - cr.z) < 0.5);
  assert.ok(c.want.dist < 24, 'close enough to see its face');
});

test('on an upright phone, Show me stands far enough back to see what’s around the place', () => {
  const { w, c } = touchscreen(),
    b = w.storeOf('cocklebay'),
    was = [innerWidth, innerHeight];
  try {
    c.seeTo(b.x, b.z, 30);
    assert.equal(c.want.dist, 30, 'a wide screen stays as it was');
    globalThis.innerWidth = 390;
    globalThis.innerHeight = 844;
    c.seeTo(b.x, b.z, 30);
    assert.ok(c.want.dist > 42);
  } finally {
    [globalThis.innerWidth, globalThis.innerHeight] = was;
  }
});

test('a flick is still a flick on a phone so slow that it draws only one picture of it', () => {
  const { w, c, at, touch } = touchscreen();
  let went = null;
  w.cast = (who, m, x, z, vel) => (went = { x, z, vel });
  w.hand.charge = 'fireball';
  const [x, y] = at(c.want.x, c.want.z);
  touch('down', [x, y]);
  for (let i = 1; i <= 5; i++) touch('move', [x + i * 40, y]);
  c.update(0.05);
  touch('up', [x + 200, y]);
  assert.ok(went?.vel && Math.hypot(went.vel.vx, went.vel.vz) > 6, 'it was thrown');
});

test('a flick that fits between two pictures is thrown, and the same path taken slowly is not', () => {
  for (const [gap, thrown] of [
    [12, true],
    [200, false],
  ]) {
    const { w, c, at } = touchscreen(),
      [x, y] = at(c.want.x, c.want.z),
      finger = (kind, far, t) =>
        c[kind]({
          pointerType: 'touch',
          pointerId: 1,
          clientX: x + far,
          clientY: y,
          button: 0,
          type: `pointer${kind}`,
          timeStamp: t,
        });
    let went = null;
    w.cast = (who, m, x, z, vel) => (went = { vel });
    w.hand.charge = 'fireball';
    finger('down', 0, 1000);
    for (let i = 1; i <= 5; i++) finger('move', i * 40, 1000 + i * gap);
    finger('up', 200, 1000 + 5 * gap + 8);
    assert.ok(went, 'it was cast');
    if (thrown) assert.ok(Math.hypot(went.vel?.vx, went.vel?.vz) > 6, 'thrown');
    else assert.equal(went.vel, null, 'put down');
  }
});
