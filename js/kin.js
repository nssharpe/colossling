// The grown ones on the screen: the strip that says what one of them is up to, its card with everything you can do together, their
// half of the Family page, and their news. The rules are in sim/kin.js, and the little one's side of all this is in little.js.
import { SPECIES, alignWord } from './sim/brain.js';
import { ISLES } from './sim/isles.js';
import { MIRACLES } from './sim/world.js';
import { TRICKS, favorite, kidTarget } from './sim/little.js';
import {
  SOUVENIR,
  THREE,
  busy,
  callOver,
  endGame,
  favor,
  favors,
  flick,
  guestHere,
  homeOf,
  invite,
  kinBy,
  kinHere,
  leftBehind,
  lessons,
  sendHome,
  sizeOf,
  stageOf,
  startBout,
  startCatch,
  strokeKin,
  tapKin,
  teach,
  visiting,
  wantText,
  whyNoBout,
  whyNoCatch,
  whyNoFavor,
  whyNoLesson,
  whyNoVisit,
  workOf,
} from './sim/kin.js';
import { angleTo, clamp, dist2 } from './util.js';

const $ = (s, r = document) => r.querySelector(s),
  esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`),
  cap = (s) => s[0].toUpperCase() + s.slice(1),
  kind = (K) => `${alignWord(K.align)} ${SPECIES[K.species].name.toLowerCase()}`,
  list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
export const KIN_HTML = `<div id="kin" hidden><header><b></b><span><button class="link" id="knfind">Show me</button><button class="link" id="knmore">Together</button></span></header><p></p><ul class="hints"></ul></div>`;
const hints = (W) =>
  W.hints
    .map(
      (o) =>
        `<li class="${o.side > 0 ? 'good' : o.side < 0 ? 'bad' : ''}">${o.side ? `<b class="unseen">${o.side > 0 ? 'Kind: ' : 'Wicked: '}</b>` : ''}${esc(o.text)}${o.done ? ` <em>${o.done} of ${o.n}</em>` : ''}</li>`,
    )
    .join('');

export class KinCard {
  constructor(ui, game) {
    this.ui = ui;
    this.g = game;
  }
  get w() {
    return this.g.world;
  }
  get big() {
    return this.w.s.creature?.name || 'your creature';
  }
  hook() {
    $('#knfind').onclick = () => this.who && this.find(this.who);
    $('#knmore').onclick = () => this.who && this.open(this.who);
  }
  find(who) {
    const b = who.b;
    if (this.g.paused) return;
    this.ui.clearView();
    this.g.controls.seeTo(b.x, b.z, 13 + b.size * 5);
    this.seen = { b, until: performance.now() + 6000 };
  }
  // Your creature goes see-through if it's standing in the way of that.
  get shown() {
    return this.seen && performance.now() < this.seen.until ? [this.seen.b] : null;
  }

  // ---- the strip under your creature's card --------------------------------------------------------------
  // Whoever's in the middle of something with you, or else whoever's nearest to where you're looking.
  pick() {
    const w = this.w,
      C = this.g.controls,
      all = [kinHere(w), guestHere(w)].filter((o) => o && !o.ring),
      on = all.find(busy);
    if (on || !all.length) return on || null;
    const d = (o) => Math.min(dist2(o.b.x, o.b.z, C.want.x, C.want.z), dist2(o.b.x, o.b.z, w.hand.x, w.hand.z)),
      [o] = all.sort((p, q) => d(p) - d(q));
    return d(o) < 34 + o.b.size * 3 && !kidTarget(w) ? o : null;
  }
  // True if it's on the screen, and then the little one's card waits its turn.
  hud() {
    const w = this.w,
      box = $('#kin'),
      who = (this.who = w.s.trial || w.s.tussle ? null : this.pick());
    box.hidden = !who;
    if (!who) return false;
    const W = !who.guest && !busy(who) && wantText(w, who.L),
      html = W ? hints(W) : '';
    this.ui.put('#kin b', who.L.name);
    this.ui.put('#kin p', W ? W.short : this.doing(who));
    if (html !== this.hh) {
      this.hh = html;
      $('#kin ul').innerHTML = this.ui.said(html);
      $('#kin ul').hidden = !html;
    }
    return true;
  }
  doing(who) {
    const w = this.w,
      { b, L: K } = who,
      q = b.lesson,
      G = b.game;
    if (q)
      return {
        come: `${this.big} is coming to show it how`,
        watch: `Watching ${this.big} very closely`,
        try: `Having a go at ${TRICKS[q.k].say}`,
        after: q.cheered ? 'Delighted' : 'Stroke it, and it’ll have another go',
      }[q.st];
    if (G) {
      const e = w.get(G.id),
        score = G.n ? `${G.n} in a row${K.best > G.n ? `. Best: ${K.best}` : ''}. ` : '';
      return (
        score +
        {
          fetch: 'Off to get the ball',
          hold: 'Got it! Here it comes',
          run: 'Running for it',
          wait:
            w.hand.hold === G.id ? 'Throw it!' : e?.mode === 'fly' ? 'Here it comes' : 'Your turn. Pick up the ball',
        }[G.st]
      );
    }
    if (b.wade) return 'Coming ashore';
    if (b.leave) return 'On its way home';
    if (b.fall > 0) return 'Counting its legs';
    if (b.scare > 0) return 'Hiding';
    if (b.fly) return 'In the air';
    if (b.trick) return `Busy ${TRICKS[b.trick.k].doing}`;
    if (who.guest) return `Visiting from ${ISLES[K.isle].name}. It’s helping, in its own way`;
    if (b.anim === 'sleep') return 'Asleep';
    return `${workOf(K).title}. ${(K.done?.length || 0) >= THREE ? 'It has everything it wants' : 'It looks as if it’s thinking about something'}`;
  }

  // ---- the pointer ----------------------------------------------------------------------------------------
  label(hit) {
    const w = this.w;
    if (hit.type === 'left') {
      if (!hit.e.home) return `<b>${esc(cap(hit.e.name))}</b> ${esc(hit.e.text)}`;
      const K = kinHere(w)?.L;
      return K ? `<b>${esc(K.name)}, ${esc(workOf(K).title)}</b> Lives here, in ${homeOf(w.s, K)}` : '';
    }
    const who = kinBy(w, hit.e);
    if (!who) return '';
    const W = !who.guest && wantText(w, who.L);
    return `<b>${esc(who.L.name)}</b> ${
      busy(who) ? esc(this.doing(who)) : W ? esc(W.short) : 'Click to see what you can do together'
    }`;
  }
  // You clicked on something in its yard.
  read(e) {
    const who = kinHere(this.w);
    if (e.home) return who && this.open(who);
    this.ui.toast(`${cap(e.name)}. ${e.text}`, e.side > 0 ? 'good' : 'bad', 'reply');
  }
  stroke(b, dt) {
    const who = kinBy(this.w, b);
    if (who) strokeKin(this.w, who, dt);
  }
  // G or B with the pointer on one of them: a stroke, or a push away from you.
  judge(b, sign) {
    const w = this.w,
      who = kinBy(w, b),
      a = this.g.controls.cam.yaw;
    if (!who) return;
    if (sign < 0) return void flick(w, who, -Math.sin(a), -Math.cos(a), 0.4);
    strokeKin(w, who, 0.8);
    w.fx('hearts', b.x, b.z, { y: b.y + b.size * 2.4 });
  }
  // Let go of one of them: after a flick, or after a click. sx, sy is how far across the screen.
  up(b, sx, sy, flicked) {
    const w = this.w,
      who = kinBy(w, b);
    if (!who) return;
    if (!flicked) {
      if (!tapKin(w, who)) this.open(who);
      return;
    }
    const a = this.g.controls.cam.yaw,
      net = Math.hypot(sx, sy);
    flick(
      w,
      who,
      Math.cos(a) * sx + Math.sin(a) * sy,
      -Math.sin(a) * sx + Math.cos(a) * sy,
      clamp((net - 80) / (Math.min(innerWidth, innerHeight) * 0.5)),
    );
  }

  // ---- its card ------------------------------------------------------------------------------------------------
  look(K, size = 1) {
    return { species: K.species, align: K.align, size, fat: 0.35, str: 0, paint: K.paint, wear: {} };
  }
  tall(K) {
    const r = sizeOf(this.w.s, K) / (this.w.s.creature?.size || 1),
      n = esc(this.big);
    return `Comes up to ${n}’s ${r < 0.3 ? 'knee' : r < 0.42 ? 'tummy' : r < 0.52 ? 'chest' : 'chin'}`;
  }
  // Everything there is to know about one of them, for its card and for the Family page.
  about(K) {
    const w = this.w,
      s = w.s,
      J = workOf(K),
      n = K.done?.length || 0,
      W = wantText(w, K),
      here = K.isle === s.isle,
      left = leftBehind(w, K);
    return `<p><b>${esc(J.title)}.</b> ${esc(J.text)}</p><p class="soft">${here ? 'Lives here' : `Lives on ${ISLES[K.isle].name}`}, in ${homeOf(s, K)}. ${this.tall(K)}.${stageOf(s, K) < 3 ? ' It’s still growing, and so is the house. Company helps.' : ''}</p>${
      W
        ? `<h3>What it wants, ${n + 1} of ${THREE}</h3><p>${esc(W.want)} ${esc(W.why)}</p>${here ? `<ul class="hints">${hints(W)}</ul>` : '<p class="soft">It’ll tell you more when you’re there.</p>'}`
        : n >= THREE
          ? '<h3>What it wants</h3><p>Nothing. It has had all three, and it’s unbearable about it.</p>'
          : `<h3>What it wants</h3><p>${n ? 'It’ll think of something else soon.' : here ? 'It’s about to tell you. Stay close.' : 'Something, by the look of it. Go and see it, and it’ll tell you.'}</p>`
    }${left.length ? `<p>In its yard: ${esc(list(left.map((o) => o.name)))}.</p>` : ''}${K.got?.length ? `<p>On its shelf: ${esc(list(K.got.map((id) => SOUVENIR[id])))}.</p>` : ''}`;
  }
  open(who) {
    const w = this.w,
      P = this.ui.panels,
      K = who.L,
      R = K.bouts;
    if (this.g.paused || !this.g.playing) return;
    P.looks = [];
    const row = (k, name, why, text) =>
        `<button data-k="${k}"${why ? ' aria-disabled="true"' : ''}><b>${name}</b><span>${esc(why || text)}</span></button>`,
      playing = who.b.game,
      s = P.card(
        `<div class="kntop">${P.pic(this.look(K), { px: 150, room: 1.05 }, 120)}<div><h1>${esc(K.name)}</h1><p class="lead">${kind(K)}${who.guest ? `, visiting from ${ISLES[K.isle].name}` : ''}</p></div></div><div class="knbody"><div class="knabout">${this.about(K)}</div><div class="knacts">${[
          row(
            'call',
            'Call it over',
            who.b.wade || who.b.leave ? `${K.name} is busy.` : null,
            'It comes, and stays by your hand',
          ),
          playing
            ? row('enough', 'That’s enough catch', null, 'Best of today goes down in history')
            : row(
                'catch',
                'Play catch',
                whyNoCatch(w, who),
                K.best ? `${K.best} in a row is the one to beat` : 'You throw the ball, and it throws it back',
              ),
          row(
            'bout',
            'Practice tussle',
            whyNoBout(w, who),
            R
              ? `${this.big} has won ${R[1]}, and ${K.name} has won ${R[0]}. It gets better at it`
              : `With ${this.big}. Nobody’s counting, except ${K.name}`,
          ),
          row('teach', 'Teach it a trick', whyNoLesson(w, who), `Something ${this.big} does and ${K.name} doesn’t`),
          row('favor', 'Ask a favor', whyNoFavor(w, who), 'One a day'),
          who.guest
            ? row(
                'home',
                'Time to go home',
                who.b.leave || who.b.wade ? 'It’s on its way.' : null,
                'With something to remember you by',
              )
            : '',
        ].join('')}</div></div><button class="big go" data-a="close">Close</button>`,
        { cls: 'kin', wide: true },
      );
    P.fill(s);
    s.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.a === 'close') return void P.close();
      if (b.getAttribute('aria-disabled')) return void this.g.sound('no');
      const k = b.dataset.k;
      if (k === 'teach' || k === 'favor') return void this.choose(who, k);
      P.close();
      if (k === 'call') {
        callOver(w, who);
        this.ui.toast(`${K.name} is on its way over.`, 'plain', 'reply');
      } else if (k === 'catch') {
        if (startCatch(w, who)) {
          this.find(who);
          this.ui.toast(
            `${K.name} is getting the ball. When it throws it to you, pick it up and throw it back.`,
            'good',
            'reply',
          );
        }
      } else if (k === 'enough') endGame(w, w.little, who);
      else if (k === 'bout') startBout(w, who);
      else if (k === 'home') sendHome(w);
    };
  }
  // Which trick, or which favor.
  choose(who, what) {
    const w = this.w,
      P = this.ui.panels,
      K = who.L,
      opts =
        what === 'teach'
          ? lessons(w.s, K).map((k) => [k, cap(TRICKS[k].say), ''])
          : favors(w, who).map((k) =>
              k === 'show'
                ? [k, 'Show me something I’ve missed', 'It has looked under everything here. It had the time']
                : [k, 'Find me a whelk', 'They wash up with a miracle inside. It goes straight on your shelf'],
            ),
      s = P.card(
        `<h1>${what === 'teach' ? `What should ${esc(K.name)} learn?` : 'A favor'}</h1><p class="lead">${
          what === 'teach'
            ? `${esc(this.big)} shows it how, and then it has a go. Stroke it after each go, good or bad, and it gets there.`
            : `One a day. ${esc(K.name)} says that’s how you know it’s a favor.`
        }</p><div class="knacts">${opts.map(([k, n, t]) => `<button data-k="${k}"><b>${n}</b>${t ? `<span>${t}</span>` : ''}</button>`).join('')}</div><button class="big" data-a="back">Back</button>`,
        { cls: 'kin' },
      );
    s.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      P.close();
      if (b.dataset.a === 'back') return void this.open(who);
      if (what === 'teach') {
        if (teach(w, who, b.dataset.k)) this.find(who);
        return;
      }
      const r = favor(w, who, b.dataset.k);
      if (r?.what === 'show') {
        this.ui.clearView();
        this.g.controls.seeTo(r.x, r.z, 32);
        this.ui.toast(`Over here! ${K.name} has known about this for ages.`, 'good', 'reply');
      } else if (r) this.ui.toast(`${K.name} has gone to look along the beach.`, 'good', 'reply');
    };
  }

  // ---- their half of the Family page -----------------------------------------------------------------------
  page() {
    const w = this.w,
      s = w.s,
      P = this.ui.panels,
      kin = [...(s.little?.kin || [])].sort((a, b) => (b.isle === s.isle) - (a.isle === s.isle));
    return kin
      .map((K) => {
        const here = K.isle === s.isle,
          G = visiting(s) === K,
          why = here || G ? null : whyNoVisit(w, K.isle);
        return `<section class="knone"><div class="kntop">${P.pic(this.look(K), { px: 150, room: 1.05 }, 110)}<div><h3>${esc(K.name)}</h3><p>${kind(K)}. Mostly ${TRICKS[favorite(K)].say}.</p></div></div>${this.about(K)}<div class="row">${
          here || G
            ? G && !guestHere(w)
              ? '<button data-kin="see" aria-disabled="true">On its way</button>'
              : `<button data-kin="see" data-isle="${K.isle}">Do something together</button>`
            : `<button data-kin="ask" data-isle="${K.isle}"${why ? ' aria-disabled="true"' : ''}>Ask it to visit</button><button data-kin="go" data-isle="${K.isle}">Go and see it</button>`
        }</div>${why ? `<p class="soft">${esc(why)}</p>` : ''}</section>`;
      })
      .join('');
  }
  // And a line on the sea chart.
  isleLine(isle) {
    const K = this.w.s.little?.kin?.find((k) => k.isle === isle);
    return K ? `<li>${esc(K.name)} lives here, in ${homeOf(this.w.s, K)}</li>` : '';
  }
  // A button on that page. True if it was one of these.
  press(b) {
    const k = b.dataset.kin,
      isle = b.dataset.isle,
      w = this.w;
    if (!k) return false;
    if (b.getAttribute('aria-disabled')) this.g.sound('no');
    else if (k === 'ask') {
      if (invite(w, isle)) this.ui.mind();
    } else if (k === 'go') {
      this.ui.closeMind();
      this.ui.panels.chart(isle);
    } else {
      const who = [kinHere(w), guestHere(w)].find((o) => o?.L.isle === isle);
      if (who) {
        this.ui.closeMind();
        this.find(who);
        this.open(who);
      }
    }
    return true;
  }

  // ---- news ----------------------------------------------------------------------------------------------------
  // True if that was one of theirs.
  hear(w, e, say) {
    const g = this.g,
      ui = this.ui,
      n = e.name;
    if (e.st === 'invited') say(`${n} is on its way. It’ll come in by the beach nearest ${this.big}.`, 'good');
    else if (e.st === 'greet') {
      say(e.guest ? `${n} has come to visit!` : `${n} heard you coming!`, 'good');
      if (!e.guest) ui.helpers.say('grownup');
    } else if (e.st === 'guestbye')
      say(
        visiting(w.s)?.align < -0.15
          ? `${n} is going home, before anybody counts anything.`
          : `${n} has to get back. It left something on.`,
      );
    else if (e.st === 'guestgone') say(`${n} has gone home with ${e.got}.`, 'good');
    else if (e.st === 'whelk') {
      g.sound('store');
      say(`${n} found you a whelk with ${MIRACLES[e.m].name} in it. It’s on your shelf.`, 'good');
    } else if (e.st === 'says') say(e.text);
    else if (e.st === 'wants') {
      g.sound('hello');
      say(`${e.want} ${e.why}`, 'good');
      ui.helpers.say('grownwant');
    } else if (e.st === 'wantstep') g.sound('store');
    else if (e.st === 'perch') {
      // The two of them, with the Spire behind, so you can see how tall that is.
      const c = w.s.creature,
        S = w.isle.spire;
      ui.little.watch(c, angleTo(S.x, S.z, c.x, c.z) + 0.35, 14 + c.size * 9, e.secs, 0.3);
    } else if (e.st === 'got') {
      g.sound('faithful');
      say(e.text, e.good ? 'good' : 'bad');
      const K = kinHere(w)?.L;
      if (K) {
        ui.little.watch({ x: e.x, z: e.z }, K.yard[2], 17, 7, 0.42);
        say(`New in its yard: ${e.left}.${e.n >= THREE ? ` That’s all three. ${n} doesn’t want anything else.` : ''}`);
      }
    } else if (e.st === 'caught') {
      if (e.best) say(`${e.n} in a row! That’s ${n}’s best.`, 'good');
      else if (e.face) say(`${n} caught that one with its face.`);
    } else if (e.st === 'dropped') say(`${n} dropped it, after ${e.n}. It says the ball did that.`);
    else if (e.st === 'catchover') {
      if (e.n > 1) say(`That’s enough catch. ${e.n} in a row, and ${n} is telling everybody.`, 'good');
    } else if (e.st === 'taught') {
      g.sound('learned');
      say(`${n} has got it! From now on there’ll be a lot of ${TRICKS[e.k].say}.`, 'good');
    } else return false;
    return true;
  }
}
