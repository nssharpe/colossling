// Lessons that only count some of the time: "dance, but at night", "carry wood, but for Reedmere".
// After some lessons the creature wonders what you meant and shows two pictures. Pick one and the whole lesson belongs to that.
// Leave it alone and it takes you at your word, always, exactly as if it had never asked.
import { ACTIONS, opinion, nudge } from './brain.js';
import { clamp, dist2 } from '../util.js';
import { VILLAGE } from './isles.js';
import { remember } from './play.js';
import { rivalHere } from './rivals.js';

// What it can notice about a moment. `on` finishes "more dancing…" and `off` finishes "no more dancing…". The most telling come first.
const TAGS = {
  storm: { pic: 'gust', on: 'in bad weather' },
  rival: { pic: 'hand', on: 'when a rival is about' },
  child: { pic: 'child', on: 'near children' },
  hungry: { pic: 'food', on: 'when it’s hungry' },
  night: { pic: 'moon', on: 'at night' },
  village: { pic: 'house' },
  day: { pic: 'sun', on: 'by day' },
  wild: { pic: 'tree', on: 'away from villages' },
};
const ORDER = Object.keys(TAGS),
  kindOf = (tag) => (tag.startsWith('v:') ? 'village' : tag);
export const okTag = (tag) =>
  tag.startsWith('v:') ? Object.hasOwn(VILLAGE, tag.slice(2)) : tag !== 'village' && Object.hasOwn(TAGS, tag);
export const tagPic = (tag) => TAGS[kindOf(tag)].pic;
export const tagWords = (tag, name) => (tag.startsWith('v:') ? `in ${name(tag.slice(2))}` : TAGS[tag].on);
const DELIVERIES = new Set(['give_food', 'give_wood', 'raid_store', 'smash_house']);

// What's true of this moment. `v` is the village it has in mind.
export function tagsFor(w, c, id, v) {
  const tags = [w.night ? 'night' : 'day'];
  const here = v?.id && (DELIVERIES.has(id) || dist2(v.x, v.z, c.x, c.z) < 45);
  tags.push(here ? `v:${v.id}` : 'wild');
  if (w.s.peril?.on) tags.push('storm');
  if (c.hunger > 0.6) tags.push('hungry');
  const R = rivalHere(w);
  if (R && dist2(R.c.x, R.c.z, c.x, c.z) < 40) tags.push('rival');
  if (w.s.folk.some((f) => f.child && f.mode === 'walk' && dist2(f.x, f.z, c.x, c.z) < 12 + c.size)) tags.push('child');
  return tags;
}
const near = (w, c) => w.nearest(w.s.villages, c.x, c.z);
export const tagsNow = (w, c, id, plan) =>
  tagsFor(w, c, id, (plan?.vid && w.s.villages.find((v) => v.id === plan.vid)) || near(w, c));

// The part of an opinion that only counts right now.
export const only = (mind, id, tags) => {
  const W = mind.when?.[id];
  let sum = 0;
  if (W && tags) for (const t of tags) sum += W[t] || 0;
  return sum;
};
// The tag doing most of the talking, for a deed it likes (sign 1) or won't do (sign -1) because of when it is.
export const because = (mind, id, tags, sign) => {
  const W = mind.when?.[id];
  let best = null;
  if (W && tags) for (const t of tags) if (W[t] * sign >= 0.3 && (!best || W[t] * sign > W[best] * sign)) best = t;
  return best;
};

// A lesson about a deed it already knows an exception for, in just that case, is about the exception.
export function teachWhen(mind, id, tags, r, rate) {
  const W = mind.when?.[id],
    t = W && tags.filter((k) => W[k] !== undefined).sort((a, b) => Math.abs(W[b]) - Math.abs(W[a]))[0];
  if (!t) return null;
  const before = opinion(mind, id, tags);
  nudge(W, t, r * 0.5 * rate);
  if (Math.abs(W[t]) < 0.04) delete W[t];
  if (!Object.keys(W).length) delete mind.when[id];
  return { id, before, after: opinion(mind, id, tags), tag: t };
}

// Should it ask? Always when you seem to have changed your mind, and now and then when there's something special about the moment.
const LONG = 14,
  CALM = 150;
export function wonder(w, c, id, tags, r, was) {
  const m = c.mind,
    sign = Math.sign(r),
    last = (m.said ||= {})[id];
  m.said[id] = { s: sign, tags };
  c.whyq = null;
  let pick = [];
  if (last && last.s !== sign) pick = tags.filter((t) => !last.tags.includes(t));
  else if (last && w.s.t - (c.asked ?? -CALM) > CALM)
    pick = tags.filter((t) => t !== 'day' && t !== 'wild' && (kindOf(t) !== 'village' || w.s.villages.length > 1));
  pick = pick.filter((t) => m.always?.[id] !== sign || !last || last.s !== sign);
  if (!pick.length || (last?.s === sign && kindOf(pick[0]) === 'village' && pick.length === 1)) return null;
  pick.sort((a, b) => ORDER.indexOf(kindOf(a)) - ORDER.indexOf(kindOf(b)));
  c.asked = w.s.t;
  c.whyq = { id, tags: pick.slice(0, 2), r, was, until: w.s.t + LONG };
  w.emit('wonders', { id, good: r > 0 });
  return c.whyq;
}
// Your answer: one of its two pictures, or null for "always".
export function answer(w, tag) {
  const c = w.s.creature,
    q = c?.whyq;
  if (!q || (tag && !q.tags.includes(tag))) return null;
  c.whyq = null;
  const m = c.mind;
  if (!tag) {
    (m.always ||= {})[q.id] = Math.sign(q.r);
    return null;
  }
  // Take the lesson back out of "always", and give all of it to this.
  const a = ACTIONS[q.id];
  for (const [table, key, d] of [
    [m.act, q.id, q.was.act],
    [m.verb, a.verb, q.was.verb],
    [m.target, a.target, q.was.target],
  ])
    table[key] = clamp((table[key] || 0) - d, -1, 1);
  const W = ((m.when ||= {})[q.id] ||= {}),
    before = W[tag] || 0;
  nudge(W, tag, q.r * 0.95);
  // It can keep six exceptions about one deed. The faintest goes.
  const keys = Object.keys(W);
  if (keys.length > 6) delete W[keys.filter((k) => k !== tag).sort((x, y) => Math.abs(W[x]) - Math.abs(W[y]))[0]];
  c.taughtAt = w.s.t;
  w.emit('meant', { id: q.id, tag, good: q.r > 0, before, after: W[tag] });
  return W[tag];
}

// It kept an exception without being told. The first time for each is worth a fuss.
export function keeps(w, c, id, tag, held) {
  const key = `${id} ${tag}`,
    got = (c.mind.kept ||= []);
  if (w.s.t - (c.taughtAt ?? -99) < 15) return;
  const first = !got.includes(key);
  if (first) {
    got.push(key);
    if (got.length > 60) got.shift();
    c.glad = 1.6;
  } else if (w.s.t - (c.keptAt ?? -99) < 120) return;
  c.keptAt = w.s.t;
  w.emit('kept', { id, tag, held, first });
  if (first) {
    const words = tagWords(tag, (v) => VILLAGE[v].name);
    remember(
      w,
      'kept',
      held
        ? `${c.name} nearly went ${ACTIONS[id].say}, and stopped. Not ${words}.`
        : `${c.name} remembered: ${ACTIONS[id].say}, ${words}.`,
    );
  }
}

// For the Mind page: what it has understood about one deed, strongest first.
export const exceptions = (mind, id) =>
  Object.entries(mind.when?.[id] || {})
    .filter(([, v]) => Math.abs(v) > 0.15)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .map(([tag, v]) => ({ tag, yes: v > 0 }));

// Files can come from anyone, and older ones never kept any of this.
export function tidyWhen(c) {
  const m = c?.mind;
  if (!m) return;
  c.whyq = null;
  if (c.last && !(Array.isArray(c.last.tags) && c.last.tags.every((t) => typeof t === 'string' && okTag(t))))
    delete c.last.tags;
  const plain = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {}),
    deeds = (o, ok) =>
      Object.fromEntries(Object.entries(plain(o)).filter(([id, v]) => Object.hasOwn(ACTIONS, id) && ok(v)));
  m.when = Object.fromEntries(
    Object.entries(deeds(m.when, (v) => typeof v === 'object'))
      .map(([id, W]) => [
        id,
        Object.fromEntries(
          Object.entries(plain(W))
            .filter(([t, v]) => okTag(t) && Number.isFinite(v))
            .slice(0, 6)
            .map(([t, v]) => [t, clamp(v, -1, 1)]),
        ),
      ])
      .filter(([, W]) => Object.keys(W).length),
  );
  m.said = deeds(m.said, (v) => (v?.s === 1 || v?.s === -1) && Array.isArray(v.tags));
  for (const v of Object.values(m.said)) v.tags = v.tags.filter((t) => typeof t === 'string' && okTag(t)).slice(0, 8);
  m.always = deeds(m.always, (v) => v === 1 || v === -1);
  m.kept = (Array.isArray(m.kept) ? m.kept : []).filter((k) => typeof k === 'string' && k.length < 60).slice(-60);
  // Before this was written down, anything it felt strongly about must have come from you.
  m.told = m.told
    ? deeds(m.told, (v) => v === 1)
    : Object.fromEntries(
        Object.entries(m.act || {})
          .filter(([id, v]) => Object.hasOwn(ACTIONS, id) && Math.abs(v) > 0.45)
          .map(([id]) => [id, 1]),
      );
}
