// The cellar behind an old door: the three Knots on each island, the Long Ravel that goes down from there, and the box of spare
// ones you can take home. `mode` says which of them you're at: 'door', 'ravel' or 'box'.
import { words } from './words.js';
import { KnotView } from './view/knotView.js';
import { KINDS, KNOTS, newKnot, TOP } from './sim/knots.js';
import { ISLES } from './sim/isles.js';
import { undoKnot, giftName } from './sim/unmade.js';
import {
  FLOORS,
  LANDING,
  HINTS,
  REST,
  PRIZES,
  floorKnots,
  stretch,
  isLanding,
  nextLanding,
  ravelOpen,
  goldCount,
  canVisit,
  useHint,
  wasHelped,
  restHints,
  floorDone,
  doorDone,
  keepPlace,
  replay,
} from './sim/ravel.js';
import { MIRACLES } from './sim/miracles.js';
import { letter } from './util.js';
import { HANDWEAR, earned } from './sim/handwear.js';
import { lookOf } from './sim/play.js';
import { KNOT_NOTES, RAVEL_NOTES, DEEP_NOTES } from './talk.js';

const $ = (s, r = document) => r.querySelector(s),
  IDS = Object.keys(KNOTS),
  ROMAN = ['First', 'Second', 'Third'],
  LEVELS = [
    'Gentle',
    'Fair',
    'Tricky',
    'Hard',
    'Dreadful',
    'Worse',
    'Much worse',
    'Beastly',
    'Unspeakable',
    'Please don’t',
  ];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const HOW = {
  glimmer: 'Click a mirror to turn it.',
  runnel: 'Click a stone to turn it.',
  mobile: 'Click a stone, then a hook, or drag it there.',
  slide: 'Click where to go, or use the arrow keys.',
  bells: 'Point at a bell to see what it’s roped to.',
  shade:
    'Click to add a block, right-click to take one off. Dark squares on the walls still need a shadow. Squares with a cross shouldn’t have one.',
  stitch: 'Drag from peg to peg, or use the arrow keys. Go back to a peg to unpick.',
};
// What's different about this one, in a line each. Only what's really in it.
const has = (d, k) => d.rows.join('').includes(k);
export function rulesOf(d, me) {
  const K = KINDS[d.f],
    n = d.src?.length || 0,
    base =
      n > 2
        ? 'Three springs: fresh, salt and berry. Fill every pool with its own, and never let them mix.'
        : n > 1 || d.k === 3 || (d.f === 'slide' && has(d, '~'))
          ? K.rule2
          : K.rule,
    more = [];
  if (d.f === 'glimmer') {
    if (has(d, 'z')) more.push('Somebody’s asleep. Keep the light off them.');
    if (d.pairs) more.push('Mirrors roped together turn together.');
    if (has(d, 'm')) more.push('The pale flowers only open in moonlight, and the round buds only in lamplight.');
  }
  if (d.f === 'runnel' && d.x) more.push('The blue stones carry two streams that never meet.');
  if (d.f === 'mobile') {
    if (d.hide !== undefined) more.push('The parcel won’t say what it weighs. The arms will.');
    if (d.w.some((v) => v < 0)) more.push('A stone with wings pulls up instead of down.');
    if (d.w.length > K.hooks(d)) more.push('There’s one more stone than you need.');
  }
  if (d.f === 'slide' && has(d, 'O'))
    more.push('Run into a snowball and you stop, but it rolls on. It can’t go in the den.');
  if (d.f === 'bells') {
    if (d.one?.length) more.push('A rope with arrows only pulls the way they point.');
    if (d.back?.length) more.push('A blue one sets the far bell back a mood.');
    if (d.mute?.length) more.push(`Nobody can ring a bell in a woolly cover. Others can still move it.`);
  }
  if (d.f === 'shade') {
    if (d.apart) more.push('No two towers side by side.');
    if (d.posts?.length) more.push('The stone towers were here first, and they’re staying.');
  }
  if (d.f === 'stitch') {
    if (has(d, '1')) more.push('In at one buttonhole is out at its twin.');
    if (has(d, '+')) more.push('Go straight past a square peg, and never turn at one.');
  }
  const say = (t) => t.replaceAll('{n}', me);
  return [say(base), ...more.map(say)];
}
const NOISE = {
  glimmer: 'tick',
  runnel: 'plink',
  mobile: 'grab',
  slide: 'whoosh',
  bells: 'bell',
  shade: 'thud',
  stitch: 'tick',
};
export const knotsOn = (isle) => IDS.filter((id) => KNOTS[id].isle === isle);
export const KNOT_HTML = `<div id="knot" hidden><section class="panel" aria-live="polite"></section></div>`;

export class KnotRoom {
  constructor(ui, game) {
    this.ui = ui;
    this.g = game;
    this.view = null;
    this.on = false;
    this.mouse = { x: innerWidth / 2, y: innerHeight / 2 };
    this.inside = false;
    this.kept = {};
    this.mode = 'door';
    addEventListener('pointermove', (e) => this.point(e));
    addEventListener('pointerup', (e) => this.drop(e));
  }
  point(e) {
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
    if (!this.on) return;
    this.inside = e.target.id === 'knot';
    if (this.drag && this.def.f === 'stitch') {
      const u = this.view.pick(e.clientX, e.clientY);
      if (u && u.k !== this.s.p.at(-1)) this.move(u.k, true);
    }
  }
  hook() {
    const el = $('#knot');
    el.oncontextmenu = (e) => e.preventDefault();
    el.onpointerdown = (e) => {
      this.point(e);
      if (e.target === el) {
        const u = this.view.pick(e.clientX, e.clientY);
        this.view.press = 0.16;
        if (u) this.tap(u, e.button === 2);
        this.drag = e.button === 0;
        this.from = { x: e.clientX, y: e.clientY };
      }
    };
    el.onclick = (e) => {
      const b = e.target.closest('[data-k]');
      if (b) this.act(b.dataset.k, b.dataset.v);
    };
  }
  // A stone can be dragged to its hook as well as clicked there.
  drop(e) {
    const was = this.drag,
      f = this.from;
    this.drag = false;
    if (
      !was ||
      !f ||
      !this.on ||
      this.def.f !== 'mobile' ||
      !(this.view.stage.held >= 0) ||
      Math.hypot(e.clientX - f.x, e.clientY - f.y) < 18
    )
      return;
    const u = this.view.pick(e.clientX, e.clientY);
    if (u) this.tap(u);
    else this.view.stage.held = -1;
  }
  get open() {
    const s = this.g.world?.s;
    return !!s?.creature && !!s.spots.door?.open && knotsOn(s.isle).length > 0;
  }
  // Made ready while the island settles in, if there's an open door on it.
  prepare() {
    clearTimeout(this.soon);
    if (!this.open) return;
    this.soon = setTimeout(() => {
      if (this.on || !this.g.playing || this.g.sailing || !this.open) return;
      this.build();
      this.pick(this.first(), true);
      this.view.update(0.016, this.mouse, null, 0);
      this.g.renderer.compileAsync(this.view.scene, this.view.camera).catch(() => {});
    }, 8000);
  }
  build() {
    if (!this.view) {
      this.view = new KnotView();
      this.view.resize(innerWidth, innerHeight, 0, 0);
    }
  }
  // The one you were in the middle of, or else the first that's still tied.
  first() {
    const s = this.g.world.s,
      L = knotsOn(s.isle),
      k = s.ravel.left?.key;
    return L.includes(k) ? k : L.find((id) => !s.knots[id]) || L[0];
  }
  // Where the rope takes you: the Knot you were in the middle of down there, or else the next floor nobody's undone.
  next() {
    const R = this.g.world.s.ravel,
      k = R.left?.key,
      n = parseInt(k, 10);
    return n && canVisit(this.g.world.s, n) ? { key: k, f: n } : { key: R.n + 1, f: R.n + 1 };
  }

  get box() {
    return this.mode === 'box';
  }
  get deep() {
    return this.mode === 'ravel';
  }
  // mode: 'door' is the one on this island, 'box' the spare ones at home, and 'ravel' goes straight down the rope.
  enter(mode = 'door') {
    const g = this.g,
      s = g.world.s;
    if (this.on || !g.playing || g.paused || g.sailing || s.tussle) return;
    if (s.trial) return this.ui.toast('Finish the challenge first, or give up on it.', 'plain', 'reply');
    if (mode === 'door' && !this.open) return;
    g.controls.cancel();
    g.controls.setCasting(false);
    g.world.hand.charge = g.world.hand.whelk = null;
    this.ui.closeMind();
    g.sound('door');
    g.paused = this.on = true;
    this.from0 = this.mode = mode;
    document.body.classList.add('knotting');
    this.build();
    const el = $('#knot');
    el.hidden = false;
    el.classList.remove('in');
    void el.offsetWidth;
    el.classList.add('in');
    this.inside = true;
    this.go(mode);
    $('#knot [data-k="out"]')?.focus({ preventScroll: true });
  }
  go(mode) {
    const s = this.g.world.s;
    clearTimeout(this.tying);
    this.mode = mode;
    if (mode === 'box') this.spare(this.last?.[0] || 'glimmer', this.last?.[1] || 0);
    else if (mode === 'ravel') this.floor(this.unseen(true) || this.next().key);
    else this.pick(this.unseen(false) || this.first());
  }
  // One that came undone just as somebody left, before it could say what it gave.
  unseen(deep) {
    return Object.keys(this.kept).find(
      (k) => this.kept[k].done && !this.kept[k].seen && (deep ? !KNOTS[k] : KNOTS[k]?.isle === this.g.world.s.isle),
    );
  }
  leave(then) {
    if (!this.on) return;
    this.on = false;
    document.body.classList.remove('knotting');
    $('#knot').hidden = true;
    this.g.paused = false;
    this.g.sound('door');
    this.g.save();
    Object.assign(this.g.controls.mouse, {
      x: this.mouse.x,
      y: this.mouse.y,
      px: this.mouse.x,
      py: this.mouse.y,
      inside: true,
    });
    const home = this.from0 === 'box';
    this.mode = 'door';
    if (then) then();
    else if (home) this.ui.home.enter();
    else if (this.news) {
      this.news = false;
      this.ui.helpers.say('unmade');
    } else if (this.rope) {
      this.rope = false;
      this.ui.helpers.say('ravel');
    }
  }
  reset() {
    this.on = false;
    this.mode = this.from0 = 'door';
    this.kept = {};
    this.news = this.rope = false;
    clearTimeout(this.soon);
    clearTimeout(this.tying);
    document.body.classList.remove('knotting');
    $('#knot').hidden = true;
  }

  // ---- choosing one ------------------------------------------------------------------------------------------------------
  pick(id, quiet) {
    this.id = id;
    this.at = null;
    this.begin(KNOTS[id].def, (this.kept[id] ||= this.back(id, KNOTS[id].def)), quiet);
  }
  // A floor of the Ravel, or one of the two Knots on it ('12b').
  floor(f) {
    const s = this.g.world.s,
      key = typeof f === 'string' ? f : null,
      n = key ? parseInt(key, 10) : Math.min(f, s.ravel.n + 1),
      two = floorKnots(n),
      K = two.find((k) => k.key === key) || two.find((k) => this.kept[k.key]?.n && !this.kept[k.key].done) || two[0];
    s.ravel.at = n;
    this.id = K.key;
    this.at = K;
    this.begin(K.def, (this.kept[K.key] ||= this.back(K.key, K.def)));
  }
  // The one you were in the middle of when the game was last put away picks up where it was.
  back(key, d) {
    const L = this.g.world.s.ravel.left,
      r = L?.key === key && replay(d, L.m);
    return r && r.moves.length ? { s: r.s, past: [], moves: r.moves, n: r.moves.length, done: false } : this.blank(d);
  }
  // The hard ones take a second to make, so it says so first.
  spare(kind, lv, seed) {
    clearTimeout(this.tying);
    const p = $('#knot section');
    if (lv < 3 || lv > 4 || !this.run || !p) return this.tie(kind, lv, seed);
    this.last = [kind, lv];
    p.innerHTML = '<h1>The box of tangles</h1><p class="soft">Tying a good one…</p>';
    this.run = { ...this.run, done: true };
    this.tying = setTimeout(() => {
      if (this.on && this.box) this.tie(kind, lv, seed);
    }, 60);
  }
  tie(kind, lv, seed = Math.floor(Math.random() * 1e6)) {
    let d = null;
    lv = Math.min(lv, this.most());
    for (let i = 0; i < 6 && !d; i++) d = newKnot(kind, lv, seed + i);
    this.last = [kind, lv];
    this.id = this.at = null;
    this.begin(d, this.blank(d));
  }
  // How hard the spare ones go: up to what you've met on the way down.
  most() {
    const s = this.g.world.s;
    let m = 5;
    if (ravelOpen(s))
      for (let f = 1; f <= Math.min(FLOORS, s.ravel.n + 1); f++) for (const k of floorKnots(f)) m = Math.max(m, k.lv);
    return m;
  }
  blank(d) {
    return { s: KINDS[d.f].start(d), past: [], moves: [], n: 0, done: false };
  }
  begin(d, run, quiet) {
    this.def = d;
    this.run = run;
    this.stuck = '';
    this.view.show(
      this.box ? 'home' : this.g.world.s.isle,
      d,
      run.s,
      this.g.world.s.creature,
      this.deep ? this.at.f : 0,
    );
    this.view.stage.onBerry = () => this.g.sound('gulp');
    this.view.stage.onBump = () => this.g.sound('thud');
    this.view.stage.onStop = () => {
      if (this.run.done) this.won();
      else this.g.sound('thud');
    };
    if (!quiet) {
      this.draw();
      this.size();
    }
  }
  get s() {
    return this.run.s;
  }
  // How it came undone and what it gave. Each one keeps its own, so going back to it says the same again.
  get end() {
    return this.run.end || {};
  }

  // ---- playing it --------------------------------------------------------------------------------------------------------
  tap(u, right) {
    if (this.run.done || this.view.stage.busy) return;
    const m = this.view.tap(u.k, right);
    if (m !== null && m !== undefined) this.move(m);
    else this.g.sound('grab');
  }
  move(m, quiet) {
    const K = KINDS[this.def.f],
      was = JSON.stringify(this.s),
      no = () => {
        if (quiet) return;
        this.g.sound('nope');
        this.stuck =
          {
            glimmer: 'That one is fixed in place.',
            shade: 'Nothing can stand there.',
            bells: this.def.mute?.includes(m) ? 'That one’s covered up. Only the others can move it.' : '',
            stitch: this.def.rows?.join('')[this.s.p?.at(-1)] === '+' ? 'Straight past a square peg. No turning.' : '',
          }[this.def.f] || '';
        this.status();
      };
    if (this.run.done || this.view.stage.busy) return;
    if (!K.can(this.def, this.s, m)) return no();
    const out = K.play(this.def, this.s, m);
    if (!out) return no();
    this.run.past.push(was);
    if (this.run.past.length > 400) this.run.past.shift();
    this.run.moves.push(m);
    this.run.n++;
    if (!this.box) keepPlace(this.g.world.s, this.id, this.run.moves);
    this.stuck = '';
    this.g.sound(NOISE[this.def.f]);
    this.run.done = K.done(this.def, this.s);
    if (this.run.done) this.credit();
    this.view.sync(this.s, false, Array.isArray(out) ? out : null);
    if (this.run.done && !this.view.stage.busy) this.won();
    else this.status();
  }
  undo() {
    if (this.run.done || this.view.stage.busy) return;
    if (!this.run.past.length && this.run.moves.length) {
      const m = this.run.moves.slice(0, -1),
        q = replay(this.def, m);
      Object.assign(this.run, { s: q.s, moves: q.moves, n: q.moves.length });
      keepPlace(this.g.world.s, this.id, q.moves);
      this.stuck = '';
      this.view.sync(this.s, true);
      this.g.sound('tick');
      return this.status();
    }
    if (!this.run.past.length) return;
    this.run.s = JSON.parse(this.run.past.pop());
    this.run.moves.pop();
    this.run.n = Math.max(0, this.run.n - 1);
    if (!this.box) keepPlace(this.g.world.s, this.id, this.run.moves);
    this.stuck = '';
    this.view.sync(this.s, this.def.f === 'slide');
    this.g.sound('tick');
    this.status();
  }
  again() {
    const r = this.blank(this.def);
    if (this.id) {
      this.kept[this.id] = r;
      keepPlace(this.g.world.s, this.id, []);
    }
    this.begin(this.def, r);
    this.g.sound('whoosh');
  }
  // The next thing to do, pointed at but not done for you. Each one costs a hint, except in the box of tangles.
  hint() {
    if (this.run.done || this.view.stage.busy) return;
    const s = this.g.world.s,
      a = KINDS[this.def.f].solve(this.def, this.s),
      no = (t) => {
        this.stuck = t;
        this.g.sound('nope');
        this.status();
      };
    if (a === false)
      return no('It’s too tangled to see from here. Step back a few moves and ask again. That didn’t cost a hint.');
    if (!a?.length)
      return no(
        `It can’t be finished from here. Step back a few moves, or reset it.${this.box ? '' : ' That didn’t cost a hint.'}`,
      );
    if (!this.box && !useHint(s, this.id, this.run, JSON.stringify(this.s)))
      return no(`No hints left. One comes back in ${this.wait()}.${this.deep ? ' Or try the other rope.' : ''}`);
    this.run.helped = true;
    this.view.stage.held = -1;
    this.view.hint(a[0]);
    this.g.sound('ding');
    this.stuck =
      this.def.f === 'shade'
        ? a[0][1] > 0
          ? 'Put a block under the arrow.'
          : 'Take a block off under the arrow.'
        : this.def.f === 'mobile'
          ? a[0][1] < 0
            ? 'Put the marked stone back on the shelf.'
            : 'Hang the marked stone on the marked hook.'
          : this.def.f === 'slide'
            ? 'Go the way the arrow shows.'
            : this.def.f === 'stitch'
              ? this.s.p.includes(a[0])
                ? 'Go back to the marked peg.'
                : 'The marked peg is next.'
              : this.def.f === 'bells'
                ? 'Ring the marked bell.'
                : 'Turn the marked one.';
    this.hints();
    this.status();
  }
  wait() {
    const t = REST - this.g.world.s.ravel.wait,
      m = Math.ceil(t / 60);
    return m > 1 ? `${m} minutes` : 'a minute';
  }
  won() {
    this.view.party();
    this.g.sound('solved');
    this.draw();
  }
  // It counts from the moment it's done, even if somebody leaves while the creature is still sliding.
  credit() {
    const g = this.g,
      w = g.world,
      s = w.s,
      clean = !wasHelped(s, this.id),
      had = earned(s),
      rope = ravelOpen(s),
      E = (this.run.end = {});
    this.run.helped = !this.box && !clean ? true : this.run.helped;
    if (this.box) s.tangle++;
    else if (this.deep) {
      const G = floorDone(w, this.at.f, clean, this.id);
      Object.assign(E, { got: G, fresh: G.fresh, gold: G.gold });
    } else {
      const r = undoKnot(w, this.id, this.run.n);
      Object.assign(E, { fresh: r.fresh, gold: doorDone(s, this.id, clean, r.fresh), opened: r.opened });
      if (r.opened) this.news = true;
      if (!rope && ravelOpen(s)) E.newRope = this.rope = true;
    }
    E.threads = goldCount(s);
    E.earned = earned(s).filter((id) => !had.includes(id));
    g.save();
  }
  act(k, v) {
    if (this.run.done && this.view.stage.busy && k !== 'out') return; // it's about to say what it gave you
    if (k === 'out') this.leave();
    else if (k === 'pick') this.pick(v);
    else if (k === 'undo') this.undo();
    else if (k === 'again') this.again();
    else if (k === 'hint') this.hint();
    else if (k === 'kind') this.spare(v, this.last[1]);
    else if (k === 'level') this.spare(this.last[0], +v);
    else if (k === 'more') this.spare(...this.last);
    else if (k === 'down') {
      this.rope = false;
      this.go('ravel');
      this.g.sound('door');
    } else if (k === 'up') {
      this.go(this.from0 === 'box' ? 'box' : this.open ? 'door' : 'box');
      this.g.sound('door');
    } else if (k === 'floor') {
      this.floor(+v);
      this.g.sound('whoosh');
    } else if (k === 'rope') this.floor(v);
    else if (k === 'take') {
      this.view.stage.take = !this.view.stage.take;
      this.draw();
    } else if (k === 'sail')
      this.leave(() => {
        this.news = false;
        this.ui.panels.chart();
      });
  }
  key(e) {
    if (!this.on) return false;
    const dir = { ArrowRight: 0, KeyD: 0, ArrowDown: 1, KeyS: 1, ArrowLeft: 2, KeyA: 2, ArrowUp: 3, KeyW: 3 }[e.code];
    if (e.code === 'Escape') {
      if (this.view.stage.held >= 0) this.view.stage.held = -1;
      else this.leave();
    } else if (letter(e) === 'z' || e.code === 'Backspace') this.undo();
    else if (dir !== undefined && this.def.f === 'slide') {
      e.preventDefault();
      this.move(dir);
    } else if (dir !== undefined && this.def.f === 'stitch') {
      e.preventDefault();
      const p = this.s.p,
        at = p.at(-1),
        w = this.def.w,
        to = at + [1, w, -1, -w][dir],
        n = p.indexOf(to);
      if ((dir === 0 && to % w === 0) || (dir === 2 && at % w === 0) || (n >= 0 && n < p.length - 2))
        this.g.sound('nope');
      else this.move(to);
    }
    return true;
  }

  // ---- the panel -----------------------------------------------------------------------------------------------------------
  draw() {
    const s = this.g.world.s,
      R = s.ravel,
      me = esc(s.creature.name),
      K = KINDS[this.def.f],
      el = $('#knot section'),
      rules = rulesOf(this.def, me),
      L = this.mode === 'door' ? knotsOn(s.isle) : [],
      all = Object.keys(s.knots).length,
      k = this.mode === 'door' && KNOTS[this.id],
      done = this.run.done,
      go = (a, b, t, big = true) =>
        `<button class="${big ? 'big go' : ''}" data-k="${a}" ${b === null ? '' : `data-v="${b}"`}>${t}</button>`,
      state = (key, und) => (this.kept[key]?.n && !this.kept[key].done ? 'Started' : und);
    let top,
      B,
      foot = '';
    if (this.box) {
      top = `<h1>The box of tangles</h1><p class="soft">Spare Knots, as many as you like, and as many hints. Nobody’s counting.<br>Undone so far: ${s.tangle || 0}.</p><div class="kinds">${Object.entries(
        KINDS,
      )
        .map(([id, q]) => `<button data-k="kind" data-v="${id}" aria-pressed="${id === this.def.f}">${q.name}</button>`)
        .join('')}</div><div class="kinds">${LEVELS.slice(0, this.most() + 1)
        .map((t, i) => `<button data-k="level" data-v="${i}" aria-pressed="${i === this.last[1]}">${t}</button>`)
        .join(
          '',
        )}</div>${this.most() < TOP ? `<p class="soft">${ravelOpen(s) ? 'Harder ones turn up here as you go down the Ravel.' : 'Harder ones turn up once you’ve undone all three on an island.'}</p>` : ''}`;
      B = done ? go('more', null, 'Another one') + go('again', null, 'Do it again', false) : '';
      if (ravelOpen(s)) foot = go('down', null, `The Long Ravel, floor ${this.next().f}`, false);
    } else if (this.deep) {
      const f = this.at.f,
        two = floorKnots(f),
        first = Math.floor((f - 1) / LANDING) * LANDING + 1,
        next = nextLanding(R.n),
        P = PRIZES[next];
      const gift = P
        ? `${this.face(P, 54)}<p><b>Floor ${next}: ${P.name}</b><span>${P.what}</span></p>`
        : `<p><b>Floor ${next}</b><span>${next === 40 && !HANDWEAR.candle.got(s) ? 'A candle hat, for your own hand.' : 'Two whelks, each with a miracle in it, and more room for Wonder.'}</span></p>`;
      top = `<div><p class="soft over">The Long Ravel</p><h1>Floor ${f}<small>${stretch(f)}</small></h1></div>${R.n ? '' : '<p class="soft">All the Knots are tied to one rope, and it goes down. There are two on every floor. Undo either one to go lower.</p>'}<div class="steps"><button data-k="floor" data-v="${f - 1}" ${f > 1 ? '' : 'disabled'} aria-label="Up a floor">↑</button>${[
        0, 1, 2, 3,
      ]
        .map((i) => {
          const q = first + i,
            was = q <= R.n,
            au = R.gold.includes(q);
          return `<button data-k="floor" data-v="${q}" ${canVisit(s, q) ? '' : 'disabled'} aria-pressed="${q === f}" class="${was ? 'was' : ''} ${au ? 'au' : ''}" aria-label="Floor ${q}${au ? ', undone without a hint' : was ? ', undone' : ''}">${q}<i>${au ? 'gold' : was ? 'done' : isLanding(q) ? 'landing' : '&nbsp;'}</i></button>`;
        })
        .join(
          '',
        )}<button data-k="floor" data-v="${f + 1}" ${canVisit(s, f + 1) ? '' : 'disabled'} aria-label="Down a floor">↓</button></div>
${done ? '' : `<div class="prize">${gift}</div>`}<div class="tabs two">${two.map((q, i) => `<button data-k="rope" data-v="${q.key}" aria-pressed="${q.key === this.id}"><b>${KINDS[q.kind].name}</b><span>${state(q.key, `${i ? 'Right' : 'Left'} rope`)}</span></button>`).join('')}</div>`;
      B = done
        ? `${f <= R.n ? go('floor', f + 1, `Down to floor ${f + 1}`) : ''}${go('again', null, 'Do it again', false)}`
        : '';
      foot = `<div class="row">${go('up', null, this.from0 === 'box' || !this.open ? 'Box of tangles' : 'Up to the door', false)}${this.exit()}</div>`;
    } else {
      const next = L.find((id) => !s.knots[id]),
        tied = all && L.every((id) => s.knots[id]) && !L.some((id) => s.knots[id].gold) && !done;
      top = `<h1>Under the old door</h1>${all ? '' : '<p class="soft">Somebody once tidied a whole island away, and tied it up in Knots so it would stay tidy. Undo one, and a piece of it comes back.</p>'}${tied ? '<p class="soft">Somebody has been down here and tied these again, tighter. What they gave you is still yours.</p>' : ''}<div class="tabs">${L.map((id, i) => `<button data-k="pick" data-v="${id}" aria-pressed="${id === this.id}"><b>${ROMAN[i]}</b><span>${state(id, s.knots[id] ? (s.knots[id].gold ? 'Gold thread' : 'Undone') : 'Tied up')}</span></button>`).join('')}</div>`;
      B = done
        ? `${this.end.opened ? go('sail', null, 'See the sea chart') : this.end.newRope ? go('down', null, 'Follow the rope down') : next ? go('pick', next, 'Next Knot') : ravelOpen(s) ? go('down', null, 'Down the Long Ravel') : ''}${go('again', null, 'Do it again', false)}`
        : '';
      foot = `${!done && ravelOpen(s) ? go('down', null, `Down the Long Ravel, floor ${this.next().f}`, false) : ''}<p class="soft total">${all} of ${IDS.length} Knots undone, over ${Object.keys(ISLES).length} islands.${ravelOpen(s) ? '' : ' Undo all three here, and see where the rope goes.'}</p>`;
    }
    if (!done)
      B = `<button data-k="hint"></button><button data-k="undo">Step back <kbd>Z</kbd></button><button data-k="again">Reset</button>${this.def.f === 'shade' ? `<button data-k="take" aria-pressed="${!!this.view.stage.take}">Take off</button>` : ''}`;
    el.innerHTML = `${top}<div class="one"><h2>${k ? k.name : `${K.name}${this.deep ? `<small>${LEVELS[this.at.lv]}</small>` : ''}`}</h2>${done ? '' : rules.length > 1 ? `<ul>${rules.map((t) => `<li>${t}</li>`).join('')}</ul>` : `<p>${rules[0]}</p>`}${done || (this.deep && this.at.f > 8 && this.def.f !== 'shade') ? '' : `<p class="soft">${words(HOW[this.def.f])}</p>`}</div>${done ? this.ending(k) : ''}<div class="row ${done ? 'end' : ''}">${B}</div>${done ? '' : `<p class="status" aria-live="polite"></p>${this.box ? '' : '<p class="soft rule"></p>'}`}${foot}${this.deep ? '' : this.exit()}`;
    if (done) this.run.seen = true;
    if (!done) {
      this.hints();
      this.status();
    } else if (innerWidth > 820) el.scrollTop = 0;
  }
  exit() {
    return `<button class="out" data-k="out">${this.from0 === 'box' ? 'Back home' : 'Back outside'} <kbd>Esc</kbd></button>`;
  }
  // A picture of a prize: the creature wearing it, or the thing itself.
  face(P, px) {
    const c = this.g.world.s.creature,
      look = { ...lookOf(c), size: 1, str: 0.1 };
    return `<img alt="" width="${px}" height="${px}" src="${this.g.picture(P.deco ? { deco: P.deco } : P.finery ? { ...look, wear: { ...look.wear, [P.finery === 'firstknot' ? 'back' : 'neck']: P.finery } } : { ...look, wear: {}, paint: { p: P.paint, c: look.paint?.c ?? 1 } }, { px: px * 2, turn: P.finery === 'firstknot' ? 2.5 : undefined })}">`;
  }
  // What comes after: how it went, what it gave, and the note that was tied in with it.
  ending(k) {
    const n = this.run.n,
      E = this.end,
      G = E.got,
      f = this.at?.f,
      P = G?.prize,
      note = k ? KNOT_NOTES[this.id] : f ? RAVEL_NOTES[f - 1] || DEEP_NOTES[f % DEEP_NOTES.length] : '',
      get = [];
    if (k && E.fresh) get.push(giftName(k.gift));
    if (G?.fresh) {
      get.push(`room for ${G.room} more Wonder, for good`);
      for (const m of G.shells) get.push(`a whelk with ${MIRACLES[m].name} in it`);
    }
    return words(
      `<div class="undone"><h2>${E.fresh || this.box ? 'It’s come undone!' : 'Undone again!'}</h2>${P ? `<div class="prize won">${this.face(P, 120)}<p><b>${P.name}</b><span>${P.text}</span><span>${P.deco ? 'You can put one on the island you’re shaping.' : P.paint ? 'It’s with the paints, under More, then Wardrobe.' : `It’s under More, then Wardrobe.${f === FLOORS ? ' There’s one on the shelf in the Spire, too.' : ''}`}</span></p></div>` : ''}<p>${n} move${n === 1 ? '' : 's'}${this.run.helped ? ', with a little help' : ''}.${E.gold ? ` No hints, so it left you a <b class="au">gold thread</b>. That’s ${E.threads}.` : this.run.helped && !this.box ? ' Do it again without a hint and it’ll leave you a gold thread.' : ''}</p>${get.length ? `<p><b>You got:</b> ${get.join(', ').replace(/, (?=[^,]*$)/, get.length > 1 ? ', and ' : ', ')}.${G?.full ? ' You’re full to the brim again.' : ''}</p>` : ''}${(E.earned || []).map((id) => `<p><b>For your own hand:</b> ${HANDWEAR[id].name}. ${HANDWEAR[id].text} Press X outside to go small and put it on.</p>`).join('')}${note ? `<blockquote><p>${note}</p><footer>A note, tied into the rope</footer></blockquote>` : ''}${E.opened ? '<p>Out at sea, something is coming up. There’s a new place on the sea chart, and it’s yours to shape.</p>' : ''}${E.newRope ? '<p>All three undone, and the rope they were tied to doesn’t stop at the floor. It goes on down.</p>' : ''}</div>`,
    );
  }
  // The hint button, and the rule about it in plain words.
  hints() {
    const R = this.g.world.s.ravel,
      b = $('#knot [data-k="hint"]'),
      p = $('#knot .rule');
    if (b) {
      b.innerHTML = this.box ? 'Hint' : `Hint <i>${R.hints}</i>`;
      b.classList.toggle('none', !this.box && !R.hints);
    }
    if (p)
      p.innerHTML = `${R.hints >= HINTS ? `You have ${HINTS} hints.` : R.hints ? `${R.hints} hint${R.hints === 1 ? '' : 's'} left.` : 'No hints left.'} A new Knot undone brings one back, and so does four minutes of trying. ${wasHelped(this.g.world.s, this.id) ? 'You’ve had one here.' : 'Use none for a <b class="au">gold thread</b>.'}`;
  }
  status() {
    const K = KINDS[this.def.f],
      d = this.def,
      s = this.s,
      p = $('#knot .status');
    if (!p) return;
    let t = '';
    if (d.f === 'glimmer') {
      const q = K.trace(d, s),
        w = q.woke.size;
      t = `${q.lit.size} of ${[...d.rows.join('')].filter((c) => c === '*' || c === 'm').length} open${w ? `, and ${w} woken up` : ''}`;
    } else if (d.f === 'runnel') {
      const n = K.flow(d, s).leaks.length;
      const dry = K.dry(d, s).length;
      t =
        (n ? `${n} leak${n === 1 ? '' : 's'}` : 'No leaks') +
        (dry ? `, ${dry} dry stone${dry === 1 ? '' : 's'}` : ', every stone wet');
    } else if (d.f === 'mobile') {
      const n = s.at.filter((v) => v < 0).length;
      t = n ? `${n} hook${n === 1 ? '' : 's'} empty` : 'All hung. Is every arm level?';
    } else if (d.f === 'slide') {
      const all = K.marks(d, 'o').length,
        got = K.marks(d, 'o').filter((_, i) => s.got & (1 << i)).length;
      t = all ? `${got} of ${all} berr${all === 1 ? 'y' : 'ies'}` : '';
    } else if (d.f === 'bells') t = `${s.s.filter((v) => v === d.k - 1).length} of ${s.s.length} glowing`;
    else if (d.f === 'shade')
      t = `${d.blocks - K.cast(d, s).used} block${d.blocks - K.cast(d, s).used === 1 ? '' : 's'} left`;
    else t = `${s.p.length} of ${K.pegs(d)} pegs`;
    if (d.f === 'shade' && K.touching(d, s).length) t += '. Two towers are touching';
    p.innerHTML = `<b>${t}${t && this.run.n ? (/[?.]$/.test(t) ? ' ' : '. ') : ''}${this.run.n ? `${this.run.n} move${this.run.n === 1 ? '' : 's'}` : ''}</b>${this.stuck ? `<span>${this.stuck}</span>` : ''}`;
  }
  size() {
    const wide = innerWidth > 820,
      p = $('#knot section'),
      side = wide ? p.offsetWidth + 14 : 0,
      top = wide ? 0 : p.offsetHeight + 14,
      k = `${innerWidth}x${innerHeight}.${side}.${top}`;
    if (this.fit === k) return;
    this.fit = k;
    this.view.resize(innerWidth, innerHeight, side, top);
  }
  tick(dt) {
    this.size();
    if (!this.box && !this.run.done && restHints(this.g.world.s, dt)) {
      this.g.sound('ding');
      if (/^No hints/.test(this.stuck)) this.stuck = 'A hint has come back.';
      this.hints();
      this.status();
    }
    const V = this.view,
      u = this.inside && !this.run.done ? V.pick(this.mouse.x, this.mouse.y) : null;
    V.busy = !this.inside;
    V.plain = !this.g.renderer.shadowMap.autoUpdate;
    V.update(dt, this.mouse, u, this.g.world.s.god.align);
    this.g.renderer.render(V.scene, V.camera);
  }
}
