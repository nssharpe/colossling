// The post: letters from islands you've finished, on paper. What they say and what they ask for is in sim/letters.js.
import {
  KEEPSAKES,
  LETTERS,
  LETTER_IDS,
  downHere,
  ending,
  keepsake,
  keepsakeName,
  letterGoal,
  openLetter,
  pile,
  putBack,
  readLetter,
  stepLetters,
} from './sim/letters.js';
import { ISLES, VILLAGE } from './sim/isles.js';
import { BLOBS } from './panels.js';

const $ = (s, r = document) => r.querySelector(s),
  esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]),
  low = (s) => s.replace(/^The /, 'the ');
// How steady each hand is: how far a word tips (degrees), strays (pixels) and changes size.
const WOBBLE = {
  round: [1, 0.8, 0],
  child: [4, 2.6, 0.16],
  tidy: [0, 0, 0],
  slant: [0.8, 0.8, 0.03],
  shaky: [3, 1.8, 0.05],
  block: [0.6, 0.4, 0],
  fancy: [0.5, 0.6, 0],
};
const LANTERN =
  '<svg class="lantern" viewBox="0 0 30 40" width="30" height="40" aria-hidden="true"><circle class="glow" cx="15" cy="23" r="14"/><path class="frame" d="M15 2v6M8 9h14l2 5H6zM7 32h16l-2 5H9z"/><path class="glass" d="M8 14h14l1 18H7z"/><path class="flame" d="M15 17c4 5 4 8 0 12-4-4-4-7 0-12z"/></svg>';

// One line of a letter in somebody's handwriting. Every word sits slightly differently, and always the same way.
export function ink(line, hand) {
  const [tip, stray, grow] = WOBBLE[hand] || WOBBLE.round;
  let n = line.length * 7 + line.charCodeAt(0);
  const odd = () => ((n = (n * 73 + 41) % 997) / 997) * 2 - 1,
    words = (t) =>
      t.replace(/\S+/g, (word) => {
        const css = [
          tip && `rotate:${(odd() * tip).toFixed(1)}deg`,
          stray && `translate:0 ${(odd() * stray).toFixed(1)}px`,
          grow && `font-size:${(1 + odd() * grow).toFixed(2)}em`,
        ].filter(Boolean);
        return css.length ? `<i style="${css.join(';')}">${esc(word)}</i>` : esc(word);
      });
  return line
    .split('~~')
    .map((t, i) => (i % 2 ? `<s>${words(t)}</s>` : words(t)))
    .join('');
}

export class Post {
  constructor(ui, game) {
    this.ui = ui;
    this.g = game;
  }
  get w() {
    return this.g.world;
  }
  get P() {
    return this.w?.s.post || {};
  }
  hook() {
    // Two more buttons on the card in the corner: one reads the letter, one turns between it and everything else.
    $('#showme').insertAdjacentHTML(
      'afterend',
      '<button class="link" id="readit" hidden></button><button class="link" id="turnover" hidden></button>',
    );
    $('#readit').onclick = () => this.read(this.P.open?.id);
    $('#turnover').onclick = () => {
      this.front = !this.up;
      this.behind = null;
      this.turn();
    };
    // While you're small the card in the corner is put away, so what you're there to do is written along the top.
    const p = document.createElement('p');
    p.id = 'errand';
    p.className = 'panel';
    p.hidden = true;
    $('#small').append(p);
  }
  listen(w) {
    this.front = this.behind = null;
    const say = (t, tone, kind) => this.g.playing && this.g.world === w && this.ui.toast(t, tone, kind),
      me = w.s.creature?.name || 'Your creature';
    w.on('letter', (e) => {
      const L = LETTERS[e.id];
      if (e.st === 'new') {
        // It doesn't take a wish off the card while they're in the middle of it.
        this.behind = this.g.world === w && this.busy ? this.ui.story : null;
        this.front = this.behind ? false : null;
        this.g.sound('call');
        const at = VILLAGE[L.vid].name;
        say((this.came = `A letter for you, from ${low(L.from)}${L.from.includes(at) ? '' : ` in ${at}`}.`));
      } else if (e.st === 'later') say('Back in the pile. They don’t mind waiting.', 'plain', 'reply');
      else if (e.st === 'more') {
        this.g.sound('call');
        say('That’s the first part of it. There’s more to do.', 'good');
      } else if (e.st === 'watched') say(`${me} knows you were watching. That one doesn’t count.`, 'plain', 'reply');
      else if (e.st === 'early') say('It has to be dark for this one. Wait for night.', 'plain', 'reply');
      else if (e.st === 'fidget') say('That was something. Start again.', 'plain', 'reply');
      else if (e.st === 'done') {
        const bad = e.good === -1;
        this.g.sound(bad ? 'no' : 'faithful');
        say(`${e.alone ? `${me} answered that one. ` : ''}${e.text}`, bad ? 'bad' : 'good', 'first');
        if (e.at) {
          w.fx(bad ? 'poof' : 'mend', e.at.x, e.at.z);
          const k = KEEPSAKES[e.at.look][0].replaceAll('{n}', me);
          say(`${VILLAGE[L.vid].name} is keeping something to remember it by: ${k}.`, 'plain', 'first');
        }
      }
    });
  }
  // The card changes now, even with the pointer on it: this time the player asked.
  turn() {
    this.ui.goal = null;
    this.ui.hud(true);
  }
  // Is the letter what the card in the corner is showing? It goes first on an island you've finished, and waits its turn
  // anywhere else, until you say otherwise.
  get up() {
    const s = this.w.s;
    // One that came while they were busy has its turn when they've finished, or wandered off.
    if (this.behind && (!this.busy || this.ui.story !== this.behind)) this.front = this.behind = null;
    return !!this.P.open && (this.front ?? (!!s.won && s.isle !== 'own'));
  }
  // Is the player in the middle of a wish?
  get busy() {
    const id = this.ui.story;
    return !!id && id !== 'main' && (this.ui.working || this.ui.pointed());
  }
  // Is there anything else the card could be showing?
  get rest() {
    const was = this.front;
    this.front = false;
    const G = this.ui.goalNow();
    this.front = was;
    return !!G.at || !this.w.s.won || this.w.s.isle === 'own';
  }
  hud() {
    const up = this.up,
      G = up && this.goal();
    $('#readit').hidden = !up;
    if (up) this.ui.put('#readit', !this.P.open.read ? 'Read the letter' : G.away ? 'Go there' : 'Read it again');
    $('#turnover').hidden = !this.P.open || (up && !this.rest);
    $('#turnover').classList.toggle('mail', !up);
    $('#hud').classList.toggle('lettered', up && !!this.P.open.read);
    this.ui.put('#turnover', up ? 'What else?' : 'See the letter');
    this.errand();
  }
  goal() {
    const w = this.w,
      G = letterGoal(w);
    if (!G) return null;
    const L = LETTERS[G.id];
    if (!this.P.open.read)
      return {
        ...G,
        title: `A letter from ${VILLAGE[L.vid].name}`,
        text: `There’s a letter for you, from ${low(L.from)}${G.away ? `, on ${ISLES[G.away].name}` : ''}. You’d better see what it says.`,
      };
    return G;
  }
  // Small, the same thing goes along the top.
  errand() {
    const G = this.ui.small.on && letterGoal(this.w),
      p = $('#errand');
    p.hidden = !G || !!G.away || !$('#small .game').hidden;
    if (p.hidden) return;
    this.ui.put('#errand', downHere(G.text));
    $('#hud').style.setProperty('--errand', `${p.offsetTop + p.offsetHeight}px`); // the news goes under it
  }
  label(e) {
    if (e.look === 'hugepie') return '<b>A pie for everybody</b> The crust is winning';
    const k = e.look && keepsakeName(e.look);
    return k && e.post
      ? `<b>${esc(k[0].replaceAll('{n}', this.w.s.creature?.name || 'your creature'))}</b> ${esc(k[1].replaceAll('{n}', this.w.s.creature?.name || 'your creature'))}`
      : '';
  }

  // ---- on paper
  // `id` is any letter that's come, been put by, or been settled.
  read(id) {
    const g = this.g,
      w = this.w,
      s = w?.s,
      L = s && id && readLetter(w, id);
    if (!L || !g.playing || g.sailing || g.paused || s.trial || s.tussle) return;
    const open = L.state === 'open',
      away = L.isle !== s.isle,
      G = open && letterGoal(w),
      over = L.state === 'done' && ending(w, id),
      ps = L.lines.findIndex((t) => t.startsWith('PS')),
      body = ps < 0 ? L.lines : L.lines.slice(0, ps),
      after = ps < 0 ? [] : L.lines.slice(ps),
      p = (t) => `<p>${ink(t, L.hand)}</p>`;
    if (open) s.post.open.read = true;
    if (this.came) this.ui.unsay(this.came);
    this.came = null;
    const text = over
      ? `<p><b>How it went:</b> ${esc(over.text)}</p><p class="soft">${VILLAGE[LETTERS[id].vid].name} still has ${esc(KEEPSAKES[keepsake(id, s.post.done[id])][0].replaceAll('{n}', s.creature?.name || 'your creature'))}.</p>`
      : open && !away
        ? `<p>${esc(G.text)}</p>`
        : `<p>${away ? `${VILLAGE[LETTERS[id].vid].name} is on ${ISLES[L.isle].name}. ${esc(s.creature?.name || 'Your creature')} knows the way.` : 'You’re on the right island already.'}</p>`;
    const el = this.ui.panels.card(
      `<article class="paper ${L.hand}"><span class="stamp" aria-hidden="true"><svg viewBox="0 0 80 70" width="46" height="40"><path d="${BLOBS[L.isle]}" fill="${ISLES[L.isle].look.land[1]}" fill-rule="evenodd" stroke="#17333b" stroke-width="3"/></svg></span><h1>${esc(L.title)}</h1><div class="ink">${body.map(p).join('')}<p class="sign">${ink(L.from, L.hand)}</p>${after.map(p).join('')}</div></article><div class="asks">${text}</div><div class="row"><button class="big go" data-p="${over ? 'shut' : open ? (away ? 'sail' : 'on') : 'pick'}">${
        over
          ? 'Close'
          : open
            ? away
              ? `Sail to ${ISLES[L.isle].name}`
              : G.at
                ? 'Show me where'
                : 'All right'
            : 'Answer this one'
      }</button>${open ? '<button data-p="later">Put it back</button>' : ''}${over ? '' : '<button data-a="close">Close</button>'}</div>${open ? '<p class="soft">Close only folds it up: you’re still answering it. Put it back and it waits in the rack in the Spire, and somebody else can write.</p>' : ''}`,
      { cls: 'post' },
    );
    this.ui.panels.charting = !!this.ui.home.back; // so closing it takes you back into the Spire, if that's where you were
    el.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const k = b.dataset.p;
      if (k === 'sail') {
        this.ui.home.back = null;
        this.ui.panels.open = this.ui.panels.charting = false;
        return g.sail(L.isle);
      }
      if (k === 'on' || k === 'pick') this.ui.home.back = null; // the letter takes you outside
      if (k === 'on') {
        this.front = this.behind = null; // they've asked about it, so it goes on the card
        this.ui.goal = null;
      }
      this.ui.panels.close();
      if (k === 'later') putBack(w);
      if (k === 'pick') {
        openLetter(w, id);
        stepLetters(w, 0); // set it out now, so there's somewhere to be shown
        this.front = this.behind = null;
        this.ui.goal = null;
        g.paused = false;
        this.read(id);
      }
      if (k === 'on' && G?.at) {
        this.ui.clearView();
        g.controls.seeTo(G.at.x, G.at.z, 30);
      }
    };
  }
  // ---- the rack in the Spire
  get some() {
    const P = this.P;
    return !!P.open || Object.keys(P.done || {}).length > 0 || (!!this.w?.s.post && pile(this.w.s).length > 0);
  }
  rack() {
    const s = this.w.s,
      P = this.P,
      one = (id, note, cls) => {
        const L = readLetter(this.w, id);
        return `<button data-letter="${id}" class="${cls}">${cls === 'open' ? LANTERN : `<svg viewBox="0 0 44 32" width="34" height="25" aria-hidden="true"><path d="M2 2h40v28H2z" class="env"/><path d="${cls === 'done' ? 'M2 30 22 12 42 30' : 'M2 2 22 19 42 2'}" class="flap"/></svg>`}<b>${esc(L.title)}</b><span>${note(L)}</span></button>`;
      },
      from = (L) => `${L.from}, on ${low(ISLES[L.isle].name)}`,
      waiting = pile(s),
      done = Object.keys(P.done || {}).reverse();
    this.ui.home.tell(
      `<h2>Letters</h2><p>${P.open ? 'One’s waiting for an answer.' : waiting.length ? 'Nothing that can’t wait.' : 'All answered. They’ll write again when something else goes wrong.'} ${done.length} of ${LETTER_IDS.length} settled.</p><div class="letters">${P.open ? one(P.open.id, from, 'open') : ''}${waiting.map((id) => one(id, from, 'pile')).join('')}${done.map((id) => one(id, (L) => `${L.where}. ${ending(this.w, id).good > 0 ? 'Settled kindly' : 'Settled, more or less'}`, 'done')).join('')}</div>`,
    );
    for (const b of document.querySelectorAll('#homeinfo [data-letter]'))
      b.onclick = (e) => {
        e.stopPropagation();
        const home = this.ui.home,
          w = this.w;
        home.leave();
        home.back = w;
        this.read(b.dataset.letter);
      };
  }
  // ---- the sea chart: a lantern over whoever's waiting, and a line about it under the map
  onChart(el) {
    const id = this.P.open?.id;
    if (id) $(`.isle[data-i="${LETTERS[id].isle}"]`, el)?.insertAdjacentHTML('beforeend', LANTERN);
  }
  isleLine(isle) {
    const P = this.P,
      of = LETTER_IDS.filter((id) => LETTERS[id].isle === isle),
      n = of.filter((id) => P.done?.[id]).length,
      up = P.open && LETTERS[P.open.id].isle === isle;
    return `${n ? `<li>${n} of ${of.length} letters answered</li>` : ''}${up ? `<li class="waiting">A letter from ${VILLAGE[LETTERS[P.open.id].vid].name} is waiting</li>` : ''}`;
  }
  // ---- and coming ashore: what's been going on.
  ashore(w) {
    if (!w.news?.length) return false;
    const [a, ...rest] = w.news;
    this.ui.toast(`<b>Back on ${w.isle.name}.</b> <br>${[a, ...rest].map(esc).join(' <br>')}`, 'good', 'plain', {
      html: true,
    });
    w.news = null;
    return true;
  }
}
