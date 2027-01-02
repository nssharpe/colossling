// Whelks: seashells with one miracle corked up inside. They wash ashore now and then and turn up as prizes. Throw one,
// or set it down on purpose, and it pops where it lands: no Wonder spent, no carved stone needed, and it works beyond
// your reach. Up to six can be kept on the shelf inside the Spire, and those travel from island to island.
import { makeRng, dist2, clamp } from '../util.js';
import { MIRACLES } from './miracles.js';
import { creatureSees } from './creature.js';

export const SHELF = 6;
// An echo needs something to repeat, so it can't be corked.
export const corked = () => Object.keys(MIRACLES).filter((m) => m !== 'echo');
const isWhelk = (m) => Object.hasOwn(MIRACLES, m) && m !== 'echo';

// Shells and rivals draw from their own luck, so they never change how anything else on an island turns out.
export function luck(w) {
  if (!w.luckRng) {
    w.luckRng = makeRng(1);
    w.luckRng.setState(w.s.luck ?? (w.s.seed * 7919 + 101) >>> 0);
  }
  const n = w.luckRng();
  w.s.luck = w.luckRng.getState();
  return n;
}
export const lucky = (w, list) => list[Math.floor(luck(w) * list.length)];

export function addWhelk(w, m, x, z, extra = {}) {
  return w.add(w.s.things, {
    kind: 'whelk',
    m,
    x,
    z,
    y: Math.max(0, w.h(x, z)),
    vx: 0,
    vy: 0,
    vz: 0,
    mode: 'rest',
    size: 1,
    ry: luck(w) * 6.28,
    burn: 0,
    ...extra,
  });
}
// Half the time it's something you haven't learned yet, so there is always something new to try.
export function anyMiracle(w) {
  const fresh = corked().filter((m) => !w.s.god.skills[m]);
  return lucky(w, fresh.length && luck(w) < 0.5 ? fresh : corked());
}
// Somewhere along the tideline, and not on the far side of the island if that can be helped.
function beach(w) {
  const c = w.s.creature,
    spots = [];
  for (let i = 0; i < 30 && spots.length < 5; i++) {
    const a = luck(w) * 6.28,
      dx = Math.cos(a),
      dz = Math.sin(a);
    for (let r = 118; r > 24; r -= 1.5) {
      const x = dx * r,
        z = dz * r,
        h = w.h(x, z);
      if (h < 0.5) continue;
      if (
        h < 2.2 &&
        w.terrain.slopeAt(x, z) < 0.5 &&
        !w.nearest(w.s.things, x, z, (t) => t.kind === 'tree' || t.kind === 'rock' || t.kind === 'boulder', 2.5)
      )
        spots.push({ x, z });
      break;
    }
  }
  return spots.sort((a, b) => dist2(a.x, a.z, c.x, c.z) - dist2(b.x, b.z, c.x, c.z))[0] || null;
}
export const looseWhelks = (w) => w.s.things.filter((t) => t.kind === 'whelk' && !t.gone);

export function stepWhelks(w, dt) {
  const s = w.s;
  if (!s.creature || s.wishes.lesson < 7) return;
  s.whelkIn = (s.whelkIn ?? 50) - dt;
  if (s.whelkIn > 0) return;
  s.whelkIn = 100 + luck(w) * 70;
  if (looseWhelks(w).length >= 2) return;
  const at = beach(w);
  if (!at) return;
  const e = addWhelk(w, anyMiracle(w), at.x, at.z);
  w.fx('splash', at.x, at.z);
  w.emit('whelk', { st: 'ashore', m: e.m, e });
}

// Let go on purpose. A click that hardly moved it, or anything that wasn't your doing, leaves the cork in.
export function letGo(w, e, offer, far) {
  e.pop = !!offer && (e.thrown || far > 2.5);
}

// It has touched something. True if there's nothing left of it.
export function whelkLands(w, e, sea) {
  const S = w.isle.spire;
  if (e.pop && !e.thrown && dist2(e.x, e.z, S.x, S.z) < 7 && shelve(w, e)) return true;
  if (e.pop) {
    pop(w, e);
    return true;
  }
  if (sea) {
    const p = w.ashore(e.x, e.z);
    Object.assign(e, { x: p.x, z: p.z, y: Math.max(0, w.h(p.x, p.z)), vx: 0, vy: 0, vz: 0, mode: 'rest' });
    return true;
  }
  return false;
}
function pop(w, e) {
  const speed = Math.hypot(e.vx, e.vz),
    vel = speed > 6 ? { vx: e.vx, vz: e.vz } : null,
    { m, x, z } = e;
  w.remove(e);
  w.s.stats.whelks = (w.s.stats.whelks || 0) + 1;
  w.fx('pop', x, z, { y: Math.max(0, w.h(x, z)) + 0.5 });
  w.emit('sfx', { name: 'cork', x, z });
  w.emit('whelk', { st: 'popped', m });
  if (m !== 'fireball') return w.cast('god', m, x, z, vel);
  // A fireball normally starts in the hand. This one is already where it's going.
  w.emit('cast', { who: 'god', m, x, z });
  creatureSees(w, null, x, z, m);
  w.s.god.last = m;
  w.addThing('fireball', x, z, { y: Math.max(0, w.h(x, z)) + 1.2, vy: -6, mode: 'fly', by: 'god' });
}

// ---- the shelf -----------------------------------------------------------------------------------
export function shelve(w, e) {
  const list = (w.s.shelf ||= []);
  if (list.length >= SHELF) {
    w.toast('The shelf in the Spire is full. Use one of those first.');
    e.pop = false;
    return false;
  }
  list.push(e.m);
  w.remove(e);
  w.emit('sfx', { name: 'store', x: e.x, z: e.z });
  w.emit('whelk', { st: 'kept', m: e.m });
  return true;
}
// Takes one off the shelf and into the hand, ready to use. It only leaves the shelf for good once it has been used.
export function fromShelf(w, i) {
  const m = w.s.shelf?.[i];
  if (!m) return false;
  w.hand.charge = m;
  w.hand.whelk = i;
  w.emit('sfx', { name: 'charge' });
  return true;
}
export const usingWhelk = (w) =>
  !!w.hand.charge && Number.isInteger(w.hand.whelk) && w.s.shelf?.[w.hand.whelk] === w.hand.charge;
export function spendWhelk(w) {
  w.s.shelf.splice(w.hand.whelk, 1);
  w.hand.whelk = null;
  w.s.stats.whelks = (w.s.stats.whelks || 0) + 1;
  w.emit('sfx', { name: 'cork' });
}

// A prize: onto the shelf if there's room, or beside the Spire if not.
export function giveWhelk(w, m = anyMiracle(w)) {
  const list = (w.s.shelf ||= []);
  if (list.length < SHELF) list.push(m);
  else {
    const S = w.isle.spire,
      a = luck(w) * 6.28;
    addWhelk(w, m, S.x + Math.cos(a) * 9, S.z + Math.sin(a) * 9);
  }
  w.emit('whelk', { st: 'prize', m });
  return m;
}

export function tidyWhelks(s) {
  s.shelf = (Array.isArray(s.shelf) ? s.shelf : []).filter(isWhelk).slice(0, SHELF);
  if (s.luck !== undefined && !Number.isFinite(s.luck)) delete s.luck;
  if (s.whelkIn !== undefined) s.whelkIn = Number.isFinite(s.whelkIn) ? clamp(s.whelkIn, 0, 200) : 50;
  for (const part of [s, ...Object.values(s.atlas || {})])
    if (Array.isArray(part.things)) part.things = part.things.filter((t) => t?.kind !== 'whelk' || isWhelk(t.m));
}
