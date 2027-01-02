// What a villager is feeling, as numbers for faces.js to draw.
import { clamp } from '../util.js';

// smile: -1 to 1. open: how far the mouth is open. brow: up at the inside when worried (1). lift: brows up. lid: how far open the eyes are.
export function mood(f, v) {
  const love = (v?.love || 0) - (v?.fear || 0),
    smile = clamp(love / 45, -0.55, 0.75);
  if (f.st === 'nap' || f.st === 'sleep') return { smile: 0.25, open: 0, brow: 0, lift: 0, lid: 0.1 };
  if (f.st === 'hide') return { smile: 0.9, open: 0, brow: 0, lift: 0.8, lid: 1.1 }; // it's a game
  if (f.diver) return { smile: 1, open: 0.8, brow: 0, lift: 1, lid: 1.15 };
  if (f.mode !== 'walk' || f.st === 'flee' || (f.st === 'gawk' && f.scared))
    return { smile: -0.4, open: 1, brow: 1, lift: 1, lid: 1.3 };
  if (f.st === 'gawk') return { smile: 1, open: 0.9, brow: 0, lift: 1, lid: 1.15 };
  if (f.st === 'frozen') return { smile: -0.6, open: 0, brow: 0.8, lift: 0.5, lid: 1.2 };
  if (f.dizzy > 0) return { smile: -0.3, open: 0.4, brow: 0.5, lift: 0.3, lid: 0.55 };
  if (f.lost || f.st === 'lost' || f.hp < 0.5 || f.hunger > 0.85)
    return { smile: -0.9, open: 0, brow: 1, lift: 0.2, lid: 0.85 };
  const merry = f.child || f.st === 'fan' || f.st === 'loiter' || f.st === 'eat';
  return {
    smile: merry ? Math.max(smile, love < -10 ? -0.1 : 0.7) : smile,
    open: 0,
    brow: clamp(-love / 30, 0, 0.8),
    lift: 0,
    lid: 1,
  };
}
