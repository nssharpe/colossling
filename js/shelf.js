// How saves are kept in the browser: a record for each of the three slots and a small one for everything else, so a
// record that gets damaged can only cost the game that was in it. store.js decides what to keep; this file puts it away.
//
// Two promises. Nothing that can't be read is ever written over: it's set aside under a name of its own first, and
// where there's no room for that, it's left alone. And a game leaves its old place only once the new one has been read back.
//
// Until January 2027 all of it was one record, `colossling:v1` (`colossling:v1:<id>` for somebody signed in). A window that has
// been open since then, or a copy the browser put away, still reads and writes that one. It can't touch the new records,
// and what it leaves in the old one is collected from there. Slots already collected are replaced by a note the old game
// understands: it says the game was played somewhere else and is newer than the page.
import { tidy } from './prefs.js';
const OLD = 'colossling:v1',
  NEW = 'colossling:2',
  ALBUM = 'colossling:album',
  N = [0, 1, 2],
  ASIDE = 9;
const get = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const set = (k, v) => {
  try {
    localStorage.setItem(k, v);
    return true;
  } catch {
    return false;
  }
};
const drop = (k) => {
  try {
    localStorage.removeItem(k);
  } catch {
    /* nothing kept */
  }
};
const read = (t) => {
  try {
    return JSON.parse(t);
  } catch {
    return undefined;
  }
};
const thing = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
export const isSlot = (s) => thing(s) && thing(s.state) && (thing(s.state.creature) || thing(s.state.egg));
// Could `s` be the same game as `mine`, played on?
const follows = (s, mine) =>
  s.species === mine.species && s.name === mine.name && (+s.state.t || 0) >= (+mine.state.t || 0);
export const albumKey = (box) => (box ? `${ALBUM}:${box}` : ALBUM);

// The oldest picture of the album that was added to longest ago. False when there's nothing left to give up.
export function dropOldest(list) {
  const last = list.at(-1),
    name = last && Object.keys(last.p || {})[0];
  if (name !== undefined) delete last.p[name];
  if (last && !Object.keys(last.p || {}).length) list.pop();
  return list.length > 0;
}

// Everything that can still be made out in an old record with a hole in it.
export function salvage(text) {
  const out = { v: 1, slots: [null, null, null] },
    start = /\{"at":\d{6,},"name":"/g,
    a = text.indexOf('"slots":[');
  let p = a < 0 ? 0 : a + 9;
  for (let i = 0; i < 3 && p < text.length; i++) {
    while (text[p] === ',' || text[p] === ' ') p++;
    if (text.startsWith('null', p)) {
      p += 4;
      continue;
    }
    const end = text[p] === '{' ? close(text, p) : 0,
      s = end ? read(text.slice(p, end)) : null;
    if (isSlot(s)) {
      out.slots[i] = s;
      p = end;
      continue;
    }
    // This one is damaged. Carry on where the next one starts.
    start.lastIndex = p + 1;
    const next = start.exec(text);
    if (!next) break;
    p = next.index;
    if (text.slice(p - 5, p) === 'null,') i++;
  }
  for (const k of ['settings', 'eggs', 'revs', 'want', 'got', 'mark']) {
    const at = text.lastIndexOf(`"${k}":`),
      bit = at >= p && /^(\{[^{}]*\}|\[[^[\]]*\]|true|false|"[0-9a-f]*")/.exec(text.slice(at + k.length + 3)),
      v = bit ? read(bit[0]) : undefined;
    if (v !== undefined) out[k] = v;
  }
  return out;
}
// Where the thing that opens at `p` closes, or 0 if it never does.
function close(text, p) {
  let deep = 0;
  for (let i = p; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      for (i++; i < text.length && text[i] !== '"'; i++) if (text[i] === '\\') i++;
    } else if (c === '{' || c === '[') deep++;
    else if ((c === '}' || c === ']') && --deep === 0) return i + 1;
  }
  return 0;
}

export class Shelf {
  constructor(box) {
    this.box = box || null;
    this.old = box ? `${OLD}:${box}` : OLD;
    this.key = `${NEW}:${box || 'here'}`;
    this.text = {}; // what each record said when it was last read or written here
    this.sig = [];
    this.from = [0, 0, 0]; // which save was collected from the old record
    this.still = {}; // slots that couldn't be moved yet, and live in the old record until they can
    this.shut = {}; // records that can't be read and couldn't be set aside either, so they mustn't be written
    this.let = 0; // pictures given up to make room
  }
  // ---- reading ----
  // Brings `m` up to date with what any window has written since. Anything that hasn't changed isn't read again.
  read(m) {
    const t = get(`${this.key}:all`);
    if (t === null) delete this.text.all;
    else if (t !== this.text.all) {
      const d = read(t);
      if (thing(d)) {
        if (thing(d.settings)) m.settings = tidy(d.settings);
        this.eggs(m, d.eggs);
        if (d.got) m.got = true;
        if (typeof d.mark === 'string' && d.mark) m.mark = d.mark;
        this.text.all = t;
      } else if (this.aside('torn', t)) drop(`${this.key}:all`);
      else this.shut.all = t;
    }
    for (const i of N) this.readSlot(m, i);
    for (let tries = 0; tries < 3; tries++) {
      const o = get(this.old);
      if (o === null || o === this.text.old || this.collect(m, o)) break;
    }
    return m;
  }
  readSlot(m, i) {
    const k = `${this.key}:${i}`,
      t = get(k);
    if (t === null) {
      delete this.text[i]; // gone: what's in memory is all there is, so it's written again next time
      this.sig[i] = undefined;
      return;
    }
    if (t === this.text[i]) return;
    const d = read(t);
    if (!thing(d) || !(d.slot === null || isSlot(d.slot))) {
      if (this.shut[i] === t) return;
      m.slots[i] = null;
      delete this.text[i];
      this.sig[i] = undefined;
      if (this.aside('torn', t)) drop(k);
      else this.shut[i] = t;
      return;
    }
    delete this.shut[i];
    m.slots[i] = d.slot;
    m.revs[i] = +d.rev || 0;
    m.want[i] = +d.want || 0;
    m.cleared[i] = !!d.cleared;
    this.from[i] = +d.from || 0;
    this.eggs(m, d.eggs);
    this.text[i] = t;
    this.sig[i] = this.sign(m, i);
  }
  eggs(m, list) {
    if (Array.isArray(list)) m.eggs = [...new Set([...m.eggs, ...list.filter((e) => typeof e === 'string')])];
  }
  // Moves whatever a game from before has left in the old record. True when that's finished with for now.
  collect(m, text) {
    let d = read(text),
      safe = true;
    const torn = !thing(d) || d.v !== 1 || !Array.isArray(d.slots);
    delete this.shut.old;
    if (torn) {
      safe = this.aside('torn', text);
      if (!safe) this.shut.old = text;
      d = salvage(text);
    }
    const first = this.text.all === undefined,
      list = (v, i) => (Array.isArray(v) ? v[i] : 0);
    if (first) {
      if (thing(d.settings)) m.settings = tidy({ ...m.settings, ...d.settings });
      if (d.got) m.got = true;
      if (typeof d.mark === 'string' && d.mark) m.mark = d.mark;
    }
    this.eggs(m, d.eggs);
    this.still = {};
    for (const i of N) {
      const s = d.slots[i],
        mine = m.slots[i],
        known = this.text[i] !== undefined;
      if (s?.moved) continue;
      if (s && !isSlot(s)) safe = this.aside('torn', JSON.stringify(s)) && safe;
      if (!isSlot(s)) {
        if (known || !(list(d.revs, i) || list(d.cleared, i) || list(d.want, i))) continue;
      } else {
        if (known && (+s.at || 0) <= this.from[i]) continue; // moved before, and the page closed before the note was left
        if (known && mine && (mine.at !== this.from[i] || !follows(s, mine))) {
          // Both have been played on, or theirs is another game altogether. Ours stays, and theirs is set aside whole unless
          // the server has it. With no room for that, the whole old record is left as it is. (`still` is only for a game that
          // is also the one in memory: the next save would take it for moved, and write over it.)
          if (!(this.box && s.dirty === false) && !this.aside('spare', pack(s))) safe = false;
          continue;
        }
      }
      m.slots[i] = isSlot(s) ? s : null;
      m.revs[i] = +list(d.revs, i) || 0;
      m.want[i] = +list(d.want, i) || 0;
      m.cleared[i] = !!list(d.cleared, i);
      const was = this.from[i];
      this.from[i] = (isSlot(s) && +s.at) || 0;
      if (!this.write(m, i)) {
        this.from[i] = was;
        if (isSlot(s)) this.still[i] = s;
      }
    }
    const done = this.writeAll(m);
    this.text.old = text;
    if (!safe || !done) return true; // left exactly as it was
    if (!torn && !N.some((i) => isSlot(d.slots[i]))) return true; // nothing in it to collect
    if (get(this.old) !== text) return false; // it has just been saved again: once more
    const note = this.note(m, d);
    if (set(this.old, note)) this.text.old = note;
    return true;
  }
  // What a game from before finds in the old record. Its own next save sees a newer one there, and stops.
  note(m, d) {
    return JSON.stringify({
      v: 1,
      slots: N.map((i) => {
        const s = m.slots[i],
          at = (+d.slots[i]?.at || 0) + (d.slots[i]?.moved ? 0 : 1);
        if (this.still[i]) return this.still[i];
        return (
          s && {
            at: Math.max(at, 1),
            name: s.name,
            species: s.species,
            align: s.align,
            size: s.size,
            mins: s.mins,
            state: { v: 999 },
            dirty: false,
            moved: true,
          }
        );
      }),
      settings: m.settings,
      eggs: m.eggs,
      revs: N.map((i) => (this.still[i] ? m.revs[i] : 0)), // so for somebody signed in it fetches their games from the server
      cleared: [false, false, false],
      want: [0, 0, 0],
      got: m.got,
      mark: '', // so the server takes it for another computer, and asks before anything is replaced
    });
  }
  // ---- writing ----
  // Only what has changed is written. False when something couldn't be.
  save(m) {
    let ok = true;
    for (const i of N)
      if (this.sig[i] !== this.sign(m, i) && (m.slots[i] || !this.shut[i])) ok = this.write(m, i) && ok;
    ok = this.writeAll(m) && ok;
    this.tell(m);
    return ok;
  }
  // Keeps the note in the old place true to the list of games, so an older copy of the game never says a taken place is empty.
  tell(m) {
    const t = get(this.old),
      d = t === null ? { slots: [] } : read(t);
    if ((t !== null && t !== this.text.old) || !thing(d) || !Array.isArray(d.slots) || d.slots.some(isSlot)) return;
    if (N.every((i) => m.slots[i]?.name === d.slots[i]?.name)) return;
    const note = this.note(m, d);
    if (set(this.old, note)) this.text.old = note;
  }
  sign(m, i) {
    const s = m.slots[i];
    return JSON.stringify([s && { ...s, state: this.seen(s.state) }, m.revs[i], m.want[i], m.cleared[i]]);
  }
  // A number for each state object, so a new one is noticed without reading all of it.
  seen(o) {
    this.ids ||= new WeakMap();
    if (!this.ids.has(o)) this.ids.set(o, (this.n = (this.n || 0) + 1));
    return this.ids.get(o);
  }
  write(m, i) {
    const s = m.slots[i],
      empty = !s && !m.revs[i] && !m.want[i] && !m.cleared[i] && !this.from[i];
    if (empty && this.text[i] === undefined) return true;
    if (this.shut[i]) return false;
    const from = (this.still[i] && +this.still[i].at) || this.from[i];
    const text = JSON.stringify({
      v: 1,
      rev: m.revs[i],
      want: m.want[i],
      cleared: m.cleared[i],
      from,
      eggs: m.eggs,
      slot: s,
    });
    if (this.put(`${this.key}:${i}`, text)) {
      this.text[i] = text;
      this.from[i] = from;
      this.sig[i] = this.sign(m, i);
      if (this.still[i]) {
        delete this.still[i];
        this.text.old = undefined; // there's room now, so the old record can be tidied
      }
      return true;
    }
    // No room for a second copy, but there is for this one in the place of the one it came from.
    const d = this.still[i] && read(get(this.old));
    if (!thing(d) || !Array.isArray(d.slots)) return false;
    d.slots[i] = s;
    const old = JSON.stringify(d);
    if (!this.put(this.old, old)) return false;
    this.still[i] = s;
    this.text.old = old;
    this.sig[i] = this.sign(m, i);
    return true;
  }
  writeAll(m) {
    if (this.shut.all) return false;
    const text = JSON.stringify({ v: 1, settings: m.settings, eggs: m.eggs, got: m.got, mark: m.mark });
    if (text === this.text.all) return true;
    if (!this.put(`${this.key}:all`, text)) return false;
    this.text.all = text;
    return true;
  }
  // Writes a record and reads it back. The game matters more than the pictures, so when there's no room the oldest ones go,
  // and only as many as it takes. If even all of them wouldn't be enough, they stay.
  put(k, text) {
    if (set(k, text)) return get(k) === text;
    const a = albumKey(this.box),
      shots = get(a);
    if (!shots) return false;
    drop(a);
    const ok = set(k, text),
      list = read(shots);
    if (!ok || !Array.isArray(list)) {
      set(a, shots);
      return ok && get(k) === text;
    }
    do this.let++;
    while (dropOldest(list) && !set(a, JSON.stringify(list)));
    return get(k) === text;
  }
  // ---- set aside ----
  // 'torn' is a record that couldn't be read, exactly as it was found. 'spare' is a whole game, ready to be a file.
  aside(kind, text) {
    for (let n = 1; n <= ASIDE; n++) {
      const k = `${this.key}:${kind}${n}`,
        was = get(k);
      if (was === text) return true;
      if (was === null) return this.put(k, text);
    }
    return false;
  }
  kept() {
    const out = [];
    for (const kind of ['torn', 'spare'])
      for (let n = 1; n <= ASIDE; n++) {
        const key = `${this.key}:${kind}${n}`,
          text = get(key);
        if (text !== null) out.push({ kind, key, text });
      }
    for (const [i, text] of Object.entries(this.shut))
      if (!out.some((o) => o.text === text))
        out.push({ kind: 'torn', key: i === 'old' ? this.old : `${this.key}:${i}`, text });
    return out;
  }
  forget(key) {
    if (key !== this.old && !key.startsWith(`${this.key}:`)) return;
    drop(key);
    for (const i of Object.keys(this.shut))
      if (key === (i === 'old' ? this.old : `${this.key}:${i}`)) delete this.shut[i];
  }
  // Signing out takes everything with it, except what was set aside.
  clear() {
    for (const k of [this.old, `${this.key}:all`, ...N.map((i) => `${this.key}:${i}`), albumKey(this.box)]) drop(k);
  }
  // A look at somebody else's shelf, changing nothing.
  static peek(box) {
    const S = new Shelf(box),
      o = read(get(S.old)),
      slots = [],
      eggs = [...(read(get(`${S.key}:all`))?.eggs || []), ...(o?.eggs || [])];
    for (const i of N) {
      const r = read(get(`${S.key}:${i}`)),
        s = r ? r.slot : o?.slots?.[i];
      slots.push(isSlot(s) ? s : null);
    }
    return { slots, eggs: eggs.filter((e) => typeof e === 'string') };
  }
}
export const pack = (slot) => JSON.stringify({ game: 'colossling', v: 1, slot });
