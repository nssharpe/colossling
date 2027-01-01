// Builds on the Unmade Isle with the same tools a person has, so the tests can show that every wild thing can be tempted in.
import { WILD, DECO, GROUNDS, TREE_LOOKS, beginStroke, work, put, hasDeco, hasGround } from '../../js/sim/unmade.js';
import { dist2 } from '../../js/util.js';

const stroke = (w, tool, x, z, r, secs, what) => { beginStroke(w, tool, x, z); for (let t = 0; t < secs; t += 0.05) work(w, tool, x, z, r, 0.05, what); };
// Ground at about this height, whatever was there before.
export function ground(w, x, z, h, r = 14) { for (let i = 0; i < 60; i++) { const d = h - w.h(x, z); if (Math.abs(d) < 0.5) break; stroke(w, d > 0 ? 'raise' : 'dig', x, z, r, Math.min(0.5, Math.abs(d) / 14 + 0.05)); } }
function place(w, k, x, z) { for (let i = 0; i < 70; i++) { const a = i * 2.4, r = 1 + Math.sqrt(i) * 1.5, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (put(w, k, px, pz) === true) return true; } return false; }
// What it has to have before it can build for this one. Empty when it can start.
export const missing = (w, id) => WILD[id].wants.flatMap(([k, a]) => (k === 'deco' && !hasDeco(w.s, a) ? [a] : k === 'ground' && !hasGround(w.s, a) ? [a] : k === 'trees' && a && a !== 'home' && !hasGround(w.s, Object.keys(GROUNDS).find((i) => GROUNDS[i].look === a && GROUNDS[i].trees)) ? [a] : k === 'wild' && !w.s.own.live.some((e) => e.id === a) ? [a] : k === 'crowd' && w.s.own.live.length < a ? ['crowd'] : []));
export function buildFor(w, id, x, z) {
  const W = WILD[id].wants, has = (k) => W.find((v) => v[0] === k), pal = has('wild') && w.s.own.live.find((e) => e.id === has('wild')[1]); if (pal) { let a = (w.goes = (w.goes || 0) + 1) * 2.4; while (Math.hypot(pal.x + Math.cos(a) * 15, pal.z + Math.sin(a) * 15) > 90) a += 0.5; x = pal.x + Math.cos(a) * 15; z = pal.z + Math.sin(a) * 15; } // next door, on a different side each time
  const high = has('high')?.[1] || 0, islet = has('islet'); ground(w, x, z, high ? high + 1.5 : 2.2, islet ? 9 : pal ? 8 : 13);
  // A pond needs a bank all the way round it, or it's only a bay.
  if (has('pond')) { const big = has('pond')[1] > 10, R = big ? 13 : 9; for (let pass = 0; pass < 3; pass++) for (let a = 0; a < 12; a++) ground(w, x + 7 + Math.cos(a * 0.524) * R, z + Math.sin(a * 0.524) * R, 2.5, 7); stroke(w, 'dig', x + 7, z, big ? 10 : 7, 0.9); }
  if (has('ground')) stroke(w, 'paint', x, z, 11, 0.1, has('ground')[1]);
  if (has('open')) stroke(w, 'clear', x, z, 9, 0.05);
  for (const [k, a, n] of W) if (k === 'deco') for (let i = 0; i < n; i++) { const wet = DECO[a].wet; if (!place(w, a, wet === 'pool' ? x + 6 : x, z) && wet === 'shore') for (let t = 0; t < 40 && !place(w, a, x + Math.cos(t) * 11, z + Math.sin(t) * 11); t++); }
  const n = has('trees')?.[2]; if (n) for (let t = 0; t < 12 && w.s.things.filter((e) => e.kind === 'tree' && !e.gone && dist2(e.x, e.z, x, z) < 11).length < n + 2; t++) stroke(w, 'plant', x, z, 10, 0.5, has('trees')[1] || TREE_LOOKS[0]);
  if (has('rocks')) stroke(w, 'rocks', x - 3, z, 7, 1.2, null);
}
