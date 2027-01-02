// The title that's in the page itself, before any of the game has arrived.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'),
  ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');

test('the first card says what the real title says, so nothing changes under the player’s eyes', () => {
  const lead = (t) => /<p class="lead">(A god game[^<]*)<\/p>/.exec(t)?.[1];
  assert.ok(lead(html));
  assert.equal(lead(html), lead(ui));
  assert.match(html, /<button class="big go" data-first="new 0">Play<\/button>/);
});
const code = /<script>\n([\s\S]*?)<\/script>/.exec(html)[1];
// The first card with these things saved. `press(what)` is a click on one of its buttons.
function card(saved) {
  const names = [{}, {}],
    made = { remove() {}, innerHTML: '' },
    window = {},
    screen = { ...made };
  new Function('localStorage', 'document', 'window', code)(
    { getItem: (k) => (saved[k] ? JSON.stringify(saved[k]) : null) },
    { querySelector: (q) => (q === '#screen' ? screen : made), querySelectorAll: () => names },
    window,
  );
  const press = (first, textContent = 'Play') => {
    const b = { dataset: { first }, textContent, querySelector: () => null };
    screen.onclick({ target: { closest: () => b } });
    return b;
  };
  return { names, row: made.innerHTML, window, press };
}
const LIST = {
  slots: [{ name: '<b>Moss', species: 'brambuck', mins: '<i>' }, null, { name: 'Fern', species: 'owlmoth', mins: 9 }],
};
test('it lists the saved games by name from the short list, and a name can’t carry anything into the page', () => {
  const c = card({ 'colossling:v1': LIST });
  assert.deepEqual(
    c.names.map((n) => n.textContent),
    ['<b>Moss', 'Fern'],
  );
  assert.doesNotMatch(c.row, /Moss|<i>/);
  assert.equal(c.row.match(/New game/g).length, 1);
});
test('a button pressed before the game is there says it was heard, and is pressed for real once the title is up', async () => {
  const { el } = await import('./lib/page.js'),
    { carryOn } = await import('../js/early.js'),
    store = await import('../js/store.js'),
    c = card({ 'colossling:v1': LIST }),
    done = [],
    screen = { querySelector: (q) => ({ click: () => done.push(q), focus: () => done.push(`look at ${q}`) }) },
    then = () => {
      globalThis.early = c.window.early;
      carryOn(screen);
      carryOn(screen);
      return done.splice(0).join();
    },
    game = (i, name, species) => {
      store.openSlot(i);
      store.writeSlot(i, { t: 60, v: 2, creature: { name, species, align: 0, size: 1 } });
    };
  assert.ok(el);
  const one = c.press('open 1', 'Load from a file'),
    two = c.press('load 2', '9 min');
  assert.deepEqual([one.textContent, two.textContent], ['Load from a file', 'One moment…'], 'only the last one counts');
  assert.equal(then(), '', 'there’s no such game any more');
  game(2, 'Reed', 'owlmoth');
  assert.equal(then(), '', 'another game is there now');
  store.clearSlot(2);
  game(2, 'Fern', 'owlmoth');
  assert.equal(then(), '[data-load="2"]', 'and it’s done only once');
  c.press('new 0');
  assert.equal(then(), '[data-new="0"]');
  c.press('new 2');
  assert.equal(then(), '', 'never over a game');
  c.press('a');
  assert.equal(then(), '[data-a="signin"]');
  c.window.early.who = 'somebody';
  assert.equal(then(), '', 'somebody else is signed in now');
  assert.doesNotMatch(html, /data-first[^>]*>(Delete|Save)/);
});
