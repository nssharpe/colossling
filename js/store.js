// Save slots. Everything lives under one key because sites on the same web address share storage.
const KEY = 'colossling:v1';
const blank = () => ({ v: 1, slots: [null, null, null], settings: { sound: true, music: true } });
let mem = null;
export function loadAll() {
  if (mem) return mem;
  try { const d = JSON.parse(localStorage.getItem(KEY)); mem = d && d.v === 1 && Array.isArray(d.slots) ? { ...blank(), ...d, settings: { ...blank().settings, ...d.settings } } : blank(); } catch { mem = blank(); }
  return mem;
}
// Another window may have saved since we last looked, so take its slots before writing ours.
export function sync() { const m = loadAll(); try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 1 && Array.isArray(d.slots)) m.slots = d.slots; } catch { /* keep what we have */ } return m; }
export function saveAll() { try { localStorage.setItem(KEY, JSON.stringify(mem)); return true; } catch { return false; } }
export function writeSlot(i, state) {
  const c = state.creature, e = state.egg;
  sync().slots[i] = { at: Date.now(), name: c ? c.name : e.name, species: c ? c.species : e.species, align: c ? c.align : 0, size: c ? c.size : 0, mins: Math.round(state.t / 60), state };
  return saveAll();
}
export function clearSlot(i) { sync().slots[i] = null; saveAll(); }
