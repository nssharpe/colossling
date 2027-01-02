// The Long Ravel: every Knot behind the doors is tied to one old rope, and the rope goes down. A floor for each turn of it, two
// Knots on each floor, and undoing either one lets you down to the next. The Knots get hard quickly and stay that way. Also in
// here: hints, which are the same everywhere (a few at a time, and they come back), and gold thread, for doing without them.
import { KNOTS, KINDS, TOP, turned } from './knots.js';
import { POOL } from './raveldata.js';
import { giveFinery } from './growth.js';
import { givePaint, remember } from './play.js';
import { giveWhelk, looseWhelks, SHELF } from './whelks.js';

export const FLOORS = 32,
  LANDING = 4,
  HINTS = 5,
  REST = 240; // REST: how many seconds at a Knot it takes for a hint to come back
const MOST = 9999,
  ORDER = ['glimmer', 'stitch', 'bells', 'runnel', 'slide', 'shade', 'mobile']; // quick ones and slow ones, turn about
export const isLanding = (f) => f % LANDING === 0;
// What each stretch of four floors is called.
export const STRETCH = [
  'Loose Ends',
  'The Slack',
  'The Kinks',
  'The Tangle',
  'The Snarl',
  'The Hard Lay',
  'The Strain',
  'The Last Turns',
];
export const stretch = (f) => STRETCH[Math.floor((f - 1) / LANDING)] || 'Below the End';

// ---- which Knots are on which floor ---------------------------------------------------------------------------------
// Four floors take in all seven kinds, so whatever a level adds, you've met it in every kind before the next level starts.
// Mirrors and mobiles are over sooner than the rest at the same level, so down here they run a level ahead. Otherwise every few floors would be a rest.
const levelOf = (f, kind) =>
  Math.min(
    TOP,
    (f < 3 ? 3 : [4, 5, 6, 7, 8, 8, 9, 9][Math.floor((f - 1) / LANDING)]) +
      (kind === 'glimmer' || kind === 'mobile' ? 1 : 0),
  );
// The kinds go round in pairs, and then each four floors are put in order, so that it gets harder all the way to the landing (the numbers are from tools/knotplayers.mjs).
const TURN = [
  [0, 1, 3, 2],
  [2, 1, 3, 0],
  [2, 0, 1, 3],
  [0, 3, 2, 1],
  [3, 1, 2, 0],
  [1, 2, 0, 3],
  [2, 0, 1, 3],
  [1, 0, 2, 3],
];
const SLOTS = [];
for (let f = 1; f <= FLOORS; f++)
  for (const side of [0, 1]) {
    const q = Math.floor((f - 1) / LANDING),
      p = q * LANDING + TURN[q][(f - 1) % LANDING],
      kind = f === FLOORS ? ['stitch', 'glimmer'][side] : ORDER[(p * 2 + side) % ORDER.length];
    SLOTS.push({ f, side, kind, lv: levelOf(f, kind) });
  }
// Spread along each level's list, easiest first, so the second half of a level is harder than the first.
for (const a of SLOTS) {
  const all = SLOTS.filter((b) => b.kind === a.kind && b.lv === a.lv);
  a.i = (n) => Math.min(n - 1, Math.round(((all.indexOf(a) + 0.5) / all.length) * n - 0.5));
}
// Left to that, the last two floors jump to several times as hard as the one before. These lead down to the bottom steadily instead (about 2400, 5000, 7300).
for (const [f, kind, i] of [
  [FLOORS - 1, 'slide', 4],
  [FLOORS, 'glimmer', 10],
])
  SLOTS.find((a) => a.f === f && a.kind === kind).i = () => i;
// The two Knots on a floor: { key, f (which floor), kind, lv, def }. Past the last planned floor they're the hardest ones there are, turned about.
const made = new Map();
export function floorKnots(f) {
  if (made.has(f)) return made.get(f);
  const out = [0, 1].map((side) => {
    const key = `${f}${'ab'[side]}`;
    if (f <= FLOORS) {
      const q = SLOTS[(f - 1) * 2 + side],
        P = POOL[q.kind][q.lv];
      return { key, f, kind: q.kind, lv: q.lv, def: P[q.i(P.length)] };
    }
    const k = (f - FLOORS - 1) * 2 + side,
      kind = ORDER[(k + 1) % ORDER.length],
      lv = f % LANDING === 1 && kind !== 'glimmer' && kind !== 'mobile' ? TOP - 1 : TOP,
      P = POOL[kind][lv],
      j = Math.floor(k / ORDER.length);
    return { key, f, kind, lv, def: turned(P[(j * 3 + 1) % P.length], 1 + ((Math.floor(j / P.length) + j) % 7)) };
  });
  if (made.size > 40) made.clear();
  made.set(f, out);
  return out;
}
// Any Knot with a name of its own: one behind a door, or one on a floor ('12b').
export function theKnot(key) {
  if (Object.hasOwn(KNOTS, key)) {
    const K = KNOTS[key];
    return { key, kind: K.def.f, lv: K.lv, def: K.def, name: K.name, isle: K.isle, door: true };
  }
  const m = /^([1-9]\d{0,3})([ab])$/.exec(key);
  return m ? floorKnots(+m[1])[m[2] === 'b' ? 1 : 0] : null;
}

// ---- where you've got to ---------------------------------------------------------------------------------------------
// n: floors undone. at: the floor you were last looking at. gold: the floors done without a hint. hints: how many you have left, and
// wait: seconds toward the next. helped: Knots you've had a hint on and haven't undone yet. left: the one you were in the middle of.
export const newRavel = () => ({ n: 0, at: 1, gold: [], hints: HINTS, wait: 0, helped: [] });
export const doorsDone = (s, isle) => Object.keys(KNOTS).filter((k) => KNOTS[k].isle === isle && s.knots?.[k]).length;
// The rope shows once any island's three are undone.
export const ravelOpen = (s) =>
  (s.ravel?.n || 0) > 0 || [...new Set(Object.values(KNOTS).map((k) => k.isle))].some((id) => doorsDone(s, id) >= 3);
export const goldCount = (s) => (s.ravel?.gold.length || 0) + Object.values(s.knots || {}).filter((k) => k.gold).length;
export const canVisit = (s, f) => Number.isInteger(f) && f >= 1 && f <= s.ravel.n + 1;

// ---- hints -----------------------------------------------------------------------------------------------------------
export const wasHelped = (s, key) => s.ravel.helped.includes(key);
// `go` is the go you're having at it and `at` how it stands: asking twice about the same spot is one hint, not two.
export function useHint(s, key, go = {}, at = null) {
  const R = s.ravel;
  if (at !== null && go.told === at) return true;
  if (R.hints <= 0) return false;
  go.told = at;
  R.hints--;
  if (!R.helped.includes(key)) R.helped.push(key);
  if (R.helped.length > 60) R.helped.shift();
  return true;
}
// Time spent at a Knot brings them back, one by one, so being stuck is never the end of it. True when one has.
export function restHints(s, dt) {
  const R = s.ravel;
  if (R.hints >= HINTS) {
    R.wait = 0;
    return false;
  }
  R.wait += dt;
  if (R.wait < REST) return false;
  R.wait = 0;
  R.hints++;
  return true;
}

// ---- prizes ---------------------------------------------------------------------------------------------------------
// What's waiting on each landing. Every one has a picture somewhere: worn, painted on, built with, or up in the Spire.
export const PRIZES = {
  4: {
    paint: 'plaits',
    name: 'Plaits',
    what: 'body paint',
    text: 'Three colors of rope, over and under, all the way round.',
  },
  8: {
    deco: 'knotgarden',
    name: 'Knot garden',
    what: 'for the island you’re shaping',
    text: 'A little hedge that goes under itself. Somebody has to trim it. Not you.',
  },
  12: {
    finery: 'deeplamps',
    name: 'String of deep lanterns',
    what: 'for your creature to wear',
    text: 'They were burning when you found them. Nobody has said how long.',
  },
  16: {
    deco: 'well',
    name: 'Bottomless well',
    what: 'for the island you’re shaping',
    text: 'Something down there is humming. It knows the tune, so it’s probably all right.',
  },
  20: {
    paint: 'glowworms',
    name: 'Glowworms',
    what: 'body paint that moves',
    text: 'They go for a walk every so often, and come back to where they were.',
  },
  24: {
    deco: 'merrygoround',
    name: 'Merry-go-round',
    what: 'for the island you’re shaping',
    text: 'Tied down for years. It has a lot of going round to catch up on.',
  },
  28: {
    deco: 'skyrope',
    name: 'Sky rope',
    what: 'for the island you’re shaping',
    text: 'The other end of the Ravel. It goes up instead. Nobody has found the top.',
  },
  32: {
    finery: 'firstknot',
    name: 'The First Knot',
    what: 'for your creature to wear, and for the shelf in the Spire',
    text: 'A bow. Double, with even loops. It’s the only one that was ever tied to help.',
  },
};
export const PRIZE_AT = Object.keys(PRIZES).map(Number);
export const prizeDeco = (s) =>
  PRIZE_AT.filter((f) => f <= (s.ravel?.n || 0) && PRIZES[f].deco).map((f) => PRIZES[f].deco);
export const prizeFloor = (k) => PRIZE_AT.find((f) => Object.values(PRIZES[f]).includes(k));
// The next landing with something on it. Past the last of the planned ones there's always the next landing down.
export const nextLanding = (n) => (Math.floor(n / LANDING) + 1) * LANDING;
// Every floor leaves you room for a little more Wonder, for good: 2, and on the landings 6, then 8, then 10, up to 20 at the bottom. Below that
// it's a steady 1, and 4 on the landings. Plain Wonder would be no prize at all, since anybody who gets this far is full to the brim already.
export const payOf = (f) => ({
  room: isLanding(f) ? (f > FLOORS ? 4 : 4 + f / 2) : f > FLOORS ? 1 : 2,
  shells: isLanding(f) ? (f > FLOORS ? 2 : 1) : f % LANDING === 2 ? 1 : 0,
});
const ROOM = [0];
for (let f = 1; f <= FLOORS; f++) ROOM.push(ROOM[f - 1] + payOf(f).room);
// How much more Wonder you can hold for having come down this far. (world.js, stepWonder)
export function roomFor(s) {
  const n = s.ravel?.n || 0,
    m = Math.max(0, n - FLOORS);
  return ROOM[Math.min(n, FLOORS)] + m + Math.floor(m / LANDING) * 3;
}
// Undone. `clean` when it took no hints, and `key` is which of the two it was. A floor only ever pays once, and only the deepest one can. Gives back what it gave you.
export function floorDone(w, f, clean, key = null) {
  const s = w.s,
    R = s.ravel,
    fresh = f === R.n + 1,
    gold = clean && !R.gold.includes(f) && f <= R.n + (fresh ? 1 : 0);
  if (!canVisit(s, f)) return { fresh: false, gold: false };
  if (gold && R.gold.length < 4000) {
    R.gold.push(f);
    R.gold.sort((a, b) => a - b);
  }
  R.helped = R.helped.filter((k) => k !== key);
  if (R.left && parseInt(R.left.key, 10) === f) delete R.left;
  if (!fresh) {
    if (gold) w.emit('goldthread', { n: goldCount(s) });
    return { fresh: false, gold };
  }
  R.n = f;
  const pay = payOf(f),
    P = PRIZES[f] || null;
  s.god.max = (s.god.max || 100) + pay.room;
  s.god.wonder = isLanding(f) ? Math.max(s.god.wonder, s.god.max) : s.god.wonder + pay.room;
  R.hints = isLanding(f) ? HINTS : Math.min(HINTS, R.hints + 1);
  const shells = [];
  for (let i = 0; i < pay.shells && ((s.shelf || []).length < SHELF || looseWhelks(w).length < 12); i++)
    shells.push(giveWhelk(w)); // no burying the Spire in them
  if (P) {
    give(w, P);
    remember(w, `ravel${f}`, f === FLOORS ? 'The First Knot of all came undone' : `Floor ${f} of the Ravel: ${P.name}`);
  }
  w.emit('ravel', { f, prize: P, gold });
  if (gold) w.emit('goldthread', { n: goldCount(s) });
  return { fresh: true, gold, room: pay.room, full: isLanding(f), shells, prize: P };
}
function give(w, P) {
  if (P.paint) givePaint(w, P.paint);
  if (P.finery) giveFinery(w, P.finery, true);
}
// Behind a door: the same rule for gold thread, and one hint back the first time.
export function doorDone(s, id, clean, fresh) {
  const R = s.ravel,
    K = s.knots[id],
    i = R.helped.indexOf(id),
    gold = clean && !!K && !K.gold;
  if (i >= 0) R.helped.splice(i, 1);
  if (gold) K.gold = true;
  if (fresh) R.hints = Math.min(HINTS, R.hints + 1);
  if (R.left?.key === id) delete R.left;
  return gold;
}

// ---- saving ---------------------------------------------------------------------------------------------------------
// The Knot you're in the middle of is kept as the moves you've made, and made again when you come back, so a bad save can only make bad moves.
const okMove = (m) => Number.isInteger(m) || (Array.isArray(m) && m.length === 2 && m.every(Number.isInteger));
export function keepPlace(s, key, moves) {
  if (moves.length > 800 && s.ravel.left?.key === key) return;
  if (!moves.length) {
    if (s.ravel.left?.key === key) delete s.ravel.left;
    return;
  }
  s.ravel.left = { key, m: moves.slice(0, 800) };
}
export function replay(d, moves) {
  const F = KINDS[d.f],
    s = F.start(d),
    out = [];
  for (const m of moves) if (okMove(m) && !F.done(d, s) && F.play(d, s, m) !== false) out.push(m);
  return F.done(d, s) ? null : { s, moves: out };
}
export function tidyRavel(s) {
  const o = s.ravel && typeof s.ravel === 'object' && !Array.isArray(s.ravel) ? s.ravel : {},
    whole = (v, lo, hi, d) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : d),
    R = newRavel();
  R.n = whole(o.n, 0, MOST - 1, 0);
  R.at = whole(o.at, 1, R.n + 1, R.n + 1);
  R.hints = whole(o.hints, 0, HINTS, HINTS);
  R.wait = Number.isFinite(o.wait) ? Math.max(0, Math.min(REST, o.wait)) : 0;
  const ok = (k) =>
    typeof k === 'string' && (Object.hasOwn(KNOTS, k) || (/^[1-9]\d{0,3}[ab]$/.test(k) && parseInt(k, 10) <= R.n + 1));
  R.gold = [...new Set((Array.isArray(o.gold) ? o.gold : []).filter((f) => Number.isInteger(f) && f >= 1 && f <= R.n))]
    .sort((a, b) => a - b)
    .slice(0, 4000);
  R.helped = [...new Set((Array.isArray(o.helped) ? o.helped : []).filter(ok))].slice(-60);
  if (o.left && ok(o.left.key) && Array.isArray(o.left.m)) {
    const m = o.left.m.slice(0, 800).filter(okMove);
    if (m.length) R.left = { key: o.left.key, m };
  }
  s.ravel = R;
  // Whatever the landings above have given is yours, even if the save lost it on the way.
  for (const f of PRIZE_AT)
    if (f <= R.n) {
      const P = PRIZES[f];
      for (const [k, id] of [
        ['paints', P.paint],
        ['bag', P.finery],
      ])
        if (id) {
          if (!Array.isArray(s[k])) s[k] = [];
          if (!s[k].includes(id)) s[k].push(id);
        }
    }
}
