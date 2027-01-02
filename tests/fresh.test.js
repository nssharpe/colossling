// A newer game has been put online while this page was open.
import test from 'node:test';
import assert from 'node:assert/strict';
let reloads = 0,
  arrive = null,
  place = null;
globalThis.__BUILD__ = 'old';
globalThis.sessionStorage = { getItem: () => null, setItem() {} };
Object.defineProperty(globalThis, 'location', {
  configurable: true,
  get: () => place,
  set: (o) => (place = { ...o, hostname: 'localhost', reload: () => reloads++ }),
});
globalThis.fetch = (url) =>
  url === 'version.json'
    ? Promise.resolve({ ok: true, json: async () => ({ build: 'new' }) })
    : new Promise((ok) => (arrive = ok));
const { play, save, open } = await import('./lib/page.js'),
  fresh = await import('../js/fresh.js'),
  $ = (s) => document.querySelector(s),
  soon = () => new Promise((r) => setTimeout(r, 5));

test('the title only reloads by itself if nobody has started anything while the new game was on its way', async () => {
  const { ui, g } = play(open(save('v1-won')));
  g.playing = false;
  $('#unsaved').hidden = true;
  $('#fresh').hidden = true;
  ui.title();
  await fresh.look();
  assert.ok(arrive, 'it is being fetched');
  g.playing = true; // a game was opened in the meantime
  arrive({});
  await soon();
  assert.equal(reloads, 0);
  assert.equal($('#fresh').hidden, false, 'so it asks instead');
  g.playing = false;
  $('#fresh').hidden = true;
  fresh.fresh.onchange();
  arrive({});
  await soon();
  assert.equal(reloads, 1);
});
