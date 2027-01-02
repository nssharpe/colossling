// How much of everything has been done. Works on any saved game, whichever island it's on and however old it is.
// Each thing counts once, and either way of settling it counts: a giant made happy and a giant beaten are both a giant settled.
import { LETTER_IDS, answered } from './letters.js';
import { ISLES } from './isles.js';
import { MIRACLES } from './miracles.js';
import { TITANS } from './titans.js';
import { TRIALS } from './trials.js';
import { TOWN } from './town.js';
import { FINERY } from './growth.js';
import { RIVALS } from './rivals.js';
import { KNOTS } from './knots.js';
import { WILD_IDS } from './unmade.js';
import { ASK_IDS } from './snaps.js';
import { winksAll } from './winks.js';
import { FLOORS, goldCount, ravelOpen } from './ravel.js';
import { littleExtra } from './little.js';

const IDS = Object.keys(ISLES),
  MEDALS = ['bronze', 'silver', 'gold'];
const on = (s) => s.isle || 'home',
  part = (s, id) => (on(s) === id ? s : s.atlas?.[id]); // the oldest saves knew of only one island
const told = (s, id) =>
  Object.keys((on(s) === id ? s.wishes : s.atlas?.[id]?.tales)?.done || {}).filter((t) => ISLES[id].tales.includes(t))
    .length;
const ever = (s, k) => (Array.isArray(s.ever?.[k]) ? s.ever[k] : []);
// A village that believed once has been won, even if it has wandered off since.
const won = (s, id) => {
  const p = part(s, id);
  return ISLES[id].villages.filter(
    (v) => p?.won || ever(s, 'v').includes(v.id) || p?.villages?.some((o) => o.id === v.id && o.faithful),
  ).length;
};
const built = (s) =>
  Object.keys(TOWN).filter(
    (k) =>
      ever(s, 'b').includes(k) ||
      IDS.some((id) => part(s, id)?.buildings?.some((b) => b.kind === k && b.progress >= 1)),
  );
const medal = (s, t) => clampMedal(s.medals?.[t]?.medal);
const clampMedal = (m) => (Number.isFinite(m) ? Math.max(0, Math.min(3, Math.floor(m) + 1)) : 0);
const list = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0]);

// The names of islands nobody has sailed to stay a secret.
export const seen = (s, id) => !!part(s, id);
function where(s, n, of) {
  const out = [],
    far = IDS.filter((id) => !seen(s, id) && of(id) > 0).length;
  for (const id of IDS) if (seen(s, id) && n(id) < of(id)) out.push(`${ISLES[id].name} (${of(id) - n(id)})`);
  if (far) out.push(far === 1 ? 'an island you haven’t been to' : `${far} islands you haven’t been to`);
  return out.length ? `Left: ${list(out)}.` : '';
}

const PARTS = {
  villages: { name: 'Villages won over', isle: (s, id) => [won(s, id), ISLES[id].villages.length] },
  stories: { name: 'Wishes granted', isle: (s, id) => [told(s, id), ISLES[id].tales.length] },
  giants: {
    name: 'Giants settled',
    isle: (s, id) => [
      ISLES[id].titan && (part(s, id)?.titan?.done || s.verses?.includes(ISLES[id].titan)) ? 1 : 0,
      ISLES[id].titan ? 1 : 0,
    ],
  },
  rivals: {
    name: 'Other hands met and dealt with',
    hidden: (s) => !Object.keys(s.rivals || {}).length && !IDS.some((id) => part(s, id)?.rival),
    count: (s) => [Object.keys(RIVALS).filter((r) => s.rivals?.[r]).length, Object.keys(RIVALS).length],
    left: () => 'They turn up on the first three islands you sail to.',
  },
  miracles: {
    name: 'Miracles learned',
    count: (s) => [Object.keys(MIRACLES).filter((m) => s.god?.skills?.[m]).length, Object.keys(MIRACLES).length],
    left: (s) =>
      where(
        s,
        (id) => part(s, id)?.glyphs?.filter((g) => g.found).length || 0,
        (id) => ISLES[id].glyphs.length,
      ),
  },
  medals: {
    name: 'Challenge medals',
    isle: (s, id) => [ISLES[id].trials.reduce((n, t) => n + medal(s, t), 0), ISLES[id].trials.length * 3],
    left: (s) => {
      const out = IDS.filter((id) => seen(s, id))
        .flatMap((id) => ISLES[id].trials)
        .filter((t) => medal(s, t) < 3)
        .map((t) => `${TRIALS[t].name}${medal(s, t) ? ` (${MEDALS[medal(s, t) - 1]} so far)` : ''}`);
      return out.length
        ? `Bronze, silver and gold each count. Still to win: ${list(out)}.`
        : 'The rest are on islands you haven’t been to.';
    },
  },
  shells: {
    name: 'Singing shells',
    isle: (s, id) => {
      const q = part(s, id)?.shells;
      return [q?.filter((g) => g.found).length || 0, q?.length || 5];
    },
  },
  doors: { name: 'Old doors opened', isle: (s, id) => [part(s, id)?.spots?.door?.open ? 1 : 0, 1] },
  knots: {
    name: 'Knots undone',
    hidden: (s) => !IDS.some((id) => part(s, id)?.spots?.door?.open) && !Object.keys(s.knots || {}).length,
    isle: (s, id) => [
      Object.keys(KNOTS).filter((k) => KNOTS[k].isle === id && s.knots?.[k]).length,
      Object.values(KNOTS).filter((k) => k.isle === id).length,
    ],
  },
  wild: {
    name: 'Wild things moved in',
    hidden: (s) => !Object.keys(s.knots || {}).length,
    count: (s) => [WILD_IDS.filter((id) => s.own?.met?.[id]).length, WILD_IDS.length],
    left: () => 'The field guide, on the island you’re shaping, has a clue for each.',
  },
  town: {
    name: 'Kinds of village building',
    count: (s) => [built(s).length, Object.keys(TOWN).length],
    left: (s) =>
      `Not built yet: ${list(
        Object.keys(TOWN)
          .filter((k) => !built(s).includes(k))
          .map((k) => TOWN[k].name.toLowerCase()),
      )}. Click a village that believes in you.`,
  },
  finery: {
    name: 'Things to wear',
    count: (s) => [
      Object.keys(FINERY).filter((f) => !FINERY[f].deep && s.bag?.includes(f)).length,
      Object.keys(FINERY).filter((f) => !FINERY[f].deep).length,
    ],
    left: () => 'Find all five shells on an island, or win silver in some of the challenges.',
  },
};
export const PART_IDS = Object.keys(PARTS);

// { n, of, pct, parts: [{ id, name, n, of, left, hidden }], isles: { id: { n, of, pct } } }. It only says 100 when there's nothing left.
export const share = (n, of) => (n >= of ? 100 : Math.min(99, Math.floor((n / of) * 100)));
export function tally(s) {
  const isles = Object.fromEntries(IDS.map((id) => [id, { n: 0, of: 0 }])),
    parts = [];
  let n = 0,
    of = 0;
  for (const id of PART_IDS) {
    const P = PARTS[id];
    let a = 0,
      b = 0;
    if (P.isle)
      for (const i of IDS) {
        const [x, y] = P.isle(s, i);
        a += x;
        b += y;
        isles[i].n += x;
        isles[i].of += y;
      }
    else [a, b] = P.count(s);
    parts.push({
      id,
      name: P.name,
      n: a,
      of: b,
      hidden: !!P.hidden?.(s),
      left:
        a >= b
          ? ''
          : P.left
            ? P.left(s)
            : where(
                s,
                (i) => P.isle(s, i)[0],
                (i) => P.isle(s, i)[1],
              ),
    });
    n += a;
    of += b;
  }
  for (const i of IDS) isles[i].pct = share(isles[i].n, isles[i].of);
  return { n, of, pct: share(n, of), parts, isles };
}

// For fun: these have a count of their own and never change the number at the top.
export function extras(s) {
  const T = s.tiny,
    b = Object.values(T?.beads || {}).reduce((a, v) => {
      for (let i = 0; i < 7; i++) a += (v >> i) & 1;
      return a;
    }, 0),
    n = (o) => Object.keys(o || {}).length;
  return [
    { id: 'beads', name: 'Lost beads', n: b, of: 49 },
    { id: 'winks', name: 'Winks, in its dreams', n: winksAll(s), of: 40 },
    { id: 'pics', name: 'Pictures on your list', n: n(T?.asks), of: ASK_IDS.length },
    { id: 'hide', name: 'Islands you’ve won hide and seek on', n: n(T?.hide), of: 7 },
    {
      id: 'ravel',
      name: s.ravel && ravelOpen(s) ? 'Floors down the Ravel' : 'Something under the doors',
      n: Math.min(FLOORS, s.ravel?.n || 0),
      of: FLOORS,
    },
    { id: 'letters', name: 'Letters answered', n: answered(s), of: LETTER_IDS.length },
    { id: 'gold', name: 'Gold thread, for Knots undone without a hint', n: Math.min(53, goldCount(s)), of: 53 },
    littleExtra(s),
  ];
}

// Some things can be lost again, so the ones that count are written down the moment they happen.
export function stepEver(w, dt) {
  w.everT = (w.everT ?? 0) - dt;
  if (w.everT > 0) return;
  w.everT = 2;
  const s = w.s,
    E = (s.ever ||= { v: [], b: [] });
  for (const v of s.villages) if (v.faithful && !E.v.includes(v.id)) E.v.push(v.id);
  for (const b of s.buildings) if (TOWN[b.kind] && b.progress >= 1 && !E.b.includes(b.kind)) E.b.push(b.kind);
}
export function tidyEver(s) {
  const known = new Set(IDS.flatMap((id) => ISLES[id].villages.map((v) => v.id))),
    keep = (k, ok) => [...new Set(ever(s, k).filter(ok))];
  s.ever = {
    v: keep('v', (v) => known.has(v)),
    b: keep('b', (b) => Object.hasOwn(TOWN, b)),
    ...(s.ever?.all === true ? { all: true } : {}),
  };
  for (const id of IDS) {
    const p = part(s, id);
    for (const v of p?.villages || [])
      if ((v.faithful || p.won) && known.has(v.id) && !s.ever.v.includes(v.id)) s.ever.v.push(v.id);
    for (const b of p?.buildings || [])
      if (Object.hasOwn(TOWN, b.kind) && b.progress >= 1 && !s.ever.b.includes(b.kind)) s.ever.b.push(b.kind);
  }
}
