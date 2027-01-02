// Playtest helper: drives the real game through fake mouse and keyboard events.
// Load it from the console with: await import('./js/playtest.js')
const { game: g, draw } = window.colossling,
  C = g.controls,
  cv = document.getElementById('scene');
cv.setPointerCapture = () => {};
export const frames = (n = 1) => draw(n);
export const ev = (t, x, y, b = 0) =>
  (t === 'pointerdown' ? cv : window).dispatchEvent(
    new PointerEvent(t, { clientX: x, clientY: y, button: b, pointerId: 1, pointerType: 'mouse', bubbles: true }),
  );
export const key = (code, k = code) => {
  for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code, key: k, bubbles: true }));
};
export const at = (x, y, z) => {
  const v = g.hand.group.position.clone().set(x, y, z).project(g.view.camera);
  return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
};
export const ground = (x, z, up = 0) => at(x, Math.max(0, g.world.h(x, z)) + up, z);
export const look = (x, z, dist = 30, pitch = 0.9) => {
  C.follow = false;
  C.flyTo(x, z, dist);
  C.want.dist = dist;
  C.want.pitch = pitch;
  frames(70);
};
export const move = (a, b, n = 24) => {
  for (let i = 1; i <= n; i++) {
    ev('pointermove', a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n);
    frames(1);
  }
};
export function fresh(species = 'brambuck', slot = 2) {
  // plays in the third slot
  g.ui.pickEgg(slot);
  document.querySelector(`[data-s="${species}"]`).click();
  document.querySelector('[data-a="go"]').click();
  return new Promise((r) => setTimeout(r, 1500));
}
export function hatch() {
  const w = g.world,
    e = w.s.egg;
  look(e.x, e.z, 18, 0.6);
  const p = ground(e.x, e.z, 1.7);
  ev('pointermove', ...p);
  frames(6);
  ev('pointerdown', ...p);
  for (let n = 0; w.s.egg && n < 400; n++) {
    ev('pointermove', p[0] + Math.sin(n * 0.5) * 24, p[1] + Math.cos(n * 0.4) * 12);
    frames(1);
  }
  ev('pointerup', ...p);
  return !!w.s.creature;
}
// Pick a thing up with the mouse and let go of it somewhere else, in view.
export function carry(e, x, z, up = 0) {
  look((e.x + x) / 2, (e.z + z) / 2, Math.max(26, Math.hypot(e.x - x, e.z - z) * 1.5));
  const from = ground(e.x, e.z, e.kind === 'store' ? 2.5 : 1.2);
  ev('pointermove', ...from);
  frames(8);
  const over = C.hit && (C.hit.e.kind || C.hit.type);
  ev('pointerdown', ...from);
  frames(4);
  const held = g.world.get(g.world.hand.hold)?.kind || null;
  const to = ground(x, z, up);
  move(from, to);
  frames(25);
  ev('pointerup', ...to);
  frames(30);
  return { over, held };
}
const outline = {
  bounty: 'circle',
  rain: 'wave',
  mend: 'heart',
  grove: 'triangle',
  fireball: 'spiral',
  lightning: 'zigzag',
};
// Draw the real shape, then click a spot.
export async function cast(m, x, z) {
  const { SHAPES } = await import('./shapes.js');
  look(x, z, 32);
  key('Space', ' ');
  const p = SHAPES[outline[m]].map(([a, b]) => [430 + a * 260, 320 + b * 260]);
  ev('pointermove', ...p[0]);
  ev('pointerdown', ...p[0]);
  for (let i = 1; i < p.length; i++) move(p[i - 1], p[i], 3);
  ev('pointerup', ...p[p.length - 1]);
  frames(2);
  const got = g.world.hand.charge;
  const t = ground(x, z);
  ev('pointermove', ...t);
  frames(8);
  ev('pointerdown', ...t);
  frames(1);
  ev('pointerup', ...t);
  frames(4);
  return got;
}
export function callTo(x, z, wait = 1800) {
  look(x, z);
  ev('pointermove', ...ground(x, z));
  frames(4);
  key('KeyC');
  const c = g.world.s.creature;
  let n = 0;
  while (!(c.order && c.order.there) && n++ < wait) frames(1);
  return n;
}
export const state = () => {
  const w = g.world,
    c = w.s.creature;
  return {
    t: Math.round(w.s.t),
    you: +w.s.god.align.toFixed(2),
    wonder: Math.round(w.s.god.wonder),
    creature: c && { align: +c.align.toFixed(2), size: +c.size.toFixed(2), doing: c.plan?.id },
    villages: w.s.villages.map(
      (v) => `${v.id} ${v.faithful ? 'ours' : ''} love ${Math.round(v.love)} fear ${Math.round(v.fear)} pop ${v.pop}`,
    ),
    goal: g.ui.goalNow().title,
    won: !!w.s.won,
  };
};

// Play toward winning in one style, through the real controls. Returns when won or out of time.
const SETS = { kind: ['bounty', 'rain', 'grove', 'mend'], cruel: ['lightning', 'fireball'] };
export async function campaign(style, wall = 24, log = []) {
  const end = performance.now() + wall * 1000,
    w = g.world,
    B = await import('./sim/brain.js'),
    K = await import('./sim/creature.js');
  let i = w.s.stats.casts,
    seen = '';
  while (performance.now() < end && !w.s.won) {
    const v = w.s.villages.find((o) => !o.faithful),
      c = w.s.creature;
    if (!v) {
      window.colossling.run(3);
      continue;
    }
    // Learn any stones this style wants, by clicking them.
    const stone =
      w.s.glyphs.find((o) => !o.found && SETS[style].includes(o.m) && w.canTouch(o.x, o.z)) ||
      w.s.glyphs.find((o) => !o.found && SETS[style].includes(o.m));
    if (stone) {
      callTo(stone.x + 3, stone.z + 3, 10);
      for (let n = 0; n < 40 && !w.canTouch(stone.x, stone.z); n++) window.colossling.run(1);
      look(stone.x, stone.z, 24, 0.6);
      const p = ground(stone.x, stone.z, 1.5);
      ev('pointermove', ...p);
      frames(6);
      ev('pointerdown', ...p);
      ev('pointerup', ...p);
      frames(2);
      log.push(`${Math.round(w.s.t)}s stone ${stone.m} ${stone.found ? 'learned' : 'MISSED over ' + C.hit?.type}`);
      if (!stone.found) return log;
      continue;
    }
    if (Math.hypot(c.x - v.x, c.z - v.z) > 16) {
      callTo(v.x + 7, v.z + 7, 10);
      for (let n = 0; n < 45 && Math.hypot(c.x - v.x, c.z - v.z) > 14; n++) window.colossling.run(1);
    }
    const have = SETS[style].filter((m) => w.s.god.skills[m]),
      m = have[i % have.length],
      cost = { bounty: 25, rain: 30, mend: 20, grove: 25, fireball: 20, lightning: 35 }[m];
    if (w.s.god.wonder >= cost) {
      const a = i * 2.4,
        got = await cast(m, v.x + Math.cos(a) * 9, v.z + Math.sin(a) * 9);
      if (got !== m) log.push(`drew ${m}, got ${got}`);
      i++;
    }
    // Judge whatever the creature is up to.
    for (let n = 0; n < 6; n++) {
      const f = K.feedbackTarget(w),
        id = f && f.id,
        moral = id ? B.ACTIONS[id].moral : 0;
      if (moral && id !== seen) {
        key((style === 'kind') === moral > 0 ? 'KeyG' : 'KeyB');
        seen = id;
      } else if (!id) seen = '';
      window.colossling.run(1.5);
    }
  }
  log.push(state());
  return log;
}

// Skip ahead without drawing, raising the creature in one style and nudging villages along.
export async function skip(style, until, wall = 20) {
  const w = g.world,
    B = await import('./sim/brain.js'),
    K = await import('./sim/creature.js'),
    end = performance.now() + wall * 1000;
  let h = null;
  while (performance.now() < end && w.s.t < until && !w.s.won) {
    for (let i = 0; i < 20; i++) w.step(1 / 20);
    const f = K.feedbackTarget(w);
    if (f && f.holder !== h && !f.now) {
      h = f.holder;
      const m = B.ACTIONS[f.id].moral;
      if (m) K.feedback(w, m > 0 === (style === 'kind') ? 1 : -1);
    }
    const v = w.s.villages.find((o) => !o.faithful),
      c = w.s.creature;
    if (v && !c.order && Math.hypot(c.x - v.x, c.z - v.z) > 22) K.callCreature(w, v.x + 7, v.z + 7);
  }
  return state();
}
