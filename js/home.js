// Going home: the room inside the Spire, and what you can do there. The island holds its breath while you're in.
import { byFinger, tight } from './screen.js';
import { words } from './words.js';
import { tally } from './sim/tally.js';
import { HomeView, settled } from './view/homeView.js';
import { MIRACLES } from './sim/world.js';
import { TITANS } from './sim/titans.js';
import { RIVALS } from './sim/rivals.js';
import { TRIALS } from './sim/trials.js';
import { SHELF } from './sim/whelks.js';
import { goldCount, roomFor } from './sim/ravel.js';
import { shellArt } from './bouts.js';
import { Thumb, THUMB_HTML } from './thumb.js';
import { letter } from './util.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// Name, where its tag hangs in the room, and what it's for ({n} is your creature).
export const SPOT_LIST = {
  whelks: ['Whelk shelf', [-4.3, 5.35, -3.7], 'Use a miracle you’ve saved'],
  prizes: ['Trophies', [4.3, 5.35, -3.7], 'See what you’ve won'],
  clothes: ['Wardrobe', [-5.1, 0.1, 0.3], 'Dress {n} up'],
  album: ['Scrapbook', [4.95, 2.6, 0.2], 'See how {n} has changed'],
  chart: ['Sea chart', [3.05, 0.1, 3.2], 'Sail to another island'],
  straw: ['Practice', [-2.75, 0.1, 3.4], 'Try out a tussle'],
  pet: ['', [0, 0.05, 1.3], 'Give {n} a pat'],
  thumb: ['Thumb piano', [-0.85, 0, 3.75], 'Make up a tune for the island'],
  tangle: ['Box of tangles', [1.25, 0, 3.55], 'Spare Knots, as many as you like'],
  post: ['Letters', [5, 0, 2.5], 'Read your post'],
};
export const HOME_HTML = `<div id="home" hidden><header class="panel"><div><h1>Inside the Spire</h1><p class="mood"></p><p>Click anything in the room to use it.</p></div><button class="big go" data-h="out">Back outside <kbd>H</kbd></button></header>${Object.keys(
  SPOT_LIST,
)
  .map((k) => `<button class="tag" data-h="${k}"><b></b><small></small></button>`)
  .join('')}<section id="homeinfo" class="panel" hidden></section>${THUMB_HTML}</div>`;

export class Home {
  constructor(ui, game) {
    this.thumb = new Thumb(this);
    this.ui = ui;
    this.g = game;
    this.view = null;
    this.on = false;
    this.mouse = { x: innerWidth / 2, y: innerHeight / 2 };
    this.spot = null;
    addEventListener('pointermove', (e) => this.point(e));
    // A finger that's gone isn't pointing at anything, so the hand goes too, instead of staying in front of the creature.
    for (const up of ['pointerup', 'pointercancel'])
      addEventListener(up, (e) => e.pointerType === 'touch' && setTimeout(() => (this.spot = null), 250));
  }
  // spot: what the pointer is on. 'room' is the open room, a name is that thing's tag, and nothing at all is a panel.
  point(e) {
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
    if (this.on) this.spot = e.target.id === 'home' ? 'room' : e.target.closest?.('#home .tag')?.dataset.h || null;
  }
  // Built and made ready while the game settles in, so going home the first time doesn't stop everything.
  prepare() {
    const w = this.g.world,
      c = w?.s.creature;
    if (!w || (this.view && (this.dressed || !c))) return;
    if (!this.view) {
      this.view = new HomeView();
      this.view.resize(innerWidth, innerHeight, 0);
    }
    if (c) {
      this.dressed = true;
      this.view.enter(w);
      this.view.update(0.016, this.mouse);
    }
    clearTimeout(this.soon);
    this.soon = setTimeout(() => this.g.renderer.compileAsync(this.view.scene, this.view.camera).catch(() => {}), 5000);
  } // once the island is up and running, so it holds nothing back
  hook() {
    this.thumb.hook();
    const el = $('#home');
    $('#homebtn').onclick = () => this.enter();
    el.oncontextmenu = (e) => e.preventDefault();
    el.onpointerdown = (e) => {
      this.point(e);
      if (this.view) this.view.press = 0.16;
    };
    el.onclick = (e) => {
      const b = e.target.closest('[data-h], [data-shell]');
      if (b?.dataset.shell) return this.use(+b.dataset.shell);
      if (b) return this.act(b.dataset.h);
      if (e.target !== el) return;
      const k = this.view.pick(e.clientX, e.clientY);
      if (k) {
        this.g.sound('tick');
        this.act(k);
      } else {
        this.close();
        this.ui.closeMind();
      }
    };
  }
  get ready() {
    const s = this.g.world?.s;
    return !!s?.creature && (s.wishes.lesson >= 7 || !!s.won || s.wishes.quick);
  }
  enter() {
    const g = this.g,
      w = g.world,
      s = w.s;
    if (this.on || !g.playing || g.paused || g.sailing || (s.won && !s.won.seen)) return;
    if (!this.ready) return this.ui.toast('Finish your first lessons, and the Spire will open.', 'plain', 'reply');
    if (s.tussle) return;
    if (s.trial) return this.ui.toast('Finish the challenge first, or give up on it.', 'plain', 'reply');
    g.controls.cancel();
    g.controls.setCasting(false);
    w.hand.charge = w.hand.whelk = null;
    this.ui.closeMind();
    g.sound('door');
    g.paused = this.on = true;
    document.body.classList.add('athome');
    this.close();
    this.prepare();
    this.view.enter(w);
    this.size();
    const el = $('#home');
    el.hidden = false;
    el.classList.remove('in');
    void el.offsetWidth;
    el.classList.add('in');
    this.spot = byFinger() ? null : 'room';
    for (const b of el.querySelectorAll('.tag')) {
      const [name, , use] = SPOT_LIST[b.dataset.h];
      b.firstChild.textContent = name || s.creature.name;
      b.lastChild.textContent = words(use).replace('{n}', s.creature.name);
      if (b.dataset.h === 'tangle') b.hidden = !Object.keys(s.knots).length;
      if (b.dataset.h === 'post') b.hidden = !this.ui.post.some;
    }
    this.ui.put(
      '#home header .mood',
      s.god.align < -0.25
        ? 'It’s warm in here, in a way that isn’t altogether friendly.'
        : s.god.align > 0.25
          ? 'Somebody has been leaving flowers.'
          : 'The more you do outside, the more it changes in here.',
    );
    $('#home [data-h="out"]').focus({ preventScroll: true });
    this.ui.helpers.say('home');
  }
  // After a practice bout, or a look at the chart, you're back in the room you came from.
  again() {
    const w = this.back;
    this.back = null;
    if (w && w === this.g.world && this.g.playing) this.enter();
  }
  leave() {
    if (!this.on) return;
    this.thumb.close();
    this.on = false;
    if (this.thumb.news) {
      this.thumb.news = false;
      setTimeout(() => this.g.playing && this.ui.toast('Listen! That’s your tune.', 'good'), 1400);
    }
    this.close();
    this.ui.closeMind();
    document.body.classList.remove('athome');
    $('#home').hidden = true;
    this.g.paused = false;
    this.g.sound('door');
    Object.assign(this.g.controls.mouse, {
      x: this.mouse.x,
      y: this.mouse.y,
      px: this.mouse.x,
      py: this.mouse.y,
      inside: true,
    });
  } // so the hand is there outdoors before the mouse next moves
  // Another game has been opened, or the title screen.
  reset() {
    this.thumb.close();
    this.on = false;
    this.back = null;
    document.body.classList.remove('athome');
    $('#home').hidden = true;
    this.close();
  }
  close() {
    const i = $('#homeinfo');
    i.hidden = true;
    i.innerHTML = '';
  }
  // Escape and H. The wardrobe or a list closes first.
  key(e) {
    if (!this.on) return false;
    if (this.thumb.key(e)) return true;
    if (e.code === 'Escape' || letter(e) === 'h') {
      if (!$('#homeinfo').hidden) this.close();
      else if (!this.ui.closeMind()) this.leave();
    }
    return true;
  }

  act(k) {
    const g = this.g,
      w = g.world;
    if (k === 'out') return this.leave();
    if (k === 'pet') {
      this.view.pat();
      return g.sound('purr');
    }
    if (k === 'thumb') {
      this.close();
      this.ui.closeMind();
      return this.thumb.open();
    }
    if (k === 'chart') {
      if (!this.ui.panels.chartReady)
        return this.tell(
          '<h2>Sea chart</h2><p>Mostly blank, so far. Win over all three villages here, and there’ll be more to draw.</p>',
        );
      this.leave();
      this.back = w;
      return this.ui.panels.chart();
    }
    if (k === 'sofar') {
      this.leave();
      this.back = w;
      return this.ui.panels.sofar();
    }
    if (k === 'tangle') {
      this.leave();
      return this.ui.knots.enter('box');
    }
    if (k === 'straw') {
      this.leave();
      this.back = this.ui.bouts.practice() ? w : null;
      return;
    }
    if (k === 'clothes' || k === 'album') {
      this.close();
      return this.ui.openMind(k === 'album' ? 'album' : 'wardrobe');
    }
    this.ui.closeMind();
    if (k === 'whelks') this.shelf();
    else if (k === 'prizes') this.prizes();
    else if (k === 'post') this.ui.post.rack();
  }
  tell(html) {
    const i = $('#homeinfo');
    i.innerHTML = words(`${html}<button class="link" data-h="shut">Close</button>`);
    i.hidden = false;
    i.querySelector('[data-h="shut"]').onclick = (e) => {
      e.stopPropagation();
      this.close();
    };
  }
  shelf() {
    const list = this.g.world.s.shelf || [];
    this.tell(
      `<h2>Whelk shelf</h2><p>${list.length ? `Each one holds a single miracle. It costs no Wonder and works anywhere on the island. ${list.length} of ${SHELF} places taken.` : 'Whelks wash up on the beach now and then, with a miracle corked up inside. Bring one to the Spire, set it down gently, and it’ll be kept here.'}</p><div class="shells">${list.map((m, i) => `<button data-shell="${i}">${shellArt(m, 44)}<b>${MIRACLES[m].name}</b><span>${MIRACLES[m].text}</span></button>`).join('')}</div>`,
    );
  }
  use(i) {
    this.leave();
    this.ui.bouts.take(i);
  }
  prizes() {
    const s = this.g.world.s,
      got = settled(s),
      M = Object.entries(TRIALS).filter(([id]) => s.medals?.[id]?.medal >= 0),
      was = (id) => {
        for (const p of [s, ...Object.values(s.atlas || {})]) if (p?.titan?.id === id) return p.titan.done;
      },
      b = s.bouts;
    const giants = Object.keys(TITANS)
        .filter((k) => got.has(k))
        .map((k) => `<li><b>${TITANS[k].name}</b>, ${was(k) === 'happy' ? 'a friend' : 'beaten'}</li>`),
      hands = Object.keys(RIVALS)
        .filter((k) => got.has(k))
        .map(
          (k) =>
            `<li><b>${RIVALS[k].name}</b>, ${{ friend: 'a friend', bested: 'outdone' }[s.rivals[k].st] || 'seen off'}</li>`,
        );
    this.tell(
      `<h2>Trophies</h2>${giants.length || hands.length ? `<ul class="facts">${giants.join('')}${hands.join('')}</ul>` : '<p>Giants and other hands each leave something behind once you’ve settled things with them. The faint shapes show what’s still to come.</p>'}${s.ravel?.n ? `<p>The Long Ravel: ${s.ravel.n} floor${s.ravel.n === 1 ? '' : 's'} down. There’s a knot in the rope by the window for every landing. Coming down this far has left you room for ${roomFor(s)} more Wonder. Gold threads: ${goldCount(s)}.</p>` : ''}<p>${M.length ? `Medals: ${M.map(([id, T]) => `${T.name} (${['bronze', 'silver', 'gold'][s.medals[id].medal]})`).join(', ')}.` : 'No challenge medals yet.'}</p>${b ? `<p>Tussles won: ${Number(b.won)}. Lost: ${Number(b.lost)}, but who’s counting.</p>` : ''}<p>You’ve done ${tally(s).pct}% of everything. <button class="link" data-h="sofar">See what’s left</button></p>`,
    );
  }

  size() {
    const m = $('#mind').hidden ? $('#homeinfo') : $('#mind'),
      side = !m.hidden && innerWidth > 900 ? m.offsetWidth / 2 : 0;
    if (this.W === innerWidth && this.H === innerHeight && this.side === side) return;
    Object.assign(this, { W: innerWidth, H: innerHeight, side });
    this.view.resize(innerWidth, innerHeight, side);
  }
  tick(dt) {
    this.thumb.tick();
    this.size();
    const V = this.view,
      key = document.activeElement?.matches('#home .tag:focus-visible') && document.activeElement.dataset.h;
    V.over = this.spot === 'room' ? V.pick(this.mouse.x, this.mouse.y) || key || null : this.spot || key || null;
    V.busy = !this.spot;
    V.plain = !this.g.renderer.shadowMap.autoUpdate;
    V.update(dt, this.mouse);
    this.g.renderer.render(this.view.scene, this.view.camera);
    const put = [];
    for (const b of $('#home').querySelectorAll('.tag')) {
      b.classList.toggle('on', b.dataset.h === V.over);
      const p = this.view.onScreen(SPOT_LIST[b.dataset.h][1]),
        W = b.offsetWidth;
      b.style.visibility = this.side && p.x + W / 2 > innerWidth - 2 * this.side - 24 ? 'hidden' : '';
      const x = Math.max(8, Math.min(innerWidth - W - 8, p.x - W / 2)),
        H = b.offsetHeight;
      let y = Math.min(innerHeight - H - 8, p.y);
      // No room for them all on a phone, so they step aside for each other: down where the space is below, otherwise up.
      if (W && tight()) {
        const way = innerHeight > innerWidth ? 1 : -1;
        for (
          let n = 0, o;
          n < 9 && (o = put.find((o) => x < o.x + o.W + 4 && o.x < x + W + 4 && y < o.y + o.H + 4 && o.y < y + H + 4));
          n++
        )
          y = way > 0 ? o.y + o.H + 5 : o.y - H - 5;
        put.push({ x, y, W, H });
      }
      b.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    }
  }
}
