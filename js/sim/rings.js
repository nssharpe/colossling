// Rings. Like a tree, your creature puts on a ring for everything new you've done together, quickly at first and then ever
// more slowly, so there's always another and the last one waits for the whole story. What a ring costs is paid only in things
// that can be done once. What the creature has been up to since the last one decides what sort of ring it is, and nothing else.
import { ACTIONS } from './brain.js';
import { ISLES } from './isles.js';
import { LESSONS } from './wishes.js';
import { awake } from './titans.js';
import { finished } from './voyage.js';
import { PART_IDS, tally, extras } from './tally.js';
import { clamp } from '../util.js';

// Where points come from. `most` is fixed, so the last ring always needs all of it. To add somewhere new, add a line.
// `later` is for places nobody can go yet: take it off when they can.
const extra = (id, most) => ({ id, most, points: (s, c) => most * clamp(c.extras[id] || 0) });
export const SOURCES = [
  { id: 'isles', most: 242, points: (s, c) => 242 * c.isles },
  extra('beads', 24),
  extra('ravel', 24),
  extra('winks', 16),
  extra('pics', 16),
  extra('letters', 16),
  extra('little', 14),
  extra('gold', 11),
  extra('hide', 7),
  { id: 'broad', most: 200, points: () => 0, later: true },
  { id: 'rest', most: 200, points: () => 0, later: true },
];
export const RINGS = 40,
  WHOLE = SOURCES.reduce((n, o) => n + o.most, 0),
  DEARER = 1.1; // what each ring costs, against the one before
const FIRST = (WHOLE * (DEARER - 1)) / (DEARER ** RINGS - 1);
// Everything the first n rings cost, all told.
export const costOf = (n) => (FIRST * (DEARER ** n - 1)) / (DEARER - 1);
export function ringsFor(points) {
  let n = 0;
  while (n < RINGS && costOf(n + 1) <= points + 1e-6) n++;
  return n;
}
// Counted afresh each time, out of what the save says has been done. Nothing can be handed in twice.
function count(s) {
  const t = tally(s),
    e = extras(s);
  return {
    t,
    e,
    isles: t.of ? t.n / t.of : 0,
    extras: Object.fromEntries(e.map((x) => [x.id, x.of ? x.n / x.of : 0])),
  };
}
// How many rings anybody could have today.
const most = () => ringsFor(SOURCES.reduce((n, o) => n + (o.later ? 0 : o.most), 0));
export const pointsOf = (s, c = count(s)) =>
  SOURCES.reduce((n, o) => n + Math.max(0, Math.min(o.most, o.points(s, c) || 0)), 0);

// ---- what sort of ring --------------------------------------------------------------------------
export const KINDS = {
  t: { id: 't', name: 'Tender' },
  w: { id: 'w', name: 'Wild' },
  b: { id: 'b', name: 'Spellbound' },
  h: { id: 'h', name: 'Showy' },
  s: { id: 's', name: 'Steady' },
};
export const KIND_IDS = Object.keys(KINDS);
// Which kind each deed is, and how much one of them says. Common things say less, or dancing would paint the lot.
const WEIGH = {
  pat_folk: ['t', 0.9],
  hug_woollop: ['t', 0.9],
  give_food: ['t', 1.2],
  give_wood: ['t', 1.2],
  cast_mend: ['t', 0.6],
  help_up: ['t', 3],
  soothe: ['t', 4],
  eat_food: ['w', 0.35],
  eat_tree: ['w', 0.5],
  eat_woollop: ['w', 1.2],
  raid_store: ['w', 1.3],
  eat_folk: ['w', 4],
  throw_rock: ['w', 1],
  throw_folk: ['w', 2.5],
  smash_house: ['w', 3],
  wrestle: ['w', 4],
  poop_village: ['w', 1.2],
  dance: ['h', 1.1],
  scare: ['h', 1.1],
  play_ball: ['h', 2.5],
  gloat: ['h', 3],
  win: ['h', 4],
  chase_murk: ['s', 3],
  poop_field: ['s', 2],
  poop_wild: ['s', 1.2],
  visit_wild: ['s', 2],
  come: ['s', 0.8],
  watch: ['s', 0.8],
  explore: ['s', 0.8],
  sleep: ['s', 1.5],
  wait: ['s', 1],
};
const sortOf = (id) => WEIGH[id] || (ACTIONS[id]?.verb === 'cast' ? ['b', 0.4] : ['s', 1]);
export const kindOfDeed = (id) => sortOf(id)[0];
// The ones brain.js has no words for.
const SAYS = {
  win: 'winning fights',
  come: 'coming when it’s called',
  watch: 'watching you work',
  explore: 'seeing what’s over there',
  sleep: 'sleeping on it',
  wait: 'waiting for you',
};
const CHORES = ['come', 'watch', 'explore', 'sleep'];
const known = (id) => Object.hasOwn(SAYS, id) || Object.hasOwn(ACTIONS, id);

// Everything it has ever done, with the quiet things and the fights it has won, which are counted elsewhere.
function doings(s) {
  const c = s.creature;
  return { ...c.did, ...c.ring?.quiet, win: s.bouts?.won || 0 };
}
const worth = (id, n) => sortOf(id)[1] * Math.max(0, n) ** 0.75;
function shares(did) {
  const k = { t: 0, w: 0, b: 0, h: 0, s: 0 };
  for (const id in did) if (did[id] > 0) k[sortOf(id)[0]] += worth(id, did[id]);
  let all = 0;
  for (const i of KIND_IDS) all += k[i] = k[i] ** 0.8;
  if (!all) return { ...k, s: 1 };
  for (const i of KIND_IDS) k[i] /= all;
  return k;
}
// Each kind is owed its share of the rings, and whichever is owed most gets the next. So a creature that mostly dances is
// mostly showy, and the odd kindness still turns up as a ring of its own.
function choose(c, did) {
  const B = c.ring,
    now = shares(did);
  let best = 's';
  for (const i of KIND_IDS) {
    B.owed[i] = (B.owed[i] || 0) + now[i];
    if (B.owed[i] > (B.owed[best] ?? -9) + 1e-9) best = i;
  }
  B.owed[best] -= 1;
  // Rings that come in together shouldn't all remember the same thing.
  const had = (id) => c.rings.slice(B.from).filter((r) => r.split(' ')[1] === id).length;
  const deed = Object.keys(did)
    .filter((id) => did[id] > 0 && sortOf(id)[0] === best && known(id))
    .map((id) => [id, worth(id, did[id]) / (1 + had(id))])
    .sort((x, y) => y[1] - x[1])[0];
  return [best, deed ? deed[0] : 'wait'];
}

// ---- handing them over --------------------------------------------------------------------------
// A ring is a few words: its kind, what it was mostly doing, and if we were there to see it, the day, the island and what
// brought it on. 't pat_folk 12 snow giants'
const write = (...a) => a.filter((x) => x !== undefined && x !== null).join(' ');
const tens = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * 1000) / 1000]));
const progress = (C) => ({
  ...Object.fromEntries(C.t.parts.map((p) => [p.id, p.n])),
  ...Object.fromEntries(C.e.map((x) => [x.id, x.n])),
});
function begin(w, C, owed) {
  const s = w.s,
    c = s.creature;
  c.rings ||= [];
  // Somebody who was playing before there were rings has a good few to come, and nobody wrote down when.
  const old = s.t > 900 && owed > 3 ? owed : 0;
  c.ring = {
    owed: {},
    from: 0,
    did: {},
    quiet: old ? { sleep: Math.ceil((s.t / 360) * 2.5) } : {},
    at: old ? progress(C) : {},
    ...(old ? { old } : {}),
  };
}
// Still being shown how everything works. Somebody who has won an island has worked it out without being told.
const learning = (s) => s.wishes?.lesson < LESSONS.length && !s.won && !finished(s);
// Not while there's anything going on that it, or you, should be attending to.
export function ringsCanCome(w) {
  const s = w.s,
    c = s.creature;
  return !(
    !c ||
    w.title ||
    s.egg ||
    learning(s) ||
    s.tussle ||
    s.trial ||
    awake(s.titan) ||
    (s.peril && (s.peril.on || s.peril.warned)) ||
    w.small?.ride ||
    w.small?.game ||
    c.buried ||
    c.anim === 'sleep' ||
    c.plan?.id === 'wrestle'
  );
}
export const SETTLE = 20; // how long somebody gets to look around first
const gap = (n) => 7 + 0.5 * n;
export function stepRings(w, dt) {
  const s = w.s,
    c = s.creature;
  if (!c) return;
  // The quiet things it does, which nobody else counts.
  if (c.ring) {
    const job = c.order?.there ? c.order : c.plan;
    if (job && job !== w.ringJob && !job.kid) {
      w.ringJob = job;
      const id = job === c.order ? 'come' : job.id;
      if (CHORES.includes(id)) c.ring.quiet[id] = (c.ring.quiet[id] || 0) + 1;
    }
  }
  const calm = ringsCanCome(w);
  if (calm) w.ringWait = (w.ringWait ?? SETTLE) - dt;
  if ((w.ringLook = (w.ringLook ?? 0) - dt) > 0) return;
  w.ringLook = 1.5;
  if (!calm || w.ringWait > 0) return;
  const C = count(s),
    due = ringsFor(pointsOf(s, C));
  if (!c.ring) begin(w, C, due);
  if (c.rings.length >= due) return;
  // One that has only just been earned waits a little, so it isn't talked over by whatever earned it.
  if (due - c.rings.length === 1 && c.ring.due !== due) {
    c.ring.due = due;
    w.ringWait = 9;
    return;
  }
  give(w, C, due);
  w.ringWait = gap(c.rings.length);
}
function give(w, C, due) {
  const s = w.s,
    c = s.creature,
    B = c.ring,
    n = c.rings.length + 1,
    all = doings(s),
    did = Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v - (B.did[k] || 0)])),
    was = stagesOf(c.rings),
    [kind, deed] = choose(c, did),
    past = n <= (B.old || 0);
  let by;
  if (!past) {
    const now = progress(C),
      most = (id) => SOURCES.find((o) => o.id === id)?.most / C.e.find((x) => x.id === id)?.of || 1;
    by = Object.keys(now)
      .map((id) => [id, (now[id] - (B.at[id] || 0)) * most(id)])
      .filter((x) => x[1] > 0)
      .sort((x, y) => y[1] - x[1])[0]?.[0];
  }
  c.rings.push(past ? write(kind, deed) : write(kind, deed, 1 + Math.floor(s.t / 360), s.isle || 'home', by));
  B.owed = tens(B.owed);
  if (n >= due || n === B.old) {
    B.at = progress(C);
    delete B.old;
  }
  if (n >= due) {
    B.did = all;
    B.from = n;
  }
  const now = stagesOf(c.rings);
  if (!(c.sad > 0)) c.glad = Math.max(c.glad || 0, now[kind] > was[kind] ? 3 : 1.4);
  w.emit('ring', { n, kind, deed, left: due - n, first: n === 1, past });
  if (now[kind] > was[kind]) w.emit('ringstage', { kind, stage: now[kind], n, ...tellStage(c, kind, now[kind]) });
  if (now.all && !was.all) w.emit('ringstage', { kind: 'all', stage: 5, n, ...tellStage(c, 'all', 1) });
}

// ---- what they do to its body -------------------------------------------------------------------
// How many rings of a kind it takes for each stage. All the islands hold is enough for LAST rings, and the fourth stages want two
// from beyond that.
export const STAGES = [2, 4, 7, 8],
  LAST = ringsFor(WHOLE - 400),
  LATE = 2;
export const kindsOf = (r) =>
  (Array.isArray(r) ? r.map((x) => (typeof x === 'string' ? x[0] : '')).join('') : typeof r === 'string' ? r : '')
    .replace(/[^twbhs]/g, '')
    .slice(0, RINGS);
// { t, w, b, h, s: 0 to 4, count: how many of each, n, all }, from a creature's rings or from the short form a picture keeps. Rubbish gives none.
export function stagesOf(rings) {
  const r = kindsOf(rings),
    out = { t: 0, w: 0, b: 0, h: 0, s: 0, count: {}, n: r.length, all: r.length >= RINGS };
  for (const k of KIND_IDS) {
    let n = 0,
      late = 0;
    for (let i = 0; i < r.length; i++)
      if (r[i] === k) {
        n++;
        if (i >= LAST) late++;
      }
    out.count[k] = n;
    out[k] = n < STAGES[0] ? 0 : n < STAGES[1] ? 1 : n < STAGES[2] ? 2 : n < STAGES[3] || late < LATE ? 3 : 4;
  }
  return out;
}
// A little bigger for every ring, and less for each than the last. Never more than an eighth.
export const ringGrowth = (n) => 1 + (0.12 * Math.log(1 + clamp(n || 0, 0, RINGS))) / Math.log(1 + RINGS);

// ---- saying so ----------------------------------------------------------------------------------
// One line for each stage, as it grows: how it looks on a creature that's good or hasn't decided, and on a wicked one.
const TELL = {
  t: [
    [
      'Moss has come up all over {n}’s back. It’s very soft, and {n} keeps leaning on things so they’ll notice.',
      'Moss has come up all over {n}’s back. It’s the kind with thorns in.',
    ],
    [
      'A small tree is growing between {n}’s shoulders. Nobody planted it.',
      'A small tree is growing between {n}’s shoulders. It came up already dead.',
    ],
    [
      'A bird has moved into the tree on {n}’s back, and the garden’s coming along nicely.',
      'Something with a beak has moved into the tree on {n}’s back. It’s the only thing {n} is polite to.',
    ],
    [
      'There are lights on {n}’s back after dark. A very small village has moved in.',
      'A very small village has moved onto {n}’s back. They say it’s the one place it can’t reach.',
    ],
  ],
  w: [
    [
      '{n} has grown a serious pair of eyebrows, and a scar or two it likes being asked about.',
      '{n} has a brow like a cliff now, and some scars. You should see the cliff.',
    ],
    [
      '{n}’s fists have gone as hard as boulders, and there are horns on the way.',
      '{n}’s fists have gone as hard as boulders, and it’s looking for something to try them on.',
    ],
    [
      'A ridge of plates has come up down {n}’s back. It can’t lie on it, and doesn’t care.',
      'A ridge of jagged plates has come up down {n}’s back. Chairs are out of the question.',
    ],
    [
      '{n} has grown a mane like a gale coming in. It moves when there isn’t any wind.',
      '{n} has grown a mane like a thunderstorm. It crackles if you get close. Don’t get close.',
    ],
  ],
  b: [
    [
      'There are markings on {n}’s arms and legs. They light up when it casts.',
      'There are markings on {n}’s arms and legs. They light up when it casts, and then they look at you.',
    ],
    [
      'Some small stones have started going around {n}. It didn’t ask them to.',
      'Some small stones have started going around {n}. They used to be bigger stones.',
    ],
    [
      'A ring of light has settled around {n}. It hums a little, in tune.',
      'A ring of light has settled around {n}. It hums a little, and not in tune.',
    ],
    [
      '{n} has its own weather now. It’s only a small cloud, but it’s very loyal.',
      '{n} has its own weather now. It’s always the same weather.',
    ],
  ],
  h: [
    [
      '{n} has come up with a crest. It has been practicing tossing its head.',
      '{n} has come up with a crest. Nobody has dared to laugh at it, and {n} has checked.',
    ],
    [
      '{n} has grown a plume on its tail, and now has to go through doors twice.',
      '{n} has grown a plume on its tail, and will be sweeping out of places from now on.',
    ],
    [
      'There are ribbons of color streaming off {n}’s sides. It walks more slowly, so you can see them.',
      'There are ribbons of color streaming off {n}’s sides. It walks more slowly, so nobody can pretend they didn’t see.',
    ],
    [
      '{n} has grown a great fan, and it opens when {n} dances. This is going to be a long evening.',
      '{n} has grown a great fan, and it opens when {n} dances. Clapping is not optional.',
    ],
  ],
  s: [
    [
      '{n}’s shoulders have filled out, and they’ve got bark on them.',
      '{n}’s shoulders have filled out, and they’ve gone to stone.',
    ],
    [
      'The bark on {n}’s shoulders has grown over in layers. Things bounce off it. {n} doesn’t notice.',
      'The stone on {n}’s shoulders has grown over in layers. Things bounce off it. {n} remembers who threw them.',
    ],
    [
      'There’s lichen on {n}, and roots down its arms. It has always been here, as far as the birds know.',
      'There’s lichen on {n}, and roots down its arms. When it stands still, they start looking for the ground.',
    ],
    [
      'A cairn has piled up on {n}’s shoulder, with a lantern in it. People have started using it to find their way home.',
      'A cairn has piled up on {n}’s shoulder, with a lantern in it. People have started using it to know which way not to go.',
    ],
  ],
  all: [
    [
      'A star has come down to live with {n}. It says it could see the rings from up there.',
      'A star came down to have a look at {n}. It’s on a chain now.',
    ],
  ],
};
// The short name of each stage, for the panel.
export const STAGE_NAMES = {
  t: ['Moss', 'A tree', 'A garden', 'A village'],
  w: ['Brows', 'Fists', 'A ridge', 'A mane'],
  b: ['Markings', 'Stones', 'A ring of light', 'Weather'],
  h: ['A crest', 'A plume', 'Ribbons', 'A fan'],
  s: ['Bark', 'More bark', 'Roots', 'A cairn'],
};
export const WICKED = -0.12; // where its looks start to turn
function tellStage(c, kind, stage) {
  const bad = c.align < WICKED;
  return { text: TELL[kind][stage - 1][bad ? 1 : 0].replaceAll('{n}', c.name), tone: bad ? 'bad' : 'good' };
}
const BROUGHT = {
  villages: 'a village came around',
  stories: 'somebody got their wish',
  giants: 'a giant was settled',
  rivals: 'you’d met another hand',
  miracles: 'you learned a miracle',
  medals: 'you won a medal',
  shells: 'you found a singing shell',
  doors: 'an old door opened',
  knots: 'you undid a Knot',
  wild: 'something wild moved in',
  town: 'a village built something new',
  finery: 'there was something new to wear',
  beads: 'you found a lost bead',
  winks: 'you caught a wink in its dreams',
  pics: 'you took a picture from the list',
  hide: 'you won at hide and seek',
  ravel: 'you’d gotten further down the Ravel',
  letters: 'you answered a letter',
  gold: 'you won some gold thread',
  little: 'the little one was growing up',
};
const sayDeed = (id) => SAYS[id] || ACTIONS[id]?.say || SAYS.wait;
// What can be told about ring i, counting from 0. It only says what was written down.
export function ringInfo(c, i) {
  const r = c?.rings?.[i];
  if (!r) return null;
  const [k, deed, day, isle, by] = r.split(' '),
    dated = day !== undefined;
  const when = !dated
    ? 'From before anybody was counting.'
    : `Day ${day}, on ${ISLES[isle].name}${BROUGHT[by] ? `, when ${BROUGHT[by]}` : ''}.`;
  // A kind can be owed a ring for what was done before the last one, and then no deed since then explains it.
  const text = k !== 's' && (deed === 'wait' || !known(deed)) ? 'Left over from earlier.' : `Mostly ${sayDeed(deed)}.`;
  return { n: i + 1, kind: k, name: KINDS[k].name, text, when };
}
// What the next one is waiting for. { n, of: how much of it there is so far, text }, or null when it has them all.
export function nextRing(s) {
  const c = s.creature,
    n = c?.rings?.length || 0;
  if (!c || n >= RINGS) return null;
  const C = count(s),
    p = pointsOf(s, C),
    due = ringsFor(p),
    it = `Ring ${n + 1}`;
  if (learning(s)) return { n: n + 1, of: 0, text: 'The first one comes once you’ve been through the lessons.' };
  if (due > n)
    return {
      n: n + 1,
      of: 1,
      text: due - n > 1 ? `${due - n} more are on their way, one at a time.` : 'The next one’s on its way.',
    };
  const need = Math.max(1, Math.ceil(costOf(n + 1) - p)),
    ideas = C.t.parts
      .filter((x) => x.n < x.of && !x.hidden && WAITING[x.id])
      .sort((a, b) => b.of - b.n - (a.of - a.n))
      .slice(0, 3)
      .map((x) => WAITING[x.id]),
    more = C.e.some((x) => x.n < x.of);
  const text =
    n >= most() && (ideas.length || more)
      ? `${it} wants more than these islands have left. Whatever you finish here still counts toward it.`
      : ideas.length
        ? `${it} wants about ${need === 1 ? 'one more thing' : `${need} more things`} you’ve never done before, like ${ideas.length > 1 ? `${ideas.slice(0, -1).join(', ')} or ${ideas.at(-1)}` : ideas[0]}. Doing something again doesn’t count.`
        : more
          ? `${it} wants things you’ve never done before, and there aren’t many left. Your progress list knows which.`
          : `${it} is waiting for something new, and there’s nothing new left on these islands.`;
  return { n: n + 1, of: clamp((p - costOf(n)) / (costOf(n + 1) - costOf(n))), text };
}
const WAITING = {
  villages: 'winning over a village',
  stories: 'granting a wish',
  giants: 'settling a giant',
  rivals: 'dealing with another hand',
  miracles: 'learning a miracle',
  medals: 'winning a medal',
  shells: 'finding a singing shell',
  doors: 'opening an old door',
  knots: 'undoing a Knot',
  wild: 'having something wild move in',
  town: 'putting up a kind of building you haven’t built',
  finery: 'finding something new to wear',
};

// ---- what a save file says -----------------------------------------------------------------------
const PARTS = new Set([...PART_IDS, ...SOURCES.map((o) => o.id)]);
function tidyRing(r) {
  if (typeof r !== 'string') return null;
  const [k, deed, day, isle, by] = r.slice(0, 80).split(' ');
  if (!Object.hasOwn(KINDS, k)) return null;
  const d = known(deed) ? deed : 'wait',
    n = Number(day);
  if (!Number.isInteger(n) || n < 1 || n > 1e6 || !Object.hasOwn(ISLES, isle)) return write(k, d);
  return write(k, d, n, isle, PARTS.has(by) ? by : undefined);
}
const numbers = (o, ok, lo = 0) =>
  Object.fromEntries(
    Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {})
      .filter(([k, v]) => ok(k) && Number.isFinite(v))
      .slice(0, 80)
      .map(([k, v]) => [k, Math.max(lo, v)]),
  );
// However few things the file says have been done, the rings it has are its own, and stay.
export function tidyRings(s) {
  const c = s.creature;
  if (!c) return;
  if (c.rings !== undefined)
    c.rings = (Array.isArray(c.rings) ? c.rings : []).map(tidyRing).filter(Boolean).slice(0, RINGS);
  if (c.ring === undefined) return;
  const B = c.ring && typeof c.ring === 'object' && !Array.isArray(c.ring) ? c.ring : null;
  c.rings ||= [];
  if (!B) return void delete c.ring;
  const whole = (v) => (Number.isInteger(v) && v >= 0 ? Math.min(v, RINGS) : 0);
  c.ring = {
    owed: Object.fromEntries(KIND_IDS.map((k) => [k, clamp(Number.isFinite(B.owed?.[k]) ? B.owed[k] : 0, -2, 2)])),
    from: whole(B.from),
    did: numbers(B.did, known),
    quiet: numbers(B.quiet, (k) => CHORES.includes(k)),
    at: numbers(B.at, (k) => PARTS.has(k)),
    ...(whole(B.old) > c.rings.length ? { old: whole(B.old) } : {}),
    ...(whole(B.due) ? { due: whole(B.due) } : {}),
  };
}
