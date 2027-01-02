// What you see and press during a tussle, what there is to know about a rival, and the strip of corked shells you own.
import { MIRACLES, belief, needed } from './sim/world.js';
import { CALLS, TELLS, bigMove, call, stopTussle, whyNoTussle, startTussle, strawFoe } from './sim/tussle.js';
import { RIVALS, CAP, rivalHere, claimed, challenge } from './sim/rivals.js';
import { fromShelf, usingWhelk, looseWhelks } from './sim/whelks.js';
import { CORK } from './view/rivalView.js';
import { met } from './pace.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ORDER = Object.keys(CALLS);
// A sign for each: a big button, a head of thistle, and a mitten.
const SIGNS = {
  groat:
    '<circle cx="32" cy="32" r="19" fill="none" stroke="#fff6e4" stroke-width="5"/><g fill="#fff6e4"><circle cx="26" cy="26" r="3.4"/><circle cx="38" cy="26" r="3.4"/><circle cx="26" cy="38" r="3.4"/><circle cx="38" cy="38" r="3.4"/></g>',
  thistle:
    '<g stroke="#fff6e4" stroke-width="3" stroke-linecap="round"><path d="M32 40L10 24M32 40L16 14M32 40L24 9M32 40L32 7M32 40L40 9M32 40L48 14M32 40L54 24"/></g><ellipse cx="32" cy="45" rx="10" ry="12" fill="#fff6e4"/>',
  nobody:
    '<path d="M17 44V24a13 14 0 0 1 26 0v6c3-5 9-6 11-2 2 3-2 10-11 16z" fill="#fff6e4"/><path d="M15 47h30v9H15z" fill="#fff6e4"/>',
};
export const sign = (id, px = 40) =>
  `<svg viewBox="0 0 64 64" width="${px}" height="${px}" aria-hidden="true"><rect width="64" height="64" rx="14" fill="${{ groat: '#8a5a10', thistle: '#7d3aa0', nobody: '#386690' }[id]}"/>${SIGNS[id]}</svg>`;
export const shellArt = (m, px = 34) =>
  `<svg viewBox="0 0 48 48" width="${px}" height="${px}" aria-hidden="true"><path d="M9 40C4 26 12 9 27 7c12-1 18 10 15 21-3 9-13 14-20 10-6-4-5-13 2-15 5-1 9 3 7 7" fill="${CORK[m]}" stroke="#fff6e4" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><rect x="5" y="37" width="11" height="8" rx="2.5" fill="#c08a52" stroke="#6b4522" stroke-width="1.6" transform="rotate(-28 10 41)"/></svg>`;

export const HTML = {
  bar: `<section id="tussle" class="panel" hidden><div class="sides"><div class="corner"><b id="tme"></b><span class="bar puff"><i></i></span></div><button class="link" id="stoptussle">Call it off</button><div class="corner foe"><b id="tit"></b><span class="bar puff"><i></i></span></div></div>
<p id="cue" aria-live="assertive"></p><span class="bar fuse"><i></i></span><div class="calls">${ORDER.map((k, i) => `<button data-call="${k}"><kbd>${i + 1}</kbd><b>${CALLS[k].name}</b><span>${CALLS[k].text}</span></button>`).join('')}</div><label class="nerve">Nerve<span class="bar"><i></i></span></label></section>`,
  top: '<section id="rival" class="panel" hidden><span class="sign"></span><div><header><b></b><button class="link" id="seerival">Show me</button><button class="link" id="aboutrival">What do they want?</button></header><p></p></div></section>',
  shelf: '<div id="shelf" class="panel" hidden role="group" aria-label="Whelks: one miracle each"></div>',
};

export class Bouts {
  constructor(ui, game) {
    this.ui = ui;
    this.g = game;
  }
  get w() {
    return this.g.world;
  }
  hook() {
    $('#tussle .calls').onclick = (e) => {
      const b = e.target.closest('[data-call]');
      if (b) this.call(b.dataset.call);
    };
    $('#stoptussle').onclick = () => stopTussle(this.w);
    $('#aboutrival').onclick = () => this.about();
    $('#seerival').onclick = () => {
      const R = rivalHere(this.w);
      if (R) this.see(R);
    };
    $('#shelf').onclick = (e) => {
      const b = e.target.closest('[data-i]');
      if (b) this.take(+b.dataset.i);
      else if (e.target.closest('[data-find]')) this.find();
    };
  }
  see(R) {
    const C = this.g.controls,
      k = this.w.s.creature?.size || 1;
    C.flyTo(R.x, R.z, 24 + 4 * k);
    C.want.pitch = 0.34;
  }
  // During a tussle, and for a moment after, the number keys are calls and nothing else.
  get busy() {
    return !!this.w.s.tussle || performance.now() - (this.ended ?? -1e9) < 1500;
  }
  // Keys and clicks during a tussle. True if it was dealt with here.
  key(e) {
    const T = this.w.s.tussle,
      n = Number(/^(?:Digit|Numpad)([1-4])$/.exec(e.code)?.[1] || 0);
    if (!T) return !!n && performance.now() - (this.ended ?? -1e9) < 1500; // a late call isn't a miracle
    if (T.st === 'after') return !!n;
    if (n) this.call(ORDER[n - 1]);
    else if (e.code === 'Space') e.preventDefault();
    return true;
  }
  call(id) {
    const T = this.w.s.tussle;
    if (!T || this.g.paused) return;
    if (id === 'special' && T.me.nerve < 100) {
      this.g.sound('no');
      this.hint = 'Good calls fill up its nerve. A big move needs all of it.';
      this.hintT = 2;
      return;
    }
    if (!call(this.w, id)) {
      this.g.sound('no');
      if (T.st !== 'tell') {
        this.hint = 'Wait until you see what’s coming.';
        this.hintT = 1.2;
      }
    }
  }
  // The nearest one lying about.
  find() {
    const c = this.w.s.creature,
      e = looseWhelks(this.w).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0],
      C = this.g.controls;
    if (!e) return;
    C.seeTo(e.x, e.z, 20);
    if (!this.w.canTouch(e.x, e.z))
      this.ui.toast(
        `Out of reach from here. Point beside it and press C, and ${c.name} will bring your power along.`,
        'plain',
        'reply',
      );
  }
  take(i) {
    const w = this.w;
    if (!this.g.playing || this.g.paused || w.s.tussle) return;
    if (usingWhelk(w) && w.hand.whelk === i) {
      w.hand.charge = w.hand.whelk = null;
      return;
    }
    if (w.s.trial) return this.ui.toast('Not during a challenge. That would be cheating.', 'plain', 'reply');
    this.g.controls.setCasting(false);
    const m = w.s.shelf[i];
    if (this.asked) this.ui.unsay(this.asked);
    if (fromShelf(w, i))
      this.ui.toast(
        (this.asked = `${MIRACLES[m].name}, just once. Click anywhere, however far away.`),
        'good',
        'reply',
      );
  }

  // ---- while it's going on -------------------------------------------------------------------------
  hud(dt = 0.15) {
    const w = this.w,
      s = w.s,
      T = s.tussle,
      box = $('#tussle'),
      on = !!T && T.st !== 'after';
    box.hidden = !on;
    document.body.classList.toggle('tussling', on);
    if (on) {
      const c = s.creature,
        F = T.foe;
      this.ui.put('#tme', c.name);
      this.ui.put('#tit', F.name);
      $('#tussle .corner .puff i').style.width = `${(100 * T.me.puff) / T.me.full}%`;
      $('#tussle .foe .puff i').style.width = `${(100 * T.it.puff) / T.it.full}%`;
      $('#tussle .nerve i').style.width = `${T.me.nerve}%`;
      const full = T.me.nerve >= 100;
      for (const b of box.querySelectorAll('[data-call]')) {
        const id = b.dataset.call,
          big = id === 'special';
        b.setAttribute('aria-disabled', T.st !== 'tell' || (big && !full));
        b.classList.toggle('ready', big && full);
        if (big) {
          this.ui.put('[data-call="special"] b', bigMove(c));
          this.ui.put('[data-call="special"] span', full ? 'Ready! Works on anything' : 'Needs a full bar of nerve');
        }
        b.classList.toggle('was', T.st === 'act' && T.last?.call === id);
      }
      $('#tussle .fuse i').style.width = T.st === 'tell' ? `${100 * Math.max(0, 1 - T.t / T.look)}%` : '0%';
      this.hintT = (this.hintT || 0) - dt;
      const L = T.last;
      this.ui.put(
        '[data-call="dodge"] span',
        T.st === 'tell' && (T.fake || T.tell) === 'special' ? 'Get out of the way!' : CALLS.dodge.text,
      );
      this.ui.put(
        '#cue',
        this.hintT > 0
          ? this.hint
          : T.st === 'meet'
            ? `${c.name} and ${F.name} are squaring up.`
            : T.st === 'ready'
              ? 'Watch what it does, then make your call.'
              : T.st === 'tell'
                ? `${F.name} ${TELLS[T.fake || T.tell].say}!`
                : T.st === 'down'
                  ? T.won
                    ? `${F.name} sits down with a bump. ${c.name} wins!`
                    : `${c.name} sits down with a bump. Not this time.`
                  : L
                    ? verdict(c, F, L)
                    : '',
      );
      box.classList.toggle('good', T.st === 'act' && !!L?.best);
      box.classList.toggle('bad', T.st === 'act' && !!L && !L.best && L.hurt > 12);
    }
    const R = rivalHere(w),
      rb = $('#rival');
    rb.hidden = !R || !!s.trial || on || (R.done === 'friend' && s.t - (this.madeUp ?? -99) > 25);
    if (!rb.hidden) {
      const D = RIVALS[R.id],
        v = claimed(w);
      if (this.sid !== R.id) {
        this.sid = R.id;
        $('#rival .sign').innerHTML = sign(R.id, 38);
      }
      this.ui.put('#rival b', D.name);
      const fond = R.fond >= 1 ? ` Friendship ${Math.floor(R.fond)} of 100.` : '';
      this.ui.put(
        '#rival p',
        R.done === 'friend'
          ? 'A friend of yours.'
          : R.done
            ? 'Off home, in something of a hurry.'
            : (v
                ? `${v.name} believes in ${D.name} ${Math.round(v.rival)}, and in you ${Math.round(belief(v))}.`
                : 'Only visiting. There’s nobody left here to win over.') + fond,
      );
    }
    const sh = $('#shelf'),
      list = s.shelf || [],
      ashore = !s.creature || (s.wishes.lesson < 7 && !s.won) ? 0 : looseWhelks(w).length;
    sh.hidden = !(list.length || (ashore && met(s, 'whelks'))) || on || !!s.trial;
    const html =
      list
        .map(
          (m, i) =>
            `<button data-i="${i}" title="${MIRACLES[m].name}, once. No Wonder needed, and it works anywhere" aria-label="Whelk: ${MIRACLES[m].name}">${shellArt(m, 28)}<span>${MIRACLES[m].name}</span></button>`,
        )
        .join('') + (ashore ? '<button class="link" data-find>One on the beach: show me</button>' : '');
    if (html !== this.sh) {
      this.sh = html;
      sh.innerHTML = `<span>Whelks</span>${html}`;
    }
    if (this.asked && !usingWhelk(w)) {
      this.ui.unsay(this.asked);
      this.asked = null;
    }
    const using = usingWhelk(w) ? w.hand.whelk : -1;
    for (const b of sh.querySelectorAll('[data-i]')) b.setAttribute('aria-pressed', +b.dataset.i === using);
  }

  // ---- who's this, then? ----------------------------------------------------------------------------
  about() {
    const w = this.w,
      R = rivalHere(w);
    if (!R || this.g.paused || w.s.trial || w.s.tussle) return;
    const D = RIVALS[R.id],
      v = claimed(w),
      c = w.s.creature,
      no = whyNoTussle(w),
      N = esc(c.name),
      left = 2 - R.wins;
    const s = this.ui.panels.card(
      `<div class="who">${sign(R.id, 92)}<div><h1>${D.name}</h1><p class="lead">“${D.title}.”</p></div></div>
${
  R.done
    ? `<p>${R.done === 'friend' ? `${D.name} is a friend, and helps out around the island now and then.` : `${D.name} is packing up and going home.`}</p>`
    : `<ul class="ways"><li><b>Outdo them.</b> ${v ? `${esc(v.name)} needs ${needed(v)} belief from you, and has ${Math.round(belief(v))}. The more it believes in ${D.name} (${Math.round(v.rival)} now, ${CAP} at most), the more you’ll need. Win it, and ${D.name} tries the next village. Win them all, and ${D.name} gives up.` : w.s.rivals?.[R.id] ? 'Done! Every village here is yours.' : 'Nothing left to win here. They’ve only come to look.'}</li>
<li><b>Out-tussle them.</b> ${N} has to beat ${D.pet} ${left >= 2 ? 'twice' : 'once more'}. Losing costs nothing, and you can always try again.</li><li><b>Make friends.</b> ${D.hint}<span class="small">Friendship ${Math.round(R.fond)} of 100</span><span class="bar friend"><i style="width:${R.fond}%"></i></span></li></ul>`
}
<div class="row"><button class="big" data-a="close">Close</button>${R.done && R.done !== 'friend' ? '' : `<button class="big go" data-a="dare" ${no ? 'aria-disabled="true"' : ''}>${no ? esc(no) : `Tussle with ${D.pet}`}</button>`}</div>`,
      { wide: true },
    );
    s.onclick = (e) => {
      const b = e.target.closest('button'),
        a = b?.dataset.a;
      if (!a || b.getAttribute('aria-disabled') === 'true') return;
      this.ui.panels.close();
      if (a === 'dare') challenge(w);
    };
  }
  practice() {
    const w = this.w,
      no = whyNoTussle(w);
    if (no) {
      this.g.sound('no');
      this.ui.toast(no, 'plain', 'reply');
      return false;
    }
    return !!startTussle(w, strawFoe(w), 'straw');
  }

  // Side on, with both of them in the picture and room for the buttons underneath.
  film(T) {
    const C = this.g.controls,
      k = Math.max(T.foe.size, this.w.s.creature.size * (this.w.s.creature.big || 1)),
      q = C.want;
    if (!this.was) this.was = { x: q.x, z: q.z, dist: q.dist, yaw: q.yaw, pitch: q.pitch };
    C.cancel();
    C.setCasting(false);
    C.chase = null;
    const side = [1.57, 1.15, 2, -1.57, -1.15, -2]
      .map((o) => T.a + o)
      .map((a) => ({
        a,
        d: Math.abs(Math.atan2(Math.sin(a - C.cam.yaw), Math.cos(a - C.cam.yaw))),
        up: this.w.h(T.x + Math.sin(a) * 14, T.z + Math.cos(a) * 14) + this.clutter(T, a),
      }))
      .sort((p, o) => p.up + p.d * 2 - o.up - o.d * 2)[0].a;
    C.flyTo(T.x, T.z, 9 + 6.4 * k);
    q.yaw = side;
    q.pitch = 0.24;
    $('#tussle').classList.toggle('flip', Math.sin(T.a) * Math.cos(side) - Math.cos(T.a) * Math.sin(side) > 0); // names on the sides they're standing on
  }
  // How much stands between the ring and a camera on that side.
  clutter(T, a) {
    const s = this.w.s,
      D = s.spots.door,
      tall = [
        ...s.things.filter((t) => (t.kind === 'tree' && t.size > 0.5) || t.kind === 'boulder'),
        ...s.buildings,
        ...(D ? [D] : []),
        ...s.glyphs,
      ],
      dx = Math.sin(a),
      dz = Math.cos(a);
    let n = 0;
    for (const o of tall) {
      const x = o.x - T.x,
        z = o.z - T.z,
        f = x * dx + z * dz;
      if (f > 5 && f < 34 && Math.abs(x * dz - z * dx) < 5) n += o === D ? 6 : 1.6;
    }
    const S = this.w.isle.spire,
      sx = S.x - T.x,
      sz = S.z - T.z,
      f = sx * dx + sz * dz;
    if (f > 0 && f < 40 && Math.abs(sx * dz - sz * dx) < 8) n += 14;
    return n;
  }
  leave() {
    const C = this.g.controls,
      p = this.was;
    this.was = null;
    if (p) {
      C.want.dist = Math.max(22, Math.min(p.dist, 60));
      C.want.pitch = Math.max(0.45, p.pitch);
    }
  }

  listen(w) {
    this.told = this.madeUp = undefined;
    this.hintT = 0;
    const ui = this.ui,
      H = ui.helpers,
      on = (e, f) =>
        w.on(e, (d) => {
          if (this.g.playing && this.w === w) f(d);
        }),
      me = () => w.s.creature?.name || 'Your creature',
      say = (t, k) => ui.toast(t, k),
      snd = (n, o) => this.g.sound(n, o);
    on('tussle', (e) => {
      const T = w.s.tussle;
      if (e.st === 'start') {
        this.hintT = 0;
        w.hand.charge = w.hand.whelk = null;
        this.film(T);
        snd('call');
        if (e.by === 'kin') say(`${T.foe.name} has wanted to do this for ages.`, 'good');
        H.say(e.by === 'straw' ? 'straw' : 'tussle', {}, undefined, { soon: true, now: true });
      } else if (e.st === 'ready') snd('medal');
      else if (e.st === 'tell') {
        snd(e.trick ? 'giggle' : { rush: 'grunt', swing: 'whoosh', strut: 'cheer', special: 'charge' }[e.tell], {
          as: { species: T.foe.species, size: T.foe.size, creature: T.foe.align },
        });
        if (e.trick) {
          this.hint = 'It was a trick!';
          this.hintT = 0.5;
          H.say('tricked');
        }
      } else if (e.st === 'hit' && e.best) snd('store');
      else if (e.st === 'down') {
        snd(e.won ? 'faithful' : 'sigh');
        if (e.won) w.fx('party', T.x, T.z, { y: w.h(T.x, T.z) + 4 });
      } else if (e.st === 'over') {
        this.ended = performance.now();
        this.leave();
        if (e.by === 'straw') setTimeout(() => ui.home.again(), 1600);
        if (e.won === null) say('Called off. Nobody minds.');
        else if (e.by === 'straw')
          say(
            e.won
              ? `${me()} beat Strawbert, who has been put back together.`
              : `Strawbert won. Strawbert is made of straw. We won’t tell anyone.`,
            e.won ? 'good' : 'plain',
          );
        else if (e.by === 'kin')
          say(
            e.won
              ? `${me()} won. ${e.foe.name} would like it known that it slipped.`
              : `${e.foe.name} beat ${me()}! You’re going to be hearing about this for years.`,
            'good',
          );
        H.say(e.won ? (e.by === 'kin' ? '' : 'wonbout') : e.won === false ? 'lostbout' : '');
      }
    });
    on('rival', (e) => {
      const D = RIVALS[e.id],
        R = w.s.rival,
        C = this.g.controls,
        free = !C.mode && !w.hand.hold && !w.s.trial;
      if (e.st === 'arrive') {
        snd('giant');
        if (free) this.see(R);
        say(
          e.text || (e.done === 'friend' ? `${D.name} has come to visit.` : `${D.name} is here, just looking.`),
          e.done === 'friend' ? 'good' : 'bad',
        );
        H.say(e.done === 'friend' ? 'rivalfriend' : `rival_${e.id}`, {}, undefined, { soon: true });
      } else if (e.st === 'act') {
        say(e.text);
        if (e.n % 3 === 1) H.say(`act_${e.id}`);
      } else if (e.st === 'dare') {
        say(`${D.pet} is stamping its feet. It wants a tussle.`);
        H.say('dare');
      } else if (e.st === 'warmer') {
        snd('hello');
        if (!(w.s.t - (this.told ?? -99) < 3)) {
          this.told = w.s.t;
          say(
            `${D.name} ${e.fond > 66 ? 'is nearly smiling, and it’s a hand' : e.fond > 33 ? 'is starting to like you' : 'didn’t expect that'}. ${Math.round(e.fond)} of 100.`,
            'good',
          );
        }
      } else if (e.st === 'colder') say(`${D.name} didn’t care for that.`, 'bad');
      else if (e.st === 'lost') say(`${D.name} has lost ${e.v} to you, and is trying ${e.next} instead.`, 'good');
      else if (e.st === 'bested') {
        snd('faithful');
        say(e.text, 'good');
      } else if (e.st === 'outdone') say(`${D.name} saw that. One more win, and it’s over.`, 'good');
      else if (e.st === 'smug') {
        say(`${D.name} looks pleased. You can try again whenever you like.`);
      } else if (e.st === 'friend') {
        this.madeUp = w.s.t;
        snd('faithful');
        say(e.text, 'good');
        w.fx('hearts', R.x, R.z, { y: w.h(R.x, R.z) + 6, big: true });
        H.say('madefriend', {}, undefined, { soon: true });
      } else if (e.st === 'beaten') {
        snd('boom');
        say(e.text, 'good');
        H.say('sawoff', {}, undefined, { soon: true });
      }
    });
    on('whelk', (e) => {
      const N = MIRACLES[e.m].name;
      if (e.st === 'ashore') {
        snd('chime');
        if (!met(w.s, 'whelks')) return; // a new game hears about the first one when it's their turn
        say(`Something has washed up on the beach. It has a cork in it.`);
        H.say('whelk', {}, undefined, { soon: true });
      } else if (e.st === 'kept') {
        say(`${N} is on the shelf, for whenever you need it.`, 'good');
        H.say('kept');
      } else if (e.st === 'prize')
        setTimeout(() => {
          if (this.w === w)
            say(`You’ve been given a whelk: ${N}, a miracle corked up in a seashell. It works once.`, 'good');
        }, 1600);
      else if (e.st === 'present') say(`${e.from} has left you a whelk, and is pretending not to have.`, 'good');
      else if (e.st === 'popped' && !w.s.god.skills[e.m])
        say(`So that’s ${N}! There’s a carved stone somewhere that teaches it for good.`, 'good');
    });
  }
}
function verdict(c, F, L) {
  if (L.call === 'special') return `${bigMove(c)}! ${F.name} has no idea what just happened.`;
  if (L.own)
    return L.best ? `${c.name} worked that one out by itself.` : `${c.name} guessed. Make the call yourself next time.`;
  if (L.tricked && !L.best) return `It was a trick! ${F.name} was only pretending. Wait a blink before you call.`;
  if (L.best)
    return {
      rush: `${c.name} steps aside, and ${F.name} thunders past.`,
      swing: `${c.name} doesn’t even wobble.`,
      strut: `Right in the middle of the pose!`,
      special: `Missed! It only singed the grass.`,
    }[L.tell];
  return {
    rush:
      L.call === 'brace'
        ? 'It held, just about. Sidestepping would have been easier.'
        : `${F.name} came in like a barrel. Sidestep that one.`,
    swing: L.call === 'dodge' ? `Swings are wide. ${c.name} stepped right into it.` : 'Ouch. Brace when it swings.',
    strut: `${F.name} got its breath back. Shove it while it shows off!`,
    special: 'That was a big one. Get out of the way of those.',
  }[L.tell];
}
