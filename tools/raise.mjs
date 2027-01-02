// Same god policy, four ways of raising. node raise.mjs <arm> <seed> <species> <mins>
import { World } from '../js/sim/world.js';
import { feedback, feedbackTarget, callCreature } from '../js/sim/creature.js';
import { chooseKnack } from '../js/sim/growth.js';
import { ACTIONS, opinion } from '../js/sim/brain.js';
const [arm = 'kind', seed = '7', species = 'brambuck', mins = '60', casts = 'kind'] = process.argv.slice(2);
const w = World.create({ seed: +seed, species });
while (w.s.egg) w.rubEgg(0.5);
w.s.wishes.lesson = 7;
for (const g of w.s.glyphs) {
  g.found = true;
  w.s.god.skills[g.m] = true;
}
const c = w.s.creature,
  DT = 1 / 12;
w.on('knack', (e) => chooseKnack(w, e.pick[0]));
let h = null,
  fb = 0,
  window = {},
  rows = [];
w.on('did', ({ id }) => {
  window[id] = (window[id] || 0) + 1;
});
const SET = { kind: ['bounty', 'rain', 'grove', 'mend'], cruel: ['fireball', 'lightning'], none: [] }[casts];
let next = 20,
  i = 0,
  next2 = 0;
const snap = () =>
  Object.fromEntries(
    Object.keys(ACTIONS)
      .filter((id) => !ACTIONS[id].quiet)
      .map((id) => [id, +opinion(c.mind, id).toFixed(2)]),
  );
for (let n = 0; n < +mins * 60 * 12; n++) {
  w.step(DT);
  if (n % 12 === 0) {
    const f = feedbackTarget(w);
    if (f && f.holder !== h && !f.now) {
      h = f.holder;
      const m = ACTIONS[f.id].moral;
      let r = 0;
      if (arm === 'kind') r = Math.sign(m);
      if (arm === 'cruel') r = -Math.sign(m);
      if (arm === 'odd') r = f.id === 'throw_rock' || f.id.startsWith('poop') ? 1 : 0;
      if (arm === 'praiseall') r = 1;
      if (arm === 'scoldall') r = -1;
      if (r && w.rand() < 0.7) {
        feedback(w, r);
        fb++;
      }
    }
  }
  if (w.s.t > next) {
    next = w.s.t + 25;
    const v = w.s.villages[Math.floor(w.s.t / 240) % 3];
    if (Math.hypot(c.x - v.x, c.z - v.z) > 24) callCreature(w, v.x + 7, v.z + 7);
    else if (SET.length) {
      const m = SET[i++ % SET.length];
      if (w.charge(m)) {
        w.moveHand(v.x, 8, v.z, DT);
        if (!w.castCharged(v.x + 5, v.z + 5)) w.hand.charge = null;
      }
    }
  }
  if ((n && n % (600 * 12) === 0) || n === +mins * 60 * 12 - 1) {
    const tot = Object.values(window).reduce((a, b) => a + b, 0) || 1,
      g = {};
    for (const k in window) {
      const key = ACTIONS[k].moral > 0.1 ? 'good' : ACTIONS[k].moral < -0.1 ? 'bad' : 'neutral';
      g[key] = (g[key] || 0) + window[k];
    }
    const ops = snap(),
      sat = Object.values(ops).filter((x) => Math.abs(x) > 0.7).length;
    rows.push({
      min: Math.round(w.s.t / 60),
      align: +c.align.toFixed(2),
      size: +c.size.toFixed(1),
      deeds: tot,
      good: Math.round((100 * (g.good || 0)) / tot),
      bad: Math.round((100 * (g.bad || 0)) / tot),
      kinds: Object.keys(window).length,
      sat,
      fb,
      hunger: +c.hunger.toFixed(2),
      belief: w.s.villages.map((v) => Math.round(v.love) + '/' + Math.round(v.fear)).join(' '),
      top: Object.entries(window)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([k, n]) => k + ':' + n)
        .join(' '),
      mix: window,
    });
    window = {};
    fb = 0;
  }
}
console.log(JSON.stringify({ arm, seed, species, casts, rows, ops: snap(), skills: c.mind.skills, knacks: c.knacks }));
