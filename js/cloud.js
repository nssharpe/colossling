// Signing in, and keeping a player's saves the same on every device.
//
// The copy in this browser is always the one being played, so the game works just as well with no internet. Uploads
// happen in the background. Each save knows which server copy it carried on from (`rev`) and whether it has anything the
// server hasn't got yet (`dirty`). If two devices have both played on, neither copy is thrown away: the player picks.
import { SAVE_VERSION } from './sim/world.js';
import * as store from './store.js';

const HOME = 'https://colossling-saves.nssharpe.workers.dev', ME = 'colossling:me', HERE = 'colossling:here';
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
// `?saves=http://127.0.0.1:8790` tries things out against a test server, but only from this computer.
const SERVER = (local && /^http:\/\/127\.0\.0\.1:\d+$/.exec(new URLSearchParams(location.search).get('saves') || '')?.[0]) || HOME;
const GAP = 90000; // at most one upload this often while playing
// A number for this browser, made up on the spot, so it can tell its own uploads from another computer's.
let here = ''; try { here = localStorage.getItem(HERE) || ''; if (!/^[0-9a-f]{12}$/.test(here)) localStorage.setItem(HERE, here = [...crypto.getRandomValues(new Uint8Array(6))].map((x) => x.toString(16).padStart(2, '0')).join('')); } catch { /* a new one each visit */ }

let me = null; try { me = JSON.parse(localStorage.getItem(ME)); } catch { /* not signed in */ }
if (!me?.token || !me.id) me = null;
store.useBox(me?.id);

export const player = () => me;
// status: 'idle' | 'busy' | 'offline' | 'old' (this page needs reloading). clash: slot -> what the server has instead.
export const cloud = { status: 'idle', saved: 0, clash: {}, onchange: null, checked: false };
const tell = () => cloud.onchange?.();

class Trouble extends Error { constructor(code, more) { super(code); this.more = more; } }
async function call(method, path, body, { quick = 0 } = {}) {
  const text = body && JSON.stringify(body); let r;
  try { r = await fetch(SERVER + path, { method, keepalive: !!text && text.length < 60000, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(me ? { Authorization: `Bearer ${me.token}` } : {}) }, body: text, signal: AbortSignal.timeout(quick || 20000) }); } catch { throw new Trouble('offline'); }
  const o = await r.json().catch(() => ({ error: 'down' })); if (!r.ok) throw new Trouble(o.error || 'down', o); return o;
}

// The secret word never leaves this browser. What's sent is the result of scrambling it many times over.
export async function scramble(name, word) {
  const e = new TextEncoder(), tidy = (s) => s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase(), k = await crypto.subtle.importKey('raw', e.encode(tidy(word)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-512', salt: e.encode(`colossling|${tidy(name)}`), iterations: 220000 }, k, 256); return [...new Uint8Array(bits)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const through = async (bytes, S) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(S)).arrayBuffer());
export async function shrink(state) { const b = await through(new TextEncoder().encode(JSON.stringify(state)), new CompressionStream('gzip')); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }
export async function grow(text) { return store.clean(JSON.parse(new TextDecoder().decode(await through(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)), new DecompressionStream('gzip'))))); }

// ---- signing in and out ------------------------------------------------------------------------------
function enter(o) { me = { token: o.token, id: o.id, name: o.name }; try { localStorage.setItem(ME, JSON.stringify(me)); } catch { /* this visit only */ } store.useBox(me.id); cloud.clash = {}; cloud.saved = 0; }
export async function join(code, name, word) { enter(await call('POST', '/join', { code, name, key: await scramble(name, word) })); await pull(); }
export async function signIn(name, word) { enter(await call('POST', '/in', { name, key: await scramble(name, word) })); await pull(); }
export const invitation = (code) => call('GET', `/invite?c=${encodeURIComponent(code)}`);
export const unsent = () => (me ? store.sync().slots.filter((s) => s?.dirty).length : 0);
export async function signOut() {
  try { await push(true); } catch { /* the screen has already said so */ }
  if (unsent()) return false; // nothing may be lost by signing out
  try { await call('POST', '/out', {}); } catch { /* the server forgets about it in its own time */ }
  forget(); return true;
}
function forget() { const id = me?.id; me = null; try { localStorage.removeItem(ME); } catch { /* nothing kept */ } store.useBox(null, id); cloud.clash = {}; cloud.status = 'idle'; tell(); }
export async function newWord(old, word) { await call('POST', '/word', { old: await scramble(me.name, old), key: await scramble(me.name, word) }); }
// Somebody changed the secret word elsewhere, so this device has to sign in again. Its copy stays until then.
function put(code) { cloud.status = code === 'old-game' ? 'old' : code === 'signed-out' ? 'out' : code === 'slow-down' ? 'busy' : 'offline'; tell(); }

// ---- keeping both ends the same ------------------------------------------------------------------------
let working = null; // one conversation with the server at a time
const alone = (f) => (navigator.locks ? navigator.locks.request('colossling:saves', f) : f()); // two windows take turns
const turn = (f) => { const next = (working || Promise.resolve()).catch(() => {}).then(() => alone(f)); working = next; return next; };

const looks = (head) => ({ at: head.at, ...head.info });
const about = (s) => ({ name: s.name, species: s.species, align: s.align, size: s.size, mins: s.mins, isle: s.state.isle || 'home', by: here });
// Nothing would be lost by carrying on from this copy: it came from this browser (the answer got lost on the way), or the slot was emptied.
const harmless = (h) => !h.info || h.info.by === here;
async function fetchSlot(i, rev) {
  const got = await call('GET', `/save?slot=${i}${rev ? `&rev=${rev}` : ''}`), state = got.info ? await grow(got.body) : null;
  if (got.v > SAVE_VERSION) throw new Trouble('old-game'); return { rev: got.rev, slot: state && store.asSlot(state, got.info) };
}
// Bring down whatever is newer. Called at the title, never in the middle of a game.
export const pull = (quick) => turn(async () => {
  if (!me) return; cloud.status = 'busy'; tell();
  try {
    const S = await call('GET', '/state', null, { quick }); store.addEggs(S.eggs); cloud.clash = {};
    for (let i = 0; i < 3; i++) {
      const h = S.slots.find((x) => x.slot === i), m = store.sync(), mine = m.slots[i], at = m.revs[i] || 0;
      if (!h || h.rev === at) continue;
      if (mine?.dirty) { if (harmless(h)) store.rebase(i, h.rev); else cloud.clash[i] = { rev: h.rev, info: looks(h) }; continue; }
      const { rev, slot } = await fetchSlot(i); store.takeSlot(i, slot, rev);
    }
    cloud.checked = true; cloud.status = 'idle'; cloud.saved = Date.now(); tell(); await send();
  } catch (e) { put(e.message); }
});
// Send up whatever the server hasn't got.
async function send() {
  if (!me) return;
  for (let i = 0; i < 3; i++) {
    const m = store.sync(), s = m.slots[i], gone = m.cleared[i]; if (cloud.clash[i] || !(s?.dirty || gone)) continue;
    cloud.status = 'busy'; tell();
    const at = s?.at, body = s ? await shrink(s.state) : '', info = s && about(s), up = (base) => call('POST', `/save?slot=${i}`, { base, v: s ? s.state.v : SAVE_VERSION, body, info, eggs: m.eggs });
    const there = async (e) => { if (e.message !== 'elsewhere') throw e; return e.more.head || (await call('GET', '/state')).slots.find((x) => x.slot === i); };
    let r = null; try { r = await up(m.revs[i] || 0); } catch (e) { const h = await there(e); if (!s && !harmless(h)) { const t = await fetchSlot(i); store.takeSlot(i, t.slot, t.rev); } else if (harmless(h)) try { r = await up(h.rev); } catch (e2) { cloud.clash[i] = { rev: (await there(e2)).rev, info: looks(h) }; } else cloud.clash[i] = { rev: h.rev, info: looks(h) }; }
    if (r) { store.sent(i, at, r.rev); cloud.saved = Date.now(); } cloud.status = 'idle'; tell();
  }
}
let last = 0, timer = 0;
export function push(now = false) {
  if (!me) return Promise.resolve(); clearTimeout(timer); const wait = now ? 0 : last + GAP - Date.now();
  if (wait > 0) { timer = setTimeout(() => push(true), wait); return Promise.resolve(); }
  last = Date.now(); return turn(async () => { try { await send(); } catch (e) { put(e.message); } });
}
addEventListener('online', () => push(true));

// The player has looked at both copies and picked one. The other stays on the server among the older saves.
export const keepMine = (i) => turn(async () => { const c = cloud.clash[i]; if (!c) return; try { store.rebase(i, c.rev); delete cloud.clash[i]; await send(); } catch (e) { put(e.message); } tell(); });
export const takeTheirs = (i) => turn(async () => {
  const c = cloud.clash[i]; if (!c) return;
  try {
    // Ours goes up first and straight back under theirs, so it can still be found among the older saves.
    const m = store.sync(), s = m.slots[i], theirs = await call('GET', `/save?slot=${i}`); let rev = theirs.rev;
    if (s) { const a = await call('POST', `/save?slot=${i}`, { base: rev, v: Math.max(theirs.v, s.state.v), body: await shrink(s.state), info: about(s) }), b = await call('POST', `/save?slot=${i}`, { base: a.rev, v: Math.max(theirs.v, s.state.v), body: theirs.body, info: theirs.info }); rev = b.rev; }
    store.takeSlot(i, theirs.info ? store.asSlot(await grow(theirs.body), theirs.info) : null, rev); delete cloud.clash[i]; cloud.status = 'idle';
  } catch (e) { put(e.message); } tell();
});
// Has another device played on since this one last looked? Asked when a laptop left open is picked up again.
export async function behind(i) { if (!me) return false; try { const h = (await call('GET', '/state', null, { quick: 6000 })).slots.find((x) => x.slot === i), m = store.sync(); return !!h && h.rev > (m.revs[i] || 0) && !!h.info && h.info.by !== here; } catch { return false; } }
export const older = async (i) => (await call('GET', `/older?slot=${i}`)).list.filter((h) => h.info).map((h) => ({ rev: h.rev, ...looks(h) }));
// Going back is itself a new save, so it can be undone too.
export const goBack = (i, rev) => turn(async () => { const { slot } = await fetchSlot(i, rev); store.takeSlot(i, slot, store.sync().revs[i] || 0, true); try { await send(); } catch (e) { put(e.message); } });
export const SAY = {
  offline: 'No internet just now. Your game is safe on this computer and will catch up later.', 'bad-invite': 'That invitation has been used, or isn’t quite right.', 'name-taken': 'Somebody has that name already. Try another.', 'bad-name': 'Use 2 to 20 letters or numbers for your name.',
  'no-match': 'That name and secret word don’t match.', 'slow-down': 'Too many tries. Wait a minute, then have another go.', 'other-name': 'This invitation is for somebody else’s name.', full: 'There’s no room for more players just now.', 'signed-out': 'You’ve been signed out. Sign in again to carry on.', 'old-game': 'This copy of the game is out of date. Reload the page.',
};
export const sayWhy = (e) => SAY[e.message] || 'Something went wrong. Your games on this computer are fine. Try again in a minute.';
