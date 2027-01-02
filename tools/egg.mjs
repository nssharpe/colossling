// How long does an egg take, if you never stop? Somebody busy on an island they haven't won, always a long way from the Spire:
//   node tools/egg.mjs [seconds between orders]
// It works a miracle every few seconds at one village and then the next, and keeps calling its creature back to where it is. There
// are storms, but the giant stays asleep: nobody here would do anything about it.
import { callCreature, feedback, feedbackTarget } from '../js/sim/creature.js';
import { ACTIONS } from '../js/sim/brain.js';
import { dist2 } from '../js/util.js';
import { startAt } from './pace.mjs';

const KIND = ['bounty', 'rain', 'grove', 'mend', 'ward', 'lantern', 'flock', 'dawn'],
  DT = 1 / 10;
// Plays until there's somebody small, or for that many minutes. `every`: seconds between orders. Says when things happened, in
// minutes, how often it dropped a job to go and see to an egg, and how far from the work it ever went for one.
export function busyPlayer(w, { every = 45, mins = 60, stop = (at) => at.hatch } = {}) {
  const s = w.s,
    c = s.creature,
    t0 = s.t,
    at = {},
    out = { at, orders: 0, left: 0, far: 0, missed: 0 },
    villages = [...s.villages].sort(
      (a, b) => dist2(b.x, b.z, w.isle.spire.x, w.isle.spire.z) - dist2(a.x, a.z, w.isle.spire.x, w.isle.spire.z),
    );
  let next = t0 + 5,
    call = t0,
    j = 0,
    work = null,
    was = null;
  w.on('little', (e) => {
    const k = e.st === 'stick' ? `stick${e.n}` : e.st;
    at[k] ??= (s.t - t0) / 60;
  });
  while (s.t - t0 < mins * 60 && !stop(at)) {
    w.step(DT);
    // This place is never finished, and its creature is never too hungry to think.
    for (const v of s.villages)
      Object.assign(v, { love: Math.min(v.love, 40), fear: Math.min(v.fear, 10), faithful: false });
    s.won = null;
    if (s.titan?.st === 'sleep') s.titan.age = -1e6;
    c.hunger = Math.min(c.hunger, 0.6);
    // An order it was still seeing to, gone because of a stick?
    if (was && !c.order && c.plan?.kid && !(was.there && was.t > 11.8)) out.left++;
    was = c.order;
    if (c.plan?.kid && work) {
      out.far = Math.max(out.far, dist2(c.x, c.z, work.x, work.z));
      if (!w.canTouch(work.x, work.z)) out.missed += DT;
    }
    const f = feedbackTarget(w);
    if (f && !f.now && j % 7 === 0) feedback(w, ACTIONS[f.id].moral >= 0 ? 1 : -1);
    if (s.t < next) continue;
    next = s.t + 9;
    j++;
    // A few minutes at the farthest village, and then at the next.
    const v = villages[Math.floor((s.t - t0) / 240) % Math.min(2, villages.length)];
    if (dist2(c.x, c.z, v.x, v.z) > 20 || s.t > call) {
      work = { x: v.x + Math.cos(j) * 8, z: v.z + Math.sin(j) * 8 };
      callCreature(w, work.x, work.z);
      call = s.t + every;
      next = Math.min(next, s.t + 5);
      out.orders++;
      continue;
    }
    const set = KIND.filter((m) => s.god.skills[m]),
      x = v.x + Math.cos(j * 2.4) * 9,
      z = v.z + Math.sin(j * 2.4) * 9;
    w.moveHand(x, 8, z, DT);
    if (!w.charge(set[j % set.length])) continue;
    if (w.castCharged(x, z)) work = { x, z };
    else w.hand.charge = null;
  }
  return out;
}
if (process.argv[1]?.endsWith('egg.mjs')) {
  const every = Number(process.argv[2]) || 45,
    say = (v) => (v === undefined ? '  none' : v.toFixed(1).padStart(6));
  console.log(`An order every ${every} s. Minutes until the first stick, the egg, the hatching.`);
  for (const isle of ['tide', 'sand', 'gloam', 'crown'])
    for (const seed of [7, 11]) {
      const { at, orders, left, far, missed } = busyPlayer(startAt(isle, 'brambuck', seed), { every });
      console.log(
        `${isle.padEnd(6)}${String(seed).padEnd(3)}${say(at.stick1)}${say(at.egg)}${say(at.hatch)}   ${orders} orders, ${left} dropped, never more than ${far.toFixed(0)} away, work out of reach ${missed.toFixed(0)} s`,
      );
    }
}
