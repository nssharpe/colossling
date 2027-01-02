// Shaping the Unmade Isle: the tool bar, what each tool does under the pointer, the field guide, and naming the place.
import {
  GROUNDS,
  GROUND_IDS,
  TREE_LOOKS,
  DECO,
  WILD,
  WILD_IDS,
  MOST,
  hasDeco,
  hasGround,
  giftFrom,
  beginStroke,
  work,
  undo,
  put,
  stands,
  askAbout,
  cleanName,
  suits,
  lacks,
  told,
  hutHue,
} from './sim/unmade.js';
import { KNOTS } from './sim/knots.js';
import { ISLES } from './sim/isles.js';
import { dist2, letter } from './util.js';

const $ = (s, r = document) => r.querySelector(s),
  esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const icon = (d) =>
  `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
// Each tool, in the order of its number key. `hold` ones keep working while the button is down.
const TOOLS = {
  hand: {
    name: 'Hand',
    tip: 'Move around, pick things up, and say hello',
    icon: '<path d="M7 12V6.5a1.5 1.5 0 0 1 3 0V11V4.5a1.5 1.5 0 0 1 3 0V11V5.5a1.5 1.5 0 0 1 3 0V12V8.5a1.5 1.5 0 0 1 3 0V15c0 3.5-2.5 6-6 6s-5-1.5-6.500-4L4 13.500a1.500 1.500 0 0 1 2.500-1.500L8 14"/>',
  },
  raise: {
    name: 'Raise',
    hold: true,
    tip: 'Hold to pull the land up. Level (5) makes it flat on top',
    icon: '<path d="M2 20c5 0 6-9 10-9s5 9 10 9M12 8V2M9 5l3-3 3 3"/>',
  },
  dig: {
    name: 'Dig',
    hold: true,
    tip: 'Hold to push it down. Below the sea it fills with water',
    icon: '<path d="M2 10c5 0 6 9 10 9s5-9 10-9M12 3v8M9 8l3 3 3-3"/>',
  },
  smooth: {
    name: 'Smooth',
    hold: true,
    tip: 'Hold to rub out bumps',
    icon: '<path d="M2 9c3-5 5 4 8 0s5 3 8 0M2 17c4-2.500 7-2.500 10 0s6 1.500 10-.5"/>',
  },
  level: {
    name: 'Level',
    hold: true,
    tip: 'Press on a height you like, then drag to make the rest match',
    icon: '<path d="M2 8h20M5 8v10M19 8v10M2 18h20"/>',
  },
  paint: {
    name: 'Ground',
    hold: true,
    tip: 'Drag to change what the ground is made of',
    icon: '<path d="M4 20c0-3 1-4 3-4s3 1.500 3 3-2 2-6 1zM9 15L19 4c1-1 3 1 2 2L11 17"/>',
  },
  plant: {
    name: 'Trees',
    hold: true,
    tip: 'Hold to plant',
    icon: '<path d="M12 21v-7M12 14c-5 0-7-3-6-6 .5-2 2-2 2.500-2C9 3 11 2 12 2s3 1 3.500 4c.5 0 2 0 2.500 2 1 3-1 6-6 6z"/>',
  },
  rocks: {
    name: 'Rocks',
    hold: true,
    tip: 'Hold to drop rocks',
    icon: '<path d="M3 19l2.500-8L11 7l6 2.500L21 19zM11 7l1 7M5.500 11l6.500 3 9 5"/>',
  },
  put: {
    name: 'Build',
    tip: 'Click to put it down. Turn it with the comma and period keys',
    icon: '<path d="M4 21V11l8-7 8 7v10zM10 21v-6h4v6"/>',
  },
  clear: {
    name: 'Clear',
    hold: true,
    tip: 'Sweep away trees, rocks and things you’ve built',
    icon: '<path d="M14 3l-4 10M7 12l8 3-3 6-9-3zM7 20l1-3"/>',
  },
};
const IDS = Object.keys(TOOLS),
  SIZES = { S: 4, M: 8, L: 15 };
const WHY = {
  full: 'That’s as much as this island can hold. Clear something first.',
  'needs water': 'That one floats. Dig a pond for it, or put it by the sea.',
  'needs a shore': 'That one needs the water’s edge.',
  'needs dry ground': 'It needs dry ground to stand on.',
  'no room': 'There’s something in the way.',
  locked: 'You don’t have that yet.',
};

export const SHAPER_HTML = `<button id="shapebtn" class="panel" title="Shape the island (L)" hidden>Shape the island <kbd>L</kbd></button>
<section id="shaper" class="panel" hidden><div id="picks" hidden></div><div class="tools">${IDS.map((k, i) => `<button data-t="${k}" title="${TOOLS[k].name}: ${TOOLS[k].tip}">${icon(TOOLS[k].icon)}<span>${TOOLS[k].name}</span><kbd>${(i + 1) % 10}</kbd></button>`).join('')}
<div class="extra"><div class="sizes" role="group" aria-label="Brush size">${Object.keys(SIZES)
  .map(
    (k) => `<button data-z="${k}" title="Brush size ([ and ])">${{ S: 'Small', M: 'Medium', L: 'Large' }[k]}</button>`,
  )
  .join(
    '',
  )}</div><div class="row"><button data-a="turn" title="Turn what you’re placing">Turn</button><button data-a="undo" title="Take back the last thing you did (Z)">Undo <kbd>Z</kbd></button><button data-a="off" title="Use miracles instead (L)">Miracles <kbd>L</kbd></button></div></div></div></section>`;

export class Shaper {
  constructor(ui, game) {
    this.ui = ui;
    this.g = game;
    this.tool = 'hand';
    this.size = 'M';
    this.what = { paint: 'meadow', plant: 'home', put: 'hut' };
    this.ry = 0;
    this.on = false;
  }
  get w() {
    return this.g.world;
  }
  get here() {
    return this.g.playing && this.w?.s.isle === 'own';
  }
  // Tools work only while nothing else has the hand.
  get live() {
    return (
      this.here &&
      this.on &&
      !this.g.paused &&
      !this.g.controls.casting &&
      !this.w.hand.charge &&
      !this.w.hand.hold &&
      !this.w.s.tussle &&
      !this.ui.home.on &&
      !this.ui.knots.on
    );
  }
  get working() {
    return this.live && this.tool !== 'hand';
  }

  hook() {
    $('#shapebtn').onclick = () => this.toggle(true);
    $('#shaper').onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.t) this.pick(b.dataset.t);
      else if (b.dataset.z) {
        this.size = b.dataset.z;
        this.draw();
      } else if (b.dataset.a === 'undo') this.back();
      else if (b.dataset.a === 'turn') this.turn(0.5236);
      else if (b.dataset.a === 'off') this.toggle(false);
      else if (b.dataset.a === 'guide') this.guide();
      else if (b.dataset.p) {
        if (!b.getAttribute('aria-disabled')) {
          this.page = (this.page || 0) + Number(b.dataset.p);
          this.draw();
        }
      } else if (b.dataset.k) {
        if (b.getAttribute('aria-disabled')) return;
        const t = this.tool;
        if (this.moving) {
          this.putBack();
          this.tool = t;
        }
        this.what[t] = b.dataset.k;
        this.draw();
      }
    };
  }
  // A new island has been opened, or the same one again.
  enter() {
    this.on = this.here;
    this.tool = 'hand';
    this.stroke = null;
    this.moving = null;
    this.hover = null;
    this.pics = null;
    this.draw();
  }
  toggle(on = !this.on) {
    if (!this.here) return;
    this.up();
    this.putBack();
    this.on = on;
    if (on) {
      this.g.controls.setCasting(false);
      this.w.hand.charge = null;
    }
    this.draw();
  }
  pick(t) {
    this.up();
    this.putBack();
    this.tool = t;
    this.draw();
    if (t !== 'hand' && !this.told?.has(t)) {
      (this.told ||= new Set()).add(t);
      this.ui.toast(`${TOOLS[t].name}. ${TOOLS[t].tip}.`, 'plain', 'reply');
    }
  }
  back() {
    if (this.moving) return this.putBack();
    this.g.sound(undo(this.w) ? 'cork' : 'no');
  }
  // Something picked up to be moved goes back where it was unless it's put down somewhere.
  putBack() {
    if (!this.moving) return;
    this.moving = null;
    undo(this.w);
    this.tool = 'hand';
    this.draw();
  }

  draw() {
    const here = this.here,
      s = $('#shaper');
    document.body.classList.toggle('shaping', here && this.on);
    s.hidden = !here || !this.on;
    $('#shapebtn').hidden = !here || this.on;
    if (s.hidden) {
      this.g.view?.own?.ghost(null);
      return;
    }
    s.querySelectorAll('[data-t]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === this.tool));
    s.querySelectorAll('[data-z]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.z === this.size));
    $('[data-a=turn]', s).hidden = this.tool !== 'put';
    $('.sizes', s).classList.toggle('off', this.tool === 'hand' || this.tool === 'put');
    const P = $('#picks'),
      S = this.w.s,
      t = this.tool;
    let h = '';
    if (t === 'paint')
      h = GROUND_IDS.map((k) => {
        const have = hasGround(S, k);
        return `<button data-k="${k}" aria-pressed="${this.what.paint === k}" ${have ? '' : 'aria-disabled="true"'} title="${have ? GROUNDS[k].name : this.whence(k)}"><i class="sw" style="background:${have ? SWATCH[k] : '#0f262d'}">${have ? '' : '?'}</i>${have ? GROUNDS[k].name : 'Not yet'}</button>`;
      }).join('');
    else if (t === 'plant')
      h = TREE_LOOKS.map((k) => {
        const gr = GROUND_IDS.find((i) => GROUNDS[i].trees && GROUNDS[i].look === k),
          have = k === 'home' || hasGround(S, gr);
        return `<button data-k="${k}" aria-pressed="${this.what.plant === k}" ${have ? '' : 'aria-disabled="true"'} title="${have ? GROUNDS[gr].trees : this.whence(gr)}">${have ? this.pic({ tree: k }) : '<i class="sw" style="background:#0f262d">?</i>'}${have ? GROUNDS[gr].trees.replace(' trees', '') : 'Not yet'}</button>`;
      }).join('');
    else if (t === 'put') {
      const have = Object.keys(DECO).filter((k) => hasDeco(S, k)),
        left = Object.keys(DECO).length - have.length;
      if (!have.includes(this.what.put)) this.what.put = have[0];
      const fit = Math.max(3, Math.floor((($('.tools', s).clientWidth || 880) - 88) / 89)),
        pages = Math.ceil(have.length / fit),
        pg = (this.page = Math.min(this.page || 0, pages - 1)),
        turn = (d, t, off) =>
          pages > 1
            ? `<button class="turn" data-p="${d}" aria-label="${t}" title="${t}" ${off ? 'aria-disabled="true"' : ''}>${d < 0 ? '‹' : '›'}</button>`
            : '';
      h =
        turn(-1, 'Back', pg === 0) +
        have
          .slice(pg * fit, pg * fit + fit)
          .map(
            (k) =>
              `<button data-k="${k}" aria-pressed="${this.what.put === k}" title="${DECO[k].name}">${this.pic({ deco: k })}${DECO[k].name}</button>`,
          )
          .join('') +
        turn(1, 'More', pg === pages - 1) +
        (left
          ? `<p>${pages > 1 ? `Page ${pg + 1} of ${pages}. ` : ''}${left} more to find. Undo Knots, and make wild things feel at home.</p>`
          : '');
    }
    P.hidden = !h;
    if (h !== this.ph) {
      this.ph = h;
      P.innerHTML = h;
      P.classList.toggle('many', t === 'put');
      this.ui.panels.fill(P);
    }
  }
  pic(look) {
    const L = (this.ui.panels.looks ||= []);
    if (L.length > 400) L.length = 0;
    L.push([look, { px: 64 }]);
    return `<img data-pic="${L.length - 1}" alt="" width="46" height="46">`;
  }
  // Where a present comes from, without giving away an island nobody has seen.
  whence(k) {
    const f = giftFrom(k),
      s = this.w.s;
    if (f.wild) return s.own.met[f.wild] ? WILD[f.wild].name : 'A wild thing brings this one';
    if (f.floor) return `A prize on floor ${f.floor}, a long way under the doors`;
    const seen = f.isle === s.isle || s.atlas[f.isle];
    return seen ? `Undo a Knot on ${ISLES[f.isle].name}` : 'Undo a Knot on an island past the fog';
  }

  // ---- under the pointer -------------------------------------------------------------------------------------------
  get radius() {
    return this.tool === 'put' ? DECO[this.what.put].r : SIZES[this.size];
  }
  spot(tool = this.tool) {
    const C = this.g.controls,
      m = C.mouse,
      g = C.ground;
    if (!g) return null;
    // While you hold still over a hill, the place you're working on holds still too, even though the hill is growing towards you.
    const L = this.lock;
    if (this.stroke && (tool === 'raise' || tool === 'dig') && L && Math.hypot(m.x - L.mx, m.y - L.my) < 7) return L;
    return (this.lock = { mx: m.x, my: m.y, x: g.x, z: g.z });
  }
  down() {
    if (!this.live) return false;
    const w = this.w,
      V = this.g.view.own;
    if (this.tool === 'hand') {
      const h = this.hover;
      if (!h) return false;
      if (h.type === 'wild') {
        const b = V.joy(h.e.id);
        if (b) {
          const C = this.g.controls;
          if (C.want.dist > 22) C.flyTo(b.x, b.z, 17);
          w.fx('hearts', b.x, b.z, { y: (b.y || 0) + 1.6 });
          this.g.sound(['giggle', 'boing', 'hello', 'plink'][WILD_IDS.indexOf(h.e.id) % 4]);
          this.chat(h.e);
        }
        return true;
      }
      const o = h.e;
      beginStroke(w, 'put', o.x, o.z);
      w.s.own.deco = w.s.own.deco.filter((d) => d !== o);
      w.emit('deco', {});
      this.what.put = o.k;
      this.ry = o.ry;
      this.moving = o;
      this.drag = { x: this.g.controls.mouse.x, y: this.g.controls.mouse.y };
      this.tool = 'put';
      this.g.sound('grab');
      this.draw();
      return true;
    }
    const p = this.spot();
    if (!p) return true;
    if (this.tool === 'put') {
      this.place(p);
      return true;
    }
    beginStroke(w, this.tool, p.x, p.z);
    this.stroke = { t: 0, any: false, x: p.x, z: p.z };
    return true;
  }
  place(p) {
    const w = this.w,
      k = this.what.put,
      m = this.moving;
    if (!m) beginStroke(w, 'put', p.x, p.z);
    const ok = put(w, k, p.x, p.z, this.ry);
    if (ok !== true) {
      if (!m) w.undo.pop();
      this.g.sound('no');
      this.ui.toast(WHY[ok] || WHY['no room'], 'plain', 'reply');
      return;
    }
    if (m?.look) w.s.own.deco.at(-1).look = m.look;
    if (m?.k === 'hut') w.s.own.deco.at(-1).hue = hutHue(m);
    this.g.sound('store');
    if (m) {
      this.moving = null;
      this.tool = 'hand';
      this.draw();
    }
  }
  // Dragging a building and letting go puts it down. Clicking it picks it up until the next click.
  release() {
    const d = this.drag,
      m = this.g.controls.mouse;
    this.drag = null;
    if (!d || !this.moving || Math.hypot(m.x - d.x, m.y - d.y) < 14) return;
    const p = this.spot();
    if (p && m.onLand !== false) this.place(p);
  }
  up() {
    const S = this.stroke;
    if (!S) return;
    this.stroke = null;
    this.lock = null;
    const w = this.w,
      t = this.tool;
    if (!S.any && (t === 'plant' || t === 'rocks') && w.h(S.x, S.z) < (t === 'plant' ? 0.7 : -0.6)) {
      this.g.sound('no');
      this.ui.toast(
        t === 'plant' ? 'Trees need dry land to grow on.' : 'It’s too deep for rocks here.',
        'plain',
        'reply',
      );
    }
    if (!S.any && this.w?.undo?.length) this.w.undo.pop();
    else this.g.view.own?.growAll();
  }
  tick(dt) {
    if (!this.here) return;
    const V = this.g.view.own,
      C = this.g.controls;
    if (!V) return;
    this.hover = null;
    if (!this.live) {
      this.up();
      V.ghost(null);
      return;
    }
    const over = C.mouse.onLand !== false || !!this.stroke,
      ray = C.ray.ray;
    if (this.tool === 'hand') {
      V.ghost(null);
      if (over && !C.mode) {
        const far = C.ground?.t ?? 300,
          h = V.pick(ray.origin, ray.direction, far);
        if (
          h &&
          !(C.hit && ['creature', 'egg', 'folk', 'shell'].includes(C.hit.type)) &&
          !(C.hit?.type === 'thing' && h.type === 'deco' && dist2(C.hit.e.x, C.hit.e.z, h.e.x, h.e.z) > 2)
        )
          this.hover = h;
      }
      return;
    }
    const p = over ? this.spot() : null;
    if (!p) return V.ghost(null);
    C.veil = C.behind(p.x, p.z, this.radius);
    if (this.tool === 'put') {
      const k = this.what.put,
        near = this.w.s.own.deco.some((o) => dist2(o.x, o.z, p.x, p.z) < (DECO[o.k].r + DECO[k].r) * 0.72);
      this.fits = !near && stands(this.w, k, p.x, p.z);
      V.ghost(k, p.x, p.z, this.ry, this.fits);
      return;
    }
    V.ghost(null);
    const S = this.stroke;
    if (!S) return;
    S.t += dt;
    if (work(this.w, this.tool, p.x, p.z, this.radius, Math.min(dt, 0.05), this.what[this.tool])) {
      S.any = true;
      S.s = (S.s ?? 0) - dt;
      if (S.s <= 0) {
        S.s = { raise: 0.24, dig: 0.24, smooth: 0.3, level: 0.3, paint: 0.16, plant: 0.1, rocks: 0.1, clear: 0.12 }[
          this.tool
        ];
        this.g.sound(
          {
            raise: 'heap',
            dig: 'heap',
            smooth: 'brush',
            level: 'brush',
            paint: 'brush',
            plant: 'sprout',
            rocks: 'thud',
            clear: 'plop',
          }[this.tool],
        );
      }
    }
  }
  // The ring under the pointer.
  ring() {
    if (!this.working || this.g.controls.mouse.onLand === false) return null;
    const p = this.stroke ? this.lock : this.g.controls.ground;
    return (
      p && {
        x: p.x,
        z: p.z,
        r: this.radius,
        kind: this.tool === 'put' ? (this.fits ? 'drop' : 'far') : this.tool === 'clear' ? 'far' : 'cast',
      }
    );
  }
  turn(a) {
    this.ry = (this.ry + a) % 6.2832;
  }
  key(e) {
    if (!this.here || this.ui.panels.open || this.g.paused || this.ui.small.on || this.ui.bouts.busy) return false;
    const L = letter(e),
      near = { Comma: ',', Period: '.', BracketLeft: '[', BracketRight: ']' }[e.code],
      sign = /^[,.[\]]$/.test(e.key) ? e.key : L ? '' : near; // what's printed on it, or else where it is
    if (L === 'z' && this.on) {
      e.preventDefault();
      if (!e.repeat) this.back();
      return true;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (L === 'l') {
      if (!e.repeat) this.toggle();
      return true;
    }
    if (!this.on) return false;
    if (sign === ',' || sign === '.') {
      this.turn(sign === ',' ? 0.2618 : -0.2618);
      return true;
    }
    if (sign) {
      const K = Object.keys(SIZES),
        i = K.indexOf(this.size) + (sign === '[' ? -1 : 1);
      if (K[i]) {
        this.size = K[i];
        this.draw();
      }
      return true;
    }
    const n = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
    if (n && !e.shiftKey) {
      if (!e.repeat) this.pick(IDS[(Number(n[1]) + 9) % 10]);
      return true;
    }
    if (e.code === 'Escape' && (this.moving || this.tool !== 'hand')) {
      if (this.moving) this.putBack();
      else {
        this.up();
        this.tool = 'hand';
        this.draw();
      }
      return true;
    }
    return false;
  }

  // ---- words --------------------------------------------------------------------------------------------------------
  label(hit) {
    if (hit.type === 'deco') return `<b>${DECO[hit.e.k].name}</b> Click to move it`;
    const W = WILD[hit.e.id];
    if (hit.e.sad > 0) {
      const e = this.w.s.own.live.find((o) => o.id === hit.e.id),
        no =
          e &&
          suits(this.w, e.id, e.x, e.z).findIndex((v, i) => !v && !['night', 'crowd', 'wild'].includes(W.wants[i][0]));
      return `<b>${W.name}</b> Might leave${no >= 0 ? `. It misses ${W.like[no]}` : ''}`;
    }
    return `<b>${W.name}</b> Click to say hello`;
  }
  chat(e) {
    const now = performance.now(),
      L = this.last;
    if (L?.id === e.id && now - L.t < 9000) return;
    this.last = { id: e.id, t: now };
    if (HELLO[e.id]) this.ui.toast(`${WILD[e.id].name}: “${HELLO[e.id]}”`, 'plain', 'reply');
  }
  // Who to think about next: whoever nobody has met and is more than half way to moving in, or else the next one that could start now.
  nearest() {
    const w = this.w,
      O = w.s.own;
    let best = null;
    for (const id of WILD_IDS) {
      if (O.met[id]) continue;
      const n = w.best?.[id]?.n || 0,
        of = WILD[id].wants.length,
        k = (n / of > 0.5 ? 50 : 0) - (lacks(w, id).length ? 200 : 0) - WILD_IDS.indexOf(id);
      if (!best || k > best.k)
        best = { id, n, of, k, at: n && w.best[id].x !== undefined ? { x: w.best[id].x, z: w.best[id].z } : null };
    }
    return best;
  }
  goal() {
    const O = this.w.s.own,
      met = Object.keys(O.met).length,
      b = this.nearest();
    if (!b)
      return {
        title: O.name,
        text: 'Everybody is here. Even the Overmorrow. Whatever you do with it now, they’ll like it.',
      };
    if (!O.deco.length && !met && !this.w.undo?.length)
      return { title: O.name, text: 'It’s bare, and it’s yours. Pick Raise, then hold the button on the sand.' };
    return {
      title: `${O.name}: ${met} of ${WILD_IDS.length}`,
      text: `${b.n === b.of ? 'Somebody is on the way.' : b.n ? `Somebody is thinking of moving in, ${b.n} of ${b.of} things right.` : 'Who might live here?'} “${WILD[b.id].clue}”`,
      at: b.at,
    };
  }

  // ---- the field guide -------------------------------------------------------------------------------------------------
  guide() {
    if (!this.w.s.own || (this.g.paused && !this.ui.panels.charting)) return;
    const w = this.w,
      O = w.s.own,
      P = this.ui.panels,
      here = this.here;
    P.looks = [];
    const met = WILD_IDS.filter((id) => O.met[id]).length,
      live = new Set(O.live.map((e) => e.id));
    const box = (id) => {
      const W = WILD[id],
        day = O.met[id],
        n = here ? w.best?.[id]?.n || 0 : 0,
        known = told(O, id),
        ok = (here && w.best?.[id]?.ok) || [],
        asked = known.map((i) => W.like[i]),
        more = !day && asked.length < W.wants.length,
        gift = W.gift;
      return `<div class="wildling ${day ? 'met' : ''}">${P.pic({ wild: id, dark: !day }, { px: 110 }, 110)}<b>${day ? W.name : '?'}</b><p>“${W.clue}”</p>${day ? `<span>${live.has(id) ? `Moved in on day ${Number(day)}` : 'Moved out. It’ll be back if its place is put right'}${gift ? `. Brought you ${withA(DECO[gift].name.toLowerCase())}` : ''}</span>` : `${!day && lacks(w, id).length ? `<span>${lacks(w, id)[0] === 'friends' || WILD[lacks(w, id)[0]] ? 'It’s waiting for somebody else to move in first.' : 'It wants something you haven’t found yet.'}</span>` : ''}${!day && asked.length ? `<ul>${known.map((i) => `<li class="${ok[i] ? 'yes' : ''}">${ok[i] ? '✓' : '○'} ${W.like[i]}${ok[i] ? ', done' : ''}</li>`).join('')}${more ? '<li>and something else</li>' : ''}</ul>` : ''}${here ? `<span class="dots" role="img" aria-label="${n} of ${W.wants.length} things right">${W.wants.map((_, i) => `<i class="${i < n ? 'yes' : ''}"></i>`).join('')}</span>` : ''}${more ? `<button data-ask="${id}">Ask Posset</button>` : ''}`}</div>`;
    };
    const s = P.card(
      `<header class="bar-head"><h1>Field guide</h1><button data-a="close">Close</button></header><p class="lead">${met} of ${WILD_IDS.length} wild things have come to live on ${esc(O.name)}. Make a place that suits one, and it’ll find it. The dots show how much you’ve got right so far.</p><label class="name again">This island is called<input maxlength="24" autocomplete="off" spellcheck="false" value="${esc(O.name)}"></label><div class="wildlings">${WILD_IDS.map(box).join('')}</div>`,
      { wide: true, cls: 'fieldguide' },
    );
    P.fill(s);
    $('.again input', s).onchange = (e) => {
      this.rename(e.target.value);
      e.target.value = O.name;
    };
    s.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.a) P.close();
      else if (b.dataset.ask) {
        const id = b.dataset.ask;
        if (askAbout(w, id)) {
          this.g.sound('ding');
          const el = b.closest('.wildling'),
            i = $('img', el).src,
            d = document.createElement('div');
          d.innerHTML = box(id);
          $('img', d).removeAttribute('data-pic');
          $('img', d).src = i;
          el.replaceWith(d.firstElementChild);
        }
      }
    };
  }

  // ---- naming it ---------------------------------------------------------------------------------------------------------
  arrive(w) {
    const O = w.s.own;
    if (!w.arrived) return void this.ui.toast(`Back on ${O.name}.`, 'good');
    const s = this.ui.panels.card(
      `<h1>It isn’t anything yet</h1><p class="lead">The other islands were finished before you got there. Nobody ever got around to this one. It’s yours to make: hills, lakes, woods, whatever it ought to have been.</p><ul class="facts"><li><b>Pull the land up and push it down.</b> Dig below the sea and it fills with water.</li><li><b>Wild things are watching.</b> There are ${WILD_IDS.length} kinds, and each moves in when a place suits it. The field guide has their clues.</li><li><b>Every Knot you undo</b> sends something new to build with. You have ${Object.keys(w.s.knots).length} of ${Object.keys(KNOTS).length} so far.</li></ul><label class="name">What is it called? (24 letters at most. You can change it later in the field guide.)<input maxlength="24" autocomplete="off" spellcheck="false" placeholder="${esc(O.name)}"></label><button class="big go" data-a="name">Get my hands sandy</button>`,
      { wide: true },
    );
    const done = () => {
      this.rename($('input', s).value);
      this.ui.panels.close();
      this.pick('raise');
    };
    s.onclick = (e) => {
      if (e.target.closest('[data-a="name"]')) done();
    };
    s.onkeydown = (e) => {
      if (e.key === 'Enter' && e.target.matches('input')) done();
    };
  }
  rename(v) {
    if (!String(v || '').trim()) return;
    const w = this.w;
    w.s.own.name = w.isle.name = cleanName(v);
    this.ui.hud(true);
  }
  listen(w) {
    if (w.s.isle !== 'own') return;
    const ui = this.ui;
    w.on('wild', ({ id, st, gift, x, z }) => {
      if (!this.g.playing) return;
      const n = WILD[id].name;
      if (st === 'left') return ui.toast(`${n} has moved out. Something about its place changed.`, 'bad');
      this.g.sound(st === 'new' ? 'faithful' : 'ding');
      ui.toast(
        st === 'back'
          ? `${n} is back.`
          : gift
            ? `${n} has moved in, and brought you ${withA(DECO[gift].name.toLowerCase())} to build.`
            : `${n} has moved in!`,
        'good',
      );
      if (st === 'new' && !this.stroke) {
        this.ph = null;
        this.draw();
        if (id === 'overmorrow') this.g.controls.flyTo(x, z, 34);
      }
    });
    w.on('full', ({ kind }) =>
      ui.toast(
        `That’s ${MOST[kind + 's']} ${kind}s, which is as many as it can hold. Clear a few first.`,
        'plain',
        'reply',
      ),
    );
  }
}
const withA = (n) => (/(chimes|pads|stones)$/.test(n) ? n : /^[aeiou]/.test(n) ? `an ${n}` : `a ${n}`);
const SWATCH = {
  meadow: 'linear-gradient(135deg,#a8cf6a,#6fa84c)',
  beach: '#f2dcae',
  ash: 'linear-gradient(135deg,#8a8a5c,#4b444c)',
  snow: '#f3f6f8',
  shell: 'linear-gradient(135deg,#fff0d4,#f3cdbc)',
  amber: 'linear-gradient(135deg,#f3d9a4,#e0b46c)',
  moss: 'linear-gradient(135deg,#4f7a72,#7a7296)',
  gold: 'linear-gradient(135deg,#f0d684,#c8993a)',
};
// What they say when you say hello.
export const HELLO = {
  mump: 'You’re tall. Can you see anybody coming?',
  saltpip: 'Left, left, left. Oh, hello. Left.',
  pebblehop: 'Don’t breathe on the top one.',
  reedwink: 'The other leg is fine, thank you. I’m saving it.',
  bunderling: 'Second floor, mind the leaves.',
  doorling: 'Knock first!',
  umph: 'I came here to be alone. You may stay.',
  cloudgoat: 'Is there any more up?',
  honeyhum: 'Can’t stop. Pudding.',
  glimmoth: 'It was a very good lamp. I told everybody.',
  chimefinch: 'And now, by popular demand, the same one again.',
  cinderpup: 'Warm. Warm. Warm.',
  steamtoad: 'Psssssssh.',
  snuffle: 'You smell like big.',
  hoarhoo: 'Who?',
  flumper: 'Bring it in.',
  porterback: 'Mind the step. I am the step.',
  blottle: 'I had a thought. It’s gone under the boat.',
  fanfox: 'Do you mind? You’re in my breeze.',
  breezel: 'Wheeeeeee. That way.',
  mosslump: '…',
  paleloper: 'You can see two moons from here. I checked.',
  dawnhorn: 'You’re early. Good.',
  overmorrow: 'Am I too soon? I can come back in a hundred years.',
};
