// Notices when a newer copy of the game has been put online, and offers it. A page left open for days would otherwise
// go on being the old game, and an old game can't open what a newer one has saved.
// It also lets the browser keep a copy, so the game opens with no internet and can be installed like an app.
const BUILD = typeof __BUILD__ === 'undefined' ? '' : __BUILD__, // set by tools/build.mjs; empty while writing the game
  online = !!BUILD && (location.protocol === 'https:' || location.hostname === 'localhost'),
  EVERY = 20 * 60000;
let asked = 0,
  found = false,
  waiting = null; // the browser's own "install" question, kept until the player wants it

export const fresh = { onchange: null };
export const newer = () => found;
export async function look() {
  if (!online || found || Date.now() - asked < 60000) return found;
  asked = Date.now();
  try {
    const r = await fetch('version.json', { cache: 'no-store', signal: AbortSignal.timeout(8000) }),
      v = r.ok && (await r.json()).build;
    if (typeof v === 'string' && v && v !== BUILD) {
      found = true;
      fresh.onchange?.();
    }
  } catch {
    /* no internet: carry on with this one */
  }
  return found;
}
// The browser may have put the old page away for a while, so fetch the new one past it first. That can take a while, so `still`
// is asked again before the page goes. False when the moment has passed.
export async function update(still = () => true) {
  try {
    await fetch(location.pathname, { cache: 'reload', signal: AbortSignal.timeout(20000) });
  } catch {
    /* the reload below will say so */
  }
  if (!still()) return false;
  location.reload();
  return true;
}

export const canInstall = () => !!waiting;
export async function install() {
  const e = waiting;
  waiting = null;
  await e?.prompt();
  fresh.onchange?.();
}

export function start() {
  if (!online) return;
  navigator.serviceWorker?.register('sw.js').catch(() => {});
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    waiting = e;
    fresh.onchange?.();
  });
  look();
  setInterval(look, EVERY);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) look();
  });
}
