// The island's shape. One height grid is shared by the rules and the graphics, so what you see is
// exactly what villagers walk on.
import { clamp, lerp, smoothstep, fbm } from '../util.js';

export const HALF = 130; // the grid covers -HALF..HALF
export const N = 200; // cells per side
export const CELL = (HALF * 2) / N;

export function makeTerrain(isle, seed) {
  const W = N + 1;
  const grid = new Float32Array(W * W);
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      const x = -HALF + i * CELL,
        z = -HALF + j * CELL;
      let h = isle.height(x, z, seed);
      for (const s of [isle.spire, ...isle.villages]) {
        const d = Math.hypot(x - s.x, z - s.z);
        if (d < s.r1) h = lerp(h, s.h + (fbm(x * 0.1, z * 0.1, 3, 2) - 0.5) * 0.5, smoothstep(s.r1, s.r0, d));
      }
      grid[j * W + i] = h;
    }
  }
  const heightAt = (x, z) => {
    const u = clamp((x + HALF) / CELL, 0, N - 0.001),
      v = clamp((z + HALF) / CELL, 0, N - 0.001);
    const i = Math.floor(u),
      j = Math.floor(v),
      fx = u - i,
      fz = v - j,
      k = j * W + i;
    return lerp(lerp(grid[k], grid[k + 1], fx), lerp(grid[k + W], grid[k + W + 1], fx), fz);
  };
  const slopeAt = (x, z) => {
    const e = CELL;
    return Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
  };
  // Walk a ray until it meets the ground or the sea.
  const raycast = (ox, oy, oz, dx, dy, dz, maxT = 500) => {
    let t = 0,
      prev = 0;
    while (t < maxT) {
      const y = oy + dy * t,
        g = Math.max(0, heightAt(ox + dx * t, oz + dz * t));
      if (y <= g) {
        let a = prev,
          b = t;
        for (let i = 0; i < 10; i++) {
          const m = (a + b) / 2;
          if (oy + dy * m <= Math.max(0, heightAt(ox + dx * m, oz + dz * m))) b = m;
          else a = m;
        }
        return { x: ox + dx * b, y: oy + dy * b, z: oz + dz * b, t: b };
      }
      prev = t;
      t += Math.max(0.35, (y - g) * 0.35);
    }
    return null;
  };
  return { grid, W, heightAt, slopeAt, raycast, seed };
}
