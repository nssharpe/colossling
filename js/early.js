// A button pressed on the card in index.html, before the game was there to hear it. That page remembers the last one, and
// it's pressed for real as soon as the real title is up, if it still means the same thing.
import { sync } from './store.js';
import * as cloud from './cloud.js';

export function carryOn(screen = document.querySelector('#screen')) {
  const p = globalThis.early;
  globalThis.early = null;
  if (!p || p.who !== (cloud.player()?.id || null)) return;
  const x = sync().slots[p.i],
    same = {
      new: () => !x && cloud.ready(),
      load: () => !!x && x.name === p.name && x.species === p.species && !cloud.cloud.clash[p.i],
      open: () => !x && cloud.ready(),
      a: () => !cloud.player(),
    }[p.what];
  if (!same?.()) return;
  const b = screen.querySelector(p.what === 'a' ? '[data-a="signin"]' : `[data-${p.what}="${p.i}"]`);
  // A browser only opens its "choose a file" window right after a press. Too late for that, the button is ready under the hand.
  if (p.what === 'open' && navigator.userActivation?.isActive === false) b?.focus();
  else b?.click();
}
