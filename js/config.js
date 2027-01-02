// Where this copy of the game lives. If you put your own copy online, this is the only file to change.
// The save server is optional: leave SAVES empty and the game simply keeps its saves in the browser.
// Signing in is only offered at SITE itself, so a copy somewhere else never bothers somebody else's server.
export const SITE = 'https://nssharpe.github.io/colossling/';
export const SAVES = 'https://colossling-saves.nssharpe.workers.dev';
export const SOURCE = 'https://github.com/nssharpe/colossling';

// True where signing in can work: on SITE, in the double-click version, and on the computer it's being written on.
export const canSign = (at = globalThis.location) =>
  !!SAVES &&
  !!at &&
  (at.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(at.hostname) || at.hostname === new URL(SITE).hostname);
