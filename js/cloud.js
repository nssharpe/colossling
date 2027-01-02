// Signing in, and keeping a player's saves the same on every device.
//
// The copy in this browser is always the one being played, so the game works just as well with no internet. Uploads
// happen in the background. Each save knows which server copy it carried on from (`rev`) and whether it has anything the
// server hasn't got yet (`dirty`). If two devices have both played on, neither copy is thrown away: the player picks.
import { SAVE_VERSION, World } from './sim/world.js';
import * as store from './store.js';
import { SAVES, canSign } from './config.js';

const ME = 'colossling:me';
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
// `?saves=http://127.0.0.1:8790` tries things out against a test server, but only from this computer.
const SERVER =
  (local && /^http:\/\/127\.0\.0\.1:\d+$/.exec(new URLSearchParams(location.search).get('saves') || '')?.[0]) || SAVES;
const GAP = 90000; // at most one upload this often while playing
let me = null;
try {
  me = JSON.parse(localStorage.getItem(ME));
} catch {
  /* not signed in */
}
if (!me?.token || !me.id || !canSign(location)) me = null;
store.useBox(me?.id);

export const player = () => me;
export const offered = canSign(location);
// status: 'idle' | 'busy' | 'offline' | 'old' (this page needs reloading). clash: slot -> what the server has instead.
export const cloud = { status: 'idle', saved: 0, clash: {}, onchange: null };
const tell = () => cloud.onchange?.();

class Trouble extends Error {
  constructor(code, more) {
    super(code);
    this.more = more;
  }
}
async function call(method, path, body, { quick = 0 } = {}) {
  const text = body && JSON.stringify(body);
  let r;
  try {
    r = await fetch(SERVER + path, {
      method,
      keepalive: !!text && text.length < 60000,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(me ? { Authorization: `Bearer ${me.token}` } : {}),
      },
      body: text,
      signal: AbortSignal.timeout(quick || 20000),
    });
  } catch {
    throw new Trouble('offline');
  }
  const o = await r.json().catch(() => ({ error: 'down' }));
  if (!r.ok) throw new Trouble(o.error || 'down', o);
  return o;
}

// The secret word never leaves this browser. What's sent is the result of scrambling it many times over.
export async function scramble(name, word) {
  const e = new TextEncoder(),
    tidy = (s) => s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase(),
    k = await crypto.subtle.importKey('raw', e.encode(tidy(word)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-512', salt: e.encode(`colossling|${tidy(name)}`), iterations: 220000 },
    k,
    256,
  );
  return [...new Uint8Array(bits)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const through = async (bytes, S) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(S)).arrayBuffer());
export async function shrink(state) {
  const b = await through(new TextEncoder().encode(JSON.stringify(state)), new CompressionStream('gzip'));
  let s = '';
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return btoa(s);
}
export async function grow(text) {
  return store.clean(
    JSON.parse(
      new TextDecoder().decode(
        await through(
          Uint8Array.from(atob(text), (c) => c.charCodeAt(0)),
          new DecompressionStream('gzip'),
        ),
      ),
    ),
  );
}

// ---- signing in and out ------------------------------------------------------------------------------
// `here` says whether the card that asked is still on the screen. If not, a game may be open by now, and its saves must stay put.
function enter(o, here) {
  if (here && !here()) throw new Trouble('left');
  me = { token: o.token, id: o.id, name: o.name };
  try {
    localStorage.setItem(ME, JSON.stringify(me));
  } catch {
    /* this visit only */
  }
  store.useBox(me.id);
  cloud.clash = {};
  cloud.saved = 0;
}
export async function join(code, name, word, here) {
  enter(await call('POST', '/join', { code, name, key: await scramble(name, word) }), here);
  await pull();
}
export async function signIn(name, word, here) {
  enter(await call('POST', '/in', { name, key: await scramble(name, word) }), here);
  await pull();
}
export const invitation = (code) => call('GET', `/invite?c=${encodeURIComponent(code)}`);
export const unsent = () => {
  const m = store.sync();
  return me ? m.slots.filter((s, i) => (s ? s.dirty : m.cleared[i])).length : 0;
};
// False until this browser has seen what the player already has. Until then an empty slot may not really be empty.
export const ready = () => !me || store.sync().got;
export async function signOut() {
  try {
    await push(true);
  } catch {
    /* the screen has already said so */
  }
  if (unsent()) return false; // nothing may be lost by signing out
  try {
    await call('POST', '/out', {});
  } catch {
    /* the server forgets about it in its own time */
  }
  forget();
  return true;
}
function forget() {
  const id = me?.id;
  me = null;
  try {
    localStorage.removeItem(ME);
  } catch {
    /* nothing kept */
  }
  store.useBox(null, id);
  cloud.clash = {};
  cloud.status = 'idle';
  tell();
}
export async function newWord(old, word) {
  await call('POST', '/word', { old: await scramble(me.name, old), key: await scramble(me.name, word) });
}
// Somebody changed the secret word elsewhere, so this device has to sign in again. Its copy stays until then.
function put(code) {
  cloud.status =
    code === 'old-game' ? 'old' : code === 'signed-out' ? 'out' : code === 'slow-down' ? 'busy' : 'offline';
  tell();
}

// ---- keeping both ends the same ------------------------------------------------------------------------
let working = null; // one conversation with the server at a time
const alone = (f) => (navigator.locks ? navigator.locks.request('colossling:saves', f) : f()); // two windows take turns
const turn = (f) => {
  const next = (working || Promise.resolve()).catch(() => {}).then(() => alone(f));
  working = next;
  return next;
};

const looks = (head) => ({ at: head.at, ...head.info });
const about = (s) => ({
  name: s.name,
  species: s.species,
  align: s.align,
  size: s.size,
  mins: s.mins,
  isle: s.state.isle || 'home',
  by: store.mark(),
});
// Nothing would be lost by carrying on from this copy: it came from this browser (the answer got lost on the way), or the slot was emptied.
const harmless = (h) => !h.info || h.info.by === store.mark();
async function fetchSlot(i, rev) {
  const got = await call('GET', `/save?slot=${i}${rev ? `&rev=${rev}` : ''}`);
  if (got.v > SAVE_VERSION) throw new Trouble('old-game');
  const state = got.info ? await grow(got.body) : null;
  return { rev: got.rev, slot: state && store.asSlot(state, got.info) };
}
// The server won't put an older kind of save over a newer one, so saves from an older version are brought up to date first.
const current = (state) => {
  if (state.v >= SAVE_VERSION) return state;
  try {
    return World.load(structuredClone(state))?.save() || state;
  } catch {
    return state;
  }
};
// `keep` asks the server to hold on to the copy this one replaces for longer than usual.
async function up(i, s, base, keep) {
  const state = s && current(s.state);
  return call('POST', `/save?slot=${i}`, {
    base,
    keep: !!(keep || s?.keep),
    v: s ? state.v : SAVE_VERSION,
    body: s ? await shrink(state) : '',
    info: s && about(s),
    eggs: store.sync().eggs,
  });
}
// Ours got there, but this page was gone before it could be told, and another computer has carried on from it since. Then
// nothing here is missing online, so there's nothing to choose between.
async function arrived(i, s) {
  const base = store.sync().revs[i] || 0,
    mine = JSON.stringify(store.clean(current(s.state)));
  const sentHere = (await call('GET', `/older?slot=${i}`)).list.filter(
    (h) => h.rev > base && h.info?.by === store.mark(),
  );
  for (const h of sentHere.slice(0, 3))
    if (JSON.stringify((await fetchSlot(i, h.rev)).slot?.state) === mine) return true;
  return false;
}
const top = async (i) => (await call('GET', '/state')).slots.find((x) => x.slot === i);

// The player chose the other computer's copy. Ours goes up first so it can still be found among the older saves, and then
// theirs carries on from there. `want` remembers the choice, so losing the connection halfway changes nothing.
async function finish(i, h) {
  const m = store.sync(),
    s = m.slots[i],
    was = s?.at || 0;
  let t;
  try {
    t = await fetchSlot(i, m.want[i]);
  } catch (e) {
    if (e.message === 'not-found') store.setWant(i, 0);
    throw e;
  }
  let rev = h.rev;
  if (rev === m.want[i]) {
    if (s) rev = (await up(i, s, rev, true)).rev;
  } else if (!harmless(h)) {
    store.setWant(i, 0);
    return false;
  }
  if (t.slot) t.slot.keep = true;
  return store.takeSlot(i, t.slot, rev, { dirty: true, was });
}
// Bring down whatever is newer. Called at the title, never in the middle of a game.
export const pull = (quick) =>
  turn(async () => {
    if (!me) return;
    cloud.status = 'busy';
    tell();
    try {
      const S = await call('GET', '/state', null, { quick });
      store.addEggs(S.eggs);
      cloud.clash = {};
      for (let i = 0; i < 3; i++) {
        const h = S.slots.find((x) => x.slot === i),
          m = store.sync(),
          mine = m.slots[i],
          at = m.revs[i] || 0,
          was = mine?.at || 0;
        if (h && m.want[i] && (await finish(i, h))) continue;
        if (!h || h.rev === at) continue;
        if (mine?.dirty) {
          if (harmless(h)) {
            store.rebase(i, h.rev);
            continue;
          }
          if (!(await arrived(i, mine))) {
            cloud.clash[i] = { rev: h.rev, info: looks(h) };
            continue;
          }
        }
        const { rev, slot } = await fetchSlot(i);
        store.takeSlot(i, slot, rev, { was });
      }
      store.gotAll();
      cloud.status = 'idle';
      cloud.saved = Date.now();
      tell();
      await send();
    } catch (e) {
      put(e.message);
    }
  });
// Send up whatever the server hasn't got. One slot being refused doesn't hold up the others.
async function send() {
  if (!me) return;
  let refused = null;
  for (let i = 0; i < 3; i++)
    try {
      await sendOne(i);
    } catch (e) {
      if (!['old-game', 'bad-save'].includes(e.message)) throw e;
      refused = e;
    }
  if (refused) throw refused;
}
async function sendOne(i) {
  const m = store.sync(),
    s = m.slots[i];
  if (cloud.clash[i] || m.want[i] || !(s?.dirty || m.cleared[i])) return;
  cloud.status = 'busy';
  tell();
  const there = async (e) => {
      if (e.message !== 'elsewhere') throw e;
      return e.more.head || top(i);
    },
    clash = (h) => {
      cloud.clash[i] = { rev: h.rev, info: looks(h) };
    };
  let r = null;
  try {
    r = await up(i, s, m.revs[i] || 0);
  } catch (e) {
    const h = await there(e);
    if (harmless(h))
      try {
        r = await up(i, s, h.rev);
      } catch (e2) {
        clash(await there(e2));
      }
    else if (s) clash(h);
    else {
      const t = await fetchSlot(i);
      store.takeSlot(i, t.slot, t.rev, { was: 0 });
    }
  }
  if (r) {
    store.sent(i, s?.at, r.rev);
    cloud.saved = Date.now();
  }
  cloud.status = 'idle';
  tell();
}
// Resolves when nothing is on its way up or down, or after `ms` if that takes too long.
export const settled = (ms) =>
  Promise.race([
    Promise.resolve(working).catch(() => {}),
    new Promise((ok) => {
      setTimeout(ok, ms);
    }),
  ]);
let last = 0,
  timer = 0;
export function push(now = false) {
  if (!me) return Promise.resolve();
  clearTimeout(timer);
  const wait = now ? 0 : last + GAP - Date.now();
  if (wait > 0) {
    timer = setTimeout(() => push(true), wait);
    return Promise.resolve();
  }
  last = Date.now();
  return turn(async () => {
    try {
      await send();
    } catch (e) {
      put(e.message);
    }
  });
}
addEventListener('online', () => push(true));
// The page is closing, with no time left to wait for anything. The service worker (web/sw.js) outlives it and sends the last stretch.
// If that gets there, `arrived` finds out next time. If not, it goes up when this computer is used again.
export function leave() {
  const helper = navigator.serviceWorker?.controller;
  if (!me || !helper) return;
  const m = store.sync();
  for (const i of [0, 1, 2]) {
    const s = m.slots[i];
    if (!s?.dirty || cloud.clash[i] || m.want[i]) continue;
    const state = current(s.state);
    helper.postMessage({
      send: `${SERVER}/save?slot=${i}`,
      token: me.token,
      text: JSON.stringify(state),
      rest: { base: m.revs[i] || 0, keep: !!s.keep, v: state.v, info: about(s), eggs: m.eggs },
    });
  }
}

// The player has looked at both copies and picked one. The other stays on the server among the older saves.
export const keepMine = (i) =>
  turn(async () => {
    const c = cloud.clash[i];
    if (!c) return;
    try {
      store.rebase(i, c.rev);
      delete cloud.clash[i];
      await send();
    } catch (e) {
      put(e.message);
    }
    tell();
  });
export const takeTheirs = (i) =>
  turn(async () => {
    const c = cloud.clash[i];
    if (!c) return;
    store.setWant(i, c.rev);
    try {
      const h = await top(i);
      if (await finish(i, h)) {
        delete cloud.clash[i];
        cloud.status = 'idle';
        await send();
      } else cloud.clash[i] = { rev: h.rev, info: looks(h) }; // it has been played on again in the meantime, so ask again
    } catch (e) {
      put(e.message);
    }
    tell();
  });
// Has another device played on since this one last looked? Asked when a laptop left open is picked up again.
export async function behind(i) {
  if (!me) return false;
  try {
    const h = (await call('GET', '/state', null, { quick: 6000 })).slots.find((x) => x.slot === i),
      m = store.sync();
    return !!h && h.rev > (m.revs[i] || 0) && !!h.info && h.info.by !== store.mark();
  } catch {
    return false;
  }
}
// Leaves out the save that is exactly what's in this browser now.
export const older = async (i) => {
  const m = store.sync(),
    now = m.slots[i] && !m.slots[i].dirty ? m.revs[i] : 0;
  return (await call('GET', `/older?slot=${i}`)).list
    .filter((h) => h.info && h.rev !== now)
    .map((h) => ({ rev: h.rev, ...looks(h) }));
};
// Going back is itself a new save, so it can be undone too. The game here has to be safely online first.
export const goBack = (i, rev) =>
  turn(async () => {
    if (cloud.clash[i]) throw new Trouble('two-copies');
    const { slot } = await fetchSlot(i, rev);
    await sendOne(i);
    if (cloud.clash[i]) throw new Trouble('two-copies');
    const m = store.sync();
    if (m.slots[i]?.dirty || m.cleared[i]) throw new Trouble('offline');
    slot.keep = true;
    store.takeSlot(i, slot, m.revs[i] || 0, { dirty: true });
    try {
      await send();
    } catch (e) {
      put(e.message);
    }
  });
export const SAY = {
  'two-copies': 'This game was played on two computers. Choose which one to keep first.',
  offline: 'No internet just now. Your game is safe on this computer and will catch up later.',
  left: 'You left before that was done. Sign in again from the title.',
  'bad-invite': 'That invitation has been used, or isn’t quite right.',
  'name-taken': 'Somebody has that name already. Try another.',
  'bad-name': 'Use 2 to 20 letters or numbers for your name.',
  'no-match': 'That name and secret word don’t match.',
  'slow-down': 'Too many tries. Wait a minute, then try again.',
  'other-name': 'This invitation is for somebody else’s name.',
  full: 'There’s no room for more players just now.',
  'signed-out': 'You’ve been signed out. Sign in again to carry on.',
  'old-game': 'This copy of the game is out of date. Reload the page.',
};
export const sayWhy = (e) =>
  SAY[e.message] || 'Something went wrong. Your games on this computer are fine. Try again in a minute.';
