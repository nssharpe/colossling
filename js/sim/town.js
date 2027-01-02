// Things a village can build once it believes in you.
import { angleTo } from '../util.js';
import { VILLAGE } from './isles.js';
import { nearDoor } from './play.js';

export const TOWN = {
  well: { name: 'Well', wood: 18, pop: 0, text: 'Fields stay watered.' },
  play: { name: 'Playground', wood: 22, pop: 12, text: 'Families grow faster.' },
  lamp: {
    name: 'Lamp tower',
    wood: 26,
    pop: 12,
    text: 'Keeps folk warm, and keeps off murks, the small thieves that come out in the dark.',
  },
  mill: { name: 'Windmill', wood: 34, pop: 15, text: 'Every harvest goes further.' },
  bell: { name: 'Storm bell', wood: 30, pop: 15, text: 'Warns people in time, so storms and giants do half the harm.' },
  school: { name: 'School', wood: 40, pop: 18, text: 'Your creature learns faster near here.' },
  workshop: { name: 'Workshop', wood: 44, pop: 18, text: 'Builds twice as fast, and mends houses.' },
  shrine: { name: 'Shrine', wood: 60, pop: 22, text: 'More Wonder for you, with a statue of your creature on top.' },
};
export const townOf = (w, v, kind) => w.s.buildings.find((b) => b.kind === kind && b.vid === v.id && !b.gone);

// Why a village can't build something yet, or null if it can.
export function whyNot(w, v, kind) {
  const T = TOWN[kind];
  if (townOf(w, v, kind)) return 'Already built';
  if (!v.faithful) return 'They need to believe in you first';
  if (v.pop < T.pop) return `Needs ${T.pop} people`;
  if (v.wood < T.wood) return `Needs ${T.wood} wood in the storehouse`;
  if (w.s.buildings.some((b) => b.vid === v.id && TOWN[b.kind] && b.progress < 1))
    return 'Still busy with the last one';
  if (!freeSpot(w, v)) return 'No room left';
  return null;
}
// Is there something it could start on right now?
export function canBuild(w, v) {
  const k =
    v.faithful && Object.keys(TOWN).find((t) => v.wood >= TOWN[t].wood && v.pop >= TOWN[t].pop && !townOf(w, v, t));
  return !!k && !whyNot(w, v, k);
}
export function onHomes(v, x, z, r) {
  for (let k = 0; k < 18; k++) {
    const b = 2.35 + (k % 9) * 0.5,
      q = 9 + Math.floor(k / 9) * 5.2 + (k % 2) * 2.4;
    if (Math.hypot(v.x + Math.cos(b) * q - x, v.z + Math.sin(b) * q - z) < r) return true;
  }
  return false;
}
function freeSpot(w, v) {
  // Mountain villages are short of flat ground, so they may have to look further up the hill.
  return spotWithin(w, v, 13, 25, 0.45) || spotWithin(w, v, 15, 36, 0.7);
}
function spotWithin(w, v, from, to, steep) {
  for (let r = from; r < to; r += 2.2)
    for (let i = 0; i < 16; i++) {
      const a = i * 0.3927 + r * 0.4,
        x = v.x + Math.cos(a) * r,
        z = v.z + Math.sin(a) * r;
      if (
        w.h(x, z) < 1 ||
        w.terrain.slopeAt(x, z) > steep ||
        w.s.buildings.some((b) => Math.hypot(b.x - x, b.z - z) < 4.6) ||
        w.s.fields.some((f) => Math.hypot(f.x - x, f.z - z) < 6.4)
      )
        continue;
      if (nearDoor(w, x, z, 5)) continue; // the old door was here first
      // Keep off the ground where houses will go.
      if (!onHomes(v, x, z, 4)) return { x, z };
    }
  return null;
}
export function build(w, vid, kind) {
  const v = w.s.villages.find((o) => o.id === vid);
  if (whyNot(w, v, kind)) return false;
  const p = freeSpot(w, v);
  v.wood -= TOWN[kind].wood;
  for (const t of w.s.things)
    if ((t.kind === 'tree' || t.kind === 'rock') && Math.hypot(t.x - p.x, t.z - p.z) < 3.2) w.remove(t);
  w.add(w.s.buildings, {
    kind,
    vid,
    x: p.x,
    z: p.z,
    y: w.h(p.x, p.z),
    ry: angleTo(p.x, p.z, v.x, v.z),
    hp: 1,
    progress: 0.03,
    burn: 0,
  });
  w.emit('project', { v, kind });
  return true;
}
export const villageHue = (id) => VILLAGE[id].hue;
