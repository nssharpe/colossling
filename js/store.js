// Save slots. Everything lives under one key because sites on the same web address share storage.
const KEY = 'colossling:v1';
// `v` must stay 1: older copies of the game throw away anything else.
const blank = () => ({ v: 1, slots: [null, null, null], settings: { sound: true, music: true }, eggs: [] });
let mem = null;
const seen = {}; // how new each slot was when this window last read or wrote it
export function loadAll() {
  if (mem) return mem;
  try { const d = JSON.parse(localStorage.getItem(KEY)); mem = d && d.v === 1 && Array.isArray(d.slots) ? { ...blank(), ...d, settings: { ...blank().settings, ...d.settings } } : blank(); } catch { mem = blank(); }
  return mem;
}
// Another window may have saved since we last looked, so take its slots before writing ours.
export function sync() { const m = loadAll(); try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 1 && Array.isArray(d.slots)) { m.slots = d.slots; m.eggs = [...new Set([...m.eggs, ...(d.eggs || [])])]; } } catch { /* keep what we have */ } return m; }
export function saveAll() { try { localStorage.setItem(KEY, JSON.stringify(mem)); return true; } catch { return false; } }
// What this window is about to play. After this, a newer save in the slot can only have come from another window.
export function openSlot(i) { const s = sync().slots[i]; seen[i] = s?.at || 0; return s?.state; }
// True when saved, false when the browser won't allow it, 'elsewhere' when another window has played on since.
export function writeSlot(i, state) {
  const c = state.creature, e = state.egg, was = sync().slots[i]?.at || 0;
  if (was > (seen[i] ?? was)) return 'elsewhere';
  mem.slots[i] = { at: (seen[i] = Math.max(Date.now(), was + 1)), name: c ? c.name : e.name, species: c ? c.species : e.species, align: c ? c.align : 0, size: c ? c.size : 0, mins: Math.round(state.t / 60), state };
  return saveAll();
}
// Eggs found on the far islands can be hatched in any slot.
export function addEgg(species) { const m = sync(); if (m.eggs.includes(species)) return false; m.eggs.push(species); saveAll(); return true; }
// Asks the browser not to clear the saves when it runs short of room. It may say no, and that's fine.
export function keepSafe() { try { navigator.storage?.persist?.().catch(() => {}); } catch { /* older browser */ } }

// One island set as a file, for moving to another computer or keeping a copy.
export const pack = (i) => { const s = sync().slots[i]; return s && JSON.stringify({ game: 'colossling', v: 1, slot: s }); };
// A file could come from anywhere, so nothing in it may carry markup into the page, and numbers must be numbers.
const plain = (s) => s.replace(/[<>"`]/g, '').slice(0, 400);
export function clean(v, depth = 0) {
  if (typeof v === 'string') return plain(v);
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v !== 'object' || depth > 14) return null;
  if (Array.isArray(v)) return v.slice(0, 6000).map((x) => clean(x, depth + 1));
  const out = {}; for (const k of Object.keys(v)) if (!['__proto__', 'constructor', 'prototype'].includes(k)) out[plain(k)] = clean(v[k], depth + 1);
  return out;
}
export function unpack(text, i, check) {
  if (text.length > 3e6) return 'That file isn’t a Colossling save.';
  let d; try { d = clean(JSON.parse(text)); } catch { return 'That file isn’t a Colossling save.'; }
  if (d?.game !== 'colossling' || !d.slot?.state || !check(d.slot.state)) return 'That file isn’t a Colossling save this version can open.';
  const { align, size, mins, state } = d.slot, who = state.creature || state.egg, species = who.species, name = who.name || 'Egg'; sync().slots[i] = { at: Date.now(), name: String(name).slice(0, 16), species, align: +align || 0, size: +size || 0, mins: +mins || 0, state };
  return saveAll() ? null : 'This browser isn’t letting the game save.';
}
export function clearSlot(i) { sync().slots[i] = null; saveAll(); }
