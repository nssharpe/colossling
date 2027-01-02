// The Settings card. It opens from the menu, and from a small button in the Spire, the Knots, dreams and when you're small.
// It sits on top of everything and holds the game still, then gives back whatever was there before.
import { words } from './words.js';
import { loadAll, sync, saveAll } from './store.js';
import { TEXT } from './prefs.js';
import * as audio from './audio.js';

const $ = (s, r = document) => r.querySelector(s);
const still = () => matchMedia('(prefers-reduced-motion: reduce)');
const GEAR =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M10.2 1.5h3.6l.5 3 1.9.8 2.5-1.8 2.5 2.6-1.7 2.4.8 2 3 .5v3.5l-3 .6-.8 1.9 1.7 2.5-2.5 2.5-2.5-1.7-1.9.8-.5 3h-3.6l-.5-3-2-.8-2.4 1.7-2.6-2.5 1.8-2.5-.8-1.9-3-.6V11l3-.5.8-2-1.8-2.4 2.6-2.6 2.4 1.8 2-.8zM12 8.3a3.9 3.9 0 1 0 0 7.8 3.9 3.9 0 0 0 0-7.8z"/></svg>';
export const SETTINGS_HTML = `<button id="gear" aria-label="Settings" title="Settings">${GEAR}</button><div id="settings" hidden></div>`;

// Every size in the style sheet follows one number, --text. They're given in pixels there, so the first time anybody asks for
// bigger text each one is rewritten to follow it. At the normal size nothing is touched.
let grown = false;
function grow(rules) {
  for (const r of rules) {
    if (r.cssRules?.length) grow(r.cssRules);
    const size = r.style?.fontSize;
    if (/^[\d.]+px$/.test(size || ''))
      r.style.setProperty('font-size', `calc(${size} * var(--text))`, r.style.getPropertyPriority('font-size'));
  }
}
export function textSize(k) {
  if (k !== 1 && !grown) {
    grown = true;
    for (const sheet of document.styleSheets)
      try {
        grow(sheet.cssRules);
      } catch {
        /* a sheet from somewhere else, such as a browser add-on */
      }
  }
  for (const v of ['--text', '--asked']) document.documentElement.style.setProperty(v, k);
  document.body.classList.toggle('bigtext', k > 1);
}

export class Settings {
  constructor(ui, game) {
    this.ui = ui;
    this.g = game;
    this.on = false;
  }
  hook() {
    $('#gear').onclick = () => this.open();
    still().addEventListener?.('change', () => this.apply());
    // Changed in another window of the game: it counts here too, at once.
    addEventListener('storage', (e) => {
      if (!/:all$/.test(e.key || '')) return;
      const S = sync().settings;
      audio.setSound(S.sound);
      audio.setMusic(S.music);
      this.apply();
    });
    this.apply();
  }
  get calm() {
    return loadAll().settings.calm ?? still().matches;
  }
  // Puts every setting to work. Cheap enough to call after each change.
  apply() {
    const S = loadAll().settings,
      C = this.g.controls;
    audio.setVolume(S.vol, S.mvol);
    textSize(S.text);
    document.body.classList.toggle('calm', this.calm);
    if (C) {
      C.calm = this.calm;
      C.sticky = S.sticky;
    }
  }
  set(k, v) {
    sync().settings[k] = v;
    saveAll();
    this.apply();
  }
  open() {
    if (this.on) return;
    this.on = true;
    this.from = this.ui.byKey ? document.activeElement : null; // a mouse click leaves nothing behind for Space to press
    this.was = this.g.paused;
    this.g.paused = true;
    this.g.controls.cancel();
    const S = loadAll().settings,
      box = $('#settings'),
      tick = (k, on, text, more = '') =>
        `<label class="tick"><input type="checkbox" data-k="${k}" ${on ? 'checked' : ''}><span>${text}${more ? `<small>${more}</small>` : ''}</span></label>`,
      slide = (k, v, text) =>
        `<label class="slide"><span>${text}</span><input type="range" data-k="${k}" min="0" max="10" step="1" value="${Math.round(v * 10)}"></label>`,
      pick = (k, now, all) =>
        `<div class="pick" role="group" aria-labelledby="set-${k}">${Object.entries(all)
          .map(
            ([v, n]) =>
              `<button data-k="${k}" data-v="${v}" aria-pressed="${String(now) === String(v)}"${k === 'text' ? ` style="font-size:${16 * v}px"` : ''}>${n}</button>`,
          )
          .join('')}</div>`;
    box.innerHTML =
      words(`<div class="card" role="dialog" aria-modal="true" aria-labelledby="set-head"><div class="cardhead"><h1 id="set-head">Settings</h1><button data-a="shut">Done</button></div>
<section><h2>Sound</h2><div class="pair">${tick('sound', S.sound, 'Sound')}${slide('vol', S.vol, 'How loud')}</div><div class="pair">${tick('music', S.music, 'Music')}${slide('mvol', S.mvol, 'How loud')}</div></section>
<section><h2 id="set-text">Text size</h2>${pick('text', S.text, TEXT)}</section>
<section><h2>Movement</h2>${tick('calm', this.calm, 'Calmer motion', 'Less shaking, bouncing and sliding.')}${tick('sticky', S.sticky, 'Click once to pick up, and again to let go', 'No need to hold the button down while you carry things.')}</section>
<section><h2 id="set-helpers">Posset and Urk</h2>${pick('helpers', this.ui.helpers.level, { all: 'Chatty', few: 'Only when it matters', off: 'Away' })}</section></div>`);
    box.hidden = false;
    box.onclick = (e) => {
      const b = e.target.closest('button');
      if (e.target === box || b?.dataset.a === 'shut') return this.shut();
      if (!b?.dataset.k) return;
      for (const o of b.parentNode.children) o.setAttribute('aria-pressed', o === b);
      if (b.dataset.k === 'helpers') return this.ui.helpers.choose(b.dataset.v);
      this.set(b.dataset.k, Number(b.dataset.v));
    };
    box.oninput = (e) => {
      const i = e.target,
        k = i.dataset.k;
      if (k === 'sound') this.g.setSound(i.checked);
      else if (k === 'music') this.g.setMusic(i.checked);
      else if (i.type === 'range') {
        this.set(k, Number(i.value) / 10);
        if (k === 'vol' && performance.now() - (this.rang || 0) > 250) {
          this.rang = performance.now();
          this.g.sound('store');
        }
      } else this.set(k, i.checked);
    };
    $('[data-a]', box).focus({ preventScroll: true });
  }
  shut() {
    if (!this.on) return;
    this.on = false;
    $('#settings').hidden = true;
    $('#settings').innerHTML = '';
    this.g.paused = this.was;
    if (this.from?.isConnected) this.from.focus?.({ preventScroll: true });
    else document.activeElement?.blur?.();
  }
  // Keys while it's open belong to it, and Esc only ever closes the card, never what's behind it.
  key(e) {
    if (!this.on) return false;
    if (e.code === 'Escape') this.shut();
    else if (e.code === 'Tab') {
      const all = [...$('#settings').querySelectorAll('button, input')],
        at = all.indexOf(document.activeElement);
      if (e.shiftKey ? at <= 0 : at === all.length - 1) {
        e.preventDefault();
        all.at(e.shiftKey ? -1 : 0).focus();
      }
    }
    return true;
  }
}
