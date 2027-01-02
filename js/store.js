// Save slots. Everything lives under one key because sites on the same web address share storage.
// Each signed-in player (cloud.js) has a box of their own next to it, so people sharing a computer don't share islands.
const DEVICE = 'colossling:v1',
  ALBUM = 'colossling:album';
let KEY = DEVICE,
  box = null;
// `v` must stay 1: older copies of the game throw away anything else.
const blank = () => ({
  v: 1,
  slots: [null, null, null],
  settings: { sound: true, music: true },
  eggs: [],
  revs: [0, 0, 0],
  cleared: [false, false, false],
  want: [0, 0, 0],
  got: false,
  mark: '',
});
let mem = null;
let seen = {}; // how new each slot was when this window last read or wrote it
// Whose saves these are: a player's id, or nothing for the ones that only live on this computer. `drop` forgets a box for good.
export function useBox(id, drop) {
  const was = mem?.settings;
  if (drop)
    try {
      localStorage.removeItem(`${DEVICE}:${drop}`);
      localStorage.removeItem(`${ALBUM}:${drop}`);
    } catch {
      /* nothing kept */
    }
  box = id || null;
  KEY = box ? `${DEVICE}:${box}` : DEVICE;
  mem = null;
  seen = {};
  const m = loadAll();
  if (was) m.settings = { ...was };
}
export function loadAll() {
  if (mem) return mem;
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    mem =
      d && d.v === 1 && Array.isArray(d.slots)
        ? { ...blank(), ...d, settings: { ...blank().settings, ...d.settings } }
        : blank();
  } catch {
    mem = blank();
  }
  return mem;
}
// Another window may have saved since we last looked, so take its slots before writing ours.
export function sync() {
  const m = loadAll();
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && d.v === 1 && Array.isArray(d.slots)) {
      m.slots = d.slots;
      for (const k of ['revs', 'cleared', 'want', 'got', 'mark']) if (d[k]) m[k] = d[k];
      m.eggs = [...new Set([...m.eggs, ...(d.eggs || [])])];
    }
  } catch {
    /* keep what we have */
  }
  return m;
}
// The game matters more than the pictures: when there isn't room for both, the pictures go.
export function saveAll() {
  const put = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(mem));
      return true;
    } catch {
      return false;
    }
  };
  if (put()) return true;
  try {
    if (!localStorage.getItem(albumKey())) return false;
    localStorage.removeItem(albumKey());
  } catch {
    return false;
  }
  return put();
}
export const albumKey = () => (box ? `${ALBUM}:${box}` : ALBUM);
// What this window is about to play. After this, a newer save in the slot can only have come from another window.
export function openSlot(i) {
  const s = sync().slots[i];
  seen[i] = s?.at || 0;
  return s?.state;
}
// True when saved, false when the browser won't allow it, 'elsewhere' when another window has played on since.
export function writeSlot(i, state) {
  const c = state.creature,
    e = state.egg,
    old = sync().slots[i],
    was = old?.at || 0;
  if (was > (seen[i] ?? was)) return 'elsewhere';
  mem.slots[i] = {
    at: (seen[i] = Math.max(Date.now(), was + 1)),
    name: c ? c.name : e.name,
    species: c ? c.species : e.species,
    align: c ? c.align : 0,
    size: c ? c.size : 0,
    mins: Math.round(state.t / 60),
    state,
    dirty: !!box,
    ...(old?.keep ? { keep: true } : {}), // until the server has been told to hold on to the copy before this one
  };
  mem.cleared[i] = false;
  mem.want[i] = 0;
  return saveAll();
}
// Which save is in a slot, as a number to remember it by. 0 means the slot is empty.
export const stamp = (i) => {
  const s = sync().slots[i];
  return s ? s.at || -1 : 0;
};
// Is there a save here other than the one the player agreed to lose?
export const changed = (i, agreed = 0) => {
  const at = stamp(i);
  return at !== 0 && at !== agreed;
};
// The player has deleted the game in this slot and another is about to take its place. The server holds on to the old one for a while.
export function giveUp(i) {
  const s = sync().slots[i];
  if (!s || !box) return;
  s.keep = true;
  saveAll();
}
// Eggs found on the far islands can be hatched in any slot.
export function addEgg(species) {
  const m = sync();
  if (m.eggs.includes(species)) return false;
  m.eggs.push(species);
  saveAll();
  return true;
}
// Asks the browser not to clear the saves when it runs short of room. It may say no, and that's fine.
export function keepSafe() {
  try {
    navigator.storage?.persist?.().catch(() => {});
  } catch {
    /* older browser */
  }
}

// One island set as a file, for moving to another computer or keeping a copy.
export const pack = (i) => {
  const s = sync().slots[i];
  return s && JSON.stringify({ game: 'colossling', v: 1, slot: s });
};
// A file could come from anywhere, so nothing in it may carry markup into the page, and numbers must be numbers.
const plain = (s) => s.replace(/[<>"`]/g, '').slice(0, 400);
// The one long text in a save is the packed ground of the Unmade Isle (`own.h` and `own.g`), which is only letters and digits.
const land = (k, v) =>
  (k === 'h' || k === 'g') && typeof v === 'string' && v.length <= 60000 && /^[A-Za-z0-9+/=]*$/.test(v);
export function clean(v, depth = 0) {
  if (typeof v === 'string') return plain(v);
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v !== 'object' || depth > 14) return null;
  if (Array.isArray(v)) return v.slice(0, 6000).map((x) => clean(x, depth + 1));
  const out = {};
  for (const k of Object.keys(v))
    if (!['__proto__', 'constructor', 'prototype'].includes(k))
      out[plain(k)] = land(k, v[k]) ? v[k] : clean(v[k], depth + 1);
  return out;
}
const NOT_ONE = 'That file isn’t a Colossling save. Look for one that ends in .json.';
export function unpack(text, i, check) {
  if (text.length > 3e6) return NOT_ONE;
  let d;
  try {
    d = clean(JSON.parse(text));
  } catch {
    return NOT_ONE;
  }
  if (d?.game !== 'colossling' || !d.slot?.state || !check(d.slot.state))
    return 'This game can’t open that file. It may be from a newer version, or not a Colossling save at all.';
  const { align, size, mins, state } = d.slot,
    who = state.creature || state.egg,
    species = who.species,
    name = who.name || 'Egg',
    keep = !!box && !!sync().slots[i]; // it takes the place of a game somebody might want back
  sync().slots[i] = {
    at: Date.now(),
    name: String(name).slice(0, 16),
    species,
    align: +align || 0,
    size: +size || 0,
    mins: +mins || 0,
    state,
    dirty: !!box,
    ...(keep ? { keep } : {}),
  };
  mem.cleared[i] = false;
  return saveAll() ? null : 'This browser isn’t letting the game save.';
}
export function clearSlot(i) {
  const m = sync();
  m.slots[i] = null;
  m.cleared[i] = !!box && m.revs[i] > 0;
  saveAll();
}

// ---- for cloud.js ----
// `revs` is the server copy each slot carries on from. `dirty` marks a slot, and `cleared` an emptied one, that the server hasn't heard about.
// `want` is the server copy the player chose over the one here, until that has been done. `got` is true once this box has caught up with the server.
// `mark` is a number for this box, made up on the spot, so a browser can tell its own uploads from another computer's. Signing out forgets it.
export function mark() {
  const m = sync();
  if (!m.mark) {
    m.mark = [...crypto.getRandomValues(new Uint8Array(6))].map((x) => x.toString(16).padStart(2, '0')).join('');
    saveAll();
  }
  return m.mark;
}
export function gotAll() {
  const m = sync();
  if (!m.got) {
    m.got = true;
    saveAll();
  }
}
export function setWant(i, rev) {
  const m = sync();
  m.want[i] = rev;
  saveAll();
}
export function asSlot(state, info = {}) {
  const who = state.creature || state.egg;
  if (!who) return null;
  return {
    at: Date.now(),
    name: String(who.name || 'Egg').slice(0, 16),
    species: who.species,
    align: +info.align || 0,
    size: +info.size || 0,
    mins: +info.mins || 0,
    state,
  };
}
// `was` is when the slot was last saved as far as the caller knows. If it has been saved again since, nothing is touched.
export function takeSlot(i, slot, rev, { dirty = false, was } = {}) {
  const m = sync();
  if (was !== undefined && was !== (m.slots[i]?.at || 0)) return false;
  if (slot) {
    slot.at = Math.max(Date.now(), (m.slots[i]?.at || 0) + 1);
    slot.dirty = dirty;
  }
  m.slots[i] = slot;
  m.revs[i] = rev;
  m.cleared[i] = false;
  m.want[i] = 0;
  return saveAll();
}
// The copy made at `at` has arrived. If the game has been saved again since, there's still something to send.
export function sent(i, at, rev) {
  const m = sync();
  m.revs[i] = rev;
  if (m.slots[i]) delete m.slots[i].keep;
  if (!m.slots[i]) m.cleared[i] = !!at;
  else if (m.slots[i].at === at) m.slots[i].dirty = false;
  saveAll();
}
export function rebase(i, rev) {
  const m = sync();
  m.revs[i] = rev;
  saveAll();
}
export function addEggs(list) {
  const m = sync(),
    n = m.eggs.length;
  m.eggs = [...new Set([...m.eggs, ...(list || [])])];
  if (m.eggs.length > n) saveAll();
}
// Games played on this computer before signing in.
export function deviceSlots() {
  try {
    const d = JSON.parse(localStorage.getItem(DEVICE));
    return box && d?.v === 1 && Array.isArray(d.slots) ? d.slots : [];
  } catch {
    return [];
  }
}
export function bringIn(from, i) {
  const s = deviceSlots()[from],
    m = sync();
  if (!s || m.slots[i]) return false;
  let eggs = [];
  try {
    eggs = JSON.parse(localStorage.getItem(DEVICE)).eggs || [];
  } catch {
    /* none */
  }
  m.slots[i] = { ...s, at: Date.now(), dirty: true };
  m.cleared[i] = false;
  m.eggs = [...new Set([...m.eggs, ...eggs])];
  return saveAll();
}
