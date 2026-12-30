// The island's shape. One height grid is shared by the rules and the graphics, so what you see is
// exactly what villagers walk on.
import { clamp, lerp, smoothstep, fbm, noise2 } from '../util.js';

export const HALF = 130;      // the grid covers -HALF..HALF
export const N = 200;         // cells per side
export const CELL = (HALF * 2) / N;

export const SITES = {
  spire: { x: -4, z: -4, h: 9, r0: 7, r1: 24 },
  cocklebay: { x: 6, z: 38, h: 2.8, r0: 19, r1: 32 },
  reedmere: { x: -64, z: -4, h: 2.2, r0: 17, r1: 29 },
  highcairn: { x: 62, z: -36, h: 10.5, r0: 17, r1: 30 },
};
export const PEAK = { x: 8, z: -72 };

function rawHeight(x, z, seed) {
  const r = Math.hypot(x * 0.96, z * 1.04);
  const coast = 92 + 34 * (fbm(x * 0.016 + 5, z * 0.016 + 9, seed, 3) - 0.35);
  const land = smoothstep(coast + 8, coast - 26, r);
  let h = -9 + land * 12;
  h += land * (fbm(x * 0.028, z * 0.028, seed + 40, 4) - 0.42) * 11;
  const dp = Math.hypot(x - PEAK.x, (z - PEAK.z) * 1.15);
  const ridge = 1 - Math.abs(noise2(x * 0.06, z * 0.06, seed + 77) * 2 - 1);
  h += 25 * Math.exp(-(dp * dp) / (2 * 15 * 15)) * (0.75 + 0.45 * ridge);
  return h;
}

export function makeTerrain(seed) {
  const W = N + 1;
  const grid = new Float32Array(W * W);
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      const x = -HALF + i * CELL, z = -HALF + j * CELL;
      let h = rawHeight(x, z, seed);
      for (const s of Object.values(SITES)) {
        const d = Math.hypot(x - s.x, z - s.z);
        if (d < s.r1) h = lerp(h, s.h + (fbm(x * 0.1, z * 0.1, 3, 2) - 0.5) * 0.5, smoothstep(s.r1, s.r0, d));
      }
      grid[j * W + i] = h;
    }
  }
  const heightAt = (x, z) => {
    const u = clamp((x + HALF) / CELL, 0, N - 0.001), v = clamp((z + HALF) / CELL, 0, N - 0.001);
    const i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j, k = j * W + i;
    return lerp(lerp(grid[k], grid[k + 1], fx), lerp(grid[k + W], grid[k + W + 1], fx), fz);
  };
  const slopeAt = (x, z) => {
    const e = CELL;
    return Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
  };
  // Walk a ray until it meets the ground or the sea.
  const raycast = (ox, oy, oz, dx, dy, dz, maxT = 500) => {
    let t = 0, prev = 0;
    while (t < maxT) {
      const y = oy + dy * t, g = Math.max(0, heightAt(ox + dx * t, oz + dz * t));
      if (y <= g) {
        let a = prev, b = t;
        for (let i = 0; i < 10; i++) {
          const m = (a + b) / 2;
          if (oy + dy * m <= Math.max(0, heightAt(ox + dx * m, oz + dz * m))) b = m; else a = m;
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
