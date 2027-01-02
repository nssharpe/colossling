// Small math helpers shared by the rules (js/sim) and the graphics (js/view). No DOM here.
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
// Frame-rate independent easing toward a target.
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export const angleTo = (ax, az, bx, bz) => Math.atan2(bx - ax, bz - az);
export function dampAngle(a, b, rate, dt) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-rate * dt));
}

export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + next() * (hi - lo);
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.getState = () => a;
  next.setState = (v) => {
    a = v >>> 0;
  };
  return next;
}

function hash2(ix, iz, seed) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// Which letter a key stands for. Shortcuts go by what's printed on the key, so H is H on every keyboard. W A S D go by where
// they are, because the hand is resting there, whatever is printed on them. A keyboard without our letters goes by place too.
export function letter(e) {
  const at = /^Key([A-Z])$/.exec(e.code || '')?.[1].toLowerCase() || '',
    k = e.key?.length === 1 ? e.key.toLowerCase() : '',
    walks = (c) => c !== '' && 'wasd'.includes(c);
  if (walks(at)) return at;
  if (/[a-z]/.test(k)) return walks(k) ? at : k;
  return !k || k > '\x7f' ? at : '';
}
// Space and Enter belong to the button the keyboard is on, if it's on one.
export const pressing = (e) =>
  (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') &&
  !!e.target?.matches?.('button, a, summary, input, select');
// Smooth value noise in 0..1.
export function noise2(x, z, seed = 0) {
  const ix = Math.floor(x),
    iz = Math.floor(z);
  const fx = x - ix,
    fz = z - iz;
  const u = fx * fx * (3 - 2 * fx),
    v = fz * fz * (3 - 2 * fz);
  return lerp(
    lerp(hash2(ix, iz, seed), hash2(ix + 1, iz, seed), u),
    lerp(hash2(ix, iz + 1, seed), hash2(ix + 1, iz + 1, seed), u),
    v,
  );
}
export function fbm(x, z, seed = 0, oct = 4) {
  let s = 0,
    a = 0.5,
    n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise2(x, z, seed + i * 17);
    n += a;
    a *= 0.5;
    x *= 2.03;
    z *= 2.03;
  }
  return s / n;
}
// Should a hop start now? Nobody presses at exactly the right moment, so a press counts just before you land and just after you've
// walked off an edge. m: { hop, up }, and slip, which whoever lets you walk off an edge sets to true.
const SLACK = 0.15;
export function hopNow(m, dt) {
  m.ask = m.hop ? SLACK : Math.max(0, (m.ask || 0) - dt);
  m.hop = false;
  if (m.up) m.off = (m.off || 0) + dt;
  else {
    m.off = 0;
    m.slip = false;
  }
  if (!m.ask || (m.up && !(m.slip && m.off < SLACK))) return false;
  m.ask = 0;
  m.slip = false;
  return true;
}
