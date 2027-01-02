// The little one on the screen: its card under your creature's, its page in the Mind panel, the family in the scrapbook, what the
// pointer does to it, and its news. The rules are in sim/little.js and the drawing in view/littleView.js.
import { SPECIES, alignWord } from './sim/brain.js';
import { ISLES } from './sim/isles.js';
import { KinCard, KIN_HTML } from './kin.js';
import { kinBy, guestHere, strokeBig } from './sim/kin.js';
import {
  TRICKS,
  kid,
  kidBody,
  kinHere,
  nest,
  pockets,
  rubNest,
  judgeKid,
  kidTarget,
  greetKid,
  nameKid,
  grown,
  letGo,
  notYet,
  homesLeft,
  favorite,
} from './sim/little.js';
import { dist2, angleTo } from './util.js';
import { roomy } from './pace.js';

const $ = (s, r = document) => r.querySelector(s),
  esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`),
  cap = (s) => s[0].toUpperCase() + s.slice(1),
  list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`),
  kind = (L) => `${alignWord(L.align)} little ${SPECIES[L.species].name.toLowerCase()}`;
const feels = (o) =>
  o > 0.6 ? 'loves it' : o > 0.25 ? 'likes it' : o > 0 ? 'open to it' : o > -0.35 ? 'doesn’t like it' : 'won’t do it';
export const LITTLE_HTML = `<div id="little" hidden><header><b></b><span><button class="link" id="lkfind">Show me</button><button class="link" id="lkmore">About it</button></span></header><p></p>
<div class="row" id="lkjudge"><button id="lkgood">Good!</button><button id="lkbad">Bad!</button></div>
<button class="quiet" id="lkname" hidden>Give it a name</button><button class="quiet" id="lksea" hidden>Out to sea?</button></div>${KIN_HTML}`;

export class LittleCard {
  constructor(ui, game) {
    this.ui = ui;
    this.g = game;
    this.kin = new KinCard(ui, game); // the same, for the grown ones
    this.wait = null; // seconds until it asks what somebody new is called
    this.looking = 0; // until when you're being shown where it is
    this.aside = null; // the hand is keeping out of the way, until then or until it's moved
  }
  get w() {
    return this.g.world;
  }
  get big() {
    return this.w.s.creature?.name || 'your creature';
  }
  hook() {
    this.kin.hook();
    $('#lkgood').onclick = () => this.judge(1);
    $('#lkbad').onclick = () => this.judge(-1);
    $('#lkmore').onclick = () => this.ui.openMind('little');
    $('#lkfind').onclick = () => this.find();
    $('#lkname').onclick = () => this.askName();
    $('#lksea').onclick = () => this.askSea();
  }

  // Where has it got to? You're shown it from the side your creature isn't on.
  find() {
    const w = this.w,
      c = w.s.creature,
      own = pockets(w.s).egg,
      b = own ? c : kidBody(w) || nest(w);
    if (!b || this.g.paused) return;
    this.ui.clearView();
    if (own) return void this.g.controls.closeUp(c, 7 + 3.5 * c.size * (c.big || 1), 6);
    this.watch(b, c ? angleTo(c.x, c.z, b.x, b.z) + 0.5 : this.g.controls.want.yaw, 9 + (b.size || 1) * 2, 6, 0.5);
    this.looking = performance.now() + 6000;
  }
  // What you're being shown, so that your creature can go see-through if it's in the way.
  get shown() {
    const b = performance.now() < this.looking && (kidBody(this.w) || nest(this.w));
    return b ? [b] : this.kin.shown;
  }
  // Is the hand being kept off the thing you're looking at?
  get shy() {
    const a = this.aside,
      m = this.g.controls.mouse;
    if (a && (performance.now() > a.until || Math.hypot(m.x - a.x, m.y - a.y) > 50)) this.aside = null;
    return !!this.aside;
  }

  // ---- the card -------------------------------------------------------------------------------------------
  hud() {
    const w = this.w,
      L = kid(w),
      N = nest(w),
      b = kidBody(w),
      own = pockets(w.s).egg,
      box = $('#little');
    box.hidden = this.kin.hud() || !!w.s.trial || !(L ? b : N?.st === 'egg' || own);
    if (box.hidden) return;
    this.ui.put('#little b', L ? L.name : 'An egg');
    $('#lkmore').hidden = !L;
    this.ui.put('#little p', L ? this.doing(w, L, b) : this.eggSays(w.s.little, own));
    $('#lkjudge').hidden = !L || !kidTarget(w);
    $('#lkname').hidden = !L || !!L.named;
    $('#lksea').hidden = !grown(w);
  }
  eggSays(N, own) {
    const k = N.warm || 0;
    if (own)
      return k > 0.75
        ? `Something is knocking, from the inside. ${this.big} keeps looking down.`
        : `${this.big} is carrying it about, to keep it warm. Stroke ${this.big}, and that warms it too.`;
    return k > 0.75
      ? 'Something is knocking, from the inside.'
      : k > 0.35
        ? 'Warm. It moved. Hold and rub it to help it along.'
        : 'Hold and rub it to help it along.';
  }
  // What it's up to, and who it got it from.
  doing(w, L, b) {
    const t = b.trick,
      n = this.big;
    if (this.felt && performance.now() - this.felt.at < 4200) return this.felt.text;
    if (L.st === 'leave') return 'Off to see the world';
    if (b.held > 0) return `Having a word with ${n}`;
    if (w.s.tussle) return 'Doing all the moves';
    if (b.scare > 0) return `Hiding behind ${n}’s leg`;
    if (t && t.st === 'flop') return 'That didn’t quite go to plan';
    if (t) return t.copy ? `Copying ${n}: ${TRICKS[t.k].doing}` : `${cap(TRICKS[t.k].doing)}. Its own idea`;
    if (b.next) return `Watching ${n} very closely`;
    if (b.anim === 'sleep') return 'Asleep';
    if (b.fall > 0) return 'Fell over its own feet';
    if (b.sea > 0) return 'Looking out to sea';
    const f = kidTarget(w);
    if (f) return `Just now: ${TRICKS[f.k].doing}`;
    return b.anim === 'walk' ? `Running to keep up with ${n}` : `Waiting to see what ${n} does`;
  }
  judge(sign, amount = 1) {
    const w = this.w,
      L = kid(w);
    if (!L) return false;
    const r = judgeKid(w, sign * amount);
    const text = !r
      ? sign > 0
        ? `${L.name} enjoyed that`
        : `${L.name} doesn’t know what it did`
      : r.same
        ? `It knows what you think about ${TRICKS[r.k].say}`
        : r.after < -0.35
          ? `No more ${TRICKS[r.k].say}, then`
          : `Likes ${TRICKS[r.k].say} ${r.good ? 'more' : 'less'} now`;
    this.felt = { text, at: performance.now() };
    this.ui.hud(true);
    return true;
  }

  // ---- the pointer ------------------------------------------------------------------------------------------
  label(hit) {
    const w = this.w,
      L = kid(w);
    if (hit.type === 'nest')
      return hit.e.st === 'egg'
        ? '<b>An egg</b> Hold and rub, back and forth, to warm it'
        : hit.e.st === 'nest'
          ? '<b>Definitely a nest</b>'
          : hit.e.n > 3
            ? '<b>More sticks</b> There’s a hollow in the middle'
            : `<b>${hit.e.n === 1 ? 'A stick' : 'Some sticks'}</b> ${esc(this.big)} put ${hit.e.n === 1 ? 'it' : 'them'} here on purpose${hit.e.n > 1 ? '. You could bring a tree' : ''}`;
    if (hit.type === 'kin' || hit.type === 'left') return this.kin.label(hit);
    if (!L) return '';
    const f = kidTarget(w);
    return `<b>${esc(L.name)}</b> ${f ? `G or a stroke: good. B or a quick flick: bad` : 'Stroke it, or click to say hello'}`;
  }
  // What's sticking out of your creature's coat.
  coat() {
    const { sticks, egg } = pockets(this.w.s),
      n = esc(this.big);
    return egg
      ? `<b>An egg, in ${n}’s coat</b> Stroke ${n}, and it warms up`
      : sticks
        ? `<b>${sticks === 1 ? 'A stick' : `${['', '', 'Two', 'Three', 'Four', 'Five', 'Six'][sticks]} sticks`} in ${n}’s coat</b> ${sticks > 3 ? 'It’s waiting for a quiet moment' : 'It hasn’t said why'}`
        : '';
  }
  // Where the hand hovers when it's over one of them.
  soft(hit) {
    if (hit?.type === 'nest')
      return hit.e.st === 'egg' ? { x: hit.e.x, z: hit.e.z, y: this.w.h(hit.e.x, hit.e.z) + 1.2, r: 1 } : null;
    if (hit?.type !== 'little' && hit?.type !== 'kin') return null;
    const b = hit.e;
    return { x: b.x, z: b.z, y: b.y + (b.lift || 0) + 1.5 * b.size, r: 0.9 * b.size + 0.2 };
  }
  down(hit, C) {
    if (hit?.type === 'nest' && hit.e.st === 'egg') C.mode = 'nest';
    else if (hit?.type === 'little' || hit?.type === 'kin') {
      C.mode = 'little';
      this.touch = { type: hit.type, t: 0, b: hit.e };
    } else {
      if (hit?.type === 'left') C.press.yard = hit.e; // a click, unless it turns into a drag
      return false;
    }
    return true;
  }
  // The egg's in its coat, so what warms one warms the other.
  stroked(dt) {
    const c = this.w.s.creature;
    strokeBig(this.w, dt);
    if (!pockets(this.w.s).egg) return;
    rubNest(this.w, dt * 0.6);
    if (Math.random() < 0.3)
      this.w.fx('spark', c.x + Math.sin(c.ry) * c.size * 0.6, c.z + Math.cos(c.ry) * c.size * 0.6, {
        y: c.y + 1.2 * c.size,
      });
  }
  drag(C, dt) {
    const w = this.w,
      speed = C.mouse.speed,
      h = C.handPos;
    if (C.mode === 'nest') {
      const N = nest(w);
      if (N?.st !== 'egg') C.mode = 'none';
      else if (C.active && speed > 25 && dist2(h.x, h.z, N.x, N.z) < 5) {
        rubNest(w, dt);
        if (Math.random() < 0.35) w.fx('spark', N.x, N.z, { y: h.y });
      }
      return;
    }
    if (C.mode !== 'little' || !C.active) return;
    if (this.touch.type === 'little') w.hand.kid = w.s.t + 0.35; // it holds still for this
    const b = this.touch.type === 'kin' ? this.touch.b : kidBody(w);
    if (!b || C.press.t < 0.35 || speed < 18 || dist2(h.x, h.z, b.x, b.z) > 2.5 + b.size) return;
    b.glad = Math.max(b.glad, 0.6);
    if (this.touch.type === 'kin') this.kin.stroke(b, dt);
    if (Math.random() < 0.15) w.fx('hearts', h.x, h.z, { y: h.y });
    if ((this.touch.t += dt) < 0.85) return;
    this.touch.t = 0;
    if (this.touch.type === 'little') this.judge(1, 0.55);
  }
  up(C, e) {
    const p = C.press,
      net = Math.hypot(e.clientX - p.x, e.clientY - p.y),
      me = this.touch.type === 'little';
    if (p.t < 0.35 && net > 80 && p.far < net * 1.4) {
      if (me) this.judge(-1);
      else this.kin.up(this.touch.b, e.clientX - p.x, e.clientY - p.y, true);
    } else if (p.far < 6 && p.t < 0.26) {
      if (me) greetKid(this.w);
      else this.kin.up(this.touch.b);
    }
  }

  // ---- when you're its size -------------------------------------------------------------------------------------
  // It's nearly always next to the big one, so it comes first. F still gets you a ride.
  meet(m) {
    if (m.ride || m.game || (m.near && m.near.k !== 'ride')) return;
    for (const [b, L] of [
      [kidBody(this.w), kid(this.w)],
      [kinHere(this.w)?.b, kinHere(this.w)?.L],
      [guestHere(this.w)?.b, guestHere(this.w)?.L],
    ])
      if (b && L && dist2(b.x, b.z, m.x, m.z) < 1.6 + b.size) {
        m.near = { k: 'little', name: L.name, L, b, x: b.x, z: b.z };
        return;
      }
  }
  chat({ L, b }) {
    const fond = TRICKS[favorite(L)],
      lines = [
        `It stands very close and measures itself against you. ${L.size > 0.8 ? 'It wins. It’s delighted.' : 'You win. It asks for a rematch.'}`,
        'It gives you a pebble. After a moment it would like the pebble back.',
        `It points at ${this.big}, and then at itself, and waits to see if you’ve understood.`,
        `It wants you to know that it’s very good at ${fond.say}. It isn’t.`,
        L.align < -0.3
          ? 'It growls. You say hello. It forgets that it was growling.'
          : 'It has picked you a flower. Most of the flower is in its mouth.',
        'It has found out that you have knees, and is looking at them.',
      ];
    b.glad = 2.4;
    this.w.fx('hearts', b.x, b.z, { y: b.y + b.size * 2.2 });
    this.g.sound('hello', { x: b.x, z: b.z, as: { species: L.species, size: L.size, creature: L.align } });
    this.talked = ((this.talked ?? -1) + 1) % lines.length;
    return [L.name, lines[this.talked]];
  }

  // Two moments worth getting the view right for. `from` is the side of it you're looking from.
  watch(b, from, dist, secs, pitch) {
    const C = this.g.controls,
      turn = from - C.want.yaw;
    if (!this.g.playing || this.w.s.trial || this.w.s.tussle || this.w.hand.hold || this.w.hand.charge || this.w.small)
      return;
    C.closeUp(b, dist, secs, pitch);
    C.want.yaw += Math.atan2(Math.sin(turn), Math.cos(turn));
  }
  // You helped it out of its egg, so it asks you, once there's a quiet moment. Until then there's a button on its card.
  tick(dt) {
    if (this.wait === null || !this.ui.free || !$('#moment').hidden || !roomy(this.w.s)) return;
    if ((this.wait -= dt) > 0) return;
    this.wait = null;
    if (kid(this.w) && !kid(this.w).named) this.askName();
  }

  // ---- cards that ask something --------------------------------------------------------------------------------
  askName() {
    const L = kid(this.w);
    if (!L) return;
    const s = this.ui.panels.card(
      `<h1>What’s it called?</h1><p class="lead">So far it answers to ${esc(L.name)}. It also answers to sneezing, doors and the word “turnip”.</p><label class="name">Its name (16 letters at most)<input maxlength="16" autocomplete="off" spellcheck="false" placeholder="${esc(L.name)}"></label><button class="big go" data-a="name">That’s the one</button>`,
    );
    const done = () => {
      nameKid(this.w, $('input', s).value);
      this.ui.panels.close();
      this.ui.hud(true);
    };
    s.onclick = (e) => {
      if (e.target.closest('[data-a="name"]')) done();
    };
    s.onkeydown = (e) => {
      if (e.key === 'Enter' && e.target.matches('input')) done();
    };
    $('input', s).focus({ preventScroll: true });
  }
  askSea() {
    const w = this.w,
      L = kid(w);
    if (!grown(w)) return;
    const s = this.ui.panels.card(
      `<h1>${esc(L.name)} keeps looking out to sea</h1><p class="lead">It would like an island to look after. Say yes and it’ll live there for good: it’ll come running whenever you visit, and every day it’ll do the thing it likes best, which is ${TRICKS[favorite(L)].say}. Say not yet, as often as you like, and nothing changes.</p><div class="lkisles">${homesLeft(
        w.s,
      )
        .map((id) => `<button data-isle="${id}">${ISLES[id].name}${id === w.s.isle ? ', right here' : ''}</button>`)
        .join('')}</div><button class="big go" data-a="close">Not yet</button>`,
    );
    s.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.isle) this.sure(b.dataset.isle);
      else {
        notYet(w);
        this.ui.panels.close();
      }
    };
  }

  sure(isle) {
    const w = this.w,
      L = kid(w);
    const s = this.ui.panels.card(
      `<h1>${esc(L.name)} on ${ISLES[isle].name}?</h1><p class="lead">It’ll live there from now on. You can always visit, but it won’t come back to live with you.</p><div class="row"><button class="big go" data-a="yes">Yes, off you go</button><button class="big" data-a="back">Not there</button></div>`,
    );
    s.onclick = (e) => {
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'yes') {
        this.ui.panels.close();
        if (kid(w) === L && grown(w)) letGo(w, isle);
      } else if (a === 'back') this.askSea();
    };
  }

  // ---- its page, and the family ----------------------------------------------------------------------------------
  look(o, size = o.size) {
    return { species: o.species, align: o.align, size, fat: 0.35, str: 0, paint: o.paint, wear: {} };
  }
  // One page for all of them: the little one first, with its pictures, and then whoever has left home.
  tab() {
    return kid(this.w) || this.w.s.little?.kin?.length ? [['little', 'Family']] : [];
  }
  page() {
    const L = kid(this.w),
      kin = this.w.s.little?.kin || [],
      P = this.ui.panels;
    if (!L && !kin.length) return '<p>Nobody here just now.</p>';
    P.looks = [];
    return `${L ? this.about(L) : ''}${this.kin.page()}<p class="soft">Nothing any of them do can hurt anybody, and nothing you tell them changes ${esc(this.big)}.</p>`;
  }
  about(L) {
    const P = this.ui.panels,
      rows = Object.entries(L.like)
        .filter(([, v]) => Math.abs(v) > 0.05)
        .sort((a, b) => b[1] - a[1])
        .map(
          ([k, v]) =>
            `<li><span>${cap(TRICKS[k].say)}</span><span class="op"><i style="${v > 0 ? `left:50%;width:${v * 50}%` : `right:50%;width:${-v * 50}%`}" class="${v > 0 ? 'yes' : 'no'}"></i></span><em>${feels(v)}</em></li>`,
        )
        .join('');
    return `<section class="knone"><div class="lktop">${P.pic(this.look(L, 1), { px: 150, room: 1 }, 130)}<div><h3>${esc(L.name)}</h3><p>${kind(L)}. It copies whatever it sees ${esc(this.big)} do. What it sees a lot, it comes to like, and it listens to you too. It can turn out nothing like ${esc(this.big)}.</p></div></div>${rows ? `<h3>What it has come to like</h3><ul>${rows}</ul>` : '<p>It hasn’t seen enough to have opinions. Give it a minute.</p>'}${
      L.book.length
        ? `<h3>So far</h3><div class="album">${[...L.book]
            .reverse()
            .map(
              (p) =>
                `<figure>${P.pic(this.look({ ...L, ...p }), { px: 150, room: Math.max(1, p.size) }, 150)}<figcaption><b>Day ${Number(p.day)}</b>${esc(p.text)}</figcaption></figure>`,
            )
            .join('')}</div>`
        : ''
    }</section>`;
  }
  // The scrapbook is about your creature, so it only says where to find the rest of them.
  family() {
    return this.tab().length
      ? `<h3>The family</h3><p>${list((this.w.s.little.kin || []).map((K) => esc(K.name)).concat(kid(this.w) ? [esc(kid(this.w).name)] : []))} ${(this.w.s.little.kin?.length || 0) + (kid(this.w) ? 1 : 0) > 1 ? 'have' : 'has'} a page to themselves.</p><button class="link" data-tab="little">See the family</button>`
      : '';
  }

  // ---- news --------------------------------------------------------------------------------------------------------
  listen(w) {
    const ui = this.ui,
      say = (text, tone = 'plain') => this.g.playing && ui.toast(text, tone),
      told = {},
      once = (k) => !told[k] && (told[k] = true);
    this.felt = this.wait = null;
    w.on('little', (e) => {
      if (this.w !== w) return;
      if (this.kin.hear(w, e, say)) return void ui.hud(true);
      const L = w.s.little,
        name = e.name || L?.name || 'It',
        big = this.big;
      if (e.st === 'stick' || e.st === 'down') {
        if (e.n > 1) ui.helpers.say(e.at === 'coat' ? 'coatSticks' : 'sticks');
        if (e.n >= 5) ui.helpers.say('moreSticks');
      } else if (e.st === 'helped') {
        this.g.sound('hello', {
          as: { species: w.s.creature.species, size: w.s.creature.size, creature: w.s.creature.align },
        });
        say(`${big} takes the best bits, and is very pleased with you.`, 'good');
      } else if (e.st === 'tuck') {
        if (once('tuck')) say(`${big} has tucked the egg into its coat, so it can come too.`, 'good');
      } else if (e.st === 'moved' && !e.egg && e.n < 2)
        return; // nobody has mentioned any sticks yet
      else if (e.st === 'moved' && e.closer)
        say(`${big} has started a new pile of sticks, closer to where you both are.`);
      else if (e.st === 'moved')
        say(
          e.isle
            ? `${big} has brought the ${e.egg ? 'egg' : 'sticks'} along.`
            : `${big} has moved the ${e.egg ? 'egg' : 'sticks'} somewhere drier.`,
        );
      else if (e.st === 'egg') {
        this.g.sound('learned');
        say('There’s an egg in the nest. Nobody saw anything.', 'good');
        ui.helpers.drop('coatSticks');
        ui.helpers.say('newEgg');
      } else if (e.st === 'hatch') {
        this.g.sound('learned');
        say(`The egg has opened. ${big} looks very surprised.`, 'good');
        if (e.by === 'you') {
          // Close enough to see its face, for as long as the two of them are busy looking at each other.
          this.wait = 9;
          const c = w.s.creature,
            b = kidBody(w);
          // From the side, with your hand out of the way, so there's one of them at each end of the picture.
          const m = this.g.controls.mouse;
          this.aside = { until: performance.now() + 8000, x: m.x, y: m.y };
          ui.clearView();
          const to = angleTo(b.x, b.z, c.x, c.z),
            k = 0.3 + c.size * 0.3; // a little of the way toward its parent
          this.watch(
            { x: b.x + Math.sin(to) * k, z: b.z + Math.cos(to) * k },
            to + Math.PI * 0.62,
            7 + c.size * 0.8,
            8,
            0.36,
          );
          this.looking = performance.now() + 8000;
        }
        ui.helpers.drop('newEgg');
        ui.helpers.say('hatchling');
      } else if (e.st === 'tried') {
        // The first go at anything is news. After that you'll have to watch it.
        if (e.first)
          say(
            TRICKS[e.k].oops.replaceAll('{k}', name),
            TRICKS[e.k].moral > 0 ? 'good' : TRICKS[e.k].moral < 0 ? 'bad' : 'plain',
          );
        if (e.first) ui.helpers.say('copies');
      } else if (e.st === 'parent') {
        const line = {
          scruff: `${big} has picked ${name} up to have a word.`,
          douse: `${big} is putting ${name}’s fire out.`,
          join: `${big} thinks that was wonderful, and is showing ${name} how to do it louder.`,
          wonder: `${big} is wondering where ${name} gets it from.`,
        }[e.how];
        if (line && once(e.how)) say(line);
      } else if (e.st === 'changed') {
        this.g.sound('learned');
        say(e.text, e.good ? 'good' : 'bad');
      } else if (e.st === 'seaward') ui.helpers.say('seaward');
      else if (e.st === 'wave') {
        // From the beach, looking out to sea after it.
        const b = kidBody(w),
          r = Math.hypot(b.x, b.z) || 1;
        this.watch({ x: b.x + (b.x / r) * 20, z: b.z + (b.z / r) * 20 }, angleTo(b.x, b.z, 0, 0), 38, 12);
      } else if (e.st === 'bye')
        say(
          e.isle === w.s.isle
            ? `${name} is going to live right here.`
            : `${name} is off to ${ISLES[e.isle].name}. You can visit whenever you like.`,
          'good',
        );
      else if (e.st === 'settled') {
        this.g.sound('faithful');
        say(
          `${name} lives on ${ISLES[e.isle].name} now. It has its own place under Family, where you can ask it to visit.`,
          'good',
        );
      }
      if (e.st !== 'judged') ui.hud(true);
    });
  }
}
