// Going from island to island. One island is awake; the rest are folded up small in s.atlas.
import { ISLES } from './isles.js';
import { ownOpen } from './unmade.js';

// Everything that belongs to an island rather than to you or your creature.
const HERE = [
  'villages',
  'folk',
  'things',
  'buildings',
  'fields',
  'clouds',
  'charms',
  'glyphs',
  'shells',
  'won',
  'titan',
  'peril',
  'spots',
  'rival',
];
export const fresh = (id) => ({
  villages: [],
  folk: [],
  things: [],
  buildings: [],
  fields: [],
  clouds: [],
  charms: [],
  won: null,
  titan: null,
  peril: null,
  spots: {},
  rival: null,
  glyphs: ISLES[id].glyphs.map((g) => ({ ...g, found: false })),
  shells: [],
});

// Trees and rocks are most of a save, and all alike, so they're stored as plain rows of numbers.
const round = (n) => Math.round(n * 1000) / 1000;
const PLAIN = { tree: ['id', 'x', 'z', 'size', 'ry', 'type', 'grow'], rock: ['id', 'x', 'z', 'size', 'ry'] };
const isPlain = (t) => PLAIN[t.kind] && t.mode === 'rest' && !(t.burn > 0) && !t.item && !t.fixture;
export function squeeze(part) {
  const rows = { tree: [], rock: [] },
    rest = [];
  for (const t of part.things)
    if (isPlain(t)) rows[t.kind].push(PLAIN[t.kind].map((k) => round(t[k] || 0)));
    else rest.push(t);
  part.things = rest;
  part.rows = rows;
  return part;
}
export function unsqueeze(part, heightAt) {
  if (!part.rows) return part;
  for (const kind of Object.keys(PLAIN))
    for (const row of part.rows[kind] || []) {
      const t = { kind, vx: 0, vy: 0, vz: 0, mode: 'rest', burn: 0 };
      PLAIN[kind].forEach((k, i) => {
        t[k] = row[i] || 0;
      });
      t.y = Math.max(0, heightAt(t.x, t.z));
      if (kind === 'tree') t.hp = 1;
      part.things.push(t);
    }
  delete part.rows;
  return part;
}

// How each island stands: { visited, villages won, how many there are, giant settled, done }.
export function progress(s, id) {
  const isle = ISLES[id],
    here = s.isle === id ? s : s.atlas[id];
  if (!here) return { visited: false, won: 0, of: isle.villages.length, giant: null, done: false };
  const won = here.villages.filter((v) => v.faithful).length,
    giant = isle.titan ? here.titan?.done || 'open' : null;
  return {
    visited: true,
    won,
    of: isle.villages.length,
    giant,
    done: !!here.won,
    shells: here.shells?.filter((g) => g.found).length || 0,
    stones: here.glyphs?.filter((g) => g.found).length || 0,
  };
}
export const finished = (s) => Object.keys(ISLES).filter((id) => progress(s, id).done).length;
export const canSail = (s, id) =>
  id !== s.isle && !!s.creature && (id === 'own' ? ownOpen(s) : finished(s) >= (ISLES[id].needs || 0));
// Villages that believe, wherever they are.
export const flock = (s) => Object.keys(ISLES).reduce((n, id) => n + progress(s, id).won, 0);

// Folds up the island you're on and opens another. Takes a saved state and returns a new one; a World is then
// made from it. `true` in the second place means nobody has been there before.
export function sail(s, id) {
  const pack = {};
  for (const k of HERE) {
    pack[k] = s[k];
    delete s[k];
  }
  const { open, done, gap } = s.wishes;
  pack.tales = { open, done, gap };
  pack.left = s.t;
  pack.did = { ...s.creature?.did };
  pack.count = { ...s.stats };
  if (s.rows) {
    pack.rows = s.rows;
    delete s.rows;
  }
  s.atlas[s.isle] = pack.rows ? pack : squeeze(pack);
  const back = s.atlas[id];
  delete s.atlas[id];
  Object.assign(s, fresh(id), back || {});
  delete s.tales;
  delete s.left;
  delete s.did;
  delete s.count;
  Object.assign(s.wishes, back?.tales || { open: {}, done: {}, gap: 12 });
  // What happened over there is no business of anybody here.
  for (const k of ['cast', 'deeds', 'show', 'lastFire', 'ate', 'sunk', 'victim']) delete s.wishes[k];
  if (back)
    for (const d of Object.values(s.wishes.open))
      for (const st of d.st || []) {
        if (st?.did) for (const k of st.did) st.from += (s.creature?.did?.[k] || 0) - (back.did?.[k] || 0);
        if (st?.stat) st.from += (s.stats[st.stat] || 0) - (back.count?.[st.stat] || 0);
      }
  s.isle = id;
  s.trial = null;
  s.tussle = null;
  const c = s.creature,
    p = ISLES[id].spire;
  if (c)
    Object.assign(c, {
      x: p.x + 7,
      z: p.z + (p.z > 0 ? -7 : 7),
      plan: null,
      order: null,
      hold: null,
      anim: 'idle',
      beach: null,
    });
  return [s, !back];
}
