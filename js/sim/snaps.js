// The list of pictures to take while you're small. see(x, y, z, far) says whether a spot is in the picture, no further off than `far`.
import { dist2 } from '../util.js';
import { bulk } from './creature.js';

const pet = (w, see, far = 40) => {
    const c = w.s.creature;
    return see(c.x, c.y + bulk(c) * 1.6, c.z, far);
  },
  doing =
    (...a) =>
    (w, see) =>
      a.includes(w.s.creature.anim) && pet(w, see);
const any = (list, f) => list.some(f);
export const ASKS = {
  sleepy: {
    name: 'Fast asleep',
    hint: 'Your creature, snoring. Bedtime is the best time.',
    ok: (w, see) => w.s.creature.anim === 'sleep' && pet(w, see),
  },
  dinner: { name: 'Table manners', hint: 'Your creature with its mouth full.', ok: doing('eat') },
  dancer: { name: 'Dancing', hint: 'Your creature in the middle of a dance.', ok: doing('dance') },
  sulk: {
    name: 'The badly hidden one',
    hint: 'Your creature, hiding, in hide and seek.',
    ok: (w, see) => !!w.small?.game?.pet?.there && pet(w, see),
  },
  feet: {
    name: 'Toes',
    hint: 'Right up by your creature’s feet.',
    ok: (w, see, m) => {
      const c = w.s.creature;
      return !m.ride && dist2(c.x, c.z, m.x, m.z) < 1.5 + bulk(c) * 1.3 && see(c.x, c.y + 0.3, c.z, 20);
    },
  },
  view: {
    name: 'The view from up here',
    hint: 'A whole village, from your creature’s head.',
    ok: (w, see, m) => m.ride && any(w.s.villages, (v) => see(v.x, w.h(v.x, v.z) + 2, v.z, 60)),
  },
  flock: {
    name: 'Three of a kind',
    hint: 'Three woollops in one picture.',
    ok: (w, see) =>
      w.s.things.filter((t) => t.kind === 'woollop' && !t.gone && see(t.x, t.y + 0.5, t.z, 18)).length >= 3,
  },
  woolly: {
    name: 'Nose to nose',
    hint: 'One woollop, very close.',
    ok: (w, see) => any(w.s.things, (t) => t.kind === 'woollop' && !t.gone && see(t.x, t.y + 0.5, t.z, 5.5)),
  },
  crowd: {
    name: 'Everybody squeeze in',
    hint: 'Six villagers in one picture.',
    ok: (w, see) => w.s.folk.filter((f) => f.mode === 'walk' && see(f.x, f.y + 0.8, f.z, 22)).length >= 6,
  },
  flying: {
    name: 'How did they get up there?',
    hint: 'A villager with both feet off the ground.',
    ok: (w, see) =>
      any(w.s.folk, (f) => ['fly', 'float', 'held'].includes(f.mode) && see(f.x, f.y + 0.6, f.z, 40)) ||
      (w.small?.thumped > w.s.t &&
        any(w.s.folk, (f) => dist2(f.x, f.z, w.s.creature.x, w.s.creature.z) < 9 && see(f.x, f.y + 1, f.z, 40))),
  },
  stone: {
    name: 'Two of them',
    hint: 'Your creature and its statue, side by side.',
    ok: (w, see) =>
      pet(w, see, 50) &&
      any(w.s.villages, (v) => v.statue && see(v.statue.x, w.h(v.statue.x, v.statue.z) + 2, v.statue.z, 40)),
  },
  spire: {
    name: 'Home',
    hint: 'The Spire, from down here. It’s taller than you remember.',
    ok: (w, see) => !!w.isle.spire && see(w.isle.spire.x, w.h(w.isle.spire.x, w.isle.spire.z) + 8, w.isle.spire.z, 32),
  },
  stars: {
    name: 'After dark',
    hint: 'A village at night.',
    ok: (w, see) => w.night > 0.6 && any(w.s.villages, (v) => see(v.x, w.h(v.x, v.z) + 2, v.z, 34)),
  },
  giant: {
    name: 'Bigger still',
    hint: 'A giant. Up close, if you’re brave, and it’s in a good mood.',
    ok: (w, see) => {
      const T = w.s.titan;
      return !!T && see(T.x, w.h(T.x, T.z) + 6, T.z, 60);
    },
  },
  paddle: { name: 'Glub', hint: 'Yourself, swimming.', ok: (w, see, m) => m.wet },
  above: {
    name: 'Roof inspector',
    hint: 'Yourself, standing on somebody’s house. A hop won’t do it. Springs would.',
    ok: (w, see, m) =>
      !m.ride &&
      !m.up &&
      any(w.s.buildings, (b) => b.kind === 'house' && dist2(b.x, b.z, m.x, m.z) < 2.2 && m.y > b.y + 2.5),
  },
};
export const ASK_IDS = Object.keys(ASKS);
// Takes a picture. Returns the names on the list it settles, and remembers them.
export function snap(w, see) {
  const m = w.small,
    T = w.s.tiny;
  if (!m) return [];
  T.photos++;
  const got = ASK_IDS.filter((k) => !T.asks[k] && ASKS[k].ok(w, see, m));
  for (const k of got) T.asks[k] = 1;
  return got;
}
