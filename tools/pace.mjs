// How long does an island last, and what does the creature look like by then? Plays a busy, sensible
// player without graphics: node tools/pace.mjs kind brambuck [island]
// With an island, it starts there as if everything before it had just been finished.
import { World } from '../js/sim/world.js';
import { ISLES } from '../js/sim/isles.js';
import { fresh } from '../js/sim/voyage.js';
import { feedback, feedbackTarget, callCreature } from '../js/sim/creature.js';
import { chooseKnack } from '../js/sim/growth.js';
import { wishInfo } from '../js/sim/wishes.js';
import { TITANS, awake } from '../js/sim/titans.js';
import { MIRACLES } from '../js/sim/miracles.js';
import { ACTIONS } from '../js/sim/brain.js';
import { dist2 } from '../js/util.js';

const KIND = ['bounty', 'rain', 'grove', 'mend', 'ward', 'lantern', 'flock', 'dawn'],
  CRUEL = ['lightning', 'fireball', 'quake', 'skyfall', 'frost'];
export function startAt(isle, species = 'brambuck', seed = 7) {
  let w = World.create({ seed, species });
  while (w.s.egg) w.rubEgg(0.5);
  w.s.wishes.lesson = 7;
  const order = Object.keys(ISLES),
    before = order.slice(0, order.indexOf(isle));
  if (!before.length) return w;
  for (const v of w.s.villages) {
    v.love = 60;
    v.faithful = true;
  }
  w.s.won = { t: 1 };
  w.s.creature.size = 2.1 + before.length * 0.75;
  w.s.creature.spurts = 7;
  for (const id of before) for (const g of ISLES[id].glyphs) w.s.god.skills[g.m] = true;
  for (const id of before.slice(1))
    w.s.atlas[id] = {
      ...fresh(id),
      villages: ISLES[id].villages.map((v) => ({ ...v, love: 60, fear: 0, faithful: true, seen: {} })),
      won: { t: 1 },
      titan: { done: 'happy' },
    };
  return w.sail(isle);
}
export function play(w, style, mins = 60, every = 14) {
  const DT = 1 / 12,
    out = [],
    c0 = () => w.s.creature;
  let next = w.s.t + 20,
    i = 0,
    handled = null,
    t0 = w.s.t,
    told = 0,
    hits = {},
    job = null,
    turn = 0;
  const good = () => (style === 'mixed' ? i % 2 === 0 : style === 'kind'),
    log = (x) => out.push(`${((w.s.t - t0) / 60).toFixed(1)}m ${x}`);
  w.on('wishDone', (e) => {
    told++;
    log(`tale ${e.id}:${e.res}`);
  });
  w.on('faithful', (v) => log(`${v.name} believes`));
  w.on('titan', (e) => {
    if (e.st !== 'hit' && e.st !== 'calmer') log(`giant ${e.st}`);
  });
  w.on('peril', (e) => {
    hits[e.st] = (hits[e.st] || 0) + 1;
  });
  w.on('knack', (e) => chooseKnack(w, e.pick[0]));
  const go = (x, z) => callCreature(w, x, z),
    cast = (m, x, z) => {
      if (!w.s.god.skills[m] || !w.charge(m)) return false;
      w.moveHand(x, 8, z, DT);
      if (!w.castCharged(x, z)) {
        w.hand.charge = null;
        go(x + 4, z + 4);
        return false;
      }
      i++;
      return true;
    };
  while (w.s.t - t0 < mins * 60 && !w.s.won) {
    w.step(DT);
    const f = feedbackTarget(w),
      c = c0(),
      T = w.s.titan;
    if (f && f.holder !== handled && !f.now) {
      handled = f.holder;
      const m = ACTIONS[f.id].moral * (style === 'cruel' ? -1 : 1);
      if (m && w.rand() < 0.6) feedback(w, m > 0 ? 1 : -1);
    }
    if (w.s.t < next) continue;
    next = w.s.t + every;
    const stone = w.s.glyphs.find((g) => !g.found && (style !== 'cruel' || w.s.isle !== 'home' || CRUEL.includes(g.m)));
    if (stone) {
      if (w.canTouch(stone.x, stone.z)) w.findGlyph(stone);
      else go(stone.x + 3, stone.z + 3);
      continue;
    }
    if (awake(T)) {
      if (dist2(c.x, c.z, T.x, T.z) > 45 || i % 3 === 0) {
        go(T.x, T.z);
        i++;
        continue;
      }
      const likes = Object.entries(TITANS[T.id].likes)
        .filter(([m]) => MIRACLES[m] && w.s.god.skills[m])
        .sort((a, b) => b[1] / (1 + (T.had[b[0]] || 0)) - a[1] / (1 + (T.had[a[0]] || 0)));
      if (cast(good() && likes.length ? likes[0][0] : w.s.god.skills.lightning ? 'lightning' : 'rain', T.x, T.z))
        continue;
    }
    // Sticks with one place until it has done two things there: a story one time, a village the next.
    if (!job || job.n >= 2 || job.tries > 6) {
      const ids = Object.keys(w.s.wishes.open),
        id = ids.length && turn % 2 && good() ? ids[turn % ids.length] : null,
        at = id && wishInfo(w, id).at,
        v = w.s.villages.find((o) => !o.faithful) || w.s.villages[turn % w.s.villages.length];
      job = at ? { x: at.x, z: at.z, r: 3, n: 0, tries: 0 } : { x: v.x, z: v.z, r: 9, n: 0, tries: 0 };
      turn++;
    }
    job.tries++;
    if (dist2(c.x, c.z, job.x, job.z) > 18) {
      go(job.x + 6, job.z + 6);
      continue;
    }
    const set = (good() ? KIND.concat(job.r === 3 ? ['gust', 'slumber', 'frost', 'fireball'] : []) : CRUEL).filter(
        (m) => w.s.god.skills[m],
      ),
      a = i * 2.4;
    if (cast(set[i % set.length], job.x + Math.cos(a) * job.r, job.z + Math.sin(a) * job.r)) job.n++;
    else i++;
  }
  const c = c0();
  return {
    won: !!w.s.won,
    mins: (w.s.t - t0) / 60,
    told,
    hits,
    out,
    line: `${w.s.isle} ${style} ${c.species}: ${w.s.won ? 'WON' : 'NOT WON'} at ${((w.s.t - t0) / 60).toFixed(1)} min, tales ${told}, creature ${c.align.toFixed(2)} size ${c.size.toFixed(1)}, giant ${w.s.titan ? `${w.s.titan.done || w.s.titan.st} calm ${w.s.titan.calm.toFixed(0)} hurt ${w.s.titan.hurt.toFixed(0)}` : '-'}, ${w.s.villages.map((o) => `${o.love.toFixed(0)}/${o.fear.toFixed(0)} pop ${o.pop}`).join(', ')}, weather ${JSON.stringify(hits)}`,
  };
}
if (process.argv[1]?.endsWith('pace.mjs')) {
  const [style = 'kind', species = 'brambuck', isle = 'home', full] = process.argv.slice(2);
  const r = play(startAt(isle, species), style, 45);
  console.log(r.line + (full ? '\n  ' + r.out.join('\n  ') : ''));
}
