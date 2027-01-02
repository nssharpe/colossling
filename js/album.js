// Small copies of the pictures you've taken, so you can look at them again. They stay in this browser: they'd make a saved game
// half as big again, and which ones you've got is in the saved game already. Each player who signs in has albums of their own.
import { albumKey } from './store.js';
const KEEP = 4,
  OK = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const load = () => {
  try {
    const d = JSON.parse(localStorage.getItem(albumKey()));
    return Array.isArray(d) ? d.filter((o) => o && typeof o.id === 'string' && o.p && typeof o.p === 'object') : [];
  } catch {
    return [];
  }
};
// Which album goes with a game. Every game starts from the same seed, so each one needs a name of its own.
export function bookOf(T) {
  return (T.book ||= Array.from(
    crypto.getRandomValues(new Uint8Array(10)),
    (n) => 'abcdefghijkmnpqrstuvwxyz23456789'[n % 32],
  ).join(''));
}
// One album for each game, newest first. When there's no room, the oldest album goes.
export function keep(id, name, url) {
  if (!OK.test(url)) return false;
  const all = load(),
    mine = all.find((o) => o.id === id) || { id, p: {} };
  mine.p[name] = url;
  const list = [mine, ...all.filter((o) => o !== mine)].slice(0, KEEP);
  while (list.length) {
    try {
      localStorage.setItem(albumKey(), JSON.stringify(list));
      return true;
    } catch {
      if (list.length === 1) return false;
      list.pop();
    }
  }
  return false;
}
export function album(id) {
  const mine = load().find((o) => o.id === id);
  return mine ? Object.fromEntries(Object.entries(mine.p).filter(([, v]) => typeof v === 'string' && OK.test(v))) : {};
}
