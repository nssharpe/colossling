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
  assert.match(html, /<button class="big go" disabled>Play<\/button>/);
});
test('it lists the saved games by name from the short list, and a name can’t carry anything into the page', () => {
  const code = /<script>\n([\s\S]*?)<\/script>/.exec(html)[1],
    names = [{}, {}];
  let row = '';
  const made = {
    remove() {},
    set innerHTML(t) {
      row = t;
    },
  };
  new Function('localStorage', 'document', code)(
    {
      getItem: (k) =>
        k === 'colossling:v1' ? JSON.stringify({ slots: [{ name: '<b>Moss' }, null, { name: 'Fern' }] }) : null,
    },
    { querySelector: () => made, querySelectorAll: () => names },
  );
  assert.deepEqual(
    names.map((n) => n.textContent),
    ['<b>Moss', 'Fern'],
  );
  assert.doesNotMatch(row, /Moss/);
  assert.equal(row.match(/New game/g).length, 1);
});
