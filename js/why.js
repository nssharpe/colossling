// "Is that what you meant?" Two pictures by the creature's head after some lessons (sim/when.js). It opens once and stays put, so
// it can be clicked. Looking away from it is an answer too: always.
import { ACTIONS } from './sim/brain.js';
import { answer, exceptions, tagPic, tagWords } from './sim/when.js';
import { VILLAGE } from './sim/isles.js';
import { picture, thought } from './pictures.js';
import { clamp } from './util.js';

const $ = (q) => document.querySelector(q),
  nameOf = (id) => VILLAGE[id].name,
  cap = (t) => t[0].toUpperCase() + t.slice(1);
export const WHY_HTML = '<div id="why" class="panel" role="group" aria-live="polite" hidden></div>';
// "At night, but not in Reedmere", for the Mind page.
export function exceptText(mind, id) {
  const all = exceptions(mind, id),
    say = (yes) =>
      all.filter((e) => e.yes === yes).map((e) => `${picture(tagPic(e.tag), 18)}${tagWords(e.tag, nameOf)}`);
  const yes = say(true),
    no = say(false);
  if (!yes.length && !no.length) return '';
  return `<small class="except">${yes.length ? `<span class="yes">More ${yes.join(', ')}</span>` : ''}${no.length ? `<span class="no">Not ${no.join(', ')}</span>` : ''}</small>`;
}
export class Why {
  constructor(ui, game) {
    this.ui = ui;
    this.g = game;
  }
  hook() {
    const box = $('#why');
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) answer(this.g.world, b.dataset.t || null);
    });
    // Thinking it over is fine.
    for (const e of ['pointermove', 'focusin'])
      box.addEventListener(e, () => this.q && (this.q.until = this.g.world.s.t + 12));
  }
  update() {
    const w = this.g.world,
      c = w?.s.creature;
    if (c?.whyq && w.s.t > c.whyq.until) c.whyq = null;
    const q =
      this.g.playing && !this.g.paused && !this.g.controls.casting && !this.ui.small.on ? c?.whyq || null : null;
    if (q === this.q) return;
    this.q = q;
    const box = $('#why');
    box.hidden = !q;
    document.body.classList.toggle('wondering', !!q);
    if (!q) return;
    const good = q.r > 0;
    box.innerHTML = `<p>${good ? 'More' : 'No more'} ${ACTIONS[q.id].say}…</p><div>${q.tags
      .map((t) => `<button data-t="${t}">${picture(tagPic(t), 34)}<span>${tagWords(t, nameOf)}</span></button>`)
      .join(
        '',
      )}<button data-t=""><span class="all">${thought(q.id)}</span><span>${good ? 'any time' : 'ever'}</span></button></div>`;
    const k = c.size * (c.big || 1),
      at = this.g.onScreen(c.x, c.y + 2.6 * k, c.z) || { x: innerWidth / 2, y: innerHeight / 2 },
      r = box.getBoundingClientRect();
    box.style.left = `${Math.round(clamp(at.x - r.width / 2, 12, Math.max(12, innerWidth - r.width - 320)))}px`;
    box.style.top = `${Math.round(clamp(at.y - r.height - 14, 150, Math.max(150, innerHeight - r.height - 120)))}px`;
  }
}
export const meantText = (e, me) =>
  `${me} understands. ${e.good ? cap(ACTIONS[e.id].say) : `No ${ACTIONS[e.id].say}`}, <b>${tagWords(e.tag, nameOf)}</b>.`;
export const keptText = (e, me) =>
  e.held
    ? `${me} thought about ${ACTIONS[e.id].say}, and remembered: not <b>${tagWords(e.tag, nameOf)}</b>.`
    : `${me} remembered: ${ACTIONS[e.id].say}, <b>${tagWords(e.tag, nameOf)}</b>.`;
