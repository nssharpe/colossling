// What the player is told when saving doesn't go as it should, and the way out each time: a file of their own.
import { aside, throwAway, loadAll, saveAll, letGo } from './store.js';
import { player } from './cloud.js';

const $ = (s) => document.querySelector(s),
  TOLD = 'colossling:week';
// Apple's browsers clear what a website has stored when it hasn't been visited for a week of use. Not once it's on the Home Screen.
const forgets = () =>
  /^Apple/.test(navigator.vendor || '') && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches;
const told = () => {
  try {
    return !!localStorage.getItem(TOLD);
  } catch {
    return true;
  }
};

export function toFile(text, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = `${name.replace(/[^\p{L}\p{N} _-]/gu, '')}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---- on the title ----
let filed = {};
export function notes() {
  const list = aside(),
    line = (o, says) =>
      `<div class="keepnote" role="alert"><p>${says}</p><button class="link" data-keep="file" data-key="${o.key}">${o.kind === 'torn' ? 'Save what’s left to a file' : 'Save to a file'}</button>${filed[o.key] ? `<button class="link" data-keep="drop" data-key="${o.key}">Forget about it</button>` : ''}</div>`,
    torn = list.find((o) => o.kind === 'torn'),
    spare = list.find((o) => o.kind === 'spare'),
    slot = loadAll().slots.findIndex((s) => s?.mins >= 5);
  let out = '';
  if (torn)
    out += line(
      torn,
      'Part of what this browser had saved is damaged and can’t be opened. Nothing has been thrown away, and the games you can see are fine.',
    );
  if (spare)
    out += line(
      spare,
      'Two different games turned up in the same place. One is in the list below, and the other has been put aside for you.',
    );
  if (!out && slot >= 0 && forgets() && !player() && !told())
    out = `<div class="keepnote"><p>This browser clears a game’s saves when you stay away for more than a week. If you might, save yours to a file first. It opens again here, or on any computer.</p><button class="link" data-save="${slot}" data-keep="week">Save to a file</button><button class="link" data-keep="week">Got it</button></div>`;
  return out;
}
// True when the button was one of ours and has been seen to.
export function act(b, ui) {
  const { keep, key } = b.dataset;
  if (keep === 'week') {
    try {
      localStorage.setItem(TOLD, '1');
    } catch {
      /* it will say so again */
    }
    b.closest('.keepnote').remove();
    return !b.dataset.save;
  }
  const o = key && aside().find((x) => x.key === key);
  if (!o) return !!keep;
  if (keep === 'file') {
    toFile(o.text, o.kind === 'torn' ? 'Colossling damaged save' : 'Colossling other copy');
    filed[key] = true;
  } else throwAway(key);
  ui.title();
  return true;
}

// ---- while playing ----
// A warning that stays until a save has gone through. Meanwhile the game is only in memory, so leaving the page asks first.
let timer = 0,
  said = 0;
const stay = (e) => e.preventDefault();
export function unsaved(game, on) {
  const bar = $('#unsaved');
  if (letGo() > said) {
    if (!said)
      game.ui.toast('This browser was full, so your oldest pictures made room for your game.', 'plain', 'first');
    said = letGo();
  }
  if (!bar || bar.hidden === !on) return;
  bar.hidden = !on;
  clearInterval(timer);
  removeEventListener('beforeunload', stay);
  if (!on) return;
  addEventListener('beforeunload', stay);
  timer = setInterval(() => {
    if (!game.playing && saveAll()) unsaved(game, false);
  }, 10000);
  bar.onclick = (e) => {
    if (!e.target.closest('button')) return;
    game.save();
    game.ui.saveFile(game.slot);
  };
}
export const BAR =
  '<div id="unsaved" class="panel" role="alert" hidden><span>This browser won’t let the game save just now. Save it to a file before you stop.</span><button>Save to a file</button></div>';
