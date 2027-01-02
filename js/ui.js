// Panels, labels and menus. All text sits on solid panels, because the sky and land behind change color.
import { PERILS } from './sim/perils.js';
import { MIRACLES, belief, needed as need } from './sim/world.js';
import { SOLO } from './sim/miracles.js';
import { ACTIONS, SPECIES, opinion, alignWord } from './sim/brain.js';
import { bulk, feedbackTarget, creatureThought } from './sim/creature.js';
import { folkThought } from './sim/village.js';
import { LESSONS, wishInfo, isleEnding } from './sim/wishes.js';
import { met, goalFirst, roomy } from './pace.js';
import { takeTo } from './ways.js';
import { Settings, SETTINGS_HTML } from './settings.js';
import { TITANS, awake } from './sim/titans.js';
import { TRIALS } from './sim/trials.js';
import { TOWN, canBuild } from './sim/town.js';
import { ageName, wear } from './sim/growth.js';
import { Panels } from './panels.js';
import { Rings } from './rings.js';
import { eggColors } from './view/island.js';
import { World } from './sim/world.js';
import { SHAPES } from './shapes.js';
import { loadAll, sync, pack, unpack, stamp, changed } from './store.js';
import { News } from './news.js';
import * as keeping from './keeping.js';
import { byFinger, mark, tight } from './screen.js';
import { words } from './words.js';
import * as cloud from './cloud.js';
import * as fresh from './fresh.js';
import { Account } from './account.js';
import { Helpers } from './helpers.js';
import { clamp } from './util.js';
import { thought, picture } from './pictures.js';
import { DOORS, WANTS, paint } from './sim/play.js';
import { ravelOpen } from './sim/ravel.js';
import { Bouts, HTML as BOUT } from './bouts.js';
import { Home, HOME_HTML } from './home.js';
import { Post } from './post.js';
import { KnotRoom, KNOT_HTML, knotsOn } from './knots.js';
import { Small, SMALL_HTML } from './small.js';
import { DreamRoom, DREAM_HTML } from './dream.js';
import { Shaper, SHAPER_HTML } from './shaper.js';
import { LittleCard, LITTLE_HTML } from './little.js';
import { WILD_IDS, ownOpen } from './sim/unmade.js';
import { ISLES } from './sim/isles.js';
import { tally } from './sim/tally.js';
import { RIVALS, rivalHere } from './sim/rivals.js';
import { Why, WHY_HTML, exceptText } from './why.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const glyph = (shape, size = 34) =>
  `<svg viewBox="-6 -6 112 112" width="${size}" height="${size}" aria-hidden="true"><polyline points="${SHAPES[shape].map(([x, y]) => `${(x * 100).toFixed(1)},${(y * 100).toFixed(1)}`).join(' ')}" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const eggArt = (sp) => {
  const [a, b] = eggColors(sp);
  return `<svg viewBox="0 0 100 124" width="84" height="104" aria-hidden="true"><path d="M50 4C76 4 94 48 94 76c0 27-19 44-44 44S6 103 6 76C6 48 24 4 50 4z" fill="${a}"/><g fill="${b}"><ellipse cx="34" cy="46" rx="11" ry="14"/><ellipse cx="66" cy="66" rx="14" ry="11"/><ellipse cx="33" cy="88" rx="13" ry="10"/><ellipse cx="62" cy="28" rx="7" ry="8"/><ellipse cx="70" cy="98" rx="8" ry="6"/></g><path d="M28 22c-8 10-13 24-15 36" stroke="#fff" stroke-opacity=".55" stroke-width="6" stroke-linecap="round" fill="none"/></svg>`;
};
const ITEM_NAMES = {
  pie: 'A very large pie',
  postbag: 'Postbag',
  letter: 'Letter',
  cake: 'Cake',
  warmegg: 'Warm egg',
  kettle: 'The kettle',
  bell: 'Bell',
  mitten: 'Mitten',
  ferry: 'Little ferry',
  chest: 'Chest',
  pearl: 'Pearl',
  shard: 'Glass shard',
  spirehat: 'A hat, extremely large',
  kitestand: 'Kite stand',
  lamp: 'Lamp',
  shadow: 'Somebody’s shadow',
  bellstone: 'Bellstone',
  spring: 'Hot spring',
  springfull: 'Hot spring',
  sixlegs: 'Somebody with six legs',
  lockpie: 'A pie with a lock on it',
  block: 'A block with nobody on it',
  smalllake: 'A very small lake',
  teacup: 'A house, mostly cup',
  ladder: 'A long ladder',
  wool: 'More wool',
  flag: 'A racing flag',
  boots: 'Somebody’s boots',
  bighat: 'A hat for a whale',
  bigbook: 'A book with a cookie for a cover',
  crookedtree: 'Somebody important',
  bonfire: 'An unlit bonfire',
};
const cap = (s) => s[0].toUpperCase() + s.slice(1);

export const TAKEN = 'A newer game turned up in that place while you were choosing, so nothing was changed.';
// A saved game might be damaged, and the title screen has to come up anyway.
const doneIn = (s) => {
  try {
    return tally(s).pct;
  } catch {
    return 0;
  }
};
// Everything you can press. The last two parts only show once there's something to use them on.
const keys = (k) => k.replace(/\[([^\]]+)\]/g, '<kbd>$1</kbd>');
const KEYS = [
  [
    'Looking around',
    '[Drag] bare ground, or [W] [A] [S] [D] or the arrows, to move',
    '[Right-drag] to turn and tilt, or [Q] [E] to turn',
    '[Scroll], or [R] [F], to zoom',
  ],
  [
    'Your hand',
    '[Click and hold] to pick something up. Let go to put it down, or fling it to throw',
    '[W] [A] [S] [D] while you hold it, or push against the edge of the screen, to carry it far',
    'Fling a flat rock across the water, and it skips',
    'Click Posset or Urk for advice, or a whelk to use the miracle in it',
  ],
  [
    'Miracles',
    '[Space], then hold the button and draw a shape',
    '[1] to [9] to pick one without drawing. Hold [Shift] for the second row',
  ],
  [
    'Your creature',
    '[C] to call it to your hand',
    '[V] to follow it',
    '[G] for good, [B] for bad. Or stroke it, or swat it',
    '[M] for more about it: what it has learned, its wardrobe, scrapbook and journal',
    '[1] to [4] in a tussle',
  ],
  [
    'Places',
    '[H] to go inside the Spire, and out again. The thumb piano is in there',
    '[X] to go small, and to grow back',
    '[T] for the sea chart, once an island is yours',
    '[P] for how much you’ve done',
    'Click a village’s card to build there, and the old stone door to see what it wants',
  ],
];
const SHAPING = [
  'Shaping your island',
  '[L] to put the tools away, or get them out',
  '[1] to [9] and [0] to pick a tool',
  '<kbd>&#91;</kbd> and <kbd>&#93;</kbd> for a smaller or bigger one',
  '[,] and [.] to turn what you’re placing',
  '[Z] to take the last thing back',
];
// The same for fingers. Most of it has a button of its own, so this is mainly the gestures.
const FINGERS = [
  [
    'Looking around',
    'Drag bare ground with one finger to move',
    'Put two fingers down and twist to turn. Slide them up or down to tilt',
    'Pinch to zoom',
  ],
  [
    'Your hand',
    'Hold something to pick it up. Let go to put it down, or flick it to throw',
    'Carry it to the edge of the screen to go farther. A second finger still turns and zooms',
    'Flick a flat rock across the water, and it skips',
    'Tap a whelk to use the miracle in it',
  ],
  ['Miracles', 'Tap Draw, then draw a shape with one finger', 'Or tap a miracle you know, then tap where you want it'],
  [
    'Your creature',
    'Call brings it to the middle of the screen, and Follow stays with it',
    'Stroke it for good. Swipe across it for bad',
  ],
  ['Places', 'Tap a village’s card to build there, and the old stone door to see what it wants'],
];
const FINGER_SHAPING = [
  'Shaping your island',
  'Tap a tool, then hold or rub the ground with one finger',
  'Undo takes the last thing back. Miracles puts the tools away',
];
export const controlsHtml = (s) =>
  [...(byFinger() ? FINGERS : KEYS), ...(s.isle === 'own' ? [byFinger() ? FINGER_SHAPING : SHAPING] : [])]
    .map(([name, ...rows]) => `<h3>${name}</h3><ul>${rows.map((r) => `<li>${keys(r)}</li>`).join('')}</ul>`)
    .join('');

// A village on a good day, or a village keeping its head down.
const village = (love) =>
  `<svg viewBox="0 0 120 100" width="120" height="100" aria-hidden="true">${
    love
      ? '<g class="rays" stroke="#ffc857" stroke-width="4" stroke-linecap="round"><path d="M60 34V22M38 40l-7-10M82 40l7-10M22 54l-11-6M98 54l11-6"/></g><circle cx="60" cy="56" r="17" fill="#ffc857"/>'
      : '<g class="rays" fill="#ff8a66"><path d="M46 8 34 30h9l-7 18 21-26H47l8-14z"/></g><path d="M62 34a14 14 0 0 1 27-5 11 11 0 0 1 3 21H64a8 8 0 0 1-2-16z" fill="#5b7f88"/>'
  }<path d="M4 92c16-16 96-20 112 0z" fill="${love ? '#9fd88a' : '#3d6670'}"/><g fill="#fff6e4"><path d="M22 66h20v18H22zM50 62h22v20H50zM80 68h18v16H80z"/></g><g fill="${love ? '#e5734f' : '#7c5a86'}"><path d="M18 67 32 53l14 14zM45 63l16-16 16 16zM76 69l13-13 13 13z"/></g><g fill="${love ? '#4f7f9a' : '#ffc857'}"><path d="M29 73h6v11h-6zM58 70h6v12h-6zM86 74h6v10h-6z"/></g></svg>`;

export class UI {
  constructor(game) {
    this.g = game;
    this.news = new News();
    this.lines = [];
    this.glyph = glyph;
    this.panels = new Panels(this, game);
    this.rings = new Rings();
    this.account = new Account(this, game);
    this.helpers = new Helpers(this, game);
    this.why = new Why(this, game);
    this.bouts = new Bouts(this, game);
    this.home = new Home(this, game);
    this.post = new Post(this, game);
    this.knots = new KnotRoom(this, game);
    this.small = new Small(this, game);
    this.dream = new DreamRoom(this, game);
    this.shaper = new Shaper(this, game);
    this.little = new LittleCard(this, game);
    this.settings = new Settings(this, game);
    this.root = $('#ui');
    this.lastHud = 0;
    this.toasts = [];
    this.root.innerHTML = words(`
<div id="hud" hidden>
  <div id="names" aria-hidden="true" hidden></div><div id="bubble" hidden aria-hidden="true"></div>${WHY_HTML}<div id="toward" class="panel" hidden aria-hidden="true"><b></b><svg viewBox="0 0 24 24" width="24" height="24"><path d="M3 9h9V3l10 9-10 9v-6H3z" fill="currentColor"/></svg></div>
  <p id="newgoal" class="unseen" aria-live="polite"></p><section id="goal" class="panel"><h2></h2><p></p><button class="link" id="ideas" aria-label="Ask Posset or Urk for an idea">Ideas</button><button class="link" id="main" hidden></button><div class="row"><button class="link" id="showme">Show me</button><button class="link" id="other" hidden></button><button class="link" id="skip" hidden>Skip the lessons</button></div></section>
  <div id="top"><div id="villages"></div>
    <section id="storm" class="panel" hidden aria-live="polite"><b></b> <span></span> <button class="link" id="seestorm" hidden>Show me</button></section>
    <section id="giant" class="panel" hidden><header><b></b><button class="link" id="seegiant">Show me</button></header><div class="gauge"><i class="calm"></i><i class="hurt"></i></div><div class="ends"><span id="gc"></span><span id="gh"></span></div><p></p></section>
    <section id="trial" class="panel" hidden><h2></h2><div class="time"></div><div class="score"></div><p></p><button class="link" id="quittrial">Give up</button></section>${BOUT.top}</div>
  <section id="moment" class="panel" role="status" hidden></section><div id="ask" class="panel" hidden></div>
  <section id="beast" class="panel" hidden>
    <header><h2></h2><button class="link" id="mindbtn" title="What it has learned, its wardrobe, scrapbook and journal (M)">More</button></header>
    <p id="thought"></p>
    <div id="alignment"><div class="scale" role="img"><i></i></div><div class="ends"><span>← Crueler</span><b></b><span>Kinder →</span></div></div>
    <div class="needs"><label>Fed<span class="bar"><i id="nh"></i></span></label><label>Energy<span class="bar"><i id="ne"></i></span></label></div>
    <div id="judge" hidden><p></p><div class="row"><button id="good">Good! <kbd>G</kbd></button><button id="bad">Bad! <kbd>B</kbd></button></div></div>
    <button id="dreambtn" hidden>Visit its dream</button>
    <div class="row"><button class="quiet" id="callbtn">Call <kbd>C</kbd></button><button class="quiet" id="findbtn">Follow <kbd>V</kbd></button></div>
    <button id="knackbtn" hidden>Pick a new knack</button>${LITTLE_HTML}
  </section>
  <section id="mind" class="panel" hidden></section>
  <div id="bottom"><div id="toasts" aria-live="polite"></div><div id="drawhint" class="panel" hidden></div><div id="about" class="panel" role="tooltip" hidden></div>${BOUT.bar}${BOUT.shelf}${SHAPER_HTML}
    <section id="miracles" class="panel"><button id="castbtn" title="Draw a miracle (Space)">Draw<kbd>Space</kbd></button><div id="slots"></div><div id="wonder" title="Wonder powers miracles. More believers, more Wonder."><span>Wonder</span><span class="bar"><i></i></span><b></b></div></section></div>
  <nav id="nav"><button id="donebtn" class="panel" title="How much you’ve done (P)" hidden><b></b><span> done</span></button><button id="homebtn" class="panel" title="Inside the Spire (H)" hidden>Spire <kbd>H</kbd></button><button id="smallbtn" class="panel" title="Go small and walk around (X)" hidden>Go small <kbd>X</kbd></button><button id="chartbtn" class="panel" title="Sea chart (T)" hidden>Sea chart <kbd>T</kbd></button><button id="menubtn" class="panel" title="Menu (Esc)" aria-label="Menu">Menu</button></nav>
  <div id="label" class="panel" hidden></div>
  <section id="helpers" hidden><button id="hp" aria-label="Ask Posset for a gentle idea" title="Posset: click for an idea, or fling"></button><button id="hu" aria-label="Ask Urk for a quick idea" title="Urk: click for an idea, or fling"></button><div id="says" class="panel" role="status" hidden><b></b><p></p><button class="link" id="sayshow" hidden>Show me</button></div></section>
  <canvas id="trail"></canvas>${HOME_HTML}${KNOT_HTML}${SMALL_HTML}${DREAM_HTML}
  <svg id="demo" viewBox="0 0 200 200" hidden aria-hidden="true"><circle cx="100" cy="100" r="78"/><circle class="go" cx="100" cy="100" r="78"/><g><circle class="tip" cx="100" cy="22" r="11"/></g></svg>
</div>
<div id="screen" hidden></div>${SETTINGS_HTML}
<div id="fresh" class="panel" role="status" hidden><span>A newer Colossling is ready. Your game is saved first.</span><button>Update now</button><button class="link" data-later>Later</button></div>${keeping.BAR}`);
    mark();
    this.watchForNews();
    $('#seestorm').onclick = () => {
      const p = PERILS[game.world.isle.hazard]?.at?.(game.world);
      if (p) game.controls.flyTo(p.x, p.z, 46);
    };
    $('#showme').onclick = () => {
      const p = this.goalSpot(),
        c = game.world.s.creature,
        C = game.controls;
      this.busy = game.world.s.t;
      if (!p) return;
      this.clearView();
      const it = (this.goal || this.goalNow()).at === c;
      C.seeTo(p.x, p.z, it ? 13 + 5 * c.size : 30);
      if (it) C.follow = true; // it won't wait for you, so the view goes along with it
    };
    // On a phone the card shows the start of a long text. A tap on it shows the rest.
    $('#goal').onclick = (e) => {
      if (!e.target.closest('button')) $('#goal').classList.toggle('open');
    };
    $('#ideas').onclick = () => {
      game.wake();
      this.helpers.poke((this.asked = this.asked === 'p' ? 'u' : 'p'), true);
    };
    $('#main').onclick = () => {
      if (this.goal?.mainIs === 'chart') return this.panels.chart();
      this.turnTo('main');
    };
    // Keyboard or mouse? After the keyboard, closing a card puts you back on the button that opened it.
    addEventListener('keydown', () => (this.byKey = true), true);
    addEventListener('pointerdown', () => (this.byKey = false), true);
    $('#chartbtn').onclick = () => this.panels.chart();
    $('#donebtn').onclick = () => this.panels.sofar();
    $('#knackbtn').onclick = () => this.panels.knacks();
    $('#quittrial').onclick = () => this.panels.quitTrial();
    $('#seegiant').onclick = () => {
      const T = game.world.s.titan;
      if (T)
        game.controls.frame(
          [-6, 6].flatMap((o) => [0, 12].map((up) => ({ x: T.x + o * T.size, z: T.z, y: T.y + up * T.size }))),
          T.ry,
          0.62,
          34,
          275,
          225,
        );
    };
    $('#villages').onclick = (e) => {
      const v = e.target.closest('[data-v]');
      if (v) this.panels.village(v.dataset.v);
      else if (e.target.closest('[data-guide]')) this.shaper.guide();
    };
    this.helpers.hook();
    this.why.hook();
    this.bouts.hook();
    this.home.hook();
    this.post.hook();
    this.knots.hook();
    this.small.hook();
    this.dream.hook();
    this.shaper.hook();
    this.little.hook();
    this.settings.hook();
    $('#skip').onclick = () => {
      game.world.s.wishes.quick = true;
      this.hud(true);
    };
    $('#other').onclick = () => {
      const open = Object.keys(game.world.s.wishes.open);
      this.turnTo(open.includes(this.newer) ? this.newer : open[(open.indexOf(this.story) + 1) % open.length]);
    };
    $('#mindbtn').onclick = () => this.toggleMind();
    $('#menubtn').onclick = () => this.toggleMenu();
    $('#castbtn').onclick = () => game.controls.setCasting(!game.controls.casting);
    $('#good').onclick = () => game.controls.judge(1);
    $('#bad').onclick = () => game.controls.judge(-1);
    // Small, and standing by its head. The rest is on the buttons down there.
    $('#dreambtn').onclick = () => {
      const c = this.g.world?.s.creature;
      if (!c || c.anim !== 'sleep') return;
      const d = 1 + bulk(c) * 1.1;
      this.small.enter({ x: c.x + Math.sin(c.ry + 0.7) * d, z: c.z + Math.cos(c.ry + 0.7) * d });
    };
    $('#findbtn').onclick = () => {
      game.controls.follow = !game.controls.follow;
    };
    $('#callbtn').onclick = () => {
      const c = game.controls.cam.focus;
      game.controls.ground = { x: c.x, y: c.y, z: c.z };
      game.controls.call();
    };
    $('#slots').innerHTML = Object.entries(MIRACLES)
      .map(
        ([k, m], i) =>
          `<button data-m="${k}" aria-describedby="about">${glyph(m.shape)}<span>${m.name}</span><kbd${i < 9 ? '' : ' class="shift" title="Shift and this number"'}>${i < 9 ? i + 1 : i - 8}</kbd></button>`,
      )
      .join('');
    // What a miracle does and what it takes, as soon as it's pointed at or reached with Tab.
    const about = (e) => {
      const k = e.type === 'mouseleave' || e.type === 'focusout' ? null : e.target.closest?.('[data-m]')?.dataset.m,
        m = MIRACLES[k],
        a = $('#about');
      if (k && a.dataset.m === k && !a.hidden) return;
      a.dataset.m = k || '';
      a.hidden = !k || game.controls.casting;
      if (!k) return;
      const knows = game.world?.s.god.skills[k];
      a.innerHTML = knows
        ? `<b>${m.name}.</b> ${m.text}. Takes ${game.world.costOf(k)} Wonder.`
        : `<b>${m.name}.</b> You haven’t learned this one yet. Carved stones teach new miracles.`;
    };
    for (const t of ['mouseover', 'mouseleave', 'focusin', 'focusout']) $('#slots').addEventListener(t, about);
    $('#slots').onclick = (e) => {
      const b = e.target.closest('button');
      if (b) game.pickMiracle(b.dataset.m);
    };
    this.root.addEventListener('click', (e) => {
      if (e.target.closest('button')) {
        game.wake();
        // Clicked with the mouse, it lets go of the keyboard, or the next Space would press it again. Pressed from the keyboard, it stays put.
        if (e.detail > 0 && $('#screen').hidden) e.target.closest('button').blur();
      }
    });
  }

  // A newer copy of the game was put online. On the title it just arrives; in the middle of a game the player says when.
  watchForNews() {
    const bar = $('#fresh');
    fresh.fresh.onchange = () => {
      if (!fresh.newer()) {
        if (!this.g.playing && $('#screen .title')) this.title();
        return;
      }
      let tried = true;
      try {
        tried = sessionStorage.getItem('colossling:fresh') === 'tried';
        sessionStorage.setItem('colossling:fresh', 'tried');
      } catch {
        /* then it has to be asked for */
      }
      // Nobody has done anything yet but look at the title, and nothing is waiting for room to be saved.
      const idle = () =>
          !this.g.playing && !$('#screen').hidden && !!$('#screen .title') && !this.settings.on && $('#unsaved').hidden,
        offer = () => {
          bar.hidden = false;
        };
      if (tried || !idle()) return offer();
      fresh.update(idle).then((gone) => gone || offer());
    };
    bar.onclick = async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      bar.hidden = true;
      if ('later' in b.dataset) return;
      this.g.save(true);
      await cloud.settled(5000);
      fresh.update();
    };
  }

  // ---- menus -------------------------------------------------------------------------------------
  // Every card, before the game and during it. `back` is what Esc does, which should be the same as the card's own Back or Close.
  show(html, back = null) {
    const s = $('#screen');
    if (s.hidden) this.from = this.byKey ? document.activeElement : null;
    s.innerHTML = words(html);
    s.onclick = s.onkeydown = null;
    s.scrollTop = 0;
    s.hidden = false;
    this.back = back;
    this.dress(s);
    return s;
  }
  // Tells a screen reader what the card is, and puts the keyboard on its main button.
  dress(s) {
    const c = s.querySelector('.card'),
      h = c?.querySelector('h1');
    if (c) {
      c.setAttribute('role', 'dialog');
      c.setAttribute('aria-modal', 'true');
      if (h) {
        h.id = 'cardname';
        c.setAttribute('aria-labelledby', 'cardname');
      }
      (c.querySelector('.go') || c.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
    }
  }
  hide() {
    $('#screen').hidden = true;
    $('#screen').innerHTML = '';
    this.back = null;
    // Opened from a button with the keyboard, so give the keyboard its place back.
    if (this.byKey && this.from?.isConnected) this.from.focus({ preventScroll: true });
    this.from = null;
  }
  // Esc, with a card up. True if there was something to go back to.
  escape() {
    if ($('#screen').hidden || !this.back) return false;
    this.back();
    return true;
  }
  title(problem = '') {
    this.home?.reset();
    this.knots?.reset();
    this.small?.reset();
    this.dream?.reset();
    document.body.classList.remove('finale');
    $('#hud').hidden = true;
    this.news.log = [];
    const d = sync(),
      stranger = cloud.ready() && !cloud.player() && !d.slots.some(Boolean); // nothing here yet, so there's only one thing to do
    const s = this
      .show(`<div class="card title"><h1>Colossling</h1><p class="lead">A god game. You’re a giant hand over a few small islands. Hatch a creature, raise it kind or wicked, and win over everybody who lives there.</p>${problem ? `<p class="problem">${problem}</p>` : ''}${keeping.notes()}
${stranger ? '<div class="row play"><button class="big go" data-new="0">Play</button><button class="link" data-open="0">Load from a file</button></div>' : ''}<div class="slots"${stranger ? ' hidden' : ''}>${d.slots.map((x, i) => (x ? `<div class="slot"><button class="big" data-load="${i}">${x.state?.creature ? `<img class="face" data-face="${i}" alt="">` : `<span class="face">${eggArt(x.species)}</span>`}<strong>${esc(x.name)}</strong><span>${cloud.cloud.clash[i] ? 'Played on two computers. Choose which to keep' : `${SPECIES[x.species]?.name || ''}, ${alignWord(x.align).toLowerCase()} · ${Number(x.mins)} min${x.state?.creature ? ` · ${doneIn(x.state)}% done` : ''}`}</span></button><span class="side"><button class="link" data-save="${i}">Save to a file</button><button class="link" data-clear="${i}">Delete</button></span></div>` : !cloud.ready() ? `<div class="slot"><button class="big new" disabled><strong>Slot ${i + 1}</strong><span>Waiting for your games</span></button></div>` : `<div class="slot"><button class="big new" data-new="${i}"><strong>New game</strong><span>Slot ${i + 1}</span></button><span class="side"><button class="link" data-open="${i}">Load from a file</button></span></div>`)).join('')}</div>
${d.slots.every(Boolean) ? '<p class="soft">All three places are taken. To start another game or load one from a file, delete one first. You can save it to a file before you do.</p>' : ''}${this.account.line()}
<div class="row"><button class="link" id="snd"></button><button class="link" id="set">Settings</button><button class="link" id="full">Full screen</button>${fresh.canInstall() ? '<button class="link" id="install">Install</button>' : ''}</div></div>`);
    if ($('#install', s)) $('#install', s).onclick = () => fresh.install();
    $('#full', s).onclick = () => this.g.fullScreen();
    $('#set', s).onclick = () => this.settings.open();
    // Draw each creature's picture a moment later, so the menu itself appears at once.
    const faces = [...s.querySelectorAll('[data-face]')],
      next = async () => {
        const f = faces.shift();
        if (!f || !f.isConnected) return;
        const c = d.slots[+f.dataset.face]?.state.creature;
        if (c) f.src = await this.g.face(c, { px: 120, close: true, room: c.size });
        setTimeout(next, 30);
      };
    setTimeout(next, 60);
    const snd = $('#snd', s),
      label = () => {
        snd.textContent = d.settings.sound ? 'Sound is on' : 'Sound is off';
      };
    label();
    snd.onclick = () => {
      this.g.setSound(!d.settings.sound);
      label();
    };
    s.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b || (b.dataset.keep && keeping.act(b, this))) return;
      if (b.dataset.load) this.g.load(+b.dataset.load);
      else if (b.dataset.a) this.account.act(b.dataset.a);
      else if (b.dataset.new) this.pickEgg(+b.dataset.new);
      else if (b.dataset.clear) this.confirmClear(+b.dataset.clear);
      else if (b.dataset.save) this.saveFile(+b.dataset.save);
      else if (b.dataset.open) this.openFile(+b.dataset.open);
    };
    this.account.opened();
  }
  saveFile(i) {
    const x = sync().slots[i];
    if (x) keeping.toFile(pack(i), `Colossling ${x.name || 'save'}`);
  }
  openFile(i, agreed = 0) {
    const f = document.createElement('input');
    f.type = 'file';
    f.accept = '.json,application/json';
    // Kept on the page while it's open: a browser may tidy away one that isn't, and the file picked goes with it.
    f.hidden = true;
    this.picking?.remove();
    document.body.append((this.picking = f));
    f.onchange = async () => {
      f.remove();
      if (!f.files[0]) return;
      const text = await f.files[0].text();
      await cloud.settled(5000);
      if (changed(i, agreed)) return this.title(TAKEN);
      const bad = unpack(text, i, (st) => {
        try {
          return !!World.load(structuredClone(st));
        } catch {
          return false;
        }
      });
      if (!bad) cloud.push(true);
      this.title(bad || '');
    };
    f.click();
  }
  confirmClear(i) {
    const x = sync().slots[i],
      n = esc(x.name),
      s = this.show(
        `<div class="card"><h1>Delete ${n}’s game?</h1><p class="lead">${n} and all their islands will be gone${cloud.player() ? ' from every computer you sign in on. For a while, you can still get them back under Your account.' : '. Nobody can get them back.'}</p><div class="row"><button class="big danger" data-a="yes">Delete it</button><button class="big" data-a="save">Save to a file first</button><button class="big go" data-a="no">Keep ${n}</button></div></div>`,
        () => this.title(),
      );
    s.onclick = (e) => {
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'yes') {
        if (cloud.cloud.clash[i]) return this.account.choose(i);
        this.pickEgg(i, { at: stamp(i), name: x.name });
      } else if (a === 'save') this.saveFile(i);
      else if (a === 'no') this.title();
    };
  }
  // `old` is the game being deleted to make room, if there is one. It's only gone once the new one begins.
  pickEgg(i, old = null) {
    let sp = 'brambuck';
    const have = Object.entries(SPECIES).filter(([k, v]) => !v.from || loadAll().eggs.includes(k)),
      more = Object.keys(SPECIES).length - have.length;
    const s = this.show(
      `<div class="card wide"><h1>Choose an egg</h1>${old ? `<p class="lead">${esc(old.name)}’s game will be deleted when you press Begin. Until then, it’s safe. <button class="link" data-a="file">Load from a file instead</button></p>` : ''}<div class="eggs ${have.length > 3 ? 'many' : ''}" role="radiogroup">${have.map(([k, v]) => `<button role="radio" class="egg" data-s="${k}">${eggArt(k)}<strong>${v.name}</strong><span>${v.blurb}</span></button>`).join('')}</div>${more ? `<p class="soft">${more === 1 ? 'One more kind of egg is' : `${more} more kinds of egg are`} waiting on the far islands.</p>` : ''}
<label class="name">Give it a name, or skip this<input maxlength="16" autocomplete="off" spellcheck="false" placeholder="Brambuck"></label><div class="row"><button class="link" data-a="back">Back</button><button class="big go" data-a="go">Begin</button></div></div>`,
      () => this.title(),
    );
    const begin = () => this.g.start(i, sp, $('input', s).value.trim(), old?.at || 0);
    const mark = () => {
      s.querySelectorAll('.egg').forEach((b) => b.setAttribute('aria-checked', b.dataset.s === sp));
      $('input', s).placeholder = SPECIES[sp].name;
    };
    mark();
    s.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.s) {
        sp = b.dataset.s;
        mark();
      } else if (b.dataset.a === 'back') this.title();
      else if (b.dataset.a === 'file') this.openFile(i, old.at);
      else if (b.dataset.a === 'go') begin();
    };
    s.onkeydown = (e) => {
      if (e.key === 'Enter' && e.target.matches('input')) begin();
    };
  }
  loading(text = 'Raising the island…') {
    this.show(`<div class="card"><p class="lead">${text}</p></div>`);
  }
  toggleMenu() {
    if (!this.g.playing || this.g.sailing || this.panels.close()) return;
    if (this.g.paused) {
      this.g.paused = false;
      this.hide();
      return;
    }
    this.g.controls.cancel();
    this.g.paused = true;
    const pct = this.g.done?.pct,
      far = this.home.ready && pct !== undefined && met(this.g.world.s, 'percent');
    const s = this
      .show(`<div class="card menu"><h1>Paused</h1><button class="big go" data-a="back">Keep playing</button>
<div class="row"><button class="big" data-a="set">Settings</button><button class="big" data-a="sofar">${far ? `${pct}% done so far` : 'What you’ve done so far'}</button><button class="big" data-a="full">Full screen</button></div>
<details class="keys"><summary>Controls</summary>${controlsHtml(this.g.world.s)}</details>
<div class="row"><button class="big" data-a="quit">Save and quit</button></div></div>`);
    s.onclick = (e) => {
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'back') this.toggleMenu();
      else if (a === 'quit') this.g.quit();
      else if (a === 'set') this.settings.open();
      else if (a === 'full') this.g.fullScreen();
      else if (a === 'sofar') {
        this.toggleMenu();
        this.panels.sofar();
      }
    };
  }
  ending(w) {
    this.g.controls.cancel();
    this.g.controls.setCasting(false);
    this.panels.open = false;
    $('#mind').hidden = true;
    document.body.classList.remove('finale');
    w.s.won.seen = true;
    const c = w.s.creature,
      room = Math.max(1, c.size),
      pic = (o) => this.g.picture(o, { px: 200, room }),
      then = pic({ species: c.species, align: 0, size: 1 }),
      now = pic(c);
    this.g.paused = true;
    const st = w.s.stats,
      E = isleEnding(w),
      more = w.s.isle !== 'crown' && this.panels.chartReady,
      s = this
        .show(`<div class="card wide"><h1>${E.title}</h1><div class="then"><figure><img src="${then}" alt=""><figcaption>The day it hatched</figcaption></figure><figure><img src="${now}" alt=""><figcaption>${esc(c.name)} now</figcaption></figure><div>${E.lines
        .filter(Boolean)
        .map((p) => `<p>${esc(p)}</p>`)
        .join('')}</div></div>
<div class="tally"><div><b>${alignWord(w.s.god.align)}</b><span>you</span></div><div><b>${alignWord(w.s.creature.align)}</b><span>${esc(w.s.creature.name)}</span></div><div><b>${Number(st.born)}</b><span>born</span></div><div><b>${Number(st.thrown)}</b><span>${st.thrown === 1 ? 'person' : 'people'} thrown</span></div><div><b>${Number(st.eaten)}</b><span>${st.eaten === 1 ? 'person' : 'people'} eaten</span></div><div><b>${ageName(c)}</b><span>${c.size.toFixed(1)} times hatchling size</span></div></div>${w.s.won.egg ? `<p class="news">You found a ${SPECIES[w.s.won.egg].name} egg! You can hatch it the next time you start a new game.</p>` : ''}${E.next ? `<p class="lead">${E.next}</p>` : ''}<div class="row"><button class="big ${more ? '' : 'go'}" data-a="stay">Keep playing here</button>${more ? '<button class="big go" data-a="chart">Open the sea chart</button>' : ''}</div></div>`);
    const done = (a) => {
      this.hide();
      this.g.paused = false;
      this.g.controls.follow = false;
      this.g.controls.easeBack();
      if (a === 'chart') this.panels.chart();
    };
    this.back = done;
    s.onclick = (e) => {
      const a = e.target.closest('button')?.dataset.a;
      if (a) done(a);
    };
  }

  // ---- in play -----------------------------------------------------------------------------------
  enter() {
    this.home.reset();
    this.knots.reset();
    this.small.reset();
    this.dream.reset();
    this.panels.open = false;
    document.body.classList.remove('finale', 'trialing');
    this.hide();
    $('#hud').hidden = false;
    this.goal = this.wish = this.newer = null;
    this.busy = undefined;
    this.knackIn = this.knackSeen = undefined;
    this.turned = this.opening = false;
    $('#moment').hidden = true;
    this.news.clear();
    this.lines = [];
    $('#toasts').innerHTML = '';
    $('#mind').hidden = true;
    this.setCasting(false);
    this.shaper.enter();
    this.hud(true);
    this.helpers.enter();
  }
  // `kind` is how soon it has to be said: see news.js.
  toast(text, tone = 'plain', kind = 'plain', { html = false, log = false } = {}) {
    text = words(text);
    const el = document.createElement('div');
    el.className = `toast ${tone}`;
    if (html) el.innerHTML = text;
    else el.textContent = text;
    this.news.add(el.textContent.trim(), tone, kind, { el, log });
  }
  // Somebody has asked to be shown something, so nothing that can wait stands in front of it.
  clearView() {
    this.news.hush();
    this.helpers.quiet();
    this.news.tick(0, 0, true);
  }
  // Time only passes for the news while it can be read: not behind a card, and not during a fight.
  tickNews(dt) {
    if (!$('#screen').hidden) return;
    this.tickMoment(dt);
    const st = this.g.world?.s.tussle?.st,
      up = this.news.tick(dt, innerHeight <= 700 || tight() ? 1 : 3, !!st && st !== 'after'),
      box = $('#toasts'),
      fresh = up.filter((n) => !this.lines.includes(n));
    for (const { el } of this.lines.filter((n) => !up.includes(n)))
      if (fresh.length)
        el.remove(); // its place is needed now
      else {
        el.classList.add('out');
        setTimeout(() => el.remove(), 400);
      }
    for (const n of fresh) box.append(n.el);
    this.lines = [...up];
  }
  // Is the player's hand free, and nothing else going on? Then something small can happen in the middle of the screen.
  get free() {
    const g = this.g,
      w = g.world,
      C = g.controls;
    return (
      g.playing &&
      !g.paused &&
      !g.sailing &&
      !w.hand.hold &&
      !w.hand.charge &&
      !C.casting &&
      !C.mode &&
      this.bannerUp &&
      !this.shaper.here &&
      !document.body.classList.contains('finale')
    );
  }
  // A village has just started to believe. True if it gets its moment; if not, it's ordinary news.
  won(v) {
    const s = this.g.world.s,
      here = s.villages,
      ours = here.filter((o) => o.faithful).length,
      last = ours === here.length;
    if (!this.bannerUp || (last && !(s.titan && !s.titan.done))) return false; // the island's own ending is about to begin
    const m = $('#moment'),
      love = v.love >= v.fear;
    this.news.note(`${v.name} believes in you!`, 'good');
    m.innerHTML = `${village(love)}<div><h2>${esc(v.name)} believes in you!</h2><p>${love ? 'They’re waving at the sky. Somebody has made you a cake, and can’t work out how to send it up.' : 'They’ve gone very quiet, and they all look up before they cross the road.'}</p><p>${last ? 'That’s every village here.' : `That’s ${ours} of ${here.length} villages.`} Your power reaches all around it now, and they’ll build what you choose.</p><div class="row"><button data-v="${esc(v.id)}">Choose what they build</button><button class="link" data-see>Show me</button><button class="link" data-done>Close</button></div></div>`;
    m.className = `panel ${love ? 'love' : 'fear'}`;
    m.hidden = false;
    this.momentLeft = 14;
    m.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      m.hidden = true;
      if (b.dataset.v) this.panels.village(b.dataset.v);
      else if ('see' in b.dataset) this.g.controls.seeTo(v.x, v.z, 44);
    };
    if (this.free) this.g.controls.seeTo(v.x, v.z, 44);
    return true;
  }
  // Counts down whatever is having its moment, and starts the next one when there's a quiet second for it.
  tickMoment(dt) {
    const m = $('#moment'),
      w = this.g.world,
      c = w.s.creature;
    if (!m.hidden && $('#screen').hidden) {
      if (!this.bannerUp) m.hidden = true;
      else if (!m.matches(':hover') && !m.contains?.(document.activeElement) && (this.momentLeft -= dt) < 0)
        m.hidden = true;
    }
    this.little.tick(dt);
    // The first knack isn't a button to notice. The creature comes up close, and then it's the player's choice.
    if (
      c?.choices?.length &&
      !c.knacks?.length &&
      w.s.heard?.firstknack === undefined &&
      this.free &&
      m.hidden &&
      roomy(w.s)
    ) {
      this.knackIn = (this.knackIn ?? 2.5) - dt;
      if (this.knackIn < 1.4 && !this.knackSeen) {
        this.knackSeen = true;
        this.g.controls.closeUp(c, 7 + 4.5 * c.size * (c.big || 1), 3);
        for (const a of [0, 2, 4]) w.fx('party', c.x + Math.cos(a) * 3, c.z + Math.sin(a) * 3, { y: c.y + 3 * c.size });
      }
      if (this.knackIn < 0) {
        this.knackIn = this.knackSeen = undefined;
        this.panels.knacks();
      }
    } else this.knackIn = this.knackSeen = undefined;
  }
  // Is there a place at the top for the weather warning just now?
  get bannerUp() {
    const s = this.g.world.s;
    return !(this.small.on || this.home.on || this.knots.on || this.dream.on || s.tussle || s.trial);
  }
  focusGiant() {
    this.hud(true);
  }
  unsay(text) {
    this.news.drop(words(text));
  }
  setCasting(on) {
    const h = $('#drawhint');
    document.body.classList.toggle('casting', on);
    h.hidden = !on;
    $('#castbtn').setAttribute('aria-pressed', on);
    if (on) {
      const k = this.g.world.s.god.skills;
      h.innerHTML = `<b>${words('Hold the mouse button and draw a shape')}</b><div>${Object.entries(MIRACLES)
        .filter(([m]) => k[m])
        .map(([id, m]) => `<span>${glyph(m.shape, 30)}${m.name}<em>${this.g.world.costOf(id)}</em></span>`)
        .join('')}</div><p>The numbers are how much Wonder each one takes.</p>`;
    }
    if (on) $('#mind').hidden = true;
    this.drawTrail([]);
  }
  drawTrail(pts) {
    const c = $('#trail');
    if (c.width !== innerWidth || c.height !== innerHeight) {
      c.width = innerWidth;
      c.height = innerHeight;
    }
    const x = c.getContext('2d');
    x.clearRect(0, 0, c.width, c.height);
    if (pts.length < 2) return;
    x.lineCap = x.lineJoin = 'round';
    for (const [w, s] of [
      [18, 'rgba(255,210,100,.35)'],
      [7, '#fff6d8'],
    ]) {
      x.lineWidth = w;
      x.strokeStyle = s;
      x.beginPath();
      pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
      x.stroke();
    }
  }

  // ---- the goal card ----
  // Which wish is on the card, or 'main'. It stays until it's settled or the player turns to another.
  get story() {
    const s = this.g.world.s,
      open = Object.keys(s.wishes.open),
      main = s.villages.some((v) => !v.faithful) || awake(s.titan);
    // Straight after the lessons the main goal goes first, so nobody starts on wishes without knowing what they're for.
    if (main && goalFirst(s) && !this.turned) {
      this.opening = true;
      return (this.wish = 'main');
    }
    if (this.opening) {
      this.opening = false;
      if (this.wish === 'main' && !this.turned) this.wish = null;
    }
    if (open.includes(this.wish)) return this.wish;
    if (!open.length) return (this.wish = null);
    // A wish that turns up while they're busy with the main goal waits on the card's second line.
    if (main && (this.wish === 'main' || (!this.wish && this.working))) return (this.wish = 'main');
    return (this.wish = open[0]);
  }
  // Has the player done anything about what's on the card in the last minute?
  get working() {
    return this.g.world.s.t - (this.busy ?? -1e9) < 60;
  }
  // The player asked for this one.
  turnTo(id) {
    this.wish = id;
    this.turned = true;
    if (id === this.newer) this.newer = null;
    this.busy = this.g.world.s.t;
    this.goal = null;
    this.hud(true);
  }
  // Somebody else brought it up. It only comes onto the card if nobody's in the middle of something.
  suggest(id) {
    if (id === this.story) return;
    if (this.working || this.pointed()) this.newer = id;
    else this.wish = id;
  }
  // Is the mouse on the card? (A finger leaves "hover" behind after every tap, so that doesn't count.)
  pointed() {
    return matchMedia('(hover: hover)').matches && $('#goal').matches(':hover');
  }
  // The goal to show. It never changes under the pointer, though it won't wait forever.
  goalShown() {
    const next = this.goalNow(),
      w = this.g.world,
      c = this.g.controls.cam?.focus,
      on = this.goal;
    if (on && on.title === next.title) {
      const near = next.at && c && Math.hypot(c.x - next.at.x, c.z - next.at.z) < 16;
      if (on.text !== next.text || (near && w.hand.hold)) this.busy = w.s.t;
    } else if (on && this.pointed()) {
      this.waiting = this.waiting ?? performance.now();
      if (performance.now() - this.waiting < 8000) return on;
    }
    this.waiting = undefined;
    return (this.goal = next);
  }
  goalNow() {
    if (this.post.up) return this.post.goal();
    if (this.shaper.here) return this.shaper.goal();
    const w = this.g.world,
      q = w.s.wishes,
      T = w.s.titan;
    if (!w.s.won && q.lesson < LESSONS.length) {
      const l = LESSONS[q.lesson];
      return {
        title: `First steps, ${q.lesson + 1} of ${LESSONS.length}`,
        text: typeof l.text === 'function' ? l.text(w) : l.text,
        at: l.at && l.at(w),
      };
    }
    const left = w.s.villages.filter((v) => !v.faithful),
      ids = Object.keys(q.open),
      id = this.story;
    const main = left[0]
      ? `Main goal: win over ${left[0].name}, ${Math.round(belief(left[0]))} of ${need(left[0])}. How?`
      : awake(T)
        ? `Main goal: settle ${TITANS[T.id].name}. How?`
        : null;
    const isles = !main && w.s.won && this.panels.unsailed ? 'More islands are waiting. Open the sea chart.' : null,
      more = { main: isles, mainIs: 'chart' };
    if (id && id !== 'main') {
      const o = wishInfo(w, id);
      return {
        title: o.title,
        text: o.text.replaceAll('{n}', w.s.creature?.name || 'your creature'),
        at: o.at,
        more: ids.length - 1,
        main: main || isles,
        mainIs: main ? 'main' : 'chart',
      };
    }
    if (left.length)
      return {
        more: ids.length,
        title: `Win over ${left[0].name}`,
        text: 'Call your creature there so your power reaches. Granting wishes counts most. Miracles help too, but the same one again counts for less. Kindness works. So does terror.',
        at: left[0],
      };
    if (awake(T))
      return {
        more: ids.length,
        title: `Settle ${TITANS[T.id].name}`,
        text: `Every village here believes in you. Only ${TITANS[T.id].name} doesn’t. Make friends with it, or beat it. Your creature can help with either.`,
        at: T,
      };
    if (T && !T.done)
      return {
        title: 'Something is stirring',
        text: 'Every village here believes in you, and the ground has started to hum. Get ready.',
        at: T,
      };
    const D = w.s.spots.door,
      tied = knotsOn(w.s.isle).filter((id) => !w.s.knots[id]).length,
      own = ownOpen(w.s),
      knots = {
        title: own ? `${w.isle.name} is yours` : 'Something is tied down',
        text: own
          ? `${tied === 1 ? 'One Knot is' : `${tied} Knots are`} still tied up behind the old door here. Each one you undo sends something new to build with on ${w.s.own?.name || ISLES.own.name}.`
          : 'Something big is tied down under the sea. One Knot would let it up.',
        at: D,
        ...more,
      };
    if (w.s.won && D?.open && tied) return { ...knots, text: `${knots.text} Click the old door to go down.` };
    if (w.s.won && this.panels.unsailed)
      return {
        title: `${w.isle.name} is yours`,
        text: 'Open the sea chart (T) when you’re ready to see what else is out there.',
      };
    if (w.s.won && D && tied)
      return {
        ...knots,
        text: `${knots.text} The Knots are behind the old stone door. Each picture stone in front of it wants something.`,
      };
    if (w.s.won && this.panels.chartReady && w.s.isle !== 'crown')
      return {
        title: `${w.isle.name} is yours`,
        text: 'Open the sea chart (T) when you’re ready to see what else is out there.',
      };
    return { title: `${w.isle.name} is yours`, text: 'What will you do with it?' };
  }
  // What it's up to, in words. Nobody lives on the Unmade Isle to dance for.
  doing(id) {
    return id === 'dance' && this.g.world.s.isle === 'own' ? 'dancing' : ACTIONS[id].say;
  }
  goalSpot() {
    const a = (this.goal || this.goalNow()).at;
    return a ? { x: a.x, z: a.z } : null;
  }

  hud(force) {
    const now = performance.now();
    if (!force && now - this.lastHud < 150) return;
    this.lastHud = now;
    const w = this.g.world,
      s = w.s,
      goal = this.goalShown();
    this.nudge(w);
    this.put('#goal h2', goal.title);
    this.put('#goal p', goal.text);
    $('#showme').hidden = !goal.at;
    $('#main').hidden = !goal.main;
    if (goal.main) this.put('#main', goal.main);
    $('#skip').hidden = s.isle === 'own' || s.wishes.quick || !!s.won || s.wishes.lesson >= LESSONS.length;
    $('#other').hidden = !goal.more;
    if (goal.more) {
      const on = this.story !== 'main';
      this.put(
        '#other',
        this.newer && s.wishes.open[this.newer]
          ? 'See the new wish'
          : goal.more === 1
            ? `See the ${on ? 'other ' : ''}wish`
            : `See ${goal.more} ${on ? 'other ' : ''}wishes`,
      );
    }
    if (tight()) this.measure();
    // Read out once when it's a new goal, and not again each time a number in it goes up.
    if (goal.title !== this.goalWas) {
      this.goalWas = goal.title;
      $('#goal').classList.toggle('open', s.wishes.lesson < LESSONS.length && !s.won); // a lesson is always shown whole
      this.put('#newgoal', `${goal.title}. ${goal.text}`);
    }
    this.villages(s);
    this.panels.hud();
    this.post.hud();
    this.bouts.hud();
    this.little.hud();
    this.put('#donebtn b', `${this.g.done?.pct ?? 0}%`);
    const busy = !!s.trial || !!s.tussle;
    $('#homebtn').hidden = !this.home.ready || busy || !met(s, 'spire');
    $('#smallbtn').hidden = !this.small.ready || !this.home.ready || busy || !(met(s, 'small') || s.tiny.been);
    $('#donebtn').hidden = !this.home.ready || busy || !met(s, 'percent');
    $('#smallbtn').classList.toggle('fresh', !s.tiny.been);
    const c = s.creature;
    $('#beast').hidden = !c;
    if (c) {
      this.put('#beast h2', c.name);
      if ($('#mindbtn').getAttribute('aria-label') !== `More about ${c.name}`)
        $('#mindbtn').setAttribute('aria-label', `More about ${c.name}`);
      this.put(
        '#thought',
        `${cap(creatureThought(c).replace(/^is /, ''))}${c.plan?.why && !c.order ? ` (${c.plan.why})` : ''}`,
      );
      $('#alignment i').style.left = `${50 + c.align * 47}%`;
      this.put('#alignment b', alignWord(c.align));
      for (const [id, v] of [
        ['#nh', 1 - c.hunger],
        ['#ne', c.energy],
      ]) {
        $(id).style.width = `${v * 100}%`;
        $(id).classList.toggle('low', v < 0.25);
      }
      // Usually both buttons are about the same deed. When B would stop the next one instead, say so.
      const f = feedbackTarget(w),
        n = feedbackTarget(w, -1),
        soon = n?.soon;
      $('#judge').hidden = !f && !n;
      $('#good').hidden = !f;
      if (f || n)
        this.put(
          '#judge p',
          [
            f && `${f.now ? 'Right now' : 'Just now'}: ${this.doing(f.id)}`,
            soon && `Next: ${this.doing(n.id)}. B stops it`,
          ]
            .filter(Boolean)
            .join('. '),
        );
      $('#dreambtn').hidden = c.anim !== 'sleep' || !this.small.ready || !met(s, 'dream');
      $('#findbtn').setAttribute('aria-pressed', !!this.g.controls.follow);
      if (!$('#mind').hidden) this.mind();
    }
    $('#wonder i').style.width = `${(s.god.wonder / (s.god.max || 100)) * 100}%`;
    this.put('#wonder b', Math.floor(s.god.wonder));
    // The first six always show. The rest appear once you've been past the first island, or know them.
    const wide = this.panels.chartReady;
    $('#slots').classList.toggle('many', wide);
    for (const [i, b] of [...$('#slots').children].entries()) {
      const m = b.dataset.m,
        have = !!s.god.skills[m];
      b.hidden = !have && !(i < 6 || wide);
      b.classList.toggle('unknown', !have);
      b.classList.toggle('poor', have && s.god.wonder < w.costOf(m));
      b.setAttribute('aria-pressed', w.hand.charge === m);
    }
  }
  // The cards along the top. Made once and then kept up to date, so a click or the keyboard never loses its button.
  villages(s) {
    const own = s.isle === 'own',
      who = JSON.stringify([s.isle, s.villages.map((v) => [v.id, v.name])]);
    if (this.vh !== who) {
      this.vh = who;
      this.cards = (own ? [null] : s.villages).map((v) => {
        const b = document.createElement('button');
        b.className = 'village panel';
        b.title = v ? `${v.name}: stores and buildings` : 'Who lives here, and who might';
        if (v) b.dataset.v = v.id;
        else b.dataset.guide = '';
        b.innerHTML = v
          ? `<b>${esc(v.name)}</b><span class="bar two"><i class="love"></i><i class="fear"></i><u class="need"></u><u class="theirs"></u></span><span class="small"></span><span class="small mix"><span class="love"></span><span class="fear"></span></span><span class="todo">Build something</span>`
          : '<b>Field guide</b><span class="small"></span>';
        return b;
      });
      $('#villages').replaceChildren(...this.cards);
    }
    if (own)
      return this.write(this.cards[0], '.small', `${Object.keys(s.own.met).length} of ${WILD_IDS.length} moved in`);
    const look = (this.lookIn = (this.lookIn || 0) - 1) < 0; // whether they can build takes some working out
    if (look) this.lookIn = 6;
    s.villages.forEach((v, i) => {
      const b = this.cards[i],
        love = Math.round(v.love),
        fear = Math.round(v.fear),
        want = { food: 'wants food', wood: 'wants wood', rain: 'wants rain', wonder: 'wants a miracle' }[v.want],
        at = (q, k, n) => {
          const e = b.querySelector(q),
            to = `${n}%`;
          if (e.style[k] !== to) e.style[k] = to;
        };
      b.classList.toggle('ours', !!v.faithful);
      at('.bar .love', 'width', love);
      at('.bar .fear', 'width', fear);
      at('.need', 'left', need(v));
      at('.theirs', 'left', Math.round(v.rival || 0));
      b.querySelector('.need').hidden = !!v.faithful;
      b.querySelector('.theirs').hidden = !!v.faithful || !v.rival;
      this.write(
        b,
        '.small',
        `${!v.pop ? 'Empty. A boat is on its way' : v.faithful ? (v.pop === 1 ? '1 person believes' : `${Number(v.pop)} people believe`) : `Belief ${Math.round(belief(v))} of ${need(v)}`}${want && v.pop ? ` · ${want}` : ''}`,
      );
      this.write(b, '.mix .love', love ? `Love ${love}` : '');
      this.write(b, '.mix .fear', fear ? `Fear ${fear}` : '');
      if (look) b.querySelector('.todo').hidden = !canBuild(this.g.world, v) || !met(s, 'build');
    });
  }
  // How tall the parts are just now, so the style sheet can stack them on a phone.
  measure() {
    const size = {
      '--head': $('#top').offsetHeight,
      '--goal': $('#goal').offsetHeight,
      '--beast': $('#beast').offsetHeight,
      '--foot': $('#bottom').offsetHeight,
      '--nav': $('#nav').offsetWidth,
    };
    const to = $('#hud').style;
    for (const k in size) if (this.sizes?.[k] !== size[k]) to.setProperty(k, `${size[k]}px`);
    this.sizes = size;
  }
  write(box, sel, text) {
    const e = box.querySelector(sel);
    if (e.textContent !== text) e.textContent = text;
  }
  // During the lessons, whatever has to be pressed next breathes a little, and the first shape draws itself.
  nudge(w) {
    const q = w.s.wishes,
      id = w.s.isle !== 'own' && !w.s.won && !q.quick && LESSONS[q.lesson]?.id,
      C = this.g.controls,
      casting = C.casting,
      on = {
        castbtn: id === 'cast' && !casting && !w.hand.charge,
        good: id === 'teach',
        bad: id === 'teach',
        callbtn: id === 'call',
      };
    for (const k in on) $(`#${k}`).classList.toggle('nudge', !!on[k]);
    $('#demo').toggleAttribute('hidden', !(id === 'cast' && casting && !C.mode)); // an svg has no .hidden of its own
  }
  // The same words, for fingers or for a mouse.
  said(html) {
    return words(html);
  }
  put(sel, text) {
    const e = $(sel);
    text = words(String(text));
    if (e.textContent !== text) e.textContent = text;
  }

  label(hit, x, y) {
    const T = this.g.world.s.tussle;
    if ((T && T.st !== 'after') || this.little.shy) hit = null;
    const l = $('#label');
    let t = '';
    {
      const w = this.g.world,
        h = w.hand.hold && w.get(w.hand.hold),
        R = h && rivalHere(w),
        D = R && RIVALS[R.id]; // about to be a present?
      if (
        D &&
        !R.done &&
        D.things[h.kind] &&
        !h.item &&
        (w.hand.far || 0) > 2.5 &&
        Math.hypot(w.hand.x - R.x, w.hand.z - R.z) < 6.5
      ) {
        hit = null;
        t = `<b>${D.name}</b> ${h.kind === 'ball' ? 'Let go to share the ball' : 'Let go here, and it’s a present'}`;
      }
    }
    if (hit && !this.g.world.hand.hold && !this.g.controls.casting) {
      const e = hit.e,
        w = this.g.world,
        Y = w.s.creature?.name || 'your creature';
      if (hit.type === 'folk') t = `<b>${esc(e.name)}</b> ${esc(folkThought(w, e))}`;
      else if (['nest', 'little', 'kin', 'left'].includes(hit.type)) t = this.little.label(hit);
      else if (hit.type === 'creature') t = this.little.coat();
      else if (hit.type === 'wild' || hit.type === 'deco') t = this.shaper.label(hit);
      else if (hit.type === 'store') {
        const v = w.s.villages.find((o) => o.id === e.vid);
        t = `<b>${esc(v.name)} storehouse</b> ${Math.floor(v.food)} food, ${Math.floor(v.wood)} wood`;
      } else if (hit.type === 'house')
        t =
          e.burn > 0
            ? '<b>On fire!</b> Make it rain'
            : e.progress < 1
              ? `<b>New home</b> ${Math.round(e.progress * 100)}% built`
              : e.hp < 0.6
                ? '<b>Damaged home</b> Mend would fix it'
                : '';
      else if (hit.type === 'glyph')
        t = e.found
          ? `<b>${MIRACLES[e.m].name}</b> You know this one`
          : '<b>A carved stone</b> Click to learn its miracle';
      else if (hit.type === 'shell') t = '<b>Singing shell</b> Click to hear it';
      else if (hit.type === 'trial') t = `<b>${TRIALS[e.id].name}</b> Click to try it`;
      else if (hit.type === 'door')
        t = e.open
          ? `<b>The old door</b> ${knotsOn(w.s.isle).filter((id) => w.s.knots[id]).length} of 3 Knots undone${ravelOpen(w.s) ? `, and the Long Ravel from floor ${w.s.ravel.n + 1}` : ''}. Click to go down`
          : `<b>The old door</b> “${DOORS[w.s.isle].rhyme}”`;
      else if (hit.type === 'want')
        t = e.lit ? '<b>Glowing</b> This one is happy' : `<b>A picture stone</b> It wants ${WANTS[e.want].say}`;
      else if (hit.type === 'statue')
        t = `<b>${esc(Y)}, day ${Number(e.statue.day)}</b> Carved by the people of ${esc(e.name)}`;
      else if (hit.type === 'titan')
        t = `<b>${TITANS[e.id].name}</b> ${e.done === 'happy' ? 'A friend' : e.done ? 'Has had enough' : e.st === 'sleep' ? 'Fast asleep. Probably best' : TITANS[e.id].title}`;
      else if (TOWN[hit.type])
        t = `<b>${TOWN[hit.type].name}</b> ${e.burn > 0 ? 'On fire! Make it rain' : e.progress < 1 ? `${Math.round(e.progress * 100)}% built` : e.hp < 0.6 ? 'Damaged. Mend would fix it' : TOWN[hit.type].text}`;
      else if (hit.type === 'rival')
        t = `<b>${RIVALS[e.id].name}</b> ${e.done === 'friend' ? 'A friend' : RIVALS[e.id].title}. Click to find out more`;
      else if (hit.type === 'pet')
        t = `<b>${RIVALS[w.s.rival.id].pet}</b> ${w.s.rival.done === 'friend' ? 'Would love a friendly tussle' : `${RIVALS[w.s.rival.id].name}’s creature`}`;
      else if (hit.type === 'spire') t = '<b>The Spire</b> Your home. Click to go in';
      else if (hit.type === 'thing' && e.kind === 'whelk')
        t = `<b>Whelk: ${MIRACLES[e.m].name}</b> Throw it to use it once, or bring it to the Spire to keep`;
      else if (hit.type === 'egg') t = '<b>Hold and rub</b> Back and forth, to warm it';
      else if (hit.type === 'thing')
        t =
          {
            boulder: '<b>Huge boulder</b> Too heavy for you',
            woollop: '<b>Woollop</b> Hum.',
            food: `<b>Food</b> ${Math.floor(e.amount)}`,
            poop: '<b>Well.</b> Good for crops, at least',
            murk: '<b>Murk</b> Fling it, or shine a Lantern on it',
            glim: '<b>Glim</b> Used to be a murk. Feels much better',
            cinder: '<b>Hot cinder</b> Rain or Frost will cool it',
            snowball: '<b>Snowball</b> You know what to do',
            ball: `<b>Woolly ball</b> Throw it for ${esc(Y)}`,
          }[e.kind] || (e.kind === 'item' ? `<b>${ITEM_NAMES[e.look] || 'Something interesting'}</b>` : '');
      if (e.look === 'mumblefish') t = '<b>Mumblefish</b> Far too heavy for you. Not for a bubble';
      if (e.look === 'bigshroom') t = '<b>Very large mushroom</b> Too heavy for you';
      if (hit.type === 'thing') t = this.post.label(e) || t;
    }
    l.hidden = !t;
    if (t) {
      if (this.lt !== t) {
        this.lt = t;
        l.innerHTML = words(t);
      }
      const B = $('#beast'),
        r = !B.hidden && B.getBoundingClientRect(),
        W = l.offsetWidth,
        own = byFinger(), // straight above, where neither the finger nor the hand hides it
        ly = Math.max(own ? (this.clear()?.[2] ?? 8) : 8, y - (own ? 44 + l.offsetHeight : 54));
      let lx = Math.max(8, Math.min(innerWidth - W - 8, own ? x - W / 2 : x + 26));
      if (r && ly < r.bottom + 6 && lx + W > r.left - 6) lx = Math.min(lx, r.left - W - 8);
      l.style.transform = `translate(${lx}px, ${ly}px)`;
    }
  }

  // What the creature has in mind, floating over its head: a picture of the plan, or a question once it has done something
  // you might have feelings about.
  // Village names, floating over the roofs: from high up, and whenever something is being carried to one.
  names() {
    const w = this.g.world,
      box = $('#names'),
      on = !!w?.s.creature && !this.g.paused && !w.s.trial && (w.hand.hold || this.g.controls.cam.dist > 44);
    if (!on) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    if (box.children.length !== w.s.villages.length || box.dataset.isle !== w.s.isle) {
      box.dataset.isle = w.s.isle;
      box.innerHTML = w.s.villages.map((v) => `<b>${esc(v.name)}</b>`).join('');
    }
    w.s.villages.forEach((v, i) => {
      const p = this.g.onScreen(v.x, w.h(v.x, v.z) + 6.5, v.z),
        low = this.g.onScreen(v.x, w.h(v.x, v.z), v.z),
        b = box.children[i],
        [x0, x1, y0, y1] = this.clear() || [0, innerWidth, 142, innerHeight - 130],
        ok = p && low && low.y > y0 + 8 && p.y < y1 && p.x > x0 + 60 && p.x < x1 - 60;
      b.hidden = !ok;
      if (ok) p.y = Math.max(p.y, y0); // below the cards along the top
      if (ok) b.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`;
    });
  }
  // The part of a phone's screen that the panels leave free: left, right, top, bottom. Nothing on bigger screens.
  clear() {
    if (!tight()) return null;
    const z = this.sizes || {},
      n = (k, or) => z[k] ?? or,
      foot = innerHeight - n('--foot', 70) - 14;
    return innerWidth > 640
      ? [264, innerWidth - 190, n('--head', 44) + 44, foot]
      : [8, innerWidth - 8, n('--head', 44) + n('--goal', 120) + 90, foot - n('--beast', 110) - 6];
  }
  // Carrying something that belongs somewhere: when that's off the screen, a sign at the edge points the way.
  toward() {
    const g = this.g,
      w = g.world,
      e = $('#toward'),
      to = g.playing && !g.paused && !this.small.on ? takeTo(w) : null,
      W = innerWidth,
      H = innerHeight,
      wide = W > 900,
      // Inside the panels at the sides, the top and the bottom.
      free = this.clear(),
      [l, r, t, b] = free
        ? [free[0] + 62, free[1] - 62, free[2] + 20, free[3] - 20]
        : wide
          ? [400, W - 360, 190, H - 150]
          : [90, W - 90, 200, H - 190],
      p = to && g.onScreen(to.x, w.h(to.x, to.z) + 2, to.z);
    if (!to || (p && p.x > l - 80 && p.x < r + 80 && p.y > t - 40 && p.y < b + 20)) {
      e.hidden = true;
      return;
    }
    // Which way it is, measured along the ground in front of the camera, so it's right even when the place is behind you.
    const f = g.controls.cam.focus,
      far = Math.hypot(to.x - f.x, to.z - f.z) || 1,
      y = w.h(f.x, f.z),
      a = g.onScreen(f.x, y, f.z),
      n = g.onScreen(f.x + ((to.x - f.x) / far) * 4, y, f.z + ((to.z - f.z) / far) * 4);
    if (!a || !n) {
      e.hidden = true;
      return;
    }
    const dx = n.x - a.x || 0.01,
      dy = n.y - a.y || 0.01,
      k = Math.min((dx > 0 ? r - W / 2 : W / 2 - l) / Math.abs(dx), (dy > 0 ? b - H / 2 : H / 2 - t) / Math.abs(dy)),
      left = dx < 0;
    this.put('#toward b', to.name);
    e.classList.toggle('left', left);
    e.style.transform = `translate(${(W / 2 + dx * k).toFixed(0)}px, ${(H / 2 + dy * k).toFixed(0)}px) translate(-50%, -50%)`;
    e.querySelector('svg').style.transform = `rotate(${((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(0)}deg)`;
    e.hidden = false;
  }
  bubble() {
    const b = $('#bubble'),
      w = this.g.world,
      c = w?.s.creature,
      busy = !c || this.g.paused || w.s.trial || this.g.controls.casting || (c.anim === 'sleep' && !c.plan);
    let html = '';
    if (!busy) {
      const asks = c.ask > w.s.t && feedbackTarget(w);
      if (c.order || c.sad > 0) html = '';
      else if (asks) html = `<b class="q">?</b>${thought(asks.id)}`;
      else if (c.plan && c.plan.id !== 'watch' && c.plan.id !== 'explore') html = thought(c.plan.id);
      else if (!c.plan && c.hunger > 0.8) html = `<span class="pic">${picture('food', 30)}</span>`;
    }
    if (html !== this.bh) {
      this.bh = html;
      if (html) {
        b.innerHTML = html;
        b.classList.toggle('asking', html.includes('class="q"'));
        b.style.animation = 'none';
        void b.offsetWidth;
        b.style.animation = '';
      }
    }
    let at = null;
    if (html) {
      const k = c.size * (c.big || 1);
      const tall = c.species === 'brambuck' ? 3.25 : 2.8;
      at = this.g.onScreen(c.x, c.y + tall * k + 0.4, c.z);
      // Close up there's no room above it, so the thought sits beside its head, clear of the panels along the top.
      if (at && at.y < 158) {
        const head = this.g.onScreen(c.x, c.y + 2 * k, c.z),
          foot = this.g.onScreen(c.x, c.y, c.z);
        if (!head || !foot || head.y < 40) at = null;
        else {
          const wide = (foot.y - head.y) * 0.36 + 46;
          at.x = head.x + (head.x + wide < innerWidth - 330 ? wide : -wide);
          at.y = clamp(head.y, 158, innerHeight - 130);
        }
      }
      if (at && at.x > innerWidth - 310 && at.y - 60 < $('#beast').getBoundingClientRect().bottom)
        at.x = innerWidth - 310;
    }
    b.hidden = !at || at.x < 60 || at.x > innerWidth - 60 || at.y < 70 || at.y > innerHeight - 120;
    if (!b.hidden) b.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -100%)`;
  }

  // While the wardrobe is open the creature stands beside it, facing you.
  fit() {
    const m = $('#mind'),
      C = this.g.controls,
      c = this.g.world.s.creature,
      on = !m.hidden && this.panels.tab === 'wardrobe' && !this.home.on;
    if (on && !C.fitting) {
      C.follow = false;
      C.want.dist = 8 + c.size * (c.big || 1) * 4.2;
      C.want.pitch = 0.32;
      C.want.yaw = c.ry;
    }
    if (!on && C.fitting) C.easeBack();
    C.fitting = on;
  }
  closeMind() {
    const m = $('#mind'),
      was = !m.hidden;
    m.hidden = true;
    if (was) this.fit();
    return was;
  }
  openMind(tab) {
    const m = $('#mind');
    this.panels.tab = tab;
    m.hidden = false;
    this.mind();
    m.scrollTop = 0;
    this.fit();
  }
  toggleMind() {
    const m = $('#mind');
    if (!this.g.world?.s.creature) return;
    m.hidden = !m.hidden;
    if (!m.hidden) {
      this.mind();
      m.scrollTop = 0;
    }
    this.fit();
  }
  mind() {
    const P = this.panels,
      c = this.g.world.s.creature,
      tabs = `<div class="mindtop"><header><h2>${esc(c.name)}</h2><button class="link" id="mindx">Close</button></header><div class="tabs" role="tablist">${[
        ['learned', 'Learned'],
        ...this.little.tab(),
        ['wardrobe', 'Wardrobe'],
        ['album', 'Scrapbook'],
        ['journal', 'Journal'],
      ]
        .map(
          ([k, n]) =>
            `<button role="tab" data-tab="${k}" aria-selected="${P.tab === k}">${n}${k === 'wardrobe' && this.freshPaint ? ' <i class="new">New</i>' : ''}</button>`,
        )
        .join('')}</div></div>`,
      html =
        tabs +
        (P.tab === 'wardrobe'
          ? P.wardrobe()
          : P.tab === 'journal'
            ? P.journal()
            : P.tab === 'album'
              ? P.album()
              : P.tab === 'little'
                ? this.little.page()
                : this.learned(c));
    if (html === this.mh) return;
    this.mh = html;
    const m = $('#mind');
    m.innerHTML = words(html);
    if (['wardrobe', 'album', 'little'].includes(P.tab)) P.fill(m);
    if (P.tab === 'learned') this.rings.wire(m, c);
    m.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (this.little.kin.press(b)) return;
      if (b.id === 'mindx') {
        m.hidden = true;
        this.fit();
      } else if (b.dataset.tab) {
        P.tab = b.dataset.tab;
        m.scrollTop = 0;
        this.mind();
        this.fit();
      } else if (b.dataset.ring) this.rings.step(Number(b.dataset.ring));
      else if (b.dataset.w && !b.getAttribute('aria-disabled')) {
        wear(this.g.world, b.dataset.w);
        this.mind();
      } else if (b.dataset.p !== undefined) {
        if (b.dataset.p === this.freshPaint) this.freshPaint = null;
        paint(this.g.world, b.dataset.p);
        this.mind();
      } else if (b.dataset.c) {
        const p = c.paint?.p || 'spots';
        paint(this.g.world, p, Number(b.dataset.c));
        this.mind();
      }
    };
  }
  learned(c) {
    const rows = Object.keys(ACTIONS)
      .filter((id) => !ACTIONS[id].quiet)
      .map((id) => [id, opinion(c.mind, id)])
      .filter(([id, o]) => Math.abs(o) > 0.06 || exceptText(c.mind, id))
      .sort((a, b) => b[1] - a[1]);
    const word = (o) =>
      o > 0.7
        ? 'loves it'
        : o > 0.3
          ? 'likes it'
          : o > 0
            ? 'open to it'
            : o > -0.3
              ? 'not sure'
              : o > -0.7
                ? 'avoids it'
                : 'never';
    const known = this.g.world.s.god.skills,
      skills = Object.entries(MIRACLES)
        .filter(([k]) => !SOLO.has(k) && (known[k] || c.mind.skills[k]))
        .map(([k, m]) => {
          const v = c.mind.skills[k] || 0;
          return `<span class="${v >= 1 ? 'known' : ''}">${glyph(m.shape, 26)}${m.name}<em>${v >= 1 ? 'knows it' : v > 0 ? `${Math.round(v * 100)}% learned` : 'not yet'}</em></span>`;
        })
        .join('');
    const rings = this.rings.page(this.g.world.s);
    return `${rings}${rings ? '<h3>What it likes doing</h3>' : ''}${rows.length ? `<ul>${rows.map(([id, o]) => `<li><span>${cap(ACTIONS[id].say)}</span><span class="op"><i style="${o > 0 ? `left:50%;width:${o * 50}%` : `right:50%;width:${-o * 50}%`}" class="${o > 0 ? 'yes' : 'no'}"></i></span><em>${word(o)}</em>${exceptText(c.mind, id)}</li>`).join('')}</ul>` : '<p>Nothing yet. Praise or scold it right after it does something, or let it watch you.</p>'}<h3>Miracles it has picked up by watching</h3><div class="skills">${skills}</div>`;
  }
}
export { esc, glyph };
